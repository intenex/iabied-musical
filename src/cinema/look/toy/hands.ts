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
 *   fan [× 4]                            each finger's own fan (rad), over spread's
 *   thumbRot, thumbJoints                the thumb's root turn (a quaternion) and its two bends, over thumb and thumbCurl
 *   wrist [flex, deviate]                the whole hand turned about the wrist's ball (a break: Pixar's wrists are never straight)
 *   wrap {y, z, r}                       a hand round a cylinder, Pixar's way (HAND_WRAP): the index and middle on it, the ring
 *                                        half-curled, the pinky lifted, the thumb's pad on the far side; character.ts cupHold
 *                                        gives each hand its own round the glass, a mug, the carton
 *   mixFingers blends any two (a wrap by its solved joints, fans and thumb turns), so a reach into a grip never pops.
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
/**
 * FINGER_SLIM: every finger's radius and the thumb's (× r) and the fingers' segment lengths (× l, index, middle, ring, pinky) over the base sculpt below:
 * slimmer and longer, so the fingers taper like Pixar's (ref hands/turningred_79.09) instead of reading stubby (critic r8: "the
 * fingers are stubby", 16 at 22.5-24, Felix's left hand; the base was 3.3 times as long as wide, a real finger ~4.7)
 */
export const FINGER_SLIM = { r: 0.88, l: [1.1, 1.1, 1.1, 1.08] };
/** index, middle, ring, pinky: the knuckles on an arc (the middle furthest, the pinky lowest and furthest back) */
export const FINGERS: FingerSpec[] = [
  { x: 0.0172, y: 0.0012, z: 0.0475, l: [0.0198, 0.0128, 0.0108], r: 0.0068, fan: 0.09 },
  { x: 0.0058, y: 0.0016, z: 0.0495, l: [0.0215, 0.014, 0.0112], r: 0.0071, fan: 0.0 },
  { x: -0.0058, y: 0.0008, z: 0.0475, l: [0.0204, 0.0132, 0.0107], r: 0.0067, fan: -0.09 },
  { x: -0.0168, y: -0.0012, z: 0.0432, l: [0.0164, 0.0108, 0.0094], r: 0.0059, fan: -0.21 },
].map((f, i) => ({ ...f, r: f.r * FINGER_SLIM.r, l: f.l.map((x) => x * FINGER_SLIM.l[i]) as [number, number, number] }));
/**
 * the thumb: the metacarpal's root at the heel of the palm, its bind direction, segment lengths (metacarpal, middle,
 * end), radii (root, middle joint, end joint, tip), and the bind bends of its middle and end joints (rad). The root sits at
 * the palm's thumb-side edge near the wrist and the metacarpal leaves it ~36° out from the fingers, so the thumb grows from the
 * side of the palm with its mound (the metacarpal's cone, blended by HAND_SHAPE.kThumb) in the palm's outline (at x 0.0122, 7 mm
 * in from the edge, it grew out of the middle of the palm, main at 6a130761). THUMB_OPP.rest keeps every preset's tip in place
 */
export const THUMB = { root: [0.016, -0.004, 0.0075] as V3, dir: [0.52, -0.46, 0.72] as V3, l: [0.0205, 0.017, 0.0148] as [number, number, number], r: [0.0082, 0.0079, 0.0075, 0.0065].map((x) => x * FINGER_SLIM.r) as [number, number, number, number], bend: [0.12, 0.18] as [number, number] };
/** each finger's radius along it (× r): the knuckle, the middle and end joints, the tip (a finger tapers, never a sausage) */
export const HAND_TAPER = [1, 0.88, 0.76, 0.6];
/** the bind curl of every finger's knuckle, middle and end joints (rad): a relaxed hand, so every pose is within reach of it */
export const BIND_CURL: [number, number, number] = [0.22, 0.3, 0.18];
/** a FingerPose's curl → the joints: knuckle = curl, middle = curl × tip × pip, end = curl × tip × dip */
export const HAND_JOINT = { pip: 0.95, dip: 0.62 };
/** the pinky's extra curl over the ring's when a pose gives only three curls (rad); the default cascade (rad per finger) */
export const HAND_CASCADE = { pinky: 0.1, each: 0 };
/** the fingers' fan (rad about +Y; + toward the thumb) at spread 0, and how much of `spread` each finger takes */
export const HAND_FAN = { rest: [0.035, 0, -0.035, -0.09], spread: [1, 0, -0.9, -1.8] };
/**
 * the thumb's opposition (FingerPose.thumb): how far it swings under the palm and across it per rad (across at 0.5 put its tip on
 * the ring and pinky in the holds: the QA's finger-through), and `rest`, the opposition every pose's `thumb` is counted from. The
 * root at the palm's side and the bind swung out to ~36° (THUMB) put every posed thumb tip 9-10 mm further out; turned by `rest`,
 * each preset's tip lands where it did before (within 1-2 mm; the counts' 5 mm), so every grip and contact holds
 */
