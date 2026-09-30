/**
 * Dynamics: feed-forward compressor (optional external key), trigger-driven
 * sidechain duck envelopes, and a look-ahead brickwall limiter.
 */
import { coef, db, toDb } from './math.ts';

export interface CompressorOpts {
  thresholdDb: number;
  ratio: number;
  kneeDb?: number;
  attackMs?: number;
  releaseMs?: number;
  makeupDb?: number;
  /** 'peak' or 'rms' level detection */
  detector?: 'peak' | 'rms';
  rmsMs?: number;
}

/**
 * Stereo-linked compressor, in place. If `keyL/keyR` are given, the gain is
 * computed from the key signal (classic sidechain) and applied to L/R.
 * Returns the maximum gain reduction in dB.
 */
export function compress(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  o: CompressorOpts,
  keyL?: Float32Array,
  keyR?: Float32Array,
): number {
  const thr = o.thresholdDb;
  const ratio = o.ratio;
  const knee = o.kneeDb ?? 6;
  const aC = coef((o.attackMs ?? 10) / 1000, sr);
  const rC = coef((o.releaseMs ?? 120) / 1000, sr);
  const makeup = o.makeupDb ?? 0;
  const rms = o.detector === 'rms';
  const mC = coef((o.rmsMs ?? 10) / 1000, sr);
  const kL = keyL ?? L;
  const kR = keyR ?? (R === L ? kL : R);
  const stereo = R !== L;
  const slope = 1 - 1 / ratio;
  let ms = 0;
  let gr = 0; // current gain reduction in dB (<= 0)
  let maxGr = 0;
  const n = L.length;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(kL[i]);
    const b = Math.abs(kR[i]);
    const pk = a > b ? a : b;
    let lvlDb: number;
    if (rms) {
      ms = pk * pk + (ms - pk * pk) * mC;
      lvlDb = 10 * Math.log10(ms + 1e-20);
    } else {
      lvlDb = 20 * Math.log10(pk + 1e-10);
    }
    // gain computer with soft knee
    const over = lvlDb - thr;
    let target: number;
    if (over <= -knee / 2) target = 0;
    else if (over >= knee / 2) target = -over * slope;
    else {
      const x = over + knee / 2;
      target = (-slope * x * x) / (2 * knee);
    }
    gr = target < gr ? target + (gr - target) * aC : target + (gr - target) * rC;
    if (gr < maxGr) maxGr = gr;
    const g = Math.pow(10, (gr + makeup) / 20);
    L[i] *= g;
    if (stereo) R[i] *= g;
  }
  return maxGr;
}

export interface DuckOpts {
  attackMs?: number;
  holdMs?: number;
  releaseMs?: number;
}

/**
 * Build a sidechain gain envelope (1 = no duck) from trigger times.
 * Overlapping ducks take the minimum. depthAt(t) returns 0..1.
 */
export function duckEnvelope(
  env: Float32Array,
  sr: number,
  times: readonly number[],
  depthAt: (t: number) => number,
  o: DuckOpts = {},
): void {
  env.fill(1);
  const a = Math.max(1, Math.round(((o.attackMs ?? 3) / 1000) * sr));
  const h = Math.round(((o.holdMs ?? 15) / 1000) * sr);
  const r = Math.max(1, Math.round(((o.releaseMs ?? 180) / 1000) * sr));
  const n = env.length;
  for (const t of times) {
    const depth = depthAt(t);
    if (depth <= 0) continue;
    const s = Math.round(t * sr);
    for (let i = 0; i < a + h + r; i++) {
      const k = s + i;
      if (k < 0) continue;
      if (k >= n) break;
      let g: number;
      if (i < a) g = 1 - (depth * i) / a;
      else if (i < a + h) g = 1 - depth;
      else {
        const x = (i - a - h) / r;
        const y = 1 - x;
        g = 1 - depth * y * y;
      }
      if (g < env[k]) env[k] = g;
    }
  }
}

export interface LimiterResult {
  minGainDb: number;
}

/**
 * Look-ahead brickwall limiter, in place, guaranteed |out| <= ceiling.
 * g_req = min(1, c/|x|); h = forward-window min over the look-ahead; r =
 * instant-attack / exponential-release smoothing of h; G = box average of r
 * over the past look-ahead window. Every term averaged into G[n] is <= g_req[n],
 * so G[n] <= g_req[n] holds exactly, and G ramps smoothly into each peak.
 */
