/**
 * Measurement: ITU-R BS.1770 loudness (K-weighting + gating), per-range
 * RMS/peak, and per-frame band envelopes for driving visuals.
 */
import { Biquad } from './filters.ts';
import { toDb } from './math.ts';

/** K-weighting filter pair (coefficients derived for any sample rate, as libebur128) */
function kWeighting(sr: number): [Biquad, Biquad] {
  // stage 1: high shelf
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const s1 = new Biquad(sr).setRaw(
    (Vh + (Vb * K) / Q + K * K) / a0,
    (2 * (K * K - Vh)) / a0,
    (Vh - (Vb * K) / Q + K * K) / a0,
    (2 * (K * K - 1)) / a0,
    (1 - K / Q + K * K) / a0,
  );
  // stage 2: high pass
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sr);
  a0 = 1 + K / Q + K * K;
  const s2 = new Biquad(sr).setRaw(1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  return [s1, s2];
}

/** K-weighted power summed over channels, per 100 ms sub-block */
function kPowerBlocks(L: Float32Array, R: Float32Array, sr: number): { blocks: Float64Array; blockLen: number } {
  const blockLen = Math.round(sr * 0.1);
  const nb = Math.floor(L.length / blockLen);
  const blocks = new Float64Array(nb);
  const [l1, l2] = kWeighting(sr);
  const [r1, r2] = kWeighting(sr);
  let bi = 0;
  let acc = 0;
  let cnt = 0;
  for (let i = 0; i < nb * blockLen; i++) {
    const l = l2.process(l1.process(L[i]));
    const r = r2.process(r1.process(R[i]));
    acc += l * l + r * r;
    if (++cnt === blockLen) {
      blocks[bi++] = acc / blockLen;
      acc = 0;
      cnt = 0;
    }
  }
  return { blocks, blockLen };
}

export interface Loudness {
  integrated: number;
  /** max short-term (3 s) loudness */
  shortTermMax: number;
  /** max momentary (400 ms) loudness */
  momentaryMax: number;
  /** loudness range (LRA-ish: 95th - 10th percentile of short-term, gated) */
  range: number;
}

export function loudness(L: Float32Array, R: Float32Array, sr: number): Loudness {
  const { blocks } = kPowerBlocks(L, R, sr);
  const lk = (p: number) => -0.691 + 10 * Math.log10(p + 1e-20);
  // momentary: 400 ms windows (4 sub-blocks), 75% overlap
  const mom: number[] = [];
  for (let i = 0; i + 4 <= blocks.length; i++) mom.push((blocks[i] + blocks[i + 1] + blocks[i + 2] + blocks[i + 3]) / 4);
  const absGated = mom.filter((p) => lk(p) > -70);
  const meanAbs = absGated.reduce((a, b) => a + b, 0) / Math.max(1, absGated.length);
  const relThr = lk(meanAbs) - 10;
  const gated = absGated.filter((p) => lk(p) > relThr);
  const integrated = lk(gated.reduce((a, b) => a + b, 0) / Math.max(1, gated.length));
  let momentaryMax = -Infinity;
  for (const p of mom) momentaryMax = Math.max(momentaryMax, lk(p));
  const st: number[] = [];
  for (let i = 0; i + 30 <= blocks.length; i += 10) {
    let s = 0;
    for (let k = 0; k < 30; k++) s += blocks[i + k];
    st.push(lk(s / 30));
  }
  const shortTermMax = st.length ? Math.max(...st) : -Infinity;
  const stg = st.filter((x) => x > -70);
  const stMean = stg.length ? lk(stg.map((x) => Math.pow(10, (x + 0.691) / 10)).reduce((a, b) => a + b, 0) / stg.length) : -70;
  const stRel = stg.filter((x) => x > stMean - 20).sort((a, b) => a - b);
  const pct = (p: number) => (stRel.length ? stRel[Math.min(stRel.length - 1, Math.floor(p * stRel.length))] : 0);
  return { integrated, shortTermMax, momentaryMax, range: pct(0.95) - pct(0.1) };
}

