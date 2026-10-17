import * as THREE from 'three';
import { cone, ellipsoid, box, sphere, xform, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged, meshSparse, bakeSkin } from '../../heroes/qz-puppets-mesh.ts';
import type { V3 } from './rig.ts';

/**
 * DESIGNER TOY · THE HAND: four fingers and a thumb, three segments each, on one shared right hand (the left is its
 * mirror). Pure (the sculpt runs in the meshing workers; the posing runs every sub-frame, a function of the FingerPose
 * alone).
 *
 * HAND SPACE (rig.ts header): origin at the wrist, +Z toward the fingertips, +Y the back of the hand, +X the thumb side
 * of a RIGHT hand; sculpt units before DIMS.hand.
 *
 * ── THE BONES (HAND_BONES, 16) ───────────────────────────────────────────
 *   palm                       the wrist pivot; the palm, the knuckle heads, the heel
 *   index1..3 … pinky1..3      the proximal, middle and end segments; segment 1 pivots at its knuckle on the palm
 *   thumb1..3                  the thumb's metacarpal (pivots at the heel of the palm: the thumb's pad, the thenar,
 *                              moves with it), its middle and end segments
 *   Bones are flat children of the hand frame: bone.position is the posed pivot (hand space), bone.quaternion the turn
 *   from the bind, so a bind point maps to position + quaternion · (point − bind pivot).
 *
 * ── POSING (FingerPose) ──────────────────────────────────────────────────
 *   curl [index, middle, ring, (pinky)]  the knuckle's bend (rad); the middle and end joints follow by tip × HAND_JOINT
 *                                        (a 3-entry curl gives the pinky the ring's plus HAND_CASCADE.pinky)
 *   tip, spread, thumb (opposition: across under the palm), thumbCurl  as before
 *   joints [[mcp, pip, dip] × 4]         per-joint override (rad), for a finger the acting poses itself
 *   cascade                              each finger from the index curls this much more than the one before
 *
 *   QA and contact use handCapsules (hand space, posed): the palm's rods and every segment as a tapered capsule.
 */

export const HAND_BONES = ['palm', 'index1', 'index2', 'index3', 'middle1', 'middle2', 'middle3', 'ring1', 'ring2', 'ring3', 'pinky1', 'pinky2', 'pinky3', 'thumb1', 'thumb2', 'thumb3'] as const;
export type HandBone = (typeof HAND_BONES)[number];
export const NHAND = HAND_BONES.length;

/** the palm: half width at the knuckle line, half width at the heel, length (wrist to the middle knuckle), half thickness, its rods' radius (handCapsules: the pads' depth under it) */
export const PALM = { w: 0.0235, heel: 0.0195, len: 0.0495, th: 0.0098, rod: 0.0106 };

export interface FingerSpec {
  /** the knuckle (hand space) */
  x: number;
  y: number;
  z: number;
  /** segment lengths: proximal, middle, end */
  l: [number, number, number];
  /** radius at the knuckle (the finger tapers to ~0.78 of it at the tip) */
  r: number;
  /** the sculpt's fan (rad about +Y; + toward the thumb) */
  fan: number;
}
/** index, middle, ring, pinky: the knuckles on an arc (the middle furthest, the pinky lowest and furthest back) */
export const FINGERS: FingerSpec[] = [
  { x: 0.0172, y: 0.0012, z: 0.0475, l: [0.0198, 0.0128, 0.0108], r: 0.0068, fan: 0.09 },
  { x: 0.0058, y: 0.0016, z: 0.0495, l: [0.0215, 0.014, 0.0112], r: 0.0071, fan: 0.0 },
  { x: -0.0058, y: 0.0008, z: 0.0475, l: [0.0204, 0.0132, 0.0107], r: 0.0067, fan: -0.09 },
  { x: -0.0168, y: -0.0012, z: 0.0432, l: [0.0164, 0.0108, 0.0094], r: 0.0059, fan: -0.21 },
];
/**
 * the thumb: the metacarpal's root at the heel of the palm, its bind direction, segment lengths (metacarpal, middle,
 * end), radii (root, middle joint, end joint, tip), and the bind bends of its middle and end joints (rad)
 */
