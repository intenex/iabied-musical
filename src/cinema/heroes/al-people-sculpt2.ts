import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, xform, smin, smax, vnoise3, type SDF, type V3 } from './pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeRegions, bakeSkin } from './qz-puppets-mesh.ts';

/**
 * (sweep 8) THE SECOND SCULPT, No. 16's alone (al-people-parts.ts › PEOPLE_SCULPT; No. 18's heads stay on
 * al-people-sculpt.ts): the same rig, pieces and names, with a tailored body (TAILOR: a shoulder line and a sleeve head
 * that stays on the chest, so a raised arm grows out of the jacket instead of turning as a ball; sleeves with an oval
 * section and folds; a jacket that opens below its button) and a rebuilt face (see headSculpt).
 *
 * THE PEOPLE'S SCULPTS (internal to heroes/al-people.ts, builder C, No. 16). Pure: runs in Web Workers
 * (al-people-worker.ts), so no DOM here. Every figure is written as signed-distance primitives (one comment
 * each), each tagged with a surface REGION and a BONE, blended with smooth unions and carved with smooth
 * subtractions, then meshed (block-sparse surface nets from No. 09's puppets, qz-puppets-mesh.ts) with
 * baked occlusion, region edges (crisp at any zoom) and skin weights.
 *
 * Spaces: the BODY and ARMS in FIGURE space (a standard man 1.78 m: feet at y = 0, facing +Z, +X = his own
 * left, the arms hanging straight down from the shoulders); the HEAD, MOUTHS, HAIR in HEAD space (origin
 * at the head joint on top of the neck); BROWS and LIDS in their own small spaces.
 *
 * Pieces: 'body' (torso, neck, legs, shoes; skinned) · 'arms' (sleeves and cuffs; skinned to the arm bones;
 * their own piece so a raised arm never welds to the jacket) · 'head' (rigid; everything but the mouth box) ·
 * 'mouth:<shape>' (THE REPLACEMENT MOUTHS: the lower face inside MOUTH_BOX, one per shape, watertight with the
 * head at the box walls) · 'hair' (the hair cap and any moustache) · 'brow' · 'lid' (the upper lid that blinks).
 *
 * Regions: body/arms 0 skin · 1 jacket · 2 trim (satin lapels, piping) · 3 shirt · 4 tie · 5 trousers ·
 * 6 shoes · 7 extra (waistcoat, cummerbund, fur, buttons). Head/mouths: 0 skin · 1 lips · 2 inner mouth ·
 * 3 teeth · 4 lash · 5 sclera · 6 iris · 7 (unused). al-people-parts.ts gives each region its material.
 */

// ====================================================================== the cast: body and face specs per role
export type Role = 'crooner' | 'barber' | 'midgley' | 'photographer' | 'millionaire' | 'friend' | 'lady' | 'sailor' | 'groom' | 'bride' | 'technician' | 'official';
/**
 * THE MOUTH LIBRARY (the replacement mouths). A grid of in-betweens, as a replacement-animation puppet film keeps
 * them: an open level 0..4 (MOUTH_LEVELS) × the lips' spread r (round) · n (neutral) · w (wide), e.g. 'm0n' closed,
 * 'm4n' a full open A, 'm3w' an E, 'm3r' an O; plus 'F' (the lower lip tucked under the teeth). al-people.ts plays a
 * continuous mouth through them (mouthState, pickMouth); every shape comes from one function (mouthParams), so
 * neighbours differ only a little and the in-between frames read as one smooth movement.
 */
export const MOUTH_LEVELS = 5;
export const MOUTH_SPREADS = ['r', 'n', 'w'] as const;
type Lvl = 0 | 1 | 2 | 3 | 4;
export type MouthName = `m${Lvl}${(typeof MOUTH_SPREADS)[number]}` | 'F';
export const mouthGridName = (level: number, spread: number): MouthName => `m${Math.max(0, Math.min(4, level)) as Lvl}${MOUTH_SPREADS[Math.max(0, Math.min(2, spread))]}`;
export const MOUTH_SHAPES: MouthName[] = [...[0, 1, 2, 3, 4].flatMap((l) => [0, 1, 2].map((k) => mouthGridName(l, k))), 'F'];

export interface BodySpec {
  /** torso width ×, belly forward 0..1 */
  girth: number;
  belly: number;
  /** what's on the torso */
  jacket: 'dinner' | 'blazer' | 'suit' | 'coat' | 'labcoat' | 'waistcoat' | 'jersey' | 'gown' | 'dress';
  /** where the jacket's hem is (figure y) */
  hem: number;
  /** the lapel: peaked satin, a notched suit lapel, none */
  lapel: 'peak' | 'notch' | 'none';
  /** where the V of the jacket closes (figure y; the button) */
  vBottom: number;
  tie: 'bow' | 'long' | 'none';
  /** rolled shirt sleeves (bare forearms) */
  rolled: boolean;
  /** a skirt to the floor (no legs sculpted) */
  skirt: boolean;
  /** a satin stripe down the trousers' outer seam */
  stripe: boolean;
  /** a fur collar */
  fur: boolean;
  /** a cummerbund (the crooner) */
  cummerbund: boolean;
  /** (mv7 No. 16 w10, opt-in) the shirt collar: 'low' a lower band and a slimmer roll (the seated official, seen from
   *  above in 9:16: the stand collar read as a stiff white ring under his chin); (w12) 'turndown' the low band with
   *  two collar points lying on the shirt front beside the knot, kept inside the jacket's V (a soft shirt collar);
   *  omitted = the stand collar */
  collar?: 'low' | 'turndown';
}
export interface FaceSpec {
  female: boolean;
  /** sculpted closed lids (the crooner's bliss) */
  eyesClosed: boolean;
  /** the rest smile sculpted into every mouth (0..1) */
  smile: number;
  /** jaw width ×, chin size ×, nose size ×, brow ridge ×, cheek fullness × */
  jaw: number;
  chin: number;
  nose: number;
  brow: number;
  cheek: number;
  /** 0 young … 1 old: jowls, a softer jaw line, bags under the eyes */
  age: number;
  hair: 'slick' | 'side' | 'short' | 'bun' | 'none';
  /** where the parting is (x, head space; 0 = the centre) */
  part: number;
  moustache: 'none' | 'handlebar' | 'walrus' | 'clipped';
  /** mouth half-width (m) */
  mouthW: number;
  /** the nose's tip (bulb ×) and hook (a drooping tip and a bump on the bridge, 0..1) */
  noseTip?: number;
  noseHook?: number;
  /** painted creases: crow's feet and smile folds (0..1 how strongly they show) */
  creases?: number;
  /** ears' size × */
  ears?: number;
}

export interface Spec {
  body: BodySpec;
  face: FaceSpec;
}

const B0: BodySpec = { girth: 1, belly: 0, jacket: 'suit', hem: 0.86, lapel: 'notch', vBottom: 1.12, tie: 'long', rolled: false, skirt: false, stripe: false, fur: false, cummerbund: false };
const F0: FaceSpec = { female: false, eyesClosed: false, smile: 0.25, jaw: 1, chin: 1, nose: 1, brow: 1, cheek: 1, age: 0.2, hair: 'side', part: 0.032, moustache: 'none', mouthW: 0.0215 };

/** (mv7 No. 16 w12) a turned-down collar point (the right one; x mirrored for the left), on the shirt front: from the
 *  band beside the knot down to its tip (x, y in m of the rest torso; the V is 0.062 wide at y 1.46) */
const COLLAR_POINT: [number, number][] = [[0.01, 1.503], [0.047, 1.509], [0.046, 1.482], [0.031, 1.453], [0.012, 1.472]];
/** (mv7 No. 16 w14) with the turned-down collar the shirt front (and the points, knot and tie on it) falls back above
 *  y0 from the chest's front to `proud` m in front of the collar band by y1 (a circle of radius r round z zc, in x), and
 *  stops at `top`: the torso's height field is clamped above y 1.47, so the shirt's top stood 2 cm in front of the
 *  throat as a flat-topped ledge, which read from above as a white bar across it (9:16 122.3-123.6); `proud` leaves a
 *  thin fold edge standing off the neck (a turned-down collar's top), `knot` lifts the tie's knot up into it (y, z m) */
const COLLAR_FALL = { y0: 1.466, y1: 1.505, r: 0.0575, zc: -0.01, proud: 0.009, top: 1.504, fill: 0.012, knot: [0.005, 0.002] as [number, number] };

/** every role's tailoring and face (variants vary the barbers, photographers, sailors) */
export function specFor(role: Role, variant = 0): Spec {
  const v = variant;
  switch (role) {
    case 'crooner':
      return {
        body: { ...B0, jacket: 'dinner', hem: 0.855, lapel: 'peak', vBottom: 1.075, tie: 'bow', stripe: true, cummerbund: true },
        // (r3) his eyes open (heavy-lidded, al-people.ts › CROONER_EYES): r1/r2 sculpted them shut, a stone bust in close-up;
        // fuller cheeks (0.86 → 0.98) for a softer, rounder face
        // (sweep 8) a softer smile and narrower mouth (the sculpted 1.0 smile plus folds read as a ventriloquist's dummy); a
        // fuller jaw: a round-faced 1920s crooner, not a long narrow mask
        face: { ...F0, eyesClosed: false, smile: 0.62, jaw: 0.94, chin: 1.02, nose: 1.02, brow: 1.08, cheek: 0.95, age: 0.1, hair: 'slick', part: 0, mouthW: 0.0218, creases: 0.3 },
      };
    case 'barber': {
      const g = [1.0, 0.94, 1.22, 1.06][v % 4];
      const m = (['handlebar', 'walrus', 'handlebar', 'clipped'] as const)[v % 4];
      return {
        body: { ...B0, girth: g, belly: [0.1, 0, 0.9, 0.3][v % 4], jacket: 'blazer', hem: 0.85, lapel: 'notch', vBottom: 1.13, tie: 'bow' },
        // four distinct men: the lead (straight nose), the tall one (long face, hooked nose, heavy brow), the stout
        // one (round face, a bulb of a nose, jowls, older), the young one (small nose, square jaw, big ears)
        face: {
          ...F0,
          smile: 0.7,
          jaw: [1, 0.9, 1.16, 1.06][v % 4],
          chin: [1, 1.18, 0.88, 1.04][v % 4],
          nose: [1.04, 1.16, 1.06, 0.9][v % 4],
          noseTip: [1, 0.9, 1.45, 0.92][v % 4],
          noseHook: [0, 1, 0, 0][v % 4],
          brow: [1, 1.35, 1.1, 0.8][v % 4],
          cheek: [1, 0.86, 1.28, 1.02][v % 4],
          age: [0.32, 0.4, 0.7, 0.1][v % 4],
          ears: [1, 1.05, 1.0, 1.22][v % 4],
          creases: [0.5, 0.6, 0.8, 0.2][v % 4],
          hair: 'side',
          part: [0.03, -0.03, 0.03, 0][v % 4],
          moustache: m,
        },
      };
    }
    case 'midgley':
      return { body: { ...B0, girth: 1.02, jacket: 'waistcoat', hem: 1.0, lapel: 'none', vBottom: 1.24, tie: 'long', rolled: true }, face: { ...F0, smile: 0.75, jaw: 1.0, nose: 1.05, age: 0.25, hair: 'side', part: 0.03 } };
    case 'photographer':
      return { body: { ...B0, girth: [1.04, 1, 1.08][v % 3], belly: 0.2, jacket: 'suit', hem: 0.84 }, face: { ...F0, smile: 0.5, nose: [1.1, 1, 1.05][v % 3], hair: 'short', moustache: v % 3 === 2 ? 'clipped' : 'none', age: 0.3 } };
    case 'millionaire':
      return { body: { ...B0, girth: 1.2, belly: 1, jacket: 'coat', hem: 0.5, lapel: 'notch', vBottom: 1.06, tie: 'bow', fur: true }, face: { ...F0, smile: 0.45, jaw: 1.1, chin: 0.95, nose: 1.1, cheek: 1.2, age: 0.75, hair: 'side', moustache: 'walrus' } };
    case 'friend':
      return { body: { ...B0, girth: 1.04, jacket: 'coat', hem: 0.52, lapel: 'notch', vBottom: 1.08, tie: 'bow' }, face: { ...F0, smile: 0.95, age: 0.35, hair: 'side', moustache: 'clipped' } };
    case 'lady':
      return { body: { ...B0, girth: 0.9, jacket: 'gown', hem: 0.0, lapel: 'none', vBottom: 1.38, tie: 'none', skirt: true, fur: true }, face: { ...F0, female: true, smile: 0.4, jaw: 0.86, chin: 0.85, nose: 0.85, brow: 0.3, cheek: 1, age: 0.3, hair: 'bun', part: 0, mouthW: 0.019 } };
    case 'sailor':
      return { body: { ...B0, girth: [1.04, 1, 1.08][v % 3], jacket: 'jersey', hem: 0.86, lapel: 'none', vBottom: 1.46, tie: 'none' }, face: { ...F0, smile: 0.3, jaw: 1.08, hair: 'short', moustache: v % 3 === 1 ? 'walrus' : 'none', age: [0.25, 0.5, 0.15][v % 3] } };
    case 'groom':
      return { body: { ...B0, girth: 0.98, jacket: 'suit', hem: 0.86, lapel: 'notch', vBottom: 1.1, tie: 'long' }, face: { ...F0, smile: 0.85, age: 0.05, hair: 'side', jaw: 0.96 } };
    case 'bride':
      return { body: { ...B0, girth: 0.86, jacket: 'dress', hem: 0.0, lapel: 'none', vBottom: 1.42, tie: 'none', skirt: true }, face: { ...F0, female: true, smile: 0.85, jaw: 0.84, chin: 0.85, nose: 0.82, brow: 0.25, age: 0.0, hair: 'bun', part: 0, mouthW: 0.019 } };
    case 'technician':
      return { body: { ...B0, jacket: 'labcoat', hem: 0.6, lapel: 'notch', vBottom: 1.16, tie: 'long' }, face: { ...F0, smile: 0.2, age: 0.35, hair: 'short' } };
    case 'official':
      return { body: { ...B0, girth: 1.12, belly: 0.6, jacket: 'suit', hem: 0.85, vBottom: 1.12, collar: 'turndown' }, face: { ...F0, smile: 0.1, jaw: 1.12, age: 0.7, hair: 'side', brow: 1.2 } };
  }
}

