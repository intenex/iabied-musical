import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { ANATOMY, NBONES, boneFrames, clonePose, restPose, solveGrip, handField, buildHandGeometry, skinMaterial, type HandPose } from './ay-hand.ts';
import type { MnPhone, ThumbState } from './mn-phone.ts';

/**
 * THE HAND (No. 11 "Sable-Mini"; builder A; part of heroes/mn-phone.ts): your
 * right hand holding the phone. No. 02's anatomical SDF hand (heroes/ay-hand.ts)
 * meshed ONCE in a grip solved against the phone's own shape (the four
 * fingers lie up the phone's back, GRIP.fingers, and each end joint closes
 * until its pad meets the phone: the index rests on the back, the other three
 * tuck their tips against the back-left corner, behind the band, so no
 * fingertip shows past the left edge in front views; the pads flatten against
 * the metal), skinned, and its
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
  X: new THREE.Vector3(-0.677, 0.736, -0.015),
  Y: new THREE.Vector3(0.009, -0.014, -1.0),
  /** the wrist joint (hand origin) in the phone's frame */
  wrist: new THREE.Vector3(0.0798, -0.0838, -0.0228),
  /** the thumb's rest when no thumb target is given (UI points, lift mm): beside the phone's right edge, off the glass, along the band */
  rest: { x: 430, y: 490, lift: -2 },
  /** the thumb's roll follows the IK's swing and flexion: roll = r0 + kb·swing + ka·flex (turns the pad toward the glass) */
  roll: [-0.6, -0.8, -0.3],
  /** the brightest the skin may get (linear), before bloom: a lit thumb never outshines the screen's mid-greys */
  skinMax: 0.11,
  /** how far forward the fingertips may come round the left edge (phone z, m): mid-band keeps them off the glass and out of front views */
  tipStop: 0.002,
  /** the skin relief's strength (creases, nail folds, knuckle wrinkles, pores): 1 = as authored */
  bump: 1.0,
  /** the skin's saturation under the screen's light (1 = as lit) */
  skinSat: 0.62,
  /** the cool rim light's intensity (window side) */
  rimLight: 0.45,
  /** light passing back through thin flesh (ay-hand's default is vec3(0.55, 0.12, 0.05)): the fingertips round the
   *  phone's left edge are lit only from behind, so that deep red was all they showed (red blobs in the closes);
   *  this film's is dimmer and nearer the skin's own warm tone */
  backTint: [0.2, 0.1, 0.065] as [number, number, number],
  /** how far the light wraps past the terminator per channel (ay-hand's default 0.5, 0.22, 0.13: warmest in red) */
  wrapW: [0.3, 0.2, 0.14] as [number, number, number],
  /** the screen lights only what is in front of its glass: skin level with or behind it (the fingertips round the
   *  phone's left edge, the heel of the hand) fades to `floor` of its light from phone z `z1` back to `z0` (m; the glass
   *  is at +0.004). Without it the fingertips took the screen's light face-on and read as flat red blobs in the closes;
   *  now each tip shades from its rim (nearest the glass) to dark where it wraps behind */
  screenShade: { z0: -0.004, z1: 0.005, floor: 0.3 },
  /** the light your face bounces back onto the hand (sweep 7: in the dark closes the side of the thumb we see faces
   *  away from the screen, and it read as an unlit brown mitten): a soft point where your face is, `dist` out of the
   *  glass and `up` toward the screen's top (world units, 10 cm), the screen's own colour warmed by the skin it bounced
   *  off (`tint`), `k` × the screen's brightness (on × bright × its average luminance). It brings out the knuckle's
   *  wrinkles, the nail's plate and its gloss; the skin stays under `skinMax` */
  face: { dist: 3.0, up: 1.6, tint: [1.0, 0.84, 0.76] as [number, number, number], k: 90 },
  /** the screen's light through the thumb's thin edges as it hovers over the glass (skin is translucent: a thumb over
   *  a lit screen glows at its rim): strength (× the screen's colour and brightness), how fast it falls off with the
   *  skin's height over the glass (world units), the rim's sharpness, its warm tint */
  glow: { k: 0.9, fall: 0.07, rim: 2.4, tint: [1.0, 0.5, 0.36] as [number, number, number] },
  /** where the thumb is when the hand is meshed (hovering clear of the glass, UI points / mm) */
  bindThumb: { x: 300, y: 600, lift: 16 },
  /** the IK's natural thumb (flex0, swing, roll, MCP, IP) and its limits */
  q0: [0.5, 0.05, -0.6, 0.8, 0.7],
  lo: [-0.5, -1.1, -1.6, -0.4, -0.35],
  hi: [1.3, 1.3, 1.3, 1.35, 1.5],
  skin: 0xc99a82,
  /** the four fingers (index, middle, ring, pinky): yaw at the knuckle (+ toward the thumb) and flex at the knuckle,
   *  middle and end joints (rad). The grip solve then closes only the END joint, from `close` short of the given
   *  flex, until the fingertip's pad meets the phone's left band (or the back, for the index) */
  fingers: [
    { yaw: 0.05, flex: [0.0, 0.15, 0.44] },
    { yaw: 0.1, flex: [0.0, 0.2, 0.38] },
    { yaw: 0.15, flex: [0.0, 0.2, 0.37] },
    { yaw: 0.15, flex: [0.0, 0.15, 0.4] },
  ] as { yaw: number; flex: [number, number, number] }[],
  /** how far short of `fingers[].flex[2]` the end joint starts before the solve closes it onto the phone (rad) */
  close: 0.35,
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
  // a wall level with the glass all round the phone: nothing of the fingers comes in front of the screen
  const above = Math.max(plan - 0.08, GRIP.tipStop - z, z - 0.05);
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

