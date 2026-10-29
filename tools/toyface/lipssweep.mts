// npx tsx tools/toyface/lipssweep.mts <tree> [films...]   (pixar-lips r2, 2026-10-30; no browser; ffmpeg)
// Every line of the book films, every 10 ms, the clean voice (at the line's true placement, tools/toyface/voicemap.mts) against
// the mouth as it plays (lipsyncAt's jawOpen and mouthClose): the spans a viewer sees as a wrong mouth.
//   SHUT  the voice speaking (within 12 dB of the line's loud level, its 90th percentile) for SHUT_MIN s or more while the mouth
//         stays shut (jawOpen under 0.06 with the lips apart, from 0.08 s before): a word said with no mouth. A closure (the lips
//         together, mouthClose over 0.5: a voiced "m") isn't one
//   OPEN  the mouth open (jawOpen over 0.15, the lips apart) for OPEN_MIN s or more while the voice is silent (30 dB under the
//         line's loud level) from 0.03 s before to 0.15 s after: a mouth open in the silence, not leading a sound or settling
//         after one
// Prints each span with the word the timing has there, then the totals. TOY_OFF as lipsync.ts. A span at a line's start with no
// word ("-") is usually the voice's performed [tag] (a sigh, a laugh, a yawn: the acting's, not the lip-sync's).
import { readFileSync, readdirSync } from 'node:fs';
import { voiceOf, envAt } from './voicemap.mts';
const R = process.argv[2].replace(/\/$/, '');
const filmsA = process.argv.slice(3);
const { lipsyncAt } = await import(R + '/src/cinema/look/toy/lipsync.ts');
const films = filmsA.length ? filmsA : readdirSync(R + '/public/show/timing').filter((f) => /^book-\d/.test(f)).map((f) => f.replace(/\.json$/, ''));
const SHUT_MIN = Number(process.env.SHUT_MIN ?? 0.12), OPEN_MIN = Number(process.env.OPEN_MIN ?? 0.1);
let nShut = 0, nOpen = 0, tShut = 0, tOpen = 0, nLines = 0;
const out: string[] = [];
for (const film of films) {
  const timing = JSON.parse(readFileSync(`${R}/public/show/timing/${film}.json`, 'utf8'));
  const scene = { timing } as Parameters<typeof lipsyncAt>[0];
  for (const l of timing.lines ?? []) {
    const v = voiceOf(R, l, 'offset');
    if (!v) continue;
    const t0 = l.t0 + 0.05, n = Math.floor((l.t1 - 0.05 - t0) * 100);
    if (n < 10) continue;
    nLines++;
    const E: number[] = [], J: number[] = [], C: number[] = [];
    for (let i = 0; i < n; i++) {
      E.push(envAt(v.x, v.toClip(t0 + i / 100)));
      const r = lipsyncAt(scene, l.speaker, t0 + i / 100) as { ch: Record<string, number> };
      J.push(r.ch.jawOpen ?? 0);
      C.push(r.ch.mouthClose ?? 0);
    }
    const loud = [...E].sort((a, b) => a - b)[Math.floor(E.length * 0.9)];
    const wordAt = (t: number) => l.words.find((w: { t0: number; t1: number }) => t >= w.t0 - 0.05 && t <= w.t1 + 0.05)?.text ?? '-';
    const spans = (pred: (i: number) => boolean, min: number) => {
      const res: [number, number][] = [];
      let a = -1;
      for (let i = 0; i <= n; i++) {
        if (i < n && pred(i)) {
          if (a < 0) a = i;
        } else if (a >= 0) {
          if ((i - a) / 100 >= min) res.push([a, i]);
          a = -1;
        }
      }
      return res;
    };
    const shut = spans((i) => E[i] > loud - 12 && J.slice(Math.max(0, i - 8), i + 1).every((j, q) => j < 0.06 && C[Math.max(0, i - 8) + q] < 0.5), SHUT_MIN);
    const open = spans((i) => J[i] > 0.15 && C[i] < 0.5 && E.slice(Math.max(0, i - 3), Math.min(n, i + 16)).every((e) => e < loud - 30), OPEN_MIN);
    const at = (i: number) => (t0 + i / 100).toFixed(2);
    for (const [a, b] of shut) {
      nShut++;
      tShut += (b - a) / 100;
      out.push(`SHUT ${film} ${l.speaker} ${at(a)}-${at(b)} (${((b - a) / 100).toFixed(2)} s) "${wordAt(t0 + a / 100)}".."${wordAt(t0 + b / 100)}" | ${l.text.slice(0, 70)}`);
    }
    for (const [a, b] of open) {
      nOpen++;
      tOpen += (b - a) / 100;
      out.push(`OPEN ${film} ${l.speaker} ${at(a)}-${at(b)} (${((b - a) / 100).toFixed(2)} s) jaw ${Math.max(...J.slice(a, b)).toFixed(2)} "${wordAt(t0 + a / 100)}" | ${l.text.slice(0, 70)}`);
    }
  }
}
console.log(out.join('\n'));
console.log(`${nLines} lines; SHUT (the voice ${SHUT_MIN}+ s, the mouth shut): ${nShut} spans, ${tShut.toFixed(2)} s; OPEN (the mouth open ${OPEN_MIN}+ s in silence): ${nOpen} spans, ${tOpen.toFixed(2)} s; TOY_OFF=${process.env.TOY_OFF ?? ''}`);
