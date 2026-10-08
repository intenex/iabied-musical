import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, torus, xform, smin, smax, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeSkin } from '../../heroes/qz-puppets-mesh.ts';
import { BI, FACE, LID, SOCKET, RIG, restJoints, type CharId, type HandPoseName, type V3 } from './rig.ts';

/**
 * DESIGNER TOY · THE SCULPTS. Pure (runs in Web Workers via worker.ts; no DOM).
 *
 * Each piece is a list of signed-distance primitives blended with smooth
 * unions, meshed once (block-sparse surface nets, every vertex projected onto
 * the surface, normals from the field gradient), with ambient occlusion baked
 * per vertex from the field (a crevice darkens like a seam between vinyl
 * parts). Skinned pieces bake 4 bone weights from the per-bone primitive
 * distances. Separate pieces per material, like a real vinyl toy: they meet
 * in crisp seams instead of painted edges.
 *
 * PIECES (per character)
 *   head                 skin: cranium, cheeks, chin, nose, ears, eye sockets   (head space, rigid)
 *   hair                 sculpted shell + knot / quiff                          (head space, rigid)
 *   neck                 skin                                                   (figure space, rigid on the neck bone)
 *   top                  the inner shirt                                        (figure space, skinned)
 *   outer                cardigan / overshirt with sleeves                      (figure space, skinned)
 *   arms                 forearm skin below rolled sleeves (Felix)              (figure space, skinned)
 *   legs, shoes          seated                                                 (figure space, rigid on the hips)
 *   hand:<pose>          a right hand per pose (HAND_POSES)                     (hand space, rigid; the left is mirrored)
 *   lidU, lidD, lash     the left eye's lids                                    (eye space; the right is mirrored)
 *   brow                 the left brow                                          (brow space; mirrored)
 *   button               one cardigan button                                    (local)
 */

export interface GeoData {
  attrs: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
  ms: number;
}

const BIG: [V3, V3] = [
  [-3, -3, -3],
  [3, 3, 3],
];
const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = BIG): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix01 = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
const nrm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const addv = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];

/** the front surface z of a field at (x, y), marching in from z0 */
export function frontZ(f: (x: number, y: number, z: number) => number, x: number, y: number, z0 = 0.4, zMin = -0.3) {
  let z = z0;
  for (let i = 0; i < 500; i++) {
    const d = f(x, y, z);
    if (d < 0.00002) break;
    z -= Math.max(0.00004, d * 0.8);
    if (z < zMin) return zMin;
  }
  return z;
}
/** the surface along a ray from p0 in direction dir (first hit), or null */
function hitAlong(f: (x: number, y: number, z: number) => number, p0: V3, dir: V3, maxT = 0.5): V3 | null {
  let t = 0;
  for (let i = 0; i < 500; i++) {
    const p = addv(p0, dir, t);
    const d = f(p[0], p[1], p[2]);
    if (d < 0.00002) return p;
    t += Math.max(0.00004, d * 0.8);
    if (t > maxT) return null;
  }
  return null;
}

// ====================================================================== the head
/** the bare head (no nose, ears or sockets): the field hair and anchors are found on */
function headBase(id: CharId) {
  const F = FACE[id];
  const T = new Tagged([-0.2, -0.08, -0.2], [0.2, 0.34, 0.22], 0.02);
  T.add(ellipsoid(F.cranium.c, F.cranium.r), BI.head, 0, 0);
  T.add(ellipsoid(F.jaw.c, F.jaw.r), BI.head, F.jaw.k, 0);
  T.add(ellipsoid(F.chin.c, F.chin.r), BI.head, F.chin.k, 0);
  T.add(ellipsoid(F.cheek.c, F.cheek.r), BI.head, F.cheek.k, 0);
  T.add(ellipsoid(mirX(F.cheek.c), F.cheek.r), BI.head, F.cheek.k, 0);
  return T;
}

/**
 * the bare head as a plain smooth union of its ellipsoids (no culling): exact enough far from the
 * surface to grow hair from (the Sculpt's far-field fallback is a box distance, which turns an
 * offset surface into flat slabs at the boxes' faces)
 */
function headExact(id: CharId): (x: number, y: number, z: number) => number {
  const F = FACE[id];
  const parts: [SDF, number][] = [
    [ellipsoid(F.cranium.c, F.cranium.r), 0],
    [ellipsoid(F.jaw.c, F.jaw.r), F.jaw.k],
    [ellipsoid(F.chin.c, F.chin.r), F.chin.k],
    [ellipsoid(F.cheek.c, F.cheek.r), F.cheek.k],
    [ellipsoid(mirX(F.cheek.c), F.cheek.r), F.cheek.k],
  ];
  return (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i][0](x, y, z), parts[i][1]);
    return d;
  };
}

