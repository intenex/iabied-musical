import * as THREE from 'three';

/** Motion helpers for shots: all pure functions of time. */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** smoothstep on 0..1; clamps its input (unclamped smoothstep runs off to ±infinity outside the range) */
export const smooth = (x: number) => {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  return u * u * (3 - 2 * u);
};
export const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = (x: number, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
/** exponential decay of an impulse at t0 (0 before) */
export const hit = (t: number, t0: number, tau = 0.12) => (t < t0 ? 0 : Math.exp(-(t - t0) / tau));
/** hit() for camera moves: the envelope rises over `attack` s, then decays, so a kick keyed to an impact never
 * jumps a centimetre between two frames (hit() starts at 1: right for light and glow flashes, wrong for the camera;
 * from No. 08's kick.ts, 2026-10-23) */
export const softHit = (t: number, t0: number, tau = 0.12, attack = 0.08) =>
  t < t0 ? 0 : (1 - Math.exp(-(t - t0) / attack)) * Math.exp(-(t - t0) / tau);
/** damped spring response to a step at t0 (0 -> 1 with overshoot) */
export const spring = (t: number, t0: number, freq = 3, damp = 0.35) => {
  if (t < t0) return 0;
  const x = t - t0;
  return 1 - Math.exp(-damp * freq * x * 6.283) * Math.cos(freq * x * 6.283 * Math.sqrt(1 - damp * damp));
};
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** smooth 1D value noise, deterministic */
export const noise1 = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), u) * 2 - 1;
};
/** handheld camera shake: a few octaves of noise, amplitude in world units */
export const shake = (t: number, amp: number, seed = 0) =>
  new THREE.Vector3(
    (noise1(t * 1.3, seed) + 0.5 * noise1(t * 3.1, seed + 1)) * amp,
    (noise1(t * 1.1, seed + 2) + 0.5 * noise1(t * 2.7, seed + 3)) * amp,
    (noise1(t * 0.9, seed + 4)) * amp * 0.5,
  );
/** keyframed vec3 path (Catmull-Rom through points, times normalised 0..1) */
export function path(points: THREE.Vector3Like[], u: number) {
  const pts = points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return curve.getPoint(clamp01(u));
}
