import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, xform, smin, smax, vnoise3, type SDF, type V3 } from './pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeRegions, bakeSkin } from './qz-puppets-mesh.ts';

/**
 * THE PUPPETS' SCULPTS (internal to heroes/qz-puppets.ts, builder B). Pure:
 * runs in Web Workers (qz-puppets-worker.ts), so no DOM here.
 *
 * Every piece is a list of SDF primitives, one comment each, in FIGURE SPACE
 * (metres, feet at y = 0, facing +Z, +X = the puppet's own left). Regions per
 * puppet (the material's 8 slots):
 *   hostess: 0 skin · 1 gown · 2 glove · 3 hair · 4 lips · 5 liner · 6 mouth · 7 teeth
 *   skeptic: 0 skin · 1 tweed · 2 shirt · 3 hair (and buttons, shoes) · 4 lips · 5 bow tie · 6 mouth · 7 teeth
 *
 * Pieces (PIECES): 'body' (skinned to the 15-bone rig), 'head' (rigid on the
 * head bone, everything but the mouth box), 'hair', 'mouth:<shape>' (the
 * REPLACEMENT MOUTHS: the lower face inside MOUTH_BOX, one per shape; they
 * match the head exactly at the box walls, so the swap is seamless; the
 * visible seam across the face is the in-joke, drawn by the material), the
 * lids ('lidU', 'lidD', eye-local), 'brow' (brow-local), and the skeptic's
 * 'glasses'. The hostess's skirt is a lathe ('skirt').
 */

export type Kind = 'hostess' | 'skeptic';
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'upperL', 'foreL', 'handL', 'upperR', 'foreR', 'handR', 'thighL', 'shinL', 'thighR', 'shinR'] as const;
const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<(typeof BONES)[number], number>;

/**
 * The replacement mouths. The key shapes (closed, A, E, O, F, smile, grim) plus IN-BETWEENS, as a real
 * replacement-animation kit has: A1 and A2 (the A a third and two thirds open), E1, O1 and smile1 (half
 * way), so a mouth opens and closes through its in-betweens instead of popping (heroes/qz-perform.ts picks
 * them from a continuous opening). An in-between is `MOUTH_TWEENS[name]` of the way from closed to its key.
 */
export const MOUTH_SHAPES = ['closed', 'A1', 'A2', 'A', 'E1', 'E', 'O1', 'O', 'F', 'smile1', 'smile', 'grim'] as const;
export type MouthName = (typeof MOUTH_SHAPES)[number];
/** the in-between mouths: [their key shape, how far from closed toward it] */
// (A1 0.4, E1 0.5, O1 0.5 before review round 2: the small syllables showed as a slit, "And re-mem-" hummed, 171.1-171.7)
export const MOUTH_TWEENS = { A1: ['A', 0.5], A2: ['A', 0.75], E1: ['E', 0.6], O1: ['O', 0.55], smile1: ['smile', 0.5] } as const;

interface MouthP {
  /** jaw drop (rad), lip opening 0..1, width ×, corners up (+) / down (−), pucker 0..1, teeth showing, lower lip tucked (F),
   *  squareness 0..1 (an "ah": the upper lip flatter across, the lower lip a U, the opening wider than tall) */
  jaw: number;
  open: number;
  w: number;
  smile: number;
  pucker: number;
  teethU: number;
  teethL: number;
  tuck: number;
  sq: number;
}
const MP = (o: Partial<MouthP>): MouthP => ({ jaw: 0, open: 0, w: 1, smile: 0, pucker: 0, teethU: 0, teethL: 0, tuck: 0, sq: 0, ...o });
type KeyMouth = Exclude<MouthName, keyof typeof MOUTH_TWEENS>;
/**
 * the key replacement mouths, per puppet. O is a rounded open mouth (lips a little forward), never a
 * pucker: a tiny kiss on every "o" read as a duck face at full size (polish pass 2026-10-23). A is a wide "ah"
 * (`sq`): with the width under 0.9 and a lens-shaped opening taller than wide, every A read as a round O, so the
 * puppets sang "oh" on every vowel (round 3, 2026-10-25: the hostess's A w 0.88, jaw 0.09; the skeptic's w 1.0, jaw 0.13)
 */
const KEY_MOUTHS: Record<Kind, Record<KeyMouth, MouthP>> = {
  hostess: {
    closed: MP({ smile: 0.25 }),
    A: MP({ jaw: 0.075, open: 1, w: 1.1, smile: 0.15, teethU: 0.8, sq: 1 }),
    E: MP({ jaw: 0.045, open: 0.6, w: 1.1, smile: 0.5, teethU: 1, teethL: 0.9, sq: 0.6 }),
    O: MP({ jaw: 0.08, open: 0.9, w: 0.8, pucker: 0.15, teethU: 0.35, teethL: 0.2 }),
    F: MP({ jaw: 0.015, open: 0.25, w: 1.02, smile: 0.15, tuck: 1, teethU: 1 }),
    smile: MP({ jaw: 0.02, open: 0.3, w: 1.06, smile: 1, teethU: 1, teethL: 0.35 }),
    grim: MP({ w: 0.95, smile: -0.4 }),
  },
  skeptic: {
    closed: MP({ smile: -0.32 }),
    // (his mouths opened as far as hers in metres on a bigger, squarer face, so he talked behind a near-shut slit:
    // review round 2; with FaceSpec.openK 1.6 and a wider mouth, the jaw drops on his open vowels. Round 3: the A
    // wide and square, the O rounder and narrower, so the two read apart)
    A: MP({ jaw: 0.1, open: 1, w: 1.18, smile: -0.05, teethU: 0.8, teethL: 0.5, sq: 1 }),
    E: MP({ jaw: 0.055, open: 0.62, w: 1.15, smile: 0.15, teethU: 1, teethL: 0.9, sq: 0.6 }),
    O: MP({ jaw: 0.1, open: 0.92, w: 0.8, pucker: 0.1, teethU: 0.3, teethL: 0.25 }),
    F: MP({ jaw: 0.015, open: 0.25, w: 1.0, tuck: 1, teethU: 1 }),
    smile: MP({ jaw: 0.012, open: 0.2, w: 1.12, smile: 0.85, teethU: 0.9 }),
    grim: MP({ w: 0.9, smile: -0.8 }),
  },
};
/** an in-between: k of the way from a to b (the teeth come in late, so a barely open mouth shows none) */
function tweenMouth(a: MouthP, b: MouthP, k: number): MouthP {
  const l = (x: number, y: number) => x + (y - x) * k;
  return { jaw: l(a.jaw, b.jaw), open: l(a.open, b.open), w: l(a.w, b.w), smile: l(a.smile, b.smile), pucker: l(a.pucker, b.pucker), teethU: b.teethU * k * k, teethL: b.teethL * k * k, tuck: l(a.tuck, b.tuck), sq: l(a.sq, b.sq) };
}
/** every replacement mouth, per puppet: the keys and their in-betweens */
export const MOUTHS: Record<Kind, Record<MouthName, MouthP>> = Object.fromEntries(
  (['hostess', 'skeptic'] as Kind[]).map((kind) => {
    const K = KEY_MOUTHS[kind];
    const tw = Object.fromEntries(Object.entries(MOUTH_TWEENS).map(([n, [key, k]]) => [n, tweenMouth(K.closed, K[key], k)]));
    return [kind, { ...K, ...tw } as Record<MouthName, MouthP>];
  }),
) as Record<Kind, Record<MouthName, MouthP>>;

/** the box each replacement mouth lives in (figure space): |x| < x, y < y, z > z */
export const MOUTH_BOX: Record<Kind, { x: number; y: number; z: number }> = {
  hostess: { x: 0.075, y: 1.5805, z: 0.012 },
  skeptic: { x: 0.098, y: 1.47, z: 0.02 },
};
/** blends that keep the lower face one soft form (review round 2: the creases round the mouth read as a dummy's muzzle;
 *  apple 0.03, jaw 0.034, the skeptic's mouth mass 0.025 before) */
const MUZZLE_SOFT = { apple: 0.04, jaw: 0.045, skeptic: 0.04 };
/** the face pieces' baked occlusion: strength and floor (bakeAO) */
const FACE_AO = { strength: 0.16, floor: 0.5 };
/** how far beyond the lip chains' surface the lip paint reaches (m) */
const PAINT_REACH = 0.0011;
/**
 * THE INSIDE OF AN OPEN MOUTH (round 3, 2026-10-25). The teeth were a flat ellipsoid whose distance bound collapses
 * off its axes, so in the region bake it claimed the upper lip (an open mouth lost its upper lip's red) and pale
 * patches on the cheeks at the mouth corners (A, O, E, F, smile); and the carved opening's walls baked as skin, so
 * a small opening ("And re-mem-") showed a pale gap and read as shut. Now the teeth are a rounded box (an exact
 * distance) tucked up under the upper lip, painted like the lips, shown only from `min` teethU (a sliver: half
 * height `h0` + `h1` × teethU, `tuck` of it hidden behind the lip, its front `back` behind the lip line), and the
 * opening's walls are painted the mouth's dark (`innerReach` beyond the carve), so any opening reads as a dark gap.
 */
