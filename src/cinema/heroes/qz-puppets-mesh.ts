import * as THREE from 'three';
import { Sculpt, type SDF, type V3 } from './pieces-sculpt.ts';

/**
 * THE PUPPETS' MESHER (internal to heroes/qz-puppets.ts, builder B).
 *
 * A sculpt is a list of SDF primitives, each tagged with a surface REGION
 * (skin, gown, glove, hair…) and a BONE, blended with smooth unions and carved
 * with smooth subtractions (pieces-sculpt.ts Sculpt does the fast field
 * evaluation). meshTagged() turns it into a mesh at setup:
 *
 *   - block-sparse surface nets: a coarse lattice of 8³-cell blocks; only blocks
 *     the surface can pass through are sampled at full resolution, so memory
 *     follows the surface, not the bounding box (a 2 m puppet at 0.8 mm cells
 *     would be a 10⁹-cell grid);
 *   - each vertex projected onto the surface (Newton steps), normals from the
 *     gradient (smooth shading without welding);
 *   - baked per vertex: ambient occlusion against a field (crevices darken like
 *     paint gathering in sculpted resin), the distance to each region's
 *     boundary (regA/regB: the shader draws region edges crisp at any zoom),
 *     and skin weights from the per-bone primitive distances.
 *
 * Everything runs once per page (the puppets cache their geometry).
 */

export class Tagged {
  readonly S: Sculpt;
  readonly tags: number[] = [];
  /** per primitive: added to its distance when baking regions (+ shrinks the region it paints) */
  readonly bias: number[] = [];
  /**
   * painted regions: a designed outline (signed distance, negative inside) that decides where `region`
   * shows, instead of its primitives' distances (painted lips: a crisp cupid's bow on a soft form)
   */
  readonly paints: { region: number; over: number; sd: (x: number, y: number, z: number) => number }[] = [];
  /** paint `region` inside the outline sd, carved out of region `over` only (it never covers other regions) */
  paint(region: number, sd: (x: number, y: number, z: number) => number, over = 0) {
    this.paints.push({ region, over, sd });
  }
  /**
   * margin: grow every primitive's bounding box by this much. The field is exact only within a primitive's
   * box (+ its blend); a field you OFFSET (hair grown from the head) needs a margin at least the offset.
   */
  constructor(min: V3, max: V3, readonly margin = 0) {
    this.S = new Sculpt().bounds(min, max);
  }
  private grown(f: SDF): SDF {
    return f;
  }
  /** a primitive of `region` (index) on `bone`, smooth-unioned with blend k */
  add(f: SDF, bone: number, k: number, region: number, bias = 0) {
    this.S.add(this.grown(f), bone, k);
    this.tags.push(region);
    this.bias.push(bias);
    return f;
  }
  /** a carve (smooth subtraction, blend k) */
  sub(f: SDF, k: number) {
    this.S.sub(this.grown(f), k);
    this.tags.push(-1);
    this.bias.push(0);
    return f;
  }
  private sealed = false;
  /**
   * make culling exact before the first evaluation: pieces-sculpt culls a primitive beyond its own blend, but
   * a LATER primitive's wider blend still feels it (smin isn't associative), so grow each primitive's box by
   * the largest blend that comes after it (and at least `margin`)
   */
  seal() {
    if (this.sealed) return;
    this.sealed = true;
    const P = this.S.prims;
    let kLater = 0;
    for (let i = P.length - 1; i >= 0; i--) {
      const g = Math.max(kLater, this.margin);
      const bb = P[i].bb;
      if (g > 0 && bb[0][0] > -1e8) P[i].bb = [bb[0].map((v) => v - g) as V3, bb[1].map((v) => v + g) as V3];
      kLater = Math.max(kLater, P[i].k);
    }
  }
  get eval() {
    this.seal();
    return this.S.eval;
  }
  /** (test) the exact field: every primitive, no culling */
  exact(x: number, y: number, z: number) {
    let d = 1e9;
    for (const p of this.S.prims) {
      const f = p.f(x, y, z);
      if (p.sub) {
        const a = d, b = -f, k = p.k;
        const h = Math.max(k - Math.abs(a - b), 0) / k;
        d = Math.max(a, b) + h * h * k * 0.25;
      } else {
        const k = p.k;
        if (k <= 0) d = Math.min(d, f);
        else {
          const h = Math.max(k - Math.abs(d - f), 0) / k;
          d = Math.min(d, f) - h * h * k * 0.25;
        }
      }
    }
    return d;
  }
}

const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

