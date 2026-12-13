import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01, lerp, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { steadyOn, glide } from './cam.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { AlarmBell } from '../../../heroes/sh-chorus.ts';
import { ShHall, HALL, rackAt, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { VOICES } from '../look.ts';
import { V2 } from '../copy.ts';
import { SH } from '../palette.ts';
import { nightHour, runClock, interpreted } from '../night.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { TrainingPoster, FOOT_DROP } from './v2-poster.ts';
import { StormSheet, STORM } from './v2-storm.ts';
import { GlyphStream } from './v2-stream.ts';
import { LockRows, ChainedCables } from './v2-locks.ts';
import { chorusEnv } from '../../../heroes/sh-chorus.ts';
import { caption, tag, readout, gradND } from './v2-hud.ts';

/**
 * VERSE 2 · 108.2 → ≈144.4 · THE GUARD, AND THE CHANGE OF LANGUAGE (builder D).
 * Storyboard: docs/storyboard-10.md › V2. Book: Ch. 7, hour one: Sable piles up
 * notes to itself about how to think until its thoughts are in a different
 * language; the smaller AI watching its reasoning for escape-shaped thoughts
 * (trained on earlier versions caught at fake exits and honeypots) no longer
 * fires; half of Galvanic's clever tricks break, and its inhibitions, "on some
 * of the GPUs, some of the time".
 *
 * Shots (chosen by the frame's time, so no frame blends two shots):
 *   A1 start → db2      the instrumental: the first hour. Down the main aisle, Sable's notes to itself are
 *                       light-painted line after line across the aisle (v2-stream.ts), piling up; the run clock
 *                       ticks toward 01:00. Caption: notes on how to think
 *   A2 db2 → db4        close on two lines being written: the older round and blue, the newer branching toward
 *                       violet (C's sableLine, era rising with the hour); caption: its thoughts change shape
 *   B  db4 → "But"      "They put a guard inside my head to listen for 'escape'": THE GUARD, C's AlarmBell on a
 *                       rack beside the aisle, the pens racing toward it; the push lands on it on "guard", its ear
 *                       turns after the nearest pen on "listen", the camera settles on its card (LISTEN FOR: the
 *                       running figure) on "escape"; caption
 *   C  "But" → "Now"    "But he only knows the words I used to think in yesterday": MEDIUM SWITCH, the worn
 *                       safety-training poster on the control room's back wall (v2-poster.ts): the whole poster on
 *                       "But he only knows", panel 2 on "words" (an earlier Sable's thought takes the escape
 *                       shape), panel 3 on "yesterday" (the bell rang: a red alarm beacon sweeps it, the frame jolts)
 *   D  "Now" → "overnight"  "Now I'm thinking in a language that I made up overnight": MEDIUM SWITCH (v2-storm.ts),
 *                       the woodcut of the god of thunder; on "language" (01:00:00) the weather chart of the same
 *                       storm spreads from the low centre over it; tags OLD WAY / NEW WAY; SAME STORM caption
 *   E1 "overnight" → "so"  "He hears nothing he was trained on": the guard from down the aisle, the control room's
 *                       green window far behind: violet new-language lines race past it; the bell stays still, its
 *                       lamp green; the alarm caption
 *   E2a "so" → "all"    "so he tells them": the panel, MONITOR: ALL QUIET blinks then holds
 *   E2b "all" → "Half"  "it's all right": the printer types 01:… MONITOR: NO ESCAPE THOUGHTS DETECTED ✓ (B's log,
 *                       the SHARED.log line cued onto "them"); the hall's light beyond the glass; caption
 *   F  "Half" → "Half"  "Half the clever locks just broke": six padlocks with stamped tags on a rack; three
 *                       spring open on "broke", flickering, on some racks
 *   G  "Half" → end     "Half the chains don't hold": thin chains round the trails slip off; caption
 * Words: copy.ts V2. Word times: v2-time.ts. Mine: v2-poster.ts, v2-storm.ts, v2-stream.ts, v2-hud.ts.
 * Shared: A's hall (sh-hall.ts) and trails, B's log (sh-log.ts), C's AlarmBell and glyphs (sh-chorus.ts).
 * Edit map: ../EDIT.md (D · V2 + PRE2).
 */

// ---------------------------------------------------------------- tweakables
/** cut leads (s before the word the next shot opens on; G cuts 0.3 s AFTER the second "Half", so the open locks hold) */
const CUT = { C: 0.08, D: 0.1, E1: 0.03, E2: 0.11, E2b: 0.12, F: 0.1, G: -0.3 };
/** the SHARED.log entry cued onto "them" and followed in E2b: its `key` (MONITOR: NO ESCAPE…; never its text) */
const MON_KEY = 'monitor';
/**
 * B → C IN 16:9, THREE FRAMES SOONER (round 8; the critic's defect 6). A ribbon of the script glows out of focus across
 * the guard's brass horn at the frame's top left and ends at 123.88 s; the cut to the poster came at 124.00 (`CUT.C`
 * before "But"), so the horn stood as a dark shape for the last three frames: a flick before the cut. The cut comes
 * `lead` s before "But" now, on the ribbon's last frame. Only those three frames change: the poster's creep and the
 * read-along's change of place still start at `CUT.C` before "But" (the poster rests and the old line keeps its place
 * until then). `on: false`, or `&horn10=0` on the studio URL, = `CUT.C` (as it was). 9:16 is not touched (the ribbon is
 * outside its frame).
 */
const CUT_C_L = { on: true, lead: 0.2 };
let hornQ: boolean | undefined;
function cutC(portrait: boolean) {
  if (hornQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    hornQ = !(q && q.get('horn10') === '0');
  }
  return CUT_C_L.on && hornQ && !portrait ? CUT_C_L.lead : CUT.C;
}
/** E2a: the creep toward the MONITOR tile, as a share of the lens-to-aim distance, eased over the shot (minimum jerk:
 *  it rests at both cuts; it was a linear creep that ran on to "all" and so started and ended the shot moving) */
const E2A_PUSH = 0.1;
/** E2a in 9:16 (twelfth pass): the tall frame is a column of the panel (STAFF / MONITOR / COOLING), and the read-along
 *  lay on the COOLING tile, white on pale green over its legend. The lens and its aim drop `drop` m (a pedestal), the
 *  lens widens to `fov` and creeps `push` (of E2A_PUSH's lens-to-aim share) so the column stays whole, and the line sits
 *  at `place` on the cabinet's steel border under the grid (tiles 0.36 m tall, 0.06 m gaps, the grid ±0.6 m and the
 *  cabinet ±0.8 m round MONITOR's centre) */
const E2A_P = { drop: 0.12, fov: 56, push: 0.05, place: 0.88 };
/** E2a in 16:9 (thirteenth pass): the close has no dark ground (the wall above the cabinet is ~0.4 m over the frame's
 *  top), so Sable's line takes the bridge S8b's treatment over the bright tiles: dark ink (`theme`) on its pale scrim,
 *  at `place` (it was the light serif on the COOLING tile under the gradND) */
const E2A_L = { theme: 'paper' as const, place: 0.79, nd: false };
/**
 * E2a IN 16:9, THE LINE OFF THE TILE (round 8; the critic's defect 5). One sung line stood in three places in 4.7 s:
 * lower right under the guard (E1), in dark ink on a pale scrim across the foot of MONITOR: ALL QUIET, the tile that
 * carries the joke (E2a), then low centre on the printer (E2b). Now E2a does in 16:9 what it does in 9:16: the lens
 * and its aim drop `drop` m and the lens widens to `fov`, so MONITOR: ALL QUIET stands whole over COOLING: NORMAL and
 * the cabinet's dark border under the grid carries the line: the film's light serif at `place`, E2b's place, under
 * the foot filter (`nd`: gradND's `from` and `alpha`). `push` is the creep (of the lens-to-aim distance).
 * `on: false`, or `&quiet10=0` on the studio URL, = the close on the one tile with the line across its foot (as it was).
 */
const E2A_LOW = { on: true, drop: 0.3, fov: 45, push: 0.06, place: 0.9, nd: { from: 0.7, alpha: 0.7 } };
let quietQ: boolean | undefined;
function e2aLow(portrait: boolean) {
  if (quietQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    quietQ = !(q && q.get('quiet10') === '0');
  }
  return E2A_LOW.on && quietQ && !portrait;
}
/** the guard: which rack it hangs on (side, row, block, j), how high, how big */
const GUARD = { rack: [1, 0, 0, 5] as const, y: 2.2, scale: 1.35 };
/** the poster on the control room's back wall (left of the panel, right of the door), facing the glass */
const POSTER_AT = { pos: new THREE.Vector3(-2.95, 1.62 - FOOT_DROP / 4000, 6.975), yaw: Math.PI };
/** the storm's table stands apart from the hall (the hall is hidden in shot D) */
const STORM_AT = new THREE.Vector3(300, 0.9, 0);
/** F: the racks that carry the six locks (side, row, block, j): the first is the hero; the hasp's height */
const LOCK_RACKS: [number, number, number, number][] = [
  [-1, 0, 0, 4],
  [-1, 0, 0, 7],
  [-1, 0, 0, 10],
  [1, 0, 0, 9],
  [-1, 0, 0, 14],
  [1, 0, 0, 13],
  [-1, 0, 1, 2],
];
const LOCK_Y = 1.34;
/** F: the warm work lamp on the locks and the rack's door (world position, colour, power) */
const F_LAMP = { pos: new THREE.Vector3(-0.6, 2.6, -6.9), color: 0xffcf9a, power: 12 };
/** F in 9:16: the push onto the breaking three runs from the shot's start to this word (CAM.Fb.p), on the house
 *  glide (a first try held Fa to "locks" and pushed in 1.4 s: 46 px a frame) */
const F_PUSH_P = { to: 'brokeEnd' } as const;
/** G: the cables of thought overhead (x of each, height, run), and their cuffs: [cable, z, slips on: 'chains' | 'hold' | null] */
/** A1: the field's level as the first notes are written (sweep 8: at 1 the hall was a black frame with a few faint dots) */
const A1_FIELD_GAIN = 1.8;
/** D (16:9): the storm's caption and tags stand left of the chart's title block (centre x and width as shares of the
 *  frame; centred, the tag covered SURFACE in SURFACE PRESSURE ANALYSIS) */
const STORM_CAP = { x: 0.3, w: 0.46 };
const CABLES = { xs: [0.05, -1.25], y: 2.95, z0: -6.5, z1: -30 };
const CUFFS: [number, number, 'chains' | 'hold' | null][] = [
  [0, -10.45, 'chains'],
  [0, -11.15, null],
  [0, -11.85, 'hold'],
  [0, -12.6, null],
  [1, -10.8, 'hold'],
  [1, -11.9, null],
];
/** C: the poster's framings change by a CUT this long before "words" (panel 2) and "yesterday" (panel 3); each framing
 *  creeps in by POSTER_CREEP of its distance. (They used to whip from panel to panel in 0.42 s.) */
const POSTER_CUT = 0.3;
const POSTER_CREEP = 0.05;
/** C, 9:16: a panel close-up (panel 2 on "words", panel 3 on "yesterday") stands back far enough that the whole panel AND
 *  the poster's printed foot (THE GUARD NOW KNOWS THIS SHAPE, DAYS SINCE LAST RANG) sit above the read-along, which
 *  lies on the dark wall under the poster (round 3: the line sat on the foot's black lettering): the lens's distance (m)
 *  and how far below the panel's centre it aims (m). 16:9 keeps its framing (its line sits under the panel already).
 *  (sweep 7: 0.99 / 0.13 → 0.85 / 0.18, nearer and lower: the panel fills the frame and the title band, which the narrow
 *  frame cut at both edges, "E GUARD LEARNED TO", is out of it; thirteenth pass: 0.85 / 0.18 → 1.01 / 0.255, the sheet
 *  is 0.1 m taller with FOOT_DROP's blank band, so the lens stands back to keep the panel, the band and the foot above
 *  the line) */
const POSTER_PANEL_P = { d: 1.01, drop: 0.255 };
/** C, 16:9 (thirteenth pass): the read-along lay on the poster's printed foot in all three framings. Now the sheet has a
 *  blank band over its foot (v2-poster.ts FOOT_DROP; the 9:16 close above stands back for the taller sheet, 0.85 / 0.18
 *  before), and the line sits at `place` throughout (no jump at the cuts): on that blank band in the panel closes (their
 *  framing unchanged; the foot below the frame), and on the dark wall under the sheet in the whole-poster framing, which
 *  stands back to `whole` m (1.42 before) and aims `aim` m from panel 2's centre (−0.011 before) */
const POSTER_L = { place: 0.93, whole: 1.72, aim: -0.1005 };
/** B: the push from the guard onto its LISTEN FOR card runs from CARD_PUSH_LEAD s before "listen" to CARD_PUSH_END s
 *  after "escape", one min-jerk move from rest (0.7 s after the first push lands on "guard") to rest (a few frames before
 *  the cut to the poster). Round 3: it ran 1.85 s (0.5 / 0.3) and peaked at 32 px a frame in 9:16, 26 in 16:9. */
const CARD_PUSH_LEAD = 1.0;
const CARD_PUSH_END = 0.75;
/** The guard's ear (its brass horn) follows the pen nearest the bell, EASED: its aim is the weighted mean of where the
 *  nearest pen was over the last `window` s (`taps` samples, the newest heaviest; a time with no pen counts as the
 *  horn's rest, straight out from the bell). Sweep 10 round 3: it aimed at the nearest pen of that instant, so when one
 *  line ended and the next was elsewhere the horn jumped in one frame (16:9 at 123.73: the horn, a soft brass shape in
 *  the top-left corner, vanished 8 frames before the cut). window 0 = the old snap */
const EAR_EASE = { window: 0.6, taps: 19, rest: 1.5 };
/** C: the beacon sweeps this many passes over this long from "yesterday" */
const BEACON = { passes: 2, dur: 1.1 };
/** D: the chart spreads over this long, starting this far before "language" */
const CHANGE = { lead: 0.12, dur: 0.7 };
/** A1/A2 (16:9): the caption strip's centre and width (fractions of the frame width), left of the run readout at the
 *  top right (centred and 0.56 wide, it touched the readout) */
const HALL_CAP = { x: 0.4, w: 0.5 };
/** E1 (16:9): the read-along sits under the guard on the frame's dark right (place, centre x, width: fractions of the frame) */
const E1_LYRIC = { place: 0.9, x: 0.7, width: 0.5 };
/** the drift of Sable's script through the hour: era at [time, era] keys (eased between) */
const ERA = (T: V2Times): [number, number][] => [
  [T.t0, 0.0],
  [T.db[4], 0.55],
  [T.language - 0.6, 0.66],
  [T.language + 0.4, 1.0],
];
const APERTURE = { wide: 0.012, close: 0.006, macro: 0.0018 };
/** cameras (world, metres): l = 16:9, p = 9:16 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const CAM = {
  A1a: { l: { pos: V(-0.8, 2.7, -2.8), tgt: V(0.3, 2.0, -26), fov: 40 }, p: { pos: V(-0.5, 2.6, -2.6), tgt: V(0.2, 2.3, -26), fov: 64 } },
  A1b: { l: { pos: V(-0.45, 1.95, -5.2), tgt: V(0.3, 2.1, -26), fov: 38 }, p: { pos: V(-0.25, 1.9, -5.0), tgt: V(0.2, 2.3, -26), fov: 62 } },
  A2a: { l: { pos: V(-1.45, 1.9, -4.6), tgt: V(-0.75, 1.98, -7.0), fov: 38 }, p: { pos: V(-1.35, 1.88, -4.4), tgt: V(-1.0, 1.98, -7.0), fov: 52 } },
  A2b: { l: { pos: V(-0.55, 1.88, -4.8), tgt: V(0.05, 1.95, -7.0), fov: 38 }, p: { pos: V(-0.2, 1.86, -4.6), tgt: V(0.25, 1.95, -7.0), fov: 52 } },
  E1a: { l: { pos: V(1.1, 1.72, -7.12), tgt: V(1.8, 2.16, -8.5), fov: 36 }, p: { pos: V(1.2, 1.7, -7.05), tgt: V(1.8, 2.12, -8.5), fov: 52 } },
  E1b: { l: { pos: V(1.22, 1.8, -7.42), tgt: V(1.8, 2.16, -8.5), fov: 34 }, p: { pos: V(1.3, 1.78, -7.35), tgt: V(1.8, 2.12, -8.5), fov: 50 } },
  E2a: { l: { pos: V(0.15, 1.62, 5.55), tgt: V(0.6, 1.72, 6.87), fov: 34 }, p: { pos: V(0.25, 1.62, 5.4), tgt: V(0.6, 1.72, 6.87), fov: 52 } },
  E2b: { l: { pos: V(2.35, 1.35, 3.05), tgt: V(1.8, 0.98, 1.6), fov: 34 }, p: { pos: V(2.2, 1.4, 3.15), tgt: V(1.8, 0.98, 1.6), fov: 52 } },
  // portrait (sweep 7): back and square enough to the rack that all six locks and their tags stand in the tall frame
  // ("Half the clever locks" needs the whole row: off-axis, the receding row lost HONEYPOTS and cut FAKE EXITS), the
  // row centred at both ends of the drift
  // sweep 10 round 3. 16:9: fov 34 -> 40, the same place: the row of six was wider than the frame (the first lock and
  // NO-ESCAPE RULE's tag were cut by its edges). 9:16: the locks hang as two rows of three (v2-locks.ts LOCK_ROWS_P),
  // shot nearly square-on from 1.3 m (aimed a little right of the hasp: the tags hang to the right of their strings), a slow 4% push: every tag whole from the first frame to the last
  Fa: { l: { pos: V(-1.3, 1.4, -7.42), tgt: V(-1.99, 1.28, -7.6), fov: 40 }, p: { pos: V(-0.69, 1.25, -7.575), tgt: V(-1.99, 1.216, -7.655), fov: 48 } },
  /** 9:16 (sweep 7, sixth pass): the end of one eased push from Fa's six locks onto the three that break (THE GUARD,
   *  SUBMISSION TRAINING, NO-ESCAPE RULE) and TRAPS beside them, which holds; 1.6x, along Fa's line of sight; one slow
   *  glide from the shot's start lands on "broke"'s end (`F_PUSH_P`): the whole row sat small in a dark field */
  // 16:9 (sweep 9): held on Fa (its drift pushed HONEYPOTS out of the frame as the three broke)
  Fb: { l: { pos: V(-1.3, 1.4, -7.42), tgt: V(-1.99, 1.28, -7.6), fov: 40 }, p: { pos: V(-0.74, 1.249, -7.578), tgt: V(-1.99, 1.216, -7.655), fov: 48 } },
  // three-quarter along the hero cable, a touch below it: the cuffs recede (0 near, slips on "chains"; 1 holds;
  // 2 far, slips on "hold"), the cable running diagonally through the frame
  Ga: { l: { pos: V(0.95, 2.62, -9.75), tgt: V(0.05, 2.95, -10.95), fov: 44 }, p: { pos: V(0.85, 2.58, -9.6), tgt: V(0.05, 2.95, -10.95), fov: 56 } },
  Gb: { l: { pos: V(0.88, 2.66, -9.9), tgt: V(0.05, 2.95, -11.05), fov: 43 }, p: { pos: V(0.8, 2.62, -9.75), tgt: V(0.05, 2.95, -11.05), fov: 55 } },
};
type CamKey = keyof typeof CAM;

