import * as THREE from 'three';
import { ANATOMY, NBONES, boneFrames, boneOf, buildHandGeometry, clonePose, restPose, skinDeltas, skinMaterial, type HandField, type HandPose, type V3 } from './ay-hand.ts';
import { clamp, ellipsoid0, roundConeX, smax, smin, smoothstep, type SDF } from './ay-sdfmesh.ts';
import type { Sphere } from '../kit/contact.ts';

/**
 * THE REAL HAND (sweep 8, the user: "make the hand look extremely normal"): one
 * anatomical human hand for every film, skinned as one surface.
 *
 *   surface  each digit is ONE swept surface along its bones (an egg-shaped
 *            section, wider than deep; the joints a little proud, soft pads
 *            between the palm-side creases), not a chain of capsules, so no
 *            sausage links. Webs between the fingers, the first web to the
 *            thumb, a cupped palm, thenar and hypothenar pads, knuckle domes,
 *            tendons, the wrist's bumps, an oval forearm.
 *   rig      ay-hand's skeleton (17 bones, same frames and same HandPose), the
 *            mesh bound in a relaxed pose so nothing is far from its rest shape.
 *   skinning dual quaternions in the vertex shader (uDQr/uDQd): a bent finger
 *            keeps its volume (linear skinning thins every bent joint, which is
 *            what read as rubber hose). Weights blend across each joint in the
 *            bone's own axis, so a bend is a smooth roll, not a kink.
 *   skin     ay-hand's skinMaterial with `detail` on: subsurface wrap, nails,
 *            knuckle wrinkles, creases, veins, flushed tips.
 *
 * The hand's frame is ay-hand's: a right hand, wrist at the origin, fingers +X,
 * back of the hand +Y, thumb toward -Z, in metres. Put `hand.group` in the
 * scene, set its transform (a uniform scale is fine) and call setPose(P) every
 * sub-frame. A pad's point: hand.pad(d) (hand frame, for contact; pure).
 *
 * Motion lives in kit/hand-motion.ts (pure functions of t).
 */

// ---------------------------------------------------------------- the digits' profiles
/** a digit's section along its bones, as shares of ay-hand's taper radius (r[k] → r[k+1]) */
const PROFILE = {
  /** half-width at the shaft, and how much a joint stands proud of it (a gaussian `jointS` m wide) */
  width: 0.99,
  jointW: 0.07,
  jointS: 0.0062,
  /** the back of the finger (dorsal radius): flatter than the width */
  dorsal: 0.86,
  jointD: 0.05,
  /** the palm side: the base radius, the pad between creases, the crease's cut (gaussian `creaseS` m wide) */
  volar: 0.84,
  pad: 0.09,
  crease: 0.028,
  creaseS: 0.0019,
  /** the fingertip: the round cap's length (share of the tip radius), the pad's fullness toward the tip */
  tipCap: 1.12,
  tipPad: 0.2,
};
/** the thumb's section: wider and flatter than a finger's */
const THUMB_PROFILE = { width: 0.9, depth: 0.84, tipCap: 1.75 };

/**
 * A film's own thumb, on top of THUMB_PROFILE (each share 1 = as every other film has it; No. 11 only: a thumb seen huge
 * in close-up over a phone's keys, which it must cover no more than a real one does). Leave it out and nothing changes.
 */
export interface ThumbShape {
  /** the section's half-width and depth along the two far bones */
  width?: number;
  depth?: number;
  /** the end radius of the end bone: how much the tip narrows */
  taper?: number;
  /** the tip's round cap (share of the tip radius; replaces THUMB_PROFILE.tipCap) */
  tipCap?: number;
  /** the metacarpal's capsule, whose head is the MCP's knuckle */
  meta?: number;
  /** the thenar's capsule and the first web's radii */
  thenar?: number;
  /** the four fingers' section (width and depth): this hand's fingers against this thumb */
  finger?: number;
  /** the end bone broadens toward the nail (a real thumb's tip is spatulate, widest across the nail's middle): share of the half-width */
  spatula?: number;
  /** the end bone's back flattens under the nail (share of the dorsal radius), so the nail lies on a broad, gently curved bed */
  nailFlat?: number;
  /** the skin's blend across the thumb's two far joints (half-widths along the bone, m; BLEND.thumbMcp / thumbIp): narrower
   *  reads as a joint that bends there, not a hose that curves along its whole length */
  mcpBlend?: number;
  ipBlend?: number;
  /** how far up the metacarpal the thenar's mound runs (share of its length; 0.8 as authored) and its radius there (share of
   *  as authored): run on to the knuckle and narrow, it flows into the thumb's palm side instead of ending in a notch */
  thenarEnd?: number;
  thenarTip?: number;
}

/** the web between neighbouring fingers: how far up the proximal bone (m past the knuckle), how far toward the palm, its radius */
const WEB = { along: 0.021, volar: 0.0052, r: 0.0041, k: 0.0048 };
/** the first web (index to thumb): a soft sheet from the thumb's first joint to the index metacarpal */
const THUMB_WEB = { t: 0.92, r0: 0.0074, r1: 0.0062, k: 0.0165, at: 0.66 };

/** the joint blends across each joint (half-widths along the bone, m): knuckle (MCP), middle (PIP), end (DIP) */
const BLEND = { mcp: 0.0125, pip: 0.0078, dip: 0.0058, thumbCmc: 0.016, thumbMcp: 0.0085, thumbIp: 0.0065, wrist: [-0.02, 0.012] as [number, number] };

// ---------------------------------------------------------------- the real skin (sweep 10; opt-in)
/**
 * `RealHand.make({ skin: true })` or `{ skin: { ...overrides } }` (sweep 10, the user: "even more hyper realistic"; the hands
 * read as smooth toy hands). Off by default, so every film made before it renders exactly as it did. On, a second shader
 * layer replaces ay-hand's skin layer (ay-hand's stays in the source, unused):
 *
 *   light    the terminator softens with the part's curvature (tight round a finger, slow across the palm) and red
 *            scatters furthest, so the relief stays crisp in the highlight and soft in the flesh; light from behind
 *            comes through thin flesh (finger edges, the web, the nail's free edge); folds don't shine
 *   relief   the skin's own criss-cross of fine lines on the back, the ridges of the pads, folds over the knuckles that
 *            stretch flat as a finger bends, the palm's three lines and the creases under the joints, tendons fanning
 *            across the back. All of it in the bind pose's coordinates (it rides the skin, nothing swims) and each scale
 *            fades out before it is finer than the pixels (nothing shimmers in a wide shot)
 *   colour   a paler, pinker, mottled palm; flushed knuckles, fingertips and heel; knuckles that pale as they bend
 *   nails    a plate with its own gloss (a clear coat on the unbumped surface), a pink bed, a lunula, a pale free edge,
 *            the folds round it
 *
 * Every number is a uniform (`hand.skin`), so a film can tune or animate it without a recompile. The relief scales with
 * the hand's world scale by itself. Film patches of ay-hand's skin layer (nails, wrinkles, bump) do nothing once this is
 * on: pass the options instead. `gFree` (the nail's free edge) and `gCav` (folds) are declared here for film patches.
 */
export interface SkinLook {
  /** the palm side's colour (sRGB). Default: the skin's own, lifted toward a pale palm the darker the skin is */
  palm?: number;
  /** the nail bed's colour (sRGB). Default: the skin's own, pinker */
  nailBed?: number;
  /** all the relief at once (1 = as authored) */
  relief?: number;
  /** the fine lines of the skin and the ridges of the pads */
  micro?: number;
  /** the folds over the knuckles */
  wrinkles?: number;
  /** the palm's lines and the creases under the joints */
  creases?: number;
  /** the tendons across the back of the hand */
  tendons?: number;
  /** redness and mottling: knuckles, fingertips, the heel of the palm */
  flush?: number;
  /** the skin's base roughness */
  rough?: number;
  /** the nails' gloss (0 = as matte as the skin) */
  nailGloss?: number;
  /** the nails' free edge (0 = cut to the quick, 1 = about a millimetre and a half) */
  nailEdge?: number;
  /** the lunula (the pale half-moon), 0..1 */
  lunula?: number;
  /** where a nail starts along the end bone (share of the bone before the tip's cap): [fingers, thumb] */
  nailStart?: [number, number];
  /** a nail's half-width in shares of the section's half-width: [fingers, thumb] */
  nailWidth?: [number, number];
  /** how far light scatters under the skin (the terminator's softness) */
  scatter?: number;
  /** light through thin flesh from behind */
  through?: number;
}
/** the defaults of the real skin (a film overrides any of them in `skin: { ... }`) */
export const SKIN: Required<Omit<SkinLook, 'palm' | 'nailBed'>> = {
  relief: 1,
  micro: 1,
  wrinkles: 1,
  creases: 1,
  tendons: 0.6,
  flush: 1,
  rough: 0.5,
  nailGloss: 0.7,
  nailEdge: 0.55,
  lunula: 0.7,
  nailStart: [0.56, 0.62],
  nailWidth: [0.76, 0.8],
  scatter: 1,
  through: 1,
};
/** the palm a dark skin is lifted toward, and the pink a nail bed is pulled toward (sRGB) */
const SKIN_PALE_PALM = 0xcf9c84, SKIN_NAIL_PINK = 0xdc9a90;

// ---------------------------------------------------------------- a posed field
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

/**
 * one bone of a digit as a swept egg section: (lx, ly, lz) in the bone's frame. k 0 proximal, 1 middle, 2 distal.
 * Not an exact distance: the section's implicit value × its smallest radius (good near the surface, which is all the
 * mesher and the blends read).
 */