// ====================================================================== the rig (standard man, figure space)
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'upperL', 'foreL', 'upperR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR'] as const;
export type BoneName = (typeof BONES)[number];
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
/** the joints at rest (figure space): heights, the shoulder and hip offsets, limb lengths */
export const J = {
  hips: 0.98,
  spine: 1.1,
  chest: 1.3,
  neck: 1.5,
  head: 1.57,
  shoulder: [0.185, 1.465, -0.015] as V3,
  upper: 0.3,
  fore: 0.265,
  hip: [0.092, 0.935, 0] as V3,
  thigh: 0.45,
  shin: 0.445,
};
/** the shoulder's x for a girth (the right is −x) */
export const shoulderX = (girth: number) => J.shoulder[0] * (0.9 + 0.1 * girth);

/** the face (head space): the eyes' centre (left), the mouth (centre y, lips' front z), the jaw hinge */
export const FACE = { eye: [0.0328, 0.104, 0.075] as V3, eyeR: 0.0132, lidR: 0.0146, my: 0.044, mz: 0.0985, hinge: [0, 0.075, -0.015] as V3, brow: [0.034, 0.1215, 0.0972] as V3 };
/** the replacement mouths' box (head space): |x| < x, y < y, z > z */
export const MOUTH_BOX = { x: 0.05, y: 0.062, z: 0.03, y0: -0.03 };
/** how far inside the mouth box the field cross-fades from the rest head to the mouth (m) */
const MOUTH_FADE = 0.012;
/** meshing cell sizes (m) per detail level: 'hero' (the crooner's close-ups) and 'crowd' (everyone else) */
export type Detail = 'hero' | 'crowd';
export const CELLS: Record<Detail, { body: number; arms: number; head: number; hair: number; brow: number; lid: number }> = {
  hero: { body: 0.0046, arms: 0.0038, head: 0.00105, hair: 0.0012, brow: 0.0006, lid: 0.0006 },
  crowd: { body: 0.0062, arms: 0.005, head: 0.0017, hair: 0.0022, brow: 0.0008, lid: 0.0008 },
};
/** the variant a piece is sculpted from: barbers, photographers and sailors share one face per role
 *  (their hair, moustaches and bodies still differ by variant) */
export function pieceVariant(role: Role, variant: number, piece: string) {
  const shared = role === 'photographer' || role === 'sailor';
  return shared && (piece === 'head' || piece.startsWith('mouth:') || piece === 'brow' || piece === 'lid') ? 0 : variant;
}

