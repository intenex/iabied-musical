import * as THREE from 'three';
import type { LetterPose } from '../../../heroes/hc-letter.ts';
import { StackField, clearOf, type Footprint } from './desk-stack.ts';

/**
 * LETTERS OUT OF THE TUBE, IN LANES (sweep 8, the user's note: the letters collide). Each letter leaves the bore rolled,
 * brakes in the air as it springs open, and sails flat to its own spot on the pile, then lies on what landed before it.
 * Nothing crosses: the tube fires one at a time (no faster than a roll can clear the mouth), each letter takes a lane
 * across the fan (azimuth and height), so the next one out is always far from it, and it comes straight down at the end
 * onto the pile as it stands (desk-stack.ts). A pure function of t; no DOM, so paper-flight-check.mts tests it directly.
 */

export interface Mouth {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
}

/** the van der Corput sequence: each next value is far from the last (base 2) and fills in between (lane order) */
export function vdc(i: number, base = 2) {
  let f = 1;
  let r = 0;
  let n = i + 1;
  while (n > 0) {
    f /= base;
    r += f * (n % base);
    n = Math.floor(n / base);
  }
  return r;
}
const hash = (x: number) => {
  const s = Math.sin(x * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export interface FanSpot {
  x: number;
  z: number;
  yaw: number;
}
export interface FanOpts {
  /** the sheet's size (m), as it lands */
  w: number;
  h: number;
  /** a flight's distance taken as long (m; a nearer spot's flight is a little shorter) */
  reach: number;
  /** how much a letter's yaw wanders (rad) */
  wander: number;
  /** the arc's height over the mouth (m): [lowest, highest]. Every other letter flies in the upper half, so the next one out is
   *  well clear of it; within a half each takes the next step up (`liftStep`, wrapping), so a later letter flies over the
   *  ones just ahead of it */
  lift: [number, number];
  liftStep: number;
  /** how far its first handle turns from the bore toward its spot (0..1), so the letters fan out as they leave */
  fan: number;
  /** a flight's length (s) and how far along the bore the arc's first handle reaches (m) */
  dur: number;
  out: number;
  /** how hard it brakes in the air (0 = steady; higher = out faster, slower to land) */
  brake: number;
  /** how far over its spot it stops travelling and comes straight down (m) */
  hover: number;
  /** what the letters keep out of, and the part of the desk they land on */
  props: Footprint[];
  bounds: { x: [number, number]; z: [number, number] };
  /** a shared seed, so two streams don't repeat */
  seed?: number;
  /** fill this list as the plan grows (a rule in `adjust` can look at what has landed so far) */
  into?: Landing[];
  /** how many spots to try per letter */
  tries?: number;
  /** something else a flight must miss (the flood's stamp): how many moments it touches it */
  avoid?: (l: Landing) => number;
}

export interface Landing {
  i: number;
  /** when it leaves the mouth (rolled, its tail clear), how long it takes to roll out, and how long its flight is */
  ts: number;
  slide: number;
  dur: number;
  lift: number;
  out: number;
  fan: number;
  brake: number;
  hover: number;
  /** how far it has turned round the bore, as a roll */
  spin: number;
  rest: LetterPose;
}

/**
 * The stream, planned once: n letters, the i-th leaving at shot(i). Each in turn takes the first spot and arc (of `tries`)
 * whose whole flight crosses nothing already planned, in the air or on the pile, and misses `avoid` (the flood's stamp);
 * then it lies on the pile as it stands. `field` may already hold what's under them (a deed, a card).
 */
export function planFan(mouth: Mouth, n: number, shot: (i: number) => number, field: StackField, o: FanOpts, len = o.w): Landing[] {
  const out: Landing[] = o.into ?? [];
  const seed = o.seed ?? 0;
  const tries = o.tries ?? 10;
  for (let i = 0; i < n; i++) {
    const ts = shot(i);
    const dt = i + 1 < n ? shot(i + 1) - ts : 0.05;
    let best: Landing | null = null;
    let bestSpot: FanSpot | null = null;
    let bestScore = Infinity;
    for (let c = 0; c < tries; c++) {
      // spots spread evenly over the part of the desk they land on, each next one far from the last (a Halton sequence)
      const k = i + seed + c * 17;
      const sx = o.bounds.x[0] + (o.bounds.x[1] - o.bounds.x[0]) * vdc(k, 2);
      const sz = o.bounds.z[0] + (o.bounds.z[1] - o.bounds.z[0]) * vdc(k, 3);
      const r = Math.hypot(sx - mouth.pos.x, sz - mouth.pos.z);
      // (their words toward the room, not along their flight: upside down they read as noise)
      const spot = clearOf({ x: sx, z: sz, yaw: (hash(k * 3.91) - 0.5) * 2 * o.wander }, o.w, o.h, o.props, { bounds: o.bounds });
      const l: Landing = {
        i,
        ts,
        slide: Math.min(0.1, Math.max(0.006, 0.9 * dt)),
        dur: o.dur * (0.9 + 0.2 * Math.min(1, r / o.reach)),
        lift: o.lift[0] + (o.lift[1] - o.lift[0]) * (0.5 * ((k * o.liftStep) % 1) + (i % 2 ? 0.5 : 0)),
        out: o.out,
        fan: o.fan,
        brake: o.brake,
        hover: o.hover,
        spin: (hash(k * 4.9) - 0.5) * 0.8,
        rest: field.place(spot.x, spot.z, spot.yaw, o.w, o.h, { dry: true }),
      };
      const score = crossings(l, out, mouth, len, o.w, o.h, bestScore) + (o.avoid ? 3 * o.avoid(l) : 0);
      if (score < bestScore) {
        best = l;
        bestSpot = spot;
        bestScore = score;
        if (score === 0) break;
      }
    }
    best!.rest = field.place(bestSpot!.x, bestSpot!.z, bestSpot!.yaw, o.w, o.h);
    out.push(best!);
  }
  return out;
}

/** how many moments of this flight cross something already planned (stops counting at `limit`) */
function crossings(l: Landing, planned: Landing[], mouth: Mouth, len: number, w: number, h: number, limit: number) {
  let n = 0;
  const step = 1 / 40;
  // (what's near it in time: the rest of the list is on the pile by then)
  const pile = planned.filter((p) => p.ts + p.dur <= l.ts + l.dur).map((p) => ({ p, b: letterBox(p.rest, w, h) }));
  for (let t = l.ts - l.slide; t < l.ts + l.dur; t += step) {
    const me = letterBox(flightPose(t, l, mouth, len), w, h);
    for (const p of planned) {
      if (t < p.ts - p.slide || t >= p.ts + p.dur) continue;
      if (boxDepth(me, letterBox(flightPose(t, p, mouth, len), w, h)) > 2e-4 && ++n >= limit) return n;
    }
    for (const q of pile) {
      if (t < q.p.ts + q.p.dur) continue;
      if (boxDepth(me, q.b) > 2e-4 && ++n >= limit) return n;
    }
  }
  return n;
}

const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const _d = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _qa = new THREE.Quaternion();
const _qf = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _h = new THREE.Vector3();

/** the letter's pose at t; `len`: its long side, which runs along the bore; `unroll`: the part of the flight it springs open
 *  and turns flat over (it stays a thin roll until it's clear of the others near the mouth); `sway`: a little life in the
 *  air, rad */
export function flightPose(t: number, l: Landing, mouth: Mouth, len: number, o: { unroll?: [number, number]; sway?: number; scale?: number } = {}): LetterPose {
  const scale = o.scale ?? 1;
  const r = l.rest;
  if (t < l.ts - l.slide) return { pos: r.pos, yaw: r.yaw, show: 0, scale };
  if (t >= l.ts + l.dur) return { ...r, scale, show: 1 };
  const d = _d.copy(mouth.dir).normalize();
  // the roll's attitude in the bore: its long side along the bore, its face as near up as the bore allows, turned a little
  _x.copy(d);
  _y.set(0, 1, 0).addScaledVector(_x, -_x.y).normalize().applyAxisAngle(_x, l.spin);
  _z.crossVectors(_x, _y);
  _qa.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  if (t < l.ts) {
    const u = (t - l.ts + l.slide) / l.slide;
    return { pos: mouth.pos.clone().addScaledVector(d, len * u * 0.5), quat: _qa.clone(), curl: 1, out: u, scale, show: 1 };
  }
  const tau = (t - l.ts) / l.dur;
  const u = l.brake > 0 ? (1 - Math.exp(-l.brake * tau)) / (1 - Math.exp(-l.brake)) : tau;
  _p0.copy(mouth.pos).addScaledVector(d, len * 0.5);
  _p3.set(r.pos.x, r.pos.y, r.pos.z);
  // the first handle: out along the bore, turned toward its spot, at the arc's height
  _h.set(_p3.x - _p0.x, 0, _p3.z - _p0.z).normalize().multiplyScalar(l.fan);
  _h.x += d.x * (1 - l.fan);
  _h.z += d.z * (1 - l.fan);
  _p1.copy(_p0).addScaledVector(_h, l.out).setY(_p0.y + l.lift);
  _p2.copy(_p3).setY(_p3.y + l.hover + l.lift * 0.5);
  const v = 1 - u;
  const pos = _p0.clone().multiplyScalar(v * v * v).addScaledVector(_p1, 3 * v * v * u).addScaledVector(_p2, 3 * v * u * u).addScaledVector(_p3, u * u * u);
  // flat once it has sprung open, with only a little life in the air after that
  const sway = (o.sway ?? 0.04) * (1 - smooth(u));
  _e.set((r.tiltX ?? 0) + sway * Math.sin(u * 9 + l.i), r.yaw ?? 0, (r.tiltZ ?? 0) + sway * Math.cos(u * 7 + l.i), 'YXZ');
  _qf.setFromEuler(_e);
  const [fa, fb] = o.unroll ?? [0.3, 0.6];
  const quat = _qa.clone().slerp(_qf, smooth((u - fa * 0.6) / (fb - fa * 0.6)));
  const [ua, ub] = o.unroll ?? [0.3, 0.6];
  return { pos, quat, curl: 1 - smooth((u - ua) / (ub - ua)), scale, show: 1 };
}

/** the shape a posed letter takes up (half extents along its own axes) */
export function poseBox(p: LetterPose, w: number, h: number) {
  const c = Math.max(0, Math.min(1, p.curl ?? 0));
  const R = h / (2 * Math.PI);
  const out = p.out ?? 1;
  const scale = p.scale ?? 1;
  return { hx: (w / 2) * out * scale, hy: Math.max(0.00015, c * R) * scale, hz: (((1 - c) * h) / 2 + c * R) * scale };
}
const _bq = new THREE.Quaternion();
const _be = new THREE.Euler();
export interface LetterBox {
  c: THREE.Vector3;
  a: THREE.Vector3[];
  h: number[];
}
export function letterBox(p: LetterPose, w: number, h: number): LetterBox {
  if (p.quat) _bq.copy(p.quat);
  else _bq.setFromEuler(_be.set(p.tiltX ?? 0, p.yaw ?? 0, (p.tiltZ ?? 0) + (p.flip ?? 0) * Math.PI, 'YXZ'));
  const b = poseBox(p, w, h);
  return { c: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z), a: [new THREE.Vector3(1, 0, 0).applyQuaternion(_bq), new THREE.Vector3(0, 1, 0).applyQuaternion(_bq), new THREE.Vector3(0, 0, 1).applyQuaternion(_bq)], h: [b.hx, b.hy, b.hz] };
}
const _ax = new THREE.Vector3();
const _t = new THREE.Vector3();
/** how deep two boxes cross (m; 0: apart), by separating axes */
export function boxDepth(A: LetterBox, B: LetterBox) {
  _t.copy(B.c).sub(A.c);
  const reach = A.h[0] + A.h[1] + A.h[2] + B.h[0] + B.h[1] + B.h[2];
  if (_t.lengthSq() > reach * reach) return 0;
  let best = Infinity;
  const test = (x: number, y: number, z: number) => {
    const n = Math.hypot(x, y, z);
    if (n < 1e-6) return true;
    _ax.set(x / n, y / n, z / n);
    let ra = 0;
    let rb = 0;
    for (let i = 0; i < 3; i++) {
      ra += A.h[i] * Math.abs(A.a[i].dot(_ax));
      rb += B.h[i] * Math.abs(B.a[i].dot(_ax));
    }
    const o = ra + rb - Math.abs(_t.dot(_ax));
    best = Math.min(best, o);
    return o > 0;
  };
  for (const v of A.a) if (!test(v.x, v.y, v.z)) return 0;
  for (const v of B.a) if (!test(v.x, v.y, v.z)) return 0;
  for (const u of A.a) {
    for (const v of B.a) {
      if (!test(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x)) return 0;
    }
  }
  return best;
}