function segment(lx: number, ly: number, lz: number, L: number, r0: number, r1: number, w: number, k: number, thumb: boolean, ts?: ThumbShape) {
  const u = clamp(lx / L, 0, 1);
  const rb = r0 + (r1 - r0) * u;
  const P = PROFILE;
  // joints: the near one (lx = 0, except the knuckle: the palm's domes do that) and the far one (lx = L; none at the tip)
  const jNear = k > 0 ? gauss(lx, P.jointS) : 0;
  const jFar = k < 2 ? gauss(lx - L, P.jointS) : 0;
  const j = Math.max(jNear, jFar);
  let hw = rb * (P.width + P.jointW * j) * w;
  let dr = rb * (P.dorsal + P.jointD * j);
  // the palm side: a soft pad between creases, a cut at each crease
  const pad = Math.sin(Math.PI * clamp(u * 0.92 + 0.04, 0, 1));
  const crease = (k > 0 ? gauss(lx - 0.0005, P.creaseS) : 0) + (k < 2 ? gauss(lx - L + 0.0005, P.creaseS) * 0.8 : 0);
  let vr = rb * (P.volar + P.pad * pad * pad - P.crease * crease);
  if (thumb) {
    hw *= THUMB_PROFILE.width * (ts?.width ?? 1);
    dr *= THUMB_PROFILE.depth * (ts?.depth ?? 1);
    vr *= THUMB_PROFILE.depth * (ts?.depth ?? 1);
  } else if (ts?.finger) {
    hw *= ts.finger;
    dr *= ts.finger;
    vr *= ts.finger;
  }
  if (thumb && k === 2 && ts) {
    // (a film's own thumb tip: broader across the nail, flatter under it)
    const v = clamp((lx / L - 0.2) / 0.8, 0, 1);
    if (ts.spatula) hw *= 1 + ts.spatula * Math.sin(Math.PI * Math.min(1, v * 1.15));
    if (ts.nailFlat) dr *= 1 - ts.nailFlat * smoothstep(0.15, 0.6, v);
  }
  let cx = 0;
  if (k === 2) {
    // the tip: a round cap over its last stretch; the pad fuller and the nail bed flatter toward it
    const Lc = L - r1 * (thumb ? (ts?.tipCap ?? THUMB_PROFILE.tipCap) : P.tipCap);
    const t = clamp((lx - Lc * 0.5) / (L - Lc * 0.5), 0, 1);
    vr += r1 * P.tipPad * Math.sin(Math.PI * Math.min(1, t * 1.1));
    dr *= 1 - 0.1 * smoothstep(0.2, 0.8, t);
    hw *= 1 + 0.03 * Math.sin(Math.PI * t);
    cx = Math.max(lx - Lc, 0) / (L - Lc);
  }
  // round caps past the bone's ends, so a section never runs on forever
  const back = Math.max(-lx, 0) / (rb * 0.9);
  if (k < 2) cx = Math.max(lx - L, 0) / (rb * 0.9);
  const ry = ly > 0 ? dr : vr;
  const e = Math.sqrt((ly / ry) ** 2 + (lz / hw) ** 2 + cx * cx + back * back);
  return (e - 1) * Math.min(dr, vr, hw);
}

export interface RealFieldOpts {
  /** an obstacle (hand frame) carved out of the hand: the pads flatten against it */
  obstacle?: SDF;
  carveK?: number;
  /** a film's own thumb (ThumbShape) */
  thumb?: ThumbShape;
}

/** the hand's surface posed at P, ay-hand's HandField shape (so buildHandGeometry and the skin read it unchanged) */
export function realField(P: HandPose, o: RealFieldOpts = {}): HandField {
  const frames = boneFrames(P);
  const F = frames.map(toFr);
  const A = ANATOMY;
  const pt = (m: THREE.Matrix4, x: number, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray();
  const fore = F[0];
  const tFr = F[boneOf(4, 0)];
  // the webs: a short saddle between each pair of neighbouring proximal bones
  const webs = [0, 1, 2].map((f) => {
    const a = pt(frames[boneOf(f, 0)], WEB.along, -WEB.volar, 0);
    const b = pt(frames[boneOf(f + 1, 0)], WEB.along, -WEB.volar, 0);
    return { a, b };
  });
  // the first web: from the thumb's MCP to the index's metacarpal
  const thumbHead = pt(frames[boneOf(4, 0)], A.digits[4].len[0] * THUMB_WEB.t);
  const indexMeta = [A.metaBase[0][0] + (A.digits[0].base[0] - A.metaBase[0][0]) * THUMB_WEB.at, A.metaBase[0][1] + (A.digits[0].base[1] - A.metaBase[0][1]) * THUMB_WEB.at - 0.0028, A.metaBase[0][2] + (A.digits[0].base[2] - A.metaBase[0][2]) * THUMB_WEB.at];

  const palm = (x: number, y: number, z: number) => {
    let d = 1e9;
    // the metacarpals under the back of the hand
    for (let f = 0; f < 4; f++) d = smin(d, roundCone(x, y, z, A.metaBase[f], A.digits[f].base, 0.0082, 0.0091), 0.011);
    // the palm's body: thick on the palm side, tapering to the wrist, wider at the knuckles
    {
      const t = clamp((x - 0.004) / 0.085, 0, 1);
      const hz = 0.0255 + 0.0105 * smoothstep(0, 0.8, t);
      const cy = -0.0036 - 0.001 * t;
      const hy = 0.0112 - 0.0012 * t;
      const qx = Math.abs(x - 0.049) - 0.041 + 0.01, qy = Math.abs(y - cy) - hy + 0.01, qz = Math.abs(z - 0.0015) - hz + 0.01;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      d = smin(d, Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - 0.01, 0.012);
    }
    // palm-side pads: hypothenar (the heel on the pinky side), the row under the knuckles (running past them, to the webs)
    if (y < 0.018) {
      d = smin(d, ellipsoid0(x - 0.042, y + 0.0078, z - 0.025, 0.036, 0.0118, 0.0118), 0.012);
      if (x > 0.055)
        for (let f = 0; f < 4; f++) {
          const h = A.digits[f].base;
          d = smin(d, ellipsoid0(x - h[0] - 0.0065, y - h[1] + 0.0078, z - h[2], 0.0155, 0.0074, 0.0098), 0.0075);
        }
      // the palm's hollow
      d = smax(d, -ellipsoid0(x - 0.05, y + 0.0212, z - 0.0035, 0.026, 0.0085, 0.0165), 0.008);
    }
    // the back: knuckle domes (separate, with valleys between) and tendons fanning from the wrist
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
          d = smin(d, roundCone(x, y, z, [0.006, 0.0105, -0.004 + f * 0.0042], [h[0] - 0.006, h[1] + 0.0094, h[2]], 0.0015, 0.0014), 0.0042);
        }
    }
    // the carpus under the back of the wrist, and the ulnar bump on the pinky side
    if (x < 0.06) d = smin(d, ellipsoid0(x - 0.006, y - 0.0025, z - 0.002, 0.028, 0.0148, 0.0265), 0.02);
    d = smin(d, sph(x, y, z, [-0.006, 0.0062, 0.0245], 0.0052), 0.0065);
    // the webs (saddles between the fingers)
    if (x > 0.08) for (const w of webs) d = smin(d, roundCone(x, y, z, w.a, w.b, WEB.r, WEB.r), WEB.k);
    return d;
  };
  const foreArm = (x: number, y: number, z: number) => {
    local(fore, x, y, z);
    const lx = LL[0], ly = LL[1], lz = LL[2];
    const t = clamp(lx / 0.1, 0, 1);
    let rz = 0.0279 + 0.0052 * t, ry = 0.0186 + 0.0038 * t;
    if (lx < 0.012) {
      const k = 1 - 0.22 * smoothstep(0.012, -0.03, lx);
      rz *= k;
      ry *= k;
    }
    const e = Math.sqrt((ly / ry) ** 2 + (lz / rz) ** 2);
    return smax(Math.max((e - 1) * Math.min(ry, rz), lx - 0.19), -lx - 0.03, 0.012);
  };
  const thenar = (x: number, y: number, z: number) => {
    local(tFr, x, y, z);
    const L = A.digits[4].len[0];
    const th = o.thumb?.thenar ?? 1;
    return roundConeX(LL[0], LL[1] + 0.0042, LL[2] / 1.05, L * (o.thumb?.thenarEnd ?? 0.8), 0.0168 * th, 0.0112 * th * (o.thumb?.thenarTip ?? 1));
  };
  const seg = (d: number, k: number, x: number, y: number, z: number) => {
    const D = A.digits[d];
    local(F[boneOf(d, k)], x, y, z);
    return segment(LL[0], LL[1], LL[2], D.len[k], D.r[k], D.r[k + 1] * (d === 4 && k === 2 ? (o.thumb?.taper ?? 1) : 1), D.width, k, d === 4, o.thumb);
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
      const mk = o.thumb?.meta ?? 1;
      v = roundConeX(LL[0], LL[1], LL[2] / D.width, D.len[0], D.r[0] * 0.92 * mk, D.r[1] * 0.96 * mk);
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
  const PB = { cx: 0.043, cy: -0.003, cz: 0.001, hx: 0.076, hy: 0.03, hz: 0.052 };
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
      const w = roundCone(x, y, z, thumbHead, indexMeta, THUMB_WEB.r0 * (o.thumb?.thenar ?? 1), THUMB_WEB.r1 * (o.thumb?.thenar ?? 1));
      if (w < d + THUMB_WEB.k) d = smin(d, w, THUMB_WEB.k);
    }
    // each digit blends with the palm alone, never with its neighbour: fingers lying together stay two fingers
    const base = d;
    for (let g = 0; g < 5; g++) {
      const B = bounds[g];
      const dx = x - B.c.x, dy = y - B.c.y, dz = z - B.c.z;
      const k = g === 4 ? 0.0115 : 0.0072;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - B.R > Math.min(d, base) + k) continue;
      d = Math.min(d, smin(base, digit(g, x, y, z, base + k + 0.004), k));
    }
    if (o.obstacle && d < 0.004) d = smax(d, -o.obstacle(x, y, z), o.carveK ?? 0.0012);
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

