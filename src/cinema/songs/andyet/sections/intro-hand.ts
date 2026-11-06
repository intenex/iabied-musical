import * as THREE from 'three';
import { ANATOMY, boneFrames, boneOf, type HandPose } from '../../../heroes/ay-hand.ts';
import { RH_POSES, solveThumbTo, padLocal, padToward } from '../../../heroes/hand-real.ts';
import { bellN, bellQ, digitClock, drift, handQuat, LAG_CLOSE, LAG_OPEN, poseVec, tapCurve, trackV, vecPose, type Tap, type TrackKey } from '../../../kit/hand-motion.ts';
import { followV3, minJerk } from '../../../kit/motion.ts';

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
/** then the hand lifts off: up, back toward the god (world), over LIFTOFF_DUR, its fingers tipping up (rad at the wrist) */
const LIFTOFF = { up: 0.085, back: 0.055, dur: 0.62, tip: 0.2, lag: 0.05 };
/** the regrip: back down over this long, the fingers closing to arrive by "it's" */
const REGRIP = 0.6;
/** the move: from "take" + this, touching down on "moves"; the piece lifted this high on the way */
const MOVE_FROM = 0.28;
const MOVE_LIFT = 0.05;
/** the taps: leaves for the tap spot this long before "but", arriving in REACH_TAP; the pad hovers TAP_HOVER above the tile */
const REACH_LEAD = 0.15;
const REACH_TAP = 0.85;
/** how far the hand rises on its way to the tap spot (world): over the piece's base, not through it */
const REACH_ARC = 0.085;
const TAP_HOVER = 0.022;
/** "game" (light) and "bag" (firm): the pad's rise (world), rise and fall times. The finger stays down after the second */
export const TAPS = {
  light: { lift: 0.034, rise: 0.2, fall: 0.17, dwell: 0.05, after: 0.022, back: 0.24 },
  firm: { lift: 0.058, rise: 0.22, fall: 0.17, dwell: 0.05, after: 0, back: 0.1 },
};
/** how a tap's height is shared (rad per metre of pad height, on the real hand): the knuckle does most of it, the wrist helps, a little before */
const TAP_SHARE = { mcp: 6.4, pip: 1.2, wrist: 1.7, wristLead: 0.022, sympathy: 0.16, sympathyLag: 0.035, press: 0.1 };
/** after "bag" the finger rests this long, then the hand leaves over this long */
const WITHDRAW = [0.32, 1.05] as const;
/** the wrist's limits (the forearm points back at the elbow; the wrist bends to suit, softly up to these) */
const WRIST = { flex: 0.95, dev: 0.42 };
/** the slow wander of a hand in the air (world, rad) */
const WANDER = { pos: 0.0028, rot: 0.007, fingers: 0.012 };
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

