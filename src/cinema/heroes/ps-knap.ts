import { curve, type Key } from '../kit/motion.ts';

/**
 * KNAPPING (No. 08 "Point a Stick"; the outro's skeptic, seated by the fire, working obsidian).
 *
 * Obsidian is not sharpened on a whetstone (that would dull it): it is knapped. A flake is struck off the
 * edge of a core with a hammerstone (a hard river cobble) or a billet of antler, and each flake leaves a
 * fresh edge. He uses a hammerstone: it reads at any size, and the arm swings it from the elbow like a
 * hammer. How it really looks, and what this module poses:
 *   - the core rests in his near hand on a leather pad over the knee; its working edge (the platform's front
 *     corner) faces up and out, overhanging the knee so the flakes fall free;
 *   - the far hand holds the hammerstone up, ready; to strike it comes down onto the platform and rubs the
 *     edge twice (platform preparation), lifts (anticipation, the wrist cocks back), hangs for an instant and
 *     swings down on an arc, accelerating;
 *   - contact on the corner: the stone glances off and follows through down past the front face (never
 *     through the core), the core and the hand holding it jolt and spring back; a flake pops off the front
 *     face and a small chip with it, they tumble to the sand and stay there;
 *   - recoil: the stone lifts back up to the ready; the near hand tips the core up to look at the new edge,
 *     sets it back, and the cycle starts again. One strike every bar or so: calm, deliberate work.
 *
 * Why these hands: seen from his near side, the core in the NEAR hand is in front of everything (it reads),
 * and the hammer arm is the far one, so it never crosses in front of the work.
 *
 * Everything is a pure function of time (the strike times are passed in). Coordinates: the seated figure's
 * body drawing space (cm, y up, facing +x, the standing frame the arms are solved in; the sand is at
 * y = SEAT_DROP). The hammerstone is placed by its centre K (held in the far fist, HAMMER.ahead along the
 * hand's line); the cut-outs touch paper edge to paper edge, so the stone's centre stays CONTACT_R from the
 * corner at contact and further away at every other moment, and the far fist stays clear of the core too
 * (knapClearance() checks it: `npx tsx src/cinema/songs/stick/probes/knap-probe.ts`).
 */

export type V2 = [number, number];

// ---------------------------------------------------------------- the pieces (cm)
/** the core's pivot (its bottom centre, in the near hand on the pad over the knee) */
export const CORE_AT: V2 = [27, 98.6];
const CORE_K = 1.25;
/** the core's outline about its pivot: a nodule of obsidian, a flat platform on top, its front face steep;
 *  the front-top corner (index CORNER_I) is the edge he strikes */
export const CORE_SHAPE: V2[] = (
  [
    [-6.6, 0],
    [-7.6, 2.8],
    [-6.4, 6.6],
    [-4.4, 8.3],
    [2.0, 8.75],
    [6.8, 8.45],
    [7.5, 4.6],
    [7.0, 1.2],
    [5.4, 0],
  ] as V2[]
).map(([x, y]) => [x * CORE_K, y * CORE_K] as V2);
export const CORNER_I = 5;
/** paper margins round the core and the hammerstone (cm; a figure's is 1.1): enough paper that each reads as
 *  a cut-out against the dark */
export const CORE_MARGIN = 0.9;
export const HAMMER_MARGIN = 0.7;
export const PROP_MARGIN = 0.5;
/** ink half-width on their contours (W1 / 2) */
const INK_HALF = 0.62;
/** the hammerstone: a cobble of radius r held in the far fist, its centre `ahead` cm from the grip along the
 *  hand's line (the forearm's line turned by the wrist's flex) */
export const HAMMER = { r: 4.3, ahead: 6.4 };
/** the fist's radius (the codex fist, cm) and a figure's paper edge (its margin + ink) */
const FIST_R = 4.6;
const FIGURE_MARGIN = 1.1 + 0.62;
/** the stone's centre stays this far from the drawn corner at contact (the two paper edges just touch) */
export const CONTACT_R = HAMMER.r + CORE_MARGIN + HAMMER_MARGIN + 2 * INK_HALF;
/** where the near hand holds the core (core-local cm: its back end in the fist, the working end free) */
export const HOLD_LOCAL: V2 = [-8.6, 3.6];

// ---------------------------------------------------------------- the skeleton (copies heroes/ps-codex.ts)
/** the shoulders and the hip (body cm, the standing frame), the arm's bones (cm), the seated lean (rad) */
export const ARM = { near: [3, 134] as V2, far: [-6, 134] as V2, hip: [0, 90] as V2, L1: 26, L2: 26.5, seatLean: 0.12 };

