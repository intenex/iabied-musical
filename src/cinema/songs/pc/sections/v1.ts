import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { SUNG as LOOK, MANUAL, layFilmLook, flag10, sceneBg, SCENE_BG } from '../look.ts';
import { PcRoom, ROOM, softStrike, mkCanvas, type RoomState } from '../../../heroes/pc-room.ts';
import { minJerk, easeIO } from '../../../kit/motion.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { drawV1Crt, macroRect } from './a-crt.ts';
import { CURSE_CARD, CurseSpill, curseCardCam, curseCardLook, fitDist, mountDarkGauge, rodsBefore, ShotLight } from './a-cam.ts';
import { Stopwatch } from './a-art.ts';
import { contactCheck, boxOf, type Box } from '../../../kit/contact.ts';
import type { HandPose } from '../../../heroes/ay-hand.ts';
import { bellN, bellQ, drift, poseVec, vecPose } from '../../../kit/hand-motion.ts';
import { PcHand, POSES as HAND_POSES, mixPose, solveKnob, knobBasis, deskBasis } from './v3-hand.ts';

/**
 * V1 · 35.7–79.1 s · builder A (docs/storyboard-14.md › V1): curse one, speed; the sparks, counted.
 *
 *   S1  PANELS     start → "Curse"       both curse panels; one slow eased push in to the SPEED lamp and its plate
 *   S1b NAME       "Curse" → "Split"     "Curse one." / "Speed." big over the soft SPEED lamp, which strikes on "Speed."
 *   S2a ATOM       "Split" → "every"     the operator's view: the CRT in its panel; one atom splits (AN ATOM SPLITS)
 *   S2b CHAIN      "every" → "millionth" the CRT closer: EACH SPARK SPLITS ANOTHER ATOM
 *   S2c STEPS      "millionth" → "one"   an angled look along the board: STEP n · n MILLIONTHS OF A SECOND
 *   S2d DEEP       "one" → "So"          pushing into the tube as the tree fills it
 *   S3  STEER      "So" → "Out"          the operator's hand over a brake-rod lever, hesitating
 *   S4a LEDGER     "Out" → "sixty-five"  10,000 sparks count up in the 100 × 100 grid; 65 turn blue
 *   S4b MACRO      → "They"              into the phosphor: a slow (blue) spark ringed among the fast, SLOW
 *   S5a HANG       "They" → "seconds"    the CRT from the right, the stopwatch hanging beside it: the fast fly, the slow hang
 *   S5b WATCH      "seconds" → "fly"     the stopwatch close: its sweep hand ticks off a second
 *   S5c BURST      "fly" → "Ten thousand" the CRT square on: the slow ones fly; THAT WAIT IS OUR TIME TO STEER
 *   S6a ROUNDS     "Ten" → "Make (six)"  THIS ROUND → NEXT ROUND: the push onto the counts, 10,000 → 10,000 STEADY
 *   S6b SIX        → "Make (sixty-five)" from the right: 10,006 SAFE; without the slow 9,941 IT DIES OUT; back
 *   S6c SIXTY-FIVE → "Now"               the push onto 10,065; the slow lifted away: still 10,000, THE FAST ONES ALONE
 *   S7  BLINK      "Now" → end           into the tube as it doubles; it whites out on "blink", filling the frame
 * Lyrics: the engineer sings (look.ts SUNG: the engraved traffolyte label). Words: SHARED.sparks, PC_V1 (the CRT's text).
 * Edit map: ../EDIT.md › A.
 */

// ---------------------------------------------------------------- tweakables
/** S1: the SPEED lamp strikes this long after "Speed." starts (s) */
const SPEED_LAG = 0.02;
/** S1: both panels held, then ONE slow eased push in to the SPEED row (its lamp and plate): it starts `lead` s before
 *  the cut to the name card and takes `dur` s, so the camera is still for the last (lead − dur) s before the cut
 *  (mv-14: it used to step in on three kicks in 0.34 s snaps, with a spring settle and a sine drift: fidgety); it
 *  stops at `distL` m (16:9) or `wP` m wide (9:16; sweep 8: closer, it peaked at 31 and 41 px a frame) */
const PANELS_PUSH = { lead: 4.1, dur: 3.9, distL: 0.9, wP: 0.66 };
/** S1b: the cut to the curse's card lands this long before "Curse" (s); the card itself: a-cam.ts CURSE_CARD */
const NAME_LEAD = 0.45;
/** S3 STEER: the crease shade (`ao`) of the film's grounding (look.ts FILM_LOOK) on the close shot of the hand. At the
 *  film's 0.45 the folds between the fingers and at the thumb's web went to dark drawn lines; the levers' feet keep their
 *  contact shadow either way */
