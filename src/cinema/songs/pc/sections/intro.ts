import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { ROOM as LOOK, phonePrintout, layFilmLook, flag10, sceneBg, SCENE_BG } from '../look.ts';
import { PcRoom, ROOM, flickerOn, type RoomState } from '../../../heroes/pc-room.ts';
import { minJerk } from '../../../kit/motion.ts';
import { introTimes, type IntroTimes } from './a-time.ts';
import { Calendar, drawLog, HallDust, Pencil } from './a-art.ts';
import { fitDist, mountDarkGauge, rodsBefore, ShotLight } from './a-cam.ts';

/**
 * INTRO · 0–35.7 s · builder A (docs/storyboard-14.md › INTRO). The engineer speaks; the room wakes.
 *
 *   S1 HALL     0 → "April"          dark hall; the fluorescent tubes strike one by one down the hall, the board's
 *                                    lamps and needles come alive; a slow dolly along the benchboard
 *   S2 DATE     "April" → "Chernobyl"  the tear-off calendar on the far wall: page 25 tears away on "twenty-sixth"
 *                                    (APRIL 26 1986 SATURDAY)
 *   S3 UNIT 4   "Chernobyl" → "Everybody"  a crane up the middle of the board to the header plate UNIT 4
 *   S4 LOG      "Everybody" → "It"   the operator's log on the clipboard: LEADERS / ENGINEERS / CREW typed on, one
 *                                    per word ("Everybody", "wanted", "safe")
 *   S5 NEEDLES  "It" → "Four curses" a bank of meters: every needle in the room drops to zero on "blew"; lamps die
 *   S6 CURSES   "Four curses" → "AI"  the REACTOR curse panel: lamp test on "Four"; the sign FOUR THINGS THAT MAKE A
 *                                    MACHINE HARD TO CONTROL lights on "Four things"
 *   S7 AI       "AI" → "Worse"       the AI twin slides in on its rail, dark, arriving on "four"
 *   S8 WORSE    "Worse" → end        the red WORSE stamp slams onto the AI panel's name plate
 * Lyrics: the engineer's spoken lines as typewritten slips (look.ts ROOM), placed per shot (lyrics()).
 * Words: SHARED.room / SHARED.curses (the room's plates), PC_INTRO (calendar, log). Edit map: ../EDIT.md › A.
 */

// ---------------------------------------------------------------- tweakables
/** the film's first seconds (sweep 10 round 4; `&fix11=0` = before): the first tubes to strike are behind the camera,
 *  so the frame was near-black for three seconds and the hall still dim at five. The strike now starts `by` s sooner:
 *  the first tube in frame flickers on a third of a second in, the desk and the floor's pool are there by one second
 *  and the hall is lit by five; the board comes alive at BOARD_ON as before */
const OPEN_SOONER = { on: flag10('fix11'), by: 3.0 };
/** S1: when the first tube strikes, and the gap between tubes down the hall (s) */
const TUBE_START = 1.2 - (OPEN_SOONER.on ? OPEN_SOONER.by : 0);
const TUBE_STEP = 0.62;
/** S1: when the board's needles rise from zero to their readings (s, and how long it takes) */
const BOARD_ON = 6.2;
const BOARD_RISE = 2.2;
/** lead of each cut before its word (s) */
const CUT_LEAD = 0.35;
/** S2: the page starts to tear this long before "twenty-sixth" (so the 26 shows as he says it) */
const TEAR_LEAD = 0.5;
/** S1: the hall's light: pools under the fixtures, the even fill turned down, the grade's contrast, the dust */
const HALL_POOLS = 1.8;
const HALL_FILL = 0.55;
const HALL_CONTRAST = 1.26;
const HALL_DUST = 0.5;
/** S1 HALL, the wide (sweep 10 round 3; `&wide10=0` = before): it was an evenly lit box. Now the light has a side: the
 *  row of tubes over the board burns full and the row over the floor runs at `back` of it (a night shift's half
 *  lighting), so the board and the desk stand in the light and the floor and the near wall fall away from them; the
 *  even fill is down to `fill` and the pools under the fixtures up to `pools` (they land on the desk and the panel);
 *  the ceiling round the fixtures glows `ceiling` of what it did (a darker ceiling); `exposure` × the shot's, so the
 *  board is as bright as before. The lit mimic diagram on the far wall is the thing lit at depth */
