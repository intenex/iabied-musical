import * as THREE from 'three';

/**
 * LUMEN FORMS: smooth closed shapes defined in code, whose outline is drawn
 * as light from wherever the camera stands.
 *
 * A Form is a rigid closed mesh riding a bone. Every sub-frame its occluding
 * contour (where the surface turns from facing the eye to facing away; the
 * line an artist draws round a form) is extracted exactly as the zero set of
 * n·(p − eye) interpolated over the triangles (Hertzmann–Zorin smooth
 * contours), chained into polylines, smoothed and handed on as strokes. The
 * same mesh, shrunk a few millimetres, writes depth (and an optional faint
 * fill), so lines behind any form are hidden: hidden-line removal for free.
 *
 * Shapes:
 *   Loft   a generalised cylinder along local +Y: superellipse rings whose
 *          radii, centre and squareness are splined from keys. point(h, a)
 *          gives the surface at height h (0..1) and angle a (0 = +Z front,
 *          +pi/2 = +X): clothing seams, cuffs and buttons live on it.
 *   Star   a star-shaped surface r(dir) round the origin (heads, hair, buns):
 *          front(u, v) shoots a ray along +Z to place face features on it.
 */

export interface RingKey {
  /** 0..1 along the loft */
  h: number;
  rx: number;
  rz: number;
  /** centre offset */
  cx?: number;
  cz?: number;
  /** superellipse exponent (2 = ellipse, 3–4 boxy) */
  p?: number;
}

/** a monotone-ish Catmull-Rom through scalar keys */
function spline(keys: { h: number; v: number }[], h: number) {
  const n = keys.length;
  if (h <= keys[0].h) return keys[0].v;
  if (h >= keys[n - 1].h) return keys[n - 1].v;
  let i = 0;
  while (i < n - 2 && h > keys[i + 1].h) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const u = (h - k1.h) / (k2.h - k1.h);
  const d1 = ((k2.v - k0.v) / Math.max(1e-6, k2.h - k0.h)) * (k2.h - k1.h);
  const d2 = ((k3.v - k1.v) / Math.max(1e-6, k3.h - k1.h)) * (k2.h - k1.h);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * k1.v + (u3 - 2 * u2 + u) * d1 + (-2 * u3 + 3 * u2) * k2.v + (u3 - u2) * d2;
}

const sgnPow = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);