/** the grip pose: the fingers as GRIP.fingers, each end joint opened by GRIP.close and closed by the solve until it touches */
function gripPose(): HandPose {
  const P0 = restPose();
  P0.fingers.forEach((f, i) => {
    const F = GRIP.fingers[i];
    f.flex = [F.flex[0], F.flex[1], F.flex[2] - GRIP.close];
    f.yaw = F.yaw;
  });
  const q = GRIP.q0;
  P0.thumb = { flex0: q[0], swing: q[1], roll: q[2], flex: [q[3], q[4]] };
  P0.armDir = [-0.95, -0.1, 0.2];
  const P = solveGrip(P0, inHand(gripSDF), { press: 0.0006, speeds: [0, 0, 1] });
  // the thumb is meshed hovering clear of the glass (so the phone never carves it flat), then posed live by the IK
  const s = thumbIK(handBasis(), GRIP.bindThumb.x, GRIP.bindThumb.y, GRIP.bindThumb.lift);
  P.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]] };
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
 * The thumb IK: three coupled controls, so every reachable target has one
 * smooth answer (no pops between solutions): the CMC's flexion `a` (sweeps
 * across the screen), its swing `b` (toward / away from the glass) and a
 * bend `c` (MCP = c, IP = 0.8 c). The roll follows a and b (GRIP.roll) so the
 * pad turns toward the glass. Levenberg-Marquardt from GRIP.q0, a pure
 * function of the target. T in the phone's frame (metres); H maps hand -> phone.
 */
const fullQ = (p3: number[]) => [p3[0], p3[1], GRIP.roll[0] + GRIP.roll[1] * p3[1] + GRIP.roll[2] * p3[0], p3[2], 0.8 * p3[2]];
export function solveThumbIK(T: THREE.Vector3, H: THREE.Matrix4, screenN = new THREE.Vector3(0, 0, 1)) {
  const q0 = [GRIP.q0[0], GRIP.q0[1], GRIP.q0[3]];
  const lo = [-0.6, -1.2, -0.4];
  const hi = [1.4, 1.4, 1.4];
  const q = [...q0];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const res = (qq: number[]) => {
    padOf(fullQ(qq), H, p, n);
    return [(p.x - T.x) * 1000, (p.y - T.y) * 1000, (p.z - T.z) * 1000, 0.3 * (qq[0] - q0[0]), 0.3 * (qq[1] - q0[1]), 0.3 * (qq[2] - q0[2])];
  };
  const sq = (r: number[]) => r.reduce((acc, v) => acc + v * v, 0);
  let r0 = res(q);
  let c0 = sq(r0);
  let mu = 1;
  for (let it = 0; it < 60; it++) {
    const J = [0, 1, 2].map((j) => {
      const qq = [...q];
      qq[j] += 1e-4;
      return res(qq).map((v, i) => (v - r0[i]) / 1e-4);
    });
    const A = [0, 1, 2].map((i) => [0, 1, 2].map((c) => J[i].reduce((acc, v, k) => acc + v * J[c][k], 0) * (i === c ? 1 + mu : 1) + (i === c ? 1e-9 : 0)));
    const bvec = J.map((Ji) => -Ji.reduce((acc, v, k) => acc + v * r0[k], 0));
    const d = solveLin(A, bvec);
    const qn = q.map((v, j) => Math.min(hi[j], Math.max(lo[j], v + d[j])));
    const rn = res(qn);
    const cn = sq(rn);
    if (cn < c0) {
      const gain = c0 - cn;
      for (let j = 0; j < 3; j++) q[j] = qn[j];
      r0 = rn;
      c0 = cn;
      mu = Math.max(1e-4, mu * 0.3);
      if (gain < 1e-7) break;
    } else {
      mu *= 4;
      if (mu > 1e6) break;
    }
  }
  const qf = fullQ(q);
  padOf(qf, H, p, n);
  return { q: qf, err: p.distanceTo(T), facing: -n.dot(screenN) };
}

