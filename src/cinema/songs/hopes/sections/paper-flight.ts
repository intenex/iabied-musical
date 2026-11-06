import * as THREE from 'three';
import type { LetterPose } from '../../../heroes/hc-letter.ts';
import { StackField, clearOf, type Footprint } from './desk-stack.ts';

/**
 * LETTERS OUT OF THE TUBE, THAT NEVER TOUCH (sweep 8, the user's note: the letters collide). Two rules make it so, not luck:
 *
 * 1. THE JET. The tube fires tight rolls end to end, and every roll flies the SAME curved path (`Jet`), up and over to `end`,
 *    lying along it: `speed` is fast enough that a roll's whole length clears the mouth before the next one starts, so
 *    they stay end to end all the way. Nothing else is ever there: no letter lands within `jetFoot()` of it.
 * 2. THE FALL. Past the jet's end each letter takes its own lane across the desk, springing open as it goes, and falls at
 *    paper's steady speed (`jet.fall`). Every letter follows the same height over time, so a later letter is always above
 *    an earlier one, by `fall` x the time between them, wherever each is going; each stops where it meets the pile as it
 *    stands (desk-stack.ts), so it lies on top of what came before.
 *
 * The planner checks each flight against every flight before it with the sheets' real shapes (`poseBox`) and a clearance
 * (`gap`): only the letters right behind it, a few cm above it, can still touch, and those leave the jet's end on another
 * line (`veer`). A pure function of t; no DOM, so paper-flight-check.mts tests it directly.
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

/** the tube's flap while it fires a stream: blown wide just before the first roll, wide for the whole train (a small flutter
 *  so it's alive), and it drops shut after the last with the thunk `after` gives (hc-office's tubeFlap) */
export function streamFlap(t: number, t0: number, t1: number, after: (t: number) => number) {
  if (t < t0 - 0.08) return 0;
  if (t > t1) return after(t);
  const up = Math.min(1, (t - t0 + 0.08) / 0.05);
  return (up * up * (3 - 2 * up)) * (0.94 + 0.06 * Math.sin(t * 61));
}

export interface FanSpot {
  x: number;
  z: number;
  yaw: number;
}
/** the path every roll flies and the height every letter falls by: from the mouth, along the bore, then up and over to `end`
 *  (plan, m) at height `apex`, arriving along `lean` (plan direction); `bore` and `arrive`: how long the curve's handles are
 *  (m). From there it falls at `fall` m/s and eases to a stop over `soft` m where it meets the pile */
