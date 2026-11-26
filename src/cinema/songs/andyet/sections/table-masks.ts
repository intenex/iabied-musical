import * as THREE from 'three';
import {
  type MaskSculpt,
  type MaskLook,
  type MaskEye,
  type TubeSpec,
  Stroke,
  Marks2,
  march,
  paintRow,
  ell as ell3,
  sph,
  cap,
  segT,
  rbox,
  torusZ,
  smin as smin3,
  smax as smax3,
  ss as ss3,
  sat as sat3,
  len2,
  len3,
  vn3,
  fbm3,
  hash1,
  frame,
  local,
  ellF,
  P_INLAY,
  P_GILT,
  P_EYE,
  P_MOUTH,
  P_SEC,
  P_FLOW1,
  P_FLOW2,
  P_FMIX,
  P_JAW,
  P_AUX,
} from '../../../heroes/ay-masks.ts';
import type { V3 } from '../../../heroes/pieces-sculpt.ts';

/**
 * THE GOD MASKS of the gods' table (heroes/godtable.ts), No. 02 "And Yet": six
 * colossal sculpted heads, one per god, and the porcelain human mask that hangs
 * beside each in ch3 and the outro. One commissioned set of carved temple masks:
 * camphor wood, black lacquer ground, each god's colour lacquer, gold leaf on the
 * high points, worn and sooted (the material is maskMaterial3D in heroes/ay-masks.ts).
 *
 * Each head is a signed distance field sculpted here, meshed once at setup by
 * heroes/ay-masks.ts buildMaskGeometry (surface nets + paint + key-lamp shadow +
 * thin tubes for whiskers, pili and flagella).
 *
 * Local frame: x right, y up, z out of the face toward the table; metres; the
 * face centre at the origin (it always hangs at GT.maskY; `top` only sets how far
 * above it the chains meet). A head may be turned in its mask (`yaw`, `turned()`).
 *
 *   tiger     a Bengal tiger's head: true profile, painted stripes, layered cheek ruff, whiskers
 *   redwood   a coast redwood's trunk with a green-man face, knot eyes in growth rings, a frond crown
 *   scorpion  a scorpion in its threat display, turned three-quarters: plated body, tail arched over
 *   whale     a sperm whale (as its piece and the brain brag), turned three-quarters: one eye peers
 *   bacteria  a glassy bacillus: no face drawn, two glowing inclusions for eyes, pili, a flagella bundle
 *   smallpox  the brick-shaped virion, knotted surface tubules, a carved crack of a grin, ember eyes
 *   human     a porcelain (gesso) volto shell: Greek nose, blank lidded eyes
 *
 * Per head (`Mask3D`): sculpt() (sdf, bounds, cell, paint(), tubes), eye (shader and HUD),
 * jaw (hinge for the laugh), mouth, top / chainX (chains), look (MaskLook: colours, line work,
 * gloss, wear, gold leaf, gouge marks, key lamp), wave (tube sway), yaw.
 * Look-dev: labs/masks-lab.ts, ?maskdev=…, ?maskclay=1 (clay) / 2 (convexity).
 */

export interface Mask3D {
  id: string;
  /** build the sculpt (called once per page; heavy) */
  sculpt(): MaskSculpt;
  eye: MaskEye;
  /** the jaw hinge (y, z in the local frame) and the most it opens (radians at laugh 1); a head
   *  turned in its mask (the whale) turns the hinge line by `yaw` about y through (x, hinge, z) */
  jaw: { hinge: number; z: number; max?: number; x?: number; yaw?: number };
  /** mouth line height and the lips' front (the inner glow deepens behind it) */
  mouth: { y: number; z: number; glow?: number };
  top: number;
  chainX: number;
  look: MaskLook;
  /** flagella / whisker sway amplitude (m) */
  wave?: number;
  /** the head turned in its mask (radians about y; + turns its nose toward screen-right): the sculpt
   *  is built in the head's own frame and turned by `turned()`; eyes and jaw follow */
  yaw?: number;
}

/**
 * A sculpt turned by `yaw` about y inside its mask (a creature shown three-quarters, so
 * its profile reads from the front). The bounds become the turned box's bounds.
 */
function turned(S: MaskSculpt, yaw: number): MaskSculpt {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xs = [S.min[0], S.max[0]];
  const zs = [S.min[2], S.max[2]];
  let x0 = 1e9;
  let x1 = -1e9;
  let z0 = 1e9;
  let z1 = -1e9;
  for (const x of xs)
    for (const z of zs) {
      const mx = c * x + s * z;
      const mz = -s * x + c * z;
      x0 = Math.min(x0, mx);
      x1 = Math.max(x1, mx);
      z0 = Math.min(z0, mz);
      z1 = Math.max(z1, mz);
    }
  return {
    ...S,
    min: [x0, S.min[1], z0],
    max: [x1, S.max[1], z1],
    sdf: (x, y, z) => S.sdf(c * x - s * z, y, s * x + c * z),
    paint: (x, y, z, nx, ny, nz, o) => S.paint(c * x - s * z, y, s * x + c * z, c * nx - s * nz, ny, s * nx + c * nz, o),
    tubes: S.tubes?.map((t) => ({ ...t, pts: t.pts.map((p) => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]] as V3) })),
  };
}

/** project 2D control points [a, b, r] onto a surface, marching along -axis from far out */
function onto(sdf: (x: number, y: number, z: number) => number, axis: 'x' | 'y' | 'z', pts: number[][], lift = 0): number[][] {
  const out: number[][] = [];
  for (const [a, b, r] of pts) {
    let hit: V3 | null = null;
    if (axis === 'z') hit = march(sdf, a, b, 1.6, 0, 0, -1);
    else if (axis === 'x') hit = march(sdf, 1.6, b, a, -1, 0, 0);
    else hit = march(sdf, a, 1.9, b, 0, -1, 0);
    if (!hit) continue;
    // lift the stroke's spine a little out of the surface (along the march axis)
    if (axis === 'z') hit[2] += lift;
    else if (axis === 'x') hit[0] += lift;
    else hit[1] += lift;
    out.push([hit[0], hit[1], hit[2], r]);
  }
  return out;
}
/** min signed distance over strokes */
const strokesD = (S: Stroke[], x: number, y: number, z: number) => {
  let d = 1e9;
  for (const s of S) d = Math.min(d, s.d(x, y, z));
  return d;
};
/** a 0..1 band weight from a signed distance (1 inside, soft edge w) */
const inside = (d: number, w = 0.01) => 1 - ss3(-w * 0.5, w * 0.5, d);
/** mirror tube specs to the left side */
const mirrorTubes = (T: TubeSpec[]) => T.concat(T.map((t) => ({ ...t, pts: t.pts.map((p) => [-p[0], p[1], p[2]] as V3), wave: t.wave !== undefined ? t.wave + 0.37 : undefined })));
/** planar engraving slices that wrap the form (the house look) */
const slice = (x: number, y: number, z: number) => y * 0.94 + x * 0.22 + z * 0.3;

// ---------------------------------------------------------------- 3D tiger
// A Bengal tiger's head, carved true to the animal (front and profile):
//   profile  the skull rises behind a flat brow; a long, broad, straight bridge
//            runs down to the big nose leather; the whisker pads bulge below it
//            and hang over a small receding chin.
//   front    small round ears set wide on the skull; almond eyes under a stern
//            brow; white cheek ruffs flaring out to the sides in layered locks.
// The coat is painted (orange ground, black stripes drawn like a tiger's own
// face, white pads, brow spots, cheeks and ruff) and the stripes are cut a
// little into the surface. The lower jaw hinges for the laugh and bares the fangs.
const TIGER_EYE: MaskEye = { x: 0.232, y: 0.115, z: 0.43, r: 0.058, yaw: 0.34, tilt: -0.2, aspect: 0.62, pupil: 0 };
/** the profile and front landmarks (metres; face centre at the origin, z out of the face) */
const TG = {
  /** the nose leather: centre and half-width at its top */
  nose: [0, -0.075, 0.735] as V3,
  noseW: 0.115,
  /** whisker pads (right): centre and radii */
  pad: [0.118, -0.255, 0.615] as V3,
  padR: [0.142, 0.112, 0.118] as V3,
  /** the closed mouth line under the pads */
  mouthY: -0.385,
  /** the chin */
  chin: [0, -0.475, 0.52] as V3,
};
/**
 * The cheek ruff (right side): flattened locks [centre, (yaw, pitch, roll), (length, width, thickness)],
 * back row first. Each lock is a long ellipsoid lying in the ruff's plane, pointing out and down.
 */
