import * as THREE from 'three';

/**
 * THE PROCESSION (final A): every letter of the film rises off the desk and files round the open MACHINE door in lanes,
 * arch inside arch (sweep 8, the user's note: "all the letters that flow out ... all overlap too and collide"; it was
 * 110 letters on random orbits). Each lane is a path up one side of the door, over it and down the other. Every letter on
 * a lane stands one `gap` behind the one ahead, and they all share the lane's one head position, so they can't touch
 * whatever the speed; the lanes are further apart than a letter is wide or tall. A pure function of t, no DOM: the
 * overlap check (`tools` free: run `final-stream-check.mts` from the record's RESUME HERE) imports this file directly.
 *
 * The lanes open from the outside in: the outermost two rise under the swell, before the first word (the stage shot),
 * then one per sung word, the innermost closing round the door as "favorite" lands. Each lane comes up fast and slows to
 * a creep, so by "things!" every letter is standing still enough to read. Odd lanes run the other way.
 */

/** the lanes: `n` of them, the innermost arch's half width and rise (m), each next arch `da` wider and `db` higher,
 *  `spring` the height (m) where the straight sides meet the arch, `foot` where a lane starts (below both frames),
 *  `z` the innermost lane's depth (clear of the swung-in leaf's free end, z -1.05), `dz` each next lane nearer the camera */
export const STREAM = {
  n: 7,
  a0: 0.5,
  b0: 0.72,
  da: 0.17,
  db: 0.14,
  spring: 0.55,
  foot: -0.6,
  z: -0.95,
  dz: 0.05,
  /** a letter's size (x a real envelope) and the distance (m) from one letter to the next along a lane */
  scale: 0.7,
  gap: 0.21,
  /** the lane's creep at the end (m/s), and how long its slowing takes as a share of its time on screen */
  creep: 0.14,
  ease: 0.5,
  /** how far a letter turns with the lane (a share of the lane's direction: 1 = nose to tail along it, like a ribbon, its
   *  words upright over the crown), and the ripple that runs along a lane (rad; wave number per m; rad/s), which catches
   *  the light */
  lean: 1,
  ripple: { pitch: 0.12, yaw: 0.09, k: 2.6, w: 1.9 },
  /** the letters' curl (LetterPile `curl`): a sheet of paper isn't flat */
  curl: 0.05,
  /** the light: `dark` (a share of full) at `low` and below, full from `high`: they rise
   *  out of the dark, so the read-along stays clear over them */
  shade: { low: 0.0, high: 0.75, dark: 0.3, cool: [0.8, 0.88, 1.08], warm: [1.08, 0.98, 0.84], fill: 0.5 },
};

/** the door's middle as the camera sees it at the lanes' depth, per aspect (the camera stands a little to its right) */
export const STREAM_CX = { l: 0.5286, p: 0.464 };

export const STREAM_W = 0.235 * STREAM.scale;
export const STREAM_H = 0.16 * STREAM.scale;

export interface LaneSample {
  x: number;
  y: number;
  /** direction of travel */
  tx: number;
  ty: number;
}