export const THUMB_OPP = { under: 0.85, across: 0.28, rest: 0.25 };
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
  /** wrap the fingers and thumb round a cylinder (its axis along the hand's X at y, z; radius r; hand space): HAND_WRAP; `rise`
   *  the thumb's tangent point above its root (over HAND_WRAP.thumbRise: a mug's thumb up by the rim) */
  wrap?: { y: number; z: number; r: number; rise?: number };
  /** each finger's fan (rad about +Y, + toward the thumb; index, middle, ring, pinky), over `spread` and a wrap's (mixFingers sets it) */
  fan?: number[];
  /** the thumb's turn at its root (a quaternion x, y, z, w; hand space, from the bind), over `thumb` (a wrap's and mixFingers set it) */
  thumbRot?: number[];
  /** the thumb's middle and end joints' bends (rad), over `thumbCurl` (a wrap's and mixFingers set it) */
  thumbJoints?: number[];
  /**
   * the wrist's break (rad): [flex (+ the palm toward the forearm, − bent back), deviate (+ toward the thumb, − toward the
   * pinky)]. The whole hand turns about the wrist's ball (HAND_WRIST), so the forearm meets it the same; 0 in the grips (a
   * held prop's frame is the hand frame's). Pixar's wrist is almost never straight (critic r5, r6: "the wrists are always
   * straight")
   */
  wrist?: number[];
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
 * HAND_WRAP: a hand round a cylinder (FingerPose.wrap: its axis along the hand's X at (y, z), radius r, hand space), held the
 * way Pixar holds a glass (ref turningred 79.09, 48.52): the index and middle do the work, the ring rides half-curled just off
 * the wall, the pinky lifts away with a gap, and the thumb comes round the other side, its pad pressed to the wall opposite
 * them. Each finger's joints land on the wall (each segment a chord; a joint bends at most `reach`), the working pads pressed
 * `press` into it (contact, not a hover).
 *   fan     each finger's fan in the grip (rad about +Y, + toward the thumb): a stepped fan up the wall, never a stack
 *   lift    how far off the wall each finger rides; `tipK` × its middle and end joints (the ring half-curled, the pinky lifted)
 *   thumb   its metacarpal reaches from the heel to the wall `thumbRise` above its root, on the wrist's side of the cup (its
 *           phalanges then curl round the wall, flexing about the cup's axis: an opposed thumb, its pad on the far side from
 *           the fingers); each phalanx closes until it touches (searched in `thumbStep`s): a grip closing on the glass.
 * Run 3 (critic r10: "four straight, parallel fingers laid across the glass like a plank", 01 93.27): the fan steps wider
 * (the index angled up the wall, the ring and pinky down, so the four diverge), and the ring and pinky wrap round with the
 * others (tipK ~1, a smaller lift) instead of riding straight out off the wall; from the fingers' side every wrap's curl goes
 * away from the lens, so the turn of the hand round the glass (acting's holdPose) is what shows the tips going behind it.
 * (the four fingers wrapped alike with the thumb along the top of the cup read as "a bunch of bananas", critic r2: and the
 * thumb's own opposition, a roll under the palm, could only lay it up the side of the cup, into it: 01's glass, 16's mug)
 */
export const HAND_WRAP = {
  reach: 1.7,
  press: 0.0003,
  fan: [0.32, 0.06, -0.2, -0.6] as [number, number, number, number],
  lift: [0.003, 0, 0.0008, 0.0025] as [number, number, number, number],
  tipK: [0.72, 1, 1.0, 1.18] as [number, number, number, number],
  thumbRise: 0.012,
  thumbStep: 0.02,
};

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
  /** the thumb's root turn (a quaternion) and its middle and end bends, when not from thumb and thumbCurl */
  thumbRot?: number[];
  thumbJ?: number[];
}
const copyR = (r: Resolved): Resolved => ({ J: r.J.map((j) => [...j] as [number, number, number]), thumb: r.thumb, thumbCurl: r.thumbCurl, thumbRot: r.thumbRot?.slice(), thumbJ: r.thumbJ?.slice() });
/** the thumb's root turn for an opposition (THUMB_OPP) */
const oppTurn = (thumb: number) => {
  const opp = thumb + THUMB_OPP.rest;
  return qA(Z, -opp * THUMB_OPP.under).multiply(qA(Y, -opp * THUMB_OPP.across));
};
/** a resolved pose's thumb: its root turn and its middle and end joints' bends (rad) */
function thumbOf(r: Resolved): { O: THREE.Quaternion; b: [number, number] } {
  const O = r.thumbRot ? new THREE.Quaternion(r.thumbRot[0], r.thumbRot[1], r.thumbRot[2], r.thumbRot[3]) : oppTurn(r.thumb);
  const b: [number, number] = r.thumbJ ? [r.thumbJ[0], r.thumbJ[1]] : [r.thumbCurl * THUMB_JOINT.mcp, r.thumbCurl * THUMB_JOINT.ip];
  return { O, b };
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
  const out: Resolved = { J, thumb: f.thumb ?? 0, thumbCurl: f.thumbCurl ?? 0.2, thumbRot: f.thumbRot, thumbJ: f.thumbJoints };
  const w = f.wrap;
  if (!w) return out;
  const W = HAND_WRAP;
  const caps = bindCapsules();
  const key = `${w.y},${w.z},${w.r},${w.rise ?? ''},${out.thumb},${out.thumbCurl}`;
  const hit = wrapCache.get(key);
  if (hit) return copyR(hit);
  // each finger round the wall: every joint on it, each segment a chord (the wall pushed out by the chord's sagitta, so its
  // middle stays on the wall too); a knuckle too far off for the first segment to reach aims it at the wall. The index and
  // middle press it, the ring rides just off it half-curled, the pinky lifts away (HAND_WRAP)
  out.J = FINGERS.map((fg, i) => {
    const R = w.r - (W.lift[i] > 0 ? 0 : W.press) + W.lift[i];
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
      const jk = Math.max(-0.15, Math.min(W.reach, a - prev));
      j[k] = jk;
      prev += jk;
      py -= Math.sin(prev) * l;
      pz += Math.cos(prev) * l;
    }
    j[1] *= W.tipK[i];
    j[2] *= W.tipK[i];
    return j;
  });
  // the thumb: the metacarpal from its root to the wall on the wrist's side of the cup, turned so it flexes round the cup's
  // axis (its pad toward it); then each phalanx closes until it touches the wall
  const B = bindHand();
  const r0 = B.piv[13];
  const L0 = THUMB.l[0];
  // (aimed along the tangent from its root to the wall on the wrist's side: the thumb lies across the back of the cup, its
  // pad meeting the wall where the tangent does, never driven into it)
  const rho = w.r + THUMB.r[2] * 0.97;
  const dy = r0.y - w.y, dz = r0.z - w.z, d = Math.hypot(dy, dz);
  const phi = Math.atan2(dy, dz), spread = Math.acos(Math.min(1, rho / d));
  const tA = phi + spread, tB = phi - spread;
  const tan = Math.cos(tA) < Math.cos(tB) ? tA : tB;
  const T = new THREE.Vector3(r0.x + (w.rise ?? W.thumbRise), w.y + rho * Math.sin(tan), w.z + rho * Math.cos(tan));
  const Mp = r0.clone().addScaledVector(T.clone().sub(r0).normalize(), L0);
  const dT = Mp.clone().sub(r0).normalize();
  const nIn = new THREE.Vector3(0, w.y - T.y, w.z - T.z).normalize();
  const fT = nIn.clone().addScaledVector(dT, -nIn.dot(dT)).normalize();
  const aT = new THREE.Vector3().crossVectors(dT, fT);
  const dB = v(THUMB.dir).normalize();
  const aB = thumbAxis();
  const fB = new THREE.Vector3().crossVectors(aB, dB);
  const O = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dT, fT, aT)).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dB, fB, aB)).invert());
  const tb: [number, number] = [0, 0];
  let piv = Mp.clone();
  let turn = 0;
  for (let k = 1; k < 3; k++) {
    const cp = caps[15 + k];
    const at = (bend: number) => {
      const Q = O.clone().multiply(qA(aB, turn + bend - THUMB.bend[k - 1]));
      const a = cp.a.clone().sub(B.piv[13 + k]).applyQuaternion(Q).add(piv);
      const b = cp.b.clone().sub(B.piv[13 + k]).applyQuaternion(Q).add(piv);
      return { Q, wall: capWall(a.y, a.z, b.y, b.z, cp.ra, cp.rb, w.y, w.z, w.r) };
    };
    // (from straight, close until the next step would press past `press`)
    let bend = -0.3;
    if (at(bend).wall >= -W.press) while (bend < 1.8 && at(bend + W.thumbStep).wall >= -W.press) bend += W.thumbStep;
    tb[k - 1] = bend;
    const Q = at(bend).Q;
    if (k < 2) piv = piv.clone().add(B.piv[15].clone().sub(B.piv[14]).applyQuaternion(Q));
    turn += bend - THUMB.bend[k - 1];
  }
  out.thumbRot = [O.x, O.y, O.z, O.w];
  out.thumbJ = tb;
  wrapCache.set(key, out);
  if (wrapCache.size > 256) wrapCache.delete(wrapCache.keys().next().value!);
  return copyR(out);
}

