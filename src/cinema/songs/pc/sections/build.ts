import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01, hash, noise1 } from '../../../kit/anim.ts';
import { minJerk, springStep, springKick, easeIO, move, arc, curveV3 } from '../../../kit/motion.ts';
import { bellN, bellQ } from '../../../kit/hand-motion.ts';
import { ROOM as ROOM_LOOK, MANUAL, phonePrintout, layFilmLook, flag10 } from '../look.ts';
import { BUILD } from '../copy.ts';
import { PC } from '../palette.ts';
import { ROOM, type RoomState } from '../../../heroes/pc-room.ts';
import { PcCore, CORE, CORE_AT, type CoreState } from '../../../heroes/pc-core.ts';
import { buildSet, type PcSet } from './hook-set.ts';
import { buildTimes, type BuildTimes } from './build-time.ts';
import { buildFonts, SheetArt, SHEET, PlateArt, PLATE, chartDraw, placard, mkCanvas, canvasTex } from './build-art.ts';
import { SplitTimer } from './build-timer.ts';
import { OperatorHand } from './build-hand.ts';
import { contactCheck, boxOf, boxDistance, type Box } from '../../../kit/contact.ts';
import { ShotLight } from './a-cam.ts';

/**
 * BUILD + THE DROP · 146.2–191.2 · THAT NIGHT (builder D).
 * Storyboard: docs/storyboard-14.md › BUILD. Brief: docs/book/14-prompt-critical.md. Book: Ch. 10, NUCLEAR
 * REACTORS (the night: a safety test, xenon at the TOP stalling it, three aborted tests, all but eight rods
 * raised against a minimum of fifteen, the power climbing, SCRAM, rods taking about eighteen seconds, the
 * graphite going in first at the hot bottom, the water boiling, the cycle running until it left its margin;
 * endnotes 10 and 12). Told with what's in builder A's control room (heroes/pc-room.ts), builder C's core
 * cutaway (heroes/pc-core.ts) and builder B's gauge (hook-set.ts buildSet: the room, THE GAUGE, its AI twin
 * and the manual, with the film's gauge timeline), plus three things of D's own: the shift's test sheet, the
 * split timer and a fold-out plate from the operating manual.
 *
 * Shots (chosen by the FRAME's time; each keyed to a sung word, build-time.ts):
 *   S0  CLOCK      start → "safety"         the wall clock over UNIT 4 at night (01:23 approaching)
 *   S1  CLIPBOARD  → "The reactor's"        the test sheet: SAFETY TEST, the date, what it checks
 *   S2  STALL      → "The test has"         the core: the grey xenon blanket across the TOP, the glow pooled at the
 *                                            bottom, the sparks sparse; placards 1 XENON, 2 STILL BURNING
 *   S3  ATTEMPTS   → "So"                   the attempts struck through on "failed", "three", "times"; the red
 *                                            ATTEMPT 4 stamp on "fourth" (a camera kick)
 *   S4a RODS       → "The rules"            the rod board: the dials flick from IN to OUT one by one
 *   S4b COUNTER    → "The power's"          RODS IN rolling down beside the rule plate (KEEP AT LEAST 15 IN): past 15
 *                                            on "fifteen" (the plate lights red), 8 on "eight"
 *   S5  CHART      → "Climbing" (2)         the strip-chart: the pen leaves the flat line and climbs; alarms start
 *   S6  LAMPS      → "Climbing" (3)         the four curse lamps burn together, overdriven, under their sign
 *   S7  HALL       → "Press"                down the hall at speed: red beacons, every needle pegged
 *   S8  STOP       → "Stop!" (the gauge)    the guarded EMERGENCY STOP: guard up on "Press", pushed on "stop!"
 *   S8b GAUGE      → "The brake rods"       THE GAUGE answers "Stop!": the needle still creeping toward the red line
 *   S9  RACE       → "And"                  the split timer: the rod clock creeping (one turn = 18 s) beside the
 *                                            millisecond counter spinning to a blur
 *   S10 TIPS       → "A brake"              the core: the rods coming down, their red speed-up tips into the hot
 *                                            bottom on "first"; the bottom flares on "hottest"
 *   S11 PLATE      → the drop               the manual's fold-out plate: the BRAKE pedal pressed on "brake", the
 *                                            GAS needle swings into the red on "gas"
 *   D0  GONE       drop → downbeat 1        THE GAUGE slams past the red line to the stop pin; GONE strikes
 *   D1  WHITE      → downbeat 2             the core goes white-hot from the bottom up; the water flashes to steam
 *   D2  LIFT       → downbeat 3             the upper plate lifts, the guide tubes jump loose, steam
 *   D3  OVER       → downbeat 4             the plate turns over (slow motion); the camera looks up at it
 *   D4  DARK       → downbeat 6             the hall: the tubes fail one by one from the core outward; lamps die
 *   D5  BLACK      → end                    black
 * Words: copy.ts › BUILD (+ SHARED.night, SHARED.room, SHARED.curses). Word times: build-time.ts. Art:
 * build-art.ts. Split timer: build-timer.ts. Edit map: ../EDIT.md (D · BUILD + DROP).
 */

// ---------------------------------------------------------------- tweakables (metres, seconds; room = world)
/** the manual's fold-out plate, loose on the desk for S11 (x along the board, s down the desk 0..1) */
const PLATE_ON_DESK = { x: 0.7, s: 0.5, rot: 0.04 };
/** the plate in metres (its canvas is PLATE.W × PLATE.H) */
const PLATE_W = 0.38;
/** RODS IN: where the counter starts rolling (never read: it's spinning) */
const RODS_FROM = 23;
/** the strip-chart's inks (pen 0 writes the power; pen 1 idles) */
const INK_POWER = '#6E1A36';
const INK_IDLE = '#1E463C';
/** the strip-chart paper feed (m/s) and the second pen's idle reading */
const CHART_FEED = 0.045;
const PEN2 = 0.18;
/** the scram: rods start down on "stop!" and take this long all the way (s; the book: about eighteen seconds);
 *  the rod board's dials and the rod clock run on it */
const ROD_TRAVEL = 18;
/** the core model's rods: their travel is schematic (C's tips reach the hot bottom at ≈0.65–0.75 of it), so the
 *  model runs a little faster than the clock, putting the red tips in the bottom on "hottest" (s for 0 → 1) */
const ROD_MODEL_TRAVEL = 13.5;
/** the rods stick here (the red tips at the bottom of the core): they never got all the way down */
const RODS_STUCK = 0.74;
/** the face rods' insertion while the reactor stalls (S2) and after they're pulled (the 8 left in are elsewhere) */
const RODS_BEFORE = [0.55, 0.42, 0.6, 0.45, 0.52];
const RODS_AFTER = 0.02;
/** THE GAUGE through the night (sparks per 10,000): stalling, back to steady, the climb, the creep after the stop,
 *  the reading just under the red line when the drop hits, then slammed to the stop pin */
const GAUGE_NIGHT = { stall: 9988, climbTo: 10035, stopTo: 10052, dropFrom: 10063, slamTo: 10990 };
/** THE GAUGE's "Stop!" on screen: its nixie caps big (S8b, and its pre-roll under S8) */
const STOP_LOOK = { font: 'display' as const, theme: 'fire' as const, scale: 1.7 };
/** …and its scale while S8 is still on screen (next to nothing: it must not sit on the engineer's strip) */
const STOP_HIDDEN = 0.01;
/** S8b, the gauge's "STOP!" (sweep 10 round 8; `&card13=0` = before): the next line's pale printout strip showed over
 *  the dial for the shot's last frame (167.37), a flash at the foot of the frame before the cut. It is held off this
 *  shot the way "STOP!" is held off S8 (`STOP_HIDDEN`) */
const TAPE_ON_CUT = flag10('card13');
/** S9: the camera's move from the rod clock across to the millisecond counter runs from `lead` s before "eighteen" to
 *  `beforeAnd` s before "And" (the cut into S10), so the counter rests half a second before the cut (sweep 7: it ran
 *  "eighteen" → "down" + 0.5 and peaked at 35 px a frame in 9:16; now one slow move, under 25) */
const RACE_PAN = { lead: 0.5, beforeAnd: 0.6 };
/** the hall's tubes: the pool over the shot's subject (row nearest the board) and the night level elsewhere */
const POOL = { near: 1.0, mid: 0.3, far: 0.06, back: 0.4 };
/** the hall's master level before the alarm, and under it */
const LIGHTS_NIGHT = 0.9;
const LIGHTS_ALARM = 0.62;
/** 9:16: core shots lift the model this share of the frame so its brass label clears the lyric band */
const CORE_RAISE_P = 0.1;
/** S4a: where ONE DIAL = ONE BRAKE ROD sits (HUD px at 1080: its top left) */
const DIAL_TAG = { l: { x: 64, y: 330 }, p: { x: 260, y: 425 } };
/** S4a (16:9): the rod board lifted in frame (m) so the strip clears its bottom dials; S4b: the frame's centre raised (m) so
 *  the RODS IN plate over the counter stays in frame through the push */
const S4A_LIFT = 0.17;
const S4B_UP = 0.045;
/** S0 in 9:16: the frame's centre between the clock (0) and UNIT 4 (1), and its height (m) */
const S0_P_MID = 0.35;
const S0_P_H = 1.05;
/** S6 in 9:16: the lamp column lifted this share of the frame (the read-along then sits below COMPLICATIONS, not on
 *  its label), and where the ALL FOUR CURSES caption sits (share of the frame height from the top) */
const S6_LOW_P = 0.2;
const S6_CAPTION_P = 0.71;
/** 16:9: the stalling core lifted a little too, so the embers low on the face sit above the lyric */
const CORE_RAISE_L = 0.08;
/** S10 TIPS (sweep 7, lens B; it was square-on: flat bars): the core seen three-quarters from the right (yaw °, + from
 *  the right, at the face framing → at the bottom framing, eased with the shot's one move down), and lit by the case's
 *  museum spot raking from the LEFT (core cm from the face's centre: low and wide, so its mirror gleam falls off the
 *  face; lux at the face, the night's level) so the rods read round, each with a gleam down its steel */
const TIPS_VIEW = { yaw: [26, 18] };
const TIPS_KEY = { lux: 1.6, from: [-130, 35, 60] as const, angle: 0.42, penumbra: 0.9 };
/** S2 STALL (sweep 7, lens B; it was square-on: the xenon a flat grey card, the core flat): three-quarters from the
 *  right too (yaw ° at the shot's start → end, in its one slow drift), under the same museum spot (TIPS_KEY) */
const STALL_VIEW = { yaw: [24, 20] };
/** S2 STALL (sweep 10 round 3; `&fix10=0` = before): ONE placard, `w` × the tags' width, up `lead` s after the cut (two
 *  small ones came up 0.4 and 0.8 s into a 1.9 s shot and were not read), and the case's spot `lux` × TIPS_KEY's on this
 *  shot (it was the muddiest frame in the film: the red tips and the blue water barely read) */
const STALL_ONE = { on: flag10('fix10'), w: 1.85, wP: 1.6, lead: 0.02, lux: 2 };
/** S2 STALL (sweep 10 round 6; `&haze12=0` = before): the grade's exposure on this shot, x the section's (the frame was
 *  the muddiest in the film; the haze itself is pc-core's XE_GAS) */
const STALL_EXPOSURE = flag10('haze12') ? 1.22 : 1;
/** Sweep 10 round 6, two small ones (`&fix12=0` = before). `tapeP`: 9:16, S8, where the printout's last row sits (share
 *  of the frame's height; the kit's 'low' is 0.83 there, and the tape's top touched the corner of the desk's red EMERGENCY
 *  STOP plate, 164.7-166.5). `d1Flash`: the white the grade adds on the first frame of D1 (it was 0.25, decaying: on a
 *  dark frame that is a grey veil over the whole picture on the cut, 179.43; the white-hot core is the hit) */
/** D0, the slam into the drop (sweep 10 round 9; `&drop14=0` = before: 0.85 over the whole frame, the lyric included).
 *  At 0.85 the cut's first frame, 178.23, was blank cream, then it fell over six: the one near-white frame in the film
 *  since "Gone." was capped. Now `peak` of the cream on the cut's first frame, falling over `fall` s, laid under the
 *  lyric plate (the grade's flashUnder): the dial stays in the flash and the line stays readable */
const DROP_FLASH = flag10('drop14') ? { peak: 0.42, fall: 0.1, under: true } : { peak: 0.85, fall: 0.1, under: false };
/** Sweep 10 round 10 (`&gone14=0` = before): 9:16 D0 (178.27-179.41), the lyric's tape ("A brake that hits the gas.",
 *  at 'low' through the cut from the fold-out plate) lay across the tops of the SAFE and GONE captions under the gauge's
 *  lamps, GONE a third hidden on the very beat it strikes. In 9:16 the gauge is framed a little wider (`w`, m), set
 *  higher in the frame (`low`, the frame's height left under it) and pushed in less (`push`), so the captions sit whole
 *  above the tape to the end of the push; the tape stays where it was across the cut */
const D0_P14 = { on: flag10('gone14'), w: 0.4, low: 0.17, push: 0.06 };
const FIX12 = flag10('fix12') ? { tapeP: 0.852, d1Flash: 0 } : { tapeP: 0.83, d1Flash: 0.25 };
/** S6 LAMPS, the second "Climbing." (sweep 10 round 6; `&climb12=0` = before). It was a 0.6 s shot whose five-word tag
 *  (ALL FOUR CURSES AT ONCE) faded in over its second third, beside four names too dim to read next to blown lamps. Now
 *  the panel has its own pool like the other inserts (`lux` at the panel, the cone's half-`angle`), the grade's bloom
 *  and halation are held to `bloom` / `halation` on this shot so the lamps' glare stays off the names, the tag is whole
 *  `up` s after the cut and holds over the cut into the hall wide, fading over `fade` s to be gone `out` s before the
 *  cut to the EMERGENCY STOP */