/** one lane's path, as a table a centimetre apart (from its foot, along its direction) */
export class Lane {
  readonly length: number;
  private pts: Float32Array;
  readonly a: number;
  readonly b: number;
  readonly z: number;
  /** +1 up the left side, over, down the right; -1 the other way */
  readonly dir: 1 | -1;
  readonly count: number;
  /** the lane's first letter's index among all letters */
  first = 0;
  constructor(readonly k: number) {
    this.a = STREAM.a0 + STREAM.da * k;
    this.b = STREAM.b0 + STREAM.db * k;
    this.z = STREAM.z + STREAM.dz * k;
    this.dir = k % 2 ? -1 : 1;
    // the path relative to the door's middle, densely sampled, then resampled by arc length
    const raw: [number, number][] = [];
    const rise = STREAM.spring - STREAM.foot;
    for (let i = 0; i <= 200; i++) raw.push([-this.a, STREAM.foot + (rise * i) / 200]);
    for (let i = 1; i <= 2000; i++) {
      const u = Math.PI - (Math.PI * i) / 2000;
      raw.push([this.a * Math.cos(u), STREAM.spring + this.b * Math.sin(u)]);
    }
    for (let i = 1; i <= 200; i++) raw.push([this.a, STREAM.spring - (rise * i) / 200]);
    const step = 0.01;
    const out: number[] = [];
    let run = 0;
    let want = 0;
    for (let i = 1; i < raw.length; i++) {
      const [x0, y0] = raw[i - 1];
      const [x1, y1] = raw[i];
      const d = Math.hypot(x1 - x0, y1 - y0);
      while (want <= run + d) {
        const f = d > 0 ? (want - run) / d : 0;
        out.push(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
        want += step;
      }
      run += d;
    }
    this.length = run;
    this.pts = Float32Array.from(out);
    this.count = Math.floor(this.length / STREAM.gap);
  }
  /** the point s metres along the lane (from its foot, in its direction), relative to the door's middle */
  at(s: number, out: LaneSample): LaneSample {
    const n = this.pts.length / 2 - 1;
    const f = Math.max(0, Math.min(n - 1e-3, s / 0.01));
    const i = Math.floor(f);
    const r = f - i;
    const x0 = this.pts[i * 2], y0 = this.pts[i * 2 + 1], x1 = this.pts[i * 2 + 2], y1 = this.pts[i * 2 + 3];
    const d = Math.max(1e-6, Math.hypot(x1 - x0, y1 - y0));
    out.x = (x0 + (x1 - x0) * r) * this.dir;
    out.y = y0 + (y1 - y0) * r;
    out.tx = ((x1 - x0) / d) * this.dir;
    out.ty = (y1 - y0) / d;
    return out;
  }
}

export function buildLanes(): Lane[] {
  const lanes: Lane[] = [];
  let first = 0;
  for (let k = 0; k < STREAM.n; k++) {
    const l = new Lane(k);
    l.first = first;
    first += l.count;
    lanes.push(l);
  }
  return lanes;
}
export const streamCount = (lanes: Lane[]) => lanes.reduce((n, l) => n + l.count, 0);

/**
 * Where a lane's head is at time t (m along it): it starts at `launch` at its fastest and slows to the creep, reaching
 * the lane's end at `end`, when the lane's last letter is just leaving its foot. Below 0 the lane hasn't started.
 */
export function laneHead(l: Lane, t: number, launch: number, end: number) {
  const tau = t - launch;
  if (tau <= 0) return 0;
  const D = Math.max(0.2, end - launch);
  const t0 = STREAM.ease * D;
  const v = (l.length - STREAM.creep * D) / (t0 * (1 - Math.exp(-D / t0)));
  return STREAM.creep * tau + v * t0 * (1 - Math.exp(-tau / t0));
}

/** letter j on a lane: how far along (m); below 0 it hasn't reached the lane yet (hidden off frame) */
export const letterS = (head: number, j: number) => head - j * STREAM.gap;

/** how far a letter at this point along the lane leans (rad, + = anticlockwise as seen from the front) */
export function leanAt(p: LaneSample, dir: number) {
  // the lane's direction, read as left to right whichever way the lane runs
  const tx = p.tx * dir;
  const ty = p.ty * dir;
  return Math.atan2(ty, tx) * STREAM.lean;
}

/** the light on a letter of lane k at height y, dx right of the door's middle, multiplied over its paper (r, g, b): darker
 *  low down, the inner lanes cooler in the door's blue, the outer warmer */
export function lightAt(k: number, y: number, dx: number): [number, number, number] {
  const { low, high, dark, cool, warm, fill } = STREAM.shade;
  const u = Math.max(0, Math.min(1, (y - low) / (high - low)));
  const v = (dark + (1 - dark) * u * u * (3 - 2 * u)) * (1 + fill * Math.max(0, Math.min(1, dx / 1.5)));
  const w = k / Math.max(1, STREAM.n - 1);
  return [v * (cool[0] + (warm[0] - cool[0]) * w), v * (cool[1] + (warm[1] - cool[1]) * w), v * (cool[2] + (warm[2] - cool[2]) * w)];
}

// ---------------------------------------------------------------- the view and a letter's pose
/** the camera on the procession: level with the arches' middle, looking at the door (16:9 / 9:16), its lens, and the
 *  slow push over the shot (m) */
export const STREAM_CAM = {
  l: { pos: new THREE.Vector3(0.82, 0.95, 1.6), tgt: new THREE.Vector3(0.4, 0.95, -1.22), fov: 40 },
  p: { pos: new THREE.Vector3(0.62, 0.95, 2.4), tgt: new THREE.Vector3(0.43, 0.95, -1.22), fov: 40 },
  push: 0.14,
};

const _qy = new THREE.Quaternion();
const _qx = new THREE.Quaternion();
const _qr = new THREE.Quaternion();
const _ax = new THREE.Vector3(1, 0, 0);
const _ay = new THREE.Vector3(0, 1, 0);
const _p: LaneSample = { x: 0, y: 0, tx: 0, ty: 1 };

export interface StreamLetter {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  /** the letter's height, for its light */
  y: number;
}
/**
 * Letter j of lane l, `s` metres along it, for a camera at `eye`: its place, and turned to face the lens, leaning with the
 * arch, with the ripple running through it. Writes into `out`.
 */
export function streamPose(l: Lane, j: number, s: number, t: number, cx: number, eye: THREE.Vector3, out: StreamLetter) {
  l.at(s, _p);
  out.pos.set(cx + _p.x, _p.y, l.z);
  out.y = _p.y;
  const dx = eye.x - out.pos.x;
  const dz = eye.z - out.pos.z;
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(out.pos.y - eye.y, Math.hypot(dx, dz));
  const { pitch: rp, yaw: ry, k, w } = STREAM.ripple;
  const ph = s * k - t * w + j * 0.37 + l.k * 1.3;
  _qy.setFromAxisAngle(_ay, yaw + ry * Math.sin(ph * 0.7 + 1.1));
  _qx.setFromAxisAngle(_ax, Math.PI / 2 + pitch + rp * Math.sin(ph));
  _qr.setFromAxisAngle(_ay, leanAt(_p, l.dir));
  out.quat.copy(_qy).multiply(_qx).multiply(_qr);
  return out;
}