// ---------------------------------------------------------------- the moves (tweakables)
export const KNAP = {
  /** the stone held up, ready, between strikes, and the wrist's flex there (rad: the hand's angle from the
   *  forearm's line; - bends the stone down toward the palm, + cocks it back) */
  ready: [31.5, 125] as V2,
  readyW: -0.35,
  /** aiming on the platform: this far behind the edge, the wrist bent down onto it */
  aimBack: 3.4,
  aimW: -0.95,
  /** platform preparation: two rubbing strokes this long (cm) */
  rub: 1.4,
  /** the cocked stone (anticipation: the forearm up, the wrist back) */
  cock: [30, 133] as V2,
  cockW: 0.35,
  /** the swing's arc passes near this control point */
  swingCtrl: [37.5, 130] as V2,
  /** contact direction on the corner (rad; the stone sits above and a little in front of the edge) */
  hitDir: 1.2,
  hitW: -0.8,
  /** follow-through: round the corner to this direction and radius, the hand turning down */
  ftDir: -0.49,
  ftR: CONTACT_R + 7,
  ftW: -1.1,
  /** timings (s): before the hit, the aim leaves the ready at -(AIM + AIM_DUR) and lands at -AIM, the rubbing
   *  ends at -RUB_END, the cock tops at -COCK, the swing starts at -SWING; after it, the follow-through lasts
   *  FT and the recoil lands at RECOIL */
  AIM: 1.0,
  AIM_DUR: 0.42,
  RUB_END: 0.36,
  COCK: 0.15,
  SWING: 0.13,
  FT: 0.1,
  RECOIL: 0.65,
  /** the core: the jolt on impact (cm, rad), the look after (tipped up about the hand, lifted) */
  joltY: 0.5,
  joltR: 0.04,
  inspectTilt: 0.2,
  inspectLift: 1.5,
  /** the knapper leans in on the swing (rad) */
  leanIn: 0.05,
  /** flakes: launch speed (cm/s), spin (rad/s), how far they drift in depth (cm/s) */
  flakeV: [95, 45] as V2,
  chipV: [125, 75] as V2,
  spin: 12,
  drift: 22,
};
/** gravity (cm/s²) */
const G = 981;

// ---------------------------------------------------------------- small math
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const smooth = (u: number) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
const minJerk = (u: number) => {
  const x = clamp01(u);
  return x * x * x * (10 + x * (-15 + 6 * x));
};
const bez = (a: V2, c: V2, b: V2, u: number): V2 => {
  const v = 1 - u;
  return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]];
};
/** a smooth path through via points at the given times (cubic Hermite, easing from and to rest at the ends) */
function path(t: number, keys: { t: number; p: V2 }[]): V2 {
  const kx: Key[] = keys.map((k) => ({ t: k.t, v: k.p[0] }));
  const ky: Key[] = keys.map((k) => ({ t: k.t, v: k.p[1] }));
  return [curve(t, kx), curve(t, ky)];
}
/** a struck spring, first peak 1 (see kit/motion.ts springKick) */
function kick(t: number, t0: number, freq = 6, zeta = 0.4) {
  if (t <= t0) return 0;
  const w = Math.PI * 2 * freq;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  const tp = Math.atan2(wd, zeta * w) / wd;
  const h = (s: number) => Math.exp(-zeta * w * s) * Math.sin(wd * s);
  return h(t - t0) / h(tp);
}
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rot2 = (p: V2, o: V2, a: number): V2 => {
  const x = p[0] - o[0];
  const y = p[1] - o[1];
  return [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a)];
};

// ---------------------------------------------------------------- the core's pose
export interface CorePose {
  /** offset of the hand's grip from its rest (cm) and the core's rotation about the grip (rad, + tips the front up) */
  dx: number;
  dy: number;
  rot: number;
}
const HOLD_BODY: V2 = [CORE_AT[0] + HOLD_LOCAL[0], CORE_AT[1] + HOLD_LOCAL[1]];
/** a core-local point posed in body space (the core turns about the near hand's grip) */
export function corePoint(p: V2, c: CorePose): V2 {
  const q = rot2([CORE_AT[0] + p[0], CORE_AT[1] + p[1]], HOLD_BODY, c.rot);
  return [q[0] + c.dx, q[1] + c.dy];
}
/** where the core's pivot goes, and its rotation, for a pose (the part rotates about its pivot) */
export function corePivot(c: CorePose): { at: V2; rot: number } {
  return { at: corePoint([0, 0], c), rot: c.rot };
}