// ====================================================================== SDF helpers (after No. 09's sculpts)
const BIG: [V3, V3] = [
  [-3, -3, -3],
  [3, 3, 3],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const placed = (f: SDF, at: V3, rot?: THREE.Euler) => xform(f, M4().makeTranslation(...at).multiply(M4().makeRotationFromEuler(rot ?? new THREE.Euler())));
/** keep the side of the plane through p0 opposite its normal n */
const cut = (f: SDF, p0: V3, n: V3, k = 0.001): SDF => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return sdf((x, y, z) => smax(f(x, y, z), (x - p0[0]) * nx + (y - p0[1]) * ny + (z - p0[2]) * nz, k), f.bb);
};
/** a 2D polygon's signed distance (negative inside) */
function poly2(pts: [number, number][]) {
  return (x: number, y: number) => {
    let d = Infinity;
    let s = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j];
      const [bx, by] = pts[i];
      const ex = bx - ax, ey = by - ay;
      const wx = x - ax, wy = y - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      const dx = wx - ex * t, dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
/** the front surface z of a field at (x, y), marching in from the front */
function frontZ(f: (x: number, y: number, z: number) => number, x: number, y: number, z0 = 0.4, zMin = -0.3) {
  let z = z0;
  for (let i = 0; i < 400; i++) {
    const d = f(x, y, z);
    if (d < 0.00003) break;
    z -= Math.max(0.00005, d * 0.8);
    if (z < zMin) return zMin;
  }
  return z;
}
/** a front-surface height field on a grid (bilinear) */
function heightField(f: (x: number, y: number, z: number) => number, x0: number, x1: number, y0: number, y1: number, n = 48) {
  const H = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[i + (n + 1) * j] = frontZ(f, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / n);
  return (x: number, y: number) => {
    const u = Math.max(0, Math.min(n - 1e-6, ((x - x0) / (x1 - x0)) * n));
    const v = Math.max(0, Math.min(n - 1e-6, ((y - y0) / (y1 - y0)) * n));
    const i = Math.floor(u), j = Math.floor(v);
    const fu = u - i, fv = v - j;
    const a = H[i + (n + 1) * j], b = H[i + 1 + (n + 1) * j], c = H[i + (n + 1) * (j + 1)], d = H[i + 1 + (n + 1) * (j + 1)];
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
  };
}
/** a thin slab lying ON a height field over a 2D polygon (lapels, pocket flaps): thickness t */
function onSurface(poly: [number, number][], hf: (x: number, y: number) => number, t: number, lift = 0, round = 0.0012): SDF {
  const p = poly2(poly);
  const xs = poly.map((q) => q[0]);
  const ys = poly.map((q) => q[1]);
  let z0 = 1e9, z1 = -1e9;
  for (const [x, y] of poly) {
    const z = hf(x, y);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const bb: [V3, V3] = [
    [Math.min(...xs) - 0.01, Math.min(...ys) - 0.01, z0 - 0.02],
    [Math.max(...xs) + 0.01, Math.max(...ys) + 0.01, z1 + t + 0.02],
  ];
  return sdf((x, y, z) => {
    const d2 = p(x, y) + round;
    const zc = hf(x, y) + lift + t / 2;
    const dz = Math.abs(z - zc) - t / 2 + round;
    return Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - round;
  }, bb);
}
/** an elliptic lathe: radius r(y) through [r, y] knots (y ascending), z squashed by zs, centred at (cx, cz) */
function lathe(knots: [number, number][], zs: number, cz = 0): SDF {
  const y0 = knots[0][1], y1 = knots[knots.length - 1][1];
  const rmax = Math.max(...knots.map((k) => k[0]));
  const rAt = (y: number) => {
    for (let i = 0; i < knots.length - 1; i++) {
      const [ra, ya] = knots[i];
      const [rb, yb] = knots[i + 1];
      if (y >= ya && y <= yb) {
        const u = (y - ya) / (yb - ya || 1e-9);
        return ra + (rb - ra) * u * u * (3 - 2 * u);
      }
    }
    return y < y0 ? knots[0][0] : knots[knots.length - 1][0];
  };
  return sdf((x, y, z) => {
    const rho = Math.hypot(x, (z - cz) / zs);
    const yy = Math.max(y0, Math.min(y1, y));
    const r = rAt(yy);
    const slope = (rAt(Math.min(y1, yy + 0.003)) - rAt(Math.max(y0, yy - 0.003))) / 0.006;
    const dr = ((rho - r) / Math.sqrt(1 + slope * slope)) * Math.min(1, zs + 0.15);
    const dy = Math.max(y0 - y, y - y1);
    return dy > 0 ? Math.hypot(Math.max(dr, 0), dy) : dr;
  }, [
    [-rmax, y0, cz - rmax * zs],
    [rmax, y1, cz + rmax * zs],
  ]);
}

/** a sculpt with finer field bins (see No. 09: margin ≥ the widest later blend) */
function tagged(min: V3, max: V3, bin = 0.011, margin = 0) {
  const T = new Tagged(min, max, margin);
  (T.S as unknown as { binS: number }).binS = bin;
  return T;
}

// ====================================================================== THE BODY (figure space)
const R = { skin: 0, jacket: 1, trim: 2, shirt: 3, tie: 4, trousers: 5, shoes: 6, extra: 7 };

/**
 * THE TAILORING (sweep 8). Metres. `slope`: the shoulder line from the neck to the shoulder's point (two points, its
 * radii). `pad`: the shoulder's point, flat on top. `head`: the sleeve head, in the ARMS piece but skinned to the CHEST,
 * so it stays on the shoulder when the arm lifts and the sleeve grows out of it (r1 turned it with the arm, a ball that
 * stood proud of the shoulder). `upper`, `fore`: each sleeve's radius up its length [r, y from the shoulder's joint] and
 * how much deeper it is than wide. `elbow`, `pit`, `forearm`: the folds' depth, wave length (m) and where they sit.
 * `open`: where the jacket's fronts part below the button (x at the hem, how far above the hem they start curving).
 * `drape`, `tension`: the jacket's soft folds (at the sides, away from the lapels) and the pull from its button.
 */
const TAILOR = {
  slope: { a: [0.046, 1.462, -0.022], b: [0.158, 1.431, -0.02], r: [0.039, 0.036] },
  pad: { r: [0.03, 0.021, 0.05], y: 1.4465, dx: -0.004 },
  head: { r: 0.043, dy: -0.042, dx: 0.002 },
  upper: { k: [[0.05, -0.3], [0.052, -0.215], [0.0545, -0.125], [0.053, -0.065], [0.044, -0.02]] as [number, number][], deep: 1.12 },
  fore: { k: [[0.0405, -0.53], [0.042, -0.49], [0.046, -0.38], [0.05, -0.3]] as [number, number][], deep: 1.04 },
  // (irregular: phases and depths wander, or a raking lamp shows regular ribs, a coiled spring for a sleeve: the desk, 120-124)
  elbow: { amp: 0.0024, wave: 0.044, spread: 0.07, wander: 2.2 },
  pit: { amp: 0.0018, wave: 0.058, y: -0.1, spread: 0.055, wander: 1.8 },
  forearm: { amp: 0.0011, wave: 0.07, y: -0.43, spread: 0.05, wander: 1.8 },
  open: { x: 0.074, up: 0.09, depth: 0.018 },
  drape: { amp: 0.0022, wave: 0.085 },
  tension: { amp: 0.0018, wave: 0.05, reach: 0.15 },
  /** how soft the arms' skinning is (m) */
  armSoft: 0.016,
  /** (the sleeve's bind, armWeights) the sleeve hands over from the chest to the upper arm over `shoulder` m below the
   *  shoulder's joint, and from the upper arm to the forearm over ± `elbow` m round the elbow, so it bends as cloth over an
   *  arm: a smooth hose from the shoulder, no ball and no ledge */
  bind: { shoulder: [0.015, 0.135] as [number, number], elbow: 0.055 },
};
const sstep01 = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** the torso's main masses (also the field the lapels lie on) */
function torsoField(b: BodySpec) {
  const W = b.girth;
  const chest = ellipsoid([0, 1.332, -0.006], [0.178 * W, 0.165, 0.122 * W]);
  const belly = ellipsoid([0, 1.125, 0.004 + 0.03 * b.belly], [0.162 * W * (1 + 0.1 * b.belly), 0.165, (0.11 + 0.036 * b.belly) * W]);
  return { chest, belly, f: (x: number, y: number, z: number) => smin(chest(x, y, z), belly(x, y, z), 0.09) };
}

function bodySculpt(T: Tagged, b: BodySpec) {
  const W = b.girth;
  const coatLike = b.jacket !== 'waistcoat' && b.jacket !== 'jersey' && b.jacket !== 'dress';
  const JK = b.jacket === 'waistcoat' ? R.extra : b.jacket === 'dress' ? R.jacket : R.jacket;
  // ---- the neck (the top of it turns with the head)
  T.add(cone([0, 1.42, -0.018], [0, 1.52, -0.014], 0.058, 0.054), BI.neck, 0.014, R.skin);
  T.add(cone([0, 1.52, -0.014], [0, 1.585, -0.012], 0.054, 0.051), BI.head, 0.012, R.skin);
  // ---- the torso: chest over waist, the shoulder line, the jacket's skirt over the hips
  const { chest, belly, f: torso } = torsoField(b);
  // the cloth isn't a perfect solid: soft folds at the sides and back, and the pull from the button across the front.
  // Off the V and the lapels (their height field is the plain torso's)
  const folds = (x: number, y: number, z: number) => {
    const ax = Math.abs(x);
    const away = sstep01(0.105 * W, 0.15 * W, ax) + (z < -0.02 ? 1 : 0) * sstep01(-0.02, -0.06, z);
    const dr = TAILOR.drape;
    let d = dr.amp * Math.min(1, away) * (Math.sin((y + 0.32 * ax + 0.5 * z) * (Math.PI * 2 / dr.wave)) * 0.7 + (vnoise3(x * 24, y * 13, z * 24) - 0.5) * 1.2);
    if (coatLike && z > 0 && b.hem > 0.7) {
      const tn = TAILOR.tension;
      const dy = y - b.vBottom;
      const rr = Math.hypot(ax, dy * 1.5);
      if (rr < tn.reach && rr > 0.012 && ax > 0.03) d += tn.amp * Math.sin((rr + Math.atan2(dy, ax) * 0.06) * (Math.PI * 2 / tn.wave)) * (1 - rr / tn.reach) * sstep01(0.03, 0.07, ax);
    }
    return d;
  };
  const clothy = (f: SDF): SDF => sdf((x, y, z) => f(x, y, z) + folds(x, y, z), f.bb);
  T.add(clothy(chest), BI.chest, 0.05, JK);
  T.add(clothy(belly), BI.spine, 0.07, JK);
  const TL = TAILOR;
  for (const s of [1, -1]) {
    const A = TL.slope.a;
    const Bb = TL.slope.b;
    T.add(cone([s * A[0], A[1], A[2]], [s * Bb[0] * W, Bb[1], Bb[2]], TL.slope.r[0], TL.slope.r[1]), BI.chest, 0.03, JK); // the shoulder line, falling from the neck
    if (b.jacket !== 'jersey' && b.jacket !== 'waistcoat' && !b.skirt) T.add(placed(ellipsoid([0, 0, 0], [TL.pad.r[0] * W, TL.pad.r[1], TL.pad.r[2] * W]), [s * (shoulderX(W) + TL.pad.dx), TL.pad.y, J.shoulder[2]], new THREE.Euler(0, 0, s * 0.2)), BI.chest, 0.018, JK); // the shoulder's point, flat on top
  }
  if (b.jacket === 'jersey') {
    // a knitted pullover: ribbed hem at the waist, a rolled crew neck
    T.add(cut(ellipsoid([0, 0.96, 0.006], [0.162 * W, 0.12, 0.112 * W]), [0, 0.88, 0], [0, -1, 0], 0.004), BI.hips, 0.05, JK);
    T.add(placed(torus([0, 0, 0], 0.062, 0.012), [0, 1.452, -0.014], new THREE.Euler(0.25, 0, 0)), BI.neck, 0.008, JK);
  } else if (b.skirt) {
    // the gown: a fitted bodice into a skirt that flares to the floor
    T.add(lathe([[0.15 * W, 0.0], [0.24 * W, 0.04], [0.21 * W, 0.4], [0.165 * W, 0.78], [0.14 * W, 0.98], [0.135 * W, 1.06]], 0.8, 0.0), BI.hips, 0.04, JK);
  } else {
    // the jacket's skirt over the seat, cut level at the hem (a coat runs on down the legs)
    const hem = b.hem;
    if (hem > 0.7) T.add(cut(ellipsoid([0, 0.962, 0.006], [0.16 * W, 0.132, 0.114 * W]), [0, hem, 0], [0, -1, 0], 0.003), BI.hips, 0.05, JK);
    else {
      // a long coat: a flared lathe from the waist to the hem, split up the back (vent) and open at the front below the last button
      const coat = lathe([[0.2 * W, hem], [0.19 * W, 0.75], [0.172 * W, 0.95], [0.16 * W, 1.05]], 0.72, 0.006);
      const open = poly2([[0, b.vBottom - 0.02], [0.08, hem - 0.01], [-0.08, hem - 0.01]]);
      T.add(sdf((x, y, z) => (z > 0 ? smax(coat(x, y, z), -open(x, y) - 0.0, 0.004) : coat(x, y, z)), coat.bb), BI.hips, 0.04, JK);
    }
  }
  // ---- the front: the shirt in the V, the lapels, the tie, buttons
  const hf = heightField(torso, -0.18, 0.18, 0.84, 1.47, 60);
  const vTop = 1.5;
  let tiePaint: ((x: number, y: number, z: number) => number) | null = null;
  let shirtV: ((x: number, y: number) => number) | null = null;
  const shirtPrims: SDF[] = [];
  // the shirt front's height field: the torso's, except under a turned-down collar (COLLAR_FALL)
  const fall = b.collar === 'turndown';
  const CF = COLLAR_FALL;
  const hs = !fall
    ? hf
    : (x: number, y: number) => {
        const h = hf(x, y);
        if (y <= CF.y0) return h;
        const u = Math.min(1, (y - CF.y0) / (CF.y1 - CF.y0));
        const zn = CF.zc + Math.sqrt(Math.max(0, CF.r * CF.r - x * x)) + CF.proud;
        return h + (Math.min(h, zn) - h) * u * u * (3 - 2 * u);
      };
  const vb = b.vBottom;
  const vHalf = b.jacket === 'jersey' ? 0.0 : b.jacket === 'waistcoat' ? 0.06 : b.jacket === 'dress' || b.jacket === 'gown' ? 0.05 : b.jacket === 'dinner' ? 0.074 : 0.062;
  if (vHalf > 0) {
    const V: [number, number][] = [
      [0.0, vb],
      [vHalf * 0.55, vb + (vTop - vb) * 0.45],
      [vHalf, vTop - 0.04],
      [vHalf * 0.6, vTop + 0.01],
      [-vHalf * 0.6, vTop + 0.01],
      [-vHalf, vTop - 0.04],
      [-vHalf * 0.55, vb + (vTop - vb) * 0.45],
    ];
    const vp = poly2(V);
    T.sub(sdf((x, y, z) => Math.max(vp(x, y), hs(x, y) - 0.009 - z), [
      [-vHalf - 0.02, vb - 0.02, 0.0],
      [vHalf + 0.02, vTop + 0.03, 0.22],
    ]), 0.002);
    // the shirt front (or the gown's lace yoke), with the pleats or studs drawn by the material
    const front = b.jacket === 'dress' || b.jacket === 'gown' ? R.extra : R.shirt;
    // (turndown: filled back into the body so no gap opens behind it where it falls back, and stopped at CF.top)
    T.add(sdf((x, y, z) => (fall ? Math.max(vp(x, y) - 0.004, z - hs(x, y) + 0.0025, hs(x, y) - 0.0145 - CF.fill - z, y - CF.top) : Math.max(vp(x, y) - 0.004, Math.abs(z - (hf(x, y) - 0.0085)) - 0.006)), [
      [-vHalf - 0.02, vb - 0.02, 0.0],
      [vHalf + 0.02, vTop + 0.03, 0.22],
    ]), BI.chest, 0.003, front);
    // (sweep 8) the V is PAINTED shirt: the plate lies just under the chest's own surface, and the regions go by the nearest
    // primitive, so its upper part baked as jacket: a dark panel down his chest with a white rectangle at its foot
    if (front === R.shirt) shirtV = vp;
    // (mv7 No. 16 w12) a turned-down collar's two points, lying on the shirt front from the band down beside the knot;
    // clipped 2.5 mm inside the V so no point can stand out over the jacket (w11's points poked out below the V)
    if (b.collar === 'turndown')
      for (const s of [1, -1]) {
        const pts = (COLLAR_POINT.map(([x, y]) => [s * x, y]) as [number, number][]);
        const pt = onSurface(s > 0 ? pts : pts.slice().reverse(), hs, 0.0045, -0.0026, 0.0018);
        shirtPrims.push(T.add(sdf((x, y, z) => Math.max(pt(x, y, z), vp(x, y) + 0.0025), pt.bb), BI.chest, 0.0012, R.shirt));
      }
    // shirt studs (the dinner shirt) or buttons
    if (b.jacket === 'dinner') for (const y of [1.19, 1.26, 1.33]) T.add(sphere([0, y, hf(0, y) - 0.002], 0.0042), BI.chest, 0.0015, R.extra);
  }
  if (b.lapel !== 'none' && coatLike) {
    for (const s of [1, -1]) {
      const peak = b.lapel === 'peak';
      const L: [number, number][] = (peak
        ? [
            [0.006, vb],
            [0.04, vb + 0.12],
            [0.066, 1.33],
            [0.076, vTop - 0.042],
            [0.094, vTop - 0.05],
            [0.132, vTop - 0.036],
            [0.124, vTop - 0.07],
            [0.108, 1.31],
            [0.062, vb + 0.08],
            [0.016, vb - 0.004],
          ]
        : [
            [0.008, vb],
            [0.04, vb + 0.12],
            [0.066, 1.34],
            [0.076, vTop - 0.04],
            [0.097, vTop - 0.044],
            [0.1, vTop - 0.066],
            [0.116, vTop - 0.074],
            [0.104, 1.33],
            [0.062, vb + 0.09],
            [0.018, vb - 0.004],
          ]
      ).map(([x, y]) => [s * x, y]) as [number, number][];
      T.add(onSurface(s > 0 ? L : L.slice().reverse(), hf, 0.0062, -0.0008, 0.0022), BI.chest, 0.0018, b.jacket === 'dinner' ? R.trim : R.jacket);
    }
    // the collar behind the neck
    T.add(placed(torus([0, 0, 0], 0.07, 0.016), [0, vTop - 0.014, -0.022], new THREE.Euler(0.5, 0, 0)), BI.chest, 0.01, R.jacket);
    // the breast pocket welt (left chest) and the hip pocket flaps
    T.add(onSurface([[0.072, 1.3], [0.128, 1.306], [0.128, 1.296], [0.072, 1.29]], hf, 0.0026, 0), BI.chest, 0.0012, b.jacket === 'dinner' ? R.trim : R.jacket);
    if (b.hem < 0.9) for (const s of [1, -1]) T.add(onSurface(([[0.074, 0.952], [0.152, 0.95], [0.153, 0.922], [0.073, 0.924]] as [number, number][]).map(([x, y]) => [s * x, y]) as [number, number][], hf, 0.0026, 0), BI.spine, 0.0012, R.jacket);
    // the jacket's button(s) where it closes
    const nb = b.jacket === 'dinner' ? 1 : b.jacket === 'coat' ? 3 : 2;
    for (let i = 0; i < nb; i++) {
      const y = vb - 0.006 - i * 0.085;
      T.add(placed(cone([0, 0, -0.002], [0, 0, 0.0025], 0.009, 0.0085), [0.003, y, hf(0.003, y) + 0.003], new THREE.Euler(Math.PI / 2, 0, 0)), BI.spine, 0.0012, b.jacket === 'dinner' ? R.trim : R.extra);
    }
  }
  // the fronts part below the button, curving away to the hem (a square, closed hem read as a doll's torso); what shows
  // is the seat and trousers beneath, carved a little in from the jacket's front
  if (coatLike && b.hem > 0.7 && !b.skirt) {
    const O = TAILOR.open;
    const y0 = b.vBottom - 0.022;
    const pts: [number, number][] = [[0, y0]];
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      pts.push([O.x * (0.1 * u + 0.9 * u * u * u), y0 + (b.hem - 0.02 - y0) * u]);
    }
    const hw = O.x * 1.0;
    const outline: [number, number][] = [...pts, [hw, b.hem - 0.03], [-hw, b.hem - 0.03], ...pts.slice(1).reverse().map(([x, y]) => [-x, y] as [number, number])];
    const poly = poly2(outline.reverse());
    T.sub(sdf((x, y, z) => Math.max(poly(x, y), hf(x, y) - O.depth - z), [
      [-hw - 0.02, b.hem - 0.05, 0.0],
      [hw + 0.02, y0 + 0.02, 0.22],
    ]), 0.003);
  }
  if (b.jacket === 'waistcoat') {
    // Midgley's waistcoat: a V over the shirt, five buttons, two welt pockets, its points over the trousers
    for (let i = 0; i < 5; i++) {
      const y = vb - 0.01 - i * 0.05;
      T.add(sphere([0.004, y, hf(0.004, y) + 0.002], 0.0055), BI.spine, 0.0012, R.trim);
    }
    for (const s of [1, -1]) T.add(onSurface(([[0.06, 1.12], [0.12, 1.122], [0.12, 1.112], [0.06, 1.11]] as [number, number][]).map(([x, y]) => [s * x, y]) as [number, number][], hf, 0.002, 0), BI.spine, 0.001, R.extra);
    // the shirt shows below the waistcoat's arms: the sides and back of the torso are shirt (sleeves come from the arms piece)
  }
  if (b.fur) T.add(placed(torus([0, 0, 0], 0.105 * W, 0.034), [0, vTop - 0.03, -0.01], new THREE.Euler(0.45, 0, 0)), BI.chest, 0.02, R.extra);
  if (b.cummerbund) T.add(cut(cut(ellipsoid([0, 1.0, 0.004], [0.158 * W, 0.08, 0.112 * W]), [0, 1.055, 0], [0, 1, 0], 0.002), [0, 0.975, 0], [0, -1, 0], 0.002), BI.spine, 0.03, R.extra);
  // ---- the shirt collar
  if (b.jacket !== 'jersey') {
    // a stand collar round the neck, higher at the back ('low': the band 0.026 tall, was 0.042, and a slimmer roll)
    const low = b.collar === 'low' || b.collar === 'turndown';
    // (sweep 8) the band a little taller (0.05): a wing collar comes up under the chin; lower, his neck read as a long white tube in the close shots
    shirtPrims.push(T.add(placed(torus([0, 0, 0], 0.057, low ? 0.007 : 0.0105), [0, vTop + 0.004, -0.014], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, R.shirt));
    shirtPrims.push(T.add(placed(cone([0, 0, 0], [0, low ? 0.026 : 0.05, 0], 0.0585, 0.0562), [0, vTop - 0.012, -0.016], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, R.shirt));
  }
  // ---- the tie
  if (b.tie === 'bow') {
    const tie: V3 = [0, vTop - 0.016, hf(0, vTop - 0.03) + 0.008];
    T.add(box(tie, [0.0068, 0.0085, 0.0055], 0.0035), BI.neck, 0.0015, R.tie); // the knot
    for (const s of [1, -1]) {
      const wing2 = poly2([[0.004, -0.0062], [0.017, -0.0105], [0.033, -0.0172], [0.0395, -0.016], [0.0365, -0.0045], [0.034, 0.0], [0.0365, 0.0045], [0.0395, 0.016], [0.033, 0.0172], [0.017, 0.0105], [0.004, 0.0062]]);
      const wing = sdf((x, y, z) => {
        const lx = s * (x - tie[0]);
        const ly = y - tie[1];
        const th = 0.0022 + 0.0016 * Math.min(1, lx / 0.03) - 0.0012 * Math.exp(-((ly / 0.0022) ** 2)) * Math.min(1, lx / 0.012);
        const zc = tie[2] - 0.0035 - 2.8 * Math.max(0, lx - 0.005) ** 2;
        const d2 = wing2(lx, ly) + 0.0009;
        const dz = Math.abs(z - zc) - th + 0.0009;
        return Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - 0.0009;
      }, [
        [s > 0 ? tie[0] : tie[0] - 0.045, tie[1] - 0.022, tie[2] - 0.025],
        [s > 0 ? tie[0] + 0.045 : tie[0], tie[1] + 0.022, tie[2] + 0.01],
      ]);
      T.add(wing, BI.neck, 0.0016, R.tie);
    }
  } else if (b.tie === 'long') {
    const top = vTop - 0.02;
    const len = Math.max(0.1, top - Math.max(vb, 1.02));
    const kn = fall ? CF.knot : [0, 0];
    const knotF = T.add(box([0, top + kn[0], hs(0, top + kn[0]) - 0.001 + kn[1]], [0.009, 0.011, 0.007], 0.004), BI.neck, 0.002, R.tie); // the knot
    // (sweep 8) the tie's blade, also as a painted outline (see the shirt's paint: like the plate, it lay under the chest's own surface and
    // never showed: he wore a white shirt front with a knot and no tie)
    const bladeXY = (x: number, y: number) => {
      const u = Math.max(0, Math.min(1, (top - y) / len));
      const hw = 0.012 + 0.016 * u;
      return poly2([[-hw, top], [hw, top], [hw, top - len + 0.02], [0, top - len], [-hw, top - len + 0.02]])(x, y);
    };
    tiePaint = (x, y, z) => (z < 0 ? 1 : Math.min(bladeXY(x, y) + 0.0008, knotF(x, y, z) - 0.0012));
    T.add(sdf((x, y, z) => {
      const u = Math.max(0, Math.min(1, (top - y) / len));
      const hw = 0.012 + 0.016 * u;
      const tip = poly2([[-hw, top], [hw, top], [hw, top - len + 0.02], [0, top - len], [-hw, top - len + 0.02]])(x, y);
      return Math.max(tip + 0.0008, Math.abs(z - hs(x, y) + 0.0045) - 0.0022);
    }, [
      [-0.04, top - len - 0.01, 0.0],
      [0.04, top + 0.01, 0.22],
    ]), BI.chest, 0.002, R.tie);
  }
  // (sweep 8) the shirt front is PAINTED in the V, with the collar's own shapes: the plate lies just under the chest's
  // surface and the regions go by the nearest primitive, so its upper part baked as jacket, a dark panel down his chest
  // with a white rectangle at its foot. (A painted region's primitives count as its base: hence the collar in the outline.)
  if (shirtV) {
    const sv = shirtV;
    T.paint(R.shirt, (x, y, z) => {
      let d = z < 0 ? 1 : sv(x, y) + 0.0005;
      for (const f of shirtPrims) d = Math.min(d, f(x, y, z) - 0.0012);
      return d;
    }, JK);
    if (tiePaint) T.paint(R.tie, tiePaint, R.shirt);
  }
  // ---- trousers: the seat, the legs (pressed creases), a satin stripe; shoes
  if (!b.skirt) {
    T.add(ellipsoid([0, 0.89, 0.0], [0.158 * W, 0.11, 0.118 * W]), BI.hips, 0.05, R.trousers); // the seat (under the jacket)
    for (const s of [1, -1]) {
      const th = s > 0 ? BI.thighL : BI.thighR;
      const sh = s > 0 ? BI.shinL : BI.shinR;
      const x = s * J.hip[0] * W;
      T.add(cone([x, 0.9, 0.0], [x, 0.485, 0.006], 0.084 * W, 0.068), th, 0.024, R.trousers);
      T.add(cone([x, 0.485, 0.006], [x, 0.07, -0.004], 0.068, 0.063), sh, 0.012, R.trousers);
      T.add(chain([[x, 0.86, 0.08 * W], [x, 0.485, 0.072], [x, 0.09, 0.065]], [0.0018, 0.0018, 0.0018], 0.002), th, 0.003, R.trousers); // the crease
      if (b.stripe) T.add(chain([[x + s * 0.08 * W, 0.86, 0.0], [x + s * 0.066, 0.485, 0.004], [x + s * 0.062, 0.08, -0.004]], [0.0032, 0.0028, 0.0026], 0.002), th, 0.002, R.trim); // the satin stripe
      T.add(placed(ellipsoid([0, 0, 0], [0.067, 0.012, 0.073]), [x, 0.108, 0.006], new THREE.Euler(0.22, 0, 0)), sh, 0.018, R.trousers); // the break over the shoe
      // the shoe: a polished toe box, heel and sole
      T.add(ellipsoid([x, 0.036, 0.058], [0.047, 0.034, 0.11]), sh, 0.012, R.shoes);
      T.add(ellipsoid([x, 0.045, -0.012], [0.044, 0.04, 0.058]), sh, 0.012, R.shoes);
      T.add(box([x, 0.007, 0.036], [0.052, 0.007, 0.142], 0.005), sh, 0.004, R.shoes);
    }
  } else {
    // the toes of her shoes peeping from the hem
    for (const s of [1, -1]) T.add(ellipsoid([s * 0.06, 0.02, 0.17 * W], [0.034, 0.022, 0.06]), BI.hips, 0.006, R.shoes);
  }
}

/** the sleeve's skin weights, by height in the rest pose (TAILOR.bind): chest → upper arm → forearm, each side */
function armWeights(g: THREE.BufferGeometry, rolled: boolean) {
  const P = g.getAttribute('position');
  const si = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const sw = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const B = TAILOR.bind;
  const y0 = J.shoulder[1];
  const ye = y0 - J.upper;
  void rolled;
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v);
    const y = P.getY(v);
    const up = x > 0 ? BI.upperL : BI.upperR;
    const fo = x > 0 ? BI.foreL : BI.foreR;
    const chest = sstep01(y0 - B.shoulder[1], y0 - B.shoulder[0], y);
    const fore = 1 - sstep01(ye - B.elbow, ye + B.elbow, y);
    const upper = Math.max(0, 1 - chest - fore);
    si.setXYZW(v, BI.chest, up, fo, 0);
    sw.setXYZW(v, chest, upper, fore, 0);
  }
  si.needsUpdate = true;
  sw.needsUpdate = true;
}

/** the sleeves and cuffs (their own piece, hanging straight down from the shoulders; the sleeve head on the chest) */
function armsSculpt(T: Tagged, b: BodySpec) {
  const W = b.girth;
  const JK = b.jacket === 'waistcoat' ? R.shirt : R.jacket;
  const TL = TAILOR;
  const slim = b.skirt ? 0.84 : b.rolled ? 0.87 : 1;
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * shoulderX(W);
    const y0 = J.shoulder[1];
    const z = J.shoulder[2];
    const ye = y0 - J.upper;
    const yw = ye - J.fore;
    /** a sleeve: a lathe round the arm's axis through knots [r, y from the shoulder's joint], deeper than wide, with folds */
    const sleeve = (k: [number, number][], deep: number, rs = 1): SDF => {
      const knots = k.map(([r, dy]) => [r * W * rs * slim, y0 + dy] as [number, number]).sort((p, q) => p[1] - q[1]);
      const L = lathe(knots, deep, z);
      const bb0 = L.bb!;
      const bb: [V3, V3] = [
        [bb0[0][0] + x, bb0[0][1], bb0[0][2]],
        [bb0[1][0] + x, bb0[1][1], bb0[1][2]],
      ];
      return sdf((px, py, pz) => {
        const lx = px - x;
        const lz = pz - z;
        let d = 0;
        // the folds: the elbow's, on its inner (front) side; a drape from the armpit; a soft one down the forearm
        const E = TL.elbow;
        const de = py - ye;
        const wn = (vnoise3((lx + s * 0.1) * 22, py * 17, lz * 22) - 0.5) * 2;
        if (Math.abs(de) < E.spread * 2) d += E.amp * (0.7 + 0.5 * wn) * Math.exp(-((de / E.spread) ** 2)) * sstep01(-0.03, 0.03, lz) * Math.sin((py + s * lx * 0.45) * (Math.PI * 2 / E.wave) + 0.6 + E.wander * wn);
        const P = TL.pit;
        const dp = py - (y0 + P.y);
        if (Math.abs(dp) < P.spread * 2) d += P.amp * (0.7 + 0.5 * wn) * Math.exp(-((dp / P.spread) ** 2)) * sstep01(0.0, -0.04, s * lx) * Math.sin((py - s * lx * 0.8 + lz * 0.4) * (Math.PI * 2 / P.wave) + P.wander * wn);
        const F = TL.forearm;
        const df = py - (y0 + F.y);
        if (Math.abs(df) < F.spread * 2) d += F.amp * (0.7 + 0.5 * wn) * Math.exp(-((df / F.spread) ** 2)) * Math.sin((py + lz * 0.6 - s * lx * 0.3) * (Math.PI * 2 / F.wave) + F.wander * wn);
        return L(lx, py, pz) + d;
      }, bb);
    };
    // the sleeve head: on the CHEST, under the shoulder's point (the jacket's own shoulder sits over it)
    if (!b.skirt) T.add(ellipsoid([x + s * TL.head.dx, y0 + TL.head.dy, z], [TL.head.r * W * slim, TL.head.r * 1.06 * slim, TL.head.r * W * 1.2 * slim]), BI.chest, 0.02, JK);
    else T.add(ellipsoid([x, y0 + TL.head.dy, z], [TL.head.r * 0.82, TL.head.r * 0.9, TL.head.r * 0.96]), BI.chest, 0.02, JK);
    T.add(sleeve(TL.upper.k, TL.upper.deep), up, 0.014, JK);
    if (b.rolled) {
      // rolled shirt sleeves: a fat rolled cuff below the elbow, then the bare forearm
      T.add(sphere([x, ye, z - 0.004], 0.05), fo, 0.014, JK);
      T.add(cone([x, ye, z - 0.002], [x, ye - 0.06, z], 0.05, 0.048), fo, 0.01, R.shirt);
      T.add(placed(torus([0, 0, 0], 0.044, 0.012), [x, ye - 0.065, z], new THREE.Euler()), fo, 0.006, R.shirt);
      T.add(cone([x, ye - 0.06, z], [x, yw + 0.01, z + 0.003], 0.04, 0.03), fo, 0.012, R.skin);
    } else {
      const hem = yw + 0.035;
      T.add(cut(sleeve(TL.fore.k, TL.fore.deep), [x, hem, 0], [0, -1, 0], 0.002), fo, 0.012, JK);
      // the elbow's point, behind the arm
      T.add(ellipsoid([x, ye + 0.004, z - 0.016], [0.044 * W * slim, 0.046, 0.042 * W * slim]), fo, 0.022, JK);
      // the sleeve's hem: a stitched line round it, the buttons up the back seam, the shirt cuff (or a glove's
      // gauntlet) a little inside it, a cufflink
      T.sub(placed(torus([0, 0, 0], 0.0398 * W * slim, 0.0016), [x, hem + 0.02, z + 0.001], new THREE.Euler()), 0.0018);
      // (cut flat: a round end read as a white ball when the forearm came toward the lens)
      T.add(cut(cone([x, hem + 0.006, z + 0.002], [x, yw - 0.004, z + 0.003], 0.0325 * slim, 0.03 * slim), [x, yw + 0.012, 0], [0, -1, 0], 0.0012), fo, 0.002, R.shirt);
      if (!b.skirt) {
        for (let i = 0; i < 3; i++) T.add(sphere([x + s * 0.03 * W, hem + 0.022 + i * 0.019, z - 0.022], 0.0036), fo, 0.001, R.extra);
        T.add(sphere([x + s * 0.024, hem - 0.012, z + 0.028], 0.004), fo, 0.001, R.extra);
      }
    }
  }
}

