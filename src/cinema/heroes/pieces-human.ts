import * as THREE from 'three';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, box, xform, smin, smax, type SDF, type V3 } from './pieces-sculpt.ts';
import { pieceMaterial, cached, makeRig, resetRig, boneMarker, type Built, type PieceMat, type AnchorName, type PieceParams, type Rig } from './pieces.ts';

/**
 * THE MODERN HUMAN (No. 02 "And Yet", r2 items 5 and 6): the ape-god's piece
 * once it has fully evolved. A slim, upright person of today, carved as an
 * heirloom game piece in the same family as the other gods' pieces: ivory
 * skin, a bone-porcelain shirt (buttoned collar, placket, cuffs), navy
 * trousers engraved with fine bone pinstripes, a gold-buckled belt, polished
 * black shoes on welted soles, short dark hair with a side part.
 *
 * HOW IT IS USED. You don't build it directly: `new Piece('ape')` holds both
 * figures, and the `evolve` dial decides which one shows (see withHuman()):
 *   evolve 0 … HUMAN_SWAP.from   the ape (its bones morph toward upright)
 *   HUMAN_SWAP.from … .to        the ape turns into the modern human: a seam of
 *                                Cherenkov light climbs from the feet to the
 *                                crown; below it the human, above it the ape
 *   evolve ≥ HUMAN_SWAP.to       the modern human only
 * So every caller that passes `evolve: 1` (ch1's tail, verse 2, ch2, the
 * bridge's statues, ch3, the outro) gets the modern human. ch1's run shows the
 * change happening, timed by its own `human` param (PieceParams.human, 0..1,
 * overrides the evolve dial's swap).
 *
 * The params it reads (PieceParams): time (breathing), sag, brain (the brain
 * lights as wiring under the cranium: the 'brain' anchor sits on it), glow,
 * light, holding ('tools' = a book held in the right arm; the ape's torch and
 * spear are the ape's), look (head turn, radians, + = toward the figure's left).
 *
 * BUILT TO BE EDITED.
 *   - Proportions: HUMAN_J (the joints) and the sculpt functions below
 *     (bodySculpt, headSculpt, handSculpt), every primitive commented.
 *   - Colours and finishes per region: HUMAN_LOOK (skin, shirt, trousers,
 *     hair, shoes, belt, buckle, soles). Regions come from the sculpt itself:
 *     every primitive is tagged with its region, and each vertex stores how
 *     far it is from the region boundary, so edges stay crisp at any zoom.
 *   - The stance: STANCE (contrapposto, arms, breathing).
 *   - The swap: HUMAN_SWAP (where on the evolve dial), SEAM (its light).
 *
 * Meshing: three SDF sculpts (body at 1.2 mm, head and hands at 0.6 mm, in
 * figure units), meshed once per page and cached, skinned to one 17-bone rig.
 */

// ====================================================================== tuning

/** the ape → human swap, on the evolve dial (ch1's run reaches evolve 1 on the Moon square) */
export const HUMAN_SWAP = { from: 0.72, to: 0.97 };
/** the swap's seam of light: colour (linear HDR), half-width (figure units), how far the seam waves */
export const SEAM = { color: [0.55, 1.1, 3.2] as [number, number, number], width: 0.0035, wave: 0.004 };
/** the standing pose (radians): weight on the right leg, a relaxed free knee, arms loose, a slow breath */
export const STANCE = { headScale: 1.08, neckDrop: 0.0035, hipTilt: -0.03, chestTilt: 0.04, freeKnee: 0.09, armOut: 0.035, elbow: 0.16, wrist: 0.06, headTurn: 0.05, headTilt: 0.02, breath: 0.008, breathRate: 1.5 };

/** the surface regions the sculpt is tagged with (order = the shader's weight channels) */
const REGIONS = ['skin', 'shirt', 'trousers', 'hair', 'shoe', 'belt', 'gold', 'sole'] as const;
type Region = (typeof REGIONS)[number];

interface Look {
  /** base colour (sRGB hex) */
  color: number;
  rough: number;
  metal?: number;
  /** clearcoat (glaze / polish) 0..1 */
  coat?: number;
  /** cloth sheen 0..1 */
  sheen?: number;
  /** colour gathered in crevices, and how much */
  cavity: number;
  cavityAmt: number;
  /** inlay colour of the region's engraving (pinstripes, hair grooves), and how much */
  ink?: number;
  inkAmt?: number;
  /** depth of the region's carved pattern (× the base depth) */
  depth?: number;
  /** how much of the piece's glow rim the region takes (default 1): low on dark cloth, or the rim reads as gold trim */
  glow?: number;
}
/** colours and finishes per region: the human's whole palette */
export const HUMAN_LOOK: Record<Region, Look> = {
  skin: { color: 0xeed6c4, rough: 0.5, coat: 0.18, sheen: 0.25, cavity: 0x9a6a4a, cavityAmt: 0.22 },
  // (sweep 7, fifth pass: a pale blue oxford, matte cloth with a sheen; the warm cream with a clear-coat glaze it was read
  //  as bare skin under the river shot's warm key, worst in 9:16's soft over-the-shoulder at 96.6)
  shirt: { color: 0xcfd9e8, rough: 0.6, coat: 0.08, sheen: 0.6, cavity: 0x4a5566, cavityAmt: 0.3, depth: 0.6 },
  trousers: { color: 0x1d2333, rough: 0.46, coat: 0.3, sheen: 0.55, cavity: 0x04060b, cavityAmt: 0.55, ink: 0xa9b0c0, inkAmt: 0.32, depth: 0.7, glow: 0.25 },
  hair: { color: 0x261810, rough: 0.42, coat: 0.3, sheen: 0.35, cavity: 0x0a0604, cavityAmt: 0.6, ink: 0x0a0604, inkAmt: 0.35, depth: 1.0, glow: 0.4 },
  shoe: { color: 0x17100b, rough: 0.16, coat: 1.0, cavity: 0x000000, cavityAmt: 0.5, glow: 0.25 },
  belt: { color: 0x3b2416, rough: 0.34, coat: 0.6, cavity: 0x0a0604, cavityAmt: 0.5, glow: 0.3 },
  gold: { color: 0xd9a84e, rough: 0.22, metal: 1, cavity: 0x2a1c08, cavityAmt: 0.6 },
  sole: { color: 0x0c0907, rough: 0.5, coat: 0.25, cavity: 0x000000, cavityAmt: 0.3, glow: 0.25 },
};

/**
 * THE CAST LOOK (sweep 10, round 3): the human as a cast-metal game piece of the same set as the gods' gold pieces (the
 * tiger, the ape's base), not a painted doll. One alloy all over, patinated darker where the cloth and the hair are, a
 * dark patina in every recess, soft worn highlights; the face plain: no painted eye, lash, lip or blush, only a small
 * inlaid dot for each eye. `?cast=0` on the URL shows the painted figure (HUMAN_LOOK and the face paint below) as before.
 *   metal / rough   each region's alloy (sRGB) and how polished it is (lower = brighter, tighter highlights): gold skin,
 *                   a silver shirt (one gold all over read as a bare chest), dark bronze trousers, hair and shoes
 *   metalK          how metallic (1 = bare polished metal, all reflection: the face went dark and red in the hall's
 *                   candlelight; lower leaves a soft body colour, like gilt gone satin with handling)
 *   patina          the dark in the recesses (folds, seams, the hair's grooves: the set's own bronze patina) and how much
 *                   of it; `patinaSkin` on the face and hands (more than ~0.35 hollows the eyes)
 *   coat            the polish left on the metal (the soft worn highlight on the brow, nose and cheekbones)
 *   eyeDot          the inlaid eye: its colour, how dark (0 = a blank cast eye), its radius (x the iris)
 *   brow, lash      how much of the brow's and the lid's line stays, as a tooled line in the patina's colour (0 = none)
 *   env             the hall's reflections on the metal (x the piece material's own)
 */
export const CAST = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('cast') !== '0',
  metal: { skin: 0xe8c880, shirt: 0xdcd8cc, trousers: 0x4a3c30, hair: 0x3c2a16, shoe: 0x2c2014, belt: 0x5e4018, gold: 0xf0c860, sole: 0x241a0e } as Record<Region, number>,
  rough: { skin: 0.45, shirt: 0.5, trousers: 0.5, hair: 0.62, shoe: 0.36, belt: 0.42, gold: 0.22, sole: 0.6 } as Record<Region, number>,
  metalK: 0.55,
  patina: 0x1c2618,
  patinaAmt: 0.5,
  patinaSkin: 0.3,
  coat: 0.14,
  eyeDot: { color: 0x22150a, amt: 0.6, r: 0.55 },
  brow: 0.3,
  lash: 0.0,
  env: 1.15,
};
/** each region's finish as the shader takes it: the cast metal, or the painted figure with `?cast=0` */
const lookOf = (r: Region): Look =>
  CAST.on
    ? { color: CAST.metal[r], rough: CAST.rough[r], metal: CAST.metalK, coat: CAST.coat, sheen: 0, cavity: CAST.patina, cavityAmt: r === 'skin' ? CAST.patinaSkin : CAST.patinaAmt, ink: CAST.patina, inkAmt: HUMAN_LOOK[r].inkAmt ? 0.55 : 0, depth: HUMAN_LOOK[r].depth, glow: HUMAN_LOOK[r].glow }
    : HUMAN_LOOK[r];

// ====================================================================== the rig

/** the joints in figure space (soles at y = 0, +Z the front, +X the figure's left) */
export const HUMAN_J: V3[] = [
  [0, 0.243, 0], // 0 hips
  [0, 0.28, 0.001], // 1 spine (waist)
  [0, 0.33, 0], // 2 chest
  [0, 0.388, -0.0045], // 3 neck
  [0, 0.413, -0.001], // 4 head
  [0.049, 0.372, -0.003], // 5 upper arm L
  [0.055, 0.2925, -0.006], // 6 forearm L
  [0.0593, 0.231, 0.001], // 7 hand L
  [-0.049, 0.372, -0.003], // 8 upper arm R
  [-0.055, 0.2925, -0.006], // 9 forearm R
  [-0.0593, 0.231, 0.001], // 10 hand R
  [0.0215, 0.242, 0.0005], // 11 thigh L
  [0.0232, 0.132, 0.003], // 12 shin L
  [0.024, 0.021, -0.003], // 13 foot L
  [-0.0215, 0.242, 0.0005], // 14 thigh R
  [-0.0232, 0.132, 0.003], // 15 shin R
  [-0.024, 0.021, -0.003], // 16 foot R
];
const HUMAN_P = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
/** height of the figure (crown of the hair) */
export const HUMAN_H = 0.47;