const CLIMB_ONE = { on: flag10('climb12'), lux: 1.5, angle: 0.5, bloom: 0.24, halation: 0.18, up: 0.07, fade: 0.2, out: 0.08 };
/** S10 (sweep 7): as the red tips reach the hot bottom ("first" → "hottest") the grade's bloom and halation ease down
 *  to these (the night's 0.4 / 0.3 haloed the white-hot bottom into a clipped haze that veiled the tips and the
 *  blocks' joints; the drop keeps its own, DROP_BLOOM / DROP_HALATION) */
const TIPS_GRADE = { bloom: 0.16, halation: 0.1 };
/** the drop (D0..D5): how much of the film's grounding (look.ts FILM_LOOK: `ao`, `contact`) it keeps. 0: none. The smoke
 *  and the blast's glow write no depth, so the creases of the board behind them were drawn THROUGH the smoke as dark
 *  outlines (a dial's ring and the meters' frames in the cloud at 183). 1 = the film's value */
const DROP_GROUNDING = 0;
/** D4 (sweep 7, lens B): in the hall the core cools from white-hot to a burning orange as the lights die, from the cut
 *  over `dur` s (it stayed a small blown white blob in a snow of sparks: no blocks, no rods, no lid), so its blocks, the
 *  stuck rods and the upturned lid read at that size: the share of the white-hot front, of the power (the heat map) and
 *  of the sparks it loses */
const HALL_COOL = { white: 1, power: 0.78, sparks: 0.75, dur: 2.4 };
/** D4 (sweep 7, lens B): the burning core lights the hall round it as the tubes die (it burned on its plinth lighting
 *  nothing, a glowing prop pasted into a dark set). A warm lamp at the core's open top, under the upturned lid's front
 *  rim (the hottest gas escaping there glows: the lid stops it lighting the ceiling), shining down and back over the
 *  plinth, the floor and the desk: it rises with the cooling (HALL_COOL.dur) to `cd` (candela), warm white while the
 *  core is still white-hot, then the burning orange (`amber`: its share of white-hot, so it isn't the alarm's red); it
 *  breathes `breath` (share) at `breathHz`, slow and soft like embers, never a flicker. `from` and `aim` are m from the
 *  core's centre (x along the hall, y up, z out of the face); the cone's half-angle `angle` rad with a soft `penumbra`;
 *  it reaches `reach` m and casts shadows (the plinth's round its foot, the knobs' and levers' across the desk, the
 *  core's own). Tried and dropped: lamps further out in front of the face lit the cut face flat and left the desk in
 *  the core's shadow; lamps at its flanks barely lit anything a viewer sees */
const HALL_GLOW = {
  cd: 10,
  amber: 0.3,
  from: [0, 0.4, 0.15] as [number, number, number],
  aim: [0, -1.1, -0.6] as [number, number, number],
  angle: 1.4,
  penumbra: 0.6,
  reach: 6,
  breath: 0.05,
  breathHz: 0.6,
};
/** S2 (stalling): the graphite's glow (the embers pooled low must carry) and the red tips' flare (kept down: in the
 *  stall the tips sit in the xenon at the top, and the warm bottom should be the only warm thing) */
const STALL_GLOW = 1.6;
const STALL_FLARE = 0.3;
/**
 * THE DROP AS AN EVENT IN A ROOM (sweep 10 round 3; `&boom10=0` = before, with pc-core's STEAM10).
 * It was the model with a beige cloud on it in a black void. Now:
 *   - `room`: the white-hot core lights the room behind it. A warm lamp (a spot, no shadows) at the model's top rear
 *     rim, shining back and a little up over the board's face, its top row and the ceiling, so the board stands behind
 *     the model in falling orange light and the thrown lid has a lit edge. `cd` how bright (candela), `from` / `aim`
 *     m from the core's centre (x along the hall, y up, z out of the cut face; the board is at −z), `angle` /
 *     `penumbra` its cone (the model's own face stays outside it: the core's key and the uplight still light the
 *     model), `reach` m, `rise` s after the hit over which it comes up, `white` how far it goes from the heat's orange
 *     toward white-hot, `breath` / `breathHz` a slow ember swell (never the kick's throb: nothing here flashes).
 *     It ends with the cut to the hall, where HALL_GLOW takes over.
 *   - `dust`: fine ash thrown up with the lid that hangs in the core's light and settles: `n` motes born from `from` to
 *     `to` s after the hit, thrown `up` m (they lose their speed in the air), spreading `spread` m, sinking `fall` m/s
 *     for `life` s; `size` px at 1 m (at 1080), `gain` how bright right at the core, `reach` m over which the core's
 *     light on them falls off. A pure function of the time since the hit.
 */
const BOOM = {
  on: flag10('boom10'),
  room: { cd: 3.8, from: [0, 0.75, -0.45] as V3T, aim: [0, 0.9, -3] as V3T, angle: 1.3, penumbra: 0.8, reach: 10, rise: [0.5, 1.6], white: 0.25, breath: 0.05, breathHz: 0.6 },
  dust: { n: 240, from: 0.3, to: 4.6, up: [0.45, 1.25], spread: 0.6, fall: [0.05, 0.13], life: [5, 9], size: [2.0, 4.6], gain: 0.8, reach: 0.9 },
};
type V3T = [number, number, number];
/** the hall's supply sagging after the drop hits (the master level it settles to; it dips on every kick) */
const LIGHTS_DROP = 0.08;
/** …and in the hall shot (D4) before the tubes fail one by one */
const LIGHTS_HALL = 0.6;
/** the white-hot core as the key light after the hit (point-light intensity), and its uplight onto the lid (mv-14:
 *  2 lit the core's own face flat from the front, so the hot graphite read as tan card) */
const CORE_KEY = 0.8;
const UP_KEY = 1.8;
/** how far those two reach (m): short, so the white core lights the model, the desk and the floor in front of it but
 *  not the board behind it or the ceiling (the plate then reads as a silhouette lit from below against the dark) */
const CORE_REACH = 2.0;
const UP_REACH = 1.4;
/** …and how far in front of the cut face the core's key sits (m) */
const CORE_KEY_OFF = 0.45;
/** the drop: the graphite's glow (pc-core `glow`: lower and the face's amber floor heat reads as tan card, higher and
 *  the bloom fills pc-core's dark seams between the white-hot blocks; 1.0 shows the most blocks, 1.8 the most heat),
 *  the sparks' density, and the steam out of the top (as the water flashes, as the plate turns over, in the hall) */
const DROP_GLOW = 1.15;
/** the runaway's added reaction strength (pc-core `power`; the stuck rods' absorbers still hold the upper core back,
 *  so the white pools at the bottom where the red tips are) */
const DROP_POWER = 2.4;
/** the sparks' density in the drop: at the hit, and once the core is white (mv-14: 1.8 → 1.0 hid the blocks behind a
 *  snow of dots) */
const DROP_SPARKS_HIT = 0.32;
const DROP_SPARKS = 0.13;
const DROP_STEAM = { flash: 0.8, over: 0.45, hall: 0.25 };
/** the drop: the display stand's enamel, × this (its flat green face, lit from the core's fake front lamp, filled the foot of 9:16) */
const DROP_STAND = 0.12;
/** the drop: graphite thrown out of the open top as it tears itself apart (a pure function of t: chips on ballistic arcs,
 *  each born `from`..`to` s after the hit, burning out over its life). Model cm and cm/s: `up` and `side` the launch
 *  speeds, `gravity`, `size` the chip's edge; `hot` the brightness of the fresh chip */
const DROP_CHIPS = { n: 140, from: 0.15, to: 5.2, life: [0.9, 1.9], up: [90, 250], side: [25, 130], gravity: 300, size: [0.7, 2.3], hot: 3.4 };
/** the drop: the model's tremble (pc-core shake, cm): steady part and the part on each kick */
const DROP_TREMBLE = [0.12, 0.3];
/** the alarm after the hit (the beacons stay, dimmer: the supply is browning out) */
const ALARM_DROP = 0.15;
/** the upper plate: how high it's thrown (cm, the model's scale), and where it lands when it falls back (D4): upside
 *  down on the tops of the rods that stuck, a little askew (lift from render-time geometry: the lowest point rests on a
 *  rod's top; see EDIT.md) */
const LID_APEX = 58;
const LID_LANDED = { lift: 15.5, tilt: Math.PI + 0.058, roll: 0.05 };
/** the plate lands this long after the cut to the hall (s; a beat at 105 BPM) */
const LID_LAND = 0.57;
/** at the cut to D4 the supply catches: the hall's tubes sag once and come back, one soft eased dip (s after the cut;
 *  `depth` of the level). It was a hard drop to 0.15 for two frames (0.07-0.18), which read as dropped frames
 *  (review-c No. 14 minor, 186.33) */
const HALL_CATCH = { from: 0.04, to: 0.5, depth: 0.35 };
/** the lid landing on the rods jolts the supply: the tubes dip by `depth`, falling over `attack` s (a few frames, not one)
 *  and recovering with time constant `decay` s. It fell 60 % in one frame (186.83) */
const LID_DIP = { depth: 0.4, attack: 0.08, decay: 0.18 };
/** S9 RACE (16:9): the printout strip's width, so "The brake rods take eighteen seconds to come down." breaks
 *  "THE BRAKE RODS TAKE EIGHTEEN / SECONDS TO COME DOWN." (mono: 28 chars = 0.44 of the frame, + SECONDS 0.56). At the
 *  default 0.72 "DOWN." hung alone on row 2 at the strip's bottom edge (review-c No. 14 item 3, 167.4-171.5) */
const RACE_SLIP_W = 0.5;
/** S10 (9:16; sweep 10 round 8, `&edge13=0` = before): the printout strip's width for "And the speed-up tips go down
 *  first, right where it's hottest." At the phone's 0.88 its two rows ran from frame edge to frame edge (the end holes
 *  about 5 px from each side, 171.6-175.8); narrower, it takes three rows and keeps the margin the other strips have */
const TIPS_SLIP_WP = flag10('edge13') ? 0.64 : undefined;
/** D3 (the plate turning over): the camera's offset from the core's centre (m: left, down from the target, out from the
 *  face) and the target's rise above the centre over the shot (it tilts up with the plate), per aspect */
const OVER_CAM = {
  l: { off: [-1.45, -0.4, 1.6], up: [0.2, 0.3], fov: 46 },
  p: { off: [-1.2, -0.42, 2.25], up: [0.3, 0.44], fov: 52 },
};
/** S7: the hall seen from its left end (the room's own 'hall' framing looks from the right, past the core) */
const HALL_LEFT = { pos: [-7.2, 1.6, 3.3], target: [1.5, 1.85, 0.3] };
/** pc-a's room light knobs (pc-room state.roomEnv, state.ceilingGlow) */
const ROOM_ENV = true;
const CEILING_GLOW = 1;
/** each close shot's pool from the panel light over its subject (pc-a's a-cam ShotLight: lux arriving at the subject,
 *  the cone's half-angle in rad); the night's room is otherwise dim, so the subject sits in its own light */
const SHOT_LIGHT: Partial<Record<ShotId, { lux: number; angle: number }>> = {
  S0: { lux: 1.1, angle: 0.4 },
  S1: { lux: 1.5, angle: 0.32 },
  S3: { lux: 1.5, angle: 0.32 },
  S4a: { lux: 1.5, angle: 0.5 },
  S4b: { lux: 1.6, angle: 0.4 },
  S5: { lux: 1.3, angle: 0.5 },
  ...(CLIMB_ONE.on ? { S6: { lux: CLIMB_ONE.lux, angle: CLIMB_ONE.angle } } : {}),
  S8: { lux: 1.3, angle: 0.45 },
  S9: { lux: 1.3, angle: 0.5 },
  S11: { lux: 1.5, angle: 0.32 },
};
/** S8 the EMERGENCY STOP's hand (sweep 8, the user: "still super weird looking"; hand-real.ts, one continuous path): a
 *  reach that lands soft under the guard's lip, the fingers lift the guard up and let it go (it swings on open by
 *  itself), the hand carries on over the dome, turning palm-down, and the palm presses it home, the dome bottoming out on
 *  "stop!", the weight going in and settling. Seconds, keyed to the words ("Press", "stop!"); metres for the rest. Every
 *  stretch is a bell of speed, and the whole path goes through a low-pass (SMOOTH), so no frame's speed can jump. */
/** Sweep 10 round 11 (`&pcsleeve=0` = before; pc-hand `SLEEVE_RIM`): the sleeve's warm rim along its upper edge in S8 EMERGENCY STOP (164.7-166.6) (its
 *  strength: higher = a brighter rim; 0 = none). Set every frame: the shot's value in it, 0 elsewhere */
const SLEEVE_RIM_S8 = 0.12;
const ESTOP_HAND = {
  /** the reach starts this long before "Press" (off the right of the frame) and lands on the guard's lip this long after */
  reachFrom: 0.42,
  reachLand: 0.2,
  /** where the reach starts, from the lip (m: toward the operator, up off the desk, to the right) and its arc's rise */
  reachOff: [0.2, 0.05, 0.16] as [number, number, number],
  reachArc: 0.022,
  /** the flick (sweep 9, the critic: the fingers only reached the guard's corner and it flew open on its own): the finger
   *  pads under the lip carry it up for `liftDur` s, quickening (the guard's angle goes as u²), to `liftTo` of its swing,
   *  and let go at speed; the guard flies on (GUARD: it slows as it rises, tips past upright, falls open onto its stop) */
  liftDur: 0.3,
  liftTo: 0.38,
  /** after letting go the hand follows through along the lip's way (at `followK` of its speed) for `follow` s, slowing
   *  to a stop */
  follow: 0.12,
  followK: 0.55,
  /** the poised hand: the palm this high over the dome (m), the wrist bent back a little (rad, fingers up) */
  poiseH: 0.05,
  cock: 0.2,
  /** the press: over this long, its speed a bell skewed late, touching the dome `touch` before "stop!" */
  hang: 0.04,
  strike: 0.2,
  touch: 0.06,
  /** on the dome: the wrist's lean as the weight goes in (rad), the palm's small rise after the latch (m), the fingers' give (rad) */
  lean: 0.05,
  recoil: 0.0012,
  trail: 0.06,
  /** the low-pass over the path (s each side): root, rotation, pose */
  smooth: [0.05, 0.06, 0.05] as [number, number, number],
  /** the operator's elbow (m from the e-stop: right along the board, up off the desk, down the desk toward him) while he
   *  lifts and while he presses: the forearm points back at it, the wrist bends to suit */
  elbowLift: [0.3, 0.1, 0.5] as [number, number, number],
  elbowPress: [0.26, 0.14, 0.44] as [number, number, number],
  /** the upper arm: the shoulder from the elbow (m: right along the board, up off the desk, toward him; pc-hand ArmRig) */
  shoulder: [0.04, 0.27, 0.12] as [number, number, number],
};
/** S8's camera: its direction in the desk's frame per aspect (right along the board, the desk's normal, down the desk
 *  toward the operator: low from the front-left, 30–40° over the desk so the strike's height reads), the aim between the e-stop (0)
 *  and its plate (1) lifted off the desk (m), the subject's size (m, w × h) per aspect, the share of the frame kept
 *  under it for the lyric, the lens, the slow push (share of the distance) and the aperture (mv-14 r3: it looked
 *  straight down, so the cocked hand and the strike read as a flat hand lying on the cap) */
