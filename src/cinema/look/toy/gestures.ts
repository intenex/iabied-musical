import * as THREE from 'three';
import { HANDS, frameZY, mixFingers, type ArmPose, type BodyPose, type FingerPose, type ToyCharacter } from './character.ts';
import { FINGER_WAVE } from './hands.ts';
import { animOn } from './anim.ts';
import { KITCHEN, TABLE } from './set-layout.ts';
import { UP, fwdOf, leftOf, standHabit } from './poses.ts';
import { DIMS } from './rig.ts';
import { ACTING_TIMES, type GestureKind, type Phrase, type Stroke } from './acting.ts';
import { minJerk } from '../../kit/motion.ts';

/**
 * DESIGNER TOY · GESTURE POSES: where a talking hand goes for each kind of stroke (acting.ts chooses the strokes from the
 * words), and a phrase of strokes played as one move: up from rest into the first stroke's anticipation, a quick strike
 * onto each stroke (overshooting a little and settling), held through its word, on to the next one without going back
 * down, and released to rest. Pure: every pose is built from the body as it is at t.
 *
 * All offsets are metres at S 1.45 (scaled with the figure), from the arm's shoulder along the body's frame: `fw` ahead,
 * `out` to the hand's own side, UP. The other's head (`other`) aims the "you", the point and the offer.
 */

/** a palm-up offer lifts the gesturing shoulder this much at the stroke (the arm's shrug, as 'shrug' lifts 0.6) */
const OFFER_SHRUG = 0.35;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const ss = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** each pose: the wrist from the shoulder [ahead (toward the other for aimed kinds), out to its side, up], at the stroke and at its prep (anticipation) */
const POSE: Record<GestureKind, { stroke: [number, number, number]; prep: [number, number, number] }> = {
  // a beat: the hand up off the table, the palm on its side, a small downward accent
  beat: { stroke: [0.25, -0.01, -0.12], prep: [0.23, -0.02, -0.07] },
  // a chop: the same, flat-handed and from higher
  chop: { stroke: [0.26, -0.02, -0.13], prep: [0.22, -0.02, -0.04] },
  // an open hand toward the other, palm up; it turns up as it goes out
  you: { stroke: [0.28, 0.03, -0.09], prep: [0.21, 0.01, -0.11] },
  offer: { stroke: [0.26, 0.05, -0.1], prep: [0.2, 0.02, -0.12] },
  // the index toward the other
  point: { stroke: [0.31, -0.01, -0.07], prep: [0.22, 0.0, -0.05] },
  // the palm on the chest (placed from the chest, CHEST below; these only scale the prep's way out)
  self: { stroke: [0, 0, 0], prep: [0.07, 0.03, 0] },
  // fingers up, counting
  count: { stroke: [0.22, -0.03, -0.04], prep: [0.2, -0.02, -0.1] },
  // both hands up, counting past five: one hand all five, the other the rest
  count2: { stroke: [0.22, 0.02, -0.02], prep: [0.2, 0.0, -0.1] },
  // a flat hand wiping outward: "no", "nobody"
  wipe: { stroke: [0.27, 0.09, -0.13], prep: [0.25, -0.07, -0.1] },
  // both hands out holding something big
  big: { stroke: [0.19, 0.12, -0.06], prep: [0.22, -0.01, -0.12] },
  // a pinch, something small and exact
  small: { stroke: [0.23, -0.04, -0.03], prep: [0.21, -0.03, -0.08] },
  // a palm-up shrug out to the side
  shrug: { stroke: [0.18, 0.1, -0.15], prep: [0.18, 0.03, -0.14] },
  // a flat palm toward the other, the fingers up: "don't", "stop"; drawn in at the prep, pushed out on the word
  stop: { stroke: [0.31, -0.02, -0.06], prep: [0.17, 0.0, -0.09] },
  // a flat hand slapping the table (seated; HIT.down puts the palm on the top), raised at the prep
  hit: { stroke: [0.25, -0.02, -0.2], prep: [0.22, -0.02, -0.05] },
  // the index to the temple (placed from the head, TEMPLE below; these only scale the prep's way up)
  temple: { stroke: [0, 0, 0], prep: [0.08, 0.17, 0.08] },
  // the hand gripping the front of the top below the chest (placed from the chest, GRIP below)
  grip: { stroke: [0, 0, 0], prep: [0.07, 0.04, 0] },
  // both hands sinking to the lap (placed from the hips, LAP below)
  lap: { stroke: [0, 0, 0], prep: [0.14, 0.1, -0.06] },
};
/**
 * GESTURE_SIZE: the strokes' reach x this, ahead (seated less: further ahead June's forearm went into her mug, 16 at 43.5; at
 * 1.25 standing her hand went 5 cm into the counter at the stove, 14 at 10.25) and out to the side, not up (critic r12: "each
 * gesture is small, against the body");
 * TEMPLE: the index's tip at the temple, from the head's centre `up`, out to the hand's side `out` (x the head's scale; plus
 * `standOut` standing, `seatOut` seated) and ahead `fwd` (m at S 1.45), the finger `len` long
 */
