import * as THREE from 'three';
import { minJerk, clamp01 } from './motion.ts';
import type { HandPose } from '../heroes/ay-hand.ts';

/**
 * HAND MOTION (sweep 8, the user on No. 02: "just like a real human moving his
 * hand and tapping smoothly"): the rules a real hand moves by, as pure functions
 * of t. No state from the previous frame: frames render in parallel and out of
 * order, and every call may be a sub-frame.
 *
 *   Pose vectors  poseVec / vecPose / mixVec: a HandPose as a flat array, so a
 *                 whole pose can be keyed, mixed and smoothed like a number.
 *   Coupling      fingerFlex(c): one curl value → MCP, PIP, DIP (DIP ≈ 2/3 PIP).
 *   Tracks        trackV(t, keys): a value through keys; a key either flows through
 *                 (the hand doesn't stop) or stops (`stop: true`, velocity 0).
 *                 Stop-to-stop stretches are minimum-jerk (a bell of speed).
 *   Overlap       digitMix: the wrist leads, the fingers follow a few frames behind,
 *                 each digit on its own clock.
 *   Low-pass      bell(t, f, tau): the raised-cosine average of any path over ±tau.
 *                 Muscles and tendons can't change force within a frame; this is
 *                 that low-pass. It removes every one-frame spike from any path,
 *                 stateless, and leaves a held value exactly where it is.
 *   Contact       tapCurve: a fingertip's height through a list of taps: rises,
 *                 falls (speed a bell), slows into contact, the pad rests, rebounds.
 *                 Never below 0, no snap. Solve the hand from the pad, so the
 *                 contact holds by construction.
 *   Holds         drift(t, seed): the slow wander a hand has when it "holds still".
 *
 * The check: tools/handqa/probe-*.mts prints speed and acceleration per output
 * frame for a shot; no frame's acceleration may stand out from its neighbours.
 */

// ---------------------------------------------------------------- pose vectors
const FINGERS = 4;
/** the length of a pose vector: 4 fingers (yaw, 3 flex, roll), the thumb (flex0, swing, roll, 2 flex), the arm direction */
export const POSE_LEN = FINGERS * 5 + 5 + 3 + 1;

export function poseVec(P: HandPose, out: number[] = new Array(POSE_LEN)): number[] {
  let i = 0;
  for (let f = 0; f < FINGERS; f++) {
    const F = P.fingers[f];
    out[i++] = F.yaw;
    out[i++] = F.flex[0];
    out[i++] = F.flex[1];
    out[i++] = F.flex[2];
    out[i++] = F.roll;
  }
  out[i++] = P.thumb.flex0;
  out[i++] = P.thumb.swing;
  out[i++] = P.thumb.roll;
  out[i++] = P.thumb.flex[0];
  out[i++] = P.thumb.flex[1];
  out[i++] = P.armDir[0];
  out[i++] = P.armDir[1];
  out[i++] = P.armDir[2];
  out[i++] = P.thumb.twist ?? 0;
  return out;
}

export function vecPose(v: ArrayLike<number>): HandPose {
  const fingers = [];
  let i = 0;
  for (let f = 0; f < FINGERS; f++) {
    fingers.push({ yaw: v[i], flex: [v[i + 1], v[i + 2], v[i + 3]] as [number, number, number], roll: v[i + 4] });
    i += 5;
  }
  const thumb = { flex0: v[i], swing: v[i + 1], roll: v[i + 2], flex: [v[i + 3], v[i + 4]] as [number, number], twist: v[i + 8] };
  i += 5;
  return { fingers, thumb, armDir: [v[i], v[i + 1], v[i + 2]] };
}

export const mixVec = (a: ArrayLike<number>, b: ArrayLike<number>, k: number, out: number[] = new Array(a.length)) => {
  for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
};
export const mixPose = (a: HandPose, b: HandPose, k: number) => vecPose(mixVec(poseVec(a), poseVec(b), k));

/** the slots of a digit in a pose vector [index, middle, ring, pinky, thumb] */
const DIGIT_SLOTS = [
  [0, 5],
  [5, 10],
  [10, 15],
  [15, 20],
  [20, 25],
];

/**
 * blend a → b digit by digit: k = [index, middle, ring, pinky, thumb], each 0..1. (The arm follows the mean.)
 */
export function digitMix(a: HandPose, b: HandPose, k: number[]): HandPose {
  const A = poseVec(a), B = poseVec(b);
  const out = A.slice();
  for (let d = 0; d < 5; d++) for (let i = DIGIT_SLOTS[d][0]; i < DIGIT_SLOTS[d][1]; i++) out[i] = A[i] + (B[i] - A[i]) * k[d];
  const m = (k[0] + k[1] + k[2] + k[3] + k[4]) / 5;
  for (let i = 25; i < 28; i++) out[i] = A[i] + (B[i] - A[i]) * m;
  out[28] = A[28] + (B[28] - A[28]) * k[4];
  return vecPose(out);
}

