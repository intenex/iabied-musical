// npx tsx tools/toyface/lipsch.mts <tree> <film> <SPEAKER> <t0> <t1> <ch,ch,...> [fps]   (pixar-lips, 2026-10-29; no browser)
// lipsyncAt's channels for one speaker, frame by frame (default 30 fps), with the word being said: a trace to read a change by.
// TOY_OFF=<names> for the before (the same tree with those switches off); `_jaw` is the jaw returned to perform.ts.
// e.g. npx tsx tools/toyface/lipsch.mts out/wt-lips book-01 FELIX 81.9 87.8 mouthSide,lipCornerPullR,lipCornerPullL 15
import { readFileSync } from 'node:fs';
const [R, film, id, a, b, chs, fpsS] = process.argv.slice(2);
const { lipsyncAt } = await import(R.replace(/\/$/, '') + '/src/cinema/look/toy/lipsync.ts');
const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
const scene = { timing } as any;
const fps = Number(fpsS ?? 30);
const CH = chs.split(',');
const words = (timing.lines as any[]).filter((l) => l.speaker === id).flatMap((l) => l.words);
console.log(['t', ...CH, 'word'].map((x) => x.padStart(8)).join(' '));
for (let f = Math.round(Number(a) * fps); f <= Math.round(Number(b) * fps); f++) {
  const t = f / fps;
  const r = lipsyncAt(scene, id, t) as { ch: Record<string, number>; jaw: number };
  const w = words.find((x: any) => t >= x.t0 - 0.05 && t <= x.t1 + 0.02)?.text ?? '';
  console.log([t.toFixed(3), ...CH.map((c) => (c === '_jaw' ? r.jaw : r.ch[c] ?? 0).toFixed(3)), w].map((x) => String(x).padStart(8)).join(' '));
}