const GESTURE_SIZE = { ahead: 1.1, aheadSeated: 1.08, out: 1.3, liftSeated: 0.09, cupNear: [0.1, 0.22] as const };
/**
 * GRIP: acting.ts HURT_BEAT's grip on the front of the top, from where the 'self' palm lies (CHEST): `down` lower and `out` to
 * the hand's own side (m at S 1.45), the fingers curled round the edge (`fingers`); LAP: the hands sunk to the lap, on the
 * outside of the thighs near the hips (where pixar-body's lap rest puts them, back from the table's edge: under it the
 * forearms went 2 cm into the top, 16 at 34.0), `fwd` of the thigh's length ahead of the hips and `out` of the hip's width to
 * the side, `up` of the pelvis's height (seated; standing they hang)
 */
const GRIP = { down: 0.03, out: 0.05, fingers: { curl: [0.95, 1.05, 1.15], tip: 0.85, spread: 0.04, thumb: 0.35, thumbCurl: 0.45 } as FingerPose };
const LAP = { fwd: 0.3, out: 1.9, up: { june: 0.9, felix: 1.06 } as Record<string, number>, upDefault: 1.0 };
/**
 * a two-handed count's hands ride `up` higher (m at S 1.45): its fingers read above the table; and never as a mirrored pair
 * (critic r17: "both hands rise symmetrically in front of the chest", 01 at 83.46-84.13): the full hand of five `five` (m
 * up, ahead, out) and turned `fiveTurn` further out to show its fingers, the hand with the rest `rest` lower, nearer and in,
 * its fingers leaning `restLean` toward the full one
 */
const COUNT2 = { up: 0.05, five: { up: 0.05, fwd: 0.035, out: 0.015 }, rest: { up: -0.055, fwd: -0.02, out: 0.01 }, fiveTurn: 0.25, restLean: 0.2 };
const TEMPLE = { up: 0.07, out: 0.205, fwd: 0.02, len: 0.075, standOut: 0.1, seatOut: 0.02 };
/** a held stroke drifts (m at S 1.45, Hz) and its fingers relax `relax` of the way to rest over the hold: no pose held still */
const HOLD_DRIFT = { amp: 0.003, hz: 0.5, relax: 0.3 };
/** a hit: the palm's height over the table top at the impact (m at S 1.45), the rebound (share of the way back up) and its decay (1/s) */
const HIT = { down: 0.03, rebound: 0.1, decay: 14 };
/** the palm on the chest: its centre from the shoulders' midpoint (down, ahead past the chest's front by `gap`, out to the hand's side), m at S 1.45 */
const CHEST = { down: 0.1, gap: 0.068, out: 0.035, fingersUp: 0.5 };
/** how far an aimed gesture turns from the body's front toward the other: out to the hand's own side, and across the body (rad) */
const AIM = { out: 0.87, across: 0.26 };
/** standing, a gesturing hand within `edge` m of the counter's front keeps its wrist `h` above its top (m at S 1.45) */
const COUNTER_ABOVE = { edge: 0.2, h: 0.16 };
/** seated, a hand over the table keeps its wrist this far above the top (m at S 1.45) */
const TABLE_ABOVE = 0.1;
/**
 * BIG: a big beat's point or palm (acting.ts BIG_BEAT): out at the arm's reach (`reach` of it), at `up` (m at S 1.45) from
 * the shoulder, aimed `out` rad further to the hand's own side than at the other, so it stands clear of the body's outline
 * from the other's side (straight at June the arm hid in front of Felix's chest, critic r10, 16 at 30.25). A big point at
 * someone across the body (past AIM.across − `across`) is BIG_POINT (bigPointArm): the arm out at `reach` of its length,
 * turned `out` rad from the front to the hand's own side and raised `elev` rad, the index bent `aim` of the way toward the
 * other's head; its prep is the hand drawn back up by the ear (`cock`: out, up, back, m at S 1.45), the anticipation
 * (a warning finger folded beside his head read as "one moment", not "Don't.", main on critic r10's gap 1)
 */
const BIG = { reach: 1.0, up: 0.08, out: 1.0 };
export const BIG_POINT = { across: 0.1, reach: 0.95, out: 0.85, elev: 0.5, aim: 0.55, cock: [0.06, 0.1, 0.05] as const };
/** a big point's arm at k (0 the cock, 1 out; past 1 the overshoot), the other's head `other` (world) */
export function bigPointArm(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', other: THREE.Vector3 | null, k: number): ArmPose {
  const D = DIMS[c.id];
  const S1 = c.S / 1.45;
  const fw = fwdOf(body.yaw);
  const out = leftOf(body.yaw).multiplyScalar(s === 'L' ? 1 : -1);
  const sh = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, body.spine?.lean ?? 0, s);
  const P = BIG_POINT;
  const flat = fw.clone().multiplyScalar(Math.cos(P.out)).addScaledVector(out, Math.sin(P.out));
  const dir = flat.multiplyScalar(Math.cos(P.elev)).addScaledVector(UP, Math.sin(P.elev)).normalize();
  const ext = sh.clone().addScaledVector(dir, (D.upper + D.fore) * c.S * P.reach);
  const cock = sh.clone().addScaledVector(out, P.cock[0] * S1).addScaledVector(UP, P.cock[1] * S1).addScaledVector(fw, -P.cock[2] * S1);
  const wrist = cock.lerp(ext, k);
  const z = dir.clone();
  if (other) z.lerp(other.clone().sub(wrist).normalize(), P.aim).normalize();
  return { wrist, hand: frameZY(z, UP.clone().addScaledVector(out, 0.35)), fingers: mixFingers(HANDS.rest, HANDS.point, minJerk(clamp(k * 1.4, 0, 1))), pole: out.clone().multiplyScalar(0.9).add(V(0, -1, 0)).addScaledVector(fw, -0.3) };
}
/**
 * AIM_POINT: a scripted point at someone across the body (perform.ts POINT_WARN: the near hand busy) aims AT them, the
 * arm and the index on one line through them, `drop` (m at S 1.45) below their head: the wrist on the line from the
 * shoulder to them at `reach` of the arm's length (nearly straight, the elbow a little down and out: `pole`), the index
 * from the wrist at them; the arm crosses in front of the chest only as far as they are across (the chest turned toward
 * them first). Jabbed out along the line from `cock` m (at S 1.45) back
 * and `cockUp` up. The chest turns toward them, perform.ts (`twist` of the angle across, at most `twistMax` rad), the
 * shoulder carried round with it here. (Run 5, the user: "when Felix points when he says 'don't use ada' the hand points to
 * the side not at June": BIG_POINT sent it up and out to the hand's own side with the index bent halfway back, 16 at 29.5-31.8)
 */