// ====================================================================== sculpt helpers

const BIG: [V3, V3] = [
  [-1, -1, -1],
  [1, 1, 1],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const grow = (bb: [V3, V3] | undefined, g: number): [V3, V3] => (bb ? [bb[0].map((v) => v - g) as V3, bb[1].map((v) => v + g) as V3] : BIG);
/** keep the part of f on the side of the plane (through p0) that n points away from: a flat cut */
const cut = (f: SDF, p0: V3, n: V3, k = 0.0006): SDF => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return sdf((x, y, z) => smax(f(x, y, z), (x - p0[0]) * nx + (y - p0[1]) * ny + (z - p0[2]) * nz, k), f.bb);
};
/** an elliptic (super-elliptic, n ≥ 2) slab: centre c, radii rx/rz, half-height h, rounded edge */
const slab = (c: V3, rx: number, rz: number, h: number, round: number, n = 2): SDF =>
  sdf((x, y, z) => {
    const ax = Math.abs(x - c[0]) / rx;
    const az = Math.abs(z - c[2]) / rz;
    const e = (Math.pow(ax, n) + Math.pow(az, n)) ** (1 / n);
    const dr = (e - 1) * Math.min(rx, rz) + round;
    const dy = Math.abs(y - c[1]) - h + round;
    return Math.min(Math.max(dr, dy), 0) + Math.hypot(Math.max(dr, 0), Math.max(dy, 0)) - round;
  }, [
    [c[0] - rx, c[1] - h, c[2] - rz],
    [c[0] + rx, c[1] + h, c[2] + rz],
  ]);
const rotYAbout = (f: SDF, cx: number, cz: number, a: number) => xform(f, new THREE.Matrix4().makeTranslation(cx, 0, cz).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz)));
/** distance from a point to a box (0 inside) */
const bdist = (b: [V3, V3], x: number, y: number, z: number) => {
  const dx = Math.max(b[0][0] - x, 0, x - b[1][0]);
  const dy = Math.max(b[0][1] - y, 0, y - b[1][1]);
  const dz = Math.max(b[0][2] - z, 0, z - b[1][2]);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};
/** a smooth union of [primitive, blend] pairs, in order (the same blend the Sculpt uses): for probing the form */
type Part = [SDF, number];
const field = (parts: Part[]) => (x: number, y: number, z: number) => {
  let d = 1e9;
  for (const [f, k] of parts) d = smin(d, f(x, y, z), k);
  return d;
};
/** walk from p0 along dir until the surface of `parts`; returns the hit point */
function march(parts: Part[], p0: V3, dir: V3): V3 {
  const f = field(parts);
  const p: V3 = [...p0];
  for (let i = 0; i < 600; i++) {
    const d = f(p[0], p[1], p[2]);
    if (d < 0.00005) break;
    const s = Math.max(0.0001, d * 0.7);
    p[0] += dir[0] * s;
    p[1] += dir[1] * s;
    p[2] += dir[2] * s;
  }
  return p;
}
/** the front surface z of `parts` at (x, y) */
const frontZ = (parts: Part[], x: number, y: number) => march(parts, [x, y, 0.07], [0, 0, -1])[2];

/** a sculpt whose primitives carry a surface region */
class Tagged {
  readonly S: Sculpt;
  readonly tags: number[] = [];
  constructor(min: V3, max: V3) {
    this.S = new Sculpt().bounds(min, max);
  }
  add(f: SDF, bone: number, k: number, r: Region): Part {
    this.S.add(f, bone, k);
    this.tags.push(REGIONS.indexOf(r));
    return [f, k];
  }
  sub(f: SDF, k: number) {
    this.S.sub(f, k);
    this.tags.push(-1);
    return this;
  }
}

// ====================================================================== the body (shirt, belt, trousers, shoes)

export function bodySculpt() {
  const T = new Tagged([-0.072, -0.002, -0.036], [0.072, 0.402, 0.066]);
  // ---- trousers: the seat and hips, then each leg (straight cut, a pressed crease, a hem breaking on the shoe)
  const pelvis = T.add(ellipsoid([0, 0.25, -0.001], [0.0355, 0.023, 0.0235]), 0, 0.008, 'trousers');
  const seat = [1, -1].map((s) => T.add(sphere([s * 0.015, 0.243, -0.0115], 0.016), 0, 0.008, 'trousers'));
  const HEM_Y = 0.0255; // the trouser hem (front; it dips toward the heel)
  const HEM_TILT = 0.12;
  const hips: Part[] = [pelvis, ...seat];
  for (const s of [1, -1]) {
    const th = s > 0 ? 11 : 14;
    const thigh = T.add(cone([s * 0.0215, 0.242, 0.0005], [s * 0.0232, 0.133, 0.002], 0.0204, 0.0153), th, 0.01, 'trousers');
    const quad = T.add(ellipsoid([s * 0.0225, 0.195, 0.0055], [0.015, 0.04, 0.013]), th, 0.008, 'trousers'); // front of the thigh under the cloth
    const knee = T.add(sphere([s * 0.0232, 0.132, 0.0028], 0.0134), th + 1, 0.006, 'trousers'); // the knee, barely showing through the cloth
    // the lower leg, cut flat at the hem (the hem plane tilts: shorter in front, longer at the heel)
    const shin = T.add(cut(cone([s * 0.0232, 0.132, 0.002], [s * 0.024, 0.016, -0.001], 0.0146, 0.0138), [0, HEM_Y, 0], [0, -1, HEM_TILT], 0.0007), th + 1, 0.008, 'trousers');
    hips.push(thigh, quad);
    // the break: a soft fold where the hem rests on the shoe
    T.add(ellipsoid([s * 0.024, 0.0335, 0.0105], [0.0105, 0.0024, 0.0042]), th + 1, 0.003, 'trousers');
    // the pressed crease down the front of the leg
    const leg = [pelvis, thigh, quad, knee, shin];
    const crease: V3[] = [];
    for (let i = 0; i <= 10; i++) {
      const y = 0.215 - i * ((0.215 - 0.036) / 10);
      const x = s * (0.0222 + (0.024 - 0.0222) * (i / 10));
      crease.push([x, y, frontZ(leg, x, y) - 0.0004]);
    }
    T.add(chain(crease, crease.map(() => 0.00085), 0.0015), th, 0.0022, 'trousers');
    // knee and ankle folds (soft creases in the cloth)
    T.sub(ellipsoid([s * 0.0232, 0.124, -0.0118], [0.009, 0.0007, 0.004]), 0.0012);
    T.sub(ellipsoid([s * 0.0238, 0.052, 0.0118], [0.007, 0.0006, 0.003]), 0.001);
    // the front pocket opening: a slanted slit from the waistband toward the side seam
    const p0 = frontZ(leg, s * 0.0215, 0.2575);
    const p1 = march(leg, [s * 0.07, 0.2365, 0.009], [-1, 0, 0]);
    T.sub(cone([s * 0.0215, 0.2575, p0 + 0.0001], [p1[0] + s * 0.0001, p1[1], p1[2]], 0.00045, 0.00045), 0.0005);

    // ---- shoes (derbies): toe box, instep, heel counter on a welted sole; toes turned out a little
    const fx = s * 0.0245;
    const turn = (f: SDF) => rotYAbout(f, fx, -0.004, s * 0.11);
    const ft = s > 0 ? 13 : 16;
    T.add(turn(ellipsoid([fx, 0.0088, 0.031], [0.0118, 0.0074, 0.0205])), ft, 0.006, 'shoe'); // toe box
    T.add(turn(ellipsoid([fx, 0.0148, 0.0105], [0.0108, 0.0088, 0.0155])), ft, 0.006, 'shoe'); // instep
    T.add(turn(ellipsoid([fx, 0.0122, -0.0045], [0.0112, 0.0112, 0.0142])), ft, 0.006, 'shoe'); // heel counter
    T.add(turn(cone([fx, 0.0135, 0.0185], [fx, 0.0185, 0.0035], 0.0042, 0.0046)), ft, 0.003, 'shoe'); // tongue and lacing
    // the welt and sole: a little wider than the upper, so it reads as a separate layer
    T.add(turn(slab([fx, 0.0021, 0.0165], 0.0127, 0.0352, 0.0021, 0.0012, 2.6)), ft, 0.0009, 'sole');
    T.add(turn(slab([fx, 0.0036, -0.0075], 0.0118, 0.0105, 0.0036, 0.0012, 2.4)), ft, 0.0009, 'sole'); // the heel block
    // laces: two thin ridges across the instep
    for (let i = 0; i < 2; i++) T.add(turn(cone([fx - 0.0052, 0.0198 - i * 0.0018, 0.0098 + i * 0.0055], [fx + 0.0052, 0.0198 - i * 0.0018, 0.0098 + i * 0.0055], 0.0006, 0.0006)), ft, 0.0008, 'shoe');
  }

  // ---- the shirt: waist, ribcage, chest, back, shoulders (tucked in, bloused a little over the belt)
  const waist = T.add(ellipsoid([0, 0.282, 0.0015], [0.0332, 0.028, 0.0212]), 1, 0.014, 'shirt');
  const blouse = T.add(ellipsoid([0, 0.2718, 0.0015], [0.0334, 0.0082, 0.0222]), 1, 0.006, 'shirt');
  const ribs = T.add(ellipsoid([0, 0.331, -0.0012], [0.0372, 0.039, 0.0218]), 2, 0.016, 'shirt'); // a flatter front: a man's chest, not a barrel
  const chest = T.add(ellipsoid([0, 0.348, 0.0042], [0.0338, 0.017, 0.0145]), 2, 0.018, 'shirt');
  const back = T.add(ellipsoid([0, 0.348, -0.009], [0.0365, 0.026, 0.016]), 2, 0.016, 'shirt');
  const yoke = T.add(cone([-0.0445, 0.3742, -0.0035], [0.0445, 0.3742, -0.0035], 0.0118, 0.0118), 2, 0.012, 'shirt');
  const shirt: Part[] = [waist, blouse, ribs, chest, back, yoke];
  for (const s of [1, -1]) {
    shirt.push(T.add(cone([0, 0.3868, -0.0062], [s * 0.0418, 0.3772, -0.004], 0.0114, 0.0084), 2, 0.009, 'shirt')); // trapezius: a full, gentle line from the neck to the shoulder
    const ua = s > 0 ? 5 : 8;
    T.add(sphere([s * 0.0482, 0.3685, -0.0025], 0.0115), ua, 0.01, 'shirt'); // deltoid
    // sleeves: long, a little roomy, buttoned cuffs at the wrist (cut square where the hand comes out)
    const shoulder = HUMAN_J[ua];
    const elbow = HUMAN_J[ua + 1];
    const wrist = HUMAN_J[ua + 2];
    const along = (t: number, dz = 0): V3 => [elbow[0] + (wrist[0] - elbow[0]) * t, elbow[1] + (wrist[1] - elbow[1]) * t, elbow[2] + (wrist[2] - elbow[2]) * t + dz];
    const dir: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]];
    const cuffEnd = along(0.96);
    T.add(cone(shoulder, [elbow[0], elbow[1] + 0.0005, elbow[2] + 0.0005], 0.0118, 0.01), ua, 0.003, 'shirt');
    T.add(sphere([elbow[0], elbow[1], elbow[2] - 0.0005], 0.0098), ua + 1, 0.003, 'shirt');
    T.add(cut(cone(elbow, along(0.9), 0.0097, 0.0081), cuffEnd, dir, 0.0005), ua + 1, 0.003, 'shirt');
    T.add(cut(cone(along(0.78, -0.0004), along(0.94), 0.0087, 0.0087), cuffEnd, dir, 0.0005), ua + 1, 0.0008, 'shirt'); // the cuff
  }
  // soft folds in the cloth (SHIRT_FOLDS): low rounded ridges raised along a path on the shirt's front and blended in
  // wide, so they read by their light and shade alone (convex: no crevice darkening)
  const fold = (path: [number, number][], height: number, r: number) => {
    const pts: V3[] = path.map(([x, y]) => [x, y, frontZ(shirt, x, y) - r + height]);
    const rr = pts.map((_, i) => r * (0.5 + 0.5 * Math.sin((Math.PI * i) / (pts.length - 1))));
    T.add(chain(pts, rr, r), 2, r * 2.2, 'shirt');
  };
  for (const s of [1, -1]) {
    for (const f of SHIRT_FOLDS) fold(f.path.map(([x, y]) => [s * x, y]), f.height, f.r);
  }
  // the neck hole (the collar itself is carved with the head, finer: collarBand / collarLeaf)
  T.sub(xform(cylinderY(0.0128, 0.009), new THREE.Matrix4().makeTranslation(0, 0.386, -0.004).multiply(new THREE.Matrix4().makeRotationX(0.1))), 0.0008);
  // the open neck: the top button undone, a V cut down the shirt front (the skin under it is carved with the head: openNeckSkin)
  T.sub(openNeckCut(0), 0.0005);
  // the placket and its buttons, down the middle of the front from the bottom of the V
  const placket: V3[] = [];
  const PL = OPEN_NECK.apexY - 0.0006;
  for (let i = 0; i <= 12; i++) {
    const y = PL - i * ((PL - 0.2712) / 12);
    placket.push([0.0012, y, frontZ(shirt, 0.0012, y) - 0.0003]);
  }
  T.add(chain(placket, placket.map(() => 0.0007), 0.0012), 2, 0.0016, 'shirt');
  for (let i = 0; i < 5; i++) {
    const y = OPEN_NECK.apexY - 0.0034 - i * 0.0172;
    T.add(sphere([0.0012, y, frontZ(shirt, 0.0012, y) + 0.0002], 0.00105), i < 3 ? 2 : 1, 0.0005, 'shirt');
  }
  // ---- the belt and its buckle, measured onto the waist so it stands just proud of it
  const BELT_Y = 0.2632;
  const torso: Part[] = [...hips, waist, blouse];
  const fz = frontZ(torso, 0, BELT_Y);
  const bz = march(torso, [0, BELT_Y, -0.07], [0, 0, 1])[2];
  const bx = march(torso, [0.07, BELT_Y, (fz + bz) / 2], [-1, 0, 0])[0];
  const PROUD = 0.0009;
  T.add(slab([0, BELT_Y, (fz + bz) / 2], bx + PROUD, (fz - bz) / 2 + PROUD, 0.0043, 0.0011), 1, 0.0008, 'belt');
  T.add(box([0, BELT_Y, fz + PROUD + 0.0009], [0.0041, 0.0041, 0.0011], 0.0006), 1, 0.0004, 'gold');
  // the shirt's surface (the collar's leaves are laid onto it)
  return Object.assign(T, { shirt: field(shirt) });
}

