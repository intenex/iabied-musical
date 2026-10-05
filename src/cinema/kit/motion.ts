import * as THREE from 'three';

/**
 * MOTION: natural motion for hands, props and anything that moves on a word.
 * Every function is a pure function of time (frames render in parallel and out
 * of order: no state, no Math.random). Built for No. 02's r2 pass (the user:
 * the hands were "really robotic and not really natural feeling"); use it in
 * every film.
 *
 * WHY MOVES LOOK ROBOTIC, AND THE FIX
 *   A chain of single eased ramps between words (seg() → smooth()) stops dead
 *   at every key, moves in straight lines, and moves every part at once. Real
 *   moves: anticipate, travel on arcs, accelerate and land softly (a long
 *   deceleration into a target), overshoot and settle, and the parts don't
 *   move together (the wrist leads, the fingers trail, each finger a beat
 *   after the last). This kit provides each of those as a building block, and
 *   composite gestures (reach, knock, place) built from them.
 *
 * ── Easing (u in 0..1 → 0..1) ────────────────────────────────────────────
 *   minJerk(u)                    the profile of a relaxed human reach (smooth start and stop)
 *   easeIO(u, pIn, pOut)          asymmetric in/out: pOut > pIn = a quick start and a long, soft landing
 *   hold(t, t0, t1, t2?, t3?)     0 → 1 over [t0,t1], hold, 1 → 0 over [t2,t3]
 *
 * ── Springs (closed form) ───────────────────────────────────────────────
 *   springStep(t, t0, freq, zeta) 0 → 1 released at t0, overshoots when zeta < 1 (critical at 1)
 *   springKick(t, t0, freq, zeta) a struck spring, normalised to peak 1 (recoil, rebound)
 *   wobble(t, t0, freq, decay)    a damped sine after an event (secondary motion)
 *
 * ── Moves and keyframes ─────────────────────────────────────────────────
 *   move(t, t0, t1, { antic, anticDur, over, settle, pIn, pOut })
 *                                 progress of a performed move: pull back first, travel, overshoot,
 *                                 settle. C1-continuous; 0 before, exactly 1 after the settle.
 *   curve(t, keys)                a scalar through keys [{ t, v, d? }] (cubic Hermite). Interior keys
 *                                 flow through (auto tangents), end keys ease to rest; d: 0 forces a
 *                                 stop, a number sets the slope (units/s).
 *   curveV3(t, keys, out?)        the same for points [{ t, p, d? }]: a smooth path through via points
 *                                 (arcs instead of stop-start straight lines)
 *   stagger(t, t0, dur, step, order, ease?) per-part progress, part i starting order[i]*step late
 *                                 (fingers closing one after another)
 *
 * ── Paths ───────────────────────────────────────────────────────────────
 *   arc(a, b, u, lift, side?, out?)  a quadratic arc from a to b peaking `lift` above the chord
 *                                 (world +Y), bowed by `side` (a world vector)
 *
 * ── Follow-through and overlap ──────────────────────────────────────────
 *   follow(t, target, { freq, zeta, window })    a damped spring chasing target(t): lag, overshoot,
 *   followV3(t, target, { … }, out?)             settle. Pure: it integrates over the last `window`
 *                                                seconds every call.
 *   sway(t, posAt, { freq, zeta, gain, max })    the small tilt a held or hanging thing takes from
 *                                                its own acceleration (a quaternion)
 *
 * ── Composite gestures ──────────────────────────────────────────────────
 *   reach(t, from, to, t0, dur, o)  → { pos, quat, u, open, fingers[5], contact }
 *       an arc (o.lift, o.side), a quick start and a soft landing (o.pIn/pOut), optional
 *       anticipation (o.antic), the wrist turning ahead of the hand (o.lead), the hand opening
 *       during the transport and the fingers closing one by one on arrival
 *       (o.closeAt, o.stagger). from/to are Frames { pos, quat }.
 *   knock(t, t0, o) / knocks(t, [t0, …], o)  → { h, wrist, squash, trail[5], phase }
 *       a tap or knock landing exactly at t0: the tip rises (anticipation, the wrist cocks
 *       back), hangs, strikes (accelerating), stops dead on contact while the hand squashes
 *       on through the finger, recoils a little, rebounds and settles; the other fingers trail
 *       (curl on after the impact and spring back). h is the tip's height above the contact
 *       point (never below 0); apply the rest to the pose.
 *   place(t, o)  → { obj, lifted, grip, fingers[5], handLift, settle, held }
 *       carry an object between two frames: a press (anticipation), a heavy lift (slow start),
 *       an arc, a soft touchdown exactly at o.t1, a settle, then the release with the fingers
 *       opening one by one and the hand lifting away. obj is the object's Frame; the caller
 *       hangs the hand on it through its grip (kit/contact.ts).
 *
 * Finger arrays are always [index, middle, ring, pinky, thumb]. Map them onto a
 * hand pose with heroes/cards-hand.ts mixPoseDigits() / nudgePose().
 *
 * Worked use: No. 02 intro (the ape-god's hand carries, places and slides the
 * ape piece, then knocks the table) and the card deals in pre.ts / ch-three.ts.
 * See docs/07-cinema.md "Natural motion and contact".
 */

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));

