import * as THREE from 'three';
import { NBONES, boneOf, buildHandGeometry, clonePose, restPose, skinDeltas, skinMaterial, type HandField, type HandPose, type V3 } from './ay-hand.ts';
import { clamp, ellipsoid0, roundConeX, smax, smin, smoothstep, type SDF } from './ay-sdfmesh.ts';
import { applyDQS } from './hand-real.ts';
import type { Sphere } from '../kit/contact.ts';

/**
 * No. 14's OPERATOR'S HAND (sweep 9: the user, twice, "super weird looking"; "super natural looking ... hill climb a lot
 * here"). A fork of heroes/hand-real.ts for this film alone, so the shared hand (Nos. 02, 09, 11, 16, 18) never moves.
 * The same rig and pose format (ay-hand's 17 bones and HandPose), the same skin and dual-quaternion skinning, but a man's
 * hand measured from life instead of the shared one's long narrow palm:
 *
 *   breadth    8.2 cm across the knuckles for a 19 cm hand (the shared hand: 7.1 cm, a breadth/length of 0.37 where a
 *              real hand is about 0.44); the knuckles 2.0-2.1 cm apart (1.6-1.8: fingers pressed together), the
 *              metacarpals fanning from a 3.5 cm carpus (2.5)
 *   back       flat from the knuckles to the wrist: the carpus no higher than the metacarpals (it stood 5 mm proud:
 *              the hump on the back of the hand at the wrist)
 *   thenar     a pad on the palm side of the thumb's metacarpal, swelling toward the palm's centre and flat on its
 *              back (a round cone 3.4 cm thick all round the metacarpal: the ball at the thumb's base)
 *   wrist      5.9 × 3.6 cm, its back level with the back of the hand (the forearm's axis sat 3 mm high: a step)
 *
 * Every number is at the top of the file (PC_ANATOMY, PALM, THENAR, CARPUS, FOREARM). Look-dev: the film's own lab,
 * src/cinema/songs/pc/lab/hand.html (EDIT.md › "The hand's look"). The hand's frame is ay-hand's: a right hand, wrist at
 * the origin, fingers +X, back of the hand +Y, thumb toward −Z, metres.
 */

// ---------------------------------------------------------------- the skeleton (ay-hand's, wider)
export interface DigitDef {
  base: V3;
  len: [number, number, number];
  r: [number, number, number, number];
  width: number;
}
export const PC_ANATOMY = {
  digits: [
    { base: [0.0885, 0.001, -0.0288], len: [0.0445, 0.0258, 0.021], r: [0.0097, 0.0087, 0.0076, 0.0066], width: 1.07 },
    { base: [0.0925, 0.003, -0.0078], len: [0.049, 0.0292, 0.0215], r: [0.0099, 0.0089, 0.0078, 0.0068], width: 1.07 },
    { base: [0.0885, 0.001, 0.0127], len: [0.0455, 0.0278, 0.021], r: [0.0093, 0.0084, 0.0073, 0.0064], width: 1.07 },
    { base: [0.0792, -0.002, 0.0318], len: [0.0355, 0.0205, 0.0195], r: [0.0082, 0.0074, 0.0066, 0.0058], width: 1.06 },
    // the thumb, from its CMC joint (segment 0 is the metacarpal, inside the thenar)
    { base: [0.0215, -0.0105, -0.0245], len: [0.046, 0.031, 0.0272], r: [0.0122, 0.0108, 0.0097, 0.0087], width: 1.14 },
  ] as DigitDef[],
  /** the metacarpals' carpal ends (the knuckle heads are the digit bases) */
  metaBase: [
    [0.017, 0.004, -0.0165],
    [0.017, 0.005, -0.005],
    [0.017, 0.004, 0.006],
    [0.015, 0.001, 0.0165],
  ] as V3[],
  thumbDir: [0.62, -0.36, -0.7] as V3,
  thumbUp: [0.12, 0.62, -0.78] as V3,
};
const A = PC_ANATOMY;

const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const rot = (axis: THREE.Vector3, a: number) => new THREE.Matrix4().makeRotationFromQuaternion(_q.setFromAxisAngle(axis, a));

