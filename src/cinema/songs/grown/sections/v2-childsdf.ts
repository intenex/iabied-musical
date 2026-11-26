import * as THREE from 'three';

/**
 * The child's form: a curled fetus as a signed distance field (JS), built
 * from smooth-unioned spheres, ellipsoids and round cones. It is sliced into
 * contour lines (marching squares on stacked planes) to give the engraved
 * point cloud its lines; each point carries its surface normal and which body
 * part it belongs to (so the body can assemble limb by limb).
 *
 * Local frame: +y up (crown), +z front (face and belly), x across; about 2.9
 * units from crown to rump.
 */

type V = THREE.Vector3;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function sdSphere(p: V, c: V, r: number) {
  return Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) - r;
}
function sdEll(p: V, c: V, r: V) {
  const x = (p.x - c.x) / r.x;
  const y = (p.y - c.y) / r.y;
  const z = (p.z - c.z) / r.z;
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / r.x, y / r.y, z / r.z);
  return (k0 * (k0 - 1)) / Math.max(k1, 1e-6);
}
// capsule with varying radius (approximate round cone)
function sdCone(p: V, a: V, b: V, ra: number, rb: number) {
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z;
  const pax = p.x - a.x, pay = p.y - a.y, paz = p.z - a.z;
  const l2 = bax * bax + bay * bay + baz * baz;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / l2));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.hypot(dx, dy, dz) - (ra + (rb - ra) * h);
}

export const PART = { torso: 0, head: 1, armL: 2, armR: 3, legL: 4, legR: 5 } as const;

interface Prim {
  part: number;
  d: (p: V) => number;
}

function limbs(side: number): Prim[] {
  const s = side;
  const armPart = s < 0 ? PART.armL : PART.armR;
  const legPart = s < 0 ? PART.legL : PART.legR;
  // arms folded up to the face; legs pulled up to the chest, shins folded back
  const sh = v3(0.36 * s, 0.62, 0.02);
  const el = v3(0.5 * s, 0.1, 0.38);
  const wr = v3(0.2 * s, 0.62, 0.66);
  const hd = v3(0.1 * s, 0.8, 0.72);
  const hip = v3(0.27 * s, -0.62, 0.08);
  const kn = v3(0.32 * s, 0.18, 0.78);
  const an = v3(0.12 * s + (s > 0 ? 0.05 : -0.02), -0.52, 0.72);
  const toe = v3(-0.06 * s, -0.62, 0.95);
  return [
    { part: armPart, d: (p) => sdCone(p, sh, el, 0.15, 0.115) },
    { part: armPart, d: (p) => sdCone(p, el, wr, 0.115, 0.085) },
    { part: armPart, d: (p) => sdEll(p, hd, v3(0.09, 0.11, 0.08)) },
    { part: legPart, d: (p) => sdCone(p, hip, kn, 0.27, 0.16) },
    { part: legPart, d: (p) => sdCone(p, kn, an, 0.16, 0.09) },
    { part: legPart, d: (p) => sdCone(p, an, toe, 0.095, 0.075) },
  ];
}

/** `?childface=0` on the studio URL (or `--q '&childface=0'` on a render) shows the child's face as it was (FACE_BEFORE) */
const CHILD_FACE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('childface') !== '0';
/**
 * The child's face, the features the close-up (88.7-89.9) reads (sweep 10 round 4). Sliced into level lines, the old face
 * (FACE_BEFORE) read stern: a heavy straight brow bar and a high nose bridge pulled the lines into a V over deep sockets,
 * and small cheeks left a down-turned fold by the mouth. A sleeping newborn has almost no brow ridge, a low bridge, shallow
 * wide-set eyes under full lids, and round cheeks. Every value is a centre or radius in the child's own units (the head is
 * about 1.2 across):
 * - `brow`: the ridge over the eyes (centre, radii); `bridge`: the nose's bridge (top, bottom, radius at each)
 * - `eye`: where the eyes sit (x either side, y, z), the socket's radius, the closed lid's radii and how far it sits back
 * - `cheek`: the cheeks (x either side, y, z, radius); `lip`: the closed mouth (centre, radii)
 */
