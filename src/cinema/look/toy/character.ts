import * as THREE from 'three';
import { piece, mirrorX } from './bake.ts';
import { BONES, BI, DIMS, FACE, FAMILY, HAND, HAND_BONES, bindJoints, hipHeight, type BoneName, type CharId, type V3 } from './rig.ts';
import { faceAnchors, handBindJoints, PIECES, HAND_PIECE } from './sculpt.ts';
import { vinyl, eyeMaterial, faceUniforms, setMouth, MOUTH_REST, type FaceUniforms, type MouthShape, type EyeLights, type Medium } from './materials.ts';

/**
 * DESIGNER TOY · A CHARACTER: soft matte-vinyl figures (June, Felix, Okafor, Ada), sculpted as
 * signed-distance shapes and baked to meshes once (sculpt.ts, in workers), posed every sub-frame by
 * a pure function of a BodyPose: nothing is carried between frames.
 *
 * ── PLACEMENT ────────────────────────────────────────────────────────────
 *   c.root sits at the world origin, unrotated, scaled by DIMS[id].S (sculpt units → metres).
 *   Every pose input is in WORLD metres; the character converts. Its facing is the pelvis yaw.
 *
 * ── THE DRIVE API (perform.ts builds these from the stage) ───────────────
 *   const c = await ToyCharacter.create('june', env)
 *   c.pose(p: BodyPose)
 *     pelvis, yaw, pitch, roll   the hip-joint centre (world) and the pelvis orientation
 *     spine {lean, twist, sway}  spread over spine / chest; breath 0..1 (chest and shoulders rise)
 *     feet.L / feet.R            ankle position (world), yaw, pitch (toe up +), solved by leg IK (knees forward)
 *     arms.L / arms.R            wrist (world), hand orientation (world quaternion of the hand frame:
 *                                +Z fingertips, +Y back of the hand, +X = Y × Z), elbow pole, shrug,
 *                                fingers (FingerPose; presets in HANDS), solved by arm IK
 *     face                       look (world point), headFollow, head {yaw, pitch, roll} (nod = +pitch),
 *                                eyes {x, y}, blink, lids (droop; − = wide), squint, brows {L, R}
 *                                ({raise, worry, angry}), mouth (MouthShape; visemes in VISEMES, a timed
 *                                track via mouthAt)
 *   Helpers: blinkAt, mouthAt, lerpMouth, addMouth, HANDS (finger presets), GRIPS (hand-space grip
 *   frames: where a held prop's grip frame sits), handWorld(side), headWorld(), eyeWorld(), faceWorld(),
 *   reach / sizes (DIMS), setGlow, lightEyes, setEnvLevel.
 */

// ------------------------------------------------------------------ poses
export interface BrowPose {
  raise?: number;
  worry?: number;
  angry?: number;
}
export interface FingerPose {
  /** base curl per finger (index, middle, ring), rad; the tip joint follows by `tip` × */
  curl: [number, number, number];
  tip?: number;
  /** fan (rad) */
  spread?: number;
  /** thumb across the palm (rad) and its curl (rad) */
  thumb?: number;
  thumbCurl?: number;
}
export interface FootPose {
  pos: THREE.Vector3;
  yaw: number;
  pitch?: number;
  roll?: number;
}
export interface ArmPose {
  wrist: THREE.Vector3;
  hand: THREE.Quaternion;
  pole?: THREE.Vector3;
  fingers?: FingerPose;
  shrug?: number;
}
export interface FacePose {
  look?: THREE.Vector3 | null;
  /** what the head turns to, if not `look` (the eyes always take `look`): a little behind it, the head follows the eyes */
  headLook?: THREE.Vector3 | null;
  /** how much of what the eyes can't turn in their sockets the head turns (EYE_TURN; 0-1, default 1): 0 for a glance that is the eyes' alone */
  headTakes?: number;
  headFollow?: number;
  /**
   * walking (0-1): a look round behind turns the head back to the front from BEHIND_FADE.walk (rad from the front) rather
   * than BEHIND_FADE.still, so it stays over the shoulder longer while the body turns under it
   */
  behind?: number;
  /** the most the look may pitch the head down (rad; reading keeps the face up, the eyes drop) */
  pitchMax?: number;
  head?: { yaw?: number; pitch?: number; roll?: number };
  eyes?: { x?: number; y?: number };
  blink?: number;
  lids?: number;
  squint?: number;
  brows?: { L?: BrowPose; R?: BrowPose };
  mouth?: MouthShape;
}
export interface BodyPose {
  pelvis: THREE.Vector3;
  yaw: number;
  pitch?: number;
  roll?: number;
  spine?: { lean?: number; twist?: number; sway?: number };
  breath?: number;
  feet: { L: FootPose; R: FootPose };
  arms: { L: ArmPose; R: ArmPose };
  face: FacePose;
}

export const VISEMES = {
  closed: MOUTH_REST,
  A: { ...MOUTH_REST, open: 0.85, wide: 0.08, teeth: 0.75, tongue: 0.55 },
  E: { ...MOUTH_REST, open: 0.34, wide: 0.7, smile: 0.25, teeth: 1, tongue: 0.2 },
  I: { ...MOUTH_REST, open: 0.24, wide: 0.55, smile: 0.35, teeth: 1 },
  O: { ...MOUTH_REST, open: 0.62, round: 1, teeth: 0.25, tongue: 0.35 },
  U: { ...MOUTH_REST, open: 0.26, round: 1, wide: -0.2 },
  MBP: { ...MOUTH_REST, press: 1, wide: -0.05 },
  FV: { ...MOUTH_REST, open: 0.12, fv: 1, teeth: 1 },
  L: { ...MOUTH_REST, open: 0.45, wide: 0.2, teeth: 0.8, tongue: 0.9 },
  S: { ...MOUTH_REST, open: 0.14, wide: 0.45, smile: 0.1, teeth: 1 },
  smile: { ...MOUTH_REST, smile: 1, wide: 0.15 },
  laugh: { ...MOUTH_REST, open: 1, smile: 0.9, wide: 0.4, teeth: 0.85, tongue: 0.6 },
} satisfies Record<string, MouthShape>;
export type Viseme = keyof typeof VISEMES;

export function lerpMouth(a: MouthShape, b: MouthShape, u: number): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(a) as (keyof MouthShape)[]) o[k] = a[k] + (b[k] - a[k]) * u;
  return o;
}
export function addMouth(a: MouthShape, b: Partial<MouthShape>, w = 1): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(b) as (keyof MouthShape)[]) o[k] += (b[k] ?? 0) * w;
  return o;
}

export interface MouthKey {
  t: number;
  v: Viseme | MouthShape;
  w?: number;
}
/**
 * a timed viseme track → the mouth at t, with coarticulation: every key is a target the mouth moves
 * toward (a monotone cubic through the targets, never a snap); the mouth eases to rest `rest` s
 * before the first key and after the last.
 */
