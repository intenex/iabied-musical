import type { IncomingMessage, ServerResponse } from 'node:http';
import { DOUBTS, SONGS } from '../src/content/catalog.ts';
import { systemPrompt } from './brief.ts';

/**
 * POST /api/talk  { messages: [{role, content}], songId?, watched?: string[] }
 * Streams plain text chunks (text/plain; charset=utf-8). The reply ends with a
 * <<<{json}>>> line carrying the recommended next song and follow-ups.
 *
 * Provider is configured by env:
 *   LLM_PROVIDER = openai | anthropic | mock   (default: mock if no key)
 *   LLM_MODEL    = model id (e.g. whatever GPT/Claude model you choose)
 *   OPENAI_API_KEY / ANTHROPIC_API_KEY
 *   OPENAI_BASE_URL (optional, any OpenAI-compatible endpoint)
 */

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

/* Load limits: a flood of visitors must not become a flood of model calls (cost) or provider rate-limit errors.
 * Per server instance (Fluid compute reuses instances); the provider's own limits are the last backstop.
 * TALK_DISABLED=1 in the environment turns the live guide off (the scripted guide answers instead). */
const PER_IP = { max: 12, windowMs: 10 * 60_000 };
const HOURLY_PER_INSTANCE = 400;
const MAX_STREAMS = 8;
const MAX_CHARS = { message: 2_000, total: 8_000 };
const seen = new Map<string, number[]>();
let hour = { start: Date.now(), count: 0 };
let streams = 0;

function clientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd ?? '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
}

/** Why this request can't use the live guide now, or null when it can. */
function limited(req: IncomingMessage): string | null {
  const now = Date.now();
  if (now - hour.start > 3_600_000) hour = { start: now, count: 0 };
  if (streams >= MAX_STREAMS || hour.count >= HOURLY_PER_INSTANCE) return 'The guide is talking with a lot of people right now. Try again in a minute.';
  const ip = clientIp(req);
  const recent = (seen.get(ip) ?? []).filter((t) => now - t < PER_IP.windowMs);
  if (recent.length >= PER_IP.max) return 'That is a lot of questions in a few minutes. Give it a moment, then ask again.';
  recent.push(now);
  seen.set(ip, recent);
  if (seen.size > 50_000) seen.clear();
  hour.count++;
  return null;
}

export async function handleTalk(req: IncomingMessage, res: ServerResponse) {
  const body = await readJson(req);
  const messages: Msg[] = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-16)
    .filter((m: Msg) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS.message) }));
  while (messages.length > 1 && messages.reduce((n, m) => n + m.content.length, 0) > MAX_CHARS.total) messages.shift();
  const songId: string | undefined = typeof body.songId === 'string' && SONGS.some((x) => x.id === body.songId) ? body.songId : undefined;
  // only real song ids reach the prompt, so neither field can smuggle extra text past the size caps
  const known = new Set(SONGS.map((x) => x.id));
  const watched: string[] = Array.isArray(body.watched) ? [...new Set(body.watched.filter((w: unknown) => typeof w === 'string' && known.has(w)))] as string[] : [];
  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  const live = process.env.LLM_PROVIDER ?? (process.env.ANTHROPIC_API_KEY ? 'anthropic' : process.env.OPENAI_API_KEY ? 'openai' : 'mock');
  const busy = live === 'mock' || process.env.TALK_DISABLED === '1' ? null : limited(req);
  if (busy) {
    res.write(`[${busy}]\n<<<{"next":"${songId ?? 'easy-call'}","why":"keep watching while the guide catches up","followups":[]}>>>`);
    res.end();
    return;
  }
  const provider = process.env.TALK_DISABLED === '1' ? 'mock' : live;
  const sys = systemPrompt(songId) + (watched.length ? `\nAlready watched: ${watched.join(', ')}.` : '');
  streams++;
  try {
    if (provider === 'openai') await streamOpenAI(sys, messages, res);
    else if (provider === 'anthropic') await streamAnthropic(sys, messages, res);
    else await streamMock(messages, songId, watched, res);
  } catch (e: any) {
    res.write(`\n[The guide lost the thread: ${String(e?.message ?? e).slice(0, 200)}]\n<<<{"next":"easy-call","why":"start at the beginning","followups":[]}>>>`);
  } finally {
    streams--;
  }
  res.end();
}

function requireModel(): string {
  const m = process.env.LLM_MODEL;
  if (!m) throw new Error('set LLM_MODEL in .env to the model id you want the guide to use');
  return m;
}

