import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as LOOK, MANUAL } from '../look.ts';
import { PcRoom, ROOM, flickerOn, mkCanvas, type RoomState } from '../../../heroes/pc-room.ts';
import { FtHand } from '../../../heroes/ft-gap.ts';
import { minJerk, springKick } from '../../../kit/motion.ts';
import { shake } from '../../../kit/anim.ts';
import { v1Times, type V1Times } from './a-time.ts';
import { drawV1Crt, macroRect } from './a-crt.ts';
import { fitDist, mountDarkGauge, rodsBefore, ShotLight } from './a-cam.ts';
import { Stopwatch } from './a-art.ts';

/**
 * V1 · 35.7–79.1 s · builder A (docs/storyboard-14.md › V1): curse one, speed; the sparks, counted.
 *
 *   S1  PANELS     start → "Curse"       both curse panels; the camera steps in on the stomp (three kicks) to the SPEED lamp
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
 * Lyrics: the engineer sings (look.ts ROOM: engraved-label sans). Words: SHARED.sparks, PC_V1 (the CRT's text).
 * Edit map: ../EDIT.md › A.
 */

// ---------------------------------------------------------------- tweakables
/** S1: the SPEED lamp strikes this long after "Speed." starts (s) */
const SPEED_LAG = 0.02;
/** S1: the camera steps in on these beats before the cut to the name card (each snapped to the nearest kick), and how
 *  long each step takes (s) */
const STEP_BEATS = [4.5, 2.5, 0.5];
const STEP_DUR = 0.34;
/** S1: the shutter during a step (a fraction of the frame; 0.5 elsewhere) */
const STEP_SHUTTER = 0.2;
/** S1b: the cut to the curse's name card lands this long before "Curse" (s); the name words' lyric scale; the lamp's
 *  distance and how soft it is behind the words (focus in front of it) */
const NAME_LEAD = 0.45;
const NAME_SCALE = 4;
const NAME_DIST = 0.3;
const NAME_APERTURE = 0.022;
/** sub-frames for the name card (the soft lamp needs more to stay smooth) */
const NAME_SAMPLES = 20;
/** S3: the lever the hand hovers over (0–7, left to right) and how far above its knob the fingertips stop (m) */
const STEER_LEVER = 3;
const STEER_HOVER = 0.035;
/** S3: the hand arrives over the lever this long after "So" (s); then it hesitates (HESITATE m back and forth) */
const HAND_ARRIVE = 0.5;
const HESITATE = 0.028;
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
/** cut leads before each shot's first word (s) */
const CUT_LEAD = 0.3;
/** the CRT canvas is drawn at this multiple of the screen's 1024 × 768 (sharp in the macro and the close shots) */
const CRT_RES = 2;
/** every shot's light: the room's even fill (×), a pool from the panel light over the subject (lux), and its cone */
const FILL = 0.55;
/** S1b: the name card's room light (the tubes and the fill turned down: the lamp glows in a dark room, and the soft
 *  lamp's reflections of the tubes, which break into the lens's sample dots, all but vanish) */
const NAME_LIGHTS = 0.6;
const NAME_FILL = 0.3;
/** 9:16 CRT shots: how far above centre the tube sits (a fraction of the frame), the lyric under it, and the camera
 *  a little above the tube so the desk fills the foot of the frame */
const P_LIFT = 0.06;
const P_LYRIC = 0.775;
const P_DIR = new THREE.Vector3(0, 0.14, 1);
const POOL_LUX = 1.5;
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
let hand: FtHand;
let watch: Stopwatch;
let key: ShotLight;
let V: V1Times;
let shots: Shot[] = [];
let handDir = new THREE.Vector3();
let steps: number[] = [];

function shotAt(t: number): Shot {
  for (const s of shots) if (t < s.t1) return s;
  return shots[shots.length - 1];
}

