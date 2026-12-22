import * as THREE from 'three';

/**
 * SCULPT: a small signed-distance modelling kit for carved figures (No. 10's tiger and peacock).
 *
 * A figurine is written as a list of SDF primitives (spheres, ellipsoids,
 * round cones, boxes, tori), each tagged with the bone it belongs to, blended
 * with smooth unions (and carved with smooth subtractions). `meshSculpt()`
 * turns it into a real mesh at setup time:
 *   - surface nets on a regular grid (a coarse pass skips empty space),
 *   - every vertex projected onto the surface (Newton steps on the SDF),
 *   - normals from the SDF gradient (smooth, no faceting),
 *   - per-vertex ambient occlusion from the SDF (crevices darken, the way
 *     grime and patina gather in carved ivory and bronze),
 *   - per-vertex skin weights from the per-bone distances (so a SkinnedMesh
 *     bends smoothly at the joints).
 *
 * Everything here runs once per piece kind (the caller caches the result per
 * page), never per frame.
 */

export type V3 = [number, number, number];
/** a distance function; `bb` (optional) bounds the surface (used to skip far primitives) */
export type SDF = ((x: number, y: number, z: number) => number) & { bb?: [V3, V3] };
const bbox = (f: (x: number, y: number, z: number) => number, min: V3, max: V3): SDF => Object.assign(f, { bb: [min, max] as [V3, V3] });
const INF_BB: [V3, V3] = [
  [-1e9, -1e9, -1e9],
  [1e9, 1e9, 1e9],
];
/** distance from a point to a box (0 inside): a lower bound of any SDF the box bounds */
const boxDist = (b: [V3, V3], x: number, y: number, z: number) => {
  const dx = Math.max(b[0][0] - x, 0, x - b[1][0]);
  const dy = Math.max(b[0][1] - y, 0, y - b[1][1]);
  const dz = Math.max(b[0][2] - z, 0, z - b[1][2]);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** polynomial smooth min (iq) */
export function smin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a: number, b: number, k: number) {
  return -smin(-a, -b, k);
}

// ------------------------------------------------------------------ primitives
export const sphere = (c: V3, r: number): SDF =>
  bbox((x, y, z) => len3(x - c[0], y - c[1], z - c[2]) - r, [c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]);

/** ellipsoid (iq's bound; good enough near the surface) */
export const ellipsoid = (c: V3, r: V3): SDF =>
  bbox((x, y, z) => {
  const px = (x - c[0]) / r[0];
  const py = (y - c[1]) / r[1];
  const pz = (z - c[2]) / r[2];
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const k1 = Math.sqrt((px * px) / (r[0] * r[0]) + (py * py) / (r[1] * r[1]) + (pz * pz) / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}, [c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]]);

/** round cone from a (radius r1) to b (radius r2) (iq) */
export const cone = (a: V3, b: V3, r1: number, r2: number): SDF => {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const R = Math.max(r1, r2);
  const bmin: V3 = [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R];
  const bmax: V3 = [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R];
  return bbox((x, y, z) => {
    const pax = x - a[0];
    const pay = y - a[1];
    const paz = z - a[2];
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const xvx = pax * l2 - bax * yy;
    const xvy = pay * l2 - bay * yy;
    const xvz = paz * l2 - baz * yy;
    const x2 = xvx * xvx + xvy * xvy + xvz * xvz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  }, bmin, bmax);
};

/** a capsule chain through points with per-point radii (smoothly joined) */
export const chain = (pts: V3[], radii: number[], k = 0.004): SDF => {
  const segs: SDF[] = [];
  for (let i = 0; i < pts.length - 1; i++) segs.push(cone(pts[i], pts[i + 1], radii[i], radii[i + 1]));
  const bmin: V3 = [1e9, 1e9, 1e9];
  const bmax: V3 = [-1e9, -1e9, -1e9];
  for (const g of segs)
    for (let a = 0; a < 3; a++) {
      bmin[a] = Math.min(bmin[a], g.bb![0][a]);
      bmax[a] = Math.max(bmax[a], g.bb![1][a]);
    }
  return bbox((x, y, z) => {
    let d = 1e9;
    for (const s of segs) d = smin(d, s(x, y, z), k);
    return d;
  }, bmin, bmax);
};

