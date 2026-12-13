import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, hit, path, shake } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { CnWorld, groundY, NIGHT_GRADE, SKY, type Clearing } from '../../../heroes/cn-world.ts';
import { Nest, drawNote, isCorrect } from '../../../heroes/cn-nest.ts';
import { Bird, Flock, type BirdPose } from '../../../heroes/cn-birds.ts';
import { StoneTitle } from './intro-title.ts';
import { labParams, labUpdate } from './intro-lab.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { hopState, poseHop, HOP_LAND } from './bird-moves.ts';
import { INTRO } from '../copy.ts';
import { CN } from '../palette.ts';

/**
 * INTRO · 0–31.8 · "Once, around a faraway star" (builder A). Storyboard: docs/storyboard-06.md (INTRO).
 * Heroes: heroes/cn-world.ts (the hill, the sky, the moon rig), cn-nest.ts (the nests, margin notes),
 * cn-birds.ts (the real sparrow model); intro-title.ts (the stone title).
 *
 * Shots (chosen by frame time; each cuts on a word):
 *   A  0 → "people"-B_LEAD   black; ONE faraway star fades in and twinkles alone; on "faraway" a margin
 *                            note: too far for any message from Earth; the rest of the sky fades up and
 *                            the camera drifts down through thin cloud to the big moon over the hill
 *                                                                              "Once, around a faraway star,"
 *   B  → "And"-CUT_LEAD      telephoto on the big moon: a flock of the bird-people crosses it in
 *                            silhouette on "birds", then the lens zooms out as they glide down onto
 *                            the hill of long grass                          "there lived a people of birds."
 *   C  → "stones"+C_END      close: a bird lays the fifth stone into its nest with its beak; on "right"
 *                            the nest glows warm from inside; the note 5 ✓
 *                                     "And the birds believed a nest was only right if it held a prime number of stones."
 *   D  → "To"-E_LEAD         a row of six nests along the ridge (2…7 stones): one lights per spoken
 *                            number, 2 3 5 7, each with a soft click and its note; 4 and 6 stay cold
 *                            grey with ✗                                     "Two. Three. Five. Seven. Never four. Never six."
 *   E  → 31.8                she nestles into the seven-stone nest; the mathematician's "rule" note is
 *                            struck through on "that wasn't a rule"; on "correct" the nest blooms like
 *                            a hearth and CORRECT NEST rises out of the grass in stone; the camera
 *                            cranes up over the glowing row toward the sky (v1 opens on the stars)
 *                                     "To a bird, that wasn't a rule. It just felt... correct."
 * Words: copy.ts INTRO. Word times: intro-time.ts. Edit map: ../EDIT.md (Intro).
 */

// ---------------------------------------------------------------- tweakables
/**
 * The scene's clear colour, set on every frame (sweep 10 round 9, the frame-order audit): this section never set
 * `cin.scene.background`, so a frame took the colour of whichever section had drawn on the page before it. A straight run
 * starts here on a fresh page, with the renderer's own default (cinema.ts): that value.
 * `?cnbg=0` = before (not set here).
 */
const BACKGROUND = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnbg') === '0' ? null : 0x05070b;
/** cuts land this long before their word */
const CUT_LEAD = 0.25;
/** E, 16:9: the "rule" note's left end, this far (px) from the frame's right margin */
const RULE_FROM_RIGHT = 760;
/**
 * sweep 9, the notes that say what the fable is (directive 3: the film never said AI):
 *  - `prime` (C): INTRO.prime writes on "prime" over `write` s, above the 5 ✓ (wrapped at `wrap` px × k), and stays
 *    on through the cut into D at the same place until `outBy` s after D starts (its words need ~2 s);
 *  - `taste` (E): INTRO.taste writes under the struck rule `after` s past the strike, and both leave on "correct";
 *  - `fable` (E): INTRO.fable, a kicker over the title's No. 06, writes `at` s after "correct" over `write` s.
 * Look-dev `?cnclar=0` hides all three (before).
 */
const CLARITY = {
  /** `at`: the first line's left end and baseline (fractions of the frame, per aspect): above C's 5 ✓ (C's camera
   *  holds), and over bare grass above D's row, so it can stay on through the cut */
  prime: { write: 0.4, wrap: 360, outBy: 0.9, at: { l: [0.226, 0.39], p: [0.07, 0.336] }, lead: 34 },
  taste: { after: 0.3, write: 0.7 },
  fable: { at: 0.9, write: 0.7, up: 50 },
};
const CLARITY_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('cnclar') !== '0';
/** a margin note split into lines no wider than maxW (px) at drawNote's font for k, at spaces (a space in a CJK
 *  translation is a place it may break) */
function noteLines(c: CanvasRenderingContext2D, text: string, k: number, maxW: number): string[] {
  c.save();
  c.font = `300 ${24 * k}px "Martian Mono"`;
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && c.measureText(next).width > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  c.restore();
  return lines;
}
/** B (the moon) starts this long before "people" */
const B_LEAD = 0.3;
/** C ends (D begins) this long after "stones" ends */
const C_END = 0.45;
/** E starts this long before "To" */
const E_LEAD = 0.45;
/** A: the one star fades in over these seconds; the rest of the sky over [once, once + SKY_IN] */
const ONE_IN: [number, number] = [0.15, 1.4];
/** A, the opening (sweep 10 r3 critic #4: 6.5 s that read as black, the star one dim pixel): the faraway star carries a
 *  soft halo `glow` times its own (back to 1 as the sky comes up), and the faintest field of stars, `field` of the
 *  night's, fades in behind it over `fieldIn` s, before "Once". `?cnopen=0` = the opening before */
const ONE_LOOK = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnopen') === '0'), glow: 6, field: 0.4, fieldIn: [1.6, 4.4] as [number, number] };
/** A, the opening again (sweep 10 r4 critic #2: still black to 4.3 s, one faint dot from 1 s; a stranger thinks the
 *  player has not loaded): the one star is there, whole, by `starIn[1]` s (its own point held at the night's full
 *  strength under the still-dim sky: `core`), and the sky's slow fade-up (SKY_IN s, unchanged) starts `skyLead` s
 *  before "Once" instead of on it, so the stars and the Milky Way are up when the first word is sung.
 *  `?cnopen4=0` = round 3's opening (the sky on "Once") */
const OPEN_EARLY = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnopen4') === '0'), starIn: [0, 0.4] as [number, number], core: 1, skyLead: 4.0 };
const SKY_IN = 3.6;
/** when A's sky starts to fade up */
const skyFrom = (once: number) => (ONE_LOOK.on && OPEN_EARLY.on ? Math.max(0.3, once - OPEN_EARLY.skyLead) : once);
/** A: how dark the night sky is (× its exposure) while only the one star shows */
const A_BLACK = 0.3;
/** A: the camera starts its slow tilt down from the star this long BEFORE "faraway" */
const TILT_LAG = 0.3;
/** A: how far the tilt goes from the star toward the big moon (0..1 of the way; small, so the star and its
 *  note stay in frame) and how far the camera sinks meanwhile (m) */