export function buildIntroPath(S: IntroStage, T: Words) {
  const P = buildPoses();
  const qPick0 = reachQuat(S, S.p0, 0.72, 0.18);
  const qPick1 = reachQuat(S, S.p1, 0.72, 0.18);
  const qTap = reachQuat(S, S.tap, 0.64, -0.04, 0.72);
  const atPinch = (p: THREE.Vector3, q: THREE.Quaternion) => p.clone().sub(P.pinch.clone().multiplyScalar(HAND_SCALE).applyQuaternion(q));
  const tilt = (q: THREE.Quaternion, a: number) => q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
  const back0 = S.shoulder.clone().sub(S.p0).setY(0).normalize();
  const back1 = S.shoulder.clone().sub(S.p1).setY(0).normalize();

  const r0 = atPinch(S.p0, qPick0);
  const r1 = atPinch(S.p1, qPick1);
  const tEnter = T.I - ENTER;
  const tRel0 = T.apes + RELEASE_AFTER;
  const tLift0 = tRel0 + LIFTOFF.lag;
  const tUp0 = tLift0 + LIFTOFF.dur;
  const tDown0 = T.its - REGRIP;
  const tM0 = T.take + MOVE_FROM;
  const tRel1 = T.moves + RELEASE_AFTER;
  const tLift1 = tRel1 + LIFTOFF.lag;
  const tUp1 = tLift1 + LIFTOFF.dur;
  const tReach0 = T.but - REACH_LEAD;
  const tReach1 = tReach0 + REACH_TAP;
  const tOut0 = T.bag + WITHDRAW[0];
  const tOut1 = tOut0 + WITHDRAW[1];

  const up0 = r0.clone().addScaledVector(UP, LIFTOFF.up).addScaledVector(back0, LIFTOFF.back);
  const up1 = r1.clone().addScaledVector(UP, LIFTOFF.up).addScaledVector(back1, LIFTOFF.back);
  const mid = r0.clone().lerp(r1, 0.5).addScaledVector(UP, MOVE_LIFT);

  // the tapping hand at the hover: solved from the pad (the end of the reach and the start of the taps)
  const taps: Tap[] = [
    { t: T.game2, ...TAPS.light },
    { t: T.bag, ...TAPS.firm },
  ];
  const padPose = (t: number) => tapPose(t, taps, P.point);
  const padSolve = (t: number, q: THREE.Quaternion, pose: HandPose, h: number) => {
    // the part of the fingertip lowest in the world (a pitched finger meets the tile near its end)
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(q.clone().invert());
    const pad = padToward(0, boneFrames(pose), down).multiplyScalar(HAND_SCALE).applyQuaternion(q);
    return _a.copy(S.tap).setY(S.tap.y + h).sub(pad).clone();
  };
  const rTap = padSolve(tReach1, qTap, P.point, TAP_HOVER);
  const rOutFrom = padSolve(tOut0, qTap, padPose(tOut0).pose, 0);
  const away = S.shoulder.clone().sub(rOutFrom).setY(0).normalize();
  const rOut = rOutFrom.clone().addScaledVector(away, 0.72).addScaledVector(UP, 0.62);

  const keys: TrackKey[] = [
    { t: tEnter, v: r0.clone().add(ENTER_FROM).toArray() },
    { t: T.apes - HOVER_LEAD, v: r0.clone().add(HOVER).toArray() },
    { t: T.apes, v: r0.toArray(), stop: true },
    { t: tLift0, v: r0.toArray(), stop: true },
    { t: tUp0, v: up0.toArray(), stop: true },
    { t: tDown0, v: up0.toArray(), stop: true },
    { t: T.its, v: r0.toArray(), stop: true },
    { t: tM0, v: r0.toArray(), stop: true },
    { t: (tM0 + T.moves) / 2, v: mid.toArray() },
    { t: T.moves, v: r1.toArray(), stop: true },
    { t: tLift1, v: r1.toArray(), stop: true },
    { t: tUp1, v: up1.toArray(), stop: true },
    { t: tReach0, v: up1.toArray(), stop: true },
    { t: tReach1, v: rTap.toArray(), stop: true },
    { t: tOut0, v: rOutFrom.toArray(), stop: true },
    { t: tOut1, v: rOut.toArray(), stop: true },
  ];
  // an arc on the reach to the tap spot: rising a little, not a straight slide
  const rootRaw = (t: number) => {
    const v = trackV(t, keys);
    if (t > tReach0 && t < tReach1) v[1] += REACH_ARC * Math.sin(Math.PI * minJerk((t - tReach0) / REACH_TAP));
    return v;
  };

  const qUp0 = tilt(qPick0, LIFTOFF.tip);
  const qUp1 = tilt(qPick1, LIFTOFF.tip);
  const qOut = reachQuat(S, rOut, 0.3, 0.05);
  const qKeys: { t: number; q: THREE.Quaternion }[] = [
    { t: tEnter, q: qPick0 },
    { t: T.apes, q: qPick0 },
    { t: tRel0, q: qPick0 },
    { t: tUp0, q: qUp0 },
    { t: tDown0, q: qUp0 },
    { t: T.its, q: qPick0 },
    { t: tM0, q: qPick0 },
    { t: T.moves, q: qPick1 },
    { t: tRel1, q: qPick1 },
    { t: tUp1, q: qUp1 },
    { t: tReach0, q: qUp1 },
    { t: tReach1 - 0.12, q: qTap },
    { t: tOut0, q: qTap },
    { t: tOut1 - 0.1, q: qOut },
  ];
  const quatRaw = (t: number) => {
    if (t <= qKeys[0].t) return qKeys[0].q;
    for (let i = 0; i < qKeys.length - 1; i++) {
      const a = qKeys[i], b = qKeys[i + 1];
      if (t < b.t) return a.q === b.q ? a.q : a.q.clone().slerp(b.q, minJerk((t - a.t) / (b.t - a.t)));
    }
    return qKeys[qKeys.length - 1].q;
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
  const poseRaw = (t: number) => {
    // held → open → held → open → pointing → away, each digit on its own clock
    if (t < tRel0) return vPick;
    if (t < tDown0) return blend(vPick, vOpen, digitClock(t, tRel0, RELEASE_DUR, LAG_OPEN));
    if (t < T.its + 0.02) return blend(vOpen, vPick, digitClock(t, T.its - 0.3, 0.26, LAG_CLOSE));
    if (t < tRel1) return vPick;
    if (t < tReach0) return blend(vPick, vOpen, digitClock(t, tRel1, RELEASE_DUR, LAG_OPEN));
    if (t < tReach1) return blend(vOpen, vPoint, digitClock(t, tReach0 + 0.1, 0.62, [0, 0.09, 0.15, 0.2, 0.05]));
    if (t < tOut0) return vPoint;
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
    const onA = 1 - minJerk((t - T.apes) / 0.2) * (1 - minJerk((t - tDown0) / 0.4));
    const free = Math.max(0, Math.min(1, t < T.apes ? 1 : t < T.its ? 1 - onA : t < T.moves ? 0 : minJerk((t - tRel1) / 0.3)));
    const tapW = minJerk((t - (tReach1 - 0.14)) / 0.14) * (1 - minJerk((t - tOut0) / 0.05));
    const wa = free * (1 - tapW);
    const quat = quat0.clone();
    if (wa > 0) {
      const w = WANDER.rot * wa;
      quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(drift(t, 4) * w, drift(t, 5) * w, drift(t, 6) * w)));
      root = [root[0] + drift(t, 1) * WANDER.pos * wa, root[1] + drift(t, 2) * WANDER.pos * wa, root[2] + drift(t, 3) * WANDER.pos * wa];
    }
    let pose = vecPose(v);
    if (tapW > 0) {
      // the taps: the index's knuckle does most of the work, the wrist helps, the others follow a little; the root is
      // solved from the pad, so the pad lands exactly on the tile
      const tp = tapPose(t, taps, pose);
      pose = tp.pose;
      const qq = quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tp.wrist));
      const rr = padSolve(t, qq, pose, tp.h);
      root = [root[0] + (rr.x - root[0]) * tapW, root[1] + (rr.y - root[1]) * tapW, root[2] + (rr.z - root[2]) * tapW];
      quat.slerp(qq, tapW);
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
      const u = minJerk((t - tM0) / (T.moves - tM0));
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

