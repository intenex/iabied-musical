import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { ROOM, LABEL_ROOM, SWAP_EASE, flag10 } from '../look.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { HUD } from '../../../hud.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import type { RoomState } from '../../../heroes/pc-room.ts';
import { GAUGE, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';
import { SHARED, HOOK, FINAL } from '../copy.ts';
import type { PcSet } from './hook-set.ts';
import { DOOR_GLASS, SIXTY_FIVE_LAG, doorGlassLamp } from './hook-set.ts';
import type { HookT } from './hook-time.ts';

/**
 * The HOOK's and the FINAL's shots (builder B): the same choreography on THE
 * GAUGE, different angles in the final, and the final's last shot is the
 * pull-back to the AI MIND twin. Shots are chosen from sub.frameT and move on
 * sub.t (docs/07-cinema.md). Every shot starts on a named word (hook-time.ts).
 *
 * Tweakable constants (seconds, metres, degrees):
 */
/** whiteout on "Gone.": this many output frames at full white, then it falls off over GONE_FLASH_FALL */
export const GONE_FLASH_FRAMES = 2;
export const GONE_FLASH_FALL = 0.35;
/** the whiteout never wipes its own word (sweep 10 round 4): it is composited UNDER the lyric plate, so "GONE." is on
 *  screen from the frame it is sung, and it stops at `peak` of full white, so the dial and the red lamp stay faintly
 *  there instead of four blank cream frames. `&fix11=0` = full white over everything, as before */
export const GONE_FLASH = { under: flag10('fix11'), peak: 0.86 };
/** GONE's slow push over the shot (fraction of the distance; mv-14: the handheld shake on "Gone." is gone, the whiteout
 *  and the needle's kick carry the hit) */
export const GONE_PUSH = 0.05;
/** the macro lenses: aperture radius (m) for the tubes and the dial */
export const AP_NIXIE = 0.0032;
/** the nixie macro in 9:16: the lens's distance from the tubes (m) and how much of the shot's sideways drift it keeps
 *  (lens, aim): far enough that all five tubes fit the tall frame (at 0.92 with 0.4 / 0.12 of the drift the row was
 *  wider than the frame and the 6 the line lands on was half off the right edge, 95.6-96.9 and 238.8-240.4) */
export const NIXIE_P = { dist: 1.12, drift: 0.2, aimDrift: 0.06 };
/** 16:9: how far the lens stands from the tubes (m) on NIXIES / F-NIXIES (`dist`) and where the pushes of RUN and F-RUN
 *  come to rest (`run`, `fRun`: the lens's offset from the middle tube; z is the distance). Sweep 10 round 3: at 0.33 the
 *  frame was 31 cm wide and the row of five envelopes is 34, so the push ended with the "1" cut in half by the left edge
 *  and the "5" by the right as "sixty-five" landed (the film's key number read 0 0 6 5); at 0.4 all five envelopes stand
 *  inside the frame with a little red felt each side. `&fix10=0` = the old rests */
const FIX10 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('fix10') === '0');
export const NIXIE_L = FIX10
  ? { dist: 0.39, run: [0.012, -0.03, 0.4], runAim: 0.004, fRun: [-0.008, 0.06, 0.4] }
  : { dist: 0.36, run: [0.03, -0.03, 0.33], runAim: 0.01, fRun: [-0.02, 0.06, 0.34] };
export const AP_DIAL = 0.0026;
/** the room's even fill in the hook (as intro and v1, the room at night: the gauge's own lamp and tubes make the picture) */
export const HOOK_FILL = 0.45;
/** the hooded lamp over the gauges (A's room state gaugeLight; 1 blows out the cream dial) */
export const GAUGE_LAMP = 0.75;
/** the warm desk lamp on the manual in MATH (lux on the page; hook-set.ts DESK_LAMP) */
export const MATH_DESK_LUX = 0.9;
/** 9:16, F-PULL's hold (sweep 10 round 8, critic 8 row 9; `&desk13=0` = before): the bottom 40% of the phone's frame
 *  was near-black desk. The same warm desk lamp (hook-set DESK_LAMP) comes up on the open manual as the pull-back lands,
 *  so the manual and the desk read as the room's foreground under the two dials. `lux` on the page, `rise` s from the
 *  landing. 16:9 is untouched (its hold has no desk in frame) */
export const HOLD_DESK_P = { on: flag10('desk13'), lux: 0.6, rise: 1.5 };
/**
 * The film's grounding (look.ts FILM_LOOK) on THE GAUGE (sweep 10 round 3). `contact`: the short cast shadow, on every shot
 * that shows a dial under its glass (all but MATH's desk): at the film's 0.6 the glass's rim threw a heavy black ring round
 * the dial (103, 112). `macro`: the crease on the shots in `macroShots`, where the dial fills the frame: at the film's
 * 12 mm reach the dial's edge drew a hard black arc under the bezel and the needle wore a wide halo (106); a 4 mm reach
 * at 0.3 leaves a soft shade under the flags and the needle.
 */
export const GAUGE_GROUND = { contact: 0, macro: { ao: 0.3, aoRadius: 0.004 }, macroShots: ['HAIR', 'LINE', 'F-LINE', 'F-DIAL'] };
/**
 * The film curve on the nixie tubes (sweep 10 round 3): the shared look's `film` (a filmic shoulder: a digit's core goes
 * hot and pale, its halo stays orange, the glass and the backplate behind it go deep), which the film as a whole leaves
 * off because it takes the dim room toward black. Here the tubes are the picture. `full`: the shots that are the tubes
 * from their first frame; `ramp`: the pushes that start wide on the whole gauge and end on the tubes, where the curve
 * comes in with the push (0 at the shot's first frame, all of it at its last). `&look10=0` shows the shots without it.
 */
export const NIXIE_FILM = { film: 0.6, contrast: 1.2, full: ['NIXIES', 'F-NIXIES'], ramp: ['RUN', 'F-RUN'] };
const LOOK10 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('look10') === '0');
/** the grade's contrast for the gauge shots */
export const GRADE_CONTRAST = 1.16;
/** the grade's exposure for the gauge shots */
export const GRADE_EXPOSURE = 0.92;
/** the fluorescent master during B's gauge shots (A's room state lights) */
export const HALL_LIGHTS = 0.5;
/** pc-room's light knobs in the lit hook (as def, v1 and the intro): the hall's own reflections, the ceiling glow */
export const ROOM_ENV = true;
export const CEILING_GLOW = 1;
/** …and in the final's dark room: the hall's reflections only (they go dark with its tubes; no ceiling glow) */
export const FINAL_ROOM_ENV = true;
/** the final's pull-back to the AI MIND twin: starts this long after "But", lands this long before "AI" (as its tag
 *  comes up) */
