import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutBack, hit, lerp, path, seg, shake, smooth, spring } from '../../../kit/anim.ts';
import {
  GODS,
  GOD_HEX,
  GT,
  SEAT_ANGLE,
  TRACK,
  attachGodTable,
  getGodTable,
  homePos,
  lerpCam,
  seatSurface,
  shoot,
  squarePos,
  squareTangent,
  type CamPose,
  type GodId,
  type GodTable,
  type MaskPose,
} from '../../../heroes/godtable.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { CARDS_LIGHT, HAND_POSES, Hand, cardsReady, mixPose, mixPoseDigits, nudgePose, type HandPose } from '../../../heroes/cards.ts';
import { tipSurfaceLocal } from '../../../heroes/cards-hand.ts';
import { OPEN_ORDER, curveV3, easeIO, followV3, knocks, move, place, reach, springKick, stagger } from '../../../kit/motion.ts';
import { boxOf, contactCheck, gripLocal, handBasis, handForPoint, planeBox, type Sphere } from '../../../kit/contact.ts';
import { INTRO, TABLE } from '../copy.ts';

/**
 * INTRO (0–35.60) · "The gods' table". The ape-god speaks over the organ.
 * Book: Ch. 1's opening parable (which the book flags as never having
 * happened): life on Earth as a game between gods, each sponsoring a
 * species; an obscure ape-god says "It's going to take me a few more moves,
 * but I think I've got this game in the bag", and there is "a confused
 * silence, as many gods looked over the gameboard trying to see what they had
 * missed".
 *
 * Shots (all hits keyed to the aligned words, by text; fallbacks in FB):
 *  1 spark   0–~2     black; one small candle catches (the ape-god's: his voice opens the film)
 *  2 crane   ~1.4–12  the camera pulls back and rises over the rim; the engraved planisphere
 *                     glows up from the centre; the table's candles catch round the ring
 *                     ("Imagine, just a fable, a game between gods."); slate A FABLE; on
 *                     "gods" the six masks light one by one, tagged; on "Every god backs a
 *                     creature" a pan from the table's centre across the seats: each god's piece
 *                     lands under its mask, tagged with its creature (TIGERS …)
 *  3a me     "Me?"    low beside the ape-god's seat: a small plain stool between towering
 *                     thrones, its one candle, the APES plate
 *  3b apes   "I backed the apes."  over the ape-god's shoulder: his gold-ringed hand sets a tiny
 *                     ape piece on the rim square 2,000,000 YEARS AGO (contact on "apes")
 *  4 move    "It's going to take me a few more moves."  the hand slides it one square along the
 *                     spiral (lands on "moves"); readout MOVE 1
 *  5 bag     "But I think I've got this game in the bag."  the index taps the table on "bag"; silence
 *  6 peer    21.5–31.6  the confused silence: the masks lean in one after another and peer;
 *                     the camera orbits low round the tiny piece, under their gaze; the board's
 *                     light rakes their faces
 *  7 rise    31.6–35.6  the camera rises to a top-down of the whole board, the ape piece small
 *                     at the rim (the outro mirrors this frame); title No. 02 · AND YET
 *
 * Words on screen: copy.ts INTRO (+ TABLE for the board). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = {
  imagine: 3.58,
  just: 5.48,
  fable: 5.9,
  game: 7.46,
  gods: 8.32,
  every: 10.58,
  creature: 11.62,
  me: 12.08,
  I: 13.66,
  apes: 14.26,
  its: 15.74,
  take: 16.08,
  moves: 17.24,
  but: 19.24,
  game2: 20.34,
  bag: 20.92,
  end: 35.6,
};
/** the ape-god's candle catches */
const SPARK_AT = 0.55;
/** the crane starts pulling back from the flame */
const CRANE_START = 1.5;
/** the board lights from the centre outward over [REVEAL_FROM, "fable" + REVEAL_AFTER_FABLE] */
const REVEAL_FROM = 1.9;
const REVEAL_AFTER_FABLE = 0.7;
/** the table candles catch round the ring from the ape's seat, from "just" to "game" */
const RING_LEAD = 0.15;
/** on "gods" the masks light in this order, this far apart */
const MASK_ORDER: GodId[] = ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'];
const MASK_STEP = 0.16;
/** "Every god backs a creature": the pieces land at their seats from "Every" to "creature" */
const PIECE_DROP = 0.32;
/** "Every god backs a creature": from across the table the camera pans over the seats (look direction θ,
 *  radians, landscape / portrait), each mask framed above its piece; a piece lands as its seat comes in
 *  from the right, LAND_AHEAD before it centres (the two or three it never reaches land off frame) */
const PAN_FROM = { L: (283 / 180) * Math.PI, P: (257 / 180) * Math.PI };
/** the pan's ease per aspect: 9:16 a sine ease, round at its peak (mv-cam-c, window 4: the cubic's speed came to a
 *  point mid-pan, 90 px/f in the narrow frame, the acceleration flipping in one frame); 16:9 the cubic as before */
const PAN_EASE = { L: easeInOutCubic, P: (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u) };
const PAN_TO = { L: (180 / 180) * Math.PI, P: (154 / 180) * Math.PI };
const LAND_AHEAD = 0.26;
/** the pan camera: this far behind the table centre (opposite the seats it looks at), this high, looking at radius PAN_AIM */
const PAN_BACK = 2.7;
const PAN_Y = 1.4;
const PAN_AIM = 4.0;
const PAN_FOV = 62;
/** the pan's tilt (degrees; negative looks down) */
const PAN_TILT = -2.5;
/** "Me?": the camera on the line from the smallpox-god's throne through the ape-god's little chair, behind the
 *  chair, pushing from ME_D[0] to ME_D[1] (metres from the chair) and tilting from ME_TILT[0] to [1] (degrees) */
const ME_D = [3.8, 2.6] as const;
const ME_TILT = [1, -7] as const;
/** "Me?": how far left of the chair the camera looks (radians) */
const ME_YAW = 0.2;
/** "Me?": the camera height (start, end) */
const ME_Y = [0.85, 0.7] as const;
/** "Me?": the warm pool of light over the little chair (HDR power) */
const ME_POOL = 7.5;
/** the pan's shutter (fraction of a frame) */
const PAN_SHUTTER = 0.28;
/** cuts lead the word by */
const CUT_LEAD = 0.12;
/**
 * THE APE-GOD'S HAND, a performance keyed to words, built from kit/motion.ts (arcs, soft landings, the fingers
 * moving one after another, knocks) and kit/contact.ts (the piece hangs from a real pinch: HAND_POSES.pick's
 * grip frame). Beats: carried in from off frame → touchdown on "apes" → the fingers open, the hand lifts off and
 * hovers → it comes back down and closes on the piece by "it's" → lifts it and sets it down one square on
 * "moves" → lets go → the index comes out → a light tap on "game", a firm one on "bag" → the finger stays down
 * a beat → the hand withdraws. Distances are world units (the table is ~6.4 across); times are seconds.
 */