// ---------------------------------------------------------------- easing
/** minimum-jerk 0..1: the velocity profile of an unhurried human reach */
export const minJerk = (u: number) => {
  const x = clamp01(u);
  return x * x * x * (10 + x * (-15 + 6 * x));
};

/**
 * asymmetric ease in/out, C1: power pIn on the way out of the start, pOut into
 * the end. pIn = pOut = 2 is the classic quadratic in-out; pIn 1.6, pOut 3 is a
 * quick departure and a long, soft landing (a hand arriving on a target).
 */
export function easeIO(u: number, pIn = 2, pOut = 2) {
  const x = clamp01(u);
  const m = pIn / (pIn + pOut);
  return x < m ? 0.5 * Math.pow(x / m, pIn) : 1 - 0.5 * Math.pow((1 - x) / (1 - m), pOut);
}

/** 0 → 1 over [t0, t1], hold at 1, back to 0 over [t2, t3] (leave t2 at Infinity to stay up) */
export function hold(t: number, t0: number, t1: number, t2 = Infinity, t3 = Infinity, ease: (u: number) => number = minJerk) {
  if (t < t2) return ease(seg(t, t0, t1));
  return 1 - ease(seg(t, t2, t3));
}

// ---------------------------------------------------------------- springs
const TAU = Math.PI * 2;

/**
 * step response of a damped spring released at t0 (0 before): rises from 0 at
 * rest, overshoots by exp(-pi·zeta/sqrt(1-zeta²)) when zeta < 1, settles on 1.
 * zeta >= 1 is critically damped (no overshoot).
 */
export function springStep(t: number, t0: number, freq = 3, zeta = 0.5) {
  if (t <= t0) return 0;
  const w = TAU * freq;
  const x = t - t0;
  if (zeta >= 1) return 1 - Math.exp(-w * x) * (1 + w * x);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * x) * (Math.cos(wd * x) + ((zeta * w) / wd) * Math.sin(wd * x));
}

/**
 * impulse response of a damped spring struck at t0, normalised so its first
 * peak is 1: jumps out with velocity, rings (negative lobes), settles on 0.
 * For recoil, rebound and the trailing fingers after an impact.
 */
export function springKick(t: number, t0: number, freq = 6, zeta = 0.3) {
  if (t <= t0) return 0;
  const w = TAU * freq;
  const z = Math.min(zeta, 0.999);
  const wd = w * Math.sqrt(1 - z * z);
  const x = t - t0;
  const tp = Math.atan2(wd, z * w) / wd;
  const h = (s: number) => Math.exp(-z * w * s) * Math.sin(wd * s);
  return h(x) / h(tp);
}

/** a damped wobble after an event at t0 (0 before; starts at 0 with velocity) */
export function wobble(t: number, t0: number, freq = 8, decay = 0.12) {
  if (t <= t0) return 0;
  const x = t - t0;
  return Math.exp(-x / decay) * Math.sin(TAU * freq * x);
}

