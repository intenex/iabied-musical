import * as THREE from 'three';
import { sphere, ellipsoid, cone, chain, box, xform, smin, smax, type SDF } from '../../heroes/pieces-sculpt.ts';
import { Tagged, meshSparse, bakeAO, bakeSkin } from '../../heroes/qz-puppets-mesh.ts';
import { BI, DIMS, FACE, HAND, LID, NBONES, bindJoints, hipHeight, type BodyDims, type CharId, type V3 } from './rig.ts';

/**
 * DESIGNER TOY · THE SCULPTS. Pure (runs in Web Workers via worker.ts; no DOM).
 *
 * Each piece is a list of signed-distance primitives blended with smooth unions, meshed once
 * (block-sparse surface nets, every vertex projected onto the surface, normals from the field
 * gradient), with ambient occlusion baked per vertex from the field (a crevice darkens like the
 * seam between vinyl parts). Skinned pieces bake 4 bone weights from the per-bone primitive
 * distances (rig.ts BONES; the bind pose is rig.ts BIND). Separate pieces per material, like a real
 * vinyl toy: they meet in crisp seams instead of painted edges.
 *
 * PIECES (PIECES[id]; spaces: rig.ts header)
 *   head                 skin: skull, cheeks, chin, nose, ears, the top of the neck   (head space, rigid)
 *   hair                 sculpted shell + knot / quiff / puffs                         (head space, rigid)
 *   neck                 skin                                                          (figure space, rigid on the neck bone)
 *   top                  the inner shirt / sweater                                     (figure space, skinned)
 *   outer                cardigan / overshirt / bathrobe / skirt                       (figure space, skinned)
 *   legs                 trousers / pyjama legs / leggings                             (figure space, skinned)
 *   arms                 bare forearms (Felix)                                         (figure space, skinned)
 *   trim                 buttons, the robe's belt, a collar                            (figure space, skinned)
 *   shoe, sole           the left shoe (the right is mirrored)                         (foot space, rigid)
 *   lidU, lidD, lash     the left eye's lids                                           (eye space; mirrored)
 *   brow                 the left brow                                                 (brow space; mirrored)
 *   glasses, lens        Okafor's reading glasses on their cord                        (figure space, rigid on the chest)
 *   pack                 Ada's backpack                                                (figure space, rigid on the chest)
 *   hand                 one right hand for everyone, skinned to rig.ts HAND_BONES     (hand space; the left is mirrored)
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
const nrm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const addv = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const subv = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mirX = (p: V3): V3 => [-p[0], p[1], p[2]];
const g3 = (r: V3, o: number): V3 => [r[0] + o, r[1] + o, r[2] + o];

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
function headExact(id: CharId): (x: number, y: number, z: number) => number {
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
function earFrame(id: CharId, s: number) {
  const E = FACE[id].ear;
  return M4().makeTranslation(E.c[0] * s, E.c[1], E.c[2]).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.12, 0.42 * s, 0.1 * s)));
}

function headSculpt(id: CharId) {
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

// ====================================================================== hair (head space)
const HAIR_OFF = 0.0105;
/** azimuth round the head, 0 = straight ahead */
const az = (x: number, z: number) => Math.atan2(x, z + 0.02);

function hairJune(): Tagged {
  const F = FACE.june;
  const base = headExact('june');
  const C = F.cranium.c;
  // everything pulled up and back into a loose knot on the crown
  const B = nrm([0, 0.95, -0.32]);
  const E1: V3 = [1, 0, 0];
  const E2: V3 = [B[1] * E1[2] - B[2] * E1[1], B[2] * E1[0] - B[0] * E1[2], B[0] * E1[1] - B[1] * E1[0]];
  const bunC = addv(C, B, 0.168);
  const T = new Tagged([-0.2, -0.05, -0.22], [0.2, 0.46, 0.2], 0.03);
  // the cap: the head grown outward above a designed hairline: a side part on her left, the front
  // sweeping across to her right in one big soft lock (it frames the face; no bare dome), the rest
  // drawn back over the ears into the knot
  const PART = 0.042;
  const cap = sdf(
    (x, y, z) => {
      const px = x - C[0], py = y - C[1], pz = z - C[2];
      const th = az(x, z);
      const at = Math.abs(th);
      // the hairline: high at the part, lower toward her right temple where the sweep comes down
      const sweepDrop = 0.05 * ss(0.0, -0.75, th) * (1 - ss(-0.75, -1.2, th));
      const front = 0.236 - 0.05 * ss(0.05, 0.75, at) - sweepDrop + 0.008 * Math.exp(-(((x - PART) / 0.01) ** 2));
      // pulled back: the temples come down to the top of the ear, the hair wraps just over it (the ear is
      // at azimuth ~1.52, y 0.09–0.14), then drops behind it and covers the back of the head to the nape
      const hl =
        front +
        (0.15 - front) * ss(0.8, 1.25, at) +
        0.014 * Math.exp(-(((at - 1.52) / 0.2) ** 2)) +
        (0.065 - 0.15) * ss(1.72, 2.1, at) +
        (0.012 - 0.065) * ss(2.15, 2.8, at);
      const mask = hl - y;
      const a = px * E1[0] + py * E1[1] + pz * E1[2];
      const b = px * E2[0] + py * E2[1] + pz * E2[2];
      const phi = Math.atan2(a, b);
      const ax = px * B[0] + py * B[1] + pz * B[2];
      const pole = ss(0.07, 0.13, ax);
      const groove = Math.pow(0.5 + 0.5 * Math.cos(phi * 11 + 0.4), 2) * 0.003 * (1 - pole);
      // the sweep: extra volume across the front from the part to her right temple, rolling at its edge
      const sweep = 0.01 * ss(PART + 0.01, PART - 0.03, x) * ss(-0.135, -0.05, x) * ss(0.02, 0.09, z) * Math.exp(-(((y - hl - 0.03) / 0.035) ** 2));
      const partG = 0.004 * Math.exp(-(((x - PART) / 0.0045) ** 2)) * ss(0.0, 0.08, z) * ss(0.2, 0.26, y);
      const edge = 0.3 + 0.7 * ss(0.0, 0.02, y - hl);
      const thick = (HAIR_OFF + 0.003 * ss(0.14, 0.26, y) + sweep) * edge - (groove + partG) * edge;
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
      const groove = Math.pow(0.5 + 0.5 * Math.cos(3 * ang + 2 * tube), 3) * 0.0045;
      return Math.hypot(q, y * 1.1) - r + groove;
    },
    [
      [-0.08, -0.045, -0.08],
      [0.08, 0.045, 0.08],
    ],
  );
  T.add(xform(bun, mBun), 0, 0.014, 0);
  T.add(xform(sphere([0, 0.016, 0], 0.034), mBun), 0, 0.012, 0);
  // two loose loops slipping out of the knot (it is late)
  T.add(xform(chain([[0.04, -0.006, 0.03], [0.068, -0.004, 0.044], [0.082, -0.016, 0.018], [0.062, -0.022, -0.01]], [0.013, 0.0135, 0.012, 0.01], 0.008), mBun), 0, 0.012, 0);
  T.add(xform(chain([[-0.045, -0.004, -0.03], [-0.072, 0.006, -0.046], [-0.086, 0.004, -0.03]], [0.012, 0.01, 0.0065], 0.006), mBun), 0, 0.01, 0);
  return T;
}

function hairFelix(): Tagged {
  const base = headExact('felix');
  const T = new Tagged([-0.2, -0.05, -0.2], [0.2, 0.4, 0.22], 0.03);
  // short at the sides, a side part on his left, the top swept up and over to his right into a quiff
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      const hl = 0.1 + 0.118 * Math.cos(th) + 0.02 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.6) / 0.3) ** 2)) + 0.03 * Math.exp(-(((at - 0.62) / 0.2) ** 2));
      const mask = hl - y;
      const sweep = x + 0.3 * (z - 0.1);
      const g = Math.pow(0.5 + 0.5 * Math.cos(sweep * 120), 2) * 0.004 * ss(0.15, 0.22, y) * ss(0.006, 0.03, y - hl);
      const part = 0.005 * Math.exp(-(((x - 0.05) / 0.0045) ** 2)) * ss(-0.02, 0.08, z) * ss(0.2, 0.25, y);
      const quiff = 0.02 * ss(0.22, 0.3, y) * ss(-0.02, 0.13, z) * (1 - ss(0.025, 0.075, x));
      const vol = 0.006 + 0.009 * ss(0.15, 0.27, y) + quiff;
      const edge = 0.3 + 0.7 * ss(0.0, 0.025, y - hl) + 0.7 * ss(0.05, 0.11, z) * ss(0.19, 0.23, y);
      return smax(base(x, y, z) - (vol - g - part) * Math.min(1, edge), mask, 0.005);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.34, 0.18],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the quiff: one big smooth lock rising off the part and rolling over to his right
  T.add(
    chain(
      [
        [0.052, 0.258, 0.096],
        [0.014, 0.28, 0.102],
        [-0.034, 0.286, 0.084],
        [-0.078, 0.27, 0.044],
      ],
      [0.014, 0.02, 0.019, 0.011],
      0.012,
    ),
    0,
    0.04,
    0,
  );
  // sideburns
  for (const s of [1, -1]) T.add(cone([0.128 * s, 0.135, 0.036], [0.124 * s, 0.098, 0.05], 0.007, 0.004), 0, 0.008, 0);
  return T;
}

function hairOkafor(): Tagged {
  const base = headExact('okafor');
  const T = new Tagged([-0.2, -0.05, -0.2], [0.2, 0.36, 0.2], 0.02);
  // close-cropped grey, a high receding hairline, the crown thinned to a soft bald patch
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      // receded front, a deep M at the temples, down to mid-ear at the sides, low at the nape
      const k1 = ss(0.0, 0.75, at), k2 = ss(0.75, 1.6, at), k3 = ss(1.6, 3.0, at);
      const hl = 0.262 + (0.235 - 0.262) * k1 + (0.085 - 0.235) * k2 + (0.03 - 0.085) * k3;
      const crown = Math.hypot(x / 0.085, (z - 0.01) / 0.1);
      const bald = (1 - crown) * 0.03 * ss(0.2, 0.25, y) - (1 - ss(0.2, 0.25, y)) * 0.05; // > 0 on the bald top
      const mask = Math.max(hl - y, bald);
      const thick = 0.0045 * (0.4 + 0.6 * ss(0.0, 0.02, y - hl));
      return smax(base(x, y, z) - thick, mask, 0.004);
    },
    [
      [-0.16, -0.02, -0.16],
      [0.16, 0.31, 0.16],
    ],
  );
  T.add(cap, 0, 0, 0);
  return T;
}

