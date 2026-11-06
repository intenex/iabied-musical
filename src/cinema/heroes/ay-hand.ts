import * as THREE from 'three';
import { meshSDFBand, smin, smax, clamp, smoothstep, ellipsoid0, roundConeX, type SDF } from './ay-sdfmesh.ts';

/**
 * AY HAND: an anatomically built human hand, meshed once in the pose it needs
 * most and skinned for everything else.
 *
 *   anatomy   metacarpals under an arched back of the hand, knuckles (the
 *             metacarpal heads), dorsal tendons, the palm with its thenar
 *             (thumb) and hypothenar pads and the pads under the knuckles,
 *             phalanges with fleshy pads, bony joint heads, fingertip pads, a
 *             wrist with the ulnar bump, a forearm. Real proportions (metres).
 *   pose      evaluated directly in its pose (no skinning artefacts in the
 *             bind): the SDF is built from posed bone frames
 *   contact   `solveGrip` curls each finger joint by joint until it touches an
 *             obstacle SDF (the steering wheel's rim): no interpenetration, a
 *             firm wrap. The obstacle is carved out of the hand, so the pads
 *             flatten against it like flesh.
 *   mesh      narrow-band surface nets (heroes/ay-sdfmesh.ts), ~0.6 mm cells;
 *             17 bones (forearm, palm, 5 digits × 3), soft weights along each
 *             chain; baked ambient occlusion (the hand and the obstacle).
 *   skin      MeshPhysicalMaterial + a shader layer (`skinMaterial`): warm
 *             subsurface wrap, red back-light translucency at thin edges,
 *             nails (gloss, lunula, white free edge, cuticle), knuckle
 *             wrinkles, joint creases, redder knuckles and fingertips, fine
 *             skin texture, and an optional under-skin "nerve" glow.
 *
 * Hand frame (a right hand): the wrist joint at the origin, fingers along +X,
 * the back of the hand +Y (palm -Y), thumb and index toward -Z, pinky +Z.
 * Bones: 0 forearm, 1 palm, then digit d (0 index, 1 middle, 2 ring, 3 pinky,
 * 4 thumb) segment k at 2 + 3d + k. A bone frame: origin at its proximal
 * joint, X along the bone, Y its back (nail side), Z lateral.
 *
 * To use: pick a pose (or solveGrip one against an obstacle), build the
 * geometry with buildHandGeometry, put it in a THREE.SkinnedMesh with
 * skinMaterial(), and drive the bones with deltas from the bind pose
 * (boneFrames(pose) · boneFrames(bind)⁻¹, see `skinDeltas`). Meshing takes
 * about a second, so mesh at setup, once per pose you need.
 *
 * Owner: ay3-wheel (No. 02 r2, item 7). Reusable by any film.
 */

export type V3 = [number, number, number];
export const NBONES = 17;
export const boneOf = (d: number, k: number) => 2 + d * 3 + k;
const PALM = 1, FORE = 0;

interface DigitDef {
  base: V3;
  /** joint-to-joint lengths; the last runs to the fingertip's end (its round cap included) */
  len: [number, number, number];
  /** radius at the proximal joint, the two joints, the tip */
  r: [number, number, number, number];
  /** cross-section width / depth */
  width: number;
}

/** the anatomy (metres, a man's hand: 19 cm wrist crease to fingertip) */
export const ANATOMY = {
  digits: [
    { base: [0.0885, 0.0005, -0.0235], len: [0.043, 0.025, 0.0205], r: [0.0097, 0.0087, 0.0076, 0.0066], width: 1.08 },
    { base: [0.0925, 0.0025, -0.0055], len: [0.047, 0.0285, 0.021], r: [0.01, 0.009, 0.0078, 0.0068], width: 1.08 },
    { base: [0.0885, 0.0005, 0.0125], len: [0.0435, 0.027, 0.021], r: [0.0093, 0.0084, 0.0073, 0.0064], width: 1.08 },
    { base: [0.0795, -0.0025, 0.0285], len: [0.0335, 0.0195, 0.019], r: [0.0082, 0.0074, 0.0066, 0.0058], width: 1.07 },
    // the thumb, from its CMC joint (segment 0 is the metacarpal, mostly inside the thenar pad)
    { base: [0.021, -0.0105, -0.0195], len: [0.046, 0.031, 0.0265], r: [0.0126, 0.0111, 0.0098, 0.0087], width: 1.12 },
  ] as DigitDef[],
  /** the metacarpals' carpal ends (the knuckle heads are the digit bases) */
  metaBase: [
    [0.017, 0.0035, -0.0115],
    [0.017, 0.0045, -0.0035],
    [0.017, 0.0035, 0.0055],
    [0.015, 0.0005, 0.0135],
  ] as V3[],
  /** the thumb metacarpal's rest direction, and a hint for its nail side */
  thumbDir: [0.62, -0.36, -0.7] as V3,
  thumbUp: [0.12, 0.62, -0.78] as V3,
};

/** shape.thumb: the thumb's radii shrink by this share and its width grows by this share (a real thumb is wider than deep) */
const THUMB_SLIM = 0.15, THUMB_WIDE = 0.1;

export interface FingerPose {
  /** rad at the knuckle, + toward the thumb side */
  yaw: number;
  /** flex at the knuckle (MCP), middle (PIP) and end (DIP) joints, rad, + curls toward the palm */
  flex: [number, number, number];
  /** roll about the finger's own axis (rad) */
  roll: number;
}
export interface HandPose {
  /** index, middle, ring, pinky */
  fingers: FingerPose[];
  /** thumb: metacarpal flex (toward the palm), swing (about its nail-side axis), roll; then MCP and IP flex */
  thumb: { flex0: number; swing: number; roll: number; flex: [number, number]; /** axial twist at the thumb's first far joint (rad; default 0) */ twist?: number };
  /** the forearm's direction from the wrist toward the elbow (hand frame) */
  armDir: V3;
}

export function restPose(): HandPose {
  return {
    fingers: [
      { yaw: 0.07, flex: [0.15, 0.25, 0.12], roll: 0 },
      { yaw: 0.0, flex: [0.15, 0.27, 0.13], roll: 0 },
      { yaw: -0.06, flex: [0.16, 0.3, 0.14], roll: 0 },
      { yaw: -0.13, flex: [0.18, 0.33, 0.15], roll: 0 },
    ],
    thumb: { flex0: 0.1, swing: 0, roll: 0, flex: [0.15, 0.15] },
    armDir: [-1, 0, 0],
  };
}

export function clonePose(p: HandPose): HandPose {
  return {
    fingers: p.fingers.map((f) => ({ yaw: f.yaw, flex: [...f.flex] as [number, number, number], roll: f.roll })),
    thumb: { ...p.thumb, flex: [...p.thumb.flex] as [number, number] },
    armDir: [...p.armDir] as V3,
  };
}

// ---------------------------------------------------------------- bone frames
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const rot = (axis: THREE.Vector3, a: number) => new THREE.Matrix4().makeRotationFromQuaternion(_q.setFromAxisAngle(axis, a));

