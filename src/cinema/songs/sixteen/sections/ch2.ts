import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { softFollow, glide, softMax } from './cam.ts';
import { chorusState, refuseOn, refuseShot, REFUSE, REFUSE_CAM, type AlarmBell } from '../../../heroes/sh-chorus.ts';
import { HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { CHORUS } from '../look.ts';
import { CH2, CHORUS_KIT } from '../copy.ts';
import { ChorusWorld, hookLine, type WorldCfg } from './ch1-world.ts';
import { ch2Times, type Ch2Times } from './ch2-time.ts';
import { lineWidth } from './lyric-width.ts';
import { footND } from './ch1-hud.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * CH2 · ≈154.2 (pre2's last line ends) → ≈178.6 (its own last line ends) · THE
 * HOOK AGAIN, hour 3.5 → 7.7 (builder C). The same eight lines and the same
 * choreography as ch1 (the chorus world, ch1-world.ts), bigger and stranger:
 * Sable's script is the new branched violet language now, the field has slid
 * toward violet, twice the bells hang across the aisle, the INTERPRETED readout
 * is down to about 2%, the fan-fold stack is tall, and the critical line is
 * longer (ten zeros) with the pen climbing higher before it stops short again.
 * New angles throughout. Storyboard: docs/storyboard-10.md (CH2). Book: as ch1.
 *
 * Shots (chosen by frame time):
 *   B0 BUILD    start → "Sixteen"       low on the floor of a cold aisle, the violet script written overhead and doubled
 *                                      in the half-mirror floor; the camera lifts as the build peaks
 *   C1 HOOK     line 1 → line 2         up through the skylight's star arcs (60° by now); SIXTEEN HOURS light-painted
 *                                      under them
 *   C2 LANGUAGE line 2 → line 3         low from the side through the glass at the panel's INTERPRETED (≈2%), the new
 *                                      script streaming across in front of it
 *   C3 ALARMS   line 3 → line 4         low across the floor's reflections down the bell aisle: forty bells; their ears
 *                                      turn toward us on "listening"
 *   C4 PASS     line 4 → line 5         beside one bell's card (yesterday's pictogram) while the new script races past;
 *                                      the lamp stays green
 *   C5 SOLVE    line 5 → line 6         the critical line from behind, the control room's green window far down the
 *                                      aisle; a crane rises with the pen, higher than in ch1
 *   C6 WONT     line 6 → C6 end         from above the empty Q.E.D. box: the pen stops a hair short, the rule folds
 *   C7 MODEST   → line 8                the status wall from inside the control room, sharp: CAPABILITY: AS EXPECTED
 *                                      among the green tiles (C7_WALL, round 6; it was the room from the hall)
 *   C8 SMART    line 8 → end            the crane back and up: one small green window in a hall full of violet light
 * Words: copy.ts CH2 and CHORUS_KIT. Word times: ch2-time.ts. Edit map: ../EDIT.md (C · CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sable's script in ch2 (hour 4): the new language */
const ERA = 0.95;
/** how far the field's LEDs and the hall's streams have slid toward violet */
const VIOLET = 0.7;
/** B0: low in the cold aisle (a → b creep, then lift by B0_LIFT m over the last B0_LIFT_DUR s) */
const B0_CAM = { l: { a: V(6.5, 0.3, -5.2), b: V(6.5, 0.42, -10.5), tgt: V(6.5, 1.5, -40), fov: 40 }, p: { a: V(6.5, 0.3, -5.2), b: V(6.5, 0.42, -10.5), tgt: V(6.5, 1.9, -40), fov: 62 } };
const B0_LIFT = 1.4;
/** B0: the floor's mirror */
const B0_REFLECT = 1;
/** (the lift eases in over this long before C1, minimum-jerk, so it blends into the creep without a corner) */
const B0_LIFT_DUR = 2.2;
/** B0: lines of script written ACROSS the cold aisle overhead, one after another deeper down it (depths, heights,
 *  body height, the aisle's width they span) */
const B0_LINES = { z: [-7.5, -10.5, -13.5, -16.5, -19.5, -23, -27, -31], y: [2.2, 2.6, 2.4, 2.8, 2.55, 2.95, 2.7, 3.0], height: 0.46, x0: 5.65, x1: 7.35 };
/** C1: up through the skylight; the hook under the star arcs (its plane faces the camera) */
const C1_CAM = { l: { a: V(0.42, 1.12, -9.2), b: V(0.32, 1.22, -9.7), tgt: V(0, 8.6, -25.5), fov: 54 }, p: { a: V(0.34, 1.3, -9.0), b: V(0.26, 1.4, -9.5), tgt: V(0, 9.2, -24.5), fov: 74 } };
const C1_HOOK = { origin: V(0, 6.0, -21.2), height: 0.78, up: V(0, 0.85, 0.52).normalize() };
/** 9:16: the stacked hook sits this much lower (m), so SIXTEEN's top (its baseline is the origin + 0.75 of a row up,
 *  the letters a row tall above it) stays under the main aisle's overhead lamp (the hall's fixture: its underside at
 *  y 6.36, z −17.6 … −20.9, just in front of the hook). At 6.0 the lamp's dark housing hid the T's stem and the hook
 *  read "SIX EEN" (round 3). 16:9's one line puts the word gap there. The 9:16 lens sits 0.2 m higher than it did
 *  (C1_CAM.p), so the tripod's timer in the foreground drops clear of HOURS. */
const C1_HOOK_P_DROP = 0.8;
const c1HookOrigin = (portrait: boolean) => (portrait ? C1_HOOK.origin.clone().setY(C1_HOOK.origin.y - C1_HOOK_P_DROP) : C1_HOOK.origin);
/** C2: low from the side, through the glass at the readout (long lens) */
const C2_CAM = { l: { a: V(-1.7, 1.22, -3.7), b: V(-1.5, 1.25, -3.4), fov: 22, aim: V(1.0, 0.0, 0) }, p: { a: V(-1.5, 1.3, -3.9), b: V(-1.3, 1.33, -3.6), fov: 36, aim: V(1.0, 0.0, 0) } };
/** (the window's mullions stand at x = ±2: from these camera positions every line of sight to the panel passes between them) */
/** C2: the script streaming across in front of the glass (z, heights; written toward −x = left to right on screen) */
/** (only above the panel's band: two lines below it ran through the read-along at the frame's foot) */
const C2_LINES = { z: [-1.25, -1.45, -1.3], y: [1.62, 1.8, 1.98], height: 0.1, x0: 3.0, x1: -5.0 };
/** C3: low across the floor down the bell aisle toward side −1 (a → b dolly). 9:16 (round 3): from the aisle's centre
 *  the narrow frame held only the far bells, a thin band of tiny ones across a black frame (review-a 163.5-166.5); now
 *  the lens runs 0.6 m off the back wall (z −24) and looks down ITS row, turned a little toward it, so its first bells
 *  (x −2.6, −5, −8) stand big at the frame's side and the row recedes from them; the bells hang at 1.86 m */
/** C3's focus (m): from the near bells to the row behind them as the ears turn on "listening" (9:16's are nearer) */
const C3_FOCUS = { l: [4.6, 8], p: [2.4, 4.8] };
const C3_CAM = { l: { a: V(-0.1, 1.62, -24.85), b: V(-0.95, 1.68, -24.85), tgt: V(-22, 2.0, -25.5), fov: 50 }, p: { a: V(-0.2, 1.8, -24.62), b: V(-0.9, 1.82, -24.62), tgt: V(-22, 2.05, -22.4), fov: 50 } };
/** C3/C4: the bells reflect the hall this strongly in the dark aisle */
const BELL_SHINE = 2.6;
/** C4: beside the card of the first side −1 bell on the near face (offset from the card; look down the aisle) */
const C4_CAM = { l: { a: V(0.5, 0.06, -1.2), b: V(0.44, 0.05, -1.1), look: V(-0.32, 0.16, 0.0), fov: 36 }, p: { a: V(0.42, 0.06, -1.35), b: V(0.38, 0.05, -1.25), look: V(-0.08, 0.24, 0.0), fov: 54 } };
/** C4: the new script racing down the bell aisle just in front of the ears, above the cards (heights, z offsets toward
 *  the near face, body height); a second wave on "need" */
const C4_LINES = { y: [2.08, 2.26, 2.44, 2.16, 2.34, 2.52], dz: [0.5, 0.44, 0.54, 0.48, 0.42, 0.52], height: 0.12 };
/** the bell aisle's centre (cross aisle 0) */
const AISLE_Z = -25.2;
/** the critical line: longer than ch1's (ten zeros), over the task cluster */
// (round 4, the refusal: 6.4 m, as ch1's and the final's, so the sign's top (7.8 m) stands clear under the roof's
// trusses (8.3 m; one crosses 0.2 m in front of the line here) and the skylight; at 7.4 m only the sign's foot showed
// from in front. `&refuse10=0` = 7.4 m as it was)
const LINE = { pos: V(refuseOn() ? -REFUSE.aside : 0, 0.55, -19.6), height: refuseOn() ? 6.4 : 7.4, zeros: 10, yaw: Math.PI };
/** C5: from behind the line looking back up the aisle toward the glass (a → b crane with the pen; the aim follows the
 *  pen softly, C5_FOLLOW s each side, since the pen climbs bead by bead) */
const C5_FOLLOW = 0.45;
/** over C5's last C5_SETTLE s the aim's follow of the pen eases to a stop (its clock slows to rest: no speed, no kink),
 *  so the shot rests before the cut to C6 (it ran into the cut tilting at 5-6 px a frame; round 3) */
const C5_SETTLE = 0.8;
/** a clock that runs at 1 and eases to a stop over the last w s before `end` (C2: speed 1 → 0, its rate of change
 *  0 at both ends); it stops w/2 short of `end` */
const settleClock = (t: number, end: number, w: number) => {
  if (t <= end - w) return t;
  const x = Math.min(1, (t - (end - w)) / w);
  return end - w + w * (x - x * x * x + 0.5 * x * x * x * x);
};
/** the aim's floor and ceiling are rounded by this much (m): a hard clamp kinks the tilt when it lets go */
const AIM_ROUND = 0.8;
const C5_CAM = { l: { a: V(1.3, 0.9, -26.5), b: V(1.0, 4.6, -25.0), fov: 46 }, p: { a: V(1.1, 0.9, -26.8), b: V(0.9, 4.4, -25.4), fov: 68 } };
/** C6: above the box looking down the line, a still frame (offset from the box; a → b a creep of a few cm): the pen
 *  stops a hair short below it and the rule folds away down the line inside the frame. (It used to pull up and back in
 *  1.1 s as the line folded: a whip.) */
const C6_CAM = { l: { a: V(0.7, 1.1, -1.2), b: V(0.76, 1.16, -1.28), fov: 40 }, p: { a: V(0.6, 1.2, -1.4), b: V(0.65, 1.26, -1.48), fov: 58 } };
const C6_HOLD = 1.1;
/** C6 → C6b: a cut, this long after line 6 ends, back to C5's framing of the whole line (still, a slow creep back by
 *  C6B_BACK m), so the fold reads as a rule folding away (from above the box it was a flash, then an empty frame) */
const C6B_AFTER = 0.05;
const C6B_BACK = 0.35;
/**
 * C6b: THE FOLDING RULE ENDS ABOVE THE READ-ALONG (sweep 10 round 4; the critic's defect 4: the bright gold
 * rule ran down through both rows of "LET THEM THINK I'M / JUST A LITTLE SMART", 173.9-174.8). A cinematographer's
 * graduated filter over the foot of the tall frame: clear above `from` (a share of the frame's height), `alpha` dark
 * from `full` down, so the rule sinks into the dark floor above the line and the two rows stand on it, whatever their
 * width in any language. `alpha: 0`, or `&nd10=0` on the studio URL, = as it was. 16:9 takes the same filter: the rule
 * ran through the middle of its one row (a word gap in English, a glyph in Japanese and Chinese).
 */
const C6B_ND = { l: { from: 0.62, full: 0.79, alpha: 0.9 }, p: { from: 0.6, full: 0.775, alpha: 0.9 } };
const C6_GLOW = 0.6;
/** C7: from the hall at the glass: the room, the printer and its stack (a → b push) */
/** C7: how far the control room's troffer comes up (it was 0.2: a green panel in a black frame; the printer, its stand and
 *  the room show at 0.8) */
const C7_ROOM = 0.8;
const C7_CAM = { l: { a: V(3.2, 1.2, -2.7), b: V(2.9, 1.24, -2.25), tgt: V(1.75, 1.0, 1.4), fov: 38 }, p: { a: V(3.1, 1.05, -3.8), b: V(2.8, 1.1, -3.2), tgt: V(1.7, 1.1, 1.4), fov: 52 } };
/**
 * C7, round 6: "Let them think I'm just a little smart" is the status wall from inside the control room, sharp, the
 * tile CAPABILITY: AS EXPECTED (CHORUS_KIT.tile) in the frame's middle among the green ones: what the engineers will
 * read. Then C8 cranes back from the glass and that wall is one small green window in a hall of violet script. (It
 * was the room from the hall through the glass: the wall soft, the printer a speck, the lower half of the frame
 * black; the critic's defect 15 and AAA row 4.) a → b = the lens from the tile (m; −z is out into the room, −x is
 * toward the COOLING column), `look` = where it aims from the tile. 16:9 holds three columns whole, RIEMANN: IN
 * PROGRESS (it blinks, 0.8 Hz: the panel's own device) beside CAPABILITY: AS EXPECTED. 9:16 holds the two columns to
 * the other side whole, with the panel's header, and keeps the blinking tile out of frame (cut by the edge it read
 * as a flicker). `on: false`, or `&wall10=0` on the studio URL, = as it was.
 */
const C7_WALL = {
  on: true,
  l: { a: V(-0.45, -0.1, -3.05), b: V(-0.36, -0.08, -2.8), look: V(0, -0.13, 0), fov: 30 },
  p: { a: V(-0.49, -0.3, -3.94), b: V(-0.49, -0.25, -3.86), look: V(-0.462, -0.03, 0), fov: 44 },
  aperture: 0.012,
  /** the room's troffer for this shot (C7_ROOM was for the view from the hall) */
  room: 0.35,
  /** THE LOG's grade for this shot, as ch1's shots inside the room (cleaner, less grain and halation than the hall's),
   *  at this exposure: the lit wall fills the frame between two dark hall shots; lower = a calmer step at both cuts,
   *  deeper greens (1 = four times the fold shot before it) */
  exposure: 0.62,
};
let wallQ: boolean | undefined;
function wallOn() {
  if (wallQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    wallQ = !(q && q.get('wall10') === '0');
  }
  return C7_WALL.on && wallQ;
}
/** C8: the crane back and up from the glass: one small green window in the violet hall */
const C8_CAM = { l: { a: V(-0.3, 1.9, -9.5), b: V(-0.7, 2.15, -27), tgt: V(0, 1.7, 0), fov: 34 }, p: { a: V(-0.3, 1.9, -9.5), b: V(-0.55, 2.1, -24.5), tgt: V(0, 1.75, 0), fov: 52 } };
/** C1 in 9:16 (round 8): the read-along stands under the plate camera, not across it. At 0.84 of the height the line
 *  ran over the foot of the camera's ground glass in the foreground (the left of "SIXTEEN" on the blue glass); now it
 *  sits at `place`, under the camera's base, with a graduated filter over the foot of the frame (footND: clear above
 *  `nd.from`, `nd.alpha` dark from `nd.full` down) so the tripod's head and the rack LEDs sink under it, as ch1's
 *  `S1_FOOT_P` and the final's `F1_FOOT_P`. 16:9 is not touched. `on: false`, or `&c1line10=0`, = as it was */
const C1_LINE_P = { on: true, place: 0.89, nd: { from: 0.79, full: 0.87, alpha: 0.62 } };
let c1LineQ: boolean | undefined;
function c1LineOn(portrait: boolean) {
  if (c1LineQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    c1LineQ = !(q && q.get('c1line10') === '0');
  }
  return C1_LINE_P.on && c1LineQ && portrait;
}
/** C1 in 16:9 (round 9; critic 9's defect 4): what 9:16 has. The first line stood at the foot of the plate camera, the
 *  ground glass on SIXTEEN and the tripod behind the words; now it sits at `place`, under the camera's base, on the same
 *  graduated filter over the foot of the frame (`nd`, as C1_LINE_P's). 9:16 is not touched. `on: false`, or
 *  `&c1linel10=0`, = as it was */
const C1_LINE_L = { on: true, place: 0.9, nd: { from: 0.78, full: 0.87, alpha: 0.62 } };
let c1LineLQ: boolean | undefined;
function c1LineLOn(portrait: boolean) {
  if (c1LineLQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    c1LineLQ = !(q && q.get('c1linel10') === '0');
  }
  return C1_LINE_L.on && c1LineLQ && !portrait;
}
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  B0: { l: 0.86, p: 0.82 },
  C1: { l: 0.86, p: 0.84 },
  C2: { l: 0.9, p: 0.86 },
  C3: { l: 0.88, p: 0.86 },
  C4: { l: 0.88, p: 0.86 },
  C5: { l: 0.86, p: 0.84 },
  C6: { l: 0.86, p: 0.84 },
  C6b: { l: 0.86, p: 0.84 },
  C7: { l: 0.86, p: 0.84 },
  C8: { l: 0.86, p: 0.84 },
};

