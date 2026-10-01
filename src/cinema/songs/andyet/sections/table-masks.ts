import * as THREE from 'three';

/**
 * THE GOD MASKS of the gods' table (heroes/godtable.ts): six colossal carved
 * relief masks, sculpted here as height fields over a 2D outline, meshed
 * once at setup (front face, a shallow back, a rounded bevel where they meet).
 *
 * Local frame: x right, y up, z out of the face (toward the table). Units are
 * metres (each mask is about 2 m across). `top` is the height of the chain
 * anchor above the local origin.
 *
 * Per god:
 *  - outline(x, y): signed distance to the silhouette (negative inside)
 *  - relief(x, y):  carved height (the engraving's contour lines follow it)
 *  - pattern(x, y): 0 plain, 1 dark lacquer inlay (stripes, plates), 2 gilt
 *  - jawW(x, y):    0..1, how much of the jaw this point is (it hinges on laugh)
 *  - eye:           the glowing almond eyes (mirrored), animated by the shader
 *
 * Designed to be heraldic and dignified: a game-god for each creature, not a
 * deity anyone worships.
 *   tiger:    broad muzzle, rounded ears, cheek ruff, lacquered stripes
 *   redwood:  a long bark face under a three-tier conifer crown, knot eyes in tree rings
 *   scorpion: a plated carapace framed by two pincers, the tail arching over to a stinger
 *   whale:    a broad smooth head under a raised fluke, a long mouth, throat pleats
 *   bacteria: a disc of rod-shaped cells crowned and bearded with flagella, a chain-of-cells smile
 *   smallpox: the brick-shaped virion, a surface of short ridges and pustules, a wide grin
 */

export interface MaskDef {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  outline(x: number, y: number): number;
  relief(x: number, y: number): number;
  pattern(x: number, y: number): number;
  jawW(x: number, y: number): number;
  eye: { x: number; y: number; rx: number; ry: number; tilt: number };
  jaw: { hinge: number; z: number };
  mouth: { y: number; w: number; h: number; z: number };
  top: number;
  chainX: number;
  freq: number;
  gild: number;
}