const STEER_AO = 0.2;
/** S3 STEER (sweep 9: the user, twice, "super weird looking"; the critic: a hand hovering frozen 11 cm over a lever it never
 *  takes, its thumb a sausage under the palm). The operator's own hand STEERS: it comes in from his side (out of the frame's
 *  right, the same cuff and work jacket as the e-stop and v3), settles onto brake-rod lever `lever`'s knob (0-7, left to
 *  right) and takes it lightly (v3-hand solveKnob: the fingers over the ball and down its far side, the thumb under it by the
 *  stem), and on "steer" eases the lever one small notch toward him: that is how anybody steers it, a little at a time.
 *  `yaw`: the hand turned about the desk normal (rad, + = fingers toward the left; he reaches in from the right).
 *  `arm`: the forearm, wrist toward elbow (world). `cam`: offsets from the knob at rest per aspect, the lens (`pull`: focus
 *  this far in front of the knob, on the hand). */
/** Sweep 10 round 11 (`&pcsleeve=0` = before; pc-hand `SLEEVE_RIM`): the sleeve's warm rim along its upper edge in S3 STEER (53.3-55.2) (its
 *  strength: higher = a brighter rim; 0 = none). Set every frame: the shot's value in it, 0 elsewhere */
const SLEEVE_RIM_STEER = 0.12;
const STEER = {
  lever: 3,
  yaw: 0.35,
  arm: new THREE.Vector3(0.46, -0.3, 0.84),
  /** the upper arm: the shoulder from the elbow (world, m; pc-hand ArmRig) */
  shoulder: new THREE.Vector3(0.03, 0.27, 0.1),
  /** the reach: from `from` m out along the arm (off the frame), starting `lead` s before "So", the wrist over its grip
   *  `above` m up by `seat` s before "steer" (ease-in-out powers `ease`, over an arc `arc` m high); then down onto the
   *  ball over `down` s, the fingers closing round it over `close` s from `closeAt` s into the landing (sweep 10 round 3:
   *  `above` 0.018 with `closeAt` 0.06 put the middle finger's second bone 2.1 mm into the ball for one frame at 53.74) */
  reach: { from: 0.42, lead: 0.3, seat: 0.42, ease: [1.6, 2.4] as [number, number], arc: 0.025, above: 0.024, down: 0.2, closeAt: 0.12, close: 0.3 },
  /** the fingers trail the wrist by up to `lag` rad at the reach's peak speed */
  lag: 0.14,
  /** the steer: from `lead` s before "steer" the lever eases `notch` (pc-room levers: 1 = pulled all the way toward the
   *  operator, 0.7 rad) over `dur` s, the hand riding it; the wrist leads the fingers by `wrist` rad as it starts */
  notch: { at: 0.04, lead: 0.02, dur: 0.5, wrist: 0.05 },
  /** the slow wander of a hand at rest on a knob (m, rad) */
  wander: { pos: 0.0005, rot: 0.004 },
  cam: {
    l: { pos: new THREE.Vector3(-0.6, 0.24, 0.44), aim: new THREE.Vector3(0.1, 0.03, 0.12), fov: 25, push: 0.03 },
    p: { pos: new THREE.Vector3(-0.58, 0.27, 0.46), aim: new THREE.Vector3(0.04, 0.0, 0.08), fov: 40, push: 0.03 },
  },
  pull: 0.04,
  aperture: 0.004,
  /** the low-pass over the whole path (s each side) */
  smooth: 0.05,
};
/** S3 STEER, 9:16: the engraved label sat across the desk's own engraved strip and cut it into "BRAKE RO" and
 *  "AISE / LOWER" (the strip is what names the levers). Now it is a narrower block on the bare desk left of the strip:
 *  `place` its height in the frame, `x` its centre, `width` its widest line (shares of the frame). `&fix11=0` = the
 *  full-width label at 0.86 as before */
const STEER_LYRIC_P = flag10('fix11') ? { place: 0.86, x: 0.3, width: 0.42 } : { place: 0.86 };
/** S6b SIX: the lens (the push ends close and from the side: at 0.025 the far count and WITHOUT were double-edged smears) and how
 *  high the counts ride in 16:9 (IT DIES OUT clear of the label) */
const SIX_APERTURE = 0.008;
const SIX_LIFT = 0.14;
/** S4b: the cut into the phosphor comes this long after "sixty-five" (the blue have started to show) */
const MACRO_AFTER = 0.5;
/** S4b: the macro's lens (small: the phosphor stays sharp across the window) */
const MACRO_APERTURE = 0.0012;
/** S5: where the stopwatch hangs (the hook in the panel, m); the cuts to it and back lead "seconds" and "fly" by (s) */
const WATCH_HOOK = new THREE.Vector3(-0.83, 1.7, 0.0);
const WATCH_LEAD = 0.12;
/** S6: the pushes onto the counts take this long (s) */
const PUSH = 1.1;
/** S7: the room's flash as the CRT whites out on "blink" */
const BLINK_FLASH = 0.55;
/** S7: the line stays on the engraved label through the whiteout (sweep 10 round 3: it turned into MANUAL's plain
 *  sentence-case sans with a blue underlined "blink." for 13 near-white frames, a type that is nowhere else in the film
 *  and read as a fallback caption). false, or `&fix10=0`, = the ink on the white as before */