export interface FaceAnchors {
  /** left eye centre (head space), its rest yaw (splay) */
  eyeL: V3;
  /** left brow pivot on the face, the face normal's yaw and pitch there */
  browL: V3;
  browYaw: number;
  browPitch: number;
  /** nose tip, mouth centre on the face */
  nose: V3;
  mouth: V3;
  /** the front of the face at the mouth: z of the surface as a function of x is close to mouth z - x²/(2·curve) */
  mouthCurve: number;
}
const anchorCache = new Map<CharId, FaceAnchors>();
export function faceAnchors(id: CharId): FaceAnchors {
  const hit = anchorCache.get(id);
  if (hit) return hit;
  const F = FACE[id];
  const base = headExact(id);
  const ez = frontZ(base, F.eye.x, F.eye.y);
  const eyeL: V3 = [F.eye.x, F.eye.y, ez + F.eye.proud * F.eye.r - F.eye.r];
  const bz = frontZ(base, F.brow.x, F.brow.y);
  const e = 0.002;
  const gx = (base(F.brow.x + e, F.brow.y, bz) - base(F.brow.x - e, F.brow.y, bz)) / (2 * e);
  const gy = (base(F.brow.x, F.brow.y + e, bz) - base(F.brow.x, F.brow.y - e, bz)) / (2 * e);
  const gz = (base(F.brow.x, F.brow.y, bz + e) - base(F.brow.x, F.brow.y, bz - e)) / (2 * e);
  const browYaw = Math.atan2(gx, gz);
  const browPitch = -Math.atan2(gy, Math.hypot(gx, gz));
  const nz = frontZ(base, 0, F.nose.y);
  const nose: V3 = [0, F.nose.y + F.nose.lift, nz + F.nose.r[2] * 0.25];
  const mz = frontZ(base, 0, F.mouth.y);
  const mz2 = frontZ(base, 0.02, F.mouth.y);
  const curve = (0.02 * 0.02) / Math.max(1e-4, 2 * (mz - mz2));
  const a: FaceAnchors = { eyeL, browL: [F.brow.x, F.brow.y, bz], browYaw, browPitch, nose, mouth: [0, F.mouth.y, mz], mouthCurve: curve };
  anchorCache.set(id, a);
  return a;
}

function headSculpt(id: CharId) {
  const F = FACE[id];
  const A = faceAnchors(id);
  const T = headBase(id);
  // the muzzle: a soft fullness round the mouth so the lips have something to sit on
  T.add(ellipsoid([0, F.mouth.y + 0.006, A.mouth[2] - 0.016], [0.034, 0.024, 0.02]), BI.head, 0.022, 0);
  // the nose: a small rounded button
  T.add(ellipsoid(A.nose, F.nose.r), BI.head, F.nose.k, 0);
  // ears: a rounded C, the bowl carved out, turned a little forward
  for (const s of [1, -1]) {
    const c: V3 = [F.ear.c[0] * s, F.ear.c[1], F.ear.c[2]];
    const m = M4().makeTranslation(...c).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
    T.add(xform(ellipsoid([0, 0, 0], F.ear.r), m), BI.head, 0.01, 0);
    const m2 = M4().makeTranslation(c[0] + 0.009 * s, c[1] + 0.001, c[2] + 0.002).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
    T.sub(xform(ellipsoid([0, 0, 0], [F.ear.r[0] * 0.5, F.ear.r[1] * 0.55, F.ear.r[2] * 0.5]), m2), 0.005);
  }
  // the top of the neck grows out of the jaw (the neck piece below meets it inside the collar)
  const nr = BODY[id].neckR;
  T.add(cone([0, -0.06, -0.018], [0, 0.04, -0.01], nr, nr * 0.97), BI.head, 0.035, 0);
  // no sockets: the eyeballs stand proud of the face and thin lid shells hug them
  void SOCKET;
  return T;
}

// ====================================================================== hair
const HAIR_OFF = 0.0105;