/** rounded box, centre c, half extents h, corner radius r, optional rotation about Y (radians) */
export const box = (c: V3, h: V3, r = 0, rotY = 0): SDF => {
  const cs = Math.cos(rotY);
  const sn = Math.sin(rotY);
  const ex = Math.abs(cs) * h[0] + Math.abs(sn) * h[2];
  const ez = Math.abs(sn) * h[0] + Math.abs(cs) * h[2];
  return bbox((x, y, z) => {
    let px = x - c[0];
    const py = y - c[1];
    let pz = z - c[2];
    if (rotY) {
      const rx = cs * px + sn * pz;
      pz = -sn * px + cs * pz;
      px = rx;
    }
    const qx = Math.abs(px) - h[0] + r;
    const qy = Math.abs(py) - h[1] + r;
    const qz = Math.abs(pz) - h[2] + r;
    return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
  }, [c[0] - ex, c[1] - h[1], c[2] - ez], [c[0] + ex, c[1] + h[1], c[2] + ez]);
};

/** torus in the XZ plane (or tilted by a Y-up normal n) */
export const torus = (c: V3, R: number, r: number): SDF =>
  bbox((x, y, z) => {
    const px = x - c[0];
    const py = y - c[1];
    const pz = z - c[2];
    const q = Math.sqrt(px * px + pz * pz) - R;
    return Math.sqrt(q * q + py * py) - r;
  }, [c[0] - R - r, c[1] - r, c[2] - R - r], [c[0] + R + r, c[1] + r, c[2] + R + r]);

/** a vertical cylinder (capped), rounded edge */
export const cylinder = (c: V3, r: number, h: number, round = 0): SDF =>
  bbox((x, y, z) => {
    const dx = Math.sqrt((x - c[0]) ** 2 + (z - c[2]) ** 2) - r + round;
    const dy = Math.abs(y - c[1]) - h + round;
    return Math.min(Math.max(dx, dy), 0) + len3(Math.max(dx, 0), Math.max(dy, 0), 0) - round;
  }, [c[0] - r, c[1] - h, c[2] - r], [c[0] + r, c[1] + h, c[2] + r]);

/** transform a primitive: evaluate f at the point mapped by the inverse of matrix m */
export const xform = (f: SDF, m: THREE.Matrix4): SDF => {
  const inv = m.clone().invert().elements;
  const g: SDF = (x, y, z) => f(inv[0] * x + inv[4] * y + inv[8] * z + inv[12], inv[1] * x + inv[5] * y + inv[9] * z + inv[13], inv[2] * x + inv[6] * y + inv[10] * z + inv[14]);
  if (f.bb) {
    const b = new THREE.Box3(new THREE.Vector3(...f.bb[0]), new THREE.Vector3(...f.bb[1])).applyMatrix4(m);
    g.bb = [b.min.toArray() as V3, b.max.toArray() as V3];
  }
  return g;
};

/** displace a primitive's surface by g (|g| <= amp; keep it small vs. the cell size x 3) */
export const displace = (f: SDF, g: (x: number, y: number, z: number) => number, amp = 0.01): SDF => {
  const h: SDF = (x, y, z) => f(x, y, z) + g(x, y, z);
  if (f.bb) h.bb = [f.bb[0].map((v) => v - amp) as V3, f.bb[1].map((v) => v + amp) as V3];
  return h;
};

// ------------------------------------------------------------------ deterministic noise (for carving)
const hash3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export function vnoise3(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux), l(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux), uy),
    l(l(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux), l(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux), uy),
    uz,
  );
}

// ------------------------------------------------------------------ a sculpt
interface Prim {
  f: SDF;
  bone: number;
  k: number;
  sub: boolean;
  bb: [V3, V3];
}