// ---------------------------------------------------------------- 2D sdf kit
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const len = Math.hypot;
const ell = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => (len((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
function segH(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const px = x - ax;
  const py = y - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const h = sat((px * dx + py * dy) / (dx * dx + dy * dy));
  return { d: len(px - dx * h, py - dy * h), h };
}
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => segH(x, y, ax, ay, bx, by).d;
/** tapered capsule from a (radius ra) to b (radius rb) */
const taper = (x: number, y: number, ax: number, ay: number, bx: number, by: number, ra: number, rb: number) => {
  const s = segH(x, y, ax, ay, bx, by);
  return s.d - (ra + (rb - ra) * s.h);
};
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const roundBox = (x: number, y: number, hw: number, hh: number, r: number) => {
  const qx = Math.abs(x) - hw + r;
  const qy = Math.abs(y) - hh + r;
  return len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
/** isosceles triangle, apex up at (0, ay), base half-width w at height by */
const tri = (x: number, y: number, ay: number, by: number, w: number) => {
  // iq sdTriangleIsosceles with q = (w, h), apex at origin pointing up
  const h = ay - by;
  const px = Math.abs(x);
  const py = ay - y;
  const qx = w;
  const qy = h;
  const ax = px - qx * sat((px * qx + py * qy) / (qx * qx + qy * qy));
  const ay2 = py - qy * sat((px * qx + py * qy) / (qx * qx + qy * qy));
  const bx = px - qx * sat(px / qx);
  const by2 = py - qy;
  const k = Math.sign(qy);
  const d = Math.min(ax * ax + ay2 * ay2, bx * bx + by2 * by2);
  const s = Math.max(k * (px * qy - py * qx), k * (py - qy));
  return Math.sqrt(d) * Math.sign(s);
};
/** a raised rounded lump from a distance field: h at the core, falling off over w */
const lump = (d: number, h: number, w: number) => h * ss(w * 0.3, -w, d);
/** a soft groove along a line at distance d */
const groove = (d: number, depth: number, w: number) => -depth * (1 - ss(0, w, d));
const dome = (x: number, y: number, rx: number, ry: number, h: number) => h * Math.sqrt(sat(1 - (x / rx) ** 2 - (y / ry) ** 2));
const hsh = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vn = (x: number, y: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const h = (a: number, b: number) => hsh(a * 17.3 + b * 91.7);
  return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v;
};
/** sharp crest along a centreline (d = distance to the line) */
const ridge = (d: number, h: number, w: number) => h * Math.max(0, 1 - d / w);
/** a plateau with a chamfered edge (d = sdf, negative inside): a crisp crease at the outline */
const chamfer = (d: number, h: number, w: number) => h * sat(-d / w);
/** a rounded (pillow) edge */
const pillow = (d: number, h: number, w: number) => {
  const e = sat(-d / w);
  return h * Math.sqrt(e * (2 - e));
};
/** a V cut along a line (d = distance to the line) */
const vcut = (d: number, depth: number, w: number) => -depth * Math.max(0, 1 - d / w);
/** superellipse sdf-ish (p > 2 squares it off) */
const supEll = (x: number, y: number, rx: number, ry: number, p: number) => (Math.pow(Math.pow(Math.abs(x / rx), p) + Math.pow(Math.abs(y / ry), p), 1 / p) - 1) * Math.min(rx, ry);
/** a carved almond eye: a recess with a crisp wall and a heavy upper lid (matches the shader's glow) */
function carvedEye(x: number, y: number, e: MaskDef['eye'], depth: number, lid: number) {
  const qx = Math.abs(x) - e.x;
  const qy = y - e.y;
  const c = Math.cos(e.tilt);
  const s = Math.sin(e.tilt);
  const rx = c * qx - s * qy;
  const ry = s * qx + c * qy;
  const d = (len(rx / (e.rx * 1.18), ry / (e.ry * 1.7)) - 1) * e.ry * 1.7;
  let h = d < 0 ? -depth * sat(-d / 0.018) : 0;
  // the lid: a ridge hugging the top of the eye, and a softer one beneath
  const lidD = Math.abs(len(rx / (e.rx * 1.32), (ry - e.ry * 0.25) / (e.ry * 2.3)) - 1) * e.ry * 2.2;
  if (ry > -e.ry * 0.3) h += ridge(lidD, lid, 0.04);
  else h += ridge(lidD, lid * 0.4, 0.03);
  return h;
}

// ---------------------------------------------------------------- tiger
/** the mane: flame tufts round the face (right side; mirrored) */
const MANE = [26, 4, -18, -40, -62, -84].map((deg, k) => {
  const a = (deg * Math.PI) / 180;
  const b = a - 0.24;
  const r0 = 0.66;
  const r1 = 1.13 - (k === 5 ? 0.12 : 0);
  return { ax: Math.cos(a) * r0 * 0.95, ay: Math.sin(a) * r0 * 1.05 - 0.04, bx: Math.cos(b) * r1, by: Math.sin(b) * r1 * 1.02 - 0.06, r: 0.14 };
});
const maneD = (ax: number, y: number) => {
  let d = 1e9;
  for (const m of MANE) d = Math.min(d, taper(ax, y, m.ax, m.ay, m.bx, m.by, m.r, 0.0));
  return d;
};
const tiger: MaskDef = {
  id: 'tiger',
  x0: -1.3,
  x1: 1.3,
  y0: -1.3,
  y1: 1.3,
  eye: { x: 0.3, y: 0.16, rx: 0.14, ry: 0.05, tilt: -0.26 },
  jaw: { hinge: -0.47, z: -0.05 },
  mouth: { y: -0.6, w: 0.5, h: 0.26, z: 0.04 },
  top: 1.2,
  chainX: 0.5,
  freq: 46,
  gild: 0xffc47a,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = ell(x, y, 0, -0.04, 0.8, 0.92);
    d = smin(d, taper(ax, y, 0.46, 0.66, 0.66, 1.05, 0.2, 0.06), 0.06);
    d = smin(d, maneD(ax, y), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.04, 0.86, 1.0, 0.2);
    // the mane: each tuft a sharp crest, grooved along its length
    for (const m of MANE) {
      const sg = segH(ax, y, m.ax, m.ay, m.bx, m.by);
      const w = m.r * (1 - sg.h) + 0.01;
      const t = ridge(sg.d, 0.13 * (1 - 0.55 * sg.h), w) + vcut(Math.abs(sg.d - w * 0.45), 0.012, 0.012) * (sg.d < w ? 1 : 0);
      h = Math.max(h, t);
    }
    // ears
    const ear = taper(ax, y, 0.46, 0.66, 0.66, 1.05, 0.2, 0.06);
    h = Math.max(h, chamfer(ear, 0.12, 0.05) - chamfer(taper(ax, y, 0.5, 0.74, 0.62, 0.96, 0.1, 0.025), 0.06, 0.03));
    // a stern brow (inner ends low), the furrows between
    h += ridge(seg(ax, y, 0.05, 0.25, 0.52, 0.37), 0.08, 0.1);
    h += vcut(seg(ax, y, 0.045, 0.32, 0.03, 0.52), 0.02, 0.025);
    h += carvedEye(x, y, this.eye, 0.075, 0.035);
    // the broad nose bridge and the flat nose pad
    const nb = Math.max(ax - (0.06 + 0.09 * sat((0.32 - y) / 0.42)), y - 0.34, -0.1 - y);
    h += chamfer(nb, 0.07, 0.05);
    h += chamfer(tri(x, -y, 0.26, 0.09, 0.16), 0.11, 0.035);
    h += vcut(len(ax - 0.065, y + 0.16), 0.03, 0.03);
    // muzzle pads with whisker rows, philtrum and the closed mouth
    h += pillow(ell(ax, y, 0.15, -0.37, 0.17, 0.13), 0.1, 0.06);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) h -= 0.012 * (1 - ss(0, 0.017, len(ax - (0.1 + c * 0.075 + r * 0.02), y - (-0.33 - r * 0.07))));
    h += vcut(seg(x, y, 0, -0.26, 0, -0.45), 0.035, 0.025);
    if (y < -0.43) h += vcut(Math.abs(len(ax - 0.15, y + 0.43) - 0.15), 0.035, 0.022);
    // fangs over the lower lip
    h += chamfer(taper(ax, y, 0.1, -0.47, 0.088, -0.67, 0.036, 0.008), 0.12, 0.02);
    h += pillow(ell(x, y, 0, -0.76, 0.18, 0.12), 0.06, 0.06);
    h += chamfer(ell(ax, y, 0.5, -0.1, 0.27, 0.3), 0.045, 0.12);
    h -= 0.014 * stripeT(x, y);
    return h;
  },
  pattern(x, y) {
    const ax = Math.abs(x);
    if (taper(ax, y, 0.1, -0.47, 0.088, -0.67, 0.036, 0.008) < 0) return 2;
    return stripeT(x, y) > 0.5 ? 1 : 0;
  },
  jawW(x, y) {
    return ss(-0.48, -0.6, y) * ss(0.48, 0.3, Math.abs(x));
  },
};
function stripeT(x: number, y: number) {
  const ax = Math.abs(x);
  let d = 1;
  // forehead chevrons
  for (let k = 0; k < 3; k++) {
    const yy = 0.5 + k * 0.12;
    const w = 0.24 - k * 0.05;
    d = Math.min(d, taper(ax, y, 0.0, yy + 0.05, w, yy - 0.04, 0.026, 0.004));
  }
  // cheek bands from the mane inward
  for (let k = 0; k < 3; k++) {
    const yy = 0.04 - k * 0.22;
    d = Math.min(d, taper(ax, y, 0.8 - k * 0.04, yy - 0.03, 0.56 - k * 0.04, yy + 0.06, 0.042, 0.005));
  }
  d = Math.min(d, taper(ax, y, 0.74, 0.45, 0.54, 0.52, 0.036, 0.005));
  return 1 - ss(0, 0.01, d);
}

// ---------------------------------------------------------------- redwood
const redwood: MaskDef = {
  id: 'redwood',
  x0: -1.0,
  x1: 1.0,
  y0: -1.5,
  y1: 1.75,
  eye: { x: 0.23, y: 0.12, rx: 0.07, ry: 0.05, tilt: 0 },
  jaw: { hinge: -0.5, z: -0.05 },
  mouth: { y: -0.6, w: 0.44, h: 0.24, z: 0.03 },
  top: 1.7,
  chainX: 0.32,
  freq: 40,
  gild: 0xd7d48e,
  outline(x, y) {
    let d = ell(x, y, 0, -0.2, 0.6, 0.95);
    d = smin(d, ell(x, y, 0, -0.95, 0.34, 0.52), 0.12);
    for (let k = 0; k < 3; k++) {
      const by = 0.42 + k * 0.33;
      d = smin(d, tri(x, y, by + 0.62 - k * 0.05, by, 0.7 - k * 0.14), 0.035);
    }
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.25, 0.66, 1.25, 0.2);
    // crown tiers: chamfered shelves, needles hatched along each
    for (let k = 0; k < 3; k++) {
      const by = 0.42 + k * 0.33;
      const dt = tri(x, y, by + 0.62 - k * 0.05, by, 0.7 - k * 0.14);
      const needles = 0.008 * Math.sin((ax * 0.9 + (y - by) * 0.5) * 90) * sat(-dt / 0.03);
      h = Math.max(h, chamfer(dt, 0.13 + k * 0.025, 0.06) + needles + 0.04 * sat((y - by) / 0.6));
    }
    // bark: deep vertical fissures over the face
    const fx = x * 8.5 + 0.35 * Math.sin(y * 6.0) + 0.6 * vn(x * 3, y * 2);
    const f = Math.abs(fx - Math.floor(fx) - 0.5);
    const bark = ss(0.1, -0.1, ell(x, y, 0, -0.35, 0.62, 1.15)) * (1 - ss(0.0, 0.08, y - 0.42));
    h += vcut(f, 0.035, 0.12) * bark * (1 - 0.8 * ss(0.3, 0.12, len(ax - this.eye.x, y - this.eye.y)));
    // knot eyes ringed by growth rings
    const de = len(ax - this.eye.x, (y - this.eye.y) * 1.2);
    h += 0.014 * Math.cos(de * 90) * ss(0.27, 0.12, de) * ss(0.06, 0.12, de);
    h += carvedEye(x, y, this.eye, 0.08, 0.03);
    // brow shelf, cheekbones, a long sharp nose, the mouth split, a root beard
    h += ridge(seg(ax, y, 0.04, 0.26, 0.42, 0.22), 0.07, 0.08);
    h += chamfer(ell(ax, y, 0.38, -0.12, 0.2, 0.22), 0.05, 0.1);
    h += ridge(seg(x, y, 0, 0.26, 0, -0.3), 0.1, 0.07 + 0.05 * sat((0.26 - y) / 0.56));
    h += vcut(seg(x, y, -0.22, -0.55, 0.22, -0.55), 0.05, 0.03);
    if (y < -0.62) for (let k = -3; k <= 3; k++) h += ridge(Math.abs(x - k * 0.08 - 0.03 * Math.sin(y * 9 + k)), 0.035, 0.03) * ss(-0.62, -0.75, y);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(-0.52, -0.62, y) * ss(0.4, 0.22, Math.abs(x));
  },
};

// ---------------------------------------------------------------- scorpion
const TAIL = [
  [0.44, 0.56, 0.13],
  [0.48, 0.8, 0.12],
  [0.4, 1.03, 0.11],
  [0.21, 1.2, 0.1],
  [-0.02, 1.24, 0.09],
];
const clawD = (ax: number, y: number) => {
  const fixed = taper(ax, y, 0.88, 0.16, 1.0, 0.82, 0.13, 0.02);
  const mov = taper(ax, y, 0.74, 0.2, 0.78, 0.74, 0.08, 0.015);
  const palm = ell(ax, y, 0.84, 0.18, 0.17, 0.14);
  return smin(smin(fixed, mov, 0.04), palm, 0.06);
};
const scorpion: MaskDef = {
  id: 'scorpion',
  x0: -1.3,
  x1: 1.3,
  y0: -1.0,
  y1: 1.6,
  eye: { x: 0.26, y: 0.36, rx: 0.1, ry: 0.042, tilt: 0.32 },
  jaw: { hinge: -0.46, z: -0.05 },
  mouth: { y: -0.58, w: 0.36, h: 0.22, z: 0.03 },
  top: 1.5,
  chainX: 0.55,
  freq: 44,
  gild: 0xcff28e,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = ell(x, y, 0, 0.02, 0.6, y < 0.02 ? 0.78 : 0.66);
    d = smin(d, taper(ax, y, 0.42, -0.32, 0.8, 0.08, 0.12, 0.09), 0.08);
    d = smin(d, clawD(ax, y), 0.05);
    for (const [px, py, r] of TAIL) d = smin(d, len(x - px, y - py) - r, 0.035);
    d = smin(d, taper(x, y, -0.02, 1.24, -0.2, 0.97, 0.07, 0.0), 0.03);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y, 0.66, 0.84, 0.2);
    // carapace plates: each band rises to a crisp step; a keel down the middle
    const inCar = ss(0.02, -0.04, ell(x, y, 0, 0.02, 0.6, y < 0.02 ? 0.78 : 0.66));
    const pb = (y + 0.8) / 0.24;
    const fp = pb - Math.floor(pb);
    h += inCar * (0.03 * fp + vcut(fp, 0.02, 0.08) + vcut(1 - fp, 0.02, 0.04));
    h += inCar * ridge(ax, 0.05, 0.07) * ss(0.55, 0.2, y);
    // the median eyes on their tubercle, the glowing lateral eyes
    h += pillow(ell(x, y, 0, 0.28, 0.13, 0.08), 0.05, 0.04);
    h += pillow(len(ax - 0.05, y - 0.29) - 0.035, 0.03, 0.02);
    h += carvedEye(x, y, this.eye, 0.06, 0.03);
    // arms and claws: chamfered, ridged, segment cuts
    const arm = taper(ax, y, 0.42, -0.32, 0.8, 0.08, 0.12, 0.09);
    h = Math.max(h, chamfer(arm, 0.16, 0.06) + vcut(Math.abs(seg(ax, y, 0.42, -0.32, 0.8, 0.08) - 0.0), 0.0, 1) + vcut(Math.abs(((ax + y) * 6) % 1), 0.0, 1));
    const cl = clawD(ax, y);
    h = Math.max(h, chamfer(cl, 0.2, 0.07) + 0.01 * Math.sin(y * 55) * sat(-cl / 0.03));
    // the tail: segments, each a pillow with a crisp joint
    for (const [px, py, r] of TAIL) h = Math.max(h, pillow(len(x - px, y - py) - r, 0.16, r * 0.8));
    h = Math.max(h, chamfer(taper(x, y, -0.02, 1.24, -0.2, 0.97, 0.07, 0.0), 0.13, 0.04));
    // chelicerae
    h += pillow(ell(ax, y, 0.08, -0.58, 0.07, 0.1), 0.06, 0.05);
    return h;
  },
  pattern(x, y) {
    const pb = (y + 0.8) / 0.24;
    const fp = pb - Math.floor(pb);
    const inCar = ell(x, y, 0, 0.02, 0.6, y < 0.02 ? 0.78 : 0.66) < -0.03;
    return inCar && (fp < 0.1 || fp > 0.95) ? 1 : 0;
  },
  jawW(x, y) {
    return ss(-0.46, -0.56, y) * ss(0.24, 0.14, Math.abs(x));
  },
};

