// npx tsx tools/toyface/glide.mts <worktree> : every glide (two vowel shapes in one syllable) whose first half is open and
// unrounded ("out" A>U, "time" A>I, "say" E>I): the pucker and the jaw at the first half's middle, and the ones puckered over
// 0.5 (a rounding spread back over the "ah"). (no browser; pixar-face, run 6)
const [R] = process.argv.slice(2);
const fs = await import('node:fs');
const { lipsyncAt, lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f)).map((f: string) => f.replace('.json', ''));
const by: Record<string, { n: number; pk: number; jr: number; ex: string[] }> = {};
for (const film of films) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + film + '.json', 'utf8'));
  const scene = { timing } as any;
  for (const id of new Set(timing.lines.map((l: any) => l.speaker)) as Set<string>) {
    const tr = lipKeysOf(scene, id);
    const words = timing.lines.filter((l: any) => l.speaker === id).flatMap((l: any) => l.words);
    const ks = tr.lips;
    for (let i = 0; i < ks.length; i++) {
      const a = ks[i];
      if (!a.vowel || !a.jk) continue;
      const b = ks.find((x: any, j: number) => j !== i && x.jk === a.jk && x.t0 >= a.t0 && x !== a);
      if (!b || !['A', 'E', 'AW'].includes(a.shape)) continue;
      const kind = a.shape + '>' + b.shape;
      // the first half's middle (its own key's span)
      const tm = (a.t0 + a.t1) / 2;
      let pk = 0, jw = 0;
      { const c = lipsyncAt(scene, id, tm).ch as any; pk = c.lipPucker ?? 0; jw = c.jawOpen ?? 0; }
      const e = (by[kind] ??= { n: 0, pk: 0, jr: 0, ex: [] });
      e.n++; e.pk += pk; e.jr += jw / a.jk.J;
      const w = words.find((w: any) => tm + 0.05 >= w.t0 - 0.03 && tm + 0.05 <= w.t1 + 0.03)?.text;
      if (pk > 0.5 && e.ex.length < 6) e.ex.push(`${film} ${id} ${tm.toFixed(2)} "${w}" pucker ${pk.toFixed(2)}`);
    }
  }
}
for (const [k, e] of Object.entries(by)) console.log(k.padEnd(6), 'n', e.n, 'mean pucker in the first half', (e.pk / e.n).toFixed(2), 'jaw/asked', (e.jr / e.n).toFixed(2), '|', e.ex.join(' | '));