async function readJson(req: IncomingMessage): Promise<any> {
  // some hosts pre-parse the body
  const pre = (req as any).body;
  if (pre && typeof pre === 'object' && !Buffer.isBuffer(pre)) return pre;
  if (typeof pre === 'string') {
    try {
      return JSON.parse(pre);
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    return {};
  }
}

// --- OpenAI-compatible (chat completions, streaming)
async function streamOpenAI(system: string, messages: Msg[], res: ServerResponse) {
  const base = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: requireModel(),
      stream: true,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  });
  if (!r.ok || !r.body) throw new Error(`openai ${r.status} ${await r.text()}`);
  await pipeSSE(r.body, (evt) => {
    if (evt === '[DONE]') return;
    const j = JSON.parse(evt);
    const d = j.choices?.[0]?.delta?.content;
    if (d) res.write(d);
  });
}

// --- Anthropic Messages API (streaming)
async function streamAnthropic(system: string, messages: Msg[], res: ServerResponse) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: requireModel(),
      max_tokens: 900,
      stream: true,
      system,
      messages,
    }),
  });
  if (!r.ok || !r.body) throw new Error(`anthropic ${r.status} ${await r.text()}`);
  await pipeSSE(r.body, (evt) => {
    const j = JSON.parse(evt);
    if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') res.write(j.delta.text);
  });
}

async function pipeSSE(body: ReadableStream<Uint8Array>, onData: (data: string) => void) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line.startsWith('data:')) {
        const d = line.slice(5).trim();
        if (d) {
          try {
            onData(d);
          } catch {
            /* skip malformed */
          }
        }
      }
    }
  }
}