/** soft folds in the shirt (left side; mirrored): a path across the front [x, y] (z is found on the surface), how high
 *  the ridge stands over the cloth, and its radius (its width). Few and broad: one tension fold from the armpit toward
 *  the sternum, and the cloth bunching over the belt. (Narrow troughs read as stains at the film's sizes.) */
const SHIRT_FOLDS: { path: [number, number][]; height: number; r: number }[] = [
  { path: [[0.0365, 0.3535], [0.0285, 0.3445], [0.0175, 0.3395]], height: 0.0006, r: 0.0026 },
  { path: [[0.0115, 0.2745], [0.0125, 0.2815], [0.0132, 0.2885]], height: 0.0005, r: 0.0019 },
  { path: [[0.0245, 0.2745], [0.0252, 0.2805], [0.0255, 0.2865]], height: 0.0005, r: 0.0019 },
];

// ====================================================================== the collar

/** the collar band: a stand round the neck, tilted (low in front, high at the back), open a little at the front.
 *  y, z: its centre; rx, rz: its radii (deeper than wide, like the neck: it must clear the throat and the nape);
 *  wall: its thickness; h: its height; tilt (radians); open: half the front gap (radians) */
const COLLAR = { y: 0.393, z: -0.0029, rx: 0.0152, rz: 0.0172, wall: 0.0013, h: 0.0074, tilt: 0.47, open: 0.5 };
/** the collar's two leaves (left; mirrored): folded over the band at its top edge (angles round the band from the front),
 *  their points lying on the chest at tip; off/half: how far the leaf floats over the shirt and half its thickness */
const LEAF = { from: 0.5, to: 1.55, tip: [0.0132, 0.3722] as [number, number], off: 0.0008, half: 0.0007 };
/** the open neck: a V of skin from the collar's open ends down to the first done-up button.
 *  apexY: the bottom of the V; topY/topW: the V's half-width at a height above the collar; inset: how far the skin
 *  lies under the shirt's surface; margin: how far the skin runs on under the cloth past the cut */
const OPEN_NECK = { apexY: 0.3664, topY: 0.394, topW: 0.0104, inset: 0.0012, margin: 0.0018 };

/** the V (2D, in x–y; negative inside), grown by g */
function openNeckV(x: number, y: number, g: number) {
  const N = OPEN_NECK;
  return sdTri2(x, y, [0, N.apexY], [N.topW, N.topY], [-N.topW, N.topY]) - g;
}
/** the V cut out of the shirt's front (grown by g): a prism through the front half of the torso */
function openNeckCut(g: number): SDF {
  const N = OPEN_NECK;
  return sdf((x, y, z) => smax(openNeckV(x, y, g), -0.001 - z, 0.0008), [
    [-N.topW - g - 0.002, N.apexY - g - 0.002, -0.004],
    [N.topW + g + 0.002, N.topY + g + 0.002, 0.04],
  ]);
}
/** the skin in the V: the shirt's own surface pushed in by OPEN_NECK.inset, kept to the V (grown by margin) */
function openNeckSkin(shirt: (x: number, y: number, z: number) => number): SDF {
  const N = OPEN_NECK;
  const cut = openNeckCut(N.margin);
  return sdf((x, y, z) => {
    return smax(shirt(x, y, z) + N.inset, cut(x, y, z), 0.0008);
  }, cut.bb);
}