export interface Jet {
  end: [number, number];
  apex: number;
  lean: [number, number];
  bore: number;
  arrive: number;
  fall: number;
  /** off the top it drops this much (m) over its first few hundredths of a second (`DIP_T`), so a tight roll just off the end is
   *  a roll's width below the next one reaching it */
  dip: number;
  soft: number;
}
const DIP_T = 0.03;
/** the height all letters share, s after the jet's end */
const fallAt = (j: Jet, s: number) => j.apex - j.fall * s - j.dip * (1 - Math.exp(-s / DIP_T));
/** where it stops: the height eased onto the pile (monotonic in `y`, so the order in the air holds to the end) */
function softLand(y: number, rest: number, soft: number) {
  const x = y - rest;
  if (x >= soft) return y;
  if (x <= -soft) return rest;
  return rest + ((x + soft) * (x + soft)) / (4 * soft);
}
/** the jet as a table: its control points, the length along it, and where it ends */
interface JetPath {
  c: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** length at each of the table's steps */
  s: number[];
  L: number;
  lean: THREE.Vector3;
}
const JET_STEPS = 48;
const jets = new WeakMap<Jet, Map<number, JetPath>>();
function jetPath(j: Jet, mouth: Mouth, len: number): JetPath {
  let m = jets.get(j);
  if (!m) jets.set(j, (m = new Map()));
  let p = m.get(len);
  if (p) return p;
  const d = mouth.dir.clone().normalize();
  const lean = new THREE.Vector3(j.lean[0], 0, j.lean[1]).normalize();
  const c0 = mouth.pos.clone().addScaledVector(d, len * 0.5);
  const c3 = new THREE.Vector3(j.end[0], j.apex, j.end[1]);
  const c: JetPath['c'] = [c0, c0.clone().addScaledVector(d, j.bore), c3.clone().addScaledVector(lean, -j.arrive), c3];
  const s = [0];
  let prev = c0.clone();
  const q = new THREE.Vector3();
  for (let i = 1; i <= JET_STEPS; i++) {
    bez(c, i / JET_STEPS, q);
    s.push(s[i - 1] + prev.distanceTo(q));
    prev.copy(q);
  }
  p = { c, s, L: s[JET_STEPS], lean };
  m.set(len, p);
  return p;
}
function bez(c: JetPath['c'], u: number, out: THREE.Vector3) {
  const v = 1 - u;
  return out.copy(c[0]).multiplyScalar(v * v * v).addScaledVector(c[1], 3 * v * v * u).addScaledVector(c[2], 3 * v * u * u).addScaledVector(c[3], u * u * u);
}
/** position and direction a distance along the jet */
function jetAt(p: JetPath, dist: number, pos: THREE.Vector3, tan: THREE.Vector3) {
  let i = 0;
  while (i < JET_STEPS - 1 && p.s[i + 1] < dist) i++;
  const u = (i + (dist - p.s[i]) / Math.max(1e-6, p.s[i + 1] - p.s[i])) / JET_STEPS;
  bez(p.c, u, pos);
  const v = 1 - u;
  tan.copy(p.c[1]).sub(p.c[0]).multiplyScalar(3 * v * v).addScaledVector(_t1.copy(p.c[2]).sub(p.c[1]), 6 * v * u).addScaledVector(_t1.copy(p.c[3]).sub(p.c[2]), 3 * u * u).normalize();
}
const _t1 = new THREE.Vector3();
/** what no letter may land on: the jet's plan, the rolls' half length and a margin round it */
export function jetFoot(j: Jet, mouth: Mouth, len: number, margin = 0.02): Footprint {
  const dx = j.end[0] - mouth.pos.x;
  const dz = j.end[1] - mouth.pos.z;
  const L = Math.hypot(dx, dz);
  return { x: mouth.pos.x + dx / 2, z: mouth.pos.z + dz / 2, hx: L / 2 + margin, hz: 0.04 + margin, yaw: Math.atan2(-dz, dx) };
}

export interface FanOpts {
  /** the sheet's size (m), as it lands */
  w: number;
  h: number;
  /** a letter's yaw wanders this much (rad) */
  wander: number;
  /** the path every roll flies and the fall every letter follows */
  jet: Jet;
  /** how fast the train flies the jet (m/s; at least a letter's length x the top rate) */
  speed: number;
  /** how far its first handle turns from the jet's line toward its spot (0..1), and how fast it leaves the jet's end (m/s) */
  fan: number;
  away: number;
  /** how hard it brakes across the desk (0 = steady; higher = out faster, slower to land) */
  brake: number;
  /** when the roll springs open: s after the jet's end, [start, flat] */
  unroll: [number, number];
  /** how far apart two sheets stay in the air (m) */
  gap?: number;
  /** what the letters keep out of, and the part of the desk they land on */
  props: Footprint[];
  bounds: { x: [number, number]; z: [number, number] };
  /** a narrower part of the desk for letter i, if it has one (the flood's first letters stay clear of the line still on screen) */
  boundsFor?: (i: number) => { x: [number, number]; z: [number, number] } | null;
  /** a shared seed, so two streams don't repeat */
  seed?: number;
  /** fill this list as the plan grows (a rule in `adjust` can look at what has landed so far) */
  into?: Landing[];
  /** how many spots to try per letter, and how many whole plans */
  tries?: number;
  attempts?: number;
  /** what stands tall on the desk, as boxes: a flight misses them */
  solids?: readonly { min: readonly number[]; max: readonly number[] }[];
  /** something else a flight must miss (the flood's stamp): how many moments it touches it */
  avoid?: (l: Landing) => number;
}

export interface Landing {
  i: number;
  /** when it leaves the mouth (rolled, its tail clear), how long it takes to roll out, and its whole flight from ts (s) */
  ts: number;
  slide: number;
  dur: number;
  /** the train's speed */
  speed: number;
  fan: number;
  away: number;
  brake: number;
  jet: Jet;
  unroll: [number, number];
  /** how far its first handle swings off the line to its spot (rad): the letters right behind each other leave the top apart */
  veer: number;
  /** how far it has turned round the bore, as a roll */
  spin: number;
  rest: LetterPose;
}

