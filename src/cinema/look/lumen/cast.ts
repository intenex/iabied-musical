import * as THREE from 'three';
import { Loft, Star, bump } from './forms.ts';
import { headRadial, type FeatureLine, type Head, type HeadDesign } from './head.ts';
import type { CharacterDesign, DecorCtx, HairPiece } from './character.ts';

/**
 * LUMEN CAST: June and Felix, designed in numbers.
 *
 * Who they are on screen (the read we design for, silhouette first):
 *   JUNE   early 30s, tired and serious. A narrower face with clear cheekbones,
 *          straight brows, lashes; hair pulled up into a loose knot with a few
 *          strands escaped; an oversized knit cardigan with a shawl collar,
 *          ribbed cuffs pushed over her wrists ("sweater paws"), a scoop top.
 *   FELIX  mid 30s, a charming optimist engineer. A broader jaw, arched brows,
 *          laugh folds, short hair swept up with one fallen lock; a T-shirt
 *          under an open overshirt with a chest pocket, sleeves rolled.
 *
 * Every number here is a shape decision; tweak, re-render, compare.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** piecewise-linear through (x, y) keys */
function pl(keys: [number, number][], x: number) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) {
      const [x0, y0] = keys[i - 1], [x1, y1] = keys[i];
      const u = (x - x0) / (x1 - x0);
      const s = u * u * (3 - 2 * u);
      return y0 + (y1 - y0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

/** a hair cap: the head surface pushed out by `thick` inside the hairline, sunk below it outside */
function hairCap(head: HeadDesign, line: [number, number][], thick: (yaw: number, pitch: number) => number) {
  const hr = headRadial(head.parts);
  return new Star((x, y, z) => {
    const yaw = Math.abs(Math.atan2(x, z));
    const pitch = Math.asin(Math.max(-1, Math.min(1, y)));
    const m = sm(-0.1, 0.06, pitch - pl(line, yaw));
    return hr(x, y, z) + (-0.0045 + (thick(yaw, pitch) + 0.0045) * m);
  });
}

function dirOf(yaw: number, pitch: number) {
  return V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
}

/** a strand over a star surface from (yaw0, pitch0) toward (yaw1, pitch1), first `upto` of the way */
function strand(star: Star, a: [number, number], b: [number, number], upto: number, lift: number, n = 16, bow = 0) {
  const da = dirOf(a[0], a[1]), db = dirOf(b[0], b[1]);
  const p: THREE.Vector3[] = [];
  const side = V().crossVectors(da, db).normalize();
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * upto;
    const d = da.clone().lerp(db, u).addScaledVector(side, bow * Math.sin(Math.PI * u)).normalize();
    p.push(star.point(d.x, d.y, d.z, lift));
  }
  return p;
}

const taperW = (n: number, a = 0.25, b = 0.4, k = 1) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return k * Math.min(1, u / a + 0.15, (1 - u) / b + 0.05);
  });

/* ================================================================ JUNE */

const JUNE_HEAD: HeadDesign = {
  parts: [
    { c: [0, 0.02, -0.012], r: [0.066, 0.087, 0.089] },
    { c: [0, -0.02, 0.004], r: [0.066, 0.068, 0.069], k: 0.04 },
    { c: [0, -0.068, 0.012], r: [0.048, 0.044, 0.058], k: 0.03 },
    { c: [0, -0.096, 0.04], r: [0.021, 0.019, 0.024], k: 0.02 },
    { c: [0.042, -0.012, 0.042], r: [0.021, 0.014, 0.022], k: 0.016 },
    { c: [-0.042, -0.012, 0.042], r: [0.021, 0.014, 0.022], k: 0.016 },
    { c: [0, 0.025, 0.056], r: [0.047, 0.012, 0.022], k: 0.016 },
    { c: [0, -0.008, 0.078], r: [0.0066, 0.021, 0.0125], k: 0.01 },
    { c: [0, -0.031, 0.0885], r: [0.0088, 0.0078, 0.0088], k: 0.008 },
    { c: [0.0094, -0.035, 0.0805], r: [0.006, 0.0058, 0.0068], k: 0.006 },
    { c: [-0.0094, -0.035, 0.0805], r: [0.006, 0.0058, 0.0068], k: 0.006 },
    { c: [0, -0.054, 0.0705], r: [0.0172, 0.006, 0.009], k: 0.008 },
    { c: [0, -0.0655, 0.068], r: [0.0152, 0.0068, 0.0085], k: 0.008 },
  ],
  eye: { u: 0.0285, v: 0.004, hw: 0.0146, up: 0.0079, lo: 0.0034, tilt: 0.0012, peak: 0.4, lash: 1, crease: 0, iris: 0.0067, irisCol: [0.95, 0.97, 1.05], catch: [0.45, 0.7, 1.6], bags: 0 },
  brow: { dv: 0.0128, hw: 0.0158, arch: 0.0042, tilt: -0.0005, w: 1.35 },
  mouth: { v: -0.059, hw: 0.0178, lipLo: 0.0078, bow: 0.0008, lipLine: 0 },
  nose: { tipV: -0.034, wing: 0.0102 },
  ear: { yaw: 1.56, pitch: -0.1, ry: 0.12, rp: 0.27 },
  jaw: { hy: -0.022, hz: -0.014, max: 0.3 },
  folds: 0.45,
};

