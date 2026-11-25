import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sculpt, meshSculpt, vnoise3, type V3 } from './pieces-sculpt.ts';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE GOD MASKS, 3D (No. 02 "And Yet", r2): the kit, mesher and material for
 * the six god heads and the human mask that hang over the gods' table
 * (heroes/godtable.ts). The sculpts themselves (one SDF per god) live in
 * songs/andyet/sections/table-masks.ts (`MASK3D`).
 *
 * How a head is made (once, at setup):
 *   1. sculpt(): a signed distance field in the mask's local frame (metres;
 *      x right, y up, z out of the face toward the table; the face centre at
 *      the origin), plus a paint() function and a list of thin tubes.
 *   2. buildMaskGeometry(): meshes the SDF with pieces-sculpt.ts meshSculpt
 *      (surface nets, Newton projection, gradient normals, SDF ambient
 *      occlusion), paints every vertex, and merges the tubes (whiskers,
 *      flagella, roots) into the same geometry.
 *   3. maskMaterial3D(): one shader per god (compiled per KIND): the shared
 *      light rig, the SDF AO, engraving that follows each god's own flow
 *      field, god-coloured crevice glow and back rim (so the silhouette reads
 *      at the wide), wet glowing eyes whose lids follow uEyeOpen, and a mouth
 *      interior that glows when the jaw opens (the laugh).
 *
 * Per-vertex paint (all weights 0..1, interpolated smoothly):
 *   aMat   = (inlay, gilt, eye, mouth)
 *   aMat2  = (secondary, flow1, flow2, flowMix)   flow = engraving phase (metres)
 *   aExtra = (jaw, waveU, waveSeed, aux)          jaw = how much of the jaw this
 *            vertex is; waveU > 0 makes it sway (flagella, whiskers); aux is
 *            per god (redwood moss, bacteria membrane, …)
 *   ao     = 1 open … 0 deep crevice (from the SDF)
 *
 * Look-dev: ?maskdev=tiger (or a list, or `all`) floats those masks in front
 * of whatever camera is active, facing it: &maskdist=4 &maskyaw=0.4
 * &maskpitch=0 &masklight=1 &maskfill=0.3 &maskjaw=0..1 &maskopen=0..1.
 * Render a dark moment of the film with it, e.g. --at 24 --q '&maskdev=all', or use the lab
 * (labs/masks-lab.ts). ?maskclay=1 renders plain clay, ?maskclay=2 the convexity map.
 */