export interface SparseOpts {
  /** block edge in cells (default 8) */
  block?: number;
  /** a block is sampled when |d(centre)| < factor · half its diagonal (default 1.6) */
  factor?: number;
  /**
   * snap the lattice to multiples of the block size from the world origin: two meshes of the same cell on
   * the same lattice sample identical points, so where their fields agree their vertices agree exactly
   */
  global?: boolean;
  /** keep only triangles whose centroid passes (split one surface into pieces that meet watertight) */
  keepTri?: (x: number, y: number, z: number) => boolean;
  /** never sample a block whose centre passes (buried under another piece) */
  skipBlock?: (x: number, y: number, z: number) => boolean;
}

/** block-sparse surface nets over [min, max] at `cell` (see the header) */
export function meshSparse(f: SDF, min: V3, max: V3, cell: number, o: SparseOpts = {}): THREE.BufferGeometry {
  const B = o.block ?? 8;
  const fac = o.factor ?? 1.6;
  const bs = B * cell;
  const nbx = Math.ceil((max[0] - min[0]) / bs) + 1;
  const nby = Math.ceil((max[1] - min[1]) / bs) + 1;
  const nbz = Math.ceil((max[2] - min[2]) / bs) + 1;
  let ox = min[0] - bs * 0.5;
  let oy = min[1] - bs * 0.5;
  let oz = min[2] - bs * 0.5;
  if (o.global) {
    ox = Math.floor(ox / bs) * bs;
    oy = Math.floor(oy / bs) * bs;
    oz = Math.floor(oz / bs) * bs;
  }
  const NX = nbx * B + 1;
  const NY = nby * B + 1;
  const half = (bs * Math.sqrt(3)) / 2;
  const S1 = B + 1;
  const blocks = new Map<number, Float32Array>();
  const blockList: number[] = [];
  for (let bk = 0; bk < nbz; bk++)
    for (let bj = 0; bj < nby; bj++)
      for (let bi = 0; bi < nbx; bi++) {
        const cx = ox + (bi + 0.5) * bs;
        const cy = oy + (bj + 0.5) * bs;
        const cz = oz + (bk + 0.5) * bs;
        if (o.skipBlock && o.skipBlock(cx, cy, cz)) continue;
        const d = f(cx, cy, cz);
        if (Math.abs(d) > half * fac) continue;
        const v = new Float32Array(S1 * S1 * S1);
        for (let k = 0; k <= B; k++)
          for (let j = 0; j <= B; j++)
            for (let i = 0; i <= B; i++) v[i + S1 * (j + S1 * k)] = f(ox + (bi * B + i) * cell, oy + (bj * B + j) * cell, oz + (bk * B + k) * cell) || 1e-7;
        const id = bi + nbx * (bj + nby * bk);
        blocks.set(id, v);
        blockList.push(id);
      }
  // surface nets: one vertex per sign-changing cell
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
  const cellVert = new Map<number, number>();
  const pos: number[] = [];
  const cv = new Float32Array(8);
  const gid = (gi: number, gj: number, gk: number) => gi + NX * (gj + NY * gk);
  for (const id of blockList) {
    const v = blocks.get(id)!;
    const bi = id % nbx;
    const bj = Math.floor(id / nbx) % nby;
    const bk = Math.floor(id / (nbx * nby));
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          let neg = 0;
          for (let c = 0; c < 8; c++) {
            const val = v[i + corner[c][0] + S1 * (j + corner[c][1] + S1 * (k + corner[c][2]))];
            cv[c] = val;
            if (val < 0) neg++;
          }
          if (neg === 0 || neg === 8) continue;
          let sx = 0;
          let sy = 0;
          let sz = 0;
          let n = 0;
          for (const [a, b] of edges) {
            const va = cv[a];
            const vb = cv[b];
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
            sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
            sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
            n++;
          }
          const gi = bi * B + i;
          const gj = bj * B + j;
          const gk = bk * B + k;
          cellVert.set(gid(gi, gj, gk), pos.length / 3);
          pos.push(ox + (gi + sx / n) * cell, oy + (gj + sy / n) * cell, oz + (gk + sz / n) * cell);
        }
  }
  // quads round each sign-changing lattice edge (each edge owned by the block holding its origin)
  const tri: number[] = [];
  const cvid = (gi: number, gj: number, gk: number) => cellVert.get(gid(gi, gj, gk)) ?? -1;
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tri.push(a, c, b, a, d, c);
    else tri.push(a, b, c, a, c, d);
  };
  for (const id of blockList) {
    const v = blocks.get(id)!;
    // (quads are emitted from every block holding the edge's origin)
    const bi = id % nbx;
    const bj = Math.floor(id / nbx) % nby;
    const bk = Math.floor(id / (nbx * nby));
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          const v0 = v[i + S1 * (j + S1 * k)];
          const in0 = v0 < 0;
          const gi = bi * B + i;
          const gj = bj * B + j;
          const gk = bk * B + k;
          if (in0 !== v[i + 1 + S1 * (j + S1 * k)] < 0) quad(cvid(gi, gj - 1, gk - 1), cvid(gi, gj, gk - 1), cvid(gi, gj, gk), cvid(gi, gj - 1, gk), !in0);
          if (in0 !== v[i + S1 * (j + 1 + S1 * k)] < 0) quad(cvid(gi - 1, gj, gk - 1), cvid(gi - 1, gj, gk), cvid(gi, gj, gk), cvid(gi, gj, gk - 1), !in0);
          if (in0 !== v[i + S1 * (j + S1 * (k + 1))] < 0) quad(cvid(gi - 1, gj - 1, gk), cvid(gi, gj - 1, gk), cvid(gi, gj, gk), cvid(gi - 1, gj, gk), !in0);
        }
  }
  // project onto the surface; normals from the tetrahedral gradient
  const nv = pos.length / 3;
  const P = new Float32Array(pos);
  const N = new Float32Array(nv * 3);
  const e = cell * 0.35;
  for (let p = 0; p < nv * 3; p += 3) {
    let x = P[p];
    let y = P[p + 1];
    let z = P[p + 2];
    let gx = 0;
    let gy = 1;
    let gz = 0;
    for (let it = 0; it < 3; it++) {
      const a = f(x + e, y - e, z - e);
      const b = f(x - e, y - e, z + e);
      const c = f(x - e, y + e, z - e);
      const dd = f(x + e, y + e, z + e);
      gx = a - b - c + dd;
      gy = -a - b + c + dd;
      gz = -a + b - c + dd;
      const gl = len3(gx, gy, gz);
      if (gl < 1e-12) break;
      if (it === 2) break;
      const d = (a + b + c + dd) * 0.25;
      const s = Math.max(-cell, Math.min(cell, d / (gl / (4 * e))));
      x -= (gx / gl) * s;
      y -= (gy / gl) * s;
      z -= (gz / gl) * s;
    }
    P[p] = x;
    P[p + 1] = y;
    P[p + 2] = z;
    const gl = len3(gx, gy, gz) || 1;
    N[p] = gx / gl;
    N[p + 1] = gy / gl;
    N[p + 2] = gz / gl;
  }
  // split: keep only the chosen triangles, and drop the vertices nobody uses
  if (o.keepTri) {
    const kept: number[] = [];
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
      if (o.keepTri((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) kept.push(tri[t], tri[t + 1], tri[t + 2]);
    }
    const remap = new Int32Array(nv).fill(-1);
    let n2 = 0;
    for (const v of kept) if (remap[v] < 0) remap[v] = n2++;
    const P2 = new Float32Array(n2 * 3);
    const N2 = new Float32Array(n2 * 3);
    for (let v = 0; v < nv; v++) {
      const r = remap[v];
      if (r < 0) continue;
      P2.set(P.subarray(v * 3, v * 3 + 3), r * 3);
      N2.set(N.subarray(v * 3, v * 3 + 3), r * 3);
    }
    tri.length = 0;
    for (const v of kept) tri.push(remap[v]);
    return finish(P2, N2, tri);
  }
  return finish(P, N, tri);
}

