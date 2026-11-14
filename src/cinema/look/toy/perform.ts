import * as THREE from 'three';
import type { StageFrame, SceneInfo } from '../../../show/stage/look.ts';
import type { ActorState } from '../../../show/stage/blocking.ts';
import type { ActorCue, Emotion } from '../../../show/director.ts';
import { springStep, springKick, minJerk } from '../../kit/motion.ts';
import { noise1 } from '../../kit/anim.ts';
import { MARK_POS, SEATS, TABLE, KITCHEN, walkPath, pathLength, LOOK_AT, dropSpot, markSpot, PROP_REST, CAMERAS, LAMP_WALL_SWITCH, OBSTACLES, ROOM, type XZ } from './set-layout.ts';
import { pageGripFingers, thumbAim } from './hands.ts';
import { CUP_HOLD_FINGERS, HANDS, PAGE_GRIP, VISEMES, addMouth, cupAxis, frameZY, lerpMouth, mixFingers, mouthAt, type ArmPose, type BodyPose, type FacePose, type FingerPose, type FootPose, type MouthKey, type ToyCharacter } from './character.ts';
import { MOUTH_REST, type MouthShape } from './materials.ts';
import { restMatrix } from './set-props.ts';
import { BONES, DIMS, FACE, type CharId } from './rig.ts';
import { OPENING_NAMES, OPERATE as HANDLE_OP, OPENINGS, openness, handleWorld, leafMatrix, valueOpen, type Opening, type HandleWorld } from './set-openings.ts';
import { REACH, SWING, PULL, SIT, GESTURE } from '../../../show/stage/blocking.ts';
import { UP, fwdOf, leftOf, sitPose, standPose, armsOnTable, armsHanging, mixPose, lerpAngle, seatLift, shoulderAt, feetStanding } from './poses.ts';
import { ACTING_TIMES, actingOf, wordTimes, type Phrase } from './acting.ts';
import { AIM_POINT, aimPointArm, phraseArm, templeShare, type PointLive } from './gestures.ts';
import { lipsyncAt } from './lipsync.ts';
import { FINGER_WAVE, fingerJoints, handCapsules } from './hands.ts';
import { animOn, anim2On, anim3On } from './anim.ts';
import { CHANGE_BLINK, EXPRESS, expressAt, expressChanges, expressFace, expressGaze } from './express.ts';
import { headExact } from './sculpt-face.ts';
import { eyeTurn } from './face.ts';
import type { Channel, ChannelPose } from './face-rig.ts';

/**
 * DESIGNER TOY · PERFORMANCE: turns one StageFrame (the Blocking's where/what, the Director's cues)
 * into a BodyPose per character, plus where each held prop's grip goes. Pure functions of the frame.
 *
 *   const plan = new Performer(scene, chars)      // once per scene: lip-sync tracks, hand plans, leans
 *   const out = plan.pose(f, ctx)                 // per sub-frame: poses every character (two passes so
 *                                                 // eye-lines find the posed faces); returns prop holds
 *
 * WHAT IT DOES
 *   walking   a path from the layout (walkPath, corners smoothed), feet planted by DISTANCE (they never
 *             slide, whatever the easing), heel-toe pitch, pelvis bob and sway, arms swinging opposite
 *             the legs, the shoulders counter-rotating, the body turning into the walk and out of it
 *   sitting   stand at the chair front → hips back and down onto the seat with a forward lean
 *             (anticipation), forearms onto the table; standing up is the reverse; chairs slide
 *   facing    standing actors turn the body part of the way to whoever they look at; @do face holds a turn
 *   eyes      cue.lookAt / state.look → a world point (an actor's face cheated toward the lens, a prop's
 *             live position, a mark); 'away' = a thinking glance down and aside
 *   mouth     a viseme track from the voice's CHARACTER timings (digraphs, silent letters, word gaps
 *             close the mouth), co-articulated by mouthAt; [laughing] tags open into a laugh
 *   face      blinks, nods and brow lifts on stressed words, emotion → lids / brows / smile / squint
 *   hands     beats while talking (energy), the GESTURES, holding / picking up / putting down props
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** the u at which smoothstep(u) = y */
const smoothInv = (y: number) => {
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (m * m * (3 - 2 * m) < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};

/** ?toyposelog: log every pose's joints (world) to globalThis.__toyPoseLog (the sub-frame continuity probe) */
const POSE_LOG = typeof location !== 'undefined' && location.search.includes('toyposelog');

/** how far the eye-lines cheat toward the lens in two-shots (0 = true eye-lines) */
export const EYE_CHEAT = 0.35;
/** pickup: reach for the prop, grab, lift to the hold (s) */
const PICK = { reach: 0.38, lift: 0.55 };
/** a seated shrug or spread keeps the hands over the table: this far in from its edge, and this far over its top (m at S 1.45) */
const SPREAD_SEAT = { edge: 0.08, up: 0.11 };
/** a prop taken up eases from where it lay into the hand over this share of the lift */
const PICK_TAKE = 0.5;
/** the spoon as a microphone: the mouth from the head's centre (down, forward, to the hand's side), the wrist this far below it (m at S 1.45), and the ease up and down (s) */
const MIC = { down: -0.13, fwd: 0.16, side: 0.11, below: 0.12, in: 0.6, out: 0.4, tip: 0.2, inward: 0.08, elbowOut: 0.25, elbowBack: 0.3, slide: 0.04, palm: 0.012, chin: 0.3 };
/** a forearm over the table keeps its underside this far above the top (m) */
const FORE_CLEAR = 0.002;
/** ... taken up over this much of the top in from its edge (m; at 0.015 an elbow crossing the edge on a stroke dropped the wrist
 *  3 cm between two sub-frames, June's upper arm 1 cm into the top, 01 at 64.73, 16 at 34.75) */
const FORE_EDGE = 0.04;
/** letting go of a two-handed prop, each hand first comes off outward and up this far (m at S 1.45) */
const PUT_OFF = { out: 0.07, up: 0.05 };
/**
 * a prop held by a handle over its top (the kettle) let go of: the hand comes up off the handle and back toward the holder
 * first (m at S 1.45), then down to the side (straight back, the hand and forearm went down through the kettle, 5.8 cm,
 * 14 at 1.38 s); and out to the holding side `out` (back to the shoulder alone, it came up past her chin, 14 at 1.35); after
 * resting on the handle `rest` s once it's set down (inside the withdraw's own time: a beat of contact, then the hand leaves)
 */
const PUT_OFF_TOP = { up: 0.06, back: 0.06, out: 0.1, rest: 0.16, props: new Set(['kettle']) };
/**
 * PUT_REST: a cup set down, the hand stays on it `cup` s, still holding, before it comes off its wall (inside the withdraw's own
 * time, as PUT_OFF_TOP.rest): let go of as it touched, Felix's hand flew off his glass the frame it landed (01 at 96.8)
 */
const PUT_REST = { cup: 0.14 };
/**
 * LETTER_HOLD: the letter held up to read (holdPose 'letter'): the wrist this far under the shoulder, seated and standing (m),
 * and the page tipped back toward the reader by `tilt` (its facing: up + tilt x ahead, ~40 deg). (At -0.24 seated the wrist
 * sat clamped on the table top, the page stood upright on it and the open hand lay flat in front of its lower corner: a
 * letter held by nothing, 17 at 34.1-38.0, review r6 #8; with hands.ts' HANDS.page fingers together it reads as held at its
 * corner, the page's bottom ~6 cm off the table)
 */
const LETTER_HOLD = { seated: -0.13, standing: -0.17, tilt: 0.85 };
/**
 * CUP_SETTLE: a cup set down with one hand in an insert on it (the Director's shot at its landing) comes off it and back to the
 * rest over `back` s after PUT_REST's beat (PUT.back's 0.31 otherwise), the fingers opening at PUT.back's pace. (Off the wall
 * and back to the rest in 0.31 s, the hand swept 17 cm across 01's rim-height glass insert in two blurred frames,
 * 96.93-97.03, review r6. Only in an insert, where the hand fills the frame: everywhere, the slower withdraw dragged Felix's
 * wrapped fingers 2.4 cm through his glass at 13's 67.27, acting-cup-settle.patch)
 */
const CUP_SETTLE = { back: 0.6 };
/**
 * PUT_CALM: a cup is set down calmly: the carry sets off `early` s before the event (landing as before, so it takes 1.1 s, not
 * 0.6), and a seated reach's closing lean, measured at the landing, comes in over the whole carry and goes back over `leanOut` s
 * after the landing (from the carry's second half and back over 0.45 s, Felix's set-down on "One try." lunged his head and
 * chest 0.4 rad to the table and straight back up, 13 at 66.4-67.2). Only these two cups are ever set down (01, 13)
 */
const PUT_CALM = { leanOut: 1.0, early: 0.5 };
/**
 * REACH_FACE: seated, the extra lean of a reach out over the table (a put-down's PUT_LEAN, a pickup's PICK_LEAN, the reach
 * pass's closing lean) is taken back by the neck `k` of the way, so the face stays readable and the eyes do the looking down:
 * with the chest 0.42 rad over the table to set his glass down on "One try.", Felix's face was buried at 66.4-66.8 in his single
 * and it read as a lunge (13, review r7 #2). `globalThis.__toyAB.reachface = false` switches it off
 */
const REACH_FACE = { k: 0.85 };
/** how long before its event a put-down's carry sets off (s): PUT_CALM.early for a cup, landing at e.t + PUT.carry as ever */
const putEarly = (prop: string) => (CUP_PROPS.has(prop) ? PUT_CALM.early : 0);
/**
 * the kettle held by its top handle: the elbow's pole out to the holding side (`out`), down (`down`) and back (`back`). Held
 * up over the counter the wrist is above June's shoulder, and the rest's pole (straight back) put the elbow up at her mouth,
 * the upper arm across her face (critic r10's must-fix, 14 at 0.10-0.68), then the chest rule took it down in a frame as the
 * carry came in over the hob (0.68-0.77)
 */
const KETTLE_POLE = { out: 1.0, down: 0.9, back: 0.2 };
/** holding the kettle, the chest turned toward the master wide's lens by `k` of its angle, at most `max` rad, let go of over the put-down's carry */
const KETTLE_TWIST = { k: 0.3, max: 0.3 };
/**
 * KETTLE_LIFT (the user, 2026-10-20: the objects handled naturally; critic r17: carried up by her chin, June's full kettle read
 * weightless, 14 at 0.10-0.68): standing, a full kettle hangs low at the side, the arm long (`drop` of its length down from
 * the shoulder) and out from under the shoulder (`out`, `fwd` m at S 1.45) so it clears the leg, that shoulder down (`shrug`)
 * and the body leaning away from it (`sway` rad); it's lifted to the carrying hold over `dur` s, ending `end` s before the
 * put-down: up first (the wrist's height over `up` of the lift), swung `swing` m (at S 1.45) out to the side at its middle,
 * then forward (`ahead`) before in across the body over the counter (`in`), the knees dipping `dip` m just before it (rising straight up at the side, it went into
 * the chest's clearance, which pushed it out over the counter, which lifted it 38 cm in a frame). Only a kettle that's put
 * down later is held low
 */
const KETTLE_LIFT = { out: 0.12, fwd: -0.13, drop: 0.86, shrug: -0.35, sway: 0.1, dur: 0.56, end: 0.02, up: [0, 0.6] as const, ahead: [0.45, 0.95] as const, in: [0.6, 1] as const, swing: 0.1, dip: 0.015, clearIn: 0.75, over: 0.2, overOut: [0.85, 1] as const, liftPole: [0.6, 0.3, 1.0] as const, near: 0.15 };
/** KETTLE_LIFT's progress at t (0 hanging low, 1 lifted to the carrying hold) and the hand, or null without a kettle to put down */
function kettleLiftAt(hands: HandEvent[], t: number): { u: number; s: 'L' | 'R'; t0: number } | null {
  const hold = [...hands].reverse().find((e) => e.prop === 'kettle' && e.verb === 'hold' && e.t <= t + 1e-6);
  if (!hold || hold.hand === 'B') return null;
  const drop = hands.find((e) => e.prop === 'kettle' && e.verb === 'drop' && e.t > hold.t);
  if (!drop || t >= drop.t) return null;
  const t1 = drop.t - KETTLE_LIFT.end, t0 = t1 - KETTLE_LIFT.dur;
  return { u: ss(t0, t1, t), s: hold.hand, t0 };
}
/**
 * ACCENT: a stressed word's brow accent (acting.ts UPPER.flash, in the face rig's channel units): the brow nearer the lens
 * rises `near` of the far one's, and the accent takes a brow's raise no higher than `cap` (it rides any held key: the two
 * added went past the rig's range)
 */
const ACCENT = { near: 0.6, cap: 1.3 };
/** a cup held at the table, its hand turned round it about the vertical (rad, × the hand's side: + out), per prop */
const CUP_TURN: Record<string, number> = { glass: 0.9 };
/** a reach the posed hand still falls short of leans in up to this much more (rad: seated, standing) */
const REACH_LEAN = { seat: 0.3, stand: 0.1 };
/** seated, the most a pickup at the arm's full stretch leans the body in (rad) */
const PICK_LEAN = 0.5;
/**
 * PICK_LEAN_EASE: that lean comes in over `inK` times the hand's reach, after a small lean back first (`antic` of it, over the
 * first `anticAt` of the way): in over the reach alone, eased, Felix's head dropped 40% of its height in two frames at the cut
 * to his single, with nothing before it (01 at 92.1-92.3, critic r12); the reach pass's lean on top of it is let go of over
 * the lift's first `goalOut`
 */
const PICK_LEAN_EASE = { inK: 1.35, antic: 0.1, anticAt: 0.3, goalOut: 0.35 };
/** a round prop's pickup comes in from just outside it: out past the grip, up, and the share of the reach spent getting there (m at S 1.45) */
const PICK_PRE = { out: 0.09, up: 0.05, share: 0.7 };
/**
 * PICK_GRAB (the user, 2026-10-20: the objects handled naturally): round the glass, the hand arrives open on its wall by
 * `arrive` of the reach and the fingers close on it over `close` (shares of the reach), contact first, then the grip (they
 * closed over its last 30% while the hand was still coming in, 01's Felix at 92.2)
 */
const PICK_GRAB = { arrive: 0.86, close: [0.82, 1] as const };
/** put-down: carry to the spot, release, withdraw (s) */
const PUT = { carry: 0.6, back: 0.45, arc: 0.08, hover: 0.12 };
/**
 * the acting pass (each a named constant). CARRY_ARC: a put-down's carry goes out over the spot (over its first `out`) and
 * down onto it (from `down` on) in one move, the two overlapping; a pickup's way out beside the prop and in onto it overlap
 * by `lap` of the reach either side: in turn, the hand stopped dead over the spot halfway. Over the spot it rises no higher
 * above the carry's higher end than `rise` of the run carried (m per m), within `lift` (m at S 1.45), and goes out past it
 * at most `outRun` of the run: lifted the full PUT.hover over the hob, June's kettle came up to her chin for a 20 cm move,
 * as if she sniffed it (14 at 0.8-1.2 s). From a hold well above the spot, the hover is as it was
 */
const CARRY_ARC = { out: 0.65, down: 0.35, lap: 0.15, rise: 0.25, lift: [0.05, 0.1] as const, outRun: 0.4 };
/**
 * SETTLE: a move's follow-through: it ends `over` of its length past its mark and comes back on a damped spring (`zeta`,
 * `freq` Hz), a pure function of the time since it began, done by `tail` (s) after its own end
 */
const SETTLE = { over: 0.07, zeta: 0.65, freq: 2.2, tail: 0.6 };
/**
 * GLANCE (anticipation): where the eyes go before a move, as the change of eye-line it is: to a put-down's spot `put.lead`
 * s before the carry and through `put.until` of it; to a pickup's prop `pick.lead` s before the reach; where a walk is going
 * `walk.lead` s before it sets off, for `walk.hold` s; and, walking to a chair, down at the seat `chair.lead` s before
 * arriving, for `chair.dur` s. The eyes do most of it, the head `head` of its usual share (with the head's usual share, the
 * glance at the trivet bowed June's head till her face was gone, 16 at 0.9 s, and the one at her chair in her close at 7.1 s)
 *
 * Cheated to the lens, as animators do: the head's part of a glance takes the face at most `away` (rad) further from the
 * lens than the look without it, and never past profile (the eyes do the rest, within EYE_TURN): Felix's glance at the
 * stove gave the wide the back of his head for half a second, 15 at 1.0-1.4 s. In the glancer's own single or close it is
 * the eyes' alone, with a `dip` (rad) of the head, and one a walk (the one nearer its start): June's two glances down in
 * her close read as two thoughts, 16 at 6.0-7.0 s. None starts on the glancer's own line, or within `line` s of a line
 * they're listening to: the eye-line to the partner wins there; but a pickup's or put-down's that would start on it starts on the line's
 * last `own.tail` s instead, if at least `own.min` s of it is left (the eyes reach the thing before the hand)
 */
const GLANCE = { put: { lead: 0.3, until: 0.8 }, pick: { lead: 0.3 }, walk: { lead: 0.3, hold: 0.45 }, chair: { lead: 1.0, dur: 0.55 }, head: 0.4, away: Math.PI / 4, dip: 0.06, line: 0.3, own: { tail: 0.15, min: 0.3 }, subjOut: 0.45 };
/**
 * WALK_LOOK: walking, the eyes don't stay on someone further round than `reach` (rad) from the way the body faces (the neck's
 * 1.2 and the eyes' turn are all there is): they go where the walk goes (WAY: ahead along its path) until the other is back
 * in reach.
 * June set off for her chair with her eyes on Felix behind her, the head at the neck's limit and the eyes asked 67 deg into
 * the corner of her head (01 at 36.6-36.9). Gaps under `fill` s are one stretch, a stretch under `min` s is left alone, one
 * starting within `lead` s of the walk's start starts with it (GLANCE.walk.lead before: the eyes go first), and one ending
 * within `hold` s of the next change of eye-line (a glance, the next cue) holds on to it. A script's own look (an @do look,
 * reading) is kept, and so is the eye-line on their own line (talking over the shoulder) and in their own single, close or OTS,
 * and on a walk away from the audience: a stretch where the way is more than `lens` rad from the master wide's lens and the
 * other within it (half the stretch or more) keeps the eye-line on the other, and the face in the shot (13's June to the lamp,
 * 15's Felix to the kettle, both in the establish)
 */
const WALK_LOOK = { reach: 1.6, fill: 0.4, min: 0.15, lead: 0.6, hold: 0.8, lens: 1.75 };
/** overlap: the head follows the eyes `head` s behind, a standing body turns after its look `body` s behind (0: any lag there threw Felix's face 3.4 cm inside a frame at the door as Okafor left, 10 at 33.83 s), a walk's arms swing `arms` s behind its legs (s) */
const LAG = { head: 0.08, body: 0, arms: 0.11 };
/**
 * SIT_SETTLE: the torso settles back after a sit (`lean` rad at its deepest, on SETTLE's spring) from the seat's contact
 * (SIT_PATH.down[1] of the sit); STAND_ANTIC: it leans back `lean` (rad) over the `lead` s before a stand-up and
 * `after` s into it, the head `pitch` (rad) down with it
 */
/** (critic r14: the sit "drops in about 4 frames with no settle": the settle 0.08 -> 0.12 (at 0.16 June's upper arm went 4 cm into her chest, 01 at 38.67), the squash 1.2 -> 2.4 cm over 0.05 -> 0.09 s) */
const SIT_SETTLE = { lean: 0.12 };
/**
 * SIT_PATH: the sit on its own clock (lin, 0 standing .. 1 seated, SIT s). Sitting down: the knees give first (`give` of
 * the drop over `give0`) as the torso pitches forward `lean` rad over `leanIn` (the head over the knees), the hips go back
 * over `back` and down over `down` on an arc, slowing into the seat (`slow`: the share of the drop's curve that's eased
 * out only, so the last frames before contact are the slowest), the seat's contact at down[1] squashing the hips `squash` m
 * (at S 1.45) for about `squashT` s; the torso rises out of the lean over `leanOut` into the rest's slump. Sitting, the lean
 * starts before the sit (`leanIn[0]` < 0: in the walk's last steps, PRE_SIT); standing up it runs over `leanUp`. Standing up
 * runs the same clock backwards with its own `up` give, back and down, the hips' way up eased at both ends (no contact). (Before: the knees bent, the torso pitched
 * 23 deg and the hands moved in 2-3 frames at 12 fps and the hips landed with no speed, so it read as a drop in two frames:
 * 01's June at 37.95-38.12 s; critic r16 there still: "drops from standing to seated in 3 frames, no slow-in"; and critic
 * r17: "a drop into the chair in about 0.25 s, no forward lean": the drop 0.16-0.74 with `slow` 0.6 put 0.29 of it into one
 * 12 fps frame (37.87-37.95); now 0.16-0.18 a frame over six, the lean from 0.15 s before the sit)
 */
const SIT_PATH = { give: 0.15, give0: [0, 0.3] as const, back: [0.05, 0.58] as const, down: [0.18, 0.76] as const, slow: 0.25, lean: 0.55, leanIn: [-0.17, 0.3] as const, leanUp: [0, 0.32] as const, up: { give: 0.22, back: [0.1, 0.6] as const, down: [0.16, 0.74] as const }, leanOut: [0.64, 1] as const, squash: 0.024, squashT: 0.09 };
/**
 * PRE_SIT (critic r17: "a straight-legged post with arms hanging, then a drop into the chair", 01's June at 37.37-38.04): the
 * sit's anticipation, on the clock `tau` (s from the sit's start, negative before it: the walk's last steps). The weight goes
 * onto the chair-side (trailing) leg over `in`: the hips `hip` m (at S 1.45) over it and that hip up `roll` rad, the
 * shoulders tilted the other way (`sway` rad of the spine against the hips; the lead hand `flank` m further out, clear of the
 * chest's side as it swings over), the head tilted back across `head` rad; the
 * other knee bends, its heel up `heel` rad (the ankle raised so the toe stays down) over `heelIn` and down again by `heelOut`
 * (before that foot's step under the table); the knees give `sink` m over `sinkIn`, handed to the drop over `sinkOut`; all
 * of it gone over `out` as the hips go back (it replaces SIT_PATH's old in-sit `shift`/`tilt`, 2.5 cm and 0.07 rad over
 * 0.16 s, which no strip showed). Only for those in `who` (the weight): Felix sits from right at the table's edge, and with
 * it his free knee went 1.7 cm into the top and his lead upper arm 4.2-4.6 cm into his chest (04, 09, 10, 15); the lean
 * before the sit is everyone's
 */
const PRE_SIT = { who: { JUNE: 1 } as Record<string, number>, in: [-0.5, -0.22] as const, out: [0.02, 0.34] as const, hip: 0.055, roll: 0.13, sway: -0.25, flank: 0.025, head: 0.1, heel: 0.3, heelIn: [-0.22, -0.02] as const, heelOut: [0.1, 0.3] as const, sink: 0.022, sinkIn: [-0.3, 0] as const, sinkOut: [0.05, 0.4] as const };
/**
 * SIT_HAND, sitting down: the `lead` hand (the one whose rest is on the table) reaches for the table's edge over `reach`
 * of the sit (wrist `up` m over the top, `inside` it from the edge; turned flat over `flat` of the reach and lifted `lift` m
 * at its middle), plants palm down there through `hold` (the wrist broken
 * back by the forearm's slope, the shoulder rising `shrug` under the load over `load`), and lets go on to its rest over
 * `away`; the other (`trail`) reaches back to the seat beside the hip (`seat`: `out` hip widths out, `back` m behind the hip
 * point, `up` m over the seat: at 0.07 the fingers, hanging forward and down, went 2-2.3 cm into the seat on every sit, 01 38.3,
 * 09 2.8, 10 47.9/48.9, 13 7.5, 14 17.0, 15 12.8, 16 8.4; at 0.11 the hand rests on the seat's edge) over `trail`, and goes on to
 * its rest over `trailAway`. Standing up, the lead hand pushes off
 * the edge the old way: reach and hold as shares of the arms' clock (`upReach`, `upHold`), the other from `upTrail`.
 * `after`: the rest read for the lead hand, this long past the sit's end (once per sit: read at t + after, it flipped as
 * the rest schedule changed during the sit, both arms 17 cm inside a frame, 01's June at 37.97 s)
 */
/** the feet's step between the standing spot and the seated one in a sit or a stand: a seated shuffle, not a stride. The foot
 *  comes up over the first `up` of the step's clock and down over its last, and moves along only between `edge` and 1 - `edge`,
 *  so it never skims the floor; lifted `lift` m (at S 1.45) for a step of `full` m or more, less for a shorter one, the toe up
 *  `pitch` rad with it (at 0.05 m and 0.25 rad on a sine, June's soles rose 4.5-4.7 cm toe-up on her 13-20 cm steps under the
 *  table, hovering as she landed, critic r16 at 01 38.20; just lowered, the step's ends slid along the floor) */
const SIT_FOOT = { lift: 0.025, full: 0.05, pitch: 0.1, edge: 0.15, up: 0.25 };
const SIT_HAND = {
  reach: [0, 0.22] as const, hold: [0.22, 0.48] as const, away: [0.48, 1] as const, load: [0.18, 0.42] as const, shrug: 0.9,
  trail: [0.02, 0.5] as const, trailAway: [0.56, 1] as const, seat: { out: 2.7, back: 0.02, up: 0.11 },
  upReach: [0, 0.5] as const, upHold: [0.5, 0.78] as const, upTrail: 0.25,
  inside: 0.03, up: 0.03, after: 0.3, flat: 0.5, lift: 0.04,
};
/**
 * SIT_GLANCE: sitting down, the eyes go down to the seat beside the hip on the trailing hand's side `lead` s before the
 * sit starts, the head following, for `hold` s (the sit's own; kept over a partner's line: physical need beats the
 * eye-line); the place looked at is `side` m out from the seat's hip point, `fwd` ahead of it, `up` over the seat
 */
const SIT_GLANCE = { lead: 0.12, hold: 0.42, side: 0.3, fwd: 0.18, up: 0.02 };
/**
 * SIT_THIGH: while the chair is still out (the sit's end until the scoot in, the scoot out before a stand), a rest hand
 * the table is out of reach for rests on the top of the thigh instead (`fwd` thigh lengths ahead of the hip, `out` hip
 * widths out, `up` the pelvis heights up), palm down, and goes to the table as the chair comes in (with the chair out the
 * table's rests were 10-15 cm past the hand's reach, and both forearms hovered in the air: 01's June at 38.3-38.8 s). A
 * rest is a table one by its height; it goes between the two as the chair's out share runs over `on` (by how far the rest
 * hung out in front of the top instead, the hand flew to the table in 0.1 s as the chair came in), on an arc `arc` m up
 * and `back` m back from the table at its middle
 */
const SIT_THIGH = { fwd: 0.72, out: 1.0, up: 1.08, on: [0.2, 0.85] as const, arc: 0.07, back: 0.04, fingers: { curl: [0.25, 0.38, 0.52], tip: 0.45, spread: 0.07, thumb: 0.2, thumbCurl: 0.25, wrist: [0, -0.2] } as FingerPose };
const STAND_ANTIC = { lean: 0.09, pitch: 0.06, lead: 0.17, after: 0.1 };
/**
 * SIT_SLUMP: after the seat's contact the sitter settles into it, not bolt upright: a slump forward (`lean` rad) and the
 * shoulders turned toward the other chair (`twist` of the way, at most `max` rad) with a tilt (`roll` rad), in over `in`
 * s, held `hold` s, and given back to the rest pose over `out` s (June held square and upright with both hands on her
 * thighs after her sit, 01 at 38.45-38.87)
 */
/**
 * LOOK_HUNCH: seated, looking at something in their own hand, the body curls over it (`lean` rad, in over `in` s); looking
 * up from it, the chest comes up first, from `lead` s before the eye-line changes over `out` s, the head arriving after it
 * on the eye-line's turn, past level by `over` rad and settling (SETTLE's spring) from `overAt` s after the change. (The
 * head rose on the neck alone in two frames, the shoulders still hunched: 01's Felix from the glass to June at 94.02-94.19)
 */
const LOOK_HUNCH = { lean: 0.09, in: 0.45, lead: 0.16, out: 0.3, over: 0.035, overAt: 0.18 };
const SIT_SLUMP = { lean: 0.07, twist: 0.6, max: 0.3, roll: 0.035, in: 0.45, hold: 1.4, out: 0.9 };
/** SIT_SLUMP's weight at t for an actor's posture spans (0..1): from the latest sit's contact */
function sitSlumpK(spans: { posture: string; t0: number; t1: number }[], t: number) {
  const contactOf = (x: { t1: number }) => x.t1 - SIT * (1 - SIT_PATH.down[1]);
  const sat = [...spans].reverse().find((x) => x.posture === 'sit' && Number.isFinite(x.t1) && x.t1 - x.t0 > 0.3 && contactOf(x) <= t);
  if (!sat) return 0;
  const c = contactOf(sat);
  // (and gone before the next stand-up starts)
  const next = spans.find((x) => x.posture === 'stand' && x.t0 > c);
  const k = ss(c, c + SIT_SLUMP.in, t) * (1 - ss(c + SIT_SLUMP.in + SIT_SLUMP.hold, c + SIT_SLUMP.in + SIT_SLUMP.hold + SIT_SLUMP.out, t));
  return next ? k * (1 - ss(next.t0 - 0.6, next.t0 - 0.2, t)) : k;
}
/** the sit's own clock (0 standing .. 1 seated) from the Blocking's eased posture progress */
function sitLin(st: { posture: string; postureU: number }) {
  return st.posture === 'sit' ? easeInv(st.postureU) : 1 - easeInv(st.postureU);
}
/** the sit's pose blend, its hips' way back and down, and the torso's lean in (SIT_PATH), each 0..1 on the sit's clock */
const sitMixU = (lin: number) => ss(0, 1, lin);
const sitBackU = (lin: number, sitting = true) => (sitting ? ss(SIT_PATH.back[0], SIT_PATH.back[1], lin) : ss(SIT_PATH.up.back[0], SIT_PATH.up.back[1], lin));
/** (sitting: eased out only for `slow` of it, slowing into the seat; standing up: eased at both ends) */
const sitDownU = (lin: number, sitting = true) => {
  const P = sitting ? SIT_PATH : SIT_PATH.up;
  const x = clamp((lin - P.down[0]) / (P.down[1] - P.down[0]), 0, 1);
  const main = sitting ? (1 - SIT_PATH.slow) * x * x * (3 - 2 * x) + SIT_PATH.slow * (1 - (1 - x) ** 3) : x * x * (3 - 2 * x);
  return P.give * ss(SIT_PATH.give0[0], SIT_PATH.give0[1], lin) + (1 - P.give) * main;
};
/** (sitting, the lean starts before the sit's clock: `lin` < 0 is the walk's last steps; standing up it's over `leanUp`) */
const sitDip = (lin: number, sitting = true) => (sitting ? ss(SIT_PATH.leanIn[0], SIT_PATH.leanIn[1], lin) : ss(SIT_PATH.leanUp[0], SIT_PATH.leanUp[1], lin)) * (1 - ss(SIT_PATH.leanOut[0], SIT_PATH.leanOut[1], lin));
/** PRE_SIT's clock for an actor at t: s from the start of the sit under way or coming (within PRE_SIT.in[0] of it), else null */
function preSitTau(spans: { posture: string; t0: number; t1: number }[], t: number) {
  for (const x of spans) {
    if (x.posture !== 'sit' || !Number.isFinite(x.t1)) continue;
    const s0 = x.t1 - SIT;
    if (s0 < x.t0 - 0.05) continue;
    if (t >= s0 + PRE_SIT.in[0] && t <= x.t1) return t - s0;
  }
  return null;
}
/** the seat's contact squash (0..1..0): up to 1 `squashT` s after contact, gone in about four times that */
const squashBump = (y: number) => (y <= 0 ? 0 : (y / SIT_PATH.squashT) * Math.exp(1 - y / SIT_PATH.squashT));
/** SETTLE's spring after a move that ends at rest: 0 at 0 with no speed, back past 0 (to -1 at most) and settling (the damped step's ring less its critically damped part, normalised) */
const settleBump = (() => {
  const w = 2 * Math.PI * SETTLE.freq, z = SETTLE.zeta, wd = w * Math.sqrt(1 - z * z), sg = z * w;
  const h = (y: number) => (y <= 0 ? 0 : Math.exp(-sg * y) * (Math.cos(wd * y) + (sg / wd) * Math.sin(wd * y)) - Math.exp(-sg * y) * (1 + sg * y));
  let lo = 0;
  for (let y = 0; y < 2; y += 0.002) lo = Math.min(lo, h(y));
  return (y: number) => (lo < 0 ? h(y) / -lo : 0);
})();
/** a move eased over `dur` (s) `x` (s) in, ending in SETTLE's overshoot and damped return (0 before, 1 when settled) */
function settled(x: number, dur: number) {
  if (x <= 0) return 0;
  if (x < dur) return (1 + SETTLE.over) * minJerk(x / dur);
  const w = 2 * Math.PI * SETTLE.freq, z = SETTLE.zeta, wd = w * Math.sqrt(1 - z * z), y = x - dur;
  return 1 + SETTLE.over * Math.exp(-z * w * y) * (Math.cos(wd * y) + ((z * w) / wd) * Math.sin(wd * y));
}
/**
 * a one-handed put-down lets go of the body's clearance over the carry's last part (from this share of it): the prop is let
 * go of where the set lays it, so a push still on at the release stepped the hand to the spot inside a frame (June's
 * kettle on its trivet in 16 at 1.2 s, 0.7 cm with its steam out of the box, 11 cm with it)
 */
const PUT_CLEAR_FADE = 0.75;
/**
 * a one-handed put-down's fingers take the landing grip's own over the carry from this share of it on (the phone's flat
 * palm): held curled round it to the end, they wrapped under its edge into the table, 1.8 cm, and flattened between two
 * sub-frames as it was let go, 12's Felix laying his phone face down at 1.38 s
 */
const PUT_FINGERS = 0.6;
/** ...and a phone held in the palm has them open by the time it's within PUT_OPEN[0] of the table's top (from PUT_OPEN[1], m at
 *  S 1.45, its grip point over the top): opened by the carry's share alone, the curled fingers still wrapped under it as the
 *  hand came down, 2.3 cm into the table, 12 at 1.30-1.43 and 02 at 14.47 */
const PUT_OPEN = [0.03, 0.08] as const;
/** a phone laid down or taken up flat in the palm: the flat hand with its thumb out in the palm's plane (pageLay's): HANDS.flat's
 *  thumb hangs ~5 cm under the palm, and lying on the phone it went 2.2-2.3 cm into the table (12 at 1.40, 02 at 14.47) */
const PHONE_LAY: FingerPose = { ...HANDS.flat, thumbRot: HANDS.pageLay.thumbRot, thumbJoints: HANDS.pageLay.thumbJoints };
/**
 * a reach the posed hand may lean in further for: its hands, the most extra lean. A put-down's withdraw gives `at`, the
 * hands where they let go, and `scale`, the withdraw's envelope: the lean is reckoned as if the hands were still there and
 * eased out by it (reckoned on the hands coming away, it chased them back at their own speed, ten times over through a
 * shallow slope: June's lean fell 0.06 rad in 8 ms, her face 2.9 cm between two frames, setting the box down in 01 at 28.6 s)
 */
interface ReachGoal {
  hands: ('L' | 'R')[];
  cap: number;
  at?: Partial<Record<'L' | 'R', { wrist: THREE.Vector3; hand: THREE.Quaternion }>>;
  scale?: number;
}
/** showing a held page: how far out from the chest (m at S 1.45), and the most it turns toward the other, to the holding hand's side and across the body (rad) */
const SHOW = { reach: 0.34, side: 1.0, cross: 0.12, out: 0.16, up: -0.1 };
/** a held prop keeps this far from the torso and the head (m) */
const BODY_CLEAR = 0.03;
/**
 * a held prop over the kitchen counter is lifted until its underside clears the top (the hob's grates where it's over the
 * hob) by `gap` (m), taken up over `edge` (m) in from the counter's front: hung at the hip by the stove, the kettle sat
 * in the counter's front, 14 at 0-1.1 s
 */
const COUNTER_CLEAR = { gap: 0.01, edge: 0.06, grates: 0.026 };
/** how far a chair slides out for its sitter to get in or out (m; look.ts slides the chair by chairOffset) */
export const CHAIR_OUT = 0.32;
/** seated, chair and sitter scoot in together after they settle, and out again before standing (s) */
const SCOOT = { delay: 0.2, dur: 0.8, lead: 0.9 };
/** scooting, the feet step (one, then the other) instead of dragging: each foot's share of the scoot, and its lift (m at S 1.45) */
const SCOOT_STEP = { share: 0.55, lift: 0.035 };
/** LID_CALM: the most the old lid inputs (the emotion, the affect, the listener's open look) widen the eyes; `&toyoff=eyescalm` */
const LID_CALM = { on: anim3On('eyescalm'), open: 0.05 };
/** EXPRESS_STAND: an attitude's spine in a standing body (standLean) */
const EXPRESS_STAND = { on: anim3On('standlean'), fwd: 0.06, back: 0.03, slump: 0.2, max: 0.08, out: 0.6, in: 0.9 };
/** MOUTH_EVEN: the most the mouth's two corners differ (channel units) and the most it goes to one side; `&toyoff=evenface` */
const MOUTH_EVEN = { on: anim3On('evenface'), diff: 0.1, side: 0.07 };
/** r3:acting3 MOUTH_SOFT (`&toyoff=softmouth`): per character, the most the two sides of the mouth and cheeks differ (`diff`), the lower lids (`lids`), the most the mouth goes to a side */
const MOUTH_SOFT = { on: anim3On('softmouth'), who: { JUNE: { diff: 0.015, lids: 0.04, side: 0.01 } } as Record<string, { diff: number; lids: number; side: number }> };
/** LID_TALK: the most lidDown (the mood's and an attitude's together) through one's own speech; `&toyoff=lidtalk` */
const LID_TALK = { on: anim3On('lidtalk'), max: 0.1 };
/** READ_LEAN: seated, the spine's lean in over a page being read (rad); `&toyoff=readlean` */
const READ_LEAN = { on: anim3On('readlean'), lean: 0.09 };
/** READ_SPAN: a line's reading ends `lead` s before its next tag, eased out over `ease` s (readingAt); `&toyoff=readspan` */
const READ_SPAN = { on: anim3On('readspan'), lead: 0.3, ease: 0.5, show: [0.6, 0.5] as const, showOut: 1.3 };
/** reading a held page: the most the head pitches down (rad); the eyes do the rest */
const READ_PITCH = 0.1;
/** PICK_PITCH: looking down at the phone before picking it up, the head takes what's past `eyes` rad of the eyes' share, at most `max` rad (`__toyAB.pickpitch`) */
const PICK_PITCH = { eyes: 0.3, max: 0.15 };
/** where a page being read is held, from the head (m at S 1.45): forward, down (its top under the chin), out to the holding hand's side (clear of the face from the front) */
const READ = { fwd: 0.28, down: 0.265, side: 0.2 };
/**
 * LETTER_TWO (anim-r3 acting2; `&toyoff=letter2`): seated, a letter is held in BOTH hands, as the reference's Felix holds his
 * (ref_017, ref_053, ref_081): the page in front of the chest on the body's centre line (`side` m off it toward the holding
 * hand), the second hand on its other bottom corner in the same hold (the thumb on its front, the fingers behind:
 * HANDS.page at the mirrored grip). Read, the page is `fwd`, `down` from the head (READ's are for one hand, out to the side)
 * and tipped back by `tilt` (its facing: back + tilt x up). The second hand takes hold over `on` s after the lift and lets go
 * `off` s before the letter is put down, by a gesture's weight on that hand (phraseW) and through a scripted gesture
 * (`gest`: its u in and out), while the page is shown to the other, and while it holds or handles anything else (`busy` s
 * either side); `arc` and `arcOut` lift its way to and from the page and take it out round the page's edge (m at S 1.45);
 * `pole` its elbow (out, down); `turn` its turn on the page (rad; the first hand's is PAGE_GRIP.turn: the two differ, so
 * the hands are not each other's mirror).
 */
const LETTER_TWO = { on: anim3On('letter2'), side: 0.0, fwd: 0.31, down: 0.275, tilt: 0.75, on_: [0.5, 0.5] as const, off: [1.0, 0.4] as const, gest: [0.12, 0.88] as const, busy: 0.55, arc: 0.035, arcOut: 0.05, pole: [0.9, -1] as const, turn: 0.05 };
/** a page turned from the reader to the other dips this far at the middle of the turn, and goes this far out to its hand's side (m at S 1.45) */
const READ_SWAP = { dip: 0.1, out: 0.12 };
/**
 * PHONE_READ: a phone held up to read (holdPose 'phone' while a [reading] line lasts): its screen's centre from the head
 * (approxHead, about the face's front here; m at S 1.45) `fwd`, `down` and `side` (out to the holding hand's side; 2 cm
 * further out and 2 cm lower, it sat against his chin in the 9:16 cut's higher three-quarter view; 2 cm further still and
 * it left the 16:9 close's frame), the
 * screen faced at the head with its top up and the elbow down and `elbowOut` out: the forearm rises to it, the elbow bent
 * about a right angle. The head's clearance of a held prop (clearOfBody) is let go of as it comes up: its sphere round
 * approxHead pushed it out to the arm's full stretch. (Held as a page is read (READ), the screen faced the lens instead
 * of him, 28 cm under his chin: out of his close the whole time, so the message came from something we never saw, 11 at
 * 44.4-49.5, review r6 #7. Up here, its back and the hand show at the close's bottom edge, under the chin, and the screen
 * lights his face). It comes up `lag` s after a page would (and goes down when it would), so the lift off the table and the
 * rise to the face don't add up: together, the phone's corner went 8 cm in a frame as he took it up, 11 at 44.27.
 * Taken up off the table on an arc `arc` m high at its middle (m at S 1.45), the hand turning over the way the forearm turns.
 * Read `hold` s longer than a page (it goes down that much later), and the eyes stay on its reading spot while it goes down,
 * then go to the next eye-line at their own pace: following the phone down to the lap as the reading ended, Felix's head
 * bowed till only his hair was in his close, then came up to stare into the lens (June is just behind it) before the cut,
 * 11 at 49.6-50.25 (review r7). `__toyAB.phonehold = false` plays that ending.
 * `globalThis.__toyAB.phoneread = false` switches it off (held as a page is read)
 */
/**
 * LETTER_GRIP (anim-r3 acting4; `&toyoff=lettergrip`): seated, the letter is GRIPPED by its side edges, as the reference's
 * Felix grips his (ref_017, ref_053: the thumb on the page's front, the fingers curled behind it); it lay on two open hands
 * held out under it like a tray (01 at 9-22). Each hand comes in from the side: its thumb web on the page's side edge
 * `edge` (m: out from the centre line, up from the bottom edge), the fingers in across the page's back and `up` rad above
 * level, the hand hinged back about that edge by `tilt` rad so the knuckles stand off the paper and the fingers curl onto
 * it (hands.ts pageGripFingers). The page stays where the flat hold had it (`pageTilt`, resolveHold). On from the lift to
 * LETTER_TWO.off before the put-down (letterTwoAt's `hold`), off while the page is shown (its front is then away from the
 * holder: the forearm crossed the paper, 4.2 cm at 01's 19.1-23); the second hand by its own weight, a little higher on its
 * edge, level and hinged less (`edge2`, `up2`, `tilt2`: alike, the QA's twin-hands, 01 at 9.25-14.25). The first hand's way
 * between the two holds goes out round the page's edge by `arc` m (straight, its forearm crossed the paper, 1.4 cm at 27.25).
 */
const LETTER_GRIP = { on: anim3On('lettergrip'), tilt: 0.8, up: 0.3, edge: [0.105, 0.105] as const, up2: 0.0, edge2: 0.15, tilt2: 0.6, arc: 0.045 };
/**
 * LETTER_CHEST (anim-r3 acting5; `&toyoff=letterchest`): the letter in both hands is read held UP with the elbows in, as the
 * reference's Felix reads his (ref_017, ref_053): the page `fwd` ahead of the head and `down` under it (LETTER_TWO's 0.31 /
 * 0.275 had the arms out nearly straight over the table), tipped back to the eyes by `tilt`; held, not read, the wrist
 * comes `back` toward the chest and `up` (m at S 1.45); both elbows hang down by the ribs, `pole` [out, down, forward]
 * (it was out to the sides, [1, -1, 0]). By letterTwoAt's `two` for the read's place and its `hold` for the rest, so the
 * pick-up, the show and the put-down are as they were.
 */
const LETTER_CHEST = { on: anim3On('letterchest'), fwd: 0.21, down: 0.28, tilt: 0.7, back: 0, up: 0, pole: [0.22, -1, -0.45] as const };
const PAGE_GRIP_E = pageGripFingers(PAGE_GRIP.corner, PAGE_GRIP.plane, -LETTER_GRIP.up, LETTER_GRIP.tilt);
const PAGE_GRIP_E2 = pageGripFingers(PAGE_GRIP.corner, PAGE_GRIP.plane, -LETTER_GRIP.up2, LETTER_GRIP.tilt2);
/** LETTER_GRIP: hinge a hand that holds a page (`a`: its wrist and frame) back about the page's bottom edge by `psi` rad */
function hingeOnPage(c: ToyCharacter, s: 'L' | 'R', a: { wrist: THREE.Vector3; hand: THREE.Quaternion }, turn: number, psi: number) {
  const sx = s === 'L' ? -1 : 1;
  const C = a.wrist.clone().add(V(sx * PAGE_GRIP.corner[0], PAGE_GRIP.plane, PAGE_GRIP.corner[1]).multiplyScalar(c.handScale).applyQuaternion(a.hand));
  const R = new THREE.Quaternion().setFromAxisAngle(V(-sx * Math.cos(turn), 0, Math.sin(turn)).applyQuaternion(a.hand).normalize(), sx * psi);
  a.wrist.sub(C).applyQuaternion(R).add(C);
  a.hand.premultiply(R);
}
const PHONE_READ = { fwd: 0.1, down: 0.19, side: 0.1, elbowOut: 0.5, flat: 0.7, spin: 0.5, lag: 0.15, arc: 0.06, hold: 0.45 };
/** a hand lying on the table: the fingers nearly flat, so the tips rest on the wood instead of sinking into it */
const TABLE_FINGERS: FingerPose = anim3On('softtable') ? HANDS.tableSoft : HANDS.table; // r3:acting3 (HANDS.tableSoft: the same hand, its fingers closer together) // r3:hands (hands.ts: the fingers arc down from raised knuckles, the thumb lies out in the palm's plane; it was { curl: [0.1, 0.12, 0.14], tip: 0.25, spread: 0.06, thumb: 0.05, thumbCurl: 0.1 })
/** working a door, the window or the freezer: how long the hand takes to let go, and how far a hand can stay on a handle (share of the arm) */
const OPERATE_LET_GO = 0.35;
const HANDLE_KEEP = 1.02;
/**
 * a leaf above the hips (the freezer's door at head height) shut with both hands full: nudged with the back of the hand
 * on its side, still holding what it holds. Where on the door (m from its free edge, up from its bottom edge), how long
 * the hand rides the push after the door starts to swing (s), and where the wrist sits from the contact (m at S 1.45:
 * off the face, down along the fingers so the knuckles meet it)
 */
const NUDGE = { edge: 0.012, up: 0.035, follow: 0.22, back: 0.024, along: 0.04, turnLead: 0.55, turnBack: 0.7, side: 1.2, away: 0.12 };
/**
 * a seated put-down at the arm's full stretch leans in a little (rad, at most), as far as brings the shoulder within
 * `arm` (share of upper + fore) of the landing, so the elbow can bend and lift over what stands in the way. Standing, it
 * bends in up to `stand`, only as far as brings the shoulder within `standArm` of it (the arm all but straight, the body no
 * further over than the reach needs), and the reach pass up to REACH_LEAN.stand more: upright, June's hand stopped short
 * of the hob and the kettle jumped there as she let go, 14 at 1.2 s (26 cm, then 6 cm with the hob nearer)
 */
const PUT_LEAN = { max: 0.2, arm: 0.9, stand: 0.35, standArm: 0.97 };
/** standing, a box set down out on the table: the most the carrier bends in (rad), and the share of the arm the grips may then be from the shoulders (the shoulder estimate runs short of the rig's) */
const BOX_BEND = { max: 0.15, arm: 0.8 };
/** what spills if its hand tips it: a nudging hand holding one turns only about the vertical */
const SPILLS = new Set(['carton', 'mug', 'mug2', 'glass', 'kettle']);
/**
 * turning in place to work an opening: the hips twist the first `from` rad over planted feet; a bigger turn's feet step
 * round to the rest of it as the turn goes, the one on the turn's side first, each lifted (m at S 1.45) before it travels
 */
const OP_STEP = { from: 0.35, lift: 0.04 };
/**
 * the lamp's wall switch (by the hall doorway): the hand reaches to it over REACH, the index fingertip on the rocker at
 * the PropState's `since`, presses it in (m) round `since` + `at` for `len` (s), stays PULL, and comes away over `letGo`.
 * The tip lands `out` (m) off the plate's centre point on the wall (the rocker stands proud of it), along the wall's
 * normal; the hand points into the wall, `up` of the way tipped toward the ceiling, the elbow down and a little out.
 */
const SWITCH = { out: 0.012, press: 0.006, at: 0.1, len: 0.14, letGo: 0.4, up: 0.35, elbowOut: 0.35 };
/** the index fingertip of the pointing hand in hand space (rig HAND: the index's root, along both its joints, to the
 *  pad's end), scaled with the hand */
const INDEX_TIP = [0.0138, -0.003, 0.101] as const;
/**
 * the front door held half open (`open door half`) by its free edge: the lever swings out of reach as it opens, so the
 * hand goes from it to the edge (over `move` s from the release), the palm on the edge, the fingers round it, `drop` (m
 * at S 1.45) under the shoulder, and rides the leaf until the push that shuts it lets go (or a walk sets off). Only
 * while the edge is within `reach` of the arm (the lean takes up the rest)
 */
const EDGE_HOLD = { drop: 0.28, move: 0.5, reach: 1.55, inset: 0.022 };
/** a hip bump (both hands full): how far the hip may travel to the leaf (m), and its timing round the contact (s) */
const BUMP = { reach: 0.45, in: 0.4, hold: 0.4, out: 0.35, turn: 0.35, sway: 0.35 };
/** where the hand holds the phone, along its length from its centre toward its bottom end (m) */
const PHONE_GRIP_SHIFT = 0.045;
/** the phone's thickness (set-props.ts PT: its screen's this far up from its origin, on its back) */
const PHONE_T = 0.009;
/** a letter laid face up turns over in the hand over the carry too (as a face-down one does), so the hand lays it from above */
const LETTER_TURN_FACEUP = true;
/**
 * a page held flat (GRIPS.page): the thumb across its front (HANDS.page) slides off its side (pageOut) as the page comes down
 * within `out` of a table top (m at June's size, the page's grip point over the top: from out[1] to out[0]), and lies flat
 * beside the fingers above the paper (pageLay) within `lay`, so nothing of the hand is under the page as it lands or is taken
 * up (the thumb's under the page plane by up to 2.9 cm in pageOut at Felix's size); `edge` how
 * far outside the top's edges it still counts as over the table (m)
 */
const PAGE_LAY = { out: [0.05, 0.08], lay: [0.02, 0.05], edge: 0.06 };
/** flat things laid down by a palm-down hand: held end for end when their landing would point the fingers back at the elbow (slabFlip) */
const FLIP_PROPS = new Set(['phone', 'sandwich']);
/**
 * round props taken from the holder's side: the grip turned about the prop's own upright axis to face them, decided
 * once per hold from where they sit and where it stands (the glass's grip faced one fixed way, so from Felix's chair
 * the hand reached for the glass's far side, fell 26 cm short and the glass jumped into it)
 */
const SPIN_PROPS = new Set(['glass']);
/** props held round their wall (cups): a hand lets go of one outward first */
const CUP_PROPS = new Set(['glass', 'mug', 'mug2', 'carton']);
/** how far below the mug's own grip (its middle) the hand holds it (m) */
const MUG_GRIP_DROP = 0.014;
/** the hand's length, wrist to fingertip, in hand space (palm 0.05 + fingers 0.048) */
const HAND_LEN = 0.098;
/** what stands on the table that a free hand must clear: radius and height (m) */
/** the rest pose eases in from this share of the way through a sit's settling (u: 1 = seated), and out as a stand starts */
const REST_IN = 0.85;
/** how high over the table's top the wrists carry the hands on and off it as a sit ends or a stand-up begins (m at S 1.45) */
const SIT_ARC = 0.07;
/**
 * a seated hand between the lap and the table top (a rest pose's change, or the sit's arms into one) goes the way the
 * sitting arms do, up off the lap, across over the top and down onto it, by how far under the top one end is (taken up
 * from `under[1]` to `under[0]` under it, m: a hand at the edge, as the lean-back draws it, a few cm under the top, slides
 * on as it did at release, where arced up to the sitting arms' carry it rose 9 cm at her chest, 01~why-quit at 10.1 s),
 * how far onto it the other (within `on` of it), and how far the straight way would pass under
 * the top's level plus `clear` within the hand's length of its edge (taken up over `dip`, m): mixed straight, June's hand
 * from her lap to the table went in through the table's end and its push threw the hand 9 cm up inside a frame, 16 at
 * 9.4 s; arced where the straight way already cleared the edge, the hand flew to her lap at 6 m/s, 13 at 7.5 s
 */
const LAP_ARC = { under: [0.08, 0.04] as const, on: 0.01, clear: 0.04, dip: 0.02 };
/** the share of a sit's time (1 = seated) over which the arms travel between hanging and the table: from, to */
const SIT_ARMS = [0.05, 0.9] as const;
/** STAND_ARMS (poses.ts): the standing habit in the hanging arms is let go of over this (s) before each sit or stand and taken up over it after */
const STAND_ARMS_EASE = 0.5;
/**
 * seated, the hands kept within this share of the arm's length from the rig's shoulder (softly from 0.85 of it): through
 * the sit to its end, and in every rest pose, each before they're mixed (let go of over the sit's last tenth, the table's
 * spot as reckoned for the chair pulled in was 11 cm past June's reach with the chair still out before the scoot, and her
 * arms straightened in 25 ms, the elbows 4 cm between two frames, 14 at 17.0 s)
 */
const SIT_REACH = 0.96;
/** the time share a Blocking posture's eased progress (its quadratic in-out) has reached */
const easeInv = (y: number) => (y <= 0 ? 0 : y >= 1 ? 1 : y < 0.5 ? Math.sqrt(y / 2) : 1 - Math.sqrt((1 - y) * 2) / 2);
/** an eye-line eases from what it was on to what it's on now over this (s): the head turns, the eyes follow */
const LOOK_TURN = 0.28;
/** an eye-line change is paced so the head peaks at this (rad/s; ~190 deg/s), at LOOK_SNAP on a startled line (~300), the head taking LOOK_HEAD_SHARE of the turn; never longer than LOOK_TURN_MAX (s), and never shorter than LOOK_TURN. It arrives LOOK_TURN after its cue whatever its pace (a longer one starts sooner) */
const LOOK_RATE = 3.3;
const LOOK_SNAP = 5.2;
const LOOK_HEAD_SHARE = 0.68;
/** a look at a place (set-layout LOOK_AT: the doorway, the window, the hall) is carried this much more by the head (its
 * share of the turn): at the usual share the eyes did the last of it, and in a three-quarter view their splay read as
 * looking the other way (12's Felix down the hall at 48.5 s) */
const LOOK_PLACE_SHARE = 0.88;
const LOOK_TURN_MAX = 1.2;
/** LOOK_PACE (paceYaw): standing at one mark from `before` s ahead of an eye-line change, it's paced round the facing the
 *  look before it asks for, `at` s before its cue */
const LOOK_PACE = { before: LOOK_TURN_MAX, at: 0.02 };
/** an eye-line change still under way eases from the one before it, and that from the one before, this many deep (cut
 * short, the oldest change's ease drops out as a new one begins, a jump) */
const LOOK_CHAIN = 10;
/** a look round behind past this (rad from the front) turns the head less, back toward the front by straight behind, as
 * the rig does it (character.ts' BEHIND_FADE.still): a change's pace is reckoned on the turn the head shows */
const LOOK_BEHIND = 2.45;
/** WALK_SIDE: walking, a look round past LOOK_BEHIND on the far side from LOOK_BACK's held one is mirrored onto it, taken up over `on` rad */
const WALK_SIDE = { on: 0.3 };
/**
 * LOOK_BACK: not walking, someone or something round behind is looked at over a shoulder, held there: the eye-line no
 * further round than `max` rad from the front (the head at the neck's limit, the eyes the rest), over the shoulder the
 * camera's side for a thing nearer straight behind than `band[1]`, from `band[0]` blended across through the front. (Past
 * the rig's behind-fade the head swung out toward the lens and straight back to the front as the eye-line swept round to
 * Ada in the doorway behind June, her face to the camera for one frame, 19 at 59.23 s). The camera's side is the scene's master
 * wide (PerformCtx.side), the same through every cut: by the shot's camera, a cut flipped the shoulder and the head with it in
 * one frame (14 at 1.68-1.77, critic r8); and taken by how far to the side the camera is (all of it past sin = `camSoft`), not
 * its sign: as a walker turned, the camera crossed straight ahead and the shoulder flipped, Felix's head at 4,000 rad/s
 * (08 at 13.93, keeper). A walk lets go of it over its first fifth and takes it up from its last fifth to `tail` s past its end;
 * and it's taken up by how far round the look is too (over `band`), where the camera's side is clear (|camS| over `sideFrom`),
 * so the head never follows someone crossing straight behind from one shoulder to the other (13 at 2.8-3.4)
 */
/**
 * CHEAT_BACK: the lens cheat (EYE_CHEAT) never takes a look on a person past LOOK_BACK.max from the front unless it truly is
 * (then no further round than it is), let go of as the true look goes round from `behind`[0] to [1] rad and through a walk;
 * and with the lens round behind the body (from `off`[0] to [1] rad off its front) the cheat fades out as the lens goes round
 * from `lens`[0] to [1] rad off the one looked at, seen from the eyes, and turns the look at most `prop` of the way the true
 * look is already round from the front, or `min` rad, a small cheat to a lost profile (`__toyAB.cheatback`)
 */
const CHEAT_BACK = { behind: [2.3, 2.6] as const, lens: [2.2, 2.8] as const, off: [1.75, 2.1] as const, prop: 0.6, min: 0.35 };
/**
 * BREATH_TALK (anim-r2, `&toyoff=breathtalk`): the body's breath (chest and shoulders, body.breath 0-1) is taken before each
 * phrase and spent through it, as speech is: over `lead` s before a phrase's first word (the acting's BREATH: the lips part and
 * the head lifts in the same moment) it rises to `deep` (a short phrase `shallow`, deeper by `perS` a second of phrase; past
 * the resting cycle's 1 for a long one, a breath seen in the shoulders: ~4 mm, the chest 1.4 deg), falls to `low` by the
 * phrase's end, and goes back to the resting cycle over `back` s after it; between phrases closer than that the next breath
 * starts from where the last one left off. A phrase is a line's words up to a pause of `pause` s (acting's LIFE.pause, where
 * it breathes again). Before, the chest rose and fell on a fixed 3.6 s cycle straight through the lines, a breath out of step
 * with the voice (pixar-anim run 1's parked item)
 */
/**
 * CHEAT_WALK (anim-r2, `&toyoff=cheatwalk`): walking (by the walk's own envelope), the lens cheat never takes a look on
 * someone further round from the front than `cap` rad (short of the rig's behind-fade, BEHIND_FADE.walk) unless the look
 * truly is: CHEAT_BACK's cap is let go of through a walk (where the cheat carries a look across straight behind, 13 at
 * 2.8-3.2), and with the lens behind a walker the cheat turned his look 92 deg round toward it, 120-152 deg from his front;
 * the behind-fade then turned his head back to the front, the back of his head to the lens on his line, 141 deg: Felix
 * walking to June at the window, 06 at 1.4-1.7 (the release QA's face-away). Held at `cap`, his head stays round toward the
 * lens at the neck's limit, a lost profile. Only for someone in front (the true look under `front` rad round): for someone
 * round behind the cheat carries the look across as they cross, and capped it flipped June's head from one shoulder to the
 * other and back (13 at 2.6-3.4, 1,400 deg/s)
 */
const CHEAT_WALK = { on: anim2On('cheatwalk'), cap: 2.1, front: [1.5, 1.9] as const };
/**
 * OTHER_EST (anim-r2, `&toyoff=otheraim`): a person not yet posed this frame (the cast is posed one by one, so the first
 * one's gestures aim at the others before their bodies exist) is aimed at by the Blocking's estimate of their head
 * (approxHeadPure: through walks, sits and stands as they go), not their state's mark or seat: as June's sit was cued, the
 * point Felix's "You quit?" offer aimed at went from where she stood at the box to her chair 0.9 m away in a frame, and his
 * reaching hand jumped 8.5 cm, at the 9:16 frame's bottom edge in her OTS (01 at 36.31, both aspects; the release QA's item)
 */
const OTHER_EST = { on: anim2On('otheraim') };
const BREATH_TALK = { on: anim2On('breathtalk'), lead: 0.45, shallow: 0.7, deep: 1.25, perS: 0.15, low: 0.1, back: 0.8, pause: 0.6, rest: 3.6 };
const LOOK_BACK = { max: 1.95, band: [2.45, 2.85] as const, camSoft: 0.35, tail: 0.5, sideFrom: [0.5, 0.85] as const };
/** LOOK_FACE: standing, the body turns this share of the way from its mark's facing to what it looks at (faceYawAt); a look
 *  is judged round behind (LOOK_BACK) from the facing it asks for there (backYaw) */
const LOOK_FACE = 0.6;
/**
 * HEAD_LENS: on a person (onPersonK) in one's own single, close or OTS (PerformCtx.cheat under EYE_CHEAT), the head's turn (headFollow
 * of the eye-line from the chest plus its yaw keys, as the rig makes it) is held at least `margin` rad off the eye-line toward
 * the lens (ctx.cam), never more than `half` of the way to it, eased over `soft` rad, turned at most `max` rad for it, and let
 * go of as the lens goes round
 * behind (from `lens[1]` to `lens[0]` rad short of straight behind the eye-line): the face cheats to the lens and the eyes
 * lead to the one looked at, Pixar's cheat. (With the chest turned past the one looked at, away from the lens, the head's
 * share of the turn left it beyond them, and the eyes, on the person, sat on the lens's side of the head and read as looking
 * away from them: 07's Felix up to 16 deg the wrong way in his close at 2-11.5, 01's OTS on him at 49-56, 10's Okafor in his
 * OTS at 18.5-27.5, review r6)
 */
const HEAD_LENS = { margin: 0.14, half: 0.5, soft: 0.05, lens: [0.3, 0.7] as const, max: 0.2 };
/**
 * EYE_HOLD: a look held (from `after` s past its arrival, eased in over `ease` s) with the eyes far round in the head brings
 * the head round under them, as people's does: the eyes don't stay at the corner of their sockets, the head takes over and
 * they settle back. Measured on the posed head (yaw; pitch with the face's own eyes.y), weighted in as the eyes' reach goes
 * from `on`[0] to [1] rad, at most `max` rad: on a look at nothing ('away', a thought) the head adds only what the eyes give
 * back from where they could reach to `settle` and the eyes settle there (the gaze where it was); on someone or something
 * the head turns on until the eyes, on them, are at `settle`. Let go of over `out` s before the next change of eye-line's cue and through its turn; not
 * under a glance; only in one's own single, close or OTS, from `cut` s after the cut onto it; not for a look past `behind`
 * rad in the head. (Run 7, face-r7's eye-motion survey: through AWAY_LENS's thinking looks in one's own close the face stayed
 * to the lens and the eyes sat at their 20 deg limit for seconds, June 2.6 s in 18~enforce at 12.5-15.1 (25.8 deg down
 * too), 18 at 16.8, 14 at 14.07; 8 s of June's closes and 10 of Felix's singles and OTS over the show.) `&toyeyehold=0`
 */
// (pitch.down 0.06: a downward add is held to that, well under the sideways turn, and goes to 0 while the character speaks
// (speakingAt, eased round each line) or laughs; at max 0.22 a look DOWN at a glass or a paper bowed the head till the face
// was hair, while they spoke: 15 15.3-16.9, 17 35.0-36.9, 13 61.6-63.9 and 01 92.3-94.0 Felix, and the dip cancelled
// 02's laugh toss at 3.8-4.4, review r9; an upward add as before)
// (thing: a look at a thing (not 'away', not a person) comes in sooner, `after` 0.15 s and over `ease` 0.35 s: at 0.4 + 0.6
// June's new look away from Felix in 18 at 16.8-17.3 sat in her eyes' corners for that second, review r9)
const EYE_HOLD = { after: 0.4, ease: 0.6, thing: { after: 0.15, ease: 0.35 }, out: 0.35, cut: 0.3, behind: [0.9, 1.3] as const, yaw: { settle: 0.12, on: [0.22, 0.3] as const, max: 0.25 }, pitch: { settle: 0.2, on: [0.3, 0.38] as const, max: 0.22, down: 0.06 } };
const EYE_HOLD_ON = typeof location === 'undefined' || !location.search.includes('toyeyehold=0');
// (look-dev: &toyeyeholdp=yawSettle,yawMax,pitchSettle,pitchMax[,pitchDown])
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyeholdp') : null;
  if (q) {
    const v = q.split(',').map(Number);
    [EYE_HOLD.yaw.settle, EYE_HOLD.yaw.max, EYE_HOLD.pitch.settle, EYE_HOLD.pitch.max] = v;
    if (v.length > 4) EYE_HOLD.pitch.down = v[4];
  }
}
/** look-dev: `&toyheadlens=0` plays without HEAD_LENS (for A/B) */
const HEAD_LENS_ON = typeof location === 'undefined' || !location.search.includes('toyheadlens=0');
/**
 * LOOK_TWIST: standing, a look past `from` rad round from the body's front turns the chest toward it too (the spine's twist,
 * `k` of the excess, at most `max` rad; let go of over `fade` s round a walk or a sit or stand), so the head gets further round than the neck alone takes it: June at the kettle kept
 * her face to the stove through Felix's "One try. Fine.", the head at the neck's limit (14 at 0.8-2.5, critic r8)
 */
const LOOK_TWIST = { from: 0.9, k: 0.6, max: 0.45, fade: 0.35 };
/**
 * SEAT_TWIST: seated, a look past `from` rad round from the seat's facing turns the chest toward it too (`k` of the excess,
 * at most `max` rad: the shoulders turn in the chair, the hips stay), and the head takes more of the look than its usual
 * share (up to `follow` of it by `full` rad round), so the eyes sit near the middle of the head instead of holding at their
 * limit. Seated looks had no twist (LOOK_TWIST is the standing one) and the head its usual share: June's eyes held 37-49 deg
 * past her head, the whites showing, through Felix's talk from the window in her own close (18 at 5-16 s and 38.8-54 s);
 * Felix's the same to June at the stove (14 at 4.8-13 s), June's to Ada in the doorway (19 at 58.8-62 s). Let go of round a
 * sit or a stand as LOOK_TWIST is. And the eye-line is held within `reach` rad of the seat's facing (soft from `soft`, at most
 * `max`: the neck's 1.2, the twist and ~0.2 of the eyes), falling a little short of someone further round, as an actor cheats
 * a look: turned to Felix in full (the chest 0.6), June's face went to profile in her close (18 at 21.5); now it turns 7 deg
 * further than it did, the eyes 11 deg in the head instead of 20 at their limit. Only for a look at someone (eased over the
 * look track's share on a person in [t - on[0], t + on[1]], onPersonK)
 */
// (reach 1.35/1.55 -> 1.3/1.45, run 8: at 1.55 the neck's limit still stopped the head short of a look 81 deg round from her
// seated chest and June's eyes sat 14-16 deg round, sly in her smiling close, 18 at 15.0-16.6, review r8/r9; `reach0` is the
// old one, `__toyAB.seatreach = false` plays it)
const SEAT_TWIST = { from: 1.1, k: 0.55, max: 0.2, full: 1.6, follow: 0.95, reach: { soft: 1.3, max: 1.45 }, reach0: { soft: 1.35, max: 1.55 }, on: [0.35, 0.15] as const };
/**
 * TURN_SIT: through a sit (from its cue, which may come before the walk to the chair, to its end), where LOOK_TWIST's twist
 * is let go of, the eye-line on someone is held within reach of the body (soft from `soft`, at most `max` rad), taken up
 * over `in` s before the cue (as the twist goes), handed back to SEAT_TWIST.reach (and the twist) as it settles, and let go
 * of from `behind` rad round, where its side flips; a walk that ends less than `gap` s before the cue takes it up over its
 * last `walk` s instead (14's June comes to the table, then is called to the chair). And the head takes more of the held
 * look (up to SEAT_TWIST.follow by `far`[1] rad round, from `far`[0]), as seated: at its usual share the eyes kept 0.3 of
 * the turn, 20 deg in the head; with it the neck takes the look to ~1.15 rad and the eyes keep 13 deg or less.
 * (Called to sit with Felix behind her, June turned away to the chair: the look at him went 64 -> 138 deg round from her
 * turning body, the neck stopped her head at 58-69 deg and her eyes were asked 53-78 deg past it, in their corners for
 * 1.4 s, 14 at 14.1-15.5; now 8-14 deg. Held through every walk, TURN_REACH whipped heads where someone crossed behind a
 * walker, 08 at 13.75-13.93, 13 at 2.43-3.37; at soft 1.0 it cheated a look the head and eyes already reached, Felix 10 deg
 * short of June as he set off for his chair, 15 at 10.4-10.8.) `__toyAB.turnsit`
 */
const TURN_SIT = { in: 0.35, walk: 1.0, gap: 0.5, soft: 1.2, max: 1.4, far: [0.7, 1.2] as const, behind: [2.6, 2.9] as const };
/** a GLANCE that starts at least `before` s ahead of another's first word and ends less than `after` s past it is cut short
 *  at the word (else dropped, as glances over a line are) */
const GLANCE_CLIP = { before: 0.2, after: 0.45 };
/** an eye-line change turns round the front of the body unless it turns this far (rad) that way: fully up to the first,
 * the shorter way from the second (between two things both well round behind) */
const LOOK_FRONT = [3.4, 3.9] as const;
/** a look at someone eases onto the Blocking's estimate of their head over their last this-many seconds before they go */
const EXIT_EASE = 0.25;
/** a slab laid flat on the table: which props, the wrist's clearance over the top (m at S 1.45), the most the hand tilts (rad), and how far above the top it's let go of (m at S 1.45); `pageClear` the clearance for a page held flat in the hand (GRIPS.page: the forearm clear of the top, or the 'fore' pass lifts the wrist and the page drops 2-3 cm as it's let go, 19 at 37.50; its fingers stay flat on the page as the hand tips, flatOnPage) */
const SLAB_TILT = { props: new Set(['letter', 'phone']), clear: 0.04, max: 1.0, hover: 0.012, pageClear: 0.046 };
/** a hand keeps this far (m at S 1.45) from the flat things on the table (box, laptop, phone); and this little while laying something down */
const AVOID_BOX = { clear: 0.035, landing: 0.012 };
/**
 * the points of a hand tested against the flat things on the table: along its middle (share of its length) and, out to
 * each side by `edge` of its length, its palm's and fingers' edges (the five-finger hand is wide: a hand flat beside June's
 * laptop kept its middle clear while its index lay 1.2 cm inside the base, 16 at 15 s)
 */
const AVOID_PTS = { along: [0.0, 0.35, 0.7, 1.0], edge: [[0.35, 0.24], [0.7, 0.24], [0.95, 0.2]] as [number, number][] };
/**
 * AWAY_LENS: a thinking glance away in the actor's own close or single goes down `down` m at `dist` m and `turn` rad aside off
 * the eye-line to the one they were looking at (the side by the actor's seed), so the face stays toward the eye-line and the
 * close's camera, which stands by it (perform.ts thinkFrom); only where the body-relative point (2 m ahead of the facing, 0.8 m
 * aside) is more than `far` rad off that eye-line
 */
const AWAY_LENS = { turn: 0.45, dist: 2, down: 0.5, far: 1.0 };
/** a look at a prop aims this far above its base (m) */
const PROP_LOOK_UP = 0.05;
/** a hand's push off a cup or a flat prop is taken up over this much of the way into its clearance (m at S 1.45) */
const AVOID_CUP_SOFT = 0.02;
/** a hand this near a cup's axis (m) is pushed toward its shoulder rather than straight out from the axis */
const AXIS_NEAR = 0.03;
/** a prop on the table being taken up or set down stops being in the hands' way over this (s), and starts again after */
const HANDLE_FADE = 0.2;
/** the Blocking's `nod` and `shake` gestures: how far (rad) and how many */
const NOD_SHAKE = { nod: 0.13, nods: 2, shake: 0.14, shakes: 2 };
/** eye darts wait this long after a change of eye-line (s) */
const DART_STEADY = 0.35;
/** a blink with a turn of the eye-line of `min` rad or more: every such turn onto a person, `share` of the others (hashed), landing `lead` s after the eyes begin their move (EYE_LEAD; the head's turn begins up to LOOK_TURN_MAX before the change's cue, arrives LOOK_TURN after). (Run 5: every turn blinked, small ones too, 0.12 s before the cue, mid-turn on a long one) */
const TURN_BLINK = { share: 0.7, lead: 0.04, min: 0.3, apart: 0.45 };
/**
 * EYE_LEAD: on a change of eye-line the eyes lead the head round, as people's do: one quick, eased move of their own over
 * `base` + `perRad` s per rad of the turn, then held on the target while the head comes round under them; a big turn's
 * move is slowed (toward the head's own time) just enough that the eyes are never more than `max` rad ahead of the head's
 * progress, the irises clear of the lids. (Run 5, the user on the eyes: "smooth and natural just like a real person": eyes
 * and head turned together over the same 0.28-1.2 s, the eyes sliding along with the head)
 */
const EYE_LEAD = { base: 0.07, perRad: 0.1, max: 0.35 };
/** EYE_LEAD's time for the eyes' own move (s): the quick one, or the shortest that keeps them `max` rad from the head's progress (the head's own move over `dur`, `lag` s behind) */
function eyeLeadTime(turn: number, dur: number, lag: number) {
  const ahead = (dE: number) => {
    let m = 0;
    for (let k = 1; k <= 24; k++) {
      const x = ((dur + lag) * k) / 24;
      m = Math.max(m, minJerk(clamp(x / dE, 0, 1)) - minJerk(clamp((x - lag) / dur, 0, 1)));
    }
    return m * turn;
  };
  let lo = Math.min(dur, EYE_LEAD.base + EYE_LEAD.perRad * turn);
  if (ahead(lo) <= EYE_LEAD.max) return lo;
  let hi = dur;
  for (let n = 0; n < 10; n++) {
    const mid = (lo + hi) / 2;
    if (ahead(mid) > EYE_LEAD.max) lo = mid;
    else hi = mid;
  }
  return hi;
}
const hash01 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/**
 * the seated rest poses (restArms): per character, how far apart the forearms lie (`spread`), how far each turns in (the
 * flat hand's `inFlat`, the one on its side `inSide`, rad), the flat one's reach forward and the side one's draw back (m at
 * S 1.45); per pose its lean (rad) and shoulders; the hand on its side sits `sideUp` higher, its fingers `sideFingers`
 */
const REST_POSE = {
  who: {
    june: { spread: 0.95, inFlat: 0.5, inSide: 0.2, fwdFlat: 0.03, backSide: 0.08 },
    felix: { spread: 1.15, inFlat: 0.45, inSide: 0.15, fwdFlat: 0.01, backSide: 0.06 },
    okafor: { spread: 1.0, inFlat: 0.5, inSide: 0.25, fwdFlat: 0.02, backSide: 0.04 },
    ada: { spread: 0.9, inFlat: 0.55, inSide: 0.3, fwdFlat: 0.02, backSide: 0.03 },
  } as Record<string, { spread: number; inFlat: number; inSide: number; fwdFlat: number; backSide: number }>,
  table: { lean: 0, shrug: 0 },
  hunch: { lean: 0.15, shrug: 0.3 },
  // (`out` 2.1: at 1.8 June's lap hand lay under her cardigan's front edge, 5.7-6.3 cm patches, 02 at 1.6 and 11.5-13.7, fixer)
  lap: { lean: -0.08, inward: 0.45, roll: 0.04, fwd: 0.3, out: 2.1, up: 0.8 },
  /** the lap hand per character: its height (pelvis heights, for `lap.up`) and how far its fingers point down (Felix's
   *  thigh is fuller: at June's his fingers went 4.5-5 cm into it, 02 at 24.3, 16 at 55.2; June's at 0.8 lay 1 cm down inside
   *  her seated cardigan's side drape, its edge over the hand, 01 at 96.0-96.3 and 19 at 61.0-62.2, 5.6 cm: pixar-body's find) */
  lapWho: { june: { up: 0.9, down: 0.45 }, felix: { up: 1.06, down: 0.15 } } as Record<string, { up: number; down: number }>,
  /** the lap hand's break at the wrist (FingerPose.wrist: flex, deviate; rad): toward the thumb, unflexed (flexed 0.1 and toward
   *  the little finger, June's hand went 4.4 cm into her cardigan's front as it dropped to her lap, 01 at 95.9) */
  lapWrist: [0, 0.18],
  sideUp: 0.012,
  /** 'back': the near hand at the table's edge sits this high over the top (m at S 1.45), where the table's clearing put it
   *  anyway (armsOnTable's height left its curled fingers 4.4 cm into the top): on the top, a change to the lap takes the arc
   *  over the edge (lapLerp) instead of being pushed off the top's side, which strobed June's fingers 3.4 px, 01 at 57.03 */
  backEdgeUp: 0.066,
  sideFingers: { curl: [0.55, 0.65, 0.75], tip: 0.8, spread: 0.04, thumb: 0.25, thumbCurl: 0.3 } as FingerPose,
  /**
   * the hand that isn't flat turned up (0 on its side, 1 palm up), its fingers `upFingers` curling up open, per character: on
   * its side beside the flat one, both read as the same downward claw (critic r14: "twinned downward claws", 01 listens, 19
   * dawn); palm up it's a different hand at a glance. Its wrist sits `upLift` higher (m at S 1.45: the back of the hand under it)
   */
  // (at 0.85 a blend between it and a reach slerped across 180°, the wrist snapping 16-18 px in a sub-frame, 17 at 34.30, keeper)
  sideUpturn: { felix: 0.6, june: 0.6, okafor: 0, ada: 0 } as Record<string, number>,
  upLift: -0.03,
  /**
   * in 'table', the other hand lies across the flat arm's forearm (per character, 0-1; critic r14 for June: "a hand flat with the
   * other on her forearm"): the point on the forearm `back` of its length from the wrist and `up` over the top (m at S 1.45),
   * the hand's palm middle `palm` hand-lengths from its wrist, turned `fwd` toward the far side, its fingers drooping `droop`
   * over the arm, `fingers` its shape. OFF for now (nobody listed): June's hand went in under the other arm's cuff, 1.2-1.6 cm into
   * the hand and forearm (16 57.0-57.6, the QA's self): the point on the forearm needs the arm's own posed line, not the hand's
   */
  onArm: {} as Record<string, number>,
  onArmAt: { back: 0.35, up: 0.09, palm: 0.045, fwd: 0.35, droop: 0.25, fingers: { curl: [0.3, 0.4, 0.5, 0.62], tip: 0.7, spread: 0.06, thumb: 0.15, thumbCurl: 0.2, fan: [0.06, 0, -0.05, -0.14] } as FingerPose },
  upFingers: { curl: [0.32, 0.45, 0.6, 0.8], tip: 0.75, spread: 0.1, thumb: -0.1, thumbCurl: 0.2, fan: [0.12, 0.02, -0.08, -0.22], wrist: [-0.4, 0] } as FingerPose,
};
/**
 * CHIN_REST: a fist under the chin (critic r14/r15: "his chin on his knuckles"; the 'chin' variant and the listening overlay,
 * CHIN_LISTEN): the body leans `lean` (rad; at 0.28 the head left the pinned 9:16 wide, 14 at 16.88, 2 of 10 face points out), the knuckles go `chinUp` below the head's pivot and `chinFwd` in front of it, `side`
 * toward the arm's side (m at S 1.45); the fist's fingers point up, `tip` back toward the face and `inward` across, its knuckles
 * `knuckle` hand units from the wrist; the elbow hangs down and `pole` [forward, out]; the head rolls `roll` onto the fist and
 * pitches `pitch`; `fingers` the fist (HANDS.fist: its thumb lies on the curled fingers; a looser fist's thumb went 1.1-1.3 cm
 * through the index and middle, the QA's finger-through)
 */
// (chinUp -0.095 → -0.12: the fist's top sank into the lower lip, critic r17's "fist in the lip", 01 58.4-59.8; now the jaw rests on it)
const CHIN_REST = { lean: 0.1, chinUp: -0.12, chinFwd: 0.085, side: 0.015, tip: 0.35, inward: 0.15, knuckle: 0.06, pole: [0.5, 0.4] as const, roll: 0.12, pitch: 0.08, fingers: HANDS.fist as FingerPose };
/**
 * CHIN_LISTEN: listening, the actors in `who` rest their chin on the far hand's fist (CHIN_REST) over a stretch between two of
 * their own lines at least `min` s long, from `in` [start, whole] s after the line before to `out` [start, gone] s before the next,
 * at most once in `gap` s, never within `clear` s of their taking, setting down or handing anything; the thumb swings `thumbOut`
 * out mid-blend. An overlay on whichever rest
 * the schedule has (restArms), so the schedule and the other rests are as they were. (Critic r14: "the seated body doesn't
 * act", 01 listens, 19 dawn: a silhouette change)
 */
const CHIN_LISTEN = { who: ['FELIX'], min: 5, in: [0.5, 1.6] as const, out: [1.4, 0.4] as const, gap: 18, clear: 1.2, thumbOut: 0.4 };
/**
 * REST_ATT: a seated rest's body attitude, so no two moments sit square and alike (critic r8: Felix's seated pose repeated in
 * five moments, square shoulders, both forearms on the table). Per character and variant [twist, sway, shrug]: the chest turned
 * toward the other chair (rad), leaning sideways onto the forearm that takes the weight (rad; − leans away from it, lounging),
 * that shoulder up; the head tilted back against the lean by `headK` of it. Each rest segment scales them by a hashed factor in
 * `vary`; the chest's whole turn (with SIT_SLUMP's) stays within `maxTwist`. approxHeadPure follows the lean (APPROX_HEAD.sway).
 * (Run 3, critic r14 "level shoulders, a rigid block": Felix's sway and both shrugs ~1.6x, onto the elbow 5-9 deg, that shoulder
 * up; June's sway kept: more put her forearm 1.5 cm into the table's top, 01 at 100.36)
 */
const REST_ATT = {
  who: {
    felix: { table: [0.16, 0.13, 0.32], tableB: [0.08, 0.15, 0.36], lap: [0.2, 0.15, 0.24], back: [0.24, -0.1, 0.1], hunch: [0.06, 0.08, 0.16] },
    june: { table: [0.08, 0.05, 0.24], tableB: [0.05, 0.06, 0.24], lap: [0.1, 0.03, 0.16], back: [0.12, -0.04, 0.08], hunch: [0, 0.03, 0.08] },
  } as Record<string, Partial<Record<string, [number, number, number]>>>,
  headK: 0.6,
  vary: [0.6, 1.3] as const,
  maxTwist: 0.32,
};
/** REST_ATT for one variant and rest segment, pure (restArms and approxHeadPure): the twist, the sway and the side leant on */
/**
 * REST_ATT's weight at t (pure, 0..1): out while the actor holds something, from `hold` s before the take to `hold` s after the
 * put-down (the lean carried Felix's holding forearm into the letter and the phone, 01 at 22.6-23.1), and through a phrase with
 * a palm to the chest (the turned chest went into the hand, 01 at 84.75), eased over `ease` s
 */
const REST_ATT_CUT = { hold: 0.6, ease: 0.4 };
const REST_ATT_SPANS = new WeakMap<SceneInfo, Map<string, [number, number][]>>();
function restAttW(scene: SceneInfo, id: string, t: number) {
  let m = REST_ATT_SPANS.get(scene);
  if (!m) REST_ATT_SPANS.set(scene, (m = new Map()));
  let sp = m.get(id);
  if (!sp) {
    sp = [];
    let open: number | null = null;
    for (const e of scene.timing.events) {
      if (e.kind !== 'do') continue;
      const w = e.text.trim().split(/\s+/);
      if (w[0] !== id) continue;
      if (w[1] === 'hold' && open === null) open = e.t;
      else if ((w[1] === 'drop' || w[1] === 'give') && open !== null) {
        sp.push([open - REST_ATT_CUT.hold, e.t + REST_ATT_CUT.hold]);
        open = null;
      }
    }
    if (open !== null) sp.push([open - REST_ATT_CUT.hold, 1e9]);
    for (const p of actingOf(scene).phrases(id)) if (p.strokes.some((k) => k.kind === 'self')) sp.push([p.t0, p.t1]);
    m.set(id, sp);
  }
  let cut = 0;
  for (const [a, b] of sp) cut = Math.max(cut, ss(a - REST_ATT_CUT.ease, a, t) * (1 - ss(b, b + REST_ATT_CUT.ease, t)));
  return 1 - cut;
}
/** `&toyrestatt=0`: the rests square, without REST_ATT (A/B) */
const REST_ATT_ON = typeof location === 'undefined' || !location.search.includes('toyrestatt=0');
function restAttOf(cid: string, v: string, seed: number, seg: number, yaw: number, hip: readonly number[]) {
  const A = REST_ATT_ON ? REST_ATT.who[cid]?.[v] : undefined;
  if (!A) return { twist: 0, sway: 0, shrug: 0, side: null as 'L' | 'R' | null };
  const lft = leftOf(yaw);
  const far: 'L' | 'R' = lft.z < 0 ? 'L' : 'R';
  const near: 'L' | 'R' = far === 'L' ? 'R' : 'L';
  const side: 'L' | 'R' = v === 'tableB' || v === 'lap' ? far : near;
  const k = REST_ATT.vary[0] + (REST_ATT.vary[1] - REST_ATT.vary[0]) * hash01(seed * 0.37 + seg * 7.31 + 0.5);
  // (toward the other chair: the farther seat)
  const o = Object.values(SEATS).reduce((a, b) => (Math.hypot(b.hip[0] - hip[0], b.hip[2] - hip[2]) > Math.hypot(a.hip[0] - hip[0], a.hip[2] - hip[2]) ? b : a));
  let r = Math.atan2(o.hip[0] - hip[0], o.hip[2] - hip[2]) - yaw;
  r = Math.atan2(Math.sin(r), Math.cos(r));
  // (sway + leans to the right, −x: toward a side s, −sg(s))
  return { twist: Math.sign(r) * A[0] * k, sway: -(side === 'L' ? 1 : -1) * A[1] * k, shrug: A[2] * k, side };
}
/** LISTEN (acting.ts): listening, the resting hand on its side curls toward a fist (acting's listenCurl, 0..1) and draws back
 *  this far with it (m at S 1.45): Felix's two hands lay flat as a pair through June's line, 01 at 57-60, critic r8 */
const LISTEN_CURL_BACK = 0.015;
/** LAUGH (acting.ts): the cheeks' raise through a laugh (the face rig's cheekRaise, which pushes the lower lids up into crescents;
 *  with the laugh viseme's own smile the cheeks reach ~0.8-0.9, face.ts CHEEK_KNEE above. 0.45, run 5: at 1.05 they stacked to the
 *  clamp, a wide, jowly lower face with a ridge from the nose to the jaw, 19 at 50.4-50.95; the user: June's laugh "really weird
 *  and not attractive") */
const LAUGH_CHEEK = 0.45;
/** a laugh's lids between the "ha"s: this much of a blink (0.1, run 5: at 0.35 the upper lids hung at a third, heavy and
 *  sleepy, not happy; face.ts LAUGH_FACE.eyes makes the laughing eye's crescent from below). Each "ha"'s squeeze (acting's
 *  LAUGH.shut) is × the laugh's size (lg.k: a soft, tired laugh's eyes don't screw shut three times) */
const LAUGH_LIDS = { between: 0.1 };
/** acting.ts UPPER's mouth parts (the corners down, a corner tucked, the mouth to one side, the chin) are cut by `talkCut` while
 *  the character speaks a line (eased round it): lipsync.ts CORNERS carries the corners in speech, and the two stacked (pixar-face) */
const UPPER_MOUTH = { talkCut: 0.6 };
/** a laugh tips the head back this much (rad) on top of acting.ts LAUGH's tip and its pulses (it was 0.12 alone) */
const LAUGH_TIP = 0.05;
/** a laugh's face comes in over `in` s round its start and goes over the `out` s before its end */
const LAUGH_EASE = { in: 0.32, out: 0.45 };
/**
 * LAUGH_AFTER: acting.ts UPPER's face (its mouth keys, the accent, the lids, the press) and the worried brow LAUGH_WORRY eases
 * stay off through a laugh's fade and come back over `ease` s from `lead` s before its end. (Run 5, pixar-face: as the laugh
 * let go, the corners went down 0.15 -> 0.40 and the inner brows up 0.53 -> 1.30 in 2-3 frames, 19 at 51.18-51.28; the user's
 * "three snaps from a smile to corners down and a pucker")
 */
const LAUGH_AFTER = { lead: 0.1, ease: 0.35 };
/**
 * LAUGH_GLOW: a laugh's afterglow (pixar-face, run 8). Its eyes' smile, the lower lids lifted by `squint` and the cheeks by
 * `cheek`, and the upper lids resting `lids` lower, let go over `out` s from `from` s before the laugh's end, and the worried
 * brow LAUGH_WORRY eases comes back over `worryOut` s, not with the laugh's LAUGH_EASE.out fade and LAUGH_AFTER's 0.35 s. As
 * it was, June's eyes went from the laugh's squeeze to wide open in 0.3 s and her inner brows from 0.26 to 1.30 in 0.2 s,
 * white over the iris: startled, not warm, on "Three years" (19 at 51.0-51.4, review r11; the user: her laugh "attractive and
 * normal"). The squint is a ceiling (0.2: more reads sleepy or smug through the line after); the brows' raise (the expression's
 * brow keys, UPPER's raise, a stressed word's ACCENT: "Three" flashed 0.13 -> 0.92 0.4 s after the laugh) comes back with
 * the worried brow. `&toyoff=laughglow` off
 */
const LAUGH_GLOW = { from: 0.2, out: 1.2, squint: 0.2, cheek: 0.15, lids: 0.05, worryOut: 0.7 };
/**
 * a laugh's mouth pulses with its "ha"s: the laugh viseme's opening goes from `floor` of itself between them to all of it
 * at a peak, and the jaw drops `jaw` more on it (at 0.7 of the opening between, June held one grin for 8 frames, critic
 * r11, 19 at 51.07-51.73)
 */
// (floor 0.38, jaw 0.08, and the "ha"s' size is lg.up as acting gives it, × the laugh's amp, run 5: at 0.4 and 0.3 with lg.up / lg.k,
// which cancelled the amp, June's soft, tired laugh gaped from jaw 0.34 to 1.0 four times, 19 at 50.35-50.93; face.ts VISEMES.laugh
// (open 0.62) and LAUGH_FACE (a knee at 0.45) give the D-shaped laughing mouth)
// (`hearty`: a full laugh's mouth stays open between its "ha"s, the floor up by this × how far the laugh's size (lg.k) is past
// `soft` toward 1: at the soft laugh's 0.38 Felix's hearty laughs closed to a toothy grin between them, 09 32.0, 14 10.5)
const LAUGH_JAW = { floor: 0.38, jaw: 0.08, hearty: 0.35, soft: 0.7 };
/** a laugh eases the worried brow (the tags' hurt and fear, the line's worry keys) by this much: the worried brow of a "moved"
 *  line over the laugh's open mouth read as distress (19 at 50.4-50.95, browInnerUp 0.68 under the laugh) */
const LAUGH_WORRY = 0.7;
/** LISTEN: the curl's goal, a loose fist with the index lifted off it and the thumb kept where the hand on its side has it
 *  (mixed toward HANDS.fist the thumb went through the index on the way, the QA's finger-through) */
const LISTEN_CURL_FINGERS: FingerPose = { curl: [0.7, 1.2, 1.35, 1.45], tip: 1.0, spread: 0.02, thumb: 0.25, thumbCurl: 0.3, fan: [0.04, 0, -0.05, -0.12] };
/** a hand out of the lap (a gesture's, or a rest's going to the table) is drawn back this far from the table as it rises (m
 *  at S 1.45): its fingers, ahead of the wrist, swept the table's edge and the top's push strobed them (16's June at 46.5,
 *  Felix's hand to his lap in 01 and 16 at 7.37) */
const GESTURE_LAP_BACK = 0.07;
/** the others' rests a stretch keeps clear of are sampled this often through it (s) */
const REST_TWIN_STEP = 1;
/**
 * TWIN_SUB: two people on their forearms read as one pose, and pick() keeps an actor off only the exact rest (and the
 * mirror of 'table'/'tableB') of those whose names sort first: June hunched at her laptop and Felix on his forearms with a
 * page sat as twins, 19 at 0-1.6 and 16-17.3, once the calm pass took the seated waves away. So after the schedules are
 * picked, the EARLIER actor's stretch in one of the `fore` rests that spends `min` s (sampled every `step` s) against a
 * later one's, one of the two hunched, sits back (twinSub). That's Felix against June, who keeps her hunch (her pose: on her
 * forearms, hunched over the table); Felix leans back or puts an arm in his lap, as he mostly does. (Barring 'hunch' in
 * June's own pick reshuffled her rests through 15 films and brought a new twin and her hand into her laptop, 19 at 18.9,
 * 4.75, 18.25; substituting June's stretches in place took nearly every hunch she has: patches/acting-twin-sub.patch)
 * Only in the `scenes` where the twin reads in the frame, and only for the stretches starting by the time given (the scene's
 * opening picture): 19's dawn, Felix reading the letter while June types, the first image of the scene. Everywhere it sat
 * Felix back in 15 films, half of them in his lap for 20-30 s at a stretch, on the schedule's clock rather than for a reason,
 * and those overlaps never twinned in a shot; and 19's second (13.9-22.9 s, the twin at 16-17.3) put the elbow of his letter
 * arm 1 cm into the phone at the table's edge as he sat back for June's line (15.63-15.75)
 */
const TWIN_SUB = { fore: new Set<RestVariant>(['table', 'tableB', 'hunch']), min: 1.0, step: 0.25, scenes: new Map([['book-19', 0]]) };
/** a seated rest changes to the next over this long (s); one with a hand going to or from the lap, `lap` */
const REST_SWITCH = { base: 1.1, lap: 1.8 };
const LAP_RESTS: ReadonlySet<string> = new Set(['lap', 'back']);
/** a rest with a hand in the lap ('lap', 'back') isn't chosen for a stretch with a take-up, put-down or hand-over within this of it (s) */
const REST_LAP_CLEAR = 1.5;
/** seated, a phrase's hand goes up off the table and back down onto it on an arc this high at its middle (m at S 1.45) */
const PHRASE_ARC = 0.04;
/**
 * PHRASE_TABLE: a seated phrase's hand lifting off the table (or coming back down onto it) leaves the top softly: over the top,
 * the table round's lift is a soft max of the hand's depth into it (a smooth corner `soft` m wide each side, at S 1.45), taken
 * up as the phrase begins (by its weight, to full at `on`), in the round's first pass only; `edge` m in from the top's edges.
 * (The rest under the top is lifted onto it, so a gesture's rise was eaten by the lift until it cleared, and the hand stood
 * still and then left at the ease's full speed: Felix's far hand flicking off the letter in 01's glass insert at 100.42,
 * 0.26 to 0.64 m/s in a 60th, review r6). Let go of over `edgeEase` m outside `edge`: cut off there, a wrist crossing it
 * switched the corner on and off between two sub-frames and June's fingers flicked 16.6 px at the table's edge, 16 at
 * 42.83 in 9:16, run 6's QA
 */
const PHRASE_TABLE = { soft: 0.03, on: 0.15, edge: 0.06, edgeEase: 0.04 };
/**
 * HAND_LAG (anim-r1; `&toyoff=handlag`): a two-handed phrase (a count past five, both hands out, both to the lap) never moves
 * its hands as a mirrored pair in time: the second hand plays the phrase `delay` s behind the first, up after it, and down
 * after it too (critic r17: "both hands rise symmetrically in front of the chest", 01's "Fine. Till nine." at 83.46-84.13;
 * June's "nine." at 80.66, Felix's in 19 at 37.40). The count's hand of the rest follows the hand of five (gestures.ts COUNT2
 * already places them apart); otherwise the phrase's second hand, the one a one-handed phrase would leave at rest, follows
 * (perform.ts trailHand). ("Yeah, bug", 19 at 60.98, is one hand and the other's palm-up rest: REST_YIELD)
 */
const HAND_LAG = { delay: 0.08 };
/**
 * REST_YIELD (anim-r1; `&toyoff=restyield`): seated, while one hand plays a phrase on its own, the other, resting on its side
 * and turned palm up (REST_POSE.sideUpturn), gives back `k` of that turn by the phrase's weight, its fingers curling with it:
 * two open palms side by side read as one mirrored pose (critic r17: "the hands go symmetric on 'Yeah, bug'", 19 at 60.98
 * and 61.40: Felix's open hand out to Ada beside the other open on the table)
 */
const REST_YIELD = { k: 0.5 };
/** a phrase's weight on its hands at t: gestures.ts phraseArm's envelope, up into the first stroke's prep and down from the last hold */
function phraseEnvelope(ph: Phrase, t: number) {
  if (t <= ph.t0 || t >= ph.t1) return 0;
  const first = ph.strokes[0], last = ph.strokes[ph.strokes.length - 1];
  const up = minJerk((t - ph.t0) / Math.max(0.05, first.tS - ACTING_TIMES.STRIKE - ph.t0));
  const down = 1 - minJerk((t - last.tH) / Math.max(0.05, ph.t1 - last.tH));
  return Math.min(up, down);
}
/**
 * SEAT_LIFE: a seated body's own motion on top of its rest, closed-form in t with a per-actor phase: the spine leans to the
 * side `sway` rad (two waves), back from the rest by up to `lean`, turns `twist`, the shoulders go unlevel by `shrug` (the left up as the
 * right goes down), on waves of `periods` s (the shortest under 1.5 s, so something moves in every second); a hand on the
 * table slides out `slide` of the shoulders' sideways way, whichever way it sways; the sway `hunchCut` less hunched over the
 * table (the spine's lean over `hunch` [a, b] rad); faded out while a hand holds something (critic r14: the seated
 * torso "a rigid vertical block with level shoulders"). The calm pass (the user, 2026-10-20: "fidgety"): the waves are down
 * to almost nothing; instead each actor `held` a still attitude of their own (rad: back from the rest only, to the side,
 * turned, the shoulders up), so two people at the table never sit as twins (June a little to one side, her shoulders up;
 * Felix back and turned; faded while a hand holds something, as the waves are). Still open: 19 at 0-1.6 and 16-17.3 the two
 * read as twins to the QA (forearms both on the table, June typing, Felix holding a page): a rest-pose job, one hand off the table
 */
const SEAT_LIFE = { held: { JUNE: { lean: 0, sway: 0.035, twist: 0, shrug: 0.14 }, FELIX: { lean: -0.06, sway: 0, twist: 0.07, shrug: -0.06 } } as Record<string, { lean: number; sway: number; twist: number; shrug: number }>, sway: 0.02, lean: 0, twist: 0, shrug: 0.06, slide: 0.5, hunch: [0.15, 0.3] as const, hunchCut: 0.5, periods: [2.6, 1.35, 3.1, 3.7, 2.2] as const, lapCut: 0.75 };
/**
 * CUP_REST: seated, the hand on the side of one's own cup standing on the table rests round it (`own` per actor), when that
 * hand's rest is within `near` m of it (eased), away from anyone taking it up or setting it down by `clear` s (eased over
 * `ease`), `w` of the way, arriving on an arc `arc` high (m at S 1.45), the body leaning in `lean` rad, only within `reach` of
 * the arm with that lean. (Critics r10-r13: both palms flat on the table, 01 listens, 19 dawn.) A touch, not a hold: the cup
 * under the fingertips (`touchZ` along the hand, hand space), so the pads and the thumb rest on its near wall. Eased out as the
 * chair slides out (`chair`, its share). avoidTableProps lets that hand touch the cup only while its wrist is within `keep` (m) of
 * the touch's (a gesture over it gets the cup's clearance back). Felix's glass only: from his rest it's in reach where he left it (01 89-92), 9 cm out
 * of it at its rest spot (01 57.5, 19 59.7); June's standing mug2 put her forearm 1.8-2.6 cm into it (12, 16). Pixar-acting's
 * first draft, finished by pixar-body (the rests are pixar-body's since critic r14)
 */
const CUP_REST = { own: { FELIX: ['glass'] } as Record<string, string[]>, near: [0.3, 0.36] as const, clear: 0.8, ease: 0.5, w: 1, arc: 0.04, reach: 0.97, lean: 0.15, touchZ: 0.1, chair: 0.4, keep: [0.004, 0.015] as const };
/**
 * LISTEN_MOVE: acting.ts LISTEN_MOVE's posture changes, seated (main on critic r14: the listener's body unreadable at 480 px):
 * back into the chair `back` rad, or in over the forearms `fwd` rad with the shoulders up `fwdShrug`; the hands on the table
 * slide with the shoulders (armsOnTable's own move for that lean; leaning back only `slideBack` of it, so the arms reach out to
 * the table; leaning in, each `fwdOut` m at S 1.45 out from the other), a hand in the lap stays; the head takes back `head` of the
 * lean so the eyes stay on the speaker, and rolls `roll` rad leaning back; back to `floor` rad of the spine's lean at most (a
 * `knee` of the rest past it: SEAT_LIFE's back wave comes on top); less from a rest already leaning that way (`room`:
 * none past [a, b] rad of the rest's own lean), none while holding (REST_ATT's weight), with a hand resting on its cup
 * (CUP_REST) or through a sit-back / lean-in
 */
const LISTEN_MOVE = { back: 0.2, fwd: 0.12, fwdShrug: 0.3, head: 0.55, roll: 0.07, slideBack: 0.4, slideFwd: 0.4, fwdOut: 0.035, floor: -0.16, knee: 0.25, room: { back: [0.1, 0.3] as const, fwd: [0.08, 0.22] as const } };
/**
 * TORSO_SEAT: acting.ts TORSO's held torso poses, seated: the lean in no further than the rest leaves room for (none past
 * `room` [a, b] rad of lean), back to `floor` at most (a `knee` past it), the hands on the table sliding `slide` of the shoulders'
 * way in and out and out to the side as the body sways (planted, the chest came down on the forearms and the upper arm into
 * it, as SEAT_LIFE's and LISTEN_MOVE's did), leaning in the elbows of the hands on the table going out (`elbow`: the pole
 * toward out `out` and up `up`, all of it by a lean of `full` rad: pressed down on the forearms the upper arms went 1-2.4 cm
 * into the top, 01 at 100.1, 16 at 53.8), the sideways lean `planted` less with a hand on the table, the turn no further than
 * `maxTwist` rad all told (a `knee` of the rest past it), the head taking back
 * `head` of the lean so the eyes stay where they look
 */
const TORSO_SEAT = { room: [0.25, 0.45] as const, floor: -0.16, knee: 0.25, slide: 0.5, side: 0.9, planted: 0.8, maxTwist: 0.26, head: 0.45, elbow: { full: 0.15, out: 1.0, up: 0.6 } };
/** `&toytorso=0`: no TORSO (A/B) */
const TORSO_ON = typeof location === 'undefined' || !location.search.includes('toytorso=0');
/** TORSO's pose at t, or rest with `&toytorso=0` */
const torsoAt = (scene: SceneInfo, id: string, t: number) => (TORSO_ON ? actingOf(scene).torso(id, t) : { lean: 0, sway: 0, twist: 0, shL: 0, shR: 0, pitch: 0, yaw: 0, roll: 0 });
/**
 * TORSO_STAND: acting.ts TORSO's poses, standing: `lean`, `sway` and `twist` of the seated sizes (the feet planted, the
 * hips under), the shrugs whole; the hanging hands carried with the shoulders (left where they were, the arms swung back
 * under a lean and across the hips under a turn); let go of over `fade` s round a walk and a sit or stand, and while a
 * hand works a door or a switch (its hand left alone)
 */
const TORSO_STAND = { lean: 0.4, sway: 0.3, twist: 0.5, fade: 0.35 };
/**
 * STRAPS: standing still after a walk on, the actors in `who` (Ada, backpack on) hold their backpack's straps: each hand at
 * the front of its shoulder, `fwd` ahead, `down` below and `in` toward the middle (m at S 1.45), the knuckles forward, the
 * fingers curled round the strap (`fingers`, the thumb as a fist's: across, it went through the middle finger), the elbows
 * out (`elbowOut`: nearer, the forearm met the chest), the right hand `asym` lower (the two alike read as a statue), from `after` s past the walk's end (the eye rub's done) over `ease` s, let go of
 * `before` s ahead of the next walk; and the weight rocks from foot to foot, shy (`rock`: the hips `hip` m to the side and
 * back over `period` s, the chest the other way `sway` rad and turning `twist` rad), the hands riding the chest (critic r16:
 * "Ada frozen like a statue in the doorway", 19 at 60.56-61.40)
 */
const STRAPS = {
  who: ['ADA'], fwd: 0.1, down: 0.07, in: 0.02, after: 0.65, ease: 0.5, before: 0.6, elbowOut: 1.0, asym: 0.035,
  fingers: { curl: [1.15, 1.25, 1.3, 1.35], tip: 0.95, spread: 0.0, thumb: -0.2, thumbCurl: 0.6 } as FingerPose,
  rock: { hip: 0.018, period: 2.3, sway: 0.05, twist: 0.07, twistPeriod: 3.1 },
};
/** TORSO_SEAT's lean at t (rad, + in), from a rest leaning `l0` rad, `u` of the way seated (pure: the body and approxHeadPure) */
function torsoLean(scene: SceneInfo, id: string, t: number, l0: number, u: number) {
  const v = torsoAt(scene, id, t).lean * u;
  if (v >= 0) return v * (1 - ss(TORSO_SEAT.room[0], TORSO_SEAT.room[1], l0));
  const room = Math.max(0, l0 - TORSO_SEAT.floor);
  return v >= -room ? v : -room + TORSO_SEAT.knee * (v + room);
}
/** how far a wrist is a hand resting on the table's top (0..1, smooth: inside its rect, within a few cm of the top) */
function onTopW(w: THREE.Vector3) {
  const [x0, z0, x1, z1] = TABLE.rect;
  return ss(-0.02, 0.03, Math.min(w.x - x0, x1 - w.x, w.z - z0, z1 - w.z)) * (1 - ss(TABLE.top + 0.06, TABLE.top + 0.12, w.y));
}
/** `&toylmove=0`: no LISTEN_MOVE (A/B) */
const LISTEN_MOVE_ON = typeof location === 'undefined' || !location.search.includes('toylmove=0');
/** LISTEN_MOVE's lean at t (rad, + in), from a rest leaning `l0` rad, `u` of the way seated (pure: the body and approxHeadPure) */
function listenMoveLean(scene: SceneInfo, id: string, t: number, l0: number, u: number) {
  const lm = actingOf(scene).listenMove(id, t);
  if (!LISTEN_MOVE_ON || (lm.back <= 0 && lm.fwd <= 0)) return { dl: 0, fwd: 0 };
  const LM = LISTEN_MOVE;
  const kM = u * restAttW(scene, id, t) * (1 - Math.min(1, Math.abs(leanOf(scansOf(scene).leans.get(id) ?? [], t))));
  // (the room for it scales all of a move, the shoulders and the hands with the lean: the hands' share went on with no lean
  // and stepped 1.2 cm as the lean's room ran out, Felix at 01 31.39)
  const fwd = lm.fwd * kM * (1 - ss(LM.room.fwd[0], LM.room.fwd[1], l0));
  const dl = -LM.back * lm.back * kM * (1 - ss(LM.room.back[0], LM.room.back[1], -l0)) + LM.fwd * fwd;
  // (never past `floor` back, a `knee` of the rest beyond it: June's neck went 1.6 cm into her chair's back at -0.4 rad, 01 at 69.2)
  // (on the move's own share: the rest leaning back past it already, a knee on the rest's own lean put 7 cm into a frame as a
  // move ended, June at 01 51.34)
  const room = Math.max(0, l0 - LM.floor);
  return { dl: dl >= -room ? dl : -room + LM.knee * (dl + room), fwd };
}
/** standing, a gesturing hand within `edge` m of the counter's front (eased over `ease` m) keeps its wrist `h` above the top (m at S 1.45) */
const COUNTER_CLEAR_GESTURE = { edge: 0.16, ease: 0.08, h: 0.12, wUp: 0.3 };
/** standing, a hand on the chest goes back down to hanging on an arc this far out from the hip at its middle (m at S 1.45) */
const PHRASE_OUT = 0.05;
/** a free hand gestures beside a cup held in the other only if the cup was taken up this long before and is kept this long after (s) */
const CUP_SETTLED = 1.5;
/** a gesture phrase is dropped if a walk, a sit or stand, or a door or switch is within this of it (s) */
const ACT_CLEAR = 0.3;
/** a talking hand's beats ease in and out over ± this round each line's start and end (s) */
const TALK_EASE = 0.15;
/** the reach-lean pass leans in for a posed hand short of its target by more than this (m; the soft reach leaves up to ~5 mm) */
const REACH_GAP = 0.006;
/** the reach pass's probe of how the gap changes as the lean grows (rad), and the slopes (m/rad, closing) from which leaning
 * in is worth it at all to fully */
const REACH_PROBE = 0.02;
const REACH_SLOPE = [0.05, 0.15] as const;
/**
 * the least lean (0..max) that brings a reach within the arm: f(lean) = the reach's shortfall, falling as the lean grows.
 * Solved, not stepped: in 0.02 rad steps the lean (and the shoulders, hands and head with it) jumped as a reach moved
 */
function leanToReach(max: number, f: (lean: number) => number) {
  if (f(0) <= 0) return 0;
  if (f(max) > 0) return max;
  let lo = 0, hi = max;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0) lo = m;
    else hi = m;
  }
  return hi;
}
/** a hand inside a box on the table goes out through its nearest side, sharing the push with any side within this (m) */
const AVOID_SIDE_BLEND = 0.08;
// (the kettle's to the top of its handle, and round past its widest, 10.8 cm, by the toy's fat hand: to its lid and 10 cm
// round, a hand going by it went 1.7 cm into its side, 16's June at 6.5 s)
const TABLE_OBSTACLES: Record<string, { r: number; h: number }> = { glass: { r: 0.04, h: 0.115 }, mug: { r: 0.047, h: 0.1 }, mug2: { r: 0.047, h: 0.1 }, carton: { r: 0.056, h: 0.11 }, kettle: { r: 0.135, h: 0.28 } };
/** the least distance between two free hands, any part to any part (m at S 1.45): closer, the toy's fat hands meet */
const HANDS_APART = 0.075;
/** hands folded on the table: each wrist this far from the middle, and the two wrists' heights over the table (m, at S 1.45) */
const CLASP = { apart: 0.06, under: 0.022, top: 0.048 };
/** r3:acting3 BACK_LAP (`&toyoff=backlap`): the 'back' rest's far hand lies in the lap at the 'lap' rest's place, kept `clear` m outside the table's edge */
const BACK_LAP = { clear: 0.05, side: 0.027 };
/** the box at rest while its carrier stands: how far round it swings toward the far side (rad), how far out it sits and how far it drops (m, at S 1.45) */
const BOX_REST = { turn: 0.7, out: 0.31, drop: -0.1 };
/**
 * BOX_HUG (anim-r3 acting2; `&toyoff=boxhug`): the box carried like a person carries one (ref_001, ref_013, ref_030): walking,
 * in against the belly (`out` m ahead of the pelvis, its near wall at the cardigan) with its base `up` m over the pelvis, so
 * the elbows bend; standing, round to the side as before at `restOut` with its base `restUp` over the pelvis (BOX_REST hung it
 * 10 cm under the pelvis on straight arms). All m at S 1.45. `pole`: the elbows' way (out to the side, down, along the box's
 * way ahead). `down`: it eases back to the old low hold from, to this many s before the box's put-down (boxHugK), so the
 * put-down is as it was.
 */
const BOX_HUG = { on: anim3On('boxhug'), out: 0.25, up: 0.085, restOut: 0.29, restUp: -0.035, down: [1.0, 0.1] as const, pole: [0.75, -0.8, -0.55] as const };
/** hip-checking a door shut with a box in both hands: how far the box swings round away from the leaf (rad) */
const BOX_BUMP = 0.6;
/** fingers on a carried box: nearly flat along its side (curled fingers would sink into the wall) */
const BOX_FINGERS: FingerPose = { curl: [0.14, 0.16, 0.18], tip: 0.4, spread: 0.04, thumb: 0.05, thumbCurl: 0.05 };
/**
 * BOX_UNDER (anim-r3 acting5; `&toyoff=boxunder`): a carried box is held from UNDER its base, as the reference's June holds
 * hers (ref_013, ref_021, ref_030): the palm up under the bottom edge by the side wall (`wall` from the side grip's place to
 * the wall's outer face, `inset` in from it, `gap` under the base, `z` toward the carrier from the wall's middle; the box's
 * own frame, m), the fingers in under the base and away from her (`in_`), the thumb up the wall's outer face. Only the hands
 * move: the box stays where the side hold had it (`boxTilt`, resolveHold). By boxHugK, so it eases back to the side hold
 * before the put-down (out round the bottom edge, `arc`) and the put-down itself is as it was.
 */
const BOX_UNDER = { on: anim3On('boxunder'), wall: 0.0295, inset: 0.0, gap: 0.004, z: 0.02, in_: 0.6, arc: 0.04, down: [3.0, 2.0] as const };
const BOX_UNDER_FINGERS: FingerPose = { curl: [0.1, 0.12, 0.15, 0.2], tip: 0.35, spread: 0.06, thumbRot: thumbAim([0.5, -0.8, 0.3], [-1, -0.25, 0]), thumbJoints: [0.1, 0.15] };
/**
 * leaning back in the chair, the neck takes back this share of the lean so the face stays level (the look turns the head
 * only part of the way, so a reclined chest left the head tipped back, the eyes rolled down to the other and the lids
 * following them: it read as sleepy)
 */
const HEAD_LEVEL = 0.5;
/**
 * scenes whose last frame is the next scene's first (the overture cuts straight into the prologue): over their last
 * `blend` s the seated rest pose settles into the one the next scene opens in (the first of a calm schedule: 01's
 * Felix sits at the table, where 00's schedule had him leaning back, his head 10 cm off at the cut)
 */
const HANDOFF = { scenes: new Set(['book-00']), blend: 1.6 };
/**
 * standing, the body turns to whoever (or whatever) the actor looks at smoothly: its facing is the mean over ±`span` s
 * (a glance away and back no longer snaps the body round); the feet keep their place and step to the body's facing
 * every `q` s if it has moved more than `min` rad, over the last `step` s of each stretch, each foot lifted
 */
const STAND_TURN = { span: 0.45, q: 0.6, step: 0.36, min: 0.06, big: 0.8, lead: 0.75, settled: 1.2, due: 0.03 };
/** a sit-back / lean-in persists this long unless something else happens (s) */
const LEAN_HOLD = 9;

export type CastId = string;

interface HandEvent {
  t: number;
  verb: 'hold' | 'drop' | 'give';
  prop: string;
  hand: 'L' | 'R' | 'B';
  to?: string;
}

export interface PropHold {
  prop: string;
  /** world matrix for the prop's grip frame (in hand-space axes), or null = the set places it */
  grip: THREE.Matrix4 | null;
  /** the set should place it at this actor's drop spot (when released) */
  droppedAt?: string;
}

export interface PerformCtx {
  /** camera position (for cheating eye-lines toward the lens) */
  cam: THREE.Vector3;
  /** the scene's master wide camera (the same through every cut: for choices a cut must not flip, LOOK_BACK's shoulder) */
  side?: THREE.Vector3;
  /** the world position of a prop or fixed target (the set's live answer), or null */
  target(name: string): THREE.Vector3 | null;
  /** a prop's grip frame in its own local space, and (for the box) the left hand's */
  grip(name: string, second?: boolean): THREE.Matrix4 | null;
  /** is the shot a single/close on someone (no eye-line cheat then) */
  cheat: number;
  /** a prop's bounding box in its own frame (for keeping held props clear of the body) */
  box?(name: string): THREE.Box3 | null;
  /** is the prop in the scene at all (the set hides some by the clock: June's laptop rides in her box in 01) */
  present?(name: string): boolean;
}

/** a prop's free world matrix (rest spot, or where an actor put it down), exactly as the set lays it */
function propMatrix(name: string, droppedAt?: string, facedown = false) {
  const s = droppedAt ? dropSpot(name, droppedAt) : (PROP_REST as Record<string, { pos: [number, number, number]; yaw: number }>)[name];
  if (!s) return null;
  return restMatrix(name, s.pos, s.yaw, facedown);
}

// ------------------------------------------------------------------ the mouth from character timings
/** letters → visemes, reading digraphs and skipping silent letters */
export function visemeTrack(text: string, t0: number[], t1: number[], emphWords: Set<string>): MouthKey[] {
  const keys: MouthKey[] = [];
  const lower = text.toLowerCase();
  const isL = (c: string) => /[a-z']/.test(c);
  let wordStart = 0;
  let wordEmph = false;
  for (let i = 0; i < lower.length; i++) {
    const c = lower[i];
    if (!isL(c)) {
      // a gap between words longer than ~0.12 s closes the mouth; punctuation pauses too
      const tn = t0[i + 1] ?? t1[i];
      if (tn - t1[i - 1 >= 0 ? i - 1 : 0] > 0.12 || /[.,!?;:—-]/.test(c)) keys.push({ t: t0[i] + 0.02, v: 'closed' });
      continue;
    }
    if (i === 0 || !isL(lower[i - 1])) {
      wordStart = i;
      let j = i;
      while (j < lower.length && isL(lower[j])) j++;
      wordEmph = emphWords.has(lower.slice(i, j).replace(/[^a-z']/g, ''));
    }
    const n = lower[i + 1] ?? '';
    const p = lower[i - 1] ?? '';
    const atEnd = !isL(n);
    const w = wordEmph ? 1.12 : 0.92;
    let v: MouthKey['v'] | null = null;
    let ww = w;
    if (c === p && i > wordStart) continue; // doubled letters
    if (c === 'e' && atEnd && i > wordStart + 1) continue; // silent final e
    if (c === 'h' && /[tscwgp]/.test(p)) continue; // the h of a digraph
    if (c === 't' && n === 'h') v = 'L';
    else if ((c === 's' || c === 'c') && n === 'h') v = { ...VISEMES.S, round: 0.5 };
    else if (c === 'w' && n === 'h') v = 'U';
    else if (c === 'p' && n === 'h') v = 'FV';
    else if (c === 'o' && n === 'o') v = 'U';
    else if (c === 'o' && (n === 'u' || n === 'w')) v = 'O';
    else if (c === 'e' && n === 'e') v = 'I';
    else if (c === 'a' && (n === 'i' || n === 'y')) v = 'E';
    else if ('mbp'.includes(c)) v = 'MBP';
    else if ('fv'.includes(c)) v = 'FV';
    else if (c === 'o') v = 'O';
    else if (c === 'u') v = p === 'q' ? 'U' : 'O';
    else if (c === 'w' || c === 'q') v = 'U';
    else if (c === 'a') v = 'A';
    else if (c === 'e') v = 'E';
    else if (c === 'i' || c === 'y') v = 'I';
    else if ('ltdn'.includes(c)) v = 'L';
    else if ('szcxj'.includes(c)) v = 'S';
    else if (c === 'r') v = { ...VISEMES.U, open: 0.3, round: 0.55 };
    else if ('kg'.includes(c)) v = { ...VISEMES.E, open: 0.3 };
    else if (c === 'h') v = { ...VISEMES.A, open: 0.4 };
    else v = 'E';
    if (v === 'MBP' || v === 'FV') ww = 1;
    const last = keys[keys.length - 1];
    const t = t0[i];
    // shapes closer than ~45 ms flicker: the stronger (or a closure) wins
    if (last && t - last.t < 0.045) {
      if (v === 'MBP' || v === 'FV' || (typeof v === 'string' && typeof last.v === 'string' && (VISEMES[v].open > VISEMES[last.v].open))) {
        last.v = v;
        last.w = ww;
      }
      continue;
    }
    keys.push({ t, v, w: ww });
  }
  return keys;
}

// ------------------------------------------------------------------ walking
/** a path smoothed at its corners (Chaikin, twice) */
export function smoothPath(p: XZ[]): XZ[] {
  let pts = p;
  for (let it = 0; it < 2; it++) {
    if (pts.length < 3) break;
    const out: XZ[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (i > 0) out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i < pts.length - 2) out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}
export function along(path: XZ[], s: number) {
  let d = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === path.length - 1) {
      const k = L > 0 ? Math.min(1, d / L) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
    d -= L;
  }
  const b = path[path.length - 1];
  return { x: b[0], z: b[1], yaw: 0 };
}

/** a walk's heading is the chord over ±HEADING_WIN m of the path round where it is: continuous along it (a polyline's own
 * segment headings step at every corner: the smoothed round-the-chair path turned the body up to 0.6 rad between two
 * sub-frames, and the arms and the swinging foot jumped 5-14 cm: 13's double image) */
const HEADING_WIN = 0.12;
const HEADING_WIN_ROUND = 0.12;
/** a walk's facing is averaged over ± this much of its time (s) */
const YAW_SMOOTH = 0.35;
export function headingAt(path: XZ[], s: number, L = pathLength(path), win = HEADING_WIN) {
  if (L < 1e-4) return along(path, s).yaw;
  const a = along(path, clamp(s - win, 0, L)), b = along(path, clamp(s + win, 0, L));
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/** a shoe's sole on the floor plan (foot space, m at S 1: origin at the ankle): half-width, half-length, and its centre ahead of the ankle */
const SOLE = { hw: 0.036, hl: 0.062, zc: 0.028 };
/** a swinging sole pushed out of the planted one: ways within this of the shortest share the push (m) */
const SOLE_BLEND = 0.015;
/** the walking hips sway over the stance foot by a share of its sideways offset, capped at this (m) */
const SWAY_MAX = 0.1;
/**
 * WALK_BOB: the walk's weight (critic r11, row 5 and pair 16: "the upper body locked to the box, no bob or sway", 01-june-enters
 * 1.60-3.52; r10: "a clear down on each step's contact, the head drops 2-3% of her height"). The pelvis drops `down` (m at S 1.45)
 * below the passing pose's height a beat after each contact (lowest at `at` of the step, highest half a step later), and sways
 * `sway` of the stance foot's sideways offset over it; the shoulders counter-rotate `twist` rad against the stride and the upper
 * body leans `roll` rad over the stance leg each step (Mei's walk, turningred 10.90: side to side on every step). The knot,
 * the loops and the cardigan's panels then bob and swing a beat behind each step by themselves (follow.ts)
 */
const WALK_BOB = { down: 0.036, at: 0.12, sway: 0.27, twist: 0.16, roll: 0.06 };
/**
 * BOX_WALK: carrying the box: the torso leans back `lean` rad against its weight, and the box dips `dip` (m at S 1.45) and
 * trails the body's bob `delay` of a step late (2-3 frames at 12 fps), then recovers; the shoulders' counter-turn is `twistK` of
 * the free walk's (the arms are on the box)
 */
const BOX_WALK = { lean: -0.09, dip: 0.015, delay: 0.24, twistK: 0.5 };
/** the walk's bob at step share w (m at S 1.45 before × S1; 0 at the passing pose, −down a beat after contact) */
const walkBobAt = (w: number, down = WALK_BOB.down) => -down * (0.5 + 0.5 * Math.cos(2 * Math.PI * (w - WALK_BOB.at)));
/**
 * WALK_RISE (anim-r1; `&toyoff=weight`): the walk's up as well as its down. Over the passing pose (`at` of the step, the stance
 * leg under the body) the pelvis rises `rise` (m at S 1.45) above the height the stride's double support allows, at most as
 * far as the legs reach at the standing knee's bend (LEG_REACH), eased into that over `soft` m; the down a beat after contact
 * is `down` (WALK_BOB.down's 3.6 cm without it). Measured before (01's walk-in, 1.2-2.6): the head rode 4 cm under its standing
 * height all walk and only dipped 3.6 cm after each contact, the stance knee bent 40-50 deg through the passing pose, a
 * crouched glide (critic r17: "her head travels on a flat line", "no down and up"); now it dips after contact and vaults up
 * over the stance leg, 4.4-4.6 cm from low to high, the stance knee ~35 deg as it passes (a walk round a chair, whose short
 * steps already stood taller, rises to the standing bend and no further)
 */
const WALK_RISE = { rise: 0.024, at: 0.55, down: 0.026, soft: 0.012, downOf: { felix: WALK_BOB.down } as Record<string, number> };
// (`downOf`: Felix keeps main's deeper dip after contact (WALK_BOB.down), only gaining the rise: with the shallower one his legs
// stood straighter through double support and for a frame the seat of his trousers showed through the back of his overshirt,
// 20 at 0.90; with his strides capped (STRIDE_CAP) his bounce stays modest. June and Ada keep the shallower dip)
/**
 * STRIDE_CAP (anim-r1; `&toyoff=stride`): a walk's step is never longer than `k` of the walker's leg (thigh and shin), about a
 * brisk walk's stride. The step count rounds the walk's length by a nominal step, so a short walk rounded down to two or three
 * steps took strides as long as the leg itself and the hips sank to keep both feet in reach: Felix's first step to the window
 * in 06 (0.9-1.2) planted his feet 0.75 m apart and dropped his head 16 cm under its standing height, a lunge, and 20's walk
 * at 3.0-3.8 the same (15 cm; every other walk 6-10). Such a walk takes one step more, shorter, as a short-legged walker covers
 * the same ground in the same time; a walk whose steps were already short enough is unchanged
 */
const STRIDE_CAP = { k: 0.8 };
/**
 * WALK_HAND (anim-r1; `&toyoff=walkhand`): a walking hand swings `out` m (at S 1.45, by the walk's carriage) further out from
 * the body than the hanging arm, per character. Felix's hand, swinging down past his thigh, put the thumb's tip into the
 * trouser leg (15 at 11.0, the QA's skin pass, 22 px; on main the same, flagged or not by a few px of the view)
 */
const WALK_HAND = { out: { felix: 0.012 } as Record<string, number> };
/** a smooth min of a and b, rounded over k */
const softMin = (a: number, b: number, k: number) => (a + b - Math.sqrt((a - b) * (a - b) + k * k)) / 2;
/** a walk arrives turned at most this far from its last heading (rad); the rest of the turn is stood over `ease` s after it */
const ARRIVE = { max: 0.7, ease: 0.7 };

interface Gait {
  pelvis: THREE.Vector3;
  yaw: number;
  feet: { L: FootPose; R: FootPose };
  /** -1..1: which leg swings forward (+ = right), for arm swing and shoulder counter-rotation */
  swing: number;
  bob: number;
  /** 0..1: the walk's carriage (lean, pitch, the arms' swing) against the standing pose's, eased at both ends */
  carry: number;
  /** the share of the current step (0 at a foot's contact, 1 at the next), for the bob's followers (the carried box) */
  w: number;
}

/**
 * feet planted by distance along the path: n steps of length L/n, the right foot first, then a closing
 * step that brings the trailing foot beside the other. Each step owns an equal stretch of the body's
 * travel; within it the swing foot arcs from its last plant to its next while the other stays put.
 */
/** a winding walk's plants stay at least this share of the stance's width out to their own side of the other foot */
const WIND_SIDE = 0.7;
/**
 * a walk's gait at distance D of L along path. `o` (a walk into a chair along the gap in front of it, CHAIR_ROUND): `turnOut`,
 * the share of the walk from which it turns to yawOut (0.78); `hwin`, its heading's window (m); `lead`, the foot that takes
 * the last step but one (the side step's leading foot: the closing step is then the other's, never one across it)
 */
export function gait(c: ToyCharacter, path: XZ[], L: number, D: number, yawIn: number, yawOut: number, u: number, stepScale = 1, dur = 1.6, o: { turnOut?: number; hwin?: number; lead?: 'L' | 'R' } = {}): Gait {
  const turnOut = o.turnOut ?? 0.78;
  const Dm = c.dims;
  // the turn out of the facing held before the walk into the way it goes takes the walk's first uIn (of its time):
  // long enough for TURN_RATE on average, so a walk setting off back the way it faced turns over about 0.9 s, not 0.5
  // (13's June spun 180° in 0.4 s at 445°/s setting off from her chair)
  // (only a walk that sets off turning well round, past TURN_BIG: a smaller turn-in drawn out swung the hips across the
  // path and crossed the legs)
  // (a walk round a chair turns its corners close together: the body takes them over a longer stretch, HEADING_WIN_ROUND,
  // or it spun 470°/s round the chair's back corner, 13's June at 1.96 s)
  const hwin = o.hwin ?? (stepScale < 1 ? HEADING_WIN_ROUND : HEADING_WIN);
  const heading = (sv: number) => headingAt(path, sv, L, hwin);
  let turn0 = 0;
  for (const sk of [0.1, 0.2, 0.3, 0.4, 0.5]) turn0 = Math.max(turn0, Math.abs(lerpAngle(0, heading(Math.min(L, sk)) - yawIn, 1)));
  const uIn = turnInShare(turn0, dur), qBig = ss(TURN_BIG - 0.4, TURN_BIG + 0.4, turn0);
  const kIn = (uu: number) => ss(0, 0.22, uu) * (1 - qBig) + ss(0, uIn, easeInv(uu)) * qBig;
  // (`stepScale` < 1: shorter, quicker steps, for a walk that winds round close things: long strides through two
  // turns in a few steps planted one foot across the other)
  const stepLen = (0.32 * Dm.hip / 0.8 + 0.18) * stepScale;
  let n = Math.max(2, Math.round(L / stepLen));
  // (STRIDE_CAP: never a stride longer than the leg allows: a short walk rounded down to two steps takes one more)
  if (animOn('stride')) n = Math.max(n, Math.ceil(L / (STRIDE_CAP.k * (Dm.thigh + Dm.shin)) - 1e-6));
  // the first step is the right foot's, unless the walk sets off turning left: then the left foot leads into the turn
  // (a right foot first would cross in front of the left)
  const first: 'L' | 'R' = path.length > 1 && lerpAngle(0, Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]) - yawIn, 1) > 0.35 ? 'L' : 'R';
  const second: 'L' | 'R' = first === 'R' ? 'L' : 'R';
  // (the last step but one is the lead's: plant n, onto its standing spot, before the closing plant n + 1; odd plants are the
  // first foot's)
  if (o.lead && (n % 2 === 1 ? first : second) !== o.lead) n += 1;
  const step = L / n;
  const m = n + 1;
  const per = L / m;
  // (each step's stretch of the body's travel ends with the pelvis midway between the feet, so the first is half a step
  // and the closing one too: in equal stretches of L / (n + 1) the pelvis ran 0.8 of a step past the foot still at the
  // start and the hips sank 10-15 cm to keep it in reach, the trailing shin back into the counter, 14's June leaving the
  // stove at 13.25 s)
  const bound = (j: number) => (j <= 0 ? 0 : j >= m ? L : (j - 0.5) * step);
  let k = 1;
  while (k < m && D >= bound(k)) k++;
  const w = clamp((D - bound(k - 1)) / Math.max(1e-6, bound(k) - bound(k - 1)), 0, 1);
  const wNow = w;
  const moverOf = (j: number): 'L' | 'R' => (j === m ? (n % 2 === 1 ? second : first) : j % 2 === 1 ? first : second);
  const mover: 'L' | 'R' = moverOf(k);
  const lift = 0.06 * Dm.hip / 0.8;
  // where a foot planted at distance s stands (on the floor) and faces
  const spotAt = (foot: 'L' | 'R', s: number) => {
    const a = along(path, s);
    // feet turn into the walk, and out of it to the arrival facing
    const fy = lerpAngle(lerpAngle(yawIn, heading(s), ss(0, 0.25, s / L)), yawOut, ss(turnOut + 0.02, Math.max(turnOut + 0.04, 1 - (0.78 - turnOut)), s / L));
    // each foot sits to its own side of its OWN facing (not the path's), so a walk that starts or ends turned
    // round, or rounds a corner, never crosses the legs
    const lat = leftOf(fy).multiplyScalar(Dm.hipX * 1.05 * (foot === 'L' ? 1 : -1));
    // (planted as standing feet are, feetStanding: so a walk sets off from and arrives at them without a shuffle)
    const fw = fwdOf(fy).multiplyScalar(0.01);
    return { p: V(a.x + lat.x + fw.x, 0, a.z + lat.z + fw.z), fy };
  };
  // a winding walk (stepScale < 1) keeps each plant to its own side of the other foot's plant before it, at least
  // WIND_SIDE of the stance's width out in that foot's frame (two turns close together put one foot's plant across
  // the other's): the plants in step order, each with the offset it needed (zero for any other walk)
  const plant = { L: { s: 0, off: V() }, R: { s: 0, off: V() } };
  let to = { s: 0, off: V() };
  for (let j = 1; j <= k; j++) {
    const mv = moverOf(j), ot = mv === 'L' ? 'R' : 'L';
    const sj = j >= n ? L : j * step;
    const off = V();
    // (never the closing plants: they land on the standing feet, side by side)
    if (stepScale < 1 && j < n) {
      const a = spotAt(mv, sj), o = spotAt(ot, plant[ot].s);
      o.p.add(plant[ot].off);
      const pq = leftOf(o.fy).multiplyScalar(mv === 'L' ? 1 : -1);
      const x = a.p.clone().sub(o.p).dot(pq), need = Dm.hipX * 1.05 * 2 * WIND_SIDE;
      if (x < need) off.copy(pq).multiplyScalar(need - x);
    }
    if (j === k) to = { s: sj, off };
    else plant[mv] = { s: sj, off };
  }
  const footAt = (foot: 'L' | 'R', w = wNow): FootPose => {
    const from = plant[foot];
    const moving = foot === mover && to.s !== from.s;
    const e = moving ? minJerk(w) : 0;
    const s = moving ? from.s + (to.s - from.s) * e : from.s;
    const off = moving ? from.off.clone().lerp(to.off, e) : from.off;
    const h = moving ? Math.sin(Math.PI * w) * lift * Math.min(1, (to.s - from.s) / (step * 0.8)) : 0;
    // (toe down as it lifts, up as it reaches for the heel strike: the change eased through mid-swing, where it flipped from
    // −0.21 to +0.35 rad between two sub-frames)
    const pitch = moving ? 0.35 * Math.sin(Math.PI * w) * (-0.6 + 1.6 * ss(0.3, 0.7, w)) : 0;
    const sp = spotAt(foot, s);
    return { pos: sp.p.add(off).setY(Dm.ankle + h), yaw: sp.fy + (foot === 'L' ? 0.12 : -0.12), pitch };
  };
  const feet = { L: footAt('L'), R: footAt('R') };
  // the swinging foot passes beside the planted one, never through it: a turn (into a chair, round a corner) can bring
  // its arc across the other's toe or heel. Its sole is moved out of the planted one's (plus a gap) the shortest way
  // (the two soles' least separating push, over both soles' sides), the ways nearly as short sharing it: the shortest of
  // three fixed ways (out, ahead, behind), each counted from the corners inside, was a step function, and the foot jumped
  // 5-12 cm between two sub-frames as June stepped round her chair (13 at 6.5 s)
  {
    const sw = feet[mover], pl = feet[mover === 'L' ? 'R' : 'L'];
    const S = Dm.ankle / 0.055;
    const hw = SOLE.hw * S, hl = SOLE.hl * S, zc = SOLE.zc * S, gap = 0.012;
    const rect = (p: THREE.Vector3, yaw: number, gp: number) => {
      const f = V(Math.sin(yaw), 0, Math.cos(yaw)), q = leftOf(yaw);
      const c = p.clone().addScaledVector(f, zc);
      return { f, q, pts: [-1, 1].flatMap((lx) => [-1, 1].map((lz) => c.clone().addScaledVector(q, lx * (hw + gp)).addScaledVector(f, lz * (hl + gp)))) };
    };
    for (let it = 0; it < 2; it++) {
      const A = rect(sw.pos, sw.yaw, 0), B = rect(pl.pos, pl.yaw, gap);
      const cands: { d: THREE.Vector3; n: number }[] = [];
      let apart = false;
      for (const ax of [A.f, A.q, B.f, B.q]) {
        const pa = A.pts.map((p) => p.dot(ax)), pb = B.pts.map((p) => p.dot(ax));
        const aMin = Math.min(...pa), aMax = Math.max(...pa), bMin = Math.min(...pb), bMax = Math.max(...pb);
        if (aMin >= bMax || aMax <= bMin) {
          apart = true;
          break;
        }
        cands.push({ d: ax, n: bMax - aMin }, { d: ax.clone().negate(), n: aMax - bMin });
      }
      if (apart) break;
      const m = Math.min(...cands.map((c) => c.n));
      const push = V();
      let W = 0;
      for (const c of cands) {
        const w = Math.max(0, 1 - (c.n - m) / SOLE_BLEND);
        push.addScaledVector(c.d, c.n * w);
        W += w;
      }
      sw.pos.addScaledVector(push, 1 / W);
    }
  }
  const a = along(path, D);
  // (paced in the walk's time, not its eased distance: the turn's rate is then even; and the facing averaged over ±YAW_SMOOTH
  // of the walk's time round now, the window closing at both ends, so a corner close behind the turn-in is taken as one turn,
  // not two on top of each other: 13's June rounding her chair's back corner spun 6.7 rad/s)
  const yawAtU = (uu: number) => lerpAngle(lerpAngle(yawIn, heading(uu * L), kIn(uu)), yawOut, ss(turnOut, Math.max(turnOut + 0.02, 1 - (0.78 - turnOut)), uu));
  const r0 = easeInv(u);
  // (only for a walk that sets off well round: drawn out on every walk, the hips lagged the path and crossed the legs)
  const hR = (YAW_SMOOTH / Math.max(0.5, dur)) * Math.min(1, r0 / 0.15, (1 - r0) / 0.15) * qBig;
  let yaw = yawAtU(u);
  if (hR > 1e-5) {
    let sx = 0, sz = 0;
    for (let k = -3; k <= 3; k++) {
      const rr = clamp(r0 + (k / 3) * hR, 0, 1);
      const yk = yawAtU(rr < 0.5 ? 2 * rr * rr : 1 - Math.pow(-2 * rr + 2, 2) / 2);
      const wk = 4 - Math.abs(k);
      sx += Math.sin(yk) * wk;
      sz += Math.cos(yk) * wk;
    }
    yaw = Math.atan2(sx, sz);
  }
  // the pelvis over the feet: travel along the path, sway toward the stance foot, bob highest at mid-swing
  // (the sway peaks over the stance foot at mid-swing and is back on the path as each foot lands: held at 0.12 through the
  // step, the pelvis jumped 3-6 cm sideways as the stance changed feet: 13's June doubled at 2.1 s)
  // (sideways only, at most SWAY_MAX, and eased at both ends of the step: toward the whole offset of a stance foot planted
  // out wide on a turn it surged the hips to 3.7 m/s)
  const stance = mover === 'R' ? feet.L.pos : feet.R.pos;
  const moving = n > 0 && u > 0 && u < 1;
  const bob = moving ? 0.5 - 0.5 * Math.cos(2 * Math.PI * w) : 1;
  const hd = heading(D);
  const side = leftOf(hd);
  const lat = clamp((stance.x - a.x) * side.x + (stance.z - a.z) * side.z, -SWAY_MAX, SWAY_MAX);
  const sway = moving ? WALK_BOB.sway * Math.sin(Math.PI * w) ** 2 * lat : 0;
  const px = a.x + side.x * sway;
  const pz = a.z + side.z * sway;
  // (the walk's own carriage, eased in over the first step and out over the last, so it sets off from and arrives at
  // the standing pose's: the pelvis height, the lean, the pitch and the arms; it jumped 2-4 cm at the handovers)
  const carry = walkCarry(D, L, per);
  // keep the legs in reach: never higher than the nearer foot allows. (Planned over the step: the reach the feet allow as
  // it starts and as it ends, eased between, so the hips sink into a wide step and rise out of it smoothly; held to the
  // feet of the moment alone, they rose 7 cm in 30 ms as a trailing foot planted out wide on a turn lifted off)
  const pelvis = V(px, Dm.hip * 0.985 + (Dm.hip * -0.01 + 0.002 - (moving ? 0 : 0.016)) * carry, pz);
  if (moving) {
    const endY = (wv: number) => {
      const Dv = clamp(bound(k - 1) + wv * (bound(k) - bound(k - 1)), 0, L);
      const av = along(path, Dv), uv = Dv / L;
      const yv = lerpAngle(lerpAngle(yawIn, heading(Dv), kIn(uv)), yawOut, ss(turnOut, Math.max(turnOut + 0.02, 1 - (0.78 - turnOut)), uv));
      return legReachY(c, V(av.x, Infinity, av.z), yv, { L: footAt('L', wv), R: footAt('R', wv) });
    };
    // (over the step's first half: the trailing foot's reach is the one that eases off; held low for the whole step, the
    // hips brought a swinging thigh into the table's edge, 04's Felix sitting down at 1.9 s)
    pelvis.y = Math.min(pelvis.y, endY(0) + (endY(1) - endY(0)) * ss(0, 0.5, w));
    // (WALK_BOB: the down a beat after each contact, below the height the legs' reach allows: the old bob (+1.6 cm at
    // mid-swing) was always above that reach and clipped away, so the head rode level through the whole walk, 01 1.3-2.3)
    const WR = animOn('weight') ? WALK_RISE : null;
    pelvis.y += walkBobAt(w, WR ? (WR.downOf[c.id] ?? WR.down) : WALK_BOB.down) * (c.S / 1.45) * carry;
    // (WALK_RISE: and up over the passing pose, as far as the legs of the moment reach)
    if (WR) {
      const S1 = c.S / 1.45;
      const want = pelvis.y + WR.rise * S1 * carry * (0.5 - 0.5 * Math.cos(2 * Math.PI * (w - WR.at + 0.5)));
      const top = legReachY(c, V(pelvis.x, Infinity, pelvis.z), yaw, feet);
      if (top > pelvis.y) pelvis.y = Math.max(pelvis.y, softMin(want, top, WR.soft * S1));
    }
  }
  pelvis.y = legReachY(c, pelvis, yaw, feet);
  const swing = moving ? (mover === 'R' ? 1 : -1) * Math.sin(Math.PI * w) : 0;
  return { pelvis, yaw, feet, swing, bob, carry, w: moving ? w : 0 };
}
/**
 * the highest the pelvis may stand over these feet: each leg, from ITS hip joint (out to its side of the pelvis) to its
 * ankle, at most LEG_REACH of thigh + shin. (From the pelvis's centre, a foot planted toward the other side, rounding a
 * chair, read in reach while its own hip was further: the leg went straight past its reach, the ankle lifted off its
 * spot and the knee flicked 2-4 cm between two sub-frames as it bent again)
 */
const LEG_REACH = 0.985;
function legReachY(c: ToyCharacter, pelvis: THREE.Vector3, yaw: number, feet: { L: FootPose; R: FootPose }) {
  const D = c.dims;
  const reach = (D.thigh + D.shin) * LEG_REACH;
  let y = pelvis.y;
  for (const s of ['L', 'R'] as const) {
    const hip = pelvis.clone().addScaledVector(leftOf(yaw), D.hipX * (s === 'L' ? 1 : -1)).addScaledVector(fwdOf(yaw), 0.004 * c.S);
    const f = feet[s].pos;
    const dxz = Math.hypot(f.x - hip.x, f.z - hip.z);
    y = Math.min(y, f.y + Math.sqrt(Math.max(0, reach * reach - dxz * dxz)));
  }
  return y;
}
/** a walk turns from its starting facing into its way at this mean rate at most (rad/s; the eased peak is 1.5× it) */
const TURN_RATE = 3.0;
/** a walk's turn-in is paced by TURN_RATE when it's at least about this (rad): setting off well round from the facing */
const TURN_BIG = 2.2;
/** the share of a walk's time its turn out of the starting facing takes, for a turn of `turn` rad over a walk of `dur` s */
function turnInShare(turn: number, dur: number) {
  return clamp(turn / TURN_RATE / Math.max(0.5, dur), 0.33, 0.62);
}
/** how much of the walk's carriage (vs the standing pose) at distance D of L: 0 at both ends, 1 a step in */
function walkCarry(D: number, L: number, per: number) {
  const r = Math.min(per * 0.8, L * 0.3);
  return r > 1e-4 ? ss(0, r, D) * ss(0, r, L - D) : 0;
}

// ------------------------------------------------------------------ emotion → face
function cupHitAt(hits: number[], t: number) {
  let y = 0;
  const H = CUP_HIT;
  for (const h of hits) {
    const x = t - h;
    if (x < -(H.rise + H.strike) || x > H.settle) continue;
    if (x < -H.strike) y += H.lift * minJerk((x + H.rise + H.strike) / H.rise);
    else if (x < 0) y += H.lift * (1 - ((x + H.strike) / H.strike) ** 2);
    else y += H.bounce * Math.sin((Math.PI * x) / H.settle) * Math.exp(-x * 8);
  }
  return y;
}

function emotionFace(e: Emotion, amt: number): { lids: number; squint: number; smile: number; brows: { raise: number; worry: number; angry: number; asym: number }; tilt: number; open: number } {
  const z = { lids: 0, squint: 0, smile: 0, brows: { raise: 0, worry: 0, angry: 0, asym: 0 }, tilt: 0, open: 0 };
  const E: Partial<Record<Emotion, typeof z>> = {
    happy: { ...z, smile: 0.6, squint: 0.3, brows: { ...z.brows, raise: 0.3 } },
    amused: { ...z, smile: 0.45, squint: 0.35, brows: { ...z.brows, raise: 0.15, asym: 0.25 }, tilt: 0.05 },
    tired: { ...z, lids: 0.26, smile: -0.08, brows: { ...z.brows, worry: 0.22 } },
    sleepy: { ...z, lids: 0.5, brows: { ...z.brows, worry: 0.1, raise: -0.1 } },
    serious: { ...z, lids: 0.08, smile: -0.12, brows: { ...z.brows, angry: 0.12, raise: -0.1 } },
    tender: { ...z, lids: 0.06, smile: 0.18, brows: { ...z.brows, worry: 0.3, raise: 0.08 }, tilt: 0.06 },
    surprised: { ...z, lids: -0.3, open: 0.15, brows: { ...z.brows, raise: 0.85 } },
    skeptical: { ...z, squint: 0.2, smile: -0.1, brows: { ...z.brows, raise: 0.2, asym: 0.5 } },
    // worried / anxious: the eyes wider, the brows up and in
    worried: { ...z, lids: -0.14, smile: -0.18, brows: { ...z.brows, worry: 0.65, raise: 0.25 } },
    sad: { ...z, smile: -0.2, lids: 0.15, brows: { ...z.brows, worry: 0.6 } },
  };
  const f = E[e] ?? z;
  return { lids: f.lids * amt, squint: f.squint * amt, smile: f.smile * amt, brows: { raise: f.brows.raise * amt, worry: f.brows.worry * amt, angry: f.brows.angry * amt, asym: f.brows.asym * amt }, tilt: f.tilt * amt, open: f.open * amt };
}

/**
 * the face's expression, eased: what the Director's cue gives it is averaged over a window round each moment, so no change
 * lands inside one frame. Its steps: an emotion switching at a tagged line's start, or the same one starting again there at
 * two-thirds (the lids, brows, smile and the head's tilt all stepped, June's head 47 px in 06 at 24.37 s, Felix's 20 px at
 * 29.07 s); the brows and the nod halving as a line ends; the eyes dropping for a look away. The mood's terms over `mood`
 * (s), the words' over `word`, the cue read on a `grid` (s) and joined up between, so each sub-frame's average moves on
 * smoothly (a fixed set of samples would step as the window passes each)
 */
const EXPR_EASE = { mood: 0.3, word: 0.1, grid: 1 / 120 };
/** the expression's terms: the mood's first (eased over EXPR_EASE.mood), then from EX_WORD the words' */
const EX = { lids: 0, squint: 1, smile: 2, raise: 3, worry: 4, angry: 5, asym: 6, tilt: 7, tired: 8, open: 9, brow: 10, nod: 11, away: 12, place: 13 } as const;
const EX_WORD = 9;
/** from here the terms are eased over the mood's window again (the look at a place: LOOK_PLACE_SHARE) */
const EX_SLOW = 13;
const EX_N = 14;

/**
 * the tags' affect (acting.ts affect: 0..1 each) on the face and the posture, on top of the Director's emotion. Each takes
 * away `baseCut` of the character's resting smile at 1 (Felix's smile through "Don't. Don't use Ada.", 16 at 30 s): anger
 * (`angry` 0.7: browDown lowers the upper lid since pixar-face's channels, and UPPER's knit key adds on top; the lids held
 * open against it, `lids` < 0 and `lidUp`, the upper lid at the iris's top: at half over it a warning read sleepy, 16 at 31.07)
 * slams the brows down (`angry`, the left a little more: `asym`), narrows the lids (`squint`, `lids`), pulls the corners
 * down (`smile`), wrinkles the nose and presses the lips between words (the face rig's channels), drops the chin
 * (`pitch`, rad) and leans in (`lean`, in lean-in units: perform's applyLean); hurt lifts the brows' middles (`worry`),
 * lowers the lids and the head; fear opens the eyes and lifts the brows
 */
const AFFECT_FACE = {
  baseCut: 1,
  anger: { smile: -0.6, angry: 0.7, asym: 0.12, raise: -0.25, squint: 0.3, lids: -0.12, lidUp: 0.3, pitch: 0.03, lean: 0.55, wrinkle: 0.35, press: 0.45 },
  hurt: { smile: -0.3, worry: 0.6, lids: 0.12, pitch: 0.03 },
  fear: { smile: -0.15, worry: 0.45, raise: 0.25, lids: -0.12 },
  hush: { lids: 0.06 },
};
/** the brows' knit (browDown) at most `max`; each unit past `from` lifts the upper lid `up` (lidUp) against its pull */
const BROW_LID = { max: 0.85, from: 0.25, up: 0.55 };
/** speaking a line with no warm tag, this share of the character's resting smile stays */
const BASE_SMILE_SPEAKING = 0.2;
/** the speech on the face rig's channels (lipsync.ts); `&toylips=0`: the old letter-by-letter mouth track (A/B) */
const LIPSYNC_CH = !(typeof location !== 'undefined' && /[?&]toylips=0\b/.test(location.search));
/** a cup raised while its holder looks at it comes down from this long after the look ends to this long after (s) */
const CUP_LOOK_DOWN = [0.15, 0.85] as const;
/** a held cup thumped down on the table (acting.ts hits): it rises `lift` (m at S 1.45) over `rise` s, comes down in the
 *  last `strike` s speeding up, bounces `bounce` and settles over `settle` s */
const CUP_HIT = { lift: 0.04, rise: 0.26, strike: 0.1, bounce: 0.005, settle: 0.22 };
/** a free hand keeps this far (m at S 1.45) from a cup held in the other hand, beyond the cup's own radius */
const HELD_CUP_CLEAR = 0.035;
/** the Blocking's gestures that use the hands (a phrase on their words is dropped) */
const HAND_GESTURES: ReadonlySet<string> = new Set(['point', 'raise', 'shrug', 'spread', 'rub-eyes', 'facepalm', 'wave', 'count']);
/** a phrase gives way to a scripted hand gesture under way within this long (s) of one of its strokes */
const SCRIPTED_NEAR = 0.3;
/**
 * POINT_HOLD: a scripted point cued with its line (it starts within `cue` s of the line's start: `@do NAME gesture point ~`)
 * stays on them to the line's end (`after` s past its last word; at most `max` s in all) instead of the blocking's one-shot
 * GESTURE, coming up and going down over the one-shot's own first `up` and last `down` of it, with the jab again on each
 * later word matching `re` (`rejab` of POINT_WARN's overshoot, over `rejabDur` s, peaking on the word). (Run 5: on "Don't.
 * Don't use Ada." the one-shot had gone by the second "Don't", 16 at 30.6, and the user saw the point miss the line)
 */
const POINT_HOLD = { cue: 0.25, after: 0.15, max: 3.2, up: 0.6, down: 0.4, re: /^(don't|no|stop|never)[.,!?]*$/i, rejab: 1.0, rejabDur: 0.24 };
/**
 * POINT_LIVE: a held point (POINT_HOLD, AIM_POINT) isn't frozen. From `from` of the gesture (the jab's overshoot spent) the
 * arm settles `settle` m (at S 1.45) down and `back` m back along its line, a critically damped ease over `tau` s, lifted
 * back on each re-jab and settling again; and the aim drifts `yaw` rad round out to the hand's own side and `pitch` rad up,
 * about the shoulder, eased over the hold to the release (gestures.ts PointLive): the fingertip drifts ~20 px at 1280 wide over
 * the hold, homing a little on her, a drift and never a wobble. (Review r11: Felix's point held dead level for 1.8 s, 16 at
 * 29.7-31.6; at half these, 1.2 cm and 0.04 rad, it didn't show at full size.) `&toyoff=pointhold` plays the frozen hold
 */
const POINT_LIVE = { from: 0.3, settle: 0.024, back: 0.008, tau: 0.35, yaw: 0.08, pitch: 0.024 };
/** a scripted point turns at most this far across the body from the front (rad) */
const POINT_ACROSS = 0.3;
/**
 * a scripted point at someone more than `across` rad past POINT_ACROSS is gestures.ts AIM_POINT (the chest turned to them,
 * the forearm and the index on a line through them; it was BIG_POINT, up and out to the hand's own side, which the user saw
 * point away from June, 16 at 30), jabbed out from the cock over `jab` of the gesture with an `over` overshoot, the
 * shoulders up `shrug`; seated, any scripted point leans the body in `lean` rad off the chair back
 */
const POINT_WARN = { across: 0.05, lean: 0.14, shrug: 0.35, jab: [0.02, 0.16] as const, over: 0.06 };
/** rub-eyes / facepalm: the hand rubs side to side (m at S 1.45, times over the gesture), the head dips into it (rad), the eyes shut */
/** the head's accents held off (RUB.hold) for an index at the temple: from `lead` s before its stroke lands to `after` s past its hold */
const TEMPLE_HOLD = { lead: 0.4, after: 0.35 };
/**
 * TEMPLE_POSED: an index at the temple ('Minds', acting.ts 'temple') is put at the POSED head's own temple once the face is
 * solved, not by the body's axes from a head estimate: the hand turned about the fingertip with the head's turn from the body
 * (at most `turnMax` rad), then moved so the tip sits on the cranium (rig.ts FACE.cranium, the QA's head) along `dir` (head
 * space: out to the hand's side, up, ahead) `gap` m (at S 1.45) off its surface, in `rounds` measured rounds; all by the
 * stroke's share at the temple (gestures.ts templeShare). On the way up and back down the wrist swings `arc` m out to that
 * side at mid-way (sin of the share), so the hand goes round the face, not across it; and every part of the hand is kept
 * `clear` m (at S 1.45) off the bare head (sculpt-face.ts headExact, the QA's lower face too), pushed out along its normal in
 * up to `clearRounds` rounds (on the way back down to the laptop, June's hand went 1.6 cm into her jaw). (By the body's
 * axes, a head turned on the look put the index on June's brow over her eye, 08 at 24.6, review r6; by a guess of the
 * head's turn, into her hair behind the temple and across her face on the way down, acting-temple-head.patch)
 */
const TEMPLE_POSED = { dir: [1, 0.12, 0.38] as const, gap: 0.012, turnMax: 1.0, rounds: 2, arc: 0.05, clear: 0.008, clearRounds: 3 };
/**
 * HEAD_CLEAR: a hand at the face in any other gesture (the brow rub, the facepalm: RUB) kept `clear` m (at S 1.45) off the
 * POSED bare head once the face is solved, as TEMPLE_POSED's is (in up to `rounds` rounds). (Placed from a head estimate by
 * the body's axes, Felix's rubbing fingers went 2.0 cm into his forehead in his OTS, 16 at 45.23, run 6's QA: where the eye
 * cheat at the real lens (CHEAT_REAL) and HEAD_LENS left his head square to the body, it had turned 8 deg off it before and
 * the hand had cleared by chance). `globalThis.__toyAB.headclear = false` switches it off
 */
const HEAD_CLEAR = { clear: 0.008, rounds: 6 };
/** TEMPLE_POSED: each face's bare head field (sculpt-face.ts headExact, head units), built once */
const TEMPLE_FIELD = new Map<CharId, (x: number, y: number, z: number) => number>();
/** look-dev: `&toytempleposed=0` (or globalThis.__toyAB.temple = false, read each pose) plays without TEMPLE_POSED (for A/B) */
const TEMPLE_POSED_ON = typeof location === 'undefined' || !location.search.includes('toytempleposed=0');
/** look-dev: switches read at pose time (globalThis.__toyAB), so one page can play both sides of an A/B */
const abOn = (k: string) => (globalThis as { __toyAB?: Record<string, boolean> }).__toyAB?.[k] !== false && !TOY_OFF.has(k);
/** look-dev: `&toyoff=key,key` switches those __toyAB keys off for a whole page (renders and stills, no rebuild) */
const TOY_OFF = new Set(typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toyoff') ?? '').split(',').filter(Boolean) : []);
const RUB = { side: 0.014, rubs: 3, dip: 0.09, shut: 0.95, up: 0.078, out: 0.03, fwd: 0.215, tip: 0.15, inOut: [0.36, 0.64] as const, mouth: 0.75, arc: 0.08, side2: 1.6, brow: { side: 0.095, up: -0.01, fwd: 0.03, back: 0.08 }, hold: 0.85 };

/**
 * CUES: what a stage direction says a character does, played as they arrive (critic r8: Ada stood frozen in the doorway, 19
 * at 60.56, where the direction has her "blinking at the light" and looking "from one of them to the other"). A direction
 * naming the character and matching `re` gives a gesture `name` from `lead` s before the end of their next walk (or `lead`
 * after the direction with no walk), for `dur` s; LOOK_FROM: one naming them and matching `re` sends their eyes to each of
 * the others in turn, the one who speaks next last, `hold` s each from `lead` s before they arrive
 */
const CUES: { re: RegExp; name: string; lead: number; dur: number }[] = [
  { re: /blinking at the light|rubs? (her|his) eyes?|sleepy|yawn/, name: 'rub-eyes', lead: 0.55, dur: 1.15 },
];
/** standing still after a walk, the weight settles onto one leg: the hips out over it (m at S 1.45), `delay` s after the walk
 *  ends, over `dur` s, let go of `out` s before the next walk (Ada stood square in the doorway, 19 at 60.56, critic r8); one
 *  standing from the scene's first frame settles `start` of it from then, toward the room's middle by how far the middle is to
 *  the side (all of it from `side` of the way round) */
const ARRIVE_SHIFT = { hip: 0.022, delay: 0.1, dur: 0.55, out: 0.3, start: 1.0, side: 0.35 };
const LOOK_FROM = { re: /from one (of them )?to the other|looks? (round|around) at (them|everyone)/, hold: 0.6, lead: 0.3 };

/** each character's resting disposition */
const BASE: Record<string, { lids: number; smile: number; worry: number }> = {
  june: { lids: -0.04, smile: 0, worry: 0.08 },
  felix: { lids: 0, smile: 0.12, worry: 0 },
  okafor: { lids: 0.12, smile: -0.08, worry: 0 },
  ada: { lids: 0.12, smile: 0.05, worry: 0 },
};

// ------------------------------------------------------------------ the performer
interface ActorPlan {
  id: CastId;
  c: ToyCharacter;
  mouth: MouthKey[];
  laughs: { t0: number; t1: number }[];
  hands: HandEvent[];
  leans: { t: number; v: number }[];
  /** @do X look <what> [secs]: when each look starts and ends */
  looks: { t0: number; t1: number; what: string }[];
  /** each of this actor's lines, and the talking hand's energy on it (as the Director's cue reckons it) */
  talk: { t0: number; t1: number; e: number }[];
  seed: number;
}

const HELD_BOTH = new Set(['box']);

/** someone working an opening by hand: the Blocking's prop change (its `since` is the hand on the handle) */
interface OpEvent {
  name: Opening;
  since: number;
  by: string;
  opening: boolean;
  /** the openness it goes to (0 shut … 1 open) */
  u: number;
}
/** an operation in progress for an actor at t */
interface OpNow {
  op: OpEvent;
  /** 0..1 how far the hand (or hip) is on it */
  w: number;
  handle: HandleWorld;
  /** the hand working it, or null for a hip bump (both hands full) */
  hand: 'L' | 'R' | null;
  /** a nudge with the back of a full hand (a leaf above the hips: the freezer), at `contact`, pushing along `push` */
  nudge?: boolean;
  /** how far the body has turned to it (0..1; the hand's weight `w` unless the turn needs longer: a nudge turns round first) */
  turn?: number;
  /** what the body turns to (world): fixed for the whole operation (the contact rides the swinging leaf) */
  aim?: THREE.Vector3;
  /** the leaf's contact point for a hip bump (world), and its push direction (the leaf's room-face normal, reversed) */
  contact?: THREE.Vector3;
  push?: THREE.Vector3;
}

/**
 * where someone stands to sit in a chair (or after getting up): just behind the hip point (+ = toward the table), the
 * backs of the legs near the front of the slid-out chair, the thighs well clear of the table's edge as the walk turns
 * in (the layout's seat front, 10 cm toward the table, put Felix's thighs into the top); the chair is slid out by then
 */
const SEAT_STAND = -0.04;
export function seatStand(seat: string): { x: number; z: number } {
  const S = SEATS[seat as 'chair-june'];
  return { x: S.hip[0] + Math.sin(S.yaw) * SEAT_STAND, z: S.hip[2] + Math.cos(S.yaw) * SEAT_STAND };
}
const isSeat = (m: string) => m === 'chair-june' || m === 'chair-felix';
/**
 * a walk between a chair and somewhere behind it goes round the chair's side, never through it (walkPath leaves the
 * walker's own chair out of its obstacles: it slides out as they stand, in as they go). In the chair's frame (along
 * its facing, and across it), from the standing spot: a step out sideways to `side` (m) past the chair's half-width,
 * then along its side to `back` (m) past the slid-out chair's back edge, then on; the side clear of the furniture (and
 * the walls) by `pad`, the shorter if both are. Only when the straight way runs within `pad` of the slid-out chair
 * beyond the first `skip` (m) out of it, and the far end is behind the chair rather than off to its side. The walk
 * takes shorter steps (`steps` of a stride: two turns close together in a few long strides crossed the legs). Arriving from
 * the side, the last leg comes in along the gap in front of the slid-out chair from `inSide` m out (`inBack` m further from the
 * table than the stand spot), the body turned to the seat's facing by `faceIn` of the walk before it (a side step along
 * the gap), its heading the chord over ±`headWin` m (the table's corner just before the gap spun the body 7 rad/s and her head
 * past head-whip's 9, 16 at 7.0, as she talked to Felix), the arms' swing cut by `swingCut` as it nears the gap and the hands
 * `armsOut` m out from the hips; only into `gapSeats` (Felix's fuller thighs met the table's top in the gap, 2.4 cm, 04 and 09 at
 * 1.94, 15 at 11.94: his chair keeps the straight way); the chair out `gapOut` m further for it (m), back in over
 * `gapBack` of the walk as they arrive.
 */
const CHAIR_ROUND = { inSide: 0.33, inBack: -0.08, faceIn: 0.12, headWin: 0.26, armsOut: 0.03, gapSeats: { 'chair-june': { inBack: -0.1, gapOut: 0.2 }, 'chair-felix': { inBack: -0.15, gapOut: 0.22 } } as Record<string, { inBack: number; gapOut: number }>, gapOut: 0.14, gapBack: [0.84, 0.99] as const, swingCut: 0.7, endSkip: 0.25, half: 0.24, side: 0.26, back: 0.16, pad: 0.17, skip: 0.2, clear: 0.85, slide: 0.28, steps: 0.6, aside: [0, 0.15, 0.3], hit: 0.1 };
/**
 * the shares of a walk round a chair (CHAIR_ROUND) at the end of the side step out of it (`first`) and at the start of
 * the side step into it (`last`), or null for a walk that doesn't go round: the chair slides in once the side step
 * has carried the walker `clear` of the way out (across `slide` of the walk), and out over the `slide` before the
 * step in (alongside it: in or out under them it ran through their legs)
 */
const roundShares = new Map<string, { first: number; last: number } | null>();
function chairRoundShares(from: string, to: string) {
  const key = `${from}>${to}`;
  if (!roundShares.has(key)) {
    let v: { first: number; last: number } | null = null;
    if (isSeat(from) || isSeat(to)) {
      const p = walkPathToy(from, to);
      if (p.length !== walkPath(from, to).length) {
        const L = Math.max(1e-3, pathLength(p));
        const d = (a: XZ, b: XZ) => Math.hypot(b[0] - a[0], b[1] - a[1]);
        v = { first: d(p[0], p[1]) / L, last: (L - d(p[p.length - 2], p[p.length - 1])) / L };
      }
    }
    roundShares.set(key, v);
  }
  return roundShares.get(key)!;
}
function roundChair(seat: string, far: XZ, leaving = false): XZ[] | null {
  const S = SEATS[seat as 'chair-june'];
  const c = S.chair;
  const fw: XZ = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const lat: XZ = [Math.cos(c.yaw), -Math.sin(c.yaw)];
  const W = (u: number, v: number): XZ => [c.x + fw[0] * u + lat[0] * v, c.z + fw[1] * u + lat[1] * v];
  const L = (p: XZ): XZ => [(p[0] - c.x) * fw[0] + (p[1] - c.z) * fw[1], (p[0] - c.x) * lat[0] + (p[1] - c.z) * lat[1]];
  const st = seatStand(seat);
  const s0: XZ = [st.x, st.z];
  const H = CHAIR_ROUND.half;
  // the slid-out chair in its own frame: from its back edge (slid out) to its front edge, across its width
  const u0 = -H - CHAIR_OUT, u1 = H;
  const nearChair = (a: XZ, b: XZ, pad: number = CHAIR_ROUND.pad) => {
    const A = L(a), B = L(b);
    const n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 0.02);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const u = A[0] + (B[0] - A[0]) * k, v = A[1] + (B[1] - A[1]) * k;
      if (Math.hypot(u - A[0], v - A[1]) < CHAIR_ROUND.skip && a === s0) continue;
      if (Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(-H - v, 0, v - H)) < pad) return true;
    }
    return false;
  };
  if (!nearChair(s0, far)) return null;
  // (a far end out to the side goes out past the chair's side on its own side only, round the other way it would be a long
  // way round, and the step out may go back along the chair as it goes, CHAIR_ROUND.aside (m), when the table's corner is
  // in the way of one straight out: straight there, the walk cut the slid-out chair's side and back, Felix's hips and shin
  // 7 cm through it as he went for the stove, 15 at 1.75 s)
  const sideFar = Math.abs(L(far)[1]) > H + CHAIR_ROUND.side + 0.1;
  // (and only one leaving the chair that would go through it, within CHAIR_ROUND.hit of the slid-out chair: one that only
  // passes near it, or comes to sit, goes its own way, as it always did)
  // (arriving from the side, a way that would go through it comes in along the gap between the slid-out chair's front and the
  // table's edge, at the stand spot's depth, from `inSide` m out (the gap is narrower than `pad`: no furniture check); straight
  // in, it cut the slid-out chair's front corner, June's legs through its seat and back, 01 at 36.95-37.20, critic r9's must-fix)
  const gs = CHAIR_ROUND.gapSeats[seat];
  if (sideFar && !leaving) return GAP_ON && gs && nearChair(s0, far, CHAIR_ROUND.hit) ? Object.assign([s0, W(L(s0)[0] + gs.inBack, Math.sign(L(far)[1]) * CHAIR_ROUND.inSide), far], { gap: true }) : null;
  if (sideFar && !nearChair(s0, far, CHAIR_ROUND.hit)) return null;
  const clear = (a: XZ, b: XZ) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02);
    for (let i = 0; i <= n; i++) {
      const p: XZ = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      // (not round the far end itself: that's a mark someone stands at, and the door's, beside the bench, failed every way
      // round, so Felix walked from the door straight through his chair, 10 at 47.6-48.0, keeper's own-chair QA)
      if (Math.hypot(p[0] - far[0], p[1] - far[1]) < CHAIR_ROUND.endSkip) continue;
      if (p[0] < ROOM.left + CHAIR_ROUND.pad || p[0] > ROOM.right - CHAIR_ROUND.pad || p[1] < ROOM.back + CHAIR_ROUND.pad || p[1] > ROOM.front - CHAIR_ROUND.pad) return false;
      for (const o of OBSTACLES) if (rectDistXZ(p, o.rect) < CHAIR_ROUND.pad) return false;
    }
    return true;
  };
  let best: XZ[] | null = null, bestL = Infinity;
  for (const [sg, back] of sideFar ? CHAIR_ROUND.aside.map((b) => [Math.sign(L(far)[1]), b]) : [[1, 0], [-1, 0]]) {
    const v = sg * (H + CHAIR_ROUND.side);
    const A = W(L(s0)[0] - back, v);
    const pts: XZ[] = [s0, A];
    // (round the back corner too when the far end is behind the chair)
    if (L(far)[0] < u0) pts.push(W(u0 - CHAIR_ROUND.back, v));
    pts.push(far);
    let ok = true;
    for (let i = 1; i < pts.length && ok; i++) ok = clear(pts[i - 1], pts[i]) && (i === 1 || !nearChair(pts[i - 1], pts[i]));
    if (!ok) continue;
    const len = pathLength(pts);
    if (len < bestL) (bestL = len), (best = pts);
  }
  return best;
}
/** the walks into a chair that come in along the gap in front of it (walkPathToy fills it; gait turns them to the seat first) */
const GAP_ARRIVALS = new Set<string>();
/** ?toygap=0: arrivals from the side go straight in, as before the gap (A/B) */
const GAP_ON = !(typeof location !== 'undefined' && location.search.includes('toygap=0'));
const rectDistXZ = (p: XZ, r: [number, number, number, number]) => Math.hypot(Math.max(r[0] - p[0], 0, p[0] - r[2]), Math.max(r[1] - p[1], 0, p[1] - r[3]));
/** a walk's path, its ends moved to the seat-standing spots when it starts or ends at a chair (round the chair when
 *  the other end is behind it) */
export function walkPathToy(from: string, to: string): XZ[] {
  const p = walkPath(from, to).map((q) => [q[0], q[1]] as XZ);
  if (isSeat(to)) {
    const s = seatStand(to);
    p[p.length - 1] = [s.x, s.z];
  }
  if (isSeat(from)) {
    const s = seatStand(from);
    p[0] = [s.x, s.z];
  }
  if (isSeat(from) && p.length >= 2) {
    const r = roundChair(from, p[1], true);
    if (r) return [...r, ...p.slice(2)];
  }
  if (isSeat(to) && p.length >= 2) {
    const r = roundChair(to, p[p.length - 2]);
    // (a way round the chair from behind ends with the same side step along the gap as one from the side: the chair out
    // further for it, the body turned first, the lead foot leading; at CHAIR_OUT Felix's shin went 4.8 cm into his chair
    // stepping in from the door, 10 at 47.8, and June's 4.5 cm from the lamp switch, 13 at 6.3)
    if (r && GAP_ON && CHAIR_ROUND.gapSeats[to] && !isSeat(from)) GAP_ARRIVALS.add(`${from}>${to}`);
    if (r) return [...p.slice(0, -2), ...r.reverse()];
  }
  return p;
}

/**
 * every actor's posture changes in a scene, from the Blocking (once per scene), at the Blocking's own times (its eased
 * progress inverted on a sample inside the change, SIT long): found on a 25 ms grid, a sit's end read up to 25 ms late,
 * and the chair (and the seated body with it) flicked in to the table and back out between the true end and the grid's,
 * 32 cm (13's June at 7.81 s)
 */
function scanPostures(scene: SceneInfo) {
  const out = new Map<string, { posture: string; t0: number; t1: number }[]>();
  // (t0: when the posture changed, on the grid; t1: when it settles, exact: the progress starts rising only once a walk to
  // the seat has arrived, so it's read from a sample where it's under way)
  const open = new Map<string, { posture: string; t0: number; t1: number }>();
  for (let t = 0; t <= scene.timing.duration + 0.05; t += 0.025) {
    const st = scene.blocking.at(t);
    for (const [id, a] of Object.entries(st.actors)) {
      if (!out.has(id)) out.set(id, []);
      const o = open.get(id);
      if (a.postureU < 1 && !o) open.set(id, { posture: a.posture, t0: t, t1: Infinity });
      const oo = open.get(id);
      if (oo && a.postureU > 0 && a.postureU < 1 && oo.t1 === Infinity) oo.t1 = t - easeInv(a.postureU) * SIT + SIT;
      if (a.postureU >= 1 && oo) {
        out.get(id)!.push({ posture: oo.posture, t0: oo.t0, t1: Math.min(oo.t1, t) });
        open.delete(id);
      }
    }
  }
  for (const [id, o] of open) out.get(id)!.push({ ...o, t1: Math.min(o.t1, scene.timing.duration) });
  return out;
}

/**
 * every actor's walks in a scene, [start, end] (once per scene), at the Blocking's own times (t − walkT·dur on a sample
 * inside the walk): found on a 25 ms grid, a walk's end read up to 25 ms late, and the arrival facing and the standing
 * feet switched over between the true end and the grid's (13's June turned between two sub-frames as she arrived)
 */
function scanWalks(scene: SceneInfo) {
  const out = new Map<string, { t0: number; t1: number; to: string }[]>();
  const open = new Map<string, { t0: number; t1: number; to: string }>();
  for (let t = 0; t <= scene.timing.duration + 0.05; t += 0.025) {
    const st = scene.blocking.at(t);
    for (const [id, a] of Object.entries(st.actors)) {
      if (!out.has(id)) out.set(id, []);
      const walking = a.walkT > 0 && a.walkT < 1 && a.u < 1;
      let o = open.get(id);
      const t0 = t - a.walkT * a.walkDur;
      // (a new walk taking over from one cut short ends the old where the new one starts)
      if (walking && o && (a.to !== o.to || Math.abs(t0 - o.t0) > 1e-3)) {
        out.get(id)!.push({ ...o, t1: Math.min(o.t1, t0) });
        open.delete(id);
        o = undefined;
      }
      if (walking && !o) open.set(id, { t0, t1: t0 + a.walkDur, to: a.to });
      if (!walking && o) {
        out.get(id)!.push({ t0: o.t0, t1: Math.min(o.t1, t), to: o.to });
        open.delete(id);
      }
    }
  }
  for (const [id, o] of open) out.get(id)!.push({ t0: o.t0, t1: Math.min(o.t1, scene.timing.duration), to: o.to });
  return out;
}

/** every hand-worked change of the door, the window and the freezer in a scene (once per scene) */
function scanOps(scene: SceneInfo): OpEvent[] {
  const out: OpEvent[] = [];
  const seen = new Set<string>();
  for (let t = 0; t <= scene.timing.duration + 0.05; t += 0.05) {
    const st = scene.blocking.at(t);
    for (const name of OPENING_NAMES) {
      const p = st.props[name];
      if (!p || !p.by) continue;
      const key = `${name}|${p.since}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const u = typeof p.value === 'number' ? p.value : valueOpen(name, p.value);
      out.push({ name, since: p.since, by: p.by, opening: u > 0, u });
    }
  }
  return out;
}
/** every hand-worked change of the lamp at its wall switch in a scene (once per scene) */
function scanSwitches(scene: SceneInfo): { since: number; by: string }[] {
  const out: { since: number; by: string }[] = [];
  const seen = new Set<number>();
  for (let t = 0; t <= scene.timing.duration + 0.05; t += 0.05) {
    const p = scene.blocking.at(t).props.lamp;
    if (!p || !p.by || p.since < 0 || seen.has(p.since)) continue;
    seen.add(p.since);
    out.push({ since: p.since, by: p.by });
  }
  return out;
}
type RestVariant = 'table' | 'tableB' | 'lap' | 'hunch' | 'clasp' | 'mug' | 'chin' | 'back';
/**
 * the seated rest poses each character leans toward (weights before the mood's), so June and Felix never sit alike: June
 * exhausted but precise, on her forearms, hunched over the table or a hand in her lap; Felix easy, leaning back or an arm
 * in his lap. 'table' and 'tableB' are the forearms on the table, one hand flat and the other on its side (B: the other
 * way round); 'lap' a forearm on the table and the near hand in the lap; 'hunch' on both forearms, leaning in, the
 * shoulders up; 'back' leaning back, the near hand at the edge and the far one in the lap. ('chin' is out: the toy's
 * short forearm can't reach the chin from the table, and the fist floated at the chest; 'clasp' and 'mug' as before)
 */
const REST_WEIGHTS: Record<string, Partial<Record<RestVariant, number>>> = {
  JUNE: { table: 1.0, tableB: 0.8, lap: 0.7, hunch: 0.9, back: 0.4 },
  FELIX: { table: 0.6, tableB: 0.6, lap: 1.0, hunch: 0.25, back: 1.0 },
  OKAFOR: { table: 1.0, tableB: 1.0, back: 0.6 },
  ADA: { table: 1.0, tableB: 1.0 },
};
const restWeights = (id: string): Record<RestVariant, number> => ({ table: 0, tableB: 0, lap: 0, hunch: 0, clasp: 0, mug: 0, chin: 0, back: 0, ...(REST_WEIGHTS[id] ?? REST_WEIGHTS.OKAFOR) });

// ------------------------------------------------------------------ the scene's scans (shared by the Performer and the pure estimates)
interface Scans {
  postures: Map<string, { posture: string; t0: number; t1: number }[]>;
  walks: Map<string, { t0: number; t1: number; to: string }[]>;
  /** @do gesture lean-in / sit-back (v ±1), and what ends one (v 0) */
  leans: Map<string, { t: number; v: number }[]>;
}
const SCANS = new WeakMap<SceneInfo, Scans>();
function scansOf(scene: SceneInfo): Scans {
  let s = SCANS.get(scene);
  if (s) return s;
  const leans = new Map<string, { t: number; v: number }[]>();
  for (const e of scene.timing.events) {
    if (e.kind !== 'do') continue;
    const [who, verb, a1] = e.text.trim().split(/\s+/);
    const l = leans.get(who) ?? leans.set(who, []).get(who)!;
    if (verb === 'gesture' && (a1 === 'lean-in' || a1 === 'sit-back')) l.push({ t: e.t, v: a1 === 'lean-in' ? 1 : -1 });
    else if (verb === 'gesture' || verb === 'sit' || verb === 'stand' || verb === 'go' || verb === 'exit') l.push({ t: e.t, v: 0 });
  }
  s = { postures: scanPostures(scene), walks: scanWalks(scene), leans };
  SCANS.set(scene, s);
  return s;
}
/** the persistent lean (lean-in / sit-back) at t, eased in and out (the Performer's leanAt) */
function leanOf(leans: { t: number; v: number }[], t: number) {
  let v = 0, t0 = -1e9;
  for (const l of leans) if (l.t <= t) {
    v = l.v;
    t0 = l.t;
  }
  if (v === 0) return 0;
  return v * ss(t0, t0 + 0.8, t) * (1 - ss(t0 + LEAN_HOLD, t0 + LEAN_HOLD + 1.2, t));
}
/** how much an actor is speaking around t (the Performer's speakingAt) */
function speakingPure(scene: SceneInfo, id: string, t: number) {
  let v = 0;
  for (const l of scene.timing.lines) if (l.speaker === id && t > l.t0 - 0.6 && t < l.t1 + 0.9) v = Math.max(v, ss(l.t0 - 0.5, l.t0 + 0.1, t) * (1 - ss(l.t1 + 0.1, l.t1 + 0.8, t)));
  return v;
}

/**
 * how far a chair is slid out at t (m), for the set (look.ts chairSlide) and the sitter's body alike: out as
 * its sitter arrives, out through the sit, then in with them once they've settled; out again before they
 * stand, out while they stand there, in behind them as they walk off
 */
/**
 * CHAIR_REST_OUT: the chairs (per scene) that wait pulled out at their gap width (CHAIR_OUT and the seat's `gapOut`) from the
 * scene's start until their sitter arrives, sits on them there and scoots in with them: a chair never slides on its own where
 * a shipped shot sees it (critic r15's must-fix, 01 at 36.95-37.12: it slid 0.52 m out and back 0.2 with June's hand nowhere
 * on it, too far and too fast for a hand to take, 3 m/s; seen in 14's wide at 15.6-16.3 and 04's and 09's at 1.4-2.1). The
 * scoot from there is `scoot` times as long
 */
const CHAIR_REST_OUT: Record<string, string[]> = { 'book-01': ['chair-june'], 'book-14': ['chair-june'], 'book-04': ['chair-felix'], 'book-09': ['chair-felix'] };
const CHAIR_REST_SCOOT = 1.4;
/** a CHAIR_REST_OUT chair's width out in this scene (m), or 0 */
const restOutOf = (scene: SceneInfo, seat: string) => (GAP_ON && CHAIR_REST_OUT[scene.id]?.includes(seat) ? CHAIR_OUT + (CHAIR_ROUND.gapSeats[seat]?.gapOut ?? 0) : 0);
/** the end of the first sit into `seat` in the scene (the Blocking's own), or Infinity */
const FIRST_SIT = new WeakMap<SceneInfo, Map<string, number>>();
function firstSitInto(scene: SceneInfo, seat: string) {
  let m = FIRST_SIT.get(scene);
  if (!m) FIRST_SIT.set(scene, (m = new Map()));
  if (!m.has(seat)) {
    let best = Infinity;
    for (const [id, spans] of scansOf(scene).postures)
      for (const sp of spans) if (sp.posture === 'sit' && sp.t1 > 0 && sp.t1 < best && scene.blocking.at(sp.t1).actors[id]?.to === seat) best = sp.t1;
    m.set(seat, best);
  }
  return m.get(seat)!;
}
export function chairOffsetAt(scene: SceneInfo, seat: string, t: number): number {
  const { postures } = scansOf(scene);
  const RO = restOutOf(scene, seat);
  for (const [id, spans] of postures) {
    const st0 = scene.blocking.at(t).actors[id];
    // (a walk queued but not started is still where it starts: standing up from the chair to walk off, `to` is the
    // walk's end through the whole stand, and the chair snapped home under her as she rose)
    const st = st0 && st0.walkT <= 0 && st0.u <= 0 && st0.from !== st0.to ? { ...st0, to: st0.from, u: 1, walkT: 1 } : st0;
    if (!st || (st.to !== seat && st.from !== seat)) continue;
    const walking = st.walkT > 0 && st.walkT < 1 && st.u < 1;
    // (a walk round the chair: in once the side step has cleared it, out while they come along its side)
    const rs = chairRoundShares(st.from, st.to);
    // (and coming in along the gap in front of it, out `gapOut` further for the side step, back in as they arrive, `gapBack`:
    // at CHAIR_OUT the gap was narrower than June, her thigh in the table's top or her seat in the chair's corner)
    if (walking && st.to === seat && RO) return RO;
    if (walking && st.to === seat && rs && GAP_ARRIVALS.has(`${st.from}>${st.to}`)) {
      const o = ss(rs.last - CHAIR_ROUND.slide, rs.last, st.u);
      return CHAIR_OUT * o + (CHAIR_ROUND.gapSeats[seat]?.gapOut ?? CHAIR_ROUND.gapOut) * Math.min(o, 1 - ss(CHAIR_ROUND.gapBack[0], CHAIR_ROUND.gapBack[1], st.u));
    }
    if (walking && st.to === seat) return CHAIR_OUT * (rs ? ss(rs.last - CHAIR_ROUND.slide, rs.last, st.u) : ss(0.55, 1, st.u));
    if (walking && st.from === seat) return CHAIR_OUT * (1 - (rs ? ss(rs.first * CHAIR_ROUND.clear, rs.first * CHAIR_ROUND.clear + CHAIR_ROUND.slide, st.u) : ss(0, 0.45, st.u)));
    if (st.to !== seat) continue;
    if (st.postureU < 1) return RO && st.posture === 'sit' ? RO : CHAIR_OUT;
    if (st.posture === 'stand') return CHAIR_OUT;
    // seated: in after the sit, out before the next stand
    const sat = [...spans].reverse().find((x) => x.posture === 'sit' && x.t1 <= t + 1e-6);
    const next = spans.find((x) => x.posture === 'stand' && x.t0 > t);
    const from = RO && sat ? RO : CHAIR_OUT;
    const inK = sat ? ss(sat.t1 + SCOOT.delay, sat.t1 + SCOOT.delay + scootDur(from), t) : 1;
    const outK = next ? ss(next.t0 - SCOOT.lead, next.t0 - 0.05, t) : 0;
    return Math.max(from * (1 - inK), CHAIR_OUT * outK);
  }
  return RO && t < firstSitInto(scene, seat) ? RO : 0;
}
/** a scoot in from `from` m out takes this long (s): SCOOT.dur from CHAIR_OUT, CHAIR_REST_SCOOT times it from further */
const scootDur = (from: number) => SCOOT.dur * (from > CHAIR_OUT + 1e-6 ? CHAIR_REST_SCOOT : 1);

/**
 * the rest-pose schedule: segments of 5–9 s, each with a variant chosen by the character's own leanings and the mood at
 * its start, never the variant someone else seated at the table is in then (built once per scene and actor)
 */
const REST_SCHED = new WeakMap<SceneInfo, Map<string, { ts: number[]; v: RestVariant[] }>>();
function restSchedule(scene: SceneInfo, id: string, seed: number, raw = false): { ts: number[]; v: RestVariant[] } {
  let m = REST_SCHED.get(scene);
  if (!m) REST_SCHED.set(scene, (m = new Map()));
  const got = m.get(raw ? id + ':raw' : id);
  if (got) return got;
  if (!raw) {
    // (TWIN_SUB: the schedule as picked, then this actor's forearm stretches against a later actor's, one of the two hunched,
    // sat back in place)
    const out = twinSub(scene, id, restSchedule(scene, id, seed, true));
    m.set(id, out);
    return out;
  }
  const H = (n: number) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  // (the other seated actors whose schedules this one keeps clear of: those whose names sort first, so it never loops)
  const others = scene.cast.filter((o) => o < id);
  const seatedAt = (o: string, t: number) => {
    const a = scene.blocking.at(t).actors[o];
    return !!a && a.posture === 'sit' && a.postureU >= 1 && (a.to === 'chair-june' || a.to === 'chair-felix');
  };
  const pick = (i: number, t0: number, avoid: RestVariant | null, also: RestVariant | null = null): RestVariant => {
    const cue = scene.director.actor(id, t0);
    const w = restWeights(id);
    if (cue.emotion === 'tired' || cue.emotion === 'sleepy') {
      w.hunch += 0.8;
      w.lap += 0.4;
    }
    if (cue.emotion === 'amused' || cue.emotion === 'happy') w.back += 1;
    if (cue.emotion === 'serious' || cue.emotion === 'worried') {
      w.table += 0.6;
      w.tableB += 0.6;
      w.hunch += 0.5;
    }
    const len = 5 + 4 * H(i + 11.3);
    // (whatever the others seated at the table are in at any point of this stretch, sampled every REST_TWIN_STEP: checked at
    // its start alone, Felix went onto his forearms at 34.3 while June's stretch from 30.8 had her on hers, both arms out on
    // the table together, 01 at 38.2-39 s)
    for (const o of others)
      for (let tt = t0 + 0.6; tt < t0 + len + 0.6; tt += REST_TWIN_STEP) {
        if (!seatedAt(o, tt)) continue;
        const theirs = restScheduleAt(scene, o, [...o].reduce((a, ch) => a + ch.charCodeAt(0), 0), tt, true).cur;
        w[theirs] = 0;
        // (and not the mirror of it: two people on their forearms read as one pose)
        if (theirs === 'table' || theirs === 'tableB') w.table = w.tableB = 0;
      }
    if (avoid) w[avoid] = 0;
    if (also) w[also] = 0;
    // (no hand in the lap while this actor takes something up, sets it down or hands it over: from the lap the hand had
    // half a second to cross the table's edge, and the top's push threw it 3 cm inside a frame, 01's Felix leaving the
    // glass at 97.1 s)
    if (scene.timing.events.some((e) => e.kind === 'do' && e.t > t0 - REST_LAP_CLEAR && e.t < t0 + len + REST_LAP_CLEAR && new RegExp(`^${id}\\s+(hold|drop|give)\\b`).test(e.text.trim()))) w.lap = w.back = 0;
    let tot = 0;
    for (const v of Object.values(w)) tot += v;
    if (tot <= 0) return 'table';
    let r = H(i * 3.1 + 0.7) * tot;
    for (const [k, v] of Object.entries(w) as [RestVariant, number][]) {
      r -= v;
      if (r <= 0 && v > 0) return k;
    }
    return 'table';
  };
  const ts: number[] = [];
  const vs: RestVariant[] = [];
  let t0 = -H(0.3) * 3;
  let cur = pick(0, 0, null);
  ts.push(t0);
  vs.push(cur);
  for (let i = 1; i < 400 && t0 < scene.timing.duration + 10; i++) {
    t0 += 5 + 4 * H(i - 1 + 11.3);
    cur = pick(i, t0, cur);
    ts.push(t0);
    vs.push(cur);
  }
  const out = { ts, v: vs };
  m.set(id + ':raw', out);
  return out;
}
/**
 * TWIN_SUB on a schedule as picked (`raw`): each stretch in a `fore` rest that spends `min` s or more (sampled every `step` s,
 * both seated) against a LATER actor's `fore` rest (their final schedule; theirs was picked against this one's raw), one of the
 * two hunched, sits back instead ('back', or 'lap' where the other is in 'back' in that stretch; left alone where they're in
 * both, where this actor has no 'back' or 'lap' to sit in, or where a take-up or put-down is near: REST_LAP_CLEAR). In place:
 * the stretches after it are as they were
 */
function twinSub(scene: SceneInfo, id: string, raw: { ts: number[]; v: RestVariant[] }): { ts: number[]; v: RestVariant[] } {
  const W = TWIN_SUB;
  const later = scene.cast.filter((o) => o > id);
  const wts = restWeights(id);
  const until = W.scenes.get(scene.id);
  if (until === undefined || !later.length || (wts.back <= 0 && wts.lap <= 0)) return raw;
  const seatedAt = (o: string, t: number) => {
    const a = scene.blocking.at(t).actors[o];
    return !!a && a.posture === 'sit' && a.postureU >= 1 && (a.to === 'chair-june' || a.to === 'chair-felix');
  };
  // (a prop held from the scene's start isn't a take-up)
  const lapBarred = (a: number, b: number) => scene.timing.events.some((e) => e.kind === 'do' && e.t > 0.05 && e.t > a - REST_LAP_CLEAR && e.t < b + REST_LAP_CLEAR && new RegExp(`^${id}\\s+(hold|drop|give)\\b`).test(e.text.trim()));
  const vs = [...raw.v];
  for (let i = 0; i < vs.length; i++) {
    if (!W.fore.has(vs[i]) || raw.ts[i] > until) continue;
    const a = Math.max(0, raw.ts[i]), b = Math.min(scene.timing.duration, i + 1 < raw.ts.length ? raw.ts[i + 1] : Infinity);
    if (b <= a || lapBarred(a, b)) continue;
    let n = 0;
    const theirsIn = new Set<RestVariant>();
    for (let tt = a + W.step / 2; tt < b; tt += W.step) {
      if (!seatedAt(id, tt)) continue;
      for (const o of later) {
        if (!seatedAt(o, tt)) continue;
        const theirs = restScheduleAt(scene, o, [...o].reduce((x, ch) => x + ch.charCodeAt(0), 0), tt).cur;
        theirsIn.add(theirs);
        if (W.fore.has(theirs) && (vs[i] === 'hunch' || theirs === 'hunch')) n += W.step;
      }
    }
    if (n < W.min) continue;
    const sub: RestVariant | null = !theirsIn.has('back') && wts.back > 0 ? 'back' : !theirsIn.has('lap') && wts.lap > 0 ? 'lap' : null;
    if (sub) vs[i] = sub;
  }
  return { ts: raw.ts, v: vs };
}
function restScheduleAt(scene: SceneInfo, id: string, seed: number, t: number, raw = false): { cur: RestVariant; prev: RestVariant; u: number; seg: number; segPrev: number } {
  const S = restSchedule(scene, id, seed, raw);
  const at = (tt: number) => {
    let i = 0;
    while (i + 1 < S.ts.length && S.ts[i + 1] <= tt) i++;
    const prev = i > 0 ? S.v[i - 1] : S.v[0];
    // (a hand between the lap and the table takes longer: over 1.1 s it crossed the edge at 1.2 m/s and the top's push
    // threw it 4 cm inside a frame, 16's June at 10.2 s)
    const dur = LAP_RESTS.has(prev) !== LAP_RESTS.has(S.v[i]) || (LAP_RESTS.has(prev) && prev !== S.v[i]) ? REST_SWITCH.lap : REST_SWITCH.base;
    return { cur: S.v[i], prev, u: minJerk((tt - S.ts[i]) / dur), seg: i, segPrev: Math.max(0, i - 1) };
  };
  // a hand-off scene ends in the pose the next opens in: the first pick of a calm (neutral) schedule
  const tH = scene.timing.duration - HANDOFF.blend;
  if (HANDOFF.scenes.has(scene.id) && t > tH) {
    const was = at(tH);
    const H = (n: number) => {
      const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const w = restWeights(id);
    let r = H(0.7) * Object.values(w).reduce((a, b) => a + b, 0);
    let first: RestVariant = 'table';
    for (const [k, v] of Object.entries(w) as [RestVariant, number][]) {
      r -= v;
      if (r <= 0 && v > 0) {
        first = k;
        break;
      }
    }
    return { cur: first, prev: was.u < 0.5 ? was.prev : was.cur, u: minJerk((t - tH) / HANDOFF.blend), seg: 999, segPrev: was.u < 0.5 ? was.segPrev : was.seg };
  }
  return at(t);
}



export class Performer {
  readonly plans = new Map<CastId, ActorPlan>();

  private readonly ops: OpEvent[];
  /** the lamp switched at the wall: when the hand is on the switch, and whose */
  private readonly switches: { since: number; by: string }[];
  /** each actor's walks (start, end, where to) */
  private readonly walks: Map<string, { t0: number; t1: number; to: string }[]>;
  /** each actor's posture changes: when a sit or a stand starts and ends (s) */
  private readonly postures: Map<string, { posture: string; t0: number; t1: number }[]>;

  /**
   * how far a chair is slid out at t (m), for the set (look.ts chairSlide) and the sitter's body alike: out as
   * its sitter arrives, out through the sit, then in with them once they've settled; out again before they
   * stand, out while they stand there, in behind them as they walk off
   */
  chairOffset(seat: string, t: number): number {
    return chairOffsetAt(this.scene, seat, t);
  }

  /**
   * the scoot (chair and sitter sliding in after the sit, or out before the stand) an actor seated at `seat` is in at
   * t: the chair offsets it runs between and how far through it is (raw time share), or null
   */
  private scootAt(id: CastId, seat: string, t: number): { from: number; to: number; r: number } | null {
    const spans = this.postures.get(id);
    if (!spans) return null;
    const sat = [...spans].reverse().find((x) => x.posture === 'sit' && x.t1 <= t + 1e-6);
    const next = spans.find((x) => x.posture === 'stand' && x.t0 > t);
    if (sat) {
      const t0 = sat.t1 + SCOOT.delay;
      const from = restOutOf(this.scene, seat) || CHAIR_OUT, dur = scootDur(from);
      if (t >= t0 && t <= t0 + dur) return { from, to: 0, r: (t - t0) / dur };
    }
    if (next) {
      const t0 = next.t0 - SCOOT.lead, t1 = next.t0 - 0.05;
      if (t >= t0 && t <= t1) return { from: this.chairOffset(seat, t0), to: CHAIR_OUT, r: (t - t0) / (t1 - t0) };
    }
    return null;
  }

  constructor(readonly scene: SceneInfo, chars: Map<CastId, ToyCharacter>) {
    const T = scene.timing;
    this.ops = scanOps(scene);
    this.switches = scanSwitches(scene);
    this.postures = scansOf(scene).postures;
    this.walks = scansOf(scene).walks;
    if (typeof location !== 'undefined' && location.search.includes('toycamdebug')) console.warn(`[toy-ops] ${JSON.stringify(this.ops)}`);
    for (const [id, c] of chars) {
      const mouth: MouthKey[] = [];
      const laughs: { t0: number; t1: number }[] = [];
      for (const l of T.lines) {
        if (l.speaker !== id) continue;
        const emph = new Set(l.emph.flatMap((e) => e.toLowerCase().split(/\s+/)).map((w) => w.replace(/[^a-z']/g, '')));
        if (l.chars && l.chars.text.length) mouth.push(...visemeTrack(l.chars.text, l.chars.t0, l.chars.t1, emph));
        else for (const w of l.words) mouth.push({ t: w.t0, v: 'A', w: 0.6 }, { t: w.t1, v: 'closed' });
        for (const tt of l.tagTimes ?? []) if (/laugh/.test(tt.tag)) laughs.push({ t0: tt.t0, t1: Math.max(tt.t1, tt.t0 + 0.9) });
        if (l.tags.some((g) => /laugh/.test(g)) && !(l.tagTimes ?? []).some((tt) => /laugh/.test(tt.tag))) laughs.push({ t0: l.t0, t1: l.t0 + 0.9 });
      }
      mouth.sort((a, b) => a.t - b.t);
      const hands: HandEvent[] = [];
      const leans: { t: number; v: number }[] = [];
      const looks: { t0: number; t1: number; what: string }[] = [];
      for (const e of T.events) {
        if (e.kind !== 'do') continue;
        const [who, verb, a1, a2] = e.text.trim().split(/\s+/);
        if (who !== id) continue;
        if (verb === 'hold' || verb === 'drop' || verb === 'give') {
          const explicit = a2 === 'L' || a2 === 'R' ? (a2 as 'L' | 'R') : null;
          let hand: 'L' | 'R' | 'B' = HELD_BOTH.has(a1) ? 'B' : (explicit ?? this.nearHand(id, c, a1, e.t));
          // a hand already holding something then, or named for another prop at the same moment, isn't free: the other
          // hand takes it (05: the spoon named into the left, the carton chosen by its side went to the left as well)
          if (verb === 'hold' && !explicit && hand !== 'B') {
            const busyAt = (s: 'L' | 'R') => {
              const held = new Map<string, string>();
              for (const h of hands) if (h.t <= e.t + 1e-6) h.verb === 'hold' ? held.set(h.prop, h.hand) : held.delete(h.prop);
              if ([...held.values()].some((x) => x === s || x === 'B')) return true;
              return T.events.some((x) => x.kind === 'do' && Math.abs(x.t - e.t) < 1e-3 && new RegExp(`^${id}\\s+hold\\s+(?!${a1}\\b)\\S+\\s+${s}\\b`).test(x.text.trim()));
            };
            if (busyAt(hand)) hand = hand === 'L' ? 'R' : 'L';
          }
          // a drop / give uses the hand that holds it
          const holdHand = verb === 'hold' ? hand : ([...hands].reverse().find((h) => h.prop === a1 && h.verb === 'hold')?.hand ?? hand);
          hands.push({ t: e.t, verb: verb as HandEvent['verb'], prop: a1, hand: holdHand, to: verb === 'give' ? a2 : undefined });
        }
        if (verb === 'look') looks.push({ t0: e.t, t1: e.t + (Number(a2) || 2), what: a1 });
        if (verb === 'gesture' && (a1 === 'lean-in' || a1 === 'sit-back')) leans.push({ t: e.t, v: a1 === 'lean-in' ? 1 : -1 });
        else if (verb === 'gesture' || verb === 'sit' || verb === 'stand' || verb === 'go' || verb === 'exit') leans.push({ t: e.t, v: 0 });
      }
      // props given to this actor
      for (const e of T.events) {
        if (e.kind !== 'do') continue;
        const [, verb, a1, a2] = e.text.trim().split(/\s+/);
        if (verb === 'give' && a2 === id) hands.push({ t: e.t, verb: 'hold', prop: a1, hand: HELD_BOTH.has(a1) ? 'B' : 'R' });
      }
      hands.sort((a, b) => a.t - b.t);
      const talk = T.lines.filter((l) => l.speaker === id).map((l) => ({ t0: l.t0, t1: l.t1, e: Math.min(1, 0.35 + 0.65 * (l.emph.length ? 1 : 0.4) * (l.tags.some((g) => /quiet|soft|barely|tired|sleep/.test(g)) ? 0.4 : 1)) }));
      this.plans.set(id, { id, c, mouth, laughs, hands, leans, looks, talk, seed: [...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) });
    }
  }

  /**
   * the hand nearer a prop's spot at time t; for a prop held from the start, the hand on the side of where it
   * will be put down (so the put-down never reaches across the body), else the camera-side hand
   */
  private nearHand(id: CastId, c: ToyCharacter, prop: string, t: number): 'L' | 'R' {
    const st = this.scene.blocking.at(Math.max(t, 0.06)).actors[id];
    const where = this.place(st);
    const rest = (PROP_REST as Record<string, { pos: [number, number, number] }>)[prop];
    if (t < 0.05) {
      const drop = this.scene.timing.events.find((e) => e.kind === 'do' && e.t > t && new RegExp(`^${id}\\s+drop\\s+${prop}\\b`).test(e.text.trim()));
      if (drop) {
        const at = this.scene.blocking.at(drop.t).actors[id];
        const spot = propMatrix(prop, at?.to);
        if (spot) {
          const p = new THREE.Vector3().setFromMatrixPosition(spot);
          const w2 = at ? this.place(at) : where;
          return V(p.x - w2.x, 0, p.z - w2.z).dot(leftOf(w2.yaw)) >= 0 ? 'L' : 'R';
        }
      }
      // no put-down in this scene: the side its resting spot is on (so a scene that runs on into the next holds
      // it the same way the next one does), else the camera side
      if (rest) return V(rest.pos[0] - where.x, 0, rest.pos[2] - where.z).dot(leftOf(where.yaw)) >= 0 ? 'L' : 'R';
      return leftOf(where.yaw).z > 0 ? 'L' : 'R';
    }
    if (!rest) return leftOf(where.yaw).z > 0 ? 'L' : 'R';
    const toProp = V(rest.pos[0] - where.x, 0, rest.pos[2] - where.z);
    void c;
    return toProp.dot(leftOf(where.yaw)) >= 0 ? 'L' : 'R';
  }

  /**
   * an actor's approximate head position at time t straight from the Blocking (no posing): for choosing
   * cameras ahead of time (a shot is chosen once for its whole length). null when offstage.
   */
  approxHeadAt(id: CastId, t: number): THREE.Vector3 | null {
    const plan = this.plans.get(id);
    const st = this.scene.blocking.at(t).actors[id];
    if (!plan || !st || !(st.present || st.u < 1)) return null;
    const c = plan.c;
    const D = c.dims;
    const up = D.head + 0.13 * c.S;
    if (st.walkT < 1 && st.u < 1) {
      const fromMark = this.walkFrom(id, st, t);
      const path = smoothPath(walkPathToy(fromMark, st.to));
      const a = along(path, st.u * pathLength(path));
      return V(a.x, D.hip * 0.97 + up, a.z);
    }
    const at = this.place(st);
    const sitU = st.posture === 'sit' ? st.postureU : 1 - st.postureU;
    if (at.seat && sitU > 0.5) return V(at.seat.hip[0], at.seat.hip[1] + seatLift(c) + up * 0.97, at.seat.hip[2]).addScaledVector(fwdOf(at.seat.yaw), 0.06);
    return V(at.x, D.hip * 0.985 + up, at.z);
  }

  /** where an actor is (settled), and the facing there */
  place(st: ActorState): { x: number; z: number; yaw: number; seat?: (typeof SEATS)['chair-june'] } {
    const m = st.to;
    if (m === 'chair-june' || m === 'chair-felix') {
      const S = SEATS[m];
      const sp = seatStand(m);
      return { x: sp.x, z: sp.z, yaw: S.yaw, seat: S };
    }
    // (the actor's own spot at a shared mark, set-layout MARK_ACTOR: Felix's at the table)
    const p = markSpot(m, this.slotOf(st), st.id);
    return { x: p.x, z: p.z, yaw: p.yaw };
  }
  private slotOf(st: ActorState) {
    // a second person at a shared mark takes slot 1: first come, first served (the one whose walk there started earlier,
    // or who was placed there; ties by name). Ranked by name, June at the window was bumped the moment Felix set off
    let n = 0;
    const t = this.lastState?.t ?? 0;
    const mine = this.arrivalAt(st.id, st.to, t);
    for (const [oid, o] of this.lastState?.actors ? Object.entries(this.lastState.actors) : []) {
      if (oid === st.id || o.to !== st.to || !(o.present || o.u < 1)) continue;
      const theirs = this.arrivalAt(oid, st.to, t);
      // (a tie, both placed there at once, as a side question seeds its scene: the one the script put there first)
      const tie = Math.abs(theirs - mine) < 1e-6;
      const sa = tie ? this.claimSrc(oid, st.to, t) : 0, sb = tie ? this.claimSrc(st.id, st.to, t) : 0;
      if (theirs < mine - 1e-6 || (tie && (sa < sb || (sa === sb && oid < st.id)))) n++;
    }
    return n;
  }
  /** the script order (src) of the event that put an actor at a mark (its last `at` / `go` there by t), Infinity if none */
  private claimSrc(id: string, mark: string, t: number) {
    let src = Infinity;
    for (const e of this.scene.timing.events) {
      if (e.kind !== 'do' || e.t > t + 1e-6) continue;
      const [who, verb, a1] = e.text.trim().split(/\s+/);
      if (who === id && (verb === 'at' || verb === 'go') && a1 === mark) src = (e as { src?: number }).src ?? src;
    }
    return src;
  }
  /** when an actor's claim on a mark began: the start of its walk there, or the scene's start if it was placed there */
  private arrivalAt(id: string, mark: string, t: number) {
    const ws = this.walks.get(id) ?? [];
    let last = -1;
    for (const w of ws) if (w.t0 <= t + 1e-6 && w.to === mark) last = w.t0;
    return last;
  }
  private lastState: StageFrame['state'] | null = null;

  /** the hands busy with a prop this sub-frame, per actor */
  private busyHands = new Map<CastId, Set<'L' | 'R'>>();
  /** props in a hand this sub-frame: the holder and the wrist (for eye-lines to a held thing) */
  private heldBy = new Map<string, { c: ToyCharacter; hand: 'L' | 'R'; wrist: THREE.Vector3; h: PropHold }>();
  private bodies = new Map<CastId, BodyPose>();

  /** pose everyone for this sub-frame; returns the props' holds for the set */
  private lastFrame: StageFrame | null = null;

  private ctx: PerformCtx | null = null;

  /** (?toyposelog) each actor's wrists and pelvis after each stage of bodyFor */
  private traces = new Map<CastId, [string, number[], number[], number[], number][]>();
  private traceFor(id: CastId) {
    const tr: [string, number[], number[], number[], number][] = [];
    this.traces.set(id, tr);
    const r = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(4));
    return (stage: string, b: BodyPose) => tr.push([stage, r(b.arms.L.wrist), r(b.arms.R.wrist), r(b.pelvis), +(b.spine?.lean ?? 0).toFixed(4)]);
  }

  pose(f: StageFrame, ctx: PerformCtx): PropHold[] {
    this.lastState = f.state;
    this.lastFrame = f;
    this.ctx = ctx;
    this.heldBy.clear();
    this.bodies.clear();
    this.templeNow.clear();
    this.headNow.clear();
    this.reachLean.clear();
    this.phraseW.clear();
    const holds: PropHold[] = [];
    const bodies = new Map<CastId, { body: BodyPose; plan: ActorPlan; st: ActorState; cue: ActorCue }>();
    for (const [id, plan] of this.plans) {
      const st = f.state.actors[id];
      const cue = f.cues[id];
      plan.c.visible = !!st && (st.present || st.u < 1);
      if (!st || !plan.c.root.visible) continue;
      const body = this.bodyFor(plan, st, cue, f, ctx, holds);
      bodies.set(id, { body, plan, st, cue });
      this.bodies.set(id, body);
    }
    for (const h of holds) {
      const a = (h as PropHold & { _attach?: { c: ToyCharacter; hand: 'L' | 'R' } })._attach;
      if (a) {
        const b = [...bodies.values()].find((x) => x.plan.c === a.c);
        if (b) this.heldBy.set(h.prop, { c: a.c, hand: a.hand, wrist: b.body.arms[a.hand].wrist.clone(), h });
      }
    }
    // two passes: the first aims eye-lines at approximate heads, the second at the posed ones
    // (deterministic: nothing depends on the previous sub-frame's pose)
    for (let pass = 0; pass < 2; pass++) {
      for (const [, b] of bodies) {
        b.body.face = this.faceFor(b.plan, b.st, b.cue, f, ctx, b.body, pass === 1);
        b.plan.c.pose(b.body);
      }
    }
    const tr = (stage: string) => {
      if (POSE_LOG) for (const [id, b] of bodies) this.traces.get(id)?.push([stage, b.plan.c.jointWorld('handL').toArray(), b.plan.c.jointWorld('handR').toArray(), b.body.pelvis.toArray(), +(b.body.spine?.lean ?? 0).toFixed(4)]);
    };
    // (TEMPLE_POSED: an index at the temple put at the posed head's own temple)
    for (const [key, kT] of this.templeNow) {
      const [id, s] = key.split('|') as [CastId, 'L' | 'R'];
      const b = bodies.get(id);
      if (b) this.templeRound(b.plan.c, b.body, s, kT);
    }
    // (HEAD_CLEAR: a hand at the face kept off the posed head)
    for (const key of this.headNow) {
      const [id, s] = key.split('|') as [CastId, 'L' | 'R'];
      const b = bodies.get(id);
      if (b) this.clearOfHead(b.plan.c, b.body, s, HEAD_CLEAR.clear, HEAD_CLEAR.rounds);
    }
    tr('posed');
    // a free hand over the table rests ON it: measure the posed hand's lowest point and lift it clear
    // (three rounds: a hand at the edge, partly lifted and partly moved out, is cleared in the next)
    const [x0, z0, x1, z1] = TABLE.rect;
    for (let round = 0; round < 3; round++) for (const [id, b] of bodies) {
      let moved = false;
      for (const s of ['L', 'R'] as const) {
        // (a hand reaching for something on the table rests on the top too: the fingers closing on June's spoon dipped 1.5 cm in;
        // a busy hand takes it by liftK, eased: switched on as a hand came free after a put-down, it jumped 2-4 cm)
        const kB = this.liftK.get(`${id}|${s}`) ?? (this.busyHands.get(id)?.has(s) ? 0 : 1);
        if (kB <= 0) continue;
        const w = b.body.arms[s].wrist;
        if (w.x < x0 - 0.25 || w.x > x1 + 0.25 || w.z < z0 - 0.25 || w.z > z1 + 0.25) continue;
        // (each part of the hand by where it is, and the shorter way clear: up onto the top for a hand over it, or out past
        // the edge for one beside it whose fingers reach in under the top's level. Judged by the wrist alone and cut off at
        // 5 cm out or 15 cm up, a hand rising off the table dropped 7 cm between two sub-frames (13's June standing up);
        // lifted only, a hand hanging past the edge as Felix walked by hopped 10 cm (09 at 1.0 s))
        const pts = b.plan.c.handPoints(s);
        let push = tableClear(pts);
        // (PHRASE_TABLE: a gesture's hand over the top leaves it, and lands on it, on a soft corner)
        const wP = round === 0 && abOn('phrasetable') ? this.phraseW.get(`${id}|${s}`) ?? 0 : 0;
        const PT = PHRASE_TABLE, eg = PT.edge;
        const kE = abOn('phraseedge') ? ss(eg, eg + PT.edgeEase, Math.min(w.x - x0, x1 - w.x, w.z - z0, z1 - w.z)) : w.x > x0 + eg && w.x < x1 - eg && w.z > z0 + eg && w.z < z1 - eg ? 1 : 0;
        if (wP > 0 && kE > 0) {
          let low = Infinity;
          for (const p of pts) low = Math.min(low, p.y);
          const gap = TABLE.top + 0.003 - low, sE = PT.soft * (b.plan.c.S / 1.45) * ss(0, PT.on, wP);
          const lift = gap >= sE ? gap : gap <= -sE ? 0 : (gap + sE) ** 2 / (4 * sE);
          if (lift > push.y) push = V(push.x, push.y + (lift - push.y) * kE, push.z);
        }
        if (push.lengthSq() > 1e-10) {
          w.addScaledVector(push, kB);
          moved = true;
        }
      }
      if (moved) b.plan.c.pose(b.body);
    }
    tr('table');
    // a reach the arm falls short of on the rig (shoulderAt only estimates the shoulder: a lean bends the spine
    // higher up, so the hand stopped 8-25 cm short of a glass or a box's side): lean in further, measured on the
    // posed hand, up to the goal's cap, and pose again
    for (const [id, b] of bodies) {
      const goal = this.reachGoals.get(id);
      if (!goal || goal.cap <= 0) continue;
      const gapNow = () => {
        let gap = 0;
        for (const s of goal.hands) gap = Math.max(gap, new THREE.Vector3().setFromMatrixPosition(b.plan.c.handWorld(s)).distanceTo(b.body.arms[s].wrist));
        return gap;
      };
      const lean0 = b.body.spine?.lean ?? 0;
      const head0 = b.body.face.head ? { ...b.body.face.head } : null;
      const setLean = (l: number) => {
        b.body.spine = { ...b.body.spine, lean: l };
        // (REACH_FACE: the neck takes back its share of the pass's own extra lean, seated)
        if (head0 && abOn('reachface') && b.st.posture === 'sit') b.body.face = { ...b.body.face, head: { ...head0, pitch: (head0.pitch ?? 0) - REACH_FACE.k * Math.max(0, l - lean0) } };
        b.plan.c.pose(b.body);
      };
      let extra = 0;
      // (a withdraw: measured with the hands back where they let go)
      const keep = goal.at ? (['L', 'R'] as const).map((s) => [s, b.body.arms[s].wrist.clone(), b.body.arms[s].hand.clone()] as const) : null;
      if (goal.at) {
        for (const s of goal.hands) {
          const g = goal.at[s];
          if (!g) continue;
          b.body.arms[s].wrist.copy(g.wrist);
          b.body.arms[s].hand.copy(g.hand);
        }
        b.plan.c.pose(b.body);
      }
      // (Newton steps on the gap as the lean grows, its slope measured each time: a fixed gain leaned on even where
      // leaning in moved the hand no nearer (a target high or near the chest), up to the cap and off again, 2-5 cm
      // in a frame: June's box at 01's 28.2 and 28.65 s)
      // (no cut-off: a gap under 1 cm leaned nothing and just over it a full step, and the goal vanishing as the reach
      // ended dropped the lean at once: Felix's glass at 13's 66.85 s; the goal now fades with the reach's own envelope;
      // and eased in over the first REACH_GAP past it: a hard corner there started the lean at full rate)
      for (let it = 0; it < 3; it++) {
        const g0 = gapNow();
        const over = g0 - REACH_GAP;
        const want = over <= 0 ? 0 : over < REACH_GAP ? (over * over) / (2 * REACH_GAP) : over - REACH_GAP / 2;
        if (want <= 1e-5 || extra >= goal.cap - 1e-5) break;
        setLean(lean0 + extra + REACH_PROBE);
        const slope = (gapNow() - g0) / REACH_PROBE;
        const helps = ss(REACH_SLOPE[0], REACH_SLOPE[1], -slope);
        const add = Math.min(goal.cap - extra, helps > 0 ? (want / Math.max(-slope, REACH_SLOPE[0])) * helps : 0);
        extra += add;
        setLean(lean0 + extra);
        if (add <= 1e-5) break;
      }
      if (keep) {
        for (const [s, w, q] of keep) {
          b.body.arms[s].wrist.copy(w);
          b.body.arms[s].hand.copy(q);
        }
        setLean(lean0 + extra * (goal.scale ?? 1));
      }
    }
    tr('reach');
    // a forearm over the table lies ON it, never in it (a page or a cup held low rested the wrist 1 cm into the top
    // and the phone): its posed capsule, elbow to wrist, is lifted by the wrist until its underside clears the top
    for (const [, b] of bodies) {
      const c = b.plan.c;
      const d = DIMS[c.id];
      for (let it = 0; it < 2; it++) {
        let moved = false;
        for (const s of ['L', 'R'] as const) {
          const E = c.jointWorld(s === 'L' ? 'foreL' : 'foreR');
          const W = c.jointWorld(s === 'L' ? 'handL' : 'handR');
          let need = 0;
          for (let k = 0; k <= 4; k++) {
            const u = k / 4;
            const p = E.clone().lerp(W, u);
            // (eased in over the top's last FORE_EDGE in from its edge: lifted as soon as a point crossed it, the forearm
            // stepped 5 mm between two sub-frames, 11's Felix reaching for the phone at 43.83 s)
            const inside = Math.min(p.x - x0, x1 - p.x, p.z - z0, z1 - p.z);
            if (inside <= 0) continue;
            const r = ((d.upperR - 0.003) * (1 - u) + d.wristR * u) * c.S;
            const dip = (TABLE.top + FORE_CLEAR - (p.y - r)) * ss(0, FORE_EDGE, inside);
            // (lifting the wrist raises a point along the forearm by its share of the way from the elbow)
            if (dip > 0) need = Math.max(need, dip / Math.max(0.35, u));
          }
          if (need > 0) {
            b.body.arms[s].wrist.y += need;
            moved = true;
          }
        }
        if (!moved) break;
        c.pose(b.body);
      }
    }
    tr('fore');
    // (?toyposelog: every pose's joints in world space, and the wrists after each stage, for the sub-frame continuity probe)
    if (POSE_LOG) {
      const log = ((globalThis as { __toyPoseLog?: unknown[] }).__toyPoseLog ??= []);
      for (const [id, b] of bodies) log.push({ t: f.t, id, j: Object.fromEntries(BONES.map((n) => [n, b.plan.c.jointWorld(n).toArray().map((x) => +x.toFixed(4))])), hw: b.plan.c.headWorld().toArray().map((x) => +x.toFixed(4)), fw: b.plan.c.faceWorld().toArray().map((x) => +x.toFixed(4)), look: b.body.face.look?.toArray().map((x) => +x.toFixed(3)), hf: (b.plan.c.headGroup.updateWorldMatrix(true, false), V(0, 0, 1).transformDirection(b.plan.c.headGroup.matrixWorld).toArray().map((x) => +x.toFixed(4))), fh: b.body.face.head, lean: +(b.body.spine?.lean ?? 0).toFixed(4), sway: +(b.body.spine?.sway ?? 0).toFixed(4), twist: +(b.body.spine?.twist ?? 0).toFixed(4), lk: (() => { const tr = this.lookTrack(b.plan); const i = this.lookIndex(b.plan, f.t); return tr[i] ? `${tr[i].name}@${tr[i].t.toFixed(2)}` : ''; })(), pelvis: b.body.pelvis.toArray().map((x) => +x.toFixed(4)), yaw: +b.body.yaw.toFixed(4), poles: { L: b.body.arms.L.pole?.toArray().map((x) => +x.toFixed(3)), R: b.body.arms.R.pole?.toArray().map((x) => +x.toFixed(3)) }, stages: this.traces.get(id) ?? [] });
      this.traces.clear();
    }
    return holds.map((h) => this.resolveHold(h, ctx));
  }

  private resolveHold(h: PropHold, ctx: PerformCtx): PropHold {
    const p = (h as PropHold & { _attach?: { c: ToyCharacter; hand: 'L' | 'R'; grip: GripKind; used?: THREE.Matrix4; setGrip?: THREE.Matrix4 | null; take?: { rest: THREE.Matrix4; k: number } } })._attach;
    if (!p) return h;
    void ctx;
    // the set hangs the prop by ITS grip: obj = gripWorld · grip⁻¹; when this hand holds it by another
    // grip (a mirrored corner, the box's second side), hand the set the frame that lands it right
    let gw = p.c.gripWorld(p.hand, p.grip);
    if (p.used && p.setGrip) gw = gw.multiply(p.used.clone().invert()).multiply(p.setGrip);
    // (LETTER_GRIP: the hand has moved on the page to grip its edge, the page stays where the flat hold had it)
    const pt = h.prop === 'letter' ? this.pageTilt.get(p.c) : undefined;
    if (pt && pt.hand === p.hand) {
      const pos = V(), q = new THREE.Quaternion();
      p.c.handWorld(p.hand).decompose(pos, q, V());
      const H = new THREE.Matrix4().compose(pos, q, V(1, 1, 1));
      gw = H.clone().multiply(pt.rel).multiply(H.invert()).multiply(gw);
    }
    // (BOX_UNDER: the hand has moved under the box's base, the box stays where the side hold had it)
    const bt = h.prop === 'box' ? this.boxTilt.get(p.c)?.[p.hand] : undefined;
    if (bt) {
      const pos = V(), q = new THREE.Quaternion();
      p.c.handWorld(p.hand).decompose(pos, q, V());
      const H = new THREE.Matrix4().compose(pos, q, V(1, 1, 1));
      gw = H.clone().multiply(bt).multiply(H.invert()).multiply(gw);
    }
    // (just taken up: from where it lay into the hand, PICK_TAKE of the lift)
    if (p.take && p.setGrip && p.take.k < 1) {
      const held = gw.clone().multiply(p.setGrip.clone().invert());
      const d = p.take.rest.clone().multiply(held.clone().invert());
      const pos = V(), q = new THREE.Quaternion(), sc = V();
      d.decompose(pos, q, sc);
      const u = 1 - p.take.k;
      gw = new THREE.Matrix4().compose(pos.multiplyScalar(u), new THREE.Quaternion().slerp(q, u), V(1, 1, 1)).multiply(gw);
    }
    return { prop: h.prop, grip: gw, droppedAt: h.droppedAt };
  }

  // ---------------------------------------------------------------- the body
  private bodyFor(plan: ActorPlan, st0: ActorState, cue: ActorCue, f: StageFrame, ctx: PerformCtx, holds: PropHold[]): BodyPose {
    const c = plan.c;
    const t = f.t;
    // a walk the Blocking has queued but not started (waiting on a door, a busy hand) is still standing at its start
    const st: ActorState = st0.walkT <= 0 && st0.u <= 0 && st0.from !== st0.to ? { ...st0, to: st0.from, u: 1, walkT: 1 } : st0;
    const walking = st.walkT < 1 && st.u < 1;
    let body: BodyPose;
    const sitBlend = st.posture === 'sit' ? st.postureU : 1 - st.postureU; // 1 = seated
    // (STAND_ARMS: the standing habit in the hanging arms, eased out round each sit and stand)
    const hk = this.standHabitK(plan, t);
    const at = this.place(st);
    // (standing, the facing a walk due to set off sets off with, from 0.04 s before it, as the walk takes it: turning on to
    // its start, the body turned 0.22 rad between the last standing sample and the first walking one, the hands 4.4 cm, 14's
    // June at 14.79 s)
    const faceYaw = at.seat ? at.yaw : this.faceYawSmooth(plan.id, walking ? t : this.dueFaceT(plan.id, t), f);
    let opNow: OpNow | null = null;
    if (walking) {
      const fromMark = this.walkFrom(plan.id, st, t);
      const from = this.placeOf(fromMark, st);
      const raw = walkPathToy(fromMark, st.to);
      // (ends at the spot this actor takes there: a shared mark's slot)
      if (!isSeat(st.to)) {
        const end = this.place(st);
        raw[raw.length - 1] = [end.x, end.z];
      }
      if (!isSeat(fromMark)) raw[0] = [from.x, from.z];
      const path = smoothPath(raw);
      const L = Math.max(0.01, pathLength(path));
      // the walk turns out of the facing its feet held just before it (a @do face, a look), not the mark's default
      // (the walk's start as scanned, the same every frame: from t − walkT·dur it wobbled by a few ms across the start,
      // and the facing held there flipped 1.2 rad for two frames: 08's first walk jumped a foot 40 cm at 1.7 s)
      const wScan = (this.walks.get(plan.id) ?? []).find((x) => x.t0 <= t + 0.03 && t < x.t1 + 0.03);
      const tStart = wScan ? wScan.t0 - 0.04 : t - st.walkT * st.walkDur;
      // (the same moment the standing feet last stepped to, standFeet's tW − 0.04: the walk sets off from them)
      const stPrev = tStart - 0.02 > 0 ? this.scene.blocking.at(tStart - 0.02).actors[plan.id] : undefined;
      // (a walk queued behind a door's closing stands at its start meanwhile: that's where its feet are)
      const prevAt = stPrev && stPrev.walkT <= 0 && stPrev.u <= 0 && stPrev.from !== stPrev.to ? stPrev.from : stPrev?.to;
      const yawIn = stPrev && prevAt === fromMark && !(stPrev.walkT > 0 && stPrev.walkT < 1) && !isSeat(fromMark) ? this.faceYawSmooth(plan.id, tStart, f) : from.yaw;
      // (turning into the facing held on arrival: fixed for the whole walk, so a planted foot never turns under it)
      const yawOut = isSeat(st.to) ? faceYaw : this.arrivalYaw(plan.id, path, this.faceYawRaw(plan.id, wScan ? wScan.t1 : tStart + st.walkDur, f));
      // (CHAIR_ROUND.faceIn: coming in along the gap in front of a chair, the body is turned to the seat's facing before the
      // gap and side-steps along it; turned over the walk's last fifth as ever, she stepped knee-first at the table's edge, her
      // thigh 4 cm into its top, 16 at 7.3)
      const gapIn = isSeat(st.to) && GAP_ARRIVALS.has(`${fromMark}>${st.to}`) ? chairRoundShares(fromMark, st.to) : null;
      const turnOut = gapIn ? clamp(gapIn.last - CHAIR_ROUND.faceIn, 0.35, 0.78) : 0.78;
      // (the side step along the gap led by the foot on the side it goes to: led by the other, the closing step crossed in front
      // of it and the foot swung round, 8 cm in a frame, 14 at 16.1)
      const gp = gapIn ? path[path.length - 2] : null, ge = path[path.length - 1];
      const lead: 'L' | 'R' | undefined = gp ? ((ge[0] - gp[0]) * leftOf(yawOut).x + (ge[1] - gp[1]) * leftOf(yawOut).z > 0 ? 'L' : 'R') : undefined;
      const gOpt = gapIn ? { turnOut, hwin: CHAIR_ROUND.headWin, lead } : {};
      const g = gait(c, path, L, st.u * L, yawIn, yawOut, st.u, chairRoundShares(fromMark, st.to) ? CHAIR_ROUND.steps : 1, st.walkDur, gOpt);
      // (LAG.arms: the arms swing a little behind the legs, from the same walk as it was then)
      const stL = LAG.arms > 0 && t - LAG.arms > 0 ? this.scene.blocking.at(t - LAG.arms).actors[plan.id] : undefined;
      // (and catching up over the walk's last tenth, so they're still as it ends: lagged to the end, they were still swinging
      // when the walk handed over to the standing pose, 4.6 cm in 2 ms, 15's Felix at the stove at 2.6 s)
      const uL0 = stL && stL.to === st.to && stL.walkT > 0 ? stL.u : 0;
      // (and only once the walk is under way: from the first step, a hand swinging late swept through the clearance of June's
      // mug as she left the table, 6.8 m/s, 16 at 6.6 s)
      const uL = uL0 + (st.u - uL0) * Math.max(ss(0.9, 1, st.u), 1 - ss(0.3, 0.55, st.walkT));
      const gArms0 = LAG.arms > 0 ? { ...g, swing: gait(c, path, L, uL * L, yawIn, yawOut, uL, chairRoundShares(fromMark, st.to) ? CHAIR_ROUND.steps : 1, st.walkDur, gOpt).swing } : g;
      // (CHAIR_ROUND.swingCut: coming in along the gap in front of a chair, the arms barely swing: the hand swung over the table's
      // corner and the top's push threw the elbow 5 cm inside a frame, 01's June at 37.03)
      const rsIn = gapIn;
      const gArms = rsIn ? { ...gArms0, swing: gArms0.swing * (1 - CHAIR_ROUND.swingCut * ss(rsIn.last - 0.55, rsIn.last - 0.25, st.u)) } : gArms0;
      // (BOX_WALK: carrying the box the torso leans back against it and the shoulders turn less; WALK_BOB.twist the counter-turn)
      const boxK = this.heldIn(plan, t, 'R') === 'box' || this.heldIn(plan, t, 'L') === 'box' ? 1 : 0;
      body = { pelvis: g.pelvis, yaw: g.yaw, pitch: 0.02 + 0.02 * g.carry, spine: { lean: 0.02 + 0.03 * g.carry + BOX_WALK.lean * boxK * g.carry, twist: -g.swing * WALK_BOB.twist * (1 - (1 - BOX_WALK.twistK) * boxK), sway: -g.swing * WALK_BOB.roll }, feet: g.feet, arms: this.walkArms(c, gArms, hk), face: {}, step: { w: g.w, k: g.carry } };
      this.habitW.set(body, (1 - gArms.carry) * hk);
      // (CHAIR_ROUND.armsOut: turning in to the gap, the hands a little out from the hips: the body's turn there carried the
      // hanging forearm 1-1.4 cm into her hip, 14 at 15.79, 16 at 7.17)
      if (gapIn) {
        const kO = ss(gapIn.last - 0.55, gapIn.last - 0.25, st.u) * (1 - ss(0.85, 1, st.u));
        // (the hand on the side the step goes to further out, the other a little ahead: the two out alike hung mirrored, twin
        // hands for 1.2 s, 14 at 14.38-15.62, keeper)
        const ge2 = path[path.length - 1], gp2 = path[path.length - 2];
        // (by the seat's facing, fixed for the walk: by the turning body's, the side flipped mid-walk, the hand 4.5 cm in a frame)
        const toL = (ge2[0] - gp2[0]) * leftOf(yawOut).x + (ge2[1] - gp2[1]) * leftOf(yawOut).z > 0;
        for (const s of ['L', 'R'] as const) {
          const leadSide = (s === 'L') === toL;
          body.arms[s].wrist.addScaledVector(leftOf(g.yaw), (s === 'L' ? 1 : -1) * CHAIR_ROUND.armsOut * (leadSide ? 1.4 : 0.85) * kO * (c.S / 1.45));
          if (!leadSide) body.arms[s].wrist.addScaledVector(fwdOf(g.yaw), CHAIR_ROUND.armsOut * kO * (c.S / 1.45));
        }
      }
      // (the standing weight shift's slow sway carries on through the walk: it set off and arrived with a jump of up to 2 cm)
      this.weightShift(plan, body, t, 1);
      const dy = legReachY(c, body.pelvis, body.yaw, body.feet) - body.pelvis.y;
      if (dy < 0) {
        body.pelvis.y += dy;
        for (const s of ['L', 'R'] as const) body.arms[s].wrist.y += dy;
      }
      if (typeof location !== 'undefined' && location.search.includes('toywalkdebug')) console.warn(`[toy-walk] ${plan.id} t ${t.toFixed(3)} u ${st.u.toFixed(3)} yaw ${g.yaw.toFixed(2)} L ${g.feet.L.pos.x.toFixed(3)},${g.feet.L.pos.y.toFixed(3)},${g.feet.L.pos.z.toFixed(3)} ${g.feet.L.yaw.toFixed(2)} R ${g.feet.R.pos.x.toFixed(3)},${g.feet.R.pos.y.toFixed(3)},${g.feet.R.pos.z.toFixed(3)} ${g.feet.R.yaw.toFixed(2)}`);
    } else if (at.seat && (st.posture === 'sit' || st.postureU < 1)) {
      // the chair is slid out by o: the seat (and the seated body) with it
      const o = this.chairOffset(st.to, t);
      const sfw = fwdOf(at.seat.yaw);
      const seatO = { ...at.seat, hip: [at.seat.hip[0] - sfw.x * o, at.seat.hip[1], at.seat.hip[2] - sfw.z * o] as [number, number, number] };
      const seated = sitPose(c, seatO, TABLE, {}, { lean: 0.12 });
      const stand = standPose(c, at.x, at.z, at.seat.yaw, {}, hk);
      // scooting in or out while seated: the feet step after the body, one and then the other, lifted (never dragged)
      if (st.postureU >= 1 && st.posture === 'sit') {
        const sc = this.scootAt(plan.id, st.to, t);
        if (sc) {
          for (const fs of ['L', 'R'] as const) {
            // (the foot lifts first, travels while it's up, and sets down: never sliding along the floor)
            const raw = clamp((sc.r - (fs === 'L' ? 0 : 1 - SCOOT_STEP.share)) / SCOOT_STEP.share, 0, 1);
            const k = minJerk(clamp((raw - 0.2) / 0.6, 0, 1));
            const oF = sc.from + (sc.to - sc.from) * k;
            const seatF = { ...at.seat, hip: [at.seat.hip[0] - sfw.x * oF, at.seat.hip[1], at.seat.hip[2] - sfw.z * oF] as [number, number, number] };
            const f = sitPose(c, seatF, TABLE, {}, { lean: 0.12 }).feet[fs];
            seated.feet[fs] = { ...f, pos: f.pos.clone().addScaledVector(UP, Math.sin(Math.PI * raw) * SCOOT_STEP.lift * (c.S / 1.45)), pitch: (f.pitch ?? 0) + 0.2 * Math.sin(Math.PI * raw) };
          }
        }
      }
      // the sit itself on its own clock (SIT_PATH): the hips back, then down onto the seat, the torso leaning in first
      const linS = sitLin(st);
      const u = sitMixU(linS);
      body = mixPose(stand, seated, u);
      {
        const d = seated.pelvis.clone().sub(stand.pelvis);
        const kb = sitBackU(linS, st.posture === 'sit'), kd = sitDownU(linS, st.posture === 'sit');
        body.pelvis.copy(stand.pelvis).add(V(d.x * kb, d.y * kd, d.z * kb));
        // (sitting: the weight onto the chair side first, PRE_SIT, after the branches)
      }
      // the feet step (never slide) between the standing spot and under the table: early in the sit, while the
      // hips are still high (planted, the knees would rise into the table), and first thing when standing up
      if (st.postureU < 1) {
        const p = st.postureU;
        const down = st.posture === 'sit';
        // sitting: the feet step forward once the hips are on their way down and back (a knee lifted at the
        // table's edge would hit it); standing: they step back first, before the hips rise
        const x = (s: 'L' | 'R') => (down ? clamp((p - (s === 'L' ? 0.3 : 0.5)) / 0.45, 0, 1) : clamp((p - (s === 'R' ? 0 : 0.2)) / 0.45, 0, 1));
        for (const s of ['L', 'R'] as const) {
          const xs = x(s);
          // (SIT_FOOT: up first, along, then down; the way along on its own clock inside the lift's)
          const kh = minJerk(clamp((xs - SIT_FOOT.edge) / (1 - 2 * SIT_FOOT.edge), 0, 1));
          const kk = down ? kh : 1 - kh;
          const a = stand.feet[s], b = seated.feet[s];
          // (lifted by how far the step goes, SIT_FOOT: a 1 cm step lifted the foot 4-5 cm all the same, and the knee and the
          // cardigan's front over the thigh rose with it as a flat sheet while the hips were still high, 01's June at 38.05-38.25)
          const moving = ss(0, SIT_FOOT.up, xs) * (1 - ss(1 - SIT_FOOT.up, 1, xs)) * clamp(a.pos.distanceTo(b.pos) / (SIT_FOOT.full * (c.S / 1.45)), 0, 1);
          body.feet[s] = { pos: a.pos.clone().lerp(b.pos, kk).addScaledVector(UP, SIT_FOOT.lift * (c.S / 1.45) * moving), yaw: lerpAngle(a.yaw, b.yaw, kk), pitch: SIT_FOOT.pitch * moving };
        }
      }
      const dip = sitDip(linS, st.posture === 'sit');
      body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + SIT_PATH.lean * dip };
      // (SIT_SETTLE: the torso settles back after a sit, on SETTLE's spring; STAND_ANTIC: it leans back before a stand-up)
      {
        const spans = this.postures.get(plan.id) ?? [];
        // (from the seat's contact, SIT_PATH.down[1] of the sit)
        const contactOf = (x: { t1: number }) => x.t1 - SIT * (1 - SIT_PATH.down[1]);
        const sat = [...spans].reverse().find((x) => x.posture === 'sit' && contactOf(x) <= t);
        const next = spans.find((x) => x.posture === 'stand' && x.t0 > t - STAND_ANTIC.after);
        let add = 0;
        if (sat) {
          add += SIT_SETTLE.lean * settleBump(t - contactOf(sat));
          // (the hips squash as the seat takes the weight, and come back: SIT_PATH.squash)
          body.pelvis.y -= SIT_PATH.squash * (c.S / 1.45) * squashBump(t - contactOf(sat));
        }
        if (next && t > next.t0 - STAND_ANTIC.lead) {
          const k = (t - (next.t0 - STAND_ANTIC.lead)) / (STAND_ANTIC.lead + STAND_ANTIC.after);
          const b = k > 0 && k < 1 ? Math.sin(Math.PI * k) ** 2 : 0;
          add -= STAND_ANTIC.lean * b;
          const hd = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
          this.headAdd.set(body, { ...hd, pitch: hd.pitch + STAND_ANTIC.pitch * b });
        }
        if (add !== 0) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + add };
        // (SIT_SLUMP: settled into the seat, slumped a little and turned toward the other chair)
        const kS = sitSlumpK(spans, t);
        if (kS > 0) {
          const other = SEATS[st.to === 'chair-june' ? 'chair-felix' : 'chair-june'];
          const r = lerpAngle(0, Math.atan2(other.hip[0] - at.seat.hip[0], other.hip[2] - at.seat.hip[2]) - at.seat.yaw, 1);
          const tw = clamp(r * SIT_SLUMP.twist, -SIT_SLUMP.max, SIT_SLUMP.max);
          body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + SIT_SLUMP.lean * kS, twist: (body.spine?.twist ?? 0) + tw * kS };
          body.roll = (body.roll ?? 0) + Math.sign(tw) * SIT_SLUMP.roll * kS;
        }
      }
      body.pelvis.addScaledVector(fwdOf(at.seat.yaw), -0.04 * dip);
      // arms: off the table while moving, onto it as they settle
      // the arms between the table and the sides, on a path that never straddles the table's edge: up off the top, out
      // past the edge at that height, then down to hang (the reverse onto it). Blended straight, the hands swept down
      // through the edge, fingers into the top, and the table's lift threw them up and down again between two sub-frames
      // (13's June and Felix standing up); the hanging arms lean with the body only once it's on its way (leaning 0.2 at
      // u = 0 they jumped 7-9 cm forward as a sit began, and back as a stand-up handed over to a walk)
      // (paced by the sit's own clock, not its eased progress: through two eases the hands flew 10-13 m/s)
      // (until the arms' own path ends, not the body's: cut off as the eased sit passed 0.999 they were still 7 mm up on their
      // arc over the edge, and the hand dropped onto the top between two sub-frames, Felix in 04 at 2.96 s)
      const lin = st.posture === 'sit' ? easeInv(st.postureU) : 1 - easeInv(st.postureU);
      const bArms = clamp((lin - SIT_ARMS[0]) / (SIT_ARMS[1] - SIT_ARMS[0]), 0, 1);
      // (onto the table as the body is now, not as it will be seated: there the hands reached past the arm's length as the
      // body went back and down into the chair, and the elbow wobbled 5 cm between frames, Felix sitting in 10 at 48.87 s)
      if (u < 0.999 || bArms < 1) {
        // (to the rest each hand will take, as the body is now: not both onto the table first, SIT_HAND)
        const rb: BodyPose = { ...body, spine: { ...body.spine }, arms: { L: { ...body.arms.L, wrist: body.arms.L.wrist.clone() }, R: { ...body.arms.R, wrist: body.arms.R.wrist.clone() } } };
        this.restPose(plan, rb, t, seatO, o / CHAIR_OUT);
        this.headAdd.delete(rb);
        // (the hand that leads, by the rest it goes to, read once for the sit: by the two rests' heights frame by frame it
        // flipped as the body went down, both arms 25 cm inside a frame, 01's June at 38.17; sitting, the rest just after
        // the sit's end, standing up the one at its start)
        const span = (this.postures.get(plan.id) ?? []).find((x) => x.posture === st.posture && x.t0 <= t + 0.03 && t <= x.t1 + 1e-6);
        const sitting = st.posture === 'sit';
        const vEnd = this.restVariantAt(plan, span ? (sitting ? span.t1 + SIT_HAND.after : span.t0) : t).cur;
        const nearS: 'L' | 'R' = leftOf(body.yaw).z < 0 ? 'R' : 'L';
        const lead: 'L' | 'R' = vEnd === 'lap' ? (nearS === 'L' ? 'R' : 'L') : nearS;
        const hang = armsHanging(c, body.pelvis, body.yaw, 0.2 * ss(0, 0.35, u), hk);
        body.arms = sitting ? this.sitDownArms(c, hang, rb.arms, lin, body, lead, seatO) : this.sitArms(c, hang, rb.arms, bArms, body, lead);
        // (and within the arm's reach of the rig's own shoulder, softly: the table's spot was past it as the body went down
        // and back, and the straightened arm's elbow swung about)
        // (drawn within the arm's reach below, SIT_REACH, with the rest poses)
      }
      // settled: the listening/talking rest poses (mug, chin on hand, leaning back, hands clasped), drifting
      // (eased in over the sit's last REST_IN, out over the stand's first: it replaced the sitting arms at once as the sit
      // ended, the hand flying 20-30 cm between two sub-frames: 13's June at 7.67 s)
      const restK = ss(REST_IN, 1, u);
      // (SIT_REACH: the sitting arms drawn in on a copy, taken up as the hands set off for the table, not hanging, so a rest
      // pose that starts from the body's own arms ('table') draws them in once, not twice: drawn in twice, softly, the hands
      // stepped 1.6 cm as the sitting arms gave way, 14 at 17.2 s)
      const sitArmsIn = () => {
        const arms = { L: { ...body.arms.L, wrist: body.arms.L.wrist.clone() }, R: { ...body.arms.R, wrist: body.arms.R.wrist.clone() } };
        reachIn(c, { ...body, arms }, body.spine?.lean ?? 0, ss(0, 0.3, bArms));
        return arms;
      };
      if (restK >= 1) this.restPose(plan, body, t, seatO, o / CHAIR_OUT);
      else if (restK > 0) {
        const rest: BodyPose = { ...body, spine: { ...body.spine } };
        this.restPose(plan, rest, t, seatO, o / CHAIR_OUT);
        body.arms = lapMix(c, sitArmsIn(), rest.arms, restK);
        const l0 = body.spine?.lean ?? 0, t0 = body.spine?.twist ?? 0, s0 = body.spine?.sway ?? 0;
        body.spine = { ...body.spine, lean: l0 + ((rest.spine?.lean ?? 0) - l0) * restK, twist: t0 + ((rest.spine?.twist ?? 0) - t0) * restK, sway: s0 + ((rest.spine?.sway ?? 0) - s0) * restK };
        const h = this.headAdd.get(rest);
        if (h) this.headAdd.set(body, { yaw: h.yaw * restK, pitch: h.pitch * restK, roll: h.roll * restK });
      } else body.arms = sitArmsIn();
      // (standing up, the weight shift comes in as the hips leave the seat: it appeared at once as the stand ended)
      if (u < 1) this.weightShift(plan, body, t, 1 - u);
      if (u < 1) {
        const sl = this.standLean(plan, t) * (1 - u);
        if (sl !== 0) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + sl };
      }
      // (LOOK_HUNCH: curled over a thing in their own hand, the chest up first as they look up from it, the head past level)
      {
        const lh = this.lookHunch(plan, t);
        if (lh.k > 0) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + LOOK_HUNCH.lean * lh.k * u };
        if (lh.over !== 0) {
          const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
          this.headAdd.set(body, { ...h, pitch: h.pitch + lh.over * u });
        }
      }
      // the persistent lean (lean-in / sit-back), and anger's lean in (acting.ts affect)
      const lean = (this.leanAt(plan, t) + actingOf(this.scene).affect(plan.id, t).anger * AFFECT_FACE.anger.lean) * u;
      // (the line's posture, acting.ts POSTURE: the spine alone, never the sit-back's hands drawn to the table's edge, which
      // pulled a hand in the lap up into the top, 16's Felix at 55.2 s)
      // (READ_LEAN: reading a page, the reader is in over it, and straightens as the eyes come up to the other: the
      // reference's Felix leans to the letter, then sits up to her, beaming)
      const rdLean = READ_LEAN.on && this.heldBy.get('letter')?.c === c ? READ_LEAN.lean * this.readingAt(plan, t).read : 0;
      const pl = (actingOf(this.scene).posture(plan.id, t).lean + rdLean) * u;
      if (pl !== 0) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + pl };
      if (lean !== 0) applyLean(c, body, lean, seatO);
      if (lean < 0) {
        const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
        this.headAdd.set(body, { ...h, pitch: h.pitch - 0.24 * lean * HEAD_LEVEL });
      }
      // (TORSO, acting.ts: the speaker's held torso pose on each accented word, the hands on the table going with the shoulders;
      // critic r15: "every stressed word moves the chest or shoulders")
      {
        const tk0 = torsoAt(this.scene, plan.id, t);
        // (held off while a hand rubs the face: the head moving under the hand put it over the face, 16 at 46.1)
        const gR = this.gestureAt(plan, st, t);
        const kR = (gR && (gR.name === 'rub-eyes' || gR.name === 'facepalm') ? 1 - ss(0, 0.25, gR.u) * (1 - ss(0.75, 1, gR.u)) : 1) * (1 - this.chinW(plan, t));
        const tk = { lean: tk0.lean * kR, sway: tk0.sway * kR, twist: tk0.twist * kR, shL: tk0.shL * kR, shR: tk0.shR * kR };
        if (tk.lean !== 0 || tk.sway !== 0 || tk.twist !== 0 || tk.shL !== 0 || tk.shR !== 0) {
          const TS = TORSO_SEAT;
          const l0 = body.spine?.lean ?? 0;
          const dl = torsoLean(this.scene, plan.id, t, l0, u) * kR;
          const cw = this.cupRestHand.get(plan.id);
          const kH = (s: 'L' | 'R') => onTopW(body.arms[s].wrist) * (1 - (cw && cw.s === s ? cw.w : 0));
          if (dl !== 0) {
            const a0 = armsOnTable(c, body.pelvis, seatO.yaw, l0, TABLE), a1 = armsOnTable(c, body.pelvis, seatO.yaw, l0 + dl, TABLE);
            for (const s of ['L', 'R'] as const) {
              const on = kH(s);
              if (on <= 0) continue;
              body.arms[s].wrist.addScaledVector(a1[s].wrist.clone().sub(a0[s].wrist).setY(0), on * TS.slide);
              if (dl > 0) {
                const kE = on * ss(0, TS.elbow.full, dl);
                const want = leftOf(body.yaw).multiplyScalar((s === 'L' ? 1 : -1) * TS.elbow.out).add(V(0, TS.elbow.up, 0)).normalize();
                body.arms[s].pole = (body.arms[s].pole ?? V(0, -1, 0)).clone().normalize().lerp(want, kE);
              }
            }
          }
          // (the sideways lean mostly off with a forearm down on the table: leaning toward it, the shoulder took the upper arm
          // 1.5-2.3 cm into the top whatever the shrug, 01 at 100.4; TORSO_SEAT.planted)
          const dS = tk.sway * u * (1 - TS.planted * Math.max(kH('L'), kH('R')));
          const out = Math.abs(c.dims.shoulderY * Math.sin(dS) * TS.side);
          if (out > 0) for (const s of ['L', 'R'] as const) body.arms[s].wrist.addScaledVector(leftOf(body.yaw), (s === 'L' ? 1 : -1) * out * kH(s));
          // (the turn no further than `maxTwist` all told, a knee past it: on the rest's own turn, the word's carried Felix's
          // upper arm 4.2 cm into his chest at -0.37 rad, 09 at 3.8)
          const tw0 = body.spine?.twist ?? 0, tw1 = tw0 + tk.twist * u;
          const twist = Math.abs(tw1) > TS.maxTwist && Math.abs(tw1) > Math.abs(tw0) ? Math.sign(tw1) * (Math.max(TS.maxTwist, Math.abs(tw0)) + TS.knee * (Math.abs(tw1) - Math.max(TS.maxTwist, Math.abs(tw0)))) : tw1;
          body.spine = { ...body.spine, lean: l0 + dl, sway: (body.spine?.sway ?? 0) + dS, twist };
          body.arms.L.shrug = (body.arms.L.shrug ?? 0) + tk.shL * u;
          body.arms.R.shrug = (body.arms.R.shrug ?? 0) + tk.shR * u;
          if (dl !== 0) {
            const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
            this.headAdd.set(body, { ...h, pitch: h.pitch - dl * TS.head });
          }
        }
      }
      // (LISTEN_MOVE: the listener sits back into the chair, or comes in over the forearms, every few seconds)
      {
        const LM = LISTEN_MOVE;
        const l0 = body.spine?.lean ?? 0;
        // (none while a hand rests on its cup, CUP_REST: leaning back the arm ran out of reach of it; approxHeadPure doesn't know)
        const cw = this.cupRestHand.get(plan.id);
        const lmv = listenMoveLean(this.scene, plan.id, t, l0, u), kC = (1 - (cw?.w ?? 0)) * (1 - this.chinW(plan, t));
        const dl = lmv.dl * kC, fwd = lmv.fwd * kC;
        {
          if (dl !== 0 || fwd > 0) {
            const a0 = armsOnTable(c, body.pelvis, seatO.yaw, l0, TABLE), a1 = armsOnTable(c, body.pelvis, seatO.yaw, l0 + dl, TABLE);
            body.spine = { ...body.spine, lean: l0 + dl };
            for (const s of ['L', 'R'] as const) {
              const w = body.arms[s].wrist;
              const on = onTopW(w) * (1 - (cw && cw.s === s ? cw.w : 0));
              // (back: the hands slide back less than the shoulders, so the arms reach out to the table; in: the hands go apart,
              // the elbows out: in toward each other, a hand near his middle put Felix's upper arm 5-6 cm into his chest, 01 at 46.2)
              if (on > 0) {
                w.addScaledVector(a1[s].wrist.clone().sub(a0[s].wrist).setY(0), on * (dl < 0 ? LM.slideBack : LM.slideFwd));
                if (fwd > 0) w.addScaledVector(leftOf(seatO.yaw), (s === 'L' ? 1 : -1) * LM.fwdOut * (c.S / 1.45) * fwd * on);
              }
              body.arms[s].shrug = (body.arms[s].shrug ?? 0) + LM.fwdShrug * fwd;
            }
            const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
            this.headAdd.set(body, { ...h, pitch: h.pitch - dl * LM.head, roll: h.roll + (plan.seed % 2 ? 1 : -1) * LM.roll * Math.min(0, dl) / -LM.back });
          }
        }
      }
      // (SEAT_LIFE: seated, the torso never parks: a slow sideways lean, a forward drift, a turn, the shoulders unlevel, all
      // closed-form in t, a beat inside every second; critic r14: "the seated body doesn't act ... a rigid vertical block with
      // level shoulders", 01 listens 56.91-59.83, 19 dawn)
      {
        const L = SEAT_LIFE, ph = plan.seed * 0.37;
        const wv = (p: number, k: number) => Math.sin((2 * Math.PI * t) / p + ph * k);
        // (out round a take-up or put-down and while holding, eased, as REST_ATT is: off by the held hands' count, it switched
        // in one frame at a pickup, Felix 3.1 cm at 01 96.2 and 92.03)
        // (and less in a lap rest: the chest's sway carried the cardigan's front over June's hand in her lap, 19 at 61.9, 14 at 20.1)
        const rv = this.restVariantAt(plan, t);
        // (a hand going to or from the lap ('back' too) takes the cut over most of the change: June's upper arm went 4 cm into
        // her chest as her hand passed it on its way down with the sway at 0.15, 16 at 9.33)
        const lapK = 1 - SEAT_LIFE.lapCut * Math.min(1, (LAP_RESTS.has(rv.cur) ? 1 : 0) * ss(0, 0.3, rv.u) + (LAP_RESTS.has(rv.prev) ? 1 : 0) * (1 - ss(0.7, 1, rv.u)));
        const kL = u * restAttW(this.scene, plan.id, t) * lapK * (1 - this.chinW(plan, t));
        // (the held attitude fades with the waves while a hand holds something: kept, Felix's twisted torso put his upper arm
        // into the phone and the table top and his rubbing hand into his head, 01 92.38, 16 37.0 and 45.62)
        const kH = kL;
        if (kH > 0) {
          // (less hunched over the table: on her forearms at 0.36 rad, June's sway put her forearm into her mug, 16 at 43.75)
          const dS = L.sway * (0.7 * wv(L.periods[0], 1) + 0.3 * wv(L.periods[1], 2.3)) * kL * (1 - L.hunchCut * ss(L.hunch[0], L.hunch[1], body.spine?.lean ?? 0));
          // (a hand on the table slides out `slide` of the shoulders' sideways way, whichever way the body sways: planted, the
          // sway at 0.15 rad drove Felix's upper arm 4-5 cm into his chest, his hand near his middle, 01 at 43.0 and 46.75; with
          // the shoulders, his hand went further in as he swayed away from it; a hand resting on its cup stays on it)
          const lw = leftOf(body.yaw);
          const shx = c.dims.shoulderY * Math.sin(dS) * L.slide;
          const cw = this.cupRestHand.get(plan.id);
          for (const s of ['L', 'R'] as const) {
            const out = Math.abs(shx) * (1 - (cw && cw.s === s ? cw.w : 0));
            if (out > 0) body.arms[s].wrist.addScaledVector(lw, (s === 'L' ? 1 : -1) * out * onTopW(body.arms[s].wrist));
          }
          const hd = L.held[plan.id];
          body.spine = {
            ...body.spine,
            sway: (body.spine?.sway ?? 0) + dS + (hd?.sway ?? 0) * kH,
            // (back from the rest's lean only: forward too, June's forearms on the table went 1.5 cm into its top, 01 at 100.36)
            lean: (body.spine?.lean ?? 0) + L.lean * 0.5 * (wv(L.periods[2], 3.1) - 1) * kL + Math.min(0, hd?.lean ?? 0) * kH,
            twist: (body.spine?.twist ?? 0) + L.twist * wv(L.periods[3], 4.7) * kL + (hd?.twist ?? 0) * kH,
          };
          const sh = L.shrug * wv(L.periods[4], 5.9) * kL;
          body.arms.L.shrug = (body.arms.L.shrug ?? 0) + sh + (hd?.shrug ?? 0) * kH;
          body.arms.R.shrug = (body.arms.R.shrug ?? 0) - sh * 0.7 + (hd?.shrug ?? 0) * kH * 0.8;
        }
      }
    } else {
      // the feet keep their place while the body turns, and step to its facing now and then
      const standFeet = this.standFeet(plan, st, at, t, f);
      // (the hips never turn more than STAND_TURN.lead past the planted feet: on a big turn they wait for the steps, or the
      // thighs cross: 10's Felix turning from the door to June)
      const feetYaw = Math.atan2(Math.sin(standFeet.L.yaw) + Math.sin(standFeet.R.yaw), Math.cos(standFeet.L.yaw) + Math.cos(standFeet.R.yaw));
      const ahead = lerpAngle(0, faceYaw - feetYaw, 1);
      body = standPose(c, at.x, at.z, Math.abs(ahead) > STAND_TURN.lead ? feetYaw + Math.sign(ahead) * STAND_TURN.lead : faceYaw, {}, hk);
      body.feet = standFeet;
      // working the door / window / freezer: turn to it (a hand on the handle, or the hip into the leaf)
      opNow = this.operationAt(plan, f, body);
      // a hip check with a box in both hands: the box swings round away from the leaf, so the arm on the door's side
      // (its elbow out along the box's wall) isn't in the leaf's way as it shuts
      if (opNow && !opNow.hand && opNow.w > 0) {
        const tgt = opNow.contact ?? opNow.handle.pos;
        const sideL = V(tgt.x - at.x, 0, tgt.z - at.z).dot(leftOf(faceYaw)) > 0;
        this.bumps.set(plan.id, (sideL ? -1 : 1) * opNow.w);
      } else this.bumps.delete(plan.id);
      if (typeof location !== 'undefined' && location.search.includes('toyopdebug')) console.warn(`[toy-op] ${plan.id} t ${t.toFixed(2)} ${opNow ? `${opNow.op.name} since ${opNow.op.since.toFixed(2)} w ${opNow.w.toFixed(2)} hand ${opNow.hand} contact ${opNow.contact?.toArray().map((x) => x.toFixed(2))}` : 'none'} pelvis ${body.pelvis.toArray().map((x) => x.toFixed(2))} door ${openness(f.state, 'door').toFixed(2)}`);
      if (opNow) {
        const tgt = opNow.aim ?? opNow.contact ?? opNow.handle.pos;
        const want = Math.atan2(tgt.x - at.x, tgt.z - at.z);
        let yaw = faceYaw;
        // (the facing it turns to at full weight: the feet step round to it)
        let fullYaw = faceYaw;
        const tw = opNow.turn ?? opNow.w;
        if (opNow.hand) {
          // (a nudge has the door out to the hand's side; a hand on a handle stands with its own side a little toward it)
          const off = opNow.nudge ? NUDGE.side : 0.35;
          fullYaw = lerpAngle(faceYaw, want - (opNow.hand === 'L' ? off : -off), opNow.nudge ? 1 : 0.8);
          yaw = lerpAngle(faceYaw, fullYaw, tw);
        } else {
          // the hip toward the leaf: the body side-on to it
          const sideL = V(tgt.x - at.x, 0, tgt.z - at.z).dot(leftOf(faceYaw)) > 0;
          fullYaw = lerpAngle(faceYaw, want + (sideL ? -Math.PI / 2 : Math.PI / 2), BUMP.turn);
          yaw = lerpAngle(faceYaw, fullYaw, opNow.w);
        }
        body = standPose(c, at.x, at.z, yaw, {}, hk);
        // the feet stay planted through a small turn (the hips twist); through a big one they step round to the facing it
        // turns to, the one on the turn's side first, as the turn goes (each lifted before it travels)
        {
          const base = standFeet;
          const full = lerpAngle(0, fullYaw - faceYaw, 1);
          const stepTo = standPose(c, at.x, at.z, lerpAngle(faceYaw, fullYaw, clamp((Math.abs(full) - OP_STEP.from) / Math.max(1e-3, Math.abs(full)), 0, 1))).feet;
          const raw = Math.abs(full) > OP_STEP.from ? clamp((tw - 0.1) / 0.75, 0, 1) : 0;
          for (const s of ['L', 'R'] as const) {
            const lead = (s === 'L') === full > 0;
            const r = clamp((raw - (lead ? 0 : 0.4)) / 0.6, 0, 1);
            const kH = minJerk(clamp((r - 0.2) / 0.6, 0, 1));
            const to = stepTo[s];
            // (round the body's centre, on an arc)
            const rot = lerpAngle(0, to.yaw - base[s].yaw, 1);
            const p = base[s].pos.clone().sub(V(at.x, 0, at.z)).applyAxisAngle(UP, rot * kH).add(V(at.x, 0, at.z));
            body.feet[s] = { pos: p.addScaledVector(UP, Math.sin(Math.PI * r) * OP_STEP.lift * (c.S / 1.45)), yaw: lerpAngle(base[s].yaw, to.yaw, kH), pitch: 0.2 * Math.sin(Math.PI * r) };
          }
        }
        if (opNow.nudge && opNow.hand) {
          // the upper body sways away from the door (the head clear of the leaf as it swings past)
          const sg = opNow.hand === 'L' ? 1 : -1;
          body.spine = { ...body.spine, sway: (body.spine?.sway ?? 0) - NUDGE.away * sg * opNow.w };
        } else if (opNow.hand) {
          // lean toward a handle that's beyond easy reach
          const sg = opNow.hand === 'L' ? 1 : -1;
          const d = shoulderAt(c, body.pelvis, body.yaw, 0, sg).distanceTo(opNow.handle.pos) - (c.dims.upper + c.dims.fore) * 0.88;
          body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + clamp(d * 1.6, 0, 0.35) * opNow.w };
        } else if (opNow.contact && opNow.push) {
          // the hip travels to the leaf (feet planted), pushes, comes back
          const hip = c.dims.hipX * 2.6;
          const toC = opNow.contact.clone().sub(body.pelvis).setY(0);
          const dist = Math.max(0, toC.length() - hip);
          body.pelvis.addScaledVector(toC.normalize(), Math.min(BUMP.reach, dist) * opNow.w);
          body.pelvis.y -= 0.03 * opNow.w;
          // a hip check: the hip goes out to the leaf, the shoulders lean away from it (the box stays clear)
          const toLeft = V(opNow.contact.x - at.x, 0, opNow.contact.z - at.z).dot(leftOf(yaw)) > 0 ? 1 : -1;
          body.roll = (body.roll ?? 0) - 0.1 * opNow.w * toLeft;
          body.spine = { ...body.spine, sway: (body.spine?.sway ?? 0) + BUMP.sway * opNow.w * toLeft };
        }
      }
      if (opNow && typeof location !== 'undefined' && location.search.includes('toyopdebug')) console.warn(`[toy-opfeet] ${plan.id} t ${t.toFixed(3)} yaw ${body.yaw.toFixed(2)} face ${faceYaw.toFixed(2)} L ${body.feet.L.pos.toArray().map((x) => x.toFixed(3))} R ${body.feet.R.pos.toArray().map((x) => x.toFixed(3))}`);
      // weight shifts while standing: a slow hip sway
      this.weightShift(plan, body, t, 1);
      // (EXPRESS_STAND: the attitude in a standing body)
      {
        const sl = this.standLean(plan, t);
        if (sl !== 0) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + sl };
      }
      // (STRAPS: Ada standing in the doorway holds her backpack's straps and rocks from foot to foot)
      if (STRAPS.who.includes(plan.id)) {
        const ws = this.walks.get(plan.id) ?? [];
        let kS = 0;
        for (let i = 0; i < ws.length; i++) {
          const w = ws[i], nx = ws[i + 1];
          if (t < w.t1) continue;
          kS = Math.max(kS, ss(w.t1 + STRAPS.after, w.t1 + STRAPS.after + STRAPS.ease, t) * (nx ? 1 - ss(nx.t0 - STRAPS.before, nx.t0 - 0.1, t) : 1));
        }
        if (kS > 0 && !this.holdsAny(plan, t)) {
          const R = STRAPS.rock, S1 = c.S / 1.45;
          const lw = leftOf(body.yaw), fw = fwdOf(body.yaw);
          const ph = (2 * Math.PI * t) / R.period, hip = Math.sin(ph) * R.hip * S1 * kS;
          body.pelvis.addScaledVector(lw, hip);
          body.roll = (body.roll ?? 0) - hip * 2;
          body.spine = { ...body.spine, sway: (body.spine?.sway ?? 0) + Math.sin(ph) * R.sway * kS, twist: (body.spine?.twist ?? 0) + Math.sin((2 * Math.PI * t) / R.twistPeriod) * R.twist * kS };
          for (const s of ['L', 'R'] as const) {
            const sg = s === 'L' ? 1 : -1;
            const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
            const tw = Math.sin((2 * Math.PI * t) / R.twistPeriod) * R.twist * kS;
            const off = fw.clone().multiplyScalar(STRAPS.fwd * S1).addScaledVector(UP, -(STRAPS.down + (s === 'R' ? STRAPS.asym : 0)) * S1).addScaledVector(lw, -sg * STRAPS.in * S1).applyAxisAngle(UP, tw);
            const wrist = sh.clone().sub(body.pelvis).applyAxisAngle(UP, tw).add(body.pelvis).add(off).addScaledVector(lw, -Math.sin(ph) * R.sway * kS * c.dims.shoulderY);
            const out = lw.clone().multiplyScalar(sg);
            const hand = frameZY(UP.clone().multiplyScalar(0.9).addScaledVector(out, -0.25).addScaledVector(fw, 0.1), fw.clone().multiplyScalar(-1).addScaledVector(out, 0.25));
            const a = body.arms[s];
            a.wrist.lerp(wrist, kS);
            a.hand.slerp(hand, kS);
            a.fingers = mixFingers(a.fingers ?? HANDS.relaxed, STRAPS.fingers, kS);
            a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(out.clone().multiplyScalar(STRAPS.elbowOut).add(V(0, -1, 0)).addScaledVector(fw, -0.2), kS);
          }
        }
      }
      // (TORSO, standing: the speaker's held torso pose per accented word, the hanging hands carried with the shoulders)
      {
        const tk = torsoAt(this.scene, plan.id, t);
        const F = TORSO_STAND.fade;
        let kW = 1 - (opNow && !opNow.hand ? opNow.w : 0);
        for (const w of this.walks.get(plan.id) ?? []) if (t > w.t0 - F - 0.1 && t < w.t1 + F + 0.1) kW *= 1 - ss(w.t0 - F, w.t0, t) * (1 - ss(w.t1, w.t1 + F, t));
        for (const p of this.postures.get(plan.id) ?? []) if (t > p.t0 - F - 0.1 && t < p.t1 + F + 0.1) kW *= 1 - ss(p.t0 - F, p.t0, t) * (1 - ss(p.t1, p.t1 + F, t));
        if (kW > 0 && (tk.lean !== 0 || tk.sway !== 0 || tk.twist !== 0 || tk.shL !== 0 || tk.shR !== 0)) {
          const TS = TORSO_STAND;
          const l0 = body.spine?.lean ?? 0;
          const dl = tk.lean * TS.lean * kW, dS = tk.sway * TS.sway * kW, dT = tk.twist * TS.twist * kW;
          const lw = leftOf(body.yaw);
          for (const s of ['L', 'R'] as const) {
            if (opNow?.hand === s) continue;
            const sg = s === 'L' ? 1 : -1;
            const d = shoulderAt(c, body.pelvis, body.yaw, l0 + dl, sg).sub(shoulderAt(c, body.pelvis, body.yaw, l0, sg));
            const lat = lw.clone().multiplyScalar(sg * c.dims.shoulderX);
            d.add(lat.clone().applyAxisAngle(UP, dT).sub(lat)).addScaledVector(lw, -c.dims.shoulderY * Math.sin(dS));
            body.arms[s].wrist.add(d);
          }
          body.spine = { ...body.spine, lean: l0 + dl, sway: (body.spine?.sway ?? 0) + dS, twist: (body.spine?.twist ?? 0) + dT };
          body.arms.L.shrug = (body.arms.L.shrug ?? 0) + tk.shL * kW;
          body.arms.R.shrug = (body.arms.R.shrug ?? 0) + tk.shR * kW;
        }
      }
      // (KETTLE_LIFT: a full kettle hanging at the side, the body leans away from it, and the knees dip before the lift)
      {
        const kl = kettleLiftAt(plan.hands, t);
        if (kl) {
          const S1 = c.S / 1.45, sg = kl.s === 'L' ? 1 : -1;
          body.spine = { ...body.spine, sway: (body.spine?.sway ?? 0) + sg * KETTLE_LIFT.sway * (1 - minJerk(ss(KETTLE_LIFT.up[0], KETTLE_LIFT.up[1], kl.u))) };
          const x = (t - kl.t0) / 0.3;
          if (x > -1 && x < 1) body.pelvis.y -= KETTLE_LIFT.dip * S1 * 0.5 * (1 + Math.cos(Math.PI * x));
        }
      }
      // (KETTLE_TWIST: carrying the kettle by its top and setting it down, the shoulders turn to the master wide's lens so the
      // arm stands clear of her outline; critic r14: 14 at 0.60-1.68)
      if (ctx.side) {
        let kK = 0;
        // (gone by the release: still turned there, the kettle met its spot 3 cm off and jumped as it was let go, 14 at 1.20)
        for (const e of plan.hands) if (e.prop === 'kettle' && e.verb === 'drop') kK = Math.max(kK, 1 - ss(e.t + PUT.carry * 0.2, e.t + PUT.carry * 0.85, t));
        if (kK > 0 && plan.hands.some((e) => e.prop === 'kettle' && e.verb === 'hold' && e.t <= t + 0.05)) {
          const rel = lerpAngle(0, Math.atan2(ctx.side.x - body.pelvis.x, ctx.side.z - body.pelvis.z) - body.yaw, 1);
          body.spine = { ...body.spine, twist: (body.spine?.twist ?? 0) + Math.sign(rel) * Math.min(KETTLE_TWIST.max, Math.abs(rel) * KETTLE_TWIST.k) * kK };
        }
      }
    }
    if (!this.habitW.has(body)) this.habitW.set(body, hk);
    // (PRE_SIT: the sit's anticipation and its weight, over whichever branch posed the body: the walk's last steps, the sit)
    this.preSit(plan, body, st, t);
    const trace = POSE_LOG ? this.traceFor(plan.id) : null;
    trace?.('base', body);
    body.breath = BREATH_TALK.on ? this.breathAt(plan, t) : 0.5 + 0.5 * Math.sin((t + plan.seed) * Math.PI * 2 / 3.6);
    // talking hands, gestures and holds (in that order: a held prop overrides a beat)
    // (the words' gestures, acting.ts: a palm on "I", a hand toward "you", a count on "two"; the old one-shape talking beat is gone)
    this.actingHands(plan, body, t, f, sitBlend > 0.98 && !walking, sitBlend);
    // (the line's posture: the shoulders up or dropped, acting.ts POSTURE)
    {
      const sh = actingOf(this.scene).posture(plan.id, t).shrug;
      if (sh !== 0) for (const s of ['L', 'R'] as const) body.arms[s].shrug = (body.arms[s].shrug ?? 0) + sh;
    }
    const gst = this.gestureAt(plan, st, t);
    if (gst) this.gesture(plan, body, gst.name, gst.u, f, ctx, at, sitBlend > 0.98);
    trace?.('beats+gesture', body);
    this.elbowLifted.clear();
    const busy = this.handsAndProps(plan, body, st, t, ctx, holds, at, sitBlend > 0.98 && !walking);
    this.busyHands.set(plan.id, busy);
    trace?.('hands', body);
    if (opNow?.nudge && opNow.hand && opNow.contact && opNow.push) {
      // the back of the full hand against the door just above its bar, riding the push, then back to the hold
      const s = opNow.hand;
      const a = body.arms[s];
      const S1 = c.S / 1.45;
      const outN = opNow.push.clone().negate();
      const Y = opNow.push.clone();
      let hq: THREE.Quaternion;
      if (SPILLS.has(this.heldIn(plan, t, s) ?? '')) {
        // (turned only about the vertical, from how it holds it, so what it holds stays upright)
        const Yc = V(0, 1, 0).applyQuaternion(a.hand).setY(0).normalize();
        const ang = Math.atan2(Yc.x * Y.z - Yc.z * Y.x, Yc.x * Y.x + Yc.z * Y.z);
        hq = new THREE.Quaternion().setFromAxisAngle(UP, -ang).multiply(a.hand);
      } else hq = frameZY(UP.clone().addScaledVector(Y, -UP.dot(Y)).normalize(), Y);
      const Z = V(0, 0, 1).applyQuaternion(hq);
      const wrist = opNow.contact.clone().addScaledVector(outN, NUDGE.back * S1).addScaledVector(Z, -NUDGE.along * S1);
      const k = opNow.w;
      a.wrist.lerp(wrist, k);
      a.hand.slerp(hq, k);
      // the elbow out and down, away from the door
      a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(outN.clone().add(V(0, -1, 0)), k);
    } else if (opNow?.hand && !busy.has(opNow.hand)) {
      // the hand on the handle (the handle's grip frame, in hand-space axes), fingers round the bar
      const s = opNow.hand;
      const a = body.arms[s];
      const g = opNow.handle.grip;
      const pos = V(), q = new THREE.Quaternion(), sc = V();
      g.decompose(pos, q, sc);
      const wrist = pos.clone().sub(c.gripLocal(s, 'wrap').applyQuaternion(q));
      const k = opNow.w;
      a.wrist.lerp(wrist, k);
      a.hand.slerp(q, k);
      a.fingers = mixFingers(a.fingers ?? HANDS.rest, HANDS.wrap, k);
      a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(leftOf(body.yaw).multiplyScalar(s === 'L' ? 0.6 : -0.6).add(V(0, -1, 0)), k);
      busy.add(s);
    }
    trace?.('op', body);
    // the lamp switched at the wall: a fingertip on the rocker
    this.switchHand(plan, body, t, busy);
    trace?.('switch', body);
    // free hands never land on (or in) the glass, the mugs or the kettle standing on the table
    this.avoidTableProps(plan, body, f, busy);
    trace?.('avoid', body);
    // two free hands never meet: the hands (wrist to fingertips) keep a hand's width apart, pushed out sideways
    // (a drift, a beat or the rest pose's inward turn can bring the fingertips together)
    // (eased off as either hand reaches out for something and back on as it comes back, by how free each still is: off
    // the moment one was busy, the other jumped back 1 cm between two sub-frames, June's left hand in 09 at 28.03 s)
    const freeOf = (s: 'L' | 'R') => this.freeK.get(`${plan.id}|${s}`) ?? (busy.has(s) ? 0 : 1);
    const wApart = freeOf('L') * freeOf('R');
    if (wApart > 0) {
      const apart = HANDS_APART * (c.S / 1.45);
      const len = HAND_LEN * c.S * DIMS[c.id].hand;
      const pts = (s: 'L' | 'R') => {
        const a = body.arms[s];
        const Z = V(0, 0, 1).applyQuaternion(a.hand);
        return [0, 1, 2, 3, 4, 5, 6].map((k) => a.wrist.clone().addScaledVector(Z, (k / 6) * len));
      };
      let L = Infinity;
      for (const p of pts('L')) for (const q of pts('R')) L = Math.min(L, p.distanceTo(q));
      if (L < apart) {
        const lft = leftOf(body.yaw);
        body.arms.L.wrist.addScaledVector(lft, ((apart - L) / 2) * wApart);
        body.arms.R.wrist.addScaledVector(lft, (-(apart - L) / 2) * wApart);
      }
    }
    trace?.('apart', body);
    // a wrist that comes in front of the chest, inside the shoulder line, takes its elbow out to the side, so the
    // short upper arm swings clear of the wide chest instead of through it
    {
      const fw = fwdOf(body.yaw);
      const lft = leftOf(body.yaw);
      for (const s of ['L', 'R'] as const) {
        // (not for an elbow already lifted over something or held down for the microphone, by how far it is: skipped
        // outright, the elbow swung between the two as a mic hold came in, 7.5 cm, 09's June at 28.86 s)
        const lw = this.elbowLifted.get(s) ?? 0;
        if (lw >= 1) continue;
        const a = body.arms[s];
        const sg = s === 'L' ? 1 : -1;
        const rel = a.wrist.clone().sub(body.pelvis);
        const lat = rel.dot(lft) * sg;
        const k = clamp((c.dims.shoulderX * 0.95 - lat) / 0.16, 0, 1) * clamp(rel.dot(fw) / 0.1, 0, 1) * (1 - lw);
        if (k > 0) a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(sg * 1.3).add(V(0, -0.6, 0)).addScaledVector(fw, -0.25), 0.85 * k);
      }
    }
    // hands never sink into the table: a palm-down hand resting on it lies flatter, its fingertips on the wood
    // (a busy hand by freeK, eased: switched off as a hand took something up, its fingertips dropped and the table's lift
    // threw the hand up 3.5 cm, 11's Felix taking the phone)
    for (const s of ['L', 'R'] as const) {
      const a = body.arms[s];
      keepAboveTable(a.wrist, c);
      const free = this.freeK.get(`${plan.id}|${s}`) ?? (busy.has(s) ? 0 : 1);
      if (free <= 0) continue;
      const [x0, z0, x1, z1] = TABLE.rect;
      // (eased over the top's last 3 cm in, not switched at its edge: the fingers flattened between two sub-frames)
      const inside = Math.min(a.wrist.x - x0, x1 - a.wrist.x, a.wrist.z - z0, z1 - a.wrist.z);
      const palmDown = V(0, 1, 0).applyQuaternion(a.hand).y;
      const near = ss(0, 0.03, inside) * (1 - ss(0.03, 0.07, a.wrist.y - TABLE.top)) * ss(0.4, 0.8, palmDown);
      if (near > 0) a.fingers = mixFingers(a.fingers ?? HANDS.rest, TABLE_FINGERS, near * free);
    }
    trace?.('keep', body);
    return body;
  }

  /**
   * where a walk started: st.from, or (when the Blocking has already settled `from` to the destination,
   * as it does for `sit <mark>` walks) the mark the actor was at just before the walk began
   */
  private walkFrom(id: CastId, st: ActorState, t: number) {
    if (st.from !== st.to) return st.from;
    const t0 = t - st.walkT * st.walkDur - 0.02;
    return this.scene.blocking.at(Math.max(0, t0)).actors[id]?.to ?? st.from;
  }

  private placeOf(mark: string, st: ActorState) {
    return this.place({ ...st, to: mark });
  }

  /** an actor's Blocking state at t, a walk queued but not yet started read as standing where they are */
  private standingAt(id: CastId, t: number): ActorState | undefined {
    const st = this.scene.blocking.at(Math.max(0, Math.min(t, this.scene.timing.duration))).actors[id];
    return st && st.walkT <= 0 && st.u <= 0 && st.from !== st.to ? { ...st, to: st.from, u: 1, walkT: 1 } : st;
  }
  /** the facing at time t from the Blocking and the cues alone (others' heads from the Blocking): for smoothing */
  private faceYawAt(id: CastId, t: number, f: StageFrame) {
    const st = this.standingAt(id, t);
    if (!st) return 0;
    const at = this.place(st);
    if (at.seat) return at.yaw;
    // (at the wall switch the body faces it while the hand is on its way, on it and coming back: the head may turn to
    // whoever's talking, the body only after)
    if (this.switchNow(id, t)) return at.yaw;
    const point = (name: string) => (this.plans.has(name) ? this.approxHeadAt(name, t) : this.targetPoint(name, f, null));
    const tgt = st.face ? point(st.face) : null;
    if (tgt) return Math.atan2(tgt.x - at.x, tgt.z - at.z);
    const look = st.look ?? this.scene.director.actor(id, t).lookAt;
    const lp = look && look !== 'away' ? point(look) : null;
    if (lp) return at.yaw + lerpAngle(0, Math.atan2(lp.x - at.x, lp.z - at.z) - at.yaw, 1) * LOOK_FACE;
    return at.yaw;
  }
  /** the standing facing, eased: the mean over ±STAND_TURN.span s (a glance away and back no longer snaps the body) */
  /**
   * a walk that arrives facing well round from the way it came in (June from the door, turning to Felix at the table)
   * arrives turned only ARRIVE.max of the way: the rest of the turn is stood, the feet stepping round on the arc
   * (turning them the whole way over the last steps swung one leg across the other)
   */
  private arrivalYaw(id: CastId, path: XZ[], yawOut: number) {
    void id;
    if (path.length < 2) return yawOut;
    const a0 = path[path.length - 2], a1 = path[path.length - 1];
    const h = Math.atan2(a1[0] - a0[0], a1[1] - a0[1]);
    const d = lerpAngle(0, yawOut - h, 1);
    return Math.abs(d) <= ARRIVE.max ? yawOut : h + Math.sign(d) * ARRIVE.max;
  }
  /** the standing facing, eased in from a walk's arrival facing (arrivalYaw) over ARRIVE.ease after it ends */
  /** a standing actor's facing time: t, or held 0.04 s before a walk due to set off (where the walk's own facing is read) */
  private dueFaceT(id: CastId, t: number) {
    for (const w of this.walks.get(id) ?? []) if (w.t0 > t - STAND_TURN.due && w.t1 > t && t > w.t0 - 0.04) return w.t0 - 0.04;
    return t;
  }
  private faceYawSmooth(id: CastId, t: number, f: StageFrame) {
    const base = this.faceYawRaw(id, t, f);
    const ws = this.walks.get(id) ?? [];
    const w = ws.find((x) => x.t1 <= t + 1e-6 && t < x.t1 + ARRIVE.ease);
    if (!w) return base;
    const arr = this.arrivalFacing(id, w.t1, f);
    if (arr === null) return base;
    return lerpAngle(arr, base, minJerk(clamp((t - w.t1) / ARRIVE.ease, 0, 1)));
  }
  private arrivals = new Map<string, number | null>();
  /** the facing a walk ending at t1 arrives with (null: not a walk's end, or onto a seat) */
  private arrivalFacing(id: CastId, t1: number, f: StageFrame): number | null {
    const key = `${id}|${t1.toFixed(3)}`;
    if (this.arrivals.has(key)) return this.arrivals.get(key)!;
    let out: number | null = null;
    const st = this.scene.blocking.at(Math.max(0, t1 - 0.05)).actors[id];
    if (st && st.walkT > 0 && st.walkT < 1 && !isSeat(st.to)) {
      const fromMark = this.walkFrom(id, st, t1 - 0.05);
      const raw = walkPathToy(fromMark, st.to);
      const end = this.place(st);
      raw[raw.length - 1] = [end.x, end.z];
      if (!isSeat(fromMark)) {
        const from = this.placeOf(fromMark, st);
        raw[0] = [from.x, from.z];
      }
      const path = smoothPath(raw);
      const yawOut = this.faceYawRaw(id, t1, f);
      const arr = this.arrivalYaw(id, path, yawOut);
      out = Math.abs(lerpAngle(0, arr - yawOut, 1)) > 1e-3 ? arr : null;
    }
    this.arrivals.set(key, out);
    return out;
  }
  /**
   * (the facings are sampled on a grid fixed in the scene's time, every span/4 s, each weighted by a triangle round t
   * that slides with it: on a grid that moved with t, a facing that changes at once (a hand off the wall switch, a
   * look) came through the mean as nine steps, each turning the body up to 0.2 rad between two sub-frames)
   */
  private faceYawRaw(id: CastId, t: number, f: StageFrame) {
    const v = V();
    const h = STAND_TURN.span / 4, W = STAND_TURN.span + h;
    const now = this.standingAt(id, t);
    // (LAG.body: the window's middle a little behind t, so the body turns after its look)
    const tc = t - LAG.body;
    for (let i = Math.ceil((tc - W) / h); i * h < tc + W; i++) {
      const tk = i * h;
      const wt = W - Math.abs(tk - tc);
      if (wt <= 0) continue;
      const stk = this.standingAt(id, tk);
      // (only over the stretch spent standing here: never averaged into a walk or a seat)
      if (!stk || !now || stk.to !== now.to || (stk.walkT > 0 && stk.walkT < 1 && stk.u < 1) || stk.posture === 'sit') continue;
      v.add(fwdOf(this.faceYawAt(id, tk, f)).multiplyScalar(wt));
    }
    return v.lengthSq() > 1e-8 ? Math.atan2(v.x, v.z) : this.faceYawAt(id, t, f);
  }
  /**
   * a standing actor's feet: planted, stepping to the body's (eased) facing every STAND_TURN.q s, counted from when they
   * arrived, finishing before a walk sets off (so the walk starts from them), each foot lifted before it travels
   */
  private standFeet(plan: ActorPlan, st: ActorState, at: { x: number; z: number; yaw: number }, t: number, f: StageFrame) {
    const c = plan.c;
    const ws = this.walks.get(plan.id) ?? [];
    let tA = 0, tW = Infinity;
    for (const w of ws) {
      if (w.t1 <= t + 1e-6) tA = Math.max(tA, w.t1);
      // (a walk due but not yet begun is still the next one: its start as scanned lies up to a few ms before the Blocking's
      // first step, and there, taken for gone, the feet went back to the arrival's for a sample, 4.5 cm, 14's June at 14.79 s)
      if (w.t0 > t - STAND_TURN.due && w.t1 > t && w.t0 < tW) tW = w.t0;
    }
    const Q = STAND_TURN.q;
    const q = Math.floor((t - tA) / Q);
    const t0 = tA + q * Q;
    const t1 = Math.min(t0 + Q, tW);
    // (a stretch cut short by a walk ends on the facing held just before it sets off: the walk starts from there)
    const ya = this.faceYawSmooth(plan.id, t0, f), yb = this.faceYawSmooth(plan.id, t1 === tW ? tW - 0.04 : t1, f);
    const A = feetStanding(c, at.x, at.z, ya), B = feetStanding(c, at.x, at.z, yb);
    const turn = lerpAngle(0, yb - ya, 1);
    if (Math.abs(turn) < STAND_TURN.min) return A;
    // (a big turn takes its four half-steps over the whole stretch, not the last STAND_TURN.step of it: crammed in, the feet
    // flew round low and the QA read it as a slide)
    // (not the turn that finishes an arrival: that one's stood as before, ARRIVE: in two half-turns 01's June slid a foot)
    const big0 = Math.abs(turn) > STAND_TURN.big && t0 - tA > STAND_TURN.settled;
    // (and never begun before the stretch itself: one cut to 0.29 s by the next walk began its step 0.08 s before the arrival,
    // and the lead foot lifted 3.6 cm as she arrived, 14's June at 14.51 s)
    const win = Math.min(t1 - t0, big0 ? Math.max(STAND_TURN.step, t1 - t0 - 0.02) : STAND_TURN.step);
    const raw = win > 1e-4 ? clamp((t - (t1 - win)) / win, 0, 1) : 1;
    const out = { L: A.L, R: A.R };
    // (a big turn goes in two half-turns, the feet taking turns, one down before the other lifts: in one, the lead foot's
    // arc swept round into the other's: 10's Felix turning from the door to June crossed his feet)
    const big = big0;
    for (const s of ['L', 'R'] as const) {
      const lead = (s === 'L') === turn > 0;
      let r: number, kH: number;
      if (big) {
        const o = lead ? 0 : 0.25;
        const r1 = clamp((raw - o) / 0.25, 0, 1), r2 = clamp((raw - o - 0.5) / 0.25, 0, 1);
        r = r1 < 1 ? r1 : r2;
        kH = 0.5 * minJerk(clamp((r1 - 0.2) / 0.6, 0, 1)) + 0.5 * minJerk(clamp((r2 - 0.2) / 0.6, 0, 1));
      } else {
        r = clamp((raw - (lead ? 0 : 0.4)) / 0.6, 0, 1);
        kH = minJerk(clamp((r - 0.2) / 0.6, 0, 1));
      }
      // (round the body's centre, on an arc: the feet never cross through the middle on a big turn)
      const p = A[s].pos.clone().sub(V(at.x, 0, at.z)).applyAxisAngle(UP, turn * kH).add(V(at.x, 0, at.z));
      out[s] = { pos: p.addScaledVector(UP, Math.sin(Math.PI * r) * OP_STEP.lift * (c.S / 1.45)), yaw: lerpAngle(A[s].yaw, B[s].yaw, kH), pitch: 0.2 * Math.sin(Math.PI * r) };
    }
    return out;
  }

  /** extra head turn a body pose asks for (chin on hand tilts the head into the hand) */
  private headAdd = new WeakMap<BodyPose, { yaw: number; pitch: number; roll: number }>();

  /** how much this actor is speaking around t (eased in before a line, out after) */
  private speakingAt(id: CastId, t: number) {
    let v = 0;
    for (const l of this.scene.timing.lines) if (l.speaker === id && t > l.t0 - 0.6 && t < l.t1 + 0.9) v = Math.max(v, ss(l.t0 - 0.5, l.t0 + 0.1, t) * (1 - ss(l.t1 + 0.1, l.t1 + 0.8, t)));
    return v;
  }

  /** the rest-pose schedule: segments of 5–9 s, each with a variant chosen by the mood at its start */
  private restVariantAt(plan: ActorPlan, t: number): { cur: RestVariant; prev: RestVariant; u: number; seg: number; segPrev: number } {
    return restScheduleAt(this.scene, plan.id, plan.seed, t);
  }

  private mugFree(plan: ActorPlan) {
    const m = plan.c.id === 'june' ? 'mug2' : plan.c.id === 'felix' ? 'mug' : null;
    if (!m) return false;
    for (const p of this.plans.values()) if (p.hands.some((e) => e.prop === m)) return false;
    return true;
  }

  /** a seated actor's resting arms and torso for one variant (world) */
  private restArms(plan: ActorPlan, body: BodyPose, v: RestVariant, seat: { yaw: number; hip: [number, number, number] }, t: number, seg = -1) {
    const c = plan.c;
    const D = c.dims;
    const S = c.S / 1.45;
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const arms = { L: { ...body.arms.L, wrist: body.arms.L.wrist.clone(), hand: body.arms.L.hand.clone() }, R: { ...body.arms.R, wrist: body.arms.R.wrist.clone(), hand: body.arms.R.hand.clone() } };
    let lean = 0;
    const head = { yaw: 0, pitch: 0, roll: 0 };
    // the hand away from the camera side (chin, mug) keeps the face clear
    const far: 'L' | 'R' = lft.z < 0 ? 'L' : 'R';
    const near: 'L' | 'R' = far === 'L' ? 'R' : 'L';
    const sgOf = (s: 'L' | 'R') => (s === 'L' ? 1 : -1);
    switch (v) {
      case 'clasp': {
        // hands folded on the table: the forearms in a V (never crossed), the near hand resting on the back of
        // the far one (the toy's short arms can't fold across, and crossed sleeves would pass through each other)
        lean = 0.12;
        const a2 = armsOnTable(c, body.pelvis, body.yaw, (body.spine?.lean ?? 0) + lean, TABLE, 0.9, 0.95);
        const meet = a2.L.wrist.clone().lerp(a2.R.wrist, 0.5);
        for (const s of ['L', 'R'] as const) {
          const sg = sgOf(s);
          const top = s === near;
          arms[s].wrist.copy(meet).addScaledVector(lft, sg * CLASP.apart * S).addScaledVector(fw, (top ? 0.012 : -0.008) * S);
          arms[s].wrist.y = TABLE.top + (top ? CLASP.top : CLASP.under) * S;
          arms[s].hand = frameZY(lft.clone().multiplyScalar(-sg).addScaledVector(fw, 0.5).setY(top ? -0.16 : -0.03), UP);
          arms[s].fingers = top ? HANDS.rest : mixFingers(HANDS.flat, HANDS.rest, 0.5);
          arms[s].pole = a2[s].pole;
        }
        break;
      }
      case 'mug': {
        const ctx = this.ctx;
        const m = c.id === 'june' ? 'mug2' : 'mug';
        const rest = (PROP_REST as Record<string, { pos: [number, number, number]; yaw: number }>)[m];
        if (ctx && rest) {
          const g = ctx.grip(m) ?? new THREE.Matrix4();
          // the hand nearer the mug
          const toMug = V(rest.pos[0], 0, rest.pos[2]).sub(body.pelvis).setY(0);
          const s: 'L' | 'R' = toMug.dot(lft) >= 0 ? 'L' : 'R';
          const r = this.handForGrip(c, s, this.cupFromSide(restMatrix(m, rest.pos, rest.yaw), this.gripFor(ctx, m, s, false), body, s), m);
          arms[s].wrist.copy(r.wrist);
          arms[s].hand.copy(r.hand);
          arms[s].fingers = c.cupHold('cupM');
          void g;
        }
        lean = 0.06;
        break;
      }
      case 'chin': {
        const ch = this.chinArm(plan, body, far);
        arms[far] = { ...arms[far], ...ch.arm };
        lean = ch.lean;
        head.roll = ch.roll;
        head.pitch = ch.pitch;
        break;
      }
      case 'table':
      case 'tableB':
      case 'hunch': {
        // the forearms on the table, one hand flat and the other on its side (the little finger down, loosely curled), drawn
        // back a little: never the same shape twice. Hunched, leaning in on them with the shoulders up
        const R = REST_POSE[v === 'hunch' ? 'hunch' : 'table'];
        const P = REST_POSE.who[c.id] ?? REST_POSE.who.june;
        lean = R.lean;
        if (v === 'hunch') head.pitch = -lean * HEAD_LEVEL;
        const flatH: 'L' | 'R' = v === 'tableB' ? far : near;
        const sideH: 'L' | 'R' = flatH === 'L' ? 'R' : 'L';
        const l0 = (body.spine?.lean ?? 0) + lean;
        const aF = armsOnTable(c, body.pelvis, body.yaw, l0, TABLE, P.spread, P.inFlat)[flatH];
        const aS = armsOnTable(c, body.pelvis, body.yaw, l0, TABLE, P.spread, P.inSide)[sideH];
        arms[flatH] = { ...arms[flatH], wrist: aF.wrist.clone().addScaledVector(fw, P.fwdFlat * S), hand: aF.hand.clone(), fingers: aF.fingers, pole: aF.pole };
        const sgS = sgOf(sideH);
        const dirS = fw.clone().multiplyScalar(Math.cos(P.inSide)).addScaledVector(lft, -Math.sin(P.inSide) * sgS).normalize();
        const curl = actingOf(this.scene).listenCurl(plan.id, t);
        // (turned palm up, REST_POSE.sideUpturn: the back of the hand toward the table, its side's outer edge first; lowered, the table's clearing sets it on the top)
        // (REST_YIELD: less of it while the other hand plays a phrase of its own)
        const up = (REST_POSE.sideUpturn[c.id] ?? 0) * (animOn('restyield') ? 1 - REST_YIELD.k * this.otherPhraseW(plan, t, sideH) : 1);
        const yOn = lft.clone().multiplyScalar(sgS).addScaledVector(UP, 0.3);
        const yUp = UP.clone().multiplyScalar(-1).addScaledVector(lft, sgS * 0.35);
        const fSide = curl > 0 ? mixFingers(REST_POSE.sideFingers, LISTEN_CURL_FINGERS, curl) : REST_POSE.sideFingers;
        arms[sideH] = {
          ...arms[sideH],
          wrist: aS.wrist.clone().addScaledVector(fw, -(P.backSide + LISTEN_CURL_BACK * curl) * S).addScaledVector(UP, (REST_POSE.sideUp + REST_POSE.upLift * up) * S),
          hand: frameZY(dirS.clone().setY(-0.08), yOn.lerp(yUp, up).normalize()),
          fingers: up > 0 ? mixFingers(fSide, REST_POSE.upFingers, up) : fSide,
          pole: aS.pole,
        };
        // (REST_POSE.onArm: in 'table' the other hand lies across the flat arm's forearm, palm down, its fingers draped over it)
        const onA = v === 'table' ? (REST_POSE.onArm[c.id] ?? 0) : 0;
        if (onA > 0) {
          const OA = REST_POSE.onArmAt;
          const fDir = aF.hand.clone();
          const along = V(0, 0, 1).applyQuaternion(fDir).setY(0).normalize();
          // (a point on top of the flat arm's forearm, `back` of the forearm back from its wrist, `up` over the table)
          const on = arms[flatH].wrist.clone().addScaledVector(along, -D.fore * OA.back);
          on.y = TABLE.top + OA.up * S;
          // (the hand across it, its fingers toward the flat hand's side, the palm's middle over the point)
          const across = lft.clone().multiplyScalar(-sgOf(sideH)).addScaledVector(fw, OA.fwd).normalize();
          const handL = c.dims.hand * OA.palm;
          const wOn = on.clone().addScaledVector(across, -handL);
          const hOn = frameZY(across.clone().setY(-OA.droop), UP);
          arms[sideH] = {
            ...arms[sideH],
            wrist: arms[sideH].wrist.clone().lerp(wOn, onA),
            hand: arms[sideH].hand.clone().slerp(hOn, onA),
            fingers: mixFingers(arms[sideH].fingers ?? REST_POSE.sideFingers, OA.fingers, onA),
          };
        }
        if (R.shrug) for (const sd of ['L', 'R'] as const) arms[sd].shrug = R.shrug;
        break;
      }
      case 'lap': {
        // a forearm on the table, the near hand in the lap, the head tipped a touch toward the table arm
        lean = REST_POSE.lap.lean;
        const a2 = armsOnTable(c, body.pelvis, body.yaw, (body.spine?.lean ?? 0) + lean, TABLE, 1, REST_POSE.lap.inward);
        arms[far] = { ...arms[far], wrist: a2[far].wrist.clone(), hand: a2[far].hand.clone(), fingers: HANDS.rest, pole: a2[far].pole };
        const sg = sgOf(near);
        // (on the outside of the thigh near the hip, well back from the table's edge: at the lap's middle the hand was under
        // the table's edge, and the table pushed it up beside the other, 01's June at 40.5-48 s)
        const LW = REST_POSE.lapWho[c.id] ?? { up: REST_POSE.lap.up, down: 0.45 };
        arms[near].wrist.copy(body.pelvis).addScaledVector(fw, D.thigh * REST_POSE.lap.fwd).addScaledVector(lft, sg * D.hipX * REST_POSE.lap.out).addScaledVector(UP, D.pelvisY * LW.up);
        arms[near].hand = frameZY(fw.clone().addScaledVector(lft, -sg * 0.25).setY(-LW.down), lft.clone().multiplyScalar(sg).addScaledVector(UP, 0.6));
        arms[near].fingers = { ...HANDS.relaxed, wrist: REST_POSE.lapWrist };
        arms[near].pole = lft.clone().multiplyScalar(sg).add(V(0, -0.7, 0));
        head.roll = REST_POSE.lap.roll * -sgOf(far);
        break;
      }
      case 'back': {
        lean = -0.3;
        head.pitch = -lean * HEAD_LEVEL;
        const p2 = body.pelvis.clone().addScaledVector(fw, -0.03 * S);
        const a2 = armsOnTable(c, p2, body.yaw, (body.spine?.lean ?? 0) + lean, TABLE, 1.3, 0.15);
        for (const s of ['L', 'R'] as const) {
          // the near hand rests on the table's edge, the far one drops to the lap
          if (s === near) {
            arms[s].wrist.copy(a2[s].wrist).addScaledVector(fw, -0.05 * S);
            arms[s].wrist.y = Math.max(arms[s].wrist.y, TABLE.top + REST_POSE.backEdgeUp * S);
            arms[s].hand.copy(a2[s].hand);
            arms[s].fingers = HANDS.relaxed;
          } else if (anim3On('backlap') && REST_POSE.lapWho[c.id]) {
            // r3:acting3 BACK_LAP: the far hand truly in the lap, where the 'lap' rest puts its own (the outside of the thigh
            // by the hip, clear of the table's edge). At the lap's middle it was under the table's top, whose clearing lifted
            // it onto the wood beside the other: 'back' read as two palms flat on the table (01's June at 52, 70, 92)
            const sg = sgOf(s);
            const LW = REST_POSE.lapWho[c.id];
            arms[s].wrist.copy(body.pelvis).addScaledVector(fw, D.thigh * REST_POSE.lap.fwd).addScaledVector(lft, sg * D.hipX * REST_POSE.lap.out).addScaledVector(UP, D.pelvisY * LW.up);
            // (drawn back until it is BACK_LAP.clear outside the top's edge: the chair is turned a little to the lens, so the far
            // hip is nearer the table than the near one, and within 4 cm of the edge the table's clearing lifts the hand)
            {
              const [x0, z0, x1, z1] = TABLE.rect;
              const w = arms[s].wrist;
              // (by the top's signed distance, a continuous way back: in 1 cm steps the hand stepped 1.4 cm inside a frame as
              // the body's drift took it over a step's edge, the continuity QA's jump, 16 at 9.53)
              const sd = () => {
                const ox = Math.max(x0 - w.x, w.x - x1), oz = Math.max(z0 - w.z, w.z - z1);
                return ox > 0 || oz > 0 ? Math.hypot(Math.max(ox, 0), Math.max(oz, 0)) : Math.max(ox, oz);
              };
              let back = 0;
              for (let i = 0; i < 8; i++) {
                const d = BACK_LAP.clear - sd();
                if (d <= 1e-5) break;
                w.addScaledVector(fw, -d);
                back += d;
              }
              // (and as far out to the side as it came back, `side` more: drawn straight back it lay 2.7-3.2 cm inside the hip
              // and the forearm 1.5 cm in the waist, the QA's self, 01 at 49-56, 69-75, 89-95)
              if (back > 0) w.addScaledVector(lft, sg * (back + BACK_LAP.side * ss(0, 0.02, back)));
            }
            arms[s].hand = frameZY(fw.clone().addScaledVector(lft, -sg * 0.25).setY(-LW.down), lft.clone().multiplyScalar(sg).addScaledVector(UP, 0.6));
            arms[s].fingers = { ...HANDS.relaxed, wrist: REST_POSE.lapWrist };
            arms[s].pole = lft.clone().multiplyScalar(sg).add(V(0, -0.7, 0));
          } else {
            const sg = sgOf(s);
            arms[s].wrist.copy(body.pelvis).addScaledVector(fw, D.thigh * 0.6).addScaledVector(lft, sg * D.hipX * 0.6).addScaledVector(UP, D.pelvisY * 1.1);
            arms[s].hand = frameZY(fw.clone().addScaledVector(lft, -sg * 0.6).setY(-0.3), UP);
            arms[s].fingers = HANDS.relaxed;
            arms[s].pole = lft.clone().multiplyScalar(sg).add(V(0, -0.7, 0));
          }
        }
        break;
      }
      default:
        break;
    }
    // (CHIN_LISTEN: listening, the far hand's fist under the chin, over whichever rest this is)
    const cw = v === 'chin' ? 0 : this.chinListenW(plan, t);
    if (cw > 0) {
      const ch = this.chinArm(plan, body, far);
      const a = arms[far];
      // (the thumb swung out of the way mid-blend: crossing from the rest's to the fist's it went 6-7 mm through the index)
      const fm = mixFingers(a.fingers ?? HANDS.relaxed, ch.arm.fingers!, cw);
      if (!fm.thumbRot) fm.thumb = (fm.thumb ?? 0) - CHIN_LISTEN.thumbOut * Math.sin(Math.PI * cw);
      arms[far] = { ...a, wrist: a.wrist.clone().lerp(ch.arm.wrist, cw).addScaledVector(fw, 0.05 * S * Math.sin(Math.PI * cw)), hand: a.hand.clone().slerp(ch.arm.hand, cw), fingers: fm, pole: (a.pole ?? V(0, -1, 0)).clone().lerp(ch.arm.pole!, cw) };
      lean += (ch.lean - lean) * cw;
      head.roll += ch.roll * cw;
      head.pitch += ch.pitch * cw;
    }
    // a slow drift so held poses breathe
    for (const s of ['L', 'R'] as const) arms[s].wrist.addScaledVector(fw, noise1(t * 0.21, plan.seed + (s === 'L' ? 3 : 9)) * 0.012 * S).addScaledVector(lft, noise1(t * 0.17, plan.seed + (s === 'L' ? 5 : 2)) * 0.01 * S);
    void seat;
    reachIn(c, { ...body, arms }, (body.spine?.lean ?? 0) + lean, 1);
    // (REST_ATT: turned toward the other, leaning onto the arm that takes the weight, that shoulder up, the head back against it)
    const att = seg >= 0 ? restAttOf(c.id, v, plan.seed, seg, seat.yaw, seat.hip) : { twist: 0, sway: 0, shrug: 0, side: null };
    const aw = att.side ? restAttW(this.scene, plan.id, t) : 0;
    if (att.side) arms[att.side].shrug = (arms[att.side].shrug ?? 0) + att.shrug * aw;
    head.roll -= att.sway * aw * REST_ATT.headK;
    return { arms, lean, head, twist: att.twist * aw, sway: att.sway * aw };
  }

  /** CHIN_REST: the arm whose fist is under the chin (world), the body's lean for it and the head's roll and pitch */
  private chinArm(plan: ActorPlan, body: BodyPose, s: 'L' | 'R') {
    const c = plan.c, S = c.S / 1.45, CR = CHIN_REST;
    const fw = fwdOf(body.yaw), lft = leftOf(body.yaw);
    const sg = s === 'L' ? 1 : -1;
    const chin = approxHead(c, { ...body, spine: { ...body.spine, lean: (body.spine?.lean ?? 0) + CR.lean } }).addScaledVector(UP, CR.chinUp * S).addScaledVector(fw, CR.chinFwd * S).addScaledVector(lft, sg * CR.side * S);
    const zK = UP.clone().addScaledVector(fw, -CR.tip).addScaledVector(lft, -sg * CR.inward).normalize();
    const hand = frameZY(zK, fw.clone().addScaledVector(lft, sg * 0.3));
    const wrist = chin.clone().sub(new THREE.Vector3(0, 0, CR.knuckle * c.dims.hand).applyQuaternion(hand));
    const pole = UP.clone().multiplyScalar(-1).addScaledVector(fw, CR.pole[0]).addScaledVector(lft, sg * CR.pole[1]);
    return { arm: { wrist, hand, fingers: CR.fingers, pole } as ArmPose, lean: CR.lean, roll: -CR.roll * sg, pitch: CR.pitch };
  }

  /** how much the chin rests on a fist at t, the 'chin' rest or CHIN_LISTEN's overlay (0..1): the seated motion layers
   *  (TORSO, LISTEN_MOVE, SEAT_LIFE) are held off by it, or the head left the fist under it */
  private chinW(plan: ActorPlan, t: number) {
    const rv = this.restVariantAt(plan, t);
    const v = (rv.cur === 'chin' ? rv.u : 0) + (rv.prev === 'chin' ? 1 - rv.u : 0);
    return Math.min(1, Math.max(v, this.chinListenW(plan, t)));
  }

  /** CHIN_LISTEN: how much a listening chin-on-fist overlay is on at t (0..1, pure in t) */
  private chinListenStretches = new Map<string, [number, number][]>();
  private chinListenW(plan: ActorPlan, t: number) {
    const CL = CHIN_LISTEN;
    if (!CL.who.includes(plan.id)) return 0;
    let st = this.chinListenStretches.get(plan.id);
    if (!st) {
      // (the stretches between this actor's own lines, at least `min` long, at most one every `gap` s)
      const own = this.scene.timing.lines.filter((l) => l.speaker === plan.id).sort((a, b) => a.t0 - b.t0);
      const ends: [number, number][] = [];
      for (let i = 0; i + 1 < own.length; i++) ends.push([own[i].t1, own[i + 1].t0]);
      if (own.length) ends.push([own[own.length - 1].t1, this.scene.timing.duration + 5]);
      st = [];
      let last = -1e9;
      for (const [a, b] of ends) if (b - a >= CL.min && a - last >= CL.gap) {
        st.push([a, b]);
        last = b;
      }
      this.chinListenStretches.set(plan.id, st);
    }
    let w = 0;
    for (const [a, b] of st) w = Math.max(w, ss(a + CL.in[0], a + CL.in[1], t) * (1 - ss(b - CL.out[0], b - CL.out[1], t)));
    if (w <= 0) return 0;
    // (clear of anything taken up, set down or handed over)
    for (const e of plan.hands) w *= 1 - ss(e.t - CL.clear - 0.5, e.t - CL.clear, t) * (1 - ss(e.t + CL.clear, e.t + CL.clear + 0.5, t));
    // (and nothing in either hand: a fist at the chin beside a held mug read two-handed, and the lean carried the mug; the hold's
    // ends are hand events, already eased out by `clear`, so this cut is never seen)
    if (w > 0 && this.heldHands(plan, t).size > 0) return 0;
    return w;
  }

  /** blend the scheduled rest variants into a settled seated body */
  private restPose(plan: ActorPlan, body: BodyPose, t: number, seat: { yaw: number; hip: [number, number, number] }, out = 0) {
    for (const k of [...this.cupRestW.keys()]) if (k.startsWith(`${plan.id}|`)) this.cupRestW.delete(k);
    this.cupRestHand.delete(plan.id);
    let { cur, prev, u, seg, segPrev } = this.restVariantAt(plan, t);
    // holding something: the free hand rests on the table (a chin-on-hand beside a held glass reads as two-handed)
    if (this.heldHands(plan, t).size > 0) {
      cur = cur === 'chin' ? 'table' : cur;
      prev = prev === 'chin' ? 'table' : prev;
    }
    if (typeof location !== 'undefined' && location.search.includes('toyrestdebug')) console.warn(`[toy-rest] ${plan.id} t ${t.toFixed(2)} ${prev}→${cur} u ${u.toFixed(2)} talk ${this.speakingAt(plan.id, t).toFixed(2)}`);
    // talking: no chin-on-hand (blend it back to the table while a line is spoken)
    const talk = this.speakingAt(plan.id, t);
    const T0 = this.restArms(plan, body, 'table', seat, t);
    const mixA = (x: ReturnType<Performer['restArms']>, y: ReturnType<Performer['restArms']>, k: number) => ({
      arms: lapMix(plan.c, x.arms, y.arms, k, GESTURE_LAP_BACK),
      lean: x.lean + (y.lean - x.lean) * k,
      twist: x.twist + (y.twist - x.twist) * k,
      sway: x.sway + (y.sway - x.sway) * k,
      head: { yaw: x.head.yaw + (y.head.yaw - x.head.yaw) * k, pitch: x.head.pitch + (y.head.pitch - x.head.pitch) * k, roll: x.head.roll + (y.head.roll - x.head.roll) * k },
    });
    // (a chin-on-hand end of the change is the table while she talks, by the talk: mixed toward the table afterwards, by the
    // chin's share, the hand still rose part of the way to the chin and came down again, at her chest with its wrist limp,
    // 01~why-quit at 10.1 s; all or nothing, on any share of chin at all, both arms jumped from the lean-back to the table at
    // once, 17 cm inside a frame: June in 02-05 at 9.67 and 18.73 s)
    const end = (v: RestVariant, sg: number) => {
      const x = this.restArms(plan, body, v, seat, t, sg);
      return v === 'chin' && talk > 0 ? mixA(x, T0, talk) : x;
    };
    const R = mixA(end(prev, segPrev), end(cur, seg), u);
    // (CUP_REST: a hand resting round one's own cup standing on the table, not both palms flat)
    // (eased out as the chair slides out, `out` its share: switched on at out 0 the hand jumped 31-37 cm in a sub-frame)
    if (out < CUP_REST.chair) {
      const cr0 = this.cupRest(plan, body, t, R.arms);
      const cr = cr0 ? { ...cr0, w: cr0.w * (1 - ss(0, CUP_REST.chair, out)) } : null;
      if (cr) this.cupRestW.set(`${plan.id}|${cr.name}`, { t, w: cr.w, s: cr.s, wrist: cr.arm.wrist.clone() });
      if (cr && cr.w > 0) {
        const a = R.arms[cr.s];
        R.arms[cr.s] = { ...a, wrist: a.wrist.clone().lerp(cr.arm.wrist, cr.w), hand: a.hand.clone().slerp(cr.arm.hand, cr.w), fingers: mixFingers(a.fingers ?? HANDS.rest, cr.arm.fingers ?? HANDS.rest, cr.w) };
        // (up off the table and over onto the cup on an arc, not along the top)
        R.arms[cr.s].wrist.addScaledVector(UP, CUP_REST.arc * (plan.c.S / 1.45) * Math.sin(Math.PI * cr.w));
        R.lean += CUP_REST.lean * cr.w;
        this.cupRestHand.set(plan.id, { s: cr.s, w: cr.w });
      }
    }
    // (SIT_THIGH: with the chair out, a table rest out of reach rests on the thigh, and goes to the table as the chair comes in)
    if (out > 0) {
      const thigh = this.thighRest(plan.c, body);
      for (const sd of ['L', 'R'] as const) {
        const w = R.arms[sd].wrist;
        const k = ss(TABLE.top - 0.05, TABLE.top - 0.01, w.y) * ss(SIT_THIGH.on[0], SIT_THIGH.on[1], out);
        if (k > 0) {
          R.arms[sd] = lapMix(plan.c, { L: R.arms[sd], R: R.arms[sd] }, { L: thigh[sd], R: thigh[sd] }, k).L;
          // (on an arc up over the table's edge and drawn back from it: June's thigh is just under the top, so the straight
          // way ran the fingers into the edge and its push threw them 6 cm in 18 ms, 14 at 17.85 s)
          const a = Math.sin(Math.PI * k) * (plan.c.S / 1.45);
          R.arms[sd].wrist.addScaledVector(UP, SIT_THIGH.arc * a).addScaledVector(fwdOf(body.yaw), -SIT_THIGH.back * a);
        }
      }
    }
    body.arms = R.arms;
    const tw0 = body.spine?.twist ?? 0, tw1 = tw0 + R.twist;
    const twist = Math.abs(tw1) > REST_ATT.maxTwist && Math.abs(tw1) > Math.abs(tw0) ? Math.sign(tw1) * Math.max(REST_ATT.maxTwist, Math.abs(tw0)) : tw1;
    body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + R.lean, twist, sway: (body.spine?.sway ?? 0) + R.sway };
    this.headAdd.set(body, R.head);
  }

  /**
   * a standing actor's slow weight shift (k of it): the hips sway side to side and the hands, hanging from the shoulders
   * that ride them, sway along (or the hips swing into a hanging forearm: Okafor's robe in 10)
   */
  private weightShift(plan: ActorPlan, body: BodyPose, t: number, k: number) {
    // (ARRIVE_SHIFT: arrived, the weight settles onto one leg, the hips out over it, held until the next walk)
    let settle = 0;
    {
      const ws = this.walks.get(plan.id) ?? [];
      for (let i = 0; i < ws.length; i++) {
        const w = ws[i], nx = ws[i + 1];
        const a = w.t1 + ARRIVE_SHIFT.delay;
        if (t < a || (nx && t > nx.t0)) continue;
        // (standing there: not a walk into a chair; and nothing in the hands from the arrival to the next walk: settled with the
        // box held, June's forearm went into it, 01 at 20-27, and her elbow jumped at its put-down)
        const st = this.scene.blocking.at(t).actors[plan.id];
        if (!st || st.posture !== 'stand' || st.postureU < 1) continue;
        if (st.hold.L || st.hold.R || plan.hands.some((h) => h.t > w.t0 && h.t < (nx ? nx.t0 : Infinity))) continue;
        const sg = hash01(plan.seed + w.t1 * 3.7) > 0.5 ? 1 : -1;
        settle = sg * ss(a, a + ARRIVE_SHIFT.dur, t) * (nx ? 1 - ss(nx.t0 - ARRIVE_SHIFT.out, nx.t0, t) : 1);
      }
    }
    // (and one standing from the scene's start, before any walk, settled from the first frame, a one-handed hold allowed: June at
    // the stove with the kettle stood square on locked knees, critic r12/r13, 14 at 0.1-2.5: ARRIVE_SHIFT.start)
    {
      const ws = this.walks.get(plan.id) ?? [];
      const nx = ws[0];
      if (!nx || t < nx.t0) {
        const st = this.scene.blocking.at(t).actors[plan.id];
        // (not Okafor, whose hanging forearms the robe's hips swing into; toward the room's middle, away from a wall at the side:
        // Felix's hand went further into the wall, 10 at 11.7)
        // (standing from the scene's first frame only, not stood up since or walked: and toward the middle by how far it's to the
        // side, never switched across: switched by the body's facing as it turned, June's head whipped at 3,600 rad/s on her
        // walk to the switch and Felix's at 60 after his stand, 13 at 1.9-4.7, keeper)
        const st0 = this.scene.blocking.at(0).actors[plan.id];
        if (plan.id !== 'OKAFOR' && st && st0 && st0.present && st0.posture === 'stand' && st.posture === 'stand' && st.postureU >= 1 && !(st.hold.L && st.hold.R) && !plan.hands.some((h) => h.hand === 'B' && h.t < (nx ? nx.t0 : Infinity))) {
          const toMid = V((ROOM.left + ROOM.right) / 2 - body.pelvis.x, 0, (ROOM.back + ROOM.front) / 2 - body.pelvis.z).normalize();
          const sg = clamp(toMid.dot(leftOf(body.yaw)) / ARRIVE_SHIFT.side, -1, 1);
          settle = sg * ARRIVE_SHIFT.start * (nx ? 1 - ss(nx.t0 - ARRIVE_SHIFT.out, nx.t0, t) : 1);
        }
      }
    }
    const sway = noise1(t * 0.18, plan.seed) * 0.02 * k + settle * ARRIVE_SHIFT.hip * (plan.c.S / 1.45) * k;
    body.pelvis.addScaledVector(leftOf(body.yaw), sway);
    for (const s of ['L', 'R'] as const) body.arms[s].wrist.addScaledVector(leftOf(body.yaw), sway);
    body.roll = (body.roll ?? 0) - sway * 2;
  }

  /**
   * the arms b of the way from hanging (0) to resting on the table (1): lifted off the top (b 1 → 0.7), carried out past
   * its edge at SIT_ARC over it (0.75 → 0.3), then down to hang (0.35 → 0); the hand keeps the table's turn while it
   * lifts and takes the hanging one as it goes out. A hanging wrist far from the table goes straight.
   */
  private sitArms(c: ToyCharacter, H: { L: ArmPose; R: ArmPose }, T: { L: ArmPose; R: ArmPose }, b: number, body?: BodyPose, lead: 'L' | 'R' = 'L'): { L: ArmPose; R: ArmPose } {
    if (b <= 0) return H;
    if (b >= 1) return T;
    const m = (h: ArmPose, t: ArmPose, bb: number): ArmPose => {
      const kq = ss(0.2, 0.75, bb);
      return {
        wrist: arcWrist(c, h.wrist, t.wrist, bb),
        hand: h.hand.clone().slerp(t.hand, kq),
        pole: (h.pole ?? V(0, -1, 0)).clone().lerp(t.pole ?? V(0, -1, 0), bb),
        fingers: mixFingers(h.fingers ?? HANDS.relaxed, t.fingers ?? HANDS.relaxed, kq),
        shrug: (h.shrug ?? 0) * (1 - bb) + (t.shrug ?? 0) * bb,
      };
    };
    if (!body) return { L: m(H.L, T.L, b), R: m(H.R, T.R, b) };
    // SIT_HAND: the `lead` hand (the caller's: the one whose rest is on the table) reaches for the table's edge in front of
    // its shoulder and takes the weight there, then slides on to its rest; the other trails
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const trail: 'L' | 'R' = lead === 'L' ? 'R' : 'L';
    const S1 = c.S / 1.45;
    const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, lead === 'L' ? 1 : -1);
    // (the edge: along the facing from the shoulder until SIT_HAND.inside within the top)
    const [x0, z0, x1, z1] = TABLE.rect;
    const edge = sh.clone().setY(TABLE.top + SIT_HAND.up * S1);
    for (let i = 0; i < 80; i++) {
      const inside = Math.min(edge.x - x0, x1 - edge.x, edge.z - z0, z1 - edge.z);
      if (inside >= SIT_HAND.inside) break;
      edge.addScaledVector(fw, 0.01);
    }
    const E: ArmPose = { wrist: edge, hand: frameZY(fw.clone().addScaledVector(lft, (lead === 'L' ? -1 : 1) * 0.2).setY(-0.05), UP.clone()), fingers: TABLE_FINGERS, pole: T[lead].pole, shrug: 0 };
    const bR = ss(SIT_HAND.upReach[0], SIT_HAND.upReach[1], b);
    const toEdge = m(H[lead], E, bR);
    const onward = m(E, T[lead], ss(SIT_HAND.upHold[1], 1, b));
    const out = { L: H.L, R: H.R } as { L: ArmPose; R: ArmPose };
    out[lead] = b < SIT_HAND.upHold[1] ? toEdge : { ...onward, wrist: E.wrist.clone().lerp(T[lead].wrist, minJerk(ss(SIT_HAND.upHold[1], 1, b))) };
    out[trail] = m(H[trail], T[trail], clamp((b - SIT_HAND.upTrail) / (1 - SIT_HAND.upTrail), 0, 1));
    return out;
  }

  /**
   * sitting down (SIT_HAND), on the sit's own clock `lin`: the `lead` hand from hanging (H) onto the table's edge, planted
   * there palm down taking the weight (the shoulder rising), then on to its rest (T); the other back to the seat beside the
   * hip as the body goes down, then on to its rest
   */
  private sitDownArms(c: ToyCharacter, H: { L: ArmPose; R: ArmPose }, T: { L: ArmPose; R: ArmPose }, lin: number, body: BodyPose, lead: 'L' | 'R', seat: { yaw: number; hip: [number, number, number] }): { L: ArmPose; R: ArmPose } {
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const trail: 'L' | 'R' = lead === 'L' ? 'R' : 'L';
    const S1 = c.S / 1.45;
    const sg = (sd: 'L' | 'R') => (sd === 'L' ? 1 : -1);
    const m = (h: ArmPose, t: ArmPose, bb: number, arc = true): ArmPose => {
      const kq = ss(0.15, 0.8, bb);
      return {
        wrist: arc ? lapLerp(c, h.wrist, t.wrist, minJerk(bb)) : h.wrist.clone().lerp(t.wrist, minJerk(bb)),
        hand: h.hand.clone().slerp(t.hand, kq),
        pole: (h.pole ?? V(0, -1, 0)).clone().lerp(t.pole ?? V(0, -1, 0), bb),
        fingers: mixFingers(h.fingers ?? HANDS.relaxed, t.fingers ?? HANDS.relaxed, kq),
        shrug: (h.shrug ?? 0) * (1 - bb) + (t.shrug ?? 0) * bb,
      };
    };
    // the table's edge in front of the lead shoulder, `inside` it along the facing (the body goes back along the facing, so
    // the spot stays put while it's planted; solved, not stepped, so it doesn't creep in steps)
    const shNow = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg(lead));
    const [x0, z0, x1, z1] = TABLE.rect;
    const inn = SIT_HAND.inside;
    const enter = (p: number, d: number, lo: number, hi: number) => (Math.abs(d) < 1e-6 ? (p >= lo && p <= hi ? -Infinity : Infinity) : d > 0 ? (lo - p) / d : (hi - p) / d);
    const sIn = Math.max(0, enter(shNow.x, fw.x, x0 + inn, x1 - inn), enter(shNow.z, fw.z, z0 + inn, z1 - inn));
    const edge = shNow.clone().addScaledVector(fw, Number.isFinite(sIn) ? sIn : 0).setY(TABLE.top + SIT_HAND.up * S1);
    const load = SIT_HAND.shrug * ss(SIT_HAND.load[0], SIT_HAND.load[1], lin) * (1 - ss(SIT_HAND.hold[1], SIT_HAND.away[0] + 0.15, lin));
    const E: ArmPose = { wrist: edge, hand: frameZY(fw.clone().addScaledVector(lft, -sg(lead) * 0.25).setY(-0.04), UP.clone().addScaledVector(fw, -0.05)), fingers: TABLE_FINGERS, pole: lft.clone().multiplyScalar(sg(lead) * 0.6).add(V(0, -1, 0)), shrug: load };
    const out = { L: H.L, R: H.R } as { L: ArmPose; R: ArmPose };
    // (each move eased once, by m: through ss as well, the lead hand left the table at 2 m/s)
    const lw = (w: readonly [number, number]) => clamp((lin - w[0]) / (w[1] - w[0]), 0, 1);
    if (lin < SIT_HAND.away[0]) {
      // (the reach: the hand turned flat early and lifted over the edge on the way, so the hanging fingers never meet the
      // top's edge: they did, and the table's push stepped the wrist 2.4 cm in 10 ms, 01's June at 37.81 s)
      const b = lw(SIT_HAND.reach);
      out[lead] = m(H[lead], E, b, false);
      out[lead].hand = H[lead].hand.clone().slerp(E.hand, ss(0, SIT_HAND.flat, b));
      out[lead].wrist.addScaledVector(UP, SIT_HAND.lift * S1 * Math.sin(Math.PI * b));
    } else out[lead] = m(E, T[lead], lw(SIT_HAND.away));
    if (lin < SIT_HAND.away[0]) out[lead].shrug = load;
    // the trailing hand to the seat beside the hip (the seat as it is now: the chair slid out)
    const sfw = fwdOf(seat.yaw), slf = leftOf(seat.yaw);
    const P = SIT_HAND.seat;
    const seatPt = V(seat.hip[0], seat.hip[1] + P.up * S1, seat.hip[2]).addScaledVector(slf, sg(trail) * c.dims.hipX * P.out).addScaledVector(sfw, -P.back * S1);
    const Sx: ArmPose = { wrist: seatPt, hand: frameZY(sfw.clone().addScaledVector(slf, sg(trail) * 0.2).setY(-0.6), sfw.clone().multiplyScalar(-0.3).add(UP)), fingers: HANDS.relaxed, pole: slf.clone().multiplyScalar(sg(trail)).add(V(0, -0.4, 0)).addScaledVector(sfw, -0.5), shrug: 0 };
    if (lin < SIT_HAND.trailAway[0]) out[trail] = m(H[trail], Sx, lw(SIT_HAND.trail), false);
    else out[trail] = m(Sx, T[trail], lw(SIT_HAND.trailAway));
    return out;
  }

  /**
   * PRE_SIT: the sit's anticipation and its weight, from the walk's last steps into the sit's first third, laid over what the
   * branch posed: a function of t alone on both sides of the sit's start, so the walk hands over to the sit as before
   */
  private preSit(plan: ActorPlan, body: BodyPose, st: ActorState, t: number) {
    if (st.posture !== 'sit' || st.postureU >= 1) return;
    const tau = preSitTau(this.postures.get(plan.id) ?? [], t);
    if (tau === null || tau > Math.max(PRE_SIT.out[1], PRE_SIT.heelOut[1], PRE_SIT.sinkOut[1])) return;
    const c = plan.c, S1 = c.S / 1.45, P = PRE_SIT;
    const y0 = legReachY(c, body.pelvis, body.yaw, body.feet) - body.pelvis.y;
    const lw = leftOf(body.yaw);
    const sg = this.sitTrailSign(plan, st, body.yaw, t);
    // (the hanging hands go with the hips: the lead one till it sets off for the table, the trailing one, bound for the seat
    // beside the hip, all the way: let go at once, the hips' shift carried the pelvis 1.4 cm into its forearm, 01 at 37.85)
    const hkLead = 1 - ss(0, 0.15, tau);
    const hkOf = (s: 'L' | 'R') => ((s === 'L') === sg > 0 ? 1 : hkLead);
    // the lean's part before the sit (from its start the sit's own clock has it, SIT_PATH)
    if (tau < 0) {
      const dip = sitDip(tau / SIT, true);
      if (dip > 0) {
        body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + SIT_PATH.lean * dip };
        body.pelvis.addScaledVector(fwdOf(body.yaw), -0.04 * dip);
        // (the hanging hands with the hips, as the sit's own branch hangs them from the pelvis: left where the walk put them,
        // they stepped 1.2 cm at the handover, 09's Felix at 2.20)
        for (const s of ['L', 'R'] as const) body.arms[s].wrist.addScaledVector(fwdOf(body.yaw), -0.04 * dip);
      }
    }
    // the weight onto the chair-side leg, that hip up, the shoulders and the head tilted against it (PRE_SIT.who)
    const w = P.who[plan.id] ?? 0;
    const k = w * ss(P.in[0], P.in[1], tau) * (1 - ss(P.out[0], P.out[1], tau));
    if (k > 0) {
      const dx = sg * P.hip * S1 * k;
      body.pelvis.addScaledVector(lw, dx);
      // (and the lead hand out from the chest's flank, which the shoulders' tilt swings into its upper arm: 4.4 cm, 01 at 37.5)
      for (const s of ['L', 'R'] as const) body.arms[s].wrist.addScaledVector(lw, dx * hkOf(s) + ((s === 'L') === sg > 0 ? 0 : -sg * P.flank * S1 * k * hkLead));
      body.roll = (body.roll ?? 0) + sg * P.roll * k;
      body.spine = { ...body.spine, sway: (body.spine?.sway ?? 0) + sg * P.sway * k };
      const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
      this.headAdd.set(body, { ...h, roll: h.roll + sg * P.head * k });
    }
    // the free knee bent: its heel up, the ankle raised so the toe stays down
    const kh = w * ss(P.heelIn[0], P.heelIn[1], tau) * (1 - ss(P.heelOut[0], P.heelOut[1], tau));
    if (kh > 0) {
      const fs: 'L' | 'R' = sg > 0 ? 'R' : 'L';
      const f = body.feet[fs], a = P.heel * kh;
      body.feet[fs] = { ...f, pos: f.pos.clone().addScaledVector(UP, c.dims.foot * 0.75 * Math.sin(a)), pitch: (f.pitch ?? 0) - a };
    }
    // the knees give
    const kk = w * ss(P.sinkIn[0], P.sinkIn[1], tau) * (1 - ss(P.sinkOut[0], P.sinkOut[1], tau));
    let dy = -P.sink * S1 * kk;
    // (and the legs still reach the floor: only what this adds is taken back)
    const y1 = legReachY(c, body.pelvis, body.yaw, body.feet) - (body.pelvis.y + dy);
    dy += Math.min(0, y1) - Math.min(0, y0);
    if (dy !== 0) {
      body.pelvis.y += dy;
      for (const s of ['L', 'R'] as const) body.arms[s].wrist.y += dy * hkOf(s);
    }
  }

  /** the sit's trailing (chair-side) hand as a side sign (L +1, R −1): the one not going to the table (SIT_HAND) */
  private sitTrailSign(plan: ActorPlan, st: ActorState, yaw: number, t: number) {
    const span = (this.postures.get(plan.id) ?? []).find((x) => x.posture === st.posture && x.t0 <= t + 0.03 && t <= x.t1 + 1e-6);
    const v = this.restVariantAt(plan, span ? span.t1 + SIT_HAND.after : t).cur;
    const nearS: 'L' | 'R' = leftOf(yaw).z < 0 ? 'R' : 'L';
    const lead: 'L' | 'R' = v === 'lap' ? (nearS === 'L' ? 'R' : 'L') : nearS;
    return lead === 'L' ? -1 : 1;
  }

  /** SIT_THIGH: each hand resting on the top of its thigh, palm down (seated, the chair still out) */
  private thighRest(c: ToyCharacter, body: BodyPose): { L: ArmPose; R: ArmPose } {
    const D = c.dims;
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const mk = (sd: 'L' | 'R'): ArmPose => {
      const g = sd === 'L' ? 1 : -1;
      return {
        wrist: body.pelvis.clone().addScaledVector(fw, D.thigh * SIT_THIGH.fwd).addScaledVector(lft, g * D.hipX * SIT_THIGH.out).addScaledVector(UP, D.pelvisY * SIT_THIGH.up),
        // (turned in across the thigh and drooping over it, the wrist broken, the fingers curled unevenly: never the lap
        // rest's shape beside it)
        hand: frameZY(fw.clone().multiplyScalar(0.55).addScaledVector(lft, -g * 0.7).setY(-0.45), UP.clone().addScaledVector(fw, -0.2)),
        fingers: SIT_THIGH.fingers,
        pole: lft.clone().multiplyScalar(g).add(V(0, -0.8, 0)),
        shrug: 0,
      };
    };
    return { L: mk('L'), R: mk('R') };
  }

  private walkArms(c: ToyCharacter, g: Gait, hk: number): { L: ArmPose; R: ArmPose } {
    // (STAND_ARMS: the standing habit out as the walk's carriage comes in, back as it goes)
    const arms = armsHanging(c, g.pelvis, g.yaw, 0.05 * g.carry, (1 - g.carry) * hk);
    const fw = fwdOf(g.yaw);
    // (WALK_HAND: the swinging hand a little further out from the body)
    const out = animOn('walkhand') ? (WALK_HAND.out[c.id] ?? 0) * (c.S / 1.45) * g.carry : 0;
    const lft = leftOf(g.yaw);
    for (const s of ['L', 'R'] as const) {
      // the arm opposite the swinging leg swings forward
      const k = (s === 'L' ? 1 : -1) * g.swing;
      arms[s].wrist.addScaledVector(fw, 0.1 * k).addScaledVector(UP, 0.02 * Math.abs(k));
      if (out) arms[s].wrist.addScaledVector(lft, (s === 'L' ? 1 : -1) * out);
    }
    return arms;
  }

  private leanAt(plan: ActorPlan, t: number) {
    let v = 0, t0 = -1e9;
    for (const l of plan.leans) if (l.t <= t) {
      v = l.v;
      t0 = l.t;
    }
    if (v === 0) return 0;
    const inU = ss(t0, t0 + 0.8, t);
    const outU = 1 - ss(t0 + LEAN_HOLD, t0 + LEAN_HOLD + 1.2, t);
    return v * inU * outU;
  }

  // ---------------------------------------------------------------- talking beats
  /**
   * the talking hand's energy at t: each line's, eased in over TALK_EASE round its start and out round its end (the
   * cue's energy is a step: the hand jumped 2-3 cm as a line began and ended, 13's Felix at 1.0 and 5.0 s)
   */
  private talkEnergy(plan: ActorPlan, t: number) {
    let e = 0, on = 0;
    for (const l of plan.talk) {
      if (t < l.t0 - TALK_EASE || t > l.t1 + TALK_EASE) continue;
      const w = ss(l.t0 - TALK_EASE, l.t0 + TALK_EASE, t) * (1 - ss(l.t1 - TALK_EASE, l.t1 + TALK_EASE, t));
      e = Math.max(e, l.e * w);
      on = Math.max(on, w);
    }
    return { e, on };
  }
  private talkBeats(plan: ActorPlan, body: BodyPose, cue: ActorCue, t: number, at: { yaw: number }, sitBlend: number) {
    const te = this.talkEnergy(plan, t);
    if (te.on <= 0) return;
    const c = plan.c;
    const s: 'L' | 'R' = plan.seed % 2 ? 'R' : 'L';
    const a = body.arms[s];
    const k = te.e * (0.5 + 0.5 * cue.nod);
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const sg = s === 'L' ? 1 : -1;
    // the hand lifts off the table (or rises at the waist) and turns palm-up-ish on stressed words
    // (seated or standing by how far through a sit it is: a flag flipped the lift 2 cm at the sit's end)
    const lift = (0.08 - 0.02 * ss(0.9, 1, sitBlend)) * k + 0.012 * Math.sin(t * 2.3 + plan.seed) * te.on;
    a.wrist.addScaledVector(UP, lift).addScaledVector(fw, 0.03 * k).addScaledVector(lft, 0.02 * sg * k);
    a.hand = a.hand.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -sg * 0.7 * k));
    a.fingers = mixFingers(a.fingers ?? HANDS.rest, HANDS.open, 0.6 * k);
    void at;
    void c;
  }

  // ---------------------------------------------------------------- the words' gestures (acting.ts, gestures.ts)
  /**
   * each phrase's hands, decided once per phrase (pure): 'P' is the hand on the master camera's side (the downstage hand:
   * a gesture there reads and never crosses the face), 'S' the other. A hand that holds something at any point of the
   * phrase (from just before a pickup to the end of a put-down's withdraw) gives it to the other; with neither free, or
   * with the actor walking, sitting down or standing up, or working a door or the switch, the phrase is dropped
   */
  private phraseHands = new Map<Phrase, ('L' | 'R')[] | null>();
  /** REST_YIELD: the weight of a one-handed phrase on the hand other than `s` at t (0 with none) */
  private otherPhraseW(plan: ActorPlan, t: number, s: 'L' | 'R') {
    let w = 0;
    for (const ph of actingOf(this.scene).phraseAt(plan.id, t)) {
      const hands = this.handsForPhrase(plan, ph);
      if (hands && hands.length === 1 && hands[0] !== s) w = Math.max(w, phraseEnvelope(ph, t));
    }
    return w;
  }
  /** HAND_LAG: which hand of a two-handed phrase trails: a count's hand of the rest (the left holds the five, gestures.ts
   *  count2), else the second hand (handsForPhrase's S: the one a one-handed phrase leaves at rest) */
  private trailHand(plan: ActorPlan, ph: Phrase): 'L' | 'R' {
    if (ph.strokes.some((x) => x.kind === 'count2')) return 'R';
    const tm = clamp((ph.t0 + ph.t1) / 2, 0, this.scene.timing.duration);
    return this.scene.blocking.at(tm).actors[plan.id] && this.awaySide(plan.id, tm) === 1 ? 'L' : 'R';
  }
  private handsForPhrase(plan: ActorPlan, ph: Phrase): ('L' | 'R')[] | null {
    if (this.phraseHands.has(ph)) return this.phraseHands.get(ph)!;
    const id = plan.id;
    const a = ph.t0 - ACT_CLEAR, b = ph.t1 + ACT_CLEAR;
    let out: ('L' | 'R')[] | null = null;
    const moving = (this.walks.get(id) ?? []).some((w) => w.t0 < b && w.t1 > a) || (this.postures.get(id) ?? []).some((p) => p.t0 < b && p.t1 > a);
    const working = this.ops.some((o) => o.by === id && o.since + 1.2 > a && o.since - REACH - 0.6 < b) || this.switches.some((o) => o.by === id && o.since + PULL + SWITCH.letGo > a && o.since - REACH - 0.6 < b);
    // (a scripted hand gesture (a point, a rub of the eyes, a wave) on one of the phrase's words takes the hands: the beat on
    // "alarmist" fought the rub of the eyes, 16 at 45.8 s; within SCRIPTED_NEAR s of a stroke: a gesture cued on a line's
    // first word starts with the line, just after its stroke, and the phrase's big point by the ear played round the
    // scripted point at June, out to Felix's side before it and after it, 16 at 29.4 and 30.6-31.0)
    const scripted = ph.strokes.some((x) => [x.tS - SCRIPTED_NEAR, x.tS, x.tS + SCRIPTED_NEAR].some((tt) => {
      const g = this.scene.blocking.at(clamp(tt, 0, this.scene.timing.duration)).actors[id]?.gesture;
      return (!!g && HAND_GESTURES.has(g.name) && g.u < 0.75) || this.pointHolds(plan).some((h) => tt >= h.t0 && tt < h.t1);
    }));
    if (!moving && !working && !scripted) {
      const busy = (s: 'L' | 'R') => {
        // (the hand's holds, with a pickup's reach before and a put-down's carry and withdraw after)
        let from = -Infinity;
        for (const e of plan.hands) {
          if (e.hand !== s && e.hand !== 'B') continue;
          if (e.verb === 'hold') from = e.t - PICK.reach;
          else if (Number.isFinite(from)) {
            if (from < b && e.t + PUT.carry + this.putBackOf(e) + SETTLE.tail > a) return true;
            from = -Infinity;
          }
        }
        return Number.isFinite(from) && from < b;
      };
      const tm = clamp((ph.t0 + ph.t1) / 2, 0, this.scene.timing.duration);
      const mid = this.scene.blocking.at(tm).actors[id];
      let P: 'L' | 'R' = mid && this.awaySide(id, tm) === 1 ? 'R' : 'L';
      let S: 'L' | 'R' = P === 'L' ? 'R' : 'L';
      // (a hand resting in the lap as the phrase starts or ends leaves the gesture to the one on the table: up out of the lap
      // and over the table's edge in the prep's half second, the fingers swept under the top and its push strobed them, 14's
      // Felix at 11.10 and 16's June at 45.8)
      // (only seated: standing, the rest schedule's lap means nothing, and a phrase sent to the far hand crossed the body,
      // the elbow flipping 40 cm, 01's June at 33.2 s)
      if (mid && ph.hand !== 'B' && mid.posture === 'sit' && mid.postureU >= 1) {
        const lft = leftOf(this.place(mid).yaw);
        const far: 'L' | 'R' = lft.z < 0 ? 'L' : 'R';
        const near: 'L' | 'R' = far === 'L' ? 'R' : 'L';
        const lapOf = (v: RestVariant) => (v === 'lap' ? near : v === 'back' ? far : null);
        const inLap = new Set<'L' | 'R'>();
        for (const tt of [ph.t0, ph.t1]) {
          const r = this.restVariantAt(plan, tt);
          const a = lapOf(r.cur), b = r.u < 1 ? lapOf(r.prev) : null;
          if (a) inLap.add(a);
          if (b) inLap.add(b);
        }
        const want = ph.hand === 'P' ? P : S;
        if (inLap.has(want) && inLap.size === 1) {
          P = want === 'L' ? 'R' : 'L';
          S = P;
        }
      }
      // (a hand that holds something keeps the other from gesturing, unless what it holds is a cup it has had for a while
      // and keeps for a while, seated at the table, not lifted to look at: the free hand gestures, kept clear of the cup,
      // HELD_CUP_CLEAR (a wipe or offer had gone through a glass held up to the face, 01's Felix at 92.4-96.6 s))
      const cupHeld = (s: 'L' | 'R') => {
        const p = this.heldIn(plan, a, s);
        if (!p || !CUP_PROPS.has(p) || this.heldIn(plan, b, s) !== p) return false;
        if (plan.looks.some((l) => l.what === p && l.t0 < b + 0.5 && l.t1 > a - 0.5)) return false;
        return !plan.hands.some((e) => e.prop === p && e.t > a - CUP_SETTLED && e.t < b + CUP_SETTLED);
      };
      const bL = busy('L'), bR = busy('R');
      if (ph.hand === 'B') out = !bL && !bR ? ['L', 'R'] : null;
      else {
        const want = ph.hand === 'P' ? P : S;
        const other: 'L' | 'R' = want === 'L' ? 'R' : 'L';
        if (!bL && !bR) out = [want];
        else if (busy(want) && !busy(other) && cupHeld(want)) out = [other];
        else if (!busy(want) && busy(other) && cupHeld(other)) out = [want];
        // (a laugh's hand to the chest goes with whichever hand is free, even while the other is about to take something up:
        // dropped, Felix kept both hands on the table through his "Ha!", the glass pickup at the phrase's tail, 01 at 89.5,
        // critic r11)
        else if (ph.strokes.every((x) => x.word === 'laugh')) out = !busy(want) ? [want] : !busy(other) ? [other] : null;
        // (a hit with a cup in hand is the cup's: holdPose0 thumps it down, CUP_HIT)
        if (out && ph.strokes.every((x) => x.kind === 'hit') && (cupHeld('L') || cupHeld('R'))) out = null;
      }
    }
    this.phraseHands.set(ph, out);
    return out;
  }
  /** CUP_SETTLE: a cup set down with one hand in an insert on it (look-dev: globalThis.__toyAB.cupsettle = false, off) */
  private settleIn(e: { prop: string; hand: string; t: number }) {
    if (e.hand === 'B' || !CUP_PROPS.has(e.prop) || !abOn('cupsettle')) return false;
    const sh = this.scene.director.shot(e.t + PUT.carry);
    return sh.kind === 'insert' && sh.prop === e.prop;
  }
  /** a put-down's withdraw (s from the landing): CUP_SETTLE's in an insert on the cup, PUT.back otherwise */
  private putBackOf(e: { prop: string; hand: string; t: number }) {
    return this.settleIn(e) ? PUT_REST.cup + CUP_SETTLE.back : PUT.back;
  }
  /** TEMPLE_POSED: the index's tip (world) of a posed hand */
  private indexTip(c: ToyCharacter, s: 'L' | 'R') {
    const H = c.hands[s];
    H.frame.updateWorldMatrix(true, false);
    const cap = handCapsules(H.bones, H.mirror).find((x) => x.bone === 3)!;
    return cap.b.clone().applyMatrix4(H.frame.matrixWorld);
  }
  /** TEMPLE_POSED: the hand `s`, `kT` of the way at the temple, put at the posed head's own temple, and the body posed again */
  private templeRound(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', kT: number) {
    const T = TEMPLE_POSED, S1 = c.S / 1.45, sg = s === 'L' ? 1 : -1;
    c.headGroup.updateWorldMatrix(true, false);
    const M = c.headGroup.matrixWorld;
    const hk = V().setFromMatrixScale(M).x;
    const F = FACE[c.id].cranium;
    const ctr = V(...F.c).applyMatrix4(M);
    // (the cranium's surface along `dir`, in head space, then out `gap` past it)
    const dH = V(sg * T.dir[0], T.dir[1], T.dir[2]).normalize();
    const rS = 1 / Math.hypot(dH.x / F.r[0], dH.y / F.r[1], dH.z / F.r[2]);
    const want = ctr.clone().addScaledVector(dH.clone().transformDirection(M), rS * hk + T.gap * S1);
    const hf = V(0, 0, 1).transformDirection(M);
    const dyaw = clamp(lerpAngle(0, Math.atan2(hf.x, hf.z) - body.yaw, 1), -T.turnMax, T.turnMax);
    const arm = body.arms[s];
    for (let r = 0; r < T.rounds; r++) {
      const tip = this.indexTip(c, s);
      if (r === 0 && Math.abs(dyaw) > 1e-4) {
        // (turned with the head about the fingertip: the hand's frame was set by the body's facing)
        const q = new THREE.Quaternion().setFromAxisAngle(UP, dyaw * kT);
        arm.wrist.sub(tip).applyQuaternion(q).add(tip);
        arm.hand = q.multiply(arm.hand);
      }
      arm.wrist.addScaledVector(want.clone().sub(tip), kT);
      c.pose(body);
    }
    if (kT < 1) {
      const o = want.clone().sub(ctr).setY(0);
      if (o.lengthSq() > 1e-8) {
        arm.wrist.addScaledVector(o.normalize(), T.arc * S1 * Math.sin(Math.PI * kT));
        c.pose(body);
      }
    }
    this.clearOfHead(c, body, s, T.clear, T.clearRounds);
  }
  /**
   * HEAD_CLEAR / TEMPLE_POSED: every part of the posed hand `s` kept `clear` m (at S 1.45) off the bare head (sculpt-face.ts
   * headExact, the QA's lower face too), the wrist pushed out along the head's normal at the deepest point, in up to `rounds`
   * rounds, posing the body again each round
   */
  private clearOfHead(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', clear: number, rounds: number) {
    const S1 = c.S / 1.45;
    const arm = body.arms[s];
    c.headGroup.updateWorldMatrix(true, false);
    const hk = V().setFromMatrixScale(c.headGroup.matrixWorld).x;
    let field = TEMPLE_FIELD.get(c.id);
    if (!field) TEMPLE_FIELD.set(c.id, (field = headExact(c.id)));
    const H = c.hands[s];
    for (let it = 0; it < rounds; it++) {
      c.headGroup.updateWorldMatrix(true, false);
      H.frame.updateWorldMatrix(true, false);
      const inv = c.headGroup.matrixWorld.clone().invert();
      const kH = V().setFromMatrixScale(H.frame.matrixWorld).x;
      // (out along the normals of every point inside, each by how far in: by the deepest point's alone, the way out flipped
      // between two fingers from one sub-frame to the next and the wrist strobed 3 px, 16 at 45.20 in 9:16)
      // (`headclear` off: the deepest point's normal alone, as TEMPLE_POSED had it)
      const avg = abOn('headclear');
      let worst = 0;
      const e = 0.002, f = field;
      const dir = V();
      for (const cap of handCapsules(H.bones, H.mirror)) for (const u of [0, 0.5, 1]) {
        const q = cap.a.clone().lerp(cap.b, u).applyMatrix4(H.frame.matrixWorld).applyMatrix4(inv);
        const need = clear * S1 + (cap.ra + (cap.rb - cap.ra) * u) * kH - f(q.x, q.y, q.z) * hk;
        if (need <= 0 || (!avg && need <= worst)) continue;
        worst = Math.max(worst, need);
        const n = V(f(q.x + e, q.y, q.z) - f(q.x - e, q.y, q.z), f(q.x, q.y + e, q.z) - f(q.x, q.y - e, q.z), f(q.x, q.y, q.z + e) - f(q.x, q.y, q.z - e));
        if (!avg) dir.set(0, 0, 0);
        if (n.lengthSq() > 1e-12) dir.addScaledVector(n.normalize(), avg ? need : 1);
      }
      if (worst < 1e-4 || dir.lengthSq() < 1e-12) break;
      arm.wrist.addScaledVector(dir.normalize().transformDirection(c.headGroup.matrixWorld), worst);
      c.pose(body);
    }
  }
  private actingHands(plan: ActorPlan, body: BodyPose, t: number, f: StageFrame, seated: boolean, sitBlend: number) {
    // (HAND_LAG: a two-handed phrase's second hand plays it HAND_LAG.delay behind, so it's still up as the phrase ends for the first)
    const lagOn = animOn('handlag');
    let phs = actingOf(this.scene).phraseAt(plan.id, t);
    if (lagOn) for (const p of actingOf(this.scene).phraseAt(plan.id, t - HAND_LAG.delay)) if (p.hand === 'B' && !phs.includes(p)) phs = [...phs, p];
    if (!phs.length) return;
    const c = plan.c;
    const other = this.otherActor(plan.id, f);
    // (the cups standing on the table, not in anyone's hand: a seated gesture rides over them, gestures.ts GESTURE_SIZE)
    const cups: THREE.Vector3[] = [];
    if (sitBlend > 0.5) for (const name of ['glass', 'mug', 'mug2', 'carton']) {
      if (this.ctx?.present && !this.ctx.present(name)) continue;
      if (Object.values(f.state.actors).some((x) => x.hold.L === name || x.hold.R === name)) continue;
      const m = propMatrix(name, this.droppedAtBefore(plan, name, t));
      if (m) cups.push(new THREE.Vector3().setFromMatrixPosition(m));
    }
    const env = { other: other ? this.targetPoint(other, f, null) : null, seated: sitBlend > 0.5, head: approxHead(c, body), cups, habit: this.habitW.get(body) ?? 0 };
    for (const ph of phs) {
      const hands = this.handsForPhrase(plan, ph);
      if (!hands) continue;
      const target = { L: body.arms.L, R: body.arms.R };
      let w = 0;
      // (HAND_LAG: the second hand of a two-handed phrase, at its own moment of it)
      const trail = lagOn && ph.hand === 'B' && hands.length === 2 ? this.trailHand(plan, ph) : null;
      const wOf = { L: 0, R: 0 };
      for (const s of hands) {
        const g = phraseArm(c, body, s, ph, s === trail ? t - HAND_LAG.delay : t, env);
        if (!g) continue;
        target[s] = g.arm;
        w = trail ? Math.max(w, g.w) : g.w;
        wOf[s] = g.w;
      }
      if (w <= 0) continue;
      // (each hand's weight: the phrase's, or with a trailing hand its own)
      const wS = (s: 'L' | 'R') => (trail ? wOf[s] : w);
      // (seated, a hand between the lap and the table goes up over the table's edge, never through it: lapMix)
      // (HAND_TURN: the way the forearm turns, where the two ways round are near equal)
      const turn = abOn('handturn');
      const mixAt = (u: number) => (seated ? lapMix(c, body.arms, target, u, GESTURE_LAP_BACK, turn) : mixArms(body.arms, target, u, turn));
      const mixed = trail && wOf.L !== wOf.R ? (() => { const mL = mixAt(wOf.L), mR = mixAt(wOf.R); return { L: mL.L, R: mR.R }; })() : mixAt(w);
      // (seated, up off the table and back down onto it on an arc, not along it: straight, a hand going to the chest brushed
      // the other resting on the table, 16's June at 20.5 s)
      if (seated) for (const s of hands) if (wS(s) > 0 && wS(s) < 1) mixed[s].wrist.addScaledVector(UP, PHRASE_ARC * (c.S / 1.45) * Math.sin(Math.PI * wS(s)));
      // (standing, back down to the hanging hand out round the hip, not through it: from a laugh's hand on the chest straight
      // down, Felix's hand went 1.9 cm through his pelvis, 15 at 5.75: PHRASE_OUT; only on the way down: on the way up the
      // elbow went out into the kettle beside him, 15 at 3.29)
      if (!seated && t > ph.strokes[ph.strokes.length - 1].tH && ph.strokes[ph.strokes.length - 1].kind === 'self') for (const s of hands) if (wS(s) > 0 && wS(s) < 1) mixed[s].wrist.addScaledVector(leftOf(body.yaw), (s === 'L' ? 1 : -1) * PHRASE_OUT * (c.S / 1.45) * Math.sin(Math.PI * wS(s)));
      for (const s of hands) body.arms[s] = mixed[s];
      // (WALL_KEEP: standing, a stroke's wrist kept off the room's walls, softly, by the phrase's weight)
      if (!seated && abOn('wallkeep')) for (const s of hands) wallKeep(body.arms[s].wrist, ss(0, WALL_KEEP.on, wS(s)), c.S / 1.45, body.yaw, body.pelvis);
      // (PHRASE_TABLE: each hand's phrase weight, seated)
      if (seated) for (const s of hands) this.phraseW.set(`${plan.id}|${s}`, Math.max(this.phraseW.get(`${plan.id}|${s}`) ?? 0, wS(s)));
      // (TEMPLE_POSED: the index's share at the temple, placed on the posed head after the face is solved)
      const kT = templeShare(ph, t);
      if (kT > 0 && TEMPLE_POSED_ON && abOn('temple')) for (const s of hands) this.templeNow.set(`${plan.id}|${s}`, kT);
      // (standing at the kitchen run, a gesturing hand on its way up from hanging and back stays over the counter's top, not
      // into its front: June's hand rose through it gesturing from the stove, 14 at 8.4 and 10.2; COUNTER_CLEAR_GESTURE)
      if (!seated) for (const s of hands) {
        const wr = body.arms[s].wrist, G = COUNTER_CLEAR_GESTURE;
        const inside = Math.min(wr.x - KITCHEN.x0, KITCHEN.x1 - wr.x, KITCHEN.zFront + G.edge - wr.z);
        const k2 = clamp((inside + G.ease) / G.ease, 0, 1) * ss(0, G.wUp, wS(s));
        const min = KITCHEN.counterTop + G.h * (c.S / 1.45);
        if (k2 > 0 && wr.y < min) wr.y += (min - wr.y) * k2;
      }
    }
  }

  // ---------------------------------------------------------------- gestures
  /** CUES and LOOK_FROM per actor (once per scene): the gestures and looks the stage directions ask for */
  private cueLists = new Map<CastId, { gest: { t0: number; t1: number; name: string }[]; looks: { t0: number; t1: number; name: string }[] }>();
  private cues(plan: ActorPlan) {
    let out = this.cueLists.get(plan.id);
    if (out) return out;
    out = { gest: [], looks: [] };
    const T = this.scene.timing;
    for (const e of T.events) {
      if (e.kind !== 'direction' || !new RegExp(`\\b${plan.id}\\b`).test(e.text)) continue;
      // (the walk the direction comes with, if any; and none where the blocking scripts a gesture of theirs round it)
      const w = (this.walks.get(plan.id) ?? []).find((x) => x.t0 >= e.t - 0.1 && x.t0 <= e.t + 0.5);
      const arrive = w ? w.t1 : e.t;
      const scripted = T.events.some((x) => x.kind === 'do' && Math.abs(x.t - e.t) < 2 && new RegExp(`^${plan.id}\\s+gesture\\b`).test(x.text.trim()));
      if (!scripted) for (const c of CUES) if (c.re.test(e.text)) {
        const t0 = w ? arrive - c.lead : e.t + c.lead;
        out.gest.push({ t0, t1: t0 + c.dur, name: c.name });
      }
      if (LOOK_FROM.re.test(e.text)) {
        const next = T.lines.find((l) => l.t0 >= e.t - 0.05 && l.speaker !== plan.id)?.speaker;
        const others = this.scene.cast.filter((o) => o !== plan.id && this.plans.has(o as CastId)).sort((a, b) => (a === next ? 1 : 0) - (b === next ? 1 : 0));
        let t0 = arrive - LOOK_FROM.lead;
        others.forEach((o, k) => {
          const last = k === others.length - 1;
          out!.looks.push({ t0, t1: last ? t0 + LOOK_FROM.hold * 2 : t0 + LOOK_FROM.hold, name: o });
          t0 += LOOK_FROM.hold;
        });
      }
    }
    this.cueLists.set(plan.id, out);
    return out;
  }
  /** POINT_HOLD: each scripted point cued with a line, held to the line's end (once per scene, lazily) */
  private pointHoldLists = new Map<CastId, { t0: number; t1: number; jabs: number[] }[]>();
  private pointHolds(plan: ActorPlan) {
    let out = this.pointHoldLists.get(plan.id);
    if (out) return out;
    out = [];
    const dt = 1 / 60;
    let was = false;
    for (let t = 0; t <= this.scene.timing.duration; t += dt) {
      const g = this.scene.blocking.at(t).actors[plan.id]?.gesture;
      const on = !!g && g.name === 'point';
      if (on && !was) {
        const t0 = t - g!.u * GESTURE;
        const l = this.scene.timing.lines.find((x) => x.speaker === plan.id && Math.abs(x.t0 - t0) < POINT_HOLD.cue);
        if (l) {
          const t1 = Math.max(t0 + GESTURE, Math.min(t0 + POINT_HOLD.max, l.t1 + POINT_HOLD.after));
          // (VOICE_WORDS: on the words as the voice says them, acting.ts wordTimes)
          const vt = wordTimes(l);
          const jabs = l.words.map((w, i) => ({ w, t: vt[i][0] })).filter(({ w, t }) => t > t0 + POINT_HOLD.up * GESTURE && t < t1 - POINT_HOLD.down * GESTURE && POINT_HOLD.re.test(w.text)).map(({ t }) => t);
          out.push({ t0, t1, jabs });
        }
      }
      was = on;
    }
    this.pointHoldLists.set(plan.id, out);
    return out;
  }
  /** the gesture at t: a held point (POINT_HOLD), the blocking's, else a stage direction's (CUES) */
  private gestureAt(plan: ActorPlan, st: ActorState, t: number): { name: string; u: number } | null {
    for (const h of this.pointHolds(plan)) {
      if (t < h.t0 || t >= h.t1) continue;
      const x = t - h.t0, G = GESTURE, P = POINT_HOLD;
      return { name: 'point', u: x < P.up * G ? x / G : t > h.t1 - P.down * G ? 1 - (h.t1 - t) / G : P.up };
    }
    if (st.gesture) return st.gesture;
    for (const g of this.cues(plan).gest) if (t >= g.t0 && t < g.t1) return { name: g.name, u: (t - g.t0) / (g.t1 - g.t0) };
    return null;
  }

  private gesture(plan: ActorPlan, body: BodyPose, name: string, u: number, f: StageFrame, ctx: PerformCtx, at: { yaw: number }, seated: boolean) {
    const c = plan.c;
    const env = ss(0, 0.25, u) * (1 - ss(0.72, 1, u));
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const D = c.dims;
    const shR = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, -1);
    const shL = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, 1);
    const set = (s: 'L' | 'R', wrist: THREE.Vector3, hand: THREE.Quaternion, fingers: FingerPose, w = env) => {
      const a = body.arms[s];
      a.wrist.lerp(wrist, w);
      a.hand.slerp(hand, w);
      a.fingers = mixFingers(a.fingers ?? HANDS.rest, fingers, w);
    };
    const other = this.otherActor(plan.id, f);
    const tp = other ? this.targetPoint(other, f, null) : null;
    switch (name) {
      case 'point': {
        // with the hand on the target's side (the right arm pointing across to the left ran through the chest: 08's
        // Felix at the counter pointing at June), unless that hand is busy
        const toT = tp ? tp.clone().sub(body.pelvis).setY(0) : fw.clone();
        let ps: 'L' | 'R' = toT.dot(lft) > 0 ? 'L' : 'R';
        if (this.holdsAny(plan, f.t) && this.heldIn(plan, f.t, ps)) ps = ps === 'L' ? 'R' : 'L';
        const shP = ps === 'L' ? shL : shR;
        const dir = tp ? tp.clone().sub(shP).normalize() : fw.clone();
        // (no further across the body than POINT_ACROSS: the free hand on the far side, its target's hand holding a mug,
        // pointed right across the chest, 16's Felix at 30.1 s)
        const out = lft.clone().multiplyScalar(ps === 'L' ? 1 : -1);
        const h = Math.hypot(dir.x, dir.z);
        const ang = Math.atan2(dir.dot(out), dir.dot(fw));
        // (POINT_WARN: at someone well across the body, a raised index out to the hand's own side at the head's height, the
        // palm to them, the body in off the chair back: held to POINT_ACROSS, the point was a forearm laid over his chest,
        // the hand inside his outline, critic r10's gap 1, 16's Felix at 30.17-30.92)
        if (h > 1e-6 && tp && ang < -POINT_ACROSS - POINT_WARN.across) {
          // (gestures.ts AIM_POINT: the chest turned toward them, the forearm and index on a line through them, out from the
          // drawn-back cock over POINT_WARN.jab of the gesture; the shoulders up)
          const rel = lerpAngle(0, Math.atan2(tp.x - body.pelvis.x, tp.z - body.pelvis.z) - body.yaw, 1);
          body.spine = { ...body.spine, twist: (body.spine?.twist ?? 0) + Math.sign(rel) * Math.min(AIM_POINT.twistMax, -ang * AIM_POINT.twist) * env };
          let kJ = POINT_WARN.over * Math.sin(Math.PI * clamp((u - POINT_WARN.jab[1]) / 0.14, 0, 1)) + ss(POINT_WARN.jab[0], POINT_WARN.jab[1], u);
          // (POINT_HOLD: the jab again on a later "Don't")
          for (const h of this.pointHolds(plan)) for (const tj of h.jabs) kJ += POINT_WARN.over * POINT_HOLD.rejab * Math.sin(Math.PI * clamp((f.t - tj + POINT_HOLD.rejabDur / 2) / POINT_HOLD.rejabDur, 0, 1));
          // (POINT_LIVE: the hold settles and drifts)
          let live: PointLive | undefined;
          if (abOn('pointhold'))
            for (const h of this.pointHolds(plan)) {
              if (f.t < h.t0 || f.t >= h.t1) continue;
              const L = POINT_LIVE, ts = h.t0 + L.from * GESTURE, te = h.t1 - POINT_HOLD.down * GESTURE;
              const crit = (x: number) => (x <= 0 ? 0 : 1 - (1 + x / L.tau) * Math.exp(-x / L.tau));
              let sk = crit(f.t - ts);
              for (const tj of h.jabs) {
                const w = ss(tj - POINT_HOLD.rejabDur / 2, tj, f.t);
                sk = sk * (1 - w) + crit(f.t - tj) * w;
              }
              const dk = minJerk(clamp((f.t - ts) / Math.max(0.3, te - ts), 0, 1));
              live = { settle: L.settle * sk, back: L.back * sk, yaw: L.yaw * dk, pitch: L.pitch * dk };
            }
          const a = aimPointArm(c, body, ps, tp, kJ, live);
          set(ps, a.wrist, a.hand, a.fingers ?? HANDS.point);
          body.arms[ps].pole = (body.arms[ps].pole ?? V(0, -1, 0)).clone().lerp(a.pole ?? V(0, -1, 0), env);
          for (const s2 of ['L', 'R'] as const) body.arms[s2].shrug = (body.arms[s2].shrug ?? 0) + POINT_WARN.shrug * env;
        } else {
          if (h > 1e-6 && ang < -POINT_ACROSS) {
            const a2 = -POINT_ACROSS;
            const hd = fw.clone().multiplyScalar(Math.cos(a2)).addScaledVector(out, Math.sin(a2)).multiplyScalar(h);
            dir.set(hd.x, dir.y, hd.z).normalize();
          }
          set(ps, shP.clone().addScaledVector(dir, (D.upper + D.fore) * 0.88), frameZY(dir, UP), HANDS.point);
        }
        if (seated) body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + POINT_WARN.lean * env };
        break;
      }
      case 'raise': {
        if (this.holdsAny(plan, f.t)) break;
        // an open hand raised toward the other
        const dir = tp ? tp.clone().sub(shR).setY(0).normalize() : fw.clone();
        const wrist = shR.clone().addScaledVector(dir, D.fore * 0.95).addScaledVector(UP, D.upper * 0.15).addScaledVector(lft, -0.04);
        set('R', wrist, frameZY(UP.clone().addScaledVector(dir, 0.3), dir.clone().negate()), HANDS.pinch, env);
        body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) - 0.06 * env };
        break;
      }
      case 'shrug':
      case 'spread': {
        for (const s of ['L', 'R'] as const) {
          const sg = s === 'L' ? 1 : -1;
          const sh = s === 'L' ? shL : shR;
          const wrist = sh.clone().addScaledVector(UP, -D.upper * 0.7).addScaledVector(fw, D.fore * 0.75).addScaledVector(lft, sg * 0.1);
          // (seated at the table, spread over it, and clear of it: out to the side at the top's height, a hand resting at
          // its corner was carried off it, held up on it by the top until it came clear and then dropped, 2-8 cm between
          // frames against 5 m/s inside them, Felix in 02 at 43.3 and 44.3 s and 07 at 14.1 s)
          if (seated) {
            const [x0, z0, x1, z1] = TABLE.rect;
            wrist.x = clamp(wrist.x, x0 + SPREAD_SEAT.edge, x1 - SPREAD_SEAT.edge);
            wrist.z = clamp(wrist.z, z0 + SPREAD_SEAT.edge, z1 - SPREAD_SEAT.edge);
            wrist.y = Math.max(wrist.y, TABLE.top + SPREAD_SEAT.up * (c.S / 1.45));
          }
          set(s, wrist, frameZY(fw.clone().addScaledVector(lft, sg * 0.6), lft.clone().multiplyScalar(-sg).add(V(0, -0.9, 0))), HANDS.open);
          body.arms[s].shrug = (body.arms[s].shrug ?? 0) + (name === 'shrug' ? 1 : 0.3) * env;
        }
        break;
      }
      case 'laugh': {
        body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) - 0.12 * env };
        body.pelvis.y += 0.006 * Math.sin(u * Math.PI * 9) * env;
        break;
      }
      case 'rub-eyes':
      case 'facepalm': {
        // (in and out over RUB.inOut of the gesture, not the default quarter: it rose in 2 frames, critic r5)
        const envR = ss(0, RUB.inOut[0], u) * (1 - ss(RUB.inOut[1], 1, u));
        // with a free hand (the right unless it holds something: holding his mug, Felix's rub never showed, 16 at 45.2 s);
        // the head dips into it and the eyes shut (faceFor: RUB), the hand rubs side to side
        const rs: 'L' | 'R' = this.heldIn(plan, f.t, 'R') && !this.heldIn(plan, f.t, 'L') ? 'L' : 'R';
        const head = approxHead(c, body);
        const S1 = c.S / 1.45;
        const rub = name === 'rub-eyes' ? Math.sin(u * Math.PI * 2 * RUB.rubs) * RUB.side * S1 : 0;
        // (over the eye on the hand's own side, the knuckles at the eye: RUB.up, RUB.out)
        const target = head.clone().addScaledVector(fw, (name === 'facepalm' ? 0.13 : RUB.fwd) * S1).addScaledVector(UP, (name === 'facepalm' ? 0.02 : RUB.up) * S1).addScaledVector(lft, rub + (name === 'facepalm' ? 0 : (rs === 'L' ? 1 : -1) * RUB.out * S1));
        const sdx = rs === 'L' ? 1 : -1;
        if (name === 'rub-eyes') {
          // (RUB.brow: in from the temple's side, the fingers across the forehead, their tips curled onto the brow, the palm
          // arched off the skin, the thumb at the temple: up in front of the face, the flat hand read as a paddle held like a
          // salute, critic r10 at 16 45.75; pixar-body's HANDS.brow and placement)
          const wrist = target.clone().addScaledVector(lft, sdx * RUB.brow.side * S1).addScaledVector(UP, RUB.brow.up * S1).addScaledVector(fw, RUB.brow.fwd * S1);
          set(rs, wrist, frameZY(lft.clone().multiplyScalar(-sdx).addScaledVector(UP, 0.35).addScaledVector(fw, -RUB.brow.back), fw.clone().addScaledVector(UP, 0.3)), HANDS.brow, envR);
          // (up and back down on an arc out in front and to the side of the face, round it: straight up from the table, the fist
          // rose across the chin and nose and read as sinking into the jaw, critic r16 at 16 45.42-45.50; RUB.arc, side2)
          body.arms[rs].wrist.addScaledVector(fw, RUB.arc * S1 * Math.sin(Math.PI * envR)).addScaledVector(lft, sdx * RUB.arc * RUB.side2 * S1 * Math.sin(Math.PI * envR));
        } else {
          const wrist = target.clone().addScaledVector(UP, -0.09 * S1).addScaledVector(fw, 0.02 * S1);
          set(rs, wrist, frameZY(UP.clone().addScaledVector(fw, -0.2), fw.clone()), HANDS.rub, envR);
          // (up and down on an arc out in front of the face and to its side, not straight past the mouth: RUB.arc)
          body.arms[rs].wrist.addScaledVector(fw, RUB.arc * S1 * Math.sin(Math.PI * envR)).addScaledVector(lft, sdx * RUB.arc * RUB.side2 * S1 * Math.sin(Math.PI * envR));
        }
        // (the elbow down and out on its own side)
        body.arms[rs].pole = (body.arms[rs].pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(rs === 'L' ? 0.8 : -0.8).add(V(0, -1, 0)), envR);
        // (HEAD_CLEAR: kept off the posed head once the face is solved)
        if (envR > 0 && abOn('headclear')) this.headNow.add(`${plan.id}|${rs}`);
        break;
      }
      case 'wave': {
        const wrist = shR.clone().addScaledVector(UP, 0.12).addScaledVector(fw, 0.12).addScaledVector(lft, -0.12);
        const wig = Math.sin(u * Math.PI * 8) * 0.35;
        const target = frameZY(UP.clone().addScaledVector(lft, wig), fw.clone().negate());
        // (by way of the hand halfway up, its fingers forward and out: the hanging hand, fingers down and palm in, is half a
        // turn from the wave's, fingers up and palm out, so a straight slerp went round whichever way the wiggle tipped it
        // and the hand flipped over inside a frame, 14-15 cm at every wave's start and end, 20 at 5.7-6.7 and 33-58 s)
        const h0 = body.arms.R.hand.clone();
        const out = lft.clone().negate();
        const mid = frameZY(fw.clone().add(out), UP.clone().multiplyScalar(Math.SQRT1_2).addScaledVector(out, 0.5).addScaledVector(fw, -0.5));
        set('R', wrist, target, HANDS.open);
        body.arms.R.hand.copy(env < 0.5 ? h0.slerp(mid, env * 2) : mid.slerp(target, env * 2 - 1));
        break;
      }
      case 'count': {
        const wl = shL.clone().addScaledVector(fw, 0.18).addScaledVector(UP, -0.12).addScaledVector(lft, -0.08);
        set('L', wl, frameZY(UP.clone().addScaledVector(fw, 0.3), fw.clone().negate()), HANDS.open);
        const wr = wl.clone().addScaledVector(lft, -0.06).addScaledVector(fw, 0.05).addScaledVector(UP, 0.04 * Math.sin(u * Math.PI * 6));
        set('R', wr, frameZY(fw.clone().addScaledVector(lft, 0.7), UP), HANDS.point);
        break;
      }
      case 'lean-in':
      case 'sit-back':
        break; // persistent (leanAt)
      case 'nod':
      case 'shake': {
        // (the head: two nods, or a shake twice each way, eased in and out over the gesture: NOD_SHAKE)
        const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
        const e2 = Math.sin(Math.PI * clamp(u, 0, 1));
        if (name === 'nod') this.headAdd.set(body, { ...h, pitch: h.pitch + NOD_SHAKE.nod * e2 * Math.max(0, Math.sin(u * Math.PI * 2 * NOD_SHAKE.nods)) });
        else this.headAdd.set(body, { ...h, yaw: h.yaw + NOD_SHAKE.shake * e2 * Math.sin(u * Math.PI * 2 * NOD_SHAKE.shakes), pitch: h.pitch + 0.02 * e2 });
        break;
      }
      case 'sip':
        break; // handled with the held cup (handsAndProps)
    }
    void seated;
    void at;
    void ctx;
  }

  // ---------------------------------------------------------------- props in hand
  private handsAndProps(plan: ActorPlan, body: BodyPose, st: ActorState, t: number, ctx: PerformCtx, holds: PropHold[], at: { x: number; z: number; yaw: number; seat?: unknown }, seated: boolean): Set<'L' | 'R'> {
    const busy = new Set<'L' | 'R'>();
    const c = plan.c;
    this.seatedNow.set(plan.id, seated);
    this.reachGoals.delete(plan.id);
    for (const s of ['L', 'R'] as const) {
      this.liftK.delete(`${plan.id}|${s}`);
      this.freeK.delete(`${plan.id}|${s}`);
    }
    // what each hand holds right now, from my plan (the Blocking says held/not; the plan says which hand)
    const held = new Map<string, HandEvent>();
    let lastPut: { e: HandEvent; t: number } | null = null;
    let lastPick: HandEvent | null = null;
    for (const e of plan.hands) {
      // (a cup's put-down sets off PUT_CALM.early before its event, landing when it always did)
      if (e.t - (e.verb === 'drop' ? putEarly(e.prop) : 0) > t) continue;
      if (e.verb === 'hold') {
        held.set(e.prop, e);
        lastPick = e;
      } else {
        held.delete(e.prop);
        lastPut = { e, t: e.t };
      }
    }
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const D = c.dims;
    // the put-down in progress: carry to the spot, release, withdraw
    // (a put-down seeded at the first frame, as a side question replays its scene's staging, is already done)
    if (lastPut && lastPut.t > 0.05 && t < lastPut.t + PUT.carry + Math.max(PUT.back, CUP_PROPS.has(lastPut.e.prop) ? PUT_CALM.leanOut : 0) + SETTLE.tail && lastPut.e.verb !== 'give') {
      const e = lastPut.e;
      // the landing exactly as the set will lay the prop once it's let go (the phone face down, the letter as set)
      const spotM = propMatrix(e.prop, st.to, this.facedownAt(e.prop, e.t + PUT.carry + 0.02));
      const flip = this.slabFlip(plan, e);
      const u = (t - e.t + putEarly(e.prop)) / (PUT.carry + putEarly(e.prop));
      const hands: ('L' | 'R')[] = e.hand === 'B' ? ['R', 'L'] : [e.hand];
      // standing, a two-handed prop set down out on the table (June's box): bend in over it, both hands' grips at the
      // landing within the arms' reach, and straighten as the hands come away
      if (spotM && !seated && e.hand === 'B') {
        const lean0 = body.spine?.lean ?? 0;
        const arm = (c.dims.upper + c.dims.fore) * BOX_BEND.arm;
        const far = (L: number) => Math.max(...hands.map((h) => shoulderAt(c, body.pelvis, body.yaw, lean0 + L, h === 'L' ? 1 : -1).distanceTo(this.handForGrip(c, h, spotM.clone().multiply(this.gripFor(ctx, e.prop, h, true)), e.prop).wrist)));
        const L = leanToReach(BOX_BEND.max, (l) => far(l) - arm);
        const env = u < 1 ? minJerk(clamp(u / 0.7, 0, 1)) : 1 - minJerk(clamp((t - e.t - PUT.carry) / PUT.back, 0, 1));
        if (L > 0) body.spine = { ...body.spine, lean: lean0 + L * env };
        if (env > 0) this.reachGoals.set(plan.id, u < 1 ? { hands, cap: REACH_LEAN.stand * env } : { hands, cap: REACH_LEAN.stand, at: {}, scale: env });
      }
      for (const s of hands) {
        busy.add(s);
        // (the table's lift comes back to the hand as it withdraws, not at once when it's free)
        if (u >= 1) {
          // (over the withdraw's first third: a hand let go of 2 cm into the top comes up out of it at once, but eased)
          const kw = minJerk(clamp((t - e.t - PUT.carry) / (PUT.back * 0.3), 0, 1));
          this.liftK.set(`${plan.id}|${s}`, kw);
          this.freeK.set(`${plan.id}|${s}`, kw);
        } else this.freeK.set(`${plan.id}|${s}`, 0);
        const gUse0 = spotM ? this.spinGrip(plan, this.holdBefore(plan, e), s, this.gripFor(ctx, e.prop, s, e.hand === 'B', flip)) : null;
        // (a page or a phone laid flat on the table: the hand tilted on its grip so the wrist comes down above the top, not
        // under it; the prop turns in the hand to match over the carry, so it still lands flat: held as the set's grip lays
        // it, the wrist was 2 cm under the top, the hand stopped above it and the letter jumped 7 cm to its spot as it was
        // let go, 01's Felix at 28.4 s)
        // (and let go of just above the top, so the fingers pinching its edge never go into the wood: 1.3 cm in, 01 at 28.38 s)
        const landM = spotM && SLAB_TILT.props.has(e.prop) && e.hand !== 'B' ? new THREE.Matrix4().makeTranslation(0, SLAB_TILT.hover * (c.S / 1.45), 0).multiply(spotM) : spotM;
        // (a page laid face down turns over in the hand over the carry, about its long side through the corner held, so the
        // hand stays the right way up and lays it from above: turned over with the page, as the set turns it, the hand came
        // down upside down and its knuckles went 2.5 cm into the table, 19's Felix at 37.5 s)
        // (and a page laid face up the same way: held as the set's grip has it, the hand lay palm up UNDER the page and went 2.9
        // cm into the table, 01's Felix at 28.38 s)
        // (held flat on its back (GRIPS.page) a page laid face down already has the hand on top: only face up does it turn)
        const landsDown = this.facedownAt(e.prop, e.t + PUT.carry + 0.02);
        const faceDown = e.prop === 'letter' && e.hand !== 'B' && (gripKind(e.prop, s) === 'page' ? !landsDown : landsDown || LETTER_TURN_FACEUP);
        const turned = (g: THREE.Matrix4 | null, k: number) => {
          if (!g || !faceDown || k <= 0) return g;
          const p = V().setFromMatrixPosition(g);
          return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationY(-Math.PI * k)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).multiply(g);
        };
        const gTurned = turned(gUse0, 1);
        const tilt = landM && gTurned && e.hand !== 'B' ? this.slabTilt(c, s, landM, gTurned, e.prop) : null;
        const kTilt = u < 1 ? minJerk(clamp(u / 0.6, 0, 1)) : 1;
        const gNow = turned(gUse0, kTilt);
        const gUse = gNow && tilt ? gNow.clone().multiply(new THREE.Matrix4().makeRotationAxis(tilt.axis, tilt.angle * kTilt)) : gNow;
        const gLand = gTurned && tilt ? gTurned.clone().multiply(new THREE.Matrix4().makeRotationAxis(tilt.axis, tilt.angle)) : gTurned;
        const target = landM && gLand ? this.handForGrip(c, s, landM.clone().multiply(gLand), e.prop) : null;
        // (a page held flat: its fingers kept flat on it as the hand tips up onto them, PAGE_LAY)
        // (and a phone in the palm the same: tipped with the hand, the fingertips went 2.3 cm into the table, 12 at 1.40, 02 at 14.47)
        const flatK = gripKind(e.prop, s) === 'page' || gripKind(e.prop, s) === 'palm';
        if (target && gripKind(e.prop, s) === 'palm') target.fingers = PHONE_LAY;
        if (target && tilt && flatK) target.fingers = flatOnPage(target.fingers ?? HANDS.flat, tilt.angle);
        const goalW = u >= 1 ? this.reachGoals.get(plan.id) : undefined;
        if (goalW?.at && target) goalW.at[s] = { wrist: target.wrist.clone(), hand: target.hand.clone() };
        // (a landing at the arm's full stretch: lean in a touch over the carry, back as the hand withdraws)
        if (target && e.hand !== 'B') {
          const lean0 = body.spine?.lean ?? 0;
          const arm = (c.dims.upper + c.dims.fore) * (seated ? PUT_LEAN.arm : PUT_LEAN.standArm);
          const L = leanToReach(seated ? PUT_LEAN.max : PUT_LEAN.stand, (l) => c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean0 + l, s).distanceTo(target.wrist) - arm);
          const calm = CUP_PROPS.has(e.prop);
          const env = u < 1 ? minJerk(clamp(u / (calm ? 1 : 0.6), 0, 1)) : 1 - minJerk(clamp((t - e.t - PUT.carry) / (calm ? PUT_CALM.leanOut : PUT.back), 0, 1));
          if (L > 0) body.spine = { ...body.spine, lean: lean0 + L * env };
          if (L > 0 && seated) this.reachLean.set(plan.id, Math.max(this.reachLean.get(plan.id) ?? 0, L * env));
          // (the closing lean only toward the landing: on the way there, out over the spot, the hand fell 3 cm short and the
          // lean that closed it came on at 5 rad/s, the face 3.8 cm in a frame: 13's Felix setting his glass down at 66.4 s)
          // (a cup's, PUT_CALM, measured at the landing from the carry's start and eased in over all of it: the lean the landing
          // needs, not the one each point of the arc needs, which came on with the hand's own speed mid-carry)
          const envR = u < 1 ? (calm ? minJerk(clamp(u, 0, 1)) : minJerk(clamp((u - 0.5) / 0.5, 0, 1))) : env;
          const capR = seated ? REACH_LEAN.seat : REACH_LEAN.stand;
          const atL = { [s]: { wrist: target.wrist.clone(), hand: target.hand.clone() } };
          if (envR > 0) this.reachGoals.set(plan.id, u < 1 && !calm ? { hands: [s], cap: capR * envR } : { hands: [s], cap: capR, at: atL, scale: envR });
        }
        const holdPose = this.holdPose(plan, body, e.prop, s, seated, at, t, st, flip);
        if (!spotM || !gUse || !target) continue;
        const a = body.arms[s];
        if (u < 1) {
          const k = minJerk(u);
          if (e.hand === 'B') {
            // a two-handed prop moves as one piece: its own pose eased from the hold to the spot, both hands on it
            const box0 = this.boxHoldMatrix(plan, body, t);
            const p0 = V(), q0 = new THREE.Quaternion(), p1 = V(), q1 = new THREE.Quaternion(), sc = V();
            box0.decompose(p0, q0, sc);
            spotM.decompose(p1, q1, sc);
            // lift over the table edge on the way: an arc, not a straight line through it
            const now = new THREE.Matrix4().compose(p0.clone().lerp(p1, k).addScaledVector(UP, 0.08 * Math.sin(Math.PI * k)), q0.clone().slerp(q1, k), V(1, 1, 1));
            const r = this.handForGrip(c, s, now.clone().multiply(gUse), e.prop);
            a.wrist.copy(r.wrist);
            a.hand.copy(r.hand);
            a.fingers = holdPose.fingers;
            // the elbows out along the box's sides as it is now (the hold's own pole was for the box at the hip: set down
            // and turned, the forearm went 4-6 cm into the box), from the line between the two grips
            const o: 'L' | 'R' = s === 'L' ? 'R' : 'L';
            const ro = this.handForGrip(c, o, now.clone().multiply(this.gripFor(ctx, e.prop, o, true)), e.prop);
            const lat = (s === 'L' ? r.wrist.clone().sub(ro.wrist) : ro.wrist.clone().sub(r.wrist)).setY(0);
            if (lat.lengthSq() > 1e-6) {
              const dirB = new THREE.Vector3().setFromMatrixPosition(now).sub(body.pelvis).setY(0).normalize();
              a.pole = lat.normalize().multiplyScalar((s === 'L' ? 1 : -1) * 1.4).add(V(0, -0.45, 0)).addScaledVector(dirB, -0.25);
            } else a.pole = holdPose.pole ?? a.pole;
          } else {
            // out over the spot first, turned to how it will lie while it's out there (so a page never sweeps
            // through the chest), then lowered onto it
            const S1 = c.S / 1.45;
            const k1 = minJerk(clamp(u / CARRY_ARC.out, 0, 1)), k2 = minJerk(clamp((u - CARRY_ARC.down) / (1 - CARRY_ARC.down), 0, 1));
            // (from the hold as it was held, clear of the body and over the counter: from the hold's own pose the kettle came in
            // low under the counter's front, which lifted it 15 cm in a few ms, the elbow 9 cm between two frames, 14 at 0.8 s)
            const held0: ArmPose = { ...holdPose, wrist: holdPose.wrist.clone(), hand: holdPose.hand.clone() };
            this.clearOfBody(c, body, s, held0, e.prop, gUse0 ?? gUse, ctx);
            this.clearOfCounter(c, s, held0, e.prop, gUse0 ?? gUse, ctx);
            // (CARRY_ARC.rise: over the spot, no higher and no further out than the run carried needs)
            const run = Math.hypot(target.wrist.x - held0.wrist.x, target.wrist.z - held0.wrist.z);
            const lift = clamp(CARRY_ARC.rise * run, CARRY_ARC.lift[0] * S1, CARRY_ARC.lift[1] * S1);
            const hover = target.wrist.clone().addScaledVector(fwdOf(body.yaw), Math.min(PUT.arc * S1, CARRY_ARC.outRun * run));
            hover.y = Math.min(target.wrist.y + PUT.hover * S1, Math.max(held0.wrist.y, target.wrist.y) + lift);
            a.wrist.copy(held0.wrist.clone().lerp(hover, k1).lerp(target.wrist, k2));
            a.hand.copy(holdPose.hand.clone().slerp(target.hand, k1));
            // (the elbow kept where the hold had it through the carry, and eased to the rest's over the withdraw: left on the
            // rest's from the carry's first frame, the elbow swung and the forearm's lift off the top threw the hand 4 cm, 01's
            // Felix setting the letter down at 27.83; and a low rest elbow at the landing lifted the letter 1.4 cm off its spot)
            if (holdPose.pole) a.pole = holdPose.pole.clone();
            let kOpen = ss(PUT_FINGERS, 1, u);
            if (gripKind(e.prop, s) === 'palm') {
              const gp = a.wrist.clone().add(c.gripLocal(s, 'palm').applyQuaternion(a.hand));
              kOpen = Math.max(kOpen, 1 - ss(PUT_OPEN[0], PUT_OPEN[1], (gp.y - TABLE.top) / (c.S / 1.45)));
            }
            a.fingers = mixFingers(holdPose.fingers ?? HANDS.rest, target.fingers ?? HANDS.open, kOpen);
            const wFree = a.wrist.clone();
            this.clearOfBody(c, body, s, a, e.prop, gUse, ctx);
            this.clearOfCounter(c, s, a, e.prop, gUse, ctx);
            a.wrist.lerp(wFree, ss(PUT_CLEAR_FADE, 1, u));
            this.elbowOver(plan, body, s, a, f0Props(this.lastFrame), e.prop, t);
            // (a page: its thumb by where the page is, out from under it before it lands, PAGE_LAY)
            if (gripKind(e.prop, s) === 'page') a.fingers = flatOnPage(pageFingersAt(c, a.wrist.clone().add(c.gripLocal(s, 'page').applyQuaternion(a.hand))), (tilt?.angle ?? 0) * kTilt);
            else if (flatK && tilt) a.fingers = flatOnPage(a.fingers ?? HANDS.flat, tilt.angle * kTilt);
          }
          if (s === hands[0]) holds.push(attach({ prop: e.prop, grip: null }, c, s, gripKind(e.prop, s), gUse, ctx.grip(e.prop)));
        } else {
          // (SETTLE: back past where it's going and settling there)
          // (PUT_OFF_TOP.rest: set down by its top handle, the hand stays on it a beat before it leaves, inside the same withdraw)
          const rest = PUT_OFF_TOP.props.has(e.prop) ? PUT_OFF_TOP.rest : CUP_PROPS.has(e.prop) ? PUT_REST.cup : 0;
          const back = this.putBackOf(e);
          const k = e.hand === 'B' ? minJerk(clamp((t - e.t - PUT.carry) / PUT.back, 0, 1)) : settled(t - e.t - PUT.carry - rest, back - rest);
          if (e.hand === 'B') {
            // a two-handed let-go: each hand comes off its side outward and up first, then back to the body (straight
            // back, a hand on a wall drew in through the box)
            const S1 = c.S / 1.45;
            const ctr = new THREE.Vector3().setFromMatrixPosition(spotM);
            const out = target.wrist.clone().sub(ctr).setY(0).normalize();
            const off = target.wrist.clone().addScaledVector(out, PUT_OFF.out * S1).addScaledVector(UP, PUT_OFF.up * S1);
            const k1 = minJerk(clamp(((t - e.t - PUT.carry) / PUT.back) / 0.45, 0, 1));
            a.wrist.copy(target.wrist.clone().lerp(off, k1).lerp(a.wrist, k));
          } else if (CUP_PROPS.has(e.prop)) {
            // (a cup let go of: the hand comes off its wall outward and a little up first, then back (straight back from
            // a seated reach, the fingers drew in through the glass, 4.2 cm: 13's Felix at 67.1 s)
            const S1 = c.S / 1.45;
            const ctr = new THREE.Vector3().setFromMatrixPosition(spotM);
            const out = target.wrist.clone().sub(ctr).setY(0);
            if (out.lengthSq() > 1e-8) out.normalize();
            const off = target.wrist.clone().addScaledVector(out, PUT_OFF.out * S1).addScaledVector(UP, PUT_OFF.up * S1);
            const k1 = minJerk(clamp(((t - e.t - PUT.carry - rest) / (back - rest)) / 0.45, 0, 1));
            // (back to a rest in the lap over the table's edge, not through it: straight, the fingers swept under the top
            // and its push threw the hand 3 cm inside a frame, 01's Felix leaving the glass at 97.1 s)
            a.wrist.copy(seated ? lapLerp(c, target.wrist.clone().lerp(off, k1), a.wrist, k) : target.wrist.clone().lerp(off, k1).lerp(a.wrist, k));
          } else if (PUT_OFF_TOP.props.has(e.prop)) {
            const S1 = c.S / 1.45;
            const sh = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, body.spine?.lean ?? 0, s);
            const back = sh.clone().sub(target.wrist).setY(0);
            if (back.lengthSq() > 1e-8) back.normalize();
            const off = target.wrist.clone().addScaledVector(back, PUT_OFF_TOP.back * S1).addScaledVector(UP, PUT_OFF_TOP.up * S1).addScaledVector(lft, (s === 'L' ? 1 : -1) * PUT_OFF_TOP.out * S1);
            const k1 = minJerk(clamp(((t - e.t - PUT.carry - rest) / (PUT.back - rest)) / 0.45, 0, 1));
            a.wrist.copy(target.wrist.clone().lerp(off, k1).lerp(a.wrist, k));
            // (the hold's elbow, KETTLE_POLE, handed back to the chest rule over the withdraw)
            this.elbowLifted.set(s, 1 - clamp(k, 0, 1));
          } else a.wrist.copy(target.wrist.clone().lerp(a.wrist, k));
          a.hand.copy(target.hand.clone().slerp(a.hand, Math.min(1, k)));
          // (CUP_SETTLE: the fingers open off the cup at PUT.back's pace while the wrist goes slower: opened with the slow wrist,
          // still wrapped as it drew away, they dragged 1.4 cm through the glass, 01 at 97.10)
          const kF = this.settleIn(e) ? settled(t - e.t - PUT.carry - rest, PUT.back - rest) : k;
          a.fingers = mixFingers(target.fingers ?? HANDS.open, a.fingers ?? HANDS.rest, Math.min(1, kF));
          if (e.hand !== 'B' && holdPose.pole) a.pole = holdPose.pole.clone().lerp(a.pole ?? V(0, -1, 0), clamp(k, 0, 1));
          this.elbowOver(plan, body, s, a, f0Props(this.lastFrame), e.prop, t);
          if (s === hands[0]) holds.push({ prop: e.prop, grip: null, droppedAt: st.to });
          // (let go: the hand is free again, so it rests on the table top and clears what stands there on its way back)
          busy.delete(s);
        }
      }
    }
    let second: { s: 'L' | 'R'; g: THREE.Matrix4; flip: boolean } | null = null;
    for (const [prop, e] of held) {
      const hands: ('L' | 'R')[] = e.hand === 'B' ? ['R', 'L'] : [e.hand];
      const picking = e.t > 0.05 && t < e.t + PICK.reach + PICK.lift;
      const flip = this.slabFlip(plan, e);
      for (const s of hands) {
        busy.add(s);
        // where it lies, as the set lays it (the phone face down until it's up)
        const fromM = picking ? propMatrix(prop, this.droppedAtBefore(plan, prop, e.t), this.facedownAt(prop, e.t - 0.02)) : null;
        let gUse = this.spinGrip(plan, e, s, this.gripFor(ctx, prop, s, e.hand === 'B', flip));
        // (held up as a microphone, the spoon slides down in the fist to its handle's end, the palm round it: held as it
        // was picked up, 5.5 cm of handle stood out below the hand into the wrist)
        if (prop === 'spoon') {
          const mw = this.micAt(plan, t);
          if (mw > 0) {
            gUse = new THREE.Matrix4().makeTranslation(0, -MIC.palm * mw, -MIC.slide * mw).multiply(gUse);
            // (a host's chin up over the mic: looking down at the laptop, her face came down onto the bowl)
            const h = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
            this.headAdd.set(body, { ...h, pitch: h.pitch - MIC.chin * mw });
          }
        }
        const reachT = fromM ? this.handForGrip(c, s, fromM.clone().multiply(gUse), prop) : null;
        const hp = this.holdPose(plan, body, prop, s, seated, at, t, st, flip);
        const a = body.arms[s];
        if (picking) {
          const target = reachT ?? hp;
          // (a hand reaching for something on the table rests on the top too, and lets go of that as it lifts the prop)
          this.liftK.set(`${plan.id}|${s}`, t < e.t + PICK.reach ? 1 : 1 - minJerk((t - e.t - PICK.reach) / PICK.lift));
          this.freeK.set(`${plan.id}|${s}`, 1 - minJerk(clamp((t - e.t) / (PICK.reach * 0.4), 0, 1)));
          // (a prop out at the arm's full stretch from the chair: lean in over the reach, back as it lifts)
          if (reachT && seated && e.hand !== 'B') {
            const lean0 = body.spine?.lean ?? 0;
            const arm = (c.dims.upper + c.dims.fore) * PUT_LEAN.arm;
            const L = leanToReach(PICK_LEAN, (l) => c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean0 + l, s).distanceTo(reachT.wrist) - arm);
            // (PICK_LEAN_EASE: a little back first, then in over a longer stretch than the hand's reach, and back over the lift)
            const xIn = (t - e.t) / (PICK.reach * PICK_LEAN_EASE.inK);
            const rise = minJerk(clamp(xIn, 0, 1)) - PICK_LEAN_EASE.antic * Math.sin(Math.PI * clamp(xIn / PICK_LEAN_EASE.anticAt, 0, 1));
            // (and all the way back by the lift's end, when the pickup lets go of the body: still leaning there, Felix's head
            // snapped back up in a frame, 13 at 61.87)
            const tPeak = PICK.reach * PICK_LEAN_EASE.inK;
            const env = rise * (1 - minJerk(clamp((t - e.t - tPeak) / (PICK.reach + PICK.lift - tPeak), 0, 1)));
            if (L > 0) body.spine = { ...body.spine, lean: lean0 + L * env };
            if (L > 0) this.reachLean.set(plan.id, Math.max(this.reachLean.get(plan.id) ?? 0, Math.max(0, L * env)));
            // (the reach pass's closing lean only for the reach, let go of over the lift's first `goalOut`: measured on the lift's
            // path up to the reading hold, it leaned in 0.11 rad inside a 60th of a second and back, Felix's face a smear in his
            // close as he lifted the phone to read, 11 at 44.27)
            const kG = 1 - minJerk(clamp((t - e.t - PICK.reach) / (PICK.lift * PICK_LEAN_EASE.goalOut), 0, 1));
            if (env > 0 && kG > 0) this.reachGoals.set(plan.id, { hands: [s], cap: REACH_LEAN.seat * env * kG });
          }
          if (t < e.t + PICK.reach) {
            const k = minJerk((t - e.t) / PICK.reach);
            if (reachT && fromM && SPIN_PROPS.has(prop)) {
              // round the glass, not through it: out to a point just past the grip on the hand's side and a little
              // up (clear of the table top it rested on), then in onto the wall as the fingers close
              const u = (t - e.t) / PICK.reach;
              const S1 = c.S / 1.45;
              const c0 = new THREE.Vector3().setFromMatrixPosition(fromM);
              const away = reachT.wrist.clone().sub(c0).setY(0).normalize();
              const pre = reachT.wrist.clone().addScaledVector(away, PICK_PRE.out * S1).addScaledVector(UP, PICK_PRE.up * S1);
              // (CARRY_ARC's overlap here too: out to the point beside it and in onto it in one move, never stopping between)
              const k1 = minJerk(clamp(u / (PICK_PRE.share + CARRY_ARC.lap), 0, 1)), k2 = minJerk(clamp((u - (PICK_PRE.share - CARRY_ARC.lap)) / (PICK_GRAB.arrive - PICK_PRE.share + CARRY_ARC.lap), 0, 1));
              // (up first: a hand resting beside it lifts clear before it moves round)
              const ky = minJerk(clamp(u / (PICK_PRE.share * 0.5), 0, 1));
              const y0 = a.wrist.y;
              a.wrist.lerp(pre, k1);
              a.wrist.y = y0 + (pre.y - y0) * ky;
              a.wrist.lerp(reachT.wrist, k2);
            } else a.wrist.lerp(target.wrist, k);
            a.hand.slerp(target.hand, k);
            // (round a glass the fingers open once the hand has lifted clear of it, not beside it)
            const kf = SPIN_PROPS.has(prop) ? clamp(((t - e.t) / PICK.reach - 0.3) / 0.4, 0, 1) : Math.min(1, k * 1.5);
            // (and close round it as the hand arrives: they snapped from open to the grip as the lift began, and the hand
            // jumped 3.5 cm with them, 11's Felix taking the phone)
            const kc = SPIN_PROPS.has(prop) && reachT && fromM ? minJerk(ss(PICK_GRAB.close[0], PICK_GRAB.close[1], (t - e.t) / PICK.reach)) : minJerk(clamp(((t - e.t) / PICK.reach - 0.7) / 0.3, 0, 1));
            // (a page closes on it as it lies, the thumb flat beside the fingers (PAGE_LAY), not the hold's thumb under it)
            const grab = gripKind(prop, s) === 'page' && reachT ? reachT.fingers : gripKind(prop, s) === 'palm' ? PHONE_LAY : hp.fingers;
            a.fingers = mixFingers(mixFingers(a.fingers ?? HANDS.rest, HANDS.open, kf), grab ?? HANDS.rest, kc);
            if (s === hands[0]) holds.push({ prop, grip: null });
          } else {
            const k = minJerk((t - e.t - PICK.reach) / PICK.lift);
            a.wrist.copy(target.wrist.clone().lerp(hp.wrist, k));
            // (a phone turned over off the table and up to the face, more than half a turn: the way round held (slerpTurn), or
            // the shorter way flipped mid-lift and the phone's corner jumped 5.5 cm inside a frame, 11 at 44.375, PHONE_READ)
            a.hand.copy(prop === 'phone' && abOn('phoneread') ? slerpTurn(target.hand, hp.hand, k, s) : target.hand.clone().slerp(hp.hand, k));
            // (and lifted on an arc, PHONE_READ.arc: drawn in toward the body low over the top, the elbow sank 2.3 cm into it)
            if (prop === 'phone' && abOn('phoneread')) a.wrist.addScaledVector(UP, PHONE_READ.arc * (c.S / 1.45) * Math.sin(Math.PI * k));
            a.fingers = hp.fingers;
            // (the elbow comes round to the hold's own over the lift: it took it at once as the lift ended)
            a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(hp.pole ?? a.pole ?? V(0, -1, 0), k);
            // (and the hold's clearance of the body comes in with it: applied only once the lift was done, the hand
            // jumped 3 cm, 13's Felix lifting the glass at 61.86 s)
            if (e.hand !== 'B' && k > 0) {
              const a0 = { wrist: a.wrist.clone(), hand: a.hand.clone() };
              this.clearOfBody(c, body, s, a, prop, gUse, ctx, prop === 'phone' && abOn('phoneread') ? 1 - this.readingOf(plan, prop, t, st).read : 1);
              this.clearOfCounter(c, s, a, prop, gUse, ctx);
              a.wrist.copy(a0.wrist.lerp(a.wrist, k));
              a.hand.copy(a0.hand.slerp(a.hand, k));
            }
            // (a page: the thumb comes under it once it's up off the table, PAGE_LAY; a phone's the same, PUT_OPEN)
            if (gripKind(prop, s) === 'page') a.fingers = pageFingersAt(c, a.wrist.clone().add(c.gripLocal(s, 'page').applyQuaternion(a.hand)));
            else if (gripKind(prop, s) === 'palm') {
              const gp = a.wrist.clone().add(c.gripLocal(s, 'palm').applyQuaternion(a.hand));
              a.fingers = mixFingers(hp.fingers ?? HANDS.phone, PHONE_LAY, 1 - ss(PUT_OPEN[0], PUT_OPEN[1], (gp.y - TABLE.top) / (c.S / 1.45)));
            }
            // (taken up from where it lay, not from where the hand is: lifted clear of the table top, the hand closed on it
            // above its rest and it jumped up into the hand as it was taken, 2.1 cm, June's spoon in 09 at 28.43 s)
            const kUp = minJerk(clamp((t - e.t - PICK.reach) / (PICK.lift * PICK_TAKE), 0, 1));
            if (s === hands[0]) holds.push(attach({ prop, grip: null }, c, s, gripKind(prop, s), gUse, ctx.grip(prop), fromM && kUp < 1 ? { rest: fromM, k: kUp } : undefined));
          }
        } else {
          a.wrist.copy(hp.wrist);
          a.hand.copy(hp.hand);
          a.fingers = hp.fingers;
          a.pole = hp.pole ?? a.pole;
          const used = gUse;
          // (a spoon held up as a microphone sits at the mouth by design: pushed clear of the head's rough sphere, the arm
          // went out flat in front of her)
          // (eased off as the microphone comes up, not cut at 0.95: the hand dropped 14 cm, 09's June at 29.38 s)
          if (e.hand !== 'B') {
            // (and a kettle hung low at the side, KETTLE_LIFT, clear of the body by its own path: the chest's clearance, a cylinder
            // through the chest, threw a point beside and behind it out to the front, over the counter, which lifted it 20-30 cm
            // in a frame, 14 at 0.32; eased back in over the lift's last `clearIn`)
            const klC = prop === 'kettle' && !seated ? kettleLiftAt(plan.hands, t) : null;
            const off = prop === 'spoon' ? ss(0.7, 0.98, this.micAt(plan, t)) : klC && klC.s === s ? 1 - ss(KETTLE_LIFT.clearIn, 1, klC.u) : 0;
            if (off < 1) {
              const a0 = { wrist: a.wrist.clone(), hand: a.hand.clone() };
              this.clearOfBody(c, body, s, a, prop, used, ctx, prop === 'phone' && abOn('phoneread') ? 1 - this.readingOf(plan, prop, t, st).read : 1);
              if (off > 0) {
                a.wrist.lerp(a0.wrist, off);
                a.hand.slerp(a0.hand, off);
              }
            }
            this.clearOfCounter(c, s, a, prop, used, ctx);
          }
          if (s === hands[0]) holds.push(attach({ prop, grip: null }, c, s, gripKind(prop, s), used, ctx.grip(prop)));
          if (prop === 'letter' && e.hand !== 'B') second = { s, g: used, flip };
        }
      }
    }
    // (LETTER_TWO: the other hand on the page's other corner)
    this.pageTilt.delete(c);
    const lt2 = second ? this.letterTwoAt(plan, second.s, t, seated, st) : null;
    const page2 = second && lt2 && (lt2.grip > 0 || lt2.hold > 0) ? this.pageOf(c, second.s, body.arms[second.s], second.g) : null;
    // (LETTER_GRIP: the first hand's grip on it; the page itself stays, resolveHold)
    if (second && lt2 && page2 && LETTER_GRIP.on && lt2.hold > 0) {
      const a1 = body.arms[second.s];
      const H0 = new THREE.Matrix4().compose(a1.wrist, a1.hand, V(1, 1, 1));
      const r1 = this.pageEdgeGrip(c, second.s, page2);
      a1.wrist.lerp(r1.wrist, lt2.hold).addScaledVector(V().setFromMatrixColumn(page2, 0), (second.s === 'L' ? -1 : 1) * LETTER_GRIP.arc * (c.S / 1.45) * Math.sin(Math.PI * lt2.hold));
      a1.hand.slerp(r1.hand, lt2.hold);
      a1.fingers = mixFingers(a1.fingers ?? HANDS.page, PAGE_GRIP_E, lt2.hold);
      this.pageTilt.set(c, { hand: second.s, rel: new THREE.Matrix4().compose(a1.wrist, a1.hand, V(1, 1, 1)).invert().multiply(H0) });
    }
    if (second && lt2 && page2 && !busy.has(second.s === 'L' ? 'R' : 'L')) {
      const o = second.s === 'L' ? 'R' : 'L';
      const k = lt2.grip;
      if (k > 0) {
        const page = page2.clone();
        // (turned less on the page than the first hand, LETTER_TWO.turn, about the page's own corner: at PAGE_GRIP.turn both
        // hands' fingers lay in across the page's back and through each other)
        const gR = this.gripFor(ctx, 'letter', 'R', false, second.flip);
        const g2 = gR.clone().multiply(new THREE.Matrix4().makeRotationY(PAGE_GRIP.turn - LETTER_TWO.turn));
        const corner = V(0.105, 0, 0);
        const rel = new THREE.Matrix4().extractRotation(g2).multiply(new THREE.Matrix4().extractRotation(gR).invert());
        g2.setPosition(corner.clone().sub(corner.clone().sub(new THREE.Vector3().setFromMatrixPosition(gR)).applyMatrix4(rel)));
        const r = this.handForGrip(c, o, page.multiply(o === 'L' ? mirrorGrip(g2) : g2), 'letter');
        const kG = LETTER_GRIP.on ? lt2.hold : 0;
        if (kG > 0) {
          const rE = this.pageEdgeGrip(c, o, page2, true);
          r.wrist.lerp(rE.wrist, kG);
          r.hand.slerp(rE.hand, kG);
        }
        const b = body.arms[o], so = o === 'L' ? 1 : -1;
        // (to and from the page up and out round its edge: straight, the forearm passed 1.3 cm into the page, 01 at 27.50)
        b.wrist.lerp(r.wrist, k).addScaledVector(UP, LETTER_TWO.arc * (c.S / 1.45) * Math.sin(Math.PI * k)).addScaledVector(lft, so * LETTER_TWO.arcOut * (c.S / 1.45) * Math.sin(Math.PI * k));
        b.hand.slerp(r.hand, k);
        b.fingers = mixFingers(b.fingers ?? HANDS.rest, kG > 0 ? mixFingers(HANDS.page, PAGE_GRIP_E2, kG) : HANDS.page, k);
        b.pole = (b.pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(so * LETTER_TWO.pole[0]).add(V(0, LETTER_TWO.pole[1], 0)), k);
        if (LETTER_CHEST.on && lt2.hold > 0) b.pole.lerp(lft.clone().multiplyScalar(so * LETTER_CHEST.pole[0]).add(V(0, LETTER_CHEST.pole[1], 0)).addScaledVector(fw, LETTER_CHEST.pole[2]), k * lt2.hold);
        this.freeK.set(`${plan.id}|${o}`, Math.min(this.freeK.get(`${plan.id}|${o}`) ?? 1, 1 - k));
        this.liftK.set(`${plan.id}|${o}`, Math.min(this.liftK.get(`${plan.id}|${o}`) ?? 1, 1 - k));
      }
    }
    void fw;
    void D;
    void lastPick;
    return busy;
  }

  /**
   * how much a prop is at its spot on the table at t, as anyone's hands take it and set it down (1 there, 0 in a hand):
   * it goes over the HANDLE_FADE before a hand closes on it and comes back over the one after it's let go. (Struck from
   * everyone's obstacles the moment the Blocking had someone holding it, the push it gave a hand near it vanished: June's
   * hand jumped 3.9 cm as Felix took up a prop beside it, 04, 07 and 12 at 25.5 s)
   */
  private atRestW(name: string, t: number) {
    const ev: { k: number; up: boolean }[] = [];
    for (const [, p] of this.plans)
      for (const e of p.hands) {
        if (e.prop !== name) continue;
        if (e.verb === 'hold') ev.push({ k: e.t <= 0.05 ? -1e9 : e.t + PICK.reach, up: true });
        // (a cup back in the hands' way once its hand has come off it, PUT_REST)
        else if (e.verb === 'drop') ev.push({ k: e.t + PUT.carry + (CUP_PROPS.has(name) ? PUT_REST.cup : 0), up: false });
      }
    ev.sort((a, b) => a.k - b.k);
    let w = 1;
    for (const e of ev) {
      if (e.up) {
        if (t < e.k - HANDLE_FADE) break;
        w = 1 - ss(e.k - HANDLE_FADE, e.k, t);
      } else {
        if (t < e.k) break;
        w = ss(e.k, e.k + HANDLE_FADE, t);
      }
    }
    return w;
  }

  /**
   * a free hand that would land on or in a standing table prop (the glass, a mug, the carton, the kettle) is
   * pushed aside until its palm and fingers clear it; the actor's own mug is skipped while a rest pose holds it
   */
  private avoidTableProps(plan: ActorPlan, body: BodyPose, f: StageFrame, busy: Set<'L' | 'R'>) {
    const t = f.t;
    const S1 = plan.c.S / 1.45;
    const own = plan.c.id === 'june' ? 'mug2' : plan.c.id === 'felix' ? 'mug' : '';
    const obst: { c: THREE.Vector3; r: number; h: number; w: number; skip?: { s: 'L' | 'R'; w: number } }[] = [];
    // (what this actor is closing on or letting go of isn't in the way of the hand doing it: from halfway through
    // the reach, and until just after the release; before and after, the hand comes and goes round it)
    // (each one faded out over 0.2 s as the hand comes to it and in again as it leaves: struck off the list at once, the
    // push the hand had been given vanished, and Felix's hand jumped 17 cm as he let go of the glass, 13 at 67.1 s)
    const handW = new Map<string, number>();
    for (const e of plan.hands) {
      // (a put-down's prop stays out of the hand's way until the hand has withdrawn: from a third of the way back, it pushed
      // the hand still over it 7 cm in 4 ms, 13's Felix leaving the glass at 67.1 s)
      const [a, b] = e.verb === 'hold' ? [e.t, e.t + PICK.reach + PICK.lift] : e.verb === 'drop' ? [e.t, e.t + PUT.carry + this.putBackOf(e)] : [Infinity, -Infinity];
      if (t < a - HANDLE_FADE || t > b + HANDLE_FADE) continue;
      const inW = ss(a - HANDLE_FADE, a, t) * (1 - ss(b, b + HANDLE_FADE, t));
      handW.set(e.prop, Math.min(handW.get(e.prop) ?? 1, 1 - inW));
    }
    const handling = new Set([...handW].filter(([, w]) => w <= 0).map(([n]) => n));
    for (const [name, o] of Object.entries(TABLE_OBSTACLES)) {
      if (name === own && this.restVariantAt(plan, t).cur === 'mug') continue;
      if (handling.has(name)) continue;
      if (this.ctx?.present && !this.ctx.present(name)) continue;
      const wr = this.atRestW(name, t);
      if (wr <= 0) continue;
      const m = propMatrix(name, this.droppedAtBefore(plan, name, t));
      if (!m) continue;
      // (a hand resting on it, CUP_REST: that hand alone, by its weight this frame; skipped for both hands at any weight, a gesture
      // and a stale weight from another frame put Felix's fingers 1-4 cm into the moved glass, keeper)
      const cr = this.cupRestW.get(`${plan.id}|${name}`);
      // (and only as near as that hand still is to its touch: a gesture taking it off the cup gives the cup its clearance back)
      const crw = cr && cr.t === t ? cr.w * (1 - ss(CUP_REST.keep[0], CUP_REST.keep[1], body.arms[cr.s].wrist.distanceTo(cr.wrist))) : 0;
      obst.push({ c: new THREE.Vector3().setFromMatrixPosition(m), r: o.r, h: o.h, w: (handW.get(name) ?? 1) * wr, skip: crw > 0 ? { s: cr!.s, w: crw } : undefined });
    }
    // a cup held in one hand is in the other's way (a free hand gesturing beside it: HELD_CUP_CLEAR)
    const heldCups: { c: THREE.Vector3; r: number; h: number; own: 'L' | 'R' }[] = [];
    for (const sH of ['L', 'R'] as const) {
      const p = busy.has(sH) ? this.heldIn(plan, t, sH) : null;
      if (!p || !CUP_PROPS.has(p) || !TABLE_OBSTACLES[p]) continue;
      const ah = body.arms[sH];
      const g = ah.wrist.clone().add(plan.c.gripLocal(sH, gripKind(p, sH)).applyQuaternion(ah.hand));
      heldCups.push({ c: g.addScaledVector(UP, -TABLE_OBSTACLES[p].h * 0.5), r: TABLE_OBSTACLES[p].r + HELD_CUP_CLEAR * S1 - 0.05 * S1, h: TABLE_OBSTACLES[p].h, own: sH });
    }
    // boxes on the table (June's desk box): an oriented box, grown by a hand's clearance
    const boxes: { inv: THREE.Matrix4; m: THREE.Matrix4; b: THREE.Box3; w: number }[] = [];
    for (const name of ['box', 'laptop', 'phone']) {
      if (this.ctx?.present && !this.ctx.present(name)) continue;
      // (the box June is setting down on its spot: her hands on its sides were pushed off it, 25 cm apart)
      if (handling.has(name)) continue;
      const wr = this.atRestW(name, t);
      if (wr <= 0) continue;
      const m = propMatrix(name, this.droppedAtBefore(plan, name, t));
      const lb = this.ctx?.box?.(name);
      if (!m || !lb) continue;
      if (Math.abs(new THREE.Vector3().setFromMatrixPosition(m).y - TABLE.top) > 0.05) continue;
      boxes.push({ m, inv: m.clone().invert(), b: lb.clone(), w: (handW.get(name) ?? 1) * wr });
    }
    if (!obst.length && !boxes.length && !heldCups.length) return;
    // (a hand laying something down keeps only its own thickness from the flat things round the landing, over the carry's
    // second half and the start of its withdraw: kept 3.5 cm off Felix's phone, the hand putting the letter down beside
    // it stopped 4.6 cm short and the letter jumped to its spot as he let go, 01 at 28.4 s)
    const landK = (s: 'L' | 'R') => {
      let k = 0;
      for (const e of plan.hands) {
        const bk = e.verb === 'drop' ? this.putBackOf(e) : PUT.back;
        if (e.verb !== 'drop' || (e.hand !== s && e.hand !== 'B') || t < e.t || t > e.t + PUT.carry + bk) continue;
        k = Math.max(k, ss(e.t + PUT.carry * 0.4, e.t + PUT.carry * 0.9, t) * (1 - ss(e.t + PUT.carry + bk * 0.2, e.t + PUT.carry + bk * 0.7, t)));
      }
      return k;
    };
    // (how much a hand is laying something down: eased in over a put-down's first fifth and out over its withdraw)
    const putK = (s: 'L' | 'R') => {
      let k = 0;
      for (const e of plan.hands) {
        if (e.verb !== 'drop' || (e.hand !== s && e.hand !== 'B')) continue;
        k = Math.max(k, ss(e.t, e.t + PUT.carry * 0.2, t) * (1 - ss(e.t + PUT.carry, e.t + PUT.carry + this.putBackOf(e), t)));
      }
      return k;
    };
    for (const s of ['L', 'R'] as const) {
      const grow = (AVOID_BOX.clear + (AVOID_BOX.landing - AVOID_BOX.clear) * landK(s)) * S1;
      const sBoxes = boxes.map((o) => ({ ...o, b: o.b.clone().expandByScalar(grow) }));
      // (a hand holding something keeps clear of the rest too: the page's hand never dips into the glass; what it
      // holds isn't an obstacle, and a two-handed carry is left to its own path)
      if (busy.has(s) && this.heldHands(plan, t).size > 1) continue;
      const sh = shoulderAt(plan.c, body.pelvis, body.yaw, body.spine?.lean ?? 0, s === 'L' ? 1 : -1);
      const a = body.arms[s];
      // (every push here is continuous in where the hand is, so a hand moving past a prop is never thrown between two
      // sub-frames: the pushes of the points along the hand are blended by their size, not the biggest taken; a box's
      // sides by how near each is; a cup's push fades out over the 4 cm above its rim, not cut off at 3: 13's June's hand
      // jumped 7 cm as it rose past her mug)
      for (let it = 0; it < 3; it++) {
        const Z = V(0, 0, 1).applyQuaternion(a.hand);
        const push = V();
        let wSum = 0;
        const add = (v: THREE.Vector3) => {
          const w = v.lengthSq();
          push.addScaledVector(v, w);
          wSum += w;
        };
        const hl = HAND_LEN * plan.c.S * DIMS[plan.c.id].hand;
        const X = V(1, 0, 0).applyQuaternion(a.hand);
        const boxPts = AVOID_PTS.along.map((k) => a.wrist.clone().addScaledVector(Z, k * hl));
        // (the edges not while laying something down: kept off the phone by them, the letter landed 2.6 cm short of its spot and
        // jumped to it as Felix let go, 01 at 28.43)
        const eK = 1 - putK(s);
        if (eK > 0) for (const [k, e] of AVOID_PTS.edge) for (const sg of [1, -1]) boxPts.push(a.wrist.clone().addScaledVector(Z, k * hl).addScaledVector(X, sg * e * hl * eK));
        for (const p of boxPts) {
          for (const o of sBoxes) {
            const q = p.clone().applyMatrix4(o.inv);
            if (!o.b.containsPoint(q)) continue;
            // out through the nearest side (never down through the bottom); sides nearly as near share the push
            const cand = [
              V(o.b.min.x - q.x, 0, 0),
              V(o.b.max.x - q.x, 0, 0),
              V(0, 0, o.b.min.z - q.z),
              V(0, 0, o.b.max.z - q.z),
              V(0, o.b.max.y - q.y, 0),
            ];
            const lens = cand.map((x) => x.length());
            const lo = Math.min(...lens);
            const v = V();
            let ws = 0;
            cand.forEach((x, i) => {
              const w = Math.max(0, 1 - (lens[i] - lo) / AVOID_SIDE_BLEND);
              v.addScaledVector(x, w);
              ws += w;
            });
            v.multiplyScalar(1 / ws);
            // (a blend of two sides is shorter than either: scaled back to the nearest one's length)
            // (and a point coming in through the bottom, never pushed out that way, takes the push in over its first 2 cm:
            // a fingertip at the bottom's edge, under the table's top, went in and out and threw June's hand 3 cm sideways
            // between frames, 02-13 and the sides at 4.8 s)
            const vl = v.length();
            const wb = ss(o.b.min.y, o.b.min.y + 0.02 * S1, q.y);
            // (taken up softly over the first AVOID_CUP_SOFT in, as a cup's: 02's Felix's hand past his phone at 43.4 s)
            const wS = AVOID_CUP_SOFT * S1, lp = lo < wS ? (lo * lo) / (2 * wS) : lo - wS / 2;
            if (vl > 1e-6 && wb > 0) add(v.multiplyScalar(lo / vl).transformDirection(o.m).multiplyScalar(lp * wb * o.w));
          }
        }
        for (const k of [0.0, 0.35, 0.7, 1.0]) {
          const p = a.wrist.clone().addScaledVector(Z, k * HAND_LEN * plan.c.S * DIMS[plan.c.id].hand);
          for (const o0 of [...obst, ...heldCups.filter((x) => x.own !== s).map((x) => ({ c: x.c, r: x.r, h: x.h, w: 1 }))]) {
            const sk = (o0 as { skip?: { s: 'L' | 'R'; w: number } }).skip;
            const o = sk && sk.s === s ? { ...o0, w: o0.w * (1 - sk.w) } : o0;
            const wv = (1 - ss(o.c.y + o.h + 0.01, o.c.y + o.h + 0.05, p.y)) * ss(o.c.y - 0.05, o.c.y - 0.01, p.y);
            if (wv <= 0) continue;
            const d = V(p.x - o.c.x, 0, p.z - o.c.z);
            const need = o.r + 0.05 * S1;
            const L = d.length();
            if (L >= need) continue;
            // (out from the cup's axis, but toward the shoulder near it: the radial way turned round as a hand just let go of
            // a glass passed over its middle, 11 cm inside a frame, 13's Felix at 67.1 s)
            const toSh = V(sh.x - o.c.x, 0, sh.z - o.c.z).normalize();
            const kr = Math.min(1, L / AXIS_NEAR);
            const dir = (L > 1e-6 ? d.multiplyScalar(kr / L) : V()).addScaledVector(toSh, 1 - kr).normalize();
            // (taken up softly over its first AVOID_CUP_SOFT inside the clearance: at full rate from its edge, a hand sweeping
            // past a cup turned aside at once, 4 cm between frames, 02's Felix's spread at 43.4 s)
            const x = need - L, wS = AVOID_CUP_SOFT * S1;
            add(dir.multiplyScalar((x < wS ? (x * x) / (2 * wS) : x - wS / 2) * wv * o.w));
          }
        }
        if (wSum < 1e-12) break;
        push.multiplyScalar(1 / wSum);
        if (push.lengthSq() < 1e-8) break;
        a.wrist.add(push);
      }
    }
  }

  /** where a prop rests at t when nobody holds it (its rest spot, or where it was last put down), or null if held */
  propRestAt(name: string, t: number): THREE.Matrix4 | null {
    const st = this.scene.blocking.at(t);
    if (Object.values(st.actors).some((a) => a.hold.L === name || a.hold.R === name)) return null;
    const anyPlan = this.plans.values().next().value as ActorPlan | undefined;
    return anyPlan ? propMatrix(name, this.droppedAtBefore(anyPlan, name, t)) : propMatrix(name);
  }

  /**
   * an arm reaching out over the table past something standing on it (Felix's mug between him and the plate): the elbow
   * lifts and goes out, as little as clears it, so the forearm comes down onto the spot from above instead of through
   * what's in the way (the elbow found as the rig's two-bone solve finds it)
   */
  /** arms whose elbow was lifted over a table prop this sub-frame (the chest rule leaves them be) */
  /** how much each elbow is already placed (lifted over a cup, held down for the microphone): the chest rule gives way */
  private elbowLifted = new Map<'L' | 'R', number>();
  private elbowOver(plan: ActorPlan, body: BodyPose, s: 'L' | 'R', a: ArmPose, actors: StageFrame['state']['actors'] | null, carried: string, t: number) {
    const c = plan.c;
    const S1 = c.S / 1.45;
    const sg = s === 'L' ? 1 : -1;
    const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
    const obst: { p: THREE.Vector3; r: number; top: number }[] = [];
    for (const [name, o] of Object.entries(TABLE_OBSTACLES)) {
      if (name === carried) continue;
      if (this.ctx?.present && !this.ctx.present(name)) continue;
      if (actors && Object.values(actors).some((x) => x.hold.L === name || x.hold.R === name)) continue;
      const m = propMatrix(name, this.droppedAtBefore(plan, name, t));
      if (!m) continue;
      const p = new THREE.Vector3().setFromMatrixPosition(m);
      if (Math.hypot(p.x - sh.x, p.z - sh.z) > c.dims.upper + c.dims.fore + 0.2) continue;
      obst.push({ p, r: o.r, top: p.y + o.h });
    }
    if (!obst.length) return;
    const L1 = c.dims.upper, L2 = c.dims.fore;
    const armR = 0.036 * S1;
    const hits = (pole: THREE.Vector3) => {
      const d = a.wrist.clone().sub(sh);
      const len = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min(L1 + L2 - 1e-4, d.length()));
      const dn = d.normalize();
      const ed = pole.clone().addScaledVector(dn, -pole.dot(dn));
      if (ed.lengthSq() < 1e-10) return false;
      ed.normalize();
      const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len);
      const M = sh.clone().addScaledVector(dn, x).addScaledVector(ed, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
      for (let i = 0; i <= 6; i++) {
        const q = M.clone().lerp(a.wrist, i / 6);
        for (const o of obst) if (Math.hypot(q.x - o.p.x, q.z - o.p.z) < o.r + armR && q.y < o.top + armR) return true;
      }
      return false;
    };
    const base = (a.pole ?? V(0, -1, 0)).clone();
    if (!hits(base)) return;
    const upOut = UP.clone().multiplyScalar(0.8).add(leftOf(body.yaw).multiplyScalar(sg * 0.9));
    // (the least lift that clears, found, not stepped in quarters: the elbow popped up and down as a hand moved past a cup)
    let k = 1;
    if (!hits(base.clone().lerp(upOut, 1))) {
      let lo = 0, hi = 1;
      for (let i = 0; i < 10; i++) {
        const m = (lo + hi) / 2;
        if (hits(base.clone().lerp(upOut, m))) lo = m;
        else hi = m;
      }
      k = hi;
    }
    a.pole = base.lerp(upOut, k);
    this.elbowLifted.set(s, Math.max(this.elbowLifted.get(s) ?? 0, ss(0, 0.2, k)));
  }

  /** the prop in a hand at t (from this actor's hand plan), if any */
  private heldIn(plan: ActorPlan, t: number, s: 'L' | 'R') {
    const held = new Map<string, 'L' | 'R' | 'B'>();
    for (const e of plan.hands) {
      if (e.t > t) break;
      if (e.verb === 'hold') held.set(e.prop, e.hand);
      else held.delete(e.prop);
    }
    for (const [p, h] of held) if (h === s || h === 'B') return p;
    return null;
  }

  /** the hands holding a prop at t (from this actor's hand plan; the box takes both) */
  private heldHands(plan: ActorPlan, t: number): Set<'L' | 'R'> {
    const held = new Map<string, 'L' | 'R' | 'B'>();
    for (const e of plan.hands) {
      if (e.t > t) break;
      if (e.verb === 'hold') held.set(e.prop, e.hand);
      else held.delete(e.prop);
    }
    const out = new Set<'L' | 'R'>();
    for (const h of held.values()) {
      if (h === 'B' || h === 'L') out.add('L');
      if (h === 'B' || h === 'R') out.add('R');
    }
    return out;
  }

  /** seconds until this actor next walks from t (99 if not within 1.5 s) */
  private untilWalk(id: CastId, t: number) {
    // (from the walks as scanned, to 25 ms: sampled every 0.1 s, a hip check still half turned when the walk set off
    // snapped round 0.4 rad and both feet slid into the first step; a queued walk that hasn't started isn't walking)
    let best = 99;
    for (const w of this.walks.get(id) ?? []) {
      if (w.t0 <= t + 1e-6 && t < w.t1) return 0;
      if (w.t0 > t && w.t0 - t <= 1.5) best = Math.min(best, w.t0 - t);
    }
    return best;
  }

  /**
   * the door, the window or the freezer worked by this actor at t: the hand reaches the handle REACH before the
   * Blocking's `since`, tracks it through the swing and lets go at the opening's release point (opening) or once
   * the push has landed (closing; the door's closer finishes it); a hand stays on while the actor stays put
   * and the handle is in reach (Felix holding the door ajar, his hand on the latch after). Both hands full:
   * a hip bump on the leaf's room face near its free edge.
   */
  /**
   * the lamp's wall switch (SWITCH): the hand nearer it (a free one) reaches from where it is, the index pointing, its
   * tip onto the rocker at `since`, a small press, and away once PULL is up (or as a walk sets off)
   */
  /** the switch in progress for an actor at t: the event, the hand's weight (0..1) */
  private switchNow(id: CastId, t: number) {
    const ev = this.switches.find((e) => e.by === id && t > e.since - REACH && t < e.since + PULL + SWITCH.letGo);
    if (!ev) return null;
    // (the hand stays through the press; a walk off that starts before PULL is up takes it away as it sets off)
    const walkOff = (this.walks.get(id) ?? []).find((wk) => wk.t0 > ev.since)?.t0 ?? Infinity;
    const tOff = Math.min(ev.since + PULL, Math.max(ev.since + SWITCH.at + SWITCH.len / 2, walkOff - 0.15));
    const w = minJerk(ss(ev.since - REACH, ev.since, t)) * (1 - minJerk(ss(tOff, tOff + SWITCH.letGo, t)));
    return w > 0 ? { ev, w } : null;
  }
  /** the hand that works the switch: the one on its side (from the mark's facing), else the other if that one's full */
  private switchSide(plan: ActorPlan, since: number, t: number, busy?: Set<'L' | 'R'>): 'L' | 'R' | null {
    const plate = V(...LAMP_WALL_SWITCH);
    // (the mark they work it from: where they stand at the click)
    const st = this.scene.blocking.at(since).actors[plan.id];
    const m = st ? MARK_POS[st.to] : undefined;
    if (!m) return null;
    const held = this.heldHands(plan, t);
    const pref: 'L' | 'R' = (plate.x - m.x) * leftOf(m.yaw).x + (plate.z - m.z) * leftOf(m.yaw).z > 0 ? 'L' : 'R';
    const o: 'L' | 'R' = pref === 'L' ? 'R' : 'L';
    return !held.has(pref) && !busy?.has(pref) ? pref : !held.has(o) && !busy?.has(o) ? o : null;
  }
  private switchHand(plan: ActorPlan, body: BodyPose, t: number, busy: Set<'L' | 'R'>) {
    const sw = this.switchNow(plan.id, t);
    if (!sw) return;
    const { ev, w } = sw;
    const c = plan.c;
    const plate = V(...LAMP_WALL_SWITCH);
    // (the wall's normal into the room: the switch is on the left wall)
    const n = V(1, 0, 0);
    const lft = leftOf(body.yaw);
    const s = this.switchSide(plan, ev.since, t, busy);
    if (!s) return;
    const sg = s === 'L' ? 1 : -1;
    const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
    const press = SWITCH.press * Math.sin(Math.PI * clamp((t - (ev.since + SWITCH.at - SWITCH.len / 2)) / SWITCH.len, 0, 1));
    const tip = plate.clone().addScaledVector(n, SWITCH.out - press);
    // the hand points into the wall, tipped up; the back of the hand up
    const toTip = tip.clone().sub(sh).normalize();
    const Z = toTip.clone().lerp(n.clone().negate(), 0.5).addScaledVector(UP, SWITCH.up).normalize();
    const q = frameZY(Z, UP.clone().addScaledVector(Z, -UP.dot(Z)).normalize());
    const k = c.S * DIMS[c.id].hand;
    const tipLocal = V(INDEX_TIP[0] * (s === 'L' ? -1 : 1), INDEX_TIP[1], INDEX_TIP[2]).multiplyScalar(k);
    const wrist = tip.clone().sub(tipLocal.applyQuaternion(q));
    const a = body.arms[s];
    a.wrist.lerp(wrist, w);
    a.hand.slerp(q, w);
    a.fingers = mixFingers(a.fingers ?? HANDS.rest, HANDS.point, w);
    a.pole = (a.pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(sg * SWITCH.elbowOut).add(V(0, -1, 0)), w);
    busy.add(s);
    if (typeof location !== 'undefined' && location.search.includes('toyopdebug')) console.warn(`[toy-switch] ${plan.id} t ${t.toFixed(2)} w ${w.toFixed(2)} hand ${s} shoulder-tip ${sh.distanceTo(tip).toFixed(3)} arm ${(c.dims.upper + c.dims.fore).toFixed(3)}`);
  }

  /** a door opened half (EDGE_HOLD) by its opener, held by the edge until `next` shuts it (if they shut it) */
  private edgeHeld(op: OpEvent, next: OpEvent | undefined) {
    const sp = OPENINGS[op.name];
    return op.name === 'door' && op.opening && op.u > (sp.ajar ?? 0.3) + 0.1 && op.u < 0.9 && (!next || next.by === op.by);
  }
  /** the door's free edge as a handle at openness u, the hand coming from the shoulder's side of the leaf */
  private edgeGrip(c: ToyCharacter, u: number, shoulder: THREE.Vector3): HandleWorld {
    const lf = OPENINGS.door.leaf;
    const m = leafMatrix('door', u);
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    const xW = V(1, 0, 0).applyQuaternion(q), zW = V(0, 0, 1).applyQuaternion(q);
    const y = clamp(shoulder.y - EDGE_HOLD.drop * (c.S / 1.45), lf[0][1] + 0.3, lf[1][1] - 0.3);
    // (the grip's bar is the edge itself: the middle of the leaf's thickness, just in from the edge)
    const pos = V((lf[0][0] + lf[1][0]) / 2, y, lf[1][2] - EDGE_HOLD.inset).applyMatrix4(m);
    const side = shoulder.clone().sub(pos).dot(xW) > 0 ? 1 : -1;
    // the palm on the edge (the back of the hand away from it), the fingers across it to the leaf's far face
    const hq = frameZY(xW.clone().multiplyScalar(-side), zW);
    return { pos, out: xW.clone().multiplyScalar(side), axis: V(0, 1, 0), grip: new THREE.Matrix4().compose(pos, hq, V(1, 1, 1)) };
  }
  /** the hand through a half-open door's hold: on the lever, across to the edge, riding it until the shutting push lets go */
  private edgeHold(plan: ActorPlan, op: OpEvent, next: OpEvent | null, hand: 'L' | 'R', t: number, body: BodyPose, lever: HandleWorld, stay: number): OpNow | null {
    const c = plan.c;
    const sg = hand === 'L' ? 1 : -1;
    const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
    const arm = c.dims.upper + c.dims.fore;
    const st = this.scene.blocking.at(t).actors[plan.id];
    const u = openness(this.scene.blocking.at(t), 'door');
    const edgeNow = this.edgeGrip(c, u, sh);
    // (out of reach even with the lean: as any other door; eased off over the last stretch of the reach, not cut: turning
    // away as the let-go ran out, the hand dropped off the latch at once, 5 cm, 10's Felix at 33.73 s)
    if (!st) return null;
    const kReach = 1 - ss(arm * (EDGE_HOLD.reach - 0.12), arm * EDGE_HOLD.reach, sh.distanceTo(this.edgeGrip(c, op.u, sh).pos));
    if (kReach <= 0) return null;
    const tRel = op.since + SWING * smoothInv(HANDLE_OP.door.release);
    const tEnd = next ? next.since + SWING * 0.35 : Infinity;
    const w = minJerk(ss(op.since - REACH, op.since, t)) * (1 - minJerk(ss(tEnd, tEnd + OPERATE_LET_GO, t))) * (next ? 1 : stay) * kReach;
    if (w <= 0) return null;
    // lever → edge: the grip frame carried across (position and turn)
    const k = minJerk(ss(tRel - 0.1, tRel - 0.1 + EDGE_HOLD.move, t));
    let handle = edgeNow;
    if (k < 1) {
      const p0 = V(), q0 = new THREE.Quaternion(), p1 = V(), q1 = new THREE.Quaternion(), sc = V();
      lever.grip.decompose(p0, q0, sc);
      edgeNow.grip.decompose(p1, q1, sc);
      const pos = p0.lerp(p1, k), qq = q0.slerp(q1, k);
      handle = { pos, out: edgeNow.out, axis: edgeNow.axis, grip: new THREE.Matrix4().compose(pos, qq, V(1, 1, 1)) };
    }
    // (the body turns toward the lever as it opens, as for any door, and back as the hand goes to the edge: holding the
    // edge it keeps the facing it had, whoever it's talking to through the gap; the leaf swinging shut never turns it)
    return { op, w, handle, hand, aim: this.edgeGrip(c, op.u, sh).pos, turn: w * (1 - k) };
  }

  private operationAt(plan: ActorPlan, f: StageFrame, body: BodyPose): OpNow | null {
    const t = f.t;
    const id = plan.id;
    const c = plan.c;
    let best: OpNow | null = null;
    for (const op of this.ops) {
      if (op.by !== id || t < op.since - REACH - NUDGE.turnLead - 0.05) continue;
      const next = this.ops.find((o) => o.name === op.name && o.since > op.since);
      // (a door held half open by its edge: the hold runs on through the push that shuts it, which isn't its own reach)
      const prev = [...this.ops].reverse().find((o) => o.name === op.name && o.since < op.since);
      if (!op.opening && prev && this.edgeHeld(prev, op)) continue;
      const edge = this.edgeHeld(op, next) ? next ?? null : undefined;
      if (next && edge === undefined && t >= next.since - REACH - 0.05) continue;
      const st = f.state.actors[id];
      if (!st) continue;
      const u = openness(f.state, op.name);
      const side: 'in' | 'out' = op.name === 'door' && this.place(st).x > 2.32 ? 'out' : 'in';
      const handle = handleWorld(op.name, u, side);
      const held = this.heldHands(plan, t);
      const pref = HANDLE_OP[op.name].hand;
      const hand = !held.has(pref) ? pref : !held.has(pref === 'L' ? 'R' : 'L') ? (pref === 'L' ? 'R' : 'L') : null;
      const walk = this.untilWalk(id, t);
      const stay = walk >= 99 ? 1 : ss(0.05, 0.45, walk);
      if (hand && edge !== undefined) {
        const e = this.edgeHold(plan, op, edge, hand, t, body, handle, stay);
        if (e && e.w > 0 && (!best || e.w > best.w)) best = e;
        continue;
      }
      if (hand) {
        const rel = HANDLE_OP[op.name].release;
        const tRel = op.opening ? op.since + SWING * smoothInv(rel) : op.since + SWING * 0.35;
        const sg = hand === 'L' ? 1 : -1;
        const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
        const arm = c.dims.upper + c.dims.fore;
        const keep = 1 - ss(arm * 0.95, arm * HANDLE_KEEP + 0.1, sh.distanceTo(handle.pos));
        const w = minJerk(ss(op.since - REACH, op.since, t)) * Math.max(1 - minJerk(ss(tRel, tRel + OPERATE_LET_GO, t)), keep) * stay;
        if (w > 0 && (!best || w > best.w)) best = { op, w, handle, hand };
      } else if (OPENINGS[op.name].leaf[0][1] > c.dims.hip * 1.2) {
        // a leaf above the hips can't be bumped: shut it with the back of a full hand (it can't be opened so): turn round to
        // it, the back of the hand on the door's outer face by its free edge, ride the push, let go, turn back
        if (op.opening) continue;
        const lf = OPENINGS[op.name].leaf;
        const m = leafMatrix(op.name, u);
        const contact = V(lf[0][0] + NUDGE.edge, Math.min(lf[1][1] - 0.05, lf[0][1] + NUDGE.up), lf[1][2]).applyMatrix4(m);
        const outN = V(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(m)).setY(0).normalize();
        // the hand that gets the door beside it for the least turn (the door out to that side at arm's length, the head
        // well clear of its sweep); it reaches out at shoulder height to the door's bottom corner by the free edge, the
        // back of the hand on the outer face, and draws it to; a hand holding something that would spill keeps it upright
        const pl = this.place(st);
        // (judged on the door as it stands open: the contact rides the leaf as it swings)
        const aim = V(lf[0][0] + NUDGE.edge, contact.y, lf[1][2]).applyMatrix4(leafMatrix(op.name, 1));
        const want0 = Math.atan2(aim.x - pl.x, aim.z - pl.z);
        const turnFor = (h: 'L' | 'R') => Math.abs(lerpAngle(0, want0 - (h === 'L' ? NUDGE.side : -NUDGE.side) - body.yaw, 1));
        const nh: 'L' | 'R' = turnFor('L') <= turnFor('R') ? 'L' : 'R';
        const stayB = walk >= 99 ? 1 : ss(0.05, 0.4, walk);
        const tOff = op.since + NUDGE.follow;
        const w = minJerk(ss(op.since - REACH, op.since, t)) * (1 - minJerk(ss(tOff, tOff + OPERATE_LET_GO, t))) * stayB;
        const turn = minJerk(ss(op.since - REACH - NUDGE.turnLead, op.since - 0.1, t)) * (1 - minJerk(ss(tOff + 0.1, tOff + 0.1 + NUDGE.turnBack, t))) * stayB;
        if (turn > 0 && (!best || turn > (best.turn ?? best.w))) best = { op, w, turn, handle, hand: nh, nudge: true, contact, push: outN.negate(), aim };
      } else {
        const lf = OPENINGS[op.name].leaf;
        const m = leafMatrix(op.name, u);
        const contact = V(lf[0][0] - 0.004, c.dims.hip * 0.95, lf[1][2] - 0.12).applyMatrix4(m);
        const push = V(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(m)).setY(0).normalize();
        const stayB = walk >= 99 ? 1 : ss(0.05, 0.4, walk);
        const w = ss(op.since - BUMP.in, op.since - 0.05, t) * (1 - ss(op.since + BUMP.hold, op.since + BUMP.hold + BUMP.out, t)) * stayB;
        if (w > 0 && (!best || w > best.w)) best = { op, w, handle, hand: null, contact, push };
      }
    }
    return best;
  }

  /**
   * where a carried box is: in front at the waist (its front to the carrier). Standing still, box and arms swing
   * together round toward the side away from the master camera (the side all the coverage lives on) and drop to
   * rest against the thighs, so the carrier's body screens it from singles and over-the-shoulders; the hands
   * keep their grips, nothing crosses the body.
   */
  private bumps = new Map<CastId, number>();
  private boxHold(plan: ActorPlan, body: BodyPose, t: number) {
    const c = plan.c;
    const S1 = c.S / 1.45;
    const fw = fwdOf(body.yaw);
    const u = this.boxRestU(plan.id, t);
    const side = u > 0 ? this.awaySide(plan.id, t) : 1;
    const ang = BOX_REST.turn * u * side + BOX_BUMP * (this.bumps.get(plan.id) ?? 0);
    const dir = fw.clone().applyAxisAngle(UP, ang);
    // (BOX_HUG: carried against the belly at the waist with the elbows bent, and resting on the hip, not hung low on straight arms)
    // (and down to the old low hold over `down` s before it is set down, so the put-down itself is as it was: from the
    // higher hold June's head moved 3.3 cm in a frame as the box landed, 01 at 28.43)
    const kH = this.boxHugK(plan, t);
    const mixH = (x: number, y: number) => x + (y - x) * kH;
    const H = { out: mixH(0.27, BOX_HUG.out), up: mixH(0.02, BOX_HUG.up), restOut: mixH(BOX_REST.out, BOX_HUG.restOut), restUp: mixH(BOX_REST.drop, BOX_HUG.restUp), turn: BOX_REST.turn };
    const bottom = body.pelvis.clone().addScaledVector(dir, (H.out + (H.restOut - H.out) * u) * S1).addScaledVector(UP, (H.up + (H.restUp - H.up) * u) * S1);
    // (walking: the box trails the body's bob BOX_WALK.delay of a step late and dips a little further, then recovers)
    if (body.step && body.step.k > 0) {
      const w = body.step.w, wl = w - BOX_WALK.delay;
      bottom.y += (walkBobAt(wl) - walkBobAt(w) - BOX_WALK.dip * (0.5 + 0.5 * Math.cos(2 * Math.PI * (wl - WALK_BOB.at)))) * S1 * body.step.k;
    }
    const m = new THREE.Matrix4().compose(bottom, new THREE.Quaternion().setFromAxisAngle(UP, body.yaw + Math.PI + ang), V(1, 1, 1));
    return { m, ang, dir };
  }
  /** BOX_HUG: how much of it is on at t (0 with the switch off, and from `down` s before the box's put-down) */
  private boxHugK(plan: ActorPlan, t: number) {
    if (!BOX_HUG.on) return 0;
    let k = 1;
    for (const e of plan.hands) if (e.prop === 'box' && e.verb !== 'hold' && e.t > 0.05) k = Math.min(k, e.t <= t ? 0 : 1 - ss(e.t - BOX_HUG.down[0], e.t - BOX_HUG.down[1], t));
    return minJerk(k);
  }
  private boxHoldMatrix(plan: ActorPlan, body: BodyPose, t: number) {
    return this.boxHold(plan, body, t).m;
  }

  /** 0 = the box carried in front, 1 = resting at the hip: after standing still a moment, back before a walk */
  private boxRestU(id: CastId, t: number) {
    const walking = (tt: number) => {
      if (tt < 0) return true;
      const st = this.scene.blocking.at(tt).actors[id];
      return !!st && st.walkT > 0 && st.walkT < 1 && st.u < 1;
    };
    // (from the walks' own times: searched in 0.1 s steps back and ahead of t, the swing round to the side came in steps,
    // the box and both arms jumping 5-9 cm every 0.1 s, 01's June at 3.4-3.7 s)
    let since = 99, until = 99;
    if (walking(t)) since = until = 0;
    else {
      since = Math.min(99, t + 0);
      for (const w of this.walks.get(id) ?? []) {
        if (w.t1 <= t) since = Math.min(since, t - w.t1);
        if (w.t0 > t) until = Math.min(until, w.t0 - t);
      }
    }
    // and back in front before it's put down, so it's presented, then set down from there
    const plan = this.plans.get(id);
    // (one being set down still counts: past its start the swing round came back, and the put-down began from the hip, both
    // hands jumping 22-27 cm, 01's June at 27.81 s)
    const drop = plan?.hands.find((e) => e.prop === 'box' && e.verb !== 'hold' && e.t + PUT.carry > t);
    const untilDrop = drop ? Math.max(0, drop.t - t) : 99;
    // (and in front at the scene's end: the next scene picks the carry up from the front)
    const untilEnd = this.scene.timing.duration - t;
    return minJerk(ss(0.4, 1.4, since)) * minJerk(ss(0.2, 1.2, until)) * minJerk(ss(0.15, 1.0, untilDrop)) * minJerk(ss(0.3, 1.5, untilEnd));
  }

  /** the carrier's side away from the master camera (+1 = their left), from their settled mark's facing */
  private awaySide(id: CastId, t: number) {
    const st = this.scene.blocking.at(t).actors[id];
    const at = st ? this.place(st) : { x: 0, z: 0, yaw: 0 };
    const cam = CAMERAS.wide.land.pos;
    const toCam = V(cam[0] - at.x, 0, cam[2] - at.z);
    return toCam.dot(leftOf(at.yaw)) > 0 ? -1 : 1;
  }

  /** a held prop over the counter (COUNTER_CLEAR): the hand lifted until the prop's box clears its top */
  private clearOfCounter(c: ToyCharacter, s: 'L' | 'R', a: ArmPose, prop: string, used: THREE.Matrix4, ctx: PerformCtx) {
    const bx = ctx.box?.(prop);
    if (!bx) return;
    const kind = gripKind(prop, s);
    const gw = new THREE.Matrix4().compose(a.wrist.clone().add(c.gripLocal(s, kind).applyQuaternion(a.hand)), a.hand, V(1, 1, 1));
    const obj = gw.multiply(used.clone().invert());
    const x0 = KITCHEN.x0, x1 = KITCHEN.fridge.x0, z0 = ROOM.back, z1 = KITCHEN.zFront + 0.03;
    const E = COUNTER_CLEAR.edge;
    let lift = 0;
    for (const x of [bx.min.x, (bx.min.x + bx.max.x) / 2, bx.max.x])
      for (const z of [bx.min.z, (bx.min.z + bx.max.z) / 2, bx.max.z]) {
        const p = V(x, bx.min.y, z).applyMatrix4(obj);
        // (how far in over the counter: the least of the four sides, positive inside)
        const inside = Math.min(p.x - x0, x1 - p.x, p.z - z0, z1 - p.z);
        const w = ss(0, E, inside);
        if (w <= 0) continue;
        const hob = ss(KITCHEN.stove.x0 - E, KITCHEN.stove.x0, p.x) * (1 - ss(KITCHEN.stove.x1, KITCHEN.stove.x1 + E, p.x));
        const top = KITCHEN.counterTop + COUNTER_CLEAR.grates * hob + COUNTER_CLEAR.gap;
        lift = Math.max(lift, (top - p.y) * w);
      }
    if (lift > 0) a.wrist.y += lift;
  }

  /**
   * a held prop never sinks into its holder: its box (corners, edge midpoints, centre) is tested against the
   * torso (an ellipsoid round the chest) and the head (a sphere), each grown by BODY_CLEAR, and the hand moves
   * forward until every point is clear
   */
  private clearOfBody(c: ToyCharacter, body: BodyPose, s: 'L' | 'R', a: ArmPose, prop: string, used: THREE.Matrix4, ctx: PerformCtx, headK = 1) {
    const bx = ctx.box?.(prop);
    if (!bx) return;
    const kind = gripKind(prop, s);
    const S1 = c.S / 1.45;
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const lean = body.spine?.lean ?? 0;
    const d = DIMS[c.id];
    const chestC = shoulderAt(c, body.pelvis, body.yaw, lean, 1).add(shoulderAt(c, body.pelvis, body.yaw, lean, -1)).multiplyScalar(0.5).addScaledVector(UP, -0.13 * S1);
    const rx = d.chestR[0] * c.S + BODY_CLEAR, ry = 0.2 * S1 + BODY_CLEAR, rz = (d.chestR[2] + d.belly) * c.S + BODY_CLEAR;
    const head = approxHead(c, body);
    const hr = (0.14 * c.S * d.headScale + BODY_CLEAR) * headK;
    const local: THREE.Vector3[] = [];
    const L3 = (lo: number, hi: number) => [lo, (lo + hi) / 2, hi];
    for (const x of L3(bx.min.x, bx.max.x)) for (const y of L3(bx.min.y, bx.max.y)) for (const z of L3(bx.min.z, bx.max.z)) local.push(V(x, y, z));
    const usedInv = used.clone().invert();
    for (let it = 0; it < 3; it++) {
      const gw = new THREE.Matrix4().compose(a.wrist.clone().add(c.gripLocal(s, kind).applyQuaternion(a.hand)), a.hand, V(1, 1, 1));
      const obj = gw.multiply(usedInv);
      let push = 0;
      for (const l of local) {
        const p = l.clone().applyMatrix4(obj);
        const q = p.clone().sub(chestC);
        const x = q.dot(lft), y = q.dot(UP), z = q.dot(fw);
        const k = 1 - (x / rx) ** 2 - (y / ry) ** 2;
        if (k > 0 && z < rz * Math.sqrt(k)) push = Math.max(push, rz * Math.sqrt(k) - z);
        const h = p.clone().sub(head);
        const hx = h.dot(lft), hy = h.dot(UP), hz = h.dot(fw);
        const kk = hr * hr - hx * hx - hy * hy;
        if (headK > 0 && kk > 0 && hz < Math.sqrt(kk)) push = Math.max(push, Math.sqrt(kk) - hz);
      }
      if (push < 1e-4) break;
      a.wrist.addScaledVector(fw, push);
    }
  }

  /**
   * a cup's grip world frame turned about its own (vertical) axis so the hand comes at it from the holder's side:
   * the back of the hand toward the holder's shoulder (and a little out), the palm on the near wall, the
   * fingers round the far side; the forearm never passes through the cup
   */
  /** the hands mid pick-up this frame ("ID|side") */
  /** how much of the table's lift a busy hand takes (0..1): reaching for something on it, withdrawing from a put-down */
  private liftK = new Map<string, number>();
  /** LETTER_GRIP: the hand a page hangs from, moved on it this frame to grip its edge: `rel` the flat hold's hand frame in the moved hand's, by which resolveHold keeps the page in place */
  private pageTilt = new WeakMap<ToyCharacter, { hand: 'L' | 'R'; rel: THREE.Matrix4 }>();
  private boxTilt = new WeakMap<ToyCharacter, { L?: THREE.Matrix4; R?: THREE.Matrix4 }>();
  /** whether each actor was seated (and not walking) when its hands were last posed: LETTER_TWO's look at the page */
  private seatedNow = new Map<string, boolean>();
  /** how much a busy hand still rests like a free one (its fingers flat on the table): reaching out, withdrawing (0..1) */
  private freeK = new Map<string, number>();
  /** this frame's reaches that may lean in further if the posed hand falls short (the pass after posing) */
  private reachGoals = new Map<CastId, ReachGoal>();
  /** TEMPLE_POSED: each hand's share at a temple stroke this sub-frame ("ID|L"), from actingHands */
  private templeNow = new Map<string, number>();
  /** HEAD_CLEAR: the hands at the face in a gesture this sub-frame ("ID|L"), from the gestures */
  private headNow = new Set<string>();
  /** REACH_FACE: each actor's extra lean this sub-frame for a reach over the table (rad), from the put-downs and pickups */
  private reachLean = new Map<CastId, number>();
  /** PHRASE_TABLE: each seated hand's gesture phrase weight this sub-frame ("ID|L"), from actingHands */
  private phraseW = new Map<string, number>();
  private spins = new Map<string, number>();
  /** a SPIN_PROPS grip turned about the prop's upright axis to face the holder, as they sat or stood when they took it */
  private spinGrip(plan: ActorPlan, e: HandEvent | null, s: 'L' | 'R', g: THREE.Matrix4): THREE.Matrix4 {
    if (!e || !SPIN_PROPS.has(e.prop) || e.hand === 'B') return g;
    const key = `${plan.id}|${e.prop}|${e.t}|${s}`;
    let ang = this.spins.get(key);
    if (ang === undefined) {
      ang = 0;
      const m = propMatrix(e.prop, this.droppedAtBefore(plan, e.prop, e.t));
      const st = this.scene.blocking.at(e.t).actors[plan.id];
      if (m && st) {
        const p = this.place(st);
        const hip = p.seat ? V(p.seat.hip[0], 0, p.seat.hip[2]) : V(p.x, 0, p.z);
        const c0 = new THREE.Vector3().setFromMatrixPosition(m);
        const Y = new THREE.Vector3().setFromMatrixColumn(m.clone().multiply(g), 1).setY(0);
        const sg = s === 'L' ? 1 : -1;
        const sh = hip.addScaledVector(leftOf(p.yaw), sg * 0.2);
        const want = sh.sub(c0).setY(0).normalize().addScaledVector(leftOf(p.yaw), sg * 0.4).normalize();
        if (Y.lengthSq() > 1e-6) {
          Y.normalize();
          ang = Math.atan2(Y.x * want.z - Y.z * want.x, Y.x * want.x + Y.z * want.z);
        }
      }
      this.spins.set(key, ang);
    }
    return ang ? new THREE.Matrix4().makeRotationY(-ang).multiply(g) : g;
  }
  /** the hold a put-down ends (this actor's last pick-up of the prop before it) */
  private holdBefore(plan: ActorPlan, e: HandEvent): HandEvent | null {
    let h: HandEvent | null = null;
    for (const x of plan.hands) if (x.t <= e.t && x.verb === 'hold' && x.prop === e.prop) h = x;
    return h;
  }

  /** CUP_REST: the hand that rests round the actor's own cup standing on the table, its pose and weight (or null) */
  /** this frame's CUP_REST weights (key `id|cup`, with the time and the hand they're for: avoidTableProps lets that hand
   *  touch the cup by that much, at that time only) */
  private cupRestW = new Map<string, { t: number; w: number; s: 'L' | 'R'; wrist: THREE.Vector3 }>();
  /** CUP_REST's hand and weight in this pose (LISTEN_MOVE and SEAT_LIFE leave that hand on its cup) */
  private cupRestHand = new Map<string, { s: 'L' | 'R'; w: number }>();
  private cupRest(plan: ActorPlan, body: BodyPose, t: number, arms: { L: ArmPose; R: ArmPose }): { s: 'L' | 'R'; name: string; arm: ArmPose; w: number; lean: number } | null {
    const ctx = this.ctx;
    const names = CUP_REST.own[plan.id];
    if (!ctx || !names) return null;
    for (const name of names) {
      if (ctx.present && !ctx.present(name)) continue;
      // (away from any hand's taking it up or setting it down, by anyone, eased: CUP_REST.clear)
      let wE = 1;
      for (const p of this.plans.values())
        for (const e of p.hands) {
          if (e.prop !== name) continue;
          const a = e.t - CUP_REST.clear, b = e.t + (e.verb === 'drop' ? PUT.carry + this.putBackOf(e) : PICK.reach + PICK.lift) + CUP_REST.clear;
          if (e.verb === 'hold' && e.t <= 0.05) { if (t > a) wE = 0; continue; }
          wE *= 1 - ss(a - CUP_REST.ease, a, t) * (1 - ss(b, b + CUP_REST.ease, t));
        }
      // (and not while it's held: from a hold till its drop, from the plans, pure in t; the event windows above take the weight to
      // 0 round both ends, so the span's hard edges never show)
      let held = false;
      for (const p of this.plans.values()) {
        let since: number | null = null;
        for (const e of p.hands) {
          if (e.prop !== name || e.t > t) continue;
          since = e.verb === 'hold' ? e.t : null;
        }
        if (since !== null) held = true;
      }
      if (held) continue;
      if (wE <= 0) continue;
      const m = propMatrix(name, this.droppedAtBefore(plan, name, t));
      if (!m) continue;
      const cp = new THREE.Vector3().setFromMatrixPosition(m);
      const s: 'L' | 'R' = cp.clone().sub(body.pelvis).dot(leftOf(body.yaw)) >= 0 ? 'L' : 'R';
      const d = Math.hypot(arms[s].wrist.x - cp.x, arms[s].wrist.z - cp.z);
      const wD = 1 - ss(CUP_REST.near[0], CUP_REST.near[1], d);
      if (wE * wD <= 0) continue;
      // (a touch, not a hold: the cup under the fingertips (CUP_REST.touchZ along the hand), so the index and middle pads and the
      // thumb rest on its near wall and the hand needn't reach round it; held under the knuckle pads it was 9 cm out of Felix's
      // reach from his rest, 01 at 57.5, 19 at 59.7)
      const kind = name === 'glass' ? 'cupS' : 'cupM';
      const kH = plan.c.handScale, ax = cupAxis(kind, kH);
      const gw = this.cupFromSide(m, this.gripFor(ctx, name, s, false), body, s);
      const gp = new THREE.Vector3(), gq = new THREE.Quaternion();
      gw.decompose(gp, gq, new THREE.Vector3());
      const r: ArmPose = { wrist: gp.clone().sub(V(s === 'L' ? -ax.x : ax.x, ax.y, CUP_REST.touchZ).multiplyScalar(kH).applyQuaternion(gq)), hand: gq.clone(), fingers: { ...CUP_HOLD_FINGERS[kind], wrap: { y: ax.y, z: CUP_REST.touchZ, r: ax.r } } };
      // (only within the arm's reach: out of it, the hand stopped short in the air beside the glass, 01 at 57.5)
      // (leaning in a little to it: CUP_REST.lean)
      const sh = plan.c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, (body.spine?.lean ?? 0) + CUP_REST.lean, s);
      const reach = (plan.c.dims.upper + plan.c.dims.fore) * CUP_REST.reach;
      const wR = 1 - ss(reach * 0.94, reach, sh.distanceTo(r.wrist));
      const w = wE * wD * wR * CUP_REST.w;
      if (typeof location !== 'undefined' && location.search.includes('toycuprestdebug')) console.warn(`[cup-rest] ${plan.id} ${name} t ${t.toFixed(2)} s ${s} wE ${wE.toFixed(2)} d ${d.toFixed(3)} wD ${wD.toFixed(2)} reach ${reach.toFixed(3)} need ${sh.distanceTo(r.wrist).toFixed(3)} wR ${wR.toFixed(2)}`);
      if (w <= 0) continue;
      this.cupRestW.set(`${plan.id}|${name}`, { t, w, s, wrist: r.wrist.clone() });
      return { s, name, arm: { ...arms[s], wrist: r.wrist, hand: r.hand, fingers: r.fingers }, w, lean: CUP_REST.lean * w };
    }
    return null;
  }

  private cupFromSide(cupM: THREE.Matrix4, grip: THREE.Matrix4, body: BodyPose, s: 'L' | 'R') {
    const c0 = new THREE.Vector3().setFromMatrixPosition(cupM);
    const gw = cupM.clone().multiply(grip);
    const Y = new THREE.Vector3().setFromMatrixColumn(gw, 1).setY(0);
    const sg = s === 'L' ? 1 : -1;
    const sh = body.pelvis.clone().addScaledVector(leftOf(body.yaw), sg * 0.2);
    const want = sh.sub(c0).setY(0).normalize().addScaledVector(leftOf(body.yaw), sg * 0.4).normalize();
    if (Y.lengthSq() < 1e-6) return gw;
    Y.normalize();
    // (within a quarter turn either way: the hand stays on the side away from a mug's handle)
    const ang = clamp(Math.atan2(Y.x * want.z - Y.z * want.x, Y.x * want.x + Y.z * want.z), -1.4, 1.4);
    const rot = new THREE.Matrix4().makeTranslation(c0.x, c0.y, c0.z).multiply(new THREE.Matrix4().makeRotationY(-ang)).multiply(new THREE.Matrix4().makeTranslation(-c0.x, -c0.y, -c0.z));
    return rot.multiply(gw);
  }

  /**
   * the grip (prop space) a hand uses: the set's, its second for the box's left hand, the mirrored corner for a
   * left-hand letter; `flip` turns the phone or the sandwich end for end in the hand (slabFlip: so the hand lays it
   * down fingers forward, never bent back toward the elbow)
   */
  private gripFor(ctx: PerformCtx, prop: string, hand: 'L' | 'R', both: boolean, flip = false): THREE.Matrix4 {
    if (both && hand === 'L') return ctx.grip(prop, true) ?? ctx.grip(prop) ?? new THREE.Matrix4();
    let g = (ctx.grip(prop) ?? new THREE.Matrix4()).clone();
    // the phone sits in the palm and runs out toward the fingers (gripped at its centre, half of it lay over the wrist);
    // held end for end, the grip moves to the other end so it still runs toward the fingers
    if (prop === 'phone') g = new THREE.Matrix4().makeTranslation(0, 0, flip ? -PHONE_GRIP_SHIFT : PHONE_GRIP_SHIFT).multiply(g);
    if (flip && FLIP_PROPS.has(prop)) g = g.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    // (the letter turned in the hand, PAGE_GRIP.turn: the fingers up and in across it from its corner)
    if (prop === 'letter') g = g.multiply(new THREE.Matrix4().makeRotationY(-PAGE_GRIP.turn));
    // a mug held a little below the middle, so the thumb stays under the rim
    if (prop === 'mug' || prop === 'mug2') g = new THREE.Matrix4().makeTranslation(0, -MUG_GRIP_DROP, 0).multiply(g);
    return hand === 'L' ? mirrorGrip(g) : g;
  }

  /**
   * how far up a held spoon is as a microphone: from a `raise` the holder makes while holding it (or from the first
   * frame when the scene seeds the hold seated: 09b opens on 09's game show), until their next gesture or the drop
   */
  private micAt(plan: ActorPlan, t: number) {
    let hold: HandEvent | null = null;
    for (const e of plan.hands) {
      if (e.t > t) break;
      if (e.prop !== 'spoon') continue;
      hold = e.verb === 'hold' ? e : null;
    }
    if (!hold) return 0;
    const ev = this.scene.timing.events.filter((e) => e.kind === 'do' && e.t >= hold!.t - 0.05).map((e) => ({ t: e.t, w: e.text.trim().split(/\s+/) })).filter((e) => e.w[0] === plan.id);
    const raise = ev.find((e) => e.w[1] === 'gesture' && e.w[2] === 'raise');
    const seeded = hold.t <= 0.05 && this.scene.blocking.at(0.06).actors[plan.id]?.posture === 'sit';
    // (raised once the pickup has lifted it: raised during the reach, the lift swept the spoon up through the chin)
    const t0 = raise ? Math.max(raise.t, hold.t > 0.05 ? hold.t + PICK.reach + PICK.lift - 0.1 : raise.t) : seeded ? -1 : null;
    if (t0 === null) return 0;
    const end = ev.find((e) => e.t > t0 + 0.05 && ((e.w[1] === 'gesture' && e.w[2] !== 'raise') || (e.w[1] === 'drop' && e.w[2] === 'spoon')));
    const tEnd = end ? end.t : Infinity;
    return (t0 < 0 ? 1 : ss(t0, t0 + MIC.in, t)) * (Number.isFinite(tEnd) ? 1 - ss(tEnd - MIC.out, tEnd, t) : 1);
  }

  private holdsAny(plan: ActorPlan, t: number) {
    const held = new Set<string>();
    for (const e of plan.hands) {
      if (e.t > t) break;
      if (e.verb === 'hold') held.add(e.prop);
      else held.delete(e.prop);
    }
    return held.size > 0;
  }

  /** how a prop lies when nobody holds it at t, as the set lays it: the phone face down unless it's up, the letter as set */
  private facedownAt(prop: string, t: number) {
    const v = this.scene.blocking.at(Math.max(0, Math.min(t, this.scene.timing.duration))).props[prop]?.value;
    if (prop === 'phone') return v !== 'up';
    if (prop === 'letter') return v === 'facedown';
    return false;
  }

  private flips = new Map<string, boolean>();
  /**
   * a phone or a sandwich is held end for end when its landing asks for it: where it will be put down (or rests, if
   * it's held to the end), the hand that lays it there must point its fingers forward, away from the shoulder; with
   * the set's grip the fingers would point back at the elbow (the wrist bent double, the prop inside the forearm).
   * Decided once per hold (pure), so it never turns in the hand.
   */
  private slabFlip(plan: ActorPlan, e: HandEvent): boolean {
    if (!FLIP_PROPS.has(e.prop) || !this.ctx) return false;
    const key = `${plan.id}|${e.prop}|${e.t}`;
    const hit = this.flips.get(key);
    if (hit !== undefined) return hit;
    const drop = plan.hands.find((h) => h.prop === e.prop && h.verb !== 'hold' && h.t > e.t);
    const tAt = Math.min(this.scene.timing.duration, drop ? drop.t + PUT.carry : this.scene.timing.duration);
    const st = this.scene.blocking.at(tAt).actors[plan.id];
    const spot = propMatrix(e.prop, drop ? st?.to : undefined, this.facedownAt(e.prop, tAt + 0.02));
    let flip = false;
    if (spot && st) {
      const hand = e.hand === 'B' ? 'R' : e.hand;
      const H = spot.clone().multiply(this.gripFor(this.ctx, e.prop, hand, false, false));
      const Z = new THREE.Vector3().setFromMatrixColumn(H, 2).setY(0);
      flip = Z.dot(fwdOf(this.place(st).yaw)) < 0;
    }
    this.flips.set(key, flip);
    return flip;
  }

  private droppedAtBefore(plan: ActorPlan, prop: string, t: number) {
    // the last time anyone put this prop down before t (its spot then)
    let mark: string | undefined;
    for (const [, p] of this.plans)
      for (const e of p.hands)
        if (e.prop === prop && e.verb === 'drop' && e.t < t) {
          const st = this.scene.blocking.at(e.t).actors[p.id];
          mark = st?.to;
        }
    void plan;
    return mark;
  }

  /**
   * a slab (a page, a phone) laid flat on the table top with its grip frame gLocal, from the spot spotM: the turn (an axis
   * in the grip's own frame, through its point) that lifts the hand's wrist above the top, or null when it's there already
   */
  private slabTilt(c: ToyCharacter, s: 'L' | 'R', spotM: THREE.Matrix4, gLocal: THREE.Matrix4, prop: string): { axis: THREE.Vector3; angle: number } | null {
    if (!SLAB_TILT.props.has(prop)) return null;
    const G = spotM.clone().multiply(gLocal);
    const gp = V().setFromMatrixPosition(G);
    const [x0, z0, x1, z1] = TABLE.rect;
    if (Math.abs(gp.y - TABLE.top) > 0.03 || gp.x < x0 - 0.02 || gp.x > x1 + 0.02 || gp.z < z0 - 0.02 || gp.z > z1 + 0.02) return null;
    const minY = TABLE.top + (gripKind(prop, s) === 'page' ? SLAB_TILT.pageClear : SLAB_TILT.clear) * (c.S / 1.45);
    const wristAt = (R: THREE.Matrix4 | null) => this.handForGrip(c, s, R ? G.clone().multiply(R) : G, prop).wrist;
    const w0 = wristAt(null);
    if (w0.y >= minY) return null;
    // about the level line across the grip→wrist way, turned into the grip's frame
    const axisW = w0.clone().sub(gp).cross(UP);
    if (axisW.lengthSq() < 1e-10) return null;
    axisW.normalize();
    const q = new THREE.Quaternion();
    G.decompose(V(), q, V());
    const axis = axisW.applyQuaternion(q.invert());
    const yAt = (a: number) => wristAt(new THREE.Matrix4().makeRotationAxis(axis, a)).y;
    if (yAt(SLAB_TILT.max) < minY) return { axis, angle: SLAB_TILT.max };
    let lo = 0, hi = SLAB_TILT.max;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (yAt(mid) < minY) lo = mid;
      else hi = mid;
    }
    return { axis, angle: hi };
  }

  /** the wrist and hand orientation that puts a hand's grip on a world grip frame */
  private handForGrip(c: ToyCharacter, s: 'L' | 'R', gripW: THREE.Matrix4, prop: string): ArmPose {
    const kind = gripKind(prop, s);
    const pos = V(), q = new THREE.Quaternion(), sc = V();
    gripW.decompose(pos, q, sc);
    const off = c.gripLocal(s, kind).applyQuaternion(q);
    return { wrist: pos.clone().sub(off), hand: q.clone(), fingers: kind === 'page' ? pageFingersAt(c, pos) : kind === 'pinch' ? HANDS.pinch : kind === 'side' ? HANDS.carry : kind === 'palm' ? HANDS.flat : kind === 'cupS' || kind === 'cupM' || kind === 'cupL' ? c.cupHold(kind) : HANDS.wrap };
  }

  /** the pose a hand takes holding a prop (not mid-pickup) */
  private holdPose(plan: ActorPlan, body: BodyPose, prop: string, s: 'L' | 'R', seated: boolean, at: { yaw: number }, t = 0, st?: ActorState, flip = false): ArmPose {
    const pose = this.holdPose0(plan, body, prop, s, seated, at, t);
    if (prop === 'letter' || prop === 'phone') {
      // reading a held page: up in front of the face while a line tagged [reading] (or a `raise`) lasts, the eyes
      // on it; from the line's first *emphasis* word to its end, turned to show the other
      const { read, show } = this.readingOf(plan, prop, t, st);
      if (read > 0 || show > 0) {
        const ctx = this.ctx!;
        const c = plan.c;
        const fw = fwdOf(body.yaw);
        const lft = leftOf(body.yaw);
        const sg = s === 'L' ? 1 : -1;
        const S = c.S / 1.45;
        const head = approxHead(c, body);
        const g = this.gripFor(ctx, prop, s, false, flip);
        const pageAt = (C: THREE.Vector3, Z: THREE.Vector3) => {
          const Zn = Z.clone().normalize();
          const Y = UP.clone().addScaledVector(Zn, -UP.dot(Zn)).normalize();
          const X = new THREE.Vector3().crossVectors(Y, Zn);
          const m = new THREE.Matrix4().makeBasis(X, Y, Zn);
          m.setPosition(C.clone().addScaledVector(Y, -0.1485));
          return this.handForGrip(c, s, m.multiply(g), prop);
        };
        if (read > 0) {
          // chest height, out to the holding hand's side: the eyes drop to it and the face stays clear
          // (a phone: up in front of the face, its screen to the eyes, PHONE_READ)
          const C = readSpot(c, body, prop, s);
          const phoneR = prop === 'phone' && abOn('phoneread');
          // (LETTER_TWO: in both hands it is read square to the chest, further out and tipped back more)
          const two = prop === 'letter' ? this.letterTwoAt(plan, s, t, seated, st).two : 0;
          const LT = LETTER_CHEST.on ? LETTER_CHEST : LETTER_TWO;
          if (two > 0) C.addScaledVector(fw, (LT.fwd - READ.fwd) * S * two).addScaledVector(UP, -(LT.down - READ.down) * S * two);
          const r = phoneR ? this.handForGrip(c, s, phoneReadM(c, body, s, flip).multiply(g), prop) : pageAt(C, fw.clone().negate().addScaledVector(lft, -sg * 0.35 * (1 - two)).addScaledVector(UP, 0.55 + (LT.tilt - 0.55) * two));
          pose.wrist.lerp(r.wrist, read);
          // (a phone turned up to the face from the palm-up hold, about half a turn: the way round held (slerpTurn), or the
          // shorter way flipped as the body moved and the phone's corner jumped 5.5 cm inside a frame, 11 at 44.37)
          pose.hand.copy(phoneR ? slerpTurn(pose.hand, r.hand, read, s) : pose.hand.clone().slerp(r.hand, read));
          // (eased in with the reading: switched at once, the fingers flicked between two sub-frames, 11's Felix at 44.16 s)
          pose.fingers = mixFingers(pose.fingers ?? HANDS.rest, (phoneR ? mixFingers(pose.fingers ?? HANDS.phone, PHONE_LAY, PHONE_READ.flat) : r.fingers) ?? HANDS.rest, read);
          if (phoneR) pose.pole = (pose.pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(sg * PHONE_READ.elbowOut).add(V(0, -1, 0)), read);
        }
        if (show > 0) {
          // held out toward the other, its face to them: from the chest, never further across the body than
          // SHOW.cross, and out to the holding hand's side, so the page clears the chest and the chin
          const other = this.otherActor(plan.id, this.lastFrame!);
          const tp = other ? this.targetPoint(other, this.lastFrame!, null) : null;
          const shL = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, 1);
          const shR = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, -1);
          const chest = shL.clone().add(shR).multiplyScalar(0.5).addScaledVector(UP, -0.1 * S);
          const d = (tp ? tp.clone().sub(chest) : fw.clone()).setY(0).normalize();
          // the angle from the facing to the other, + toward the actor's left; limited, more so across the body
          const a0 = Math.atan2(d.dot(lft), d.dot(fw));
          const a = sg > 0 ? clamp(a0, -SHOW.cross, SHOW.side) : clamp(a0, -SHOW.side, SHOW.cross);
          const out = fw.clone().applyAxisAngle(UP, a);
          const C = chest.clone().addScaledVector(out, SHOW.reach * S).addScaledVector(lft, sg * SHOW.out * S).addScaledVector(UP, SHOW.up * S);
          const r = pageAt(C, d.clone().addScaledVector(UP, 0.15));
          pose.wrist.lerp(r.wrist, show);
          pose.hand.slerp(r.hand, show);
          pose.fingers = mixFingers(pose.fingers ?? HANDS.rest, r.fingers ?? HANDS.rest, show);
          // the elbow out and down, so the upper arm clears the chest
          pose.pole = (pose.pole ?? V(0, -1, 0)).clone().lerp(lft.clone().multiplyScalar(sg * 1.3).add(V(0, -0.6, 0)), show);
        }
        // (turned from the reader to the other low, under the chin: the page swung up across his mouth on its way, 22% of
        // the face, 01's Felix in portrait at 19.4 s)
        if (read > 0 && show > 0) pose.wrist.addScaledVector(UP, -READ_SWAP.dip * S * 4 * read * show).addScaledVector(lft, sg * READ_SWAP.out * S * 4 * read * show);
      }
    }
    // (LETTER_TWO: held in both hands the page is on the body's centre line, not out under the holding shoulder)
    if (prop === 'letter') {
      const two = this.letterTwoAt(plan, s, t, seated, st).two;
      if (two > 0 && this.ctx) {
        const c = plan.c, sg = s === 'L' ? 1 : -1;
        const O = new THREE.Vector3().setFromMatrixPosition(this.pageOf(c, s, pose, this.gripFor(this.ctx, prop, s, false, flip)));
        pose.wrist.addScaledVector(leftOf(body.yaw), (sg * LETTER_TWO.side * (c.S / 1.45) - O.sub(body.pelvis).dot(leftOf(body.yaw))) * two);
        // (LETTER_CHEST: held up with the elbows in by the ribs; not read, in toward the chest and up)
        const kC = LETTER_CHEST.on ? this.letterTwoAt(plan, s, t, seated, st).hold : 0;
        if (kC > 0) {
          const rd = this.readingOf(plan, prop, t, st).read, S = c.S / 1.45, fw = fwdOf(body.yaw);
          pose.wrist.addScaledVector(fw, -LETTER_CHEST.back * S * kC * (1 - rd)).addScaledVector(UP, LETTER_CHEST.up * S * kC * (1 - rd));
          pose.pole = (pose.pole ?? V(0, -1, 0)).clone().lerp(leftOf(body.yaw).multiplyScalar(sg * LETTER_CHEST.pole[0]).add(V(0, LETTER_CHEST.pole[1], 0)).addScaledVector(fw, LETTER_CHEST.pole[2]), kC);
        }
      }
    }
    return pose;
  }

  /** LETTER_GRIP: the wrist and hand frame that grip a page (its frame, pageOf) by its side edge on hand `s`'s side */
  private pageEdgeGrip(c: ToyCharacter, s: 'L' | 'R', page: THREE.Matrix4, other = false): { wrist: THREE.Vector3; hand: THREE.Quaternion } {
    const sx = s === 'L' ? -1 : 1, up = other ? LETTER_GRIP.up2 : LETTER_GRIP.up;
    const gR = new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)).setPosition(LETTER_GRIP.edge[0], other ? LETTER_GRIP.edge2 : LETTER_GRIP.edge[1], 0).multiply(new THREE.Matrix4().makeRotationY(-(Math.PI / 2 - up)));
    const pos = V(), q = new THREE.Quaternion();
    page.clone().multiply(s === 'L' ? mirrorGrip(gR) : gR).decompose(pos, q, V());
    const a = { wrist: pos.sub(V(sx * PAGE_GRIP.corner[0], PAGE_GRIP.plane, PAGE_GRIP.corner[1]).multiplyScalar(c.handScale).applyQuaternion(q)), hand: q };
    hingeOnPage(c, s, a, -up, other ? LETTER_GRIP.tilt2 : LETTER_GRIP.tilt);
    return a;
  }

  /** a held page's own frame (world; its origin the middle of its bottom edge) from the hand that holds it by grip `g` */
  private pageOf(c: ToyCharacter, s: 'L' | 'R', a: { wrist: THREE.Vector3; hand: THREE.Quaternion }, g: THREE.Matrix4) {
    return new THREE.Matrix4().compose(a.wrist.clone().add(c.gripLocal(s, 'page').applyQuaternion(a.hand)), a.hand, V(1, 1, 1)).multiply(g.clone().invert());
  }
  /**
   * LETTER_TWO: how far a letter held in hand `s` is held in both: `two` the page's place (centred), `grip` the other hand
   * on it. From the plan's hand events and the lines alone, but for `grip`'s share of this frame's gestures.
   */
  private letterTwoAt(plan: ActorPlan, s: 'L' | 'R', t: number, seated: boolean, st?: ActorState): { two: number; grip: number; hold: number } {
    if (!LETTER_TWO.on || !seated) return { two: 0, grip: 0, hold: 0 };
    const o = s === 'L' ? 'R' : 'L';
    const T = LETTER_TWO;
    let two = 0, grip = 0, cur: HandEvent | null = null;
    let free = 1, done = false;
    const other: { a: number; b: number }[] = [];
    let open: number | null = null;
    for (const e of plan.hands) {
      if (e.prop === 'letter') {
        if (e.verb === 'hold') {
          if (e.t <= t) cur = e;
        } else if (cur && e.t > cur.t) {
          // (the page's place holds through the put-down's carry and withdraw, where the hold is still the carry's start:
          // let go of as the put-down began, the page and the hand under it jumped 13 cm inside a frame, 01 at 28.00)
          if (e.t + PUT.carry + PUT.back + SETTLE.tail <= t) cur = null;
          else {
            // (the hold's last stretch: the second hand comes off before the carry to the table starts)
            grip = e.t <= t ? 0 : 1 - ss(e.t - T.off[0], e.t - T.off[1], t);
            done = true;
            break;
          }
        }
        continue;
      }
      if (e.hand !== o && e.hand !== 'B') continue;
      if (e.verb === 'hold') open = e.t <= 0.05 ? -Infinity : e.t;
      else {
        other.push({ a: open ?? -Infinity, b: e.t + PUT.carry + PUT.back });
        open = null;
      }
    }
    if (open !== null) other.push({ a: open, b: Infinity });
    if (!cur || cur.hand !== s) return { two: 0, grip: 0, hold: 0 };
    if (!done) grip = 1;
    // (LETTER_GRIP: the first hand's grip, from the lift to the hold's last stretch)
    const hold0 = grip;
    for (const iv of other) free = Math.min(free, Math.max(1 - ss(iv.a - T.busy - 0.5, iv.a - T.busy, t), ss(iv.b + 0.1, iv.b + 0.1 + T.busy, t)));
    const up = cur.t <= 0.05 ? -Infinity : cur.t + PICK.reach;
    const { show } = this.readingAt(plan, t, st);
    // (out to the holding side before the page swings up to be shown: centred through the swing it crossed the holding upper
    // arm, 2.4 cm at 01's 19.25)
    two = (up === -Infinity ? 1 : ss(up, up + PICK.lift, t)) * free * (1 - ss(0, 0.45, show));
    grip *= (up === -Infinity ? 1 : ss(up + T.on_[0], up + T.on_[0] + T.on_[1], t)) * free * (1 - ss(0.02, 0.3, show));
    // (a gesture takes the second hand off the page and gives it back)
    grip *= 1 - (this.phraseW.get(`${plan.id}|${o}`) ?? 0);
    const g = st ? this.gestureAt(plan, st, t) : null;
    if (g && g.name !== 'raise') grip *= 1 - ss(0, T.gest[0], g.u) * (1 - ss(T.gest[1], 1, g.u));
    return { two: minJerk(two), grip: minJerk(clamp(grip, 0, 1)), hold: minJerk(clamp(hold0 * (up === -Infinity ? 1 : ss(up + T.on_[0], up + T.on_[0] + T.on_[1], t)) * (1 - ss(0, 0.45, show)), 0, 1)) };
  }

  /** readingAt for a held prop: a phone comes up PHONE_READ.lag later than a page would */
  private readingOf(plan: ActorPlan, prop: string, t: number, st?: ActorState) {
    const r = this.readingAt(plan, t, st);
    if (prop !== 'phone' || !abOn('phoneread')) return r;
    // (up `lag` later, and down `hold` later: each delay taken only on its own side of the read)
    const up = Math.min(r.read, this.readingAt(plan, t - PHONE_READ.lag, st).read);
    return { read: abOn('phonehold') ? Math.max(up, this.readingAt(plan, t - PHONE_READ.hold, st).read) : up, show: r.show };
  }
  /** PHONE_READ.hold: a phone being read is risen: the eyes stay on its reading spot from there until the eye-line moves on */
  private phoneRisen(plan: ActorPlan, t: number) {
    for (const l of this.scene.timing.lines) {
      if (l.speaker !== plan.id || !l.tags.some((g) => /\bread/.test(g))) continue;
      if (t >= l.t0 + 0.5 && t <= l.t1 + 3) return true;
    }
    return false;
  }
  /** how far into reading (page up in front of the face) and showing (page turned to the other) a holder is */
  readingAt(plan: ActorPlan, t: number, st?: ActorState): { read: number; show: number } {
    let read = 0;
    let show = 0;
    for (const l of this.scene.timing.lines) {
      // (a reading tag: "reading it out", not "dread")
      if (l.speaker !== plan.id || !l.tags.some((g) => /\bread/.test(g))) continue;
      // (to the end of READ_SPAN's slower way down, past the old 0.8)
      if (t < l.t0 - 0.6 || t > l.t1 + Math.max(0.8, 0.15 + READ_SPAN.showOut)) continue;
      const w = ss(l.t0 - 0.5, l.t0 + 0.1, t) * (1 - ss(l.t1 + 0.1, l.t1 + 0.7, t));
      // (READ_SPAN: the reading is the reading tag's own thought, to `lead` s before the line's next tag: through all of
      // "[reading it out] ... Engineer. [excited, talking normally] I'd be building the computers ..." Felix's eyes stayed on the
      // page for 13 s, lids half down, 01 at 9.4-22; he looks up to her as he starts to talk)
      let r1 = l.t1;
      if (READ_SPAN.on && l.tagTimes) {
        const k = l.tagTimes.findIndex((x) => /\bread/.test(x.tag));
        const nx = k >= 0 ? l.tagTimes[k + 1] : undefined;
        if (nx) r1 = Math.min(l.t1, nx.t0 - READ_SPAN.lead);
      }
      const wR = r1 < l.t1 ? ss(l.t0 - 0.5, l.t0 + 0.1, t) * (1 - ss(r1, r1 + READ_SPAN.ease, t)) : w;
      let te = Infinity;
      if (l.emph.length) {
        const first = l.emph[0].split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
        const wd = l.words.findIndex((x) => x.text.toLowerCase().replace(/[^a-z']/g, '') === first);
        if (wd >= 0) te = wordTimes(l)[wd][0] - 0.25;
      }
      // (no stressed word to show it on: read to the end; ss() from Infinity is NaN, and a NaN read was no reading at all,
      // Felix's phone in 11 at 44.7 s)
      // (READ_SPAN.show: read to an earlier tag, the page comes up to be shown from the lowered hold, further than from the
      // reading: over [lead, in] s round the word and back down over `out` s, not 0.4 and 0.6: at those the letter moved
      // 4.5 m/s and Felix's elbow 2.1 cm in a frame, 01 at 19.43 and 22.67, r3-hands)
      const far = r1 < l.t1 && r1 < te - 0.2;
      const sh = te < Infinity ? (far ? ss(te - READ_SPAN.show[0], te + READ_SPAN.show[1], t) : ss(te, te + 0.4, t)) : 0;
      const wS = far ? ss(l.t0 - 0.5, l.t0 + 0.1, t) * (1 - ss(l.t1 + 0.1, l.t1 + 0.1 + READ_SPAN.showOut, t)) : w;
      read = Math.max(read, wR * (1 - sh));
      show = Math.max(show, wS * sh);
    }
    const g = st?.gesture;
    if (g && g.name === 'raise') read = Math.max(read, ss(0, 0.25, g.u) * (1 - ss(0.8, 1, g.u)) * (1 - show));
    return { read: minJerk(read), show: minJerk(show) };
  }

  private holdPose0(plan: ActorPlan, body: BodyPose, prop: string, s: 'L' | 'R', seated: boolean, at: { yaw: number }, t = 0): ArmPose {
    const c = plan.c;
    const D = c.dims;
    const fw = fwdOf(body.yaw);
    const lft = leftOf(body.yaw);
    const sg = s === 'L' ? 1 : -1;
    const sh = shoulderAt(c, body.pelvis, body.yaw, body.spine?.lean ?? 0, sg);
    const base = body.arms[s];
    void at;
    // a spoon held up like a microphone (09's game show), a host's hold: the elbow down by her side, the forearm angled
    // up, the fist just under the chin, the bowl at the mouth a little to the side (never over the face)
    if (prop === 'spoon') {
      const w = this.micAt(plan, t);
      if (w > 0) {
        const S1 = c.S / 1.45;
        const head = approxHead(c, body);
        const mouth = head.clone().addScaledVector(UP, MIC.down * S1).addScaledVector(fw, MIC.fwd * S1);
        const wrist = mouth.clone().addScaledVector(UP, -MIC.below * S1).addScaledVector(lft, sg * MIC.side * S1);
        // fingertips (the spoon) up and tipped back in toward the mouth, the back of the hand out and forward
        const Z = UP.clone().addScaledVector(fw, -MIC.tip).addScaledVector(lft, -sg * MIC.inward).normalize();
        const hand = frameZY(Z, fw.clone().addScaledVector(lft, sg * 0.6).normalize());
        const low = this.holdPose0(plan, body, 'spoon-low', s, seated, at, t);
        const pole = V(0, -1, 0).addScaledVector(lft, sg * MIC.elbowOut).addScaledVector(fw, -MIC.elbowBack);
        // (the chest rule would take this elbow out sideways: the forearm lay flat across her chest; both eased in with the
        // raise, the elbow swung 7.5 cm at once as it began)
        this.elbowLifted.set(s, Math.max(this.elbowLifted.get(s) ?? 0, ss(0.1, 0.5, w)));
        return { wrist: low.wrist.clone().lerp(wrist, minJerk(w)), hand: low.hand.clone().slerp(hand, minJerk(w)), fingers: low.fingers, pole: (low.pole ?? V(0, -1, 0)).clone().lerp(pole, minJerk(w)) };
      }
    }
    switch (prop) {
      case 'box': {
        const ctx = this.ctx!;
        const { m, ang, dir } = this.boxHold(plan, body, t);
        const r = this.handForGrip(c, s, m.clone().multiply(this.gripFor(ctx, 'box', s, true)), 'box');
        const lftB = leftOf(body.yaw + ang);
        // the elbows out to the sides (the forearms run along the box's sides, never through its walls)
        // (BOX_HUG.pole: with the box in at the belly the elbows go back and down by the ribs, less out: out as before, June's
        // left elbow went 2.7 cm into the door's leaf as she came in, 01 at 0-1)
        const kP = this.boxHugK(plan, t), P0 = [1.4, -0.45, -0.25], P = P0.map((x, i) => x + (BOX_HUG.pole[i] - x) * kP);
        const out: ArmPose = { ...r, fingers: BOX_FINGERS, pole: lftB.multiplyScalar(sg * P[0]).add(V(0, P[1], 0)).addScaledVector(dir, P[2]) };
        // (BOX_UNDER: the hands under the base's edge, the box where it was)
        // (walking only: resting on the hip the base is lower and the box is round to the side, the far arm cannot reach under
        // it: that hand lay 7.1 cm inside the box and the box 4.5 cm in her upper arm, 01 at 3.75-27.25)
        // (and not again as the box comes off the hip for its put-down, `down` s before it: the hands went under for a moment
        // and floated 2 cm off the box, 01 at 27.4-27.5)
        let kD = 1;
        for (const e of plan.hands) if (e.prop === 'box' && e.verb !== 'hold' && e.t > 0.05) kD = Math.min(kD, e.t <= t ? 0 : 1 - ss(e.t - BOX_UNDER.down[0], e.t - BOX_UNDER.down[1], t));
        const kU = BOX_UNDER.on ? this.boxHugK(plan, t) * (1 - this.boxRestU(plan.id, t)) * minJerk(kD) : 0;
        const tilt = this.boxTilt.get(c) ?? {};
        delete tilt[s];
        if (kU > 0) {
          const sx = s === 'L' ? -1 : 1;
          const gp = new THREE.Vector3().setFromMatrixPosition(this.gripFor(ctx, 'box', s, true));
          const Yb = V(0, -1, 0), Zb = V(-sx * BOX_UNDER.in_, 0, -1).normalize(), Xb = new THREE.Vector3().crossVectors(Yb, Zb);
          const qM = new THREE.Quaternion().setFromRotationMatrix(m);
          const hand = qM.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xb, Yb, Zb)));
          const Pw = V(sx * (Math.abs(gp.x) - BOX_UNDER.wall - BOX_UNDER.inset), -BOX_UNDER.gap, BOX_UNDER.z).applyMatrix4(m);
          const wrist = Pw.sub(c.gripLocal(s, 'side').applyQuaternion(hand));
          const H0 = new THREE.Matrix4().compose(out.wrist, out.hand, V(1, 1, 1));
          out.wrist = out.wrist.clone().lerp(wrist, kU).addScaledVector(V(sx, 0, 0).applyQuaternion(qM), BOX_UNDER.arc * Math.sin(Math.PI * kU));
          out.hand = out.hand.clone().slerp(hand, kU);
          out.fingers = mixFingers(BOX_FINGERS, BOX_UNDER_FINGERS, kU);
          tilt[s] = new THREE.Matrix4().compose(out.wrist, out.hand, V(1, 1, 1)).invert().multiply(H0);
        }
        this.boxTilt.set(c, tilt);
        return out;
      }
      case 'letter': {
        // reading: in front of the chest, low enough that the page tops out under the chin, its face to the reader (LETTER_HOLD)
        const wrist = sh.clone().addScaledVector(fw, D.fore * 1.05).addScaledVector(UP, seated ? LETTER_HOLD.seated : LETTER_HOLD.standing).addScaledVector(lft, sg * 0.02);
        // (on the table top, where the posed hand ends up anyway (keepAboveTable): left under it, the hold's way down from a
        // read lay under the top and the phone's push on the hand came and went in a frame, 3.6 cm, 01 at 22.63)
        keepAboveTable(wrist, c);
        // (the page tipped back to the reader, LETTER_HOLD.tilt, the hand turned on it by PAGE_GRIP.turn: its fingers up and in
        // across the page)
        const hand = frameZY(UP.clone().addScaledVector(fw, LETTER_HOLD.tilt), fw.clone().addScaledVector(lft, sg * 0.25).addScaledVector(UP, -0.4)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, sg * PAGE_GRIP.turn));
        return { wrist, hand, fingers: pageFingersAt(c, wrist.clone().add(c.gripLocal(s, 'page').applyQuaternion(hand))), pole: lft.clone().multiplyScalar(sg).add(V(0, -1, 0)) };
      }
      case 'glass':
      case 'mug':
      case 'mug2': {
        if (seated) {
          // held on the table top / just above it, in front; lifted toward the face while they look at it
          const wrist = sh.clone().addScaledVector(fw, D.fore * 1.0 + 0.04).addScaledVector(lft, -sg * 0.04);
          wrist.y = TABLE.top + 0.06 * c.S / 1.45;
          let up = 0;
          // (lowered after the eyes and the head have left it, and slowly: down with the head's turn, both popped in one
          // frame, 01's Felix at 94.1, critic r5: CUP_LOOK_DOWN)
          for (const l of plan.looks) if (l.what === prop) up = Math.max(up, ss(l.t0, l.t0 + 0.5, t) * (1 - ss(l.t1 + CUP_LOOK_DOWN[0], l.t1 + CUP_LOOK_DOWN[1], t)));
          if (up > 0) {
            const raised = sh.clone().addScaledVector(fw, D.fore * 0.95).addScaledVector(UP, -0.06).addScaledVector(lft, -sg * 0.09);
            wrist.lerp(raised, minJerk(up));
          }
          // (thumped down on the table on an angry word: acting.ts hits, CUP_HIT)
          wrist.y += cupHitAt(actingOf(this.scene).hits(plan.id), t) * (c.S / 1.45) * (1 - up);
          // (CUP_TURN: the hand turned round the glass, its back and knuckles out toward the room, so the fingers curl round its
          // far side: laid across its front, the wrap's curl all went away from the lens and four straight fingers read as a
          // plank, critic r10's hands gap, 01 at 93.27; pixar-body's numbers)
          const qT = new THREE.Quaternion().setFromAxisAngle(UP, (CUP_TURN[prop] ?? 0) * sg);
          return { wrist, hand: frameZY(fw.clone().addScaledVector(lft, -sg * 0.6).applyQuaternion(qT), lft.clone().multiplyScalar(sg).applyQuaternion(qT)), fingers: c.cupHold(prop === 'glass' ? 'cupS' : 'cupM'), pole: base.pole };
        }
        const wrist = sh.clone().addScaledVector(fw, D.fore * 0.8).addScaledVector(UP, -D.upper * 0.75);
        // (the same hold as the reach's, c.cupHold: no re-grip at the pickup's end)
        return { wrist, hand: frameZY(fw.clone().addScaledVector(lft, -sg * 0.5), lft.clone().multiplyScalar(sg)), fingers: c.cupHold(prop === 'glass' ? 'cupS' : 'cupM'), pole: base.pole };
      }
      case 'phone': {
        const wrist = sh.clone().addScaledVector(fw, D.fore * 0.9).addScaledVector(UP, -0.12).addScaledVector(lft, -sg * 0.08);
        return { wrist, hand: frameZY(fw.clone().addScaledVector(UP, 0.4), UP.clone().multiplyScalar(-1).addScaledVector(fw, -0.6)), fingers: HANDS.phone, pole: base.pole };
      }
      case 'kettle': {
        // carried by its top handle: the back of the hand up, the fingers forward along the bar, the kettle hanging upright
        // under the hand out in front (held as the default holds, the hand on its side, the kettle hung tipped 90 deg on
        // its handle, 14 and 16 from 0 s)
        const wrist = sh.clone().addScaledVector(fw, D.fore * 0.9).addScaledVector(UP, -D.upper * 0.45).addScaledVector(lft, sg * 0.02);
        // (the elbow down and out: lifted clear of the counter the wrist is above the shoulder, and the rest's pole, back,
        // put the elbow up in front of her face, critic r10's must-fix, 14 at 0.10-0.68: KETTLE_POLE)
        let pole = lft.clone().multiplyScalar(sg * KETTLE_POLE.out).add(V(0, -KETTLE_POLE.down, 0)).addScaledVector(fw, -KETTLE_POLE.back);
        let shrug = 0;
        // (KETTLE_LIFT: standing, hung low at the side until it's lifted for the put-down: up first, then in over the counter)
        const kl = seated ? null : kettleLiftAt(plan.hands, t);
        if (kl && kl.s === s && kl.u < 1) {
          const S1 = c.S / 1.45, KL = KETTLE_LIFT;
          const low = sh.clone().addScaledVector(UP, -(D.upper + D.fore) * KL.drop).addScaledVector(lft, sg * KL.out * S1).addScaledVector(fw, KL.fwd * S1);
          // (each eased once: through minJerk of a smoothstep the kettle went up at 7 m/s)
          const ky = ss(KL.up[0], KL.up[1], kl.u), kf = ss(KL.ahead[0], KL.ahead[1], kl.u), kx = ss(KL.in[0], KL.in[1], kl.u);
          // (each in the body's own axes: up, ahead, across)
          const d = wrist.clone().sub(low);
          const dF = d.dot(fw), dL = d.dot(lft);
          // (up past the hold by `over`, so the kettle's bottom is above the counter before it goes in over it: to the hold's
          // own height, it went in under the top and the counter's clearance lifted it 19 cm in a frame, 14 at 0.42; the extra
          // goes over `overOut`, where the counter's clearance holds it up instead)
          // (only where the hold is over the counter: at the table, 16, it lifted the kettle to her face for nothing)
          const overC = wrist.x > KITCHEN.x0 - KL.near && wrist.x < KITCHEN.fridge.x0 + KL.near && wrist.z < KITCHEN.zFront + KL.near ? 1 : 0;
          const over = overC * KL.over * S1 * (1 - ss(KL.overOut[0], KL.overOut[1], kl.u));
          wrist.copy(low).addScaledVector(UP, (d.y + over) * ky).addScaledVector(fw, dF * kf).addScaledVector(lft, dL * kx + sg * KL.swing * S1 * Math.sin(Math.PI * ss(0, 0.9, kl.u)));
          // (hanging, the elbow back and a little out; lifting, out to the side and up, so the forearm stays off the kettle
          // hanging under the hand (blended straight from back to KETTLE_POLE's, the forearm came down through it, 7-10 cm,
          // 14 at 0.30, 16 at 0.3); lifted, KETTLE_POLE's)
          const hang = lft.clone().multiplyScalar(sg * 0.4).addScaledVector(fw, -1);
          // (the elbow up only while the hand is below the shoulder, down past it; and mostly back: out along the shoulder-to-hand
          // line as the hand came level with the shoulder out to the side, the elbow's plane flipped, 8.7 cm in a frame, 14 at 0.30)
          const upK = clamp((sh.y - wrist.y) / (0.12 * S1), -1, 1);
          const lifting = lft.clone().multiplyScalar(sg * KL.liftPole[0]).add(V(0, KL.liftPole[1] * upK, 0)).addScaledVector(fw, -KL.liftPole[2]);
          pole = hang.lerp(lifting, ss(0, 0.25, kl.u) * overC).lerp(pole, ss(0.65, 1, kl.u));
          shrug = KL.shrug * (1 - ky);
        }
        // (the chest rule gives way: out more than down, it lifted the elbow to her chin over the hob, 14 at 0.8-1.2)
        this.elbowLifted.set(s, 1);
        return { wrist, hand: frameZY(fw.clone().addScaledVector(lft, -sg * 0.15), UP), fingers: HANDS.wrap, pole, shrug };
      }
      default: {
        const wrist = sh.clone().addScaledVector(fw, D.fore * 0.85).addScaledVector(UP, -D.upper * 0.55).addScaledVector(lft, -sg * 0.05);
        return { wrist, hand: frameZY(fw.clone().addScaledVector(lft, -sg * 0.5), lft.clone().multiplyScalar(sg)), fingers: HANDS.wrap, pole: base.pole };
      }
    }
  }

  // ---------------------------------------------------------------- the face
  private otherActor(id: CastId, f: StageFrame): string | null {
    const cur = this.scene.director.line(f.t);
    if (cur && cur.speaker !== id && this.plans.has(cur.speaker)) return cur.speaker;
    for (const [oid] of this.plans) if (oid !== id && f.state.actors[oid]?.present) return oid;
    return null;
  }

  /** each actor's last head point before each time they went (left the room), from the Blocking (once per scene) */
  private exits = new Map<string, { t: number; p: THREE.Vector3 | null }[]>();
  private nextExit(id: string, t: number): number | null {
    this.lastSeen(id, t);
    for (const e of this.exits.get(id)!) if (e.t > t) return e.t;
    return null;
  }
  private lastSeen(id: string, t: number): THREE.Vector3 | null {
    let ex = this.exits.get(id);
    if (!ex) {
      ex = [];
      const h = 1 / 120;
      let was = false;
      for (let i = 0; i * h <= this.scene.timing.duration + 0.05; i++) {
        const a = this.scene.blocking.at(i * h).actors[id];
        const vis = !!a && (a.present || a.u < 1);
        if (was && !vis) ex.push({ t: i * h, p: approxHeadPure(this.scene, id, (i - 1) * h) });
        was = vis;
      }
      this.exits.set(id, ex);
    }
    // (the exit as the grid saw it, up to a step after it happened: between the two, gone with no point the eyes went to
    // the front for a sub-frame, 10's portrait at 32.98 s)
    let p: THREE.Vector3 | null = null;
    for (const e of ex) if (e.t <= t + 1 / 120 + 1e-9) p = e.p;
    return p ? p.clone() : null;
  }

  /** a world point for a look/face target: an actor's face, a prop, a mark, or a named fixed thing */
  targetPoint(name: string, f: StageFrame, ctx: PerformCtx | null, precise = false): THREE.Vector3 | null {
    // (GLANCE's places: a seat, a put-down's landing, where a walk goes)
    if (name.startsWith('@seat:')) {
      const S = SEATS[name.slice(6) as 'chair-june'];
      return S ? V(S.hip[0], S.hip[1] + 0.05, S.hip[2]) : null;
    }
    if (name.startsWith('@sitdown:')) {
      // (SIT_GLANCE: beside the seat as it's slid out, on the trailing hand's side)
      const [, mk, sd] = name.split(':');
      const S = SEATS[mk as 'chair-june'];
      if (!S) return null;
      const sfw = fwdOf(S.yaw);
      return V(S.hip[0], S.hip[1] + SIT_GLANCE.up, S.hip[2]).addScaledVector(sfw, SIT_GLANCE.fwd - CHAIR_OUT).addScaledVector(leftOf(S.yaw), (sd === 'L' ? 1 : -1) * SIT_GLANCE.side);
    }
    if (name.startsWith('@put:')) {
      const [, prop, te] = name.split(':');
      const anyPlan = this.plans.values().next().value as ActorPlan | undefined;
      const m = anyPlan && prop in PROP_REST ? propMatrix(prop, this.droppedAtBefore(anyPlan, prop, Number(te) + PUT.carry + 0.02)) : null;
      return m ? V().setFromMatrixPosition(m) : null;
    }
    if (name.startsWith('@way:')) return wayPointPure(this.scene, name.slice(5), f.t);
    if (name.startsWith('@go:')) {
      const mk = name.slice(4);
      if (isSeat(mk)) {
        const S = SEATS[mk as 'chair-june'];
        return V(S.hip[0], 1.0, S.hip[2]);
      }
      const m = MARK_POS[mk];
      return m ? V(m.x, 1.25, m.z) : null;
    }
    const plan = this.plans.get(name);
    if (plan) {
      // (gone: where they were last seen, so a look still easing off them doesn't jump to the front)
      if (!plan.c.root.visible) return this.lastSeen(name, f.t);
      // (and over their last moments before they go, eased onto that point, which is the Blocking's estimate of the head:
      // the face and the estimate differ by 6-7 cm, and cheated toward a near lens the eyes jumped with it, 5.6 cm, 10's
      // portrait at 32.98 s)
      const te = this.nextExit(name, f.t);
      const kx = te === null ? 0 : ss(te - EXIT_EASE, te - 1 / 120, f.t);
      const est = kx > 0 ? approxHeadPure(this.scene, name, f.t) : null;
      const b = this.bodies.get(name);
      const p = precise ? plan.c.faceWorld() : b ? approxHead(plan.c, b) : null;
      if (p) return est ? p.lerp(est, kx) : p;
      // (OTHER_EST: not posed yet this frame, the Blocking's estimate of the head as it moves)
      const pe = OTHER_EST.on ? approxHeadPure(this.scene, name, f.t) : null;
      if (pe) return pe;
      const st = f.state.actors[name];
      if (!st) return null;
      const at = this.place(st);
      const seated = st.posture === 'sit' && !!at.seat;
      return seated ? V(at.seat!.hip[0], 1.12, at.seat!.hip[2]) : V(at.x, 1.45, at.z);
    }
    // (a prop by the prop itself, held or not: held, where the hand hangs it (the set's own rule, obj = grip world · grip⁻¹);
    // down, where it stands, its rest spot or where it was last put down. Held by the hand and down by its rest spot, the
    // eye-line stepped 10-12 cm as a hand took it or let it go, and the face 3.5-3.9 cm inside a frame: 13's Felix taking
    // up his glass at 61.3 s and setting it down at 66.4 s)
    // (and eased between the two over the lift as a hand takes it, and over the last half of the carry as it sets it down:
    // the eyes are on it before its last few frames' hand corrections (the lean that closes a seated reach), so held and
    // down still differed by 5 cm at the moment it was taken)
    const anyPlan = this.plans.values().next().value as ActorPlan | undefined;
    const downAt = (t: number) => {
      const m = name in PROP_REST ? propMatrix(name, anyPlan ? this.droppedAtBefore(anyPlan, name, t) : undefined) : null;
      return m ? V().setFromMatrixPosition(m).add(V(0, PROP_LOOK_UP, 0)) : null;
    };
    const hb = this.heldBy.get(name);
    if (hb) {
      if (!precise) return hb.wrist.clone();
      const g = ctx?.grip(name), gw = ctx ? this.resolveHold(hb.h, ctx).grip : null;
      if (!g || !gw) return new THREE.Vector3().setFromMatrixPosition(hb.c.handWorld(hb.hand));
      const held = V().setFromMatrixPosition(gw.clone().multiply(g.clone().invert())).add(V(0, PROP_LOOK_UP, 0));
      const t = f.t;
      for (const [, p] of this.plans) {
        if (p.c !== hb.c) continue;
        let pick: HandEvent | null = null, put: HandEvent | null = null;
        for (const e of p.hands) {
          if (e.prop !== name || e.t > t) continue;
          if (e.verb === 'hold') pick = e;
          else if (e.verb === 'drop') put = e;
        }
        if (put && (!pick || put.t >= pick.t) && t < put.t + PUT.carry) {
          const to = downAt(put.t + 1e-3);
          if (to) return held.lerp(to, minJerk(clamp((t - put.t - PUT.carry * 0.5) / (PUT.carry * 0.5), 0, 1)));
        } else if (pick && t < pick.t + PICK.reach + PICK.lift) {
          const from = downAt(pick.t);
          if (from) return from.lerp(held, minJerk(clamp((t - pick.t - PICK.reach) / PICK.lift, 0, 1)));
        }
      }
      return held;
    }
    const live = ctx?.target(name);
    if (live) return live;
    const fixed = LOOK_AT[name];
    if (fixed) return V(...fixed);
    const down = downAt(f.t);
    if (down) return down;
    const rest = (PROP_REST as Record<string, { pos: [number, number, number] }>)[name];
    if (rest) return V(rest.pos[0], rest.pos[1] + PROP_LOOK_UP, rest.pos[2]);
    const m = MARK_POS[name];
    if (m) return V(m.x, 1.3, m.z);
    void f;
    return null;
  }

  /**
   * each actor's eye-line as a list of changes (what they look at, from when), on a 1/120 s grid of the scene's own time:
   * reading a held letter or phone, an @do look, the Director's cue (once per scene, lazily)
   */
  private lookTracks = new Map<string, { t: number; name: string | null }[]>();
  /** (`bare`: without its glances, the look GLANCE's cheat to the lens is measured from) */
  private lookTrack(plan: ActorPlan, bare = false) {
    let tr = this.lookTracks.get(plan.id + (bare ? ':bare' : ''));
    if (tr) return tr;
    tr = [];
    const h = 1 / 120;
    for (let i = 0; i * h <= this.scene.timing.duration + 0.05; i++) {
      const t = i * h;
      const B = this.scene.blocking.at(t);
      const st = B.actors[plan.id];
      if (!st) continue;
      const base = this.baseLook(plan, t, st);
      let name = base.name;
      // (WALK_LOOK: walking, not over the shoulder at someone behind: where the walk goes)
      const wl = base.own ? null : this.walkLookAt(plan, t);
      if (wl) name = wl;
      const reads = base.reads;
      // (GLANCE: before a move, where it's going)
      const gl = reads || bare ? null : this.glanceAt(plan, t);
      if (gl) name = gl;
      // (someone who has gone is no longer looked at: a change like any other, eased; looked at until the frame they
      // went, both faces swung to the front at once, 17-21 cm, as Okafor left in 10 at 33.0 s)
      const other = name ? B.actors[name] : undefined;
      if (other && !(other.present || other.u < 1)) name = null;
      if (!tr.length || tr[tr.length - 1].name !== name) tr.push({ t: i === 0 ? -1e9 : t, name });
    }
    this.lookTracks.set(plan.id + (bare ? ':bare' : ''), tr);
    return tr;
  }
  /**
   * the eye-line at t before GLANCE and WALK_LOOK: a held letter or phone being read, an @do look, a direction's LOOK_FROM, or
   * the Director's cue; `own`: the script's own (reading or an @do look), which WALK_LOOK leaves alone
   */
  private baseLook(plan: ActorPlan, t: number, st: ActorState): { name: string | null; reads: boolean; own: boolean } {
    const held = st.hold.L ?? st.hold.R;
    // (and only until it's turned to show the other: following the page as it swung out, the head turned 330 deg/s and its
    // features strobed, 01's Felix at 19.4 s; the eyes go to the other, at the eye-line's own pace, as the page turns)
    const rdg = (held === 'letter' || held === 'phone') ? this.readingOf(plan, held, t, st) : null;
    const reads = !!rdg && rdg.read > 0.5 && rdg.show <= 0.02;
    let name = reads && held ? held : (st.look ?? this.scene.director.actor(plan.id, t).lookAt);
    // (LOOK_FROM: a direction's looks from one to the other)
    if (!st.look && !reads) for (const lk of this.cues(plan).looks) if (t >= lk.t0 && t < lk.t1) name = lk.name;
    return { name, reads, own: reads || !!st.look };
  }
  /**
   * WALK_LOOK: each actor's stretches of a walk where the eye-line would be on someone further round than WALK_LOOK.reach from
   * the way the body faces (approxWalkYawPure), with the look that replaces it: where the walk goes (once per scene, lazily)
   */
  private walkLookLists = new Map<CastId, { a: number; b: number; name: string }[]>();
  private walkLooks(plan: ActorPlan) {
    let out = this.walkLookLists.get(plan.id);
    if (out) return out;
    out = [];
    const W = WALK_LOOK, h = 1 / 60, lines = this.scene.timing.lines, lens = CAMERAS.wide.land.pos;
    const nameAt = (t: number) => {
      const st = this.scene.blocking.at(t).actors[plan.id];
      return st ? this.baseLook(plan, t, st) : null;
    };
    // (not on their own line, talking to the other over the shoulder, nor in their own single, close or over-the-shoulder,
    // where the face stays to the lens: looking where she went, June turned the back of her head to her close on "They do.",
    // 16 at 6.6; Felix his face 108 deg from the lens in his OTS, 08 at 26.6)
    const free = (t: number) => {
      if (lines.some((l) => l.speaker === plan.id && t >= l.t0 - 0.1 && t <= l.t1 + 0.1)) return false;
      const sh = this.scene.director.shot(t);
      return !((sh.kind === 'single' || sh.kind === 'close' || sh.kind === 'ots') && sh.subject === plan.id);
    };
    for (const w of this.walks.get(plan.id) ?? []) {
      const runs: { a: number; b: number }[] = [];
      for (let t = w.t0; t <= w.t1 + 1e-9; t += h) {
        const bl = nameAt(t);
        const yaw = approxWalkYawPure(this.scene, plan.id, t);
        if (!bl || bl.own || !bl.name || !this.plans.has(bl.name) || yaw === null || !free(t)) continue;
        const e = approxHeadPure(this.scene, plan.id, t), o = approxHeadPure(this.scene, bl.name, t);
        if (!e || !o || Math.abs(lerpAngle(0, Math.atan2(o.x - e.x, o.z - e.z) - yaw, 1)) <= W.reach) continue;
        const last = runs[runs.length - 1];
        if (last && t - last.b <= W.fill) last.b = t;
        else runs.push({ a: t, b: t });
      }
      for (const r of runs) {
        if (r.b - r.a < W.min) continue;
        // (from the walk's start when it's that near it: the eyes go first, where the body is about to go; as far back as
        // `free` allows)
        let a = r.a;
        if (r.a - w.t0 <= W.lead) while (a - h >= w.t0 - GLANCE.walk.lead && free(a - h)) a -= h;
        // (and not where it turns the face from the audience: the way past `lens` rad from the master wide's lens while the
        // other is within it, for at least half the stretch. A walk away from the lens is the blocking, and there the eye-line
        // on the other is what keeps the face in the shot: Felix rushing to the kettle in 15's establish showed the back of his
        // head from his jump up, 160 deg from the lens, and June going to the lamp in 13's; the master wide, the same through
        // every cut, so a cut doesn't change the choice)
        let away = 0, n = 0;
        for (let t = r.a; t <= r.b + 1e-9; t += h) {
          const bl = nameAt(t), e = approxHeadPure(this.scene, plan.id, t), q = wayPointPure(this.scene, plan.id, t);
          const o = bl?.name ? approxHeadPure(this.scene, bl.name, t) : null;
          if (!e || !q || !o) continue;
          const off = (p: THREE.Vector3) => Math.abs(lerpAngle(0, Math.atan2(p.x - e.x, p.z - e.z) - Math.atan2(lens[0] - e.x, lens[2] - e.z), 1));
          n++;
          if (off(q) > W.lens && off(o) <= W.lens) away++;
        }
        if (n && away >= n / 2) continue;
        // (and on to the next change of eye-line when that comes soon: one look, not a look back for a moment between two)
        const n0 = nameAt(r.b)?.name ?? null;
        let b = r.b;
        for (let t = r.b; t <= r.b + W.hold && free(t); t += h) {
          if ((nameAt(t)?.name ?? null) !== n0 || this.glanceAt(plan, t)) {
            b = t;
            break;
          }
        }
        // (never into the walk before it: a stretch starting at a walk's start begins after the last one's end)
        const prev = out[out.length - 1];
        if (prev && a < prev.b) a = prev.b;
        out.push({ a, b, name: `@way:${plan.id}` });
      }
    }
    this.walkLookLists.set(plan.id, out);
    return out;
  }
  /** WALK_LOOK: the look that stands in for the eye-line at t, or null */
  private walkLookAt(plan: ActorPlan, t: number): string | null {
    for (const g of this.walkLooks(plan)) if (t >= g.a && t < g.b) return g.name;
    return null;
  }
  /** BREATH_TALK: each actor's spoken phrases ([first word's start, last word's end], in order; once per scene, lazily) */
  private phraseLists = new Map<CastId, [number, number][]>();
  private speechPhrases(id: CastId) {
    let out = this.phraseLists.get(id);
    if (out) return out;
    out = [];
    for (const l of this.scene.timing.lines) {
      if (l.speaker !== id) continue;
      const ws = wordTimes(l);
      if (!ws.length) {
        out.push([l.t0, l.t1]);
        continue;
      }
      // (the line's first phrase from the voice's own start, a performed tag before its words included)
      let a = Math.min(l.t0, ws[0][0]), b = ws[0][1];
      for (let k = 1; k < ws.length; k++) {
        if (ws[k][0] - b >= BREATH_TALK.pause) {
          out.push([a, b]);
          a = ws[k][0];
        }
        b = Math.max(b, ws[k][1]);
      }
      out.push([a, Math.max(b, l.t1 > b && l.t1 - b < BREATH_TALK.pause ? l.t1 : b)]);
    }
    out.sort((x, y) => x[0] - y[0]);
    this.phraseLists.set(id, out);
    return out;
  }
  /** BREATH_TALK: the breath at t, 0-1 (the resting cycle away from speech) */
  private breathAt(plan: ActorPlan, t: number) {
    const B = BREATH_TALK;
    const rest = (x: number) => 0.5 + 0.5 * Math.sin((x + plan.seed) * Math.PI * 2 / B.rest);
    const ph = this.speechPhrases(plan.id);
    // (the phrase whose breath is in: the latest whose inhale has begun, its start no earlier than the one before's end)
    const startOf = (i: number) => Math.max(ph[i][0] - B.lead, i > 0 ? ph[i - 1][1] : -Infinity);
    let i = -1;
    for (let k = 0; k < ph.length && startOf(k) <= t; k++) i = k;
    /** after phrase j's end, back to the resting cycle */
    const after = (j: number, x: number) => B.low + (rest(x) - B.low) * ss(ph[j][1], ph[j][1] + B.back, x);
    if (i < 0) return rest(t);
    const [a, b] = ph[i], s0 = startOf(i);
    const v0 = i > 0 ? after(i - 1, s0) : rest(s0);
    const deep = Math.min(B.deep, B.shallow + B.perS * (b - a));
    if (t < a) return v0 + (deep - v0) * ss(s0, a, t);
    if (t <= b) return deep - (deep - B.low) * Math.pow(clamp((t - a) / Math.max(0.05, b - a), 0, 1), 0.85);
    return after(i, t);
  }
  /** GLANCE: each actor's glances as the rules leave them (once per scene, lazily): when, at what, and whether in their own close */
  private glanceLists = new Map<CastId, { a: number; b: number; name: string; walk: number; seat: boolean; subj: boolean }[]>();
  private glances(plan: ActorPlan) {
    let out = this.glanceLists.get(plan.id);
    if (out) return out;
    const all: { a: number; b: number; name: string; walk: number; seat: boolean }[] = [];
    for (const e of plan.hands) {
      if (e.t <= 0.05) continue;
      if (e.verb === 'drop') all.push({ a: e.t - GLANCE.put.lead, b: e.t + PUT.carry * GLANCE.put.until, name: `@put:${e.prop}:${e.t}`, walk: -1, seat: false });
      if (e.verb === 'hold') all.push({ a: e.t - GLANCE.pick.lead, b: e.t + PICK.reach, name: e.prop, walk: -1, seat: false });
    }
    (this.walks.get(plan.id) ?? []).forEach((w, i) => {
      if (isSeat(w.to)) all.push({ a: w.t1 - GLANCE.chair.lead, b: w.t1 - GLANCE.chair.lead + GLANCE.chair.dur, name: `@seat:${w.to}`, walk: i, seat: true });
      all.push({ a: w.t0 - GLANCE.walk.lead, b: w.t0 + GLANCE.walk.hold, name: `@go:${w.to}`, walk: i, seat: false });
    });
    // (SIT_GLANCE: sitting down, at the seat beside the hip on the trailing hand's side, kept over a line)
    const sits: { a: number; b: number; name: string; walk: number; seat: boolean }[] = [];
    for (const sp of this.postures.get(plan.id) ?? []) {
      if (sp.posture !== 'sit' || !Number.isFinite(sp.t1) || sp.t1 - SIT < 0.05) continue;
      const st = this.scene.blocking.at(sp.t1).actors[plan.id];
      if (!st || !isSeat(st.to)) continue;
      // (the trailing hand: the one not going to the table, as the sit reads it)
      const v = this.restVariantAt(plan, sp.t1 + SIT_HAND.after).cur;
      const nearS: 'L' | 'R' = leftOf(SEATS[st.to as 'chair-june'].yaw).z < 0 ? 'R' : 'L';
      const lead: 'L' | 'R' = v === 'lap' ? (nearS === 'L' ? 'R' : 'L') : nearS;
      const t0 = sp.t1 - SIT;
      // (not on their own line: talking, the eye-line stays on the listener as GLANCE's do; swept down to the seat mid-line
      // from a walking body, the head whipped round at 14 rad/s, 14's June at 16.0 s)
      if (this.scene.timing.lines.some((l) => l.speaker === plan.id && t0 - SIT_GLANCE.lead >= l.t0 - 0.1 && t0 - SIT_GLANCE.lead <= l.t1)) continue;
      sits.push({ a: t0 - SIT_GLANCE.lead, b: t0 + SIT_GLANCE.hold, name: `@sitdown:${st.to}:${lead === 'L' ? 'R' : 'L'}`, walk: -2, seat: false });
    }
    // (none started on their own line, or within GLANCE.line of one they're listening to)
    const lines = this.scene.timing.lines;
    const onLine = (t: number) => lines.some((l) => (l.speaker === plan.id ? t >= l.t0 && t <= l.t1 : t >= l.t0 - GLANCE.line && t <= l.t1 + GLANCE.line));
    // (in their own single or close: the shot at the glance's middle)
    const own = (g: { a: number; b: number }) => {
      const sh = this.scene.director.shot((g.a + g.b) / 2);
      return (sh.kind === 'single' || sh.kind === 'close') && sh.subject === plan.id;
    };
    // (GLANCE_CLIP: one started before the other's first word and ending soon after it is cut short there, so the eyes go
    // from the thing to the speaker on the word: June watched the kettle onto the stove and looked round to Felix on his
    // "One", 14 at 0.76; dropped, she stared at him through the put-down)
    const clipped = all.map((g0) => {
      // (GLANCE.own: a pickup's or put-down's glance that would start on their own line starts on its last word instead, when
      // there's time left before the move: dropped, the eyes went down to the glass only after the hand had set off, 01's
      // Felix at 92.05, and to the letter he was laying down, 27.9)
      let g = g0;
      const mine = g.walk === -1 ? lines.find((l) => l.speaker === plan.id && g.a >= l.t0 - 0.1 && g.a <= l.t1) : undefined;
      if (mine && g.b - (mine.t1 - GLANCE.own.tail) >= GLANCE.own.min && !lines.some((l) => l !== mine && l.speaker === plan.id && l.t0 < g.b && l.t1 > mine.t1)) {
        g = { ...g, a: Math.max(g.a, mine.t1 - GLANCE.own.tail) };
        if (!lines.some((l) => l.speaker !== plan.id && g.a >= l.t0 - GLANCE.line && g.a <= l.t1 + GLANCE.line)) return g;
      }
      if (!onLine(Math.max(0, g.a))) return g;
      // (VOICE_WORDS: the other's first word as the voice says it)
      const w0 = (x: (typeof lines)[number]) => wordTimes(x)[0][0];
      const l = lines.find((x) => x.speaker !== plan.id && x.words.length && g.a < w0(x) - GLANCE_CLIP.before && g.b > w0(x) && g.b - w0(x) < GLANCE_CLIP.after);
      return l && !lines.some((x) => x.speaker === plan.id && x.t1 > g.a && x.t0 < g.b) ? { ...g, b: w0(l) } : null;
    }).filter((g): g is (typeof all)[number] => !!g);
    const kept = [...clipped, ...sits].map((g) => ({ ...g, subj: own(g) }));
    // (one a walk in their own close: the one nearer its start)
    out = kept.filter((g) => !(g.seat && g.subj && kept.some((h) => h !== g && h.walk === g.walk && !h.seat)));
    this.glanceLists.set(plan.id, out);
    return out;
  }
  /**
   * how much the eye-line round t is on a person (0..1): the share of [t - SEAT_TWIST.on[0], t + SEAT_TWIST.on[1]] the look
   * track spends on someone, eased (SEAT_TWIST is for a look at someone: on a glance at a glass beside him, the chest turned
   * 11 deg and Felix's eyes dropped out of his single's band, 01 at 92.5)
   */
  /** the look track's eased share on the thing `name` round t (as onPersonK for people) */
  private onNameK(plan: ActorPlan, t: number, name: string) {
    const tr = this.lookTrack(plan);
    if (!tr.length) return 0;
    const a = t - SEAT_TWIST.on[0], b = t + SEAT_TWIST.on[1];
    let on = 0;
    for (let i = this.lookIndex(plan, a); i < tr.length && tr[i].t < b; i++) {
      const s0 = Math.max(a, tr[i].t), s1 = Math.min(b, i + 1 < tr.length ? tr[i + 1].t : Infinity);
      if (s1 > s0 && tr[i].name === name) on += s1 - s0;
    }
    return ss(0, 1, on / (b - a));
  }
  private onPersonK(plan: ActorPlan, t: number) {
    const tr = this.lookTrack(plan);
    if (!tr.length) return 0;
    const a = t - SEAT_TWIST.on[0], b = t + SEAT_TWIST.on[1];
    let on = 0;
    for (let i = this.lookIndex(plan, a); i < tr.length && tr[i].t < b; i++) {
      const s0 = Math.max(a, tr[i].t), s1 = Math.min(b, i + 1 < tr.length ? tr[i + 1].t : Infinity);
      const nm = tr[i].name;
      if (s1 > s0 && nm && this.plans.has(nm)) on += s1 - s0;
    }
    return ss(0, 1, on / (b - a));
  }
  /** GLANCE: what the eyes go to just before (and into) a move at t, or null */
  private glanceAt(plan: ActorPlan, t: number): string | null {
    for (const g of this.glances(plan)) if (t >= g.a && t < g.b) return g.name;
    return null;
  }
  /** how much of the eye-line at t is a GLANCE (0..1, eased in and out as the eye-line itself is): `subj`, the part in their own close */
  /**
   * AWAY_LENS: the person a thinking glance away ('away') swings off, in the actor's own close or single (the shot at the
   * glance's middle): the one the look track was on before it; elsewhere null (off the body's facing, as before). Off the
   * body's facing, June's head turned past it, away from Felix and her close, to profile with the bun to the lens, on three
   * long lines (18 at 16.7-19.3, 18~enforce 12.3-15.1, 14~warning 14.5-15.9). Fixed per glance, so a cut inside it doesn't
   * move it
   */
  private thinkFrom(plan: ActorPlan, t: number): string | null {
    const tr = this.lookTrack(plan);
    let best = -1, bestD = Infinity;
    for (let i = 1; i < tr.length; i++) {
      if (tr[i].name !== 'away') continue;
      const a = tr[i].t, b = i + 1 < tr.length ? tr[i + 1].t : this.scene.timing.duration;
      const d = t < a ? a - t : t > b ? t - b : 0;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0 || bestD > LOOK_TURN_MAX + 0.1) return null;
    const prev = tr[best - 1].name;
    if (!prev || !this.plans.has(prev)) return null;
    const a = tr[best].t, b = best + 1 < tr.length ? tr[best + 1].t : this.scene.timing.duration, m = (a + b) / 2;
    const sh = this.scene.director.shot(m);
    if (!((sh.kind === 'single' || sh.kind === 'close') && sh.subject === plan.id)) return null;
    // (only where the body-relative point would take the head more than AWAY_LENS.far off the eye-line: elsewhere it's a
    // small move already and stays as it was)
    const st = this.scene.blocking.at(m).actors[plan.id];
    const e = approxHeadPure(this.scene, plan.id, m), o = approxHeadPure(this.scene, prev, m);
    if (!st || !e || !o) return null;
    const yaw = this.place(st).yaw, sd = plan.seed % 2 ? 1 : -1;
    const old = fwdOf(yaw).multiplyScalar(2).addScaledVector(leftOf(yaw), 0.8 * sd);
    const off = Math.abs(lerpAngle(0, Math.atan2(old.x, old.z) - Math.atan2(o.x - e.x, o.z - e.z), 1));
    return off > AWAY_LENS.far ? prev : null;
  }
  private glanceW(plan: ActorPlan, t: number) {
    const win = (a: number, b: number, out = LOOK_TURN) => ss(a - LOOK_TURN, a + LOOK_TURN, t) * (1 - ss(b - out, b + out, t));
    let w = 0, subj = 0;
    for (const g of this.glances(plan)) {
      if (g.subj) {
        // (GLANCE.subjOut: in their own close, a glance at a thing that stays the eye-line after it (a pickup's prop, then held
        // and read) hands the head back slowly, from the glance's end over 2 x subjOut s, so the head turns after the eyes at a
        // natural pace, and toward the thing where it's being lifted to, not where it lay: handed back over the glance's own
        // 0.56 s, the head swung 58 deg in 0.27 s to the phone on the table and back up as it was lifted to read, Felix in his
        // close, 11 at 43.8-44.2)
        const same = this.sameAfter(plan, g);
        subj = Math.max(subj, same ? win(g.a, g.b + GLANCE.subjOut, GLANCE.subjOut) : win(g.a, g.b));
      } else w = Math.max(w, win(g.a, g.b));
    }
    return { w, subj };
  }
  /** EYE_HOLD's weight at t, and how much of it is on a look at nothing ('away'): each of the last few eye-lines held from
   *  `after` s past its arrival, let go of from `out` s before the next one's cue through its turn; each window with its own
   *  look's kind, so neither jumps at a change (the one before is still counted) */
  private eyeHoldK(plan: ActorPlan, t: number) {
    const tr = this.lookTrack(plan);
    if (!tr.length) return { k: 0, away: 0 };
    const i = this.lookIndex(plan, t), H = EYE_HOLD;
    let k = 0, kA = 0;
    for (let j = Math.max(0, i - 2); j <= i; j++) {
      const nm = tr[j].name, thing = !!nm && nm !== 'away' && !this.plans.has(nm);
      const kin = j === 0 ? 1 : minJerk(clamp((t - (tr[j].t + LOOK_TURN + (thing ? H.thing.after : H.after))) / (thing ? H.thing.ease : H.ease), 0, 1));
      const nx = tr[j + 1];
      const kout = nx ? 1 - minJerk(clamp((t - (nx.t - H.out)) / (H.out + LOOK_TURN), 0, 1)) : 1;
      const w = kin * kout;
      if (w > k) k = w;
      if (tr[j].name === 'away') kA = Math.max(kA, w);
    }
    return { k, away: k > 0 ? kA / k : 0 };
  }
  /** does the eye-line stay on a glance's thing after it, for GLANCE.subjOut x 2 s (GLANCE.subjOut) */
  private sameAfter(plan: ActorPlan, g: { a: number; b: number; name: string }) {
    const tr = this.lookTrack(plan);
    const i = this.lookIndex(plan, g.b + 1e-3);
    if (!tr.length || tr[i].name !== g.name) return false;
    return i + 1 >= tr.length || tr[i + 1].t > g.b + 2 * GLANCE.subjOut;
  }
  private lookIndex(plan: ActorPlan, t: number, bare = false) {
    const tr = this.lookTrack(plan, bare);
    let lo = 0, hi = tr.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (tr[m].t <= t) lo = m;
      else hi = m - 1;
    }
    return lo;
  }
  private lookNameAt(plan: ActorPlan, t: number) {
    const tr = this.lookTrack(plan);
    return tr.length ? tr[this.lookIndex(plan, t)].name : null;
  }
  /** LOOK_HUNCH at t: the curl over a thing in their own hand (0..1) and the head's overshoot as they look up from it (rad) */
  private lookHunch(plan: ActorPlan, t: number): { k: number; over: number } {
    const tr = this.lookTrack(plan);
    if (!tr.length) return { k: 0, over: 0 };
    let k = 0, over = 0;
    // (the span under way and the one before: a look up from the held thing is the change at the span's end)
    for (let i = Math.max(0, this.lookIndex(plan, t + LOOK_HUNCH.lead + LOOK_HUNCH.out) - 2); i < tr.length && tr[i].t <= t + LOOK_HUNCH.lead + LOOK_HUNCH.out; i++) {
      const name = tr[i].name;
      if (!name || !(name in PROP_REST)) continue;
      const a = Math.max(0, tr[i].t), b = i + 1 < tr.length ? tr[i + 1].t : Infinity;
      const mid = Math.min(b, a + 0.5);
      const st = this.scene.blocking.at(mid).actors[plan.id];
      if (!st || (st.hold.L !== name && st.hold.R !== name)) continue;
      if (t < a || t > b + LOOK_HUNCH.out + 1) continue;
      k = Math.max(k, ss(a, a + LOOK_HUNCH.in, t) * (1 - ss(b - LOOK_HUNCH.lead, b - LOOK_HUNCH.lead + LOOK_HUNCH.out, t)));
      if (Number.isFinite(b)) over += LOOK_HUNCH.over * settleBump(t - (b + LOOK_HUNCH.overAt));
    }
    return { k, over };
  }
  /**
   * the point the eyes are on at t: the current look, eased in from the one before it (and that from the one before), turning
   * the direction from the eyes (a straight line between two points can pass by the head and swing the eyes round)
   */
  /** does a startled line (or a snap) start round t, so a look may turn at LOOK_SNAP */
  private lookSnapAt(plan: ActorPlan, t: number) {
    for (const l of this.scene.timing.lines) {
      if (l.t1 < t - 0.4 || l.t0 > t + 0.4) continue;
      if (l.tags.some((g) => /startl|snap|jolt|jump/.test(g))) return true;
    }
    void plan;
    return false;
  }
  /**
   * the pace of eye-line change `i` (from `q` to `p`, seen from `eye` with the body at `yaw`): the turn (rad), the head's
   * time over it (s) and when it begins; and the angles lookPoint eases along
   */
  private lookTurn(plan: ActorPlan, tr: { t: number; name: string | null }[], i: number, eye: THREE.Vector3, yawNow: number, q: THREE.Vector3, p: THREE.Vector3, f?: StageFrame) {
    const late = this.lookLate(tr, i);
    // (LOOK_PACE: standing, round the facing before the change, not the body's now)
    const yaw = f ? this.paceYaw(plan.id, tr[i].t, yawNow, f) : yawNow;
    const a = q.clone().sub(eye), b = p.clone().sub(eye);
    // (round the front of the body, the way a head turns, not the shorter way: from one side to the other the shorter
    // way passed behind the head and swung it round through its back, the face 12-26 cm in a frame: 06's Felix
    // turning from June to the homework on the fridge at 7.3 s and back at 9.3 s. Between two things both well round
    // behind, the shorter way still: through the front it swung the head the whole way round and back)
    const ya = Math.atan2(a.x, a.z), yb = Math.atan2(b.x, b.z);
    const pa = Math.atan2(a.y, Math.hypot(a.x, a.z)), pb = Math.atan2(b.y, Math.hypot(b.x, b.z));
    const ra = lerpAngle(0, ya - yaw, 1), rb = lerpAngle(0, yb - yaw, 1);
    const kF = 1 - ss(LOOK_FRONT[0], LOOK_FRONT[1], Math.abs(rb - ra));
    // (paced so the head, which takes about LOOK_HEAD_SHARE of the turn, peaks at LOOK_RATE (rad/s), LOOK_SNAP on a
    // startled line: over LOOK_TURN alone, a big change turned the head 400-600 deg/s and its features strobed in the four
    // shutter samples, 01's Felix in close-up at 19.4 s)
    // (on the turn as shown: from a look round behind, the head turned to the front already, a change from there was paced
    // as the whole way round, 1.2 s, while the body turned under it and took the old point past straight behind, which
    // flipped the way round the front and the face 17 cm between two frames: Felix's in 10 at 33.8 s, Okafor gone)
    const shown = (r: number) => r * (1 - ss(LOOK_BEHIND, Math.PI, Math.abs(r)));
    const turn = Math.hypot(Math.abs(shown(rb) - shown(ra)) * kF + Math.abs(lerpAngle(0, rb - ra, 1)) * (1 - kF), pb - pa);
    const rate = this.lookSnapAt(plan, tr[i].t) ? LOOK_SNAP : LOOK_RATE;
    const share = this.isPlace(tr[i].name) ? LOOK_PLACE_SHARE : LOOK_HEAD_SHARE;
    const dur = Math.min(LOOK_TURN_MAX, Math.max(LOOK_TURN, (1.875 * turn * share) / rate));
    // (never started before its someone is there: from where they weren't yet, the eye-line eased toward the front and
    // jumped round to them as they came on, 16.6 cm, 19's June to Ada at 59.0 s)
    const tw0 = late ? Math.max(tr[i].t, tr[i].t + LOOK_TURN - dur) : tr[i].t + LOOK_TURN - dur;
    return { a, b, pa, pb, ra, rb, kF, turn, dur, tw0, yaw };
  }
  /**
   * LOOK_PACE: the facing an eye-line change `tc` is paced and turned round (lookTurn): standing still at one mark from
   * `before` s ahead of it to its arrival, the facing the look before it asks for (faceYawAt, `at` s before the cue); otherwise (seated, walking, arriving)
   * the body's facing now. A standing body turns toward its look (faceYawAt), so measured from the facing now, a change to
   * something behind sped up as the body came round under it (the behind-fade took less of the turn), its start ran back
   * past t, and the head whipped 150 deg in three frames, the look point 1.2 m in one (06's Felix from June to the homework
   * on the fridge at 6.87, review r6)
   */
  /**
   * LOOK_FACE (LOOK_BACK's facing): standing still at a mark where the body turns to what it looks at (faceYawAt: no `face`,
   * not at the wall switch, no walk or sit near), a look is round behind or not by the facing it asks for itself (the mark's
   * facing turned LOOK_FACE of the way to it), which never leaves it behind; elsewhere by the body's facing now. (By the facing
   * now, which lags the look, a thing behind that the body was turning to was held over the camera's shoulder, on the other
   * side, and let go of as the body came round: the eye-line swung across in two frames, the head 30 deg a frame, 06's
   * Felix from June to the homework on the fridge at 6.87, review r6)
   */
  private backYaw(id: CastId, t: number, p: THREE.Vector3, yaw: number) {
    // (look-dev: globalThis.__toyAB.lookface = false plays LOOK_FACE and LOOK_PACE off, the facing now, for A/B)
    if (!abOn('lookface')) return yaw;
    const st = this.standingAt(id, t);
    if (!st || st.face || st.posture === 'sit' || st.postureU < 1 || (st.walkT > 0 && st.walkT < 1 && st.u < 1) || this.switchNow(id, t)) return yaw;
    const at = this.place(st);
    if (at.seat) return yaw;
    for (const w of this.walks.get(id) ?? []) if (w.t1 > t - ARRIVE.ease && w.t0 < t + LOOK_TURN_MAX) return yaw;
    for (const q of this.postures.get(id) ?? []) if (q.t1 > t - LOOK_TURN_MAX && q.t0 < t + LOOK_TURN_MAX) return yaw;
    return at.yaw + lerpAngle(0, Math.atan2(p.x - at.x, p.z - at.z) - at.yaw, 1) * LOOK_FACE;
  }
  private paceYaw(id: CastId, tc: number, yaw: number, f: StageFrame) {
    if (!abOn('lookface')) return yaw;
    // (judged over the change's own stretch, from `before` s ahead of its cue to its arrival, never by t: it holds or it
    // doesn't for the whole of the change, so the eye-line never steps from one facing to the other mid-turn)
    const t0 = tc - LOOK_PACE.before, t1 = tc + LOOK_TURN;
    const now = this.standingAt(id, t1), then = this.standingAt(id, t0);
    const still = (s: ActorState) => s.posture !== 'sit' && s.postureU >= 1 && !(s.walkT > 0 && s.walkT < 1 && s.u < 1);
    if (!now || !then || now.to !== then.to || !still(now) || !still(then) || this.place(now).seat) return yaw;
    for (const w of this.walks.get(id) ?? []) if (w.t1 > t0 - ARRIVE.ease && w.t0 < t1 + 0.05) return yaw;
    for (const p of this.postures.get(id) ?? []) if (p.t1 > t0 && p.t0 < t1) return yaw;
    return this.faceYawAt(id, tc - LOOK_PACE.at, f);
  }
  /**
   * is eye-line change `i` onto someone not there yet when it would have begun (it starts on its cue instead, so it may
   * arrive later). (Every change arrives LOOK_TURN after its cue, as it always did: one paced longer starts that much sooner.
   * Started on its cue, a big turn landed up to 0.9 s late, after the line it was for had begun: 06's Felix to the homework)
   */
  private lookLate(tr: { t: number; name: string | null }[], i: number) {
    const nm = tr[i].name;
    if (!nm || !this.plans.has(nm)) return false;
    const o = this.scene.blocking.at(tr[i].t - (LOOK_TURN_MAX - LOOK_TURN)).actors[nm];
    return !o || !(o.present || o.u < 1);
  }
  /**
   * the point the eyes are on at t: the current look, eased in from the one before it (and that from the one before), turning
   * the direction from the eyes (a straight line between two points can pass by the head and swing the eyes round).
   * `eyes`: at the eyes' pace (EYE_LEAD), which lead the head round: over EYE_LEAD.share of the head's time, no further ahead
   * of it than EYE_LEAD.max rad; otherwise the head's
   */
  private lookPoint(plan: ActorPlan, t: number, eye: THREE.Vector3, yaw: number, pointOf: (name: string | null) => THREE.Vector3, bare = false, eyes = false, f?: StageFrame): THREE.Vector3 {
    const tr = this.lookTrack(plan, bare);
    if (!tr.length) return pointOf(null);
    const at = (i: number, depth: number): THREE.Vector3 => {
      const p = pointOf(tr[i].name);
      if (i === 0 || depth >= LOOK_CHAIN) return p;
      if (t - tr[i].t >= (this.lookLate(tr, i) ? LOOK_TURN_MAX : LOOK_TURN)) return p;
      const q = at(i - 1, depth + 1);
      const { a, b, pa, pb, ra, rb, kF, turn, dur, tw0, yaw: yP } = this.lookTurn(plan, tr, i, eye, yaw, q, p, f);
      const la = Math.max(0.05, a.length()), lb = Math.max(0.05, b.length());
      let w = minJerk(clamp((t - tw0) / dur, 0, 1));
      if (eyes && turn > 1e-4) w = Math.max(w, minJerk(clamp((t - tw0) / eyeLeadTime(turn, dur, LAG.head), 0, 1)));
      if (w <= 0) return q;
      if (w >= 1) return p;
      const dirAt = (ry: number, pt: number) => V(Math.sin(yP + ry) * Math.cos(pt), Math.sin(pt), Math.cos(yP + ry) * Math.cos(pt));
      const pt = pa + (pb - pa) * w;
      const front = dirAt(ra + (rb - ra) * w, pt);
      const short = dirAt(ra + lerpAngle(0, rb - ra, 1) * w, pt);
      const d = short.lerp(front, kF);
      if (d.lengthSq() < 1e-6) d.copy(front);
      d.normalize();
      return eye.clone().addScaledVector(d, la + (lb - la) * w);
    };
    // (the latest change already begun: up to LOOK_TURN_MAX - LOOK_TURN ahead of its cue)
    return at(this.lookIndex(plan, t + LOOK_TURN_MAX - LOOK_TURN, bare), 0);
  }

  /** a look target that's a place (set-layout LOOK_AT), not a person or a prop */
  private isPlace(name: string | null) {
    return !!name && name in LOOK_AT && !this.plans.has(name) && !(name in PROP_REST);
  }
  /** each actor's expression terms (EX) read from the Director's cue at grid step k (EXPR_EASE.grid), once each */
  private exprGrid = new Map<CastId, Map<number, Float64Array>>();
  private exprSample(plan: ActorPlan, k: number) {
    let m = this.exprGrid.get(plan.id);
    if (!m) this.exprGrid.set(plan.id, (m = new Map()));
    let x = m.get(k);
    if (x) return x;
    const tt = k * EXPR_EASE.grid;
    const cue = this.scene.director.actor(plan.id, tt);
    const em = emotionFace(cue.emotion, cue.emotionAmt);
    x = new Float64Array(EX_N);
    x[EX.lids] = em.lids;
    x[EX.squint] = em.squint;
    x[EX.smile] = em.smile;
    x[EX.raise] = em.brows.raise;
    x[EX.worry] = em.brows.worry;
    x[EX.angry] = em.brows.angry;
    x[EX.asym] = em.brows.asym;
    x[EX.tilt] = em.tilt;
    x[EX.tired] = cue.emotion === 'tired' ? 0.03 * cue.emotionAmt : 0;
    // (an emotion's open mouth only between lines)
    x[EX.open] = em.open * (cue.speaking ? 0 : 1);
    x[EX.brow] = cue.brow * 0.5;
    // nods on stressed words: a quick dip with a little anticipation (half as deep listening)
    x[EX.nod] = cue.nod * 0.1 * (cue.speaking ? 1 : 0.5);
    // a look away drops the eyes; a look at a place turns the head further
    const ln = this.lookNameAt(plan, tt);
    x[EX.away] = ln === 'away' ? 1 : 0;
    x[EX.place] = this.isPlace(ln) ? 1 : 0;
    m.set(k, x);
    return x;
  }
  /** the expression at t: each term the mean over its window (EXPR_EASE) of the grid's samples joined by straight lines */
  private exprAt(plan: ActorPlan, t: number) {
    const out = new Float64Array(EX_N);
    const h = EXPR_EASE.grid;
    for (const [lo, hi, W] of [[0, EX_WORD, EXPR_EASE.mood], [EX_WORD, EX_SLOW, EXPR_EASE.word], [EX_SLOW, EX_N, EXPR_EASE.mood]] as const) {
      const a = (t - W / 2) / h;
      const b = (t + W / 2) / h;
      for (let k = Math.floor(a); k < b; k++) {
        const u0 = Math.max(0, a - k);
        const u1 = Math.min(1, b - k);
        if (u1 <= u0) continue;
        const xa = this.exprSample(plan, k);
        const xb = this.exprSample(plan, k + 1);
        const wb = (u1 * u1 - u0 * u0) / 2;
        const wa = u1 - u0 - wb;
        for (let i = lo; i < hi; i++) out[i] += xa[i] * wa + xb[i] * wb;
      }
      for (let i = lo; i < hi; i++) out[i] /= b - a;
    }
    return out;
  }
  /**
   * how much the eyes dart at t (0..1): on a person, eased off within DART_STEADY s of a change of eye-line (a turn is the
   * eyes' and the head's together; darts are for a held look)
   */
  private dartK(plan: ActorPlan, t: number) {
    const tr = this.lookTrack(plan);
    if (!tr.length) return 0;
    const i = this.lookIndex(plan, t);
    const name = tr[i].name;
    if (!name || !this.plans.has(name)) return 0;
    const since = t - tr[i].t, until = i + 1 < tr.length ? tr[i + 1].t - t : Infinity;
    return ss(DART_STEADY, DART_STEADY + 0.2, since) * ss(0.05, 0.25, until);
  }
  /**
   * a blink as the eye-line turns to or from something that isn't the one it was on (a prop, a place, a glance away, another
   * person): most such turns, hashed, land a blink at the turn's start (TURN_BLINK.share), not every one
   */
  /** LOOK_TWIST: each body's twist before the look's share is added (faceFor runs twice per pose) */
  private twistBase = new WeakMap<BodyPose, number>();
  /** STAND_ARMS: the standing habit's weight each body's hanging arms were posed with (for a stroke's own hang) */
  private habitW = new WeakMap<BodyPose, number>();
  /** STAND_ARMS: the standing habit's weight at t, 1 standing, let go of over STAND_ARMS_EASE before each sit or stand and taken up after it */
  private standHabitK(plan: ActorPlan, t: number) {
    let k = 1;
    const E = STAND_ARMS_EASE;
    for (const p of this.postures.get(plan.id) ?? []) if (t > p.t0 - E && t < p.t1 + E) k *= 1 - ss(p.t0 - E, p.t0, t) * (1 - ss(p.t1, p.t1 + E, t));
    return k;
  }
  private turnBlink(plan: ActorPlan, t: number, eye: THREE.Vector3, yaw: number, pointOf: (name: string | null) => THREE.Vector3, f?: StageFrame) {
    const tr = this.lookTrack(plan);
    let b = 0;
    for (let i = this.lookIndex(plan, t + LOOK_TURN_MAX); i > 0; i--) {
      if (tr[i].t + LOOK_TURN < t - 0.3) break;
      // (on the eyes' move, as it starts: EYE_LEAD; and only a big one, TURN_BLINK.min)
      const lt = this.lookTurn(plan, tr, i, eye, yaw, pointOf(tr[i - 1].name), pointOf(tr[i].name), f);
      if (lt.turn < TURN_BLINK.min) continue;
      const tc = lt.tw0 + TURN_BLINK.lead;
      const x = t - tc;
      if (x < -0.07 || x > 0.22) continue;
      // (onto a person, always: the eyes lead the head round to them and the blink lands on the turn, critic r8 at 14's kettle)
      if (!(tr[i].name && this.plans.has(tr[i].name as CastId)) && hash01(plan.seed + tr[i].t * 3.1) > TURN_BLINK.share) continue;
      if (actingOf(this.scene).nearCut(plan.id, tc)) continue;
      // (TURN_BLINK.apart: not within this of one of acting's own blinks: the two made a double blink, the eyes shut, open wide
      // for 2-3 frames and shut again, June's head lifting in 12 at 29.7-30.0 and 13 at 56.8-57.2, review r8)
      if (abOn('blinkapart') && actingOf(this.scene).blinkTimes(plan.id).some((tb) => Math.abs(tb - tc) < TURN_BLINK.apart)) continue;
      b = Math.max(b, x < 0 ? 1 - (x / -0.07) ** 2 : x < 0.035 ? 1 : 1 - Math.pow((x - 0.035) / 0.185, 0.8));
    }
    return clamp(b, 0, 1);
  }
  /**
   * EXPRESS_STAND: standing still, the attitude's spine (express.ts): its lean in (at most `fwd`) or back (`back`), and a slump
   * of `slump` rad per unit of dropped shoulders (a tired or grieving stand sags: June at the table with her box, 01 at 6-28,
   * stood bolt upright), `max` in all; out over `out` s before a walk and in over `in` s after it. `&toyoff=standlean`
   */
  private standLean(plan: ActorPlan, t: number) {
    const E = EXPRESS_STAND;
    if (!E.on) return 0;
    const xp = expressAt(this.scene, plan.id, t);
    if (xp.k <= 0) return 0;
    let k = 1;
    for (const w of this.walks.get(plan.id) ?? []) k *= 1 - ss(w.t0 - E.out, w.t0, t) * (1 - ss(w.t1, w.t1 + E.in, t));
    if (k <= 0) return 0;
    return k * clamp(clamp(xp.body.lean, -E.back, E.fwd) + E.slump * Math.max(0, -xp.body.shrug), -E.back, E.max);
  }
  /** express.ts CHANGE_BLINK: each actor's attitude changes that no blink of the acting's marks, once */
  private changeBlinks = new Map<string, number[]>();
  private changeBlink(plan: ActorPlan, t: number) {
    let bl = this.changeBlinks.get(plan.id);
    if (!bl) {
      const own = actingOf(this.scene).blinkTimes(plan.id);
      bl = expressChanges(this.scene, plan.id).filter((x) => !own.some((b) => Math.abs(b - x) < CHANGE_BLINK.clear));
      this.changeBlinks.set(plan.id, bl);
    }
    let b = 0;
    for (const tb of bl) {
      const x = t - tb;
      if (x < -0.07 || x > 0.145) continue;
      // (the acting's blink shape: shut in 0.07 s, held a frame, open over 0.11, acting.ts BLINK_QUICK)
      b = Math.max(b, x < 0 ? 1 - (x / -0.07) ** 2 : x < 0.035 ? 1 : 1 - Math.pow((x - 0.035) / 0.11, 0.8));
    }
    return b;
  }
  private faceFor(plan: ActorPlan, st: ActorState, cue: ActorCue, f: StageFrame, ctx: PerformCtx, body: BodyPose, precise: boolean): FacePose {
    const c = plan.c;
    const t = f.t;
    // eye-line
    const rd = this.heldBy.get('letter')?.c === c ? this.readingAt(plan, t, st) : this.heldBy.get('phone')?.c === c ? this.readingOf(plan, 'phone', t, st) : { read: 0, show: 0 };
    // (what the eyes are on, eased from the last thing over LOOK_TURN after it changes: the cue's look is a step, and the
    // head snapped 8-10 cm between two frames at every change, 13's June at 54.0 and 56.8 s)
    const pointOf = (name: string | null) => {
      let p: THREE.Vector3 | null = null;
      if (name && name !== 'away') {
        // (a page or a phone in this actor's own hand: where it's read, before the head, so the eyes leaving it for the other
        // don't first follow it as it swings out to be shown, 01's Felix at 19.4 s)
        // (eased onto it as the reading starts: the moment it was picked up, the eyes leapt from it on the table to there,
        // Felix's face 9 cm inside a frame in 11 at 43.93 s)
        const hb = (name === 'letter' || name === 'phone') ? this.heldBy.get(name) : undefined;
        // (read and shown together: as one turns into the other the larger of the two dipped to half, and the eyes followed the
        // page halfway out as it swung, 258 deg/s)
        // (a phone risen to read stays read where it was held as it goes down: following it down to the lap, Felix's head bowed
        // until only his hair was in frame, 11 at 49.9, PHONE_READ.hold)
        const kRead = hb && hb.c === c ? (name === 'phone' && abOn('phonehold') && this.phoneRisen(plan, t) ? 1 : Math.min(1, rd.read + rd.show)) : 0;
        p = kRead < 1 ? this.targetPoint(name, f, ctx, precise) : null;
        if (hb && kRead > 0) {
          const spot = readSpot(c, body, name, hb.hand);
          // (LETTER_TWO: read in both hands, it is in front of the chest)
          const two2 = name === 'letter' ? this.letterTwoAt(plan, hb.hand, t, this.seatedNow.get(plan.id) ?? false, st).two : 0;
          if (two2 > 0) spot.addScaledVector(fwdOf(body.yaw), ((LETTER_CHEST.on ? LETTER_CHEST : LETTER_TWO).fwd - READ.fwd) * (c.S / 1.45) * two2).addScaledVector(UP, -((LETTER_CHEST.on ? LETTER_CHEST : LETTER_TWO).down - READ.down) * (c.S / 1.45) * two2).addScaledVector(leftOf(body.yaw), (hb.hand === 'L' ? -1 : 1) * READ.side * (c.S / 1.45) * two2);
          p = p ? p.lerp(spot, kRead) : spot;
        }
        // cheat toward the lens when looking at another actor
        if (p && this.plans.has(name) && ctx.cheat > 0) {
          const p0 = p.clone();
          // (CHEAT_BACK.lens: the cheat fades out as the lens goes round opposite the one looked at, seen from the eyes: there
          // it swung the look round behind toward a lens at the actor's back, Felix's face from Okafor at the door to the camera,
          // 10 at 31.3-32.0, and its turn flipped sides at the opposite, a 162 deg head-whip inside a frame, 10's 9:16 at 31.20)
          let ch = ctx.cheat;
          // (CHEAT_BACK.off: how far round behind the body the lens is, seen from the eyes; the lens fade and the share below
          // act only there: with the lens in front, the cheat round to a lens nearly opposite the one looked at is the classic
          // profile to the camera, Felix to June in 06 at 0.0, and faded it was the back of his head)
          const eyeC = approxHead(c, body);
          const camYaw = Math.atan2(ctx.cam.x - eyeC.x, ctx.cam.z - eyeC.z);
          let wOff = abOn('cheatback') ? ss(CHEAT_BACK.off[0], CHEAT_BACK.off[1], Math.abs(lerpAngle(0, camYaw - body.yaw, 1))) : 0;
          // (let go of through a walk, by its envelope as LOOK_BACK's kStill: a walker's body turns under the look, up to 300
          // deg/s as Felix sets off in 06 at 0.9, and the weight swept in in 0.07 s, his look 50 deg, a head-whip)
          for (const w of this.walks.get(plan.id) ?? []) {
            if (wOff <= 0 || t < w.t0 || t > w.t1) continue;
            const dw = w.t1 - w.t0;
            wOff *= 1 - ss(w.t0, w.t0 + 0.2 * dw, t) * (1 - ss(w.t1 - 0.2 * dw, w.t1, t));
          }
          let fade = 0;
          if (wOff > 0) {
            const gap = Math.abs(lerpAngle(0, camYaw - Math.atan2(p0.x - eyeC.x, p0.z - eyeC.z), 1));
            fade = ss(CHEAT_BACK.lens[0], CHEAT_BACK.lens[1], gap);
            ch *= 1 - fade * wOff;
          }
          p.lerp(ctx.cam, ch);
          // (CHEAT_BACK.prop: with the lens round behind the body no cheat can open the face, it only turns the head from the one
          // looked at round to the lens, and the nearer they stand the further (the lerp's lens term outweighs a near one's ~3:1):
          // Felix at the door, the wide's lens 124-157 deg behind him, turned his face 95-110 deg from Okafor, 0.65 m in front of
          // him, to the camera, and as Okafor walked past him and the lens fade let the cheat back in his head whipped round, 10
          // at 30.5-31.9 in both aspects. Faded whole there, it lost the two-shot's lost profile of someone beside, June's eye
          // to the lens at Felix 88 deg round, 06 at 38.75-48: so the turn is held to a share of how far round the true look
          // already is, little for someone in front, June's 46 deg kept)
          if (wOff > 0) {
            const a0 = Math.atan2(p0.x - eyeC.x, p0.z - eyeC.z);
            const d = lerpAngle(0, Math.atan2(p.x - eyeC.x, p.z - eyeC.z) - a0, 1);
            // (`min`: a small turn is kept for someone in front too, the lost profile of the one with her back to the lens: held to
            // the share alone, June's eye went and left the back of her head, 05~retrain's 9:16 at 2.25)
            // (and going with the lens fade, as the lens goes opposite: held at `min` there, the small turn left as the cheat
            // faded swung the look 20 deg in a tenth of a second as Okafor passed close by, 10's 9:16 at 31.0)
            const allow = Math.max(CHEAT_BACK.min * (1 - fade), CHEAT_BACK.prop * Math.abs(lerpAngle(0, a0 - body.yaw, 1)));
            if (Math.abs(d) > allow) p.sub(eyeC).applyAxisAngle(UP, (Math.sign(d) * allow - d) * wOff).add(eyeC);
          }
          // (CHEAT_BACK: never past LOOK_BACK.max from the front unless the look truly is, and then no further round than it
          // is: with the lens on the far side from the one looked at, the cheat took the eye-line
          // round behind into LOOK_BACK's band, which hands the look over to the camera's shoulder: June stared into the lens
          // through Felix's line, 18~enforce's 9:16 opening at 0-3.1, and Felix at the door turned his face from Okafor to the
          // camera behind him, 10 at 30.6-31.2 (the true look 1 deg round, cheated 143). Capped 0.5 rad past the true look
          // as well, it undid the two-shot's own cheat, the faces opened to the lens, 06 at 20-22.5 and 36.75-48)
          if (abOn('cheatback')) {
            const eye = approxHead(c, body);
            const yawB = this.backYaw(plan.id, t, p0, body.yaw);
            const a0 = Math.atan2(p0.x - eye.x, p0.z - eye.z), r0 = lerpAngle(0, a0 - yawB, 1);
            const d = lerpAngle(0, Math.atan2(p.x - eye.x, p.z - eye.z) - a0, 1);
            const cap = Math.max(Math.abs(r0), LOOK_BACK.max);
            // (let go of as the true look nears straight behind, where its side flips, and through a walk (its envelope, as
            // LOOK_BACK's kStill): there the cheat carried June's look across straight behind as Felix crossed behind her, and
            // held back from it her head swung from one shoulder to the other, 13 at 2.8-3.2, which WALK_SIDE keeps one turn)
            let wG = 1 - ss(CHEAT_BACK.behind[0], CHEAT_BACK.behind[1], Math.abs(r0));
            for (const w of this.walks.get(plan.id) ?? []) {
              if (t < w.t0 || t > w.t1) continue;
              const dw = w.t1 - w.t0;
              wG *= 1 - ss(w.t0, w.t0 + 0.2 * dw, t) * (1 - ss(w.t1 - 0.2 * dw, w.t1, t));
            }
            if (wG > 0 && Math.abs(r0 + d) > cap) {
              const d2 = Math.sign(r0 + d) * cap - r0;
              p.sub(eye).applyAxisAngle(UP, (d2 - d) * wG).add(eye);
            }
            // (CHEAT_WALK: through a walk, no further round than CHEAT_WALK.cap unless the look truly is)
            if (CHEAT_WALK.on) {
              let envW = 0;
              for (const w of this.walks.get(plan.id) ?? []) {
                if (t < w.t0 || t > w.t1) continue;
                const dw = w.t1 - w.t0;
                envW = Math.max(envW, ss(w.t0, w.t0 + 0.2 * dw, t) * (1 - ss(w.t1 - 0.2 * dw, w.t1, t)));
              }
              const dN = lerpAngle(0, Math.atan2(p.x - eye.x, p.z - eye.z) - a0, 1), capW = Math.max(Math.abs(r0), CHEAT_WALK.cap);
              // (not for someone round behind: there the cheat carries the look across as they cross, 13 at 2.8-3.4, and the cap
              // flipped June's head from one shoulder to the other and back, 1,400 deg/s)
              const kW = envW * (1 - ss(CHEAT_WALK.front[0], CHEAT_WALK.front[1], Math.abs(r0)));
              if (kW > 0 && Math.abs(r0 + dN) > capW) p.sub(eye).applyAxisAngle(UP, (Math.sign(r0 + dN) * capW - r0 - dN) * kW).add(eye);
            }
          }
        }
        // (LOOK_BACK: round behind, over a shoulder and held there; let go of over a walk's start and taken up over its end,
        // as the walk's own look behind is: switched off as a walk set off, the eye-line jumped round, June's head 37 deg in
        // a frame, 14 at 12.92 s)
        // (LOOK_BACK.tail: taken up from the walk's last fifth to `tail` s past its end: by its end, the held point swung 100 deg
        // round in 0.28 s as Felix came to the counter with June behind him, the head 25 deg in a frame, 08 at 13.93, the freeze QA)
        let kBack = st.walkT > 0 && st.walkT < 1 && st.u < 1 ? 1 - ss(0, 0.2, st.walkT) * (1 - ss(0.8, 1, st.walkT)) : 1;
        if (abOn('backtail')) for (const w of this.walks.get(plan.id) ?? []) {
          if (t < w.t0 || t > w.t1 + LOOK_BACK.tail) continue;
          const d = w.t1 - w.t0;
          kBack = Math.min(kBack, 1 - ss(w.t0, w.t0 + 0.2 * d, t) * (1 - ss(w.t1 - 0.2 * d, w.t1 + LOOK_BACK.tail, t)));
        }
        if (p && (kBack > 0 || abOn('backbehind'))) {
          const eye = approxHead(c, body);
          const v = p.clone().sub(eye);
          // (LOOK_FACE: standing where the body turns to what it looks at, judged from the facing this look asks for)
          const yawB = this.backYaw(plan.id, t, p, body.yaw);
          const r = lerpAngle(0, Math.atan2(v.x, v.z) - yawB, 1);
          if (Math.abs(r) > LOOK_BACK.max) {
            const cv = (ctx.side ?? ctx.cam).clone().sub(eye);
            const camS = clamp(Math.sin(Math.atan2(cv.x, cv.z) - yawB) / LOOK_BACK.camSoft, -1, 1);
            const own = Math.sign(r) || Math.sign(camS) || 1;
            // (the shoulder: the target's own side, going over to the camera's through the front as it nears straight behind)
            // (the master wide's side, not the shot's camera: that one changes at a cut, and the shoulder flipped with it and the
            // head in one frame, the bun too: 14 at 1.68-1.77, June at the kettle round to Felix behind her, critic r8)
            const k = ss(LOOK_BACK.band[0], LOOK_BACK.band[1], Math.abs(r));
            const r2 = LOOK_BACK.max * (own * (1 - k) + camS * k);
            // (part of the way, as points, the held one and the thing itself: a part of the turn, r2 - r, jumped by a whole turn as
            // the thing crossed straight behind (and the short way round, where r2 - r crossed a half turn in the band), and the
            // eye-line swung round, Felix's head at 1,200-4,000 rad/s on his walk to the counter, 08 at 13.5-13.93, keeper)
            const held = eye.clone().add(v.applyAxisAngle(UP, r2 - r));
            // (LOOK_BACK.behind: a look round past the band's start is taken up by how far round it is too, not only by the walk's
            // phase: let go of over a walk's end and its tail, the raw eye-line on someone straight behind drove the head, and the
            // rig's behind-fade flipped it from one shoulder through the front to the other as they crossed straight behind, June
            // at the lamp switch with Felix behind her, 13 at 2.8-3.4, head-body -56 -> +52 deg)
            // (only where the camera's side is clear, |camS| past `sideFrom`: with the master wide along his facing, the held point
            // sat near the front and Felix's head swung 70 deg back to the raw look as it left the band, 08 at 14.23)
            // (and not on a walk, by the walk's own envelope without the tail: there the walker's turn moves the camera's side, and
            // the take-up whipped Felix's head round at 105 rad/s, 08 at 13.77; cut off by the walk's end instead, June's head
            // jumped 6 cm in a sub-frame, 13 at 3.70)
            let kStill = 1;
            for (const w of this.walks.get(plan.id) ?? []) {
              if (t < w.t0 || t > w.t1) continue;
              const d = w.t1 - w.t0;
              kStill = Math.min(kStill, 1 - ss(w.t0, w.t0 + 0.2 * d, t) * (1 - ss(w.t1 - 0.2 * d, w.t1, t)));
            }
            const kB = abOn('backbehind') ? Math.max(kBack, ss(LOOK_BACK.band[0], LOOK_BACK.band[1], Math.abs(r)) * ss(LOOK_BACK.sideFrom[0], LOOK_BACK.sideFrom[1], Math.abs(camS)) * kStill) : kBack;
            // (WALK_SIDE: walking, the raw look on someone crossing straight behind is mirrored onto the held side (the same
            // distance from straight behind), so the rig's behind-fade doesn't swing the head from one shoulder to the other as
            // they cross: June walking to the lamp switch with Felix behind her, head-body -56 -> +52 deg over 13 at 3.0-3.4; 08 13.53)
            // (by a weight, not a gate: how far past LOOK_BEHIND, over WALK_SIDE.on rad, and let go of by LOOK_BACK's own take-up
            // (kB) rather than the walk's end: switched whole there, Felix's head stepped back 46 deg in a tenth of a second, 08 at 13.9)
            let raw = p;
            // (WALK_SIDE.cam: mirrored when the target is on the other side from the camera's, the band's end side, not from the
            // held point's side r2: that one moves over from the target's own side to the camera's inside the band and passed zero
            // at |r| 2.65 with the mirror already 74% on, a one-frame step of the look point across straight behind, the very
            // swing WALK_SIDE removes (codereview-acting-r8); wM is 0 for |camS| < sideFrom[0] and |r| < LOOK_BEHIND, so the
            // weight stays continuous)
            if (abOn('walkside') && Math.sign(r) !== Math.sign(abOn('walkcam') ? camS : r2)) {
              const wM = ss(LOOK_BEHIND, LOOK_BEHIND + WALK_SIDE.on, Math.abs(r)) * ss(LOOK_BACK.sideFrom[0], LOOK_BACK.sideFrom[1], Math.abs(camS));
              if (wM > 0) raw = p.clone().lerp(eye.clone().add(p.clone().sub(eye).applyAxisAngle(UP, -2 * r)), wM);
            }
            p = kB >= 1 ? held : raw.clone().lerp(held, kB);
          }
        }
      }
      if (!p) {
        const away = name === 'away';
        // (AWAY_LENS: in their own close or single, off the eye-line to the one they were looking at, not off the body's facing)
        const from = away ? this.thinkFrom(plan, t) : null;
        const eye = approxHead(c, body);
        const q = from ? this.targetPoint(from, f, ctx, precise) : null;
        if (q) {
          const d = q.clone().sub(eye).setY(0);
          if (d.lengthSq() < 1e-6) d.copy(fwdOf(body.yaw));
          d.normalize().applyAxisAngle(UP, AWAY_LENS.turn * (plan.seed % 2 ? 1 : -1));
          p = eye.clone().addScaledVector(d, AWAY_LENS.dist).addScaledVector(UP, -AWAY_LENS.down);
        } else p = eye.addScaledVector(fwdOf(body.yaw), 2).addScaledVector(UP, away ? -0.5 : -0.1).addScaledVector(leftOf(body.yaw), away ? 0.8 * (plan.seed % 2 ? 1 : -1) : 0);
      }
      return p;
    };
    const look = this.lookPoint(plan, t, approxHead(c, body), body.yaw, pointOf, false, true, f);
    // (LOOK_TWIST: standing, the chest turns toward a look far round; set from the body's own twist, so the two passes agree)
    // (SEAT_TWIST: seated too, and the head takes more of it, seatFar)
    let seatFar = 0, reachK = 0, turnK = 0, turnFar = 0;
    /** SEAT_TWIST.reach: a look point turned about the eyes to within reach of the seat's facing (by reachK); TURN_SIT's (by turnK) */
    const holdReach = (p: THREE.Vector3) => {
      if (reachK <= 0 && turnK <= 0) return;
      const eye = approxHead(c, body);
      const r0 = lerpAngle(0, Math.atan2(p.x - eye.x, p.z - eye.z) - body.yaw, 1);
      const a = Math.abs(r0);
      const held = (R: { soft: number; max: number }) => (a <= R.soft ? r0 : Math.sign(r0) * (R.soft + (R.max - R.soft) * Math.tanh((a - R.soft) / (R.max - R.soft))));
      const rS = reachK > 0 ? r0 + (held(abOn('seatreach') ? SEAT_TWIST.reach : SEAT_TWIST.reach0) - r0) * reachK : r0;
      const kT = turnK * (1 - ss(TURN_SIT.behind[0], TURN_SIT.behind[1], a));
      const rot = rS - r0 + (kT > 0 ? (held(TURN_SIT) - rS) * kT : 0);
      if (rot === 0) return;
      p.sub(eye).applyAxisAngle(UP, rot).add(eye);
    };
    {
      const base = this.twistBase.get(body) ?? (this.twistBase.set(body, body.spine?.twist ?? 0), body.spine?.twist ?? 0);
      // (let go of over LOOK_TWIST.fade round every walk and every sit or stand: switched off as a walk set off, June's head
      // whipped 22 deg in a frame, 14 at 12.93)
      // (SEAT_TWIST: seated, settled in the chair, the eye-line on someone)
      const seated = st.posture === 'sit' && st.postureU >= 1 ? this.onPersonK(plan, t) : 0;
      let k = st.posture === 'stand' ? 1 : seated;
      const F = LOOK_TWIST.fade;
      for (const w of this.walks.get(plan.id) ?? []) if (t > w.t0 - F - 0.1 && t < w.t1 + F + 0.1) k *= 1 - ss(w.t0 - F, w.t0, t) * (1 - ss(w.t1, w.t1 + F, t));
      for (const p of this.postures.get(plan.id) ?? []) if (t > p.t0 - F - 0.1 && t < p.t1 + F + 0.1) k *= 1 - ss(p.t0 - F, p.t0, t) * (1 - ss(p.t1, p.t1 + F, t));
      // (TURN_SIT: through a sit, from its cue, the eye-line on someone held within reach of the body, handed over to
      // SEAT_TWIST as the twist's fade lets it in)
      if (k < 1 && abOn('turnsit')) {
        let g = 0;
        for (const p of this.postures.get(plan.id) ?? []) {
          if (p.posture !== 'sit' || t > p.t1 + F) continue;
          const w = (this.walks.get(plan.id) ?? []).find((x) => x.t1 <= p.t0 + 0.05 && x.t1 > p.t0 - TURN_SIT.gap);
          // (not before LOOK_TWIST's weight lets it in, `F` before the walk: on a walk shorter than TURN_SIT.walk - F ending by a
          // sit, the take-up was already part way as the gate opened, and turnK stepped on in one frame; codereview-acting-r8)
          const [a, b] = w ? [abOn('turnsitgate') ? Math.max(w.t1 - TURN_SIT.walk, w.t0 - F) : w.t1 - TURN_SIT.walk, w.t1] : [p.t0 - TURN_SIT.in, p.t0];
          if (t < a) continue;
          g = Math.max(g, ss(a, b, t) * (1 - ss(p.t1, p.t1 + F, t)));
        }
        if (g > 0) turnK = g * this.onPersonK(plan, t);
      }
      // (SEAT_TWIST.reach: seated, the eye-line held within reach of the body, as an actor cheats a look at someone behind)
      if (k > 0 && seated) reachK = k;
      holdReach(look);
      if (turnK > 0) {
        const eye = approxHead(c, body);
        turnFar = turnK * ss(TURN_SIT.far[0], TURN_SIT.far[1], Math.abs(lerpAngle(0, Math.atan2(look.x - eye.x, look.z - eye.z) - body.yaw, 1)));
      }
      let tw = 0;
      if (k > 0) {
        const eye = approxHead(c, body);
        const rel = lerpAngle(0, Math.atan2(look.x - eye.x, look.z - eye.z) - body.yaw, 1);
        const T = seated ? SEAT_TWIST : LOOK_TWIST;
        tw = k * Math.sign(rel) * Math.min(T.max, Math.max(0, Math.abs(rel) - T.from) * T.k);
        if (seated) seatFar = k * ss(SEAT_TWIST.from, SEAT_TWIST.full, Math.abs(rel));
      }
      body.spine = { ...body.spine, twist: base + tw };
    }
    // (EYE_HOLD's look: before the darts and the thought cuts, which are the eyes' own quick moves)
    const lookHeld = look.clone();
    // (acting.ts UPPER: the upper face's life, the brow keys, flashes, thought cuts and the listener's small moves)
    const up = actingOf(this.scene).upper(plan.id, t);
    // (DART: on someone, the eyes dart between their eyes and now and then to the mouth; the head doesn't follow them;
    // UPPER's thought cuts move the eyes away and back the same way, the head a little with them below)
    {
      if (up.eye.x !== 0 || up.eye.y !== 0) {
        const eye = approxHead(c, body);
        const dv = look.clone().sub(eye);
        const dist = dv.length();
        if (dist > 0.1) {
          const lft = UP.clone().cross(dv).normalize();
          look.addScaledVector(lft, Math.tan(up.eye.x) * dist).addScaledVector(UP, Math.tan(up.eye.y) * dist);
        }
      }
      const kD = this.dartK(plan, t);
      if (kD > 0) {
        const d = actingOf(this.scene).dart(plan.id, t);
        const eye = approxHead(c, body);
        const dv = look.clone().sub(eye);
        const dist = dv.length();
        if (dist > 0.1) {
          const lft = UP.clone().cross(dv).normalize();
          look.addScaledVector(lft, Math.tan(d.x) * dist * kD).addScaledVector(UP, Math.tan(d.y) * dist * kD);
        }
      }
    }
    // (LAG.head: the head follows the eyes a little behind)
    const headLook = LAG.head > 0 ? this.lookPoint(plan, t - LAG.head, approxHead(c, body), body.yaw, pointOf, false, false, f) : look.clone();
    // (SEAT_TWIST.reach: the head's look held in reach as the eyes' is)
    holdReach(headLook);
    // (GLANCE's cheat to the lens: the head turns the face at most GLANCE.away further from the lens than the look without
    // the glance, and never past profile; measured round the way the glance turns it, so it never flips sides)
    {
      const eye = approxHead(c, body);
      const bare = this.lookPoint(plan, t - LAG.head, eye, body.yaw, pointOf, true, false, f);
      const yawTo = (q: THREE.Vector3) => Math.atan2(q.x - eye.x, q.z - eye.z);
      const a0 = yawTo(ctx.cam), aB = yawTo(bare);
      const rB = lerpAngle(0, aB - a0, 1);
      const rH = rB + lerpAngle(0, yawTo(headLook) - aB, 1);
      const lim = Math.max(Math.abs(rB), Math.min(Math.abs(rB) + GLANCE.away, Math.PI / 2));
      const rC = clamp(rH, -lim, lim);
      if (rC !== rH) headLook.sub(eye).applyAxisAngle(UP, rC - rH).add(eye);
    }
    const gw = this.glanceW(plan, t);
    // emotion and disposition (eased: EXPR_EASE)
    const base = BASE[c.id] ?? BASE.felix;
    const ex = this.exprAt(plan, t);
    const laughing = plan.laughs.find((l) => t >= l.t0 - 0.05 && t < l.t1);
    // (LAUGH_EASE: from a soft smile to the full laugh over in, out over out: in 0.17 s it snapped in one frame, 19 at 50.90-50.98,
    // and out in 0.25 the head dropped in two, 51.90-52.07, critic r13)
    const laughU = laughing ? ss(laughing.t0 - LAUGH_EASE.in * 0.3, laughing.t0 + LAUGH_EASE.in * 0.7, t) * (1 - ss(laughing.t1 - LAUGH_EASE.out, laughing.t1, t)) : 0;
    // (LAUGH_AFTER: UPPER's face held off through the laugh's fade, back over LAUGH_AFTER.ease after it)
    let laughUp = laughU;
    for (const l of plan.laughs) if (t > l.t1 - LAUGH_EASE.out && t < l.t1 + LAUGH_AFTER.ease) laughUp = Math.max(laughUp, 1 - ss(l.t1 - LAUGH_AFTER.lead, l.t1 + LAUGH_AFTER.ease, t));
    // (LAUGH_GLOW: the laugh's afterglow, its eyes' smile and the brow's ease letting go slowly)
    let glow = 0, glowW = 0;
    if (abOn('laughglow'))
      for (const l of plan.laughs)
        if (t > l.t1 - LAUGH_EASE.out && t < l.t1 + LAUGH_GLOW.out) {
          glow = Math.max(glow, 1 - ss(l.t1 - LAUGH_GLOW.from, l.t1 + LAUGH_GLOW.out, t));
          // (eased in over the laugh's fade: stepped 0 -> 1 as the window opened, it dropped the brows' raise in one frame
          // 0.45 s before every laugh's end, Felix at 13~ai-checks-ai 14.50 and 01 89.70; code review r12, review-r12-f)
          glowW = Math.max(glowW, ss(l.t1 - LAUGH_EASE.out, l.t1 - LAUGH_GLOW.from, t) * (1 - ss(l.t1 - LAUGH_GLOW.from, l.t1 + LAUGH_GLOW.worryOut, t)));
        }
    // the mouth: the viseme track, emotion's smile underneath, a laugh on top
    // (LIPSYNC_CH: the speech on the face rig's channels, lipsync.ts: the jaw per syllable and the lips per sound, leading the
    // voice; the old mouth track then carries only the smile and the breath. Off: the old letter track)
    const ls = LIPSYNC_CH ? lipsyncAt(this.scene, plan.id, t) : null;
    let mouth: MouthShape = ls ? { ...MOUTH_REST } : mouthAt(t, plan.mouth, 0.1);
    // (acting.ts: the listener's smile building, the lips parting for the breath before a line)
    const fa = actingOf(this.scene).face(plan.id, t);
    // (acting.ts: the tags' affect, AFFECT_FACE: it takes the resting smile away and pulls the corners down)
    const af0 = actingOf(this.scene).affect(plan.id, t);
    // (express.ts EXPRESS: the thought's attitude, a whole pose of the face, the head and the shoulders; at its full weight it
    // stands in for the Director's emotion and the tags' affect on the face (`cutOld`), and UPPER's brow keys play under it
    // at 1 - `keyCut`: the attitude holds the brows' shape, the keys and accents move within it)
    const xp = expressAt(this.scene, plan.id, t);
    const xCut = 1 - EXPRESS.cutOld * Math.min(1, xp.k), xKey = 1 - EXPRESS.keyCut * Math.min(1, xp.k);
    const af = xCut < 1 ? { anger: af0.anger * xCut, hurt: af0.hurt * xCut, fear: af0.fear * xCut, hush: af0.hush * xCut, warm: af0.warm } : af0;
    if (xCut < 1) for (let i = 0; i < EX_WORD; i++) ex[i] *= xCut;
    if (xKey < 1) {
      for (const s of [up.L, up.R]) { s.raise *= xKey; s.worry *= xKey; s.angry *= xKey; }
      up.lids *= xKey; up.squint *= xKey;
      up.mouth = { dL: up.mouth.dL * xKey, dR: up.mouth.dR * xKey, mL: up.mouth.mL * xKey, mR: up.mouth.mR * xKey, side: up.mouth.side * xKey, chin: up.mouth.chin * xKey };
    }
    const AF = AFFECT_FACE;
    const neg = Math.max(af.anger, af.hurt, af.fear, af.hush, xp.neg);
    const affSmile = AF.anger.smile * af.anger + AF.hurt.smile * af.hurt + AF.fear.smile * af.fear;
    // (any smile the disposition and the Director's emotion give is taken away by the affect, a frown kept: June smiled
    // with her teeth showing on [hushed, haunted] "Energy. Matter. Stars." in 12 at 30.4 s)
    // (speaking, the character's resting smile only on a warm, teasing or laughing tag: a line whose tags have no expression
    // of their own plays from neutral, not a grin, critic r4 on 16's "Ten percent's not nothing" [uncomfortable, backing off])
    const sm0 = base.smile * (cue.speaking ? BASE_SMILE_SPEAKING + (1 - BASE_SMILE_SPEAKING) * af.warm : 1) + ex[EX.smile];
    mouth = addMouth(mouth, { smile: Math.max(0, sm0) * (1 - AF.baseCut * neg) + Math.min(0, sm0) + fa.smile * (1 - neg) + affSmile, open: ex[EX.open] + fa.open });
    // (acting.ts LAUGH: the "ha" pulses: the mouth opens wider on each, the eyes squeeze shut at its peak, the cheeks up)
    const lg = actingOf(this.scene).laugh(plan.id, t);
    if (laughU > 0) {
      const floor = LAUGH_JAW.floor + LAUGH_JAW.hearty * clamp((lg.k - LAUGH_JAW.soft) / (1 - LAUGH_JAW.soft), 0, 1);
      const bounce = floor + (1 - floor) * clamp(lg.up, 0, 1);
      mouth = lerpMouth(mouth, { ...VISEMES.laugh, open: VISEMES.laugh.open * bounce }, laughU);
    }
    mouth.smile = clamp(mouth.smile, -1, 1.1);
    // nods on stressed words: a quick dip with a little anticipation; a laugh tips the head back
    const nod = ex[EX.nod];
    const idle = { yaw: noise1(t * 0.31, plan.seed) * 0.035, pitch: noise1(t * 0.27, plan.seed + 7) * 0.025, roll: noise1(t * 0.22, plan.seed + 13) * 0.025 };
    const add = this.headAdd.get(body) ?? { yaw: 0, pitch: 0, roll: 0 };
    // (acting.ts: a dip into each stroke, a shake on a stressed "no", a question's tilt, the listener's nods, the breath's lift)
    const ha = actingOf(this.scene).head(plan.id, t);
    // (walking, the line's posture keys leave the head to the walk: a key's turn swung June's face from the lens as she
    // walked to her chair, 01 at 36.33)
    // (eased off over the walk's first and last parts: switched at its start, the head stepped 2 cm, 01's June at 36.13)
    {
      const wk = st.walkT > 0 && st.walkT < 1 && st.u < 1 ? ss(0, 0.2, st.walkT) * (1 - ss(0.8, 1, st.walkT)) : 0;
      if (wk > 0) {
        const ps = actingOf(this.scene).posture(plan.id, t);
        ha.yaw -= ps.yaw * wk;
        ha.roll -= ps.roll * wk;
        ha.pitch -= ps.pitch * wk;
      }
    }
    // (rub-eyes / facepalm: the head dips into the hand, the eyes shut: RUB)
    const gst = this.gestureAt(plan, st, t);
    const rubG = gst && (gst.name === 'rub-eyes' || gst.name === 'facepalm') ? ss(0.12, 0.36, gst.u) * (1 - ss(0.64, 0.92, gst.u)) : 0;
    // (the hand near the face over the whole rub, its way up and down too: the mouth kept nearly shut, RUB.mouth)
    const rubNear = gst && (gst.name === 'rub-eyes' || gst.name === 'facepalm') ? ss(0, 0.2, gst.u) * (1 - ss(0.8, 1, gst.u)) : 0;
    const affPitch = AF.anger.pitch * af.anger + AF.hurt.pitch * af.hurt + RUB.dip * rubG;
    // (RUB.hold: the line's head angles and accents mostly held off while the hand is at the face: the phrase keys rolled
    // Felix's head into his own hand at the brow, 3.1 cm, 16 at 46.0)
    // (seated only: walking in rubbing her eyes, Ada's held head moved her hand 0.6 cm further into her hip, 19 at 59.93)
    // (TEMPLE_HOLD: and while an index is at the temple ('Minds', acting.ts 'temple'), from its way up to its way down: the
    // phrase keys rolled Felix's head into his fingertips, 2.4-2.7 cm, 12 at 11.53-11.63)
    let templeNear = 0;
    for (const ph of actingOf(this.scene).phraseAt(plan.id, t)) for (const sk of ph.strokes) if (sk.kind === 'temple') templeNear = Math.max(templeNear, ss(sk.tS - TEMPLE_HOLD.lead, sk.tS, t) * (1 - ss(sk.tH, sk.tH + TEMPLE_HOLD.after, t)));
    // (the temple's eased in with the sit's end: switched on as it ended, June's held head stepped 4.9 cm, 16 at 8.70)
    const seatedK = st.posture === 'sit' && st.postureU >= 1 ? 1 : 0;
    const kRub = 1 - RUB.hold * Math.max(rubNear * seatedK, templeNear * (st.posture === 'sit' ? ss(0.5, 1, st.postureU) : 0));
    const head = { yaw: idle.yaw + add.yaw + (ha.yaw + up.head.yaw) * kRub, pitch: (abOn('reachface') ? -REACH_FACE.k * (this.reachLean.get(plan.id) ?? 0) : 0) + idle.pitch + add.pitch + nod - laughU * LAUGH_TIP + ex[EX.tired] + GLANCE.dip * this.glanceW(plan, t).subj + (ha.pitch + up.head.pitch) * kRub + affPitch, roll: idle.roll + add.roll + ex[EX.tilt] * (plan.seed % 2 ? 1 : -1) + (ha.roll + up.head.roll) * kRub };
    // (EXPRESS: the attitude's head, the tilt to the character's own side)
    if (xp.k > 0) {
      head.pitch += xp.head.pitch * kRub;
      head.roll += xp.head.roll * (plan.seed % 2 ? 1 : -1) * kRub;
    }
    // (express.ts EYES_DOWN: an inward line starts with the eyes down and brings them up to the other; not while reading)
    const xg = expressGaze(this.scene, plan.id, t);
    const xgK = 1 - Math.max(rd.read, rd.show);
    head.pitch += xg.pitch * xgK * kRub;
    const brow = ex[EX.brow];
    const asym = ex[EX.asym];
    // (acting.ts: blinks on thought changes and at rest; and here, on a look that turns to or from something new)
    const blink = Math.max(actingOf(this.scene).blink(plan.id, t), this.turnBlink(plan, t, approxHead(c, body), body.yaw, pointOf, f), RUB.shut * rubG, Math.max(lg.shut * Math.min(1, lg.k), LAUGH_LIDS.between) * laughU, xg.blink * xgK, this.changeBlink(plan, t) * (1 - laughU));
    let lids = base.lids + ex[EX.lids] - Math.max(laughU * 0.1, LAUGH_GLOW.lids * glow) + AF.anger.lids * af.anger + AF.hurt.lids * af.hurt + AF.fear.lids * af.fear + AF.hush.lids * af.hush + up.lids * (1 - laughUp);
    // (LID_CALM: the lids never open past `open` of themselves: on the human head a lid lifted off the iris shows white all
    // round it, a doll's stare (the director, 01 at 41); worry and surprise are the brows', the head's and the mouth's)
    if (LID_CALM.on && lids < -LID_CALM.open) lids = -LID_CALM.open;
    const squint = ex[EX.squint] + Math.max(laughU * 0.6, LAUGH_GLOW.squint * glow) + AF.anger.squint * af.anger + up.squint * (1 - laughUp);
    // (the face rig's channels the old inputs don't reach: anger's wrinkled nose, and its lips pressed between words)
    const shut = 1 - clamp((mouth.open + (ls?.jaw ?? 0)) * 3, 0, 1);
    const ch: ChannelPose = {};
    if (af.anger > 0) Object.assign(ch, { noseWrinkleL: AF.anger.wrinkle * af.anger, noseWrinkleR: AF.anger.wrinkle * af.anger * 0.75, lipPress: AF.anger.press * af.anger * shut, lidUpL: AF.anger.lidUp * af.anger, lidUpR: AF.anger.lidUp * af.anger });
    if (up.press > 0) ch.lipPress = (ch.lipPress ?? 0) + up.press * shut * (1 - laughUp);
    // (EXPRESS: the attitude's face; its mouth by how free the mouth is)
    if (xp.k > 0) {
      const xf = expressFace(xp, speakingPure(this.scene, plan.id, t), shut, laughUp);
      for (const k in xf) ch[k as Channel] = (ch[k as Channel] ?? 0) + (xf[k as Channel] ?? 0);
    }
    // (LID_TALK: speaking, nothing but a blink or a look down holds the lids lower than `max` of lidDown in all (about
    // four-fifths open): a tired or dry line said with the lids at half-mast and the mouth wide read sleepy or drunk (the
    // director's sweep: 02 at 18-46, 05 at 46-58). Not while reading a page; a laugh has its own eyes)
    if (LID_TALK.on) {
      const sp = speakingPure(this.scene, plan.id, t) * (1 - Math.max(rd.read, rd.show)) * (1 - laughUp);
      if (sp > 0)
        for (const s of ['L', 'R'] as const) {
          const tot = Math.max(0, lids) + (ch[`lidDown${s}`] ?? 0);
          if (tot > LID_TALK.max) ch[`lidDown${s}`] = (ch[`lidDown${s}`] ?? 0) - (tot - LID_TALK.max) * sp;
        }
    }
    if (laughU > 0 || glow > 0) {
      const ck = Math.max(LAUGH_CHEEK * laughU * (0.75 + 0.25 * clamp(lg.up, 0, 1)), LAUGH_GLOW.cheek * glow);
      ch.cheekRaiseL = (ch.cheekRaiseL ?? 0) + ck;
      ch.cheekRaiseR = (ch.cheekRaiseR ?? 0) + ck * 0.9;
      // (LAUGH_JAW: the jaw drops on each "ha")
      ch.jawOpen = (ch.jawOpen ?? 0) + LAUGH_JAW.jaw * laughU * clamp(lg.up, 0, 1);
    }
    // (UPPER's mouth with its key: the corners down, a corner tucked, the mouth to one side, the chin; fully between words,
    // half under the speech; and through a line of one's own, UPPER_MOUTH.talkCut less, lipsync's CORNERS leading)
    {
      const k = (0.5 + 0.5 * shut) * (1 - laughUp) * (1 - UPPER_MOUTH.talkCut * speakingPure(this.scene, plan.id, t)), m = up.mouth;
      const addC = (n: Channel, v: number) => { if (v !== 0) ch[n] = (ch[n] ?? 0) + v * k; };
      addC('lipCornerDepressL', m.dL); addC('lipCornerDepressR', m.dR); addC('dimpleL', m.mL); addC('dimpleR', m.mR); addC('mouthSide', m.side); addC('chinRaise', m.chin * shut);
    }
    // (the speech, handed over to the laugh's open mouth while a laugh plays)
    // (and the mouth kept nearly closed while a hand rubs the face, RUB.mouth: the fingertips went into the open mouth, 16 at 46.25)
    if (ls) for (const k in ls.ch) ch[k as Channel] = (ch[k as Channel] ?? 0) + (ls.ch[k as Channel] ?? 0) * (1 - laughU) * (1 - RUB.mouth * rubNear);
    // (walking too, the head follows the eye-line as it does standing: turning the head toward its walk instead (the eyes
    // doing the looking) turned Felix's back to the lens through 06's opening walk, where the released film has his face;
    // the swing that rule was for, June turning round her chair with her eyes on Felix behind her (13 at 2.0 s), the
    // head's turn back to the front for a look round behind takes now)
    // (walking, a look round behind stays over the shoulder longer: see FacePose.behind)
    const walkB = st.walkT > 0 && st.walkT < 1 && st.u < 1 ? ss(0, 0.2, st.walkT) * (1 - ss(0.8, 1, st.walkT)) : 0;
    // (the brows' knit held under BROW_LID.max, and the upper lids lifted against browDown's pull on them by BROW_LID.up per
    // unit past BROW_LID.from: the tags' anger and UPPER's knit key together put 1.3 of browDown on Felix's "Don't use
    // Ada" and his lids sat at half over the iris, a warning that read sleepy, 16 at 31.07)
    const angL = Math.min(BROW_LID.max, ex[EX.angry] + AF.anger.angry * af.anger * (1 + AF.anger.asym) + up.L.angry);
    const angR = Math.min(BROW_LID.max, ex[EX.angry] + AF.anger.angry * af.anger * (1 - AF.anger.asym) + up.R.angry);
    ch.lidUpL = (ch.lidUpL ?? 0) + BROW_LID.up * Math.max(0, angL - BROW_LID.from);
    ch.lidUpR = (ch.lidUpR ?? 0) + BROW_LID.up * Math.max(0, angR - BROW_LID.from);
    // (ACCENT: a stressed word's brow accent, acting.ts UPPER.flash: both brows, the side away from the lens higher, the
    // brow's raise no higher than ACCENT.cap with it; out under a laugh, which has its own brows)
    let accL = 0, accR = 0;
    if (up.acc > 0) {
      const hd = approxHead(c, body);
      const camLeft = lerpAngle(0, Math.atan2(ctx.cam.x - hd.x, ctx.cam.z - hd.z) - body.yaw, 1) > 0;
      // (and eased back in with the laugh's afterglow, LAUGH_GLOW)
      const a = up.acc * (1 - Math.max(laughUp, glowW));
      accL = camLeft ? a * ACCENT.near : a;
      accR = camLeft ? a : a * ACCENT.near;
    }
    const accented = (v: number, a: number) => (a > 0 ? Math.min(v + a, Math.max(v, ACCENT.cap)) : v);
    const headFollow = (() => {
      const f = LOOK_HEAD_SHARE + (LOOK_PLACE_SHARE - LOOK_HEAD_SHARE) * ex[EX.place];
      return (f + (Math.max(f, SEAT_TWIST.follow) - f) * Math.max(seatFar, turnFar)) * (1 - (1 - GLANCE.head) * gw.w) * (1 - gw.subj);
    })();
    // (HEAD_LENS: on a person in one's own single, close or OTS, the face cheats toward the lens and the eyes lead to the
    // person; not the other's: June, in the foreground of 01's OTS on Felix at 53, turned her cheek and eye round to the lens)
    {
      const kP = HEAD_LENS_ON && abOn('headlens') && ctx.cheat < EYE_CHEAT && f.shot.subject === plan.id ? this.onPersonK(plan, t) : 0;
      if (kP > 0) {
        const eye = approxHead(c, body);
        const chestYaw = body.yaw + (body.spine?.twist ?? 0);
        // (judged on the eyes' eye-line, which leads the head's round and settles first (EYE_LEAD), with HEAD_LENS.lead: on the
        // head's own, still on its way round, the hold-off came and went with the turn's progress, and June's head stalled a
        // frame and then burst 4 deg a frame as she turned to Felix, 07 at 19.63-19.70, face-r7)
        const lk = abOn('lenslead') ? look : headLook;
        const aL = Math.atan2(lk.x - eye.x, lk.z - eye.z);
        const d = lerpAngle(0, Math.atan2(ctx.cam.x - eye.x, ctx.cam.z - eye.z) - aL, 1);
        const s = Math.sign(d) || 1, H = HEAD_LENS;
        // (the head's turn as the rig makes it: headFollow of the eye-line from the chest, plus the head's keys)
        const LH = lerpAngle(0, aL - chestYaw, 1);
        const off = lerpAngle(0, chestYaw + headFollow * LH + head.yaw - aL, 1) * s;
        const want = Math.min(H.margin, Math.abs(d) * H.half);
        const def = want - off;
        // (at most `max`: a head turned well past the one looked at, away from the lens, swung 28 deg to the other side of
        // them and the eyes went to the corner of the head, 15's OTS on Felix at 4-11)
        const add = Math.min(H.max, def <= -H.soft ? 0 : def >= H.soft ? def : (def + H.soft) ** 2 / (4 * H.soft));
        // (to nothing as the lens comes onto the eye-line, where its side flips, and as it goes round behind)
        head.yaw += s * add * kP * Math.min(1, Math.abs(d) / H.margin) * ss(H.lens[0], H.lens[1], Math.PI - Math.abs(d));
      }
    }
    // (PICK_PITCH: a look down at the phone before it's risen to be read, not speaking, the head takes the part of the look
    // down that the eyes can't (past `eyes` rad below the head's own share of it), at most `max`: picking it up off the table
    // Felix's eyes were asked 52 deg down with his head at its usual share and sat at the bottom of their sockets, 11 at
    // 43.2-44.2, review r9; let go of as it rises (the look comes up) and while he speaks)
    // (by the look track's share on the phone round t (as onPersonK), not its name at t: switched on at the name's cue, with the
    // eyes already on their way down, Felix's head stepped 7 deg inside a frame, 11 at 43.27; by the eye-line's nearness to
    // it, the phone's own placing stepped it at 12 0.60 and it took looks at things beside it, 15 14.2 and 17 34.3)
    const kPh = abOn('pickpitch') ? this.onNameK(plan, t, 'phone') : 0;
    if (kPh > 0) {
      const eye = approxHead(c, body);
      const dv = look.clone().sub(eye);
      const lp = Math.atan2(-dv.y, Math.hypot(dv.x, dv.z));
      const need = lp * (1 - headFollow * 0.75) - PICK_PITCH.eyes;
      if (need > 0) head.pitch += Math.min(PICK_PITCH.max, need) * kPh * (1 - this.speakingAt(plan.id, t)) * (1 - Math.min(1, rd.read + rd.show));
    }
    // (EYE_HOLD: a held look with the eyes far round in the head brings the head round under them; measured on the head as
    // the first pass posed it, so only in the second)
    const holdEyes = { x: 0, y: 0 };
    if (precise && EYE_HOLD_ON && abOn('eyehold')) {
      const eh = this.eyeHoldK(plan, t);
      // (in one's own single, close or OTS, from a little after the cut onto it: where the eyes are seen)
      const kS = ctx.cheat < EYE_CHEAT && f.shot.subject === plan.id ? ss(f.shot.t0, f.shot.t0 + EYE_HOLD.cut, f.frameT ?? t) : 0;
      // (not on a person where HEAD_LENS cheats the face to the lens: turning the head on toward them undid its cheat, and the
      // two fought frame to frame, 18's June at 27.63)
      const kPer = HEAD_LENS_ON && abOn('headlens') ? this.onPersonK(plan, t) : 0;
      const kH = eh.k * kS * (1 - kPer) * (1 - Math.max(gw.w, gw.subj));
      if (kH > 0) {
        c.headGroup.updateWorldMatrix(true, false);
        // (the head as asked, before the trailing layers (anim.ts holdlife, overlap): on the trailed head, its own lag fed back into
        // the turn it asked for)
        const hM = animOn('holdlife') || animOn('overlap') ? c.headTargetMatrix() : c.headGroup.matrixWorld;
        const loc = lookHeld.clone().applyMatrix4(hM.clone().invert()).sub(V(0, c.anchors.eyeL[1], c.anchors.eyeL[2]));
        const ey = Math.atan2(loc.x, loc.z), ep = Math.atan2(-loc.y, Math.hypot(loc.x, loc.z)) + 0.1 * ex[EX.away] + fa.eyesDown;
        // (a look at nothing ('away', a thought): the gaze stays where the eyes could reach, the head takes what they give back
        // and they settle; a look at someone or something: the head turns on toward it until the eyes, on it, settle)
        // (blended by the held looks' kinds, eh.away, so a change between the two kinds is continuous)
        const away = eh.away;
        const hold = (a: number, reach: number, H: { settle: number; on: readonly [number, number]; max: number }) => {
          // (and not for a look round behind the head: there the turn's side flips)
          const w = ss(H.on[0], H.on[1], Math.abs(reach)) * (1 - ss(EYE_HOLD.behind[0], EYE_HOLD.behind[1], Math.abs(a)));
          const addOf = (x: number) => Math.min(H.max, Math.max(0, Math.abs(x) - H.settle) * w);
          const add = Math.sign(a) * (away * addOf(reach) + (1 - away) * addOf(a));
          // (the eyes' own offset: no further than they could reach before, so the gaze stays where it was and they settle)
          const back = Math.sign(a) * away * Math.max(0, Math.abs(a) - Math.abs(reach)) * w;
          return { add: add * kH, back: back * kH };
        };
        const hy = hold(ey, eyeTurn(ey), EYE_HOLD.yaw), hp = hold(ep, clamp(ep, -0.4, 0.45), EYE_HOLD.pitch);
        // (not the pitch while reading: the face stays up and the eyes drop to the page, READ_PITCH)
        const kRd = 1 - Math.max(rd.read, rd.show);
        // (EYE_HOLD.pitch.down: a downward add held well under the sideways turn, and none while speaking or laughing: the
        // face stays readable whenever they talk)
        const pDown = EYE_HOLD.pitch.down * (1 - Math.max(this.speakingAt(plan.id, t), laughUp));
        head.yaw += hy.add;
        head.pitch += (hp.add > 0 ? Math.min(hp.add, pDown) : hp.add) * kRd;
        holdEyes.x = -hy.back;
        holdEyes.y = -hp.back * kRd;
      }
    }
    // (MOUTH_EVEN: on the human lips a mouth pulled to one side, or one corner well past the other, reads as a sneer (the
    // integration check: June's closed crooked smile, 14 at 10; her talking mouth, 16 at 26-42): the two corners' pull, drop,
    // stretch and tuck differ by `diff` at most about their mean, and the mouth goes `side` to a side at most: a hint of a
    // lopsided face, whatever asked for more (an attitude, UPPER's keys, a listener's tucked corner))
    if (MOUTH_EVEN.on) {
      for (const n of ['lipCornerPull', 'lipCornerDepress', 'lipStretch', 'dimple'] as const) {
        const L = ch[`${n}L`] ?? 0, R = ch[`${n}R`] ?? 0;
        const d = L - R;
        if (Math.abs(d) <= MOUTH_EVEN.diff) continue;
        const m = (L + R) / 2, h = (Math.sign(d) * MOUTH_EVEN.diff) / 2;
        ch[`${n}L`] = m + h;
        ch[`${n}R`] = m - h;
      }
      if (ch.mouthSide !== undefined) ch.mouthSide = clamp(ch.mouthSide, -MOUTH_EVEN.side, MOUTH_EVEN.side);
    }
    // r3:acting3 MOUTH_SOFT: the faces in `who` wear a grimace or a wince evenly: everything that moves the mouth or the
    // cheeks within `diff` of the same on both sides (the lips' raise and drop, the nose's wrinkle and the cheeks as well as
    // the corners: a wince's one cheek and one deeper squint still pulled June's mouth to a side, the checker's sneer, 03 at
    // 22, 07 at 26, 16 at 26 and 42, 17 at 18), the lower lids within `lids`, the mouth `side` to a side at most. The brows
    // keep their lopsided shape: they and both lower lids carry the feeling
    const MS = MOUTH_SOFT.on ? MOUTH_SOFT.who[plan.id] : undefined;
    if (MS) {
      const even = (n: string, most: number) => {
        const L = (ch as Record<string, number | undefined>)[`${n}L`] ?? 0, R = (ch as Record<string, number | undefined>)[`${n}R`] ?? 0;
        const d = L - R;
        if (Math.abs(d) <= most) return;
        const m = (L + R) / 2, h = (Math.sign(d) * most) / 2;
        (ch as Record<string, number>)[`${n}L`] = m + h;
        (ch as Record<string, number>)[`${n}R`] = m - h;
      };
      for (const n of ['lipCornerPull', 'lipCornerDepress', 'lipStretch', 'dimple', 'upperLipRaise', 'lowerLipDepress', 'noseWrinkle', 'cheekRaise']) even(n, MS.diff);
      even('squint', MS.lids);
      if (ch.mouthSide !== undefined) ch.mouthSide = clamp(ch.mouthSide, -MS.side, MS.side);
    }
    return {
      look,
      headLook,
      headFollow,
      // (in their own close, the eyes' glance alone: the head doesn't take what the eyes can't turn)
      headTakes: 1 - gw.subj,
      behind: walkB,
      // reading: the head stays up (a close-up keeps the face), the eyes drop to the page
      // (and the head stays up while the page is shown too: let go as the reading ended, it nodded down to the page as it
      // swung out, 01's Felix at 19.4 s)
      pitchMax: rd.read > 0 || rd.show > 0 ? READ_PITCH + (1 - Math.max(rd.read, rd.show)) * 0.6 : undefined,
      head,
      eyes: ex[EX.away] > 0 || fa.eyesDown > 0 || holdEyes.x || holdEyes.y || xg.down > 0 ? { x: holdEyes.x, y: 0.1 * ex[EX.away] + fa.eyesDown + holdEyes.y + xg.down * xgK } : {},
      blink,
      lids,
      squint,
      brows: {
        L: { raise: accented(ex[EX.raise] + brow * (1 - glowW) + fa.brow + asym * 0.6 + laughU * 0.3 + AF.anger.raise * af.anger + AF.fear.raise * af.fear + up.L.raise * (1 - glowW), accL), worry: (base.worry + ex[EX.worry] + AF.hurt.worry * af.hurt + AF.fear.worry * af.fear + up.L.worry) * (1 - LAUGH_WORRY * Math.max(laughUp, glowW)), angry: angL },
        R: { raise: accented(ex[EX.raise] + brow * (1 - glowW) + fa.brow - asym * 0.2 + laughU * 0.3 + AF.anger.raise * af.anger + AF.fear.raise * af.fear + up.R.raise * (1 - glowW), accR), worry: (base.worry + ex[EX.worry] + AF.hurt.worry * af.hurt + AF.fear.worry * af.fear + up.R.worry) * (1 - LAUGH_WORRY * Math.max(laughUp, glowW)), angry: angR },
      },
      mouth,
      ch,
      // (face.ts LAUGH_FACE: the laugh's own mouth and eyes)
      laugh: laughU,
      // (face.ts TALK_SMILE: the speech shapes' own corner pull within ch, as the speech was added to it)
      speechPull: ls ? [ls.pull[0] * (1 - laughU) * (1 - RUB.mouth * rubNear), ls.pull[1] * (1 - laughU) * (1 - RUB.mouth * rubNear)] : undefined,
      // (lipsync.ts PEEL: a closure's lips peel apart from the middle)
      lipPeel: ls ? ls.peel * (1 - laughU) * (1 - RUB.mouth * rubNear) : undefined,
    };
  }
}

/** an approximate head point from a body pose (before the character is posed) */
/** where a page or a phone being read is held (READ, PHONE_READ): the page's centre, the phone's screen's centre (world) */
function readSpot(c: ToyCharacter, b: BodyPose, prop: string, s: 'L' | 'R') {
  const S = c.S / 1.45, sg = s === 'L' ? 1 : -1;
  const R = prop === 'phone' && abOn('phoneread') ? { fwd: PHONE_READ.fwd, down: PHONE_READ.down, side: PHONE_READ.side } : READ;
  return approxHead(c, b).addScaledVector(fwdOf(b.yaw), R.fwd * S).addScaledVector(UP, -R.down * S).addScaledVector(leftOf(b.yaw), sg * R.side * S);
}

/**
 * a phone held up to read (PHONE_READ): its frame (the prop's, screen on local +y, its top toward local -z) with the
 * screen's centre at readSpot, faced at the head, its top up; held end for end (`flip`), turned about the screen's
 * normal, so the hand's fingers still run up it
 */
function phoneReadM(c: ToyCharacter, b: BodyPose, s: 'L' | 'R', flip: boolean) {
  const C = readSpot(c, b, 'phone', s);
  const n = approxHead(c, b).sub(C).normalize();
  const Z = UP.clone().addScaledVector(n, -UP.dot(n)).normalize().negate();
  const X = new THREE.Vector3().crossVectors(n, Z);
  const m = new THREE.Matrix4().makeBasis(X, n, Z);
  if (flip) m.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  m.multiply(new THREE.Matrix4().makeRotationY(PHONE_READ.spin * (s === 'L' ? -1 : 1)));
  // (the prop's origin is its back: the screen's centre is PHONE_T up from it)
  return m.setPosition(C.addScaledVector(n, -PHONE_T));
}

function approxHead(c: ToyCharacter, b: BodyPose) {
  const D = c.dims;
  const lean = b.spine?.lean ?? 0;
  return b.pelvis.clone().addScaledVector(UP, (D.head + 0.12 * c.S) * Math.cos(lean)).addScaledVector(fwdOf(b.yaw), (D.head + 0.12 * c.S) * Math.sin(lean) + 0.04 * c.S);
}

// ------------------------------------------------------------------ pure head estimates (camera choice)
const CAST_IDS: Record<string, CharId> = { JUNE: 'june', FELIX: 'felix', OKAFOR: 'okafor', ADA: 'ada' };
/**
 * an actor's approximate head centre at t from the Blocking alone (no characters needed): for choosing
 * cameras ahead of time, in the look and in other looks that must match its framing (openingCam)
 */
export function approxHeadPure(scene: SceneInfo, id: string, t: number): THREE.Vector3 | null {
  const cid = CAST_IDS[id];
  if (!cid) return null;
  const d = DIMS[cid];
  const S = d.S;
  const hip = (d.thigh + d.shin + d.ankle) * S;
  const up = (d.head + 0.13) * S;
  const st0 = scene.blocking.at(t).actors[id];
  if (!st0 || !(st0.present || st0.u < 1)) return null;
  // (a walk queued but not started is standing (or getting up) where it starts, as the body is: at walkT 0 the walk
  // branch put a head still seated at the path's start, 33 cm up and over at once, 13's June at 0.4 s)
  const st = st0.walkT <= 0 && st0.u <= 0 && st0.from !== st0.to ? { ...st0, to: st0.from, u: 1, walkT: 1 } : st0;
  const spot = (m: string) => {
    if (m === 'chair-june' || m === 'chair-felix') return { ...seatStand(m), yaw: SEATS[m].yaw, seat: SEATS[m] };
    const p = markSpot(m, 0, id);
    return { x: p.x, z: p.z, yaw: p.yaw, seat: undefined };
  };
  const standY = hip * 0.985 + up;
  // (the head ahead of the body: standing at a chair it faces the table; at other marks it turns to whoever's there, so it
  // stays over the body; walking, ahead along the way)
  const aheadAt = (m: string) => (m === 'chair-june' || m === 'chair-felix' ? 1 : 0);
  // (PRE_SIT: the sit's lean begins in the walk's last steps, as the body's)
  const tauP = st.posture === 'sit' && st.postureU < 1 ? preSitTau(scansOf(scene).postures.get(id) ?? [], t) : null;
  const preDip = tauP !== null && tauP < 0 ? sitDip(tauP / SIT, true) : 0;
  if (st.walkT < 1 && st.u < 1) {
    const { from, L, D, a, yaw } = walkEstPure(scene, id, t, st, (m) => spot(m).yaw);
    // (the walk's carriage, eased at both ends like the body's: a little lower, the head forward along the way it turns)
    const carry = ss(0, Math.min(0.3, L * 0.3), D) * ss(0, Math.min(0.3, L * 0.3), L - D);
    const fwdK = Math.min(1, aheadAt(from) * (1 - st.u) + aheadAt(st.to) * st.u + carry);
    return V(a.x, standY - APPROX_HEAD.walkDrop * S * carry, a.z).addScaledVector(fwdOf(yaw), APPROX_HEAD.fwd * S * fwdK + (APPROX_HEAD.leanFwd * SIT_PATH.lean - 0.04) * preDip).addScaledVector(UP, -APPROX_HEAD.dipDown * S * preDip);
  }
  const at = spot(st.to);
  const stand = V(at.x, standY, at.z).addScaledVector(fwdOf(at.yaw), APPROX_HEAD.fwd * S * aheadAt(st.to));
  const sitU = st.posture === 'sit' ? st.postureU : 1 - st.postureU;
  if (!at.seat || sitU <= 0) return stand.addScaledVector(fwdOf(at.yaw), (APPROX_HEAD.leanFwd * SIT_PATH.lean - 0.04) * preDip).addScaledVector(UP, -APPROX_HEAD.dipDown * S * preDip);
  // seated, or getting up or down: the seated head (as the posed rig carries it: back with the chair as it slides, forward
  // with the spine's lean: the sit's own, the rest pose's, a lean-in or sit-back), blended with the standing one as the body
  // is, with the sit's dip forward (the old estimate sat 6 cm in front of the hip whatever the pose: 5-13 cm out
  // settled, 25-36 cm with the chair slid back before a stand)
  const seat = at.seat;
  const fw = fwdOf(seat.yaw);
  // (on the sit's own clock, as the body: SIT_PATH)
  const linS = sitLin(st);
  const u = sitMixU(linS);
  const restK = ss(REST_IN, 1, u);
  let rest = 0, sway = 0;
  if (restK > 0) {
    let { cur, prev, u: ru, seg, segPrev } = restScheduleAt(scene, id, [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0), t);
    if (st.hold.L || st.hold.R) {
      cur = cur === 'chin' ? 'table' : cur;
      prev = prev === 'chin' ? 'table' : prev;
    }
    rest = REST_LEAN[prev] + (REST_LEAN[cur] - REST_LEAN[prev]) * ru;
    const chinW = (prev === 'chin' ? 1 - ru : 0) + (cur === 'chin' ? ru : 0);
    const talk = speakingPure(scene, id, t);
    if (talk > 0 && chinW > 0) rest *= 1 - talk * Math.min(1, chinW);
    // (CHIN_LISTEN's lean, as restArms takes it: chinListenPure, the stretches and the clear windows from the timing)
    const cl = st.hold.L || st.hold.R ? 0 : chinListenPure(scene, id, t);
    if (cl > 0) rest += (CHIN_REST.lean - rest) * cl;
    rest *= restK;
    // (REST_ATT's sideways lean)
    const sd = [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const aP = restAttOf(cid, prev, sd, segPrev, seat.yaw, seat.hip), aC = restAttOf(cid, cur, sd, seg, seat.yaw, seat.hip);
    sway = (aP.sway + (aC.sway - aP.sway) * ru) * restK * restAttW(scene, id, t);
  }
  // (TORSO's sway, as the body takes it with a hand on the table, as one mostly is)
  sway += torsoAt(scene, id, t).sway * u * (1 - TORSO_SEAT.planted);
  const g = (leanOf(scansOf(scene).leans.get(id) ?? [], t) + actingOf(scene).affect(id, t).anger * AFFECT_FACE.anger.lean) * u;
  const lean0 = 0.12 + rest + (g > 0 ? 0.18 * g : 0.24 * g) + actingOf(scene).posture(id, t).lean * u + SIT_SLUMP.lean * sitSlumpK(scansOf(scene).postures.get(id) ?? [], t);
  // (TORSO's lean, then LISTEN_MOVE's, back into the chair or in, as the body takes them)
  const leanT = lean0 + torsoLean(scene, id, t, lean0, u);
  const lean = leanT + listenMoveLean(scene, id, t, leanT, u).dl;
  const [c0, c1] = APPROX_HEAD.seat[cid] ?? [-0.012 * S, 0.51 * S];
  const o = chairOffsetAt(scene, st.to, t);
  const seated = V(seat.hip[0], seat.hip[1] + c1 + APPROX_HEAD.leanUp * lean, seat.hip[2]).addScaledVector(fw, c0 + APPROX_HEAD.leanFwd * lean - o + (g > 0 ? 0.02 * g : 0.03 * g)).addScaledVector(leftOf(seat.yaw), -APPROX_HEAD.sway * sway);
  const dip = sitDip(linS, st.posture === 'sit');
  const kb = sitBackU(linS, st.posture === 'sit'), kd = sitDownU(linS, st.posture === 'sit');
  const dS = seated.clone().sub(stand);
  return stand.clone().add(V(dS.x * kb, dS.y * kd, dS.z * kb)).addScaledVector(fw, (APPROX_HEAD.leanFwd * SIT_PATH.lean - 0.04) * dip).addScaledVector(UP, -APPROX_HEAD.dipDown * S * dip);
}
/**
 * a walk under way at t from the Blocking alone (approxHeadPure's estimate): where it set off from, the path, how far along
 * (m), the point there and the body's facing, turned out of the start's facing over the walk's first fifth and into the
 * end's over its last. `yawOf`: a mark's facing
 */
function walkEstPure(scene: SceneInfo, id: string, t: number, st: ActorState, yawOf: (mark: string) => number) {
  let from = st.from;
  if (from === st.to) from = scene.blocking.at(Math.max(0, t - st.walkT * st.walkDur - 0.02)).actors[id]?.to ?? from;
  const path = smoothPath(walkPathToy(from, st.to));
  const L = Math.max(0.01, pathLength(path));
  const D = st.u * L;
  const a = along(path, D);
  const yaw = lerpAngle(lerpAngle(yawOf(from), headingAt(path, D, L), ss(0, 0.22, st.u)), yawOf(st.to), ss(0.78, 1, st.u));
  return { from, path, L, D, a, yaw };
}
/** the facing of a walk under way at t, from the Blocking alone (walkEstPure), or null when not walking */
export function approxWalkYawPure(scene: SceneInfo, id: string, t: number): number | null {
  const st = scene.blocking.at(t).actors[id];
  if (!st || !(st.walkT > 0 && st.walkT < 1 && st.u < 1)) return null;
  const yawOf = (m: string) => (m === 'chair-june' || m === 'chair-felix' ? SEATS[m].yaw : markSpot(m, 0, id).yaw);
  return walkEstPure(scene, id, t, st, yawOf).yaw;
}
/**
 * WALK_LOOK's look: where a walk is going, WAY.ahead (m) further along its path than the walker (on past its end along its
 * last stretch, or into the seat's facing for a chair), WAY.y (m) up; before the walk sets off, from its start; after it
 * ends, from its end. Along the path, not at the walk's end, nor ahead along the body's facing: on its last steps the seat it
 * went to was under her, the eyes 88 deg down in the head (01's June at 37.4); the facing turned 150 deg in 0.6 s into the
 * gap before her chair and swung the eye-line with it, the head at 12 rad/s (36.93); and a mark's own facing was behind
 * Felix at the freezer, who faced June, and the look jumped round as he set off (05 at 46.73)
 */
const WAY = { ahead: 1.2, y: 1.0 };
export function wayPointPure(scene: SceneInfo, id: string, t: number): THREE.Vector3 | null {
  // (the walk this look is for: under way, about to set off or just arrived; the nearest)
  let w: { t0: number; t1: number; to: string } | null = null, best = Infinity;
  for (const x of scansOf(scene).walks.get(id) ?? []) {
    const d = t < x.t0 ? x.t0 - t : t > x.t1 ? t - x.t1 : 0;
    if (d < best) { best = d; w = x; }
  }
  if (!w || best > 2) return null;
  const tm = clamp(t, w.t0 + 0.02, w.t1 - 0.02);
  const st = scene.blocking.at(tm).actors[id];
  if (!st) return null;
  const yawOf = (m: string) => (m === 'chair-june' || m === 'chair-felix' ? SEATS[m].yaw : markSpot(m, 0, id).yaw);
  const e = walkEstPure(scene, id, tm, st, yawOf);
  const D = t <= w.t0 ? 0 : t >= w.t1 ? e.L : (scene.blocking.at(t).actors[id]?.u ?? 0) * e.L;
  const s = D + WAY.ahead;
  if (s <= e.L) {
    const q = along(e.path, s);
    return V(q.x, WAY.y, q.z);
  }
  const end = along(e.path, e.L);
  const dir = isSeat(st.to) ? SEATS[st.to as 'chair-june'].yaw : headingAt(e.path, e.L, e.L);
  return V(end.x, WAY.y, end.z).addScaledVector(fwdOf(dir), s - e.L);
}
/** the rest poses' spine lean (perform.ts restArms) */
/**
 * CHIN_LISTEN's weight from the scene alone (approxHeadPure; the Performer's chinListenW has the same stretches, and its clear
 * windows round the plan's own hand events, which come from these `do` lines)
 */
const CHIN_PURE = new WeakMap<SceneInfo, Map<string, [number, number][]>>();
function chinListenPure(scene: SceneInfo, id: string, t: number) {
  const CL = CHIN_LISTEN;
  if (!CL.who.includes(id)) return 0;
  let m = CHIN_PURE.get(scene);
  if (!m) CHIN_PURE.set(scene, (m = new Map()));
  let st = m.get(id);
  if (!st) {
    const own = scene.timing.lines.filter((l) => l.speaker === id).sort((a, b) => a.t0 - b.t0);
    const ends: [number, number][] = [];
    for (let i = 0; i + 1 < own.length; i++) ends.push([own[i].t1, own[i + 1].t0]);
    if (own.length) ends.push([own[own.length - 1].t1, scene.timing.duration + 5]);
    st = [];
    let last = -1e9;
    for (const [a, b] of ends) if (b - a >= CL.min && a - last >= CL.gap) {
      st.push([a, b]);
      last = b;
    }
    m.set(id, st);
  }
  let w = 0;
  for (const [a, b] of st) w = Math.max(w, ss(a + CL.in[0], a + CL.in[1], t) * (1 - ss(b - CL.out[0], b - CL.out[1], t)));
  if (w <= 0) return 0;
  for (const e of scene.timing.events) if (e.kind === 'do' && new RegExp(`^${id}\\s+(hold|drop|give)\\b`).test(e.text.trim())) w *= 1 - ss(e.t - CL.clear - 0.5, e.t - CL.clear, t) * (1 - ss(e.t + CL.clear, e.t + CL.clear + 0.5, t));
  return w;
}
const REST_LEAN: Record<RestVariant, number> = { table: 0, tableB: 0, lap: REST_POSE.lap.lean, hunch: REST_POSE.hunch.lean, clasp: 0.12, mug: 0.06, chin: 0.2, back: -0.3 };
/**
 * approxHeadPure's model of the posed rig (measured with ?toyposelog over 02, 07 and 09 seated, 13 standing and getting
 * up): seated, the head over the seat's hip at `seat` [forward, up] (m) plus leanFwd/leanUp per radian of spine lean;
 * seated, `sway` m sideways per radian of the spine's sideways lean (REST_ATT); standing and walking, fwd·S ahead of the body along its facing, walkDrop·S lower mid-walk; the sit's dip, dipDown·S
 */
const APPROX_HEAD = { seat: { june: [-0.024, 0.731], felix: [-0.01, 0.772] } as Partial<Record<CharId, [number, number]>>, leanFwd: 0.27, leanUp: 0.03, sway: 0.33, fwd: 0.028, walkDrop: 0.03, dipDown: 0.024 };

// ------------------------------------------------------------------ helpers
/** the actors' states of a frame (for who holds what), or null */
function f0Props(f: StageFrame | null) {
  return f ? f.state.actors : null;
}

/** a seated body's wrists drawn within SIT_REACH of the rig's shoulders (leaning `lean`), softly, k of the way */
function reachIn(c: ToyCharacter, body: BodyPose, lean: number, k: number) {
  if (k <= 0) return;
  const reach = (c.dims.upper + c.dims.fore) * SIT_REACH, k0 = reach * 0.85;
  for (const sd of ['L', 'R'] as const) {
    const sh = c.shoulderFor(body.pelvis, body.yaw, body.pitch ?? 0, lean, sd);
    const a = body.arms[sd];
    const dv = a.wrist.clone().sub(sh);
    const len = dv.length();
    if (len > k0) a.wrist.copy(sh).addScaledVector(dv, (len + ((k0 + (reach - k0) * Math.tanh((len - k0) / (reach - k0))) - len) * k) / len);
  }
}

/** a wrist b of the way from hanging (h) to on the table (t), on the sitting arms' arc over the table's edge (sitArms) */
function arcWrist(c: ToyCharacter, h: THREE.Vector3, t: THREE.Vector3, b: number, lift = 0, back = 0) {
  const carry = TABLE.top + (SIT_ARC + lift) * (c.S / 1.45);
  const kUp = ss(0.72, 1, b), kOut = ss(0.3, 0.78, b), kDown = ss(0, 0.38, b);
  const yTable = t.y + (Math.max(carry, t.y) - t.y) * (1 - kUp);
  const w = h.clone().lerp(t, kOut);
  w.y = h.y + (yTable - h.y) * kDown;
  // (drawn back from the table's nearest edge as it rises, so the fingers ahead of the wrist clear it: `back` m at S 1.45)
  if (back > 0) {
    const [x0, z0, x1, z1] = TABLE.rect;
    const d = V(h.x - clamp(h.x, x0, x1), 0, h.z - clamp(h.z, z0, z1));
    if (d.lengthSq() > 1e-8) w.addScaledVector(d.normalize(), back * (c.S / 1.45) * Math.sin(Math.PI * clamp(b / 0.6, 0, 1)));
  }
  return w;
}

/**
 * a seated wrist u of the way from x to y: straight, or on the arc over the table's edge (LAP_ARC) when one end is in the
 * lap and the other on the table and the straight way would pass under the top's level near its edge
 */
function lapLerp(c: ToyCharacter, x: THREE.Vector3, y: THREE.Vector3, u: number, lift = 0, back = 0): THREE.Vector3 {
  const out = x.clone().lerp(y, u);
  if (u <= 0 || u >= 1) return out;
  const under = (p: THREE.Vector3) => 1 - ss(TABLE.top - LAP_ARC.under[0], TABLE.top - LAP_ARC.under[1], p.y);
  const on = (p: THREE.Vector3) => ss(TABLE.top - LAP_ARC.on, TABLE.top + LAP_ARC.on, p.y);
  // (how far the straight way from p to q passes under the top's level within the hand's length of its edge, softly)
  const [x0, z0, x1, z1] = TABLE.rect;
  const handIn = HAND_LEN * c.S;
  const dipOf = (p: THREE.Vector3, q: THREE.Vector3) => {
    let d = 0;
    for (let i = 0; i <= 16; i++) {
      const v = p.clone().lerp(q, i / 16);
      const inside = Math.min(v.x - x0, x1 - v.x, v.z - z0, z1 - v.z) + handIn;
      d = Math.max(d, (TABLE.top + LAP_ARC.clear - v.y) * ss(-0.02, 0.02, inside));
    }
    return ss(0, LAP_ARC.dip, d);
  };
  const wUp = under(x) * on(y), wDown = under(y) * on(x);
  const wD = wUp > 0 || wDown > 0 ? dipOf(x, y) : 0;
  if (wUp * wD > 0) out.lerp(arcWrist(c, x, y, u, lift, back), wUp * wD);
  if (wDown * wD > 0) out.lerp(arcWrist(c, y, x, 1 - u, lift, back), wDown * wD);
  return out;
}

/** two seated arm poses mixed u of the way, a hand between the lap and the table top on the arc over its edge (LAP_ARC) */
function lapMix(c: ToyCharacter, a: { L: ArmPose; R: ArmPose }, b: { L: ArmPose; R: ArmPose }, u: number, back = 0, turn = false) {
  const out = mixArms(a, b, u, turn);
  if (u <= 0 || u >= 1) return out;
  for (const s of ['L', 'R'] as const) out[s].wrist.copy(lapLerp(c, a[s].wrist, b[s].wrist, u, 0, back));
  return out;
}

function mixArms(a: { L: ArmPose; R: ArmPose }, b: { L: ArmPose; R: ArmPose }, u: number, turn = false) {
  // (FINGER_WAVE: a phrase's hand opens out of its rest a finger at a time and closes back the same way, hands.ts)
  const wave = animOn('fingerwave') ? FINGER_WAVE.step : 0;
  const m = (x: ArmPose, y: ArmPose, sd: 'L' | 'R'): ArmPose => ({ wrist: x.wrist.clone().lerp(y.wrist, u), hand: turn ? slerpTurn(x.hand, y.hand, u, sd) : x.hand.clone().slerp(y.hand, u), pole: (x.pole ?? V(0, -1, 0)).clone().lerp(y.pole ?? V(0, -1, 0), u), fingers: mixFingers(x.fingers ?? HANDS.relaxed, y.fingers ?? HANDS.relaxed, u, wave), shrug: (x.shrug ?? 0) * (1 - u) + (y.shrug ?? 0) * u });
  return { L: m(a.L, b.L, 'L'), R: m(a.R, b.R, 'R') };
}

/**
 * HAND_TURN: a hand turned from its rest into a gesture's pose and back (actingHands) turns the way the forearm turns the palm
 * up where the two ways round are near equal: the turn's quaternion taken toward `k` x its turn about the hand's own length
 * (the left hand about +z, the right about -z), fully once |w| is under `near[1]`, from `near[0]` (the shorter way above it).
 * So the way round holds through half a turn and on to ~230 deg that way, and a turn the other way changes over at ~127 deg,
 * past the forearm's reach. (The shorter way flipped from one way round to the other as the turn passed half a turn, and
 * Felix's fingers jumped 9.9 cm inside a frame bringing his hands down from "all.", 04 at 47.23, the freeze QA; with `k` 0.5
 * and `near` [0.35, 0.15] it flipped later instead, at 203 deg, 3.7 cm in a frame at 47.45)
 */
const HAND_TURN = { k: 1, near: [0.6, 0.3] as const };
function slerpTurn(qa: THREE.Quaternion, qb: THREE.Quaternion, u: number, side: 'L' | 'R') {
  const rel = qa.clone().invert().multiply(qb);
  const pref = side === 'L' ? 1 : -1;
  const f = rel.w + HAND_TURN.k * pref * rel.z * (1 - ss(HAND_TURN.near[1], HAND_TURN.near[0], Math.abs(rel.w)));
  if (f < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
  // (from no turn to rel along rel's own sign: three's slerp would take the shorter way)
  const th = Math.acos(clamp(rel.w, -1, 1)), sn = Math.sin(th);
  const q = sn < 1e-4 ? new THREE.Quaternion().slerp(rel, u) : new THREE.Quaternion(rel.x * Math.sin(u * th) / sn, rel.y * Math.sin(u * th) / sn, rel.z * Math.sin(u * th) / sn, Math.sin((1 - u) * th) / sn + rel.w * Math.sin(u * th) / sn);
  return qa.clone().multiply(q.normalize());
}

/** lean-in (+) brings the chest over the table; sit-back (−) reclines and draws the hands to the table's edge */
function applyLean(c: ToyCharacter, body: BodyPose, v: number, seat: { yaw: number; hip: [number, number, number] }) {
  const lean = v > 0 ? 0.18 * v : 0.24 * v;
  body.spine = { ...body.spine, lean: (body.spine?.lean ?? 0) + lean };
  body.pelvis.addScaledVector(fwdOf(seat.yaw), v > 0 ? 0.02 * v : 0.03 * v);
  if (v < 0) {
    const arms = armsOnTable(c, body.pelvis, seat.yaw, (body.spine?.lean ?? 0), TABLE, 1.2, 0.2);
    for (const s of ['L', 'R'] as const) {
      body.arms[s].wrist.lerp(arms[s].wrist, -v);
      body.arms[s].hand.slerp(arms[s].hand, -v);
    }
  }
}

/**
 * how a hand clears the table's top (TABLE.rect at TABLE.top), from its underside points: each part in under the top's level
 * goes the shortest way clear, up onto the top or out past one of its edges (out counts TABLE_OUT_BIAS longer, so a hand
 * resting at the edge stays on it), ways nearly as short sharing it; the parts' pushes blended by their size. A part's own
 * push is continuous as it moves (it comes in through some side, whose way is then the shortest), so the hand's is too.
 * The ways shared over 3.5 cm (at 1.5 cm, a hand coming up from the lap at the table's end turned from out past the end to up
 * onto the top inside a frame, 9 cm, June's fingers in 10 at 49.0 s)
 */
const TABLE_CLEAR_BLEND = 0.035;
/** the top's footprint grown by this for the hand's sides (m) */
const TABLE_CLEAR_PAD = 0.014;
/** out past the edge counts this much longer than up onto the top (m): a hand resting at the edge stays on it */
const TABLE_OUT_BIAS = 0.01;
/** a part pushed out of the top's sides (or down out of its underside) clears it by this (m), taken up over its first
 * this-much in (from the moment a point crossed in, the push began at the full 5 mm and the hand stepped between two
 * sub-frames: Felix's fingers 10.8 px in 02 at 44.27 s) */
const TABLE_CLEAR_GAP = 0.005;
/** a part's push out of the top is taken up over its first this-much in from the nearest face (m) */
const TABLE_CLEAR_ONSET = 0.004;
const TABLE_DIRS = [V(0, 1, 0), V(-1, 0, 0), V(1, 0, 0), V(0, 0, -1), V(0, 0, 1)];
/**
 * WALL_KEEP: standing, a gesture's wrist stays `margin` m (at S 1.45) off the back wall, the window's opening included (a
 * stroke doesn't reach into the window), on a soft knee `knee` m wide, by the phrase's weight w (0 leaves the
 * rest pose as it is; full by `on` of it). (Felix's stroke at the open window, his back to it, reached 30 cm into the window's reveal and went 6 cm
 * into its jamb and 2.6 cm into the glass, 06 at 3.3-5.0; coming down, 3.1 cm into the sill, 06~learn-values at 2.43; in
 * main since the release.) `globalThis.__toyAB.wallkeep = false` switches it off.
 * `reach`: facing the wall, the hand's own length further (by how square the body faces it): the fingers go on past the wrist
 * toward it. (Felix at the window, facing it, chopped on "stop" with his wrist kept 13 cm off and his fingers on toward the
 * glass, over the pencil jar on the sill in the over-the-shoulder, 18 at 2.0-2.9, review r8.) Never nearer the body than `body`
 * m in front of the pelvis along its facing. `__toyAB.wallreach = false`
 */
const WALL_KEEP = { margin: 0.13, knee: 0.06, on: 0.35, reach: 0.09, body: 0.17 };
function wallKeep(wrist: THREE.Vector3, w: number, S1: number, yaw: number, pelvis: THREE.Vector3) {
  if (w <= 0) return;
  const kn = WALL_KEEP.knee * S1;
  let lo = ROOM.back + WALL_KEEP.margin * S1;
  // (`reach`: facing the wall, a hand's length further; never nearer the body than `body` in front of the pelvis along its
  // facing (the wrist's z where (wrist - pelvis)·forward = body, at its own x): standing a step from the window, the reach
  // pulled Felix's wrist back to his own front and his forearm 3.3 cm into his chest, 06 at 3.5-5.0, its whole-film QA;
  // there the reach gives way and the keep is the margin's. 18's chop at the jar keeps it: 17.7 cm in front)
  const fw = fwdOf(yaw);
  if (fw.z < -0.2 && abOn('wallreach')) {
    const near = pelvis.z + (WALL_KEEP.body * S1 - (wrist.x - pelvis.x) * fw.x) / fw.z;
    lo = Math.max(lo, Math.min(lo + WALL_KEEP.reach * -fw.z * S1, near));
  }
  // (a smooth max(v, lo) with a knee: v well above lo, lo well below)
  const keep = (v: number, lo: number) => {
    const d = v - lo;
    return lo + (d + Math.sqrt(d * d + kn * kn)) / 2;
  };
  // (the back wall only, the window's: at the front door Okafor stands in the doorway, past the front wall's plane, and kept
  // inside it his hands were pulled 30 cm into the room, 10 at 2-28)
  wrist.z += (keep(wrist.z, lo) - wrist.z) * w;
}

function tableClear(pts: THREE.Vector3[]) {
  // (the top grown by the hand's own thickness at its sides: the points are on its underside, its sides are round them)
  const [x0, z0, x1, z1] = TABLE.rect.map((v, i) => v + (i < 2 ? -TABLE_CLEAR_PAD : TABLE_CLEAR_PAD));
  const top = TABLE.top + 0.003;
  const push = V();
  let W = 0;
  for (const p of pts) {
    if (p.y >= top || p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
    const need = [top - p.y, p.x - x0 + TABLE_OUT_BIAS, x1 - p.x + TABLE_OUT_BIAS, p.z - z0 + TABLE_OUT_BIAS, z1 - p.z + TABLE_OUT_BIAS];
    const m = Math.min(...need);
    const depth = need.map((n, k) => (k === 0 ? n : n - TABLE_OUT_BIAS));
    // (the depth to the nearest face, whichever way the bias sends it)
    const md = Math.max(0, Math.min(...depth));
    const v = V();
    let ws = 0;
    need.forEach((n, k) => {
      const w = Math.max(0, 1 - (n - m) / TABLE_CLEAR_BLEND);
      const d = Math.max(0, depth[k]);
      v.addScaledVector(TABLE_DIRS[k], (k === 0 ? d : d + TABLE_CLEAR_GAP * ss(0, TABLE_CLEAR_GAP, d)) * w);
      ws += w;
    });
    // (taken up over the first TABLE_CLEAR_ONSET in from the nearest face: a point just in through one side was pushed its
    // full depth from the next one round the corner too, 4-6 mm at once, Felix's hand at the table's corner in 02 at 44.26 s
    // and 09 at 2.66 s)
    v.multiplyScalar(ss(0, TABLE_CLEAR_ONSET, md) / ws);
    // (weighted by the fourth power of its size: near the largest, so a few rounds clear the hand)
    const q = v.lengthSq() ** 2;
    push.addScaledVector(v, q);
    W += q;
  }
  return W > 1e-24 ? push.multiplyScalar(1 / W) : push;
}
/** the hand frame's lowest point stays above the table top */
function keepAboveTable(w: THREE.Vector3, c: ToyCharacter) {
  const [x0, z0, x1, z1] = TABLE.rect;
  // (eased in over the 4 cm round the top's edge: a wrist low beside the table snapped up 2.5 cm as it came over it)
  const out = Math.hypot(Math.max(x0 - w.x, 0, w.x - x1), Math.max(z0 - w.z, 0, w.z - z1));
  const k = 1 - ss(0, 0.04, out);
  const min = TABLE.top + 0.021 * c.S / 1.45;
  if (k > 0 && w.y < min) w.y += (min - w.y) * k;
}
/** a page hold's fingers bent back at the knuckles by the angle the hand tips up on its grip as it lays the page down
 * (SLAB_TILT), so they stay flat on the page while the palm rises off it: tipped with the hand, the fingertips went through
 * the page and 1.2 cm into the table, 19 at 37.45 */
function flatOnPage(f: FingerPose, a: number): FingerPose {
  if (a <= 0) return f;
  return { ...f, joints: fingerJoints(f).map((j) => [j[0] - a, j[1], j[2]]) };
}
/** a page's hold for where its grip point is (world): the thumb across its front up high, off its side and flat beside the
 * fingers as it comes down onto the table (PAGE_LAY) */
function pageFingersAt(c: ToyCharacter, g: THREE.Vector3): FingerPose {
  const [x0, z0, x1, z1] = TABLE.rect;
  const out = Math.hypot(Math.max(x0 - g.x, 0, g.x - x1), Math.max(z0 - g.z, 0, g.z - z1));
  if (out > PAGE_LAY.edge) return HANDS.page;
  const h = (g.y - TABLE.top) / (c.S / 1.45);
  const kLay = 1 - ss(PAGE_LAY.lay[0], PAGE_LAY.lay[1], h);
  if (kLay > 0) return mixFingers(HANDS.pageOut, HANDS.pageLay, kLay);
  const kOut = 1 - ss(PAGE_LAY.out[0], PAGE_LAY.out[1], h);
  return kOut > 0 ? mixFingers(HANDS.page, HANDS.pageOut, kOut) : HANDS.page;
}

type GripKind = 'pinch' | 'page' | 'wrap' | 'palm' | 'side' | 'fist' | 'cupS' | 'cupM' | 'cupL';
function gripKind(prop: string, s: 'L' | 'R'): GripKind {
  void s;
  switch (prop) {
    case 'glass':
      return 'cupS';
    case 'mug':
    case 'mug2':
      return 'cupM';
    case 'carton':
      return 'cupL';
    case 'letter':
      return 'page';
    case 'sandwich':
      return 'pinch';
    case 'box':
      return 'side';
    case 'phone':
      return 'palm';
    case 'spoon':
      return 'fist';
    default:
      return 'wrap';
  }
}

/**
 * a right hand's grip frame mirrored for the left hand (the left hand is the right mirrored in its X): the
 * frame's position and its back-of-hand (Y) and fingertip (Z) directions reflected across the prop's YZ plane,
 * X re-derived so it stays a rotation. A glass held in the left hand stays upright, its wall on the palm.
 */
function mirrorGrip(g: THREE.Matrix4): THREE.Matrix4 {
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  g.extractBasis(X, Y, Z);
  const p = new THREE.Vector3().setFromMatrixPosition(g);
  Y.x = -Y.x;
  Z.x = -Z.x;
  X.crossVectors(Y, Z).normalize();
  return new THREE.Matrix4().makeBasis(X, Y.normalize(), Z.normalize()).setPosition(-p.x, p.y, p.z);
}

function attach(h: PropHold, c: ToyCharacter, hand: 'L' | 'R', grip: GripKind, used?: THREE.Matrix4, setGrip?: THREE.Matrix4 | null, take?: { rest: THREE.Matrix4; k: number }): PropHold {
  return Object.assign(h, { _attach: { c, hand, grip, used, setGrip, take } });
}

export { springStep, springKick, seatLift };
/** the seated rest-pose schedule of an actor in a scene (segment starts and variants), for tools */
export function restScheduleOf(scene: SceneInfo, id: string) {
  return restSchedule(scene, id, [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0));
}