export const THUMB = { root: [0.0122, -0.0048, 0.0078] as V3, dir: [0.44, -0.5, 0.75] as V3, l: [0.0205, 0.017, 0.0148] as [number, number, number], r: [0.0098, 0.0079, 0.0075, 0.0065] as [number, number, number, number], bend: [0.12, 0.18] as [number, number] };
/** each finger's radius along it (× r): the knuckle, the middle and end joints, the tip (a finger tapers, never a sausage) */
export const HAND_TAPER = [1, 0.9, 0.79, 0.66];
/** the bind curl of every finger's knuckle, middle and end joints (rad): a relaxed hand, so every pose is within reach of it */
export const BIND_CURL: [number, number, number] = [0.22, 0.3, 0.18];
/** a FingerPose's curl → the joints: knuckle = curl, middle = curl × tip × pip, end = curl × tip × dip */
export const HAND_JOINT = { pip: 0.95, dip: 0.62 };
/** the pinky's extra curl over the ring's when a pose gives only three curls (rad); the default cascade (rad per finger) */
export const HAND_CASCADE = { pinky: 0.1, each: 0 };
/** the fingers' fan (rad about +Y; + toward the thumb) at spread 0, and how much of `spread` each finger takes */
export const HAND_FAN = { rest: [0.035, 0, -0.035, -0.09], spread: [1, 0, -0.9, -1.8] };
/** the thumb's opposition (FingerPose.thumb): how far it swings under the palm and across it per rad (across at 0.5 put its tip on the ring and pinky in the holds: the QA's finger-through) */
export const THUMB_OPP = { under: 0.85, across: 0.28 };
/** the thumb's joints from thumbCurl: middle = thumbCurl × mcp, end = thumbCurl × ip */
export const THUMB_JOINT = { mcp: 0.9, ip: 1.15 };

/** finger presets (rad) */
export interface FingerPose {
  /** the knuckle's curl per finger: index, middle, ring and, optionally, pinky (rad); the next joints follow by `tip` */
  curl: number[];
  tip?: number;
  /** fan (rad) */
  spread?: number;
  /** thumb across the palm (rad) and its curl (rad) */
  thumb?: number;
  thumbCurl?: number;
  /** each finger from the index curls this much more than the one before (rad): the relaxed hand's cascade */
  cascade?: number;
  /** per-joint override [finger][knuckle, middle, end] (rad; index, middle, ring, pinky), for a finger posed on its own */
  joints?: number[][];
  /** wrap the fingers and thumb round a cylinder (its axis along the hand's X at y, z; radius r; hand space): HAND_WRAP */
  wrap?: { y: number; z: number; r: number };
}

// ------------------------------------------------------------------ math (no allocation-heavy helpers in the hot path)
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const qA = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const v = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const arr = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];

/** the thumb's flexion axis in the bind (its tip curls across toward the pinky's base and in under the palm) */
function thumbAxis() {
  const d = v(THUMB.dir).normalize();
  const f = new THREE.Vector3(-1, -0.9, 0).addScaledVector(d, -new THREE.Vector3(-1, -0.9, 0).dot(d)).normalize();
  return new THREE.Vector3().crossVectors(d, f).normalize();
}

/** one finger's segment turns (hand space) for a fan and three joint angles */
function fingerTurns(fan: number, c: [number, number, number]) {
  const r1 = qA(Y, fan).multiply(qA(X, c[0]));
  const r2 = r1.clone().multiply(qA(X, c[1]));
  const r3 = r2.clone().multiply(qA(X, c[2]));
  return [r1, r2, r3];
}

interface BindHand {
  /** pivots per bone */
  piv: THREE.Vector3[];
  /** each bone's bind turn (hand space; the palm's is identity) */
  rot: THREE.Quaternion[];
  /** each digit's tip (the end segment's far end, its centre) */
  tips: THREE.Vector3[];
}
let bindCache: BindHand | null = null;
/** the bind pose: every bone's pivot and turn */
function bindHand(): BindHand {
  if (bindCache) return bindCache;
  const piv: THREE.Vector3[] = [new THREE.Vector3()];
  const rot: THREE.Quaternion[] = [new THREE.Quaternion()];
  const tips: THREE.Vector3[] = [];
  for (const f of FINGERS) {
    const R = fingerTurns(f.fan, BIND_CURL);
    let p = new THREE.Vector3(f.x, f.y, f.z);
    for (let k = 0; k < 3; k++) {
      piv.push(p.clone());
      rot.push(R[k]);
      p = p.clone().addScaledVector(Z.clone().applyQuaternion(R[k]), f.l[k]);
    }
    tips.push(p);
  }
  const ax = thumbAxis();
  const d1 = v(THUMB.dir).normalize();
  const tr: THREE.Quaternion[] = [new THREE.Quaternion(), qA(ax, THUMB.bend[0]), qA(ax, THUMB.bend[0] + THUMB.bend[1])];
  let p = v(THUMB.root);
  for (let k = 0; k < 3; k++) {
    piv.push(p.clone());
    rot.push(tr[k]);
    p = p.clone().addScaledVector(d1.clone().applyQuaternion(tr[k]), THUMB.l[k]);
  }
  tips.push(p);
  bindCache = { piv, rot, tips };
  return bindCache;
}

