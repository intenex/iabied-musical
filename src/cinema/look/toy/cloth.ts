import * as THREE from 'three';
import { DIMS, bindJoints, hipHeight, type CharId, type V3 } from './rig.ts';
import type { VinylOpts } from './materials.ts';

/**
 * DESIGNER TOY · CLOTH (anim-r3): the garments as fabric you can feel.
 *
 * clothFor(id, piece, geometry, mk) dresses one garment piece: it makes the piece's material with the wardrobe's own
 * maker (`mk`, character.ts `look`: a vinyl() material, so the wrap light, the baked occlusion, the exposure key, the
 * table's fill and the room's reflection all work as on every other piece), then adds the fabric on top of it in the
 * shader. A piece with no fabric here returns null and keeps the wardrobe's vinyl.
 *
 * THE GARMENT'S OWN COORDINATES. Nothing here has UVs. Every pattern is drawn in coordinates worked out in the fragment
 * shader from the REST position (vRest, before skinning: the pattern rides the surface), in metres on the surface:
 *   the body (part 0)   x: the distance round a rounded rectangle about the trunk (BODY: flat front and back, round
 *                       sides), from the back's middle, mirrored left and right, so columns run straight up the front and
 *                       the back and turn the sides without smearing; y: the height, curling over the shoulder line
 *                       (YOKE) so rows cross the top of the shoulders instead of stretching along them.
 *   a sleeve (part 1)   x: the angle round the arm's centreline (a whole number of columns round it: no seam); y: the
 *                       distance along the centreline, which rounds the bind pose's bent elbow on an arc (LIMB_ARC), so
 *                       rows stay square to the arm above and below the elbow.
 *   a trouser leg       the same round the leg's centreline (hip, the bind pose's bent knee, ankle), for what lies past the
 *                       hip joint along the thigh; the seat and waist take the body's. Its angle is 0 on the inseam and
 *                       wraps on the outseam, where the seams are drawn.
 * `part` is the sculpt's own attribute (sculpt.ts meshSkinned: 0 the body, 1 the sleeves); the sleeve leaves the body
 * at a real crossing of two meshes, which reads as the set-in seam it is.
 *
 * CALM IN WIDES. Every pattern knows the pixel's footprint on the cloth (metres of rest surface per pixel) and fades each
 * of its scales to that scale's own mean before the scale is under ~3 pixels: rows first, then columns, then nothing but
 * the yarn's broad colour. The means are worked out from the same profiles (KNIT_MEANS ...), so a close and a wide of the
 * same cloth have the same tone and nothing pops or crawls between them.
 *
 * `&toycloth=off` puts the wardrobe's vinyl back on everything (the A/B), `&toycloth=nofuzz` drops the fuzz's shells;
 * `&toyclothdbg=1` draws the coordinates
 * (red: x in columns, green: y in rows, blue: the bands), 2 the footprint's fades, 3 the wear.
 */

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const CLOTH_OFF = Q.get('toycloth') === 'off';
const CLOTH_DBG = Number(Q.get('toyclothdbg') ?? 0);

type Kind = 'knit' | 'weave' | 'twill' | 'button';

interface Fabric {
  kind: Kind;
  /** the yarn's colour, and the second colour (knit: the factor on it deep between stitches; weave and twill: the weft) */
  color: number;
  color2: [number, number, number] | number;
  /** vinyl()'s options under the fabric */
  base: Partial<VinylOpts>;
  /** the physical material's own (after vinyl made it) */
  specular?: number;
  /** x: a column's (thread's) width, y: a row's height (figure metres), z: the relief's depth (figure metres) */
  gauge: [number, number, number];
  /** how far the trunk's garment stands off the body (sculpt.ts addTorso's `off`): the coordinates' rectangle follows it */
  off: number;
  /** the open front's edge as sculpt.ts cuts it (FRONTS.open): half-width = o0 + o1 * smoothstep(y0, y1, y), the heights from the hip's; `band` the band's width along it (the placket; sculpt.ts FRONTS.band.w) */
  open?: { o0: number; o1: number; y0: number; y1: number; band: number };
  /** knit: the ribbed bands are the sculpt's `knit` attribute (hem, front band, collar, cuffs). Above `hem` (m over the hip) a band on the body is the front band or the collar: ribs along both, by the attribute's own phase (the distance from the opening's edge over `rib` m, sculpt.ts) */
  bands?: { hem: number; rib: number };
  /** knit: the ribs' width (hem, cuff), their spacing along the front band, their relief over the stitches', how many round a cuff */
  rib?: { w: number; h: number; depth: number; cuff: number };
  /** knit: a ribbed neckline as sculpt.ts topPiece cuts it (TEE_NECK: the ellipsoid's centre over the hip's height and its z, its radii; TEE_RIB.r) and how many ribs round it */
  neck?: { y: number; z: number; r: [number, number, number]; rib: number; ribs: number };
  /** how much the convex places (folds, edges: the clWear attribute) lighten (knit, twill) or go to the weft (weave) */
  wear?: number;
  /** the sewing thread's colour (weave, twill) */
  thread?: number;
  /** weave: the shirt's sewing as sculpt.ts places it (FELIX_SHIRT): the shirt-tail hem's height from the hip's in the middle and at the sides, the pocket (its middle's height from the hip's, half-width, half-height, its gap from the placket, its top hem's depth), the back yoke's height from the hip's, the buttons' heights from the hip's */
  sewing?: { tail: [number, number]; pocket: { y: number; w: number; h: number; gap: number; hem: number }; yoke: number; buttons: [number, number, number, number] };
  /** weave: the shirt's collar as sculpt.ts shapes it (FRONTS.hole and .collar): the neckline's half-width, its reach behind and in front of the neck's axis, how far under the neck's joint it starts; the collar's width, its lower edge's height over the hip at the nape, each leaf's point (its height over the hip, its lower edge's slope) */
  collar?: { x: number; back: number; front: number; down: number; w: number; nape: number; point: number; slope: number };
  /** twill: the weft's share of what shows, the front of the thigh's fade (jeans) */
  weft?: number;
  fade?: number;
  /**
   * knit: the yarn's fuzz. `amt`: how much brighter the cloth goes at a grazing angle (fibres standing off it catch the light),
   * `pow` how grazing; `shells` thin shells of fibres over the cloth (clothShells), the outermost `len` (figure metres) off it,
   * `alpha` their density, `tone` their colour over the cloth's (under 1: never brighter than the cloth): a faint soft edge, seen against dark
   */
  fuzz?: { amt: number; pow: number; shells: number; len: number; alpha: number; tone: number };
  /** knit: a dropped-shoulder seam, a welt round the sleeve this far down the arm from the shoulder joint (figure metres; just past where sculpt.ts's stub ends, SLEEVE.end of the upper arm) */
  drop?: number;
}

// ---------------------------------------------------------------------------------------------- the wardrobe's fabrics
/**
 * JUNE'S CARDIGAN: an oatmeal knit, a soft small stockinette: columns of V stitches 6 mm wide and 3.4 mm tall in figure
 * units, 0.8 mm of relief, valleys only a little darker than the yarn (the director's review, 2026-11-14: at 11.5 x 6.4 mm
 * with dark valleys it was a big hard herringbone, a tyre tread, next to ref_030 and ref_045 at the film's own shot sizes;
 * my own 3x crops of the reference had made the stitches look twice their size). Earlier notes: (the reference's
 * sleeve shows ~14 columns across it and its half front ~11, ref_030: at 6.8 x 4 mm ours showed twice that and read as a
 * fine rib, at 9.5 x 5.4 still a size too fine next to it), 1.7 mm of relief (at 2.7, and still at 2.1, every strand had a lit and a dark
 * side, hard chevrons pressed in plastic: the reference's stitches read by the dark between them, on soft matt yarn);
 * valleys between the columns go to color2 of the yarn's colour (dark and deep in the reference).
 */