export const PULL_LEAD = 0.1;
export const PULL_LAND = 0.2;
/** a whole gauge's frame height in 16:9 (m): the 0.81 m instrument high in frame, the lyric under it */
export const WHOLE_H = 1.1;
/** the lyric's place under a whole gauge (fraction of the frame height) */
export const LOW_UNDER = 0.92;
/** the final's SAFE close-up: frame height (m) in 16:9 */
export const F_SAFE_H = 0.42;
/** MATH (the slide rule on the desk) cuts to LINE (the dial framed high, the red line brushed on) this long before
 *  "where" (mv-14: it was a whip-crane from the desk up to the dial); MATH's push toward the table (m) */
export const MATH_CUT_LEAD = 0.45;
export const MATH_PUSH = 0.03;
/** LINE: after the brush (from "line" + 0.3) the camera creeps in this much (m: 16:9, 9:16), at rest by "But" */
export const LINE_CREEP = { land: 0.025, port: 0.04 };
/** 9:16, LINE and AI-MIND (the hook) and F-DIAL and F-PULL's start (the final) (sweep 10 round 4; `&line11=0` = before):
 *  the frame stood so high that the counter's tubes over the dial peeked into its top, cut by the edge and by the
 *  frame's left side, and read "0 0 0 6". The frame now stands `drop` m lower, so its top lies between the digits and
 *  the dial's bezel: no digit in frame, and the two lamps under the dial with their SAFE / GONE plates come in whole
 *  at the foot. The lyric keeps its place on the instrument (over the dial's foot), which is now `place` of the
 *  frame's height (it was 0.83, the kit's 'low'); AI-MIND and F-PULL start their lyric's move from the same value.
 *  Don't drop further: the CALCULATED IN ADVANCE chip stands over the red line's tip and needs the room above the
 *  bezel. The final's F-DIAL takes the hook's frame whole (0.36 m wide; its own was 0.31 m, too narrow for the two
 *  plates: SAFE was cut by the left edge). */
export const LINE_P11 = { on: flag10('line11'), drop: 0.105, place: 0.64 };
const LINE_DROP = LINE_P11.on ? LINE_P11.drop : 0;
/** the final's F-LINE (the red stroke in close-up) cuts to F-DIAL (the whole dial) this long before "where" */
export const F_LINE_CUT_LEAD = 0.1;
/** RUN / F-RUN: the move onto the tubes lands this long after "sixty-five" (so the count reads still) */
export const RUN_LAND = 1.4;
/**
 * AI MIND (hook: "But nobody knows the line for an AI mind."; review-b 3, it was a soft truck onto a blank wall): a
 * matched CUT on "But" from LINE's last pose to the same framing on the AI MIND twin (the same dial: no red line), held
 * while its tubes strike on "knows" (hook-set.ts TWIN_STRIKE_LAG); then ONE slow pull back, from AIM_PULL_FROM after
 * "knows" to AIM_PULL_LAND before "AI", onto the whole twin and its AI MIND plate (the distance eased geometrically,
 * so the widening reads even); then a creep in of AIM_CREEP (fraction of the distance) to the line's end.
 */
export const AIM_PULL_FROM = 0.9;
export const AIM_PULL_LAND = 0.3;
export const AIM_CREEP = 0.015;
/** …where it lands. 9:16: the whole twin (its width plus AIM_SIDE_P each side), the frame's top AIM_TOP_P (m) over the
 *  housing. 16:9 can't hold the whole 0.81 m twin without its lit neighbours (the reactor's gauge left, the reactor's
 *  curse lamps right, 0.9 m apart), so it lands on the plate, the tubes and the dial: frame height AIM_H (m), the
 *  top AIM_TOP (m) over the housing, the centre AIM_RIGHT (m) right of the twin's */
export const AIM_SIDE_P = 0.08;
export const AIM_TOP_P = 0.05;
export const AIM_H = 0.68;
export const AIM_TOP = 0.02;
export const AIM_RIGHT = -0.09;
/** …the lyric there (fraction of the frame height; it eases there with the pull): 9:16 under the twin's housing,
 *  16:9 over the dial's foot, under its print */
export const AIM_UNDER = 0.95;
export const AIM_UNDER_P = 0.9;
/** HAIR cuts away this long before the next line's first word, so "A hair between safe and gone." is never lifted out of
 *  the way of that line (the kit's read-ahead, 0.4 s) up over the dial's 10,000 */
export const HAIR_CUT_LEAD = 0.42;
/** the gauge's lines sit on the room's engraved label (look.ts: traffolyte): the bright dial needed it. Sweep 8: nixie-orange
 *  caps on a soft dark smudge read poorly over the cream dial, and in 9:16 "But nobody knows" was orange on beige */
export const DUET_LABEL = { font: 'plate', theme: 'traffolyte' } as const;
/** the HAIR bracket draws in on "hair", over this long */
export const BRACKET_DUR = 0.45;
/** the HAIR flags' names come up this long after each flag starts to swing in (so both are named before "A hair…") */
export const FLAG_NAME_LAG = 0.45;
/**
 * 16:9, a whole dial framed HIGH (the end of MATH's crane, the end of F-LINE): the frame's height (m) and its top
 * (gauge cm above the dial centre, room for CALCULATED IN ADVANCE over the rim). The read-along runs on ONE row
 * (DIAL_HIGH_WIDTH of the frame) at DIAL_HIGH_PLACE, under the dial face and above the SAFE/GONE lamps, so it never
 * covers the dial's print (director r2 note 2).
 */
export const DIAL_HIGH_H = 0.48;
export const DIAL_HIGH_TOP = 15.4;
export const DIAL_HIGH_PLACE = 0.9;
export const DIAL_HIGH_WIDTH = 0.92;
/** 16:9: the read-along's width in the shots that carry "Ten thousand sparks make ten thousand and six." and "…ten thousand
 *  sixty-five." (NIXIES, SAFE, RUN and their F- twins), so each breaks after MAKE: "TEN THOUSAND SPARKS MAKE / TEN THOUSAND
 *  AND SIX." At the default 0.72 the number, the song's point, was left alone on row 2 (review-c No. 14 item 1). It
 *  must stay over "TEN THOUSAND SPARKS MAKE" (0.46 of the frame) and under "…MAKE TEN" (0.51). 9:16 keeps its own. */
export const TEN_K_WIDTH = 0.485;
/** F-LINE (16:9) opens on the whole red stroke in close-up: frame height (m); the stroke rides high, the lyric under it */
export const F_LINE_H = 0.125;
/**
 * F-PULL's hold, the final's last image: BOTH dials whole, the reactor's (red line) and the AI MIND's (none), in one
 * frame (director r2 note 4 + 9:16 addendum). Frame height (m) per aspect, and the frame's centre (m right of the
 * midpoint between the gauges) in 16:9 (the callout takes the right-hand side).
 */