const S8_CAM = {
  dir: [-0.5, 0.6, 0.62] as [number, number, number],
  dirP: [-0.5, 0.5, 0.7] as [number, number, number],
  plate: 0.5,
  up: 0.085,
  size: [0.9, 0.5] as [number, number],
  sizeP: [0.32, 0.56] as [number, number],
  plateP: 0.3,
  upP: 0.1,
  low: 0.05,
  lowP: 0.1,
  fov: 30,
  push: 0.05,
  aperture: 0.004,
};
/** shutter for the whips (S6, S7) and the drop's hit */
const SHUTTER_FAST = 0.3;
/** grade: the night (cool), the alarm's red wash, the drop's exposure (the white-hot core must keep its form) */
const NIGHT_GAIN: [number, number, number] = [0.95, 1.0, 1.06];
const DROP_EXPOSURE = 0.62;
/** the drop's bloom (D1–D3): the white core in a dark room blooms into a big soft halo; keep it a glow, not a fog */
const DROP_BLOOM = 0.14;
/** …and its halation (mv-14: 0.3 spread a large soft brown oval round the model that read as fog) */
const DROP_HALATION = 0.08;
/** …and its saturation (the graphite runs orange above the white bottom, not beige) */
const DROP_SATURATION = 1.15;

interface St {
  T: BuildTimes;
  set: PcSet;
  core: PcCore;
  timer: SplitTimer;
  sheet: SheetArt;
  plate: PlateArt;
  plateCv: HTMLCanvasElement;
  plateTex: THREE.CanvasTexture;
  page: THREE.Mesh;
  coreLight: THREE.PointLight;
  chips: DropChips;
  upLight: THREE.PointLight;
  hallGlow: THREE.SpotLight;
  boomLight: THREE.SpotLight;
  dust: DropDust;
  hand: OperatorHand;
  key: ShotLight;
  plates: Record<string, HTMLCanvasElement>;
  rodIn: number[];
  rodOrder: number[];
  rodOutT: Map<number, number>;
  lastSheet: string;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S0' | 'S1' | 'S2' | 'S3' | 'S4a' | 'S4b' | 'S5' | 'S6' | 'S7' | 'S8' | 'S8b' | 'S9' | 'S10' | 'S11' | 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5';
/** the black at the very end of the drop (s before the section leaves the screen; v3 opens on the dark room) */
const BLACK_HOLD = 0.7;
/** the drop's downbeats (with fallbacks a bar apart); [5] is where the black starts */
function downs(T: BuildTimes) {
  const d = T.downs;
  const bar = 2.2866;
  const out = [0, 1, 2, 3, 4].map((k) => d[k] ?? T.drop + 1.16 + k * bar);
  out.push(T.end - BLACK_HOLD);
  return out;
}
function shotAt(T: BuildTimes, ft: number): { s: ShotId; a: number; b: number } {
  const d = downs(T);
  const cuts: [ShotId, number][] = [
    ['S0', -1e9],
    ['S1', T.safety - 0.22],
    ['S2', T.stalling0 - 0.12],
    ['S3', T.failed0 - 0.12],
    ['S4a', T.so - 0.12],
    ['S4b', T.rules0 - 0.1],
    ['S5', T.power0 - 0.12],
    ['S6', T.climbing2 - 0.06],
    ['S7', T.climbing3 - 0.06],
    ['S8', T.press - 0.12],
    ['S8b', T.gaugeStop - 0.06],
    ['S9', T.rods0 - 0.12],
    ['S10', T.and - 0.12],
    ['S11', T.a - 0.12],
    ['D0', T.drop],
    ['D1', d[0]],
    ['D2', d[1]],
    ['D3', d[2]],
    ['D4', d[3]],
    ['D5', d[5]],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: i === 0 ? T.start : cuts[i][1], b: cuts[i + 1]?.[1] ?? T.end };
}
const isDrop = (s: ShotId) => s[0] === 'D';

/** …their launch, this far in front of the cut face (cm): the rods stand 2 cm proud of it */
const CHIP_FRONT = 4;
/** the graphite chips of the drop (DROP_CHIPS), in the core's group: update(t) is pure, from the hit's time */
class DropChips {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  constructor(parent: THREE.Object3D) {
    const C = DROP_CHIPS;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.7, 0.55), new THREE.MeshBasicMaterial({ color: '#ffffff' }), C.n);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(0, 0, 0));
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  /** t, the hit's time, the top of the core (model cm), its half width (cm); `gain` scales the whole shower */
  update(t: number, hit: number, x0: number, y0: number, z0: number, halfW: number, gain: number) {
    const C = DROP_CHIPS;
    const rnd = (i: number, k: number) => {
      const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    let any = false;
    for (let i = 0; i < C.n; i++) {
      const born = hit + C.from + (C.to - C.from) * Math.pow(rnd(i, 1), 1.4);
      const life = C.life[0] + (C.life[1] - C.life[0]) * rnd(i, 2);
      const u = (t - born) / life;
      if (u <= 0 || u >= 1 || gain <= 0) {
        this.m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.m);
        continue;
      }
      any = true;
      const a = t - born;
      const dir = (rnd(i, 3) - 0.5) * 2;
      const vx = dir * (C.side[0] + (C.side[1] - C.side[0]) * rnd(i, 4));
      const vy = C.up[0] + (C.up[1] - C.up[0]) * rnd(i, 5);
      // out of the open top and forward, clear of the plate (over the half disc behind the cut face) and the rods
      const vz = 20 + 90 * rnd(i, 6);
      this.p.set(x0 + dir * halfW * rnd(i, 7) + vx * a, y0 + vy * a - 0.5 * C.gravity * a * a, z0 + CHIP_FRONT + vz * a);
      this.e.set(rnd(i, 8) * 6 + a * (2 + 6 * rnd(i, 9)), rnd(i, 10) * 6 + a * 4, rnd(i, 11) * 6);
      this.q.setFromEuler(this.e);
      const sz = C.size[0] + (C.size[1] - C.size[0]) * rnd(i, 12) ** 2;
      this.s.setScalar(sz);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
      // white-orange when thrown, burning down through red to nothing
      const k = (1 - u) * (1 - u);
      this.c.setRGB(1, 0.2 + 0.32 * k, 0.02 + 0.1 * k * k).multiplyScalar(C.hot * k * gain);
      this.mesh.setColorAt(i, this.c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = any;
  }
}

/** BOOM.dust: ash in the air over the core after the hit (world m; one draw call; a pure function of the time since the hit) */
class DropDust {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(parent: THREE.Object3D) {
    const D = BOOM.dust;
    const seed = new Float32Array(D.n * 4);
    const rnd = (i: number, k: number) => {
      const v = Math.sin(i * 12.9898 + k * 78.233 + 3.1) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = 0; i < D.n; i++) for (let k = 0; k < 4; k++) seed[i * 4 + k] = rnd(i, k);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D.n * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const f = (x: number) => x.toFixed(4);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: -1 }, uTop: { value: new THREE.Vector3() }, uGain: { value: 0 }, uPx: { value: 1 }, uCol: { value: new THREE.Color(PC.heat).lerp(new THREE.Color(PC.heatWhite), 0.35) } },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uT, uGain, uPx;
        uniform vec3 uTop;
        varying float vA;
        void main(){
          float born = mix(${f(D.from)}, ${f(D.to)}, pow(aSeed.x, 1.3));
          float life = mix(${f(D.life[0])}, ${f(D.life[1])}, aSeed.y);
          float a = uT - born;
          float u = a / life;
          vA = 0.0;
          gl_PointSize = 1.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          if (u <= 0.0 || u >= 1.0 || uGain <= 0.0) return;
          float ang = aSeed.w * 6.2832;
          float rad = ${f(D.spread)} * sqrt(fract(aSeed.x * 7.13 + aSeed.y * 3.71)) * (1.0 - exp(-a * 1.4));
          float up = mix(${f(D.up[0])}, ${f(D.up[1])}, aSeed.z) * (1.0 - exp(-a * 2.2));
          float fall = mix(${f(D.fall[0])}, ${f(D.fall[1])}, fract(aSeed.z * 5.3 + 0.17)) * a;
          vec3 p = uTop + vec3(cos(ang) * rad, up - fall, sin(ang) * rad * 0.8 + 0.12 * (1.0 - exp(-a)));
          p.x += 0.03 * sin(a * 0.9 + aSeed.w * 20.0);
          p.z += 0.03 * cos(a * 0.7 + aSeed.x * 20.0);
          float d = distance(p, uTop);
          vA = uGain * smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.7, 1.0, u)) / (1.0 + d * d / ${f(D.reach * D.reach)});
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPx * mix(${f(D.size[0])}, ${f(D.size[1])}, fract(aSeed.w * 9.1 + 0.3)) / max(0.3, -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol;
        varying float vA;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float r = dot(q, q) * 4.0;
          if (r > 1.0) discard;
          gl_FragColor = vec4(uCol * vA * (1.0 - r) * (1.0 - r), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    parent.add(this.points);
  }
  /** `since` s after the hit, the core's top (world), `gain` 0..1, the frame's height in px */
  update(since: number, top: THREE.Vector3, gain: number, H: number) {
    const on = BOOM.on && gain > 0 && since > BOOM.dust.from;
    this.points.visible = on;
    if (!on) return;
    const U = this.mat.uniforms;
    U.uT.value = since;
    (U.uTop.value as THREE.Vector3).copy(top);
    U.uGain.value = gain * BOOM.dust.gain;
    U.uPx.value = H / 1080;
  }
}

// ---------------------------------------------------------------- the night's state (pure functions of t)
/** the reaction's strength (pc-core `power`: 1 = normal running, 3+ reads white): stalling, nudged up by the pulled
 *  rods, the climb, the creep after the stop, the tips at the bottom, then the runaway (the drop's white is whiteHot) */
function powerAt(T: BuildTimes, t: number) {
  let p = 0.3;
  p += 0.2 * minJerk(seg(t, T.pull, T.eight));
  p += 0.55 * easeIO(seg(t, T.power0, T.climbing3End), 2, 1.2);
  p += 0.1 * seg(t, T.climbing3End, T.and);
  p += 0.15 * easeIO(seg(t, T.first - 0.6, T.hottestEnd), 2, 2);
  p += 0.1 * seg(t, T.hottestEnd, T.drop);
  p += DROP_POWER * seg(t, T.drop, T.drop + 3);
  return p;
}
/** the strip-chart pen 0..1 across the paper (LOW → HIGH): a log scale of power, pinned at the top by the last
 *  "climbing", with a pen's tremble */
function chartAt(T: BuildTimes, t: number) {
  const p = powerAt(T, t);
  const v = 0.12 + 0.84 * Math.log(p / 0.3) / Math.log(1.05 / 0.3);
  return Math.min(0.96, Math.max(0.04, v + noise1(t * 7, 3) * 0.006 + noise1(t * 23, 5) * 0.003));
}
/** the guard's flight after the fingers let go: a hinged lid (rad/s² of gravity's pull per cos of its angle: a light
 *  lid on a stiff hinge), its swing to its stop (rad), the bounce off the stop (share of the speed kept), the hinge's
 *  friction (1/s) */
const GUARD = { g: 22, swing: 1.9, bounce: 0.18, friction: 1.2 };
/** the guarded EMERGENCY STOP's guard 0..1: the fingers take its lip just after "Press" and flick it up, quickening; let
 *  go at speed, it rises on slowing (its weight pulls it back), tips past upright, falls open onto its stop and settles.
 *  A pure function of t (the flight integrated from the release every call; 1 ms steps) */
function guardAt(T: BuildTimes, t: number) {
  const E = ESTOP_HAND;
  const t0 = T.press + E.reachLand, t1 = t0 + E.liftDur;
  if (t < t0) return 0;
  if (t < t1) {
    const u = (t - t0) / E.liftDur;
    return E.liftTo * u * u;
  }
  const G = GUARD;
  let a = E.liftTo * G.swing, w = (2 * E.liftTo * G.swing) / E.liftDur;
  const dt = 0.001;
  for (let k = Math.round((t - t1) / dt); k > 0; k--) {
    w += (-G.g * Math.cos(a) - G.friction * w) * dt;
    a += w * dt;
    if (a > G.swing) {
      a = G.swing;
      w = -Math.abs(w) * G.bounce;
    }
  }
  return a / G.swing;
}
/** the red cap pushed in 0..1: from the heel's touch, decelerating as it bottoms out on "stop!" (latched after) */
function capPressAt(T: BuildTimes, t: number) {
  const u = seg(t, T.stop - ESTOP_HAND.touch, T.stop);
  return 1 - (1 - u) * (1 - u);
}
/** face-rod insertion (pc-core `rods`): pulled out across "So they pull out brake rods…", then the scram */
function rodsAt(T: BuildTimes, t: number, i: number) {
  const pullT0 = T.pull + i * 0.5;
  const out = minJerk(seg(t, pullT0, pullT0 + 1.4));
  const before = RODS_BEFORE[i] ?? 0.5;
  let u = before + (RODS_AFTER - before) * out;
  if (t > T.stop) u = Math.min(RODS_STUCK, RODS_AFTER + (1 - RODS_AFTER) * ((t - T.stop) / ROD_MODEL_TRAVEL));
  return u;
}
/** RODS IN on the rod board's counter: rolls down through 15 on "fifteen" and stops at 8 on "eight" */
/** "They leave eight.": the RODS IN counter came to rest on 8 about ten frames before the word (the one ease from 15
 *  ran out at "leave"). Now it runs down to 9 by `nine` s after "leave" and turns onto 8 on "eight": the last turn
 *  starts `lead` s before the word and lands `land` s after it starts (sweep 10 round 4; `&fix11=0` = before) */
