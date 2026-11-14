import * as THREE from 'three';
import { piece, mirrorX } from './bake.ts';
import { BONES, BI, DIMS, FACE, FAMILY, bindJoints, hipHeight, type BoneName, type CharId, type V3 } from './rig.ts';
import { faceAnchors, PIECES, HAND_PIECE, NAIL_PIECE } from './sculpt.ts';
import { HAND_BONES, HANDS, HAND_STYLE, NAIL_LOOK, nailColor, handBindJoints, handCapsules, poseHand, sideFingers, type FingerPose } from './hands.ts';
import { FLESH, FLESH_CALM, HEAD_DRAG, HOLD_CREEP, LOCKS, clothBones, lagOf, sagOf, type ClothSpec, type ClothSrc, type FollowInput, type FollowSample, type LockSpec } from './follow.ts';
import { animOn } from './anim.ts';
import { vinyl, type FaceUniforms, type EyeLights, type Medium } from './materials.ts';
import { ToyFace, eyeTurn, type FacePose, type Wear } from './face.ts';
import { capLook, strandMaterial, strandMesh, stubbleMesh } from './hair.ts'; // r3:hair
import { HAIR_COLOR, hairlineFuzzOf, stubbleOf } from './hair-groom.ts'; // r3:hair
import { clothFor, clothShells } from './cloth.ts'; // r3:cloth

// (the face moved to face.ts; re-exported for the callers that import it from here)
export { VISEMES, lerpMouth, addMouth, mouthAt, blinkAt, type BrowPose, type FacePose, type Viseme, type MouthKey } from './face.ts';
// (the five-finger hand lives in hands.ts; its pose, presets and blend re-exported for the callers that import them from here)
export { HANDS, mixFingers, type FingerPose } from './hands.ts';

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
 *   (the face itself, its inputs and helpers: face.ts ToyFace, re-exported here)
 *   Helpers: blinkAt, mouthAt, lerpMouth, addMouth, HANDS (finger presets), GRIPS (hand-space grip
 *   frames: where a held prop's grip frame sits; the cups' per hand, CUP_GRIP), cupHold(kind) (the fingers round a
 *   cup in this hand), handScale, handWorld(side), headWorld(), eyeWorld(), faceWorld(),
 *   reach / sizes (DIMS), setGlow, lightEyes, setEnvLevel.
 */

/** look-dev: `&toyfollowlog`: each posed follow-through bone's turn (deg) to globalThis.__toyFollowLog, and each mass's world place and lag (mm) to __toyFollowDbg (tools/toycast/follow.mts) */
const FOLLOW_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfollowlog') !== null;
function logFollow(t: number, id: string, name: string, q: THREE.Quaternion) {
  const g = globalThis as { __toyFollowLog?: { t: number; id: string; name: string; deg: number; ax: number[] }[] };
  const a = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
  const s = Math.sin(a / 2) || 1;
  (g.__toyFollowLog ??= []).push({ t, id, name, deg: (a * 180) / Math.PI, ax: [q.x / s, q.y / s, q.z / s].map((v) => Math.sign(q.w || 1) * v) });
}

/** a unit quaternion's rotation vector (axis × angle, rad; the shorter way round) */
function rotVec(q: THREE.Quaternion) {
  const s = q.w < 0 ? -1 : 1;
  const x = q.x * s, y = q.y * s, z = q.z * s, w = q.w * s;
  const n = Math.hypot(x, y, z);
  if (n < 1e-12) return new THREE.Vector3();
  const a = 2 * Math.atan2(n, w);
  return new THREE.Vector3(x, y, z).multiplyScalar(a / n);
}

// r3:hands (`&toyoff=nails`: no nail plates)
const NAILS_OFF = typeof location !== 'undefined' && (new URLSearchParams(location.search).get('toyoff') ?? '').split(',').includes('nails');

// ------------------------------------------------------------------ poses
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
  /** a walk's step (perform.ts gait: w the share of the step from the last contact, k the walk's carriage 0..1), for what
   *  follows its bob (the carried box); the character itself ignores it */
  step?: { w: number; k: number };
}

/**
 * CUP_GRIP: a cylinder held round its body (the glass, a mug, the carton), its axis along the hand's X (the thumb's side up),
 * held as hands.ts HAND_WRAP holds it: under the knuckle pads (`z` toward the fingertips, hand space), the pads `gap` off its
 * wall, so the index and middle wrap its front and the thumb's pad presses its back. Each character's hand is its own size
 * (DIMS[id].hand × S), so the axis is solved per character from the cup's world radius `r` (cupAxis): one wrap for every
 * hand left Felix's fingers 2 mm off his glass and sank June's into her mug. `palm`: the palm's underside there (hand space).
 * (under mid-palm, z 0.03, the knuckles stood 11 mm off the wall and the fingers went straight down at it like a claw; at
 * 0.038 the cup sat in the palm and the thumb had nowhere to go but up its side, into it: 01's glass, 16's mug)
 */
export type CupKind = 'cupS' | 'cupM' | 'cupL';
export const CUP_GRIP: { palm: number; gap: number } & Record<CupKind, { r: number; x: number; z: number; rise?: number }> = {
  palm: 0.0108,
  gap: 0.0002,
  cupS: { r: 0.037, x: 0.003, z: 0.05 },
  // (a mug held high on its body, the thumb up by the rim: from the front the thumb shows over the rim, the hand holding the
  // mug, not resting against it; held at the middle with the thumb behind, "a hand resting against the mug", 16 at 46.4 s)
  cupM: { r: 0.043, x: -0.011, z: 0.05, rise: 0.024 },
  cupL: { r: 0.052, x: 0.002, z: 0.048 },
};
/** a cup's axis and radius in a hand of world scale k (S × DIMS.hand): FingerPose.wrap, and its grip's place */
export function cupAxis(kind: CupKind, k: number) {
  const c = CUP_GRIP[kind];
  const r = c.r / k;
  return { x: c.x, y: -(CUP_GRIP.palm + CUP_GRIP.gap + r), z: c.z, r, rise: c.rise };
}
/** the hand scale the static CUP_WRAP and GRIPS cups are solved at (ToyCharacter.cupHold solves each hand's own) */
const CUP_K = 1.5;
const cupPos = (kind: CupKind): V3 => {
  const a = cupAxis(kind, CUP_K);
  return [a.x, a.y, a.z];
};