// ---------------------------------------------------------------- keyframes (cubic Hermite)
export interface Key {
  t: number;
  v: number;
  /** slope at this key (units per second); default: auto (flow through) for interior keys, 0 at the ends */
  d?: number | 'auto';
}

function slopes(keys: { t: number; d?: number | 'auto' }[], val: (i: number) => number): number[] {
  const n = keys.length;
  return keys.map((k, i) => {
    if (typeof k.d === 'number') return k.d;
    if (k.d !== 'auto' && (i === 0 || i === n - 1)) return 0;
    if (n < 2) return 0;
    if (i === 0) return (val(1) - val(0)) / (keys[1].t - keys[0].t);
    if (i === n - 1) return (val(n - 1) - val(n - 2)) / (keys[n - 1].t - keys[n - 2].t);
    // three-point slope (exact for a parabola through the neighbours)
    const h0 = keys[i].t - keys[i - 1].t;
    const h1 = keys[i + 1].t - keys[i].t;
    const s0 = (val(i) - val(i - 1)) / h0;
    const s1 = (val(i + 1) - val(i)) / h1;
    return (s0 * h1 + s1 * h0) / (h0 + h1);
  });
}

function hermite(u: number, p0: number, p1: number, m0: number, m1: number) {
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
}

function locate(keys: { t: number }[], t: number) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
  return i;
}

/**
 * a scalar through keyframes (cubic Hermite). Interior keys flow through
 * (auto tangents, no stop); the first and last ease from and to rest. Holds
 * the end values outside the keys.
 */
export function curve(t: number, keys: Key[]) {
  if (!keys.length) return 0;
  if (t <= keys[0].t) return keys[0].v;
  const n = keys.length;
  if (t >= keys[n - 1].t) return keys[n - 1].v;
  const m = slopes(keys, (i) => keys[i].v);
  const i = locate(keys, t);
  const a = keys[i];
  const b = keys[i + 1];
  const h = b.t - a.t;
  return hermite((t - a.t) / h, a.v, b.v, m[i] * h, m[i + 1] * h);
}

export interface KeyV3 {
  t: number;
  p: THREE.Vector3Like;
  /** velocity at this key (units/s); default auto (interior) / rest (ends) */
  d?: THREE.Vector3Like | 'auto';
}

/** a point along a smooth path through keyed via points (see curve) */
export function curveV3(t: number, keys: KeyV3[], out = new THREE.Vector3()) {
  const n = keys.length;
  if (!n) return out.set(0, 0, 0);
  if (t <= keys[0].t) return out.copy(keys[0].p as THREE.Vector3);
  if (t >= keys[n - 1].t) return out.copy(keys[n - 1].p as THREE.Vector3);
  const i = locate(keys, t);
  const a = keys[i];
  const b = keys[i + 1];
  const h = b.t - a.t;
  const u = (t - a.t) / h;
  const comp = (c: 'x' | 'y' | 'z') => {
    const ks = keys.map((k) => ({ t: k.t, d: k.d === undefined || k.d === 'auto' ? k.d : (k.d as THREE.Vector3Like)[c] }));
    const m = slopes(ks, (j) => keys[j].p[c]);
    return hermite(u, a.p[c], b.p[c], m[i] * h, m[i + 1] * h);
  };
  return out.set(comp('x'), comp('y'), comp('z'));
}

/** velocity of curveV3 at t (central difference) */
export function curveV3Vel(t: number, keys: KeyV3[], out = new THREE.Vector3(), h = 1 / 480) {
  const a = curveV3(t + h, keys);
  const b = curveV3(t - h, keys);
  return out.subVectors(a, b).multiplyScalar(1 / (2 * h));
}

// ---------------------------------------------------------------- moves
export interface MoveOpts {
  /** pull back this fraction of the move before leaving (0 = none) */
  antic?: number;
  /** the pull-back takes this long, ending at t0 (default 30% of the move, at most 0.25 s) */
  anticDur?: number;
  /** overshoot past the target by this fraction, then settle back (0 = none) */
  over?: number;
  /** the overshoot and settle take this long after t1 (default 0.3 s) */
  settle?: number;
  /** the speed profile (see easeIO); default 2 / 2.4 */
  pIn?: number;
  pOut?: number;
}