const TIGER_LOCKS: [V3, V3, V3][] = [
  [[0.66, 0.08, -0.22], [0.12, 0.1, -0.12], [0.3, 0.11, 0.07]],
  [[0.78, -0.08, -0.22], [0.16, 0.08, -0.32], [0.34, 0.12, 0.075]],
  [[0.8, -0.27, -0.2], [0.18, 0.06, -0.62], [0.35, 0.125, 0.075]],
  [[0.72, -0.46, -0.16], [0.16, 0.04, -0.92], [0.32, 0.12, 0.07]],
  [[0.56, -0.6, -0.1], [0.12, 0.02, -1.22], [0.28, 0.11, 0.065]],
  [[0.36, -0.68, -0.04], [0.08, 0.0, -1.42], [0.22, 0.095, 0.06]],
  // front row: shorter, over the roots of the back row
  [[0.6, -0.02, -0.08], [0.2, 0.12, -0.22], [0.24, 0.09, 0.06]],
  [[0.64, -0.2, -0.06], [0.22, 0.1, -0.48], [0.25, 0.095, 0.06]],
  [[0.6, -0.38, -0.02], [0.2, 0.08, -0.78], [0.24, 0.095, 0.06]],
  [[0.47, -0.52, 0.03], [0.16, 0.06, -1.08], [0.21, 0.09, 0.055]],
  // the fringe behind the jaw and under the ear, sweeping back (the profile)
  [[0.5, 0.12, -0.34], [0.9, 0.1, -0.3], [0.26, 0.1, 0.07]],
  [[0.52, -0.12, -0.38], [0.95, 0.06, -0.6], [0.28, 0.11, 0.07]],
  [[0.46, -0.36, -0.34], [1.0, 0.0, -0.9], [0.27, 0.1, 0.07]],
];
/** the markings, front view (|x|, y, half-width), drawn on the right half and mirrored */
const TIGER_MARKS_FRONT = [
  // the broken centre line of the forehead
  [[0.0, 0.5, 0.0072], [0.0, 0.45, 0.0288], [0.0, 0.39, 0.0072]],
  [[0.0, 0.35, 0.0054], [0.0, 0.31, 0.0198], [0.0, 0.27, 0.0054]],
  // forehead bars, stacked, dipping toward the centre
  [[0.05, 0.3, 0.0054], [0.11, 0.325, 0.0252], [0.18, 0.34, 0.0252], [0.24, 0.33, 0.0054]],
  [[0.05, 0.4, 0.0072], [0.11, 0.425, 0.0288], [0.2, 0.435, 0.027], [0.28, 0.41, 0.0054]],
  [[0.06, 0.5, 0.0072], [0.13, 0.52, 0.0252], [0.22, 0.525, 0.0216], [0.29, 0.5, 0.0054]],
  // temples
  [[0.33, 0.27, 0.0072], [0.38, 0.33, 0.027], [0.43, 0.4, 0.0054]],
  [[0.36, 0.43, 0.0054], [0.4, 0.48, 0.0216], [0.44, 0.52, 0.0054]],
  // the eye's black rim runs back toward the temple
  [[0.28, 0.12, 0.0126], [0.36, 0.15, 0.0198], [0.45, 0.2, 0.0054]],
  // cheek stripes sweeping in from the ruff (often doubled)
  [[0.98, -0.02, 0.0072], [0.78, -0.03, 0.0504], [0.58, -0.05, 0.036], [0.44, -0.07, 0.0072]],
  [[1.05, -0.22, 0.0072], [0.84, -0.2, 0.0576], [0.64, -0.17, 0.0396], [0.48, -0.17, 0.0072]],
  [[1.0, -0.46, 0.0072], [0.8, -0.39, 0.054], [0.62, -0.31, 0.036], [0.5, -0.28, 0.0072]],
  [[0.8, -0.66, 0.0072], [0.66, -0.57, 0.0432], [0.52, -0.47, 0.0072]],
  [[0.54, -0.8, 0.0072], [0.48, -0.7, 0.0324], [0.42, -0.6, 0.0054]],
];
/** the markings on the side of the head (z, y, half-width) */
const TIGER_MARKS_SIDE = [
  [[-0.02, 0.44, 0.0072], [-0.12, 0.3, 0.0468], [-0.2, 0.12, 0.0072]],
  [[-0.27, 0.38, 0.0072], [-0.33, 0.18, 0.0504], [-0.36, -0.04, 0.0072]],
  [[-0.47, 0.26, 0.0072], [-0.5, 0.06, 0.0432], [-0.48, -0.14, 0.0072]],
];
function tigerSculpt(): MaskSculpt {
  const E = TIGER_EYE;
  const [px, py, pz] = TG.pad;
  const [prx, pry, prz] = TG.padR;
  /** the line of the closed mouth (under the pads, curving up and back to the corners) */
  const mouthY = (ax: number) => TG.mouthY - 0.06 * Math.min(1, (ax / 0.26) ** 2) + 0.05 * ss3(0.22, 0.32, ax);
  const lockF = TIGER_LOCKS.map(([c, r]) => frame(c, r[1], r[0], r[2]));
  const ruffD = (ax: number, y: number, z: number) => {
    if (ax < 0.25 || y > 0.32 || z > 0.35) return 1e9;
    let d = 1e9;
    for (let i = 0; i < lockF.length; i++) {
      const s = TIGER_LOCKS[i][2];
      // a lock: an ellipsoid that tapers toward its outer tip (local +x)
      const q = local(lockF[i], ax, y, z);
      const tip = ss3(-0.2, 1.0, q[0] / s[0]);
      const e = ell3(q[0], q[1], q[2], 0, 0, 0, s[0], s[1] * (1 - 0.55 * tip), s[2] * (1 - 0.45 * tip));
      d = smin3(d, e, 0.05);
    }
    return d;
  };
  /** the nearest ruff lock at a point: [its ellipsoid distance, a coordinate across it (iso-lines run along the lock)] */
  const LK: [number, number] = [1e9, 0];
  const nearestLock = (ax: number, y: number, z: number) => {
    LK[0] = 1e9;
    LK[1] = 0;
    if (ax < 0.25 || y > 0.32) return LK;
    for (let i = 0; i < lockF.length; i++) {
      const s = TIGER_LOCKS[i][2];
      const q = local(lockF[i], ax, y, z);
      const e = ell3(q[0], q[1], q[2], 0, 0, 0, s[0], s[1], s[2]);
      if (e < LK[0]) {
        LK[0] = e;
        LK[1] = q[1] * (1 + 0.6 * ss3(-0.2, 1.0, q[0] / s[0])) + i * 0.37;
      }
    }
    return LK;
  };
  const markF = new Marks2(TIGER_MARKS_FRONT);
  const markS = new Marks2(TIGER_MARKS_SIDE);
  /** the markings at a point: front design on the front, side design on the flanks */
  const markD = (ax: number, y: number, z: number) => {
    let d = 1e9;
    if (z > -0.15) d = markF.d(ax, y);
    if (ax > 0.4 && z < 0.2) d = Math.min(d, markS.d(z, y));
    return d;
  };
  const earF = frame([0.455, 0.44, -0.13], -0.1, 0.62, -0.5);
  const earD = (ax: number, y: number, z: number) => {
    if (ax < 0.22 || y < 0.22) return 1e9;
    const q = local(earF, ax, y, z);
    // a rounded cup, flat-backed, its opening facing forward and out
    const outer = ell3(q[0], q[1], q[2], 0, 0, 0, 0.15, 0.14, 0.05);
    return smax3(outer, -ell3(q[0], q[1] + 0.025, q[2] - 0.045, 0, 0, 0, 0.105, 0.095, 0.045), 0.018);
  };
  const padsD = (ax: number, y: number, z: number) => ell3(ax, y, z, px, py, pz, prx, pry, prz);
  const noseD = (ax: number, y: number, z: number) => {
    // the nose leather: a rounded triangle, wide at the top, pointed down into the philtrum
    const [nx, ny, nz] = TG.nose;
    const w = TG.noseW - 0.075 * sat3((ny + 0.01 - y) / 0.1);
    return smax3(ell3(ax, y, z, nx, ny, nz, Math.max(0.035, w), 0.07, 0.06), -(z - nz + 0.03), 0.02);
  };
  const chinD = (ax: number, y: number, z: number) => {
    const [cx, cy, cz] = TG.chin;
    return smin3(ell3(ax, y, z, cx, cy, cz, 0.13, 0.075, 0.1), ell3(ax, y, z, 0.17, cy + 0.06, cz - 0.2, 0.14, 0.09, 0.22), 0.08);
  };
  const fangD = (ax: number, y: number, z: number) => {
    if (ax > 0.2 || y > -0.3 || y < -0.56) return 1e9;
    // the upper canine: from under the pad, curving down and a little back
    return smin3(cap(ax, y, z, 0.1, -0.35, 0.6, 0.097, -0.415, 0.606, 0.022, 0.014), cap(ax, y, z, 0.097, -0.415, 0.606, 0.09, -0.465, 0.594, 0.014, 0.003), 0.01);
  };
  const lowerFangD = (ax: number, y: number, z: number) => {
    if (ax > 0.2 || y > -0.36 || y < -0.52) return 1e9;
    return cap(ax, y, z, 0.075, -0.47, 0.555, 0.079, -0.41, 0.56, 0.017, 0.003);
  };
  /** the tongue: a long flattened ellipsoid lying on the jaw's floor, inside the cave */
  const tongueD = (ax: number, y: number, z: number) => {
    if (y > TG.mouthY - 0.02 || z < 0.0) return 1e9;
    return ell3(ax, y, z, 0, TG.mouthY - 0.085, 0.32, 0.14, 0.04, 0.2);
  };
  // the head before the markings are cut
  const base = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    // cranium: broad and round behind, the sagittal rise on top
    let d = ell3(ax, y, z, 0, 0.1, -0.04, 0.54, 0.38, 0.36);
    // the flat brow plate in front of it
    d = smin3(d, ell3(ax, y, z, 0, 0.24, 0.17, 0.4, 0.24, 0.28), 0.16);
    // cheekbones (zygomatic arches) and the full cheeks under them
    d = smin3(d, ell3(ax, y, z, 0.37, -0.04, 0.12, 0.28, 0.2, 0.3), 0.14);
    d = smin3(d, ell3(ax, y, z, 0.4, -0.22, 0.04, 0.3, 0.25, 0.3), 0.14);
    // brow ridges: a stern ledge over each eye, lower at the inner end (the frown)
    d = smin3(d, cap(ax, y, z, 0.06, 0.205, 0.46, 0.34, 0.24, 0.37, 0.048, 0.032), 0.07);
    // the bridge: long, broad and flat on top, straight from the brows to the nose
    {
      let b = cap(ax, y, z, 0, 0.16, 0.42, 0, -0.04, 0.64, 0.14, 0.125);
      // flatten its top: a plane along the bridge line
      b = smax3(b, (y - 0.16) * 0.66 + (z - 0.42) * 0.75 - 0.095, 0.05);
      d = smin3(d, b, 0.1);
    }
    // the muzzle mass that joins the bridge, the pads and the cheeks (no floating blobs)
    d = smin3(d, ell3(ax, y, z, 0, -0.17, 0.46, 0.3, 0.25, 0.27), 0.12);
    d = smin3(d, noseD(ax, y, z), 0.03);
    d = smin3(d, padsD(ax, y, z), 0.07);
    // the lower jaw and chin, tucked under the pads, and the throat behind
    d = smin3(d, chinD(ax, y, z), 0.06);
    d = smin3(d, ell3(ax, y, z, 0, -0.42, 0.05, 0.36, 0.22, 0.36), 0.14);
    // the ruff and the ears
    d = smin3(d, ruffD(ax, y, z), 0.07);
    d = smin3(d, earD(ax, y, z), 0.05);
    return d;
  };
  const slotD = (ax: number, y: number, z: number) => Math.min(ell3(ax, y - mouthY(ax), z, 0, 0, 0.48, 0.3, 0.014, 0.28), ell3(ax, y, z, 0, TG.mouthY - 0.02, 0.24, 0.24, 0.09, 0.26));
  const sdf = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    let d = base(x, y, z);
    // markings: shallow cuts (black lacquer in the shader)
    if (Math.abs(d) < 0.03) d += 0.0045 * inside(markD(ax, y, z), 0.01);
    // eye sockets (almond, under the brow), the tear line, nostrils, philtrum, lip lines
    d = smax3(d, -ell3(ax, y, z, E.x + 0.005, E.y - 0.004, E.z + 0.035, 0.095, 0.064, 0.085), 0.026);
    d = smax3(d, -cap(ax, y, z, 0.165, 0.075, 0.47, 0.135, -0.02, 0.56, 0.007, 0.004), 0.008);
    d = smax3(d, -ell3(ax, y, z, 0.042, -0.112, 0.77, 0.03, 0.015, 0.03), 0.01);
    d = smax3(d, -cap(ax, y, z, 0, -0.15, 0.74, 0, -0.27, 0.715, 0.01, 0.01), 0.01);
    d = smax3(d, -Math.min(cap(ax, y, z, 0, -0.27, 0.715, 0.09, -0.335, 0.7, 0.009, 0.009), cap(ax, y, z, 0.09, -0.335, 0.7, 0.2, -0.37, 0.62, 0.009, 0.007)), 0.01);
    // the mouth: a slot into a dark cave (it shows when the jaw opens)
    d = smax3(d, -slotD(ax, y, z), 0.012);
    // a groove in the lower lip where each upper fang rests (so the fang never touches the jaw)
    if (y < mouthY(ax) + 0.01) d = smax3(d, -(fangD(ax, y + 0.0, z) - 0.022), 0.008);
    // the tongue on the floor of the mouth, and the lower incisors
    d = Math.min(d, tongueD(ax, y, z));
    // whisker spots: four rows of small pits on each pad
    if (Math.abs(d) < 0.02 && ax > 0.03 && ax < 0.26 && y < -0.19 && y > -0.36 && z > 0.55) {
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++) {
          const qx = 0.07 + c * 0.044 + r * 0.011;
          const qy = -0.205 - r * 0.031 - c * 0.008;
          const dd = len2(ax - qx, y - qy);
          if (dd < 0.011) d += 0.0035 * (1 - dd / 0.011);
        }
    }
    d = Math.min(d, sph(ax, y, z, E.x, E.y, E.z, E.r));
    d = Math.min(d, fangD(ax, y, z), lowerFangD(ax, y, z));
    return d;
  };
  const jawW = (ax: number, y: number, z: number) => ss3(mouthY(ax) - 0.004, mouthY(ax) - 0.035, y) * ss3(0.4, 0.28, ax) * ss3(-0.25, 0.0, z) * (ruffD(ax, y, z) > 0.03 ? 1 : 0.4);
  // whiskers from the pads (right side; mirrored): long, fine, sweeping out and down
  const whisk: TubeSpec[] = [];
  for (let k = 0; k < 6; k++) {
    const y0 = -0.21 - k * 0.025;
    const root = march(sdf, 0.15 + k * 0.012, y0, 1.2, 0, 0, -1) ?? ([0.15, y0, 0.66] as V3);
    root[2] -= 0.008;
    const sp = 0.03 * k;
    whisk.push({
      pts: [root, [0.46, y0 - 0.01 - sp * 0.4, root[2] - 0.04], [0.8, y0 - 0.06 - sp, root[2] - 0.17], [1.04, y0 - 0.14 - sp * 1.8, root[2] - 0.35]],
      r0: 0.0055,
      r1: 0.0011,
      paint: paintRow({ [P_SEC]: 1 }),
      wave: k * 0.21,
      flowAlong: true,
      radial: 6,
    });
  }
  return {
    sdf,
    min: [-1.2, -1.02, -0.8],
    max: [1.2, 0.78, 0.86],
    cell: 0.0095,
    tubes: mirrorTubes(whisk),
    paint(x, y, z, _nx, _ny, nz, o) {
      const ax = Math.abs(x);
      const st = inside(markD(ax, y, z), 0.007);
      const ear = earD(ax, y, z);
      const eyeD = sph(ax, y, z, E.x, E.y, E.z, E.r);
      o[P_EYE] = inside(eyeD - 0.004, 0.008);
      o[P_GILT] = inside(Math.min(fangD(ax, y, z), lowerFangD(ax, y, z)) - 0.003, 0.008);
      const front = ss3(0.0, 0.2, z);
      // white fur: whisker pads, chin and lower lip, the cheeks under the eyes, the brow spots,
      // the ruff, inside the ears
      let pale = inside(padsD(ax, y, z) - 0.02, 0.04) * ss3(0.46, 0.52, z);
      pale = Math.max(pale, inside(chinD(ax, y, z) - 0.02, 0.05) * ss3(0.15, 0.3, z));
      pale = Math.max(pale, inside(len2((ax - 0.22) / 0.08, (y - 0.235) / 0.04) - 1, 0.25) * front);
      pale = Math.max(pale, inside(len2((ax - 0.32) / 0.16, (y + 0.07) / 0.085) - 1, 0.5) * front);
      pale = Math.max(pale, ss3(-0.02, -0.25, y) * ss3(0.34, 0.48, ax) * (ruffD(ax, y, z) < 0.03 ? 1 : 0) * ss3(-0.3, -0.05, z));
      pale = Math.max(pale, ear < 0.02 && nz > 0.25 && ell3(ax, y, z, 0.48, 0.5, -0.06, 0.1, 0.1, 0.1) < 0.02 ? 1 : 0);
      o[P_SEC] = pale * (1 - st);
      // black: markings, the nose leather's rim, the backs of the ears, the eye rims and tear lines, the lip line
      let blk = st;
      blk = Math.max(blk, inside(Math.abs(noseD(ax, y, z)) - 0.012, 0.01) * 0.85 * (1 - inside(noseD(ax, y, z) + 0.012, 0.01)));
      blk = Math.max(blk, ear < 0.01 && nz < -0.1 ? 0.95 : 0);
      blk = Math.max(blk, inside(Math.abs(sph(ax, y, z, E.x, E.y, E.z, E.r + 0.013)) - 0.008, 0.01) * (1 - o[P_EYE]));
      blk = Math.max(blk, inside(cap(ax, y, z, 0.165, 0.075, 0.47, 0.135, -0.02, 0.56, 0.015, 0.01), 0.01));
      blk = Math.max(blk, Math.abs(slotD(ax, y, z)) < 0.014 && z > 0.45 ? 1 : 0);
      o[P_INLAY] = blk * (1 - o[P_GILT]);
      // the nose leather itself: a warm rose-brown (aux = 1)
      o[P_AUX] = inside(noseD(ax, y, z) - 0.003, 0.008) * (1 - blk);
      o[P_MOUTH] = Math.max(Math.abs(slotD(ax, y, z)) < 0.012 && z < 0.5 && y < -0.33 && y > -0.62 ? ss3(0.5, 0.42, z) : 0, inside(tongueD(ax, y, z) - 0.006, 0.01));
      // engraving: contour lines wrapping the head; on the ruff, lines running along each lock
      // (warped a little by noise, like real fur and the shoggoth's contours)
      o[P_FLOW1] = slice(x, y, z) + 0.014 * (fbm3(x * 4 + 3.1, y * 4, z * 4, 2) - 0.5);
      const lk = nearestLock(ax, y, z);
      o[P_FLOW2] = lk[1];
      o[P_FMIX] = lk[0] < 0.02 && ax > 0.3 ? 1 : 0;
      // the upper fangs stay with the skull; the lower ones ride the jaw
      o[P_JAW] = fangD(ax, y, z) < 0.012 ? 0 : lowerFangD(ax, y, z) < 0.012 || tongueD(ax, y, z) < 0.01 ? 1 : jawW(ax, y, z);
    },
  };
}
export const tiger3: Mask3D = {
  id: 'tiger',
  sculpt: tigerSculpt,
  eye: TIGER_EYE,
  jaw: { hinge: -0.4, z: -0.1, max: 0.32 },
  mouth: { y: TG.mouthY - 0.03, z: 0.55 },
  top: 1.25,
  chainX: 0.5,
  wave: 0.01,
  look: { kind: 0, keyCol: 0xfff1e2, base: 0xc0782c, base2: 0xe6dccb, inlay: 0x070504, gild: 0xd8a446, ink: 0x1a0c05, ink2: 0x2a2118, freq: 85, lineK: 0.5, lineW: 0.3, gloss: 0.6, shin: 70, rimK: 0.6, crevK: 0.0, bump: 0, rigK: 0.02, keyK: 1.0, wear: 0.55, giltHi: 0.3, tool: 1 },
};