/** the posed bones (hand space, RIGHT hand): each bone's turn from the bind and its pivot */
export function poseHand(f: FingerPose): { q: THREE.Quaternion[]; p: THREE.Vector3[] } {
  const B = bindHand();
  const q: THREE.Quaternion[] = [new THREE.Quaternion()];
  const p: THREE.Vector3[] = [new THREE.Vector3()];
  const r = resolve(f);
  const J = r.J;
  FINGERS.forEach((fg, i) => {
    const fan = fanOf(f, i);
    const R = fingerTurns(fan, J[i]);
    let piv = B.piv[1 + i * 3].clone();
    for (let k = 0; k < 3; k++) {
      q.push(R[k].clone().multiply(B.rot[1 + i * 3 + k].clone().invert()));
      p.push(piv.clone());
      piv = piv.clone().addScaledVector(Z.clone().applyQuaternion(R[k]), fg.l[k]);
    }
  });
  {
    // the thumb: its root turn (the opposition's, across under the palm and toward the fingers, or a grip's own) carries the
    // metacarpal about the heel; its middle and end joints bend about the thumb's own flexion axis (carried by that turn)
    const { O, b } = thumbOf(r);
    const ax = thumbAxis();
    const d2 = b[0] - THUMB.bend[0];
    const d3 = b[1] - THUMB.bend[1];
    const Q = [O, O.clone().multiply(qA(ax, d2)), O.clone().multiply(qA(ax, d2 + d3))];
    let piv = B.piv[13].clone();
    for (let k = 0; k < 3; k++) {
      q.push(Q[k]);
      p.push(piv.clone());
      if (k < 2) piv = piv.clone().add(B.piv[14 + k].clone().sub(B.piv[13 + k]).applyQuaternion(Q[k]));
    }
  }
  // (the wrist's break: every bone turned about the wrist's ball, the hand frame's origin)
  if (f.wrist && (f.wrist[0] || f.wrist[1])) {
    const W = qA(Y, f.wrist[1] ?? 0).multiply(qA(X, f.wrist[0] ?? 0));
    for (let i = 0; i < q.length; i++) {
      q[i] = W.clone().multiply(q[i]);
      p[i] = p[i].clone().applyQuaternion(W);
    }
  }
  return { q, p };
}

