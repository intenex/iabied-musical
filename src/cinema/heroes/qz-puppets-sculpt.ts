import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, xform, smin, smax, type SDF, type V3 } from './pieces-sculpt.ts';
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

export const MOUTH_SHAPES = ['closed', 'A', 'E', 'O', 'F', 'smile', 'grim'] as const;
export type MouthName = (typeof MOUTH_SHAPES)[number];

interface MouthP {
  /** jaw drop (rad), lip opening 0..1, width ×, corners up (+) / down (−), pucker 0..1, teeth showing, lower lip tucked (F) */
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
/** the replacement mouths, per puppet */
export const MOUTHS: Record<Kind, Record<MouthName, MouthP>> = {
  hostess: {
    closed: MP({ smile: 0.25 }),
    A: MP({ jaw: 0.105, open: 1, w: 0.94, smile: 0.25, teethU: 0.9, teethL: 0.5 }),
    E: MP({ jaw: 0.04, open: 0.55, w: 1.12, smile: 0.55, teethU: 1, teethL: 0.9 }),
    O: MP({ jaw: 0.07, open: 0.7, w: 0.62, pucker: 1, teethU: 0.4, teethL: 0.3 }),
    F: MP({ jaw: 0.015, open: 0.25, w: 1.02, smile: 0.15, tuck: 1, teethU: 1 }),
    smile: MP({ jaw: 0.02, open: 0.32, w: 1.16, smile: 1, teethU: 1, teethL: 0.35 }),
    grim: MP({ w: 0.95, smile: -0.4 }),
  },
  skeptic: {
    closed: MP({ smile: -0.15 }),
    A: MP({ jaw: 0.095, open: 1, w: 0.95, smile: -0.1, teethU: 0.8, teethL: 0.5 }),
    E: MP({ jaw: 0.035, open: 0.55, w: 1.1, smile: 0.2, teethU: 1, teethL: 0.9 }),
    O: MP({ jaw: 0.065, open: 0.7, w: 0.66, pucker: 1, teethU: 0.3, teethL: 0.3 }),
    F: MP({ jaw: 0.015, open: 0.25, w: 1.0, tuck: 1, teethU: 1 }),
    smile: MP({ jaw: 0.012, open: 0.2, w: 1.12, smile: 0.85, teethU: 0.9 }),
    grim: MP({ w: 0.92, smile: -0.85 }),
  },
};

/** the box each replacement mouth lives in (figure space): |x| < x, y < y, z > z */
export const MOUTH_BOX: Record<Kind, { x: number; y: number; z: number }> = {
  hostess: { x: 0.075, y: 1.574, z: 0.012 },
  skeptic: { x: 0.118, y: 1.466, z: 0.018 },
};
/** how far inside the mouth box the field fades from the rest head to the mouth (m) */
const MOUTH_FADE = 0.012;
/** where the visible replacement-face seam runs (figure y), and how far forward it shows */
export const SEAM: Record<Kind, { y: number; z: number }> = {
  hostess: { y: 1.5985, z: 0.03 },
  skeptic: { y: 1.506, z: 0.04 },
};

/** eyes: centre (left eye; the right mirrors), eyeball radius; lid radii; brow centre */
export const EYES: Record<Kind, { c: V3; r: number; lid: number; brow: V3; jawHinge: V3 }> = {
  hostess: { c: [0.034, 1.626, 0.0735], r: 0.0172, lid: 0.0191, brow: [0.035, 1.6555, 0.0905], jawHinge: [0, 1.592, -0.012] },
  skeptic: { c: [0.04, 1.535, 0.0855], r: 0.0158, lid: 0.0176, brow: [0.041, 1.5775, 0.1035], jawHinge: [0, 1.5, -0.015] },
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
  // the moving lower face (chin, the front of the jaw) comes from the caller, in jaw space; the soft
  // parts between it and the static cheeks follow it halfway (no dummy-jaw lines)
  jawPrims(jawM, halfM);
  const hw = F.hw * m.w * (1 - 0.3 * m.pucker);
  const N = 11;
  const up: V3[] = [];
  const lo: V3[] = [];
  const ru: number[] = [];
  const rl: number[] = [];
  const jawV = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const u = -1 + (2 * i) / (N - 1);
    const x = u * hw;
    const zc = F.mz - (x * x) / (2 * F.curve) + m.pucker * 0.006 * (1 - u * u);
    const bow = 0.0011 * Math.exp(-(((Math.abs(u) - 0.3) / 0.17) ** 2)) - 0.0005 * Math.exp(-((u / 0.1) ** 2));
    const yu = F.my + 0.0026 + m.open * 0.0042 * (1 - u * u) + m.smile * 0.0046 * u * u + bow;
    const rU = (F.ru * (0.55 + 0.45 * (1 - u * u))) * (1 - 0.55 * u ** 6) + 0.0006;
    up.push([x, yu, zc - rU * 0.9]);
    ru.push(rU);
    let yl = F.my - 0.003 - m.open * 0.0085 * Math.pow(1 - u * u, 0.7) + m.smile * 0.0042 * u * u + m.tuck * 0.0034;
    const rL = (F.rl * (0.55 + 0.45 * (1 - u * u))) * (1 - 0.55 * u ** 6) + 0.0006;
    const zl = zc - 0.0008 - m.tuck * 0.0045;
    jawV.set(x, yl, zl - rL * 0.9).applyMatrix4(jawM);
    lo.push([jawV.x, jawV.y, jawV.z]);
    rl.push(rL);
    yl = jawV.y;
  }
  const yu0 = up[(N - 1) / 2][1];
  const yl0 = lo[(N - 1) / 2][1];
  // the opening between the lips
  if (m.open > 0.05 || m.jaw > 0.02) {
    const cy = (yu0 + yl0) / 2;
    const ry = Math.max(0.0012, (yu0 - yl0) / 2 - 0.0012);
    T.sub(ellipsoid([0, cy, F.mz - 0.006], [hw * 0.74, ry, 0.022]), 0.0025);
    // inside: the dark of the mouth, the teeth, the tongue
    T.add(ellipsoid([0, cy, F.mz - 0.021], [hw * 0.8, Math.max(ry * 1.4, 0.006), 0.008]), head, 0.004, R.inner);
    if (m.teethU > 0) T.add(ellipsoid([0, yu0 - 0.0026, F.mz - 0.0068], [hw * 0.74, 0.0032 * m.teethU, 0.0055]), head, 0.0012, R.teeth);
    if (m.teethL > 0) {
      const tl = new THREE.Vector3(0, yl0 + 0.0022, F.mz - 0.0075);
      T.add(xform(ellipsoid([0, 0, 0], [hw * 0.66, 0.0026 * m.teethL, 0.005]), M4().makeTranslation(tl.x, tl.y, tl.z)), head, 0.0012, R.teeth);
    }
    T.add(xform(ellipsoid([0, -0.002, -0.012], [hw * 0.62, 0.004, 0.01]), jawM.clone().multiply(M4().makeTranslation(0, yl0 + 0.0, F.mz))), head, 0.003, R.inner);
  }
  // the lips: an upper and a lower roll (crisp lip line: a small blend into the face)
  T.add(chain(up, ru, 0.0018), head, 0.003, R.lips);
  T.add(chain(lo, rl, 0.0018), head, 0.003, R.lips);
  // the corners: a soft dimple that deepens with the smile
  for (const s of [1, -1]) T.sub(sphere([s * (hw + 0.0016), F.my + m.smile * 0.004, F.mz - 0.0045 - (hw * hw) / (2 * F.curve)], 0.0011 + Math.max(0, m.smile) * 0.0007), 0.0018);
}