const HALL_WIDE = { on: flag10('wide10'), pools: 2.2, fill: 0.4, ceiling: 0.35, back: 0.45, exposure: 1.34 };
/** S4: the pencil beside the log (m right of the sheet's centre, m down the desk's slope; its turn in rad). Sweep 7:
 *  at 0.165 its back end lay over the board, 1.5 mm above the desk (through the board's 6 mm edge); now it lies on
 *  the desk clear of the board, its facet on the desk's face (PENCIL_SINK: the sheet's height above the desk) */
const PENCIL_AT: [number, number] = [0.215, 0.05];
const PENCIL_TURN = -0.35;
const PENCIL_SINK = 0.007;
/** every shot: the ceiling round each fixture lit by its tubes, and reflections of this hall (pc-room roomEnv) */
const CEILING_GLOW = 1;
/** each shot's light (a-cam ShotLight): the room's even fill (× ), and a pool from the fixture above the subject
 *  (lux at the subject, the cone in rad, `from` the fixture if not the one straight above, `shadow` 0..1 how dark
 *  the shadows it casts fall: sweep 7, S4 LOG's lamp up and to the left rakes the desk, so the pencil, the board's
 *  edge and the clip throw real shadows to the right; the overhead key's map is too coarse for things 6 mm tall) */
const SHOT_LIGHT: Record<Shot['id'], { fill: number; lux: number; angle: number; from?: [number, number, number]; shadow?: number }> = {
  hall: { fill: HALL_FILL, lux: 0, angle: 0.5 },
  date: { fill: 0.22, lux: 3.0, angle: 0.24, from: [-6.2, 3.1, 3.2], shadow: 0.9 },
  unit: { fill: 0.4, lux: 2.0, angle: 0.75 },
  log: { fill: 0.45, lux: 2.0, angle: 0.4, from: [-2.05, 1.62, 0.22], shadow: 0.85 },
  needles: { fill: 0.42, lux: 1.8, angle: 0.6 },
  curses: { fill: 0.38, lux: 2.0, angle: 0.55 },
  ai: { fill: 0.38, lux: 2.0, angle: 0.6 },
  worse: { fill: 0.38, lux: 2.0, angle: 0.4 },
};
const LOG_GRADE = { bloom: 0.08, halation: 0.03, contrast: 1.3, exposure: 0.86 };
/** S5: the needles fall over this long after "blew" (s) */
const NEEDLE_FALL = 0.28;
/** S6: the crane up to the sign starts this long before "Four things" and takes this long (s; 9:16 cranes and widens
 *  further, so takes longer: it peaked at 37 px a frame in 2.2 s) */
const CURSE_CRANE = { lead: 0.3, dur: 2.2, durP: 3.2 };
/** S6 (sweep 10 round 3; `&fix10=0` = before): the sign FOUR THINGS … strikes `after` s after the line has been sung, the
 *  tape is gone by then (`tapeGone` s after the line's last word ends), and the crane lands on the sign as it strikes.
 *  Before, the sign lit on "Four things" and stood right over the tape with the same words for the whole line, and in
 *  9:16 the lit sign was cut by the frame's edge for the first two seconds of its crane */
const SIGN_AFTER_LINE = { on: flag10('fix10'), after: 0.14, tapeGone: 0.06 };
/** S6 (sweep 10 round 8; `&edge13=0` = before): until it strikes, the sign's cut letters are the face's own tone
 *  (pc-room `curseSignLetters`). Unlit they were pale grey and readable, so through the crane (27.3-28.9) the sign said
 *  the tape's words while the tape said them, cut by the top edge in 16:9 and by the right edge in 9:16 */
const SIGN_DARK_UNTIL_STRUCK = flag10('edge13');
/** when the sign strikes (s) */
const signAt = (T: { things4: number; controlEnd: number }) => (SIGN_AFTER_LINE.on ? T.controlEnd + SIGN_AFTER_LINE.after : T.things4);
/** S6: lamp-test step between the four lamps (s) */
const LAMP_TEST_STEP = 0.16;
/** S6: how bright each lamp flashes in the test (1 = lit; more blows out to white) */
const LAMP_TEST_LEVEL = 0.75;
/** S7: the cut into the twin's shot leads "AI" by this much (s): the read-along's line appears 0.4 s before its first
 *  word (kit/lyrics windowOf), so cutting first keeps "AI HAS ALL FOUR." from printing at S6's place and hopping to
 *  S7's (mv7-14: it showed high right for two frames, then jumped to the bottom at the cut) */