/** a finger's fan in a pose (rad about +Y): its own, a wrap's (HAND_WRAP.fan), or the rest's plus its share of the spread */
function fanOf(f: FingerPose, i: number) {
  return f.fan?.[i] ?? (f.wrap ? HAND_WRAP.fan[i] : HAND_FAN.rest[i] + (f.spread ?? 0) * HAND_FAN.spread[i]);
}

/**
 * HAND_SIDE: the left hand's own fan in the same preset (rad per finger: index, middle, ring, pinky; + toward the thumb), so two
 * hands in one preset don't read as twins (critic r12/r13: "Felix's two palms flat and twinned", 01-felix-listens, the 19 dawn
 * OTS). Fans only: a fan turns in the palm's plane, so a hand resting on the table keeps its fingertips' heights (curls on one
 * side pushed fingertips into the laptop, 16 56.75, 19 5.38). On every pose, grips included (a branch made a snap)
 */
export const HAND_SIDE = { fan: [0.07, 0.03, -0.04, -0.11] };
/** a pose with HAND_SIDE's fan (the left hand's) */
export function sideFingers(f: FingerPose): FingerPose {
  // (on every pose, grips too: skipped for a grip or a blend into one, the fan switched on in one sub-frame as the hand let go,
  // an 8.5 px snap, 01 at 97.83)
  return { ...f, fan: [0, 1, 2, 3].map((i) => fanOf(f, i) + HAND_SIDE.fan[i]) };
}