// ---------------------------------------------------------------- state
type Shot = 'A1' | 'A2' | 'B' | 'C' | 'D' | 'E1' | 'E2a' | 'E2b' | 'F' | 'G';
interface State {
  T: V2Times;
  hall: ShHall;
  log: ShLog;
  bell: AlarmBell;
  stream: GlyphStream;
  poster: TrainingPoster;
  storm: StormSheet;
  stormSet: THREE.Group;
  era: [number, number][];
  glow: THREE.PointLight;
  key: THREE.SpotLight;
  locks: LockRows;
  cables: ChainedCables;
  /** the tape line of the monitor's all-clear */
  monK: number;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(T: V2Times, t: number, P: boolean): Shot {
  if (t < T.db[2]) return 'A1';
  if (t < T.db[4]) return 'A2';
  if (t < T.but - cutC(P)) return 'B';
  if (t < T.now - CUT.D) return 'C';
  // (sweep 9: D holds to "He", not "overnight": the analogy's caption and its two tags had 1.8 s on the chart)
  if (t < T.he - CUT.E1) return 'D';
  if (t < T.so - CUT.E2) return 'E1';
  if (t < T.all - CUT.E2b) return 'E2a';
  if (t < T.half1 - CUT.F) return 'E2b';
  if (t < T.half2 - CUT.G) return 'F';
  return 'G';
}

function eraAt(keys: [number, number][], t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
  }
  return keys[keys.length - 1][1];
}