// ====================================================================== THE HOSTESS
const HR = { skin: 0, gown: 1, glove: 2, hair: 3, lips: 4, liner: 5, inner: 6, teeth: 7 };

/** the hostess's face: the static head, and (with a mouth) the lower face prims in jaw space */
function hostessFace(T: Tagged, mouth: MouthP | null) {
  const h = BI.head;
  const S = HR.skin;
  const E = EYES.hostess;
  // ---- the skull: a high oval cranium, a rounded back of the head, a smooth high forehead
  T.add(ellipsoid([0, 1.648, -0.004], [0.082, 0.097, 0.096]), h, 0.01, S);
  T.add(sphere([0, 1.633, -0.03], 0.077), h, 0.02, S);
  T.add(ellipsoid([0, 1.672, 0.031], [0.069, 0.05, 0.062]), h, 0.02, S);
  // ---- the face: a heart shape, high cheekbones, soft full cheeks
  T.add(ellipsoid([0, 1.6, 0.036], [0.06, 0.062, 0.066]), h, 0.02, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.045, 1.609, 0.058], 0.022), h, 0.022, S); // cheekbone
    T.add(sphere([s * 0.035, 1.58, 0.057], 0.023), h, 0.028, S); // cheek
    T.add(cone([s * 0.06, 1.58, -0.008], [s * 0.044, 1.536, 0.036], 0.016, 0.0145), h, 0.02, S); // the back of the jaw (static)
  }
  T.add(ellipsoid([0, 1.565, 0.077], [0.03, 0.017, 0.019]), h, 0.016, S); // the mound over the upper lip
  // ---- the moving lower face (the chin, the front of the jaw): rest pose for the head piece, jaw space for a mouth
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    for (const s of [1, -1]) T.add(xform(cone([s * 0.037, 1.53, 0.055], [s * 0.011, 1.511, 0.071], 0.0142, 0.014), jaw), h, 0.028, S); // the front of the jaw
    for (const s of [1, -1]) T.add(xform(sphere([s * 0.039, 1.549, 0.049], 0.012), half), h, 0.024, S); // the soft cheek below the mouth corner
    T.add(xform(ellipsoid([0, 1.517, 0.074], [0.0178, 0.0165, 0.016]), jaw), h, 0.016, S); // a small, neat, pointed chin
    T.add(xform(ellipsoid([0, 1.513, 0.056], [0.028, 0.013, 0.019]), jaw), h, 0.022, S); // under the chin
    T.add(xform(ellipsoid([0, 1.512, 0.033], [0.03, 0.014, 0.022]), half), h, 0.026, S); // under the jaw, toward the throat
    T.add(xform(ellipsoid([0, 1.537, 0.084], [0.022, 0.012, 0.012]), jaw), h, 0.016, S); // below the lower lip
  };
  // ---- the eyes: sockets for the separate eyeballs and lids; a soft brow ridge
  for (const s of [1, -1]) {
    T.sub(placed(ellipsoid([0, 0, 0], [0.0218, 0.0152, 0.02]), [s * E.c[0], E.c[1] + 0.0008, 0.0866], new THREE.Euler(0, s * 0.15, s * 0.14)), 0.006); // an almond opening, the outer corner lifted
    T.add(ellipsoid([s * 0.035, 1.6515, 0.0815], [0.025, 0.0068, 0.0108]), h, 0.012, S);
  }
  // ---- the nose: a slim bridge, a small upturned tip, neat wings, nostrils
  T.add(cone([0, 1.633, 0.0905], [0, 1.597, 0.1048], 0.0054, 0.0071), h, 0.008, S);
  T.add(sphere([0, 1.5935, 0.1072], 0.0087), h, 0.006, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0094, 1.5845, 0.0975], 0.0066), h, 0.006, S);
    T.sub(ellipsoid([s * 0.0052, 1.5812, 0.1005], [0.0026, 0.0014, 0.0034]), 0.0018);
  }
  T.sub(ellipsoid([0, 1.568, 0.0958], [0.0028, 0.0065, 0.0016]), 0.002); // the philtrum
  // ---- the ears, with a hint of the bowl; the lobes carry the earrings
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.0105, 0.026, 0.016]), [s * 0.08, 1.614, -0.008], new THREE.Euler(0, s * 0.3, s * 0.05)), h, 0.006, S);
    T.sub(sphere([s * 0.087, 1.611, -0.004], 0.0088), 0.004);
    T.add(sphere([s * 0.0815, 1.5915, -0.0045], 0.0068), h, 0.004, S);
  }
  // ---- the neck stub (the body's neck carries on below)
  T.add(cone([0, 1.505, -0.02], [0, 1.565, -0.012], 0.034, 0.038), h, 0.02, S);
  if (mouth) addMouth(T, { my: 1.5528, mz: 0.0952, hw: 0.0212, curve: 0.034, ru: 0.0046, rl: 0.0057, hinge: E.jawHinge }, mouth, { lips: HR.lips, inner: HR.inner, teeth: HR.teeth }, h, jawPrims);
  else jawPrims(M4(), M4());
}