/** the IK for a thumb at UI point (x, y), lift in mm */
export function thumbIK(H: THREE.Matrix4, x: number, y: number, lift: number) {
  // over the glass the pad never goes below it; beside the phone (off the glass) it may drop to the band
  const minLift = x > 402 || x < -12 ? -3.5 : 0;
  return solveThumbIK(new THREE.Vector3((x / 390 - 0.5) * 0.0664, (0.5 - y / 844) * 0.14369, 0.00395 + 0.0005 + Math.max(minLift, lift) / 1000), H);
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
  /** a thin cool rim from the window side, behind and above the phone: outlines the knuckles, the nail and the thumb */
  readonly rim: THREE.DirectionalLight;
  /** the glass (world) and the screen's light for the glow through the thumb (GRIP.glow) */
  private glowU = {
    uGlassP: { value: new THREE.Vector3() },
    uGlassN: { value: new THREE.Vector3(0, 0, 1) },
    uGlassX: { value: new THREE.Vector3(1, 0, 0) },
    uGlassY: { value: new THREE.Vector3(0, 1, 0) },
    uGlassHalf: { value: new THREE.Vector2(0.33, 0.72) },
    uScreenGlow: { value: new THREE.Vector3() },
    uGlowFall: { value: GRIP.glow.fall },
    uGlowRim: { value: GRIP.glow.rim },
  };
  /** the last solve's residual (m) and pad facing (1 = flat on the glass), for QA */
  lastErr = 0;
  lastFacing = 1;

  private constructor(cin: Cinema, geo: THREE.BufferGeometry, pose: HandPose) {
    this.pose = pose;
    this.mat = skinMaterial({ color: GRIP.skin });
    this.mat.envMap = cin.envMap;
    this.mat.envMapIntensity = 0.03;
    this.mat.sheen = 0.12;
    // clamp the skin's brightness before bloom (a defocused thumb in front of the glass must never glow)
    const inner = this.mat.onBeforeCompile;
    const lit = typeof location !== 'undefined' && location.search.includes('mnhandlit');
    const skinMax = { value: lit ? 10 : GRIP.skinMax };
    this.mat.onBeforeCompile = (sh, r) => {
      inner.call(this.mat, sh, r);
      sh.uniforms.uSkinMax = skinMax;
      sh.uniforms.uSkinSat = { value: GRIP.skinSat };
      sh.uniforms.uBumpK = { value: GRIP.bump };
      sh.uniforms.uBackTint = { value: new THREE.Vector3(...GRIP.backTint) };
      sh.uniforms.uWrapW = { value: new THREE.Vector3(...GRIP.wrapW) };
      // the bind pose's phone-frame depth (the fingers never move off their bind; the thumb is bound in front of the glass)
      const M = handBasis().elements;
      sh.uniforms.uHandZ = { value: new THREE.Vector4(M[2], M[6], M[10], M[14]) };
      sh.uniforms.uShade = { value: new THREE.Vector3(GRIP.screenShade.z0, GRIP.screenShade.z1, GRIP.screenShade.floor) };
      Object.assign(sh.uniforms, this.glowU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMnBind;\nvarying vec3 vMnWorld;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMnBind = position;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMnWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        // this film's subsurface: a dimmer, less saturated back light and wrap (GRIP.backTint, GRIP.wrapW)
        .replace('vec3 wrapW = vec3( 0.5, 0.22, 0.13 );', 'vec3 wrapW = uWrapW;')
        .replace('skinThin * vec3( 0.55, 0.12, 0.05 ) * material.diffuseContribution', 'skinThin * uBackTint * material.diffuseContribution')
        // the hand is scaled ×10 into world units (10 cm): its relief (creases, nail folds, pores) is authored in
        // metres, so scale the bump height to match the view-space derivatives, or it vanishes
        .replace('normal = bumpN(normal, -vViewPosition, gH);', 'normal = bumpN(normal, -vViewPosition, gH * 10.0 * uBumpK);')
        .replace('#include <common>', '#include <common>\nuniform float uSkinMax, uSkinSat, uBumpK, uGlowFall, uGlowRim;\nuniform vec3 uBackTint, uWrapW, uShade, uGlassP, uGlassN, uGlassX, uGlassY, uScreenGlow;\nuniform vec2 uGlassHalf;\nuniform vec4 uHandZ;\nvarying vec3 vMnBind;\nvarying vec3 vMnWorld;')
        // (the glow through the thumb: skin in front of the glass, over the screen, near it; strongest at the rim)
        .replace('#include <opaque_fragment>', `{ float zp = dot(uHandZ.xyz, vMnBind) + uHandZ.w; outgoingLight *= mix(uShade.z, 1.0, smoothstep(uShade.x, uShade.y, zp)); }\n{ vec3 dW = vMnWorld - uGlassP; float hg = dot(dW, uGlassN); vec2 lat = vec2(dot(dW, uGlassX), dot(dW, uGlassY)); float over = smoothstep(0.03, -0.03, max(abs(lat.x) - uGlassHalf.x, abs(lat.y) - uGlassHalf.y)); float prox = exp(-max(hg, 0.0) / uGlowFall) * smoothstep(-0.004, 0.004, hg) * over; float rimG = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), uGlowRim); outgoingLight += uScreenGlow * prox * rimG; }\n{ float lm = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= min(1.0, uSkinMax / max(lm, 1e-5)); outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))), outgoingLight, uSkinSat); }\n#include <opaque_fragment>`);
    };
    this.mat.customProgramCacheKey = () => 'mn-skin-6';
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
    this.rim = new THREE.DirectionalLight(new THREE.Color(0.55, 0.68, 0.85), 0);
    this.group.add(this.rim, this.rim.target);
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
    const P = clonePose(this.pose);
    if (!(typeof location !== 'undefined' && location.search.includes('mnthumb=off'))) {
      const s = thumbIK(this.local, th.x, th.y, th.lift);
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
    const up = phone.screenUp(new THREE.Vector3());
    // your face, lit by the screen, bounces a little of it back onto the hand (GRIP.face)
    const FB = GRIP.face;
    const peak = Math.max(1e-4, light.r, light.g, light.b);
    const L = light.r * 0.3 + light.g * 0.55 + light.b * 0.15;
    this.fill.position.copy(phone.screenPoint(0.5, 0.4)).addScaledVector(n, FB.dist).addScaledVector(up, FB.up);
    this.fill.color.setRGB((light.r / peak) * FB.tint[0], (light.g / peak) * FB.tint[1], (light.b / peak) * FB.tint[2]);
    this.fill.intensity = FB.k * lum * L * presence;
    // the screen's light through the thumb's edges (GRIP.glow): the glass's frame and the screen's light
    const G = GRIP.glow;
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    this.glowU.uGlassP.value.copy(phone.screenPoint(0.5, 0.5));
    this.glowU.uGlassN.value.copy(n);
    this.glowU.uGlassX.value.copy(right);
    this.glowU.uGlassY.value.copy(up);
    this.glowU.uScreenGlow.value.set((light.r / peak) * G.tint[0], (light.g / peak) * G.tint[1], (light.b / peak) * G.tint[2]).multiplyScalar(G.k * lum * L);
    // the rim: from behind the phone and above it (in the phone's frame), grazing the hand's edges
    const c = phone.screenPoint(0.5, 0.5);
    this.rim.target.position.copy(c);
    this.rim.position.copy(c).addScaledVector(n, -3.0).addScaledVector(up, 1.1).add(new THREE.Vector3(1.0, 0, 0));
    this.rim.intensity = GRIP.rimLight * presence * (typeof location !== 'undefined' && location.search.includes('mnhandlit') ? 6 : 1);
  }
}
