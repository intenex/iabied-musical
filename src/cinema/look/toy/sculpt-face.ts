import * as THREE from 'three';
import { ellipsoid, sphere, cone, chain, xform, smin, smax, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged } from '../../heroes/qz-puppets-mesh.ts';
import { BI, DIMS, FACE, LID, bindJoints, type CharId, type V3 } from './rig.ts';
import { MORPHS, sculptOn, type Morph } from './face-rig.ts';

/**
 * DESIGNER TOY · THE FACE'S SCULPTS. Pure (runs in Web Workers through sculpt.ts buildPiece; no DOM).
 *
 * The face's pieces as signed-distance fields, and how each is meshed (facePiece): sculpt.ts buildPiece hands every
 * piece named in FACE_PIECES here, with the meshing helpers it shares with the body (FaceCtx), and meshes the rest itself.
 *
 * PIECES (spaces: rig.ts header)
 *   head                 skin: the back of the skull, the ears, the top of the neck   (head space, rigid)
 *   face                 skin: the front of the head with the lips cut open, and the morphs (head space; MORPHS)
 *   teethU, teethD       the teeth (head space; the lower ones on the jaw)
 *   tongue               the tongue (head space, on the jaw)
 *   neck                 skin                                                          (figure space, rigid on the neck bone)
 *   lidU, lidD, lash     the left eye's lids                                           (eye space; mirrored)
 *   browL, browR         the brows, with the face's morphs (head space)
 *
 * faceAnchors(id): where the eyes, brows, nose and mouth sit on the sculpted head (head space), measured off headExact.
 */

/** the face's pieces (sculpt.ts buildPiece meshes these through facePiece) */
export const FACE_PIECES = ['head', 'face', 'neck', 'lidU', 'lidD', 'lash', 'browL', 'browR', 'teethU', 'teethD', 'tongue'];

/** what facePiece borrows from sculpt.ts: its rigid mesher, a character's hair field (for the head's occlusion), and the hollows' occlusion by rays */
export interface FaceCtx {
  meshRigid: (T: Tagged | SDF, cell: number, aoReach: number, aoStr: number, aoField?: SDF, bb?: [V3, V3]) => THREE.BufferGeometry;
  hair: (id: CharId) => (x: number, y: number, z: number) => number;
  hollow: (px: number, py: number, pz: number, nx: number, ny: number, nz: number, f: SDF) => number;
}

const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = [[-3, -3, -3], [3, 3, 3]]): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];

/** the front surface z of a field at (x, y), marching in from z0 */
export function frontZ(f: (x: number, y: number, z: number) => number, x: number, y: number, z0 = 0.4, zMin = -0.3) {
  let z = z0;
  for (let i = 0; i < 600; i++) {
    const d = f(x, y, z);
    if (d < 0.00002) break;
    z -= Math.max(0.00004, d * 0.8);
    if (z < zMin) return zMin;
  }
  return z;
}

// ====================================================================== the head
/**
 * the bare head as a plain smooth union of its ellipsoids (no culling): exact enough far from the
 * surface to grow hair from (the Sculpt's far-field fallback is a box distance, which turns an
 * offset surface into flat slabs at the boxes' faces)
 */
/**
 * THE JAW'S TAPER (critic r12/r13: "a sphere with no jaw or chin plane", "weak jaw and chin"): the jaw's ellipsoid narrows
 * toward the chin, its width × (1 − `by`) from `y`[0] down to `y`[1] (head units) and fading out behind `z` (so the cheeks
 * under the ears keep their width and the lower face is a U toward the chin, not an egg); a domain warp of rig.ts FACE.jaw
 */
// (OFF in run 4: june { by: 0.22, y: [0.075, 0.025], z: [-0.02, 0.04] }, felix { by: 0.16, y: [0.07, 0.022], z: [-0.02, 0.04] }
// made a pear of the lower face, the jaw narrowing into the neck; the user, 2026-10-19, on run 3 against the live 83b9c6ff: "less facelike", "super weird under the chin, way too hollow and sharp")
export const JAW_TAPER: Partial<Record<CharId, { by: number; y: [number, number]; z: [number, number] }>> = {};
function jawSDF(id: CharId): SDF {
  const F = FACE[id];
  const e = ellipsoid(F.jaw.c, F.jaw.r);
  const J = JAW_TAPER[id];
  if (!J) return e;
  return sdf((x, y, z) => {
    const s = 1 - J.by * ss(J.y[0], J.y[1], y) * ss(J.z[0], J.z[1], z);
    return e(x / s, y, z) * Math.min(1, s);
  }, e.bb);
}
/**
 * THE HUMAN HEAD (anim-r3; HEAD2, per character: June and Felix. A character without one keeps the designer toy's head).
 * The reference's faces are stylised people: a skull with a face on its front, not a ball with features painted low on it.
 * rig.ts FACE gives the masses (cranium, jaw, chin, cheeks) and where the features sit; HEAD2 gives the forms over them
 * (head units, the left side given, mirrored). Appeal first (the user, 2026-10-19: "less facelike and kind of scary", "way
 * too hollow and sharp" under the chin): every form is a soft ellipsoid or tube blended wide, nothing carved but the
 * nostrils, the philtrum and the ear's bowl.
 *   orbit     the flesh round and beside each eye (the cheekbone and the temple): centre, radii, blend. It makes the face's
 *             front flat across the eyes and turns it back at the temple, so the eyeball sits IN the face, its cap
 *             showing evenly, instead of standing out of a ball's side as a lens (the old head in profile)
 *   ridge     the brow ridge over each eye: centre, radii, blend (Felix's heavier)
 *   muzzle    how much further back than the toy's the fullness round the mouth sits (the toy's stood the lips out of the
 *             profile over a hollow under the lower lip, a pout)
 *   nose      `proj` the tip's front off the face; the tip is rig.ts FACE.nose (y, r, k, lift). `bridge` a soft ridge from
 *             between the eyes (`top`, a height; radius r0, `rise` proud of the face there) to the tip (radius r1), its
 *             middle `dip` back (June's scoop; 0 straight, Felix's); `ala` the wings (off the tip's centre; radii; blend);
 *             `nostril` the two carved hollows (off the tip's centre; radii; blend); `col` the columella's radius; `root`
 *             the soft valley each side of the nose's root, between the bridge and the eye's inner corner (x, y; `depth`
 *             into the face; radii; blend): without it the face is one plateau from eye to eye
 *   lips      the lip volumes (as LIPS, × k), `lift` the lip line's rise at the corners (MOUTH.cornerLift's: a pleasant
 *             closed mouth at rest) and the cupid's `bow`: the upper lip's line rises `amp` at ± `x` × the
 *             half-width (width `w` ×) and its middle dips `dip`; `tubercle` the bead of the upper lip's middle (radius
 *             added); `philtrum` the groove from the nose to the bow (half-width, depth, blend)
 *   eye       the lids' skin: the face rises over each eyeball in a soft mound (a sphere `skin` × the eye's radius, blend
 *             `k` × it), opened in an almond: its upper edge `up` rad over the gaze line, its lower `down` under, its
 *             corners `in` and `out` rad to the nose's and the temple's side, the outer corner `tilt` (rad per rad)
 *             higher, the outline a superellipse of power `n`, its edge rounded `edge` (head units). The lid shells
 *             (lidField, rig.ts LID) turn inside the mound and show only through the opening: at rest their edges are
 *             the lash line and the lower lid's rim (rig.ts FACE lidUp, lidDown, inside `up` and `down`), the opening's
 *             own edge the fold over the lid; in a blink the lid comes down out of the fold
 *   ear       the ear as a rim round a bowl: `rim` the helix's width (the bowl carved inside it, × the ear's radii),
 *             `bowl` its depth (× the ear's thickness), `lobe` a soft lobe's radius, `tragus` the small flap's
 */
export interface Head2 {
  orbit: { c: V3; r: V3; k: number };
  ridge: { c: V3; r: V3; k: number };
  muzzle: number;
  nose: {
    proj: number;
    bridge: { top: number; r0: number; r1: number; rise: number; dip: number; k: number };
    ala: { c: V3; r: V3; k: number };
    nostril: { c: V3; r: V3; k: number };
    col: number;
    root: { x: number; y: number; depth: number; r: V3; k: number };
  };
  lips: {
    upper: (typeof LIPS)['upper'];
    lower: (typeof LIPS)['upper'];
    lift: number;
    bow: { amp: number; x: number; w: number; dip: number };
    tubercle: number;
    philtrum: { hw: number; depth: number; k: number };
  };
  eye: { skin: number; k: number; up: number; down: number; in: number; out: number; tilt: number; n: number; edge: number };
  ear: { rim: [number, number]; bowl: number; lobe: number; tragus: number };
  /** r3:face3: the jaw's angle, a soft mass each side under the ear (the lower face turns in to the neck below it: a jaw line, never a carve); absent = none */
  angle?: { c: V3; r: V3; k: number };
}
export const HEAD2: Partial<Record<CharId, Head2>> = {
  june: {
    // (orbit c [0.055, 0.14, 0.057] r.x 0.04: a plate from temple to temple; nearer the middle and further back, the face turns toward the ears from the eyes' outer corners)
    // (r3:face3: c.x 0.048, out with the eye)
    orbit: { c: [0.051, 0.146, 0.051], r: [0.033, 0.042, 0.042], k: 0.03 },
    ridge: { c: [0.036, 0.19, 0.069], r: [0.044, 0.028, 0.032], k: 0.034 },
    muzzle: 0.011,
    nose: {
      // (proj 0.021, bridge r0 0.005 r1 0.008 rise -0.003: against ref_073 a long nose with a lit bridge; hers is a small soft tip, the bridge barely there)
      // (the director: "a button stuck on": a slightly longer soft bridge)
      // (bridge r0 0.0052 rise -0.0015 dip 0.0015, nostril c [0.006, -0.0098, -0.0052] r [0.0028, 0.0019, 0.0038]: the lit bridge
      // read as a long nose and the nostrils hid under the tip; the reference's is a soft tip with the nostrils showing from the front)
      proj: 0.02,
      bridge: { top: 0.146, r0: 0.0046, r1: 0.0072, rise: -0.003, dip: 0.0022, k: 0.022 },
      ala: { c: [0.0105, -0.0042, -0.0095], r: [0.007, 0.0062, 0.008], k: 0.009 },
      nostril: { c: [0.0062, -0.0088, -0.0032], r: [0.003, 0.0021, 0.004], k: 0.004 },
      col: 0.0042,
      root: { x: 0.0155, y: 0.143, depth: 0.0026, r: [0.008, 0.016, 0.013], k: 0.016 },
    },
    lips: {
      // (y 0.0044 / -0.0064, z -0.0012 / -0.002, r 0.0056 / 0.0072 at the first landing: a pout standing out of the profile
      // past the line from the nose's tip to the chin)
      // (on the wider mouth, hw 0.032: upper r 0.005 / lower 0.0058 at z -0.003 / -0.0038 were a duck's bill in three-quarter)
      // (upper r 0.0042 at y 0.0034, lower r 0.005 at y -0.0046: a plain line for a mouth; fuller, and no further forward)
      // (upper r 0.0049 at y 0.0038 z -0.0043, lower r 0.006 at y -0.0052 z -0.005: still thin beside ref_073's; taller, their fronts on the same plane)
      upper: { y: 0.0043, z: -0.005, r: 0.0056, taper: 0.22, reach: 1.0, k: 0.0055 },
      lower: { y: -0.0058, z: -0.0058, r: 0.0068, taper: 0.2, reach: 0.9, k: 0.005 },
      lift: 0.0024,
      bow: { amp: 0.0026, x: 0.25, w: 0.17, dip: 0.0022 },
      tubercle: 0.0008,
      philtrum: { hw: 0.0042, depth: 0.0011, k: 0.004 },
    },
    // (n 2.3, tilt 0.07, down 0.42: a rounded box with a pale shelf of lower lid; the reference's is an almond come to a point at
    // each corner, its outer corner higher, the lower lid the skin's own edge)
    // (up 0.42, down 0.385 with the lash line at 0.30: small and heavy for her face, a pale band under the iris; taller, not wider)
    // (in 0.64, out 0.68 on the 0.0395 ball: the same width on the larger ball, so the eye is taller, not wider)
    // (down 0.345: in an upward look, 01 at 46 and 58, a pale crescent of ball still showed under the iris; the lower edge over the iris's lower sixth)
    // (r3:face3: in 0.6, out 0.64 on the 0.042 ball: narrower on the face than the reference's; wider, step 1; 0.63 / 0.68 and 0.64 / 0.7 backed out, rig.ts FACE.june.eye)
    eye: { skin: 1.056, k: 0.2, up: 0.5, down: 0.305, in: 0.62, out: 0.67, tilt: 0.11, n: 1.8, edge: 0.0022 },
    ear: { rim: [0.62, 0.74], bowl: 0.55, lobe: 0.0075, tragus: 0.0042 },
    // (r3:face3: without it the side of her head ran from the ear to the neck as one bowl, no jaw line in profile, ref_045)
    angle: { c: [0.047, 0.066, -0.006], r: [0.016, 0.017, 0.03], k: 0.025 },
  },
  felix: {
    // (r3:face3: c.x 0.058 r.x 0.043, in with the cheek)
    orbit: { c: [0.055, 0.14, 0.056], r: [0.041, 0.05, 0.043], k: 0.03 },
    // (ridge c.z 0.077 and the nose root's valleys 0.005 deep: under the lamp his sockets were dark hollows, menacing at 16 31; the brows carry the sternness)
    ridge: { c: [0.042, 0.188, 0.072], r: [0.05, 0.028, 0.034], k: 0.034 },
    muzzle: 0.002,
    nose: {
      proj: 0.033,
      bridge: { top: 0.15, r0: 0.0065, r1: 0.0105, rise: -0.0005, dip: 0, k: 0.018 },
      ala: { c: [0.014, -0.004, -0.0125], r: [0.009, 0.008, 0.0105], k: 0.01 },
      nostril: { c: [0.0082, -0.0112, -0.006], r: [0.0044, 0.003, 0.0056], k: 0.004 },
      col: 0.005,
      root: { x: 0.021, y: 0.14, depth: 0.0028, r: [0.01, 0.022, 0.015], k: 0.016 },
    },
    lips: {
      upper: { y: 0.003, z: -0.0026, r: 0.004, taper: 0.25, reach: 1.0, k: 0.0055 },
      lower: { y: -0.0048, z: -0.0032, r: 0.0056, taper: 0.22, reach: 0.92, k: 0.005 },
      lift: 0.002,
      bow: { amp: 0.0007, x: 0.22, w: 0.2, dip: 0.0006 },
      tubercle: 0.0003,
      philtrum: { hw: 0.0046, depth: 0.001, k: 0.004 },
    },
    eye: { skin: 1.056, k: 0.2, up: 0.44, down: 0.375, in: 0.63, out: 0.67, tilt: 0.04, n: 1.9, edge: 0.0022 },
    ear: { rim: [0.62, 0.74], bowl: 0.55, lobe: 0.008, tragus: 0.0046 },
  },  // (r3:cast) Mr. Okafor, on Felix's approach: an older man. A broad soft nose (wide wings, a low wide bridge), fuller lips, the
  // lids' fold lower over the eye (heavier lids, `up` 0.4), the outer corner level (kind, a little tired), larger ear lobes
  okafor: {
    orbit: { c: [0.055, 0.14, 0.056], r: [0.041, 0.05, 0.043], k: 0.03 },
    ridge: { c: [0.042, 0.187, 0.073], r: [0.05, 0.028, 0.034], k: 0.036 },
    muzzle: 0.001,
    nose: {
      proj: 0.026,
      bridge: { top: 0.15, r0: 0.008, r1: 0.013, rise: -0.0005, dip: 0, k: 0.022 },
      ala: { c: [0.0165, -0.003, -0.0105], r: [0.011, 0.0085, 0.011], k: 0.012 },
      nostril: { c: [0.0102, -0.0108, -0.005], r: [0.005, 0.003, 0.0058], k: 0.004 },
      col: 0.0058,
      root: { x: 0.022, y: 0.14, depth: 0.0026, r: [0.01, 0.022, 0.015], k: 0.016 },
    },
    lips: {
      upper: { y: 0.0034, z: -0.003, r: 0.0048, taper: 0.24, reach: 1.0, k: 0.0055 },
      lower: { y: -0.0054, z: -0.0036, r: 0.0064, taper: 0.22, reach: 0.92, k: 0.005 },
      lift: 0.0024,
      bow: { amp: 0.0008, x: 0.22, w: 0.2, dip: 0.0006 },
      tubercle: 0.0003,
      philtrum: { hw: 0.005, depth: 0.001, k: 0.004 },
    },
    eye: { skin: 1.056, k: 0.2, up: 0.4, down: 0.36, in: 0.63, out: 0.67, tilt: 0.0, n: 1.9, edge: 0.0022 },
    ear: { rim: [0.62, 0.74], bowl: 0.55, lobe: 0.0098, tragus: 0.005 },
  },  // (r3:cast) Ada, a child, on June's approach: a small soft nose with a scooped bridge, small full lips resting in a faint
  // smile, a tall round eye, no jaw mass (round cheeks down to a small chin)
  ada: {
    orbit: { c: [0.05, 0.138, 0.051], r: [0.034, 0.042, 0.042], k: 0.03 },
    ridge: { c: [0.035, 0.181, 0.068], r: [0.044, 0.028, 0.03], k: 0.034 },
    muzzle: 0.011,
    nose: {
      proj: 0.017,
      bridge: { top: 0.138, r0: 0.0042, r1: 0.0064, rise: -0.0034, dip: 0.0026, k: 0.022 },
      ala: { c: [0.009, -0.0038, -0.0085], r: [0.006, 0.0054, 0.007], k: 0.008 },
      nostril: { c: [0.0054, -0.0078, -0.003], r: [0.0025, 0.0018, 0.0034], k: 0.004 },
      col: 0.0036,
      root: { x: 0.0155, y: 0.135, depth: 0.0022, r: [0.008, 0.016, 0.013], k: 0.016 },
    },
    lips: {
      upper: { y: 0.0041, z: -0.005, r: 0.0052, taper: 0.22, reach: 1.0, k: 0.0055 },
      lower: { y: -0.0055, z: -0.0058, r: 0.0064, taper: 0.2, reach: 0.9, k: 0.005 },
      lift: 0.0036,
      bow: { amp: 0.0022, x: 0.25, w: 0.17, dip: 0.0018 },
      tubercle: 0.0007,
      philtrum: { hw: 0.0038, depth: 0.001, k: 0.004 },
    },
    eye: { skin: 1.056, k: 0.2, up: 0.53, down: 0.32, in: 0.62, out: 0.67, tilt: 0.08, n: 1.8, edge: 0.0022 },
    ear: { rim: [0.62, 0.74], bowl: 0.55, lobe: 0.007, tragus: 0.004 },
  },
};
/** a character's lip volumes (HEAD2's, or the toy's LIPS) */
const lipsOf = (id: CharId) => HEAD2[id]?.lips ?? LIPS;

