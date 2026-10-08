import * as THREE from 'three';
import { meshSDFBand, smin, smax, ellipsoid0, clamp, mix, smoothstep, type SDF } from '../../heroes/ay-sdfmesh.ts';

/**
 * CLEAR LINE sculpts: signed-distance shapes (metres) for the cast, baked once
 * to smooth meshes with heroes/ay-sdfmesh.ts. Pure (no DOM): could move to a
 * worker unchanged.
 *
 * Spaces
 *   HEAD   origin at the head's pivot (top of the neck, under the skull),
 *          +y up, +z the way the face looks, +x the character's own left
 *   BODY   origin on the seat between the hips, same axes
 *   HAND   origin at the wrist, +x along the fingers, +y the back of the hand,
 *          +z toward the thumb (a RIGHT hand; the left is mirrored in z)
 *
 * Proportions are an animated series' (a slightly large head, big eyes drawn
 * by the face shader), at real-world scale so props and the set fit.
 */

export type V3 = [number, number, number];

// ---------------------------------------------------------------- primitives
export const ell = (x: number, y: number, z: number, c: V3, r: V3) => ellipsoid0(x - c[0], y - c[1], z - c[2], r[0], r[1], r[2]);

/** iq's round cone between arbitrary points */
export function rcone(px: number, py: number, pz: number, a: V3, b: V3, r1: number, r2: number) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y;
  const x2 = xx * xx + xy * xy + xz * xz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

export function rbox(px: number, py: number, pz: number, b: V3, r: number) {
  const qx = Math.abs(px) - b[0] + r, qy = Math.abs(py) - b[1] + r, qz = Math.abs(pz) - b[2] + r;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

export function torus(px: number, py: number, pz: number, R: number, r: number) {
  const q = Math.sqrt(px * px + pz * pz) - R;
  return Math.sqrt(q * q + py * py) - r;
}

/** rotate a point by the inverse of Euler (x, then y, then z applied) — i.e. into a rotated primitive's frame */
export function rot(p: V3, ex: number, ey: number, ez: number): V3 {
  let [x, y, z] = p;
  // inverse order: undo z, then y, then x
  let c = Math.cos(-ez), s = Math.sin(-ez);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(-ey); s = Math.sin(-ey);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(-ex); s = Math.sin(-ex);
  [y, z] = [y * c - z * s, y * s + z * c];
  return [x, y, z];
}

/** a piecewise-smooth curve through (x, y) knots (Catmull-Rom, clamped ends) */
export function knots(t: number, ks: [number, number][]) {
  if (t <= ks[0][0]) return ks[0][1];
  const n = ks.length;
  if (t >= ks[n - 1][0]) return ks[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > ks[i + 1][0]) i++;
  const p0 = ks[Math.max(0, i - 1)], p1 = ks[i], p2 = ks[i + 1], p3 = ks[Math.min(n - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]);
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]);
  const m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
}

/**
 * Laplacian normal smoothing over the mesh's own edges: cel shading draws the terminator exactly
 * where N·L crosses a threshold, so ripples a few cells wide (from smooth unions and carves) show
 * as dripping edges. A few passes make the bands follow the big form.
 */
export function smoothNormals(g: THREE.BufferGeometry, passes = 3, keep = 0.35) {
  const idx = g.getIndex()!.array;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const count = n.count;
  let cur = Float32Array.from(n.array as Float32Array);
  for (let p = 0; p < passes; p++) {
    const acc = new Float32Array(count * 3);
    const deg = new Float32Array(count);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      for (const [i, j] of [[a, b], [b, c], [c, a], [b, a], [c, b], [a, c]]) {
        acc[i * 3] += cur[j * 3];
        acc[i * 3 + 1] += cur[j * 3 + 1];
        acc[i * 3 + 2] += cur[j * 3 + 2];
        deg[i]++;
      }
    }
    const next = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const d = Math.max(deg[i], 1);
      let x = cur[i * 3] * keep + (acc[i * 3] / d) * (1 - keep);
      let y = cur[i * 3 + 1] * keep + (acc[i * 3 + 1] / d) * (1 - keep);
      let z = cur[i * 3 + 2] * keep + (acc[i * 3 + 2] / d) * (1 - keep);
      const l = Math.hypot(x, y, z) || 1;
      next[i * 3] = x / l;
      next[i * 3 + 1] = y / l;
      next[i * 3 + 2] = z / l;
    }
    cur = next;
  }
  (n.array as Float32Array).set(cur);
  n.needsUpdate = true;
  return g;
}