const MOUTH_INSIDE = { min: 0.3, h0: 0.0006, h1: 0.0009, tuck: 0.0012, back: 0.0072, depth: 0.0036, halfW: 0.5, innerReach: 0.0018 };
/** how far inside the mouth box the field fades from the rest head to the mouth (m) */
const MOUTH_FADE = 0.012;
/** where the visible replacement-face seam runs (figure y), and how far forward it shows */
export const SEAM: Record<Kind, { y: number; z: number }> = {
  hostess: { y: 1.5985, z: 0.03 },
  skeptic: { y: 1.506, z: 0.04 },
};

/** eyes: centre (left eye; the right mirrors), eyeball radius; lid radii; brow centre */
export const EYES: Record<Kind, { c: V3; r: number; lid: number; brow: V3; jawHinge: V3 }> = {
  hostess: { c: [0.0335, 1.6262, 0.0742], r: 0.0163, lid: 0.0182, brow: [0.0345, 1.6555, 0.0915], jawHinge: [0, 1.592, -0.012] },
  skeptic: { c: [0.0395, 1.5352, 0.0855], r: 0.0152, lid: 0.017, brow: [0.041, 1.5765, 0.0995], jawHinge: [0, 1.5, -0.015] },
};

// ====================================================================== SDF helpers
const BIG: [V3, V3] = [
  [-3, -3, -3],
  [3, 3, 3],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const grow = (bb: [V3, V3] | undefined, g: number): [V3, V3] => (bb ? [bb[0].map((v) => v - g) as V3, bb[1].map((v) => v + g) as V3] : BIG);
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];
const M4 = () => new THREE.Matrix4();
const rotAbout = (f: SDF, pivot: V3, m: THREE.Matrix4) => xform(f, M4().makeTranslation(...pivot).multiply(m).multiply(M4().makeTranslation(-pivot[0], -pivot[1], -pivot[2])));
const placed = (f: SDF, at: V3, rot?: THREE.Euler) => xform(f, M4().makeTranslation(...at).multiply(M4().makeRotationFromEuler(rot ?? new THREE.Euler())));
/** keep the side of plane (through p0) opposite its normal n */
const cut = (f: SDF, p0: V3, n: V3, k = 0.001): SDF => {
  const l = Math.hypot(n[0], n[1], n[2]);
  const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return sdf((x, y, z) => smax(f(x, y, z), (x - p0[0]) * nx + (y - p0[1]) * ny + (z - p0[2]) * nz, k), f.bb);
};
/** f limited to where g < 0 (hard) */
const inside = (f: SDF, g: (x: number, y: number, z: number) => number, k = 0): SDF => sdf((x, y, z) => smax(f(x, y, z), g(x, y, z), k), f.bb);
const offset = (f: SDF, r: number): SDF => sdf((x, y, z) => f(x, y, z) - r, grow(f.bb, Math.max(0, r)));
/** a 2D polygon's signed distance (negative inside), points in order */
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
/** the front surface z of a field at (x, y) by marching in from the front (for things lying ON a surface) */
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
/** a front-surface height field sampled on a grid (bilinear) */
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
/** a thin slab lying on a height field over a 2D polygon (lapels, pocket flaps): thickness t above the surface */
function onSurface(poly: [number, number][], hf: (x: number, y: number) => number, t: number, lift = 0, round = 0.0012): SDF {
  const p = poly2(poly);
  const xs = poly.map((q) => q[0]);
  const ys = poly.map((q) => q[1]);
  const bb: [V3, V3] = [
    [Math.min(...xs) - 0.01, Math.min(...ys) - 0.01, -0.5],
    [Math.max(...xs) + 0.01, Math.max(...ys) + 0.01, 0.5],
  ];
  return sdf((x, y, z) => {
    const d2 = p(x, y) + round;
    const zc = hf(x, y) + lift + t / 2;
    const dz = Math.abs(z - zc) - t / 2 + round;
    return Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - round;
  }, bb);
}
/** an elliptic lathe: radius r(y) (piecewise linear through [r, y] knots), z squashed by zs */
function lathe(knots: [number, number][], zs: number): SDF {
  const ys = knots.map((k) => k[1]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const rmax = Math.max(...knots.map((k) => k[0]));
  const rAt = (y: number) => {
    for (let i = 0; i < knots.length - 1; i++) {
      const [ra, ya] = knots[i];
      const [rb, yb] = knots[i + 1];
      if ((y >= ya && y <= yb) || (y <= ya && y >= yb)) return ra + ((rb - ra) * (y - ya)) / (yb - ya || 1e-9);
    }
    return 0;
  };
  return sdf((x, y, z) => {
    const rho = Math.hypot(x, z / zs);
    const yy = Math.max(y0, Math.min(y1, y));
    const r = rAt(yy);
    const slope = (rAt(Math.min(y1, yy + 0.002)) - rAt(Math.max(y0, yy - 0.002))) / 0.004;
    const dr = (rho - r) / Math.sqrt(1 + slope * slope);
    const dy = Math.max(y0 - y, y - y1);
    return dy > 0 ? Math.hypot(Math.max(dr, 0), dy) : dr;
  }, [
    [-rmax, y0, -rmax * zs],
    [rmax, y1, rmax * zs],
  ]);
}

// ====================================================================== the mouth (lips, opening, teeth, tongue)
interface FaceSpec {
  /** mouth centre (y), the lips' front (z), half width */
  my: number;
  mz: number;
  hw: number;
  /** curvature radius of the face round the mouth (m) */
  curve: number;
  /** lip thickness (upper, lower) */
  ru: number;
  rl: number;
  /** jaw hinge */
  hinge: V3;
  /** how far the lips part at open 1, as a multiple of the base opening (a bigger face needs a bigger mouth) */
  openK?: number;
  /** the rest face's front (z) at (x, y), without the mouth: a lifted upper lip rides out on it (UPPER_LIP) */
  surf?: (x: number, y: number) => number;
}
/**
 * THE UPPER LIP ON AN OPEN MOUTH (round 3): it lifted 3.2 mm × openK straight up, into the soft mass round the mouth
 * (MUZZLE_SOFT's wide blends stand ~2 mm proud of the lip line there), so on every open mouth the upper lip sank
 * under the skin and lost its red: an open mouth showed a dark hole over the lower lip, a round "o". Now it lifts
 * `lift` × openK (most of an opening is the jaw and the lower lip, as in speech) and rides out over the face's
 * surface by however far that stands forward of the closed lip's height, plus `proud` of its radius.
 */
const UPPER_LIP = { lift: 0.0026, proud: 0.15 };
/** the rest face's front surface, sampled along z (memoised per puppet): for FaceSpec.surf */
const REST_SURF: Partial<Record<Kind, (x: number, y: number) => number>> = {};
function restSurface(kind: Kind): (x: number, y: number) => number {
  return (REST_SURF[kind] ??= (() => {
    const H = kind === 'hostess';
    const T = tagged(H ? [-0.105, 1.47, -0.13] : [-0.13, 1.35, -0.16], H ? [0.105, 1.77, 0.13] : [0.13, 1.68, 0.15]);
    (H ? hostessFace : skepticFace)(T, null);
    const f = T.eval;
    return (x: number, y: number) => {
      // from in front of the face back to the first point inside, then bisect
      let z0 = 0.15;
      let z1 = z0;
      for (let z = 0.15; z > 0.0; z -= 0.001) {
        if (f(x, y, z) < 0) {
          z1 = z;
          break;
        }
        z0 = z;
      }
      for (let i = 0; i < 12; i++) {
        const zm = (z0 + z1) / 2;
        if (f(x, y, zm) < 0) z1 = zm;
        else z0 = zm;
      }
      return (z0 + z1) / 2;
    };
  })());
}

function addMouth(T: Tagged, F: FaceSpec, m: MouthP, R: { lips: number; inner: number; teeth: number }, head: number, jawPrims: (jaw: THREE.Matrix4, half: THREE.Matrix4) => void) {
  const jawM = M4()
    .makeTranslation(...F.hinge)
    .multiply(M4().makeRotationX(m.jaw))
    .multiply(M4().makeTranslation(-F.hinge[0], -F.hinge[1], -F.hinge[2]));
  const halfM = M4()
    .makeTranslation(...F.hinge)
    .multiply(M4().makeRotationX(m.jaw * 0.5))
    .multiply(M4().makeTranslation(-F.hinge[0], -F.hinge[1], -F.hinge[2]));
  // the lower face (chin, the front of the jaw) drops with the jaw; the soft parts between it and the static
  // cheeks follow it halfway: the whole lower face is the swapped part, as on a real replacement face
  jawPrims(jawM, halfM);
  const hw = F.hw * m.w * (1 - 0.25 * m.pucker);
  const N = 13;
  const up: V3[] = [];
  const lo: V3[] = [];
  const ru: number[] = [];
  const rl: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const u = -1 + (2 * i) / (N - 1);
    const x = u * hw;
    // the face's front at this x (the mouth sits on a curve round the muzzle)
    const zs = F.mz - (x * x) / (2 * F.curve) + m.pucker * 0.005 * (1 - u * u);
    const taper = Math.pow(Math.max(0, 1 - u * u), 0.55);
    const bow = 0.0009 * Math.exp(-(((Math.abs(u) - 0.3) / 0.16) ** 2)) - 0.0004 * Math.exp(-((u / 0.1) ** 2));
    const ok = F.openK ?? 1;
    // (sq: the upper lip lifts more evenly across and the lower lip drops as a U, so an "ah" opens wide, not round)
    const yc = F.my + 0.0024 + m.smile * 0.0038 * u * u + bow;
    const yu = yc + m.open * ok * UPPER_LIP.lift * Math.pow(1 - u * u, 1 - 0.45 * m.sq);
    const rU = F.ru * (0.25 + 0.75 * taper) + 0.0004;
    // each lip swells OUT of the surface (its centre sits behind it), so it reads as part of the face; a lifted upper
    // lip rides out over the face (UPPER_LIP)
    const fwd = F.surf && yu > yc + 1e-5 ? Math.max(0, F.surf(x, yu + rU * 0.5) - F.surf(x, yc)) + UPPER_LIP.proud * rU * Math.min(1, (yu - yc) / 0.002) : 0;
    up.push([x, yu, zs - rU * 0.74 + fwd]);
    ru.push(rU);
    const yl = F.my - 0.0026 - m.open * ok * 0.0072 * Math.pow(1 - u * u, 0.7 - 0.4 * m.sq) + m.smile * 0.0036 * u * u + m.tuck * 0.0028;
    const rL = F.rl * (0.25 + 0.75 * taper) + 0.0004;
    v.set(x, yl, zs - rL * 0.68 - m.tuck * 0.004).applyMatrix4(jawM);
    lo.push([v.x, v.y, v.z]);
    rl.push(rL);
  }
  const yu0 = up[(N - 1) / 2][1];
  const yl0 = lo[(N - 1) / 2][1];
  const cy = (yu0 + yl0) / 2;
  const open = m.open > 0.05 || m.jaw > 0.02;
  let carve: SDF | null = null;
  let teeth: SDF | null = null;
  if (open) {
    // the opening (soft-edged: the lips roll into the mouth), the dark inside, a sliver of upper teeth
    const ry = Math.max(0.001, (yu0 - yl0) / 2 - 0.0016);
    carve = ellipsoid([0, cy, F.mz - 0.006], [hw * (0.72 + 0.14 * m.sq), ry, 0.022]);
    T.sub(carve, 0.0032);
    T.add(ellipsoid([0, cy - 0.001, F.mz - 0.019], [hw * (0.78 + 0.1 * m.sq), Math.max(ry * 1.35, 0.005), 0.008]), head, 0.005, R.inner);
    if (m.teethU >= MOUTH_INSIDE.min) {
      const I = MOUTH_INSIDE;
      const th = I.h0 + I.h1 * m.teethU;
      const rU0 = ru[(N - 1) / 2];
      teeth = box([0, yu0 - rU0 - th + I.tuck, F.mz - I.back], [hw * I.halfW, th, I.depth], th * 0.9);
      T.add(teeth, head, 0.0012, R.teeth);
    }
  } else {
    // closed: the parting line between the lips
    T.sub(ellipsoid([0, cy, F.mz - 0.002], [hw * 0.9, 0.0005, 0.007]), 0.0012);
  }
  const lipU = chain(up, ru, 0.002);
  const lipL = chain(lo, rl, 0.002);
  T.add(lipU, head, 0.0058, R.lips);
  T.add(lipL, head, 0.0058, R.lips);
  // the lip border: a fine sculpted ridge along the top of the upper lip (the cupid's bow), so the paint edge
  // has a form edge to sit on, as on a real painted resin face
  {
    const ridge: V3[] = [];
    for (let i = 1; i < N - 1; i++) {
      const [x, y, z] = up[i];
      ridge.push([x, y + ru[i] * 0.86, z + ru[i] * 0.55]);
    }
    T.add(chain(ridge, ridge.map((_, i) => 0.00055 * (0.4 + 0.6 * Math.sin((Math.PI * (i + 1)) / (N - 1)))), 0.0012), head, 0.0016, 0);
  }
  // THE PAINT: the red covers each sculpted lip roll and the top of its fillet (the lip chains' own distance,
  // out to PAINT_REACH, narrowing toward the corners), so it sits on the form like brushed paint on resin,
  // crisp at the edge, and paints the inner (wet) side of an open lip too
  T.paint(R.lips, (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / (hw * 1.05));
    const reach = PAINT_REACH * (0.35 + 0.65 * Math.sqrt(1 - u * u));
    return Math.min(lipU(x, y, z), lipL(x, y, z)) - reach;
  }, 0);
  // the teeth, then the opening's walls (after the lips: each paints only the skin left over)
  if (teeth) {
    const tf = teeth;
    T.paint(R.teeth, (x, y, z) => tf(x, y, z) - 0.0004, 0);
  }
  if (carve) {
    const cf = carve;
    T.paint(R.inner, (x, y, z) => (z > F.mz + 0.004 ? 1 : cf(x, y, z) - MOUTH_INSIDE.innerReach), 0);
  }
}