export class Loft {
  private rx: { h: number; v: number }[];
  private rz: { h: number; v: number }[];
  private cx: { h: number; v: number }[];
  private cz: { h: number; v: number }[];
  private p: { h: number; v: number }[];
  /**
   * @param y0 local y of h = 0, y1 of h = 1
   * @param keys rings; the ends close with rounded caps of depth capA / capB (metres)
   */
  constructor(readonly y0: number, readonly y1: number, keys: RingKey[], readonly capA = 0.02, readonly capB = 0.02) {
    this.rx = keys.map((k) => ({ h: k.h, v: k.rx }));
    this.rz = keys.map((k) => ({ h: k.h, v: k.rz }));
    this.cx = keys.map((k) => ({ h: k.h, v: k.cx ?? 0 }));
    this.cz = keys.map((k) => ({ h: k.h, v: k.cz ?? 0 }));
    this.p = keys.map((k) => ({ h: k.h, v: k.p ?? 2 }));
  }
  ring(h: number) {
    return { rx: spline(this.rx, h), rz: spline(this.rz, h), cx: spline(this.cx, h), cz: spline(this.cz, h), p: spline(this.p, h) };
  }
  /** surface point at height h (0..1; beyond the ends the caps round off) and angle a, pushed out by lift */
  point(h: number, a: number, lift = 0, out = new THREE.Vector3()) {
    let hh = h, shrink = 1, yExtra = 0;
    if (h < 0) {
      const c = Math.min(1, -h * (this.y1 - this.y0) / Math.max(1e-6, this.capA));
      shrink = Math.sqrt(Math.max(0, 1 - c * c));
      hh = 0;
      yExtra = -c * this.capA;
    } else if (h > 1) {
      const c = Math.min(1, (h - 1) * (this.y1 - this.y0) / Math.max(1e-6, this.capB));
      shrink = Math.sqrt(Math.max(0, 1 - c * c));
      hh = 1;
      yExtra = c * this.capB;
    }
    const r = this.ring(hh);
    const e = 2 / r.p;
    const s = Math.sin(a), c = Math.cos(a);
    const x = r.cx + r.rx * sgnPow(s, e) * shrink;
    const z = r.cz + r.rz * sgnPow(c, e) * shrink;
    const y = this.y0 + (this.y1 - this.y0) * hh + yExtra;
    out.set(x, y, z);
    if (lift) {
      const n = this.normal(h, a);
      out.addScaledVector(n, lift);
    }
    return out;
  }
  normal(h: number, a: number, out = new THREE.Vector3()) {
    const eps = 0.004;
    const p0 = this.point(h, a);
    const pa = this.point(h, a + eps).sub(this.point(h, a - eps));
    const ph = this.point(Math.min(1.2, h + eps), a).sub(this.point(Math.max(-0.2, h - eps), a));
    out.crossVectors(ph, pa).normalize();
    // outward check
    const r = this.ring(Math.min(1, Math.max(0, h)));
    const dx = p0.x - r.cx, dz = p0.z - r.cz;
    if (out.x * dx + out.z * dz < 0 && Math.abs(out.y) < 0.95) out.negate();
    return out;
  }
  geometry(nh = 24, na = 32) {
    const pos: number[] = [];
    const idx: number[] = [];
    const capRings = 4;
    const hs: number[] = [];
    const L = this.y1 - this.y0;
    for (let i = capRings; i >= 1; i--) hs.push(-(this.capA / L) * Math.sin((i / (capRings + 1)) * Math.PI * 0.5) * 1.0);
    for (let i = 0; i <= nh; i++) hs.push(i / nh);
    for (let i = 1; i <= capRings; i++) hs.push(1 + (this.capB / L) * Math.sin((i / (capRings + 1)) * Math.PI * 0.5));
    const v = new THREE.Vector3();
    // bottom pole
    const r0 = this.ring(0);
    pos.push(r0.cx, this.y0 - this.capA, r0.cz);
    for (const h of hs) {
      for (let j = 0; j < na; j++) {
        this.point(h, (j / na) * Math.PI * 2, 0, v);
        pos.push(v.x, v.y, v.z);
      }
    }
    const r1 = this.ring(1);
    pos.push(r1.cx, this.y1 + this.capB, r1.cz);
    const R = hs.length;
    const top = 1 + R * na;
    const vi = (i: number, j: number) => 1 + i * na + (j % na);
    for (let j = 0; j < na; j++) idx.push(0, vi(0, j + 1), vi(0, j));
    for (let i = 0; i < R - 1; i++)
      for (let j = 0; j < na; j++) {
        idx.push(vi(i, j), vi(i, j + 1), vi(i + 1, j));
        idx.push(vi(i, j + 1), vi(i + 1, j + 1), vi(i + 1, j));
      }
    for (let j = 0; j < na; j++) idx.push(top, vi(R - 1, j), vi(R - 1, j + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
}

export type RadialFn = (x: number, y: number, z: number) => number;

export class Star {
  constructor(readonly r: RadialFn) {}
  point(dx: number, dy: number, dz: number, lift = 0, out = new THREE.Vector3()) {
    const l = Math.hypot(dx, dy, dz) || 1;
    const x = dx / l, y = dy / l, z = dz / l;
    const r = this.r(x, y, z) + lift;
    return out.set(x * r, y * r, z * r);
  }
  /** angles: yaw (0 = +Z, + toward +X), pitch (+ up) */
  ang(yaw: number, pitch: number, lift = 0, out = new THREE.Vector3()) {
    return this.point(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch), lift, out);
  }
  /** the surface hit by the ray (u, v, +inf) → toward the origin: face features placed in a front-on plane */
  front(u: number, v: number, lift = 0, out = new THREE.Vector3()) {
    // find z with |(u,v,z)| = r(dir); bisection on z in [0, 0.3]
    let lo = 0, hi = 0.4;
    for (let i = 0; i < 22; i++) {
      const z = (lo + hi) * 0.5;
      const l = Math.hypot(u, v, z);
      const r = this.r(u / l, v / l, z / l);
      if (l < r) lo = z;
      else hi = z;
    }
    const z = (lo + hi) * 0.5;
    out.set(u, v, z);
    if (lift) out.addScaledVector(this.normalAt(out), lift);
    return out;
  }
  normalAt(p: THREE.Vector3, out = new THREE.Vector3()) {
    // gradient of f(p) = |p| - r(p/|p|)
    const e = 0.0015;
    const f = (x: number, y: number, z: number) => {
      const l = Math.hypot(x, y, z) || 1;
      return l - this.r(x / l, y / l, z / l);
    };
    out.set(
      f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z),
      f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z),
      f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e),
    );
    return out.normalize();
  }
  geometry(lat = 48, lon = 64) {
    const pos: number[] = [];
    const idx: number[] = [];
    const v = new THREE.Vector3();
    pos.push(...this.point(0, 1, 0, 0, v).toArray());
    for (let i = 1; i < lat; i++) {
      const th = (i / lat) * Math.PI;
      for (let j = 0; j < lon; j++) {
        const ph = (j / lon) * Math.PI * 2;
        this.point(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph), 0, v);
        pos.push(v.x, v.y, v.z);
      }
    }
    pos.push(...this.point(0, -1, 0, 0, v).toArray());
    const vi = (i: number, j: number) => 1 + (i - 1) * lon + (j % lon);
    const bot = 1 + (lat - 1) * lon;
    for (let j = 0; j < lon; j++) idx.push(0, vi(1, j), vi(1, j + 1));
    for (let i = 1; i < lat - 1; i++)
      for (let j = 0; j < lon; j++) {
        idx.push(vi(i, j), vi(i + 1, j), vi(i, j + 1));
        idx.push(vi(i, j + 1), vi(i + 1, j), vi(i + 1, j + 1));
      }
    for (let j = 0; j < lon; j++) idx.push(bot, vi(lat - 1, j + 1), vi(lat - 1, j));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
}