// ---------------------------------------------------------------- 3D redwood
// A coast redwood with a green man's face emerging from its bark. The trunk is
// a column of thick, fibrous, red-brown bark in deep furrows broken across into
// plates; the face grows out of it: heavy brows and cheeks as bark plates and
// burls, deep-set knot eyes in growth rings, a short bark nose, the mouth a
// closed split in the bark (it opens for the laugh), a burl for a chin. Above,
// the tree itself, its lowest boughs hanging round the brow like a hood:
// the trunk runs up into a narrow conical canopy of flat, drooping sprays of
// short needles (redwood foliage is flat and fern-like), tier on tier to the
// leader, a few small cones hanging under them. Moss in the hollows.
const REDWOOD_EYE: MaskEye = { x: 0.155, y: 0.13, z: 0.36, r: 0.042, yaw: 0.25, tilt: 0.0, aspect: 0.55, pupil: 2 };
/** the canopy: tiers of drooping sprays round the leader [height, reach, droop, count, phase] */
const REDWOOD_TIERS: [number, number, number, number, number][] = [
  [0.66, 0.72, 0.24, 7, 0.3],
  [0.84, 0.6, 0.2, 7, 0.75],
  [1.01, 0.48, 0.17, 6, 0.1],
  [1.17, 0.37, 0.13, 6, 0.6],
  [1.31, 0.26, 0.1, 5, 0.2],
  [1.44, 0.15, 0.07, 4, 0.7],
];
/** small cones hanging under the sprays */
const REDWOOD_CONES: V3[] = [
  [0.46, 0.44, 0.3],
  [-0.38, 0.62, 0.34],
  [0.26, 0.8, 0.32],
  [-0.56, 0.42, -0.1],
];
function redwoodSculpt(): MaskSculpt {
  const E = REDWOOD_EYE;
  const mouthY = (ax: number) => -0.3 - 0.03 * (ax / 0.12) ** 2;
  const knotR = (ax: number, y: number) => len2(ax - E.x, (y - E.y) * 1.15);
  /** the trunk column with its buttress roots, running up into the leader */
  const trunk = (ax: number, y: number, z: number) => {
    const w = 0.37 + 0.06 * ss3(0.2, -0.8, y) - 0.29 * ss3(0.45, 1.5, y);
    let d = len2(ax, z / 0.9) * 0.95 - w;
    d = smax3(d, Math.max(-1.0 - y, y - 1.56), 0.06);
    if (y < -0.45) {
      const th = Math.atan2(ax, z);
      const lobe = 0.5 + 0.5 * Math.cos(th * 5);
      d -= ss3(-0.55, -1.0, y) * (0.07 + 0.14 * lobe);
    }
    return d;
  };
  /** the green man's big forms, grown out of the bark */
  const faceForms = (ax: number, y: number, z: number) => {
    // brow plates: heavy, sweeping out and up from the bridge
    let d = cap(ax, y, z, 0.035, 0.235, 0.39, 0.28, 0.27, 0.3, 0.05, 0.035);
    // cheek burls, under the eyes
    d = smin3(d, ell3(ax, y, z, 0.2, -0.02, 0.32, 0.11, 0.09, 0.08), 0.06);
    // the nose: a short bark ridge with a rounded tip
    d = smin3(d, cap(ax, y, z, 0, 0.2, 0.41, 0, -0.06, 0.46, 0.04, 0.05), 0.05);
    d = smin3(d, ell3(ax, y, z, 0.035, -0.09, 0.43, 0.05, 0.035, 0.04), 0.03);
    // the lips, and a burl for a chin
    d = smin3(d, ell3(ax, y, z, 0, mouthY(0) - 0.035, 0.37, 0.12, 0.04, 0.05), 0.05);
    d = smin3(d, ell3(ax, y, z, 0, -0.47, 0.36, 0.1, 0.075, 0.07), 0.05);
    // the knots: a raised ring round each eye
    d = smin3(d, torusZ(ax, y, z, E.x, E.y, 0.35, 0.068, 0.026), 0.035);
    return d;
  };
  /** the face region (where the bark relaxes into smooth wood) */
  const faceM = (ax: number, y: number, z: number) => ss3(0.12, 0.3, z) * ss3(0.32, 0.18, ax) * ss3(0.42, 0.28, y) * ss3(-0.62, -0.45, y);
  /** bark furrows: round the trunk, parting round the eyes */
  const barkPhase = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    let th = Math.atan2(x, z);
    const kr = knotR(ax, y);
    th += Math.sign(x) * 0.3 * Math.exp(-kr * kr * 40);
    th += 0.09 * Math.sin(y * 3.1 + th * 2) + 0.22 * (vn3(x * 2.2, y * 0.6, z * 2.2) - 0.5);
    return th * 3.4;
  };
  const barkH = (x: number, y: number, z: number) => {
    const f = barkPhase(x, y, z);
    const fr = Math.abs(f - Math.floor(f) - 0.5);
    const wv = 0.3 + 0.12 * vn3(x * 3 + 7, y * 1.4, z * 3);
    let h = 0.04 * ss3(0.5 - wv - 0.12, 0.5 - wv + 0.06, fr) * (0.75 + 0.5 * vn3(x * 6, y * 1.2, z * 6));
    // the ridges break across into plates (so the bark reads as bark, not strands)
    const cell = Math.floor(f);
    const py = y * 4.0 + hash1(cell * 7.3) * 3.0 + 0.4 * vn3(x * 4, y * 2, z * 4);
    const pc = Math.abs(py - Math.floor(py) - 0.5);
    h *= ss3(0.5, 0.36, pc) * 0.75 + 0.25;
    return h + 0.007 * vn3(x * 34, y * 3, z * 34);
  };
  /**
   * The canopy: tier on tier of drooping skirts round the leader, each a solid shelf of
   * foliage whose hem is cut into sprays (lobes that droop at their tips, edged with
   * needles) and whose surface carries the sprays' midribs and needle rows.
   */
  const canopyD = (x: number, y: number, z: number) => {
    if (y < 0.3) return 1e9;
    const r = len2(x, z / 0.85);
    const th = Math.atan2(x, z);
    let d = 1e9;
    for (const [h, R, D, n, ph] of REDWOOD_TIERS) {
      if (y > h + 0.08 || y < h - D - 0.16) continue;
      const lob = 0.5 + 0.5 * Math.cos(th * n * 1.6 + ph * 6.28);
      const Rr = R * (0.72 + 0.28 * lob) * (0.94 + 0.06 * Math.abs(Math.sin(th * 70)));
      const u = r / R;
      const ys = h - D * Math.pow(u, 1.4) - 0.06 * lob * u * u;
      const thick = 0.034 * (1 - 0.5 * u) + 0.01;
      let dd = Math.abs(y - ys) * 0.75 - thick;
      dd = Math.max(dd, r - Rr);
      // needle rows in chevrons off each spray's midrib, and the midrib itself
      if (dd < 0.02) {
        const off = Math.abs(((th * n * 1.6 + ph * 6.28) / 6.2832 + 0.5) % 1 - 0.5) * 6.2832 / (n * 1.6) * r;
        dd += 0.006 * Math.abs(Math.sin(r * 110 + off * 140)) - 0.008 * ss3(0.02, 0.0, off);
      }
      d = Math.min(d, dd);
    }
    return d;
  };
  const coneD = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (const c of REDWOOD_CONES) {
      const e = ell3(x, y, z, c[0], c[1], c[2], 0.035, 0.045, 0.035);
      if (e > 0.03) {
        d = Math.min(d, e);
        continue;
      }
      // the cone's scales: a knobbly surface
      d = Math.min(d, e - 0.006 * Math.abs(Math.sin((y - c[1]) * 140) * Math.sin(Math.atan2(x - c[0], z - c[2]) * 5)));
    }
    return d;
  };
  const slotD = (ax: number, y: number, z: number) => Math.min(ell3(ax, y - mouthY(ax), z, 0, 0, 0.42, 0.13, 0.008, 0.18), ell3(ax, y, z, 0, mouthY(0) - 0.03, 0.24, 0.12, 0.07, 0.16));
  const sdf = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    let d = trunk(ax, y, z);
    if (Math.abs(d) < 0.06) {
      const amt = (1 - 0.85 * faceM(ax, y, z)) * (1 - 0.8 * ss3(0.13, 0.08, knotR(ax, y)));
      if (amt > 0) d += barkH(x, y, z) * amt;
    }
    d = smin3(d, faceForms(ax, y, z), 0.06);
    d = smin3(d, canopyD(x, y, z), 0.03);
    d = Math.min(d, coneD(x, y, z));
    // the eyes: deep in their knots
    d = smax3(d, -ell3(ax, y, z, E.x, E.y, E.z + 0.035, 0.058, 0.044, 0.08), 0.018);
    d = smax3(d, -slotD(ax, y, z), 0.01);
    d = Math.min(d, sph(ax, y, z, E.x, E.y, E.z, E.r));
    return d;
  };
  return {
    sdf,
    min: [-1.02, -1.04, -0.92],
    max: [1.02, 1.6, 0.98],
    cell: 0.0115,
    paint(x, y, z, _nx, ny, _nz, o) {
      const ax = Math.abs(x);
      o[P_EYE] = inside(sph(ax, y, z, E.x, E.y, E.z, E.r) - 0.004, 0.008);
      const leaf = inside(canopyD(x, y, z) - 0.012, 0.016);
      const cone = inside(coneD(x, y, z) - 0.01, 0.01);
      // foliage is the green lacquer; the cones gilt
      o[P_SEC] = leaf;
      o[P_GILT] = cone * 0.85;
      o[P_INLAY] = inside(Math.abs(slotD(ax, y, z)) - 0.01, 0.008) * ss3(0.38, 0.42, z);
      o[P_MOUTH] = Math.abs(slotD(ax, y, z)) < 0.012 && z < 0.42 && y < mouthY(ax) + 0.06 && y > mouthY(ax) - 0.2 ? ss3(0.42, 0.34, z) : 0;
      const kr = knotR(ax, y);
      o[P_FLOW1] = leaf > 0.5 ? y * 1.3 : barkPhase(x, y, z) / (3.4 * 5.0);
      o[P_FLOW2] = kr;
      o[P_FMIX] = ss3(0.15, 0.1, kr) * (1 - leaf);
      o[P_JAW] = ss3(mouthY(ax) - 0.008, mouthY(ax) - 0.04, y) * ss3(0.3, 0.18, ax) * ss3(0.1, 0.25, z) * ss3(-0.7, -0.55, y);
      // moss: on the tops of the forms and in the furrows, never on the face
      const fr = Math.abs(barkPhase(x, y, z) % 1);
      const m = ss3(0.3, 0.8, ny) * ss3(0.4, 0.6, vn3(x * 5 + 3, y * 5, z * 5)) + 0.7 * ss3(0.15, 0.0, Math.abs(fr - 0.5) - 0.3) * ss3(0.45, 0.62, vn3(x * 4, y * 3, z * 4 + 5));
      o[P_AUX] = sat3(m) * (1 - leaf) * (1 - cone) * (1 - o[P_EYE]) * (1 - faceM(ax, y, z)) * (y < 0.5 ? 1 : 0);
    },
  };
}
export const redwood3: Mask3D = {
  id: 'redwood',
  sculpt: redwoodSculpt,
  eye: REDWOOD_EYE,
  jaw: { hinge: -0.28, z: 0.0, max: 0.26 },
  mouth: { y: -0.32, z: 0.4, glow: 0.8 },
  top: 1.6,
  chainX: 0.3,
  wave: 0.0,
  look: { kind: 1, keyCol: 0xfff0e0, base: 0x7a3620, base2: 0x3e5c24, inlay: 0x0a0503, gild: 0xc89a4a, ink: 0x150803, ink2: 0x0a1205, freq: 70, lineK: 0.5, lineW: 0.3, gloss: 0.35, shin: 30, rimK: 0.6, crevK: 0.0, bump: 0.0015, rigK: 0.02, keyK: 1.0, wear: 0.7, giltHi: 0.0, tool: 1 },
};

