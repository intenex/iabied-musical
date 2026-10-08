/**
 * DESIGNER TOY · THE RIG (pure data, shared by the meshing worker and the page).
 *
 * Every character is built in FIGURE SPACE: metres, the origin on the chair
 * seat under the pelvis, +Y up, +Z the way the character faces, +X the
 * character's own left. The head pieces are built in HEAD SPACE (origin at the
 * head pivot, the top of the neck; same axes), the eye pieces in EYE SPACE
 * (origin at the eyeball centre, +Z the gaze), hands in HAND SPACE (origin at
 * the wrist, +Z toward the fingertips, +Y the back of the hand, +X the thumb
 * side of a RIGHT hand; the left hand is the mirror image).
 *
 * The rig is 13 bones (BONES). The rest pose is the pose the sculpts are made
 * in: seated, forearms forward resting on a table top at figure y ≈ 0.19.
 */

export type V3 = [number, number, number];
export type CharId = 'june' | 'felix';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR'] as const;
export type BoneName = (typeof BONES)[number];
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
export const PARENT: Record<BoneName, BoneName | null> = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  clavL: 'chest',
  upperL: 'clavL',
  foreL: 'upperL',
  handL: 'foreL',
  clavR: 'chest',
  upperR: 'clavR',
  foreR: 'upperR',
  handR: 'foreR',
};

const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mirror = (p: V3): V3 => [-p[0], p[1], p[2]];

export interface ArmDef {
  /** clavicle root, shoulder ball (left side; the right mirrors) */
  clav: V3;
  shoulder: V3;
  /** rest directions of the upper arm and forearm (left side) */
  upperDir: V3;
  foreDir: V3;
  upper: number;
  fore: number;
}

export interface RigSpec {
  joints: Record<'hips' | 'spine' | 'chest' | 'neck' | 'head', V3>;
  arm: ArmDef;
}

const ARM: ArmDef = {
  clav: [0.03, 0.352, -0.012],
  shoulder: [0.128, 0.338, -0.014],
  upperDir: norm([0.2, -1, 0.3]),
  foreDir: norm([-0.2, 0.08, 1]),
  upper: 0.15,
  fore: 0.13,
};

export const RIG: Record<CharId, RigSpec> = {
  june: {
    joints: { hips: [0, 0.07, -0.01], spine: [0, 0.15, -0.01], chest: [0, 0.27, -0.008], neck: [0, 0.385, -0.012], head: [0, 0.432, -0.004] },
    arm: ARM,
  },
  felix: {
    joints: { hips: [0, 0.07, -0.01], spine: [0, 0.15, -0.01], chest: [0, 0.27, -0.008], neck: [0, 0.385, -0.012], head: [0, 0.432, -0.004] },
    arm: { ...ARM, clav: [0.032, 0.352, -0.012], shoulder: [0.138, 0.336, -0.014] },
  },
};

/** rest pivots of every bone (figure space) */
export function restJoints(id: CharId): Record<BoneName, V3> {
  const R = RIG[id];
  const A = R.arm;
  const elbowL = add(A.shoulder, A.upperDir, A.upper);
  const wristL = add(elbowL, A.foreDir, A.fore);
  return {
    ...R.joints,
    clavL: A.clav,
    upperL: A.shoulder,
    foreL: elbowL,
    handL: wristL,
    clavR: mirror(A.clav),
    upperR: mirror(A.shoulder),
    foreR: mirror(elbowL),
    handR: mirror(wristL),
  };
}

// ------------------------------------------------------------------ the faces (head space)
export interface FaceSpec {
  /** the cranium and the lower face (ellipsoids) */
  cranium: { c: V3; r: V3 };
  jaw: { c: V3; r: V3; k: number };
  chin: { c: V3; r: V3; k: number };
  cheek: { c: V3; r: V3; k: number };
  nose: { y: number; r: V3; k: number; lift: number };
  ear: { c: V3; r: V3 };
  /** left eye: x, y (z is found on the face), eyeball radius, how far it stands out of the face (× r) */
  eye: { x: number; y: number; r: number; proud: number; splay: number };
  /** the brow pivot (x, y; z on the face), length, thickness */
  brow: { x: number; y: number; len: number; th: number; arch: number; tilt: number };
  /** the mouth centre height and half width; lip line curvature */
  mouth: { y: number; hw: number };
  /** iris colour, iris size (angle, rad), pupil (angle) */
  iris: number;
  irisA: number;
  pupilA: number;
  /** skin, blush, lip tint */
  skin: number;
  blush: number;
  lip: number;
  lipAmt: number;
  /** lid rest: upper lid edge angle (rad above the gaze line), lower */
  lidUp: number;
  lidDown: number;
  /** lash line (June has a little wing) */
  lash: number;
  wing: number;
}

