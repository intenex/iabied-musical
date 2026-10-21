// npx tsx tools/toyface/envcorr.mts <worktree> [films...]   (pixar-face, run 7; no browser; ffmpeg)
// The mouth against the clean voice, every frame of every line (not only the fitted words): the clean clip's loudness
// envelope (RMS dB, 20 ms windows, mapped to scene time through the line's characters) against the jaw as the mouth plays
// it (lipsyncAt's jaw, at 100 Hz), per line, both made zero-mean and correlated at lags from -0.15 to +0.15 s. Prints the
// mean correlation at the best common lag (the mouth's lead), and per lag; and how many lines peak within one frame of it.
// Higher is better: an independent check on lipsync.ts SPEECH_ALIGN and speechalign.mts's fit (TOY_ALIGN=0: the aligner's
// letters alone). Words in [tags] (laughs) are left in the envelope.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const HZ = 100, LAGS = Array.from({ length: 31 }, (_, i) => (i - 15) / HZ);
const sums = LAGS.map(() => 0);
const best: number[] = [];
let nL = 0;
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipsyncAt>[0];
  for (const l of timing.lines ?? []) {
    const c = l.chars;
    if (!c || !l.clip || !existsSync(`${R}/${l.clip}`)) continue;
    const a = JSON.parse(readFileSync(`${R}/${l.clip.replace(/\.mp3$/, '.json')}`, 'utf8')).alignment;
    if (!a) continue;
    // the line's characters <-> the clip's (tags dropped, whitespace runs as one)
    const plain: string[] = [], pIdx: number[] = [];
    let depth = 0;
    a.characters.forEach((x: string, i: number) => {
      if (x === '[') return void depth++;
      if (x === ']') return void depth--;
      if (depth > 0) return;
      const sp = /\s/.test(x);
      if (sp && (!plain.length || plain[plain.length - 1] === ' ')) return;
      plain.push(sp ? ' ' : x);
      pIdx.push(i);
    });
    const lin: string[] = [], lIdx: number[] = [];
    [...c.text].forEach((x: string, i: number) => {
      const sp = /\s/.test(x);
      if (sp && (!lin.length || lin[lin.length - 1] === ' ')) return;
      lin.push(sp ? ' ' : x);
      lIdx.push(i);
    });
    const ls = lin.join('').trimEnd(), at = plain.join('').indexOf(ls.trimStart());
    if (at < 0) continue;
    const lead = ls.length - ls.trimStart().length;
    // (clip time, scene time) pairs at each letter's start, increasing
    const map: [number, number][] = [];
    for (let q = lead; q < ls.length; q++) {
      if (/\s/.test(ls[q])) continue;
      const ci = pIdx[at + q - lead], li = lIdx[q];
      const cs = a.character_start_times_seconds[ci], ss = c.t0[li];
      if (cs === undefined || ss === undefined) continue;
      if (map.length && (cs <= map[map.length - 1][0] || ss <= map[map.length - 1][1])) continue;
      map.push([cs, ss]);
    }
    if (map.length < 4) continue;
    const toClip = (t: number) => {
      // scene -> clip through the pairs (piecewise linear; flat outside)
      if (t <= map[0][1]) return map[0][0] + (t - map[0][1]);
      for (let i = 1; i < map.length; i++) if (t <= map[i][1]) { const [c0, s0] = map[i - 1], [c1, s1] = map[i]; return c0 + ((t - s0) * (c1 - c0)) / (s1 - s0); }
      const [cl, sl] = map[map.length - 1];
      return cl + (t - sl);
    };
    const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', `${R}/${l.clip}`, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).stdout as Buffer;
    const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
    const env = (tc: number) => {
      const k0 = Math.max(0, Math.round((tc - 0.01) * 16000)), k1 = Math.min(x.length, k0 + 320);
      if (k1 <= k0) return -80;
      let s = 0;
      for (let k = k0; k < k1; k++) s += (x[k] / 32768) ** 2;
      return Math.max(-60, 20 * Math.log10(Math.sqrt(s / (k1 - k0)) + 1e-9));
    };
    const t0 = l.t0 + 0.05, t1 = l.t1 - 0.05, n = Math.floor((t1 - t0) * HZ);
    if (n < 60) continue;
    const E = new Float64Array(n), Jw = new Float64Array(n + 30);
    for (let i = 0; i < n; i++) E[i] = env(toClip(t0 + i / HZ));
    for (let i = 0; i < n + 30; i++) Jw[i] = lipsyncAt(scene, l.speaker, t0 + (i - 15) / HZ).jaw;
    const mE = E.reduce((s, v) => s + v, 0) / n;
    const corr = LAGS.map((_, li) => {
      // the jaw at t + lag - 0.15 ... (li - 15) frames: jaw leads the sound by lag when lag < 0
      let sJ = 0;
      for (let i = 0; i < n; i++) sJ += Jw[i + li];
      const mJ = sJ / n;
      let num = 0, dE = 0, dJ = 0;
      for (let i = 0; i < n; i++) { const e = E[i] - mE, j = Jw[i + li] - mJ; num += e * j; dE += e * e; dJ += j * j; }
      return dE > 0 && dJ > 0 ? num / Math.sqrt(dE * dJ) : 0;
    });
    corr.forEach((v, i) => (sums[i] += v));
    best.push(LAGS[corr.indexOf(Math.max(...corr))]);
    nL++;
  }
}
const mean = sums.map((v) => v / Math.max(1, nL));
const bi = mean.indexOf(Math.max(...mean));
const within = best.filter((b) => Math.abs(b - LAGS[bi]) <= 1 / 30 + 1e-9).length;
console.log(`${nL} lines; mean correlation at the best common lag (${(LAGS[bi] * 1000).toFixed(0)} ms, jaw at t ${LAGS[bi] >= 0 ? '+' : ''}${(LAGS[bi] * 1000).toFixed(0)} ms vs the voice at t): ${mean[bi].toFixed(4)}; lines whose own best lag is within a frame of it: ${within} (${((within / Math.max(1, nL)) * 100).toFixed(0)}%)`);
console.log('by lag (ms: r): ' + LAGS.filter((_, i) => i % 3 === 0).map((L) => `${(L * 1000).toFixed(0)}: ${mean[LAGS.indexOf(L)].toFixed(3)}`).join('  '));