/** the carry enters (off frame) this long before "I", from here (relative to the piece's touchdown point) */
const HAND_ENTER = 0.75;
const HAND_FROM = new THREE.Vector3(0.62, 0.42, 0.62);
/** the carry passes HAND_HOVER[0] above the touchdown HAND_HOVER[1] s before "apes", still sinking, and lands softly */
const HAND_HOVER = [0.085, 0.34] as const;
/** after each touchdown the fingers open this long after the word, over this long (thumb and index first) */
const HAND_RELEASE = [0.16, 0.28] as const;
/** then the hand lifts off: up, back toward the god, over this long, its fingers tipping up this far at the wrist (radians) */
const HAND_LIFTOFF = [0.08, 0.05, 0.45, 0.22] as const;
/** the forearm settles this far at each touchdown (radians at the wrist, a damped spring) */
const HAND_SETTLE = 0.06;
/** the god's elbow, from his seat: the forearm always points back at it (the wrist bends to suit); his velvet sleeve runs
 *  this far up the forearm (hand units) so its end stays out of frame */
const HAND_ELBOW = new THREE.Vector3(0.75, 1.8, 0.4);
const HAND_SLEEVE = 3.0;
/** the regrip: the hand comes back down over this long, its fingers closing on the piece by "it's" (+ offset) */
const HAND_REGRIP = [0.5, 0.0] as const;
/** the move: the carry starts at "take" + MOVE_START (after a small press) and touches down on "moves", lifting the piece this high */
const MOVE_START = 0.3;
const MOVE_LIFT = 0.045;
/** the hand reaches from the god's shoulder: its fingers this far below level (radians) and rolled this far, thumb side down */
const HAND_PITCH = 0.78;
const HAND_ROLL = 0.25;
/** the piece swings from the pinch like a pendulum (frequency Hz, damping, the pivot-to-weight length, the largest swing in radians) */
const SWING = { freq: 1.6, zeta: 0.38, len: 0.09, max: 0.14 };
/** the over-the-shoulder camera drifts right by this much (world, landscape / portrait) between the move and the first tap */
const BAG_AIM = { L: 0.1, P: 0.22 };
/** the taps: the hand takes the tapping shape from "but" + KNOCK_PREP[0] over KNOCK_PREP[1] s, the index pointing this far down */
const KNOCK_PREP = [-0.15, 0.85] as const;
const KNOCK_PITCH = 0.72;
/** for the taps the hand turns its fingers this far to the left (radians) so the index is seen side-on, the elbow out to the right (from the tap spot) */
const KNOCK_YAW = 0.9;
const KNOCK_ELBOW = new THREE.Vector3(0.6, 0.45, 0.3);
/** where the index taps: on the piece's new square, this far along the track and outward from its centre */
const KNOCK_AT = [0.12, 0.05] as const;
/** the taps on "game" (light) and "bag" (firm): the tip hovers KNOCK_FROM above the tile before them; per tap its lift, the wrist's
 *  share of it (radians), the impact, the hover after (the finger stays down after the second) */
const KNOCK_FROM = 0.025;
const KNOCK_TAPS = [
  { lift: 0.04, cock: 0.08, force: 0.7, from: KNOCK_FROM, rest: 0.025 },
  { lift: 0.065, cock: 0.13, force: 1, rest: 0 },
];
/** after "bag" the finger rests this long, then the hand withdraws over this long (out of frame toward the god) */
const HAND_WITHDRAW = [0.32, 0.9] as const;
/** the confused silence: masks lean in from LEAN_FROM (after "bag"), one every LEAN_STEP; all peer from PEER_AT */
const LEAN_FROM = 22.85;
const LEAN_STEP = 1.27;
const LEAN_ORDER: GodId[] = ['bacteria', 'whale', 'scorpion', 'redwood', 'tiger', 'smallpox'];
const PEER_AT = 30.5;
/** the orbit runs to RISE_AT, then the camera rises to the top-down by the section's end */
const ORBIT_FROM = 21.75;
const RISE_AT = 31.6;
/** sizes (the pieces hero is ~1 unit tall; the hand ~1.7 units long) */
const APE_S = 0.38;
const GOD_S = 0.5;
const HAND_S = 0.3;
/** title: from the last downbeat */
const TITLE_AT = 33.05;
/** the grade */
const GRADE = {
  exposure: 1.25,
  bloom: 0.42,
  halation: 0.3,
  vignette: 0.5,
  grain: 0.06,
  contrast: 1.08,
  lift: [0.002, 0.0025, 0.004] as [number, number, number],
};

