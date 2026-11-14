import * as THREE from 'three';
import { cone, ellipsoid, box, sphere, xform, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged, meshSparse } from '../../heroes/qz-puppets-mesh.ts';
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
export const THUMB = { root: [0.016, -0.004, 0.0075] as V3, dir: [0.52, -0.46, 0.72] as V3, l: [0.0205, 0.017, 0.0148] as [number, number, number], r: [0.0082, 0.0073, 0.0067, 0.0056].map((x) => x * FINGER_SLIM.r) as [number, number, number, number], bend: [0.12, 0.18] as [number, number] };
/** each finger's radius along it (× r): the knuckle, the middle and end joints, the tip (a finger tapers, never a sausage) */
export const HAND_TAPER = [1, 0.88, 0.76, 0.6];
/**
 * the bind curl of every finger's knuckle, middle and end joints (rad): a nearly straight finger with a little of the relaxed
 * hand's curl, so every pose is within reach of it. (anim-r3: it was 0.22, 0.3, 0.18: sculpted that curled, a finger held
 * straight, a point's or an open hand's, kept the creases of its bind's bends as notches along it, a gnarled stick in outline;
 * the straight and nearly straight fingers are the ones the lens sees, a fist hides its own)
 */
export const BIND_CURL: [number, number, number] = [0.1, 0.14, 0.08];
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
 * anim-r3: the fan narrower (it was 0.32, 0.06, -0.2, -0.6): with the anatomical fingers that wide a fan splayed them round the
 * glass like a starfish's arms; the reference's hand round its glass (ref_089) keeps them near each other, each a little lower
 * than the one before, the pinky a little apart.
 * (the four fingers wrapped alike with the thumb along the top of the cup read as "a bunch of bananas", critic r2: and the
 * thumb's own opposition, a roll under the palm, could only lay it up the side of the cup, into it: 01's glass, 16's mug)
 */
export const HAND_WRAP = {
  reach: 1.7,
  press: 0.0003,
  fan: [0.2, 0.04, -0.12, -0.36] as [number, number, number, number],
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
 * r3:acting4 PAGE GRIP (perform.ts LETTER_GRIP, `&toyoff=lettergrip`): a sheet GRIPPED at its corner, not lying on an open
 * hand. The hand is hinged back about the page's bottom edge through the grip's corner (`corner` hand x, z; `plane` hand y:
 * character.ts PAGE_GRIP) by `tilt` rad, so the knuckles stand off the page's back, and each finger curls round until its pad
 * is back on the paper (the knuckle solved, the middle and end joints set from the tilt); the thumb turns with the page, so
 * it still lies up its front. `turn` is the page's turn in the hand (PAGE_GRIP.turn; the second hand's is LETTER_TWO.turn).
 * At tilt 0 it is HANDS.page (its joints land within a degree of that preset's: `pad` 3.8 mm is its pads' height).
 */
export function pageGripFingers(corner: number[], plane: number, turn: number, tilt: number): FingerPose {
  const P = new THREE.Vector3(corner[0], plane, corner[1]);
  const e = new THREE.Vector3(-Math.cos(turn), 0, Math.sin(turn));
  const n = new THREE.Vector3(0, 1, 0).applyAxisAngle(e, -tilt);
  const pad = 0.0038;
  const base = HANDS.page;
  const joints = FINGERS.map((f, i) => {
    const b = base.joints![i];
    const j2 = b[1] + 0.62 * tilt, j3 = b[2] + 0.4 * tilt;
    const dist = (j1: number) => {
      const tip = new THREE.Vector3(f.x, f.y, f.z);
      let a = 0;
      [j1, j2, j3].forEach((j, k) => {
        a += j;
        tip.y -= f.l[k] * Math.sin(a);
        tip.z += f.l[k] * Math.cos(a);
      });
      return n.dot(tip.sub(P));
    };
    let lo = 0, hi = 1.7;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (dist(mid) > pad) lo = mid;
      else hi = mid;
    }
    return [hi, j2, j3];
  });
  const q = new THREE.Quaternion().setFromAxisAngle(e, -tilt).multiply(new THREE.Quaternion(base.thumbRot![0], base.thumbRot![1], base.thumbRot![2], base.thumbRot![3]));
  return { curl: joints.map((j) => j[0]), joints, fan: base.fan, thumbRot: [q.x, q.y, q.z, q.w], thumbJoints: base.thumbJoints };
}