/** the 17 bone frames for a pose (hand frame) */
export function boneFrames(P: HandPose): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  // forearm: X toward the elbow, Y the back of the arm
  const ax = new THREE.Vector3(...P.armDir).normalize();
  const ay = new THREE.Vector3(0, 1, 0).addScaledVector(ax, -ax.y).normalize();
  const az = new THREE.Vector3().crossVectors(ax, ay);
  out.push(new THREE.Matrix4().makeBasis(ax, ay, az));
  out.push(new THREE.Matrix4());
  for (let d = 0; d < 4; d++) {
    const D = ANATOMY.digits[d];
    const f = P.fingers[d];
    const m = new THREE.Matrix4().makeTranslation(...D.base).multiply(rot(AY, f.yaw)).multiply(rot(AX, f.roll));
    for (let k = 0; k < 3; k++) {
      if (k > 0) m.multiply(_m.makeTranslation(D.len[k - 1], 0, 0));
      m.multiply(rot(AZ, -f.flex[k]));
      out.push(m.clone());
    }
  }
  {
    const D = ANATOMY.digits[4];
    const T = P.thumb;
    const x = new THREE.Vector3(...ANATOMY.thumbDir).normalize();
    const y = new THREE.Vector3(...ANATOMY.thumbUp);
    y.addScaledVector(x, -y.dot(x)).normalize();
    const z = new THREE.Vector3().crossVectors(x, y);
    const m = new THREE.Matrix4().makeTranslation(...D.base).multiply(new THREE.Matrix4().makeBasis(x, y, z));
    m.multiply(rot(AY, T.swing)).multiply(rot(AX, T.roll)).multiply(rot(AZ, -T.flex0));
    out.push(m.clone());
    m.multiply(_m.makeTranslation(D.len[0], 0, 0));
    if (T.twist) m.multiply(rot(AX, T.twist));
    m.multiply(rot(AZ, -T.flex[0]));
    out.push(m.clone());
    m.multiply(_m.makeTranslation(D.len[1], 0, 0)).multiply(rot(AZ, -T.flex[1]));
    out.push(m.clone());
  }
  return out;
}

/** skin deltas: frame(pose) · frame(bind)⁻¹ for every bone (hand frame), into out */
export function skinDeltas(bind: THREE.Matrix4[], pose: THREE.Matrix4[], out: THREE.Matrix4[]) {
  for (let i = 0; i < NBONES; i++) out[i].copy(pose[i]).multiply(_m.copy(bind[i]).invert());
  return out;
}

// ---------------------------------------------------------------- the SDF (posed)
/** a rigid frame as flat numbers for fast local transforms */
interface Fr {
  o: Float64Array;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
}
const toFr = (m: THREE.Matrix4): Fr => {
  const e = m.elements;
  return { o: new Float64Array([e[12], e[13], e[14]]), x: new Float64Array([e[0], e[1], e[2]]), y: new Float64Array([e[4], e[5], e[6]]), z: new Float64Array([e[8], e[9], e[10]]) };
};
const L3 = new Float64Array(3);
function local(F: Fr, x: number, y: number, z: number) {
  const dx = x - F.o[0], dy = y - F.o[1], dz = z - F.o[2];
  L3[0] = dx * F.x[0] + dy * F.x[1] + dz * F.x[2];
  L3[1] = dx * F.y[0] + dy * F.y[1] + dz * F.y[2];
  L3[2] = dx * F.z[0] + dy * F.z[1] + dz * F.z[2];
}

/** a general round cone from a to b */
function roundCone(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number) {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const L = Math.sqrt(ux * ux + uy * uy + uz * uz);
  const qx = px - ax, qy = py - ay, qz = pz - az;
  const t = (qx * ux + qy * uy + qz * uz) / L;
  const rx = qx - (ux / L) * t, ry = qy - (uy / L) * t, rz = qz - (uz / L) * t;
  return roundConeX(t, Math.sqrt(rx * rx + ry * ry + rz * rz), 0, L, r0, r1);
}
const sph = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;

/** one phalanx in its own frame: a tapered capsule (wider than deep), a fleshy pad, a fingertip */
function phalanx(lx: number, ly: number, lz: number, L: number, r0: number, r1: number, w: number, distal: boolean, joint: boolean) {
  const ez = lz / w;
  let d: number;
  if (distal) {
    const Lc = L - r1;
    d = roundConeX(lx, ly, ez, Lc, r0, r1);
    // the fingertip pad, fuller below and toward the tip
    d = smin(d, ellipsoid0(lx - Lc * 0.72, ly + r1 * 0.24, ez, Lc * 0.62 + r1 * 0.3, r1 * 0.92, r1 * 1.0), 0.0025);
    // the nail bed is flatter than the pad
    const nb = smoothstep(0.3 * Lc, 0.55 * Lc, lx);
    if (nb > 0) d = smax(d, ly - (r0 + (r1 - r0) * clamp(lx / Lc, 0, 1)) * (1.0 - 0.1 * nb) - 0.0004, 0.003);
  } else {
    d = roundConeX(lx, ly, ez, L, r0, r1);
    const rm = (r0 + r1) * 0.5;
    d = smin(d, ellipsoid0(lx - L * 0.52, ly + rm * 0.34, ez, L * 0.43, rm * 0.72, rm * 0.86), 0.003);
  }
  // the bony head of the joint behind (knuckle), a little proud on the back
  if (joint) {
    const jx = lx * 1.1, jy = ly - r0 * 0.14, jz = ez * 0.97;
    d = smin(d, Math.sqrt(jx * jx + jy * jy + jz * jz) - r0 * 1.02, 0.003);
  }
  return d;
}

export interface HandSDFOpts {
  /** an obstacle (hand frame, metres) carved out of the hand: the pads flatten against it */
  obstacle?: SDF;
  /** blend of the carve (m) */
  carveK?: number;
  /**
   * opt-in shape refinements (default 0 = the original hand, which other films use):
   *   knuckles  0..1: the metacarpal heads stand out as separate domes, more as each finger flexes (a gripping fist)
   *   thumb     0..1: a slimmer, flatter thumb (wider than deep, as a real thumb is)
   *   wrist     0..1: the carpus fills the back of the wrist, so the hand meets the forearm with no step
   */
  shape?: { knuckles?: number; thumb?: number; wrist?: number };
}

export interface HandField {
  sdf: SDF;
  frames: THREE.Matrix4[];
  /** per-bone distance (for skin weights): palm-only, forearm-only, a digit segment */
  boneDist(b: number, x: number, y: number, z: number): number;
  /** a lower bound on boneDist (cheap) */
  boneBound(b: number, x: number, y: number, z: number): number;
}