// ---------------------------------------------------------------- whale
const whaleMouth = (x: number) => -0.4 - 0.06 * x * x;
const flukeD = (ax: number, y: number) => {
  const ly = y - 1.02 - 0.3 * ax * ax;
  return smax(ell(ax, ly, 0.38, 0.02, 0.45, 0.13), -ell(ax, ly, 0.08, -0.17, 0.24, 0.15), 0.04);
};
/** the long pectoral fins sweeping out and down, knobbed along the leading edge */
const finD = (ax: number, y: number) => taper(ax, y, 0.56, -0.12, 1.22, -0.82, 0.17, 0.035);
const whale: MaskDef = {
  id: 'whale',
  x0: -1.35,
  x1: 1.35,
  y0: -1.1,
  y1: 1.45,
  eye: { x: 0.44, y: -0.08, rx: 0.075, ry: 0.034, tilt: 0.12 },
  jaw: { hinge: -0.42, z: -0.25 },
  mouth: { y: -0.52, w: 0.9, h: 0.24, z: 0.02 },
  top: 1.3,
  chainX: 0.55,
  freq: 42,
  gild: 0xa9b8ff,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = supEll(x, y + 0.08, 0.74, 0.9, 2.3);
    d = smin(d, finD(ax, y), 0.08);
    d = smin(d, taper(x, y, 0, 0.66, 0, 1.0, 0.13, 0.08), 0.08);
    d = smin(d, flukeD(ax, y), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    const se = supEll(x, y + 0.08, 0.74, 0.9, 2.3);
    let h = 0.24 * Math.sqrt(sat(-se / 0.5));
    // a broad brow plane and the long upper jaw
    h += chamfer(ell(x, y, 0, 0.34, 0.5, 0.26), 0.05, 0.16);
    h += chamfer(Math.max(Math.abs(x) - 0.16 + 0.1 * (y - 0.25), Math.abs(y - 0.2) - 0.35), 0.05, 0.08);
    // tubercles: rows of knobs on the head
    for (let r = 0; r < 3; r++)
      for (let c = -2; c <= 2; c++) {
        const kx = c * 0.13 + (r % 2) * 0.065;
        const ky = 0.62 - r * 0.13;
        if (Math.abs(kx) > 0.38) continue;
        h += pillow(len(x - kx, y - ky) - 0.032, 0.03, 0.022);
      }
    // fins: a sharp crest with knobs along the leading edge
    const fs = segH(ax, y, 0.56, -0.12, 1.22, -0.82);
    const fd = finD(ax, y);
    let fin = chamfer(fd, 0.13 * (1 - 0.5 * fs.h), 0.08);
    for (let k = 0; k < 6; k++) {
      const u = 0.15 + k * 0.14;
      const kx = 0.56 + (1.22 - 0.56) * u + 0.1 * (1 - u);
      const ky = -0.12 + (-0.82 + 0.12) * u + 0.11 * (1 - u);
      fin += pillow(len(ax - kx, y - ky) - 0.03 * (1 - u * 0.6), 0.03, 0.02);
    }
    h = Math.max(h, fin);
    // fluke crest
    h = Math.max(h, ridge(Math.abs(x), 0.15, 0.14) * ss(1.0, 0.92, y) * ss(0.6, 0.7, y) + chamfer(taper(x, y, 0, 0.66, 0, 1.0, 0.13, 0.08), 0.05, 0.05));
    const fl = flukeD(ax, y);
    h = Math.max(h, chamfer(fl, 0.13, 0.06) + 0.012 * Math.sin(ax * 40) * sat(-fl / 0.03));
    // barnacles, gathered like jewels on the brow
    for (let k = 0; k < 12; k++) {
      const cx = (k < 6 ? -0.34 : 0.3) + 0.12 * (hsh(k * 3.1) - 0.5);
      const cy = 0.12 + 0.1 * (hsh(k * 5.7) - 0.5);
      const r = 0.022 + 0.016 * hsh(k * 1.3);
      const d = len(x - cx, y - cy);
      h += 0.024 * ss(r * 1.4, 0, d) - 0.016 * ss(r * 0.5, 0, d);
    }
    // the long solemn mouth, and the throat pleats beneath it
    const my = whaleMouth(x);
    h += vcut(Math.abs(y - my), 0.05, 0.028) * ss(0.72, 0.6, ax);
    h += ridge(Math.abs(y - my - 0.045), 0.03, 0.04) * ss(0.7, 0.5, ax);
    const below = ss(my - 0.04, my - 0.1, y);
    const px = x * (1 + 0.7 * (my - y));
    h += vcut(Math.abs(px * 13 - Math.round(px * 13)), 0.022, 0.3) * below;
    // small deep eyes with wrinkle arcs: old and patient
    h += carvedEye(x, y, this.eye, 0.05, 0.025);
    for (let k = 1; k <= 3; k++) h += ridge(Math.abs(len((ax - this.eye.x) / 1.7, y - this.eye.y) - 0.05 - k * 0.028), 0.01, 0.011) * (y < this.eye.y + 0.01 ? 1 : 0.25);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(whaleMouth(x) - 0.02, whaleMouth(x) - 0.1, y) * ss(0.78, 0.62, Math.abs(x));
  },
};