/** a gaussian bump on the unit sphere: amp · exp(-angle² / (2σ²)) with an optional anisotropy */
export function bump(x: number, y: number, z: number, cx: number, cy: number, cz: number, amp: number, sx: number, sy = sx) {
  const l = Math.hypot(cx, cy, cz);
  const ux = cx / l, uy = cy / l, uz = cz / l;
  // local tangent frame at the centre: right (horizontal), up
  let rx = uz, ry = 0, rz = -ux;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  const vx = uy * rz - uz * ry, vy = uz * rx - ux * rz, vz = ux * ry - uy * rx;
  const d = x * ux + y * uy + z * uz;
  if (d < 0) return 0;
  const a = (x * rx + y * ry + z * rz) / sx;
  const b = (x * vx + y * vy + z * vz) / sy;
  // tangent-plane coordinates (gnomonic-ish), fine for small sigmas
  return amp * Math.exp(-(a * a + b * b) / (2 * d * d));
}

/* ------------------------------------------------------------------ contours */

export interface Chain {
  /** flat xyz in the form's local space */
  p: number[];
  /** flat normals */
  n: number[];
  closed: boolean;
}

export class ContourMesh {
  readonly pos: Float32Array;
  readonly nrm: Float32Array;
  readonly tri: Uint32Array;
  readonly nv: number;
  /** edges: pairs of vertex ids */
  private ev: Uint32Array;
  /** per triangle: its three edge ids */
  private te: Uint32Array;
  private s: Float32Array;
  private cross: Float32Array;
  private crossN: Float32Array;
  private has: Uint8Array;
  private link: Int32Array;
  private seen: Uint8Array;