function hostessHair(T: Tagged, head: SDF) {
  const h = BI.head;
  const H = HR.hair;
  // ---- the cap: the head itself grown by a few mm (so it hugs the skull), cut at the hairline: high at the
  //      forehead, down past the temples to the sideburns, low at the nape
  const cap = sdf((x, y, z) => {
    const front = Math.max(0, Math.min(1, (z + 0.06) / 0.15));
    const side = Math.max(0, Math.min(1, (Math.abs(x) - 0.03) / 0.05));
    const yh = 1.582 + (1.708 - 0.06 * side * side - 1.582) * front;
    return smax(head(x, y, z) - 0.0068, (yh - y) * 0.8, 0.005);
  }, [
    [-0.1, 1.55, -0.12],
    [0.1, 1.77, 0.12],
  ]);
  T.add(cap, h, 0.006, H);
  // ---- swept up from the temples into the hive
  for (const s of [1, -1]) T.add(placed(ellipsoid([0, 0, 0], [0.026, 0.055, 0.066]), [s * 0.068, 1.695, -0.01], new THREE.Euler(0.1, 0, -s * 0.24)), h, 0.04, H);
  // ---- THE BEEHIVE: a tall egg rising from the crown, leaning back a touch, rounded on top
  T.add(placed(ellipsoid([0, 0, 0], [0.087, 0.128, 0.097]), [0, 1.828, -0.032], new THREE.Euler(-0.12, 0, 0)), h, 0.07, H);
  T.add(sphere([0, 1.915, -0.044], 0.067), h, 0.045, H);
  // ---- the teased layers: two shallow tucks round the hive
    T.sub(placed(torus([0, 0, 0], 0.074, 0.0026), [0, 1.875, -0.036], new THREE.Euler(-0.14, 0, 0.05)), 0.009);
  // ---- the side-swept fringe: a full roll across the forehead from her left to her right
  T.add(chain([[0.066, 1.712, 0.058], [0.034, 1.73, 0.083], [-0.006, 1.727, 0.0925], [-0.044, 1.712, 0.083], [-0.071, 1.694, 0.052]], [0.016, 0.0205, 0.021, 0.0175, 0.012], 0.01), h, 0.009, H);
  // ---- a black velvet bow at the back of the hive
  const bc: V3 = [0, 1.75, -0.108];
  for (const s of [1, -1]) T.add(placed(ellipsoid([0, 0, 0], [0.026, 0.016, 0.009]), [bc[0] + s * 0.024, bc[1] + 0.004, bc[2] - 0.004], new THREE.Euler(0.2, s * 0.35, s * 0.25)), h, 0.004, HR.liner);
  T.add(sphere(bc, 0.009), h, 0.003, HR.liner);
}