// ---------------------------------------------------------------- bacteria colony
const flagella = (x: number, y: number) => {
  let d = 1e9;
  for (let k = 0; k < 11; k++) {
    const up = k % 2 === 0;
    const ang = up ? Math.PI / 2 + (k - 5) * 0.17 : -Math.PI / 2 + (k - 5) * 0.3;
    const r0 = 0.8;
    let px = Math.cos(ang) * r0;
    let py = Math.sin(ang) * r0;
    const L = up ? 0.42 : 0.52;
    for (let s = 0; s < 5; s++) {
      const u = (s + 1) / 5;
      const w = Math.sin(u * 7 + k) * 0.06;
      const nx = Math.cos(ang) * (r0 + L * u) - Math.sin(ang) * w;
      const ny = Math.sin(ang) * (r0 + L * u) + Math.cos(ang) * w;
      d = Math.min(d, taper(x, y, px, py, nx, ny, 0.034 * (1 - s * 0.16), 0.034 * (1 - (s + 1) * 0.16)));
      px = nx;
      py = ny;
    }
  }
  return d;
};
interface Cell {
  x: number;
  y: number;
  a: number;
  l: number;
}
const smileY = (x: number) => -0.42 - 0.12 * Math.cos(x * 4);
/** rods laid in rings, like a colony grown out from its centre */
const CELLS: Cell[] = (() => {
  const out: Cell[] = [];
  for (let ring = 0; ring < 7; ring++) {
    const r = 0.1 + ring * 0.113;
    const n = Math.max(4, Math.floor((2 * Math.PI * r) / 0.135));
    for (let k = 0; k < n; k++) {
      const id = ring * 97 + k;
      const a = ((k + 0.5 * (ring % 2) + 0.25 * (hsh(id) - 0.5)) / n) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 1.05;
      if (len(Math.abs(x) - 0.3, y - 0.15) < 0.19) continue;
      if (Math.abs(y - smileY(x)) < 0.085 && Math.abs(x) < 0.47) continue;
      out.push({ x, y, a: a + Math.PI / 2 + 0.35 * (hsh(id + 3) - 0.5), l: 0.035 + 0.02 * hsh(id + 5) });
    }
  }
  return out;
})();
const bacteria: MaskDef = {
  id: 'bacteria',
  x0: -1.35,
  x1: 1.35,
  y0: -1.45,
  y1: 1.35,
  eye: { x: 0.3, y: 0.15, rx: 0.085, ry: 0.06, tilt: 0 },
  jaw: { hinge: -0.36, z: -0.05 },
  mouth: { y: -0.5, w: 0.7, h: 0.22, z: 0.03 },
  top: 1.25,
  chainX: 0.5,
  freq: 40,
  gild: 0x9ff2e2,
  outline(x, y) {
    const a = Math.atan2(y, x);
    let d = ell(x, y, 0, 0, 0.82, 0.86) - 0.022 * Math.sin(a * 13) - 0.016 * Math.sin(a * 7 + 1);
    d = smin(d, flagella(x, y), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    const base = dome(x, y, 0.88, 0.92, 0.18);
    let c = 0;
    for (const C of CELLS) {
      if (Math.abs(x - C.x) > 0.12 || Math.abs(y - C.y) > 0.12) continue;
      const dx = Math.cos(C.a) * C.l;
      const dy = Math.sin(C.a) * C.l;
      c = Math.max(c, pillow(seg(x, y, C.x - dx, C.y - dy, C.x + dx, C.y + dy) - 0.036, 0.055, 0.03));
    }
    let h = base + c;
    // the eyes: rings of round cells round deep sockets
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      h = Math.max(h, base + pillow(len(ax - this.eye.x - Math.cos(a) * 0.14, y - this.eye.y - Math.sin(a) * 0.12) - 0.034, 0.06, 0.028));
    }
    h += carvedEye(x, y, this.eye, 0.07, 0.0);
    // the smile: a chain of round cells
    for (let k = 0; k < 9; k++) {
      const sx = -0.4 + k * 0.1;
      h = Math.max(h, base + pillow(len(x - sx, y - smileY(sx)) - 0.04, 0.065, 0.03));
    }
    h = Math.max(h, pillow(flagella(x, y), 0.06, 0.03));
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(-0.38, -0.48, y) * ss(0.55, 0.4, Math.abs(x)) * ss(-1.0, -0.85, y);
  },
};