// =============================================================== SDF kit (scalar, allocation-free)
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ss = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function smin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const len2 = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const sph = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => len3(x - cx, y - cy, z - cz) - r;
/** ellipsoid (iq's bound; good near the surface) */
export function ell(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  const px = (x - cx) / rx;
  const py = (y - cy) / ry;
  const pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const k1 = Math.sqrt((px * px) / (rx * rx) + (py * py) / (ry * ry) + (pz * pz) / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
/** capsule from a (radius ra) to b (radius rb), linear taper (keep tapers gentle) */
export function cap(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number) {
  const px = x - ax;
  const py = y - ay;
  const pz = z - az;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const h = sat((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return len3(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h);
}
/** segment parameter of the closest point (0 at a, 1 at b) */
export function segT(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  return sat(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
}
/** rounded box */
export function rbox(x: number, y: number, z: number, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, r: number) {
  const qx = Math.abs(x - cx) - hx + r;
  const qy = Math.abs(y - cy) - hy + r;
  const qz = Math.abs(z - cz) - hz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
/** torus whose ring lies in the plane facing +z (the axis is z) */
export const torusZ = (x: number, y: number, z: number, cx: number, cy: number, cz: number, R: number, r: number) => len2(len2(x - cx, y - cy) - R, z - cz) - r;
export const vn3 = vnoise3;
export function fbm3(x: number, y: number, z: number, oct = 3) {
  let a = 0.5;
  let s = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise3(x, y, z);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 17.1;
    z = z * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}
export const hash1 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** a rotated frame: world→local rotation + centre (build once at setup) */
export type Frame = Float64Array;
export function frame(c: V3, rx = 0, ry = 0, rz = 0): Frame {
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).elements;
  return Float64Array.of(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], c[0], c[1], c[2]);
}
const LQ = new Float64Array(3);
/** local coordinates of (x, y, z) in frame F (written to a shared scratch array: use at once) */
export function local(F: Frame, x: number, y: number, z: number) {
  const dx = x - F[9];
  const dy = y - F[10];
  const dz = z - F[11];
  LQ[0] = F[0] * dx + F[1] * dy + F[2] * dz;
  LQ[1] = F[3] * dx + F[4] * dy + F[5] * dz;
  LQ[2] = F[6] * dx + F[7] * dy + F[8] * dz;
  return LQ;
}
/** an ellipsoid in a rotated frame */
export function ellF(x: number, y: number, z: number, F: Frame, rx: number, ry: number, rz: number) {
  const q = local(F, x, y, z);
  return ell(q[0], q[1], q[2], 0, 0, 0, rx, ry, rz);
}

/**
 * A tapered stroke: a polyline of [x, y, z, r] points (a tube whose radius
 * varies along it). d() is signed (negative inside); far points return a
 * cheap lower bound. Used for carved stripes, pleats, fissures, plate seams.
 */
export class Stroke {
  readonly p: Float64Array;
  readonly n: number;
  readonly lo: V3 = [1e9, 1e9, 1e9];
  readonly hi: V3 = [-1e9, -1e9, -1e9];
  constructor(pts: number[][]) {
    this.n = pts.length;
    this.p = new Float64Array(pts.length * 4);
    pts.forEach((q, i) => {
      this.p.set(q, i * 4);
      for (let a = 0; a < 3; a++) {
        this.lo[a] = Math.min(this.lo[a], q[a] - q[3]);
        this.hi[a] = Math.max(this.hi[a], q[a] + q[3]);
      }
    });
  }
  box(x: number, y: number, z: number) {
    return len3(Math.max(this.lo[0] - x, 0, x - this.hi[0]), Math.max(this.lo[1] - y, 0, y - this.hi[1]), Math.max(this.lo[2] - z, 0, z - this.hi[2]));
  }
  d(x: number, y: number, z: number, cut = 0.04) {
    const b = this.box(x, y, z);
    if (b > cut) return b;
    const P = this.p;
    let best = 1e9;
    for (let i = 0; i < this.n - 1; i++) {
      const o = i * 4;
      const ax = P[o];
      const ay = P[o + 1];
      const az = P[o + 2];
      const dx = P[o + 4] - ax;
      const dy = P[o + 5] - ay;
      const dz = P[o + 6] - az;
      const px = x - ax;
      const py = y - ay;
      const pz = z - az;
      const h = sat((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1));
      const d = len3(px - dx * h, py - dy * h, pz - dz * h) - (P[o + 3] + (P[o + 7] - P[o + 3]) * h);
      if (d < best) best = d;
    }
    return best;
  }
}

/**
 * A 2D marking: tapered polylines of [u, v, r] drawn in a projection plane (the
 * front x-y, or the side z-y), for patterns designed like a drawing (a tiger's
 * face markings). d(u, v) is signed: negative inside.
 */
export class Marks2 {
  readonly segs: Float64Array[] = [];
  readonly lo: number[] = [];
  readonly hi: number[] = [];
  constructor(lines: number[][][]) {
    for (const pts of lines) {
      this.segs.push(Float64Array.from(pts.flat()));
      let a = 1e9;
      let b = 1e9;
      let c = -1e9;
      let e = -1e9;
      for (const [u, v, r] of pts) {
        a = Math.min(a, u - r);
        b = Math.min(b, v - r);
        c = Math.max(c, u + r);
        e = Math.max(e, v + r);
      }
      this.lo.push(a, b);
      this.hi.push(c, e);
    }
  }
  d(u: number, v: number) {
    let best = 1e9;
    for (let k = 0; k < this.segs.length; k++) {
      const bx = Math.max(this.lo[k * 2] - u, 0, u - this.hi[k * 2]);
      const by = Math.max(this.lo[k * 2 + 1] - v, 0, v - this.hi[k * 2 + 1]);
      const bd = Math.sqrt(bx * bx + by * by);
      if (bd > 0.03) {
        best = Math.min(best, bd);
        continue;
      }
      const P = this.segs[k];
      for (let i = 0; i + 5 < P.length; i += 3) {
        const ax = P[i];
        const ay = P[i + 1];
        const dx = P[i + 3] - ax;
        const dy = P[i + 4] - ay;
        const h = sat(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1));
        const dd = len2(u - ax - dx * h, v - ay - dy * h) - (P[i + 2] + (P[i + 5] - P[i + 2]) * h);
        if (dd < best) best = dd;
      }
    }
    return best;
  }
}

/** march from (x, y, z) along unit (dx, dy, dz) to the surface of sdf; null if missed */
export function march(sdf: (x: number, y: number, z: number) => number, x: number, y: number, z: number, dx: number, dy: number, dz: number, maxT = 4): V3 | null {
  let t = 0;
  for (let i = 0; i < 400; i++) {
    const px = x + dx * t;
    const py = y + dy * t;
    const pz = z + dz * t;
    const d = sdf(px, py, pz);
    if (Math.abs(d) < 2e-4) return [px, py, pz];
    t += d > 0 ? Math.max(d * 0.9, 5e-4) : d;
    if (t > maxT || t < -0.5) return null;
  }
  return null;
}

// =============================================================== the sculpt contract
/** paint slots written by MaskSculpt.paint (index into the 12-float out array) */
export const P_INLAY = 0;
export const P_GILT = 1;
export const P_EYE = 2;
export const P_MOUTH = 3;
export const P_SEC = 4;
export const P_FLOW1 = 5;
export const P_FLOW2 = 6;
export const P_FMIX = 7;
export const P_JAW = 8;
export const P_WAVEU = 9;
export const P_SEED = 10;
export const P_AUX = 11;

export interface TubeSpec {
  pts: V3[];
  r0: number;
  r1: number;
  /** 12 paint values (as MaskSculpt.paint writes); flow1 is replaced by arc length when flowAlong */
  paint: number[];
  /** sway seed: the tube waves in the vertex shader (u from root to tip) */
  wave?: number;
  flowAlong?: boolean;
  radial?: number;
  seg?: number;
  /** radius profile exponent (r = r0 + (r1 - r0) * u^taper) */
  taper?: number;
}

export interface MaskSculpt {
  sdf: (x: number, y: number, z: number) => number;
  min: V3;
  max: V3;
  /** grid cell (m) */
  cell: number;
  /** SDF ambient-occlusion probe scale (m) */
  ao?: number;
  /** write the 12 paint values for a surface point with normal n */
  paint(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array): void;
  tubes?: TubeSpec[];
}

/** a blank paint row (12 values) with a few slots set */
export function paintRow(set: Partial<Record<number, number>> = {}): number[] {
  const r = new Array<number>(12).fill(0);
  for (const [k, v] of Object.entries(set)) r[Number(k)] = v as number;
  return r;
}

// =============================================================== mesher
function buildTube(T: TubeSpec): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    T.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
  );
  const seg = T.seg ?? 28;
  const rad = T.radial ?? 7;
  const fr = curve.computeFrenetFrames(seg, false);
  const L = curve.getLength();
  const nv = (seg + 1) * rad + 1;
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const aMat = new Float32Array(nv * 4);
  const aMat2 = new Float32Array(nv * 4);
  const aExtra = new Float32Array(nv * 4);
  const ao = new Float32Array(nv);
  const idx: number[] = [];
  const c = new THREE.Vector3();
  const taper = T.taper ?? 1;
  const put = (v: number, u: number) => {
    const P = T.paint;
    aMat.set([P[0], P[1], P[2], P[3]], v * 4);
    aMat2.set([P[4], T.flowAlong ? u * L : P[5], P[6], P[7]], v * 4);
    aExtra.set([P[8], T.wave !== undefined ? Math.max(1e-3, u) : 0, T.wave ?? 0, P[11]], v * 4);
    ao[v] = 0.55 + 0.45 * Math.min(1, u * 5);
  };
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, c);
    const r = T.r0 + (T.r1 - T.r0) * Math.pow(u, taper);
    const N = fr.normals[i];
    const B = fr.binormals[i];
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * Math.PI * 2;
      const nx = N.x * Math.cos(a) + B.x * Math.sin(a);
      const ny = N.y * Math.cos(a) + B.y * Math.sin(a);
      const nz = N.z * Math.cos(a) + B.z * Math.sin(a);
      const v = i * rad + j;
      pos.set([c.x + nx * r, c.y + ny * r, c.z + nz * r], v * 3);
      nor.set([nx, ny, nz], v * 3);
      put(v, u);
      if (i < seg) {
        const a0 = v;
        const a1 = i * rad + ((j + 1) % rad);
        const b0 = a0 + rad;
        const b1 = a1 + rad;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
  }
  // the tip: a cap vertex
  const tip = nv - 1;
  curve.getPointAt(1, c);
  const tg = curve.getTangentAt(1);
  pos.set([c.x + tg.x * T.r1 * 0.6, c.y + tg.y * T.r1 * 0.6, c.z + tg.z * T.r1 * 0.6], tip * 3);
  nor.set([tg.x, tg.y, tg.z], tip * 3);
  put(tip, 1);
  for (let j = 0; j < rad; j++) idx.push(seg * rad + j, tip, seg * rad + ((j + 1) % rad));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(aMat, 4));
  g.setAttribute('aMat2', new THREE.BufferAttribute(aMat2, 4));
  g.setAttribute('aExtra', new THREE.BufferAttribute(aExtra, 4));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.setAttribute('aSh', new THREE.BufferAttribute(new Float32Array(nv).fill(1), 1));
  g.setAttribute('aCv', new THREE.BufferAttribute(new Float32Array(nv).fill(0.45), 1));
  g.setIndex(idx);
  return g;
}

/**
 * Mesh curvature as a cavity term (1 open/convex … 0 deep crease), from how the
 * normals turn along every edge, smoothed over the neighbours. Robust where the
 * SDF-probe AO is not (smooth unions of bound-distance ellipsoids show their seams).
 */
function meshCavity(g: THREE.BufferGeometry, iters = 3) {
  const P = g.getAttribute('position').array as Float32Array;
  const N = g.getAttribute('normal').array as Float32Array;
  const I = g.index!.array;
  const nv = P.length / 3;
  const acc = new Float32Array(nv);
  const cnt = new Float32Array(nv);
  const edge = (i: number, j: number) => {
    const dx = P[j * 3] - P[i * 3];
    const dy = P[j * 3 + 1] - P[i * 3 + 1];
    const dz = P[j * 3 + 2] - P[i * 3 + 2];
    const l2 = dx * dx + dy * dy + dz * dz;
    if (l2 < 1e-12) return;
    const k = ((N[j * 3] - N[i * 3]) * dx + (N[j * 3 + 1] - N[i * 3 + 1]) * dy + (N[j * 3 + 2] - N[i * 3 + 2]) * dz) / l2;
    acc[i] += k;
    acc[j] += k;
    cnt[i]++;
    cnt[j]++;
  };
  for (let t = 0; t < I.length; t += 3) {
    edge(I[t], I[t + 1]);
    edge(I[t + 1], I[t + 2]);
    edge(I[t + 2], I[t]);
  }
  let k = new Float32Array(nv);
  for (let v = 0; v < nv; v++) k[v] = cnt[v] ? acc[v] / cnt[v] : 0;
  for (let it = 0; it < iters; it++) {
    const s2 = new Float32Array(nv);
    const c2 = new Float32Array(nv);
    for (let t = 0; t < I.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = I[t + e];
        const b = I[t + ((e + 1) % 3)];
        s2[a] += k[b];
        c2[a]++;
        s2[b] += k[a];
        c2[b]++;
      }
    const k2 = new Float32Array(nv);
    for (let v = 0; v < nv; v++) k2[v] = (k[v] + s2[v]) / (1 + c2[v]);
    k = k2;
  }
  return k;
}

