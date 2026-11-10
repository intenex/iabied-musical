import * as THREE from 'three';
import { ANATOMY, boneFrames, boneOf, type HandPose } from '../../../heroes/ay-hand.ts';
import { RH_POSES, solveThumbTo, padLocal, padToward } from '../../../heroes/hand-real.ts';
import { bellN, bellQ, digitClock, drift, handQuat, LAG_CLOSE, LAG_OPEN, mixVec, poseVec, tapCurve, trackV, vecPose, type Tap, type TrackKey } from '../../../kit/hand-motion.ts';
import { clamp01, followV3, minJerk } from '../../../kit/motion.ts';

/**
 * THE APE-GOD'S HAND in the intro: one continuous performance, keyed to words (sweep 8, the user: "just like a real
 * human moving his hand and tapping smoothly"). Everything here is a pure function of t. The hand's root and its
 * rotation run on tracks whose stretches are bells of speed, the whole lot passes through a low-pass (bellN, bellQ:
 * nothing can change within a frame), and while it taps the root is solved from the index pad, so the pad lands exactly
 * on the tile however the wrist and knuckle move.
 *
 * Tweaks: the HAND_* constants; every time is a word plus a named lead. tools/handqa/probe-02.mts prints the speed and
 * acceleration per frame (no frame's acceleration may stand out from its neighbours).
 */

/** metres to world units (the table is ~6.4 across: the hand's 19 cm reads as 0.51) */
export const HAND_SCALE = 2.68;
/** the low-pass over the hand's root, its rotation and its pose (s, each side) */
const SMOOTH = { root: 0.055, quat: 0.07, pose: 0.05 };
/** the carry in: starts off frame this long before "I", from here (world, from the touchdown); passes HOVER above the
 *  touchdown HOVER_LEAD before "apes" */
const ENTER = 0.95;
const ENTER_FROM = new THREE.Vector3(0.66, 0.46, 0.62);
const HOVER = new THREE.Vector3(0.035, 0.085, 0.03);
const HOVER_LEAD = 0.36;
/** after each touchdown the fingers open this long after the word, each over RELEASE_DUR (thumb and index first) */
const RELEASE_AFTER = 0.17;
const RELEASE_DUR = 0.34;
/** the soft regrip after "apes" (sweep 9: it was a full lift-off, a dead stop, then back down with a snap): the hand lets go
 *  and eases up and back a little (`up`, `back`, world) over `rise`, while from `down` before "it's" it comes back down on one
 *  overlapping stroke (no stop at the top), the fingers pre-shaping to the piece on the way and closing on it over `close`,
 *  thumb and index first, done as it arrives on "it's" (`preshape` of the closing is done on the way down). The hand's back tips up
 *  `tip` rad and back in one swell */
const REGRIP = { up: 0.042, back: 0.026, rise: 0.6, down: 0.8, close: 0.3, preshape: 0.55, tip: 0.12 };
/** the carry, one stroke (sweep 9: two mirror-image strokes with the hand rigid): from "it's" + `after` to "moves"; the speed's
 *  peak `skew` of the way in (power on u; 0.82 puts it at about 40%), the piece lifted `lift` (world) on its own softer swell;
 *  the hand's turn toward the next square ends `lead` s before the travel does, and its fingers tip up `tip` rad mid-carry */
const CARRY = { after: 0.2, skew: 0.82, lift: 0.045, lead: 0.1, tip: 0.07 };
/** then the hand lifts off: up, back toward the god (world), over LIFTOFF.dur, its fingers tipping up (rad at the wrist) */
const LIFTOFF = { up: 0.085, back: 0.055, dur: 0.62, tip: 0.2, lag: 0.05 };
/** while it decides, the hand drifts (`drift` of the way toward the tap spot, `up` world) over `dur`, starting `from` s before the
 *  lift-off ends, so it never parks (sweep 9: a dead 1.1 s hover, then a jump) */
const POISE = { drift: 0.1, up: 0.012, from: 0.25, dur: 1.0 };
/** the taps: leaves for the tap spot this long before "but", arriving in REACH_TAP (one slow stroke; it overlaps the drift);
 *  the pad hovers TAP_HOVER above the tile */
const REACH_LEAD = 0.5;
const REACH_TAP = 1.2;
/** how far the hand rises on its way to the tap spot (world): over the piece's base, not through it */
const REACH_ARC = 0.07;
const TAP_HOVER = 0.022;
/** "game" (light) and "bag" (firm): the pad's rise above the tile (world), rise and fall times. The finger stays down after the second.
 *  Small: a finger tap, not an arm's (sweep 9; they were 0.034 and 0.058) */