// ---------------------------------------------------------------- smallpox virion
const grin = (x: number) => -0.44 - 0.14 * Math.cos(x * 3.6);
const smallpox: MaskDef = {
  id: 'smallpox',
  x0: -1.0,
  x1: 1.0,
  y0: -1.15,
  y1: 1.15,
  eye: { x: 0.27, y: 0.22, rx: 0.1, ry: 0.06, tilt: -0.18 },
  jaw: { hinge: -0.42, z: -0.05 },
  mouth: { y: -0.56, w: 0.8, h: 0.26, z: 0.03 },
  top: 1.05,
  chainX: 0.42,
  freq: 44,
  gild: 0xf0d27a,
  outline(x, y) {
    const a = Math.atan2(y, x);
    return roundBox(x, y, 0.74, 0.95, 0.36) - 0.016 * Math.max(0, Math.sin(a * 30));
  },
  relief(x, y) {
    const ax = Math.abs(x);
    const sx = x / 0.8;
    const sy = y / 1.0;
    let h = 0.22 * Math.pow(sat(1 - Math.pow(sx * sx, 2) - Math.pow(sy * sy, 2)), 0.35);
    // the virion's surface: short wavy ridges
    const wx = x + 0.08 * vn(x * 6, y * 6);
    const wy = y + 0.08 * vn(x * 6 + 7, y * 6 + 3);
    const r1 = Math.sin(wx * 34 + Math.sin(wy * 21) * 2.0) * Math.sin(wy * 30 + 1.3);
    h += 0.012 * ss(0.2, 0.9, r1);
    // pustules: raised domes with a central dimple
    for (let k = 0; k < 18; k++) {
      const px = (hsh(k * 4.1) - 0.5) * 1.3;
      const py = (hsh(k * 7.3) - 0.5) * 1.7;
      if (len(Math.abs(px) - 0.27, py - 0.22) < 0.2 || Math.abs(py - grin(px)) < 0.14) continue;
      const r = 0.05 + 0.035 * hsh(k * 2.2);
      const d = len(x - px, y - py);
      h += pillow(d - r, 0.05, r * 0.8) - 0.03 * ss(r * 0.35, 0, d);
    }
    // heavy brows and deep eye pits
    h += ridge(seg(ax, y, 0.1, 0.33, 0.42, 0.36), 0.06, 0.08);
    h += carvedEye(x, y, this.eye, 0.09, 0.04);
    // the wide grin, lips chamfered, teeth
    const my = grin(x);
    h += vcut(Math.abs(y - my), 0.07, 0.035) * ss(0.5, 0.36, ax);
    h += ridge(Math.abs(y - my - 0.05), 0.035, 0.035) * ss(0.52, 0.3, ax);
    h += ridge(Math.abs(y - my + 0.06), 0.03, 0.035) * ss(0.48, 0.28, ax);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(grin(x) - 0.02, grin(x) - 0.09, y) * ss(0.56, 0.4, Math.abs(x));
  },
};