/**
 * FINGER_WAVE (anim-r1; `&toyoff=fingerwave`): a free hand's fingers don't move as one block (critic r17, 01's glass: "the free
 * hand's fingers move as one block"). Through a blend between two finger poses each finger runs `step` of the blend behind the
 * one before it, from the index to the pinky (each finger's share u·(1 + 3·step) − i·step): the index leads a hand opening into a
 * gesture and the pinky leads it closing back (the blend runs back down), a ripple of about half a frame a finger at the
 * strokes' speed. The ends are the poses themselves, and a grip (a wrap) blends as one, so nothing changes where a hand holds a
 * thing. (At 0.1 each finger ran its part 1.3x as fast and two fast strokes' fingers strobed 3.1-3.5 px between sub-frames,
 * 01 at 57.63 and 04 at 3.97, the QA; at 0.06 they run 1.18x)
 */
export const FINGER_WAVE = { step: 0.06 };
/** blend two finger poses (a wrapped pose blends by its solved joints, and every pose by its fingers' fans); `wave` > 0 runs
 *  each finger that share of the blend behind the one before it (FINGER_WAVE), never into or out of a wrap */
export function mixFingers(a: FingerPose, b: FingerPose, u: number, wave = 0): FingerPose {
  const L = (x = 0, y = 0) => x + (y - x) * u;
  const wv = wave > 0 && !a.wrap && !b.wrap ? wave : 0;
  // (outside 0..1, a strike's overshoot, every finger as the blend)
  const ui = (i: number) => (wv > 0 && u > 0 && u < 1 ? Math.min(1, Math.max(0, u * (1 + 3 * wv) - i * wv)) : u);
  const Li = (i: number, x = 0, y = 0) => x + (y - x) * ui(i);
  const pk = (f: FingerPose) => f.curl[3] ?? (f.curl[2] ?? 0) + HAND_CASCADE.pinky;
  const ra = a.wrap ? resolve(a) : null, rb = b.wrap ? resolve(b) : null;
  const o: FingerPose = {
    curl: [Li(0, a.curl[0], b.curl[0]), Li(1, a.curl[1], b.curl[1]), Li(2, a.curl[2], b.curl[2]), Li(3, pk(a), pk(b))],
    tip: L(a.tip ?? 0.85, b.tip ?? 0.85),
    spread: L(a.spread, b.spread),
    thumb: L(ra ? ra.thumb : a.thumb, rb ? rb.thumb : b.thumb),
    thumbCurl: L(ra ? ra.thumbCurl : (a.thumbCurl ?? 0.2), rb ? rb.thumbCurl : (b.thumbCurl ?? 0.2)),
    cascade: L(a.cascade ?? HAND_CASCADE.each, b.cascade ?? HAND_CASCADE.each),
    fan: [0, 1, 2, 3].map((i) => Li(i, fanOf(a, i), fanOf(b, i))),
  };
  if (a.wrist || b.wrist) o.wrist = [L(a.wrist?.[0], b.wrist?.[0]), L(a.wrist?.[1], b.wrist?.[1])];
  if (a.joints || b.joints || ra || rb) {
    const ja = (ra ?? resolve(a)).J, jb = (rb ?? resolve(b)).J;
    o.joints = ja.map((r, i) => r.map((x, k) => Li(i, x, jb[i][k])));
  }
  // (a thumb turned or bent on its own, a wrap's: blend the turns and the bends themselves)
  const rta = ra ?? (a.thumbRot || a.thumbJoints ? resolve(a) : null), rtb = rb ?? (b.thumbRot || b.thumbJoints ? resolve(b) : null);
  if (rta?.thumbRot || rtb?.thumbRot || rta?.thumbJ || rtb?.thumbJ) {
    const ta = thumbOf(rta ?? resolve(a)), tb = thumbOf(rtb ?? resolve(b));
    const O = ta.O.slerp(tb.O, u);
    o.thumbRot = [O.x, O.y, O.z, O.w];
    o.thumbJoints = [L(ta.b[0], tb.b[0]), L(ta.b[1], tb.b[1])];
  }
  return o;
}