/** the bone frames for a pose (ay-hand's boneFrames on PC_ANATOMY): 0 forearm, 1 palm, then boneOf(d, k) */
export function pcFrames(P: HandPose): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const ax = new THREE.Vector3(...P.armDir).normalize();
  const ay = new THREE.Vector3(0, 1, 0).addScaledVector(ax, -ax.y).normalize();
  const az = new THREE.Vector3().crossVectors(ax, ay);
  out.push(new THREE.Matrix4().makeBasis(ax, ay, az));
  out.push(new THREE.Matrix4());
  for (let d = 0; d < 4; d++) {
    const D = A.digits[d];
    const f = P.fingers[d];
    const m = new THREE.Matrix4().makeTranslation(...D.base).multiply(rot(AY, f.yaw)).multiply(rot(AX, f.roll));
    for (let k = 0; k < 3; k++) {
      if (k > 0) m.multiply(_m.makeTranslation(D.len[k - 1], 0, 0));
      m.multiply(rot(AZ, -f.flex[k]));
      out.push(m.clone());
    }
  }
  {
    const D = A.digits[4];
    const T = P.thumb;
    const x = new THREE.Vector3(...A.thumbDir).normalize();
    const y = new THREE.Vector3(...A.thumbUp);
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

// ---------------------------------------------------------------- the shape (all tweakables)
/** a digit's section along its bones, as shares of the taper radius (hand-real's PROFILE) */
const PROFILE = { width: 0.99, jointW: 0.06, jointS: 0.0062, dorsal: 0.86, jointD: 0.045, volar: 0.84, pad: 0.09, crease: 0.028, creaseS: 0.0019, tipCap: 1.12, tipPad: 0.2 };
/** the thumb's section: as wide as a finger's for its radius and a little flatter; a broad flat end */
const THUMB_PROFILE = { width: 0.9, depth: 0.84, tipCap: 1.6 };
/** the palm's body: its half-width at the wrist and at the knuckles (m), its centre across (z) */
const PALM = { hzWrist: 0.0292, hzKnuckle: 0.0392, cz: 0.0018 };
/** the thenar (the thumb's ball, on the palm side of its metacarpal): length (share of the metacarpal), its half-thickness
 *  on the back (thumb's +y: barely past the bone), toward the palm (−y), across (z), each at its root and its end (m) */
const THENAR = { len: 0.78, back: [0.0118, 0.0102], volar: [0.0165, 0.0105], side: [0.0142, 0.0108], drop: 0.0012, k: 0.016 };
/** the carpus under the back of the wrist: centre, radii (m); its top level with the metacarpals' (0.0125) */
const CARPUS = { c: [0.006, -0.0008, 0.0016] as V3, r: [0.028, 0.0132, 0.0285] as V3 };
/** the forearm at the wrist (half-width, half-depth, m), how much it grows by 10 cm up, its axis below the hand's centre
 *  (its back level with the back of the hand), and how far it narrows into the hand's root */
const FOREARM = { rz: 0.0296, ry: 0.0178, grow: [0.0048, 0.0042], cy: -0.0022, neck: 0.14 };
/** the web between neighbouring fingers; the first web (index to thumb) */
const WEB = { along: 0.021, volar: 0.0052, r: 0.0041, k: 0.0048 };
const THUMB_WEB = { t: 0.92, r0: 0.0072, r1: 0.006, k: 0.0165, at: 0.66 };
/** the joint blends across each joint (half-widths along the bone, m) */
const BLEND = { mcp: 0.0125, pip: 0.0078, dip: 0.0058, thumbCmc: 0.016, thumbMcp: 0.0085, thumbIp: 0.0065, wrist: [-0.02, 0.012] as [number, number] };

// ---------------------------------------------------------------- the field
const toFr = (m: THREE.Matrix4) => {
  const e = m.elements;
  return { ox: e[12], oy: e[13], oz: e[14], xx: e[0], xy: e[1], xz: e[2], yx: e[4], yy: e[5], yz: e[6], zx: e[8], zy: e[9], zz: e[10] };
};
type Fr = ReturnType<typeof toFr>;
const LL = [0, 0, 0];
function local(F: Fr, x: number, y: number, z: number) {
  const dx = x - F.ox, dy = y - F.oy, dz = z - F.oz;
  LL[0] = dx * F.xx + dy * F.xy + dz * F.xz;
  LL[1] = dx * F.yx + dy * F.yy + dz * F.yz;
  LL[2] = dx * F.zx + dy * F.zy + dz * F.zz;
}
const sph = (x: number, y: number, z: number, c: readonly number[], r: number) => Math.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r;
function roundCone(px: number, py: number, pz: number, a: readonly number[], b: readonly number[], r0: number, r1: number) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const L = Math.sqrt(ux * ux + uy * uy + uz * uz);
  const qx = px - a[0], qy = py - a[1], qz = pz - a[2];
  const t = (qx * ux + qy * uy + qz * uz) / L;
  const rx = qx - (ux / L) * t, ry = qy - (uy / L) * t, rz = qz - (uz / L) * t;
  return roundConeX(t, Math.sqrt(rx * rx + ry * ry + rz * rz), 0, L, r0, r1);
}
const gauss = (x: number, s: number) => Math.exp(-(x * x) / (s * s));

/** one bone of a digit as a swept egg section (hand-real's segment) */
function segment(lx: number, ly: number, lz: number, L: number, r0: number, r1: number, w: number, k: number, thumb: boolean) {
  const u = clamp(lx / L, 0, 1);
  const rb = r0 + (r1 - r0) * u;
  const P = PROFILE;
  const jNear = k > 0 ? gauss(lx, P.jointS) : 0;
  const jFar = k < 2 ? gauss(lx - L, P.jointS) : 0;
  const j = Math.max(jNear, jFar);
  let hw = rb * (P.width + P.jointW * j) * w;
  let dr = rb * (P.dorsal + P.jointD * j);
  const pad = Math.sin(Math.PI * clamp(u * 0.92 + 0.04, 0, 1));
  const crease = (k > 0 ? gauss(lx - 0.0005, P.creaseS) : 0) + (k < 2 ? gauss(lx - L + 0.0005, P.creaseS) * 0.8 : 0);
  let vr = rb * (P.volar + P.pad * pad * pad - P.crease * crease);
  if (thumb) {
    hw *= THUMB_PROFILE.width;
    dr *= THUMB_PROFILE.depth;
    vr *= THUMB_PROFILE.depth;
  }
  let cx = 0;
  if (k === 2) {
    const Lc = L - r1 * (thumb ? THUMB_PROFILE.tipCap : P.tipCap);
    const t = clamp((lx - Lc * 0.5) / (L - Lc * 0.5), 0, 1);
    vr += r1 * P.tipPad * Math.sin(Math.PI * Math.min(1, t * 1.1));
    dr *= 1 - 0.1 * smoothstep(0.2, 0.8, t);
    hw *= 1 + (thumb ? 0.06 : 0.03) * Math.sin(Math.PI * t);
    cx = Math.max(lx - Lc, 0) / (L - Lc);
  }
  const back = Math.max(-lx, 0) / (rb * 0.9);
  if (k < 2) cx = Math.max(lx - L, 0) / (rb * 0.9);
  const ry = ly > 0 ? dr : vr;
  const e = Math.sqrt((ly / ry) ** 2 + (lz / hw) ** 2 + cx * cx + back * back);
  return (e - 1) * Math.min(dr, vr, hw);
}