/** Sweep 10 round 8 (`&edge13=0` = before: 1.2 and 0.31, the tag right of the twin): at 0.31 the hold's right edge cut
 *  the REACTOR curse panel's lit lamps and names ("NARROW MA", "FEEDS ITS", "COMPLICAT") and a lit tile ("CAN'T THINK /
 *  CAN'T"), the brightest things in the film's last sung image. Now the pair stands in the middle of a slightly closer
 *  frame, the lamp column just out of it (its glow still falls on the wall from the right), and the twin's tag sits
 *  between the dials (`HOLD_TAG_LEFT`), a leader to its ring. The lamp column's bezels start 0.31 m right of the
 *  twin's housing: keep the frame's right edge inside that */
export const HOLD13 = flag10('edge13');
export const HOLD_H = HOLD13 ? 1.1 : 1.2;
export const HOLD_HP = 2.5;
export const HOLD_RIGHT = HOLD13 ? -0.03 : 0.31;
export const HOLD_TAG_LEFT = HOLD13;
/** …and in 9:16 (both dials whole, the twin's ring 64 px inside the right edge), with the frame's top this far (m) above
 *  the gauges' centre: the UNIT 4 header and the tags above the pair, the lyric and the desk below */
export const HOLD_RIGHT_P = 0.04;
export const HOLD_TOP_P = 1.16;
/** …and the lyric there (9:16, fraction of the frame height): on the dark desk front under the pair */
export const PULL_PLACE_P = 0.93;
/** F-PULL's tags: the reactor's RED LINE tag (9:16) this long after "line", the AI MIND's ring and NO RED LINE this long
 *  after "AI" ("…the LINE for an AI mind") */
export const RED_TAG_LAG = 0.05;
export const AI_TAG_LAG = -0.15;

type Mode = 'hook' | 'final';
type Cam = { pos: THREE.Vector3; target: THREE.Vector3; fov: number; aperture: number; roll: number; focus?: number };
interface Shot {
  id: string;
  t0: number;
  t1: number;
  cam(t: number, u: number, out: Cam): void;
  /** the lyric's look in 16:9, and in 9:16 when it differs */
  look?: LyricLook;
  lookP?: LyricLook;
  /** …or a look that moves with the shot (overrides look/lookP) */
  lookAt?(t: number, portrait: boolean): LyricLook;
}