export function handField(P: HandPose, opts: HandSDFOpts = {}): HandField {
  const frames = boneFrames(P);
  const F = frames.map(toFr);
  const A = ANATOMY;
  // digit bounding spheres (skip far digits)
  const bounds = [0, 1, 2, 3, 4].map((d) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      const m = frames[boneOf(d, k)];
      pts.push(new THREE.Vector3().setFromMatrixPosition(m));
      pts.push(new THREE.Vector3(A.digits[d].len[k], 0, 0).applyMatrix4(m));
    }
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const R = Math.max(...pts.map((p) => p.distanceTo(c))) + A.digits[d].r[0] * 1.6 + 0.004;
    return { c, R };
  });
  const tFr = F[boneOf(4, 0)];
  const fore = F[FORE];
  const KN = opts.shape?.knuckles ?? 0;
  const TH = opts.shape?.thumb ?? 0;
  const WR = opts.shape?.wrist ?? 0;
  // palm: knuckle heads, metacarpals, the body, pads, wrist
  const palm = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (let f = 0; f < 4; f++) {
      const b = A.metaBase[f], h = A.digits[f].base;
      d = smin(d, roundCone(x, y, z, b[0], b[1], b[2], h[0], h[1], h[2], 0.0082, 0.0091), 0.011);
    }
    // the palm body: thick on the palm side, tapering to the wrist, wider at the knuckles
    {
      const t = clamp((x - 0.004) / 0.085, 0, 1);
      const hz = 0.025 + 0.011 * smoothstep(0.0, 0.8, t);
      const cy = -0.0036 - 0.001 * t;
      const hy = 0.0112 - 0.0012 * t;
      const qx = Math.abs(x - 0.049) - 0.041 + 0.01, qy = Math.abs(y - cy) - hy + 0.01, qz = Math.abs(z - 0.0015) - hz + 0.01;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      const body = Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - 0.01;
      d = smin(d, body, 0.012);
    }
    // hypothenar pad (the heel on the pinky side), pads under the knuckles (all below y ≈ 0.005)
    if (0.005 - y < d + 0.012 || y < 0.005) {
      d = smin(d, ellipsoid0(x - 0.042, y + 0.0078, z - 0.025, 0.036, 0.0118, 0.0118), 0.012);
      if (x > 0.06)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, ellipsoid0(x - h[0] - 0.003, y - h[1] + 0.0086, z - h[2], 0.0118, 0.0072, 0.0098), 0.008);
        }
    }
    // the knuckle heads proud on the back, and the dorsal tendons fanning from the wrist (above y ≈ -0.008)
    if (y > -0.008 || -0.008 - y < d + 0.006) {
      if (x > 0.065)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, sph(x, y, z, h[0] - 0.0005, h[1] + 0.0016, h[2], A.digits[f].r[0] * (1.06 - 0.16 * KN)), 0.0055);
        }
      if (y > 0.0)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, roundCone(x, y, z, 0.006, 0.0105, -0.004 + f * 0.0042, h[0] - 0.006, h[1] + 0.0096, h[2], 0.0017, 0.0016), 0.0042);
        }
    }
    // the ulnar bump on the wrist's pinky side
    d = smin(d, sph(x, y, z, -0.006, 0.0055, 0.0255, 0.0058), 0.006);
    // opt-in: the carpal bones under the back of the wrist (the forearm is deeper than the old palm's base)
    if (WR > 0 && x < 0.04) d = smin(d, ellipsoid0(x - 0.006, y - 0.0025 * WR, z - 0.002, 0.024, 0.0105 + 0.004 * WR, 0.0265), 0.012);
    // opt-in: the metacarpal heads as separate domes (narrower than the old spheres, so valleys open between them)
    if (KN > 0 && x > 0.068 && y > -0.004)
      for (let f = 0; f < 4; f++) {
        const h = A.digits[f].base, r = A.digits[f].r[0];
        const fl = Math.sin(Math.max(0, Math.min(1.5, P.fingers[f].flex[0])));
        const cx = h[0] + 0.0012 + 0.0022 * fl, cy = h[1] + 0.0022 + 0.0016 * fl;
        d = smin(d, ellipsoid0(x - cx, y - cy, z - h[2], r * 0.98, r * 0.98, r * 0.74), 0.0028 + 0.002 * (1 - KN));
      }
    return d;
  };
  const foreArm = (x: number, y: number, z: number) => {
    local(fore, x, y, z);
    const lx = L3[0], ly = L3[1], lz = L3[2];
    const t = clamp(lx / 0.1, 0, 1);
    // an elliptical forearm, flatter than wide, growing toward the elbow (it ends under the cuff)
    let rz = 0.0279 + 0.0052 * t, ry = 0.0178 + 0.0034 * t;
    // opt-in: inside the hand it tapers away instead of ending in a flat cap (whose rim showed as a ring)
    if (WR > 0 && lx < 0.004) {
      const k = 1 - 0.32 * WR * smoothstep(0.004, -0.024, lx);
      rz *= k;
      ry *= k;
    }
    const e = Math.sqrt((ly / ry) ** 2 + (lz / rz) ** 2);
    const radial = (e - 1) * Math.min(ry, rz);
    return Math.max(radial, -lx - (WR > 0 ? 0.024 : 0.012), lx - 0.11);
  };
  const thenar = (x: number, y: number, z: number) => {
    local(tFr, x, y, z);
    const L = A.digits[4].len[0];
    return roundConeX(L3[0], L3[1] + 0.0042, L3[2] / 1.05, L * 0.8, 0.0168, 0.0118);
  };
  const seg = (d: number, k: number, x: number, y: number, z: number) => {
    const D = A.digits[d];
    local(F[boneOf(d, k)], x, y, z);
    if (d === 4 && TH > 0) {
      const s = 1 - THUMB_SLIM * TH;
      return phalanx(L3[0], L3[1], L3[2], D.len[k], D.r[k] * s, D.r[k + 1] * s, D.width * (1 + THUMB_WIDE * TH), k === 2, k > 0);
    }
    return phalanx(L3[0], L3[1], L3[2], D.len[k], D.r[k], D.r[k + 1], D.width, k === 2, k > 0);
  };
  // per-phalanx bounding spheres
  const segB = frames.map((m, b) => {
    if (b < 2) return { x: 0, y: 0, z: 0, R: 1e9 };
    const d = Math.floor((b - 2) / 3), k = (b - 2) % 3;
    const D = A.digits[d];
    const c = new THREE.Vector3(D.len[k] * 0.5, 0, 0).applyMatrix4(m);
    return { x: c.x, y: c.y, z: c.z, R: D.len[k] * 0.5 + D.r[k] * 1.75 + 0.004 };
  });
  const near = (b: number, x: number, y: number, z: number, lim: number) => {
    const B = segB[b];
    const dx = x - B.x, dy = y - B.y, dz = z - B.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - B.R < lim;
  };
  const digit = (d: number, x: number, y: number, z: number, lim: number) => {
    let v = 1e9;
    if (d < 4 && near(boneOf(d, 0), x, y, z, lim)) v = seg(d, 0, x, y, z);
    if (d === 4 && near(boneOf(4, 0), x, y, z, lim)) {
      // the thumb's metacarpal: a capsule inside the thenar
      local(F[boneOf(4, 0)], x, y, z);
      const D = A.digits[4];
      v = roundConeX(L3[0], L3[1], L3[2] / D.width, D.len[0], D.r[0], D.r[1]);
      v = smin(v, Math.sqrt((L3[0] - D.len[0]) ** 2 + (L3[1] - D.r[1] * 0.12) ** 2 + (L3[2] / D.width) ** 2) - D.r[1] * 1.05, 0.004);
    }
    if (near(boneOf(d, 1), x, y, z, lim)) v = smin(v, seg(d, 1, x, y, z), 0.0035);
    if (near(boneOf(d, 2), x, y, z, lim)) v = smin(v, seg(d, 2, x, y, z), 0.003);
    return v;
  };
  const obstacle = opts.obstacle;
  const carveK = opts.carveK ?? 0.0012;
  // bounds: the palm's box, the thenar's sphere (the forearm is cheap: always evaluated)
  const PB = { cx: 0.043, cy: -0.003, cz: 0.001, hx: 0.074, hy: 0.03, hz: 0.05 };
  const tb0 = new THREE.Vector3().setFromMatrixPosition(frames[boneOf(4, 0)]);
  const tb1 = new THREE.Vector3(A.digits[4].len[0], 0, 0).applyMatrix4(frames[boneOf(4, 0)]);
  const TC = tb0.clone().add(tb1).multiplyScalar(0.5), TR = tb0.distanceTo(tb1) / 2 + 0.024;
  const sdf: SDF = (x, y, z) => {
    let d = foreArm(x, y, z);
    {
      const qx = Math.max(Math.abs(x - PB.cx) - PB.hx, 0), qy = Math.max(Math.abs(y - PB.cy) - PB.hy, 0), qz = Math.max(Math.abs(z - PB.cz) - PB.hz, 0);
      if (Math.sqrt(qx * qx + qy * qy + qz * qz) < d + 0.018) d = smin(d, palm(x, y, z), 0.018);
    }
    {
      const dx = x - TC.x, dy = y - TC.y, dz = z - TC.z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - TR < d + 0.016) d = smin(d, thenar(x, y, z), 0.016);
    }
    for (let g = 0; g < 5; g++) {
      const B = bounds[g];
      const dx = x - B.c.x, dy = y - B.c.y, dz = z - B.c.z;
      const k = g === 4 ? 0.013 : 0.0085;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - B.R > d + k) continue;
      d = smin(d, digit(g, x, y, z, d + k + 0.004), k);
    }
    if (obstacle && d < 0.004) d = smax(d, -obstacle(x, y, z), carveK);
    return d;
  };
  const boneDist = (b: number, x: number, y: number, z: number) => {
    if (b === PALM) return smin(palm(x, y, z), thenar(x, y, z) + 0.004, 0.01);
    if (b === FORE) return foreArm(x, y, z);
    const d = Math.floor((b - 2) / 3), k = (b - 2) % 3;
    if (d === 4 && k === 0) return thenar(x, y, z);
    return seg(d, k, x, y, z);
  };
  const boneBound = (b: number, x: number, y: number, z: number) => {
    const B = segB[b];
    if (b < 2) return -1e9;
    const dx = x - B.x, dy = y - B.y, dz = z - B.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - B.R;
  };
  return { sdf, frames, boneDist, boneBound };
}