const CARDIGAN: Fabric = {
  kind: 'knit',
  color: 0xcbbca6,
  color2: [0.74, 0.7, 0.66],
  // (a low sheen and next to no grazing lift: at 1 and 0.5 the cardigan's rim was brighter than the cloth, part of the outline)
  base: { rough: 0.96, sheen: 0.4, sheenColor: 0x3e372f, sheenRough: 0.75, coat: 0, wrap: 0.42, sss: [0.85, 0.66, 0.5], speckle: 0, aoAlb: 0.6 },
  specular: 0.12,
  gauge: [0.006, 0.0034, 0.0008],
  off: 0.017,
  bands: { hem: -0.035, rib: 0.0062 },
  rib: { w: 0.0042, h: 0.0034, depth: 0.7, cuff: 36 },
  fuzz: { amt: 0.04, pow: 3, shells: 2, len: 0.002, alpha: 0.16, tone: 0.62 },
  drop: 0.062,
};
/**
 * THE TEES: jersey, the cardigan's stitch at a fine gauge (wales 1.5 mm, rows 1.1 mm in figure units: a real jersey's 0.7 mm
 * never resolves; these show as a fine upright grain in a close and are gone, to their mean, in a medium shot), shallow, the
 * valleys barely darker; a ribbed neckline; a little lighter along folds (wear).
 */
const jersey = (color: number, sheenColor: number, y: number, z: number, r: [number, number, number], rib: number): Fabric => ({
  kind: 'knit',
  color,
  color2: [0.78, 0.77, 0.76],
  base: { rough: 0.94, sheen: 0.7, sheenColor, sheenRough: 0.65, coat: 0, wrap: 0.34, speckle: 0, aoAlb: 0.65 },
  specular: 0.15,
  gauge: [0.0015, 0.0011, 0.00022],
  off: 0.0015,
  rib: { w: 0.0022, h: 0.0022, depth: 2.2, cuff: 60 },
  neck: { y, z, r, rib, ribs: 150 },
  wear: 0.16,
});
/**
 * FELIX'S OVERSHIRT: blue chambray, a plain weave of blue warp (up the body, along the sleeves) and pale weft. Threads
 * 0.9 mm in figure units (stylised: a real chambray's 0.3 mm never resolves), slubs in both directions; double-needle
 * seams down the placket, round the pocket and along the hem in pale thread; buttonholes on the wearer's left front.
 */
const CHAMBRAY: Fabric = {
  kind: 'weave',
  color: 0x214e8c,
  color2: 0x8fa6c4,
  base: { rough: 0.9, sheen: 0.35, sheenColor: 0x33455c, sheenRough: 0.6, coat: 0, wrap: 0.32, speckle: 0, aoAlb: 0.6 },
  specular: 0.2,
  gauge: [0.0009, 0.0009, 0.00012],
  off: 0.012,
  open: { o0: 0.036, o1: 0.018, y0: 0.12, y1: 0.27, band: 0.017 },
  wear: 0.45,
  thread: 0xd9d4c4,
  sewing: { tail: [-0.056, -0.03], pocket: { y: 0.152, w: 0.027, h: 0.031, gap: 0.006, hem: 0.009 }, yoke: 0.222, buttons: [0.02, 0.08, 0.14, 0.2] },
  collar: { x: 0.068, back: 0.05, front: 0.062, down: 0.05, w: 0.024, nape: 0.244, point: 0.228, slope: 1.9 },
};
/**
 * THE TROUSERS: a twill (diagonal ribs 1.3 mm apart in figure units), the pale weft showing between them. Felix's jeans:
 * dark indigo, the weft's share higher, slubs down the warp, the thighs' fronts faded, the outseam and inseam felled with
 * tan thread, a stitched hem. June's: a smooth dark twill, tone on tone.
 */
const JEANS: Fabric = {
  kind: 'twill',
  color: 0x1f2c4a,
  color2: 0x6f7d99,
  base: { rough: 0.92, sheen: 0.35, sheenColor: 0x2a3344, sheenRough: 0.6, coat: 0, wrap: 0.3, speckle: 0, aoAlb: 0.65 },
  specular: 0.18,
  gauge: [0.0013, 0.0013, 0.00016],
  off: 0.006,
  weft: 0.15,
  fade: 0.28,
  wear: 0.14,
  thread: 0xb98a4e,
};
const TROUSERS: Fabric = {
  kind: 'twill',
  color: 0x262a35,
  color2: 0x5d6270,
  base: { rough: 0.9, sheen: 0.4, sheenColor: 0x30333c, sheenRough: 0.55, coat: 0, wrap: 0.3, speckle: 0, aoAlb: 0.65 },
  specular: 0.2,
  gauge: [0.0012, 0.0012, 0.00012],
  off: 0.006,
  weft: 0.12,
  fade: 0.08,
  wear: 0.12,
  thread: 0x30343f,
};
/** FELIX'S BUTTONS: dark horn, four holes, sewn with the shirt's thread */
const BUTTON: Fabric = {
  kind: 'button',
  color: 0x6b4a36,
  color2: 0xd9d4c4,
  base: { rough: 0.42, sheen: 0, coat: 0.35, coatRough: 0.3, wrap: 0.15, speckle: 0, aoAlb: 0.5 },
  gauge: [0.0045, 0.0045, 0],
  off: 0.012,
  open: CHAMBRAY.open,
  sewing: CHAMBRAY.sewing,
};

const FABRICS: Partial<Record<CharId, Record<string, Fabric>>> = {
  june: { outer: CARDIGAN, top: jersey(0x3a3b42, 0x34353a, 0.33, 0.02, [0.07, 0.085, 0.075], 0.006), legs: TROUSERS },
  felix: { outer: CHAMBRAY, top: jersey(0xdba53a, 0x6e5320, 0.322, -0.004, [0.07, 0.052, 0.058], 0.0062), legs: JEANS, trim: BUTTON },
};

// ---------------------------------------------------------------------------------------------- the coordinates' constants
/**
 * the trunk's rounded rectangle: its corner radius over its half-depth. 1: a stadium, flat front and back with half-round
 * sides, the nearest to the trunk's oval sections (at 0.66 the waist's side lay well inside the corner's arc, where the
 * columns drew 40% narrower: a dense net of stitches under the arm in the wides)
 */
const BODY_CORNER = 1;
/**
 * a limb's arc: the centreline's radius round the bind pose's bent elbow and knee (figure metres; wider than any sleeve or
 * leg, so no row folds over). At 0.07 the rows inside the elbow drew 3.5x closer, a fan of arcs in the crook of June's arm;
 * at 0.11 under 2x
 */
const LIMB_ARC = 0.11;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

const openAtY = (o: NonNullable<Fabric['open']>, y: number) => o.o0 + o.o1 * sstep(o.y0, o.y1, y);
/** a limb's uniforms: its middle joint, the two bones' directions, the hinge's axis, the arc's inward direction, (the first bone's length, the arc's tangent length, its radius, the bend) */
function limb(pre: string, S: V3, E: V3, W: V3) {
  const a1 = nrm(sub(E, S)), a2 = nrm(sub(W, E));
  const n = nrm(cross(a1, a2));
  const c = dot(a1, a2);
  const c1 = nrm([a2[0] - a1[0] * c, a2[1] - a1[1] * c, a2[2] - a1[2] * c]);
  const th = Math.acos(Math.max(-1, Math.min(1, c)));
  const t = LIMB_ARC * Math.tan(th / 2);
  const L1 = Math.hypot(...sub(E, S));
  return {
    [`${pre}S`]: { value: new THREE.Vector3(...S) },
    [`${pre}E`]: { value: new THREE.Vector3(...E) },
    [`${pre}A1`]: { value: new THREE.Vector3(...a1) },
    [`${pre}A2`]: { value: new THREE.Vector3(...a2) },
    [`${pre}N`]: { value: new THREE.Vector3(...n) },
    [`${pre}C1`]: { value: new THREE.Vector3(...c1) },
    [`${pre}K`]: { value: new THREE.Vector4(L1, t, LIMB_ARC, th) },
  };
}