/**
 * a thumb's root turn (FingerPose.thumbRot) from where its metacarpal points and which way its pad faces (hand space, right
 * hand): presets say "out to the side in the palm's plane, pad down" in those words instead of a hand-found quaternion
 */
export function thumbAim(dir: V3, pad: V3): number[] {
  const dT = v(dir).normalize();
  const n = v(pad).normalize();
  const fT = n.addScaledVector(dT, -n.dot(dT)).normalize();
  const aT = new THREE.Vector3().crossVectors(dT, fT);
  const dB = v(THUMB.dir).normalize();
  const aB = thumbAxis();
  const fB = new THREE.Vector3().crossVectors(aB, dB);
  const O = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dT, fT, aT)).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dB, fB, aB)).invert());
  return [O.x, O.y, O.z, O.w];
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
  // (anim-r3: a hand lying on a table. The knuckles stay up and each finger arcs down from them to its pad on the wood, the
  // index the straightest, so the palm arches between the heel and the fingertips (never a flat paddle); the thumb lies out to
  // the side in the palm's plane, its pad on the wood, where the lens sees it: under the palm, as a relaxed thumb hangs, it
  // was the lowest point of the hand and stood the hand up on it. The pads' undersides are at the heel pad's, PALM.rod)
  table: { curl: [0.02, 0.04, 0.06, 0.1], joints: [[0.02, 0.2, 0.14], [0.04, 0.23, 0.16], [0.06, 0.26, 0.17], [0.1, 0.25, 0.17]], fan: [0.1, 0.01, -0.07, -0.2], thumbRot: thumbAim([0.6, -0.03, 0.8], [-0.25, -1, 0.1]), thumbJoints: [0.16, 0.22] },
  // r3:acting3 (the hand lying on a table with its fingers loosely together, not fanned: at HANDS.table's fan both hands
  // of a seated rest read as starfish, 01 at 52-92; the joints, and so the pads' height on the wood, are HANDS.table's)
  tableSoft: { curl: [0.02, 0.04, 0.06, 0.1], joints: [[0.02, 0.2, 0.14], [0.04, 0.23, 0.16], [0.06, 0.26, 0.17], [0.1, 0.25, 0.17]], fan: [0.045, 0.005, -0.035, -0.1], thumbRot: thumbAim([0.6, -0.03, 0.8], [-0.25, -1, 0.1]), thumbJoints: [0.16, 0.22] },
  // (the index curled down onto the thumb's tip, tip by tip; the others lifted in a stepped fan above the meeting, so a page
  // pinched there passes under them: the old pinch's middle, ring and pinky curled through it, the letter through Felix's
  // fist, critic r2)
  pinch: { curl: [1.0, 0.55, 0.4, 0.25], tip: 0.7, spread: 0.12, thumb: 0.75, thumbCurl: 0, joints: [[1.0, 0.665, 0.434], [0.55, 0.47, 0.307], [0.4, 0.38, 0.248], [0.25, 0.261, 0.17]] },
  // (the thumbs of wrap, fist and point lie on the curled fingers, not through them: the QA's finger-through, 8-17 mm)
  wrap: { curl: [0.98, 1.04, 1.1, 1.16], tip: 0.85, spread: 0.0, thumb: 0.55, thumbCurl: 0.8 },
  fist: { curl: [1.42, 1.49, 1.55, 1.59], tip: 1.06, spread: 0.0, thumb: -0.2, thumbCurl: 0.6 },
  point: { curl: [0.02, 1.38, 1.46, 1.53], tip: 0.96, spread: 0.0, thumb: 0.35, thumbCurl: 0.25 },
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
/** a primitive wider (sx) or deeper (sy) than it was drawn, about its own frame's origin (a finger a little wider than deep) */
const squash = (f: SDF, sx: number, sy: number): SDF => {
  const k = Math.min(sx, sy, 1);
  const g: SDF = (x, y, z) => f(x / sx, y / sy, z) * k;
  if (f.bb) g.bb = [[f.bb[0][0] * sx, f.bb[0][1] * sy, f.bb[0][2]], [f.bb[1][0] * sx, f.bb[1][1] * sy, f.bb[1][2]]];
  return g;
};
/** a frame's turn from its three axes */
const basisQ = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

