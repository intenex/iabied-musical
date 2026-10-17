import type { SceneInfo } from '../../../show/stage/look.ts';
import type { TimedDialogue } from '../../../show/types.ts';

/**
 * DESIGNER TOY · ACTING: what every character does at every moment beyond the blocking, read from the words, built
 * once per scene and looked up purely in t (frames render out of order; nothing is carried between calls).
 *
 *   const a = actingOf(scene)
 *   a.phrases(id)          the hand gestures: phrases of strokes, each stroke keyed to a WORD (by its text and time
 *                          in the voice timing, never a bare timestamp): a palm to the chest on "I", an open hand
 *                          toward the other on "you", fingers counting on "two", a wipe on "nobody", hands that hold
 *                          an idea's size on "everyone", a palm-up shrug on "maybe", a beat on a stressed word
 *   a.head(id, t)          head accents: a dip into each stroke, a shake on a stressed "no", a tilt on a question,
 *                          the listener's nods
 *   a.face(id, t)          brows (a flash on a question or a stroke), the listener's smile building, the breath in
 *                          before a line (the lips part), a glance down to think before answering
 *   a.blink(id, t)         blinks on thought changes (a line's start, a sentence's end, a big head turn) and at rest
 *   a.dart(id, t)          eye darts: between the other's eyes, now and then to the mouth; aside while thinking
 *
 * Gesture poses (where the hand goes for each kind) are gestures.ts; perform.ts plays both. The words and their
 * classes are in WORDS below; every timing and size is a named constant.
 */

// ------------------------------------------------------------------ tunables
/** a stroke lands this long before its word's onset (s): the hand leads the voice by a frame or so */
const STROKE_LEAD = 0.05;
/** the strike itself (from the prep pose to the stroke) takes this long (s); the hand comes up from rest into the prep (the
 *  anticipation) over this long before it (at 0.32 a hand out of the lap crossed the table's edge at 2 m/s and strobed, 14's
 *  Felix at 11.10) */
const STRIKE = 0.2;
const PREP = 0.45;
/** a stroke holds through its word and this much after (s), at most HOLD_MAX in all */
const HOLD = 0.22;
const HOLD_MAX = 0.9;
/** a phrase's release back to rest (s; at 0.7 an offer coming back to the lap strobed, 16's June at 45.67) */
const RELEASE = 0.9;
/** strokes on one hand closer than this (s, from one's hold end to the next one's prep start) chain: the hand stays up */
const CHAIN = 0.75;
/** two strokes never land closer than this (s) */
const MIN_GAP = 0.85;
/** about one stroke per this many seconds of a line, at most (s), by the line's energy */
const STROKE_EVERY = 1.7;
/** a line shorter than this gets a stroke only if a word asks for one by its meaning (s) */
const SHORT_LINE = 0.9;
/** a plain stressed word (no class) earns a beat only past this stress score */
const BEAT_STRESS = 1.35;
/** a gesture's size (0..1) by the line's mood: quiet / tired lines small, intense ones big */
const AMP = { quiet: 0.55, normal: 0.85, intense: 1.0 };
/** each character's way of moving: how many strokes (share of the most), how big, how much the hand alternates */
const STYLE: Record<string, { rate: number; amp: number; alt: number; nods: number }> = {
  // June: exhausted but precise: fewer, smaller, exact gestures; she listens with small nods
  JUNE: { rate: 0.7, amp: 0.85, alt: 0.25, nods: 0.5 },
  // Felix: quick and charming: more, bigger, the hands passing the idea from one to the other
  FELIX: { rate: 1.0, amp: 1.05, alt: 0.4, nods: 0.7 },
  OKAFOR: { rate: 0.5, amp: 0.8, alt: 0.15, nods: 0.4 },
};
/** the head's dip into a stroke (rad, at amp 1) and its little rise before it */
const HEAD_STROKE = { dip: 0.045, antic: 0.015, roll: 0.025 };
/** a stressed "no" shakes the head: amplitude (rad), cycles, over (s) */
const SHAKE = { amp: 0.07, cycles: 1.5, dur: 0.55 };
/** a question's end: the head tilts (roll, rad) and lifts (pitch, rad), the brows rise; held this long after (s) */
const QUESTION = { roll: 0.07, pitch: -0.035, brow: 0.35, rise: 0.35, hold: 0.5 };
/** listening: a nod (rad), how long after the word it lands (s), its length (s), how often (per stressed word, before
 *  the character's own `nods` factor), and the least gap between two (s) */