// ---------------------------------------------------------------- skin weights
/** the distance from a point to a digit's axis (bones from..2) */
function chainDist(F: Fr[], d: number, from: number, x: number, y: number, z: number) {
  const D = ANATOMY.digits[d];
  let m = 1e9;
  for (let k = from; k < 3; k++) {
    local(F[boneOf(d, k)], x, y, z);
    const ax = clamp(LL[0], 0, D.len[k]);
    m = Math.min(m, Math.hypot(LL[0] - ax, LL[1], LL[2]));
  }
  return m;
}

/** weights across the joints: every vertex a smooth share of its neighbouring bones, measured along each bone */
function bakeWeights(g: THREE.BufferGeometry, field: HandField, ts?: ThumbShape) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const F = field.frames.map(toFr);
  const n = pos.count;
  const idx = new Uint16Array(n * 4);
  const wgt = new Float32Array(n * 4);
  const w = new Float64Array(NBONES);
  const A = ANATOMY;
  const order: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    w.fill(0);
    // the finger the vertex is on (nearest by lateral distance in each proximal bone's frame), and the next nearest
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
    // the thumb's far bones come first: a vertex nearer them than any finger is the thumb's (they lie beside the index in the bind)
    const dT = chainDist(F, 4, 1, x, y, z);
    let dF = 1e9;
    for (let f = 0; f < 4; f++) dF = Math.min(dF, chainDist(F, f, 0, x, y, z));
    const tFar = smoothstep(-0.0015, 0.0015, dF - dT) * smoothstep(0.022, 0.0135, dT);
    // how much of the vertex is finger, not palm: a blend across the knuckle
    local(F[boneOf(f0, 0)], x, y, z);
    const fin = smoothstep(-BLEND.mcp, BLEND.mcp, along) * (1 - tFar);
    // only the valley between two fingers is shared (the web); a finger's own side belongs to it alone, or it tears when its neighbour curls
    const split = (smoothstep(0.32, 0.5, d0 / Math.max(d0 + d1, 1e-6)) * 0.5 * smoothstep(0.03, 0.014, along));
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
    // the thumb: its metacarpal carries the thenar; the two far bones blend across their joints
    const Dt = A.digits[4];
    local(F[boneOf(4, 0)], x, y, z);
    const ax0 = clamp(LL[0], 0, Dt.len[0]);
    const radial0 = Math.hypot(LL[0] - ax0, LL[1], LL[2]);
    local(F[boneOf(4, 1)], x, y, z);
    const bM = ts?.mcpBlend ?? BLEND.thumbMcp, bI = ts?.ipBlend ?? BLEND.thumbIp;
    const a1t = smoothstep(-bM, bM, LL[0]);
    local(F[boneOf(4, 2)], x, y, z);
    const a2t = smoothstep(-bI, bI, LL[0]);
    w[boneOf(4, 0)] += tFar * (1 - a1t);
    w[boneOf(4, 1)] += tFar * a1t * (1 - a2t);
    w[boneOf(4, 2)] += tFar * a1t * a2t;
    used += tFar;
    // the thenar: full round the metacarpal, nothing out on the palm's middle
    const tw = Math.min(smoothstep(0.036, 0.013, radial0) * smoothstep(-0.006, 0.024, ax0), Math.max(0, 1 - used));
    if (tw > 1e-4) {
      w[boneOf(4, 0)] += tw;
      used += tw;
    }
    // the rest: palm and forearm across the wrist
    const rest = Math.max(0, 1 - used);
    const af = smoothstep(BLEND.wrist[1], BLEND.wrist[0], x);
    w[0] += rest * af;
    w[1] += rest * (1 - af);
    // the four biggest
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

// ---------------------------------------------------------------- the poses
const finger = (yaw: number, m: number, p: number, d: number) => ({ yaw, flex: [m, p, d] as [number, number, number], roll: 0 });
/** natural poses (ay-hand's HandPose; radians) */
export const RH_POSES = {
  /** the hand at rest in the air: a soft cascade, the pinky most curled, the thumb beside the index */
  rest(): HandPose {
    const P = restPose();
    P.fingers = [finger(0.06, 0.22, 0.36, 0.2), finger(0.0, 0.27, 0.42, 0.24), finger(-0.05, 0.31, 0.48, 0.28), finger(-0.13, 0.36, 0.54, 0.32)];
    P.thumb = { flex0: 0.3, swing: -0.5, roll: -0.35, flex: [0.24, 0.2] };
    return P;
  },
  /** index out, the others loosely in, the thumb resting on the middle finger's side */
  point(): HandPose {
    const P = RH_POSES.rest();
    P.fingers = [finger(0.03, 0.08, 0.16, 0.08), finger(0.0, 0.95, 1.25, 0.65), finger(-0.03, 1.08, 1.35, 0.72), finger(-0.08, 1.16, 1.4, 0.74)];
    P.thumb = { flex0: 0.4, swing: -0.2, roll: -0.6, flex: [0.4, 0.34] };
    // the thumb's pad rests against the middle finger's middle bone
    const fr = boneFrames(P);
    const D = ANATOMY.digits[1];
    solveThumbTo(P, new THREE.Vector3(D.len[1] * 0.55, D.r[1] * 0.3, -D.r[1] * 1.9).applyMatrix4(fr[boneOf(1, 1)]));
    return P;
  },
  /** open and slightly cupped: pressing something broad with the palm */
  press(): HandPose {
    const P = RH_POSES.rest();
    P.fingers = [finger(0.1, 0.26, 0.42, 0.24), finger(0.01, 0.3, 0.46, 0.27), finger(-0.08, 0.34, 0.5, 0.3), finger(-0.19, 0.38, 0.54, 0.32)];
    P.thumb = { flex0: -0.1, swing: 0.25, roll: -0.15, flex: [0.12, 0.12] };
    return P;
  },
  /** a loose grip round a knob or handle */
  grip(): HandPose {
    const P = RH_POSES.rest();
    P.fingers = [finger(0.02, 0.75, 1.0, 0.6), finger(0.0, 0.82, 1.08, 0.65), finger(-0.02, 0.88, 1.12, 0.68), finger(-0.05, 0.94, 1.15, 0.7)];
    P.thumb = { flex0: 0.62, swing: 0.2, roll: -0.75, flex: [0.45, 0.4] };
    return P;
  },
  /** a pinch: index and thumb pads meeting, the other fingers following loosely */
  pinch(): HandPose {
    const P = RH_POSES.rest();
    P.fingers = [finger(0.05, 0.62, 0.72, 0.42), finger(0.0, 0.62, 0.92, 0.5), finger(-0.05, 0.68, 1.02, 0.55), finger(-0.11, 0.74, 1.08, 0.58)];
    P.thumb = { flex0: 0.55, swing: 0.3, roll: -0.8, flex: [0.3, 0.32] };
    return P;
  },
};

/** a digit's pad in the hand's frame, for a pose's frames (pure) */
export function padLocal(d: number, frames: THREE.Matrix4[], along = 0.62, out = new THREE.Vector3()) {
  const D = ANATOMY.digits[d];
  return out.set(D.len[2] * along, -D.r[3] * 1.02, 0).applyMatrix4(frames[boneOf(d, 2)]);
}

// the thumb's chain alone (the same maths as ay-hand's boneFrames), fast, for the solver
const TD = ANATOMY.digits[4];
const THUMB_BASE = (() => {
  const x = new THREE.Vector3(...ANATOMY.thumbDir).normalize();
  const y = new THREE.Vector3(...ANATOMY.thumbUp);
  y.addScaledVector(x, -y.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeTranslation(...TD.base).multiply(new THREE.Matrix4().makeBasis(x, y, z));
})();
const _ax = new THREE.Vector3(1, 0, 0), _ay = new THREE.Vector3(0, 1, 0), _az = new THREE.Vector3(0, 0, 1);
const _qt = new THREE.Quaternion();
const _rm = new THREE.Matrix4();
const _rot = (a: THREE.Vector3, v: number) => _rm.makeRotationFromQuaternion(_qt.setFromAxisAngle(a, v));
/** the thumb's end bone for (flex0, swing, roll, mcp, ip, twist) */
function thumbEnd(q: number[], out: THREE.Matrix4) {
  out.copy(THUMB_BASE).multiply(_rot(_ay, q[1])).multiply(_rot(_ax, q[2])).multiply(_rot(_az, -q[0]));
  out.multiply(_rm.makeTranslation(TD.len[0], 0, 0));
  if (q[5]) out.multiply(_rot(_ax, q[5]));
  out.multiply(_rot(_az, -q[3]));
  out.multiply(_rm.makeTranslation(TD.len[1], 0, 0)).multiply(_rot(_az, -q[4]));
  return out;
}
function solveN(A: number[][], b: number[]) {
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
    let v = b[i];
    for (let j = i + 1; j < n; j++) v -= A[i][j] * x[j];
    x[i] = v / A[i][i];
  }
  return x;
}

/**
 * put the thumb's pad on `target` (hand frame), by five coupled controls so one smooth answer: the metacarpal's flexion,
 * swing and roll, a bend shared by the far joints, a twist at the first of them. `face` turns the pad's normal that way.
 * Levenberg-Marquardt from the pose's own thumb; a pure function of the target. Writes P.thumb; returns the residual (m).
 */