const AI_CUT_LEAD = 0.45;
/** S7: the AI twin runs in along the rail (out of shot) for this long before "AI", reaching x = AI_ENTER_X (just
 *  inside the frame's right edge) on "AI"; then it brakes into place by "four", one smooth deceleration (no bump) */
const AI_RUN_IN = 0.9;
const AI_ENTER_X = 3.7;
/** S7: the camera starts panned this far right of the both-panels framing (m) and eases left onto it with the twin,
 *  from AI_PAN_LEAD before "AI" over AI_PAN_DUR (mv-14: it followed the twin through a clamp, starting with a kick and
 *  stopping dead; mv7-14: 1.4 s peaked at 29 px a frame, 1.8 s settles with the twin) */
const AI_PAN = 0.88;
const AI_PAN_LEAD = 0.1;
const AI_PAN_DUR = 1.8;

interface Shot {
  id: 'hall' | 'date' | 'unit' | 'log' | 'needles' | 'curses' | 'ai' | 'worse';
  t0: number;
  t1: number;
}

let room: PcRoom;
let rodOut: (i: number) => number = () => 0;
let gauge: Awaited<ReturnType<typeof mountDarkGauge>>;
let cal: Calendar;
let dust: HallDust;
let key: ShotLight;
let pencil: Pencil;
let T: IntroTimes;
let shots: Shot[] = [];

function shotAt(t: number): Shot {
  for (const s of shots) if (t < s.t1) return s;
  return shots[shots.length - 1];
}

/** the hall's lights for time t (pure): dark, then the tubes strike from the camera's end down the hall */
function tubes(t: number) {
  return (i: number, tb: (typeof ROOM.tubes)[number]) => {
    const order = 9 - tb.col; // nearest the right end first
    return flickerOn(t, TUBE_START + order * TUBE_STEP + tb.row * 0.21, i);
  };
}

/** "It blew up anyway": the tubes sag once, down to `low` of their light and back, over `dur` s from "blew" (sweep 7:
 *  a 6 Hz flicker, 0.55 ± 0.45 three times in 0.5 s, read 3.0 flashes a second in the frame's centre on the
 *  flashmeter, at the photosensitivity limit) */
const BLEW_DIP = { low: 0.35, dur: 0.6 };
/** "It blew up anyway" holds its dark (sweep 10 round 8; `&dark13=0` = before, the sag above): on "blew" the hall's
 *  tubes fall to `low` of their light over `fall` s and STAY there to the cut into the curse panel (23.7), the even fill
 *  goes to `fill` of the shot's, and the bulkhead emergency lamps come up to `amber` (pc-room `emergency`), so the dead
 *  needles lie in a dim amber room: one state, held. Before, the room was back to its calm, even light 0.6 s after
 *  "blew" and the line read as a flicker */
const BLEW_HOLD = { on: flag10('dark13'), low: 0.14, fall: 0.4, fill: 0.5, amber: 0.7 };
/** 16:9 only (sweep 10 round 8, second builder; `&dials13=0` = before): the needles shot's wide frame takes the board's
 *  outer columns, which the key's pool (aimed at the middle) does not reach, so in the held dark the left column of dials
 *  (FLOW, TEMP) went to black and read as a hole. While the dark holds, the key's cone opens from the shot's angle to
 *  `angle` (rad) as it falls, so its last light still reaches the outer dials; `fill` replaces BLEW_HOLD.fill (raising the
 *  even fill alone did not reach them: 0.75 left FLOW black). 9:16's narrow frame keeps the shot's own */