export function bake(f: SDF, min: V3, max: V3, cell: number): THREE.BufferGeometry {
  return meshSDFBand(f, { x: min[0], y: min[1], z: min[2] }, { x: max[0], y: max[1], z: max[2] }, cell, { levels: [8, 2, 1] });
}

// ---------------------------------------------------------------- heads
export interface HeadShape {
  /** the skull */
  cranium: { c: V3; r: V3 };
  /** the lower face: narrower than the skull */
  face: { c: V3; r: V3 };
  /** chin */
  chin: { c: V3; r: V3 };
  /** the jaw taper: half-width at the chin (y = chinY) and its slope (half-width gained per metre up) */
  jawW: number;
  jawSlope: number;
  chinY: number;
  nose: { c: V3; r: V3; tip: V3; tipR: number };
  lip: { c: V3; r: V3 };
  ear: { c: V3; r: V3 };
}

export const HEAD_JUNE: HeadShape = {
  cranium: { c: [0, 0.142, -0.012], r: [0.084, 0.094, 0.096] },
  face: { c: [0, 0.092, 0.02], r: [0.067, 0.07, 0.074] },
  chin: { c: [0, 0.04, 0.051], r: [0.028, 0.023, 0.025] },
  jawW: 0.04,
  jawSlope: 0.62,
  chinY: 0.028,
  nose: { c: [0, 0.084, 0.09], r: [0.0078, 0.018, 0.013], tip: [0, 0.073, 0.103], tipR: 0.0085 },
  lip: { c: [0, 0.056, 0.079], r: [0.021, 0.011, 0.011] },
  ear: { c: [0.08, 0.098, -0.014], r: [0.0105, 0.023, 0.016] },
};

export const HEAD_FELIX: HeadShape = {
  cranium: { c: [0, 0.145, -0.014], r: [0.086, 0.097, 0.099] },
  face: { c: [0, 0.088, 0.018], r: [0.071, 0.078, 0.076] },
  chin: { c: [0, 0.03, 0.05], r: [0.032, 0.025, 0.027] },
  jawW: 0.044,
  jawSlope: 0.55,
  chinY: 0.018,
  nose: { c: [0, 0.083, 0.093], r: [0.0094, 0.02, 0.014], tip: [0, 0.07, 0.107], tipR: 0.0104 },
  lip: { c: [0, 0.05, 0.08], r: [0.023, 0.011, 0.011] },
  ear: { c: [0.083, 0.095, -0.014], r: [0.011, 0.025, 0.017] },
};

