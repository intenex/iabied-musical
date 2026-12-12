import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { ANATOMY, boneFrames, boneOf, clonePose, restPose, solveGrip, type HandPose } from './ay-hand.ts';
import { RealHand, realField, BIND_POSE, type ThumbShape } from './hand-real.ts';
import type { MnPhone, ThumbState } from './mn-phone.ts';

/**
 * THE HAND (No. 11 "Sable-Mini"; part of heroes/mn-phone.ts): your right hand holding the phone, the way a hand holds one. The
 * real hand (heroes/hand-real.ts) with this film's slim thumb. It comes up from below: the fingers cross the phone's back on a
 * diagonal and their tips come round the left edge, below the glass; the thumb's base sits off the lower right corner, and the
 * thumb rises across the glass on a diagonal, arched, nail out, and touches with its pad. A small IK poses it every sub-frame so
 * the middle of the tip's round end lands over a screen point (UI points) at a given lift. Beside the phone it lies relaxed.
 * The grip shifts slowly toward where the thumb has been working (GRIP.reach), never per key.
 *
 * Used through MnPhone (phone.update(t, { thumb: { x, y, lift } })); callers don't touch this file. The constants are at the top
 * (GRIP). Look-dev: ?mnshot=hand-*&mnthumbat=x,y,lift&mnhandlit (tools/handqa/views-11.mts); by numbers: tools/handqa/grip-11.mts,
 * taps-11.mts.
 */

/** the grip: the hand's frame in the phone's frame (metres; the hand is scaled ×10 into world units) */
/** sweep 10 round 3, the thumb in close-up (the critic: "one colour and one roughness: no creases at the joint", "no
 *  nail reads", "no screen light on its underside"): a little more of what the skin already has, never new lines: the
 *  joint's soft folds (GRIP.wrinkle), the nail's plate, a shade paler than the skin, and the fold round it (GRIP.nail.lift: applied after the skin's shoulder, which pressed the plate's own gain flat; .rim), the screen's light
 *  on the side of the thumb that faces the glass (GRIP.light.key.k). `?mnthumb=old` on the URL shows the values before */