// ---------------------------------------------------------------- 3D scorpion
// A scorpion rearing in its threat display, seen from the front: the body tilted
// nose-up so its carapace faces us like a helmet, the median eye pair on the
// ocular mound at its centre and three lateral eyes at each front corner; the
// chelicerae (the small mouth pincers) under the front edge are the jaw; the
// pedipalps raised on both sides with their pincers open; three pairs of
// walking legs splayed below; the tail arching up from behind and over the head,
// the venom bulb and the curved sting hanging over us. Black chitin, glossy, its
// carinae (keels) and plate edges fluorescing green (real scorpions glow under
// ultraviolet light).
const SCORPION_EYE: MaskEye = { x: 0.068, y: 0.235, z: 0.36, r: 0.052, yaw: 0.22, tilt: 0.1, aspect: 0.9, pupil: 2 };
/** the body's nose-up tilt (radians) */
const SCORP_PITCH = -0.22;
/** the tail: [x, y, z, radius] from the base (behind the body) to the telson */
const SCORP_TAIL: [number, number, number, number][] = [
  [0.0, -0.36, -1.36, 0.115],
  [0.06, -0.02, -1.52, 0.11],
  [0.14, 0.36, -1.47, 0.105],
  [0.19, 0.7, -1.25, 0.1],
  [0.16, 0.95, -0.93, 0.095],
  [0.08, 1.05, -0.56, 0.09],
];
/** the telson: the venom bulb and the sting's tip (hanging over the carapace's back) */
const SCORP_BULB: V3 = [0.02, 0.99, -0.28];
const SCORP_STING: V3 = [0.0, 0.74, -0.1];
function scorpionSculpt(): MaskSculpt {
  const E = SCORPION_EYE;
  const body = frame([0, -0.04, 0], SCORP_PITCH, 0, 0);
  /** the carapace (prosoma) in the body frame: a low shield, wider behind, with a notched front edge */
  const carapaceL = (bx: number, by: number, bz: number) => {
    // the shield: wider toward the back
    const w = 0.44 + 0.08 * ss3(0.35, -0.4, bz);
    let d = ell3(bx, by, bz, 0, 0.0, -0.04, w, 0.25, 0.54);
    // flat underside
    d = smax3(d, -by - 0.1, 0.04);
    // the front notch where the chelicerae come out
    d = smax3(d, -ell3(bx, by, bz, 0, -0.06, 0.5, 0.11, 0.12, 0.1), 0.03);
    // the ocular mound with the median eyes
    d = smin3(d, ell3(bx, by, bz, 0, 0.17, 0.05, 0.12, 0.07, 0.15), 0.06);
    // the lateral rims at the front corners (where the lateral eyes sit)
    d = smin3(d, ell3(bx, by, bz, 0.32, 0.02, 0.32, 0.08, 0.035, 0.09), 0.05);
    return d;
  };
  /** the abdomen's plates (tergites) behind the carapace, each a little lower and overlapping */
  const tergD = (bx: number, by: number, bz: number) => {
    if (bz > -0.3) return 1e9;
    let d = 1e9;
    // seven plates, each overlapping the next, the body narrowing toward the tail, a keel down the middle
    for (let i = 0; i < 7; i++) {
      const z0 = -0.5 - i * 0.135;
      const w = 0.47 - 0.022 * i - 0.012 * Math.max(0, i - 4) * (i - 4);
      let pl = smax3(ell3(bx, by, bz, 0, -0.03 + 0.01 * Math.sin(i * 0.9), z0, w, 0.21, 0.115), -by - 0.15, 0.03);
      pl = smin3(pl, cap(bx, by, bz, 0, 0.08, z0 + 0.06, 0, 0.08, z0 - 0.06, 0.018, 0.018), 0.02);
      d = Math.min(d, pl);
    }
    return d;
  };
  // the pedipalps (right; mirrored): femur, patella, the swollen hand and the open pincer
  const PALP: V3[] = [
    [0.28, -0.12, 0.3],
    [0.6, -0.04, 0.52],
    [0.84, 0.1, 0.66],
  ];
  // the hand points up, out and forward
  const handF = frame([0.93, 0.29, 0.72], -0.3, 0.0, -0.45);
  const palpD = (ax: number, y: number, z: number) => {
    if (ax < 0.2 || y > 0.56) return 1e9;
    let d = cap(ax, y, z, ...PALP[0], ...PALP[1], 0.068, 0.064);
    d = smin3(d, cap(ax, y, z, ...PALP[1], ...PALP[2], 0.066, 0.078), 0.03);
    // the hand (manus): a swollen, keeled bulb, the pincer's base
    const q = local(handF, ax, y, z);
    let h = ell3(q[0], q[1], q[2], 0, 0, 0, 0.12 - 0.02 * ss3(-0.1, 0.2, q[1]), 0.23, 0.095);
    // granules and two keels along the hand
    if (h < 0.02) h += 0.005 * (vn3(q[0] * 60, q[1] * 60, q[2] * 60) - 0.5) - 0.008 * ss3(0.015, 0.0, Math.abs(Math.abs(q[0]) - 0.07)) * ss3(0.0, 0.05, q[2]);
    d = smin3(d, h, 0.05);
    return d;
  };
  /** a pincer finger: a tapering curve from the hand's top, with a toothed inner edge */
  const FIXED: number[][] = [
    [1.07, 0.44, 0.79, 0.046],
    [1.13, 0.56, 0.82, 0.033],
    [1.13, 0.68, 0.83, 0.02],
    [1.07, 0.77, 0.83, 0.005],
  ];
  const MOVABLE: number[][] = [
    [0.97, 0.49, 0.78, 0.041],
    [0.95, 0.6, 0.8, 0.029],
    [0.98, 0.71, 0.82, 0.018],
    [1.03, 0.78, 0.83, 0.004],
  ];
  const fixedS = new Stroke(FIXED);
  const movS = new Stroke(MOVABLE);
  const fingerD = (ax: number, y: number, z: number) => {
    if (ax < 0.85 || y < 0.38) return 1e9;
    let d = Math.min(fixedS.d(ax, y, z), movS.d(ax, y, z));
    // teeth along the inner edges: a row of small bumps
    if (d < 0.02 && y > 0.5 && y < 0.74) d -= 0.005 * Math.abs(Math.sin(y * 150));
    return d;
  };
  // the walking legs (right; mirrored): hip under the carapace, the knee high, the foot low
  // in the body frame: four pairs along the body, the front ones reaching forward, the back ones back
  const LEGS: [V3, V3, V3, V3][] = [0.12, -0.12, -0.36, -0.6].map((zb, i) => {
    const sp = 0.16 * (1.5 - i);
    return [
      [0.3, -0.13, zb],
      [0.6, 0.06, zb + sp * 0.4],
      [0.86, -0.2, zb + sp * 0.8],
      [1.0, -0.62, zb + sp * 1.1],
    ] as [V3, V3, V3, V3];
  });
  const legD = (bx: number, by: number, bz: number) => {
    if (bx < 0.22 || by > 0.15) return 1e9;
    let d = 1e9;
    for (const [a, b, c, e] of LEGS) {
      d = Math.min(d, cap(bx, by, bz, ...a, ...b, 0.04, 0.035));
      d = Math.min(d, cap(bx, by, bz, ...b, ...c, 0.034, 0.028));
      d = Math.min(d, cap(bx, by, bz, ...c, ...e, 0.026, 0.01));
      // the knee and ankle joints
      d = smin3(d, sph(bx, by, bz, ...b, 0.036), 0.015);
      d = smin3(d, sph(bx, by, bz, ...c, 0.028), 0.015);
    }
    return d;
  };
  /** the tail: boxy segments with pinched joints and keels, rising behind and arching over */
  const tailD = (x: number, y: number, z: number) => {
    if (y < -0.55 || z > 0.0) return 1e9;
    let d = 1e9;
    for (let i = 0; i < SCORP_TAIL.length - 1; i++) {
      const [ax0, ay0, az0, r] = SCORP_TAIL[i];
      const [bx, by, bz] = SCORP_TAIL[i + 1];
      const sx = ax0 + (bx - ax0) * 0.1;
      const sy = ay0 + (by - ay0) * 0.1;
      const sz = az0 + (bz - az0) * 0.1;
      const ex = ax0 + (bx - ax0) * 0.9;
      const ey = ay0 + (by - ay0) * 0.9;
      const ez = az0 + (bz - az0) * 0.9;
      // each segment swells in its middle and pinches at both ends
      const h = segT(x, y, z, sx, sy, sz, ex, ey, ez);
      const rr = r * (0.82 + 0.18 * Math.sin(h * Math.PI));
      const c = cap(x, y, z, sx, sy, sz, ex, ey, ez, rr, rr);
      d = Math.min(d, c);
      d = Math.min(d, cap(x, y, z, ax0, ay0, az0, bx, by, bz, r * 0.55, r * 0.55));
    }
    // the telson: the venom bulb and the curved sting
    const [tx, ty, tz] = SCORP_TAIL[SCORP_TAIL.length - 1];
    d = smin3(d, cap(x, y, z, tx, ty, tz, SCORP_BULB[0], SCORP_BULB[1], SCORP_BULB[2], 0.07, 0.08), 0.03);
    d = smin3(d, ell3(x, y, z, SCORP_BULB[0], SCORP_BULB[1], SCORP_BULB[2], 0.11, 0.1, 0.13), 0.04);
    return d;
  };
  const stingS = new Stroke([
    [SCORP_BULB[0], SCORP_BULB[1] - 0.04, SCORP_BULB[2] + 0.08, 0.05],
    [0.01, 0.9, -0.15, 0.032],
    [0.0, 0.81, -0.1, 0.018],
    [...SCORP_STING, 0.004],
  ]);
  const stingD = (x: number, y: number, z: number) => stingS.d(x, y, z);
  /** the chelicerae: two small pincers under the carapace's front edge (the jaw) */
  const cheliD = (ax: number, y: number, z: number) => {
    if (ax > 0.2 || y > 0.0 || z < 0.2) return 1e9;
    const base = ell3(ax, y, z, 0.065, -0.14, 0.38, 0.055, 0.05, 0.08);
    const claw = Math.min(cap(ax, y, z, 0.07, -0.17, 0.44, 0.045, -0.22, 0.5, 0.026, 0.008), cap(ax, y, z, 0.09, -0.16, 0.44, 0.085, -0.22, 0.5, 0.02, 0.006));
    return smin3(base, claw, 0.02);
  };
  /** the lateral eyes: three beads at each front corner */
  const LAT: V3[] = [
    [0.36, 0.0, 0.43],
    [0.39, -0.02, 0.4],
    [0.34, -0.03, 0.45],
  ];
  const latD = (ax: number, y: number, z: number) => {
    let d = 1e9;
    for (const p of LAT) d = Math.min(d, sph(ax, y, z, p[0], p[1], p[2], 0.02));
    return d;
  };
  const mouthY = -0.12;
  const slotD = (ax: number, y: number, z: number) => ell3(ax, y, z, 0, mouthY - 0.04, 0.3, 0.12, 0.06, 0.16);
  const sdf = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    const q = local(body, ax, y, z);
    const bx = q[0];
    const by = q[1];
    const bz = q[2];
    let d = carapaceL(bx, by, bz);
    // granules over the shield, and the median furrow
    if (Math.abs(d) < 0.02) {
      d += 0.004 * (vn3(bx * 70, by * 70, bz * 70) - 0.5);
      d += 0.006 * ss3(0.012, 0.0, Math.abs(bx)) * ss3(0.25, 0.0, bz);
    }
    d = smin3(d, tergD(bx, by, bz), 0.03);
    d = smin3(d, palpD(ax, y, z), 0.05);
    d = Math.min(d, fingerD(ax, y, z));
    d = smin3(d, legD(Math.abs(bx), by, bz), 0.03);
    d = smin3(d, tailD(x, y, z), 0.06);
    d = Math.min(d, stingD(x, y, z));
    d = smax3(d, -slotD(ax, y, z), 0.01);
    d = smin3(d, cheliD(ax, y, z), 0.02);
    // the median eyes: big glossy domes set into the mound
    d = smax3(d, -sph(ax, y, z, E.x, E.y, E.z - 0.005, E.r + 0.012), 0.012);
    d = Math.min(d, sph(ax, y, z, E.x, E.y, E.z, E.r));
    d = Math.min(d, latD(ax, y, z));
    return d;
  };
  /** keels and plate edges: where the chitin fluoresces (0..1) */
  const keel = (x: number, y: number, z: number, ax: number) => {
    let k = 0;
    // the tail's keels: four ridges along each segment
    if (tailD(x, y, z) < 0.02) {
      let best = 1e9;
      let tv = 0;
      for (let i = 0; i < SCORP_TAIL.length - 1; i++) {
        const [a0, a1, a2] = SCORP_TAIL[i];
        const [b0, b1, b2] = SCORP_TAIL[i + 1];
        const h = segT(x, y, z, a0, a1, a2, b0, b1, b2);
        const cx = a0 + (b0 - a0) * h;
        const cy = a1 + (b1 - a1) * h;
        const cz = a2 + (b2 - a2) * h;
        const dd = len3(x - cx, y - cy, z - cz);
        if (dd < best) {
          best = dd;
          tv = Math.min(h, 1 - h);
        }
      }
      k = Math.max(k, ss3(0.06, 0.0, tv));
    }
    // the carapace's rim and the furrows
    const q = local(body, ax, y, z);
    if (carapaceL(q[0], q[1], q[2]) < 0.02) k = Math.max(k, ss3(0.025, 0.0, Math.abs(q[1] + 0.08)) * 0.8);
    return k;
  };
  return {
    sdf,
    min: [-1.25, -1.0, -1.72],
    max: [1.25, 1.2, 0.95],
    cell: 0.0115,
    paint(x, y, z, _nx, _ny, _nz, o) {
      const ax = Math.abs(x);
      o[P_EYE] = inside(sph(ax, y, z, E.x, E.y, E.z, E.r) - 0.004, 0.008);
      // gilt: the pincer fingers' tips and the sting (polished)
      let g = inside(fingerD(ax, y, z) - 0.004, 0.01) * ss3(0.62, 0.72, y);
      g = Math.max(g, inside(stingD(x, y, z) - 0.004, 0.01) * ss3(0.9, 0.82, y));
      o[P_GILT] = g * (1 - o[P_EYE]);
      // the venom bulb: amber, translucent (pale ground)
      o[P_SEC] = inside(ell3(x, y, z, SCORP_BULB[0], SCORP_BULB[1], SCORP_BULB[2], 0.11, 0.1, 0.13) - 0.012, 0.03);
      // the lateral eyes glow (aux)
      o[P_AUX] = Math.max(inside(latD(ax, y, z) - 0.004, 0.008), 0.6 * keel(x, y, z, ax)) * (1 - o[P_SEC]);
      o[P_MOUTH] = Math.abs(slotD(ax, y, z)) < 0.01 && z < 0.36 ? 1 : 0;
      // engraving: contour lines across the body; along each tail segment, rings
      const q = local(body, ax, y, z);
      o[P_FLOW1] = q[2] * 1.0 + 0.03 * Math.sin(q[0] * 9);
      o[P_FLOW2] = slice(x, y, z);
      o[P_FMIX] = carapaceL(q[0], q[1], q[2]) < 0.03 || tergD(q[0], q[1], q[2]) < 0.03 ? 0 : 1;
      o[P_JAW] = cheliD(ax, y, z) < 0.03 && y < -0.1 ? 1 : 0;
    },
  };
}
/** the scorpion's turn in its mask: three-quarters, so the long body and the tail's arch read from the front */
const SCORP_YAW = 0.62;
export const scorpion3: Mask3D = {
  id: 'scorpion',
  sculpt: () => turned(scorpionSculpt(), SCORP_YAW),
  yaw: SCORP_YAW,
  eye: SCORPION_EYE,
  jaw: { x: Math.sin(SCORP_YAW) * 0.32, hinge: -0.1, z: Math.cos(SCORP_YAW) * 0.32, yaw: SCORP_YAW, max: 0.5 },
  mouth: { y: -0.16, z: 0.42 },
  top: 1.35,
  chainX: 0.5,
  look: { kind: 2, keyCol: 0xf2f4ff, base: 0x2a2f2a, base2: 0xb07018, inlay: 0x010201, gild: 0xd8b060, ink: 0xc8a050, freq: 90, lineK: 0.4, lineW: 0.14, gloss: 0.95, shin: 140, rimK: 1.2, crevK: 0.0, bump: 0, rigK: 0.02, keyK: 1.5, wear: 0.35, giltHi: 0.0, tool: 0.6, belly: 0.9, under: 0x3a160c },
};