/**
 * HAND_STYLE (anim-r3): whose hand it is. One skeleton for everyone (the bones, the presets, the grips and the QA's capsules are
 * the same hand); the surface is each character's own, baked as that character's `hand` and `nails` pieces:
 *   r        every finger's and the thumb's thickness (×)
 *   wide     a finger's width over its depth in the sculpt (before `broad`)
 *   broad    the whole hand's width (×): the hand frame's X scale (character.ts), so the knuckles stand that much further apart
 *            and every finger is that much wider than deep; the wrist's ball is drawn 1/broad as wide, so it stays the round
 *            ball the forearm ends in. June's is narrower than Felix's, not only smaller. Never over 1: the contacts and the
 *            QA's solids are the skeleton's at broad 1, and at 1.07 Felix's hand round the glass stood 3 mm lower, into the
 *            table (the QA's penetration, 01 at 97.0)
 *   tip      the fingertip's radius over the finger's (the taper's end: lower is a slender, pointed tip)
 *   square   the fingertip's end: 0 a round tip, 1 a broad, flat-ended one (wider than deep, blunt)
 *   palm     the palm's width (×, the surface only)
 *   knuckle  the knuckle heads' size on the back of the hand (×)
 *   pad      the pads under the fingers and the palm (×: a softer, fuller hand)
 *   nail     the nail plates: `w` the half angle round the finger they cover (rad), `root` where they start along the end
 *            segment (of its length), `past` how far past the end segment's tip point they run (of the tip's radius; the tip's
 *            round end is 1), `free` a free edge standing past the fingertip (sculpt units), `oval` the far corners rounded in
 *            (0 a square end, 1 an almond)
 * June's hands are slender with tapered tips and longer oval nails; Felix's broader, the fingers thicker with blunt square
 * tips and short square nails (the reference's closes, ref_017 and ref_021). Okafor's are Felix's a little heavier; Ada's a
 * child's: short soft fingers, small round nails.
 */
export interface HandStyle {
  r: number;
  wide: number;
  broad: number;
  tip: number;
  square: number;
  palm: number;
  knuckle: number;
  pad: number;
  nail: { w: number; root: number; past: number; free: number; oval: number };
}
export type HandWho = 'june' | 'felix' | 'okafor' | 'ada';
export const HAND_STYLE: Record<HandWho, HandStyle> = {
  june: { r: 0.94, wide: 1.0, broad: 0.95, tip: 0.6, square: 0.1, palm: 1.0, knuckle: 0.85, pad: 0.95, nail: { w: 0.8, root: 0.36, past: 0.62, free: 0.0005, oval: 0.75 } },
  felix: { r: 1.08, wide: 1.0, broad: 1, tip: 0.72, square: 0.8, palm: 1.0, knuckle: 1.1, pad: 1.05, nail: { w: 0.84, root: 0.42, past: 0.45, free: 0, oval: 0.25 } },
  okafor: { r: 1.0, wide: 1.0, broad: 1, tip: 0.74, square: 0.8, palm: 1.0, knuckle: 1.15, pad: 1.1, nail: { w: 0.84, root: 0.44, past: 0.42, free: 0, oval: 0.25 } },
  ada: { r: 1.0, wide: 1.0, broad: 1, tip: 0.68, square: 0.3, palm: 1.0, knuckle: 0.7, pad: 1.1, nail: { w: 0.78, root: 0.42, past: 0.5, free: 0, oval: 0.6 } },
};

/**
 * HAND_SHAPE: the sculpt's details (sculpt units, × each finger's r where noted).
 *   the fingers   `jointUp`, `jointR` the soft heads of the middle and end joints on the back (a flattened ball at the joint: the
 *                 finger keeps its width through the joint, never a string of beads), `pad` the pads under each segment [how far
 *                 along it, how far under the bone, half width, half depth, half length (× the segment's)] (the creases between
 *                 them are the joints), `pulp` the fingertip's pad the same way
 *   the palm      `edge` its edges' rounding, `top` the back's height at the middle and how far it falls to the thumb's and the
 *                 pinky's sides, `bot` its underside before the pads, `knuckleUp`, `knuckleR` the knuckle heads on the back,
 *                 `tendon` the soft ridges from the knuckles back toward the wrist (radius; 0 none)
 *   the blends    palm into the fingers (the webs), the thumb's root into the palm, between a finger's segments (next to none:
 *                 two segments share the ball at their joint, and a soft blend of the two swelled every joint into a bead),
 *                 a pad into its segment, a joint's head, a knuckle's head into the back of the hand
 */