// ====================================================================== THE HOSTESS
const HR = { skin: 0, gown: 1, glove: 2, hair: 3, lips: 4, liner: 5, inner: 6, teeth: 7 };

/** the hostess's face: simple, readable planes (an egg, round cheek apples, a button nose, a small mouth) */
function hostessFace(T: Tagged, mouth: MouthP | null) {
  const h = BI.head;
  const S = HR.skin;
  const E = EYES.hostess;
  // ---- the skull: a smooth oval cranium and the back of the head
  T.add(ellipsoid([0, 1.65, -0.006], [0.079, 0.095, 0.094]), h, 0.01, S);
  T.add(sphere([0, 1.635, -0.03], 0.074), h, 0.02, S);
  // ---- the face: an egg, a smooth high forehead, two round cheek apples (Laika-simple)
  T.add(ellipsoid([0, 1.604, 0.03], [0.0625, 0.0765, 0.069]), h, 0.025, S);
  T.add(ellipsoid([0, 1.668, 0.033], [0.065, 0.05, 0.06]), h, 0.025, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0375, 1.6, 0.066], 0.0218), h, MUZZLE_SOFT.apple, S); // the cheek apple, high and round
    T.add(cone([s * 0.053, 1.59, -0.008], [s * 0.035, 1.553, 0.034], 0.0142, 0.0118), h, MUZZLE_SOFT.jaw, S); // the back of the jaw (static), narrow: a heart-shaped face

  }
  T.add(ellipsoid([0, 1.567, 0.077], [0.025, 0.015, 0.018]), h, 0.018, S); // over the upper lip
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    for (const s of [1, -1]) T.add(xform(cone([s * 0.029, 1.541, 0.056], [s * 0.009, 1.5265, 0.069], 0.0124, 0.0118), jaw), h, 0.024, S); // the front of the jaw
    T.add(xform(ellipsoid([0, 1.5275, 0.0712], [0.0152, 0.0135, 0.0142]), jaw), h, 0.016, S); // a small round chin
    T.add(xform(ellipsoid([0, 1.5255, 0.051], [0.022, 0.0105, 0.019]), jaw), h, 0.022, S); // under the chin
    T.add(xform(ellipsoid([0, 1.523, 0.031], [0.025, 0.012, 0.02]), half), h, 0.026, S); // under the jaw toward the throat
    T.add(xform(ellipsoid([0, 1.547, 0.0805], [0.017, 0.0095, 0.0112]), jaw), h, 0.016, S); // below the lower lip
  };
  // ---- the eyes: almond openings (the outer corner lifted) for the separate eyeballs and lids; a soft brow
  for (const s of [1, -1]) {
    T.sub(placed(ellipsoid([0, 0, 0], [0.0196, 0.0124, 0.0182]), [s * E.c[0], E.c[1] + 0.0021, E.c[2] + 0.0122], new THREE.Euler(0, s * 0.15, s * 0.14)), 0.0045);
    T.add(placed(ellipsoid([0, 0, 0], [0.0145, 0.0026, 0.004]), [s * (E.c[0] + 0.001), E.c[1] - 0.0128, E.c[2] + 0.0132], new THREE.Euler(0, s * 0.2, s * 0.1)), h, 0.004, S); // the soft lower lid rim
    T.add(ellipsoid([s * 0.034, 1.652, 0.077], [0.022, 0.005, 0.0085]), h, 0.012, S); // a soft brow
  }
  // ---- a small upturned button nose
  T.add(cone([0, 1.633, 0.0875], [0, 1.598, 0.1008], 0.0048, 0.0061), h, 0.008, S);
  T.add(sphere([0, 1.5945, 0.1028], 0.0079), h, 0.007, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0079, 1.5885, 0.0942], 0.0056), h, 0.006, S);
    T.sub(ellipsoid([s * 0.0044, 1.5862, 0.0972], [0.0021, 0.0011, 0.0026]), 0.0015);
  }
  // ---- the ears (the lobes carry the earrings)
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.0098, 0.0245, 0.015]), [s * 0.0775, 1.614, -0.008], new THREE.Euler(0, s * 0.3, s * 0.05)), h, 0.006, S);
    T.sub(sphere([s * 0.084, 1.611, -0.004], 0.0082), 0.004);
    T.add(sphere([s * 0.079, 1.5925, -0.0045], 0.0062), h, 0.004, S);
  }
  T.add(cone([0, 1.505, -0.018], [0, 1.565, -0.012], 0.028, 0.031), h, 0.02, S); // the neck stub (inside the body's neck)
  if (mouth) addMouth(T, { my: 1.5585, mz: 0.0975, hw: 0.0166, curve: 0.037, ru: 0.0028, rl: 0.0039, hinge: E.jawHinge, openK: 1.3, surf: restSurface('hostess') }, mouth, { lips: HR.lips, inner: HR.inner, teeth: HR.teeth }, h, jawPrims);
  else jawPrims(M4(), M4());
}