// ---------------------------------------------------------------- 3D whale
// A sperm whale (the whale piece and the cards are sperm whales, and the lyric's
// brag is its brain: the largest of any animal, inside that huge head). Turned
// three-quarters in its mask, nose toward the table's left, because a whale's
// eyes are on the sides of its head: the god peers with one eye, as a whale must.
//   the head   a colossal blunt block (the spermaceti organ), its brow overhanging
//              the jaw, the S-shaped blowhole at the front on the left
//   the jaw    narrow and underslung, set well back, a row of conical teeth on
//              each side and white lips (true of sperm whales); it drops for the laugh
//   the body   wrinkled like a prune behind the head, a small paddle fin, a low hump
//   the scars  the rings of giant-squid suckers and pale scratches on the head
// Slate blue-black skin engraved with pale lines (scrimshaw, as the whale piece).
/** the whale's turn in its mask (radians about y; negative = nose toward screen-left) */
const WHALE_YAW = -0.98;
/** whale-local landmarks (nose along +z): the eye on the whale's left flank, the jaw hinge */
const WH = {
  eye: [0.335, -0.17, 0.02] as V3,
  hinge: [0, -0.29, -0.14] as V3,
};
/** a whale-local point in the mask frame */
const whaleToMask = (p: V3): V3 => {
  const c = Math.cos(WHALE_YAW);
  const s = Math.sin(WHALE_YAW);
  return [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]];
};
const WHALE_EYE_M = whaleToMask(WH.eye);
const WHALE_HINGE_M = whaleToMask(WH.hinge);
const WHALE_EYE: MaskEye = { x: Math.abs(WHALE_EYE_M[0]), y: WH.eye[1], z: WHALE_EYE_M[2], r: 0.025, yaw: Math.PI / 2 + WHALE_YAW - 0.1, tilt: 0.1, aspect: 0.7, pupil: 0 };
/** squid-sucker scars on the head: whale-local centre and ring radius */
const WHALE_SUCKERS: [number, number, number, number][] = [
  [0.12, 0.2, 0.78, 0.035],
  [0.2, 0.06, 0.74, 0.028],
  [0.05, -0.05, 0.8, 0.032],
  [0.26, 0.24, 0.62, 0.03],
  [0.31, 0.02, 0.5, 0.026],
  [0.18, 0.32, 0.7, 0.022],
  [0.33, 0.14, 0.32, 0.03],
  [-0.1, 0.16, 0.8, 0.03],
];
function whaleSculpt(): MaskSculpt {
  const E = WHALE_EYE;
  const F = frame([0, 0, 0], 0, WHALE_YAW, 0);
  /** the head block: wider at the jaw line than at the top (a tombstone from the front), the brow bulging */
  const headD = (bx: number, by: number, bz: number) => {
    const taper = 1 + 0.16 * ss3(0.45, -0.25, by);
    let d = rbox(bx / taper, by, bz, 0, 0.06, 0.18, 0.3, 0.38, 0.62, 0.21) * taper;
    // the brow overhangs the jaw: a squared battering ram, cut back underneath
    d = smin3(d, rbox(bx, by, bz, 0, 0.13, 0.66, 0.27, 0.27, 0.16, 0.12), 0.08);
    d = smax3(d, -ell3(bx, by, bz, 0, -0.55, 0.78, 0.5, 0.26, 0.3), 0.08);
    // a flat underside above the jaw
    d = smax3(d, -(by + 0.3), 0.05);
    return d;
  };
  /** the body behind the head, tapering through a low hump and the knuckles into the tail stock and flukes */
  const bodyD = (bx: number, by: number, bz: number) => {
    if (bz > 0.2) return 1e9;
    // the body: wide behind the head, tapering to the tail stock, which rises a little
    const t = ss3(-0.1, -1.75, bz);
    const cy = -0.04 + 0.12 * t * t;
    let d = ell3(bx / (1 - 0.72 * t), (by - cy) / (1 - 0.62 * t), bz, 0, 0, -0.75, 0.37, 0.41, 1.1) * (1 - 0.66 * t);
    d = smin3(d, ell3(bx, by, bz, 0, 0.27, -0.95, 0.09, 0.06, 0.2), 0.08);
    // the knuckles along the spine behind the hump
    for (let k = 0; k < 4; k++) d = smin3(d, sph(bx, by, bz, 0, 0.2 - k * 0.025, -1.15 - k * 0.1, 0.042 - k * 0.006), 0.04);
    // the flukes: broad, thin, triangular, notched in the middle, swept back and curling up at the tips
    if (bz < -1.5) {
      const fz = bz + 1.8;
      const span = 0.52 - Math.abs(fz) * 0.4;
      const ax = Math.abs(bx);
      const fy = by - 0.04 - 0.18 * (ax / 0.5) ** 2;
      const lead = -fz - 0.22 * (ax / 0.5) ** 1.5 + 0.12;
      let fl = Math.max(Math.abs(fy) - 0.025 * (1 - ax / 0.55), ax - span, -lead, lead - 0.24 + 0.08 * ss3(0.06, 0.0, ax));
      fl = Math.max(fl, -(len2(bx, bz + 2.02) - 0.05));
      d = smin3(d, fl, 0.05);
    }
    return d;
  };
  /** the small paddle fin (left; the right one is hidden) */
  const finF = frame([0.36, -0.3, -0.28], 0.3, -0.5, -0.5);
  const finD = (bx: number, by: number, bz: number) => {
    if (bx < 0.2 || by > -0.1) return 1e9;
    const q = local(finF, Math.abs(bx), by, bz);
    return ell3(q[0], q[1], q[2], 0, 0, 0, 0.1, 0.03, 0.16);
  };
  /** the narrow underslung lower jaw */
  const jawD = (bx: number, by: number, bz: number) => {
    if (by > -0.2 || bz < -0.3) return 1e9;
    const w = 0.055 + 0.06 * ss3(0.55, -0.1, bz);
    let d = smax3(cap(bx, by, bz, 0, -0.37, -0.12, 0, -0.38, 0.58, 0.07, 0.05), Math.abs(bx) - w, 0.03);
    d = smin3(d, ell3(bx, by, bz, 0, -0.36, -0.12, 0.17, 0.08, 0.14), 0.06);
    return d;
  };
  /** conical teeth along both sides of the jaw, pointing up into the upper jaw's sockets */
  const teethD = (bx: number, by: number, bz: number) => {
    if (by < -0.36 || by > -0.24 || bz < 0.0 || bz > 0.58 || Math.abs(bx) > 0.1) return 1e9;
    const k = Math.round((bz - 0.04) / 0.052);
    if (k < 0 || k > 10) return 1e9;
    const tz = 0.04 + k * 0.052;
    const w = 0.04 + 0.025 * ss3(0.55, 0.05, tz);
    const tx = Math.abs(bx) - w;
    return cap(tx, by, bz, 0, -0.335, tz, 0, -0.302, tz + 0.004, 0.012, 0.003);
  };
  const blowS = new Stroke([
    [-0.16, 0.43, 0.74, 0.012],
    [-0.13, 0.44, 0.77, 0.014],
    [-0.15, 0.45, 0.8, 0.012],
    [-0.12, 0.44, 0.83, 0.008],
  ]);
  const sdf = (x: number, y: number, z: number) => {
    const q = local(F, x, y, z);
    const bx = q[0];
    const by = q[1];
    const bz = q[2];
    let d = headD(bx, by, bz);
    d = smin3(d, bodyD(bx, by, bz), 0.2);
    // prune wrinkles: rings around the body behind the head
    if (bz < 0.1 && Math.abs(d) < 0.03) {
      // irregular crinkles, mostly running round the body (the prune skin of a sperm whale)
      const w = Math.sin(bz * 48 + 5 * vn3(bx * 5, by * 5, bz * 1.5)) * 0.6 + (vn3(bx * 22, by * 22, bz * 9) - 0.5) * 0.8;
      d += 0.007 * ss3(0.1, -0.25, bz) * w;
    }
    d = smin3(d, finD(bx, by, bz), 0.05);
    // the jaw is its own piece: a gap all along it (so it drops cleanly), joined only at the corner
    const jd = jawD(bx, by, bz);
    const corner = ss3(-0.02, -0.12, bz);
    d = smax3(d, -(jd - 0.016 * (1 - corner)), 0.006);
    d = corner > 0.5 ? smin3(d, jd, 0.04) : Math.min(d, jd);
    d = Math.min(d, teethD(bx, by, bz));
    // the blowhole (front, left), squid-sucker rings, the eye in its fold
    d = smax3(d, -blowS.d(bx, by, bz), 0.006);
    if (Math.abs(d) < 0.02) {
      for (const [sx, sy, sz, r] of WHALE_SUCKERS) {
        const dd = Math.abs(len3(bx - sx, by - sy, bz - sz) - r) - 0.004;
        if (dd < 0.006) d += 0.003 * (1 - dd / 0.006);
      }
    }
    const [ex, ey, ez] = WH.eye;
    // the eye: small and deep-set in a fold of skin
    d = smin3(d, ell3(bx, by, bz, ex - 0.03, ey + 0.01, ez, 0.06, 0.055, 0.075), 0.03);
    d = smax3(d, -sph(bx, by, bz, ex - 0.005, ey, ez, 0.036), 0.012);
    d = Math.min(d, sph(bx, by, bz, ex - 0.012, ey, ez, 0.025));
    return d;
  };
  return {
    sdf,
    min: [-2.0, -0.62, -1.3],
    max: [2.0, 0.62, 1.3],
    cell: 0.0115,
    paint(x, y, z, _nx, _ny, _nz, o) {
      const q = local(F, x, y, z);
      const bx = q[0];
      const by = q[1];
      const bz = q[2];
      const [ex, ey, ez] = WH.eye;
      o[P_EYE] = inside(sph(bx, by, bz, ex - 0.012, ey, ez, 0.025) - 0.004, 0.008);
      o[P_GILT] = inside(teethD(bx, by, bz) - 0.003, 0.006);
      // white lips and jaw lining, pale squid scars and scratches
      let pale = inside(jawD(bx, by, bz) - 0.004, 0.01) * ss3(-0.33, -0.31, by);
      pale = Math.max(pale, ss3(-0.25, -0.31, by) * inside(headD(bx, by, bz) - 0.01, 0.02) * ss3(0.0, 0.1, bz));
      for (const [sx, sy, sz, r] of WHALE_SUCKERS) pale = Math.max(pale, 0.7 * inside(Math.abs(len3(bx - sx, by - sy, bz - sz) - r) - 0.005, 0.004));
      // scratches: clusters of fine parallel lines (rakes from other whales' teeth)
      const patch = ss3(0.6, 0.7, vn3(bx * 2.6 + 4, by * 2.6, bz * 2.6));
      const ln = Math.abs(((by * 0.8 + bz * 0.6) * 60 + vn3(bx * 6, by * 6, bz * 6) * 3) % 1 - 0.5);
      pale = Math.max(pale, 0.55 * patch * ss3(0.07, 0.02, ln) * ss3(-0.3, 0.0, bz));
      o[P_SEC] = pale * (1 - o[P_GILT]);
      o[P_INLAY] = inside(blowS.d(bx, by, bz) - 0.004, 0.006);
      // the roof of the mouth (hidden by the jaw until it drops): it glows with the god's light
      o[P_MOUTH] = ss3(-0.27, -0.3, by) * ss3(0.14, 0.08, Math.abs(bx)) * ss3(-0.12, 0.0, bz) * ss3(0.6, 0.5, bz) * (jawD(bx, by, bz) > 0.01 ? 1 : 0);
      // engraving: contour lines running round the head and along the body (scrimshaw)
      o[P_FLOW1] = bz * 1.0 + 0.02 * Math.sin(by * 8);
      o[P_FLOW2] = by * 1.0 + 0.012 * (fbm3(bx * 4, by * 4, bz * 4, 2) - 0.5);
      o[P_FMIX] = ss3(0.15, 0.45, bz);
      // the jaw (and its teeth) drop for the laugh
      o[P_JAW] = jawD(bx, by, bz) < 0.02 || teethD(bx, by, bz) < 0.012 ? ss3(-0.29, -0.31, by) : 0;
    },
  };
}
export const whale3: Mask3D = {
  id: 'whale',
  sculpt: whaleSculpt,
  eye: WHALE_EYE,
  jaw: { x: WHALE_HINGE_M[0], hinge: WHALE_HINGE_M[1], z: WHALE_HINGE_M[2], yaw: WHALE_YAW, max: 0.5 },
  mouth: { y: -0.32, z: 0.4 },
  top: 1.0,
  chainX: 0.45,
  look: { kind: 3, keyCol: 0xf0f2ff, base: 0x7c8088, base2: 0xd6d2c6, inlay: 0x05070a, gild: 0xe8dcc0, ink: 0x0c1016, ink2: 0x3c3a36, freq: 70, lineK: 0.45, lineW: 0.3, gloss: 0.18, shin: 30, rimK: 1.0, crevK: 0.0, bump: 0, rigK: 0.02, keyK: 1.6, wear: 0.5, giltHi: 0.0, tool: 0.9, belly: 0.55 },
};

