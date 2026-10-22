// npx tsx tools/toyface/vowelvis.mts <wt> [n] [films...] : every syllable's vowel (a jaw key with its lip keys): how much of the jaw it asks for
// (J, less ROUND's cut for a rounded vowel) is seen (ch.jawOpen) at best over its lips' window. Prints the distribution and
// the worst n. A vowel eaten by the consonants round it (a closure's release, an S's clamp, a pucker spreading in) shows here.
const [R, nS, ...filmsA] = process.argv.slice(2);
const N = Number(nS ?? 30);
const fs = await import('node:fs');
const { lipsyncAt, lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f)).map((f: string) => f.replace('.json', ''));
const RND = new Set(['U', 'UL', 'O', 'W', 'R', 'CH']);
const rows: { r: number; vis: number; J: number; s: string }[] = [];
for (const film of films) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + film + '.json', 'utf8'));
  const scene = { timing } as any;
  const who = [...new Set(timing.lines.map((l: any) => l.speaker))] as string[];
  for (const id of who) {
    const tr = lipKeysOf(scene, id);
    const words = timing.lines.filter((l: any) => l.speaker === id).flatMap((l: any) => l.words);
    const byJ = new Map<any, any[]>();
    for (const k of tr.lips) if (k.jk) { if (!byJ.has(k.jk)) byJ.set(k.jk, []); byJ.get(k.jk)!.push(k); }
    for (const [jk, ks] of byJ) {
      if (jk.J < 0.25) continue;
      const a = Math.min(...ks.map((k: any) => k.t0)), b = Math.max(...ks.map((k: any) => k.t1));
      const rnd = ks.every((k: any) => RND.has(k.shape)) ? 0.6 : 1;
      let vis = 0;
      for (let t = a; t <= b + 0.03; t += 1 / 120) vis = Math.max(vis, (lipsyncAt(scene, id, t).ch as any).jawOpen ?? 0);
      const want = jk.J * rnd;
      const tm = (a + b) / 2 + 0.05;
      const w = words.find((w: any) => tm >= w.t0 - 0.03 && tm <= w.t1 + 0.03);
      rows.push({ r: vis / want, vis, J: want, s: `${film} ${id} ${tm.toFixed(2)} "${w?.text ?? '?'}" ${ks.map((k: any) => k.shape).join('>')}` });
    }
  }
}
rows.sort((a, b) => a.r - b.r);
const q = (f: (x: any) => boolean) => rows.filter(f).length;
const big = rows.filter((x) => x.J >= 0.6);
console.log(`${rows.length} vowels (J>=0.25); seen < 0.5 of asked: ${q((x) => x.r < 0.5)}, < 0.7: ${q((x) => x.r < 0.7)}; mean ${(rows.reduce((s, x) => s + Math.min(1, x.r), 0) / rows.length).toFixed(3)}`);
console.log(`  open (asked >= 0.6): ${big.length}; seen < 0.5: ${big.filter((x) => x.r < 0.5).length}, < 0.7: ${big.filter((x) => x.r < 0.7).length}; mean ${(big.reduce((s, x) => s + Math.min(1, x.r), 0) / big.length).toFixed(3)}`);
for (const x of rows.slice(0, N)) console.log(x.r.toFixed(2), 'seen', x.vis.toFixed(2), 'asked', x.J.toFixed(2), x.s);