/**
 * grip frames in HAND space (sculpt units × DIMS.hand applied by the caller via gripMatrix): where a
 * held prop's own grip frame sits. pinch: between the thumb and index pads; wrap: in the curled
 * fingers' channel; palm: flat on the palm; side: the hand flat against an object's side (the box).
 * The cups (cupS, cupM, cupL) are CUP_GRIP's at a hand scale of 1.5; gripWorld and gripLocal use each hand's own (cupAxis).
 */
/**
 * PAGE_GRIP: the page hold (GRIPS.page, HANDS.page, perform.ts gripFor). `plane` the page's back in hand y (the finger pads rest
 * on it); `turn` the page turned in the hand (rad about the back of the hand): the fingers lie up and in across it from its
 * corner instead of straight up its side (straight up, the hand read as raised in front of the page, critic r12); `corner` its
 * corner (hand x, z): its side edge past the index's side, its bottom edge across the knuckles, clear of where the thumb crosses
 * its plane (the thumb then lies up its front); `fromCorner` the letter's own grip from that corner (m: in from the side, up
 * from the bottom, set-props.ts); `k` the hand scale it's solved at (Felix's, S 1.5 × hand 1.06: the letter's only holder)
 */
export const PAGE_GRIP = { plane: -0.011, turn: 0.6, corner: [0.024, 0.022], fromCorner: [0.03, 0.035], k: 1.59 };
const PAGE_C = Math.cos(PAGE_GRIP.turn), PAGE_S = Math.sin(PAGE_GRIP.turn);