export const AIM_POINT = { drop: -0.04, reach: 0.95, pole: [0.35, -1, -0.2] as const, cock: 0.12, cockUp: 0.03, twist: 0.5, twistMax: 0.3 };
/** a held point's life (perform.ts POINT_LIVE): the wrist `settle` m down and `back` m back along the line, the aim `yaw` rad
 *  round out to the hand's own side and `pitch` rad up, about the shoulder (m at S 1.45) */
export interface PointLive { settle: number; back: number; yaw: number; pitch: number }
/** AIM_POINT's arm at k (0 the cock, 1 out; past 1 the jab's overshoot along the line), the other's head `other` (world),
 *  alive through a hold by `live` */
export function aimPointArm(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', other: THREE.Vector3, k: number, live?: PointLive): ArmPose {
  const D = DIMS[c.id];
  const S1 = c.S / 1.45;
  const P = AIM_POINT;
  const tw = body.spine?.twist ?? 0;
  // (the chest's frame and the shoulder as its twist carries them round: shoulderFor leaves the twist out)
  const fw = fwdOf(body.yaw + tw);
  const out = leftOf(body.yaw + tw).multiplyScalar(s === 'L' ? 1 : -1);
  const sh = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, body.spine?.lean ?? 0, s).sub(body.pelvis).applyAxisAngle(UP, tw).add(body.pelvis);
  const tgt = other.clone().addScaledVector(UP, -P.drop * S1);
  if (live) {
    // (the aim round about the shoulder: out to the hand's own side, then up)
    const v = tgt.clone().sub(sh).applyAxisAngle(UP, live.yaw * (s === 'L' ? 1 : -1));
    const ax = v.clone().cross(UP);
    if (ax.lengthSq() > 1e-9) v.applyAxisAngle(ax.normalize(), live.pitch);
    tgt.copy(sh).add(v);
  }
  const dir = tgt.clone().sub(sh).normalize();
  const ext = sh.clone().addScaledVector(dir, (D.upper + D.fore) * c.S * P.reach);
  const cock = ext.clone().addScaledVector(dir, -P.cock * S1).addScaledVector(UP, P.cockUp * S1);
  const wrist = cock.lerp(ext, k);
  if (live) wrist.addScaledVector(UP, -live.settle * S1).addScaledVector(dir, -live.back * S1);
  const z = tgt.clone().sub(wrist).normalize();
  const pole = out.clone().multiplyScalar(P.pole[0]).addScaledVector(UP, P.pole[1]).addScaledVector(fw, P.pole[2]);
  return { wrist, hand: frameZY(z, UP.clone().addScaledVector(out, 0.2)), fingers: mixFingers(HANDS.rest, HANDS.point, minJerk(clamp(k * 1.4, 0, 1))), pole };
}
/** a GRID's rows (acting.ts): each row's wipe this much lower than the one before (m at S 1.45) */
const GRID_ROW = 0.05;
/** a stroke's overshoot (share of the strike) and its settle (Hz, damping) */
const OVER = { k: 0.12, freq: 2.6, zeta: 0.55 };
/** the hand's thickness in its own frame to the palm (hand units) and the palm's centre along the fingers */
const PALM = { down: 0.008, along: 0.032 };

export interface GestureEnv {
  /** the other's head (world), or null */
  other: THREE.Vector3 | null;
  /** the gesturer's own head (world, perform.ts approxHead), for a hand placed at it (TEMPLE) */
  head?: THREE.Vector3;
  /** the cups standing on the table now (world, their base), for a seated hand riding over them (GESTURE_SIZE.liftSeated) */
  cups?: THREE.Vector3[];
  seated: boolean;
  /** the standing habit's weight the body's hanging arms carry (poses.ts STAND_ARMS), for the standing 'lap' stroke's hang */
  habit?: number;
}

/** fingers for a count of n (index, middle, ring; the thumb in) */
function countFingers(n: number): FingerPose {
  if (n <= 1) return HANDS.point;
  if (n === 2) return { curl: [0.02, 0.04, 1.5], tip: 1.0, spread: 0.18, thumb: 0.8, thumbCurl: 0.5 };
  if (n === 3) return { curl: [0.02, 0.04, 0.06], tip: 0.3, spread: 0.2, thumb: 0.85, thumbCurl: 0.5 };
  if (n === 4) return { curl: [0.0, 0.0, 0.0], tip: 0.05, spread: 0.22, thumb: 0.9, thumbCurl: 0.6 };
  return { ...HANDS.open, spread: 0.3 };
}