export function solveThumbTo(P: HandPose, target: THREE.Vector3, o: { probe?: [number, number]; along?: number; face?: THREE.Vector3; faceK?: number } = {}) {
  const px = o.probe ? o.probe[0] : TD.len[2] * (o.along ?? 0.62);
  const py = o.probe ? o.probe[1] : -TD.r[3] * 1.02;
  const faceK = o.face ? (o.faceK ?? 10) : 0;
  const M = new THREE.Matrix4();
  const e = M.elements;
  const full = (c: number[]) => [c[0], c[1], c[3], c[2], 0.85 * c[2], c[4]];
  const q0 = [P.thumb.flex0, P.thumb.swing, P.thumb.flex[0], P.thumb.roll, P.thumb.twist ?? 0];
  const lo = [-0.6, -1.3, -0.3, -2.0, -1.2], hi = [1.35, 1.3, 1.5, 0.4, 0.5];
  const res = (c: number[]) => {
    thumbEnd(full(c), M);
    const x = e[12] + e[0] * px + e[4] * py, y = e[13] + e[1] * px + e[5] * py, z = e[14] + e[2] * px + e[6] * py;
    const r = [(x - target.x) * 1000, (y - target.y) * 1000, (z - target.z) * 1000];
    if (faceK) r.push(faceK * (-e[4] - o.face!.x), faceK * (-e[5] - o.face!.y), faceK * (-e[6] - o.face!.z));
    for (let i = 0; i < 5; i++) r.push(0.18 * (c[i] - q0[i]));
    return r;
  };
  const cost = (r: number[]) => r.reduce((a, v) => a + v * v, 0);
  const q = [...q0];
  let r0 = res(q);
  let c0 = cost(r0);
  let mu = 1;
  const I = [0, 1, 2, 3, 4];
  for (let it = 0; it < 70; it++) {
    const J = I.map((j) => {
      const qq = [...q];
      qq[j] += 1e-4;
      return res(qq).map((v, i) => (v - r0[i]) / 1e-4);
    });
    const A = I.map((i) => I.map((k) => J[i].reduce((a, v, m) => a + v * J[k][m], 0) * (i === k ? 1 + mu : 1) + (i === k ? 1e-9 : 0)));
    const b = J.map((Ji) => -Ji.reduce((a, v, m) => a + v * r0[m], 0));
    const d = solveN(A, b);
    const qn = q.map((v, j) => Math.min(hi[j], Math.max(lo[j], v + d[j])));
    const rn = res(qn);
    const cn = cost(rn);
    if (cn < c0) {
      for (let j = 0; j < 5; j++) q[j] = qn[j];
      r0 = rn;
      const gain = c0 - cn;
      c0 = cn;
      mu = Math.max(1e-4, mu * 0.3);
      if (gain < 1e-6) break;
    } else {
      mu *= 4;
      if (mu > 1e6) break;
    }
  }
  const f = full(q);
  P.thumb = { flex0: f[0], swing: f[1], roll: f[2], flex: [f[3], f[4]], twist: f[5] };
  thumbEnd(f, M);
  return Math.hypot(e[12] + e[0] * px + e[4] * py - target.x, e[13] + e[1] * px + e[5] * py - target.y, e[14] + e[2] * px + e[6] * py - target.z);
}

/** the point of a digit's end bone furthest along `dir` (hand frame): where a pitched fingertip first meets a surface below it */
export function padToward(d: number, frames: THREE.Matrix4[], dir: THREE.Vector3, out = new THREE.Vector3()) {
  const D = ANATOMY.digits[d];
  const m = frames[boneOf(d, 2)];
  const n = dir.clone().normalize();
  const c = new THREE.Vector3();
  let best = -1e9;
  for (let i = 0; i <= 12; i++) {
    const u = 0.3 + (0.7 * i) / 12;
    const r = (D.r[2] + (D.r[3] - D.r[2]) * u) * 0.92;
    c.set(Math.min(D.len[2] * u, D.len[2] - r * 0.9), 0, 0).applyMatrix4(m);
    const h = c.dot(n) + r;
    if (h > best) {
      best = h;
      out.copy(c).addScaledVector(n, r);
    }
  }
  return out;
}

/** the bind pose every hand is meshed in: open, the fingers a little apart and the thumb clear of the index, so no two digits touch */
export function BIND_POSE(): HandPose {
  const P = restPose();
  P.fingers = [finger(0.14, 0.14, 0.24, 0.14), finger(0.02, 0.16, 0.26, 0.16), finger(-0.09, 0.18, 0.28, 0.18), finger(-0.22, 0.2, 0.3, 0.2)];
  P.thumb = { flex0: 0.14, swing: 0.0, roll: -0.25, flex: [0.14, 0.12] };
  return P;
}

// ---------------------------------------------------------------- dual-quaternion skinning (a shader patch)
const DQ_VERT = /* glsl */ `
uniform vec4 uDQr[${NBONES}];
uniform vec4 uDQd[${NBONES}];
vec3 dqRot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;
const DQ_BLEND = /* glsl */ `
vec4 dqR, dqD;
{
  ivec4 bi = ivec4(skinIndex + 0.5);
  vec4 r0 = uDQr[bi.x], r1 = uDQr[bi.y], r2 = uDQr[bi.z], r3 = uDQr[bi.w];
  float s1 = dot(r0, r1) < 0.0 ? -1.0 : 1.0, s2 = dot(r0, r2) < 0.0 ? -1.0 : 1.0, s3 = dot(r0, r3) < 0.0 ? -1.0 : 1.0;
  dqR = r0 * skinWeight.x + r1 * s1 * skinWeight.y + r2 * s2 * skinWeight.z + r3 * s3 * skinWeight.w;
  dqD = uDQd[bi.x] * skinWeight.x + uDQd[bi.y] * s1 * skinWeight.y + uDQd[bi.z] * s2 * skinWeight.z + uDQd[bi.w] * s3 * skinWeight.w;
  float n = length(dqR);
  dqR /= n;
  dqD /= n;
}
objectNormal = dqRot(dqR, objectNormal);
`;
const DQ_APPLY = /* glsl */ `
transformed = dqRot(dqR, transformed) + 2.0 * (dqR.w * dqD.xyz - dqD.w * dqR.xyz + cross(dqR.xyz, dqD.xyz));
`;

/** patch a skinned material to dual-quaternion skinning from uniforms (see RealHand.setPose). Call before compile. */
export function applyDQS(mat: THREE.Material, uniforms: { uDQr: { value: THREE.Vector4[] }; uDQd: { value: THREE.Vector4[] } }) {
  const inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    inner.call(mat, sh, r);
    sh.uniforms.uDQr = uniforms.uDQr;
    sh.uniforms.uDQd = uniforms.uDQd;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${DQ_VERT}`)
      .replace('#include <skinnormal_vertex>', DQ_BLEND)
      .replace('#include <skinning_vertex>', DQ_APPLY);
  };
}