const BLEW_WIDE_L = { on: flag10('dials13'), angle: 1.0, fill: 0.5 };
/** 0 until "blew", 1 once the room is down, 0 again from the cut out of the needles shot */
const blewHeld = (t: number) => (BLEW_HOLD.on && t > T.blew && t < T.curses4 - CUT_LEAD ? minJerk(Math.min(1, (t - T.blew) / BLEW_HOLD.fall)) : 0);
const tubeDip = (t: number) =>
  BLEW_HOLD.on
    ? 1 - (1 - BLEW_HOLD.low) * blewHeld(t)
    : t > T.blew && t < T.blew + BLEW_DIP.dur
      ? 1 - (1 - BLEW_DIP.low) * Math.sin((Math.PI * (t - T.blew)) / BLEW_DIP.dur) ** 2
      : 1;

/** the room's state at t (shared by every shot so the room is continuous across cuts) */
function state(t: number, portrait = false): RoomState {
  const holdFill = BLEW_WIDE_L.on && !portrait ? BLEW_WIDE_L.fill : BLEW_HOLD.fill;
  const boardOn = minJerk(Math.min(1, Math.max(0, (t - BOARD_ON) / BOARD_RISE)));
  // "It blew up anyway": every needle drops, lamps die, the tubes stutter once
  const drop = t < T.blew ? 0 : Math.min(1, (t - T.blew) / NEEDLE_FALL);
  const dip = tubeDip(t);
  const testK = (k: number) => {
    const u = t - (T.curses4 + k * LAMP_TEST_STEP);
    return u > 0 && u < LAMP_TEST_STEP * 1.6 ? LAMP_TEST_LEVEL : 0;
  };
  // the twin rolls fast along the rail out of shot, enters frame on "AI" and brakes into place by "four"
  // one deceleration from the run (off shot) to rest: x = rest + (off − rest)(1 − u)^p, with p chosen so the twin is at
  // AI_ENTER_X on "AI" (the speed is continuous everywhere and zero on arrival)
  const offX = ROOM.aiOffX, restX = ROOM.at.cursesAI;
  const tA = T.ai - AI_RUN_IN, tB = Math.max(T.ai + 0.4, T.all4);
  const uAI = AI_RUN_IN / (tB - tA);
  const pw = Math.log((AI_ENTER_X - restX) / (offX - restX)) / Math.log(1 - uAI);
  const ua = Math.min(1, Math.max(0, (t - tA) / (tB - tA)));
  const ax = restX + (offX - restX) * Math.pow(1 - ua, pw);
  // pc-room eases the rail with a smoothstep (ROOM: x = off + (rest − off)·smooth(slide)); undo it so the twin runs on
  // this curve exactly
  const frac = (offX - ax) / (offX - restX);
  const slide = 0.5 - Math.sin(Math.asin(1 - 2 * frac) / 3);
  const stamp = t < T.worse ? 0 : Math.min(1, (t - T.worse) / 0.12);
  const tubesFn = tubes(t);
  const hall = t < T.april - CUT_LEAD;
  const wide = hall && HALL_WIDE.on;
  return {
    pools: hall ? (wide ? HALL_WIDE.pools : HALL_POOLS) : 0,
    fill: (wide ? HALL_WIDE.fill : SHOT_LIGHT[shotAt(t).id].fill) * (1 - (1 - holdFill) * blewHeld(t)),
    emergency: BLEW_HOLD.amber * blewHeld(t),
    ceilingGlow: wide ? HALL_WIDE.ceiling : CEILING_GLOW,
    roomEnv: true,
    tubes: (i, tb) => tubesFn(i, tb) * dip * (wide && tb.row === 1 ? HALL_WIDE.back : 1),
    needleGain: boardOn * (1 - minJerk(drop)),
    lampGain: t < T.blew ? 0.3 + 0.7 * boardOn : 0.15 * (1 - drop),
    reactor: { lamps: [0, 1, 2, 3].map(testK), power: t < T.blew ? 1 : 0.5 },
    ai: { slide, stamp },
    curseSign: t > signAt(T) ? Math.min(1, (t - signAt(T)) / 0.18) * (0.92 + 0.08 * Math.sin(t * 90)) : 0,
    curseSignLetters: SIGN_DARK_UNTIL_STRUCK ? 0 : 1,
    crt: { power: 0.6 + 0.4 * boardOn },
    // THE GAUGE is bolted in unpowered until the def: its lamp off too (no hot spot on the enamel under UNIT 4)
    gaugeLight: 0,
    rods: { out: rodOut },
  };
}

/** a step of d metres down the desk's slope (toward the operator) */
function deskDown(d: number) {
  const n = room.deskNormal();
  return new THREE.Vector3(0, -n.z, n.y).multiplyScalar(d);
}

