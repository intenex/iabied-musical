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
const eyeSocket = (x: number, y: number, e: MaskDef['eye'], depth: number, rim: number) => {
  const d = ell(Math.abs(x), y, e.x, e.y, e.rx * 1.25, e.ry * 1.9);
  return groove(Math.max(d, 0), depth, 0.06) * (d < 0 ? 1 : 1) + lump(Math.abs(d + 0.02) - 0.02, rim, 0.04);
};

// ---------------------------------------------------------------- tiger
const tiger: MaskDef = {
  id: 'tiger',
  x0: -1.25,
  x1: 1.25,
  y0: -1.15,
  y1: 1.25,
  eye: { x: 0.3, y: 0.15, rx: 0.15, ry: 0.06, tilt: -0.22 },
  jaw: { hinge: -0.46, z: -0.05 },
  mouth: { y: -0.6, w: 0.62, h: 0.3, z: 0.04 },
  top: 1.15,
  chainX: 0.46,
  freq: 46,
  gild: 0xffc47a,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = ell(x, y, 0, -0.05, 0.84, 0.95);
    d = smin(d, ell(ax, y, 0.6, 0.86, 0.24, 0.27), 0.1);
    // cheek ruff: tufts sweeping out and down
    d = smin(d, taper(ax, y, 0.62, 0.05, 1.12, -0.08, 0.2, 0.0), 0.06);
    d = smin(d, taper(ax, y, 0.62, -0.25, 1.1, -0.42, 0.22, 0.0), 0.06);
    d = smin(d, taper(ax, y, 0.5, -0.55, 0.92, -0.78, 0.2, 0.0), 0.06);
    d = smin(d, taper(ax, y, 0.15, -0.85, 0.32, -1.08, 0.14, 0.0), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.05, 0.95, 1.05, 0.26);
    h += dome(ax - 0.6, y - 0.86, 0.25, 0.28, 0.06) - lump(ell(ax, y, 0.6, 0.84, 0.12, 0.14), 0.07, 0.06);
    // ruff: combed fur grooves
    const ruff = ss(0.55, 0.75, ax) * ss(-1.0, -0.6, y) * ss(0.3, 0.0, y);
    h += ruff * 0.02 * Math.sin((y * 1.6 - ax * 2.2) * 26);
    // brow, cheekbones, muzzle
    h += lump(taper(ax, y, 0.1, 0.36, 0.52, 0.3, 0.09, 0.06), 0.07, 0.08);
    h += lump(ell(ax, y, 0.5, -0.12, 0.3, 0.28), 0.05, 0.2);
    h += lump(seg(x, y, 0, 0.34, 0, -0.1) - 0.1, 0.07, 0.12);
    h += lump(ell(x, y, 0, -0.17, 0.13, 0.085), 0.1, 0.08);
    h += lump(ell(ax, y, 0.15, -0.38, 0.19, 0.15), 0.1, 0.12);
    h += lump(ell(x, y, 0, -0.74, 0.2, 0.12), 0.05, 0.1);
    // whisker dots on the pads
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const d = len(ax - (0.1 + c * 0.075 + r * 0.02), y - (-0.33 - r * 0.07));
        h -= 0.012 * (1 - ss(0, 0.018, d));
      }
    // nose, philtrum and the mouth line
    h += groove(seg(x, y, 0, -0.26, 0, -0.44), 0.035, 0.025);
    h += groove(Math.abs(len(ax - 0.15, y + 0.44) - 0.16) + Math.max(0, y + 0.44) * 2.0, 0.04, 0.025);
    h += eyeSocket(x, y, this.eye, 0.08, 0.025);
    // stripes: a shallow carved channel under the lacquer
    h -= 0.014 * stripeT(x, y);
    return h;
  },
  pattern(x, y) {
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
    const yy = 0.52 + k * 0.12;
    const w = 0.26 - k * 0.05;
    d = Math.min(d, taper(ax, y, 0.0, yy + 0.04, w, yy - 0.05, 0.028, 0.004));
  }
  // cheek bands from the ruff inward
  for (let k = 0; k < 3; k++) {
    const yy = 0.05 - k * 0.23;
    d = Math.min(d, taper(ax, y, 0.98 - k * 0.04, yy - 0.02, 0.6 - k * 0.04, yy + 0.07, 0.045, 0.006));
  }
  // temple stripes
  d = Math.min(d, taper(ax, y, 0.8, 0.45, 0.58, 0.52, 0.04, 0.005));
  return 1 - ss(0, 0.012, d);
}