export function mouthAt(t: number, keys: MouthKey[], rest = 0.12): MouthShape {
  if (!keys.length) return MOUTH_REST;
  const shape = (k: MouthKey) => {
    const s = typeof k.v === 'string' ? VISEMES[k.v] : k.v;
    return k.w === undefined ? s : lerpMouth(MOUTH_REST, s, k.w);
  };
  if (t <= keys[0].t - rest || t >= keys[keys.length - 1].t + rest * 1.6) return MOUTH_REST;
  // binary search the segment (tracks are long)
  let lo = 0, hi = keys.length - 1;
  if (t < keys[0].t) {
    const u = (t - (keys[0].t - rest)) / rest;
    return lerpMouth(MOUTH_REST, shape(keys[0]), u * u * (3 - 2 * u));
  }
  if (t >= keys[hi].t) {
    const u = (t - keys[hi].t) / (rest * 1.6);
    return lerpMouth(shape(keys[hi]), MOUTH_REST, u * u * (3 - 2 * u));
  }
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (keys[m].t <= t) lo = m;
    else hi = m;
  }
  const a = keys[lo], b = keys[hi];
  const p0 = keys[Math.max(0, lo - 1)], p3 = keys[Math.min(keys.length - 1, hi + 1)];
  const sa = shape(a), sb = shape(b), s0 = shape(p0), s3 = shape(p3);
  const h = b.t - a.t;
  const u = h > 0 ? (t - a.t) / h : 1;
  const out = { ...MOUTH_REST };
  for (const k of Object.keys(MOUTH_REST) as (keyof MouthShape)[]) {
    const y0 = s0[k], y1 = sa[k], y2 = sb[k], y3 = s3[k];
    let m1 = ((y2 - y0) / Math.max(1e-3, b.t - p0.t)) * h;
    let m2 = ((y3 - y1) / Math.max(1e-3, p3.t - a.t)) * h;
    const d = y2 - y1;
    if (d === 0) m1 = m2 = 0;
    else {
      if (m1 * d < 0) m1 = 0;
      if (m2 * d < 0) m2 = 0;
      m1 = Math.sign(m1) * Math.min(Math.abs(m1), Math.abs(d) * 3);
      m2 = Math.sign(m2) * Math.min(Math.abs(m2), Math.abs(d) * 3);
    }
    const u2 = u * u, u3 = u2 * u;
    out[k] = (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * m2;
  }
  return out;
}

/** a natural blink: lids drop fast (70 ms), hold a beat, rise slower (170 ms) */
export function blinkAt(t: number, times: number[]) {
  let b = 0;
  for (const t0 of times) {
    const x = t - t0;
    if (x < -0.07 || x > 0.2) continue;
    if (x < 0) b = Math.max(b, 1 - (x / -0.07) ** 2);
    else if (x < 0.03) b = Math.max(b, 1);
    else b = Math.max(b, 1 - Math.pow((x - 0.03) / 0.17, 0.8));
  }
  return Math.max(0, Math.min(1, b));
}

/** finger presets (rad) */
export const HANDS = {
  relaxed: { curl: [0.45, 0.55, 0.65], tip: 0.9, spread: 0.06, thumb: 0.15, thumbCurl: 0.25 },
  flat: { curl: [0.06, 0.06, 0.08], tip: 0.3, spread: 0.08, thumb: -0.1, thumbCurl: 0.05 },
  rest: { curl: [0.32, 0.4, 0.48], tip: 0.7, spread: 0.06, thumb: 0.05, thumbCurl: 0.2 },
  pinch: { curl: [0.7, 1.15, 1.3], tip: 0.75, spread: 0.0, thumb: 0.55, thumbCurl: 0.35 },
  wrap: { curl: [1.0, 1.05, 1.1], tip: 0.85, spread: 0.0, thumb: 0.65, thumbCurl: 0.2 },
  fist: { curl: [1.5, 1.55, 1.6], tip: 1.2, spread: 0.0, thumb: 0.9, thumbCurl: 0.6 },
  point: { curl: [0.02, 1.45, 1.5], tip: 1.0, spread: 0.0, thumb: 0.8, thumbCurl: 0.5 },
  open: { curl: [0.1, 0.1, 0.12], tip: 0.2, spread: 0.2, thumb: -0.25, thumbCurl: 0.0 },
  carry: { curl: [0.4, 0.45, 0.5], tip: 0.5, spread: 0.04, thumb: 0.1, thumbCurl: 0.1 },
  phone: { curl: [0.55, 0.6, 0.7], tip: 0.6, spread: 0.0, thumb: 0.2, thumbCurl: 0.15 },
  rub: { curl: [0.25, 0.3, 0.35], tip: 0.4, spread: 0.05, thumb: 0.05, thumbCurl: 0.1 },
} satisfies Record<string, FingerPose>;

export function mixFingers(a: FingerPose, b: FingerPose, u: number): FingerPose {
  const L = (x = 0, y = 0) => x + (y - x) * u;
  return {
    curl: [L(a.curl[0], b.curl[0]), L(a.curl[1], b.curl[1]), L(a.curl[2], b.curl[2])],
    tip: L(a.tip ?? 0.8, b.tip ?? 0.8),
    spread: L(a.spread, b.spread),
    thumb: L(a.thumb, b.thumb),
    thumbCurl: L(a.thumbCurl, b.thumbCurl),
  };
}

/**
 * grip frames in HAND space (sculpt units × DIMS.hand applied by the caller via gripMatrix): where a
 * held prop's own grip frame sits. pinch: between the thumb and index pads; wrap: in the curled
 * fingers' channel; palm: flat on the palm; side: the hand flat against an object's side (the box).
 */
export const GRIPS: Record<string, { pos: V3; rot: [number, number, number] }> = {
  pinch: { pos: [0.016, -0.014, 0.068], rot: [0, 0, 0] },
  wrap: { pos: [0.004, -0.024, 0.056], rot: [0, 0, 0] },
  palm: { pos: [0.0, -0.016, 0.04], rot: [0, 0, 0] },
  side: { pos: [0.0, -0.018, 0.05], rot: [0, 0, 0] },
  fist: { pos: [0.004, -0.018, 0.05], rot: [0, 0, 0] },
  // a cylinder held round its body: its axis one radius (plus the skin) below the palm, at mid-palm, so the
  // palm lies on its wall and the fingers wrap the outside (hand space at a hand scale of ~1.5; palm 0.0115 thick)
  cupS: { pos: [0.002, -0.0377, 0.03], rot: [0, 0, 0] }, // the glass, r 0.037
  cupM: { pos: [0.002, -0.0417, 0.03], rot: [0, 0, 0] }, // a mug, r 0.043
  cupL: { pos: [0.002, -0.0477, 0.028], rot: [0, 0, 0] }, // the carton, r 0.052
};

// ------------------------------------------------------------------ wardrobes
interface Look {
  color: number;
  rough?: number;
  sheen?: number;
  coat?: number;
  coatRough?: number;
  wrap?: number;
  sss?: [number, number, number];
  speckle?: number;
  medium?: Medium;
  aoAlb?: number;
  envI?: number;
  transparent?: boolean;
  opacity?: number;
  metal?: number;
}
const SKIN_SSS: [number, number, number] = [0.95, 0.42, 0.3];
/** how much of the lamps' direct light the cast takes (a flag: faces by the pendant don't blow out) */
export const CAST_DIRECT = 0.7;
const skin = (c: number): Look => ({ color: c, rough: 0.5, sheen: 0.3, coat: 0.18, coatRough: 0.42, wrap: 0.45, sss: SKIN_SSS, speckle: 0.025, medium: 'skin', aoAlb: 0.5 });
const hair = (c: number): Look => ({ color: c, rough: 0.55, sheen: 0.45, coat: 0.12, coatRough: 0.4, wrap: 0.25, sss: [0.6, 0.4, 0.35], speckle: 0.02, medium: 'hair', aoAlb: 0.7 });
const cloth = (c: number, medium: Medium, o: Partial<Look> = {}): Look => ({ color: c, rough: 0.72, sheen: 0.5, coat: 0, wrap: 0.28, medium, aoAlb: 0.65, ...o });