// ====================================================================== THE HEAD (head space)
const H = { skin: 0, lips: 1, inner: 2, teeth: 3, lash: 4, sclera: 5, iris: 6 };

interface MouthP {
  jaw: number;
  open: number;
  w: number;
  smile: number;
  pucker: number;
  teethU: number;
  teethL: number;
  tuck: number;
}
const MP = (o: Partial<MouthP>): MouthP => ({ jaw: 0, open: 0, w: 1, smile: 0, pucker: 0, teethU: 0, teethL: 0, tuck: 0, ...o });
/** what the library's full open (level 4) means: the lips' opening (MouthP.open) and the jaw's drop (rad). Kept modest:
 *  a crooner's easy singing, never a shout (r1's A opened 0.78 and read as a fish's ring of lips) */
export const MOUTH_OPEN = { open: 0.6, jaw: 0.04 };
/** (sweep 9) the open mouth's shape (critic 16 #2: "a hard-edged dark rectangle with brown lumps for teeth"): the opening's
 *  half width (x the lips' half width; was 0.72), how pointed its corners are (`lens`: the two ellipses' offset, x its
 *  half height; 0 = one ellipse) and its blend into the face (m; was 0.0018); the upper teeth's band (m) */
export const OPEN_MOUTH = { w: 0.74, lens: 1.0, soft: 0.0026, teeth: { y: 0.003, z: 0.0058, w: 0.56, h: 0.0016, hU: 0.0008, d: 0.0045 } };
/** one library mouth from its open level (0..1) and spread (−1 round, 0 neutral, +1 wide); the face's rest smile is
 *  added to each */