export function headSDF(h: HeadShape): SDF {
  const k = Math.sqrt(1 + h.jawSlope * h.jawSlope);
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = ell(x, y, z, h.cranium.c, h.cranium.r);
    let lower = ell(x, y, z, h.face.c, h.face.r);
    lower = smin(lower, ell(x, y, z, h.chin.c, h.chin.r), 0.03);
    // the jaw: the lower face tapers to the chin (a soft wedge, only below the cheekbones)
    const wedge = (ax - (h.jawW + h.jawSlope * (y - h.chinY))) / k;
    lower = smax(lower, wedge, 0.036);
    d = smin(d, lower, 0.036);
    const nose = smin(ell(x, y, z, h.nose.c, h.nose.r), ell(x, y, z, h.nose.tip, [h.nose.tipR, h.nose.tipR * 0.92, h.nose.tipR * 0.88]), 0.009);
    d = smin(d, nose, 0.012);
    d = smin(d, ell(x, y, z, h.lip.c, h.lip.r), 0.012);
    // ears, tilted back a little, with a shallow bowl
    const pe = rot([ax - h.ear.c[0], y - h.ear.c[1], z - h.ear.c[2]], 0, 0.35, -0.12);
    let ear = ellipsoid0(pe[0], pe[1], pe[2], h.ear.r[0], h.ear.r[1], h.ear.r[2]);
    ear = smax(ear, -ellipsoid0(pe[0] - 0.008, pe[1] + 0.002, pe[2] + 0.002, 0.007, h.ear.r[1] * 0.62, h.ear.r[2] * 0.6), 0.004);
    d = smin(d, ear, 0.007);
    return d;
  };
}

export function bakeHead(h: HeadShape, cell = 0.002) {
  return bake(headSDF(h), [-0.12, -0.03, -0.13], [0.12, 0.26, 0.14], cell);
}

// ---------------------------------------------------------------- hair
/** height of a hairline around the head (theta: 0 front, ±π back) */
const hairline = (theta: number, ks: [number, number][]) => knots(Math.abs(theta), ks);

export function hairJuneSDF(): SDF {
  // pulled back into a loose knot high at the back, a side part, soft volume swept back
  const line: [number, number][] = [
    [0, 0.17], [0.4, 0.164], [0.85, 0.142], [1.15, 0.126], [1.45, 0.13], [1.75, 0.118], [2.3, 0.088], [2.8, 0.068], [Math.PI, 0.064],
  ];
  return (x, y, z) => {
    const theta = Math.atan2(x, z + 0.01);
    let cap = ell(x, y, z, [0, 0.144, -0.016], [0.0895, 0.0995, 0.1005]);
    // volume swept back from the part (her right of centre, x < 0)
    cap = smin(cap, ell(x, y, z, [0.024, 0.2, 0.01], [0.056, 0.04, 0.05]), 0.024);
    cap = smin(cap, ell(x, y, z, [-0.046, 0.19, 0.006], [0.042, 0.035, 0.048]), 0.022);
    const hl = hairline(theta, line);
    let d = smax(cap, (hl - y) * 1.2, 0.01);
    // the part: a shallow groove from the hairline back over the crown
    const part = Math.exp(-Math.pow((x + 0.024) / 0.006, 2)) * smoothstep(-0.03, 0.03, z) * smoothstep(0.17, 0.2, y);
    d += part * 0.0018;
    // the knot: a bun of two loose loops
    const bc: V3 = [0, 0.216, -0.084];
    let bun = ell(x, y, z, bc, [0.046, 0.04, 0.044]);
    const p1 = rot([x - 0.012, y - 0.224, z + 0.076], 0.5, 0.3, 0.6);
    bun = smin(bun, torus(p1[0], p1[1], p1[2], 0.027, 0.0135), 0.005);
    const p2 = rot([x + 0.016, y - 0.211, z + 0.09], -0.7, -0.4, -0.3);
    bun = smin(bun, torus(p2[0], p2[1], p2[2], 0.023, 0.0125), 0.005);
    d = smin(d, bun, 0.014);
    return d;
  };
}

