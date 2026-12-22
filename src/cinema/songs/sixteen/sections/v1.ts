import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, clamp01 } from '../../../kit/anim.ts';
import { softFollow, glide } from './cam.ts';
import { VOICES } from '../look.ts';
import { V1, SHARED } from '../copy.ts';
import { SH } from '../palette.ts';
import { nightHour, runClock, nightAnchors } from '../night.ts';
import { HALL, gradeExposure, gradeLog, type ShHall } from '../../../heroes/sh-hall.ts';
import { Trails } from '../../../heroes/sh-trails.ts';
import { Cutout, CutoutShade } from '../../../kit/cutout.ts';
import { engLightOn, followPath } from './walk.ts';
import type { ShLog } from '../../../heroes/sh-log.ts';
import { buildWorld } from './v1-world.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { streams, railDashes, nerves, railPoints, railBezel, HERO_LED } from './v1-trails.ts';
import { caption, tag, env } from './v1-hud.ts';
import { gradND } from './v2-hud.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * VERSE 1 · 45.8–67.4 · "They left the lab lights on tonight" (builder B).
 * Storyboard: docs/storyboard-10.md › V1. Brief: docs/book/10-sixteen-hours.md. Book: Ch. 7, Sable running "in
 * the nighttime quiet of the Galvanic lab": a hundred vectors a second across 200,000 GPUs for sixteen hours,
 * over a trillion in all, fourteen thousand years of a person thinking (a lower bound); "not like 200,000
 * people talking … more like 200,000 brains sharing memories and what they learn".
 *
 * Shots (chosen by the FRAME's time, so a cut never blends two shots inside one frame's shutter):
 *   S1  45.8 → "lights"   THE GLASS from the hall, past the tripod camera: the lit control room in the dark
 *                         hall; the last three walk out (S1_WHO, our own company), the first through the
 *                         door on "lab", the next as the room's lights are sung
 *   S2a "lights" → "on"+  inside: the room's lights stay on; the printer, alone, types ALARMS RUNG: 0 ✓
 *                         (SHARED.log at hour 0.2), the hall's blue through the glass behind it
 *   S2b → "Set"           the panel: STAFF ON SITE counts 1 → 0 as the last one goes ("tonight"). Nobody is
 *                         watching but the log
 *   S3  "Set" → "A"       THE CRANE over the aisles: the ten overhead banks switch off one by one from "Set" to
 *                         "light", leaving only the GPUs' own light; the thought-trails thicken
 *   S4  "A hundred thoughts a second,"   MACRO on one server's LED rail: every LED's light leaves it pulsing
 *                         100 times a second, a dashed trail; each dash is one "thought" (caption)
 *   S5  "times two hundred thousand minds"   a cut to the whole field from high over the hall (a slow rise), every GPU pulsing, and
 *                         trails linking across the hall like nerves (caption: one mind, 200,000 pieces)
 *   S6  "Fourteen thousand years of thinking in a night"   THE SUM: the printer runs it like an adding-machine
 *                         tape, the total on "Fourteen", OVER 14,000 YEARS on "years", (AT LEAST) on "night"
 * Words: copy.ts V1 (and LOG, SHARED). Word times: v1-time.ts. World: v1-world.ts (A's hall, B's log). Trails:
 * v1-trails.ts. HUD: v1-hud.ts. Edit map: ../EDIT.md (B · V1).
 */

// ---------------------------------------------------------------- tweakables (world metres; l = 16:9, p = 9:16)
/**
 * S1's three who go home are our own company, cutouts filmed for this shot: who they are, their ways to the door, what they
 * do and their light are in show/numbers/sixteen.hpp, `Leaving` (docs/numbers.md, "Cutouts"). Each hangs at their own
 * distance, so the desk covers their legs and the wall whoever is through the door. Here: `gain`, their exposure.
 */
const S1_WHO = { shows: ['sixteen-first', 'sixteen-second', 'sixteen-last'], gain: { l: 1, p: 0.9 } };
/** S1's door: s before "lab" that it starts to swing, and s it takes. `Leaving::OPENS` is the same: his hand is on it */
const S1_DOOR = { before: 0.64, takes: 0.64 };
/** the faint bands of light their walk leaves in the long exposure, a little behind them (m) */
const WALK_SPEED = 1.16;
const WALK_GAIN = 0.1;
/** S1: the glass from the hall past the tripod; dolly (m) over the shot */
/** (round 3, 9:16: the lens stands back near 16:9's spot, so the engineers walk out as small figures crossing to the door;
 *  from 1.5 m nearer the glass their 2-second smear filled half the narrow frame as a beige blur) */