function hairJune(): Tagged {
  const F = FACE.june;
  const base = headExact('june');
  const C = F.cranium.c;
  // everything is pulled up and back into a loose knot on the crown
  const B = nrm([0, 0.96, -0.3]);
  const E1: V3 = [1, 0, 0];
  const E2: V3 = [B[1] * E1[2] - B[2] * E1[1], B[2] * E1[0] - B[0] * E1[2], B[0] * E1[1] - B[1] * E1[0]];
  const bunC = addv(C, B, 0.172);
  const T = new Tagged([-0.2, -0.05, -0.22], [0.2, 0.46, 0.2], 0.03);
  // the cap: the head grown outward above a designed hairline (an arch, the temples swept clear),
  // big locks as grooves running up into the knot
  const cap = sdf(
    (x, y, z) => {
      const px = x - C[0], py = y - C[1], pz = z - C[2];
      const th = Math.atan2(x, z + 0.02);
      const at = Math.abs(th);
      const hl = 0.098 + 0.098 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.32) ** 2)) + 0.026 * Math.exp(-(((at - 0.72) / 0.24) ** 2));
      const mask = hl - y;
      const a = px * E1[0] + py * E1[1] + pz * E1[2];
      const b = px * E2[0] + py * E2[1] + pz * E2[2];
      const phi = Math.atan2(a, b);
      const ax = px * B[0] + py * B[1] + pz * B[2];
      const pole = ss(0.07, 0.13, ax);
      const g = Math.pow(0.5 + 0.5 * Math.cos(phi * 13 + 0.4), 2) * 0.0036 * (1 - pole);
      // the hair thins to a fine edge at the hairline (no helmet ledge)
      const edge = 0.25 + 0.75 * ss(0.0, 0.03, y - hl);
      const thick = (HAIR_OFF + 0.003 * ss(0.14, 0.26, y)) * edge - g * edge;
      return smax(base(x, y, z) - thick, mask, 0.004);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.33, 0.17],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the knot: a fat twisted torus on the crown, its twist grooved, a dome in the middle
  const mBun = M4().makeTranslation(...bunC).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...B))));
  const bun = sdf(
    (x, y, z) => {
      const R = 0.04, r = 0.034;
      const q = Math.hypot(x, z) - R;
      const ang = Math.atan2(z, x);
      const tube = Math.atan2(y, q);
      const groove = Math.pow(0.5 + 0.5 * Math.cos(3 * ang + 2 * tube), 4) * 0.0045;
      return Math.hypot(q, y * 1.1) - r + groove;
    },
    [
      [-0.08, -0.045, -0.08],
      [0.08, 0.045, 0.08],
    ],
  );
  T.add(xform(bun, mBun), 0, 0.014, 0);
  T.add(xform(sphere([0, 0.016, 0], 0.034), mBun), 0, 0.012, 0);
  // two loose loops slipping out of the knot, and the tail end (it is 1 a.m.)
  T.add(xform(chain([[0.04, -0.006, 0.03], [0.068, -0.004, 0.044], [0.082, -0.016, 0.018], [0.062, -0.022, -0.01]], [0.013, 0.0135, 0.012, 0.01], 0.008), mBun), 0, 0.012, 0);
  T.add(xform(chain([[-0.045, -0.004, -0.03], [-0.072, 0.006, -0.046], [-0.086, 0.004, -0.03]], [0.012, 0.01, 0.0065], 0.006), mBun), 0, 0.01, 0);
  return T;
}

function hairFelix(): Tagged {
  const F = FACE.felix;
  const base = headExact('felix');
  const T = new Tagged([-0.2, -0.05, -0.2], [0.2, 0.4, 0.22], 0.03);
  void F;
  // short at the sides, a side part on his left, the top swept up and over to his right into a soft quiff
  const cap = sdf(
    (x, y, z) => {
      const th = Math.atan2(x, z + 0.02);
      const at = Math.abs(th);
      const hl = 0.096 + 0.104 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + 0.012 * Math.exp(-(((at - 0.7) / 0.22) ** 2));
      const mask = hl - y;
      const sweep = x + 0.3 * (z - 0.1);
      const g = Math.pow(0.5 + 0.5 * Math.cos(sweep * 120), 2) * 0.004 * ss(0.15, 0.22, y);
      const part = 0.005 * Math.exp(-(((x - 0.05) / 0.0045) ** 2)) * ss(-0.02, 0.08, z) * ss(0.2, 0.25, y);
      const quiff = 0.014 * ss(0.19, 0.29, y) * ss(-0.02, 0.13, z) * (1 - ss(0.025, 0.075, x));
      const vol = 0.006 + 0.009 * ss(0.15, 0.27, y) + quiff;
      // sides and back thin out to the hairline; the front keeps a soft edge under the quiff
      const edge = mix01(0.3 + 0.7 * ss(0.0, 0.025, y - hl), 1, ss(0.05, 0.11, z) * ss(0.19, 0.23, y));
      return smax(base(x, y, z) - (vol - g - part) * edge, mask, 0.005);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.34, 0.18],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the quiff: one big smooth lock rising off the part and rolling over to his right, melted into the cap
  T.add(
    chain(
      [
        [0.05, 0.252, 0.092],
        [0.012, 0.274, 0.1],
        [-0.035, 0.282, 0.088],
        [-0.075, 0.268, 0.05],
      ],
      [0.016, 0.022, 0.02, 0.012],
      0.01,
    ),
    0,
    0.03,
    0,
  );
  return T;
}

// ====================================================================== bodies
interface BodySpec {
  pelvis: V3;
  waist: V3;
  chest: V3;
  shoulderR: number;
  neckR: number;
}
const BODY: Record<CharId, BodySpec> = {
  june: { pelvis: [0.12, 0.074, 0.094], waist: [0.1, 0.08, 0.076], chest: [0.116, 0.098, 0.078], shoulderR: 0.04, neckR: 0.039 },
  felix: { pelvis: [0.124, 0.074, 0.096], waist: [0.11, 0.08, 0.08], chest: [0.13, 0.102, 0.085], shoulderR: 0.044, neckR: 0.043 },
};

/** the torso's primitives grown by `off` (skinned to hips / spine / chest / the upper arms at the shoulders) */
function addTorso(T: Tagged, id: CharId, off: number) {
  const B = BODY[id];
  const J = restJoints(id);
  const g = (r: V3): V3 => [r[0] + off, r[1] + off, r[2] + off];
  T.add(ellipsoid([0, 0.06, -0.01], g(B.pelvis)), BI.hips, 0, 0);
  T.add(ellipsoid([0, 0.155, -0.012], g(B.waist)), BI.spine, 0.07, 0);
  T.add(ellipsoid([0, 0.262, -0.008], g(B.chest)), BI.chest, 0.07, 0);
  T.add(cone([-0.085, 0.322, -0.014], [0.085, 0.322, -0.014], 0.05 + off, 0.05 + off), BI.chest, 0.05, 0);
  for (const s of ['L', 'R'] as const) {
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    T.add(sphere(sh, B.shoulderR + off), s === 'L' ? BI.upperL : BI.upperR, 0.05, 0);
  }
}

/** a sleeve along the rest arm: shoulder → elbow → `endF` of the way down the forearm (+ past the wrist when > 1) */
function addSleeve(T: Tagged, id: CharId, side: 'L' | 'R', r0: number, r1: number, r2: number, endF: number) {
  const J = restJoints(id);
  const sh = J[side === 'L' ? 'upperL' : 'upperR'];
  const el = J[side === 'L' ? 'foreL' : 'foreR'];
  const wr = J[side === 'L' ? 'handL' : 'handR'];
  const end: V3 = addv(el, [wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]], endF);
  T.add(cone(sh, el, r0, r1), side === 'L' ? BI.upperL : BI.upperR, 0.03, 0);
  T.add(cone(el, end, r1, r2), side === 'L' ? BI.foreL : BI.foreR, 0.02, 0);
  return { el, end, dir: nrm([wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]]) };
}