const A_TILT_K = 0.12;
const A_DROP = 0.6;
/** B: the cut from the telephoto on the moon to the wide over the hill, this long after "birds" ends */
const B_CUT = 0.12;
/** A: where the camera stands (on the slope below the crest, looking toward the big moon) */
const A_CAM = new THREE.Vector3(1.5, 0, 24);
/** B: the telephoto camera and the flock */
const B_CAM = new THREE.Vector3(1.2, 0, 30);
const B_FOV: [number, number] = [3.1, 30];
const FLOCK_N = 15;
/** B: the flock's plumage, dark so the bullfinches cross the moon as silhouettes (the flock was the sparrow model until
 * 2026-10-30; its licence carried a personal-use notice, docs/progress/credits.md §2) */
const FLOCK_TINT = '#3B3A42', FLOCK_SHEEN = '#262A36';
/** B: the flock flaps until FLOCK_GLIDE of its path, glides, lands from FLOCK_LAND; each hand-over blends over FLOCK_BLEND */
const FLOCK_GLIDE = 0.55;
const FLOCK_LAND = 0.86;
const FLOCK_BLEND = 0.05;
/** B: how far from the camera the flock crosses the moon (m) */
const FLOCK_D = 55;
/** C: the nest the bird lays its fifth stone into (world xz) and the bird's heading */
const C_NEST = { x: 3.4, z: 0.9 };
/** C: the head comes down over this long before "right"; the stone settles over SETTLE */
const PECK_IN = 0.55;
/** C: the lit nest's warm light on the bird beside it (× the hero's default; his orange breast goes fiery above ~0.4) */
const C_LIGHT = 0.3;
/** C: the camera (offset from the nest), landscape / portrait */
const C_CAM = { l: new THREE.Vector3(-0.05, 0.42, 1.05), p: new THREE.Vector3(0.0, 0.62, 1.15) };
const SETTLE = 0.16;
/** C: the camera's kick when the stone lands (m): 0, the camera holds still */
const C_KICK = 0;
/** D: the row along the ridge (x positions, landscape) and its stone counts */
const ROW_X = [-0.9, -0.54, -0.18, 0.18, 0.54, 0.9];
const ROW_N = [2, 3, 4, 5, 6, 7];
/** D (9:16): the row folds into two columns of three, far to near */
const ROW_P = [
  [-0.24, -0.62],
  [0.24, -0.62],
  [-0.24, -0.08],
  [0.24, -0.08],
  [-0.24, 0.46],
  [0.24, 0.46],
];
/** stone size (half-length, m) in the intro's nests: a little bigger than the hero default so counts read */
const STONE = 0.034;
/** the crest's grass is shorter where the birds nest (multiplier) */
const CREST_GRASS = 0.55;
/** D (landscape): the whole row in frame from the start (each nest lights on its word where you can see it), easing
 *  a touch wider for "Never four/six" */
const D_NEAR = { h: 1.72, z: 1.02, fov: 33.5 };
const D_WIDE = { h: 1.85, z: 1.05, fov: 35 };
/** D: how much of each nest's x the camera follows (1 = centred on it), the handheld kick on each click, the lead-in */
const D_TRACK_K = 0.0;
const D_KICK = 0;
const D_LEAD_IN = 0.1;
/** D (9:16): how far the camera slides down the columns with the tilt */
const D_TILT_P = 0.2;
/** D (9:16): the camera over the two columns of nests ([x, height above ground, z]) */
const D_CAM_P = { pos: [0.0, 1.9, 1.6], tgt: [0.0, -0.1, -0.34], fov: 44 };
/** D: the click: how fast a nest lights on its word (s) and the flash decay */
const LIGHT_IN = 0.16;
const FLASH_TAU = 0.22;
/** E: the title (cap height m, distance behind the row), rise duration after "correct" */
const TITLE_CAP = 0.26;
const TITLE_Z = -0.75;
/** E (9:16): the title stands further back, its two words stacked */
const TITLE_Z_P = -1.25;
const TITLE_RISE = 0.9;
/** E: the rise starts this long after "correct" begins, once the crane has the letters in frame: 16:9 (L) about when
 *  CORRECT clears the left edge (on the word it rose in the close shot, so the title swept in past the edge as
 *  "CT NEST", 28.4-29.9); 9:16 (P) a beat later, as the crane reveals the stacked words */
const TITLE_LAG_L = 0.95;
const TITLE_LAG_P = 0.3;
/** E: how hard the seven-stone nest blooms on "correct" (flash, 0..1.6) */
const HEARTH = 0.75;
/** E: the seven-stone nest's light while she sits on it (× default: her pale belly is right above it) */
const E_LIGHT = 0.45;
/** E: how far she settles down into the nest's bowl (m), before the seat below lifts her onto the stones */
const NESTLE = 0.022;
/** E: she sits ON the seven stones, the way a brooding bird sits on its clutch, never sunk among them (her belly went
 *  below the stones' tops and they showed in front of it, 9:16 25.0): her lowest point over any stone rests this far
 *  into its top (the belly feathers give a little). The lift is solved once per aspect from her sat pose (`seatLift`) */
const SEAT_PRESS = 0.003;
/** E: a stone's top above its centre and the radius of its footprint (× STONE, the half-length): flattened river stones */
const STONE_TOP = 0.45;
const STONE_FOOT = 0.85;
/** E: where she stands before hopping in (offset from the seven-stone nest, m), the first hop's landing
 *  (fraction of the way), the nest's top (m above the ground: where her feet land, on the stones' tops; at 0.028 her
 *  toes landed among them, 23.7-23.9), her heading in it */
const E_FROM = new THREE.Vector3(0.32, 0, 0.12);
const E_HOP_MID = 0.5;
const E_NEST_TOP = 0.036;
const E_YAW = -1.93;
/** E: the hops' takeoffs (s after "To" and after "bird"), the sit-down ([from, to] s after "bird") and the
 *  settling wiggle ([from, to] s after "bird", amplitude rad) */
const E_HOP1 = 0.0;
const E_HOP2 = 0.08;
/** E: the second hop's time in the air (s): she lands on the nest's rim this long after its takeoff */
const E_HOP2_AIR = 0.24;
const E_SIT: [number, number] = [0.5, 1.05];
const E_WIGGLE: [number, number, number] = [0.75, 1.65, 0.07];
/** E: she lands on the nest's rim and stays in the landing's crouch until the sit takes over (1), the way a bird settles
 *  onto its clutch. At 0 she stood back up for ~0.3 s between the landing and the sit (23.6-23.9), and in the standing
 *  fold her near wing's leading edge, lit by the nest, showed as a thin tan edge over her back. `?cnehold=0` = before */