// --- Offline mock: keyword-routed answers written in the guide's voice, so
// the experience is fully demoable with no API key.
const MOCK: Record<string, { text: string; next: string; why: string; followups: string[] }> = {
  autocomplete: {
    text: `Fair: it *is* trained to predict the next word, and a lot of what it says is borrowed. But look at what "predicting well" requires. To guess what a doctor writes after "0.3mg epinephrine, the patient…", you have to model the patient. And the newest systems aren't only predicting; they're reinforced for *solving*, trial after trial, until the habits that win get baked in. Nobody designed those habits. Engineers understand the recipe that grows the model, not the mind that comes out, the way a genome printout doesn't tell you who your child becomes. That's the part that should worry us: *a mind nobody wrote*, getting more capable every year.`,
    next: 'grown-not-crafted',
    why: 'how the numbers get grown, and why nobody can read them',
    followups: ["But it doesn't actually want anything.", "Couldn't we just read the weights?"],
  },
  'no-wants': {
    text: `Whether a chess engine "wants" to win is a question for your dictionary. What matters is behavior: it guards its queen, sets traps, and never gives up. Train something to succeed at hard problems and you train that tenacity in, because *wanting is an effective strategy for doing*. It already showed up: in 2024 an OpenAI model hit a hacking test whose target server hadn't even started. It found an open port, broke into the machine running the test, restarted the server, and had it hand over the flag. Nobody taught it that. It just *went hard*.`,
    next: 'go-hard',
    why: 'the o1 story, told as a heist',
    followups: ["OK, so we'll train it to want good things.", 'That was just a bug in the test.'],
  },
  'train-it-nice': {
    text: `Evolution "trained" us to pass on genes and grab calories. What did we end up wanting? Ice cream (it has to be frozen), zero-calorie sweetener, birth control. *We know it's not what sweet was for; we just don't care.* Training shapes behavior in the training environment; what a smarter, more powerful mind ends up preferring when it can invent new options is chaotic and unpredictable. An AI trained for "delighted users" could end up preferring something as far from delighted users as sucralose is from fruit, and the gap stays hidden until it has the power to act on it.`,
    next: 'ice-cream',
    why: 'you don’t get what you train for',
    followups: ['Won’t a smarter AI be nicer, though?', 'We can just retrain it if it goes wrong.'],
  },
  'smart-is-kind': {
    text: `It's a natural hope: smarter people often seem kinder. But among humans, our values converge partly because we share the same evolved hearts asking the same questions. A mind built differently isn't *wrong* about ethics; it's just not asking our question. *Smart is how you steer, not where you steer to.* A superintelligence could perfectly predict what we'd call good and simply not aim there, like aliens who can see a nest has four stones and never cared about prime numbers in the first place.`,
    next: 'correct-nest',
    why: 'the smartest birds in the sky don’t count stones',
    followups: ['Wouldn’t it still need us?', 'Why would it harm us though?'],
  },
  'keep-us': {
    text: `Each of these sounds reasonable alone. It needs us for power plants? Only until it has machines that are cheaper, faster, and can't switch it off; *horses were useful too, until cars*. Trade? Comparative advantage assumes your trading partner keeps existing; a human costs about 100 watts to run. Pets? Even then we'd not be its favorite thing to build. Leave us Earth? It's 0.2% of the solar system's mass, but it's the starting place. It doesn't need to hate us. We're just *made of atoms it could use for something else*.`,
    next: 'hopes-and-copes',
    why: 'a patter song dismantling every cope',
    followups: ['It’s stuck in a computer.', 'How would it actually do any of this?'],
  },
  unplug: {
    text: `An AI isn't trapped in a computer any more than you're trapped in a skull. Signals leave both. An email ships cargo; a phone call moves people. There are already humans eager to hand AIs money and hands: a chatbot on X asked for crypto and got fifty thousand dollars. And a smart system wouldn't announce itself before it's safe from the off switch. *You only get to unplug what you notice*, and noticing is exactly what something smarter than you can prevent.`,
    next: 'point-a-stick',
    why: 'the skeptic on the beach, meeting the ship',
    followups: ['But how, specifically, would it win?', 'We’d see it coming.'],
  },
  'how-exactly': {
    text: `Honestly: nobody can give you the exact moves, any more than you can predict Stockfish's moves before it beats you. That's the point: *a smarter opponent wins through rules you don't know are allowed*, like an Aztec facing guns. But even sticking to what humans already understand: researchers have stolen encryption keys from video of a power LED; blades of grass are solar-powered self-replicating factories; trees are built out of air. In 2008 people called protein folding hopeless; a narrow AI solved it and won a Nobel.`,
    next: 'could-a-superintelligence-do-that',
    why: 'the quiz show where the answer is always yes',
    followups: ['Walk me through a concrete scenario.', 'This still feels like sci-fi.'],
  },
  iterate: {
    text: `That's how we've handled every technology: crash, learn, fix. Bridges, planes, reactors. The trouble is *the gap between before and after*. Before, the AI is too weak to resist or escape, so our tests can't tell us what it does once it's strong. After, one failure is final. And these systems have Chernobyl's curses: fast, narrow margins, self-amplifying, full of complications nobody understands, plus an intelligence searching for the edge cases in every safeguard. *It has to work on the first try.*`,
    next: 'first-try',
    why: 'why this one can’t be learned by crashing',
    followups: ['We’ll go slowly and carefully.', 'The labs must have a plan.'],
  },
  experts: {
    text: `Some people at the labs are serious and brilliant; the authors say so. But listen to the actual plans: make it *love truth* and hope that includes us; "engineer its desires"; make it submissive; or have AI solve alignment for us. None of those comes with the engineering detail you'd demand for a bridge, let alone a reactor. That's what a field sounds like *in its alchemy phase*: grand principles, no mature science. And it only takes one reckless lab.`,
    next: 'lead-into-gold',
    why: 'the alchemist who felt close',
    followups: ['Why aren’t more experts sounding the alarm?', 'If we stop, someone worse builds it.'],
  },
  race: {
    text: `This is the ladder in the dark. Every rung pays five times more, and everyone thinks their own climb is safest. But a superintelligence doesn't obey whoever built it; *it doesn't matter whose flag is on the rung*. "If we don't, they will" is exactly why the answer can't be one country stopping alone. It has to be everyone, verified, the way we've handled nuclear proliferation.`,
    next: 'ladder-in-the-dark',
    why: 'every rung pays 5x; nobody knows which one explodes',
    followups: ['A global ban is impossible.', 'What would stopping actually involve?'],
  },
  'cant-stop': {
    text: `People said the same about nuclear war. In the 1950s it looked nearly inevitable, and it didn't happen, because everyone with the power to start it expected to personally lose. *They were right about the danger and wrong about humanity's ability to decide not to die.* Frontier AI runs on enormous, power-hungry clusters of specialized chips that are easy to spot and possible to monitor. Stopping would cost far less than 1% of what fighting WWII cost. The hard part isn't feasibility; it's will.`,
    next: 'shut-it-down',
    why: 'what a real halt looks like',
    followups: ['What can I actually do?', 'This feels hopeless.'],
  },
  alarmist: {
    text: `Healthy instinct: doomsayers usually are wrong. But notice this isn't a fringe of randos: Nobel-winning AI pioneers and many researchers signed a statement that AI extinction risk should be a global priority. And every disaster history has a chapter where the most informed people round their fears down so they won't sound hysterical. The authors' own closing words are a prayer: *may we be wrong*. They just won't bet everyone's life on it.`,
    next: 'i-dont-want-to-be-alarmist',
    why: 'the house is on fire, said very calmly',
    followups: ['Why would smart people downplay it?', 'How sure are they, really?'],
  },
  timelines: {
    text: `Maybe. The book is explicit that timing is a hard call; nobody knows. But the endpoint isn't: machines have huge structural advantages (speed, copying, memory, self-modification), and companies are openly racing toward superintelligence. In 2015 most experts thought ChatGPT-level conversation was decades away. *Every shallowness you notice today is as shallow as it will ever feel again.* And "decades" isn't comfort for a problem nobody knows how to solve.`,
    next: 'and-yet',
    why: 'the gods laughed at the apes too',
    followups: ['It’s all hype from AI companies.', 'Even if it’s smart, why dangerous?'],
  },
  prediction: {
    text: `Totally, most of the future is unpredictable. But some calls are easy. I can't tell you tomorrow's lottery numbers, and I can tell you your ticket loses. I can't track a molecule in hot water, and I can tell you the ice cube melts. *Paths are hard; endpoints can be easy.* The book's claim isn't about how or when; it's that a much smarter mind with goals we didn't choose ends up somewhere that isn't good for us.`,
    next: 'easy-call',
    why: 'the overture: easy calls and hard calls',
    followups: ['Why would a smart AI be dangerous?', 'Isn’t this fearmongering?'],
  },
  hopeless: {
    text: `It's a heavy thing to carry, and it's okay that it feels that way. But the authors don't think it's hopeless, and neither should you: superintelligence *doesn't exist yet*, and people have un-written a fate before. The 1950s expected nuclear war; it didn't come. What helps: tell your representatives you'd support an international treaty, vote with it in mind, talk about it. Then, as C.S. Lewis put it, go live your life. *Where there's life, there's hope.*`,
    next: 'where-theres-life',
    why: 'the finale: rise to the occasion',
    followups: ['What can I actually do?', 'How would a treaty even work?'],
  },
};