/** a skinned wrapper: Tagged with a whole-piece post field (cuts, openings) */
function post(T: Tagged, f: (d: number, x: number, y: number, z: number) => number): SDF {
  const e = T.eval;
  return sdf((x, y, z) => f(e(x, y, z), x, y, z), [T.S.min, T.S.max]);
}

function bodyBounds(): [V3, V3] {
  return [
    [-0.3, -0.06, -0.2],
    [0.3, 0.46, 0.34],
  ];
}

interface Skinned {
  T: Tagged;
  f: SDF;
  /** per-vertex knit attribute (mask, phase) */
  knit?: (x: number, y: number, z: number) => [number, number];
  cell: number;
  ao?: SDF;
}

function topPiece(id: CharId): Skinned {
  const [mn, mx] = bodyBounds();
  const T = new Tagged(mn, mx, 0.02);
  addTorso(T, id, 0);
  const neckY = id === 'june' ? 0.392 : 0.4;
  const neckR = id === 'june' ? 0.058 : 0.052;
  const f = post(T, (d, x, y, z) => smax(d, -(Math.hypot(x, (y - neckY) * 1.15, (z - 0.012) * 1.2) - neckR), 0.008));
  return { T, f, cell: 0.003 };
}

function outerPiece(id: CharId): Skinned {
  const [mn, mx] = bodyBounds();
  const T = new Tagged(mn, mx, 0.03);
  const J = restJoints(id);
  if (id === 'june') {
    // the oversized cardigan: the torso grown, wide sleeves past the wrists (sweater paws)
    addTorso(T, id, 0.017);
    const cuffs: { end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) cuffs.push(addSleeve(T, id, s, 0.056, 0.05, 0.043, 1.1));
    const torsoF = T.eval;
    // the open front: a V from the neck to the waist
    const openW = (y: number) => 0.01 + 0.07 * ss(0.06, 0.37, y);
    const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.03 - z);
    // the shawl collar: a thick knit roll along both edges of the V and round the back of the neck
    const collarPts = (s: number): V3[] => {
      const ys = [0.04, 0.12, 0.2, 0.27, 0.33, 0.37];
      return ys.map((y) => {
        const x = (openW(y) + 0.012) * s;
        const z = frontZ(torsoF, x, y, 0.3, -0.1);
        return [x, y, z - 0.002] as V3;
      });
    };
    const rolls: SDF[] = [];
    for (const s of [1, -1]) {
      const p = collarPts(s);
      p.push([0.06 * s, 0.4, -0.01], [0.0, 0.41, -0.05]);
      rolls.push(chain(p, [0.011, 0.013, 0.015, 0.017, 0.019, 0.02, 0.021, 0.021], 0.008));
    }
    // cuff openings: hollow the sleeve ends so the hands come out of them
    const hollows = cuffs.map((c) => cone(addv(c.end, c.dir, -0.03), addv(c.end, c.dir, 0.02), 0.027, 0.03));
    const f = sdf(
      (x, y, z) => {
        let d = torsoF(x, y, z);
        d = smax(d, -opening(x, y, z), 0.006);
        for (const r of rolls) d = smin(d, r(x, y, z), 0.008);
        for (const h of hollows) d = smax(d, -h(x, y, z), 0.004);
        d = smax(d, -(y + 0.004), 0.004); // sits on the seat
        return d;
      },
      [mn, mx],
    );
    // rolls are on the chest bone
    for (const r of rolls) {
      T.S.prims.push({ f: r, bone: BI.chest, k: 0.008, sub: false, bb: r.bb! });
      T.tags.push(0);
      T.bias.push(0);
    }
    const knit = (x: number, y: number, z: number): [number, number] => {
      // ribbed cuffs (ribs along the forearm) and a ribbed hem, with soft edges (a smooth per-vertex mask
      // interpolates cleanly; a stepped one draws the mesh's sawtooth); the body is a chunky knit (shader)
      for (const c of cuffs) {
        const dx = x - c.end[0], dy = y - c.end[1], dz = z - c.end[2];
        const along = dx * c.dir[0] + dy * c.dir[1] + dz * c.dir[2];
        const m = ss(-0.03, -0.022, along) * (1 - ss(0.008, 0.014, along));
        if (m > 0) {
          const px = dx - c.dir[0] * along, py = dy - c.dir[1] * along, pz = dz - c.dir[2] * along;
          const ang = Math.atan2(py, px * Math.sign(c.dir[2] || 1) + pz * 0.2);
          return [m, (ang / (Math.PI * 2)) * 30];
        }
      }
      return [1 - ss(0.022, 0.034, y), x / 0.0062];
    };
    return { T, f, knit, cell: 0.003 };
  }
  // Felix: an open overshirt over the T-shirt, sleeves rolled to the forearm
  addTorso(T, id, 0.012);
  const cuffs: { end: V3; dir: V3 }[] = [];
  for (const s of ['L', 'R'] as const) cuffs.push(addSleeve(T, id, s, 0.058, 0.05, 0.046, 0.3));
  const torsoF = T.eval;
  const openW = (y: number) => 0.035 + 0.035 * ss(0.12, 0.36, y);
  const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.03 - z);
  // rolled cuffs: a fat band round each sleeve end
  const rolls = cuffs.map((c) => {
    const m = M4().makeTranslation(...addv(c.end, c.dir, -0.006)).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...c.dir))));
    return xform(sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - 0.046, y * 0.7) - 0.0105, [[-0.07, -0.03, -0.07], [0.07, 0.03, 0.07]]), m);
  });
  const hollows = cuffs.map((c) => cone(addv(c.end, c.dir, -0.04), addv(c.end, c.dir, 0.03), 0.034, 0.036));
  // the collar: a band round the back of the neck, its points lying on the chest
  const collar: SDF[] = [];
  for (const s of [1, -1]) {
    const yA = 0.3, yB = 0.345;
    const xA = (openW(yA) + 0.006) * s, xB = (openW(yB) + 0.022) * s;
    const zA = frontZ(torsoF, xA, yA, 0.3, -0.1);
    const zB = frontZ(torsoF, xB, yB, 0.3, -0.1);
    collar.push(chain([[xA, yA, zA + 0.002], [xB, yB, zB + 0.002], [0.074 * s, 0.385, -0.0], [0.04 * s, 0.405, -0.045], [0, 0.41, -0.055]], [0.006, 0.011, 0.013, 0.013, 0.013], 0.006));
  }
  // a chest pocket on his left
  const pz = frontZ(torsoF, 0.062, 0.268, 0.3, -0.1);
  const pocket = box([0.062, 0.268, pz - 0.001], [0.024, 0.028, 0.0028], 0.0022, 0.32);
  const flap = box([0.062, 0.293, pz + 0.001], [0.026, 0.008, 0.003], 0.0022, 0.32);
  const f = sdf(
    (x, y, z) => {
      let d = torsoF(x, y, z);
      d = smax(d, -opening(x, y, z), 0.005);
      for (const c of collar) d = smin(d, c(x, y, z), 0.006);
      for (const r of rolls) d = smin(d, r(x, y, z), 0.006);
      for (const h of hollows) d = smax(d, -h(x, y, z), 0.004);
      d = smin(d, pocket(x, y, z), 0.002);
      d = smin(d, flap(x, y, z), 0.002);
      d = smax(d, -(y + 0.004), 0.004);
      return d;
    },
    [mn, mx],
  );
  for (const c of [...collar, pocket, flap]) {
    T.S.prims.push({ f: c, bone: BI.chest, k: 0.006, sub: false, bb: c.bb! });
    T.tags.push(0);
    T.bias.push(0);
  }
  rolls.forEach((r, i) => {
    T.S.prims.push({ f: r, bone: i === 0 ? BI.foreL : BI.foreR, k: 0.006, sub: false, bb: r.bb! });
    T.tags.push(0);
    T.bias.push(0);
  });
  void J;
  return { T, f, cell: 0.003 };
}