export class Sculpt {
  readonly prims: Prim[] = [];
  /** bounding box (expand as you add) */
  min: V3 = [1e9, 1e9, 1e9];
  max: V3 = [-1e9, -1e9, -1e9];
  /** add a primitive (smooth union with blend radius k) belonging to `bone` */
  add(f: SDF, bone = 0, k = 0.01) {
    this.prims.push({ f, bone, k, sub: false, bb: f.bb ?? INF_BB });
    return this;
  }
  /** carve a primitive away (smooth subtraction) */
  sub(f: SDF, k = 0.004) {
    this.prims.push({ f, bone: -1, k, sub: true, bb: f.bb ?? INF_BB });
    return this;
  }
  bounds(min: V3, max: V3) {
    this.min = min;
    this.max = max;
    return this;
  }
  /** a displacement added to the whole field (evaluated once per point, only near the surface) */
  surfNoise: ((x: number, y: number, z: number) => number) | null = null;
  surfAmp = 0;
  noise(f: (x: number, y: number, z: number) => number, amp: number) {
    this.surfNoise = f;
    this.surfAmp = amp;
    return this;
  }
  private bins: Int32Array[] | null = null;
  private binN: V3 = [1, 1, 1];
  private binS = 0.03;
  /** spatial bins: each lists (in order) the primitives whose box (grown by its blend) touches it */
  private buildBins() {
    const s = this.binS;
    const n: V3 = [0, 1, 2].map((a) => Math.max(1, Math.ceil((this.max[a] - this.min[a]) / s) + 2)) as V3;
    this.binN = n;
    const lists: number[][] = Array.from({ length: n[0] * n[1] * n[2] }, () => []);
    this.prims.forEach((p, idx) => {
      const g = p.k + s * 0.05;
      const lo = [0, 1, 2].map((a) => Math.max(0, Math.floor((p.bb[0][a] - g - this.min[a]) / s) + 1));
      const hi = [0, 1, 2].map((a) => Math.min(n[a] - 1, Math.floor((p.bb[1][a] + g - this.min[a]) / s) + 1));
      for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) lists[i + n[0] * (j + n[1] * k)].push(idx);
    });
    this.bins = lists.map((l) => Int32Array.from(l));
  }
  private allIdx: Int32Array | null = null;
  /** the field; primitives whose bounding box can't change the result are skipped (exact near the surface) */
  readonly eval: SDF = (x, y, z) => {
    if (!this.bins) {
      this.buildBins();
      this.allIdx = Int32Array.from(this.prims.map((_, i) => i));
    }
    const s = this.binS;
    const n = this.binN;
    const bi = Math.floor((x - this.min[0]) / s) + 1;
    const bj = Math.floor((y - this.min[1]) / s) + 1;
    const bk = Math.floor((z - this.min[2]) / s) + 1;
    const L = bi >= 0 && bj >= 0 && bk >= 0 && bi < n[0] && bj < n[1] && bk < n[2] ? this.bins![bi + n[0] * (bj + n[1] * bk)] : this.allIdx!;
    let d = 1e9;
    const P = this.prims;
    for (let q = 0; q < L.length; q++) {
      const p = P[L[q]];
      if (p.sub) {
        if (boxDist(p.bb, x, y, z) >= p.k - d) continue;
        d = smax(d, -p.f(x, y, z), p.k);
      } else {
        if (d < 1e8 && boxDist(p.bb, x, y, z) >= d + p.k) continue;
        d = smin(d, p.f(x, y, z), p.k);
      }
    }
    // empty bin: a safe positive distance (to the nearest box)
    if (d > 1e8) {
      for (const p of P) if (!p.sub) d = Math.min(d, boxDist(p.bb, x, y, z) + 1e-4);
    }
    if (this.surfNoise && Math.abs(d) < this.surfAmp * 3) d += this.surfNoise(x, y, z);
    return d;
  };
}

export interface SculptMesh {
  geometry: THREE.BufferGeometry;
  /** bones referenced by the sculpt (indices into the caller's bone list) */
  nBones: number;
}

/**
 * Mesh a sculpt. `cell` is the grid spacing (world units). Adds attributes:
 *   position, normal, ao (1 = open, 0 = deep crevice), and when nBones > 1
 *   skinIndex / skinWeight (4 influences).
 */
