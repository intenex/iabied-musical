import * as THREE from 'three';

/**
 * Narrow-band surface nets: polygonise a signed distance function (negative
 * inside) once at setup, fine enough for sculpted detail (0.3–0.8 mm cells on
 * a hand or a spoke) without evaluating the whole grid.
 *
 * A coarse grid (every `coarse` cells) is sampled first; only coarse cells the
 * surface can pass through (|d| < the cell diagonal at a corner) are sampled at
 * full resolution. Each vertex is projected onto the surface along the
 * gradient (tetrahedral differences), and its normal is that gradient, so the
 * mesh shades smooth without welding. Pure: the same SDF always gives the same
 * mesh.
 *
 * Used by heroes/ay-hand.ts (the anatomical hand) and heroes/ay-wheel.ts (the
 * spokes). Owner: ay3-wheel (No. 02 r2).
 */

export type SDF = (x: number, y: number, z: number) => number;

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** polynomial smooth min (k = blend radius) */
export const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/** ellipsoid (iq's bound-correct approximation) about the origin */
export const ellipsoid0 = (px: number, py: number, pz: number, rx: number, ry: number, rz: number) => {
  const ax = px / rx, ay = py / ry, az = pz / rz;
  const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
  const bx = ax / rx, by = ay / ry, bz = az / rz;
  const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
export const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const len2 = (x: number, y: number) => Math.sqrt(x * x + y * y);

/** iq's round cone along +x from the origin to (L,0,0), radius r0 at 0 and r1 at L */
export const roundConeX = (px: number, py: number, pz: number, L: number, r0: number, r1: number) => {
  const qx = Math.sqrt(py * py + pz * pz);
  const b = (r0 - r1) / L;
  const a = Math.sqrt(Math.max(1 - b * b, 0));
  const k = -qx * b + px * a; // dot(q, (-b, a)) with q = (qx, px)
  if (k < 0) return Math.sqrt(qx * qx + px * px) - r0;
  if (k > a * L) return Math.sqrt(qx * qx + (px - L) * (px - L)) - r1;
  return qx * a + px * b - r0;
};

/** a 2D ellipse's signed distance (approximation, good near the curve) */
export const ellipse2 = (x: number, y: number, a: number, b: number) => {
  const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2);
  const k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2);
  return k1 === 0 ? -Math.min(a, b) : (k0 * (k0 - 1)) / k1;
};

export interface BandMeshOpts {
  /** refinement steps in fine cells, coarse to fine (default [8, 2, 1]) */
  levels?: number[];
}

/**
 * Polygonise f over [min, max] at cell size `cell` (world units).
 * Returns an indexed geometry with position and normal.
 */