  constructor(g: THREE.BufferGeometry) {
    this.pos = (g.getAttribute('position').array as Float32Array).slice();
    this.nrm = (g.getAttribute('normal').array as Float32Array).slice();
    this.tri = new Uint32Array(g.getIndex()!.array);
    this.nv = this.pos.length / 3;
    const map = new Map<number, number>();
    const ev: number[] = [];
    const nt = this.tri.length / 3;
    this.te = new Uint32Array(nt * 3);
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) {
        const a = this.tri[t * 3 + k], b = this.tri[t * 3 + ((k + 1) % 3)];
        const lo = Math.min(a, b), hi = Math.max(a, b);
        const key = lo * 1048576 + hi;
        let id = map.get(key);
        if (id === undefined) {
          id = ev.length / 2;
          ev.push(lo, hi);
          map.set(key, id);
        }
        this.te[t * 3 + k] = id;
      }
    }
    this.ev = new Uint32Array(ev);
    const ne = ev.length / 2;
    this.s = new Float32Array(this.nv);
    this.cross = new Float32Array(ne * 3);
    this.crossN = new Float32Array(ne * 3);
    this.has = new Uint8Array(ne);
    this.link = new Int32Array(ne * 2);
    this.seen = new Uint8Array(ne);
  }

  /**
   * Contour chains seen from `eye` (local space). pos/nrm may be overridden by a
   * deformed copy (same topology).
   */
  /** per-vertex 0/1: contours only where both ends of an edge are 1 (null = everywhere) */
  mask: Uint8Array | null = null;

  extract(eye: THREE.Vector3, minLen = 0.004, pos: Float32Array = this.pos, nrm: Float32Array = this.nrm): Chain[] {
    const { ev, te, s, cross, crossN, has, link, seen } = this;
    const ex = eye.x, ey = eye.y, ez = eye.z;
    for (let i = 0; i < this.nv; i++) {
      const o = i * 3;
      s[i] = nrm[o] * (pos[o] - ex) + nrm[o + 1] * (pos[o + 1] - ey) + nrm[o + 2] * (pos[o + 2] - ez);
    }
    has.fill(0);
    link.fill(-1);
    seen.fill(0);
    const ne = ev.length / 2;
    for (let e = 0; e < ne; e++) {
      const a = ev[e * 2], b = ev[e * 2 + 1];
      const sa = s[a], sb = s[b];
      if ((sa >= 0) === (sb >= 0)) continue;
      if (this.mask && (!this.mask[a] || !this.mask[b])) continue;
      const t = sa / (sa - sb);
      const oa = a * 3, ob = b * 3, oe = e * 3;
      cross[oe] = pos[oa] + (pos[ob] - pos[oa]) * t;
      cross[oe + 1] = pos[oa + 1] + (pos[ob + 1] - pos[oa + 1]) * t;
      cross[oe + 2] = pos[oa + 2] + (pos[ob + 2] - pos[oa + 2]) * t;
      crossN[oe] = nrm[oa] + (nrm[ob] - nrm[oa]) * t;
      crossN[oe + 1] = nrm[oa + 1] + (nrm[ob + 1] - nrm[oa + 1]) * t;
      crossN[oe + 2] = nrm[oa + 2] + (nrm[ob + 2] - nrm[oa + 2]) * t;
      has[e] = 1;
    }
    const nt = te.length / 3;
    for (let t = 0; t < nt; t++) {
      const e0 = te[t * 3], e1 = te[t * 3 + 1], e2 = te[t * 3 + 2];
      let x = -1, y = -1;
      if (has[e0]) x = e0;
      if (has[e1]) { if (x < 0) x = e1; else y = e1; }
      if (has[e2]) { if (x < 0) x = e2; else y = e2; }
      if (x < 0 || y < 0) continue;
      if (link[x * 2] < 0) link[x * 2] = y;
      else link[x * 2 + 1] = y;
      if (link[y * 2] < 0) link[y * 2] = x;
      else link[y * 2 + 1] = x;
    }
    const chains: Chain[] = [];
    const walk = (start: number, from: number, p: number[], n: number[]) => {
      let cur = start, prev = from;
      while (cur >= 0 && !seen[cur]) {
        seen[cur] = 1;
        const o = cur * 3;
        p.push(cross[o], cross[o + 1], cross[o + 2]);
        n.push(crossN[o], crossN[o + 1], crossN[o + 2]);
        const a = link[cur * 2], b = link[cur * 2 + 1];
        const nx = a !== prev ? a : b;
        prev = cur;
        cur = nx;
      }
      return cur;
    };
    for (let e = 0; e < ne; e++) {
      if (!has[e] || seen[e]) continue;
      // find an end if it's open: walk one way first
      const p: number[] = [];
      const n: number[] = [];
      const endCur = walk(e, -1, p, n);
      let closed = endCur === e;
      // if open, walk the other way from e and prepend
      if (!closed) {
        const other = link[e * 2] >= 0 && link[e * 2 + 1] >= 0 ? link[e * 2 + 1] : -1;
        if (other >= 0 && !seen[other]) {
          const p2: number[] = [];
          const n2: number[] = [];
          walk(other, e, p2, n2);
          const m = p2.length / 3;
          const rp: number[] = [], rn: number[] = [];
          for (let i = m - 1; i >= 0; i--) {
            rp.push(p2[i * 3], p2[i * 3 + 1], p2[i * 3 + 2]);
            rn.push(n2[i * 3], n2[i * 3 + 1], n2[i * 3 + 2]);
          }
          p.unshift(...rp);
          n.unshift(...rn);
        }
        closed = false;
      }
      let len = 0;
      for (let i = 3; i < p.length; i += 3) len += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]);
      if (len < minLen) continue;
      chains.push({ p, n, closed });
    }
    return chains;
  }
}