/** the hand's surface posed at P (ay-hand's HandField shape, so buildHandGeometry and the skin read it unchanged) */
export function pcField(P: HandPose): HandField {
  const frames = pcFrames(P);
  const F = frames.map(toFr);
  const pt = (m: THREE.Matrix4, x: number, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray();
  const fore = F[0];
  const tFr = F[boneOf(4, 0)];
  const webs = [0, 1, 2].map((f) => ({ a: pt(frames[boneOf(f, 0)], WEB.along, -WEB.volar, 0), b: pt(frames[boneOf(f + 1, 0)], WEB.along, -WEB.volar, 0) }));
  const thumbHead = pt(frames[boneOf(4, 0)], A.digits[4].len[0] * THUMB_WEB.t);
  const indexMeta = [0, 1, 2].map((i) => A.metaBase[0][i] + (A.digits[0].base[i] - A.metaBase[0][i]) * THUMB_WEB.at - (i === 1 ? 0.0028 : 0));

  const palm = (x: number, y: number, z: number) => {
    let d = 1e9;
    for (let f = 0; f < 4; f++) d = smin(d, roundCone(x, y, z, A.metaBase[f], A.digits[f].base, 0.0082, 0.0091), 0.011);
    {
      const t = clamp((x - 0.004) / 0.085, 0, 1);
      const hz = PALM.hzWrist + (PALM.hzKnuckle - PALM.hzWrist) * smoothstep(0, 0.8, t);
      const cy = -0.0036 - 0.001 * t;
      const hy = 0.0112 - 0.0012 * t;
      const qx = Math.abs(x - 0.049) - 0.041 + 0.01, qy = Math.abs(y - cy) - hy + 0.01, qz = Math.abs(z - PALM.cz) - hz + 0.01;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      d = smin(d, Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - 0.01, 0.012);
    }
    if (y < 0.018) {
      // the hypothenar (the heel on the little finger's side) and the pads under the knuckles
      d = smin(d, ellipsoid0(x - 0.042, y + 0.0078, z - 0.0272, 0.036, 0.0118, 0.0122), 0.012);
      if (x > 0.055)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, ellipsoid0(x - h[0] - 0.0065, y - h[1] + 0.0078, z - h[2], 0.0155, 0.0074, 0.0098), 0.0075);
        }
      d = smax(d, -ellipsoid0(x - 0.05, y + 0.0212, z - 0.003, 0.026, 0.0085, 0.0175), 0.008);
    }
    if (y > -0.012) {
      if (x > 0.062)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base, r = A.digits[f].r[0];
          const fl = Math.sin(clamp(P.fingers[f].flex[0], 0, 1.5));
          d = smin(d, ellipsoid0(x - (h[0] + 0.0012 + 0.0022 * fl), y - (h[1] + 0.0019 + 0.0016 * fl), z - h[2], r * 0.96, r * 0.94, r * 0.76), 0.0032);
        }
      if (y > 0.0)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, roundCone(x, y, z, [0.006, 0.0098, -0.0062 + f * 0.0052], [h[0] - 0.006, h[1] + 0.0094, h[2]], 0.0014, 0.0013), 0.0042);
        }
    }
    // the carpus under the back of the wrist (level with the metacarpals), the ulna's head on the little finger's side
    if (x < 0.06) d = smin(d, ellipsoid0(x - CARPUS.c[0], y - CARPUS.c[1], z - CARPUS.c[2], CARPUS.r[0], CARPUS.r[1], CARPUS.r[2]), 0.02);
    d = smin(d, sph(x, y, z, [-0.007, 0.0045, 0.0262], 0.0052), 0.0065);
    if (x > 0.08) for (const w of webs) d = smin(d, roundCone(x, y, z, w.a, w.b, WEB.r, WEB.r), WEB.k);
    return d;
  };
  const foreArm = (x: number, y: number, z: number) => {
    local(fore, x, y, z);
    const lx = LL[0], ly = LL[1] - FOREARM.cy, lz = LL[2];
    const t = clamp(lx / 0.1, 0, 1);
    let rz = FOREARM.rz + FOREARM.grow[0] * t, ry = FOREARM.ry + FOREARM.grow[1] * t;
    if (lx < 0.012) {
      const k = 1 - FOREARM.neck * smoothstep(0.012, -0.03, lx);
      rz *= k;
      ry *= k;
    }
    const e = Math.sqrt((ly / ry) ** 2 + (lz / rz) ** 2);
    return smax(Math.max((e - 1) * Math.min(ry, rz), lx - 0.19), -lx - 0.03, 0.012);
  };
  // the thenar: an egg section along the thumb's metacarpal, full toward the palm, flat on its back
  const thenar = (x: number, y: number, z: number) => {
    local(tFr, x, y, z);
    const L = A.digits[4].len[0] * THENAR.len;
    const lx = LL[0], ly = LL[1] + THENAR.drop, lz = LL[2];
    const u = clamp(lx / L, 0, 1);
    const s = (v: number[]) => v[0] + (v[1] - v[0]) * u;
    const ry = ly > 0 ? s(THENAR.back) : s(THENAR.volar);
    const rz = s(THENAR.side);
    const rm = Math.min(ry, rz);
    const cx = Math.max(lx - L, 0) / rm, cb = Math.max(-lx, 0) / rm;
    const e = Math.sqrt((ly / ry) ** 2 + (lz / rz) ** 2 + cx * cx + cb * cb);
    return (e - 1) * rm;
  };
  const seg = (d: number, k: number, x: number, y: number, z: number) => {
    const D = A.digits[d];
    local(F[boneOf(d, k)], x, y, z);
    return segment(LL[0], LL[1], LL[2], D.len[k], D.r[k], D.r[k + 1], D.width, k, d === 4);
  };
  const segB = frames.map((m, b) => {
    if (b < 2) return { x: 0, y: 0, z: 0, R: 1e9 };
    const d = Math.floor((b - 2) / 3), k = (b - 2) % 3;
    const D = A.digits[d];
    const c = new THREE.Vector3(D.len[k] * 0.5, 0, 0).applyMatrix4(m);
    return { x: c.x, y: c.y, z: c.z, R: D.len[k] * 0.5 + D.r[k] * 1.6 + 0.004 };
  });
  const near = (b: number, x: number, y: number, z: number, lim: number) => {
    const B = segB[b];
    return Math.sqrt((x - B.x) ** 2 + (y - B.y) ** 2 + (z - B.z) ** 2) - B.R < lim;
  };
  const digit = (d: number, x: number, y: number, z: number, lim: number) => {
    let v = 1e9;
    if (d < 4) {
      if (near(boneOf(d, 0), x, y, z, lim)) v = seg(d, 0, x, y, z);
    } else if (near(boneOf(4, 0), x, y, z, lim)) {
      // the thumb's metacarpal: a capsule inside the thenar, its head a soft knuckle
      local(F[boneOf(4, 0)], x, y, z);
      const D = A.digits[4];
      v = roundConeX(LL[0], LL[1], LL[2] / D.width, D.len[0], D.r[0] * 0.9, D.r[1] * 0.95);
    }
    if (near(boneOf(d, 1), x, y, z, lim)) v = smin(v, seg(d, 1, x, y, z), 0.0028);
    if (near(boneOf(d, 2), x, y, z, lim)) v = smin(v, seg(d, 2, x, y, z), 0.0024);
    return v;
  };
  const bounds = [0, 1, 2, 3, 4].map((d) => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      pts.push(new THREE.Vector3().setFromMatrixPosition(frames[boneOf(d, k)]));
      pts.push(new THREE.Vector3(A.digits[d].len[k], 0, 0).applyMatrix4(frames[boneOf(d, k)]));
    }
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    return { c, R: Math.max(...pts.map((p) => p.distanceTo(c))) + A.digits[d].r[0] * 1.6 + 0.004 };
  });
  const PB = { cx: 0.043, cy: -0.003, cz: 0.002, hx: 0.076, hy: 0.03, hz: 0.056 };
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
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - TR < d + THENAR.k) d = smin(d, thenar(x, y, z), THENAR.k);
      const w = roundCone(x, y, z, thumbHead, indexMeta, THUMB_WEB.r0, THUMB_WEB.r1);
      if (w < d + THUMB_WEB.k) d = smin(d, w, THUMB_WEB.k);
    }
    // each digit blends with the palm alone, never with its neighbour
    const base = d;
    for (let g = 0; g < 5; g++) {
      const B = bounds[g];
      const dx = x - B.c.x, dy = y - B.c.y, dz = z - B.c.z;
      const k = g === 4 ? 0.0115 : 0.0072;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - B.R > Math.min(d, base) + k) continue;
      d = Math.min(d, smin(base, digit(g, x, y, z, base + k + 0.004), k));
    }
    return d;
  };
  const boneDist = (b: number, x: number, y: number, z: number) => {
    if (b === 1) return smin(palm(x, y, z), thenar(x, y, z) + 0.004, 0.01);
    if (b === 0) return foreArm(x, y, z);
    const d = Math.floor((b - 2) / 3), k = (b - 2) % 3;
    if (d === 4 && k === 0) return thenar(x, y, z);
    return seg(d, k, x, y, z);
  };
  const boneBound = (b: number, x: number, y: number, z: number) => {
    if (b < 2) return -1e9;
    const B = segB[b];
    return Math.sqrt((x - B.x) ** 2 + (y - B.y) ** 2 + (z - B.z) ** 2) - B.R;
  };
  return { sdf, frames, boneDist, boneBound };
}