export const FACE: Record<CharId, FaceSpec> = {
  june: {
    cranium: { c: [0, 0.152, -0.004], r: [0.138, 0.142, 0.134] },
    jaw: { c: [0, 0.088, 0.03], r: [0.112, 0.078, 0.098], k: 0.05 },
    chin: { c: [0, 0.036, 0.062], r: [0.052, 0.036, 0.05], k: 0.045 },
    cheek: { c: [0.058, 0.082, 0.07], r: [0.05, 0.04, 0.046], k: 0.03 },
    nose: { y: 0.09, r: [0.0145, 0.0125, 0.0115], k: 0.012, lift: 0.004 },
    ear: { c: [0.13, 0.112, -0.012], r: [0.0105, 0.024, 0.017] },
    eye: { x: 0.054, y: 0.122, r: 0.029, proud: 0.22, splay: 0.1 },
    brow: { x: 0.056, y: 0.172, len: 0.044, th: 0.0068, arch: 0.006, tilt: -0.06 },
    mouth: { y: 0.055, hw: 0.033 },
    iris: 0x5a3a26,
    irisA: 0.56,
    pupilA: 0.24,
    skin: 0xf2b68a,
    blush: 0xf08a7c,
    lip: 0xd9786e,
    lipAmt: 0.35,
    lidUp: 0.42,
    lidDown: -0.62,
    lash: 0x2a1a18,
    wing: 1,
  },
  felix: {
    cranium: { c: [0, 0.152, -0.004], r: [0.142, 0.146, 0.136] },
    jaw: { c: [0, 0.082, 0.026], r: [0.124, 0.084, 0.102], k: 0.05 },
    chin: { c: [0, 0.034, 0.06], r: [0.078, 0.044, 0.055], k: 0.04 },
    cheek: { c: [0.06, 0.08, 0.066], r: [0.05, 0.04, 0.045], k: 0.03 },
    nose: { y: 0.088, r: [0.018, 0.0155, 0.0145], k: 0.014, lift: 0.002 },
    ear: { c: [0.134, 0.11, -0.012], r: [0.011, 0.025, 0.018] },
    eye: { x: 0.056, y: 0.122, r: 0.0265, proud: 0.22, splay: 0.1 },
    brow: { x: 0.058, y: 0.168, len: 0.048, th: 0.0085, arch: 0.004, tilt: 0.02 },
    mouth: { y: 0.053, hw: 0.035 },
    iris: 0x4a2c1a,
    irisA: 0.54,
    pupilA: 0.23,
    skin: 0xd99c74,
    blush: 0xe07a62,
    lip: 0xc0705e,
    lipAmt: 0.15,
    lidUp: 0.5,
    lidDown: -0.6,
    lash: 0x2a1a14,
    wing: 0,
  },
};

/** the lid shells: inner and outer radius as multiples of the eyeball radius (the upper lid rides just outside the lower) */
export const LID = { inner: 1.016, outer: 1.078, lowerInner: 1.006, lowerOuter: 1.066 };
/** the eye socket carved round each eyeball (× r) */
export const SOCKET = 1.085;

// ------------------------------------------------------------------ hands
export const HAND_POSES = ['rest', 'hold', 'point', 'open', 'mug'] as const;
export type HandPoseName = (typeof HAND_POSES)[number];

/**
 * the grip of 'hold' (hand space, right hand): where a held sheet's pinch point
 * sits and how the sheet is oriented (its +Y up the page, its normal +Z out of the face)
 */
export const HOLD_GRIP = { pos: [0.006, -0.006, 0.072] as V3 };