function coordUniforms(id: CharId, f: Fabric) {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  // the trunk: half-width, half-depth, corner radius, the middle's z
  // (the half-width between the waist's and the widest of the hips and chest)
  const a = (Math.max(d.pelvis[0], d.chestR[0]) + d.waist[0]) / 2 + f.off;
  const b = (d.pelvis[2] + d.chestR[2]) / 2 + f.off;
  const r = b * BODY_CORNER;
  const half = 2 * (a - r + (b - r)) + Math.PI * r;
  // (a whole number of columns in half the way round: a column going over the shoulder meets itself on the back)
  const cw = f.kind === 'knit' ? half / Math.round(half / f.gauge[0]) : f.gauge[0];
  // a whole number of columns round the sleeve at its upper radius
  const sleeveR = d.upperR + f.off + 0.004;
  const cols = Math.max(8, Math.round((Math.PI * 2 * sleeveR) / cw));
  // the trouser leg's hem: its distance along the leg's centreline (legsPiece ends the leg 0.94 down the shin)
  const kneeTh = Math.acos(Math.max(-1, Math.min(1, dot(nrm(sub(J.shinL, J.thighL)), nrm(sub(J.footL, J.shinL))))));
  const kneeT = LIMB_ARC * Math.tan(kneeTh / 2);
  const hemS = d.thigh - kneeT + LIMB_ARC * kneeTh + (0.94 * d.shin - kneeT);
  const sew = f.sewing;
  return {
    clScale: { value: d.S },
    ...limb('clArm', J.upperL, J.foreL, J.handL),
    ...limb('clLeg', J.thighL, J.shinL, J.footL),
    clBodyK: { value: new THREE.Vector4(a, b, r, -0.006) },
    clYokeK: { value: new THREE.Vector4(hy + d.shoulderY + 0.006, -0.014, 0.046 + f.off, hy + d.neck) },
    clGauge: { value: new THREE.Vector4(cw, f.gauge[1], f.gauge[2], cols) },
    clBandK: { value: f.open ? new THREE.Vector4(f.open.o0, f.open.o1, hy + f.open.y0, hy + f.open.y1) : new THREE.Vector4(0, 0, 0, 1) },
    clBandW: { value: new THREE.Vector2(f.open?.band ?? 0, d.neckR) },
    clBands: { value: f.bands ? new THREE.Vector4(hy + f.bands.hem, f.bands.rib / (f.rib?.w ?? f.bands.rib), 0, 0) : new THREE.Vector4(-1, 0, 0, 0) },
    clRib: { value: new THREE.Vector4(f.rib?.w ?? 0.005, f.rib?.h ?? 0.004, f.rib?.depth ?? 0.5, f.rib?.cuff ?? 30) },
    clNeck: { value: f.neck ? new THREE.Vector4(hy + f.neck.y, f.neck.z, Math.min(...f.neck.r), f.neck.rib) : new THREE.Vector4(0, 0, 0, 0) },
    clNeckR: { value: new THREE.Vector3(...(f.neck?.r ?? [1, 1, 1])) },
    clNeckRibs: { value: f.neck?.ribs ?? 0 },
    clWearK: { value: f.wear ?? 0 },
    clDrop: { value: f.drop ?? 0 },
    clThread: { value: new THREE.Color(f.thread ?? 0xffffff) },
    // (the hem's height in the middle, the leg's hem along its centreline, the twill's weft and fade)
    clSew: { value: new THREE.Vector4(sew ? hy + sew.tail[0] : -1, hemS, f.weft ?? 0, f.fade ?? 0) },
    // (the shirt-tail's rise to the sides, the back yoke's height, the buttons' inset from the front's edge)
    clSew2: { value: new THREE.Vector3(sew ? sew.tail[1] - sew.tail[0] : 0, sew ? hy + sew.yoke : -9, (f.open?.band ?? 0) / 2) },
    clPocket: { value: sew && f.open ? new THREE.Vector4(openAtY(f.open, sew.pocket.y) + f.open.band + sew.pocket.gap + sew.pocket.w, hy + sew.pocket.y, sew.pocket.w, sew.pocket.h) : new THREE.Vector4(0, -9, 0, 0) },
    clPocketHem: { value: sew?.pocket.hem ?? 0 },
    // (the collar: the neckline's radii and its floor; the collar's width, its nape edge, the leaf's point and slope; the front's edge at the point)
    clCol1: { value: f.collar ? new THREE.Vector4(f.collar.x, f.collar.back, f.collar.front, hy + d.neck - f.collar.down) : new THREE.Vector4(0, 1, 1, 0) },
    clCol2: { value: f.collar ? new THREE.Vector4(f.collar.w, hy + f.collar.nape, hy + f.collar.point, f.collar.slope) : new THREE.Vector4(0, 0, 0, 1) },
    clCol3: { value: f.collar && f.open ? openAtY(f.open, f.collar.point) : 0 },
    clBtnY: { value: sew ? new THREE.Vector4(...sew.buttons.map((y) => hy + y)) : new THREE.Vector4(-9, -9, -9, -9) },
  };
}

// ---------------------------------------------------------------------------------------------- the knit's profiles (GLSL and their means)
/**
 * THE KNIT. A column is a round cord (a half-round section to the power KNIT.valley: steep walls into a narrow dark valley
 * between columns) of two leaning legs (a V, point down) with a shallow crease where they meet (KNIT.mid); along a leg each
 * loop is a round strand (KNIT.round) over a crease (KNIT.base of the height left in it). KNIT.slant: how many rows a leg
 * climbs from the column's middle to its edge. The colour goes to the valley's with the cavity: KNIT.cavA across (how far up
 * the profile the dark reaches), KNIT.cavR along (the crease between loops keeps KNIT.gap of the colour). The ribbed bands
 * (hem, cuffs, the front band and collar, a tee's neckline): round ribs (Fabric.rib).
 */
const KNIT = { slant: 1.0, round: 2.0, mid: 0.18, valley: 0.6, base: 0.45, cavA: 0.7, cavR: 0.8, gap: 0.8, ribRound: 2.2, ribCav: 0.5, fibre: 0.16, bead: 0.3 };
/** the dropped shoulder's seam: the welt's half-width (figure metres), how much it flattens the stitches under it, how far it stands up and its groove goes down (of the relief), how dark the groove */
const DROP = { w: 0.0032, flat: 0.5, up: 0.55, down: 0.5, dark: 0.4 };
const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const knitA = (afc: number) => Math.max(0, 1 - 4 * afc * afc) ** KNIT.valley * (afc < 0.25 ? 1 - KNIT.mid * (1 - afc * 4) ** 2 : 1);
const knitS = (fr: number) => 1 - (Math.abs(fr - 0.5) * 2) ** KNIT.round;
const ribS = (fr: number) => 1 - (Math.abs(fr - 0.5) * 2) ** KNIT.ribRound;
function mean(f: (x: number) => number, a: number, b: number) {
  let s = 0;
  const N = 400;
  for (let i = 0; i < N; i++) s += f(a + ((i + 0.5) / N) * (b - a));
  return s / N;
}
/** the means each scale fades to: the height across a column and along a leg, the colour's cavity across and along, the ribs' height and cavity */
const KNIT_MEANS = {
  hA: mean(knitA, 0, 0.5),
  hS: mean((x) => KNIT.base + (1 - KNIT.base) * knitS(x), 0, 1),
  cA: mean((x) => sstep(0, KNIT.cavA, knitA(x)), 0, 0.5),
  cS: mean((x) => KNIT.gap + (1 - KNIT.gap) * sstep(0, KNIT.cavR, knitS(x)), 0, 1),
  hR: mean(ribS, 0, 1),
  cR: mean((x) => sstep(0, KNIT.ribCav, ribS(x)), 0, 1),
};