// ---------------------------------------------------------------- redwood
const redwood: MaskDef = {
  id: 'redwood',
  x0: -1.0,
  x1: 1.0,
  y0: -1.5,
  y1: 1.75,
  eye: { x: 0.24, y: 0.12, rx: 0.085, ry: 0.085, tilt: 0 },
  jaw: { hinge: -0.5, z: -0.05 },
  mouth: { y: -0.6, w: 0.44, h: 0.24, z: 0.03 },
  top: 1.7,
  chainX: 0.32,
  freq: 40,
  gild: 0xd7d48e,
  outline(x, y) {
    let d = ell(x, y, 0, -0.2, 0.62, 0.95);
    // a long bark beard
    d = smin(d, ell(x, y, 0, -0.95, 0.34, 0.5), 0.12);
    // the three-tier conifer crown
    for (let k = 0; k < 3; k++) {
      const by = 0.42 + k * 0.33;
      d = smin(d, tri(x, y, by + 0.62 - k * 0.05, by, 0.7 - k * 0.14), 0.04);
    }
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.25, 0.66, 1.25, 0.22);
    // crown tiers: each a raised shelf with needle hatching
    for (let k = 0; k < 3; k++) {
      const by = 0.42 + k * 0.33;
      const dt = tri(x, y, by + 0.62 - k * 0.05, by, 0.7 - k * 0.14);
      h = Math.max(h, lump(dt, 0.12 + k * 0.02, 0.18) + 0.01 * Math.sin((ax * 1.0 + (y - by)) * 60) * ss(0.0, -0.05, dt));
    }
    // bark: vertical fissures
    const fx = x * 8.5 + 0.35 * Math.sin(y * 6.0) + 0.6 * vn(x * 3, y * 2);
    const f = Math.abs((fx - Math.floor(fx)) - 0.5);
    const bark = ss(0.1, -0.1, ell(x, y, 0, -0.35, 0.62, 1.15)) * (1 - ss(0.0, 0.08, y - 0.45));
    h -= 0.03 * (1 - ss(0.0, 0.12, f)) * bark;
    // knot eyes in tree rings
    const de = len(ax - this.eye.x, y - this.eye.y);
    h -= 0.07 * (1 - ss(0.05, 0.14, de));
    h += 0.012 * Math.cos(de * 95) * ss(0.28, 0.12, de) * ss(0.06, 0.12, de);
    // brow shelf, a long nose ridge, the mouth split
    h += lump(taper(ax, y, 0.05, 0.28, 0.42, 0.24, 0.07, 0.04), 0.06, 0.07);
    h += lump(seg(x, y, 0, 0.26, 0, -0.32) - 0.06, 0.08, 0.1);
    h += groove(seg(x, y, -0.22, -0.55, 0.22, -0.55), 0.05, 0.03);
    return h;
  },
  pattern(x, y) {
    return y > 0.42 ? 2 * ss(0.4, 0.5, y) * 0 : 0;
  },
  jawW(x, y) {
    return ss(-0.52, -0.62, y) * ss(0.4, 0.22, Math.abs(x));
  },
};

