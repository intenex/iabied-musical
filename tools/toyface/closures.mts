// Every M/B/P in the show (no browser): how many frames at 30 fps the lips are shut (mouthClose >= 0.95) round it; a closure
// shut for one frame or none reads as an open mouth on the B of "job" (pixar-face, run 5).
//   npx tsx tools/toyface/closures.mts <worktree>   (8ea0abff: 621 closures, one shut a single frame; 9272f2bb: none)
// (run 6: the window runs to the letter's end + 0.25 s, was + 0.05: lipsync.ts SPEECH_ALIGN moves a word's letters to the clean
// voice, up to 0.25 s, and "Somewhere"/"Somebody" read one frame only for the window's cut; shut.mts checks every closure key on
// the films' frame grid)
const R = process.argv[2];
const fs = await import('node:fs');
const { lipsyncAt, voiceWordSpans } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const files = fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d/.test(f));
let n = 0, bad = 0, one = 0; const ex: string[] = [];
for (const f of files) {
  const timing = JSON.parse(fs.readFileSync(R + '/public/show/timing/' + f, 'utf8'));
  const scene = { timing } as any;
  for (const l of timing.lines) {
    const c = l.chars; if (!c) continue;
    // (pixar-lips r2: a word WORD_SPAN moved to the voice's time is looked for there, its letter at the same share of the word)
    const vs = voiceWordSpans(l), toks = [...c.text.matchAll(/\S+/g)];
    const tokOf = (k: number) => toks.findIndex((m: RegExpMatchArray) => k >= m.index! && k < m.index! + m[0].length);
    for (let k = 0; k < c.text.length; k++) {
      const ch = c.text[k].toLowerCase();
      if (!'mbp'.includes(ch)) continue;
      if (ch === 'm' && c.text[k + 1]?.toLowerCase() === 'b') continue;
      if (ch === 'b' && c.text[k - 1]?.toLowerCase() === 'm') continue;
      if (ch === 'p' && c.text[k + 1]?.toLowerCase() === 'h') continue;
      if (ch === 'b' && c.text[k + 1]?.toLowerCase() === 'b') continue;
      if (ch === 'p' && c.text[k + 1]?.toLowerCase() === 'p') continue;
      n++;
      let shut = 0;
      const ti = tokOf(k), w = l.words[ti];
      const mv = (x: number) => (w && (vs[ti][0] !== w.t0 || vs[ti][1] !== w.t1) && w.t1 > w.t0 ? vs[ti][0] + ((x - w.t0) * (vs[ti][1] - vs[ti][0])) / (w.t1 - w.t0) : x);
      for (let t = mv(c.t0[k]) - 0.3; t <= mv(c.t1[k]) + 0.25; t += 1 / 30) {
        const r = lipsyncAt(scene, l.speaker, t).ch as Record<string, number>;
        if ((r.mouthClose ?? 0) >= 0.95) shut++;
      }
      if (shut === 0) { bad++; if (ex.length < 8) ex.push(`${f} ${l.speaker} ${c.t0[k].toFixed(2)} "${c.text.slice(Math.max(0, k - 6), k + 6)}"`); }
      else if (shut === 1) one++;
    }
  }
}
console.log(`${n} closures: never shut ${bad}, shut one frame ${one}`); console.log(ex.join('\n'));
