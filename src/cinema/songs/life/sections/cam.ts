import * as THREE from 'three';
import { seg } from '../../../kit/anim.ts';

/**
 * THE CALM CAMERA (the polish pass, 2026-10-23, docs/progress/mv/19.md): the helpers No. 19's shots use so a camera
 * holds still, or makes one slow, eased, motivated move, and never whips, kinks or jumps a frame (the user's rule
 * since the book scenes, 2026-10-19: "cameras hold still within a shot, or make one slow, eased, motivated move";
 * characters and stitches move inside a still frame).
 *   mj(u)                  minimum-jerk ease 0..1: zero velocity AND zero acceleration at both ends, so a move that
 *                          starts or stops never kinks
 *   ease(t, t0, t1)        mj over a time window
 *   glide(t, keys)         a smooth, monotone path through keyed values [{ t, v }] (a PCHIP curve: it never
 *                          overshoots a key, and it is still at the first and last key), for a walk along the
 *                          hanging that passes each picture as it's sung without stopping at each one
 *   steady(f, t, lo, hi)   a time filter: the raised-cosine average of f over ±window around t, clamped into the
 *                          shot [lo, hi]; it rounds off any corner in a path without moving where it starts or lands
 *   cutAt(ft, times)       which shot of a run of hard cuts a frame is in (chosen on the FRAME time, so a cut is
 *                          one clean frame, never a one-frame dissolve across the shutter)
 *   picTravel / evenK      retime a long move between two framings so the PICTURE moves evenly (a move that starts
 *                          close to the cloth and ends far away otherwise races at its start: the final's rise off
 *                          the frame, round 3), with cruise(u, ramp): jerk-free ramps and an even speed between
 * Measure a section with the camera probe (tools/mvqa/campath.mts + camana.py: screen px per frame; calm < ~25).
 */

export const mj = (u: number) => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * x * (10 + x * (-15 + 6 * x));
};
export const ease = (t: number, t0: number, t1: number) => mj(seg(t, t0, t1));

export type GlideKey = { t: number; v: number };
/** a monotone cubic (PCHIP, Fritsch–Carlson) through the keys, flat at both ends */
export function glide(t: number, keys: GlideKey[]): number {
  const n = keys.length;
  if (t <= keys[0].t) return keys[0].v;
  if (t >= keys[n - 1].t) return keys[n - 1].v;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1].v - keys[i].v) / (keys[i + 1].t - keys[i].t));
  const m: number[] = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const h0 = keys[i].t - keys[i - 1].t;
    const h1 = keys[i + 1].t - keys[i].t;
    const w1 = 2 * h1 + h0;
    const w2 = h1 + 2 * h0;
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const h = keys[i + 1].t - keys[i].t;
  const u = (t - keys[i].t) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * keys[i].v + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * keys[i + 1].v + (u3 - u2) * h * m[i + 1];
}

/** the steady filter's half-window (s) and its taps */
export const STEADY = { window: 0.45, taps: 13 };

/** the raised-cosine average of a number-valued f over [t − w, t + w], each sample clamped into [lo, hi] */
export function steady(f: (t: number) => number, t: number, lo = -Infinity, hi = Infinity, w = STEADY.window, taps = STEADY.taps): number {
  let s = 0;
  let sw = 0;
  for (let k = 0; k < taps; k++) {
    const x = (k / (taps - 1)) * 2 - 1;
    const wt = 0.5 + 0.5 * Math.cos(Math.PI * x);
    if (wt <= 0) continue;
    s += f(Math.min(hi, Math.max(lo, t + x * w))) * wt;
    sw += wt;
  }
  return s / sw;
}