export const TAPS = {
  light: { lift: 0.03, rise: 0.2, fall: 0.19, dwell: 0.05, after: 0.022, back: 0.22 },
  firm: { lift: 0.042, rise: 0.22, fall: 0.2, dwell: 0.05, after: 0, back: 0.1 },
};
/**
 * who carries the pad's height in a tap (sweep 9: the root was solved from the pad, so the whole hand dropped with the finger):
 * the back of the hand `root` of it, late (`rootLag`) and softened over `rootTau` (a hand is heavier than a finger, so after the pad
 * lands the hand settles over a few frames while the pad stays put); the wrist `wrist` of it, a touch early (`wristLead`); the index's
 * knuckle the rest, solved each frame so the pad meets the tile exactly, its middle joint following at `pip` of the knuckle's angle.
 * The other fingers follow the index's knuckle at `sympathy`, `sympathyLag` behind; `press` bends the end joint back under the pad's weight
 */
const TAP_SHARE = { root: 0.12, rootLag: 0.04, rootTau: 0.08, wrist: 0.08, wristLead: 0.025, pip: 0.2, sympathy: 0.16, sympathyLag: 0.035, press: 0.1 };
/** the tap rig takes over from the reach over this long, ending as the reach arrives */
const TAP_BLEND = 0.25;
/** after "bag" the finger rests this long, then the hand leaves over this long (one bell, its peak before the cut at 21.75) */
const WITHDRAW = [0.26, 0.95] as const;
/** the wrist's limits (the forearm points back at the elbow; the wrist bends to suit, softly up to these) */
const WRIST = { flex: 0.95, dev: 0.42 };
/** the slow wander of a hand in the air (world, rad) */
const WANDER = { pos: 0.005, rot: 0.009, fingers: 0.012 };
/** the piece's swing from the pinch while it's in the air */
const SWING = { freq: 1.6, zeta: 0.38, len: 0.09, max: 0.12 };

export interface Words {
  I: number;
  apes: number;
  its: number;
  take: number;
  moves: number;
  but: number;
  game2: number;
  bag: number;
}
export interface IntroStage {
  /** the pinch point (the piece's head) resting on squares 0 and 1 */
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  yaw0: number;
  yaw1: number;
  neck: THREE.Vector3;
  /** where the index taps */
  tap: THREE.Vector3;
  /** the god's shoulder and elbow while he carries, and the elbow while he taps (world) */
  shoulder: THREE.Vector3;
  elbow: THREE.Vector3;
  elbowTap: THREE.Vector3;
}

export interface IntroHandState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  pose: HandPose;
  piece: { pos: THREE.Vector3; quat: THREE.Quaternion };
  /** 0 on a contact, 1 in the air */
  free: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const yawQ = (y: number) => new THREE.Quaternion().setFromAxisAngle(UP, y);

/** a hand reaching at `target` from the shoulder: fingers `pitch` below level, rolled `roll` (+ thumb side down), its heading `yaw` to the left */
function reachQuat(S: IntroStage, target: THREE.Vector3, pitch: number, roll: number, yaw = 0) {
  const h = target.clone().sub(S.shoulder).setY(0).normalize().applyAxisAngle(UP, yaw);
  const F = h.multiplyScalar(Math.cos(pitch)).setY(-Math.sin(pitch));
  const q = handQuat(F, UP);
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -roll));
}

/** the poses, solved once */
function buildPoses() {
  // the pinch: the index curled in, the thumb's pad across from its pad, a piece's head between them
  const pick = RH_POSES.pinch();
  pick.fingers[0].flex = [0.9, 0.85, 0.5];
  const padI = padLocal(0, boneFrames(pick));
  const across = new THREE.Vector3(-0.0005, -0.0035, -0.0105);
  solveThumbTo(pick, padI.clone().add(across), { face: across.clone().normalize().negate() });
  const padT = padLocal(4, boneFrames(pick));
  const pinch = padI.clone().add(padT).multiplyScalar(0.5);
  // the point: index out, the rest loosely in, the thumb resting against the middle finger
  const point = RH_POSES.point();
  point.fingers[0].flex = [0.26, 0.24, 0.12];
  // open, after letting go: fingers relaxed, a touch open
  const open = RH_POSES.rest();
  open.fingers[0].flex = [0.34, 0.42, 0.24];
  open.thumb = { flex0: 0.3, swing: -0.25, roll: -0.5, flex: [0.25, 0.22] };
  const away = RH_POSES.rest();
  return { pick, point, open, away, pinch };
}