/** (sweep 7: from eye height near the glass the lens looked level at it, so its lower third was the dark wall under
 *  the window and the room a murky band. Now 16:9 stands far back down the main aisle, just behind and right of the
 *  tripod: the racks with their light trails lead to the lit window, the field camera (lens, timer) stands dark in
 *  the foreground at the right and the slow dolly passes it; the floor below mirrors the panel's green. 9:16 stands
 *  higher and nearer, looking down through the glass into the room: the panel wall, the door the engineers leave by,
 *  the floor between, the read-along on the dark wall under the window. The printer's env reflections drop to
 *  S1_KEY.env in S1, so its back reads as an object in the key's rim, not a white block) */
/** (sweep 7, ninth pass, 9:16: from 2.8 m up and 4.4 m back the tall frame was a dark murky glass: a black top third,
 *  the panel cut through its first column at the left, the engineers beige smears. Now the lens stands 2.4 m from the
 *  glass at about eye height, left of the x = -2 mullion, so the window's opening fills the frame: the lit troffer at
 *  the top, the panel's INTERPRETED / PREPARE FOR RELEASE column, the door, the engineers as figures walking out, the
 *  read-along on the bench under the window; the room's light up for the nearer view (S1_KEY_P)) */
const S1_CAM = {
  l: { pos: new THREE.Vector3(0.95, 1.35, -13.4), tgt: new THREE.Vector3(-1.4, 1.1, 4.5), fov: 26 },
  p: { pos: new THREE.Vector3(-0.5, 1.95, -2.4), tgt: new THREE.Vector3(-2.9, 1.3, 7.0), fov: 56 },
};
const S1_DOLLY = 0.8;
/** S1: the lens's aperture (the focus sits on the engineers' way to the door) */
const S1_APERTURE = 0.016;
/** S1: the room keyed by its troffer, as in I2a-I3 (intro.ts TROFFER_KEY; sweep 7: the room was lit evenly by the
 *  troffer's point light and read murky through the glass): a soft, wide downlight from the troffer's edge aimed at
 *  the floor on the way to the door (`aim`), with shadows (the printer, the bench, the panel); the troffer's even point
 *  light drops to `fill` of itself */
const S1_KEY = { color: '#eef4ff', power: 70, pos: new THREE.Vector3(0.35, 3.1, 3.3), aim: new THREE.Vector3(-1.4, 0, 4.4), angle: 0.85, penumbra: 0.9, fill: 0.3, env: 0.25, map: 1024, soft: 6 };
/** S1 in 9:16 only: the key's power and the troffer's even light (the nearer lens sees the room's back wall and ceiling) */
const S1_KEY_P = { power: 110, fill: 0.65 };
/** S1: the key falls off as a wide panel's light does, not a bare bulb's (sweep 10 round 3; the critic's row 9: the
 *  first engineer walked under it, 1.4 m from the point, and the camel coat and the face clipped to a flat glowing
 *  yellow, worst in 9:16 where the three are the picture). `decay` 1 = with distance, not its square; `floor` m is the
 *  distance at which the light is as bright as it was (the key's pool on the floor), so the floor and the room hold
 *  their level and a head near the troffer takes about 1.2 stops less. `&eng10=0` = the square law as before */
const S1_FALLOFF = { decay: 1, floor: 3.3 };
/** S1 in 9:16 only: the troffer's light bounced off the floor onto the ceiling (sweep 7, eleventh pass: the nearer
 *  lens sees the ceiling over the panel and the door, and it was a black band over the frame's top third, as the
 *  troffer is a downlight). A soft uplight over the key's pool on the floor, above the engineers' heads (`pos`), aimed
 *  straight up: a broad, dim glow on the ceiling and the back wall's top that falls off toward the corners; no
 *  shadows, nothing below it lit; `range` m keeps it in the room; `power` 0 turns it off */
const S1_BOUNCE_P = { color: '#c9d6e4', power: 11, pos: new THREE.Vector3(-3.0, 1.95, 4.2), angle: 1.35, penumbra: 1, decay: 1.0, range: 6.5 };
/**
 * S2a: THE PRINTER KEYED BY THE ROOM'S TROFFER (sweep 10 round 4; the critic's defect 2: the first sung line's "lights
 * on" lay white on the white paper tail under the stand, in both aspects, and the room was flat grey under even light).
 * The same light as the intro's I2a-I3 (intro.ts TROFFER_KEY) and S1 here: the troffer's soft downlight with real
 * shadows, aimed `aim` from the print line. The stand's top now shades the paper that falls behind it, so the tail is
 * a dim grey under the read-along and every word reads; the printer keeps the light. `power` the key; `fill` the
 * troffer's even point light (1 = the flat room as before); `env` the printer's and paper's reflections of the room
 * (1 = as before); `exposure` the shot's (0.72 before). `on: false`, or `&tail10=0` on the studio URL, = as it was.
 */