const CLOSE_OLD = typeof location !== 'undefined' && location.search.includes('mnthumb=old');
export const GRIP = {
  /** hand X (fingers), Y (back of the hand) in the phone's frame; Z = X × Y (thumb toward -Z). The fingers cross the back on a
   *  diagonal, the palm leaning back from the phone toward the wrist */
  X: new THREE.Vector3(-0.55, 0.835, 0.16),
  Y: new THREE.Vector3(0.0, 0.0, -1.0),
  /** the wrist joint (hand origin) in the phone's frame: below the phone and to its right, so the thumb's base sits off the
   *  phone's lower right corner and the thumb crosses the glass on a rising diagonal (it was level with the keys, and the
   *  thumb lay flat across them, fully stretched) */
  wrist: new THREE.Vector3(0.04765, -0.112, -0.027),
  /** the thumb's rest when no thumb target is given (UI points, lift mm): its pad on the phone's right rim near the lower
   *  corner, as a holding thumb lies (sweep 9: it stood in the air beside the phone, touching nothing). Sections pass this */
  rest: { x: 401, y: 640, lift: -2.6 },
  /** the hand's size (1 = the 19 cm hand) */
  size: 0.92,
  /** this film's thumb (hand-real's ThumbShape): slim enough that its pad covers one and a half to two keys of this phone, its
   *  joint two and a half, in close-up */
  thumb: { width: 0.88, depth: 0.88, taper: 1.0, tipCap: 1.4, meta: 0.6, thenar: 0.74, finger: 0.88, spatula: 0.08, nailFlat: 0.12, ipBlend: 0.0042, thenarEnd: 0.98, thenarTip: 0.72 } as ThumbShape,
  /** how strongly the IK keeps the nail facing out of the glass, not rolled onto the thumb's side (mm of position error per unit) */
  padFace: 24,
  /** how far the end bone pitches into the glass at a tap (rad; a thumb meets glass with the pad near its tip, the joint above it), and how hard the IK holds that */
  pitch: 0.4,
  pitchK: 7,
  /** beside the phone the thumb is at ease: the nail turned out from the phone by this much (the end bone's side axis, out of the glass), so it curls in the plane of the glass round the phone's edge */
  restRoll: -0.55,
  /** the point of the thumb that lands over the target, along the end bone (share of its length): see PAD */
  aim: 0.92,
  /** the share of the thumb's residual the hand takes up by sliding along the phone */
  slide: 1,
  /** the hand shifts its grip slowly toward where the thumb is working (ThumbState.base), as a hand does: when the target lies
   *  beyond `far` of the thumb's base it creeps after it, within `near` it backs off by `back` of the difference, so the thumb
   *  stays long and doesn't hook over keys next to its own base (m); `soft` rounds both off */
  reach: { near: 0.072, far: 0.082, back: 1.0, soft: 0.004 },
  /** for a target far up the screen the hand slides UP the phone, not up and left (sweep 9: reaching the late banner the
   *  hand slid 17 mm left and two fingers stood off the phone's left edge, tips in the air): when the reach runs this
   *  steeply (the share of its length that is up the screen, from..to) the hand's leftward slide stops at `left` (m) */
  upward: { from: 0.75, to: 0.9, left: 0.006 },
  /** the natural twist at the thumb's first far joint (rad): only a little (the MCP is a hinge; the roll comes from the metacarpal) */
  twist0: -0.5,
  /** THE HAND'S LIGHT (sweep 10: the skin lit by this room, not evenly; `?mnhandlight=0` shows the old even light).
   *  Three sources, as a phone in a dark bedroom has them:
   *    key    the screen is the key: skin turned toward the glass takes the screen's colour (`tint` pushes it to the
   *           film's lilac), `k` × the screen's brightness. `wrap` is how far it comes round toward the side that
   *           faces you (0 = only skin facing the glass, 1 = all the way to the top of the thumb), `fall` the height
   *           over the glass at which it has halved (world units, 10 cm), `reach` the same beyond the screen's edge,
   *           `own` how much of the light's own colour the skin keeps (0 = all of it takes the skin's colour)
   *    rim    the window's streetlight from behind the phone, on the skin's far edges: its colour and its strength
   *           `k` (night only: it fades out by day); `reach` is how far from the phone it has halved (world units),
   *           so the wrist and the forearm stay in the dark (lit, they read as a strap behind the phone: 177 s). It is
   *           drawn in the skin's shader, on top of the cool rim lamp (GRIP.rimLight), which also lights the phone's
   *           band and so stays as it was
   *    fill   what is left of the even light: `room` × GRIP.room's colour. Lower = deeper shadow between the key and
   *           the rim. (GRIP.face's bounce also lights the phone's band: it stays as it was)
   *  and the skin's shoulder: above `knee` (linear) the skin's light rolls off toward GRIP.skinMax instead of clipping
   *  flat at it (the clip was why the lit half of the thumb read as one flat tone) */
  light: {
    key: { k: CLOSE_OLD ? 14 : 19, tint: [0.84, 0.78, 1.0] as [number, number, number], wrap: 0.65, fall: 0.6, reach: 0.35, own: 0.35 },
    rim: { night: [1.0, 0.6, 0.32] as [number, number, number], k: 0.5, reach: 0.3 },
    fill: { room: 0.45 },
    knee: 0.13,
  },
  /** the brightest the skin may get (linear), before bloom: a lit thumb never outshines the screen's mid-greys.
   *  (Sweep 10: 0.26 as a hard clip -> 0.3 as the top of a soft shoulder that starts at GRIP.light.knee) */
  skinMax: 0.3,
  /** how far forward the fingertips may come round the left edge (phone z, m): mid-band keeps them off the glass and out of front views */
  tipStop: 0.002,
  /** the skin relief's strength (creases, nail folds, knuckle wrinkles, pores): 1 = as authored */
  bump: 0.8,
  /** the thumb's nail: where it starts along the end bone (share of the bone's length before the tip's cap), and its half-width in shares of the section's half-width */
  nail: { start: 0.64, width: 0.82, fold: 0.3, bed: [1.16, 0.88, 0.86] as [number, number, number], lunula: 0.85, free: 0.85, gloss: 0.1, rim: CLOSE_OLD ? 0.4 : 0.56, plate: 1.22, lift: CLOSE_OLD ? 1.0 : 1.17, edgeGlow: 2.2 },
  /** the far joints' wrinkles: their depth and their tint, as shares of what ay-hand authored (in close-up they read as red scratches at full depth) */
  wrinkle: CLOSE_OLD ? { depth: 0.22, tint: 0.2 } : { depth: 0.34, tint: 0.3 },
  /** the skin's saturation under the screen's light (1 = as lit) */
  skinSat: 0.82,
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
  screenShade: { z0: -0.004, z1: 0.005, floor: 0.3, dayFloor: 0.8 },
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
  /** the thumb's two far joints stay coupled: IP = MCP × `ipOfMcp` + `ip0` (rad), held by the IK this hard */
  ipOfMcp: 0.9,
  ip0: 0.3,
  coupleK: 6,
  /** the press: as the pad meets the glass (its lift under `from` mm) it presses `mm` into it (the flesh flattens on the
   *  glass: `flat` is the depth band, mm, in which skin under the glass is pushed back onto it) and the end joint flexes
   *  `ip` rad more, as a thumb's does when it pushes */
  press: { mm: 1.0, from: 1.6, ip: 0.24, flat: 2.4 },
  /** a joint's axis stays this far (m) over the glass, so no part of the thumb presses into the screen but its pad */
  clear: { mcp: 0.0102, ip: 0.0088 },
  /** the room's faint light on the back of the hand (it alone sees it): direction from the phone (x right, y up the screen,
   *  z out of the glass), colour; on top of the screen's bounce (`face`), so the skin always reads as skin */
  room: { dir: [0.35, 0.55, 0.75] as [number, number, number], col: [0.62, 0.56, 0.54] as [number, number, number] },
  /** the IK's natural thumb (flex0, swing, roll, MCP, IP) */
  q0: [0.42, 0.05, -1.15, 0.3, 0.32],
  skin: 0xc99a82,
  /** the four fingers (index, middle, ring, pinky): yaw at the knuckle (+ toward the thumb) and flex at the knuckle,
   *  middle and end joints (rad): a soft cascade across the phone's back, the tips curling round its left edge
   *  (sweep 9: the middle, ring and little fingers swing further up the phone, yaw 0.22-0.3: at 0.05-0.1 their tips stood
   *  10-17 mm past the left edge, in the air beside the phone; now they end at the band, grip-probe.ts). The grip
   *  solve then closes only the END joint, from `close` short of the given flex, until the pad meets the phone */
  fingers: [
    { yaw: 0.0, flex: [-0.14, 0.14, 0.3] },
    { yaw: 0.22, flex: [-0.16, 0.06, 0.6] },
    { yaw: 0.3, flex: [-0.17, 0.05, 0.6] },
    { yaw: 0.3, flex: [-0.15, 0.05, 0.6] },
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
  return new THREE.Matrix4().makeBasis(X.multiplyScalar(GRIP.size), Y.multiplyScalar(GRIP.size), Z.multiplyScalar(GRIP.size)).setPosition(GRIP.wrist);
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
  // the forearm comes up from below: the wrist a little over toward the thumb, as it is holding a phone up to read
  P0.armDir = [-0.92, -0.14, 0.36];
  const P = solveGrip(P0, inHand(gripSDF), { press: 0.0006, speeds: [0, 0, 1] });
  // the thumb is meshed hovering clear of the glass (so the phone never carves it flat), then posed live by the IK
  const s = thumbIK(handBasis(), GRIP.bindThumb.x, GRIP.bindThumb.y, GRIP.bindThumb.lift);
  P.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]], twist: s.q[5] };
  return P;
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
/** the distal thumb bone frame for q (the same maths as ay-hand's boneFrames), and the two joints on the way */
function thumbDistal(q: number[], out = new THREE.Matrix4(), mcp?: THREE.Vector3, ip?: THREE.Vector3) {
  out.copy(THUMB_BASE).multiply(rot(AY, q[1])).multiply(rot(AX, q[2])).multiply(rot(AZ, -q[0]));
  out.multiply(_r.makeTranslation(TD.len[0], 0, 0));
  if (mcp) mcp.setFromMatrixPosition(out);
  if (q[5]) out.multiply(rot(AX, q[5]));
  out.multiply(rot(AZ, -q[3]));
  out.multiply(_r.makeTranslation(TD.len[1], 0, 0));
  if (ip) ip.setFromMatrixPosition(out);
  out.multiply(rot(AZ, -q[4]));
  return out;
}
/**
 * Where the thumb meets the glass, in the end bone's frame, both on this thumb's own skin:
 *   low   the point that first meets a glass the bone is pitched into by GRIP.pitch: its height is the lift, so `lift` is true mm
 *   aim   the point that lands over the target (GRIP.aim along the bone): the middle of the tip's round end, so the thumb's end
 *         covers the target and stops a little past its centre (the pad's middle landed there, and the end stood a key too high)
 */