const HAND_SHAPE = {
  jointUp: 0.08, jointR: [0.96, 0.96, 0.8] as V3,
  pad: [[0.5, 0.24, 0.82, 0.74, 0.42], [0.5, 0.22, 0.82, 0.76, 0.42]],
  pulp: [0.5, 0.2, 0.86, 0.66, 0.5],
  edge: 0.0058, top: [0.0086, 0.0012, 0.0032] as V3, bot: -0.0082, knuckleUp: 0.3, knuckleR: 0.84, tendon: 0.004,
  kPalm: 0.0085, kThumb: 0.0095, kSeg: 0.0005, kPad: 0.0016, kJoint: 0.001, kKnuckle: 0.004,
};

/**
 * HAND_WRIST: the wrist is a ball at the hand's pivot (the hand frame's origin, the forearm's end), radius `r` (sculpt units),
 * widening into the heel of the palm (a round cone to `heelR` at `heelZ`). A ball about the pivot stays where it is however
 * the wrist bends, so a bare forearm ending in the same ball (sculpt.ts armsPiece: FORE_WRIST) meets the hand without a gap or
 * a step in any pose: a narrow wrist between the forearm's taper and the hand. (a round stub, 0.0195 back to z -0.04, met
 * Felix's untapered forearm end-on in a ring: "a paw on a stump", critic r2; and the narrower wrist reads the hand's width)
 */
export const HAND_WRIST = { r: 0.0158, heelR: 0.0178, heelZ: 0.013 };
/**
 * the palm's pads underneath (hand space; centre, half sizes): the heel pad under the pinky (the hypothenar), a mound under each
 * knuckle (`z` from the knuckle), and the thumb's mound (the thenar: along the thumb's metacarpal, `at` of the way up it, `in` toward the palm's middle,
 * `down` under it; on the thumb's bone, so it moves with the thumb). Their undersides sit at the palm's rods' (PALM.rod: what
 * rests on a table); the palm's middle between them is a soft hollow, never a dish
 */
const PALM_PADS = {
  heel: { c: [-0.0126, -0.0038, 0.0195] as V3, r: [0.0086, 0.0066, 0.017] as V3 },
  mound: { y: -0.0042, z: -0.0065, r: [0.0062, 0.005, 0.0082] as V3 },
  thenar: { at: 0.5, in: 0.0045, down: 0.0012, r: [0.0098, 0.0086, 0.0168] as V3 },
};

const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
/** the knuckle line's z at a hand x (the arc the four knuckles lie on) */
const knuckleZ = (x: number) => 0.0496 - 12 * (x - 0.004) * (x - 0.004);
/**
 * the palm's body: a rounded slab from the wrist to the knuckles' arc, wider at the knuckles than at the heel, its back highest
 * over the index's and middle's bones and falling to the pinky's side, a little thicker at the heel than at the knuckles
 */
function palmBody(st: HandStyle): SDF {
  const P = PALM, H = HAND_SHAPE;
  const rc = H.edge;
  const f = (x: number, y: number, z: number) => {
    const s = Math.max(0, Math.min(1.1, z / P.len));
    const w0 = P.heel + 0.0008, w1 = P.w - 0.0006;
    const w = (w0 + (w1 - w0) * smooth01(s)) * st.palm;
    const xn = Math.max(-1.2, Math.min(1.2, x / w));
    const top = H.top[0] - (x < 0 ? H.top[2] : H.top[1]) * xn * xn - 0.001 * (1 - s);
    const bot = H.bot - 0.0012 * (1 - s);
    const qx = Math.abs(x) - w + rc, qy = Math.max(y - top, bot - y) + rc, qz = Math.max(0.0035 - z, z - knuckleZ(x) - 0.0008) + rc;
    const ax = qx > 0 ? qx : 0, ay = qy > 0 ? qy : 0, az = qz > 0 ? qz : 0;
    return Math.sqrt(ax * ax + ay * ay + az * az) + Math.min(Math.max(qx, qy, qz), 0) - rc;
  };
  return Object.assign(f, { bb: [[-0.032, -0.016, -0.004], [0.032, 0.016, 0.058]] as [V3, V3] });
}