export interface ShotKit {
  mode: Mode;
  set: PcSet;
  T: HookT;
  shots: Shot[];
  start: number;
  end: number;
  shotAt(t: number): Shot;
  prepare(ctx: SectionCtx, t: number): void;
  update(ctx: SectionCtx, sub: SubFrame): void;
  shutter(t: number): number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** dark ink for HUD marks over the cream dial face */
const INK = '#1B1A17';

export function gaugeShots(ctx: SectionCtx, set: PcSet, mode: Mode): ShotKit {
  const T = mode === 'hook' ? set.H : set.F;
  const [start, end] = ctx.clock.range(mode);
  const portrait = () => ctx.cin.portrait;
  const NIX = set.at('nixies');
  const DIAL = set.at('dial');
  const CEN = set.at('center');
  const SAFE = set.at('safe');
  const TWD = set.at('dial', true);
  const TWC = set.at('center', true);
  const HAIRP = set.dialAt(10036, GAUGE.dial.r * 0.86);
  const LINEP = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.78);
  /** the gauge housing's bottom edge (world y) */
  const GAUGE_BOTTOM = CEN.y - (GAUGE.h / 2) * ROOM_SCALE;
  /** the whole reactor gauge, a little from the left (so the AI twin on the right stays out of the hook) */
  const wholeGauge = (p: boolean, tight = 0) => {
    const fov = p ? 34 : 30;
    // frame height to fit (portrait fits the width); `tight` 0..1 closes in to just the instrument
    const h = p ? lerp(0.64 / ctx.cin.camera.aspect, 1.0, tight) : lerp(WHOLE_H, WHOLE_H - 0.08, tight);
    const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    // aimed low: the gauge rides high, the plain panel under it keeps the lyric zone clear of the lamps; in 16:9
    // aimed left of it too, so the frame's right edge stops short of the AI twin (its plate starts at x ≈ 0.14)
    const halfW = (h / 2) * ctx.cin.camera.aspect;
    const target = V(p ? CEN.x : Math.min(CEN.x, 0.12 - halfW), CEN.y + 0.405 - h * 0.44, CEN.z);
    return { pos: V(target.x - 0.16, target.y + 0.03, target.z + dist), target, fov };
  };
  /** 16:9: the whole dial framed high, its face clear of the one-row lyric under it (DIAL_HIGH_*) */
  const dialHigh = () => {
    const fov = 30;
    const dist = DIAL_HIGH_H / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const target = V(DIAL.x + 0.01, DIAL.y + DIAL_HIGH_TOP * ROOM_SCALE - DIAL_HIGH_H / 2, DIAL.z);
    return { pos: V(target.x + 0.04, target.y, target.z + dist), target, fov };
  };
  /** F-PULL's hold: both gauges' dials whole in one frame, the lyric under them (16:9: the callout on the right; 9:16: above) */
  const holdFrame = (p: boolean) => {
    const fov = p ? 36 : 32;
    const h = p ? HOLD_HP : HOLD_H;
    const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const midX = (CEN.x + TWC.x) / 2;
    // 16:9: the gauges' plates high (their tops just under the frame's top), the lyric's row under the housings;
    // 9:16: the pair a little above the middle, the tags over them, the lyric over the desk below
    const target = p ? V(midX + HOLD_RIGHT_P, CEN.y + HOLD_TOP_P - h / 2, CEN.z) : V(midX + HOLD_RIGHT, CEN.y + 0.47 - h / 2, CEN.z);
    return { pos: V(target.x, target.y + 0.02, target.z + dist), target, fov };
  };
  /** the nixie row in macro (portrait: the row low in frame, plain panel above it for the lyric) */
  const nixieCam = (p: boolean, dx: number, dy: number, o: Cam) => {
    o.pos.set(NIX.x + dx * (p ? NIXIE_P.drift : 1), NIX.y - 0.035 + dy, NIX.z + (p ? NIXIE_P.dist : NIXIE_L.dist));
    o.target.set(NIX.x + dx * (p ? NIXIE_P.aimDrift : 0.25), NIX.y + (p ? 0.075 : -0.004), NIX.z);
    o.fov = p ? 34 : 30;
    o.aperture = AP_NIXIE;
  };
  const shots: Shot[] = [];
  const add = (s: Shot) => shots.push(s);
  /** LINE's last pose (AI-MIND cuts to it, moved onto the twin) */
  const mathEnd: Cam = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, aperture: 0, roll: 0 };
  if (mode === 'hook') {
    add({
      id: 'NIXIES',
      t0: -Infinity,
      t1: T.safe,
      cam(t, u, o) {
        const k = minJerk(seg(t, start, T.safe));
        nixieCam(portrait(), lerp(0.12, -0.05, k), 0, o);
        o.roll = -0.02;
      },
      look: { place: 'low', width: TEN_K_WIDTH },
      lookP: { place: 'high' },
    });
    add({
      id: 'SAFE',
      t0: T.safe,
      t1: T.h3,
      cam(t, u, o) {
        // the whole instrument, held still: 10,006 on the tubes and SAFE lit under them, one read (the twin stays out)
        const f = wholeGauge(portrait());
        o.pos.copy(f.pos);
        o.target.copy(f.target);
        o.fov = f.fov;
        o.aperture = 0.004;
        o.roll = 0;
      },
      look: { place: LOW_UNDER, width: TEN_K_WIDTH },
      lookP: { place: LOW_UNDER },
    });
    add({
      id: 'RUN',
      t0: T.h3,
      t1: T.gone,
      cam(t, u, o) {
        const p = portrait();
        const k = minJerk(seg(t, T.h3, T.h3SixtyFive + RUN_LAND));
        if (p) {
          // 9:16: the instrument held (a slow drift in, no push onto the tubes: the two-line lyric needs the panel)
          const f = wholeGauge(true, 0);
          o.pos.copy(f.pos).add(V(0.03 * k, 0, -0.09 * k));
          o.target.copy(f.target);
          o.fov = f.fov;
          o.aperture = 0.004;
        } else {
          const f = wholeGauge(false);
          const b = V(NIX.x + NIXIE_L.run[0], NIX.y + NIXIE_L.run[1], NIX.z + NIXIE_L.run[2]);
          o.pos.lerpVectors(f.pos, b, k);
          o.target.lerpVectors(f.target, V(NIX.x + NIXIE_L.runAim, NIX.y - 0.005, NIX.z), k);
          o.fov = 30;
          o.aperture = lerp(0.004, AP_NIXIE, k);
        }
        o.roll = -0.015 * k;
      },
      look: { place: LOW_UNDER, width: TEN_K_WIDTH },
      lookP: { place: LOW_UNDER },
    });
  } else {
    add({
      id: 'F-OPEN',
      t0: -Infinity,
      t1: T.h1Make,
      cam(t, u, o) {
        // the dark room after "Shut it down": THE GAUGE strikes again, seen from the left along the board
        const p = portrait();
        const k = minJerk(u);
        const f = wholeGauge(p);
        o.pos.copy(f.pos).add(V(-0.35 + 0.15 * k, 0.02, 0.25 - 0.15 * k));
        o.target.copy(f.target);
        o.fov = f.fov;
        o.aperture = 0.006;
        o.roll = 0.01;
      },
      look: { place: LOW_UNDER, width: TEN_K_WIDTH },
      lookP: { place: LOW_UNDER },
    });
    add({
      id: 'F-NIXIES',
      t0: T.h1Make,
      t1: T.safe,
      cam(t, u, o) {
        const k = minJerk(u);
        nixieCam(portrait(), lerp(-0.12, 0.03, k), 0.05, o);
        o.roll = 0.02;
      },
      look: { place: 'low', width: TEN_K_WIDTH },
      lookP: { place: 'high' },
    });
    add({
      id: 'F-SAFE',
      t0: T.safe,
      t1: T.h3,
      cam(t, u, o) {
        // the SAFE lamp burning green on its engraved plate, the dial's lower half above it, panel below for the lyric
        const p = portrait();
        const fov = p ? 34 : 30;
        const h = p ? 0.5 : F_SAFE_H;
        const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
        o.target.set(SAFE.x + (p ? 0.02 : 0.07), SAFE.y + 0.02 + (p ? 0.04 : 0), SAFE.z);
        o.pos.set(o.target.x + 0.07, o.target.y + 0.03, SAFE.z + dist * (1 - 0.05 * minJerk(u)));
        o.fov = fov;
        o.aperture = 0.003;
        o.roll = 0;
      },
      look: { place: LOW_UNDER, width: TEN_K_WIDTH },
      lookP: { place: LOW_UNDER },
    });
    add({
      id: 'F-RUN',
      t0: T.h3,
      t1: T.gone,
      cam(t, u, o) {
        const p = portrait();
        const k = minJerk(seg(t, T.h3, T.h3SixtyFive + RUN_LAND));
        if (p) {
          const f = wholeGauge(true, 0);
          o.pos.copy(f.pos).add(V(0.25 * (1 - k), -0.05, -0.06));
          o.target.copy(f.target);
          o.fov = f.fov;
          o.aperture = 0.004;
        } else {
          o.pos.set(NIX.x + NIXIE_L.fRun[0], NIX.y - lerp(0.25, NIXIE_L.fRun[1], k), NIX.z + lerp(0.75, NIXIE_L.fRun[2], k));
          o.target.set(NIX.x, NIX.y - lerp(0.05, 0.004, k), NIX.z);
          o.fov = 30;
          o.aperture = AP_NIXIE;
        }
        o.roll = 0.01;
      },
      look: { place: LOW_UNDER, width: TEN_K_WIDTH },
      lookP: { place: LOW_UNDER },
    });
  }
  // the shared middle: GONE, HAIR, then MATH (hook) or LINE (final)
  add({
    id: 'GONE',
    t0: T.gone,
    t1: T.h5,
    cam(t, u, o) {
      // GONE burning red under the ringing needle; a slow push, no shake (the whiteout and the needle carry the hit)
      const p = portrait();
      const side = mode === 'hook' ? 1 : -1;
      const h = p ? 0.42 / ctx.cin.camera.aspect : 0.6;
      const fov = p ? 34 : 32;
      const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
      o.target.set(DIAL.x + side * 0.03, GAUGE_BOTTOM + h * 0.3, DIAL.z);
      o.pos.set(o.target.x + side * 0.16, o.target.y + 0.06, DIAL.z + dist * (1 - GONE_PUSH * minJerk(u)));
      o.fov = fov;
      o.aperture = 0.004;
      o.roll = side * 0.035;
    },
    look: { place: LOW_UNDER },
  });
  add({
    id: 'HAIR',
    t0: T.h5,
    t1: T.h7 - HAIR_CUT_LEAD,
    cam(t, u, o) {
      // the dial's top in macro: the flags at 10,006 and 10,065 a hair apart, a little above centre so the
      // lyric falls between the 10,000 numeral and the hub
      const p = portrait();
      const k = minJerk(seg(t, T.h5, T.h6Gone + 0.4));
      const side = mode === 'hook' ? 1 : -1;
      o.target.copy(HAIRP);
      o.target.y -= p ? 0.03 : 0.012;
      o.pos.set(HAIRP.x + side * 0.025, o.target.y - 0.04, HAIRP.z + (p ? lerp(0.4, 0.33, k) : lerp(0.27, 0.2, k)));
      o.fov = p ? 32 : 28;
      o.aperture = AP_DIAL;
      o.roll = -side * 0.02;
    },
    look: { place: 'low' },
  });
  if (mode === 'hook') {
    add({
      id: 'MATH',
      t0: T.h7 - HAIR_CUT_LEAD,
      t1: T.h7Where - MATH_CUT_LEAD,
      cam(t, u, o) {
        // TABLE 4-1 and the slide rule on the open manual ("the math": the slide runs, the cursor settles, 10,065 is
        // circled), a slow push toward the table; then a CUT up to the dial (mv-14: it was a whip-crane)
        const p = portrait();
        const n = set.manual.normal();
        const tbl = set.manual.boxAt('L', 'table');
        const down = new THREE.Vector3(0, -1, 0).applyQuaternion(set.manual.group.quaternion);
        const d0 = p ? 0.5 : 0.3;
        o.pos.copy(tbl).addScaledVector(n, d0 - MATH_PUSH * minJerk(u)).addScaledVector(down, d0 * 0.35);
        o.target.copy(tbl);
        o.fov = p ? 34 : 30;
        o.aperture = 0.0025;
        o.roll = 0;
      },
      // 16:9: one row, low, as LINE has it (over the slide rule on the desk, then under the dial's face)
      look: { place: DIAL_HIGH_PLACE, width: DIAL_HIGH_WIDTH },
      lookP: { place: 'low' },
    });
    add({
      id: 'LINE',
      t0: T.h7Where - MATH_CUT_LEAD,
      t1: T.h8,
      cam(t, u, o) {
        // the dial, held still while the red line is brushed on at 10,065 ("where that line is"): 16:9 the whole dial
        // framed high, the lyric's one row under its face (director r2 note 2); 9:16 the dial's upper half over the
        // lyric. Then a slow creep in, at rest by "But" (AI-MIND cuts to this pose on the twin)
        const p = portrait();
        const fov = p ? 34 : 30;
        if (p) {
          const h = 0.36 / ctx.cin.camera.aspect;
          const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
          o.target.set(DIAL.x + 0.035, DIAL.y + 0.02 - LINE_DROP, DIAL.z);
          o.pos.set(o.target.x + 0.05, o.target.y - 0.02, DIAL.z + dist);
        } else {
          const f = dialHigh();
          o.target.copy(f.target);
          o.pos.copy(f.pos);
        }
        o.pos.z -= (p ? LINE_CREEP.port : LINE_CREEP.land) * minJerk(seg(t, T.h7Line + 0.3, T.h8));
        o.fov = fov;
        o.aperture = 0.0035;
        o.roll = 0;
      },
      look: { place: DIAL_HIGH_PLACE, width: DIAL_HIGH_WIDTH },
      lookP: { place: LINE_P11.on ? LINE_P11.place : 'low' },
    });
    /** where AI-MIND lands on the twin, its plate high in frame (AIM_*) */
    const twinWhole = (p: boolean) => {
      const fov = p ? 34 : 30;
      const h = p ? (GAUGE.w * ROOM_SCALE + 2 * AIM_SIDE_P) / ctx.cin.camera.aspect : AIM_H;
      const top = TWC.y + (GAUGE.h / 2) * ROOM_SCALE + (p ? AIM_TOP_P : AIM_TOP);
      return { target: V(TWC.x + (p ? 0 : AIM_RIGHT), top - h / 2, TWC.z), dist: h / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2)), fov };
    };
    const shift = V(TWD.x - DIAL.x, TWD.y - DIAL.y, TWD.z - DIAL.z);
    const dir0 = new THREE.Vector3();
    add({
      id: 'AI-MIND',
      t0: T.h8,
      t1: Infinity,
      cam(t, u, o) {
        const p = portrait();
        // the cut: LINE's last pose moved onto the twin (the same dial, the same framing; its red line missing)
        const m = shots.find((x) => x.id === 'LINE')!;
        m.cam(T.h8 - 1e-4, 1, mathEnd);
        const t0 = mathEnd.target.clone().add(shift);
        const d0 = mathEnd.pos.distanceTo(mathEnd.target);
        dir0.subVectors(mathEnd.pos, mathEnd.target).normalize();
        // the pull back along the same line of sight onto the whole twin
        const w = twinWhole(p);
        const k = minJerk(seg(t, T.h8Knows + AIM_PULL_FROM, T.h8AI - AIM_PULL_LAND));
        o.target.lerpVectors(t0, w.target, k);
        const dist = d0 * Math.pow(w.dist / d0, k) * (1 - AIM_CREEP * smooth(seg(t, T.h8AI - AIM_PULL_LAND, T.h8End)));
        o.pos.copy(o.target).addScaledVector(dir0, dist);
        o.fov = lerp(mathEnd.fov, w.fov, k);
        o.aperture = 0.0035;
        o.roll = 0;
      },
      // the lyric starts where LINE has it (9:16 'low' is 0.83: no hop at the cut) and eases under the twin's housing with the pull
      lookAt: (t, p) => {
        const k = minJerk(seg(t, T.h8Knows + AIM_PULL_FROM, T.h8AI - AIM_PULL_LAND));
        return p ? { place: lerp(LINE_P11.on ? LINE_P11.place : 0.83, AIM_UNDER_P, k) } : { place: lerp(DIAL_HIGH_PLACE, AIM_UNDER, k), width: DIAL_HIGH_WIDTH };
      },
    });
  } else {
    add({
      id: 'F-LINE',
      t0: T.h7 - HAIR_CUT_LEAD,
      t1: T.h7Where - F_LINE_CUT_LEAD,
      cam(t, u, o) {
        // the painted red line in close-up, drifting slowly down the stroke; then a CUT to the whole dial (F-DIAL) for
        // "where that line is" (mv-14: it was a fast pull-back, 4× out in under a second)
        const p = portrait();
        const k = minJerk(u);
        if (p) {
          // 9:16: along the stroke in macro, rim inwards, the lyric under it
          const rim = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.98), inner = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.62);
          const tp = rim.clone().lerp(inner, k);
          o.target.copy(tp);
          o.pos.set(tp.x + 0.05, tp.y - 0.06, tp.z + 0.3);
          o.fov = 34;
        } else {
          // 16:9: the whole stroke rides high in the frame, the lyric's one row under it on blank face (never across
          // the paint), drifting down the stroke
          const mid = set.dialAt(GAUGE.redLine, GAUGE.dial.r * 0.74);
          const dist = F_LINE_H / 2 / Math.tan(THREE.MathUtils.degToRad(15));
          o.target.set(mid.x, mid.y - F_LINE_H * (0.06 + 0.04 * k), mid.z);
          o.pos.set(o.target.x + 0.04, o.target.y - 0.03, o.target.z + dist * (1 - 0.06 * k));
          o.fov = 30;
        }
        o.aperture = 0.0025;
        o.roll = -0.03;
      },
      look: { place: DIAL_HIGH_PLACE, width: DIAL_HIGH_WIDTH },
      lookP: { place: 'low' },
    });
    /** 9:16: where F-DIAL holds and F-PULL starts (LINE_P11: the hook's LINE frame, lens 34) */
    const fDialP = () => {
      if (!LINE_P11.on) return { pos: V(DIAL.x + 0.08, DIAL.y + 0.02, DIAL.z + 0.9), target: V(DIAL.x + 0.03, DIAL.y + 0.04, DIAL.z) };
      const h = 0.36 / ctx.cin.camera.aspect;
      const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(17));
      const target = V(DIAL.x + 0.035, DIAL.y + 0.02 - LINE_P11.drop, DIAL.z);
      return { pos: V(target.x + 0.05, target.y - 0.02, DIAL.z + dist), target };
    };
    add({
      id: 'F-DIAL',
      t0: T.h7Where - F_LINE_CUT_LEAD,
      t1: T.h8,
      cam(t, u, o) {
        // the whole dial held still, its red line at 10,065 ("where that line is"): 16:9 framed high, the lyric under its
        // face; 9:16 the whole dial. F-PULL starts from exactly here
        const p = portrait();
        if (p) {
          const f = fDialP();
          o.target.copy(f.target);
          o.pos.copy(f.pos);
          o.fov = 34;
        } else {
          const f = dialHigh();
          o.target.copy(f.target);
          o.pos.copy(f.pos);
          o.fov = 30;
        }
        o.aperture = 0.0035;
        o.roll = 0;
      },
      look: { place: DIAL_HIGH_PLACE, width: DIAL_HIGH_WIDTH },
      lookP: { place: LINE_P11.on ? LINE_P11.place : 'low' },
    });
    add({
      id: 'F-PULL',
      t0: T.h8,
      t1: Infinity,
      cam(t, u, o) {
        const p = portrait();
        // the reactor's dial with its red line → back and across until BOTH dials sit whole in one frame, the
        // reactor's red-lined one beside the AI MIND's blank one, held there to the end (the song's argument in
        // one image); the AI twin strikes up as it comes into frame
        const k1 = minJerk(seg(t, T.h8 + PULL_LEAD, T.h8AI - PULL_LAND));
        // from where F-DIAL holds (16:9: the dial framed high; 9:16: the whole dial)
        const d = dialHigh();
        const a = p ? fDialP().pos : d.pos;
        const ta = p ? fDialP().target : d.target;
        const f = holdFrame(p);
        o.pos.lerpVectors(a, f.pos, k1);
        // the lens widens with the move from F-DIAL's (no jump in scale at the handoff)
        const fov0 = p ? 34 : 30;
        // a gentle drift in on the hold, so the image stays alive
        o.pos.z -= (p ? 0.12 : 0.05) * smooth(seg(t, T.h8AI - PULL_LAND, end));
        o.target.lerpVectors(ta, f.target, k1);
        o.fov = lerp(fov0, f.fov, k1);
        o.aperture = lerp(0.0035, 0.004, k1);
        o.roll = 0;
      },
      // the lyric eases down with the pull-back: 9:16 from over the dial to the dark desk front under the pair (clear
      // of the EMERGENCY STOP), 16:9 under the housings
      lookAt: (t, p) => ({ place: p ? lerp(LINE_P11.on ? LINE_P11.place : 0.83, PULL_PLACE_P, minJerk(seg(t, T.h8 + PULL_LEAD, T.h8AI - PULL_LAND))) : DIAL_HIGH_PLACE }),
    });
  }
  const shotAt = (t: number) => shots.find((s) => t >= s.t0 && t < s.t1) ?? shots[shots.length - 1];
  const cam: Cam = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, aperture: 0, roll: 0 };

  const roomState = (t: number): RoomState => {
    if (mode === 'final')
      // the room as v3 leaves it (pc-e): dark after the drop, amber emergency lamps, the reactor's four curse
      // lamps steady with its three CAN'T tiles, the AI panel dark after OFF was thrown
      return {
        lights: 0,
        tubes: 0,
        emergency: 1,
        needles: 0,
        lamps: 0,
        reactor: { lamps: [0.92, 0.92, 0.92, 0.92], extraPhrases: 3, power: 1 },
        ai: { slide: 1, power: 0 },
        off: 1,
        specimen: 1,
        chart: { light: 1 },
        crt: { power: 0 },
        gaugeLight: 0,
        roomEnv: FINAL_ROOM_ENV,
      };
    // the dead tube beside the gauge: the hall's tubes in its glass, and the SAFE lamp's green while it is lit (DOOR_GLASS)
    const safeOff = T.h3SixtyFive + SIXTY_FIVE_LAG;
    const safe = seg(t, T.safe, T.safe + DOOR_GLASS.lampIn) * (1 - seg(t, safeOff, safeOff + DOOR_GLASS.lampOut));
    const at = set.at('safe');
    const crt = DOOR_GLASS.on ? { crt: { glass: DOOR_GLASS.glass, glassLamp: { color: doorGlassLamp(safe), at: [at.x, at.y, at.z] as [number, number, number] } } } : {};
    return { reactor: { lamps: [1, 1, 0, 0] }, ai: { slide: 1 }, gaugeLight: GAUGE_LAMP, lights: HALL_LIGHTS, fill: HOOK_FILL, roomEnv: ROOM_ENV, ceilingGlow: CEILING_GLOW, ...crt };
  };

  return {
    mode,
    set,
    T,
    shots,
    start,
    end,
    shotAt,
    prepare() {},
    update(ctx2, sub) {
      const { cin } = ctx2;
      set.update(sub.t, roomState(sub.t));
      const s = shotAt(sub.frameT);
      // the desk lamp on the manual for MATH's arithmetic (as in def)
      const holdDesk =
        s.id === 'F-PULL' && HOLD_DESK_P.on && cin.camera.aspect < 1
          ? HOLD_DESK_P.lux * smooth(seg(sub.t, T.h8AI - PULL_LAND, T.h8AI - PULL_LAND + HOLD_DESK_P.rise))
          : 0;
      set.deskLamp(s.id === 'MATH' ? MATH_DESK_LUX : holdDesk);
      const s0 = Math.max(s.t0, start), s1 = Math.min(s.t1, end);
      cam.focus = undefined;
      s.cam(sub.t, seg(sub.t, s0, s1), cam);
      cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: cam.aperture, roll: cam.roll, focus: cam.focus });
      // "Gone.": two frames of white, then it falls away
      const fg = sub.frameT - T.gone;
      if (fg >= 0 && fg < GONE_FLASH_FRAMES / 30 + GONE_FLASH_FALL) {
        const fl = fg < GONE_FLASH_FRAMES / 30 ? 1 : 1 - smooth(seg(fg, GONE_FLASH_FRAMES / 30, GONE_FLASH_FRAMES / 30 + GONE_FLASH_FALL));
        if (GONE_FLASH.under) cin.grade.flashUnder = GONE_FLASH.peak * fl;
        else cin.grade.flash = fl;
        cin.grade.flashColor = [1, 0.96, 0.9];
      }
      cin.grade.bloom = s.id === 'HAIR' || s.id === 'MATH' || s.id === 'LINE' ? 0.24 : 0.4;
      cin.grade.halation = s.id === 'HAIR' ? 0.12 : 0.22;
      cin.grade.exposure = GRADE_EXPOSURE;
      cin.grade.vignette = 0.45;
      cin.grade.contrast = GRADE_CONTRAST;
      cin.grade.lift = [0.0, 0.002, 0.004];
      // NIXIE_FILM: the film curve where the tubes are the picture
      const nf = !LOOK10 ? 0 : NIXIE_FILM.full.includes(s.id) ? 1 : NIXIE_FILM.ramp.includes(s.id) ? smooth(seg(sub.frameT, s0, s1)) : 0;
      if (nf > 0) {
        cin.grade.film = NIXIE_FILM.film * nf;
        cin.grade.filmContrast = NIXIE_FILM.contrast;
      }
      // the film's grounding, per shot (GAUGE_GROUND; with &look10=0 both stay off)
      if (s.id !== 'MATH') cin.grade.contact = Math.min(cin.grade.contact ?? 0, GAUGE_GROUND.contact);
      if (GAUGE_GROUND.macroShots.includes(s.id) && (cin.grade.ao ?? 0) > 0) {
        cin.grade.ao = Math.min(cin.grade.ao ?? 0, GAUGE_GROUND.macro.ao);
        cin.grade.aoRadius = GAUGE_GROUND.macro.aoRadius;
      }
    },
    shutter(t) {
      return shotAt(t).id === 'GONE' ? 0.3 : 0.5;
    },
  };
}