export function mouthParams(o: number, spread: number): MouthP {
  const r = spread < 0 ? 1 : 0;
  const w = spread > 0 ? 1 : 0;
  const n = 1 - r - w;
  const O = MOUTH_OPEN;
  return MP({
    jaw: O.jaw * o * (n + 0.9 * r + 0.72 * w),
    open: O.open * o * (n + 0.92 * r + 0.74 * w),
    w: n * (1 - 0.06 * o) + r * (0.78 - 0.06 * o) + w * 1.06,
    smile: w * 0.22,
    pucker: r * (0.5 + 0.3 * o),
    teethU: o <= 0 ? 0 : n * Math.min(0.85, o * 1.6) + w * Math.min(1, o * 2.2) + r * 0.3 * o,
    teethL: n * 0.3 * o + w * 0.8 * o + r * 0.2 * o,
  });
}
/** the replacement mouths (MOUTH_SHAPES; the face's rest smile is added to each) */
export const MOUTHS: Record<MouthName, MouthP> = Object.fromEntries([
  ...[0, 1, 2, 3, 4].flatMap((l) => [0, 1, 2].map((k) => [mouthGridName(l, k), mouthParams(l / 4, k - 1)] as const)),
  ['F', MP({ jaw: 0.012, open: 0.22, w: 1.0, tuck: 1, teethU: 1 })] as const,
]) as Record<MouthName, MouthP>;

/** the men's lips (r2): their roll radii [upper, lower] (m; r1 0.0017, 0.0023) and how deep each roll is seated into
 *  the face (fraction of its radius; r1 0.62, 0.68). Thinner and seated deeper, so the mouth no longer stands proud
 *  of the face as a dark ring (the women's keep r1's fuller lips); `blend` is how softly the lips meet the face (m;
 *  r1 0.0058 swelled the whole mouth into a pout) */
export const LIP = { male: [0.0022, 0.003], seat: [0.64, 0.68], blend: 0.0034 };
/** the open eyes (r2): the pupil's radius (m) inside the 5.8 mm iris */
export const EYE = { pupil: 0.0028, iris: 0.0064, lowLash: 0.00042 };
/** (sweep 8) the socket, cut last (headSculpt; eye space, m): half its width and height and depth, its centre off the eye's, the
 *  outer corner's lift (rad), the carve's softness, where the lower lid's rim runs */
export const SOCKET = { rx: 0.0152, ry: 0.0082, rz: 0.0118, dx: 0.0002, dy: 0.0012, dz: 0.0118, tilt: 0.05, k: 0.0028, lidY: -0.0086 };
/** the crooner's closed eyes (r2): the painted lash line's width (m, + in its middle) and the carved fold above the
 *  lid (radius, + in its middle, carve smoothing; r1 0.0011, 0.0009, 0.0034). The lash line now leads and the fold
 *  is soft, so the lids read as closed rather than as blank open eyes */
export const CLOSED_EYE = { lash: [0.0008, 0.0016], fold: [0.0007, 0.0006, 0.0026] };

/** the face's front surface round the mouth, measured on a mouthless copy (cached per face): the lips sit ON it */
const frontCache = new Map<string, (x: number, y: number) => number>();
function mouthFront(F: FaceSpec) {
  const key = JSON.stringify(F);
  let hf = frontCache.get(key);
  if (!hf) {
    const tmp = tagged(HEAD_MIN, HEAD_MAX);
    headSculpt(tmp, F, null);
    hf = heightField(tmp.eval, -0.045, 0.045, -0.005, 0.07, 24);
    frontCache.set(key, hf);
  }
  return hf;
}