function collarBand(): SDF {
  const C = COLLAR;
  const ct = Math.cos(C.tilt);
  const st = Math.sin(C.tilt);
  const R = C.rz + C.wall;
  const k = C.rx / C.rz;
  return sdf(
    (x, y, z) => {
      // into the band's own frame (undo the tilt about X), the ellipse squashed to a circle
      const py = y - C.y;
      const pz = z - C.z;
      const ly = py * ct + pz * st;
      const lz = (-py * st + pz * ct) * k;
      const rr = Math.hypot(x, lz);
      const round = 0.0004;
      const dr = Math.abs(rr - C.rx) - C.wall / 2 + round;
      const dy = Math.abs(ly) - C.h / 2 + round;
      const d = Math.min(Math.max(dr, dy), 0) + Math.hypot(Math.max(dr, 0), Math.max(dy, 0)) - round;
      // the opening at the front
      const gap = (C.open - Math.atan2(Math.abs(x), lz)) * rr;
      return Math.max(d, gap);
    },
    [
      [-R, C.y - 0.0105, C.z - R - 0.002],
      [R, C.y + 0.0105, C.z + R + 0.002],
    ],
  );
}
/** a point on the band's top outer edge, at angle a round it from the front (+ = the figure's left) */
function bandTop(a: number): [number, number, number] {
  const C = COLLAR;
  const ct = Math.cos(C.tilt);
  const st = Math.sin(C.tilt);
  const lx = (C.rx + C.wall / 2) * Math.sin(a);
  const ly = C.h / 2;
  const lz = (C.rz + C.wall / 2) * Math.cos(a);
  return [lx, C.y + ly * ct - lz * st, C.z + ly * st + lz * ct];
}
/** signed distance to a 2D triangle */
function sdTri2(px: number, py: number, a: [number, number], b: [number, number], c: [number, number]) {
  const P = [a, b, c];
  let best = 1e9;
  const e = (i: number) => [P[(i + 1) % 3][0] - P[i][0], P[(i + 1) % 3][1] - P[i][1]];
  const s0 = Math.sign(e(0)[0] * e(2)[1] - e(0)[1] * e(2)[0]);
  let inside = true;
  for (let i = 0; i < 3; i++) {
    const [ex, ey] = e(i);
    const vx = px - P[i][0];
    const vy = py - P[i][1];
    const h = Math.max(0, Math.min(1, (vx * ex + vy * ey) / (ex * ex + ey * ey)));
    const qx = vx - ex * h;
    const qy = vy - ey * h;
    best = Math.min(best, qx * qx + qy * qy);
    if (s0 * (vx * ey - vy * ex) < 0) inside = false;
  }
  return (inside ? -1 : 1) * Math.sqrt(best);
}
/** one collar leaf (s = +1 the figure's left): a flap of cloth laid over the band and the chest, its point on the chest */
function collarLeaf(s: number, shirt: (x: number, y: number, z: number) => number, band: SDF): SDF {
  const A = bandTop(s * LEAF.from);
  const B = bandTop(s * LEAF.to);
  const T2: [number, number] = [s * LEAF.tip[0], LEAF.tip[1]];
  const zMin = COLLAR.z + 0.002;
  return sdf(
    (x, y, z) => {
      // (no early-out on the triangle alone: the occlusion bake samples in front of the chest and needs a true distance)
      const tri = sdTri2(x, y, [A[0], A[1]], [B[0], B[1]], T2);
      if (z < zMin - 0.004) return Math.max(tri, zMin - z, 0.001);
      const under = smin(shirt(x, y, z), band(x, y, z), 0.0012);
      return Math.max(Math.abs(under - LEAF.off) - LEAF.half, tri, zMin - z);
    },
    [
      [Math.min(A[0], B[0], T2[0]) - 0.003, T2[1] - 0.003, zMin - 0.001],
      [Math.max(A[0], B[0], T2[0]) + 0.003, Math.max(A[1], B[1]) + 0.004, 0.03],
    ],
  );
}
/** a vertical capped cylinder at the origin (for carving) */
function cylinderY(r: number, h: number): SDF {
  return sdf((x, y, z) => {
    const dx = Math.hypot(x, z) - r;
    const dy = Math.abs(y) - h;
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  }, [
    [-r, -h, -r],
    [r, h, r],
  ]);
}

// ====================================================================== the head and neck (skin, hair)

/** where the brain sits under the cranium (the brain glow and the 'brain' anchor) */
const BRAIN_C: V3 = [0, 0.452, -0.006];
/** the brain glow: faint threads of light inside the hair, weighted to the crown (the hair must read as hair first).
 *  c/r: the crown falloff (an ellipsoid); fade: it is gone this far above the hairline (from, to) and toward the temples
 *  and ears (|x| from, to); base: an even glow under it; wire: the threads' strength; thin: their width; strand: how much
 *  they follow the hair's grooves (light threaded through the strands); col: the colour (linear, less saturated than the ape's) */
const BRAIN_GLOW = {
  c: [0, 0.465, -0.006] as V3,
  r: [0.0135, 0.012, 0.0165] as V3,
  fade: [0.004, 0.012] as [number, number],
  side: [0.008, 0.0145] as [number, number],
  base: 0.06,
  wire: 2.8,
  thin: 0.045,
  strand: 0.45,
  col: [0.8, 0.98, 1.75] as [number, number, number],
};
/** the eyes: centres, eyeball radius, iris radius (the iris and pupil are inlays in the shader) */
const EYE = { x: 0.0067, y: 0.4342, z: 0.016, r: 0.004, iris: 0.00158 };
/** the eyes' colours (sRGB): the white, the iris, the pupil */
/** (the iris is lighter toward its middle and ringed darker at its edge, so it reads as an eye and not a bead) */
const EYE_LOOK = { white: 0xf7f1e6, iris: 0x8a5a34, ring: 0x3a2212, pupil: 0x140c08 };
/** the upper lash line (painted): its half-width (x), height over the eye's centre at the middle, how much it lifts at
 *  the ends (× dx²) and toward the outer corner, half-thickness, colour (sRGB) and strength */
const LASH = { w: 0.0042, y0: 0.0014, lift: 0.0007, tail: 0.0002, half: 0.00032, color: 0x24150c, amt: 0.85 };
/** the eyebrows, painted on the brow ridge (left side; mirrored): [x, y, half-thickness] from the inner end to the tail, and their colour (sRGB) and strength */
const BROW: [number, number, number][] = [
  [0.0028, 0.4398, 0.00055],
  [0.0058, 0.441, 0.0005],
  [0.009, 0.4415, 0.0004],
  [0.0121, 0.4402, 0.00022],
];
const BROW_LOOK = { color: 0x3a2618, amt: 0.85 };
/** the lips, painted on the mouth mound: the mouth line's height, half-width, the upper and lower lip's depth,
 *  their colour (sRGB) and strength (the upper lip a shade darker) */
const LIPS = { y: 0.4177, w: 0.0054, upper: 0.0017, lower: 0.0023, color: 0xb4624c, amtUpper: 0.68, amtLower: 0.52 };
/** a little warmth in the cheeks: centre (x, y), radius, colour (sRGB), strength */
const BLUSH = { c: [0.0098, 0.4238] as [number, number], r: 0.0048, color: 0xd88878, amt: 0.22 };
/** the skin's modelling (the candle key alone leaves the face flat): a soft sheen on the forehead, the bridge of the
 *  nose and the cheekbones (clearcoat, roughness), and a faint cool rim on the turning edges (linear colour) */
const SKIN_MODEL = { coat: 0.45, rough: 0.4, rim: [0.016, 0.021, 0.03] as [number, number, number] };
/** a painted catchlight in each eye: offset from the iris centre (x, y), radius, brightness */
const CATCH = { dx: -0.00046, dy: 0.0005, r: 0.00024, amt: 0.45 };
/** the hair's combed strands: how many round the crown, and how much they wave (low = neatly combed) */
const HAIR_COMB = { strands: 120, warp: 1.5 };
/** the hairline: a plane from the front hairline (high) to the nape (low) */
const HAIRLINE = { frontY: 0.4518, frontZ: 0.0185, slope: 0.76 };

export function headSculpt(shirt?: (x: number, y: number, z: number) => number) {
  const T = new Tagged([-0.026, 0.362, -0.034], [0.026, 0.474, 0.032]);
  // ---- the shirt collar (on the chest bone): the band round the neck, its two leaves folded down onto the chest
  if (shirt) {
    T.add(openNeckSkin(shirt), 2, 0.0006, 'skin'); // the skin in the open V (it joins the neck below)
    const band = collarBand();
    T.add(band, 2, 0.0004, 'shirt');
    for (const s of [1, -1]) T.add(collarLeaf(s, shirt, band), 2, 0.0005, 'shirt');
  }
  // ---- the neck: a man's neck, upright and solid (the head sits down on it: STANCE.neckDrop), the two neck muscles
  //      framing the throat; it runs down inside the collar
  T.add(cone([0, 0.377, -0.0048], [0, 0.413, -0.0012], 0.0134, 0.0124), 3, 0.004, 'skin');
  T.add(ellipsoid([0, 0.404, -0.0082], [0.0108, 0.012, 0.0064]), 3, 0.004, 'skin'); // nape
  T.add(ellipsoid([0, 0.4005, 0.0042], [0.0081, 0.011, 0.0064]), 3, 0.004, 'skin'); // throat
  for (const s of [1, -1]) T.add(cone([s * 0.0127, 0.4225, -0.0052], [s * 0.0037, 0.3885, 0.0082], 0.0029, 0.0028), 3, 0.005, 'skin'); // the neck muscles
  // ---- the skull: a high, rounded cranium and a flat, high forehead
  T.add(ellipsoid([0, 0.445, -0.0045], [0.0195, 0.0212, 0.0232]), 4, 0.006, 'skin');
  T.add(sphere([0, 0.442, -0.013], 0.0158), 4, 0.006, 'skin'); // the back of the head
  T.add(ellipsoid([0, 0.4475, 0.0075], [0.0168, 0.0125, 0.0118]), 4, 0.006, 'skin'); // forehead
  // ---- the face: a calm oval (the face in equal thirds: hairline–brow, brow–nose, nose–chin), full cheeks, a small jaw and a firm chin
  T.add(ellipsoid([0, 0.4295, 0.0072], [0.0159, 0.0162, 0.0146]), 4, 0.006, 'skin');
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0112, 0.4318, 0.0102], 0.0056), 4, 0.005, 'skin'); // cheekbones
    T.add(sphere([s * 0.0096, 0.4235, 0.0108], 0.0066), 4, 0.007, 'skin'); // cheeks
    T.add(cone([s * 0.0131, 0.4235, -0.003], [s * 0.0058, 0.4108, 0.0124], 0.0044, 0.0043), 4, 0.005, 'skin'); // the jawline
    T.add(sphere([s * 0.0126, 0.4188, -0.0006], 0.0042), 4, 0.004, 'skin'); // the angle of the jaw (a man's, not a taper)
  }
  T.add(ellipsoid([0, 0.4114, 0.0152], [0.0072, 0.005, 0.0046]), 4, 0.004, 'skin'); // chin: firm and a little broad
  T.add(ellipsoid([0, 0.4388, 0.017], [0.0132, 0.0024, 0.0032]), 4, 0.003, 'skin'); // brow ridge
  // ---- the eyes: shallow sockets, eyeballs, lids (the iris and pupil are inlaid in the shader)
  for (const s of [1, -1]) {
    const ex = s * EYE.x;
    T.sub(sphere([ex, EYE.y + 0.0003, 0.0228], 0.004), 0.002);
    T.add(sphere([ex, EYE.y, EYE.z], EYE.r), 4, 0.0008, 'skin');
    T.add(ellipsoid([ex, EYE.y + 0.0027, 0.018], [0.0044, 0.0014, 0.0027]), 4, 0.0008, 'skin'); // upper lid
    T.add(ellipsoid([ex, EYE.y - 0.0024, 0.0181], [0.004, 0.001, 0.0024]), 4, 0.0008, 'skin'); // lower lid
  }
  // ---- the nose: a straight bridge, a neat tip, wings, nostrils
  T.add(cone([0, 0.4368, 0.0192], [0, 0.4265, 0.0258], 0.0019, 0.0021), 4, 0.002, 'skin');
  T.add(sphere([0, 0.4258, 0.0257], 0.0023), 4, 0.0015, 'skin');
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0031, 0.4247, 0.0224], 0.0021), 4, 0.0022, 'skin'); // the wings, blended softly into the cheek
    T.sub(sphere([s * 0.0016, 0.4226, 0.0236], 0.00055), 0.0005); // nostrils, tucked under the tip
  }
  // ---- the mouth: a soft mound under the nose (no hollow above the lip), quiet lips, the line between them
  T.add(ellipsoid([0, 0.4182, 0.0163], [0.0088, 0.0072, 0.0058]), 4, 0.006, 'skin');
  T.add(ellipsoid([0, 0.419, 0.0212], [0.0054, 0.0016, 0.0022]), 4, 0.0018, 'skin');
  T.add(ellipsoid([0, 0.4163, 0.0205], [0.0047, 0.0017, 0.0022]), 4, 0.0018, 'skin');
  T.sub(ellipsoid([0, 0.4177, 0.0236], [0.005, 0.00035, 0.0028]), 0.0005);
  for (const s of [1, -1]) T.sub(sphere([s * 0.0051, 0.4179, 0.0205], 0.0005), 0.0005);
  // ---- the ears
  for (const s of [1, -1]) {
    T.add(ellipsoid([s * 0.0196, 0.433, -0.003], [0.0024, 0.0072, 0.0043]), 4, 0.0015, 'skin');
    T.sub(ellipsoid([s * 0.0219, 0.4322, -0.0022], [0.0012, 0.0046, 0.0024]), 0.0009); // the bowl inside the rim
    T.sub(sphere([s * 0.0217, 0.4312, -0.0008], 0.0012), 0.0008); // the opening, low and forward
  }
  // (the eyebrows are painted on the brow ridge in the shader: BROW)
  // ---- the hair: short, a little volume on top, a side part, tapered round the ears, sideburns
  T.add(hairSDF(), 4, 0.0009, 'hair');
  return T;
}