/** the hostess's skull alone (cranium, back of the head, forehead), exact: the hair cap grows from it */
function hostessSkull(): SDF {
  const a = ellipsoid([0, 1.65, -0.006], [0.079, 0.095, 0.094]);
  const b = sphere([0, 1.635, -0.03], 0.074);
  const c = ellipsoid([0, 1.668, 0.033], [0.065, 0.05, 0.06]);
  return sdf((x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.02), c(x, y, z), 0.025));
}
/** the skeptic's skull alone, exact: his side and back hair grow from it */
function skepticSkull(): SDF {
  const a = ellipsoid([0, 1.56, -0.006], [0.095, 0.098, 0.105]);
  const b = sphere([0, 1.54, -0.04], 0.081);
  const c = ellipsoid([0, 1.588, 0.04], [0.083, 0.048, 0.064]);
  return sdf((x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.02), c(x, y, z), 0.02));
}

function hostessHair(T: Tagged, head: SDF = hostessSkull()) {
  const h = BI.head;
  const H = HR.hair;
  // ---- the cap: the head grown by a few mm (it hugs the skull), cut at the hairline: high at the forehead,
  //      past the temples to the sideburns, down at the nape
  const cap = sdf((x, y, z) => {
    const front = Math.max(0, Math.min(1, (z + 0.06) / 0.15));
    const side = Math.max(0, Math.min(1, (Math.abs(x) - 0.03) / 0.05));
    const yh = 1.584 + (1.706 - 0.058 * side * side - 1.584) * front;
    return smax(head(x, y, z) - 0.0072, (yh - y) * 0.8, 0.005);
  }, [
    [-0.1, 1.55, -0.12],
    [0.1, 1.77, 0.12],
  ]);
  T.add(cap, h, 0.006, H);
  // ---- swept up from the temples into the hive
  for (const s of [1, -1]) T.add(placed(ellipsoid([0, 0, 0], [0.025, 0.05, 0.062]), [s * 0.066, 1.69, -0.012], new THREE.Euler(0.1, 0, -s * 0.26)), h, 0.05, H);
  // ---- THE BEEHIVE: one back-combed onion of hair swelling out of the crown, widest a third of the way up,
  //      rounding to a soft dome (leaning back a touch)
  T.add(placed(ellipsoid([0, 0, 0], [0.092, 0.118, 0.1]), [0, 1.752, -0.036], new THREE.Euler(-0.1, 0, 0)), h, 0.08, H);
  T.add(placed(ellipsoid([0, 0, 0], [0.072, 0.082, 0.078]), [0, 1.858, -0.048], new THREE.Euler(-0.12, 0, 0)), h, 0.08, H);
  // ---- the side-swept fringe: a full roll across the forehead from her left to her right
  T.add(chain([[0.064, 1.712, 0.056], [0.033, 1.729, 0.081], [-0.006, 1.726, 0.0905], [-0.043, 1.711, 0.081], [-0.069, 1.693, 0.05]], [0.015, 0.0195, 0.02, 0.0165, 0.0115], 0.01), h, 0.01, H);
  // ---- the flip at the nape: the ends curl up and out
  const flip: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = -1.2 + (i / 8) * 2.4;
    flip.push([Math.sin(a) * 0.072, 1.592 + 0.006 * Math.cos(a * 2), -0.012 - Math.cos(a) * 0.072]);
  }
  T.add(chain(flip, flip.map(() => 0.0105), 0.006), h, 0.012, H);
  // ---- a black velvet bow at the back of the hive
  const bc: V3 = [0, 1.705, -0.139];
  for (const s of [1, -1]) T.add(placed(ellipsoid([0, 0, 0], [0.025, 0.015, 0.009]), [bc[0] + s * 0.023, bc[1] + 0.004, bc[2] - 0.004], new THREE.Euler(0.2, s * 0.35, s * 0.25)), h, 0.004, HR.liner);
  T.add(sphere(bc, 0.0085), h, 0.003, HR.liner);
}


function hostessBody(T: Tagged) {
  const S = HR.skin;
  const G = HR.gown;
  const GL = HR.glove;
  // ---- the neck: slim and elegant, the two neck muscles framing the throat
  T.add(cone([0, 1.4, -0.012], [0, 1.475, -0.01], 0.0385, 0.0345), BI.neck, 0.01, S);
  T.add(cone([0, 1.475, -0.01], [0, 1.548, -0.007], 0.0345, 0.032), BI.head, 0.012, S); // the top of the neck turns with the head
  for (const s of [1, -1]) T.add(cone([s * 0.024, 1.52, -0.008], [s * 0.0075, 1.425, 0.022], 0.0068, 0.0062), BI.neck, 0.022, S); // the neck muscles, soft
  // ---- the shoulders: a slim slope to defined caps; collarbones; the notch between them
  for (const s of [1, -1]) {
    T.add(cone([0, 1.448, -0.018], [s * 0.138, 1.418, -0.017], 0.0185, 0.0215), BI.chest, 0.02, S); // trapezius
    T.add(sphere([s * 0.156, 1.396, -0.014], 0.0325), s > 0 ? BI.upperL : BI.upperR, 0.016, S); // the shoulder cap
    // collarbone: a soft ridge under the skin, sunk and blended wide (at 4.2 mm with an 8 mm blend over a hollow it
    // stood proud like a wire from shoulder to throat in the close-ups, polish pass)
    T.add(cone([s * 0.013, 1.416, 0.0445], [s * 0.122, 1.43, 0.003], 0.0036, 0.0042), BI.chest, 0.014, S);
  }
  // the upper chest under the collarbones (fills the hollow between the throat and the bodice, so the bones read as
  // ridges in soft skin, not rods over a gap)
  T.add(ellipsoid([0, 1.392, 0.012], [0.098, 0.027, 0.037]), BI.chest, 0.03, S);
  T.add(ellipsoid([0, 1.365, 0.006], [0.111, 0.046, 0.066]), BI.chest, 0.025, S);
  T.sub(sphere([0, 1.4185, 0.0485], 0.0055), 0.008); // the notch at the base of the throat (soft: a pit read as a hole)
  // ---- the bodice: ribcage and bust in gold sequins, cut straight across above the bust (a strapless neckline
  //      with a soft sweetheart dip), standing 2 mm proud of the skin so its edge reads as cloth
  const rib = ellipsoid([0, 1.28, 0.0], [0.121, 0.114, 0.084]);
  const bustL = sphere([0.05, 1.292, 0.048], 0.05);
  const bustR = sphere([-0.05, 1.292, 0.048], 0.05);
  const bodice = sdf((x, y, z) => {
    const d = smin(smin(rib(x, y, z), bustL(x, y, z), 0.035), bustR(x, y, z), 0.035) - 0.002;
    const yn = 1.338 + 0.9 * x * x - 0.011 * Math.exp(-((x / 0.022) ** 2));
    return smax(d, (y - yn) * 0.9, 0.0015);
  }, grow(rib.bb, 0.06));
  T.add(bodice, BI.chest, 0.004, G);
  T.add(ellipsoid([0, 1.13, 0.0], [0.094, 0.085, 0.071]), BI.spine, 0.045, G); // the cinched waist
  T.add(ellipsoid([0, 0.99, -0.006], [0.141, 0.12, 0.104]), BI.hips, 0.045, G); // the hips
  for (const s of [1, -1]) T.add(sphere([s * 0.058, 0.97, -0.048], 0.068), BI.hips, 0.03, G); // the seat
}

/** the skirt: a sequin column from the hips to the floor, a soft mermaid flare and flutes at the hem (a lathe) */
/** wrinkle rings where the hostess's opera glove gathers at the wrist (sweep 7: 0, they read as machined rings) */
const GLOVE_GATHERS = 0;
/** the hostess's arms: their own piece, so a hanging arm is never sculpted into her hips */
function hostessArms(T: Tagged) {
  const S = HR.skin;
  const GL = HR.glove;
  // ---- the arms: bare upper arms, long white opera gloves from just above the elbow (a turned cuff)
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * 0.168;
    T.add(cone([x, 1.396, -0.016], [x, 1.225, -0.016], 0.0305, 0.0272), up, 0.012, S);
    T.add(cone([x, 1.238, -0.016], [x, 1.13, -0.016], 0.0288, 0.0272), up, 0.004, GL); // the glove's top over the arm
    T.add(torus([x, 1.236, -0.016], 0.0289, 0.0026), up, 0.003, GL); // its turned edge
    T.add(sphere([x, 1.125, -0.018], 0.0268), fo, 0.012, GL); // the elbow
    T.add(cone([x, 1.125, -0.016], [x, 0.89, -0.004], 0.0266, 0.0205), fo, 0.012, GL); // the gloved forearm
    // (sweep 7: no wrinkle rings at the wrist. Three crisp tori, 1.5 mm proud of the glove and darkened in their
    // grooves by the baked occlusion, read as a stack of machined rings, "a grey tube with rings", whenever she
    // raised the card; the satin's knit carries the glove)
    for (let i = 0; i < GLOVE_GATHERS; i++) T.add(torus([x, 0.905 + i * 0.022, -0.006 - i * 0.002], 0.0213 + i * 0.0012, 0.0015), fo, 0.004, GL);
  }
}

