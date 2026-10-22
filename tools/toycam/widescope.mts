// R=<tree> npx tsx scope.mts "<query>" NN [side]: each 9:16 establish/wide's followAim camera at 2 fps, defaults vs the query's switches
// (the 9:16 shot list, with the script's `@shot port …` cuts: director.ts PORT_SHOT)
import { readFileSync, readdirSync } from 'node:fs';
const R = process.env.R!;
const [q, n, side] = process.argv.slice(2);
(globalThis as any).location = undefined;
const { parseScript } = await import(R + '/src/show/script.ts');
const { Director } = await import(R + '/src/show/director.ts');
const { Blocking } = await import(R + '/src/show/stage/blocking.ts');
const A = await import(R + '/src/cinema/look/toy/look.ts');
(globalThis as any).location = { search: q };
const B = await import(R + '/src/cinema/look/toy/look.ts?variant=b');
(globalThis as any).location = undefined;
const f = readdirSync(R + '/show/book').find((x) => x.startsWith(n + '-'))!;
const script = parseScript(readFileSync(R + '/show/book/' + f, 'utf8'), f);
const T = (v: string) => JSON.parse(readFileSync(`${R}/public/show/timing/${v}.json`, 'utf8'));
let timing = T(side ? `book-${n}~${side}` : `book-${n}`);
if (side) {
  const first = script.items.find((it: any) => it.side === side);
  const parent = T(`book-${n}`);
  const seed = parent.events.filter((e: any) => (e.kind === 'do' || e.kind === 'set') && e.src < first.src && !/^\S+\s+(look|gesture)\b/.test(e.text)).map((e: any) => ({ ...e, t: 0, line: 0 }));
  timing = { ...timing, events: [...seed, ...timing.events] };
}
const speakers = new Set<string>(timing.lines.map((l: any) => l.speaker));
const cast = [...speakers];
for (const e of timing.events) if (e.kind === 'do' && !cast.includes(e.text.split(/\s+/)[0])) cast.push(e.text.split(/\s+/)[0]);
const blocking = new Blocking(timing, cast, { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 1 });
const scene = { id: side ? `book-${n}~${side}` : 'book-' + n, meta: script.meta, script, timing, director: new Director(script, timing, cast.filter((c) => speakers.has(c))), blocking, cast, clock0: 0 };
const asp = 9 / 16;
scene.director.portrait = true;
const out: string[] = [];
scene.director.shots.forEach((s: any) => {
  if (s.kind !== 'establish' && s.kind !== 'wide') return;
  const m = A.pickWide(scene as any, s, A.layoutCams(true), asp);
  let maxAim = 0, fa = 0, fb = 0, panA = 0, panB = 0, n = 0;
  let prevA: any = null, prevB: any = null;
  for (let t = s.t0 + 0.05; t < s.t1; t += 0.1) {
    const ca = A.followAim(scene as any, s, m, t, asp, m), cb = B.followAim(scene as any, s, m, t, asp, m);
    const da = ca.target.clone().sub(ca.pos).normalize(), db = cb.target.clone().sub(cb.pos).normalize();
    maxAim = Math.max(maxAim, (da.angleTo(db) * 180) / Math.PI);
    if (prevA) { panA += (da.angleTo(prevA) * 180) / Math.PI; panB += (db.angleTo(prevB) * 180) / Math.PI; }
    prevA = da; prevB = db; fa = ca.fov; fb = cb.fov; n++;
  }
  if (Math.abs(fa - fb) > 0.05 || maxAim > 0.2) out.push(`${s.kind} ${s.t0.toFixed(2)}-${s.t1.toFixed(2)} fov ${fa.toFixed(1)}->${fb.toFixed(1)} aim diff max ${maxAim.toFixed(1)} deg, pan travel ${panA.toFixed(1)}->${panB.toFixed(1)} deg`);
});
console.log(`${scene.id}: ${out.length ? out.join(' | ') : 'no change'}`);
