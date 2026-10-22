// ahpcheck.mts <NN> <base> [step] : how far approxHeadPure (the camera planner's and the eye-line cheat's model of the posed
// heads, perform.ts: the head centre) strays from the posed head centre (headWorld, in the page's ?toyposelog), every `step` s (0.5), per actor.
// R=<tree> picks the checkout whose perform.ts and scene are modelled (default here); <base> should serve the same tree.
// ASP=port: the 9:16 page (360x640) and its shot list (director.ts PORT_SHOT), whose cuts the acting reads too
// Prints each actor's mean and worst miss (cm) with the worst times; a posture or rest change that moves the posed heads
// without approxHeadPure following shows as a run of misses (the cameras then frame where the head isn't).
import { readFileSync, readdirSync } from 'node:fs';
const R = process.env.R ?? new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const { launch, openRenderPage } = await import(new URL('../../render/browser.ts', import.meta.url).pathname);
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const { Blocking } = await import(R + '/src/show/stage/blocking.ts');
const { approxHeadPure } = await import(R + '/src/cinema/look/toy/perform.ts');
const [n, base, stepArg] = process.argv.slice(2);
const step = Number(stepArg ?? 0.5);
/** a miss past this is listed (m) */
const SHOW = 0.06;
const f = readdirSync(R + '/show/book').find((x) => x.startsWith(n + '-'))!;
const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
const timing = JSON.parse(readFileSync(`${R}/public/show/timing/book-${n}.json`, 'utf8'));
const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
const cast = [...speakers];
for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
const P = process.env.ASP === 'port';
const director = new Director(script, timing, cast.filter((c) => speakers.has(c)));
director.portrait = P;
const scene = { id: 'book-' + n, meta: script.meta, script, timing, director, blocking, cast, clock0: 0 };
const ts: number[] = [];
for (let t = 0; t < timing.duration - 0.05; t += step) ts.push(+t.toFixed(3));
const browser = await launch();
const { page } = await openRenderPage(browser, base, 'book-' + n, P ? 360 : 640, P ? 640 : 360, '&toyqa=1&toyposelog');
await page.evaluate(() => ((window as any).__toyQA.fast = true));
const posed: Record<string, Record<string, number[]>> = await page.evaluate(async (ts: number[]) => {
  const o: Record<string, Record<string, number[]>> = {};
  for (const t of ts) {
    (globalThis as any).__toyPoseLog = [];
    await (window as any).__render(t);
    for (const r of (globalThis as any).__toyPoseLog) if (Math.abs(r.t - t) < 1e-6) (o[r.id] ??= {})[String(t)] = r.hw;
  }
  return o;
}, ts);
await browser.close();
for (const id of cast) {
  const miss: { t: number; d: number }[] = [];
  for (const t of ts) {
    const p = posed[id]?.[String(t)];
    const a = approxHeadPure(scene, id, t);
    if (!p || !a) continue;
    miss.push({ t, d: Math.hypot(a.x - p[0], a.y - p[1], a.z - p[2]) });
  }
  if (!miss.length) continue;
  const mean = miss.reduce((s, x) => s + x.d, 0) / miss.length;
  const worst = [...miss].sort((x, y) => y.d - x.d);
  const over = miss.filter((x) => x.d > SHOW).map((x) => x.t);
  // runs of misses past SHOW
  const runs: string[] = [];
  for (let i = 0; i < over.length; i++) {
    let j = i;
    while (j + 1 < over.length && over[j + 1] - over[j] <= step * 1.5) j++;
    runs.push(over[i] === over[j] ? `${over[i]}` : `${over[i]}-${over[j]}`);
    i = j;
  }
  console.log(`book-${n}${P ? ' 9:16' : ''} ${id.padEnd(7)} mean ${(mean * 100).toFixed(1)} cm, worst ${(worst[0].d * 100).toFixed(1)} cm at ${worst[0].t}; past ${SHOW * 100} cm: ${runs.join(', ') || 'none'}`);
}
process.exit(0);