const JUNE_LINE: [number, number][] = [
  [0, 0.6], [0.4, 0.55], [0.8, 0.4], [1.15, 0.22], [1.38, 0.3], [1.62, 0.3], [1.9, 0.06], [2.4, -0.42], [3.2, -0.55],
];
const JUNE_CLUMPS: [number, number, number][] = [[-0.6, 0.85, 0.004], [0.5, 0.9, 0.004], [1.6, 0.7, 0.004], [-1.7, 0.75, 0.004], [2.4, 0.4, 0.005], [-2.4, 0.45, 0.005]];
const JUNE_THICK = (yaw: number, pitch: number) => {
  let t = 0.0085 + 0.009 * sm(0.25, 1.0, pitch) + 0.004 * sm(0.6, 1.4, yaw) * sm(-0.2, 0.4, pitch);
  for (const [y, p, a] of JUNE_CLUMPS) t += a * Math.exp(-((yaw - y) ** 2 + (pitch - p) ** 2) / 0.03);
  return t;
};
/** the knot, in head space */
const JUNE_BUN_AT = new THREE.Matrix4().compose(V(0.006, 0.112, -0.042), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0.25, 0.14)), V(1, 1, 1));
const JUNE_BUN = new Star((x, y, z) => {
  let r = 1 / Math.sqrt((x / 0.043) ** 2 + (y / 0.032) ** 2 + (z / 0.04) ** 2);
  r += bump(x, y, z, 0.7, 0.4, 0.5, 0.006, 0.35) + bump(x, y, z, -0.6, 0.3, -0.6, 0.007, 0.4) + bump(x, y, z, 0.1, 0.8, -0.4, 0.004, 0.3);
  return r;
});

let juneCap: Star | null = null;

function inside(line: [number, number][]) {
  return (x: number, y: number, z: number) => {
    const l = Math.hypot(x, y, z) || 1;
    return Math.asin(y / l) - pl(line, Math.abs(Math.atan2(x, z))) > 0.07;
  };
}

function juneHair(head: Head): HairPiece[] {
  juneCap = hairCap(head.d, JUNE_LINE, JUNE_THICK);
  return [{ star: juneCap, mask: inside(JUNE_LINE) }, { star: JUNE_BUN, at: JUNE_BUN_AT }];
}

