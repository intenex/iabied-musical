import * as THREE from 'three';
import { NOISE, SDF } from '../glsl/common.glsl.ts';
import { CARDS_LIGHT, LIGHT_GLSL } from './cards-light.ts';
import * as RH from './hand-real.ts';
import { bellN, bellQ } from '../kit/hand-motion.ts';

/**
 * CARDS HAND: raymarched signed-distance hands for heroes/cards.ts.
 * Internal; import Hand, HAND_POSES, mixPose and GRIP from ./cards.ts.
 *
 * One rig, four looks:
 *   'ape'   the ape-god's hand: dark umber skin engraved with warm bone rings
 *           that follow every finger, four polished gold rings (a signet on
 *           the index), a velvet sleeve with a gold-embroidered cuff
 *   'human' a modern human hand (ch3): pale engraved skin, a white shirt cuff
 *           with a button, a dark jacket sleeve
 *   'light' the new player's hand: a hand of glowing Cherenkov threads that
 *           run along the fingers, a halo around them, the arm dissolving
 *   'god'   the other gods' hands (simple): porcelain engraved in a tint
 *
 * Local frame (hand units; the card is 1.0 tall, the hand ~1.7 long):
 *   wrist at the origin, fingers along +Z, the back of the hand +Y (palm
 *   faces -Y), thumb on the -X side (a right hand; `mirror` makes a left).
 *   The forearm runs back along -Z (to z ≈ -1.3) inside its sleeve.
 * Pose and place it through `hand.group` (any parent, rigid + uniform scale).
 */

export type HandKind = 'ape' | 'human' | 'light' | 'god';

export interface HandPose {
  /** finger curls index..pinky: 0 straight, 1 fist (slightly negative bends back) */
  curl: [number, number, number, number];
  /** thumb [flex 0..1, opposition 0 alongside .. 1 across the palm] */
  thumb: [number, number];
  /** finger fan 0 (together) .. 1 (spread wide) */
  spread: number;
  /** wrist bend in radians (+ lifts the hand back, - drops it toward the palm) */
  wrist?: number;
  /**
   * (r2) sideways wrist bend in radians: + swings the forearm toward the thumb
   * side (the hand bends toward the little finger). A thumb-up hand holding a
   * card flat uses it so the forearm comes down from above, not along the table.
   */
  deviate?: number;
  /**
   * (r2) put the thumb tip HERE (hand local) instead of using `thumb`: the
   * thumb's three bones bend (knuckles out, away from the palm) to reach it.
   * For grips that must land the thumb pad on a surface exactly (a card held
   * by its edge, a piece pinched). mixPose blends it as a point; a pose without
   * it blends from where its `thumb` puts the tip.
   */
  thumbTip?: [number, number, number];
  /** how much of the thumbTip chain to use (0 = the `thumb` params, 1 = thumbTip; default 1 when thumbTip is set) */
  thumbTipW?: number;
}

/** the poses the choruses (and other builders) use; mix with mixPose() */
export const HAND_POSES = {
  /** relaxed, fingers softly curled */
  rest: { curl: [0.22, 0.28, 0.34, 0.4], thumb: [0.25, 0.25], spread: 0.3 },
  /** wrapped around a handle (the stamp): see GRIP for where the handle sits */
  grip: { curl: [0.8, 0.83, 0.85, 0.88], thumb: [0.55, 0.8], spread: 0.0 },
  /** an open palm slapping down (fingers a touch bent back) */
  slap: { curl: [-0.06, -0.05, -0.05, -0.03], thumb: [0.05, 0.05], spread: 0.55 },
  /** index out, tapping; the rest tucked */
  tap: { curl: [0.12, 0.86, 0.9, 0.92], thumb: [0.55, 0.75], spread: 0.08 },
  /** index pointing straight */
  point: { curl: [0.0, 0.95, 0.97, 0.98], thumb: [0.7, 0.9], spread: 0.0 },
  /** thumb and index pinching (sliding a piece) */
  pinch: { curl: [0.42, 0.62, 0.7, 0.76], thumb: [0.4, 0.55], spread: 0.12 },
  /** a loose fist */
  fist: { curl: [0.95, 0.97, 0.98, 1.0], thumb: [0.8, 0.9], spread: 0.0 },
  /** fingers spread, about to lower onto something (hover) */
  splay: { curl: [0.1, 0.12, 0.15, 0.18], thumb: [0.1, 0.1], spread: 0.85 },
  /**
   * holding a card by its edge (r2), the way a dealer pitches one: the thumb
   * lies along the card's face (on top), the edge rests on the side of the
   * curled index finger, the other fingers curl under it. Tuned with the
   * contact probe so nothing but the thumb pad and the index's side touches a
   * card held in kit/contact.ts gripLocal(pose, 'card') (the hand rolls thumb-up
   * to hold the card flat). The thumb tip is placed exactly (thumbTip): beside
   * the index knuckle, a card's thickness plus the thumb's radius out.
   */
  hold: { curl: [0.65, 0.8, 0.94, 1.0], thumb: [0.3, 0.3], spread: 0.0, thumbTip: [-0.426, -0.016, 0.902] },
  /**
   * (r2) a real pinch for a small piece (No. 02 intro: the ape-god lifts the ape piece by its head): the index
   * curls in and the thumb pad meets the side of its fingertip pad under the knuckles, 0.06 apart (the piece's
   * head between them); the other fingers tuck. The thumb tip is placed exactly (thumbTip, solved so the thumb
   * reaches). Hang the piece from kit/contact.ts gripLocal(HAND_POSES.pick, 'pinch'): its +Y is the pinch axis
   * (toward the thumb), +Z out of the palm (point it down and the piece hangs straight below the pinch).
   */
  pick: { curl: [0.7, 0.82, 0.88, 0.92], thumb: [0.3, 0.4], spread: 0.06, thumbTip: [-0.423, -0.45, 0.776] },
  /** the hand opened wide as it travels to take something (a reach's pre-shape) */
  open: { curl: [0.06, 0.08, 0.12, 0.16], thumb: [0.05, 0.2], spread: 0.6 },
  /** fingers relaxed and a touch open just after letting go of something */
  letgo: { curl: [0.16, 0.2, 0.26, 0.32], thumb: [0.12, 0.3], spread: 0.4 },
} satisfies Record<string, HandPose>;

export type HandPoseName = keyof typeof HAND_POSES;

export function mixPose(a: HandPose, b: HandPose, k: number): HandPose {
  const m = (x: number, y: number) => x + (y - x) * k;
  return {
    curl: [m(a.curl[0], b.curl[0]), m(a.curl[1], b.curl[1]), m(a.curl[2], b.curl[2]), m(a.curl[3], b.curl[3])],
    thumb: [m(a.thumb[0], b.thumb[0]), m(a.thumb[1], b.thumb[1])],
    spread: m(a.spread, b.spread),
    wrist: m(a.wrist ?? 0, b.wrist ?? 0),
    deviate: m(a.deviate ?? 0, b.deviate ?? 0),
    ...mixThumbTip(a, b, k),
  };
}

/** blend the optional thumb-tip targets: tips lerp when both have one; the weight lerps (see HandPose.thumbTip) */
function mixThumbTip(a: HandPose, b: HandPose, k: number): Pick<HandPose, 'thumbTip' | 'thumbTipW'> {
  if (!a.thumbTip && !b.thumbTip) return {};
  const wa = a.thumbTip ? (a.thumbTipW ?? 1) : 0;
  const wb = b.thumbTip ? (b.thumbTipW ?? 1) : 0;
  const ta = a.thumbTip ?? b.thumbTip!;
  const tb = b.thumbTip ?? a.thumbTip!;
  return { thumbTip: [ta[0] + (tb[0] - ta[0]) * k, ta[1] + (tb[1] - ta[1]) * k, ta[2] + (tb[2] - ta[2]) * k], thumbTipW: wa + (wb - wa) * k };
}