function state(t: number): RoomState {
  const speed = t < V.speed + SPEED_LAG ? 0 : flickerOn(t, V.speed + SPEED_LAG, 7) * 1.25;
  const blink = Math.max(0, Math.min(1, (t - V.blink) / 0.1));
  return {
    reactor: { lamps: [speed, 0, 0, 0] },
    ai: { slide: 1, stamp: 1 },
    crt: { power: 1, gain: 1.7 + 3 * blink },
    rods: { out: rodOut },
    roomEnv: true,
    ceilingGlow: 1,
    lights: shots.length && shotAt(t).id === 'name' ? NAME_LIGHTS : 1,
    fill: shots.length && shotAt(t).id === 'name' ? NAME_FILL : FILL,
    // THE GAUGE is bolted in unpowered until the def: its lamp off too
    gaugeLight: 0,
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

interface Cam {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  aperture: number;
  focus?: number;
}

/** every shot's camera, a pure function of the shot, the time and the aspect */
function camera(shot: Shot, t: number, aspect: number): Cam {
  const portrait = aspect < 1;
  const u = (t - shot.t0) / Math.max(0.01, shot.t1 - shot.t0);
  switch (shot.id) {
    case 'panels': {
      // both panels, then a step in on each of three kicks: the REACTOR panel, the SPEED row, the SPEED lamp
      const fBoth = room.framing('cursesBoth', aspect);
      const fR = room.framing('curses', aspect);
      const lamp = room.anchor('curseLamp0');
      // 9:16: the lamp and the word SPEED (the plate's far end may crop)
      const row = lamp.clone().add(new THREE.Vector3(portrait ? 0.17 : 0.2, 0, 0));
      const keys = [
        { pos: fBoth.pos.clone().add(new THREE.Vector3(0, 0, 0.25)), target: fBoth.target },
        { pos: fR.pos, target: fR.target },
        { pos: row.clone().add(new THREE.Vector3(0.02, 0.03, portrait ? fitDist(0.46, 0.2, 32, aspect) : 0.62)), target: row },
        { pos: lamp.clone().add(new THREE.Vector3(0.03, 0.02, portrait ? 0.42 : 0.34)), target: lamp.clone().add(new THREE.Vector3(0.03, 0, 0)) },
      ];
      let cam = keys[0];
      for (let k = 0; k < steps.length; k++) {
        const e = ease(t, steps[k] - 0.04, STEP_DUR);
        if (e <= 0) break;
        cam = lerpCam(cam, keys[k + 1], e);
        // the stomp lands: a settle of a few millimetres
        cam.pos.z += 0.006 * Math.max(0, springKick(t, steps[k] - 0.04 + STEP_DUR, 5, 0.5));
      }
      // a breath of drift between the steps
      cam.pos.x += 0.01 * Math.sin(t * 0.7);
      return { ...cam, fov: 32, aperture: 0.015, focus: cam.pos.distanceTo(cam.target) };
    }
    case 'name': {
      // the curse's name card: the SPEED lamp fills the frame, soft, behind the big words; it strikes on "Speed."
      const lamp = room.anchor('curseLamp0');
      const k = minJerk(Math.min(1, Math.max(0, u)));
      // nearly still: a slow push of a centimetre (any faster smears the lamp's highlight across the shutter)
      const pos = lamp.clone().add(new THREE.Vector3(0, 0.01, (portrait ? NAME_DIST * 1.25 : NAME_DIST) - 0.012 * k));
      // portrait sits farther back: a smaller aperture keeps the same softness without stepped bokeh rings
      return { pos, target: lamp, fov: 30, aperture: portrait ? NAME_APERTURE * 0.6 : NAME_APERTURE, focus: 0.17 };
    }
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
      const b = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.04 : 0.24, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'steps': {
      // along the board from the rod board's side: the step counter and the time per step on the curved glass
      const fov = portrait ? 40 : 32;
      const dir = new THREE.Vector3(portrait ? -0.38 : -0.62, 0.08, 1);
      const a = frameScreen(FULL, { fov, aspect, dir, margin: portrait ? 0.1 : 0.42, lift: portrait ? P_LIFT : 0.08 });
      const b = frameScreen(FULL, { fov, aspect, dir: dir.clone().add(new THREE.Vector3(0.1, 0, 0)), margin: portrait ? 0.06 : 0.36, lift: portrait ? P_LIFT : 0.08 });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(screenPoint(512, 384)) };
    }
    case 'deep': {
      // pushing into the tube as the tree fills it; still for the last half second
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.06 : 0.2, lift: portrait ? P_LIFT : 0.08, dir: portrait ? P_DIR : undefined });
      const b = frameScreen({ x0: 60, y0: 40, x1: 964, y1: 728 }, { fov, aspect, margin: portrait ? 0.0 : 0.04, lift: portrait ? P_LIFT : 0.08, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, ease(t, shot.t0, Math.max(0.5, shot.t1 - shot.t0 - 0.5)));
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'steer': {
      const knob = room.anchor(`leverTip${STEER_LEVER}`);
      const k = minJerk(Math.min(1, u));
      const target = knob.clone().add(new THREE.Vector3(0.0, 0.04, 0.04));
      const pos = target.clone().add(new THREE.Vector3(0.36 - 0.05 * k, 0.16, (portrait ? 0.55 : 0.42) - 0.05 * k));
      return { pos, target, fov: portrait ? 46 : 34, aperture: 0.01, focus: pos.distanceTo(knob) };
    }
    case 'ledger': {
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.08 : 0.32, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const b = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.05 : 0.26, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'macro': {
      // into the phosphor: the macro window of the grid fills the frame; a breath of drift, no more
      const fov = 30;
      const r = macroRect(portrait);
      const c = frameScreen(r, { fov, aspect, margin: 0.0 });
      c.pos.add(new THREE.Vector3(0.002 * Math.sin(t * 0.9), 0, -0.004 * minJerk(Math.min(1, u))));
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
      const b = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.05 : 0.26, lift: portrait ? P_LIFT : 0.1, dir: new THREE.Vector3(0.04, portrait ? P_DIR.y : 0, 1) });
      const c = lerpCam(a, b, minJerk(Math.min(1, u)));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
    case 'rounds': {
      // the whole screen, then on "make" the push onto the counts; held for "steady, it holds"
      const fov = 34;
      const a = frameScreen(FULL, { fov, aspect, margin: portrait ? 0.06 : 0.28, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const b = frameScreen(COUNTS, { fov, aspect, margin: portrait ? 0.04 : 0.1, lift: portrait ? P_LIFT : 0.1, dir: portrait ? P_DIR : undefined });
      const c = lerpCam(a, b, ease(t, V.make - 0.1, PUSH));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(screenPoint(512, 520)) };
    }
    case 'six': {
      // from the right, NEXT ROUND nearest: the push onto its count on "six"; the slow ones lift out and come back
      const fov = 34;
      const dir = new THREE.Vector3(portrait ? 0.3 : 0.5, portrait ? P_DIR.y : 0.05, 1);
      const a = frameScreen(FULL, { fov, aspect, dir, margin: portrait ? 0.08 : 0.3, lift: portrait ? P_LIFT : 0.1 });
      const b = frameScreen(COUNTS, { fov, aspect, dir, margin: portrait ? 0.06 : 0.14, lift: portrait ? P_LIFT : 0.1 });
      const c = lerpCam(a, b, ease(t, V.six - 0.2, PUSH));
      return { ...c, fov, aperture: 0.025, focus: c.pos.distanceTo(screenPoint(700, 520)) };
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
      if (t > V.blink) {
        const fl = Math.exp(-(t - V.blink) * 2.2) * Math.min(1, (t - V.blink) / 0.06);
        c.pos.add(shake(t * 10, 0.004 * fl, 5));
      }
      return { ...c, fov, aperture: 0.03, focus: c.pos.distanceTo(room.anchor('crt')) };
    }
  }
}

/** where each shot's light pools (fixed points in the room) */
function subject(id: ShotId): THREE.Vector3 {
  switch (id) {
    case 'panels':
    case 'name':
      return room.anchor('curses');
    case 'steer':
      return room.anchor(`leverTip${STEER_LEVER}`);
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
    V = v1Times(ctx);
    room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    // the CRT drawn at twice the screen's size: sharp in the macro and the close shots
    room.crt.setCanvas(mkCanvas(1024 * CRT_RES, 768 * CRT_RES)[0]);
    gauge = await mountDarkGauge(ctx.cin, room);
    rodOut = rodsBefore(room);
    hand = await FtHand.create(ctx.cin, { scale: 1 });
    ctx.group.add(hand.group);
    room.adopt(hand.group, { env: 0.25 });
    watch = new Stopwatch(ctx.cin.envMap);
    watch.hang(WATCH_HOOK);
    ctx.group.add(watch.group);
    room.adopt(watch.group);
    key = new ShotLight(ctx.group);
    const start = ctx.clock.range('v1')[0];
    const nameCut = V.curse - NAME_LEAD;
    // S1's steps: on the beats before the name card's cut, each snapped to the nearest kick
    const map = ctx.clock.map;
    const kicks = ctx.clock.audio.kick;
    steps = STEP_BEATS.map((b) => {
      const tb = map.beatToTime(map.timeToBeat(nameCut) - b);
      let best = tb;
      for (const k of kicks) if (Math.abs(k - tb) < Math.abs(best - tb) && Math.abs(k - tb) < 0.15) best = k;
      return best;
    }).filter((s) => s > start + 0.5 && s < nameCut - 0.1);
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
    // the hand: comes in from the operator's side, stops just above the lever's knob, hangs there
    room.update(V.so, state(V.so));
    const knob = room.anchor(`leverTip${STEER_LEVER}`);
    const n = room.deskNormal();
    const hover = knob.clone().addScaledVector(n, 0.016 + STEER_HOVER);
    handDir = new THREE.Vector3(-0.15, -0.45, -1).normalize();
    const to = hover.clone().addScaledVector(handDir, -0.185);
    const from = to.clone().addScaledVector(handDir, -0.55);
    hand.plan({ from, to, t0: V.so - 0.4, t1: V.so + HAND_ARRIVE, t2: V.out + 0.5, t3: V.out + 1.2 });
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
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    room.update(t, state(t));
    gauge.update(t);
    hand.update(t);
    watch.update(t, V.they);
    // hesitation: the hand eases back a couple of centimetres and creeps forward again while it hovers
    const ta = V.so + HAND_ARRIVE;
    if (t > ta && t < V.out + 0.5) {
      const u = t - ta;
      const h = (1 - Math.cos(u * 3.4)) * 0.5 * HESITATE * Math.min(1, u * 3);
      hand.group.position.copy(handDir).multiplyScalar(-h);
      hand.group.position.y += h * 0.4;
    } else hand.group.position.set(0, 0, 0);
    hand.group.visible = hand.group.visible && shot.id === 'steer';
    const g = cin.grade;
    g.vignette = 0.55;
    g.grain = 0.07;
    g.lift = [0.004, 0.008, 0.008];
    g.gain = [0.97, 1.02, 1.0];
    g.saturation = 0.9;
    g.contrast = 1.18;
    g.exposure = 0.95;
    if (shot.id === 'blink' && t > V.blink) {
      const fl = Math.exp(-(t - V.blink) * 2.2) * Math.min(1, (t - V.blink) / 0.06);
      g.flash = BLINK_FLASH * fl;
      g.exposure = 0.95 + 0.5 * fl;
    }
    // the shot's pool of light (none on the name card: a point light's glint on the soft lamp breaks into the lens's
    // sample dots)
    if (shot.id === 'name') key.off();
    else key.set(subject(shot.id), POOL_LUX, { angle: POOL_ANGLE });
    const cam = camera(shot, t, cin.camera.aspect);
    cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: cam.aperture, focus: cam.focus });
  },
  samples: (_ctx, t) => (shots.length && shotAt(t).id === 'name' ? NAME_SAMPLES : 8),
  // S1's steps: a short shutter while the camera steps in, so the plates' type stays crisp through the move
  shutter: (_ctx, t) => (steps.some((s) => t > s - 0.06 && t < s + STEP_DUR) ? STEP_SHUTTER : 0.5),
  lyrics(ctx, t) {
    const s = shotAt(t);
    const portrait = ctx.cin.camera.aspect < 1;
    switch (s.id) {
      case 'panels':
        return { ...LOOK, place: 0.86 };
      case 'name':
        return { ...LOOK, place: 0.5, scale: portrait ? NAME_SCALE * 0.8 : NAME_SCALE };
      case 'steer':
        return { ...LOOK, place: portrait ? 0.86 : 'low' };
      case 'macro':
        // over the black readout band the screen draws under the grid in the macro
        return { ...LOOK, place: portrait ? 0.86 : 0.85 };
      case 'watch':
        return { ...LOOK, place: portrait ? 0.84 : 'low' };
      case 'blink':
        // the whiteout: ink on the white
        return { ...(t > V.blink - 0.05 ? MANUAL : LOOK), place: portrait ? P_LYRIC : 'low' };
      default:
        // under the tube (it sits high in frame), on the bezel and the panel
        return { ...LOOK, place: portrait ? P_LYRIC : 'low' };
    }
  },
};
export default section;
