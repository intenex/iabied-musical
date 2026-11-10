import * as THREE from 'three';

/**
 * The road and the walk (No. 12, sweep 8): pure functions, no materials. wd-folk.ts builds the figures that wear these
 * poses; wd-view.ts prints the road from the same points, so the feet land on what is printed.
 *
 * THE ROAD: `ROAD_NEAR` runs from behind the viewer up to the junction; `ROAD_MAIN` runs from far off the left of the
 * frame along a causeway through the fields, turns onto the road at the junction, and goes on to the factory door and
 * inside it. The androids walk ROAD_MAIN to the door on their right-hand side; the people walk it the other way, on
 * their right-hand side, so the two files pass each other and never meet (`LANE`).
 *
 * THE WALK: a figure is a position along a lane, `s`, and nothing else. `walkPose` turns `s` into every bone:
 *  - the feet: each footfall has a fixed place on the ground, worked out from which step it is, so a planted foot cannot
 *    slide and the stride always matches the ground speed; heel strike, flat, heel rise over the ball, toe off, swing;
 *  - the knees by two-bone IK from the hips to the ankles;
 *  - the hips: they rise over the standing leg, shift towards it, drop on the swinging side and turn with the leading leg;
 *  - the shoulders turn against the hips, the arms swing against the legs with the elbow following a little late, the
 *    head stays level with a slight bob.
 * Tweak a person with a `Gait`; `folk-check.mts` measures foot slide, reach, ground contact and spacing over the film.
 */

// ───────────────────────────────────────────────────────────── the road

/** the door in the first hall: its centre x, the wall's z, its width and height */
export const DOOR = { x: 6.95, z: -74, w: 1.8, h: 1.95, depth: 2.5 };

/** the road printed from behind the viewer to the junction with the causeway */
export const ROAD_NEAR: [number, number][] = [[1.6, 18], [2.1, 6], [2.9, -8], [3.8, -20], [4.65, -30]];
/** the causeway and the road to the door, far off the left of the frame → the factory floor (control points of a spline).
 *  Near the works the road swings out to the right and comes back across the forecourt, so the walkers reach the door walking
 *  across the long lens of the window shot (v1-window), one by one, instead of stacked straight down it. Sweep 8: past the junction it swings
 *  out early, so the file spreads across the locked view instead of bunching along the line of sight; the first point's x keeps the road's
 *  whole length as it was, so who is at the door when doesn't change (keep it so: a walker's place is measured along this road). */
export const ROAD_MAIN: [number, number][] = [
  [-81.36, -21.5], [-50, -23], [-24, -24.6], [-9, -25.6], [-2, -26.3], [2.2, -27.6], [4.3, -30.4], [6.6, -34.5],
  [9.4, -39.5], [11.4, -45], [12.4, -50.5], [12.6, -56], [12.2, -61.5], [11.9, -66.5], [9.6, -70.2], [7.6, -72.4], [DOOR.x, DOOR.z], [DOOR.x, DOOR.z - DOOR.depth + 0.1],
];
/** the printed widths: the road, and the causeway (the road narrows into it over `narrow` world units past the junction) */
export const ROAD_W = { main: 1.6, causeway: 1.3 };
/** how far off the centre line each direction walks: the androids on their right, the people on theirs */
export const LANE = { android: 0.34 };
/** the forecourt in front of the first halls: its centre, half sizes (x, z) */
export const FORECOURT = { x: 12.6, z: -69.0, hx: 11.2, hz: 5.0 };