const NOD = { amp: 0.06, delay: 0.18, dur: 0.42, rate: 0.55, gap: 1.6 };
/** listening: the brows flash on the other's question or exclamation (raise, over s) */
const BROW_FLASH = { raise: 0.32, dur: 0.6, delay: 0.12 };
/** before a line: the breath in (the lips part, the head lifts) over this long before the first word (s), how far */
const BREATH = { lead: 0.42, open: 0.14, lift: -0.025 };
/** before answering: a glance down to think (eyes down rad, head pitch rad), from this long before the line (s) */
const THINK = { lead: 0.75, eyes: 0.16, head: 0.035, minLen: 3.2, rate: 0.45 };
/** listening to an amused or happy line: the smile that builds (smile units) */
const SMILE_BUILD = 0.14;
/** blinks: the mean gap at rest (s; June tired, a little more), the least gap between two, a line's start blink chance,
 *  a sentence end's, a head turn's (past `turn` rad of eye-line change) */
const BLINK = { mean: { JUNE: 3.2, FELIX: 3.8, OKAFOR: 4.5, ADA: 3.0 } as Record<string, number>, minGap: 0.9, lineStart: 0.7, sentence: 0.55, listenEnd: 0.35, double: 0.12 };
/** eye darts: the mean gap (s) listening and speaking, how far (rad: across between the eyes, down to the mouth), the move (s) */
const DART = { gapListen: 0.75, gapSpeak: 1.15, across: 0.05, mouth: 0.07, move: 0.035, mouthChance: 0.15 };

// ------------------------------------------------------------------ the words
type WordClass = 'self' | 'you' | 'neg' | 'num' | 'big' | 'small' | 'doubt' | 'deic' | 'plain';
const WORDS: Record<Exclude<WordClass, 'plain' | 'num'>, Set<string>> = {
  self: new Set(['i', "i'm", "i've", "i'd", "i'll", 'me', 'my', 'mine', 'myself']),
  you: new Set(['you', "you're", "you've", "you'd", "you'll", 'your', 'yours', 'yourself']),
  neg: new Set(['no', 'not', 'nobody', 'never', 'nothing', 'none', "can't", 'cannot', "don't", "won't", "isn't", "doesn't", "didn't", "aren't", "wasn't", "shouldn't", "couldn't", "wouldn't", 'nowhere', 'neither', 'nope', 'stop']),
  big: new Set(['every', 'everyone', 'everything', 'everybody', 'all', 'whole', 'world', 'earth', 'entire', 'smarter', 'smartest', 'huge', 'enormous', 'superintelligence', 'forever', 'always', 'infinite', 'everywhere', 'anyone', 'anything', 'country', 'humanity', 'billions', 'millions', 'hundred', 'hundreds', 'thousand', 'thousands', 'million', 'billion']),
  small: new Set(['little', 'tiny', 'small', 'bit', 'few', 'inch', 'slightly', 'barely', 'exact', 'exactly', 'precisely']),
  doubt: new Set(['maybe', 'might', 'perhaps', 'guess', 'probably', 'suppose', 'somehow', 'whatever', 'unless', 'somebody', 'someone', 'something']),
  deic: new Set(['this', 'that', 'these', 'those', 'there', 'here', 'that.', 'it']),
};
const NUMS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, first: 1, second: 2, third: 3, once: 1, twice: 2, both: 2 };
/** function words never take a beat of their own */
const FUNC = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'and', 'or', 'but', 'is', 'are', 'was', 'were', 'be', 'been', "it's", "that's", 'for', 'with', 'as', 'by', 'from', 'so', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'can', 'could', 'should', 'just', 'than', 'then', 'if', 'what', 'they', 'them', 'their', 'we', 'us', 'our', 'he', 'she', 'his', 'her', 'its', 'oh', 'um', 'uh', 'well', 'yeah', 'okay', 'ok', 'get', 'gets', 'got', 'some', 'into', 'up', 'out', 'about', "they're", "we're", "there's", "what's", 'how', 'who', 'when', 'where', 'why', 'which', 'like', 'too', 'very', 'really']);
/** each class's claim to a stroke, before the word's stress is added */
const CLASS_PRIORITY: Record<WordClass, number> = { num: 1.2, big: 1.0, you: 0.9, neg: 0.95, self: 0.75, doubt: 0.8, small: 0.7, deic: 0.35, plain: 0 };