const PAD = (() => {
  const f = realField(BIND_POSE(), { thumb: GRIP.thumb });
  const F = f.frames[boneOf(4, 2)];
  const L = TD.len[2];
  const p = new THREE.Vector3();
  const skinY = (x: number) => {
    let y = 0;
    for (let k = 0; k < 120; k++) {
      p.set(x, y - 0.0001, 0).applyMatrix4(F);
      if (f.boneDist(boneOf(4, 2), p.x, p.y, p.z) > 0) break;
      y -= 0.0001;
    }
    return y;
  };
  const dx = Math.sin(GRIP.pitch), dy = -Math.cos(GRIP.pitch);
  let low = [L * 0.7, -TD.r[3] * 0.7], bestH = -1e9;
  for (let i = 0; i <= 40; i++) {
    const x = L * (0.4 + (0.6 * i) / 40);
    const y = skinY(x);
    const h = x * dx + y * dy;
    if (h > bestH) {
      bestH = h;
      low = [x, y];
    }
  }
  const ax = L * GRIP.aim;
  return { low, aim: [ax, skinY(ax)] };
})();
const _F = new THREE.Matrix4();
const _pl = new THREE.Vector3();
function padOf(q: number[], H: THREE.Matrix4, outP: THREE.Vector3, outN: THREE.Vector3) {
  thumbDistal(q, _F).premultiply(H);
  outP.set(PAD.aim[0], PAD.aim[1], 0).applyMatrix4(_F);
  outP.z = _pl.set(PAD.low[0], PAD.low[1], 0).applyMatrix4(_F).z;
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
 * The thumb IK: the CMC's flexion (sweeps the thumb across the screen), its swing (toward / away from the glass), the MCP and
 * the IP (coupled: GRIP.ipOfMcp), the metacarpal's roll (keeps the nail facing out) and a little twist at the MCP.
 * Levenberg-Marquardt from GRIP.q0, a pure function of the target. Besides reaching the point, it holds the end bone pitched
 * into the glass (GRIP.pitch) with the nail out, and both far joints above the glass (GRIP.clear), so the thumb arches over
 * the screen and touches it only with its pad. T in the phone's frame (metres); H maps hand -> phone.
 */
const fullQ = (p: number[]) => [p[0], p[1], p[3], p[2], p[4], p[5]];
const GLASS_Z = 0.00395;
const EDGE_X = 0.0332;
export function solveThumbIK(T: THREE.Vector3, H: THREE.Matrix4, press = 0) {
  // flex0, swing, mcp, roll, ip, twist
  const q0 = [GRIP.q0[0], GRIP.q0[1], GRIP.q0[3], GRIP.q0[2], GRIP.q0[4], GRIP.twist0];
  const lo = [-0.6, -1.3, -0.25, -2.2, -0.12, -0.8];
  const hi = [1.15, 1.4, 1.1, 0.3, 1.3, 0.2];
  const q = [...q0];
  // the end bone pitches into the glass only over the glass: beside the phone the thumb lies relaxed
  const pitchOn = THREE.MathUtils.smoothstep(EDGE_X + 0.004 - T.x, 0, 0.008);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const mcp = new THREE.Vector3();
  const ip = new THREE.Vector3();
  const res = (qq: number[]) => {
    const f = fullQ(qq);
    padOf(f, H, p, n);
    const e = _F.elements;
    // (the end bone's axis and its side, in the phone's frame)
    const len = Math.hypot(e[0], e[1], e[2]);
    const ax = e[2] / len, sd = e[10] / len;
    thumbDistal(f, _F, mcp, ip);
    mcp.applyMatrix4(H);
    ip.applyMatrix4(H);
    // a joint only has to clear the glass while it is over the glass
    const over = (x: number) => THREE.MathUtils.smoothstep(EDGE_X + 0.012 - x, 0, 0.012);
    const under = (v: THREE.Vector3, c: number) => Math.max(0, GLASS_Z + c - v.z) * over(v.x) * 1000;
    return [
      (p.x - T.x) * 1000, (p.y - T.y) * 1000, (p.z - T.z) * 1000,
      GRIP.padFace * (0.3 + 0.7 * pitchOn) * (sd - GRIP.restRoll * (1 - pitchOn)),
      GRIP.pitchK * (ax + Math.sin(GRIP.pitch) * pitchOn),
      1.6 * under(mcp, GRIP.clear.mcp), 1.6 * under(ip, GRIP.clear.ip),
      GRIP.coupleK * (qq[4] - GRIP.ipOfMcp * qq[2] - GRIP.ip0 - GRIP.press.ip * press),
      0.3 * (qq[0] - q0[0]), 0.3 * (qq[1] - q0[1]), 0.3 * (qq[2] - q0[2]), 0.1 * (qq[3] - q0[3]), 1.0 * (qq[5] - q0[5]),
    ];
  };
  const sq = (r: number[]) => r.reduce((acc, v) => acc + v * v, 0);
  let r0 = res(q);
  let c0 = sq(r0);
  let mu = 1;
  const N = q.length;
  const idx = [...Array(N).keys()];
  for (let it = 0; it < 80; it++) {
    const J = idx.map((j) => {
      const qq = [...q];
      qq[j] += 1e-4;
      return res(qq).map((v, i) => (v - r0[i]) / 1e-4);
    });
    const A = idx.map((i) => idx.map((c) => J[i].reduce((acc, v, k) => acc + v * J[c][k], 0) * (i === c ? 1 + mu : 1) + (i === c ? 1e-9 : 0)));
    const bvec = J.map((Ji) => -Ji.reduce((acc, v, k) => acc + v * r0[k], 0));
    const d = solveLin(A, bvec);
    const qn = q.map((v, j) => Math.min(hi[j], Math.max(lo[j], v + d[j])));
    const rn = res(qn);
    const cn = sq(rn);
    if (cn < c0) {
      const gain = c0 - cn;
      for (let j = 0; j < N; j++) q[j] = qn[j];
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
  return { q: qf, err: p.distanceTo(T), facing: n.z < 0 ? -n.z : 0, rest: T.clone().sub(p) };
}

/** how hard the pad presses the glass (0..1) at UI point (x, y), lift mm: only over the glass, as the lift goes to 0 (GRIP.press) */
export function pressOf(x: number, y: number, lift: number) {
  const over = THREE.MathUtils.smoothstep(x, -4, 4) * (1 - THREE.MathUtils.smoothstep(x, 386, 394)) * THREE.MathUtils.smoothstep(y, -4, 4) * (1 - THREE.MathUtils.smoothstep(y, 840, 848));
  return over * (1 - THREE.MathUtils.smoothstep(lift, 0, GRIP.press.from));
}

/** the IK for a thumb at UI point (x, y), lift in mm (and the press, 0..1: pressOf) */
export function thumbIK(H: THREE.Matrix4, x: number, y: number, lift: number, press = 0) {
  // over the glass the pad never goes below it; beside the phone (off the glass) it may drop to the band
  const off = Math.max(THREE.MathUtils.smoothstep(x, 398, 410), 1 - THREE.MathUtils.smoothstep(x, -14, -6));
  const minLift = -3.5 * off;
  return solveThumbIK(new THREE.Vector3((x / 390 - 0.5) * 0.0664, (0.5 - y / 844) * 0.14369, 0.00395 + 0.0005 + (Math.max(minLift, lift) - GRIP.press.mm * press) / 1000), H, press);
}

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
/** the thumb's base in the phone's frame (the grip's own, before any shift) */
const CMC = new THREE.Vector3(...TD.base).applyMatrix4(handBasis());
/** the grip's shift for the place the thumb is working in (GRIP.reach; the phone's frame, m): smooth in x, y */
function gripShift(x: number, y: number) {
  const R = GRIP.reach;
  const dx = (x / 390 - 0.5) * 0.0664 - CMC.x, dy = (0.5 - y / 844) * 0.14369 - CMC.y;
  const d = Math.max(1e-4, Math.hypot(dx, dy));
  const plus = (a: number) => 0.5 * (a + Math.sqrt(a * a + R.soft * R.soft));
  const k = plus(d - R.far) - R.back * plus(R.near - d);
  return new THREE.Vector3(keepOnPhone((dx / d) * k, upwardOf(x, y)), (dy / d) * k, 0);
}
/** how much a reach to (x, y) runs up the phone (GRIP.upward: 0 = any direction, 1 = up the screen) */
function upwardOf(x: number, y: number) {
  const dx = (x / 390 - 0.5) * 0.0664 - CMC.x, dy = (0.5 - y / 844) * 0.14369 - CMC.y;
  return THREE.MathUtils.smoothstep(dy / Math.max(1e-4, Math.hypot(dx, dy)), GRIP.upward.from, GRIP.upward.to);
}
/** a leftward slide (m), held back to GRIP.upward.left (softly) as much as the reach runs up the phone (w) */
function keepOnPhone(sx: number, w: number) {
  const L = GRIP.upward.left;
  const kept = sx < -L ? -L - 0.5 * (1 - Math.exp(-(-L - sx) / 0.004)) * 0.004 : sx;
  return sx + (kept - sx) * w;
}

export class MnHand {
  readonly real: RealHand;
  readonly group = new THREE.Group();
  readonly root: THREE.Group;
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  readonly pose: HandPose;
  private readonly local = handBasis();
  private readonly fill: THREE.PointLight;
  private phoneRef: MnPhone | null = null;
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
    /** the screen as the key (GRIP.light.key): its colour × strength; its shape (wrap, fall, reach, own) */
    uScreenKey: { value: new THREE.Vector3() },
    uKeyShape: { value: new THREE.Vector4(GRIP.light.key.wrap, GRIP.light.key.fall, GRIP.light.key.reach, GRIP.light.key.own) },
    /** the window's rim (GRIP.light.rim): the way to the light (world), its colour × strength, its reach from the phone */
    uRimDir: { value: new THREE.Vector3(0, 0, -1) },
    uRimCol: { value: new THREE.Vector3() },
    uRimReach: { value: GRIP.light.rim.reach },
  };
  /** GRIP.light on (?mnhandlight=0: the even light as it was before sweep 10) */
  private readonly newLight = !(typeof location !== 'undefined' && location.search.includes('mnhandlight=0'));
  private day = 0;
  /** the last solve's residual (m) and pad facing (1 = flat on the glass), for QA */
  lastErr = 0;
  lastFacing = 1;
  /** the thumb's end bone as a capsule, world (for the glass's shade and reflection under it: mn-phone.ts TOUCH): the
   *  end joint `a`, the centre of the tip's round end `b`, its radius `r`; set by update() */
  readonly touch = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0 };
  private lastTarget: ThumbState | null = null;
  private readonly shadeU = { value: new THREE.Vector3(GRIP.screenShade.z0, GRIP.screenShade.z1, GRIP.screenShade.floor) };
  /** the press's flattening (GRIP.press): on (x), the band under the glass (y, world units); and world -> the mesh's frame */
  private readonly flatU = { value: new THREE.Vector2(0, GRIP.press.flat / 100) };
  private readonly w2lU = { value: new THREE.Matrix4() };
  private lastQ: number[] = [];
  private lastShift: number[] = [];

  private constructor(cin: Cinema) {
    this.pose = gripPose();
    this.real = RealHand.make({ look: { skin: GRIP.skin, veins: 0.5, env: 0.03 }, env: cin.envMap, thumb: GRIP.thumb, skin: true });
    this.mat = this.real.mat;
    // the skin shader places the nail by the section's width: tell it this thumb's
    {
      const U = this.mat.userData.uniforms;
      for (const k of [1, 2]) U.uSegW.value[boneOf(4, k)] = TD.width * (GRIP.thumb.width ?? 1) * 0.9 * (GRIP.nail.width / 0.74);
    }
    this.mesh = this.real.mesh;
    this.root = this.real.group;
    this.mat.sheen = 0.12;
    // clamp the skin's brightness before bloom (a defocused thumb in front of the glass must never glow)
    const inner = this.mat.onBeforeCompile;
    const lit = typeof location !== 'undefined' && location.search.includes('mnhandlit');
    const skinMax = { value: lit ? 10 : this.newLight ? GRIP.skinMax : 0.26 };
    const skinKnee = { value: this.newLight ? GRIP.light.knee : 1e3 };
    this.mat.onBeforeCompile = (sh, r) => {
      inner.call(this.mat, sh, r);
      sh.uniforms.uSkinMax = skinMax;
      sh.uniforms.uSkinKnee = skinKnee;
      sh.uniforms.uSkinSat = { value: GRIP.skinSat };
      sh.uniforms.uBumpK = { value: GRIP.bump };
      sh.uniforms.uBackTint = { value: new THREE.Vector3(...GRIP.backTint) };
      sh.uniforms.uWrapW = { value: new THREE.Vector3(...GRIP.wrapW) };
      sh.uniforms.uShade = this.shadeU;
      sh.uniforms.uFlat = this.flatU;
      sh.uniforms.uW2L = this.w2lU;
      Object.assign(sh.uniforms, this.glowU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMnWorld;\nuniform vec2 uFlat, uGlassHalf;\nuniform vec3 uGlassP, uGlassN, uGlassX, uGlassY;\nuniform mat4 uW2L;')
        // the press (GRIP.press): skin pushed under the glass lies back on it, so the pad flattens on the screen
        .replace('#include <project_vertex>', `if (uFlat.x > 0.5) { vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz; vec3 dW = wp - uGlassP; float hg = dot(dW, uGlassN); vec2 lat = vec2(dot(dW, uGlassX), dot(dW, uGlassY)); float over = step(max(abs(lat.x) - uGlassHalf.x, abs(lat.y) - uGlassHalf.y), 0.0); if (hg < 0.0 && hg > -uFlat.y && over > 0.5) { wp -= uGlassN * hg * smoothstep(-uFlat.y, -0.5 * uFlat.y, hg); transformed = (uW2L * vec4(wp, 1.0)).xyz; } }\n#include <project_vertex>\nvMnWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        // this film's subsurface: a dimmer, less saturated back light and wrap (GRIP.backTint, GRIP.wrapW)
        .replace('vec3 wrapW = vec3( 0.42, 0.19, 0.11 );', 'vec3 wrapW = uWrapW;')
        .replace('skinThin * vec3( 0.55, 0.12, 0.05 ) * material.diffuseContribution', 'skinThin * uBackTint * material.diffuseContribution')
        // the hand is scaled ×10 into world units (10 cm): its relief (creases, nail folds, pores) is authored in
        // metres, so scale the bump height to match the view-space derivatives, or it vanishes
        .replace('normal = bumpN(normal, -vViewPosition, gH);', 'normal = bumpN(normal, -vViewPosition, gH * 10.0 * uBumpK);')
        // the thumb's nail: a real one's length, about as long as it is wide, on the far half of the end bone (GRIP.nail)
        // its fold a soft line, no bright sliver of bump along it, and a plate paler and pinker than the skin
        .replace('gH -= 0.00022 * fold * smoothstep(0.1, 0.4, dors);', `gH -= ${(0.00022 * GRIP.nail.fold).toFixed(6)} * fold * smoothstep(0.1, 0.4, dors);`)
        .replace('vec3 bed = vec3(0.96, 0.72, 0.68);', `vec3 bed = vec3(${GRIP.nail.bed.map((v) => v.toFixed(3)).join(', ')});`)
        .replace('float x0 = 0.36 * Lc, x1 = L - r1 * 0.12;', `float x0 = (part == ${boneOf(4, 2)} ? ${GRIP.nail.start.toFixed(3)} : 0.36) * Lc, x1 = L - r1 * 0.12;`)
        // the thumb's nail reads as a nail in a dark room (sweep 9: only its cuticle read, as a crease): a big pale lunula, a
        // white free edge round the tip, a glossy plate, the fold round it only a soft line (GRIP.nail: lunula, free, gloss, rim)
        .replace('float lun = gNail * smoothstep(0.24, 0.12, u - 0.06 * (1.0 - latN * latN));', `bool tNail = part == ${boneOf(4, 2)}; float lun = gNail * (tNail ? smoothstep(0.3, 0.15, u - 0.07 * (1.0 - latN * latN)) : smoothstep(0.24, 0.12, u - 0.06 * (1.0 - latN * latN)));`)
        .replace('float free_ = gNail * smoothstep(0.9, 0.97, u);', 'float free_ = gNail * (tNail ? smoothstep(0.85, 0.93, u) : smoothstep(0.9, 0.97, u)); if (tNail) gFree = free_;')
        .replace('float gNail; float gCrease; float gH; vec3 gTint; float gRough;', 'float gNail; float gFree; float gCrease; float gH; vec3 gTint; float gRough;')
        .replace('gNail = 0.0; gCrease = 0.0;', 'gNail = 0.0; gFree = 0.0; gCrease = 0.0;')
        .replace('gTint = mix(gTint, vec3(1.06, 0.95, 0.9), lun * 0.6);', `gTint = tNail ? mix(gTint, vec3(1.12, 1.0, 0.95), lun * ${GRIP.nail.lunula.toFixed(3)}) : mix(gTint, vec3(1.06, 0.95, 0.9), lun * 0.6);`)
        .replace('gTint = mix(gTint, vec3(1.14, 1.08, 0.98), free_);', `gTint = tNail ? mix(gTint, vec3(1.26, 1.2, 1.08), free_ * ${GRIP.nail.free.toFixed(3)}) : mix(gTint, vec3(1.14, 1.08, 0.98), free_);`)
        .replace('gTint *= mix(vec3(1.0), vec3(0.7, 0.58, 0.56), clamp(fold * smoothstep(0.1, 0.4, dors), 0.0, 1.0) * 0.6);', `gTint *= mix(vec3(1.0), vec3(0.7, 0.58, 0.56), clamp(fold * smoothstep(0.1, 0.4, dors), 0.0, 1.0) * (tNail ? ${GRIP.nail.rim.toFixed(3)} : 0.6));`)
        .replace('gRough = mix(0.52 + 0.08 * (micro - 0.5), 0.2, gNail);', `gRough = mix(0.52 + 0.08 * (micro - 0.5), part == ${boneOf(4, 2)} ? ${GRIP.nail.gloss.toFixed(3)} : 0.2, gNail);`)
        // the wrinkles over the far joints: soft folds in close-up, not cuts (GRIP.wrinkle)
        .replace('float wl = smoothstep(0.45, 1.0, wr);', 'float wl = smoothstep(0.05, 1.0, wr);')
        .replace('gH -= 0.0003 * wl * env * (1.0 - 0.5 * uSqueeze);', `gH -= ${(0.0003 * GRIP.wrinkle.depth).toFixed(6)} * wl * env * (1.0 - 0.5 * uSqueeze);`)
        .replace('gTint *= mix(vec3(1.0), vec3(0.8, 0.66, 0.64), wl * env * 0.5);', `gTint *= mix(vec3(1.0), vec3(0.8, 0.7, 0.68), wl * env * ${GRIP.wrinkle.tint.toFixed(3)});`)
        .replace('#include <common>', '#include <common>\nuniform float uSkinMax, uSkinKnee, uSkinSat, uBumpK, uGlowFall, uGlowRim, uRimReach;\nuniform vec3 uBackTint, uWrapW, uShade, uGlassP, uGlassN, uGlassX, uGlassY, uScreenGlow, uScreenKey, uRimDir, uRimCol;\nuniform vec4 uKeyShape;\nuniform vec2 uGlassHalf;\nvarying vec3 vMnWorld;')
        // (the glow through the thumb: skin in front of the glass, over the screen, near it; strongest at the rim)
        .replace('#include <opaque_fragment>', `{ float zp = dot(vMnWorld - uGlassP, uGlassN) / 10.0 + 0.004; outgoingLight *= mix(uShade.z, 1.0, smoothstep(uShade.x, uShade.y, zp)); }\n{ vec3 dW = vMnWorld - uGlassP; float hg = dot(dW, uGlassN); vec2 lat = vec2(dot(dW, uGlassX), dot(dW, uGlassY)); float over = smoothstep(0.03, -0.03, max(abs(lat.x) - uGlassHalf.x, abs(lat.y) - uGlassHalf.y)); float prox = exp(-max(hg, 0.0) / uGlowFall) * smoothstep(-0.004, 0.004, hg) * over; float rimG = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), uGlowRim); outgoingLight += uScreenGlow * prox * rimG; outgoingLight += uScreenGlow * gFree * ${GRIP.nail.edgeGlow.toFixed(3)} * exp(-max(hg, 0.0) / (uGlowFall * 2.0)) * over; }\n{ vec3 dW = vMnWorld - uGlassP; float hg = dot(dW, uGlassN); vec2 dOut = max(abs(vec2(dot(dW, uGlassX), dot(dW, uGlassY))) - uGlassHalf, 0.0); float out2 = dot(dOut, dOut); vec3 nV = normalize(normal); float wr = clamp((dot(nV, -normalize((viewMatrix * vec4(uGlassN, 0.0)).xyz)) + uKeyShape.x) / (1.0 + uKeyShape.x), 0.0, 1.0); float hh = max(hg, 0.0) / uKeyShape.y; vec3 alb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), uKeyShape.w); outgoingLight += alb * uScreenKey * wr * smoothstep(-0.02, 0.03, hg) / ((1.0 + hh * hh) * (1.0 + out2 / (uKeyShape.z * uKeyShape.z))); outgoingLight += diffuseColor.rgb * uRimCol * max(dot(nV, normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz)), 0.0) / (1.0 + out2 / (uRimReach * uRimReach)); }\n{ outgoingLight *= mix(1.0, ${GRIP.nail.plate.toFixed(3)}, gNail * float(int(vPart + 0.5) == ${boneOf(4, 2)})); }\n{ float lm = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); float span = max(uSkinMax - uSkinKnee, 1e-4); float lo = lm <= uSkinKnee ? lm : uSkinKnee + span * (1.0 - exp(-(lm - uSkinKnee) / span)); outgoingLight *= min(lo, uSkinMax) / max(lm, 1e-5); outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.55, 0.15))), outgoingLight, uSkinSat); }\n{ outgoingLight *= mix(1.0, ${GRIP.nail.lift.toFixed(3)}, gNail * float(int(vPart + 0.5) == ${boneOf(4, 2)})); }\n#include <opaque_fragment>`);
    };
    const key = this.mat.customProgramCacheKey?.bind(this.mat);
    this.mat.customProgramCacheKey = () => `${key?.() ?? ''}-mn11`;
    // the press's flattening works in the world: the mesh's inverse, as it is drawn
    const w2l = this.w2lU.value;
    this.mesh.onBeforeRender = () => {
      w2l.copy(this.mesh.matrixWorld).invert();
    };
    // QA (tools/handqa/taps-11.mts, ?thumblog): where the thumb's tapping point and its end land on screen, against the target
    if (typeof location !== 'undefined' && location.search.includes('thumblog')) {
      this.mesh.onBeforeRender = (r, _s, camera) => {
        w2l.copy(this.mesh.matrixWorld).invert();
        const th = this.lastTarget;
        const ph = this.phoneRef;
        if (!th || !ph) return;
        const px = (v: THREE.Vector3) => {
          const n = v.clone().project(camera);
          const size = r.getSize(new THREE.Vector2());
          return [((n.x + 1) / 2) * size.x, ((1 - n.y) / 2) * size.y];
        };
        const M = this.root.matrixWorld;
        const F = this.real.frames[boneOf(4, 2)];
        const contact = new THREE.Vector3(PAD.aim[0], PAD.aim[1], 0).applyMatrix4(F).applyMatrix4(M);
        const tip = new THREE.Vector3(TD.len[2], PAD.aim[1] * 0.4, 0).applyMatrix4(F).applyMatrix4(M);
        const target = ph.screenPoint(th.x / 390, th.y / 844);
        const pxPerPt = Math.abs(px(ph.screenPoint(1, 0.5))[0] - px(ph.screenPoint(0, 0.5))[0]) / 390;
        const w = window as unknown as { __thumbLog?: unknown[] };
        (w.__thumbLog ??= []).push({ x: th.x, y: th.y, lift: th.lift, err: this.lastErr, face: this.lastFacing, contact: px(contact), tip: px(tip), target: px(target), pxPerPt, q: this.lastQ, sh: this.lastShift });
      };
    }
    this.group.add(this.root);
    // the screen's light on the thumb and fingertips: a soft point just in front of the glass
    this.fill = new THREE.PointLight(0xffffff, 0, 6, 2);
    this.group.add(this.fill);
    this.rim = new THREE.DirectionalLight(new THREE.Color(0.55, 0.68, 0.85), 0);
    this.group.add(this.rim, this.rim.target);
  }

  static async create(cin: Cinema) {
    return new MnHand(cin);
  }

  /** daylight in the room (0..1): it reaches the fingers behind the phone too, which the screen's light doesn't (GRIP.screenShade) */
  setDay(k: number) {
    this.shadeU.value.z = GRIP.screenShade.floor + (GRIP.screenShade.dayFloor - GRIP.screenShade.floor) * k;
    this.day = k;
  }

  /** pose the hand on the phone (world), the thumb at `thumb` (UI points, lift mm; null = GRIP.rest or `rest`) */
  /** an extra light on this hand alone (the hand's own light slot 1; black, so off, unless a section sets it): `dir`
   *  toward the light (world), its linear colour × strength. No. 11 ch1 ORB sets the orb's lilac with it (`ORB_ON_HAND`
   *  in ch1-hook.ts); a section that never calls it gets the hand exactly as before. Set it every frame it is used. */
  extraLight(dir: THREE.Vector3Like, r: number, g: number, b: number) {
    this.real.light(1, dir, r, g, b);
  }

  update(t: number, phone: MnPhone, thumb: ThumbState | null, presence: number, light: THREE.Color, lum: number, rest?: ThumbState) {
    this.phoneRef = phone;
    // the hand's world frame: phone frame (scaled ×10: metres -> decimetres) × the grip
    this.root.matrixAutoUpdate = false;
    this.root.matrix.copy(phone.phone.matrixWorld).multiply(_m.makeScale(10, 10, 10)).multiply(this.local);
    this.root.matrixWorldNeedsUpdate = true;
    let th: ThumbState = thumb ?? rest ?? GRIP.rest;
    // QA: pin the thumb to a UI point (?mnthumbat=x,y,lift), for look-dev next to ?mnshot=hand-*
    if (typeof location !== 'undefined' && location.search.includes('mnthumbat=')) {
      const q = new URLSearchParams(location.search).get('mnthumbat')!.split(',').map(Number);
      th = { x: q[0], y: q[1], lift: q[2] ?? 0 };
    }
    const P = clonePose(this.pose);
    if (!(typeof location !== 'undefined' && location.search.includes('mnthumb=off'))) {
      // the grip has shifted for where the thumb has been working (GRIP.reach)
      const shift = gripShift(th.base?.x ?? th.x, th.base?.y ?? th.y);
      const H = _m2.makeTranslation(shift.x, shift.y, 0).multiply(this.local);
      const press = pressOf(th.x, th.y, th.lift);
      this.flatU.value.x = press > 1e-3 ? 1 : 0;
      const s = thumbIK(H, th.x, th.y, th.lift, press);
      this.lastErr = s.err;
      this.lastFacing = s.facing;
      this.lastTarget = th;
      this.lastQ = s.q;
      this.lastShift = [shift.x + s.rest.x, shift.y + s.rest.y];
      // what the thumb still can't reach, the hand does: it slides along the phone. A smooth function of the target, so it never jumps.
      const sl = s.rest.clone().multiplyScalar(GRIP.slide).setZ(0);
      // (the slide too keeps the fingers on the phone for a reach up it: GRIP.upward)
      sl.x = keepOnPhone(shift.x + sl.x, upwardOf(th.base?.x ?? th.x, th.base?.y ?? th.y)) - shift.x;
      this.root.matrix.copy(phone.phone.matrixWorld).multiply(_m.makeScale(10, 10, 10)).multiply(_m.makeTranslation(sl.x, sl.y, 0)).multiply(H);
      P.thumb = { flex0: s.q[0], swing: s.q[1], roll: s.q[2], flex: [s.q[3], s.q[4]], twist: s.q[5] };
    }
    this.real.setPose(P);
    // the end bone's capsule for the glass (after the pose: the bone's frame, hand -> world)
    {
      this.root.updateMatrixWorld(true);
      const F = this.real.frames[boneOf(4, 2)];
      const M = this.root.matrixWorld;
      const r = TD.r[3] * GRIP.thumb.depth!;
      this.touch.a.set(0, 0, 0).applyMatrix4(F).applyMatrix4(M);
      this.touch.b.set(TD.len[2] - r, 0, 0).applyMatrix4(F).applyMatrix4(M);
      this.touch.r = _v.set(TD.len[2], 0, 0).applyMatrix4(F).applyMatrix4(M).distanceTo(this.touch.b);
    }
    const u = this.mat.userData.uniforms;
    if (u) u.uTime.value = t;
    this.mat.opacity = presence;
    this.mat.transparent = presence < 0.999;
    const n = phone.screenNormal(_v);
    const up = phone.screenUp(new THREE.Vector3());
    // the room's faint light, for this hand alone
    {
      const R = GRIP.room;
      const right0 = new THREE.Vector3().crossVectors(up, n).normalize();
      const dir = new THREE.Vector3().addScaledVector(right0, R.dir[0]).addScaledVector(up, R.dir[1]).addScaledVector(n, R.dir[2]);
      const k = presence * (this.newLight ? GRIP.light.fill.room : 1);
      this.real.light(0, dir, R.col[0] * k, R.col[1] * k, R.col[2] * k);
    }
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
    // the screen as the key (GRIP.light.key): the screen's colour toward lilac, by its brightness
    const K = GRIP.light.key;
    this.glowU.uScreenKey.value.set((light.r / peak) * K.tint[0], (light.g / peak) * K.tint[1], (light.b / peak) * K.tint[2]).multiplyScalar(this.newLight ? K.k * lum * L * presence : 0);
    // the rim: from behind the phone and above it (in the phone's frame), grazing the hand's edges
    const c = phone.screenPoint(0.5, 0.5);
    this.rim.target.position.copy(c);
    this.rim.position.copy(c).addScaledVector(n, -3.0).addScaledVector(up, 1.1).add(new THREE.Vector3(1.0, 0, 0));
    this.rim.intensity = GRIP.rimLight * presence * (typeof location !== 'undefined' && location.search.includes('mnhandlit') ? 6 : 1);
    // (sweep 10, GRIP.light.rim: by night the window's warm streetlight on the same edges, drawn in the skin's shader
    // with a reach, so the forearm stays dark and the phone's band keeps its light)
    const RL = GRIP.light.rim;
    this.glowU.uRimDir.value.copy(this.rim.position).sub(c).normalize();
    this.glowU.uRimCol.value.set(RL.night[0], RL.night[1], RL.night[2]).multiplyScalar(this.newLight ? RL.k * (1 - this.day) * presence : 0);
  }
}

/** for tools/handqa/grip-11.mts */
export const handBasisForQA = () => handBasis();
export const gripPoseForQA = () => gripPose();
