// npx tsx tools/toyface/stress.mts <worktree> [all] : every word in the scripts with two or more syllables said at full
// size (not unstressed by UNSTRESSED or STRESS), by frequency: the words lipsync.ts STRESS should list (the stressed syllable
// gets the jaw, the others UNSTRESSED's). `all`: every word of two syllables or more. (no browser; pixar-face, run 6)
const [R, mode] = process.argv.slice(2);
const fs = await import('node:fs');
const { syllablesOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const cnt = new Map<string, number>();
for (const f of fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f))) {
  const t = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  for (const l of t.lines ?? []) for (const w of l.words ?? []) for (const p of w.text.split(/[^A-Za-z']+/)) {
    const b = p.replace(/^'+|'+$/g, '');
    if (/[a-z]/i.test(b) && !/^[A-Z]{2,4}$/.test(b)) cnt.set(b.toLowerCase(), (cnt.get(b.toLowerCase()) ?? 0) + 1);
  }
}
let n = 0;
for (const [w, k] of [...cnt].sort((a, b) => b[1] - a[1])) {
  const sy = syllablesOf(w);
  if (sy.length < 2) continue;
  const full = sy.filter((g: { weak: boolean }) => !g.weak).length;
  if (mode !== 'all' && full < 2) continue;
  n++;
  console.log(String(k).padStart(3), w.padEnd(20), sy.map((g: { grp: string; weak: boolean; prim: boolean }) => (g.prim ? g.grp.toUpperCase() + "'" : g.weak ? g.grp.toLowerCase() : g.grp.toUpperCase())).join('-'));
}
console.log(n, 'words');