function hairSDF(): SDF {
  const shell = ellipsoid([0, 0.4462, -0.0043], [0.0208, 0.0228, 0.0256]);
  const quiff = ellipsoid([-0.0015, 0.4612, 0.0065], [0.0148, 0.0058, 0.011]);
  const burns = [1, -1].map((s) => ellipsoid([s * 0.0193, 0.4352, 0.0042], [0.0017, 0.0058, 0.003]));
  const ears = [1, -1].map((s) => ellipsoid([s * 0.0204, 0.4345, -0.003], [0.006, 0.0086, 0.0062]));
  const part = cone([0.0068, 0.4702, 0.0205], [0.0058, 0.4695, -0.009], 0.0007, 0.0005);
  const H = HAIRLINE;
  return sdf((x, y, z) => {
    let d = smin(shell(x, y, z), quiff(x, y, z), 0.004);
    d = smax(d, (H.frontY + H.slope * (z - H.frontZ) - y) * 0.8, 0.0012);
    for (const b of burns) d = smin(d, b(x, y, z), 0.0015);
    for (const e of ears) d = smax(d, -e(x, y, z), 0.001);
    return smax(d, -part(x, y, z), 0.0006);
  }, grow(shell.bb, 0.004));
}

// ====================================================================== the hands

/** the left hand (the right one is its mirror): relaxed, fingers lightly curled toward the thigh, thumb forward */
export function handSculpt() {
  const T = new Tagged([0.046, 0.172, -0.012], [0.069, 0.248, 0.018]);
  const W: V3 = HUMAN_J[7];
  const dx = W[0] - 0.0568; // the hand was drawn for a wrist at x = 0.0568
  T.add(cone([W[0] - 0.0007, W[1] + 0.011, W[2] - 0.0008], [W[0], W[1] - 0.002, W[2]], 0.0057, 0.0058), 6, 0.003, 'skin'); // the wrist, up into the cuff
  T.add(ellipsoid([0.0569 + dx, 0.2158, 0.0021], [0.0041, 0.0124, 0.0097]), 7, 0.004, 'skin'); // palm
  T.add(ellipsoid([0.0582 + dx, 0.2168, 0.0016], [0.003, 0.011, 0.0084]), 7, 0.003, 'skin'); // back of the hand
  T.add(ellipsoid([0.0556 + dx, 0.2198, 0.0083], [0.004, 0.0072, 0.0041]), 7, 0.003, 'skin'); // the ball of the thumb
  // four fingers (index at the front): knuckle → tip, curling toward the palm (−x)
  const fingers: [number, number][] = [
    [0.008, 0.95],
    [0.003, 1.05],
    [-0.0018, 0.98],
    [-0.0062, 0.8],
  ];
  for (const [z, L] of fingers) {
    const k: V3 = [0.0572 + dx, 0.2036, z];
    const a: V3 = [k[0] - 0.001 * L, k[1] - 0.0085 * L, z + 0.0003];
    const b: V3 = [a[0] - 0.003 * L, a[1] - 0.0062 * L, z + 0.0004];
    const c: V3 = [b[0] - 0.0034 * L, b[1] - 0.0036 * L, z + 0.0004];
    T.add(chain([k, a, b, c], [0.0025, 0.0023, 0.0021, 0.0018], 0.0012), 7, 0.0011, 'skin');
    T.add(sphere([0.0594 + dx, 0.2046, z], 0.0021), 7, 0.002, 'skin'); // knuckle
  }
  T.add(chain([[0.0552 + dx, 0.2208, 0.0092], [0.0528 + dx, 0.2122, 0.0122], [0.0512 + dx, 0.2052, 0.0119]], [0.0033, 0.0026, 0.0021], 0.0015), 7, 0.0018, 'skin'); // thumb
  return T;
}

// ====================================================================== baking

/** per-vertex distance to each region's boundary (negative inside the region): two vec4s, read crisp in the shader */
function bakeRegions(g: THREE.BufferGeometry, T: Tagged) {
  const P = g.getAttribute('position');
  const n = P.count;
  const A = new Float32Array(n * 4);
  const B = new Float32Array(n * 4);
  const d = new Float64Array(8);
  const prims = T.S.prims;
  for (let v = 0; v < n; v++) {
    const x = P.getX(v);
    const y = P.getY(v);
    const z = P.getZ(v);
    d.fill(1e9);
    for (let i = 0; i < prims.length; i++) {
      const tg = T.tags[i];
      if (tg < 0) continue;
      const p = prims[i];
      if (bdist(p.bb, x, y, z) >= Math.min(d[tg], 0.03)) continue;
      const f = p.f(x, y, z);
      if (f < d[tg]) d[tg] = f;
    }
    for (let m = 0; m < 8; m++) {
      let o = 1e9;
      for (let q = 0; q < 8; q++) if (q !== m && d[q] < o) o = d[q];
      const phi = Math.max(-0.01, Math.min(0.01, d[m] - o));
      (m < 4 ? A : B)[v * 4 + (m & 3)] = phi;
    }
  }
  g.setAttribute('regA', new THREE.BufferAttribute(A, 4));
  g.setAttribute('regB', new THREE.BufferAttribute(B, 4));
}

/** ambient occlusion from a field (5 taps along the normal), so each part darkens against the others too */
function bakeAO(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number, aoS: number, strength: number) {
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const AO = new Float32Array(P.count);
  for (let v = 0; v < P.count; v++) {
    let occ = 0;
    let w = 1;
    for (let s = 1; s <= 5; s++) {
      const h = aoS * s * s * 0.5;
      const dd = f(P.getX(v) + N.getX(v) * h, P.getY(v) + N.getY(v) * h, P.getZ(v) + N.getZ(v) * h);
      occ += (h - Math.max(dd, 0)) * w;
      w *= 0.6;
    }
    AO[v] = Math.max(0, Math.min(1, 1 - (occ / aoS) * strength));
  }
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
}