/** the thumb's phalanges: broader than deep (width ×, depth ×) */
const THUMB_FLAT = [1.1, 0.92];
/** the thumb tip's radius in a style (it tapers less than a finger's) */
const thumbTipR = (st: HandStyle) => THUMB.r[3] * st.r * (0.8 + 0.3 * st.tip);
/** each digit's end segment as a frame: its joint, its length, its radii there and at the tip, and its axes (along it, its back, its side) */
function tipFrames(st: HandStyle) {
  const B = bindHand();
  const out: { bone: number; o: THREE.Vector3; l: number; r0: number; r1: number; along: THREE.Vector3; up: THREE.Vector3; lat: THREE.Vector3 }[] = [];
  FINGERS.forEach((f, i) => {
    const b = 3 + i * 3;
    const q = B.rot[b];
    out.push({ bone: b, o: B.piv[b], l: f.l[2], r0: f.r * st.r * HAND_TAPER[2], r1: f.r * st.r * st.tip, along: Z.clone().applyQuaternion(q), up: Y.clone().applyQuaternion(q), lat: X.clone().applyQuaternion(q) });
  });
  const along = v(THUMB.dir).normalize().applyQuaternion(B.rot[15]);
  const ax = thumbAxis();
  const up = new THREE.Vector3().crossVectors(along, ax).normalize();
  out.push({ bone: 15, o: B.piv[15], l: THUMB.l[2], r0: THUMB.r[2] * st.r, r1: thumbTipR(st), along, up, lat: new THREE.Vector3().crossVectors(up, along).normalize() });
  return out;
}