export function hostessSkirt() {
  const knots: [number, number][] = [
    [0.13, 1.04],
    [0.141, 0.99],
    [0.136, 0.86],
    [0.122, 0.66],
    [0.117, 0.52],
    [0.125, 0.32],
    [0.158, 0.14],
    [0.205, 0.035],
    [0.214, 0.012],
    [0.2, 0.0],
  ];
  const rAt = (y: number) => {
    for (let i = 0; i < knots.length - 1; i++) {
      const [ra, ya] = knots[i];
      const [rb, yb] = knots[i + 1];
      if (y <= ya && y >= yb) {
        const u = (y - ya) / (yb - ya);
        const s = u * u * (3 - 2 * u);
        return ra + (rb - ra) * (0.35 * u + 0.65 * s);
      }
    }
    return knots[knots.length - 1][0];
  };
  const NA = 160;
  const NY = 120;
  const zs = 0.76;
  const pos: number[] = [];
  const ao: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NY; j++) {
    const y = 1.04 * (1 - j / NY);
    const flute = Math.max(0, Math.min(1, (0.52 - y) / 0.5)) ** 1.6;
    for (let i = 0; i <= NA; i++) {
      const th = (i / NA) * Math.PI * 2;
      const fl = Math.cos(th * 9 + 0.4 + y * 2.0);
      const r = rAt(y) * (1 + 0.075 * flute * fl) + 0.0015 * Math.sin(th * 23 + y * 31) * flute;
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r * zs);
      ao.push(0.82 + 0.18 * (0.5 + 0.5 * fl * flute + 0.5 * (1 - flute)) - 0.25 * Math.max(0, (0.06 - y) / 0.06));
    }
  }
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i;
      const b = a + NA + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return { pos: new Float32Array(pos), ao: new Float32Array(ao), idx: new Uint32Array(idx) };
}

// ====================================================================== THE SKEPTIC
const SR = { skin: 0, tweed: 1, shirt: 2, hair: 3, lips: 4, bowtie: 5, inner: 6, teeth: 7 };

/** the skeptic's face: pompous and square (a strong brow bar, firm cheeks, a square jaw, a tight mouth) */
function skepticFace(T: Tagged, mouth: MouthP | null) {
  const h = BI.head;
  const S = SR.skin;
  const E = EYES.skeptic;
  // ---- a big domed skull and a broad sloping forehead
  T.add(ellipsoid([0, 1.56, -0.006], [0.095, 0.098, 0.105]), h, 0.01, S);
  T.add(sphere([0, 1.54, -0.04], 0.081), h, 0.02, S);
  T.add(ellipsoid([0, 1.588, 0.04], [0.083, 0.048, 0.064]), h, 0.02, S);
  // ---- the brow: one strong, soft bar over the eyes (sober, stern)
  T.add(box([0, 1.5585, 0.087], [0.064, 0.0085, 0.016], 0.0085), h, 0.02, S);
  // ---- the face: one broad mass, two firm cheeks, the square sides of the jaw
  T.add(ellipsoid([0, 1.5, 0.042], [0.082, 0.072, 0.066]), h, 0.022, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.05, 1.508, 0.067], 0.024), h, 0.025, S); // a firm cheek
    T.add(box([s * 0.058, 1.452, 0.014], [0.022, 0.036, 0.042], 0.02), h, 0.028, S); // the square side of the jaw (static)
  }
  T.add(ellipsoid([0, 1.455, 0.083], [0.033, 0.0205, 0.0205]), h, MUZZLE_SOFT.skeptic, S); // round the mouth, up to the nose (sunk and blended wide: it stood proud as a muzzle)
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    T.add(xform(box([0, 1.422, 0.045], [0.055, 0.023, 0.04], 0.022), jaw), h, 0.028, S); // the square front of the jaw
    T.add(xform(box([0, 1.409, 0.073], [0.03, 0.0165, 0.02], 0.015), jaw), h, 0.022, S); // a square chin
    T.sub(xform(ellipsoid([0, 1.406, 0.0935], [0.0022, 0.0075, 0.0024]), jaw), 0.0025); // the cleft
    T.add(xform(ellipsoid([0, 1.397, 0.048], [0.037, 0.013, 0.024]), jaw), h, 0.025, S); // a lean double chin
    T.add(xform(ellipsoid([0, 1.39, 0.024], [0.044, 0.016, 0.024]), half), h, 0.03, S); // under the jaw toward the throat
    T.add(xform(ellipsoid([0, 1.4265, 0.0895], [0.022, 0.0105, 0.011]), jaw), h, 0.02, S); // below the lower lip
  };
  // ---- the eyes: sober almonds under the bar, the outer corners down a touch
  for (const s of [1, -1]) {
    T.sub(placed(ellipsoid([0, 0, 0], [0.0186, 0.0118, 0.0178]), [s * E.c[0], E.c[1] + 0.0024, E.c[2] + 0.0125], new THREE.Euler(0, s * 0.12, -s * 0.05)), 0.0045);
    T.add(placed(ellipsoid([0, 0, 0], [0.0138, 0.0028, 0.0042]), [s * (E.c[0] + 0.001), E.c[1] - 0.0118, E.c[2] + 0.0128], new THREE.Euler(0, s * 0.15, -s * 0.05)), h, 0.004, S); // the lower lid rim
  }
  // ---- the nose: a straight bridge and a modest round tip
  T.add(cone([0, 1.546, 0.0985], [0, 1.495, 0.1145], 0.0078, 0.0094), h, 0.01, S);
  T.add(sphere([0, 1.4875, 0.116], 0.0122), h, 0.008, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0118, 1.4815, 0.1045], 0.0088), h, 0.008, S);
    T.sub(ellipsoid([s * 0.0064, 1.4775, 0.1095], [0.0026, 0.0014, 0.003]), 0.0018);
  }
  // ---- the ears: big, a little stuck out
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.012, 0.032, 0.021]), [s * 0.097, 1.524, -0.012], new THREE.Euler(0, s * 0.35, s * 0.06)), h, 0.008, S);
    T.sub(sphere([s * 0.105, 1.522, -0.007], 0.011), 0.005);
  }
  T.add(cone([0, 1.38, -0.026], [0, 1.455, -0.016], 0.046, 0.05), h, 0.02, S); // the neck stub
  if (mouth) addMouth(T, { my: 1.4425, mz: 0.1074, hw: 0.0185, curve: 0.05, ru: 0.0021, rl: 0.0027, hinge: E.jawHinge, openK: 1.6, surf: restSurface('skeptic') }, mouth, { lips: SR.lips, inner: SR.inner, teeth: SR.teeth }, h, jawPrims);
  else jawPrims(M4(), M4());
}

/** the scalp's height over (x, z) (the cranium ellipsoid's top) */
const scalpY = (x: number, z: number) => {
  const a = 0.095, b = 0.098, c = 0.105;
  const q = 1 - (x / a) ** 2 - ((z + 0.006) / c) ** 2;
  return 1.56 + b * Math.sqrt(Math.max(0, q));
};

