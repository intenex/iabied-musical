import * as THREE from 'three';

/**
 * THE WATERSHED: an engraved mountain range where every drop of water ends up
 * in one glowing sea. Built river-first so the picture is literally true:
 *
 *  1. A river network is GROWN from the coast uphill (2D space colonization):
 *     a dendritic tree whose every branch runs downhill to a mouth on the sea.
 *  2. Rivers get elevations that rise upstream (steep headwaters, flat trunks).
 *  3. The hillslopes are the cheapest-climb distance from the rivers
 *     (Dijkstra over a 16-neighbour grid), so every cell drains to a river and
 *     the ridges fall exactly on the divides between drainage basins. Ridged
 *     noise scaled by height-above-valley roughens the ridges, never the floors.
 *  4. Thousands of rivulets are traced by gradient descent on the final
 *     surface until they join a river; the river tree carries them to the sea.
 *
 * The height lives in a float texture read with texelFetch + manual bilinear
 * in GLSL and the identical bilinear in JS (plus an analytic sine detail that
 * exists in both), so rivulets, the raindrop, the camera and HUD callouts all
 * sit exactly on the surface the shader draws.
 *
 * Look: contour-line engraving (bone lines that thicken in the key light and
 * vanish in shadow, cast shadows baked from the sun), Cherenkov rivulets that
 * light their valleys, a sea of light, layered volumetric fog (exponential
 * valley fog + a noisy cloud deck with an analytic erf integral) that every
 * material shares, and a sky that is fogged by the same function.
 */

export const WS_N = 640;
export const WS_S = 180;
const N = WS_N;
const S = WS_S;
const CELL = S / (N - 1);
export const SEA_C = { x: 0, z: -14 };
export function seaR(th: number) {
  return 17 + 2.6 * Math.sin(3 * th + 1.2) + 1.6 * Math.sin(5 * th - 0.7) + 1.1 * Math.sin(9 * th + 2.1);
}

// ------------------------------------------------------------------ detail (identical in JS and GLSL)
// [amp, kx, kz, phase, kx2, kz2, phase2]: sum of amp * sin(kx x + kz z + ph) * sin(kx2 x + kz2 z + ph2)
const DET: number[][] = [
  [0.04, 1.7, 0.4, 0.0, -0.9, 1.3, 1.1],
  [0.02, 3.9, -2.1, 0.7, 1.7, 3.1, 0.0],
  [0.009, 7.3, 5.2, 0.3, -4.4, 6.1, 2.0],
  [0.004, 13.1, -9.7, 1.9, 8.3, 12.2, 0.4],
];
export function detail(x: number, z: number) {
  let s = 0;
  for (const [a, k1, k2, p1, k3, k4, p2] of DET) s += a * Math.sin(k1 * x + k2 * z + p1) * Math.sin(k3 * x + k4 * z + p2);
  return s;
}
const f = (v: number) => v.toFixed(6);
const DET_GLSL = /* glsl */ `
float wsDetail(vec2 p){
  float s = 0.0;
  ${DET.map(([a, k1, k2, p1, k3, k4, p2]) => `s += ${f(a)} * sin(${f(k1)}*p.x + ${f(k2)}*p.y + ${f(p1)}) * sin(${f(k3)}*p.x + ${f(k4)}*p.y + ${f(p2)});`).join('\n  ')}
  return s;
}
vec2 wsDetailGrad(vec2 p){
  vec2 g = vec2(0.0);
  ${DET.map(([a, k1, k2, p1, k3, k4, p2]) => `{ float A = ${f(k1)}*p.x + ${f(k2)}*p.y + ${f(p1)}; float B = ${f(k3)}*p.x + ${f(k4)}*p.y + ${f(p2)};
    g += ${f(a)} * (cos(A)*sin(B)*vec2(${f(k1)}, ${f(k2)}) + sin(A)*cos(B)*vec2(${f(k3)}, ${f(k4)})); }`).join('\n  ')}
  return g;
}`;
const detailMask = (hr: number) => Math.min(1, Math.max(0, hr * 0.8));

// ------------------------------------------------------------------ JS noise (baking only)
const hh = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise2(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hh(i, j);
  const b = hh(i + 1, j);
  const c = hh(i, j + 1);
  const d = hh(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x: number, z: number, oct = 4) {
  let s = 0;
  let a = 0.5;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise2(x, z);
    x = x * 2.03 + 17.1;
    z = z * 2.03 + 9.2;
    a *= 0.5;
  }
  return s;
}
function ridged(x: number, z: number, oct = 4) {
  let s = 0;
  let a = 0.5;
  let w = 1;
  for (let o = 0; o < oct; o++) {
    let n = 1 - Math.abs(vnoise2(x, z) * 2 - 1);
    n *= n * w;
    w = Math.min(1, n * 1.6);
    s += a * n;
    x = x * 2.07 + 5.3;
    z = z * 2.07 + 1.7;
    a *= 0.5;
  }
  return s;
}
export const hash1 = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ------------------------------------------------------------------ a tiny binary heap (key, value)
class Heap {
  k: Float64Array;
  v: Int32Array;
  n = 0;
  constructor(cap: number) {
    this.k = new Float64Array(cap);
    this.v = new Int32Array(cap);
  }
  push(key: number, val: number) {
    if (this.n === this.k.length) {
      const k2 = new Float64Array(this.n * 2);
      k2.set(this.k);
      const v2 = new Int32Array(this.n * 2);
      v2.set(this.v);
      this.k = k2;
      this.v = v2;
    }
    let i = this.n++;
    const K = this.k;
    const V = this.v;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= key) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = key;
    V[i] = val;
  }
  /** pops the smallest; its key is in `top` */
  top = 0;
  pop() {
    const K = this.k;
    const V = this.v;
    const val = V[0];
    this.top = K[0];
    const n = --this.n;
    const lk = K[n];
    const lv = V[n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && K[c + 1] < K[c]) c++;
      if (K[c] >= lk) break;
      K[i] = K[c];
      V[i] = V[c];
      i = c;
    }
    K[i] = lk;
    V[i] = lv;
    return val;
  }
}

// ------------------------------------------------------------------ data
export interface RiverNode {
  x: number;
  z: number;
  parent: number;
  e: number;
  acc: number;
  /** flow distance to the sea */
  fd: number;
  /** which mouth (drainage basin) */
  basin: number;
}

export interface Polyline {
  /** xz pairs */
  p: Float32Array;
  /** flow distance to the sea at each point */
  fd: Float32Array;
  /** width scale */
  w: Float32Array;
  /** brightness */
  b: Float32Array;
  id: number;
}

export interface Watershed {
  H: Float32Array;
  HR: Float32Array;
  nodes: RiverNode[];
  rivers: Polyline[];
  rivulets: Polyline[];
  mouths: { x: number; z: number; acc: number }[];
  heightTex: THREE.DataTexture;
  auxTex: THREE.DataTexture;
  maxH: number;
  sun: THREE.Vector3;
  /** surface height (bilinear grid + detail), identical to the shader */
  height(x: number, z: number): number;
  /** height above the local valley floor */
  rel(x: number, z: number): number;
  /** chain of river nodes from node i down to its mouth */
  chainToSea(i: number): number[];
  /** a smooth polyline (xz, spacing ds) along nodes (upstream to downstream), running `extra` units on into the sea */
  riverPath(chain: number[], ds?: number, extra?: number): { p: THREE.Vector2[]; s: number[]; fd: number[] };
  /** gradient descent on the final surface from (x, z) (xz pairs) */
  trace(x: number, z: number, step?: number, maxLen?: number, momentum?: number): THREE.Vector2[];
  /** nearest river node to a point (within the rasterised network) */
  nearestNode(x: number, z: number): number;
  /** a ridge (drainage divide) point near (x, z) */
  divideNear(x: number, z: number, r?: number): THREE.Vector2;
  /** the best crest on a divide between two major basins inside a box, preferring height and nearness to (px, pz) */
  bestDivide(x0: number, x1: number, z0: number, z1: number, px: number, pz: number): THREE.Vector2;
  basinOf(x: number, z: number): number;
}