// ---------------------------------------------------------------- human (the outro: we take the gods' seats)
/** a calm human face in bone porcelain: no crest, no god-light in the eyes (outro) */
const human: MaskDef = {
  id: 'human',
  x0: -0.8,
  x1: 0.8,
  y0: -1.15,
  y1: 1.05,
  eye: { x: 0.24, y: 0.12, rx: 0.1, ry: 0.035, tilt: -0.06 },
  jaw: { hinge: -0.5, z: -0.05 },
  mouth: { y: -0.5, w: 0.3, h: 0.14, z: 0.03 },
  top: 1.0,
  chainX: 0.32,
  freq: 52,
  gild: 0xe9e2d4,
  outline(x, y) {
    // an oval face, a little narrower at the jaw, with a high brow
    const w = 0.6 - 0.12 * ss(-0.2, -0.95, y) + 0.03 * ss(0.4, 0.0, y);
    return (len(x / w, (y + 0.06) / 0.98) - 1) * Math.min(w, 0.98);
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.06, 0.64, 1.02, 0.24);
    // brow ridge, soft temples, cheekbones
    h += ridge(seg(ax, y, 0.04, 0.26, 0.4, 0.25), 0.04, 0.09);
    h += pillow(ell(ax, y, 0.34, -0.12, 0.17, 0.14), 0.03, 0.12);
    h += carvedEye(x, y, this.eye, 0.05, 0.022);
    // the nose: a bridge, a tip, wings
    h += ridge(ax, 0.07 * ss(0.26, 0.0, y) * ss(-0.32, -0.12, y) + 0.0, 0.07 + 0.05 * sat((0.2 - y) / 0.5)) * (y < 0.26 && y > -0.34 ? 1 : 0);
    h += pillow(ell(x, y, 0, -0.27, 0.07, 0.06), 0.06, 0.05);
    h += pillow(ell(ax, y, 0.07, -0.31, 0.05, 0.035), 0.035, 0.03);
    // philtrum, lips (closed), chin
    h += vcut(seg(x, y, 0, -0.36, 0, -0.43), 0.012, 0.02);
    h += pillow(ell(x, y, 0, -0.47, 0.16, 0.035), 0.03, 0.03) * 1;
    h += vcut(Math.abs(y + 0.5 + 0.03 * Math.cos(x * 9)) * (ax < 0.16 ? 1 : 3), 0.025, 0.012);
    h += pillow(ell(x, y, 0, -0.55, 0.13, 0.035), 0.028, 0.03);
    h += pillow(ell(x, y, 0, -0.8, 0.15, 0.1), 0.04, 0.08);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(-0.5, -0.58, y) * ss(0.3, 0.18, Math.abs(x));
  },
};

