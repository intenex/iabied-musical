// How lipsync.ts says a word (no browser): each 0.05 s frame's jaw and the lip shapes over 0.25, for the word said evenly over
// 0.4 s. A misread vowel shows here ("how" as an oh, "have" as an ay). npx tsx tools/toyface/word.mts <worktree> how have would ...
// pixar-face, run 5.
const R = process.argv[2];
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const words = process.argv.slice(3);
for (const w of words) {
  const t0 = 1, n = w.length, dt = 0.4 / n;
  const chars = { text: w, t0: [...w].map((_, k) => t0 + k * dt), t1: [...w].map((_, k) => t0 + (k + 1) * dt) };
  const scene = { timing: { lines: [{ speaker: 'X', text: w, tags: [], emph: [], t0: 0.9, t1: 1.5, words: [{ text: w, t0: 1, t1: 1.4 }], chars }] } } as any;
  const out: string[] = [];
  for (let t = 0.9; t <= 1.45; t += 0.05) {
    const c = lipsyncAt(scene, 'X', t).ch as Record<string, number>;
    const top = Object.entries(c).filter(([k, v]) => v > 0.25 && k !== 'jawOpen' && !k.endsWith('R')).map(([k, v]) => k.replace(/L$/, '') + v.toFixed(1)).join(',');
    out.push(`${(c.jawOpen ?? 0).toFixed(2)}${top ? '[' + top + ']' : ''}`);
  }
  console.log(w.padEnd(10), out.join(' '));
}