/** bind-pose pivots of the hand's bones (hand space, right hand) */
export function handBindJoints(): V3[] {
  return bindHand().piv.map(arr);
}

/** a capsule (tapered) on one bone, hand space */
export interface HandCap {
  a: THREE.Vector3;
  b: THREE.Vector3;
  ra: number;
  rb: number;
  bone: number;
}
let capCache: HandCap[] | null = null;
/** the hand as capsules in the bind (hand space, right hand): the palm's rods, then every digit's segments */
export function bindCapsules(): HandCap[] {
  if (capCache) return capCache;
  const B = bindHand();
  const out: HandCap[] = [];
  const P = PALM;
  for (const x of [-0.55, 0, 0.55]) {
    const w = (z: number) => P.heel + (P.w - P.heel) * (z / P.len);
    out.push({ a: new THREE.Vector3(x * w(0.004), 0, 0.004), b: new THREE.Vector3(x * w(P.len * 0.9), 0.0004, P.len * 0.9), ra: PALM.rod, rb: PALM.rod, bone: 0 });
  }
  FINGERS.forEach((f, i) => {
    const b0 = 1 + i * 3;
    const ends = [B.piv[b0], B.piv[b0 + 1], B.piv[b0 + 2], B.tips[i]];
    const rr = HAND_TAPER.map((k) => f.r * k);
    for (let k = 0; k < 3; k++) out.push({ a: ends[k].clone(), b: ends[k + 1].clone(), ra: rr[k] * 0.97, rb: rr[k + 1] * 0.97, bone: b0 + k });
  });
  {
    const b0 = 13;
    const ends = [B.piv[b0], B.piv[b0 + 1], B.piv[b0 + 2], B.tips[4]];
    for (let k = 0; k < 3; k++) out.push({ a: ends[k].clone(), b: ends[k + 1].clone(), ra: THUMB.r[k] * (k === 0 ? 0.85 : 0.97), rb: THUMB.r[k + 1] * 0.97, bone: b0 + k });
  }
  capCache = out;
  return out;
}

/**
 * the posed hand as capsules (hand space of the hand frame; the left hand's bones are mirrored, pass mirror): for the QA's
 * solids and for resting a hand on a surface. Map with the frame's matrixWorld; radii × the frame's world scale.
 */
export function handCapsules(bones: { position: THREE.Vector3; quaternion: THREE.Quaternion }[], mirror: boolean): HandCap[] {
  const B = bindHand();
  return bindCapsules().map((c) => {
    const bn = bones[c.bone];
    const piv = B.piv[c.bone];
    const map = (p: THREE.Vector3) => {
      const q = p.clone().sub(piv);
      if (mirror) q.x = -q.x;
      return q.applyQuaternion(bn.quaternion).add(bn.position);
    };
    return { a: map(c.a), b: map(c.b), ra: c.ra, rb: c.rb, bone: c.bone };
  });
}

// ------------------------------------------------------------------ posing
/** the four fingers' joint angles for a pose (rad: knuckle, middle, end) */
export function fingerJoints(f: FingerPose): [number, number, number][] {
  return resolve(f).J;
}

/**
 * HAND_WRAP: fingers round a cylinder (a fingertip grip: the pinky lifted, `pinky` its joints; the others fanned by `fan`) (FingerPose.wrap: its axis along the hand's X at (y, z), radius r, hand space): every
 * finger joint lands on the wall, each segment a chord (a joint bends at most `reach`); the skin (`skin`, sculpt units)
 * sits just on the wall. The thumb takes the opposition and curl nearest the pose's that keep it on the wall, not in it (a
 * `grid`² search round them).
 */