/**
 * blend a → b per digit (overlapping action: fingers don't move together).
 * k = [index, middle, ring, pinky, thumb], each 0 (a) .. 1 (b); spread and
 * wrist follow the mean. Feed it kit/motion.ts stagger() / reach().fingers.
 */
export function mixPoseDigits(a: HandPose, b: HandPose, k: number[]): HandPose {
  const m = (x: number, y: number, s: number) => x + (y - x) * s;
  const mean = (k[0] + k[1] + k[2] + k[3] + k[4]) / 5;
  return {
    curl: [m(a.curl[0], b.curl[0], k[0]), m(a.curl[1], b.curl[1], k[1]), m(a.curl[2], b.curl[2], k[2]), m(a.curl[3], b.curl[3], k[3])],
    thumb: [m(a.thumb[0], b.thumb[0], k[4]), m(a.thumb[1], b.thumb[1], k[4])],
    spread: m(a.spread, b.spread, mean),
    wrist: m(a.wrist ?? 0, b.wrist ?? 0, mean),
    deviate: m(a.deviate ?? 0, b.deviate ?? 0, mean),
    ...mixThumbTip(a, b, k[4]),
  };
}

/**
 * a hand's frame and pose through a low-pass (kit/hand-motion.ts): the raised-cosine average of f over t ± tau. Whatever
 * f's stretches do at their joins (a reach handing over to a knock, a knock to a withdrawal), nothing changes within a frame.
 */
export function lowPassHand(t: number, f: (s: number) => { pos: THREE.Vector3; quat: THREE.Quaternion; pose: HandPose }, tau = 0.045) {
  const v = bellN(t, (s) => {
    const r = f(s);
    const P = r.pose;
    const tt = P.thumbTip ?? [0, 0, 0];
    return [r.pos.x, r.pos.y, r.pos.z, P.curl[0], P.curl[1], P.curl[2], P.curl[3], P.thumb[0], P.thumb[1], P.spread, P.wrist ?? 0, P.deviate ?? 0, tt[0], tt[1], tt[2], P.thumbTip ? (P.thumbTipW ?? 1) : 0];
  }, tau, 7);
  const quat = bellQ(t, (s) => f(s).quat, tau, 7);
  const pose: HandPose = { curl: [v[3], v[4], v[5], v[6]], thumb: [v[7], v[8]], spread: v[9], wrist: v[10], deviate: v[11] };
  if (v[15] > 0.001) {
    pose.thumbTip = [v[12] / v[15], v[13] / v[15], v[14] / v[15]];
    pose.thumbTipW = v[15];
  }
  return { pos: new THREE.Vector3(v[0], v[1], v[2]), quat, pose };
}

/**
 * add per-digit curl offsets (an impact's squash, the trailing fingers of
 * kit/motion.ts knock()): d = [index, middle, ring, pinky, thumb flex]; wrist adds radians
 */
export function nudgePose(p: HandPose, d: number[], wrist = 0): HandPose {
  return {
    curl: [p.curl[0] + d[0], p.curl[1] + d[1], p.curl[2] + d[2], p.curl[3] + d[3]],
    thumb: [p.thumb[0] + (d[4] ?? 0), p.thumb[1]],
    spread: p.spread,
    wrist: (p.wrist ?? 0) + wrist,
    deviate: p.deviate,
    thumbTip: p.thumbTip,
    thumbTipW: p.thumbTipW,
  };
}

/**
 * Where a handle sits in the 'grip' pose (hand local): a cylinder through the
 * curled fingers, axis across the palm (X). AndYetStamp.gripAnchor is built to
 * match: parent the hand's group to it with an identity transform.
 */
export const GRIP = { center: new THREE.Vector3(0.0, -0.25, 1.0), axis: new THREE.Vector3(1, 0, 0), radius: 0.1 };

// ---------------------------------------------------------------- the skeleton (hand units)
interface Finger {
  base: [number, number, number];
  len: [number, number, number];
  r: [number, number, number, number];
  splay: number;
}
// index, middle, ring, pinky (index on the thumb side, -X)
const FINGERS: Finger[] = [
  { base: [-0.245, 0.0, 0.89], len: [0.34, 0.205, 0.15], r: [0.082, 0.072, 0.064, 0.055], splay: -0.11 },
  { base: [-0.08, 0.005, 0.925], len: [0.38, 0.235, 0.16], r: [0.086, 0.075, 0.066, 0.057], splay: -0.025 },
  { base: [0.085, 0.0, 0.905], len: [0.355, 0.222, 0.158], r: [0.081, 0.07, 0.062, 0.054], splay: 0.06 },
  { base: [0.24, -0.01, 0.835], len: [0.285, 0.165, 0.135], r: [0.07, 0.061, 0.054, 0.047], splay: 0.15 },
];
const THUMB = { base: new THREE.Vector3(-0.2, -0.05, 0.2), len: [0.33, 0.25, 0.2], r: [0.105, 0.095, 0.085, 0.072] };

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface HandRig {
  joints: THREE.Vector4[];
  rings: { c: THREE.Vector3; ax: THREE.Vector3; R: number; r: number }[];
  signet: { c: THREE.Vector3; n: THREE.Vector3 } | null;
  /** wrist frame rotation (the forearm direction) */
  armDir: THREE.Vector3;
}

/**
 * the thumb's three joints (after the base) reaching `tip` (hand local): the
 * bones bend in the plane of base→tip and the palm, knuckles bowing out, with
 * the bend shared 20/40/40 between the joints. Out-of-reach tips get a straight
 * thumb pointing at them.
 */
function thumbChain(tip: THREE.Vector3): THREE.Vector3[] {
  const base = THUMB.base;
  const L = THUMB.len;
  const to = tip.clone().sub(base);
  const D = to.length();
  const u = to.clone().normalize();
  // curl toward the palm (-Y) and across it (+X)
  const hint = V(0.35, -1, 0.1).normalize();
  const v = hint.clone().addScaledVector(u, -hint.dot(u));
  if (v.lengthSq() < 1e-8) v.set(0, -1, 0);
  v.normalize();
  const w = [0.2, 0.4, 0.4];
  const chain = (B: number) => {
    let a = 0;
    let x = 0;
    let y = 0;
    const pts: [number, number][] = [];
    for (let k = 0; k < 3; k++) {
      a += B * w[k];
      x += L[k] * Math.cos(a);
      y += L[k] * Math.sin(a);
      pts.push([x, y]);
    }
    return pts;
  };
  const total = L[0] + L[1] + L[2];
  let lo = 0;
  let hi = 2.6;
  const want = Math.min(D, total * 0.999);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const e = chain(mid)[2];
    if (Math.hypot(e[0], e[1]) > want) lo = mid;
    else hi = mid;
  }
  const pts = chain((lo + hi) / 2);
  // rotate the planar chain so its tip lies along u
  const e = pts[2];
  const phi = Math.atan2(e[1], e[0]);
  const c = Math.cos(-phi);
  const s = Math.sin(-phi);
  return pts.map(([x, y]) => base.clone().addScaledVector(u, x * c - y * s).addScaledVector(v, x * s + y * c));
}