// ---------------------------------------------------------------- grip: curl until contact
export interface GripOpts {
  /** how far a pad may press into the obstacle (m): it is carved flat by this much */
  press?: number;
  /** per-joint curl speeds (MCP, PIP, DIP) */
  speeds?: [number, number, number];
  /** curl step */
  step?: number;
  /** stop curling at this many steps */
  maxSteps?: number;
  /** the same opt-in shape as handField (the slimmer thumb closes further) */
  shape?: { thumb?: number };
}

/** the deepest a phalanx's palm-side surface reaches into the obstacle (negative = inside) */
function phalanxContact(frames: THREE.Matrix4[], d: number, k: number, obstacle: SDF, thumb = 0) {
  const D = ANATOMY.digits[d];
  const rs = d === 4 ? 1 - THUMB_SLIM * thumb : 1, ws = d === 4 ? 1 + THUMB_WIDE * thumb : 1;
  const e = frames[boneOf(d, k)].elements;
  const L = D.len[k];
  let m = 1e9;
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (k === 2 ? L - D.r[3] * 0.2 : L);
    const r = (D.r[k] + (D.r[k + 1] - D.r[k]) * clamp(t / L, 0, 1)) * 1.08 * rs;
    for (let a = -2; a <= 2; a++) {
      const ang = a * 0.5;
      // palm side is -Y; sweep toward the sides
      const ly = -Math.cos(ang) * r, lz = Math.sin(ang) * r * D.width * ws;
      const lx = k === 2 && i === n ? t + D.r[3] * 0.6 : t;
      const x = e[12] + e[0] * lx + e[4] * ly + e[8] * lz;
      const y = e[13] + e[1] * lx + e[5] * ly + e[9] * lz;
      const z = e[14] + e[2] * lx + e[6] * ly + e[10] * lz;
      m = Math.min(m, obstacle(x, y, z));
    }
  }
  return m;
}

/**
 * Curl the fingers and the thumb of `start` until each phalanx meets the
 * obstacle (hand frame): joints close together at `speeds`; once a phalanx
 * touches, it and every joint before it lock, the rest keep closing.
 */
export function solveGrip(start: HandPose, obstacle: SDF, opts: GripOpts = {}): HandPose {
  const P = clonePose(start);
  const press = opts.press ?? 0.0012;
  const sp = opts.speeds ?? [1.0, 1.45, 0.9];
  const step = opts.step ?? 0.006;
  const maxSteps = opts.maxSteps ?? 320;
  const limits = [1.6, 1.9, 1.35];
  for (let d = 0; d < 5; d++) {
    const locked = [false, false, false];
    for (let s = 0; s < maxSteps; s++) {
      let moved = false;
      for (let j = 0; j < 3; j++) {
        if (locked[j]) continue;
        if (d < 4) {
          const f = P.fingers[d];
          if (f.flex[j] < limits[j]) {
            f.flex[j] += sp[j] * step;
            moved = true;
          } else locked[j] = true;
        } else {
          // thumb: the metacarpal hardly curls; MCP and IP close
          if (j === 0) {
            locked[0] = true;
            continue;
          }
          const T = P.thumb;
          if (T.flex[j - 1] < limits[j]) {
            T.flex[j - 1] += sp[j] * step * 0.8;
            moved = true;
          } else locked[j] = true;
        }
      }
      if (!moved) break;
      const fr = boneFrames(P);
      for (let k = 0; k < 3; k++) {
        if (d === 4 && k === 0) continue;
        if (phalanxContact(fr, d, k, obstacle, opts.shape?.thumb ?? 0) < -press) for (let j = 0; j <= k; j++) locked[j] = true;
      }
      if (locked.every(Boolean)) break;
    }
  }
  return P;
}

// ---------------------------------------------------------------- geometry
export interface HandGeoOpts {
  /** mesh cell (m) */
  cell?: number;
  /** bake ambient occlusion against this extra SDF too (hand frame), e.g. the rim */
  occluder?: SDF;
}