function hostessBody(T: Tagged) {
  const S = HR.skin;
  const G = HR.gown;
  const GL = HR.glove;
  // ---- the neck: long and slim, the two neck muscles framing the throat
  T.add(cone([0, 1.4, -0.014], [0, 1.475, -0.011], 0.0425, 0.0402), BI.neck, 0.01, S);
  T.add(cone([0, 1.475, -0.011], [0, 1.548, -0.007], 0.0402, 0.0385), BI.head, 0.012, S); // the top of the neck turns with the head
  T.add(ellipsoid([0, 1.47, 0.012], [0.03, 0.05, 0.026]), BI.neck, 0.015, S);
  for (const s of [1, -1]) T.add(cone([s * 0.034, 1.53, -0.008], [s * 0.009, 1.418, 0.034], 0.0085, 0.008), BI.neck, 0.012, S);
  // ---- shoulders and the upper chest above the neckline (skin), collarbones
  for (const s of [1, -1]) {
    T.add(cone([0, 1.452, -0.02], [s * 0.148, 1.414, -0.018], 0.03, 0.034), BI.chest, 0.03, S); // trapezius
    T.add(sphere([s * 0.163, 1.398, -0.015], 0.0395), s > 0 ? BI.upperL : BI.upperR, 0.02, S); // deltoid
    T.add(cone([s * 0.013, 1.414, 0.054], [s * 0.128, 1.432, 0.003], 0.0048, 0.0052), BI.chest, 0.012, S); // collarbone
  }
  T.add(ellipsoid([0, 1.368, 0.008], [0.124, 0.052, 0.074]), BI.chest, 0.03, S);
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
  // ---- the arms: bare upper arms, long white opera gloves from just above the elbow (a turned cuff)
  for (const s of [1, -1]) {
    const up = s > 0 ? BI.upperL : BI.upperR;
    const fo = s > 0 ? BI.foreL : BI.foreR;
    const x = s * 0.168;
    T.add(cone([x, 1.398, -0.016], [x, 1.225, -0.016], 0.0335, 0.03), up, 0.012, S);
    T.add(cone([x, 1.238, -0.016], [x, 1.13, -0.016], 0.0318, 0.0292), up, 0.004, GL); // the glove's top over the arm
    T.add(torus([x, 1.236, -0.016], 0.0318, 0.0028), up, 0.003, GL); // its turned edge
    T.add(sphere([x, 1.125, -0.018], 0.0285), fo, 0.012, GL); // the elbow
    T.add(cone([x, 1.125, -0.016], [x, 0.89, -0.004], 0.0285, 0.0215), fo, 0.012, GL); // the gloved forearm
    // soft wrinkles where the glove gathers at the wrist
    for (let i = 0; i < 3; i++) T.add(torus([x, 0.905 + i * 0.022, -0.006 - i * 0.002], 0.0225 + i * 0.0012, 0.0016), fo, 0.004, GL);
  }
}