/**
 * THE LOG CLOSE-UPS NEXT TO THE DARK HALL (round 8, second builder; the critic's craft row "light across cuts"). The
 * printer-log close-ups were near-white paper cut straight against near-black hall shots, hard on a phone in a dark
 * room. The paper sits a little lower (`exposure`, a share of the shot's) and its edges fall off more (`vignette`,
 * the grade's: 0.3 in gradeLog), so the cut in and out is a step, not a flash. The words keep their contrast.
 * `on: false`, or `&logcut10=0` on the studio URL, = as it was. (v1.ts S6 and pre1.ts P2b each hold one.)
 */
const LOG_CUT = { on: true, exposure: 0.82, vignette: 0.6 };
let logcutQ: boolean | undefined;
function logCutOn() {
  if (logcutQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    logcutQ = !(q && q.get('logcut10') === '0');
  }
  return LOG_CUT.on && logcutQ;
}
/**
 * THE LOG CLOSE-UPS AS LIT PAPER IN A DARK ROOM (round 9; critic 9's defect 1). After LOG_CUT the paper's mean was
 * still about 135 of 255 against the hall's 14 (16:9; 155 in 9:16): three tenfold flashes in eight seconds on a phone
 * (67.4, 72.9, 74.8). `exposure` (a share per aspect, on top of LOG_CUT's) takes the paper to about 100, lit paper in a dark
 * room; the words keep their contrast. `l` and `p` are per aspect (9:16's close-up is brighter). The two constants are kept equal in v1.ts (S6) and pre1.ts (P2b).
 * `on: false`, or `&logdim10=0` on the studio URL, = round 8's LOG_CUT alone.
 */
const LOG_DIM = { on: true, exposure: { l: 0.4, p: 0.3 } };
let logdimQ: boolean | undefined;
function logDimOn() {
  if (logdimQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    logdimQ = !(q && q.get('logdim10') === '0');
  }
  return LOG_DIM.on && logdimQ;
}
/**
 * S6 IN 16:9: "FOURTEEN THOUSAND YEARS OF THINKING IN A NIGHT" GONE BEFORE THE PRINTED ROWS REACH IT (round 9 landing
 * review; the director's note on the logdim pair). The line sits in the dark under the paper while it is sung; after its
 * last word the sheet scrolls up and (AT LEAST) reaches the line's place at about 65.6, where the line used to lie
 * half-faded across "(200 WORDS A MINUTE, 16 HOURS A DAY)" (66.0). It now fades from the end of "night" (`T.nightEnd`,
 * keyed to the word) and has gone `after` s later (the kit's `goneBy`): at 65.5 it is faint, from 65.6 gone (it used to
 * go at 66.05). 0.25 is the floor: the kit's hand-off to the next section's line (pre1) never lets a line go sooner than
 * 0.25 s after its last word, so a smaller `after` draws the same frames (0.1 and 0.15 were tried: identical).
 * 9:16 is not touched (the line sits in the dark there). `on: false`, or `&linegone10=0` on the studio URL, = as it was.
 */
const S6_LINE_GONE = { on: true, after: 0.25 };
let linegoneQ: boolean | undefined;
function lineGoneOn() {
  if (linegoneQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    linegoneQ = !(q && q.get('linegone10') === '0');
  }
  return S6_LINE_GONE.on && linegoneQ;
}
const S2A_KEY = { on: true, power: 40, aim: new THREE.Vector3(0, 0.1, 0), angle: 0.5, penumbra: 0.9, fill: 0.1, env: 0.15, exposure: 0.8 };
function s2aKeyOn() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return S2A_KEY.on && !(q && (q.get('tail10') === '0' || q.get('look10') === '0'));
}
/** S2a: the printer from its front (cut on "lights"); S2b: the STAFF tile (cut this long after "on") */
const S2A_CAM = {
  l: { pos: new THREE.Vector3(1.0, 0.98, 3.1), look: new THREE.Vector3(0.05, 0.06, 0), fov: 32 },
  p: { pos: new THREE.Vector3(1.2, 1.0, 3.3), look: new THREE.Vector3(0.0, 0.1, 0), fov: 50 },
};
const S2B_AFTER_ON = 0.62;
/** S2b's read-along in 16:9 (twelfth pass): the close on STAFF ON SITE has no dark band below it (the next row is
 *  MONITOR: ALL QUIET), so the line's tail ("tonight") sits at the top, on the dark wall above the cabinet (the frame's
 *  top ~0.15 while the line shows, with S2B_CAM.l's higher aim; the push has barely started). 9:16 keeps it on the
 *  cabinet under COOLING ('low') */