const EIGHT_ON_EIGHT = { on: flag10('fix11'), nine: 0.1, lead: 0.05, land: 0.13 };
function countAt(T: BuildTimes, t: number) {
  if (t < T.pull) return RODS_FROM;
  if (t < T.fifteen) return RODS_FROM + (15 - RODS_FROM) * easeIO(seg(t, T.pull, T.fifteen), 1.6, 1.2);
  if (!EIGHT_ON_EIGHT.on) return 15 - 7 * easeIO(seg(t, T.fifteen, T.eight), 1.2, 2.2);
  // EIGHT_ON_EIGHT: down to 9 by "leave", and the last wheel turn onto 8 on the word "eight"
  return 15 - 6 * easeIO(seg(t, T.fifteen, T.leave + EIGHT_ON_EIGHT.nine), 1.2, 2.2) - easeIO(seg(t, T.eight - EIGHT_ON_EIGHT.lead, T.eight + EIGHT_ON_EIGHT.land), 1.6, 1.6);
}

/** the upper plate through the drop (pc-core `plate`, cm and rad), on the downbeats: it lifts on the LIFT shot (dA →
 *  dB), is thrown up and turns over in the OVER shot (dB → dC), then falls back in the hall shot and lands upside down
 *  on the tops of the rods that stuck, askew, with a small bounce */
function lidAt(t: number, dA: number, dB: number, dC: number) {
  const L = LID_LANDED;
  const rise = 20 * easeIO(seg(t, dA + 0.1, dB), 1.6, 1.4) + (LID_APEX - 20) * easeIO(seg(t, dB, dC), 1.1, 2.2);
  const turn = Math.PI * easeIO(seg(t, dB - 0.1, dC + 0.05), 2, 2.2);
  const roll = 0.18 * easeIO(seg(t, dB, dC), 2, 2);
  if (t < dC + 0.05) return { lift: rise, tilt: turn, roll };
  const land = dC + LID_LAND;
  const f = seg(t, dC + 0.05, land);
  const bounce = t > land ? 2.2 * Math.max(0, springKick(t, land, 5, 0.45)) : 0;
  return {
    lift: LID_APEX + (L.lift - LID_APEX) * f * f + bounce,
    tilt: Math.PI + (L.tilt - Math.PI) * easeIO(f, 1.5, 1.5),
    roll: 0.18 + (L.roll - 0.18) * easeIO(f, 1.5, 1.5),
  };
}

// ---------------------------------------------------------------- camera helpers
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** a camera fitting a w × h subject at `target` from direction `dir` (fov vertical), with the subject nudged up by
 *  `low` of the frame height (room for the lyric band; negative = down) */
