import * as THREE from 'three';
import { ellipsoid, cone, chain, xform, smin, smax, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged } from '../../heroes/qz-puppets-mesh.ts';
import { BI, DIMS, FACE, LID, bindJoints, type CharId, type V3 } from './rig.ts';

/**
 * DESIGNER TOY · THE FACE'S SCULPTS. Pure (runs in Web Workers through sculpt.ts buildPiece; no DOM).
 *
 * The face's pieces as signed-distance fields, and how each is meshed (facePiece): sculpt.ts buildPiece hands every
 * piece named in FACE_PIECES here, with the meshing helpers it shares with the body (FaceCtx), and meshes the rest itself.
 *
 * PIECES (spaces: rig.ts header)
 *   head                 skin: skull, cheeks, chin, nose, ears, the top of the neck   (head space, rigid)
 *   neck                 skin                                                          (figure space, rigid on the neck bone)
 *   lidU, lidD, lash     the left eye's lids                                           (eye space; mirrored)
 *   brow                 the left brow                                                 (brow space; mirrored)
 *
 * faceAnchors(id): where the eyes, brows, nose and mouth sit on the sculpted head (head space), measured off headExact.
 */

/** the face's pieces (sculpt.ts buildPiece meshes these through facePiece) */
export const FACE_PIECES = ['head', 'neck', 'lidU', 'lidD', 'lash', 'brow'];

/** what facePiece borrows from sculpt.ts: its rigid mesher, a character's hair field (for the head's occlusion), and the hollows' occlusion by rays */
export interface FaceCtx {
  meshRigid: (T: Tagged | SDF, cell: number, aoReach: number, aoStr: number, aoField?: SDF, bb?: [V3, V3]) => THREE.BufferGeometry;
  hair: (id: CharId) => (x: number, y: number, z: number) => number;
  hollow: (px: number, py: number, pz: number, nx: number, ny: number, nz: number, f: SDF) => number;
}

const sdf = (f: (x: number, y: number, z: number) => number, bb: [V3, V3] = [[-3, -3, -3], [3, 3, 3]]): SDF => Object.assign(f, { bb });
const M4 = () => new THREE.Matrix4();
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];

/** the front surface z of a field at (x, y), marching in from z0 */
export function frontZ(f: (x: number, y: number, z: number) => number, x: number, y: number, z0 = 0.4, zMin = -0.3) {
  let z = z0;
  for (let i = 0; i < 600; i++) {
    const d = f(x, y, z);
    if (d < 0.00002) break;
    z -= Math.max(0.00004, d * 0.8);
    if (z < zMin) return zMin;
  }
  return z;
}

// ====================================================================== the head
/**
 * the bare head as a plain smooth union of its ellipsoids (no culling): exact enough far from the
 * surface to grow hair from (the Sculpt's far-field fallback is a box distance, which turns an
 * offset surface into flat slabs at the boxes' faces)
 */
export function headExact(id: CharId): (x: number, y: number, z: number) => number {
  const F = FACE[id];
  const parts: [SDF, number][] = [
    [ellipsoid(F.cranium.c, F.cranium.r), 0],
    [ellipsoid(F.jaw.c, F.jaw.r), F.jaw.k],
    [ellipsoid(F.chin.c, F.chin.r), F.chin.k],
    [ellipsoid(F.cheek.c, F.cheek.r), F.cheek.k],
    [ellipsoid(mirX(F.cheek.c), F.cheek.r), F.cheek.k],
  ];
  if (F.brow0) parts.push([ellipsoid(F.brow0.c, F.brow0.r), F.brow0.k]);
  return (x, y, z) => {
    let d = parts[0][0](x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i][0](x, y, z), parts[i][1]);
    return d;
  };
}

function headBase(id: CharId) {
  const F = FACE[id];
  const T = new Tagged([-0.2, -0.1, -0.2], [0.2, 0.34, 0.22], 0.02);
  T.add(ellipsoid(F.cranium.c, F.cranium.r), BI.head, 0, 0);
  T.add(ellipsoid(F.jaw.c, F.jaw.r), BI.head, F.jaw.k, 0);
  T.add(ellipsoid(F.chin.c, F.chin.r), BI.head, F.chin.k, 0);
  T.add(ellipsoid(F.cheek.c, F.cheek.r), BI.head, F.cheek.k, 0);
  T.add(ellipsoid(mirX(F.cheek.c), F.cheek.r), BI.head, F.cheek.k, 0);
  if (F.brow0) T.add(ellipsoid(F.brow0.c, F.brow0.r), BI.head, F.brow0.k, 0);
  return T;
}