/** the core's pose: the jolt of each hit, and the look between hits */
export function coreAt(t: number, hits: number[]): CorePose {
  let dy = 0;
  let rot = 0;
  let dx = 0;
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (t > h && t < h + 0.6) {
      const k = kick(t, h, 6, 0.4);
      dy -= KNAP.joltY * k;
      rot -= KNAP.joltR * k;
    }
    // the look: after the recoil, before the next aim
    const next = hits[i + 1] ?? h + 2.7;
    const a = h + KNAP.RECOIL + 0.05;
    const b = next - KNAP.AIM - KNAP.AIM_DUR - 0.05;
    if (b - a > 0.6 && t > a && t < b) {
      const mid = Math.min(0.45, (b - a) / 2);
      const up = minJerk(seg(t, a, a + mid)) * (1 - minJerk(seg(t, b - mid, b)));
      rot += KNAP.inspectTilt * up;
      dy += KNAP.inspectLift * up;
      dx -= 1.2 * up;
    }
  }
  return { dx, dy, rot };
}

// ---------------------------------------------------------------- the arms
/** a shoulder in body space for a torso rotation (rad, + turns the torso back) */
export function shoulderAt(which: 'near' | 'far', rot: number): V2 {
  return rot2(ARM[which], ARM.hip, rot);
}
/**
 * the arm that puts the hammerstone's centre on S with the wrist flexed by w: two-bone IK for the fist, the
 * fist found so that the stone (HAMMER.ahead along the forearm's line turned by w) lands on S. Angles are
 * from hanging (rotation about z, + swings forward); `rot` is the torso's rotation; the elbow bends down.
 * Returns the arm's angles relative to the torso, as heroes/ps-codex.ts poses them.
 */
export function solveArm(S: V2, w: number, rot: number, which: 'near' | 'far' = 'far'): { grip: V2; arm: [number, number]; hand: number } {
  const sh = shoulderAt(which, rot);
  const { L1, L2 } = ARM;
  let hand = -1.2;
  let grip: V2 = S;
  let arm: [number, number] = [0, 0];
  for (let it = 0; it < 8; it++) {
    grip = [S[0] - Math.sin(hand) * HAMMER.ahead, S[1] + Math.cos(hand) * HAMMER.ahead];
    const dx = grip[0] - sh[0];
    const dy = grip[1] - sh[1];
    const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3);
    const phi = Math.atan2(dx, -dy);
    const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    const upper = phi - a;
    const elbow = Math.PI - b;
    arm = [upper - rot, elbow];
    hand = upper + elbow + w;
  }
  return { grip, arm, hand };
}

// ---------------------------------------------------------------- one moment
export interface FlakePose {
  /** body cm */
  x: number;
  y: number;
  /** depth offset (cm, + toward the viewer) */
  dz: number;
  /** spin in the picture plane (rad) and how far it lies down (0 standing in the air .. 1 flat on the sand) */
  spin: number;
  lie: number;
  show: boolean;
  /** 0 = the main flake, 1 = the small chip */
  kind: 0 | 1;
}
export interface KnapState {
  /** the hammerstone's centre (body cm) and the wrist's flex (rad) */
  K: V2;
  wrist: number;
  /** the far fist (the grip), body cm (the probe's solve; the figure re-solves it with its exact sway) */
  grip: V2;
  core: CorePose;
  /** where the near hand holds the core (body cm) */
  hold: V2;
  /** extra forward lean (rad) and head nod (rad, + down) */
  lean: number;
  head: number;
  /** the obsidian catching the fire as he tips it up to look (0..1) and where along it (0..1) */
  glint: number;
  glintAt: number;
  /** 1 for a few frames after each strike (a blink, a camera's sample boost) */
  impact: number;
  flakes: FlakePose[];
  /** the phase name (for probes) */
  phase: 'ready' | 'aim' | 'rub' | 'cock' | 'swing' | 'follow' | 'recoil';
}

const corner = (c: CorePose) => corePoint(CORE_SHAPE[CORNER_I], c);