/**
 * The key lamp's soft shadow at every vertex (1 lit … 0 shadowed), marched
 * through the SDF toward the lamp once at setup (the lamp is fixed in the
 * mask's frame, so the brow shades the eyes and the muzzle the chin in every shot).
 */
function keyShadow(S: MaskSculpt, P: Float32Array, N: Float32Array, key: V3) {
  const nv = P.length / 3;
  const out = new Float32Array(nv);
  const l = Math.hypot(key[0], key[1], key[2]);
  const lx = key[0] / l;
  const ly = key[1] / l;
  const lz = key[2] / l;
  const [x0, y0, z0] = S.min;
  const [x1, y1, z1] = S.max;
  const K = 7;
  for (let v = 0; v < nv; v++) {
    const nx = N[v * 3];
    const ny = N[v * 3 + 1];
    const nz = N[v * 3 + 2];
    const ndl = nx * lx + ny * ly + nz * lz;
    if (ndl <= -0.05) continue;
    const ox = P[v * 3] + nx * S.cell * 1.5;
    const oy = P[v * 3 + 1] + ny * S.cell * 1.5;
    const oz = P[v * 3 + 2] + nz * S.cell * 1.5;
    let res = 1;
    let t = S.cell;
    for (let i = 0; i < 48; i++) {
      const x = ox + lx * t;
      const y = oy + ly * t;
      const z = oz + lz * t;
      if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1) break;
      const d = S.sdf(x, y, z);
      if (d < 1e-4) {
        res = 0;
        break;
      }
      res = Math.min(res, (K * d) / t);
      t += Math.min(Math.max(d, S.cell * 0.6), 0.12);
    }
    out[v] = res * res * (3 - 2 * res);
  }
  return out;
}

/** mesh a mask sculpt once: SDF surface + paint + tubes, merged into one geometry */
export function buildMaskGeometry(S: MaskSculpt, label = 'mask', key: V3 = KEY_DIR): THREE.BufferGeometry {
  const t0 = performance.now();
  const field = Object.assign((x: number, y: number, z: number) => S.sdf(x, y, z), { bb: [S.min, S.max] as [V3, V3] });
  const sc = new Sculpt().bounds(S.min, S.max).add(field, 0, 0);
  const g = meshSculpt(sc, S.cell, 1, { aoScale: S.ao ?? 0.01 }).geometry;
  // ambient occlusion: the short SDF probes for tight crevices, mesh curvature for the broad hollows
  {
    const ao = g.getAttribute('ao').array as Float32Array;
    const kap = meshCavity(g);
    const cv = new Float32Array(ao.length);
    for (let v = 0; v < ao.length; v++) {
      ao[v] = ao[v] * (0.3 + 0.7 * ss(-28, -1, kap[v]));
      // convexity for the wear and the gold leaf (+1 a sharp ridge … -1 a deep hollow)
      cv[v] = Math.max(-1, Math.min(1, kap[v] / 14));
    }
    g.setAttribute('aCv', new THREE.BufferAttribute(cv, 1));
    if (MASK_DEV || CLAY_DEV) {
      const sorted = Array.from(kap).sort((a, b) => a - b);
      const pc = (q: number) => sorted[Math.floor(q * (sorted.length - 1))].toFixed(1);
      console.warn(`[masks] ${label} curvature p5 ${pc(0.05)} p25 ${pc(0.25)} p50 ${pc(0.5)} p75 ${pc(0.75)} p95 ${pc(0.95)}`);
    }
  }
  const P = g.getAttribute('position').array as Float32Array;
  const N = g.getAttribute('normal').array as Float32Array;
  const nv = P.length / 3;
  const aMat = new Float32Array(nv * 4);
  const aMat2 = new Float32Array(nv * 4);
  const aExtra = new Float32Array(nv * 4);
  const out = new Float32Array(12);
  for (let v = 0; v < nv; v++) {
    out.fill(0);
    S.paint(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2], out);
    aMat[v * 4] = out[0];
    aMat[v * 4 + 1] = out[1];
    aMat[v * 4 + 2] = out[2];
    aMat[v * 4 + 3] = out[3];
    aMat2[v * 4] = out[4];
    aMat2[v * 4 + 1] = out[5];
    aMat2[v * 4 + 2] = out[6];
    aMat2[v * 4 + 3] = out[7];
    aExtra[v * 4] = out[8];
    aExtra[v * 4 + 1] = out[9];
    aExtra[v * 4 + 2] = out[10];
    aExtra[v * 4 + 3] = out[11];
  }
  g.setAttribute('aMat', new THREE.BufferAttribute(aMat, 4));
  g.setAttribute('aMat2', new THREE.BufferAttribute(aMat2, 4));
  g.setAttribute('aExtra', new THREE.BufferAttribute(aExtra, 4));
  g.setAttribute('aSh', new THREE.BufferAttribute(keyShadow(S, P, N, key), 1));
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  const parts: THREE.BufferGeometry[] = [g];
  for (const T of S.tubes ?? []) parts.push(buildTube(T));
  // one index type for the merge
  for (const p of parts) if (p.index && !(p.index.array instanceof Uint32Array)) p.setIndex(new THREE.Uint32BufferAttribute(Array.from(p.index.array), 1));
  const merged = parts.length > 1 ? mergeGeometries(parts, false)! : g;
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  console.warn(`[masks] ${label}: ${nv} surface verts, ${(S.tubes ?? []).length} tubes, ${(performance.now() - t0).toFixed(0)} ms`);
  return merged;
}

// =============================================================== material
export interface MaskLook {
  /** 0 tiger · 1 redwood · 2 scorpion · 3 whale · 4 bacteria · 5 smallpox · 6 human */
  kind: number;
  /** the god's colour lacquer, the pale ground (white gesso: fur, throat, scars), black inlay (stripes, rims), gold leaf */
  base: number;
  base2: number;
  inlay: number;
  gild: number;
  /** engraving line frequency (lines per metre of flow) and strength */
  freq: number;
  lineK: number;
  /** clearcoat strength and shininess */
  gloss: number;
  shin: number;
  /** heraldic back rim and crevice glow strength */
  rimK: number;
  crevK: number;
  /** procedural micro-relief height (m); keep 0 unless the god's surface needs it (it reads as felt when overdone) */
  bump: number;
  /** the mask's own key lamp: direction toward it in the mask's frame, strength at light 1, colour */
  key?: V3;
  keyK?: number;
  keyCol?: number;
  /** how much of the table's light rig (the god-coloured heraldic wash, candles, board) reaches it */
  rigK?: number;
  /** ink-line strength on the pale regions (default lineK) */
  lineK2?: number;
  /** engraving line colour on the coat (default gild) and on the pale regions (default base2 × 0.1);
   *  a line brighter than its ground swells in the light, a darker one in the shadow */
  ink?: number;
  ink2?: number;
  /** the widest a line gets (fraction of its spacing; default 0.3: the engraving is surface detail) */
  lineW?: number;
  /** the medium (one set of carved, lacquered temple masks): how worn (0..1), gold leaf on the
   *  high points (0..1), gouge marks (0..1), and the colour under the god's lacquer (default black) */
  wear?: number;
  giltHi?: number;
  tool?: number;
  under?: number;
  /** a soft bounce light from below, as a fraction of the key (shows the underside's form) */
  belly?: number;
  /** the human mask carved as one of the set (sweep 10 round 4): closed lids with a drawn lash line (LASH), no blank eye */
  carved?: number;
}
/**
 * the carved human mask's lash line (look.carved): one fine incised arc under each closed lid. `y` = how far under the
 * eye's centre (m), `bow` = how far its ends turn up (1/m: a quiet, content curve), `w` = half width (m), `len` = half
 * length (m), `dark` = what is left of the lacquer in the line (0 = black).
 */