function addMouth(T: Tagged, F: FaceSpec, m: MouthP, jawPrims: (jaw: THREE.Matrix4, half: THREE.Matrix4) => void) {
  const hg = FACE.hinge;
  const h = BI.head;
  const jawM = M4().makeTranslation(...hg).multiply(M4().makeRotationX(m.jaw)).multiply(M4().makeTranslation(-hg[0], -hg[1], -hg[2]));
  const halfM = M4().makeTranslation(...hg).multiply(M4().makeRotationX(m.jaw * 0.5)).multiply(M4().makeTranslation(-hg[0], -hg[1], -hg[2]));
  jawPrims(jawM, halfM);
  const smile = Math.min(1.25, m.smile + F.smile * (1 - m.pucker * 0.6));
  const hw = F.mouthW * m.w * (1 - 0.25 * m.pucker) * (1 + 0.08 * F.smile);
  const my = FACE.my;
  const front = mouthFront(F);
  const mz = front(0, my) + 0.0008;
  const curve = 0.046;
  const ru = F.female ? 0.0026 : LIP.male[0];
  const rl = F.female ? 0.0034 : LIP.male[1];
  const N = 13;
  const up: V3[] = [];
  const lo: V3[] = [];
  const rus: number[] = [];
  const rls: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const u = -1 + (2 * i) / (N - 1);
    const x = u * hw;
    const zs = front(x, my) + 0.0008 + m.pucker * 0.0028 * (1 - u * u);
    const taper = Math.pow(Math.max(0, 1 - u * u), 0.55);
    // (sweep 9) the tubercle's dip in the middle eases out as the lips part: open, it printed a dark V over the teeth
    const bow = 0.0009 * Math.exp(-(((Math.abs(u) - 0.3) / 0.16) ** 2)) - 0.0004 * Math.exp(-((u / 0.1) ** 2)) * (1 - Math.min(1, m.open * 4));
    // a smile lifts the corners (and stretches the upper lip thin)
    const yu = my + 0.0024 + m.open * 0.0028 * Math.pow(1 - u * u, 1.3) + smile * 0.0042 * u * u + bow;
    const rU = ru * (0.25 + 0.75 * taper) * (1 - 0.1 * smile) + 0.0004;
    // each lip is seated on the face where it is (the upper lip rises when the mouth opens)
    const pk = m.pucker * 0.0028 * (1 - u * u);
    up.push([x, yu, front(x, yu) + 0.0008 + pk - rU * LIP.seat[0]]);
    rus.push(rU);
    const yl = my - 0.0026 - m.open * 0.0072 * Math.pow(1 - u * u, 1.0) + smile * 0.004 * u * u + m.tuck * 0.0028;
    const rL = rl * (0.25 + 0.75 * taper) + 0.0004;
    v.set(x, yl, front(x, yl) + 0.0008 + pk - rL * LIP.seat[1] - m.tuck * 0.004).applyMatrix4(jawM);
    lo.push([v.x, v.y, v.z]);
    rls.push(rL);
  }
  const yu0 = up[(N - 1) / 2][1];
  const yl0 = lo[(N - 1) / 2][1];
  const cy = (yu0 + yl0) / 2;
  let partLine: SDF | null = null;
  let innerPaint: ((x: number, y: number, z: number) => number) | null = null;
  let teethPaint: ((x: number, y: number, z: number) => number) | null = null;
  if (m.open > 0.05 || m.jaw > 0.02) {
    const top = yu0 - ru * 1.5;
    const bot = yl0 + rl * 1.3;
    const ry = Math.max(0.001, (top - bot) / 2);
    const cyo = (top + bot) / 2;
    // the opening, the dark inside, the teeth. Their COLOURS are painted from these shapes (the smooth unions
    // swell the face ~1 cm past its primitives, so primitive distances can't tell a tooth from a cheek)
    // (sweep 9) narrower and softer-cornered (OPEN_MOUTH): at hw 0.72 with a 1.8 mm blend it read as a hard dark slot
    const OM = OPEN_MOUTH;
    // a lens, not a slot: two ellipses offset up and down and intersected, so the opening narrows to the corners
    // (one ellipse between flat lips read as a box with straight sides)
    const lk = ry * OM.lens;
    const eA = ellipsoid([0, cyo - lk, mz - 0.007], [hw * OM.w, ry + lk, 0.02]);
    const eB = ellipsoid([0, cyo + lk, mz - 0.007], [hw * OM.w, ry + lk, 0.02]);
    const opening = sdf((x, y, z) => Math.max(eA(x, y, z), eB(x, y, z)), [
      [-hw * OM.w, cyo - ry, mz - 0.027],
      [hw * OM.w, cyo + ry, mz + 0.013],
    ]);
    T.sub(opening, OM.soft);
    T.add(ellipsoid([0, cy - 0.001, mz - 0.019], [hw * (OM.w + 0.08), Math.max(ry * 1.35, 0.005), 0.008]), h, 0.005, H.inner, 1);
    const teeth: SDF[] = [];
    // (sweep 8) the upper teeth nearer the lips and a little deeper: set back at mz - 0.0085 they sat in the mouth's shadow, and every
    // open vowel read as a black slot
    // (sweep 9) the upper teeth one even band just under the lip and nearer its front (OPEN_MOUTH.teeth: y below the
    // lip line, z behind the mouth's front, half width, half height + per teethU, depth); r1-sweep 8's sat in the
    // lip's shadow and printed as brown lumps under a dark bar. The lower teeth only on the widest vowels
    const TT = OM.teeth;
    if (m.teethU > 0) teeth.push(T.add(ellipsoid([0, yu0 - TT.y, mz - TT.z], [hw * TT.w, TT.h + TT.hU * m.teethU, TT.d]), h, 0.0018, H.teeth, 1));
    if (m.teethL > 0.6) teeth.push(T.add(ellipsoid([0, yl0 + 0.0026, mz - 0.0105], [hw * 0.46, 0.001, 0.004]), h, 0.0016, H.teeth, 1));
    const inMouth = (x: number, y: number) => Math.hypot(x / (hw * (OM.w + 0.16)), (y - cy) / Math.max(0.002, (yu0 - yl0) * 0.62)) - 1;
    innerPaint = (x, y, z) => Math.max(opening(x, y, z) - 0.0035, z - (mz - 0.0016), inMouth(x, y) * 0.01);
    if (teeth.length) teethPaint = (x, y, z) => Math.max(Math.min(...teeth.map((f) => f(x, y, z))) - 0.0011, inMouth(x, y) * 0.01);
  } else {
    // closed: the parting line between the lips, curving up at the corners with the smile
    const part: [number, number][] = up.map((p, i) => [p[0], (p[1] - rus[i] * 0.8 + lo[i][1] + rls[i] * 0.75) / 2]);
    T.sub(chain(part.map(([x, y]) => [x, y, front(x, y) + 0.0024] as V3), part.map(() => 0.0006), 0.0008), 0.0012);
    partLine = sdf((x, y, z) => {
      if (z < mz - 0.012) return 1;
      let d = 1e9;
      for (let i = 0; i < part.length - 1; i++) {
        const [ax, ay] = part[i];
        const [bx, by] = part[i + 1];
        const ex = bx - ax, ey = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t));
      }
      const u = Math.min(1, Math.abs(x) / hw);
      return d - 0.00095 * (1 - 0.55 * u * u);
    });
  }
  const lipU = chain(up, rus, 0.002);
  const lipL = chain(lo, rls, 0.002);
  T.add(lipU, h, LIP.blend, H.lips);
  T.add(lipL, h, LIP.blend, H.lips);
  // the lip colour sits on the lip rolls (ortho film darkens it: the period's dark lips)
  const reach = 0.0011;
  T.paint(H.lips, (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / (hw * 1.05));
    const d = Math.min(lipU(x, y, z), lipL(x, y, z)) - reach * (0.35 + 0.65 * Math.sqrt(1 - u * u));
    // the parting groove between closed lips is lip too (so the dark parting can be painted over it)
    return partLine ? Math.min(d, partLine(x, y, z) - 0.0012) : d;
  }, 0);
  // the closed lips' parting, painted dark so it reads at any resolution; or the open mouth's inside and teeth
  if (partLine) {
    const pl = partLine;
    // (over the lips: the lip paint reaches into the parting groove)
    T.paint(H.inner, (x, y, z) => pl(x, y, z), H.lips);
  } else if (innerPaint) {
    const ip = innerPaint;
    T.paint(H.inner, ip, 0);
    if (teethPaint) T.paint(H.teeth, teethPaint, H.inner);
  }
  // the smile's dimples at the corners

}