function fit(target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, fov: number, aspect: number, low = 0) {
  const tv = Math.tan((fov * Math.PI) / 360);
  const d = Math.max(h / 2 / tv, w / 2 / (tv * aspect));
  const D = dir.clone().normalize();
  const right = new THREE.Vector3().crossVectors(D.clone().negate(), V(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, D.clone().negate()).normalize();
  const shift = up.multiplyScalar(-low * d * tv * 2);
  return { pos: target.clone().addScaledVector(D, d).add(shift), target: target.clone().add(shift), d };
}
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);
/** the shot's subject (board x) for the tube pool */
const SUBJECT_X: Partial<Record<ShotId, number>> = { S0: 0, S1: -1.35, S3: -1.35, S4a: -2.7, S4b: -2.3, S5: -4.05, S6: 1.35, S8: 0, S8b: -0.45, S9: 4.05, S11: 0.7, D0: -0.45, S2: 4.4, S10: 4.4, D1: 4.4, D2: 4.4, D3: 4.4 };

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    await buildFonts();
    const T = buildTimes(ctx);
    const cin = ctx.cin;
    const set = await buildSet(ctx);
    const room = set.room;
    // THE GAUGE that night (my instance; B's schedule ends its hook spans at the build's start and powers it
    // off at the v3 start)
    const g = set.gauge;
    const G = GAUGE_NIGHT;
    g.set(T.start - 0.4, G.stall);
    g.lamp('safe', T.start - 0.4, T.climbing2);
    g.count(T.pull, T.eight, G.stall, 10000);
    g.count(T.power0, T.climbing3End, 10000, G.climbTo, (u) => u * u);
    g.hum(T.power0, T.drop, 5);
    g.count(T.stop, T.first, G.climbTo, G.stopTo);
    g.count(T.first, T.drop - 0.05, G.stopTo, G.dropFrom);
    g.slam(T.drop, G.slamTo, 0.08);
    g.lamp('gone', T.drop, Infinity);
    // the core on its stand in the hall
    const core = await PcCore.create(cin, { stand: CORE_AT.stand });
    core.group.position.set(CORE_AT.x, CORE_AT.y, CORE_AT.z);
    core.group.scale.setScalar(CORE_AT.scale);
    ctx.group.add(core.group);
    room.adopt(core.group);
    // the core's own light on the room (its heat; white-hot in the drop) and an uplight from the open core onto the
    // lid as it lifts and turns over
    // both reach only a couple of metres: the white core lights the model's steel, the plinth, the desk and the floor
    // in front of it and the lid over it, not the board behind or the ceiling
    const coreLight = new THREE.PointLight(PC.heat, 0, CORE_REACH, 1.6);
    const upLight = new THREE.PointLight(PC.heatWhite, 0, UP_REACH, 1.6);
    ctx.group.add(coreLight, upLight);
    // D4's burning glow over the hall (HALL_GLOW): in the scene from the start (castShadow fixed, so no recompiles),
    // its shadow map drawn only while it shines
    const hallGlow = new THREE.SpotLight(PC.heat, 0, HALL_GLOW.reach, HALL_GLOW.angle, HALL_GLOW.penumbra, 2);
    hallGlow.castShadow = true;
    hallGlow.shadow.mapSize.set(2048, 2048);
    hallGlow.shadow.camera.near = 0.05;
    hallGlow.shadow.bias = -0.0005;
    hallGlow.shadow.normalBias = 0.01;
    hallGlow.shadow.radius = 4;
    ctx.group.add(hallGlow, hallGlow.target);
    // BOOM.room: the core's light on the room behind it (no shadows: the model's own lights are the key and the uplight)
    const boomLight = new THREE.SpotLight(PC.heat, 0, BOOM.room.reach, BOOM.room.angle, BOOM.room.penumbra, 2);
    ctx.group.add(boomLight, boomLight.target);
    const dust = new DropDust(ctx.group);
    // the operator's hand for the emergency stop
    const hand = await OperatorHand.create(cin);
    ctx.group.add(hand.group);
    // the split timer in its slot
    const timer = new SplitTimer(cin.envMap, room.materials);
    room.slots.timer.add(timer.group);
    room.adopt(timer.group);
    room.adopt(hand.group, { shadows: true });
    // the test sheet, and the manual's fold-out plate lying loose on the desk
    const sheet = new SheetArt();
    const plate = new PlateArt();
    const [plateCv] = mkCanvas(PLATE.W, PLATE.H);
    const plateTex = canvasTex(plateCv);
    const pw = PLATE_W, ph = (PLATE_W * PLATE.H) / PLATE.W;
    const pageGeo = new THREE.PlaneGeometry(pw, ph, 36, 24);
    const pa = pageGeo.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k) / pw + 0.5;
      // the fold-out's creases (thirds) leave a faint ridge; the free edge lifts a little
      const crease = Math.exp(-Math.pow((x - 1 / 3) * 40, 2)) + Math.exp(-Math.pow((x - 2 / 3) * 40, 2));
      pa.setZ(k, 0.0025 * crease + 0.004 * Math.pow(x, 3));
    }
    pageGeo.computeVertexNormals();
    const page = new THREE.Mesh(pageGeo, new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.92, envMap: cin.envMap, envMapIntensity: 0.05 }));
    const deskN = room.deskNormal();
    page.position.copy(room.deskPoint(PLATE_ON_DESK.x, PLATE_ON_DESK.s, 0.003));
    const upSlope = V(0, ROOM.board.faceY0 - ROOM.board.deskFrontY, -ROOM.board.deskFrontZ).normalize();
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(upSlope, deskN).normalize(), upSlope, deskN);
    page.quaternion.setFromRotationMatrix(m);
    page.rotateZ(PLATE_ON_DESK.rot);
    ctx.group.add(page);
    room.adopt(page);
    // museum placards (HUD, on leader lines to the core)
    const plates: Record<string, HTMLCanvasElement> = {
      xenon: placard(BUILD.stall.xenon, { id: 'pc/build/pl-xenon', num: '1', w: 1100, h: 150 }),
      bottom: placard(BUILD.stall.bottom, { id: 'pc/build/pl-bottom', num: '2', w: 900, h: 150 }),
      clogged: placard(BUILD.stall.clogged, { id: 'pc/build/pl-clogged', w: 1240, h: 150 }),
      allFour: placard(BUILD.chart.allFour, { id: 'pc/build/pl-allfour', w: 1100, h: 160, ink: PC.manualRed }),
      dial: placard(BUILD.rods.key, { id: 'pc/build/pl-dial', w: 900, h: 150 }),
    };
    // the rod board: which rods are in when the night starts, the order they're pulled, and when each goes
    const n = room.rodCount;
    const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a * 7.13 + 1) - hash(b * 7.13 + 1));
    const rodIn = idx.slice(0, RODS_FROM);
    const rodOrder = rodIn.slice().sort((a, b) => hash(a * 3.7 + 9) - hash(b * 3.7 + 9));
    const rodOutT = new Map<number, number>();
    rodOrder.forEach((r, k) => {
      if (k >= RODS_FROM - 8) return;
      let lo = T.pull, hi = T.eight;
      const target = RODS_FROM - k - 0.5;
      for (let it = 0; it < 24; it++) {
        const mid = (lo + hi) / 2;
        if (countAt(T, mid) > target) lo = mid;
        else hi = mid;
      }
      rodOutT.set(r, lo);
    });
    const key = new ShotLight(ctx.group);
    const chips = new DropChips(core.group);
    ST.set(ctx, { T, set, core, timer, sheet, plate, plateCv, plateTex, page, coreLight, upLight, hallGlow, boomLight, dust, hand, key, plates, rodIn, rodOrder, rodOutT, chips, lastSheet: '' });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const shot = shotAt(T, t).s;
    const room = st.set.room;
    st.set.manual.prepare?.(t);
    if (shot === 'S1' || shot === 'S3' || shot === 'S0') {
      const strikes = clamp01((t - T.failed) / 0.24) + clamp01((t - T.three) / 0.24) + clamp01((t - T.times) / 0.26);
      const stamp = clamp01((t - (T.fourth - 0.08)) / 0.08);
      const key = `${strikes.toFixed(3)}:${stamp.toFixed(3)}`;
      if (key !== st.lastSheet) {
        st.lastSheet = key;
        room.clipboard.draw((c, w, h) => {
          c.scale(w / SHEET.W, h / SHEET.H);
          st.sheet.draw(c, { strikes, stamp });
        });
      }
    }
    if (shot === 'S5' || shot === 'S7' || shot === 'S4b' || shot === 'S6') {
      const rows = (ROOM.chart as { penRows?: number[] }).penRows ?? [ROOM.chart.penRow, ROOM.chart.penRow];
      room.chart.draw((c, w, h) => chartDraw(c, w, h, { now: t, value: (tt) => chartAt(T, tt), feed: CHART_FEED, penRow: rows[0], pen2Row: rows[1], chartH: ROOM.chart.h, pen2: PEN2, inks: [INK_POWER, INK_IDLE] }));
    }
    if (shot === 'S11') {
      const pedal = easeIO(seg(t, T.brake - 0.05, T.hits), 1.5, 2.5);
      const needle = 0.1 + 0.3 * pedal + 0.66 * springStep(t, T.gas - 0.04, 2.6, 0.32);
      st.plate.draw(st.plateCv.getContext('2d')!, { pedal, needle });
      st.plateTex.needsUpdate = true;
    }
  },

  update(ctx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, core, timer } = st;
    const room = st.set.room;
    const cin = ctx.cin;
    const t = sub.t;
    const sh = shotAt(T, sub.frameT);
    const [D0, D1, D2, D3, , D5] = downs(T);
    const kickP = ctx.clock.audio.pulse(ctx.clock.audio.kick, t, 0.09);

    // ---- the room
    const alarmOn = seg(t, T.power0 + 0.2, T.climbing2);
    const beacon = Math.pow(Math.max(0, Math.cos(t * Math.PI * 2 * 1.1)), 3);
    // D4: the tubes go out down the hall, nearest the core first
    const failT = (i: number) => {
      const tb = ROOM.tubes[i];
      const order = Math.abs(tb.x - CORE_AT.x) / 12 + hash(i * 1.7) * 0.06 + (tb.row ? 0.03 : 0);
      return D3 + 0.3 + Math.min(1, order) * (D5 - D3 - 0.9);
    };
    const tubeFail = (i: number) => {
      const tf = failT(i);
      if (t < tf - 0.4) return 1;
      if (t > tf) return 0;
      return hash(Math.floor(t * 26) + i * 13) > 0.45 ? 0.9 : 0.05;
    };
    const subjX = SUBJECT_X[sh.s];
    const pool = (i: number) => {
      const tb = ROOM.tubes[i];
      if (subjX === undefined) return tb.row === 0 ? (tb.col % 2 === 0 ? 0.85 : 0.2) : tb.col % 3 === 0 ? 0.5 : 0.05; // wide: a night pattern
      const dx = Math.abs(tb.x - subjX);
      if (tb.row === 1) return dx < 1.2 ? POOL.back : POOL.far;
      return dx < 1.0 ? POOL.near : dx < 2.4 ? POOL.mid : POOL.far;
    };
    // D4: every tube in the hall back on (dim, on the sagging supply), so you can watch them go out one by one
    const tubes = (i: number) => (t > D3 ? tubeFail(i) : pool(i));
    // after the hit the supply browns out: the tubes sag (deepest while the core is the key, D1–D3), dipping on the
    // kicks; in D4 what's left of them comes back up a little and then fails tube by tube
    const sag = t > D3 ? LIGHTS_HALL : LIGHTS_DROP;
    // D4 opens on the supply catching again: the tubes sag once and come back (HALL_CATCH), then dip when the lid
    // lands (LID_DIP)
    const su = t - D3;
    const cu = seg(su, HALL_CATCH.from, HALL_CATCH.to);
    const stutter = t > D3 ? 1 - HALL_CATCH.depth * Math.sin(Math.PI * cu) ** 2 : 1;
    const ld = t - D3 - LID_LAND;
    const landDip = ld > 0 ? 1 - LID_DIP.depth * minJerk(clamp01(ld / LID_DIP.attack)) * Math.exp(-Math.max(0, ld - LID_DIP.attack) / LID_DIP.decay) : 1;
    const brown = t > T.drop ? (sag + (1 - sag) * Math.exp(-(t - T.drop) / 0.5)) * (1 - 0.5 * kickP) * stutter * landDip : 1;
    const lights = t >= D5 ? 0 : (LIGHTS_NIGHT + (LIGHTS_ALARM - LIGHTS_NIGHT) * alarmOn) * brown;
    const dead = (i: number) => (t > D3 ? (tubeFail(i % ROOM.tubes.length) > 0.5 ? 1 : 0) : 1);
    const needles = (i: number) => {
      const idle = 0.3 + 0.25 * hash(i * 3.1);
      let v = idle + (0.98 - idle) * minJerk(seg(t, T.power0 + hash(i) * 1.2, T.climbing3End + hash(i + 4) * 0.4));
      v += 0.015 * noise1(t * 9 + i, i);
      return t >= D5 ? 0 : Math.min(1.02, v) * dead(i);
    };
    const lamps = (i: number) => {
      if (t >= D5) return 0;
      const idle = hash(i * 5.3) > 0.7 ? 1 : 0;
      if (t < T.power0) return idle;
      const blink = hash(Math.floor(t * (5 + (i % 3))) * 1.3 + i * 7.1) > 0.4 ? 1.5 : 0.12;
      return (alarmOn * blink + (1 - alarmOn) * idle) * dead(i) * (t > T.drop + 0.4 ? 0.5 : 1);
    };
    const curse = (k: number) => {
      if (t >= D5 - 0.3) return 0;
      const base = 1 + 0.3 * alarmOn * beacon;
      const on = t > T.climbing2 + k * 0.07 ? 1.6 + 1.2 * springKick(t, T.climbing2 + k * 0.07, 5, 0.4) : 0;
      return (base + on) * (t > D3 + 2.2 ? 0.4 : t > T.drop + 0.4 ? 0.65 : 1);
    };
    const rodOut = (i: number) => {
      const back = t > T.stop ? clamp01((t - T.stop) / ROD_TRAVEL) : 0;
      if (st.rodIn.indexOf(i) < 0) return 1 - back; // out all night; back in on the scram
      const tk = st.rodOutT.get(i);
      if (tk === undefined) return 0; // one of the 8 that stay
      return springStep(t, tk, 4, 0.45) * (1 - back);
    };
    const press = capPressAt(T, t);
    // after the hit the board's own lights brown out with the tubes (the white core is the light now): the alarm
    // beacons dimmer, the annunciator band and the curse sign low, so the hall behind the core reads dark, not busy
    const afterHit = t > T.drop + 0.4;
    const rs: RoomState = {
      lights,
      tubes,
      alarm: t >= D5 ? 0 : alarmOn * (0.3 + 0.9 * beacon) * (afterHit ? ALARM_DROP : 1) * (t > D3 + 2 ? 0.6 : 1),
      annunciator: t >= D5 ? 0 : afterHit ? (i: number) => (hash(i * 2.9 + 1) > 0.82 ? 0.25 : 0.02) * dead(i) : undefined,
      needles: t > T.power0 - 0.1 ? needles : undefined,
      lamps: t > T.power0 - 0.1 ? lamps : undefined,
      reactor: { lamps: curse, power: t >= D5 ? 0 : 1 },
      curseSign: sh.s === 'S6' ? 0.4 + 0.6 * clamp01((t - T.climbing2) / 0.15) : t >= D5 ? 0 : afterHit ? 0.05 : 0.25,
      ai: { slide: 1 },
      rods: { out: rodOut, counter: countAt(T, t), rule: seg(t, T.rules0 - 0.6, T.rules0 + 0.2), ruleGlow: t > T.fifteenEnd ? 0.75 + 0.25 * Math.sin(t * 12) : 0 },
      estop: { guard: guardAt(T, t), press, lit: t > T.stop && t < D5 && sh.s !== 'S8' ? 1 : 0 },
      chart: { pens: [chartAt(T, t), PEN2], scroll: t * CHART_FEED, light: 0.25, inks: [INK_POWER, INK_IDLE] },
      gaugeLight: t >= D5 ? 0 : 1,
      crt: { power: t >= D5 ? 0 : 1 },
      clock: 1 + 23 / 60 + (40 + (t - T.stop)) / 3600,
      // pc-a's room light (matches the intro and v1): reflections from a probe of this hall (they dim with the tubes)
      // and the ceiling lit round each fixture by its own tubes (they fail with them in the drop)
      roomEnv: ROOM_ENV,
      ceilingGlow: CEILING_GLOW,
    } as RoomState;
    st.set.update(t, rs);
    poseHand(st, T, t, sh.s === 'S8');
    // the fold-out is only drawn in its own shot: anywhere else it lay on the desk as a blank black sheet (S8: right of the e-stop, under the arm)
    st.page.visible = sh.s === 'S11';

    // ---- the core
    // the hall (D4): the core cools to a burning orange from the cut (HALL_COOL)
    const cool = t >= D3 ? minJerk(seg(t, D3, D3 + HALL_COOL.dur)) : 0;
    const power = powerAt(T, t) * (1 - HALL_COOL.power * cool);
    const rods = [0, 1, 2, 3, 4].map((i) => rodsAt(T, t, i));
    const nf = CORE.fuel.length;
    const boilT = (k: number) => D0 + 0.2 + k * 0.14;
    const white = easeIO(seg(t, D0 - 0.2, D0 + 2.0), 1.4, 2);
    const cs: Partial<CoreState> = {
      power,
      bias: t < T.drop ? -1 + 0.25 * seg(t, T.power0, T.climbing3End) : -0.75 * (1 - seg(t, D0, D0 + 1.2)),
      glow: t < T.drop ? STALL_GLOW + (0.95 - STALL_GLOW) * seg(t, T.pull, T.power0) : 1.2 + (DROP_GLOW - 1.2) * seg(t, T.drop, D0 + 0.6),
      whiteHot: t < D3 ? white : white * (1 - HALL_COOL.white * cool),
      water: Array.from({ length: nf }, (_, k) => 1 - easeIO(seg(t, boilT(k), boilT(k) + 1.6), 2, 1.5)),
      boil: Math.max(0.15 * seg(t, T.power0, T.climbing3End), 0.55 * seg(t, T.first, T.hottestEnd), seg(t, T.drop, D0)),
      rods,
      rodsBack: rods.reduce((a, b) => a + b, 0) / rods.length,
      flare: t < T.stop ? STALL_FLARE : 1 + 0.5 * seg(t, T.first - 0.3, T.hottestEnd),
      xenon: 1 - 0.82 * minJerk(seg(t, T.power0, T.climbing3End + 0.5)),
      plate: lidAt(t, D1, D2, D3),
      pop: easeIO(seg(t, D1 - 0.1, D1 + 1.3), 1.2, 2),
      steam:
        t < D1
          ? Math.max(0.2 * seg(t, T.first, T.hottestEnd), DROP_STEAM.flash * easeIO(seg(t, D0 + 0.5, D1), 1.4, 1.4))
          : DROP_STEAM.flash + (DROP_STEAM.over - DROP_STEAM.flash) * seg(t, D2 - 0.4, D2 + 0.6) + (DROP_STEAM.hall - DROP_STEAM.over) * seg(t, D3, D3 + 1.5) +
            0.3 * Math.exp(-Math.max(0, t - (D3 + LID_LAND)) / 0.5) * (t > D3 + LID_LAND ? 1 : 0),
      // the model trembles as it tears itself apart (the camera holds still: mv-14 took its handheld shake out)
      shake: t < T.drop ? 0.04 * seg(t, T.hottest, T.drop) : (DROP_TREMBLE[0] + DROP_TREMBLE[1] * kickP) * (1 - 0.6 * seg(t, D3, D5)),
      sparks: (t < T.drop ? 0.7 + 0.5 * seg(t, T.power0, T.hottestEnd) : DROP_SPARKS_HIT + (DROP_SPARKS - DROP_SPARKS_HIT) * seg(t, D0, D1)) * (1 - HALL_COOL.sparks * cool),
      glass: t < T.drop ? 1 : 0,
      frame: t < T.drop ? 1 : 0,
      // the blast scorches the lid as it tears off (pc-core SCORCH: a heavy dark silhouette, its edge glowing)
      scorch: easeIO(seg(t, D1, D2 + 0.3), 1.4, 1.4),
      // sweep 10 round 11 (pc-core BLAST11, `&pcblast11=0` = before): the smoke lit from below, the lid's lower edge glowing; D1-D3 only, from cut to cut
      blast11: sh.s === 'D1' || sh.s === 'D2' || sh.s === 'D3' ? 1 : 0,
      lit: t >= D3 ? 1 - seg(t, D3, D3 + 1.5) : 1,
    };
    core.pose(t, cs);
    core.standShade(t >= T.drop ? DROP_STAND : 1);
    // the graphite thrown out of the open top (the camera's on it from the hit to the hall)
    const topA = core.anchor('top');
    st.chips.update(t, D0, topA.x, topA.y + CORE.H * 0.15, topA.z, CORE.R * 0.8, sh.s === 'D1' || sh.s === 'D2' || sh.s === 'D3' || sh.s === 'D4' ? 1 - HALL_COOL.sparks * cool : 0);
    const cl = st.coreLight;
    cl.position.copy(core.group.localToWorld(core.anchor('bottom').clone())).add(V(0, 0.15, CORE_KEY_OFF));
    const hot = cs.whiteHot ?? 0;
    cl.color.set(PC.heat).lerp(new THREE.Color(PC.heatWhite), hot);
    // after the hit the core is the room's key light (the tubes have browned out): warm white, throbbing on the kicks
    const fade = t >= D5 ? 0 : t > D3 ? 1 - 0.75 * seg(t, D3, D5) : 1;
    cl.intensity = fade * (0.25 * Math.min(3, power) + CORE_KEY * hot) * (1 + 0.35 * kickP * hot);
    const ul = st.upLight;
    ul.position.copy(core.group.localToWorld(core.anchor('plate').clone())).add(V(0, 0.02, 0.08));
    ul.intensity = fade * UP_KEY * hot * seg(t, D1 - 0.3, D1 + 0.5) * (1 + 0.3 * kickP);
    // BOOM: the core lights the room behind it (D0's hit to the cut to the hall), and ash hangs in its light and settles
    {
      const R = BOOM.room;
      const cw = core.group.localToWorld(core.anchor('center').clone());
      const bl = st.boomLight;
      bl.position.copy(cw).add(V(...R.from));
      bl.target.position.copy(cw).add(V(...R.aim));
      bl.target.updateMatrixWorld();
      bl.color.set(PC.heat).lerp(new THREE.Color(PC.heatWhite), R.white * hot);
      const up = easeIO(seg(t, D0 + R.rise[0], D0 + R.rise[1]), 1.4, 1.4);
      bl.intensity = BOOM.on && t < D3 ? R.cd * hot * up * (1 - R.breath * (0.5 + 0.5 * noise1(t * R.breathHz * 2, 11))) : 0;
      const topW = core.group.localToWorld(core.anchor('top').clone());
      st.dust.update(t - D0, topW, t >= D5 ? 0 : fade * (0.35 + 0.65 * hot), ctx.cin.H);
    }
    // D4: the burning core lights the hall round it (HALL_GLOW), rising as it cools; dark with everything at D5
    const glow = t >= D3 && t < D5 ? cool * (1 - HALL_GLOW.breath * (0.5 + 0.5 * noise1(t * HALL_GLOW.breathHz * 2, 7))) : 0;
    const cc = core.group.localToWorld(core.anchor('center').clone());
    const hg = st.hallGlow;
    hg.position.copy(cc).add(V(...HALL_GLOW.from));
    hg.target.position.copy(cc).add(V(...HALL_GLOW.aim));
    hg.target.updateMatrixWorld();
    hg.color.set(PC.heat).lerp(new THREE.Color(PC.heatWhite), Math.max(HALL_GLOW.amber, hot));
    hg.intensity = HALL_GLOW.cd * glow;
    hg.shadow.camera.far = HALL_GLOW.reach;
    hg.shadow.autoUpdate = glow > 0 || hg.shadow.map === null;

    timer.pose(t - T.stop);

    // the shot's own pool of light on its subject (on the same supply as the tubes)
    const SL = SHOT_LIGHT[sh.s];
    if (SL) {
      const subj: Partial<Record<ShotId, () => THREE.Vector3>> = {
        S0: () => room.anchor('clock'),
        S1: () => room.anchor('clipboard'),
        S3: () => room.anchor('clipboard'),
        S4a: () => room.anchor('rods'),
        S4b: () => lerpV(room.anchor('rodsCounter'), room.anchor('rodsRule'), 0.5),
        S5: () => room.anchor('chart'),
        S6: () => room.anchor('curses'),
        S8: () => room.anchor('estop'),
        S9: () => room.anchor('timer'),
        S11: () => st.page.position.clone(),
      };
      st.key.set(subj[sh.s]!(), SL.lux * (lights / LIGHTS_NIGHT), { angle: SL.angle });
    } else if (sh.s === 'S10' || sh.s === 'S2') {
      core.group.updateMatrixWorld(true);
      const c = core.anchor('center');
      const from = core.group.localToWorld(c.clone().add(V(TIPS_KEY.from[0], TIPS_KEY.from[1], TIPS_KEY.from[2])));
      const lux = TIPS_KEY.lux * (sh.s === 'S2' && STALL_ONE.on ? STALL_ONE.lux : 1);
      st.key.set(core.group.localToWorld(c.clone()), lux * (lights / LIGHTS_NIGHT), { from, angle: TIPS_KEY.angle, penumbra: TIPS_KEY.penumbra });
    } else st.key.off();

    // ---- camera
    const A = cin.aspect;
    const P = cin.portrait;
    const u = clamp01((sub.t - sh.a) / Math.max(0.01, sh.b - sh.a));
    let pos = V(0, 1.7, 3), tgt = V(0, 1.6, 0), fov = 32, aperture = 0.004, roll = 0;
    const deskN = room.deskNormal();
    const upSlope = V(0, ROOM.board.faceY0 - ROOM.board.deskFrontY, -ROOM.board.deskFrontZ).normalize();
    const coreW = (p: THREE.Vector3) => core.group.localToWorld(p.clone());
    const coreView = (name: Parameters<PcCore['view']>[0], i?: number) => {
      const v = core.view(name, A, i);
      return { pos: coreW(v.pos), target: coreW(v.target), fov: v.fov };
    };
    /** in 9:16 lift the subject by `k` of the frame (the core's brass label then clears the lyric band) */
    const raise = (v: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, k: number) => {
      if (!k) return v;
      const d = v.pos.distanceTo(v.target);
      const sh = V(0, -k * 2 * d * Math.tan((v.fov * Math.PI) / 360), 0);
      return { pos: v.pos.clone().add(sh), target: v.target.clone().add(sh), fov: v.fov };
    };
    const push = (f: { pos: THREE.Vector3; target: THREE.Vector3 }, from: number, to: number, k: number, side = V(0, 0, 0)) => {
      const dir = f.pos.clone().sub(f.target);
      return f.target.clone().addScaledVector(dir, from + (to - from) * k).add(side);
    };
    switch (sh.s) {
      case 'S0': {
        // the wall clock over UNIT 4, at night: a slow tilt down from it toward the desk
        const ck = room.anchor('clock');
        const k = minJerk(u);
        // 9:16: the clock over UNIT 4, both whole, with the dark wall above them for the printout strip (lyrics())
        const a = P ? fit(lerpV(ck, room.anchor('unit4'), S0_P_MID), V(0.1, -0.12, 1), 0.6, S0_P_H, 30, A, 0) : fit(ck, V(0.1, -0.12, 1), 0.9, 0.5, 30, A, 0);
        pos = a.pos.clone().add(V(0.05 * k, -0.06 * k, -0.1 * k));
        tgt = a.target.clone().add(V(0, -0.05 * k, 0));
        fov = 30;
        aperture = 0.005;
        break;
      }
      case 'S1': {
        const C = room.anchor('clipboard');
        const title = C.clone().addScaledVector(upSlope, 0.297 * (0.5 - 0.2));
        const dir = deskN.clone().add(V(0.18, 0, 0.42));
        const a = fit(lerpV(C, title, 0.4), dir, P ? 0.28 : 0.44, P ? 0.46 : 0.3, 30, A, 0.12);
        const b = fit(title.clone().addScaledVector(upSlope, -0.02), dir.clone().add(V(-0.08, 0, 0)), P ? 0.24 : 0.36, P ? 0.38 : 0.22, 30, A, 0.14);
        const k = minJerk(u);
        pos = lerpV(a.pos, b.pos, k);
        tgt = lerpV(a.target, b.target, k);
        fov = 30;
        aperture = 0.0025;
        break;
      }
      case 'S2': {
        const a = raise(coreView('face'), P ? CORE_RAISE_P : CORE_RAISE_L);
        const k = minJerk(u);
        pos = lerpV(a.pos.clone().add(V(0.05, 0.08, 0.15)), a.pos.clone().add(V(-0.03, -0.02, -0.05)), k);
        tgt = lerpV(a.target.clone().add(V(0, 0.03, 0)), a.target.clone().add(V(0, -0.02, 0)), k);
        fov = a.fov;
        // three-quarters from the right (STALL_VIEW): the camera swung round the target
        const yaw = THREE.MathUtils.degToRad(STALL_VIEW.yaw[0] + (STALL_VIEW.yaw[1] - STALL_VIEW.yaw[0]) * k);
        pos = tgt.clone().add(pos.clone().sub(tgt).applyAxisAngle(V(0, 1, 0), yaw));
        aperture = 0.004;
        break;
      }
      case 'S3': {
        const C = room.anchor('clipboard');
        const tab = C.clone().addScaledVector(upSlope, 0.297 * (0.5 - (SHEET.rowY[0] + SHEET.rowH * 2.1) / SHEET.H)).add(V(0.01, 0, 0));
        const dir = deskN.clone().add(V(-0.16, 0, 0.36));
        const a = fit(tab, dir, P ? 0.22 : 0.3, P ? 0.36 : 0.19, 30, A, 0.1);
        const k = minJerk(u);
        pos = a.pos.clone().addScaledVector(dir.clone().normalize(), 0.06 * (1 - k));
        tgt = a.target;
        fov = 30;
        aperture = 0.003;
        break;
      }
      case 'S4a': {
        const f = room.framing('rods', A);
        const k = minJerk(u);
        // the board sits a little high in frame so the read-along strip clears its bottom row of dials
        const lift = P ? 0 : S4A_LIFT;
        pos = push(f, P ? 1.0 : 1.24, P ? 0.86 : 1.1, k, V(-0.1 + 0.08 * k, 0.02 - lift, 0));
        tgt = f.target.clone().add(V(-0.04 + 0.04 * k, -lift, 0));
        fov = f.fov;
        aperture = 0.006;
        break;
      }
      case 'S4b': {
        const cnt = room.anchor('rodsCounter');
        const rule = room.anchor('rodsRule');
        const mid = lerpV(cnt, rule, 0.5).add(V(0, 0.035 + S4B_UP, 0));
        // the counter (with its RODS IN plate) over the rule plate, all kept above the lyric band; a gentle push for "eight"
        const a = fit(mid, V(0.12, 0.06, 1), P ? 0.44 : 0.68, P ? 0.7 : 0.46, 30, A, 0.2);
        const b = fit(mid.clone().lerp(cnt, 0.12), V(0.06, 0.05, 1), P ? 0.4 : 0.6, P ? 0.62 : 0.41, 30, A, 0.22);
        const k = minJerk(seg(t, T.they - 0.2, T.eightEnd + 0.2));
        pos = lerpV(a.pos, b.pos, k);
        tgt = lerpV(a.target, b.target, k);
        fov = 30;
        aperture = 0.004;
        break;
      }
      case 'S5': {
        const f = room.framing('chart', A);
        const pen = room.anchor('chartPen0');
        const k = minJerk(u);
        pos = push(f, 0.8, 0.6, k, V(0.04, -0.02, 0));
        tgt = lerpV(f.target, pen, 0.3 + 0.2 * k);
        fov = f.fov;
        aperture = 0.005;
        break;
      }
      case 'S6': {
        // the four curse lamps burn together under their sign: a fast push in (the caption rides above)
        const f = room.framing('curses', A);
        const k = minJerk(u);
        const a = fit(f.target.clone().add(V(0, 0.1, 0)), f.pos.clone().sub(f.target), P ? 1.0 : 1.2, P ? 1.5 : 1.0, f.fov, A, P ? S6_LOW_P : 0.14);
        pos = a.pos.clone().lerp(a.target, 0.22 * k).add(V(-0.16 + 0.12 * k, 0.02, 0));
        tgt = a.target.clone();
        fov = f.fov;
        aperture = 0.006;
        roll = 0.03 * (1 - k);
        break;
      }
      case 'S7': {
        // down the hall from its left end at speed (the core stands far off at the right, small)
        const k = minJerk(u);
        pos = V(HALL_LEFT.pos[0] + 1.5 * k, HALL_LEFT.pos[1] - 0.05 * k, HALL_LEFT.pos[2] - 0.5 * k);
        tgt = V(HALL_LEFT.target[0] + 0.4 * k, HALL_LEFT.target[1], HALL_LEFT.target[2]);
        fov = P ? 62 : 44;
        aperture = 0.008;
        roll = -0.02 + 0.03 * k;
        break;
      }
      case 'S8': {
        // low from the front-left, across the desk: the guard flipping up toward the board, the hand rising, cocked
        // over the dome and striking down all read against the board behind; the EMERGENCY STOP plate in front; one
        // slow push in
        const C = S8_CAM;
        const es = room.anchor('estop');
        const plateAt = room.deskPoint(0, 0.86, 0);
        const zD = V(0, ROOM.board.deskFrontY - ROOM.board.faceY0, ROOM.board.deskFrontZ).normalize();
        const cd = P ? C.dirP : C.dir;
        const dir = V(cd[0], 0, 0).addScaledVector(deskN, cd[1]).addScaledVector(zD, cd[2]);
        const [w, h] = P ? C.sizeP : C.size;
        const a = fit(lerpV(es, plateAt, P ? C.plateP : C.plate).addScaledVector(deskN, P ? C.upP : C.up), dir, w, h, C.fov, A, P ? C.lowP : C.low);
        pos = a.pos.clone().lerp(a.target, C.push * minJerk(u));
        tgt = a.target;
        fov = C.fov;
        aperture = C.aperture;
        break;
      }
      case 'S8b':
      case 'D0': {
        // THE GAUGE: "Stop!" (the needle creeping under the red line), then the drop: the slam past it, GONE
        const dial = st.set.at('dial');
        const f = room.framing('gauge', A);
        const k = minJerk(u);
        const dir = f.pos.clone().sub(f.target).normalize().add(V(-0.08, 0.04, 0));
        const d0p = P && sh.s === 'D0' && D0_P14.on;
        const a = fit(dial, dir, d0p ? D0_P14.w : P ? 0.36 : 0.62, P ? 0.6 : 0.4, f.fov, A, d0p ? D0_P14.low : 0.1);
        pos = a.pos.clone().lerp(a.target, (sh.s === 'S8b' ? 0.08 : d0p ? D0_P14.push : 0.12) * k);
        tgt = a.target;
        fov = f.fov;
        aperture = 0.004;
        break;
      }
      case 'S9': {
        const f = room.framing('timer', A);
        const clockP = room.slots.timer.localToWorld(timer.anchor('clock'));
        const cntP = room.slots.timer.localToWorld(timer.anchor('counter'));
        const k = minJerk(u);
        // on "eighteen" lean into the clock; on "seconds … down" across to the millisecond counter
        const pan = minJerk(seg(t, T.eighteen - RACE_PAN.lead, T.and - RACE_PAN.beforeAnd));
        const lean = lerpV(clockP, cntP, pan);
        if (P) {
          // 9:16: the core stands a metre in front of this panel, so stay close: the clock, then across to the counter
          const a = fit(lean, V(0.04, 0.02, 1), 0.42, 0.75, 34, A, 0.12);
          pos = a.pos.clone().add(V(0, 0, -0.05 * k));
          tgt = a.target;
          fov = 34;
        } else {
          pos = push(f, 1.04, 0.8, k, V(-0.05 + 0.1 * pan, 0, 0)).lerp(lean.clone().add(V(0, 0, 0.6)), 0.25 * k);
          tgt = lerpV(f.target, lean, 0.35 * k + 0.4 * pan);
          fov = f.fov;
        }
        aperture = 0.004;
        break;
      }
      case 'S10': {
        const a = raise(coreView('face'), P ? CORE_RAISE_P : CORE_RAISE_L);
        const b = raise(coreView('bottom'), P ? CORE_RAISE_P * 1.8 : 0);
        const k = easeIO(seg(t, T.goDown - 0.3, T.hottest + 0.1), 1.6, 2);
        pos = lerpV(a.pos, b.pos, k * 0.85);
        tgt = lerpV(a.target, b.target, k);
        fov = a.fov + (b.fov - a.fov) * k * 0.85;
        // three-quarters from the right (TIPS_VIEW): the camera swung round the target
        const yaw = THREE.MathUtils.degToRad(TIPS_VIEW.yaw[0] + (TIPS_VIEW.yaw[1] - TIPS_VIEW.yaw[0]) * k);
        pos = tgt.clone().add(pos.clone().sub(tgt).applyAxisAngle(V(0, 1, 0), yaw));
        aperture = 0.004;
        break;
      }
      case 'S11': {
        const c = st.page.position.clone();
        const pageUp = V(0, 1, 0).applyQuaternion(st.page.quaternion);
        const pageX = V(1, 0, 0).applyQuaternion(st.page.quaternion);
        const n = V(0, 0, 1).applyQuaternion(st.page.quaternion);
        const ph = (PLATE_W * PLATE.H) / PLATE.W;
        // the figure's centre on the page (px → m)
        const fx = (PLATE.fig.x + PLATE.fig.w / 2) / PLATE.W - 0.5, fy = 0.5 - (PLATE.fig.y + PLATE.fig.h / 2) / PLATE.H;
        const figC = c.clone().addScaledVector(pageX, fx * PLATE_W).addScaledVector(pageUp, fy * ph);
        const a = P
          ? fit(figC, n.clone().addScaledVector(pageUp, -0.25), PLATE_W * 0.9, PLATE_W * 0.9 * 0.6, 30, A, 0.08)
          : fit(c.clone().addScaledVector(pageUp, -0.004), n.clone().addScaledVector(pageUp, -0.22), PLATE_W * 1.02, ph * 1.24, 30, A, 0.11);
        const k = minJerk(u);
        pos = a.pos.clone().addScaledVector(n, -0.03 * k);
        tgt = a.target;
        fov = 30;
        aperture = 0.002;
        break;
      }
      case 'D1': {
        // white-hot from the bottom up, the water flashing to steam: hold the face, a slow pull back
        const a = coreView('face');
        const k = minJerk(u);
        pos = a.pos.clone().add(V(0, 0.03, 0.12 + 0.3 * k));
        tgt = a.target.clone();
        fov = a.fov * (1 + 0.08 * k);
        aperture = 0.003;
        break;
      }
      case 'D2': {
        // the plate lifts: rise with it
        const a = coreView('face');
        const b = coreView('plate');
        // it opens exactly where D1 ends (D1 ends still; a near-identical framing cut in would read as a jump)
        const k = minJerk(u);
        pos = lerpV(a.pos.clone().add(V(0, 0.03, 0.42)), b.pos.clone().add(V(0.05, -0.08, 0.35)), k);
        tgt = lerpV(a.target, b.target.clone().add(V(0, 0.1, 0)), k);
        fov = a.fov * 1.08 * (1 - k) + b.fov * 1.1 * k;
        aperture = 0.003;
        break;
      }
      case 'D3': {
        // the plate thrown up and turning over, seen as what it is: the cutaway MODEL's plate, over the white-hot model
        // on its plinth (the plinth's top edge stays in frame for scale); low, a slow tilt up with the plate, which
        // reads as a silhouette lit from below against the dark board top and ceiling
        const cc = coreW(core.anchor('center'));
        const k = minJerk(u);
        const o = P ? OVER_CAM.p : OVER_CAM.l;
        tgt = cc.clone().add(V(0, o.up[0] + (o.up[1] - o.up[0]) * k, 0));
        pos = cc.clone().add(V(o.off[0], o.up[0] + o.off[1], o.off[2] * (1 - 0.05 * k)));
        fov = o.fov;
        aperture = 0.003;
        break;
      }
      case 'D4':
      case 'D5': {
        // down the hall as the lights die, the core's glow at the right
        const f = room.framing('hall', A);
        const k = minJerk(clamp01((t - D3) / (D5 - D3 + 0.6)));
        pos = f.pos.clone().add(V(0.3 - 0.5 * k, 0.05, 0.4 - 0.4 * k));
        tgt = f.target.clone();
        fov = f.fov;
        aperture = 0.006;
        break;
      }
    }
    cin.shot(pos, tgt, { fov, aperture, roll });
    cin.scene.background = new THREE.Color(PC.night);

    // ---- grade
    const g = cin.grade;
    const red = alarmOn * beacon * 0.07;
    g.gain = [NIGHT_GAIN[0] + red, NIGHT_GAIN[1] - red * 0.5, NIGHT_GAIN[2] - red * 0.6];
    g.lift = [0.0, 0.002, 0.006];
    g.contrast = 1.12;
    g.exposure = 0.95;
    g.vignette = 0.45;
    g.grain = 0.07;
    g.bloom = 0.4;
    g.halation = 0.3;
    if (sh.s[0] === 'D') {
      g.ao = (g.ao ?? 0) * DROP_GROUNDING;
      g.contact = (g.contact ?? 0) * DROP_GROUNDING;
    }
    if (sh.s === 'S10') {
      const k = minJerk(seg(t, T.first, T.hottest));
      g.bloom += (TIPS_GRADE.bloom - g.bloom) * k;
      g.halation += (TIPS_GRADE.halation - g.halation) * k;
    }
    if (sh.s === 'S2') g.exposure *= STALL_EXPOSURE;
    if (sh.s === 'S6' && CLIMB_ONE.on) {
      g.bloom = CLIMB_ONE.bloom;
      g.halation = CLIMB_ONE.halation;
    }
    if (sh.s === 'S3') g.flash = 0.1 * Math.exp(-Math.max(0, t - T.fourth) / 0.06) * (t > T.fourth ? 1 : 0);
    if (sh.s === 'S8') g.flash = 0.18 * Math.exp(-Math.max(0, t - T.stop) / 0.08) * (t > T.stop ? 1 : 0);
    if (sh.s === 'D0') {
      const fl = DROP_FLASH.peak * Math.exp(-Math.max(0, t - T.drop) / DROP_FLASH.fall);
      if (DROP_FLASH.under) g.flashUnder = fl;
      else g.flash = fl;
      g.flashColor = [1, 0.95, 0.85];
      g.bloom = 0.6;
    }
    if (sh.s === 'D1' || sh.s === 'D2' || sh.s === 'D3') {
      g.exposure = DROP_EXPOSURE * (1 + 0.15 * kickP);
      g.bloom = DROP_BLOOM;
      g.halation = DROP_HALATION;
      g.saturation = DROP_SATURATION;
      g.aberration = 0.9;
      g.contrast = 1.18;
      if (sh.s === 'D1') g.flash = FIX12.d1Flash * Math.exp(-Math.max(0, t - D0) / 0.12);
    }
    if (sh.s === 'D4') g.exposure = 0.95 + 0.15 * kickP * (1 - seg(t, D3, D5));
    if (sh.s === 'D5') g.fade = 1;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, core } = st;
    const sh = shotAt(T, t).s;
    const c = ctx.cin.hud;
    const P = ctx.cin.portrait;
    const coreW = (p: THREE.Vector3) => core.group.localToWorld(p.clone());
    /** a placard on a leader line to a 3D point (fades in from t0); dx, dy offset the card from the point */
    const tag = (cv: HTMLCanvasElement, at: THREE.Vector3, dx: number, dy: number, w: number, t0: number, abs?: { x: number; y: number }) => {
      const k = clamp01((t - t0) / 0.25);
      if (k <= 0) return;
      const p = ctx.cin.project(at);
      if (!p.visible) return;
      const h = (w * cv.height) / cv.width;
      const x = Math.max(64, Math.min(ctx.cin.W - 64 - w, abs?.x ?? p.x + dx));
      const y = Math.max(64, Math.min(ctx.cin.H - 64 - h, abs?.y ?? p.y + dy));
      c.save();
      c.globalAlpha = k;
      c.strokeStyle = 'rgba(236,232,220,0.85)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x, p.y);
      const ex = p.x < x ? x : p.x > x + w ? x + w : p.x, ey = p.y < y ? y : y + h;
      c.lineTo(ex, ey);
      c.stroke();
      c.fillStyle = 'rgba(236,232,220,0.95)';
      c.beginPath();
      c.arc(p.x, p.y, 5, 0, Math.PI * 2);
      c.fill();
      c.shadowColor = 'rgba(0,0,0,0.5)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 4;
      c.drawImage(cv, x, y + (1 - k) * 8, w, h);
      c.restore();
    };
    const W = P ? 560 : 470;
    if (sh === 'S2') {
      const side = V(CORE.pitch * 2 * CORE_AT.scale, 0, 0);
      if (STALL_ONE.on) {
        const w = W * (P ? STALL_ONE.wP : STALL_ONE.w);
        tag(st.plates.clogged, coreW(core.anchor('top')).add(side), P ? -w * 0.55 : 40, P ? -230 : -170, w, T.stalling0 - 0.12 + STALL_ONE.lead);
      } else {
        tag(st.plates.xenon, coreW(core.anchor('top')).add(side), P ? -W * 0.5 : 140, P ? -210 : -150, W * 1.1, T.stalling0 + 0.05);
        tag(st.plates.bottom, coreW(core.anchor('bottom')).add(side), P ? -W * 0.45 : 170, P ? 80 : -60, W * 0.9, T.stalling - 0.25);
      }
    }
    if (sh === 'S4a') {
      const r0 = st.rodOrder[0];
      // beside the board, on the dark wall (16:9) or over it (9:16): it printed over the RODS IN counter, and in 9:16 over the dials
      tag(st.plates.dial, st.set.room.anchor(`rod${r0}`), 0, 0, W * 0.85, T.so + 0.2, P ? DIAL_TAG.p : DIAL_TAG.l);
    }
    if (sh === 'S6' || (CLIMB_ONE.on && sh === 'S7')) {
      // CLIMB_ONE: up with the cut, held over the cut into the hall wide
      const k = CLIMB_ONE.on
        ? clamp01((t - (T.climbing2 - 0.06)) / CLIMB_ONE.up) * (1 - clamp01((t - (T.press - 0.12 - CLIMB_ONE.out - CLIMB_ONE.fade)) / CLIMB_ONE.fade))
        : clamp01((t - T.climbing2 - 0.1) / 0.2);
      if (k > 0) {
        const w = P ? 780 : 640;
        const h = (w * st.plates.allFour.height) / st.plates.allFour.width;
        c.save();
        c.globalAlpha = k;
        c.shadowColor = 'rgba(0,0,0,0.5)';
        c.shadowBlur = 14;
        // 9:16: under the lit sign; 16:9: at the right, over the dark AI twin's edge
        c.drawImage(st.plates.allFour, P ? ctx.cin.W / 2 - w / 2 : ctx.cin.W - 96 - w, P ? ctx.cin.H * S6_CAPTION_P : ctx.cin.H * 0.42, w, h);
        c.restore();
      }
    }
  },

  lyrics(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return { ...ROOM_LOOK };
    const sh = shotAt(st.T, t).s;
    if (sh === 'S11') return { ...MANUAL, place: 'low' };
    // S0 in 9:16: the strip on the dark wall above the clock (low, it would sit on UNIT 4's big letters)
    if (sh === 'S0' && ctx.cin.portrait) return { ...ROOM_LOOK, place: 'high' };
    // THE GAUGE's "Stop!": its nixie caps big, beside the instrument that sings it (S8b). Under S8 its pre-roll is
    // kept off the engineer's printout strip (the strip's paper spans every line in the stack: "STOP!" printed faint
    // on it for the last 0.3 s of S8, mv-14), so it arrives with the cut to the gauge that sings it
    // (TAPE_ON_CUT: the engineer's next line, "The brake rods take…", opens its window 0.4 s before its first word, one
    // frame before the cut to S9: its strip stays out of this shot and arrives with the cut)
    if (sh === 'S8b') return { ...ROOM_LOOK, place: 'low', voices: { ...ROOM_LOOK.voices, duet: STOP_LOOK, ...(TAPE_ON_CUT ? { spoken: { ...ROOM_LOOK.voices!.spoken, scale: STOP_HIDDEN } } : {}) } };
    if (sh === 'S8') return { ...ROOM_LOOK, place: ctx.cin.portrait ? FIX12.tapeP : 'low', voices: { ...ROOM_LOOK.voices, duet: { ...STOP_LOOK, scale: STOP_HIDDEN } } };
    if (sh === 'S9' && !ctx.cin.portrait) return { ...ROOM_LOOK, place: 'low', width: RACE_SLIP_W };
    if (sh === 'S10' && ctx.cin.portrait && TIPS_SLIP_WP) return { ...ROOM_LOOK, place: 'low', width: TIPS_SLIP_WP };
    if (isDrop(sh)) return { ...ROOM_LOOK, place: 'low' };
    return { ...ROOM_LOOK, place: 'low' };
  },

  shutter(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return 0.5;
    const sh = shotAt(st.T, t).s;
    return sh === 'S6' || sh === 'S7' || sh === 'D0' ? SHUTTER_FAST : 0.5;
  },
};
// 9:16: the printout strip at its phone size (look.ts PHONE_PRINTOUT)
// one line at a time on the strip (kit clearFirst: the next line swaps in place, the two never print over each other)
const shotLyrics = section.lyrics!;
section.lyrics = (ctx, t) => phonePrintout({ ...shotLyrics(ctx, t), clearFirst: true }, ctx.cin.portrait);
export default section;