/** the stone's position and the wrist's flex relative to the next hit h and the previous hit hp */
function stoneAt(t: number, h: number, hp: number, core: CorePose): { K: V2; w: number; phase: KnapState['phase'] } {
  const K = KNAP;
  const C = corner(core);
  const Kp: V2 = [C[0] - K.aimBack, C[1] + 0.4 + CONTACT_R];
  const hit: V2 = [C[0] + Math.cos(K.hitDir) * CONTACT_R, C[1] + Math.sin(K.hitDir) * CONTACT_R];
  // after the previous hit: follow through round the corner, then back up to the ready
  if (hp > -Infinity && t < hp + K.RECOIL) {
    const Cp = corner(coreAt(hp, [hp]));
    if (t < hp + K.FT) {
      const u = 1 - Math.pow(1 - seg(t, hp, hp + K.FT), 2.2);
      const a = lerp(K.hitDir, K.ftDir, u);
      const r = lerp(CONTACT_R, K.ftR, u);
      return { K: [Cp[0] + Math.cos(a) * r, Cp[1] + Math.sin(a) * r], w: lerp(K.hitW, K.ftW, u), phase: 'follow' };
    }
    const F: V2 = [Cp[0] + Math.cos(K.ftDir) * K.ftR, Cp[1] + Math.sin(K.ftDir) * K.ftR];
    const a = hp + K.FT;
    const d = K.RECOIL - K.FT;
    const p = path(t, [
      { t: a, p: F },
      { t: a + d * 0.35, p: [F[0] - 1, Cp[1] + CONTACT_R + 5] },
      { t: a + d, p: K.ready },
    ]);
    return { K: p, w: lerp(K.ftW, K.readyW, minJerk(seg(t, a, a + d))), phase: 'recoil' };
  }
  const tAim0 = h - K.AIM - K.AIM_DUR;
  if (t < tAim0) {
    // ready: the stone held up, breathing with him
    const b = Math.sin(t * 1.6) * 0.4;
    return { K: [K.ready[0], K.ready[1] + b], w: K.readyW + b * 0.01, phase: 'ready' };
  }
  if (t < h - K.AIM) {
    // down onto the platform, landing softly
    const u = seg(t, tAim0, h - K.AIM);
    const p = path(t, [
      { t: tAim0, p: K.ready },
      { t: tAim0 + K.AIM_DUR * 0.6, p: [Kp[0] - 0.5, Kp[1] + 2] },
      { t: h - K.AIM, p: Kp },
    ]);
    return { K: p, w: lerp(K.readyW, K.aimW, minJerk(u)), phase: 'aim' };
  }
  if (t < h - K.RUB_END) {
    // platform preparation: two short rubs of the stone along the edge (sliding on the platform, never into it)
    const u = seg(t, h - K.AIM, h - K.RUB_END);
    const s = Math.sin(u * Math.PI * 4) * Math.sin(u * Math.PI);
    return { K: [Kp[0] + s * K.rub, Kp[1]], w: K.aimW + s * 0.04, phase: 'rub' };
  }
  if (t < h - K.COCK) {
    // anticipation: lift and cock the wrist back, slowing into the top
    const u = minJerk(seg(t, h - K.RUB_END, h - K.COCK));
    const ctrl: V2 = [Kp[0] - 1, lerp(Kp[1], K.cock[1], 0.8)];
    return { K: bez(Kp, ctrl, K.cock, u), w: lerp(K.aimW, K.cockW, u), phase: 'cock' };
  }
  if (t < h - K.SWING) return { K: K.cock, w: K.cockW, phase: 'cock' };
  // the swing: accelerating along an arc to the corner, the wrist turning over late
  const u = seg(t, h - K.SWING, h);
  return { K: bez(K.cock, K.swingCtrl, hit, u * u), w: lerp(K.cockW, K.hitW, Math.pow(u, 1.6)), phase: 'swing' };
}

/** a flake struck off at hit h (index i): where it is at t */
function flakeAt(t: number, h: number, i: number, kind: 0 | 1, groundY: number): FlakePose {
  const C = corner(coreAt(h, [h]));
  const off: V2 = kind === 0 ? [1.4, -2.2] : [1.0, -1.0];
  const p0: V2 = [C[0] + off[0], C[1] + off[1]];
  const s = i * 7.31 + kind * 3.17;
  const V = kind === 0 ? KNAP.flakeV : KNAP.chipV;
  const vx = V[0] * (0.8 + 0.4 * h1(s));
  const vy = V[1] * (0.7 + 0.6 * h1(s + 1));
  const vz = KNAP.drift * (h1(s + 2) * 2 - 1);
  const w = KNAP.spin * (0.7 + 0.6 * h1(s + 3)) * (h1(s + 4) > 0.5 ? 1 : -1);
  const rest = groundY + 0.25;
  // time to land: y0 + vy t - g t²/2 = rest
  const dyl = p0[1] - rest;
  const tl = (vy + Math.sqrt(vy * vy + 2 * G * dyl)) / G;
  const x = t - h;
  if (x < 0) return { x: p0[0], y: p0[1], dz: 0, spin: 0, lie: 0, show: false, kind };
  if (x < tl) return { x: p0[0] + vx * x, y: p0[1] + vy * x - 0.5 * G * x * x, dz: vz * x, spin: w * x, lie: 0, show: true, kind };
  // landed: a short skid, then still, lying on the sand
  const sk = 1 - Math.exp(-(x - tl) / 0.05);
  const skid = Math.min(2.2, vx * 0.02) * sk;
  return { x: p0[0] + vx * tl + skid, y: rest, dz: vz * tl, spin: w * tl + 0.6 * sk * Math.sign(w), lie: smooth(seg(x - tl, 0, 0.06)), show: true, kind };
}