export function meshSDFBand(f: SDF, min: THREE.Vector3Like, max: THREE.Vector3Like, cell: number, opts: BandMeshOpts = {}): THREE.BufferGeometry {
  const levels = opts.levels ?? [8, 2, 1];
  const C = levels[0];
  const cnx = Math.ceil((max.x - min.x) / (cell * C)), cny = Math.ceil((max.y - min.y) / (cell * C)), cnz = Math.ceil((max.z - min.z) / (cell * C));
  const nx = cnx * C + 1, ny = cny * C + 1, nz = cnz * C + 1;
  const ox = min.x, oy = min.y, oz = min.z;
  const val = new Float32Array(nx * ny * nz);
  const done = new Uint8Array(nx * ny * nz);
  const I = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const at = (i: number, j: number, k: number) => {
    const id = I(i, j, k);
    if (!done[id]) {
      done[id] = 1;
      val[id] = f(ox + i * cell, oy + j * cell, oz + k * cell);
    }
    return val[id];
  };
  // refine coarse → fine, keeping only cells the surface can pass through
  const fine: number[] = [];
  const refine = (lv: number, i0: number, j0: number, k0: number) => {
    const S = levels[lv];
    if (S === 1) {
      fine.push(i0, j0, k0);
      return;
    }
    // test this cell: a corner within its diagonal, then its centre within half of it
    const diag = S * cell * Math.sqrt(3) * 1.08;
    let m = Infinity;
    for (let c = 0; c < 8; c++) {
      const a = Math.abs(at(i0 + (c & 1) * S, j0 + ((c >> 1) & 1) * S, k0 + ((c >> 2) & 1) * S));
      if (a < m) m = a;
    }
    if (m >= diag) return;
    const h = S >> 1;
    if (Math.abs(at(i0 + h, j0 + h, k0 + h)) >= diag * 0.56) return;
    const s = levels[lv + 1];
    for (let kk = 0; kk < S; kk += s) for (let jj = 0; jj < S; jj += s) for (let ii = 0; ii < S; ii += s) refine(lv + 1, i0 + ii, j0 + jj, k0 + kk);
  };
  for (let k = 0; k < cnz; k++) for (let j = 0; j < cny; j++) for (let i = 0; i < cnx; i++) refine(0, i * C, j * C, k * C);
  // surface nets over the surviving fine cells
  const cellId = new Map<number, number>();
  const FC = (i: number, j: number, k: number) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos: number[] = [];
  const corners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const v = new Float32Array(8);
  for (let q = 0; q < fine.length; q += 3) {
    const gi = fine[q], gj = fine[q + 1], gk = fine[q + 2];
    let neg = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = at(gi + corners[c][0], gj + corners[c][1], gk + corners[c][2]);
      if (v[c] < 0) neg++;
    }
    if (neg === 0 || neg === 8) continue;
    let ax = 0, ay = 0, az = 0, n = 0;
    for (const [a, b] of edges) {
      const va = v[a], vb = v[b];
      if (va < 0 === vb < 0) continue;
      const tt = va / (va - vb);
      ax += corners[a][0] + (corners[b][0] - corners[a][0]) * tt;
      ay += corners[a][1] + (corners[b][1] - corners[a][1]) * tt;
      az += corners[a][2] + (corners[b][2] - corners[a][2]) * tt;
      n++;
    }
    cellId.set(FC(gi, gj, gk), pos.length / 3);
    pos.push(ox + (gi + ax / n) * cell, oy + (gj + ay / n) * cell, oz + (gk + az / n) * cell);
  }
  const idx: number[] = [];
  const cid = (i: number, j: number, k: number) => cellId.get(FC(i, j, k)) ?? -1;
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let q = 0; q < fine.length; q += 3) {
    const gi = fine[q], gj = fine[q + 1], gk = fine[q + 2];
    const a = val[I(gi, gj, gk)] < 0;
    if (gj > 0 && gk > 0 && a !== val[I(gi + 1, gj, gk)] < 0) quad(cid(gi, gj - 1, gk - 1), cid(gi, gj, gk - 1), cid(gi, gj, gk), cid(gi, gj - 1, gk), !a);
    if (gi > 0 && gk > 0 && a !== val[I(gi, gj + 1, gk)] < 0) quad(cid(gi - 1, gj, gk - 1), cid(gi - 1, gj, gk), cid(gi, gj, gk), cid(gi, gj, gk - 1), !a);
    if (gi > 0 && gj > 0 && a !== val[I(gi, gj, gk + 1)] < 0) quad(cid(gi - 1, gj - 1, gk), cid(gi, gj - 1, gk), cid(gi, gj, gk), cid(gi - 1, gj, gk), !a);
  }
  // one Newton step onto the surface; value and normal from the tetrahedral samples
  const nrm = new Float32Array(pos.length);
  const e = cell * 0.3;
  const P = new Float32Array(pos);
  for (let p = 0; p < P.length; p += 3) {
    const x = P[p], y = P[p + 1], z = P[p + 2];
    const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), dd = f(x + e, y + e, z + e);
    const gx = a - b - c + dd, gy = -a - b + c + dd, gz = -a + b - c + dd;
    const d = (a + b + c + dd) * 0.25;
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz);
    if (gl > 1e-12) {
      const slope = gl / (4 * e);
      const s = clamp(d / slope, -cell * 0.6, cell * 0.6);
      P[p] = x - (gx / gl) * s;
      P[p + 1] = y - (gy / gl) * s;
      P[p + 2] = z - (gz / gl) * s;
      nrm[p] = gx / gl;
      nrm[p + 1] = gy / gl;
      nrm[p + 2] = gz / gl;
    } else nrm[p + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