const FACE_CALM = {
  brow: { c: [0, 1.2, 0.86], r: [0.26, 0.04, 0.05] },
  bridge: { a: [0, 1.11, 0.905], b: [0, 1.01, 0.97], ra: 0.018, rb: 0.042 },
  eye: { x: 0.165, y: 1.085, z: 0.93, socket: 0.06, lid: [0.066, 0.046, 0.052], lidBack: 0.028 },
  cheek: { x: 0.185, y: 0.94, z: 0.815, r: 0.14 },
  lip: { c: [0, 0.878, 0.922], r: [0.058, 0.024, 0.033] },
};
const FACE_BEFORE: typeof FACE_CALM = {
  brow: { c: [0, 1.2, 0.9], r: [0.3, 0.05, 0.07] },
  bridge: { a: [0, 1.13, 0.93], b: [0, 1.01, 0.975], ra: 0.03, rb: 0.045 },
  eye: { x: 0.16, y: 1.1, z: 0.935, socket: 0.078, lid: [0.062, 0.04, 0.045], lidBack: 0.035 },
  cheek: { x: 0.17, y: 0.95, z: 0.83, r: 0.12 },
  lip: { c: [0, 0.875, 0.925], r: [0.075, 0.026, 0.035] },
};
const FACE = CHILD_FACE_ON ? FACE_CALM : FACE_BEFORE;
const f3 = (a: number[]) => v3(a[0], a[1], a[2]);

const PRIMS: Prim[] = [
  // head, tucked forward; brow and a hint of nose, no readable features
  { part: PART.head, d: (p) => sdEll(p, v3(0, 1.26, 0.3), v3(0.6, 0.64, 0.64)) },
  { part: PART.head, d: (p) => sdEll(p, v3(0, 0.96, 0.68), v3(0.34, 0.3, 0.26)) },
  { part: PART.head, d: (p) => sdSphere(p, v3(0, 1.0, 0.95), 0.058) },
  { part: PART.head, d: (p) => sdCone(p, f3(FACE.bridge.a), f3(FACE.bridge.b), FACE.bridge.ra, FACE.bridge.rb) },
  { part: PART.head, d: (p) => sdEll(p, f3(FACE.brow.c), f3(FACE.brow.r)) },
  { part: PART.head, d: (p) => sdEll(p, f3(FACE.lip.c), f3(FACE.lip.r)) },
  { part: PART.head, d: (p) => sdSphere(p, v3(0, 0.8, 0.86), 0.08) },
  { part: PART.head, d: (p) => sdSphere(p, v3(-FACE.cheek.x, FACE.cheek.y, FACE.cheek.z), FACE.cheek.r) },
  { part: PART.head, d: (p) => sdSphere(p, v3(FACE.cheek.x, FACE.cheek.y, FACE.cheek.z), FACE.cheek.r) },
  // neck, chest, belly, rump along a curved spine
  { part: PART.torso, d: (p) => sdCone(p, v3(0, 0.95, 0.12), v3(0, 0.6, -0.02), 0.28, 0.4) },
  { part: PART.torso, d: (p) => sdEll(p, v3(0, 0.36, -0.04), v3(0.48, 0.46, 0.44)) },
  { part: PART.torso, d: (p) => sdEll(p, v3(0, -0.12, 0.14), v3(0.47, 0.46, 0.5)) },
  { part: PART.torso, d: (p) => sdEll(p, v3(0, -0.58, 0.02), v3(0.42, 0.38, 0.4)) },
  ...limbs(-1),
  ...limbs(1),
];

export function childSDF(p: V) {
  let d = 1e9;
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < PRIMS.length; i++) {
    const di = PRIMS[i].d(p);
    if (di < bd) {
      bd = di;
      best = PRIMS[i].part;
    }
    d = smin(d, di, K_OF(i));
  }
  return { d: faceCarve(p, d), part: best };
}