/** the bare head's forms and their blends (headExact, headBase): rig.ts FACE's masses, and HEAD2's orbit and brow ridge */
function headForms(id: CharId): [SDF, number][] {
  const F = FACE[id];
  const parts: [SDF, number][] = [
    [ellipsoid(F.cranium.c, F.cranium.r), 0],
    [jawSDF(id), F.jaw.k],
    [ellipsoid(F.chin.c, F.chin.r), F.chin.k],
    [ellipsoid(F.cheek.c, F.cheek.r), F.cheek.k],
    [ellipsoid(mirX(F.cheek.c), F.cheek.r), F.cheek.k],
  ];
  if (F.brow0) parts.push([ellipsoid(F.brow0.c, F.brow0.r), F.brow0.k]);
  const H = HEAD2[id];
  if (H) for (const o of [H.orbit, H.ridge]) for (const c of [o.c, mirX(o.c)]) parts.push([ellipsoid(c, o.r), o.k]);
  if (H?.angle) for (const c of [H.angle.c, mirX(H.angle.c)]) parts.push([ellipsoid(c, H.angle.r), H.angle.k]);
  return parts;
}
export function headExact(id: CharId): (x: number, y: number, z: number) => number {
  const parts = headForms(id);
  return (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i][0](x, y, z), parts[i][1]);
    return d;
  };
}

function headBase(id: CharId) {
  const T = new Tagged([-0.2, -0.1, -0.2], [0.2, 0.34, 0.22], 0.02);
  for (const [f, k] of headForms(id)) T.add(f, BI.head, k, 0);
  return T;
}

/**
 * the brow's rest lowered from rig.ts FACE's height (head units): June's fringe hid or clipped her near brow in her closes,
 * and a raise went up under it (critic r12: the my-job and counting-her portraits, 19-june-moved)
 */
export const BROW_DROP: Partial<Record<CharId, number>> = { june: 0.003 };
/**
 * the brow laid on the forehead (BROW_FIT): each point of its line at the forehead's surface along the face's normal at its
 * middle plus `proud` (head units): bent on a fixed arc flatter than the forehead, its ends stood off the temple and the far
 * brow jutted past the head's outline in three-quarter like a sticker or a horn (critic r12, the lab's 0021-0030, 01 at 83.2);
 * the outer end sinks `sink` × u² further in and thins to 1 − `taper` (0.45 before), so where the forehead turns away the
 * brow is nearly flush, as if behind a ridge; its depth is BROW_FLAT of its height (0.55 before: a 4 mm relief seen edge-on)
 */
export const BROW_FIT = { on: true, proud: 0.0, sink: 0.0028, taper: 0.58 };
export interface FaceAnchors {
  /** left eye centre (head space) */
  eyeL: V3;
  /** left brow pivot on the face, the face normal's yaw and pitch there */
  browL: V3;
  browYaw: number;
  browPitch: number;
  /** nose tip, mouth centre on the face */
  nose: V3;
  mouth: V3;
  mouthCurve: number;
}
const anchorCache = new Map<CharId, FaceAnchors>();
export function faceAnchors(id: CharId): FaceAnchors {
  const hit = anchorCache.get(id);
  if (hit) return hit;
  const F = FACE[id];
  const base = headExact(id);
  const ez = frontZ(base, F.eye.x, F.eye.y);
  const eyeL: V3 = [F.eye.x, F.eye.y, ez + F.eye.proud * F.eye.r - F.eye.r];
  // (BROW_DROP: the brow's rest height under rig.ts FACE's, per character)
  const byA = F.brow.y - (BROW_DROP[id] ?? 0);
  const bz = frontZ(base, F.brow.x, byA);
  const e = 0.002;
  const gx = (base(F.brow.x + e, byA, bz) - base(F.brow.x - e, byA, bz)) / (2 * e);
  const gy = (base(F.brow.x, byA + e, bz) - base(F.brow.x, byA - e, bz)) / (2 * e);
  const gz = (base(F.brow.x, byA, bz + e) - base(F.brow.x, byA, bz - e)) / (2 * e);
  const browYaw = Math.atan2(gx, gz);
  const browPitch = -Math.atan2(gy, Math.hypot(gx, gz));
  const nz = frontZ(base, 0, F.nose.y);
  // (HEAD2: the tip's front `proj` off the face)
  const H2 = HEAD2[id];
  const nose: V3 = [0, F.nose.y + F.nose.lift, H2 ? nz + H2.nose.proj - F.nose.r[2] : nz + F.nose.r[2] * 0.25];
  const mz = frontZ(base, 0, F.mouth.y);
  const mz2 = frontZ(base, 0.02, F.mouth.y);
  const curve = (0.02 * 0.02) / Math.max(1e-4, 2 * (mz - mz2));
  const a: FaceAnchors = { eyeL, browL: [F.brow.x, byA, bz], browYaw, browPitch, nose, mouth: [0, F.mouth.y, mz], mouthCurve: curve };
  anchorCache.set(id, a);
  return a;
}

/** an ear's frame (s = 1 left, -1 right): at FACE.ear.c, turned a little forward */
export function earFrame(id: CharId, s: number) {
  const E = FACE[id].ear;
  return M4().makeTranslation(E.c[0] * s, E.c[1], E.c[2]).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
}

/**
 * THE HEAD'S APPEAL (head units, per character; headUnder): what turns the egg into a face, the same people. The critics
 * (2026-10-17): "an egg head with no jaw or chin", "Felix's jaw melts into his neck", "a ball nose".
 *   neckK     the blend where the neck stub meets the jaw: small, so the jaw's underside reads apart from the neck (was 0.04)
 *   jawCut    the jaw's underside: a plane through `front` [y, z] (under the chin) rising to `back` [y, z] (under the ear),
 *             carved away below it, in front of `back`, with blend k: a jaw line from the chin to the ear
 *   chin      a chin pad under the lower lip: centre [y, z], radii [x, y, z], blend k; `split` > 0 makes it a pair at
 *             ±split (a squarer chin, Felix's)
 *   bridge    the nose's bridge: a soft ridge from between the eyes (`top` × the way from the nose to the eyes) to the
 *             button, radius r at the top and r2 at the button, blend k
 *   alae      the nostril wings either side of the button: centre off the button's [x, y, z] (× its radii), radii [x,y,z]
 *             (× its radii), blend k
 *   jawCorner the jaw's angles (each side, the left given): centre, radii, blend: a squarer lower face (Felix's)
 */
/**
 * the jaw's carve stops `inset` inside the neck piece (head units; neckField, NECK_JOIN): under the jaw the throat is the
 * neck itself, rising into the jaw's underside at a crease. (With `cyl` > 0 the carve stopped instead at a cylinder of that
 * many neck radii round the neck's axis, as before 2026-10-18: at 1.35 the head's uncarved collar stood 2 cm proud of the
 * neck all round under the jaw, a second band between the jaw and the neck whose wall turned up into the room's light,
 * critic r8's "chin strap" and its lavender sliver at 16 24.0)
 */
const APPEAL_NECK_CLEAR = { inset: 0.008, k: 0.004, cyl: 0 };
/**
 * the jaw's carve ends behind (APPEAL.jawCut.back's z − `z`) in a wall under the ear, rounded into the jaw's underside by `k`
 * and leaning back `slant` (z per y) as it goes down, no further back than `zMin` (head units): upright, the wall stood under
 * the ear as a flat tab, lit pale in 19 at 60.6
 */
export const JAW_BACK = { z: 0.01, k: 0.025, slant: 0, zMin: -0.06 };
/**
 * THE JAW LINE SOFTER TOWARD THE EAR (JAW_SOFT, per character): the jaw's carve field is stretched `back` times under the
 * ear (1 at the chin, eased along z), so its blend rolls the face's side over into the jaw's underside along a wider turn
 * there. Seen from below as June's head tips back in her laugh (19 51.07-51.82), the old turn showed a pale strip of the
 * flat underside between the cheek and the outline, a mask's edge (critic r8). 1 = as before; 4 rounds June's jaw away near
 * the ear and softens Felix's corners (too round, row 1 wants the jaw). `up` (head units) raises the carve's box to hold
 * the wider blend.
 */
export const JAW_SOFT: { back: Partial<Record<CharId, number>>; up: number } = { back: { june: 3, felix: 2, okafor: 2.5 /* r3:cast */, ada: 3 /* r3:cast */ }, up: 0.12 };
/**
 * THE EYES' MOUNDS (EYE_MOUND, × the eye's radius; OFF, untried in the scenes): a sphere `r` inside each eyeball (`y` off its
 * centre), blended into the face with `k`: the skin would rise round the eye to meet the lids, so the lid shells' rims sit
 * on a soft mound instead of standing out of a flat face as round discs (critic r8: "the lower lids are big round discs, a
 * goggle look"). To try: on, then the lab's sheet (t 0-59) and iris-hidden / lid-through on 01, 14, 16
 */
export const EYE_MOUND = { on: false, r: 0.97, y: 0, k: 0.3 };
/**
 * THE EYE'S SOCKET FROM THE SIDE (EYE_ORBIT, × the eye's radius): an ellipsoid beside each eye's outer half, centred `c`
 * (out, up, forward of the eye's centre), radii `r`, blended in with `k`: the temple and the cheekbone come forward round
 * the eye's outer side, so in profile and from behind the brow and cheek make the silhouette and the eye sits in them.
 * Without it the eye, `proud` of a face that curves away, bulged past the outline as a grey lens (critic r9: June in the
 * foreground of 16 at 24.0 and 31, 01 at 89.5). It stays behind the eyeball wherever the eye shows from the front.
 */
/**
 * THE SKIN OVER THE LIDS (critic r15: "in three-quarter the eyelids read as flat discs"): beyond the eye's opening (above
 * elevation `up` rad, below `down`), the face rises over the lid shells (a sphere `r` × the shells' outer radius, its band
 * edge softened `soft` × the eye's radius) and blends into them (`k` × the radius), so the lids fold out of the skin
 * instead of sitting on it as pasted discs; the opening, where the lids move, stays the shells'
 */
// (LID_SKIN and EYE_ORBIT OFF in run 4: on, a closed eye was a puffy cap in a ring of skin and the eyes sat in sockets, an
// older, tired face; the user, 2026-10-19, on run 3 against the live 83b9c6ff: "less facelike", "super weird under the chin, way too hollow and sharp")
export const LID_SKIN = { on: false, r: 1.0, up: 0.85, down: 0.8, soft: 0.15, k: 0.3 };
export const EYE_ORBIT = { on: false, c: [0.6, -0.05, -0.25] as V3, r: [0.6, 0.95, 0.85] as V3, k: 0.28 };
export const APPEAL: Record<CharId, {
  neckK: number;
  jawCut: { front: [number, number]; back: [number, number]; k: number } | null;
  chin: { c: [number, number]; r: V3; k: number; split: number } | null;
  bridge: { top: number; r: number; r2: number; k: number } | null;
  alae: { c: V3; r: V3; k: number } | null;
  jawCorner?: { c: V3; r: V3; k: number };
}> = {
  june: {
    neckK: 0.03,
    // (jawCut and chin OFF in run 4, the live version's round jaw and chin: the carve, jawCut { front: [0.012, 0.09], back:
    // [0.058, -0.02], k: 0.026 }, cut the underside hollow and sharp down to a crease at the neck, and the pad, chin { c: [0.024,
    // 0.09], r: [0.028, 0.026, 0.021], k: 0.02, split: 0 }, hung a pear under the mouth; the user, 2026-10-19, on run 3 against the live 83b9c6ff: "less facelike", "super weird under the chin, way too hollow and sharp")
    jawCut: null,
    // (c [0.024, 0.09], r 0.028/0.026/0.021, k 0.02, and the jaw's carve from 6 mm lower: a chin of its own, down and forward
    // of the egg; critics r10-r14, five in a row: "a near-sphere with no jaw or chin". Was [0.033, 0.091], 0.026/0.019/0.017)
    chin: null,
    bridge: { top: 0.55, r: 0.006, r2: 0.008, k: 0.012 },
    alae: { c: [0.95, -0.25, -0.35], r: [0.5, 0.55, 0.55], k: 0.005 },
  },
  felix: {
    neckK: 0.028,
    // (jawCut, chin and jawCorner OFF in run 4, as June's: jawCut { front: [0.008, 0.094], back: [0.056, -0.022], k: 0.014 },
    // chin { c: [0.02, 0.098], r: [0.036, 0.028, 0.022], k: 0.014, split: 0 }, jawCorner { c: [0.08, 0.05, 0.03], r: [0.034,
    // 0.03, 0.045], k: 0.026 })
    jawCut: null,
    // (one broad pad: a pair at ±0.012 read as a cleft, a double chin, the director at 1510608f)
    // (c [0.02, 0.098], r 0.036/0.028/0.022: down and forward, critic r14; was [0.026, 0.098], 0.034/0.023/0.02)
    chin: null,
    bridge: { top: 0.6, r: 0.0065, r2: 0.0095, k: 0.013 },
    alae: { c: [0.95, -0.25, -0.35], r: [0.5, 0.55, 0.55], k: 0.005 },
  },
  okafor: { neckK: 0.03, jawCut: null, chin: null, bridge: null, alae: null },
  ada: {
    neckK: 0.03,
    jawCut: null,
    // (r3:cast: the toy's chin pad, { c: [0.04, 0.086], r: [0.022, 0.016, 0.014], k: 0.016, split: 0 }, sat under and in front of the new head's chin)
    chin: null,
    bridge: null,
    alae: { c: [0.95, -0.25, -0.35], r: [0.5, 0.55, 0.55], k: 0.004 },
  },
};

/**
 * THE CHIN'S DEFINITION (critic r11: "eggs with a soft, undefined chin and jaw"): a soft groove (an ellipsoid carved out,
 * blend `k`) `y` under the lip line, cutting `depth` into the face's front, radii `r` (all × k = the mouth's half-width /
 * 0.03): the dip between the lower lip and the chin that makes the chin its own form under the light
 */
// (OFF in run 4: june { y: 0.0135, depth: 0.0026, r: [0.017, 0.005, 0.008], k: 0.0045 }, felix { y: 0.0145, depth: 0.0028,
// r: [0.02, 0.0055, 0.009], k: 0.0045 }: the groove under the lower lip read as a hard chin line in three-quarter)
export const CHIN_DEF: Partial<Record<CharId, { y: number; depth: number; r: V3; k: number }>> = {};