/** joint positions for a pose (hand local) */
export function handRig(P: HandPose, rings: boolean): HandRig {
  const joints: THREE.Vector4[] = [];
  const out: HandRig['rings'] = [];
  let signet: HandRig['signet'] = null;
  FINGERS.forEach((f, i) => {
    const c = P.curl[i];
    const sp = f.splay * (0.4 + 1.6 * P.spread);
    const d0 = V(Math.sin(sp), 0, Math.cos(sp));
    const lat = new THREE.Vector3().crossVectors(d0, V(0, -1, 0)).normalize();
    // joint angles: the middle joint leads, hyperextension only at the knuckle
    const a = c >= 0 ? [c * 1.42, Math.min(1, c * 1.15) * 1.72, Math.min(1, c * 1.05) * 1.12] : [c * 3.0, c * 0.6, c * 0.3];
    let p = V(...f.base);
    let ang = 0;
    joints.push(new THREE.Vector4(p.x, p.y, p.z, f.r[0]));
    const segDirs: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      ang += a[k];
      const d = d0.clone().applyAxisAngle(lat, ang);
      segDirs.push(d);
      p = p.clone().addScaledVector(d, f.len[k]);
      joints.push(new THREE.Vector4(p.x, p.y, p.z, f.r[k + 1]));
    }
    // gold rings on index (signet), ring and pinky
    if (rings && i !== 1) {
      const a0 = joints[i * 4];
      const a1 = joints[i * 4 + 1];
      const h = i === 0 ? 0.42 : 0.38;
      const cc = V(a0.x + (a1.x - a0.x) * h, a0.y + (a1.y - a0.y) * h, a0.z + (a1.z - a0.z) * h);
      const rr = a0.w + (a1.w - a0.w) * h;
      out.push({ c: cc, ax: segDirs[0].clone(), R: rr + 0.006, r: i === 0 ? 0.026 : 0.02 });
      if (i === 0) {
        const n = new THREE.Vector3().crossVectors(segDirs[0], V(1, 0, 0)).normalize();
        signet = { c: cc.clone().addScaledVector(n, rr + 0.03), n };
      }
    }
  });
  // the thumb: swings from alongside the palm to across it, then curls toward the palm centre
  const opp = P.thumb[1];
  const flex = P.thumb[0];
  const dA = V(-0.62, -0.18, 0.76).normalize();
  const dB = V(0.32, -0.62, 0.72).normalize();
  const d0 = dA.clone().lerp(dB, opp).normalize();
  let p = THUMB.base.clone();
  joints.push(new THREE.Vector4(p.x, p.y, p.z, THUMB.r[0]));
  const target = V(0.05, -0.32, 0.72);
  const axis = new THREE.Vector3().crossVectors(d0, target.clone().sub(p).normalize());
  if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0);
  axis.normalize();
  const ta = [0.15 + 0.25 * flex, 0.15 + 0.75 * flex, 0.1 + 0.85 * flex];
  let ang = 0;
  let tdirs: THREE.Vector3[] = [];
  for (let k = 0; k < 3; k++) {
    ang += ta[k];
    const d = d0.clone().applyAxisAngle(axis, ang * (k === 0 ? 0.6 : 1));
    tdirs.push(d);
    p = p.clone().addScaledVector(d, THUMB.len[k]);
    joints.push(new THREE.Vector4(p.x, p.y, p.z, THUMB.r[k + 1]));
  }
  const tw = P.thumbTip ? (P.thumbTipW ?? 1) : 0;
  if (tw > 0) {
    // blend toward the chain that reaches thumbTip (joints 17..19), by tw
    const ik = thumbChain(V(...P.thumbTip!));
    for (let k = 0; k < 3; k++) {
      const j = joints[17 + k];
      j.set(j.x + (ik[k].x - j.x) * tw, j.y + (ik[k].y - j.y) * tw, j.z + (ik[k].z - j.z) * tw, j.w);
    }
    tdirs = [0, 1, 2].map((k) => {
      const a = joints[16 + k];
      const b = joints[17 + k];
      return V(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    });
  }
  if (rings) {
    // a thick band on the thumb
    const a0 = joints[17];
    const a1 = joints[18];
    const h = 0.45;
    out.push({
      c: V(a0.x + (a1.x - a0.x) * h, a0.y + (a1.y - a0.y) * h, a0.z + (a1.z - a0.z) * h),
      ax: tdirs[1].clone(),
      R: a0.w + (a1.w - a0.w) * h + 0.006,
      r: 0.028,
    });
  }
  const w = P.wrist ?? 0;
  const dv = P.deviate ?? 0;
  const armDir = V(-Math.sin(dv), Math.sin(w) * Math.cos(dv), -Math.cos(w) * Math.cos(dv)).normalize();
  return { joints, rings: out, signet, armDir };
}

// ---------------------------------------------------------------- collision proxy (for kit/contact.ts)
/** a sphere of the hand's collision proxy (hand-local units, a right hand; part = 'index.2', 'palm', …) */
export interface HandSphere {
  c: THREE.Vector3;
  r: number;
  part: string;
}

export const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'] as const;

/**
 * Spheres that approximate the drawn hand (the raymarched SDF in frag()):
 * each finger and thumb bone sampled along its round cone, the palm slab, its
 * pads, the forearm, and the sleeve/cuff. Slightly inside the drawn surface
 * (the SDF's smooth blends bulge a little), so a reported touch is a real
 * touch. Part names: '<digit>.<bone>' (bone 0 nearest the palm, 2 the tip),
 * 'palm', 'pad', 'arm', 'sleeve'.
 */
export function handSpheres(R: HandRig, kind: HandKind, perBone = 4, sleeve = 1.6): HandSphere[] {
  const out: HandSphere[] = [];
  const J = R.joints;
  const bone = (a: THREE.Vector4, b: THREE.Vector4, part: string, n: number) => {
    for (let k = 0; k <= n; k++) {
      const s = k / n;
      out.push({ c: V(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s), r: a.w + (b.w - a.w) * s, part });
    }
  };
  for (let f = 0; f < 5; f++) {
    const base = f < 4 ? f * 4 : 16;
    for (let k = 0; k < 3; k++) bone(J[base + k], J[base + k + 1], `${DIGITS[f]}.${k}`, perBone);
  }
  // the palm: a rounded slab, z 0.1..0.9, half width 0.235 → 0.33, half thickness ~0.08
  for (let iz = 0; iz <= 8; iz++) {
    const z = 0.14 + (iz / 8) * 0.72;
    const zt = Math.min(1, Math.max(0, (z - 0.06) / 0.86));
    const hw = 0.235 + (0.33 - 0.235) * (zt < 0.75 ? (zt / 0.75) * (zt / 0.75) * (3 - (2 * zt) / 0.75) : 1);
    const ht = 0.088 + (0.072 - 0.088) * zt;
    const nx = 5;
    for (let ix = 0; ix <= nx; ix++) {
      const x = -hw + ht + ((2 * (hw - ht)) / nx) * ix;
      out.push({ c: V(x, 0.0, z), r: ht, part: 'palm' });
    }
  }
  // thenar and hypothenar pads (palm side)
  out.push({ c: V(-0.16, -0.06, 0.34), r: 0.085, part: 'pad' }, { c: V(-0.16, -0.06, 0.24), r: 0.075, part: 'pad' }, { c: V(-0.16, -0.06, 0.44), r: 0.075, part: 'pad' });
  out.push({ c: V(0.19, -0.05, 0.42), r: 0.065, part: 'pad' }, { c: V(0.19, -0.05, 0.28), r: 0.06, part: 'pad' }, { c: V(0.19, -0.05, 0.56), r: 0.06, part: 'pad' });
  const ad = R.armDir;
  if (kind !== 'light') {
    // the forearm: elliptical (flatter in y), wrist → 1.35 along the arm
    for (let k = 0; k <= 6; k++) {
      const s = k / 6;
      const r = 0.205 + (0.27 - 0.205) * s;
      const c = V(0, 0, 0.05).lerp(ad.clone().multiplyScalar(1.35), s);
      const ry = r / 1.32;
      const side = V(1, 0, 0);
      out.push({ c: c.clone(), r: ry, part: 'arm' });
      out.push({ c: c.clone().addScaledVector(side, r - ry), r: ry, part: 'arm' }, { c: c.clone().addScaledVector(side, -(r - ry)), r: ry, part: 'arm' });
    }
  }
  if (kind === 'ape' || kind === 'god' || kind === 'human') {
    // the sleeve (ape/god velvet from 0.42; human cuff from 0.34, jacket from 0.6)
    const s0 = kind === 'human' ? 0.34 : 0.42;
    for (let k = 0; k <= 6; k++) {
      const s = k / 6;
      const end = kind === 'human' ? 1.6 : sleeve;
      const d = s0 + (end - s0) * s;
      const r = kind === 'human' ? (d < 0.62 ? 0.245 : 0.3 + 0.06 * s) : 0.3 + (0.06 * (end - 0.42) / 1.18) * s;
      const ry = r / 1.22;
      const c = ad.clone().multiplyScalar(d);
      out.push({ c: c.clone(), r: ry, part: 'sleeve' });
      out.push({ c: c.clone().add(V(r - ry, 0, 0)), r: ry, part: 'sleeve' }, { c: c.clone().add(V(-(r - ry), 0, 0)), r: ry, part: 'sleeve' });
    }
  }
  return out;
}