/**
 * VARY: no two strokes of a kind alike: an open one (FREE: nothing it must touch or point at) is up to half of `size` larger or
 * smaller, and ends up to half of `out` and `up` m aside, by its own hash. (Within 1.5 cm, June's hand out across the table was
 * the same move to the millimetre in five films)
 */
const VARY = { size: 0.26, out: 0.035, up: 0.03 };
const FREE = new Set<GestureKind>(['you', 'offer', 'wipe', 'big', 'small', 'shrug', 'beat', 'chop']);
/** an arm's pose for a stroke, at its prep (k 0) or the stroke itself (k 1), built from the body as it is */
export function strokeArm(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', st: Stroke, k: number, env: GestureEnv): ArmPose {
  const D = DIMS[c.id];
  const S1 = c.S / 1.45;
  const sg = s === 'L' ? 1 : -1;
  const fw = fwdOf(body.yaw);
  const lft = leftOf(body.yaw);
  const out = lft.clone().multiplyScalar(sg);
  const lean = body.spine?.lean ?? 0;
  const sh = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean, s);
  // aimed kinds go toward the other's head (in the horizontal), no more than AIM.out off the body's front to the hand's
  // own side and AIM.across across the body (further across, the forearm came in through the chest: 01's Felix at 29.6 s)
  let aim = fw.clone();
  let angOther = 0;
  if (env.other) {
    const d = env.other.clone().sub(sh).setY(0);
    if (d.lengthSq() > 1e-6) {
      d.normalize();
      // (the angle from the front toward the hand's own side, + = out)
      const ang = Math.atan2(d.dot(out), d.dot(fw));
      angOther = ang;
      const a2 = clamp(ang + (st.big ? BIG.out : 0), -AIM.across, AIM.out + (st.big ? BIG.out : 0));
      aim = fw.clone().multiplyScalar(Math.cos(a2)).addScaledVector(out, Math.sin(a2));
    }
  }
  const aimed = st.kind === 'you' || st.kind === 'offer' || st.kind === 'point' || st.kind === 'count' || st.kind === 'count2' || st.kind === 'small' || st.kind === 'stop';
  const ahead = aimed ? aim : fw;
  const amp = (0.75 + 0.25 * st.amp) * (FREE.has(st.kind) ? 1 + VARY.size * (((st.h * 3.7) % 1) - 0.5) : 1);
  const P = POSE[st.kind];
  const gA = env.seated ? GESTURE_SIZE.aheadSeated : GESTURE_SIZE.ahead;
  // (seated, a hand out toward the other or to the side rides higher, its forearm over what stands on the table, the beats and
  // chops still coming down toward it: GESTURE_SIZE.liftSeated; a wipe took June's forearm through her mug, 12 at 41.0)
  // (only by as much as a cup stands under the arm's way out: everywhere, the raised forearm crushed June's cardigan front
  // onto her tee, 01 94.7, 16 25.8, 19 8.3-9.5)
  let gU = 0;
  if (env.seated && env.cups?.length && !(st.kind === 'beat' || st.kind === 'chop' || st.kind === 'hit' || st.kind === 'self' || st.kind === 'temple' || st.kind === 'big')) {
    const end = sh.clone().addScaledVector(ahead, P.stroke[0] * S1 * amp * gA).addScaledVector(out, P.stroke[1] * S1 * amp * GESTURE_SIZE.out);
    const ax = end.x - sh.x, az = end.z - sh.z, L2 = Math.max(1e-6, ax * ax + az * az);
    let near = 0;
    for (const cp of env.cups) {
      const u = clamp(((cp.x - sh.x) * ax + (cp.z - sh.z) * az) / L2, 0, 1);
      const d = Math.hypot(sh.x + ax * u - cp.x, sh.z + az * u - cp.z);
      near = Math.max(near, 1 - ss(GESTURE_SIZE.cupNear[0], GESTURE_SIZE.cupNear[1], d));
    }
    gU = GESTURE_SIZE.liftSeated * near;
  }
  const at = (v: [number, number, number]) => sh.clone().addScaledVector(ahead, v[0] * S1 * amp * gA).addScaledVector(out, v[1] * S1 * amp * GESTURE_SIZE.out).addScaledVector(UP, (v[2] + gU) * S1);
  let wrist = at(P.prep).lerp(at(P.stroke), k);
  // (BIG_POINT: a big point at someone across the body goes up and out to the hand's own side: pointed across, the forearm
  // lay over his chest, critic r10, 16 at 30.25)
  if (st.big && st.kind === 'point' && angOther < -AIM.across + BIG_POINT.across) return bigPointArm(c, body, s, env.other, k);
  if (st.big && (st.kind === 'point' || st.kind === 'stop')) {
    const far = sh.clone().addScaledVector(ahead, (D.upper + D.fore) * c.S * BIG.reach).addScaledVector(UP, BIG.up * S1);
    wrist = at(P.prep).lerp(far, k);
  }
  let hand: THREE.Quaternion;
  let fingers: FingerPose;
  // (seated, the elbow out to the side more than down: down, it went into the table's edge, 01's June at 107.0 s)
  let pole: THREE.Vector3 = env.seated ? out.clone().multiplyScalar(0.9).add(V(0, -0.55, 0)).addScaledVector(fw, -0.45) : out.clone().multiplyScalar(0.7).add(V(0, -1, 0)).addScaledVector(fw, -0.3);
  let shrug = 0;
  // (variation per stroke: a little more in or out, up or down)
  const free = FREE.has(st.kind) ? k : 0;
  wrist.addScaledVector(out, (st.h - 0.5) * (0.03 + VARY.out * free) * S1).addScaledVector(UP, (st.h * 7.3 % 1 - 0.5) * (0.025 + VARY.up * free) * S1);
  switch (st.kind) {
    case 'beat':
    case 'chop': {
      // the palm on its side facing in, the fingers ahead and a little in; tipped up at the prep
      hand = frameZY(fw.clone().addScaledVector(out, -0.25).addScaledVector(UP, 0.12 + 0.3 * (1 - k)), out.clone().addScaledVector(UP, 0.25));
      fingers = st.kind === 'chop' ? mixFingers(HANDS.rest, HANDS.flat, 0.4 + 0.5 * k) : mixFingers(HANDS.rest, HANDS.open, 0.25 + 0.2 * k);
      break;
    }
    case 'you':
    case 'offer': {
      // the hand turns over as it goes out: from the palm in to the palm up, a little in toward the middle
      const yIn = out.clone();
      const yUp = UP.clone().multiplyScalar(-1).addScaledVector(out, 0.45);
      hand = frameZY(ahead.clone().addScaledVector(out, -0.12).addScaledVector(UP, 0.1), yIn.lerp(yUp, minJerk(k)).normalize());
      fingers = mixFingers(HANDS.rest, HANDS.open, 0.35 + 0.65 * k);
      // (a palm-up offer lifts its shoulder a little: OFFER_SHRUG; "Fine." moved no shoulder, critic r6, 01 at 82.21)
      if (st.kind === 'offer') shrug = OFFER_SHRUG * k * st.amp;
      break;
    }
    case 'point': {
      const tgt = env.other ? env.other.clone().addScaledVector(UP, -0.05) : wrist.clone().addScaledVector(ahead, 1);
      const z = tgt.sub(wrist).normalize();
      hand = frameZY(z, UP.clone().addScaledVector(out, 0.35));
      fingers = mixFingers(HANDS.rest, HANDS.point, minJerk(clamp(k * 1.4, 0, 1)));
      break;
    }
    case 'temple': {
      // the index up at the temple, the palm in, the elbow out to the side ("Minds")
      const shO = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean, s === 'L' ? 'R' : 'L');
      const head = env.head ? env.head.clone().addScaledVector(UP, TEMPLE.up * S1) : sh.clone().lerp(shO, 0.5).addScaledVector(UP, 0.31 * S1);
      // (standing, further out: the estimate of a standing head sits nearer the body's line, and June's index went 6 cm into her
      // head at the window, 06 at 23.25)
      // (seated, a little further out too: Felix's fingertips went 2.3-2.7 cm into his brow on 'Minds', 12 at 11.6)
      const tip = head.addScaledVector(out, (TEMPLE.out + (env.seated ? TEMPLE.seatOut : TEMPLE.standOut)) * S1 * DIMS[c.id].headScale).addScaledVector(fw, TEMPLE.fwd * S1);
      const Z = UP.clone().multiplyScalar(0.75).addScaledVector(out, -0.55).addScaledVector(fw, 0.1).normalize();
      const wT = tip.addScaledVector(Z, -TEMPLE.len * S1);
      wrist = at(P.prep).lerp(wT, k);
      hand = frameZY(Z, out.clone().addScaledVector(fw, 0.3));
      fingers = mixFingers(HANDS.rest, HANDS.point, minJerk(clamp(k * 1.3, 0, 1)));
      pole = out.clone().multiplyScalar(1.2).add(V(0, -0.5, 0)).addScaledVector(fw, -0.2);
      break;
    }
    case 'self': {
      // the palm flat on the chest, the fingers across and up; out in front of it at the prep
      const shO = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean, s === 'L' ? 'R' : 'L');
      const mid = sh.clone().lerp(shO, 0.5);
      const chestFront = D.chestR[2] * c.S * 1.15;
      const palm = mid.addScaledVector(UP, -CHEST.down * S1).addScaledVector(fw, chestFront + CHEST.gap * S1).addScaledVector(out, CHEST.out * S1);
      palm.addScaledVector(fw, P.prep[0] * S1 * (1 - k)).addScaledVector(out, P.prep[1] * S1 * (1 - k));
      const Z = out.clone().multiplyScalar(-1).addScaledVector(UP, CHEST.fingersUp).normalize();
      hand = frameZY(Z, fw.clone().addScaledVector(UP, -0.1));
      const Y = V(0, 1, 0).applyQuaternion(hand);
      const hk = c.S * D.hand;
      wrist = palm.addScaledVector(Z, -PALM.along * hk).addScaledVector(Y, PALM.down * hk);
      fingers = mixFingers(HANDS.rest, HANDS.flat, 0.3 + 0.6 * k);
      pole = out.clone().multiplyScalar(1.2).add(V(0, env.seated ? -0.35 : -0.8, 0)).addScaledVector(fw, -0.35);
      break;
    }
    case 'grip': {
      // the knuckles forward at the front of the top below the chest, the fingers curled round its edge, the elbow in
      const shO = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean, s === 'L' ? 'R' : 'L');
      const mid = sh.clone().lerp(shO, 0.5);
      const chestFront = D.chestR[2] * c.S * 1.15;
      const at0 = mid.addScaledVector(UP, -(CHEST.down + GRIP.down) * S1).addScaledVector(fw, chestFront + CHEST.gap * S1).addScaledVector(out, (CHEST.out + GRIP.out) * S1);
      at0.addScaledVector(fw, P.prep[0] * S1 * (1 - k)).addScaledVector(out, P.prep[1] * S1 * (1 - k));
      const Z = UP.clone().multiplyScalar(0.7).addScaledVector(out, -0.6).normalize();
      hand = frameZY(Z, fw.clone().multiplyScalar(-1).addScaledVector(out, 0.2));
      const hk = c.S * D.hand;
      wrist = at0.addScaledVector(Z, -PALM.along * hk);
      fingers = mixFingers(HANDS.rest, GRIP.fingers, 0.3 + 0.7 * k);
      pole = out.clone().multiplyScalar(1.2).add(V(0, env.seated ? -0.35 : -0.8, 0)).addScaledVector(fw, -0.35);
      break;
    }
    case 'lap': {
      // seated, the hands down on the thighs, the fingers loose and a little in; standing, hanging at the sides
      const cd = c.dims;
      if (env.seated) {
        wrist = body.pelvis.clone().addScaledVector(fw, cd.thigh * LAP.fwd).addScaledVector(out, cd.hipX * LAP.out).addScaledVector(UP, cd.pelvisY * (LAP.up[c.id] ?? LAP.upDefault));
        hand = frameZY(fw.clone().addScaledVector(out, -0.5).setY(-0.3), UP);
      } else {
        // (with the standing habit the standing arms carry, STAND_ARMS: `out` is this hand's own side)
        const hb = standHabit(c, s === 'L' ? 1 : -1, env.habit ?? 0);
        wrist = sh.clone().addScaledVector(UP, -(cd.upper + cd.fore) * 0.94 + hb.up).addScaledVector(out, 0.03 + hb.out).addScaledVector(fw, 0.04 + hb.fwd);
        hand = frameZY(V(0, -1, 0).addScaledVector(fw, Math.tan(Math.atan(0.12) + hb.tilt)), out.clone().addScaledVector(fw, 0.3 + hb.turn));
      }
      wrist = at(P.prep).lerp(wrist, k);
      fingers = HANDS.relaxed;
      pole = out.clone().multiplyScalar(0.6).add(V(0, -0.8, 0));
      break;
    }
    case 'count': {
      // fingers up, the palm toward the other (turned a little out so the fingers read from the side)
      hand = frameZY(UP.clone().addScaledVector(ahead, 0.35 * k + 0.9 * (1 - k)).addScaledVector(out, -0.1), ahead.clone().multiplyScalar(-1).addScaledVector(out, 0.45));
      fingers = mixFingers(HANDS.rest, countFingers(st.n ?? 1), minJerk(clamp(k * 1.3, 0, 1)));
      break;
    }
    case 'count2': {
      // past five, two hands up side by side, the palms toward the other: the left all five, the right the rest (critic r15:
      // "Fine. Till nine." was one cupped palm held 2.7 s, nothing counted on "nine", 01 at 83.4)
      const five = s === 'L';
      const C2 = five ? COUNT2.five : COUNT2.rest;
      hand = frameZY(UP.clone().addScaledVector(ahead, 0.3 * k + 0.9 * (1 - k)).addScaledVector(out, five ? -0.05 : -0.05 - COUNT2.restLean * k), ahead.clone().multiplyScalar(-1).addScaledVector(out, 0.35 + (five ? COUNT2.fiveTurn * k : 0)));
      const n = five ? 5 : Math.max(1, Math.min(5, (st.n ?? 6) - 5));
      fingers = mixFingers(HANDS.rest, countFingers(n), minJerk(clamp(k * 1.3, 0, 1)));
      wrist.addScaledVector(UP, (COUNT2.up + C2.up) * S1 * k).addScaledVector(ahead, C2.fwd * S1 * k).addScaledVector(out, C2.out * S1 * k);
      break;
    }
    case 'wipe': {
      // palm down, flat, wiping out to the side (a GRID row, n: each lower by GRID_ROW)
      if (st.n) wrist.addScaledVector(UP, -(st.n - 1) * GRID_ROW * S1);
      hand = frameZY(fw.clone().addScaledVector(out, 0.15 + 0.35 * k), UP.clone().addScaledVector(out, 0.15));
      fingers = mixFingers(HANDS.rest, HANDS.flat, 0.5 + 0.5 * k);
      break;
    }
    case 'big': {
      // both hands out and up, palms up and out, as if holding something too big; one a little higher than the other
      wrist.addScaledVector(UP, (s === 'L' ? 1 : -1) * (st.h - 0.5) * 0.06 * S1 * k);
      const yIn = out.clone();
      const yOut = UP.clone().multiplyScalar(-0.75).addScaledVector(out, -0.35).addScaledVector(fw, -0.2);
      hand = frameZY(fw.clone().multiplyScalar(0.7).addScaledVector(out, 0.35 + 0.35 * k).addScaledVector(UP, 0.2), yIn.lerp(yOut, k).normalize());
      fingers = mixFingers(HANDS.rest, { ...HANDS.open, spread: 0.3 }, 0.3 + 0.7 * k);
      pole = out.clone().multiplyScalar(1.1).add(V(0, -1, 0)).addScaledVector(fw, -0.4);
      // (a fan of the hands with the shoulders up: "lots of things", critic r12)
      shrug = 0.3 * k * st.amp;
      break;
    }
    case 'small': {
      // thumb and index nearly meeting, held up between the speaker and the other
      hand = frameZY(ahead.clone().multiplyScalar(0.45).addScaledVector(UP, 0.8).addScaledVector(out, -0.25), ahead.clone().multiplyScalar(-0.5).addScaledVector(out, 0.7));
      fingers = mixFingers(HANDS.rest, HANDS.pinch, minJerk(clamp(k * 1.3, 0, 1)));
      break;
    }
    case 'stop': {
      // the palm flat toward the other, the fingers up and tipped toward them, the wrist cocked back; at the prep the hand
      // is drawn in, the palm still turned down
      const Z = UP.clone().addScaledVector(ahead, 0.3 + 0.6 * (1 - k)).addScaledVector(out, -0.1);
      const Y = ahead.clone().multiplyScalar(-1).addScaledVector(out, 0.25).lerp(UP, 0.6 * (1 - k));
      hand = frameZY(Z, Y.normalize());
      fingers = mixFingers(HANDS.rest, HANDS.flat, 0.4 + 0.6 * k);
      pole = out.clone().multiplyScalar(1.0).add(V(0, -0.8, 0)).addScaledVector(fw, -0.3);
      break;
    }
    case 'hit': {
      // palm down and flat, the fingers ahead; raised at the prep, on the table's top at the stroke
      hand = frameZY(fw.clone().addScaledVector(out, -0.1).addScaledVector(UP, -0.05 + 0.25 * (1 - k)), UP.clone().addScaledVector(fw, -0.15 * (1 - k)));
      fingers = mixFingers(HANDS.rest, HANDS.flat, 0.5 + 0.5 * k);
      break;
    }
    case 'shrug': {
      // a palm up, out to the side, and the shoulders up
      hand = frameZY(fw.clone().multiplyScalar(0.8).addScaledVector(out, 0.55), UP.clone().multiplyScalar(-1).lerp(out, 1 - k).normalize());
      fingers = mixFingers(HANDS.rest, HANDS.open, 0.3 + 0.7 * k);
      shrug = 0.6 * k * st.amp;
      break;
    }
  }
  // seated, a hand over the table stays well above its top (a hit comes down onto it: HIT.down at the stroke)
  if (env.seated) {
    const [x0, z0, x1, z1] = TABLE.rect;
    const inside = Math.min(wrist.x - x0, x1 - wrist.x, wrist.z - z0, z1 - wrist.z);
    const k2 = clamp((inside + 0.16) / 0.1, 0, 1);
    const min = TABLE.top + (st.kind === 'hit' ? TABLE_ABOVE + (HIT.down - TABLE_ABOVE) * clamp(k, 0, 1) : TABLE_ABOVE) * S1;
    if (k2 > 0 && wrist.y < min) wrist.y += (min - wrist.y) * k2;
  }
  // (standing at the kitchen run, a hand over the counter stays above its top: COUNTER_ABOVE; June's hand went 6 cm into the
  // counter gesturing at the stove, 14 at 8.4 and 10.2)
  if (!env.seated) {
    const inside = Math.min(wrist.x - KITCHEN.x0, KITCHEN.x1 - wrist.x, KITCHEN.zFront + COUNTER_ABOVE.edge - wrist.z);
    const k2 = clamp((inside + 0.08) / 0.08, 0, 1);
    const min = KITCHEN.counterTop + COUNTER_ABOVE.h * S1;
    if (k2 > 0 && wrist.y < min) wrist.y += (min - wrist.y) * k2;
  }
  // within the arm's reach of the shoulder
  const reach = (D.upper + D.fore) * c.S * 0.93;
  const dv = wrist.clone().sub(sh);
  if (dv.length() > reach) wrist = sh.clone().addScaledVector(dv.normalize(), reach);
  return { wrist, hand: hand!, fingers: fingers!, pole, shrug };
}