// ---------------------------------------------------------------- word times
const norm = (s: string) => s.toLowerCase().replace(/[^a-z']/g, '');
type T = typeof FB;
function timesFor(ctx: SectionCtx): T {
  const lines = ctx.clock.linesIn('intro');
  const line = (start: string) => lines.find((l) => norm(l.words[0]?.text ?? '') === start);
  const w = (l: ReturnType<typeof line>, word: string, fb: number, nth = 0) => {
    let k = 0;
    for (const x of l?.words ?? []) if (norm(x.text) === word && k++ === nth) return x.t0;
    return fb;
  };
  const l1 = line('imagine');
  const l2 = line('every');
  const l3 = line("it's");
  const l4 = line('but');
  return {
    imagine: w(l1, 'imagine', FB.imagine),
    just: w(l1, 'just', FB.just),
    fable: w(l1, 'fable', FB.fable),
    game: w(l1, 'game', FB.game),
    gods: w(l1, 'gods', FB.gods),
    every: w(l2, 'every', FB.every),
    creature: w(l2, 'creature', FB.creature),
    me: w(l2, 'me', FB.me),
    I: w(l2, 'i', FB.I),
    apes: w(l2, 'apes', FB.apes),
    its: w(l3, "it's", FB.its),
    take: w(l3, 'take', FB.take),
    moves: w(l3, 'moves', FB.moves),
    but: w(l4, 'but', FB.but),
    game2: w(l4, 'game', FB.game2),
    bag: w(l4, 'bag', FB.bag),
    end: ctx.clock.range('intro')[1] ?? FB.end,
  };
}

// ---------------------------------------------------------------- state (built once)
let gt: GodTable | null = null;
let TT: T | null = null;
let ape: Piece | null = null;
const gods = new Map<GodId, Piece>();
let hand: Hand | null = null;

type Shot = 'crane' | 'creatures' | 'me' | 'apes' | 'bag' | 'peer' | 'rise';
function shotAt(T: T, t: number): Shot {
  if (t < T.every - CUT_LEAD) return 'crane';
  if (t < T.me - CUT_LEAD) return 'creatures';
  if (t < T.I - 0.3) return 'me';
  if (t < T.but - 0.2) return 'apes';
  if (t < ORBIT_FROM) return 'bag';
  if (t < RISE_AT) return 'peer';
  return 'rise';
}

// ---------------------------------------------------------------- the ape-god's hand and the ape piece
const UPV = new THREE.Vector3(0, 1, 0);
/** the pinch's grip frame (hand-local; kit/contact.ts): the piece's head sits at its origin */
const PICK = gripLocal(HAND_POSES.pick, 'pinch');
const PICK_AXIS = new THREE.Vector3(0, 1, 0).applyQuaternion(PICK.quat);
/** the hand as it withdraws after the taps: a loose, natural open curl */
const HAND_AWAY: HandPose = { curl: [0.28, 0.34, 0.42, 0.5], thumb: [0.1, 0.15], spread: 0.32 };
/** the hand once it lets go: relaxed, a touch open */
const LETGO: HandPose = { curl: [0.4, 0.48, 0.55, 0.6], thumb: [0.15, 0.35], spread: 0.25 };
/** where the god's shoulder is (the hand reaches from it) and his elbow (the forearm points back at it) */
const shoulder = () => seatSurface('ape').pos.clone().add(new THREE.Vector3(0.75, 1.2, 0.35));
const elbow = () => seatSurface('ape').pos.clone().add(HAND_ELBOW);
const yawAt = (sq: number) => {
  const tan = squareTangent(sq);
  return Math.atan2(-tan.z, tan.x);
};
const yawQ = (y: number) => new THREE.Quaternion().setFromAxisAngle(UPV, y);

/** the hand's orientation reaching `target` from the god's shoulder: fingers `pitch` below level, rolled `roll` (thumb side
 *  down), its heading turned `yaw` to the left of the line from the shoulder */
function reachQuat(target: THREE.Vector3, pitch: number, roll: number, yaw = 0) {
  const h = target.clone().sub(shoulder()).setY(0).normalize().applyAxisAngle(UPV, yaw);
  const F = h.multiplyScalar(Math.cos(pitch)).setY(-Math.sin(pitch));
  return handBasis(F, UPV).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
}

/** the stage, built once in setup: the piece's pinch point at rest on squares 0 and 1, the hand's orientations, the tap spot */
interface Stage {
  /** the piece's head from its base origin at yaw 0 (world), measured from the piece */
  neck: THREE.Vector3;
  yaw0: number;
  yaw1: number;
  /** the pinch point (the head) resting on square 0 / square 1 */
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  q0: THREE.Quaternion;
  q1: THREE.Quaternion;
  /** where the index taps (on square 1's tile) and the hand's orientation for it */
  tap: THREE.Vector3;
  qTap: THREE.Quaternion;
  /** the elbow while it taps */
  elbowTap: THREE.Vector3;
}
let ST: Stage | null = null;
function buildStage(neck: THREE.Vector3): Stage {
  const yaw0 = yawAt(0);
  const yaw1 = yawAt(1);
  const p0 = squarePos(0).add(neck.clone().applyQuaternion(yawQ(yaw0)));
  const p1 = squarePos(1).add(neck.clone().applyQuaternion(yawQ(yaw1)));
  const tap = squarePos(1).addScaledVector(TRACK[1].tan, KNOCK_AT[0]).addScaledVector(TRACK[1].out, KNOCK_AT[1]).setY(GT.tileY);
  return { neck, yaw0, yaw1, p0, p1, q0: reachQuat(p0, HAND_PITCH, HAND_ROLL), q1: reachQuat(p1, HAND_PITCH, HAND_ROLL), tap, qTap: reachQuat(tap, KNOCK_PITCH, 0, KNOCK_YAW), elbowTap: tap.clone().add(KNOCK_ELBOW) };
}

/** the move from square 0 to square 1 (the pinch point's path: a press, a heavy lift, a soft touchdown on "moves") */
const moveOpts = (S: Stage, T: T) => ({
  from: { pos: S.p0, quat: yawQ(S.yaw0) },
  to: { pos: S.p1, quat: yawQ(S.yaw1) },
  t0: T.take + MOVE_START,
  t1: T.moves,
  lift: MOVE_LIFT,
  release: T.moves + HAND_RELEASE[0],
  releaseDur: HAND_RELEASE[1],
  rock: 0,
  // the piece sits on the board: no press into it (the hand's weight shows at the wrist instead)
  press: 0,
});

/** the pinch point (the piece's head) while the hand carries it in and then while it sits or is moved: a pure path */
function pivotAt(S: Stage, T: T, t: number) {
  if (t <= T.apes) {
    return curveV3(t, [
      { t: T.I - HAND_ENTER, p: S.p0.clone().add(HAND_FROM), d: 'auto' },
      { t: T.apes - HAND_HOVER[1], p: S.p0.clone().add(new THREE.Vector3(0.035, HAND_HOVER[0], 0.03)) },
      { t: T.apes, p: S.p0 },
    ]);
  }
  return place(t, moveOpts(S, T)).obj.pos;
}

/** the piece swinging from the pinch (radians about the pinch axis): the lag of its weight behind the pivot, only while it is off the board */
function swingAt(S: Stage, T: T, t: number, axis: THREE.Vector3) {
  const p = pivotAt(S, T, t);
  const free = clamp01((p.y - S.p0.y) / 0.04);
  if (free <= 0) return 0;
  const lag = followV3(t, (s) => pivotAt(S, T, s), { freq: SWING.freq, zeta: SWING.zeta, hz: 240 }).sub(p);
  const D = new THREE.Vector3().crossVectors(axis, UPV).normalize();
  const phi = -lag.dot(D) / SWING.len;
  return Math.max(-SWING.max, Math.min(SWING.max, phi)) * free;
}

interface HandState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  pose: HandPose;
  /** where the forearm points back to (the elbow; the wrist bends to suit) */
  elbow?: THREE.Vector3;
  /** the piece's frame (its base) while the hand holds it or it sits on the board */
  piece: { pos: THREE.Vector3; quat: THREE.Quaternion };
}

/** the piece's base frame hanging from the pivot (yaw, then a swing about the pinch axis) */
function pieceFrame(S: Stage, pivot: THREE.Vector3, yaw: number, axis: THREE.Vector3, phi: number) {
  const quat = new THREE.Quaternion().setFromAxisAngle(axis, phi).multiply(yawQ(yaw));
  return { pos: pivot.clone().sub(S.neck.clone().applyQuaternion(quat)), quat };
}

/** the piece's turned base, for the contact probe (piece units) */
const APE_BASE = { size: { x: 0.44, y: 0.12, z: 0.44 }, center: { x: 0, y: 0.06, z: 0 } };
/** points round the bottom rim of the piece's base (world), for the probe against the table */
function baseRim(p: Piece): Sphere[] {
  p.group.updateWorldMatrix(true, false);
  const out: Sphere[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    out.push({ c: new THREE.Vector3(Math.cos(a) * 0.22, 0.004, Math.sin(a) * 0.22).applyMatrix4(p.group.matrixWorld), r: 0.001, part: 'ape.rim' });
  }
  return out;
}

/** the hand whose pinch (grip point) is at `grip`, oriented q */
const atGrip = (q: THREE.Quaternion, grip: THREE.Vector3) => handForPoint(q, PICK.pos, grip, HAND_S);

/** after a touchdown on tWord at rest pivot p: the fingers open (thumb and index first) as the hand lifts off, its
 *  fingers tipping up at the wrist, then it hovers, breathing. Returns the hand's frame and pose. */
function letGo(t: number, tWord: number, p: THREE.Vector3, q: THREE.Quaternion) {
  const tR = tWord + HAND_RELEASE[0];
  const d = HAND_RELEASE[1];
  const open = stagger(t, tR, d * 0.6, d * 0.13, OPEN_ORDER);
  const back = shoulder().sub(p).setY(0).normalize();
  const u = easeIO(seg(t, tR, tR + HAND_LIFTOFF[2]), 1.7, 2.6);
  const grip = p
    .clone()
    .addScaledVector(UPV, HAND_LIFTOFF[0] * u + 0.004 * u * Math.sin(Math.PI * 0.9 * (t - tR)))
    .addScaledVector(back, HAND_LIFTOFF[1] * u);
  const tilt = HAND_LIFTOFF[3] * easeIO(seg(t, tR + 0.03, tR + 0.03 + HAND_LIFTOFF[2]), 1.8, 2.4);
  return { pos: atGrip(q, grip), quat: q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -tilt)), pose: mixPoseDigits(HAND_POSES.pick, LETGO, open) };
}

