// usage: R=<tree> npx tsx tools/toycam/relwide.mts NN [side] -> every establish/wide master as that tree's pickWide chooses it
// (pos, target, fov), both aspects, one JSON line each (readback.sh). Each aspect's masters come from its own shot list
// (director.ts PORT_SHOT: the 9:16 list has the script's `@shot port …` cuts), with i the index in that list
// (ASP=land or ASP=port: that aspect only)
import { readFileSync, readdirSync } from 'node:fs';
const R = process.env.R!;
(globalThis as any).location = undefined;
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const { Blocking } = await import(R + '/src/show/stage/blocking.ts');
const look = await import(R + '/src/cinema/look/toy/look.ts');
const [n, side] = process.argv.slice(2);
const f = readdirSync(R + '/show/book').find((x) => x.startsWith(n + '-'))!;
const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
const T = (v: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${v}.json`, 'utf8'));
let timing = T(side ? `book-${n}~${side}` : `book-${n}`);
if (side) {
  const first = script.items.find((it: any) => it.side === side);
  const parent = T(`book-${n}`);
  const before = parent.lines.filter((l: any) => l.src < first.src);
  const anchor = before.length ? before[before.length - 1].t1 : 0;
  const seed = parent.events.filter((e: any) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text)).map((e: any) => ({ ...e, t: 0, line: 0 }));
  timing = { ...timing, events: [...seed, ...timing.events] };
}
const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
const cast = [...speakers];
for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
const scene = { id: side ? `book-${n}~${side}` : 'book-' + n, meta: script.meta, script, timing, director: new Director(script, timing, cast.filter((c) => speakers.has(c))), blocking, cast, clock0: 0 };
const d = scene.director;
const r3 = (v: any) => v.toArray().map((x: number) => +x.toFixed(4));
for (const P of [false, true]) {
  if (process.env.ASP && process.env.ASP !== (P ? 'port' : 'land')) continue;
  d.portrait = P;
  d.shots.forEach((s: any, i: number) => {
    if (s.kind !== 'establish' && s.kind !== 'wide') return;
    const c = look.pickWide(scene as any, s, look.layoutCams(P), P ? 9 / 16 : 16 / 9);
    console.log(JSON.stringify({ i, kind: s.kind, t0: +s.t0.toFixed(2), asp: P ? 'port' : 'land', pos: r3(c.pos), target: r3(c.target), fov: +c.fov.toFixed(2) }));
  });
}