export type GestureKind = 'self' | 'you' | 'point' | 'count' | 'wipe' | 'big' | 'small' | 'shrug' | 'beat' | 'chop' | 'offer';

export interface Stroke {
  kind: GestureKind;
  /** when the stroke lands (s) and when its hold ends */
  tS: number;
  tH: number;
  /** 0..1 size */
  amp: number;
  /** count: how many fingers */
  n?: number;
  /** the word it's keyed to, and its line's index */
  word: string;
  line: number;
  /** a hash in 0..1 for this stroke (variation in the pose) */
  h: number;
}
export interface Phrase {
  /** the hand: 'P' the primary (the camera's side), 'S' the other, 'B' both */
  hand: 'P' | 'S' | 'B';
  t0: number;
  t1: number;
  strokes: Stroke[];
}

interface Word {
  text: string;
  bare: string;
  t0: number;
  t1: number;
  cls: WordClass;
  stress: number;
  /** punctuation right after it */
  punct: string;
  /** the gap to the next word (s) */
  gap: number;
}

interface Pulse {
  t: number;
  dur: number;
  amp: number;
}

interface ActorActing {
  phrases: Phrase[];
  /** head accents: dips at strokes (t = the stroke), shakes, question tilts */
  dips: Pulse[];
  shakes: Pulse[];
  tilts: { t0: number; t1: number; amp: number; sg: number }[];
  /** listening */
  nods: Pulse[];
  flashes: Pulse[];
  breaths: number[];
  thinks: { t0: number; t1: number }[];
  smiles: { t0: number; t1: number; amp: number }[];
  /** speaking brows on strokes */
  browPulses: Pulse[];
  blinks: number[];
  darts: { t: number; x: number; y: number }[];
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const seedOf = (id: string) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973;

function lineMood(l: TimedDialogue): 'quiet' | 'normal' | 'intense' {
  const tags = l.tags.join(' ');
  if (/quiet|soft|barely|hushed|whisper|tired|sleep|weary|exhaust|low|gentl|tender|haunt|sad|defeated|flat/.test(tags)) return 'quiet';
  if (/intense|urgent|press|firm|insist|excit|triumph|desperate|frustrat|exasperat|angry|loud|shout|quick|defensive|plead|grand|delight|game-show/.test(tags)) return 'intense';
  return 'normal';
}

function wordsOf(l: TimedDialogue): Word[] {
  const ws = l.words;
  const per: number[] = [];
  for (const w of ws) {
    const n = w.text.replace(/[^a-z']/gi, '').length;
    if (n > 0) per.push((w.t1 - w.t0) / n);
  }
  per.sort((a, b) => a - b);
  const med = per.length ? per[Math.floor(per.length / 2)] : 0.07;
  const emph = new Set(l.emph.flatMap((e) => e.toLowerCase().split(/\s+/)).map((w) => w.replace(/[^a-z']/g, '')));
  return ws.map((w, i) => {
    const bare = w.text.toLowerCase().replace(/[^a-z0-9']/g, '');
    const punct = (w.text.match(/[.,!?;:—…-]+["”']?$/) ?? [''])[0];
    const gap = i + 1 < ws.length ? ws[i + 1].t0 - w.t1 : 1;
    let cls: WordClass = 'plain';
    if (bare in NUMS || /^\d+$/.test(bare)) cls = 'num';
    else for (const k of Object.keys(WORDS) as (keyof typeof WORDS)[]) if (WORDS[k].has(bare)) {
      cls = k;
      break;
    }
    const n = Math.max(1, bare.length);
    const durK = Math.max(0.6, Math.min(2.2, (w.t1 - w.t0) / n / Math.max(0.03, med)));
    let stress = FUNC.has(bare) && cls === 'plain' ? 0 : 1;
    stress += 0.9 * (durK - 1);
    if (emph.has(bare)) stress += 1.5;
    if (/[!]/.test(punct)) stress += 0.4;
    if (gap > 0.2) stress += 0.25;
    if (bare.length >= 7) stress += 0.2;
    return { text: w.text, bare, t0: w.t0, t1: w.t1, cls, stress, punct, gap };
  });
}

/** the stroke kind a word's class asks for, by the line's mood and the speaker */
function kindFor(w: Word, mood: string, speaker: string, h: number, question: boolean): GestureKind {
  switch (w.cls) {
    case 'self':
      return 'self';
    case 'you':
      // (a pointed or frustrated "you" points; a warm one offers the open hand)
      return mood === 'intense' && h > 0.5 ? 'point' : 'you';
    case 'neg':
      return h > 0.45 || mood === 'intense' ? 'wipe' : 'chop';
    case 'num':
      // (four or five fingers read as an open hand, not a count: offered instead)
      return (NUMS[w.bare] ?? 5) >= 4 ? 'offer' : 'count';
    case 'big':
      // (said quietly, "everyone" is a slow flat sweep, not arms flung wide)
      return mood === 'quiet' ? 'wipe' : 'big';
    case 'small':
      return 'small';
    case 'doubt':
      return 'shrug';
    case 'deic':
      return 'offer';
    default:
      if (question) return 'offer';
      if (mood === 'intense' || speaker === 'JUNE') return h > 0.4 ? 'chop' : 'beat';
      return h > 0.55 ? 'offer' : 'beat';
  }
}

/** a gesture needing both hands */
const BOTH: Set<GestureKind> = new Set(['big']);

function buildActor(scene: SceneInfo, id: string): ActorActing {
  const T = scene.timing;
  const seed = seedOf(id);
  const style = STYLE[id] ?? STYLE.OKAFOR;
  const out: ActorActing = { phrases: [], dips: [], shakes: [], tilts: [], nods: [], flashes: [], breaths: [], thinks: [], smiles: [], browPulses: [], blinks: [], darts: [] };
  const mine = T.lines.filter((l) => l.speaker === id);
  // ---------------------------------------------------------------- strokes, line by line
  const strokes: Stroke[] = [];
  for (const l of mine) {
    const ws = wordsOf(l);
    if (!ws.length) continue;
    const mood = lineMood(l);
    const len = l.t1 - l.t0;
    const amp = AMP[mood] * style.amp;
    const most = Math.max(1, Math.round((len / STROKE_EVERY) * style.rate * (mood === 'quiet' ? 0.6 : mood === 'intense' ? 1.15 : 1)));
    // (words in quotes are someone else's (a letter read out, a slogan mocked): no gestures of their own)
    const inQuote: boolean[] = [];
    {
      let q = false;
      for (const w of l.words) {
        if (/^["“]/.test(w.text)) q = true;
        inQuote.push(q);
        if (/["”][.,!?]*$/.test(w.text)) q = false;
      }
    }
    const question = /\?\s*["”]?\s*$/.test(l.text);
    const cands = ws
      .map((w, i) => ({ w, i, score: CLASS_PRIORITY[w.cls] + w.stress + (question && i === ws.length - 1 ? 0.5 : 0) }))
      .filter((c) => (c.w.cls !== 'plain' && c.w.cls !== 'deic' ? c.w.stress > 0.2 || c.w.cls === 'num' || c.w.cls === 'big' : c.w.stress >= BEAT_STRESS || (c.w.cls === 'deic' && c.w.stress > 1.1)))
      .sort((a, b) => b.score - a.score);
    const picked: { w: Word; i: number }[] = [];
    for (const c of cands) {
      if (picked.length >= most) break;
      if (len < SHORT_LINE && c.w.cls === 'plain') continue;
      if (inQuote[c.i]) continue;
      if (picked.some((p) => Math.abs(p.w.t0 - c.w.t0) < MIN_GAP)) continue;
      if (strokes.some((s) => Math.abs(s.tS - (c.w.t0 - STROKE_LEAD)) < MIN_GAP)) continue;
      picked.push(c);
    }
    picked.sort((a, b) => a.w.t0 - b.w.t0);
    for (const p of picked) {
      const h = hash(seed + p.w.t0 * 13.7);
      const kind = kindFor(p.w, mood, id, h, question && p.i >= ws.length - 2);
      const n = p.w.cls === 'num' ? (NUMS[p.w.bare] ?? Math.min(5, Number(p.w.bare) || 5)) : undefined;
      const tS = p.w.t0 - STROKE_LEAD;
      // (held through its word, longer on a question's last word: the offer waits for the answer)
      const hold = question && p.i >= ws.length - 2 ? HOLD_MAX : HOLD;
      const tH = Math.min(tS + HOLD_MAX, Math.max(tS + 0.2, p.w.t1 + hold));
      strokes.push({ kind, tS, tH, amp: amp * (0.85 + 0.3 * Math.min(1, p.w.stress / 2.5)), n, word: p.w.text, line: l.i, h });
      // head accents and brows go with the stroke
      out.dips.push({ t: tS, dur: 0.35, amp: amp * (kind === 'self' ? 0.6 : 1) });
      if (kind === 'you' || kind === 'big' || kind === 'shrug' || kind === 'offer' || kind === 'count') out.browPulses.push({ t: tS, dur: 0.55, amp: 0.25 * amp });
      if (p.w.cls === 'neg' && p.w.stress > 1.1 && (h > 0.35 || mood === 'intense')) out.shakes.push({ t: p.w.t0 - 0.06, dur: SHAKE.dur, amp: SHAKE.amp * amp });
    }
    // a question's end: the head tilts and lifts, the brows rise, held into the gap for the answer
    if (question) {
      const last = ws[ws.length - 1];
      out.tilts.push({ t0: last.t0 - QUESTION.rise, t1: l.t1 + QUESTION.hold, amp: 1, sg: hash(seed + l.i * 3.3) > 0.5 ? 1 : -1 });
    }
  }
  // ---------------------------------------------------------------- phrases: strokes chained on one hand
  strokes.sort((a, b) => a.tS - b.tS);
  let cur: Phrase | null = null;
  let lastHand: 'P' | 'S' = 'P';
  for (const s of strokes) {
    const both = BOTH.has(s.kind);
    const start = s.tS - STRIKE - PREP;
    if (cur && both === (cur.hand === 'B') && start - cur.strokes[cur.strokes.length - 1].tH < CHAIN) {
      cur.strokes.push(s);
      cur.t1 = s.tH + RELEASE;
      continue;
    }
    // (a one-handed stroke inside a two-handed phrase's release, or the reverse: the later one is dropped)
    if (cur && (both || cur.hand === 'B') && start < cur.t1) continue;
    // (a new phrase: the primary hand mostly, the other now and then, never right where the last phrase is still up)
    let hand: 'P' | 'S' | 'B' = both ? 'B' : hash(seed + s.tS * 7.1) < style.alt ? (lastHand === 'P' ? 'S' : 'P') : 'P';
    // (overlapping the previous phrase's release: the other hand takes it)
    if (cur && start < cur.t1) hand = cur.hand === 'P' ? 'S' : 'P';
    cur = { hand, t0: start, t1: s.tH + RELEASE, strokes: [s] };
    if (hand !== 'B') lastHand = hand;
    out.phrases.push(cur);
  }
  // ---------------------------------------------------------------- listening (to everyone else's lines)
  const others = T.lines.filter((l) => l.speaker !== id);
  let lastNod = -9;
  for (const l of others) {
    const ws = wordsOf(l);
    const otherMood = scene.director.actor(l.speaker, (l.t0 + l.t1) / 2).emotion;
    // nods on the other's stressed words and phrase ends (after them: the listener reacts)
    for (const w of ws) {
      const end = /[.,;:!?]/.test(w.punct) || w.gap > 0.25;
      if (w.stress < 1.2 && !end) continue;
      const tn = w.t1 + NOD.delay;
      if (tn - lastNod < NOD.gap) continue;
      if (hash(seed * 1.7 + w.t0 * 9.3) > NOD.rate * style.nods * (end ? 1.2 : 0.8)) continue;
      out.nods.push({ t: tn, dur: NOD.dur, amp: NOD.amp * (0.7 + 0.5 * hash(w.t0 + seed)) });
      lastNod = tn;
    }
    // a brow flash on the other's question or exclamation
    if (/[?!]\s*["”]?\s*$/.test(l.text)) out.flashes.push({ t: l.t1 + BROW_FLASH.delay, dur: BROW_FLASH.dur, amp: BROW_FLASH.raise });
    // a smile that builds while the other is amused or happy
    if (otherMood === 'amused' || otherMood === 'happy') out.smiles.push({ t0: l.t0 + 0.3, t1: l.t1 + 0.8, amp: SMILE_BUILD });
  }
  // ---------------------------------------------------------------- before each of my lines: a breath, and sometimes a thought
  for (let k = 0; k < mine.length; k++) {
    const l = mine[k];
    out.breaths.push(l.words[0]?.t0 ?? l.t0);
    const prevOther = [...others].reverse().find((o) => o.t1 <= l.t0 + 0.05);
    const long = l.t1 - l.t0 > THINK.minLen || /^\s*(well|but|so|look|okay|i mean|maybe|then)\b/i.test(l.text);
    if (prevOther && l.t0 - prevOther.t1 < 1.4 && long && hash(seed + l.t0 * 5.9) < THINK.rate) out.thinks.push({ t0: Math.max(prevOther.t0 + 0.3, l.t0 - THINK.lead), t1: l.t0 + 0.15 });
  }
  // ---------------------------------------------------------------- blinks: thought changes first, then rest blinks between
  const want: { t: number; pri: number }[] = [];
  for (const l of mine) {
    const ws = wordsOf(l);
    if (hash(seed + l.t0 * 2.3) < BLINK.lineStart) want.push({ t: (ws[0]?.t0 ?? l.t0) - 0.08, pri: 3 });
    for (const w of ws.slice(0, -1)) if (/[.!?]/.test(w.punct) && w.gap > 0.12 && hash(seed + w.t1 * 4.1) < BLINK.sentence) want.push({ t: w.t1 + 0.02, pri: 2 });
  }
  for (const l of others) if (hash(seed + l.t1 * 6.7) < BLINK.listenEnd) want.push({ t: l.t1 + 0.1, pri: 1 });
  for (const t of out.breaths) if (hash(seed + t * 1.9) < 0.3) want.push({ t: t - BREATH.lead, pri: 1 });
  for (const s of strokes) if (s.amp > 0.8 && hash(seed + s.tS * 8.3) < 0.25) want.push({ t: s.tS - 0.05, pri: 1 });
  want.sort((a, b) => b.pri - a.pri || a.t - b.t);
  const blinks: number[] = [];
  for (const w of want) if (w.t > 0.1 && !blinks.some((b) => Math.abs(b - w.t) < BLINK.minGap)) blinks.push(w.t);
  blinks.sort((a, b) => a - b);
  // rest blinks fill the gaps (an irregular, hashed rhythm)
  const mean = BLINK.mean[id] ?? 3.6;
  const all: number[] = [];
  let t = hash(seed) * mean;
  let i = 0;
  for (let n = 0; t < T.duration + 1 && n < 5000; n++) {
    while (i < blinks.length && blinks[i] <= t + 1e-9) all.push(blinks[i++]);
    const prev = all.length ? all[all.length - 1] : -9;
    const next = i < blinks.length ? blinks[i] : Infinity;
    if (t - prev >= BLINK.minGap && next - t >= BLINK.minGap) {
      all.push(t);
      // (now and then a double blink)
      if (hash(seed + t * 3.7) < BLINK.double && next - t > BLINK.minGap + 0.3) all.push(t + 0.28);
    }
    t = Math.max(t, all.length ? all[all.length - 1] : t) + mean * (0.45 + 1.1 * hash(seed + n * 1.31));
  }
  while (i < blinks.length) all.push(blinks[i++]);
  out.blinks = all.sort((a, b) => a - b);
  // ---------------------------------------------------------------- eye darts
  {
    let td = hash(seed + 0.5) * 0.6;
    let side = hash(seed + 0.9) > 0.5 ? 1 : -1;
    for (let n = 0; td < T.duration + 1 && n < 20000; n++) {
      const speaking = mine.some((l) => td >= l.t0 && td <= l.t1);
      const r = hash(seed * 2.1 + n * 0.77);
      // across between the eyes, now and then down to the mouth and back up
      if (r < DART.mouthChance) out.darts.push({ t: td, x: side * 0.5, y: -1 });
      else {
        side = -side;
        out.darts.push({ t: td, x: side, y: 0 });
      }
      td += (speaking ? DART.gapSpeak : DART.gapListen) * (0.5 + hash(seed + n * 2.71));
    }
  }
  return out;
}

const CACHE = new WeakMap<SceneInfo, Map<string, ActorActing>>();
function actorOf(scene: SceneInfo, id: string): ActorActing {
  let m = CACHE.get(scene);
  if (!m) CACHE.set(scene, (m = new Map()));
  let a = m.get(id);
  if (!a) m.set(id, (a = buildActor(scene, id)));
  return a;
}

/** a pulse: up over the first third, down over the rest (smooth), 0..1 */
const bump = (x: number, dur: number) => (x <= 0 || x >= dur ? 0 : x < dur / 3 ? ss(0, dur / 3, x) : 1 - ss(dur / 3, dur, x));

export interface HeadAccent {
  yaw: number;
  pitch: number;
  roll: number;
}
export interface FaceAccent {
  /** added brow raise (both), the listener's smile, the lips parted for a breath, the eyes down (rad) and the head with them */
  brow: number;
  smile: number;
  open: number;
  eyesDown: number;
}

export class Acting {
  constructor(readonly scene: SceneInfo) {}

  phrases(id: string): Phrase[] {
    return actorOf(this.scene, id).phrases;
  }

  /** the phrase on a hand ('P', 'S' or 'B') at t, if any */
  phraseAt(id: string, t: number): Phrase[] {
    return actorOf(this.scene, id).phrases.filter((p) => t > p.t0 && t < p.t1);
  }

  head(id: string, t: number): HeadAccent {
    const a = actorOf(this.scene, id);
    let pitch = 0, yaw = 0, roll = 0;
    for (const d of a.dips) {
      const x = t - (d.t - 0.2);
      if (x < 0 || x > 0.6) continue;
      // a little rise before the stroke, the dip on it, back after
      pitch += HEAD_STROKE.dip * d.amp * bump(t - (d.t - 0.06), d.dur) - HEAD_STROKE.antic * d.amp * bump(t - (d.t - 0.2), 0.2);
    }
    for (const s of a.shakes) {
      const x = t - s.t;
      if (x < 0 || x > s.dur) continue;
      yaw += s.amp * Math.sin((x / s.dur) * Math.PI * 2 * SHAKE.cycles) * Math.sin((x / s.dur) * Math.PI);
    }
    for (const q of a.tilts) {
      if (t < q.t0 || t > q.t1 + 0.5) continue;
      const k = ss(q.t0, q.t0 + QUESTION.rise, t) * (1 - ss(q.t1, q.t1 + 0.5, t));
      roll += QUESTION.roll * q.sg * k * q.amp;
      pitch += QUESTION.pitch * k * q.amp;
    }
    for (const n of a.nods) {
      const x = t - n.t;
      if (x < -0.1 || x > n.dur) continue;
      pitch += n.amp * bump(x, n.dur);
    }
    for (const b of a.breaths) {
      const x = t - (b - BREATH.lead);
      if (x < 0 || x > BREATH.lead + 0.4) continue;
      pitch += BREATH.lift * bump(x, BREATH.lead + 0.4);
    }
    for (const k of a.thinks) {
      if (t < k.t0 - 0.3 || t > k.t1 + 0.3) continue;
      pitch += THINK.head * ss(k.t0 - 0.2, k.t0 + 0.15, t) * (1 - ss(k.t1 - 0.1, k.t1 + 0.25, t));
    }
    return { yaw, pitch, roll };
  }

  face(id: string, t: number): FaceAccent {
    const a = actorOf(this.scene, id);
    let brow = 0, smile = 0, open = 0, eyesDown = 0;
    for (const b of a.browPulses) brow += b.amp * bump(t - (b.t - 0.08), b.dur);
    for (const f of a.flashes) brow += f.amp * bump(t - f.t, f.dur);
    for (const q of a.tilts) if (t > q.t0 && t < q.t1 + 0.5) brow += QUESTION.brow * ss(q.t0, q.t0 + QUESTION.rise, t) * (1 - ss(q.t1, q.t1 + 0.5, t));
    for (const s of a.smiles) if (t > s.t0 - 0.1 && t < s.t1 + 1.2) smile = Math.max(smile, s.amp * ss(s.t0, s.t1, t) * (1 - ss(s.t1, s.t1 + 1.2, t)));
    for (const b of a.breaths) {
      const x = t - (b - BREATH.lead);
      if (x < 0 || x > BREATH.lead + 0.05) continue;
      open = Math.max(open, BREATH.open * ss(0, BREATH.lead * 0.6, x) * (1 - ss(BREATH.lead - 0.05, BREATH.lead + 0.05, x)));
    }
    for (const k of a.thinks) if (t > k.t0 - 0.3 && t < k.t1 + 0.3) eyesDown = Math.max(eyesDown, THINK.eyes * ss(k.t0 - 0.12, k.t0 + 0.06, t) * (1 - ss(k.t1 - 0.06, k.t1 + 0.1, t)));
    return { brow, smile, open, eyesDown };
  }

  /** 0..1 lids closed: a natural blink (down fast, a beat, up slower) at each of the schedule's times */
  blink(id: string, t: number) {
    const bl = actorOf(this.scene, id).blinks;
    let lo = 0, hi = bl.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (bl[m] < t - 0.25) lo = m + 1;
      else hi = m;
    }
    let b = 0;
    for (let i = lo; i < bl.length && bl[i] < t + 0.08; i++) {
      const x = t - bl[i];
      if (x < -0.07 || x > 0.22) continue;
      if (x < 0) b = Math.max(b, 1 - (x / -0.07) ** 2);
      else if (x < 0.035) b = Math.max(b, 1);
      else b = Math.max(b, 1 - Math.pow((x - 0.035) / 0.185, 0.8));
    }
    return Math.max(0, Math.min(1, b));
  }

  /** the blink times near t (for tests) */
  blinkTimes(id: string) {
    return actorOf(this.scene, id).blinks;
  }

  /**
   * the eyes' dart at t (rad): across (+ = to the looker's left) and up, each move over DART.move. Eased between the
   * last two darts, so it's continuous (a saccade takes a frame or so)
   */
  dart(id: string, t: number): { x: number; y: number } {
    const ds = actorOf(this.scene, id).darts;
    let lo = 0, hi = ds.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (ds[m].t <= t) lo = m + 1;
      else hi = m;
    }
    const i = lo - 1;
    if (i < 0) return { x: 0, y: 0 };
    const cur = ds[i], prev = ds[i - 1] ?? { x: 0, y: 0 };
    const k = ss(cur.t, cur.t + DART.move, t);
    return { x: (prev.x + (cur.x - prev.x) * k) * DART.across, y: (prev.y + (cur.y - prev.y) * k) * DART.mouth };
  }
}

const ACTING = new WeakMap<SceneInfo, Acting>();
export function actingOf(scene: SceneInfo): Acting {
  let a = ACTING.get(scene);
  if (!a) ACTING.set(scene, (a = new Acting(scene)));
  return a;
}

export const ACTING_TIMES = { STRIKE, PREP, RELEASE, STROKE_LEAD };