/** resample a chain (world space) to spacing `step` with Catmull-Rom smoothing; returns flat arrays */
export function resample(p: ArrayLike<number>, n: ArrayLike<number> | null, closed: boolean, step: number, smoothPasses = 1) {
  let P = Array.from(p);
  let N = n ? Array.from(n) : null;
  const m0 = P.length / 3;
  // laplacian smoothing first (removes the per-triangle kinks)
  for (let pass = 0; pass < smoothPasses; pass++) {
    const Q = P.slice();
    for (let i = 0; i < m0; i++) {
      if (!closed && (i === 0 || i === m0 - 1)) continue;
      const a = (i - 1 + m0) % m0, b = (i + 1) % m0;
      for (let k = 0; k < 3; k++) Q[i * 3 + k] = P[i * 3 + k] * 0.5 + (P[a * 3 + k] + P[b * 3 + k]) * 0.25;
    }
    P = Q;
  }
  const m = P.length / 3;
  if (m < 2) return { p: P, n: N ?? [], count: m };
  const L: number[] = [0];
  const segs = closed ? m : m - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % m;
    L.push(L[i] + Math.hypot(P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]));
  }
  const total = L[segs];
  const cnt = Math.max(2, Math.ceil(total / step) + 1);
  const outP: number[] = [];
  const outN: number[] = [];
  let seg = 0;
  const get = (i: number, k: number, A: number[]) => {
    if (closed) i = ((i % m) + m) % m;
    else i = Math.max(0, Math.min(m - 1, i));
    return A[i * 3 + k];
  };
  for (let c = 0; c < cnt; c++) {
    const d = (c / (cnt - 1)) * total;
    while (seg < segs - 1 && L[seg + 1] < d) seg++;
    const u = (d - L[seg]) / Math.max(1e-9, L[seg + 1] - L[seg]);
    const u2 = u * u, u3 = u2 * u;
    for (let k = 0; k < 3; k++) {
      const p0 = get(seg - 1, k, P), p1 = get(seg, k, P), p2 = get(seg + 1, k, P), p3 = get(seg + 2, k, P);
      outP.push(0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3));
      if (N) outN.push(get(seg, k, N) * (1 - u) + get(seg + 1, k, N) * u);
    }
  }
  return { p: outP, n: outN, count: cnt };
}