/** the head with its lips (addLips) */
export function headSculpt(id: CharId) {
  const T = headUnder(id);
  addLips(T, id);
  return T;
}
/** the head before the lips: what the mouth's frame (mouthFrame) is measured on */
function headUnder(id: CharId) {
  const F = FACE[id];
  const A = faceAnchors(id);
  const T = headBase(id);
  // the muzzle: a soft fullness round the mouth so the lips have something to sit on
  // (a HEAD2 head's sits HEAD2.muzzle further back)
  const H2 = HEAD2[id];
  T.add(ellipsoid([0, F.mouth.y + 0.006, A.mouth[2] - 0.016 - (H2 ? H2.muzzle : 0)], [0.034, 0.024, 0.02]), BI.head, 0.022, 0);
  const AP = APPEAL[id];
  if (AP.jawCorner) for (const s of [1, -1]) T.add(ellipsoid([AP.jawCorner.c[0] * s, AP.jawCorner.c[1], AP.jawCorner.c[2]], AP.jawCorner.r), BI.head, AP.jawCorner.k, 0);
  // the chin (APPEAL.chin): a pad under the lower lip, a pair for a squarer one
  if (AP.chin) {
    const C = AP.chin;
    for (const sx of C.split > 0 ? [C.split, -C.split] : [0]) T.add(ellipsoid([sx, C.c[0], C.c[1]], C.r), BI.head, C.k, 0);
  }
  // the dip between the lower lip and the chin (CHIN_DEF): a soft horizontal groove, so the chin reads as its own form
  const CD = CHIN_DEF[id];
  if (CD) {
    const M = F.mouth, hw = M.hw, k = hw / 0.03;
    // (the front as sculpted so far: the base, the muzzle and the chin pad)
    const y0 = M.y - CD.y * k, zf = frontZ((x, y, z) => T.exact(x, y, z), 0, y0);
    T.sub(ellipsoid([0, y0, zf + CD.r[2] * k - CD.depth * k], [CD.r[0] * k, CD.r[1] * k, CD.r[2] * k]), CD.k * k);
  }
  // the nose: a small rounded button (Okafor's a broader one with a soft bridge), a bridge and its wings (APPEAL)
  T.add(ellipsoid(A.nose, F.nose.r), BI.head, F.nose.k, 0);
  // (HEAD2.nose: a nose with a bridge, a tip, wings, a columella and nostrils)
  if (H2) {
    const N = H2.nose, R = F.nose.r, tip = A.nose, B = N.bridge;
    const base = headExact(id);
    const zTop = frontZ(base, 0, B.top) + B.rise - B.r0;
    const end: V3 = [0, tip[1] + R[1] * 0.45, tip[2] - R[2] * 0.3 + (R[2] - B.r1)];
    const mid: V3 = [0, (B.top + end[1]) / 2, (zTop + end[2]) / 2 - B.dip];
    T.add(chain([[0, B.top, zTop], mid, end], [B.r0, (B.r0 + B.r1) / 2, B.r1], 0.012), BI.head, B.k, 0);
    for (const s of [1, -1]) T.add(ellipsoid([s * N.ala.c[0], tip[1] + N.ala.c[1], tip[2] + N.ala.c[2]], N.ala.r), BI.head, N.ala.k, 0);
    // the columella: from under the tip back to the lip
    T.add(cone([0, tip[1] - R[1] * 0.55, tip[2] + R[2] * 0.1], [0, tip[1] - R[1] * 0.95, tip[2] - R[2] * 1.5], N.col, N.col * 1.1), BI.head, 0.004, 0);
    for (const s of [1, -1]) T.sub(ellipsoid([s * N.nostril.c[0], tip[1] + N.nostril.c[1], tip[2] + N.nostril.c[2]], N.nostril.r), N.nostril.k);
    // the valley each side of the nose's root (measured on the bare head there)
    const Rt = N.root, zr = frontZ(base, Rt.x, Rt.y, 0.2);
    for (const s of [1, -1]) T.sub(ellipsoid([s * Rt.x, Rt.y, zr + Rt.r[2] - Rt.depth], Rt.r), Rt.k);
  }
  if (id === 'okafor' && !H2) T.add(cone([0, F.eye.y - 0.004, A.nose[2] - 0.022], [0, A.nose[1] + 0.006, A.nose[2] - 0.006], 0.008, 0.012), BI.head, 0.012, 0);
  if (AP.bridge && !H2) {
    const B = AP.bridge;
    const yTop = A.nose[1] + (F.eye.y - A.nose[1]) * B.top;
    const zTop = frontZ(headExact(id), 0, yTop) - B.r * 0.9;
    T.add(cone([0, yTop, zTop], [0, A.nose[1] + F.nose.r[1] * 0.3, A.nose[2] - F.nose.r[2] * 0.55], B.r, B.r2), BI.head, B.k, 0);
  }
  if (AP.alae && !H2) {
    const W = AP.alae, R = F.nose.r;
    for (const s of [1, -1]) T.add(ellipsoid([A.nose[0] + s * W.c[0] * R[0], A.nose[1] + W.c[1] * R[1], A.nose[2] + W.c[2] * R[2]], [W.r[0] * R[0], W.r[1] * R[1], W.r[2] * R[2]]), BI.head, W.k, 0);
  }
  // (HEAD2.eye: the lids' skin, a soft mound over each eyeball; its almond opening is carved last, eyeOpening)
  if (H2) for (const s of [1, -1]) T.add(sphere([A.eyeL[0] * s, A.eyeL[1], A.eyeL[2]], F.eye.r * H2.eye.skin), BI.head, H2.eye.k * F.eye.r, 0);
  // the eyes' mounds (EYE_MOUND): the face rises round each eye into the lids, a socket's rim, not a flat face with goggles on
  if (EYE_MOUND.on) for (const s of [1, -1]) {
    const R = EYE_MOUND.r * F.eye.r;
    T.add(ellipsoid([A.eyeL[0] * s, A.eyeL[1] + EYE_MOUND.y * F.eye.r, A.eyeL[2]], [R, R, R]), BI.head, EYE_MOUND.k * F.eye.r, 0);
  }
  // the eyes' sockets seen from the side (EYE_ORBIT)
  if (EYE_ORBIT.on && id !== 'okafor') for (const s of [1, -1]) {
    const R = F.eye.r, O = EYE_ORBIT;
    T.add(ellipsoid([(A.eyeL[0] + O.c[0] * R) * s, A.eyeL[1] + O.c[1] * R, A.eyeL[2] + O.c[2] * R], [O.r[0] * R, O.r[1] * R, O.r[2] * R]), BI.head, O.k * R, 0);
  }
  // the skin over the lid shells beyond the eye's opening (LID_SKIN)
  if (LID_SKIN.on && id !== 'okafor') for (const s of [1, -1]) {
    const R = F.eye.r, L = LID_SKIN;
    const cx = A.eyeL[0] * s, cy = A.eyeL[1], cz = A.eyeL[2];
    const rad = LID.outer * R * L.r, sU = Math.sin(L.up), sD = Math.sin(L.down);
    T.add(
      sdf(
        (x, y, z) => {
          const dx = x - cx, dy = y - cy, dz = z - cz;
          const d = Math.hypot(dx, dy, dz);
          // (only the caps above and below the opening: inside the band between them, the distance into it)
          const e = dy / Math.max(1e-6, d);
          return smax(d - rad, Math.min(sU - e, e + sD) * d, L.soft * R);
        },
        [
          [cx - 1.6 * R, cy - 1.6 * R, cz - 1.6 * R],
          [cx + 1.6 * R, cy + 1.6 * R, cz + 1.6 * R],
        ],
      ),
      BI.head,
      L.k * R,
      0,
    );
  }
  // ears: a rounded C, the bowl carved out, turned a little forward
  for (const s of [1, -1]) {
    const c: V3 = [F.ear.c[0] * s, F.ear.c[1], F.ear.c[2]];
    const m = earFrame(id, s);
    if (H2) {
      // (HEAD2.ear, in the ear's frame: x out of the head (× s), y up, z forward. The helix is what the bowl's carve leaves of
      // the plate; the antihelix a soft fold inside it; the lobe hangs under; the tragus guards the bowl's front)
      const E = H2.ear, R = F.ear.r;
      const L = (x: number, y: number, z: number): V3 => [x * s, y, z];
      T.add(xform(ellipsoid([0, 0, 0], R), m), BI.head, 0.01, 0);
      T.add(xform(ellipsoid(L(-R[0] * 0.1, -R[1] * 0.82, R[2] * 0.12), [E.lobe * 0.6, E.lobe, E.lobe * 0.85]), m), BI.head, 0.008, 0);
      // the bowl: the scapha and the concha as one carve, deeper low and forward
      T.sub(xform(ellipsoid(L(R[0] * (1.15 - E.bowl), R[1] * 0.08, R[2] * 0.06), [R[0] * 0.75, R[1] * E.rim[1], R[2] * E.rim[0]]), m), 0.004);
      // the antihelix: a soft fold inside the bowl, from the top back down to over the lobe
      T.add(xform(chain([L(R[0] * 0.05, R[1] * 0.48, -R[2] * 0.08), L(R[0] * 0.12, R[1] * 0.1, -R[2] * 0.3), L(R[0] * 0.08, -R[1] * 0.3, -R[2] * 0.12)], [R[0] * 0.3, R[0] * 0.34, R[0] * 0.3], 0.004), m), BI.head, 0.003, 0);
      T.add(xform(ellipsoid(L(R[0] * 0.1, -R[1] * 0.12, R[2] * 0.78), [E.tragus * 0.7, E.tragus, E.tragus * 0.8]), m), BI.head, 0.004, 0);
      continue;
    }
    T.add(xform(ellipsoid([0, 0, 0], F.ear.r), m), BI.head, 0.01, 0);
    const m2 = M4().makeTranslation(c[0] + 0.009 * s, c[1] + 0.001, c[2] + 0.002).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
    T.sub(xform(ellipsoid([0, 0, 0], [F.ear.r[0] * 0.5, F.ear.r[1] * 0.55, F.ear.r[2] * 0.5]), m2), 0.005);
  }
  // the top of the neck grows out of under the jaw (the neck piece below meets it inside the collar)
  // (no lower than the neck piece's top half: reaching 6 cm under the head's joint, its foot swung out through the back of
  // the shirt as the head turned, a two-lobed hole of skin under Felix's collar, 06 at 2.9 and 7.5 s)
  const nr = DIMS[id].neckR;
  // the jaw's underside (APPEAL.jawCut): carved flat below a plane from under the chin up to under the ear, so the jaw
  // line reads; the neck stub comes after and fills its own place back
  if (AP.jawCut) {
    const J = AP.jawCut;
    const dy = J.front[0] - J.back[0], dz = J.front[1] - J.back[1];
    const l = Math.hypot(dy, dz);
    // the plane's normal (up and forward of the line from back to front, in y-z)
    const ny = dz / l, nz = -dy / l;
    const n0 = ny * J.front[0] + nz * J.front[1];
    // (APPEAL_NECK_CLEAR: what lies inside the neck piece stays, hidden in it)
    const C = APPEAL_NECK_CLEAR;
    const neckF = C.cyl > 0 ? null : neckField(id).eval;
    const JB = bindJoints(id), hsc = DIMS[id].headScale;
    const keep = neckF
      ? (x: number, y: number, z: number) => -(neckF(x * hsc + JB.head[0], y * hsc + JB.head[1], z * hsc + JB.head[2]) / hsc + C.inset)
      : (x: number, y: number, z: number) => nr * C.cyl - Math.hypot(x, z + 0.015);
    T.sub(
      sdf(
        (x, y, z) => {
          // (JAW_BACK: the carve's back wall, leaning back as it goes down)
          const zb = Math.max(JAW_BACK.zMin, J.back[1] - JAW_BACK.z - JAW_BACK.slant * Math.max(0, J.back[0] - y));
          const soft = 1 + ((JAW_SOFT.back[id] ?? 1) - 1) * ss(J.front[1], J.back[1], z);
          return smax(smax(ny * y + nz * z - n0, zb - z, JAW_BACK.k), keep(x, y, z), neckF ? C.k : 0.008) / soft;
        },
        [
          [-0.2, -0.1, Math.min(J.back[1] - 0.03, JAW_BACK.zMin - 0.02)],
          [0.2, Math.max(J.front[0], J.back[0]) + 0.02 + JAW_SOFT.up, 0.2],
        ],
      ),
      J.k,
    );
  }
  if (NECK_JOIN.stub) T.add(cone([0, -0.04, -0.02], [0, 0.04, -0.01], nr * 1.03, nr), BI.head, AP.neckK, 0);
  if (H2) for (const s of [1, -1]) T.sub(eyeOpening(id, s), H2.eye.edge);
  return T;
}
/**
 * an eye's opening in the lids' skin (HEAD2.eye; s = 1 the left eye): the almond between the lids, through the mound down
 * to just inside the eyeball. In the eye's frame (face.ts: at the eye's centre, turned out by its splay): a the azimuth
 * (+ toward the temple), e the elevation; inside where -down × P < e - tilt × a < up × P, P the superellipse over the corners
 */
export function eyeOpening(id: CharId, s: number): SDF {
  const F = FACE[id], A = faceAnchors(id), E = HEAD2[id]!.eye;
  const r = F.eye.r, cx = A.eyeL[0] * s, cy = A.eyeL[1], cz = A.eyeL[2];
  const co = Math.cos(F.eye.splay * s), sn = Math.sin(F.eye.splay * s);
  const mid = (E.out - E.in) / 2, half = (E.out + E.in) / 2;
  const rOut = r * E.skin + 0.004, rIn = r * 0.93;
  return sdf(
    (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const xl = (dx * co - dz * sn) * s, zl = dx * sn + dz * co;
      const rho = Math.hypot(xl, dy, zl) || 1e-9;
      const a = Math.atan2(xl, zl), e = Math.asin(Math.max(-1, Math.min(1, dy / rho)));
      const t = Math.abs((a - mid) / half);
      const P = t < 1 ? Math.pow(1 - Math.pow(t, E.n), 1 / E.n) : 0;
      const v = e - E.tilt * a;
      // (past the corners: the distance to the corner's point, so the field stays a distance there)
      const ang = t < 1 ? Math.max(v - E.up * P, -E.down * P - v) : Math.hypot((t - 1) * half, v);
      return Math.max(ang * rho, rho - rOut, rIn - rho);
    },
    [
      [cx - rOut, cy - rOut, cz - rOut],
      [cx + rOut, cy + rOut, cz + rOut],
    ],
  );
}

/**
 * THE EYE'S SEAM (EYE_SEAM, HEAD2 heads): where the face's skin ends at the almond's edge and the lid shell shows inside it,
 * the skin's edge is rounded into the opening (HEAD2.eye.edge), so its normals turn toward the eye there and the rim took
 * the light as a thin oval ring round a lowered lid (the last of the "goggles"). The lid shell is shaded with its normal
 * turned `flat` of the way from the ball's radius to the eye's forward axis (materials.ts LID_FLAT: keep the two equal). The
 * skin's normals at the opening's edge and inside it are set to that same normal, and ease back to the mesh's own over
 * `band` (head units) outside the edge, on the mound only (no more than `wall` under its sphere, `band` over it): skin and
 * shell shade as one surface across the seam. `on` false: the mesh's own normals.
 */
export const EYE_SEAM = { on: true, band: 0.006, wall: 0.004, flat: 0.7 };
function eyeSeamNormals(g: THREE.BufferGeometry, id: CharId) {
  const H = HEAD2[id];
  if (!H || !EYE_SEAM.on) return;
  const F = FACE[id], A = faceAnchors(id), R = F.eye.r * H.eye.skin, k = EYE_SEAM.flat;
  const P = g.getAttribute('position'), N = g.getAttribute('normal') as THREE.BufferAttribute;
  const open = [eyeOpening(id, 1), eyeOpening(id, -1)];
  const fz = Math.cos(F.eye.splay);
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v), s = x >= 0 ? 1 : -1;
    const dx = x - A.eyeL[0] * s, dy = y - A.eyeL[1], dz = z - A.eyeL[2];
    const rho = Math.hypot(dx, dy, dz);
    if (rho > R + EYE_SEAM.band || rho < R - EYE_SEAM.wall) continue;
    const d = open[s > 0 ? 0 : 1](x, y, z);
    const w = d < 0 ? 1 : 1 - ss(0, EYE_SEAM.band, d);
    if (w <= 0) continue;
    // the lid's shading normal here: the radius turned toward the eye's forward axis
    let tx = dx / rho + (Math.sin(F.eye.splay) * s - dx / rho) * k, ty = (dy / rho) * (1 - k), tz = dz / rho + (fz - dz / rho) * k;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    const nx = N.getX(v) + (tx - N.getX(v)) * w, ny = N.getY(v) + (ty - N.getY(v)) * w, nz = N.getZ(v) + (tz - N.getZ(v)) * w;
    const l = Math.hypot(nx, ny, nz) || 1;
    N.setXYZ(v, nx / l, ny / l, nz / l);
  }
  N.needsUpdate = true;
}

// ---------------------------------------------------------------- neck (figure space, rigid on the neck bone)
/** how far under the head's joint the neck piece's top ends (figure units), inside the head's stub */
const NECK_TOP = 0.03;
/**
 * THE NECK'S JOIN TO THE HEAD (NECK_JOIN). The visible neck is ONE surface: the neck piece, from inside the collar up into
 * the head, skinned between the neck and head bones, its top riding the head exactly, so where it goes into the head's
 * underside (a clean crease under the jaw, the jaw line over the throat) never moves on the head. The head carries no neck
 * stub of its own (`stub` false). With a stub (a capsule on the head 2.5 mm wider than the neck piece, 9 cm down), the two
 * rode different bones a few mm apart: the critics' stripes under Felix's jaw and on his throat (01 94.19), June's step and
 * U seam where the stub ended on the neck (01 at 39.8), and a two-tone neck (the stub dark in the head's occlusion, the
 * piece pale lilac in the room's blue). (A fillet from the neck onto the head was tried: lying on the head's skin at a
 * grazing angle, its cut edge sparkled and opened a crack onto the inside of the neck.)
 *   top        the column's top (figure units over the head's joint), inside the head; topR its radius there (× neckR)
 *   inside     what lies deeper than this inside the head (figure units) is dropped from the mesh (the head hides it)
 *   blend      the skin weights: all neck bone below the head's joint + blend[0], all head bone above + blend[1]
 *   aoReach, aoStr  the occlusion bake at the crease (bakeAO's, the head's own values, from the neck, the head and the
 *              hair), within aoEdge of the head: there it matches the head's own skin; below it the occlusion is smooth in
 *              the distance d to the head and hair, 1 − ao × (1 − smoothstep(0, aoFade, d)) (the taps' far reach made a
 *              dark strip down the throat's front)
 *   shade, shadeFade  the head's shadow on the neck, baked the same way (the attribute toyShade, materials.ts: the direct
 *              light × 1 − shade): the neck takes no shadow map (character.ts), whose texels under a chin a few cm off
 *              drew a jagged wedge down the throat
 */
export const NECK_JOIN = {
  stub: false,
  top: 0.012,
  topR: 0.9,
  inside: 0.003,
  blend: [-0.034, -0.004] as [number, number],
  aoReach: 0.004,
  aoStr: 0.55,
  ao: 0.5,
  aoFade: 0.028,
  aoEdge: [0.002, 0.008] as [number, number],
  shade: 0.55,
  shadeFade: 0.016,
};
/**
 * a character's neck at its foot × rig.ts DIMS' neckR, tapering to neckR at the head (critic r14: June's "long, thin,
 * straight neck, a bobblehead when she looks down")
 */
// (OFF in run 4: june 1.14 merged her neck into the jaw's underside, no chin over the throat; the live neck's radius)
// (r3: on the new, smaller heads the neck shows 8 cm: a taper from its foot, June 1.12 and Felix 1.1, reads as a neck, not a post)
export const NECK_THICK: Partial<Record<CharId, number>> = { june: 1.12, felix: 1.1, /* r3:cast: Okafor none: at 1.1 his neck's foot came through his pyjama collar, 2-5 mm, 10 at 4.2-6.7, 23-28 */ ada: 1.15 /* r3:cast */ };
/** the head's field in figure space (bind pose), for the neck's join (NECK_JOIN) */
function headInFigure(id: CharId) {
  const J = bindJoints(id), hs = DIMS[id].headScale;
  const hf = headSculpt(id).eval;
  return (x: number, y: number, z: number) => hf((x - J.head[0]) / hs, (y - J.head[1]) / hs, (z - J.head[2]) / hs) * hs;
}
export function neckField(id: CharId): Tagged {
  const d = DIMS[id];
  const J = bindJoints(id);
  const T = new Tagged([-0.12, J.chest[1], -0.12], [0.12, J.head[1] + 0.06, 0.12], 0.01);
  // (with NECK_JOIN.stub: it ends inside the head's own neck stub; without, it rises into the head, NECK_JOIN)
  // (no wider at its foot than the neck, and only 3 cm under the neck's joint: 1.2 times as wide 5 cm down into the chest, it
  // bulged out of Okafor's robe's open V as a long gourd of a throat, 10's OTS at 9.6 and 25.7 s (his pyjama collar rises
  // round its base, topPiece), and its foot swung out through the back of the shirt as the head turned, Felix in 06 at 2.9 s)
  // (its top 3 cm under the head's joint, deep in the head's own stub: higher, its dome showed through the open mouth)
  const foot = { y: -0.03, r: 1.0 };
  // (NECK_THICK: a character's neck thicker than rig.ts DIMS' neckR, so it reads as a neck, not a peg)
  const nR = d.neckR * (NECK_THICK[id] ?? 1);
  if (NECK_JOIN.stub) T.add(cone([0, J.neck[1] + foot.y, -0.022], [0, J.head[1] - NECK_TOP, -0.019], d.neckR * foot.r, d.neckR * 0.97), BI.neck, 0, 0);
  else {
    // the column up to the head's joint, then narrowing into the head (NECK_JOIN): one smooth piece
    // (thicker at its foot, NECK_THICK, tapering to its own radius at the head's joint: thicker all the way up, its top
    // showed inside a wide-open mouth as pale crescents at the corners)
    T.add(cone([0, J.neck[1] + foot.y, -0.022], [0, J.head[1] - 0.004, -0.018], nR * foot.r, d.neckR * 0.985), BI.neck, 0, 0);
    T.add(cone([0, J.head[1] - 0.004, -0.018], [0, J.head[1] + NECK_JOIN.top, -0.016], d.neckR * 0.985, d.neckR * NECK_JOIN.topR), BI.neck, 0.01, 0);
  }
  return T;
}

// ---------------------------------------------------------------- lids, lashes, brows
/**
 * THE LIDS' FOLD (LID_FOLD): the lid shells stand proud of the face round the eye, and read as flat discs, goggles (critic
 * r6, the director at 5bcf6773). Their base is shaded as a fold of skin: the lids' occlusion takes the face round them
 * (reach, str: bakeAO's), and the face's takes the eyes and lids (an eye's ball and shell, `r` × its radius): a soft
 * shadow on the face round each lid
 */