/**
 * progress of a performed move from t0 to t1: 0 before, a pull-back (antic),
 * the travel, an overshoot (over) and a settle; exactly 1 after t1 + settle.
 * C1-continuous. Use it to drive any parameter or a point along a path.
 */
export function move(t: number, t0: number, t1: number, o: MoveOpts = {}) {
  const dur = Math.max(1e-6, t1 - t0);
  const antic = o.antic ?? 0;
  const ad = o.anticDur ?? Math.min(0.25, 0.3 * dur);
  const over = o.over ?? 0;
  const st = o.settle ?? 0.3;
  const pIn = o.pIn ?? 2;
  const pOut = o.pOut ?? 2.4;
  if (t < t0) {
    if (antic <= 0 || t <= t0 - ad) return 0;
    // ease back to the pull-back extreme, arriving at rest exactly at t0
    return -antic * easeIO(seg(t, t0 - ad, t0), 2, 2);
  }
  if (t < t1) {
    const u = (t - t0) / dur;
    const base = -antic + (1 + antic) * easeIO(u, pIn, pOut);
    if (over <= 0) return base;
    // arrive with velocity so the overshoot flows out of the move (Hermite basis h11 adds an end slope)
    const vArr = (2 * over) / (0.35 * st);
    return base + vArr * dur * (u * u * u - u * u);
  }
  if (over <= 0) return 1;
  const a = t - t1;
  const t1a = 0.35 * st;
  const t2a = 0.35 * st;
  const vArr = (2 * over) / t1a;
  if (a < t1a) return hermite(a / t1a, 1, 1 + over, vArr * t1a, 0);
  if (a < t1a + t2a) return hermite((a - t1a) / t2a, 1 + over, 1 - 0.25 * over, 0, 0);
  if (a < st) return hermite((a - t1a - t2a) / (st - t1a - t2a), 1 - 0.25 * over, 1, 0, 0);
  return 1;
}

/**
 * per-part progress for a staggered action (fingers closing or opening one
 * after another): part i runs [t0 + order[i]*step, … + dur] through `ease`.
 */
export function stagger(t: number, t0: number, dur: number, step: number, order: number[], ease: (u: number) => number = minJerk): number[] {
  return order.map((k) => ease(seg(t, t0 + k * step, t0 + k * step + dur)));
}

/** the usual finger order when a hand closes on something: thumb and index first, the pinky last ([index, middle, ring, pinky, thumb]) */
export const CLOSE_ORDER = [0, 1, 2, 3, 0];
/** opening (letting go): the thumb and index lift first, the rest peel away after */
export const OPEN_ORDER = [0.6, 1.3, 2, 2.6, 0];

// ---------------------------------------------------------------- paths
const UP = new THREE.Vector3(0, 1, 0);

/** a quadratic arc from a to b whose midpoint sits `lift` above the chord (world +Y), bowed sideways by `side` */
export function arc(a: THREE.Vector3Like, b: THREE.Vector3Like, u: number, lift = 0, side?: THREE.Vector3Like, out = new THREE.Vector3()) {
  const A = new THREE.Vector3(a.x, a.y, a.z);
  const B = new THREE.Vector3(b.x, b.y, b.z);
  const C = A.clone().add(B).multiplyScalar(0.5).addScaledVector(UP, 2 * lift);
  if (side) C.add(new THREE.Vector3(side.x, side.y, side.z).multiplyScalar(2));
  const v = 1 - u;
  return out
    .copy(A)
    .multiplyScalar(v * v)
    .addScaledVector(C, 2 * v * u)
    .addScaledVector(B, u * u);
}

// ---------------------------------------------------------------- follow-through
export interface FollowOpts {
  /** natural frequency (Hz) */
  freq?: number;
  /** damping ratio (1 = critical; 0.4 = a visible overshoot) */
  zeta?: number;
  /** integrate over the last `window` seconds (default: long enough for the start to be forgotten) */
  window?: number;
  /** integration rate (steps per second) */
  hz?: number;
}