// ---------------------------------------------------------------- 3D bacteria
// A rod-shaped bacterium (a bacillus, like E. coli) as a coloured micrograph
// would show it: a glassy capsule whose insides show through the membrane (the
// tangled nucleoid, ribosome specks, storage granules: the shader's interior
// march), furred all over with short pili, and the long flagella swept back
// into one twisting bundle behind it, the way a swimming bacterium trails them.
// Its face sits in the membrane: two sunken eye vesicles and a fold of a mouth.
const BACT_EYE: MaskEye = { x: 0.2, y: 0.12, z: 0.3, r: 0.075, yaw: 0.0, tilt: -0.1, aspect: 0.55, pupil: 1 };
function bacteriaSculpt(): MaskSculpt {
  const E = BACT_EYE;
  const ZF = 1.1;
  const cellD = (x: number, y: number, z: number) => cap(x, y, z * ZF, -0.5, 0.02, -0.02 * ZF, 0.5, 0.02, -0.02 * ZF, 0.56, 0.56) / ZF;
  const sdf = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    let d = cellD(x, y, z);
    // the membrane's slow wrinkles
    if (Math.abs(d) < 0.03) d += 0.005 * Math.sin(x * 19 + 2.0 * vn3(x * 3, y * 3, z * 3) * 3) * Math.sin(y * 15 + z * 8);
    // no drawn face: the eyes are two inclusions glowing inside the cell (the shader draws
    // them through the membrane); the membrane only puckers faintly over them
    d -= 0.012 * Math.exp(-((ax - E.x) ** 2 + (y - E.y) ** 2) * 60) * ss3(0.2, 0.45, z);
    return d;
  };
  /** a point on the cell's surface in direction (from the axis) at x, angle round the x axis */
  const onCell = (xa: number, ang: number): [THREE.Vector3, THREE.Vector3] => {
    const n = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang) / ZF).normalize();
    const p = new THREE.Vector3(xa, 0.02 + n.y * 0.56, -0.02 + n.z * 0.56);
    return [p, n];
  };
  const tubes: TubeSpec[] = [];
  // pili: short fine hairs all over the cell (the fuzz a micrograph shows)
  for (let i = 0; i < 70; i++) {
    const h1 = hash1(i * 3.7 + 1);
    const h2 = hash1(i * 9.1 + 2);
    const h3 = hash1(i * 5.3 + 3);
    let p: THREE.Vector3;
    let n: THREE.Vector3;
    if (h3 < 0.18) {
      // on the rounded ends
      const sx = h3 < 0.09 ? 1 : -1;
      const a = h1 * Math.PI * 2;
      const b = 0.2 + h2 * 1.2;
      n = new THREE.Vector3(sx * Math.cos(b), Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a) / ZF).normalize();
      p = new THREE.Vector3(sx * 0.5 + n.x * 0.56, 0.02 + n.y * 0.56, -0.02 + n.z * 0.56);
    } else {
      [p, n] = onCell(-0.5 + h1, h2 * Math.PI * 2);
    }
    // skip the face
    if (n.z > 0.55 && Math.abs(p.x) < 0.45 && p.y > -0.4 && p.y < 0.35) continue;
    const L = 0.1 + 0.08 * h3;
    const bend = new THREE.Vector3(h2 - 0.5, h1 - 0.5, h3 - 0.5).multiplyScalar(0.05);
    const a1 = p.clone().addScaledVector(n, L * 0.5).add(bend);
    const a2 = p.clone().addScaledVector(n, L).addScaledVector(bend, 2.2);
    tubes.push({ pts: [[p.x, p.y, p.z], [a1.x, a1.y, a1.z], [a2.x, a2.y, a2.z]], r0: 0.0065, r1: 0.0022, paint: paintRow({ [P_SEC]: 1, [P_GILT]: 0.3 }), wave: h1 * 6, flowAlong: true, seg: 6, radial: 4 });
  }
  // flagella: long whips from all round the back half, sweeping into one twisting bundle trailing right and back
  const bundleDir = new THREE.Vector3(0.88, -0.22, -0.42).normalize();
  const bundleO = new THREE.Vector3(0.85, -0.05, -0.25);
  const FL = 9;
  for (let k = 0; k < FL; k++) {
    const h = hash1(k * 4.1 + 7);
    const [root, n] = onCell(-0.2 + 0.7 * h, (k / FL) * Math.PI * 2 + 0.4);
    const pts: V3[] = [];
    const L = 0.85 + 0.2 * hash1(k * 2.3);
    const seed = k * 0.7;
    const side = new THREE.Vector3().crossVectors(bundleDir, new THREE.Vector3(0, 0, 1)).normalize();
    const up = new THREE.Vector3().crossVectors(bundleDir, side).normalize();
    for (let i = 0; i <= 44; i++) {
      const u = i / 44;
      // leave the cell along its normal, then join the bundle and twist with it
      const join = ss3(0.0, 0.35, u);
      const free = root.clone().addScaledVector(n, 0.05 + 0.25 * u);
      const s = u * L;
      const a = (s / 0.26) * Math.PI * 2 + seed;
      const amp = 0.05 * Math.min(1, u * 4);
      const inB = bundleO.clone().addScaledVector(bundleDir, s * 0.9).addScaledVector(side, Math.cos(a) * amp + 0.025 * Math.cos(seed * 3)).addScaledVector(up, Math.sin(a) * amp + 0.025 * Math.sin(seed * 3));
      const q = free.lerp(inB, join);
      pts.push([q.x, q.y, q.z]);
    }
    tubes.push({ pts, r0: 0.016, r1: 0.005, paint: paintRow({ [P_SEC]: 1, [P_GILT]: 0.1 }), wave: seed, flowAlong: true, seg: 90, radial: 6, taper: 0.8 });
  }
  return {
    sdf,
    min: [-0.86, -0.68, -0.66],
    max: [0.86, 0.72, 0.66],
    cell: 0.0105,
    tubes,
    paint(x, y, z, _nx, _ny, _nz, o) {
      const ax = Math.abs(x);
      o[P_AUX] = 1;
      o[P_FLOW1] = slice(x, y, z);
      // hoops round the rod, like the cell wall's
      o[P_FLOW2] = x * 0.7;
      o[P_FMIX] = 0.7;
    },
  };
}
export const bacteria3: Mask3D = {
  id: 'bacteria',
  sculpt: bacteriaSculpt,
  eye: BACT_EYE,
  jaw: { hinge: -0.26, z: 0.0, max: 0.36 },
  mouth: { y: -0.26, z: 0.48 },
  top: 1.0,
  chainX: 0.45,
  wave: 0.03,
  look: { kind: 4, keyCol: 0xf0fbff, base: 0x06302c, base2: 0x7ff6e2, inlay: 0x02100e, gild: 0xc8a050, ink: 0x9ff2e2, freq: 60, lineK: 0.25, lineW: 0.3, gloss: 1.1, shin: 90, rimK: 0.7, crevK: 0.0, bump: 0.001, rigK: 0.02, keyK: 0.9, wear: 0.15, giltHi: 0.0, tool: 0 },
};