export const WARDROBE: Record<CharId, Record<string, Look>> = {
  june: {
    skin: skin(FACE.june.skin),
    hair: hair(FAMILY.hair),
    top: cloth(0x34405a, 'jersey'),
    outer: cloth(0xe3d3bb, 'knit', { rough: 0.78, sheen: 0.8, wrap: 0.35, sss: [0.8, 0.6, 0.45], speckle: 0.05, aoAlb: 0.6 }),
    legs: cloth(0x3d5478, 'denim', { rough: 0.7, sheen: 0.4 }),
    trim: { color: 0x8a6a4a, rough: 0.35, coat: 0.6, sheen: 0, wrap: 0.1 },
    shoe: { color: 0xc96f5a, rough: 0.6, sheen: 0.3, coat: 0.15, wrap: 0.3 },
    sole: { color: 0xf2eee8, rough: 0.6, sheen: 0.1, coat: 0.1, wrap: 0.3 },
    brow: { color: FAMILY.brow, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3 },
    lash: { color: FAMILY.lash, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
  felix: {
    skin: skin(FACE.felix.skin),
    hair: hair(FAMILY.hair),
    top: cloth(0xe8ac3a, 'jersey', { wrap: 0.3, aoAlb: 0.7 }),
    outer: cloth(0x2e5f92, 'twill', { sheen: 0.45, wrap: 0.3, speckle: 0.04, aoAlb: 0.6 }),
    legs: cloth(0x2f3a52, 'twill', { sheen: 0.4 }),
    trim: { color: 0xf0ebe0, rough: 0.3, coat: 0.6, sheen: 0, wrap: 0.1 },
    shoe: { color: 0x34507a, rough: 0.6, sheen: 0.3, coat: 0.15, wrap: 0.3 },
    sole: { color: 0xf2eee8, rough: 0.6, sheen: 0.1, coat: 0.1, wrap: 0.3 },
    brow: { color: FAMILY.brow, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3 },
    lash: { color: FAMILY.lash, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
  okafor: {
    skin: skin(FACE.okafor.skin),
    hair: hair(0xc9c4bc),
    top: cloth(0x6f86a3, 'check', { sheen: 0.4 }),
    outer: cloth(0x7a2e3a, 'terry', { rough: 0.85, sheen: 0.9, wrap: 0.35, sss: [0.8, 0.5, 0.45], speckle: 0.05, aoAlb: 0.6 }),
    legs: cloth(0x6f86a3, 'check', { sheen: 0.4 }),
    trim: cloth(0x6e2632, 'terry', { rough: 0.85, sheen: 0.9 }),
    shoe: { color: 0x7a5a42, rough: 0.85, sheen: 0.7, coat: 0, wrap: 0.35 },
    sole: { color: 0x4a3a30, rough: 0.7, sheen: 0.2, coat: 0.05, wrap: 0.2 },
    glasses: { color: 0x3a2618, rough: 0.3, coat: 0.7, sheen: 0, wrap: 0.1 },
    lens: { color: 0xdde8f0, rough: 0.05, coat: 1, sheen: 0, wrap: 0, transparent: true, opacity: 0.25, envI: 1.2 },
    brow: { color: 0xd8d2ca, rough: 0.6, sheen: 0.4, coat: 0.1, wrap: 0.3 },
    lash: { color: 0x2a201a, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
  ada: {
    skin: skin(FACE.ada.skin),
    hair: hair(FAMILY.hair),
    top: cloth(0xe0664e, 'knit', { rough: 0.78, sheen: 0.7, wrap: 0.35, sss: [0.9, 0.5, 0.4], speckle: 0.04 }),
    outer: cloth(0x2b3a66, 'twill', { sheen: 0.4 }),
    legs: cloth(0x2f8a82, 'jersey', { sheen: 0.4 }),
    trim: { color: 0xf6f2ea, rough: 0.6, sheen: 0.5, coat: 0.05, wrap: 0.35 },
    shoe: { color: 0xf4f0ea, rough: 0.55, sheen: 0.2, coat: 0.15, wrap: 0.3 },
    sole: { color: 0xf08aa0, rough: 0.6, sheen: 0.1, coat: 0.1, wrap: 0.3 },
    pack: { color: 0xf2c23a, rough: 0.55, sheen: 0.3, coat: 0.25, wrap: 0.3 },
    bands: { color: 0xf08aa0, rough: 0.4, sheen: 0.2, coat: 0.4, wrap: 0.3 },
    brow: { color: FAMILY.brow, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3 },
    lash: { color: 0x22161a, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
};

// ------------------------------------------------------------------ math
const V = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const qE = (x: number, y: number, z: number, order: THREE.EulerOrder = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const qAxis = (axis: THREE.Vector3, a: number) => new THREE.Quaternion().setFromAxisAngle(axis, a);
export function basisQ(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
/** an orientation whose +Z is `z` and whose +Y is as close to `yHint` as possible */
export function frameZY(z: THREE.Vector3, yHint: THREE.Vector3) {
  const Z = z.clone().normalize();
  const Y = yHint.clone().addScaledVector(Z, -yHint.dot(Z));
  if (Y.lengthSq() < 1e-8) Y.set(0, 1, 0).addScaledVector(Z, -Z.y);
  Y.normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  return basisQ(X, Y, Z);
}
const mirrorQ = (q: THREE.Quaternion) => new THREE.Quaternion(q.x, -q.y, -q.z, q.w);

/** smoothstep of x from a to b */
/** a look round behind this far (rad, from the front) starts to turn the head back to the front: still, and walking (from
 * 2.45 and 2.85 the head came back across the last 0.3-0.7 rad, and as the body turned under a look behind it swung from
 * one shoulder to the other at 13-17 rad/s: 13's June round her chair at 2.2 s, 08's Felix at 13.6 s) */
const BEHIND_FADE = { still: 2.2, walk: 2.5 };
/**
 * the eyes' aim: `converge` of the true convergence (0 aims both from between them, in parallel), and `splay` of the
 * socket's splay turned back (0 leaves the iris in the middle of its socket for a look straight ahead). The toy's eyes are
 * 16 cm apart, so aimed each from its own centre at someone 0.9 m off and turned back by the full splay, both irises sat
 * 7-12 deg in toward the nose: in a three-quarter close the far one sat at its inner corner and the pair read as cross-eyed
 * and as looking the other way (16's June at 9.9 s; at 3.0 s, near frontal, too)
 */
const EYE_AIM = { converge: 0, splay: 0 };
/**
 * an eye turns at most `max` (rad) from its socket's axis, softly from `soft`, and the head turns the rest of the way: the
 * iris is 34 deg across and the face cuts the ball at about 39 deg, so turned the old 0.55 in its socket the iris went
 * round past the cap, and seen from the other side the eye was all white (14's Felix looking back at June at 1.0 and 13.2
 * s, at the stove behind him at 35.6 s). Seen from the side (the lens `side` rad round from the socket's axis, the limit
 * eased over that), an eye turns away from the lens at most `away`: turned away from a lens behind him, the iris was round
 * the far side of the ball even inside `max`, and only the white showed; and up or down at most `sidePitch`: looking down
 * 20 deg in it, seen from the side, the iris sat under the lower lid, a fifth of it showing (14's Felix at 1.0 s). A look
 * past both the eyes' limit and the head's (the neck at 1.2 rad, or a set head) falls short there: a gaze a little short
 * reads, a white eye doesn't. The lens is the camera that draws the eye (eyesFor). (The dark crescent in the opening's
 * corner in 11 at 43.8 s and 13 at 61.8-63.8 s, as released, was this too: the iris and pupil turned edge-on into the
 * corner. The ball is a whole sphere turning about its centre, so no turn opens a gap round it)
 */
const EYE_TURN = { soft: 0.25, max: 0.35, away: 0.04, side: [0.6, 1.5] as const, sidePitch: 0.1 };
/** EYE_TURN's soft limit on a turn in the socket (rad), at most `m` */
function eyeTurn(x: number, m: number = EYE_TURN.max) {
  const a = Math.abs(x), k = Math.min(EYE_TURN.soft, m * 0.7);
  return a <= k ? x : Math.sign(x) * (k + (m - k) * Math.tanh((a - k) / (m - k)));
}
/** the head's turn toward a look, eased into the neck's limit (1.2 rad) over its last 0.3 rad: a hard stop at it started the
 * face turning with the body at once, and a soft limit all the way (tanh) left a head turned well round 0.15 rad short */
function neckLimit(x: number) {
  const K = 0.9, M = 1.2, a = Math.abs(x);
  return Math.sign(x) * (a < K ? a : K + (M - K) * Math.tanh((a - K) / (M - K)));
}
const ss01 = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * two-bone IK: root S → target W with lengths L1, L2, the middle joint bending toward `pole`. Within `soft` of full
 * reach the reach eases toward it (soft IK) instead of stopping dead: at the hard stop the middle joint's bend goes as
 * the square root of the shortfall, so a limb straightening or bending again flicked its elbow or knee 2-4 cm between
 * two sub-frames (13's Felix rising with his arms out on the table, June's trailing leg)
 */
const IK_SOFT = { arm: 0.01, leg: 0.004 };
function twoBone(S: THREE.Vector3, W: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3, soft = 0) {
  const d = W.clone().sub(S);
  let len = d.length();
  const max = L1 + L2 - 1e-4;
  if (soft > 0 && len > max - soft) len = max - soft * Math.exp(-(len - (max - soft)) / soft);
  len = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min(max, len));
  const dn = d.lengthSq() > 1e-12 ? d.normalize() : new THREE.Vector3(0, -1, 0);
  const ed = pole.clone().addScaledVector(dn, -pole.dot(dn));
  if (ed.lengthSq() < 1e-10) ed.set(0, 0, 1).addScaledVector(dn, -dn.z);
  ed.normalize();
  const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len);
  const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const M = S.clone().addScaledVector(dn, x).addScaledVector(ed, h);
  const E = S.clone().addScaledVector(dn, len);
  return { M, E };
}
/** the rotation taking a bind segment pair (a1 then a2, hinge n) onto a posed pair */
function segFrames(bA: THREE.Vector3, bB: THREE.Vector3, bC: THREE.Vector3, pA: THREE.Vector3, pB: THREE.Vector3, pC: THREE.Vector3, fallbackN: THREE.Vector3) {
  const xr = bB.clone().sub(bA).normalize();
  const yr = bC.clone().sub(bB).normalize();
  let nr = new THREE.Vector3().crossVectors(xr, yr);
  if (nr.lengthSq() < 1e-8) nr = fallbackN.clone();
  nr.normalize();
  const xp = pB.clone().sub(pA).normalize();
  const yp = pC.clone().sub(pB).normalize();
  let np = new THREE.Vector3().crossVectors(xp, yp);
  if (np.lengthSq() < 1e-8) np = fallbackN.clone();
  np.normalize();
  // keep the hinge's sense (a straight-then-bent flip would twist the limb)
  if (np.dot(nr) < 0 && xp.dot(yp) > 0.999) np.negate();
  const frame = (a1: THREE.Vector3, n: THREE.Vector3) => basisQ(a1, n, new THREE.Vector3().crossVectors(a1, n));
  const q1 = frame(xp, np).multiply(frame(xr, nr).invert());
  const q2 = frame(yp, np).multiply(frame(yr, nr).invert());
  return { q1, q2 };
}

interface HandRig {
  frame: THREE.Group;
  mesh: THREE.SkinnedMesh;
  bones: THREE.Bone[];
  bind: THREE.Vector3[];
  mirror: boolean;
}

export class ToyCharacter {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly bind: Record<BoneName, THREE.Vector3>;
  readonly S: number;
  readonly face: FaceUniforms;
  readonly eyes: { group: THREE.Group; ball: THREE.Mesh; lidU: THREE.Object3D; lidD: THREE.Object3D; uni: ReturnType<typeof eyeMaterial>['uniforms'] }[] = [];
  readonly brows: THREE.Group[] = [];
  readonly headGroup = new THREE.Group();
  readonly neckGroup = new THREE.Group();
  readonly chestGroup = new THREE.Group();
  readonly feet: Record<'L' | 'R', THREE.Group> = { L: new THREE.Group(), R: new THREE.Group() };
  readonly hands = {} as Record<'L' | 'R', HandRig>;
  readonly anchors: ReturnType<typeof faceAnchors>;
  readonly skinMats: THREE.MeshPhysicalMaterial[] = [];
  readonly allMats: { m: THREE.MeshPhysicalMaterial; envI: number }[] = [];
  private q = new Map<BoneName, THREE.Quaternion>();
  private p = new Map<BoneName, THREE.Vector3>();
  meshes: THREE.Mesh[] = [];

  private constructor(readonly id: CharId) {
    // named for the interaction QA (render/toy-qa.ts finds the cast by name)
    this.root.name = `toy-${id}`;
    this.anchors = faceAnchors(id);
    const J = bindJoints(id);
    this.bind = Object.fromEntries(BONES.map((b) => [b, V(J[b])])) as Record<BoneName, THREE.Vector3>;
    this.S = DIMS[id].S;
    this.root.scale.setScalar(this.S);
    const F = FACE[id];
    const A = this.anchors;
    this.face = faceUniforms({ mouth: A.mouth, hw: F.mouth.hw, curve: A.mouthCurve, blush: F.blush, blushAmt: F.blushAmt, lip: F.lip, lipAmt: F.lipAmt, stubble: F.stubble, stubbleCol: F.stubbleCol, noseY: F.nose.y, jaw: id === 'ada' ? 0.006 : 0.008 });
  }

  static async create(id: CharId, env: THREE.Texture) {
    const c = new ToyCharacter(id);
    await c.build(env);
    return c;
  }

  private async build(env: THREE.Texture) {
    const id = this.id;
    const W = WARDROBE[id];
    const names = [...PIECES[id]];
    const [geoList, handGeo] = await Promise.all([Promise.all(names.map(async (p) => [p, await piece(id, p)] as const)), piece('june', HAND_PIECE)]);
    const geo = Object.fromEntries(geoList) as Record<string, THREE.BufferGeometry>;
    const look = (l: Look, extra: Partial<Parameters<typeof vinyl>[0]> = {}) => {
      const envI = l.envI ?? 0.4;
      const m = vinyl({ color: l.color, rough: l.rough, sheen: l.sheen, coat: l.coat, coatRough: l.coatRough, wrap: l.wrap, sss: l.sss, speckle: l.speckle, medium: l.medium, aoAlb: l.aoAlb, ao: true, env, envI, metal: l.metal, transparent: l.transparent, opacity: l.opacity, direct: CAST_DIRECT, ...extra });
      this.allMats.push({ m, envI });
      return m;
    };
    const skinM = look(W.skin);
    const faceM = look(W.skin, { face: this.face });
    const lidM = look(W.skin, { aoAlb: 0.25, wrap: 0.25, sss: [0.7, 0.55, 0.5] });
    this.skinMats.push(skinM, faceM, lidM);

    // the body skeleton: flat bones under the root, posed in figure space every sub-frame
    const inv: THREE.Matrix4[] = [];
    for (const b of BONES) {
      const bone = new THREE.Bone();
      bone.name = b;
      bone.position.copy(this.bind[b]);
      this.root.add(bone);
      this.bones.push(bone);
      inv.push(new THREE.Matrix4().makeTranslation(-this.bind[b].x, -this.bind[b].y, -this.bind[b].z));
    }
    const skeleton = new THREE.Skeleton(this.bones, inv);
    // (?toyhide=neck,top: hide pieces by name, for looking inside a figure)
    const hide = typeof location !== 'undefined' ? new Set((new URLSearchParams(location.search).get('toyhide') ?? '').split(',')) : new Set<string>();
    const skinned = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
      const mesh = new THREE.SkinnedMesh(g, m);
      mesh.name = name;
      mesh.visible = !hide.has(name);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };
    const rigid = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, name: string) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.name = name;
      mesh.visible = !hide.has(name);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };
    const kit = (name: string) => (geo[name] ? look(W[name] ?? W.top, name === 'outer' && geo.outer.getAttribute('knit') ? { knitAttr: true } : {}) : null);
    for (const n of ['top', 'outer', 'legs', 'trim'] as const) if (geo[n]) skinned(geo[n], kit(n)!, n);
    if (geo.arms) skinned(geo.arms, skinM, 'arms');
    // rigid on bones: geometry in bind figure space, the group carries the bone's motion
    this.root.add(this.neckGroup, this.chestGroup);
    rigid(geo.neck, skinM, this.neckGroup, 'neck');
    if (geo.glasses) rigid(geo.glasses, look(W.glasses), this.chestGroup, 'glasses');
    if (geo.lens) {
      const lm = look(W.lens);
      lm.depthWrite = false;
      rigid(geo.lens, lm, this.chestGroup, 'lens').castShadow = false;
    }
    if (geo.pack) rigid(geo.pack, look(W.pack), this.chestGroup, 'pack');
    // feet (foot space)
    const shoeL = geo.shoe;
    const soleL = geo.sole;
    const shoeM = look(W.shoe);
    const soleM = look(W.sole);
    for (const s of ['L', 'R'] as const) {
      this.root.add(this.feet[s]);
      rigid(s === 'L' ? shoeL : mirrorX(shoeL), shoeM, this.feet[s], 'shoe');
      rigid(s === 'L' ? soleL : mirrorX(soleL), soleM, this.feet[s], 'sole');
    }
    // the head (head space: origin at the head pivot)
    this.root.add(this.headGroup);
    this.headGroup.scale.setScalar(DIMS[id].headScale);
    rigid(geo.head, faceM, this.headGroup, 'head');
    rigid(geo.hair, look(W.hair), this.headGroup, 'hair');
    // the top of the hair (head space), for framing headroom
    for (const g of [geo.head, geo.hair]) {
      g.computeBoundingBox();
      this.crownY = Math.max(this.crownY, g.boundingBox!.max.y);
    }
    if (geo.bands) rigid(geo.bands, look(W.bands), this.headGroup, 'bands');
    const F = FACE[id];
    const A = this.anchors;
    const browM = look(W.brow);
    const lashM = look(W.lash);
    for (const s of [1, -1]) {
      const group = new THREE.Group();
      group.position.set(A.eyeL[0] * s, A.eyeL[1], A.eyeL[2]);
      group.rotation.set(0, F.eye.splay * s, 0);
      group.scale.set(s, 1, 1);
      this.headGroup.add(group);
      const { mat, uniforms } = eyeMaterial(F.iris, F.irisA, F.pupilA);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(F.eye.r, 64, 48), mat);
      group.add(ball);
      const lidU = rigid(geo.lidU, lidM, group, 'lidU');
      const lidD = rigid(geo.lidD, lidM, group, 'lidD');
      const lash = rigid(geo.lash, lashM, lidU, 'lash');
      for (const m of [lidU, lidD, lash]) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
      this.eyes.push({ group, ball, lidU, lidD, uni: uniforms });
      // (EYE_TURN's lens: whichever camera draws the eye, its ball and lids turn for it, eyesFor)
      for (const m of [ball, lidU, lidD, lash]) m.onBeforeRender = (_r, _s, camera) => this.eyesFor(camera);
      const bg = new THREE.Group();
      bg.position.set(A.browL[0] * s, A.browL[1], A.browL[2] + 0.0015);
      bg.rotation.set(A.browPitch, A.browYaw * s, 0, 'YXZ');
      bg.scale.set(s, 1, 1);
      this.headGroup.add(bg);
      const inner = new THREE.Group();
      bg.add(inner);
      rigid(geo.brow, browM, inner, 'brow').castShadow = false;
      this.brows.push(inner);
    }
    // hands: one skinned hand (right), mirrored for the left, each with its own small skeleton
    const hb = handBindJoints();
    for (const side of ['R', 'L'] as const) {
      const mir = side === 'L';
      const frame = new THREE.Group();
      frame.scale.setScalar(DIMS[id].hand);
      this.root.add(frame);
      const g = mir ? mirrorX(handGeo) : handGeo;
      const bind = hb.map((p) => new THREE.Vector3(mir ? -p[0] : p[0], p[1], p[2]));
      const bones = HAND_BONES.map((n, i) => {
        const b = new THREE.Bone();
        b.name = n;
        b.position.copy(bind[i]);
        frame.add(b);
        return b;
      });
      const sk = new THREE.Skeleton(bones, bind.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
      const mesh = new THREE.SkinnedMesh(g, skinM);
      mesh.name = `hand${side}`;
      mesh.bind(sk, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      frame.add(mesh);
      this.meshes.push(mesh);
      this.hands[side] = { frame, mesh, bones, bind, mirror: mir };
    }
  }

  // ---------------------------------------------------------------- posing
  private set(b: BoneName, q: THREE.Quaternion, p: THREE.Vector3) {
    this.q.set(b, q);
    this.p.set(b, p);
    const bone = this.bones[BI[b]];
    bone.position.copy(p);
    bone.quaternion.copy(q);
  }
  /** a child pivot carried by its posed parent */
  private carry(parent: BoneName, child: BoneName) {
    return this.bind[child].clone().sub(this.bind[parent]).applyQuaternion(this.q.get(parent)!).add(this.p.get(parent)!);
  }
  /** place a group so geometry in bind figure space follows bone b */
  private onBone(g: THREE.Object3D, b: BoneName) {
    const q = this.q.get(b)!;
    g.quaternion.copy(q);
    g.position.copy(this.p.get(b)!).sub(this.bind[b].clone().applyQuaternion(q));
  }
  /** world → figure */
  private fig(w: THREE.Vector3) {
    return w.clone().multiplyScalar(1 / this.S);
  }

  pose(P: BodyPose) {
    const d = DIMS[this.id];
    const br = P.breath ?? 0;
    // pelvis and spine
    const hipsQ = qE(P.pitch ?? 0, P.yaw, P.roll ?? 0);
    this.set('hips', hipsQ, this.fig(P.pelvis));
    const sp = P.spine ?? {};
    const lean = sp.lean ?? 0, twist = sp.twist ?? 0, sway = sp.sway ?? 0;
    const spineQ = hipsQ.clone().multiply(qE(lean * 0.45, twist * 0.4, sway * 0.5));
    this.set('spine', spineQ, this.carry('hips', 'spine'));
    const chestQ = spineQ.clone().multiply(qE(lean * 0.55 + d.stoop - br * 0.03, twist * 0.6, sway * 0.5));
    this.set('chest', chestQ, this.carry('spine', 'chest'));
    this.onBone(this.chestGroup, 'chest');
    // head and neck: the look turns the head part of the way, the eyes do the rest
    const F = P.face;
    const H = F.head ?? {};
    const neckP = this.carry('chest', 'neck');
    let lookYaw = 0, lookPitch = 0;
    let lookFig: THREE.Vector3 | null = null;
    if (F.look) {
      lookFig = this.fig(F.look);
      const headFig = F.headLook ? this.fig(F.headLook) : lookFig;
      const eyeMid = neckP.clone().add(new THREE.Vector3(0, (d.head - d.neck) + this.anchors.eyeL[1], this.anchors.eyeL[2]).applyQuaternion(chestQ));
      const dv = headFig.clone().sub(eyeMid).applyQuaternion(chestQ.clone().invert());
      lookYaw = Math.atan2(dv.x, dv.z);
      lookPitch = -Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
    }
    const follow = F.headFollow ?? 0.7;
    // (a target round behind turns the head back to the front as it goes, eased over the back so it never turns fast:
    // clamped at ±1.2, the head spun from one shoulder to the other inside a frame as June walked past Felix with her back
    // to him, 13 at 2.6 s, and as Okafor passed behind Felix at the door, 10 at 32.4 s; walking, only nearer the back: from
    // 2.45 rad it turned Felix's face from the lens through 08's walk to the counter, where the released film looks back
    // over his shoulder)
    // (and it saturates softly toward the neck's limit: stopping dead at it, the face began turning with the body at once)
    const fade0 = BEHIND_FADE.still + (BEHIND_FADE.walk - BEHIND_FADE.still) * (F.behind ?? 0);
    const back = ss01(fade0, Math.PI, Math.abs(lookYaw));
    // (EYE_TURN: what the eyes can't turn in their sockets, the head turns, within the neck's limit; the behind-fade takes
    // it all back together: added after the fade, the head stayed at the limit until the fade was well on and then swung
    // back at twice the speed, 19's June at 59.2 s, 11 cm a 60th of a second)
    const need = lookYaw - neckLimit(lookYaw * follow);
    const yaw = Math.max(-1.2, Math.min(1.2, neckLimit(lookYaw * follow + (need - eyeTurn(need)) * (F.headTakes ?? 1)) * (1 - back) + (H.yaw ?? 0)));
    const lookP = lookPitch * follow * 0.75;
    const pitch = (F.pitchMax !== undefined ? Math.min(lookP, F.pitchMax) : lookP) + (H.pitch ?? 0) - d.stoop * 0.8 + br * 0.012;
    const roll = H.roll ?? 0;
    const neckQ = chestQ.clone().multiply(qE(pitch * 0.35, yaw * 0.3, roll * 0.3));
    this.set('neck', neckQ, neckP);
    const headQ = neckQ.clone().multiply(qE(pitch * 0.65, yaw * 0.7, roll * 0.7));
    this.set('head', headQ, this.carry('neck', 'head'));
    this.onBone(this.neckGroup, 'neck');
    this.headGroup.position.copy(this.p.get('head')!);
    this.headGroup.quaternion.copy(headQ);
    // legs
    for (const s of ['L', 'R'] as const) this.poseLeg(s, P.feet[s], hipsQ);
    // arms
    for (const s of ['L', 'R'] as const) this.poseArm(s, P.arms[s], chestQ, br);
    this.poseFace(F, lookFig);
  }

  private poseLeg(side: 'L' | 'R', f: FootPose, hipsQ: THREE.Quaternion) {
    const d = DIMS[this.id];
    const th = side === 'L' ? 'thighL' : 'thighR';
    const sh = side === 'L' ? 'shinL' : 'shinR';
    const ft = side === 'L' ? 'footL' : 'footR';
    const hip = this.carry('hips', th);
    const ank = this.fig(f.pos);
    const fwd = new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    const hipFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(hipsQ);
    const pole = fwd.clone().add(hipFwd).normalize().add(new THREE.Vector3(0, 0.05, 0));
    const { M, E } = twoBone(hip, ank, d.thigh, d.shin, pole, IK_SOFT.leg);
    const lat = new THREE.Vector3(1, 0, 0).applyQuaternion(hipsQ);
    const { q1, q2 } = segFrames(this.bind[th], this.bind[sh], this.bind[ft], hip, M, E, lat);
    this.set(th, q1, hip);
    this.set(sh, q2, M);
    const fq = qE(-(f.pitch ?? 0), f.yaw, f.roll ?? 0);
    this.set(ft, fq, E);
    const g = this.feet[side];
    g.position.copy(E);
    g.quaternion.copy(fq);
  }

  private poseArm(side: 'L' | 'R', a: ArmPose, chestQ: THREE.Quaternion, br: number) {
    const d = DIMS[this.id];
    const clav = side === 'L' ? 'clavL' : 'clavR';
    const up = side === 'L' ? 'upperL' : 'upperR';
    const fo = side === 'L' ? 'foreL' : 'foreR';
    const ha = side === 'L' ? 'handL' : 'handR';
    const sgn = side === 'L' ? 1 : -1;
    const shrug = (a.shrug ?? 0) + br * 0.3;
    const clavQ = chestQ.clone().multiply(qE(0, 0, 0.1 * shrug * sgn));
    this.set(clav, clavQ, this.carry('chest', clav));
    const S = this.carry(clav, up);
    const W = this.fig(a.wrist);
    const lat = new THREE.Vector3(sgn, 0, 0).applyQuaternion(chestQ);
    const pole = a.pole ? a.pole.clone() : lat.clone().multiplyScalar(0.6).add(new THREE.Vector3(0, -0.5, -0.6).applyQuaternion(chestQ));
    const { M, E } = twoBone(S, W, d.upper, d.fore, pole, IK_SOFT.arm);
    const { q1, q2 } = segFrames(this.bind[up], this.bind[fo], this.bind[ha], S, M, E, lat);
    this.set(up, q1, S);
    this.set(fo, q2, M);
    this.set(ha, a.hand.clone(), E);
    const H = this.hands[side];
    H.frame.position.copy(E);
    H.frame.quaternion.copy(a.hand);
    this.poseFingers(H, a.fingers ?? HANDS.relaxed);
  }

  private poseFingers(H: HandRig, f: FingerPose) {
    const X = new THREE.Vector3(1, 0, 0);
    const Y = new THREE.Vector3(0, 1, 0);
    const Z = new THREE.Vector3(0, 0, 1);
    const tip = f.tip ?? 0.85;
    const out: THREE.Quaternion[] = [new THREE.Quaternion()];
    const pos: THREE.Vector3[] = [H.bind[0].clone()];
    const bindR = handBindJoints().map((p) => V(p));
    for (let i = 0; i < 3; i++) {
      const spread = (1 - i) * (f.spread ?? 0);
      const c1 = f.curl[i] - HAND.bindCurl;
      const c2 = f.curl[i] * tip - HAND.bindCurl;
      const q1 = qAxis(Y, spread).multiply(qAxis(X, c1));
      const q2 = q1.clone().multiply(qAxis(X, c2));
      const root = bindR[1 + i * 2];
      const knuckle = bindR[2 + i * 2];
      out.push(q1, q2);
      pos.push(root.clone(), knuckle.clone().sub(root).applyQuaternion(q1).add(root));
    }
    {
      const across = (f.thumb ?? 0) - 0.0;
      const tr = bindR[7];
      const tk = bindR[8];
      const q1 = qAxis(Z, -across * 0.9).multiply(qAxis(Y, -across * 0.5));
      const bendAxis = new THREE.Vector3().crossVectors(V(HAND.thumbDir), new THREE.Vector3(0, -1, 0)).normalize();
      const q2 = q1.clone().multiply(qAxis(bendAxis, (f.thumbCurl ?? 0.2) - HAND.thumbBend * 0.5));
      out.push(q1, q2);
      pos.push(tr.clone(), tk.clone().sub(tr).applyQuaternion(q1).add(tr));
    }
    H.bones.forEach((b, i) => {
      const q = H.mirror ? mirrorQ(out[i]) : out[i];
      const p = pos[i].clone();
      if (H.mirror) p.x = -p.x;
      b.position.copy(p);
      b.quaternion.copy(q);
    });
  }

  private poseFace(Fp: FacePose, lookFig: THREE.Vector3 | null) {
    const F = FACE[this.id];
    const blink = Fp.blink ?? 0;
    const droop = Fp.lids ?? 0;
    const squint = Fp.squint ?? 0;
    this.headGroup.updateMatrix();
    const headInv = this.headGroup.matrix.clone().invert();
    const tgtHead = lookFig ? lookFig.clone().applyMatrix4(headInv) : null;
    const eyeMid = new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]);
    this.eyes.forEach((e, i) => {
      let yaw = 0;
      let pitch = 0;
      if (tgtHead) {
        e.group.updateMatrix();
        // (EYE_AIM: the target as seen from between the eyes, `converge` of the way to as seen from this one)
        const aim = tgtHead.clone().add(e.group.position.clone().sub(eyeMid).multiplyScalar(1 - EYE_AIM.converge));
        const loc = aim.applyMatrix4(e.group.matrix.clone().invert());
        yaw = Math.atan2(loc.x, loc.z) + F.eye.splay * (1 - EYE_AIM.splay);
        pitch = Math.atan2(-loc.y, Math.hypot(loc.x, loc.z));
        // (a target round behind the head brings the eyes back to the middle: clamped, they flipped from one corner to
        // the other as it crossed straight behind)
        yaw = Math.max(-1.2, Math.min(1.2, yaw)) * (1 - ss01(1.6, Math.PI, Math.abs(yaw)));
      }
      const dx = (Fp.eyes?.x ?? 0) * (i === 0 ? 1 : -1);
      this.eyeWant[i] = { yaw: yaw + dx, pitch: Math.max(-0.4, Math.min(0.45, pitch + (Fp.eyes?.y ?? 0))) };
    });
    this.eyeLids = { blink, droop, squint };
    this.eyeLens.set(NaN, NaN, NaN);
    this.aimEyes(null);
    const BRK = 0.0065;
    (['L', 'R'] as const).forEach((s, i) => {
      const b = Fp.brows?.[s] ?? {};
      const g = this.brows[i];
      const raise = (b.raise ?? 0) - droop * 0.15;
      g.position.set(-(b.worry ?? 0) * 0.002, raise * BRK + (b.worry ?? 0) * 0.002 - (b.angry ?? 0) * 0.003, 0);
      g.rotation.set(0, 0, -(b.worry ?? 0) * 0.32 + (b.angry ?? 0) * 0.3);
    });
    setMouth(this.face, Fp.mouth ?? MOUTH_REST);
  }

  /** each eye's turn in its socket as the look asks it (yaw with the eyes' own offsets, pitch), and the lids' inputs */
  private eyeWant: { yaw: number; pitch: number }[] = [];
  private eyeLids = { blink: 0, droop: 0, squint: 0 };
  /** the lens (world) the eyes are turned for now (NaN: none since the last pose) */
  private eyeLens = new THREE.Vector3(NaN, NaN, NaN);
  /**
   * the eyes turned as asked within EYE_TURN, the lens at `lens` (world; null: no lens, only the turn's limit), and the
   * lids that follow the turn
   */
  private aimEyes(lens: THREE.Vector3 | null) {
    const F = FACE[this.id];
    const { blink, droop, squint } = this.eyeLids;
    this.eyes.forEach((e, i) => {
      const want = this.eyeWant[i] ?? { yaw: 0, pitch: 0 };
      // (EYE_TURN: from the side, hardly at all away from the lens)
      let mx = EYE_TURN.max;
      let kSide = 0;
      if (lens) {
        const lc = lens.clone().applyMatrix4(e.group.matrixWorld.clone().invert());
        const cy = Math.atan2(lc.x, lc.z);
        kSide = ss01(EYE_TURN.side[0], EYE_TURN.side[1], Math.abs(cy));
        if (want.yaw * cy < 0) mx = EYE_TURN.max + (EYE_TURN.away - EYE_TURN.max) * kSide;
      }
      const yaw = eyeTurn(want.yaw, mx);
      const pitch = want.pitch + (eyeTurn(want.pitch, EYE_TURN.sidePitch) - want.pitch) * kSide;
      e.ball.rotation.set(pitch, yaw, 0, 'YXZ');
      const m3 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e.ball.rotation));
      e.uni.uGaze.value.copy(m3);
      const open = F.lidUp - droop * 0.32 - pitch * 0.75 - squint * 0.08;
      const shut = -0.16 - pitch * 0.2;
      const eU = open + (shut - open) * blink;
      const lowOpen = F.lidDown + squint * 0.32 - pitch * 0.3;
      const eD = lowOpen + (shut - 0.035 - lowOpen) * blink * 0.75;
      e.lidU.rotation.set(-eU, 0, 0);
      e.lidD.rotation.set(-eD, 0, 0);
      e.uni.uLidU.value = eU;
      e.uni.uLidD.value = eD;
    });
  }
  /**
   * the eyes for the camera that draws them (the ball's and the lids' onBeforeRender): only the drawing lens knows which
   * side of the ball the iris must stay on, and it isn't known when the cast is posed (the eye-line cheat's camera, on
   * the Blocking's heads, sat 40 deg round from the shot's lens for 01's June at 36.4 s, and the overture's last shot
   * is framed by the exterior look after the kitchen's own camera: 00's Felix at 42.6-44.1 s). Turned once per lens and
   * pose, the eye's world matrices brought up to date; any pass that draws them with another camera turns them for that
   * camera while it draws (the shadow passes call onBeforeShadow, not this, and the eyes cast no shadow)
   */
  private eyesFor(camera: THREE.Camera) {
    const p = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (p.equals(this.eyeLens)) return;
    this.eyeLens.copy(p);
    this.aimEyes(p);
    for (const e of this.eyes) e.group.updateMatrixWorld(true);
  }

  // ---------------------------------------------------------------- queries (world space; call after pose)
  /** the world matrix of a hand's frame (wrist origin; +Z fingertips, +Y back of hand) */
  handWorld(side: 'L' | 'R') {
    const f = this.hands[side].frame;
    f.updateWorldMatrix(true, false);
    return f.matrixWorld.clone();
  }
  /**
   * the lowest point of a posed hand's surface (world y): the palm's underside corners and every finger and
   * thumb joint and tip, less their radii (for resting a hand on the table without sinking into it)
   */
  handLowest(side: 'L' | 'R') {
    let low = Infinity;
    for (const q of this.handPoints(side)) low = Math.min(low, q.y);
    return low;
  }
  /**
   * the posed hand's underside as points (world): each a sample of the palm, a finger or the thumb, its y already less its
   * radius, so a point's y is the lowest the hand reaches there (for resting a hand on the table without sinking into it)
   */
  handPoints(side: 'L' | 'R') {
    const H = this.hands[side];
    H.frame.updateWorldMatrix(true, true);
    const k = this.S * DIMS[this.id].hand;
    const P = HAND.palm;
    const out: THREE.Vector3[] = [];
    const at = (o: THREE.Object3D, p: THREE.Vector3, r: number) => {
      const w = p.applyMatrix4(o.matrixWorld);
      w.y -= r * k;
      out.push(w);
    };
    const mx = H.mirror ? -1 : 1;
    // (the frame and the bones are in hand space; their world matrices carry the figure's and the hand's scale)
    for (const x of [-P.w, P.w]) for (const z of [0.004, P.len]) at(H.frame, new THREE.Vector3(x, -P.th, z), 0);
    HAND.fingers.forEach((fg, i) => {
      const b1 = H.bones[1 + i * 2], b2 = H.bones[2 + i * 2];
      at(b1, new THREE.Vector3(), fg.r);
      at(b2, new THREE.Vector3(), fg.r * 0.96);
      const d2 = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), HAND.bindCurl * 2).multiplyScalar(fg.l2);
      at(b2, d2, fg.r * 0.86);
    });
    const t1 = H.bones[7], t2 = H.bones[8];
    at(t1, new THREE.Vector3(), HAND.thumb.r);
    at(t2, new THREE.Vector3(), HAND.thumb.r * 0.92);
    at(t2, new THREE.Vector3(HAND.thumbDir[0] * mx, HAND.thumbDir[1], HAND.thumbDir[2]).multiplyScalar(HAND.thumb.l2), HAND.thumb.r * 0.82);
    return out;
  }

  /** the world matrix where a held prop's grip frame should go */
  gripWorld(side: 'L' | 'R', grip: keyof typeof GRIPS) {
    const g = GRIPS[grip];
    const m = new THREE.Matrix4().compose(V(side === 'L' ? [-g.pos[0], g.pos[1], g.pos[2]] : g.pos), qE(g.rot[0], g.rot[1], g.rot[2]), new THREE.Vector3(1, 1, 1));
    const w = this.handWorld(side).multiply(m);
    // strip the hand's scale: a prop hung on this frame keeps its own size
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    w.decompose(pos, q, sc);
    return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1));
  }
  /** a grip's offset in world metres within the hand frame (for solving where the wrist goes to put a grip on a target) */
  gripLocal(side: 'L' | 'R', grip: keyof typeof GRIPS) {
    const g = GRIPS[grip];
    const k = this.S * DIMS[this.id].hand;
    return new THREE.Vector3(side === 'L' ? -g.pos[0] : g.pos[0], g.pos[1], g.pos[2]).multiplyScalar(k);
  }
  headWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, 0.13, 0.02).applyMatrix4(this.headGroup.matrixWorld);
  }
  private crownY = 0;
  /** the top of the head, hair included (world) */
  crownWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, this.crownY, 0).applyMatrix4(this.headGroup.matrixWorld);
  }
  /** a point on the skin of a cheek (world; side +1 = the character's left), for measuring skin exposure */
  cheekWorld(side: 1 | -1) {
    this.headGroup.updateWorldMatrix(true, false);
    const ck = FACE[this.id].cheek;
    return new THREE.Vector3(side * (ck.c[0] + ck.r[0] * 0.35), ck.c[1] + ck.r[1] * 0.3, ck.c[2] + ck.r[2] * 0.85).applyMatrix4(this.headGroup.matrixWorld);
  }
  eyeWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]).applyMatrix4(this.headGroup.matrixWorld);
  }
  faceWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, this.anchors.eyeL[1] - 0.01, this.anchors.eyeL[2] + 0.03).applyMatrix4(this.headGroup.matrixWorld);
  }
  headQuat() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Quaternion().setFromRotationMatrix(this.headGroup.matrixWorld);
  }
  /** a bone's posed pivot in world metres */
  jointWorld(b: BoneName) {
    return (this.p.get(b) ?? this.bind[b]).clone().multiplyScalar(this.S);
  }
  /**
   * where a shoulder (the upper arm's pivot) would be for a pelvis, facing, pitch and lean, down the rig's own chain (the lean
   * bends at the spine and the chest, not at the pelvis), without posing: for leaning a body until a hand can reach
   */
  shoulderFor(pelvis: THREE.Vector3, yaw: number, pitch: number, lean: number, side: 'L' | 'R') {
    const d = DIMS[this.id];
    const up = side === 'L' ? 'upperL' : 'upperR', clav = side === 'L' ? 'clavL' : 'clavR';
    const hipsQ = qE(pitch, yaw, 0);
    const hips = this.fig(pelvis);
    const spine = this.bind.spine.clone().sub(this.bind.hips).applyQuaternion(hipsQ).add(hips);
    const spineQ = hipsQ.clone().multiply(qE(lean * 0.45, 0, 0));
    const chest = this.bind.chest.clone().sub(this.bind.spine).applyQuaternion(spineQ).add(spine);
    const chestQ = spineQ.clone().multiply(qE(lean * 0.55 + d.stoop, 0, 0));
    const cl = this.bind[clav].clone().sub(this.bind.chest).applyQuaternion(chestQ).add(chest);
    return this.bind[up].clone().sub(this.bind[clav]).applyQuaternion(chestQ).add(cl).multiplyScalar(this.S);
  }

  /** standing hip height (world m) and leg lengths (world m) */
  get dims() {
    const d = DIMS[this.id];
    const S = this.S;
    return { hip: hipHeight(d) * S, thigh: d.thigh * S, shin: d.shin * S, ankle: d.ankle * S, foot: d.foot * S, hipX: d.hipX * S, upper: d.upper * S, fore: d.fore * S, shoulderY: d.shoulderY * S, shoulderX: d.shoulderX * S, head: d.head * S, neck: d.neck * S, chest: d.chest * S, pelvisY: d.pelvis[1] * S, waistZ: (d.waist[2] + d.belly) * S, hand: d.hand * S };
  }

  /** a practical's glow on the skin (stylised): view-space direction toward it, linear colour (null = off) */
  setGlow(viewDir: THREE.Vector3 | null, col: THREE.Color) {
    for (const m of this.skinMats) {
      const u = m.userData.toyUniforms as { toyGlowDir: { value: THREE.Vector3 }; toyGlowCol: { value: THREE.Color } };
      if (viewDir) u.toyGlowDir.value.copy(viewDir);
      u.toyGlowCol.value.copy(viewDir ? col : new THREE.Color(0, 0, 0));
    }
  }
  /** the exposure key on the skin (the lamp made up where it falls short): view-space direction, linear colour (null = off) */
  setKey(viewDir: THREE.Vector3 | null, col: THREE.Color) {
    for (const m of this.skinMats) {
      const u = m.userData.toyUniforms as { toyKeyDir: { value: THREE.Vector3 }; toyKeyCol: { value: THREE.Color } };
      if (viewDir) u.toyKeyDir.value.copy(viewDir);
      u.toyKeyCol.value.copy(viewDir ? col : new THREE.Color(0, 0, 0));
    }
  }
  /**
   * a flag on the skin (look.ts EXPOSE): its share of the lamps' direct light, × CAST_DIRECT (1 = as the rest of the
   * figure; under 1 for a face the lamp lights more than the family's reference, so it keeps the family's tone)
   */
  setSkinDirect(k: number) {
    for (const m of this.skinMats) (m.userData.toyUniforms as { toyDirect: { value: number } }).toyDirect.value = CAST_DIRECT * k;
  }
  /** a soft fill on every material (stylised bounce): view-space direction toward its source, linear colour */
  setFill(viewDir: THREE.Vector3, col: THREE.Color) {
    for (const { m } of this.allMats) {
      const u = m.userData.toyUniforms as { toyFillDir: { value: THREE.Vector3 }; toyFillCol: { value: THREE.Color } };
      u.toyFillDir.value.copy(viewDir);
      u.toyFillCol.value.copy(col);
    }
  }

  /** scale every material's environment light (the set's night level) */
  setEnvLevel(k: number) {
    for (const { m, envI } of this.allMats) m.envMapIntensity = envI * k;
  }
  /** feed the eye shader this frame's lights (view space) */
  lightEyes(L: EyeLights) {
    for (const e of this.eyes) {
      const u = e.uni;
      u.uKeyDir.value.copy(L.key.dir);
      u.uKeyCol.value.copy(L.key.col);
      u.uFillDir.value.copy(L.fill.dir);
      u.uFillCol.value.copy(L.fill.col);
      u.uBlueDir.value.copy(L.blue.dir);
      u.uBlueCol.value.copy(L.blue.col);
      u.uAmb.value.copy(L.amb);
      u.uCatch1.value.copy(L.catch1);
      u.uCatch2.value.copy(L.catch2);
      u.uCatchB.value.copy(L.catchBlue);
      u.uCatchBAmt.value = L.catchBlueAmt;
    }
  }
  set visible(v: boolean) {
    this.root.visible = v;
  }
}