/** a stroke of `d` over [t0, t0 + dur] on a minimum-jerk bell (warped by `skew` < 1 to put the speed's peak earlier) */
const stroke = (t: number, t0: number, dur: number, skew = 1) => minJerk(Math.pow(clamp01((t - t0) / dur), skew));
/** a swell 0 → 1 → 0 over [t0, t0 + dur], flat at both ends, its top `peak` of the way in */
const swell = (t: number, t0: number, dur: number, peak = 0.5) => {
  const u = clamp01((t - t0) / dur);
  const x = u < peak ? (0.5 * u) / peak : 0.5 + (0.5 * (u - peak)) / (1 - peak);
  const s = Math.sin(Math.PI * x);
  return s * s;
};
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const rotZ = (a: number) => new THREE.Quaternion().setFromAxisAngle(Z_AXIS, a);

export function buildIntroPath(S: IntroStage, T: Words) {
  const P = buildPoses();
  const qPick0 = reachQuat(S, S.p0, 0.72, 0.18);
  const qPick1 = reachQuat(S, S.p1, 0.72, 0.18);
  const qTap = reachQuat(S, S.tap, 0.64, -0.04, 0.72);
  const atPinch = (p: THREE.Vector3, q: THREE.Quaternion) => p.clone().sub(P.pinch.clone().multiplyScalar(HAND_SCALE).applyQuaternion(q));
  const tilt = (q: THREE.Quaternion, a: number) => q.clone().multiply(rotZ(a));
  const back0 = S.shoulder.clone().sub(S.p0).setY(0).normalize();
  const back1 = S.shoulder.clone().sub(S.p1).setY(0).normalize();

  const r0 = atPinch(S.p0, qPick0);
  const r1 = atPinch(S.p1, qPick1);
  const tEnter = T.I - ENTER;
  // the soft regrip
  const tRel0 = T.apes + RELEASE_AFTER;
  const tLift0 = tRel0 + LIFTOFF.lag;
  const tDown0 = T.its - REGRIP.down;
  // the carry
  const tM0 = T.its + CARRY.after;
  const tRel1 = T.moves + RELEASE_AFTER;
  const tLift1 = tRel1 + LIFTOFF.lag;
  const tUp1 = tLift1 + LIFTOFF.dur;
  const tPoise = tUp1 - POISE.from;
  const tReach0 = T.but - REACH_LEAD;
  const tReach1 = tReach0 + REACH_TAP;
  const tOut0 = T.bag + WITHDRAW[0];
  const tOut1 = tOut0 + WITHDRAW[1];

  const up0 = new THREE.Vector3().addScaledVector(UP, REGRIP.up).addScaledVector(back0, REGRIP.back);
  const up1 = r1.clone().addScaledVector(UP, LIFTOFF.up).addScaledVector(back1, LIFTOFF.back);

  // ---- the taps' rig: the knuckle solved so the pad meets its height exactly; the back of the hand and the wrist take small shares
  const taps: Tap[] = [
    { t: T.game2, ...TAPS.light },
    { t: T.bag, ...TAPS.firm },
  ];
  const ZERO = new THREE.Vector3();
  /** the lowest point of the index pad, in the world, for a hand at root, q, pose (a pitched finger meets the tile near its end) */
  const padAt = (root: THREE.Vector3, q: THREE.Quaternion, pose: HandPose) => {
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(q.clone().invert());
    return padToward(0, boneFrames(pose), down).multiplyScalar(HAND_SCALE).applyQuaternion(q).add(root);
  };
  /** the pose with the index's knuckle lifted by d (rad), its middle joint following, its end joint pressed back, the others following */
  const lifted = (base: HandPose, d: number, press: number, others: number): HandPose => {
    const L: HandPose = { fingers: base.fingers.map((f) => ({ yaw: f.yaw, flex: [...f.flex] as [number, number, number], roll: f.roll })), thumb: { ...base.thumb, flex: [...base.thumb.flex] as [number, number] }, armDir: base.armDir };
    L.fingers[0].flex[0] -= d;
    L.fingers[0].flex[1] -= TAP_SHARE.pip * d;
    L.fingers[0].flex[2] -= TAP_SHARE.press * press;
    for (let f = 1; f < 4; f++) L.fingers[f].flex[0] -= others * (1 - 0.2 * (f - 1));
    return L;
  };
  // the root with the pad on the tap spot (the point pose as it is): the hand's place through the taps
  const R0 = S.tap.clone().sub(padAt(ZERO, qTap, P.point));
  const y0 = padAt(R0, qTap, P.point).y;
  const EPS = 0.02;
  /** how far the pad rises per rad of the wrist and per rad of the knuckle (world) */
  const gW = (padAt(R0, tilt(qTap, EPS), P.point).y - y0) / EPS;
  const gM = (padAt(R0, qTap, lifted(P.point, EPS, 0, 0)).y - y0) / EPS;
  const hAt = (s: number) => tapCurve(s, taps, TAP_HOVER).h;
  const knuckleShare = 1 - TAP_SHARE.root - TAP_SHARE.wrist;
  const rootTap = (t: number) => R0.clone().addScaledVector(UP, TAP_SHARE.root * bellN(t - TAP_SHARE.rootLag, (s) => [hAt(s)], TAP_SHARE.rootTau)[0]);
  const tapRig = (t: number, base: HandPose, qBase: THREE.Quaternion) => {
    const c = tapCurve(t, taps, TAP_HOVER);
    const root = rootTap(t);
    const q = tilt(qBase, (TAP_SHARE.wrist * hAt(t + TAP_SHARE.wristLead)) / gW);
    const others = ((knuckleShare * hAt(t - TAP_SHARE.sympathyLag)) / gM) * TAP_SHARE.sympathy;
    const target = S.tap.y + c.h;
    const f = (d: number) => padAt(root, q, lifted(base, d, c.press, others)).y - target;
    // a few secant steps from the linear guess
    let d0 = 0, f0 = f(0);
    let d1 = -f0 / gM, f1 = f(d1);
    for (let i = 0; i < 5 && Math.abs(f1) > 1e-7 && f1 !== f0; i++) {
      const d2 = d1 - (f1 * (d1 - d0)) / (f1 - f0);
      d0 = d1;
      f0 = f1;
      d1 = d2;
      f1 = f(d1);
    }
    return { root, quat: q, pose: lifted(base, d1, c.press, others) };
  };
  const rTap = rootTap(tReach1);
  const away = S.shoulder.clone().sub(R0).setY(0).normalize();
  const rOut = R0.clone().addScaledVector(away, 0.72).addScaledVector(UP, 0.62);
  const poise = up1.clone().lerp(rTap, POISE.drift).addScaledVector(UP, POISE.up);

  // ---- the root: the carry in on its keys, then overlapping strokes (a real arm blends one move into the next; no stroke waits
  // for the last to stop unless the hand is on the board)
  const enterKeys: TrackKey[] = [
    { t: tEnter, v: r0.clone().add(ENTER_FROM).toArray() },
    { t: T.apes - HOVER_LEAD, v: r0.clone().add(HOVER).toArray() },
    { t: T.apes, v: r0.toArray(), stop: true },
  ];
  const strokes: { t0: number; dur: number; d: THREE.Vector3; skew?: number }[] = [
    // the soft regrip: up and back, then down onto the piece, the two overlapping
    { t0: tLift0, dur: REGRIP.rise, d: up0 },
    { t0: tDown0, dur: REGRIP.down, d: up0.clone().negate() },
    // the carry
    { t0: tM0, dur: T.moves - tM0, d: r1.clone().sub(r0), skew: CARRY.skew },
    // lift off, drift while deciding, reach
    { t0: tLift1, dur: LIFTOFF.dur, d: up1.clone().sub(r1) },
    { t0: tPoise, dur: POISE.dur, d: poise.clone().sub(up1) },
    { t0: tReach0, dur: REACH_TAP, d: rTap.clone().sub(poise) },
    // into the tap rig's place (the rig holds the hand by then), then away
    { t0: tReach1 + 0.1, dur: 0.2, d: R0.clone().sub(rTap) },
    { t0: tOut0, dur: WITHDRAW[1], d: rOut.clone().sub(R0), skew: 0.9 },
  ];
  const rootRaw = (t: number) => {
    const v = trackV(t, enterKeys);
    for (const k of strokes) {
      const e = stroke(t, k.t0, k.dur, k.skew);
      if (e > 0) for (let i = 0; i < 3; i++) v[i] += k.d.getComponent(i) * e;
    }
    // the carry lifts the piece on its own softer swell; the reach arcs over the piece's base
    v[1] += CARRY.lift * swell(t, tM0, T.moves - tM0, 0.42);
    v[1] += REACH_ARC * swell(t, tReach0, REACH_TAP, 0.45);
    return v;
  };

  const qUp1 = tilt(qPick1, LIFTOFF.tip);
  const qOut = reachQuat(S, rOut, 0.3, 0.05);
  const slerpK = (a: THREE.Quaternion, b: THREE.Quaternion, k: number) => (k <= 0 ? a : k >= 1 ? b : a.clone().slerp(b, k));
  const quatRaw = (t: number) => {
    if (t < tM0) return tilt(qPick0, REGRIP.tip * swell(t, tLift0, T.its - tLift0, 0.42));
    if (t < tRel1) return tilt(slerpK(qPick0, qPick1, stroke(t, tM0, T.moves - tM0 - CARRY.lead, CARRY.skew)), CARRY.tip * swell(t, tM0, T.moves - tM0, 0.42));
    if (t < tReach0) return slerpK(qPick1, qUp1, stroke(t, tRel1, tUp1 - tRel1));
    if (t < tOut0) return slerpK(qUp1, qTap, stroke(t, tReach0, REACH_TAP - 0.12));
    return slerpK(qTap, qOut, stroke(t, tOut0, WITHDRAW[1] - 0.1));
  };

  const vPick = poseVec(P.pick), vOpen = poseVec(P.open), vPoint = poseVec(P.point), vAway = poseVec(P.away);
  /** per-digit progress toward `to` from `from` */
  const blend = (from: number[], to: number[], k: number[]) => {
    const out = from.slice();
    const slot = [0, 5, 10, 15, 20, 25];
    for (let d = 0; d < 5; d++) for (let i = slot[d]; i < slot[d + 1]; i++) out[i] = from[i] + (to[i] - from[i]) * k[d];
    out[28] = from[28] + (to[28] - from[28]) * k[4];
    return out;
  };
  const tClose = T.its + 0.02 - REGRIP.close - LAG_CLOSE[3];
  const POINT_LAG = [0, 0.09, 0.15, 0.2, 0.05];
  const tPoint = tReach0 + 0.15;
  const pointDur = REACH_TAP - 0.15 - POINT_LAG[3] - 0.15;
  const poseRaw = (t: number) => {
    // held → open → (pre-shaping) held → open → pointing → away, each digit on its own clock
    if (t < tRel0) return vPick;
    if (t < tDown0) return blend(vPick, vOpen, digitClock(t, tRel0, RELEASE_DUR, LAG_OPEN));
    if (t < tM0) {
      // on the way down the fingers pre-shape to the piece, then close on it as the hand arrives
      const a = digitClock(t, tDown0, REGRIP.down * 0.8, LAG_CLOSE);
      const b = digitClock(t, tClose, REGRIP.close, LAG_CLOSE);
      return blend(vOpen, vPick, a.map((x, i) => REGRIP.preshape * x + (1 - REGRIP.preshape) * b[i]));
    }
    if (t < tRel1) return vPick;
    if (t < tPoint) return blend(vPick, vOpen, digitClock(t, tRel1, RELEASE_DUR, LAG_OPEN));
    if (t < tOut0) return blend(vOpen, vPoint, digitClock(t, tPoint, pointDur, POINT_LAG));
    return blend(vPoint, vAway, digitClock(t, tOut0 + 0.03, 0.55, [0.05, 0.1, 0.15, 0.2, 0]));
  };

  /** the pinch point at rest in a hand at `root`, `quat` */
  const pinchAt = (root: ArrayLike<number>, q: THREE.Quaternion, out = new THREE.Vector3()) => out.copy(P.pinch).multiplyScalar(HAND_SCALE).applyQuaternion(q).add(_a.set(root[0], root[1], root[2]));

  /** the wrist bent so the forearm points back at the elbow, softly limited (in the hand's frame) */
  const armFor = (pos: THREE.Vector3, quat: THREE.Quaternion, e: THREE.Vector3) => {
    const d = e.clone().sub(pos).normalize().applyQuaternion(quat.clone().invert());
    const soft = (x: number, m: number) => m * Math.tanh(x / m);
    const flex = soft(Math.atan2(d.y, -d.x), WRIST.flex);
    const dev = soft(Math.atan2(d.z, Math.hypot(d.x, d.y)), WRIST.dev);
    return [-Math.cos(flex) * Math.cos(dev), Math.sin(flex) * Math.cos(dev), Math.sin(dev)];
  };

  const heldA: [number, number] = [tEnter - 1, T.apes + SMOOTH.root + 0.01];
  const heldB: [number, number] = [tM0 - SMOOTH.root - 0.01, T.moves + SMOOTH.root + 0.01];
  const rest0 = { pos: S.p0.clone().sub(S.neck.clone().applyQuaternion(yawQ(S.yaw0))), quat: yawQ(S.yaw0) };
  const rest1 = { pos: S.p1.clone().sub(S.neck.clone().applyQuaternion(yawQ(S.yaw1))), quat: yawQ(S.yaw1) };

  const pinchRaw = (s: number) => pinchAt(rootRaw(s), quatRaw(s), new THREE.Vector3());

  function at(t: number): IntroHandState {
    const quat0 = bellQ(t, quatRaw, SMOOTH.quat);
    const v = bellN(t, poseRaw, SMOOTH.pose);
    let root = bellN(t, rootRaw, SMOOTH.root);
    // in the air: the slow wander; on a contact it fades out (a held hand keeps its grip)
    const onA = 1 - minJerk((t - T.apes) / 0.2) * (1 - minJerk((t - tDown0) / 0.5));
    const free = Math.max(0, Math.min(1, t < T.apes ? 1 : t < T.its ? 1 - onA : t < T.moves ? 0 : minJerk((t - tRel1) / 0.3)));
    const tapW = minJerk((t - (tReach1 - TAP_BLEND)) / TAP_BLEND) * (1 - minJerk((t - tOut0) / 0.05));
    const wa = free * (1 - tapW);
    const quat = quat0.clone();
    if (wa > 0) {
      const w = WANDER.rot * wa;
      quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(drift(t, 4) * w, drift(t, 5) * w, drift(t, 6) * w)));
      root = [root[0] + drift(t, 1) * WANDER.pos * wa, root[1] + drift(t, 2) * WANDER.pos * wa, root[2] + drift(t, 3) * WANDER.pos * wa];
    }
    let pose = vecPose(v);
    if (tapW > 0) {
      // the taps: the knuckle does them (solved, so the pad lands exactly on the tile), the back of the hand and the wrist follow a little
      const rig = tapRig(t, pose, quat0);
      root = [root[0] + (rig.root.x - root[0]) * tapW, root[1] + (rig.root.y - root[1]) * tapW, root[2] + (rig.root.z - root[2]) * tapW];
      quat.slerp(rig.quat, tapW);
      pose = vecPose(mixVec(poseVec(pose), poseVec(rig.pose), tapW));
    }
    if (free > 0)
      for (let f = 1; f < 4; f++) {
        pose.fingers[f].flex[1] += drift(t, 8 + f) * WANDER.fingers * free;
        pose.fingers[f].flex[2] += drift(t, 8 + f) * WANDER.fingers * 0.66 * free;
      }
    const pos = new THREE.Vector3(root[0], root[1], root[2]);
    const elbow = S.elbow.clone().lerp(S.elbowTap, minJerk((t - tReach0) / REACH_TAP)).lerp(S.elbow, minJerk((t - tOut0) / WITHDRAW[1]));
    pose.armDir = armFor(pos, quat, elbow) as [number, number, number];
    // the piece: hangs from the pinch while held (no slide, by construction), rests on its square otherwise
    let piece = t < heldA[1] ? null : t < heldB[0] ? rest0 : t < heldB[1] ? null : rest1;
    if (!piece) {
      const p = pinchAt(root, quat);
      const u = stroke(t, tM0, T.moves - tM0, CARRY.skew);
      const yaw = t < heldA[1] ? S.yaw0 : S.yaw0 + (S.yaw1 - S.yaw0) * u;
      const off = THREE.MathUtils.clamp((p.y - S.p0.y) / 0.04, 0, 1);
      let phi = 0;
      if (off > 0) {
        const lag = followV3(t, pinchRaw, { freq: SWING.freq, zeta: SWING.zeta, hz: 120 }).sub(p);
        const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);
        phi = THREE.MathUtils.clamp(lag.dot(new THREE.Vector3().crossVectors(axis, UP).normalize()) / -SWING.len, -SWING.max, SWING.max) * off;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(quat), phi).multiply(yawQ(yaw));
        piece = { pos: p.clone().sub(S.neck.clone().applyQuaternion(q)), quat: q };
      } else {
        const q = yawQ(yaw);
        piece = { pos: p.clone().sub(S.neck.clone().applyQuaternion(q)), quat: q };
      }
    }
    return { pos, quat, pose, piece, free };
  }
  return { at, tOut1, tEnter, poses: P };
}