// ---------------------------------------------------------------- 3D smallpox
// The variola virion as an electron micrograph would show it: a rounded brick
// (about 300 × 250 × 200 nanometres in life) whose surface is a mulberry of short,
// rope-like surface tubules lying in loose crossing rows. Not a spiky ball.
// The god's face stays half-hidden in it: two deep pits where the tubules part,
// the eyes glowing at their bottoms, and a long grin that opens on the laugh
// onto the virion's own core (its dumbbell-shaped DNA core, glowing inside).
const SMALLPOX_EYE: MaskEye = { x: 0.22, y: 0.26, z: 0.39, r: 0.046, yaw: 0.1, tilt: -0.3, aspect: 0.75, pupil: 2 };
/** the brick's half-extents and corner rounding */
const POX_BOX: [number, number, number, number] = [0.62, 0.8, 0.5, 0.3];
function smallpoxSculpt(): MaskSculpt {
  const E = SMALLPOX_EYE;
  const [hx, hy, hz, rr] = POX_BOX;
  /** the grin: a crack along a sly curve, jagged like split wood */
  const tri = (u: number) => Math.abs(u - Math.floor(u) - 0.5) * 2 - 0.5;
  // (x signed: the crack runs lopsided, its right corner hitched up in a sneer)
  const mouthY = (x: number) => -0.2 + 0.07 * (Math.abs(x) / 0.4) ** 2 + 0.06 * ss3(0.05, 0.4, x) + 0.016 * tri(x * 9.5 + 0.25) + 0.006 * tri(x * 31);
  /** the capsid: a rounded brick, its faces gently domed */
  const capsid = (ax: number, y: number, z: number) => smin3(rbox(ax, y, z, 0, 0, 0, hx, hy, hz, rr), ell3(ax, y, z, 0, 0, 0, hx * 0.95, hy * 0.95, hz * 1.12), 0.18);
  /**
   * The surface tubules: short twisted strands, one per cell of a jittered grid on the
   * face's plane (the brick face the point lies over), each turned by a smooth
   * orientation field so neighbours run in loose rows that cross at patch borders.
   * Returns the height (0..1) of the strand layer at a point.
   */
  /** each tubule cell's strand, computed once: [h1, h2, centre u, centre v, cos, sin] */
  const TUB = new Map<number, Float64Array>();
  const C = 0.075;
  const tubCell = (ci: number, cj: number, side: number) => {
    const key = (ci + 512) * 4096 + (cj + 512) * 4 + side;
    let T = TUB.get(key);
    if (!T) {
      const h1 = hash1(ci * 37.1 + cj * 11.3 + side * 5.1);
      const h2 = hash1(ci * 7.7 + cj * 3.9 + side * 2.3);
      const cx = (ci + 0.5) * C + (h1 - 0.5) * 0.03;
      const cy = (cj + 0.5) * C + (h2 - 0.5) * 0.03;
      // the row direction: smooth over the face, in patches; each strand a little off it
      const ang = vn3(cx * 2.6 + side * 3, cy * 2.6, 1.7) * 5.5 + (h1 - 0.5) * 0.5;
      T = Float64Array.of(h1, h2, cx, cy, Math.cos(ang), Math.sin(ang));
      TUB.set(key, T);
    }
    return T;
  };
  const tubules = (x: number, y: number, z: number) => {
    const qx = Math.abs(x) / hx;
    const qy = Math.abs(y) / hy;
    const qz = Math.abs(z) / hz;
    let u: number;
    let v: number;
    let w: number;
    if (qz >= qx && qz >= qy) {
      u = x;
      v = y;
      w = z;
    } else if (qx >= qy) {
      u = z;
      v = y;
      w = x;
    } else {
      u = x;
      v = z;
      w = y;
    }
    let best = 0;
    const ci0 = Math.floor(u / C);
    const cj0 = Math.floor(v / C);
    const side = w > 0 ? 1 : 2;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const ci = ci0 + a;
        const cj = cj0 + b;
        const T = tubCell(ci, cj, side);
        const h1 = T[0];
        const h2 = T[1];
        const cx = T[2];
        const cy = T[3];
        const ca = T[4];
        const sa = T[5];
        const du = u - cx;
        const dv = v - cy;
        const along = du * ca + dv * sa;
        // a gentle bend along the strand
        const across = -du * sa + dv * ca - 0.12 * along * along / C;
        const L = 0.012 + 0.018 * h2;
        const dd = len2(Math.max(Math.abs(along) - L, 0), across);
        // a rope: the strand's radius beads along its length
        // a carved ridge: a sharp crest, knotted along its length
        // a knot: a short, fat, rounded drupelet with a firm crest
        const rad = 0.036 * (0.85 + 0.15 * h1);
        const k = sat3(1 - dd / rad);
        best = Math.max(best, Math.sqrt(k * (2 - k)) * (0.8 + 0.2 * k));
      }
    return best;
  };
  /** where the tubules part (the eye pits and round the grin) */
  const faceClear = (ax: number, y: number, x = ax) => {
    const de = len2(ax - E.x, (y - E.y) * 1.1) - 0.09;
    const dm = Math.abs(y - mouthY(x)) - 0.05;
    return ss3(0.0, 0.05, Math.min(de, ax < 0.46 ? dm : 1));
  };
  const slotD = (ax: number, y: number, z: number, x = ax) => Math.min(ell3(ax, y - mouthY(x), z, 0, 0, 0.5, 0.38, 0.012 + 0.008 * ss3(0.3, 0.0, ax), 0.24), ell3(ax, y, z, 0, -0.25, 0.28, 0.3, 0.09, 0.18));
  /** hairline cracks running on from the grin's corners and up from its middle */
  const hairS = [
    new Stroke([[0.37, -0.07, 0.5, 0.007], [0.45, 0.0, 0.47, 0.006], [0.5, 0.08, 0.42, 0.004], [0.53, 0.14, 0.38, 0.002]]),
    new Stroke([[0.36, -0.09, 0.5, 0.006], [0.43, -0.2, 0.48, 0.005], [0.46, -0.34, 0.44, 0.003], [0.44, -0.5, 0.42, 0.002]]),
  ];
  const hairD = (ax: number, y: number, z: number) => Math.min(hairS[0].d(ax, y, z, 0.02), hairS[1].d(ax, y, z, 0.02));
  const sdf = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    let d = capsid(ax, y, z);
    // brows: a heavier ridge of strands over each pit
    d = smin3(d, cap(ax, y, z, 0.08, 0.34, 0.5, 0.4, 0.33, 0.44, 0.05, 0.035), 0.06);
    // (no knots inside the mouth's cave: it shows only a dark ember glow when the crack opens)
    if (Math.abs(d) < 0.06 && slotD(ax, y, z, x) > 0.03) d -= 0.036 * tubules(x, y, z) * faceClear(ax, y, x) * (1 - 0.6 * ss3(0.06, 0.0, hairD(ax, y, z)));
    // the eye pits: deep, through the strand layer
    // the eyes: holes bored deep into the capsid, an ember at the bottom of each
    d = smax3(d, -Math.max(len2(ax - E.x, (y - E.y) * 1.15) - 0.068 + 0.01 * ss3(0.52, 0.36, z), -(z - E.z + 0.01)), 0.012);
    d = smax3(d, -slotD(ax, y, z, x), 0.008);
    d = smax3(d, -hairD(ax, y, z), 0.004);
    d = Math.min(d, sph(ax, y, z, E.x, E.y, E.z, E.r));
    return d;
  };
  return {
    sdf,
    min: [-0.78, -0.96, -0.68],
    max: [0.78, 0.96, 0.68],
    cell: 0.0098,
    paint(x, y, z, _nx, _ny, _nz, o) {
      const ax = Math.abs(x);
      o[P_EYE] = inside(sph(ax, y, z, E.x, E.y, E.z, E.r) - 0.004, 0.008);
      const tb = tubules(x, y, z) * faceClear(ax, y, x);
      // the strands are the pale gold; the membrane between them the dark ochre ground
      o[P_SEC] = ss3(0.2, 0.7, tb);
      // the socket walls glow deep down (the ember's light)
      o[P_AUX] = ss3(0.075, 0.05, len2(ax - E.x, (y - E.y) * 1.15)) * ss3(E.z + 0.12, E.z, z);
      // the cracks are black
      // the crack's lips are black lacquer (no gold leaf catches on them in the laugh close-up)
      const lip = ss3(0.05, 0.03, Math.abs(y - mouthY(x))) * ss3(0.46, 0.4, ax) * ss3(0.38, 0.44, z);
      o[P_INLAY] = Math.max(inside(hairD(ax, y, z) - 0.004, 0.006), lip, Math.abs(slotD(ax, y, z, x)) < 0.01 && z > 0.42 ? 1 : 0, ss3(0.085, 0.07, len2(ax - E.x, (y - E.y) * 1.15)) * (1 - o[P_EYE]));
      // the whole cave behind the crack is the mouth (dark, the ember deep inside)
      o[P_MOUTH] = slotD(ax, y, z, x) < 0.014 && z < 0.47 ? ss3(0.47, 0.4, z) : 0;
      // engraving: contours round the brick; along the strands
      o[P_FLOW1] = slice(x, y, z);
      o[P_FLOW2] = 0;
      o[P_JAW] = ss3(mouthY(x) - 0.004, mouthY(x) - 0.035, y) * ss3(0.56, 0.44, ax) * ss3(-0.15, 0.1, z);
      // the band that stretches as the jaw drops (part jaw, part skull) is the crack's dark wall:
      // no gold leaf or gloss catches on it (it read as two gilt blocks in the 52.8 s close-up)
      const jw = o[P_JAW];
      o[P_MOUTH] = Math.max(o[P_MOUTH], ss3(0.0, 0.15, jw * (1 - jw) * 4));
    },
  };
}
export const smallpox3: Mask3D = {
  id: 'smallpox',
  sculpt: smallpoxSculpt,
  eye: SMALLPOX_EYE,
  jaw: { hinge: -0.16, z: -0.12, max: 0.42 },
  mouth: { y: -0.2, z: 0.5 },
  top: 1.0,
  chainX: 0.4,
  look: { kind: 5, keyCol: 0xfff2e2, base: 0x7a5214, base2: 0xa8781e, inlay: 0x0c0802, gild: 0xd2a040, ink: 0x140a02, ink2: 0x1e1204, freq: 90, lineK: 0.4, lineW: 0.25, gloss: 0.6, shin: 60, rimK: 0.9, crevK: 0.0, bump: 0, rigK: 0.02, keyK: 1.0, wear: 0.6, giltHi: 0.75, tool: 0.5 },
};

// ---------------------------------------------------------------- 3D human (ch3 / outro: we take the gods' seats)
// A porcelain cast of a classical face, made as a mask: a shell open at the back
// with a rolled rim. Greek proportions: the straight nose running on from the
// brow, almond eyes under heavy lids with blank, carved irises (a statue's eyes),
// full lips just parted, a firm chin. Calm and a little smug: we are the gods now.
/**
 * the human mask's porcelain and its own key lamp (sweep 10 round 3). They were cool grey (0xc4c8ce) under a blue key
 * (0xa9bde4), so under the cube's light the masks read as pale-blue severed heads, the colour the film has just made
 * mean the AI (critic3 defect 4). Warm ivory porcelain and a candle-warm key keep them ours: human, and calm. The cube
 * still lights them from below in the outro (outro.ts PEER_SRC), so they still read as lit by the AI's move.
 */
const HUMAN_TONE = { base: 0xdccdb2, keyCol: 0xe6c9a0 };
/**
 * THE HUMAN-GODS' MASKS AS CARVED THINGS (sweep 10 round 4; critic4 defect 3: bare floating faces with no edge, no back
 * and no name, flesh at 155, silver at 187, cream at 204, skulls from above in 9:16). `?hmask=0` on the URL shows the
 * porcelain shell as it was. On, each is one more mask of the gods' own set (carved wood, lacquer, gold leaf), built as
 * an oscillum: the face carved in relief on an oval board, hung from two brass straps.
 *   HUMAN_PLAQUE  the board behind the face: half width `rx`, half height `ry`, centre height `cy`, its plane `z` and
 *                 half thickness `thick` (m, mask units), the gilt bead round its edge (`bead` = its radius). The board
 *                 closes the back (no hollow shell from behind or above); its ground is black lacquer.
 *   HUMAN_STRAP   the two brass straps up to the chains: `x` (the chains' x: keep it = human3.chainX), radius `r`, from
 *                 the board's top edge up to `top` (keep it >= human3.top so they reach the chains).
 *   HUMAN_LIDS    the eyes are closed lids, carved (no socket to shade black, no blank eyeball, no pupil): `swell` = how
 *                 far the lid stands off the eyeball (m), `socket` = the socket's depth (1 = the porcelain mask's).
 *                 The lash line is drawn in the shader (heroes/ay-masks.ts, LASH).
 *   HUMAN_CARVED_LOOK  the one material, in every shot: a gold-ochre lacquer over red bole, gold leaf on the high points
 *                 (`giltHi`), rubbed on the ridges (`wear`), gouge marks (`tool`), a soft polish (`gloss`), and its own
 *                 warm key (`keyCol`, `keyK`). The fill that shows it in the dark is HUMAN_FILL (warm, was a cold blue).
 */