function followWindow(o: FollowOpts) {
  const f = o.freq ?? 4;
  const z = o.zeta ?? 0.6;
  return o.window ?? Math.min(2.5, 7 / (Math.max(0.15, z) * TAU * f));
}

/**
 * a damped spring chasing target(t): its lag, overshoot and settle are the
 * follow-through of anything attached loosely to a moving thing (a finger to
 * the hand, a sleeve to the arm). Pure: integrated over the last `window`
 * seconds on every call, starting on the target with its velocity.
 */
export function follow(t: number, target: (t: number) => number, o: FollowOpts = {}) {
  const w = TAU * (o.freq ?? 4);
  const z = o.zeta ?? 0.6;
  const hz = o.hz ?? 480;
  const win = followWindow(o);
  const n = Math.max(1, Math.ceil(win * hz));
  const dt = win / n;
  let s = t - win;
  let x = target(s);
  let v = (target(s + dt) - target(s - dt)) / (2 * dt);
  for (let k = 0; k < n; k++) {
    s += dt;
    const a = w * w * (target(s) - x) - 2 * z * w * v;
    v += a * dt;
    x += v * dt;
  }
  return x;
}

/** followV3: follow() for points */
export function followV3(t: number, target: (t: number) => THREE.Vector3, o: FollowOpts = {}, out = new THREE.Vector3()) {
  const w = TAU * (o.freq ?? 4);
  const z = o.zeta ?? 0.6;
  const hz = o.hz ?? 480;
  const win = followWindow(o);
  const n = Math.max(1, Math.ceil(win * hz));
  const dt = win / n;
  let s = t - win;
  const x = target(s).clone();
  const v = target(s + dt).clone().sub(target(s - dt)).multiplyScalar(1 / (2 * dt));
  const a = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    s += dt;
    a.copy(target(s)).sub(x).multiplyScalar(w * w).addScaledVector(v, -2 * z * w);
    v.addScaledVector(a, dt);
    x.addScaledVector(v, dt);
  }
  return out.copy(x);
}

export interface SwayOpts extends FollowOpts {
  /** radians of tilt per metre of lag (default 6) */
  gain?: number;
  /** largest tilt (radians, default 0.25) */
  max?: number;
}

/**
 * the tilt a held or hanging thing takes from its own acceleration: its top
 * leans back against the motion and swings forward when it stops. A rotation
 * (about a horizontal axis) to apply on top of its upright orientation.
 */
export function sway(t: number, posAt: (t: number) => THREE.Vector3, o: SwayOpts = {}, out = new THREE.Quaternion()) {
  const lag = followV3(t, posAt, { freq: o.freq ?? 2.2, zeta: o.zeta ?? 0.35, window: o.window, hz: o.hz ?? 240 }).sub(posAt(t));
  lag.y = 0;
  const L = lag.length();
  if (L < 1e-7) return out.identity();
  const ang = Math.min(o.max ?? 0.25, L * (o.gain ?? 6));
  // the top leans toward where the base lags: rotate about the axis perpendicular to the lag
  const axis = new THREE.Vector3().crossVectors(UP, lag).normalize();
  return out.setFromAxisAngle(axis, ang);
}