function armsPiece(id: CharId): Skinned {
  const [mn, mx] = bodyBounds();
  const T = new Tagged(mn, mx, 0.02);
  const J = restJoints(id);
  for (const s of ['L', 'R'] as const) {
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    const wr = J[s === 'L' ? 'handL' : 'handR'];
    const a = addv(el, [wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]], 0.15);
    const b = addv(el, [wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]], 1.02);
    T.add(cone(a, b, 0.03, 0.023), s === 'L' ? BI.foreL : BI.foreR, 0, 0);
  }
  return { T, f: T.eval, cell: 0.0024 };
}

// ====================================================================== legs, shoes, neck
function legsField(id: CharId): Tagged {
  const T = new Tagged([-0.25, -0.3, -0.15], [0.25, 0.15, 0.42], 0.02);
  const w = id === 'felix' ? 1.06 : 1;
  T.add(ellipsoid([0, 0.045, 0.01], [0.122 * w, 0.06, 0.092]), BI.hips, 0, 0);
  for (const s of [1, -1]) {
    const hip: V3 = [0.062 * s * w, 0.05, 0.02];
    const knee: V3 = [0.072 * s * w, 0.048, 0.25];
    const ankle: V3 = [0.076 * s * w, -0.225, 0.272];
    T.add(cone(hip, knee, 0.058 * w, 0.049 * w), BI.hips, 0.03, 0);
    T.add(cone(knee, ankle, 0.046 * w, 0.036 * w), BI.hips, 0.02, 0);
  }
  return T;
}
function shoesField(id: CharId, part: 'upper' | 'sole'): Tagged {
  const T = new Tagged([-0.25, -0.3, 0.1], [0.25, -0.1, 0.45], 0.02);
  const w = id === 'felix' ? 1.06 : 1;
  for (const s of [1, -1]) {
    const x = 0.078 * s * w;
    // a soft sneaker: a rounded upper on a slab sole (two parts, two colours)
    if (part === 'upper') T.add(chain([[x, -0.236, 0.262], [x, -0.243, 0.32], [x + 0.004 * s, -0.249, 0.37]], [0.033, 0.03, 0.025], 0.01), BI.hips, 0, 0);
    else T.add(box([x, -0.262, 0.318], [0.036, 0.0075, 0.078], 0.007), BI.hips, 0, 0);
  }
  return T;
}
function neckField(id: CharId): Tagged {
  const T = new Tagged([-0.1, 0.3, -0.1], [0.1, 0.5, 0.1], 0.01);
  const r = BODY[id].neckR;
  T.add(cone([0, 0.32, -0.022], [0, 0.4, -0.019], r * 1.22, r), BI.neck, 0, 0);
  return T;
}

