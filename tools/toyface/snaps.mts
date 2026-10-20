// The speech's motion, frame by frame (no browser): how far each speech channel moves in one frame, where it snaps, and
// how busy the jaw is. npx tsx tools/toyface/snaps.mts <worktree> [fps] [films...]   (default 30 fps, the films in the show)
//   - per film: the 99th-percentile and the largest one-frame change of jawOpen, mouthClose and the lips' shapes;
//   - the ten largest one-frame changes over all films (time, actor, word, channel, from -> to);
//   - the jaw's turns per second of speech (a rise or fall of 0.08+ that reverses: chatter).
// pixar-face, run 5.
const [R0, fpsA, ...filmsA] = process.argv.slice(2);
const R = (R0 ?? '.').replace(/\/$/, '');
const fs = await import('node:fs');
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const fps = Number(fpsA ?? 30);
const films = filmsA.length ? filmsA : fs.readdirSync(R + '/public/show/timing').filter((f: string) => /^book-\d\d/.test(f)).map((f: string) => f.replace(/\.json$/, ''));
const CH = ['jawOpen', 'mouthClose', 'lipPucker', 'lipFunnel', 'lipTuckD', 'upperLipRaiseL', 'lipStretchL', 'lipCornerPullL', 'lipCornerDepressL'];
const big: { d: number; film: string; who: string; t: number; c: string; a: number; b: number; w: string }[] = [];
let turnsAll = 0, secsAll = 0;
for (const film of films) {
  const timing = JSON.parse(fs.readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipsyncAt>[0];
  const who = [...new Set(timing.lines.map((l: { speaker: string }) => l.speaker))] as string[];
  const ds: Record<string, number[]> = Object.fromEntries(CH.map((c) => [c, []]));
  let turns = 0, secs = 0;
  for (const id of who) {
    const lines = timing.lines.filter((l: { speaker: string }) => l.speaker === id);
    const words = lines.flatMap((l: { words: { t0: number; t1: number; text: string }[] }) => l.words);
    for (const l of lines) {
      const t0 = l.t0 - 0.2, t1 = l.t1 + 0.3;
      let prev: Record<string, number> | null = null;
      let dir = 0, ext = 0;
      for (let f = Math.floor(t0 * fps); f <= Math.ceil(t1 * fps); f++) {
        const t = f / fps;
        const ch = lipsyncAt(scene, id, t).ch as Record<string, number>;
        const cur = Object.fromEntries(CH.map((c) => [c, ch[c] ?? 0]));
        if (prev) {
          for (const c of CH) {
            const d = Math.abs(cur[c] - prev[c]);
            ds[c].push(d);
            if (d > 0.3) big.push({ d, film, who: id, t, c, a: prev[c], b: cur[c], w: words.find((x: { t0: number; t1: number }) => t >= x.t0 - 0.12 && t <= x.t1 + 0.05)?.text ?? '' });
          }
          // (the jaw's turns: a move of 0.08+ one way, then 0.08+ back)
          const j = cur.jawOpen;
          if (dir >= 0 && j < ext - 0.08) { if (dir > 0) turns++; dir = -1; ext = j; }
          else if (dir <= 0 && j > ext + 0.08) { if (dir < 0) turns++; dir = 1; ext = j; }
          else ext = dir > 0 ? Math.max(ext, j) : dir < 0 ? Math.min(ext, j) : j;
        }
        prev = cur;
      }
      secs += l.t1 - l.t0;
    }
  }
  const q = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : 0);
  console.log(film.padEnd(22), CH.map((c) => `${c.replace(/L$/, '')} ${q(ds[c], 0.99).toFixed(2)}/${Math.max(0, ...ds[c]).toFixed(2)}`).join('  '), `| jaw turns/s ${(turns / Math.max(1, secs)).toFixed(2)}`);
  turnsAll += turns;
  secsAll += secs;
}
console.log(`all: jaw turns per second of speech ${(turnsAll / secsAll).toFixed(2)}`);
big.sort((a, b) => b.d - a.d);
console.log('largest one-frame changes:');
for (const x of big.filter((y) => !process.env.ONLY || y.c === process.env.ONLY).slice(0, Number(process.env.TOP ?? 12))) console.log(`  ${x.film} ${x.who} ${x.t.toFixed(3)} "${x.w}" ${x.c} ${x.a.toFixed(2)} -> ${x.b.toFixed(2)}`);
const byC: Record<string, number> = {};
for (const x of big) byC[x.c] = (byC[x.c] ?? 0) + 1;
console.log('one-frame changes over 0.3 by channel:', JSON.stringify(byC));