/** the HUD over the hook's and final's shots: the HAIR bracket, CALCULATED IN ADVANCE, the final's NO RED LINE */
export function gaugeHud(ctx: SectionCtx, kit: ShotKit, t: number) {
  const { cin } = ctx;
  const c = cin.hud;
  const T = kit.T;
  const s = kit.shotAt(t);
  const k = cin.portrait ? 1.9 : 1.6;
  if (s.id === 'HAIR') {
    // the two flags' tips, projected; the bracket between them on "hair"
    const a = cin.project(kit.set.dialAt(10006, GAUGE.dial.r * 0.99));
    const b = cin.project(kit.set.dialAt(10065, GAUGE.dial.r * 0.99));
    const u = minJerk(seg(t, T.h6Hair, T.h6Hair + BRACKET_DUR));
    const fade = 1 - seg(t, T.h7 - HAIR_CUT_LEAD - 0.25, T.h7 - HAIR_CUT_LEAD);
    if (u > 0 && fade > 0) {
      const lift = 34 * k;
      c.save();
      c.globalAlpha = fade;
      c.strokeStyle = INK;
      c.lineWidth = 2.4;
      const ax = a.x, bx = a.x + (b.x - a.x) * u;
      const y = Math.min(a.y, b.y) - lift;
      c.beginPath();
      c.moveTo(ax, a.y - 10);
      c.lineTo(ax, y);
      c.lineTo(bx, y);
      if (u > 0.98) c.lineTo(b.x, b.y - 10);
      c.stroke();
      if (u > 0.6) {
        c.globalAlpha = fade * seg(u, 0.6, 1);
        chip(c, SHARED.sparks.hair, (a.x + b.x) / 2, y - 22 * k, 'center', 30 * k, 320 * k, INK, '#F1EAD6', 'pc/hook/hair');
      }
      c.restore();
    }
    // the two flags' names, each up as its flag swings in (so both are named while "A hair between safe and gone." is
    // sung, director r2 note 3), each lifting a little on its own word ("safe", "gone")
    const tag =(v: number, txt: string, bg: string, t0: number, tw: number, side: -1 | 1) => {
      const al = seg(t, t0 + FLAG_NAME_LAG, t0 + FLAG_NAME_LAG + 0.3) * fade;
      if (al <= 0) return;
      const p = cin.project(kit.set.dialAt(v, GAUGE.dial.r * 0.99));
      const pop = Math.exp(-Math.max(0, t - tw) / 0.18) * (t >= tw ? 1 : 0);
      c.save();
      c.globalAlpha = al;
      const h = 30 * k * (1 + 0.12 * pop);
      chip(c, txt, p.x + side * 22 * k, p.y + 36 * k, side < 0 ? 'right' : 'left', h, 360 * k, bg, '#F6EFDD', `pc/hook/flag-${side < 0 ? 'safe' : 'gone'}`);
      c.restore();
    };
    tag(10006, HOOK.safeFlag, '#14692F', T.h5, T.h6Safe, -1);
    tag(10065, HOOK.goneFlag, '#A3170F', T.h5Prompt2, T.h6Gone, 1);
  }
  if (s.id === 'LINE' && kit.mode === 'hook') {
    const a = seg(t, T.h7Line + 0.25, T.h7Line + 0.6) * (1 - seg(t, T.h8 - 0.2, T.h8));
    if (a > 0) {
      const p = cin.project(kit.set.dialAt(GAUGE.redLine, GAUGE.dial.r * 1.05));
      c.save();
      c.globalAlpha = a;
      chip(c, SHARED.gauge.inAdvance, p.x + 24 * k, p.y - 23 * k, 'left', 34 * k, 400 * k, '#E0302A', '#FFF4EC', 'pc/hook/in-advance');
      c.restore();
    }
  }

  if (s.id === 'F-PULL') pullTags(cin, kit, t);
}

