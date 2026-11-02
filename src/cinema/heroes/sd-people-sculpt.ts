import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, xform, smin, smax, vnoise3, type SDF, type V3 } from './pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeRegions, bakeSkin } from './qz-puppets-mesh.ts';

/**
 * THE PEOPLE'S SCULPTS, No. 18's fork (builder D; heroes/sd-people.ts uses it). A copy of No. 16's
 * al-people-sculpt.ts (No. 16 keeps its own, unchanged) with a present-day wardrobe added at the end of the file:
 * SD BODIES (sdBodySculpt / sdArmsSculpt / sdBuildPiece). The forms the director asked for (round 3): tapered
 * upper and lower arms with a deltoid under the sleeve, an elbow and soft folds at its crook, a forearm that
 * narrows and then a rib cuff at the wrist; a sloping shoulder line; jackets with volume, a hem band below the hip
 * and a collar (a quilted puffer, a parka, a knit jumper, a hoodie with its hood down in folds, a work jacket, a
 * uniform with shirt collar and tie, chef's whites, a long coat, scrubs); trousers that break over the shoe;
 * trainers and boots; a knit scarf with stripes of random widths and a fringe. Faces are not part of this fork's
 * work (people are seen from behind, in profile or small); the heads are No. 16's, unchanged below.
 *
 * Everything from here to "SD BODIES" is No. 16's file as it was (its header follows).
 *
 * --- No. 16's header ---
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
 * Regions: body/arms 0 skin · 1 jacket · 2 trim (satin lapels, piping) · 3 shirt · 4 tie · 5 trousers ·
 * 6 shoes · 7 extra (waistcoat, cummerbund, fur, buttons). Head/mouths: 0 skin · 1 lips · 2 inner mouth ·
 * 3 teeth · 4 lash · 5 sclera · 6 iris · 7 (unused). al-people-parts.ts gives each region its material.
 */

// ====================================================================== the cast: body and face specs per role
export type Role = 'crooner' | 'barber' | 'midgley' | 'photographer' | 'millionaire' | 'friend' | 'lady' | 'sailor' | 'groom' | 'bride' | 'technician' | 'official';
export type MouthName = 'closed' | 'A' | 'E' | 'O' | 'F' | 'smile';
export const MOUTH_SHAPES: MouthName[] = ['closed', 'A', 'E', 'O', 'F', 'smile'];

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