/**
 * finger presets (rad). The relaxed hands cascade (each finger from the index a little more curled), the thumb rests
 * along the index's side, never in line with the fingers (Pixar's hands: no two fingers alike, no mittens).
 */
export const HANDS = {
  // (the relaxed and resting hands cascade from the index, the least curled, to the pinky, the most, the pinky fanned off;
  // the resting hand's wrist turns toward the pinky, in the plane of the surface it lies on, so its fingertips stay at the
  // height they were posed at. A break on the relaxed hand (flexed 0.1-0.2, or toward the pinky) pushed June's two hands
  // 1.1-1.4 cm into each other as they came together over the laptop, 16 at 20.5 and 22.0-22.1 (the QA's self): acting can
  // set `wrist` on a relaxed hand where the hands are apart)
  relaxed: { curl: [0.22, 0.4, 0.56, 0.76], tip: 0.95, spread: 0.06, thumb: 0.18, thumbCurl: 0.22, fan: [0.035, 0, -0.05, -0.15] },
  flat: { curl: [0.05, 0.06, 0.08, 0.12], tip: 0.3, spread: 0.1, thumb: 0.0, thumbCurl: 0.06, fan: [0.08, 0, -0.06, -0.2] },
  rest: { curl: [0.16, 0.3, 0.44, 0.62], tip: 0.8, spread: 0.06, thumb: 0.12, thumbCurl: 0.2, fan: [0.035, 0, -0.05, -0.14], wrist: [0, -0.1] },
  // (the index curled down onto the thumb's tip, tip by tip; the others lifted in a stepped fan above the meeting, so a page
  // pinched there passes under them: the old pinch's middle, ring and pinky curled through it, the letter through Felix's
  // fist, critic r2)
  pinch: { curl: [1.0, 0.55, 0.4, 0.25], tip: 0.7, spread: 0.12, thumb: 0.75, thumbCurl: 0, joints: [[1.0, 0.665, 0.434], [0.55, 0.47, 0.307], [0.4, 0.38, 0.248], [0.25, 0.261, 0.17]] },
  // (the thumbs of wrap, fist and point lie on the curled fingers, not through them: the QA's finger-through, 8-17 mm)
  wrap: { curl: [0.98, 1.04, 1.1, 1.16], tip: 0.85, spread: 0.0, thumb: 0.55, thumbCurl: 0.8 },
  fist: { curl: [1.45, 1.52, 1.58, 1.62], tip: 1.15, spread: 0.0, thumb: -0.2, thumbCurl: 0.6 },
  point: { curl: [0.02, 1.4, 1.48, 1.55], tip: 1.0, spread: 0.0, thumb: 0.35, thumbCurl: 0.25 },
  // (the open hand of a gesture: the index straightest and apart toward the thumb, the middle and ring together a little more
  // curled, the pinky curled most and fanned off: spread evenly in one plane it read as a starfish, critic r8: 16 at 22.5-24)
  // (run 3: each finger's joints its own, so the tips step down from the index to the pinky instead of lying in one plane:
  // the index nearly straight, the middle a soft bend, the ring and pinky curled more at the middle joint, critic r11-r13)
  open: { curl: [0.04, 0.1, 0.17, 0.3], tip: 0.55, spread: 0.2, thumb: 0.1, thumbCurl: 0.14, fan: [0.2, 0.02, -0.07, -0.34], joints: [[0.02, 0.05, 0.03], [0.1, 0.16, 0.08], [0.16, 0.3, 0.16], [0.26, 0.42, 0.24]] },
  carry: { curl: [0.38, 0.45, 0.52, 0.6], tip: 0.5, spread: 0.04, thumb: 0.1, thumbCurl: 0.1 },
  phone: { curl: [0.5, 0.6, 0.7, 0.82], tip: 0.6, spread: 0.0, thumb: 0.2, thumbCurl: 0.15 },
  // (the rub's hand lies against the face, perform.ts RUB: curled or fanned more, its fingertips and pinky sank into the brow and
  // the temple, 16 45.6-46.1; a Pixar rub, the fingertips on the brow and the palm off it, needs the hand set off the face)
  rub: { curl: [0.22, 0.3, 0.36, 0.46], tip: 0.4, spread: 0.05, thumb: 0.05, thumbCurl: 0.1 },
  // (a hand to the brow, Pixar's way (critic r10: "a flat paddle with straight fingers, held like a salute", 16 at 45.75): the
  // knuckles curled so the fingertips reach the brow while the palm arches off the skin, a stepped fan, the thumb out to the
  // temple, the wrist cocked back; set the hand ~2 cm further off the face than the flat rub (perform.ts RUB.fwd))
  brow: { curl: [0.62, 0.68, 0.74, 0.82], tip: 0.5, spread: 0.1, thumb: -0.3, thumbCurl: 0.25, fan: [0.12, 0.02, -0.08, -0.2], wrist: [-0.25, 0] },
  // (a page held up to read, the way a hand holds a sheet (character.ts GRIPS.page): the fingers together along its back, each
  // knuckle curled until its pad rests on the page's plane (hand y -0.011, solved on handCapsules), the pinky lifted a little off
  // it; the thumb comes under the palm below the page's corner and lies up its front, its pad on the page (its turn aims the
  // metacarpal 0.9 rad under the palm, 0.3 toward the fingers, the pad toward the page; its joints bent 0.7 and 0.5 so the rest
  // curves along it). Fanned like an open hand it read as a hand raised in front of the page, not holding it. HANDS.pinch held the page 3.1 cm off the palm, touching only the thumb's and
  // the index's tips, so from behind it read as an open hand under a floating sheet, critic r12, 01 at 0.6-3.5)
  page: { curl: [0.15, 0.14, 0.135, 0.06], joints: [[0.15, 0.038, 0.023], [0.14, 0.042, 0.025], [0.135, 0.047, 0.028], [0.06, 0.03, 0.02]], fan: [0.0, 0, -0.02, -0.06], thumbRot: [-0.0526, 0.4, -0.7328, 0.548], thumbJoints: [0.7, 0.5] },
  // (the page hold's thumb slid off the page's side edge, still in front of its plane: the way from HANDS.page to pageLay
  // without the thumb passing through the paper (the metacarpal aimed 0.9 rad out instead of 0.3 in))
  pageOut: { curl: [0.15, 0.14, 0.135, 0.06], joints: [[0.15, 0.038, 0.023], [0.14, 0.042, 0.025], [0.135, 0.047, 0.028], [0.06, 0.03, 0.02]], fan: [0.0, 0, -0.02, -0.06], thumbRot: [-0.3908, 0.7078, -0.5502, 0.2087], thumbJoints: [1.1, 0] },
  // (a page laid on a table (or taken off it): the same fingers on it, the thumb out to the side in the palm's plane, above the
  // page, so nothing of the hand is under the paper as it lands: under it, the old pinch's thumb and index went 1.6 cm into the
  // table as Felix laid the letter down, 19 at 37.42)
  pageLay: { curl: [0.15, 0.14, 0.135, 0.06], joints: [[0.15, 0.038, 0.023], [0.14, 0.042, 0.025], [0.135, 0.047, 0.028], [0.06, 0.03, 0.02]], fan: [0.0, 0, -0.02, -0.06], thumbRot: [-0.4018, 0.129, -0.103, 0.9007], thumbJoints: [0.05, 0.1] },
} satisfies Record<string, FingerPose>;