/** mirror a left-side geometry to the right (x → −x), remapping its bones */
function mirrorX(g: THREE.BufferGeometry, boneMap: Record<number, number>) {
  const m = g.clone();
  for (const name of ['position', 'normal']) {
    const a = m.getAttribute(name);
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const idx = m.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  const si = m.getAttribute('skinIndex');
  for (let i = 0; i < si.count; i++) for (let c = 0; c < 4; c++) si.setComponent(i, c, boneMap[si.getComponent(i, c)] ?? si.getComponent(i, c));
  m.computeBoundingSphere();
  m.computeBoundingBox();
  return m;
}

/** occlusion reach per part (figure units; the farthest tap is 12.5×): small, or the whole face reads as one crevice */
const AO_SCALE = { body: 0.0016, head: 0.0006, hand: 0.0006, strength: 0.22, fine: 0.1 };

interface HumanGeo {
  body: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  handL: THREE.BufferGeometry;
  handR: THREE.BufferGeometry;
}
let geoCache: HumanGeo | null = null;
/** mesh the three sculpts once per page */
export function humanGeometry(): HumanGeo {
  if (geoCache) return geoCache;
  const t0 = performance.now();
  const body = bodySculpt();
  const head = headSculpt(body.shirt);
  const hand = handSculpt();
  const nb = HUMAN_J.length;
  const gB = meshSculpt(body.S, 0.0012, nb, { aoScale: 0.003, boneSoft: 0.005 }).geometry;
  const gH = meshSculpt(head.S, 0.0006, nb, { aoScale: 0.0025, boneSoft: 0.004 }).geometry;
  const gL = meshSculpt(hand.S, 0.0006, nb, { aoScale: 0.0025, boneSoft: 0.003 }).geometry;
  // occlusion against every part (the neck darkens inside the collar, the wrist inside the cuff)
  const handR = (x: number, y: number, z: number) => hand.S.eval(-x, y, z);
  const all = (x: number, y: number, z: number) => Math.min(body.S.eval(x, y, z), head.S.eval(x, y, z), hand.S.eval(x, y, z), handR(x, y, z));
  bakeAO(gB, all, AO_SCALE.body, AO_SCALE.strength);
  bakeAO(gH, all, AO_SCALE.head, AO_SCALE.fine);
  bakeAO(gL, all, AO_SCALE.hand, AO_SCALE.fine);
  bakeRegions(gB, body);
  bakeRegions(gH, head);
  bakeRegions(gL, hand);
  const gR = mirrorX(gL, { 6: 9, 7: 10 });
  geoCache = { body: gB, head: gH, handL: gL, handR: gR };
  const nv = [gB, gH, gL].reduce((a, g) => a + g.getAttribute('position').count, 0);
  console.warn(`[pieces] modern human meshed: ${nv} vertices in ${(performance.now() - t0).toFixed(0)} ms`);
  return geoCache;
}

// ====================================================================== the material

const lin = (hex: number) => new THREE.Color(hex).convertSRGBToLinear();
const v3 = (c: THREE.Color) => `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
const f1 = (x: number) => x.toFixed(4);
const v3c = (v: V3) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;

/** the swap: a seam of light that cuts the figure at a rest-space height (both the ape's and the human's materials) */
export interface WipeUniforms {
  uWipeY: { value: number };
  /** +1 keeps what's below the seam, −1 what's above it, 0 = off */
  uWipeDir: { value: number };
  uSeamCol: { value: THREE.Color };
}
/**
 * Add the swap seam to a piece material (chained after pieceMaterial's own
 * patch). Double-sided, so the cut shows its inside filled with light.
 */
export function addWipe(m: PieceMat, key: string) {
  const w: WipeUniforms = { uWipeY: { value: 10 }, uWipeDir: { value: 0 }, uSeamCol: { value: new THREE.Color(...SEAM.color) } };
  const base = m.onBeforeCompile;
  m.side = THREE.DoubleSide;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, w);
    sh.fragmentShader = need(sh.fragmentShader, 'void main() {', `uniform float uWipeY, uWipeDir;\nuniform vec3 uSeamCol;\nfloat hSeam = 0.0;\nvoid main() {`);
    sh.fragmentShader = need(
      sh.fragmentShader,
      '#include <clipping_planes_fragment>',
      /* glsl */ `#include <clipping_planes_fragment>
      if (uWipeDir != 0.0) {
        float wy = vObj.y + ${f1(SEAM.wave)} * (vnoise(vObj * 300.0) - 0.5) - uWipeY;
        if (uWipeDir * wy > 0.0) discard;
        float sq = wy / ${SEAM.width.toFixed(5)};
        hSeam = exp(-sq * sq);
      }`,
    );
    sh.fragmentShader = need(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uSeamCol * hSeam;');
    sh.fragmentShader = need(sh.fragmentShader, '#include <dithering_fragment>', '#include <dithering_fragment>\n if (uWipeDir != 0.0 && !gl_FrontFacing) gl_FragColor = vec4(uSeamCol * 0.3, 1.0);');
  };
  return w;
}
/** replace a chunk that must be there (a changed pieceMaterial patch fails loudly, not silently) */
function need(src: string, find: string, repl: string) {
  if (!src.includes(find)) {
    console.error(`[pieces-human] shader patch: '${find.slice(0, 60)}' not found`);
    return src;
  }
  return src.replace(find, repl);
}

/** the human's material: pieceMaterial (hall reflections, crevice patina, glow rim, the lit brain) + the regions */
function humanMaterial() {
  const m = pieceMaterial({ color: 0xffffff, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.28, sheen: 1, sheenColor: 0xffffff, cavity: 0x000000, cavityAmt: 0, pat: 'none', patDepth: 0.0009, envMapIntensity: 1 });
  m.sheenRoughness = 0.45;
  m.u.uBrain.value.set(BRAIN_C[0], BRAIN_C[1], BRAIN_C[2], 0.0185);
  m.u.uBrainScale.value = 0.016;
  m.u.uBrainCol.value.set(...BRAIN_GLOW.col);
  const L = REGIONS.map(lookOf);
  // the face paint (the painted figure's) against the cast face's plain marks
  const C = CAST.on;
  const P = C ? 0 : 1;
  if (C) m.envMapIntensity = CAST.env;
  const arr = (f: (l: Look) => string) => L.map(f).join(', ');
  const pars = /* glsl */ `
attribute vec4 regA;
attribute vec4 regB;
varying vec4 vRegA;
varying vec4 vRegB;`;
  const fpars = /* glsl */ `
varying vec4 vRegA;
varying vec4 vRegB;
const vec3 HCOL[8] = vec3[8](${arr((l) => v3(lin(l.color)))});
const vec3 HCAV[8] = vec3[8](${arr((l) => v3(lin(l.cavity)))});
const vec3 HINK[8] = vec3[8](${arr((l) => v3(lin(l.ink ?? 0)))});
const float HROUGH[8] = float[8](${arr((l) => f1(l.rough))});
const float HMETAL[8] = float[8](${arr((l) => f1(l.metal ?? 0))});
const float HCOAT[8] = float[8](${arr((l) => f1(l.coat ?? 0))});
const float HSHEEN[8] = float[8](${arr((l) => f1(l.sheen ?? 0))});
const float HCAVA[8] = float[8](${arr((l) => f1(l.cavityAmt))});
const float HINKA[8] = float[8](${arr((l) => f1(l.inkAmt ?? 0))});
const float HDEPTH[8] = float[8](${arr((l) => f1(l.depth ?? 1))});
const float HGLOW[8] = float[8](${arr((l) => f1(l.glow ?? 1))});
float hw[8];
vec3 hCol, hCav, hInk;
float hRough, hMetal, hCoat, hSheen, hCavA, hInkA, hDepth, hGlow, hCatch;
float browSeg(vec2 p, vec3 a, vec3 b){
  vec2 pa = p - a.xy, ba = b.xy - a.xy;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(a.z, b.z, h);
}
void humanRegions(){
  vec4 wa = clamp(0.5 - vRegA / max(fwidth(vRegA), vec4(1e-6)), 0.0, 1.0);
  vec4 wb = clamp(0.5 - vRegB / max(fwidth(vRegB), vec4(1e-6)), 0.0, 1.0);
  float s = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0));
  if (s < 1e-4) { wa = vec4(1.0, 0.0, 0.0, 0.0); s = 1.0; }
  wa /= s; wb /= s;
  hw[0] = wa.x; hw[1] = wa.y; hw[2] = wa.z; hw[3] = wa.w; hw[4] = wb.x; hw[5] = wb.y; hw[6] = wb.z; hw[7] = wb.w;
  hCol = vec3(0.0); hCav = vec3(0.0); hInk = vec3(0.0);
  hRough = 0.0; hMetal = 0.0; hCoat = 0.0; hSheen = 0.0; hCavA = 0.0; hInkA = 0.0; hDepth = 0.0; hGlow = 0.0; hCatch = 0.0;
  for (int i = 0; i < 8; i++) {
    float w = hw[i];
    hCol += w * HCOL[i]; hCav += w * HCAV[i]; hInk += w * HINK[i];
    hRough += w * HROUGH[i]; hMetal += w * HMETAL[i]; hCoat += w * HCOAT[i]; hSheen += w * HSHEEN[i];
    hCavA += w * HCAVA[i]; hInkA += w * HINKA[i]; hDepth += w * HDEPTH[i]; hGlow += w * HGLOW[i];
  }
  // the eyebrows: thin arches painted on the brow ridge, feathered along their upper edge
  {
    vec2 q = vec2(abs(vObj.x), vObj.y);
    float d = min(min(browSeg(q, ${BROW.map(v3c).slice(0, 2).join(', ')}), browSeg(q, ${BROW.map(v3c).slice(1, 3).join(', ')})), browSeg(q, ${BROW.map(v3c).slice(2, 4).join(', ')}));
    float aa = max(fwidth(d), 1e-6);
    float brow = (1.0 - smoothstep(-aa, aa + 0.00012, d)) * smoothstep(0.014, 0.017, vObj.z) * hw[0];
    hCol = mix(hCol, ${v3(lin(C ? CAST.patina : BROW_LOOK.color))}, ${f1(C ? CAST.brow : BROW_LOOK.amt)} * brow);
    hCoat = mix(hCoat, 0.1, brow * ${f1(P)});
  }
  // the eyes: the white of the eye a shade paler than the skin, a warm brown iris inlaid on it, a darker pupil
  for (int k = 0; k < 2; k++) {
    vec3 c = vec3((k == 0 ? 1.0 : -1.0) * ${f1(EYE.x)}, ${f1(EYE.y)}, ${f1(EYE.z)});
    float onBall = smoothstep(${f1(EYE.r * 0.55)}, ${f1(EYE.r * 0.7)}, vObj.z - c.z);
    float ball = smoothstep(${f1(EYE.r * 0.3)}, ${f1(EYE.r * 0.5)}, vObj.z - c.z) * (1.0 - smoothstep(${f1(EYE.r * 1.02)}, ${f1(EYE.r * 1.12)}, length(vObj - c))) * hw[0];
    float ir = length(vObj.xy - c.xy);
    float iris = (1.0 - smoothstep(${f1(EYE.iris * 0.85)}, ${f1(EYE.iris)}, ir)) * onBall * hw[0];
    float pupil = (1.0 - smoothstep(${f1(EYE.iris * 0.38)}, ${f1(EYE.iris * 0.5)}, ir)) * onBall * hw[0];
    hCol = mix(hCol, ${v3(lin(EYE_LOOK.white))}, ball * ${f1(P)});
    hCol = mix(hCol, mix(${v3(lin(EYE_LOOK.iris))}, ${v3(lin(EYE_LOOK.ring))}, smoothstep(${f1(EYE.iris * 0.55)}, ${f1(EYE.iris * 0.92)}, ir)), iris * ${f1(P)});
    hCol = mix(hCol, ${v3(lin(EYE_LOOK.pupil))}, pupil * ${f1(P)});
    // the cast face: one small inlaid dot (CAST.eyeDot)
    float dot_ = (1.0 - smoothstep(${f1(EYE.iris * CAST.eyeDot.r * 0.8)}, ${f1(EYE.iris * CAST.eyeDot.r)}, ir)) * onBall * hw[0] * ${f1(C ? CAST.eyeDot.amt : 0)};
    hCol = mix(hCol, ${v3(lin(CAST.eyeDot.color))}, dot_);
    hRough = mix(hRough, 0.3, dot_);
    iris *= ${f1(P)};
    float cl = length(vObj.xy - c.xy - vec2(${f1(CATCH.dx)}, ${f1(CATCH.dy)}));
    hCatch = max(hCatch, (1.0 - smoothstep(${f1(CATCH.r * 0.6)}, ${f1(CATCH.r)}, cl)) * onBall * hw[0] * ${f1(P)});
    hCavA *= 1.0 - 0.8 * ball;
    hCoat = mix(hCoat, 1.0, max(ball, iris));
    hRough = mix(hRough, 0.12, max(ball, iris));
    // the upper lash line: a fine dark line along the edge of the upper lid (it gives the eye its shape)
    float dx = (vObj.x - c.x) / ${f1(LASH.w)};
    float rim = c.y + ${f1(LASH.y0)} + ${f1(LASH.lift)} * dx * dx + ${f1(LASH.tail)} * max(dx * (k == 0 ? 1.0 : -1.0), 0.0);
    float ld = abs(vObj.y - rim) - ${f1(LASH.half)} * (1.0 - 0.6 * dx * dx);
    float la = max(fwidth(ld), 1e-6);
    float lash = (1.0 - smoothstep(-la, la, ld)) * (1.0 - smoothstep(0.85, 1.0, abs(dx))) * smoothstep(${f1(EYE.z + EYE.r * 0.2)}, ${f1(EYE.z + EYE.r * 0.45)}, vObj.z) * hw[0];
    hCol = mix(hCol, ${v3(lin(C ? CAST.patina : LASH.color))}, ${f1(C ? CAST.lash : LASH.amt)} * lash);
  }
  // the face, painted like a fine porcelain figure: lips (a bowed upper lip, a fuller lower one) and a little warmth in the cheeks
  {
    float x = abs(vObj.x) / ${f1(LIPS.w)};
    float yy = vObj.y - ${f1(LIPS.y)};
    float bow = ${f1(LIPS.upper)} * (1.0 - x * x) * (1.0 - 0.35 * exp(-x * x * 40.0)) + ${f1(LIPS.upper * 0.25)} * exp(-pow((x - 0.32) * 5.0, 2.0));
    float low = ${f1(LIPS.lower)} * (1.0 - x * x);
    float aa = max(fwidth(yy), 1e-6);
    float up = smoothstep(-aa, aa, yy) * (1.0 - smoothstep(bow - aa, bow + aa, yy));
    float dn = (1.0 - smoothstep(-aa, aa, yy)) * smoothstep(-low - aa, -low + aa, yy);
    float lip = max(up, dn) * step(x, 1.0) * smoothstep(0.017, 0.02, vObj.z) * hw[0];
    hCol = mix(hCol, ${v3(lin(LIPS.color))}, lip * mix(${f1(LIPS.amtLower)}, ${f1(LIPS.amtUpper)}, up) * ${f1(P)});
    hCoat = mix(hCoat, 0.5, lip * ${f1(P)});
    vec2 cq = (vec2(abs(vObj.x), vObj.y) - ${`vec2(${f1(BLUSH.c[0])}, ${f1(BLUSH.c[1])})`}) / ${f1(BLUSH.r)};
    float blush = exp(-dot(cq, cq)) * smoothstep(0.008, 0.014, vObj.z) * hw[0];
    hCol = mix(hCol, ${v3(lin(BLUSH.color))}, ${f1(BLUSH.amt)} * blush * ${f1(P)});
    // a soft sheen where the face catches light: forehead, the bridge of the nose, the cheekbones
    float tz = 0.45 * exp(-pow((vObj.y - 0.4455) / 0.004, 2.0) - pow(vObj.x / 0.009, 2.0))
      + exp(-pow((vObj.y - 0.431) / 0.0065, 2.0) - pow(vObj.x / 0.0026, 2.0))
      + exp(-pow((abs(vObj.x) - 0.0112) / 0.003, 2.0) - pow((vObj.y - 0.4318) / 0.0026, 2.0));
    tz = clamp(tz, 0.0, 1.0) * smoothstep(0.009, 0.015, vObj.z) * hw[0];
    hCoat = mix(hCoat, ${f1(SKIN_MODEL.coat)}, tz);
    hRough = mix(hRough, ${f1(SKIN_MODEL.rough)}, tz);
  }
}
vec2 humanPattern(vec3 p){
  vec2 r = vec2(1.0, 0.0);
  gFade = 1.0;
  // the shirt: a fine oxford weave
  {
    float u = (p.x * 0.7071 + p.z * 0.7071) * 2300.0;
    float v = p.y * 2300.0;
    float wv = 0.5 * (lineAA(u, 0.2) + lineAA(v, 0.2));
    float fs = 1.0 - smoothstep(0.1, 0.3, max(fwidth(u), fwidth(v)));
    r.x -= hw[1] * 0.32 * wv * fs;
  }
  // the trousers: fine bone pinstripes engraved down each leg, over a twill
  {
    float side = p.x >= 0.0 ? 1.0 : -1.0;
    float k = clamp((p.y - 0.132) / 0.11, 0.0, 1.0);
    vec2 ax = p.y > 0.226 ? vec2(0.0, -0.001) : vec2(side * mix(0.0234, 0.0215, k), mix(0.002, 0.0005, k));
    float th = atan(p.z - ax.y, p.x - ax.x);
    float s = th * (16.0 / 6.28318);
    float fs = 1.0 - smoothstep(0.12, 0.35, fwidth(s));
    float st = lineAA(s, 0.035) * fs;
    float tw = (p.y + 0.55 * (p.x + p.z)) * 2600.0;
    float ft = 1.0 - smoothstep(0.25, 0.6, fwidth(tw));
    r.x -= hw[2] * (0.35 * lineAA(tw, 0.2) * ft + 0.4 * st);
    r.y += hw[2] * st;
  }
  // the hair: strands combed out from the crown, warped, darker in the grooves
  {
    vec3 q = p - vec3(0.003, 0.466, -0.011);
    float th = atan(q.x, q.z);
    float s = th * (${HAIR_COMB.strands.toFixed(1)} / 6.28318) + ${f1(HAIR_COMB.warp)} * fbm3(p * 520.0);
    float fs = 1.0 - smoothstep(0.3, 0.7, fwidth(s));
    float st = lineAA(s, 0.24) * fs;
    float hairW = hw[3] * smoothstep(0.0, 0.004, length(q.xz));
    r.x -= hairW * 0.75 * st;
    r.y += hairW * st;
  }
  r.x = 1.0 - (1.0 - r.x) * hDepth;
  return r;
}`;
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.vertexShader = need(sh.vertexShader, '#include <common>', `#include <common>\n${pars}`);
    sh.vertexShader = need(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvRegA = regA;\nvRegB = regB;');
    sh.fragmentShader = need(sh.fragmentShader, 'void main() {', `${fpars}\nvoid main() {`);
    sh.fragmentShader = need(sh.fragmentShader, 'gPat = piecePattern(vObj);', 'humanRegions();\n        diffuseColor.rgb = hCol;\n        gPat = humanPattern(vObj);');
    sh.fragmentShader = need(sh.fragmentShader, 'diffuseColor.rgb = mix(diffuseColor.rgb, uCavity, gCav * uCavityAmt);', 'diffuseColor.rgb = mix(diffuseColor.rgb, hCav, gCav * hCavA);');
    sh.fragmentShader = need(sh.fragmentShader, 'diffuseColor.rgb = mix(diffuseColor.rgb, uInk, clamp(gPat.y * uInkAmt, 0.0, 1.0));', 'diffuseColor.rgb = mix(diffuseColor.rgb, hInk, clamp(gPat.y * hInkA, 0.0, 1.0));');
    sh.fragmentShader = need(
      sh.fragmentShader,
      'totalEmissiveRadiance += uBrainCol * uBrainAmt * spot * (uBrainSoft + 1.8 * wire);',
      /* glsl */ `{
            vec3 hq = (vObj - ${v3c(BRAIN_GLOW.c)}) / ${v3c(BRAIN_GLOW.r)};
            float above = vObj.y - (${f1(HAIRLINE.frontY)} + ${f1(HAIRLINE.slope)} * (vObj.z - ${f1(HAIRLINE.frontZ)}));
            float hs = exp(-dot(hq, hq)) * smoothstep(${f1(BRAIN_GLOW.fade[0])}, ${f1(BRAIN_GLOW.fade[1])}, above) * (1.0 - smoothstep(${f1(BRAIN_GLOW.side[0])}, ${f1(BRAIN_GLOW.side[1])}, abs(vObj.x)));
            float w2 = lineAA(fbm3(q * 2.6 + 3.0) * 6.0, ${f1(BRAIN_GLOW.thin)}) + 0.45 * lineAA(fbm3(q * 5.0 + 9.0) * 5.0, ${f1(BRAIN_GLOW.thin * 0.8)});
            w2 *= 1.0 - ${f1(BRAIN_GLOW.strand)} + ${f1(BRAIN_GLOW.strand)} * clamp(gPat.y * 1.5, 0.0, 1.0);
            totalEmissiveRadiance += uBrainCol * uBrainAmt * hs * (${f1(BRAIN_GLOW.base)} + ${f1(BRAIN_GLOW.wire)} * w2);
          }`,
    );
    sh.fragmentShader = need(
      sh.fragmentShader,
      'totalEmissiveRadiance += uGlowCol * uGlow * (fres * 1.5 + 0.02);',
      `totalEmissiveRadiance += uGlowCol * uGlow * (fres * 1.5 + 0.02) * hGlow;
          totalEmissiveRadiance += ${v3c(SKIN_MODEL.rim)} * fres * hw[0] * ${f1(P)};
          totalEmissiveRadiance += vec3(${f1(CATCH.amt)}) * hCatch;`,
    );
    sh.fragmentShader = need(sh.fragmentShader, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = hRough;');
    sh.fragmentShader = need(sh.fragmentShader, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = hMetal;');
    sh.fragmentShader = need(
      sh.fragmentShader,
      '#include <lights_physical_fragment>',
      '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= hCoat;\n#endif\n#ifdef USE_SHEEN\n material.sheenColor *= hSheen;\n#endif',
    );
  };
  const wipe = addWipe(m, 'piece-human');
  return Object.assign(m, { wipe });
}

// ====================================================================== the figure

/** a book (the human's "tools"): leather boards, a gilt band on the spine, ivory page edges */
function bookMesh() {
  const g = new THREE.Group();
  const leather = pieceMaterial({ color: 0x3a1d14, roughness: 0.42, clearcoat: 0.5, cavity: 0x0a0402, cavityAmt: 0.5 });
  const pages = pieceMaterial({ color: 0xece2cc, roughness: 0.7, cavity: 0x5a4a30, cavityAmt: 0.4 });
  const gilt = pieceMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 1 });
  const W = 0.0052, H = 0.03, D = 0.022;
  const mk = (geo: THREE.BufferGeometry, mat: PieceMat, x: number, y: number, z: number) => {
    geo.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(1), 1));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  mk(new THREE.BoxGeometry(W, H, D), leather, 0, 0, 0);
  mk(new THREE.BoxGeometry(W * 0.72, H * 0.94, 0.001), pages, 0, 0, D / 2 + 0.0002);
  mk(new THREE.BoxGeometry(W * 1.04, 0.0016, D * 1.01), gilt, 0, H * 0.32, 0);
  mk(new THREE.BoxGeometry(W * 1.04, 0.0016, D * 1.01), gilt, 0, -H * 0.32, 0);
  return { group: g, mats: [leather, pages, gilt] };
}

