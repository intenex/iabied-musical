export const TAU = Math.PI * 2;

export const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const hzToMidi = (f: number): number => 69 + 12 * Math.log2(f / 440);
/** decibels -> linear gain */
export const db = (d: number): number => Math.pow(10, d / 20);
/** linear gain -> decibels */
export const toDb = (g: number): number => 20 * Math.log10(Math.max(1e-12, g));
export const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (x: number): number => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** exponential interpolation between two positive values */
export const expLerp = (a: number, b: number, t: number): number => a * Math.pow(b / a, t);

/** rational tanh approximation, exact at +-3, monotonic, C1-continuous */
export function fastTanh(x: number): number {
  if (x <= -3) return -1;
  if (x >= 3) return 1;
  const x2 = x * x;
  return (x * (27 + x2)) / (27 + 9 * x2);
}

// ---------------------------------------------------------------------------
// sine table with linear interpolation (~-130 dB error), phase in cycles

const SIN_N = 4096;
const SIN = new Float64Array(SIN_N + 1);
for (let i = 0; i <= SIN_N; i++) SIN[i] = Math.sin((TAU * i) / SIN_N);

/** sin(2*pi*p) for p in cycles (any real p) */
export function sin01(p: number): number {
  p -= Math.floor(p);
  const x = p * SIN_N;
  const i = x | 0;
  const a = SIN[i];
  return a + (SIN[i + 1] - a) * (x - i);
}

/** time constant (seconds) -> per-sample one-pole coefficient */
export const coef = (tau: number, sr: number): number => (tau <= 0 ? 0 : Math.exp(-1 / (tau * sr)));

/** in-place linear fade-out over the last n samples of buf[0..len) */
export function fadeTail(buf: Float32Array, len: number, n: number): void {
  const m = Math.min(n, len);
  for (let i = 0; i < m; i++) buf[len - 1 - i] *= i / m;
}

/** in-place linear fade-in over the first n samples */
export function fadeHead(buf: Float32Array, len: number, n: number): void {
  const m = Math.min(n, len);
  for (let i = 0; i < m; i++) buf[i] *= i / m;
}

/** scale buf[0..len) so its absolute peak equals target (no-op on silence) */
export function normalizePeak(buf: Float32Array, len: number, target: number): number {
  let pk = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(buf[i]);
    if (a > pk) pk = a;
  }
  if (pk < 1e-9) return 0;
  const g = target / pk;
  for (let i = 0; i < len; i++) buf[i] *= g;
  return g;
}

export function normalizePeakStereo(L: Float32Array, R: Float32Array, len: number, target: number): number {
  let pk = 0;
  for (let i = 0; i < len; i++) {
    const a = Math.abs(L[i]);
    const b = Math.abs(R[i]);
    if (a > pk) pk = a;
    if (b > pk) pk = b;
  }
  if (pk < 1e-9) return 0;
  const g = target / pk;
  for (let i = 0; i < len; i++) {
    L[i] *= g;
    R[i] *= g;
  }
  return g;
}