// ---------------------------------------------------------------- scorpion
const scorpion: MaskDef = {
  id: 'scorpion',
  x0: -1.25,
  x1: 1.25,
  y0: -1.0,
  y1: 1.6,
  eye: { x: 0.27, y: 0.36, rx: 0.1, ry: 0.05, tilt: 0.35 },
  jaw: { hinge: -0.44, z: -0.05 },
  mouth: { y: -0.56, w: 0.4, h: 0.24, z: 0.03 },
  top: 1.5,
  chainX: 0.55,
  freq: 44,
  gild: 0xcff28e,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = ell(x, y, 0, 0.0, 0.62, 0.74);
    // pincers: arm, then a claw with its gap
    d = smin(d, taper(ax, y, 0.42, -0.3, 0.86, 0.06, 0.12, 0.09), 0.08);
    let claw = ell(ax, y, 0.92, 0.42, 0.2, 0.34);
    claw = smax(claw, -taper(ax, y, 0.92, 0.82, 0.93, 0.36, 0.05, 0.01), 0.02);
    d = smin(d, claw, 0.06);
    // the tail: segments arching over the head to a stinger
    const pts = [
      [0.42, 0.55, 0.13],
      [0.46, 0.8, 0.12],
      [0.38, 1.04, 0.11],
      [0.18, 1.22, 0.1],
      [-0.06, 1.24, 0.09],
    ];
    for (const [px, py, r] of pts) d = smin(d, len(x - px, y - py) - r, 0.04);
    d = smin(d, taper(x, y, -0.06, 1.24, -0.22, 0.98, 0.07, 0.0), 0.03);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y, 0.66, 0.78, 0.22);
    // carapace plates: shallow steps with a groove between
    const pb = (y + 0.75) / 0.25;
    const fp = pb - Math.floor(pb);
    const inCar = ss(0.02, -0.04, ell(x, y, 0, 0, 0.62, 0.74));
    h += inCar * (0.018 * fp - 0.03 * (1 - ss(0.0, 0.1, fp)) - 0.02 * (1 - ss(0.9, 1.0, fp)) * 0);
    // median eyes and lateral eye clusters
    h += lump(len(ax - 0.07, y - 0.28) - 0.05, 0.07, 0.04);
    h += eyeSocket(x, y, this.eye, 0.05, 0.02);
    // pincers: raised, ridged
    const arm = taper(ax, y, 0.42, -0.3, 0.86, 0.06, 0.12, 0.09);
    h = Math.max(h, lump(arm, 0.17, 0.12));
    let claw = ell(ax, y, 0.92, 0.42, 0.2, 0.34);
    claw = smax(claw, -taper(ax, y, 0.92, 0.82, 0.93, 0.36, 0.05, 0.01), 0.02);
    h = Math.max(h, lump(claw, 0.2, 0.16) + 0.012 * Math.sin(y * 60) * ss(0, -0.05, claw));
    // tail segments
    const pts = [
      [0.42, 0.55, 0.13],
      [0.46, 0.8, 0.12],
      [0.38, 1.04, 0.11],
      [0.18, 1.22, 0.1],
      [-0.06, 1.24, 0.09],
    ];
    for (const [px, py, r] of pts) h = Math.max(h, lump(len(x - px, y - py) - r, 0.16, r));
    h = Math.max(h, lump(taper(x, y, -0.06, 1.24, -0.22, 0.98, 0.07, 0.0), 0.12, 0.06));
    // chelicerae
    h += lump(ell(ax, y, 0.09, -0.55, 0.07, 0.1), 0.06, 0.06);
    return h;
  },
  pattern(x, y) {
    const pb = (y + 0.75) / 0.25;
    const fp = pb - Math.floor(pb);
    const inCar = ell(x, y, 0, 0, 0.62, 0.74) < -0.02;
    return inCar && fp < 0.12 ? 1 : 0;
  },
  jawW(x, y) {
    return ss(-0.44, -0.54, y) * ss(0.24, 0.14, Math.abs(x));
  },
};