const BLINK_KEEPS_LABEL = flag10('fix10');
/** cut leads before each shot's first word (s) */
const CUT_LEAD = 0.3;
/** the CRT canvas is drawn at this multiple of the screen's 1024 × 768 (sharp in the macro and the close shots) */
const CRT_RES = 2;
/** every shot's light: the room's even fill (×), a pool from the panel light over the subject (lux), and its cone */
const FILL = 0.42;
/** 9:16 CRT shots: how far above centre the tube sits (a fraction of the frame), the lyric under it, and the camera
 *  a little above the tube so the desk fills the foot of the frame */
const P_LIFT = 0.06;
const P_LYRIC = 0.775;
/** 16:9 S2d DEEP: how far above centre the push's last frame holds the tube (a fraction of the frame). At 0.08 the
 *  CRT's own caption (9 MILLIONTHS OF A SECOND) slid half under the lyric's label from 52.3 (sweep 10 round 3, critic
 *  row 1); at 0.11 it ends a clear gap above it */
const DEEP_LIFT_L = 0.11;
/** 16:9 MACRO: the lyric's place, low enough that the engraved label's strip clears the readout band's words */
const MACRO_LYRIC_L = 0.915;
const P_DIR = new THREE.Vector3(0, 0.14, 1);
const POOL_LUX = 1.8;
const POOL_ANGLE = 0.5;

type ShotId =
  | 'panels'
  | 'name'
  | 'atom'
  | 'chain'
  | 'steps'
  | 'deep'
  | 'steer'
  | 'ledger'
  | 'macro'
  | 'hang'
  | 'watch'
  | 'burst'
  | 'rounds'
  | 'six'
  | 'sixtyFive'
  | 'blink';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}

let room: PcRoom;
let rodOut: (i: number) => number = () => 0;
let gauge: Awaited<ReturnType<typeof mountDarkGauge>>;
let hand: PcHand;
let watch: Stopwatch;
let key: ShotLight;
let spill: CurseSpill;
let V: V1Times;
let shots: Shot[] = [];

function shotAt(t: number): Shot {
  for (const s of shots) if (t < s.t1) return s;
  return shots[shots.length - 1];
}

/** the room at sub-frame time t; `ft` is the output frame's time (light switches on a cut key on it, so the cut frame
 *  never blends two light levels) */
function state(t: number, ft = t): RoomState {
  const speed = softStrike(t, V.speed + SPEED_LAG, CURSE_CARD.strike) * 1.25;
  const blink = Math.max(0, Math.min(1, (t - V.blink) / 0.1));
  return {
    reactor: { lamps: [speed, 0, 0, 0] },
    ai: { slide: 1, stamp: 1 },
    crt: { power: 1, gain: 1.7 + 3 * blink },
    rods: { out: rodOut },
    levers: (i: number) => (V && i === STEER.lever ? steerLever(t) : 0),
    roomEnv: true,
    ceilingGlow: 1,
    lights: shots.length && shotAt(ft).id === 'name' ? CURSE_CARD.lights : 1,
    fill: shots.length && shotAt(ft).id === 'name' ? CURSE_CARD.fill : FILL,
    // THE GAUGE is bolted in unpowered until the def: its lamp off too (on the curse's card it's what shows the enamel)
    gaugeLight: shots.length && shotAt(ft).id === 'name' ? CURSE_CARD.gaugeLight : 0,
  };
}

// ---------------------------------------------------------------- the CRT, as a place in the room
const C = ROOM.crt;
/** a point on the tube's face for a canvas point (1024 × 768 px; the shader's barrel curve undone) */
function screenPoint(px: number, py: number) {
  const tx = (px / 1024) * 2 - 1, ty = (1 - py / 768) * 2 - 1;
  let qx = tx, qy = ty;
  for (let k = 0; k < 4; k++) {
    const s = 1 + 0.045 * (qx * qx + qy * qy);
    qx = tx / s;
    qy = ty / s;
  }
  const a = room.anchor('crt');
  return new THREE.Vector3(a.x + (qx * C.w) / 2, a.y + (qy * C.h) / 2, 0.04 + 0.018 * (1 - 0.5 * (qx * qx + qy * qy)));
}
interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const FULL: Rect = { x0: 0, y0: 0, x1: 1024, y1: 768 };
/** the screen's lower part (the rounds: both counts and the status lines, the bottom of both grids) */
const COUNTS: Rect = { x0: 70, y0: 300, x1: 954, y1: 728 };
/**
 * Frame a canvas rect of the screen: seen from `dir` (toward the camera), fitted with `margin` to spare, raised in
 * frame by `lift` (a fraction of the frame's height) so the lyric has the room under it.
 */