/**
 * The stream, planned once: n letters, the i-th leaving at shot(i). Each in turn takes the first spot and arc (of `tries`)
 * whose whole flight crosses nothing already planned, in the air or on the pile, and misses `avoid` (the flood's stamp);
 * then it lies on the pile as it stands. `field` may already hold what's under them (a deed, a card).
 */
const VEER = [0.7, 0.35, 1, 0.1, 0.85, 0.5];
export function planFan(mouth: Mouth, n: number, shot: (i: number) => number, makeField: () => StackField, o: FanOpts, len = o.w): { plan: Landing[]; field: StackField; left: number; seed: number } {
  // (a whole plan with nothing left touching is what we're after: if one lane choice paints the plan into a corner, the next
  // seed gets another: `attempts`)
  let best: { plan: Landing[]; field: StackField; left: number; seed: number } | null = null;
  const out = o.into ?? [];
  for (let a = 0; a < (o.attempts ?? 6); a++) {
    out.length = 0;
    const field = makeField();
    const seed = (o.seed ?? 0) + a * 2;
    const left = planOnce(mouth, n, shot, field, seed, o, len, out);
    if (!best || left < best.left) best = { plan: [...out], field, left, seed };
    if (left === 0) break;
  }
  out.length = 0;
  out.push(...best!.plan);
  best!.plan = out;
  return best!;
}
function planOnce(mouth: Mouth, n: number, shot: (i: number) => number, field: StackField, seed: number, o: FanOpts, len: number, out: Landing[]) {
  const tries = o.tries ?? 12;
  const solids = (o.solids ?? []).map(solidBox);
  let left = 0;
  for (let i = 0; i < n; i++) {
    const ts = shot(i);
    let best: Landing | null = null;
    let bestSpot: FanSpot | null = null;
    let bestScore = Infinity;
    for (let c = 0; c < tries; c++) {
      // spots spread evenly over the part of the desk they land on, each next one far from the last (a Halton sequence)
      const k = i + seed + c * 17;
      const area = o.boundsFor?.(i) ?? o.bounds;
      const sx = area.x[0] + (area.x[1] - area.x[0]) * vdc(k, 2);
      const sz = area.z[0] + (area.z[1] - area.z[0]) * vdc(k, 3);
      // (their words toward the room, not along their flight: upside down they read as noise)
      const spot = clearOf({ x: sx, z: sz, yaw: (hash(k * 3.91) - 0.5) * 2 * o.wander }, o.w, o.h, o.props, { bounds: area });
      const rest = field.place(spot.x, spot.z, spot.yaw, o.w, o.h, { dry: true });
      const veer = VEER[(c + 2 * i) % VEER.length] * (i % 2 ? 1 : -1);
      const l: Landing = { i, ts, slide: len / o.speed, dur: flightDur(rest.pos.y, o.jet, jetPath(o.jet, mouth, len).L, o.speed), speed: o.speed, fan: o.fan, away: o.away, brake: o.brake, jet: o.jet, unroll: o.unroll, veer, spin: (hash(k * 4.9) - 0.5) * 0.5, rest };
      // (it must also be clear of the jet when the next ones come up it: they have no other way)
      const ghosts: Landing[] = [];
      for (let g = 1; g <= 4 && i + g < n; g++) ghosts.push({ ...l, i: i + g, ts: shot(i + g), dur: jetPath(o.jet, mouth, len).L / o.speed });
      const score = crossings(l, [...ghosts, ...out], solids, mouth, len, o.w, o.h, bestScore, o.gap ?? 0.004) + (o.avoid ? 3 * o.avoid(l) : 0);
      if (score < bestScore) {
        best = l;
        bestSpot = spot;
        bestScore = score;
        if (score === 0) break;
      }
    }
    best!.rest = field.place(bestSpot!.x, bestSpot!.z, bestSpot!.yaw, o.w, o.h);
    out.push(best!);
    left += bestScore;
  }
  return left;
}
/** a letter's flight, from leaving the bore to lying still at height y */
function flightDur(y: number, j: Jet, L: number, speed: number) {
  return L / speed + Math.max(0, j.apex - j.dip - (y - j.soft)) / j.fall;
}