/** every role's tailoring and face (variants vary the barbers, photographers, sailors) */
export function specFor(role: Role, variant = 0): Spec {
  const v = variant;
  switch (role) {
    case 'crooner':
      return {
        body: { ...B0, jacket: 'dinner', hem: 0.855, lapel: 'peak', vBottom: 1.075, tie: 'bow', stripe: true, cummerbund: true },
        face: { ...F0, eyesClosed: true, smile: 1, jaw: 0.9, chin: 1.04, nose: 1.02, brow: 0.95, cheek: 0.86, age: 0.12, hair: 'slick', part: 0, mouthW: 0.0235, creases: 1 },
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
      return { body: { ...B0, girth: 1.12, belly: 0.6, jacket: 'suit', hem: 0.85, vBottom: 1.12 }, face: { ...F0, smile: 0.1, jaw: 1.12, age: 0.7, hair: 'side', brow: 1.2 } };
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
  hero: { body: 0.0046, arms: 0.0038, head: 0.00125, hair: 0.0012, brow: 0.0006, lid: 0.0006 },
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
/**
 * A shoe's sole (sweep 7): a slab y ∈ [0, 2·hy] whose plan is a rounded rectangle (heel z0 → toe z1, half-width hx,
 * plan corners rounded rc: a round heel and toe), its edges rounded re. The plan follows the upper, a few mm proud.
 * (It was a box running 4-5 cm past the heel: a flat white shelf behind every trainer that faced straight up into the
 * walk's rim light and glowed as a strip along the back of the foot.)
 */
function sole(x0: number, hy: number, z0: number, z1: number, hx: number, rc: number, re: number): SDF {
  const cz = (z0 + z1) / 2;
  const hz = (z1 - z0) / 2;
  return sdf((x, y, z) => {
    const qx = Math.abs(x - x0) - hx + rc;
    const qz = Math.abs(z - cz) - hz + rc;
    const d2 = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rc;
    const wx = d2 + re;
    const wy = Math.abs(y - hy) - hy + re;
    return Math.min(Math.max(wx, wy), 0) + Math.hypot(Math.max(wx, 0), Math.max(wy, 0)) - re;
  }, [
    [x0 - hx, 0, z0],
    [x0 + hx, 2 * hy, z1],
  ]);
}
/** the soles' plans (m, figure space): heel z0 → toe z1, half-width hx, plan corner rc (the uppers' heels reach
 *  z −0.072 (trainer) and −0.06 (boot, shoe) at their widest; the toes 0.175 and 0.17) */
const SOLE = {
  trainer: { hy: 0.012, z0: -0.074, z1: 0.182, hx: 0.053, rc: 0.042, re: 0.008 },
  boot: { hy: 0.01, z0: -0.066, z1: 0.178, hx: 0.053, rc: 0.04, re: 0.006 },
};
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

/** the torso's main masses (also the field the lapels lie on) */
function torsoField(b: BodySpec) {
  const W = b.girth;
  const chest = ellipsoid([0, 1.338, -0.004], [0.182 * W, 0.158, 0.118 * W]);
  const belly = ellipsoid([0, 1.13, 0.004 + 0.03 * b.belly], [0.152 * W * (1 + 0.1 * b.belly), 0.15, (0.1 + 0.036 * b.belly) * W]);
  return { chest, belly, f: (x: number, y: number, z: number) => smin(chest(x, y, z), belly(x, y, z), 0.07) };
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
  T.add(chest, BI.chest, 0.05, JK);
  T.add(belly, BI.spine, 0.07, JK);
  for (const s of [1, -1]) {
    T.add(cone([0, 1.44, -0.02], [s * 0.16 * W, 1.425, -0.022], 0.05, 0.052), BI.chest, 0.04, JK); // the shoulder line
    if (b.jacket !== 'jersey' && b.jacket !== 'waistcoat' && !b.skirt) T.add(placed(ellipsoid([0, 0, 0], [0.04 * W, 0.022, 0.052 * W]), [s * (shoulderX(W) - 0.012), J.shoulder[1] - 0.006, J.shoulder[2]], new THREE.Euler(0, 0, s * 0.26)), BI.chest, 0.022, JK); // the padded shoulder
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
    T.sub(sdf((x, y, z) => Math.max(vp(x, y), hf(x, y) - 0.009 - z), [
      [-vHalf - 0.02, vb - 0.02, 0.0],
      [vHalf + 0.02, vTop + 0.03, 0.22],
    ]), 0.002);
    // the shirt front (or the gown's lace yoke), with the pleats or studs drawn by the material
    const front = b.jacket === 'dress' || b.jacket === 'gown' ? R.extra : R.shirt;
    T.add(sdf((x, y, z) => Math.max(vp(x, y) - 0.004, Math.abs(z - (hf(x, y) - 0.0085)) - 0.006), [
      [-vHalf - 0.02, vb - 0.02, 0.0],
      [vHalf + 0.02, vTop + 0.03, 0.22],
    ]), BI.chest, 0.003, front);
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
      T.add(onSurface(s > 0 ? L : L.slice().reverse(), hf, 0.0045, -0.0006), BI.chest, 0.0016, b.jacket === 'dinner' ? R.trim : R.jacket);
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
    // a stand collar round the neck, higher at the back
    T.add(placed(torus([0, 0, 0], 0.057, 0.0105), [0, vTop + 0.004, -0.014], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, R.shirt);
    T.add(placed(cone([0, 0, 0], [0, 0.042, 0], 0.0585, 0.0562), [0, vTop - 0.012, -0.016], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, R.shirt);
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
    T.add(box([0, top, hf(0, top) - 0.001], [0.009, 0.011, 0.007], 0.004), BI.neck, 0.002, R.tie); // the knot
    T.add(sdf((x, y, z) => {
      const u = Math.max(0, Math.min(1, (top - y) / len));
      const hw = 0.012 + 0.016 * u;
      const tip = poly2([[-hw, top], [hw, top], [hw, top - len + 0.02], [0, top - len], [-hw, top - len + 0.02]])(x, y);
      return Math.max(tip + 0.0008, Math.abs(z - hf(x, y) + 0.0045) - 0.0022);
    }, [
      [-0.04, top - len - 0.01, 0.0],
      [0.04, top + 0.01, 0.22],
    ]), BI.chest, 0.002, R.tie);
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

/** the sleeves and cuffs (their own piece, hanging straight down from the shoulders) */
function armsSculpt(T: Tagged, b: BodySpec) {
  const W = b.girth;
  const JK = b.jacket === 'waistcoat' ? R.shirt : R.jacket;
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * shoulderX(W);
    const y0 = J.shoulder[1];
    const z = J.shoulder[2];
    const ye = y0 - J.upper;
    const yw = ye - J.fore;
    // the shoulder pad over the top of the arm
    T.add(sphere([x, y0 - 0.014, z], 0.046 * W), up, 0.024, JK);
    T.add(cone([x, y0 - 0.02, z], [x, ye, z - 0.002], 0.054 * W, 0.048 * W), up, 0.014, JK);
    T.add(sphere([x, ye, z - 0.004], 0.05 * W), fo, 0.014, JK);
    if (b.rolled) {
      // rolled shirt sleeves: a fat rolled cuff below the elbow, then the bare forearm
      T.add(cone([x, ye, z - 0.002], [x, ye - 0.06, z], 0.05, 0.048), fo, 0.01, R.shirt);
      T.add(placed(torus([0, 0, 0], 0.044, 0.012), [x, ye - 0.065, z], new THREE.Euler()), fo, 0.006, R.shirt);
      T.add(cone([x, ye - 0.06, z], [x, yw + 0.01, z + 0.003], 0.04, 0.03), fo, 0.012, R.skin);
    } else {
      const hem = yw + 0.035;
      T.add(cut(cone([x, ye, z - 0.002], [x, hem - 0.01, z + 0.002], 0.05 * W, 0.044 * W), [x, hem, 0], [0, -1, 0], 0.002), fo, 0.012, JK);
      T.sub(placed(torus([0, 0, 0], 0.043 * W, 0.0018), [x, hem + 0.016, z + 0.002], new THREE.Euler()), 0.002); // the sleeve's hem line
      // the shirt cuff (or a glove's gauntlet), a cufflink
      T.add(cone([x, hem + 0.004, z + 0.002], [x, yw + 0.006, z + 0.003], 0.036, 0.034), fo, 0.002, R.shirt);
      T.add(sphere([x + s * 0.026, hem - 0.012, z + 0.03], 0.0045), fo, 0.001, R.extra);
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
/** the replacement mouths (the face's rest smile is added to each) */
export const MOUTHS: Record<MouthName, MouthP> = {
  closed: MP({}),
  A: MP({ jaw: 0.05, open: 0.78, w: 0.92, teethU: 0.85, teethL: 0.3 }),
  E: MP({ jaw: 0.032, open: 0.46, w: 1.05, smile: 0.25, teethU: 1, teethL: 0.8 }),
  O: MP({ jaw: 0.042, open: 0.6, w: 0.7, pucker: 0.8, teethU: 0.3, teethL: 0.2 }),
  F: MP({ jaw: 0.015, open: 0.25, w: 1.0, tuck: 1, teethU: 1 }),
  smile: MP({ jaw: 0.02, open: 0.3, w: 1.1, smile: 1, teethU: 1, teethL: 0.4 }),
};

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
  const ru = F.female ? 0.0026 : 0.0017;
  const rl = F.female ? 0.0034 : 0.0023;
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
    const bow = 0.0009 * Math.exp(-(((Math.abs(u) - 0.3) / 0.16) ** 2)) - 0.0004 * Math.exp(-((u / 0.1) ** 2));
    // a smile lifts the corners (and stretches the upper lip thin)
    const yu = my + 0.0024 + m.open * 0.0028 * Math.pow(1 - u * u, 1.3) + smile * 0.0042 * u * u + bow;
    const rU = ru * (0.25 + 0.75 * taper) * (1 - 0.1 * smile) + 0.0004;
    // each lip is seated on the face where it is (the upper lip rises when the mouth opens)
    const pk = m.pucker * 0.0028 * (1 - u * u);
    up.push([x, yu, front(x, yu) + 0.0008 + pk - rU * 0.62]);
    rus.push(rU);
    const yl = my - 0.0026 - m.open * 0.006 * Math.pow(1 - u * u, 1.0) + smile * 0.004 * u * u + m.tuck * 0.0028;
    const rL = rl * (0.25 + 0.75 * taper) + 0.0004;
    v.set(x, yl, front(x, yl) + 0.0008 + pk - rL * 0.68 - m.tuck * 0.004).applyMatrix4(jawM);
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
    const opening = ellipsoid([0, cyo, mz - 0.007], [hw * 0.72, ry, 0.02]);
    T.sub(opening, 0.0018);
    T.add(ellipsoid([0, cy - 0.001, mz - 0.019], [hw * 0.8, Math.max(ry * 1.35, 0.005), 0.008]), h, 0.005, H.inner, 1);
    const teeth: SDF[] = [];
    if (m.teethU > 0) teeth.push(T.add(ellipsoid([0, yu0 - 0.0028, mz - 0.0085], [hw * 0.58, 0.0013 + 0.0008 * m.teethU, 0.0044]), h, 0.0016, H.teeth, 1));
    if (m.teethL > 0.5) teeth.push(T.add(ellipsoid([0, yl0 + 0.0026, mz - 0.0105], [hw * 0.5, 0.0011, 0.004]), h, 0.0014, H.teeth, 1));
    const inMouth = (x: number, y: number) => Math.hypot(x / (hw * 0.95), (y - cy) / Math.max(0.002, (yu0 - yl0) * 0.62)) - 1;
    innerPaint = (x, y, z) => Math.max(opening(x, y, z) - 0.0035, z - (mz - 0.0016), inMouth(x, y) * 0.01);
    if (teeth.length) teethPaint = (x, y, z) => Math.max(Math.min(...teeth.map((f) => f(x, y, z))) - 0.0009, inMouth(x, y) * 0.01);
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
  T.add(lipU, h, 0.0058, H.lips);
  T.add(lipL, h, 0.0058, H.lips);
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
  T.add(box([0, 0.123, 0.083 - 0.002 * fem], [0.058, 0.0068, 0.011 * F.brow + 0.003], 0.0068), h, 0.02, S);
  // ---- the face: one full oval, cheeks filled under the cheekbones (no hollows), the static back of the jaw
  T.add(ellipsoid([0, 0.084, 0.032], [0.068 * F.jaw, 0.078, 0.068]), h, 0.018, S);
  for (const s of [1, -1]) {
    T.add(ellipsoid([s * 0.04 * F.jaw, 0.06, 0.054], [0.028 * F.cheek, 0.029, 0.027]), h, 0.022, S); // the cheek, full and smooth
    T.add(sphere([s * 0.044, 0.087 + 0.004 * F.smile, 0.062 + 0.002 * F.smile], 0.0195 * F.cheek), h, 0.02, S); // the cheekbone's apple (a smile lifts it): a crisp plane
    T.add(cone([s * 0.058 * F.jaw, 0.076, -0.015], [s * 0.043 * F.jaw, 0.026, 0.034], 0.017, 0.016 - 0.003 * fem), h, 0.022, S); // the back of the jaw: a defined angle
    if (F.age > 0.4) T.add(sphere([s * 0.047 * F.jaw, 0.032, 0.05], 0.017 * F.age), h, 0.03, S); // jowls
  }
  T.add(ellipsoid([0, 0.052, 0.066], [0.025, 0.02, 0.019]), h, 0.014, S); // the muzzle under the nose (behind the lip line)
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    for (const s of [1, -1]) T.add(xform(cone([s * 0.039 * F.jaw, 0.022, 0.048], [s * 0.014, 0.009, 0.066], 0.0165 - 0.002 * fem, 0.0152), jaw), h, 0.02, S); // the front of the jaw
    T.add(xform(ellipsoid([0, 0.007, 0.076], [0.021 * F.chin, 0.0172 * F.chin, 0.017]), jaw), h, 0.018, S); // the chin
    T.add(xform(ellipsoid([0, 0.004, 0.05], [0.038 * F.jaw, 0.0155, 0.027]), jaw), h, 0.026, S); // under the chin
    T.add(xform(ellipsoid([0, -0.002, 0.026], [0.04 * F.jaw, 0.016, 0.022]), half), h, 0.03, S); // toward the throat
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
        return d - (0.0006 + 0.0013 * w);
      };
      lashSD.push((x, y, z) => (z < c[2] + 0.006 ? 1 : arcD(x, y)));
      // the soft fold where the lid meets the brow
      const fold: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        fold.push([c[0] + s * (-0.012 + 0.025 * u), c[1] + 0.0108 + 0.0016 * Math.sin(Math.PI * u), c[2] + 0.0118 - 0.004 * (2 * u - 1) * (2 * u - 1)]);
      }
      T.sub(chain(fold, fold.map((_, i) => 0.0011 + 0.0009 * Math.sin((Math.PI * i) / 8)), 0.0015), 0.0034);
    } else {
      // the eyeball (its iris painted), the lower lid's rim
      const eye = sphere([c[0], c[1], c[2] + 0.0008], FACE.eyeR);
      T.add(eye, h, 0.0008, H.sclera);
      const ic: V3 = [c[0] + s * 0.0012, c[1] + 0.0004, c[2] + 0.0008 + FACE.eyeR];
      irisSD.push((x, y, z) => Math.hypot(x - ic[0], y - ic[1], z - ic[2]) - 0.0058);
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
  if (irisSD.length) T.paint(H.iris, (x, y, z) => Math.min(...irisSD.map((f) => f(x, y, z))), H.sclera);
  // ---- the nose: a straight, fine bridge, a soft round tip, the wings and nostrils
  const n = F.nose;
  const tip = F.noseTip ?? 1;
  const hook = F.noseHook ?? 0;
  T.add(cone([0, 0.113, 0.0935], [0, 0.074 - 0.004 * hook, 0.1095 + 0.004 * (n - 1)], 0.0058 * n, 0.0084 * n), h, 0.011, S);
  if (hook > 0) T.add(ellipsoid([0, 0.094, 0.1045 + 0.003 * (n - 1)], [0.0058, 0.009, 0.0045 * hook]), h, 0.008, S); // the bump on the bridge
  T.add(sphere([0, 0.0695 - 0.004 * hook, 0.1085 + 0.005 * (n - 1) - 0.001 * hook], 0.0108 * n * tip), h, 0.009, S);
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
  if (mouth) addMouth(T, F, mouth, jawPrims);
  else jawPrims(M4(), M4());
}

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
      const aboveFront = z < 0.02 ? 1 : Math.max(0, Math.min(1, (y - front) / 0.0014 + 0.5));
      // the sideburns come down in front of the ear, the hair behind it down to the nape (continuous in z: no crack)
      const sideY = 0.03 + 0.042 * Math.max(0, Math.min(1, (z + 0.03) / 0.04));
      // (blended in across |x| 0.045–0.062, so there is no seam where the sides begin)
      const sideK = Math.max(0, Math.min(1, (Math.abs(x) - 0.045) / 0.017));
      const side = 1 - sideK * (1 - Math.max(0, Math.min(1, (y - sideY) / 0.0065)));
      const nape = Math.max(0, Math.min(1, (y - 0.03) / 0.007));
      const mask = Math.min(aboveFront, side, nape);
      // the comb: grooves sweeping back from the part (slick: shallow, glossy waves; side: a firmer comb)
      const fromPart = x - F.part;
      const ph = (style === 'slick' ? (z + 0.25 * Math.abs(fromPart)) * (TAU / 0.026) : (z * 0.6 + 0.8 * Math.abs(fromPart)) * (TAU / 0.012)) + 1.2 * vnoise3(x * 60, y * 60, z * 60);
      const wave = (style === 'slick' ? 0.0009 : 0.0006) * Math.sin(ph);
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
    rr.push((fem ? 0.0015 : F.eyesClosed ? 0.0027 : 0.0036) * (1 - 0.6 * u * u) + 0.0004);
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
  T.add(torus([0, 0, 0], Rr + 0.0003, 0.0009), BI.head, 0.0005, 1);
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
    bakeSkin(g, T, BONES.length, 0.008);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'head' || piece.startsWith('mouth:')) {
    const mouthName = piece === 'head' ? null : (piece.slice(6) as MouthName);
    const T = tagged(HEAD_MIN, HEAD_MAX);
    headSculpt(T, F, mouthName ? MOUTHS[mouthName] : MOUTHS.closed);
    const MB = MOUTH_BOX;
    const boxSDF = (x: number, y: number, z: number) => Math.max(Math.abs(x) - MB.x, y - MB.y, MB.z - z, MB.y0 - y);
    const bs = 8 * CELL.head;
    let f = T.eval;
    let g: THREE.BufferGeometry;
    if (mouthName) {
      const rest = tagged(HEAD_MIN, HEAD_MAX);
      headSculpt(rest, F, MOUTHS.closed);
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


// ====================================================================== SD BODIES (No. 18's present-day wardrobe)
/**
 * A present-day body (figure space, the same rig as above: its girth MUST equal the rig's, i.e. the No. 16 role's
 * spec the person is built on, so the shoulders and hips sit on their bones).
 * Regions (heroes/sd-people.ts colours them): 0 skin · 1 the top garment · 2 trim (rib hem, cuffs, collar, zip,
 * the hood's rim) · 3 the layer under it at the neck (a tee, a shirt) · 4 scarf stripe A / the tie · 5 trousers ·
 * 6 shoes · 7 scarf stripe B / a hi-vis band.
 */
export type SdTop = 'puffer' | 'parka' | 'jumper' | 'hoodie' | 'jacket' | 'uniform' | 'scrubs' | 'whites' | 'coat';
export interface SdBodySpec {
  girth: number;
  belly: number;
  top: SdTop;
  /** the top's hem (figure y) */
  hem: number;
  collar: 'stand' | 'crew' | 'hoodDown' | 'shirt' | 'vneck' | 'none';
  zip: boolean;
  /** a knit scarf: 0 none, else the seed of its stripes */
  scarf: number;
  /** hi-vis bands round the chest and the sleeves */
  hivis: boolean;
  tie: boolean;
  legs: 'jeans' | 'trousers' | 'scrubs';
  shoes: 'trainer' | 'boot' | 'shoe';
}
/** how much each top stands off the body (m): its loft */
export const SD_LOFT: Record<SdTop, number> = { puffer: 0.036, parka: 0.026, jumper: 0.012, hoodie: 0.018, jacket: 0.02, uniform: 0.012, scrubs: 0.006, whites: 0.012, coat: 0.022 };
const SR = { skin: 0, top: 1, trim: 2, under: 3, scarfA: 4, legs: 5, shoes: 6, scarfB: 7 };

/** a stable key for a spec (the page cache and the baked files are named by it) */
export function sdBodyKey(b: SdBodySpec) {
  const s = JSON.stringify([b.girth, b.belly, b.top, b.hem, b.collar, b.zip, b.scarf, b.hivis, b.tie, b.legs, b.shoes]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** the top's horizontal radius (x) at height y over the body (a smooth profile: hips, waist, chest, shoulders) */
function topR(b: SdBodySpec, y: number) {
  const W = b.girth;
  const L = SD_LOFT[b.top];
  const K: [number, number][] = [
    [0.55, 0.19 * W],
    [0.8, 0.168 * W],
    [0.95, 0.16 * W],
    [1.08, 0.152 * W * (1 + 0.1 * b.belly)],
    [1.24, 0.172 * W],
    [1.36, 0.184 * W],
    // over the top the cloth rounds in to the collar: sloping shoulders (the trapezius), never a flat shelf
    [1.42, 0.165 * W],
    [1.47, 0.1 * W],
    [1.5, 0.068],
  ];
  if (y <= K[0][0]) return K[0][1] + L;
  for (let i = 0; i < K.length - 1; i++) {
    const [ya, ra] = K[i];
    const [yb, rb] = K[i + 1];
    if (y <= yb) {
      const u = (y - ya) / (yb - ya);
      return ra + (rb - ra) * u * u * (3 - 2 * u) + L;
    }
  }
  return K[K.length - 1][1] + L;
}
/** front-to-back over side-to-side for the top (a torso is flatter than it is wide) */
const TOP_ZS = 0.66;
/** over the hips and the seat a top is rounder (it hangs over the buttocks) */
const TOP_ZS_HIPS = 0.76;
/** the torso's centre line (z) at y: the chest sits back a touch, the belly forward */
const topCZ = (b: SdBodySpec, y: number) => {
  const u = Math.max(0, Math.min(1, (1.3 - y) / 0.25));
  return -0.006 + (0.01 + 0.03 * b.belly) * u * u * (3 - 2 * u);
};

/**
 * the top between y0 and y1: an elliptic solid of revolution whose radius (topR) and centre line (topCZ) are
 * functions of y, the same functions for every piece, so pieces that overlap (on different bones) share one surface
 * and join without a seam; `bulge` swells it between y0 and y1 (a puffer's baffle)
 */
function topLathe(b: SdBodySpec, y0: number, y1: number, bulge = 0, zs = TOP_ZS): SDF {
  const rAt = (y: number) => {
    const yy = Math.max(y0, Math.min(y1, y));
    return topR(b, yy) + bulge * Math.sin((Math.PI * (yy - y0)) / (y1 - y0));
  };
  const rmax = Math.max(topR(b, y0), topR(b, (y0 + y1) / 2), topR(b, y1)) + bulge + 0.02;
  return sdf((x, y, z) => {
    const yy = Math.max(y0, Math.min(y1, y));
    const cz = topCZ(b, yy);
    const rho = Math.hypot(x, (z - cz) / zs);
    const r = rAt(yy);
    const slope = (rAt(Math.min(y1, yy + 0.003)) - rAt(Math.max(y0, yy - 0.003))) / 0.006;
    const dr = ((rho - r) / Math.sqrt(1 + slope * slope)) * Math.min(1, zs + 0.15);
    const dy = Math.max(y0 - y, y - y1);
    return dy > 0 ? Math.hypot(Math.max(dr, 0), dy) : dr;
  }, [
    [-rmax, y0, -rmax * zs - 0.05],
    [rmax, y1, rmax * zs + 0.08],
  ]);
}

/** a stripe pattern of random widths along s (m): true = stripe B */
function stripes(seed: number) {
  const edges: number[] = [];
  let s = 0;
  let k = 0;
  const rnd = (i: number) => {
    const x = Math.sin((seed + i * 7.31) * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  while (s < 2.5) {
    // broad grounds (A) and narrow accents (B), irregular: a hand-knit scarf, never a ladder
    s += k % 2 ? 0.008 + rnd(k) * 0.03 : 0.05 + rnd(k) * 0.16;
    edges.push(s);
    k++;
  }
  return (t: number) => {
    let i = 0;
    while (i < edges.length && edges[i] < t) i++;
    return i % 2 === 1;
  };
}

function sdBodySculpt(T: Tagged, b: SdBodySpec) {
  const W = b.girth;
  const L = SD_LOFT[b.top];
  const TOP = SR.top;
  // ---- the neck (its top turns with the head)
  T.add(cone([0, 1.42, -0.018], [0, 1.52, -0.014], 0.058, 0.054), BI.neck, 0.014, SR.skin);
  T.add(cone([0, 1.52, -0.014], [0, 1.585, -0.012], 0.054, 0.051), BI.head, 0.012, SR.skin);
  // ---- the top: the waist up on the spine and chest bones, the skirt over the hips on the hips bone
  const hem = b.hem;
  if (b.top === 'puffer') {
    // baffles: bulging bands between stitched seams, the hem to the shoulders
    const seams = [hem, 0.9, 1.0, 1.1, 1.2, 1.3, 1.39, 1.5];
    for (let i = 0; i < seams.length - 1; i++) {
      const y0 = seams[i];
      const y1 = seams[i + 1];
      const bone = y1 <= 1.0 ? BI.hips : y1 <= 1.2 ? BI.spine : BI.chest;
      T.add(topLathe(b, y0, y1, 0.009, y1 <= 1.0 ? TOP_ZS_HIPS : TOP_ZS), bone, 0.004, TOP);
    }
  } else {
    // the top in three overlapping lathes on the hips, spine and chest bones: the SAME surface where they overlap,
    // joined with a hard union (a smooth union of coincident surfaces bulges into a ring); the skin weights blend
    T.add(topLathe(b, Math.max(hem, 0.96), 1.2), BI.spine, 0.01, TOP);
    T.add(topLathe(b, 1.18, 1.5), BI.chest, 0.01, TOP);
    T.add(topLathe(b, hem, 1.0, 0, TOP_ZS_HIPS), BI.hips, 0.01, TOP);
  }
  // the shoulder line: sloping from the neck out to the shoulder point (a trapezius under the cloth)
  for (const s of [1, -1]) T.add(cone([s * 0.05, 1.47, -0.024], [s * (shoulderX(W) - 0.03), 1.415, -0.018], 0.042 + L * 0.6, 0.044 + L * 0.6), BI.chest, 0.06, TOP);
  // the hem band (rib or a turned hem) and, open coats aside, a hint of the side seams
  const rh = topR(b, hem);
  const band = b.top === 'jumper' || b.top === 'hoodie' || b.top === 'puffer' ? 0.045 : 0.022;
  T.add(lathe([[rh + 0.004, hem - 0.004], [rh + 0.005, hem + band * 0.5], [rh + 0.002, hem + band]], TOP_ZS_HIPS, topCZ(b, hem)), BI.hips, 0.006, b.top === 'jumper' || b.top === 'hoodie' ? SR.trim : TOP);
  // ---- the front: the zip, pockets, buttons (on the front surface)
  const front = (x: number, y: number) => topCZ(b, y) + topR(b, y) * TOP_ZS * Math.sqrt(Math.max(0, 1 - (x / topR(b, y)) ** 2));
  if (b.zip) T.add(chain([[0, hem + 0.01, front(0, hem + 0.01) + 0.002], [0, 1.15, front(0, 1.15) + 0.002], [0, 1.44, front(0, 1.44) + 0.001]], [0.005, 0.005, 0.005], 0.003), BI.spine, 0.004, SR.trim);
  if (b.top === 'hoodie') {
    // the kangaroo pocket
    T.add(onSurface([[-0.12, 0.92], [0.12, 0.92], [0.09, 1.06], [-0.09, 1.06]], front, 0.006, 0), BI.spine, 0.004, TOP);
  }
  if (b.top === 'parka' || b.top === 'jacket') {
    for (const s of [1, -1]) T.add(onSurface(([[0.06, 0.97], [0.15, 0.97], [0.15, 0.93], [0.06, 0.93]] as [number, number][]).map(([x, y]) => [s * x, y]) as [number, number][], front, 0.005, 0), BI.hips, 0.003, TOP);
  }
  if (b.top === 'whites') {
    // chef's whites: double-breasted, two rows of knotted buttons
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) T.add(sphere([s * 0.06, 1.34 - i * 0.075, front(s * 0.06, 1.34 - i * 0.075) + 0.003], 0.007), BI.chest, 0.002, SR.trim);
  }
  if (b.top === 'uniform') {
    // a uniform jacket's breast pockets with flaps and its buttons
    for (const s of [1, -1]) T.add(onSurface(([[0.05, 1.31], [0.13, 1.31], [0.13, 1.27], [0.05, 1.27]] as [number, number][]).map(([x, y]) => [s * x, y]) as [number, number][], front, 0.005, 0), BI.chest, 0.003, TOP);
    for (let i = 0; i < 4; i++) T.add(sphere([0, 1.36 - i * 0.1, front(0, 1.36 - i * 0.1) + 0.003], 0.0065), BI.spine, 0.002, SR.trim);
  }
  if (b.hivis) {
    for (const y of [1.22, 1.06]) T.add(lathe([[topR(b, y) + 0.004, y - 0.022], [topR(b, y) + 0.006, y], [topR(b, y) + 0.004, y + 0.022]], TOP_ZS, topCZ(b, y)), y > 1.15 ? BI.chest : BI.spine, 0.004, SR.scarfB);
  }
  // ---- the collar
  const neckY = 1.46;
  if (b.collar === 'stand') {
    // a high zip collar standing round the neck
    T.add(cone([0, neckY - 0.03, -0.02], [0, neckY + 0.07, -0.016], 0.084 + L * 0.3, 0.074 + L * 0.2), BI.neck, 0.012, b.top === 'puffer' ? TOP : SR.trim);
  } else if (b.collar === 'crew') {
    T.add(placed(torus([0, 0, 0], 0.066, 0.013), [0, neckY - 0.004, -0.014], new THREE.Euler(0.25, 0, 0)), BI.neck, 0.008, SR.trim);
  } else if (b.collar === 'shirt' || b.collar === 'vneck') {
    T.add(placed(torus([0, 0, 0], 0.06, 0.011), [0, neckY + 0.004, -0.014], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, SR.under);
    T.add(placed(cone([0, 0, 0], [0, 0.042, 0], 0.0605, 0.058), [0, neckY - 0.012, -0.016], new THREE.Euler(0.28, 0, 0)), BI.neck, 0.004, SR.under);
  } else if (b.collar === 'hoodDown') {
    // the hood down: a soft folded shell lying on the upper back, its rim rolled, the drawstrings at the front
    const hz = -(0.118 * W + L) - 0.02;
    T.add(placed(ellipsoid([0, 0, 0], [0.13, 0.11, 0.05]), [0, 1.4, hz], new THREE.Euler(0.35, 0, 0)), BI.chest, 0.02, TOP);
    T.add(placed(torus([0, 0, 0], 0.1, 0.02), [0, 1.44, hz + 0.01], new THREE.Euler(1.25, 0, 0)), BI.chest, 0.012, SR.trim);
    // a fold across it where it slumps
    T.sub(placed(torus([0, 0, 0], 0.11, 0.006), [0, 1.36, hz - 0.03], new THREE.Euler(1.45, 0, 0)), 0.006);
    T.add(placed(torus([0, 0, 0], 0.07, 0.016), [0, neckY + 0.0, -0.01], new THREE.Euler(0.3, 0, 0)), BI.neck, 0.008, SR.trim);
    for (const s of [1, -1]) T.add(chain([[s * 0.035, neckY - 0.01, front(s * 0.035, neckY - 0.02) + 0.01], [s * 0.04, 1.32, front(s * 0.04, 1.32) + 0.008], [s * 0.042, 1.24, front(s * 0.042, 1.24) + 0.006]], [0.003, 0.003, 0.004], 0.002), BI.chest, 0.002, SR.trim);
  }
  if (b.collar === 'vneck') T.sub(sdf((x, y, z) => Math.max(poly2([[0, 1.36], [0.06, neckY + 0.02], [-0.06, neckY + 0.02]])(x, y), 0.03 - z), [[-0.08, 1.34, 0.02], [0.08, 1.5, 0.2]]), 0.004);
  // ---- the tie (a uniform)
  if (b.tie) {
    const top = neckY - 0.012;
    T.add(box([0, top, front(0, top) + 0.004], [0.009, 0.011, 0.007], 0.004), BI.neck, 0.002, SR.scarfA);
    T.add(sdf((x, y, z) => {
      const u = Math.max(0, Math.min(1, (top - y) / 0.36));
      const hw = 0.012 + 0.016 * u;
      const tip = poly2([[-hw, top], [hw, top], [hw, top - 0.34], [0, top - 0.36], [-hw, top - 0.34]])(x, y);
      return Math.max(tip + 0.0008, Math.abs(z - front(x, y) - 0.003) - 0.0022);
    }, [[-0.04, top - 0.37, 0.0], [0.04, top + 0.01, 0.25]]), BI.chest, 0.002, SR.scarfA);
  }
  // ---- the scarf: wound once round the neck, one end down the front, one over the shoulder down the back;
  //      knit (the material), stripes of random widths (painted over it), a fringe at both ends
  if (b.scarf) {
    const fz = (y: number) => front(0.04, y);
    const wrap = placed(torus([0, 0, 0], 0.078 + L * 0.3, 0.03), [0, neckY + 0.005, -0.008], new THREE.Euler(-0.18, 0, 0));
    T.add(displace(wrap, (x, y, z) => vnoise3(x * 60, y * 60, z * 60), 0.005), BI.neck, 0.012, SR.scarfA);
    T.add(placed(torus([0, 0, 0], 0.07 + L * 0.3, 0.026), [0, neckY - 0.03, 0.0], new THREE.Euler(-0.32, 0, 0.08)), BI.chest, 0.012, SR.scarfA);
    // the front end, hanging from the left of the knot, a soft wave in it
    const fEnd = sdf((x, y, z) => {
      const u = Math.max(0, Math.min(1, (1.44 - y) / 0.36));
      const cx = 0.05 + 0.012 * Math.sin(u * 5.0);
      const cz = fz(Math.max(1.06, y)) + 0.012 + 0.006 * Math.sin(u * 7.0 + 1.0);
      const d2 = Math.abs(x - cx) - 0.036;
      const dz = Math.abs(z - cz) - 0.006;
      const dy = Math.max(y - 1.45, 1.08 - y);
      return Math.min(Math.max(d2, dz, dy), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0), Math.max(dy, 0)) - 0.007;
    }, [[-0.02, 1.06, 0.0], [0.12, 1.47, 0.3]]);
    T.add(fEnd, BI.chest, 0.008, SR.scarfA);
    // the back end, over the right shoulder, down the back
    const bz = -(0.118 * W + L) - 0.012;
    const bEnd = sdf((x, y, z) => {
      const u = Math.max(0, Math.min(1, (1.46 - y) / 0.34));
      const cx = -0.05 - 0.01 * Math.sin(u * 4.0);
      const cz = bz + 0.03 * (1 - u) * (1 - u) - 0.005 * Math.sin(u * 6.0);
      const d2 = Math.abs(x - cx) - 0.038;
      const dz = Math.abs(z - cz) - 0.006;
      const dy = Math.max(y - 1.47, 1.12 - y);
      return Math.min(Math.max(d2, dz, dy), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0), Math.max(dy, 0)) - 0.007;
    }, [[-0.12, 1.1, bz - 0.04], [0.02, 1.49, bz + 0.06]]);
    T.add(bEnd, BI.chest, 0.008, SR.scarfA);
    // the fringe: little tassels at both ends
    for (let i = 0; i < 7; i++) {
      const fx = 0.05 - 0.034 + i * 0.0113;
      T.add(cone([fx, 1.085, fz(1.08) + 0.012], [fx + 0.002, 1.05, fz(1.06) + 0.014], 0.0035, 0.0025), BI.chest, 0.002, SR.scarfA);
      const bx = -0.05 - 0.036 + i * 0.012;
      T.add(cone([bx, 1.125, bz], [bx - 0.002, 1.09, bz - 0.004], 0.0035, 0.0025), BI.chest, 0.002, SR.scarfA);
    }
    // stripes of random widths across the scarf: along the length on the ends, round the neck on the wrap
    const st = stripes(b.scarf);
    T.paint(SR.scarfB, (x, y, z) => {
      let s: number;
      if (y > neckY - 0.06) s = 0.6 + (Math.atan2(x, z + 0.008) + Math.PI) * 0.08;
      else if (z > 0) s = 1.46 - y;
      else s = 1.4 + (1.47 - y);
      return st(s) ? -1 : 1;
    }, SR.scarfA);
  }
  // ---- trousers: the seat, the legs (a knee, a taper), the break over the shoe; the shoes
  const jeans = b.legs === 'jeans';
  const lw = b.legs === 'scrubs' ? 1.08 : jeans ? 0.96 : 1.0;
  T.add(ellipsoid([0, 0.89, 0.006], [0.15 * W, 0.1, 0.1 * W]), BI.hips, 0.04, SR.legs);
  for (const s of [1, -1]) {
    const th = s > 0 ? BI.thighL : BI.thighR;
    const sh = s > 0 ? BI.shinL : BI.shinR;
    const x = s * J.hip[0] * W;
    T.add(cone([x, 0.9, 0.0], [x, 0.5, 0.008], 0.086 * W * lw, 0.064 * lw), th, 0.03, SR.legs);
    T.add(sphere([x, 0.485, 0.016], 0.06 * lw), sh, 0.02, SR.legs); // the knee
    T.add(cone([x, 0.48, 0.006], [x, 0.11, -0.002], 0.062 * lw, 0.056 * lw), sh, 0.016, SR.legs);
    // the break: the hem pools a little over the shoe, two soft folds above it
    T.add(placed(lathe([[0.058 * lw, 0.035], [0.066 * lw, 0.07], [0.06 * lw, 0.115]], 0.95), [x, 0, 0.004], new THREE.Euler()), sh, 0.01, SR.legs);
    for (const fy of [0.15, 0.21]) T.add(placed(ellipsoid([0, 0, 0], [0.05 * lw, 0.012, 0.03]), [x, fy, 0.03], new THREE.Euler(0.4, 0, 0)), sh, 0.012, SR.legs);
    // the shoe
    if (b.shoes === 'trainer') {
      T.add(ellipsoid([x, 0.04, 0.06], [0.05, 0.036, 0.115]), sh, 0.014, SR.shoes);
      T.add(ellipsoid([x, 0.05, -0.012], [0.046, 0.044, 0.06]), sh, 0.014, SR.shoes);
      { const S = SOLE.trainer; T.add(sole(x, S.hy, S.z0, S.z1, S.hx, S.rc, S.re), sh, 0.006, SR.shoes); } // the chunky sole
    } else {
      T.add(ellipsoid([x, 0.042, 0.058], [0.05, 0.04, 0.112]), sh, 0.014, SR.shoes);
      T.add(cone([x, 0.04, -0.01], [x, b.shoes === 'boot' ? 0.16 : 0.08, -0.008], 0.05, 0.048), sh, 0.014, SR.shoes);
      { const S = SOLE.boot; T.add(sole(x, S.hy, S.z0, S.z1, S.hx, S.rc, S.re), sh, 0.005, SR.shoes); }
    }
  }
}

/** the sleeves (their own piece, hanging straight down from the shoulders; the rig bends them) */
function sdArmsSculpt(T: Tagged, b: SdBodySpec) {
  const W = b.girth;
  const L = SD_LOFT[b.top];
  const sv = L * 0.5;
  const TOP = SR.top;
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * shoulderX(W);
    const y0 = J.shoulder[1];
    const z = J.shoulder[2];
    const ye = y0 - J.upper;
    const yw = ye - J.fore;
    // the deltoid: the shoulder's cap, rounder on the outside, flowing down into the upper arm
    // (its top no higher than the shoulder line: a deltoid under the cloth, not a pad on top of it)
    T.add(ellipsoid([x + s * 0.008, y0 - 0.07, z], [0.048 + sv, 0.07, 0.052 + sv]), up, 0.03, TOP);
    // the upper sleeve: full under the deltoid, tapering to above the elbow; the biceps a little forward
    T.add(cone([x, y0 - 0.075, z], [x, ye + 0.035, z - 0.003], 0.048 + sv, 0.04 + sv * 0.8), up, 0.02, TOP);
    T.add(ellipsoid([x, y0 - 0.155, z + 0.012], [0.04 + sv, 0.075, 0.04 + sv]), up, 0.03, TOP);
    // the elbow: its point at the back, the sleeve bunching in soft folds at the crook
    T.add(sphere([x, ye + 0.004, z - 0.012], 0.04 + sv * 0.8), fo, 0.016, TOP);
    for (let k = 0; k < 3; k++) T.add(placed(torus([0, 0, 0], 0.041 + sv * 0.85, 0.0065 + sv * 0.12), [x, ye + 0.03 - k * 0.026, z + 0.004], new THREE.Euler(0.22 * (k - 1), 0, s * 0.08 * (k - 1))), k === 0 ? up : fo, 0.012, TOP);
    // the forearm: narrows from the elbow toward the wrist, then the cuff, a rib band a touch thicker
    T.add(cone([x, ye - 0.012, z], [x, yw + 0.06, z + 0.004], 0.045 + sv * 0.7, 0.035 + sv * 0.45), fo, 0.016, TOP);
    T.add(cone([x, yw + 0.062, z + 0.004], [x, yw + 0.004, z + 0.005], 0.04 + sv * 0.35, 0.039 + sv * 0.3), fo, 0.006, b.top === 'uniform' || b.top === 'whites' || b.top === 'coat' ? TOP : SR.trim);
    if (b.hivis) T.add(cone([x, ye + 0.07, z], [x, ye + 0.04, z], 0.047 + sv * 0.85, 0.046 + sv * 0.85), up, 0.004, SR.scarfB);
    if (b.top === 'puffer') for (const yb of [y0 - 0.13, ye - 0.08]) T.sub(placed(torus([0, 0, 0], 0.05 + sv, 0.003), [x, yb, z], new THREE.Euler()), 0.003);
  }
}

/** a displaced field (knit lumps, folds) */
function displace(f: SDF, g: (x: number, y: number, z: number) => number, amp: number): SDF {
  return sdf((x, y, z) => f(x, y, z) - amp * g(x, y, z), f.bb ? [f.bb[0].map((v) => v - amp) as V3, f.bb[1].map((v) => v + amp) as V3] : undefined);
}

/** an SD body piece ('body' or 'arms'), pure (runs in sd-people-worker.ts, or in Node to bake) */
export function sdBuildPiece(b: SdBodySpec, piece: 'body' | 'arms', detail: Detail = 'crowd'): GeoData {
  const t0 = performance.now();
  const CELL = CELLS[detail];
  const W = b.girth;
  if (piece === 'body') {
    const T = tagged([-0.32 * W - 0.07, -0.01, -0.26 * W - 0.06], [0.32 * W + 0.07, 1.65, 0.26 * W + 0.09], 0.03);
    sdBodySculpt(T, b);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.body);
    bakeAO(g, T.eval, 0.004, 0.42, 0.22);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, 0.012);
    return toData(g, performance.now() - t0);
  }
  const x = shoulderX(W) + 0.11;
  const T = tagged([-x, 0.8, -0.13], [x, 1.56, 0.11], 0.03);
  sdArmsSculpt(T, b);
  const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.arms);
  bakeAO(g, T.eval, 0.004, 0.42, 0.22);
  bakeRegions(g, T, 0.01);
  bakeSkin(g, T, BONES.length, 0.008);
  return toData(g, performance.now() - t0);
}