// ---------------------------------------------------------------- frames
export interface Frame {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

export const frame = (pos: THREE.Vector3Like, quat?: THREE.Quaternion): Frame => ({ pos: new THREE.Vector3(pos.x, pos.y, pos.z), quat: quat ? quat.clone() : new THREE.Quaternion() });

// ---------------------------------------------------------------- reach
export interface ReachOpts {
  /** arc height above the straight line (world units) */
  lift?: number;
  /** sideways bow of the arc (world vector at the peak) */
  side?: THREE.Vector3Like;
  /** pull back this fraction of the distance before leaving */
  antic?: number;
  anticDur?: number;
  /** speed profile (default 1.7 / 2.8: a quick departure, a long soft landing) */
  pIn?: number;
  pOut?: number;
  /** the wrist turns ahead of the hand by this fraction of the reach (default 0.18) */
  lead?: number;
  /** the fingers start closing at this fraction of the reach (default 0.84) */
  closeAt?: number;
  /** each digit closes over this long (default 0.15 s) */
  closeDur?: number;
  /** seconds between digits (default 0.035) */
  step?: number;
  /** the hand's widest opening during the transport, 0..1 (default 1) */
  open?: number;
}

export interface ReachState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  /** 0..1 along the reach */
  u: number;
  /** 0..1 the hand's pre-shape opening (wider than the object while travelling) */
  open: number;
  /** 0..1 each digit's closing [index, middle, ring, pinky, thumb] */
  fingers: number[];
  /** 1 once the hand has arrived */
  contact: number;
}

/**
 * a reach from `from` to `to` over [t0, t0 + dur]: travels on an arc with a
 * quick start and a soft landing, the wrist turning ahead of the hand, the hand
 * opening in transit and the fingers closing one after another on arrival.
 */
export function reach(t: number, from: Frame, to: Frame, t0: number, dur: number, o: ReachOpts = {}): ReachState {
  const t1 = t0 + dur;
  const u = move(t, t0, t1, { antic: o.antic ?? 0, anticDur: o.anticDur, pIn: o.pIn ?? 1.7, pOut: o.pOut ?? 2.8 });
  const pos = arc(from.pos, to.pos, Math.max(0, u), o.lift ?? 0, o.side);
  if (u < 0) {
    // the pull-back: away from the target, along the chord
    pos.copy(from.pos).addScaledVector(to.pos.clone().sub(from.pos), u);
  }
  // the turn starts with the move but finishes `lead` earlier (the wrist leads); it never jumps at t0
  const lead = Math.min(0.9, o.lead ?? 0.18) * dur;
  const ur = easeIO(seg(t, t0, t1 - lead), 1.8, 2.6);
  const quat = from.quat.clone().slerp(to.quat, ur);
  const closeAt = t0 + (o.closeAt ?? 0.84) * dur;
  const fingers = stagger(t, closeAt, o.closeDur ?? 0.15, o.step ?? 0.035, CLOSE_ORDER);
  const open = (o.open ?? 1) * Math.sin(Math.PI * clamp01(seg(t, t0, closeAt) * 0.85)) * (1 - fingers[0]);
  return { pos, quat, u: clamp01(u), open: Math.max(0, open), fingers, contact: t >= t1 ? 1 : 0 };
}

// ---------------------------------------------------------------- knock / tap
export interface KnockOpts {
  /** how high the tip rises before the strike (world units) */
  lift?: number;
  /** the rise (anticipation) takes this long */
  liftDur?: number;
  /** a beat at the top before the strike */
  hang?: number;
  /** top → contact (accelerating) */
  strike?: number;
  /** the tip's height before the knock and its hover after (world units) */
  from?: number;
  rest?: number;
  /** the rebound as a fraction of lift */
  recoil?: number;
  /** wrist cock-back at the top (radians; + lifts the fingers) */
  cock?: number;
  /** the impact's strength 0..1 (scales squash and the trailing fingers) */
  force?: number;
}

export interface KnockState {
  /** the striking tip's height above the contact point (>= 0) */
  h: number;
  /** wrist angle offset (radians, + cocks the hand back) */
  wrist: number;
  /** 0..1 the impact's squash (curl the striking finger and drop the knuckles by it) */
  squash: number;
  /** extra curl per digit from the impact, trailing [index, middle, ring, pinky, thumb] */
  trail: number[];
  phase: 'idle' | 'rise' | 'hang' | 'strike' | 'contact' | 'after';
}

const KNOCK = { lift: 0.05, liftDur: 0.24, hang: 0.05, strike: 0.09, recoil: 0.32, cock: 0.3, force: 1 };

/**
 * one knock or tap landing exactly at t0 (see the header). The tip's height
 * falls with an ease-in so it is fastest at contact; after contact it rebounds
 * and settles to `rest`.
 */