const gi = (x: number) => (x / S + 0.5) * (N - 1);
const wx = (i: number) => (i / (N - 1) - 0.5) * S;

function bilinear(G: Float32Array, x: number, z: number) {
  let gx = gi(x);
  let gz = gi(z);
  gx = Math.min(N - 1.001, Math.max(0, gx));
  gz = Math.min(N - 1.001, Math.max(0, gz));
  const i = Math.floor(gx);
  const j = Math.floor(gz);
  const fx = gx - i;
  const fz = gz - j;
  const k = j * N + i;
  const a = G[k];
  const b = G[k + 1];
  const c = G[k + N];
  const d = G[k + N + 1];
  return a + (b - a) * fx + (c + (d - c) * fx - (a + (b - a) * fx)) * fz;
}

/** uniform cubic B-spline (C2-smooth) sample of a grid: identical to wsSpline() in GLSL */
const bw = (t: number, out: number[]) => {
  const t2 = t * t;
  const t3 = t2 * t;
  const u = 1 - t;
  out[0] = (u * u * u) / 6;
  out[1] = (3 * t3 - 6 * t2 + 4) / 6;
  out[2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  out[3] = t3 / 6;
};
const WX = [0, 0, 0, 0];
const WZ = [0, 0, 0, 0];
function spline(G: Float32Array, x: number, z: number) {
  let gx = gi(x);
  let gz = gi(z);
  gx = Math.min(N - 1.001, Math.max(0, gx));
  gz = Math.min(N - 1.001, Math.max(0, gz));
  const i = Math.floor(gx);
  const j = Math.floor(gz);
  bw(gx - i, WX);
  bw(gz - j, WZ);
  let s = 0;
  for (let b = 0; b < 4; b++) {
    const jj = Math.min(N - 1, Math.max(0, j - 1 + b));
    let r = 0;
    for (let a = 0; a < 4; a++) r += WX[a] * G[jj * N + Math.min(N - 1, Math.max(0, i - 1 + a))];
    s += WZ[b] * r;
  }
  return s;
}

let cache: Promise<Watershed> | null = null;
/** build (once, memoised) the watershed; both pre-choruses share it */
export function buildWatershed(): Promise<Watershed> {
  if (!cache) cache = new Promise((res) => setTimeout(() => res(generate()), 0));
  return cache;
}

function generate(): Watershed {
  const T0 = performance.now();
  // ---------------------------------------------------------------- 1. grow the rivers
  const nodes: RiverNode[] = [];
  const NM = 7;
  for (let m = 0; m < NM; m++) {
    const th = ((m + 0.5) / NM) * Math.PI * 2 + (hash1(m * 3.1) - 0.5) * 0.4;
    const r = seaR(th) - 0.6;
    nodes.push({ x: SEA_C.x + r * Math.cos(th), z: SEA_C.z + r * Math.sin(th), parent: -1, e: 0, acc: 1, fd: 0, basin: m });
  }
  const AX: number[] = [];
  const AZ: number[] = [];
  for (let k = 0; AX.length < 1900 && k < 40000; k++) {
    const x = (hash1(k * 1.37 + 0.1) * 2 - 1) * 87;
    const z = (hash1(k * 2.71 + 0.3) * 2 - 1) * 87;
    const r = Math.hypot(x - SEA_C.x, z - SEA_C.z);
    const th = Math.atan2(z - SEA_C.z, x - SEA_C.x);
    if (r < seaR(th) + 2.5) continue;
    AX.push(x);
    AZ.push(z);
  }
  const nA = AX.length;
  const alive = new Uint8Array(nA).fill(1);
  const near = new Int32Array(nA).fill(-1);
  const nearD = new Float32Array(nA).fill(1e9);
  const Ri = 15;
  const Kd = 2.4;
  const step = 1.1;
  const kids: number[][] = nodes.map(() => []);
  let fresh = nodes.map((_, i) => i);
  for (let iter = 0; iter < 1200 && fresh.length; iter++) {
    for (let a = 0; a < nA; a++) {
      if (!alive[a]) continue;
      for (const fi of fresh) {
        const nd = nodes[fi];
        const d = Math.hypot(AX[a] - nd.x, AZ[a] - nd.z);
        if (d < nearD[a]) {
          nearD[a] = d;
          near[a] = fi;
        }
      }
      if (nearD[a] < Kd) alive[a] = 0;
    }
    const dir = new Map<number, [number, number, number, number]>();
    for (let a = 0; a < nA; a++) {
      if (!alive[a] || nearD[a] > Ri) continue;
      const nd = nodes[near[a]];
      const dx = AX[a] - nd.x;
      const dz = AZ[a] - nd.z;
      const L = Math.hypot(dx, dz) || 1;
      const cur = dir.get(near[a]) ?? [0, 0, 0, a];
      cur[0] += dx / L;
      cur[1] += dz / L;
      cur[2]++;
      dir.set(near[a], cur);
    }
    const nf: number[] = [];
    for (const [ni, [dx0, dz0, cnt, a0]] of dir) {
      const nd = nodes[ni];
      let dx = dx0;
      let dz = dz0;
      let L = Math.hypot(dx, dz);
      if (L < 0.15 * cnt) {
        dx = AX[a0] - nd.x;
        dz = AZ[a0] - nd.z;
        L = Math.hypot(dx, dz);
      }
      dx /= L;
      dz /= L;
      // meander: a smooth, correlated turn along the river plus a little jitter
      const tw = 0.5 * (fbm2(nd.x * 0.07 + 4.1, nd.z * 0.07 - 2.3, 2) * 2 - 0.75) * 1.4 + (hash1(ni * 7.7 + iter * 1.31) - 0.5) * 0.3;
      const c = Math.cos(tw);
      const s = Math.sin(tw);
      const ux = dx * c - dz * s;
      const uz = dx * s + dz * c;
      const x = nd.x + ux * step;
      const z = nd.z + uz * step;
      if (Math.abs(x) > 88 || Math.abs(z) > 88) continue;
      // don't double up in the same direction
      if (kids[ni].some((k) => Math.hypot(nodes[k].x - x, nodes[k].z - z) < 0.5)) continue;
      const r = Math.hypot(x - SEA_C.x, z - SEA_C.z);
      if (r < seaR(Math.atan2(z - SEA_C.z, x - SEA_C.x)) + 0.5) continue;
      nodes.push({ x, z, parent: ni, e: 0, acc: 1, fd: nd.fd + step, basin: nd.basin });
      kids.push([]);
      kids[ni].push(nodes.length - 1);
      nf.push(nodes.length - 1);
    }
    fresh = nf;
  }
  // accumulation, elevation, flow distance
  for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i].parent >= 0) nodes[nodes[i].parent].acc += nodes[i].acc;
  for (const nd of nodes) {
    if (nd.parent < 0) {
      nd.e = -0.55;
      nd.fd = 0;
      continue;
    }
    const p = nodes[nd.parent];
    const L = Math.hypot(nd.x - p.x, nd.z - p.z);
    const r = Math.hypot(nd.x - SEA_C.x, nd.z - SEA_C.z);
    const up = 1 + 2.2 * smoothJS((r - 22) / 55);
    const slope = (0.012 + 0.34 / Math.pow(nd.acc, 0.62)) * up;
    nd.e = p.e + L * slope;
    nd.fd = p.fd + L;
  }
  const T1 = performance.now();

  // ---------------------------------------------------------------- 2. rasterise rivers + sea as seeds
  const NN = N * N;
  const seed = new Float32Array(NN).fill(Infinity);
  const seedNode = new Int32Array(NN).fill(-1);
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    const p = nd.parent >= 0 ? nodes[nd.parent] : null;
    const ax = nd.x;
    const az = nd.z;
    // mouths run on into the sea a little
    const bx = p ? p.x : nd.x + (nd.x - SEA_C.x) * -0.12;
    const bz = p ? p.z : nd.z + (nd.z - SEA_C.z) * -0.12;
    const be = p ? p.e : nd.e - 0.5;
    const L = Math.hypot(bx - ax, bz - az);
    const ns = Math.max(1, Math.ceil(L / (CELL * 0.35)));
    for (let s = 0; s <= ns; s++) {
      const u = s / ns;
      const x = ax + (bx - ax) * u;
      const z = az + (bz - az) * u;
      const ci = Math.round(gi(x));
      const cj = Math.round(gi(z));
      if (ci < 0 || cj < 0 || ci >= N || cj >= N) continue;
      const k = cj * N + ci;
      const e = nd.e + (be - nd.e) * u;
      if (e < seed[k]) {
        seed[k] = e;
        seedNode[k] = i;
      }
    }
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = wx(i);
      const z = wx(j);
      const r = Math.hypot(x - SEA_C.x, z - SEA_C.z);
      const th = Math.atan2(z - SEA_C.z, x - SEA_C.x);
      const k = j * N + i;
      if (r < seaR(th) - 0.4) {
        const e = -0.9 - 1.6 * smoothJS((seaR(th) - r) / 8);
        if (e < seed[k]) {
          seed[k] = e;
          seedNode[k] = -2;
        }
      }
    }

  // ---------------------------------------------------------------- 3. hillslopes: cheapest climb from the rivers
  const grad = new Float32Array(NN);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = wx(i);
      const z = wx(j);
      const r = Math.hypot(x - SEA_C.x, z - SEA_C.z);
      grad[j * N + i] = 0.46 + 0.8 * smoothJS((r - 22) / 52) + 0.6 * (fbm2(x * 0.045 + 3.1, z * 0.045 - 1.7, 3) - 0.5);
    }
  const H = new Float32Array(NN).fill(Infinity);
  const E = new Float32Array(NN);
  const par = new Int32Array(NN).fill(-1);
  const src = new Int32Array(NN).fill(-1);
  const heap = new Heap(1 << 21);
  for (let k = 0; k < NN; k++)
    if (seed[k] < Infinity) {
      H[k] = seed[k];
      E[k] = seed[k];
      src[k] = seedNode[k];
      heap.push(Math.fround(seed[k]), k);
    }
  const SQ2 = Math.SQRT2;
  const SQ5 = Math.sqrt(5);
  const NB = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, SQ2], [1, -1, SQ2], [-1, 1, SQ2], [-1, -1, SQ2],
    [2, 1, SQ5], [2, -1, SQ5], [-2, 1, SQ5], [-2, -1, SQ5],
    [1, 2, SQ5], [1, -2, SQ5], [-1, 2, SQ5], [-1, -2, SQ5],
  ];
  const done = new Uint8Array(NN);
  while (heap.n) {
    const k = heap.pop();
    if (done[k]) continue;
    if (heap.top > H[k]) continue;
    done[k] = 1;
    const i = k % N;
    const j = (k - i) / N;
    const hk = H[k];
    for (const [di, dj, L] of NB) {
      const ii = i + di;
      const jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
      const q = jj * N + ii;
      if (done[q]) continue;
      const nh = Math.fround(hk + 0.5 * (grad[k] + grad[q]) * L * CELL);
      if (nh < H[q]) {
        H[q] = nh;
        E[q] = E[k];
        par[q] = k;
        src[q] = src[k];
        heap.push(nh, q);
      }
    }
  }
  const T2 = performance.now();

  // ---------------------------------------------------------------- 4. soften, roughen
  blur(H, 2);
  const HR = new Float32Array(NN);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const x = wx(i);
      const z = wx(j);
      const rel = Math.max(0, H[k] - E[k]);
      // crags on the ridges, clean valley floors
      const rg = ridged(x * 0.05 + 11.3, z * 0.05 - 4.2, 4) - 0.42;
      const rg2 = ridged(x * 0.13 - 3.1, z * 0.13 + 8.4, 3) - 0.4;
      const add = Math.pow(rel, 0.95) * (0.42 * rg + 0.1 * rg2);
      H[k] += add;
      HR[k] = Math.max(0, H[k] - E[k]);
    }
  let maxH = -Infinity;
  for (let k = 0; k < NN; k++) maxH = Math.max(maxH, H[k]);

  // ---------------------------------------------------------------- 5. normals, shadows, river light
  const sun = new THREE.Vector3(-0.74, 0.44, -0.5).normalize();
  const shadow = new Float32Array(NN);
  {
    const sx = sun.x;
    const sz = sun.z;
    const sl = Math.hypot(sx, sz);
    const dx = sx / sl;
    const dz = sz / sl;
    const rise = sun.y / sl; // height gained per unit of horizontal travel
    const stepW = CELL * 1.0;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const h0 = H[k] + 0.02;
        let x = wx(i);
        let z = wx(j);
        let vis = 1;
        for (let s = 1; s < 170; s++) {
          x += dx * stepW;
          z += dz * stepW;
          const ray = h0 + rise * s * stepW;
          if (ray > maxH) break;
          const ci = Math.round(gi(x));
          const cj = Math.round(gi(z));
          if (ci < 0 || cj < 0 || ci >= N || cj >= N) break;
          const d = ray - H[cj * N + ci];
          const pen = d / (0.06 * s * stepW + 0.08);
          if (pen < vis) vis = pen;
          if (vis <= 0) break;
        }
        shadow[k] = Math.max(0, Math.min(1, vis));
      }
  }
  // distance to the nearest river cell (two-pass nearest-seed propagation)
  const nearest = new Int32Array(NN).fill(-1);
  for (let k = 0; k < NN; k++) if (seedNode[k] >= 0) nearest[k] = k;
  const d2 = (k: number, s: number) => {
    const a = k % N;
    const b = (k - a) / N;
    const c = s % N;
    const d = (s - c) / N;
    return (a - c) * (a - c) + (b - d) * (b - d);
  };
  const relax = (k: number, q: number) => {
    const s = nearest[q];
    if (s < 0) return;
    if (nearest[k] < 0 || d2(k, s) < d2(k, nearest[k])) nearest[k] = s;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (i > 0) relax(k, k - 1);
        if (j > 0) {
          relax(k, k - N);
          if (i > 0) relax(k, k - N - 1);
          if (i < N - 1) relax(k, k - N + 1);
        }
      }
    for (let j = N - 1; j >= 0; j--)
      for (let i = N - 1; i >= 0; i--) {
        const k = j * N + i;
        if (i < N - 1) relax(k, k + 1);
        if (j < N - 1) {
          relax(k, k + N);
          if (i < N - 1) relax(k, k + N + 1);
          if (i > 0) relax(k, k + N - 1);
        }
      }
  }
  const rdist = new Float32Array(NN);
  const aux = new Uint16Array(NN * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const hx = (H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)]) / (2 * CELL);
      const hz = (H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / (2 * CELL);
      const L = Math.hypot(hx, 1, hz);
      const s = nearest[k];
      const dist = s >= 0 ? Math.sqrt(d2(k, s)) * CELL : 99;
      rdist[k] = dist;
      const acc = s >= 0 ? nodes[seedNode[s]].acc : 1;
      const spill = Math.sqrt(acc) * Math.exp(-dist / 1.3) * 0.12 * (H[k] > 0 ? 1 : 0.3);
      aux[k * 4] = toHalf(-hx / L);
      aux[k * 4 + 1] = toHalf(-hz / L);
      aux[k * 4 + 2] = toHalf(shadow[k]);
      aux[k * 4 + 3] = toHalf(Math.min(8, spill));
    }
  const T3 = performance.now();

  // ---------------------------------------------------------------- textures
  const hd = new Float32Array(NN * 2);
  for (let k = 0; k < NN; k++) {
    hd[k * 2] = H[k];
    hd[k * 2 + 1] = HR[k];
  }
  // parity: the texture holds float32, so the JS copy must too (it already is)
  const heightTex = new THREE.DataTexture(hd, N, N, THREE.RGFormat, THREE.FloatType);
  heightTex.minFilter = heightTex.magFilter = THREE.NearestFilter;
  heightTex.generateMipmaps = false;
  heightTex.needsUpdate = true;
  const auxTex = new THREE.DataTexture(aux, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  auxTex.minFilter = auxTex.magFilter = THREE.LinearFilter;
  auxTex.generateMipmaps = false;
  auxTex.needsUpdate = true;

  const height = (x: number, z: number) => spline(H, x, z) + detail(x, z) * detailMask(spline(HR, x, z));
  const rel = (x: number, z: number) => spline(HR, x, z);
  const cellOf = (x: number, z: number) => {
    const ci = Math.min(N - 1, Math.max(0, Math.round(gi(x))));
    const cj = Math.min(N - 1, Math.max(0, Math.round(gi(z))));
    return cj * N + ci;
  };
  const nearestNode = (x: number, z: number) => {
    const k = cellOf(x, z);
    const s = nearest[k];
    return s >= 0 ? seedNode[s] : -1;
  };
  const basinOf = (x: number, z: number) => {
    const k = cellOf(x, z);
    const s = src[k];
    return s >= 0 ? nodes[s].basin : -1;
  };

  // ---------------------------------------------------------------- 6. rivulets: descend to a river
  const trace = (x0: number, z0: number, stp = 0.18, maxLen = 60, mom = 0.35) => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(x0, z0)];
    let x = x0;
    let z = z0;
    let vx = 0;
    let vz = 0;
    let len = 0;
    let lastH = height(x, z);
    let stuck = 0;
    const e = 0.06;
    while (len < maxLen) {
      const gx = (height(x + e, z) - height(x - e, z)) / (2 * e);
      const gz = (height(x, z + e) - height(x, z - e)) / (2 * e);
      const g = Math.hypot(gx, gz);
      if (g < 1e-5) break;
      vx = mom * vx - (1 - mom) * (gx / g);
      vz = mom * vz - (1 - mom) * (gz / g);
      const vl = Math.hypot(vx, vz) || 1;
      x += (vx / vl) * stp;
      z += (vz / vl) * stp;
      len += stp;
      pts.push(new THREE.Vector2(x, z));
      const h = height(x, z);
      if (h > lastH - 1e-4) stuck++;
      else stuck = 0;
      lastH = Math.min(lastH, h);
      if (stuck > 6) {
        // a pit in the roughness: hop along the drainage tree instead
        let k = cellOf(x, z);
        for (let s = 0; s < 3 && par[k] >= 0; s++) k = par[k];
        const i = k % N;
        x = wx(i);
        z = wx((k - i) / N);
        pts.push(new THREE.Vector2(x, z));
        lastH = height(x, z);
        stuck = 0;
      }
      if (h < 0.02) break;
      const k = cellOf(x, z);
      if (rdist[k] < 0.45 && seedNode[nearest[k]] >= 0) break;
    }
    return pts;
  };

  const chainToSea = (i: number) => {
    const out: number[] = [];
    let k = i;
    while (k >= 0 && out.length < 5000) {
      out.push(k);
      k = nodes[k].parent;
    }
    return out;
  };

  const riverPath = (chain: number[], ds = 0.3, extra = 0) => {
    const ctrl = chain.map((k) => new THREE.Vector3(nodes[k].x, 0, nodes[k].z));
    const last = nodes[chain[chain.length - 1]];
    if (extra > 0) {
      const dx = SEA_C.x - last.x;
      const dz = SEA_C.z - last.z;
      const L = Math.hypot(dx, dz);
      ctrl.push(new THREE.Vector3(last.x + (dx / L) * extra, 0, last.z + (dz / L) * extra));
    }
    if (ctrl.length < 2) ctrl.push(ctrl[0].clone().add(new THREE.Vector3(0.01, 0, 0)));
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const L = curve.getLength();
    const n = Math.max(2, Math.ceil(L / ds));
    const p: THREE.Vector2[] = [];
    const s: number[] = [];
    const fd: number[] = [];
    const fd0 = nodes[chain[0]].fd;
    for (let q = 0; q <= n; q++) {
      const v = curve.getPointAt(q / n);
      p.push(new THREE.Vector2(v.x, v.z));
      s.push((q / n) * L);
      fd.push(fd0 - (q / n) * L);
    }
    return { p, s, fd };
  };

  // river polylines: decompose the tree into chains (leaf -> junction)
  const rivers: Polyline[] = [];
  const visited = new Uint8Array(nodes.length);
  const leaves: number[] = [];
  const extended = new Set<number>();
  for (let i = 0; i < nodes.length; i++) if (kids[i].length === 0) leaves.push(i);
  // longest chains first so trunks are continuous
  leaves.sort((a, b) => nodes[b].fd - nodes[a].fd);
  for (const leaf of leaves) {
    const chain: number[] = [];
    let k = leaf;
    while (k >= 0) {
      chain.push(k);
      if (visited[k]) break;
      visited[k] = 1;
      k = nodes[k].parent;
    }
    if (chain.length < 2) continue;
    const lastK = chain[chain.length - 1];
    const ctrl = chain.map((c) => new THREE.Vector3(nodes[c].x, 0, nodes[c].z));
    if (nodes[lastK].parent < 0 && !extended.has(lastK)) {
      extended.add(lastK);
      const m = nodes[lastK];
      ctrl.push(new THREE.Vector3(m.x + (SEA_C.x - m.x) * 0.1, 0, m.z + (SEA_C.z - m.z) * 0.1));
    }
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const L = curve.getLength();
    const n = Math.max(2, Math.ceil(L / 0.3));
    const p = new Float32Array((n + 1) * 2);
    const fd = new Float32Array(n + 1);
    const w = new Float32Array(n + 1);
    const b = new Float32Array(n + 1);
    for (let q = 0; q <= n; q++) {
      const u = q / n;
      const v = curve.getPointAt(u);
      p[q * 2] = v.x;
      p[q * 2 + 1] = v.z;
      // interpolate node attributes along the chain by index
      const fi = u * (chain.length - 1);
      const a = Math.floor(fi);
      const c = Math.min(chain.length - 1, a + 1);
      const t = fi - a;
      const na = nodes[chain[a]];
      const nc = nodes[chain[c]];
      fd[q] = na.fd + (nc.fd - na.fd) * t;
      const acc = na.acc + (nc.acc - na.acc) * t;
      w[q] = 0.5 + 0.16 * Math.sqrt(acc);
      b[q] = 0.6 + 0.2 * Math.sqrt(acc);
    }
    rivers.push({ p, fd, w, b, id: nodes[leaf].basin });
  }

  const rivulets: Polyline[] = [];
  let tries = 0;
  for (let k = 0; rivulets.length < 2600 && tries < 20000; tries++, k++) {
    const x = (hash1(k * 3.17 + 0.77) * 2 - 1) * 86;
    const z = (hash1(k * 5.93 + 0.19) * 2 - 1) * 86;
    const r = Math.hypot(x - SEA_C.x, z - SEA_C.z);
    if (r < seaR(Math.atan2(z - SEA_C.z, x - SEA_C.x)) + 1.5) continue;
    const c = cellOf(x, z);
    if (rdist[c] < 0.8) continue;
    const pts = trace(x, z, 0.2, 45, 0.3);
    if (pts.length < 4) continue;
    const end = pts[pts.length - 1];
    const ni = nearestNode(end.x, end.y);
    const fdEnd = ni >= 0 ? nodes[ni].fd : 0;
    // smooth once (Chaikin), keep ends
    const sm: THREE.Vector2[] = [pts[0]];
    for (let q = 0; q < pts.length - 1; q++) {
      const a = pts[q];
      const bq = pts[q + 1];
      sm.push(new THREE.Vector2(a.x * 0.75 + bq.x * 0.25, a.y * 0.75 + bq.y * 0.25), new THREE.Vector2(a.x * 0.25 + bq.x * 0.75, a.y * 0.25 + bq.y * 0.75));
    }
    sm.push(end);
    // flow distance: along-path distance to the end + the river's distance to the sea
    const n = sm.length;
    const cum = new Float32Array(n);
    for (let q = n - 2; q >= 0; q--) cum[q] = cum[q + 1] + sm[q].distanceTo(sm[q + 1]);
    const p = new Float32Array(n * 2);
    const fd = new Float32Array(n);
    const w = new Float32Array(n);
    const b = new Float32Array(n);
    for (let q = 0; q < n; q++) {
      p[q * 2] = sm[q].x;
      p[q * 2 + 1] = sm[q].y;
      fd[q] = fdEnd + cum[q];
      const u = q / (n - 1);
      w[q] = 0.25 + 0.75 * Math.min(1, u * 3);
      b[q] = (0.25 + 0.75 * Math.min(1, u * 2.5)) * (0.7 + 0.6 * hash1(k * 1.1));
    }
    rivulets.push({ p, fd, w, b, id: ni >= 0 ? nodes[ni].basin : -1 });
  }

  const mouths = nodes.filter((n) => n.parent < 0).map((n) => ({ x: n.x, z: n.z, acc: n.acc }));

  const divideNear = (x: number, z: number, r = 6) => {
    // highest cell near (x,z) whose neighbours drain to different basins
    let best = -Infinity;
    let bx = x;
    let bz = z;
    const i0 = Math.round(gi(x));
    const j0 = Math.round(gi(z));
    const R = Math.ceil(r / CELL);
    for (let j = j0 - R; j <= j0 + R; j++)
      for (let i = i0 - R; i <= i0 + R; i++) {
        if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) continue;
        const k = j * N + i;
        const a = src[k - 2];
        const b2 = src[k + 2];
        const c = src[k - 2 * N];
        const d = src[k + 2 * N];
        const bs = (s: number) => (s >= 0 ? nodes[s].basin : s);
        const B = bs(src[k]);
        const div = bs(a) !== B || bs(b2) !== B || bs(c) !== B || bs(d) !== B;
        if (!div) continue;
        const score = H[k] - 0.05 * Math.hypot(wx(i) - x, wx(j) - z);
        if (score > best) {
          best = score;
          bx = wx(i);
          bz = wx(j);
        }
      }
    return new THREE.Vector2(bx, bz);
  };

  const bestDivide = (x0: number, x1: number, z0: number, z1: number, px: number, pz: number) => {
    let best = -Infinity;
    let bx = (x0 + x1) / 2;
    let bz = (z0 + z1) / 2;
    const bs = (s: number) => (s >= 0 ? nodes[s].basin : s);
    for (let j = Math.max(3, Math.round(gi(z0))); j <= Math.min(N - 4, Math.round(gi(z1))); j++)
      for (let i = Math.max(3, Math.round(gi(x0))); i <= Math.min(N - 4, Math.round(gi(x1))); i++) {
        const k = j * N + i;
        const B = bs(src[k]);
        if (B < 0) continue;
        const nb = [bs(src[k - 3]), bs(src[k + 3]), bs(src[k - 3 * N]), bs(src[k + 3 * N])];
        if (!nb.some((b) => b >= 0 && b !== B)) continue;
        const score = H[k] - 0.12 * Math.hypot(wx(i) - px, wx(j) - pz);
        if (score > best) {
          best = score;
          bx = wx(i);
          bz = wx(j);
        }
      }
    return new THREE.Vector2(bx, bz);
  };

  console.warn(
    `[terrain] nodes ${nodes.length} rivers ${rivers.length} rivulets ${rivulets.length} maxH ${maxH.toFixed(1)} | grow ${(T1 - T0).toFixed(0)} dijkstra ${(T2 - T1).toFixed(0)} light ${(T3 - T2).toFixed(0)} rest ${(performance.now() - T3).toFixed(0)} ms`,
  );
  return { H, HR, nodes, rivers, rivulets, mouths, heightTex, auxTex, maxH, sun, height, rel, chainToSea, riverPath, trace, nearestNode, divideNear, bestDivide, basinOf };
}