/** the pose through the taps: returns the pose with the knuckle and end joint moved, the wrist's angle and the pad's height */
function tapPose(t: number, taps: Tap[], base: HandPose) {
  const P: HandPose = { fingers: base.fingers.map((f) => ({ yaw: f.yaw, flex: [...f.flex] as [number, number, number], roll: f.roll })), thumb: { ...base.thumb, flex: [...base.thumb.flex] as [number, number] }, armDir: base.armDir };
  const c = tapCurve(t, taps, TAP_HOVER);
  const toM = (h: number) => h / HAND_SCALE;
  const hm = toM(c.h);
  P.fingers[0].flex[0] -= TAP_SHARE.mcp * hm;
  P.fingers[0].flex[1] -= TAP_SHARE.pip * hm;
  // the pad flattens on the surface: the end joint gives a little
  P.fingers[0].flex[2] -= TAP_SHARE.press * c.press;
  const later = toM(tapCurve(t - TAP_SHARE.sympathyLag, taps, TAP_HOVER).h);
  for (let f = 1; f < 4; f++) P.fingers[f].flex[0] -= TAP_SHARE.mcp * TAP_SHARE.sympathy * later * (1 - 0.2 * (f - 1));
  const lead = toM(tapCurve(t + TAP_SHARE.wristLead, taps, TAP_HOVER).h);
  return { pose: P, h: c.h, wrist: TAP_SHARE.wrist * lead, press: c.press };
}