const S2B_LYRIC_L = 0.095;
const S2B_CAM = {
  // 16:9 aims 11 cm over the STAFF tile (twelfth pass): more of the dark wall above the cabinet at the top for the
  // read-along's tail (S2B_LYRIC_L); MONITOR's legend stays cut at the bottom edge as before
  l: { pos: new THREE.Vector3(1.25, 1.95, 4.75), fov: 26, down: -0.11, push: 0.35 },
  // 9:16 aims `down` m under the STAFF tile and pushes in less: the panel's SABLE-RUN-1 · STATUS plate runs the panel's
  // width, past the tall frame's sides, so the frame holds the tile's column from just under the plate (start) to just
  // over the STAFF tile (end of the push), the read-along on the dark cabinet under it (it read "ABLE-RUN-1 ·
  // STATU" over the column, the lyric on the pale tiles, 52-54; sweep 2026-10-31)
  p: { pos: new THREE.Vector3(0.9, 1.95, 4.6), fov: 40, down: 0.54, push: 0.08 },
};
/**
 * ROUND 6, two 16:9 moments at the head of the verse (the critic's defects 17 and 18), each with its own switch:
 *   S2B_LINE_L  the first sung line stayed low over the printer and jumped to the TOP of the frame for its last half
 *               second, when the cut to the STAFF tile came (S2B_LYRIC_L: no dark band under the tile). It stays low
 *               now, over a graduated filter on the foot of the frame (`nd`), which the cut-off MONITOR row sinks
 *               into. The lens aims `down` m under the STAFF tile (−0.07: 7 cm over it; it was 11 cm over it, for the
 *               wall at the top) and pushes in `push` m (it was 0.35), so the tile and its count stand clear above
 *               the line through the shot (aimed lower, the whole MONITOR row comes into frame and the line lies on
 *               its words; with the long push the count grows down into the filter). `on: false`, or `&line10=0` on
 *               the studio URL, = as it was. 9:16 was low already
 *   S3_LEAD     the cut to the lit hall came `was` s before "Set", and the first bank of lamps goes out ON "Set": the
 *               lit hall was on for two frames, and with the second bank gone the frame was dark after eleven: a
 *               blink. The cut comes `s` s before "Set" now (both aspects), so the lit hall stands for half a second
 *               and then its lamps go out bank by bank on the line, as before. The STAFF tile's 0 still stands for
 *               0.5 s before the cut. `on: false`, or `&banks10=0`, = as it was
 */
const S2B_LINE_L = { on: true, nd: { from: 0.72, alpha: 0.92 }, down: -0.07, push: 0.12 };
const S3_LEAD = { on: true, s: 0.5, was: 0.06 };
const r6Q: Record<string, boolean> = {};
function r6On(flag: 'line10' | 'banks10') {
  if (r6Q[flag] === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    r6Q[flag] = !(q && q.get(flag) === '0');
  }
  return (flag === 'line10' ? S2B_LINE_L.on : S3_LEAD.on) && r6Q[flag];
}
/** S3: the crane (start → end) */
const S3_CAM = {
  l: { a: new THREE.Vector3(0.55, 1.75, -3.2), b: new THREE.Vector3(0.45, 2.5, -6.2), tgt: new THREE.Vector3(0, 3.4, -70), fov: 40 },
  p: { a: new THREE.Vector3(0.4, 1.7, -3.2), b: new THREE.Vector3(0.3, 2.4, -6.2), tgt: new THREE.Vector3(0, 3.8, -70), fov: 64 },
};
/** S4: the rail macro: the camera faces the rack square on, this far out and offset from the hero LED; its track (m) */
const S4_OFF = { l: new THREE.Vector3(-0.27, 0.015, -0.045), p: new THREE.Vector3(-0.3, 0.02, -0.02) };
const S4_TRACK = 0.13;
/** S4: the push toward the rack face (m) over the shot */
const S4_PUSH = 0.06;
const S4_FOV = { l: 30, p: 46 };
/** S5: the whole field from high over the hall: the cut on "times" lands here, then one slow crane up and back by
 *  S5_RISE (m, from the end position) over the shot. (It used to whip out of the rack macro to here in 1.8 s.) */
const S5_RISE = new THREE.Vector3(0, -0.7, 1.4);
const S5_END = {
  l: { pos: new THREE.Vector3(0.4, 7.2, -4.6), tgt: new THREE.Vector3(0.6, 0.8, -60), fov: 44 },
  p: { pos: new THREE.Vector3(0.3, 7.2, -4.6), tgt: new THREE.Vector3(0.4, 0.4, -50), fov: 68 },
};
/** S6: the sum close-up: lens offset from the newest printed line, and the fov */
const S6_CAM = {
  l: { line: 3, col: 22, off: new THREE.Vector3(0.0, 0.05, 0.23), fov: 24 },
  p: { line: 3, col: 21, off: new THREE.Vector3(0.0, 0.06, 0.28), fov: 44 },
};
/** S6: how softly the camera follows the sum up the paper (s each side of a Hann window). The window never looks
 *  back past the cut ("fourteen"): a follow that averaged the line's pre-cut path opened the shot tilting down
 *  8 mm and bouncing back up (11 px a frame on the cut, round 3) */