/** lights for this material alone (directional; no shadows): added to the scene's lights */
function applyHandLights(mat: THREE.Material, u: { uHLDir: { value: THREE.Vector3[] }; uHLCol: { value: THREE.Color[] }; uHLScene: { value: number }; uHLEnv: { value: number } }) {
  const inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    inner.call(mat, sh, r);
    sh.uniforms.uHLDir = u.uHLDir;
    sh.uniforms.uHLCol = u.uHLCol;
    sh.uniforms.uHLScene = u.uHLScene;
    sh.uniforms.uHLEnv = u.uHLEnv;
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

// ---------------------------------------------------------------- the real skin's shader (see SkinLook)
/** the uniforms of the real skin: A = micro, wrinkles, creases, tendons; B = flush, rough, nail gloss, nail edge;
 *  C = lunula, scatter, through, the hand's world scale; D = relief, -, -, -; fit = nail start (fingers, thumb), half-width (fingers, thumb) */
function skinUniforms(look: HandLook, o: SkinLook) {
  const s = { ...SKIN, ...o };
  const base = new THREE.Color(look.skin);
  const lum = 0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b;
  const dark = clamp(1 - lum / 0.36, 0, 1);
  const palm = o.palm !== undefined ? new THREE.Color(o.palm) : base.clone().lerp(new THREE.Color(SKIN_PALE_PALM), 0.6 * dark);
  const bed = o.nailBed !== undefined ? new THREE.Color(o.nailBed) : base.clone().lerp(new THREE.Color(SKIN_NAIL_PINK), 0.5 + 0.2 * dark);
  return {
    uSkA: { value: new THREE.Vector4(s.micro, s.wrinkles, s.creases, s.tendons) },
    uSkB: { value: new THREE.Vector4(s.flush, s.rough, s.nailGloss, s.nailEdge) },
    uSkC: { value: new THREE.Vector4(s.lunula, s.scatter, s.through, 1) },
    uSkD: { value: new THREE.Vector4(s.relief, 0, 0, 0) },
    uSkFit: { value: new THREE.Vector4(s.nailStart[0], s.nailStart[1], s.nailWidth[0], s.nailWidth[1]) },
    uSkPalm: { value: palm },
    uSkNail: { value: bed },
    /** how far each joint is bent (0 straight .. 1), index k·5 + digit (k 0 knuckle, 1 middle, 2 end): setPose fills it */
    uSkFlex: { value: new Array(15).fill(0) as number[] },
  };
}
export type SkinUniforms = ReturnType<typeof skinUniforms>;

const SK_PARS = /* glsl */ `
uniform vec4 uSkA, uSkB, uSkC, uSkD, uSkFit; uniform vec3 uSkPalm, uSkNail; uniform float uSkFlex[15];
varying vec3 vBindN;
// how deep in a fold (0..1), the part's curvature (1 = a finger), the unbumped normal (gFree, the nail's free edge, is declared with ay-hand's globals)
float gCav; float skCurv; vec3 skSmoothN;
float skGauss(float x, float s){ return exp(-(x * x) / (s * s)); }
// a crease's section at distance d from its line: a soft wide valley with a fine line at the bottom
float skCr(float d){ return 0.5 * skGauss(d, 0.0014) + 0.5 * skGauss(d, 0.00042); }
// one family of the skin's fine furrows: parallel lines across dir, wavering, broken here and there (1 in a furrow)
float skFurrow(vec3 b, vec3 dir, float freq, float seed){
  float ph = dot(b, dir) * freq + 2.4 * (vn(b * 230.0 + seed) - 0.5);
  float d = abs(fract(ph) - 0.5) * 2.0;
  return smoothstep(0.5, 1.0, d) * smoothstep(0.22, 0.58, vn(b * 470.0 + seed * 1.7));
}
void skinLayerR(){
  gNail = 0.0; gFree = 0.0; gCrease = 0.0; gH = 0.0; gTint = vec3(1.0); gCav = 0.0;
  int part = int(vPart + 0.5);
  int jid = int(vJid + 0.5);
  vec3 q = vLoc;
  // a triangle whose corners belong to different bones interpolates the bone's local coordinates into nonsense
  // (they jump a bone's length over a millimetre): there the nail and the pad's marks are left out, or a sliver
  // of nail shows across the joint, which reads as a pale scratch on dark skin
  float fp0 = max(length(fwidth(vBind)), 1e-7);
  bool locOk = length(fwidth(vLoc)) < 2.5 * fp0;
  bool jidOk = vJoint.x < 0.5;
  bool isDigit = part >= 2;
  int dig = isDigit ? (part - 2) / 3 : -1;
  int k = isDigit ? (part - 2) - 3 * dig : -1;
  bool thumb = dig == 4;
  float L = isDigit ? uSegL[part] : 0.0;
  float r0 = isDigit ? uSegR0[part] : 0.0, r1 = isDigit ? uSegR1[part] : 0.0, w = isDigit ? uSegW[part] : 1.0;
  vec3 b = vBind; vec3 nb = normalize(vBindN);
  float ax = isDigit ? clamp(q.x / max(L, 1e-4), 0.0, 1.0) : 0.0;
  float rr = isDigit ? mix(r0, r1, ax) : 0.03;
  float dors = isDigit ? q.y / rr : nb.y;             // +1 on the back, -1 on the palm side
  float latN = isDigit ? q.z / (rr * w) : 0.0;
  float fp = max(length(fwidth(b)), 1e-7);            // metres of skin under one pixel
  float dorsal = isDigit ? smoothstep(0.0, 0.6, dors) : smoothstep(0.05, 0.65, nb.y);
  float volar = isDigit ? smoothstep(-0.05, -0.65, dors) : smoothstep(-0.1, -0.7, nb.y);
  bool palmy = part <= 1 || (thumb && k == 0);
  float flush = uSkB.x;
  // 0 at a digit's root in the hand, 1 once it is free of it: what differs between hand and finger blends over this, so no seam shows
  float rootT = k == 0 ? smoothstep(thumb ? 0.02 : 0.004, thumb ? 0.045 : 0.024, q.x) : 1.0;
  skCurv = isDigit ? mix(0.7, clamp(0.0082 / rr, 0.7, 1.3), rootT) : 0.7;
  vec3 base = max(diffuse, vec3(0.02));

  // ---- colour by zone (multipliers of the skin's own colour)
  float mot = vn(b * 95.0) * 0.6 + vn(b * 230.0 + 5.0) * 0.4;       // blotches, 1 cm and 4 mm
  {
    // the palm side: its own colour, mottled pink and pale; redder at the heel, under the knuckles and on the pads
    vec3 pt = uSkPalm / base;
    pt *= mix(vec3(1.0), mix(vec3(1.07, 0.88, 0.84), vec3(0.98, 1.01, 0.95), smoothstep(0.3, 0.72, mot)), 0.7 * flush);
    float red = 0.0;
    if (palmy) red = max(smoothstep(0.05, 0.012, b.x) * smoothstep(0.004, 0.022, abs(b.z + 0.002)), smoothstep(0.058, 0.08, b.x)) * 0.55;
    if (k == 2) red = smoothstep(0.2, 0.85, ax) * 0.75;
    pt *= mix(vec3(1.0), vec3(1.06, 0.86, 0.83), red * flush);
    gTint = mix(gTint, pt, volar);
    // the back: a touch paler and more olive on the hand, redder round the nails
    if (part <= 1) gTint *= mix(vec3(1.0), vec3(1.025, 1.0, 0.94), smoothstep(0.001, 0.007, b.y) * (1.0 - volar));
    if (k == 2) gTint *= mix(vec3(1.0), vec3(1.03, 0.89, 0.87), smoothstep(0.25, 0.9, ax) * dorsal * 0.55 * flush);
    gTint *= 0.97 + 0.06 * vn(b * 160.0);
  }

  // ---- joints: folds over the knuckle (they stretch flat as it bends), creases under it
  bool jointOk = fwidth(vJoint.x) < 2.5 * fp;         // a triangle across two joints' frames interpolates nonsense
  if (jidOk && jointOk) {
    int jk = jid / 5;                                 // 0 knuckle (MCP), 1 middle (PIP), 2 end (DIP)
    bool tj = (jid - jk * 5) == 4;
    float flex = uSkFlex[jid];
    float s = vJoint.x, jd = vJoint.y, jl = vJoint.z;
    float slack = (1.0 - 0.85 * flex) * (1.0 - 0.5 * uSqueeze);
    float onBack = smoothstep(0.15, 0.7, jd) * smoothstep(1.05, 0.55, abs(jl));
    float span = jk == 0 ? 0.008 : (jk == 1 ? (tj ? 0.0075 : 0.0068) : (tj ? 0.0062 : 0.0042));
    float nf = jk == 0 ? 1.7 : (jk == 1 ? 2.6 : 2.0);     // folds per span
    float t = s / span;
    float env = exp(-t * t) * onBack;
    float wob = vn(vec3(jl * 2.2, s * 260.0, float(jid) * 7.3)) - 0.5;
    float ph = t * nf + sign(t) * 0.35 * jl * jl * min(abs(t) * 2.0, 1.0) + 0.55 * wob;
    float dl = abs(fract(ph) - 0.5) * 2.0;            // 1 on a fold's line, 0 on the pillow between two
    // a rounded valley, not a cut: no hard line at the bottom to catch the light
    float sd = dl * dl * (3.0 - 2.0 * dl);
    float fold = sd * sd * (1.0 - smoothstep(0.25, 0.6, fp * nf / span)) * env * slack;
    gH -= (jk == 0 ? 0.00007 : 0.0002) * uSkA.y * fold;
    gCav = max(gCav, fold * 0.8 * min(uSkA.y, 1.0));
    // the knuckle's skin: redder and a little browner, paler as it stretches over the bone
    float kn = exp(-t * t * 0.7) * onBack;
    gTint *= mix(vec3(1.0), vec3(0.97, 0.85, 0.81), kn * 0.55 * flush * (1.0 - flex));
    gTint *= mix(vec3(1.0), vec3(1.07, 1.04, 1.0), kn * max(flex, uSqueeze) * 0.5);
    if (jk > 0) {
      // the creases on the palm side (a double line at the middle joint)
      float onPad = smoothstep(-0.2, -0.7, jd) * smoothstep(1.25, 0.85, abs(jl));
      float sw = s + 0.0006 * (vn(vec3(jl * 3.0, float(jid) * 3.1, 0.0)) - 0.5);
      float c1 = skCr(sw + 0.0004) * 0.9;
      float c2 = jk == 1 ? skGauss(sw - 0.0019, 0.00055) : 0.0;
      gCrease = max(gCrease, (c1 + c2 * 0.8) * onPad);
    }
  }
  // the crease where a finger meets the palm (at the web's line), and the palm's own lines
  if (isDigit && !thumb && k == 0) gCrease = max(gCrease, skGauss(q.x - 0.0195 - 0.0012 * latN * latN, 0.00055) * volar * 0.9);
  if (palmy && volar > 0.01) {
    vec2 p = b.xz + 0.0045 * vec2(vn(b * 55.0) - 0.5, vn(b * 55.0 + 31.0) - 0.5) + 0.001 * vec2(vn(b * 210.0) - 0.5, vn(b * 210.0 + 9.0) - 0.5);
    // the far line (from the little finger's edge up to between the index and middle fingers)
    float d1 = min(segD(p, vec2(0.059, 0.037), vec2(0.064, 0.02)), min(segD(p, vec2(0.064, 0.02), vec2(0.071, 0.004)), segD(p, vec2(0.071, 0.004), vec2(0.082, -0.013))));
    // the near line (from the index edge across to the heel of the little finger)
    float d2 = min(segD(p, vec2(0.068, -0.034), vec2(0.064, -0.018)), min(segD(p, vec2(0.064, -0.018), vec2(0.056, 0.0)), segD(p, vec2(0.056, 0.0), vec2(0.046, 0.02))));
    // the line round the ball of the thumb, down to the wrist
    float d3 = min(min(segD(p, vec2(0.068, -0.034), vec2(0.058, -0.016)), segD(p, vec2(0.058, -0.016), vec2(0.042, -0.006))), min(segD(p, vec2(0.042, -0.006), vec2(0.024, -0.003)), segD(p, vec2(0.024, -0.003), vec2(0.006, -0.006))));
    float pl = max(skCr(d1), max(skCr(d2) * 0.9, skCr(d3)));
    // the wrist's two creases
    float wx = b.x - 0.004 * (vn(b * 60.0) - 0.5);
    pl = max(pl, max(skCr(wx - 0.001), 0.7 * skCr(wx + 0.0065)) * 0.6);
    gCrease = max(gCrease, pl * volar);
  }
  gCrease *= 1.0 - smoothstep(0.5, 1.2, fp / 0.0006);
  gH -= 0.0002 * uSkA.z * gCrease;
  gCav = max(gCav, gCrease * 0.7 * min(uSkA.z, 1.0));
  gTint *= mix(vec3(1.0), vec3(0.86, 0.71, 0.69), gCrease * 0.42 * min(uSkA.z, 1.0));

  // ---- the back of the hand: veins, tendons, the wrist's folds
  if (part <= 1) {
    float onTop = smoothstep(0.001, 0.007, b.y);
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
    float v = skGauss(d, 0.0013 * (0.85 + 0.3 * vn(b * 90.0))) * onTop * smoothstep(0.084, 0.07, b.x) * smoothstep(-0.022, -0.008, b.x) * uVeins;
    gH += 0.0003 * v;
    gTint = mix(gTint, gTint * vec3(0.84, 0.9, 1.03), v * 0.45);
    // the tendons, from each knuckle toward the middle of the wrist (they stand out less as the fingers close)
    float dT = min(min(segD(b.xz, vec2(0.08, -0.0225), vec2(0.014, -0.0095)), segD(b.xz, vec2(0.084, -0.005), vec2(0.014, -0.003))), min(segD(b.xz, vec2(0.08, 0.012), vec2(0.014, 0.004)), segD(b.xz, vec2(0.071, 0.027), vec2(0.013, 0.011))));
    float bent = 0.25 * (uSkFlex[0] + uSkFlex[1] + uSkFlex[2] + uSkFlex[3]);
    gH += 0.00042 * uSkA.w * skGauss(dT, 0.0021) * onTop * smoothstep(0.016, 0.04, b.x) * smoothstep(0.086, 0.068, b.x) * (1.0 - 0.6 * bent);
    float wc = sin(b.x * 2400.0 + 2.0 * vn(b * 300.0));
    gH -= 0.00005 * smoothstep(0.6, 1.0, wc) * smoothstep(0.006, 0.014, b.y) * skGauss(b.x + 0.004, 0.008) * uSkA.y;
  }

  // ---- nails: the plate, its folds, the lunula, the free edge
  if (k == 2) {
    float Lc = L - r1;
    float hw = thumb ? uSkFit.w : uSkFit.z;
    float x0 = (thumb ? uSkFit.y : uSkFit.x) * Lc, x1 = L - r1 * 0.1;
    float lenM = x1 - x0, halfM = hw * rr * w;        // the plate's length and half-width, metres
    float u = (q.x - x0) / lenM, v = latN / hw;
    float top = smoothstep(0.08, 0.34, dors);
    // signed distances to its edges (metres, + inside): the cuticle's arc, the side folds, the rounded free edge
    float dC = (u - 0.17 * v * v) * lenM;
    float dS = (1.0 - 0.1 * (1.0 - u) * (1.0 - u) - abs(v)) * halfM;
    float dF = (1.0 - 0.3 * v * v - u) * lenM;
    float e = max(fp * 1.2, 0.00011);
    float dIn = min(dC, min(dS, dF));
    if (!locOk) top = 0.0;
    gNail = smoothstep(0.0, e, dIn) * top;
    // the smile line and the free edge beyond it; the lunula at the root
    float uS = 1.0 - 0.14 * uSkB.w - 0.3 * v * v;
    gFree = gNail * smoothstep(0.0, 0.04, u - uS) * step(0.001, uSkB.w);
    float lun = gNail * (1.0 - smoothstep(-0.02, 0.03, u - 0.17 * v * v - (thumb ? 0.2 : 0.13) * (1.0 - 2.3 * v * v))) * uSkC.x;
    vec3 bed = uSkNail / base;
    bed *= mix(vec3(1.0), vec3(1.04, 0.93, 0.92), smoothstep(0.25, 0.85, u));      // pinker toward the tip
    bed *= mix(vec3(1.0), vec3(0.95, 0.86, 0.85), skGauss(u - uS + 0.05, 0.05));   // the band under the smile line
    bed = mix(bed, bed * vec3(1.14, 1.12, 1.1), lun * 0.55);
    bed = mix(bed, vec3(0.74, 0.65, 0.56) / base, gFree * 0.7);
    bed *= 1.0 - 0.14 * abs(v) * abs(v) * abs(v);                                   // the plate turns down at its sides
    gTint = mix(gTint, bed, gNail);
    // the folds: the skin stands a little proud of the plate round the root and the sides, a soft dark line where they meet
    float dFold = min(dC, dS);
    float line = skGauss(dFold, 0.00038) * top * smoothstep(-0.12, 0.0, 1.0 - 0.3 * v * v - u) * smoothstep(-0.6, -0.2, u);
    gH -= 0.00015 * line;
    gH += 0.0001 * skGauss(dFold + 0.0009, 0.0007) * top * (1.0 - gNail) * smoothstep(-0.5, 0.0, u) * smoothstep(1.0, 0.7, u);
    gH += gNail * (0.00012 * (1.0 - v * v) - 0.00008 * (1.0 - smoothstep(0.0, 0.5, u)));
    gCav = max(gCav, line * 0.6);
    gTint *= mix(vec3(1.0), vec3(0.82, 0.68, 0.66), line * 0.5);
  }

  // ---- fine relief, each scale gone before it is finer than the pixels
  float skinM = 1.0 - gNail;
  float mid = vn(b * 420.0) * 0.6 + vn(b * 1100.0 + 7.0) * 0.4;
  gH += 0.00004 * (mid - 0.5) * skinM * (1.0 - smoothstep(0.2, 0.5, fp / 0.0009));
  float mA = 1.0 - smoothstep(0.12, 0.3, fp / 0.00055);
  float fur = 0.0;
  if (mA > 0.0) fur = max(skFurrow(b, vec3(0.94, 0.1, 0.33), 1750.0, 3.0), max(skFurrow(b, vec3(0.5, 0.05, -0.86), 1900.0, 11.0) * 0.85, skFurrow(b, vec3(0.42, 0.3, 0.86), 2300.0, 23.0) * 0.6));
  gH -= 0.000024 * uSkA.x * fur * mA * skinM * (1.0 - 0.75 * volar);
  float rA = (1.0 - smoothstep(0.12, 0.3, fp / 0.00046)) * volar;
  if (rA > 0.0) {
    // the ridges of the pads: loops on the fingertips, across the fingers, slanting over the palm
    float ph = k == 2 ? length(vec2(q.x - 0.5 * L, q.z * 0.85)) + 0.0005 * vn(b * 300.0) : (isDigit ? q.x + 0.0009 * vn(b * 180.0) : dot(b.xz, vec2(0.75, 0.66)) + 0.002 * vn(b * 90.0));
    gH += 0.000009 * uSkA.x * sin(ph * 13659.0) * rA * skinM * (1.0 - gCrease);
  }
  gH *= uSkC.w * uSkD.x;

  // ---- gloss: a broad, broken highlight; drier in the folds; the nail smooth
  gRough = uSkB.y + 0.16 * (mid - 0.5) + 0.1 * fur * mA + 0.05 * (1.0 - mA) + 0.03 * volar;
  gRough = mix(gRough, 0.66, max(gCrease, gCav));
  gRough = mix(gRough, mix(gRough, 0.3, min(uSkB.z * 1.4, 1.0)), gNail);

  // ---- thin flesh passes light from behind: finger edges, the web of the thumb, the free edge
  float web = skGauss(segD3(b, uWeb0, uWeb1), 0.009) * step(1e-6, distance(uWeb0, uWeb1));
  gTint *= mix(vec3(1.0), vec3(1.04, 0.86, 0.82), web * 0.75 * (1.0 - volar));
  skinThin = isDigit ? (0.55 + 0.45 * (1.0 - abs(dors))) * clamp(0.0075 / rr, 0.6, 1.2) : 0.22;
  // no step where a finger leaves the palm: its root is as thick as the hand
  skinThin = mix(0.22, skinThin, rootT);
  skinThin = max(skinThin, web * 0.9) + 0.25 * gFree;
}
`;

/** warn when a hook this layer relies on is gone from the shader (a renamed line upstream would otherwise fail silently) */
function skPatch(src: string, from: string, to: string) {
  if (!src.includes(from)) console.warn(`[hand-real] skin patch not found: ${from.slice(0, 60)}`);
  return src.replace(from, to);
}

/** layer the real skin over ay-hand's detail skin material (see SkinLook). Call before the other patches and before compile. */
function applyRealSkin(mat: THREE.MeshPhysicalMaterial, u: SkinUniforms) {
  // the nails' gloss is a clear coat on the unbumped surface; the skin itself gets none (see the fragment patch)
  mat.clearcoat = 1;
  mat.clearcoatRoughness = 0.14;
  const inner = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    inner.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = skPatch(v, '#include <common>', '#include <common>\nvarying vec3 vBindN;');
    v = skPatch(v, '#include <begin_vertex>', '#include <begin_vertex>\nvBindN = normal;');
    // gFree joins ay-hand's globals, and the bump takes the relief as it is (it is already in world units). Both lines
    // are rewritten so that a film's older patch of them (No. 11's own nails and its x10 bump) finds nothing and can't double up.
    f = skPatch(f, 'float gNail; float gCrease; float gH; vec3 gTint; float gRough;', 'float gCrease, gH, gRough, gFree, gNail; vec3 gTint;');
    f = skPatch(f, 'normal = bumpN(normal, -vViewPosition, gH);', 'normal = bumpN( normal, - vViewPosition, gH );');
    f = skPatch(f, 'void skinLayer(){', `${SK_PARS}\nvoid skinLayer(){`);
    f = skPatch(f, 'skinLayer();', 'skinLayerR();');
    f = skPatch(f, '#include <normal_fragment_maps>', 'skSmoothN = normal;\n#include <normal_fragment_maps>');
    // the nail's coat only on the nail
    f = skPatch(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= gNail * uSkB.z;');
    // scatter: the wrap follows the part's curvature, and red sees a smoother surface than blue
    f = skPatch(
      f,
      'vec3 wrapNL = clamp( ( vec3( nl ) + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );',
      /* glsl */ `wrapW *= skCurv * uSkC.y;
              float nlS = dot( skSmoothN, directLight.direction );
              vec3 wrapNL = clamp( ( mix( vec3( nl ), vec3( nlS ), vec3( 0.75, 0.4, 0.12 ) * min( uSkC.y, 1.0 ) ) + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );`,
    );
    // through: light on the far side comes out red, whatever the view
    f = skPatch(
      f,
      'float back = pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 3.0 );',
      'float back = uSkC.z * ( pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 3.0 ) + 0.1 * saturate( 0.15 - 0.85 * nlS ) );',
    );
    // folds don't shine, and less light gets into them
    f = skPatch(
      f,
      'reflectedLight.directSpecular *= mix(1.0, vAO, 0.7);',
      'reflectedLight.directSpecular *= mix(1.0, vAO, 0.7) * (1.0 - 0.85 * gCav);\n        reflectedLight.indirectSpecular *= 1.0 - 0.85 * gCav;\n        reflectedLight.directDiffuse *= 1.0 - 0.2 * gCav;\n        reflectedLight.indirectDiffuse *= 1.0 - 0.35 * gCav;',
    );
    sh.vertexShader = v;
    sh.fragmentShader = f;
  };
}

// ---------------------------------------------------------------- the looks
export interface HandLook {
  /** skin colour (sRGB) */
  skin: number;
  /** the veins on the back (0..1) */
  veins: number;
  env: number;
  /** light through the flesh, for a darker skin than the default's: the back light's tint and the wrap past the terminator */
  subsurface?: { back: [number, number, number]; wrap: [number, number, number] };
  /** gold bands on the proximal bones: digit, share along the bone, thickness */
  rings?: { digit: number; bone?: number; at: number; tube: number; signet?: boolean }[];
}
export const HAND_LOOKS = {
  operator: { skin: 0xd2a488, veins: 0.6, env: 0.25 },
  phone: { skin: 0xd3a78c, veins: 0.45, env: 0.2 },
  /** the ape-god, No. 02's player: warm bronze-brown, four big gold rings (index with a signet, ring, pinky, thumb), the same
   *  places and sizes as ever (they ride the bones, so they never slide) */
  player: {
    skin: 0x56301e,
    veins: 0.5,
    env: 0.1,
    subsurface: { back: [0.2, 0.1, 0.05], wrap: [0.3, 0.18, 0.12] },
    rings: [
      { digit: 0, at: 0.42, tube: 0.0029, signet: true },
      { digit: 2, at: 0.38, tube: 0.00224 },
      { digit: 3, at: 0.38, tube: 0.00224 },
      { digit: 4, bone: 1, at: 0.45, tube: 0.00313 },
    ],
  },
} satisfies Record<string, HandLook>;

/** a point on the palm's surface (its palm side) at (x along the palm, z across it), hand frame: the palm never deforms, so any pose */
export function palmSurface(x: number, z: number) {
  const f = realField(BIND_POSE()).sdf;
  const p = new THREE.Vector3(x, 0, z);
  for (let k = 0; k < 120 && f(p.x, p.y, p.z) < 0; k++) p.y -= 0.0004;
  return p;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
/** the shared bind mesh (about a second, once per page and per thumb) */
function bindGeometry(cell: number, thumb?: ThumbShape) {
  const key = thumb ? JSON.stringify(thumb) : '';
  let g = geoCache.get(key);
  if (!g) {
    g = buildRealGeometry(cell, thumb);
    geoCache.set(key, g);
  }
  return g;
}

/** the mesh in BIND_POSE, skin weights baked (a stand-alone build, for rigs of their own and for workers) */
export function buildRealGeometry(cell = 0.00075, thumb?: ThumbShape) {
  const P = BIND_POSE();
  const field = realField(P, { thumb });
  const g = buildHandGeometry(P, field, { cell });
  bakeWeights(g, field, thumb);
  // the forearm's skin is the palm's (the shader branches on the part: a seam showed across the wrist)
  const ids = g.getAttribute('aIds') as THREE.BufferAttribute;
  for (let i = 0; i < ids.count; i++) if (ids.getX(i) < 0.5) ids.setX(i, 1);
  g.computeBoundingSphere();
  return g;
}

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
/** how much of the room the gold rings reflect */
const RING_ENV = 0.55;

export class RealHand {
  /** the hand's root: place it (rigid + a uniform scale) */
  readonly group = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  frames: THREE.Matrix4[];
  private readonly bind: THREE.Matrix4[];
  private readonly deltas = Array.from({ length: NBONES }, () => new THREE.Matrix4());
  /** lights only this hand sees (world direction toward the light, colour × intensity): a film's rig can light it without touching anything else */
  readonly lights = { uHLDir: { value: Array.from({ length: 3 }, () => new THREE.Vector3(0, 1, 0)) }, uHLCol: { value: Array.from({ length: 3 }, () => new THREE.Color(0, 0, 0)) }, uHLScene: { value: 1 }, uHLEnv: { value: 1 } };
  /** the dual quaternions (hand frame), for a material of your own (see No. 10's ghost hand) */
  readonly dq = { uDQr: { value: Array.from({ length: NBONES }, () => new THREE.Vector4(0, 0, 0, 1)) }, uDQd: { value: Array.from({ length: NBONES }, () => new THREE.Vector4()) } };
  /** the real skin's uniforms, when it is on (see skinUniforms; a film can animate them) */
  readonly skin?: SkinUniforms;

  private constructor(geo: THREE.BufferGeometry, look: HandLook, env?: THREE.Texture | null, skin?: boolean | SkinLook) {
    this.mat = skinMaterial({ color: look.skin, detail: true });
    if (env) this.mat.envMap = env;
    this.mat.envMapIntensity = look.env;
    this.mat.userData.uniforms.uVeins.value = look.veins;
    if (skin) {
      this.skin = skinUniforms(look, skin === true ? {} : skin);
      applyRealSkin(this.mat, this.skin);
    }
    if (look.subsurface) {
      const inner = this.mat.onBeforeCompile;
      const { back, wrap } = look.subsurface;
      this.mat.onBeforeCompile = (sh, r) => {
        inner.call(this.mat, sh, r);
        sh.fragmentShader = sh.fragmentShader
          .replace('vec3 wrapW = vec3( 0.42, 0.19, 0.11 );', `vec3 wrapW = vec3( ${wrap.map((v) => v.toFixed(3)).join(', ')} );`)
          .replace('skinThin * vec3( 0.55, 0.12, 0.05 ) * material.diffuseContribution', `skinThin * vec3( ${back.map((v) => v.toFixed(3)).join(', ')} ) * material.diffuseContribution`);
      };
    }
    applyDQS(this.mat, this.dq);
    applyHandLights(this.mat, this.lights);
    const key = this.mat.customProgramCacheKey?.bind(this.mat);
    this.mat.customProgramCacheKey = () => `${key?.() ?? ''}-rh1${look.subsurface ? 's' : ''}${skin ? '-rs1' : ''}`;
    const P = BIND_POSE();
    this.bind = boneFrames(P);
    this.frames = this.bind;
    this.bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      this.group.add(b);
      return b;
    });
    this.bones.forEach((b, i) => b.matrix.copy(this.bind[i]));
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
    this.group.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones), this.mesh.matrixWorld);
    // the real skin's relief is in metres of the hand: scale it with the hand's size in the world
    const sk = this.skin;
    if (sk) this.mesh.onBeforeRender = () => { sk.uSkC.value.w = Math.cbrt(Math.abs(this.group.matrixWorld.determinant())); };
    // the web of the thumb (ay-hand's detail shader warms it), from the bind pose
    const u = this.mat.userData.uniforms;
    u.uWeb0.value.set(0, 0, 0).applyMatrix4(this.bind[boneOf(4, 1)]);
    u.uWeb1.value.set(0.03, -0.002, -0.022);
    for (const r of look.rings ?? []) this.addRing(r);
  }

  /** skin: true (or a SkinLook of your own values) switches on the real skin: nails, folds, palm lines, relief, light through thin flesh. Off by default. */
  static async create(o: { look?: keyof typeof HAND_LOOKS | HandLook; env?: THREE.Texture | null; cell?: number; thumb?: ThumbShape; skin?: boolean | SkinLook } = {}) {
    return RealHand.make(o);
  }

  /** the same, synchronously (the first call meshes: about a second) */
  static make(o: { look?: keyof typeof HAND_LOOKS | HandLook; env?: THREE.Texture | null; cell?: number; thumb?: ThumbShape; skin?: boolean | SkinLook } = {}) {
    const look = typeof o.look === 'string' ? HAND_LOOKS[o.look] : (o.look ?? HAND_LOOKS.operator);
    return new RealHand(bindGeometry(o.cell ?? 0.00075, o.thumb), look, o.env, o.skin);
  }

  private addRing(r: NonNullable<HandLook['rings']>[number]) {
    const D = ANATOMY.digits[r.digit];
    const k = r.bone ?? 0;
    const rb = D.r[k] + (D.r[k + 1] - D.r[k]) * r.at;
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xd19a42, metalness: 1, roughness: 0.3, envMap: this.mat.envMap, envMapIntensity: RING_ENV });
    const thumb = r.digit === 4 ? 0.9 : 1;
    // a round gold band hugging the finger's oval section: X along the bone, the tube half sunk in the flesh
    const band = new THREE.Mesh(new THREE.TorusGeometry(1, r.tube / rb, 16, 72), gold);
    band.rotation.y = Math.PI / 2;
    const hw = rb * PROFILE.width * D.width * thumb, hd = rb * PROFILE.dorsal * thumb;
    band.scale.set(hw + r.tube * 0.12, hd + r.tube * 0.12, rb);
    band.position.x = D.len[k] * r.at;
    const b = this.bones[boneOf(r.digit, k)];
    b.add(band);
    if (r.signet) {
      // the signet: a tall round seal of gold on the back of the finger, its flat face pale and polished, a fine ring cut in it
      const y = hd + 0.0034;
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0062, 40), gold);
      seal.position.set(D.len[k] * r.at, y, 0);
      b.add(seal);
      const faceMat = new THREE.MeshPhysicalMaterial({ color: 0xdcc48c, metalness: 1, roughness: 0.32, envMap: this.mat.envMap, envMapIntensity: RING_ENV * 0.8 });
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.0062, 40), faceMat);
      face.rotation.x = -Math.PI / 2;
      face.position.set(D.len[k] * r.at, y + 0.00315, 0);
      b.add(face);
      const cut = new THREE.Mesh(new THREE.RingGeometry(0.0034, 0.0039, 40), new THREE.MeshStandardMaterial({ color: 0x5a3c14, metalness: 0.6, roughness: 0.6 }));
      cut.rotation.x = -Math.PI / 2;
      cut.position.set(D.len[k] * r.at, y + 0.00325, 0);
      b.add(cut);
    }
  }

  /** how much of the scene's lights (and, optionally, its environment) this hand takes (0..1): a set lit for its props can be far too hot for skin */
  sceneLight(k: number, env = 1) {
    this.lights.uHLScene.value = k;
    this.lights.uHLEnv.value = env;
  }

  /** set one of the hand's own lights (i 0..2; dir toward the light, world) */
  light(i: number, dir: THREE.Vector3Like, r: number, g: number, b: number) {
    this.lights.uHLDir.value[i].set(dir.x, dir.y, dir.z).normalize();
    this.lights.uHLCol.value[i].setRGB(r, g, b, THREE.LinearSRGBColorSpace);
  }

  /** pose the hand (pure; call every sub-frame) */
  setPose(P: HandPose) {
    const F = boneFrames(P);
    this.frames = F;
    skinDeltas(this.bind, F, this.deltas);
    const q = new THREE.Quaternion(), t = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < NBONES; i++) {
      this.bones[i].matrix.copy(F[i]);
      this.bones[i].matrixWorldNeedsUpdate = true;
      this.deltas[i].decompose(t, q, s);
      this.dq.uDQr.value[i].set(q.x, q.y, q.z, q.w);
      // dual part: 0.5 · (t, 0) · q
      this.dq.uDQd.value[i].set(0.5 * (t.x * q.w + t.y * q.z - t.z * q.y), 0.5 * (-t.x * q.z + t.y * q.w + t.z * q.x), 0.5 * (t.x * q.y - t.y * q.x + t.z * q.w), -0.5 * (t.x * q.x + t.y * q.y + t.z * q.z));
    }
    if (this.skin) {
      // how far each joint is bent, for the folds over it (they stretch flat) and the knuckles' colour
      const fx = this.skin.uSkFlex.value;
      for (let d = 0; d < 4; d++) for (let k = 0; k < 3; k++) fx[k * 5 + d] = clamp(P.fingers[d].flex[k] / 1.2, 0, 1);
      fx[4] = clamp(P.thumb.flex0 / 0.6, 0, 1);
      fx[9] = clamp(P.thumb.flex[0] / 0.9, 0, 1);
      fx[14] = clamp(P.thumb.flex[1] / 1.0, 0, 1);
    }
    this.group.updateMatrixWorld(true);
  }

  /** a digit's pad: its surface on the palm side, most of the way along the end bone (hand frame; for a pose's frames, or the last) */
  pad(d: number, frames = this.frames, along = 0.62, out = new THREE.Vector3()) {
    const D = ANATOMY.digits[d];
    return out.set(D.len[2] * along, -D.r[3] * 1.02, 0).applyMatrix4(frames[boneOf(d, 2)]);
  }

  /** the very end of a digit (hand frame) */
  tip(d: number, frames = this.frames, out = new THREE.Vector3()) {
    const D = ANATOMY.digits[d];
    return out.set(D.len[2], -D.r[3] * 0.1, 0).applyMatrix4(frames[boneOf(d, 2)]);
  }

  /** collision spheres (world), a hair inside the skin, for kit/contact's probe */
  spheres(): Sphere[] {
    const out: Sphere[] = [];
    const M = this.group.matrixWorld;
    const sc = new THREE.Vector3().setFromMatrixScale(M).x;
    for (let d = 0; d < 5; d++) {
      const D = ANATOMY.digits[d];
      for (let k = 0; k < 3; k++) {
        if (d === 4 && k === 0) continue;
        const f = this.frames[boneOf(d, k)];
        for (let j = 0; j < 3; j++) {
          const u = (j + 0.5) / 3;
          const r = (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85;
          // (the end bone's last sphere stays inside the rounded tip)
          const x = k === 2 ? Math.min(D.len[k] * u, D.len[k] - r) : D.len[k] * u;
          out.push({ c: new THREE.Vector3(x, 0, 0).applyMatrix4(f).applyMatrix4(M), r: r * sc, part: `${DIGITS[d]}.${k}` });
        }
      }
    }
    for (const [x, z] of [
      [0.03, -0.02],
      [0.03, 0.015],
      [0.06, -0.02],
      [0.06, 0.015],
    ])
      out.push({ c: new THREE.Vector3(x, -0.002, z).applyMatrix4(M), r: 0.016 * sc, part: 'palm' });
    return out;
  }
}