// ---------------------------------------------------------------- whale
const whaleMouth = (x: number) => -0.3 - 0.12 * Math.cos(x * 1.9);
const whale: MaskDef = {
  id: 'whale',
  x0: -1.25,
  x1: 1.25,
  y0: -1.05,
  y1: 1.45,
  eye: { x: 0.56, y: -0.08, rx: 0.09, ry: 0.05, tilt: -0.25 },
  jaw: { hinge: -0.34, z: -0.25 },
  mouth: { y: -0.48, w: 1.1, h: 0.26, z: 0.02 },
  top: 1.3,
  chainX: 0.62,
  freq: 42,
  gild: 0xa9b8ff,
  outline(x, y) {
    const ax = Math.abs(x);
    let d = ell(x, y, 0, -0.1, 0.94, 0.86);
    // the raised fluke: a stalk and two swept lobes
    d = smin(d, taper(x, y, 0, 0.6, 0, 0.98, 0.16, 0.1), 0.08);
    const ly = y - 1.0 - 0.28 * ax * ax;
    d = smin(d, smax(ell(ax, ly, 0.38, 0.02, 0.44, 0.14), -ell(ax, ly, 0.1, -0.16, 0.24, 0.14), 0.04), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y + 0.1, 1.0, 0.92, 0.27);
    // fluke
    const ly = y - 1.0 - 0.28 * ax * ax;
    const fl = smax(ell(ax, ly, 0.38, 0.02, 0.44, 0.14), -ell(ax, ly, 0.1, -0.16, 0.24, 0.14), 0.04);
    h = Math.max(h, lump(fl, 0.12, 0.12) + 0.03 * ss(0.3, 0.0, ax) * ss(0, -0.04, fl));
    h = Math.max(h, lump(taper(x, y, 0, 0.6, 0, 0.98, 0.16, 0.1), 0.15, 0.12));
    // barnacle clusters
    for (let k = 0; k < 14; k++) {
      const cx = (k < 7 ? -0.42 : 0.5) + 0.16 * (hsh(k * 3.1) - 0.5);
      const cy = (k < 7 ? 0.42 : 0.3) + 0.14 * (hsh(k * 5.7) - 0.5);
      const r = 0.025 + 0.02 * hsh(k * 1.3);
      const d = len(x - cx, y - cy);
      h += 0.025 * ss(r * 1.4, 0, d) - 0.018 * ss(r * 0.5, 0, d);
    }
    // the long mouth and the throat pleats under it
    const my = whaleMouth(x);
    h += groove(Math.abs(y - my), 0.05, 0.03) * ss(0.92, 0.7, ax);
    h += lump(Math.abs(y - my - 0.04) - 0.02, 0.02, 0.03) * ss(0.9, 0.6, ax);
    const below = ss(my - 0.06, my - 0.12, y);
    const px = x * (1 + 0.4 * (my - y));
    h -= 0.02 * below * (1 - ss(0, 0.25, Math.abs((px * 13) - Math.round(px * 13))));
    h += eyeSocket(x, y, this.eye, 0.05, 0.03);
    // the blowhole ridge on the brow
    h += lump(ell(x, y, 0, 0.5, 0.18, 0.06), 0.03, 0.05);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(whaleMouth(x) - 0.02, whaleMouth(x) - 0.1, y);
  },
};