/** a path through the road's control points, measured by arc length: `at(s)` is the point s along it, `tan(s)` the heading */
export class Lane {
  readonly length: number;
  private xs: Float64Array;
  private zs: Float64Array;
  private step: number;
  constructor(ctrl: [number, number][], readonly offset = 0, reverse = false) {
    const pts = (reverse ? [...ctrl].reverse() : ctrl).map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const dense = curve.getPoints(pts.length * 60);
    // a resample at even arc length, then the offset to the walker's side of the centre line
    const cum = [0];
    for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
    const total = cum[cum.length - 1];
    const n = Math.ceil(total / 0.05) + 1;
    this.step = total / (n - 1);
    this.xs = new Float64Array(n);
    this.zs = new Float64Array(n);
    let j = 1;
    const cx = new Float64Array(n);
    const cz = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const s = i * this.step;
      while (j < cum.length - 1 && cum[j] < s) j++;
      const u = (s - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
      cx[i] = dense[j - 1].x + (dense[j].x - dense[j - 1].x) * u;
      cz[i] = dense[j - 1].z + (dense[j].z - dense[j - 1].z) * u;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 6);
      const b = Math.min(n - 1, i + 6);
      const tx = cx[b] - cx[a];
      const tz = cz[b] - cz[a];
      const l = Math.hypot(tx, tz) || 1;
      // the walker's right of travel
      const rx = -tz / l;
      const rz = tx / l;
      this.xs[i] = cx[i] + rx * offset;
      this.zs[i] = cz[i] + rz * offset;
    }
    this.length = total;
  }
  /** x, z at arc length s (extrapolated straight past the ends) */
  at(s: number, out = new THREE.Vector3()) {
    const n = this.xs.length;
    const f = Math.min(n - 1.0001, Math.max(0, s / this.step));
    const i = Math.floor(f);
    const u = f - i;
    out.set(this.xs[i] + (this.xs[i + 1] - this.xs[i]) * u, 0, this.zs[i] + (this.zs[i + 1] - this.zs[i]) * u);
    if (s < 0 || s > this.length) {
      const t = this.tan(s < 0 ? 0 : this.length);
      const d = s < 0 ? s : s - this.length;
      out.x += t.x * d;
      out.z += t.z * d;
    }
    return out;
  }
  /** the unit heading at arc length s */
  tan(s: number, out = new THREE.Vector3()) {
    const h = 0.5;
    const a = this.at(Math.max(0, Math.min(this.length, s - h)));
    const b = this.at(Math.max(0, Math.min(this.length, s + h)));
    return out.subVectors(b, a).normalize();
  }
}

// ───────────────────────────────────────────────────────────── a body and its walk

/** a body's measures (world units) */
export interface Build {
  /** ankle height, the heel behind the ankle, the ball ahead of it, the toes past the ball */
  ankle: number;
  heel: number;
  ball: number;
  toe: number;
  thigh: number;
  shin: number;
  /** half the distance between the hip joints; the hip joints below the pelvis's centre */
  hipW: number;
  hipDrop: number;
  /** the pelvis's centre to the chest's root; the chest's root to the neck's root */
  spine: number;
  chest: number;
  /** the shoulder joints: half width, height below the neck's root */
  shoulderW: number;
  shoulderDrop: number;
  upperArm: number;
  foreArm: number;
  neck: number;
  /** the feet's distance from the lane's line */
  footX: number;
}

/** how a body walks (angles in radians) */
export interface Gait {
  /** a full cycle's length on the ground (two steps) */
  stride: number;
  /** the share of a cycle a foot stays planted */
  duty: number;
  /** extra duty of the right foot (a limp: a shorter or longer stance on one side) */
  dutyR?: number;
  /** the hips' rise and fall over a step */
  bob: number;
  /** the hips' shift over the standing foot */
  sway: number;
  pelvisYaw: number;
  pelvisRoll: number;
  /** the shoulders' turn against the hips, and their tilt against the hips' tilt */
  chestYaw: number;
  chestRoll: number;
  /** the whole body's lean into the walk, and the upper back's extra forward curve */
  lean: number;
  stoop: number;
  /** the head's pitch from level, and how much of the shoulders' turn it follows */
  headPitch: number;
  headYaw: number;
  /** the foot's angle at heel strike and at toe off */
  heelStrike: number;
  toeOff: number;
  /** how high the swinging foot clears the ground */
  clearance: number;
  /** the arms: swing about `armFwd`, the elbow bent `elbow` + `elbowSwing` on the forward swing, swing lag in cycles,
   *  how far they hang out from the body */
  armSwing: number;
  armFwd: number;
  elbow: number;
  elbowSwing: number;
  armLag: number;
  armOut: number;
  /** the left and right arm's job: 'swing' (default) or a held pose */
  armL?: ArmHold;
  armR?: ArmHold;
}

/**
 * A held arm: the upper arm's angle forward `fwd`, out `out`, the elbow's bend `elbow`, how much of the normal swing it keeps
 * `keep`, the wrist's turn `wrist` (carrying a tin, holding a strap, a hand in a pocket).
 */
export interface ArmHold {
  fwd: number;
  out: number;
  elbow: number;
  keep: number;
  wrist?: number;
  twist?: number;
}