/** a fingertip (0 index … 3 pinky, 4 thumb) in hand-local units for a pose (pure; mirror for a left hand) */
export function tipLocal(P: HandPose, i: number, mirror = false) {
  const j = handRig(P, false).joints[i < 4 ? i * 4 + 3 : 19];
  return V(j.x * (mirror ? -1 : 1), j.y, j.z);
}

/**
 * a fingertip's contact point in hand-local units: the surface of the tip's
 * end sphere in direction `dir` (hand local, e.g. (0,-1,0) for the pad of a
 * finger pointing down onto a table after the hand is oriented)
 */
export function tipSurfaceLocal(P: HandPose, i: number, dir: THREE.Vector3, mirror = false) {
  const j = handRig(P, false).joints[i < 4 ? i * 4 + 3 : 19];
  return V(j.x * (mirror ? -1 : 1), j.y, j.z).addScaledVector(dir.clone().normalize(), j.w);
}

// ---------------------------------------------------------------- shader
const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** the ape hand's engraved lines per unit of finger length (they show only in the hand's shadows) */
export const APE_GROOVES = 22;
/** how strongly those shadow lines darken the skin (0 = smooth skin) */
export const APE_LINES = 0.5;
/** how much key light the ape hand's dark skin takes (lower = darker skin) */
export const APE_SKIN = 0.22;
/** the 'god' hands' porcelain: its albedo (it takes the god's tint) */
export const GOD_PORCELAIN = 0.22;