/**
 * THE WEAVE (chambray). Plain weave: warp threads up the cloth and weft across it, each over one and under one. WEAVE.weft:
 * the share of the surface the pale weft shows on (a chambray's warp is the denser); slubL: the slubs' length in threads
 * (thick places in a thread, each thread its own: streaks along the warp and across it, the heathered look that still
 * reads when the threads themselves don't); slub: their strength on the weft's share; mottle: a broad tone variation.
 */
const WEAVE = { weft: 0.22, slubL: 12, slub: 0.42, mottle: 0.05 };
/**
 * SEWING. A stitch: thread STITCH.w wide (half), STITCH.len long with STITCH.gap of each left bare, standing STITCH.up of the
 * weave's relief proud; the cloth dimples STITCH.dip of it along a seam, STITCH.seamW wide. The placket's two rows lie PLACKET.a
 * inside each of its edges; the pocket's row POCKET_IN inside its edge, the hem's HEM_UP above it; a buttonhole is
 * HOLE.len long and HOLE.w wide, on the placket's middle (where sculpt.ts trimPiece sews the buttons on the other front).
 * Jeans: the outseam and inseam are felled, FELL.w wide with a row FELL.row either side (the inseam's two, the outseam's one).
 */
const STITCH = { w: 0.00042, len: 0.0027, gap: 0.32, up: 3, dip: 5, seamW: 0.0022 };
const PLACKET = { a: 0.003 };
/** the shirt's back yoke seam (its height is the sculpt's, Fabric.sewing.yoke): the two rows' gap */
const YOKE = { gap: 0.0042 };
const POCKET_IN = 0.003;
/** the collar's row: this far inside its edge */
const COLLAR_IN = 0.003;
const HEM_UP = 0.008;
const HOLE = { len: 0.0038, w: 0.0008 };
const FELL = { w: 0.005, row: 0.0032, hem: 0.011 };
/** the twill: the ribs' roundness, how far down a rib the weft shows, the slubs' length in threads and strength */
const TWILL = { round: 2, weftTo: 0.6, slubL: 30, slub: 0.7 };
const TWILL_MEANS = { h: mean((x) => 1 - (Math.abs(x - 0.5) * 2) ** TWILL.round, 0, 1), w: mean((x) => 1 - sstep(0, TWILL.weftTo, 1 - (Math.abs(x - 0.5) * 2) ** TWILL.round), 0, 1) };

const fl = (x: number) => (Number.isInteger(x) ? `${x}.0` : `${x}`);

const GLSL_PARS = /* glsl */ `
#define CL_TAU 6.2831853
uniform float clScale;
uniform vec3 clArmS; uniform vec3 clArmE; uniform vec3 clArmA1; uniform vec3 clArmA2; uniform vec3 clArmN; uniform vec3 clArmC1; uniform vec4 clArmK;
uniform vec3 clLegS; uniform vec3 clLegE; uniform vec3 clLegA1; uniform vec3 clLegA2; uniform vec3 clLegN; uniform vec3 clLegC1; uniform vec4 clLegK;
uniform vec4 clBodyK; uniform vec4 clYokeK; uniform vec4 clGauge; uniform vec4 clBandK; uniform vec2 clBandW;
uniform vec4 clRib; uniform vec4 clNeck; uniform vec3 clNeckR; uniform float clNeckRibs; uniform float clWearK; uniform float clDrop; uniform vec4 clBands;
uniform vec3 clColor2; uniform vec3 clThread; uniform vec4 clSew; uniform vec3 clSew2; uniform vec4 clPocket; uniform float clPocketHem; uniform vec4 clBtnY; uniform vec4 clCol1; uniform vec4 clCol2; uniform float clCol3;
varying vec3 vClA;
varying float vClPh;
// what the colour step works out for the normal step, and the pixel's footprint for the patterns
vec3 clGrad = vec3(0.0);
float clFpG = 0.0;

// THE BODY'S COORDINATES (metres): x round the trunk's rounded rectangle from the back's middle (the same on the left and the
// right), y the height, curling over the shoulder line
vec2 clBody(vec3 p) {
  float a = clBodyK.x, b = clBodyK.y, r = clBodyK.z;
  vec2 q = vec2(abs(p.x), abs(p.z - clBodyK.w));
  vec2 e = q - vec2(a - r, b - r);
  float ul;
  if (e.x <= 0.0) ul = q.x;
  else if (e.y <= 0.0) ul = (a - r) + r * 1.5707963 + (b - r) - q.y;
  else ul = (a - r) + r * atan(e.x, e.y);
  // (above the armpit there is no side to turn: the columns run straight on over the shoulder's top to the sleeve's seam,
  // where a turn about the corner drew them fanning to a point on the shoulder's cap)
  ul = mix(ul, q.x, smoothstep(clYokeK.x - 0.1, clYokeK.x - 0.04, p.y));
  float hp = 2.0 * ((a - r) + (b - r)) + 3.14159265 * r;
  float u = p.z >= clBodyK.w ? hp - ul : ul;
  float v = p.y;
  if (p.y > clYokeK.x) v = clYokeK.x + clYokeK.z * atan(p.y - clYokeK.x, abs(p.z - clYokeK.y));
  return vec2(u, v);
}
// A LIMB'S COORDINATES, for the left one (mirror x for the right): the angle round the centreline, the distance along it
// from its first joint, the distance from it. The centreline: the first bone, an arc round the bind pose's bend, the second
vec3 clLimb(vec3 p, vec3 E, vec3 A1, vec3 A2, vec3 N, vec3 C1, vec4 K) {
  float t = K.y, rc = K.z, th = K.w;
  vec3 T1 = E - A1 * t;
  vec3 T2 = E + A2 * t;
  float d1 = dot(p - T1, A1);
  float d2 = dot(p - T2, A2);
  vec3 ax; vec3 tn; float s;
  if (d1 < 0.0) { s = K.x - t + d1; ax = T1 + A1 * d1; tn = A1; }
  else if (d2 > 0.0) { s = K.x - t + rc * th + d2; ax = T2 + A2 * d2; tn = A2; }
  else {
    vec3 C = T1 + C1 * rc;
    vec3 pc = p - C;
    pc -= N * dot(pc, N);
    float psi = clamp(atan(dot(pc, A1), dot(pc, -C1)), 0.0, th);
    float cs = cos(psi), sn = sin(psi);
    ax = C + rc * (A1 * sn - C1 * cs);
    tn = A1 * cs + C1 * sn;
    s = K.x - t + rc * psi;
  }
  vec3 rv = p - ax;
  // (the angle from the side the hinge's axis points away from: an arm's outside, a leg's inseam; it wraps opposite)
  return vec3(atan(dot(rv, cross(tn, N)), -dot(rv, N)), s, length(rv));
}
vec3 clArm(vec3 p) { return clLimb(vec3(abs(p.x), p.y, p.z), clArmE, clArmA1, clArmA2, clArmN, clArmC1, clArmK); }
vec3 clLeg(vec3 p) { return clLimb(vec3(abs(p.x), p.y, p.z), clLegE, clLegA1, clLegA2, clLegN, clLegC1, clLegK); }
// A ROW OF STITCHES along a line: d the distance from the line, t the distance along it (metres): how much of the pixel is thread
float clStitch(float d, float t) {
  float aa = max(clFpG, 1e-5);
  float line = clamp((${fl(STITCH.w)} - abs(d)) / aa + 0.5, 0.0, 1.0) * min(1.0, ${fl(STITCH.w * 2)} / aa);
  float dash = 1.0 - smoothstep(${fl(0.5 - STITCH.gap / 2 - 0.04)}, ${fl(0.5 - STITCH.gap / 2 + 0.04)}, abs(fract(t / ${fl(STITCH.len)}) - 0.5));
  return line * mix(${fl(1 - STITCH.gap)}, dash, 1.0 - smoothstep(0.25, 0.6, aa / ${fl(STITCH.len)}));
}
// a seam's dimple: 1 on the line, 0 from STITCH.seamW off it
float clSeam(float d) { return 1.0 - smoothstep(0.0, ${fl(STITCH.seamW)}, abs(d)); }
`;