// (str 0.22, r 1.02, run 4: at 0.45 and 1.07 the lids' rim shading and the eyes' ring on the face read as bags under the
// smile's lower lids and a dark halo round a shut eye; off, the lids went flat and light, pasted discs)
export const LID_FOLD = { on: true, reach: 0.0016, str: 0.22, r: 1.02 };
/**
 * THE LID SHELL'S TAPER (LID_TAPER): the shell keeps its full thickness at its edge (the opening) and thins by `k` of it, from
 * `from` to `to` × the eye's radius up from the edge (down, for the lower lid), its inner surface kept on the ball: where the
 * shell goes into the face it stands out of it less, so it reads as a lid folding out of the skin, not a pale disc pasted on
 * (the director, run 5: June's near eye in three-quarter, 19 at 50.7 and 51.0; Felix's near-shut lid, 16 31.4; June's heavy lids
 * in the front close, 01 44.7). k 0.85 to the dome's top: the upper lid's top edge goes into the brow's skin instead of
 * standing as a pale rim (at 0.5 it softened a little and Felix's shut lid kept its rim); `cell`, the lids' bake, 0.4 mm (was
 * 0.9): thinned under the cell the shell meshed with a scratch on the dome's top (01 44.7 at 0.6 mm)
 */
export const LID_TAPER = { k: 0.85, from: 0.2, to: 1.0, cell: 0.0004 };
/**
 * THE LOWER LID'S TONE (LID_TONE_D, run 6): the lower lid shell lightens toward the skin away from its edge, by `lift` of its
 * baked occlusion (its `ao`, which the skin's albedo takes, face.ts LID_AO_ALB), from `from` to `to` x the eye's radius down
 * from the edge. Raised into a smile's crescent, the lower lid showed as a darker band with a crisp lower outline under the
 * eye (LID_TONE's shade and LID_FOLD's dark base, which ride up with the lid), a bag under a laughing eye (19 50.7, 51.0); now
 * the band keeps its edge and fades into the cheek. A skin fillet over the shell's lower part (a lower LID_SKIN) and a
 * stronger taper (LID_TAPER) changed the outline far less. Look-dev: &toylidtone=lift,from,to
 */
export const LID_TONE_D = (() => {
  const d = { lift: 0.4, from: 0.15, to: 0.6 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toylidtone') : null;
  if (q) { const [lift, f, t] = q.split(',').map(Number); Object.assign(d, { lift, from: f, to: t }); }
  return d;
})();
/**
 * the lid shells' radii (× the eye's radius). The toy's (rig.ts LID) stand proud of the face. A HEAD2 head's (LID2) turn
 * inside the lids' skin (HEAD2.eye.skin 1.056) and show only through its opening: thin, untapered, their outer face 0.25 mm
 * under the skin's (`outer` 1.05), so a lowered lid lies almost flush in the opening. THE RIM (the integration check's
 * "pale goggles" round a half-shut or shut eye) is the skin's step down to the shell at the opening's edge: it was 2 to 4 mm,
 * the skin's blend onto the mound (HEAD2.eye.k 0.4) swelling the skin over the sphere there; at k 0.2 the skin at the upper
 * and lower edges is the sphere itself and the step is the 0.25 mm. (Tried: shells just OVER the skin, 1.068, to cover the
 * rim: where they stood out of the skin they read as hard-edged darker patches above and below June's eyes, and stayed
 * under Felix's.) Past the corners (|x| / radius from `side`[0] to [1]) the outer face sinks to `under`. Meshed at
 * LID2.cell (the toy's 0.4 mm shells on the larger ball were 140 000 vertices each, bent on the CPU every frame)
 */
export const LID2 = { inner: 1.016, outer: 1.05, lowerInner: 1.008, lowerOuter: 1.046, under: 1.036, side: [0.6, 0.75] as [number, number], cell: 0.0008 };
const lidShell = (id: CharId) => (HEAD2[id] ? LID2 : LID);
export function lidField(id: CharId, which: 'U' | 'D'): Tagged {
  const r = FACE[id].eye.r;
  const LS = lidShell(id), H2L = !!HEAD2[id], taperK = H2L ? 0 : LID_TAPER.k;
  const li = which === 'U' ? LS.inner : LS.lowerInner;
  const lo = which === 'U' ? LS.outer : LS.lowerOuter;
  const T = new Tagged([-0.05, -0.05, -0.05], [0.05, 0.05, 0.05], 0.004);
  const s = which === 'U' ? 1 : -1;
  T.add(
    sdf(
      (x, y, z) => {
        // (LID_TAPER: the outer radius comes in toward the inner away from the edge)
        const tp = taperK * ss(LID_TAPER.from * r, LID_TAPER.to * r, s * y);
        // (LID2.side: a HEAD2 head's shell sinks under the skin past the eye's corners)
        const lo2 = H2L ? lo - (lo - LID2.under) * ss(LID2.side[0], LID2.side[1], Math.abs(x) / (Math.hypot(x, y, z) || 1e-9)) : lo;
        const loT = lo2 - (lo2 - li) * tp;
        const rm = ((li + loT) / 2) * r;
        const ht = ((loT - li) / 2) * r;
        const shell = Math.abs(Math.hypot(x, y, z) - rm) - ht;
        const half = -s * y;
        const back = -(z + 0.45 * r);
        return smax(smax(shell, half, ht * 0.9), back, 0.003);
      },
      [
        [-r * 1.3, -r * 1.3, -r * 1.3],
        [r * 1.3, r * 1.3, r * 1.3],
      ],
    ),
    0,
    0,
    0,
  );
  return T;
}
export function lashField(id: CharId): Tagged {
  const F = FACE[id];
  const r = F.eye.r;
  const R = lidShell(id).outer * r - 0.0004;
  const tube = F.lashTh;
  const T = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.06], 0.004);
  T.add(
    sdf(
      (x, y, z) => {
        const q = Math.hypot(x, z) - R;
        const d = Math.hypot(q, y + tube * 0.4) - tube;
        // (a HEAD2 head's only between the eye's corners, where its lid shows: LID2.side)
        return smax(smax(d, -(z + 0.1 * r), 0.002), Math.abs(x) - R * (HEAD2[id] ? LID2.side[0] : 0.9), 0.001);
      },
      [
        [-R - 0.01, -0.01, -R - 0.01],
        [R + 0.01, 0.01, R + 0.01],
      ],
    ),
    0,
    0,
    0,
  );
  if (F.wing && !EYE_ORBIT.on && !HEAD2[id]) {
    const a = 0.25;
    const p0: V3 = [Math.cos(a) * R, 0.0, Math.sin(a) * R];
    const p1: V3 = [Math.cos(a) * R + LASH_WING.out, LASH_WING.up, Math.sin(a) * R - LASH_WING.back];
    T.add(cone(p0, p1, tube * 1.05, 0.0004), 0, 0.002, 0);
  }
  return T;
}
/**
 * June's lash wing (FACE.wing; eye space, m): its tip `out`, `up` and `back` from the lash's outer end. Off while EYE_ORBIT
 * is on: the socket's side raises the skin where it lay along the face, and it went under, its tip a loose speck (tried:
 * lifted and brought forward; the root stayed buried). To bring it back, seat it on the socket's surface.
 */
export const LASH_WING = { out: 0.009, up: 0.0045, back: 0.006 };
const BROW_FLAT = 0.38;
/** a HEAD2 head's brow: its thickness swells over the first `head` of its length, then tapers by `taper` from `from` to its tail;
 *  `lid`: the brows' shapes begin this far (× the eye's radius) under the fold over the eye (faceFields eyeTop) */
export const BROW2 = { head: 0.22, from: 0.3, taper: 0.78, lid: 0.12 };
/** the brow's frame on the face (browHead places it so): at browL, BROW_LIFT proud, turned to the face's normal there */
const BROW_LIFT = 0.0015;
export function browField(id: CharId): Tagged {
  const F = FACE[id].brow;
  const T = new Tagged([-0.05, -0.03, -0.03], [0.05, 0.03, 0.03], 0.004);
  const pts: V3[] = [];
  const rad: number[] = [];
  const n = 9;
  // (BROW_FIT: where the forehead is along the frame's z at a point of the line)
  const A = faceAnchors(id), base = headExact(id);
  const R = M4().makeRotationFromEuler(new THREE.Euler(A.browPitch, A.browYaw, 0, 'YXZ'));
  const P = new THREE.Vector3();
  const surfT = (x: number, y: number) => {
    let lo = -0.04, hi = 0.04;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      P.set(x, y, mid).applyMatrix4(R);
      if (base(P.x + A.browL[0], P.y + A.browL[1], P.z + A.browL[2] + BROW_LIFT) > 0) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = (u - 0.5) * F.len;
    const y = F.arch * (1 - (2 * u - 1) ** 2) + F.tilt * x;
    // (the line's z before the depth's flattening, BROW_FLAT)
    const z = BROW_FIT.on ? (surfT(x, y) + BROW_FIT.proud - BROW_FIT.sink * u * u) / BROW_FLAT : -(x * x) / (2 * 0.12);
    pts.push([x, y, z]);
    // (BROW2, a HEAD2 head's brow: full at its head, tapering to a point at its tail; the toy's is a bar)
    rad.push(HEAD2[id] ? F.th * (0.72 + 0.28 * ss(0, BROW2.head, u)) * (1 - BROW2.taper * ss(BROW2.from, 1, u)) : F.th * (1 - BROW_FIT.taper * u) * (u < 0.15 ? 0.85 + u : 1));
  }
  const flat = M4().makeScale(1, 1, BROW_FLAT);
  T.add(xform(chain(pts, rad, 0.006), flat), 0, 0, 0);
  return T;
}

/** the ears' occlusion by rays (HOLLOW_AO) within EAR_AO.near of the ear's lobe, blended into the head's by EAR_AO.fade */
const EAR_AO = { near: 0.002, fade: 0.008 };
function earHollows(g: THREE.BufferGeometry, id: CharId, f: SDF, hollow: FaceCtx['hollow']) {
  const lobes = [1, -1].map((s) => xform(ellipsoid([0, 0, 0], FACE[id].ear.r), earFrame(id, s)));
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), A = g.getAttribute('ao') as THREE.BufferAttribute;
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const k = 1 - ss(EAR_AO.near, EAR_AO.fade, Math.min(lobes[0](x, y, z), lobes[1](x, y, z)));
    if (k <= 0) continue;
    const ao = hollow(x, y, z, N.getX(v), N.getY(v), N.getZ(v), f);
    A.setX(v, A.getX(v) + (ao - A.getX(v)) * k);
  }
}