/** the modern human on its own (figure root: y = 0 is the top of the base) */
export function buildHuman(): Built & { wipe: WipeUniforms } {
  const geo = humanGeometry();
  const mat = humanMaterial();
  const rig: Rig = makeRig(HUMAN_J, HUMAN_P);
  const fig = new THREE.Group();
  const meshes = [geo.body, geo.head, geo.handL, geo.handR].map((g) => {
    const m = new THREE.SkinnedMesh(g, mat);
    m.frustumCulled = false;
    fig.add(m);
    return m;
  });
  meshes[0].add(rig.bones[0]);
  fig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(rig.bones);
  for (const m of meshes) m.bind(skeleton, m.matrixWorld.clone());
  const B = rig.bones;
  // the book, held upright in the crook of the right arm
  const book = bookMesh();
  const bookAt = boneMarker(B[10], [-HUMAN_J[7][0] + 0.0068, 0.226, 0.012]);
  bookAt.add(book.group);
  book.group.visible = false;
  const anchors: Partial<Record<AnchorName, THREE.Object3D>> = {
    top: boneMarker(B[4], [0, 0.505, 0]),
    head: boneMarker(B[4], [0, 0.434, 0.012]),
    brain: boneMarker(B[4], BRAIN_C),
    weapon: boneMarker(B[10], [-HUMAN_J[7][0] + 0.0003, 0.207, 0.003]),
    center: boneMarker(B[2], [0, 0.3, 0]),
  };
  // the soles (heel and ball of each foot): the lowest is pinned to the base
  const soles = [
    boneMarker(B[13], [0.0245, 0, -0.012]),
    boneMarker(B[13], [0.0255, 0, 0.034]),
    boneMarker(B[16], [-0.0245, 0, -0.012]),
    boneMarker(B[16], [-0.0255, 0, 0.034]),
  ];
  const inv = new THREE.Matrix4();
  const tv = new THREE.Vector3();
  const S = STANCE;
  return {
    fig,
    height: HUMAN_H,
    baseR: 0.22,
    mats: [mat, ...book.mats],
    anchors,
    goldBase: true,
    wipe: mat.wipe,
    apply(p: PieceParams) {
      const t = p.time ?? 0;
      const sag = smooth01(p.sag ?? 0);
      const br = Math.sin(t * S.breathRate);
      resetRig(rig);
      // contrapposto: weight on the right leg, the left knee relaxed, the shoulders countering the hips
      B[0].rotation.z = S.hipTilt;
      B[1].rotation.z = -S.hipTilt * 0.4;
      B[2].rotation.z = S.chestTilt * 0.6;
      B[2].rotation.x = -0.01 + S.breath * br + 0.14 * sag;
      B[1].rotation.x = 0.12 * sag;
      B[3].rotation.x = 0.004 * br + 0.2 * sag;
      B[3].rotation.z = -S.chestTilt * 0.3;
      B[4].rotation.set(0.3 * sag + 0.003 * br, S.headTurn + (p.look ?? 0), S.headTilt);
      B[4].scale.setScalar(S.headScale);
      B[4].position.y -= S.neckDrop; // the head sits down on the neck (a shorter, sturdier neck than the sculpt's rest)
      B[11].rotation.x = -S.freeKnee * 0.55 - 0.12 * sag;
      B[12].rotation.x = S.freeKnee + 0.22 * sag;
      B[13].rotation.x = -S.freeKnee * 0.45;
      B[11].rotation.z = 0.012;
      B[14].rotation.x = -0.12 * sag;
      B[15].rotation.x = 0.22 * sag;
      // arms hang loose, elbows soft
      for (const [ua, fa, hd, s] of [
        [5, 6, 7, 1],
        [8, 9, 10, -1],
      ] as const) {
        B[ua].rotation.z = s * S.armOut * 0.5;
        B[ua].rotation.x = 0.03 - 0.08 * sag + 0.004 * br;
        B[fa].rotation.x = -S.elbow;
        B[hd].rotation.x = -S.wrist;
        B[hd].rotation.y = s * 0.12;
      }
      // holding: 'tools' is a book in the crook of the right arm
      const hold = p.holding === 'tools';
      book.group.visible = hold;
      if (hold) {
        B[8].rotation.x = -0.25;
        B[8].rotation.z = -0.05;
        B[9].rotation.x = -1.35;
        B[9].rotation.y = 0.35;
        B[10].rotation.x = 0.2;
      }
      // keep the soles on the base
      fig.updateWorldMatrix(true, true);
      inv.copy(fig.matrixWorld).invert();
      let low = 1e9;
      for (const o of soles) low = Math.min(low, o.getWorldPosition(tv).applyMatrix4(inv).y);
      B[0].position.y += -low;
      // the brain lights as wiring under the cranium
      mat.u.uBrainAmt.value = Math.max(0, Math.min(1, p.brain ?? 0));
    },
  };
}
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth01 = (x: number) => {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
};