/** the hand (keep: only the primitives on these bones, for the occlusion each finger gets from its own chain: HAND_AO) */
export function handField(st: HandStyle = HAND_STYLE.june, keep?: (bone: number) => boolean): Tagged {
  const T0 = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.13], 0.008);
  const add = (f: SDF, bone: number, k: number) => (keep && !keep(bone) ? f : T0.add(f, bone, k, 0));
  const B = bindHand();
  const H = HAND_SHAPE;
  const P = PALM;
  // ---- the four fingers: each segment a tapered round cone a little wider than deep, its pad underneath; a soft head at the
  // middle and end joints; the fingertip tapered (June) or blunt (Felix), its pulp underneath
  FINGERS.forEach((f, i) => {
    const b0 = 1 + i * 3;
    const r = f.r * st.r;
    const rr = [r * HAND_TAPER[0], r * HAND_TAPER[1], r * HAND_TAPER[2], r * st.tip];
    for (let k = 0; k < 3; k++) {
      const o = B.piv[b0 + k], q = B.rot[b0 + k], l = f.l[k];
      add(placed(squash(cone([0, 0, 0], [0, 0, l], rr[k], rr[k + 1]), st.wide, 1), o, q), b0 + k, H.kSeg);
      if (k > 0) {
        // the joint's head: a flattened ball on the back of the joint (on the segment before it)
        const up = Y.clone().applyQuaternion(B.rot[b0 + k - 1]);
        add(placed(ellipsoid([0, 0, 0], [rr[k] * H.jointR[0] * st.wide, rr[k] * H.jointR[1], rr[k] * H.jointR[2]]), o.clone().addScaledVector(up, rr[k] * H.jointUp), B.rot[b0 + k - 1]), b0 + k - 1, H.kJoint);
      }
      const pd = k < 2 ? H.pad[k] : H.pulp;
      const rm = (rr[k] + rr[k + 1]) * 0.5;
      const c = o.clone().addScaledVector(Z.clone().applyQuaternion(q), l * pd[0]).addScaledVector(Y.clone().applyQuaternion(q), -rm * pd[1] * st.pad);
      add(placed(ellipsoid([0, 0, 0], [rm * pd[2] * st.wide, rm * pd[3] * st.pad, l * pd[4]]), c, q), b0 + k, H.kPad);
    }
    if (st.square > 0) {
      // a blunt tip: the end broader than deep, its far end flat-ish
      const q = B.rot[b0 + 2];
      const c = B.piv[b0 + 2].clone().addScaledVector(Z.clone().applyQuaternion(q), f.l[2] * 0.86);
      add(placed(ellipsoid([0, 0, 0], [rr[3] * (1 + 0.12 * st.square) * st.wide, rr[3] * (1 - 0.06 * st.square), rr[3] * (1.0 + 0.1 * st.square)]), c, q), b0 + 2, H.kJoint);
    }
  });
  // ---- the thumb's two phalanges (its metacarpal is in the mound, below): broader and flatter than a finger, a full pad
  {
    const ax = thumbAxis();
    const d1 = v(THUMB.dir).normalize();
    const tr = [THUMB.r[1] * st.r, THUMB.r[2] * st.r, thumbTipR(st)];
    for (let k = 1; k < 3; k++) {
      const q = B.rot[13 + k];
      const along = d1.clone().applyQuaternion(q);
      const up = new THREE.Vector3().crossVectors(along, ax).normalize();
      const lat = new THREE.Vector3().crossVectors(up, along).normalize();
      const fq = basisQ(lat, up, along);
      const o = B.piv[13 + k], l = THUMB.l[k];
      add(placed(squash(cone([0, 0, 0], [0, 0, l], tr[k - 1], tr[k]), st.wide * THUMB_FLAT[0], THUMB_FLAT[1]), o, fq), 13 + k, H.kSeg);
      const rm = (tr[k - 1] + tr[k]) * 0.5;
      const pd = k < 2 ? [0.5, 0.22, 0.86, 0.74, 0.42] : [0.5, 0.2, 0.9, 0.68, 0.46];
      add(placed(ellipsoid([0, 0, 0], [rm * pd[2] * st.wide * THUMB_FLAT[0], rm * pd[3] * st.pad, l * pd[4]]), o.clone().addScaledVector(along, l * pd[0]).addScaledVector(up, -rm * pd[1] * st.pad), fq), 13 + k, H.kPad);
      if (k === 2) {
        add(placed(ellipsoid([0, 0, 0], [tr[1] * H.jointR[0] * st.wide * THUMB_FLAT[0], tr[1] * H.jointR[1] * THUMB_FLAT[1], tr[1] * H.jointR[2]]), o.clone().addScaledVector(up, tr[1] * H.jointUp), fq), 14, H.kJoint);
        if (st.square > 0) add(placed(ellipsoid([0, 0, 0], [tr[2] * (1 + 0.1 * st.square) * st.wide * THUMB_FLAT[0], tr[2] * (1 - 0.08 * st.square) * THUMB_FLAT[1], tr[2] * (1.0 + 0.1 * st.square)]), o.clone().addScaledVector(along, l * 0.88), fq), 15, H.kJoint);
      }
    }
  }
  // ---- the palm: the wrist's ball widening into the heel (HAND_WRIST: the round cone's start IS that ball), the body, the
  // pads underneath, the knuckle heads and the soft ridges behind them on the back
  // (the ball drawn 1/broad as wide: the hand frame's X scale, HandStyle.broad, makes it round again)
  add(squash(cone([0, 0, 0], [0, -0.0004, HAND_WRIST.heelZ], HAND_WRIST.r, HAND_WRIST.heelR), 1 / st.broad, 1), 0, 0);
  add(palmBody(st), 0, H.kPalm);
  const pp = PALM_PADS;
  add(ellipsoid(pp.heel.c, [pp.heel.r[0], pp.heel.r[1] * st.pad, pp.heel.r[2]]), 0, H.kPalm);
  FINGERS.forEach((f) => {
    const r = f.r * st.r;
    // the mound under each knuckle (the row of soft pads across the top of the palm) and the knuckle's head on the back
    add(ellipsoid([f.x * 0.96, pp.mound.y, f.z + pp.mound.z], [pp.mound.r[0], pp.mound.r[1] * st.pad, pp.mound.r[2]]), 0, H.kPalm * 0.7);
    add(sphere([f.x, f.y + r * H.knuckleUp * st.knuckle, f.z - 0.001], r * H.knuckleR * (0.85 + 0.15 * st.knuckle)), 0, H.kKnuckle);
    if (H.tendon > 0) add(cone([f.x * 0.94, f.y + 0.0026 * st.knuckle, f.z - 0.006], [f.x * 0.5, 0.0038, 0.014], H.tendon, H.tendon * 0.8), 0, H.kPalm * 0.7);
  });
  // ---- the thumb's root: its metacarpal and the mound over it (the thenar), blended broadly into the palm: the web between
  // the thumb and the index is that blend
  {
    const d = v(THUMB.dir).normalize();
    const ax = thumbAxis();
    const up = new THREE.Vector3().crossVectors(d, ax).normalize();
    const lat = new THREE.Vector3().crossVectors(up, d).normalize();
    const a = B.piv[13], b = B.piv[14];
    add(cone(arr(a), arr(b), THUMB.r[0] * st.r, THUMB.r[1] * st.r), 13, H.kThumb);
    const t = pp.thenar;
    const c = a.clone().lerp(b, t.at).add(new THREE.Vector3(-t.in, -t.down, 0));
    add(placed(ellipsoid([0, 0, 0], [t.r[0], t.r[1] * st.pad, t.r[2]]), c, basisQ(lat, up, d)), 13, H.kThumb);
  }
  return T0;
}