const GLSL_KNIT = /* glsl */ `
float clKnitA(float afc) { return pow(max(1.0 - 4.0 * afc * afc, 0.0), ${fl(KNIT.valley)}) * (afc < 0.25 ? 1.0 - ${fl(KNIT.mid)} * (1.0 - afc * 4.0) * (1.0 - afc * 4.0) : 1.0); }
// the cloth's relief at a rest position (0..1) and, in o, the colour's share of the yarn (x), the stitch's own number (y),
// the band (z); k: how much of the columns (x), the rows (y) and the ribs (z) the pixel's footprint keeps
float clField(vec3 p, vec3 k, out vec3 o) {
  vec2 uv; float band; float ph; float al; float kb = k.z; float welt = 0.0; float groove = 0.0;
  if (vClA.x > 0.5) {
    vec3 ar = clArm(p);
    if (clDrop > 0.0) {
      // the dropped shoulder's seam: a welt round the sleeve and the groove under it
      float ds = ar.y - clDrop;
      welt = exp(-ds * ds / ${fl(DROP.w * DROP.w)});
      groove = exp(-(ds - ${fl(DROP.w * 1.7)}) * (ds - ${fl(DROP.w * 1.7)}) / ${fl(DROP.w * DROP.w * 0.5)});
    }
    uv = vec2(ar.x / CL_TAU * clGauge.w * clGauge.x, -ar.y);
    // the cuff (the sculpt's knit attribute): ribs round it
    band = vClA.y;
    ph = ar.x / CL_TAU * clRib.w;
    al = ar.y;
  } else {
    uv = clBody(p);
    // the hem (the sculpt's knit attribute): ribs up it
    band = vClA.y;
    ph = uv.x / clRib.x;
    al = uv.y;
    if (clBands.x > 0.0 && band > 0.001 && p.y > clBands.x) {
      // the front band and the collar (the sculpt's attribute too): ribs along them, upright down the front, by the
      // attribute's own phase (the distance from the opening's edge)
      ph = vClPh * clBands.y;
      al = p.y;
    }
    if (clNeck.w > 0.0) {
      // a tee's neckline: the rolled rib round the hole, as the sculpt cuts it (TEE_NECK); ribs across the roll
      float cut = (length(vec3(p.x, p.y - clNeck.x, p.z - clNeck.y) / clNeckR) - 1.0) * clNeck.z;
      float nb = (1.0 - smoothstep(clNeck.w * 1.5, clNeck.w * 2.3, abs(cut))) * smoothstep(clYokeK.x - 0.12, clYokeK.x - 0.1, p.y);
      if (nb > band) { band = nb; ph = atan(p.x, p.z - clNeck.y) / CL_TAU * clNeckRibs; al = p.y; }
    }
  }
  float col = uv.x / clGauge.x;
  float ci = floor(col);
  float afc = abs(col - ci - 0.5);
  float row = uv.y / clGauge.y - afc * ${fl(KNIT.slant * 2)};
  float ri = floor(row);
  float sy = 1.0 - pow(abs(row - ri - 0.5) * 2.0, ${fl(KNIT.round)});
  float a = clKnitA(afc);
  float kr = k.x * k.y;
  float h = mix(${fl(KNIT_MEANS.hA)}, a, k.x) * mix(${fl(KNIT_MEANS.hS)}, ${fl(KNIT.base)} + ${fl(1 - KNIT.base)} * sy, kr);
  float c = mix(${fl(KNIT_MEANS.cA)}, smoothstep(0.0, ${fl(KNIT.cavA)}, a), k.x) * mix(${fl(KNIT_MEANS.cS)}, ${fl(KNIT.gap)} + ${fl(1 - KNIT.gap)} * smoothstep(0.0, ${fl(KNIT.cavR)}, sy), kr);
  if (band > 0.001) {
    float rs = 1.0 - pow(abs(fract(ph) - 0.5) * 2.0, ${fl(KNIT.ribRound)});
    // (a rib is a row of stitches: a bead along it, each rib's half a stitch off the next)
    rs *= 1.0 - ${fl(KNIT.bead)} * kb * (0.5 + 0.5 * cos(CL_TAU * (al / (clRib.y * 1.25) + 0.5 * floor(ph))));
    float hr = mix(${fl(KNIT_MEANS.hR)}, rs, kb) * clRib.z;
    float cr = mix(${fl(KNIT_MEANS.cR)}, smoothstep(0.0, ${fl(KNIT.ribCav)}, rs), kb);
    // (a groove where the band is sewn on)
    float seam = 1.0 - 0.7 * 4.0 * band * (1.0 - band);
    h = mix(h, hr, band) * seam;
    c = mix(c, cr, band) * mix(1.0, seam, 0.6);
  }
  h = h * (1.0 - ${fl(DROP.flat)} * welt) + ${fl(DROP.up)} * welt - ${fl(DROP.down)} * groove;
  c *= 1.0 - ${fl(DROP.dark)} * groove * (1.0 - welt);
  // (the yarn's own fibres: a fine relief on every strand, so a stitch's face isn't a clean facet)
  h += ${fl(KNIT.fibre)} * (toyNoise(p * 1300.0) - 0.5) * (1.0 - smoothstep(0.12, 0.4, clFpG * 1300.0));
  o = vec3(c, ci * 7.0 + ri * 13.0, band);
  return h;
}
vec3 clShade(vec3 base, vec3 o, vec3 k, vec3 p, float fp) {
  // the yarn: a broad drift of tone, each stitch a little its own, a fibre's grain close to; lighter along folds
  float drift = toyNoise(p * 38.0) - 0.5;
  float each = (toyHash(vec3(o.y, 1.7, 0.3)) - 0.5) * k.x * k.y * (1.0 - o.z);
  float grain = (toyNoise(p * 2400.0) - 0.5) * (1.0 - smoothstep(0.1, 0.35, fp * 2400.0)) + (toyNoise(p * 900.0) - 0.5) * (1.0 - smoothstep(0.1, 0.35, fp * 900.0));
  // (and a mottle a few millimetres across: the yarn's nap, lighter and darker tufts)
  float nap = (toyNoise(p * 420.0) - 0.5) * (1.0 - smoothstep(0.15, 0.5, fp * 420.0));
  vec3 col = base * (1.0 + 0.09 * drift + 0.07 * each + 0.16 * grain + 0.12 * nap + clWearK * vClA.z);
  return col * mix(clColor2, vec3(1.0), o.x);
}
`;