export function knock(t: number, t0: number, o: KnockOpts = {}): KnockState {
  const lift = o.lift ?? KNOCK.lift;
  const liftDur = o.liftDur ?? KNOCK.liftDur;
  const hang = o.hang ?? KNOCK.hang;
  const strike = o.strike ?? KNOCK.strike;
  const from = o.from ?? lift * 0.45;
  const rest = o.rest ?? lift * 0.45;
  const recoil = o.recoil ?? KNOCK.recoil;
  const cock = o.cock ?? KNOCK.cock;
  const force = o.force ?? KNOCK.force;
  const tS = t0 - strike;
  const tH = tS - hang;
  const tR = tH - liftDur;
  const trail = [0, 0, 0, 0, 0];
  if (t < tR) return { h: from, wrist: 0, squash: 0, trail, phase: 'idle' };
  if (t < tH) {
    const u = easeIO(seg(t, tR, tH), 1.6, 2.4);
    // fingers droop a touch as the hand lifts quickly (they lag behind)
    const lag = Math.sin(Math.PI * seg(t, tR, tH)) * 0.06 * force;
    return { h: from + (lift - from) * u, wrist: cock * u, squash: 0, trail: [0, lag, lag, lag, 0], phase: 'rise' };
  }
  if (t < tS) return { h: lift, wrist: cock, squash: 0, trail, phase: 'hang' };
  if (t < t0) {
    const u = seg(t, tS, t0);
    const e = Math.pow(u, 2.3);
    // the wrist snaps through: cocked → slightly past straight at contact (the whip)
    const lagUp = Math.sin(Math.PI * u) * 0.08 * force;
    return { h: lift * (1 - e), wrist: cock * (1 - 1.25 * e), squash: 0, trail: [0, -lagUp, -lagUp, -lagUp, 0], phase: 'strike' };
  }
  const a = t - t0;
  const sq = Math.max(0, springKick(t, t0, 11, 0.55)) * force;
  const reb = recoil * lift * Math.max(0, springKick(t, t0 + 0.012, 4.2, 0.5));
  const settle = rest * easeIO(seg(a, 0.02, 0.4), 2, 2);
  const h = Math.max(0, reb + settle);
  const wrist = -0.25 * cock * Math.exp(-a / 0.09) + 0.12 * cock * springKick(t, t0 + 0.03, 3.2, 0.45);
  for (let i = 1; i < 5; i++) trail[i] = 0.16 * force * springKick(t, t0 + 0.012 * i, 6.5, 0.32) * (i === 4 ? 0.4 : 1);
  return { h, wrist, squash: sq, trail, phase: a < 0.05 ? 'contact' : 'after' };
}

/**
 * several knocks in a row (each landing exactly at its time): between them the
 * hand hovers at the previous knock's rest height. Per-knock options may be
 * passed as an array (e.g. a light first tap, a heavy second).
 */
export function knocks(t: number, times: number[], o: KnockOpts | KnockOpts[] = {}): KnockState {
  const opt = (i: number) => (Array.isArray(o) ? o[Math.min(i, o.length - 1)] : o);
  let i = 0;
  // the active knock: the last one whose rise has begun
  for (let k = 0; k < times.length; k++) {
    const ok = opt(k);
    const start = times[k] - (ok.strike ?? KNOCK.strike) - (ok.hang ?? KNOCK.hang) - (ok.liftDur ?? KNOCK.liftDur);
    if (t >= start) i = k;
  }
  const ok = { ...opt(i) };
  if (i > 0) {
    const prev = opt(i - 1);
    ok.from = prev.rest ?? (prev.lift ?? KNOCK.lift) * 0.45;
  }
  const s = knock(t, times[i], ok);
  // the previous knock's trailing fingers keep ringing into the next rise
  if (i > 0) {
    const p = knock(t, times[i - 1], opt(i - 1));
    for (let k = 0; k < 5; k++) s.trail[k] += p.phase === 'after' ? p.trail[k] : 0;
    s.wrist += p.phase === 'after' ? p.wrist * 0.5 : 0;
  }
  return s;
}