export const HAND_WRAP = { reach: 1.7, skin: 0.0004, grid: 14, thumbRange: [-0.4, 1.3] as [number, number], fan: 0.1, pinky: [0.55, 0.5, 0.3] as [number, number, number] };

/** a point's distance outside a capsule, against a cylinder (axis along X at cy, cz, radius R): <0 inside the wall */
function capWall(ay: number, az: number, by: number, bz: number, ra: number, rb: number, cy: number, cz: number, R: number) {
  const dy = by - ay, dz = bz - az;
  const L2 = dy * dy + dz * dz || 1e-12;
  const u = Math.max(0, Math.min(1, ((cy - ay) * dy + (cz - az) * dz) / L2));
  const py = ay + dy * u, pz = az + dz * u;
  return Math.hypot(py - cy, pz - cz) - R - (ra + (rb - ra) * u);
}

interface Resolved {
  J: [number, number, number][];
  thumb: number;
  thumbCurl: number;
}
/** solved wraps (a pure memo: the same wrap and thumb always solve the same) */
const wrapCache = new Map<string, Resolved>();
/** a pose's joints: the curls as given, or solved round its wrap */
function resolve(f: FingerPose): Resolved {
  const tip = f.tip ?? 0.85;
  const cas = f.cascade ?? HAND_CASCADE.each;
  const c = [f.curl[0] ?? 0.3, f.curl[1] ?? 0.3, f.curl[2] ?? 0.3, f.curl[3] ?? (f.curl[2] ?? 0.3) + HAND_CASCADE.pinky];
  const J = c.map((ci, i) => {
    const o = f.joints?.[i];
    if (o) return [o[0], o[1], o[2]] as [number, number, number];
    const k = ci + cas * i;
    return [k, k * tip * HAND_JOINT.pip, k * tip * HAND_JOINT.dip] as [number, number, number];
  });
  const out: Resolved = { J, thumb: f.thumb ?? 0, thumbCurl: f.thumbCurl ?? 0.2 };
  const w = f.wrap;
  if (!w) return out;
  const R = w.r + HAND_WRAP.skin;
  const caps = bindCapsules();
  const key = `${w.y},${w.z},${w.r},${out.thumb},${out.thumbCurl}`;
  const hit = wrapCache.get(key);
  if (hit) return { J: hit.J.map((j) => [...j] as [number, number, number]), thumb: hit.thumb, thumbCurl: hit.thumbCurl };
  // each finger round the wall: every joint on it, each segment a chord (the wall pushed out by the chord's sagitta, so its
  // middle stays on the wall too); a knuckle too far off for the first segment to reach aims it at the wall
  // (a fingertip grip: the pinky lifted off the wall, HAND_WRAP.pinky; the others fanned a little, HAND_WRAP.fan)
  out.J = FINGERS.map((fg, i) => {
    if (i === 3) return [...HAND_WRAP.pinky] as [number, number, number];
    let py = fg.y, pz = fg.z, prev = 0;
    const j: [number, number, number] = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const cp = caps[3 + i * 3 + k];
      const l = fg.l[k];
      const r0 = R + cp.rb;
      const Rk = r0 + (r0 - Math.sqrt(Math.max(0, r0 * r0 - (l * l) / 4)));
      const dy = w.y - py, dz = w.z - pz, d = Math.hypot(dy, dz);
      let a: number;
      if (d >= Rk + l || d < 1e-6) a = Math.atan2(-dy, dz);
      else {
        // circle (P, l) ∩ circle (C, Rk): the less-bent point
        const x = (l * l - Rk * Rk + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l * l - x * x));
        const ux = dy / d, uz = dz / d;
        const cands = [-1, 1].map((sg) => {
          const ey = x * ux - sg * h * uz, ez = x * uz + sg * h * ux;
          let da = Math.atan2(-ey, ez) - prev;
          while (da > Math.PI) da -= 2 * Math.PI;
          while (da <= -Math.PI) da += 2 * Math.PI;
          return da;
        });
        const ok = cands.filter((da) => da >= -0.3);
        a = prev + (ok.length ? Math.min(...ok) : Math.max(...cands));
      }
      const jk = Math.max(-0.15, Math.min(HAND_WRAP.reach, a - prev));
      j[k] = jk;
      prev += jk;
      py -= Math.sin(prev) * l;
      pz += Math.cos(prev) * l;
    }
    return j;
  });
  // the thumb: the opposition and curl nearest the pose's whose middle and end segments touch the wall, never cut into it
  const B = bindHand();
  const ax = thumbAxis();
  const [t0, t1] = HAND_WRAP.thumbRange;
  let bestS = Infinity;
  const n = HAND_WRAP.grid;
  for (let gi = 0; gi <= n; gi++) {
    for (let gj = 0; gj <= n; gj++) {
      const opp = t0 + ((t1 - t0) * gi) / n, tc = -0.2 + (1.4 * gj) / n;
      const O = qA(Z, -opp * THUMB_OPP.under).multiply(qA(Y, -opp * THUMB_OPP.across));
      const d2 = tc * THUMB_JOINT.mcp - THUMB.bend[0], d3 = tc * THUMB_JOINT.ip - THUMB.bend[1];
      const Q = [O, O.clone().multiply(qA(ax, d2)), O.clone().multiply(qA(ax, d2 + d3))];
      let piv = B.piv[13].clone();
      let dmin = Infinity;
      for (let k = 0; k < 3; k++) {
        const cp = caps[15 + k];
        const a = cp.a.clone().sub(B.piv[13 + k]).applyQuaternion(Q[k]).add(piv);
        const b = cp.b.clone().sub(B.piv[13 + k]).applyQuaternion(Q[k]).add(piv);
        // (only where the thumb is over the cup's height: the wall runs the whole width of the hand)
        if (k > 0) dmin = Math.min(dmin, capWall(a.y, a.z, b.y, b.z, cp.ra, cp.rb, w.y, w.z, R));
        if (k < 2) piv = piv.clone().add(B.piv[14 + k].clone().sub(B.piv[13 + k]).applyQuaternion(Q[k]));
      }
      const score = (dmin < 0 ? -dmin * 400 : dmin * 40) + Math.abs(opp - out.thumb) + Math.abs(tc - out.thumbCurl) * 0.5;
      if (score < bestS) {
        bestS = score;
        out.thumb = opp;
        out.thumbCurl = tc;
      }
    }
  }
  wrapCache.set(key, out);
  if (wrapCache.size > 256) wrapCache.delete(wrapCache.keys().next().value!);
  return { J: out.J.map((j) => [...j] as [number, number, number]), thumb: out.thumb, thumbCurl: out.thumbCurl };
}

