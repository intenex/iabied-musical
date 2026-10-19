// The jaw's peak per word over a span (no browser): npx tsx tools/toyface/peaks.mts <worktree> book-01 JUNE 39.7 46.1
// pixar-face, run 3.
const [R, video, who, a, b] = process.argv.slice(2);
const fs = await import('node:fs');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const timing = JSON.parse(fs.readFileSync(R + `/public/show/timing/${video}.json`, 'utf8'));
const scene = { timing } as any;
const words = timing.lines.filter((l: any) => l.speaker === who).flatMap((l: any) => l.words).filter((w: any) => w.t1 > +a && w.t0 < +b);
const out: string[] = [];
for (const w of words) {
  let m = 0;
  for (let t = w.t0 - 0.1; t <= w.t1; t += 1 / 96) m = Math.max(m, lipsyncAt(scene, who, t).ch.jawOpen ?? 0);
  out.push(`${w.text}:${m.toFixed(2)}`);
}
console.log(out.join(' '));