const EYES = [v3(-FACE.eye.x, FACE.eye.y, FACE.eye.z), v3(FACE.eye.x, FACE.eye.y, FACE.eye.z)];
function faceCarve(p: V, d: number) {
  for (const e of EYES) {
    const socket = sdSphere(p, e, FACE.eye.socket);
    const k = 0.04;
    const h = Math.max(k - Math.abs(-socket - d), 0) / k;
    d = Math.max(d, -socket) + h * h * k * 0.25;
    // closed lids, a seam across each
    const lid = sdEll(p, v3(e.x, e.y - 0.005, e.z - FACE.eye.lidBack), f3(FACE.eye.lid));
    d = smin(d, lid, 0.02);
  }
  return d;
}
const K_OF = (i: number) => (i < 2 ? 0.14 : i < 9 ? 0.045 : 0.1);
const sd = (p: V) => {
  let d = 1e9;
  for (let i = 0; i < PRIMS.length; i++) d = smin(d, PRIMS[i].d(p), K_OF(i));
  return faceCarve(p, d);
};

export function childNormal(p: V) {
  const e = 0.002;
  const n = v3(
    sd(v3(p.x + e, p.y, p.z)) - sd(v3(p.x - e, p.y, p.z)),
    sd(v3(p.x, p.y + e, p.z)) - sd(v3(p.x, p.y - e, p.z)),
    sd(v3(p.x, p.y, p.z + e)) - sd(v3(p.x, p.y, p.z - e)),
  );
  return n.normalize();
}

/** the umbilical attachment point (front of the belly) */
export const NAVEL = v3(0.0, -0.18, 0.66);

export interface ChildSample {
  pos: Float32Array;
  nrm: Float32Array;
  part: Float32Array;
  line: Float32Array;
  count: number;
}

// the field baked on a 3D grid once, then sampled trilinearly by the slicer
const BB0 = v3(-0.95, -1.3, -0.8);
const BB1 = v3(0.95, 2.1, 1.25);
let GRID: { f: Float32Array; nx: number; ny: number; nz: number; h: number } | null = null;
function bakeGrid(h = 0.02) {
  if (GRID && GRID.h === h) return GRID;
  const nx = Math.ceil((BB1.x - BB0.x) / h) + 1;
  const ny = Math.ceil((BB1.y - BB0.y) / h) + 1;
  const nz = Math.ceil((BB1.z - BB0.z) / h) + 1;
  const f = new Float32Array(nx * ny * nz);
  const P = new THREE.Vector3();
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        P.set(BB0.x + i * h, BB0.y + j * h, BB0.z + k * h);
        f[(k * ny + j) * nx + i] = sd(P);
      }
  GRID = { f, nx, ny, nz, h };
  return GRID;
}
function gridSD(x: number, y: number, z: number) {
  const G = GRID!;
  const fx = (x - BB0.x) / G.h, fy = (y - BB0.y) / G.h, fz = (z - BB0.z) / G.h;
  if (fx < 0 || fy < 0 || fz < 0 || fx >= G.nx - 1 || fy >= G.ny - 1 || fz >= G.nz - 1) return 1;
  const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
  const tx = fx - i, ty = fy - j, tz = fz - k;
  const nx = G.nx, nxy = G.nx * G.ny, f = G.f;
  const o = k * nxy + j * nx + i;
  const c00 = f[o] + (f[o + 1] - f[o]) * tx;
  const c10 = f[o + nx] + (f[o + nx + 1] - f[o + nx]) * tx;
  const c01 = f[o + nxy] + (f[o + nxy + 1] - f[o + nxy]) * tx;
  const c11 = f[o + nxy + nx] + (f[o + nxy + nx + 1] - f[o + nxy + nx]) * tx;
  const c0 = c00 + (c10 - c00) * ty;
  const c1 = c01 + (c11 - c01) * ty;
  return c0 + (c1 - c0) * tz;
}

/**
 * Engraved contour points: slice the field with planes perpendicular to
 * `axis` every `spacing`, trace each slice with marching squares (cell
 * `cell`), and drop a point every `step` along the traced curves.
 */