/** per-digit progress, part d running [t0 + lag[d], t0 + lag[d] + dur] on a minimum-jerk bell */
export function digitClock(t: number, t0: number, dur: number, lag: number[]) {
  return lag.map((l) => minJerk(clamp01((t - t0 - l) / dur)));
}
/** closing: thumb and index first, the pinky a few frames behind; opening: the same order */
export const LAG_CLOSE = [0, 0.05, 0.09, 0.13, 0];
export const LAG_OPEN = [0.03, 0.08, 0.12, 0.16, 0];

// ---------------------------------------------------------------- coupled curls
/**
 * one curl value (0 straight, 1 a loose fist) → the three joints of a finger, coupled as tendons couple them:
 * the middle joint leads, the end joint follows at about two thirds of it, the knuckle comes along.
 */
export function fingerFlex(c: number, mcp = 1, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const pip = 1.6 * c;
  out[0] = 1.3 * c * mcp;
  out[1] = pip;
  out[2] = pip * 0.66;
  return out;
}

// ---------------------------------------------------------------- tracks
export interface TrackKey {
  t: number;
  v: ArrayLike<number>;
  /** the path stops here (velocity 0). Default for the ends; interior keys flow through without it */
  stop?: boolean;
}

/** a value (any length) through keys. Between two stops: a minimum-jerk bell. Otherwise a cubic through the flowing key. */
export function trackV(t: number, keys: TrackKey[], out?: number[]): number[] {
  const n = keys.length;
  const dim = keys[0].v.length;
  const o = out ?? new Array(dim);
  if (t <= keys[0].t) {
    for (let i = 0; i < dim; i++) o[i] = keys[0].v[i];
    return o;
  }
  if (t >= keys[n - 1].t) {
    for (let i = 0; i < dim; i++) o[i] = keys[n - 1].v[i];
    return o;
  }
  let j = 0;
  while (j < n - 2 && t >= keys[j + 1].t) j++;
  const a = keys[j], b = keys[j + 1];
  const aStop = j === 0 || !!a.stop;
  const bStop = j + 1 === n - 1 || !!b.stop;
  const h = b.t - a.t;
  const u = (t - a.t) / h;
  if (aStop && bStop) {
    const k = minJerk(u);
    for (let i = 0; i < dim; i++) o[i] = a.v[i] + (b.v[i] - a.v[i]) * k;
    return o;
  }
  // velocity at a flowing key: the three-point slope
  const slope = (m: number, i: number) => {
    const p = keys[m - 1], c = keys[m], x = keys[m + 1];
    const h0 = c.t - p.t, h1 = x.t - c.t;
    const s0 = (c.v[i] - p.v[i]) / h0, s1 = (x.v[i] - c.v[i]) / h1;
    return (s0 * h1 + s1 * h0) / (h0 + h1);
  };
  const u2 = u * u, u3 = u2 * u;
  for (let i = 0; i < dim; i++) {
    const m0 = aStop ? 0 : slope(j, i) * h;
    const m1 = bStop ? 0 : slope(j + 1, i) * h;
    o[i] = (2 * u3 - 3 * u2 + 1) * a.v[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b.v[i] + (u3 - u2) * m1;
  }
  return o;
}

// ---------------------------------------------------------------- the low-pass
const WEIGHTS = new Map<number, number[]>();
function bellWeights(n: number) {
  let w = WEIGHTS.get(n);
  if (!w) {
    w = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * 2 - 1;
      const v = 0.5 + 0.5 * Math.cos(Math.PI * x);
      w.push(v);
      sum += v;
    }
    w = w.map((v) => v / sum);
    WEIGHTS.set(n, w);
  }
  return w;
}

/** the raised-cosine average of f over t ± tau (n samples): numbers */
export function bellN(t: number, f: (s: number) => ArrayLike<number>, tau: number, n = 9): number[] {
  const w = bellWeights(n);
  let out: number[] | null = null;
  for (let i = 0; i < n; i++) {
    const s = t + (((i + 0.5) / n) * 2 - 1) * tau;
    const v = f(s);
    if (!out) out = new Array(v.length).fill(0);
    for (let k = 0; k < v.length; k++) out[k] += v[k] * w[i];
  }
  return out!;
}