function juneDecorHead(c: DecorCtx, out: FeatureLine[]) {
  const cap = juneCap!;
  const lag = c.pose.hairLag ?? [0, 0];
  const hairCol: [number, number, number] = [1.0, 0.8, 0.62];
  // long sweeping strokes: from the temples and the hairline, up and back into the knot.
  // They start thin where the hair leaves the skin and swell as they go: hair pulled back.
  const S: [number, number, number, number, number][] = [
    // yaw, pitch above the hairline, length, bow, brightness
    [-1.32, 0.02, 0.86, 0.1, 0.7], [-1.0, 0.05, 0.7, 0.14, 0.5], [-0.55, 0.04, 0.5, 0.16, 0.36],
    [0.55, 0.04, 0.5, -0.16, 0.36], [1.0, 0.05, 0.7, -0.14, 0.5], [1.32, 0.02, 0.86, -0.1, 0.7],
  ];
  for (const [yaw, dp, len, bow, k] of S) {
    const pitch = pl(JUNE_LINE, Math.abs(yaw)) + dp;
    const knot: [number, number] = [Math.sign(yaw) * 2.6, 1.15];
    const p = strand(cap, [yaw, pitch], knot, len, 0.0014, 24, bow);
    out.push({ p, w: taperW(24, 0.5, 0.35, 0.85), col: hairCol, intensity: k });
  }
  // flyaways: little arcs lifting off around the knot
  const FL: [number, number, number, number][] = [
    [0.35, 1.05, 0.5, 0.01], [-0.6, 1.0, -0.4, 0.009], [2.6, 0.62, 0.6, 0.012], [-2.5, 0.66, -0.5, 0.011],
  ];
  for (const [yaw, pitch, turn, h] of FL) {
    const p: THREE.Vector3[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const d = dirOf(yaw + turn * u * 0.5, pitch - 0.1 * u);
      p.push(cap.point(d.x, d.y, d.z, 0.002 + h * Math.sin(Math.PI * u * 0.8)));
    }
    out.push({ p, w: taperW(n, 0.3, 0.6, 0.6), col: hairCol, intensity: 0.4 });
  }
  // the knot's twist: two turns spiralling into the top
  for (let k = 0; k < 2; k++) {
    const p: THREE.Vector3[] = [];
    const n = 36;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const a = k * Math.PI + u * Math.PI * 2.4;
      const rr = 1 - u * 0.75;
      p.push(JUNE_BUN.point(Math.cos(a) * rr, -0.35 + u * 1.3, Math.sin(a) * rr, 0.0012).applyMatrix4(JUNE_BUN_AT));
    }
    out.push({ p, w: taperW(n, 0.1, 0.3, 0.85), col: hairCol, intensity: 0.7 });
  }
  // loose strands: one by her right temple falling past the ear, one shorter on the left, one at the nape
  const wisp = (yaw: number, top: number, drop: number, out0: number, curl: number, k: number) => {
    const p: THREE.Vector3[] = [];
    const n = 18;
    const sgn = Math.sign(yaw);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const pitch = top - drop * u;
      const d = dirOf(yaw + sgn * (0.05 * u + curl * 0.11 * Math.sin(u * Math.PI * 2.2) * u), pitch);
      const q = cap.point(d.x, d.y, d.z, 0.0015 + out0 * Math.pow(u, 1.1));
      q.x += lag[0] * u * u * 0.012;
      q.y += lag[1] * u * u * 0.008;
      p.push(q);
    }
    out.push({ p, w: taperW(n, 0.08, 0.6, 0.72), col: hairCol, intensity: k });
  };
  // escaped strands: in front of her right ear, a shorter one beside it, one on the left, one at the nape
  // a loose lock in front of her right ear: three strands that part and curl
  wisp(-0.86, 0.4, 0.95, 0.02, 1, 0.85);
  wisp(-0.92, 0.38, 0.78, 0.024, 0.6, 0.6);
  wisp(-0.98, 0.36, 0.62, 0.016, -0.8, 0.5);
  wisp(0.92, 0.38, 0.7, 0.018, 0.9, 0.7);
  wisp(0.98, 0.36, 0.52, 0.014, -0.6, 0.45);
  wisp(2.35, -0.3, 0.42, 0.01, 0.5, 0.5);
  // a stud earring catching the light
  out.push({ p: [c.ch.head.star.ang(-JUNE_HEAD.ear.yaw - 0.02, JUNE_HEAD.ear.pitch - JUNE_HEAD.ear.rp * 0.9, 0.006)], w: [1], dot: 1.6, intensity: 1.4, col: [1, 0.92, 0.8] });
  out.push({ p: [c.ch.head.star.ang(JUNE_HEAD.ear.yaw + 0.02, JUNE_HEAD.ear.pitch - JUNE_HEAD.ear.rp * 0.9, 0.006)], w: [1], dot: 1.6, intensity: 1.4, col: [1, 0.92, 0.8] });
}