/** where each shot's light pools (fixed points in the room) */
function subject(id: Shot['id']): THREE.Vector3 {
  switch (id) {
    case 'date':
      return cal.centre();
    case 'unit':
      return room.anchor('unit4').add(new THREE.Vector3(0, -0.35, 0));
    case 'log':
      return room.anchor('clipboard');
    case 'needles':
      return new THREE.Vector3(-5.4, 1.85, 0);
    case 'curses':
      return room.anchor('curses').add(new THREE.Vector3(0.3, 0.2, 0));
    case 'ai':
      return room.anchor('cursesBoth');
    default:
      return room.anchor('aiPlate').add(new THREE.Vector3(0, -0.25, 0));
  }
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    layFilmLook(ctx.cin);
    T = introTimes(ctx);
    room = await PcRoom.create(ctx.cin);
    ctx.group.add(room.group);
    gauge = await mountDarkGauge(ctx.cin, room);
    rodOut = rodsBefore(room);
    cal = new Calendar(ctx.cin.envMap);
    ctx.group.add(cal.group);
    room.adopt(cal.group);
    dust = new HallDust(ctx.cin.lensUniforms);
    ctx.group.add(dust.points);
    key = new ShotLight(ctx.group, { shadows: true });
    // the log's pencil, on the desk to the right of the clipboard (S4)
    pencil = new Pencil(ctx.cin.envMap);
    ctx.group.add(pencil.group);
    pencil.place(room.anchor('clipboard').add(new THREE.Vector3(PENCIL_AT[0], 0, 0)).addScaledVector(room.deskNormal(), -PENCIL_SINK).add(deskDown(PENCIL_AT[1])), room.deskNormal(), PENCIL_TURN);
    room.adopt(pencil.group);
    shots = [
      { id: 'hall', t0: 0, t1: T.april - CUT_LEAD },
      { id: 'date', t0: T.april - CUT_LEAD, t1: T.chernobyl - CUT_LEAD },
      { id: 'unit', t0: T.chernobyl - CUT_LEAD, t1: T.everybody - CUT_LEAD },
      { id: 'log', t0: T.everybody - CUT_LEAD, t1: T.it - 0.12 },
      { id: 'needles', t0: T.it - 0.12, t1: T.curses4 - CUT_LEAD },
      { id: 'curses', t0: T.curses4 - CUT_LEAD, t1: T.ai - AI_CUT_LEAD },
      { id: 'ai', t0: T.ai - AI_CUT_LEAD, t1: T.worse - 0.3 },
      { id: 'worse', t0: T.worse - 0.3, t1: Infinity },
    ];
  },
  prepare(_ctx, t) {
    const s = shotAt(t);
    if (s.id === 'log' || s.id === 'unit' || s.id === 'needles') {
      room.clipboard.draw((c, w, h) => drawLog(c, w, h, t, [T.everybody, T.wanted, T.safe]));
    }
    room.crt.draw((c, w, h) => {
      c.fillStyle = '#000';
      c.fillRect(0, 0, w, h);
    });
  },
  update(ctx, sub: SubFrame) {
    sceneBg(ctx.cin, SCENE_BG.early);
    const t = sub.t;
    const cin = ctx.cin;
    const shot = shotAt(sub.frameT);
    const u = (t - shot.t0) / Math.max(0.01, Math.min(shot.t1, 40) - shot.t0);
    room.update(t, state(t, ctx.cin.camera.aspect < 1));
    gauge.update(t);
    cal.update(t, T.sixth - TEAR_LEAD);
    dust.update(t, shot.id === 'hall' ? HALL_DUST * (1 - Math.min(1, Math.max(0, (TUBE_START + 3 - t) / 3))) : 0);
    const aspect = cin.camera.aspect;
    const portrait = aspect < 1;
    const g = cin.grade;
    g.vignette = 0.55;
    g.grain = 0.07;
    g.lift = [0.004, 0.008, 0.008];
    g.gain = [0.97, 1.02, 1.0];
    g.saturation = 0.9;
    g.contrast = 1.16;
    g.exposure = 0.92;
    // S4 LOG: a white page filling the frame; the default bloom and halation veiled the typed ink to mid grey
    if (shot.id === 'log') {
      g.bloom = LOG_GRADE.bloom;
      g.halation = LOG_GRADE.halation;
      g.contrast = LOG_GRADE.contrast;
      g.exposure = LOG_GRADE.exposure;
    }
    let pos: THREE.Vector3, target: THREE.Vector3, fov: number, aperture = 0.02, focus: number | undefined;
    switch (shot.id) {
      case 'hall': {
        // a slow dolly along the benchboard as the tubes strike down the hall
        const k = minJerk(Math.min(1, t / (shot.t1 + 0.5)));
        pos = new THREE.Vector3(7.5 - 2.6 * k, 1.58 + 0.05 * k, portrait ? 3.9 : 3.5);
        target = new THREE.Vector3(-5, 1.72, 0.6);
        fov = portrait ? 64 : 46;
        aperture = 0.015;
        const dark = 1 - Math.min(1, Math.max(0, (t - TUBE_START) / 3));
        g.exposure = (1.0 + 0.4 * dark) * (HALL_WIDE.on ? HALL_WIDE.exposure : 1);
        g.contrast = HALL_CONTRAST;
        break;
      }
      case 'date': {
        // the whole calendar in the upper part of frame (the lyric sits under it), a slow push in
        const c = cal.centre();
        const k = minJerk(Math.min(1, u * 1.1));
        const d = (portrait ? 1.0 : 0.82) - 0.14 * k;
        pos = c.clone().add(new THREE.Vector3(d, -0.02, -0.05 + 0.04 * k));
        target = c.clone().add(new THREE.Vector3(0, portrait ? -0.07 : -0.02, 0));
        fov = 32;
        aperture = 0.035;
        focus = d;
        break;
      }
      case 'unit': {
        // a crane from the gauges up to the header plate
        const k = minJerk(Math.min(1, u * 1.15));
        const a = room.anchor('unit4');
        const top = (a.y + room.anchor('clock').y) / 2;
        pos = new THREE.Vector3(0.3 - 0.3 * k, 1.3 + (top - 0.15 - 1.3) * k, (portrait ? 3.6 : 2.8) - 0.5 * k);
        target = new THREE.Vector3(0, 1.75 + (top - 1.75) * k, 0);
        fov = portrait ? 44 : 34;
        aperture = 0.02;
        break;
      }
      case 'log': {
        // square on to the sheet, filling the frame (the lyric sits over the board above it)
        const c = room.anchor('clipboard');
        const n = room.deskNormal();
        const k = minJerk(Math.min(1, u));
        const d = (portrait ? 0.5 : 0.46) - 0.04 * k;
        const up = new THREE.Vector3(0, n.z, -n.y); // up the slope
        target = c.clone().addScaledVector(up, portrait ? 0.012 : 0.022).add(new THREE.Vector3(portrait ? 0 : 0.105, 0, 0));
        pos = target.clone().addScaledVector(n, d).addScaledVector(up, -0.02);
        fov = 34;
        aperture = 0.02;
        focus = d;
        break;
      }
      case 'needles': {
        // the meters on the two left-hand cabinets, then the drop
        const c = new THREE.Vector3(-5.4, 1.95, 0);
        const d = portrait ? 2.6 : 1.55;
        const k = minJerk(Math.min(1, u));
        pos = c.clone().add(new THREE.Vector3(0.18 - 0.1 * k, -0.08, d - 0.1 * k));
        target = c;
        fov = 34;
        aperture = 0.02;
        break;
      }
      case 'curses': {
        // straight on to the REACTOR panel, then up to take in the sign as it lights
        const cp = room.anchor('curses');
        const craneDur = portrait ? CURSE_CRANE.durP : CURSE_CRANE.dur;
        const craneFrom = SIGN_AFTER_LINE.on ? signAt(T) - craneDur : T.things4 - CURSE_CRANE.lead;
        const up = minJerk(Math.min(1, Math.max(0, (t - craneFrom) / craneDur)));
        const t1 = cp.clone().add(new THREE.Vector3(portrait ? 0 : 0.42, portrait ? -0.25 : 0, 0));
        const p1 = t1.clone().add(new THREE.Vector3(0, 0.02, portrait ? 2.6 : 1.85));
        const mid = new THREE.Vector3().lerpVectors(cp, room.anchor('curseSign'), 0.45);
        const sign = room.anchor('curseSign');
        const t2 = portrait ? new THREE.Vector3(sign.x, mid.y - 0.25, mid.z) : new THREE.Vector3(mid.x + 0.45, mid.y, mid.z);
        const p2 = t2.clone().add(new THREE.Vector3(0, -0.05, portrait ? fitDist(1.95, 1.2, 50, aspect) : 2.15));
        pos = p1.lerp(p2, up);
        target = t1.lerp(t2, up);
        fov = portrait ? 32 + 18 * up : 32;
        aperture = 0.02;
        break;
      }
      case 'ai': {
        // the camera trucks with the twin as it arrives, ending on both panels
        // the camera pans with the twin as it rolls in, settling on both panels
        const f = room.framing('cursesBoth', aspect);
        f.pos.addScaledVector(f.pos.clone().sub(f.target).normalize(), portrait ? 0.3 : 0.35);
        f.pos.y -= 0.12;
        f.target.y -= 0.12;
        const follow = AI_PAN * (1 - minJerk(Math.min(1, Math.max(0, (t - (T.ai - AI_PAN_LEAD)) / AI_PAN_DUR))));
        pos = f.pos.clone().add(new THREE.Vector3(follow, 0, 0.1 * follow));
        target = f.target.clone().add(new THREE.Vector3(follow, 0, 0));
        fov = f.fov;
        aperture = 0.02;
        break;
      }
      case 'worse':
      default: {
        const p = room.anchor('aiPlate').add(new THREE.Vector3(portrait ? 0.12 : 0.04, 0, 0));
        const d = portrait ? fitDist(0.82, 0.5, 50, aspect) : 0.95;
        const k = minJerk(Math.min(1, Math.max(0, (t - shot.t0) / 1.2)));
        const dy = portrait ? -0.53 : -0.2;
        pos = p.clone().add(new THREE.Vector3(-0.05, dy - 0.02 + 0.04 * k, d - 0.08 * k));
        target = p.clone().add(new THREE.Vector3(0, dy, 0));
        fov = portrait ? 50 : 30;
        aperture = 0.025;
        break;
      }
    }
    // the shot's light: a pool from the fixture over its subject (fixed in the room, not on the camera)
    const L = SHOT_LIGHT[shot.id];
    const keyAngle = BLEW_WIDE_L.on && !portrait && shot.id === 'needles' ? L.angle + (BLEW_WIDE_L.angle - L.angle) * blewHeld(t) : L.angle;
    if (L.lux > 0) key.set(subject(shot.id), L.lux * tubeDip(t), { angle: keyAngle, from: L.from && new THREE.Vector3(...L.from), shadow: L.shadow });
    else key.off();
    cin.shot(pos, target, { fov, aperture, focus });
  },
  lyrics(ctx, t) {
    const s = shotAt(t);
    const portrait = ctx.cin.camera.aspect < 1;
    switch (s.id) {
      case 'date':
        return { ...LOOK, place: portrait ? 0.8 : 'low', x: portrait ? 0.5 : 0.5 };
      case 'log':
        return portrait ? { ...LOOK, place: 0.86 } : { ...LOOK, place: 0.5, x: 0.76, width: 0.36 };
      case 'curses':
        // portrait: under the OFF lever's base, on the kick panel
        return { ...(portrait ? { ...LOOK, place: 0.875 } : { ...LOOK, place: 0.52, x: 0.73, width: 0.4 }), ...(SIGN_AFTER_LINE.on ? { goneBy: T.controlEnd + SIGN_AFTER_LINE.tapeGone } : {}) };
      case 'ai':
        return { ...LOOK, place: portrait ? 0.84 : 0.9 };
      case 'worse':
        return { ...LOOK, place: portrait ? 0.84 : 'low' };
      default:
        return { ...LOOK, place: 'low' };
    }
  },
};
// 9:16: the printout strip at its phone size (look.ts PHONE_PRINTOUT)
// one line at a time on the strip (kit clearFirst: the next line swaps in place, the two never print over each other)
const shotLyrics = section.lyrics!;
section.lyrics = (ctx, t) => phonePrintout({ ...shotLyrics(ctx, t), clearFirst: true }, ctx.cin.portrait);
export default section;
