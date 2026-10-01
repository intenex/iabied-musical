import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';

/**
 * Marching cubes over a signed distance function (negative inside), for
 * building meshes from SDFs once at setup (the light player's lattice skin,
 * the plaster mold, the Einstein bust). Normals come from the SDF gradient,
 * so the mesh is smooth without welding. Output is non-indexed.
 *
 * Owner: builder E (No. 02 bridge). Used by heroes/lightplayer.ts.
 */

export type SDF = (x: number, y: number, z: number) => number;

const CORNER = [
  [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
  [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
];
const EDGE = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

/** polygonize sdf = 0 inside box at cell size h */
export function polygonize(sdf: SDF, box: THREE.Box3, h: number, iso = 0): THREE.BufferGeometry {
  const nx = Math.ceil((box.max.x - box.min.x) / h) + 1;
  const ny = Math.ceil((box.max.y - box.min.y) / h) + 1;
  const nz = Math.ceil((box.max.z - box.min.z) / h) + 1;
  const ox = box.min.x;
  const oy = box.min.y;
  const oz = box.min.z;
  // sample the field once
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) F[i + nx * (j + ny * k)] = sdf(ox + i * h, oy + j * h, oz + k * h) - iso;
  const pos: number[] = [];
  const nor: number[] = [];
  const ev = new Float32Array(36);
  const val = new Float32Array(8);
  const e = h * 0.5;
  const grad = (x: number, y: number, z: number, out: number[]) => {
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const L = Math.hypot(gx, gy, gz) || 1;
    out.push(gx / L, gy / L, gz / L);
  };
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let ci = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = CORNER[c];
          const v = F[i + a + nx * (j + b + ny * (k + d))];
          val[c] = v;
          if (v < 0) ci |= 1 << c;
        }
        const bits = edgeTable[ci];
        if (!bits) continue;
        for (let q = 0; q < 12; q++) {
          if (!(bits & (1 << q))) continue;
          const [c0, c1] = EDGE[q];
          const v0 = val[c0];
          const v1 = val[c1];
          const u = Math.abs(v1 - v0) < 1e-9 ? 0.5 : v0 / (v0 - v1);
          const A = CORNER[c0];
          const B = CORNER[c1];
          ev[q * 3] = ox + (i + A[0] + (B[0] - A[0]) * u) * h;
          ev[q * 3 + 1] = oy + (j + A[1] + (B[1] - A[1]) * u) * h;
          ev[q * 3 + 2] = oz + (k + A[2] + (B[2] - A[2]) * u) * h;
        }
        const o = ci * 16;
        for (let t = 0; triTable[o + t] !== -1; t += 3) {
          // flip the winding so faces point out of the negative (inside) region
          for (const q of [triTable[o + t], triTable[o + t + 2], triTable[o + t + 1]]) {
            const x = ev[q * 3];
            const y = ev[q * 3 + 1];
            const z = ev[q * 3 + 2];
            pos.push(x, y, z);
            grad(x, y, z, nor);
          }
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  return g;
}

// ---------------------------------------------------------------- SDF helpers
export const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** round cone (capsule with radii r0 at a, r1 at b): exact enough for meshing */
export function sdRoundCone(px: number, py: number, pz: number, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
  const bx = b.x - a.x;
  const by = b.y - a.y;
  const bz = b.z - a.z;
  const qx = px - a.x;
  const qy = py - a.y;
  const qz = pz - a.z;
  const L2 = bx * bx + by * by + bz * bz;
  const t = Math.max(0, Math.min(1, (qx * bx + qy * by + qz * bz) / L2));
  const dx = qx - bx * t;
  const dy = qy - by * t;
  const dz = qz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * t);
}

/** ellipsoid (approximate distance, Inigo Quilez's bound) */
export function sdEllipsoid(px: number, py: number, pz: number, c: THREE.Vector3, r: THREE.Vector3) {
  const x = (px - c.x) / r.x;
  const y = (py - c.y) / r.y;
  const z = (pz - c.z) / r.z;
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const x1 = x / r.x;
  const y1 = y / r.y;
  const z1 = z / r.z;
  const k1 = Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1);
  return k1 < 1e-9 ? -Math.min(r.x, r.y, r.z) : (k0 * (k0 - 1)) / k1;
}