function hairAda(): Tagged {
  const F = FACE.ada;
  const base = headExact('ada');
  const T = new Tagged([-0.22, -0.05, -0.2], [0.22, 0.42, 0.2], 0.03);
  const puff: V3[] = [
    [0.088, 0.268, -0.03],
    [-0.088, 0.268, -0.03],
  ];
  const cap = sdf(
    (x, y, z) => {
      const th = az(x, z);
      const at = Math.abs(th);
      const hl = 0.098 + 0.112 * Math.cos(th) + 0.018 * Math.cos(2 * th) + 0.05 * Math.exp(-(((at - 1.62) / 0.3) ** 2));
      const mask = hl - y;
      // the centre part and the hair drawn up to each puff: grooves converging on the puffs
      const part = 0.003 * Math.exp(-((x / 0.004) ** 2)) * ss(0.18, 0.24, y);
      const s = x >= 0 ? 0 : 1;
      const dx = x - puff[s][0], dy = y - puff[s][1], dz = z - puff[s][2];
      const ang = Math.atan2(dz, Math.hypot(dx, dy) * Math.sign(dx || 1));
      const groove = Math.pow(0.5 + 0.5 * Math.cos(ang * 16), 2) * 0.0022;
      const edge = 0.35 + 0.65 * ss(0.0, 0.02, y - hl);
      return smax(base(x, y, z) - (0.0075 - groove - part) * edge, mask, 0.004);
    },
    [
      [-0.17, -0.02, -0.17],
      [0.17, 0.33, 0.17],
    ],
  );
  T.add(cap, 0, 0, 0);
  // the puffs: soft round clouds with a few big lobes, tied with a band
  for (const p of puff) {
    const s = Math.sign(p[0]);
    T.add(
      sdf(
        (x, y, z) => {
          const dx = x - p[0], dy = y - p[1], dz = z - p[2];
          const r = Math.hypot(dx, dy, dz);
          const lobes = 0.0045 * Math.sin(Math.atan2(dz, dx) * 5) * Math.sin(Math.acos(Math.max(-1, Math.min(1, dy / (r || 1)))) * 3);
          return r - 0.054 + lobes;
        },
        [
          [p[0] - 0.07, p[1] - 0.07, p[2] - 0.07],
          [p[0] + 0.07, p[1] + 0.07, p[2] + 0.07],
        ],
      ),
      0,
      0.02,
      0,
    );
    void s;
  }
  void F;
  return T;
}

const HAIR: Record<CharId, () => Tagged> = { june: hairJune, felix: hairFelix, okafor: hairOkafor, ada: hairAda };

/** Ada's hair bands round the puffs (head space) */
function adaBands(): Tagged {
  const T = new Tagged([-0.2, 0.15, -0.15], [0.2, 0.35, 0.1], 0.01);
  for (const s of [1, -1]) {
    const c: V3 = [0.07 * s, 0.245, -0.024];
    const m = M4().makeTranslation(...c).multiply(M4().makeRotationFromEuler(new THREE.Euler(0.1, 0, -0.75 * s)));
    T.add(xform(sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - 0.03, y) - 0.0075, [[-0.05, -0.02, -0.05], [0.05, 0.02, 0.05]]), m), 0, 0, 0);
  }
  return T;
}

// ====================================================================== bodies (figure space, bind pose)
const BODY_BB: [V3, V3] = [
  [-0.36, -0.02, -0.3],
  [0.36, 1.05, 0.42],
];

interface Skinned {
  T: Tagged;
  f: SDF;
  /** per-vertex knit attribute (mask, phase) */
  knit?: (x: number, y: number, z: number) => [number, number];
  cell: number;
  ao?: SDF;
  /**
   * meshed as separate closed parts in one geometry (SLEEVE), each with its own field and weights; `f` is their union. The
   * sleeves' part has `top`, the body's Tagged: round the top of the upper arm the two are weighted alike (bakeSkinArm)
   */
  parts?: { T: Tagged; f: SDF; ao?: SDF; top?: { T: Tagged; J: ReturnType<typeof bindJoints> } }[];
  /** for parts: what else occludes this piece (the layer over it) */
  occ?: SDF;
  /** for parts: the bind joints (where along the arm a point is: SLEEVE) */
  J?: ReturnType<typeof bindJoints>;
  /** for parts: an under-layer's layer over it (its body's and its sleeves' Tagged), whose weights it takes (UNDER) */
  over?: { body: Tagged; tube: Tagged };
}

/** a primitive added to T's skinning but not to its own field evaluation order (for post-composed pieces) */
function tag(T: Tagged, f: SDF, bone: number, k: number) {
  T.S.prims.push({ f, bone, k, sub: false, bb: f.bb! });
  T.tags.push(0);
  T.bias.push(0);
}

/** the torso grown by `off` (skinned to hips / spine / chest / clavicles / upper arms) */
function addTorso(T: Tagged, d: BodyDims, J: ReturnType<typeof bindJoints>, off: number) {
  const hy = hipHeight(d);
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, off)), BI.hips, 0, 0);
  T.add(ellipsoid([0, hy + d.spine + 0.004, -0.006], g3(d.waist, off)), BI.spine, 0.07, 0);
  if (d.belly > 0) T.add(ellipsoid([0, hy + d.spine - 0.004, d.waist[2] * 0.35], [d.waist[0] * 0.86 + off, 0.072 + off, d.waist[2] * 0.6 + d.belly + off]), BI.spine, 0.06, 0);
  T.add(ellipsoid([0, hy + d.chest + 0.006, -0.006], g3(d.chestR, off)), BI.chest, 0.07, 0);
  const sy = hy + d.shoulderY + 0.006;
  T.add(cone([-(d.shoulderX - 0.036), sy, -0.014], [d.shoulderX - 0.036, sy, -0.014], 0.046 + off, 0.046 + off), BI.chest, 0.05, 0);
  for (const s of ['L', 'R'] as const) {
    const cl = J[s === 'L' ? 'clavL' : 'clavR'];
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    T.add(sphere(addv(cl, subv(sh, cl), 0.6), 0.03 + off), s === 'L' ? BI.clavL : BI.clavR, 0.04, 0);
    T.add(sphere(sh, d.shoulderR + off), s === 'L' ? BI.upperL : BI.upperR, 0.05, 0);
  }
}

/** a sleeve (or bare arm) along the bind arm: shoulder → elbow → `endF` of the way down the forearm */
function addSleeve(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number, r2: number, endF: number, startF = 0) {
  const sh = J[side === 'L' ? 'upperL' : 'upperR'];
  const el = J[side === 'L' ? 'foreL' : 'foreR'];
  const wr = J[side === 'L' ? 'handL' : 'handR'];
  const end: V3 = addv(el, subv(wr, el), endF);
  const dir = nrm(subv(wr, el));
  if (startF <= 0) T.add(cone(sh, el, r0, r1), side === 'L' ? BI.upperL : BI.upperR, 0.03, 0);
  const start: V3 = startF > 0 ? addv(el, subv(wr, el), startF) : el;
  T.add(cone(start, end, startF > 0 ? r1 + (r2 - r1) * startF : r1, r2), side === 'L' ? BI.foreL : BI.foreR, 0.02, 0);
  return { el, end, dir };
}

/**
 * FELIX'S AND JUNE'S SLEEVES ARE TUBES OF THEIR OWN. In the bind pose the arms hang against the body, each upper arm sunk into the
 * torso (5 cm at the shoulder, still 0.4 cm at the elbow), so a garment meshed as one field had no sleeve along the inside of
 * the arm: only the torso's side there, joined to the sleeve's outside in a crease, its vertices weighted up to 0.9 to the
 * spine, the hips and a thigh. Posed away from the body (hands on hips, a reach across the table), that inside of the sleeve
 * stayed with the trunk and tore open, and the arm came out through it: Felix's forearm and T-shirt through his overshirt's
 * sleeve in 06 at 1.0 s and 08 at 13.6 s, and 18~enforce at 0.8 s. So his overshirt and his T-shirt are each meshed in
 * two closed parts (`parted`):
 *   the sleeves: each a whole tube from the shoulder joint to its cuff (the roll and the hollow as before), weighted as the
 *     body is under the stub and to the arm's own bones (the upper arm and the forearm) from SLEEVE.own below it
 *     (bakeSkinArm);
 *   the body: the garment without its sleeves, keeping a stub of each blended into the shoulder as before (SLEEVE.over
 *     outside the tube down to SLEEVE.flat of the upper arm: the shoulder's line as it was), narrowing to SLEEVE.under
 *     inside the tube by SLEEVE.end, so the tube comes out of it in a shallow crossing round the upper arm: a set-in seam.
 * SLEEVE.near: how far from the arm's bones a point counts as on the arm.
 * Each part of the T-shirt lies inside the matching part of the overshirt in every pose. June's cardigan and her top are
 * built the same way, and Okafor's robe and pyjama top (his skirt narrower where his hands hang: OK_HANDS).
 */
const SLEEVE = { flat: 0.12, end: 0.35, over: 0.0005, under: 0.0015, own: 0.2, near: 0.08 };
/**
 * AO_FAR: the margin of the sleeves' and the bare forearms' Tagged, at least the occlusion bake's farthest tap (12.5 times
 * its reach: 7.5 cm on the garments). Out where no primitive's box reaches, the sculpt's field is only the distance to the
 * nearest box, far short of the true one, and the bake's far taps read it as cloth: round dark blots on Felix's rolled cuffs
 * and his bare forearms (01 at 30 s, 08 at 6 s). Within its primitives' boxes grown by it the field is exact; their shapes
 * and weights are unchanged
 */
const AO_FAR = 0.08;

/** how far down the nearer upper arm a point is (0 at the shoulder joint, 1 at the elbow) and how far from it (m) */
function armU(p: V3, J: ReturnType<typeof bindJoints>) {
  let u = 1;
  let best = 1e9;
  for (const s of ['L', 'R'] as const) {
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    const ab = subv(J[s === 'L' ? 'foreL' : 'foreR'], sh);
    const ap = subv(p, sh);
    const t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2);
    const dd = Math.hypot(...subv(p, addv(sh, ab, Math.max(0, Math.min(1, t)))));
    if (dd < best) {
      best = dd;
      u = t;
    }
  }
  return { u, d: best };
}

/** the body's stub of a sleeve made by addSleeve(r0, r1, ...): the top of the upper arm (SLEEVE), on the upper arm, blended in */
function addStub(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number) {
  const sh = J[side === 'L' ? 'upperL' : 'upperR'];
  const el = J[side === 'L' ? 'foreL' : 'foreR'];
  const at = (u: number) => addv(sh, subv(el, sh), u);
  const r = (u: number) => r0 + (r1 - r0) * u;
  const bone = side === 'L' ? BI.upperL : BI.upperR;
  T.add(cone(sh, at(SLEEVE.flat), r0 + SLEEVE.over, r(SLEEVE.flat) + SLEEVE.over), bone, 0.03, 0);
  T.add(cone(at(SLEEVE.flat), at(SLEEVE.end), r(SLEEVE.flat) + SLEEVE.over, r(SLEEVE.end) - SLEEVE.under), bone, 0.004, 0);
}