const E_LAND_HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnehold') === '0' ? 0 : 1;
/** E: her near (left) forearm tucks down and in (BirdPose.tuck, toward the sit's fold) over the second hop's flight, so
 *  on the lit rim its leading edge stays under her back line (it stood over it as a thin tan card, 23.5-23.9). 0 = before;
 *  look-dev `?cnetuck=0` (or any share) */
const E_TUCK = Number((typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnetuck')) || 1);
/** E: her close-up plumage (cn-birds PLUME, 0..1; ?cneplume=0 = before): the feathers, the soft outline, the belly's
 *  down and the closed tail for the film's closest look at a bird */
const E_PLUME = Number((typeof location !== 'undefined' && new URLSearchParams(location.search).get('cneplume')) ?? 1);
/** E: the row's warm light on the stone title (point light intensity) */
const TITLE_LIGHT = 0.5;
/** E: the title's own moonlight key on its faces, and the row's ember glow on its lower edges (amount, reach m²) */
const TITLE_KEY = 0.9;
const TITLE_EMBER = 0.75;
const TITLE_REACH = 0.22;
/** E: the close camera on her in the seven-stone nest (offset from the nest), landscape / portrait */
const E_CLOSE = { l: new THREE.Vector3(-0.5, 0.3, 0.85), p: new THREE.Vector3(-0.25, 0.42, 0.95) };
/** E: the final frame (the screenshot): the glowing row in front, the stone title behind, the sky above */
const E_WIDE = { l: { pos: [0.0, 1.95, 0.62], tgt: [0.0, -0.7, 0.22], fov: 39 }, p: { pos: [0.0, 2.15, 0.85], tgt: [0.0, -0.75, 0.2], fov: 50 } };
/** E: the crane from her to the final frame starts this long before "correct" (about on "It") and lasts E_CRANE (one slow
 *  min-jerk move; it was 2 s, peaking at 116 px/frame) */
const E_CRANE_LEAD = 0.9;
const E_CRANE = 4.0;
/** grade */
const GRADE = { ...NIGHT_GRADE };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  w: CnWorld;
  cNest: Nest;
  row: Nest[];
  him: Bird;
  her: Bird;
  flock: Flock;
  title: StoneTitle;
  /** E: the row's warm glow on the stone letters (a low light between the nests and the title) */
  titleLight: THREE.PointLight;
  /** C: where the bird stands so its beak meets the fifth slot at the bottom of the peck */
  cBird: THREE.Vector3;
  /** C: the bird's heading (it faces the nest from outside its fifth slot) */
  cYaw: number;
}
let W: World;
let T: IntroTimes;
let labHeap: Nest | null = null;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const G = (x: number, z: number, dy = 0) => V3(x, groundY(x, z) + dy, z);

function starts() {
  return { A: 0, B: T.people - B_LEAD, C: T.and - CUT_LEAD, D: T.stonesEnd + C_END, E: T.to - E_LEAD };
}
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E'];
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};

// ---------------------------------------------------------------- layout helpers
function rowPos(i: number, portrait: boolean) {
  if (portrait) return G(ROW_P[i][0], ROW_P[i][1]);
  return G(ROW_X[i], 0.0);
}
/** E: the solved seat (per aspect): how far her sat pose must rise from `top - NESTLE` so her lowest point over the
 *  seven stones rests SEAT_PRESS into their tops. Posed once at her final sit (deterministic, so every render worker
 *  gets the same), then cached */
const seatSolved: { l?: number; p?: number } = {};
function seatLift(portrait: boolean, top: THREE.Vector3, nest: Nest): number {
  const key = portrait ? 'p' : 'l';
  const hit0 = seatSolved[key];
  if (hit0 !== undefined) return hit0;
  W.her.pose({ t: T.bird + E_SIT[1], pos: top.clone().add(V3(0, -NESTLE, 0)), yaw: E_YAW, action: 'sit' });
  const pts = W.her.surfacePoints(1);
  let lift = 0;
  for (let i = 0; i < 7; i++) {
    const c = nest.stoneWorld(i);
    const cap = c.y + STONE * STONE_TOP - SEAT_PRESS;
    for (const p of pts) if (Math.hypot(p.x - c.x, p.z - c.z) < STONE * STONE_FOOT) lift = Math.max(lift, cap - p.y);
  }
  seatSolved[key] = lift;
  (globalThis as { __cnSeat?: Record<string, number> }).__cnSeat = seatSolved as Record<string, number>;
  return lift;
}
/** when row nest i lights (its spoken number), or null for 4 and 6 */
function rowWord(i: number): number | null {
  const n = ROW_N[i];
  return n === 2 ? T.two : n === 3 ? T.three : n === 5 ? T.five : n === 7 ? T.seven : null;
}
function rowNever(i: number): number | null {
  const n = ROW_N[i];
  return n === 4 ? T.four : n === 6 ? T.six : null;
}