/** the raised-cosine average of a rotation over t ± tau (normalised sum: good for the small spans a window covers) */
export function bellQ(t: number, f: (s: number) => THREE.Quaternion, tau: number, n = 9, out = new THREE.Quaternion()): THREE.Quaternion {
  const w = bellWeights(n);
  let x = 0, y = 0, z = 0, W = 0;
  const q0 = f(t);
  for (let i = 0; i < n; i++) {
    const s = t + (((i + 0.5) / n) * 2 - 1) * tau;
    const q = f(s);
    const sg = q.dot(q0) < 0 ? -1 : 1;
    x += q.x * w[i] * sg;
    y += q.y * w[i] * sg;
    z += q.z * w[i] * sg;
    W += q.w * w[i] * sg;
  }
  return out.set(x, y, z, W).normalize();
}

// ---------------------------------------------------------------- a fingertip's taps
export interface Tap {
  /** contact (the word) */
  t: number;
  /** how high above the surface the tip rises before falling */
  lift: number;
  /** the rise takes this long, ending `fall` before contact */
  rise?: number;
  /** apex → contact (a bell of speed, biased so it slows late but softly) */
  fall?: number;
  /** the pad stays on the surface this long */
  dwell?: number;
  /** then it rises to this height (0 = it stays down) */
  after?: number;
  /** over this long */
  back?: number;
}

/** fall curve: 1 at u = 0, 0 at u = 1, speed a bell skewed late, arriving with no snap (power `p` on the way out) */
const fallK = (u: number, p = 1.65) => {
  const x = clamp01(u);
  // a smootherstep whose peak speed sits past the middle
  return 1 - minJerk(Math.pow(x, p));
};

/**
 * a fingertip's height above its surface through taps at the given times (each landing exactly on its t):
 * starts at `h0`, always >= 0. Returns the height and `press` (0..1, the pad's weight on the surface: bend the end joint back by it).
 */
export function tapCurve(t: number, taps: Tap[], h0: number): { h: number; press: number; phase: number } {
  let h = h0;
  let press = 0;
  let phase = 0;
  let cur = h0;
  // h holds the curve so far at t: h0, then each earlier tap's value at t (a rise blends out of it)
  for (let i = 0; i < taps.length; i++) {
    const T = taps[i];
    const fall = T.fall ?? 0.15;
    const rise = T.rise ?? 0.2;
    const dwell = T.dwell ?? 0.05;
    const back = T.back ?? 0.26;
    const after = T.after ?? cur;
    const t0 = T.t - fall - rise, t1 = T.t - fall;
    if (t < t0) break;
    if (t < t1) {
      // the rise starts from wherever the last tap's curve is at t (its rebound may still be running: starting from its
      // end height jumped the tip in one frame, No. 02 at 20.55, sweep 9), so the height and its speed run on unbroken
      const from = h;
      const k = minJerk((t - t0) / rise);
      h = from + (T.lift - from) * k;
      phase = i + 0.25;
    } else if (t < T.t) {
      h = T.lift * fallK((t - t1) / fall);
      phase = i + 0.5;
    } else if (t < T.t + dwell) {
      h = 0;
      phase = i + 0.75;
    } else {
      h = after * minJerk((t - T.t - dwell) / back);
      phase = i + 0.9;
    }
    // the pad's weight on the surface: a soft bump round the contact
    const a = t - T.t;
    press = Math.max(press, a < -0.03 ? 0 : a < 0.02 ? minJerk((a + 0.03) / 0.05) : a < dwell + 0.03 ? 1 : 1 - minJerk((a - dwell - 0.03) / 0.09));
    cur = after;
  }
  return { h: Math.max(0, h), press, phase };
}

// ---------------------------------------------------------------- holds
/** a slow wander (~0.2-0.6 Hz), -1..1, different for each seed: nobody holds still */
export function drift(t: number, seed = 0) {
  const s = seed * 1.618;
  return 0.5 * Math.sin(t * 1.31 + s * 2.1) + 0.32 * Math.sin(t * 2.17 + s * 5.3 + 1.1) + 0.18 * Math.sin(t * 3.73 + s * 9.7 + 2.7);
}

/** the same as a vector (each axis its own wander), scaled */
export function driftV3(t: number, seed: number, amp: number, out = new THREE.Vector3()) {
  return out.set(drift(t, seed + 1) * amp, drift(t, seed + 2) * amp, drift(t, seed + 3) * amp);
}

// ---------------------------------------------------------------- the frame of a hand from directions
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4();
/** the rotation of a hand whose fingers point along F, the back of the hand toward B (ay-hand's frame: X fingers, Y back) */
export function handQuat(F: THREE.Vector3, B: THREE.Vector3, out = new THREE.Quaternion()) {
  _x.copy(F).normalize();
  _z.crossVectors(_x, B).normalize();
  _y.crossVectors(_z, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
