// npx tsx tools/toyface/relsnap.mts <worktree> (no browser; pixar-face, run 6)
// relsnap.mts <wt> : on the 30 fps grid, every one-frame jaw rise over 0.4 and what the frame before was (shut lips: a
// closure's release; else), with the word
const [R] = process.argv.slice(2);
const fs = await import('node:fs');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f)).map((f: string) => f.replace('.json', ''));
let n = 0, rel = 0, fv = 0, other = 0; const ex: string[] = [];
for (const film of films) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + film + '.json', 'utf8'));
  const scene = { timing } as any;
  for (const l of timing.lines) {
    let prev: any = null;
    for (let f = Math.floor((l.t0 - 0.2) * 30); f <= Math.ceil((l.t1 + 0.2) * 30); f++) {
      const c = lipsyncAt(scene, l.speaker, f / 30).ch as any;
      if (prev) {
        const d = (c.jawOpen ?? 0) - (prev.jawOpen ?? 0);
        if (d > 0.4) {
          n++;
          if ((prev.mouthClose ?? 0) > 0.5) rel++; else if ((prev.lipTuckD ?? 0) > 0.5) fv++; else other++;
          if (ex.length < 12) ex.push(`${film} ${l.speaker} ${(f / 30).toFixed(3)} ${(prev.jawOpen ?? 0).toFixed(2)}->${(c.jawOpen ?? 0).toFixed(2)} close ${(prev.mouthClose ?? 0).toFixed(2)} tuck ${(prev.lipTuckD ?? 0).toFixed(2)}`);
        }
      }
      prev = c;
    }
  }
}
console.log(`one-frame jaw rises over 0.4: ${n} (after shut lips ${rel}, after an F/V ${fv}, else ${other})`);
console.log(ex.join('\n'));