function skepticHair(T: Tagged, head: SDF = skepticSkull()) {
  const h = BI.head;
  const H = SR.hair;
  const TAU = Math.PI * 2;
  // ---- the fringe: a shell of hair over the skull round the sides and back (the bald crown above it),
  //      combed back: real grooves run front to back sweeping down to the nape, the top edge breaks into
  //      lock tips, it is thickest over the back of the head and feathers out at the temples and sideburns
  const earL = ellipsoid([0.098, 1.522, -0.01], [0.021, 0.038, 0.029]);
  const earR = ellipsoid([-0.098, 1.522, -0.01], [0.021, 0.038, 0.029]);
  const fringe = sdf((x, y, z) => {
    const sk = head(x, y, z);
    if (sk > 0.03) return sk - 0.014;
    const ang = Math.atan2(x, -z);
    const top = 1.604 - (0.03 * Math.max(0, z + 0.02)) / 0.1 + 0.0035 * Math.sin(ang * 11 + 0.6) * Math.min(1, Math.abs(ang) * 2);
    const up = Math.max(0, Math.min(1, (top - y) / 0.03));
    const low = Math.max(0, Math.min(1, (y - 1.488) / 0.026));
    const back = 0.55 + 0.45 * Math.max(0, Math.min(1, -z / 0.08));
    // grooves of uneven depth and spacing (a comb through oiled hair, not a lathe)
    const nz = vnoise3(x * 90, y * 40, z * 90);
    const ph = ((y - 1.5) * 0.8 - 0.35 * Math.abs(x) + 0.25 * z) * (TAU / 0.0046) + 2.2 * nz;
    const groove = 0.00055 * (0.45 + 0.75 * vnoise3(x * 160 + 7, y * 60, z * 160)) * (Math.sin(ph) + 0.35 * Math.sin(ph * 2.3 + 1.1));
    const vol = 0.0012 + 0.0098 * Math.sqrt(up) * low * back + groove * Math.min(1, up * 3) * low;
    let d = sk - vol;
    d = smax(d, y - top, 0.005); // up to the lock tips under the bald crown
    d = smax(d, 1.488 - y, 0.004); // down to the sideburns' ends
    d = smax(d, -Math.max(0.03 - z, Math.abs(x) - 0.079), 0.006); // the forehead is clear; only the temples carry hair
    d = smax(d, -earL(x, y, z), 0.004);
    d = smax(d, -earR(x, y, z), 0.004);
    return d;
  }, [
    [-0.12, 1.47, -0.13],
    [0.12, 1.63, 0.07],
  ]);
  T.add(fringe, h, 0.004, H);
  // ---- THE COMB-OVER: seven flat strands lying ON the bald top, combed across from a low part on his left,
  //      each tapering to a point (a shell 1.6 mm over the skull, cut into strands)
  const comb = sdf((x, y, z) => {
    const sk = head(x, y, z);
    if (sk > 0.02) return sk - 0.004;
    const u = (0.082 - x) / 0.164;
    if (u < -0.04 || u > 1.04) return Math.max(Math.abs(sk - 0.0016) - 0.0013, (Math.abs(u - 0.5) - 0.54) * 0.164);
    let dz = 1e9;
    let w = 0;
    for (let k = 0; k < 7; k++) {
      const zk = 0.056 - k * 0.0142 + 0.0045 * Math.sin(u * 3 + k * 1.3) - 0.014 * u * u;
      const e = Math.abs(z - zk);
      if (e < dz) {
        dz = e;
        // wide flat strands that thin toward their ends but stay blunt
        w = (0.0056 + (k === 0 ? 0.0014 : 0)) * (0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u * 1.03)))), 0.6));
      }
    }
    const shell = Math.abs(sk - 0.0015) - 0.0011;
    return smax(shell, dz - w, 0.0012);
  }, [
    [-0.1, 1.6, -0.1],
    [0.1, 1.67, 0.08],
  ]);
  T.add(comb, h, 0.0015, H);
}

/** the skeptic's body: the tweed suit (jacket, lapels, trousers), the shirt, the bow tie, the shoes */
function skepticBody(T: Tagged, part: 'upper' | 'legs' = 'upper') {
  if (part === 'legs') return skepticLegs(T);
  const S = SR.skin;
  const TW = SR.tweed;
  const SH = SR.shirt;
  // ---- the thick neck
  T.add(cone([0, 1.3, -0.016], [0, 1.375, -0.013], 0.062, 0.06), BI.neck, 0.012, S);
  T.add(cone([0, 1.375, -0.013], [0, 1.442, -0.01], 0.06, 0.058), BI.head, 0.012, S); // the top of the neck turns with the head
  // ---- the jacket's body: a barrel chest over a comfortable paunch, padded square shoulders
  const chest = ellipsoid([0, 1.17, 0.0], [0.198, 0.152, 0.134]);
  const belly = ellipsoid([0, 1.0, 0.028], [0.184, 0.14, 0.148]);
  const torso = (x: number, y: number, z: number) => smin(chest(x, y, z), belly(x, y, z), 0.06);
  T.add(chest, BI.chest, 0.04, TW);
  T.add(belly, BI.spine, 0.06, TW);
  for (const s of [1, -1]) {
    T.add(cone([0, 1.335, -0.025], [s * 0.2, 1.3, -0.02], 0.055, 0.062), BI.chest, 0.04, TW); // shoulder line
    T.add(placed(ellipsoid([0, 0, 0], [0.062, 0.044, 0.072]), [s * 0.198, 1.298, -0.02], new THREE.Euler(0, 0, s * 0.12)), s > 0 ? BI.upperL : BI.upperR, 0.03, TW); // the pad
  }
  // the jacket's skirt over the hips, cut level, a lip over the trousers
  T.add(cut(ellipsoid([0, 0.9, 0.01], [0.182, 0.11, 0.14]), [0, 0.8, 0], [0, -1, 0], 0.003), BI.hips, 0.04, TW);
  // ---- the shirt front in the V between the lapels, the lapels themselves, buttons, pockets
  const hf = heightField(torso, -0.16, 0.16, 0.85, 1.36, 56);
  const vPoly: [number, number][] = [
    [0.0, 1.085],
    [0.034, 1.2],
    [0.058, 1.33],
    [0.0, 1.36],
    [-0.058, 1.33],
    [-0.034, 1.2],
  ];
  const vp = poly2(vPoly);
  T.sub(sdf((x, y, z) => Math.max(vp(x, y), hf(x, y) - 0.008 - z), [
    [-0.07, 1.07, -0.2],
    [0.07, 1.37, 0.3],
  ]), 0.002);
  T.add(sdf((x, y, z) => Math.max(vp(x, y) - 0.004, Math.abs(z - (hf(x, y) - 0.0075)) - 0.006), [
    [-0.075, 1.07, -0.2],
    [0.075, 1.37, 0.3],
  ]), BI.chest, 0.003, SH);
  for (const s of [1, -1]) {
    // a notched lapel: gorge, notch, the roll down to the top button
    const L: [number, number][] = [
      [0.008, 1.075],
      [0.037, 1.17],
      [0.068, 1.245],
      [0.094, 1.296],
      [0.088, 1.312],
      [0.07, 1.304],
      [0.074, 1.33],
      [0.05, 1.345],
      [0.04, 1.31],
      [0.03, 1.2],
    ].map(([x, y]) => [s * x, y]) as [number, number][];
    T.add(onSurface(s > 0 ? L : L.slice().reverse(), hf, 0.004, -0.0005), BI.chest, 0.0015, TW);
    // the hip pocket flap
    T.add(onSurface([[s * 0.07, 0.905], [s * 0.15, 0.905], [s * 0.152, 0.875], [s * 0.068, 0.875]].map((p) => p as [number, number]) as [number, number][], hf, 0.003, 0), BI.spine, 0.0015, TW);
  }
  // the breast pocket and its red silk square
  T.add(onSurface([[0.08, 1.215], [0.135, 1.22], [0.135, 1.212], [0.08, 1.207]], hf, 0.0025, 0), BI.chest, 0.001, TW);
  T.add(sdf((x, y, z) => {
    const p = poly2([
      [0.088, 1.215],
      [0.098, 1.238],
      [0.11, 1.222],
      [0.12, 1.241],
      [0.129, 1.215],
    ])(x, y);
    return Math.max(p, Math.abs(z - hf(x, y) - 0.003) - 0.002);
  }, [
    [0.08, 1.2, -0.2],
    [0.14, 1.25, 0.3],
  ]), BI.chest, 0.0015, SR.bowtie);
  // two horn buttons where the jacket closes
  for (const y of [1.048, 0.968]) T.add(placed(cone([0, 0, -0.002], [0, 0, 0.002], 0.0085, 0.0082), [0.004, y, hf(0.004, y) + 0.003], new THREE.Euler(Math.PI / 2, 0, 0)), BI.spine, 0.0015, SR.hair);
  // ---- the shirt collar, and the red bow tie
  T.add(placed(torus([0, 0, 0], 0.061, 0.0105), [0, 1.348, -0.012], new THREE.Euler(0.42, 0, 0)), BI.neck, 0.004, SH);
  // THE BOW TIE: a crisp butterfly in deep red silk: two wings pinched into a knot, each wing flaring out to
  // a notched end with a fold across it (two lobes), the wings tipped back a touch round the collar
  const tie: V3 = [0, 1.329, 0.0855];
  T.add(box(tie, [0.0068, 0.0085, 0.0055], 0.0035), BI.neck, 0.0015, SR.bowtie); // the knot
  for (const s of [1, -1]) {
    const wing2 = poly2([
      [0.004, -0.0062],
      [0.017, -0.0105],
      [0.031, -0.0168],
      [0.0375, -0.0158],
      [0.0345, -0.0045],
      [0.0322, 0.0],
      [0.0345, 0.0045],
      [0.0375, 0.0158],
      [0.031, 0.0168],
      [0.017, 0.0105],
      [0.004, 0.0062],
    ]);
    const wing = sdf((x, y, z) => {
      const lx = s * (x - tie[0]);
      const ly = y - tie[1];
      // thicker toward the outer end, the fold dips across the middle of each wing
      const th = 0.0022 + 0.0016 * Math.min(1, lx / 0.03) - 0.0012 * Math.exp(-((ly / 0.0022) ** 2)) * Math.min(1, lx / 0.012);
      const zc = tie[2] - 0.0035 - 0.07 * Math.max(0, lx - 0.005) ** 2 * 40;
      const d2 = wing2(lx, ly) + 0.0009;
      const dz = Math.abs(z - zc) - th + 0.0009;
      return Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - 0.0009;
    }, [
      [s > 0 ? tie[0] : tie[0] - 0.04, tie[1] - 0.02, tie[2] - 0.02],
      [s > 0 ? tie[0] + 0.04 : tie[0], tie[1] + 0.02, tie[2] + 0.008],
    ]);
    T.add(wing, BI.neck, 0.0016, SR.bowtie);
  }
}