// ---------------------------------------------------------------- skin weights (hand-real's, on PC_ANATOMY)
function chainDist(F: Fr[], d: number, from: number, x: number, y: number, z: number) {
  const D = A.digits[d];
  let m = 1e9;
  for (let k = from; k < 3; k++) {
    local(F[boneOf(d, k)], x, y, z);
    const ax = clamp(LL[0], 0, D.len[k]);
    m = Math.min(m, Math.hypot(LL[0] - ax, LL[1], LL[2]));
  }
  return m;
}

function bakeWeights(g: THREE.BufferGeometry, field: HandField) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const F = field.frames.map(toFr);
  const n = pos.count;
  const idx = new Uint16Array(n * 4);
  const wgt = new Float32Array(n * 4);
  const w = new Float64Array(NBONES);
  const order: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    w.fill(0);
    let f0 = 0, f1 = 1, d0 = 1e9, d1 = 1e9;
    for (let f = 0; f < 4; f++) {
      local(F[boneOf(f, 0)], x, y, z);
      const dd = Math.abs(LL[2]);
      if (dd < d0) {
        d1 = d0;
        f1 = f0;
        d0 = dd;
        f0 = f;
      } else if (dd < d1) {
        d1 = dd;
        f1 = f;
      }
    }
    local(F[boneOf(f0, 0)], x, y, z);
    const along = LL[0];
    const dT = chainDist(F, 4, 1, x, y, z);
    let dF = 1e9;
    for (let f = 0; f < 4; f++) dF = Math.min(dF, chainDist(F, f, 0, x, y, z));
    const tFar = smoothstep(-0.0015, 0.0015, dF - dT) * smoothstep(0.022, 0.0135, dT);
    local(F[boneOf(f0, 0)], x, y, z);
    const fin = smoothstep(-BLEND.mcp, BLEND.mcp, along) * (1 - tFar);
    const split = smoothstep(0.32, 0.5, d0 / Math.max(d0 + d1, 1e-6)) * 0.5 * smoothstep(0.03, 0.014, along);
    let used = 0;
    for (const [f, s] of [
      [f0, fin * (1 - split)],
      [f1, fin * split],
    ] as [number, number][]) {
      if (s <= 1e-4) continue;
      used += s;
      local(F[boneOf(f, 1)], x, y, z);
      const a1 = smoothstep(-BLEND.pip, BLEND.pip, LL[0]);
      local(F[boneOf(f, 2)], x, y, z);
      const a2 = smoothstep(-BLEND.dip, BLEND.dip, LL[0]);
      w[boneOf(f, 0)] += s * (1 - a1);
      w[boneOf(f, 1)] += s * a1 * (1 - a2);
      w[boneOf(f, 2)] += s * a1 * a2;
    }
    used = Math.min(1, used);
    const Dt = A.digits[4];
    local(F[boneOf(4, 0)], x, y, z);
    const ax0 = clamp(LL[0], 0, Dt.len[0]);
    const radial0 = Math.hypot(LL[0] - ax0, LL[1], LL[2]);
    local(F[boneOf(4, 1)], x, y, z);
    const a1t = smoothstep(-BLEND.thumbMcp, BLEND.thumbMcp, LL[0]);
    local(F[boneOf(4, 2)], x, y, z);
    const a2t = smoothstep(-BLEND.thumbIp, BLEND.thumbIp, LL[0]);
    w[boneOf(4, 0)] += tFar * (1 - a1t);
    w[boneOf(4, 1)] += tFar * a1t * (1 - a2t);
    w[boneOf(4, 2)] += tFar * a1t * a2t;
    used += tFar;
    // the thenar rides the thumb's metacarpal, fading into the palm toward the palm's middle
    const tw = Math.min(smoothstep(0.034, 0.012, radial0) * smoothstep(-0.006, 0.024, ax0), Math.max(0, 1 - used));
    if (tw > 1e-4) {
      w[boneOf(4, 0)] += tw;
      used += tw;
    }
    const rest = Math.max(0, 1 - used);
    const af = smoothstep(BLEND.wrist[1], BLEND.wrist[0], x);
    w[0] += rest * af;
    w[1] += rest * (1 - af);
    order.length = 0;
    for (let b = 0; b < NBONES; b++) if (w[b] > 1e-5) order.push(b);
    order.sort((a, b) => w[b] - w[a]);
    let sum = 0;
    for (let j = 0; j < 4 && j < order.length; j++) sum += w[order[j]];
    for (let j = 0; j < 4; j++) {
      idx[i * 4 + j] = j < order.length ? order[j] : 0;
      wgt[i * 4 + j] = j < order.length ? w[order[j]] / sum : 0;
    }
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wgt, 4));
}