// ---------------------------------------------------------------- the hand at the EMERGENCY STOP (S8)
/** the hand's directions (world, built from the desk's frame): while it carries the guard's lip (taken this far right
 *  of its middle, m, so the fingers lift it beside the dome, not over its front), the fingers point in toward the
 *  board, to the left and down (the operator stands front-right), rolling up with the lip by this share of its swing; pressing, they lie off to the left across the desk (not toward the board, where the raised guard stands),
 *  nearly level so the heel leads and the curled fingers clear the desk */
const LIFT_DIR = { right: 0.6, down: 0.55, roll: 0.45, atX: 0.035 };
/** the pressing hand's fingers (share of: along the board to the left, up the desk toward the board, down) and the back of the hand */
const PRESS_DIR = { left: 0.76, board: 0.58, down: 0.1, backZ: 0.3, backX: 0.25 };
function poseHand(st: St, T: BuildTimes, t: number, on: boolean) {
  const hand = st.hand;
  hand.arm.setRim(on ? SLEEVE_RIM_S8 : 0);
  if (!on) {
    hand.group.visible = false;
    return;
  }
  const E = ESTOP_HAND;
  const room = st.set.room;
  const yE = room.deskNormal();
  const zE = V(0, ROOM.board.deskFrontY - ROOM.board.faceY0, ROOM.board.deskFrontZ).normalize(); // down the desk, toward the operator
  const X = V(1, 0, 0);
  const hinge = room.anchor('estopHinge');
  // the times: the reach, the lip carried up, the hand let go → poised over the dome, the press, the touch
  const tR0 = T.press - E.reachFrom, tR1 = T.press + E.reachLand, tL1 = tR1 + E.liftDur;
  const tTouch = T.stop - E.touch, tS0 = tTouch - E.strike, tP1 = tS0 - E.hang;
  /** the guard's lower front edge (outer face) at time tt, and its angle */
  const edgeAt = (tt: number) => {
    const ang = -guardAt(T, tt) * 1.9;
    const local = yE.clone().multiplyScalar(0.006).addScaledVector(zE, 0.159).addScaledVector(X, LIFT_DIR.atX);
    return { p: hinge.clone().add(local.applyAxisAngle(X, ang)), ang };
  };
  const fingers0 = zE.clone().negate().addScaledVector(X, -LIFT_DIR.right).addScaledVector(yE, -LIFT_DIR.down).normalize();
  const back0 = yE.clone().addScaledVector(zE, 0.35).addScaledVector(X, 0.2).normalize();
  /** the finger pads on the lip at time tt (the hand rolls up with it) */
  const atEdge = (tt: number) => {
    const e = edgeAt(tt);
    const r = e.ang * LIFT_DIR.roll;
    return hand.solve({ pose: 0, contact: 'pads', at: e.p, fingers: fingers0.clone().applyAxisAngle(X, r), back: back0.clone().applyAxisAngle(X, r) });
  };
  const fingersP = X.clone().multiplyScalar(-PRESS_DIR.left).addScaledVector(zE, -PRESS_DIR.board).addScaledVector(yE, -PRESS_DIR.down).normalize();
  const backP = yE.clone().addScaledVector(zE, PRESS_DIR.backZ).addScaledVector(X, PRESS_DIR.backX).normalize();
  const heelL = hand.point('heel', 1);
  /** the pressing hand with its palm at `at`, the wrist bent back by `cock` (rad, + lifts the fingers) about the palm */
  const heelFrame = (at: THREE.Vector3, cock: number) => {
    const b = hand.solve({ pose: 1, contact: 'heel', at, fingers: fingersP, back: backP });
    const quat = b.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), cock));
    return { pos: at.clone().sub(heelL.clone().applyQuaternion(quat)), quat };
  };
  // the dome's top before it's pushed
  const capAt = (tt: number) => room.anchor('estopCap').addScaledVector(yE, (capPressAt(T, t) - capPressAt(T, tt)) * 0.016);
  const domeTop0 = room.anchor('estopCap').addScaledVector(yE, capPressAt(T, t) * 0.016);
  const poised = heelFrame(domeTop0.clone().addScaledVector(yE, E.poiseH), E.cock);
  const lip1 = atEdge(tR1);
  const lipEnd = atEdge(tL1);
  const reachFrom = lip1.pos.clone().addScaledVector(zE, E.reachOff[0]).addScaledVector(yE, E.reachOff[1]).addScaledVector(X, E.reachOff[2]);
  // the lip's velocity at the release: the hand follows through along it, slowing to a stop
  const lipV = lipEnd.pos.clone().sub(atEdge(tL1 - 0.01).pos).multiplyScalar(100 * E.followK);
  const tF = tL1 + E.follow;
  const followAt = (tt: number) => {
    const a = Math.min(tt, tF) - tL1;
    return lipEnd.pos.clone().addScaledVector(lipV, a - (a * a) / (2 * E.follow));
  };
  const clearP = followAt(tF);
  /** the path before the low-pass: one continuous performance, piece by piece (a pure function of time) */
  const raw = (tt: number) => {
    let pos: THREE.Vector3, quat: THREE.Quaternion, pose = 0, wrist = 0, spread = 0;
    if (tt < tR1) {
      // the reach: in from the operator's side on a low arc, its speed a bell, a soft landing on the lip
      const u = minJerk(seg(tt, tR0, tR1));
      pos = reachFrom.clone().lerp(lip1.pos, u).addScaledVector(yE, E.reachArc * Math.sin(Math.PI * u));
      quat = lip1.quat;
      // the fingers open a little in flight and close to the lip as they arrive
      spread = -0.14 * Math.sin(Math.PI * Math.min(1, u * 1.05));
    } else if (tt < tL1) {
      // the fingers carry the lip up
      const e = atEdge(tt);
      pos = e.pos;
      quat = e.quat;
    } else if (tt < tS0) {
      // let go: the guard flies on; the hand follows through and comes over the dome, turning palm-down as it goes
      const u = minJerk(seg(tt, tF, tP1));
      pos = tt < tF ? followAt(tt) : clearP.clone().lerp(poised.pos, u).addScaledVector(yE, 0.012 * Math.sin(Math.PI * u));
      quat = lipEnd.quat.clone().slerp(poised.quat, minJerk(seg(tt, tL1 + E.follow * 0.4, tP1)));
      wrist = E.cock * u;
      pose = minJerk(seg(tt, tL1, tP1));
      spread = -0.08 * Math.sin(Math.PI * seg(tt, tL1, tL1 + 0.3));
    } else if (tt < tTouch) {
      // the press: down onto the dome, the speed a bell skewed late (decisive, no snap); the wrist comes straight as it lands
      const u = seg(tt, tS0, tTouch);
      const e = minJerk(Math.pow(u, 1.25));
      wrist = E.cock * (1 - e);
      const f = heelFrame(domeTop0.clone().addScaledVector(yE, E.poiseH * (1 - e)), wrist);
      pos = f.pos;
      quat = f.quat;
      pose = 1;
    } else {
      // on the dome: the palm rides it down (it bottoms out on "stop!"), the weight leans in and settles
      const a = tt - tTouch;
      const rec = E.recoil * minJerk(seg(a, 0.1, 0.3));
      wrist = -E.lean * minJerk(seg(a, 0, 0.4));
      const f = heelFrame(capAt(tt).addScaledVector(yE, rec), wrist);
      pos = f.pos;
      quat = f.quat;
      pose = 1;
      spread = E.trail * Math.sin(Math.PI * seg(a, 0, 0.5));
    }
    return { pos, quat, pose, wrist, spread };
  };
  // the low-pass: nothing changes within a frame
  const rp = bellN(t, (s) => raw(s).pos.toArray(), E.smooth[0], 7);
  let pos = V(rp[0], rp[1], rp[2]);
  const quat = bellQ(t, (s) => raw(s).quat, E.smooth[1], 7);
  const [pose, wristBend, spread] = bellN(t, (s) => {
    const r = raw(s);
    return [r.pose, r.wrist, r.spread];
  }, E.smooth[2], 7);
  const curl = [spread, spread, spread, spread, 0];
  // the forearm points back at his elbow; the wrist bends to suit
  const dome = room.anchor('estopCap');
  const eK = minJerk(seg(t, tL1, tP1));
  const elbow = dome.clone().addScaledVector(X, E.elbowLift[0] + (E.elbowPress[0] - E.elbowLift[0]) * eK).addScaledVector(yE, E.elbowLift[1] + (E.elbowPress[1] - E.elbowLift[1]) * eK).addScaledVector(zE, E.elbowLift[2] + (E.elbowPress[2] - E.elbowLift[2]) * eK);
  hand.elbow = elbow;
  hand.arm.shoulder = X.clone().multiplyScalar(E.shoulder[0]).addScaledVector(yE, E.shoulder[1]).addScaledVector(zE, E.shoulder[2]);
  // seat the hand: whatever would sink into the guard (while the fingers carry its edge) or into the cap, collar or
  // desk (from then on) pushes the whole hand back out along that surface's normal, so the deepest part rests ON the
  // surface (contact by construction; the thenar may be what presses the cap)
  const g = guardAt(T, t);
  const lifting = t < tL1;
  const boxes = estopBoxes(room, yE, zE, X, g, room.anchor('estopCap'));
  const guardBoxes = boxes.filter((b) => b.name.startsWith('guard'));
  const restBoxes = boxes.filter((b) => !b.name.startsWith('guard'));
  const guardN = zE.clone().applyAxisAngle(X, -g * 1.9);
  hand.apply(pos, quat, pose, true, curl, wristBend);
  // while the fingers carry the edge, and just after they let go (the guard flies on up past them), clear the guard
  // along its front's normal; from then on clear the cap, collar and desk along the desk's normal
  const stages: [Box[], THREE.Vector3][] = lifting || t < tL1 + 0.15 ? [[guardBoxes, guardN]] : [];
  if (!lifting) stages.push([restBoxes, yE]);
  // the red cap is a squashed dome (pc-room: a hemisphere of r 4.5 cm scaled 0.55 tall): checked as that shape, not its
  // inscribed box, whenever the hand is over it (mv-14: the thumb sank into the dome's rim, inside the old box)
  const domeS = estopDome(room, yE, zE, X);
  const domePen = (sp: { c: THREE.Vector3; r: number }) => sp.r - domeS.dist(sp.c);
  for (const [seatOn, dir] of stages)
    for (let pass = 0; pass < 10; pass++) {
      let pen = 0;
      for (const sp of hand.spheres()) {
        for (const b of seatOn) pen = Math.max(pen, sp.r - boxDistance(b, sp.c));
        if (!lifting) pen = Math.max(pen, domePen(sp));
      }
      if (pen <= 0) break;
      pos = pos.clone().addScaledVector(dir, pen + 0.0003);
      hand.apply(pos, quat, pose, true, curl, wristBend);
    }
  // contact QA (render/qa-contact.ts; free outside it): the hand against the guard's four faces, the cap (its dome:
  // a slab tangent to it under whichever part of the hand comes closest), the collar and the desk; while the guard is
  // still nearly shut, against its whole inside too (nothing may reach the dome through it). The finger pads may rest
  // on the guard's front edge and the heel on the cap (a hair).
  contactCheck(
    'build estop',
    t,
    () => hand.spheres(),
    () => [...estopBoxes(room, yE, zE, X, g, room.anchor('estopCap'), g < ESTOP_SHUT), domeS.slabUnder(hand.spheres())],
    {
      tol: 0.0006,
      allow: [
        { box: 'guard-front', parts: ['index.2', 'middle.2', 'index.1', 'middle.1'], depth: 0.0015 },
        { box: 'cap', parts: ['palm'], depth: 0.002 },
        { box: 'cap-dome', parts: ['palm'], depth: 0.002 },
        // the thumb's pad comes down round the dome's near side and rests on its rim (skin gives)
        { box: 'cap', parts: ['thumb.1', 'thumb.2'], depth: 0.0015 },
      ],
    },
  );
}
/** the guard counts as shut (its inside checked as solid in the contact QA) below this share of its swing */
const ESTOP_SHUT = 0.3;