/** the posed bones (hand space, RIGHT hand): each bone's turn from the bind and its pivot */
export function poseHand(f: FingerPose): { q: THREE.Quaternion[]; p: THREE.Vector3[] } {
  const B = bindHand();
  const q: THREE.Quaternion[] = [new THREE.Quaternion()];
  const p: THREE.Vector3[] = [new THREE.Vector3()];
  const r = resolve(f);
  const J = r.J;
  const spread = f.spread ?? 0;
  FINGERS.forEach((fg, i) => {
    const fan = HAND_FAN.rest[i] + (spread + (f.wrap ? HAND_WRAP.fan : 0)) * HAND_FAN.spread[i];
    const R = fingerTurns(fan, J[i]);
    let piv = B.piv[1 + i * 3].clone();
    for (let k = 0; k < 3; k++) {
      q.push(R[k].clone().multiply(B.rot[1 + i * 3 + k].clone().invert()));
      p.push(piv.clone());
      piv = piv.clone().addScaledVector(Z.clone().applyQuaternion(R[k]), fg.l[k]);
    }
  });
  {
    // the thumb: across (opposition) turns the metacarpal about the heel, under the palm and toward the fingers; its
    // middle and end joints bend about the thumb's own flexion axis (carried by that turn)
    const across = r.thumb;
    const O = qA(Z, -across * THUMB_OPP.under).multiply(qA(Y, -across * THUMB_OPP.across));
    const ax = thumbAxis();
    const tc = r.thumbCurl;
    const d2 = tc * THUMB_JOINT.mcp - THUMB.bend[0];
    const d3 = tc * THUMB_JOINT.ip - THUMB.bend[1];
    const Q = [O, O.clone().multiply(qA(ax, d2)), O.clone().multiply(qA(ax, d2 + d3))];
    let piv = B.piv[13].clone();
    for (let k = 0; k < 3; k++) {
      q.push(Q[k]);
      p.push(piv.clone());
      if (k < 2) piv = piv.clone().add(B.piv[14 + k].clone().sub(B.piv[13 + k]).applyQuaternion(Q[k]));
    }
  }
  return { q, p };
}