// ---------------------------------------------------------------- poses
const finger = (yaw: number, m: number, p: number, d: number) => ({ yaw, flex: [m, p, d] as [number, number, number], roll: 0 });
/** the bind pose: open, the fingers a little apart, the thumb clear of the index */
export function PC_BIND(): HandPose {
  const P = restPose();
  P.fingers = [finger(0.12, 0.14, 0.24, 0.14), finger(0.02, 0.16, 0.26, 0.16), finger(-0.08, 0.18, 0.28, 0.18), finger(-0.2, 0.2, 0.3, 0.2)];
  P.thumb = { flex0: 0.14, swing: 0.0, roll: -0.25, flex: [0.14, 0.12] };
  return P;
}
/** a hand at rest in the air: a soft cascade, the little finger most curled, the thumb beside the index */
export function pcRest(): HandPose {
  const P = restPose();
  P.fingers = [finger(0.07, 0.2, 0.34, 0.2), finger(0.0, 0.25, 0.4, 0.24), finger(-0.06, 0.29, 0.46, 0.28), finger(-0.14, 0.34, 0.52, 0.32)];
  P.thumb = { flex0: 0.3, swing: -0.5, roll: -0.35, flex: [0.24, 0.2] };
  return P;
}

// ---------------------------------------------------------------- lights for the hand alone (hand-real's)
function applyHandLights(mat: THREE.Material, u: { uHLDir: { value: THREE.Vector3[] }; uHLCol: { value: THREE.Color[] }; uHLScene: { value: number }; uHLEnv: { value: number } }) {
  const inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    inner.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHLDir[3];\nuniform vec3 uHLCol[3];\nuniform float uHLScene, uHLEnv;')
      .replace(
        '#include <lights_fragment_begin>',
        /* glsl */ `#include <lights_fragment_begin>
        reflectedLight.directDiffuse *= uHLScene;
        reflectedLight.directSpecular *= uHLScene;
        for (int hl = 0; hl < 3; hl++) {
          IncidentLight dl;
          dl.direction = normalize((viewMatrix * vec4(uHLDir[hl], 0.0)).xyz);
          dl.color = uHLCol[hl];
          dl.visible = true;
          #if defined( RE_Direct )
          RE_Direct(dl, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          #endif
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= uHLEnv;
        reflectedLight.indirectSpecular *= uHLEnv;`,
      );
  };
}

// ---------------------------------------------------------------- the hand
let geoCache: THREE.BufferGeometry | null = null;
/** the bind mesh (about a second, once per page) */
export function pcGeometry(cell = 0.00075) {
  if (geoCache) return geoCache;
  const P = PC_BIND();
  const field = pcField(P);
  const g = buildHandGeometry(P, field, { cell });
  bakeWeights(g, field);
  const ids = g.getAttribute('aIds') as THREE.BufferAttribute;
  for (let i = 0; i < ids.count; i++) if (ids.getX(i) < 0.5) ids.setX(i, 1);
  g.computeBoundingSphere();
  geoCache = g;
  return g;
}

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];

export interface PcLook {
  skin: number;
  veins: number;
  env: number;
}

/** the operator's hand: a skinned mesh posed per sub-frame from a HandPose (pure) */
export class PcRealHand {
  readonly group = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  frames: THREE.Matrix4[];
  private readonly bind: THREE.Matrix4[];
  private readonly deltas = Array.from({ length: NBONES }, () => new THREE.Matrix4());
  readonly lights = { uHLDir: { value: Array.from({ length: 3 }, () => new THREE.Vector3(0, 1, 0)) }, uHLCol: { value: Array.from({ length: 3 }, () => new THREE.Color(0, 0, 0)) }, uHLScene: { value: 1 }, uHLEnv: { value: 1 } };
  readonly dq = { uDQr: { value: Array.from({ length: NBONES }, () => new THREE.Vector4(0, 0, 0, 1)) }, uDQd: { value: Array.from({ length: NBONES }, () => new THREE.Vector4()) } };