// ====================================================================== hands (right hand, hand space)
interface HandPoseDef {
  /** proximal, distal curl (rad) per finger: index, middle, ring */
  curl: [number, number][];
  spread: number;
  /** thumb: base direction, then bend */
  thumbDir: V3;
  thumbBend: number;
}
const HANDS: Record<HandPoseName, HandPoseDef> = {
  rest: { curl: [[0.38, 0.42], [0.46, 0.5], [0.55, 0.58]], spread: 0.06, thumbDir: [0.5, -0.4, 0.78], thumbBend: 0.3 },
  hold: { curl: [[0.7, 0.75], [1.1, 1.0], [1.3, 1.1]], spread: 0.0, thumbDir: [0.38, 0.04, 1], thumbBend: 0.12 },
  point: { curl: [[0.02, 0.02], [1.45, 1.35], [1.5, 1.35]], spread: 0.0, thumbDir: [-0.15, -0.55, 0.85], thumbBend: 0.6 },
  open: { curl: [[0.08, 0.08], [0.06, 0.06], [0.08, 0.08]], spread: 0.16, thumbDir: [0.85, -0.1, 0.5], thumbBend: 0.05 },
  mug: { curl: [[1.05, 0.9], [1.15, 0.95], [1.25, 1.0]], spread: 0.0, thumbDir: [0.3, 0.1, 1], thumbBend: 0.2 },
};