const JUNE_NECK_R = 0.04;
const JUNE_TORSO = new Loft(-0.11, 0.47, [
  { h: 0, rx: 0.168, rz: 0.125, cz: -0.012, p: 2.5 },
  { h: 0.26, rx: 0.152, rz: 0.108, cz: 0.0, p: 2.6 },
  { h: 0.55, rx: 0.158, rz: 0.112, cz: 0.012, p: 2.7 },
  { h: 0.76, rx: 0.17, rz: 0.106, cz: 0.006, p: 2.9 },
  { h: 0.88, rx: 0.158, rz: 0.094, cz: -0.002, p: 2.9 },
  { h: 0.95, rx: 0.12, rz: 0.08, cz: -0.008, p: 2.6 },
  { h: 1, rx: 0.066, rz: 0.06, cz: -0.012, p: 2.2 },
], 0.03, 0.025);

function onTorso(t: Loft, keys: [number, number][], lift: number, n: number) {
  const ctrl = keys.map(([h, a]) => t.point(h, a, lift));
  const p: THREE.Vector3[] = [];
  // catmull-rom in (h, a) then onto the surface: smoother on the form
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * (keys.length - 1);
    const k = Math.min(keys.length - 2, Math.floor(u));
    const f = u - k;
    const g = (j: number) => keys[Math.max(0, Math.min(keys.length - 1, j))];
    const cr = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * f + (2 * a - 5 * b + 4 * c2 - d) * f * f + (-a + 3 * b - 3 * c2 + d) * f * f * f);
    const h = cr(g(k - 1)[0], g(k)[0], g(k + 1)[0], g(k + 2)[0]);
    const a = cr(g(k - 1)[1], g(k)[1], g(k + 1)[1], g(k + 2)[1]);
    p.push(t.point(h, a, lift));
  }
  void ctrl;
  return p;
}

function ring(l: Loft, h: number, lift: number, a0 = -Math.PI, a1 = Math.PI, n = 40, wob = 0, seed = 0) {
  const p: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    p.push(l.point(h + wob * Math.sin(a * 3 + seed), a, lift));
  }
  return p;
}

const flatW = (n: number, k = 1) => Array.from({ length: n + 1 }, () => k);

function juneDecorChest(c: DecorCtx, out: FeatureLine[]) {
  const T = JUNE_TORSO;
  const col: [number, number, number] = [1, 0.95, 0.9];
  for (const sg of [1, -1]) {
    // the cardigan's open front edge: from behind the neck, over the collarbone, down to the hem
    const edge = onTorso(T, [[1.0, sg * 2.2], [0.99, sg * 1.3], [0.955, sg * 0.72], [0.85, sg * 0.44], [0.6, sg * 0.32], [0.3, sg * 0.28], [0.04, sg * 0.32]], 0.006, 42);
    out.push({ p: edge, w: taperW(42, 0.05, 0.08, 1.05), col, intensity: 1.0 });
    // the shawl collar rolling over the shoulder into the front edge
    const collar = onTorso(T, [[1.0, sg * 2.5], [0.965, sg * 1.6], [0.93, sg * 1.12], [0.86, sg * 0.78], [0.72, sg * 0.5], [0.6, sg * 0.4]], 0.009, 30);
    out.push({ p: collar, w: taperW(30, 0.08, 0.4, 0.95), col, intensity: 0.8 });
    // knit ribs: soft columns on the front panel
    for (const a of [0.62, 0.9]) {
      const rib = onTorso(T, [[0.74, sg * (a + 0.02)], [0.5, sg * a], [0.15, sg * (a - 0.02)]], 0.0035, 18);
      out.push({ p: rib, w: taperW(18, 0.3, 0.3, 0.55), col, intensity: 0.24 });
    }
  }
  // the top underneath: a small scoop neckline in the V
  const scoop = onTorso(T, [[0.985, 0.6], [0.958, 0.32], [0.948, 0], [0.958, -0.32], [0.985, -0.6]], 0.001, 22);
  out.push({ p: scoop, w: taperW(22, 0.25, 0.25, 0.7), col: [1, 0.9, 0.84], intensity: 0.5 });
}

