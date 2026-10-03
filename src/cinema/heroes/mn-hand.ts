import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { ANATOMY, NBONES, boneFrames, clonePose, restPose, solveGrip, handField, buildHandGeometry, skinMaterial, type HandPose } from './ay-hand.ts';
import type { MnPhone, ThumbState } from './mn-phone.ts';

/**
 * THE HAND (No. 11 "Sable-Mini"; builder A; part of heroes/mn-phone.ts): your
 * right hand holding the phone. No. 02's anatomical SDF hand (heroes/ay-hand.ts)
 * meshed ONCE in a grip solved against the phone's own shape (the fingers
 * curl round the left edge until their tips meet the aluminium band, never
 * over the glass; the pads flatten against the metal), skinned, and its
 * thumb posed every sub-frame by a small Gauss-Newton IK so the thumb's pad
 * lands on a screen point (UI points) at a given lift: it touches the glass
 * and never passes through it (the pad's surface point is the target, lift >= 0).
 *
 * Used through MnPhone (phone.update(t, { thumb: { x, y, lift } })); callers
 * don't touch this file. The grip's constants are at the top (GRIP).
 */

/** the grip: the hand's frame in the phone's frame (metres; the hand is scaled ×10 into world units) */
export const GRIP = {
  /** hand X (fingers), Y (back of the hand) in the phone's frame; Z = X × Y (thumb toward -Z) */
  X: new THREE.Vector3(-0.879, 0.477, -0.015),
  Y: new THREE.Vector3(0.009, -0.014, -1.0),
  /** the wrist joint (hand origin) in the phone's frame */
  wrist: new THREE.Vector3(0.0688, -0.0688, -0.0228),
  /** the thumb's rest: where it hovers when no thumb target is given (UI points, lift mm) */
  rest: { x: 330, y: 650, lift: 8 },
  /** the IK's natural thumb (flex0, swing, roll, MCP, IP) and its limits */
  q0: [0.5, 0.05, -0.6, 0.8, 0.7],
  lo: [-0.3, -0.9, -1.5, -0.3, -0.2],
  hi: [1.2, 1.2, 1.2, 1.25, 1.45],
  skin: 0xc99a82,
};

/** the phone as an SDF in its own frame (metres) */
function phoneSDF(x: number, y: number, z: number) {
  const hw = 0.0356, hh = 0.0734, hd = 0.00395, r = 0.0108, e = 0.0016;
  const qx = Math.abs(x) - (hw - r);
  const qy = Math.abs(y) - (hh - r);
  const plan = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const qz = Math.abs(z) - (hd - e);
  const d2x = Math.max(plan + e, 0);
  const d2z = Math.max(qz, 0);
  return Math.hypot(d2x, d2z) + Math.min(Math.max(plan + e, qz), 0) - e;
}

/**
 * The grip obstacle: the phone plus a slab rising from its glass (so curling
 * fingers meet a "wall" level with the screen and stop on the band, not on
 * the display).
 */
function gripSDF(x: number, y: number, z: number) {
  const hw = 0.0356 + 0.0004, hh = 0.0734 + 0.0004, r = 0.0108;
  const qx = Math.abs(x) - (hw - r);
  const qy = Math.abs(y) - (hh - r);
  const plan = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const above = Math.max(plan, 0.0025 - z, z - 0.05);
  return Math.min(phoneSDF(x, y, z), above);
}

function handBasis() {
  const X = GRIP.X.clone().normalize();
  const Y = GRIP.Y.clone().addScaledVector(X, -GRIP.Y.dot(X)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(GRIP.wrist);
}

function inHand(f: (x: number, y: number, z: number) => number) {
  const M = handBasis().elements;
  return (x: number, y: number, z: number) => f(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
}

/** the grip pose: start open, curl the four fingers round the phone until they touch */
function gripPose(): HandPose {
  const P0 = restPose();
  P0.fingers.forEach((f, i) => {
    f.flex = [0.2 + i * 0.05, 0.15, 0.08];
    f.yaw = [0.05, 0.0, -0.05, -0.12][i];
  });
  const q = GRIP.q0;
  P0.thumb = { flex0: q[0], swing: q[1], roll: q[2], flex: [q[3], q[4]] };
  P0.armDir = [-0.95, -0.1, 0.2];
  const P = solveGrip(P0, inHand(gripSDF), { press: 0.0006 });
  P.thumb = { ...P0.thumb, flex: [...P0.thumb.flex] as [number, number] };
  return P;
}

let cached: Promise<{ geo: THREE.BufferGeometry; pose: HandPose }> | null = null;
function handGeometry() {
  if (!cached)
    cached = (async () => {
      const pose = gripPose();
      const obstacle = inHand(phoneSDF);
      const field = handField(pose, { obstacle, carveK: 0.0012 });
      const geo = buildHandGeometry(pose, field, { cell: 0.00085, occluder: obstacle });
      geo.computeBoundingSphere();
      return { geo, pose };
    })();
  return cached;
}

// ------------------------------------------------------------------ the thumb chain (fast, for the IK)
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const TD = ANATOMY.digits[4];
const THUMB_BASE = (() => {
  const x = new THREE.Vector3(...ANATOMY.thumbDir).normalize();
  const y = new THREE.Vector3(...ANATOMY.thumbUp);
  y.addScaledVector(x, -y.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeTranslation(...TD.base).multiply(new THREE.Matrix4().makeBasis(x, y, z));
})();
const _r = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const rot = (axis: THREE.Vector3, a: number) => _r.makeRotationFromQuaternion(_q.setFromAxisAngle(axis, a));
const PAD_R = (TD.r[2] + TD.r[3]) * 0.5;
/** the distal thumb bone frame for q (the same maths as ay-hand's boneFrames) */
function thumbDistal(q: number[], out = new THREE.Matrix4()) {
  out.copy(THUMB_BASE).multiply(rot(AY, q[1])).multiply(rot(AX, q[2])).multiply(rot(AZ, -q[0]));
  out.multiply(_r.makeTranslation(TD.len[0], 0, 0)).multiply(rot(AZ, -q[3]));
  out.multiply(_r.makeTranslation(TD.len[1], 0, 0)).multiply(rot(AZ, -q[4]));
  return out;
}
const _F = new THREE.Matrix4();
function padOf(q: number[], H: THREE.Matrix4, outP: THREE.Vector3, outN: THREE.Vector3) {
  thumbDistal(q, _F).premultiply(H);
  outP.set(TD.len[2] * 0.55, -PAD_R, 0).applyMatrix4(_F);
  outN.set(0, -1, 0).transformDirection(_F);
}

/** solve a small linear system A x = b (Gaussian elimination with pivoting) */
function solveLin(A: number[][], b: number[]) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let k = i + 1; k < n; k++) {
      const f = A[k][i] / A[i][i];
      for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j];
    x[i] = s / A[i][i];
  }
  return x;
}