export type BoneName = 'pelvis' | 'chest' | 'head' | 'thighL' | 'thighR' | 'shinL' | 'shinR' | 'footL' | 'footR' | 'toeL' | 'toeR' | 'armL' | 'armR' | 'foreL' | 'foreR' | 'handL' | 'handR' | 'hem' | 'tail';
export const BONES: BoneName[] = ['pelvis', 'chest', 'head', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'hem', 'tail'];

/** a walker's pose at one instant: a world matrix for each bone, and the joints (for the shadow and the checks) */
export interface Pose {
  m: Record<BoneName, THREE.Matrix4>;
  hipL: THREE.Vector3;
  hipR: THREE.Vector3;
  kneeL: THREE.Vector3;
  kneeR: THREE.Vector3;
  ankleL: THREE.Vector3;
  ankleR: THREE.Vector3;
  heelL: THREE.Vector3;
  heelR: THREE.Vector3;
  toeL: THREE.Vector3;
  toeR: THREE.Vector3;
  pelvis: THREE.Vector3;
  neck: THREE.Vector3;
  head: THREE.Vector3;
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  elbowL: THREE.Vector3;
  elbowR: THREE.Vector3;
  wristL: THREE.Vector3;
  wristR: THREE.Vector3;
  /** how far past full reach each leg was asked to stretch (0 when the feet are honest) */
  overreach: number;
  /** the phase of the left and right foot: 0..duty planted */
  planted: [boolean, boolean];
}

export function newPose(): Pose {
  const m = {} as Record<BoneName, THREE.Matrix4>;
  for (const b of BONES) m[b] = new THREE.Matrix4();
  const v = () => new THREE.Vector3();
  return { m, hipL: v(), hipR: v(), kneeL: v(), kneeR: v(), ankleL: v(), ankleR: v(), heelL: v(), heelR: v(), toeL: v(), toeR: v(), pelvis: v(), neck: v(), head: v(), shoulderL: v(), shoulderR: v(), elbowL: v(), elbowR: v(), wristL: v(), wristR: v(), overreach: 0, planted: [false, false] };
}

const ss = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** the swing's progress: no velocity at either end, so it leaves and meets a planted foot cleanly (sweep 9: part cubic, so the
 *  foot leaves the ground with intent instead of lingering by it for a fifth of the swing: that read as a shuffle) */
const swingEase = (u: number) => 0.5 * u * u * u * (u * (u * 6 - 15) + 10) + 0.5 * u * u * (3 - 2 * u);

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

/** the share of the cycle the heel takes to come flat, and when the heel starts to rise */
const FLAT_AT = 0.11;
const HEEL_RISE_AT = 0.31;

/** the leg's share of its full length at its longest in the step (a straight leg never quite locks) */
const REACH = 0.99;

/** the forward lead of the heel at strike, centred so the foot is under the hips at mid stance */
export function heelLead(b: Build, g: Gait, duty = g.duty) {
  return (g.stride * duty) / 2 - (b.heel + b.ball) / 2;
}

const STRAIGHT = new Lane([[0, -1000], [0, 0], [0, 1000]], 0);
const HIPS = new WeakMap<Gait, number>();
/**
 * The hips' resting height: as high as this walk lets them be with neither leg ever past `REACH` of its length. Found by
 * walking one cycle on a straight road with the hips at height 0, so the knees only bend as much as the walk asks, and the
 * feet (fixed on the ground) never need to be pulled off their marks.
 */
