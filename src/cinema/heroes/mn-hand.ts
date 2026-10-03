import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { ANATOMY, NBONES, boneFrames, boneOf, clonePose, restPose, solveGrip, handField, buildHandGeometry, skinMaterial, type HandPose } from './ay-hand.ts';
import type { MnPhone, ThumbState } from './mn-phone.ts';

/**
 * THE HAND (No. 11 "Sable-Mini"; builder A; part of heroes/mn-phone.ts): your
 * right hand holding the phone. No. 02's anatomical SDF hand (heroes/ay-hand.ts)
 * meshed ONCE in a grip solved against the phone's own shape (the fingers
 * curl round the left edge until they touch; the pads flatten against the
 * aluminium), skinned, and its thumb posed every sub-frame by a small IK so
 * the thumb's pad lands on a screen point (UI points) at a given lift: it
 * touches the glass and never passes through it (lift >= 0 by construction:
 * the pad's surface point is the IK target).
 *
 * Used through MnPhone (phone.update(t, { thumb: { x, y, lift } })); you don't
 * need to touch this file. Constants for the grip are at the top (GRIP).
 */

/** the grip, in the phone's frame (metres; the hand is scaled ×10 into world units) */
export const GRIP = {
  /** fingers point up-left by this angle (rad) from the phone's -x */
  angle: 0.62,
  /** the wrist joint (hand origin) in the phone's frame, metres */
  wrist: new THREE.Vector3(0.05, -0.083, -0.0175),
  /** extra roll of the hand about its fingers' axis (rad): + turns the palm up toward the screen side */
  roll: 0.18,
  /** the thumb's rest: where it hovers when no thumb target is given (UI points, lift mm) */
  rest: { x: 352, y: 640, lift: 7 },
  /** skin tone (sRGB) */
  skin: 0xc99a82,
};

/** the phone as an SDF in its own frame (metres) */
function phoneSDF(x: number, y: number, z: number) {
  const hw = 0.0356, hh = 0.0734, hd = 0.00395, r = 0.0108, e = 0.0016;
  // a rounded rectangle in plan, with softly rounded sides
  const qx = Math.abs(x) - (hw - r);
  const qy = Math.abs(y) - (hh - r);
  const plan = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const qz = Math.abs(z) - (hd - e);
  const d2x = Math.max(plan + e, 0);
  const d2z = Math.max(qz, 0);
  return Math.hypot(d2x, d2z) + Math.min(Math.max(plan + e, qz), 0) - e;
}

function handBasis() {
  const a = GRIP.angle;
  const X = new THREE.Vector3(-Math.cos(a), Math.sin(a), 0);
  let Y = new THREE.Vector3(0, 0, -1);
  // roll about X
  Y = Y.applyAxisAngle(X, GRIP.roll);
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(GRIP.wrist);
}

/** the grip pose: start open, curl the four fingers round the phone until they touch */
function gripPose(): HandPose {
  const P0 = restPose();
  P0.fingers.forEach((f, i) => {
    f.flex = [0.25 + i * 0.04, 0.2, 0.1];
    f.yaw = [0.06, 0.0, -0.05, -0.12][i];
  });
  P0.thumb = { flex0: 0.35, swing: 0.25, roll: 0.5, flex: [0.25, 0.2] };
  P0.armDir = [-0.95, -0.15, 0.25];
  const H = handBasis();
  const inv = H.clone().invert();
  // obstacle in the hand frame: hand point -> phone point
  const M = H.elements;
  const obstacle = (x: number, y: number, z: number) => {
    const px = M[0] * x + M[4] * y + M[8] * z + M[12];
    const py = M[1] * x + M[5] * y + M[9] * z + M[13];
    const pz = M[2] * x + M[6] * y + M[10] * z + M[14];
    return phoneSDF(px, py, pz);
  };
  void inv;
  const P = solveGrip(P0, obstacle, { press: 0.0009 });
  // the thumb is posed live; keep the solver's finger result
  P.thumb = { ...P0.thumb };
  return P;
}