/** a Catmull-Rom curve through control points (Vector3s), sampled at `count` points (flat xyz) */
export function crCurve(ctrl: THREE.Vector3[], count: number, closed = false, out: number[] = []) {
  out.length = 0;
  const m = ctrl.length;
  if (m === 0) return out;
  if (m === 1) {
    out.push(ctrl[0].x, ctrl[0].y, ctrl[0].z, ctrl[0].x, ctrl[0].y, ctrl[0].z);
    return out;
  }
  const segs = closed ? m : m - 1;
  const g = (i: number) => (closed ? ctrl[((i % m) + m) % m] : ctrl[Math.max(0, Math.min(m - 1, i))]);
  // centripetal-ish: uniform parametrisation but extrapolate the ends
  for (let c = 0; c < count; c++) {
    const t = (c / (count - 1)) * segs;
    const i = Math.min(segs - 1, Math.floor(t));
    const u = t - i;
    const p1 = g(i), p2 = g(i + 1);
    const p0 = !closed && i === 0 ? p1.clone().multiplyScalar(2).sub(p2) : g(i - 1);
    const p3 = !closed && i + 1 === m - 1 ? p2.clone().multiplyScalar(2).sub(p1) : g(i + 2);
    const u2 = u * u, u3 = u2 * u;
    const f = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u2 + (-a + 3 * b - 3 * c2 + d) * u3);
    out.push(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z));
  }
  return out;
}

/* ------------------------------------------------------------------ proxies */

const OCC_VERT = /* glsl */ `
uniform float uInset;
void main(){
  vec3 p = position + normal * uInset;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FILL_VERT = /* glsl */ `
uniform float uInset;
varying vec3 vN;
varying vec3 vW;
void main(){
  vec3 p = position + normal * uInset;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FILL_FRAG = /* glsl */ `
uniform vec3 uTint;
uniform vec3 uKeyPos, uKeyCol, uScrPos, uScrDir, uScrCol, uRimDir, uRimCol;
uniform float uAmt;
uniform vec3 uCam;
varying vec3 vN;
varying vec3 vW;
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(uCam - vW);
  float facing = clamp(dot(n, v), 0.0, 1.0);
  vec3 lk = uKeyPos - vW; float dk = length(lk); lk /= dk;
  float key = max(dot(n, lk), 0.0) / (1.0 + dk * dk * 0.6);
  vec3 ls = uScrPos - vW; float ds = length(ls); ls /= ds;
  float scr = max(dot(n, ls), 0.0) * max(dot(uScrDir, -ls), 0.0) / (1.0 + ds * ds * 8.0);
  float rim = pow(1.0 - facing, 3.0) * max(dot(n, uRimDir), 0.0);
  vec3 c = uTint * (0.06 + 2.2 * key) * (0.3 + 0.7 * facing) + uScrCol * scr * 2.0 + uRimCol * rim * 0.5;
  gl_FragColor = vec4(c * uAmt, 0.0);
}`;

/** light rig shared by every fill (set once per sub-frame) */
export const FILL_LIGHTS = {
  uKeyPos: { value: new THREE.Vector3(0, 1.62, 0) },
  uKeyCol: { value: new THREE.Color(1, 0.8, 0.6) },
  uScrPos: { value: new THREE.Vector3() },
  uScrDir: { value: new THREE.Vector3(-1, 0, 0) },
  uScrCol: { value: new THREE.Color(0.24, 0.48, 1.0) },
  uRimDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  uRimCol: { value: new THREE.Color(0.25, 0.3, 0.45) },
  uCam: { value: new THREE.Vector3() },
};

export const ORDER = { occ: 0, mirror: 10, table: 20, fill: 30, glow: 40, lines: 50 } as const;

export function occluderMaterial(inset = -0.003) {
  return new THREE.ShaderMaterial({
    vertexShader: OCC_VERT,
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    uniforms: { uInset: { value: inset } },
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    transparent: true,
  });
}

export function fillMaterial(tint: THREE.ColorRepresentation, amt: number, inset = -0.003) {
  return new THREE.ShaderMaterial({
    vertexShader: FILL_VERT,
    fragmentShader: FILL_FRAG,
    uniforms: { uInset: { value: inset }, uTint: { value: new THREE.Color(tint) }, uAmt: { value: amt }, ...FILL_LIGHTS },
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
  });
}