/** convenience: integrated loudness only */
export function integratedLufs(L: Float32Array, R: Float32Array, sr: number): number {
  return loudness(L, R, sr).integrated;
}

export interface RangeStats {
  rmsDb: number;
  peakDb: number;
  /** ungated K-weighted loudness of the range */
  lufs: number;
}

export function rangeStats(L: Float32Array, R: Float32Array, sr: number, t0: number, t1: number): RangeStats {
  const s0 = Math.max(0, Math.round(t0 * sr));
  const s1 = Math.min(L.length, Math.round(t1 * sr));
  let ss = 0;
  let pk = 0;
  const [l1, l2] = kWeighting(sr);
  const [r1, r2] = kWeighting(sr);
  let ks = 0;
  for (let i = s0; i < s1; i++) {
    const l = L[i];
    const r = R[i];
    ss += l * l + r * r;
    const a = Math.abs(l);
    const b = Math.abs(r);
    if (a > pk) pk = a;
    if (b > pk) pk = b;
    const kl = l2.process(l1.process(l));
    const kr = r2.process(r1.process(r));
    ks += kl * kl + kr * kr;
  }
  const n = Math.max(1, s1 - s0);
  return {
    rmsDb: 10 * Math.log10(ss / (2 * n) + 1e-20),
    peakDb: toDb(pk),
    lufs: -0.691 + 10 * Math.log10(ks / n + 1e-20),
  };
}

export interface BandEnvelopes {
  fps: number;
  rms: number[];
  low: number[];
  mid: number[];
  high: number[];
}

/**
 * Per-frame envelopes from the final mix. Bands: low < 150 Hz, mid 150-2500 Hz,
 * high > 2500 Hz (4th-order Butterworth splits). Each frame is the RMS over a
 * 2-frame window centred on the frame; each band is normalized by its 99.5th
 * percentile and clamped to 0..1.
 */
export function bandEnvelopes(L: Float32Array, R: Float32Array, sr: number, fps: number, duration: number): BandEnvelopes {
  const n = Math.min(L.length, Math.round(duration * sr));
  const frames = Math.round(duration * fps);
  const hop = sr / fps;
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = 0.5 * (L[i] + R[i]);
  const band = (fn: (b: Float32Array) => void) => {
    const b = mono.slice();
    fn(b);
    return b;
  };
  const low = band((b) => {
    Biquad.lp(sr, 150, 0.5412).run(b);
    Biquad.lp(sr, 150, 1.3066).run(b);
  });
  const mid = band((b) => {
    Biquad.hp(sr, 150, 0.5412).run(b);
    Biquad.hp(sr, 150, 1.3066).run(b);
    Biquad.lp(sr, 2500, 0.5412).run(b);
    Biquad.lp(sr, 2500, 1.3066).run(b);
  });
  const high = band((b) => {
    Biquad.hp(sr, 2500, 0.5412).run(b);
    Biquad.hp(sr, 2500, 1.3066).run(b);
  });
  const frameRms = (x: Float32Array) => {
    const out = new Float64Array(frames);
    for (let f = 0; f < frames; f++) {
      const c = (f + 0.5) * hop;
      const a = Math.max(0, Math.round(c - hop));
      const b = Math.min(n, Math.round(c + hop));
      let s = 0;
      for (let i = a; i < b; i++) s += x[i] * x[i];
      out[f] = Math.sqrt(s / Math.max(1, b - a));
    }
    return out;
  };
  const norm = (v: Float64Array) => {
    const sorted = Array.from(v).sort((a, b) => a - b);
    const ref = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.995))] || 1;
    return Array.from(v, (x) => Math.round(Math.min(1, x / ref) * 1000) / 1000);
  };
  return {
    fps,
    rms: norm(frameRms(mono)),
    low: norm(frameRms(low)),
    mid: norm(frameRms(mid)),
    high: norm(frameRms(high)),
  };
}

export function findNonFinite(buf: Float32Array): number {
  for (let i = 0; i < buf.length; i++) if (!Number.isFinite(buf[i])) return i;
  return -1;
}