function headSculpt(T: Tagged, F: FaceSpec, mouth: MouthP | null) {
  const h = BI.head;
  const S = H.skin;
  const E = FACE.eye;
  const fem = F.female ? 1 : 0;
  // ---- the skull: a smooth cranium, the back of the head, the forehead
  T.add(ellipsoid([0, 0.118, -0.012], [0.077 - 0.004 * fem, 0.097, 0.095]), h, 0.01, S);
  T.add(sphere([0, 0.106, -0.036], 0.074 - 0.003 * fem), h, 0.02, S);
  T.add(ellipsoid([0, 0.148, 0.038], [0.066 - 0.003 * fem, 0.048, 0.058]), h, 0.022, S);
  // ---- the brow ridge (soft on the women), the temples
  // (sweep 8) two soft arcs with the glabella lower between them: r1's one straight bar made a carved T with the nose
  for (const s of [1, -1]) T.add(placed(ellipsoid([0, 0, 0], [0.031, 0.0088, 0.0105 * F.brow + 0.0035]), [s * 0.032, 0.1245, 0.0868 - 0.002 * fem], new THREE.Euler(0, s * 0.34, s * -0.07)), h, 0.016, S);
  // ---- the face: one full oval, cheeks filled under the cheekbones (no hollows), the static back of the jaw
  T.add(ellipsoid([0, 0.086, 0.032], [0.0715 * (0.45 + 0.55 * F.jaw), 0.076, 0.068]), h, 0.018, S);
  for (const s of [1, -1]) {
    T.add(ellipsoid([s * 0.04 * F.jaw, 0.06, 0.054], [0.028 * F.cheek, 0.029, 0.027]), h, 0.022, S); // the cheek, full and smooth
    T.add(sphere([s * 0.0475, 0.0875 + 0.003 * F.smile, 0.0605 + 0.002 * F.smile], 0.0205 * F.cheek), h, 0.022, S); // the cheekbone's apple (a smile lifts it): a crisp plane
    T.add(cone([s * 0.058 * F.jaw, 0.076, -0.015], [s * 0.043 * F.jaw, 0.026, 0.034], 0.017, 0.016 - 0.003 * fem), h, 0.022, S); // the back of the jaw: a defined angle
    if (F.age > 0.4) T.add(sphere([s * 0.047 * F.jaw, 0.032, 0.05], 0.017 * F.age), h, 0.03, S); // jowls
  }
  T.add(ellipsoid([0, 0.052, 0.066], [0.025, 0.02, 0.019]), h, 0.014, S); // the muzzle under the nose (behind the lip line)
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    for (const s of [1, -1]) T.add(xform(cone([s * 0.042 * F.jaw, 0.027, 0.048], [s * 0.015, 0.0145, 0.066], 0.0165 - 0.002 * fem, 0.0152), jaw), h, 0.02, S); // the front of the jaw
    T.add(xform(ellipsoid([0, 0.0125, 0.0755], [0.0215 * F.chin, 0.0168 * F.chin, 0.0168]), jaw), h, 0.018, S); // the chin
    T.add(xform(ellipsoid([0, 0.0095, 0.05], [0.039 * F.jaw, 0.0155, 0.027]), jaw), h, 0.026, S); // under the chin
    T.add(xform(ellipsoid([0, 0.003, 0.026], [0.04 * F.jaw, 0.016, 0.022]), half), h, 0.03, S); // toward the throat
    T.add(xform(ellipsoid([0, 0.028, 0.075], [0.019, 0.0105, 0.011]), jaw), h, 0.016, S); // below the lower lip
  };
  // ---- the eyes (their paints are gathered and applied once per region: two paints of one region overwrite)
  const lashSD: ((x: number, y: number, z: number) => number)[] = [];
  const irisSD: ((x: number, y: number, z: number) => number)[] = [];
  for (const s of [1, -1]) {
    const c: V3 = [s * E[0], E[1], E[2]];
    if (F.eyesClosed) T.sub(placed(ellipsoid([0, 0, 0], [0.0175, 0.0098, 0.011]), [c[0], c[1] + 0.0035, c[2] + 0.0135], new THREE.Euler(0, s * 0.14, s * 0.04)), 0.009);
    else T.sub(placed(ellipsoid([0, 0, 0], [0.0168, 0.0098, 0.0118]), [c[0], c[1] + 0.0014, c[2] + 0.0118], new THREE.Euler(0, s * 0.14, s * 0.04)), 0.006);
    if (F.eyesClosed) {
      // CLOSED IN BLISS: the lid lies over the eyeball, its lash line a soft downward crescent, a crease above
      T.add(placed(ellipsoid([0, 0, 0], [0.0158, 0.0102, 0.0132]), [c[0], c[1] + 0.0018, c[2] + 0.0046], new THREE.Euler(0, s * 0.14, 0)), h, 0.006, S);
      // the lower lid: a short soft roll under the lash line
      T.add(placed(ellipsoid([0, 0, 0], [0.0128, 0.0026, 0.0045]), [c[0] + s * 0.001, c[1] - 0.0072, c[2] + 0.0128], new THREE.Euler(0, s * 0.15, 0)), h, 0.004, S);
      // the lash line, PAINTED (crisp at any mesh resolution): a soft downward crescent across the front of the
      // lid, thickest in the middle, its outer end lifted; a shallow fold just under it shapes the lid's edge
      const arc: [number, number][] = [];
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        arc.push([s * (-0.0138 + 0.029 * u), c[1] - 0.0012 - 0.0044 * Math.sin(Math.PI * u) + 0.0022 * u * u]);
      }
      const arcD = (x: number, y: number) => {
        let d = 1e9;
        let w = 0;
        for (let i = 0; i < arc.length - 1; i++) {
          const [ax, ay] = arc[i];
          const [bx, by] = arc[i + 1];
          const ex = bx - ax, ey = by - ay;
          const t = Math.max(0, Math.min(1, ((x - c[0] - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
          const dd = Math.hypot(x - c[0] - ax - ex * t, y - ay - ey * t);
          if (dd < d) {
            d = dd;
            w = Math.sin(Math.PI * ((i + t) / (arc.length - 1)));
          }
        }
        return d - (CLOSED_EYE.lash[0] + CLOSED_EYE.lash[1] * w);
      };
      lashSD.push((x, y, z) => (z < c[2] + 0.006 ? 1 : arcD(x, y)));
      // the soft fold where the lid meets the brow
      const fold: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        fold.push([c[0] + s * (-0.012 + 0.025 * u), c[1] + 0.0108 + 0.0016 * Math.sin(Math.PI * u), c[2] + 0.0118 - 0.004 * (2 * u - 1) * (2 * u - 1)]);
      }
      T.sub(chain(fold, fold.map((_, i) => CLOSED_EYE.fold[0] + CLOSED_EYE.fold[1] * Math.sin((Math.PI * i) / 8)), 0.0015), CLOSED_EYE.fold[2]);
    } else {
      // (sweep 8) the fold above the upper lid: a soft groove along the orbit, the crease that makes an open eye read as
      // an eye rather than a hole in a mask
      const fold: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        fold.push([c[0] + s * (-0.0128 + 0.0272 * u), c[1] + 0.0112 + 0.002 * Math.sin(Math.PI * u) - 0.0012 * u, c[2] + 0.0128 - 0.0052 * (2 * u - 1) * (2 * u - 1)]);
      }
      T.sub(chain(fold, fold.map((_, i) => 0.0006 + 0.0005 * Math.sin((Math.PI * i) / 8)), 0.0012), 0.0024);
      // the eyeball (its iris painted), the lower lid's rim
      const eye = sphere([c[0], c[1], c[2] + 0.0008], FACE.eyeR);
      T.add(eye, h, 0.0008, H.sclera);
      const ic: V3 = [c[0] + s * 0.0012, c[1] + 0.0004, c[2] + 0.0008 + FACE.eyeR];
      irisSD.push((x, y, z) => Math.hypot(x - ic[0], y - ic[1], z - ic[2]) - EYE.iris);
      // (sweep 8) the period's make-up: a fine painted line under the eye as well as the lash above it (a 1920s screen face
      // is powdered flat and drawn with its eyes, brows and lips)
      const low: [number, number][] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        low.push([c[0] + s * (-0.0128 + 0.0262 * u), c[1] - 0.0068 - 0.0012 * Math.sin(Math.PI * Math.min(1, u * 1.04)) + 0.0016 * u * u]);
      }
      lashSD.push((x, y, z) => {
        if (z < c[2] + 0.004) return 1;
        let d = 1e9;
        for (let i = 0; i < low.length - 1; i++) {
          const [ax, ay] = low[i];
          const [bx, by] = low[i + 1];
          const ex = bx - ax, ey = by - ay;
          const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
          d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t));
        }
        return d - EYE.lowLash;
      });
      T.add(placed(ellipsoid([0, 0, 0], [0.014, 0.0026, 0.0042]), [c[0] + s * 0.001, c[1] - 0.0124, c[2] + 0.0128], new THREE.Euler(0, s * 0.15, 0)), h, 0.004, S);
    }
    // bags under the eyes with age
    if (F.age > 0.5) T.add(placed(ellipsoid([0, 0, 0], [0.013, 0.004, 0.006]), [c[0], c[1] - 0.019, c[2] + 0.011], new THREE.Euler(0, s * 0.15, 0)), h, 0.006, S);
  }
  // ---- soft creases, painted (crisp at any resolution, a shade darker than the skin): crow's feet from smiling,
  //      the smile folds from the nose wings round the mouth, the lower lid's smile line
  const cr = F.creases ?? 0;
  if (cr > 0) {
    const lines: { pts: [number, number][]; w: number; zMin: number }[] = [];
    for (const s of [1, -1]) {
      const ox = s * (E[0] + 0.0155);
      for (let k = 0; k < 3; k++) {
        const a = (-0.35 + 0.35 * k) * (s > 0 ? 1 : -1);
        const len = (0.007 + 0.002 * (k === 1 ? 1 : 0)) * (0.6 + 0.4 * cr);
        const x0 = ox + s * 0.0015;
        const y0 = E[1] - 0.001 + 0.002 * (k - 1);
        lines.push({ pts: [[x0, y0], [x0 + s * Math.cos(a) * len * 0.5, y0 + Math.sin(a * s) * len * 0.5 + 0.0006], [x0 + s * Math.cos(a) * len, y0 + Math.sin(a * s) * len]], w: 0.0006 * (0.5 + 0.5 * cr), zMin: 0.05 });
      }
      if (F.smile > 0.5) {
        const w0 = F.mouthW;
        lines.push({ pts: [[s * 0.0135, 0.0625], [s * (w0 * 0.7 + 0.008), 0.055], [s * (w0 + 0.0075), 0.045], [s * (w0 + 0.006), 0.033]], w: 0.00075 * cr, zMin: 0.07 });
      }
      if (F.eyesClosed) lines.push({ pts: [[s * (E[0] - 0.012), E[1] - 0.0105], [s * E[0], E[1] - 0.0128], [s * (E[0] + 0.012), E[1] - 0.0108]], w: 0.0005 * cr, zMin: 0.06 });
    }
    const segD = (x: number, y: number, pts: [number, number][]) => {
      let d = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        const ex = bx - ax, ey = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
        // taper toward the line's end
        d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t) + (i + t) / (pts.length - 1) * 0.0004);
      }
      return d;
    };
    T.paint(7, (x, y, z) => {
      let d = 1e9;
      for (const L of lines) if (z > L.zMin) d = Math.min(d, segD(x, y, L.pts) - L.w);
      return d;
    }, S);
  }
  if (irisSD.length) {
    // (sweep 8) the white of the eye is PAINTED on the eyeball: regions go by the nearest primitive, and the eyeball's inner half lies
    // inside the face's own masses, so it baked as skin: only a sliver of white showed, and the iris was cut off at the inner edge
    const balls = [1, -1].map((s) => sphere([s * E[0], E[1], E[2] + 0.0008], FACE.eyeR));
    T.paint(H.sclera, (x, y, z) => Math.min(balls[0](x, y, z), balls[1](x, y, z)) - 0.0005, S);
    T.paint(H.iris, (x, y, z) => Math.min(...irisSD.map((f) => f(x, y, z))), H.sclera);
    // (sweep 8) no separate pupil: a second paint of the lash region overwrites the first (bakeRegions), so r2's pupils were lost to
    // the lash lines painted below and left a hole in the iris that baked as SKIN: every eye had a pale centre inside a dark ring,
    // a blind doll's. The whole iris is dark on this stock (WARDROBE.iris*, the print's dark eyes), the catchlight on its gloss
  }
  // ---- the nose: a straight, fine bridge, a soft round tip, the wings and nostrils
  const n = F.nose;
  const tip = F.noseTip ?? 1;
  const hook = F.noseHook ?? 0;
  T.add(cone([0, 0.1095, 0.0888], [0, 0.074 - 0.004 * hook, 0.1085 + 0.004 * (n - 1)], 0.0054 * n, 0.0078 * n), h, 0.011, S);
  if (hook > 0) T.add(ellipsoid([0, 0.094, 0.1045 + 0.003 * (n - 1)], [0.0058, 0.009, 0.0045 * hook]), h, 0.008, S); // the bump on the bridge
  T.add(sphere([0, 0.0695 - 0.004 * hook, 0.1072 + 0.005 * (n - 1) - 0.001 * hook], 0.0102 * n * tip), h, 0.009, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0112 * n * (0.85 + 0.15 * tip), 0.0645, 0.0985], 0.0072 * n * (0.8 + 0.2 * tip)), h, 0.008, S);
    // the nostril: a clear dark opening under each wing, the crease round the wing
    const nc: V3 = [s * 0.0064 * (0.9 + 0.1 * tip), 0.0596, 0.1022 + 0.003 * (n - 1)];
    T.sub(ellipsoid(nc, [0.0024, 0.0011, 0.002]), 0.0016);
    const nostril = ellipsoid(nc, [0.0034, 0.0024, 0.0034]);
    lashSD.push((x, y, z) => nostril(x, y, z));
  }
  // the lash lines and the nostrils, painted dark (one paint per region)
  if (lashSD.length) T.paint(H.lash, (x, y, z) => Math.min(...lashSD.map((f) => f(x, y, z))), S);
  // ---- the smile pushes the cheeks up and out beside the mouth (soft, no lines)
  if (F.smile > 0.5) for (const s of [1, -1]) T.add(ellipsoid([s * (F.mouthW + 0.012), 0.053, 0.074], [0.011, 0.012, 0.01]), h, 0.016, S);
  // ---- the ears
  for (const s of [1, -1]) {
    const e = F.ears ?? 1;
    const ear = new THREE.Euler(0, s * 0.32, s * 0.05);
    const ec: V3 = [s * 0.078, 0.094, -0.012];
    T.add(placed(ellipsoid([0, 0, 0], [0.0085 * e, 0.027 * e, 0.016 * e]), ec, ear), h, 0.007, S);
    // the helix: a rolled rim round the back and top of the ear
    T.add(placed(xform(torus([0, 0, 0], 0.0128 * e, 0.0024), M4().makeRotationZ(Math.PI / 2).premultiply(M4().makeScale(1, 1.75, 1.1))), [ec[0] + s * 0.004, ec[1] + 0.002, ec[2] - 0.002], ear), h, 0.003, S);
    // the bowl inside, and the antihelix ridge across it
    T.sub(placed(ellipsoid([0, 0, 0], [0.006, 0.014 * e, 0.0085 * e]), [ec[0] + s * 0.0075, ec[1] + 0.001, ec[2] + 0.002], ear), 0.003);
    T.add(placed(cone([0, 0.008 * e, -0.002], [0, -0.006 * e, 0.003], 0.0018, 0.0015), [ec[0] + s * 0.0062, ec[1], ec[2]], ear), h, 0.003, S);
    // the lobe
    T.add(sphere([ec[0] + s * 0.002, ec[1] - 0.024 * e, ec[2] + 0.003], 0.0062 * e), h, 0.006, S);
  }
  T.add(cone([0, -0.07, -0.022], [0, 0.04, -0.014], 0.05, 0.052), h, 0.022, S); // the neck stub
  // (sweep 8) THE EYES AGAIN, carved LAST. The nose, cheeks and brows were added after the sockets, and their smooth unions filled
  // the sockets back in: only the outer half of each eye showed, about 12 mm wide, with the iris cut off at its inner edge, so
  // every figure peered sideways through a slit. Now each socket is cut through everything (SOCKET: as wide as the lid that
  // closes it), the eyeball and the lower lid's rim set in it
  if (!F.eyesClosed)
    for (const s of [1, -1]) {
      const c: V3 = [s * E[0], E[1], E[2]];
      const K = SOCKET;
      T.sub(placed(ellipsoid([0, 0, 0], [K.rx, K.ry, K.rz]), [c[0] + s * K.dx, c[1] + K.dy, c[2] + K.dz], new THREE.Euler(0, s * 0.14, s * K.tilt)), K.k);
      T.add(sphere([c[0], c[1], c[2] + 0.0008], FACE.eyeR), h, 0.0008, H.sclera);
      T.add(placed(ellipsoid([0, 0, 0], [K.rx * 0.9, 0.0021, 0.0034]), [c[0] + s * K.dx, c[1] + K.lidY, c[2] + 0.0126], new THREE.Euler(0, s * 0.15, s * K.tilt)), h, 0.0032, S);
    }
  if (mouth) addMouth(T, F, mouth, jawPrims);
  else jawPrims(M4(), M4());
}

/** the hairline (r2): the z range over which it slides from the sideburn's line to the forehead's, and how soft its
 *  edge is (m) */
export const HAIRLINE = { blend: [-0.005, 0.04], edge: 0.004 };

/** the cranium alone (exact): the hair grows from it */
function skull(F: FaceSpec): SDF {
  const fem = F.female ? 1 : 0;
  const a = ellipsoid([0, 0.118, -0.012], [0.077 - 0.004 * fem, 0.097, 0.095]);
  const b = sphere([0, 0.106, -0.036], 0.074 - 0.003 * fem);
  const c = ellipsoid([0, 0.148, 0.038], [0.066 - 0.003 * fem, 0.048, 0.058]);
  return sdf((x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.02), c(x, y, z), 0.022), [
    [-0.09, 0.0, -0.12],
    [0.09, 0.23, 0.1],
  ]);
}