function frameScreen(r: Rect, o: { fov: number; aspect: number; dir?: THREE.Vector3; margin?: number; lift?: number }) {
  const dir = (o.dir ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
  const centre = screenPoint((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
  const w = ((r.x1 - r.x0) / 1024) * C.w * (1 + (o.margin ?? 0.1));
  const h = ((r.y1 - r.y0) / 768) * C.h * (1 + (o.margin ?? 0.1));
  const lift = o.lift ?? 0;
  const d = fitDist(w, h / Math.max(0.2, 1 - 2 * lift), o.fov, o.aspect);
  const H = 2 * d * Math.tan((o.fov * Math.PI) / 360);
  const target = centre.clone().add(new THREE.Vector3(0, -lift * H, 0));
  const pos = centre.clone().addScaledVector(dir, d).add(new THREE.Vector3(0, -lift * H, 0));
  return { pos, target, d };
}
const lerpCam = (a: { pos: THREE.Vector3; target: THREE.Vector3 }, b: { pos: THREE.Vector3; target: THREE.Vector3 }, k: number) => ({
  pos: a.pos.clone().lerp(b.pos, k),
  target: a.target.clone().lerp(b.target, k),
});
const ease = (t: number, t0: number, dur: number) => minJerk(Math.min(1, Math.max(0, (t - t0) / dur)));
const seg01 = (t: number, t0: number, t1: number) => Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0)));

interface Cam {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  aperture: number;
  focus?: number;
}