/** the tapping hand: its index pad h above the tap spot, the hand cocked back `cock` radians at the wrist */
function tapFrame(S: Stage, h: number, cock: number, pose: HandPose) {
  const quat = S.qTap.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -cock));
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(quat.clone().invert());
  const pos = handForPoint(quat, tipSurfaceLocal(pose, 0, down), S.tap.clone().add(new THREE.Vector3(0, h, 0)), HAND_S);
  return { pos, quat, pose };
}

/** the hand and the piece at t (every beat keyed to a word; see the HAND_ constants) */
function handAt(S: Stage, T: T, t: number): HandState {
  const h = handPhase(S, T, t);
  // weight: after each touchdown the forearm settles down a touch and comes back (the hand stays on the piece)
  const settle = HAND_SETTLE * (Math.max(0, springKick(t, T.apes, 3, 0.6)) + Math.max(0, springKick(t, T.moves, 3, 0.6)));
  // the forearm always points back at the god's elbow: the wrist bends to suit whatever the hand does
  const A = (h.elbow ?? elbow()).clone().sub(h.pos).normalize().applyQuaternion(h.quat.clone().invert());
  const lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
  h.pose = { ...h.pose, wrist: lim(Math.atan2(A.y, -A.z) - settle, -1.15, 0.8), deviate: lim(Math.asin(lim(-A.x, -1, 1)), -0.6, 0.6) };
  return h;
}
function handPhase(S: Stage, T: T, t: number): HandState {
  const rest0 = pieceFrame(S, S.p0, S.yaw0, UPV, 0);
  // 1 carried in, set down on "apes" (the forearm settles a touch after the touchdown)
  if (t < T.apes + HAND_RELEASE[0]) {
    const pivot = pivotAt(S, T, t);
    const axis = PICK_AXIS.clone().applyQuaternion(S.q0);
    return { pos: atGrip(S.q0, pivot), quat: S.q0, pose: HAND_POSES.pick, piece: t < T.apes ? pieceFrame(S, pivot, S.yaw0, axis, swingAt(S, T, t, axis)) : rest0 };
  }
  // 2 let go, lift off, hover; 3 come back down and close on the piece by "it's"
  const tG = T.its + HAND_REGRIP[1];
  const tG0 = tG - HAND_REGRIP[0];
  if (t < tG0) return { ...letGo(t, T.apes, S.p0, S.q0), piece: rest0 };
  const m = moveOpts(S, T);
  if (t < m.t0 - 0.15) {
    const from = letGo(tG0, T.apes, S.p0, S.q0);
    const r = reach(t, from, { pos: atGrip(S.q0, S.p0), quat: S.q0 }, tG0, HAND_REGRIP[0], { lift: 0.02, closeAt: 0.72, closeDur: 0.16, step: 0.035 });
    const pre = mixPose(from.pose, HAND_POSES.open, 0.15 * r.open);
    return { pos: r.pos, quat: r.quat, pose: mixPoseDigits(pre, HAND_POSES.pick, r.fingers), piece: rest0 };
  }
  // 4 lift it and set it down one square on "moves" (the hand turns with the piece)
  const pl = place(t, m);
  if (t < m.release) {
    const u = easeIO(seg(t, m.t0, m.t1), 2.4, 2.2);
    const q = S.q0.clone().slerp(S.q1, u);
    const axis = PICK_AXIS.clone().applyQuaternion(q);
    const yaw = S.yaw0 + (S.yaw1 - S.yaw0) * easeIO(seg(t, m.t0, m.t1 - 0.05), 2, 2);
    return { pos: atGrip(q, pl.obj.pos), quat: q, pose: HAND_POSES.pick, piece: pieceFrame(S, pl.obj.pos, yaw, axis, swingAt(S, T, t, axis)) };
  }
  const rest1 = pieceFrame(S, S.p1, S.yaw1, UPV, 0);
  // 5 let go, lift off, hover
  const tP0 = T.but + KNOCK_PREP[0];
  if (t < tP0) return { ...letGo(t, T.moves, S.p1, S.q1), piece: rest1 };
  // 6 the index comes out and the hand moves over the tap spot (index first, the others curling in after)
  if (t < tP0 + KNOCK_PREP[1]) {
    const g = letGo(tP0, T.moves, S.p1, S.q1);
    const to = tapFrame(S, KNOCK_FROM, 0, HAND_POSES.tap);
    const r = reach(t, g, to, tP0, KNOCK_PREP[1], { lift: 0.035, lead: 0.25 });
    const k = stagger(t, tP0 + 0.12, 0.42, 0.06, [0, 1.2, 2, 2.6, 0.7]);
    return { pos: r.pos, quat: r.quat, pose: mixPoseDigits(g.pose, HAND_POSES.tap, k), elbow: elbow().lerp(S.elbowTap, r.u), piece: rest1 };
  }
  // 7 a light tap on "game", a firm one on "bag" (the wrist cocks and whips, the knuckles give on contact, the other fingers trail)
  const knockAt = (s: number) => {
    const kn = knocks(s, [T.game2, T.bag], KNOCK_TAPS);
    const pose = nudgePose(HAND_POSES.tap, [0.1 * kn.squash, kn.trail[1], kn.trail[2], kn.trail[3], kn.trail[4]]);
    return tapFrame(S, kn.h, kn.wrist, pose);
  };
  const tW = T.bag + HAND_WITHDRAW[0];
  if (t < tW) return { ...knockAt(t), elbow: S.elbowTap, piece: rest1 };
  // 8 withdraw: up and back toward the god, out of frame, relaxing
  const from = knockAt(tW);
  const u = move(t, tW, tW + HAND_WITHDRAW[1], { pIn: 2.2, pOut: 1.5 });
  const away = shoulder().sub(from.pos).setY(0).normalize();
  const to = from.pos.clone().addScaledVector(away, 0.6).add(new THREE.Vector3(0, 0.5, 0));
  const pos = new THREE.Vector3().lerpVectors(from.pos, to, u).add(new THREE.Vector3(0, 0.05 * Math.sin(Math.PI * u), 0));
  const quat = from.quat.clone().slerp(reachQuat(to, 0.3, 0), easeIO(seg(t, tW, tW + HAND_WITHDRAW[1] * 0.8), 2, 2));
  // it relaxes into a loose open curl as it lifts: the thumb lets go of its tuck first, then the fingers one by one
  const k = stagger(t, tW + 0.03, 0.42, 0.06, [0.6, 1.2, 1.8, 2.4, 0]);
  return { pos, quat, pose: mixPoseDigits(from.pose, HAND_AWAY, k), elbow: S.elbowTap.clone().lerp(elbow(), u), piece: rest1 };
}