/** the stroke's progress at x s after its strike began (strike STRIKE s): eased in, past its mark by OVER.k, settling back;
 *  a hit speeds up into its impact (no overshoot: it lands on the table) and rebounds a little */
function strikeK(x: number, kind?: GestureKind) {
  const { STRIKE } = ACTING_TIMES;
  if (x <= 0) return 0;
  if (kind === 'hit') {
    if (x < STRIKE) return (x / STRIKE) ** 2.2;
    const y = x - STRIKE;
    return 1 - HIT.rebound * Math.sin(Math.min(Math.PI, y * HIT.decay * 0.5)) * Math.exp(-y * HIT.decay * 0.3);
  }
  // (a stroke that lands on the body, the chest or the temple, lands without overshooting into it)
  if (kind === 'self' || kind === 'temple') return minJerk(Math.min(1, x / STRIKE));
  if (x < STRIKE) return (1 + OVER.k) * minJerk(x / STRIKE);
  const w = 2 * Math.PI * OVER.freq, z = OVER.zeta, wd = w * Math.sqrt(1 - z * z), y = x - STRIKE;
  return 1 + OVER.k * Math.exp(-z * w * y) * (Math.cos(wd * y) + ((z * w) / wd) * Math.sin(wd * y));
}

function mixArm(a: ArmPose, b: ArmPose, u: number): ArmPose {
  return {
    wrist: a.wrist.clone().lerp(b.wrist, u),
    hand: a.hand.clone().slerp(b.hand, u),
    pole: (a.pole ?? V(0, -1, 0)).clone().lerp(b.pole ?? V(0, -1, 0), u),
    // (FINGER_WAVE: the fingers one after another through a stroke's change, hands.ts)
    fingers: mixFingers(a.fingers ?? HANDS.rest, b.fingers ?? HANDS.rest, u, animOn('fingerwave') ? FINGER_WAVE.step : 0),
    shrug: (a.shrug ?? 0) + ((b.shrug ?? 0) - (a.shrug ?? 0)) * u,
  };
}