/** CHAIN's last frame (9:16 STEPS opens on it) */
function chainEnd(aspect: number) {
  const portrait = aspect < 1;
  return frameScreen(FULL, { fov: 34, aspect, margin: portrait ? 0.04 : 0.24, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
}
/** STEPS' last frame (9:16 DEEP opens on it); 16:9 STEPS looks along the board from STEPS_DIR_L */
const STEPS_DIR_L = new THREE.Vector3(-0.62, 0.08, 1);
function stepsEnd(fov: number, aspect: number) {
  const portrait = aspect < 1;
  const dir = portrait ? new THREE.Vector3(-0.28, 0.08, 1) : STEPS_DIR_L.clone().add(new THREE.Vector3(0.1, 0, 0));
  return frameScreen(FULL, { fov, aspect, dir, margin: portrait ? 0.06 : 0.36, lift: portrait ? P_LIFT : 0.08 });
}

/** BURST's last frame (ROUNDS opens on it) */
function burstEnd(fov: number, aspect: number) {
  const portrait = aspect < 1;
  return frameScreen(FULL, { fov, aspect, margin: portrait ? 0.05 : 0.26, lift: portrait ? P_LIFT : 0.1, dir: new THREE.Vector3(0.04, portrait ? P_DIR.y : 0, 1) });
}

/** every shot's camera, a pure function of the shot, the time and the aspect */
function camera(shot: Shot, t: number, aspect: number): Cam {
  const portrait = aspect < 1;
  const u = (t - shot.t0) / Math.max(0.01, shot.t1 - shot.t0);
  switch (shot.id) {
    case 'panels': {
      // both panels held, then one slow push in to the SPEED row (the lamp and the word SPEED), still before the cut
      const fBoth = room.framing('cursesBoth', aspect);
      const lamp = room.anchor('curseLamp0');
      // 9:16: the lamp and the word SPEED (the plate's far end may crop)
      const row = lamp.clone().add(new THREE.Vector3(portrait ? 0.17 : 0.2, 0, 0));
      const both = { pos: fBoth.pos.clone().add(new THREE.Vector3(0, 0, 0.25)), target: fBoth.target };
      const close = { pos: row.clone().add(new THREE.Vector3(0.02, 0.03, portrait ? fitDist(PANELS_PUSH.wP, 0.2, 32, aspect) : PANELS_PUSH.distL)), target: row };
      const cam = lerpCam(both, close, ease(t, shot.t1 - PANELS_PUSH.lead, PANELS_PUSH.dur));
      return { ...cam, fov: 32, aperture: 0.015, focus: cam.pos.distanceTo(cam.target) };
    }
    case 'name':
      // the curse's card (a-cam.ts CURSE_CARD): the SPEED lamp, sharp in a dim room, the words beside it; it strikes on "Speed."
      return curseCardCam(room, 0, aspect, minJerk(Math.min(1, Math.max(0, u))));
    case 'atom': {
      // the operator's view, standing at the desk: the CRT in its panel, RODS IN and the clipboard below; a slow push
      const fov = portrait ? 44 : 36;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.12 : 1.1, lift: portrait ? P_LIFT : 0.04, dir: new THREE.Vector3(-0.12, 0.42, 1) });
      const b = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.06 : 0.85, lift: portrait ? P_LIFT : 0.05, dir: new THREE.Vector3(-0.08, 0.36, 1) });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.02, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'chain': {
      // square on, closer: the tree branching
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.08 : 0.32, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, chainEnd(aspect), minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'steps': {
      // along the board from the rod board's side: the step counter and the time per step on the curved glass. 9:16 is
      // one continuous move on from CHAIN's last frame round to the side (its framings were too alike to cut between:
      // they read as jump cuts, mv-14)
      const fov = portrait ? 34 : 32;
      const a = portrait ? chainEnd(aspect) : frameScreen(FULL, { fov, aspect, dir: STEPS_DIR_L, margin: 0.42, lift: 0.08 });
      const c = lerpCam(a, stepsEnd(fov, aspect), minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(screenPoint(512, 384)) };
    }
    case 'deep': {
      // pushing into the tube as the tree fills it; still for the last half second (9:16: on from STEPS' last frame)
      const fov = 34;
      const a = portrait ? stepsEnd(fov, aspect) : frameScreen(FULL, { fov, aspect, margin: 0.2, lift: 0.08 });
      const b = frameScreen({ x0: 60, y0: 40, x1: 964, y1: 728 }, { fov, aspect, margin: portrait ? 0.0 : 0.04, lift: portrait ? P_LIFT : DEEP_LIFT_L, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, ease(t, shot.t0, Math.max(0.5, shot.t1 - shot.t0 - 0.5)));
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'steer': {
      const knob = steerKnobRest();
      const C = portrait ? STEER.cam.p : STEER.cam.l;
      const target = knob.clone().add(C.aim);
      const pos = knob.clone().add(C.pos).lerp(target, C.push * minJerk(Math.min(1, u)));
      return { pos, target, fov: C.fov, aperture: STEER.aperture, focus: pos.distanceTo(knob) - STEER.pull };
    }
    case 'ledger': {
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.08 : 0.32, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const b = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.05 : 0.26, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'macro': {
      // into the phosphor: the macro window of the grid fills the frame; a creep in of a few millimetres, no more
      const fov = 30;
      const r = macroRect(portrait);
      const c = frameScreen(r, { fov, aspect, margin: 0.0 });
      c.pos.add(new THREE.Vector3(0, 0, -0.004 * minJerk(Math.min(1, u))));
      return { pos: c.pos, target: c.target, fov, aperture: MACRO_APERTURE, focus: c.d };
    }
    case 'hang': {
      // from the right: the CRT, and the stopwatch hanging beside it (9:16: the CRT alone)
      const fov = 34;
      const dir = new THREE.Vector3(portrait ? 0.25 : 0.42, portrait ? P_DIR.y : 0.02, 1);
      const a = frameScreen(portrait ? FULL : { x0: 0, y0: 0, x1: 1300, y1: 768 }, { fov, aspect, dir, margin: portrait ? 0.08 : 0.2, lift: portrait ? P_LIFT : 0.1 });
      const b = frameScreen(portrait ? FULL : { x0: 0, y0: 0, x1: 1300, y1: 768 }, { fov, aspect, dir, margin: portrait ? 0.05 : 0.15, lift: portrait ? P_LIFT : 0.1 });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.02, focus: c.pos.distanceTo(screenPoint(600, 384)) };
    }
    case 'watch': {
      // the stopwatch close, a little from the right, the CRT's green on its chrome; its sweep hand ticks
      const wc = watch.centre;
      const fov = 30;
      const d = portrait ? 0.3 : 0.2;
      const pos = wc.clone().add(new THREE.Vector3(d * 0.3, d * 0.06 + 0.008, d * 0.95));
      pos.addScaledVector(new THREE.Vector3(0.3, 0.06, 0.95).normalize(), -0.012 * minJerk(Math.min(1, u)));
      const target = wc.clone().add(new THREE.Vector3(-0.01, portrait ? -0.03 : 0.006, 0));
      return { pos, target, fov, aperture: 0.0025, focus: pos.distanceTo(wc) };
    }
    case 'burst': {
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.08 : 0.3, lift: portrait ? P_LIFT : 0.1, dir: new THREE.Vector3(0.12, portrait ? P_DIR.y : 0, 1) });
      const c = lerpCam(a, burstEnd(fov, aspect), minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'rounds': {
      // the whole screen, then on "make" the push onto the counts; held for "steady, it holds". It opens exactly where
      // BURST ended (no cut: the screen's picture changes under a still camera; two near-identical framings cut
      // together read as a jump)
      const fov = 34;
      const a = burstEnd(fov, aspect);
      const b = frameScreen(COUNTS, { fov, aspect, margin: portrait ? 0.04 : 0.1, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, ease(t, V.make - 0.1, PUSH));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(screenPoint(512, 520)) };
    }
    case 'six': {
      // from the right, NEXT ROUND nearest: the push onto its count on "six"; the slow ones lift out and come back
      const fov = 34;
      const dir = new THREE.Vector3(portrait ? 0.3 : 0.5, portrait ? P_DIR.y : 0.05, 1);
      const a = frameScreen(FULL, { fov, aspect, dir, margin: portrait ? 0.08 : 0.3, lift: portrait ? P_LIFT : 0.1 });
      const b = frameScreen(COUNTS, { fov, aspect, dir, margin: portrait ? 0.06 : 0.14, lift: portrait ? P_LIFT : SIX_LIFT });
      const c = lerpCam(a, b, ease(t, V.six - 0.2, PUSH));
      return { ...c, fov, aperture: SIX_APERTURE, focus: c.pos.distanceTo(screenPoint(700, 520)) };
    }
    case 'sixtyFive': {
      // square on: the push onto 10,065 on "sixty-five"; still from "fast" on, so 10,000 and THE FAST ONES ALONE read
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.06 : 0.28, lift: portrait ? P_LIFT : 0.1, dir: new THREE.Vector3(-0.1, portrait ? P_DIR.y : 0, 1) });
      const b = frameScreen(COUNTS, { fov, aspect, margin: portrait ? 0.04 : 0.08, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, ease(t, V.sixtyFive2 - 0.2, PUSH));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(screenPoint(512, 520)) };
    }
    case 'blink':
    default: {
      // into the tube as it doubles: on "blink" the screen fills the frame and whites out
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.06 : 0.26, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      // on "blink" the middle of the tube fills the frame (both aspects)
      const b = frameScreen(portrait ? { x0: 362, y0: 184, x1: 662, y1: 584 } : { x0: 300, y0: 220, x1: 724, y1: 548 }, { fov, aspect, margin: 0 });
      const c = lerpCam(a, b, ease(t, shot.t0, V.blink - shot.t0 + 0.05));
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
  }
}

/** S3: the lever's share pulled (pc-room levers) at time tt: one notch on "steer" */
function steerLever(tt: number) {
  const N = STEER.notch;
  return N.at * minJerk(seg01(tt, V.steer - N.lead, V.steer - N.lead + N.dur));
}
/** S3: lever `lever`'s knob at rest (world): the camera and the light hold still while the lever moves */
function steerKnobRest() {
  const pivot = room.anchor(`lever${STEER.lever}`);
  return new THREE.Vector3(0, 0.115, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(deskBasis(room.deskNormal())));
}
/** S3: the grip on the knob (solved once: v3-hand solveKnob) */
let steerGrip: { pose: HandPose; root: THREE.Vector3 } | null = null;
/** S3's hand at time tt, before the low-pass: one continuous performance (STEER), a pure function of time */
function steerRaw(tt: number) {
  const S = STEER, R = S.reach;
  const g = (steerGrip ??= solveKnob(HAND_POSES.hook, S.yaw));
  const n = room.deskNormal();
  const pivot = room.anchor(`lever${S.lever}`);
  // the seat: the grip in the lever's frame, the lever tilted by its notch (pc-room: pivot.rotation.x = share × 0.7)
  const L = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(deskBasis(n)).multiply(new THREE.Matrix4().makeRotationX(steerLever(tt) * 0.7));
  const seat = L.multiply(new THREE.Matrix4().makeTranslation(g.root.x, g.root.y, g.root.z)).multiply(knobBasis(S.yaw));
  const seatP = new THREE.Vector3(), qSeat = new THREE.Quaternion();
  seat.decompose(seatP, qSeat, new THREE.Vector3());
  const tSeat = V.steer - R.seat, t0 = V.so - R.lead;
  const inAt = (x: number) => easeIO(seg01(x, t0, tSeat), R.ease[0], R.ease[1]);
  const inU = inAt(tt);
  const down = minJerk(seg01(tt, tSeat, tSeat + R.down));
  const close = minJerk(seg01(tt, tSeat + R.closeAt, tSeat + R.closeAt + R.close));
  // the wrist: in from the operator over a low arc to just above its grip, then down onto the ball
  const arm = S.arm.clone().normalize();
  const goal = seatP.clone().addScaledVector(n, R.above * (1 - down));
  const from = goal.clone().addScaledVector(arm, R.from);
  const ctrl = from.clone().lerp(goal, 0.5).addScaledVector(n, R.arc * 2);
  const pos = from.multiplyScalar((1 - inU) * (1 - inU)).addScaledVector(ctrl, 2 * inU * (1 - inU)).addScaledVector(goal, inU * inU);
  pos.x += drift(tt, 11) * S.wander.pos;
  pos.y += drift(tt, 12) * S.wander.pos;
  pos.z += drift(tt, 13) * S.wander.pos;
  // the fingers trail up while it travels (the wrist leads) and swing down to the grip as it brakes; on the notch the wrist
  // leads the lever a hair
  const h = 1 / 240, vPeak = (0.5 * R.ease[0]) / (R.ease[0] / (R.ease[0] + R.ease[1]));
  const speed = Math.min(1, Math.max(0, ((inAt(tt + h) - inAt(tt - h)) / (2 * h)) * (tSeat - t0) / vPeak));
  const notchV = Math.sin(Math.PI * seg01(tt, V.steer - S.notch.lead, V.steer - S.notch.lead + S.notch.dur));
  const quat = qSeat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), S.lag * speed + S.notch.wrist * notchV + drift(tt, 14) * S.wander.rot));
  // the fingers: open in flight, softly curved as they come over the ball, closing round it once the palm is on it
  const air = mixPose(HAND_POSES.open, HAND_POSES.hover, 0.35 + 0.65 * inU);
  const P = mixPose(air, g.pose, close);
  return { pos, quat, P };
}
/** the rod levers as boxes (pc-room: a 7 × 2 × 12 cm base, an 11 cm stalk, a knob of radius 1.6 cm), and the desk; the
 *  steered lever's stalk and knob at its notch at time t */