export function hipRest(b: Build, g: Gait) {
  const had = HIPS.get(g);
  if (had !== undefined) return had;
  const L = (b.thigh + b.shin) * REACH;
  let best = Infinity;
  const base = 400;
  for (let i = 0; i < 240; i++) {
    const phi = i / 240;
    const s = base + phi * g.stride;
    const w = TAU * phi;
    footAt(STRAIGHT, b, g, 0, phi + Math.round(base / g.stride), 0, footL);
    footAt(STRAIGHT, b, g, 1, phi + Math.round(base / g.stride), 0, footR);
    const sr = (Math.round(base / g.stride) + phi) * g.stride;
    const bob = -g.bob * Math.cos(2 * w);
    void s;
    for (const [st, side] of [[footL, 1], [footR, -1]] as [FootState, number][]) {
      const dz = st.ankle.z + 1000 - sr;
      const dx = st.ankle.x - side * b.hipW;
      const h = dz * dz + dx * dx;
      if (h < L * L) best = Math.min(best, st.ankle.y + Math.sqrt(L * L - h) - bob);
    }
  }
  const rest = best + b.hipDrop;
  HIPS.set(g, rest);
  return rest;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();

/** a bone's matrix from its origin and axes (y = from the next joint back to this one; z = its front) */
function setBone(m: THREE.Matrix4, o: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) {
  m.makeBasis(x, y, z);
  m.setPosition(o);
}

/** a bone along `from` → `to`, its front as near `front` as it can be */
function setLimb(m: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3) {
  _y.subVectors(from, to).normalize();
  _z.copy(front).addScaledVector(_y, -front.dot(_y)).normalize();
  _x.crossVectors(_y, _z).normalize();
  setBone(m, from, _x, _y, _z);
}

interface FootState {
  ankle: THREE.Vector3;
  heel: THREE.Vector3;
  toeTip: THREE.Vector3;
  ballPt: THREE.Vector3;
  /** the foot's forward axis and up axis (world) */
  f: THREE.Vector3;
  u: THREE.Vector3;
  /** the toes' own pitch from level */
  toePitch: number;
  planted: boolean;
}

/** where a planted foot's heel sits for footfall `k` of this side, and the heading it points along */
function plantHeel(lane: Lane, b: Build, g: Gait, side: number, k: number, phase0: number, duty: number, heel: THREE.Vector3, tan: THREE.Vector3) {
  const off = side ? 0.5 : 0;
  const sk = (k - off - phase0) * g.stride + heelLead(b, g, duty);
  lane.at(sk, heel);
  lane.tan(sk, tan);
  // left of travel: up x forward
  _n.crossVectors(UP, tan).normalize();
  heel.addScaledVector(_n, side ? -b.footX : b.footX);
}

function footAt(lane: Lane, b: Build, g: Gait, side: number, phi: number, phase0: number, st: FootState) {
  const duty = side ? g.duty + (g.dutyR ?? 0) : g.duty;
  const off = side ? 0.5 : 0;
  const ph = phi + off;
  const k = Math.floor(ph);
  const p = ph - k;
  const heel0 = new THREE.Vector3();
  const tan0 = new THREE.Vector3();
  plantHeel(lane, b, g, side, k, phase0, duty, heel0, tan0);
  const footLen = b.heel + b.ball;
  const place = (heelG: THREE.Vector3, tanG: THREE.Vector3, th: number, pivot: 'heel' | 'ball', outA: THREE.Vector3, outF: THREE.Vector3, outU: THREE.Vector3) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    outF.copy(tanG).multiplyScalar(c).addScaledVector(UP, s);
    outU.copy(UP).multiplyScalar(c).addScaledVector(tanG, -s);
    if (pivot === 'heel') {
      outA.copy(heelG).addScaledVector(outU, b.ankle).addScaledVector(outF, b.heel);
    } else {
      outA.copy(heelG).addScaledVector(tanG, footLen).addScaledVector(outU, b.ankle).addScaledVector(outF, -b.ball);
    }
  };
  if (p < duty) {
    // planted
    let th = 0;
    let pivot: 'heel' | 'ball' = 'heel';
    if (p < FLAT_AT) th = g.heelStrike * (1 - ss(0, FLAT_AT, p));
    else if (p > HEEL_RISE_AT) {
      th = -g.toeOff * ss(HEEL_RISE_AT, duty, p) ** 1.15;
      pivot = 'ball';
    }
    place(heel0, tan0, th, pivot, st.ankle, st.f, st.u);
    st.toePitch = th < 0 ? 0 : th;
    st.planted = true;
  } else {
    // swinging: from where the last stance left the foot to the next heel strike, on an arc
    const q = (p - duty) / (1 - duty);
    const heel1 = new THREE.Vector3();
    const tan1 = new THREE.Vector3();
    plantHeel(lane, b, g, side, k + 1, phase0, duty, heel1, tan1);
    const a0 = new THREE.Vector3();
    const f0 = new THREE.Vector3();
    const u0 = new THREE.Vector3();
    place(heel0, tan0, -g.toeOff, 'ball', a0, f0, u0);
    const a1 = new THREE.Vector3();
    const f1 = new THREE.Vector3();
    const u1 = new THREE.Vector3();
    place(heel1, tan1, g.heelStrike, 'heel', a1, f1, u1);
    const e = swingEase(q);
    st.ankle.copy(a0).lerp(a1, e);
    // the arc: the foot lifts as it passes under the body, a little behind the middle (the knee leads)
    const lift = Math.sin(Math.PI * Math.pow(q, 0.8));
    st.ankle.y += g.clearance * lift * lift;
    const tanM = _t.copy(tan0).lerp(tan1, e).normalize();
    // the foot's pitch: from toe off, relaxes level as it swings through, the toes come up before the heel lands
    const th = -g.toeOff * (1 - ss(0, 0.42, q)) * (1 - q * 0.5) + g.heelStrike * ss(0.42, 0.98, q);
    const c = Math.cos(th);
    const s = Math.sin(th);
    st.f.copy(tanM).multiplyScalar(c).addScaledVector(UP, s);
    st.u.copy(UP).multiplyScalar(c).addScaledVector(tanM, -s);
    // the toes come off the ground flat, then follow the foot
    st.toePitch = th * ss(0, 0.3, q);
    st.planted = false;
  }
  st.heel.copy(st.ankle).addScaledVector(st.u, -b.ankle).addScaledVector(st.f, -b.heel);
  st.ballPt.copy(st.ankle).addScaledVector(st.u, -b.ankle).addScaledVector(st.f, b.ball);
  // the toe's tip: forward from the ball along the toes' own pitch
  const c = Math.cos(st.toePitch);
  const s = Math.sin(st.toePitch);
  const tanF = _t.copy(st.f).setY(0).normalize();
  st.toeTip.copy(st.ballPt).addScaledVector(tanF, b.toe * c).addScaledVector(UP, b.toe * s);
}