/**
 * THE TUBE'S TOP FOLLOWS THE SHOULDER. The body's shoulder stands 6-12 mm proud of the tube round the top of the upper arm
 * (its blend into the shoulder and the chest), and met it in a 10 degree crease across the arm: a lighter cap with an edge,
 * more CG than seam, that no shading blend took out (01 at 30 s, seated). So the tube takes the body's shape there,
 * CAP.inset inside it on the arm's outer side, blended into its own cone over CAP.k: the shoulder runs on into the sleeve,
 * the tube coming out from under it at a glancing angle
 */
const CAP = { inset: 0.0008, r: 0.075, u: 0.45, medial: 0.01, k: 0.02 };

/** a garment meshed in two closed parts (SLEEVE): the body (on T) and the sleeves (on Ts) */
function parted(T: Tagged, body: SDF, Ts: Tagged, tubes: SDF, cell: number, J: ReturnType<typeof bindJoints>, o: { knit?: Skinned['knit']; bodyAO?: SDF } = {}): Skinned {
  // the arm's outer side: within CAP.r of the upper arm down to CAP.u, at most CAP.medial inward of its own axis (from a plane
  // through the shoulder joint, the side of the shirt under the arm came into the tube and showed the T-shirt as the arm
  // moved, 18~enforce at 0.5-0.9 s)
  const arms = (['L', 'R'] as const).map((s) => {
    const sh = J[s === 'L' ? 'upperL' : 'upperR'];
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    return { sh, ab: subv(el, sh), out: nrm([sh[0], 0, 0]) };
  });
  const capOf = (x: number, y: number, z: number) => {
    let c = 1e9;
    for (const a of arms) {
      const ap: V3 = [x - a.sh[0], y - a.sh[1], z - a.sh[2]];
      const l2 = a.ab[0] ** 2 + a.ab[1] ** 2 + a.ab[2] ** 2;
      const t = Math.max(0, Math.min(CAP.u, (ap[0] * a.ab[0] + ap[1] * a.ab[1] + ap[2] * a.ab[2]) / l2));
      const rx = ap[0] - a.ab[0] * t, ry = ap[1] - a.ab[1] * t, rz = ap[2] - a.ab[2] * t;
      const lateral = rx * a.out[0] + ry * a.out[1] + rz * a.out[2];
      c = Math.min(c, Math.max(Math.hypot(rx, ry, rz) - CAP.r, -(lateral + CAP.medial)));
    }
    return c;
  };
  // (the body's own primitives, not its finished field: the collar, the pocket and the hem are nowhere near, and the
  // finished field there made the sleeves' bake 50 times slower)
  const shoulder = T.eval;
  const sleeves = sdf((x, y, z) => {
    const t = tubes(x, y, z);
    const c = capOf(x, y, z);
    if (c > CAP.k) return t;
    return smin(t, Math.max(shoulder(x, y, z) + CAP.inset, c), CAP.k);
  }, BODY_BB);
  const f = sdf((x, y, z) => Math.min(body(x, y, z), sleeves(x, y, z)), BODY_BB);
  return { T, f, cell, J, knit: o.knit, parts: [{ T, f: body, ao: o.bodyAO }, { T: Ts, f: sleeves, top: { T, J } }] };
}

/**
 * a tube's weights: the body's under the stub (to SLEEVE.end down the upper arm), blending to its own (the arm's bones) over
 * SLEEVE.own below it. Weighted by its own shape there, rigid on the upper arm under a stub weighted to the chest and the
 * collarbone too, the tube's top came out through the shoulder's line as the arm rose (05 at 42 s) and through the back of the
 * stub as it swung (08 at 13.6 s): patches of another shade across the top of the arm. Weighted alike, the two keep their
 * half millimetre in every pose, and the tube comes out from under the stub where the stub ends
 */
/** si/sw (in place) ← (1 − t)·(si, sw) + t·(oi, ow), the four largest kept */
function mixWeights(si: Uint16Array, sw: Float32Array, oi: Uint16Array, ow: Float32Array, v: number, t: number, acc: Map<number, number>) {
  acc.clear();
  for (let q = 0; q < 4; q++) {
    acc.set(si[v * 4 + q], (acc.get(si[v * 4 + q]) ?? 0) + sw[v * 4 + q] * (1 - t));
    acc.set(oi[v * 4 + q], (acc.get(oi[v * 4 + q]) ?? 0) + ow[v * 4 + q] * t);
  }
  const best4 = [...acc].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const tot = best4.reduce((n, x) => n + x[1], 0) || 1;
  for (let q = 0; q < 4; q++) {
    si[v * 4 + q] = best4[q]?.[0] ?? 0;
    sw[v * 4 + q] = (best4[q]?.[1] ?? 0) / tot;
  }
}

/**
 * UNDER-LAYERS take the weights of the layer over them, everywhere, sampled UNDER.lift out along their normals (about the
 * gap between them): weighted by their own shape, Felix's T-shirt bent otherwise than his overshirt at the shoulder and showed
 * through the back of it as he held the door, 10 at 31.3-33.4 s (port, three-quarters behind; round the top of the arm only,
 * 4.9 -> 3.5 cm, the collarbone's and the chest's weights round it still its own)
 */
const UNDER = { lift: 0.012 };

function bakeSkinArm(g: THREE.BufferGeometry, body: Tagged, tube: Tagged, J: ReturnType<typeof bindJoints>, nBones: number, soft: number) {
  bakeSkin(g, tube, nBones, soft);
  const ti = (g.getAttribute('skinIndex').array as Uint16Array).slice();
  const tw = (g.getAttribute('skinWeight').array as Float32Array).slice();
  bakeSkin(g, body, nBones, soft);
  const P = g.getAttribute('position');
  const SI = g.getAttribute('skinIndex') as THREE.BufferAttribute;
  const SW = g.getAttribute('skinWeight') as THREE.BufferAttribute;
  const si = SI.array as Uint16Array;
  const sw = SW.array as Float32Array;
  const acc = new Map<number, number>();
  for (let v = 0; v < P.count; v++) {
    // the tube's own share
    const t = ss(SLEEVE.end, SLEEVE.end + SLEEVE.own, armU([P.getX(v), P.getY(v), P.getZ(v)], J).u);
    if (t > 0) mixWeights(si, sw, ti, tw, v, t, acc);
  }
  SI.needsUpdate = true;
  SW.needsUpdate = true;
}

/** a leg along the bind leg: hip → knee → `endF` of the way down the shin */
function addLeg(T: Tagged, J: ReturnType<typeof bindJoints>, side: 'L' | 'R', r0: number, r1: number, r2: number, endF = 1, k = 0.035) {
  const hip = J[side === 'L' ? 'thighL' : 'thighR'];
  const knee = J[side === 'L' ? 'shinL' : 'shinR'];
  const ank = J[side === 'L' ? 'footL' : 'footR'];
  const end = addv(knee, subv(ank, knee), endF);
  T.add(cone(hip, knee, r0, r1), side === 'L' ? BI.thighL : BI.thighR, k, 0);
  T.add(cone(knee, end, r1, r2), side === 'L' ? BI.shinL : BI.shinR, 0.025, 0);
  return { knee, end, dir: nrm(subv(ank, knee)) };
}

function post(T: Tagged, f: (d: number, x: number, y: number, z: number) => number): SDF {
  const e = T.eval;
  return sdf((x, y, z) => f(e(x, y, z), x, y, z), BODY_BB);
}

/** an open tube end: hollow a cone into the garment at a sleeve/trouser end */
function hollowAt(end: V3, dir: V3, r: number, depth = 0.035) {
  return cone(addv(end, dir, -depth), addv(end, dir, 0.03), r, r * 1.05);
}

/**
 * June's collar roll behind the neck, for its occlusion only: the roll lifted off the back by ROLL_AO.lift (m) where it lies
 * on it. Its undercut there darkened the knit below it into two dark lobes from behind (06 at 7.5 s, 13 at 3.2 s); softer
 * blends flattened the roll (toy-cast). The roll's own shape and shading stay as they are
 */
const ROLL_AO = { lift: 0.012 };

/**
 * OK_HANDS: Okafor's robe's skirt is narrower across where his hands hang, standing, so they hang beside it: drawn in
 * `squeeze` times toward the middle between `full` (from the hip joint, in the hips' frame, up and down), easing back to
 * its full width by `top` above (the hips under the belt) and `bottom` below (measured over 10: his wrists at x
 * 0.142-0.149 from the middle, y -0.027..0.012, the palms toward the thighs, the cuffs over the wrists; the skirt's side
 * 0.165 out). The skirt is skinned to the hips and the thighs, which the bind pose holds 40 deg forward and he stands on at
 * `thigh` (the standing thigh's direction, 10 deg forward), so each point is turned to where it stands by its thigh's share
 * of its weight (the bind's softmin of the distances to the robe's thigh and to its pelvis and waist, `soft`). Turned by
 * the whole thigh's turn, the robe's front under the belt (the pelvis's) was drawn in too: a shelf across the front above
 * the belt, and a flat panel below it. With its sleeves merged into the skirt the robe's skirt was weighted to the forearms
 * there and moved off his hands, but tore open at the side under the arm (the plaid of his pyjamas between the sleeve and
 * the belt, 10's front singles); with its sleeves as tubes, the skirt at its full width buried his hands
 */