export const LASH = { y: 0.026, bow: 4.5, w: 0.0034, len: 0.056, dark: 0.2 };
export interface MaskEye {
  /** the right eye's centre (the left mirrors it) and radius */
  x: number;
  y: number;
  z: number;
  r: number;
  /** the eye's axis turned outward (radians about y) and the almond's tilt */
  yaw: number;
  tilt: number;
  /** opening half-height / half-width */
  aspect: number;
  /** 0 round pupil · 1 vertical slit · 2 glossy ocellus (no pupil) · 3 blank (classical) */
  pupil: number;
}
/** the default key lamp: up and to the mask's right (our left), in front */
export const KEY_DIR: V3 = [-0.48, 0.66, 0.58];

const VERT = /* glsl */ `
  attribute vec4 aMat; attribute vec4 aMat2; attribute vec4 aExtra; attribute float ao; attribute float aSh; attribute float aCv;
  uniform float uJaw, uJawX, uJawY, uJawZ, uJawYaw, uJawMax, uWave, uTime;
  uniform vec3 uKeyL;
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN;
  varying vec4 vMat; varying vec4 vMat2; varying vec4 vExtra; varying float vAO; varying float vSh; varying float vCv;
  varying vec3 vBack; varying vec3 vFillDir; varying vec3 vViewL; varying vec3 vKey;
  void main(){
    vec3 p = position; vec3 nn = normal;
    // flagella / whiskers / roots sway (the whole ring moves together: the tube stays whole)
    if(aExtra.y > 0.0){
      float u = aExtra.y; float s = aExtra.z;
      float ph = u * 8.0 - uTime * 4.2 + s * 6.2831;
      p += vec3(sin(ph), cos(ph * 0.83 + s), sin(ph * 0.61 + 2.0 * s)) * uWave * u * u;
    }
    // the jaw hinges open (laugh)
    // (about a hinge line through (uJawX, uJawY, uJawZ) along the mask's x axis turned by uJawYaw about y)
    float a = uJaw * uJawMax * aExtra.x;
    if(a > 0.0){
      float c = cos(a), s = sin(a);
      float cw = cos(uJawYaw), sw = sin(uJawYaw);
      vec3 q = p - vec3(uJawX, uJawY, uJawZ);
      q = vec3(cw*q.x - sw*q.z, q.y, sw*q.x + cw*q.z);
      vec3 m = vec3(cw*nn.x - sw*nn.z, nn.y, sw*nn.x + cw*nn.z);
      q = vec3(q.x, c*q.y - s*q.z, s*q.y + c*q.z);
      m = vec3(m.x, c*m.y - s*m.z, s*m.y + c*m.z);
      p = vec3(cw*q.x + sw*q.z, q.y, -sw*q.x + cw*q.z) + vec3(uJawX, uJawY, uJawZ);
      nn = vec3(cw*m.x + sw*m.z, m.y, -sw*m.x + cw*m.z);
    }
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * nn); vL = position; vLN = normal;
    vMat = aMat; vMat2 = aMat2; vExtra = aExtra; vAO = ao; vSh = aSh; vCv = aCv;
    vBack = normalize(mat3(modelMatrix) * vec3(0.0, 0.55, -0.84));
    vFillDir = normalize(mat3(modelMatrix) * vec3(-0.35, 0.45, 0.82));
    vKey = normalize(mat3(modelMatrix) * uKeyL);
    // the view ray in the mask's own frame (for the bacterium's see-through insides)
    vViewL = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = (rigGlsl: string) => /* glsl */ `
  uniform vec3 uCol, uBase, uBase2, uInlay, uGild, uFill, uKeyCol, uInk, uInk2, uUnder;
  uniform float uWear, uGiltHi, uTool, uHeadYaw, uBelly;
  uniform float uLight, uEyeGlow, uEyeOpen, uJaw, uDim, uFreq, uLineK, uLineK2, uLineW, uGloss, uShin, uRimK, uCrevK, uBump, uKeyK, uRigK;
  uniform vec3 uSrcL, uSrcC, uMirP, uMirH, uMirC;
  uniform float uSrcW, uCraze, uAoLift;
  uniform vec4 uEye, uEyeShape, uMouth;
  varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vLN;
  varying vec4 vMat; varying vec4 vMat2; varying vec4 vExtra; varying float vAO; varying float vSh; varying float vCv;
  varying vec3 vBack; varying vec3 vFillDir; varying vec3 vViewL; varying vec3 vKey;
  ${NOISE}
  // nearest-point distance in a jittered 3D grid (the gouge's scallops)
  float cell3(vec3 p){
    vec3 i = floor(p), f = fract(p);
    float d = 9.0;
    for(int z = -1; z <= 1; z++) for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec3 o = vec3(float(x), float(y), float(z));
      vec3 r = o + vec3(hash13(i + o), hash13(i + o + 7.13), hash13(i + o + 3.71)) - f;
      d = min(d, dot(r, r));
    }
    return sqrt(d);
  }
  ${rigGlsl}

  // the glaze's crazing: the borders of a jittered 3D cell grid (F2 - F1: 0 on a border)
  float crazeE(vec3 p){
    vec3 i = floor(p), f = fract(p);
    float d1 = 9.0, d2 = 9.0;
    for(int z = -1; z <= 1; z++) for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
      vec3 o = vec3(float(x), float(y), float(z));
      vec3 r = o + vec3(hash13(i + o + 1.7), hash13(i + o + 8.3), hash13(i + o + 4.9)) - f;
      float d = dot(r, r);
      if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d;
    }
    return sqrt(d2) - sqrt(d1);
  }

  // bump from a height field h (world units) via screen derivatives (three's perturbNormalArb)
  vec3 bumpN(vec3 n, float h){
    vec3 sx = dFdx(vW), sy = dFdy(vW);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec2 dh = vec2(dFdx(h), dFdy(h));
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
    return normalize(abs(det) * n - g);
  }

  float microH(vec3 q){
  #if KIND == 1
    // redwood bark fibres: long vertical strands
    return vnoise(q * vec3(55.0, 5.0, 55.0)) * 0.7 + vnoise(q * vec3(140.0, 14.0, 140.0)) * 0.3;
  #elif KIND == 2
    // chitin: fine pits
    return vnoise(q * 110.0);
  #elif KIND == 4
    // membrane: slow ripples
    return sin(q.x * 38.0 + vnoise(q * 6.0) * 6.0 + uTime * 0.8) * 0.5 + 0.5;
  #elif KIND == 5
    // capsid: granular
    return vnoise(q * 95.0);
  #else
    return vnoise(q * 80.0);
  #endif
  }

  // a dim candlelit hall seen in a glossy surface: the candle band low, the moon shaft above
  vec3 hallEnv(vec3 r){
    vec3 e = vec3(1.0, 0.55, 0.24) * 0.07 * exp(-(r.y + 0.05) * (r.y + 0.05) * 22.0);
    e += vec3(0.28, 0.4, 0.85) * 0.05 * smoothstep(0.55, 1.0, r.y);
    return e;
  }

  #if KIND == 4
  // the bacterium's insides seen through its membrane: march the refracted view ray
  // through the cell (a capsule along x) and gather the glowing nucleoid, ribosomes
  // and storage granules
  vec3 interior(vec3 p, vec3 d){
    vec3 acc = vec3(0.0); float tr = 1.0;
    for(int i = 1; i <= 14; i++){
      vec3 q = p + d * (float(i) * 0.055);
      vec3 c = vec3(clamp(q.x, -0.5, 0.5), 0.02, -0.02);
      if(length((q - c) * vec3(1.0, 1.0, 1.1)) > 0.56) break;
      // nucleoid: a tangled coil of DNA in the middle of the cell
      float nd = abs(vnoise(q * 6.0 + vec3(0.0, uTime * 0.07, 0.0)) - 0.5) + 0.5 * abs(vnoise(q * 13.0 + 3.1) - 0.5);
      float nuc = (1.0 - smoothstep(0.015, 0.06, nd)) * smoothstep(0.36, 0.1, length((q - vec3(0.28, 0.0, -0.3)) * vec3(0.9, 1.3, 1.4)));
      // ribosomes: specks scattered through the cytoplasm
      vec3 g = q * 26.0; vec3 cid = floor(g); vec3 f = fract(g) - 0.5;
      vec3 o = vec3(hash13(cid + 1.7), hash13(cid + 3.1), hash13(cid + 5.3)) - 0.5;
      float rib = step(0.7, hash13(cid)) * (1.0 - smoothstep(0.06, 0.2, length(f - o * 0.5)));
      // storage granules: a few larger beads
      vec3 g2 = q * 5.0; vec3 cid2 = floor(g2); vec3 f2 = fract(g2) - 0.5;
      vec3 o2 = vec3(hash13(cid2 + 9.1), hash13(cid2 + 2.3), hash13(cid2 + 7.7)) - 0.5;
      float gran = step(0.9, hash13(cid2 + 4.4)) * (1.0 - smoothstep(0.1, 0.16, length(f2 - o2 * 0.6)));
      vec3 em = uBase2 * nuc * 2.2 + uGild * rib * 0.9 + vec3(1.0, 0.8, 0.45) * gran * 0.8;
      float a = clamp(nuc * 0.4 + rib * 0.25 + gran * 0.5 + 0.035, 0.0, 1.0);
      acc += tr * em * a; tr *= 1.0 - a;
      if(tr < 0.05) break;
    }
    return acc;
  }
  // the god's eyes: two glowing inclusions inside the cell, a slit pupil in each, seen through the membrane
  vec3 inclusions(vec3 p, vec3 d){
    vec3 acc = vec3(0.0);
    for(int s = 0; s < 2; s++){
      vec3 c = vec3(s == 0 ? uEye.x : -uEye.x, uEye.y, uEye.z);
      float r = uEye.w;
      vec3 oc = p - c; float b = dot(oc, d); float h = b * b - (dot(oc, oc) - r * r);
      if(h > 0.0){
        float t = -b - sqrt(h);
        if(t > 0.0){
          vec3 q = (p + d * t - c) / r;
          float pupil = 1.0 - smoothstep(0.1, 0.2, abs(q.x) / max(0.2, 1.0 - q.y * q.y));
          float rim = smoothstep(0.55, 1.0, length(q.xy));
          acc += uCol * uEyeGlow * (2.6 * (1.0 - 0.85 * pupil) * (1.0 - 0.5 * rim) + 0.6) * exp(-t * 2.0) * max(uEyeOpen, 0.2);
        }
      }
    }
    return acc;
  }
  #endif

  void main(){
    vec3 n0 = normalize(vN); if(!gl_FrontFacing) n0 = -n0;
    vec3 v = normalize(cameraPosition - vW);
    float wInlay = vMat.x, wGilt = vMat.y, wEye = vMat.z, wMouth = vMat.w, wSec = vMat2.x;
  #if KIND == 6
    wSec = 1.0;
    // the AO lifted toward the rolled rim (uAoLift: the outro's close only, 0 elsewhere, so every other shot is untouched):
    // the bake reads the fillet where the rim's bead meets the shell as a deep hollow, and at a close it showed as a soft
    // dark stain on the crown's shadow side. The face's own hollows (eyes, nose, mouth: local z above ~0.26) keep theirs
    float aoF = mix(vAO, 1.0, uAoLift * smoothstep(0.26, 0.1, vL.z));
    #define vAO aoF
  #endif
    // ================================================================ THE MEDIUM
    // One commissioned set of temple masks: camphor wood carved with a gouge, a black
    // lacquer ground, the god's own colour lacquer over it (white gesso for the pale
    // parts), gold leaf on the high points, then centuries of hands and candle soot:
    // the colour rubbed through to the black on every ridge, the sharpest edges down to
    // the wood, the leaf worn to its red bole, soot packed into the hollows. Fine
    // incised line work (dark, or gold-filled on dark lacquer) is surface detail only.
    float cv = vCv;
    float wn = vnoise(vL * 13.0) * 0.6 + vnoise(vL * 43.0 + 3.1) * 0.4;
    float f1 = vMat2.y * uFreq, f2 = vMat2.z * uFreq;
    float fm = vMat2.w;
    // the carved surface under the lacquer: gouge scallops, and the god's own micro relief
    vec3 n = n0;
    {
      float fwv = length(fwidth(vL));
      float fade = 1.0 - smoothstep(0.002, 0.007, fwv);
      float hh = 0.0;
      if(uTool > 0.0){
        float c = cell3(vL * vec3(42.0, 52.0, 42.0));
        hh += c * c * uTool * 0.0018 * fade;
      }
      if(uBump > 0.0) hh += microH(vL) * uBump * fade;
      hh *= (1.0 - wEye);
      if(hh != 0.0) n = bumpN(n0, hh);
    }
    float nv = clamp(dot(n, v), 0.0, 1.0);

    // ---- light: the table's rig, the fill, and the mask's own key lamp (self-shadowed, baked per vertex)
    vec3 dif, spec; rigShade(vW, n, v, uShin, dif, spec);
    dif *= uRigK; spec *= uRigK;
    dif += uFill * (0.3 + 0.7 * max(dot(n, vFillDir), 0.0));
    // the glowing board below warms the undersides (so a head still reads from under the table's rim)
    dif += uBoardGlow * 2.6 * max(0.15 - n.y * 0.85, 0.0) * mix(0.4, 1.0, vAO);
    float ndl = dot(n, vKey);
    float keyAmt = uLight;
  #if KIND == 6
    // the human masks have no god-light of their own: the cold fill that shows them is their key
    keyAmt = max(uLight, (uFill.r + uFill.g + uFill.b) * 1.0);
  #endif
    // the key pools from above: the crown lit, the lower half sinking into the dark (scale, drama)
    float pool = mix(KIND == 6 ? 0.75 : 0.3, 1.0, smoothstep(-0.95, 0.45, vL.y));
    vec3 keyC = uKeyCol * uKeyK * keyAmt * pool;
    float sh = vSh;
    dif += keyC * max(ndl, 0.0) * sh;
    // a soft bounce from below (the lit table), so an underside still shows its form
    dif += uKeyCol * uKeyK * keyAmt * uBelly * max(-n.y * 0.8 + 0.2, 0.0) * mix(0.35, 1.0, vAO);
    vec3 hk = normalize(vKey + v);
    spec += keyC * pow(max(dot(n, hk), 0.0), uShin) * (uShin + 8.0) * 0.01 * sh * step(0.0, ndl);
    // (the porcelain human face keeps its occlusion soft: deep shading round the mouth reads as a beard)
    float occ = mix(KIND == 6 ? 0.75 : 0.22, 1.0, vAO);
    dif *= occ; spec *= mix(0.45, 1.0, vAO);
    float lum = clamp(dot(dif, vec3(0.45, 0.45, 0.3)) * 1.25, 0.0, 1.0);
    float lit = pow(lum, 0.8);

    // ---- the layers
    vec3 lac = mix(uBase, uBase2, wSec);
  #if KIND == 0
    // the tiger's nose leather: a dark rose lacquer
    lac = mix(lac, vec3(0.2, 0.06, 0.05), clamp(vExtra.w, 0.0, 1.0));
  #endif
  #if KIND == 1
    // moss: a matte green lacquer pooled in the hollows and on top of the forms
    float moss = clamp(vExtra.w, 0.0, 1.0) * (0.6 + 0.4 * vnoise(vL * 45.0));
    lac = mix(lac, vec3(0.05, 0.1, 0.025) * (0.75 + 0.5 * vnoise(vL * 160.0)), moss);
  #endif
    lac = mix(lac, uInlay, wInlay);
    // wear: the colour rubbed through to the black ground on the ridges, the sharpest edges to the wood
    float wc = cv + (wn - 0.5) * 0.7;
    float rub = smoothstep(0.85 - 0.4 * uWear, 0.95 - 0.4 * uWear, wc) * step(0.01, uWear) * (1.0 - wEye);
    float bare = smoothstep(1.15 - 0.3 * uWear, 1.25 - 0.3 * uWear, wc) * step(0.01, uWear) * (1.0 - wEye) * (1.0 - wInlay);
    vec3 wood = vec3(0.3, 0.17, 0.08) * (0.7 + 0.6 * vnoise(vL * vec3(5.0, 70.0, 5.0)));
    vec3 al = mix(lac, uUnder, rub * (1.0 - wInlay));
    al = mix(al, wood, bare * 0.85);
    // gold leaf: the gilt parts and the god's high points, worn through to the red bole
    float hiG = smoothstep(0.85 - 0.5 * uGiltHi, 0.93 - 0.5 * uGiltHi, cv + (vnoise(vL * 7.0) - 0.5) * 0.5) * step(0.01, uGiltHi) * (1.0 - wInlay);
    float leaf = clamp(max(wGilt, hiG), 0.0, 1.0) * (1.0 - wEye) * (1.0 - wMouth);
    float leafGone = smoothstep(0.52, 0.82, wn + cv * 0.25) * uWear;
    // soot and old wax packed into the hollows
    float soot = (KIND == 6 ? 0.25 : 1.0) * clamp(smoothstep(0.8, 0.2, vAO) * 0.8 + smoothstep(-0.15, -0.6, cv) * 0.45, 0.0, 0.92) * (1.0 - wEye) * (1.0 - wMouth);
    // the incised line work: dark ink lines, or gold-filled where the line is brighter than the lacquer
    vec3 ink = mix(uInk, uInk2, wSec);
    float bright = step(dot(al, vec3(0.3, 0.55, 0.15)), dot(ink, vec3(0.3, 0.55, 0.15)));
    float tone = mix(1.0 - lit, lit, bright);
    float L = mix(engr(f1, tone, 0.02, uLineW), engr(f2, tone, 0.02, uLineW), fm);
    L *= mix(uLineK, uLineK2, wSec) * (1.0 - wInlay) * (1.0 - wEye) * (1.0 - 0.6 * leaf) * (1.0 - 0.7 * rub);
    al = mix(al, ink, L);
    al = mix(al, vec3(0.011, 0.008, 0.006), soot);
  #if KIND == 6
    // crazing: the porcelain glaze's fine crack network, stained a little darker in the lines (it only reads at a close;
    // it fades out where a cell shrinks toward a pixel, so a wide never shimmers with it). uCraze = 0 elsewhere
    float craze = 0.0;
    if(uCraze > 0.0){
      vec3 cp = vL * 17.0 + vec3(0.0, 3.1, 0.0);
      float ce = crazeE(cp) + 0.35 * (vnoise(cp * 2.3) - 0.5) * 0.12;
      float cw = fwidth(ce);
      craze = (1.0 - smoothstep(0.0, 0.018 + cw, ce)) * (1.0 - smoothstep(0.04, 0.12, cw)) * uCraze;
      al *= 1.0 - 0.2 * craze;
    }
  #endif
    vec3 alb = al;

    // ---- shading: lacquer is a dielectric under a clear coat; the leaf is metal
    vec3 col = alb * dif * 1.25;
    vec3 r = reflect(-v, n);
    vec3 env = keyC * pow(max(dot(r, vKey), 0.0), max(2.0, uShin * 0.3)) * 1.1 * mix(0.35, 1.0, sh)
             + uCol * uLight * pow(max(dot(r, vBack), 0.0), max(2.0, uShin * 0.2)) * 0.06
             + hallEnv(r) * (0.4 + 0.6 * clamp(uLight, 0.0, 1.5));
    env *= mix(0.4, 1.0, vAO);
    vec3 Fr = vec3(0.04) + 0.96 * pow(1.0 - nv, 5.0);
    float coat = uGloss * (1.0 - 0.7 * rub) * (1.0 - 0.7 * soot) * (1.0 - 0.85 * bare);
    col += (spec + env * Fr * 3.0) * coat;
    vec3 gold = mix(uGild, vec3(0.3, 0.07, 0.035), leafGone * 0.75);
    float gm = 1.0 - 0.75 * leafGone;
    vec3 leafCol = gold * dif * (0.25 + 0.75 * (1.0 - gm)) + (spec * 1.5 + env * 4.0 + 0.002) * gold * gm;
    leafCol = mix(leafCol, vec3(0.006), soot * 0.85);
    col = mix(col, leafCol, leaf);
  #if KIND == 2
    // mother-of-pearl inlaid along the keels (raden): iridescent, and it glows in the god's light
    float shell = clamp(vExtra.w, 0.0, 1.0);
    vec3 iri = 0.5 + 0.5 * cos(6.2831 * (nv * 1.4 + vnoise(vL * 38.0) * 0.6 + vec3(0.0, 0.33, 0.67)));
    vec3 nacre = mix(vec3(0.45, 1.0, 0.7), iri, 0.45);
    vec3 shellCol = nacre * (dif * 0.7 + env * 3.0 + spec * 1.2) + uInk * uLight * 0.3;
    col = mix(col, shellCol, shell);
  #endif
  #if KIND == 5
    // the eye holes glow deep down, like embers in a bored socket
    col += uCol * uEyeGlow * clamp(vExtra.w, 0.0, 1.0) * 0.9;
  #endif
  #if KIND == 4
    // translucent lacquer over a glass cell: its insides show through, the shell shows at grazing angles
    vec3 nL = normalize(vLN);
    vec3 dLoc = normalize(refract(normalize(vViewL), nL, 0.8));
    float memb = clamp(vExtra.w, 0.0, 1.0);
    float fr = pow(1.0 - nv, 2.0);
    vec3 ins = interior(vL, dLoc) + inclusions(vL, dLoc);
    vec3 body = ins * (0.02 + 1.0 * uLight) * (1.0 + 0.8 * uJaw) + uBase * dif * 0.5 + ink * L * dif * 0.6;
    col = mix(col, body + uBase2 * fr * (0.02 + 0.5 * uLight) + spec * uGloss + env * Fr * 3.0, memb * (1.0 - wEye) * (1.0 - wMouth) * (1.0 - leaf));
  #endif

    // ---- heraldic light: god-coloured back rim and crevices (the silhouette at the wide)
    float fres = pow(1.0 - nv, 4.0);
    float back = clamp(dot(n, vBack) * 0.6 + 0.4, 0.0, 1.0);
    col += uCol * uLight * fres * back * uRimK * (1.0 - wMouth) * (vExtra.y > 0.0 ? 0.0 : 1.0);
    // (the crevice glow's base is clamped on every mask: the interpolated AO lands a hair over 1 where the bake reads 1.0
    //  (the human nose's steep walls, the gods' undersides), pow() of a negative is undefined (NaN here), and NaN x uCrevK
    //  (0 on every look) is still NaN: black speckle, the human nose's dotted outline, the scorpion's and the whale's
    //  undersides. Never take pow() of 1 - an interpolated value without max(..., 0.0): see the sweep-7 02 record)
    col += uCol * uLight * pow(max(1.0 - vAO, 0.0), 2.2) * uCrevK * (1.0 - wEye);

    // ---- a source they look into (the outro: the AI's cube below and in front of the human masks): it lights the face
    //      from under the chin, a glaze highlight rides the porcelain and a thin cold rim the cheek; uSrcC = 0 elsewhere
    if(uSrcC.r + uSrcC.g + uSrcC.b > 0.0){
      vec3 sl = normalize(uSrcL);
      float sdl = dot(n, sl);
      float sw = max(sdl * (1.0 - uSrcW) + uSrcW, 0.0);
      col += alb * uSrcC * sw * sw * mix(0.4, 1.0, vAO) * (1.0 - 0.6 * wEye);
      // (the glaze's point highlight; where the glaze mirrors the cube itself (uMirC, below) that image is the highlight)
      // (a carved, lacquered mask has a satin polish, no glaze: no point highlight)
    #if CARVED == 0
      if(uMirC.r + uMirC.g + uMirC.b <= 0.0) col += uSrcC * pow(max(dot(n, normalize(sl + v)), 0.0), 160.0) * 1.6 * mix(0.25, 1.0, vAO) * (1.0 - wMouth);
    #endif
      col += uSrcC * pow(1.0 - nv, 3.0) * max(sdl, 0.0) * 0.6 * (1.0 - wMouth);
      // the oculus above silvers the crown's edge, so the head stands off the dark
      col += uSrcC * 0.5 * pow(1.0 - nv, 2.5) * smoothstep(0.1, 0.8, n.y);
    }

    // ---- eyes: wet, glowing irises; lids close with uEyeOpen
    if(wEye > 0.01){
      vec3 hL = vec3(cos(uHeadYaw) * vL.x - sin(uHeadYaw) * vL.z, vL.y, sin(uHeadYaw) * vL.x + cos(uHeadYaw) * vL.z);
      vec3 q = hL - vec3(sign(hL.x) * uEye.x, uEye.y, uEye.z);
      q.x *= sign(hL.x);
      float cy = cos(uEyeShape.x), sy = sin(uEyeShape.x);
      vec3 e = vec3(cy * q.x - sy * q.z, q.y, sy * q.x + cy * q.z);
      vec2 e2 = e.xy / uEye.w;
      float ct = cos(uEyeShape.y), st = sin(uEyeShape.y);
      e2 = vec2(ct * e2.x - st * e2.y, st * e2.x + ct * e2.y);
      float open = max(uEyeOpen, 0.05);
      float lidH = uEyeShape.z * open * (1.0 - min(1.0, e2.x * e2.x * 0.92));
      float inOpen = (1.0 - smoothstep(-0.04, 0.04, abs(e2.y) - lidH)) * step(0.0, e.z + uEye.w * 0.2);
      float rr = length(e2);
      vec3 ec;
    #if KIND == 6
      // classical blank eye: bone, a carved iris ring
      // a carved, gilded iris on a gesso eye (a statue's calm gaze)
      vec3 bone = uBase2 * dif * 1.25;
      float ring = 1.0 - smoothstep(0.03, 0.08, abs(rr - 0.4));
      float pupilD = 1.0 - smoothstep(0.1, 0.16, rr);
      vec3 goldE = uGild * (dif * 0.5 + 0.02) + spec * uGild * 1.5;
      ec = mix(bone, goldE, ring);
      ec = mix(ec, bone * 0.25, pupilD);
      ec += uCol * uEyeGlow * (1.0 - smoothstep(0.1, 0.45, rr)) * 2.0;
    #else
      float th = atan(e2.y, e2.x);
      float fib = 0.55 + 0.45 * vnoise(vec3(th * 11.0, rr * 16.0, 1.7));
      float iris = 1.0 - smoothstep(0.64, 0.7, rr);
      vec3 scl = mix(uBase * 0.06, uCol * 0.03, 0.5) * (0.4 + dif);
      vec3 irisC = uCol * (0.3 + 2.8 * smoothstep(0.66, 0.08, rr)) * fib;
      ec = mix(scl, irisC * max(uEyeGlow, 0.04), iris);
      // the limbal ring
      ec *= 1.0 - 0.75 * smoothstep(0.5, 0.64, rr) * iris;
      // pupil
      float pup;
      if(uEyeShape.w < 0.5) pup = 1.0 - smoothstep(0.2, 0.25, rr);
      else if(uEyeShape.w < 1.5) pup = 1.0 - smoothstep(0.85, 1.0, length(e2 / vec2(0.09 + 0.06 * (1.0 - uEyeOpen), 0.58)));
      else pup = 0.0;
      ec = mix(ec, vec3(0.0), pup * 0.92);
      // the god-light inside: a hot pin (reads at the wide)
      ec += uCol * uEyeGlow * exp(-rr * rr * 7.0) * 2.4 + vec3(1.0, 0.95, 0.85) * uEyeGlow * exp(-rr * rr * 30.0) * 1.6;
      // the wet cornea: the key lamp's catchlight and the hall in it
      vec3 rc = reflect(-v, n0);
      ec += uKeyCol * uKeyK * max(uLight, 0.3) * pow(max(dot(rc, vKey), 0.0), 380.0) * 6.0;
      vec3 d2, s2; rigShade(vW, n0, v, 320.0, d2, s2);
      ec += s2 * 3.5 + hallEnv(rc) * 2.5 + vec3(0.7, 0.75, 0.9) * pow(1.0 - clamp(dot(n0, v), 0.0, 1.0), 4.0) * 0.08;
    #endif
      // lids: skin in the shadow of the socket, catching a little of the light inside at the rim
      vec3 lid = mix(uBase, uBase2, wSec) * dif * 0.9 + uCol * uEyeGlow * 0.6 * (1.0 - smoothstep(0.0, 0.25, abs(e2.y) - lidH));
      ec = mix(lid, ec, inOpen);
      col = mix(col, ec, smoothstep(0.2, 0.8, wEye));
    }

    // ---- the mouth: dark inside; the god's light pours out of it when the jaw opens (laugh)
    if(wMouth > 0.01){
      float deep = clamp((uMouth.y - (sin(uHeadYaw) * vL.x + cos(uHeadYaw) * vL.z)) * 3.0, 0.0, 1.0);  // 0 at the lips, 1 a third of a metre in
      vec3 mc = uBase * dif * 0.12 * (1.0 - deep) + uCol * uLight * uJaw * (0.35 + 1.4 * deep) * uMouth.w;
    #if KIND == 5
      // the virion's crack opens on a smouldering ember: dark near the lips, a deep red glow far in
      float emb = 0.55 + 0.45 * vnoise(vL * 34.0 + vec3(0.0, uTime * 0.9, 0.0));
      mc = uBase * dif * 0.05 * (1.0 - deep) + vec3(1.0, 0.28, 0.05) * uLight * uJaw * pow(deep, 1.5) * emb * 1.7;
    #endif
      col = mix(col, mc, wMouth);
    }

  #if KIND == 6
    // ---- the lips' parting: a fine, even dark line along the mouth (the slot's own geometry is finer than the mesh, so
    //      at a close its beads glinted as a dotted line); it follows the mouth's curve (table-masks.ts humanSculpt mouthY)
    float lx = abs(vL.x) / 0.12;
    float ld = abs(vL.y - (-0.37 + 0.032 * lx * lx));
    float lip = (1.0 - smoothstep(0.0028, 0.0048 + 1.5 * fwidth(vL.y), ld)) * (1.0 - smoothstep(0.86, 0.96, lx)) * smoothstep(0.36, 0.42, vL.z) * (1.0 - wMouth);
    col = mix(col, col * 0.12, lip);
  #if CARVED == 1
    // ---- the closed lids' lash line (LASH): a fine incised arc under each lid, its ends turned up a little
    vec2 lq = vec2(abs(vL.x) - uEye.x, vL.y - (uEye.y - ${LASH.y.toFixed(4)}));
    float lyy = lq.y - ${LASH.bow.toFixed(3)} * lq.x * lq.x;
    float lash = (1.0 - smoothstep(${LASH.w.toFixed(4)}, ${LASH.w.toFixed(4)} + 0.002 + 1.5 * fwidth(vL.y), abs(lyy)))
               * (1.0 - smoothstep(${(LASH.len * 0.8).toFixed(4)}, ${LASH.len.toFixed(4)}, abs(lq.x))) * smoothstep(0.3, 0.36, vL.z);
    col = mix(col, col * ${LASH.dark.toFixed(3)}, lash);
  #endif
    // ---- the glaze mirrors a lit box (the outro's close: the AI's cube, seen in our porcelain face). The reflected view
    //      ray's closest approach to the box (world centre uMirP, half extents uMirH) gives the box's image in the glaze,
    //      its edges softened by the glaze's slight blur (an angle x the distance, so the mesh's facets never show in it):
    //      the cube's bright frame and its hot core low down, at the glaze's Fresnel, a faint halo round it. uMirC = 0 elsewhere
    if(uMirC.r + uMirC.g + uMirC.b > 0.0){
      vec3 rd = reflect(-v, n);
      vec3 oc = uMirP - vW;
      float tc = dot(oc, rd);
      if(tc > 0.0){
        vec3 p = vW + rd * tc - uMirP;
        vec3 dq = abs(p) - uMirH;
        float sd = length(max(dq, 0.0)) + min(max(dq.x, max(dq.y, dq.z)), 0.0);
        float hm = min(uMirH.x, min(uMirH.y, uMirH.z));
        float soft = 0.006 * tc + 0.08 * hm;
        float cov = 1.0 - smoothstep(-soft, soft, sd);
        float frame = cov * smoothstep(-0.45 * hm - soft, -0.1 * hm, sd);
        vec3 q = p / uMirH;
        float core = exp(-dot(q.xz, q.xz) * 2.5) * exp(-(q.y + 0.55) * (q.y + 0.55) * 4.0);
        float m = cov * (0.35 + 1.3 * core) + 1.1 * frame + 0.1 * exp(-max(sd, 0.0) / (0.6 * hm));
        float fr = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
        col += uMirC * m * fr * (1.0 - wMouth) * (1.0 - lip) * mix(0.5, 1.0, vAO);
      }
    }
  #endif

  #if CLAY == 2
    col = cv > 0.0 ? vec3(cv, cv * 0.5, 0.0) : vec3(0.0, 0.0, -cv);
  #endif
  #if CLAY == 1
    // look-dev: plain clay under the key lamp (judge the form alone)
    {
      float kd = max(dot(n0, vKey), 0.0) * vSh;
      float fl = 0.5 + 0.5 * dot(n0, vFillDir);
      col = vec3(0.62, 0.6, 0.57) * (kd * 1.1 + fl * 0.18 + 0.02) * mix(0.25, 1.0, vAO);
      col += vec3(0.5, 0.6, 0.8) * pow(1.0 - clamp(dot(n0, v), 0.0, 1.0), 3.0) * 0.25;
      col = mix(col, vec3(1.0, 0.8, 0.3) * 2.0, wEye * 0.8);
    }
  #endif
    col *= uDim;
    gl_FragColor = vec4(rigFog(col, vW), 1.0);
  }`;

export interface MaskMaterialOpts {
  look: MaskLook;
  eye: MaskEye;
  jaw: { hinge: number; z: number; max?: number; x?: number; yaw?: number };
  mouth: { y: number; z: number; glow?: number };
  col: THREE.Color;
  /** the god table's light rig: uniforms and GLSL chunk (godtable.ts RIG / RIG_GLSL) */
  rig: Record<string, THREE.IUniform>;
  rigGlsl: string;
  wave?: number;
  /** the head turned in its mask (radians about y): the eyes are found in the head's own frame */
  headYaw?: number;
}

/** the god-mask shader (one per god) */
export function maskMaterial3D(o: MaskMaterialOpts) {
  const L = o.look;
  const C = (h: number) => new THREE.Color(h).convertSRGBToLinear();
  const k = L.key ?? KEY_DIR;
  return new THREE.ShaderMaterial({
    defines: { KIND: L.kind, CLAY: CLAY_DEV, CARVED: L.carved ? 1 : 0 },
    uniforms: {
      ...o.rig,
      uCol: { value: o.col.clone() },
      uBase: { value: C(L.base) },
      uBase2: { value: C(L.base2) },
      uInlay: { value: C(L.inlay) },
      uGild: { value: C(L.gild) },
      uInk: { value: C(L.ink ?? L.gild) },
      uInk2: { value: L.ink2 !== undefined ? C(L.ink2) : C(L.base2).multiplyScalar(0.1) },
      uFill: { value: new THREE.Vector3() },
      uSrcL: { value: new THREE.Vector3(0, -1, 0) },
      uSrcC: { value: new THREE.Vector3() },
      uMirP: { value: new THREE.Vector3() },
      uMirH: { value: new THREE.Vector3(0.1, 0.1, 0.1) },
      uMirC: { value: new THREE.Vector3() },
      uSrcW: { value: 0.25 },
      uCraze: { value: 0 },
      uAoLift: { value: 0 },
      uKeyL: { value: new THREE.Vector3(k[0], k[1], k[2]).normalize() },
      uKeyK: { value: L.keyK ?? 0.8 },
      uRigK: { value: L.rigK ?? 0.35 },
      uLineK2: { value: L.lineK2 ?? L.lineK },
      uLineW: { value: L.lineW ?? 0.3 },
      uWear: { value: L.wear ?? 0.55 },
      uGiltHi: { value: L.giltHi ?? 0.25 },
      uTool: { value: L.tool ?? 1 },
      uUnder: { value: C(L.under ?? 0x0c0a08) },
      uHeadYaw: { value: o.headYaw ?? 0 },
      uBelly: { value: L.belly ?? 0 },
      uKeyCol: { value: C(L.keyCol ?? 0xffe2c0) },
      uLight: { value: 0 },
      uEyeGlow: { value: 0 },
      uEyeOpen: { value: 1 },
      uJaw: { value: 0 },
      uJawX: { value: o.jaw.x ?? 0 },
      uJawY: { value: o.jaw.hinge },
      uJawZ: { value: o.jaw.z },
      uJawYaw: { value: o.jaw.yaw ?? 0 },
      uJawMax: { value: o.jaw.max ?? 0.42 },
      uWave: { value: o.wave ?? 0 },
      uDim: { value: 1 },
      uFreq: { value: L.freq },
      uLineK: { value: L.lineK },
      uGloss: { value: L.gloss },
      uShin: { value: L.shin },
      uRimK: { value: L.rimK },
      uCrevK: { value: L.crevK },
      uBump: { value: L.bump },
      uEye: { value: new THREE.Vector4(o.eye.x, o.eye.y, o.eye.z, o.eye.r) },
      uEyeShape: { value: new THREE.Vector4(o.eye.yaw, o.eye.tilt, o.eye.aspect, o.eye.pupil) },
      uMouth: { value: new THREE.Vector4(o.mouth.y, o.mouth.z, 0, o.mouth.glow ?? 1.4) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG(o.rigGlsl),
    side: THREE.FrontSide,
  });
}

// =============================================================== look-dev hook
/** ?maskclay=1: plain clay shading, to judge a sculpt's form alone (works in the lab and with maskdev) */
const CLAY_DEV = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('maskclay') ?? 0) : 0;
export const MASK_DEV = (() => {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams(location.search);
  const m = q.get('maskdev');
  if (!m) return null;
  const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
  const D = {
    ids: (m === 'all' ? null : m.split(',')) as string[] | null,
    /** 0 = at the camera's focus distance */
    dist: num('maskdist', 0),
    yaw: num('maskyaw', 0),
    pitch: num('maskpitch', 0),
    light: num('masklight', 1),
    fill: num('maskfill', 0.25),
    jaw: num('maskjaw', -1),
    open: num('maskopen', -1),
    /** heads per row (the lineup wraps into a grid) */
    cols: num('maskcols', 7),
    /** enlarge every head (and the spacing) */
    scale: num('maskscale', 1),
  };
  // a render script may change these between grabs (window.__maskDev), so one page shows every head
  (globalThis as unknown as { __maskDev: typeof D }).__maskDev = D;
  return D;
})();
const DEV_ORDER = ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox', 'human'];
const dv = new THREE.Vector3();
const dq = new THREE.Quaternion();
const de = new THREE.Euler();
/** dev: where mask `id` floats in front of camera `cam` (false = hide it) */
export function devMatrix(id: string, cam: THREE.Camera, out: THREE.Matrix4, scale = 1, focus = 0) {
  const D = MASK_DEV!;
  const dist = D.dist > 0 ? D.dist : focus;
  const list = D.ids ?? DEV_ORDER;
  const k = list.indexOf(id);
  if (k < 0) return false;
  const cols = Math.max(1, Math.min(D.cols, list.length));
  const rows = Math.ceil(list.length / cols);
  const row = Math.floor(k / cols);
  const inRow = row < rows - 1 ? cols : list.length - row * cols;
  const off = (k - row * cols - (inRow - 1) / 2) * 2.4 * D.scale;
  const offY = ((rows - 1) / 2 - row) * 2.7 * D.scale;
  cam.updateMatrixWorld();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  dv.copy(cam.position).addScaledVector(fwd, dist).addScaledVector(right, off).addScaledVector(up, offY);
  // face the camera, then the dev yaw / pitch
  dq.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(de.set(D.pitch, D.yaw, 0)));
  const s = scale * D.scale;
  out.compose(dv, dq, new THREE.Vector3(s, s, s));
  return true;
}