// ====================================================================== meshing
/** mesh one of the face's pieces (null: not a face piece) */
export function facePiece(id: CharId, piece: string, ctx: FaceCtx): THREE.BufferGeometry | null {
  const { meshRigid } = ctx;
  switch (piece) {
    case 'head':
      return headPieces(id, ctx).head;
    case 'face':
      return headPieces(id, ctx).face;
    case 'browL':
    case 'browR':
      return browHead(id, piece === 'browL' ? 1 : -1, ctx);
    case 'teethU':
    case 'teethD': {
      const which = piece === 'teethU' ? 'U' : 'D';
      const g = meshRigid(teethField(id, which), 0.0006, 0.0015, 0.25);
      teethShade(g, id, which);
      return g;
    }
    case 'tongue':
      return meshRigid(tongueField(id), 0.0008, 0.002, 0.3);
    case 'neck': {
      if (NECK_JOIN.stub) return meshRigid(neckField(id), 0.0026, 0.006, 0.4);
      const T = neckField(id);
      const neck = T.eval, head = headInFigure(id);
      const J = bindJoints(id), hs = DIMS[id].headScale;
      const hair = ctx.hair(id);
      // (occluded by the head and the hair over it, posed at bind, as the head's skin is by the neck: one shade at the join)
      const ao = sdf((x, y, z) => Math.min(neck(x, y, z), head(x, y, z), hair((x - J.head[0]) / hs, (y - J.head[1]) / hs, (z - J.head[2]) / hs) * hs));
      const g0 = meshRigid(T, 0.0026, NECK_JOIN.aoReach, NECK_JOIN.aoStr, ao, [T.S.min, T.S.max]);
      // what lies deep inside the head goes (the head hides it, and its top rides the head)
      const P = g0.getAttribute('position');
      const I = g0.getIndex()!.array;
      const out = new Float32Array(P.count);
      for (let v = 0; v < P.count; v++) out[v] = head(P.getX(v), P.getY(v), P.getZ(v));
      const g = subMesh(g0, (t) => Math.max(out[I[t * 3]], out[I[t * 3 + 1]], out[I[t * 3 + 2]]) > -NECK_JOIN.inside);
      // the occlusion and the head's shadow, smooth in the distance to the head (NECK_JOIN)
      const Q = g.getAttribute('position');
      const AO = g.getAttribute('ao') as THREE.BufferAttribute;
      const shade = new Float32Array(Q.count);
      for (let v = 0; v < Q.count; v++) {
        const x = Q.getX(v), y = Q.getY(v), z = Q.getZ(v);
        const d = Math.max(0, Math.min(head(x, y, z), hair((x - J.head[0]) / hs, (y - J.head[1]) / hs, (z - J.head[2]) / hs) * hs));
        const smooth = 1 - NECK_JOIN.ao * (1 - ss(0, NECK_JOIN.aoFade, d));
        AO.setX(v, AO.getX(v) + (smooth - AO.getX(v)) * ss(NECK_JOIN.aoEdge[0], NECK_JOIN.aoEdge[1], d));
        // (+ 2: the neck's mark, for its roundness in the shader, materials.ts NECK_ROUND)
        shade[v] = 2 + NECK_JOIN.shade * (1 - ss(0, NECK_JOIN.shadeFade, d));
      }
      g.setAttribute('toyShade', new THREE.BufferAttribute(shade, 1));
      // skinned: the neck bone below, the head bone above (NECK_JOIN.blend)
      const si = new Uint16Array(Q.count * 4), sw = new Float32Array(Q.count * 4);
      for (let v = 0; v < Q.count; v++) {
        const w = ss(J.head[1] + NECK_JOIN.blend[0], J.head[1] + NECK_JOIN.blend[1], Q.getY(v));
        si[v * 4] = BI.neck;
        si[v * 4 + 1] = BI.head;
        sw[v * 4] = 1 - w;
        sw[v * 4 + 1] = w;
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      return g;
    }
    case 'lidU':
    case 'lidD': {
      const T = lidField(id, piece === 'lidU' ? 'U' : 'D');
      if (!LID_FOLD.on) return meshRigid(T, 0.0009, 0.002, 0.3);
      // (a HEAD2 head's lids bake no occlusion from the face round them: lying in the skin's opening, every far tap met the
      // opening's surround and the whole lid baked near its floor, a darker lid inside a paler rim, the "goggles")
      if (HEAD2[id]) return meshRigid(T, LID2.cell, 0.001, 0.05);
      // (occluded by the face round it, the left eye's frame at rest: the lid's base on the face shades as a fold, LID_FOLD)
      const A = faceAnchors(id), F = FACE[id];
      const hf = headSculpt(id).eval, lf = T.eval;
      const c = Math.cos(F.eye.splay), sn = Math.sin(F.eye.splay);
      const ao = sdf((x, y, z) => Math.min(lf(x, y, z), hf(c * x + sn * z + A.eyeL[0], y + A.eyeL[1], -sn * x + c * z + A.eyeL[2])));
      const g = meshRigid(T, HEAD2[id] ? LID2.cell : LID_TAPER.cell, LID_FOLD.reach, LID_FOLD.str, ao, [T.S.min, T.S.max]);
      if (piece === 'lidD' && LID_TONE_D.lift) {
        const P = g.getAttribute('position'), AO = g.getAttribute('ao');
        for (let v = 0; v < P.count; v++) AO.setX(v, AO.getX(v) * (1 + LID_TONE_D.lift * ss(LID_TONE_D.from * F.eye.r, LID_TONE_D.to * F.eye.r, -P.getY(v))));
      }
      return g;
    }
    case 'lash':
      return meshRigid(lashField(id), 0.00045, 0.001, 0.1);
    default:
      return null;
  }
}

// ====================================================================== the face that moves
/**
 * THE MOUTH: the lips are sculpted volumes (LIPS) meeting in a crease, and the head's mesh is CUT along the crease
 * (mouthCut): the triangles across it go, and the edges either side are laid on one curve on the surface, so at rest the
 * lips meet exactly and any shape that moves them apart opens a real hole. Behind it the head is drawn two-sided: its
 * inside reads as the mouth's dark (materials.ts), with the teeth and the tongue (teethField, tongueField) inside.
 *
 *   cornerLift   the lip line rises this far at the corners (head units, × k = the mouth's half-width / 0.03)
 */
export const MOUTH = { cornerLift: 0.0012 };
/**
 * the lip volumes (head units × k): each a tapering tube along the line, its centre `y` over the line and `z` into the
 * face at the middle, radius `r` there (`taper` of it at the ends), reaching `reach` of the mouth's half-width, blended k
 * (tubes, not ellipsoids: a thin ellipsoid's distance runs short far off, and the baked occlusion darkened the cheeks)
 */
export const LIPS = {
  // (thinning into the corners, taper 0.25 and 0.22 at reach 1.0 and 0.92: at 0.45 and 0.4 the closed mouth read as a
  // rounded bud with no corners, the director at 9c0baeaa)
  // (the upper lip's blend 0.0055: at 0.004 its top edge was a hard ridge with a highlight along it, the critic's 'applied pill')
  upper: { y: 0.0034, z: -0.0024, r: 0.0044, taper: 0.25, reach: 1.0, k: 0.0055 },
  lower: { y: -0.0044, z: -0.0034, r: 0.005, taper: 0.22, reach: 0.92, k: 0.0045 },
  /** the crease where they meet: its half-thickness, depth (from the lips' front) and blend */
  // (depth 0: no blade; the tubes meet in their own soft valley, which meshes clean: a carved groove stitched the line)
  crease: { th: 0.0007, depth: 0, k: 0.0022 },
};
/**
 * the mouth's corners (head units × k): `mod`, the flesh just outside each corner (the modiolus: centre x × the half-width,
 * y off the line, z off the face; radii; blend), and `pit`, the small hollow where the lips meet (x × the half-width, z
 * off the face, radii, blend)
 */
/**
 * THE LIPS' PUSHES (head units × k; faceFields): pucker (OO, W) draws the lips in by `narrow` of their x and forward
 * `fwd`, the corners down `cornerDown` out of the smile line, and parts them in a small round `hole` (its height, head
 * units × k, over `holeW` × the half-width: an OO is a round hole, not the funnel's slot across the whole mouth, critic r8
 * at 01 40.97 "sure"); funnel (O, SH) the same, flared open; both over a soft
 * region `reach` tall and `wide` × the half-width wide. TUCK: F/V's lower lip, its edge `up` and `back` under the upper
 * teeth, its body rolled out `roll`
 */
// (run 3, critic r13: narrow 0.48, fwd 0.0095, hole 0.0068, holeW 0.66 and the lips rolled out at the hole, evert/evertY: at
// 0.58, 0.013, 0.005 and 0.55 an OO was a small protruding nub with a dark hole and no lip roll, a black dot in 12's blue light)
// (run 4: narrow 0.4, fwd 0.006, evert 0.001: at 0.48, 0.0095, 0.0016 an OO was a duck's pout pushed out of puffed cheeks,
// the user, 2026-10-19: "natural, not exaggerated")
// (hole 0.005, holeUp 0.5: at 0.0068 with 0.45 of it the upper lip's, a full pucker opened a dark D under a flat upper
// lip, "Don't" 16 30.8-31.1 and "sure" 01 40.87-41.07, review r8's "pucker holes")
export const PUCKER = { narrow: 0.4, fwd: 0.006, cornerDown: 0.0016, reach: 0.03, wide: 2.0, hole: 0.005, holeUp: 0.5, holeW: 0.66, sealW: 0.66, sealP: 0.7, arc: 0.5, flat: [0.8, 1.6] as [number, number], evert: 0.001, evertY: 0.0005 };
// (sealMid 0.5: under a pucker's seal the funnel's parting is taken back by that share in the middle too, sealF; with the
// sides only, a full pucker on a funnel (SH, OO: "sure" 01 40.87-41.07) opened a dark D under a flat upper lip, review r8)
export const FUNNEL = { narrow: 0.2, fwd: 0.0062, oval: 1.12, sealMid: 0.5 };
export const TUCK = { up: 0.003, back: 0.003, roll: 0.0022 };
/**
 * LIP_BOW (anim-r3, r3-lips): upperLipRaise lifts the top lip's two peaks most: its middle `dip` less (over `w` x the
 * half-width) and its ends `ends` less. Lifted evenly, an open mouth's top edge was a flat line across the teeth; the
 * reference's top lip keeps its bow as it lifts, an M over the upper teeth. `&toyoff=lipbow` the even lift
 */
export const LIP_BOW = { dip: 0.3, w: 0.22, ends: 0.45 };
/**
 * THE BROWS' SHAPES (head units × k; faceFields): `innerUp` the inner end's lift and `innerIn` its pull toward the middle
 * (browInnerUp, the grief brow up and together; the outer end drops
 * `sadDrop` of it, gone by `innerReach` along the brow), `outerUp` the outer end's (browOuterUp), `down` and `knit` the
 * brow's drop and its pull to the middle (browDown, the inner end most; both gone from `knitUp` [0] to [1] above the brow),
 * `bunch` the skin between the brows pushed forward (a round bump, radii `bunchR`) (mid 0.014: at 0.006 one brow raised or knit more than the other
 * sheared the forehead's middle in a 12 mm band all the way up, a crease up the middle, critic r10 at 06 15.63);
 * the region: from the lid's top (`lidTop` × the eye's radius over its centre) to `under` below the brow, up to
 * `over` above it, `mid` across the middle, `past` beyond the outer end; between the brows it starts `bridge` lower
 */
// (innerUp 0.0136, outerUp 0.0112: at 0.0085 and 0.007 a raise of 1 was a sixth of the brow-to-lid gap, 2-3 px in a 480 px
// close tile, and a line's brows read as one held pose, critic r10; 1 is now a quarter of the gap, CH_MAX a third)
export const BROW = { innerUp: 0.0136, innerIn: 0.0018, outerUp: 0.0112, down: 0.0075, knit: 0.0045, knitUp: [0.004, 0.022] as [number, number], bunch: 0.0016, bunchR: [0.022, 0.018] as [number, number], sadDrop: 0.3, innerReach: 0.8, lidTop: 1.0, under: 0.004, over: [0.03, 0.065] as [number, number], mid: 0.014, past: [0.004, 0.02] as [number, number], bridge: 0.022 };
/**
 * r3:face3 A FROWN IS A GENTLE FOLD (BROW_SOFT, head units × k): the knit's pull to the middle eases to nothing over `knitStop`
 * (was 0.014: the squeeze is spread over a wider band between the brows); past an eye's outer corner the brows' region
 * starts `temple` lower (from `templeAt`[0] to [1] × the eye's radius out from its centre): there the drop ended on a level
 * line 1 cm under the brow, a crease from the eye's corner to the temple. On a HEAD2 head the frown's pull to the middle is
 * × `knit` and its drop × `down`, and the brows' region begins `lid` (× the eye's radius, for BROW2.lid's 0.12) under the fold:
 * a full drop of 7.5 mm over the 12 mm between the fold and the brow squeezed that skin by nine-tenths at its middle, a carved
 * crease over each eye (June's bowed close a glower, 14~warning at 6 to 18); now by a half, and the fold hoods the eye a little more
 */
export const BROW_SOFT = { knitStop: 0.02, temple: 0.014, templeAt: [0.55, 1.15] as [number, number], knit: 0.7, down: 0.83, lid: 0.2 };
/**
 * fleshY (× k): the cheeks' and jowls' soft mass moves `up` at 1 (−1 down), centred `x` × the cheek's x out and `y` over the
 * lip line, over radii `r` (a soft bump, no edge); the face drives it from the head's lag (face.ts FLESH_LAG)
 */
export const FLESH = { up: 0.005, x: 0.95, y: 0.006, r: [0.04, 0.038] as [number, number] };
/** cheekRaise (× k): the cheek's apple up and forward, and the skin under the eye up */
export const CHEEK = { up: 0.0068, fwd: 0.0022, lid: 0.003 };
/** chinRaise (× k): the chin pad (centre `y` under the line, radius r) up and forward, the lower lip up (its edge held) and out */
export const CHIN_RAISE = { y: 0.022, r: 0.022, up: 0.003, fwd: 0.0016, lipUp: 0.0012, lipFwd: 0.0007 };
/**
 * the nasolabial fold a smile raises (lipCornerPull; head units × k): the line runs from `top` (× the nose's radii off its
 * centre: out, down) to `end` (× the mouth's half-width, y off the lip line); the cheek above it bulges forward `bulge`,
 * lifts `lift` and goes out `out`, peaking `width` off the line and gone by `reach`; the line itself dips `dip`; it fades in
 * along the line over `fadeIn` (0 the nose's end, 1 the mouth's: begun at the nose, it creased the nose's wing like a sneer)
 */
// (dip 0, width 0.009, reach 0.026, bulge 0.0026: at 0.0003, 0.006 and 0.02 the smile's fold was a line, read as a wrinkle on
// a child; now a soft cheek volume, critic r12 at the lab's 0001/0021 and June in 19's dawn two-shot)
export const NASOLABIAL = { top: [1.3, -0.5] as [number, number], end: [1.32, -0.009] as [number, number], fadeIn: [0.12, 0.4] as [number, number], bulge: 0.0026, lift: 0.0012, out: 0.0006, dip: 0, width: 0.009, reach: 0.026 };
/**
 * THE SMILE'S CHEEKS (run 7, the director on June's laugh close at 19 50.6: "the nose-to-mouth ridges ... age her and make
 * the lower face heavy"; a Pixar smile lifts the cheeks into round apples under the eyes with a soft, wide turn down to the
 * mouth's corners). Per character, over NASOLABIAL: the fold's bulge, lift and out ×`fold`, its peak `width` and fade
 * `reach` (head units × k) wider; and lipCornerPull's apple (the cheek bump under the eye) up `appleUp` and forward
 * `appleFwd` (× k, were 0.0025 and 0.0016) over radius `appleR` (× k, was 0.03)
 */
export const SMILE_CHEEK: Partial<Record<CharId, { fold: number; width: number; reach: number; appleUp: number; appleFwd: number; appleR: number }>> = {
  june: { fold: 0.15, width: 0.016, reach: 0.045, appleUp: 0.0036, appleFwd: 0.0028, appleR: 0.036 },
  // (r3: Felix's as June's, a little more fold: a man's cheek)
  felix: { fold: 0.3, width: 0.015, reach: 0.042, appleUp: 0.0032, appleFwd: 0.0024, appleR: 0.036 },  // (r3:cast: Okafor's as Felix's)
  okafor: { fold: 0.3, width: 0.015, reach: 0.042, appleUp: 0.0032, appleFwd: 0.0024, appleR: 0.036 },
  // (r3:cast: Ada's as June's)
  ada: { fold: 0.15, width: 0.016, reach: 0.045, appleUp: 0.0036, appleFwd: 0.0028, appleR: 0.036 },
};
/**
 * THE SMILE ON A HEAD2 HEAD (SMILE2; head units × k, at lipCornerPull 1). The toy's smile lifted a bump at each corner
 * (0.0066): on fuller lips only the outer third rose, a curl at each end of a straight mouth. Here the corner's own lift is
 * `corner`, and the whole lip line near it (within `reach` of the line) rises on a parabola to `curve` at the corner, goes out
 * `wide` and back onto the teeth `back`; each lip thins by `thin` (its far border toward the line, the edges kept together)
 */
export const SMILE2 = { corner: 0.0046, curve: 0.0042, wide: 0.003, back: 0.0016, thin: 0.0009, reach: 0.016 };
/** a smile's corner: how far it goes back into the face (head units × k, at lipCornerPull 1) */
export const SMILE_CORNER = { back: 0.0024 };
export const CORNER = {
  // (z -0.0095, radii 6/7/5 mm, k 0.005: at -0.0056, 7/8/5.5 mm and 0.006 the flesh stood proud of the cheek where the face
  // curves back, a round lump beside the near corner in three-quarter, critic r10 at 01 40.13-41.05 "a swelling, not a
  // cheek"; now it only softens the corner's tuck)
  mod: { x: 1.22, y: -0.0008, z: -0.0095, r: [0.006, 0.007, 0.005] as V3, k: 0.005 },
  pit: { x: 1.0, z: 0.0008, r: [0.0022, 0.0026, 0.0032] as V3, k: 0.0022 },
};
/**
 * the jaw's hinge (from the mouth: up, back; × k: low, so the chin drops more than it swings back into the collar) and
 * its full opening (rad, jawOpen = 1); at the lower lip's edge the
 * jaw's share is (1 − (x / half-width)²)^ell (the opening's outline), all of it from `full` under the line
 */
/** a lip's thinning fades in from LIP_SEAL[0] to [1] off the lip line (head units × k): the edges stay on the line */
export const LIP_SEAL = [0.0004, 0.004] as const;
// (ell 0.38: at 0.55 the opening's corners were blade-sharp, the critic r3)
// (open 0.32: at 0.24 a stressed open vowel barely moved the chin, critic r14: "years" at 19 52.07, "AI" at 01 41.47, the
// lab's A; the jaw drops about half again as far at every jawOpen)
// (JAW_BOX, anim-r3, r3-lips: ell 0.28 on the rebuilt heads. The reference's open vowels are a rounded rectangle, the
// lips parted nearly as far beside the middle as at it and turning in a soft round corner; at 0.38 an "ah" was a half
// moon under a flat top lip, a lens. `&toyoff=jawbox` 0.38)
export const JAW_BOX = { ell: 0.28 };
export const JAW = { up: 0.012, back: 0.11, open: 0.32, lipK: 0.82, get ell() { return sculptOn('jawbox') ? JAW_BOX.ell : 0.38; }, full: 0.02 };
/**
 * the cheeks thin as the jaw drops (critic r10: "the rounded o opens ... with the cheeks thinning"): the cheek beside the
 * mouth comes in `in` and down `down` at jawOpen 1 (head units × k), peaking at `x` × the half-width out and `y` off the
 * lip line, over radii `r` (× k)
 */
export const JAW_THIN = { in: 0.0032, down: 0.0015, x: 2.0, y: 0.002, r: [0.024, 0.022] as [number, number] };
/**
 * the teeth (head units × k): their front behind the lips' front, half-widths (× the mouth's), heights, thickness; `smile`
 * lifts the upper set's biting edge toward its ends (× (x / half)²) (0.0042, run 7: at 0.0022 a laugh's upper teeth read as
 * one flat bar under the smile's curved lip, the director at 19 50.6 and 09 32.0; now the row curves with the smile)
 */
/**
 * TEETH_LOW (anim-r3, r3-lips; docs/progress/anim-r3/lips.md §1): the upper teeth's biting edge `edgeU` under the lip line
 * and the lower teeth's top `edgeD` (head units × k; were -0.0012 and -0.0016). In the reference film the upper teeth's
 * lower half shows under the top lip in nearly every open mouth and the lower teeth only as tips in the widest; with the
 * edge 1.2 mm under the line an open mouth showed a sliver of white or none, and the lip-sync had to curl the top lip off
 * them (lipsync.ts TEETH_SHOW). The lower set sits lower, so a small opening shows the upper row over a dark line, not two
 * rows. `&toyoff=teethlow` the old edges (face-rig.ts sculptOn: read when the teeth are built and when their shader is)
 */
export const TEETH_LOW = { edgeU: -0.003, edgeD: -0.0024 };
export const TEETH = { back: 0.0052, hwU: 0.9, hwD: 0.78, get edgeU() { return sculptOn('teethlow') ? TEETH_LOW.edgeU : -0.0012; }, topU: 0.0075, get edgeD() { return sculptOn('teethlow') ? TEETH_LOW.edgeD : -0.0016; }, botD: -0.0085, th: 0.0036, round: 0.0026, overbite: 0.0016, smile: 0.0042, shade: 0.75, gum: 0.35 };
/** the tongue (× k): its centre below the line and behind the teeth, radii; tongueUp's tip lift (rad), tongueOut's reach */
// (back 0.019, out 0.0055, up 1.15: at 0.017 and 0.011 the tongue came through the lower lip on TH and O; at 0.75 the L sat low)
// (outUp 0.0045, out 0.0048: at 0.003 and 0.0055 TH's tongue came 1.5 mm through the chin under the lower lip, keeper's
// teeth-through at 12 13.8 "them")
export const TONGUE = { y: -0.0098, back: 0.019, r: [0.6, 0.0062, 0.016] as V3, up: 1.15, upFwd: 0.002, out: 0.0048, outUp: 0.0045 };

/**
 * THE MOUTH'S BAG: an ellipsoid on the jaw, drawn from inside only (face.ts), the far wall of the mouth: through the parted
 * lips the eyeballs' backs, the neck's top and the skull's inside showed as grey shapes in the dark. Centre `y` over and
 * `z` behind the mouth, radii `ry`, `rz` (head units × k) and `rx` × the mouth's half-width: tall enough that its top stays
 * behind the upper teeth at the jaw's widest, and 6 mm or more inside every head at rest (tools: the bag probe in the face note)
 */
// (y 0.007, ry 0.03, rx 1.08: with JAW.open 0.32 the bag's top came down past the upper teeth's ends in a laugh and the neck's
// top showed through as pale crescents, fangs, at the upper corners; it was 0.002, 0.022, 0.85)
export const MOUTH_BAG = { y: 0.007, z: -0.034, ry: 0.03, rz: 0.026, rx: 1.08 };
/** the mouth's frame for a character (head space): measured on the head under the lips */
const frameCache = new Map<CharId, { mZ: number; curve: number }>();
export function mouthFrame(id: CharId) {
  const F = FACE[id];
  const A = faceAnchors(id);
  const hw = F.mouth.hw;
  const k = hw / 0.03;
  const mY = A.mouth[1];
  let fc = frameCache.get(id);
  if (!fc) {
    const f = headUnder(id).eval;
    const z0 = frontZ(f, 0, mY), z2 = frontZ(f, 0.02 * k, mY);
    fc = { mZ: z0, curve: (0.02 * k) ** 2 / Math.max(1e-4, 2 * (z0 - z2)) };
    frameCache.set(id, fc);
  }
  const { mZ, curve } = fc;
  /** the lip line's height at x */
  // (HEAD2.lips.lift: a HEAD2 head's own corner lift)
  const lift = HEAD2[id]?.lips.lift ?? MOUTH.cornerLift;
  const line = (x: number) => mY + lift * k * (x / hw) ** 2;
  /** the face's front z along the mouth at x (a parabola through the anchor's curvature) */
  const zAt = (x: number) => mZ - (x * x) / (2 * Math.max(0.05, curve));
  const pivot: V3 = [0, mY + JAW.up * k, mZ - JAW.back * k];
  return { hw, k, mY, mZ, curve, line, zAt, pivot, lift };
}

/** a lip's tube (LIPS.upper or .lower) */
function lipTube(id: CharId, L: (typeof LIPS)['upper'], upper = false): SDF {
  const M = mouthFrame(id);
  const { hw, k } = M;
  // (HEAD2.lips.bow, the upper lip's: its line up at the bow's two peaks and down in the middle, a bead there)
  const H = upper ? HEAD2[id]?.lips : undefined;
  const n = H ? 25 : 13;
  const pts: V3[] = [];
  const rad: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * hw * L.reach;
    const t = Math.max(0, 1 - (x / (hw * L.reach)) ** 2);
    let y = M.line(x) + L.y * k * (0.45 + 0.55 * t), r = L.r * k * (L.taper + (1 - L.taper) * Math.sqrt(t));
    if (H) {
      const u = Math.abs(x) / hw, B = H.bow;
      const mid = Math.exp(-((u / (B.w * 0.7)) ** 2));
      y += (B.amp * Math.exp(-(((u - B.x) / B.w) ** 2)) - B.dip * mid) * k;
      r += H.tubercle * k * mid;
    }
    pts.push([x, y, M.zAt(x) + L.z * k]);
    rad.push(r);
  }
  return chain(pts, rad, 0.006 * k);
}
/** the lips: the head's sculpt gains them (headSculpt) */
function addLips(T: Tagged, id: CharId) {
  const M = mouthFrame(id);
  const { hw, k, mY, mZ } = M;
  const U = lipsOf(id).upper, D = lipsOf(id).lower, C = LIPS.crease;
  T.add(lipTube(id, U, true), BI.head, U.k * k, 0);
  T.add(lipTube(id, D), BI.head, D.k * k, 0);
  // (HEAD2.lips.philtrum: the soft groove from under the nose to the bow's dip)
  const H2 = HEAD2[id];
  if (H2) {
    const P = H2.lips.philtrum, A = faceAnchors(id), R = FACE[id].nose.r;
    const f = T.eval;
    const y0 = A.nose[1] - R[1] * 1.25, y1 = mY + (U.y + U.r * 0.9) * k;
    const z0 = frontZ(f, 0, y0, mZ + 0.04, mZ - 0.03), z1 = frontZ(f, 0, y1, mZ + 0.04, mZ - 0.03);
    const r = P.hw * k;
    T.sub(cone([0, y0, z0 + r - P.depth * k], [0, y1, z1 + r * 1.15 - P.depth * k], r * 0.8, r * 1.15), P.k * k);
  }
  // the corners (CORNER): the flesh round each (the modiolus), so the mouth has corners (the shade in them is materials.ts
  // MOUTH_CORNER_*: a carved pit, at this mesh's 2 mm cell, read as a bead in a close-up)
  for (const s of [1, -1]) {
    const C = CORNER;
    const xm = hw * C.mod.x;
    T.add(ellipsoid([s * xm, M.line(hw) + C.mod.y * k, M.zAt(xm) + C.mod.z * k], [C.mod.r[0] * k, C.mod.r[1] * k, C.mod.r[2] * k]), BI.head, C.mod.k * k, 0);
  }
  if (C.depth <= 0) return;
  // the crease: a thin curved blade along the line, into the lips' front
  T.sub(
    sdf(
      (x, y, z) => {
        const dy = Math.abs(y - M.line(x)) - C.th * k;
        const front = M.zAt(x) + 0.004 * k;
        const dz = Math.max(front - C.depth * k - z, z - front - 0.01);
        const dx = Math.abs(x) - hw * 1.02;
        return Math.max(dy, dz, dx);
      },
      [
        [-hw * 1.2, mY - 0.01, mZ - 0.03],
        [hw * 1.2, mY + 0.012, mZ + 0.02],
      ],
    ),
    C.k * k,
  );
}