// ---------------------------------------------------------------- place (carry, set down, release)
export interface PlaceOpts {
  /** the object's frame where it starts (already in the hand) and where it is set down */
  from: Frame;
  to: Frame;
  /** the carry starts at t0 and touches down exactly at t1 */
  t0: number;
  t1: number;
  /** arc height of the carry (world units, default 0.06) */
  lift?: number;
  /** the press before the lift (world units down, default 0.004) and how long it takes */
  press?: number;
  pressDur?: number;
  /** the fingers let go at `release` (seconds; default t1 + 0.16) over releaseDur */
  release?: number;
  releaseDur?: number;
  /** after letting go the hand lifts this far (world units, default 0.05) over liftOff seconds */
  handLift?: number;
  liftOff?: number;
  /** the object rocks this much after touchdown (radians, default 0.035) */
  rock?: number;
  /** the speed profile (default 2.4 / 2.2: a heavy start, a soft touchdown) */
  pIn?: number;
  pOut?: number;
}

export interface PlaceState {
  /** the object's frame */
  obj: Frame;
  /** 0..1 how far off its start the object is lifted */
  lifted: number;
  /** 1 while gripped, falling to 0 as the fingers let go */
  grip: number;
  /** each digit's grip 1 → 0 on release [index, middle, ring, pinky, thumb] */
  fingers: number[];
  /** the hand's own offset above the object's grip point after letting go (world units, +Y) */
  handLift: number;
  /** 0..1 the touchdown settle impulse (drop the wrist by it) */
  settle: number;
  /** true until the fingers have opened */
  held: boolean;
}

/**
 * carry an object from o.from to o.to: a small press (the weight shifts), a
 * heavy lift, an arc, a soft touchdown exactly at o.t1, a rock and settle, then
 * the release (fingers opening one by one) and the hand lifting away.
 */
export function place(t: number, o: PlaceOpts): PlaceState {
  const press = o.press ?? 0.004;
  const pressDur = o.pressDur ?? 0.12;
  const lift = o.lift ?? 0.06;
  const rel = o.release ?? o.t1 + 0.16;
  const relDur = o.releaseDur ?? 0.22;
  const pIn = o.pIn ?? 2.4;
  const pOut = o.pOut ?? 2.2;
  const u = easeIO(seg(t, o.t0, o.t1), pIn, pOut);
  // the press: down a touch just before the lift, released into it
  const pr = -press * Math.sin(Math.PI * seg(t, o.t0 - pressDur, o.t0 + pressDur * 0.6));
  // lifted: up quickly at the start, held, down softly into the touchdown (vertical landing)
  const up = Math.sin(Math.PI * Math.pow(u, 0.85));
  const pos = new THREE.Vector3().lerpVectors(o.from.pos, o.to.pos, u);
  pos.y += lift * up + pr;
  const quat = o.from.quat.clone().slerp(o.to.quat, easeIO(seg(t, o.t0, o.t1 - 0.05), 2, 2));
  // touchdown: a little rock about the base, damped
  const rock = (o.rock ?? 0.035) * wobble(t, o.t1, 3.2, 0.14);
  if (Math.abs(rock) > 1e-6) {
    const dir = o.to.pos.clone().sub(o.from.pos).setY(0);
    if (dir.lengthSq() > 1e-9) {
      const axis = new THREE.Vector3().crossVectors(UP, dir.normalize());
      quat.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, rock));
    }
  }
  const fingers = stagger(t, rel, relDur * 0.6, relDur * 0.13, OPEN_ORDER).map((k) => 1 - k);
  const grip = Math.min(...fingers);
  const handLift = (o.handLift ?? 0.05) * easeIO(seg(t, rel + 0.05, rel + 0.05 + (o.liftOff ?? 0.35)), 1.8, 2.6);
  return {
    obj: { pos, quat },
    lifted: up,
    grip,
    fingers,
    handLift,
    settle: Math.max(0, springKick(t, o.t1, 5, 0.6)),
    held: t < rel + relDur * 0.5,
  };
}