/** the EMERGENCY STOP's red dome (pc-room: a hemisphere of radius ESTOP_DOME.r scaled ESTOP_DOME.sy tall, its top at
 *  the estopCap anchor): a signed distance (first order, metres) and, for the contact QA, a thin slab tangent to the
 *  dome under the hand part closest to it */
const ESTOP_DOME = { r: 0.045, sy: 0.55, topAboveCentre: 0.025 };
function estopDome(room: PcSet['room'], yE: THREE.Vector3, zE: THREE.Vector3, X: THREE.Vector3) {
  const { r: R, sy: SY } = ESTOP_DOME;
  const c = room.anchor('estopCap').addScaledVector(yE, -ESTOP_DOME.topAboveCentre);
  const local = (p: THREE.Vector3) => {
    const d = p.clone().sub(c);
    return V(d.dot(X), d.dot(yE), d.dot(zE));
  };
  const dist = (p: THREE.Vector3) => {
    const q = local(p);
    if (q.y < 0) return Math.max(Math.hypot(q.x, q.z) - R, -q.y);
    const L = Math.hypot(q.x, q.y / SY, q.z);
    const g = Math.hypot(q.x, q.y / (SY * SY), q.z) / Math.max(1e-9, L);
    return (L - R) / g;
  };
  const slabUnder = (spheres: { c: THREE.Vector3; r: number }[]): Box => {
    let best = spheres[0]?.c ?? c.clone().addScaledVector(yE, 1), bd = Infinity;
    for (const sp of spheres) {
      const d = dist(sp.c) - sp.r;
      if (d < bd) (bd = d), (best = sp.c);
    }
    // the dome's normal at the nearest point (gradient of the scaled sphere), the slab's top on the surface
    const q = local(best);
    const qy = Math.max(0, q.y);
    const n = V(q.x, qy / (SY * SY), q.z).normalize();
    const nW = X.clone().multiplyScalar(n.x).addScaledVector(yE, n.y).addScaledVector(zE, n.z).normalize();
    const surf = best.clone().addScaledVector(nW, -dist(best));
    const o = new THREE.Object3D();
    o.position.copy(surf).addScaledVector(nW, -0.004);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), nW);
    return boxOf(o, { x: 0.012, y: 0.008, z: 0.012 }, 'cap-dome');
  };
  return { dist, slabUnder };
}