/** blend two finger poses (a wrapped pose blends by its solved joints) */
export function mixFingers(a: FingerPose, b: FingerPose, u: number): FingerPose {
  const L = (x = 0, y = 0) => x + (y - x) * u;
  const pk = (f: FingerPose) => f.curl[3] ?? (f.curl[2] ?? 0) + HAND_CASCADE.pinky;
  const ra = a.wrap ? resolve(a) : null, rb = b.wrap ? resolve(b) : null;
  const o: FingerPose = {
    curl: [L(a.curl[0], b.curl[0]), L(a.curl[1], b.curl[1]), L(a.curl[2], b.curl[2]), L(pk(a), pk(b))],
    tip: L(a.tip ?? 0.85, b.tip ?? 0.85),
    spread: L(a.spread, b.spread),
    thumb: L(ra ? ra.thumb : a.thumb, rb ? rb.thumb : b.thumb),
    thumbCurl: L(ra ? ra.thumbCurl : (a.thumbCurl ?? 0.2), rb ? rb.thumbCurl : (b.thumbCurl ?? 0.2)),
    cascade: L(a.cascade ?? HAND_CASCADE.each, b.cascade ?? HAND_CASCADE.each),
  };
  if (a.joints || b.joints || ra || rb) {
    const ja = (ra ?? resolve(a)).J, jb = (rb ?? resolve(b)).J;
    o.joints = ja.map((r, i) => r.map((x, k) => L(x, jb[i][k])));
  }
  return o;
}

/**
 * finger presets (rad). The relaxed hands cascade (each finger from the index a little more curled), the thumb rests
 * along the index's side, never in line with the fingers (Pixar's hands: no two fingers alike, no mittens).
 */
export const HANDS = {
  relaxed: { curl: [0.26, 0.4, 0.52, 0.66], tip: 0.95, spread: 0.06, thumb: 0.12, thumbCurl: 0.22 },
  flat: { curl: [0.05, 0.06, 0.08, 0.12], tip: 0.3, spread: 0.1, thumb: -0.1, thumbCurl: 0.06 },
  rest: { curl: [0.2, 0.3, 0.4, 0.52], tip: 0.8, spread: 0.06, thumb: 0.05, thumbCurl: 0.2 },
  pinch: { curl: [0.7, 1.05, 1.2, 1.32], tip: 0.75, spread: 0.0, thumb: 0.55, thumbCurl: 0.35 },
  wrap: { curl: [0.98, 1.04, 1.1, 1.16], tip: 0.85, spread: 0.0, thumb: 0.65, thumbCurl: 0.2 },
  fist: { curl: [1.45, 1.52, 1.58, 1.62], tip: 1.15, spread: 0.0, thumb: 0.9, thumbCurl: 0.6 },
  point: { curl: [0.02, 1.4, 1.48, 1.55], tip: 1.0, spread: 0.0, thumb: 0.8, thumbCurl: 0.5 },
  open: { curl: [0.08, 0.06, 0.1, 0.16], tip: 0.2, spread: 0.22, thumb: -0.25, thumbCurl: 0.0 },
  carry: { curl: [0.38, 0.45, 0.52, 0.6], tip: 0.5, spread: 0.04, thumb: 0.1, thumbCurl: 0.1 },
  phone: { curl: [0.5, 0.6, 0.7, 0.82], tip: 0.6, spread: 0.0, thumb: 0.2, thumbCurl: 0.15 },
  rub: { curl: [0.22, 0.3, 0.36, 0.46], tip: 0.4, spread: 0.05, thumb: 0.05, thumbCurl: 0.1 },
} satisfies Record<string, FingerPose>;

// ------------------------------------------------------------------ the sculpt
/** a primitive placed in a frame (centre, turn) */
const placed = (f: SDF, c: THREE.Vector3, q: THREE.Quaternion) => xform(f, new THREE.Matrix4().compose(c, q, new THREE.Vector3(1, 1, 1)));