/** the skirt: a sequin column from the hips to the floor, a soft mermaid flare and flutes at the hem (a lathe) */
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

function skepticFace(T: Tagged, mouth: MouthP | null) {
  const h = BI.head;
  const S = SR.skin;
  const E = EYES.skeptic;
  // ---- a big square skull: broad crown, heavy back of the head, a broad sloping forehead
  T.add(ellipsoid([0, 1.558, -0.006], [0.097, 0.1, 0.107]), h, 0.01, S);
  T.add(sphere([0, 1.54, -0.04], 0.084), h, 0.02, S);
  T.add(ellipsoid([0, 1.585, 0.04], [0.085, 0.05, 0.066]), h, 0.02, S);
  // ---- the heavy brow ridge: sober, a little stern
  T.add(ellipsoid([0, 1.557, 0.089], [0.074, 0.012, 0.021]), h, 0.015, S);
  for (const s of [1, -1]) T.add(ellipsoid([s * 0.041, 1.5555, 0.0905], [0.03, 0.011, 0.016]), h, 0.01, S);
  // ---- the face: broad cheeks and heavy jowls, a wide square jaw
  T.add(ellipsoid([0, 1.512, 0.045], [0.08, 0.068, 0.07]), h, 0.02, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.055, 1.523, 0.063], 0.029), h, 0.025, S); // cheekbone
    T.add(sphere([s * 0.058, 1.488, 0.047], 0.032), h, 0.03, S); // jowl
    T.add(cone([s * 0.083, 1.5, -0.012], [s * 0.071, 1.425, 0.025], 0.022, 0.024), h, 0.022, S); // the jaw's square angle
    T.add(ellipsoid([s * 0.04, 1.5175, 0.0925], [0.018, 0.0048, 0.006]), h, 0.006, S); // a bag under the eye
  }
  T.add(ellipsoid([0, 1.448, 0.084], [0.038, 0.02, 0.021]), h, 0.02, S); // the mound over the upper lip
  const jawPrims = (jaw: THREE.Matrix4, half: THREE.Matrix4) => {
    for (const s of [1, -1]) T.add(xform(cone([s * 0.056, 1.409, 0.062], [s * 0.022, 1.392, 0.084], 0.022, 0.0205), jaw), h, 0.028, S); // the front of the jaw
    for (const s of [1, -1]) T.add(xform(sphere([s * 0.047, 1.428, 0.06], 0.018), half), h, 0.026, S); // the jowl below the mouth corner
    T.add(xform(box([0, 1.394, 0.086], [0.03, 0.017, 0.016], 0.013), jaw), h, 0.018, S); // a square chin
    T.add(xform(ellipsoid([0, 1.392, 0.061], [0.042, 0.018, 0.024]), jaw), h, 0.024, S); // the double chin
    T.add(xform(ellipsoid([0, 1.39, 0.035], [0.05, 0.02, 0.026]), half), h, 0.028, S); // under the jaw, toward the throat
    T.add(xform(ellipsoid([0, 1.418, 0.096], [0.024, 0.011, 0.01]), jaw), h, 0.016, S); // below the lower lip
  };
  // ---- the eyes: sockets under the heavy brow
  for (const s of [1, -1]) T.sub(placed(ellipsoid([0, 0, 0], [0.0198, 0.0138, 0.0185]), [s * E.c[0], E.c[1] + 0.0012, 0.098], new THREE.Euler(0, s * 0.12, -s * 0.05)), 0.006); // a sober almond, the outer corners down a touch
  // ---- the nose: a broad bridge and a big round bulb of a tip
  T.add(cone([0, 1.548, 0.1025], [0, 1.492, 0.1245], 0.0092, 0.0122), h, 0.01, S);
  T.add(sphere([0, 1.481, 0.1275], 0.0168), h, 0.008, S);
  for (const s of [1, -1]) {
    T.add(sphere([s * 0.0162, 1.474, 0.1115], 0.012), h, 0.008, S);
    T.sub(sphere([s * 0.009, 1.4665, 0.117], 0.0044), 0.003);
    T.sub(cone([s * 0.023, 1.47, 0.107], [s * 0.042, 1.432, 0.088], 0.0028, 0.0024), 0.006); // the deep fold to the mouth corner
  }
  // ---- the ears: big, a little stuck out
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.013, 0.034, 0.022]), [s * 0.099, 1.524, -0.012], new THREE.Euler(0, s * 0.35, s * 0.06)), h, 0.008, S);
    T.sub(sphere([s * 0.107, 1.522, -0.007], 0.0115), 0.005);
  }
  T.add(cone([0, 1.38, -0.026], [0, 1.455, -0.016], 0.052, 0.058), h, 0.02, S); // the neck stub
  if (mouth) addMouth(T, { my: 1.4365, mz: 0.1058, hw: 0.0225, curve: 0.04, ru: 0.0031, rl: 0.0039, hinge: E.jawHinge }, mouth, { lips: SR.lips, inner: SR.inner, teeth: SR.teeth }, h, jawPrims);
  else jawPrims(M4(), M4());
}

