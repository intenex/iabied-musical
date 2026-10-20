// npx tsx tools/toyface/wordsyl.mts <wt> [from] [to] : every word in the scripts (by frequency, ranks from..to): its syllables as lipsync.ts says them
// (each vowel key's shape and the jaw J asked), and its consonant keys, e.g. "smartest  S MBP [A 1.00] R(post) L [E 0.84] S L"
const [R, aS, bS] = process.argv.slice(2);
const fs = await import('node:fs');
const { lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const cnt = new Map<string, number>();
for (const f of fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f))) {
  const t = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  for (const l of t.lines ?? []) for (const w of l.words ?? []) for (const p of w.text.split(/[^A-Za-z']+/)) { const b = p.toLowerCase().replace(/^'+|'+$/g, ''); if (/[a-z]/.test(b)) cnt.set(b, (cnt.get(b) ?? 0) + 1); }
}
const words = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(Number(aS ?? 0), Number(bS ?? 99999));
for (const [w, n] of words) {
  const L = w.length, t0 = 1, dt = Math.max(0.06, 0.4 / L);
  const chars = { text: w, t0: [...w].map((_, k) => t0 + k * dt), t1: [...w].map((_, k) => t0 + (k + 1) * dt) };
  const scene = { timing: { lines: [{ speaker: 'X', text: w, tags: [], emph: [], t0: 0.9, t1: t0 + L * dt, words: [{ text: w, t0: 1, t1: t0 + L * dt }], chars }] } } as any;
  const tr = lipKeysOf(scene, 'X');
  const ks = [...tr.lips].sort((a: any, b: any) => (a.snd ?? a.t0 + 0.05) - (b.snd ?? b.t0 + 0.05));
  const s = ks.map((k: any) => k.jk ? `[${k.shape} ${k.jk.J.toFixed(2)}]` : k.shape + (k.post ? '(post)' : '')).join(' ');
  console.log(String(n).padStart(3), w.padEnd(16), s);
}