/** the skeptic's sleeves and cuffs: their own piece (crossed arms never weld to his jacket) */
function skepticArms(T: Tagged) {
  const TW = SR.tweed;
  const SH = SR.shirt;
  // ---- the sleeves, the shirt cuffs
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * 0.205;
    T.add(cone([x, 1.29, -0.02], [x, 1.03, -0.022], 0.06, 0.05), up, 0.012, TW);
    T.add(sphere([x, 1.03, -0.024], 0.05), fo, 0.012, TW);
    T.add(cut(cone([x, 1.03, -0.022], [x, 0.81, -0.01], 0.05, 0.0445), [x, 0.818, 0], [0, -1, 0], 0.002), fo, 0.012, TW);
    T.sub(placed(torus([0, 0, 0], 0.046, 0.002), [x, 0.835, -0.012], new THREE.Euler()), 0.002); // the sleeve's hem line
    T.add(cone([x, 0.828, -0.011], [x, 0.806, -0.008], 0.0345, 0.034), fo, 0.002, SH); // the cuff
  }
}

/** the trousers (pressed creases) and the brown brogues: a separate, coarser piece (mostly behind the podium) */
function skepticLegs(T: Tagged) {
  const TW = SR.tweed;
  T.add(ellipsoid([0, 0.86, 0.0], [0.17, 0.1, 0.13]), BI.hips, 0.04, TW); // the seat (under the jacket)
  for (const s of [1, -1]) {
    const th = s > 0 ? BI.thighL : BI.thighR;
    const sh = s > 0 ? BI.shinL : BI.shinR;
    const x = s * 0.1;
    T.add(cone([x, 0.83, 0.0], [x, 0.432, 0.006], 0.082, 0.062), th, 0.02, TW);
    T.add(cone([x, 0.432, 0.006], [x, 0.065, -0.004], 0.062, 0.056), sh, 0.01, TW);
    T.add(chain([[x, 0.8, 0.077], [x, 0.43, 0.067], [x, 0.09, 0.057]], [0.0018, 0.0018, 0.0018], 0.002), th, 0.003, TW); // the crease
    T.add(ellipsoid([x, 0.034, 0.056], [0.049, 0.034, 0.108]), sh, 0.01, SR.hair); // the toe box
    T.add(ellipsoid([x, 0.042, -0.012], [0.046, 0.04, 0.06]), sh, 0.01, SR.hair); // the heel
    T.add(box([x, 0.007, 0.034], [0.054, 0.007, 0.142], 0.005), sh, 0.004, SR.hair); // the sole
  }
}

// ====================================================================== eyelids, brows, glasses
/** an eyelid shell in EYE-LOCAL space (eye centre at the origin, +Z forward), drawn CLOSED-ish: the upper lid
 *  covers y > 0 of the front hemisphere; the lower lid y < 0. The left eye; the right mirrors. */
function lidSculpt(T: Tagged, kind: Kind, upper: boolean) {
  const E = EYES[kind];
  const R = upper ? E.lid : E.r + 0.0011;
  const th = upper ? 0.0011 : 0.0009;
  // the lids have their own palette (LID_REGIONS): 0 skin, 1 eyeshadow, 2 liner
  const reg = kind === 'hostess' && upper ? 1 : 0;
  const shell = sdf((x, y, z) => {
    const r = Math.hypot(x, y, z);
    let d = Math.abs(r - R) - th / 2;
    d = smax(d, upper ? -y : y, 0.0006);
    d = smax(d, -z - 0.006, 0.002);
    return d;
  }, [
    [-R - 0.004, -R - 0.004, -R],
    [R + 0.004, R + 0.004, R + 0.004],
  ]);
  T.add(shell, BI.head, 0.0006, reg);
  // the lid's rim: a rolled edge along the cut (the lash line)
  const rimReg = kind === 'hostess' ? 2 : 0;
  T.add(placed(torus([0, 0, 0], R + 0.0003, upper ? (kind === 'hostess' ? 0.0015 : 0.0011) : 0.0008), [0, 0, 0], new THREE.Euler(0, 0, 0)), BI.head, 0.0005, rimReg);
  if (kind === 'hostess' && upper) {
    // false lashes: a curled flange off the rim, flicked longer toward the outer corner, notched into clumps
    const lash = sdf((x, y, z) => {
      if (z < -0.003) return 0.01;
      const r = Math.hypot(x, z);
      const ang = Math.atan2(x, z);
      const len = 0.0038 + 0.0026 * Math.max(0, x / R);
      const curl = (r - R) / len;
      const yc = -0.0005 - 0.0035 * Math.max(0, Math.min(1, curl)) ** 2;
      const dr = Math.max(R - r, r - R - len);
      const dy = Math.abs(y - yc) - 0.00035;
      const notch = 0.00028 * Math.sin(ang * 140);
      return Math.max(dr, dy) + Math.max(0, notch);
    }, [
      [-R - 0.008, -0.008, -0.004],
      [R + 0.008, 0.002, R + 0.008],
    ]);
    T.add(lash, BI.head, 0.0004, 2);
  }
}

/** a brow in brow-local space (centred at the origin, the arch along x, outer end at +x) */
function browSculpt(T: Tagged, kind: Kind) {
  const reg = kind === 'hostess' ? HR.liner : SR.hair;
  if (kind === 'hostess') {
    // a fine pencilled arch, high toward the outer third
    const pts: V3[] = [];
    const rr: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = -0.017 + u * 0.036;
      pts.push([x, 0.0052 * Math.sin(Math.PI * Math.min(1, u * 1.25)) - 0.003 * u * u, -0.006 * u * u]);
      rr.push(0.0016 * (1 - 0.55 * u) + 0.00045);
    }
    T.add(chain(pts, rr, 0.001), BI.head, 0.001, reg);
  } else {
    // a bushy, level, slightly frowning brow
    const pts: V3[] = [];
    const rr: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const x = -0.02 + u * 0.042;
      pts.push([x, 0.0016 * Math.sin(Math.PI * u) - 0.0022 * u, -0.0075 * u * u]);
      rr.push(0.0042 * (1 - 0.3 * u));
    }
    T.add(chain(pts, rr, 0.002), BI.head, 0.002, reg);
  }
}

/** the skeptic's horn-rimmed glasses in HEAD figure space: thick top bars, rounded-square rims, a keyhole
 *  bridge, temples back to the ears. Lenses are separate (LENS). */
export const LENS = { c: [0.0405, 1.5345, 0.1175] as V3, w: 0.052, h: 0.038, r: 0.011 };
function glassesSculpt(T: Tagged) {
  const L = LENS;
  const rr2 = (x: number, y: number, hx: number, hy: number, r: number) => {
    const qx = Math.abs(x) - hx + r;
    const qy = Math.abs(y) - hy + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
  for (const s of [1, -1]) {
    const cx = s * L.c[0];
    const rim = sdf((x, y, z) => {
      const lx = x - cx;
      const ly = y - L.c[1];
      const zc = L.c[2] - 0.006 * (lx * s) / 0.03 * 0.3;
      const d2o = rr2(lx, ly - 0.0012, L.w / 2 + 0.0058, L.h / 2 + 0.0062 + 0.0012, L.r + 0.005);
      const d2i = rr2(lx, ly, L.w / 2, L.h / 2, L.r);
      const ring = Math.max(d2o, -d2i);
      const dz = Math.abs(z - zc) - 0.0034;
      return Math.min(Math.max(ring, dz), 0) + Math.hypot(Math.max(ring, 0), Math.max(dz, 0)) - 0.0008;
    }, [
      [cx - 0.045, L.c[1] - 0.035, L.c[2] - 0.02],
      [cx + 0.045, L.c[1] + 0.035, L.c[2] + 0.02],
    ]);
    T.add(rim, BI.head, 0.002, 0);
    // the hinge block at the outer top corner, and the temple running back to the ear
    T.add(box([s * (L.c[0] + L.w / 2 + 0.006), L.c[1] + 0.012, L.c[2] - 0.004], [0.004, 0.005, 0.006], 0.0015), BI.head, 0.002, 0);
    T.add(chain([[s * (L.c[0] + L.w / 2 + 0.008), L.c[1] + 0.012, L.c[2] - 0.008], [s * 0.098, L.c[1] + 0.008, 0.04], [s * 0.103, L.c[1] + 0.004, -0.008], [s * 0.1, L.c[1] - 0.012, -0.03]], [0.0024, 0.0022, 0.0022, 0.002], 0.002), BI.head, 0.002, 0);
  }
  // the keyhole bridge
  T.add(chain([[L.c[0] - L.w / 2 - 0.002, L.c[1] + 0.009, L.c[2]], [0.006, L.c[1] + 0.013, L.c[2] + 0.002], [-0.006, L.c[1] + 0.013, L.c[2] + 0.002], [-L.c[0] + L.w / 2 + 0.002, L.c[1] + 0.009, L.c[2]]], [0.0032, 0.003, 0.003, 0.0032], 0.002), BI.head, 0.002, 0);
}

// ====================================================================== pieces
export interface GeoData {
  attrs: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
  ms: number;
}

export const PIECES: Record<Kind, string[]> = {
  hostess: ['body', 'arms', 'head', 'hair', 'skirt', 'lidU', 'lidD', 'brow', ...MOUTH_SHAPES.map((m) => `mouth:${m}`)],
  skeptic: ['body', 'arms', 'legs', 'head', 'hair', 'glasses', 'lidU', 'lidD', 'brow', ...MOUTH_SHAPES.map((m) => `mouth:${m}`)],
};

/** mesh cell sizes (m) per piece kind: finer where the camera gets close */
export const CELL = { body: 0.0029, legs: 0.0042, head: 0.00105, hair: 0.002, hairS: 0.0011, lid: 0.0005, brow: 0.00045, glasses: 0.0007 };
/** this module's URL (it changes when the sculpts are edited): the page-wide geometry cache keys on it */
export const SCULPT_KEY = import.meta.url;

/**
 * a sculpt with finer field bins. margin: every primitive's culling box grows by this much; it must be at
 * least the largest blend radius used AFTER it (pieces-sculpt culls a primitive by its own blend only, so a
 * later wide blend would otherwise see it drop out at a bin boundary: a ridge in the surface)
 */
function tagged(min: V3, max: V3, bin = 0.011, margin = 0) {
  const T = new Tagged(min, max, margin);
  (T.S as unknown as { binS: number }).binS = bin;
  return T;
}

function toData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const [name, a] of Object.entries(g.attributes)) attrs[name] = { array: a.array as Float32Array, itemSize: a.itemSize };
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms };
}