/** the scalp's height over (x, z) (the cranium ellipsoid's top) */
const scalpY = (x: number, z: number) => {
  const a = 0.097, b = 0.1, c = 0.107;
  const q = 1 - (x / a) ** 2 - ((z + 0.006) / c) ** 2;
  return 1.558 + b * Math.sqrt(Math.max(0, q));
};

function skepticHair(T: Tagged, head: SDF) {
  const h = BI.head;
  const H = SR.hair;
  // ---- the fringe: short hair round the sides and back (the head grown a few mm), the crown bald, the
  //      temples receding, the ears clear
  const earL = ellipsoid([0.1, 1.522, -0.01], [0.022, 0.04, 0.03]);
  const earR = ellipsoid([-0.1, 1.522, -0.01], [0.022, 0.04, 0.03]);
  const fringe = sdf((x, y, z) => {
    let d = head(x, y, z) - 0.0048;
    d = smax(d, y - (1.605 - 0.03 * Math.max(0, -z) / 0.1), 0.006); // below the bald crown
    d = smax(d, 1.49 - y, 0.004); // above the sideburns' ends
    d = smax(d, -Math.max(0.028 - z, Math.abs(x) - 0.082), 0.006); // the forehead is clear; only the temples carry hair
    d = smax(d, -earL(x, y, z), 0.004);
    d = smax(d, -earR(x, y, z), 0.004);
    return d;
  }, [
    [-0.12, 1.47, -0.13],
    [0.12, 1.63, 0.06],
  ]);
  T.add(fringe, h, 0.004, H);
  // ---- THE COMB-OVER: seven oiled strands from a low part on his left, combed flat over the bald top
  for (let k = 0; k < 7; k++) {
    const z0 = 0.062 - k * 0.0155;
    const pts: V3[] = [];
    const rr: number[] = [];
    for (let i = 0; i <= 9; i++) {
      const u = i / 9;
      const x = 0.084 - u * 0.17;
      const z = z0 + 0.006 * Math.sin(u * 3 + k) - 0.012 * u * u;
      pts.push([x, scalpY(x, z) + 0.0022, z]);
      rr.push(0.0034 * (0.75 + 0.25 * Math.sin(Math.PI * u)) * (k === 0 ? 1.2 : 1));
    }
    T.add(chain(pts, rr, 0.003), h, 0.0025, H);
  }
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
  for (const s of [1, -1]) T.add(cone([s * 0.02, 1.345, 0.062], [s * 0.044, 1.312, 0.083], 0.007, 0.004), BI.chest, 0.003, SH); // collar points
  const tie: V3 = [0, 1.329, 0.084];
  T.add(ellipsoid(tie, [0.0115, 0.0125, 0.0095]), BI.neck, 0.002, SR.bowtie); // the knot
  for (const s of [1, -1]) {
    T.add(placed(ellipsoid([0, 0, 0], [0.025, 0.0175, 0.0085]), [tie[0] + s * 0.032, tie[1] + 0.001, tie[2] - 0.003], new THREE.Euler(0, s * 0.22, s * 0.08)), BI.neck, 0.005, SR.bowtie);
    T.sub(placed(ellipsoid([0, 0, 0], [0.004, 0.013, 0.004]), [s * 0.016, tie[1], tie[2] + 0.004], new THREE.Euler(0, 0, s * 0.2)), 0.003); // the pinch beside the knot
  }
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
  T.add(placed(torus([0, 0, 0], R + 0.0002, upper ? 0.0011 : 0.0008), [0, 0, 0], new THREE.Euler(0, 0, 0)), BI.head, 0.0005, rimReg);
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
      pts.push([x, 0.0015 * Math.sin(Math.PI * u) - 0.0018 * u, -0.007 * u * u]);
      rr.push(0.0034 * (1 - 0.35 * u));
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
  hostess: ['body', 'head', 'hair', 'skirt', 'lidU', 'lidD', 'brow', ...MOUTH_SHAPES.map((m) => `mouth:${m}`)],
  skeptic: ['body', 'legs', 'head', 'hair', 'glasses', 'lidU', 'lidD', 'brow', ...MOUTH_SHAPES.map((m) => `mouth:${m}`)],
};