// ---------------------------------------------------------------- the face's shapes (fields of the rest position)
/** a compact bump: 1 at the centre, 0 from r on, flat at both ends */
const bump = (d: number, r: number) => (d >= r ? 0 : (1 - (d / r) ** 2) ** 2);
type Field = (x: number, y: number, z: number, side: number) => V3;

/**
 * every morph's displacement (head space) at a rest point on the skin, `side` +1 above the lip line, −1 below (the cut's
 * two edges sit at the same place and move apart). The R shapes are the L ones mirrored. Units are head units × k.
 */
export function faceFields(id: CharId): Record<Morph, Field> {
  const F = FACE[id];
  const A = faceAnchors(id);
  const M = mouthFrame(id);
  const { hw, k, mZ } = M;
  const eyeZ = A.eyeL[2];
  // masks
  const front = (z: number, z0: number, w = 0.012) => ss(z0 - w * k, z0, z);
  const up = (x: number, y: number, side: number) => {
    // above the line: a step inside the cut, a soft ramp beyond its ends (where the mesh is whole)
    const u = y - M.line(x);
    const soft = ss(-0.004 * k, 0.004 * k, u);
    return side > 0 ? 1 + (soft - 1) * ss(hw * 0.9, hw, Math.abs(x)) : soft * ss(hw * 0.9, hw, Math.abs(x));
  };
  const lat = (x: number, a = 0.85, b = 1.3) => 1 - ss(hw * a, hw * b, Math.abs(x));
  /** the upper and lower lips (the red and just round it), full at the line */
  const lipU = (x: number, y: number, z: number, side: number, reach = 0.011) => up(x, y, side) * (1 - ss(0.002 * k, reach * k, y - M.line(x))) * lat(x) * front(z, mZ - 0.012 * k);
  const lipD = (x: number, y: number, z: number, side: number, reach = 0.013) => (1 - up(x, y, side)) * (1 - ss(0.003 * k, reach * k, M.line(x) - y)) * lat(x) * front(z, mZ - 0.012 * k);
  /**
   * 0 at the lip line, 1 from LIP_SEAL off it: a lip's thinning (press, roll-in, stretch) moves its far border toward the
   * line and leaves its edge on it, so the two edges stay together and never pass each other (pixar-keeper's lip-cross)
   */
  const seal = (x: number, y: number) => ss(LIP_SEAL[0] * k, LIP_SEAL[1] * k, Math.abs(y - M.line(x)));
  /** the lips' edges at the cut (they curl in as they part) */
  const edge = (x: number, y: number, z: number) => (1 - ss(0, 0.0035 * k, Math.abs(y - M.line(x)))) * (1 - ss(hw * 0.75, hw, Math.abs(x))) * front(z, mZ - 0.008 * k);
  /** the mouth region (both lips and round them) */
  /** a soft region round the mouth for the lips' push (pucker, funnel): its height fades smoothly over `reach`, its width over `wide` × the half-width */
  const soft = (x: number, y: number, z: number, reach: number, wide: number) => {
    // (a round falloff with no shoulder: a product of two steps left a ridge round the muzzle under the key)
    const d = Math.hypot(x / (hw * wide), Math.max(0, Math.abs(y - M.line(x)) - 0.002 * k) / (reach * k));
    return (d >= 1 ? 0 : (1 - d * d) ** 2) * front(z, mZ - 0.016 * k);
  };
  const region = (x: number, y: number, z: number, r = 0.02, a = 0.9, b = 1.6) => (1 - ss(0.006 * k, r * k, Math.abs(y - M.line(x)))) * lat(x, a, b) * front(z, mZ - 0.016 * k);
  /** the character's left share of a shape centred on the mouth */
  const leftOf = (x: number) => ss(-0.35 * hw, 0.35 * hw, x);
  // the jaw: everything below the line in front of the ears, less the throat; at the lips' edge its share runs round an
  // ellipse (JAW.ell), so the corners pinch and the opening is a mouth, not a box; full from JAW.full under the line
  const jawMask = (x: number, y: number, z: number, side: number) => {
    const u = y - M.line(x);
    const ax = Math.abs(x);
    const ell = ax < hw ? Math.pow(1 - (ax / hw) ** 2, JAW.ell) : 0;
    const low = side < 0 ? ell + (1 - ell) * ss(0, JAW.full * k, -u) : 0;
    const fwd = ss(-0.04, 0.03, z);
    const throat = Math.max(ss(0.0, 0.025, y), ss(0.04, 0.07, z));
    return low * fwd * throat;
  };
  const rotX = (x: number, y: number, z: number, a: number): V3 => {
    const P = M.pivot;
    const dy = y - P[1], dz = z - P[2];
    const c = Math.cos(a), s = Math.sin(a);
    return [0, P[1] + dy * c - dz * s - y, P[2] + dy * s + dz * c - z];
  };
  // (the lower lip's cut edge is all lip, out to the corner: lipD's lat() let the skin's share (not shut by mouthClose)
  // drop the edge near the corners, and a closed M/B/P stood open in a hairline crack there that showed the teeth, a
  // bright jagged line along the seam, 01 at 40.30; the split only matters under mouthClose, the jaw's total is the same)
  const lowLip = (x: number, y: number, z: number, side: number) =>
    Math.max(lipD(x, y, z, side, 0.017), side < 0 ? (1 - ss(0, 0.003 * k, M.line(x) - y)) * (1 - ss(hw * 0.98, hw * 1.12, Math.abs(x))) * front(z, mZ - 0.012 * k) : 0);
  const jawAt = (x: number, y: number, z: number, side: number, w: number, lip: boolean): V3 => {
    const m = jawMask(x, y, z, side);
    const l = lowLip(x, y, z, side);
    const share = lip ? m * l : m * (1 - l);
    // (the lips' share turns JAW.lipK of the chin's: the chin drops further and the face lengthens, while the corners don't
    // stretch into a web that folds in, pale crescents inside the corners of a wide-open mouth)
    const r = rotX(x, y, z, JAW.open * w * (lip ? JAW.lipK : 1));
    const out: V3 = [r[0] * share, r[1] * share, r[2] * share];
    if (!lip) {
      // (JAW_THIN: the cheeks beside the mouth come in as the jaw drops)
      const th = bump(Math.hypot((Math.abs(x) - JAW_THIN.x * hw) / (JAW_THIN.r[0] * k), (y - M.line(x) - JAW_THIN.y * k) / (JAW_THIN.r[1] * k)), 1) * front(z, mZ - 0.05 * k, 0.03);
      out[0] -= Math.sign(x) * JAW_THIN.in * k * w * th;
      out[1] -= JAW_THIN.down * k * w * th;
    }
    if (lip) {
      // the edges curl in and the top lip lifts a little off the teeth as the lips part
      const e = edge(x, y, z) * w;
      if (side > 0) {
        out[1] += 0.0009 * k * e;
        out[2] -= 0.0032 * k * e;
      } else {
        out[1] -= 0.0004 * k * e;
        out[2] -= 0.003 * k * e;
      }
    }
    return out;
  };
  // fit d(w) = A w + B w² through w = 0.5 and 1 (the jaw's arc)
  const fitA = (lip: boolean): Field => (x, y, z, s) => {
    const h = jawAt(x, y, z, s, 0.5, lip), f = jawAt(x, y, z, s, 1, lip);
    return [4 * h[0] - f[0], 4 * h[1] - f[1], 4 * h[2] - f[2]];
  };
  const fitB = (lip: boolean): Field => (x, y, z, s) => {
    const h = jawAt(x, y, z, s, 0.5, lip), f = jawAt(x, y, z, s, 1, lip);
    return [2 * f[0] - 4 * h[0], 2 * f[1] - 4 * h[1], 2 * f[2] - 4 * h[2]];
  };
  const scale = (v: V3, m: number): V3 => [v[0] * m, v[1] * m, v[2] * m];
  /**
   * the lips drawn in by `n` of their x come forward onto the mouth's arc there (PUCKER.arc; zAt's parabola): drawn in at
   * their own depth, the two halves met in a ridge down the middle, a beak, and the hole between them a diamond
   */
  /**
   * the share of the lips' drawing-in (pucker, funnel): even across the mouth out to PUCKER.flat[0] × the half-width, then
   * easing off by flat[1]. (Round in x as soft() is, the middle drew in most: a round hole came out pointed at its top and
   * bottom, a diamond, critic r8's OO)
   */
  const narrowM = (x: number, y: number, z: number, reach: number, wide: number) => soft(0, y, z, reach, wide) * (1 - ss(PUCKER.flat[0] * hw, PUCKER.flat[1] * hw, Math.abs(x)));
  const arcFwd = (x: number, n: number) => {
    const xc = Math.min(Math.abs(x), hw);
    return ((PUCKER.arc * xc * xc * (1 - (1 - n) ** 2)) / (2 * Math.max(0.05, M.curve))) * (1 - ss(hw, PUCKER.flat[1] * hw, Math.abs(x)));
  };
  /** the funnel's parting (y): the lips apart on an ellipse across the mouth */
  const funnelPart = (x: number, y: number, z: number, s: number) =>
    (0.0036 * lipU(x, y, z, s, 0.012) - 0.0046 * lipD(x, y, z, s, 0.014)) * k * Math.sqrt(Math.max(0, 1 - (x / (FUNNEL.oval * hw)) ** 2));
  const sealOf = (lip: V3, skin: V3, x: number, y: number): V3 => {
    // (only inside the mouth: held across the cheeks too, the skin at the line stayed while the chin's dropped under it, a
    // crease from cheek to cheek, 12 at 11.96)
    const near = (1 - ss(0.002 * k, 0.008 * k, Math.abs(y - M.line(x)))) * (1 - ss(0.9 * hw, 1.2 * hw, Math.abs(x)));
    const w = -sealSide(x);
    return [(lip[0] + skin[0] * near) * w, (lip[1] + skin[1] * near) * w, (lip[2] + skin[2] * near) * w];
  };
  // (what stays open: (1 − u²)^PUCKER.sealP across the hole, u = x / its half-width; an ellipse's (0.5) steep sides drew the
  // hole's sides ragged on the mesh, an eased step (smoothstep) cut it into a trapezoid)
  const sealSide = (x: number) => 1 - Math.max(0, 1 - (x / (PUCKER.sealW * hw)) ** 2) ** PUCKER.sealP;
  // the corner (left) and the landmarks
  const cx = hw, cy = M.line(hw), cz = M.zAt(hw);
  const corner = (x: number, y: number, z: number, r: number) => bump(Math.hypot(x - cx, y - cy, (z - cz) * 0.7), r * k);
  const cheek: V3 = [F.cheek.c[0], F.cheek.c[1] + 0.006, F.cheek.c[2] + F.cheek.r[2] * 0.7];
  // the nasolabial line (the left one): from beside the nose's wing to just outside the mouth's corner. Returns the cheek's
  // bulge above it (0..1, peaking NASOLABIAL.width off the line) and the dip along it (0..1)
  const n0: [number, number] = [A.nose[0] + F.nose.r[0] * NASOLABIAL.top[0], A.nose[1] + F.nose.r[1] * NASOLABIAL.top[1]];
  const n1: [number, number] = [hw * NASOLABIAL.end[0], M.line(hw) + NASOLABIAL.end[1] * k];
  const ndx = n1[0] - n0[0], ndy = n1[1] - n0[1], nlen = Math.hypot(ndx, ndy);
  const nasolabial = (x: number, y: number, z: number): [number, number] => {
    const px = x - n0[0], py = y - n0[1];
    const t = (px * ndx + py * ndy) / (nlen * nlen);
    // (the cheek's side: up and out of the line)
    const sd = (px * -ndy + py * ndx) / nlen;
    const along = ss(NASOLABIAL.fadeIn[0], NASOLABIAL.fadeIn[1], t) * (1 - ss(0.95, 1.25, t));
    const fz = front(z, mZ - 0.03 * k);
    const SC = SMILE_CHEEK[id];
    const W = (SC?.width ?? NASOLABIAL.width) * k, R = (SC?.reach ?? NASOLABIAL.reach) * k;
    const bulge = sd > 0 ? ss(0, W, sd) * (1 - ss(W, R, sd)) : 0;
    const dip = 1 - ss(0, W * 0.6, Math.abs(sd));
    return [bulge * along * fz, dip * along * fz];
  };
  const nose: V3 = [0.013 * k, A.nose[1] - 0.004, A.nose[2] - 0.012];
  const eye: V3 = [A.eyeL[0], A.eyeL[1] - F.eye.r * 1.12, 0];
  const bx = F.brow.x, by = A.browL[1], bl = F.brow.len;
  // THE BROWS (BROW): u runs along a brow, 0 at its inner end, 1 at its outer; the forehead over it and the skin down to
  // the lid's top ride with it (browV), out to just past its outer end, half each side at the middle (browSide)
  const xin = bx - bl * 0.5;
  const ub = (x: number) => Math.max(0, Math.min(1, (x - xin) / bl));
  // (a HEAD2 head's lids end at the fold over the eye's opening, HEAD2.eye.up, well under the ball's top: from the ball's top
  // (BROW.lidTop 1) the larger eye's region began over the brow, its ramp ran backwards and the brows' shapes took the whole
  // face under them outside the middle, a tear down each side of the nose)
  const H2 = HEAD2[id];
  // (BROW2.lid under the fold's edge, so the fold itself comes down a little with the brow, hooding the eye, and the skin
  // between them isn't squeezed into a crease: from 0.04 over the edge, a brow's full drop took the 1 cm between to 3 mm)
  const eyeTop0 = A.eyeL[1] + F.eye.r * (H2 ? Math.sin(H2.eye.up) * H2.eye.skin - BROW_SOFT.lid : BROW.lidTop);
  const eyeTop = Math.min(eyeTop0, A.browL[1] - (BROW.under + 0.006) * k);
  // (between the brows the region reaches BROW.bridge further down the nose's bridge: from the eyes' tops, a brow's drop
  // squeezed the skin there into a dark crease across the bridge, critic r6 at 16 31.42-32.09)
  const bridgeLow = (x: number) => BROW.bridge * k * (1 - ss(xin * 0.5, xin * 1.1, Math.abs(x)));
  // (BROW_SOFT.temple: lower again past the eye's outer corner)
  const templeLow = (x: number) => (H2 ? BROW_SOFT.temple : 0) * k * ss(A.eyeL[0] + F.eye.r * BROW_SOFT.templeAt[0], A.eyeL[0] + F.eye.r * BROW_SOFT.templeAt[1], Math.abs(x));
  const browV = (x: number, y: number) => ss(eyeTop - bridgeLow(x) - templeLow(x), by - BROW.under * k, y) * (1 - ss(by + BROW.over[0] * k, by + BROW.over[1] * k, y));
  const browSide = (x: number) => ss(-BROW.mid * k, BROW.mid * k, x) * (1 - ss(xin + bl + BROW.past[0] * k, xin + bl + BROW.past[1] * k, x));
  const browM = (x: number, y: number, z: number) => browV(x, y) * browSide(x) * front(z, eyeZ - 0.01, 0.02);
  /**
   * "up" along the forehead at a point (unit, head space): straight up less its part along the cranium's normal there, so a
   * raise slides the skin up the brow's curve instead of lifting it off it (straight up, the upper forehead stood out of the
   * skull by about half the lift, into the fringe)
   */
  const Cr = F.cranium;
  const upAlong = (x: number, y: number, z: number): V3 => {
    const nx = (x - Cr.c[0]) / Cr.r[0] ** 2, ny = (y - Cr.c[1]) / Cr.r[1] ** 2, nz = (z - Cr.c[2]) / Cr.r[2] ** 2;
    const nl = Math.hypot(nx, ny, nz) || 1;
    const d = ny / nl;
    const tx = -d * nx / nl, ty = 1 - d * ny / nl, tz = -d * nz / nl;
    const tl = Math.hypot(tx, ty, tz) || 1;
    return [tx / tl, ty / tl, tz / tl];
  };
  const L: Partial<Record<Morph, Field>> = {
    jawA: fitA(false),
    jawB: fitB(false),
    lipJawA: fitA(true),
    lipJawB: fitB(true),
    jawFwd: (x, y, z, s) => scale([0, 0, 0.005 * k], jawMask(x, y, z, s)),
    jawSide: (x, y, z, s) => scale([0.006 * k, 0, 0], jawMask(x, y, z, s)),
    lipPress: (x, y, z, s) => {
      const u = lipU(x, y, z, s), d = lipD(x, y, z, s);
      return [x * 0.04 * (u + d), (-0.0012 * u + 0.0012 * d) * k * seal(x, y), -0.0016 * k * (u + d)];
    },
    lipPucker: (x, y, z, s) => {
      // (a soft, wide region: a tight one ran a pale ridge across the upper lip, the critic's 'philtrum seam'; the
      // corners drawn in and down out of the smile line)
      const m = soft(x, y, z, PUCKER.reach, PUCKER.wide);
      const t = Math.max(0, 1 - (x / (1.8 * hw)) ** 2);
      const c = corner(x, y, z, 0.02) * front(z, mZ - 0.03 * k);
      const n = PUCKER.narrow * narrowM(x, y, z, PUCKER.reach, PUCKER.wide);
      return [-x * n, -(y - M.line(x)) * 0.2 * m - PUCKER.cornerDown * k * c, PUCKER.fwd * k * m * t + arcFwd(x, n) * soft(0, y, z, PUCKER.reach * 0.5, 1)];
    },
    // the pucker's seal (face-rig.ts SEAL): the lips' share of the jaw taken back outside a middle hole PUCKER.sealW × the
    // half-width across (on an ellipse, so what stays open is round)
    // (and the skin's share right at the line: near the corners the lower lip's edge rides partly on the chin's share, and
    // a thin slit stayed open from the hole to each corner)
    sealA: (x, y, z, s) => sealOf(fitA(true)(x, y, z, s), fitA(false)(x, y, z, s), x, y),
    sealB: (x, y, z, s) => sealOf(fitB(true)(x, y, z, s), fitB(false)(x, y, z, s), x, y),
    sealF: (x, y, z, s) => [0, -funnelPart(x, y, z, s) * (sealSide(x) + FUNNEL.sealMid * (1 - sealSide(x))), 0],
    // (the hole on an ellipse PUCKER.holeW × the half-width across: on a parabola both lips came to a point, a diamond)
    sealH: (x, y, z, s) => {
      const tc = Math.sqrt(Math.max(0, 1 - (x / (PUCKER.holeW * hw)) ** 2));
      // (and the hole's rims roll out, forward and apart, PUCKER.evert/evertY: the lips' wet inner faces show round it)
      const e = edge(x, y, z) * tc;
      return [0, PUCKER.hole * k * tc * (PUCKER.holeUp * lipU(x, y, z, s, 0.012) - (1 - PUCKER.holeUp) * lipD(x, y, z, s, 0.014)) + PUCKER.evertY * k * e * (s > 0 ? 1 : -1), PUCKER.evert * k * e];
    },
    lipFunnel: (x, y, z, s) => {
      const m = soft(x, y, z, PUCKER.reach * 0.9, PUCKER.wide * 0.85);
      const t = Math.max(0, 1 - (x / (1.2 * hw)) ** 2);
      const e = edge(x, y, z);
      // (the lips part on an ellipse across the mouth, FUNNEL.oval: on a parabola the lower lip came to a point at the
      // middle, a pentagon of an O with angular corners, the director at 2255fefd)
      const n = FUNNEL.narrow * narrowM(x, y, z, PUCKER.reach * 0.9, PUCKER.wide * 0.85);
      return [-x * n, funnelPart(x, y, z, s), (FUNNEL.fwd * m * (0.4 + 0.6 * t) + 0.0016 * e * t) * k + arcFwd(x, n) * soft(0, y, z, PUCKER.reach * 0.5, 1)];
    },
    lipRollInU: (x, y, z, s) => {
      const u = lipU(x, y, z, s, 0.009) * Math.max(0, 1 - (x / (1.15 * hw)) ** 2);
      return [0, -0.0022 * k * u * seal(x, y), -0.0042 * k * u];
    },
    lipRollInD: (x, y, z, s) => {
      const d = lipD(x, y, z, s, 0.011) * Math.max(0, 1 - (x / (1.15 * hw)) ** 2);
      return [0, 0.0022 * k * d * seal(x, y), -0.0042 * k * d];
    },
    lipTuckD: (x, y, z, s) => {
      // (F/V: the lower lip's edge back under the upper teeth, barely up, its body rolled out a little; up 3.4 mm it
      // covered the raised upper lip and F read as a closed slit)
      const d = lipD(x, y, z, s, 0.013) * Math.max(0, 1 - (x / (1.1 * hw)) ** 2);
      const e = edge(x, y, z);
      return [0, (TUCK.up * e + TUCK.roll * 0.4 * (d - e)) * k, (-TUCK.back * e + TUCK.roll * Math.max(0, d - e)) * k];
    },
    upperLipRaiseL: (x, y, z, s) => {
      // (LIP_BOW, r3-lips: the lifted top lip keeps its bow, the two peaks up most, the middle and the ends less)
      const bow = sculptOn('lipbow') ? (1 - LIP_BOW.dip * Math.exp(-((x / (LIP_BOW.w * hw)) ** 2))) * (1 - LIP_BOW.ends * Math.min(1, Math.abs(x) / hw) ** 2) : 1;
      const u = lipU(x, y, z, s, 0.017) * leftOf(x) * bow;
      return [0, 0.0055 * k * u, 0.001 * k * u];
    },
    lowerLipDepressL: (x, y, z, s) => {
      const d = lipD(x, y, z, s, 0.016) * leftOf(x);
      return [0, -0.006 * k * d, 0.0008 * k * d];
    },
    mouthSide: (x, y, z, s) => scale([0.006 * k, 0, 0], region(x, y, z, 0.022, 1.0, 1.9)),
    lipCornerPullL: (x, y, z, s) => {
      const c = corner(x, y, z, 0.026) * front(z, mZ - 0.03 * k);
      // (SMILE_CHEEK: per character, a rounder apple and a softer fold)
      const SC = SMILE_CHEEK[id];
      const ch = bump(Math.hypot(x - cheek[0], (y - cheek[1]) * 1.2), (SC?.appleR ?? 0.03) * k) * front(z, cheek[2] - 0.02);
      const [nb, nl] = nasolabial(x, y, z);
      const N = NASOLABIAL, fo = SC?.fold ?? 1;
      // (the corner back SMILE_CORNER.back: at 0.0034 its pit's lower rim drew a second crease under the corner, critic r12)
      let dx = 0.0034 * c, dy = 0.0066 * c, dz = -SMILE_CORNER.back * c;
      // (SMILE2, a HEAD2 head's smile: the whole lip line curves up toward the corner, wider and back on the teeth, the lips thinner)
      if (HEAD2[id]) {
        const par = leftOf(x) * Math.min(1.2, Math.abs(x) / hw) ** 2 * region(x, y, z, SMILE2.reach, 1.0, 1.5);
        const thin = (lipD(x, y, z, s) - lipU(x, y, z, s)) * leftOf(x) * seal(x, y);
        dx = 0.0034 * c + SMILE2.wide * par;
        dy = SMILE2.corner * c + SMILE2.curve * par + SMILE2.thin * thin;
        dz = -SMILE_CORNER.back * c - SMILE2.back * par;
      }
      return [(dx + 0.0008 * ch + N.out * fo * nb) * k, (dy + (SC?.appleUp ?? 0.0025) * ch + N.lift * fo * nb) * k, (dz + (SC?.appleFwd ?? 0.0016) * ch + N.bulge * fo * nb - N.dip * nl) * k];
    },
    lipCornerDepressL: (x, y, z, s) => {
      const c = corner(x, y, z, 0.024) * front(z, mZ - 0.03 * k);
      const b = bump(Math.hypot(x - hw * 1.05, y - (cy - 0.012 * k)), 0.012 * k) * front(z, mZ - 0.03 * k);
      return [0.0008 * k * c, -0.008 * k * c, (-0.001 * c + 0.0012 * b) * k];
    },
    lipStretchL: (x, y, z, s) => {
      const c = corner(x, y, z, 0.026) * front(z, mZ - 0.03 * k);
      const thin = (lipD(x, y, z, s) - lipU(x, y, z, s)) * leftOf(x);
      return [0.0058 * k * c, (-0.0008 * c + 0.0009 * thin * seal(x, y)) * k, -0.0036 * k * c];
    },
    dimpleL: (x, y, z, s) => {
      const c = corner(x, y, z, 0.012) * front(z, mZ - 0.03 * k);
      return [-0.0005 * k * c, 0.0005 * k * c, -0.0028 * k * c];
    },
    cheekRaiseL: (x, y, z, s) => {
      const ch = bump(Math.hypot(x - cheek[0], (y - cheek[1]) * 1.1), 0.036 * k) * front(z, cheek[2] - 0.025);
      const lid = bump(Math.hypot(x - eye[0], (y - eye[1]) * 1.6), 0.02 * k) * front(z, eyeZ);
      return [0.0012 * k * ch, (CHEEK.up * ch + CHEEK.lid * lid) * k, (CHEEK.fwd * ch + 0.0008 * lid) * k];
    },
    // (FLESH: the cheeks' and jowls' soft mass up, the corners half; both sides at once)
    fleshY: (x, y, z, s) => {
      const ax = Math.abs(x);
      const m = bump(Math.hypot((ax - cheek[0] * FLESH.x) / (FLESH.r[0] * k), (y - (M.mY + FLESH.y * k)) / (FLESH.r[1] * k)), 1) * front(z, cheek[2] - 0.035, 0.02);
      return [0, FLESH.up * k * m, 0];
    },
    cheekPuff: (x, y, z, s) => {
      const ax = Math.abs(x);
      const m = bump(Math.hypot(ax - cheek[0] * 1.05, (y - (M.mY + 0.012 * k)) * 1.1), 0.036 * k) * front(z, cheek[2] - 0.03);
      return [Math.sign(x) * 0.0052 * k * m, 0, 0.0024 * k * m];
    },
    noseWrinkleL: (x, y, z, s) => {
      const m = bump(Math.hypot(x - nose[0], y - nose[1]), 0.016 * k) * front(z, nose[2] - 0.006);
      const u = lipU(x, y, z, s, 0.016) * leftOf(x);
      return [0.0004 * k * m, (0.0034 * m + 0.0014 * u) * k, 0.0004 * k * m];
    },
    squintL: (x, y, z, s) => {
      const m = bump(Math.hypot(x - eye[0], (y - eye[1]) * 1.5), 0.018 * k) * front(z, eyeZ);
      return [0, 0.0026 * k * m, 0.0006 * k * m];
    },
    browInnerUpL: (x, y, z, s) => {
      // (the inner end lifts, the outer end drops a little: the grief brow's bend)
      const u = ub(x), m = browM(x, y, z);
      const w = 1 - ss(0, BROW.innerReach, u) - BROW.sadDrop * ss(0.55, 1, u);
      const a = upAlong(x, y, z), h = BROW.innerUp * k * w * m;
      return [-BROW.innerIn * k * w * m + a[0] * h, a[1] * h, 0.0012 * k * Math.max(0, w) * m + a[2] * h];
    },
    browOuterUpL: (x, y, z, s) => {
      const u = ub(x), m = browM(x, y, z);
      const w = ss(0.15, 1, u);
      const a = upAlong(x, y, z), h = BROW.outerUp * k * w * m;
      return [0.0004 * k * w * m + a[0] * h, a[1] * h, a[2] * h];
    },
    browDownL: (x, y, z, s) => {
      // (down and in, the inner end most; the skin between the brows bunches forward)
      const u = ub(x), m = browM(x, y, z);
      const wi = 1 - ss(0, 1, u);
      const w = 0.5 + 0.5 * wi;
      // (the knit's pull to the middle and the bunch only near the brows, gone by BROW.knitUp above them: pulled in all the way
      // up the forehead, its middle bunched into a ridge from the brows to the hairline, critic r10 at 06 15.63-17.13)
      const kh = 1 - ss(by + BROW.knitUp[0] * k, by + BROW.knitUp[1] * k, y);
      // (the bunch a round bump between the brows, BROW.bunchR: the x and y steps' product was a pale box with corners)
      const g = bump(Math.hypot(x / (BROW.bunchR[0] * k), (y - by) / (BROW.bunchR[1] * k)), 1) * m;
      // (the pull to the middle stops at the middle: crossing it, the two sides folded over into a hairline up the forehead)
      return [-BROW.knit * (H2 ? BROW_SOFT.knit : 1) * k * wi * m * kh * ss(0, (H2 ? BROW_SOFT.knitStop : 0.014) * k, x), -BROW.down * (H2 ? BROW_SOFT.down : 1) * k * w * m, (0.0018 * w * m + BROW.bunch * g) * k];
    },
    chinRaise: (x, y, z, s) => {
      // the chin pushes up and bunches, the lower lip pouts up and out (its edge held on the line: LIP_SEAL)
      const c = bump(Math.hypot(x * 0.8, y - (M.mY - CHIN_RAISE.y * k)), CHIN_RAISE.r * k) * front(z, mZ - 0.03 * k);
      const d = lipD(x, y, z, s, 0.014) * (1 - ss(0.5 * hw, 1.1 * hw, Math.abs(x)));
      return [0, (CHIN_RAISE.up * c + CHIN_RAISE.lipUp * d * seal(x, y)) * k, (CHIN_RAISE.fwd * c + CHIN_RAISE.lipFwd * d) * k];
    },
  };
  // the R shapes: the L ones mirrored
  const out = {} as Record<Morph, Field>;
  for (const m of MORPHS) {
    const f = L[m];
    if (f) out[m] = f;
    else if (m.endsWith('R') && L[(m.slice(0, -1) + 'L') as Morph]) {
      const g = L[(m.slice(0, -1) + 'L') as Morph]!;
      out[m] = (x, y, z, s) => {
        const v = g(-x, y, z, s);
        return [-v[0], v[1], v[2]];
      };
    }
  }
  // the mouth-centred L shapes take only their side (leftOf) and mirror; the symmetric ones are whole
  return out;
}