export const MASK_DEFS = { tiger, redwood, scorpion, whale, bacteria, smallpox, human } as const satisfies Record<string, MaskDef>;

// ---------------------------------------------------------------- mesher
const BEV = 0.09;
const THICK = 0.035;
const BACK = 0.05;

/** mesh a mask: front relief and a shallow back, closed at a rounded bevel along the outline */
export function buildMaskGeometry(def: MaskDef, step = 0.0125) {
  const nx = Math.ceil((def.x1 - def.x0) / step) + 1;
  const ny = Math.ceil((def.y1 - def.y0) / step) + 1;
  const N = nx * ny;
  const D = new Float32Array(N);
  const Zf = new Float32Array(N);
  const Hh = new Float32Array(N);
  const P = new Float32Array(N);
  const J = new Float32Array(N);
  const zAt = (x: number, y: number) => {
    const d = def.outline(x, y);
    const e = sat(-d / BEV);
    const bev = Math.sqrt(e * (2 - e));
    return { z: (THICK + Math.max(0, def.relief(x, y))) * bev, d, bev };
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const x = def.x0 + i * step;
      const y = def.y0 + j * step;
      const s = zAt(x, y);
      D[k] = s.d;
      Zf[k] = s.z;
      Hh[k] = s.z;
      P[k] = def.pattern(x, y);
      J[k] = def.jawW(x, y);
    }
  // normals from central differences of the front height
  const nf = new Float32Array(N * 3);
  const nb = new Float32Array(N * 3);
  const zb = new Float32Array(N);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const e = sat(-D[k] / BEV);
      zb[k] = -BACK * Math.sqrt(e * (2 - e)) - 0.04 * dome(def.x0 + i * step, def.y0 + j * step, 1.1, 1.3, 1);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const il = Math.max(0, i - 1);
      const ir = Math.min(nx - 1, i + 1);
      const jd = Math.max(0, j - 1);
      const ju = Math.min(ny - 1, j + 1);
      const dzx = (Zf[j * nx + ir] - Zf[j * nx + il]) / ((ir - il) * step);
      const dzy = (Zf[ju * nx + i] - Zf[jd * nx + i]) / ((ju - jd) * step);
      let l = Math.hypot(dzx, dzy, 1);
      nf[k * 3] = -dzx / l;
      nf[k * 3 + 1] = -dzy / l;
      nf[k * 3 + 2] = 1 / l;
      const bzx = (zb[j * nx + ir] - zb[j * nx + il]) / ((ir - il) * step);
      const bzy = (zb[ju * nx + i] - zb[jd * nx + i]) / ((ju - jd) * step);
      l = Math.hypot(bzx, bzy, 1);
      nb[k * 3] = bzx / l;
      nb[k * 3 + 1] = bzy / l;
      nb[k * 3 + 2] = -1 / l;
    }
  // compact: keep vertices near or inside the outline
  const keep = new Int32Array(N).fill(-1);
  let nv = 0;
  for (let k = 0; k < N; k++) if (D[k] < step * 2.5) keep[k] = nv++;
  const pos = new Float32Array(nv * 2 * 3);
  const nor = new Float32Array(nv * 2 * 3);
  const aD = new Float32Array(nv * 2);
  const aH = new Float32Array(nv * 2);
  const aP = new Float32Array(nv * 2);
  const aJ = new Float32Array(nv * 2);
  for (let k = 0; k < N; k++) {
    const v = keep[k];
    if (v < 0) continue;
    const i = k % nx;
    const j = Math.floor(k / nx);
    const x = def.x0 + i * step;
    const y = def.y0 + j * step;
    for (const side of [0, 1]) {
      const o = v + side * nv;
      pos[o * 3] = x;
      pos[o * 3 + 1] = y;
      pos[o * 3 + 2] = side === 0 ? Zf[k] : zb[k];
      const n = side === 0 ? nf : nb;
      nor[o * 3] = n[k * 3];
      nor[o * 3 + 1] = n[k * 3 + 1];
      nor[o * 3 + 2] = n[k * 3 + 2];
      aD[o] = D[k];
      aH[o] = side === 0 ? Hh[k] : -0.02;
      aP[o] = P[k];
      aJ[o] = J[k];
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      if (keep[a] < 0 || keep[b] < 0 || keep[c] < 0 || keep[d] < 0) continue;
      if (D[a] > 0.004 && D[b] > 0.004 && D[c] > 0.004 && D[d] > 0.004) continue;
      // front (faces +z)
      idx.push(keep[a], keep[b], keep[d], keep[a], keep[d], keep[c]);
      // back (faces -z)
      idx.push(keep[a] + nv, keep[d] + nv, keep[b] + nv, keep[a] + nv, keep[c] + nv, keep[d] + nv);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(aD, 1));
  g.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
  g.setAttribute('aPat', new THREE.BufferAttribute(aP, 1));
  g.setAttribute('aJaw', new THREE.BufferAttribute(aJ, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