  constructor(look: PcLook, env?: THREE.Texture | null) {
    this.mat = skinMaterial({ color: look.skin, detail: true });
    if (env) this.mat.envMap = env;
    this.mat.envMapIntensity = look.env;
    const u = this.mat.userData.uniforms;
    u.uVeins.value = look.veins;
    // the skin's per-bone lengths and radii (nails, creases) from this skeleton
    for (let d = 0; d < 5; d++)
      for (let k = 0; k < 3; k++) {
        const D = A.digits[d], b = boneOf(d, k);
        u.uSegL.value[b] = D.len[k];
        u.uSegR0.value[b] = D.r[k];
        u.uSegR1.value[b] = D.r[k + 1];
        u.uSegW.value[b] = D.width;
      }
    applyDQS(this.mat, this.dq);
    applyHandLights(this.mat, this.lights);
    const key = this.mat.customProgramCacheKey?.bind(this.mat);
    this.mat.customProgramCacheKey = () => `${key?.() ?? ''}-pch1`;
    this.bind = pcFrames(PC_BIND());
    this.frames = this.bind;
    this.bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      this.group.add(b);
      return b;
    });
    this.bones.forEach((b, i) => b.matrix.copy(this.bind[i]));
    this.mesh = new THREE.SkinnedMesh(pcGeometry(), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
    this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones), this.mesh.matrixWorld);
    u.uWeb0.value.set(0, 0, 0).applyMatrix4(this.bind[boneOf(4, 1)]);
    u.uWeb1.value.set(0.03, -0.002, -0.025);
  }

  sceneLight(k: number, env = 1) {
    this.lights.uHLScene.value = k;
    this.lights.uHLEnv.value = env;
  }

  light(i: number, dir: THREE.Vector3Like, r: number, g: number, b: number) {
    this.lights.uHLDir.value[i].set(dir.x, dir.y, dir.z).normalize();
    this.lights.uHLCol.value[i].setRGB(r, g, b, THREE.LinearSRGBColorSpace);
  }

  setPose(P: HandPose) {
    const F = pcFrames(P);
    this.frames = F;
    skinDeltas(this.bind, F, this.deltas);
    const q = new THREE.Quaternion(), t = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < NBONES; i++) {
      this.bones[i].matrix.copy(F[i]);
      this.bones[i].matrixWorldNeedsUpdate = true;
      this.deltas[i].decompose(t, q, s);
      this.dq.uDQr.value[i].set(q.x, q.y, q.z, q.w);
      this.dq.uDQd.value[i].set(0.5 * (t.x * q.w + t.y * q.z - t.z * q.y), 0.5 * (-t.x * q.z + t.y * q.w + t.z * q.x), 0.5 * (t.x * q.y - t.y * q.x + t.z * q.w), -0.5 * (t.x * q.x + t.y * q.y + t.z * q.z));
    }
    this.group.updateMatrixWorld(true);
  }

  /** collision spheres (world), a hair inside the skin, for kit/contact's probe; `M` = the hand's world matrix */
  spheresFor(frames: THREE.Matrix4[], M: THREE.Matrix4): Sphere[] {
    const out: Sphere[] = [];
    for (let d = 0; d < 5; d++) {
      const D = A.digits[d];
      for (let k = 0; k < 3; k++) {
        const f = frames[boneOf(d, k)];
        for (let j = 0; j < 3; j++) {
          const u = (j + 0.5) / 3;
          const r = (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85;
          const x = k === 2 ? Math.min(D.len[k] * u, D.len[k] - r) : D.len[k] * u;
          out.push({ c: new THREE.Vector3(x, 0, 0).applyMatrix4(f).applyMatrix4(M), r, part: `${DIGITS[d]}.${k}` });
        }
      }
    }
    for (const [x, z] of [
      [0.03, -0.022],
      [0.03, 0.017],
      [0.06, -0.022],
      [0.06, 0.017],
    ])
      out.push({ c: new THREE.Vector3(x, -0.002, z).applyMatrix4(frames[1]).applyMatrix4(M), r: 0.016, part: 'palm' });
    return out;
  }
}

/** a point on the palm's surface (its palm side) at (x along the palm, z across it), hand frame (the palm never deforms) */
export function pcPalmSurface(x: number, z: number) {
  const f = pcField(PC_BIND()).sdf;
  const p = new THREE.Vector3(x, 0, z);
  for (let k = 0; k < 120 && f(p.x, p.y, p.z) < 0; k++) p.y -= 0.0004;
  return p;
}

export { boneOf, clonePose };
export type { HandPose };

// ---------------------------------------------------------------- the operator's cuff and sleeve
const minJerk = (u: number) => u * u * u * (10 + u * (-15 + 6 * u));
/** the shirt cuff and the work jacket's sleeve on the forearm bone (x toward the elbow, y the back of the arm, z across;
 *  for this hand's forearm, see FOREARM). Cotton cuff: a double layer 2.5 mm thick closed round the wrist, 1.12 × its
 *  section, resting on the back of the wrist (its slack hangs underneath); its inside in shadow. The jacket: a soft
 *  tapered sleeve whose hem sits CUFF.show behind the cuff's edge, bunched in three soft folds over the wrist. */
export const CUFF = {
  /** the cuff's edge (m up the forearm from the wrist), its length, its section over the forearm's, its thickness */
  at: 0.035,
  len: 0.06,
  ease: 1.12,
  thick: 0.0025,
  color: 0xd9d5cb,
  inside: 0x8b8880,
  /** the button: its place round the cuff (rad from the back; − toward the little finger), diameter, how proud */
  button: { a: -1.25, d: 0.0105, h: 0.0022, along: 0.55 },
  /** the jacket: its hem `show` m behind the cuff's edge, its ease over the forearm at the hem and at the elbow (×),
   *  how much of its slack hangs below the arm, the elbow's distance, the folds' depth (share of the radius), count round
   *  the arm, pitch along it, how far up the arm the bunching reaches (m) */
  jacket: { show: 0.014, ease0: 1.36, ease1: 1.46, sag: 0.3, elbow: 0.27, len: 1.0, color: 0x2a2e33, sheen: 0x4d545c, foldK: 0.07, foldN: 5, pitch: 0.045, bunch: 0.09 },
};
/** the forearm's section at lx (half-depth, half-width) and its axis' offset (FOREARM, above) */
function foreSection(lx: number) {
  const t = clamp(lx / 0.1, 0, 1);
  return { ry: FOREARM.ry + FOREARM.grow[1] * t, rz: FOREARM.rz + FOREARM.grow[0] * t, cy: FOREARM.cy };
}