const OK_HANDS = { squeeze: 1.32, top: 0.025, full: [-0.05, -0.125] as [number, number], bottom: -0.24, thigh: [0.005, -0.986, 0.167] as V3, soft: 0.014 };
/** how many times the skirt is drawn in toward the middle at a point of the bind pose (OK_HANDS) */
function okSqueeze(J: ReturnType<typeof bindJoints>, d: BodyDims, hy: number) {
  const pelvis = ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, 0.02));
  const waist = ellipsoid([0, hy + d.spine + 0.004, -0.006], g3(d.waist, 0.02));
  const legs = [1, -1].map((s) => {
    const hip = J[s > 0 ? 'thighL' : 'thighR'];
    const knee = J[s > 0 ? 'shinL' : 'shinR'];
    const bindDir = nrm(subv(knee, hip));
    const standDir = nrm([OK_HANDS.thigh[0] * s, OK_HANDS.thigh[1], OK_HANDS.thigh[2]]);
    const axis = nrm([bindDir[1] * standDir[2] - bindDir[2] * standDir[1], bindDir[2] * standDir[0] - bindDir[0] * standDir[2], bindDir[0] * standDir[1] - bindDir[1] * standDir[0]]);
    const ang = Math.acos(Math.max(-1, Math.min(1, standDir[0] * bindDir[0] + standDir[1] * bindDir[1] + standDir[2] * bindDir[2])));
    return { hip, axis, ang, thigh: cone(hip, knee, d.thighR + 0.05, d.kneeR + 0.05 + OK_SKIRT.knee) };
  });
  const { top, full, bottom, squeeze, soft } = OK_HANDS;
  return (x: number, y: number, z: number) => {
    const L = legs[x >= 0 ? 0 : 1];
    // (the thigh's share of the weight here, and the point turned by it: Rodrigues, the y only)
    const w = 1 / (1 + Math.exp((L.thigh(x, y, z) - Math.min(pelvis(x, y, z), waist(x, y, z))) / soft));
    const th = L.ang * w, c = Math.cos(th), sn = Math.sin(th);
    const vx = x - L.hip[0], vy = y - L.hip[1], vz = z - L.hip[2];
    const a = L.axis, ad = a[0] * vx + a[1] * vy + a[2] * vz;
    const qy = L.hip[1] + vy * c + (a[2] * vx - a[0] * vz) * sn + a[1] * ad * (1 - c) - hy;
    const b = ss(bottom, full[1], qy) * (1 - ss(full[0], top, qy));
    return 1 + (squeeze - 1) * b;
  };
}

/**
 * OK_SKIRT: below his hands the robe falls a little fuller toward the hem, in soft folds: the skirt's radius round each leg
 * grows by `knee` at the knee and `hem` at its hem, and `n` folds round each leg, `a` deep, come in from `from` down the
 * leg (m from the hip joint, along the thigh) to full by `full`
 */
/**
 * OK_CINCH: the belt draws his robe in round the waist, `depth` at its height `y` (from the hip joint, the belt's), falling
 * off over `w` above and below, so the robe gathers into the tie (lying on his belly's lower slope, the robe stood out over
 * it like a shelf, with points at the sides beside the sleeves); and gathers into it across the front in shallow folds,
 * `ga` deep, `gn` round the waist, over `gw` above and below, faded out toward the sides by `front` (the facing's cosine)
 */
const OK_CINCH = { depth: 0.008, y: 0.05, w: 0.035, ga: 0.0022, gn: 16, gw: 0.045, front: [0.35, 0.75] as [number, number] };
/**
 * OK_WRAP: Okafor's robe's front crosses over `cross` above the hip joint (on his lower chest), its V and shawl collar above
 * that. Open down to the belt, the V split his belly's front in two, and the belt's draw under it rounded each half off:
 * two mounds either side of the V that read as a bust in every portrait single (10 at 1.8-30 s)
 */
const OK_WRAP = { cross: 0.15 };
/**
 * OK_FRONT: his robe and his pyjama top are built on `belly` of his belly, so the robe falls nearly flat from his chest
 * to the belt, as terry does over a man's front. On his full belly, just over the belt, the robe stood out in two rounded
 * mounds either side of its V (with the belt's draw under them, a bust in every portrait single, 10 at 1.8-30 s); drawn
 * back above the belt only, it left a lip over the tie
 */
const OK_FRONT = { belly: 0.4, sides: 1.07, band: [0.055, 0.09, 0.11, 0.18] as [number, number, number, number] };
/**
 * how many times the robe (and the top under it, alike) is drawn in toward the middle at a height: OK_FRONT's `sides` over
 * its `band` (from the hip joint), from just over the belt's top edge, so at the tie and under the sleeves it is as before
 * (drawn in at the belt itself, the sleeve's crossing came out at the tie's end as a dark tick); his waist's blend stood out
 * there in two rounded lobes over the belt
 */
const okSides = (hy: number, y: number) => {
  const [a, b, c, e] = OK_FRONT.band;
  const yy = y - hy;
  return 1 + (OK_FRONT.sides - 1) * ss(a, b, yy) * (1 - ss(c, e, yy));
};
const OK_SKIRT = { knee: 0.008, hem: 0.024, a: 0.0028, n: 7, from: 0.15, full: 0.27 };
function okFolds(J: ReturnType<typeof bindJoints>): SDF {
  const legs = (['L', 'R'] as const).map((s) => {
    const hip = J[s === 'L' ? 'thighL' : 'thighR'];
    const u = nrm(subv(J[s === 'L' ? 'shinL' : 'shinR'], hip));
    const e1: V3 = [1, 0, 0];
    const e2: V3 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    return { hip, u, e2: nrm(e2), sx: s === 'L' ? 1 : -1 };
  });
  return (x: number, y: number, z: number) => {
    const L = legs[x >= 0 ? 0 : 1];
    const px = x - L.hip[0], py = y - L.hip[1], pz = z - L.hip[2];
    const t = px * L.u[0] + py * L.u[1] + pz * L.u[2];
    const k = ss(OK_SKIRT.from, OK_SKIRT.full, t);
    if (k <= 0) return 0;
    const rx = px - L.u[0] * t, ry = py - L.u[1] * t, rz = pz - L.u[2] * t;
    const th = Math.atan2(rx * L.e2[0] + ry * L.e2[1] + rz * L.e2[2], rx * L.sx);
    return OK_SKIRT.a * Math.cos(th * OK_SKIRT.n) * k;
  };
}

/** Okafor's pyjama collar round the base of his neck: how far below and above the neck joint it runs, and its thickness (m) */
const COLLAR_OK = { down: 0.045, up: -0.012, thick: 0.008 };

// ---------------------------------------------------------------- the inner layer (tee, pyjama top, sweater)
function topPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.02);
  // (Okafor's on the robe's belly: OK_FRONT)
  addTorso(T, id === 'okafor' ? { ...d, belly: d.belly * OK_FRONT.belly } : d, J, 0.0015);
  const cuffs: { end: V3; dir: V3 }[] = [];
  // (Felix's, June's and Okafor's sleeves as tubes of their own, as the sleeves over them: SLEEVE)
  const Ts = id !== 'ada' ? new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR) : null;
  if (id === 'ada') for (const s of ['L', 'R'] as const) cuffs.push(addSleeve(T, J, s, d.upperR + 0.008, d.upperR + 0.004, d.wristR + 0.008, 0.97));
  else
    for (const s of ['L', 'R'] as const) {
      if (Ts) addStub(T, J, s, d.upperR + 0.006, d.upperR + 0.004);
      addSleeve(Ts ?? T, J, s, d.upperR + 0.006, d.upperR + 0.004, d.upperR + 0.002, 0.12);
    }
  const neckY = hy + d.neck + 0.022;
  const neckR = d.neckR + (id === 'june' ? 0.012 : 0.006);
  const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.wristR + 0.002));
  const vNeck = id === 'okafor';
  const band = vNeck ? cone([0, hy + d.neck - COLLAR_OK.down, -0.022], [0, hy + d.neck + COLLAR_OK.up, -0.021], d.neckR + COLLAR_OK.thick + 0.002, d.neckR + COLLAR_OK.thick) : null;
  const collar = band ? (x: number, y: number, z: number) => Math.max(band(x, y, z), -(Math.hypot(x, z + 0.022) - d.neckR - 0.0015)) : null;
  // (Okafor's drawn in above his belt as his robe is: okSides)
  const e = T.eval;
  const f = sdf((x, y, z) => {
    const q = id === 'okafor' ? okSides(hy, y) : 1;
    const dd = q > 1 ? e(x * q, y, z) / q : e(x, y, z);
    let r = smax(dd, -(Math.hypot(x, (y - neckY) * 1.15, (z - 0.01) * 1.2) - neckR), 0.008);
    if (vNeck) r = smax(r, -(Math.abs(x) - 0.004 - 0.12 * Math.max(0, y - (hy + d.chest + 0.05)) + (0.03 - z) * 10), 0.004);
    for (const h of hollows) r = smax(r, -h(x, y, z), 0.003);
    // (Okafor's pyjama collar: a band up round the base of his neck, so between the robe's lapels his neck goes into his
    // shirt instead of running bare down into his chest)
    if (collar) r = smin(r, collar(x, y, z), 0.006);
    // the hem, just below the waist
    return smax(r, hy - 0.035 - y, 0.006);
  }, BODY_BB);
  return Ts ? parted(T, f, Ts, Ts.eval, 0.0032, J) : { T, f, cell: 0.0032 };
}