/**
 * HAND_SHAPE: the sculpt's details (sculpt units, × each finger's r where noted): the knuckle heads on the back of the
 * palm (offset up, radius), the middle knuckles' bumps, the finger pads (along the end segment, down, radii), the palm's
 * hollow (depth) and the blends (palm into the fingers, the thumb's root into the palm, between segments)
 */
const HAND_SHAPE = { knuckleUp: 0.4, knuckleR: 0.8, pipUp: 0.26, pipR: 0.78, padAt: 0.52, padDown: 0.2, padR: [0.82, 0.66, 0.52] as V3, hollow: 0.0012, kPalm: 0.0085, kThumb: 0.0095, kSeg: 0.0022 };

/** the hand (keep: only the primitives on these bones, for the occlusion each finger gets from its own chain: HAND_AO) */
export function handField(keep?: (bone: number) => boolean): Tagged {
  const T0 = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.13], 0.008);
  const add = (f: SDF, bone: number, k: number) => (keep && !keep(bone) ? f : T0.add(f, bone, k, 0));
  const B = bindHand();
  const H = HAND_SHAPE;
  // the digits first, each segment a tapered capsule blended only a little into the next (they stay separate fingers)
  const caps = bindCapsules();
  for (const c of caps) if (c.bone !== 0 && c.bone !== 13) add(cone(arr(c.a), arr(c.b), c.ra / 0.97, c.rb / 0.97), c.bone, H.kSeg);
  FINGERS.forEach((f, i) => {
    const b0 = 1 + i * 3;
    // the middle knuckle's bump on the back (the head of the proximal segment)
    const up2 = Y.clone().applyQuaternion(B.rot[b0]);
    add(sphere(arr(B.piv[b0 + 1].clone().addScaledVector(up2, f.r * H.pipUp)), f.r * 0.94 * H.pipR), b0, H.kSeg * 1.2);
    // the pad under the end segment
    const r3 = B.rot[b0 + 2];
    const along = Z.clone().applyQuaternion(r3), dn = Y.clone().applyQuaternion(r3).negate();
    const c = B.piv[b0 + 2].clone().addScaledVector(along, f.l[2] * H.padAt).addScaledVector(dn, f.r * H.padDown);
    add(placed(ellipsoid([0, 0, 0], [f.r * H.padR[0], f.r * H.padR[2], f.l[2] * H.padR[1]]), c, r3), b0 + 2, H.kSeg * 1.4);
  });
  {
    // the thumb's pad
    const r3 = B.rot[15], d1 = v(THUMB.dir).normalize();
    const along = d1.clone().applyQuaternion(r3), ax = thumbAxis();
    const dn = new THREE.Vector3().crossVectors(ax, along).normalize();
    const c = B.piv[15].clone().addScaledVector(along, THUMB.l[2] * 0.5).addScaledVector(dn, THUMB.r[2] * 0.2);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, new THREE.Vector3().crossVectors(along, ax), along));
    add(placed(ellipsoid([0, 0, 0], [THUMB.r[2] * 0.8, THUMB.r[2] * 0.6, THUMB.l[2] * 0.36]), c, q), 15, H.kSeg * 1.4);
  }
  // the palm: the wrist (up into the cuff), a soft slab wider at the knuckles, the back's dome, the heel's pad under
  // the pinky and the pad along the knuckles underneath
  const P = PALM;
  add(cone([0, 0.0005, -0.02], [0, 0, 0.008], 0.0195, 0.0195), 0, 0);
  const zc = P.len * 0.5 + 0.002;
  add(box([0, -0.0004, zc], [(P.w + P.heel) * 0.5 - 0.001, P.th, P.len * 0.5 - 0.001], P.th * 0.9), 0, H.kPalm);
  add(ellipsoid([0.0005, 0.0016, P.len * 0.66], [P.w + 0.0015, P.th + 0.0012, P.len * 0.4]), 0, H.kPalm);
  add(ellipsoid([-0.0132, -0.0042, 0.019], [0.0088, 0.0072, 0.0165]), 0, H.kPalm);
  add(ellipsoid([-0.001, -0.0046, P.len * 0.84], [P.w * 0.95, 0.0062, 0.0078]), 0, H.kPalm * 0.8);
  // the knuckle heads on the back, a soft row of bumps
  FINGERS.forEach((f) => add(sphere([f.x, f.y + f.r * H.knuckleUp, f.z - 0.0012], f.r * H.knuckleR), 0, H.kSeg * 1.8));
  // the thumb's root: its metacarpal and the pad under it, blended broadly into the palm (the web between thumb and index)
  {
    const c = caps.find((q) => q.bone === 13)!;
    add(cone(arr(c.a), arr(c.b), THUMB.r[0], THUMB.r[1]), 13, H.kThumb);
  }
  // the palm's hollow
  T0.sub(ellipsoid([0.0012, -0.0105 - 0.0045 + H.hollow, P.len * 0.56], [0.012, 0.0045, 0.015]), 0.008);
  return T0;
}