let cached: Promise<{ geo: THREE.BufferGeometry; pose: HandPose }> | null = null;
function handGeometry() {
  if (!cached)
    cached = (async () => {
      const pose = gripPose();
      const H = handBasis();
      const M = H.elements;
      const obstacle = (x: number, y: number, z: number) => phoneSDF(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
      const field = handField(pose, { obstacle, carveK: 0.0012 });
      const geo = buildHandGeometry(pose, field, { cell: 0.00085, occluder: obstacle });
      geo.computeBoundingSphere();
      return { geo, pose };
    })();
  return cached;
}

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();

export class MnHand {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  readonly pose: HandPose;
  private readonly local = handBasis();
  private readonly fill: THREE.PointLight;

  private constructor(cin: Cinema, geo: THREE.BufferGeometry, pose: HandPose) {
    this.pose = pose;
    this.mat = skinMaterial({ color: GRIP.skin });
    this.mat.envMap = cin.envMap;
    this.mat.envMapIntensity = 0.04;
    this.group.add(this.root);
    this.bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      this.root.add(b);
      return b;
    });
    const bind = boneFrames(pose);
    this.bones.forEach((b, i) => b.matrix.copy(bind[i]));
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones), this.mesh.matrixWorld);
    // a faint cool fill from the window side so the back of the hand isn't a void
    this.fill = new THREE.PointLight(0x6f86a8, 0, 6, 2);
    this.group.add(this.fill);
  }

  static async create(cin: Cinema) {
    const { geo, pose } = await handGeometry();
    return new MnHand(cin, geo, pose);
  }

  /** the thumb pad's surface point in the hand frame for a pose */
  private padPoint(P: HandPose, out = new THREE.Vector3()) {
    const F = boneFrames(P)[boneOf(4, 2)];
    const D = ANATOMY.digits[4];
    const L = D.len[2];
    const r = (D.r[2] + D.r[3]) * 0.5;
    return out.set(L * 0.5, -r * 1.02, 0).applyMatrix4(F);
  }

  /** IK: thumb angles so its pad lands on `target` (hand frame, metres) */
  private solveThumb(target: THREE.Vector3): HandPose {
    const P = clonePose(this.pose);
    const q0 = [0.35, 0.25, 0.25, 0.2];
    const q = [...q0];
    const set = (v: number[]) => {
      P.thumb.flex0 = v[0];
      P.thumb.swing = v[1];
      P.thumb.flex[0] = v[2];
      P.thumb.flex[1] = v[3];
    };
    const lo = [-0.3, -0.6, -0.4, -0.3];
    const hi = [1.2, 1.2, 1.3, 1.4];
    const lam = 0.0004;
    const cur = new THREE.Vector3();
    const tmp = new THREE.Vector3();
    for (let it = 0; it < 14; it++) {
      set(q);
      this.padPoint(P, cur);
      const err = tmp.copy(target).sub(cur);
      if (err.lengthSq() < 1e-10) break;
      // finite-difference Jacobian (3 × 4)
      const J: number[][] = [];
      const h = 1e-3;
      for (let j = 0; j < 4; j++) {
        const qq = [...q];
        qq[j] += h;
        set(qq);
        const p = this.padPoint(P, new THREE.Vector3());
        J.push([(p.x - cur.x) / h, (p.y - cur.y) / h, (p.z - cur.z) / h]);
      }
      // damped least squares: dq = Jᵀ (J Jᵀ + λ I)⁻¹ e
      const A = new THREE.Matrix3();
      const a = A.elements;
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          let s = 0;
          for (let j = 0; j < 4; j++) s += J[j][r] * J[j][c];
          a[c * 3 + r] = s + (r === c ? lam * 0.01 : 0);
        }
      A.invert();
      const y = err.clone().applyMatrix3(A);
      for (let j = 0; j < 4; j++) {
        const d = J[j][0] * y.x + J[j][1] * y.y + J[j][2] * y.z;
        // pull gently back toward the natural pose (regularizer)
        q[j] = Math.min(hi[j], Math.max(lo[j], q[j] + d * 0.85 + (q0[j] - q[j]) * 0.01));
      }
    }
    set(q);
    return P;
  }

  /** pose the hand on the phone (world), the thumb at `thumb` (UI points, lift mm) */
  update(t: number, phone: MnPhone, thumb: ThumbState | null, presence: number, light: THREE.Color, lum: number) {
    // the hand's world frame: phone frame (scaled ×10: metres -> decimetres) × the grip
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(phone.phone.matrixWorld).multiply(_m.makeScale(10, 10, 10)).multiply(this.local);
    this.root.matrixWorldNeedsUpdate = true;
    this.root.updateMatrixWorld(true);
    const th = thumb ?? GRIP.rest;
    // the target: the glass point (phone local, metres) + the normal × lift
    const gp = phone.ptToWorld(th.x, th.y, _v.clone());
    const n = phone.screenNormal();
    gp.addScaledVector(n, (Math.max(0, th.lift) / 1000) * 10);
    // world -> hand frame (metres)
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const target = gp.applyMatrix4(inv);
    const P = this.solveThumb(target);
    // small idle life in the fingers
    const F = boneFrames(P);
    this.bones.forEach((b, i) => {
      b.matrix.copy(F[i]);
      b.matrixWorldNeedsUpdate = true;
    });
    this.root.updateMatrixWorld(true);
    const u = this.mat.userData.uniforms;
    if (u) u.uTime.value = t;
    this.mat.opacity = presence;
    this.mat.transparent = presence < 0.999;
    // the screen light on the thumb: a soft point just in front of the glass
    this.fill.position.copy(phone.screenPoint(0.5, 0.55)).addScaledVector(n, 0.6);
    this.fill.color.copy(light);
    this.fill.intensity = lum * 0.9;
  }
}