// ---------------------------------------------------------------- the outer layer
function outerPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.03);
  if (id === 'june') {
    // the oversized cardigan: the torso grown, down over the hips; wide sleeves past the wrists (sweater paws)
    addTorso(T, d, J, 0.017);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.03, d.thighR + 0.02, d.thighR, 0.12, 0.05);
    // (the sleeves as tubes of their own, SLEEVE: her cardigan tore as Felix's overshirt did, her black top through the inside
    // of her sleeve as she carried the box out in 13 at 2.1-2.4 s, and at the crook of her arm at the box in 01 at 28.5-36.3 s)
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    const cuffs: { end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) {
      addStub(T, J, s, d.upperR + 0.021, d.upperR + 0.016);
      cuffs.push(addSleeve(Ts, J, s, d.upperR + 0.021, d.upperR + 0.016, d.wristR + 0.02, 1.08));
    }
    const torsoF = T.eval;
    const hemY = hy - 0.075;
    const openW = (y: number) => 0.012 + 0.07 * ss(hy - 0.06, hy + d.shoulderY, y);
    const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.02 - z);
    const collarPts = (s: number): V3[] => {
      const ys = [hemY + 0.02, hy + 0.02, hy + 0.09, hy + 0.15, hy + 0.2, hy + 0.24];
      return ys.map((y) => {
        const x = (openW(y) + 0.012) * s;
        const z = frontZ(torsoF, x, y, 0.4, -0.1);
        return [x, y, z - 0.002] as V3;
      });
    };
    const rolls: SDF[] = [];
    for (const s of [1, -1]) {
      const p = collarPts(s);
      // (round the back of the neck outside its skin: ending at the nape inside it, the roll's cap came out through the
      // skin there as a dark round pit, in every shot from behind: 06, 10, 13)
      p.push([0.06 * s, hy + d.neck + 0.01, -0.012], [0.05 * s, hy + d.neck + 0.008, -0.064], [0.0, hy + d.neck + 0.004, -0.082]);
      rolls.push(chain(p, [0.011, 0.012, 0.014, 0.016, 0.018, 0.019, 0.02, 0.02, 0.02], 0.008));
    }
    const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.wristR + 0.009));
    /** the cardigan's body; `lift` shrinks the roll behind the neck (for its occlusion only: ROLL_AO) */
    const bodyF = (x: number, y: number, z: number, lift: number) => {
      let r = torsoF(x, y, z);
      r = smax(r, -opening(x, y, z), 0.006);
      // (blended in more softly behind the neck, where the roll lies on the back: a sharp join shaded as a black groove)
      // (and softer still there: at 0.022 a crack under it at the nape opened onto the neck from a high camera behind)
      const kb = 0.008 + 0.026 * Math.max(0, Math.min(1, (-0.03 - z) / 0.04));
      const up = lift * ss(-0.02, -0.05, z);
      for (const roll of rolls) r = smin(r, roll(x, y, z) + up, kb);
      return smax(r, hemY - y, 0.006);
    };
    const body = sdf((x, y, z) => bodyF(x, y, z, 0), BODY_BB);
    const bodyAO = sdf((x, y, z) => bodyF(x, y, z, ROLL_AO.lift), BODY_BB);
    const tubeF = Ts.eval;
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z);
      for (const h of hollows) r = smax(r, -h(x, y, z), 0.004);
      return r;
    }, BODY_BB);
    for (const roll of rolls) tag(T, roll, BI.chest, 0.008);
    const knit = (x: number, y: number, z: number): [number, number] => {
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
      return [1 - ss(hemY + 0.022, hemY + 0.034, y), x / 0.0062];
    };
    return parted(T, body, Ts, sleeves, 0.0032, J, { knit, bodyAO });
  }
  if (id === 'felix') {
    // an open overshirt over the T-shirt, sleeves rolled to the forearm, hem just below the waist
    addTorso(T, d, J, 0.012);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.022, d.thighR + 0.015, d.thighR, 0.08, 0.05);
    // (the sleeves as tubes of their own: SLEEVE)
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    const cuffs: { end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) {
      addStub(T, J, s, d.upperR + 0.022, d.upperR + 0.015);
      cuffs.push(addSleeve(Ts, J, s, d.upperR + 0.022, d.upperR + 0.015, d.upperR + 0.012, 0.32));
    }
    const torsoF = T.eval;
    const hemY = hy - 0.04;
    const openW = (y: number) => 0.034 + 0.035 * ss(hy + 0.08, hy + d.shoulderY, y);
    const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.02 - z);
    const rolls = cuffs.map((c) => {
      const m = M4().makeTranslation(...addv(c.end, c.dir, -0.006)).multiply(M4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...c.dir))));
      return xform(sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - (d.upperR + 0.012), y * 0.7) - 0.011, [[-0.08, -0.03, -0.08], [0.08, 0.03, 0.08]]), m);
    });
    const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.upperR + 0.004, 0.045));
    const collar: SDF[] = [];
    for (const s of [1, -1]) {
      const yA = hy + 0.17, yB = hy + d.shoulderY - 0.005;
      const xA = (openW(yA) + 0.006) * s, xB = (openW(yB) + 0.022) * s;
      const zA = frontZ(torsoF, xA, yA, 0.4, -0.1);
      const zB = frontZ(torsoF, xB, yB, 0.4, -0.1);
      // (round the back of the neck outside its skin, not inside it: the collar stopped at the sides of his neck)
      // (and down onto the shirt's back, not standing off it: a gap under it opened onto his neck, a bright two-lobed hole
      // below the collar from a high camera behind him, 06 at 7.2-8.1 s)
      collar.push(chain([[xA, yA, zA + 0.002], [xB, yB, zB + 0.002], [0.074 * s, hy + d.neck - 0.006, 0.0], [0.054 * s, hy + d.neck + 0.002, -0.058], [0, hy + d.neck - 0.004, -0.072]], [0.006, 0.011, 0.013, 0.014, 0.016], 0.006));
    }
    const py = hy + 0.16;
    const pz = frontZ(torsoF, 0.062, py, 0.4, -0.1);
    const pocket = box([0.062, py, pz - 0.001], [0.024, 0.028, 0.0028], 0.0022, 0.32);
    const flap = box([0.062, py + 0.025, pz + 0.001], [0.026, 0.008, 0.003], 0.0022, 0.32);
    const body = sdf((x, y, z) => {
      let r = torsoF(x, y, z);
      r = smax(r, -opening(x, y, z), 0.005);
      // (blended in softly behind the neck, where it lies on the back: a crack between it and the shirt let the neck show)
      const kc = 0.006 + 0.012 * Math.max(0, Math.min(1, (-0.03 - z) / 0.04));
      for (const c of collar) r = smin(r, c(x, y, z), kc);
      r = smin(r, pocket(x, y, z), 0.002);
      r = smin(r, flap(x, y, z), 0.002);
      return smax(r, hemY - y, 0.005);
    }, BODY_BB);
    const tubeF = Ts.eval;
    // (evaluated once now, so the rolls tagged onto it below weight it without joining its field twice)
    tubeF(0, 1, 0);
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z);
      for (const roll of rolls) r = smin(r, roll(x, y, z), 0.006);
      for (const h of hollows) r = smax(r, -h(x, y, z), 0.004);
      return r;
    }, BODY_BB);
    for (const c of [...collar, pocket, flap]) tag(T, c, BI.chest, 0.006);
    rolls.forEach((r, i) => tag(Ts, r, i === 0 ? BI.foreL : BI.foreR, 0.006));
    return parted(T, body, Ts, sleeves, 0.0032, J);
  }
  if (id === 'okafor') {
    // a thick terry bathrobe, wrapped and belted, to mid-calf; a shawl collar; wide sleeves with turned cuffs
    // (its sleeves are tubes of their own, as Felix's and June's (SLEEVE), and the skirt is narrower where his hands hang
    // (OK_HANDS))
    addTorso(T, { ...d, belly: d.belly * OK_FRONT.belly }, J, 0.02);
    for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.05, d.kneeR + 0.05 + OK_SKIRT.knee, d.kneeR + 0.05 + OK_SKIRT.hem, 0.5, 0.09);
    const Ts = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
    const cuffs: { end: V3; dir: V3 }[] = [];
    for (const s of ['L', 'R'] as const) {
      addStub(T, J, s, d.upperR + 0.024, d.upperR + 0.024);
      cuffs.push(addSleeve(Ts, J, s, d.upperR + 0.024, d.upperR + 0.024, d.wristR + 0.03, 0.96));
    }
    const torsoF = T.eval;
    const tubeF = Ts.eval;
    const squeeze = okSqueeze(J, d, hy);
    const folds = okFolds(J);
    const vTop = hy + d.shoulderY - 0.01;
    // (the wrap crosses over on his lower chest, OK_WRAP)
    const vBot = hy + OK_WRAP.cross;
    const openW = (y: number) => 0.06 * ss(vBot, vTop, y);
    const opening = (x: number, y: number, z: number) => Math.max(Math.abs(x) - openW(y), 0.02 - z, vBot - y);
    const shawl: SDF[] = [];
    for (const s of [1, -1]) {
      const ys = [0, 0.25, 0.5, 0.75, 1].map((u) => vBot + (vTop - vBot) * u);
      const p: V3[] = ys.map((y) => {
        const x = (openW(y) + 0.008) * s;
        return [x, y, frontZ(torsoF, x, y, 0.4, -0.1) - 0.003];
      });
      // (round the back of the neck outside its skin, as June's roll: its cap came out through the nape)
      p.push([0.064 * s, hy + d.neck, -0.02], [0.052 * s, hy + d.neck + 0.008, -0.066], [0, hy + d.neck + 0.012, -0.088]);
      shawl.push(chain(p, [0.008, 0.012, 0.015, 0.017, 0.019, 0.02, 0.02, 0.02], 0.008));
    }
    const hollows = cuffs.map((c) => hollowAt(c.end, c.dir, d.wristR + 0.016));
    const turned = cuffs.map((c) => cone(addv(c.end, c.dir, -0.03), c.end, d.wristR + 0.034, d.wristR + 0.036));
    const hemY = J.shinL[1] - 0.09;
    const body = sdf((x, y, z) => {
      const q = squeeze(x, y, z) * okSides(hy, y);
      let r = q > 1 ? torsoF(x * q, y, z) / q : torsoF(x, y, z);
      r = smax(r, -opening(x, y, z), 0.006);
      // (softly behind the neck, where it lies on the back: a crack under it opened onto the neck from a high camera)
      const ks = 0.008 + 0.014 * Math.max(0, Math.min(1, (-0.03 - z) / 0.04));
      for (const sh of shawl) r = smin(r, sh(x, y, z), ks);
      r += folds(x, y, z);
      // (drawn in round the waist where the belt ties it, gathered into it in shallow folds: OK_CINCH)
      const near = Math.exp(-(((y - hy - OK_CINCH.y) / OK_CINCH.w) ** 2));
      // (the gathers across the front only: pushed out at the sides they closed the gap under the sleeve the tie ends in)
      const gz = z - 0.02, gl = Math.hypot(x, gz) || 1;
      const gather = Math.exp(-(((y - hy - OK_CINCH.y) / OK_CINCH.gw) ** 2)) * ss(OK_CINCH.front[0], OK_CINCH.front[1], gz / gl);
      r += OK_CINCH.depth * near + OK_CINCH.ga * Math.cos(Math.atan2(x, gz) * OK_CINCH.gn) * gather;
      return smax(r, hemY - y, 0.008);
    }, BODY_BB);
    const sleeves = sdf((x, y, z) => {
      let r = tubeF(x, y, z);
      for (const tc of turned) r = smin(r, tc(x, y, z), 0.004);
      for (const h of hollows) r = smax(r, -h(x, y, z), 0.004);
      return r;
    }, BODY_BB);
    for (const sh of shawl) tag(T, sh, BI.chest, 0.008);
    turned.forEach((tc, i) => tag(Ts, tc, i === 0 ? BI.foreL : BI.foreR, 0.004));
    return parted(T, body, Ts, sleeves, 0.0034, J);
  }
  // Ada: a flared navy skirt from the waist to mid-thigh
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, 0.012)), BI.hips, 0, 0);
  for (const s of ['L', 'R'] as const) addLeg(T, J, s, d.thighR + 0.026, d.thighR + 0.034, d.thighR + 0.034, 0.08, 0.06);
  const legsF = T.eval;
  const waistY = hy + 0.05;
  const f = sdf((x, y, z) => {
    let r = legsF(x, y, z);
    r = smax(r, y - waistY, 0.006);
    // pleats: shallow vertical ridges round the skirt
    r += 0.0022 * Math.cos(Math.atan2(x, z) * 16) * ss(waistY - 0.02, waistY - 0.08, y);
    // cut at mid-thigh (along the thighs, so the hem follows them when she sits)
    const kL = J.shinL, kR = J.shinR;
    const hipL = J.thighL;
    const along = (p: V3, a: V3, b: V3) => {
      const ab = subv(b, a);
      const l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
      return ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2;
    };
    const u = Math.max(along([x, y, z], hipL, kL), along([x, y, z], J.thighR, kR));
    return smax(r, (u - 0.72) * 0.1, 0.004);
  }, BODY_BB);
  return { T, f, cell: 0.0032 };
}

