// npx tsx tools/toyface/shut.mts <worktree> [fps] (V=1: examples; W=n: the n least-seen vowels) (no browser; pixar-face, run 6)
// shut.mts <wt> [fps] : on the films' frame grid (f / fps), every closure key's shut run (mouthClose >= 0.95):
// closures shut 0 or 1 frame, closures merged with the next one across a vowel (no opening between), and every vowel's
// best visible jaw on the frame grid vs its ask (J, less ROUND's cut): counts under 0.5 / 0.7
const [R, fpsS] = process.argv.slice(2);
const fps = Number(fpsS ?? 30);
const fs = await import('node:fs');
const { lipsyncAt, lipKeysOf } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f)).map((f: string) => f.replace('.json', ''));
const RND = new Set(['U', 'UL', 'O', 'W', 'R', 'CH']);
let nC = 0, c0 = 0, c1 = 0, merged = 0, nV = 0, v5 = 0, v7 = 0, sumV = 0;
const ex0: string[] = [], ex1: string[] = [], exM: string[] = [], exV: { r: number; s: string }[] = [];
for (const film of films) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + film + '.json', 'utf8'));
  const scene = { timing } as any;
  const who = [...new Set(timing.lines.map((l: any) => l.speaker))] as string[];
  for (const id of who) {
    const tr = lipKeysOf(scene, id);
    const words = timing.lines.filter((l: any) => l.speaker === id).flatMap((l: any) => l.words);
    const wAt = (t: number) => words.find((w: any) => t >= w.t0 - 0.08 && t <= w.t1 + 0.03)?.text ?? '?';
    const cache = new Map<number, any>();
    const at = (f: number) => { let r = cache.get(f); if (!r) cache.set(f, (r = lipsyncAt(scene, id, f / fps).ch)); return r; };
    const shut = (f: number) => (at(f).mouthClose ?? 0) >= 0.95;
    const closes = tr.lips.filter((k: any) => k.close);
    const runOf = (k: any) => {
      // frames shut in the key's own span (its form to its release)
      const a = Math.floor((k.t0 - 0.07) * fps), b = Math.ceil(Math.max(k.t1, k.holdTo ?? k.t1, k.t0 + 0.085) * fps + 0.1 * fps);
      let best: [number, number] | null = null;
      for (let f = a; f <= b; f++) if (shut(f)) {
        let g = f; while (shut(g + 1)) g++;
        let h = f; while (shut(h - 1)) h--;
        if (!best || g - h > best[1] - best[0]) best = [h, g];
        f = g;
      }
      return best;
    };
    let prevRun: [number, number] | null = null, prevK: any = null;
    for (const k of closes) {
      nC++;
      const r = runOf(k);
      const n = r ? r[1] - r[0] + 1 : 0;
      const s = `${film} ${id} ${(k.snd ?? k.t0).toFixed(2)} "${wAt(k.snd ?? k.t0)}"`;
      if (n === 0) { c0++; if (ex0.length < 10) ex0.push(s); }
      else if (n === 1) { c1++; if (ex1.length < 10) ex1.push(s); }
      // merged with the previous closure across a vowel
      if (prevK && r && prevRun && r[0] === prevRun[0] && tr.lips.some((v: any) => v.jk && v.jk.tn + 0.04 > (prevK.snd ?? prevK.t0) && v.jk.tn + 0.04 < (k.snd ?? k.t0)) && k.t0 - prevK.t0 < 0.4) { merged++; if (exM.length < 14) exM.push(s); }
      prevRun = r; prevK = k;
    }
    // vowels on the grid
    const byJ = new Map<any, any[]>();
    for (const k of tr.lips) if (k.jk) { if (!byJ.has(k.jk)) byJ.set(k.jk, []); byJ.get(k.jk)!.push(k); }
    for (const [jk, ks] of byJ) {
      if (jk.J < 0.25) continue;
      const a = Math.min(...ks.map((k: any) => k.t0)), b = Math.max(...ks.map((k: any) => k.t1));
      const rnd = ks.every((k: any) => RND.has(k.shape)) ? 0.6 : 1;
      let vis = 0;
      for (let f = Math.floor(a * fps); f <= Math.ceil((b + 0.03) * fps); f++) vis = Math.max(vis, at(f).jawOpen ?? 0);
      const r = vis / (jk.J * rnd);
      nV++; sumV += Math.min(1, r);
      if (r < 0.5) v5++;
      if (r < 0.7) v7++;
      exV.push({ r, s: `${film} ${id} ${((a + b) / 2 + 0.05).toFixed(2)} "${wAt((a + b) / 2 + 0.05)}" ${ks.map((k: any) => k.shape).join('>')} seen ${vis.toFixed(2)} of ${(jk.J * rnd).toFixed(2)}` });
    }
  }
}
console.log(`${fps} fps: ${nC} closure keys: shut 0 frames ${c0}, 1 frame ${c1}; merged with the one before across a vowel ${merged}`);
console.log(`vowels ${nV}: seen on the grid < 0.5 ${v5}, < 0.7 ${v7}, mean ${(sumV / nV).toFixed(3)}`);
if (process.env.V) { console.log('one frame:', ex1.join(' | ')); console.log('none:', ex0.join(' | ')); console.log('merged:', exM.join(' | ')); }
if (process.env.W) for (const x of exV.sort((a, b) => a.r - b.r).slice(0, Number(process.env.W))) console.log(x.r.toFixed(2), x.s);
