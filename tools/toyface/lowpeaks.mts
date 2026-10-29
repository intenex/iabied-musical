// Words said with no jaw (pixar-face, run 4): every spoken word with a vowel, all book films and speakers, whose jawOpen peak
// is under thr (default 0.12), grouped by word with one example (film, speaker, time, peak). A letter rule that misreads a
// word shows here ("the" before run 4's fix, "five" and "people" before VOWEL_ROOM).
//   npx tsx tools/toyface/lowpeaks.mts <worktree> [thr]
const [R, thrS] = process.argv.slice(2);
const thr = Number(thrS ?? 0.12);
const fs = await import('node:fs');
const { lipsyncAt, voiceWordSpans } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const files = fs.readdirSync(R + '/public/show/timing').filter((f: string) => f.endsWith('.json'));
const count = new Map<string, { n: number; ex: string }>();
let total = 0;
for (const f of files) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  const scene = { timing } as any;
  for (const l of timing.lines ?? []) {
    // (pixar-lips r2: a word WORD_SPAN moved to the voice's time is looked for there)
    const vs = l.chars ? voiceWordSpans(l) : (l.words ?? []).map((w: { t0: number; t1: number }) => [w.t0, w.t1]);
    for (const [wi, w] of (l.words ?? []).entries()) {
      const bare = w.text.toLowerCase().replace(/[^a-z']/g, '');
      if (!/[aeiouy]/.test(bare)) continue;
      total++;
      let m = 0;
      for (let t = vs[wi][0] - 0.1; t <= vs[wi][1]; t += 1 / 96) m = Math.max(m, lipsyncAt(scene, l.speaker, t).ch.jawOpen ?? 0);
      if (m < thr) {
        const e = count.get(bare) ?? { n: 0, ex: `${f.replace('.json', '')} ${l.speaker} ${w.t0.toFixed(2)} ${m.toFixed(2)}` };
        e.n++;
        count.set(bare, e);
      }
    }
  }
}
const rows = [...count.entries()].sort((a, b) => b[1].n - a[1].n);
console.log(`${rows.reduce((s, r) => s + r[1].n, 0)} of ${total} words under ${thr}`);
for (const [w, e] of rows.slice(0, 60)) console.log(w.padEnd(14), String(e.n).padStart(4), ' e.g.', e.ex);