// ------------------------------------------------------------------ the sculpt
/** a primitive placed in a frame (centre, turn) */
const placed = (f: SDF, c: THREE.Vector3, q: THREE.Quaternion) => xform(f, new THREE.Matrix4().compose(c, q, new THREE.Vector3(1, 1, 1)));

/**
 * HAND_SHAPE: the sculpt's details (sculpt units, × each finger's r where noted): the knuckle heads on the back of the
 * palm (offset up, radius), the middle knuckles' bumps, the finger pads (along the end segment, down, radii), the palm's
 * hollow (depth) and the blends (palm into the fingers, the thumb's root into the palm, between segments)
 */
const HAND_SHAPE = { knuckleUp: 0.4, knuckleR: 0.8, pipUp: 0.16, pipR: 0.7, padAt: 0.52, padDown: 0.2, padR: [0.82, 0.66, 0.52] as V3, hollow: 0, kPalm: 0.0085, kThumb: 0.0095, kSeg: 0.0022 };

/**
 * HAND_WRIST: the wrist is a ball at the hand's pivot (the hand frame's origin, the forearm's end), radius `r` (sculpt units),
 * widening into the heel of the palm (a round cone to `heelR` at `heelZ`). A ball about the pivot stays where it is however
 * the wrist bends, so a bare forearm ending in the same ball (sculpt.ts armsPiece: FORE_WRIST) meets the hand without a gap or
 * a step in any pose: a narrow wrist between the forearm's taper and the hand. (a round stub, 0.0195 back to z -0.04, met
 * Felix's untapered forearm end-on in a ring: "a paw on a stump", critic r2; and the narrower wrist reads the hand's width)
 */
