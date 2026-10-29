// npx tsx tools/toyface/envcorr.mts <worktree> [films...]   (pixar-face, run 7; no browser; ffmpeg)
// The mouth against the clean voice, every frame of every line (not only the fitted words): the clean clip's loudness
// envelope (RMS dB, 20 ms windows, mapped to scene time through the line's characters) against the jaw as the mouth plays
// it (lipsyncAt's jaw, at 100 Hz), per line, both made zero-mean and correlated at lags from -0.15 to +0.15 s. Prints the
// mean correlation at the best common lag (the mouth's lead), and per lag; and how many lines peak within one frame of it.
// Higher is better: an independent check on lipsync.ts SPEECH_ALIGN and speechalign.mts's fit (TOY_ALIGN=0: the aligner's
// letters alone). Words in [tags] (laughs) are left in the envelope.
// ENVCORR_MAP=offset (pixar-lips r2): the voice at the line's true placement in the scene, not through its characters, whose
// first and last words tools/voice/align.ts fits to the audio (tools/toyface/voicemap.mts says why); the default is as it was.
import { readFileSync, readdirSync } from 'node:fs';
import { voiceOf, envAt } from './voicemap.mts';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const MAP = process.env.ENVCORR_MAP === 'offset' ? 'offset' : 'chars';
const HZ = 100, LAGS = Array.from({ length: 31 }, (_, i) => (i - 15) / HZ);
const sums = LAGS.map(() => 0);
const best: number[] = [];
let nL = 0;
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipsyncAt>[0];
  for (const l of timing.lines ?? []) {
    // (the clean clip in scene time: ENVCORR_MAP=offset at the line's true placement, else through its characters, as it was;
    // tools/toyface/voicemap.mts)
    const v = voiceOf(R, l, MAP);
    if (!v) continue;
    const { x, toClip } = v;
    const env = (tc: number) => envAt(x, tc);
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
console.log(`${MAP === 'offset' ? '[map: offset] ' : ''}${nL} lines; mean correlation at the best common lag (${(LAGS[bi] * 1000).toFixed(0)} ms, jaw at t ${LAGS[bi] >= 0 ? '+' : ''}${(LAGS[bi] * 1000).toFixed(0)} ms vs the voice at t): ${mean[bi].toFixed(4)}; lines whose own best lag is within a frame of it: ${within} (${((within / Math.max(1, nL)) * 100).toFixed(0)}%)`);
console.log('by lag (ms: r): ' + LAGS.filter((_, i) => i % 3 === 0).map((L) => `${(L * 1000).toFixed(0)}: ${mean[LAGS.indexOf(L)].toFixed(3)}`).join('  '));