function steerBoxes(t: number): Box[] {
  const n = room.deskNormal();
  const x = new THREE.Vector3(1, 0, 0);
  const z = new THREE.Vector3().crossVectors(x, n).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z));
  const out: Box[] = [];
  for (let k = 0; k < 8; k++) {
    const o = new THREE.Object3D();
    o.position.copy(room.anchor(`lever${k}`));
    o.quaternion.copy(q);
    out.push(boxOf(o, { x: 0.07, y: 0.02, z: 0.12 }, `lever${k}-base`, { x: 0, y: -0.01, z: 0 }));
    // the steered lever's stalk and knob tilt with its notch
    if (k === STEER.lever) o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(x, steerLever(t) * 0.7));
    out.push(boxOf(o, { x: 0.01, y: 0.11, z: 0.01 }, `lever${k}-stalk`, { x: 0, y: 0.055, z: 0 }));
    out.push(boxOf(o, { x: 0.026, y: 0.026, z: 0.026 }, `lever${k}-knob`, { x: 0, y: 0.115, z: 0 }));
  }
  const d = new THREE.Object3D();
  d.position.copy(room.anchor('lever3')).addScaledVector(n, -0.02);
  d.quaternion.copy(q);
  out.push(boxOf(d, { x: 2, y: 0.1, z: 1 }, 'desk', { x: 0, y: -0.05, z: 0 }));
  return out;
}