export const HUMAN_CARVED = typeof location === 'undefined' || new URLSearchParams(location.search).get('hmask') !== '0';
const HUMAN_PLAQUE = { rx: 0.55, ry: 0.83, cy: -0.06, z: -0.03, thick: 0.03, bead: 0.036 };
const HUMAN_STRAP = { x: 0.3, r: 0.02, top: 0.93 };
const HUMAN_LIDS = { swell: 0.016, socket: 0.55 };
const HUMAN_CARVED_LOOK = { base: 0xc8ab6a, under: 0x6a3a1c, gild: 0xe2bd6c, inlay: 0x0b0806, keyCol: 0xffeccc, keyK: 1.25, gloss: 0.32, shin: 38, wear: 0.14, giltHi: 0.3, tool: 0.45, belly: 0.35, rigK: 0.3 };
/** the fill that shows a human mask in the dark, x its `light` (godtable.ts): warm and neutral for the carved masks */
export const HUMAN_FILL: V3 = HUMAN_CARVED ? [0.16, 0.145, 0.12] : [0.11, 0.16, 0.3];
const HUMAN_EYE: MaskEye = { x: 0.185, y: 0.08, z: 0.325, r: 0.062, yaw: 0.2, tilt: -0.04, aspect: 0.26, pupil: 3 };
/** the human mask's nose bridge: its rounding (mask units; sweep 7: it was a knife edge) */
const NOSE_ROUND = 0.014;
function humanSculpt(): MaskSculpt {
  const E = HUMAN_EYE;
  // a closed mouth with the faint upturned corners of an archaic smile
  const mouthY = (ax: number) => -0.37 + 0.032 * (ax / 0.12) ** 2;
  /** the solid face before it is hollowed */
  const face = (ax: number, y: number, z: number) => {
    // the oval of the face and the dome of the brow
    let d = ell3(ax, y, z, 0, -0.06, 0.0, 0.42, 0.7, 0.42);
    d = smin3(d, ell3(ax, y, z, 0, 0.3, 0.04, 0.43, 0.3, 0.38), 0.16);
    // brow ridge, cheekbones, the jaw's planes
    d = smin3(d, cap(ax, y, z, 0.05, 0.215, 0.39, 0.3, 0.205, 0.32, 0.04, 0.03), 0.08);
    d = smin3(d, ell3(ax, y, z, 0.25, -0.04, 0.26, 0.17, 0.15, 0.13), 0.12);
    d = smin3(d, ell3(ax, y, z, 0.19, -0.2, 0.24, 0.14, 0.17, 0.13), 0.14);
    d = smin3(d, ell3(ax, y, z, 0.17, -0.42, 0.16, 0.125, 0.15, 0.16), 0.12);
    // eye sockets
    {
      const k = HUMAN_CARVED ? HUMAN_LIDS.socket : 1;
      d = smax3(d, -ell3(ax, y, z, E.x, E.y + 0.005, 0.45, 0.13, 0.075 * (0.6 + 0.4 * k), 0.12 * k), 0.07);
    }
    // the Greek nose: one straight line from the brow, a narrow bridge, the tip and wings
    {
      const t = sat3((0.26 - y) / 0.4);
      // (the bridge is rounded over NOSE_ROUND: a bare |x| here made a knife-edge crease that glinted as a jagged line at a close)
      const bx = Math.sqrt(ax * ax + NOSE_ROUND * NOSE_ROUND) - NOSE_ROUND;
      const nose = Math.max(bx * (2.1 - 0.7 * t) + (z - (0.41 + 0.15 * t)) * 0.9, -(z - 0.28), y - 0.27, -0.16 - y);
      d = smin3(d, nose, 0.035);
      d = smin3(d, ell3(ax, y, z, 0, -0.135, 0.535, 0.045, 0.035, 0.04), 0.03);
      d = smin3(d, ell3(ax, y, z, 0.052, -0.165, 0.475, 0.04, 0.03, 0.035), 0.03);
      d = smax3(d, -ell3(ax, y, z, 0.03, -0.19, 0.5, 0.018, 0.01, 0.025), 0.008);
    }
    // lips: the bow of the upper lip, the fuller lower lip, a little parted; the philtrum
    // lips: full but quiet, blended into the face (bulging lips read as an open mouth from below)
    d = smin3(d, ell3(ax, y, z, 0, -0.35, 0.405, 0.115, 0.026, 0.034), 0.06);
    d = smin3(d, ell3(ax, y, z, 0, -0.39, 0.4, 0.095, 0.026, 0.034), 0.06);
    d = smax3(d, -cap(ax, y, z, 0, -0.245, 0.5, 0, -0.29, 0.488, 0.006, 0.006), 0.012);
    // the chin
    d = smin3(d, ell3(ax, y, z, 0, -0.53, 0.33, 0.13, 0.11, 0.09), 0.18);
    return d;
  };
  /** the rolled rim round the shell's cut edge (the back) */
  const rimD = (ax: number, y: number, z: number) => {
    const f = face(ax, y, z);
    if (Math.abs(f) > 0.12) return 1e9;
    return len2(f + 0.03, z + 0.02) - 0.042;
  };
  const slotD = (ax: number, y: number, z: number) => Math.min(ell3(ax, y - mouthY(ax), z, 0, 0, 0.46, 0.105, 0.0015, 0.1), ell3(ax, y, z, 0, -0.38, 0.33, 0.1, 0.05, 0.1));
  const PL = HUMAN_PLAQUE;
  /** metres outside the board's oval edge (negative inside; an under-estimate along the long axis, which is safe) */
  const ovalD = (ax: number, y: number) => (Math.hypot(ax / PL.rx, (y - PL.cy) / PL.ry) - 1) * PL.rx;
  /** the board: a flat oval slab */
  const slabD = (ax: number, y: number, z: number) => Math.max(ovalD(ax, y), Math.abs(z - PL.z) - PL.thick);
  /** the gilt bead round the board's edge */
  const beadD = (ax: number, y: number, z: number) => len2(ovalD(ax, y) + PL.bead * 0.6, z - PL.z - PL.thick * 0.4) - PL.bead;
  /** the two straps from the board's top edge up to the chains */
  const strapY0 = PL.cy + PL.ry * Math.sqrt(Math.max(0, 1 - (HUMAN_STRAP.x / PL.rx) ** 2)) - 0.08;
  const strapD = (ax: number, y: number, z: number) => cap(ax, y, z, HUMAN_STRAP.x, strapY0, PL.z, HUMAN_STRAP.x, HUMAN_STRAP.top, PL.z, HUMAN_STRAP.r, HUMAN_STRAP.r);
  const carved = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    // the face, solid, carved in relief on the board
    let d = smax3(face(ax, y, z), -(z - PL.z), 0.02);
    d = smax3(d, -slotD(ax, y, z), 0.008);
    // closed lids: one smooth swell over each eye (the lash line is drawn in the shader)
    d = smin3(d, sph(ax, y, z, E.x, E.y - 0.004, E.z - 0.012, E.r + HUMAN_LIDS.swell), 0.03);
    d = smin3(d, slabD(ax, y, z), 0.012);
    d = smin3(d, beadD(ax, y, z), 0.012);
    return Math.min(d, strapD(ax, y, z));
  };
  const sdf = (x: number, y: number, z: number) => {
    if (HUMAN_CARVED) return carved(x, y, z);
    const ax = Math.abs(x);
    let d = face(ax, y, z);
    // hollow it into a shell open at the back, with a rolled rim
    const shell = Math.max(d, -(d + 0.06));
    d = smax3(shell, -(z + 0.02), 0.02);
    // the rolled rim: a rounded bead running round the cut edge, thicker than the shell
    d = smin3(d, rimD(ax, y, z), 0.025);
    d = smax3(d, -slotD(ax, y, z), 0.008);
    // eyes, with heavy upper lids (serene, half closed)
    d = Math.min(d, sph(ax, y, z, E.x, E.y, E.z, E.r));
    const lid = smax3(sph(ax, y, z, E.x, E.y, E.z, E.r + 0.01), -(y - E.y - 0.018 + 0.08 * (ax - E.x) ** 2), 0.01);
    d = smin3(d, lid, 0.01);
    return d;
  };
  return {
    sdf,
    min: HUMAN_CARVED ? [-0.64, -0.95, -0.12] : [-0.55, -0.82, -0.12],
    max: HUMAN_CARVED ? [0.64, 0.98, 0.66] : [0.55, 0.82, 0.66],
    cell: 0.0085,
    paint(x, y, z, _nx, _ny, nz, o) {
      const ax = Math.abs(x);
      if (HUMAN_CARVED) {
        // the board's ground and back: black lacquer; its bead and the straps: gold leaf; the face: the look's lacquer
        const fd = face(ax, y, z);
        const onFace = fd < 0.02 && z > PL.z + PL.thick * 0.5;
        const bead = beadD(ax, y, z) < 0.01 || strapD(ax, y, z) < 0.01 ? 1 : 0;
        o[P_GILT] = bead * 0.8;
        o[P_INLAY] = !bead && !onFace ? 1 : 0;
        o[P_MOUTH] = Math.abs(slotD(ax, y, z)) < 0.006 && z < 0.4 && y < -0.32 && y > -0.44 ? ss3(0.4, 0.34, z) : 0;
        o[P_FLOW1] = y * 0.9 + 0.25 * x * x + z * 0.2;
        // (the jaw swings the chin only: the board behind it stays still)
        o[P_JAW] = onFace ? ss3(mouthY(ax) - 0.002, mouthY(ax) - 0.025, y) * ss3(0.32, 0.2, ax) * ss3(0.03, 0.12, z) : 0;
        return;
      }
      const ed = sph(ax, y, z, E.x, E.y, E.z, E.r);
      o[P_EYE] = inside(ed - 0.004, 0.008) * (y < E.y + 0.02 ? 1 : 0);
      o[P_MOUTH] = Math.abs(slotD(ax, y, z)) < 0.006 && z < 0.4 && y < -0.32 && y > -0.44 ? ss3(0.4, 0.34, z) : 0;
      // the inside of the shell: black lacquer; the rolled rim: a thin line of gold leaf
      const rim = rimD(ax, y, z) < 0.008 ? 1 : 0;
      o[P_INLAY] = !rim && face(ax, y, z) < -0.025 && nz < 0.3 ? 1 : 0;
      o[P_GILT] = rim * 0.75;
      o[P_FLOW1] = y * 0.9 + 0.25 * x * x + z * 0.2;
      o[P_JAW] = ss3(mouthY(ax) - 0.002, mouthY(ax) - 0.025, y) * ss3(0.32, 0.2, ax) * ss3(-0.1, 0.05, z);
    },
  };
}
export const human3: Mask3D = {
  id: 'human',
  sculpt: humanSculpt,
  eye: HUMAN_EYE,
  jaw: { hinge: -0.34, z: 0.0, max: 0.26 },
  mouth: { y: -0.37, z: 0.45, glow: 0.6 },
  top: 0.9,
  chainX: 0.3,
  look: HUMAN_CARVED
    ? { kind: 6, carved: 1, key: [-0.5, 0.45, 0.74], keyCol: HUMAN_CARVED_LOOK.keyCol, base: HUMAN_CARVED_LOOK.base, base2: HUMAN_CARVED_LOOK.base, inlay: HUMAN_CARVED_LOOK.inlay, gild: HUMAN_CARVED_LOOK.gild, ink2: 0x2a1608, freq: 70, lineK: 0.0, lineW: 0.3, gloss: HUMAN_CARVED_LOOK.gloss, shin: HUMAN_CARVED_LOOK.shin, rimK: 0.0, crevK: 0.0, bump: 0, rigK: HUMAN_CARVED_LOOK.rigK, keyK: HUMAN_CARVED_LOOK.keyK, wear: HUMAN_CARVED_LOOK.wear, giltHi: HUMAN_CARVED_LOOK.giltHi, tool: HUMAN_CARVED_LOOK.tool, belly: HUMAN_CARVED_LOOK.belly, under: HUMAN_CARVED_LOOK.under }
    : { kind: 6, key: [-0.5, 0.45, 0.74], keyCol: HUMAN_TONE.keyCol, base: HUMAN_TONE.base, base2: HUMAN_TONE.base, inlay: 0x0c0d10, gild: 0xc8a050, ink2: 0x4a4a52, freq: 70, lineK: 0.0, lineW: 0.3, gloss: 0.22, shin: 30, rimK: 0.0, crevK: 0.0, bump: 0, rigK: 0.3, keyK: 0.75, wear: 0.0, giltHi: 0.0, tool: 0.3, belly: 0.3, under: 0x8a6a48 },
};

/** every head by id (the god table builds its masks from this) */
export const MASK3D: Record<'tiger' | 'redwood' | 'scorpion' | 'whale' | 'bacteria' | 'smallpox' | 'human', Mask3D> = {
  tiger: tiger3,
  redwood: redwood3,
  scorpion: scorpion3,
  whale: whale3,
  bacteria: bacteria3,
  smallpox: smallpox3,
  human: human3,
};