const JUNE_UPPER = new Loft(-0.03, 0.3, [
  { h: 0, rx: 0.044, rz: 0.048 },
  { h: 0.5, rx: 0.053, rz: 0.051 },
  { h: 1, rx: 0.051, rz: 0.049 },
], 0.03, 0.03);
const JUNE_FORE = new Loft(-0.03, 0.272, [
  { h: 0, rx: 0.05, rz: 0.048 },
  { h: 0.55, rx: 0.046, rz: 0.042 },
  { h: 0.84, rx: 0.039, rz: 0.035 },
  { h: 0.9, rx: 0.042, rz: 0.038 },
  { h: 1, rx: 0.043, rz: 0.039 },
], 0.02, 0.012);

function juneDecorUpper(c: DecorCtx, side: 1 | -1, out: FeatureLine[]) {
  // dropped shoulder seam
  out.push({ p: ring(JUNE_UPPER, 0.16, 0.002, -Math.PI, Math.PI, 36, 0.01), w: flatW(36, 0.6), intensity: 0.5 });
  // two soft rumples in the sleeve
  out.push({ p: ring(JUNE_UPPER, 0.86, 0.002, -2.2, 0.6, 18, 0.03, 1), w: taperW(18, 0.3, 0.3, 0.6), intensity: 0.4 });
}
function juneDecorFore(c: DecorCtx, side: 1 | -1, out: FeatureLine[]) {
  // ribbed cuff over the wrist
  out.push({ p: ring(JUNE_FORE, 0.86, 0.002, -Math.PI, Math.PI, 36), w: flatW(36, 0.75), intensity: 0.7 });
  out.push({ p: ring(JUNE_FORE, 0.995, 0.001, -Math.PI, Math.PI, 36), w: flatW(36, 0.8), intensity: 0.8 });
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI + (i / 18) * Math.PI * 2;
    out.push({ p: [JUNE_FORE.point(0.875, a, 0.0015), JUNE_FORE.point(0.98, a, 0.0015)], w: [0.45, 0.45], intensity: 0.42 });
  }
  // a fold where the sleeve bunches at the elbow
  out.push({ p: ring(JUNE_FORE, 0.32, 0.002, -1.6, 1.2, 18, 0.04, 2), w: taperW(18, 0.3, 0.3, 0.55), intensity: 0.35 });
}

export const JUNE_DESIGN: CharacterDesign = {
  name: 'JUNE',
  head: JUNE_HEAD,
  hair: juneHair,
  torso: JUNE_TORSO,
  neck: new Loft(-0.03, 0.115, [
    { h: 0, rx: JUNE_NECK_R + 0.004, rz: JUNE_NECK_R + 0.004 },
    { h: 1, rx: JUNE_NECK_R - 0.003, rz: JUNE_NECK_R },
  ], 0.01, 0.02),
  upperArm: JUNE_UPPER,
  foreArm: JUNE_FORE,
  armLen: [0.28, 0.25],
  shoulder: [0.13, 0.348, -0.018],
  thigh: new Loft(0, 0.43, [{ h: 0, rx: 0.074, rz: 0.07 }, { h: 1, rx: 0.054, rz: 0.05 }], 0.04, 0.04),
  shin: new Loft(0, 0.48, [{ h: 0, rx: 0.05, rz: 0.05 }, { h: 1, rx: 0.036, rz: 0.04 }], 0.03, 0.03),
  handScale: 0.93,
  palette: {
    skin: [1.0, 0.86, 0.74],
    hair: [1.0, 0.78, 0.58],
    cloth: [0.98, 0.9, 0.8],
    skinFill: new THREE.Color(1.0, 0.68, 0.5),
    clothFill: new THREE.Color(0.95, 0.78, 0.6),
    hairFill: new THREE.Color(0.7, 0.45, 0.3),
    fillAmt: 0,
  },
  blush: { color: new THREE.Color(1.0, 0.42, 0.3), size: 0.05, rest: 0 },
  decorHead: juneDecorHead,
  decorChest: juneDecorChest,
  decorUpper: juneDecorUpper,
  decorFore: juneDecorFore,
};

/* ================================================================ FELIX */