function rotX(v: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function rotY(v: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

function handField(pose: HandPoseName): Tagged {
  const P = HANDS[pose];
  const T = new Tagged([-0.06, -0.06, -0.05], [0.06, 0.06, 0.14], 0.01);
  // the wrist (reaches up into the sleeve) and a soft rounded palm
  T.add(cone([0, 0.001, -0.032], [0, 0, 0.01], 0.019, 0.0195), 0, 0, 0);
  T.add(box([0, 0, 0.03], [0.021, 0.0105, 0.024], 0.0098), 0, 0.012, 0);
  T.add(ellipsoid([0.002, 0.002, 0.028], [0.023, 0.0125, 0.028]), 0, 0.01, 0);
  // three chunky fingers: index (thumb side, +x), middle, ring
  const xs = [0.0132, 0, -0.0132];
  const lens: [number, number][] = [[0.02, 0.018], [0.022, 0.019], [0.019, 0.016]];
  for (let i = 0; i < 3; i++) {
    const [c1, c2] = P.curl[i];
    const yaw = (1 - i) * P.spread;
    const base: V3 = [xs[i], 0.001, 0.05 - (i === 2 ? 0.003 : 0)];
    const d1 = rotY(rotX([0, 0, 1], c1), yaw);
    const k1 = addv(base, d1, lens[i][0]);
    const d2 = rotY(rotX([0, 0, 1], c1 + c2), yaw);
    const tip = addv(k1, d2, lens[i][1]);
    T.add(chain([addv(base, d1, -0.006), k1, tip], [0.0079, 0.0076, 0.007], 0.003), 0, 0.006, 0);
  }
  // the thumb: from the heel of the palm, two segments
  const tb: V3 = [0.017, -0.004, 0.014];
  const td = nrm(P.thumbDir);
  const k1 = addv(tb, td, 0.02);
  const bendAxisDir = nrm(rotX(td, P.thumbBend));
  const tip = addv(k1, [bendAxisDir[0] * 0.8 - 0.2 * P.thumbBend, bendAxisDir[1], bendAxisDir[2]], 0.017);
  T.add(chain([tb, k1, tip], [0.0095, 0.0086, 0.0078], 0.004), 0, 0.008, 0);
  return T;
}

// ====================================================================== the eyes' lids, lashes, brows
function lidField(id: CharId, which: 'U' | 'D'): Tagged {
  const r = FACE[id].eye.r;
  const li = which === 'U' ? LID.inner : LID.lowerInner;
  const lo = which === 'U' ? LID.outer : LID.lowerOuter;
  const rm = ((li + lo) / 2) * r;
  const ht = ((lo - li) / 2) * r;
  const T = new Tagged([-0.05, -0.05, -0.05], [0.05, 0.05, 0.05], 0.004);
  const s = which === 'U' ? 1 : -1;
  T.add(
    sdf(
      (x, y, z) => {
        const shell = Math.abs(Math.hypot(x, y, z) - rm) - ht;
        const half = -s * y; // keep the upper (lower) half
        const back = -(z + 0.45 * r);
        return smax(smax(shell, half, ht * 0.9), back, 0.003);
      },
      [
        [-r * 1.3, -r * 1.3, -r * 1.3],
        [r * 1.3, r * 1.3, r * 1.3],
      ],
    ),
    0,
    0,
    0,
  );
  return T;
}
/** the lash line along the upper lid's edge (and June's small wing at the outer corner) */
function lashField(id: CharId): Tagged {
  const F = FACE[id];
  const r = F.eye.r;
  const R = LID.outer * r - 0.0004;
  const tube = id === 'june' ? 0.0013 : 0.0009;
  const T = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.06], 0.004);
  T.add(
    sdf(
      (x, y, z) => {
        const q = Math.hypot(x, z) - R;
        const d = Math.hypot(q, y + tube * 0.4) - tube;
        // only along the open edge: the ends stop short of the corners (no tails over the face)
        return smax(smax(d, -(z + 0.1 * r), 0.002), Math.abs(x) - R * 0.9, 0.001);
      },
      [
        [-R - 0.01, -0.01, -R - 0.01],
        [R + 0.01, 0.01, R + 0.01],
      ],
    ),
    0,
    0,
    0,
  );
  if (F.wing) {
    const a = 0.25;
    const p0: V3 = [Math.cos(a) * R, 0.0, Math.sin(a) * R];
    const p1: V3 = [Math.cos(a) * R + 0.009, 0.0045, Math.sin(a) * R - 0.006];
    T.add(cone(p0, p1, tube * 1.05, 0.0004), 0, 0.002, 0);
  }
  return T;
}
function browField(id: CharId): Tagged {
  const F = FACE[id].brow;
  const T = new Tagged([-0.05, -0.03, -0.03], [0.05, 0.03, 0.03], 0.004);
  const pts: V3[] = [];
  const rad: number[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1); // inner → outer
    const x = (u - 0.5) * F.len;
    const y = F.arch * (1 - (2 * u - 1) ** 2) + F.tilt * x;
    const z = -(x * x) / (2 * 0.12);
    pts.push([x, y, z]);
    rad.push(F.th * (1 - 0.45 * u) * (u < 0.15 ? 0.85 + u : 1));
  }
  const flat = M4().makeScale(1, 1, 0.55);
  T.add(xform(chain(pts, rad, 0.006), flat), 0, 0, 0);
  return T;
}