/** the same for a pose { pos, target } */
export function steadyPose(f: (t: number) => { pos: THREE.Vector3; target: THREE.Vector3 }, t: number, lo = -Infinity, hi = Infinity, w = STEADY.window, taps = STEADY.taps) {
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let sw = 0;
  for (let k = 0; k < taps; k++) {
    const x = (k / (taps - 1)) * 2 - 1;
    const wt = 0.5 + 0.5 * Math.cos(Math.PI * x);
    if (wt <= 0) continue;
    const p = f(Math.min(hi, Math.max(lo, t + x * w)));
    pos.addScaledVector(p.pos, wt);
    target.addScaledVector(p.target, wt);
    sw += wt;
  }
  return { pos: pos.multiplyScalar(1 / sw), target: target.multiplyScalar(1 / sw) };
}

/** a camera pose for the picture-speed measure (a Framing) */
export type Pose = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; focus: number };
const _da = new THREE.Vector3();
const _db = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _dp = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);
/** how far the PICTURE moves, in frame heights, from pose a to a nearby pose b: the pan and tilt of the view, the truck
 *  and crane over the focus distance, and the push / zoom at the frame's edge (the camera probe's measure, camana.py) */
export function picStep(a: Pose, b: Pose): number {
  _da.subVectors(a.target, a.pos).normalize();
  _db.subVectors(b.target, b.pos).normalize();
  _r.crossVectors(_da, _UP).normalize();
  _u.crossVectors(_r, _da);
  const f = Math.max(a.focus, 0.3);
  const k = 1 / (2 * Math.tan(THREE.MathUtils.degToRad(a.fov) / 2));
  _dp.subVectors(b.pos, a.pos);
  _db.sub(_da);
  const hx = (_db.dot(_r) + _dp.dot(_r) / f) * k;
  const vy = (_db.dot(_u) + _dp.dot(_u) / f) * k;
  const zm = (Math.log(Math.tan(THREE.MathUtils.degToRad(b.fov) / 2)) - Math.log(Math.tan(THREE.MathUtils.degToRad(a.fov) / 2))) / 2 - _dp.dot(_da) / f / 2;
  return Math.hypot(hx, vy) + Math.abs(zm);
}
/** the picture's travel along a path f(k), k 0..1, in n steps: S[i] from k = 0 to k = i / n (S[0] = 0) */
export function picTravel(f: (k: number) => Pose, n = 240): number[] {
  const S = [0];
  let prev = f(0);
  for (let i = 1; i <= n; i++) {
    const cur = f(i / n);
    S.push(S[i - 1] + picStep(prev, cur));
    prev = cur;
  }
  return S;
}
/** retime a path so the picture moves evenly: the k where the travel reaches the fraction s (0..1) of the whole */
export function evenK(S: number[], s: number): number {
  const n = S.length - 1;
  const goal = Math.min(1, Math.max(0, s)) * S[n];
  if (S[n] <= 0) return Math.min(1, Math.max(0, s));
  let i = 0;
  while (i < n - 1 && S[i + 1] < goal) i++;
  const span = S[i + 1] - S[i];
  return (i + (span > 0 ? (goal - S[i]) / span : 0)) / n;
}
/** a jerk-free ease with an even cruise: the speed rises over the first `ramp` of the move on a minimum-jerk curve,
 *  holds, and falls over the last `ramp` (0 < ramp ≤ 0.5; 0.5 = no cruise). Its peak speed is 1 / (1 − ramp) × the
 *  average (mj's is 1.875 ×) */
export function cruise(u: number, ramp: number): number {
  const r = Math.min(0.5, Math.max(1e-3, ramp));
  const I = (x: number) => x * x * x * x * (2.5 - 3 * x + x * x); // ∫ mj from 0 to x (I(1) = 0.5)
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const p = u < r ? r * I(u / r) : u <= 1 - r ? 0.5 * r + (u - r) : 1 - r - r * I((1 - u) / r);
  return p / (1 - r);
}

/** the index of the last cut time ≤ ft (−1 before the first): pass the FRAME time */
export function cutAt(ft: number, times: number[]): number {
  let i = -1;
  for (let k = 0; k < times.length; k++) if (ft >= times[k]) i = k;
  return i;
}