export function sampleChild(opts: { spacing?: number; step?: number; cell?: number; axis?: V } = {}): ChildSample {
  const spacing = opts.spacing ?? 0.016;
  const step = opts.step ?? 0.0065;
  const cell = opts.cell ?? 0.016;
  bakeGrid();
  const axis = (opts.axis ?? v3(0.18, 1, 0.3)).clone().normalize();
  const u = new THREE.Vector3().crossVectors(axis, v3(0, 0, 1)).normalize();
  const w = new THREE.Vector3().crossVectors(axis, u).normalize();
  const half = 1.3;
  const n = Math.ceil((2 * half) / cell);
  const center = v3(0, 0.4, 0.22);
  const lo = -1.9;
  const hi = 1.9;
  const pos: number[] = [];
  const line: number[] = [];
  const f = new Float32Array((n + 1) * (n + 1));
  let li = 0;
  for (let hh = lo; hh <= hi; hh += spacing, li++) {
    const ox = center.x + axis.x * hh, oy = center.y + axis.y * hh, oz = center.z + axis.z * hh;
    let any = false;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const a = -half + i * cell;
        const b = -half + j * cell;
        const val = gridSD(ox + u.x * a + w.x * b, oy + u.y * a + w.y * b, oz + u.z * a + w.z * b);
        f[j * (n + 1) + i] = val;
        if (val < 0) any = true;
      }
    if (!any) continue;
    let acc = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const v00 = f[j * (n + 1) + i];
        const v10 = f[j * (n + 1) + i + 1];
        const v01 = f[(j + 1) * (n + 1) + i];
        const v11 = f[(j + 1) * (n + 1) + i + 1];
        const cs = (v00 < 0 ? 1 : 0) | (v10 < 0 ? 2 : 0) | (v11 < 0 ? 4 : 0) | (v01 < 0 ? 8 : 0);
        if (cs === 0 || cs === 15) continue;
        const e: number[] = [];
        const cross = (x0: number, y0: number, x1: number, y1: number, a0: number, a1: number) => {
          const t = a0 / (a0 - a1);
          e.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
        };
        if ((v00 < 0) !== (v10 < 0)) cross(i, j, i + 1, j, v00, v10);
        if ((v10 < 0) !== (v11 < 0)) cross(i + 1, j, i + 1, j + 1, v10, v11);
        if ((v11 < 0) !== (v01 < 0)) cross(i + 1, j + 1, i, j + 1, v11, v01);
        if ((v01 < 0) !== (v00 < 0)) cross(i, j + 1, i, j, v01, v00);
        for (let k = 0; k + 3 < e.length; k += 4) {
          const x0 = e[k], y0 = e[k + 1], x1 = e[k + 2], y1 = e[k + 3];
          const len = Math.hypot(x1 - x0, y1 - y0) * cell;
          let d = step - acc;
          while (d <= len) {
            const tt = d / Math.max(len, 1e-9);
            const a = -half + (x0 + (x1 - x0) * tt) * cell;
            const b = -half + (y0 + (y1 - y0) * tt) * cell;
            pos.push(ox + u.x * a + w.x * b, oy + u.y * a + w.y * b, oz + u.z * a + w.z * b);
            line.push(li);
            d += step;
          }
          acc = len - (d - step);
        }
      }
  }
  const count = pos.length / 3;
  const nrm = new Float32Array(count * 3);
  const part = new Float32Array(count);
  const P = new THREE.Vector3();
  const e = 0.012;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let nx = gridSD(x + e, y, z) - gridSD(x - e, y, z);
    let ny = gridSD(x, y + e, z) - gridSD(x, y - e, z);
    let nz = gridSD(x, y, z + e) - gridSD(x, y, z - e);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    nrm[i * 3] = nx; nrm[i * 3 + 1] = ny; nrm[i * 3 + 2] = nz;
    P.set(x, y, z);
    part[i] = childSDF(P).part;
  }
  return { pos: new Float32Array(pos), nrm, part, line: new Float32Array(line), count };
}