/** which digit a bone is on: 0 the palm, 1-4 the fingers, 5 the thumb */
export const handChain = (bone: number) => (bone === 0 ? 0 : bone <= 12 ? 1 + Math.floor((bone - 1) / 3) : 5);

// ------------------------------------------------------------------ the bake
/**
 * HAND_AO: the hand's occlusion by rays, each vertex against the palm and its own digit (its bones' chains, by its skin
 * weights): the digits are sculpted side by side and merged, and an occlusion of the whole hand darkened the grooves
 * between them; posed apart they showed as grey streaks across the backs of the fingers (Felix's knuckles on the page, 17
 * at 36 s). `rays` cosine-spread rays out to `far`, a hit nearer counting more; never under `floor`.
 */
export const HAND_AO = { far: 0.016, rays: 16, steps: 22, hit: 0.0003, start: 0.0008, floor: 0.45 };
/** the hand's meshing cell (sculpt units) and its skin weights' softness */
export const HAND_BAKE = { cell: 0.00085, soft: 0.0024 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
function seen(px: number, py: number, pz: number, nx: number, ny: number, nz: number, f: SDF) {
  const { far, rays, steps, hit, start } = HAND_AO;
  const ax = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let tx = ny * ax[2] - nz * ax[1], ty = nz * ax[0] - nx * ax[2], tz = nx * ax[1] - ny * ax[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  let s = 0;
  for (let i = 0; i < rays; i++) {
    const r = Math.sqrt((i + 0.5) / rays), a = i * GOLDEN;
    const u = r * Math.cos(a), w2 = r * Math.sin(a), w = Math.sqrt(Math.max(0, 1 - r * r));
    const dx = tx * u + bx * w2 + nx * w, dy = ty * u + by * w2 + ny * w, dz = tz * u + bz * w2 + nz * w;
    let t = start, met = far;
    for (let k = 0; k < steps && t < far; k++) {
      const d = f(px + dx * t, py + dy * t, pz + dz * t);
      if (d < hit) { met = t; break; }
      t += Math.max(d, 0.0005);
    }
    s += met >= far ? 1 : met / far;
  }
  return s / rays;
}
function bakeHandAO(g: THREE.BufferGeometry) {
  const fields: SDF[] = [0, 1, 2, 3, 4, 5].map((c) => handField((b) => b === 0 || handChain(b) === c).eval);
  const P = g.getAttribute('position'), N = g.getAttribute('normal');
  const SI = g.getAttribute('skinIndex'), SW = g.getAttribute('skinWeight');
  const AO = new Float32Array(P.count);
  const got = new Float64Array(6);
  for (let i = 0; i < P.count; i++) {
    got.fill(-1);
    let ao = 0, wt = 0;
    for (let q = 0; q < 4; q++) {
      const w = SW.getComponent(i, q);
      if (w <= 0.001) continue;
      const c = handChain(SI.getComponent(i, q));
      if (got[c] < 0) got[c] = seen(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), fields[c]);
      ao += Math.max(HAND_AO.floor, got[c]) * w;
      wt += w;
    }
    AO[i] = wt > 0 ? ao / wt : 1;
  }
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
}

/** the shared hand, meshed, skinned to HAND_BONES and its occlusion baked (hand space, right hand) */
export function buildHand(): THREE.BufferGeometry {
  const T = handField();
  const g = meshSparse(T.eval, T.S.min, T.S.max, HAND_BAKE.cell);
  bakeSkin(g, T, NHAND, HAND_BAKE.soft);
  bakeHandAO(g);
  return g;
}