/** a two-line tag sub-line broken where its lines come out most even (the HUD's Martian Mono is monospaced) */
function balance2(text: string) {
  const w = text.split(' ');
  let best = text, worst = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    const m = Math.max(a.length, b.length);
    if (m < worst) {
      worst = m;
      best = `${a}\n${b}`;
    }
  }
  return best;
}

/** a HUD chip: the text fitted (kit/fit.ts) into a filled box; (x, y) = the box's anchored edge and its vertical centre */
function chip(c: CanvasRenderingContext2D, text: string, x: number, y: number, align: 'left' | 'right' | 'center', h: number, maxW: number, bg: string, fg: string, id: string) {
  const bx = align === 'left' ? x : align === 'right' ? x - maxW : x - maxW / 2;
  const r = fitText(c, text, { x: bx, y: y - h / 2, w: maxW, h }, { id, family: 'Martian Mono', weight: 700, maxSize: h * 0.56, minSize: 10, upper: true, align, valign: 'middle', maxLines: 1, padding: h * 0.24 });
  const pad = h * 0.3;
  const l = r.lines[0];
  c.fillStyle = bg;
  c.fillRect(l.x - pad, y - h / 2, l.w + pad * 2, h);
  c.fillStyle = fg;
  drawFitted(c, r);
}