function hairSculpt(T: Tagged, F: FaceSpec) {
  const h = BI.head;
  const sk = skull(F);
  const TAU = Math.PI * 2;
  const style = F.hair;
  if (style !== 'none') {
    const earL = ellipsoid([0.08, 0.094, -0.012], [0.02, 0.036, 0.026]);
    const earR = ellipsoid([-0.08, 0.094, -0.012], [0.02, 0.036, 0.026]);
    const thick = style === 'slick' ? 0.0068 : style === 'short' ? 0.0045 : style === 'bun' ? 0.0088 : 0.0075;
    const cap = sdf((x, y, z) => {
      const d0 = sk(x, y, z);
      if (d0 > 0.03) return d0 - thick;
      // the hairline: high on the forehead (a widow's peak for the crooner), down at the temples to the
      // sideburns, round behind the ears to the nape
      const front = 0.168 - (style === 'slick' ? 0.006 * Math.exp(-((x / 0.014) ** 2)) : 0) - 0.07 * Math.max(0, (Math.abs(x) - 0.042) / 0.04) ** 1.4;
      // the sideburns come down in front of the ear, the hair behind it down to the nape (continuous in z: no crack)
      const sideY = 0.03 + 0.042 * Math.max(0, Math.min(1, (z + 0.03) / 0.04));
      // (r2) the hairline slides continuously from the forehead's line (front of the head) down to the sideburn's
      // (beside the ear) over HAIRLINE.blend in z, with a soft edge: r1 switched from one to the other at the plane
      // z = 0.02 with a 1.4 mm edge, a cliff in the hair that meshed as a jagged dark block in front of the ear
      const kz = Math.max(0, Math.min(1, (z - HAIRLINE.blend[0]) / (HAIRLINE.blend[1] - HAIRLINE.blend[0])));
      const lineY = sideY + (front - sideY) * kz * kz * (3 - 2 * kz);
      const aboveFront = Math.max(0, Math.min(1, (y - lineY) / HAIRLINE.edge + 0.5));
      // (blended in across |x| 0.045–0.062, so there is no seam where the sides begin)
      const sideK = Math.max(0, Math.min(1, (Math.abs(x) - 0.045) / 0.017));
      const side = 1 - sideK * (1 - Math.max(0, Math.min(1, (y - sideY) / 0.0065)));
      const nape = Math.max(0, Math.min(1, (y - 0.03) / 0.007));
      const mask = Math.min(aboveFront, side, nape);
      // the comb: grooves sweeping back from the part (slick: shallow, glossy waves; side: a firmer comb)
      const fromPart = x - F.part;
      const ph = (style === 'slick' ? (z + 0.25 * Math.abs(fromPart)) * (TAU / 0.026) : (z * 0.6 + 0.8 * Math.abs(fromPart)) * (TAU / 0.02)) + 1.2 * vnoise3(x * 60, y * 60, z * 60);
      // (sweep 8) a softer comb: at 0.6 mm every 12 mm the side-parted heads read as ribbed helmets under a top light
      const wave = (style === 'slick' ? 0.0007 : 0.00028) * Math.sin(ph);
      // a little volume over the crown; the hair tapers into the skin at its edges (no step)
      // the waves stay off the hair's edge, so the hairline meets the skin in one clean line
      const inner = Math.max(0, Math.min(1, (mask - 0.75) / 0.25));
      const vol = thick * (0.45 + 0.55 * mask) + wave * inner + 0.002 * Math.max(0, (y - 0.15) / 0.06) * mask;
      const hgt = mask * vol - (1 - mask) * 0.004;
      let d = d0 - hgt;
      d = smax(d, -earL(x, y, z) - 0.002, 0.004);
      d = smax(d, -earR(x, y, z) - 0.002, 0.004);
      return d;
    }, [
      [-0.1, 0.02, -0.14],
      [0.1, 0.24, 0.12],
    ]);
    T.add(cap, h, 0.003, 0);
    // the parting: a crisp groove from the hairline back over the crown
    if (style !== 'bun' && style !== 'short') T.sub(sdf((x, y, z) => Math.max(Math.abs(x - F.part) - 0.0011, -(y - 0.16), z - 0.07, -z - 0.06), [[F.part - 0.003, 0.15, -0.07], [F.part + 0.003, 0.25, 0.08]]), 0.0012);
    if (style === 'bun') {
      // swept up into a soft bun at the back of the crown
      T.add(ellipsoid([0, 0.165, -0.085], [0.042, 0.036, 0.034]), h, 0.012, 0);
      T.add(placed(torus([0, 0, 0], 0.028, 0.012), [0, 0.168, -0.094], new THREE.Euler(1.2, 0, 0)), h, 0.006, 0);
    }
  }
  // ---- the moustache over the upper lip
  if (F.moustache !== 'none') {
    const y = FACE.my + 0.0105;
    const z = mouthFront(F)(0, y) + 0.0035;
    for (const s of [1, -1]) {
      let pts: V3[];
      let rr: number[];
      if (F.moustache === 'handlebar') {
        pts = [[0, y + 0.001, z], [s * 0.012, y, z - 0.001], [s * 0.026, y - 0.002, z - 0.006], [s * 0.038, y - 0.001, z - 0.014], [s * 0.044, y + 0.008, z - 0.02], [s * 0.04, y + 0.013, z - 0.02]];
        rr = [0.0042, 0.0046, 0.0036, 0.0022, 0.0014, 0.001];
      } else if (F.moustache === 'walrus') {
        pts = [[0, y + 0.001, z + 0.001], [s * 0.014, y - 0.002, z], [s * 0.026, y - 0.008, z - 0.006], [s * 0.031, y - 0.014, z - 0.01]];
        rr = [0.0058, 0.0062, 0.0052, 0.0034];
      } else {
        pts = [[0, y + 0.001, z], [s * 0.011, y, z - 0.001], [s * 0.019, y - 0.001, z - 0.004]];
        rr = [0.0034, 0.0034, 0.0026];
      }
      T.add(chain(pts, rr, 0.003), h, 0.002, 1); // region 1: the moustache (its own darker, fuzzier finish)
    }
  }
}

/** a brow (brow space: centred, the arch along x, the outer end at +x) */
function browSculpt(T: Tagged, F: FaceSpec) {
  const pts: V3[] = [];
  const rr: number[] = [];
  const fem = F.female;
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const x = -0.02 + u * 0.04;
    const arch = fem ? 0.0048 : F.eyesClosed ? 0.0042 : 0.0024;
    pts.push([x, arch * Math.sin(Math.PI * Math.min(1, u * 1.15)) - 0.0018 * u, -0.007 * u * u]);
    rr.push((fem ? 0.0013 : F.eyesClosed ? 0.0027 : 0.0027) * (1 - 0.6 * u * u) + 0.0004);
  }
  T.add(chain(pts, rr, 0.0015), BI.head, 0.0015, 0);
}

/** the upper lid that blinks (eye space: the eye's centre at the origin, +Z forward), drawn covering y > 0 */
function lidSculpt(T: Tagged) {
  const Rr = FACE.lidR;
  const th = 0.0011;
  T.add(sdf((x, y, z) => {
    const r = Math.hypot(x, y, z);
    let d = Math.abs(r - Rr) - th / 2;
    d = smax(d, -y, 0.0006);
    d = smax(d, -z - 0.006, 0.002);
    return d;
  }, [
    [-Rr - 0.004, -0.004, -Rr],
    [Rr + 0.004, Rr + 0.004, Rr + 0.004],
  ]), BI.head, 0.0006, 0);
  // the lash line along its edge
  T.add(torus([0, 0, 0], Rr + 0.0003, 0.0012), BI.head, 0.0005, 1);
}

// ====================================================================== build a piece (pure; runs in a worker)
export interface GeoData {
  attrs: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
  ms: number;
}
export const PIECES = (spec: Spec): string[] => {
  const out = ['body', 'arms', 'head', ...MOUTH_SHAPES.map((m) => `mouth:${m}`), 'brow'];
  if (spec.face.hair !== 'none' || spec.face.moustache !== 'none') out.push('hair');
  if (!spec.face.eyesClosed) out.push('lid');
  return out;
};
/** this module's URL (changes when the sculpts are edited): the page-wide geometry cache keys on it */
export const SCULPT_KEY = import.meta.url;

function toData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const [name, a] of Object.entries(g.attributes)) attrs[name] = { array: a.array as Float32Array, itemSize: a.itemSize };
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms };
}

const HEAD_MIN: V3 = [-0.11, -0.045, -0.13];
/** below this (head space y) the head's neck stub is hidden inside the body's neck: not meshed */
const HEAD_CUT = -0.038;
const HEAD_MAX: V3 = [0.11, 0.25, 0.135];

export function buildPiece(role: Role, variant: number, piece: string, detail: Detail = 'crowd'): GeoData {
  const t0 = performance.now();
  const CELL = CELLS[detail];
  const spec = specFor(role, pieceVariant(role, variant, piece));
  const F = spec.face;
  const Bd = spec.body;
  if (piece === 'body') {
    const W = Bd.girth;
    const T = tagged([-0.3 * W - 0.05, -0.01, -0.22 * W], [0.3 * W + 0.05, 1.65, 0.24 * W + 0.06], 0.03);
    bodySculpt(T, Bd);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.body);
    bakeAO(g, T.eval, 0.003, 0.32, 0.25);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, 0.012);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'arms') {
    const x = shoulderX(Bd.girth) + 0.08;
    const T = tagged([-x, 0.82, -0.1], [x, 1.53, 0.08], 0.03);
    armsSculpt(T, Bd);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.arms);
    bakeAO(g, T.eval, 0.003, 0.32, 0.25);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, TAILOR.armSoft);
    armWeights(g, Bd.rolled);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'head' || piece.startsWith('mouth:')) {
    const mouthName = piece === 'head' ? null : (piece.slice(6) as MouthName);
    const T = tagged(HEAD_MIN, HEAD_MAX);
    headSculpt(T, F, mouthName ? MOUTHS[mouthName] : MOUTHS.m0n);
    const MB = MOUTH_BOX;
    const boxSDF = (x: number, y: number, z: number) => Math.max(Math.abs(x) - MB.x, y - MB.y, MB.z - z, MB.y0 - y);
    const bs = 8 * CELL.head;
    let f = T.eval;
    let g: THREE.BufferGeometry;
    if (mouthName) {
      const rest = tagged(HEAD_MIN, HEAD_MAX);
      headSculpt(rest, F, MOUTHS.m0n);
      const fr = rest.eval;
      const fk = T.eval;
      f = (x, y, z) => {
        const b = boxSDF(x, y, z);
        if (b >= 0) return fr(x, y, z);
        const u = Math.min(1, -b / MOUTH_FADE);
        const m = u * u * (3 - 2 * u);
        if (m >= 1) return fk(x, y, z);
        const a = fr(x, y, z);
        return a + (fk(x, y, z) - a) * m;
      };
      g = meshSparse(f, [-MB.x - bs, MB.y0 - bs, MB.z - bs], [MB.x + bs, MB.y + bs, HEAD_MAX[2]], CELL.head, {
        global: true,
        keepTri: (x, y, z) => boxSDF(x, y, z) < 0,
        skipBlock: (x, y, z) => boxSDF(x, y, z) > bs,
      });
    } else {
      // the scalp under the hair is never seen: don't mesh it
      let fh: ((x: number, y: number, z: number) => number) | null = null;
      if (F.hair !== 'none') {
        const hair = tagged(HEAD_MIN, HEAD_MAX, 0.015);
        hairSculpt(hair, F);
        fh = hair.eval;
      }
      g = meshSparse(f, HEAD_MIN, HEAD_MAX, CELL.head, {
        global: true,
        keepTri: (x, y, z) => y > HEAD_CUT && boxSDF(x, y, z) >= 0 && (!fh || fh(x, y, z) > -0.002),
        skipBlock: (x, y, z) => y < HEAD_CUT - bs || boxSDF(x, y, z) < -bs || (!!fh && fh(x, y, z) < -bs * 0.9),
      });
    }
    bakeAO(g, f, 0.0011, 0.3, 0.25);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'hair') {
    const head = tagged(HEAD_MIN, HEAD_MAX);
    headSculpt(head, F, null);
    const fh = head.eval;
    const T = tagged(HEAD_MIN, HEAD_MAX, 0.015, 0.012);
    hairSculpt(T, F);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.hair, { keepTri: (x, y, z) => fh(x, y, z) > -0.006 });
    const fa = T.eval;
    bakeAO(g, (x, y, z) => Math.min(fa(x, y, z), fh(x, y, z)), 0.0016, 0.28, 0.3);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'brow') {
    const T = tagged([-0.03, -0.012, -0.015], [0.03, 0.012, 0.008]);
    browSculpt(T, F);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.brow);
    bakeAO(g, T.eval, 0.0005, 0.2, 0.5);
    bakeRegions(g, T, 0.002);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'lid') {
    const r = FACE.lidR + 0.01;
    const T = tagged([-r, -r, -r], [r, r, r]);
    lidSculpt(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.lid);
    bakeAO(g, T.eval, 0.0004, 0.2, 0.4);
    bakeRegions(g, T, 0.002);
    return toData(g, performance.now() - t0);
  }
  throw new Error(`al-people: unknown piece ${piece}`);
}