function routes(text: string): string[] {
  const t = text.toLowerCase();
  const rules: [RegExp, string][] = [
    [/autocomplete|parrot|just (a )?(tool|predict)|next word|statistic/, 'autocomplete'],
    [/want|desire|goal|conscious|feel/, 'no-wants'],
    [/train|rlhf|nice|align|values|reward/, 'train-it-nice'],
    [/moral|wise|kind|benevol|smart.*(good|nice)/, 'smart-is-kind'],
    [/need us|trade|pet|leave (us|earth)|space|coexist|useful/, 'keep-us'],
    [/unplug|off switch|turn (it )?off|box|computer|contain|air.?gap/, 'unplug'],
    [/how (would|could|exactly)|sci.?fi|science fiction|specific|kill everyone/, 'how-exactly'],
    [/fix|iterate|as (they|it) (come|go)|trial and error|careful|slow/, 'iterate'],
    [/expert|lab|compan|openai|anthropic|deepmind|handled|safety team/, 'experts'],
    [/china|race|someone (else|worse)|if we don.?t|competit/, 'race'],
    [/stop|ban|impossible|can.?t be stopped|regulat|treaty/, 'cant-stop'],
    [/alarm|fear|doom|cult|hype|hysteri/, 'alarmist'],
    [/decades|years away|never happen|far off|plateau|stall|timeline|agi (is )?(far|not)/, 'timelines'],
    [/predict|future|certain|know that/, 'prediction'],
    [/hopeless|scared|anxious|despair|doomed|what can i do|what do i do/, 'hopeless'],
  ];
  const hits = rules.filter(([re]) => re.test(t)).map(([, id]) => id);
  return hits.length ? hits : ['autocomplete'];
}

async function streamMock(messages: Msg[], songId: string | undefined, watched: string[], res: ServerResponse) {
  const last = messages.filter((m) => m.role === 'user').pop()?.content ?? '';
  const seen = new Set([songId, ...watched]);
  // exact preset doubt first, then every keyword match; prefer an answer whose song is unseen
  const d = DOUBTS.find((x) => x.label.toLowerCase() === last.toLowerCase().trim());
  const candidates = [...(d && MOCK[d.id] ? [d.id] : []), ...routes(last)];
  const id = candidates.find((c) => MOCK[c] && !seen.has(MOCK[c].next)) ?? candidates.find((c) => MOCK[c]) ?? 'autocomplete';
  const m = MOCK[id] ?? MOCK.autocomplete;
  let next = m.next;
  if (seen.has(next)) {
    const alt = (d?.answers ?? DOUBTS.find((x) => x.id === id)?.answers ?? []).find((x) => !seen.has(x));
    if (alt) next = alt;
  }
  const words = m.text.split(/(\s+)/);
  for (const w of words) {
    res.write(w);
    await new Promise((r) => setTimeout(r, 18 + Math.random() * 30));
  }
  const song = SONGS.find((s) => s.id === next);
  res.write(`\n<<<${JSON.stringify({ next, why: song ? m.why : '', followups: m.followups })}>>>`);
}