function finish(P: Float32Array, N: Float32Array, tri: number[]) {
  const nv = P.length / 3;
  // winding: agree with the gradient
  let agree = 0;
  for (let t = 0; t < Math.min(tri.length, 6000); t += 3) {
    const a = tri[t] * 3;
    const b = tri[t + 1] * 3;
    const c = tri[t + 2] * 3;
    const ux = P[b] - P[a];
    const uy = P[b + 1] - P[a + 1];
    const uz = P[b + 2] - P[a + 2];
    const wx = P[c] - P[a];
    const wy = P[c + 1] - P[a + 1];
    const wz = P[c + 2] - P[a + 2];
    agree += (uy * wz - uz * wy) * N[a] + (uz * wx - ux * wz) * N[a + 1] + (ux * wy - uy * wx) * N[a + 2] > 0 ? 1 : -1;
  }
  if (agree < 0) for (let t = 0; t < tri.length; t += 3) [tri[t + 1], tri[t + 2]] = [tri[t + 2], tri[t + 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** ambient occlusion from a field (5 taps along the normal): `reach` is the first tap's distance */
export function bakeAO(g: THREE.BufferGeometry, f: SDF, reach: number, strength: number, floor = 0.2) {
  const P = g.getAttribute('position');
  const N = g.getAttribute('normal');
  const AO = new Float32Array(P.count);
  for (let v = 0; v < P.count; v++) {
    let occ = 0;
    let w = 1;
    for (let s = 1; s <= 5; s++) {
      const h = reach * s * s * 0.5;
      const dd = f(P.getX(v) + N.getX(v) * h, P.getY(v) + N.getY(v) * h, P.getZ(v) + N.getZ(v) * h);
      occ += (h - Math.max(dd, 0)) * w;
      w *= 0.6;
    }
    AO[v] = Math.max(floor, Math.min(1, 1 - (occ / reach) * strength));
  }
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
}

const bdist = (b: [V3, V3], x: number, y: number, z: number) => {
  const dx = Math.max(b[0][0] - x, 0, x - b[1][0]);
  const dy = Math.max(b[0][1] - y, 0, y - b[1][1]);
  const dz = Math.max(b[0][2] - z, 0, z - b[1][2]);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

/** per-vertex distance to each region's boundary (negative inside), two vec4s (8 regions) */
export function bakeRegions(g: THREE.BufferGeometry, T: Tagged, clampD = 0.02) {
  const P = g.getAttribute('position');
  const n = P.count;
  const A = new Float32Array(n * 4);
  const Bv = new Float32Array(n * 4);
  const d = new Float64Array(8);
  const prims = T.S.prims;
  // a painted region's own primitives count as its base region (the paint decides where it shows)
  const remap = Array.from({ length: 8 }, (_, i) => i);
  for (const pt of T.paints) remap[pt.region] = pt.over;
  for (let v = 0; v < n; v++) {
    const x = P.getX(v);
    const y = P.getY(v);
    const z = P.getZ(v);
    d.fill(1e9);
    for (let i = 0; i < prims.length; i++) {
      const t0 = T.tags[i];
      if (t0 < 0) continue;
      const tg = remap[t0];
      const p = prims[i];
      if (bdist(p.bb, x, y, z) >= Math.min(d[tg], 0.05)) continue;
      const fv = p.f(x, y, z) + (T.bias[i] ?? 0);
      if (fv < d[tg]) d[tg] = fv;
    }
    for (let m = 0; m < 8; m++) {
      let o = 1e9;
      for (let q = 0; q < 8; q++) if (q !== m && d[q] < o) o = d[q];
      const phi = Math.max(-clampD, Math.min(clampD, d[m] - o));
      (m < 4 ? A : Bv)[v * 4 + (m & 3)] = d[m] > 1e8 ? clampD : phi;
    }
    // painted regions, as region CSG: paint = over ∩ outline; over = over − outline (others untouched)
    for (const pt of T.paints) {
      const sd = Math.max(-clampD, Math.min(clampD, pt.sd(x, y, z)));
      const ao = pt.over < 4 ? A : Bv;
      const ko = v * 4 + (pt.over & 3);
      const ap = pt.region < 4 ? A : Bv;
      const kp = v * 4 + (pt.region & 3);
      const base = ao[ko];
      ap[kp] = Math.max(base, sd);
      ao[ko] = Math.max(base, -sd);
    }
  }
  g.setAttribute('regA', new THREE.BufferAttribute(A, 4));
  g.setAttribute('regB', new THREE.BufferAttribute(Bv, 4));
}

/** skin weights: softmin over per-bone primitive distances (4 influences) */
export function bakeSkin(g: THREE.BufferGeometry, T: Tagged, nBones: number, soft: number) {
  const P = g.getAttribute('position');
  const n = P.count;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const per = new Float32Array(nBones);
  for (let v = 0; v < n; v++) {
    per.fill(1e9);
    const x = P.getX(v);
    const y = P.getY(v);
    const z = P.getZ(v);
    for (const p of T.S.prims) {
      if (p.sub || p.bone < 0) continue;
      if (bdist(p.bb, x, y, z) >= Math.min(per[p.bone], 0.12)) continue;
      const dv = p.f(x, y, z);
      if (dv < per[p.bone]) per[p.bone] = dv;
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

/** constant attributes for a mesh that has no baked data (a rigid part in one region) */
export function solidAttrs(g: THREE.BufferGeometry, region: number, ao = 1) {
  const n = g.getAttribute('position').count;
  const A = new Float32Array(n * 4).fill(0.02);
  const Bv = new Float32Array(n * 4).fill(0.02);
  (region < 4 ? A : Bv).fill(0, 0, 0);
  for (let v = 0; v < n; v++) (region < 4 ? A : Bv)[v * 4 + (region & 3)] = -0.02;
  g.setAttribute('regA', new THREE.BufferAttribute(A, 4));
  g.setAttribute('regB', new THREE.BufferAttribute(Bv, 4));
  if (!g.getAttribute('ao')) g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(n).fill(ao), 1));
}