// ---------------------------------------------------------------- the flock (B)
function moonBasis(cam: THREE.Vector3) {
  const d = SKY.moonA.clone();
  const r = d.clone().cross(V3(0, 1, 0)).normalize();
  const u = r.clone().cross(d).normalize();
  return { d, r, u, c: cam.clone().addScaledVector(d, FLOCK_D) };
}
function flockPose(i: number, t: number, camB: THREE.Vector3): { a: BirdPose; b: BirdPose; k: number } {
  const { r, u, c } = moonBasis(camB);
  const h = (k: number) => {
    const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  // a loose V: each bird offset back and to the side, a little phase lag
  const lag = (i % 2 ? 1 : -1) * Math.ceil(i / 2);
  const off = r.clone().multiplyScalar(-Math.abs(lag) * 0.55).addScaledVector(u, lag * 0.28 + (h(1) - 0.5) * 0.3);
  const tc = T.birds1 + (h(2) - 0.5) * 0.1;
  const land = G(-0.9 + (i / (FLOCK_N - 1)) * 1.9 + (h(3) - 0.5) * 0.3, -0.35 + (h(4) - 0.5) * 0.7, 0);
  const p0 = c.clone().addScaledVector(r, -7.5).addScaledVector(u, 0.9).add(off);
  const p1 = c.clone().add(off);
  const p2 = c.clone().addScaledVector(r, 5).addScaledVector(u, -3.5).add(off.clone().multiplyScalar(0.6));
  const p3 = land.clone().add(V3(0, 1.2, 1.5));
  const p4 = land;
  const t0 = tc - 0.9;
  const t4 = shotEnd('B') + 0.9 + h(5) * 0.4;
  const k = seg(t, t0, t4);
  // time-warp so the bird crosses the moon centre exactly at tc
  const kc = (tc - t0) / (t4 - t0);
  const kk = k < kc ? (k / kc) * 0.25 : 0.25 + ((k - kc) / (1 - kc)) * 0.75;
  const pts = [p0, p1, p2, p3, p4];
  const pos = path(pts, kk);
  const ahead = path(pts, Math.min(1, kk + 0.01));
  const dir = ahead.clone().sub(pos);
  const yaw = Math.atan2(dir.x, dir.z);
  const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.6;
  const base: BirdPose = { t, pos, yaw, pitch, roll: Math.sin(t * 1.3 + i) * 0.08, flap: 1.15 + h(6) * 0.3, scale: 0.9 + h(7) * 0.2 };
  // flapping → gliding → landing, each hand-over a blend over FLOCK_BLEND of the path (they used to switch)
  const fly: BirdPose = { ...base, action: 'fly' };
  const glide: BirdPose = { ...base, action: 'glide' };
  const landing: BirdPose = { ...base, pitch: 0, action: 'land', u: seg(kk, FLOCK_LAND, 1) };
  if (kk < FLOCK_GLIDE) return { a: fly, b: glide, k: smooth(seg(kk, FLOCK_GLIDE - FLOCK_BLEND, FLOCK_GLIDE)) };
  return { a: glide, b: landing, k: smooth(seg(kk, FLOCK_LAND - FLOCK_BLEND, FLOCK_LAND)) };
}

/**
 * D's camera move: ONE slow eased drift from the first stop to `rest` across the whole shot (to the wide for
 * "Never four. Never six."). The four numbers are spoken within 0.9 s, so the old track that arrived at each
 * nest on its word jumped nest to nest in 0.2-0.36 s steps (119 px/frame, with a handheld kick per click);
 * now every nest lights on its word inside one calm frame.
 */
function trackAt(t: number, stops: number[], rest: number) {
  return lerp(stops[0], rest, minJerk(seg(t, shotStart('D') + D_LEAD_IN, T.never1 + 0.6)));
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  ap: number;
}
function bCam() {
  const pos = B_CAM.clone();
  pos.y = groundY(pos.x, pos.z) + 0.5;
  return pos;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = easeInOutCubic(seg(t, a, b));
  switch (s) {
    case 'A': {
      // a calm, small tilt down from the one star as the sky comes up (it used to swing ~100° down to the
      // moon in 1.7 s, 114 px/frame, cutting mid-move, and the star's note left the frame within 0.7 s):
      // the star and its note stay in frame; B opens on the moon
      const pos = A_CAM.clone();
      pos.y = groundY(pos.x, pos.z) + 1.4 + A_DROP * (1 - minJerk(seg(t, T.faraway - TILT_LAG, b - 0.05)));
      const dirEnd = SKY.moonA.clone().add(V3(0, -0.28, 0)).normalize();
      const k = A_TILT_K * minJerk(seg(t, T.faraway - TILT_LAG, b - 0.05));
      const dir = SKY.one.clone().lerp(dirEnd, k).normalize();
      dir.add(V3(0.02 * Math.sin(t * 0.21), 0, 0)).normalize();
      return { pos, tgt: pos.clone().addScaledVector(dir, 10), fov: lerp(P ? 46 : 32, P ? 52 : 36, k), focus: 30, ap: 0.0 };
    }
    case 'B': {
      // B1: the telephoto on the big moon, the flock crossing its disc; B2 (a cut after "birds"): the wide over
      // the hill, the flock gliding down into the long grass. (It was one 10× snap zoom-out with a pan, up to
      // 95 px/frame, cut mid-zoom.) The sub-shot is picked on the frame's time, never the sub-frame's.
      const pos = bCam();
      const { c } = moonBasis(pos);
      const wide = frameT >= T.birds1End + B_CUT;
      const fov = wide ? B_FOV[1] * (P ? 1.45 : 1) : B_FOV[0] * (P ? 1.6 : 1);
      const crest = G(0, -0.2, 0.6);
      const tgt = wide ? c.clone().lerp(crest.clone().add(V3(0, P ? 2.4 : 1.6, 0)), 0.75) : c.clone();
      // B1 follows the flock's centre a little across the disc
      if (!wide) tgt.addScaledVector(V3(1, 0, 0), 1.2 * smooth(seg(t, a, T.birds1 + 0.4)) - 0.6);
      else tgt.add(V3(0.6, 0, 0));
      return { pos, tgt, fov, focus: wide ? 30 : pos.distanceTo(c), ap: 0.0 };
    }
    case 'C': {
      const n = G(C_NEST.x, C_NEST.z, 0.05);
      const mid = n.clone().lerp(W.cBird.clone().add(V3(0, 0.05, 0)), 0.45);
      const pos = mid.clone().add(P ? C_CAM.p : C_CAM.l);
      pos.add(V3(0.0, -0.05, -0.16).multiplyScalar(u));
      const tgt = mid.clone().add(V3(0, P ? -0.02 : 0.02, 0));
      pos.add(shake(t * 3, C_KICK * hit(t, T.right, 0.2), 3));
      return { pos, tgt, fov: P ? 40 : 30, focus: pos.distanceTo(n), ap: 0.006 };
    }
    case 'D': {
      // the track along the row: it reaches each nest as its number is spoken (2, 3, 5, 7), then eases
      // back to the whole row for "Never four. Never six."
      const kick = [T.two, T.three, T.five, T.seven].reduce((acc, w) => acc + hit(t, w, 0.12), 0);
      if (P) {
        // 9:16: a tilt down the two columns (far row first) as they light, then settle on all six
        const zc = trackAt(t, [ROW_P[0][1], ROW_P[1][1], ROW_P[3][1], ROW_P[5][1]], (ROW_P[0][1] + ROW_P[5][1]) / 2);
        const pos = G(D_CAM_P.pos[0], D_CAM_P.pos[2], D_CAM_P.pos[1]).add(V3(0.03 * u, -0.06 * u, -0.08 * u + D_TILT_P * (zc - (ROW_P[0][1] + ROW_P[5][1]) / 2)));
        const tgt = G(D_CAM_P.tgt[0], D_CAM_P.tgt[2] + (zc - (ROW_P[0][1] + ROW_P[5][1]) / 2) * 0.35, D_CAM_P.tgt[1]);
        pos.add(shake(t * 3, D_KICK * kick, 7));
        return { pos, tgt, fov: D_CAM_P.fov, focus: pos.distanceTo(G(0, -0.08, 0)), ap: 0.005 };
      }
      const xc = trackAt(t, [ROW_X[0], ROW_X[1], ROW_X[3], ROW_X[5]], 0);
      // the same one move as the drift: easing out to the whole row by "Never four"
      const wide = minJerk(seg(t, shotStart('D') + D_LEAD_IN, T.never1 + 0.6));
      const pos = G(xc * D_TRACK_K, lerp(D_NEAR.h, D_WIDE.h, wide), lerp(D_NEAR.z, D_WIDE.z, wide) - 0.05 * u);
      const tgt = G(xc * D_TRACK_K * 0.95, -0.05, 0.02);
      pos.add(shake(t * 3, D_KICK * kick, 7));
      return { pos, tgt, fov: lerp(D_NEAR.fov, D_WIDE.fov, wide), focus: pos.distanceTo(G(xc * 0.8, 0, 0)), ap: 0.006 };
    }
    default: {
      // E: close on her in the seven-stone nest; on "correct" crane up and back to the final frame
      const n7 = rowPos(5, P);
      const close = n7.clone().add(P ? E_CLOSE.p : E_CLOSE.l);
      const closeT = n7.clone().add(V3(0, 0.09, 0));
      close.add(V3(0.04, -0.02, -0.08).multiplyScalar(smooth(seg(t, a, T.correct))));
      const k = minJerk(seg(t, T.correct - E_CRANE_LEAD, T.correct - E_CRANE_LEAD + E_CRANE));
      const Wd = P ? E_WIDE.p : E_WIDE.l;
      const wide = G(Wd.pos[0], Wd.pos[1], Wd.pos[2]);
      const wideT = G(Wd.tgt[0], Wd.tgt[1], Wd.tgt[2]);
      // a slow drift in once there
      wide.add(V3(0, -0.04, -0.12).multiplyScalar(smooth(seg(t, T.correct + E_CRANE * 0.8, b + 0.4))));
      // by arc length (kit path() splits u evenly between unequal segments: a speed jump at the middle point)
      const pos = new THREE.CatmullRomCurve3([close, close.clone().lerp(wide, 0.4).add(V3(0, 0.22, 0.1)), wide], false, 'centripetal').getPointAt(k);
      const tgt = closeT.clone().lerp(wideT, smooth(k * 1.1));
      const fp = closeT.clone().lerp(G(0, P ? -0.4 : -0.25, 0), smooth(k));
      return { pos, tgt, fov: lerp(P ? 40 : 30, Wd.fov, k), focus: pos.distanceTo(fp), ap: lerp(0.006, 0.007, k) };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  // short shutters on the tilt off the star (no star trails), the moon zoom and the crane
  shutter: (_ctx, t) => {
    if (!T) return 0.5;
    const s = shotAt(t);
    if (s === 'A') return t > T.faraway ? 0.14 : 0.5;
    if (s === 'B') return t > T.birds1End - 0.2 ? 0.12 : 0.22;
    if (s === 'E' && t > T.correct) return 0.3;
    if (s === 'D' && t > T.two - 0.2 && t < T.never1 + 0.7) return 0.3;
    return 0.5;
  },

  async setup(ctx) {
    T = introTimes(ctx);
    const cin = ctx.cin;
    const env = cin.envMap;
    const w = new CnWorld(cin, { stones: 30 });
    await w.ready;
    ctx.group.add(w.group);
    const cNest = new Nest({ n: 5, env, seed: 11, stone: STONE });
    const row = ROW_N.map((n, i) => new Nest({ n, env, seed: 20 + i, stone: STONE }));
    for (const nn of [cNest, ...row]) ctx.group.add(nn.group);
    const labModel = labParams()?.get('cnmodel') === 'bird' ? 'bird' : 'dove';
    const him = new Bird('him', { env, model: labModel });
    const her = new Bird('her', { env, model: labModel });
    const flock = new Flock(FLOCK_N, { env, model: 'dove', tint: FLOCK_TINT, sheen: FLOCK_SHEEN });
    const title = new StoneTitle(env, INTRO.title);
    await Promise.all([him.ready, her.ready, flock.ready, title.ready]);
    ctx.group.add(him.group, her.group, flock.group, title.group);
    // C: stand the bird so that at the bottom of its peck its beak is over the fifth slot
    // the nest turns so its fifth slot faces +x: the bird stands there in profile to the camera (+z),
    // facing -x toward the nest, rimmed by the big moon behind (-z)
    cNest.group.position.copy(G(C_NEST.x, C_NEST.z));
    let bestRy = 0;
    let bestX = -Infinity;
    for (let k = 0; k < 72; k++) {
      cNest.group.rotation.y = (k / 72) * Math.PI * 2;
      const d = cNest.slotWorld(4).sub(cNest.group.position);
      if (d.x / Math.hypot(d.x, d.z) > bestX) {
        bestX = d.x / Math.hypot(d.x, d.z);
        bestRy = cNest.group.rotation.y;
      }
    }
    cNest.group.rotation.y = bestRy;
    const slot = cNest.slotWorld(4);
    const cYaw = -Math.PI / 2;
    him.pose({ t: 0, pos: V3(0, 0, 0), yaw: cYaw, action: 'peck', u: 0.5 });
    const beak0 = him.beakWorld();
    const cBird = V3(slot.x - beak0.x, 0, slot.z - beak0.z);
    cBird.y = groundY(cBird.x, cBird.z);
    const titleLight = new THREE.PointLight(new THREE.Color(CN.ember), 0, 1.6, 2);
    ctx.group.add(titleLight);
    W = { w, cNest, row, him, her, flock, title, titleLight, cBird, cYaw };
    // look-dev: ?cnlab=..&cnheap=91 shows a heap nest at the crest
    const hp = labParams()?.get('cnheap');
    if (hp) {
      const hn = new Nest({ n: Number(hp), env, layout: 'heap', seed: 5 });
      hn.group.position.copy(G(0, 0));
      ctx.group.add(hn.group);
      labHeap = hn;
    }
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const P = cin.portrait;
    if (BACKGROUND !== null) cin.scene.background = new THREE.Color(BACKGROUND);
    const lab = labParams();
    if (lab) {
      for (const o of [W.cNest.group, W.title.group, W.flock.group, ...W.row.map((n) => n.group)]) o.visible = false;
      labUpdate(cin, t, sub, W.w, W.him, W.her, lab);
      if (labHeap) {
        W.him.group.visible = W.her.group.visible = false;
        labHeap.update({ t, glow: Number(lab.get('cnglow') ?? 1), fooled: true, grid: lab.get('cngrid') ? { rows: 7, cols: 13, done: Number(lab.get('cngrid')) } : undefined, gridAt: { x: 0.75, y: 0, z: 0 } });
      }
      Object.assign(cin.grade, GRADE);
      return;
    }
    const s = shotAt(sub.frameT);
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    // look-dev only: ?cncam=x,y,z,tx,ty,tz,fov,aperture overrides the camera
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cncam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V3(v[0], v[1], v[2]), V3(v[3], v[4], v[5]), { fov: v[6] ?? 30, aperture: v[7] ?? 0 });
    }
    // ---- visibility per shot
    const inC = s === 'C';
    const inRow = s === 'D' || s === 'E';
    W.cNest.group.visible = inC;
    W.row.forEach((n) => (n.group.visible = inRow));
    W.flock.group.visible = s === 'B';
    W.title.group.visible = s === 'E';
    W.him.group.visible = inC || inRow;
    W.her.group.visible = inRow;
    // E's close on her: the bird's close-up plumage (cn-birds PLUME: feathers, a soft outline, the belly's down, a closed tail)
    W.her.plumeK = s === 'E' ? E_PLUME : 0;
    // ---- the sky and the hill
    const A = s === 'A';
    const clear: Clearing[] = [];
    let grassAt = { x: 0, z: 0 };
    let shadowAt = { x: 0, z: 0 };
    let shadowSize = 2;
    if (inC) {
      grassAt = { x: C_NEST.x, z: C_NEST.z + 0.4 };
      shadowAt = C_NEST;
      shadowSize = 0.8;
      clear.push({ x: C_NEST.x, z: C_NEST.z, r: W.cNest.radius * 2.0 }, { x: W.cBird.x, z: W.cBird.z, r: 0.22 });
      // a parting along the line of sight
      for (const f of [0.35, 0.65]) clear.push({ x: lerp(C_NEST.x, cam.pos.x, f), z: lerp(C_NEST.z, cam.pos.z, f), r: 0.18, press: 0.7 });
    } else if (inRow) {
      grassAt = { x: 0, z: P ? 0.3 : 0.5 };
      shadowSize = 2.2;
      for (let i = 0; i < 6; i++) {
        const p = rowPos(i, P);
        clear.push({ x: p.x, z: p.z, r: W.row[i].radius * 1.9 });
      }
      if (s === 'E') for (const dx of [-0.45, 0.45]) clear.push({ x: dx, z: P ? TITLE_Z_P : TITLE_Z, r: 0.55, press: 0.75 });
    }
    const early = ONE_LOOK.on && OPEN_EARLY.on;
    const oneIn = early ? OPEN_EARLY.starIn : ONE_IN;
    const oneK = A ? smooth(seg(t, ONE_LOOK.on ? oneIn[0] : 0.7, ONE_LOOK.on ? oneIn[1] : 2.6)) : 1;
    const sky0 = skyFrom(T.once);
    const skyK = A ? smooth(seg(t, sky0, sky0 + SKY_IN)) : 1;
    const moonK = A ? smooth(seg(t, T.faraway + 0.4, shotEnd('A'))) : 1;
    W.w.update(cin, {
      t,
      sub,
      wind: 0.8,
      gust: 0.5,
      grassAt,
      clear,
      shadowAt,
      shadowSize,
      sky: {
        // ONE_LOOK: the faintest field behind the one star (field = stars x (1 - one) in the sky's shader)
        one: A ? 1 - (ONE_LOOK.on ? Math.max(skyK, ONE_LOOK.field * smooth(seg(t, ONE_LOOK.fieldIn[0], ONE_LOOK.fieldIn[1]))) : skyK) : 0,
        stars: A && ONE_LOOK.on ? 1 : skyK,
        oneGlow: A && ONE_LOOK.on ? lerp(ONE_LOOK.glow, 1, skyK) : 1,
        // OPEN_EARLY: the star's own point at the night's strength while the sky's exposure is still A_BLACK
        oneCore: A && early ? lerp(OPEN_EARLY.core / A_BLACK, 1, skyK) : 1,
        milky: A ? smooth(seg(t, sky0 + 1.0, sky0 + SKY_IN + 0.6)) : 1,
        moons: moonK,
        glow: moonK,
        cloud: A ? 0.75 * Math.sin(Math.PI * seg(t, T.faraway + 0.2, shotEnd('A') + 0.4)) : 0,
        sol: 0.25,
        defocus: s === 'B' ? 0.05 : 0.3,
        // black first: the sky itself stays near black until "Once", the one star bright in it
        exposure: oneK * (A ? lerp(A_BLACK, 1, skyK) : 1),
      },
      grassHeight: inC || inRow ? CREST_GRASS : 1,
      fireflies: A || s === 'B' ? 0.5 : 1,
      dew: s === 'B' ? 0.3 : 1,
    });
    // ---- B: the flock across the moon
    if (s === 'B') {
      const camB = bCam();
      W.flock.birds.forEach((b, i) => {
        const f = flockPose(i, t, camB);
        b.poseBlend(f.a, f.b, f.k);
      });
    }
    // ---- C: the bird lays the fifth stone
    if (inC) {
      const rel = T.right - 0.04;
      // the peck: carrying the stone (head a little low), the dip to the slot on "right", back up
      const pu = t < rel ? 0.5 * easeInOutCubic(seg(t, rel - PECK_IN, rel)) : 0.5 + 0.5 * seg(t, rel, rel + 0.45);
      const pose: BirdPose = t < rel - PECK_IN ? { t, pos: W.cBird, yaw: W.cYaw, action: 'carry', breathe: 0.6 } : { t, pos: W.cBird, yaw: W.cYaw, action: 'peck', u: pu, breathe: 0.6 };
      if (t > rel + 0.45) Object.assign(pose, { action: 'idle', u: undefined, look: W.cNest.centreWorld() });
      // the release point: the beak at the bottom of the peck
      W.him.pose({ t: rel, pos: W.cBird, yaw: W.cYaw, action: 'peck', u: 0.5 });
      const from = W.him.beakWorld();
      W.him.pose(pose);
      const glow = smooth(seg(t, T.right - 0.02, T.right + 0.3));
      const flash = hit(t, T.right, FLASH_TAU);
      if (t < rel) W.cNest.update({ t, count: 4, held: W.him.beakWorld(), glow, flash, light: C_LIGHT });
      else W.cNest.update({ t, count: 4 + Math.min(1, 0.81 + 0.19 * seg(t, rel, rel + SETTLE)), from, glow, flash, light: C_LIGHT });
    }
    // ---- D/E: the row
    if (inRow) {
      for (let i = 0; i < 6; i++) {
        const n = W.row[i];
        n.group.position.copy(rowPos(i, P));
        n.group.rotation.y = i * 0.9;
        const wd = rowWord(i);
        let glow = wd !== null ? smooth(seg(t, wd - 0.02, wd + LIGHT_IN)) : 0;
        let flash = wd !== null ? hit(t, wd, FLASH_TAU) : 0;
        // E: on "correct" every correct nest blooms like a hearth (the seven most)
        if (s === 'E') {
          flash += hit(t, T.correct, 0.9) * (i === 5 ? HEARTH : HEARTH * 0.5);
          glow = Math.max(glow, 1);
        }
        n.update({ t, glow, flash: Math.min(1.6, flash), light: s === 'E' && i === 5 ? E_LIGHT : 1 });
      }
      // the two birds: in D they stand behind the row watching; in E she nestles into the seven
      const n7 = rowPos(5, P);
      const himPos = P ? G(0.62, 0.95) : G(1.78, -0.42);
      W.him.pose({ t, pos: himPos, yaw: P ? -2.6 : -2.4, action: 'idle', look: s === 'D' ? rowPos(2, P).add(V3(0, 0.05, 0)) : n7 });
      if (s === 'D') {
        W.her.pose({ t, pos: P ? G(-0.62, 0.95) : G(1.95, 0.05), yaw: P ? 2.6 : -1.9, action: 'idle', look: rowPos(3, P) });
      } else {
        // she HOPS to the seven-stone nest (two hops keyed to "To" and "bird"), lands in it with a lift of
        // the wings, then settles down onto it with a little side-to-side wiggle, the way a bird settles
        // on a clutch (the old version slid her over the grass and popped idle → shake → sit)
        const from = n7.clone().add(E_FROM);
        from.y = groundY(from.x, from.z);
        const mid = from.clone().lerp(n7, E_HOP_MID);
        mid.y = groundY(mid.x, mid.z);
        const top = n7.clone().add(V3(0, E_NEST_TOP, 0));
        const st = hopState(t, from, [
          { t: T.to + E_HOP1, to: mid, h: 0.04, air: 0.19 },
          { t: T.bird + E_HOP2, to: top, h: 0.07, air: E_HOP2_AIR },
        ]);
        const sitK = easeInOutCubic(seg(t, T.bird + E_SIT[0], T.bird + E_SIT[1]));
        st.pos.y += (seatLift(P, top, W.row[5]) - NESTLE) * sitK;
        const wig = seg(t, T.bird + E_WIGGLE[0], T.bird + E_WIGGLE[1]);
        const yaw = lerp(-2.45, E_YAW, smooth(seg(t, shotStart('E') + 0.1, T.to + E_HOP1))) + E_WIGGLE[2] * Math.sin(wig * Math.PI * 4) * (1 - wig) * (wig > 0 ? 1 : 0);
        const lookAt = sitK > 0.5 ? cin.camera.position.clone().lerp(n7, 0.5).add(V3(0, 0.15, 0)) : n7.clone().add(V3(0, 0.02, 0));
        // after the second hop's landing the crouch holds (E_LAND_HOLD) until the sit passes it
        const land = T.bird + E_HOP2 + E_HOP2_AIR;
        const hold = E_LAND_HOLD * (t >= land ? HOP_LAND.depth * smooth(seg(t, land, land + HOP_LAND.rise)) : 0);
        const tuck = E_TUCK * smooth(seg(t, T.bird + E_HOP2, land));
        poseHop(W.her, st, { t, yaw, look: lookAt, head: { tilt: 0.12 * smooth(seg(t, T.felt, T.correct)) }, tuck }, Math.max(sitK, hold));
      }
    }
    // ---- E: the title rises on "correct"
    if (s === 'E') {
      W.title.layout(P, P ? TITLE_CAP * 0.85 : TITLE_CAP);
      const base = P ? G(0, TITLE_Z_P) : G(0, TITLE_Z);
      W.title.group.position.copy(base).add(V3(0, -0.01, 0));
      // a cool moonlight key on the faces, the row's ember glow warming their lower edges
      W.title.update(t, {
        // the letters start rising as the crane reveals them (TITLE_LAG_L / _P)
        rise: seg(t, T.correct + (P ? TITLE_LAG_P : TITLE_LAG_L), T.correct + (P ? TITLE_LAG_P : TITLE_LAG_L) + TITLE_RISE),
        key: TITLE_KEY,
        glow: TITLE_EMBER * smooth(seg(t, T.correct, T.correct + 0.6)),
        centre: base.clone().add(V3(0, -0.12, P ? 0.9 : 0.75)),
        reach: TITLE_REACH,
      });
      W.titleLight.position.copy(base).add(V3(0, 0.05, P ? 0.5 : 0.38));
      W.titleLight.intensity = TITLE_LIGHT * smooth(seg(t, T.correct - 0.2, T.correct + 0.6)) * (0.92 + 0.08 * Math.sin(t * 2.3));
    } else if (W.titleLight) {
      W.titleLight.intensity = 0;
    }
    // ---- grade
    const Gd = cin.grade;
    Object.assign(Gd, GRADE);
    if (A) {
      Gd.vignette = 0.55;
      Gd.bloom = 0.42;
      const k0 = smooth(seg(sub.frameT, skyFrom(T.once), skyFrom(T.once) + SKY_IN));
      Gd.lift = [0.006 * k0, 0.008 * k0, 0.014 * k0];
    }
    if (s === 'B') {
      Gd.bloom = 0.38;
      Gd.halation = 0.28;
    }
    if (s === 'E') {
      const bloom = hit(sub.frameT, T.correct, 0.8);
      Gd.bloom = 0.32 + 0.18 * bloom;
      Gd.exposure = 1 + 0.08 * bloom;
    }
  },

  hud(ctx, t) {
    if (labParams()) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.25 : 1;
    const edge = 64;
    if (s === 'A') {
      // the faraway star's note
      const sp = W.w.moonScreen(cin, 'one');
      // fades as the star drifts up out of frame (the note never clips an edge)
      const inside = smooth(seg(sp.y, edge, edge + 160)) * smooth(seg(sp.x, edge, edge + 80)) * smooth(seg(cin.W - sp.x, edge, edge + 80));
      const a = smooth(seg(t, T.faraway, T.faraway + 0.3)) * (1 - smooth(seg(t, T.there - 0.2, T.there + 0.3))) * inside;
      if (sp.visible && a > 0.01) {
        // one line in 16:9; in 9:16 it wraps onto two lines so it never runs off the frame
        const words = INTRO.far.split(' ');
        const lines = P ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [INTRO.far];
        const kk = k * (P ? 0.95 : 1.0);
        c.save();
        c.font = `300 ${24 * kk}px "Martian Mono"`;
        const wMax = Math.max(...lines.map((l) => c.measureText(l).width));
        c.restore();
        const lx = Math.min(cin.W - edge - wMax, Math.max(edge, sp.x + 60 * k));
        const ly = Math.min(cin.H - edge - 40 * (lines.length - 1) * kk, Math.max(edge + 40, sp.y + 90 * k));
        const w0 = seg(t, T.faraway, T.faraway + 0.7);
        lines.forEach((l, i) =>
          drawNote(c, lx, ly + i * 40 * kk, l, { a, k: kk, write: seg(w0, i / lines.length, (i + 1) / lines.length), leader: i === 0 ? { x: sp.x, y: sp.y } : null }),
        );
      }
    }
    if (s === 'C') {
      const np = cin.project(W.cNest.centreWorld());
      const a = 1 - smooth(seg(t, shotEnd('C') - 0.3, shotEnd('C')));
      // left of the nest (the bird stands on its right)
      const x = Math.max(edge, np.x - (P ? 330 : 420) * k);
      const y = Math.max(edge + 260, np.y - (P ? 120 : 60) * k);
      drawNote(c, x, y, INTRO.laid(5), { a, k: k * 1.6, write: seg(t, T.right + 0.05, T.right + 0.5), leader: { x: np.x - 30 * k, y: np.y - 6 * k } });
    }
    // what "prime" means, above the 5 ✓ from "prime", on through the cut into D's opening (same place), then gone
    if (CLARITY_ON && (s === 'C' || s === 'D') && t >= T.prime - 0.1) {
      const pr = CLARITY.prime;
      const a = 1 - smooth(seg(t, shotStart('D') + pr.outBy - 0.35, shotStart('D') + pr.outBy));
      if (a > 0.01) {
        const lines = noteLines(c, INTRO.prime, k, pr.wrap * k);
        const [fx, fy] = P ? pr.at.p : pr.at.l;
        const w0 = seg(t, T.prime - 0.06, T.prime - 0.06 + pr.write);
        lines.forEach((l, i) => drawNote(c, cin.W * fx, cin.H * fy + i * pr.lead * k, l, { a, k, write: seg(w0, i / lines.length, (i + 1) / lines.length) }));
      }
    }
    if (s === 'D') {
      for (let i = 0; i < 6; i++) {
        const n = ROW_N[i];
        const wd = rowWord(i) ?? rowNever(i);
        if (wd === null) continue;
        const p = cin.project(W.row[i].centreWorld().add(V3(0, 0, W.row[i].radius * (P ? 0.9 : 1.2))));
        const a = 1 - smooth(seg(t, shotEnd('D') - 0.3, shotEnd('D')));
        // fades out if its nest has tracked off frame (a note is never cut by an edge)
        const nx = p.x;
        const inFrame = smooth(seg(nx, edge + 20, edge + 90)) * smooth(seg(cin.W - nx, edge + 20, edge + 90));
        drawNote(c, nx, p.y + (P ? 120 : 92) * k, INTRO.count(n, isCorrect(n)), { a: a * inFrame, k: k * 1.45, align: 'center', write: seg(t, wd, wd + 0.2) });
      }
    }
    if (s === 'E') {
      // the mathematician's "rule", struck through: to a bird it isn't a rule
      // (sweep 9: it stays, struck, until "correct", with where the feeling came from written under it; it left on "It")
      const out = CLARITY_ON ? 1 - smooth(seg(t, T.correct - 0.1, T.correct + 0.3)) : 1 - smooth(seg(t, T.it - 0.3, T.it + 0.2));
      const a = smooth(seg(t, T.to, T.to + 0.4)) * out;
      // under the lyric line (it sits high in E)
      // (16:9: left of the male in the far grass, whom it crossed from x = W - 584)
      const x = P ? cin.W / 2 : cin.W - edge - RULE_FROM_RIGHT * k;
      const y = P ? edge + 360 : edge + 250;
      drawNote(c, x, y, INTRO.rule, { a, k: k * 1.15, align: P ? 'center' : 'left', write: seg(t, T.to, T.bird + 0.6), strike: seg(t, T.wasnt, T.ruleEnd + 0.1) });
      // a taste, not a rule: evolution grew it in them (bridge C's AI note says its wants grow in the same way)
      if (CLARITY_ON) {
        const tw = T.ruleEnd + 0.1 + CLARITY.taste.after;
        // 16:9: wrapped to the rule's width (one line ran on over the male in the far grass)
        c.save();
        c.font = `300 ${24 * k * 1.15}px "Martian Mono"`;
        const ruleW = c.measureText(INTRO.rule).width;
        c.restore();
        const lines = P ? [INTRO.taste] : noteLines(c, INTRO.taste, k * 1.15, Math.max(ruleW, 200 * k));
        const w0 = seg(t, tw, tw + CLARITY.taste.write);
        lines.forEach((l, i) =>
          drawNote(c, x, y + (44 + 36 * i) * k, l, { a, k: k * 1.15, align: P ? 'center' : 'left', write: seg(w0, i / lines.length, (i + 1) / lines.length) }),
        );
      }
      // the title's number, under the stone letters
      const ta = smooth(seg(t, T.correct + 0.5, T.correct + 1.0));
      if (ta > 0) {
        const tb = cin.project((P ? G(0, TITLE_Z_P) : G(0, TITLE_Z)).add(V3(0, (P ? TITLE_CAP * 0.85 * 2.2 : TITLE_CAP) + 0.07, 0)));
        c.save();
        c.globalAlpha = ta;
        c.font = `400 ${Math.round(28 * k)}px "Martian Mono"`;
        c.fillStyle = CN.note;
        c.textAlign = 'center';
        (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(6 * k)}px`;
        c.shadowColor = 'rgba(2,4,8,0.9)';
        c.shadowBlur = 10;
        c.fillText(INTRO.titleNo, tb.x, Math.max(edge + 30, tb.y));
        c.restore();
        // the kicker over the number: what the fable is about (directive 3)
        if (CLARITY_ON) {
          const fb = CLARITY.fable;
          drawNote(c, tb.x, Math.max(edge + 30, tb.y) - fb.up * k, INTRO.fable, { a: ta, k: k * 1.05, align: 'center', write: seg(t, T.correct + fb.at, T.correct + fb.at + fb.write) });
        }
      }
    }
  },

  lyrics(ctx, t): LyricLook {
    const s = shotAt(t);
    const P = ctx.cin.portrait;
    if (s === 'A') return { place: P ? 0.72 : 'low', theme: 'night' };
    if (s === 'D') return { place: P ? 0.1 : 'high', theme: 'night' };
    if (s === 'E') return { place: P ? 0.12 : 'high', theme: 'night' };
    if (s === 'C') return { place: P ? 0.14 : 'high', theme: 'night' };
    return { place: 'low', theme: 'night' };
  },
};
export default section;