/**
 * The thumb's angles so its pad lands on T (phone frame, metres; H maps hand
 * -> phone) with the pad turned toward the glass (soft) near the natural pose
 * (soft). Deterministic: always starts from GRIP.q0.
 */
export function solveThumbIK(T: THREE.Vector3, H: THREE.Matrix4, screenN = new THREE.Vector3(0, 0, 1)) {
  const q = [...GRIP.q0];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const res = (qq: number[]) => {
    padOf(qq, H, p, n);
    const r = [(p.x - T.x) * 1000, (p.y - T.y) * 1000, (p.z - T.z) * 1000, 6 * (n.dot(screenN) + 1)];
    for (let i = 0; i < 5; i++) r.push(1.2 * (qq[i] - GRIP.q0[i]));
    return r;
  };
  for (let it = 0; it < 12; it++) {
    const r0 = res(q);
    const J: number[][] = [];
    const h = 1e-4;
    for (let j = 0; j < 5; j++) {
      const qq = [...q];
      qq[j] += h;
      const r1 = res(qq);
      J.push(r1.map((v, i) => (v - r0[i]) / h));
    }
    const A: number[][] = [];
    const b: number[] = [];
    for (let a = 0; a < 5; a++) {
      A.push([]);
      let s = 0;
      for (let k = 0; k < r0.length; k++) s += J[a][k] * r0[k];
      b.push(-s);
      for (let c = 0; c < 5; c++) {
        let t = 0;
        for (let k = 0; k < r0.length; k++) t += J[a][k] * J[c][k];
        A[a].push(t + (a === c ? 0.05 : 0));
      }
    }
    const d = solveLin(A, b);
    let moved = 0;
    for (let j = 0; j < 5; j++) {
      const nv = Math.min(GRIP.hi[j], Math.max(GRIP.lo[j], q[j] + d[j]));
      moved += Math.abs(nv - q[j]);
      q[j] = nv;
    }
    if (moved < 1e-5) break;
  }
  padOf(q, H, p, n);
  return { q, err: p.distanceTo(T), facing: -n.dot(screenN) };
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
  /** the last solve's residual (m) and pad facing (1 = flat on the glass), for QA */
  lastErr = 0;
  lastFacing = 1;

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
    // the screen's light on the thumb and fingertips: a soft point just in front of the glass
    this.fill = new THREE.PointLight(0xffffff, 0, 6, 2);
    this.group.add(this.fill);
  }

  static async create(cin: Cinema) {
    const { geo, pose } = await handGeometry();
    return new MnHand(cin, geo, pose);
  }

  /** pose the hand on the phone (world), the thumb at `thumb` (UI points, lift mm; null = GRIP.rest or `rest`) */
  update(t: number, phone: MnPhone, thumb: ThumbState | null, presence: number, light: THREE.Color, lum: number, rest?: ThumbState) {
    // the hand's world frame: phone frame (scaled ×10: metres -> decimetres) × the grip
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(phone.phone.matrixWorld).multiply(_m.makeScale(10, 10, 10)).multiply(this.local);
    this.root.matrixWorldNeedsUpdate = true;
    this.root.updateMatrixWorld(true);
    const th = thumb ?? rest ?? GRIP.rest;
    // the target in the phone's frame (metres): the glass point + the normal × lift
    const T = new THREE.Vector3((th.x / 390 - 0.5) * 0.0664, (0.5 - th.y / 844) * 0.14369, 0.00395 + 0.0005 + Math.max(0, th.lift) / 1000);
    const P = clonePose(this.pose);
    if (!(typeof location !== 'undefined' && location.search.includes('mnthumb=off'))) {
      const s = solveThumbIK(T, this.local);
      this.lastErr = s.err;
      this.lastFacing = s.facing;
      P.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]] };
    }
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
    const n = phone.screenNormal(_v);
    this.fill.position.copy(phone.screenPoint(0.5, 0.6)).addScaledVector(n, 0.5);
    this.fill.color.copy(light);
    this.fill.intensity = lum * 0.5;
  }
}