export function meshSculpt(S: Sculpt, cell: number, nBones = 1, opts: { aoScale?: number; boneSoft?: number } = {}): SculptMesh {
  const f = S.eval;
  const pad = cell * 3;
  const mn = [S.min[0] - pad, S.min[1] - pad, S.min[2] - pad];
  const nx = Math.ceil((S.max[0] - S.min[0] + 2 * pad) / cell) + 1;
  const ny = Math.ceil((S.max[1] - S.min[1] + 2 * pad) / cell) + 1;
  const nz = Math.ceil((S.max[2] - S.min[2] + 2 * pad) / cell) + 1;
  const N = nx * ny * nz;
  const field = new Float32Array(N);
  const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // coarse pass: blocks far from the surface are filled with their centre distance
  const B = 4;
  const half = (B * cell * Math.sqrt(3)) / 2;
  for (let bk = 0; bk < nz; bk += B)
    for (let bj = 0; bj < ny; bj += B)
      for (let bi = 0; bi < nx; bi += B) {
        const ci = Math.min(bi + B / 2, nx - 1);
        const cj = Math.min(bj + B / 2, ny - 1);
        const ck = Math.min(bk + B / 2, nz - 1);
        const dc = f(mn[0] + ci * cell, mn[1] + cj * cell, mn[2] + ck * cell);
        const far = Math.abs(dc) > half * 1.6;
        const ie = Math.min(bi + B, nx - 1);
        const je = Math.min(bj + B, ny - 1);
        const ke = Math.min(bk + B, nz - 1);
        for (let k = bk; k <= ke; k++)
          for (let j = bj; j <= je; j++)
            for (let i = bi; i <= ie; i++) {
              const n = idx(i, j, k);
              if (far) {
                if (field[n] === 0) field[n] = dc;
              } else field[n] = f(mn[0] + i * cell, mn[1] + j * cell, mn[2] + k * cell) || 1e-7;
            }
      }
  // surface nets: one vertex per cell that straddles the surface
  const cellVert = new Int32Array(N).fill(-1);
  const pos: number[] = [];
  const corner = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ];
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          const v = field[idx(i + corner[c][0], j + corner[c][1], k + corner[c][2])];
          cv[c] = v;
          if (v < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let cnt = 0;
        for (const [a, b] of edges) {
          const va = cv[a];
          const vb = cv[b];
          if (va < 0 === vb < 0) continue;
          const t = va / (va - vb);
          sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
          sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
          sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
          cnt++;
        }
        cellVert[idx(i, j, k)] = pos.length / 3;
        pos.push(mn[0] + (i + sx / cnt) * cell, mn[1] + (j + sy / cnt) * cell, mn[2] + (k + sz / cnt) * cell);
      }
  // quads around every sign-changing grid edge
  const tri: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tri.push(a, c, b, a, d, c);
    else tri.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v0 = field[idx(i, j, k)];
        const in0 = v0 < 0;
        // +x edge: cells (i, j-1..j, k-1..k)
        if (in0 !== field[idx(i + 1, j, k)] < 0)
          quad(cellVert[idx(i, j - 1, k - 1)], cellVert[idx(i, j, k - 1)], cellVert[idx(i, j, k)], cellVert[idx(i, j - 1, k)], !in0);
        // +y edge: cells (i-1..i, j, k-1..k)
        if (in0 !== field[idx(i, j + 1, k)] < 0)
          quad(cellVert[idx(i - 1, j, k - 1)], cellVert[idx(i - 1, j, k)], cellVert[idx(i, j, k)], cellVert[idx(i, j, k - 1)], !in0);
        // +z edge: cells (i-1..i, j-1..j, k)
        if (in0 !== field[idx(i, j, k + 1)] < 0)
          quad(cellVert[idx(i - 1, j - 1, k)], cellVert[idx(i, j - 1, k)], cellVert[idx(i, j, k)], cellVert[idx(i - 1, j, k)], !in0);
      }
  // project onto the surface, normals from the gradient
  const nv = pos.length / 3;
  const P = new Float32Array(pos);
  const Nrm = new Float32Array(nv * 3);
  const e = cell * 0.35;
  // tetrahedral gradient (4 taps), scaled to match central differences (2e)
  const grad = (x: number, y: number, z: number): V3 => {
    const a = f(x + e, y - e, z - e);
    const b = f(x - e, y - e, z + e);
    const c = f(x - e, y + e, z - e);
    const d = f(x + e, y + e, z + e);
    return [(a - b - c + d) * 0.5, (-a - b + c + d) * 0.5, (-a + b - c + d) * 0.5];
  };
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3];
    let y = P[v * 3 + 1];
    let z = P[v * 3 + 2];
    for (let it = 0; it < 2; it++) {
      const d = f(x, y, z);
      const g = grad(x, y, z);
      const gl = len3(g[0], g[1], g[2]) / (2 * e) || 1;
      const s = clamp(d / gl, -cell, cell);
      x -= (g[0] / (2 * e) / gl) * s;
      y -= (g[1] / (2 * e) / gl) * s;
      z -= (g[2] / (2 * e) / gl) * s;
    }
    P[v * 3] = x;
    P[v * 3 + 1] = y;
    P[v * 3 + 2] = z;
    const g = grad(x, y, z);
    const gl = len3(g[0], g[1], g[2]) || 1;
    Nrm[v * 3] = g[0] / gl;
    Nrm[v * 3 + 1] = g[1] / gl;
    Nrm[v * 3 + 2] = g[2] / gl;
  }
  // winding: make the first triangles agree with the gradient (flip all if not)
  let agree = 0;
  for (let t = 0; t < Math.min(tri.length, 3000); t += 3) {
    const a = tri[t] * 3;
    const b = tri[t + 1] * 3;
    const c = tri[t + 2] * 3;
    const ux = P[b] - P[a];
    const uy = P[b + 1] - P[a + 1];
    const uz = P[b + 2] - P[a + 2];
    const wx = P[c] - P[a];
    const wy = P[c + 1] - P[a + 1];
    const wz = P[c + 2] - P[a + 2];
    const cx = uy * wz - uz * wy;
    const cy = uz * wx - ux * wz;
    const cz = ux * wy - uy * wx;
    agree += cx * Nrm[a] + cy * Nrm[a + 1] + cz * Nrm[a + 2] > 0 ? 1 : -1;
  }
  if (agree < 0) for (let t = 0; t < tri.length; t += 3) [tri[t + 1], tri[t + 2]] = [tri[t + 2], tri[t + 1]];
  // ambient occlusion from the SDF (5 taps along the normal)
  const AO = new Float32Array(nv);
  const aoS = opts.aoScale ?? 0.012;
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3];
    const y = P[v * 3 + 1];
    const z = P[v * 3 + 2];
    let occ = 0;
    let w = 1;
    for (let s = 1; s <= 5; s++) {
      const h = aoS * s * s * 0.5;
      const d = f(x + Nrm[v * 3] * h, y + Nrm[v * 3 + 1] * h, z + Nrm[v * 3 + 2] * h);
      occ += (h - Math.max(d, 0)) * w;
      w *= 0.6;
    }
    AO[v] = clamp(1 - (occ / aoS) * 0.55, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nrm, 3));
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  // skin weights: softmin over per-bone distances
  if (nBones > 1) {
    const si = new Uint16Array(nv * 4);
    const sw = new Float32Array(nv * 4);
    const soft = opts.boneSoft ?? 0.012;
    const per = new Float32Array(nBones);
    for (let v = 0; v < nv; v++) {
      per.fill(1e9);
      const x = P[v * 3];
      const y = P[v * 3 + 1];
      const z = P[v * 3 + 2];
      for (const p of S.prims) {
        if (p.sub || p.bone < 0) continue;
        if (boxDist(p.bb, x, y, z) >= Math.min(per[p.bone], 0.06)) continue;
        const d = p.f(x, y, z);
        if (d < per[p.bone]) per[p.bone] = d;
      }
      let dmin = 1e9;
      for (let b = 0; b < nBones; b++) dmin = Math.min(dmin, per[b]);
      const cand: [number, number][] = [];
      for (let b = 0; b < nBones; b++) if (per[b] < 1e8) cand.push([b, Math.exp(-(per[b] - dmin) / soft)]);
      cand.sort((a, b) => b[1] - a[1]);
      let tot = 0;
      for (let q = 0; q < 4 && q < cand.length; q++) tot += cand[q][1];
      for (let q = 0; q < 4; q++) {
        si[v * 4 + q] = q < cand.length ? cand[q][0] : 0;
        sw[v * 4 + q] = q < cand.length ? cand[q][1] / tot : 0;
      }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return { geometry: g, nBones };
}