export interface FaceAnchors {
  /** left eye centre (head space) */
  eyeL: V3;
  /** left brow pivot on the face, the face normal's yaw and pitch there */
  browL: V3;
  browYaw: number;
  browPitch: number;
  /** nose tip, mouth centre on the face */
  nose: V3;
  mouth: V3;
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

/** an ear's frame (s = 1 left, -1 right): at FACE.ear.c, turned a little forward */
export function earFrame(id: CharId, s: number) {
  const E = FACE[id].ear;
  return M4().makeTranslation(E.c[0] * s, E.c[1], E.c[2]).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
}

export function headSculpt(id: CharId) {
  const F = FACE[id];
  const A = faceAnchors(id);
  const T = headBase(id);
  // the muzzle: a soft fullness round the mouth so the lips have something to sit on
  T.add(ellipsoid([0, F.mouth.y + 0.006, A.mouth[2] - 0.016], [0.034, 0.024, 0.02]), BI.head, 0.022, 0);
  // the nose: a small rounded button (Okafor's a broader one with a soft bridge)
  T.add(ellipsoid(A.nose, F.nose.r), BI.head, F.nose.k, 0);
  if (id === 'okafor') T.add(cone([0, F.eye.y - 0.004, A.nose[2] - 0.022], [0, A.nose[1] + 0.006, A.nose[2] - 0.006], 0.008, 0.012), BI.head, 0.012, 0);
  // ears: a rounded C, the bowl carved out, turned a little forward
  for (const s of [1, -1]) {
    const c: V3 = [F.ear.c[0] * s, F.ear.c[1], F.ear.c[2]];
    const m = earFrame(id, s);
    T.add(xform(ellipsoid([0, 0, 0], F.ear.r), m), BI.head, 0.01, 0);
    const m2 = M4().makeTranslation(c[0] + 0.009 * s, c[1] + 0.001, c[2] + 0.002).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
    T.sub(xform(ellipsoid([0, 0, 0], [F.ear.r[0] * 0.5, F.ear.r[1] * 0.55, F.ear.r[2] * 0.5]), m2), 0.005);
  }
  // the top of the neck grows out of under the jaw (the neck piece below meets it inside the collar)
  // (no lower than the neck piece's top half: reaching 6 cm under the head's joint, its foot swung out through the back of
  // the shirt as the head turned, a two-lobed hole of skin under Felix's collar, 06 at 2.9 and 7.5 s)
  const nr = DIMS[id].neckR;
  T.add(cone([0, -0.04, -0.02], [0, 0.04, -0.01], nr * 1.03, nr), BI.head, 0.04, 0);
  return T;
}

// ---------------------------------------------------------------- neck (figure space, rigid on the neck bone)
export function neckField(id: CharId): Tagged {
  const d = DIMS[id];
  const J = bindJoints(id);
  const T = new Tagged([-0.12, J.chest[1], -0.12], [0.12, J.head[1] + 0.06, 0.12], 0.01);
  // ends inside the head's own neck stub (which is a touch wider at the top), so they never meet face to face
  // (no wider at its foot than the neck, and only 3 cm under the neck's joint: 1.2 times as wide 5 cm down into the chest, it
  // bulged out of Okafor's robe's open V as a long gourd of a throat, 10's OTS at 9.6 and 25.7 s (his pyjama collar rises
  // round its base, topPiece), and its foot swung out through the back of the shirt as the head turned, Felix in 06 at 2.9 s)
  const foot = { y: -0.03, r: 1.0 };
  T.add(cone([0, J.neck[1] + foot.y, -0.022], [0, J.head[1] - 0.005, -0.019], d.neckR * foot.r, d.neckR * 0.97), BI.neck, 0, 0);
  return T;
}

// ---------------------------------------------------------------- lids, lashes, brows
export function lidField(id: CharId, which: 'U' | 'D'): Tagged {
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
        const half = -s * y;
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
export function lashField(id: CharId): Tagged {
  const F = FACE[id];
  const r = F.eye.r;
  const R = LID.outer * r - 0.0004;
  const tube = F.lashTh;
  const T = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.06], 0.004);
  T.add(
    sdf(
      (x, y, z) => {
        const q = Math.hypot(x, z) - R;
        const d = Math.hypot(q, y + tube * 0.4) - tube;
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
export function browField(id: CharId): Tagged {
  const F = FACE[id].brow;
  const T = new Tagged([-0.05, -0.03, -0.03], [0.05, 0.03, 0.03], 0.004);
  const pts: V3[] = [];
  const rad: number[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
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

/** the ears' occlusion by rays (HOLLOW_AO) within EAR_AO.near of the ear's lobe, blended into the head's by EAR_AO.fade */
const EAR_AO = { near: 0.002, fade: 0.008 };
function earHollows(g: THREE.BufferGeometry, id: CharId, f: SDF, hollow: FaceCtx['hollow']) {
  const lobes = [1, -1].map((s) => xform(ellipsoid([0, 0, 0], FACE[id].ear.r), earFrame(id, s)));
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), A = g.getAttribute('ao') as THREE.BufferAttribute;
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const k = 1 - ss(EAR_AO.near, EAR_AO.fade, Math.min(lobes[0](x, y, z), lobes[1](x, y, z)));
    if (k <= 0) continue;
    const ao = hollow(x, y, z, N.getX(v), N.getY(v), N.getZ(v), f);
    A.setX(v, A.getX(v) + (ao - A.getX(v)) * k);
  }
}

// ====================================================================== meshing
/** mesh one of the face's pieces (null: not a face piece) */
export function facePiece(id: CharId, piece: string, ctx: FaceCtx): THREE.BufferGeometry | null {
  const { meshRigid } = ctx;
  switch (piece) {
    case 'head': {
      const T = headSculpt(id);
      const hf = ctx.hair(id);
      const hfield = T.eval;
      const aoF = sdf((x, y, z) => Math.min(hfield(x, y, z), hf(x, y, z)));
      const g = meshRigid(T, 0.0019, 0.004, 0.55, aoF, [T.S.min, T.S.max]);
      earHollows(g, id, aoF, ctx.hollow);
      return g;
    }
    case 'neck':
      return meshRigid(neckField(id), 0.0026, 0.006, 0.4);
    case 'lidU':
    case 'lidD':
      return meshRigid(lidField(id, piece === 'lidU' ? 'U' : 'D'), 0.0009, 0.002, 0.3);
    case 'lash':
      return meshRigid(lashField(id), 0.00045, 0.001, 0.1);
    case 'brow':
      return meshRigid(browField(id), 0.0007, 0.002, 0.2);
    default:
      return null;
  }
}