/**
 * the whole knapper at time t. `hits`: the strike times (sorted, s). `groundY`: the sand in body cm
 * (SEAT_DROP × 100). `flakeSlots`: how many flake parts there are (the oldest are reused).
 */
export function knapAt(t: number, hits: number[], groundY: number, flakeSlots = 10): KnapState {
  let ni = hits.findIndex((h) => h > t);
  if (ni < 0) ni = hits.length;
  const h = ni < hits.length ? hits[ni] : Infinity;
  const hp = ni > 0 ? hits[ni - 1] : -Infinity;
  const core = coreAt(t, hits);
  const { K, w: wrist, phase } = stoneAt(t, h, hp, core);
  const hold = corePoint(HOLD_LOCAL, core);
  // lean in on the cock and the swing, settle after the hit
  const into = phase === 'cock' || phase === 'swing' ? minJerk(seg(t, h - KNAP.RUB_END, h - KNAP.SWING)) : 0;
  const after = hp > -Infinity && t > hp ? Math.exp(-(t - hp) / 0.25) : 0;
  const lean = KNAP.leanIn * Math.max(into, after);
  const grip = solveArm(K, wrist, -(ARM.seatLean + lean)).grip;
  // the head follows the work: down onto the edge as he aims, up a touch at the ready
  const look = phase === 'ready' ? 0.22 : 0.3;
  const impact = hp > -Infinity && t >= hp && t < hp + 0.12 ? 1 : 0;
  // the obsidian flashes as it is tipped to the fire
  let glint = 0;
  let glintAt = 0.5;
  if (core.rot > 0.02) {
    glint = Math.pow(core.rot / KNAP.inspectTilt, 2) * 0.9;
    glintAt = core.rot / KNAP.inspectTilt;
  }
  // flakes: the latest hits fill the slots (two per hit)
  const flakes: FlakePose[] = [];
  const done = hits.filter((x) => x <= t + 1e-6);
  const perHit = 2;
  const firstHit = Math.max(0, done.length - Math.floor(flakeSlots / perHit));
  for (let s = 0; s < flakeSlots; s++) flakes.push({ x: 0, y: 0, dz: 0, spin: 0, lie: 0, show: false, kind: (s % 2) as 0 | 1 });
  for (let i = firstHit; i < done.length; i++) {
    for (let k = 0; k < perHit; k++) {
      const slot = (i * perHit + k) % flakeSlots;
      flakes[slot] = flakeAt(t, done[i], i, k as 0 | 1, groundY);
    }
  }
  return { K, wrist, grip, core, hold, lean, head: look, glint, glintAt, impact, flakes, phase };
}

// ---------------------------------------------------------------- the probe: nothing passes through the stone
/** distance from p to segment ab */
function segDist(p: V2, a: V2, b: V2) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const u = clamp01(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1));
  return Math.hypot(p[0] - a[0] - u * abx, p[1] - a[1] - u * aby);
}
function insidePoly(p: V2, poly: V2[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** signed distance from p to the polygon's outline (negative inside) */
function polyDist(p: V2, poly: V2[]) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) d = Math.min(d, segDist(p, poly[i], poly[(i + 1) % poly.length]));
  return insidePoly(p, poly) ? -d : d;
}
/**
 * the gap (cm) between the hammerstone's (or the far fist's) paper edge and the core's paper edge at time t
 * (negative = they overlap: the stone or the hand would be drawn through the core).
 */
export function knapClearance(t: number, hits: number[], groundY: number): { gap: number; where: string; phase: KnapState['phase'] } {
  const s = knapAt(t, hits, groundY, 0);
  const poly = CORE_SHAPE.map((p) => corePoint(p, s.core));
  const mc = CORE_MARGIN + INK_HALF;
  const gs = polyDist(s.K, poly) - HAMMER.r - HAMMER_MARGIN - INK_HALF - mc;
  const gf = polyDist(s.grip, poly) - FIST_R - FIGURE_MARGIN - mc;
  return gs <= gf ? { gap: gs, where: 'stone', phase: s.phase } : { gap: gf, where: 'fist', phase: s.phase };
}