function frag(kind: HandKind) {
  return /* glsl */ `
precision highp float;
#define APE_GROOVES ${APE_GROOVES.toFixed(1)}
#define APE_LINES ${APE_LINES.toFixed(3)}
#define APE_SKIN ${APE_SKIN.toFixed(3)}
#define GOD_PORCELAIN ${GOD_PORCELAIN.toFixed(3)}
#define KIND_${kind.toUpperCase()} 1
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform mat4 uModel; uniform mat4 uInvModel; uniform float uScale; uniform float uMirror;
uniform vec4 uJ[20];
uniform vec4 uRing[4]; uniform vec4 uRingAx[4]; uniform float uNRing;
uniform vec4 uSignet; uniform vec3 uSignetN;
uniform vec3 uArmDir;
uniform float uSleeve;
uniform float uPorcelain;
uniform vec3 uTint; uniform float uGlow; uniform float uOpacity; uniform float uTime; uniform float uLines;
varying vec2 vUv;
${NOISE}
${SDF}
${LIGHT_GLSL}

float gMat; float gU; float gAng; vec3 gAx;

float sdRB(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float sdEll(vec3 p, vec3 r){ float k0 = length(p/r); float k1 = length(p/(r*r)); return k0*(k0 - 1.0)/k1; }
float sdTorusAx(vec3 p, vec3 c, vec3 ax, float R, float r){ vec3 q = p - c; float y = dot(q, ax); vec3 rad = q - ax*y; return length(vec2(length(rad) - R, y)) - r; }

float map(vec3 p){
  gMat = 0.0; gU = 0.0; gAng = 0.0; gAx = vec3(0.0, 0.0, 1.0);
  // palm: a tapered, slightly domed slab
  float zt = clamp((p.z - 0.06) / 0.86, 0.0, 1.0);
  float hw = mix(0.235, 0.33, smoothstep(0.0, 0.75, zt));
  float ht = mix(0.088, 0.072, zt);
  vec3 q = p - vec3(0.0, 0.0, 0.5);
  q.y -= 0.025 * (1.0 - clamp(q.x*q.x/(hw*hw), 0.0, 1.0));
  float d = sdRB(q, vec3(hw, ht, 0.4), 0.07);
  // thenar and hypothenar pads on the palm side
  d = smin(d, sdEll(p - vec3(-0.16, -0.06, 0.34), vec3(0.13, 0.085, 0.21)), 0.08);
  d = smin(d, sdEll(p - vec3(0.19, -0.05, 0.42), vec3(0.1, 0.065, 0.25)), 0.06);
  gU = p.z;
  // forearm: elliptical, out along the arm direction (the hand of light has none: it begins at the wrist)
#ifndef KIND_LIGHT
  {
    vec3 a = vec3(0.0, 0.0, 0.05); vec3 b = uArmDir * 1.35;
    vec3 pa = p; pa.y *= 1.32;
    float hh; float df = sdRoundCone(pa, a, vec3(b.x, b.y*1.32, b.z), 0.205, 0.27, hh) / 1.32;
    float dn = smin(d, df, 0.12);
    if(df < d) { gU = -hh * 1.35; }
    d = dn;
  }
#endif
  // fingers
  for(int f = 0; f < 4; f++){
    float dfin = 1e9; float uf = 0.0; vec3 axf = vec3(0.0, 0.0, 1.0); float af = 0.0;
    float acc = 0.0;
    for(int k = 0; k < 3; k++){
      vec4 A = uJ[f*4 + k]; vec4 B = uJ[f*4 + k + 1];
      float hh; float dc = sdRoundCone(p, A.xyz, B.xyz, A.w, B.w, hh);
      float L = length(B.xyz - A.xyz);
      if(dc < dfin){ uf = 1.0 + acc + hh*L; axf = (B.xyz - A.xyz)/L; af = float(k); }
      dfin = smin(dfin, dc, 0.012);
      acc += L;
    }
    float dn = smin(d, dfin, 0.045);
    if(dfin < d){ gU = uf + float(f)*3.0; gAx = axf; gMat = af > 1.5 ? 0.5 : 0.0; }
    d = dn;
  }
  // thumb
  {
    float dt = 1e9; float ut = 0.0; vec3 axt = vec3(0.0, 0.0, 1.0); float at = 0.0; float acc = 0.0;
    for(int k = 0; k < 3; k++){
      vec4 A = uJ[16 + k]; vec4 B = uJ[17 + k];
      float hh; float dc = sdRoundCone(p, A.xyz, B.xyz, A.w, B.w, hh);
      float L = length(B.xyz - A.xyz);
      if(dc < dt){ ut = 1.0 + acc + hh*L; axt = (B.xyz - A.xyz)/L; at = float(k); }
      dt = smin(dt, dc, 0.015);
      acc += L;
    }
    float dn = smin(d, dt, 0.075);
    if(dt < d){ gU = ut + 12.0; gAx = axt; gMat = at > 1.5 ? 0.5 : 0.0; }
    d = dn;
  }
#if defined(KIND_APE) || defined(KIND_GOD)
  // velvet sleeve with an embroidered gold cuff
  {
    vec3 c0 = uArmDir * 0.42; vec3 c1 = uArmDir * uSleeve;
    vec3 pa = p; pa.y *= 1.2;
    float hh; float ds = sdRoundCone(pa, vec3(c0.x, c0.y*1.2, c0.z), vec3(c1.x, c1.y*1.2, c1.z), 0.3, 0.3 + 0.06 * (uSleeve - 0.42) / 1.18, hh) / 1.2;
    ds = max(ds, -(dot(p, uArmDir) - 0.42));
    // folds
    ds += 0.012 * sin(atan(p.y, p.x) * 9.0 + dot(p, uArmDir)*4.0);
    if(ds < d){ d = ds; gMat = 3.0; gU = dot(p, uArmDir); }
  }
#endif
#ifdef KIND_HUMAN
  {
    // shirt cuff, a button, then the jacket sleeve
    vec3 c0 = uArmDir * 0.34; vec3 c1 = uArmDir * 0.62;
    vec3 pa = p; pa.y *= 1.25;
    float hh; float dc = sdRoundCone(pa, vec3(c0.x, c0.y*1.25, c0.z), vec3(c1.x, c1.y*1.25, c1.z), 0.245, 0.25, hh) / 1.25;
    if(dc < d){ d = dc; gMat = 5.0; gU = dot(p, uArmDir); }
    float db = length(p - (uArmDir*0.46 + vec3(-0.21, 0.12, 0.0))) - 0.028;
    if(db < d){ d = db; gMat = 6.0; }
    vec3 j0 = uArmDir * 0.6; vec3 j1 = uArmDir * 1.7;
    float dj = sdRoundCone(pa, vec3(j0.x, j0.y*1.25, j0.z), vec3(j1.x, j1.y*1.25, j1.z), 0.3, 0.36, hh) / 1.25;
    dj += 0.01 * sin(atan(p.y, p.x) * 7.0 + dot(p, uArmDir)*3.0);
    if(dj < d){ d = dj; gMat = 3.0; gU = dot(p, uArmDir); }
  }
#endif
#ifdef KIND_APE
  for(int i = 0; i < 4; i++){
    if(float(i) >= uNRing) break;
    float dr = sdTorusAx(p, uRing[i].xyz, uRingAx[i].xyz, uRing[i].w, uRingAx[i].w);
    if(dr < d){ d = dr; gMat = 2.0; }
  }
  if(uSignet.w > 0.0){
    vec3 n = uSignetN; vec3 q2 = p - uSignet.xyz;
    float y = dot(q2, n); vec3 rad = q2 - n*y;
    float ds = max(length(rad) - 0.055, abs(y) - 0.022) - 0.006;
    if(ds < d){ d = ds; gMat = 2.5; }
  }
#endif
  return d;
}

vec3 calcNormal(vec3 p){
  const float e = 0.0012;
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy*map(p + k.xyy*e) + k.yyx*map(p + k.yyx*e) + k.yxy*map(p + k.yxy*e) + k.xxx*map(p + k.xxx*e));
}
float softShadow(vec3 ro, vec3 rd){
  float res = 1.0; float t = 0.02;
  for(int i = 0; i < 18; i++){
    float h = map(ro + rd*t);
    res = min(res, 10.0*h/t);
    t += clamp(h, 0.015, 0.12);
    if(res < 0.02 || t > 1.4) break;
  }
  return clamp(res, 0.0, 1.0);
}
float ao(vec3 p, vec3 n){
  float o = 0.0, s = 1.0;
  for(int i = 1; i <= 4; i++){ float h = 0.02 + 0.05*float(i); o += (h - map(p + n*h))*s; s *= 0.7; }
  return clamp(1.0 - 2.2*o, 0.0, 1.0);
}
float engrave(float f, float lit){
  float w = mix(0.02, 0.2, lit*lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.3;
  // fade lines to their average tone when they get too fine to resolve (no moire)
  float fine = smoothstep(0.35, 0.8, fwidth(f));
  return mix(1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x), w, fine);
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 roW = uCamPos; vec3 rdW = normalize(wp.xyz - roW);
  vec3 ro = (uInvModel * vec4(roW, 1.0)).xyz;
  vec3 rd = normalize((uInvModel * vec4(rdW, 0.0)).xyz);
  ro.x *= uMirror; rd.x *= uMirror;
  // bound: a sphere around hand and forearm; grown to take a long sleeve (HandOpts.sleeve > 1.6; the
  // default keeps the original bound, which trims the default sleeve's far end, exactly as before)
  vec3 bc = vec3(0.0, 0.0, 0.25); float br = 1.75;
  if(uSleeve > 1.601){
    vec3 E = uArmDir * uSleeve; float de = length(E - bc) + 0.45;
    if(de > br){ float R = 0.5 * (br + de); bc += normalize(E - bc) * (R - br); br = R; }
  }
  vec3 oc = ro - bc; float b = dot(oc, rd); float c = dot(oc, oc) - br*br;
  float disc = b*b - c; if(disc < 0.0) discard;
  float t = max(0.0, -b - sqrt(disc)); float tmax = -b + sqrt(disc);
  float hit = -1.0;
#ifdef KIND_LIGHT
  float halo = 0.0;
#endif
  for(int i = 0; i < 140; i++){
    vec3 p = ro + rd*t;
    float d = map(p);
#ifdef KIND_LIGHT
    halo += exp(-max(d, 0.0) * 28.0) * min(d, 0.05) * 3.0 * smoothstep(0.02, 0.32, p.z);
#endif
    if(d < 0.0006 + 0.0004*t){ hit = t; break; }
    t += d*0.85;
    if(t > tmax) break;
  }
#ifdef KIND_LIGHT
  if(hit < 0.0){
    if(halo < 0.002) discard;
    gl_FragColor = vec4(vec3(0.24, 0.48, 1.0) * halo * 0.9 * uGlow * uOpacity, 1.0);
    // halo-only pixels sit at the bound's far side (never in front of anything solid)
    vec3 pw = (uModel * vec4((ro + rd*tmax) * vec3(uMirror, 1.0, 1.0), 1.0)).xyz;
    vec4 cp = uPV * vec4(pw, 1.0);
    gl_FragDepth = clamp((cp.z/cp.w)*0.5 + 0.5, 0.0, 1.0);
    return;
  }
#else
  if(hit < 0.0) discard;
#endif
  vec3 p = ro + rd*hit;
  map(p);
  float mat = gMat; float u = gU; vec3 ax = gAx;
  vec3 nL = calcNormal(p);
  // to world for lighting
  vec3 n = normalize((uModel * vec4(nL * vec3(uMirror, 1.0, 1.0), 0.0)).xyz);
  vec3 pW = (uModel * vec4(p * vec3(uMirror, 1.0, 1.0), 1.0)).xyz;
  vec3 v = -rdW;
  vec3 kd = uKeyDir;
  vec3 kdL = normalize((uInvModel * vec4(kd, 0.0)).xyz); kdL.x *= uMirror;
  float occ = ao(p, nL);
  vec3 K = keyCol();
  vec3 col;
#ifdef KIND_LIGHT
  // threads: lines along the fingers (angle around each bone) and along the palm
  vec3 side = normalize(cross(ax, vec3(0.0, 1.0, 0.0)) + vec3(0.0, 0.0001, 0.0));
  vec3 up = cross(side, ax);
  vec3 rel = nL;
  float ang = atan(dot(rel, up), dot(rel, side));
  // fine threads (like the new player's lattice): thin bright lines on a nearly dark body
  // a few long filaments (fewer, thicker: they must read as threads, not dots, at stamp scale)
  float f = u > 0.99 ? ang * 1.6 : p.x * 15.0 + 0.4*sin(p.z*7.0);
  float th = 1.0 - smoothstep(0.0, 0.08 + fwidth(f), abs(fract(f) - 0.5) - 0.36);
  float cross_ = 0.0;
  // signals running along the threads
  float pulse_ = smoothstep(0.85, 1.0, fract(u * 3.0 - uTime * 1.4 + floor(f) * 0.37));
  float fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 3.0);
  // the hand begins at the wrist
  float fade = smoothstep(0.02, 0.32, p.z);
  vec3 cher = vec3(0.24, 0.48, 1.0);
  col = cher * (0.012 + 0.9*th + 0.35*cross_ + 0.7*fres + 1.6*th*pulse_) * uGlow;
  col += vec3(0.8, 0.9, 1.0) * th * pulse_ * 0.5 * uGlow;
  col *= fade * (0.75 + 0.25*occ);
  col += cher * halo * 0.5 * uGlow;
  col *= uOpacity;
#else
  float sh = softShadow(p + nL*0.01, kdL);
  float dif = clamp(dot(n, kd), 0.0, 1.0) * sh;
  float wrap = clamp(dot(n, kd)*0.5 + 0.5, 0.0, 1.0);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float F = 0.04 + 0.96*pow(max(1.0 - ndv, 0.0), 5.0);
  vec3 R = reflect(-v, n);
  float rimL = pow(1.0 - ndv, 3.0) * clamp(dot(n, uRimDir), 0.0, 1.0);
  if(mat < 1.0){
    // skin: engraved rings around the bones, bands across palm and arm
    float f = u * 40.0 * uLines + 0.35*fbm3(p*6.0);
    float lit = clamp(dif*1.1, 0.0, 1.0);
    float line = engrave(f, lit);
    float half_ = smoothstep(0.03, 0.3, lit) * (1.0 - smoothstep(0.4, 0.8, lit));
    line = max(line, engrave(f*0.5 + 0.25, 0.08) * half_ * 0.35);
    float groove = 0.0; float envK = 1.0;
#ifdef KIND_APE
    // (r2) skin that reads as skin, not carving: dark umber with a soft terminator (light wraps a little
    // round the fingers, flesh-like), a broad soft sheen instead of a sharp metallic one, a warm flush where
    // the light falls off, and the house engraving kept FINE and only in the shadows (hatching that follows
    // the bones where the hand turns away from the key; none on the lit side). The gold rings stay crisp.
    // (The r1 carving, deep bump-mapped grooves every 1/22 of a finger, read as a stack of gold coins.)
    vec3 base = vec3(0.056, 0.027, 0.015) * (0.88 + 0.24*fbm3(p*vec3(7.0, 7.0, 4.0)));
    float soft = clamp((dot(n, kd) + 0.3) / 1.3, 0.0, 1.0) * mix(1.0, sh, 0.85);
    vec3 skinC = base * K * (0.02 + APE_SKIN*soft*soft + 0.05*wrap) * (0.4 + 0.6*occ) + base * 0.01;
    skinC += vec3(0.05, 0.011, 0.004) * K * soft * (1.0 - soft) * 0.4;
    float fA = u * APE_GROOVES * uLines + 0.25*fbm3(p*5.0);
    float shadeLine = engrave(fA + 0.5, clamp(1.0 - soft*1.7, 0.0, 1.0)) * smoothstep(0.5, 0.08, soft);
    col = mix(skinC, skinC * 0.5, shadeLine * APE_LINES);
    col += K * vec3(0.05, 0.036, 0.026) * pow(clamp(dot(n, normalize(kd + v)), 0.0, 1.0), 16.0) * sh * 0.6;
    line = 0.0;
    envK = 0.3;
#elif defined(KIND_HUMAN)
    // pale skin, dark engraving in the shadows (the human hand reads light, like the bone paper)
    vec3 base = vec3(0.42, 0.33, 0.28);
    vec3 skin = base * K * (0.03 + 0.42*dif) * (0.5 + 0.5*occ) + base * 0.012;
    float shadeLine = engrave(f, clamp(1.0 - dif*1.3, 0.0, 1.0));
    col = mix(skin, skin * 0.18, shadeLine * 0.85);
#else
    if(uPorcelain > 0.5){
      // (r2, HandOpts.porcelain) glazed porcelain in the god's tint: smooth, a soft terminator, the glaze's
      // gloss (below), and the engraving kept fine and only in the shadows (bright lines over the whole hand
      // read as a ribbed glove)
      vec3 base = mix(vec3(0.86, 0.83, 0.77), uTint, 0.5) * GOD_PORCELAIN;
      float soft = clamp((dot(n, kd) + 0.25) / 1.25, 0.0, 1.0) * mix(1.0, sh, 0.85);
      vec3 por = base * K * (0.03 + 0.55*soft*soft + 0.08*wrap) * (0.45 + 0.55*occ) + base * 0.02;
      float shadeLine = engrave(f * 0.6 + 0.5, clamp(1.0 - soft*1.7, 0.0, 1.0)) * smoothstep(0.5, 0.08, soft);
      col = mix(por, por * 0.35, shadeLine * 0.6);
      line = 0.0;
    } else {
      // engraved: bright lines over a dark body (the bridge's statue hand)
      vec3 base = uTint * 0.05;
      vec3 lineC = mix(vec3(0.95, 0.92, 0.86), uTint, 0.35) * 0.32;
      col = mix(base * (0.3 + 0.7*wrap) * K * 0.4, lineC * K * (0.05 + 0.95*dif) * (0.55 + 0.45*occ), line);
    }
#endif
    // a little warm translucency at the edges (flesh, not stone)
    col += vec3(0.5, 0.12, 0.05) * pow(max(1.0 - ndv, 0.0), 2.0) * wrap * 0.05 * K.r;
    // nails: the dorsal side of the last bone, glossy
    vec3 dors = normalize(cross(ax, vec3(1.0, 0.0, 0.0)) + vec3(0.0, 1e-4, 0.0));
    float nail = (mat > 0.25 ? 1.0 : 0.0) * smoothstep(0.55, 0.8, dot(nL, dors)) * smoothstep(0.08, 0.14, fract(u) * 0.0 + 1.0);
#ifdef KIND_APE
    // the ape-god's nails: dark horn, a touch glossy (pale nails read as white tape on dark skin)
    vec3 nailC = vec3(0.1, 0.068, 0.052);
#else
    vec3 nailC = vec3(0.32, 0.25, 0.2);
#endif
    col = mix(col, nailC * K * (0.08 + 0.5*dif), nail * 0.8);
#ifdef KIND_APE
    // dark skin: a quieter gloss (a bright cylinder highlight on every finger read as white stripes)
    float glossK = 0.3;
#else
    float glossK = 1.0;
#endif
    col += cardsEnv(R) * F * (0.35*envK + 1.2*nail*glossK) * occ;
    col += K * pow(clamp(dot(n, normalize(kd + v)), 0.0, 1.0), 60.0) * 0.06 * glossK * sh * (1.0 - groove);
    col += uRimCol * rimL * (0.25 + 0.6*line);
    col *= (0.5 + 0.5*occ);
#ifdef KIND_APE
    // patina: the crevices (between fingers, under the rings, the palm's folds) go nearly black
    col *= mix(0.25, 1.0, smoothstep(0.35, 0.95, occ));
#endif
  } else if(mat < 3.0){
    // polished gold (rings and the signet)
    vec3 gold = vec3(1.0, 0.72, 0.32);
    vec3 Fg = gold + (1.0 - gold) * pow(max(1.0 - ndv, 0.0), 5.0);
    col = cardsEnv(R) * Fg * 1.6 * (0.6 + 0.4*occ);
    col += K * gold * pow(clamp(dot(n, normalize(kd + v)), 0.0, 1.0), 180.0) * 2.2 * sh;
    col += gold * K * 0.05 * dif;
    if(mat > 2.25){
      // the signet's face: a tiny engraved hand
      vec3 q2 = p - uSignet.xyz;
      float r = length(q2 - uSignetN*dot(q2, uSignetN));
      col *= 0.65 + 0.35*smoothstep(0.012, 0.018, abs(r - 0.035));
    }
  } else if(mat < 4.0){
    // velvet / wool sleeve
    float sheen = pow(max(1.0 - ndv, 0.0), 2.0);
#ifdef KIND_HUMAN
    vec3 cloth = vec3(0.02, 0.022, 0.03);
#elif defined(KIND_GOD)
    vec3 cloth = uTint * 0.05;
#else
    vec3 cloth = vec3(0.032, 0.006, 0.006);
#endif
    col = cloth * K * (0.12 + 0.88*dif) + cloth * 4.0 * sheen * K * 0.25 * wrap;
    // the embroidered cuff: a gold band with a woven pattern
#if defined(KIND_APE) || defined(KIND_GOD)
    float band = smoothstep(0.43, 0.45, u) * (1.0 - smoothstep(0.55, 0.57, u));
    float weave = 0.5 + 0.5*sin(atan(p.y, p.x)*40.0) * sin(u*120.0);
    vec3 gold = vec3(1.0, 0.72, 0.32);
    col = mix(col, cardsEnv(R) * gold * (0.7 + 0.6*weave) + gold * K * 0.12 * dif, band);
#endif
    col *= 0.6 + 0.4*occ;
    col += uRimCol * rimL * 0.25;
  } else if(mat < 5.5){
    // white shirt cotton
    float weave = 0.92 + 0.08*vnoise(p*180.0);
    col = vec3(0.78, 0.78, 0.76) * weave * K * (0.08 + 0.42*dif) + vec3(0.015);
    col *= 0.55 + 0.45*occ;
    col += uRimCol * rimL * 0.3;
  } else {
    col = vec3(0.6, 0.58, 0.55) * K * 0.2 * dif + cardsEnv(R) * F * 1.5;
  }
  col += uFillCol * 0.3;
  col *= uOpacity;
#endif
  vec4 cp = uPV * vec4(pW, 1.0);
  gl_FragDepth = clamp((cp.z/cp.w)*0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0);
}
`;
}