/**
 * a phrase at t: the arm on side `s` as the phrase has it, and how much of it (w, 0..1) over the arm at rest. Up from rest
 * into the first stroke's prep over the PREP before its strike, each strike STRIKE long onto its stroke (overshooting and
 * settling), held, on to the next stroke's prep, and back to rest over RELEASE after the last hold
 */
export function phraseArm(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', ph: Phrase, t: number, env: GestureEnv): { arm: ArmPose; w: number } | null {
  const { STRIKE } = ACTING_TIMES;
  if (t <= ph.t0 || t >= ph.t1) return null;
  const st = ph.strokes;
  const first = st[0], last = st[st.length - 1];
  const prep0 = first.tS - STRIKE;
  const up = minJerk((t - ph.t0) / Math.max(0.05, prep0 - ph.t0));
  const down = 1 - minJerk((t - last.tH) / Math.max(0.05, ph.t1 - last.tH));
  const w = Math.min(up, down);
  // which segment: before the first strike, a strike/hold, or between a hold and the next strike
  let i = 0;
  while (i + 1 < st.length && t >= st[i + 1].tS - STRIKE) i++;
  const cur = st[i];
  let arm: ArmPose;
  if (t < cur.tS - STRIKE) arm = strokeArm(c, body, s, cur, 0, env);
  else if (i + 1 < st.length && t > cur.tH) {
    // on to the next stroke's prep, from this one's hold
    const nx = st[i + 1];
    const u = minJerk((t - cur.tH) / Math.max(0.05, nx.tS - STRIKE - cur.tH));
    arm = mixArm(strokeArm(c, body, s, cur, 1, env), strokeArm(c, body, s, nx, 0, env), u);
  } else {
    const k = strikeK(t - (cur.tS - STRIKE), cur.kind);
    arm = mixArm(strokeArm(c, body, s, cur, 0, env), strokeArm(c, body, s, cur, 1, env), k);
    // (HOLD_DRIFT: through its hold the hand drifts and its fingers ease, never one pose held still; not a hit, which rests on the table)
    if (cur.kind !== 'hit' && t > cur.tS) {
      // (gone by the hold's end where the phrase goes on to its next stroke: cut there, the fingers snapped 19 px in a sub-frame,
      // 01 at 86.63)
      const nextOn = i + 1 < st.length;
      const x = t - cur.tS, S1 = c.S / 1.45, kd = Math.min(1, x / 0.25) * (nextOn ? 1 - ss(cur.tH - 0.2, cur.tH, t) : 1);
      const ph = cur.h * 6.28;
      arm.wrist.add(V(Math.sin(6.28 * HOLD_DRIFT.hz * x + ph), Math.cos(6.28 * HOLD_DRIFT.hz * 0.7 * x + ph) * 0.6, Math.sin(6.28 * HOLD_DRIFT.hz * 1.3 * x + ph * 1.7)).multiplyScalar(HOLD_DRIFT.amp * S1 * kd));
      arm.fingers = mixFingers(arm.fingers ?? HANDS.rest, HANDS.rest, HOLD_DRIFT.relax * clamp((x - 0.25) / Math.max(0.2, cur.tH - cur.tS), 0, 1) * (nextOn ? 1 - ss(cur.tH - 0.2, cur.tH, t) : 1));
    }
  }
  return { arm, w };
}