const solidBox = (b: { min: readonly number[]; max: readonly number[] }): LetterBox => ({
  c: new THREE.Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2),
  a: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)],
  h: [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2],
});
/** the planned flights' boxes, by step of the planner's clock, so each is worked out once */
const STEP = 1 / 120;
const boxCache = new WeakMap<Landing, Map<number, LetterBox>>();
function plannedBox(p: Landing, k: number, mouth: Mouth, len: number, w: number, h: number) {
  let m = boxCache.get(p);
  if (!m) boxCache.set(p, (m = new Map()));
  let b = m.get(k);
  if (!b) m.set(k, (b = letterBox(flightPose(k * STEP, p, mouth, len), w, h)));
  return b;
}
/** how many moments of this flight cross something already planned, closer than `gap` (stops counting at `limit`) */
function crossings(l: Landing, planned: Landing[], solids: LetterBox[], mouth: Mouth, len: number, w: number, h: number, limit: number, gap: number) {
  let n = 0;
  // (what's near it in time: the rest of the list is on the pile by then)
  const end = l.ts + l.dur;
  const pile = planned.filter((p) => p.i < l.i && p.ts + p.dur <= end).map((p) => ({ p, b: letterBox(p.rest, w, h) }));
  const near = planned.filter((p) => p.ts - p.slide < end && p.ts + p.dur > l.ts - l.slide);
  for (let k = Math.floor((l.ts - l.slide) / STEP); k * STEP < end; k++) {
    const t = k * STEP;
    if (t < l.ts - l.slide) continue;
    const me = letterBox(flightPose(t, l, mouth, len), w, h);
    for (const b of solids) if (boxDepth(me, b) > 0 && ++n >= limit) return n;
    for (const p of near) {
      if (t < p.ts - p.slide || t >= p.ts + p.dur) continue;
      if (boxDepth(me, plannedBox(p, k, mouth, len, w, h), gap) > 0 && ++n >= limit) return n;
    }
    for (const q of pile) {
      if (t < q.p.ts + q.p.dur) continue;
      // (coming to rest on the pile is lying on it, not a crossing)
      if (boxDepth(me, q.b, 2e-4) > 0 && ++n >= limit) return n;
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
const _up = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _h = new THREE.Vector3();

/** a roll's attitude: its long side along `axis` (its +x end trailing: the shorter turn to where it lands, words toward the
 *  room), its face as near up as that allows, turned by `spin` */
function rollQuat(axis: THREE.Vector3, spin: number, q: THREE.Quaternion) {
  _x.copy(axis).negate();
  _y.set(0, 1, 0).addScaledVector(_x, -_x.y).normalize().applyAxisAngle(_x, spin);
  _z.crossVectors(_x, _y);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
/** the letter's pose at t; `len`: its long side, which runs along the bore; `sway`: a little life in the air, rad */
export function flightPose(t: number, l: Landing, mouth: Mouth, len: number, o: { sway?: number; scale?: number } = {}): LetterPose {
  const scale = o.scale ?? 1;
  const r = l.rest;
  if (t < l.ts - l.slide) return { pos: r.pos, yaw: r.yaw, show: 0, scale };
  if (t >= l.ts + l.dur) return { ...r, scale, show: 1 };
  const d = _d.copy(mouth.dir).normalize();
  if (t < l.ts) {
    // rolling out of the bore
    const u = (t - l.ts + l.slide) / l.slide;
    return { pos: mouth.pos.clone().addScaledVector(d, len * u * 0.5), quat: rollQuat(d, l.spin, _qa).clone(), curl: 1, out: u, scale, show: 1 };
  }
  // along the jet, tight, end to end behind the last one
  const J = jetPath(l.jet, mouth, len);
  const dist = l.speed * (t - l.ts);
  if (dist < J.L) {
    const pos = new THREE.Vector3();
    jetAt(J, dist, pos, _f);
    return { pos, quat: rollQuat(_f, l.spin, _qa).clone(), curl: 1, scale, show: 1 };
  }
  // past its end: across the desk on a curve to its spot, braking, and down at the fall's speed
  const h = l.jet;
  const tJet = J.L / l.speed;
  const s = t - l.ts - tJet;
  const dur = l.dur - tJet;
  const b = Math.max(l.brake, 1e-3);
  const u = (1 - Math.exp((-b * s) / dur)) / (1 - Math.exp(-b));
  const ax = h.end[0];
  const az = h.end[1];
  _p3.set(r.pos.x, 0, r.pos.z);
  const far = Math.hypot(_p3.x - ax, _p3.z - az);
  // (its first handle's reach gives it `away` m/s off the end, for a spot far enough to allow it)
  const reach = Math.min(1.25 * far, (l.away * dur * (1 - Math.exp(-b))) / (3 * b));
  _h.set(_p3.x - ax, 0, _p3.z - az).normalize().multiplyScalar(l.fan);
  _h.x += J.lean.x * (1 - l.fan);
  _h.z += J.lean.z * (1 - l.fan);
  _h.applyAxisAngle(_up, l.veer);
  const v = 1 - u;
  const a1 = 3 * v * v * u;
  const a2 = 3 * v * u * u + u * u * u;
  const x = ax * (v * v * v) + (ax + _h.x * reach) * a1 + _p3.x * a2;
  const z = az * (v * v * v) + (az + _h.z * reach) * a1 + _p3.z * a2;
  const pos = new THREE.Vector3(x, softLand(fallAt(h, s), r.pos.y, h.soft), z);
  // flat once it has sprung open, with only a little life in the air after that
  const sway = (o.sway ?? 0.03) * (1 - smooth(s / dur));
  _e.set((r.tiltX ?? 0) + sway * Math.sin((s / dur) * 9 + l.i), r.yaw ?? 0, (r.tiltZ ?? 0) + sway * Math.cos((s / dur) * 7 + l.i), 'YXZ');
  _qf.setFromEuler(_e);
  const [ua, ub] = l.unroll;
  rollQuat(J.lean, l.spin, _qa);
  const quat = _qa.clone().slerp(_qf, smooth(s / ub));
  return { pos, quat, curl: 1 - smooth((s - ua) / (ub - ua)), scale, show: 1 };
}

/** the shape a posed letter takes up: half extents along its own axes, and how far its middle sits along its own y (the
 *  curl's arc, as hc-letter's CURL_VERT bends it: half angle a = pi x curl over the sheet's short side) */
export function poseBox(p: LetterPose, w: number, h: number) {
  const c = Math.max(0, Math.min(1, p.curl ?? 0));
  const out = p.out ?? 1;
  const scale = p.scale ?? 1;
  const a = Math.PI * c;
  if (a < 1e-3) return { hx: (w / 2) * out * scale, hy: 0.00015 * scale, hz: (h / 2) * scale, cy: 0 };
  const R = h / (2 * a);
  const sinc = Math.sin(a) / a;
  const top = (1 - sinc) * R;
  const bottom = (Math.cos(a) - sinc) * R;
  return { hx: (w / 2) * out * scale, hy: Math.max(0.00015, (top - bottom) / 2) * scale, hz: (a < Math.PI / 2 ? Math.sin(a) : 1) * R * scale, cy: ((top + bottom) / 2) * scale };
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
  const ay = new THREE.Vector3(0, 1, 0).applyQuaternion(_bq);
  return { c: new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z).addScaledVector(ay, b.cy), a: [new THREE.Vector3(1, 0, 0).applyQuaternion(_bq), ay, new THREE.Vector3(0, 0, 1).applyQuaternion(_bq)], h: [b.hx, b.hy, b.hz] };
}
const _ax = new THREE.Vector3();
const _t = new THREE.Vector3();
/** how deep two boxes cross (m; 0: apart), by separating axes; `gap`: how far apart they must stay to count as apart */
export function boxDepth(A: LetterBox, B: LetterBox, gap = 0) {
  _t.copy(B.c).sub(A.c);
  const reach = A.h[0] + A.h[1] + A.h[2] + B.h[0] + B.h[1] + B.h[2] + gap;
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
    const o = ra + rb + gap - Math.abs(_t.dot(_ax));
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
