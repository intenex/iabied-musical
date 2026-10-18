// The speech channels lipsync.ts gives an actor over a span (no browser): npx tsx tools/toyface/lsync.mts book-01 JUNE 40.8 42.0 [step]
// pixar-face, 2026-10-18.
const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const fs = await import('node:fs');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const [video, who, a, b, st] = process.argv.slice(2);
const timing = JSON.parse(fs.readFileSync(R + `/public/show/timing/${video}.json`, 'utf8'));
const scene = { timing } as Parameters<typeof lipsyncAt>[0];
const words: { t0: number; t1: number; text: string }[] = timing.lines.filter((l: { speaker: string }) => l.speaker === who).flatMap((l: { words: unknown[] }) => l.words);
for (let t = Number(a); t <= Number(b) + 1e-9; t += Number(st ?? 1 / 24)) {
  const r = lipsyncAt(scene, who, t);
  const w = words.find((x) => t >= x.t0 - 0.05 && t <= x.t1)?.text ?? '';
  const ch = Object.entries(r.ch).filter(([, v]) => (v as number) > 0.02).map(([k, v]) => `${k}:${(v as number).toFixed(2)}`).join(' ');
  console.log(t.toFixed(3), w.padEnd(8), 'jaw', r.jaw.toFixed(2), '|', ch);
}