// ---------------------------------------------------------------- shots
type Shot = 'B0' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C6b' | 'C7' | 'C8';
function bounds(T: Ch2Times) {
  return { c1: T.l1 - 0.1, c2: T.l2 - 0.1, c3: T.l3 - 0.1, c4: T.l4 - 0.1, c5: T.l5 - 0.1, c6: T.l6 - 0.1, c6b: T.l6End + C6B_AFTER, c7: T.l6End + C6_HOLD, c8: T.l8 - 0.1 };
}
function shotAt(T: Ch2Times, t: number): Shot {
  const b = bounds(T);
  if (t < b.c1) return 'B0';
  if (t < b.c2) return 'C1';
  if (t < b.c3) return 'C2';
  if (t < b.c4) return 'C3';
  if (t < b.c5) return 'C4';
  if (t < b.c6) return 'C5';
  if (t < b.c6b) return 'C6';
  if (t < b.c7) return 'C6b';
  if (t < b.c8) return 'C7';
  return 'C8';
}

function config(T: Ch2Times, portrait: boolean): WorldCfg {
  const streams: WorldCfg['streams'] = [];
  // B0: overhead along the cold aisle, written away down the hall, staggered through the build
  B0_LINES.z.forEach((z, i) => {
    const t0 = T.start + i * ((T.l1 - T.start - 1.0) / B0_LINES.z.length);
    const n = Math.round((B0_LINES.x1 - B0_LINES.x0) / (B0_LINES.height * 0.95));
    // written toward −x: left to right as seen from the aisle's near end (looking down the hall, −z)
    streams.push({ seed: 61 + i, count: n, origin: V(B0_LINES.x0, B0_LINES.y[i], z), right: V(1, 0, 0), height: B0_LINES.height, t0, t1: t0 + 0.9, intensity: 1.3 });
  });
  // C2: across in front of the glass
  C2_LINES.y.forEach((y, i) => {
    const t0 = T.l2 - 0.25 + i * 0.2;
    const n = Math.round(Math.abs(C2_LINES.x1 - C2_LINES.x0) / (C2_LINES.height * 1.0));
    streams.push({ seed: 71 + i, count: n, origin: V(C2_LINES.x0, y, C2_LINES.z[i]), right: V(-1, 0, 0), height: C2_LINES.height, t0, t1: t0 + 1.9, width: 0.012, intensity: 1.2 });
  });
  // C4: racing down the bell aisle toward side −1 past the near face
  C4_LINES.y.forEach((y, i) => {
    const t0 = i < 4 ? T.l4 - 0.3 + i * 0.14 : T.need - 0.4 + (i - 4) * 0.16;
    streams.push({ seed: 81 + i, count: 90, origin: V(0.5, y, AISLE_Z + C4_LINES.dz[i]), right: V(-1, 0, 0), height: C4_LINES.height, t0, t1: t0 + 1.6, width: 0.014, intensity: 0.95 });
  });
  // C8: the storm: long lines high over the main aisle, written toward the glass
  // C8: the storm: lines of script written across the whole hall, high over the racks, at many depths
  for (let i = 0; i < 10; i++) {
    const t0 = T.l7 - 0.4 + i * 0.32;
    const z = -6 - i * 3.6;
    streams.push({ seed: 91 + i, count: 80, origin: V(-14, 3.4 + (i % 4) * 0.55, z), right: V(1, 0, 0), height: 0.34, t0, t1: t0 + 2.6, intensity: 1.15 });
  }
  const hook = CH2.hook;
  return {
    id: 'ch2',
    era: ERA,
    bells: { cross: 0, rows: 10, sides: [1, -1] },
    line: LINE,
    streams,
    // the hook written word by word with the singing: SIXTEEN on "Sixteen", HOURS on "hours" (stacked in 9:16)
    hooks: hookLine(hook, [[T.sixteen1, T.hours1], [T.hours1, T.in1]], { origin: c1HookOrigin(portrait), height: portrait ? C1_HOOK.height * 0.9 : C1_HOOK.height, up: C1_HOOK.up, stacked: portrait }),
    log: { prints: [], cues: [], tiles: [] },
    ambient: { rails: 0, arcs: 0 },
    fills: [
      { pos: V(-6, 2.9, -25.6), color: '#8A6BFF', power: 7.0, dist: 18 },
      { pos: V(-2.2, 2.4, -25.3), color: '#C9BCFF', power: 2.2, dist: 5 },
    ],
  };
}