const FELIX_HEAD: HeadDesign = {
  parts: [
    { c: [0, 0.018, -0.012], r: [0.0705, 0.089, 0.091] },
    { c: [0, -0.022, 0.004], r: [0.064, 0.07, 0.07], k: 0.036 },
    { c: [0, -0.074, 0.01], r: [0.05, 0.048, 0.06], k: 0.03 },
    { c: [0, -0.104, 0.043], r: [0.026, 0.021, 0.024], k: 0.02 },
    { c: [0.043, -0.014, 0.042], r: [0.02, 0.014, 0.021], k: 0.016 },
    { c: [-0.043, -0.014, 0.042], r: [0.02, 0.014, 0.021], k: 0.016 },
    { c: [0, 0.024, 0.059], r: [0.054, 0.0145, 0.024], k: 0.016 },
    { c: [0, -0.009, 0.08], r: [0.0082, 0.023, 0.013], k: 0.01 },
    { c: [0, -0.035, 0.0905], r: [0.0104, 0.009, 0.01], k: 0.008 },
    { c: [0.011, -0.039, 0.0815], r: [0.0074, 0.0068, 0.008], k: 0.006 },
    { c: [-0.011, -0.039, 0.0815], r: [0.0074, 0.0068, 0.008], k: 0.006 },
    { c: [0, -0.058, 0.0725], r: [0.0195, 0.006, 0.009], k: 0.008 },
    { c: [0, -0.0695, 0.07], r: [0.0172, 0.0068, 0.0085], k: 0.008 },
  ],
  eye: { u: 0.0302, v: 0.003, hw: 0.0144, up: 0.0078, lo: 0.0034, tilt: 0.0004, peak: 0.46, lash: 0, crease: 0, iris: 0.0065, irisCol: [1.08, 0.95, 0.8], crows: 1 },
  brow: { dv: 0.0128, hw: 0.0168, arch: 0.004, tilt: 0.0, w: 1.65 },
  mouth: { v: -0.063, hw: 0.02, lipLo: 0.0078, bow: 0.0008, lipLine: 0 },
  nose: { tipV: -0.038, wing: 0.0118 },
  ear: { yaw: 1.55, pitch: -0.11, ry: 0.13, rp: 0.28 },
  jaw: { hy: -0.024, hz: -0.014, max: 0.32 },
  folds: 1.0,
};

const FELIX_LINE: [number, number][] = [
  [0, 0.5], [0.42, 0.57], [0.85, 0.42], [1.25, 0.26], [1.4, 0.32], [1.65, 0.3], [1.95, 0.02], [2.5, -0.42], [3.2, -0.5],
];
/** clumps make the silhouette tousled instead of a smooth dome */
const FELIX_CLUMPS: [number, number, number][] = [
  [-0.7, 0.72, 0.006], [-0.3, 0.85, 0.008], [0.15, 0.7, 0.009], [0.5, 0.78, 0.006], [-0.95, 0.5, 0.005], [0.85, 0.55, 0.005], [-0.1, 1.05, 0.006], [-1.5, 0.95, 0.005], [1.4, 0.9, 0.004],
];
const FELIX_THICK = (yaw: number, pitch: number) => {
  let t = 0.007 + 0.016 * sm(0.35, 0.95, pitch) * (0.5 + 0.5 * Math.cos(Math.min(Math.PI, yaw))) + 0.022 * Math.exp(-((yaw - 0.05) ** 2 / 0.35 + (pitch - 0.7) ** 2 / 0.025));
  for (const [y, p, a] of FELIX_CLUMPS) t += a * Math.exp(-((yaw - y) ** 2 + (pitch - p) ** 2) / 0.022);
  return t;
};

let felixCap: Star | null = null;
function felixHair(head: Head): HairPiece[] {
  felixCap = hairCap(head.d, FELIX_LINE, FELIX_THICK);
  return [{ star: felixCap, mask: inside(FELIX_LINE) }];
}