export const HAND_WRIST = { r: 0.0158, heelR: 0.0178, heelZ: 0.013 };
/** the palm's pads underneath: the heel pad's (under the pinky), the pad along the knuckles' and the palm's middle fill's centres (y, hand space) and their depths (m) */
const PALM_PADS = { heelY: -0.0032, heelR: 0.006, knuckleY: -0.0036, knuckleR: 0.0052, fillY: -0.0052, fillR: 0.0055 };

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
  // the wrist: a ball at the pivot, widening into the heel (HAND_WRIST): the round cone's start IS that ball (a sphere added
  // on top of it, the same surface, drew a ragged seam across every hand's heel where the two fields traded places)
  add(cone([0, 0, 0], [0, -0.0004, HAND_WRIST.heelZ], HAND_WRIST.r, HAND_WRIST.heelR), 0, 0);
  const zc = P.len * 0.5 + 0.002;
  add(box([0, -0.0004, zc], [(P.w + P.heel) * 0.5 - 0.001, P.th, P.len * 0.5 - 0.001], P.th * 0.9), 0, H.kPalm);
  add(ellipsoid([0.0005, 0.0016, P.len * 0.66], [P.w + 0.0015, P.th + 0.0012, P.len * 0.4]), 0, H.kPalm);
  // (the pads soft and low, PALM_PADS: standing 3-4 mm proud all round, they ringed the palm's middle into a dish with a hard
  // oval rim, the director at 6a130761; the middle filled to just under them, so the palm reads nearly flat)
  add(ellipsoid([-0.0132, PALM_PADS.heelY, 0.019], [0.0088, PALM_PADS.heelR, 0.0165]), 0, H.kPalm);
  add(ellipsoid([-0.001, PALM_PADS.knuckleY, P.len * 0.84], [P.w * 0.95, PALM_PADS.knuckleR, 0.0078]), 0, H.kPalm * 0.8);
  add(ellipsoid([0.001, PALM_PADS.fillY, P.len * 0.52], [0.014, PALM_PADS.fillR, 0.019]), 0, H.kPalm);
  // the knuckle heads on the back, a soft row of bumps
  FINGERS.forEach((f) => add(sphere([f.x, f.y + f.r * H.knuckleUp, f.z - 0.0012], f.r * H.knuckleR), 0, H.kSeg * 1.8));
  // the thumb's root: its metacarpal and the pad under it, blended broadly into the palm (the web between thumb and index)
  {
    const c = caps.find((q) => q.bone === 13)!;
    add(cone(arr(c.a), arr(c.b), THUMB.r[0], THUMB.r[1]), 13, H.kThumb);
  }
  // the palm's hollow (none at hollow 0: a Pixar palm is nearly flat, its pads soft)
  if (H.hollow > 0) T0.sub(ellipsoid([0.0012, -0.0105 - 0.0045 + H.hollow, P.len * 0.56], [0.012, 0.0045, 0.015]), 0.008);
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