/** where each shot's light pools (fixed points in the room) */
function subject(id: ShotId): THREE.Vector3 {
  switch (id) {
    case 'panels':
    case 'name':
      return room.anchor('curses');
    case 'steer':
      return steerKnobRest();
    case 'watch':
      return watch.centre.clone();
    case 'hang':
      return watch.centre.clone().lerp(room.anchor('crt'), 0.6);
    default:
      return room.anchor('crt').add(new THREE.Vector3(0, -0.12, 0));
  }
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    layFilmLook(ctx.cin);
    V = v1Times(ctx);
    room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    // the CRT drawn at twice the screen's size: sharp in the macro and the close shots
    room.crt.setCanvas(mkCanvas(1024 * CRT_RES, 768 * CRT_RES)[0]);
    gauge = await mountDarkGauge(ctx.cin, room);
    rodOut = rodsBefore(room);
    hand = await PcHand.create(ctx.cin);
    hand.arm.shoulder = STEER.shoulder;
    ctx.group.add(hand.group);
    room.adopt(hand.group, { env: 0.25 });
    watch = new Stopwatch(ctx.cin.envMap);
    watch.hang(WATCH_HOOK);
    ctx.group.add(watch.group);
    room.adopt(watch.group);
    key = new ShotLight(ctx.group);
    spill = new CurseSpill(ctx.group);
    const start = ctx.clock.range('v1')[0];
    const nameCut = V.curse - NAME_LEAD;
    shots = [
      { id: 'panels', t0: start - 1, t1: nameCut },
      { id: 'name', t0: nameCut, t1: V.split - CUT_LEAD - 0.1 },
      { id: 'atom', t0: V.split - CUT_LEAD - 0.1, t1: V.every - 0.35 },
      { id: 'chain', t0: V.every - 0.35, t1: V.millionth - CUT_LEAD },
      { id: 'steps', t0: V.millionth - CUT_LEAD, t1: V.oneAfter - CUT_LEAD },
      { id: 'deep', t0: V.oneAfter - CUT_LEAD, t1: V.so - CUT_LEAD },
      { id: 'steer', t0: V.so - CUT_LEAD, t1: V.out - 0.25 },
      { id: 'ledger', t0: V.out - 0.25, t1: V.sixtyFive + MACRO_AFTER },
      { id: 'macro', t0: V.sixtyFive + MACRO_AFTER, t1: V.they - 0.15 },
      { id: 'hang', t0: V.they - 0.15, t1: V.seconds - WATCH_LEAD },
      { id: 'watch', t0: V.seconds - WATCH_LEAD, t1: V.fly - WATCH_LEAD },
      { id: 'burst', t0: V.fly - WATCH_LEAD, t1: V.tenK - 0.15 },
      { id: 'rounds', t0: V.tenK - 0.15, t1: V.make2 - CUT_LEAD },
      { id: 'six', t0: V.make2 - CUT_LEAD, t1: V.make3 - CUT_LEAD },
      { id: 'sixtyFive', t0: V.make3 - CUT_LEAD, t1: V.now - 0.15 },
      { id: 'blink', t0: V.now - 0.15, t1: Infinity },
    ];
  },
  prepare(ctx, t) {
    const portrait = ctx.cin.camera.aspect < 1;
    const macroFrom = shots.find((s) => s.id === 'macro')!.t0;
    room.crt.draw((c, w, h) => {
      c.scale(w / 1024, h / 768);
      drawV1Crt(c, 1024, 768, t, V, { portrait, macroFrom });
    });
  },
  update(ctx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.early);
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    room.update(t, state(t, sub.frameT));
    gauge.update(t);
    watch.update(t, V.they);
    // the hand (STEER): only in its shot; the low-pass makes sure nothing changes within a frame
    hand.arm.setRim(shot.id === 'steer' ? SLEEVE_RIM_STEER : 0);
    if (shot.id === 'steer') {
      const pv = bellN(t, (x) => {
        const r = steerRaw(x);
        return [...r.pos.toArray(), ...poseVec(r.P)];
      }, STEER.smooth, 7);
      const q = bellQ(t, (x) => steerRaw(x).quat, STEER.smooth, 7);
      hand.pose(vecPose(pv.slice(3)), new THREE.Matrix4().compose(new THREE.Vector3(pv[0], pv[1], pv[2]), q, new THREE.Vector3(1, 1, 1)), STEER.arm);
      // contact QA (render/qa-contact.ts; free outside it): the gripping fingers and the thumb may touch lever STEER.lever's
      // knob (its box's corners stand proud of the ball), nothing else: no other lever, no base, not the desk
      contactCheck('v1 steer', t, () => hand.spheres(), () => steerBoxes(t), {
        tol: 0.0005,
        allow: [{ box: `lever${STEER.lever}-knob`, parts: ['index.', 'middle.', 'ring.', 'pinky.', 'thumb.'], depth: 0.008 }, { box: `lever${STEER.lever}-stalk`, parts: ['thumb.', 'ring.', 'pinky.'], depth: 0.004 }],
      });
    } else hand.hide();
    const g = cin.grade;
    g.vignette = 0.55;
    g.grain = 0.07;
    g.lift = [0.004, 0.008, 0.008];
    g.gain = [0.97, 1.02, 1.0];
    g.saturation = 0.9;
    g.contrast = 1.18;
    g.exposure = 0.95;
    if (shot.id === 'steer') g.ao = Math.min(g.ao ?? 0, STEER_AO);
    if (shot.id === 'blink' && t > V.blink) {
      const fl = Math.exp(-(t - V.blink) * 2.2) * Math.min(1, (t - V.blink) / 0.06);
      g.flash = BLINK_FLASH * fl;
      g.exposure = 0.95 + 0.5 * fl;
    }
    // the shot's pool of light (none on the name card: a point light's glint on the soft lamp breaks into the lens's
    // sample dots)
    if (shot.id === 'name') {
      key.off();
      spill.set(room, 0, softStrike(t, V.speed + SPEED_LAG, CURSE_CARD.strike));
    } else {
      spill.off();
      key.set(subject(shot.id), POOL_LUX, { angle: POOL_ANGLE });
    }
    const cam = camera(shot, t, cin.camera.aspect);
    cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: cam.aperture, focus: cam.focus });
  },
  samples: () => 8,
  lyrics(ctx, t) {
    const s = shotAt(t);
    const portrait = ctx.cin.camera.aspect < 1;
    // one line at a time on the label (kit clearFirst: each line swaps in place for the one before). The kit's default
    // hand-off stacked them: 9:16 "So how does anybody steer it?" printed over "Out of every ten thousand sparks" at the
    // cut to the ledger, and from "Ten thousand sparks" on the strip grew to four rows over the CRT's own readouts
    switch (s.id) {
      case 'panels':
        return { ...LOOK, clearFirst: true, place: 0.86 };
      case 'name':
        // the curse's card: the plates' big caps beside the lamp (kept off the verses' engraved label)
        return curseCardLook(LOOK, 'lead', portrait);
      case 'steer':
        return portrait ? { ...LOOK, clearFirst: true, ...STEER_LYRIC_P } : { ...LOOK, clearFirst: true, place: 'low' };
      case 'macro':
        // under the black readout band's 65 IN 10,000 ARE SLOW (16:9: the engraved label's strip at 0.85 covered
        // "IN 10,000 ARE"; MACRO_LYRIC_L keeps its top under the band's words)
        return { ...LOOK, clearFirst: true, place: portrait ? 0.86 : MACRO_LYRIC_L };
      case 'watch':
        return { ...LOOK, clearFirst: true, place: portrait ? 0.84 : 'low' };
      case 'blink':
        // the whiteout: the label stays (BLINK_KEEPS_LABEL); before, ink on the white
        return { ...(t > V.blink - 0.05 && !BLINK_KEEPS_LABEL ? MANUAL : LOOK), clearFirst: true, place: portrait ? P_LYRIC : 'low' };
      default:
        // under the tube (it sits high in frame), on the bezel and the panel
        return { ...LOOK, clearFirst: true, place: portrait ? P_LYRIC : 'low' };
    }
  },
};
export default section;