/** mesh cell sizes (m) per piece kind: finer where the camera gets close */
export const CELL = { body: 0.0029, legs: 0.0042, head: 0.00105, hair: 0.002, lid: 0.0005, brow: 0.00045, glasses: 0.0007 };
/** this module's URL (it changes when the sculpts are edited): the page-wide geometry cache keys on it */
export const SCULPT_KEY = import.meta.url;

/** a sculpt with finer field bins (faces are dense with small features) */
function tagged(min: V3, max: V3, bin = 0.015) {
  const T = new Tagged(min, max);
  (T.S as unknown as { binS: number }).binS = bin;
  return T;
}

function toData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const [name, a] of Object.entries(g.attributes)) attrs[name] = { array: a.array as Float32Array, itemSize: a.itemSize };
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms };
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
      const hair = tagged(T.S.min, T.S.max);
      (H ? hostessHair : skepticHair)(hair, T.eval);
      const fh = hair.eval;
      g = meshSparse(f, T.S.min, T.S.max, CELL.head, {
        global: true,
        keepTri: (x, y, z) => boxSDF(x, y, z) >= 0 && fh(x, y, z) > -0.0025,
        skipBlock: (x, y, z) => boxSDF(x, y, z) < -bs || fh(x, y, z) < -bs * 0.9,
      });
    }
    // occlusion against the whole face (the same on both sides of the box walls)
    bakeAO(g, f, 0.0011, 0.3, 0.25);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'hair') {
    const head = tagged(H ? [-0.105, 1.47, -0.13] : [-0.13, 1.35, -0.16], H ? [0.105, 1.77, 0.13] : [0.13, 1.68, 0.15]);
    face(head, null);
    const fh = head.eval;
    const T = tagged(H ? [-0.12, 1.55, -0.14] : [-0.13, 1.47, -0.14], H ? [0.12, 2.0, 0.13] : [0.13, 1.68, 0.1]);
    (H ? hostessHair : skepticHair)(T, fh);
    const g = meshSparse(T.eval, T.S.min, T.S.max, CELL.hair, { keepTri: (x, y, z) => fh(x, y, z) > -0.001 });
    // occlusion against the head too (the hair darkens where it meets the skin)
    const fa = T.eval;
    bakeAO(g, (x, y, z) => Math.min(fa(x, y, z), fh(x, y, z)), 0.0018, 0.28, 0.3);
    bakeRegions(g, T, 0.004);
    return toData(g, performance.now() - t0);
  }
  if (piece === 'body' || piece === 'legs') {
    const legs = piece === 'legs';
    const T = tagged(H ? [-0.24, 0.84, -0.14] : legs ? [-0.2, -0.01, -0.16] : [-0.3, 0.74, -0.2], H ? [0.24, 1.56, 0.13] : legs ? [0.2, 0.97, 0.22] : [0.3, 1.46, 0.22]);
    if (H) hostessBody(T);
    else skepticBody(T, legs ? 'legs' : 'upper');
    const g = meshSparse(T.eval, T.S.min, T.S.max, legs ? CELL.legs : CELL.body);
    bakeAO(g, T.eval, 0.003, 0.32, 0.25);
    bakeRegions(g, T, 0.01);
    bakeSkin(g, T, BONES.length, 0.012);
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