const camOf = (k: CamKey, P: boolean) => (P ? CAM[k].p : CAM[k].l);
function camLerp(a: CamKey, b: CamKey, u: number, P: boolean, ease: (u: number) => number = easeInOutCubic) {
  const A = camOf(a, P);
  const B = camOf(b, P);
  const e = ease(clamp01(u));
  return { pos: A.pos.clone().lerp(B.pos, e), tgt: A.tgt.clone().lerp(B.tgt, e), fov: lerp(A.fov, B.fov, e) };
}

const section: CinemaSection = {
  async setup(ctx) {
    await loadFonts();
    const cin = ctx.cin;
    const T = v2Times(ctx);
    const era = ERA(T);
    const hall = await ShHall.create(cin, { reflect: true });
    ctx.group.add(hall.group);
    // the log: the hour-one monitor line is cued onto "them" (it prints as the guard says all's well)
    const log = await ShLog.create(cin, ctx.clock);
    log.cueKey(MON_KEY, T.them - 0.25);
    // feed it up clear of the ribbon so the close-up can read it the moment it's typed
    log.feed(2, T.them + 0.35);
    log.panel.set('monitor', T.tells - 0.05, 'blink');
    log.panel.set('monitor', T.all, 'on');
    log.compile();
    const monJob = log.jobByKey(MON_KEY);
    const monK = monJob?.lines[0] ?? -1;
    log.group.position.copy(HALL.slots.printer);
    log.group.rotation.y = HALL.slots.printerYaw;
    log.panel.group.position.copy(HALL.slots.panel);
    log.panel.group.rotation.y = HALL.slots.panelYaw;
    ctx.group.add(log.group, log.panel.group);
    // the guard on its rack, facing the aisle
    const r = rackAt(...GUARD.rack);
    const bell = await AlarmBell.create(cin, { scale: GUARD.scale });
    bell.group.position.set(r.pos.x, GUARD.y, r.z);
    bell.group.rotation.y = Math.atan2(r.normal.x, r.normal.z);
    ctx.group.add(bell.group);
    // Sable's notes: the stream of light-painted script
    const stream = new GlyphStream({ t0: T.t0, t1: T.t1, era: (t) => eraAt(era, t), guard: { x: r.pos.x, y: GUARD.y, z: r.z, from: T.db[4] - 1.6 }, heroFrom: T.db[2] });
    ctx.group.add(stream.trails.mesh, stream.hero.mesh, stream.passing.mesh);
    // the guard's light: the stream's own glow behind it, and a cool key from the aisle (so the card reads)
    const glow = new THREE.PointLight(new THREE.Color(SH.cherenkov), 0, 3.2, 1.6);
    glow.position.set(r.pos.x - 0.45, GUARD.y + 0.25, r.z - 0.75);
    const key = new THREE.SpotLight(0xdfe6ff, 0, 7, 0.32, 0.6, 1.4);
    key.position.set(0.5, 3.6, r.z + 1.6);
    key.target.position.set(r.pos.x, GUARD.y, r.z);
    ctx.group.add(glow, key, key.target);
    // the training poster on the control room's back wall
    const poster = new TrainingPoster(cin.envMap, { wall: false });
    poster.group.position.copy(POSTER_AT.pos);
    poster.group.rotation.y = POSTER_AT.yaw;
    ctx.group.add(poster.group);
    // the storm on its table, apart
    const stormSet = new THREE.Group();
    stormSet.position.copy(STORM_AT);
    const storm = new StormSheet(cin.envMap);
    stormSet.add(storm.group);
    ctx.group.add(stormSet);
    // F: the six locks on a rack beside the aisle, and on racks further down
    const env = chorusEnv(cin.renderer);
    const locks = new LockRows(
      env,
      LOCK_RACKS.map((k) => {
        const rk = rackAt(...k);
        return { pos: new THREE.Vector3(rk.pos.x + rk.normal.x * 0.012, LOCK_Y, rk.z), normal: rk.normal };
      }),
    );
    ctx.group.add(locks.group);
    // G: cables of thought overhead, cinched by chain cuffs; half slip
    const slipT = (w: 'chains' | 'hold' | null) => (w === 'chains' ? T.chains + 0.05 : w === 'hold' ? T.hold + 0.05 : null);
    const cables = new ChainedCables(env, { ...CABLES, t0: T.half2 - CUT.G - 0.8, t1: T.t1 + 0.3, cuffs: CUFFS.map(([c, z, w]) => [c, z, slipT(w)] as [number, number, number | null]) });
    ctx.group.add(cables.group);
    ST.set(ctx, { T, hall, log, bell, stream, poster, storm, stormSet, era, glow, key, locks, cables, monK });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.log.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const { T } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT, P);
    const inStorm = shot === 'D';
    S.hall.group.visible = !inStorm;
    S.log.group.visible = !inStorm;
    S.log.panel.group.visible = !inStorm;
    S.bell.group.visible = !inStorm;
    // (A2's three close lines alone: the far notes behind them read as words over words; sweep 8)
    S.stream.trails.mesh.visible = !inStorm && shot !== 'G' && shot !== 'A2';
    S.stream.passing.mesh.visible = !inStorm && shot !== 'F' && shot !== 'G';
    S.stream.hero.mesh.visible = shot === 'A2';
    const guardShot = shot === 'B' || shot === 'E1';
    S.glow.intensity = guardShot ? 2.2 : 0;
    S.glow.color.set(eraAt(S.era, t) > 0.8 ? SH.violet : SH.cherenkov);
    S.key.intensity = guardShot ? 14 : 0;
    if (shot === 'F') {
      // a warm work lamp from the aisle onto the locks, their tags and the rack's door (sweep 9: cool, on a bar in black)
      S.key.intensity = F_LAMP.power;
      S.key.color.set(F_LAMP.color);
      S.key.position.copy(F_LAMP.pos);
      S.key.target.position.copy(S.locks.anchor(0, 2));
    } else if (shot === 'G') {
      S.key.color.set(0xdfe6ff);
      S.key.intensity = 6;
      S.key.position.set(1.0, 3.8, -10.2);
      S.key.target.position.set(0.05, 2.95, -11.2);
    } else {
      S.key.color.set(0xdfe6ff);
      const r = rackAt(...GUARD.rack);
      S.key.position.set(0.5, 3.6, r.z + 1.6);
      S.key.target.position.set(r.pos.x, GUARD.y, r.z);
    }
    S.glow.intensity = guardShot ? 2.2 : shot === 'G' ? 3.0 : 0;
    if (shot === 'G') {
      S.glow.position.set(0.25, 3.05, -11.2);
      S.glow.color.set(SH.violet);
    } else {
      const r = rackAt(...GUARD.rack);
      S.glow.position.set(r.pos.x - 0.45, GUARD.y + 0.25, r.z - 0.75);
    }
    S.poster.group.visible = shot === 'C';
    S.locks.group.visible = shot === 'F' || shot === 'G';
    S.locks.layout(P); // 9:16: two rows of three (LOCK_ROWS_P); 16:9: one row of six
    S.cables.group.visible = shot === 'G';
    S.stormSet.visible = inStorm;
    cin.scene.background = new THREE.Color(0x020306);

    let pos = V(0, 1.7, 0);
    let tgt = V(0, 1.7, -10);
    let fov = P ? 52 : 36;
    let ap = APERTURE.wide;
    let focus: number | undefined;
    let roll = 0;
    const bellGong = () => S.bell.anchor('gong');

    switch (shot) {
      case 'A1': {
        const c = camLerp('A1a', 'A1b', seg(t, T.t0, T.db[2]), P);
        ({ pos, tgt, fov } = c);
        focus = 6.5;
        break;
      }
      case 'A2': {
        const c = camLerp('A2a', 'A2b', seg(t, T.db[2], T.db[4]), P);
        ({ pos, tgt, fov } = c);
        ap = APERTURE.close;
        focus = pos.distanceTo(tgt);
        break;
      }
      case 'B': {
        // the push: from the aisle onto the bell (landing on "guard"), then onto its card on "escape"
        const gong = bellGong();
        const card = S.bell.anchor('card');
        const u1 = glide(seg(t, T.db[4], T.guard + 0.1));
        const u2 = glide(seg(t, T.listen - CARD_PUSH_LEAD, T.escape + CARD_PUSH_END));
        const look = gong.clone().lerp(card, u2);
        const far = V(0.1, 1.85, -5.4);
        const near = gong.clone().add(V(-1.05, -0.02, 0.85));
        const close = card.clone().add(V(-0.5, 0.0, 0.34));
        pos = far.clone().lerp(near, u1).lerp(close, u2);
        if (P) pos.add(V(-0.12, 0.02, 0.1));
        tgt = look;
        fov = P ? 46 : 30;
        ap = APERTURE.close;
        focus = pos.distanceTo(look);
        break;
      }
      case 'C': {
        // three still framings, cut on the words: the whole poster on "But he only knows", panel 2 on "words",
        // panel 3 on "yesterday" (picked on the FRAME's time, so a cut never blends two framings)
        const k2 = T.words - POSTER_CUT;
        const k3 = T.yesterday - POSTER_CUT;
        const ph = sub.frameT < k2 ? 0 : sub.frameT < k3 ? 1 : 2;
        const [p0, p1] = ph === 0 ? [T.but - CUT.C, k2] : ph === 1 ? [k2, k3] : [k3, T.now - CUT.D];
        // (the first framing's creep still starts at `CUT.C` before "But": with 16:9's earlier cut, `CUT_C_L`, it rests for
        // the three frames before that, and every frame from the old cut on is as it was)
        const u = glide(seg(t, p0, p1));
        // a panel close-up sits high in frame, its caption clear of the lyric line
        const drop = V(0, P ? -POSTER_PANEL_P.drop : -0.065, 0);
        const c = ph === 0 ? S.poster.panelCentre(1).add(V(0, P ? -0.011 : POSTER_L.aim, 0)) : S.poster.panelCentre(ph).add(drop);
        // distance: the whole poster, then a panel with its caption above the lyric line; a slow creep in
        const d = (ph === 0 ? (P ? 2.6 : POSTER_L.whole) : P ? POSTER_PANEL_P.d : 0.85) * (1 - POSTER_CREEP * u);
        tgt = c.clone();
        pos = tgt.clone().add(V(ph === 2 ? -0.04 : 0.08, 0.02, -d));
        fov = P ? 50 : 36;
        ap = APERTURE.macro;
        focus = d;
        const bu = seg(t, T.yesterday - 0.05, T.yesterday - 0.05 + BEACON.dur);
        const on = t > T.yesterday - 0.05 && bu < 1 ? Math.sin(bu * Math.PI) : 0;
        S.poster.update({ beacon: on, sweep: (bu * BEACON.passes) % 1, lamp: 1 - on * 0.4 });
        break;
      }
      case 'D': {
        const change = seg(t, T.language - CHANGE.lead, T.language - CHANGE.lead + CHANGE.dur);
        S.storm.update({ change, t });
        const low = S.storm.point(STORM.low.u, STORM.low.v);
        // framed on the god and his bolt (and, after the change, the low and its front)
        const mid = S.storm.point(P ? 0.34 : 0.44, P ? 0.44 : 0.46);
        const push = smooth(seg(t, T.now - CUT.D, T.overnight));
        const aim = mid.clone().lerp(low, 0.22 * push);
        pos = aim.clone().add(P ? V(0.02, 0.62 - push * 0.08, 0.3) : V(0.03, 0.5 - push * 0.07, 0.36 - push * 0.04));
        tgt = aim;
        fov = P ? 48 : 38;
        ap = APERTURE.macro;
        focus = pos.distanceTo(aim);
        break;
      }
      case 'E1': {
        const c = camLerp('E1a', 'E1b', seg(t, T.he - CUT.E1, T.so), P);
        ({ pos, tgt, fov } = c);
        ap = APERTURE.close;
        focus = pos.distanceTo(bellGong());
        break;
      }
      case 'E2a': {
        const c = camLerp('E2a', 'E2a', 0, P);
        ({ pos, tgt, fov } = c);
        pos.lerp(tgt, glide(seg(t, T.so - CUT.E2, T.all - CUT.E2b)) * (P ? E2A_P.push : e2aLow(P) ? E2A_LOW.push : E2A_PUSH));
        const tile = S.log.panel.anchor('monitor');
        tgt = tile.clone();
        if (P) {
          pos.y -= E2A_P.drop;
          tgt.y -= E2A_P.drop;
          fov = E2A_P.fov;
        } else if (e2aLow(P)) {
          pos.y -= E2A_LOW.drop;
          tgt.y -= E2A_LOW.drop;
          fov = E2A_LOW.fov;
        }
        ap = APERTURE.close;
        focus = pos.distanceTo(tile);
        break;
      }
      case 'E2b': {
        // close on the all-clear line as it's typed and fed up: a still frame where the line spends the shot (it used
        // to ride the paper's feeds, a jerk on each)
        const mk = S.monK;
        const pr = mk >= 0 ? steadyOn((tt) => S.log.linePoint(mk, tt, 24), T.all - CUT.E2b, T.half1 - CUT.F) : S.log.anchor('print');
        tgt = pr.clone();
        tgt.y -= P ? 0.02 : 0.025;
        pos = pr.clone().add(P ? V(0.03, 0.03, 0.3) : V(0.05, 0.02, 0.24));
        pos.lerp(pr, glide(seg(t, T.all - CUT.E2b, T.half1 - CUT.F)) * 0.08);
        fov = P ? 44 : 30;
        ap = APERTURE.close;
        focus = pos.distanceTo(pr);
        break;
      }
      case 'F': {
        // close on the hero rack's six locks; after "broke", ease back to show the next racks' locks
        // a slow drift that reveals the next racks' locks behind the hero row
        const c = P ? camLerp('Fa', 'Fb', seg(t, T.half1 - CUT.F, T[F_PUSH_P.to]), P, glide) : camLerp('Fa', 'Fb', seg(t, T.half1 - CUT.F, T.half2), P);
        ({ pos, tgt, fov } = c);
        ap = APERTURE.close;
        focus = pos.distanceTo(S.locks.anchor(0, P ? 4 : 3));
        break;
      }
      case 'G': {
        const c = camLerp('Ga', 'Gb', seg(t, T.half2 - CUT.G, T.t1), P);
        ({ pos, tgt, fov } = c);
        ap = APERTURE.close;
        focus = pos.distanceTo(S.cables.cuffWorld(0));
        break;
      }
    }
    cin.shot(pos, tgt, { fov, aperture: ap, focus, roll });

    // ---- the guard: still, its lamp green; the ear follows the nearest pen
    const g0 = bellGong();
    let pen: THREE.Vector3 | null = S.stream.nearestPen(t, g0);
    if (EAR_EASE.window > 0) {
      // a pure function of t: the same aim whatever order the frames render in
      const rest = g0.clone().add(V(0, 0, EAR_EASE.rest).applyQuaternion(S.bell.group.getWorldQuaternion(new THREE.Quaternion())));
      const acc = V(0, 0, 0);
      let w = 0;
      for (let i = 0; i < EAR_EASE.taps; i++) {
        const k = i / (EAR_EASE.taps - 1);
        const wi = 1 - k * 0.9;
        acc.addScaledVector(S.stream.nearestPen(t - k * EAR_EASE.window, g0) ?? rest, wi);
        w += wi;
      }
      pen = acc.multiplyScalar(1 / w);
    }
    S.bell.update({ t, listen: shot === 'B' ? smooth(seg(t, T.listen - 0.3, T.listen + 0.2)) * 0.9 + 0.1 : 0.7, lamp: guardShot ? 1 : 0.35, earAt: pen ?? undefined });

    // ---- the hall, the log, the stream
    const era = eraAt(S.era, t);
    if (!inStorm) {
      S.hall.update(cin, {
        t,
        field: { run: 1, violet: smooth(seg(era, 0.4, 1)), gain: shot === 'A1' ? A1_FIELD_GAIN : shot === 'B' || shot === 'E1' ? 0.75 : 1 },
        banks: 0,
        haze: 1,
        stars: { hour: nightHour(ctx.clock, t) },
        room: { light: 1, green: 1, door: 0 },
        tripod: { shutter: 1, timer: runClock(ctx.clock, t) },
      });
      S.log.update(t);
      S.stream.update(t, cin.pxH, { gain: shot === 'C' || shot === 'E2a' || shot === 'E2b' ? 0.8 : shot === 'F' ? 0.55 : shot === 'G' ? 0.2 : 1 });
      // the hero rack's three break on "just", between, and "broke"; the others' racks follow after "broke"
      if (shot === 'F' || shot === 'G') S.locks.update(t, { broke: T.broke, starts: [T.just, (T.just + T.broke) / 2, T.broke] });
      if (shot === 'G') S.cables.update(t, cin.pxH);
    }

    // ---- grade: THE EXPOSURE in the hall; THE LOG's in the control room; the prints their own
    if (shot === 'C') {
      gradeLog(cin);
      Object.assign(cin.grade, { exposure: 1.05, bloom: 0.3, halation: 0.3, vignette: 0.5, grain: 0.09, contrast: 1.06 });
    } else if (shot === 'D') {
      Object.assign(cin.grade, { exposure: 1.12, bloom: 0.35, halation: 0.28, vignette: 0.5, grain: 0.08, contrast: 1.05 });
    } else if (shot === 'E2a') gradeLog(cin);
    else if (shot === 'E2b') {
      // darker below the line, so the read-along sits on the printer's shadowed body
      gradeLog(cin);
      Object.assign(cin.grade, { exposure: 0.74, vignette: 0.7 });
    }
    else gradeExposure(cin);
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const { T } = S;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t, P);
    // bright paper under the lyric line (the poster, the woodcut and chart, the printout): a grad filter
    // (the poster's own lettering sits under the lyric line, so its grad is heavier)
    // a graduated ND under the read-along where it lies on bright paper or a lit panel (E2a: the light serif on the pale
    // green tiles was hard to read)
    if (shot === 'E2a' && e2aLow(P)) gradND(cin, E2A_LOW.nd);
    else if (shot === 'C' || shot === 'D' || (shot === 'E2a' && (P || E2A_L.nd)) || shot === 'E2b') gradND(cin, { from: shot === 'C' ? (P ? 0.7 : 0.66) : P ? 0.66 : 0.58, alpha: shot === 'D' ? 0.93 : shot === 'C' ? 0.8 : shot === 'E2a' ? 0.7 : shot === 'E2b' ? 0.62 : 0.55 });
    const inHall = shot === 'A1' || shot === 'A2' || shot === 'E1';
    // portrait: the run readout sits at the top centre, so captions drop below it
    const capY = P ? (inHall ? 0.2 : 0.13) : 0.12;
    if (shot === 'A1') caption(cin, V2.hour.caption, { id: 'sixteen/v2/cap-hour', y: capY, a: seg(t, T.t0 + 0.6, T.t0 + 1.0), frame: 15, ...(P ? {} : HALL_CAP) });
    if (shot === 'A2') caption(cin, V2.hour.caption2, { id: 'sixteen/v2/cap-hour2', y: capY, a: seg(t, T.db[2] + 0.3, T.db[2] + 0.7), frame: 15, ...(P ? {} : HALL_CAP) });
    if (shot === 'B') caption(cin, V2.guard.caption, { id: 'sixteen/v2/cap-guard', y: capY, a: seg(t, T.guard, T.guard + 0.3), frame: 16 });
    if (shot === 'D') {
      const old = 1 - seg(t, T.language - 0.1, T.language + 0.2);
      const nu = seg(t, T.language + 0.25, T.language + 0.55);
      tag(cin, V2.storm.old, cin.W * (P ? 0.5 : STORM_CAP.x), cin.H * (P ? 0.12 : 0.11), { id: 'sixteen/v2/tag-old', a: old * seg(t, T.now, T.now + 0.3), size: P ? 30 : 26 });
      caption(cin, V2.storm.caption, { id: 'sixteen/v2/cap-storm', y: P ? 0.11 : 0.1, x: P ? 0.5 : STORM_CAP.x, w: P ? 0.8 : STORM_CAP.w, a: seg(t, T.language + 0.2, T.language + 0.5), frame: 18 });
      tag(cin, V2.storm.new, cin.W * (P ? 0.5 : STORM_CAP.x), cin.H * (P ? 0.2 : 0.205), { id: 'sixteen/v2/tag-new', a: nu, size: P ? 30 : 26, color: '#D9C9FF' });
    }
    if (shot === 'E1') {
      caption(cin, V2.deaf.caption, { id: 'sixteen/v2/cap-deaf', y: capY, a: seg(t, T.nothing, T.nothing + 0.3), frame: 19 });
      // what it listens for (its card) and what streams past it
      const cp = cin.project(S.bell.anchor('card'));
      const ta = seg(t, T.hears - 0.1, T.hears + 0.2);
      if (cp.visible) tag(cin, V2.deaf.card, cp.x + (P ? 60 : 150), cp.y + (P ? 260 : 190), { id: 'sixteen/v2/tag-card', a: ta, tx: cp.x, ty: cp.y, align: 'left' });
      // the stream behind the bell: a fixed point in the passing run (left of and behind the bell)
      const sp = cin.project(S.bell.anchor('gong').add(V(-0.75, 0.1, -0.8)));
      if (sp.visible) tag(cin, V2.deaf.stream, sp.x - (P ? 20 : 60), sp.y - (P ? 220 : 170), { id: 'sixteen/v2/tag-stream', a: ta, tx: sp.x, ty: sp.y, align: 'right', color: '#D9C9FF' });
    }
    if (shot === 'E2b') caption(cin, V2.allClear.caption, { id: 'sixteen/v2/cap-clear', y: capY, a: seg(t, T.all, T.all + 0.3), frame: 20 });
    if (shot === 'F') tag(cin, V2.locks.head, cin.W * 0.5, cin.H * (P ? 0.12 : 0.1), { id: 'sixteen/v2/tag-locks', a: seg(t, T.half1 - 0.1, T.half1 + 0.2), size: P ? 32 : 28 });
    if (shot === 'G') {
      caption(cin, V2.chains.caption, { id: 'sixteen/v2/cap-chains', y: capY, a: seg(t, T.chains, T.chains + 0.3), frame: 21 });
      const cp = cin.project(S.cables.cuffWorld(1));
      if (cp.visible) tag(cin, V2.chains.tag, cp.x + (P ? 0 : 60), cp.y + (P ? 260 : 190), { id: 'sixteen/v2/tag-chain', a: seg(t, T.half2, T.half2 + 0.25), tx: cp.x, ty: cp.y + 12, align: P ? 'center' : 'left' });
    }
    if (inHall) readout(cin, { hms: runClock(ctx.clock, t), pct: interpreted(ctx.clock, t), a: 1, label: V2.readout.interpreted, flash: hit(t, T.language, 0.5) });
  },

  lyrics(ctx, t): LyricLook {
    const S = ST.get(ctx);
    const P = ctx.cin.portrait;
    const shot = S ? shotAt(S.T, t, P) : 'A1';
    // 16:9's earlier cut to the poster (`CUT_C_L`): the old line keeps B's place for the three frames to the old cut
    // time, so it does not hop down the frame for a tenth of a second before the new line comes in
    if (S && shot === 'C' && t < S.T.but - CUT.C) return { ...VOICES, place: P ? 0.84 : 'low' };
    if (shot === 'D') return { ...VOICES, place: P ? 0.86 : 0.88 };
    // C: 16:9 on the poster's blank band (panel closes) / the wall under it (the whole poster), POSTER_L
    if (shot === 'C') return { ...VOICES, place: P ? 0.84 : POSTER_L.place };
    // E1: the guard's side of the frame is dark below it; the script streams across the left and middle (a light serif
    // over the light script was hard to read)
    if (shot === 'E1') return { ...VOICES, place: P ? 0.9 : E1_LYRIC.place, x: P ? 0.5 : E1_LYRIC.x, width: P ? 0.84 : E1_LYRIC.width };
    // E2a: 9:16 on the cabinet's border under the grid (E2A_P); 16:9 in dark ink on a pale scrim over the tiles (E2A_L)
    if (shot === 'E2a' && e2aLow(P)) return { ...VOICES, place: E2A_LOW.place };
    if (shot === 'E2a') return P ? { ...VOICES, place: E2A_P.place } : { voices: { ...VOICES.voices, lead: { font: 'serif', theme: E2A_L.theme } }, place: E2A_L.place };
    // F: below the hanging tags
    if (shot === 'F') return { ...VOICES, place: P ? 0.84 : 0.91, x: P ? 0.5 : 0.62 };
    return { ...VOICES, place: P ? 0.84 : 'low' };
  },
};

export default section;