// ---------------------------------------------------------------- legs (trousers / pyjamas / leggings)
function legsPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.02);
  const off = id === 'ada' ? 0.002 : id === 'okafor' ? 0.012 : 0.006;
  T.add(ellipsoid([0, hy + 0.012, -0.006], g3(d.pelvis, off)), BI.hips, 0, 0);
  T.add(ellipsoid([0, hy + d.spine * 0.6, -0.006], g3(d.waist, off * 0.6)), BI.spine, 0.05, 0);
  const ends: { end: V3; dir: V3 }[] = [];
  const hem = id === 'ada' ? d.ankleR + 0.003 : id === 'okafor' ? d.ankleR + 0.014 : d.ankleR + 0.008;
  for (const s of ['L', 'R'] as const) ends.push(addLeg(T, J, s, d.thighR + off, d.kneeR + off, hem, 0.94, 0.04));
  const legsF = T.eval;
  const hollows = ends.map((e) => hollowAt(e.end, e.dir, hem - 0.006, 0.03));
  const f = sdf((x, y, z) => {
    let r = legsF(x, y, z);
    for (const h of hollows) r = smax(r, -h(x, y, z), 0.003);
    return smax(r, y - (hy + d.spine * 0.75), 0.006);
  }, BODY_BB);
  return { T, f, cell: 0.0034 };
}

/** Felix's bare forearms below the rolled sleeves */
function armsPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], AO_FAR);
  for (const s of ['L', 'R'] as const) {
    const el = J[s === 'L' ? 'foreL' : 'foreR'];
    const wr = J[s === 'L' ? 'handL' : 'handR'];
    T.add(cone(addv(el, subv(wr, el), 0.2), addv(el, subv(wr, el), 1.04), d.upperR - 0.002, d.wristR), s === 'L' ? BI.foreL : BI.foreR, 0, 0);
  }
  return { T, f: T.eval, cell: 0.0026 };
}

/**
 * Okafor's BELT lies on his robe: a soft tie `gap` to `gap + th` out from the surface of the robe's body, `h` tall, its
 * edges rounded by `round`. At the sides it goes under his sleeves (tubes of their own, hanging over it), flat (`flat`
 * thick) and `sink` into the robe within `under` of where the forearm hangs standing (`elbow` to `wrist`, in the hips'
 * frame, measured over 10), from its full thickness `fade` further out: at full thickness, where the hanging sleeve presses
 * into the robe, the tie's edge came out through the sleeve as a nub, or crossed it at its end in a dark tick; lying flat
 * on the robe it flickered against it
 */
const BELT = { gap: 0.0015, th: 0.009, h: 0.02, round: 0.0045, flat: 0.0012, sink: 0.002, under: 0.064, fade: 0.025, elbow: [0.148, 0.1, -0.025] as V3, wrist: [0.144, -0.018, 0.03] as V3 };

/** buttons, the robe's belt, Ada's collar */
function trimPiece(id: CharId): Skinned {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged(BODY_BB[0], BODY_BB[1], 0.01);
  if (id === 'june' || id === 'felix') {
    const outer = outerPiece(id).f;
    const ys = id === 'june' ? [hy + 0.04, hy + 0.1, hy + 0.16] : [hy + 0.02, hy + 0.08, hy + 0.14, hy + 0.2];
    for (const y of ys) {
      // on the wearer's right front edge (the open front's edge)
      const xEdge = id === 'june' ? -(0.012 + 0.07 * ss(hy - 0.06, hy + d.shoulderY, y)) - 0.024 : -(0.034 + 0.035 * ss(hy + 0.08, hy + d.shoulderY, y)) - 0.01;
      const z = frontZ(outer, xEdge, y, 0.4, -0.1);
      const b = id === 'june' ? sdf((x, yy, zz) => Math.hypot(x - xEdge, yy - y, (zz - z) * 1.8) - 0.0072, [[xEdge - 0.01, y - 0.01, z - 0.01], [xEdge + 0.01, y + 0.01, z + 0.01]]) : sdf((x, yy, zz) => Math.hypot(x - xEdge, yy - y, (zz - z) * 2.5) - 0.0045, [[xEdge - 0.008, y - 0.008, z - 0.008], [xEdge + 0.008, y + 0.008, z + 0.008]]);
      T.add(b, y > hy + d.spine + 0.04 ? BI.chest : BI.spine, 0, 0);
    }
  } else if (id === 'okafor') {
    // the belt round the waist, a knot at his left hip, two ends hanging
    // (it lies on the robe's body (BELT), under its sleeves: a fixed hoop stood off the robe at the sides with daylight
    // under it, 10's portrait singles)
    const O = outerPiece(id);
    const outer = O.parts ? O.parts[0].f : O.f;
    const by = hy + OK_CINCH.y;
    const hang = [1, -1].map((s) => cone([BELT.elbow[0] * s, hy + BELT.elbow[1], BELT.elbow[2]], [BELT.wrist[0] * s, hy + BELT.wrist[1], BELT.wrist[2]], 0, 0));
    const belt = sdf(
      (x, y, z) => {
        // (flat under the hanging sleeve)
        const k = 1 - ss(BELT.under, BELT.under + BELT.fade, hang[x >= 0 ? 0 : 1](x, y, z));
        const th = BELT.th + (BELT.flat - BELT.th) * k, gap = BELT.gap * (1 - k) - BELT.sink * k, round = Math.min(BELT.round, th / 2);
        const a = Math.abs(outer(x, y, z) - gap - th / 2) - th / 2 + round;
        const b = Math.abs(y - by) - BELT.h / 2 + round;
        return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - round;
      },
      [
        [-0.2, by - 0.02, -0.2],
        [0.2, by + 0.02, 0.24],
      ],
    );
    T.add(belt, BI.hips, 0, 0);
    const kz = frontZ(outer, 0.05, by, 0.4, -0.1);
    T.add(sphere([0.05, by, kz + 0.004], 0.014), BI.hips, 0.006, 0);
    T.add(chain([[0.048, by - 0.006, kz + 0.006], [0.056, by - 0.06, kz + 0.01], [0.06, by - 0.12, kz + 0.012]], [0.009, 0.008, 0.008], 0.004), BI.hips, 0.004, 0);
    T.add(chain([[0.054, by - 0.004, kz + 0.006], [0.074, by - 0.05, kz + 0.006], [0.084, by - 0.095, kz + 0.004]], [0.009, 0.008, 0.008], 0.004), BI.hips, 0.004, 0);
  } else {
    // Ada's white rounded collar
    const top = topPiece(id).f;
    for (const s of [1, -1]) {
      const c: V3 = [0.03 * s, hy + d.neck - 0.012, 0];
      c[2] = frontZ(top, c[0], c[1], 0.4, -0.1) + 0.001;
      T.add(sdf((x, y, z) => Math.max(Math.hypot((x - c[0]) / 1.2, y - c[1]) - 0.028, Math.abs(z - c[2]) - 0.003), [[c[0] - 0.04, c[1] - 0.04, c[2] - 0.01], [c[0] + 0.04, c[1] + 0.04, c[2] + 0.01]]), BI.chest, 0.004, 0);
    }
  }
  void J;
  return { T, f: T.eval, cell: id === 'okafor' ? 0.0026 : 0.0016 };
}

// ---------------------------------------------------------------- shoes (foot space: origin at the ankle, +Z to the toes)
function shoeField(id: CharId, part: 'upper' | 'sole'): Tagged {
  const d = DIMS[id];
  const a = d.ankle;
  const L = d.foot;
  const T = new Tagged([-0.08, -0.1, -0.08], [0.08, 0.06, 0.16], 0.01);
  if (id === 'okafor') {
    // felt slippers: low and soft, a rounded toe, a folded heel
    if (part === 'upper') T.add(chain([[0, -a * 0.55, -0.014], [0, -a * 0.68, 0.035], [0, -a * 0.74, L - 0.035]], [0.027, 0.03, 0.026], 0.012), 0, 0, 0);
    else T.add(box([0, -a + 0.006, L * 0.38 - 0.012], [0.03, 0.006, L * 0.52], 0.006), 0, 0, 0);
    return T;
  }
  const w = id === 'ada' ? 0.88 : 1;
  if (part === 'upper') {
    // a soft sneaker: a rounded upper and an ankle collar the trouser hem tucks over
    T.add(chain([[0, -a * 0.35, -0.014], [0, -a * 0.6, 0.032], [0, -a * 0.72, L - 0.034]], [0.029 * w, 0.031 * w, 0.026 * w], 0.012), 0, 0, 0);
    T.add(cone([0, -a * 0.2, -0.008], [0, 0.004, -0.004], 0.026 * w, 0.024 * w), 0, 0.01, 0);
  } else {
    T.add(box([0, -a + 0.0075, L * 0.38 - 0.012], [0.032 * w, 0.0075, L * 0.54], 0.007), 0, 0, 0);
  }
  return T;
}