/** the EMERGENCY STOP's parts as oriented boxes (A's geometry in pc-room.ts: the guard hinged at estopHinge, the
 *  cap's top at estopCap, the collar on the desk), for the contact QA */
function estopBoxes(room: PcSet['room'], yE: THREE.Vector3, zE: THREE.Vector3, X: THREE.Vector3, guard: number, capTop: THREE.Vector3, inside = false): Box[] {
  const basis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, yE, zE));
  const hingeObj = new THREE.Object3D();
  hingeObj.position.copy(room.anchor('estopHinge'));
  hingeObj.quaternion.copy(basis).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -guard * 1.9));
  const deskObj = new THREE.Object3D();
  deskObj.position.copy(room.deskPoint(0, 0.5, 0));
  deskObj.quaternion.copy(basis);
  const capObj = new THREE.Object3D();
  capObj.position.copy(capTop);
  capObj.quaternion.copy(basis);
  return [
    boxOf(hingeObj, { x: 0.16, y: 0.004, z: 0.15 }, 'guard-top', { x: 0, y: 0.07, z: 0.075 }),
    boxOf(hingeObj, { x: 0.004, y: 0.07, z: 0.15 }, 'guard-left', { x: -0.08, y: 0.035, z: 0.075 }),
    boxOf(hingeObj, { x: 0.004, y: 0.07, z: 0.15 }, 'guard-right', { x: 0.08, y: 0.035, z: 0.075 }),
    boxOf(hingeObj, { x: 0.16, y: 0.07, z: 0.004 }, 'guard-front', { x: 0, y: 0.035, z: 0.15 }),
    // the cap: a squashed dome 9 cm across, ≈2.5 cm tall above its stem (the inscribed box)
    boxOf(capObj, { x: 0.064, y: 0.022, z: 0.064 }, 'cap', { x: 0, y: -0.011, z: 0 }),
    boxOf(deskObj, { x: 0.1, y: 0.02, z: 0.1 }, 'collar', { x: 0, y: 0.01, z: 0 }),
    boxOf(deskObj, { x: 1.2, y: 0.1, z: 1.0 }, 'desk', { x: 0, y: -0.05, z: 0 }),
    // the space under the guard (QA only, while it's shut: a finger in there went through a face)
    ...(inside ? [boxOf(hingeObj, { x: 0.152, y: 0.066, z: 0.144 }, 'guard-inside', { x: 0, y: 0.035, z: 0.075 })] : []),
  ];
}