export { clonePose, ANATOMY };
export type { HandPose, V3 };

// ---------------------------------------------------------------- the sleeves
export interface SleeveOpts {
  /** where the cuff's edge sits along the forearm (m from the wrist) and how long the sleeve runs on */
  at: number;
  len: number;
  /** the section at the cuff (half depth, half width) and at the far end (m): a shirt closes round the wrist */
  r0: [number, number];
  r1: [number, number];
  color: THREE.ColorRepresentation;
  rough: number;
  /** cloth sheen (velvet high, cotton low) */
  sheen?: number;
  sheenColor?: THREE.ColorRepresentation;
  /** folds: how deep (share of the radius), how many round the arm, how long along it (m) */
  folds?: { k: number; n: number; pitch: number };
  /** the cuff band: length along the arm (m), how proud of the sleeve (m), its colour; `gold` weaves it in gold thread */
  band?: { len: number; proud: number; color?: THREE.ColorRepresentation; gold?: boolean; rough?: number };
  /** a shirt button on the band's back */
  button?: boolean;
  env?: THREE.Texture | null;
  envAmt?: number;
}

/** a woven gold band's colour and bump (a repeat of the embroidery) */
function goldWeave() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b4a18';
  g.fillRect(0, 0, 512, 128);
  g.lineCap = 'round';
  for (let x = -32; x < 544; x += 32) {
    g.strokeStyle = '#e8bd62';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x, 18);
    g.lineTo(x + 16, 64);
    g.lineTo(x, 110);
    g.moveTo(x + 32, 18);
    g.lineTo(x + 16, 64);
    g.lineTo(x + 32, 110);
    g.stroke();
    g.fillStyle = '#f4d68a';
    g.beginPath();
    g.arc(x + 16, 64, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f0cd7c';
  g.fillRect(0, 2, 512, 10);
  g.fillRect(0, 116, 512, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** a sleeve on a forearm bone (X toward the elbow): one tube with soft folds, a cuff band. Add it to hand.bones[0]. */
export function handSleeve(o: SleeveOpts) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshPhysicalMaterial({
    color: o.color,
    roughness: o.rough,
    metalness: 0,
    sheen: o.sheen ?? 0.2,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(o.sheenColor ?? o.color),
    envMapIntensity: o.envAmt ?? 0.2,
    side: THREE.DoubleSide,
  });
  if (o.env) cloth.envMap = o.env;
  const NA = 96, NL = 70;
  const pos: number[] = [], idx: number[] = [];
  const F = o.folds;
  const crest = (x: number) => Math.pow(Math.abs(Math.sin(x * Math.PI)), 0.6);
  const bandLen = o.band?.len ?? 0;
  for (let j = 0; j <= NL; j++) {
    const s = j / NL;
    const L = s * o.len;
    const x = o.at + L;
    const flare = minJerkL(clamp(s / 0.4, 0, 1));
    const ry = o.r0[0] + (o.r1[0] - o.r0[0]) * flare;
    const rz = o.r0[1] + (o.r1[1] - o.r0[1]) * flare;
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      let k = 1;
      if (F) {
        const env = clamp((L - bandLen * 0.8) / 0.03, 0, 1);
        const under = 0.5 - 0.5 * Math.cos(a);
        k += F.k * env * (0.45 + 0.55 * under) * (crest(L / F.pitch + 0.3 * Math.sin(a + 1.3) + 0.12 * Math.sin(2 * a + 0.5)) - 0.55);
        k += F.k * 0.6 * env * Math.exp(-L / 0.09) * (crest((a * F.n) / (Math.PI * 2) + 0.15 * Math.sin(3 * a + 1.1)) - 0.5);
      }
      pos.push(x, ry * k * Math.cos(a), rz * k * Math.sin(a));
    }
  }
  for (let j = 0; j < NL; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tube = new THREE.Mesh(geo, cloth);
  tube.castShadow = tube.receiveShadow = true;
  g.add(tube);
  if (o.band) {
    const B = o.band;
    const weave = B.gold ? goldWeave() : null;
    const bandMat = new THREE.MeshPhysicalMaterial({
      color: B.gold ? 0xc89a50 : (B.color ?? o.color),
      map: weave,
      roughness: B.rough ?? (B.gold ? 0.42 : o.rough),
      metalness: B.gold ? 0.85 : 0,
      envMapIntensity: B.gold ? 0.5 : (o.envAmt ?? 0.2),
      side: THREE.DoubleSide,
    });
    if (o.env) bandMat.envMap = o.env;
    const NB = 96, NS = 10;
    const bp: number[] = [], bu: number[] = [], bi: number[] = [];
    const prof = (s: number) => {
      // a rounded band: out from the skin at the lip, along, back in
      const e = Math.min(s, 1 - s) / 0.12;
      return B.proud * Math.sqrt(clamp(e, 0, 1));
    };
    for (let j = 0; j <= NS; j++) {
      const s = j / NS;
      const x = o.at - 0.002 + B.len * s;
      for (let i = 0; i <= NB; i++) {
        const a = (i / NB) * Math.PI * 2;
        const u = 1 + prof(s) / o.r0[0];
        bp.push(x, o.r0[0] * u * Math.cos(a), o.r0[1] * u * Math.sin(a));
        bu.push((i / NB) * 8, s);
      }
    }
    for (let j = 0; j < NS; j++)
      for (let i = 0; i < NB; i++) {
        const a = j * (NB + 1) + i, b = a + 1, c = a + NB + 1, d = c + 1;
        bi.push(a, c, b, b, c, d);
      }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(bu, 2));
    bg.setIndex(bi);
    bg.computeVertexNormals();
    const band = new THREE.Mesh(bg, bandMat);
    band.castShadow = band.receiveShadow = true;
    g.add(band);
    if (o.button) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.0016, 24), new THREE.MeshPhysicalMaterial({ color: 0xece6d8, roughness: 0.35, envMapIntensity: 0.4 }));
      b.position.set(o.at + B.len * 0.5, o.r0[0] * Math.cos(0.5) + B.proud, o.r0[1] * Math.sin(0.5));
      b.lookAt(0, 0, 0);
      g.add(b);
    }
  }
  return g;
}
const minJerkL = (u: number) => u * u * u * (10 + u * (-15 + 6 * u));