// ---------------------------------------------------------------- the cut, the morphs, the split
/** the whole head mesh processed once per character per worker: cut, attributes, morphs; then split into the rigid back and the face */
const headCache = new Map<CharId, { head: THREE.BufferGeometry; face: THREE.BufferGeometry }>();
/** behind this z (head units) no morph moves the skin (faceFields' masks: the jaw's ends at -0.04), so headPieces doesn't ask */
const MOVES_BACK = -0.045;
/** how far (rings of triangles) the face piece reaches past the last vertex any shape moves, so the seam with the back never moves */
const FACE_MARGIN = 2;

function vertexNormals(P: Float32Array, I: ArrayLike<number>, n: number) {
  const N = new Float32Array(n * 3);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) {
      N[o] += nx;
      N[o + 1] += ny;
      N[o + 2] += nz;
    }
  }
  for (let v = 0; v < n; v++) {
    const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1;
    N[v * 3] /= l;
    N[v * 3 + 1] /= l;
    N[v * 3 + 2] /= l;
  }
  return N;
}

/** a sub-mesh of the triangles kept, its vertices compacted, every attribute carried */
function subMesh(g: THREE.BufferGeometry, keep: (t: number) => boolean) {
  const I = g.getIndex()!.array;
  const remap = new Int32Array(g.getAttribute('position').count).fill(-1);
  const tris: number[] = [];
  let n = 0;
  for (let t = 0; t < I.length / 3; t++) {
    if (!keep(t)) continue;
    for (let j = 0; j < 3; j++) {
      const v = I[t * 3 + j];
      if (remap[v] < 0) remap[v] = n++;
      tris.push(remap[v]);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    const src = a.array as Float32Array;
    const arr = new Float32Array(n * a.itemSize);
    for (let v = 0; v < remap.length; v++) if (remap[v] >= 0) for (let c = 0; c < a.itemSize; c++) arr[remap[v] * a.itemSize + c] = src[v * a.itemSize + c];
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  out.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(tris) : new Uint16Array(tris), 1));
  return out;
}

/** cut the mouth open along the lip line (see MOUTH); returns each vertex's side (+1 above, −1 below) */
function mouthCut(g: THREE.BufferGeometry, id: CharId, f: (x: number, y: number, z: number) => number) {
  const M = mouthFrame(id);
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const Nn = g.getAttribute('normal') as THREE.BufferAttribute;
  const I = g.getIndex()!.array;
  const n = P.count;
  const side = new Float32Array(n);
  for (let v = 0; v < n; v++) side[v] = P.getY(v) > M.line(P.getX(v)) ? 1 : -1;
  const zone = (x: number, y: number, z: number) => Math.abs(x) < M.hw && z > M.mZ - 0.02 * M.k && Math.abs(y - M.line(x)) < 0.006 * M.k;
  const gone = new Uint8Array(I.length / 3);
  const edgeV = new Uint8Array(n);
  for (let t = 0; t < I.length / 3; t++) {
    const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2];
    if (side[a] === side[b] && side[b] === side[c]) continue;
    const cx = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, cy = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, cz = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
    if (!zone(cx, cy, cz)) continue;
    gone[t] = 1;
    edgeV[a] = edgeV[b] = edgeV[c] = 1;
  }
  // the edges onto the line on the surface (both lips' edges on one curve: shut at rest), out to the cut's ends too: the
  // corners' last vertices left off the line, the cut ended in a small open triangle, a dark speck at each corner (book-01
  // 22.0 s, Felix); the kept triangles across the line past the ends join the lips there
  const e = 0.0004;
  for (let v = 0; v < n; v++) {
    if (!edgeV[v]) continue;
    const x = P.getX(v);
    const y = M.line(x);
    const z = frontZ(f, x, y, M.mZ + 0.03, M.mZ - 0.05);
    P.setXYZ(v, x, y, z);
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    Nn.setXYZ(v, gx / l, gy / l, gz / l);
  }
  // (each vertex keeps the side it had before its edge was laid on the line: inside the cut every kept triangle is one lip's)
  g.setAttribute('side', new THREE.BufferAttribute(side, 1));
  const out = subMesh(g, (t) => !gone[t]);
  relaxCut(out, id, f);
  return out;
}

/**
 * smooth the skin round the cut (CUT_RELAX.rings rings off the edges, CUT_RELAX.passes passes), each vertex laid back on
 * the surface and its normal taken from the field there: laid on the line, the edges' neighbours sat crooked and the
 * closed lips' line read stitched
 */
const CUT_RELAX = { rings: 3, passes: 4, amt: 0.5 };
function relaxCut(g: THREE.BufferGeometry, id: CharId, f: (x: number, y: number, z: number) => number) {
  const M = mouthFrame(id);
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const I = g.getIndex()!.array;
  const n = P.count;
  // the edges: vertices on an edge used once (boundary of the cut)
  const edgeCount = new Map<number, number>();
  const key = (a: number, b: number) => (a < b ? a * n + b : b * n + a);
  for (let t = 0; t < I.length; t += 3)
    for (let j = 0; j < 3; j++) {
      const kk = key(I[t + j], I[t + ((j + 1) % 3)]);
      edgeCount.set(kk, (edgeCount.get(kk) ?? 0) + 1);
    }
  const onEdge = new Uint8Array(n);
  for (const [kk, c] of edgeCount)
    if (c === 1) {
      const a = Math.floor(kk / n), b = kk % n;
      const near = (v: number) => Math.abs(P.getY(v) - M.line(P.getX(v))) < 0.004 * M.k && Math.abs(P.getX(v)) < M.hw * 1.1;
      if (near(a) && near(b)) onEdge[a] = onEdge[b] = 1;
    }
  // neighbours
  const nb: number[][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < I.length; t += 3)
    for (let j = 0; j < 3; j++) {
      const a = I[t + j], b = I[t + ((j + 1) % 3)];
      nb[a].push(b);
      nb[b].push(a);
    }
  // the rings round the edges
  const ring = new Int8Array(n).fill(-1);
  let front: number[] = [];
  for (let v = 0; v < n; v++) if (onEdge[v]) { ring[v] = 0; front.push(v); }
  for (let r = 1; r <= CUT_RELAX.rings; r++) {
    const next: number[] = [];
    for (const v of front) for (const w of nb[v]) if (ring[w] < 0) { ring[w] = r; next.push(w); }
    front = next;
  }
  const e = 0.0003;
  for (let pass = 0; pass < CUT_RELAX.passes; pass++) {
    const nx = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      if (ring[v] < 1) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const w of nb[v]) { sx += P.getX(w); sy += P.getY(w); sz += P.getZ(w); }
      const c = nb[v].length || 1;
      nx[v * 3] = P.getX(v) + (sx / c - P.getX(v)) * CUT_RELAX.amt;
      nx[v * 3 + 1] = P.getY(v) + (sy / c - P.getY(v)) * CUT_RELAX.amt;
      nx[v * 3 + 2] = P.getZ(v) + (sz / c - P.getZ(v)) * CUT_RELAX.amt;
    }
    for (let v = 0; v < n; v++) {
      if (ring[v] < 1) continue;
      let x = nx[v * 3], y = nx[v * 3 + 1], z = nx[v * 3 + 2];
      // back onto the surface (two Newton steps along the field's gradient)
      for (let it = 0; it < 2; it++) {
        const d = f(x, y, z);
        const gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e), gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e), gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
        const gl = gx * gx + gy * gy + gz * gz || 1;
        x -= (d * gx) / gl;
        y -= (d * gy) / gl;
        z -= (d * gz) / gl;
      }
      P.setXYZ(v, x, y, z);
    }
  }
  for (let v = 0; v < n; v++) {
    if (ring[v] < 0) continue;
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    N.setXYZ(v, gx / l, gy / l, gz / l);
  }
}