// ---------------------------------------------------------------- the masks and the table
function maskPoses(T: T, t: number): Partial<Record<GodId, MaskPose>> {
  const out: Partial<Record<GodId, MaskPose>> = {};
  for (const g of GODS) {
    const k = MASK_ORDER.indexOf(g);
    const on = T.gods + k * MASK_STEP;
    // the light catches with a small flare overshoot, then settles
    const light = smooth(seg(t, on - 0.04, on + 0.22)) + 0.35 * hit(t, on, 0.25);
    const li = LEAN_ORDER.indexOf(g);
    const lean = easeInOutCubic(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    const peer = smooth(seg(t, PEER_AT + li * 0.12, PEER_AT + li * 0.12 + 1.4));
    // they relax a little at the very end (verse 1 takes over)
    const rel = smooth(seg(t, T.end - 1.0, T.end));
    // in the silence the board's light comes up under their faces
    const rake = 1 + 0.4 * smooth(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    out[g] = { light: light * rake, lean: lean * (1 - 0.3 * rel), peer: peer * (1 - 0.5 * rel), turnTo: squarePos(1), turn: 0.6 * lean };
  }
  return out;
}

/** "Me?": the warm pool of light over the ape-god's little chair */
function mePool(T: T, t: number) {
  return { pos: new THREE.Vector3(0.0, 0.3, 3.9), color: new THREE.Color(1.0, 0.62, 0.3), power: ME_POOL * smooth(seg(t, T.me - 0.06, T.me + 0.12)) * (1 - smooth(seg(t, T.its, T.its + 1.0))), range: 1.0 };
}

function candleLevel(T: T, t: number) {
  return (c: { kind: string; pos: THREE.Vector3 }) => {
    if (c.kind !== 'table') return 1;
    // round the ring from the ape-god's seat (θ = 0) both ways
    const th = Math.abs(Math.atan2(c.pos.x, c.pos.z));
    const at = T.just - RING_LEAD + (th / Math.PI) * (T.game - T.just);
    return smooth(seg(t, at, at + 0.35)) + 0.25 * hit(t, at, 0.2);
  };
}

// ---------------------------------------------------------------- camera
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, focus?: number): CamPose => ({ pos, tgt, fov, aperture, focus: focus ?? pos.distanceTo(tgt) });

/** the high wide over the ape-god's seat: every mask in view (16:9), the board an ellipse below */
function wideHigh(P: boolean, u = 0): CamPose {
  return P
    ? pose(V(0.0, 6.0 - 0.3 * u, 11.6 - 0.6 * u), V(0, 1.4, -0.8), 56, 0.03)
    : pose(V(0.0, 5.0 - 0.2 * u, 11.2 - 0.45 * u), V(0, 1.45, -0.6), 46, 0.04);
}

/** the creatures pan's look direction θ at t */
function panAz(T: T, t: number, P: boolean) {
  const k = P ? 'P' : 'L';
  const u = PAN_EASE[k](seg(t, T.every - CUT_LEAD, T.me - CUT_LEAD));
  return lerp(PAN_FROM[k], PAN_TO[k], u);
}
/** when god g's piece lands: as its seat comes in from the right of the pan, or off frame before "Me?" */
const landCache = new Map<string, number>();
function landAt(T: T, g: GodId, P: boolean) {
  const key = `${g}${P ? 'P' : 'L'}`;
  const hit0 = landCache.get(key);
  if (hit0 !== undefined) return hit0;
  const a = SEAT_ANGLE[g];
  const t0 = T.every - CUT_LEAD;
  const t1 = T.me - CUT_LEAD;
  let land = t1 - 0.12;
  if (panAz(T, t0, P) <= a + LAND_AHEAD) land = t0 + PIECE_DROP + 0.05;
  else
    for (let x = t0; x <= t1; x += 1 / 240)
      if (panAz(T, x, P) <= a + LAND_AHEAD) {
        land = Math.max(x, t0 + PIECE_DROP + 0.05);
        break;
      }
  landCache.set(key, land);
  return land;
}
/** "Me?": the camera behind the little chair, on the line from the smallpox throne through it */
function meCam(T: T, t: number) {
  const u = easeInOutCubic(seg(t, T.me - CUT_LEAD, T.I - 0.3));
  const chair = seatSurface('ape').pos;
  const throne = V(Math.sin(SEAT_ANGLE.smallpox) * GT.seatR, 0, Math.cos(SEAT_ANGLE.smallpox) * GT.seatR);
  const dir = V(chair.x - throne.x, 0, chair.z - throne.z).normalize();
  const d = lerp(ME_D[0], ME_D[1], u);
  const y = lerp(ME_Y[0], ME_Y[1], u);
  const pos = V(chair.x + dir.x * d, y, chair.z + dir.z * d);
  const tilt = (lerp(ME_TILT[0], ME_TILT[1], u) / 180) * Math.PI;
  // look a little left of the chair (toward the table), so the chair sits on the right third
  const look = Math.atan2(-dir.x, -dir.z) + ME_YAW;
  const tgt = pos.clone().add(V(Math.sin(look) * 5, 5 * Math.tan(tilt), Math.cos(look) * 5));
  return { pos, tgt, u };
}

/** the camera at sub-frame time t, in shot sh (chosen from the output frame's time: see update) */
function camera(T: T, t: number, P: boolean, sh: Shot): CamPose {
  const candle = V(Math.sin(-0.2) * 2.86, 0.16, Math.cos(-0.2) * 2.86);
  if (sh === 'crane') {
    // the flame macro, then a crane back and up over the rim (the board glowing up below), settling into the high wide
    const u = smooth(seg(t, CRANE_START, T.gods - 0.2));
    const pts = P
      ? [candle.clone().add(V(0.02, 0.0, 0.42)), V(-0.5, 0.45, 3.8), V(-0.25, 1.9, 5.9), V(-0.1, 3.9, 8.6), wideHigh(P).pos]
      : [candle.clone().add(V(0.03, 0.0, 0.34)), V(-0.5, 0.38, 3.5), V(-0.25, 1.55, 5.4), V(-0.1, 3.1, 7.6), wideHigh(P).pos];
    const tg = [candle.clone().add(V(0, 0.04, 0)), V(-0.35, 0.12, 1.9), V(-0.1, 0.1, 0.3), V(0, 0.8, -0.4), wideHigh(P).tgt];
    const pos = path(pts, u);
    const tgt = path(tg, u);
    const drift = new THREE.Vector3(Math.sin(t * 0.6) * 0.006, Math.sin(t * 0.8 + 1) * 0.004, 0);
    const fov = lerp(P ? 52 : 34, wideHigh(P).fov, smooth(u));
    // shallow on the flame, opening up as the room appears
    const ap = lerp(0.012, 0.035, smooth(seg(u, 0.0, 0.5)));
    const c = pose(pos.add(drift), tgt, fov, ap);
    // after the crane lands: a slow push while the masks light and the pieces land
    if (t > T.gods - 0.2) {
      const w = wideHigh(P, smooth(seg(t, T.gods - 0.2, T.me)));
      return w;
    }
    return c;
  }
  if (sh === 'creatures') {
    // from across the table, panning over the seats: each god's mask above its piece, landing on its spot
    const th = panAz(T, t, P);
    const dir = V(Math.sin(th), 0, Math.cos(th));
    const pos = dir.clone().multiplyScalar(-PAN_BACK).setY(PAN_Y);
    const aimD = PAN_AIM + PAN_BACK;
    const tgt = dir.clone().multiplyScalar(PAN_AIM).setY(PAN_Y + aimD * Math.tan((PAN_TILT / 180) * Math.PI));
    return pose(pos, tgt, PAN_FOV, 0.008, PAN_BACK + 2.8);
  }
  if (sh === 'me') {
    // behind the ape-god's little chair, the smallpox-god's throne towering beyond it under its lit mask;
    // a push in to the chair, its candle and the APES place card standing up to face us
    const m = meCam(T, t);
    return pose(m.pos, m.tgt, P ? lerp(66, 58, m.u) : lerp(60, 52, m.u), 0.012, m.pos.distanceTo(seatSurface('ape').pos) + 0.1);
  }
  if (sh === 'apes' || sh === 'bag') {
    // over the ape-god's shoulder onto the rim squares; a slow push across the move
    const s = TRACK[0].p;
    const u = smooth(seg(t, T.I - 0.3, T.bag + 1.0));
    // after the move the camera drifts right a touch, so the taps beside the piece stay in frame (most in portrait)
    const bagAim = (P ? BAG_AIM.P : BAG_AIM.L) * easeIO(seg(t, T.moves + 0.5, T.game2 - 0.3), 2, 2.4);
    const pos = P ? V(s.x - 0.25 + 0.25 * u, 1.05 - 0.2 * u, s.z + 1.5 - 0.3 * u) : V(s.x - 0.5 + 0.3 * u, 0.82 - 0.14 * u, s.z + 1.28 - 0.25 * u);
    const tgt = V(s.x + 0.18 + 0.15 * u + bagAim, 0.05, s.z - 0.3);
    pos.x += 0.5 * bagAim;
    const kick = shake(t, 0.006 * hit(t, T.bag, 0.12), 7);
    return pose(pos.add(kick), tgt, P ? 54 : 36, 0.018, pos.distanceTo(squarePos(lerp(0, 1, u))));
  }
  // the confused silence: a low orbit round the tiny piece, the masks leaning in behind it
  const p = squarePos(1);
  const orbit = (tt: number) => {
    const u = smooth(seg(tt, ORBIT_FROM, RISE_AT));
    const az = lerp(-0.62, 0.72, u);
    const R = P ? 1.25 : 1.0;
    const y = lerp(0.24, 0.34, u);
    const pos = p.clone().add(V(Math.sin(az) * R, y, Math.cos(az) * R));
    // look past the piece, up at the faces
    const tgt = p.clone().add(V(-Math.sin(az) * 3.5, lerp(0.62, 0.8, u), -Math.cos(az) * 3.5));
    // focus racks from the piece to the masks and back
    const toMask = smooth(seg(tt, ORBIT_FROM + 1.0, ORBIT_FROM + 3.0)) * (1 - smooth(seg(tt, PEER_AT - 0.5, PEER_AT + 0.8)));
    const focus = lerp(R, 5.6, toMask);
    return pose(pos, tgt, P ? 58 : 40, 0.014, focus);
  };
  if (sh === 'peer') return orbit(t);
  // rise to the top-down: the whole board, the ape piece small at the rim
  const u = easeInOutCubic(seg(t, RISE_AT, T.end - 0.25));
  const top = P ? pose(V(0, 13.5, 0.01), V(0, 0, 0), 44, 0.006) : pose(V(0, 10.0, 0.01), V(0, 0, 0), 44, 0.008);
  const a = orbit(RISE_AT);
  // through a midpoint above the piece so the camera swings up rather than through the masks
  const mid = pose(p.clone().add(V(0, 4.5, 1.2)), V(0, 0, 0.6), lerp(a.fov, top.fov, 0.5), 0.015);
  const c = u < 0.5 ? lerpCam(a, mid, smooth(u * 2)) : lerpCam(mid, top, smooth(u * 2 - 1));
  return c;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    TT = timesFor(ctx);
    const [g] = await Promise.all([getGodTable(ctx), cardsReady()]);
    gt = g;
    ape = new Piece('ape');
    ape.group.scale.setScalar(APE_S);
    ctx.group.add(ape.group);
    for (const id of GODS) {
      const p = new Piece(id);
      const h = homePos(id);
      p.group.position.copy(h.pos);
      p.group.rotation.y = h.yaw;
      p.group.scale.setScalar(GOD_S);
      ctx.group.add(p.group);
      gods.set(id, p);
    }
    hand = new Hand('ape', { sleeve: HAND_SLEEVE });
    hand.group.scale.setScalar(HAND_S);
    ctx.group.add(hand.group);
    // where the hand pinches the piece: its head (measured on the piece at the origin, yaw 0)
    ape.group.position.set(0, 0, 0);
    ape.group.rotation.set(0, 0, 0);
    ape.update({ time: 0, evolve: 0 });
    ST = buildStage(ape.anchor('head'));
  },

  samples: (ctx, t) => (t < 3 ? 16 : 12),
  // the pan across the seats is quick: a shorter shutter keeps the masks legible
  shutter: (ctx, t) => (TT && t > TT.every - CUT_LEAD && t < TT.me - CUT_LEAD ? PAN_SHUTTER : 0.5),

  update(ctx, sub) {
    const T = TT;
    if (!gt || !T || !ape || !hand) return;
    attachGodTable(gt, ctx);
    const cin = ctx.cin;
    const t = sub.t;
    const P = cin.portrait;
    // the shot (and everything that switches with it) comes from the output frame's time, so a cut frame never
    // double-exposes two shots; all motion runs on the sub-frame time t (07-cinema.md "Rules of the house")
    const sh = shotAt(T, sub.frameT);
    // ---- table
    const reveal = smooth(seg(t, REVEAL_FROM, T.fable + REVEAL_AFTER_FABLE));
    const hall = smooth(seg(t, 2.4, 7.5));
    const masks = maskPoses(T, t);
    const S = ST!;
    const H = handAt(S, T, t);
    // the hand is on screen only in the over-the-shoulder shots, from its entrance to its exit
    const handOn = (sh === 'apes' || sh === 'bag') && t > T.I - HAND_ENTER && t < T.bag + HAND_WITHDRAW[0] + HAND_WITHDRAW[1];
    // its contact shadow, under the palm
    const palm = H.pos.clone().add(new THREE.Vector3(0, -0.15, 0.6).multiplyScalar(HAND_S).applyQuaternion(H.quat));
    const ph = Math.max(0, palm.y - GT.tileY - 0.1);
    const apeCandle = smooth(seg(t, SPARK_AT, SPARK_AT + 0.5)) + 0.6 * hit(t, SPARK_AT + 0.05, 0.15);
    const silence = smooth(seg(t, LEAN_FROM - 0.5, LEAN_FROM + 3));
    const plates: Partial<Record<string, number>> = { ape: 0.8 * smooth(seg(t, T.me - 0.1, T.me + 0.3)) * (1 - smooth(seg(t, T.I + 1, T.its))) };
    GODS.forEach((g2, k) => {
      const at = T.every + (k / 5) * (T.creature - T.every);
      plates[g2] = 0.7 * smooth(seg(t, at, at + 0.2)) * (1 - smooth(seg(t, at + 1.4, at + 2.4)));
    });
    gt.update({
      t,
      hall,
      moonShaft: 0.8 * hall,
      candles: 1,
      candle: candleLevel(T, t),
      apeSeat: apeCandle,
      board: 1 + 0.45 * silence,
      boardReveal: reveal,
      track: 1,
      masks,
      plates,
      // "Me?": a warm pool of light snaps on over the ape-god's small chair
      lights: [mePool(T, t)],
      // "Me?": the APES plate flips up into a place card, turned to the camera (only in this shot)
      plateStand: { ape: sh === 'me' ? smooth(seg(t, T.me - 0.05, T.me + 0.28)) : 0 },
      plateFace: { ape: meCam(T, t).pos },
      shadows: handOn ? [{ x: palm.x + 0.02, z: palm.z - 0.04, r: 0.09 + 0.25 * ph, k: 0.55 * Math.exp(-ph * 6) }] : [],
    });
    // ---- the god pieces land at their seats on "Every god backs a creature"
    GODS.forEach((g2) => {
      const p = gods.get(g2)!;
      const at = landAt(T, g2, cin.portrait);
      const land = seg(t, at - PIECE_DROP, at);
      const h = homePos(g2);
      p.group.visible = t > at - PIECE_DROP;
      p.group.position.copy(h.pos).setY(GT.topY + 0.35 * (1 - easeOutBack(land, 1.2)) * (land < 1 ? 1 : 0) + 0.012 * Math.max(0, 1 - spring(t, at, 4, 0.4)) * 0);
      p.update({ time: t, glow: 0.9 * hit(t, at, 0.5) + 0.25 * (masks[g2]?.light ?? 0) * 0.4 });
    });
    // ---- the ape piece: in the hand (only while the hand is on screen), then on the board
    ape.group.position.copy(H.piece.pos);
    ape.group.quaternion.copy(H.piece.quat);
    ape.group.visible = t >= T.apes || handOn;
    ape.update({ time: t, evolve: 0, glow: 0.6 * hit(t, T.apes, 0.4) + 0.4 * hit(t, T.moves, 0.4) });
    // ---- the hand
    hand.group.visible = handOn;
    hand.group.position.copy(H.pos);
    hand.group.quaternion.copy(H.quat);
    hand.group.scale.setScalar(HAND_S);
    hand.set({ pose: H.pose, time: t });
    if (handOn) {
      // QA (render/qa-contact.ts): the hand never sinks into the table or the piece's base; the piece's base never into the table
      contactCheck('intro/hand', t, () => hand!.spheres(), () => [planeBox(GT.tileY), boxOf(ape!.group, APE_BASE.size, 'ape.base', APE_BASE.center)]);
      contactCheck('intro/piece', t, () => baseRim(ape!), () => [planeBox(GT.tileY)]);
    }
    // the hand's key: the rig's light at the palm, without the "Me?" pool over the little chair (it is for the chair, and
    // at the hand's distance it blew the hand out to a hot glow)
    const k = gt.keyAt(palm);
    const pool = mePool(T, t);
    const pd = pool.pos.distanceToSquared(palm);
    k.col.sub(pool.color.clone().multiplyScalar(pool.power / (1 + pd / (pool.range * pool.range))));
    k.col.setRGB(Math.max(0, k.col.r), Math.max(0, k.col.g), Math.max(0, k.col.b));
    CARDS_LIGHT.set({
      keyDir: k.dir,
      keyCol: [k.col.r * 9, k.col.g * 9, k.col.b * 9],
      rimDir: new THREE.Vector3(0.2, 0.6, -0.8),
      rimCol: [0.05, 0.09, 0.2],
      candleAmt: 0.5,
      flare: 0,
      time: t,
    });
    // ---- camera
    const c = camera(T, t, P, sh);
    shoot(cin, c);
    cin.scene.background = new THREE.Color(0x010203);
    // ---- grade
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom + 0.15 * hit(t, T.gods, 0.6);
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette + 0.25 * (1 - smooth(seg(t, 0.4, 4.0)));
    G.grain = GRADE.grain;
    G.contrast = GRADE.contrast;
    G.lift = GRADE.lift;
    // black before the spark
    G.fade = 1 - smooth(seg(t, 0.15, SPARK_AT + 0.05));
    void sh;
  },

  hud(ctx, t) {
    const T = TT;
    if (!T || !gt) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const sh = shotAt(T, t);
    const pad = 64;
    frameMarks(c, cin.W, cin.H, 0.5 * smooth(seg(t, 2.2, 3.4)));
    // the slate: A FABLE · nothing like this ever happened
    const aS = smooth(seg(t, 2.3, 3.0)) * (1 - smooth(seg(t, T.every - 0.6, T.every)));
    if (aS > 0.01) {
      c.save();
      c.globalAlpha = aS;
      mono(c, P ? 20 : 18, 500);
      c.fillStyle = HUD.bone;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '4px';
      c.fillText(INTRO.slate.top, pad, pad + 14);
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
      c.font = `italic 400 ${P ? 26 : 24}px "Fraunces"`;
      c.fillStyle = HUD.dim;
      c.fillText(INTRO.slate.sub, pad, pad + 50);
      c.restore();
    }
    // "Every god backs a creature": each piece's creature, tagged as it lands
    if (sh === 'creatures') {
      GODS.forEach((g) => {
        const at = landAt(T, g, P);
        const a = smooth(seg(t, at, at + 0.25));
        if (a <= 0.01) return;
        const b = cin.project(homePos(g).pos.clone().add(new THREE.Vector3(0, -0.04, 0)));
        if (!b.visible || b.x < pad + 40 || b.x > cin.W - pad - 40) return;
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        const fs = P ? 24 : 19;
        mono(c, fs, 500);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
        const txt = TABLE.plates[g];
        const tw = c.measureText(txt).width + 18;
        c.fillStyle = 'rgba(3,5,10,0.62)';
        c.fillRect(b.x - tw / 2, b.y + 8, tw, fs + 12);
        c.fillStyle = GOD_HEX[g];
        c.fillText(txt, b.x, b.y + 8 + fs + 3);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      });
    }
    // a tag under each mask as it lights (the high wide)
    if (sh === 'crane' && t > T.gods - 0.1) {
      for (const g of GODS) {
        const k = MASK_ORDER.indexOf(g);
        const on = T.gods + k * MASK_STEP;
        const a = smooth(seg(t, on, on + 0.3)) * (1 - smooth(seg(t, T.every - 0.45, T.every - CUT_LEAD)));
        if (a <= 0.01) continue;
        const m = gt.mask(g);
        const base = cin.project(m.pos.clone().add(new THREE.Vector3(0, -1.05, 0)));
        if (!base.visible || base.x < pad || base.x > cin.W - pad) continue;
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        mono(c, P ? 15 : 13, 500);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '2px';
        const txt = INTRO.gods[g];
        const tw = c.measureText(txt).width + 14;
        c.fillStyle = 'rgba(3,5,10,0.55)';
        c.fillRect(base.x - tw / 2, base.y - 15, tw, 22);
        c.fillStyle = GOD_HEX[g];
        c.fillText(txt, base.x, base.y + 1);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      }
    }
    // the ape-god: a callout on his hand as it sets the piece down
    if (sh === 'apes') {
      const a = smooth(seg(t, T.I, T.I + 0.3)) * (1 - smooth(seg(t, T.its - 0.4, T.its)));
      if (a > 0.01 && hand) {
        const p = cin.project(hand.group.position.clone().add(new THREE.Vector3(0, 0.03, 0)));
        const lx = P ? cin.W * 0.62 : p.x + 220;
        const ly = P ? cin.H * 0.3 : p.y - 120;
        callout(c, p.x, p.y, 26, Math.min(lx, cin.W - 330), Math.max(ly, 120), INTRO.apeGod.label, INTRO.apeGod.sub, a, '#E8B860', 1.5);
      }
    }
    // one move: the years it covered
    if (sh === 'apes' && t > T.take) {
      const a = smooth(seg(t, T.moves, T.moves + 0.3)) * (1 - smooth(seg(t, T.but - 0.6, T.but - 0.2)));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = '#E8B860';
        c.fillText(INTRO.move.label, pad, pad + 14);
        mono(c, P ? 13 : 12, 400);
        c.fillStyle = HUD.dim;
        c.fillText(INTRO.move.sub(TRACK[0].label.replace(/ YEARS AGO$/, ''), TRACK[1].label), pad, pad + 38);
        c.restore();
      }
    }
    // the confused silence
    if (sh === 'peer' || sh === 'rise') {
      const a = smooth(seg(t, LEAN_FROM + 0.5, LEAN_FROM + 1.4)) * (1 - smooth(seg(t, RISE_AT + 0.5, RISE_AT + 1.4)));
      if (a > 0.01) {
        c.save();
        c.globalAlpha = a;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = HUD.bone;
        c.fillText(INTRO.silence.label, pad, pad + 14);
        mono(c, P ? 13 : 12, 400);
        c.fillStyle = HUD.dim;
        c.fillText(INTRO.silence.sub, pad, pad + 38);
        c.restore();
      }
      const aT = smooth(seg(t, TITLE_AT, TITLE_AT + 0.8));
      if (aT > 0.01) {
        c.save();
        c.globalAlpha = aT;
        mono(c, P ? 15 : 13, 500);
        c.fillStyle = HUD.bone;
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '3px';
        c.fillText(INTRO.title, pad, pad + 14);
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
        c.restore();
      }
    }
  },

  lyrics(ctx, t) {
    const T = TT;
    const P = ctx.cin.portrait;
    if (!T) return { font: 'serif', theme: 'night' };
    const sh = shotAt(T, t);
    // the ape-god speaks: night serif, low under the wide; high over the shoulder shots (the hand works below)
    if (sh === 'apes' || sh === 'bag') return { font: 'serif', theme: 'night', place: P ? 0.84 : 0.88, scale: 1.1 };
    // "Me?": the line sits left, over the floor, so the little chair on the right third stays clear
    if (sh === 'me') return P ? { font: 'serif', theme: 'night', place: 0.86, scale: 1.1 } : { font: 'serif', theme: 'night', place: 0.88, x: 0.06, align: 'left', width: 0.5, scale: 1.1 };
    // the pan across the seats: mid-frame, over the dark throne backs, between the pieces and the masks
    // between the masks and the pieces, over the dark throne backs
    if (sh === 'creatures') return { font: 'serif', theme: 'night', place: P ? 0.55 : 0.56, scale: 1.05 };
    return { font: 'serif', theme: 'night', place: P ? 0.82 : 0.86, scale: 1.12 };
  },
};
export default section;

/** the hand's pure functions, for a node-side tuning and probe harness (no browser) */
export const introHandForTests = { buildStage, handAt, FB, HAND_S, APE_S, APE_BASE };
