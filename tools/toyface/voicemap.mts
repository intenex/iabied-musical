// tools/toyface/voicemap.mts (pixar-lips r2, 2026-10-30): a line's clean voice clip in scene time, for the probes that measure
// the mouth against the voice (envcorr.mts, lipssweep.mts).
//
// voiceOf(R, line) returns the clip's samples (16 kHz mono) and the line's map from scene time to clip time, two ways:
//   'chars'   through every one of the line's characters (envcorr.mts as it was): the timing's characters are the clip's
//             aligned times plus the line's placement, except the first and the last word, which tools/voice/align.ts fitToSpan
//             fits to the audio's onset and loud end; mapped through those, the voice at a line's edges was stretched or
//             squeezed onto wherever the mouth's (the aligner's) first and last words sat, "...No." (19 35.33, 0.27 s late)
//             read as in sync
//   'offset'  one offset per line, as tools/voice/assemble.ts places the trimmed clip (scene = clip + t0 - max(0, onset - PAD)):
//             the interior words' (they keep the aligner's times), else the last word's first letter (fitToSpan keeps it), else
//             the clip's own onset as assemble.ts trim() finds it (the first sound over -45 dB of the clip's peak, 10 ms frames,
//             gaps under 0.2 s bridged, sounds under 0.08 s dropped, from 0.4 s before the aligner's first word, or the clip's
//             start under a leading [tag]); it agrees with the interior words' offset to the millisecond on 263 of 263 lines
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

export type VoiceLine = { t0: number; chars?: { text: string; t0: number[]; t1: number[] }; clip?: string };
export function voiceOf(R: string, l: VoiceLine, mode: 'chars' | 'offset' = 'chars'): { x: Int16Array; toClip: (t: number) => number } | null {
  const c = l.chars;
  if (!c || !l.clip || !existsSync(`${R}/${l.clip}`)) return null;
  const a = JSON.parse(readFileSync(`${R}/${l.clip.replace(/\.mp3$/, '.json')}`, 'utf8')).alignment;
  if (!a) return null;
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
  if (at < 0) return null;
  const lead = ls.length - ls.trimStart().length;
  const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', `${R}/${l.clip}`, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 28 }).stdout as Buffer;
  const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
  const cs: number[] = a.character_start_times_seconds;
  if (mode === 'offset') {
    const words = [...ls.matchAll(/\S+/g)];
    let off = NaN;
    if (words.length >= 2) {
      const q = words[1].index!;
      const ci = pIdx[at + q - lead], li = lIdx[q];
      if (ci !== undefined && li !== undefined) off = c.t0[li] - cs[ci];
    }
    if (!Number.isFinite(off)) {
      const hop = 160, nf = Math.ceil(x.length / hop), rms = new Float64Array(nf);
      let peak = 0;
      for (let f = 0; f < nf; f++) {
        let s = 0;
        const a0 = f * hop, b0 = Math.min(x.length, a0 + hop);
        for (let i = a0; i < b0; i++) s += (x[i] / 32768) ** 2;
        rms[f] = Math.sqrt(s / Math.max(1, b0 - a0));
        peak = Math.max(peak, rms[f]);
      }
      const thr = Math.max(peak * 10 ** (-45 / 20), 10 ** (-70 / 20));
      const lead0 = /^\s*\[/.test(a.characters.join(''));
      let s0 = 0;
      for (let i = 0, dp = 0; i < a.characters.length; i++) {
        const ch = a.characters[i];
        if (ch === '[') dp++;
        else if (ch === ']') dp--;
        else if (dp === 0 && !/\s/.test(ch)) {
          s0 = cs[i];
          break;
        }
      }
      const sounds: [number, number][] = [];
      for (let f = 0; f < nf; f++) {
        if (!(rms[f] > thr)) continue;
        const L = sounds[sounds.length - 1];
        if (L && (f - L[1]) * 0.01 <= 0.2) L[1] = f + 1;
        else sounds.push([f, f + 1]);
      }
      const keep = sounds.filter(([p0, p1]) => (p1 - p0) * 0.01 >= 0.08 && p1 * 0.01 > (lead0 ? 0 : s0 - 0.4));
      off = l.t0 - Math.max(0, (keep.length ? keep[0][0] * 0.01 : s0) - 0.04);
    }
    return { x, toClip: (t: number) => t - off };
  }
  // (clip time, scene time) pairs at each letter's start, increasing
  const map: [number, number][] = [];
  for (let q = lead; q < ls.length; q++) {
    if (/\s/.test(ls[q])) continue;
    const ci = pIdx[at + q - lead], li = lIdx[q];
    const cst = cs[ci], sst = c.t0[li];
    if (cst === undefined || sst === undefined) continue;
    if (map.length && (cst <= map[map.length - 1][0] || sst <= map[map.length - 1][1])) continue;
    map.push([cst, sst]);
  }
  if (map.length < 4) return null;
  const toClip = (t: number) => {
    // scene -> clip through the pairs (piecewise linear; flat outside)
    if (t <= map[0][1]) return map[0][0] + (t - map[0][1]);
    for (let i = 1; i < map.length; i++)
      if (t <= map[i][1]) {
        const [c0, s0] = map[i - 1], [c1, s1] = map[i];
        return c0 + ((t - s0) * (c1 - c0)) / (s1 - s0);
      }
    const [cl, sl] = map[map.length - 1];
    return cl + (t - sl);
  };
  return { x, toClip };
}
/** the clip's loudness (RMS dB, 20 ms window centred on clip time tc, floored at -60) */
export function envAt(x: Int16Array, tc: number) {
  const k0 = Math.max(0, Math.round((tc - 0.01) * 16000)), k1 = Math.min(x.length, k0 + 320);
  if (k1 <= k0) return -80;
  let s = 0;
  for (let k = k0; k < k1; k++) s += (x[k] / 32768) ** 2;
  return Math.max(-60, 20 * Math.log10(Math.sqrt(s / (k1 - k0)) + 1e-9));
}