function smoothJS(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function blur(G: Float32Array, passes: number) {
  const tmp = new Float32Array(G.length);
  const w = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let o = -2; o <= 2; o++) s += w[o + 2] * G[j * N + Math.min(N - 1, Math.max(0, i + o))];
        tmp[j * N + i] = s;
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let o = -2; o <= 2; o++) s += w[o + 2] * tmp[Math.min(N - 1, Math.max(0, j + o)) * N + i];
        G[j * N + i] = s;
      }
  }
}

// ------------------------------------------------------------------ GLSL: height + fog (shared by every material)
export const WS_GLSL = /* glsl */ `
uniform sampler2D tWsH;
uniform sampler2D tWsAux;
vec2 wsGrid(vec2 xz){ return clamp((xz / ${f(S)} + 0.5) * ${f(N - 1)}, vec2(0.0), vec2(${f(N - 1.001)})); }
vec4 wsBW(float t){ float t2 = t*t, t3 = t2*t, u = 1.0 - t; return vec4(u*u*u, 3.0*t3 - 6.0*t2 + 4.0, -3.0*t3 + 3.0*t2 + 3.0*t + 1.0, t3) / 6.0; }
vec4 wsBD(float t){ float t2 = t*t, u = 1.0 - t; return vec4(-u*u, 3.0*t2 - 4.0*t, -3.0*t2 + 2.0*t + 1.0, t2) * 0.5; }
// cubic B-spline sample: (H, HRel) and the gradient of H (world units)
vec2 wsHR(vec2 xz){
  vec2 g = wsGrid(xz); vec2 i = floor(g); vec2 fr = g - i; ivec2 k = ivec2(i);
  vec4 wx = wsBW(fr.x), wz = wsBW(fr.y);
  vec2 s = vec2(0.0);
  for(int b = 0; b < 4; b++){
    int jj = clamp(k.y - 1 + b, 0, ${N - 1});
    vec2 r = vec2(0.0);
    for(int a = 0; a < 4; a++){ r += wx[a] * texelFetch(tWsH, ivec2(clamp(k.x - 1 + a, 0, ${N - 1}), jj), 0).rg; }
    s += wz[b] * r;
  }
  return s;
}
vec4 wsHRD(vec2 xz){
  vec2 g = wsGrid(xz); vec2 i = floor(g); vec2 fr = g - i; ivec2 k = ivec2(i);
  vec4 wx = wsBW(fr.x), wz = wsBW(fr.y), dx = wsBD(fr.x), dz = wsBD(fr.y);
  vec2 s = vec2(0.0); float gx = 0.0, gz = 0.0;
  for(int b = 0; b < 4; b++){
    int jj = clamp(k.y - 1 + b, 0, ${N - 1});
    vec2 r = vec2(0.0); float rd = 0.0;
    for(int a = 0; a < 4; a++){ vec2 v = texelFetch(tWsH, ivec2(clamp(k.x - 1 + a, 0, ${N - 1}), jj), 0).rg; r += wx[a] * v; rd += dx[a] * v.x; }
    s += wz[b] * r; gx += wz[b] * rd; gz += dz[b] * r.x;
  }
  float sc = ${f((N - 1) / S)};
  return vec4(s, gx * sc, gz * sc);
}
${DET_GLSL}
float wsMask(float hr){ return clamp(hr * 0.8, 0.0, 1.0); }
float wsHeight(vec2 xz){ vec2 hr = wsHR(xz); return hr.x + wsDetail(xz) * wsMask(hr.y); }
vec4 wsAux(vec2 xz){ return texture2D(tWsAux, (wsGrid(xz) + 0.5) / ${f(N)}); }
`;

