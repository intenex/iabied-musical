// The acting's words against the voice (anim-r1 `voicewords`, 2026-10-30): lips-r2 (lipsync.ts voiceWordSpans, WORD_SPAN) moved
// words onto the span the voice says them in; the acting (acting.ts wordTimes) reads them there with `voicewords` on. Lists every
// word the voice moved by more than <min> s (default 0.3) at either end, with its stress (acting.ts wordStress: a content word
// is ~1, a function word ~0; UPPER flashes from 1.0, gesture beats from ~1.2), and counts them per film. No browser:
//   npx tsx tools/toyanim/voicewords.mts <worktree> [min]
const R = (await import('node:path')).resolve(process.argv[2] ?? '.');
const MIN = Number(process.argv[3] ?? 0.3);
const fs = await import('node:fs');
const { voiceWordSpans } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const { wordStress } = await import(R + '/src/cinema/look/toy/acting.ts');
const files = fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f)).sort();
let moved = 0, big = 0, words = 0;
const per: Record<string, number> = {};
for (const f of files) {
  const film = f.replace(/\.json$/, '');
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  for (const l of timing.lines) {
    const vs = voiceWordSpans(l);
    const st = wordStress(l);
    l.words.forEach((w: { text: string; t0: number; t1: number }, i: number) => {
      words++;
      const [a, b] = vs[i];
      if (a === w.t0 && b === w.t1) return;
      moved++;
      const d0 = a - w.t0, d1 = b - w.t1;
      if (Math.abs(d0) <= MIN && Math.abs(d1) <= MIN) return;
      big++;
      per[film] = (per[film] ?? 0) + 1;
      console.log(`${film.padEnd(24)} ${String(l.speaker).padEnd(6)} ${w.t0.toFixed(2).padStart(7)}-${w.t1.toFixed(2).padEnd(7)} -> ${a.toFixed(2).padStart(7)}-${b.toFixed(2).padEnd(7)} start ${d0 >= 0 ? '+' : ''}${d0.toFixed(2)} end ${d1 >= 0 ? '+' : ''}${d1.toFixed(2)}  stress ${st[i].toFixed(2)}  "${w.text}"`);
    });
  }
}
console.log(`\n${words} words; the voice moved ${moved}; ${big} by more than ${MIN} s at an end`);
console.log(Object.entries(per).map(([k, v]) => `${k} ${v}`).join(', '));