export interface HandOpts {
  /** a left hand (mirrors X) */
  mirror?: boolean;
  /** 'god' tint (linear rgb 0..1) */
  tint?: [number, number, number];
  /** engraving line density multiplier (default 1) */
  lines?: number;
  /**
   * (r2) where the 'ape'/'god' velvet sleeve ends, hand units along the forearm from the wrist (default 1.6).
   * Lengthen it when the camera is close enough to see the sleeve's open end (No. 02 intro: 3).
   */
  sleeve?: number;
  /**
   * (r2) 'god' hands only: smooth glazed porcelain in the tint, the engraving only in the shadows
   * (No. 02 pre-chorus). Default false: the engraved look (bright lines over a dark body).
   */
  porcelain?: boolean;
  /**
   * (No. 02 round 9) 'human' hands only: hand-real's detailed skin (RealHand.make's `skin`), with these overrides
   * (`true` = its defaults). Unset (the default): the plain skin, as before.
   */
  skin?: boolean | RH.SkinLook;
}

export interface HandState {
  pose: HandPose;
  /** seconds (shimmer, threads) */
  time?: number;
  /** emission strength for 'light' (default 1) */
  glow?: number;
  /** 0..1 fade */
  opacity?: number;
}

/**
 * Sweep 8: 'ape', 'human' and 'god' hands are the real hand (heroes/hand-real.ts): one meshed, skinned anatomical hand,
 * posed from this rig's pose. This file's frame (fingers +Z, back +Y, thumb -X) is a mirror image of hand-real's (fingers
 * +X, back +Y, thumb -Z): the inner group holds the mapping and a left hand is the mesh seen through it. 'light' stays
 * raymarched (threads of light, no skin).
 */