export const FOG_GLSL = /* glsl */ `
uniform float uFogA, uFogH, uFogY0, uDeckA, uDeckY, uDeckW, uDeckN, uFogT, uSeaFog, uDeckR;
uniform vec2 uDeckC;
uniform vec3 uFogCol, uFogSun, uSunDir, uSeaFogCol;
uniform vec2 uSeaC;
float wsErf(float x){
  float s = sign(x); x = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * x);
  float y = 1.0 - (((((1.061405429*t - 1.453152027)*t) + 1.421413741)*t - 0.284496736)*t + 0.254829592)*t*exp(-x*x);
  return s * y;
}
float fh12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fn2(vec2 p){ vec2 i = floor(p), fr = fract(p); fr = fr*fr*(3.0 - 2.0*fr);
  return mix(mix(fh12(i), fh12(i + vec2(1,0)), fr.x), mix(fh12(i + vec2(0,1)), fh12(i + vec2(1,1)), fr.x), fr.y); }
float ffbm(vec2 p){ float s = 0.0, a = 0.5; for(int o = 0; o < 4; o++){ s += a * fn2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float fogOD(vec3 ro, vec3 p){
  vec3 d = p - ro; float L = length(d);
  float y0 = max(ro.y, uFogY0 - 2.0), y1 = max(p.y, uFogY0 - 2.0);
  float e0 = exp(-(y0 - uFogY0) / uFogH), e1 = exp(-(y1 - uFogY0) / uFogH);
  float dyc = y1 - y0;
  float od = abs(dyc) > 0.02 ? uFogA * L * uFogH * (e0 - e1) / dyc : uFogA * L * 0.5 * (e0 + e1);
  float dy = d.y;
  float a0 = (ro.y - uDeckY) / uDeckW, a1 = (p.y - uDeckY) / uDeckW;
  float dk = abs(dy) > 0.02 ? L * 0.8862269 * uDeckW * (wsErf(a1) - wsErf(a0)) / dy : L * exp(-a0 * a0);
  float tc = clamp((uDeckY - ro.y) / (abs(dy) > 1e-4 ? dy : 1e-4), 0.0, 1.0);
  vec2 q = ro.xz + d.xz * tc;
  float nz = ffbm(q * 0.05 + vec2(uFogT * 0.03, uFogT * 0.011));
  float m = mix(1.0, smoothstep(0.28, 0.72, nz) * 1.9 + 0.05, uDeckN);
  // a local cloud (uDeckR > 0): the deck thins out away from its centre
  if(uDeckR > 0.0){ vec2 dq = q - uDeckC; m *= exp(-dot(dq, dq) / (uDeckR * uDeckR)); }
  return max(0.0, od) + uDeckA * max(0.0, dk) * m;
}
vec3 fogColor(vec3 ro, vec3 p){
  vec3 rd = normalize(p - ro);
  vec3 c = uFogCol + uFogSun * pow(max(dot(rd, uSunDir), 0.0), 5.0);
  vec2 m = mix(ro.xz, p.xz, 0.75);
  c += uSeaFogCol * uSeaFog * exp(-length(m - uSeaC) / 24.0);
  return c;
}
vec3 applyFog(vec3 col, vec3 ro, vec3 p){ float T = exp(-fogOD(ro, p)); return col * T + fogColor(ro, p) * (1.0 - T); }
`;

