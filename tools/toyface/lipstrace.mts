// npx tsx tools/toyface/lipstrace.mts <tree> <out.json> [films...]   (pixar-lips, 2026-10-29; no browser)
// Every speech channel lipsyncAt plays (and its jaw), every frame at 30 fps from 0.5 s before each line to 0.5 s after it, for
// every speaker of every book film, into one JSON (channels under 1e-6 left out). Compare two with tools/toyface/lipsdiff.py:
// with all of a change's switches off (TOY_OFF=<names>) the trace must be identical to main's.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [R0, out, ...filmsA] = process.argv.slice(2);
const R = R0.replace(/\/$/, '');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const FPS = 30;
const res: Record<string, Record<string, [number, Record<string, number>][]>> = {};
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as any;
  const lines = (timing.lines ?? []) as { speaker: string; t0: number; t1: number }[];
  res[film] = {};
  for (const id of new Set(lines.map((l) => l.speaker))) {
    const fr = new Set<number>();
    for (const l of lines) if (l.speaker === id) for (let f = Math.floor((l.t0 - 0.5) * FPS); f <= Math.ceil((l.t1 + 0.5) * FPS); f++) fr.add(f);
    const rows: [number, Record<string, number>][] = [];
    for (const f of [...fr].sort((a, b) => a - b)) {
      const r = lipsyncAt(scene, id, f / FPS) as { ch: Record<string, number>; jaw: number; on: number };
      const o: Record<string, number> = {};
      for (const [k, v] of Object.entries(r.ch)) if (Math.abs(v) > 1e-6) o[k] = +v.toFixed(6);
      if (Math.abs(r.jaw) > 1e-6) o._jaw = +r.jaw.toFixed(6);
      if (Math.abs(r.on) > 1e-6) o._on = +r.on.toFixed(6);
      rows.push([f, o]);
    }
    res[film][id] = rows;
  }
}
writeFileSync(out, JSON.stringify(res));
console.log(`wrote ${out}: ${films.length} films; TOY_OFF=${process.env.TOY_OFF ?? ''}`);