// ---------------------------------------------------------------- neck (figure space, rigid on the neck bone)
function neckField(id: CharId): Tagged {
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

// ---------------------------------------------------------------- extras (figure space, rigid on the chest)
function glassesField(id: CharId, part: 'frame' | 'lens'): Tagged {
  const d = DIMS[id];
  const hy = hipHeight(d);
  const T = new Tagged([-0.15, hy, -0.15], [0.15, hy + 0.45, 0.2], 0.01);
  const outer = outerPiece(id).f;
  const gy = hy + d.chest + 0.012;
  const z0 = frontZ(outer, 0, gy, 0.4, -0.1);
  // the glasses hang folded on the cord at the robe's V: two rounded lens rims side by side, tilted
  const m = M4().makeTranslation(0, gy, z0 + 0.012).multiply(M4().makeRotationX(-0.25));
  const rim = (cx: number) =>
    sdf((x, y, z) => {
      const q = Math.hypot(Math.max(Math.abs(x - cx) - 0.008, 0), Math.max(Math.abs(y) - 0.004, 0)) - 0.011;
      return part === 'frame' ? Math.hypot(Math.abs(q) - 0.0012 + 0.0012, Math.max(Math.abs(z) - 0.0015, 0)) - 0.0017 : Math.max(q, Math.abs(z) - 0.0008);
    }, [[cx - 0.03, -0.025, -0.01], [cx + 0.03, 0.025, 0.01]]);
  T.add(xform(rim(0.022), m), BI.chest, 0, 0);
  T.add(xform(rim(-0.022), m), BI.chest, 0.001, 0);
  if (part === 'frame') {
    T.add(xform(cone([-0.006, 0.006, 0], [0.006, 0.006, 0], 0.0018, 0.0018), m), BI.chest, 0.002, 0);
    // the cord: from each temple tip up round the back of the neck
    for (const s of [1, -1]) {
      const p0: V3 = [0.044 * s, gy + 0.008, z0 + 0.006];
      T.add(chain([p0, [0.07 * s, hy + d.chest + 0.07, frontZ(outer, 0.07 * s, hy + d.chest + 0.07, 0.4, -0.1) + 0.002], [0.062 * s, hy + d.neck - 0.002, -0.004], [0.03 * s, hy + d.neck + 0.002, -0.05], [0, hy + d.neck + 0.002, -0.058]], [0.0014, 0.0014, 0.0014, 0.0014, 0.0014], 0.001), BI.chest, 0.001, 0);
    }
  }
  return T;
}

function packField(id: CharId): Tagged {
  const d = DIMS[id];
  const J = bindJoints(id);
  const hy = hipHeight(d);
  const T = new Tagged([-0.2, hy - 0.05, -0.3], [0.2, hy + 0.4, 0.16], 0.01);
  const top = topPiece(id).f;
  const bz = -(d.chestR[2] + 0.052);
  const by = hy + d.chest - 0.02;
  // the pack: a soft rounded box, a front pocket, a top loop
  T.add(box([0, by, bz], [0.072, 0.088, 0.04], 0.032), BI.chest, 0, 0);
  T.add(box([0, by - 0.035, bz - 0.04], [0.054, 0.042, 0.016], 0.016), BI.chest, 0.008, 0);
  T.add(sdf((x, y, z) => Math.hypot(Math.hypot(x, y - (by + 0.092)) - 0.016, z - bz) - 0.004, [[-0.03, by + 0.06, bz - 0.01], [0.03, by + 0.12, bz + 0.01]]), BI.chest, 0.003, 0);
  // straps: from the pack's top, over each shoulder, down the front to under the arms
  for (const s of [1, -1]) {
    const pts: V3[] = [];
    const ys = [hy + d.shoulderY + 0.02, hy + d.shoulderY - 0.02, hy + d.chest, hy + d.chest - 0.06];
    pts.push([0.045 * s, by + 0.06, bz + 0.02], [0.06 * s, hy + d.shoulderY + 0.035, -0.02]);
    for (const y of ys.slice(1)) {
      const x = 0.062 * s + (y < hy + d.chest ? 0.012 * s : 0);
      pts.push([x, y, frontZ(top, x, y, 0.4, -0.1) + 0.004]);
    }
    T.add(chain(pts, pts.map(() => 0.007), 0.004), BI.chest, 0.004, 0);
  }
  void J;
  return T;
}

// ---------------------------------------------------------------- the hand (hand space, skinned to HAND_BONES)
function rotX(v: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

/** bind-pose pivots of the hand's bones (hand space) */
export function handBindJoints(): V3[] {
  const P: V3[] = [[0, 0, 0]];
  for (const fg of HAND.fingers) {
    const root: V3 = [fg.x, 0.001, fg.z];
    const d1 = rotX([0, 0, 1], HAND.bindCurl);
    P.push(root, addv(root, d1, fg.l1));
  }
  const tr = HAND.thumb.root;
  P.push(tr, addv(tr, HAND.thumbDir, HAND.thumb.l1));
  return P;
}

/** the hand (keep: only the primitives on these bones, for the occlusion each finger gets from its own chain: HAND_AO) */
function handField(keep?: (bone: number) => boolean): Tagged {
  const T0 = new Tagged([-0.06, -0.06, -0.06], [0.06, 0.06, 0.13], 0.008);
  const T = keep ? ({ add: (f: SDF, bone: number, k: number, region: number) => (keep(bone) ? T0.add(f, bone, k, region) : f) } as Tagged) : T0;
  const P = HAND.palm;
  // the wrist (reaches up into the cuff) and a soft rounded palm, a little wider at the knuckles
  // (2 cm up into it, not 3.4: bent up at the wrist, its far end swung out through the underside of the sleeve, June's wrist
  // through her cardigan as she held the spoon up, 09~speed-limits at 10.5-17.1 s)
  T.add(cone([0, 0.001, -0.02], [0, 0, 0.008], 0.0185, 0.0192), 0, 0, 0);
  T.add(box([0, 0, P.len * 0.5 + 0.004], [P.w, P.th, P.len * 0.5], P.th * 0.92), 0, 0.012, 0);
  T.add(ellipsoid([0.002, 0.002, P.len * 0.62], [P.w + 0.003, P.th + 0.002, P.len * 0.42]), 0, 0.01, 0);
  // the heel of the thumb
  T.add(ellipsoid([0.012, -0.006, 0.018], [0.012, 0.009, 0.016]), 0, 0.01, 0);
  // three fingers, two segments each (bind curl), the tips rounded
  HAND.fingers.forEach((fg, i) => {
    const root: V3 = [fg.x, 0.001, fg.z];
    const d1 = rotX([0, 0, 1], HAND.bindCurl);
    const k1 = addv(root, d1, fg.l1);
    const d2 = rotX([0, 0, 1], HAND.bindCurl * 2);
    const tip = addv(k1, d2, fg.l2);
    T.add(cone(addv(root, d1, -0.006), k1, fg.r * 1.02, fg.r * 0.96), 1 + i * 2, 0.005, 0);
    T.add(cone(k1, tip, fg.r * 0.96, fg.r * 0.86), 2 + i * 2, 0.003, 0);
  });
  // the thumb: from the heel, two segments
  const tr = HAND.thumb.root;
  const k1 = addv(tr, HAND.thumbDir, HAND.thumb.l1);
  const d2 = nrm(rotX(HAND.thumbDir, HAND.thumbBend));
  const tip = addv(k1, [d2[0] * 0.85, d2[1], d2[2]], HAND.thumb.l2);
  T.add(cone(tr, k1, HAND.thumb.r, HAND.thumb.r * 0.92), 7, 0.008, 0);
  T.add(cone(k1, tip, HAND.thumb.r * 0.92, HAND.thumb.r * 0.82), 8, 0.003, 0);
  return T0;
}

/**
 * HAND_AO: the hand's occlusion by rays (HOLLOW_AO), each vertex against the palm and its own finger (its bones' chains,
 * by its skin weights): the fingers are sculpted side by side, merged, and the old bake darkened the grooves between them
 * to its floor; posed apart they showed as grey streaks across the back of the fingers (Felix's knuckles on the page, 17
 * at 36 s). The crease where a finger meets the palm keeps a soft shade.
 */
const HAND_AO = { far: 0.02, rays: 16 };
const handChain = (bone: number) => (bone === 0 ? 0 : bone <= 6 ? 1 + ((bone - 1) >> 1) : 4);
function bakeHandAO(g: THREE.BufferGeometry) {
  const fields: SDF[] = [0, 1, 2, 3, 4].map((c) => handField((b) => b === 0 || handChain(b) === c).eval);
  const P = g.getAttribute('position'), N = g.getAttribute('normal');
  const SI = g.getAttribute('skinIndex'), SW = g.getAttribute('skinWeight');
  const AO = new Float32Array(P.count);
  const seen = new Float64Array(5);
  for (let v = 0; v < P.count; v++) {
    seen.fill(-1);
    let ao = 0, wt = 0;
    for (let q = 0; q < 4; q++) {
      const w = SW.getComponent(v, q);
      if (w <= 0.001) continue;
      const c = handChain(SI.getComponent(v, q));
      if (seen[c] < 0) seen[c] = hollowSeen(P.getX(v), P.getY(v), P.getZ(v), N.getX(v), N.getY(v), N.getZ(v), fields[c], HAND_AO.far, HAND_AO.rays);
      ao += hollowAO(seen[c]) * w;
      wt += w;
    }
    AO[v] = wt > 0 ? ao / wt : 1;
  }
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
}

// ---------------------------------------------------------------- lids, lashes, brows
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
function lashField(id: CharId): Tagged {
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
function browField(id: CharId): Tagged {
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

/**
 * SMALL HOLLOWS' OCCLUSION, by rays (the ear's bowl, the hand). bakeAO's five taps along the normal count a hollow's depth
 * again at every tap, so anything deeper than reach * 2.3 / strength (2.3 mm on the head) sits at its floor: the ear's 7 mm
 * bowl baked 0.25 all over, a flat dark disc in shadow (17 at 36 s, Felix's left ear), where the open sky over it is ~0.7.
 * HOLLOW_AO casts `rays` cosine-spread rays out to `far` and counts what each meets, nearer hits more; the occlusion is
 * 1 - str * (1 - seen), never under `floor`.
 */
const HOLLOW_AO = { rays: 24, far: 0.03, steps: 24, hit: 0.0003, start: 0.0008, soft: 1, str: 1, floor: 0.3 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
function hollowSeen(px: number, py: number, pz: number, nx: number, ny: number, nz: number, f: SDF, far = HOLLOW_AO.far, rays = HOLLOW_AO.rays) {
  const { steps, hit, start } = HOLLOW_AO;
  // a frame round the normal
  const ax = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let tx = ny * ax[2] - nz * ax[1], ty = nz * ax[0] - nx * ax[2], tz = nx * ax[1] - ny * ax[0];
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl; ty /= tl; tz /= tl;
  const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
  let seen = 0;
  for (let i = 0; i < rays; i++) {
    // cosine-weighted (a disc's even spread lifted onto the hemisphere)
    const r = Math.sqrt((i + 0.5) / rays), a = i * GOLDEN;
    const u = r * Math.cos(a), v = r * Math.sin(a), w = Math.sqrt(Math.max(0, 1 - r * r));
    const dx = tx * u + bx * v + nx * w, dy = ty * u + by * v + ny * w, dz = tz * u + bz * v + nz * w;
    let t = start, met = far;
    for (let k = 0; k < steps && t < far; k++) {
      const d = f(px + dx * t, py + dy * t, pz + dz * t);
      if (d < hit) { met = t; break; }
      t += Math.max(d, 0.0006);
    }
    seen += met >= far ? 1 : (met / far) ** HOLLOW_AO.soft;
  }
  return seen / rays;
}
const hollowAO = (seen: number) => Math.max(HOLLOW_AO.floor, 1 - HOLLOW_AO.str * (1 - seen));

/** the ears' occlusion by rays (HOLLOW_AO) within EAR_AO.near of the ear's lobe, blended into the head's by EAR_AO.fade */
const EAR_AO = { near: 0.002, fade: 0.008 };
function earHollows(g: THREE.BufferGeometry, id: CharId, f: SDF) {
  const lobes = [1, -1].map((s) => xform(ellipsoid([0, 0, 0], FACE[id].ear.r), earFrame(id, s)));
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), A = g.getAttribute('ao') as THREE.BufferAttribute;
  for (let v = 0; v < P.count; v++) {
    const x = P.getX(v), y = P.getY(v), z = P.getZ(v);
    const k = 1 - ss(EAR_AO.near, EAR_AO.fade, Math.min(lobes[0](x, y, z), lobes[1](x, y, z)));
    if (k <= 0) continue;
    const ao = hollowAO(hollowSeen(x, y, z, N.getX(v), N.getY(v), N.getZ(v), f));
    A.setX(v, A.getX(v) + (ao - A.getX(v)) * k);
  }
}

function meshRigid(T: Tagged | SDF, cell: number, aoReach: number, aoStr: number, aoField?: SDF, bb?: [V3, V3]) {
  const f = T instanceof Tagged ? T.eval : T;
  const box = bb ?? (T instanceof Tagged ? ([T.S.min, T.S.max] as [V3, V3]) : BIG);
  const g = meshSparse(f, box[0], box[1], cell);
  bakeAO(g, aoField ?? f, aoReach, aoStr, 0.25);
  return g;
}

/**
 * a parted garment's occlusion: each part darkened by the other parts (and `occ`) only where it lies outside them, and
 * along the arm only round its top, where the tube and the stub move as one (SLEEVE.end); further down, the arm and the
 * body's side beside it go their own ways (the arm hangs at the side or reaches out), so there each counts only itself and
 * `occ` (that contact baked in, the sleeve's back and the shirt's side under the arm showed dark smudges as the arm moved
 * away: 08 at 13.6 s)
 */
function bakePartAO(g: THREE.BufferGeometry, own: SDF, others: SDF, occ: SDF | undefined, reach: number, str: number, floor: number, J: ReturnType<typeof bindJoints>) {
  bakeAO(g, sdf((x, y, z) => Math.min(own(x, y, z), others(x, y, z), occ ? occ(x, y, z) : 1e9)), reach, str, floor);
  const A = (g.getAttribute('ao').array as Float32Array).slice();
  bakeAO(g, occ ? sdf((x, y, z) => Math.min(own(x, y, z), occ(x, y, z))) : own, reach, str, floor);
  const B = g.getAttribute('ao').array as Float32Array;
  const P = g.getAttribute('position');
  for (let v = 0; v < P.count; v++) {
    const p: V3 = [P.getX(v), P.getY(v), P.getZ(v)];
    const a = armU(p, J);
    const near = 1 - ss(SLEEVE.near * 0.8, SLEEVE.near, a.d);
    const down = ss(SLEEVE.end, SLEEVE.end + SLEEVE.own, a.u);
    // (round the top of the arm the union's, under the other part or not, as the one-piece garment was: a tube's back sunk in
    // the shirt's back in the bind pose, lit there as open cloth, showed lighter than the stub round it as the arm swung, 08
    // at 13.6 s; down the arm each part's own)
    const k = Math.max(near * (1 - down), ss(-0.006, -0.001, others(...p)) * (1 - near * down));
    B[v] += (A[v] - B[v]) * k;
  }
}

/** one geometry from several with the same attributes */
function mergeGeo(gs: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(gs[0].attributes)) {
    const a0 = gs[0].getAttribute(name) as THREE.BufferAttribute;
    const arr = new (a0.array.constructor as Float32ArrayConstructor)(gs.reduce((n, g) => n + g.getAttribute(name).array.length, 0));
    let o = 0;
    for (const g of gs) {
      arr.set(g.getAttribute(name).array as Float32Array, o);
      o += g.getAttribute(name).array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, a0.itemSize));
  }
  const idx = new Uint32Array(gs.reduce((n, g) => n + g.getIndex()!.count, 0));
  let o = 0;
  let base = 0;
  for (const g of gs) {
    const I = g.getIndex()!.array;
    for (let i = 0; i < I.length; i++) idx[o + i] = I[i] + base;
    o += I.length;
    base += g.getAttribute('position').count;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** bake with the vertices lifted UNDER.lift out along their normals, then put them back */
function underBake(g: THREE.BufferGeometry, bake: () => void) {
  const P = g.getAttribute('position') as THREE.BufferAttribute;
  const N = g.getAttribute('normal') as THREE.BufferAttribute;
  const keep = (P.array as Float32Array).slice();
  for (let v = 0; v < P.count; v++) P.setXYZ(v, P.getX(v) + N.getX(v) * UNDER.lift, P.getY(v) + N.getY(v) * UNDER.lift, P.getZ(v) + N.getZ(v) * UNDER.lift);
  bake();
  (P.array as Float32Array).set(keep);
}

function meshSkinned(S: Skinned, aoReach: number, aoStr: number, nBones = NBONES, soft = 0.014) {
  let g: THREE.BufferGeometry;
  const parts = S.parts;
  if (parts) {
    g = mergeGeo(
      parts.map((p, i) => {
        const gp = meshSparse(p.f, p.T.S.min, p.T.S.max, S.cell);
        const others = sdf((x, y, z) => {
          let d = 1e9;
          for (let j = 0; j < parts.length; j++) if (j !== i) d = Math.min(d, parts[j].f(x, y, z));
          return d;
        });
        bakePartAO(gp, p.ao ?? p.f, others, S.occ, aoReach, aoStr, 0.3, S.J!);
        // (the tube and the stub over it weighted alike round the top of the upper arm: bakeSkinArm)
        const weigh = (body: Tagged, tube: Tagged) => (p.top ? bakeSkinArm(gp, body, tube, p.top.J, nBones, soft) : bakeSkin(gp, body, nBones, soft));
        // (an under-layer: the layer over it's weights everywhere, sampled UNDER.lift out along its normals)
        if (S.over) underBake(gp, () => weigh(S.over!.body, S.over!.tube));
        else weigh(p.top?.T ?? p.T, p.T);
        // (which part each vertex is, for the QA's ID pass: 0 the body, 1 the sleeves; a tube showing through its own stub)
        gp.setAttribute('part', new THREE.BufferAttribute(new Float32Array(gp.getAttribute('position').count).fill(i), 1));
        return gp;
      }),
    );
  } else {
    g = meshSparse(S.f, S.T.S.min, S.T.S.max, S.cell);
    bakeAO(g, S.ao ?? (S.occ ? sdf((x, y, z) => Math.min(S.f(x, y, z), S.occ!(x, y, z))) : S.f), aoReach, aoStr, 0.3);
    bakeSkin(g, S.T, nBones, soft);
  }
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

const FACEPIECES = ['head', 'hair', 'neck', 'lidU', 'lidD', 'lash', 'brow'];
export const PIECES: Record<CharId, string[]> = {
  june: [...FACEPIECES, 'top', 'outer', 'legs', 'trim', 'shoe', 'sole'],
  felix: [...FACEPIECES, 'top', 'outer', 'arms', 'legs', 'trim', 'shoe', 'sole'],
  okafor: [...FACEPIECES, 'top', 'outer', 'legs', 'trim', 'shoe', 'sole', 'glasses', 'lens'],
  ada: [...FACEPIECES, 'top', 'outer', 'legs', 'trim', 'shoe', 'sole', 'pack', 'bands'],
};
/** the shared hand: bake it once as piece 'hand' of any character */
export const HAND_PIECE = 'hand';

/** build one piece (in a worker) */
export function buildPiece(id: CharId, piece: string): GeoData {
  const t0 = performance.now();
  let g: THREE.BufferGeometry;
  switch (piece) {
    case 'head': {
      const T = headSculpt(id);
      const hf = HAIR[id]().eval;
      const hfield = T.eval;
      const aoF = sdf((x, y, z) => Math.min(hfield(x, y, z), hf(x, y, z)));
      g = meshRigid(T, 0.0019, 0.004, 0.55, aoF, [T.S.min, T.S.max]);
      earHollows(g, id, aoF);
      break;
    }
    case 'hair': {
      const T = HAIR[id]();
      const hb = headExact(id);
      const hf = T.eval;
      g = meshRigid(T, 0.002, 0.004, 0.6, sdf((x, y, z) => Math.min(hf(x, y, z), hb(x, y, z))), [T.S.min, T.S.max]);
      break;
    }
    case 'bands':
      g = meshRigid(adaBands(), 0.0012, 0.002, 0.3);
      break;
    case 'neck':
      g = meshRigid(neckField(id), 0.0026, 0.006, 0.4);
      break;
    case 'top': {
      const S = topPiece(id);
      const O = outerPiece(id);
      S.occ = O.f;
      // (its sleeves and shoulders bend as the layer over them does: UNDER)
      if (S.parts && O.parts) S.over = { body: O.parts[0].T, tube: O.parts[1].T };
      g = meshSkinned(S, 0.006, 0.8);
      break;
    }
    case 'outer':
      g = meshSkinned(outerPiece(id), 0.006, 0.5);
      break;
    case 'legs': {
      const S = legsPiece(id);
      const outer = outerPiece(id).f;
      const self = S.f;
      S.ao = sdf((x, y, z) => Math.min(self(x, y, z), outer(x, y, z)));
      g = meshSkinned(S, 0.006, 0.6);
      break;
    }
    case 'arms':
      g = meshSkinned(armsPiece(id), 0.005, 0.4);
      break;
    case 'trim':
      g = meshSkinned(trimPiece(id), 0.003, 0.4);
      break;
    case 'shoe':
      g = meshRigid(shoeField(id, 'upper'), 0.0022, 0.004, 0.5);
      break;
    case 'sole':
      g = meshRigid(shoeField(id, 'sole'), 0.002, 0.003, 0.3);
      break;
    case 'glasses':
      g = meshRigid(glassesField(id, 'frame'), 0.0007, 0.001, 0.2);
      break;
    case 'lens':
      g = meshRigid(glassesField(id, 'lens'), 0.0008, 0.001, 0.1);
      break;
    case 'pack':
      g = meshRigid(packField(id), 0.0026, 0.006, 0.5);
      break;
    case 'hand': {
      const T = handField();
      g = meshSparse(T.eval, T.S.min, T.S.max, 0.0012);
      bakeSkin(g, T, 9, 0.0035);
      bakeHandAO(g);
      break;
    }
    case 'lidU':
    case 'lidD':
      g = meshRigid(lidField(id, piece === 'lidU' ? 'U' : 'D'), 0.0009, 0.002, 0.3);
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
  return toGeoData(g, performance.now() - t0);
}

/** (look-dev tests) the raw fields */
export const _fields = { headExact, headSculpt, HAIR, topPiece, outerPiece, legsPiece };