const footL: FootState = { ankle: new THREE.Vector3(), heel: new THREE.Vector3(), toeTip: new THREE.Vector3(), ballPt: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3(), toePitch: 0, planted: true };
const footR: FootState = { ankle: new THREE.Vector3(), heel: new THREE.Vector3(), toeTip: new THREE.Vector3(), ballPt: new THREE.Vector3(), f: new THREE.Vector3(), u: new THREE.Vector3(), toePitch: 0, planted: true };

function legIK(hip: THREE.Vector3, ankle: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, knee: THREE.Vector3): number {
  _a.subVectors(ankle, hip);
  const d0 = _a.length();
  const dMax = (a + b) * 0.9995;
  const d = Math.min(d0, dMax);
  const over = Math.max(0, d0 - dMax);
  _a.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - along * along));
  _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
  knee.copy(hip).addScaledVector(_a, along).addScaledVector(_b, h);
  return over;
}

/** a rotation from a heading's frame: x left, y up, z forward */
function frameQuat(tan: THREE.Vector3, out: THREE.Quaternion) {
  _x.crossVectors(UP, tan).normalize();
  _z.copy(tan);
  _m.makeBasis(_x, UP, _z);
  out.setFromRotationMatrix(_m);
  return out;
}

const _qF = new THREE.Quaternion();
const _qP = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _qH = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/**
 * The whole pose of a walker `s` along `lane`. phase0 is the walker's place in its cycle (the footfalls are fixed on the
 * ground by it), so everything depends only on s: the same s gives the same pose, on every frame, in every section.
 * lookYaw turns the head from straight ahead (a glance at someone passing).
 */