/**
 * The ape piece with the modern human inside it: the evolve dial runs the ape
 * up to HUMAN_SWAP.from, swaps it for the human between .from and .to (a seam
 * of light climbing from the feet), and shows only the human after that.
 * Anchors follow whichever figure shows (blended across the swap).
 */
export function withHuman(ape: Built): Built {
  const hu = buildHuman();
  const fig = new THREE.Group();
  fig.add(ape.fig, hu.fig);
  const apeWipe = addWipe(ape.mats[0], 'piece-ape-wipe');
  const names: AnchorName[] = ['top', 'head', 'brain', 'weapon', 'center'];
  const anchors: Partial<Record<AnchorName, THREE.Object3D>> = {};
  for (const n of names) {
    const o = new THREE.Object3D();
    fig.add(o);
    anchors[n] = o;
  }
  const inv = new THREE.Matrix4();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  // the ape's held props (torch, spear, axe) hang off its hand: they go when the seam passes the hand
  const apeProps = ape.anchors.weapon ? [...ape.anchors.weapon.children] : [];
  return {
    fig,
    height: ape.height,
    baseR: ape.baseR,
    mats: [...ape.mats, ...hu.mats],
    anchors,
    goldBase: ape.goldBase,
    apply(p) {
      const e = p.evolve ?? 0;
      const w = p.human !== undefined ? clamp01(p.human) : smooth01((e - HUMAN_SWAP.from) / (HUMAN_SWAP.to - HUMAN_SWAP.from));
      ape.apply(p);
      hu.apply(p);
      ape.fig.visible = w < 1;
      hu.fig.visible = w > 0;
      const swapping = w > 0 && w < 1;
      const y = -0.012 + w * (HUMAN_H + 0.024);
      apeWipe.uWipeY.value = y;
      apeWipe.uWipeDir.value = swapping ? -1 : 0;
      hu.wipe.uWipeY.value = y;
      hu.wipe.uWipeDir.value = swapping ? 1 : 0;
      if (swapping && y > 0.2) for (const o of apeProps) o.visible = false;
      // anchors: blend the two figures' anchors across the swap
      fig.updateWorldMatrix(true, true);
      inv.copy(fig.matrixWorld).invert();
      for (const n of names) {
        const oa = ape.anchors[n] ?? ape.anchors.center!;
        const ob = hu.anchors[n] ?? hu.anchors.center!;
        oa.getWorldPosition(a).applyMatrix4(inv);
        ob.getWorldPosition(b).applyMatrix4(inv);
        anchors[n]!.position.copy(a.lerp(b, w));
      }
    },
  };
}