const GLSL_WEAVE = /* glsl */ `
// o: the weft's share of what shows (x), the sewing thread's (y), a buttonhole (z)
float clField(vec3 p, vec3 k, out vec3 o) {
  vec2 uv; float st = 0.0; float seam = 0.0; float hole = 0.0;
  if (vClA.x > 0.5) {
    vec3 ar = clArm(p);
    uv = vec2(ar.x * ar.z, -ar.y);
  } else {
    uv = clBody(p);
    if (clSew.x > 0.0) {
      // the shirt-tail hem's row, all the way round (lower in the middle of the front and back than at the sides)
      float hem = clSew.x + clSew2.x * smoothstep(0.045, 0.115, abs(p.x));
      float dh = p.y - (hem + ${fl(HEM_UP)});
      st = clStitch(dh, uv.x);
      seam = clSeam(dh);
      float dx = abs(p.x) - (clBandK.x + clBandK.y * smoothstep(clBandK.z, clBandK.w, p.y));
      if (clCol1.x > 0.0 && p.y > clCol2.z - 0.01) {
        // the collar's edge: a row just inside it, round the neckline's band and down each leaf to its point (the sculpt's
        // own distances: frontsOf and withBands, FRONTS.felix)
        float dz = p.z + 0.018;
        float rz = dz < 0.0 ? clCol1.y : clCol1.z;
        float on = max((length(vec2(p.x / clCol1.x, dz / rz)) - 1.0) * min(clCol1.x, rz), clCol1.w - p.y);
        float az = smoothstep(-0.5, 0.75, dz / max(length(vec2(p.x, dz)), 1e-5));
        float cd = max(on - clCol2.x, clCol2.y + (clCol1.w - clCol2.y) * az - p.y);
        if (p.z > 0.0) cd = min(cd, max(-(p.y - clCol2.z - (abs(p.x) - clCol3) * clCol2.w) / sqrt(1.0 + clCol2.w * clCol2.w), -max(dx, 0.02 - p.z)));
        // (only on the collar itself, not along the neckline's own edge)
        float onCol = step(cd, 0.0) * smoothstep(0.002, 0.006, on);
        st = max(st, clStitch(cd + ${fl(COLLAR_IN)}, p.x + p.y) * onCol);
        seam = max(seam, clSeam(cd + ${fl(COLLAR_IN)}) * onCol);
      }
      // the yoke's seam: two rows across the back below the shoulders
      // (no shoulder seam yet: drawn at a level over the shoulder line it left the sloping shoulder after 3 cm and read as
      // a pair of stray dashes by the collar; it needs the shoulder's own slope, an ask for the sculpt's coordinates)
      if (p.z < -0.02) {
        float dk = p.y - clSew2.y;
        st = max(st, max(clStitch(dk - ${fl(YOKE.gap / 2)}, uv.x), clStitch(dk + ${fl(YOKE.gap / 2)}, uv.x)));
      }
      if (p.z > 0.02) {
        // the placket: a row just inside each of its edges, down each front
        float up = step(hem + ${fl(HEM_UP)}, p.y) * (1.0 - smoothstep(clBandK.w - 0.03, clBandK.w - 0.01, p.y));
        float da = dx - ${fl(PLACKET.a)}, db = dx - (clBandW.x - ${fl(PLACKET.a)});
        st = max(st, max(clStitch(da, p.y), clStitch(db, p.y)) * up);
        seam = max(seam, max(clSeam(da), clSeam(db)) * up);
        if (p.x > 0.0) {
          // the pocket (the wearer's left chest): a row round it inside its edge, another under its top hem
          vec2 pq = abs(p.xy - clPocket.xy) - (clPocket.zw - ${fl(POCKET_IN)});
          float dp = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0);
          float sp = clStitch(dp, pq.x > pq.y ? p.y : p.x);
          float dt = p.y - (clPocket.y + clPocket.w - clPocketHem);
          float top = clStitch(dt, p.x) * step(abs(p.x - clPocket.x), clPocket.z - ${fl(POCKET_IN)});
          st = max(st, max(sp, top));
          seam = max(seam, clSeam(dp));
          // the buttonholes: upright slits on the placket's middle, level with the buttons on the other front
          vec4 by = abs(vec4(p.y) - clBtnY);
          float dy = min(min(by.x, by.y), min(by.z, by.w));
          hole = (1.0 - smoothstep(${fl(HOLE.w)}, ${fl(HOLE.w * 1.8)}, abs(dx - clSew2.z))) * (1.0 - smoothstep(${fl(HOLE.len)}, ${fl(HOLE.len * 1.15)}, dy));
        }
      }
    }
  }
  vec2 t = uv / clGauge.xy;
  vec2 i = floor(t);
  vec2 f = t - i - 0.5;
  // each thread a round ridge that rides up over the one it crosses and dips under the next
  float wp = (1.0 - 4.0 * f.x * f.x) * (0.5 + 0.5 * cos(3.14159265 * (t.y + i.x)));
  float wf = (1.0 - 4.0 * f.y * f.y) * (0.5 - 0.5 * cos(3.14159265 * (t.x + i.y)));
  float h = mix(0.42, max(wp, wf), k.x) + ${fl(STITCH.up)} * st - ${fl(STITCH.dip)} * seam * (1.0 - st) - ${fl(STITCH.dip)} * hole;
  // the slubs: thick places along a warp thread and along a weft thread, each thread its own (a lattice of streaks reads as
  // a check), and a broader, fainter pass three threads wide
  vec2 i3 = floor(t / 3.0);
  float sw = toyNoise(vec3(i.x * 0.37, t.y / ${fl(WEAVE.slubL)} + toyHash(vec3(i.x, 2.1, 0.7)) * 31.0, 3.7));
  float sf = toyNoise(vec3(t.x / ${fl(WEAVE.slubL)} + toyHash(vec3(i.y, 5.3, 1.9)) * 31.0, i.y * 0.37, 9.1));
  float sw2 = toyNoise(vec3(i3.x * 0.37, t.y / ${fl(WEAVE.slubL * 2.3)} + toyHash(vec3(i3.x, 8.1, 0.2)) * 31.0, 5.3));
  float sf2 = toyNoise(vec3(t.x / ${fl(WEAVE.slubL * 2.3)} + toyHash(vec3(i3.y, 4.3, 6.9)) * 31.0, i3.y * 0.37, 1.9));
  // (a slub is a thick place: only the top of the noise, so most of a thread is plain)
  float slub = (smoothstep(0.55, 0.9, sf) - smoothstep(0.55, 0.9, sw)) * k.y + 0.35 * (smoothstep(0.5, 0.9, sf2) - smoothstep(0.5, 0.9, sw2)) * k.z;
  // the weft's share of what shows: which thread is on top here close to, the weave's own share further off
  float top = mix(${fl(WEAVE.weft)}, step(wp, wf) * ${fl(WEAVE.weft * 2)}, k.x);
  // (a seam's dimple is a little darker: the cloth turns from the light there)
  o = vec3(clamp(top + ${fl(WEAVE.slub)} * ${fl(WEAVE.weft)} * slub, 0.0, 1.0), st, max(hole, 0.3 * seam * (1.0 - st)));
  return h;
}
vec3 clShade(vec3 base, vec3 o, vec3 k, vec3 p, float fp) {
  float drift = toyNoise(p * 26.0) - 0.5;
  float w = clamp(o.x + clWearK * vClA.z, 0.0, 1.0);
  vec3 col = mix(base, clColor2, w) * (1.0 + ${fl(WEAVE.mottle * 2)} * drift) * (1.0 - 0.75 * o.z);
  return mix(col, clThread, o.y);
}
`;