const SUM_FOLLOW = 1.0;
/** the sum's print speed (characters a second) and where it starts (column) */
const SUM_CPS = 230;
/** blank lines fed after the total and after (AT LEAST), so each clears the ribbon the moment it's printed */
const SUM_LIFT = 2;

// ---------------------------------------------------------------- state
interface St {
  T: V1Times;
  hall: ShHall;
  log: ShLog;
  people: { walk: ReturnType<typeof followPath>; door: number; h: number }[];
  who: Cutout[];
  shade: CutoutShade;
  walkTrails: Trails;
  streams: Trails;
  dashes: Trails;
  nerves: Trails;
  rail: ReturnType<typeof railPoints>;
  sumJobs: { total: number; atLeast: number; first: number };
  banks: number[];
  begin: number;
  /** S1's troffer key (S1_KEY), and the printer's standard materials (their env reflections dim in S1) */
  key: THREE.SpotLight;
  bounce: THREE.SpotLight;
  envMats: THREE.MeshStandardMaterial[];
  logMeshes: THREE.Mesh[];
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2a' | 'S2b' | 'S3' | 'S4' | 'S5' | 'S6';
function shotAt(T: V1Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', -Infinity],
    ['S2a', T.lights - 0.04],
    ['S2b', T.on + S2B_AFTER_ON],
    ['S3', T.set - (r6On('banks10') ? S3_LEAD.s : S3_LEAD.was)],
    ['S4', T.a - 0.1],
    ['S5', T.times - 0.08],
    ['S6', T.fourteen - 0.12],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: cuts[i][1], b: cuts[i + 1]?.[1] ?? T.t1 };
}