/** hand-real's metres to this file's hand units (1.7 units = 19 cm) */
const REAL_S = 1 / 0.1118;
/** how each kind takes the card light rig (CARDS_LIGHT's key and rim are HDR for dark albedos) */
const REAL_RIG = {
  ape: { key: 0.17, rim: 0.08, fill: 0.02, scene: 0.2, env: 0.15 },
  human: { key: 0.09, rim: 0.08, fill: 0.03, scene: 0.3, env: 0.3 },
  god: { key: 0.07, rim: 0.05, fill: 0.03, scene: 0.2, env: 0.2 },
};
/** the sleeves: where the cuff sits (m from the wrist), the section at the cuff and far along */
const REAL_SLEEVE = { at: 0.05, r0: [0.0262, 0.0355] as [number, number], r1: [0.05, 0.056] as [number, number] };

function realPose(P: HandPose, kindRig: HandRig, mirror: boolean): RH.HandPose {
  const fingers = FINGERS.map((f, i) => {
    const c = P.curl[i];
    const a = c >= 0 ? [c * 1.42, Math.min(1, c * 1.15) * 1.72, Math.min(1, c * 1.05) * 1.12] : [c * 3.0, c * 0.6, c * 0.3];
    return { yaw: -f.splay * (0.4 + 1.6 * P.spread), flex: [a[0], a[1], a[2]] as [number, number, number], roll: 0 };
  });
  const out: RH.HandPose = { fingers, thumb: { flex0: 0.3, swing: -0.3, roll: -0.5, flex: [0.3, 0.26] }, armDir: [kindRig.armDir.z, kindRig.armDir.y, kindRig.armDir.x] };
  // the thumb reaches where this rig's thumb tip is
  const tip = kindRig.joints[19];
  const target = new THREE.Vector3(tip.z, tip.y, tip.x).multiplyScalar(1 / REAL_S);
  const D = RH.ANATOMY.digits[4];
  RH.solveThumbTo(out, target, { probe: [D.len[2] - D.r[3], 0] });
  void mirror;
  return out;
}

/**
 * A hand: put `hand.group` in the scene (or under a stamp's gripAnchor),
 * position/rotate/scale the group, and call set() every sub-frame.
 */