// ====================================================================== meshing
function toGeoData(g: THREE.BufferGeometry, ms: number): GeoData {
  const attrs: GeoData['attrs'] = {};
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute;
    attrs[name] = { array: a.array as Float32Array | Uint16Array, itemSize: a.itemSize };
  }
  const idx = g.getIndex()!.array as Uint32Array | Uint16Array;
  return { attrs, index: idx, ms };
}

function meshRigid(T: Tagged | SDF, cell: number, aoReach: number, aoStr: number, aoField?: SDF, bb?: [V3, V3]) {
  const f = T instanceof Tagged ? T.eval : T;
  const box = bb ?? (T instanceof Tagged ? ([T.S.min, T.S.max] as [V3, V3]) : BIG);
  const g = meshSparse(f, box[0], box[1], cell);
  bakeAO(g, aoField ?? f, aoReach, aoStr, 0.25);
  return g;
}

function meshSkinned(S: Skinned, aoReach: number, aoStr: number) {
  const g = meshSparse(S.f, S.T.S.min, S.T.S.max, S.cell);
  bakeAO(g, S.ao ?? S.f, aoReach, aoStr, 0.3);
  bakeSkin(g, S.T, 13, 0.012);
  if (S.knit) {
    const P = g.getAttribute('position');
    const K = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) {
      const [m, ph] = S.knit(P.getX(i), P.getY(i), P.getZ(i));
      K[i * 2] = m;
      K[i * 2 + 1] = ph;
    }
    g.setAttribute('knit', new THREE.BufferAttribute(K, 2));
  }
  return g;
}

export const PIECES: Record<CharId, string[]> = {
  june: ['head', 'hair', 'neck', 'top', 'outer', 'legs', 'shoes', 'soles', 'lidU', 'lidD', 'lash', 'brow', 'hand:rest', 'hand:open', 'hand:mug', 'hand:point', 'hand:hold'],
  felix: ['head', 'hair', 'neck', 'top', 'outer', 'arms', 'legs', 'shoes', 'soles', 'lidU', 'lidD', 'lash', 'brow', 'hand:rest', 'hand:hold', 'hand:point', 'hand:open', 'hand:mug'],
};

/** build one piece (in a worker) */
export function buildPiece(id: CharId, piece: string): GeoData {
  const t0 = performance.now();
  let g: THREE.BufferGeometry;
  const [kind, arg] = piece.split(':');
  switch (kind) {
    case 'head': {
      const T = headSculpt(id);
      const hair = id === 'june' ? hairJune() : hairFelix();
      const hf = hair.eval;
      const hfield = T.eval;
      // the head's occlusion feels the hair (shadow under the hairline)
      g = meshRigid(T, 0.0017, 0.004, 0.55, sdf((x, y, z) => Math.min(hfield(x, y, z), hf(x, y, z))), [T.S.min, T.S.max]);
      break;
    }
    case 'hair': {
      const T = id === 'june' ? hairJune() : hairFelix();
      const hb = headExact(id);
      const hf = T.eval;
      g = meshRigid(T, 0.0019, 0.004, 0.6, sdf((x, y, z) => Math.min(hf(x, y, z), hb(x, y, z))), [T.S.min, T.S.max]);
      break;
    }
    case 'neck':
      g = meshRigid(neckField(id), 0.0024, 0.006, 0.4);
      break;
    case 'legs':
      g = meshRigid(legsField(id), 0.003, 0.008, 0.5);
      break;
    case 'shoes':
      g = meshRigid(shoesField(id, 'upper'), 0.0022, 0.004, 0.5);
      break;
    case 'soles':
      g = meshRigid(shoesField(id, 'sole'), 0.002, 0.003, 0.3);
      break;
    case 'top': {
      const S = topPiece(id);
      const outer = outerPiece(id).f;
      const self = S.f;
      S.ao = sdf((x, y, z) => Math.min(self(x, y, z), outer(x, y, z)));
      g = meshSkinned(S, 0.006, 0.8);
      break;
    }
    case 'outer':
      g = meshSkinned(outerPiece(id), 0.006, 0.5);
      break;
    case 'arms':
      g = meshSkinned(armsPiece(id), 0.005, 0.4);
      break;
    case 'hand':
      g = meshRigid(handField(arg as HandPoseName), 0.0014, 0.0025, 0.6);
      break;
    case 'lidU':
    case 'lidD':
      g = meshRigid(lidField(id, kind === 'lidU' ? 'U' : 'D'), 0.0009, 0.002, 0.3);
      break;
    case 'lash':
      g = meshRigid(lashField(id), 0.00045, 0.001, 0.1);
      break;
    case 'brow':
      g = meshRigid(browField(id), 0.0007, 0.002, 0.2);
      break;
    default:
      throw new Error(`unknown piece ${piece}`);
  }
  void RIG;
  return toGeoData(g, performance.now() - t0);
}

/** (look-dev tests) the raw fields */
export const _fields = { headBase, headSculpt, hairJune, hairFelix };