export function fogUniforms() {
  return {
    uFogA: { value: 0.02 },
    uFogH: { value: 7 },
    uFogY0: { value: 0 },
    uDeckA: { value: 0.2 },
    uDeckY: { value: 6 },
    uDeckW: { value: 1.3 },
    uDeckN: { value: 1 },
    uFogT: { value: 0 },
    uSeaFog: { value: 1 },
    uDeckR: { value: 0 },
    uDeckC: { value: new THREE.Vector2() },
    uFogCol: { value: new THREE.Color(0.3, 0.33, 0.37) },
    uFogSun: { value: new THREE.Color(0.2, 0.19, 0.17) },
    uSunDir: { value: new THREE.Vector3(-0.74, 0.44, -0.5).normalize() },
    uSeaFogCol: { value: new THREE.Color(0.1, 0.22, 0.6) },
    uSeaC: { value: new THREE.Vector2(SEA_C.x, SEA_C.z) },
  };
}
export type FogU = ReturnType<typeof fogUniforms>;

// ------------------------------------------------------------------ materials
function wsTexUniforms(ws: Watershed) {
  return { tWsH: { value: ws.heightTex }, tWsAux: { value: ws.auxTex } };
}

export function terrainMaterial(ws: Watershed, fog: FogU) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...wsTexUniforms(ws),
      ...fog,
      uKey: { value: ws.sun.clone() },
      uKeyCol: { value: new THREE.Color(1.0, 0.96, 0.9) },
      uKeyI: { value: 1 },
      uLine: { value: new THREE.Color(0xece6d8) },
      uBase: { value: new THREE.Color(0.006, 0.007, 0.01) },
      uAmb: { value: 0.08 },
      uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
      uSpill: { value: 1 },
      uCI: { value: 0.12 },
      uLineDen: { value: 0.19 },
      uShadowAmt: { value: 1 },
      uBaseLit: { value: 0 },
      uSkyFill: { value: new THREE.Color(0, 0, 0) },
      uExpose: { value: 1 },
      uWaveC: { value: new THREE.Vector2() },
      uWaveR: { value: -10 },
      uWaveAmt: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${WS_GLSL}
      varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y = wsHeight(w.xz);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${WS_GLSL}
      ${FOG_GLSL}
      uniform vec3 uKey, uKeyCol, uLine, uBase, uCher, uSkyFill;
      uniform float uKeyI, uAmb, uSpill, uCI, uLineDen, uShadowAmt, uExpose, uWaveR, uWaveAmt, uTime, uBaseLit;
      uniform vec2 uWaveC;
      varying vec3 vW;
      // an engraved line family: width follows the light, constant AA, fades to its mean tone when crowded
      float eline(float fv, float lit){
        float fw = max(fwidth(fv), 1e-5);
        float w = mix(0.02, 0.5, lit * lit * (3.0 - 2.0 * lit));
        float wpx = w / fw;
        float k = clamp(wpx / 0.9, 0.0, 1.0);
        float ww = max(w, 0.9 * fw);
        float x = abs(fract(fv) - 0.5);
        float L = 1.0 - smoothstep(ww * 0.5 - fw * 0.6, ww * 0.5 + fw * 0.6, x);
        L *= k;
        return mix(L, w, smoothstep(0.28, 0.6, fw));
      }
      void main(){
        vec2 xz = vW.xz;
        vec4 hrd = wsHRD(xz);
        vec2 hr = hrd.xy;
        float msk = wsMask(hr.y);
        float h = hr.x + wsDetail(xz) * msk;
        vec4 ax = wsAux(xz);
        vec2 dg = wsDetailGrad(xz) * msk + hrd.zw;
        vec3 n = normalize(vec3(-dg.x, 1.0, -dg.y));
        float sh = mix(1.0, ax.z, uShadowAmt);
        float dif = max(dot(n, uKey), 0.0);
        float lit = clamp(dif * sh * uKeyI, 0.0, 1.0);
        // contours with a continuous octave LOD: the engraving keeps ~7 px spacing at every distance
        // (the next octave's lines are a subset of this one's, so fading the odd ones out is seamless)
        float fv = h / uCI;
        float fw0 = max(fwidth(fv), 1e-5);
        float lod = clamp(log2(fw0 / uLineDen), -5.0, 9.0);
        float ko = floor(lod);
        float ao2 = smoothstep(0.0, 1.0, fract(lod));
        float s1 = exp2(ko);
        float L = mix(eline(fv / s1, lit), eline(fv / (s1 * 2.0), lit), ao2);
        // the sea line: a bright shoreline where the land meets the water
        float shore = exp(-abs(h) * 14.0) * step(-0.05, h);
        vec3 col = uBase * (0.3 + 0.7 * dif);
        // daylight: sunlit stone between the lines, and cool sky fill in the shade
        col += uLine * uKeyCol * lit * uBaseLit + uSkyFill * (0.4 + 0.6 * n.y) * (1.0 - 0.6 * lit);
        float ao = 0.45 + 0.55 * smoothstep(0.0, 3.5, hr.y);
        vec3 ink = (uLine * uKeyCol * (0.006 + 1.05 * pow(lit, 1.4)) + uLine * uAmb * (0.5 + 0.5 * n.y)) * ao;
        col = mix(col, ink, clamp(L, 0.0, 1.0));
        // the rivers light their valleys
        col += uCher * ax.w * uSpill * (0.06 + 0.9 * L);
        col += mix(uCher, vec3(0.8, 0.9, 1.0), 0.4) * shore * uSpill * 0.35;
        // a ring of light (phrase hits)
        float ring = exp(-pow((length(xz - uWaveC) - uWaveR) / 1.6, 2.0));
        col += uCher * uWaveAmt * ring * (0.08 + L) * 1.4;
        col *= uExpose;
        col = applyFog(col, cameraPosition, vW);
        gl_FragColor = vec4(col, 1.0);
      }`,
    extensions: { derivatives: true } as never,
  });
}

/** a plane of terrain (the whole world, or a dense local patch for close-ups) */
export function terrainMesh(mat: THREE.ShaderMaterial, size = S, seg = 720, center = { x: 0, z: 0 }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(center.x, 0, center.z);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ ribbons (rivers, rivulets, routes)
function dedupe(l: Polyline): Polyline {
  const n = l.p.length / 2;
  const keep: number[] = [];
  for (let q = 0; q < n; q++) {
    if (keep.length) {
      const k = keep[keep.length - 1];
      if (Math.hypot(l.p[q * 2] - l.p[k * 2], l.p[q * 2 + 1] - l.p[k * 2 + 1]) < 0.02) continue;
    }
    keep.push(q);
  }
  if (keep.length === n) return l;
  const p = new Float32Array(keep.length * 2);
  const fd = new Float32Array(keep.length);
  const w = new Float32Array(keep.length);
  const b = new Float32Array(keep.length);
  keep.forEach((q, i) => {
    p[i * 2] = l.p[q * 2];
    p[i * 2 + 1] = l.p[q * 2 + 1];
    fd[i] = l.fd[q];
    w[i] = l.w[q];
    b[i] = l.b[q];
  });
  return { p, fd, w, b, id: l.id };
}

export function ribbonGeometry(lines: Polyline[]) {
  let V = 0;
  lines = lines.map(dedupe);
  for (const l of lines) V += (l.p.length / 2) * 2;
  const aP = new Float32Array(V * 2);
  const aT = new Float32Array(V * 2);
  const aSide = new Float32Array(V);
  const aFd = new Float32Array(V);
  const aW = new Float32Array(V);
  const aB = new Float32Array(V);
  const aS = new Float32Array(V);
  const aId = new Float32Array(V);
  const idx: number[] = [];
  let v = 0;
  for (const l of lines) {
    const n = l.p.length / 2;
    let s = 0;
    for (let q = 0; q < n; q++) {
      const x = l.p[q * 2];
      const z = l.p[q * 2 + 1];
      const qa = Math.max(0, q - 1);
      const qb = Math.min(n - 1, q + 1);
      let tx = l.p[qb * 2] - l.p[qa * 2];
      let tz = l.p[qb * 2 + 1] - l.p[qa * 2 + 1];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      if (q > 0) s += Math.hypot(x - l.p[q * 2 - 2], z - l.p[q * 2 - 1]);
      for (let sd = 0; sd < 2; sd++) {
        aP[v * 2] = x;
        aP[v * 2 + 1] = z;
        aT[v * 2] = tx;
        aT[v * 2 + 1] = tz;
        aSide[v] = sd ? 1 : -1;
        aFd[v] = l.fd[q];
        aW[v] = l.w[q];
        aB[v] = l.b[q];
        aS[v] = s;
        aId[v] = l.id;
        v++;
      }
      if (q < n - 1) {
        const a = v - 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
  g.setAttribute('aP', new THREE.BufferAttribute(aP, 2));
  g.setAttribute('aT', new THREE.BufferAttribute(aT, 2));
  g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
  g.setAttribute('aFd', new THREE.BufferAttribute(aFd, 1));
  g.setAttribute('aW', new THREE.BufferAttribute(aW, 1));
  g.setAttribute('aB', new THREE.BufferAttribute(aB, 1));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  g.setAttribute('aId', new THREE.BufferAttribute(aId, 1));
  g.setIndex(idx);
  return g;
}

export function ribbonMaterial(ws: Watershed, fog: FogU) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...wsTexUniforms(ws),
      ...fog,
      uLift: { value: 0.035 },
      uWidth: { value: 0.03 },
      uPx: { value: 0.001 },
      uAmt: { value: 1 },
      uTime: { value: 0 },
      uPulseK: { value: 0.9 },
      uPulseSpeed: { value: 7.0 },
      uPulseAmt: { value: 0.35 },
      uFront: { value: -100 },
      uFrontW: { value: 4 },
      uFrontAmt: { value: 0 },
      uHead: { value: 1e6 },
      uHeadGlow: { value: 0 },
      uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
      uHot: { value: new THREE.Color(0.8, 0.9, 1.0) },
      uFogK: { value: 0.75 },
      uHi: { value: -1 },
      uHiAmt: { value: 0 },
      uDim: { value: 1 },
    },
    vertexShader: /* glsl */ `
      ${WS_GLSL}
      ${FOG_GLSL}
      attribute vec2 aP, aT; attribute float aSide, aFd, aW, aB, aS, aId;
      uniform float uLift, uWidth, uPx, uFogK;
      varying float vSide, vFd, vB, vS, vId, vT, vK;
      void main(){
        float y = wsHeight(aP) + uLift;
        vec3 p = vec3(aP.x, y, aP.y);
        vec2 tt = dot(aT, aT) > 0.25 ? aT : vec2(1.0, 0.0);
        vec2 q = aP + tt * 0.12;
        vec3 tng = normalize(vec3(tt.x * 0.12, wsHeight(q) + uLift - y, tt.y * 0.12));
        vec3 view = normalize(cameraPosition - p);
        vec3 side = normalize(cross(tng, view) + vec3(1e-5));
        float dist = length(cameraPosition - p);
        float wn = aW * uWidth;
        float w = max(wn, dist * uPx);
        // energy: a line clamped to its pixel minimum gets proportionally dimmer
        vK = wn / w;
        p += side * aSide * w;
        vT = exp(-fogOD(cameraPosition, p) * uFogK);
        vSide = aSide; vFd = aFd; vB = aB; vS = aS; vId = aId;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAmt, uTime, uPulseK, uPulseSpeed, uPulseAmt, uFront, uFrontW, uFrontAmt, uHead, uHeadGlow, uHi, uHiAmt, uDim;
      uniform vec3 uCher, uHot;
      varying float vSide, vFd, vB, vS, vId, vT, vK;
      void main(){
        if(vS > uHead) discard;
        float core = 1.0 - smoothstep(0.0, 1.0, abs(vSide));
        float c2 = core * core;
        float pulse = 1.0 - uPulseAmt + uPulseAmt * smoothstep(0.35, 1.0, 0.5 + 0.5 * sin(vFd * uPulseK + uTime * uPulseSpeed));
        float front = uFrontAmt * exp(-pow((vFd - uFront) / uFrontW, 2.0));
        float head = uHeadGlow * exp(-max(0.0, uHead - vS) * 1.6);
        float hi = (abs(vId - uHi) < 0.5) ? uHiAmt : 0.0;
        float b = vB * (pulse + front * 2.5 + head * 4.0) * (uDim + hi) * mix(0.35, 1.0, vK);
        float hotK = clamp(0.04 + 0.3 * c2 * smoothstep(2.0, 6.0, b) + 0.3 * front + 0.45 * head, 0.0, 1.0);
        vec3 col = mix(uCher, uHot, hotK) * b * c2;
        gl_FragColor = vec4(col * vT * uAmt, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// ------------------------------------------------------------------ the sea
export function seaMaterial(ws: Watershed, fog: FogU) {
  const mouths = ws.mouths.slice(0, 12);
  while (mouths.length < 12) mouths.push({ x: 999, z: 999, acc: 0 });
  return new THREE.ShaderMaterial({
    uniforms: {
      ...fog,
      uTime: { value: 0 },
      uSeaI: { value: 1 },
      uFlare: { value: 0 },
      uRings: { value: 0 },
      uSky: { value: new THREE.Color(0.35, 0.38, 0.42) },
      uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
      uMouth: { value: mouths.map((m) => new THREE.Vector3(m.x, m.z, Math.sqrt(m.acc) * 0.03)) },
      uSeaCen: { value: new THREE.Vector2(SEA_C.x, SEA_C.z) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${FOG_GLSL}
      uniform float uTime, uSeaI, uFlare, uRings;
      uniform vec3 uSky, uCher, uMouth[12];
      uniform vec2 uSeaCen;
      varying vec3 vW;
      float sline(float fv, float w){ float fw = max(fwidth(fv), 1e-5); float x = abs(fract(fv) - 0.5); float L = 1.0 - smoothstep(w*0.5 - fw, w*0.5 + fw, x); return mix(L, w, smoothstep(0.3, 0.7, fw)); }
      void main(){
        vec2 xz = vW.xz;
        vec3 v = normalize(cameraPosition - vW);
        float d = length(xz - uSeaCen);
        // engraved swell: lines across the water bent by slow waves, with an octave LOD like the land
        float sw = xz.y * 1.4 + 0.6 * sin(xz.x * 0.33 + uTime * 0.7) + 1.6 * ffbm(xz * 0.1 + vec2(uTime * 0.04, 0.0));
        float fw0 = max(fwidth(sw), 1e-5);
        float lod = clamp(log2(fw0 / 0.13), -3.0, 7.0);
        float ko = floor(lod); float s1 = exp2(ko);
        float L = mix(sline(sw / s1, 0.2), sline(sw / (s1 * 2.0), 0.2), smoothstep(0.0, 1.0, fract(lod)));
        float glow = 0.4 + 1.1 * exp(-d / 11.0);
        vec3 deep = vec3(0.004, 0.02, 0.11);
        vec3 crest = vec3(0.12, 0.32, 1.0);
        vec3 col = mix(deep, crest, L) * uSeaI * glow;
        // rivers pour light in at their mouths
        for(int i = 0; i < 12; i++){
          float dm = length(xz - uMouth[i].xy);
          col += crest * uMouth[i].z * uSeaI * exp(-dm / 2.4) * (0.4 + 0.9 * L);
        }
        // convergence rings drifting inward (night)
        float rg = sline(d * 0.3 + uTime * 0.6, 0.1) * uRings * exp(-d / 16.0);
        col += crest * rg * 1.4;
        // the flare: the whole sea brightens, the crests go white-hot
        col += mix(crest, vec3(0.85, 0.92, 1.0), 0.35 + 0.4 * L) * uFlare * (0.25 + 0.9 * L) * (0.45 + 0.55 * exp(-d / 14.0));
        // sky sheen
        float fres = pow(1.0 - max(v.y, 0.0), 4.0);
        col += uSky * fres * 0.5 * (0.3 + 0.7 * L);
        float T = exp(-fogOD(cameraPosition, vW) * 0.85);
        col = col * T + fogColor(cameraPosition, vW) * (1.0 - T);
        gl_FragColor = vec4(col, 1.0);
      }`,
    extensions: { derivatives: true } as never,
  });
}

export function seaMesh(mat: THREE.ShaderMaterial) {
  const g = new THREE.PlaneGeometry(S, S, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ sky (fogged by the same function)
export class WsSky {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(fog: FogU) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...fog,
        uInvPV: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uZen: { value: new THREE.Color(0.1, 0.12, 0.16) },
        uHor: { value: new THREE.Color(0.4, 0.42, 0.45) },
        uSunCol: { value: new THREE.Color(1.0, 0.95, 0.85) },
        uSunI: { value: 1 },
        uStars: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${FOG_GLSL}
        uniform mat4 uInvPV; uniform vec3 uCamPos, uZen, uHor, uSunCol; uniform float uSunI, uStars, uTime;
        varying vec2 vUv;
        void main(){
          vec4 wp = uInvPV * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); wp /= wp.w;
          vec3 rd = normalize(wp.xyz - uCamPos);
          float up = clamp(rd.y, -0.2, 1.0);
          vec3 col = mix(uHor, uZen, smoothstep(-0.02, 0.55, up));
          float s = max(dot(rd, uSunDir), 0.0);
          col += uSunCol * uSunI * (pow(s, 8.0) * 0.25 + pow(s, 90.0) * 0.8 + pow(s, 2000.0) * 6.0);
          if(uStars > 0.0){
            vec3 q = rd * 300.0; vec3 c = floor(q); vec3 fq = fract(q) - 0.5;
            float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float st = step(0.9965, h) * smoothstep(0.16, 0.0, length(fq)) * (0.5 + 0.5 * sin(uTime * 2.0 + h * 90.0));
            col += vec3(0.7, 0.8, 1.0) * st * uStars * smoothstep(0.02, 0.2, up);
          }
          vec3 p = uCamPos + rd * 700.0;
          float T = exp(-fogOD(uCamPos, p));
          col = col * T + fogColor(uCamPos, p) * (1.0 - T);
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      camera.updateMatrixWorld();
      this.mat.uniforms.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.mat.uniforms.uInvPV.value.copy(pv).invert();
    };
  }
}