/** (dev/test) a piece's raw field with a given culling margin: { f, min, max } (not the mouth cross-fade) */
export function fieldFor(kind: Kind, piece: string, margin: number) {
  const H = kind === 'hostess';
  let T: Tagged;
  if (piece === 'head' || piece.startsWith('mouth:')) {
    T = tagged(H ? [-0.105, 1.47, -0.13] : [-0.13, 1.35, -0.16], H ? [0.105, 1.77, 0.13] : [0.13, 1.68, 0.15], 0.011, margin);
    (H ? hostessFace : skepticFace)(T, piece === 'head' ? null : MOUTHS[kind][piece.slice(6) as MouthName]);
  } else if (piece === 'hair') {
    T = tagged(H ? [-0.145, 1.55, -0.18] : [-0.13, 1.47, -0.14], H ? [0.145, 2.02, 0.13] : [0.13, 1.68, 0.1], 0.015, margin);
    (H ? hostessHair : skepticHair)(T);
  } else {
    T = tagged(H ? [-0.24, 0.84, -0.14] : [-0.3, 0.74, -0.2], H ? [0.24, 1.56, 0.13] : [0.3, 1.46, 0.22], 0.03, margin);
    if (H) hostessBody(T);
    else skepticBody(T, 'upper');
  }
  return { f: T.eval, exact: (x: number, y: number, z: number) => T.exact(x, y, z), min: T.S.min, max: T.S.max };
}

/** build one piece (pure; runs in a worker) */
export function buildPiece(kind: Kind, piece: string): GeoData {
  const t0 = performance.now();
  const H = kind === 'hostess';
  if (piece === 'skirt') {
    const s = hostessSkirt();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3));
    g.setIndex(new THREE.BufferAttribute(s.idx, 1));
    g.computeVertexNormals();
    g.setAttribute('ao', new THREE.BufferAttribute(s.ao, 1));
    return toData(g, performance.now() - t0);
  }
  const face = H ? hostessFace : skepticFace;
  const MB = MOUTH_BOX[kind];
  if (piece === 'head' || piece.startsWith('mouth:')) {
    const mouthName = piece === 'head' ? null : (piece.slice(6) as MouthName);
    const T = tagged(H ? [-0.105, 1.47, -0.13] : [-0.13, 1.35, -0.16], H ? [0.105, 1.77, 0.13] : [0.13, 1.68, 0.15]);
    face(T, mouthName ? MOUTHS[kind][mouthName] : null);
    // THE SWAP: the head and every replacement mouth are meshed on one global lattice and split by the mouth
    // box (the head keeps what's outside, a mouth what's inside). Their fields agree near the box walls, so
    // their triangles there agree exactly: the swap is watertight with no hidden caps.
    const boxSDF = (x: number, y: number, z: number) => Math.max(Math.abs(x) - MB.x, y - MB.y, MB.z - z);
    const bs = 8 * CELL.head;
    let f = T.eval;
    let g: THREE.BufferGeometry;
    if (mouthName) {
      // inside the box the field cross-fades from the rest head to this mouth over MOUTH_FADE, so at the box
      // walls it IS the head's field (the swap is watertight whatever the mouth does inside)
      const rest = tagged(T.S.min, T.S.max);
      face(rest, null);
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
      g = meshSparse(f, [-MB.x - bs, H ? 1.47 : 1.35, MB.z - bs], [MB.x + bs, MB.y + bs, H ? 0.13 : 0.15], CELL.head, {
        global: true,
        keepTri: (x, y, z) => boxSDF(x, y, z) < 0,
        skipBlock: (x, y, z) => boxSDF(x, y, z) > bs,
      });
    } else {
      // the cranium under the hair is never seen: don't mesh it
      const hair = tagged(T.S.min, T.S.max, 0.015);
      (H ? hostessHair : skepticHair)(hair);
      const fh = hair.eval;
      g = meshSparse(f, T.S.min, T.S.max, CELL.head, {
        global: true,
        keepTri: (x, y, z) => boxSDF(x, y, z) >= 0 && fh(x, y, z) > -0.0025,
        skipBlock: (x, y, z) => boxSDF(x, y, z) < -bs || fh(x, y, z) < -bs * 0.9,
      });
    }
    // occlusion against the whole face (the same on both sides of the box walls); soft, so the creases round the
    // cheek apples don't bracket the mouth as a dark "muzzle" under a high key (0.3 / 0.25 before review round 2)
    bakeAO(g, f, 0.0011, FACE_AO.strength, FACE_AO.floor);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'hair') {
    const head = tagged(H ? [-0.105, 1.47, -0.13] : [-0.13, 1.35, -0.16], H ? [0.105, 1.77, 0.13] : [0.13, 1.68, 0.15]);
    face(head, null);
    const fh = head.eval;
    const T = tagged(H ? [-0.145, 1.55, -0.18] : [-0.13, 1.47, -0.14], H ? [0.145, 2.02, 0.13] : [0.13, 1.68, 0.1], 0.015);
    (H ? hostessHair : skepticHair)(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, H ? CELL.hair : CELL.hairS, { keepTri: (x, y, z) => fh(x, y, z) > -0.001 });
    // occlusion against the head too (the hair darkens where it meets the skin)
    const fa = T.eval;
    bakeAO(g, (x, y, z) => Math.min(fa(x, y, z), fh(x, y, z)), 0.0018, 0.28, 0.3);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'arms') {
    const T = tagged(H ? [-0.215, 0.85, -0.06] : [-0.27, 0.78, -0.08], H ? [0.215, 1.44, 0.03] : [0.27, 1.35, 0.04], 0.03);
    (H ? hostessArms : skepticArms)(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.body);
    bakeAO(g, T.eval, 0.003, 0.32, 0.25);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, 0.006);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'body' || piece === 'legs') {
    const legs = piece === 'legs';
    const T = tagged(H ? [-0.24, 0.84, -0.14] : legs ? [-0.2, -0.01, -0.16] : [-0.3, 0.74, -0.2], H ? [0.24, 1.56, 0.13] : legs ? [0.2, 0.97, 0.22] : [0.3, 1.46, 0.22], 0.03);
    if (H) hostessBody(T);
    else skepticBody(T, legs ? 'legs' : 'upper');
    const g = meshSparse(T.eval, T.S.min, T.S.max, legs ? CELL.legs : CELL.body);
    bakeAO(g, T.eval, 0.003, 0.32, 0.25);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, legs || !H ? 0.012 : 0.006);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'lidU' || piece === 'lidD') {
    const R = EYES[kind].lid + 0.01;
    const T = tagged([-R, -R, -R], [R, R, R]);
    lidSculpt(T, kind, piece === 'lidU');
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.lid);
    bakeAO(g, T.eval, 0.0004, 0.2, 0.4);
    bakeRegions(g, T, 0.002);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'brow') {
    const T = tagged([-0.03, -0.012, -0.015], [0.03, 0.012, 0.008]);
    browSculpt(T, kind);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.brow);
    bakeAO(g, T.eval, 0.0005, 0.2, 0.5);
    bakeRegions(g, T, 0.002);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'glasses') {
    const T = tagged([-0.115, 1.49, -0.04], [0.115, 1.58, 0.135]);
    glassesSculpt(T);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.glasses);
    bakeAO(g, T.eval, 0.0008, 0.2, 0.4);
    bakeRegions(g, T, 0.002);
    return toData(g, performance.now() - t0);
  }
  throw new Error(`unknown puppet piece ${piece}`);
}

void mirX;
void rotAbout;
void inside;
void offset;
void lathe;