/** the lips' paint (0..1) and the QA's lip code (+1 the upper lip, −1 the lower, 0 elsewhere) */
function lipAttrs(g: THREE.BufferGeometry, id: CharId) {
  const M = mouthFrame(id);
  const { hw, k, mY, mZ } = M;
  const eu = lipTube(id, lipsOf(id).upper, true);
  const ed = lipTube(id, lipsOf(id).lower);
  const P = g.getAttribute('position');
  const S = g.getAttribute('side');
  const n = P.count;
  const paint = new Float32Array(n), code = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const du = eu(x, y, z), dd = ed(x, y, z);
    const pu = 1 - ss(0.0004 * k, 0.0022 * k, du), pd = 1 - ss(0.0004 * k, 0.0022 * k, dd);
    paint[v] = Math.max(pu, pd);
    const s = S ? S.getX(v) : y > M.line(x) ? 1 : -1;
    code[v] = paint[v] > 0.5 ? (s > 0 ? 1 : -1) : 0;
  }
  g.setAttribute('lipc', new THREE.BufferAttribute(paint, 1));
  g.setAttribute('lip', new THREE.BufferAttribute(code, 1));
}

/**
 * bake the morph targets onto a geometry (head space) as attributes mp_<morph> and mn_<morph> (position and normal deltas).
 * The jaw's four targets (jawA/B, lipJawA/B: the chin and the lower lip on one arc) take their normal deltas from the
 * WHOLE jaw's motion, shared out by each vertex's lip share: baked apart, each moved half the jaw and left the other at
 * rest, a fold whose normals summed to nonsense, and the skin under the lower lip turned to a grey mirror on every open mouth
 */
/**
 * r3:face3 THE SKIN OVER AN EYEBALL SLIDES ON IT (EYE_SLIDE, HEAD2 heads). The lid shells are rigid, 0.25 mm under the skin of
 * the mound over each eye (LID2.outer against HEAD2.eye.skin); the brows' and the cheeks' shapes moved that skin straight
 * down or up, so on the mound's curve it sank under the shell and the shell came through: a pale strip from the eye's outer
 * corner to the temple (the "spectacle arm": 01 at 41, 46 and 60, 07 at 18 to 38) and a pale edge over a lowered lid. Now a
 * shape never brings a vertex within `band` of the mound nearer the eye's centre than it rests: the fold slides down or up
 * over the ball with the brow, as a lid's skin does. Not the jaw's shapes (they don't reach the eyes). `on` false: as before
 */
// (band 0.004, eased over its outer 3 mm: the skin just outside it still dipped, a thin level line from each eye's top across the
// bridge and out to the temple under a lowered brow; 12 mm, eased from `full`)
export const EYE_SLIDE = { on: true, band: 0.012, full: 0.0015 };
function bakeMorphs(g: THREE.BufferGeometry, id: CharId) {
  const fields = faceFields(id);
  const P = g.getAttribute('position');
  const S = g.getAttribute('side');
  const I = g.getIndex()!.array;
  const n = P.count;
  const rest = new Float32Array(P.array as Float32Array);
  const restN = vertexNormals(rest, I, n);
  const D: Record<string, Float32Array> = {};
  // (r3:face3 EYE_SLIDE: the eye's centre and the skin's radius over it; the vertices within `band` of that skin)
  const H2 = HEAD2[id], EA2 = faceAnchors(id), RS = H2 ? FACE[id].eye.r * H2.eye.skin : 0;
  const slides = H2 && EYE_SLIDE.on;
  for (const m of MORPHS) {
    const f = fields[m];
    const d = new Float32Array(n * 3);
    const guard = slides && !m.startsWith('jaw') && !m.startsWith('lipJaw');
    if (f)
      for (let v = 0; v < n; v++) {
        const o = f(rest[v * 3], rest[v * 3 + 1], rest[v * 3 + 2], S ? S.getX(v) : 1);
        let ox = o[0], oy = o[1], oz = o[2];
        if (guard && (ox !== 0 || oy !== 0 || oz !== 0)) {
          const px = rest[v * 3], py = rest[v * 3 + 1], pz = rest[v * 3 + 2];
          const cx = px < 0 ? -EA2.eyeL[0] : EA2.eyeL[0];
          const rx = px - cx, ry = py - EA2.eyeL[1], rz = pz - EA2.eyeL[2];
          const r0 = Math.hypot(rx, ry, rz);
          if (r0 < RS + EYE_SLIDE.band) {
            const qx = rx + ox, qy = ry + oy, qz = rz + oz;
            const r1 = Math.hypot(qx, qy, qz) || 1e-9;
            if (r1 < r0) {
              // (moved, the vertex keeps its distance from the eye's centre: full on the mound, easing off over the band)
              const w = 1 - ss(RS + EYE_SLIDE.full, RS + EYE_SLIDE.band, r0);
              const k = 1 + w * (r0 / r1 - 1);
              ox = qx * k - rx;
              oy = qy * k - ry;
              oz = qz * k - rz;
            }
          }
        }
        d[v * 3] = ox;
        d[v * 3 + 1] = oy;
        d[v * 3 + 2] = oz;
      }
    D[m] = d;
  }
  /** the normals' change under a displacement */
  const dN = (disp: (i: number) => number) => {
    const def = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) def[i] = rest[i] + disp(i);
    const defN = vertexNormals(def, I, n);
    for (let i = 0; i < n * 3; i++) defN[i] -= restN[i];
    return defN;
  };
  const DN: Record<string, Float32Array> = {};
  for (const m of MORPHS) if (!m.startsWith('jaw') && !m.startsWith('lipJaw')) DN[m] = dN((i) => D[m][i]);
  for (const m of ['jawFwd', 'jawSide']) DN[m] = dN((i) => D[m][i]);
  // the whole jaw at w = 0.5 and 1 (A w + B w², chin and lip together), its normals fitted the same way
  const jA = D.jawA, jB = D.jawB, lA = D.lipJawA, lB = D.lipJawB;
  const Nh = dN((i) => 0.5 * (jA[i] + lA[i]) + 0.25 * (jB[i] + lB[i]));
  const Nf = dN((i) => jA[i] + lA[i] + jB[i] + lB[i]);
  const nA = new Float32Array(n * 3), nB = new Float32Array(n * 3), nlA = new Float32Array(n * 3), nlB = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const o = v * 3;
    const jm = Math.hypot(jA[o] + jB[o], jA[o + 1] + jB[o + 1], jA[o + 2] + jB[o + 2]);
    const lm = Math.hypot(lA[o] + lB[o], lA[o + 1] + lB[o + 1], lA[o + 2] + lB[o + 2]);
    const l = jm + lm > 1e-9 ? lm / (jm + lm) : 0;
    for (let c = 0; c < 3; c++) {
      const a = 4 * Nh[o + c] - Nf[o + c], b = 2 * Nf[o + c] - 4 * Nh[o + c];
      nA[o + c] = a * (1 - l);
      nB[o + c] = b * (1 - l);
      nlA[o + c] = a * l;
      nlB[o + c] = b * l;
    }
  }
  DN.jawA = nA;
  DN.jawB = nB;
  DN.lipJawA = nlA;
  DN.lipJawB = nlB;
  for (const m of MORPHS) {
    g.setAttribute(`mp_${m}`, new THREE.BufferAttribute(D[m], 3));
    g.setAttribute(`mn_${m}`, new THREE.BufferAttribute(DN[m], 3));
  }
}

/**
 * THE NECK IN THE HEAD'S OCCLUSION (run 7, the director: "no crease or jowl line along the jaw or lower cheek at any
 * angle"). With the neck piece among the head's occluders (`on`), the bake's taps under the jaw's sides began and stopped
 * hitting the neck's column a few cm below, and the occlusion stepped in arcs round it: dark lines from under the ear round
 * toward the chin, the "jowl line" of June's laugh close (19 50.6) and Felix at 01 30.7, neutral faces too (seen in
 * `&toydbg=3`'s occlusion channel; with only its part outside the head as the occluder the arcs stayed; more blend between
 * the head's forms, a filler under the jaw and a curvature-continuous union didn't touch them). Off, the jaw's underside is
 * shaded by JAW_UNDER and the head's own occlusion, and the neck's own bake still darkens it at the crease (NECK_JOIN)
 */
export const NECK_AO = { on: false };
/** a HEAD2 head's mesh cell (head units; the toy's is 1.9 mm): what the bake costs is in the face note (tools/toyface/bakecost.mts) */
export const HEAD2_CELL = 0.0015;
/** the head, cut and split: 'head' (the back, rigid) and 'face' (everything any shape moves, with its morphs) */
function headPieces(id: CharId, ctx: FaceCtx) {
  const hit = headCache.get(id);
  if (hit) return hit;
  const T = headSculpt(id);
  const hf = ctx.hair(id);
  const hfield = T.eval;
  // (and by the neck going into it, NECK_JOIN, when NECK_AO.on: the jaw's underside darkened round the crease as the neck's top does)
  const J = bindJoints(id), hs = DIMS[id].headScale;
  const nf = NECK_JOIN.stub ? null : neckField(id).eval;
  const EA = faceAnchors(id), er = FACE[id].eye.r * LID_FOLD.r;
  const eyes = (x: number, y: number, z: number) => (LID_FOLD.on ? Math.hypot(Math.abs(x) - EA.eyeL[0], y - EA.eyeL[1], z - EA.eyeL[2]) - er : 1);
  const aoF = sdf((x, y, z) => Math.min(hfield(x, y, z), hf(x, y, z), eyes(x, y, z), nf && NECK_AO.on ? nf(x * hs + J.head[0], y * hs + J.head[1], z * hs + J.head[2]) / hs : 1));
  // (HEAD2_CELL: a HEAD2 head's finer mesh, for its lids' edges, nostrils and lips)
  const g0 = ctx.meshRigid(T, HEAD2[id] ? HEAD2_CELL : 0.0019, 0.004, 0.55, aoF, [T.S.min, T.S.max]);
  earHollows(g0, id, aoF, ctx.hollow);
  const g = mouthCut(g0, id, hfield);
  lipAttrs(g, id);
  eyeSeamNormals(g, id);
  // which vertices any shape moves (each field at full weight, both sides)
  const fields = faceFields(id);
  const P = g.getAttribute('position');
  const S = g.getAttribute('side');
  const n = P.count;
  const moves = new Uint8Array(n);
  for (let v = 0; v < n; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v), s = S.getX(v);
    // (MOVES_BACK: no shape reaches behind this z, the jaw's mask ends at -0.04: the back of the skull isn't asked 44 times)
    if (z < MOVES_BACK) continue;
    for (const m of MORPHS) {
      const f = fields[m];
      if (!f) continue;
      const d = f(x, y, z, s);
      if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > 1e-7) {
        moves[v] = 1;
        break;
      }
    }
  }
  // grow the face by FACE_MARGIN rings
  const I = g.getIndex()!.array;
  const inFace = new Uint8Array(I.length / 3);
  let mark = moves;
  for (let r = 0; r <= FACE_MARGIN; r++) {
    const next = new Uint8Array(mark);
    for (let t = 0; t < I.length / 3; t++) {
      if (mark[I[t * 3]] || mark[I[t * 3 + 1]] || mark[I[t * 3 + 2]]) {
        inFace[t] = 1;
        next[I[t * 3]] = next[I[t * 3 + 1]] = next[I[t * 3 + 2]] = 1;
      }
    }
    mark = next;
  }
  const face = subMesh(g, (t) => !!inFace[t]);
  const head = subMesh(g, (t) => !inFace[t]);
  bakeMorphs(face, id);
  head.deleteAttribute('side');
  for (const gg of [head, face]) jawUnderShade(gg, id);
  const out = { head, face };
  headCache.set(id, out);
  return out;
}

/**
 * THE JAW'S UNDERSIDE IN ITS OWN SHADE (JAW_UNDER): the planes under the chin and jaw, facing down, take the direct light
 * × 1 − shade (the attribute toyShade, materials.ts; the neck's is NECK_JOIN's). Lit from below by the room's blue lights
 * (the moon, the window, the laptop's panel), they read as a pewter-blue band between the face and the neck (critics r3-r6:
 * "bruised", "a pewter collar"). shade at full where the normal's y is under ny[1], none over ny[0]; only below the mouth
 * (from `below` under its line).
 */
export const JAW_UNDER = { shade: 0.5, ny: [-0.15, -0.85] as [number, number], below: [0.004, 0.02] as [number, number] };
function jawUnderShade(g: THREE.BufferGeometry, id: CharId) {
  const P = g.getAttribute('position'), N = g.getAttribute('normal');
  const my = faceAnchors(id).mouth[1];
  const sh = new Float32Array(P.count);
  for (let v = 0; v < P.count; v++) sh[v] = JAW_UNDER.shade * ss(JAW_UNDER.ny[0], JAW_UNDER.ny[1], N.getY(v)) * ss(-JAW_UNDER.below[0], -JAW_UNDER.below[1], P.getY(v) - my);
  g.setAttribute('toyShade', new THREE.BufferAttribute(sh, 1));
}

/** a brow in head space (side +1 the character's left), with the face's morphs so it rides the forehead */
function browHead(id: CharId, s: 1 | -1, ctx: FaceCtx) {
  const A = faceAnchors(id);
  const g = ctx.meshRigid(browField(id), 0.0007, 0.002, 0.2);
  // the brow's frame on the face (face.ts placed it so before: browL, a hair proud, turned to the face's normal there)
  const m = M4()
    .makeTranslation(A.browL[0] * s, A.browL[1], A.browL[2] + BROW_LIFT)
    .multiply(M4().makeRotationFromEuler(new THREE.Euler(A.browPitch, A.browYaw * s, 0, 'YXZ')))
    .multiply(M4().makeScale(s, 1, 1));
  g.applyMatrix4(m);
  if (s < 0) {
    // mirrored: turn the triangles back round
    const I = g.getIndex()!.array as Uint32Array;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t + 1];
      I[t + 1] = I[t + 2];
      I[t + 2] = a;
    }
  }
  g.setAttribute('side', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(1), 1));
  bakeMorphs(g, id);
  g.deleteAttribute('side');
  return g;
}

/** the teeth (upper rigid on the head, lower on the jaw), head space */
export function teethField(id: CharId, which: 'U' | 'D'): Tagged {
  const M = mouthFrame(id);
  const { hw, k } = M;
  const Tc = TEETH;
  const T = new Tagged([-hw * 1.2, M.mY - 0.02 * k, M.mZ - 0.05 * k], [hw * 1.2, M.mY + 0.02 * k, M.mZ + 0.01], 0.002);
  const half = (which === 'U' ? Tc.hwU : Tc.hwD) * hw;
  const y0 = M.mY + (which === 'U' ? Tc.edgeU : Tc.botD) * k;
  const y1 = M.mY + (which === 'U' ? Tc.topU : Tc.edgeD) * k;
  const zf = (x: number) => M.zAt(x * 1.15) - Tc.back * k - (which === 'D' ? Tc.overbite * k : 0);
  T.add(
    sdf(
      (x, y, z) => {
        // the arc's front face, the band's height, its thickness and its rounded ends
        const fz = zf(x);
        const dzf = (z - fz) / Math.sqrt(1 + ((x * 1.15 * 1.15) / Math.max(0.05, M.curve)) ** 2);
        const slab = Math.abs(dzf + Tc.th * k * 0.5) - Tc.th * k * 0.5;
        // (the biting edge follows a smile: higher toward the corners, upper and lower)
        // (the upper set's edge follows a smile; the lower's stays level: lifted at the ends, only one side showed, a lone tooth)
        const lift = which === 'U' ? Tc.smile * k * (x / half) ** 2 : 0;
        const yy = y - lift;
        const band = Math.abs(yy - (y0 + y1) / 2) - (y1 - y0) / 2;
        const ends = Math.abs(x) - half;
        const r = Tc.round * k;
        const q = [Math.max(slab + r, 0), Math.max(band + r, 0), Math.max(ends + r, 0)];
        return Math.hypot(q[0], q[1], q[2]) + Math.min(Math.max(slab + r, band + r, ends + r), 0) - r;
      },
      [
        [-half - 0.003, y0 - 0.003, M.mZ - 0.05 * k],
        [half + 0.003, y1 + 0.003, M.mZ + 0.005],
      ],
    ),
    0,
    0,
    0,
  );
  return T;
}
/** the teeth's occlusion: darker toward the corners (deep in the cheeks) and the gums (TEETH.shade, .gum) */
function teethShade(g: THREE.BufferGeometry, id: CharId, which: 'U' | 'D') {
  const M = mouthFrame(id);
  const half = (which === 'U' ? TEETH.hwU : TEETH.hwD) * M.hw;
  const P = g.getAttribute('position'), A = g.getAttribute('ao') as THREE.BufferAttribute;
  const yEdge = M.mY + (which === 'U' ? TEETH.edgeU : TEETH.edgeD) * M.k, yGum = M.mY + (which === 'U' ? TEETH.topU : TEETH.botD) * M.k;
  for (let v = 0; v < P.count; v++) {
    const side = ss(0.25, 1.0, Math.abs(P.getX(v)) / half);
    const gum = ss(0.3, 1.0, (P.getY(v) - yEdge) / (yGum - yEdge));
    A.setX(v, A.getX(v) * (1 - TEETH.shade * side) * (1 - TEETH.gum * gum));
  }
}
/** the tongue (on the jaw), head space */
export function tongueField(id: CharId): Tagged {
  const M = mouthFrame(id);
  const { hw, k } = M;
  const c: V3 = [0, M.mY + TONGUE.y * k, M.zAt(0) - TEETH.back * k - TONGUE.back * k];
  const T = new Tagged([-hw, M.mY - 0.03 * k, M.mZ - 0.06 * k], [hw, M.mY + 0.01 * k, M.mZ + 0.01], 0.002);
  T.add(ellipsoid(c, [hw * TONGUE.r[0], TONGUE.r[1] * k, TONGUE.r[2] * k]), 0, 0, 0);
  // the tip a little rounder and higher
  T.add(ellipsoid([0, c[1] + 0.0012 * k, c[2] + TONGUE.r[2] * k * 0.7], [hw * TONGUE.r[0] * 0.7, TONGUE.r[1] * k * 0.85, 0.006 * k]), 0, 0.004 * k, 0);
  return T;
}
/** the tongue's pivot (its root, head space) */
export function tonguePivot(id: CharId): V3 {
  const M = mouthFrame(id);
  return [0, M.mY + TONGUE.y * M.k, M.zAt(0) - TEETH.back * M.k - TONGUE.back * M.k - TONGUE.r[2] * M.k * 0.6];
}