export function hairFelixSDF(): SDF {
  const line: [number, number][] = [
    [0, 0.18], [0.45, 0.175], [0.8, 0.16], [1.12, 0.148], [1.36, 0.106], [1.5, 0.11], [1.7, 0.122], [2.1, 0.1], [2.6, 0.076], [Math.PI, 0.07],
  ];
  // a side-swept quiff: short at the sides, the top lifted at the front and swept to his left
  const tips: [V3, number, V3, number][] = [
    [[0.012, 0.218, 0.02], 0.03, [0.05, 0.242, 0.088], 0.009],
    [[-0.022, 0.214, 0.018], 0.028, [0.012, 0.246, 0.086], 0.009],
    [[0.04, 0.206, 0.0], 0.026, [0.082, 0.224, 0.07], 0.008],
  ];
  return (x, y, z) => {
    const theta = Math.atan2(x, z + 0.01);
    const cap = ell(x, y, z, [0, 0.147, -0.016], [0.0915, 0.103, 0.106]);
    const hl = hairline(theta, line);
    let d = smax(cap, (hl - y) * 1.2, 0.008);
    // the top mass, lifted at the front
    const p = rot([x - 0.012, y - 0.207, z - 0.012], -0.32, 0.18, -0.12);
    d = smin(d, ellipsoid0(p[0], p[1], p[2], 0.074, 0.04, 0.084), 0.026);
    let t = 1;
    for (const [a, ra, b, rb] of tips) t = smin(t, rcone(x, y, z, a, b, ra, rb), 0.008);
    d = smin(d, t, 0.016);
    // a soft parting groove on his right
    d += Math.exp(-Math.pow((x + 0.045) / 0.006, 2)) * smoothstep(-0.02, 0.04, z) * smoothstep(0.17, 0.2, y) * 0.0018;
    return d;
  };
}

export function bakeHair(f: SDF, cell = 0.0022) {
  return smoothNormals(bake(f, [-0.13, 0.04, -0.16], [0.13, 0.28, 0.14], cell), 3, 0.4);
}

// ---------------------------------------------------------------- bodies (seated)
export interface BodyShape {
  /** shoulder half-width, chest radii, waist radii */
  shoulder: number;
  chest: V3;
  waist: V3;
  pelvis: V3;
  bust: number;
  /** y of the shoulder line, neck radius */
  shoulderY: number;
  neckR: number;
}

export const BODY_JUNE: BodyShape = { shoulder: 0.158, chest: [0.142, 0.12, 0.096], waist: [0.122, 0.12, 0.09], pelvis: [0.16, 0.11, 0.125], bust: 1, shoulderY: 0.47, neckR: 0.038 };
export const BODY_FELIX: BodyShape = { shoulder: 0.168, chest: [0.155, 0.13, 0.102], waist: [0.142, 0.12, 0.096], pelvis: [0.162, 0.11, 0.122], bust: 0, shoulderY: 0.48, neckR: 0.044 };

export function bodySDF(b: BodyShape): SDF {
  return (x, y, z) => {
    let d = ell(x, y, z, [0, 0.09, -0.01], b.pelvis);
    d = smin(d, ell(x, y, z, [0, 0.22, -0.004], b.waist), 0.06);
    d = smin(d, ell(x, y, z, [0, 0.355, 0.0], b.chest), 0.06);
    d = smin(d, ell(x, y, z, [0, 0.41, -0.035], [b.chest[0] * 1.02, 0.09, 0.08]), 0.05);
    if (b.bust > 0) d = smin(d, ell(Math.abs(x), y, z, [0.05, 0.35, 0.046], [0.05, 0.044, 0.042]), 0.04);
    else d = smin(d, ell(Math.abs(x), y, z, [0.06, 0.37, 0.05], [0.07, 0.05, 0.05]), 0.05);
    // shoulders and the slope up to the neck
    d = smin(d, rcone(x, y, z, [-b.shoulder, b.shoulderY - 0.042, -0.014], [b.shoulder, b.shoulderY - 0.042, -0.014], 0.046, 0.046), 0.06);
    d = smin(d, rcone(x, y, z, [0, b.shoulderY - 0.05, -0.015], [0, b.shoulderY + 0.012, -0.01], 0.07, b.neckR + 0.006), 0.05);
    return d;
  };
}