/** joint ids: MCP d (0..4), PIP 5+d, DIP 10+d (the thumb: CMC→MCP→IP) */
export function buildHandGeometry(P: HandPose, field: HandField, opts: HandGeoOpts = {}): THREE.BufferGeometry {
  const cell = opts.cell ?? 0.0009;
  const f = field.sdf;
  // bounds from the posed joints
  const box = new THREE.Box3();
  for (let b = 0; b < NBONES; b++) box.expandByPoint(new THREE.Vector3().setFromMatrixPosition(field.frames[b]));
  for (let d = 0; d < 5; d++) {
    const D = ANATOMY.digits[d];
    box.expandByPoint(new THREE.Vector3(D.len[2], 0, 0).applyMatrix4(field.frames[boneOf(d, 2)]));
  }
  box.expandByPoint(new THREE.Vector3(0.108, 0, 0).applyMatrix4(field.frames[FORE]));
  box.expandByScalar(0.024);
  const t0 = performance.now();
  const g = meshSDFBand(f, box.min, box.max, cell);
  const t1 = performance.now();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  const n = pos.count;
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  const aLocal = new Float32Array(n * 3);
  const aIds = new Float32Array(n * 2);
  const aJoint = new Float32Array(n * 3);
  const aNerve = new Float32Array(n * 2);
  const aAO = new Float32Array(n);
  const F = field.frames.map(toFr);
  const parent = (b: number) => (b <= 1 ? (b === 0 ? 1 : -1) : (b - 2) % 3 === 0 ? PALM : b - 1);
  const child = (b: number) => (b >= 2 && (b - 2) % 3 < 2 ? b + 1 : -1);
  // the nerve's arc length along the skeleton to each bone's proximal joint
  const arc0: number[] = new Array(NBONES).fill(0);
  for (let d = 0; d < 5; d++) {
    const D = ANATOMY.digits[d];
    let s = d === 4 ? Math.hypot(...D.base) : D.base[0];
    for (let k = 0; k < 3; k++) {
      arc0[boneOf(d, k)] = s;
      s += D.len[k];
    }
  }
  const ARC_MAX = 0.19;
  const cand: number[] = [];
  const dist = new Float64Array(NBONES);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // nearest bone
    let best = PALM, bd = 1e9;
    for (let b = 0; b < NBONES; b++) {
      if (field.boneBound(b, x, y, z) > bd + 0.012) {
        dist[b] = 1e9;
        continue;
      }
      const v = field.boneDist(b, x, y, z);
      dist[b] = v;
      if (v < bd) {
        bd = v;
        best = b;
      }
    }
    // soft weights along the chain (the bone, its parent, its child; the palm with all its children)
    cand.length = 0;
    cand.push(best);
    const pa = parent(best);
    if (pa >= 0) cand.push(pa);
    const ch = child(best);
    if (ch >= 0) cand.push(ch);
    if (best === PALM) {
      cand.push(FORE);
      for (let d = 0; d < 5; d++) cand.push(boneOf(d, 0));
    }
    const sig = 0.0024;
    const ws = cand.map((b) => Math.exp(-Math.max(dist[b] - bd, 0) / sig));
    const order = cand.map((b, j) => [b, ws[j]] as [number, number]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = order.reduce((a, o) => a + o[1], 0);
    for (let j = 0; j < 4; j++) {
      skinIndex[i * 4 + j] = j < order.length ? order[j][0] : 0;
      skinWeight[i * 4 + j] = j < order.length ? order[j][1] / sum : 0;
    }
    // local coords in the nearest bone
    local(F[best], x, y, z);
    aLocal[i * 3] = L3[0];
    aLocal[i * 3 + 1] = L3[1];
    aLocal[i * 3 + 2] = L3[2];
    // the nearest joint (for creases and wrinkles): measured in the distal bone of that joint
    let jb = -1;
    if (best >= 2) {
      const k = (best - 2) % 3;
      local(F[best], x, y, z);
      const D = ANATOMY.digits[Math.floor((best - 2) / 3)];
      const L = D.len[k];
      jb = L3[0] < L * 0.5 || child(best) < 0 ? best : best + 1;
    } else if (best === PALM) {
      // the nearest knuckle, if close
      let m = 1e9;
      for (let d = 0; d < 5; d++) {
        const b0 = boneOf(d, d === 4 ? 1 : 0);
        const o = F[b0].o;
        const dd = Math.hypot(x - o[0], y - o[1], z - o[2]);
        if (dd < m) {
          m = dd;
          jb = b0;
        }
      }
      if (m > 0.022) jb = -1;
    }
    if (jb >= 0) {
      local(F[jb], x, y, z);
      const d = Math.floor((jb - 2) / 3), k = (jb - 2) % 3;
      const r = ANATOMY.digits[d].r[k];
      aJoint[i * 3] = L3[0];
      aJoint[i * 3 + 1] = clamp(L3[1] / r, -1.5, 1.5);
      aJoint[i * 3 + 2] = clamp(L3[2] / r, -1.5, 1.5);
      aIds[i * 2 + 1] = k * 5 + d;
    } else {
      aJoint[i * 3] = 1;
      aIds[i * 2 + 1] = -1;
    }
    aIds[i * 2] = best;
    // nerve: arc length from the wrist, lateral distance from the nearest nerve line (on the back)
    let s = 0, lat = 1;
    if (best === FORE) {
      local(F[FORE], x, y, z);
      s = -L3[0];
      lat = L3[1] > 0 ? Math.abs(Math.atan2(L3[2], L3[1])) * 0.02 : 1;
    } else if (best === PALM) {
      s = Math.max(x, 0);
      if (y > -0.004) {
        for (let d = 0; d < 4; d++) {
          const h = ANATOMY.digits[d].base;
          const z0 = 0.002 + (h[2] - 0.002) * 0.25;
          const t = clamp(x / h[0], 0, 1);
          lat = Math.min(lat, Math.abs(z - (z0 + (h[2] - z0) * t)));
        }
        const tb = F[boneOf(4, 1)].o;
        const t = clamp(x / tb[0], 0, 1);
        lat = Math.min(lat, Math.abs(z - (0.0 + (tb[2] - 0.0) * t)) + Math.abs(y - (0.004 + (tb[1] - 0.004) * t)) * 0.5);
      }
    } else {
      local(F[best], x, y, z);
      s = arc0[best] + L3[0];
      const D = ANATOMY.digits[Math.floor((best - 2) / 3)];
      lat = Math.abs(Math.atan2(L3[2] / D.width, L3[1])) * D.r[(best - 2) % 3];
    }
    aNerve[i * 2] = s / ARC_MAX;
    aNerve[i * 2 + 1] = lat;
    // ambient occlusion: how much the hand (and the occluder) crowd the normal
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    let o = 0, w = 1;
    for (let k = 1; k <= 4; k++) {
      const h = 0.0018 * k * k * 0.6 + 0.001;
      const px = x + nx * h, py = y + ny * h, pz = z + nz * h;
      let dd = f(px, py, pz);
      if (opts.occluder) dd = Math.min(dd, opts.occluder(px, py, pz));
      o += Math.max(h - dd, 0) * w;
      w *= 0.62;
    }
    aAO[i] = clamp(1 - o * 95, 0.15, 1);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  g.setAttribute('aLocal', new THREE.Float32BufferAttribute(aLocal, 3));
  g.setAttribute('aIds', new THREE.Float32BufferAttribute(aIds, 2));
  g.setAttribute('aJoint', new THREE.Float32BufferAttribute(aJoint, 3));
  g.setAttribute('aNerve', new THREE.Float32BufferAttribute(aNerve, 2));
  g.setAttribute('aAO', new THREE.Float32BufferAttribute(aAO, 1));
  g.userData.timing = { mesh: t1 - t0, attrs: performance.now() - t1, verts: n };
  return g;
}

// ---------------------------------------------------------------- skin material
export interface SkinOpts {
  /** base skin colour (sRGB) */
  color?: THREE.ColorRepresentation;
  /** the nerve glow colour (linear) */
  nerveColor?: THREE.Color;
  /**
   * opt-in (default off, so the films already made keep their look): veins on the back of the hand and the
   * wrist, the back of the hand paler and more olive than the palm, flushed knuckles and fingertips, and a
   * mid-scale skin relief that breaks up the highlights (all in the bind pose's continuous coordinates)
   */
  detail?: boolean;
}

/** the per-bone segment data the shader needs (length, radii) */
function segUniforms() {
  const L = new Array(NBONES).fill(0), r0 = new Array(NBONES).fill(0.01), r1 = new Array(NBONES).fill(0.01), w = new Array(NBONES).fill(1);
  for (let d = 0; d < 5; d++)
    for (let k = 0; k < 3; k++) {
      const D = ANATOMY.digits[d];
      const b = boneOf(d, k);
      L[b] = D.len[k];
      r0[b] = D.r[k];
      r1[b] = D.r[k + 1];
      w[b] = D.width;
    }
  return { L, r0, r1, w };
}

/**
 * The skin: a MeshPhysicalMaterial with a shader layer. Uniforms on
 * `mat.userData.uniforms`: uNerveFront (0..1 wrist → fingertips), uNerve (glow),
 * uTime, uSqueeze (0..1: knuckles blanch, the grip tightens).
 */
export function skinMaterial(o: SkinOpts = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0xd9a88a,
    roughness: 0.5,
    metalness: 0,
    sheen: 0.22,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0.85, 0.62, 0.52),
    specularIntensity: 0.55,
    envMapIntensity: 0.5,
  });
  const S = segUniforms();
  const uniforms = {
    uNerveFront: { value: 0 },
    uNerve: { value: 0 },
    uTime: { value: 0 },
    uSqueeze: { value: 0 },
    /** detail: how much the veins stand (0..1) */
    uVeins: { value: 1 },
    /** detail: the web of the thumb, a segment in bind coordinates (hand frame); zero = none */
    uWeb0: { value: new THREE.Vector3() },
    uWeb1: { value: new THREE.Vector3() },
    uNerveCol: { value: (o.nerveColor ?? new THREE.Color(0.25, 0.52, 1.25)).clone() },
    uSegL: { value: S.L },
    uSegR0: { value: S.r0 },
    uSegR1: { value: S.r1 },
    uSegW: { value: S.w },
  };
  mat.userData.uniforms = uniforms;
  const detail = !!o.detail;
  mat.customProgramCacheKey = () => (detail ? 'ay-skin-2d' : 'ay-skin-1');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    if (detail) {
      sh.vertexShader = '#define SKIN_DETAIL 1\n' + sh.vertexShader;
      sh.fragmentShader = '#define SKIN_DETAIL 1\n' + sh.fragmentShader;
    }
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec3 aLocal; attribute vec2 aIds; attribute vec3 aJoint; attribute vec2 aNerve; attribute float aAO;
        varying vec3 vLoc; flat varying float vPart; flat varying float vJid; varying vec3 vJoint; varying vec2 vNerve; varying float vAO;
        #ifdef SKIN_DETAIL
        varying vec3 vBind;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vLoc = aLocal; vPart = aIds.x; vJid = aIds.y; vJoint = aJoint; vNerve = aNerve; vAO = aAO;
        #ifdef SKIN_DETAIL
        vBind = position;
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        #define SKIN_SSS 1
        uniform float uNerveFront, uNerve, uTime, uSqueeze, uVeins; uniform vec3 uNerveCol;
        #ifdef SKIN_DETAIL
        uniform vec3 uWeb0, uWeb1;
        varying vec3 vBind;
        float segD3(vec3 p, vec3 a, vec3 b){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-10), 0.0, 1.0); return length(pa - ba * h); }
        float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
        #endif
        uniform float uSegL[${NBONES}]; uniform float uSegR0[${NBONES}]; uniform float uSegR1[${NBONES}]; uniform float uSegW[${NBONES}];
        varying vec3 vLoc; flat varying float vPart; flat varying float vJid; varying vec3 vJoint; varying vec2 vNerve; varying float vAO;
        float skinThin;
        float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(hh(i), hh(i+vec3(1,0,0)), f.x), mix(hh(i+vec3(0,1,0)), hh(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(hh(i+vec3(0,0,1)), hh(i+vec3(1,0,1)), f.x), mix(hh(i+vec3(0,1,1)), hh(i+vec3(1,1,1)), f.x), f.y), f.z); }
        vec3 bumpN(vec3 n, vec3 pos, float h){
          vec3 dpx = dFdx(pos), dpy = dFdy(pos); float hx = dFdx(h), hy = dFdy(h);
          vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
          vec3 g = sign(det) * (hx * r1 + hy * r2);
          vec3 nb = normalize(abs(det) * n - g);
          return (abs(det) < 1e-14) ? n : nb;
        }
        // skin layer state, filled before lighting
        float gNail; float gCrease; float gH; vec3 gTint; float gRough;
        void skinLayer(){
          gNail = 0.0; gCrease = 0.0; gH = 0.0; gTint = vec3(1.0); gRough = 0.5;
          int part = int(vPart + 0.5);
          int jid = int(vJid + 0.5);
          bool isDigit = part >= 2;
          int k = isDigit ? (part - 2) - 3 * ((part - 2) / 3) : -1;
          float L = isDigit ? uSegL[part] : 0.0;
          float r0 = isDigit ? uSegR0[part] : 0.0, r1 = isDigit ? uSegR1[part] : 0.0, w = isDigit ? uSegW[part] : 1.0;
          vec3 q = vLoc;
          float rr = isDigit ? mix(r0, r1, clamp(q.x / max(L, 1e-4), 0.0, 1.0)) : 0.01;
          float dors = isDigit ? q.y / rr : 0.0;           // +1 on the back, -1 on the pad
          float latN = isDigit ? q.z / (rr * w) : 0.0;
          // ---- nails (distal segments): a plate on the back, cuticle, lunula, free edge
          if (k == 2) {
            float Lc = L - r1;
            float x0 = 0.36 * Lc, x1 = L - r1 * 0.12;
            float u = (q.x - x0) / (x1 - x0);
            float halfW = 0.74 * (1.0 - 0.15 * pow(clamp(1.0 - u, 0.0, 1.0), 2.0));
            // the cuticle edge: a U opening toward the tip
            float cut = u - 0.1 * (1.0 - pow(clamp(abs(latN) / halfW, 0.0, 1.0), 2.0)) * -1.0;
            float inside = smoothstep(-0.02, 0.03, cut) * smoothstep(halfW + 0.05, halfW - 0.05, abs(latN)) * smoothstep(0.15, 0.4, dors);
            float tipFade = smoothstep(1.12, 1.0, u);
            gNail = inside * tipFade;
            // the cuticle groove and the side folds (relief)
            float fold = exp(-pow(cut / 0.05, 2.0)) * smoothstep(halfW + 0.1, halfW - 0.1, abs(latN)) + exp(-pow((abs(latN) - halfW) / 0.07, 2.0)) * smoothstep(-0.05, 0.1, u) * smoothstep(1.05, 0.85, u);
            gH -= 0.00022 * fold * smoothstep(0.1, 0.4, dors);
            gH += 0.00012 * gNail;
            // lunula (pale half moon) and the white free edge
            float lun = gNail * smoothstep(0.24, 0.12, u - 0.06 * (1.0 - latN * latN));
            float free_ = gNail * smoothstep(0.9, 0.97, u);
            vec3 bed = vec3(0.96, 0.72, 0.68);
            gTint = mix(gTint, bed, gNail);
            gTint = mix(gTint, vec3(1.06, 0.95, 0.9), lun * 0.6);
            gTint = mix(gTint, vec3(1.14, 1.08, 0.98), free_);
            #ifdef SKIN_DETAIL
            // the plate reads as a plate: the fold round it darker, the bed a touch paler than the skin
            gTint *= mix(vec3(1.0), vec3(0.7, 0.58, 0.56), clamp(fold * smoothstep(0.1, 0.4, dors), 0.0, 1.0) * 0.6);
            gTint *= mix(vec3(1.0), vec3(1.1, 1.04, 1.02), gNail);
            #endif
          }
          // ---- joints: dorsal knuckle wrinkles, palm-side creases (in the joint's own frame)
          #ifdef SKIN_DETAIL
          // a triangle spanning two joints' frames interpolates nonsense through s = 0 (a jagged scratch mid-bone): skip it
          bool jointOk = fwidth(vJoint.x) < 2.5 * max(length(fwidth(vBind)), 1e-7);
          #else
          bool jointOk = true;
          #endif
          if (jid >= 0 && vJoint.x < 0.5 && jointOk) {
            int jk = jid / 5;           // 0 MCP, 1 PIP, 2 DIP
            float s = vJoint.x;          // axial distance from the joint (m)
            float jd = vJoint.y;         // + back, - palm
            float jl = vJoint.z;
            float span = jk == 0 ? 0.008 : (jk == 1 ? 0.0065 : 0.0045);
            float onBack = smoothstep(0.2, 0.75, jd) * smoothstep(1.1, 0.6, abs(jl));
            if (jk > 0) {
              // concentric wrinkles over the knuckle, bowed around it
              float bow = s + 0.0016 * jl * jl;
              float wr = sin(bow / span * 3.14159 * 2.6 + 0.6 * vn(vec3(jl * 3.0, jd, float(jid))));
              float env = exp(-pow(s / span, 2.0)) * onBack;
              #ifdef SKIN_DETAIL
              // deeper, finer-edged lines that read at full size, darker in their valleys
              float wl = smoothstep(0.45, 1.0, wr);
              gH -= 0.0003 * wl * env * (1.0 - 0.5 * uSqueeze);
              gTint *= mix(vec3(1.0), vec3(0.8, 0.66, 0.64), wl * env * 0.5);
              #else
              gH -= 0.00014 * smoothstep(0.35, 1.0, wr) * env * (1.0 - 0.6 * uSqueeze);
              #endif
              gTint *= mix(vec3(1.0), vec3(0.93, 0.83, 0.8), env * 0.55);
              // palm-side flexion creases (a double line at the middle joint)
              float onPad = smoothstep(-0.25, -0.7, jd);
              float c1 = exp(-pow((s + 0.0004) / 0.00045, 2.0));
              float c2 = jk == 1 ? exp(-pow((s - 0.0016) / 0.0004, 2.0)) : 0.0;
              gCrease = max(gCrease, (c1 + c2 * 0.8) * onPad);
            } else {
              // over the big knuckles: stretched, paler skin with a few soft folds
              float env = exp(-pow(s / 0.007, 2.0)) * smoothstep(0.3, 0.9, jd);
              gTint *= mix(vec3(1.0), vec3(0.95, 0.86, 0.84), env * 0.5);
              gTint = mix(gTint, gTint * vec3(1.06, 1.02, 1.0), env * uSqueeze);
            }
            gH -= 0.0002 * gCrease;
          }
          // ---- colour: redder knuckles, fingertips and palm; the back of the hand a touch paler
          if (isDigit) {
            float tipRed = k == 2 ? smoothstep(0.3, 1.0, q.x / L) : 0.0;
            gTint *= mix(vec3(1.0), vec3(1.02, 0.86, 0.84), tipRed * (1.0 - gNail) * 0.8);
            gTint *= mix(vec3(1.0), vec3(1.0, 0.9, 0.88), smoothstep(-0.2, -0.8, dors) * 0.6);
            // squeezed: the knuckles blanch, the fingertips flush
            gTint = mix(gTint, gTint * vec3(1.05, 1.03, 1.0), uSqueeze * smoothstep(0.4, 0.9, dors) * 0.6);
          }
          // fine skin texture (pores and a criss-cross) and blotchy colour
          #ifdef SKIN_DETAIL
          vec3 wp = vBind * 900.0;
          #else
          vec3 wp = vLoc * 900.0 + float(part) * 13.0;
          #endif
          float micro = vn(wp) * 0.6 + vn(wp * 2.3) * 0.4;
          gH += 0.000018 * (micro - 0.5) * (1.0 - gNail);
          #ifdef SKIN_DETAIL
          float blot = vn(vBind * 160.0);
          #else
          float blot = vn(vLoc * 160.0 + float(part) * 3.7);
          #endif
          gTint *= 0.96 + 0.08 * blot;
          gRough = mix(0.52 + 0.08 * (micro - 0.5), 0.2, gNail);
          gRough = mix(gRough, 0.62, gCrease);
          gTint *= mix(vec3(1.0), vec3(0.62, 0.5, 0.5), gCrease * 0.7);
          #ifdef SKIN_DETAIL
          {
            // continuous coordinates (the bind pose, hand frame), so nothing seams where the bones meet
            vec3 b = vBind;
            // a mid-scale relief: soft undulations that break the highlights up as real skin does
            float mid = vn(b * 420.0) * 0.6 + vn(b * 1100.0 + 7.0) * 0.4;
            gH += 0.00005 * (mid - 0.5) * (1.0 - gNail);
            // a broader, broken highlight (a single smooth lobe reads as plastic)
            gRough = mix(gRough, 0.58 + 0.16 * (mid - 0.5), (1.0 - gNail) * (1.0 - gCrease));
            // the back of the hand and the wrist: veins rising from between the knuckles to the wrist
            if (part <= 1) {
              float dorsal = smoothstep(0.001, 0.007, b.y);
              vec2 p = b.xz + 0.0011 * vec2(vn(b * 150.0) - 0.5, vn(b * 150.0 + 17.0) - 0.5);
              float d = 1.0;
              d = min(d, segD(p, vec2(0.079, -0.0148), vec2(0.057, -0.0118)));
              d = min(d, segD(p, vec2(0.057, -0.0118), vec2(0.031, -0.0168)));
              d = min(d, segD(p, vec2(0.031, -0.0168), vec2(-0.018, -0.0215)));
              d = min(d, segD(p, vec2(0.077, 0.0038), vec2(0.061, 0.0022)));
              d = min(d, segD(p, vec2(0.061, 0.0022), vec2(0.049, -0.0102)));
              d = min(d, segD(p, vec2(0.073, 0.0208), vec2(0.053, 0.0172)));
              d = min(d, segD(p, vec2(0.053, 0.0172), vec2(0.027, 0.0196)));
              d = min(d, segD(p, vec2(0.027, 0.0196), vec2(-0.018, 0.0222)));
              d = min(d, segD(p, vec2(0.051, -0.0112), vec2(0.047, 0.0035)));
              d = min(d, segD(p, vec2(0.047, 0.0035), vec2(0.045, 0.0178)));
              float rad = 0.00118 * (0.85 + 0.3 * vn(b * 90.0));
              float prof = exp(-pow(d / rad, 2.0));
              float v = prof * dorsal * smoothstep(0.084, 0.07, b.x) * smoothstep(-0.022, -0.008, b.x) * uVeins;
              gH += 0.00036 * v;
              gTint = mix(gTint, gTint * vec3(0.82, 0.87, 1.04), v * 0.5);
              // the back of the hand a touch paler and more olive than the palm; the palm pinker
              gTint *= mix(vec3(1.0), vec3(1.025, 1.0, 0.94), dorsal);
              gTint *= mix(vec3(1.0), vec3(1.03, 0.93, 0.9), smoothstep(-0.002, -0.009, b.y));
            }
            // warmth where light passes through thin flesh: the web of the thumb, the knuckle tops, the fingertips
            float web = exp(-pow(segD3(b, uWeb0, uWeb1) / 0.009, 2.0)) * step(1e-6, distance(uWeb0, uWeb1));
            gTint *= mix(vec3(1.0), vec3(1.04, 0.86, 0.82), web * 0.75);
            if (jid >= 0 && jid < 5 && vJoint.x < 0.5 && jointOk) gTint *= mix(vec3(1.0), vec3(1.03, 0.9, 0.87), exp(-pow(vJoint.x / 0.007, 2.0)) * smoothstep(0.2, 0.9, vJoint.y) * 0.6);
            if (k == 2) gTint *= mix(vec3(1.0), vec3(1.02, 0.88, 0.86), smoothstep(0.45, 1.0, vLoc.x / L) * (1.0 - gNail) * 0.5);
            // flushed finger joints and fingertips (blood close under thin skin)
            if (isDigit && k > 0) gTint *= mix(vec3(1.0), vec3(1.02, 0.9, 0.88), smoothstep(-0.1, 0.6, dors) * exp(-pow(vLoc.x / 0.006, 2.0)) * 0.7);
            // the wrist's creases where the hand bends back (hand frame, across the forearm/palm join)
            if (part <= 1) {
              float wc = sin(b.x * 2400.0 + 2.0 * vn(b * 300.0));
              float onTop = smoothstep(0.006, 0.014, b.y) * exp(-pow((b.x + 0.004) / 0.008, 2.0));
              gH -= 0.00005 * smoothstep(0.6, 1.0, wc) * onTop;
            }
          }
          #endif
          // thin parts (finger edges) pass back light
          skinThin = isDigit ? 0.6 + 0.4 * (1.0 - abs(dors)) : 0.25;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        skinLayer();
        diffuseColor.rgb *= gTint;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = gRough;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = bumpN(normal, -vViewPosition, gH);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          // the nerves: light under the skin, wrist to fingertips (a soft halo round a bright core)
          float lat = vNerve.y;
          float core = exp(-pow(lat / 0.0011, 2.0)), halo = exp(-pow(lat / 0.0042, 2.0));
          float lit = 1.0 - smoothstep(uNerveFront - 0.05, uNerveFront, vNerve.x);
          float pulse = exp(-pow((fract(vNerve.x * 2.2 - uTime * 1.5) - 0.5) * 6.0, 2.0));
          totalEmissiveRadiance += uNerveCol * (core * (1.2 + 2.0 * pulse) + halo * 0.35) * lit * uNerve * (1.0 - gNail);
        }`,
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
        #ifdef SKIN_DETAIL
        {
          // in the folds the light that gets in comes back red (it has travelled through flesh)
          vec3 aoC = mix(vec3(1.0, 0.5, 0.4) * vAO, vec3(1.0), vAO);
          reflectedLight.indirectDiffuse *= aoC;
          reflectedLight.directDiffuse *= mix(vec3(1.0), aoC, 0.6);
        }
        #else
        reflectedLight.indirectDiffuse *= vAO;
        reflectedLight.directDiffuse *= mix(1.0, vAO, 0.6);
        #endif
        reflectedLight.indirectSpecular *= vAO;
        reflectedLight.directSpecular *= mix(1.0, vAO, 0.7);`,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
          /* glsl */ `#ifdef SKIN_SSS
            {
              // subsurface: the light wraps past the terminator, warmest in red
              float nl = dot( geometryNormal, directLight.direction );
              #ifdef SKIN_DETAIL
              vec3 wrapW = vec3( 0.42, 0.19, 0.11 );
              #else
              vec3 wrapW = vec3( 0.5, 0.22, 0.13 );
              #endif
              vec3 wrapNL = clamp( ( vec3( nl ) + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );
              wrapNL = mix( wrapNL, wrapNL * wrapNL * ( 3.0 - 2.0 * wrapNL ), 0.35 );
              reflectedLight.directDiffuse += directLight.color * wrapNL * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
              // back light through thin flesh
              float back = pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 3.0 );
              float edge = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 1.5 );
              reflectedLight.directDiffuse += directLight.color * back * ( 0.25 + 0.75 * edge ) * skinThin * vec3( 0.55, 0.12, 0.05 ) * material.diffuseContribution;
            }
            #else
            reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
            #endif`,
        ),
      );
  };
  return mat;
}

/** standard skin attributes the ghost/sketch materials can read too */
export const HAND_ATTRS = ['aLocal', 'aIds', 'aJoint', 'aNerve', 'aAO'] as const;