// ---------------------------------------------------------------- bacteria colony
const flagella = (x: number, y: number) => {
  let d = 1e9;
  for (let k = 0; k < 11; k++) {
    const a = -Math.PI / 2 + (k - 5) * 0.32 + (k > 5 ? 0 : 0);
    const up = k % 2 === 0;
    const ang = up ? Math.PI / 2 + (k - 5) * 0.16 : a;
    const r0 = 0.8;
    let px = Math.cos(ang) * r0;
    let py = Math.sin(ang) * r0;
    const L = up ? 0.42 : 0.5;
    for (let s = 0; s < 5; s++) {
      const u = (s + 1) / 5;
      const w = Math.sin(u * 7 + k) * 0.06;
      const nx = Math.cos(ang) * (r0 + L * u) - Math.sin(ang) * w;
      const ny = Math.sin(ang) * (r0 + L * u) + Math.cos(ang) * w;
      d = Math.min(d, taper(x, y, px, py, nx, ny, 0.035 * (1 - s * 0.16), 0.035 * (1 - (s + 1) * 0.16)));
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
const CELLS: Cell[] = (() => {
  const out: Cell[] = [];
  const S = 0.13;
  for (let i = -8; i <= 8; i++)
    for (let j = -8; j <= 8; j++) {
      const k = i * 31 + j * 7;
      const x = i * S + (hsh(k) - 0.5) * S * 0.8;
      const y = j * S + (hsh(k + 1) - 0.5) * S * 0.8;
      if (len(x / 0.8, y / 0.84) > 1) continue;
      // keep the eyes and the smile clear
      if (len(Math.abs(x) - 0.3, y - 0.15) < 0.2) continue;
      if (Math.abs(y - (-0.42 - 0.12 * Math.cos(x * 4))) < 0.09 && Math.abs(x) < 0.45) continue;
      out.push({ x, y, a: hsh(k + 2) * Math.PI, l: 0.04 + 0.05 * hsh(k + 3) });
    }
  return out;
})();
const bacteria: MaskDef = {
  id: 'bacteria',
  x0: -1.35,
  x1: 1.35,
  y0: -1.4,
  y1: 1.35,
  eye: { x: 0.3, y: 0.15, rx: 0.09, ry: 0.075, tilt: 0 },
  jaw: { hinge: -0.36, z: -0.05 },
  mouth: { y: -0.5, w: 0.7, h: 0.22, z: 0.03 },
  top: 1.25,
  chainX: 0.5,
  freq: 40,
  gild: 0x9ff2e2,
  outline(x, y) {
    const a = Math.atan2(y, x);
    let d = ell(x, y, 0, 0, 0.82, 0.86) - 0.025 * Math.sin(a * 13) - 0.02 * Math.sin(a * 7 + 1);
    d = smin(d, flagella(x, y), 0.05);
    return d;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    let h = dome(x, y, 0.88, 0.92, 0.2);
    // rods and cocci
    let c = 0;
    for (const C of CELLS) {
      if (Math.abs(x - C.x) > 0.2 || Math.abs(y - C.y) > 0.2) continue;
      const dx = Math.cos(C.a) * C.l;
      const dy = Math.sin(C.a) * C.l;
      const d = seg(x, y, C.x - dx, C.y - dy, C.x + dx, C.y + dy) - 0.034;
      c = Math.max(c, lump(d, 0.05, 0.035));
    }
    h += c;
    // eyes: rings of cocci around a deep socket
    const de = len(ax - this.eye.x, y - this.eye.y);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const d = len(ax - this.eye.x - Math.cos(a) * 0.15, y - this.eye.y - Math.sin(a) * 0.13) - 0.035;
      h = Math.max(h, dome(0, 0, 1, 1, 0) + lump(d, 0.06, 0.03) + dome(x, y, 0.88, 0.92, 0.2));
    }
    h -= 0.06 * (1 - ss(0.06, 0.13, de));
    // the smile: a chain of round cells
    for (let k = 0; k < 9; k++) {
      const sx = -0.4 + k * 0.1;
      const sy = -0.42 - 0.12 * Math.cos(sx * 4);
      h = Math.max(h, dome(x, y, 0.88, 0.92, 0.2) + lump(len(x - sx, y - sy) - 0.04, 0.06, 0.03));
    }
    // flagella: raised whips
    const fd = flagella(x, y);
    h = Math.max(h, lump(fd, 0.06, 0.035));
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
  eye: { x: 0.27, y: 0.22, rx: 0.1, ry: 0.085, tilt: -0.18 },
  jaw: { hinge: -0.42, z: -0.05 },
  mouth: { y: -0.56, w: 0.8, h: 0.26, z: 0.03 },
  top: 1.05,
  chainX: 0.42,
  freq: 44,
  gild: 0xf0d27a,
  outline(x, y) {
    const a = Math.atan2(y, x);
    return roundBox(x, y, 0.74, 0.95, 0.36) - 0.018 * Math.max(0, Math.sin(a * 30)) ;
  },
  relief(x, y) {
    const ax = Math.abs(x);
    // a flat-topped brick dome
    const sx = x / 0.8;
    const sy = y / 1.0;
    let h = 0.22 * Math.pow(sat(1 - Math.pow(sx * sx, 2) - Math.pow(sy * sy, 2)), 0.35);
    // the surface: short wavy ridges (the virion's tubules)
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
      h += 0.05 * ss(r, 0, d) - 0.03 * ss(r * 0.35, 0, d);
    }
    // deep eye pits with pustule rims
    h += eyeSocket(x, y, this.eye, 0.09, 0.04);
    // the wide grin
    const my = grin(x);
    h += groove(Math.abs(y - my), 0.07, 0.035) * ss(0.5, 0.36, ax);
    h += lump(Math.abs(y - my - 0.05) - 0.018, 0.03, 0.03) * ss(0.52, 0.3, ax);
    h += lump(Math.abs(y - my + 0.06) - 0.018, 0.025, 0.03) * ss(0.48, 0.28, ax);
    return h;
  },
  pattern() {
    return 0;
  },
  jawW(x, y) {
    return ss(grin(x) - 0.02, grin(x) - 0.09, y) * ss(0.56, 0.4, Math.abs(x));
  },
};

export const MASK_DEFS = { tiger, redwood, scorpion, whale, bacteria, smallpox } as const satisfies Record<string, MaskDef>;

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