/** a tube along the forearm bone: radius function (s along 0..1, angle a) → offset from the forearm's axis */
function tube(x0: number, len: number, NL: number, NA: number, rad: (s: number, a: number) => [number, number], mat: THREE.Material) {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let j = 0; j <= NL; j++) {
    const s = j / NL;
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const [y, z] = rad(s, a);
      pos.push(x0 + s * len, y, z);
      uv.push(i / NA, s);
    }
  }
  for (let j = 0; j < NL; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Sweep 10 round 11 (`&pcsleeve=0` = before): the jacket's sleeve read as a smooth navy tube. A soft warm rim along its
 *  upper edge, as from a lamp behind and above the arm, and the shirt cuff catching it: light only, added in the cloth's
 *  shader where the surface turns away from the camera (`pow`: higher = a thinner rim) and faces up (`up0`..`up1`: the
 *  surface normal's share of the world's up at which it starts and is whole). `color` its colour (linear RGB); the cuff's
 *  share `cuff`. Its strength is the section's, per shot (`rim.value`, set every frame; 0 = before). */
export const SLEEVE_RIM = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('pcsleeve') === '0'),
  color: [1.0, 0.6, 0.32] as V3,
  pow: 4.5,
  up0: -0.1,
  up1: 0.65,
  cuff: 0.55,
};
/** adds SLEEVE_RIM to a cloth material (its strength `w.value` × `gain`) */
function sleeveRim(m: THREE.MeshPhysicalMaterial, w: { value: number }, gain: number) {
  const R = SLEEVE_RIM;
  const f = (v: number) => v.toFixed(4);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim11 = w;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim11;').replace(
      '#include <opaque_fragment>',
      `{
        vec3 vN11 = normalize(normal);
        float fr11 = pow(1.0 - clamp(dot(vN11, normalize(vViewPosition)), 0.0, 1.0), ${f(R.pow)});
        float up11 = smoothstep(${f(R.up0)}, ${f(R.up1)}, dot(vN11, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
        outgoingLight += vec3(${R.color.map(f).join(', ')}) * (fr11 * up11 * uRim11 * ${f(gain)});
      }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `pc-sleeve-rim11-${f(gain)}`;
}

export function operatorCuff(forearm: THREE.Object3D, env: THREE.Texture | null | undefined) {
  const C = CUFF;
  let far: THREE.Mesh | null = null;
  /** SLEEVE_RIM's strength for this sleeve (the section sets it per frame) */
  const rim = { value: 0 };
  const cloth = (color: number, rough: number, sheen: number, sheenColor: number, side: THREE.Side, rimGain = 0) => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.6, sheenColor: new THREE.Color(sheenColor), envMapIntensity: 0.04, side });
    if (env) m.envMap = env;
    if (SLEEVE_RIM.on && rimGain > 0) sleeveRim(m, rim, rimGain);
    return m;
  };
  const g = new THREE.Group();
  // the cuff: its section is the forearm's at its middle × ease, sitting on the back of the wrist (the slack below)
  const mid = foreSection(C.at + C.len * 0.5);
  const ry = mid.ry * C.ease, rz = mid.rz * C.ease;
  // resting on the back of the wrist: all its slack hangs underneath
  const sag = mid.ry * (C.ease - 1);
  // a soft cotton crease or two round it (the cuff is starched but not a pipe)
  const crease = (s: number, a: number) => 1 + 0.012 * Math.sin(a * 3 + 1.2) * Math.sin(Math.PI * s) + 0.008 * Math.sin(a * 5 + 0.4);
  const outer = (s: number, a: number): [number, number] => {
    const k = crease(s, a);
    return [mid.cy - sag + (ry + C.thick) * k * Math.cos(a), (rz + C.thick) * k * Math.sin(a)];
  };
  const inner = (s: number, a: number): [number, number] => {
    const k = crease(s, a);
    return [mid.cy - sag + ry * k * Math.cos(a), rz * k * Math.sin(a)];
  };
  g.add(tube(C.at, C.len, 12, 96, outer, cloth(C.color, 0.86, 0.25, 0xffffff, THREE.FrontSide, SLEEVE_RIM.cuff)));
  g.add(tube(C.at, C.len, 12, 96, inner, cloth(C.inside, 0.95, 0.0, 0x000000, THREE.BackSide)));
  // the edge: a rolled, stitched hem joining the two layers
  {
    const NA = 96, NB = 8;
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= NB; j++) {
      const b = (j / NB) * Math.PI;
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA) * Math.PI * 2;
        const k = crease(0, a);
        const r = C.thick * 0.5;
        const ryy = (ry + C.thick * 0.5 + r * Math.cos(b)) * k, rzz = (rz + C.thick * 0.5 + r * Math.cos(b)) * k;
        pos.push(C.at - r * Math.sin(b) * 0.9, mid.cy - sag + ryy * Math.cos(a), rzz * Math.sin(a));
      }
    }
    for (let j = 0; j < NB; j++)
      for (let i = 0; i < NA; i++) {
        const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const hem = new THREE.Mesh(geo, cloth(C.color, 0.82, 0.25, 0xffffff, THREE.DoubleSide, SLEEVE_RIM.cuff));
    hem.castShadow = hem.receiveShadow = true;
    g.add(hem);
  }
  // the button: a 1 cm four-hole shirt button on the cuff's outer side
  {
    const B = C.button;
    const a = B.a;
    const x = C.at + C.len * B.along;
    const y = mid.cy - sag + (ry + C.thick) * Math.cos(a), z = (rz + C.thick) * Math.sin(a);
    const nrm = new THREE.Vector3(0, Math.cos(a) / ry, Math.sin(a) / rz).normalize();
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(B.d / 2, B.d / 2 * 0.96, B.h, 32), new THREE.MeshPhysicalMaterial({ color: 0xeee9df, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.3, envMap: env ?? null, envMapIntensity: 0.25 }));
    btn.position.set(x, y, z).addScaledVector(nrm, B.h * 0.5);
    btn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    btn.castShadow = true;
    g.add(btn);
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x55524c });
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const h = new THREE.Mesh(new THREE.CircleGeometry(B.d * 0.07, 10), holeMat);
      h.position.set(u * B.d * 0.13, B.h * 0.5 + 0.0001, v * B.d * 0.13);
      h.rotation.x = -Math.PI / 2;
      btn.add(h);
    }
  }
  // the jacket's sleeve: from its hem behind the cuff's edge, easing out toward the elbow, bunched in soft folds at the wrist
  {
    const J = C.jacket;
    const x0 = C.at + J.show;
    const len = J.len - x0;
    const fold = (L: number, a: number) => {
      // bunching over the wrist: rings that fade up the arm, broken round the arm so they read as cloth, not pipe
      const near = Math.exp(-L / J.bunch);
      const under = 0.55 + 0.45 * Math.cos(a + Math.PI);
      const ring = Math.sin((L / J.pitch) * Math.PI * 2 + 0.9 * Math.sin(a * 2 + 0.7) + 0.4 * Math.sin(a * 3 + 2.1));
      const flute = Math.sin(a * J.foldN + 1.3 + 0.5 * Math.sin(L * 40)) * Math.exp(-L / 0.05);
      return 1 + J.foldK * near * (0.6 * ring * under + 0.4 * flute);
    };
    const rad = (s: number, a: number): [number, number] => {
      const L = s * len;
      const x = x0 + L;
      const f = foreSection(Math.min(x, 0.1));
      const e = J.ease0 + (J.ease1 - J.ease0) * minJerk(clamp(L / J.elbow, 0, 1));
      const grow = clamp((x - 0.1) / (J.elbow - 0.1), 0, 1) * 0.008;
      const k = fold(L, a);
      const ry = (f.ry + grow) * e * k, rz = (f.rz + grow) * e * k;
      // the sleeve hangs: its slack below the arm
      const sagJ = (f.ry + grow) * (e - 1) * J.sag;
      return [f.cy - sagJ + ry * Math.cos(a), rz * Math.sin(a)];
    };
    const jm = cloth(J.color, 0.88, 0.22, J.sheen, THREE.FrontSide, 1);
    // the forearm's part, to just past the elbow; the rest runs on straight (`far`) unless an upper arm takes over (ArmRig)
    const split = (ARM.forearm + 0.03 - x0) / len;
    g.add(tube(x0, len * split, 100, 96, rad, jm));
    far = tube(x0 + len * split, len * (1 - split), 40, 96, (q, a) => rad(split + q * (1 - split), a), jm);
    g.add(far);
    g.add(tube(x0, 0.03, 8, 96, (s, a) => { const [y, z] = rad(s * (0.03 / len), a); const k = 0.985; return [y * k, z * k]; }, cloth(0x121417, 0.95, 0, 0x000000, THREE.BackSide)));
    // the hem's turned edge
    {
      const NA = 96, NB = 8, r = 0.0018;
      const pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= NB; j++) {
        const b = (j / NB) * Math.PI;
        for (let i = 0; i <= NA; i++) {
          const a = (i / NA) * Math.PI * 2;
          const [y, z] = rad(0, a);
          const n = Math.hypot(y - foreSection(x0).cy, z) || 1;
          const off = -r * 0.5 + r * Math.cos(b) * 0.5;
          pos.push(x0 - r * Math.sin(b) * 0.7, y + ((y - foreSection(x0).cy) / n) * off, z + (z / n) * off);
        }
      }
      for (let j = 0; j < NB; j++)
        for (let i = 0; i < NA; i++) {
          const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const hem = new THREE.Mesh(geo, cloth(J.color, 0.86, 0.22, J.sheen, THREE.DoubleSide, 1));
      hem.castShadow = hem.receiveShadow = true;
      g.add(hem);
    }
  }
  forearm.add(g);
  return { group: g, far: far!, rim };
}

// ---------------------------------------------------------------- the elbow and the upper arm
/** the operator's arm past the forearm (sweep 9, the critic: "a straight black beam ... with no elbow or cloth"): the
 *  forearm's length (wrist to elbow, m), where the elbow sits in the forearm's section (its point, toward the back of the
 *  arm), the sleeve's section at the elbow and at the shoulder (half-widths, m), the elbow's rounded cap, the folds at
 *  the bend's inside */
export const ARM = { forearm: 0.27, elbowY: -0.004, upper: { r0: [0.046, 0.056] as [number, number], r1: [0.05, 0.06] as [number, number] }, cap: [0.047, 0.05, 0.058] as V3, folds: { k: 0.05, n: 4 } };

/** the jacket's upper arm, from the elbow to the shoulder (world), with a rounded elbow. Put `group` in the scene (identity),
 *  call update() after the hand is posed; `shoulder` (world, from the elbow) null = the forearm's sleeve runs on straight */
export class ArmRig {
  readonly group = new THREE.Group();
  private readonly upper: THREE.Mesh;
  private readonly cap: THREE.Mesh;
  shoulder: THREE.Vector3 | null = null;
  /** SLEEVE_RIM's strength on this arm's sleeve, cuff and upper arm (set it every frame the arm is drawn; 0 = before) */
  setRim(k: number) {
    if (this.sleeve.rim) this.sleeve.rim.value = k;
  }
  constructor(private readonly sleeve: { group: THREE.Group; far: THREE.Mesh; rim?: { value: number } }, env: THREE.Texture | null | undefined) {
    const J = CUFF.jacket;
    const m = new THREE.MeshPhysicalMaterial({ color: J.color, roughness: 0.88, metalness: 0, sheen: 0.22, sheenRoughness: 0.6, sheenColor: new THREE.Color(J.sheen), envMapIntensity: 0.04 });
    if (env) m.envMap = env;
    if (SLEEVE_RIM.on && sleeve.rim) sleeveRim(m, sleeve.rim, 1);
    const U = ARM.upper;
    // a unit tube along +y (scaled to the upper arm's length), soft folds bunched at the elbow's inside (−x: toward the forearm)
    this.upper = tube(0, 1, 60, 72, (q, a) => {
      const rx = U.r0[1] + (U.r1[1] - U.r0[1]) * q, rz = U.r0[0] + (U.r1[0] - U.r0[0]) * q;
      const inside = Math.max(0, -Math.cos(a));
      const k = 1 + ARM.folds.k * Math.exp(-q / 0.25) * inside * Math.sin(q * 38 + Math.sin(a * 3) * 0.8);
      return [rx * k * Math.cos(a), rz * k * Math.sin(a)];
    }, m);
    // tube() lays its axis along x: turn it to +y
    this.upper.geometry.rotateZ(Math.PI / 2);
    this.upper.geometry.computeVertexNormals();
    this.cap = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m);
    this.cap.castShadow = this.cap.receiveShadow = this.upper.castShadow = this.upper.receiveShadow = true;
    this.group.add(this.upper, this.cap);
    this.group.visible = false;
  }
  /** after posing: `forearm` = the forearm bone's world matrix (x toward the elbow) */
  update(forearm: THREE.Matrix4, visible = true) {
    const on = visible && !!this.shoulder;
    this.group.visible = on;
    this.sleeve.far.visible = !on;
    if (!on) return;
    const elbow = new THREE.Vector3(ARM.forearm, ARM.elbowY, 0).applyMatrix4(forearm);
    const fx = new THREE.Vector3().setFromMatrixColumn(forearm, 0).normalize();
    const dir = this.shoulder!.clone();
    const L = dir.length();
    dir.normalize();
    this.upper.position.copy(elbow);
    // the tube's +y up the arm, its x (the bend's outside) away from the forearm
    const yA = dir, xA = fx.clone().negate().addScaledVector(dir, fx.dot(dir)).normalize().negate();
    if (xA.lengthSq() < 1e-6) xA.set(1, 0, 0);
    const zA = new THREE.Vector3().crossVectors(xA, yA);
    this.upper.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
    this.upper.scale.set(1, L, 1);
    // the elbow's cap, along the forearm's frame, half-way into the bend
    this.cap.position.copy(elbow);
    this.cap.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(forearm));
    this.cap.scale.set(...ARM.cap);
  }
}