/**
 * how much of a phrase's arm is at a temple stroke at t (0..1): the phrase's envelope times the stroke's way in, and out to
 * the next stroke's prep; none at a prep or another stroke. perform.ts TEMPLE_POSED puts that share of the index at the
 * posed head's own temple
 */
export function templeShare(ph: Phrase, t: number): number {
  const { STRIKE } = ACTING_TIMES;
  if (t <= ph.t0 || t >= ph.t1) return 0;
  const st = ph.strokes;
  if (!st.some((x) => x.kind === 'temple')) return 0;
  const first = st[0], last = st[st.length - 1];
  const up = minJerk((t - ph.t0) / Math.max(0.05, first.tS - STRIKE - ph.t0));
  const down = 1 - minJerk((t - last.tH) / Math.max(0.05, ph.t1 - last.tH));
  const w = Math.min(up, down);
  let i = 0;
  while (i + 1 < st.length && t >= st[i + 1].tS - STRIKE) i++;
  const cur = st[i];
  if (cur.kind !== 'temple' || t < cur.tS - STRIKE) return 0;
  if (i + 1 < st.length && t > cur.tH) return w * (1 - minJerk((t - cur.tH) / Math.max(0.05, st[i + 1].tS - STRIKE - cur.tH)));
  return w * strikeK(t - (cur.tS - STRIKE), cur.kind);
}

export { mixArm };