/** a garment over the body: dilated by `loft`, a front opening, a neckline */
export function garmentSDF(b: BodyShape, o: { loft: number; open: number; openFlare: number; neck: number; hem?: number; drape?: number }): SDF {
  const body = bodySDF(b);
  return (x, y, z) => {
    let d = body(x, y, z) - o.loft;
    // loose drape: a little more fabric at the front and sides below the chest
    if (o.drape) d = smin(d, ell(x, y, z, [0, 0.2, 0.0], [b.waist[0] + o.loft + o.drape, 0.16, b.waist[2] + o.loft + o.drape * 0.7]) , 0.05);
    // the front opening (only through the front), widening toward the hem
    const w = o.open + o.openFlare * clamp((0.42 - y) / 0.4, 0, 1);
    const cut = Math.max(w - Math.abs(x), 0.0 - z + 0.0);
    if (o.open > 0) d = smax(d, cut, 0.006);
    // neckline
    const nr = Math.sqrt(x * x + (z + 0.01) * (z + 0.01)) - o.neck;
    d = smax(d, -Math.max(nr, (b.shoulderY - 0.02) - y), 0.008);
    // hem at the seat
    d = smax(d, (o.hem ?? 0.0) - y, 0.01);
    return d;
  };
}

export function bakeBody(f: SDF, cell = 0.0034) {
  return smoothNormals(bake(f, [-0.26, -0.03, -0.2], [0.26, 0.58, 0.2], cell), 6, 0.3);
}

export function legsSDF(): SDF {
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = rcone(ax, y, z, [0.085, 0.07, -0.02], [0.098, 0.075, 0.4], 0.075, 0.056);
    d = smin(d, rcone(ax, y, z, [0.098, 0.075, 0.4], [0.105, -0.38, 0.43], 0.05, 0.04), 0.03);
    return d;
  };
}

export function shoesSDF(): SDF {
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = rbox(ax - 0.106, y + 0.425, z - 0.47, [0.042, 0.03, 0.11], 0.028);
    d = smax(d, -(y + 0.455), 0.004);
    return d;
  };
}

export function bakeLegs(f: SDF, cell = 0.005) {
  return bake(f, [-0.22, -0.5, -0.12], [0.22, 0.17, 0.62], cell);
}

// ---------------------------------------------------------------- hands
export function palmSDF(): SDF {
  return (x, y, z) => {
    // a rounded slab from the wrist to the knuckles, the thumb's mound on +z
    let d = rbox(x - 0.045, y, z, [0.043, 0.0115, 0.036], 0.011);
    d = smin(d, ell(x, y, z, [0.03, -0.004, 0.026], [0.03, 0.016, 0.018]), 0.012);
    d = smin(d, rcone(x, y, z, [-0.02, 0, 0], [0.01, 0, 0], 0.024, 0.027), 0.015);
    return d;
  };
}

export function bakePalm(cell = 0.0016) {
  return bake(palmSDF(), [-0.04, -0.035, -0.055], [0.1, 0.035, 0.06], cell);
}

// ---------------------------------------------------------------- chair
export function chairSDF(): SDF {
  // a moulded shell chair: a dished seat flowing into a curved back
  return (x, y, z) => {
    const ax = Math.abs(x);
    // seat: a shallow dish
    let seat = rbox(x, y - 0.0, z - 0.0, [0.225, 0.012, 0.215], 0.012);
    seat -= 0.004 * smoothstep(0.24, 0.0, Math.hypot(x, z));
    // back: a slab on an arc behind
    const r = 0.36;
    const cz = 0.12;
    const rr = Math.hypot(x, z - cz) - r;
    let back = Math.max(Math.abs(rr) - 0.011, Math.abs(y - 0.25) - 0.21);
    back = Math.max(back, -(cz - z) + 0.0);
    back = Math.max(back, ax - 0.215);
    let d = smin(seat, back, 0.05);
    d = smax(d, -(y + 0.02), 0.01);
    return d;
  };
}

export function bakeChair(cell = 0.0055) {
  return bake(chairSDF(), [-0.26, -0.05, -0.28], [0.26, 0.5, 0.26], cell);
}

export { smin, smax, mix, clamp, smoothstep };