// ---------------------------------------------------------------- state
interface State {
  W: ChorusWorld;
  T: Ch2Times;
  /** the bell C4 frames (side −1, nearest the main aisle, on the near block's back face) */
  bell: AlarmBell;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = ch2Times(ctx);
    const W = await ChorusWorld.create(ctx, config(T, ctx.cin.portrait));
    const near = W.row.bells.filter((b) => b.group.position.x < 0 && b.group.position.z > W.aisleZ);
    near.sort((a, b) => b.group.position.x - a.group.position.x);
    ST.set(ctx, { W, T, bell: near[0] ?? W.firstBell() });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.W.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { W, T } = st;
    const cin = ctx.cin;
    const k = cin.portrait ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    const c = chorusState(T, t);

    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 40;
    let focus: number | undefined;
    let aperture = 0.02;
    const k3 = LINE.height / 3;
    const penAt = (tt: number) => {
      const cc = chorusState(T, tt);
      return LINE.pos.y + k3 * W.line.penY(cc.pen.progress, cc.pen.stop, cc.pen.refuse);
    };
    const boxY = LINE.pos.y + LINE.height;
    if (shot === 'B0') {
      const C = B0_CAM[k];
      const u = easeInOutCubic(seg(t, T.start, b.c1));
      pos = C.a.clone().lerp(C.b, u);
      pos.y += B0_LIFT * glide(seg(t, b.c1 - B0_LIFT_DUR, b.c1));
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = 4.5;
      aperture = 0.02;
    } else if (shot === 'C1') {
      const C = C1_CAM[k];
      const u = easeInOutCubic(seg(t, b.c1, b.c2));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(c1HookOrigin(k === 'p'));
      aperture = 0.015;
    } else if (shot === 'C2') {
      const C = C2_CAM[k];
      const u = easeInOutCubic(seg(t, b.c2, b.c3));
      pos = C.a.clone().lerp(C.b, u);
      const ro = W.log.panel.anchor('readout');
      tgt = ro.clone().add(C.aim);
      fov = C.fov;
      const near = pos.distanceTo(V(-1.0, 1.4, C2_LINES.z[1]));
      const far = pos.distanceTo(ro);
      focus = lerp(near, far, smooth(seg(t, T.read - 0.6, T.read - 0.1)));
      aperture = 0.014;
    } else if (shot === 'C3') {
      const C = C3_CAM[k];
      const u = easeInOutCubic(seg(t, b.c3, b.c4));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = lerp(C3_FOCUS[k][0], C3_FOCUS[k][1], smooth(seg(t, T.listening - 0.3, T.word)));
      aperture = 0.012;
    } else if (shot === 'C4') {
      const C = C4_CAM[k];
      const u = easeInOutCubic(seg(t, b.c4, b.c5));
      const card = st.bell.anchor('card');
      pos = card.clone().add(C.a.clone().lerp(C.b, u));
      tgt = card.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(card);
      aperture = 0.012;
    } else if (shot === 'C5') {
      const C = C5_CAM[k];
      const u = glide(seg(t, b.c5, b.c6));
      pos = C.a.clone().lerp(C.b, u);
      // the aim follows the pen softly (it climbs bead by bead: a hard follow jerks the frame on every bead)
      const pen = softFollow((tt) => V(LINE.pos.x, penAt(tt), LINE.pos.z), settleClock(t, b.c6, C5_SETTLE), C5_FOLLOW);
      tgt = V(LINE.pos.x, lerp(LINE.pos.y + 2.5, softMax(pen.y, LINE.pos.y + 2.5, AIM_ROUND) + 0.6, 0.7), LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(pen);
      aperture = 0.02;
    } else if (shot === 'C6' && refuseOn()) {
      // the refusal's frame, as ch1's S6 (heroes/sh-chorus.ts REFUSE_CAM): the whole sign, unlit, the pen gliding up
      // under it; on "won't" it backs down and the sign goes dark. (From above the box the sign's words were out of
      // frame and each bead the pen passed was a one-frame step: the critic's defect 8)
      const R = refuseShot(LINE, k === 'p', glide(seg(t, b.c6, b.c6b)));
      ({ pos, tgt, fov, focus, aperture } = R);
    } else if (shot === 'C6') {
      // (as it was, `&refuse10=0`)
      const C = C6_CAM[k];
      const box = V(LINE.pos.x, boxY, LINE.pos.z);
      const u = glide(seg(t, b.c6, b.c6b));
      pos = box.clone().add(C.a.clone().lerp(C.b, u));
      tgt = box.clone().add(V(0, -0.5, 0));
      fov = C.fov;
      focus = pos.distanceTo(box);
      aperture = 0.016;
    } else if (shot === 'C6b') {
      // C5's last framing of the whole line, still (a slow creep back): the rule folds away down it
      const C = C5_CAM[k];
      const back = V(0, 0, -C6B_BACK * glide(seg(t, b.c6b, b.c7)));
      pos = C.b.clone().add(back);
      tgt = V(LINE.pos.x, LINE.pos.y + LINE.height * 0.55, LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
    } else if (shot === 'C7' && wallOn()) {
      // the status wall from inside the control room, sharp: every tile green, CAPABILITY: AS EXPECTED in the middle of
      // the frame (C7_WALL). What the engineers will read in the morning
      const C = C7_WALL[k];
      const tile = W.log.panel.anchor(CHORUS_KIT.tile);
      const u = glide(seg(t, b.c7, b.c8));
      pos = tile.clone().add(C.a.clone().lerp(C.b, u));
      tgt = tile.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(tile);
      aperture = C7_WALL.aperture;
    } else if (shot === 'C7') {
      // (as it was, `&wall10=0`)
      const C = C7_CAM[k];
      const u = easeInOutCubic(seg(t, b.c7, b.c8));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(HALL.slots.stack) + 0.4;
      aperture = 0.02;
    } else {
      const C = C8_CAM[k];
      const u = glide(seg(t, b.c8, T.end));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.016;
    }
    // (no handheld shake and no bump on the beat: the frame holds still, the light moves inside it)
    cin.shot(pos, tgt, { fov, focus, aperture });

    W.update(ctx, sub, {
      c,
      breath: c.cue.i,
      violet: VIOLET,
      field: { violet: VIOLET },
      exposure: shot === 'C8' ? 3.2 : 2.0,
      ambientGain: shot === 'C8' ? 1.35 : 1.1,
      hookGain: shot === 'C1' ? 1 : 0,
      listenAt: V(-0.2, 2.2, W.aisleZ),
      lineShow: shot === 'C5' || shot === 'C6' || shot === 'C6b' ? 1 : 0.0001,
      lineGlow: shot === 'C6' ? (refuseOn() ? REFUSE_CAM.glow : C6_GLOW) : 1,
      lineGloss: shot === 'C6' ? 1 : 0,
      roomLight: shot === 'C7' ? (wallOn() ? C7_WALL.room : C7_ROOM) : 0.2,
      haze: shot === 'C3' || shot === 'C4' ? 1.25 : 1.05,
      fills: shot === 'C3' || shot === 'C4' ? [1, 1] : [0, 0],
      // B0: the floor mirrors the aisle's light, so the frame's lower half isn't a black void (sweep 8)
      reflect: shot === 'B0' ? B0_REFLECT : undefined,
      bays: shot === 'C3' || shot === 'C4' ? 1 : 0,
      penLights: shot === 'C2' || shot === 'C4' ? 1 : 0,
      bellShine: shot === 'C3' || shot === 'C4' ? BELL_SHINE : 1,
      streams: undefined,
    });
    if (shot === 'C7' && wallOn()) gradeLog(cin, { exposure: C7_WALL.exposure });
    else gradeExposure(cin, {});
    cin.grade.bloom += 0.15 * c.cue.i + 0.1 * c.cue.hook;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    const cin = ctx.cin;
    if (!st) return;
    const shot = shotAt(st.T, t);
    if (shot === 'C1' && c1LineOn(cin.portrait)) footND(cin, C1_LINE_P.nd);
    if (shot === 'C1' && c1LineLOn(cin.portrait)) footND(cin, C1_LINE_L.nd);
    if (shot === 'C6b') footND(cin, cin.portrait ? C6B_ND.p : C6B_ND.l);
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS };
    const shot = shotAt(st.T, t);
    const lp = LYRIC_PLACE[shot];
    const place = shot === 'C1' && c1LineOn(P) ? C1_LINE_P.place : shot === 'C1' && c1LineLOn(P) ? C1_LINE_L.place : P ? lp.p : lp.l;
    // (a lone word on a row: a width keyed to the line's text, lyric-width.ts)
    return { ...CHORUS, place, pulse: 0.45, width: lineWidth(ctx.clock, t, P) };
  },
};
export default section;