export function limit(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  ceilingDb: number,
  lookaheadMs = 4,
  releaseMs = 80,
  scratch?: { a: Float32Array; b: Float32Array; q: Int32Array },
): LimiterResult {
  const n = L.length;
  const c = db(ceilingDb);
  const la = Math.max(1, Math.round((lookaheadMs / 1000) * sr));
  const req = scratch?.a ?? new Float32Array(n);
  const h = scratch?.b ?? new Float32Array(n);
  const dq = scratch?.q ?? new Int32Array(n);
  // required gain from the (4x oversampled) true peak around each sample
  truePeakEnvelope(L, R, req);
  for (let i = n - 1; i >= 0; i--) {
    const pk = i > 0 && req[i - 1] > req[i] ? req[i - 1] : req[i];
    req[i] = pk > c ? c / pk : 1;
  }
  // sliding-window minimum over [i, i + la]
  let head = 0;
  let tail = 0;
  for (let j = 0; j < n + la; j++) {
    if (j < n) {
      const v = req[j];
      while (tail > head && req[dq[tail - 1]] >= v) tail--;
      dq[tail++] = j;
    }
    const i = j - la;
    if (i >= 0) {
      while (dq[head] < i) head++;
      h[i] = req[dq[head]];
    }
  }
  // release smoothing (instant attack), in place in h
  const rc = coef(releaseMs / 1000, sr);
  let r = 1;
  for (let i = 0; i < n; i++) {
    const v = h[i];
    r = 1 + (r - 1) * rc;
    if (v < r) r = v;
    h[i] = r;
  }
  // box average over the past (la + 1) samples, apply
  let sum = 0;
  let minG = 1;
  for (let i = 0; i < n; i++) {
    sum += h[i];
    if (i - la - 1 >= 0) sum -= h[i - la - 1];
    const cnt = i < la ? i + 1 : la + 1;
    let g = sum / cnt;
    if (g > 1) g = 1;
    if (g < minG) minG = g;
    let l = L[i] * g;
    let rr = R[i] * g;
    // numerical safety on the sample peak (should be a no-op)
    if (l > c) l = c;
    else if (l < -c) l = -c;
    if (rr > c) rr = c;
    else if (rr < -c) rr = -c;
    L[i] = l;
    R[i] = rr;
  }
  return { minGainDb: toDb(minG) };
}

// ---------------------------------------------------------------------------
// True-peak estimation (BS.1770-style 4x oversampling with a windowed sinc)

const TP_TAPS = 16; // taps per phase, centred between x[i] and x[i+1]
const TP_PHASES = [0.25, 0.5, 0.75].map((f) => {
  const h = new Float64Array(TP_TAPS);
  for (let k = 0; k < TP_TAPS; k++) {
    const x = f - (k - (TP_TAPS / 2 - 1)); // offset from tap k = i - 7 .. i + 8
    const sinc = Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const w = 0.5 * (1 + Math.cos((Math.PI * x) / (TP_TAPS / 2 + 0.5)));
    h[k] = sinc * w;
  }
  return h;
});

/**
 * out[i] = max over both channels of |x| at i and at the three interpolated
 * points between i and i+1. Quiet stretches (|x| < 0.3) skip interpolation.
 */
export function truePeakEnvelope(L: Float32Array, R: Float32Array, out: Float32Array): void {
  const n = L.length;
  const half = TP_TAPS / 2 - 1;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(L[i]);
    const b = Math.abs(R[i]);
    let pk = a > b ? a : b;
    const a1 = i + 1 < n ? Math.max(Math.abs(L[i + 1]), Math.abs(R[i + 1])) : 0;
    if ((pk > 0.3 || a1 > 0.3) && i >= half && i + TP_TAPS - half < n) {
      for (let p = 0; p < 3; p++) {
        const h = TP_PHASES[p];
        let sl = 0;
        let sr = 0;
        for (let k = 0; k < TP_TAPS; k++) {
          const j = i - half + k;
          sl += L[j] * h[k];
          sr += R[j] * h[k];
        }
        const m = Math.max(Math.abs(sl), Math.abs(sr));
        if (m > pk) pk = m;
      }
    }
    out[i] = pk;
  }
}

/** true-peak level in dBTP of a stereo buffer */
export function truePeakDb(L: Float32Array, R: Float32Array): number {
  const env = new Float32Array(L.length);
  truePeakEnvelope(L, R, env);
  let pk = 0;
  for (let i = 0; i < env.length; i++) if (env[i] > pk) pk = env[i];
  return toDb(pk);
}