export const GRIPS: Record<string, { pos: V3; rot: [number, number, number] }> = {
  // (between the index and thumb tips where they meet in HANDS.pinch: the page passes between their pads, under the other
  // fingers; the old pinch's curled middle, ring and pinky crossed it, the letter through Felix's fist, critic r2)
  pinch: { pos: [0.013, -0.031, 0.051], rot: [0, 0, 0] },
  // (a page held flat in the hand, PAGE_GRIP: the letter (perform.ts gripKind))
  page: { pos: [PAGE_GRIP.corner[0] - (PAGE_GRIP.fromCorner[0] * PAGE_C - PAGE_GRIP.fromCorner[1] * PAGE_S) / PAGE_GRIP.k, PAGE_GRIP.plane, PAGE_GRIP.corner[1] + (PAGE_GRIP.fromCorner[0] * PAGE_S + PAGE_GRIP.fromCorner[1] * PAGE_C) / PAGE_GRIP.k], rot: [0, 0, 0] },
  wrap: { pos: [0.004, -0.024, 0.056], rot: [0, 0, 0] },
  palm: { pos: [0.0, -0.016, 0.04], rot: [0, 0, 0] },
  side: { pos: [0.0, -0.018, 0.05], rot: [0, 0, 0] },
  fist: { pos: [0.004, -0.018, 0.05], rot: [0, 0, 0] },
  cupS: { pos: cupPos('cupS'), rot: [0, 0, 0] }, // the glass
  cupM: { pos: cupPos('cupM'), rot: [0, 0, 0] }, // a mug
  cupL: { pos: cupPos('cupL'), rot: [0, 0, 0] }, // the carton
};
/** each cup grip's wall (hand space) at a hand scale of 1.5: FingerPose.wrap (hands.ts HAND_WRAP). ToyCharacter.cupHold has each hand's own */
export const CUP_WRAP: Record<CupKind, { y: number; z: number; r: number; rise?: number }> = {
  cupS: cupAxis('cupS', CUP_K),
  cupM: cupAxis('cupM', CUP_K),
  cupL: cupAxis('cupL', CUP_K),
};
/** the cup holds' finger poses (each solved round its cup by hands.ts HAND_WRAP; thumb and thumbCurl only seed its search) */
export const CUP_HOLD_FINGERS: Record<CupKind, FingerPose> = {
  cupS: { curl: [0.8, 0.82, 0.86], tip: 0.95, thumb: 0.9, thumbCurl: 0.3 },
  cupM: { curl: [0.76, 0.8, 0.84], tip: 0.95, thumb: 0.9, thumbCurl: 0.3 },
  cupL: { curl: [0.6, 0.62, 0.66], tip: 0.95, thumb: 0.8, thumbCurl: 0.2 },
};
const isCup = (g: string): g is CupKind => g === 'cupS' || g === 'cupM' || g === 'cupL';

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
  /** the face (face.ts): eyes, lids, brows, mouth */
  readonly faceRig: ToyFace;
  /** the face material's uniforms (the mouth) */
  get face(): FaceUniforms {
    return this.faceRig.uniforms;
  }
  get eyes() {
    return this.faceRig.eyes;
  }
  get brows() {
    return this.faceRig.brows;
  }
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
    this.faceRig = new ToyFace(id, this.anchors, this.headGroup);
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
    // r3:hands (each character's own hand and its nail plates: hands.ts HAND_STYLE, NAILS)
    const [geoList, handGeo, nailGeo] = await Promise.all([Promise.all(names.map(async (p) => [p, await piece(id, p)] as const)), piece(id, HAND_PIECE), piece(id, NAIL_PIECE)]);
    const geo = Object.fromEntries(geoList) as Record<string, THREE.BufferGeometry>;
    const look = (l: Look, extra: Partial<Parameters<typeof vinyl>[0]> = {}) => {
      const envI = l.envI ?? 0.4;
      const m = vinyl({ color: l.color, rough: l.rough, sheen: l.sheen, coat: l.coat, coatRough: l.coatRough, wrap: l.wrap, sss: l.sss, speckle: l.speckle, medium: l.medium, aoAlb: l.aoAlb, ao: true, env, envI, metal: l.metal, transparent: l.transparent, opacity: l.opacity, direct: CAST_DIRECT, who: id, ...extra }); // r3:skin (who: the skin takes this character's SKIN, materials.ts)
      this.allMats.push({ m, envI });
      return m;
    };
    const wear: Wear = (name, extra = {}) => look(W[name], extra);
    const skinM = look(W.skin);
    const { faceM, lidM } = this.faceRig.skinMaterials(wear);
    this.skinMats.push(skinM, faceM, lidM);
    // r3:hands (the nails' material: the skin's look, paler and glossier, lit as the skin is)
    const nailM = look({ ...W.skin, color: nailColor(W.skin.color), rough: NAIL_LOOK.rough, coat: NAIL_LOOK.coat, coatRough: NAIL_LOOK.coatRough, sheen: NAIL_LOOK.sheen });
    this.skinMats.push(nailM);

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
    // (the garments' follow-through panels, follow.ts CLOTH: bones after the body's, one per panel per source bone (clothBones),
    // each its source's transform turned about the panel's pivot, posed by poseCloth)
    for (const { spec: c, src } of clothBones(id)) {
      const bone = new THREE.Bone();
      bone.name = `${c.name}:${src}`;
      bone.position.set(...c.pivot);
      this.root.add(bone);
      this.bones.push(bone);
      this.clothBones.push({ bone, spec: c, src });
      inv.push(new THREE.Matrix4().makeTranslation(-c.pivot[0], -c.pivot[1], -c.pivot[2]));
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
    // r3:cloth (a garment's fabric is cloth.ts's: it dresses the piece on the wardrobe's own material, or hands it back)
    const kit = (name: string) => (geo[name] ? clothFor(id, name, geo[name], (x) => look(W[name] ?? W.top, x)) ?? look(W[name] ?? W.top, name === 'outer' && geo.outer.getAttribute('knit') ? { knitAttr: true } : {}) : null);
    for (const n of ['top', 'outer', 'legs', 'trim'] as const) {
      if (!geo[n]) continue;
      skinned(geo[n], kit(n)!, n);
      // r3:cloth (a knit's fuzz: thin blended shells over the piece, cloth.ts clothShells; they cast no shadow)
      for (const m of clothShells(id, n, (x) => look(W[n] ?? W.top, x))) skinned(geo[n], m, `${n}-fuzz`).castShadow = false;
    }
    if (geo.arms) skinned(geo.arms, skinM, 'arms');
    // rigid on bones: geometry in bind figure space, the group carries the bone's motion
    this.root.add(this.neckGroup, this.chestGroup);
    // (skinned between the neck and head bones when it carries weights, sculpt-face.ts NECK_JOIN; it takes no shadow map: its shade under the head is baked, toyShade)
    if (geo.neck.getAttribute('skinIndex')) skinned(geo.neck, skinM, 'neck').receiveShadow = false;
    else rigid(geo.neck, skinM, this.neckGroup, 'neck');
    // (r3: the neck's root and June's bust under her scoop neck, sculpt.ts BUST: one skin with the neck, so a second 'neck' mesh
    // (the QA's skin by its name) with no shadow map, as the neck)
    if (geo.bust) skinned(geo.bust, skinM, 'neck').receiveShadow = false;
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
    const headSkin = rigid(geo.head, faceM, this.headGroup, 'head'); // r3:hair3 (kept for the hairline's baby hairs)
    // r3:hair (strands, hair.ts: the dark cap takes the shell's place and the strands ride the same lock bones)
    const hairCol = HAIR_COLOR[id] ?? W.hair.color;
    const hairLook = geo.strands ? capLook({ ...W.hair, color: hairCol }) : W.hair;
    if (geo.strands) geo.hair = geo.cap;
    let hairSk: THREE.Skeleton | null = null;
    // (the hair: skinned to its locks where it has any, follow.ts LOCKS; bone 0 the head itself)
    const locks = LOCKS[id];
    if (locks && geo.hair.getAttribute('skinIndex')) {
      const pts: V3[] = [[0, 0, 0], ...locks.map((l) => l.pivot)];
      const bones = pts.map((p, i) => {
        const b = new THREE.Bone();
        b.name = i ? locks[i - 1].name : 'hairRoot';
        b.position.set(p[0], p[1], p[2]);
        this.headGroup.add(b);
        return b;
      });
      const sk = new THREE.Skeleton(bones, pts.map((p) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])));
      hairSk = sk; // r3:hair
      const mesh = new THREE.SkinnedMesh(geo.hair, look(hairLook));
      mesh.name = 'hair';
      mesh.visible = !hide.has('hair');
      mesh.bind(sk, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.headGroup.add(mesh);
      this.meshes.push(mesh);
      this.hairRig = { bones, locks };
    } else rigid(geo.hair, look(hairLook), this.headGroup, 'hair');
    if (geo.strands) {
      // r3:hair
      const sm = strandMaterial({ color: hairCol, env, envI: 0.4, direct: CAST_DIRECT });
      this.allMats.push({ m: sm, envI: 0.4 });
      const smesh = strandMesh(geo.strands, sm, hairSk);
      smesh.visible = !hide.has('strands');
      this.headGroup.add(smesh);
      this.meshes.push(smesh);
    }
    // the top of the hair (head space), for framing headroom
    for (const g of [geo.head, geo.hair]) {
      g.computeBoundingBox();
      this.crownY = Math.max(this.crownY, g.boundingBox!.max.y);
    }
    if (geo.bands) rigid(geo.bands, look(W.bands), this.headGroup, 'bands');
    this.faceRig.build(geo, wear, rigid, lidM);
    // r3:hair (stubble: short hairs on the face's skin, riding its morphs; hair.ts buildStubble)
    const stubSpec = stubbleOf(id);
    const stub = stubSpec && this.faceRig.face ? stubbleMesh(this.faceRig.face, stubSpec, { env, envI: 0.4, direct: CAST_DIRECT }) : null;
    if (stub) {
      stub.visible = !hide.has('stubble');
      this.headGroup.add(stub);
      this.meshes.push(stub);
      this.allMats.push({ m: stub.material as THREE.MeshPhysicalMaterial, envI: 0.4 });
    }
    // r3:hair3 (the hairline's baby hairs, on the face's skin and the head's: hair-groom.ts HAIRLINE_FUZZ)
    const fuzzSpec = hairlineFuzzOf(id);
    for (const skin of fuzzSpec ? [this.faceRig.face, headSkin] : []) {
      const fz = skin ? stubbleMesh(skin, fuzzSpec!, { env, envI: 0.4, direct: CAST_DIRECT }) : null;
      if (!fz) continue;
      fz.visible = !hide.has('hairline');
      this.headGroup.add(fz);
      this.meshes.push(fz);
      this.allMats.push({ m: fz.material as THREE.MeshPhysicalMaterial, envI: 0.4 });
    }
    // hands: one skinned hand (right), mirrored for the left, each with its own small skeleton
    const hb = handBindJoints();
    for (const side of ['R', 'L'] as const) {
      const mir = side === 'L';
      const frame = new THREE.Group();
      frame.scale.set(DIMS[id].hand * HAND_STYLE[id].broad, DIMS[id].hand, DIMS[id].hand); // r3:hands (a broader or narrower hand: HandStyle.broad)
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
      // r3:skin (each hand its own skin material: knuckles, fingertips and thin fingers, materials.ts TOY_HAND)
      const handM = look(W.skin, { hand: mir ? -1 : 1 });
      this.skinMats.push(handM);
      const mesh = new THREE.SkinnedMesh(g, handM);
      mesh.name = `hand${side}`;
      mesh.bind(sk, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      frame.add(mesh);
      this.meshes.push(mesh);
      // r3:hands (the nail plates on the same bones; `&toyoff=nails` or `&toyhide=nails` hides them)
      const nails = new THREE.SkinnedMesh(mir ? mirrorX(nailGeo) : nailGeo, nailM);
      nails.name = 'nails';
      nails.visible = !hide.has('nails') && !NAILS_OFF;
      nails.bind(sk, new THREE.Matrix4());
      nails.frustumCulled = false;
      nails.receiveShadow = true;
      frame.add(nails);
      this.meshes.push(nails);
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
    // (the garments' panels after the chest: a front hangs from it, follow.ts CLOTH driver)
    this.poseCloth();
    // head and neck: the look turns the head part of the way, the eyes do the rest
    const F = P.face;
    const H = F.head ?? {};
    const neckP = this.carry('chest', 'neck');
    let lookYaw = 0, lookPitch = 0;
    let lookFig: THREE.Vector3 | null = null;
    if (F.look) {
      lookFig = this.fig(F.look);
      const headFig = F.headLook ? this.fig(F.headLook) : lookFig;
      // (the eyes where the scaled head carries them: rig.ts DIMS headScale)
      const eyeMid = neckP.clone().add(new THREE.Vector3(0, (d.head - d.neck) + this.anchors.eyeL[1] * d.headScale, this.anchors.eyeL[2] * d.headScale).applyQuaternion(chestQ));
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
    let neckQ = chestQ.clone().multiply(qE(pitch * 0.35, yaw * 0.3, roll * 0.3));
    let headQ = neckQ.clone().multiply(qE(pitch * 0.65, yaw * 0.7, roll * 0.7));
    // (the head as asked, before the creep and the drag trail it: headTargetMatrix, for the acting's own reads of the head)
    this.headTgt = { q: headQ.clone(), p: this.bind.head.clone().sub(this.bind.neck).applyQuaternion(neckQ).add(neckP) };
    // (HOLD_CREEP: the head's turn on the chest trails the asked one a little, the neck taking its share: neck · A and the head
    // after it · B, with A the share turned into the neck's frame, so the whole is exactly the head's · the creep)
    {
      const hRel = neckQ.clone().invert().multiply(headQ);
      const cr = this.holdCreep(chestQ.clone().invert().multiply(headQ));
      if (cr.w < 1 - 1e-12) {
        const id = new THREE.Quaternion();
        const A = hRel.clone().multiply(id.clone().slerp(cr, HOLD_CREEP.neck)).multiply(hRel.clone().invert());
        neckQ = neckQ.multiply(A);
        headQ = neckQ.clone().multiply(hRel).multiply(id.slerp(cr, 1 - HOLD_CREEP.neck));
      }
      // (HEAD_DRAG: and it trails the chest's own turns, a world turn: the neck a share, the head all of it)
      const dr = this.headDrag(chestQ);
      if (dr.w < 1 - 1e-12) {
        neckQ = new THREE.Quaternion().slerp(dr, HEAD_DRAG.neck).multiply(neckQ);
        headQ = dr.clone().multiply(headQ);
      }
    }
    this.set('neck', neckQ, neckP);
    this.set('head', headQ, this.carry('neck', 'head'));
    this.onBone(this.neckGroup, 'neck');
    this.headGroup.position.copy(this.p.get('head')!);
    this.headGroup.quaternion.copy(headQ);
    this.poseLocks();
    const lag = this.fleshLag();
    // legs
    for (const s of ['L', 'R'] as const) this.poseLeg(s, P.feet[s], hipsQ);
    // arms
    for (const s of ['L', 'R'] as const) this.poseArm(s, P.arms[s], chestQ, br);
    // (the flesh's lag for the face: FacePose.lag, read by face.ts where it has the field)
    this.faceRig.pose(lag ? ({ ...F, lag } as FacePose) : F, lookFig);
  }

  /**
   * the cheeks' lag behind the head (follow.ts FLESH): the cheek's middle as the head carries it, its lag over the follow-through's
   * samples, in head space (m, the head's axes); null with no follow-through (a plan's or a sample's pose)
   */
  private fleshLag(): [number, number, number] | null {
    const fol = this.follow;
    if (!fol || !fol.samples.length) return null;
    // (on the head as asked with HOLD_CREEP or HEAD_DRAG on: the samples are posed without them, so the trailed head's offset
    // read as a lag of its own, up to 2.6 mm in 01's seated close; the flesh lags the head's motion, not its trail)
    const Mh = animOn('holdlife') || animOn('overlap') ? this.headTargetMatrix() : this.headMatrix();
    const ck = FACE[this.id].cheek.c;
    const m = new THREE.Vector3(0, ck[1], ck[2]);
    const xNow = m.clone().applyMatrix4(Mh);
    const xs = fol.samples.map((s) => m.clone().applyMatrix4(s.head));
    const sp = animOn('fleshcalm') ? FLESH_CALM : FLESH;
    const d = lagOf(fol.t, xNow, fol.samples.map((s) => s.t), xs, sp.hz, sp.zeta);
    const q = new THREE.Quaternion();
    Mh.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    d.applyQuaternion(q.invert());
    if (FOLLOW_LOG) ((globalThis as { __toyFollowDbg?: unknown[] }).__toyFollowDbg ??= []).push({ t: fol.t, id: this.id, name: 'flesh', lag: [d.x, d.y, d.z].map((v) => +(v * 1000).toFixed(1)) });
    return [d.x, d.y, d.z];
  }

  // ---------------------------------------------------------------- follow-through (follow.ts)
  /** the hair's locks and their bones (null: rigid hair) */
  private hairRig: { bones: THREE.Bone[]; locks: LockSpec[] } | null = null;
  /**
   * the follow-through's input for the pose to come: the rig's samples on the look's grid before t (follow.ts). Set by the
   * look before the frame's own pose and cleared for every other (a sample, a plan): null poses the locks at rest
   */
  follow: FollowInput | null = null;
  /** the head's world matrix as posed (root × head group) */
  private headMatrix() {
    this.root.updateWorldMatrix(true, false);
    this.headGroup.updateMatrix();
    return this.root.matrixWorld.clone().multiply(this.headGroup.matrix);
  }
  /** the head as the pose asked for it, before HOLD_CREEP and HEAD_DRAG trail it (figure space: the root's) */
  private headTgt: { q: THREE.Quaternion; p: THREE.Vector3 } | null = null;
  /**
   * the head's world matrix as asked (as headMatrix() with neither HOLD_CREEP nor HEAD_DRAG): what the acting reads of the
   * head it posed (perform.ts EYE_HOLD measures the eyes in it), so the trailing layers never feed back into the acting's
   * choices (EYE_HOLD on the dragged head gave Felix's head 0.2 rad less turn as he looked up from the glass, 01 at 92.8-93.8)
   */
  headTargetMatrix() {
    this.root.updateWorldMatrix(true, false);
    if (!this.headTgt) return this.headMatrix();
    return this.root.matrixWorld.clone().multiply(new THREE.Matrix4().compose(this.headTgt.p, this.headTgt.q, this.headGroup.scale));
  }
  /** one sample of the rig for the follow-through grid (call after pose) */
  followSample(t: number): FollowSample {
    return { t, head: this.headMatrix(), hips: this.boneMatrix('hips'), chest: this.boneMatrix('chest'), hrel: this.q.get('chest')!.clone().invert().multiply(this.q.get('head')!), cq: this.q.get('chest')!.clone() };
  }
  /**
   * HOLD_CREEP (follow.ts): the head's turn on the chest trailing the asked turn `rel` by its spring over the follow-through's
   * samples, as a small turn in the head's frame (identity with no follow-through or the switch off)
   */
  private holdCreep(rel: THREE.Quaternion): THREE.Quaternion {
    const fol = this.follow;
    const out = new THREE.Quaternion();
    if (!fol || !fol.samples.length || !animOn('holdlife')) return out;
    const inv = rel.clone().invert();
    const ts: number[] = [], xs: THREE.Vector3[] = [];
    for (const s of fol.samples) {
      if (!s.hrel) continue;
      ts.push(s.t);
      xs.push(rotVec(inv.clone().multiply(s.hrel)));
    }
    if (!ts.length) return out;
    const d = lagOf(fol.t, new THREE.Vector3(), ts, xs, HOLD_CREEP.hz, HOLD_CREEP.zeta).multiplyScalar(HOLD_CREEP.gain);
    const a = d.length();
    if (a < 1e-7) return out;
    return out.setFromAxisAngle(d.multiplyScalar(1 / a), HOLD_CREEP.max * Math.tanh(a / HOLD_CREEP.max));
  }
  /**
   * HEAD_DRAG (follow.ts): the chest's turn now `chestQ` against its turns over the follow-through's samples, the spring's lag
   * of it as a world turn (figure space; the root is unrotated), × gain, eased into max (identity with none or the switch off)
   */
  private headDrag(chestQ: THREE.Quaternion): THREE.Quaternion {
    const fol = this.follow;
    const out = new THREE.Quaternion();
    if (!fol || !fol.samples.length || !animOn('overlap')) return out;
    const inv = chestQ.clone().invert();
    const ts: number[] = [], xs: THREE.Vector3[] = [];
    for (const s of fol.samples) {
      if (!s.cq) continue;
      ts.push(s.t);
      xs.push(rotVec(s.cq.clone().multiply(inv)));
    }
    if (!ts.length) return out;
    const d = lagOf(fol.t, new THREE.Vector3(), ts, xs, HEAD_DRAG.hz, HEAD_DRAG.zeta).multiplyScalar(HEAD_DRAG.gain);
    // (not about the world's up: a head leads a turn (the eyes first, the look after), it doesn't trail it)
    d.y = 0;
    const a = d.length();
    if (a < 1e-7) return out;
    return out.setFromAxisAngle(d.multiplyScalar(1 / a), HEAD_DRAG.max * Math.tanh(a / HEAD_DRAG.max));
  }
  /** a bone's skinning matrix in world (a bind figure point → where the bone carries it) */
  private boneMatrix(bn: BoneName) {
    this.root.updateWorldMatrix(true, false);
    const b = this.bind[bn];
    return this.root.matrixWorld.clone().multiply(new THREE.Matrix4().compose(this.p.get(bn)!, this.q.get(bn)!, new THREE.Vector3(1, 1, 1))).multiply(new THREE.Matrix4().makeTranslation(-b.x, -b.y, -b.z));
  }
  /** the garments' panels (follow.ts CLOTH) */
  private clothBones: { bone: THREE.Bone; spec: ClothSpec; src: ClothSrc }[] = [];
  /**
   * each panel carried by the hips and turned by its hem's lag behind its driver (follow.ts), as the locks are by the head's: a
   * hips panel about its pivot as the hips carry it; a chest panel (`driver` 'chest') about its pivot as the CHEST carries it,
   * by the lag of its hem as the chest carries it, its swing in toward the body cut to `inK`. Either way the bone is the hips'
   * transform turned about that pivot, so with no lag it is the hips exactly
   */
  private poseCloth() {
    if (!this.clothBones.length) return;
    const hq = this.q.get('hips')!;
    const cq = this.q.get('chest')!, cp = this.p.get('chest')!, cb = this.bind.chest;
    const fol = this.follow;
    const series = (k: 'hips' | 'chest') => {
      const ok = fol ? fol.samples.filter((x) => x[k]) : [];
      return { ts: ok.map((x) => x.t), Ms: ok.map((x) => x[k]!) };
    };
    const drv = fol ? { hips: series('hips'), chest: series('chest') } : null;
    const Mnow = drv ? { hips: this.boneMatrix('hips'), chest: this.boneMatrix('chest') } : null;
    const wq = new THREE.Quaternion().setFromRotationMatrix(this.root.matrixWorld).multiply(hq);
    // (each panel's turn and its centre, figure space: once per panel, shared by its twins)
    const turns = new Map<ClothSpec, { rot: THREE.Quaternion; ctr: THREE.Vector3 }>();
    const turnOf = (c: ClothSpec) => {
      const hit = turns.get(c);
      if (hit) return hit;
      const chestDrv = c.driver === 'chest';
      const piv = new THREE.Vector3(...c.pivot);
      const hp = this.p.get('hips')!, hb = this.bind.hips;
      const ctr = chestDrv ? piv.clone().sub(cb).applyQuaternion(cq).add(cp) : piv.clone().sub(hb).applyQuaternion(hq).add(hp);
      const dq = chestDrv ? cq : hq;
      let rot = new THREE.Quaternion();
      const key = chestDrv ? 'chest' : 'hips';
      if (drv && Mnow && fol && drv[key].Ms.length) {
        const m = new THREE.Vector3(...c.mass);
        const xNow = m.clone().applyMatrix4(Mnow[key]);
        const xs = drv[key].Ms.map((M) => m.clone().applyMatrix4(M));
        // (the lag in figure space, world axes: the root is unrotated)
        const d = lagOf(fol.t, xNow, drv[key].ts, xs, c.hz, c.zeta).multiplyScalar(1 / this.S);
        // (the hang: the sag in the hips' frame, where the panel rests)
        d.add(sagOf(c.hz, wq, this.S).multiplyScalar(c.hang).applyQuaternion(hq));
        const r = m.clone().sub(piv).applyQuaternion(dq);
        const r2 = r.lengthSq();
        const dp = d.clone().addScaledVector(r, -d.dot(r) / r2);
        // (the hem's way out from the body's axis, round the panel's middle, in the hips' frame)
        const am = (c.a0 + c.a1) / 2;
        const nOut = new THREE.Vector3(Math.sin(am), 0, Math.cos(am)).applyQuaternion(hq);
        if (c.flare) {
          // (the lag along the panel toward its pivot flares it out: across the panel, out from the body)
          const across = nOut.clone().addScaledVector(r, -nOut.dot(r) / r2);
          if (across.lengthSq() > 1e-10) dp.addScaledVector(across.normalize(), (c.flare * -d.dot(r)) / Math.sqrt(r2));
        }
        let a0 = (c.gain * dp.length()) / Math.sqrt(r2);
        // (in toward the body: cut to inK)
        if (c.inK !== undefined && dp.lengthSq() > 1e-16) a0 *= c.inK + (1 - c.inK) * ss01(-0.5, 0.5, dp.clone().normalize().dot(nOut));
        const a = c.max * Math.tanh(a0 / c.max);
        const ax = new THREE.Vector3().crossVectors(r, dp);
        if (ax.lengthSq() > 1e-16 && a > 1e-6) rot = new THREE.Quaternion().setFromAxisAngle(ax.normalize(), a);
        if (FOLLOW_LOG) ((globalThis as { __toyFollowDbg?: unknown[] }).__toyFollowDbg ??= []).push({ t: fol.t, id: this.id, name: c.name, x: xNow.toArray(), d: d.length() * 1000 * this.S });
      }
      if (FOLLOW_LOG && fol) logFollow(fol.t, this.id, c.name, rot);
      const out = { rot, ctr };
      turns.set(c, out);
      return out;
    };
    for (const { bone, spec: c, src } of this.clothBones) {
      const { rot, ctr } = turnOf(c);
      // (the source's transform turned by rot about the pivot: position ctr + rot (h − ctr), turn rot · source, where h is
      // the pivot as the source carries it)
      const sq = this.q.get(src)!, sp = this.p.get(src)!, sb = this.bind[src];
      const h = new THREE.Vector3(...c.pivot).sub(sb).applyQuaternion(sq).add(sp);
      bone.position.copy(h.sub(ctr).applyQuaternion(rot).add(ctr));
      bone.quaternion.copy(rot.clone().multiply(sq));
    }
  }
  /** each lock turned by its lag behind the head (follow.ts), its pivot riding its parent's turn */
  private poseLocks() {
    const H = this.hairRig;
    if (!H) return;
    const fol = this.follow;
    const n = H.locks.length;
    const turns: THREE.Quaternion[] = [new THREE.Quaternion()];
    const squash: number[] = [0];
    let Mh: THREE.Matrix4 | null = null, hq: THREE.Quaternion | null = null, sc = 1, ts: number[] = [];
    if (fol && fol.samples.length) {
      Mh = this.headMatrix();
      const pos = new THREE.Vector3(), scl = new THREE.Vector3();
      hq = new THREE.Quaternion();
      Mh.decompose(pos, hq, scl);
      sc = scl.x;
      ts = fol.samples.map((s) => s.t);
    }
    // (a shift lock's offset, head space: LockSpec.shift, HAIR_MASS)
    const shiftOf: (THREE.Vector3 | null)[] = [null];
    for (let i = 1; i <= n; i++) {
      const L = H.locks[i - 1];
      let off: THREE.Vector3 | null = null;
      if (L.shift) {
        off = new THREE.Vector3();
        if (Mh && hq && fol) {
          const m = new THREE.Vector3(...L.mass);
          const xNow = m.clone().applyMatrix4(Mh);
          const xs = fol.samples.map((s) => m.clone().applyMatrix4(s.head));
          const d = lagOf(fol.t, xNow, ts, xs, L.hz, L.zeta).multiplyScalar(L.gain);
          if (L.jiggle) d.addScaledVector(lagOf(fol.t, xNow, ts, xs, L.jiggle.hz, L.jiggle.zeta), L.jiggle.gain);
          d.applyQuaternion(hq.clone().invert()).multiplyScalar(1 / sc);
          const len = d.length();
          if (len > 1e-9) off.copy(d).multiplyScalar((L.max * Math.tanh(len / L.max)) / len);
          if (FOLLOW_LOG) ((globalThis as { __toyFollowDbg?: unknown[] }).__toyFollowDbg ??= []).push({ t: fol.t, id: this.id, name: L.name + ':off', off: off.toArray().map((v) => +(v * 1000).toFixed(1)) });
        }
      }
      shiftOf.push(off);
    }
    for (let i = 1; i <= n; i++) {
      const L = H.locks[i - 1];
      let q = new THREE.Quaternion();
      let sq = 0;
      if (Mh && hq && fol && !L.shift) {
        const m = new THREE.Vector3(...L.mass);
        const xNow = m.clone().applyMatrix4(Mh);
        const xs = fol.samples.map((s) => m.clone().applyMatrix4(s.head));
        const d = lagOf(fol.t, xNow, ts, xs, L.hz, L.zeta).applyQuaternion(hq.clone().invert()).multiplyScalar(1 / sc);
        d.add(sagOf(L.hz, hq, sc).multiplyScalar(L.hang));
        const r = m.clone().sub(new THREE.Vector3(...L.pivot));
        const r2 = r.lengthSq();
        const dp = d.clone().addScaledVector(r, -d.dot(r) / r2);
        const a0 = (L.gain * dp.length()) / Math.sqrt(r2);
        const a = L.max * Math.tanh(a0 / L.max);
        const ax = new THREE.Vector3().crossVectors(r, dp);
        if (ax.lengthSq() > 1e-16 && a > 1e-6) q = new THREE.Quaternion().setFromAxisAngle(ax.normalize(), a);
        // (squash: the lag toward the pivot along the lock, over its length)
        if (L.squash && L.squashMax) sq = L.squashMax * Math.tanh((L.squash * -d.dot(r)) / r2 / L.squashMax);
      }
      squash.push(sq);
      if (FOLLOW_LOG && fol && Mh) {
        const m = new THREE.Vector3(...L.mass);
        const xNow = m.clone().applyMatrix4(Mh);
        const xs = fol.samples.map((s) => m.clone().applyMatrix4(s.head));
        const n = xs.length;
        const dbg = { x: xNow.toArray(), tau: fol.t - ts[n - 1], g1: n ? xNow.distanceTo(xs[n - 1]) * 1000 : 0, g2: n > 1 ? xs[n - 1].distanceTo(xs[n - 2]) * 1000 : 0, d: lagOf(fol.t, xNow, ts, xs, L.hz, L.zeta).length() * 1000, n };
        ((globalThis as { __toyFollowDbg?: unknown[] }).__toyFollowDbg ??= []).push({ t: fol.t, id: this.id, name: L.name, ...dbg });
      }
      if (FOLLOW_LOG && fol) logFollow(fol.t, this.id, L.name, q);
      turns.push(q);
    }
    // (a child's pivot rides its parent's turn, and its turn is on top of the parent's; a shift lock first, so a lock before it
    // in the list can ride it)
    const world: THREE.Quaternion[] = [new THREE.Quaternion()];
    const piv: THREE.Vector3[] = [new THREE.Vector3()];
    for (let i = 1; i <= n; i++) {
      const L = H.locks[i - 1];
      world[i] = new THREE.Quaternion();
      piv[i] = new THREE.Vector3(...L.pivot).add(shiftOf[i] ?? new THREE.Vector3());
      if (L.shift) {
        H.bones[i].position.copy(piv[i]);
        H.bones[i].quaternion.identity();
        H.bones[i].scale.set(1, 1, 1);
      }
    }
    for (let i = 1; i <= n; i++) {
      const L = H.locks[i - 1];
      if (L.shift) continue;
      const p0 = new THREE.Vector3(...L.pivot);
      const par = L.parent ?? 0;
      if (par > 0) {
        const pp = new THREE.Vector3(...H.locks[par - 1].pivot);
        // (riding its parent's squash too)
        const k = squash[par];
        piv[i] = p0.clone().sub(pp).multiply(new THREE.Vector3(1 + k / 2, 1 - k, 1 + k / 2)).applyQuaternion(world[par]).add(piv[par]);
        world[i] = world[par].clone().multiply(turns[i]);
      } else {
        piv[i] = p0;
        world[i] = turns[i];
      }
      H.bones[i].position.copy(piv[i]);
      H.bones[i].quaternion.copy(world[i]);
      H.bones[i].scale.set(1 + squash[i] / 2, 1 - squash[i], 1 + squash[i] / 2);
    }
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
    // (the left hand's own fan, hands.ts HAND_SIDE: one preset on both hands never reads as twins)
    const fp = a.fingers ?? HANDS.relaxed;
    this.poseFingers(H, side === 'L' ? sideFingers(fp) : fp);
  }

  private poseFingers(H: HandRig, f: FingerPose) {
    const P = poseHand(f);
    H.bones.forEach((b, i) => {
      const p = P.p[i];
      if (H.mirror) p.x = -p.x;
      b.position.copy(p);
      b.quaternion.copy(H.mirror ? mirrorQ(P.q[i]) : P.q[i]);
    });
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
    H.frame.updateWorldMatrix(true, false);
    const M = H.frame.matrixWorld;
    const k = this.S * DIMS[this.id].hand;
    const out: THREE.Vector3[] = [];
    // (each capsule of the posed hand, hands.ts handCapsules, at its ends and middle: the palm's rods, every segment)
    for (const c of handCapsules(H.bones, H.mirror)) {
      for (const u of [0, 0.5, 1]) {
        const w = c.a.clone().lerp(c.b, u).applyMatrix4(M);
        w.y -= (c.ra + (c.rb - c.ra) * u) * k;
        out.push(w);
      }
    }
    return out;
  }

  /** this hand's scale (world m per hand-space unit: S × DIMS.hand) */
  get handScale() {
    return this.S * DIMS[this.id].hand;
  }
  /** a grip's place in this hand (hand space; a cup's from its own size in this hand: cupAxis) */
  private gripPos(grip: string): V3 {
    if (isCup(grip)) {
      const a = cupAxis(grip, this.handScale);
      return [a.x, a.y, a.z];
    }
    return GRIPS[grip].pos;
  }
  private cupHolds = new Map<CupKind, FingerPose>();
  /** the fingers holding a cup in this hand: CUP_HOLD_FINGERS wrapped round its wall at this hand's own size (hands.ts HAND_WRAP) */
  cupHold(kind: CupKind): FingerPose {
    let f = this.cupHolds.get(kind);
    if (!f) {
      const a = cupAxis(kind, this.handScale);
      f = { ...CUP_HOLD_FINGERS[kind], wrap: { y: a.y, z: a.z, r: a.r, rise: a.rise } };
      this.cupHolds.set(kind, f);
    }
    return f;
  }
  /** the world matrix where a held prop's grip frame should go */
  gripWorld(side: 'L' | 'R', grip: keyof typeof GRIPS) {
    const g = GRIPS[grip];
    const gp = this.gripPos(grip);
    const m = new THREE.Matrix4().compose(V(side === 'L' ? [-gp[0], gp[1], gp[2]] : gp), qE(g.rot[0], g.rot[1], g.rot[2]), new THREE.Vector3(1, 1, 1));
    const w = this.handWorld(side).multiply(m);
    // strip the hand's scale: a prop hung on this frame keeps its own size
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    w.decompose(pos, q, sc);
    return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1));
  }
  /** a grip's offset in world metres within the hand frame (for solving where the wrist goes to put a grip on a target) */
  gripLocal(side: 'L' | 'R', grip: keyof typeof GRIPS) {
    const pos = this.gripPos(grip);
    const k = this.handScale;
    return new THREE.Vector3(side === 'L' ? -pos[0] : pos[0], pos[1], pos[2]).multiplyScalar(k);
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
    this.faceRig.lightEyes(L);
  }
  set visible(v: boolean) {
    this.root.visible = v;
  }
}