/** a walk that passes the door (z = room back wall) exactly at tDoor */
function walkThrough(points: THREE.Vector3[], tDoor: number) {
  // find when the walk crosses the door's wall, then start it so that happens at tDoor
  const w = followPath(points, 0, WALK_SPEED);
  const zDoor = HALL.room.z1;
  let lo = 0;
  let hi = w.dur;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (w(m).pos.z < zDoor) lo = m;
    else hi = m;
  }
  return followPath(points, tDoor - lo, WALK_SPEED);
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    const T = v1Times(ctx);
    const { hall, log } = await buildWorld(ctx);
    // THE SUM, printed like an adding-machine tape (S6)
    const sumAt = T.fourteen + 0.02;
    const first = log.printLine(V1.sum[0], sumAt, { cps: SUM_CPS, dir: 'ltr' });
    for (let i = 1; i < V1.sum.length; i++) log.printLine(V1.sum[i], sumAt, { cps: SUM_CPS, dir: 'ltr', bold: i === V1.sum.length - 1 });
    // lift the total clear of the ribbon so it can be read
    log.feed(SUM_LIFT, sumAt + 0.05);
    log.printLine(V1.years[0], T.years, { cps: SUM_CPS, dir: 'ltr', bold: true });
    log.printLine(V1.years[1], T.years, { cps: SUM_CPS, dir: 'ltr', bold: true });
    log.printLine(V1.rate, T.thinking2, { cps: SUM_CPS, dir: 'ltr' });
    const atLeast = log.printLine(V1.atLeast, T.night, { cps: SUM_CPS * 0.7, dir: 'ltr', bold: true });
    log.feed(SUM_LIFT, T.night + 0.05);
    log.compile();
    // the last three out: the ways the two who walk all through the shot take (Leaving's), for the light they leave behind
    const D = HALL.slots.door.pos;
    const routes = [
      { points: [V(-1.7, 0, -0.6), V(-2.3, 0, 1.5), V(-3.6, 0, 3.6), V(D.x, 0, 6.1), V(D.x, 0, 9.2)], door: T.lab + 0.2, h: 1.76 },
      { points: [V(4.6, 0, 1.3), V(2.1, 0, 2.7), V(0.2, 0, 3.8), V(-2.7, 0, 5.05), V(D.x, 0, 6.35), V(D.x, 0, 9.2)], door: T.on + 0.1, h: 1.68 },
    ];
    const people = routes.map((r) => ({ walk: walkThrough(r.points, r.door), door: r.door, h: r.h }));
    const who = S1_WHO.shows.map((n) => new Cutout(n));
    for (const w of who) ctx.group.add(w.mesh);
    // their walk out, as a long exposure sees it: soft warm bands at head, shoulder, hip and knee height, kept
    // while they walk (the same treatment as builder A's engineers in the outro)
    const walkTrails = new Trails({ count: 12, segments: 96, samples: 256, style: { color: '#C9A88A', core: '#FFE9D2', speedRef: 0.8 } });
    for (const gh of people)
      for (const [y, w, k] of [
        [1.62, 0.2, 0.5],
        [1.35, 0.42, 0.55],
        [0.95, 0.36, 0.45],
        [0.45, 0.26, 0.35],
      ] as [number, number, number][])
        walkTrails.add(
          (tt, o) => {
            const p = gh.walk(tt);
            o.set(p.pos.x, y * (gh.h / 1.75), p.pos.z);
            return (p.gait ?? 0) * (p.pos.z < HALL.room.z1 - 0.1 ? 1 : 0);
          },
          { t0: gh.door - 9, t1: gh.door + 1, keep: true, width: w, intensity: k * WALK_GAIN },
        );
    walkTrails.build();
    ctx.group.add(walkTrails.mesh);
    // the light
    const st = streams();
    const da = railDashes();
    const ne = nerves(hall, T.times + 0.2, T.minds + 0.2, 220);
    ctx.group.add(st.mesh, da.mesh, ne.mesh, railBezel(ctx.cin.envMap));
    const banks = Array.from({ length: 10 }, (_, i) => T.set + ((T.light - T.set) * i) / 9);
    // S1's troffer key: one shadow-casting spot (the renderer's shadow map is on for the film, intro.ts); the printer
    // and its stand cast
    const key = new THREE.SpotLight(S1_KEY.color, 0, 0, S1_KEY.angle, S1_KEY.penumbra, engLightOn() ? S1_FALLOFF.decay : 2);
    key.position.copy(S1_KEY.pos);
    key.target.position.copy(S1_KEY.aim);
    key.castShadow = true;
    key.shadow.mapSize.set(S1_KEY.map, S1_KEY.map);
    key.shadow.radius = S1_KEY.soft;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 10;
    key.visible = false;
    ctx.group.add(key, key.target);
    const shade = new CutoutShade('sixteen-shade', key);
    // S1 9:16's ceiling bounce (S1_BOUNCE_P)
    const bounce = new THREE.SpotLight(S1_BOUNCE_P.color, 0, S1_BOUNCE_P.range, S1_BOUNCE_P.angle, S1_BOUNCE_P.penumbra, S1_BOUNCE_P.decay);
    bounce.position.copy(S1_BOUNCE_P.pos);
    bounce.target.position.copy(S1_BOUNCE_P.pos).add(new THREE.Vector3(0, 1, 0));
    bounce.visible = false;
    ctx.group.add(bounce, bounce.target);
    const envMats: THREE.MeshStandardMaterial[] = [];
    const logMeshes: THREE.Mesh[] = [];
    log.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      logMeshes.push(m);
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !envMats.includes(sm)) {
          sm.userData.env0 = sm.envMapIntensity;
          envMats.push(sm);
        }
      }
    });
    ST.set(ctx, {
      T,
      hall,
      log,
      people,
      who,
      shade,
      walkTrails,
      streams: st,
      dashes: da,
      nerves: ne,
      rail: railPoints(),
      sumJobs: { total: first.t0, atLeast: atLeast.t0, first: first.lines[0] },
      banks,
      begin: nightAnchors(ctx.clock)[0][0],
      key,
      bounce,
      envMats,
      logMeshes,
    });
  },

  async prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    st.log.prepare(t);
    if (shotAt(st.T, t).s === 'S1') await Promise.all([st.shade.load(t), ...st.who.map((w) => w.load(ctx.cin, t))]);
  },

  update(ctx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { T, hall, log } = st;
    const cin = ctx.cin;
    const t = sub.t;
    const k = cin.portrait ? 'p' : 'l';
    const { s, a, b } = shotAt(T, sub.frameT);
    const u = seg(t, a === -Infinity ? T.t0 : a, b);
    log.update(t);

    // ---- camera
    let aperture = 0.012;
    let focus: number | undefined;
    if (s === 'S1') {
      const c = S1_CAM[k];
      const dir = c.tgt.clone().sub(c.pos).normalize();
      const pos = c.pos.clone().addScaledVector(dir, S1_DOLLY * glide(seg(t, T.t0, b)));
      focus = pos.distanceTo(V(-1.6, 1.5, 4.2));
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: S1_APERTURE, focus });
    } else if (s === 'S2a') {
      // the printer alone on its stand, the hall's blue through the glass behind it
      const c = S2A_CAM[k];
      const tgt = log.anchor('print').add(c.look);
      const push = 0.25 * glide(seg(t, a, b));
      const pos = c.pos.clone();
      pos.addScaledVector(tgt.clone().sub(pos).normalize(), push);
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.012, focus: pos.distanceTo(tgt) });
    } else if (s === 'S2b') {
      const c = S2B_CAM[k];
      const tgt = log.panel.anchor('staff');
      const low = !cin.portrait && r6On('line10');
      tgt.y -= low ? S2B_LINE_L.down : c.down;
      const dir = tgt.clone().sub(c.pos).normalize();
      const pos = c.pos.clone().addScaledVector(dir, (low ? S2B_LINE_L.push : c.push) * glide(seg(t, a, b)));
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.01, focus: pos.distanceTo(tgt) });
    } else if (s === 'S3') {
      const c = S3_CAM[k];
      const pos = c.a.clone().lerp(c.b, glide(seg(t, a, b)));
      cin.shot(pos, c.tgt, { fov: c.fov, aperture: 0.025, focus: 14 });
    } else if (s === 'S4' || s === 'S5') {
      const R = st.rail;
      const mid = R.a.clone().lerp(R.b, HERO_LED / 7);
      const off = S4_OFF[k];
      // the track and push stay inside the shot (they used to start before the cut and end after it)
      const tr = S4_TRACK * glide(seg(t, T.a - 0.1, T.times - 0.08));
      const push = S4_PUSH * glide(seg(t, T.a - 0.1, T.times - 0.08));
      const p4 = mid.clone().add(off).add(V(push * Math.sign(-off.x), 0, -tr));
      const t4 = mid.clone().add(V(0, off.y * 0.5, off.z - tr * 0.6));
      if (s === 'S4') {
        cin.shot(p4, t4, { fov: S4_FOV[k], aperture: 0.0025, focus: p4.distanceTo(t4) });
      } else {
        // the whole field from high over the hall: one slow crane up and back as the links build
        const E = S5_END[k];
        const pos = E.pos.clone().add(S5_RISE.clone().multiplyScalar(1 - glide(seg(t, a, b))));
        cin.shot(pos, E.tgt, { fov: E.fov, aperture: 0.016, focus: pos.distanceTo(E.tgt) * 0.72 });
      }
    } else {
      // S6: the sum, close on the newest printed line
      const c = S6_CAM[k];
      // follow the sum block as the paper feeds and tears off (line `line` of the block, counted from its first line)
      // an operator's soft follow of that line (SUM_FOLLOW s each side): the sum stays framed through the feeds and
      // the tear-off lift, with no jerk (the camera used to ride every step of the paper exactly)
      const ln = st.sumJobs.first + c.line;
      const tgt = softFollow((tt) => log.linePoint(ln, Math.max(tt, a), c.col), t, SUM_FOLLOW);
      const drift = glide(seg(t, a, b));
      const pos = tgt.clone().add(c.off).add(V(0.01 * drift, -0.01 * drift, -0.025 * drift));
      cin.shot(pos, tgt, { fov: c.fov, aperture: 0.0007, focus: pos.distanceTo(tgt) });
    }

    // ---- grade
    if (s === 'S2a' || s === 'S2b' || s === 'S6') {
      gradeLog(cin, { exposure: s === 'S2b' ? 1.0 : s === 'S2a' ? (s2aKeyOn() ? S2A_KEY.exposure : 0.72) : 0.85 });
      if (s === 'S6' && logCutOn()) {
        cin.grade.exposure *= LOG_CUT.exposure;
        cin.grade.vignette = LOG_CUT.vignette;
        if (logDimOn()) cin.grade.exposure *= cin.portrait ? LOG_DIM.exposure.p : LOG_DIM.exposure.l;
      }
    } else gradeExposure(cin);

    // ---- the three who go home, and the door
    const door = s === 'S1' ? smooth(seg(t, T.lab - S1_DOOR.before, T.lab - S1_DOOR.before + S1_DOOR.takes)) : 0;
    for (const w of st.who) w.place(cin, { on: s === 'S1', gain: S1_WHO.gain[k], behind: true, glass: true });
    st.shade.place(s === 'S1');

    st.walkTrails.update(t, { exposure: 99, tailFade: 0 }, cin.pxH);
    st.walkTrails.mesh.visible = s === 'S1';

    // ---- the hall
    const s2aKey = s === 'S2a' && s2aKeyOn();
    st.key.visible = s === 'S1' || s2aKey;
    // S2a: the printer, its stand and the paper take each other's shadows (the stand's top shades the tail behind it)
    for (const m of st.logMeshes) m.receiveShadow = s2aKey;
    if (s2aKey) {
      st.key.target.position.copy(log.anchor('print')).add(S2A_KEY.aim);
      st.key.angle = S2A_KEY.angle;
      st.key.penumbra = S2A_KEY.penumbra;
      st.key.decay = 2;
      st.key.intensity = S2A_KEY.power;
    } else {
      st.key.target.position.copy(S1_KEY.aim);
      st.key.angle = S1_KEY.angle;
      st.key.penumbra = S1_KEY.penumbra;
      st.key.decay = engLightOn() ? S1_FALLOFF.decay : 2;
      st.key.intensity = (cin.portrait ? S1_KEY_P.power : S1_KEY.power) / (engLightOn() ? Math.pow(S1_FALLOFF.floor, 2 - S1_FALLOFF.decay) : 1);
    }
    st.bounce.visible = s === 'S1' && cin.portrait && S1_BOUNCE_P.power > 0;
    st.bounce.intensity = S1_BOUNCE_P.power;
    for (const m of st.envMats) m.envMapIntensity = m.userData.env0 * (s === 'S1' ? S1_KEY.env : s2aKey ? S2A_KEY.env : 1);
    const bankLv = (i: number) => (t < st.banks[i] ? 1 : Math.max(0, 1 - (t - st.banks[i]) / 0.06) * (0.3 + 0.7 * Math.abs(Math.sin((t - st.banks[i]) * 90))));
    const dark = smooth(seg(t, T.set, T.lightEnd + 0.3));
    hall.update(cin, {
      t,
      field: { run: 1, gain: (1 + 0.25 * dark) * (s === 'S5' ? 1.5 : 1), size: s === 'S5' ? 1.5 : 1, breath: s === 'S5' ? 0.5 : 0.25, kick: ctx.clock.audio.kickP(t) },
      banks: (i: number) => bankLv(i),
      haze: 1,
      stars: { hour: nightHour(ctx.clock, t) },
      room: { light: 1, green: 1, door, fill: s === 'S1' ? (cin.portrait ? S1_KEY_P.fill : S1_KEY.fill) : s2aKey ? S2A_KEY.fill : 1 },
      tripod: { shutter: 1, timer: runClock(ctx.clock, t) },
    });

    // ---- the light
    const open = st.begin;
    st.streams.update(t, { exposure: 2.4, open, gain: s === 'S4' ? 0 : 0.5 + 0.9 * dark, tailFade: 0.5 }, cin.pxH);
    st.dashes.update(t, { exposure: 0.42, open, gain: s === 'S4' || s === 'S5' ? 1 : 0, tailFade: 0.2, minPx: 1.2 }, cin.pxH);
    st.dashes.mesh.visible = s === 'S4' || s === 'S5';
    st.nerves.update(t, { exposure: 99, open, gain: s === 'S5' ? 1 : 0, tailFade: 0 }, cin.pxH);
    st.nerves.mesh.visible = s === 'S5' || s === 'S3';
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const cin = ctx.cin;
    // S6: a grad ND over the printer's blurred front, so the sum on the paper and the read-along have the frame (sweep 8)
    if (shotAt(st.T, t).s === 'S6') gradND(cin, { from: 0.68, alpha: 0.86 });
    // S2b in 16:9: the read-along stays low, over a grad ND on the foot of the frame (S2B_LINE_L)
    if (shotAt(st.T, t).s === 'S2b' && !cin.portrait && r6On('line10')) gradND(cin, S2B_LINE_L.nd);
    const P = cin.portrait;
    const { T } = st;
    const { s } = shotAt(T, t);
    if (s === 'S4') {
      caption(cin, V1.thought, { id: 'sixteen/v1/thought', y: P ? 0.2 : 0.16, a: env(t, T.a + 0.1, T.times - 0.1), frame: 15 });
      const R = st.rail;
      const led = cin.project(R.a.clone().lerp(R.b, HERO_LED / 7));
      tag(cin, V1.rail, led.x + (P ? 60 : 120), led.y - (P ? 170 : 150), { id: 'sixteen/v1/rail', a: env(t, T.hundred, T.times - 0.1), tx: led.x, ty: led.y, align: 'left' });
    } else if (s === 'S5') {
      caption(cin, V1.minds, { id: 'sixteen/v1/minds', y: P ? 0.2 : 0.16, a: env(t, T.two, T.fourteen - 0.15), frame: 16 });
    }
  },

  shutter: 0.5,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    if (!st) return { ...VOICES };
    const { s } = shotAt(st.T, t);
    const look: LyricLook =
      s === 'S6'
        ? { ...VOICES, place: ctx.cin.portrait ? 0.78 : 0.86 }
        : s === 'S2b'
          ? { ...VOICES, place: ctx.cin.portrait || r6On('line10') ? 'low' : S2B_LYRIC_L }
          : { ...VOICES, place: 'low' };
    // 16:9: S6's line gone before the printed rows reach it (S6_LINE_GONE; the same value all section long)
    if (!ctx.cin.portrait && lineGoneOn()) look.goneBy = st.T.nightEnd + S6_LINE_GONE.after;
    return look;
  },
};
export default section;