const GLSL_TWILL = /* glsl */ `
// o: the weft's share of what shows (x), the sewing thread's (y), the fade (z)
float clField(vec3 p, vec3 k, out vec3 o) {
  vec2 uv; float st = 0.0; float seam = 0.0; float fade = 0.0;
  vec3 q = vec3(abs(p.x), p.y, p.z);
  if (dot(q - clLegS, clLegA1) > 0.0) {
    vec3 lg = clLeg(p);
    uv = vec2(lg.x * lg.z, -lg.y);
    // the inseam (the angle's 0): felled, a row either side; the outseam (where it wraps): one row; the hem's row
    float din = abs(lg.x) * lg.z;
    float dout = (3.14159265 - abs(lg.x)) * lg.z;
    st = max(max(clStitch(din - ${fl(FELL.row)}, lg.y), clStitch(dout - ${fl(FELL.row)}, lg.y) * step(0.0, lg.x)), clStitch(lg.y - (clSew.y - ${fl(FELL.hem)}), uv.x));
    seam = max(max(clSeam(din), clSeam(dout)), clSeam(lg.y - (clSew.y - ${fl(FELL.hem)})));
    // the thigh's front and the knee fade (the front: across the hinge's axis, away from the bend's inside)
    vec3 rn = normalize(vRestN);
    float front = max(dot(vec3(rn.x * sign(p.x), rn.y, rn.z), cross(clLegA1, clLegN)), 0.0);
    fade = front * front * smoothstep(0.02, 0.1, lg.y) * (1.0 - smoothstep(clLegK.x + 0.02, clLegK.x + 0.1, lg.y));
  } else uv = clBody(p);
  float ph = (uv.x + uv.y) / clGauge.x;
  float r = 1.0 - pow(abs(fract(ph) - 0.5) * 2.0, ${fl(TWILL.round)});
  float h = mix(${fl(TWILL_MEANS.h)}, r, k.x) + ${fl(STITCH.up)} * st - ${fl(STITCH.dip)} * seam * (1.0 - st);
  // slubs down the warp, each thread its own
  float iw = floor(uv.x / clGauge.x);
  float sw = toyNoise(vec3(iw * 0.37, uv.y / (clGauge.x * ${fl(TWILL.slubL)}) + toyHash(vec3(iw, 2.1, 0.7)) * 31.0, 3.7));
  float slub = (smoothstep(0.5, 0.9, sw) - 0.3) * k.y;
  float top = mix(1.0, (1.0 - smoothstep(0.0, ${fl(TWILL.weftTo)}, r)) / ${fl(TWILL_MEANS.w)}, k.x) * clSew.z;
  o = vec3(clamp(top * (1.0 + ${fl(TWILL.slub)} * slub), 0.0, 1.0), st, fade - 0.5 * seam * (1.0 - st));
  return h;
}
vec3 clShade(vec3 base, vec3 o, vec3 k, vec3 p, float fp) {
  float drift = toyNoise(p * 22.0) - 0.5;
  float w = clamp(o.x + clWearK * vClA.z + clSew.w * 0.35 * max(o.z, 0.0), 0.0, 1.0);
  vec3 col = mix(base, clColor2, w) * (1.0 + 0.12 * drift) * (1.0 + 0.5 * min(o.z, 0.0));
  return mix(col, clThread, o.y);
}
`;

/** a button's face: a rim, a dished middle, four holes, the thread across them (the colour step only) */
const FRAG_BUTTON = /* glsl */ `
  {
    vec4 clBy = abs(vec4(vRest.y) - clBtnY);
    float clYc = clBy.x < clBy.y ? clBtnY.x : clBtnY.y;
    float clYd = min(clBy.x, clBy.y);
    if (clBy.z < clYd) { clYc = clBtnY.z; clYd = clBy.z; }
    if (clBy.w < clYd) clYc = clBtnY.w;
    vec2 clC = vec2(-(clBandK.x + clBandK.y * smoothstep(clBandK.z, clBandK.w, clYc)) - clSew2.z, clYc);
    vec2 clD = (vRest.xy - clC) / clGauge.x;
    float clR = length(clD);
    float clAa = max(length(dFdx(vRest)), length(dFdy(vRest))) / clGauge.x;
    // horn: a streaky brown, darker in the dish, a paler rim
    float clMarble = toyNoise(vec3(vRest.x * 900.0, vRest.y * 260.0, 1.3));
    diffuseColor.rgb *= (0.8 + 0.4 * clMarble) * mix(0.72, 1.12, smoothstep(0.55, 0.8, clR));
    vec2 clQ = abs(clD) - vec2(0.24);
    float clHole = 1.0 - smoothstep(0.1 - clAa, 0.1 + clAa, length(clQ));
    // the thread: two bars across the holes
    float clBar = (1.0 - smoothstep(0.055 - clAa, 0.055 + clAa, abs(abs(clD.x) - 0.24))) * (1.0 - smoothstep(0.24, 0.3, abs(clD.y)));
    float clFront = smoothstep(0.0, 0.4, normalize(vRestN).z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.02, 0.02), clHole * clFront * (1.0 - clBar));
    diffuseColor.rgb = mix(diffuseColor.rgb, clColor2, clBar * clFront * 0.9);
  }
`;

/** the colour step: the fabric's relief, its colour, and the relief's slope for the normal step */
const fragColor = (kind: Kind) => /* glsl */ `
  {
    vec3 clN = normalize(vRestN);
    vec3 clRx = dFdx(vRest), clRy = dFdy(vRest);
    // the pixel's footprint on the cloth (metres of rest surface)
    float clFp = max(length(clRx), length(clRy));
    clFpG = clFp;
    ${
      kind === 'knit'
        ? `vec3 clK = vec3(1.0 - smoothstep(0.22, 0.52, clFp / clGauge.x), 1.0 - smoothstep(0.17, 0.42, clFp / clGauge.y), 1.0 - smoothstep(0.22, 0.52, clFp / clRib.x));`
        : kind === 'weave'
          ? `vec3 clK = vec3(1.0 - smoothstep(0.24, 0.55, clFp / clGauge.x), 1.0 - smoothstep(0.5, 1.4, clFp / clGauge.x), 1.0 - smoothstep(0.5, 1.4, clFp / (clGauge.x * 3.0)));`
          : `vec3 clK = vec3(1.0 - smoothstep(0.24, 0.55, clFp / clGauge.x), 1.0 - smoothstep(0.5, 1.4, clFp / clGauge.x), 1.0);`
    }
    vec3 clT1 = normalize(cross(clN, abs(clN.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 clT2 = cross(clN, clT1);
    // (the slope over a step no finer than 1/25 of a column: a crease's knife edge shades as a hard line)
    float clE = max(0.5 * clFp, 0.04 * clGauge.x);
    vec3 clO; vec3 clO1;
    float clH0 = clField(vRest, clK, clO);
    float clH1 = clField(vRest + clT1 * clE, clK, clO1);
    float clH2 = clField(vRest + clT2 * clE, clK, clO1);
    clGrad = ((clH1 - clH0) * clT1 + (clH2 - clH0) * clT2) / clE * clGauge.z * clScale;
    clGrad = vec3(dot(clGrad, clRx), dot(clGrad, clRy), 0.0);
    diffuseColor.rgb = clShade(diffuseColor.rgb, clO, clK, vRest, clFp);
    ${CLOTH_DBG === 1 ? `diffuseColor.rgb = vec3(fract(clBody(vRest).x / clGauge.x / 8.0), fract(clBody(vRest).y / clGauge.y / 8.0), clO.z); if (vClA.x > 0.5) { vec3 ar = clArm(vRest); diffuseColor.rgb = vec3(fract(ar.x / CL_TAU * 6.0), fract(ar.y / 0.02), clO.z); }` : ''}
    ${CLOTH_DBG === 2 ? 'diffuseColor.rgb = clK;' : ''}
    ${CLOTH_DBG === 3 ? 'diffuseColor.rgb = vec3(vClA.z, vClA.y, vClA.x);' : ''}
  }
`;

const FRAG_NORMAL = /* glsl */ `
  {
    vec3 clP = -vViewPosition;
    vec3 clSx = dFdx(clP), clSy = dFdy(clP);
    vec3 clR1 = cross(clSy, normal), clR2 = cross(normal, clSx);
    float clDet = dot(clSx, clR1) * faceDirection;
    vec3 clG = sign(clDet) * (clGrad.x * clR1 + clGrad.y * clR2);
    normal = normalize(abs(clDet) * normal - clG);
  }
`;

/**
 * WEAR: how convex the surface is at each vertex (0..1), from the mesh itself: collar and placket edges, pocket and flap
 * edges, cuff rolls, the hem, the tops of folds. The mean curvature (the umbrella operator over the vertex's ring, smoothed
 * twice) from WEAR.lo to WEAR.hi (1/m, figure units)
 */