export class Hand {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  last!: HandRig;
  /** the real hand, for every kind but 'light' */
  private real: RH.RealHand | null = null;
  constructor(readonly kind: HandKind, readonly opts: HandOpts = {}) {
    if (kind !== 'light') {
      this.real = buildReal(kind, opts);
      const inner = new THREE.Group();
      inner.matrixAutoUpdate = false;
      const mx = opts.mirror ? -1 : 1;
      inner.matrix.set(0, 0, REAL_S * mx, 0, 0, REAL_S, 0, 0, REAL_S, 0, 0, 0, 0, 0, 0, 1);
      inner.add(this.real.group);
      this.group.add(inner);
      // lights: the card rig's key and rim, read as late as possible (the sections set the rig after posing the hand)
      this.real.mesh.onBeforeRender = () => {
        const r = this.real!;
        const U = CARDS_LIGHT.uniforms;
        const G = REAL_RIG[kind as keyof typeof REAL_RIG];
        const K = U.uKeyCol.value, Ri = U.uRimCol.value;
        r.light(0, U.uKeyDir.value, K.x * G.key, K.y * G.key, K.z * G.key);
        r.light(1, U.uRimDir.value, Ri.x * G.rim, Ri.y * G.rim, Ri.z * G.rim);
        r.light(2, _UP, 0.9 * G.fill, 0.85 * G.fill, 0.8 * G.fill);
        r.sceneLight(G.scene, G.env);
      };
      // (the raymarch fields stay unused; a placeholder keeps the type)
      this.mat = null as unknown as THREE.ShaderMaterial;
      this.mesh = this.real.mesh;
      this.set({ pose: HAND_POSES.rest });
      return;
    }
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    const light = kind === 'light';
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: frag(kind),
      uniforms: {
        ...CARDS_LIGHT.uniforms,
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uModel: { value: new THREE.Matrix4() },
        uInvModel: { value: new THREE.Matrix4() },
        uScale: { value: 1 },
        uMirror: { value: opts.mirror ? -1 : 1 },
        uJ: { value: v4(20) },
        uRing: { value: v4(4) },
        uRingAx: { value: v4(4) },
        uNRing: { value: 0 },
        uSignet: { value: new THREE.Vector4() },
        uSignetN: { value: new THREE.Vector3(0, 1, 0) },
        uArmDir: { value: new THREE.Vector3(0, 0, -1) },
        uSleeve: { value: opts.sleeve ?? 1.6 },
        uPorcelain: { value: opts.porcelain ? 1 : 0 },
        uTint: { value: new THREE.Vector3(...(opts.tint ?? [0.8, 0.8, 0.8])) },
        uGlow: { value: 1 },
        uOpacity: { value: 1 },
        uTime: { value: 0 },
        uLines: { value: opts.lines ?? 1 },
      },
      depthTest: true,
      depthWrite: !light,
      transparent: light,
      blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
      this.group.updateMatrixWorld(true);
      u.uModel.value.copy(this.group.matrixWorld);
      u.uInvModel.value.copy(this.group.matrixWorld).invert();
      u.uScale.value = new THREE.Vector3().setFromMatrixScale(this.group.matrixWorld).x;
    };
    this.set({ pose: HAND_POSES.rest });
  }

  set(s: HandState) {
    const R = handRig(s.pose, this.kind === 'ape');
    this.last = R;
    if (this.real) {
      this.real.setPose(realPose(s.pose, R, !!this.opts.mirror));
      const o = s.opacity ?? 1;
      this.real.mat.opacity = o;
      this.real.mat.transparent = o < 0.999;
      this.real.mesh.visible = o > 0.002;
      return;
    }
    const u = this.mat.uniforms;
    R.joints.forEach((j, i) => u.uJ.value[i].copy(j));
    u.uNRing.value = R.rings.length;
    R.rings.forEach((r, i) => {
      u.uRing.value[i].set(r.c.x, r.c.y, r.c.z, r.R);
      u.uRingAx.value[i].set(r.ax.x, r.ax.y, r.ax.z, r.r);
    });
    if (R.signet) {
      u.uSignet.value.set(R.signet.c.x, R.signet.c.y, R.signet.c.z, 1);
      u.uSignetN.value.copy(R.signet.n);
    } else u.uSignet.value.w = 0;
    u.uArmDir.value.copy(R.armDir);
    u.uTime.value = s.time ?? 0;
    u.uGlow.value = s.glow ?? 1;
    u.uOpacity.value = s.opacity ?? 1;
    this.mesh.visible = (s.opacity ?? 1) > 0.002;
  }

  /**
   * the hand's collision proxy in WORLD space (radii scaled), for kit/contact.ts:
   * contactCheck(label, t, hand.spheres(), boxes). Uses the last set() pose and
   * the group's current transform.
   */
  spheres(perBone = 4): HandSphere[] {
    this.group.updateWorldMatrix(true, false);
    const M = this.group.matrixWorld;
    const s = new THREE.Vector3().setFromMatrixScale(M).x;
    const mx = this.opts.mirror ? -1 : 1;
    return handSpheres(this.last, this.kind, perBone, this.opts.sleeve).map((h) => ({ c: h.c.set(h.c.x * mx, h.c.y, h.c.z).applyMatrix4(M), r: h.r * s, part: h.part }));
  }

  /** a fingertip in world space (0 index .. 3 pinky, 4 thumb), for HUD or contact */
  tip(i: number) {
    const j = this.last.joints[i < 4 ? i * 4 + 3 : 19];
    const p = new THREE.Vector3(j.x * (this.opts.mirror ? -1 : 1), j.y, j.z);
    this.group.updateWorldMatrix(true, false);
    return p.applyMatrix4(this.group.matrixWorld);
  }
}

const _UP = new THREE.Vector3(0.1, 1, 0.2);
/** the gods' porcelain albedo on the real hand (a glaze over a dark tint; brighter blew out under the card rig) */
const GOD_PORCELAIN_REAL = 0.42;

/** the real hand for a kind: its skin and its sleeve */
function buildReal(kind: HandKind, o: HandOpts) {
  if (kind === 'ape') {
    const r = RH.RealHand.make({ look: 'player' });
    r.bones[0].add(RH.handSleeve({ ...REAL_SLEEVE, len: 0.44, color: 0x5e0d0f, sheen: 1, sheenColor: 0xc23a2a, rough: 0.72, folds: { k: 0.05, n: 7, pitch: 0.058 }, band: { len: 0.016, proud: 0.0012, gold: true }, envAmt: 0.12 }));
    return r;
  }
  if (kind === 'human') {
    const r = RH.RealHand.make(o.skin ? { look: { skin: 0xd8b19a, veins: 0.15, env: 0.25 }, skin: o.skin } : { look: { skin: 0xd8b19a, veins: 0.5, env: 0.25 } });
    r.bones[0].add(RH.handSleeve({ at: 0.04, len: 0.05, r0: [0.0255, 0.034], r1: [0.0265, 0.035], color: 0xd9d8d2, rough: 0.8, band: { len: 0.05, proud: 0.0012, color: 0xe2e1da }, button: true, envAmt: 0.2 }));
    r.bones[0].add(RH.handSleeve({ at: 0.082, len: 0.42, r0: [0.03, 0.041], r1: [0.05, 0.058], color: 0x14161c, sheen: 0.3, sheenColor: 0x39404f, rough: 0.82, folds: { k: 0.045, n: 6, pitch: 0.07 }, envAmt: 0.12 }));
    return r;
  }
  // the gods: glazed porcelain in the god's tint (or plain marble), its sleeve the same tint in velvet
  const t = o.tint ?? [0.8, 0.8, 0.8];
  const col = new THREE.Color().setRGB(GOD_PORCELAIN_REAL * (0.5 * 0.86 + 0.5 * t[0]), GOD_PORCELAIN_REAL * (0.5 * 0.83 + 0.5 * t[1]), GOD_PORCELAIN_REAL * (0.5 * 0.77 + 0.5 * t[2]));
  const r = RH.RealHand.make({ look: { skin: col.getHex(), veins: 0, env: 0.5 } });
  r.mat.roughness = 0.5;
  r.mat.clearcoat = 0.2;
  r.mat.clearcoatRoughness = 0.5;
  r.mat.sheen = 0;
  r.bones[0].add(RH.handSleeve({ ...REAL_SLEEVE, at: 0.046, len: Math.max(0.2, ((o.sleeve ?? 1.6) - 0.42) * 0.1118), color: new THREE.Color().setRGB(t[0] * 0.32, t[1] * 0.32, t[2] * 0.32), sheen: 0.8, sheenColor: new THREE.Color().setRGB(t[0], t[1], t[2]), rough: 0.75, folds: { k: 0.045, n: 7, pitch: 0.06 }, band: { len: 0.018, proud: 0.0014, gold: true }, envAmt: 0.12 }));
  return r;
}