function felixDecorHead(c: DecorCtx, out: FeatureLine[]) {
  const cap = felixCap!;
  const lag = c.pose.hairLag ?? [0, 0];
  const hairCol: [number, number, number] = [1.0, 0.8, 0.62];
  // bold swoops lifting off the forehead and combing up and over to his right, plus a part on his left
  out.push({ p: strand(cap, [0.55, 0.64], [0.72, 1.35], 1, 0.0016, 10), w: taperW(10, 0.3, 0.5, 0.65), col: hairCol, intensity: 0.42 });
  const F: [number, number, number, number, number][] = [
    // yaw, pitch above the hairline, toward yaw, length, brightness
    [-0.9, 0.03, -1.65, 0.62, 0.55], [-0.5, 0.02, -1.35, 0.7, 0.66], [-0.1, 0.02, -1.0, 0.72, 0.7], [0.28, 0.03, -0.62, 0.62, 0.6],
    [0.7, 0.04, 1.3, 0.48, 0.5], [-0.3, 0.26, -1.25, 0.5, 0.42],
  ];
  for (const [yaw, dp, to, len, k] of F) {
    const pitch = pl(FELIX_LINE, Math.abs(yaw)) + dp;
    const p = strand(cap, [yaw, pitch], [to, pitch + 0.8], len, 0.0018, 16, 0.07);
    out.push({ p, w: taperW(16, 0.45, 0.4, 0.95), col: hairCol, intensity: k });
  }
  // short sides
  for (const sg of [1, -1])
    for (let i = 0; i < 3; i++) {
      const yaw = sg * (1.75 + i * 0.28);
      const top = pl(FELIX_LINE, Math.abs(yaw)) + 0.32;
      const p = strand(cap, [yaw, top], [yaw + sg * 0.1, top - 0.32], 1, 0.001, 8);
      out.push({ p, w: taperW(8, 0.3, 0.4, 0.6), col: hairCol, intensity: 0.4 });
    }
  // the fallen lock over his forehead (it bounces)
  {
    const p: THREE.Vector3[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const d = dirOf(0.2 - 0.12 * u + 0.05 * Math.sin(u * 4), 0.6 - 0.2 * u);
      const q = cap.point(d.x, d.y, d.z, 0.004 + 0.006 * Math.sin(u * Math.PI));
      q.x += lag[0] * u * u * 0.01;
      q.y += lag[1] * u * u * 0.008;
      p.push(q);
    }
    out.push({ p, w: taperW(n, 0.1, 0.5, 0.95), col: hairCol, intensity: 0.85 });
  }
}

const FELIX_TORSO = new Loft(-0.11, 0.48, [
  { h: 0, rx: 0.175, rz: 0.13, cz: -0.012, p: 2.5 },
  { h: 0.26, rx: 0.165, rz: 0.118, cz: 0.002, p: 2.6 },
  { h: 0.55, rx: 0.176, rz: 0.12, cz: 0.012, p: 2.8 },
  { h: 0.76, rx: 0.19, rz: 0.112, cz: 0.008, p: 3.0 },
  { h: 0.88, rx: 0.178, rz: 0.1, cz: -0.002, p: 3.0 },
  { h: 0.95, rx: 0.135, rz: 0.084, cz: -0.008, p: 2.6 },
  { h: 1, rx: 0.074, rz: 0.064, cz: -0.012, p: 2.2 },
], 0.03, 0.025);

function felixDecorChest(c: DecorCtx, out: FeatureLine[]) {
  const T = FELIX_TORSO;
  const col: [number, number, number] = [1, 0.95, 0.9];
  for (const sg of [1, -1]) {
    // collar: from behind the neck, over the shoulder, to the point, back up to the neck
    const collar = onTorso(T, [[1.0, sg * 2.5], [0.975, sg * 1.5], [0.945, sg * 0.95], [0.84, sg * 0.56], [0.9, sg * 0.42], [0.975, sg * 0.4]], 0.008, 34);
    out.push({ p: collar, w: taperW(34, 0.06, 0.12, 1.0), col, intensity: 1.0 });
    // the open placket
    const pl2 = onTorso(T, [[0.975, sg * 0.4], [0.75, sg * 0.36], [0.45, sg * 0.34], [0.04, sg * 0.4]], 0.006, 30);
    out.push({ p: pl2, w: taperW(30, 0.04, 0.1, 1.0), col, intensity: 0.95 });
    const pl3 = onTorso(T, [[0.84, sg * 0.45], [0.5, sg * 0.43], [0.06, sg * 0.49]], 0.0055, 20);
    out.push({ p: pl3, w: taperW(20, 0.2, 0.2, 0.55), col, intensity: 0.35 });
  }
  for (const h of [0.72, 0.55, 0.38]) out.push({ p: [T.point(h, 0.405, 0.007)], w: [1], dot: 1.5, intensity: 0.7 });
  // chest pocket (his left) with a flap
  const pk = onTorso(T, [[0.72, 0.62], [0.57, 0.63], [0.565, 0.95], [0.72, 0.96]], 0.0065, 24);
  out.push({ p: pk, w: flatW(24, 0.7), col, intensity: 0.6 });
  const flap = onTorso(T, [[0.725, 0.61], [0.68, 0.62], [0.665, 0.79], [0.68, 0.96], [0.725, 0.97]], 0.007, 20);
  out.push({ p: flap, w: flatW(20, 0.7), col, intensity: 0.55 });
  // T-shirt crew neck between the collar points
  const crew = onTorso(T, [[0.995, 0.62], [0.982, 0.32], [0.976, 0], [0.982, -0.32], [0.995, -0.62]], 0.0012, 22);
  out.push({ p: crew, w: taperW(22, 0.15, 0.15, 0.85), col: [1, 0.92, 0.86], intensity: 0.75 });
}