const WEAR = { lo: 45, hi: 150 };
function wearAttr(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const I = g.getIndex()!.array;
  const n = P.count;
  const sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), cnt = new Float32Array(n), len = new Float32Array(n);
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const i = I[t + e], j = I[t + ((e + 1) % 3)];
      const dx = P.getX(j) - P.getX(i), dy = P.getY(j) - P.getY(i), dz = P.getZ(j) - P.getZ(i);
      const l = Math.hypot(dx, dy, dz);
      sx[i] += dx; sy[i] += dy; sz[i] += dz; cnt[i]++; len[i] += l;
      sx[j] -= dx; sy[j] -= dy; sz[j] -= dz; cnt[j]++; len[j] += l;
    }
  }
  let k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!cnt[i]) continue;
    const m = len[i] / cnt[i];
    // (the umbrella's offset along the normal over the ring's radius squared, x4: a sphere's 2/r)
    k[i] = (-4 * (sx[i] * N.getX(i) + sy[i] * N.getY(i) + sz[i] * N.getZ(i))) / cnt[i] / (m * m || 1);
  }
  for (let pass = 0; pass < 2; pass++) {
    const acc = new Float32Array(n);
    const c = new Float32Array(n);
    for (let t = 0; t < I.length; t += 3) {
      for (let e = 0; e < 3; e++) {
        const i = I[t + e], j = I[t + ((e + 1) % 3)];
        acc[i] += k[j]; c[i]++;
        acc[j] += k[i]; c[j]++;
      }
    }
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = c[i] ? 0.5 * k[i] + (0.5 * acc[i]) / c[i] : k[i];
    k = out;
  }
  const W = new Float32Array(n);
  for (let i = 0; i < n; i++) W[i] = sstep(WEAR.lo, WEAR.hi, k[i] / 2);
  g.setAttribute('clWear', new THREE.BufferAttribute(W, 1));
}

/** the fuzz on the cloth itself: a grazing-angle lift of its own diffuse light, broken up by a fibre noise (fades with the footprint) */
const fragFuzz = (z: NonNullable<Fabric['fuzz']>) => /* glsl */ `
  {
    float clNv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    float clFib = mix(1.0, 0.55 + 0.9 * toyNoise(vRest * 1700.0), 1.0 - smoothstep(0.15, 0.5, clFpG * 1700.0));
    reflectedLight.directDiffuse += (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * pow(1.0 - clNv, ${fl(z.pow)}) * ${fl(z.amt)} * clFib;
  }
`;

/**
 * THE FUZZ'S SHELLS: copies of a knit piece pushed out along its rest normals (the outermost Fabric.fuzz.len off it), drawn
 * blended and without depth, visible only where the cloth turns from the eye: nothing face on (the fragment is discarded
 * before any light is worked out, so a shell costs little), a band of fibres at a grazing angle that thins to nothing at the
 * shell's own edge: a faint soft edge the yarn's own colour, darker than the cloth (Fabric.fuzz.tone), seen against dark.
 * (Five shells at alpha 0.5 with the cloth's sheen drew a white glow round the whole silhouette, a cut-out halo: the
 * director's review, 2026-11-14.) FUZZ_BAND: the facing (N.V)
 * at which a shell appears, is densest, and is gone. character.ts adds them after the piece (hook r3:cloth)
 */
const FUZZ_BAND = { edge: 0.03, full: 0.2, gone: 0.62 };
/** the tufts' grain (1/m, figure units: 1100 is tufts about a millimetre across) */
const FUZZ_TUFT = 1100;
export function clothShells(id: CharId, piece: string, mk: (x: Partial<VinylOpts>) => THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial[] {
  const f = CLOTH_OFF ? undefined : FABRICS[id]?.[piece];
  if (!f?.fuzz || Q.get('toycloth') === 'nofuzz') return [];
  const z = f.fuzz;
  // (the yarn's colour as the knit's mean leaves it)
  const c2 = f.color2 as [number, number, number];
  const mA = KNIT_MEANS.cA * KNIT_MEANS.cS;
  const col = new THREE.Color(f.color);
  col.setRGB(col.r * (c2[0] + (1 - c2[0]) * mA) * z.tone, col.g * (c2[1] + (1 - c2[1]) * mA) * z.tone, col.b * (c2[2] + (1 - c2[2]) * mA) * z.tone);
  const out: THREE.MeshPhysicalMaterial[] = [];
  for (let i = 0; i < z.shells; i++) {
    const u = (i + 1) / z.shells;
    // (no sheen on a shell: at a grazing angle it lit the fringe brighter than the cloth, a white outline round the cardigan)
    const m = mk({ ...f.base, color: col, sheen: 0, medium: 'plain', transparent: true, opacity: 1 });
    m.depthWrite = false;
    if (f.specular !== undefined) m.specularIntensity = f.specular;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${fl(z.len * u)};`);
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  {
    float clNv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float clBand = smoothstep(${fl(FUZZ_BAND.edge)}, ${fl(FUZZ_BAND.full)}, clNv) * (1.0 - smoothstep(${fl(FUZZ_BAND.full)}, ${fl(FUZZ_BAND.gone)}, clNv));
    if (clBand < 0.02) discard;
    // fibres: a fine noise in rest space, sparser on the outer shells
    float clFp = max(length(dFdx(vRest)), length(dFdy(vRest)));
    // (the same noise on every shell, its threshold rising outward: a tuft stands through the shells and tapers, where a
    // noise of its own on each shell summed to an even glow)
    float clN = toyNoise(vRest * ${fl(FUZZ_TUFT)});
    float clFib = mix(${fl(0.5 * (1 - 0.5 * u))}, smoothstep(${fl(0.25 + 0.35 * u)}, ${fl(0.6 + 0.3 * u)}, clN), 1.0 - smoothstep(0.2, 0.6, clFp * ${fl(FUZZ_TUFT)}));
    diffuseColor.a = clBand * clFib * ${fl(z.alpha * (1 - 0.45 * u))};
    if (diffuseColor.a < 0.01) discard;
  }`,
      );
    };
    const key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => `${key}-clothshell-${i}`;
    out.push(m);
  }
  return out;
}

const PATTERN: Record<Exclude<Kind, 'button'>, string> = { knit: GLSL_KNIT, weave: GLSL_WEAVE, twill: GLSL_TWILL };

/**
 * a garment piece's material: the wardrobe's vinyl (made by `mk` with the fabric's base options) with the fabric drawn on
 * it, or null for a piece with no fabric here (it keeps the wardrobe's own)
 */
export function clothFor(id: CharId, piece: string, geo: THREE.BufferGeometry, mk: (x: Partial<VinylOpts>) => THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial | null {
  if (CLOTH_OFF) return null;
  const f = FABRICS[id]?.[piece];
  if (!f) return null;
  const kind = f.kind;
  const hasPart = !!geo.getAttribute('part');
  const hasKnit = !!geo.getAttribute('knit');
  const wear = kind !== 'button' && (f.wear ?? 0) > 0;
  if (wear && !geo.getAttribute('clWear')) wearAttr(geo);
  const m = mk({ ...f.base, color: f.color, medium: 'plain' });
  if (f.specular !== undefined) m.specularIntensity = f.specular;
  const U = {
    ...coordUniforms(id, f),
    clColor2: { value: typeof f.color2 === 'number' ? new THREE.Color(f.color2) : new THREE.Vector3(...f.color2) },
  };
  Object.assign(m.userData.toyUniforms as Record<string, unknown>, U);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${hasPart ? 'attribute float part;\n' : ''}${hasKnit ? 'attribute vec2 knit;\n' : ''}${wear ? 'attribute float clWear;\n' : ''}varying vec3 vClA;\nvarying float vClPh;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvClA = vec3(${hasPart ? 'part' : '0.0'}, ${hasKnit ? 'knit.x' : '0.0'}, ${wear ? 'clWear' : '0.0'});\nvClPh = ${hasKnit ? 'knit.y' : '0.0'};`);
    const frag = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${GLSL_PARS}${kind === 'button' ? '' : PATTERN[kind]}`);
    sh.fragmentShader =
      kind === 'button'
        ? frag.replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_BUTTON}`)
        : frag
            .replace('#include <color_fragment>', `#include <color_fragment>\n${fragColor(kind)}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${f.fuzz ? fragFuzz(f.fuzz) : ''}`);
  };
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}-cloth-${kind}-${hasPart ? 'p' : ''}${hasKnit ? 'k' : ''}${wear ? 'w' : ''}${f.fuzz ? 'f' : ''}-${CLOTH_DBG}`;
  return m;
}