/**
 * F-PULL's tags (director r2 note 4 + 9:16 addendum: big enough to read on a phone). The AI MIND dial gets an AI-blue
 * ring (never red: a red ring would read as the line it hasn't got, r1 note 2) and the tag NO RED LINE, on "AI": 16:9
 * to the right of the twin with a leader, 9:16 above it. In 9:16, where both dials
 * are small, the reactor's dial gets its own tag above it on "line": RED LINE · 10,065 over CALCULATED IN ADVANCE.
 */
function pullTags(cin: SectionCtx['cin'], kit: ShotKit, t: number) {
  const T = kit.T;
  const c = cin.hud;
  const S = Math.min(c.canvas.width, c.canvas.height) / 1080;
  const W = c.canvas.width;
  const M = 64 * S;
  const p = cin.portrait;
  const aAI = seg(t, T.h8AI + AI_TAG_LAG, T.h8AI + AI_TAG_LAG + 0.35);
  const aRed = p ? seg(t, T.h8Line + RED_TAG_LAG, T.h8Line + RED_TAG_LAG + 0.35) : 0;
  if (aAI <= 0 && aRed <= 0) return;
  const hub = cin.project(kit.set.at('dial', true));
  const rim = cin.project(kit.set.dialAt(10000, GAUGE.dial.r, true));
  const r = Math.hypot(rim.x - hub.x, rim.y - hub.y) * (p ? 1.04 : 1.1);
  const bw = (p ? 440 : 400) * S; // a tag block's width
  const ch = (p ? 68 : 66) * S; // its chip's height
  const sh = (p ? 92 : 96) * S; // its sub-line box (two lines)
  /** a tag block: the chip, then (if any) the sub-line on a dark backing so it reads over lamps and enamel alike */
  const block = (bx: number, by: number, head: string, sub: string, bg: string, fg: string, id: string) => {
    chip(c, head, bx, by + ch / 2, 'left', ch, bw, bg, fg, `${id}-head`);
    if (!sub) return;
    const rr = fitText(c, balance2(sub), { x: bx, y: by + ch + 6 * S, w: bw, h: sh }, { id: `${id}-sub`, family: 'Martian Mono', weight: 600, maxSize: (p ? 34 : 36) * S, minSize: 12, upper: true, align: 'left', valign: 'top', maxLines: 2, padding: 10 * S, lineHeight: 1.2 });
    const wMax = Math.max(...rr.lines.map((l) => l.w));
    const last = rr.lines[rr.lines.length - 1];
    c.fillStyle = 'rgba(6,8,12,0.72)';
    c.fillRect(bx, by + ch + 6 * S, wMax + 20 * S, last.y - (by + ch + 6 * S) + rr.size * 0.42);
    c.fillStyle = HUD.bone;
    drawFitted(c, rr);
  };
  c.save();
  // the reactor's tag (9:16): above its gauge, left-aligned in the frame
  if (aRed > 0) {
    const top = cin.project(kit.set.at('top'));
    c.globalAlpha = aRed;
    block(M, top.y - 40 * S - ch - sh, FINAL.redLine, SHARED.gauge.inAdvance, '#E0302A', '#FFF4EC', 'pc/final/red-line');
  }
  if (aAI > 0) {
    c.globalAlpha = aAI;
    c.strokeStyle = HUD.blue;
    c.lineWidth = 3 * S;
    // the ring draws on as the tag comes up
    c.beginPath();
    c.arc(hub.x, hub.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * minJerk(aAI));
    c.stroke();
    let bx: number, by: number;
    if (p) {
      // above the twin, right-aligned in the frame (no leader: the ring and the tag sit over the same gauge)
      const top = cin.project(kit.set.at('top', true));
      bx = W - M - bw;
      by = top.y - 40 * S - ch - sh;
    } else if (HOLD_TAG_LEFT) {
      // between the dials, its right end toward the twin, a leader from the ring's upper left
      const rx = hub.x - r - 70 * S;
      by = hub.y - r * 0.55 - ch / 2;
      const th = Math.PI + Math.PI / 8;
      c.beginPath();
      c.moveTo(hub.x + Math.cos(th) * r, hub.y + Math.sin(th) * r);
      c.lineTo(rx + 34 * S, by + ch / 2);
      c.lineTo(rx + 6 * S, by + ch / 2);
      c.stroke();
      chip(c, FINAL.noLine, rx, by + ch / 2, 'right', ch, bw, HUD.blue, '#05070b', 'pc/final/no-line-head');
      c.restore();
      return;
    } else {
      // right of the twin, a leader from the ring
      bx = Math.min(hub.x + r + 70 * S, W - M - bw);
      by = hub.y - r * 0.55 - ch / 2;
      const th = -Math.PI / 8;
      c.beginPath();
      c.moveTo(hub.x + Math.cos(th) * r, hub.y + Math.sin(th) * r);
      c.lineTo(bx - 34 * S, by + ch / 2);
      c.lineTo(bx - 6 * S, by + ch / 2);
      c.stroke();
    }
    block(bx, by, FINAL.noLine, '', HUD.blue, '#05070b', 'pc/final/no-line');
  }
  c.restore();
}

/** the read-along line's look per shot (the GAUGE's nixie-orange caps; placement keeps clear of the tubes) */
export function gaugeLook(ctx: SectionCtx, kit: ShotKit, t: number): LyricLook {
  const s = kit.shotAt(t);
  // clearFirst: "Safe." and "Gone." are sung right up to the next line's first word; the next line waits until
  // the short one has risen clear instead of crossing it (director r2 note 1; kit/lyrics.ts)
  const own = s.lookAt ? s.lookAt(t, ctx.cin.portrait) : ctx.cin.portrait ? s.lookP ?? s.look : s.look;
  return { place: 'low', clearFirst: true, swapEase: SWAP_EASE, frameRoom: LABEL_ROOM, ...(own ?? {}), voices: { ...ROOM.voices, duet: DUET_LABEL } };
}