/** which digit a bone is on: 0 the palm, 1-4 the fingers, 5 the thumb */
export const handChain = (bone: number) => (bone === 0 ? 0 : bone <= 12 ? 1 + Math.floor((bone - 1) / 3) : 5);

// ------------------------------------------------------------------ the bake
/**
 * HAND_AO: the hand's occlusion by rays, each vertex against the palm and its own digit (its bones' chains, by its skin
 * weights): the digits are sculpted side by side and merged, and an occlusion of the whole hand darkened the grooves
 * between them; posed apart they showed as grey streaks across the backs of the fingers (Felix's knuckles on the page, 17
 * at 36 s). `rays` cosine-spread rays out to `far`, a hit nearer counting more; never under `floor`. (anim-r3: 11 rays of 15
 * steps, from 16 of 22: the new sculpt's field costs more to ask, and the bake is per character now)
 */
export const HAND_AO = { far: 0.016, rays: 11, steps: 15, hit: 0.0003, start: 0.0008, floor: 0.45 };
/** the hand's meshing cell (sculpt units), its skin weights' softness, and their softness along one digit (skinHand) */
export const HAND_BAKE = { cell: 0.00085, soft: 0.0024, softChain: 0.0036 };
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
function bakeHandAO(g: THREE.BufferGeometry, st: HandStyle) {
  const fields: SDF[] = [0, 1, 2, 3, 4, 5].map((c) => handField(st, (b) => b === 0 || handChain(b) === c).eval);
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

/**
 * the hand's skin weights (anim-r3): each vertex by how near each bone's primitives are (as bakeSkin), but only among the bones
 * of its own digit and the palm: a finger's side never follows its neighbour (two fingers touching at their roots dragged each
 * other's skin when one curled and the other stayed), so the blend along a digit can be wider (HAND_BAKE.softChain) and a joint
 * bends as a soft arc instead of a fold. A vertex of the palm blends with every digit's root as before (HAND_BAKE.soft)
 */
function skinHand(g: THREE.BufferGeometry, T: Tagged) {
  const P = g.getAttribute('position');
  const n = P.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const per = new Float32Array(NHAND);
  const prims = T.S.prims.filter((p) => !p.sub && p.bone >= 0);
  for (let i = 0; i < n; i++) {
    per.fill(1e9);
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    for (const p of prims) {
      const d = p.f(x, y, z);
      if (d < per[p.bone]) per[p.bone] = d;
    }
    let best = 0;
    for (let b = 1; b < NHAND; b++) if (per[b] < per[best]) best = b;
    const chain = handChain(best);
    const cand: [number, number][] = [];
    for (let b = 0; b < NHAND; b++) {
      if (per[b] > 1e8) continue;
      const c = handChain(b);
      // (a digit's vertex: its own chain and the palm; the palm's: every bone)
      if (chain !== 0 && c !== 0 && c !== chain) continue;
      const soft = chain !== 0 && c === chain ? HAND_BAKE.softChain : HAND_BAKE.soft;
      cand.push([b, Math.exp(-(per[b] - per[best]) / soft)]);
    }
    cand.sort((a, b) => b[1] - a[1]);
    let tot = 0;
    for (let q = 0; q < 4 && q < cand.length; q++) tot += cand[q][1];
    for (let q = 0; q < 4; q++) {
      si[i * 4 + q] = q < cand.length ? cand[q][0] : 0;
      sw[i * 4 + q] = q < cand.length ? cand[q][1] / tot : 0;
    }
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
}

/** a character's hand, meshed, skinned to HAND_BONES and its occlusion baked (hand space, right hand) */
export function buildHand(who: HandWho = 'june'): THREE.BufferGeometry {
  const st = HAND_STYLE[who];
  const T = handField(st);
  const g = meshSparse(T.eval, T.S.min, T.S.max, HAND_BAKE.cell);
  skinHand(g, T);
  bakeHandAO(g, st);
  return g;
}

// ------------------------------------------------------------------ the nails
/**
 * NAILS (anim-r3; `&toyoff=nails` hides them): a nail plate on every fingertip, a separate small mesh skinned to each digit's end
 * bone and drawn in its own slightly glossy material (NAIL_LOOK; character.ts builds it from the skin's look). Each plate is a
 * grid laid on the back of the end segment and dropped onto the hand's own surface, then lifted `lift` at its middle and sunk
 * `sink` at its sides and root, so its outline is where it comes out of the skin: set into the fingertip, never a sticker.
 * Its far edge stands `edge` thick. Its shape is each character's (HAND_STYLE.nail).
 *   nu, nv   the grid across and along
 */
export const NAILS = { nu: 10, nv: 12, lift: 0.00034, sink: 0.00045, edge: 0.0005 };
/** the nail's look over the skin's: its colour is the skin's mixed `mix` toward `tint`, with a glossier coat */
export const NAIL_LOOK = { tint: 0xffd9cf, mix: 0.42, rough: 0.3, coat: 0.55, coatRough: 0.16, sheen: 0.1 };
/** the nail colour for a skin colour (NAIL_LOOK) */
export function nailColor(skin: number) {
  return new THREE.Color(skin).lerp(new THREE.Color(NAIL_LOOK.tint), NAIL_LOOK.mix).getHex();
}

/** a character's five nail plates (hand space, right hand), skinned to the digits' end bones */
export function buildNails(who: HandWho = 'june'): THREE.BufferGeometry {
  const st = HAND_STYLE[who];
  const f = handField(st).eval;
  const N = NAILS, sn = st.nail;
  const pos: number[] = [], idx: number[] = [], si: number[] = [], sw: number[] = [];
  const e = 0.00015;
  const grad = (p: THREE.Vector3) => new THREE.Vector3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
  for (const F of tipFrames(st)) {
    const base = pos.length / 3;
    const z0 = F.l * sn.root, z1 = F.l + F.r1 * sn.past;
    const rows = N.nv + 1 + (sn.free > 0 ? 1 : 0) + 1;
    const pts: THREE.Vector3[][] = [];
    for (let j = 0; j <= N.nv; j++) {
      const vv = j / N.nv;
      // the outline: a rounded root, straight sides, the far corners rounded in by `oval`
      const wRoot = 0.5 + 0.5 * Math.sin(Math.min(1, vv / 0.3) * Math.PI * 0.5);
      const wTip = 1 - sn.oval * 0.45 * Math.pow(Math.max(0, (vv - 0.62) / 0.38), 2);
      const half = sn.w * wRoot * wTip;
      const zz = z0 + (z1 - z0) * vv;
      const row: THREE.Vector3[] = [];
      for (let i = 0; i <= N.nu; i++) {
        const un = (i / N.nu) * 2 - 1;
        const phi = un * half;
        const dir = F.lat.clone().multiplyScalar(Math.sin(phi)).addScaledVector(F.up, Math.cos(phi));
        // drop from outside the finger onto its surface along -dir
        const start = F.o.clone().addScaledVector(F.along, zz).addScaledVector(dir, F.r0 * 2.2);
        let t = 0;
        const p = start.clone();
        for (let s = 0; s < 60; s++) {
          const d = f(p.x, p.y, p.z);
          if (d < 0.00002) break;
          t += Math.max(d * 0.9, 0.00002);
          if (t > F.r0 * 2.2) break;
          p.copy(start).addScaledVector(dir, -t);
        }
        const edge = Math.max(Math.pow(Math.abs(un), 3), Math.pow(1 - Math.min(1, vv / 0.22), 2));
        const lift = N.lift * (1 - edge) - N.sink * edge;
        row.push(p.addScaledVector(grad(p), lift));
      }
      pts.push(row);
    }
    // the free edge: the last row carried on past the fingertip, then the plate's own thickness turned under
    const last = pts[pts.length - 1], prev = pts[pts.length - 2];
    if (sn.free > 0) pts.push(last.map((p, i) => p.clone().addScaledVector(p.clone().sub(prev[i]).normalize(), sn.free)));
    const end = pts[pts.length - 1];
    pts.push(end.map((p) => p.clone().addScaledVector(F.up, -N.edge).addScaledVector(F.along, -N.edge * 0.3)));
    for (const row of pts) for (const p of row) {
      pos.push(p.x, p.y, p.z);
      si.push(F.bone, 0, 0, 0);
      sw.push(1, 0, 0, 0);
    }
    const W = N.nu + 1;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < N.nu; i++) {
      const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // (the winding follows the grid: flip any plate whose normals came out facing into the finger)
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  return g;
}