export function walkPose(lane: Lane, b: Build, g: Gait, s: number, phase0: number, out: Pose, lookYaw = 0) {
  const phi = s / g.stride + phase0;
  const tan = lane.tan(s);
  const left = new THREE.Vector3().crossVectors(UP, tan).normalize();
  frameQuat(tan, _qF);
  const w = TAU * phi;
  const hipY = hipRest(b, g);

  // ── the feet, fixed on the ground
  footAt(lane, b, g, 0, phi, phase0, footL);
  footAt(lane, b, g, 1, phi, phase0, footR);
  out.planted[0] = footL.planted;
  out.planted[1] = footR.planted;

  // ── the hips: lowest as the weight passes between the feet (double support), highest over the standing leg
  const bob = -g.bob * Math.cos(2 * w);
  const shift = g.sway * Math.sin(w - 0.25);
  lane.at(s, out.pelvis);
  out.pelvis.y = hipY + bob;
  out.pelvis.addScaledVector(left, shift);
  const yawP = -g.pelvisYaw * Math.cos(w);
  const rollP = g.pelvisRoll * Math.sin(w - 0.15);
  _e.set(g.lean, yawP, rollP, 'YZX');
  _qP.copy(_qF).multiply(_q.setFromEuler(_e));
  _x.set(1, 0, 0).applyQuaternion(_qP);
  _y.set(0, 1, 0).applyQuaternion(_qP);
  _z.set(0, 0, 1).applyQuaternion(_qP);
  setBone(out.m.pelvis, out.pelvis, _x, _y, _z);
  const px = _x.clone();
  const py = _y.clone();
  const pz = _z.clone();
  out.hipL.copy(out.pelvis).addScaledVector(px, b.hipW).addScaledVector(py, -b.hipDrop);
  out.hipR.copy(out.pelvis).addScaledVector(px, -b.hipW).addScaledVector(py, -b.hipDrop);

  // ── the legs
  const pole = new THREE.Vector3().copy(tan).multiplyScalar(1).addScaledVector(left, 0.02);
  let over = 0;
  out.ankleL.copy(footL.ankle);
  out.ankleR.copy(footR.ankle);
  over = Math.max(over, legIK(out.hipL, out.ankleL, b.thigh, b.shin, pole, out.kneeL));
  over = Math.max(over, legIK(out.hipR, out.ankleR, b.thigh, b.shin, pole, out.kneeR));
  out.overreach = over;
  setLimb(out.m.thighL, out.hipL, out.kneeL, tan);
  setLimb(out.m.thighR, out.hipR, out.kneeR, tan);
  setLimb(out.m.shinL, out.kneeL, out.ankleL, tan);
  setLimb(out.m.shinR, out.kneeR, out.ankleR, tan);
  const setFoot = (m: THREE.Matrix4, mt: THREE.Matrix4, st: FootState) => {
    _x.crossVectors(st.u, st.f).normalize();
    setBone(m, st.ankle, _x, st.u, st.f);
    // the toes hinge at the ball
    const c = Math.cos(st.toePitch);
    const sn = Math.sin(st.toePitch);
    const flat = _t.copy(st.f).setY(0).normalize();
    _z.copy(flat).multiplyScalar(c).addScaledVector(UP, sn);
    _y.copy(UP).multiplyScalar(c).addScaledVector(flat, -sn);
    _x.crossVectors(_y, _z).normalize();
    setBone(mt, st.ballPt, _x, _y, _z);
  };
  setFoot(out.m.footL, out.m.toeL, footL);
  setFoot(out.m.footR, out.m.toeR, footR);
  out.heelL.copy(footL.heel);
  out.heelR.copy(footR.heel);
  out.toeL.copy(footL.toeTip);
  out.toeR.copy(footR.toeTip);

  // ── the chest: leans with the body, turns against the hips, tilts against the hips' tilt
  const chestRoot = _pos.copy(out.pelvis).addScaledVector(py, b.spine);
  const yawC = g.chestYaw * Math.cos(w);
  const rollC = -g.chestRoll * Math.sin(w - 0.15);
  _e.set(g.lean + g.stoop, yawC, rollC, 'YZX');
  _qC.copy(_qF).multiply(_q.setFromEuler(_e));
  _x.set(1, 0, 0).applyQuaternion(_qC);
  _y.set(0, 1, 0).applyQuaternion(_qC);
  _z.set(0, 0, 1).applyQuaternion(_qC);
  setBone(out.m.chest, chestRoot, _x, _y, _z);
  const cx = _x.clone();
  const cy = _y.clone();
  const cz = _z.clone();
  out.neck.copy(chestRoot).addScaledVector(cy, b.chest);

  // ── the head: nearly level, looks where it is going, a slight nod with the step
  const yawH = yawC * g.headYaw + lookYaw;
  const nod = -0.012 * Math.cos(2 * w - 0.5);
  _e.set(g.headPitch + nod, yawH, 0, 'YXZ');
  _qH.copy(_qF).multiply(_q.setFromEuler(_e));
  _x.set(1, 0, 0).applyQuaternion(_qH);
  _y.set(0, 1, 0).applyQuaternion(_qH);
  _z.set(0, 0, 1).applyQuaternion(_qH);
  // the neck runs from the neck's root towards the head's root, a little forward of the chest's own axis
  out.head.copy(out.neck).addScaledVector(cy, b.neck).addScaledVector(tan, b.neck * 0.22);
  setBone(out.m.head, out.head, _x, _y, _z);

  // ── a coat or a skirt: rides the hips, opens with the stride
  {
    const stride = Math.abs(out.kneeL.clone().sub(out.kneeR).dot(tan));
    _x.copy(px);
    _y.copy(UP).lerp(py, 0.4).normalize();
    _z.copy(pz);
    setBone(out.m.hem, out.pelvis, _x, _y, _z.multiplyScalar(1 + stride * 1.1));
    // something that hangs from the head (a ponytail) lags the bob
    const swing = 0.14 * Math.sin(w * 2 - 1.4);
    const sideSwing = 0.1 * Math.sin(w - 0.9);
    _e.set(0.18 + swing, 0, sideSwing, 'XYZ');
    _q2.copy(_qH).multiply(_q.setFromEuler(_e));
    _x.set(1, 0, 0).applyQuaternion(_q2);
    _y.set(0, 1, 0).applyQuaternion(_q2);
    _z.set(0, 0, 1).applyQuaternion(_q2);
    setBone(out.m.tail, out.head, _x, _y, _z);
  }

  // ── the arms: against the legs, the elbow late
  const arm = (side: number, shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3, mU: THREE.Matrix4, mF: THREE.Matrix4, mH: THREE.Matrix4, hold?: ArmHold) => {
    const sgn = side ? -1 : 1;
    shoulder.copy(out.neck).addScaledVector(cy, -b.shoulderDrop).addScaledVector(cx, sgn * b.shoulderW);
    // the left arm comes forward as the right leg does (the right heel strikes at phi = 0.5)
    const phaseA = side ? phi - g.armLag : phi - 0.5 - g.armLag;
    const swing = Math.cos(TAU * phaseA);
    const swingLate = Math.cos(TAU * (phaseA - 0.05));
    const keep = hold ? hold.keep : 1;
    const fwd = (hold ? hold.fwd : g.armFwd) + g.armSwing * keep * swing;
    const outA = hold ? hold.out : g.armOut;
    const bend = (hold ? hold.elbow : g.elbow) + g.elbowSwing * keep * (0.5 + 0.5 * swingLate);
    // in the chest's frame: down, swung forward about the shoulder's axis, out to the side
    const dirU = _a.set(sgn * Math.sin(outA), -Math.cos(outA) * Math.cos(fwd), Math.cos(outA) * Math.sin(fwd));
    dirU.applyQuaternion(_qC);
    elbow.copy(shoulder).addScaledVector(dirU, b.upperArm);
    const ang = fwd + bend;
    const dirF = _b.set(sgn * Math.sin(outA * 0.6), -Math.cos(ang), Math.sin(ang));
    dirF.applyQuaternion(_qC);
    wrist.copy(elbow).addScaledVector(dirF, b.foreArm);
    // the fronts: the inner elbow faces forward and in
    const front = _c.set(-sgn * 0.25, 0, 1).applyQuaternion(_qC);
    setLimb(mU, shoulder, elbow, front);
    setLimb(mF, elbow, wrist, front);
    // the hand hangs on from the wrist, turned in, its palm to the thigh
    const handDir = _d.copy(dirF).lerp(_a.set(0, -1, 0), 0.25).normalize();
    const handTo = _c.copy(wrist).add(handDir);
    const hf = new THREE.Vector3(-sgn, 0, 0.45).applyQuaternion(_qC);
    if (hold?.wrist) hf.applyAxisAngle(handDir, hold.wrist * sgn);
    setLimb(mH, wrist, handTo, hf);
  };
  arm(0, out.shoulderL, out.elbowL, out.wristL, out.m.armL, out.m.foreL, out.m.handL, g.armL);
  arm(1, out.shoulderR, out.elbowR, out.wristR, out.m.armR, out.m.foreR, out.m.handR, g.armR);
  void _one;
}

/**
 * The android's and a person's ground speed follow from their stride and cadence; the androids step on the song's beat
 * (sixty-eight a minute), which `androidS` keeps exact: the column's every left foot lands on the same beat.
 */
export const SONG = { bpm: 68, beat0: 2.0 };
export const beatLen = () => 60 / SONG.bpm;