const FELIX_UPPER = new Loft(-0.03, 0.31, [
  { h: 0, rx: 0.047, rz: 0.05 },
  { h: 0.75, rx: 0.052, rz: 0.05 },
  { h: 0.86, rx: 0.056, rz: 0.054 },
  { h: 1, rx: 0.055, rz: 0.053 },
], 0.03, 0.02);
const FELIX_FORE = new Loft(-0.03, 0.27, [
  { h: 0, rx: 0.041, rz: 0.039 },
  { h: 0.35, rx: 0.039, rz: 0.035 },
  { h: 1, rx: 0.027, rz: 0.021 },
], 0.02, 0.01);

function felixDecorUpper(c: DecorCtx, side: 1 | -1, out: FeatureLine[]) {
  // shoulder seam and the rolled cuff above the elbow
  out.push({ p: ring(FELIX_UPPER, 0.14, 0.002, -Math.PI, Math.PI, 36, 0.008), w: flatW(36, 0.55), intensity: 0.45 });
  out.push({ p: ring(FELIX_UPPER, 0.86, 0.003, -Math.PI, Math.PI, 36, 0.006), w: flatW(36, 0.8), intensity: 0.75 });
}
function felixDecorFore(c: DecorCtx, side: 1 | -1, out: FeatureLine[]) {
  void c; void side; void out;
}

export const FELIX_DESIGN: CharacterDesign = {
  name: 'FELIX',
  head: FELIX_HEAD,
  hair: felixHair,
  torso: FELIX_TORSO,
  neck: new Loft(-0.03, 0.115, [
    { h: 0, rx: 0.051, rz: 0.05 },
    { h: 1, rx: 0.045, rz: 0.046 },
  ], 0.01, 0.02),
  upperArm: FELIX_UPPER,
  foreArm: FELIX_FORE,
  armLen: [0.3, 0.265],
  shoulder: [0.145, 0.36, -0.018],
  thigh: new Loft(0, 0.44, [{ h: 0, rx: 0.08, rz: 0.075 }, { h: 1, rx: 0.058, rz: 0.054 }], 0.04, 0.04),
  shin: new Loft(0, 0.48, [{ h: 0, rx: 0.054, rz: 0.054 }, { h: 1, rx: 0.04, rz: 0.044 }], 0.03, 0.03),
  handScale: 1.0,
  palette: {
    skin: [1.0, 0.86, 0.72],
    hair: [1.0, 0.78, 0.56],
    cloth: [0.96, 0.9, 0.84],
    skinFill: new THREE.Color(1.0, 0.68, 0.5),
    clothFill: new THREE.Color(0.85, 0.78, 0.7),
    hairFill: new THREE.Color(0.7, 0.45, 0.3),
    fillAmt: 0,
  },
  foreSkin: true,
  blush: { color: new THREE.Color(1.0, 0.42, 0.28), size: 0.055, rest: 0 },
  decorHead: felixDecorHead,
  decorChest: felixDecorChest,
  decorUpper: felixDecorUpper,
  decorFore: felixDecorFore,
};
