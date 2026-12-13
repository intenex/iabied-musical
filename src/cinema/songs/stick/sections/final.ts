import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, hash, hit } from '../../../kit/anim.ts';
import { paperLabel } from './final-label.ts';
import { caption } from './intro-hud.ts';
import { VOICES, layFilmLook, r3On, r8On, LENS, lensPlanes } from '../look.ts';
import { FINAL } from '../copy.ts';
import { PS } from '../palette.ts';
import { finalTimes } from './final-time.ts';
import type { ChorusTimes } from './ch2-time.ts';
import { NightBoard } from './final-board.ts';
import { MIND } from './final-mind.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { StickSet, AllowedCards, CARD_ASPECT, arriveAt, type StickSpec } from '../../../heroes/ps-stick.ts';
import { PsShore, SHORE, gradeShore } from '../../../heroes/ps-shore.ts';
import { codexReady, CodexFigure, FIGURE_POSES } from '../../../heroes/ps-codex.ts';
import { voiceWords } from './talk.ts';
import { minJerk } from '../../../kit/motion.ts';
import { dip, type Dip } from './kick.ts';

/**
 * FINAL CHORUS · 205.0–229.3 · the whole world is the board (builder D).
 * Storyboard: docs/storyboard-08.md (FINAL CHORUS). Book: Ch. 6, "the less you
 * know the rules … the more an intelligent opponent can attack you in ways that
 * would leave you saying 'how was that allowed?'", and the chapter's last page
 * (the big boat on the horizon carried the guns anyway).
 *
 * Shots (chosen by frame time, keyed to the sung words in final-time.ts):
 *   A  205.0 → "Point"²-B_LEAD   back on the beach at night (builder A's shore): warriors at the lit circle's edge
 *                                facing the dark sea, the lattice mind glowing where the ship was; on "stick" a
 *                                ruled line from the mind strikes one; on "fall" his ink un-draws and he tips
 *                                                      "Point a stick (and you fall)"
 *   B  → "You"-C_LEAD            closer and higher: two lines from the dark strike two more at once
 *                                                      "Point a stick (and you're gone)"
 *   C  → "How"¹-D_LEAD           THE PULL-BACK: from the skeptic at the waterline, blade raised at the sea (ready
 *                                for the fight he understands), straight up and up until the lit circle is one
 *                                square of firelight seen from above on a vast board of night, faint lattice rulings
 *                                over the paper sand and sea (it draws itself outward; it flares on "game")
 *                                                      "You didn't know it was allowed / … the game was on"
 *   D  → "You"³-E_LEAD           a cut on "How"¹ out to the horizon (a small tilt up settling by "How"²): HOW WAS THAT ALLOWED? stands huge on the board,
 *                                the mind far beyond it on the horizon; each card struck by a line from the mind
 *                                                      "How was that allowed?" ×2
 *   E  → "allowed"³ + BLACK_LAG  the camera swoops back down over the lit square while thin ruled lines rule
 *                                themselves toward it from every side; all arrive on the last "allowed"
 *                                                      "You can't dodge what you don't understand / How was that allowed?"
 *   X  → end                     E's last framing holds while the light goes out (X_FADE): the read-along finishes low
 *                                as the world darkens, black for the last beat; the outro fades up out of it
 * Words: copy.ts FINAL. Word times: final-time.ts (ch2-time.ts helpers). Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** A, B: the camera's one soft dip as each line strikes (m, lead and rise s; kick.ts dip(): it was a handheld shake()
 *  that wobbled the frame for half a second) */
const HIT_DIP: Dip = { amt: 0.012, lead: 0.02, rise: 0.12 };
/** shot starts: this long before their word (s) */
const B_LEAD = 0.12;
const C_LEAD = 0.12;
const D_LEAD = 0.1;
const E_LEAD = 0.25;
/** E: the swoop back over the lit square takes this long from "You"³ (0 = a hard cut on "You"³); then the camera
 *  sinks this fraction of the way toward it by the last "allowed" */
const E_SWOOP = 0;
const E_SINK = 0.35;
/** X starts this long after the last "allowed" starts: E's framing holds and the light goes out over X_FADE s, so the
 *  chorus ends on its own world going dark, not on a title card (sweep 7: it cut to pure black with the line centred
 *  on it, the one frame of the film made outside the codex) */
const BLACK_LAG = 0.0;
const X_FADE = 1.1;
/** a stick takes this long to rule itself from the dark to its target (it ARRIVES on "stick") */
const STICK_RULE = 0.38;
const STICK_W = 2.4;
/** unInk runs from "and" to this long after "fall"/"gone" (the tip lands on the word) */
const UNINK_TAIL = 0.45;
/** the warriors at the lit circle's edge facing the sea (feet, world) and who's struck in A and B */
const WARRIORS = {
  w1: new THREE.Vector3(-3.3, 0, -4.3),
  w2: new THREE.Vector3(3.6, 0, -3.8),
  w3: new THREE.Vector3(-4.9, 0, -1.2),
  w4: new THREE.Vector3(4.9, 0, -0.9),
  w5: new THREE.Vector3(0.9, 0, -5.0),
} as const;
type WKey = keyof typeof WARRIORS;
const A_VICTIM: WKey = 'w1';
const B_VICTIMS: [WKey, WKey] = ['w5', 'w2'];
/** the skeptic standing at the waterline, blade raised at the sea (the fight he can picture), and the lookout
 *  scanning the dark behind him, up the beach to the left of A's victim: from A's cameras she stood right in front of
 *  w1 (0.6 deg apart in 16:9, 1.6 in 9:16), so the line seemed to strike her and nobody fell, only his club vanished
 *  over her head (sweep 7: she was at (-2.3, 0, -1.9); now 4.2 deg clear of him in both aspects) */
const SKEPTIC_AT = new THREE.Vector3(-0.4, 0, -4.3);
const LOOKOUT_AT = new THREE.Vector3(-3.0, 0, -1.2);
/** the mind's brightness (it brightens as the board appears) */
const MIND_GLOW: [number, number] = [0.3, 0.4];
const MIND_D = 0.55;
/** the board: one square's side (m; the lit circle, radius 6.5, fits in one square) and how far it runs */
const SQUARE = 14;
const BOARD_R = 1500;
/** the checker: the Maya-blue wash on alternate squares (0..1; final-board.ts BOARD_INK has the look) */
const BOARD_DARK = 0.62;
/** the moon lifts a little as we rise, so the dark sand and the paper sea still read under the board */
const BOARD_MOON = 5.5;
/** …and a cool light from overhead fills the paper sand and sea seen from above (intensity) */
const SKY_FILL = 1.6;
/** the board's ink strength (0..1): painted rulings, wash and day counts that multiply the lit paper (sweep 7: it was
 *  0.42 x a glowing lattice grid) */
const BOARD_LINES = 1.0;
/** the sea half of the board rides just above the paper wave crests (builder A's rows grow taller with distance:
 *  0.55 m + 1.2 cm per metre out), so it starts at SEA_Y and rises SEA_SLOPE m per metre toward the horizon */
const SEA_Y = 0.05;
const SEA_SLOPE = 0.0125;
/** the sea half's squares painted as codex water (final-board.ts BOARD_WATER has the look; sweep 7, mv7-08 fourth
 *  pass: from above the paper wave rows read as even navy stripes): its strength, the moon's level on it, and the
 *  fire's warmth on the squares nearest the lit one; the checker's wash over it, as a part of the sand's (over
 *  the paint at full strength the checker read as a blue tiled floor out to the horizon) */
const SEA_WATER = { k: 1, light: 0.6, fire: 0.1, wash: 0.5 };
/** …and builder A's paper wave rows lie down flat under that paint as the ink spreads over them (they stood through
 *  it in stripes): they lie within this far behind the ink's front (m), over this soft band (m) */
const SEA_LAY = { behind: 0.6 * SQUARE, soft: 1.6 * SQUARE };
/** C: the ruling starts drawing itself this long after "You"¹, reaching REVEAL_AT_GAME of the board by "game", all of it by "on" */
const REVEAL_LAG = 0.7;
const REVEAL_AT_GAME = 0.08;
/** C: the rise lands (looking down on the lit square) this long before "on" (negative: after it) and holds to the cut
 *  on "How"¹ (T.how1 - D_LEAD, 0.14 s after "on": keep RISE_LAND above -0.14); its distance grows on glide() with
 *  RISE_RAMP: the speed eases up over that part of the rise, holds, eases down (peak 1/(1 - RISE_RAMP) of the mean).
 *  History: 0.15 s before "game" on a smoothstep peaked 66 px a frame 9:16, 41 16:9; glide 0.25 landing 0.15 s before
 *  "on", 49 / 36.5 (mv-08f); with the wider start (CAM.c0/c0P), the lower 9:16 top and the elevation on the clock
 *  (RISE_ELEV): 29.6 / 22.7, no kinks (mv-08g); sweep 7: landing 0.1 s after "on" (its last 0.2 s barely moves, so
 *  it still reads as landed before the cut) with RISE_P_TOP 0.38 */
const RISE_LAND = -0.1;
const RISE_RAMP = 0.18;
/** C: the 9:16 top of the rise, as a part of its old distance from the lit square (lower: the climb is shorter and
 *  the square bigger in the tall frame). Sweep 7: 0.56 -> 0.38, 9:16 29.6 -> 25.4 px/frame; the lit square fills
 *  about two thirds of the width with its neighbours' edges and the sea's squares above it, so it still reads as one
 *  square of the board (0.3: 23.3, but the square filled the frame and the board was gone; 0.42: 26.3). The peak is
 *  early (213.5: the zoom-out, the tilt down and the bearing's roll together), so a lower top gains less and less */
const RISE_P_TOP = 0.38;
/** C: THE BOARD tag's ring sits on this square of the board (squareAt: squares from the fire's, x then z; 16:9,
 *  9:16): in 9:16 the sea square straight above the lit one, a little left (with the lower top, RISE_P_TOP, the
 *  old (-1, -2) left the frame and the leader came in from the corner) */
const BOARD_TAG_SQ: [[number, number], [number, number]] = [[-3, -2], [-0.25, -1.1]];
/** D: a cut on "How"¹ (the C -> D shot change, as the question cards appear) from straight down over the lit square
 *  to the view out to the horizon over the cards; D opens D_SETTLE rad below that view and tilts up onto it on a
 *  min-jerk, landing D_SETTLE_BY after "How"² (as the first line strikes HOW). Round 3 (mv-08g): the crane tilted
 *  79 deg from straight down to the horizon in one move (215.98-218.38: peak 31 px/frame 16:9, 46 9:16), and the
 *  tags, the overhead grade and the shadows switched off mid-move at the shot change */
const D_SETTLE = 0.2;
const D_SETTLE_BY = 0.3;
/** the lit circle seen from above: a soft warm pool on the sand (radius m, strength) */
const POOL = { r: 6.9, amt: 0.0 };
/** the fire swells as we rise, so its circle fills its square seen from above (builder A's intensity / radius) */
const FIRE_HIGH = { intensity: 4.0, radius: 7.2 };
/** from above, the fire's bloom and halo are cut so the pool, the brazier, the tiny figures and their long shadows read */
const HIGH_BLOOM = 0.12;
const HIGH_HALATION = 0.08;
/** C: the rise (m above the beach at the top) */
const RISE_H = 82;
/** C: the part of the rise's CLOCK (fractions of its time, from "You"¹) over which the crane's elevation eases (one
 *  min-jerk) from his eye line to the overhead. Round 3 (mv-08g): it ran on the eased progress (a min-jerk of a
 *  min-jerk, its rate peaking at 3x the mean just as the zoom-out peaked), so the lit square bobbed down then up in
 *  frame (213.3-214.1, +-7 px/frame 9:16 on top of the zoom) */
const RISE_ELEV = 0.8;
/** C: the lens's turn from the sea onto the square, over this part of the rise's clock (round 3, mv-08g: [0, 0.7]
 *  -> [0, 0.8], a slower tilt down while the zoom-out is at its fastest). (round 3, mv-08d: [0.05, 0.6] turned the lens's direction from the sea onto the square while the crane flew up,
 *  0 -> -66 deg in about 1.2 s, 213.0-214.2, read as a dizzying swing. Now the lens AIMS at a point that slides
 *  from his sea view (c0's target, 4 m out) to the lit square over this part of the rise's clock, so it tilts down
 *  as a crane does when it rises over a subject: the pitch comes from the rise itself, the aim barely moves) */
const RISE_TILT: [number, number] = [0.0, 0.8];
/** C: the crane's bearing swings round to square with the board (25-35 deg) over this part of the rise's CLOCK, mostly
 *  while it is still low (a short arc round him); on the eased progress it ran on while the lens looked steeply
 *  down, so the ruled board turned in the frame like a roll (213.2-214.0). Earlier ([0, 0.4]) sweeps the near
 *  brazier into the frame faster; later ([0, 0.55]) rolls the board more (mv-08g) */
const RISE_AZ: [number, number] = [0.0, 0.5];
/** C: focus racks from the skeptic to the fire and the aperture closes over this part of the rise */
const RACK_R: [number, number] = [0.12, 0.4];
/** D: the cards standing on the board like monuments: height (m), where their feet stand (over the sea, between the
 *  circle and the mind), their lean back (rad); the strikes come from the mind behind them */
const HOW_SIZE = 26;
const HOW_SIZE_P = 20;
const HOW_AT = new THREE.Vector3(-6, SEA_Y + SEA_SLOPE * 115, -120);
const HOW_AT_P = new THREE.Vector3(-9, SEA_Y + SEA_SLOPE * 115, -120);
const HOW_LEAN = 0.32;
/** the strikes' brightness (the struck words must stay readable) */
const HOW_GLOW = 0.6;
/** E: the converging lines: how many, the ring they start from (m), their core width (px at 1080) */
const CONVERGE_N = 22;
const CONVERGE_R: [number, number] = [21, 58];
const CONVERGE_W = 1.0;
/** E: the lines run this high over the paper (m), and end this far from the fire (m: at the circle's edge) */
const CONVERGE_Y = 0.35;
const CONVERGE_END = 6.6;
/** E: the lines' brightness (the film's stick, thinner: the board must stay the image) */
const CONVERGE_GLOW = 0.75;
/** E: the lines set off between "You"³ and this long after "can't" (then all rule on to arrive on the last "allowed") */
const CONVERGE_SPREAD = 1.2;
/** 9:16, A (round 8; `&r8moon=0` shows the before): the paper moon's disc is out of the wide's sky. The phone frame's
 *  left edge cut it in half for the shot's first second and a half (206.3-208.3); its glow and its light stay */
const R8_MOON = r8On('moon');
/** cameras (16:9 / 9:16) */
const CAM = {
  /** A: the wide beach, low: the warriors at the edge against the dark sea, the mind on the horizon */
  a: { pos: new THREE.Vector3(1.4, 2.8, 8.6), tgt: new THREE.Vector3(-2.0, 1.6, -20), fov: 40 },
  aP: { pos: new THREE.Vector3(0.6, 3.0, 10.4), tgt: new THREE.Vector3(-2.2, 2.6, -20), fov: 58 },
  /** B: higher and closer on the two struck together */
  b: { pos: new THREE.Vector3(1.4, 2.4, 1.2), tgt: new THREE.Vector3(-0.4, 1.9, -8), fov: 44 },
  bP: { pos: new THREE.Vector3(1.2, 2.6, 2.2), tgt: new THREE.Vector3(-0.6, 2.4, -8), fov: 62 },
  /** C: the start of the rise, on the skeptic at the waterline, blade raised at the sea (round 3, mv-08g: 1.2-2 m
   *  farther back along the view and a little right, so the climb to the top is shorter (9:16 R 3.9 -> 5.8 m from the
   *  square) and the brazier's bowl stays out of the first frame) */
  c0: { pos: new THREE.Vector3(2.5, 1.32, 0.43), tgt: new THREE.Vector3(-0.7, 1.45, -4.6), fov: 40 },
  c0P: { pos: new THREE.Vector3(2.35, 1.46, 2.11), tgt: new THREE.Vector3(-0.6, 1.6, -4.6), fov: 52 },
  /** the top of the rise: straight down on the lit square (one square of firelight in the middle of the board) */
  c1: { pos: new THREE.Vector3(0, RISE_H, 34), tgt: new THREE.Vector3(0, 0, -3), fov: 44 },
  c1P: { pos: new THREE.Vector3(0, RISE_H * 1.15 * RISE_P_TOP, -3 + 37 * RISE_P_TOP), tgt: new THREE.Vector3(0, 0, -3), fov: 56 },
  /** D: tilted out to the horizon over the standing cards, the mind beyond them */
  d: { pos: new THREE.Vector3(-2, 62, 24), tgt: new THREE.Vector3(-9, 10, -260), fov: 40 },
  dP: { pos: new THREE.Vector3(-3, 70, 30), tgt: new THREE.Vector3(-9, 14, -260), fov: 58 },
  /** E: back down over the lit square as the lines close in (where the swoop lands on the last "allowed") */
  e: { pos: new THREE.Vector3(0, 58, 9), tgt: new THREE.Vector3(0, 0, -1.5), fov: 46 },
  eP: { pos: new THREE.Vector3(0, 70, 9), tgt: new THREE.Vector3(0, 0, -1.5), fov: 58 },
};
/** B: this camera stands right over the brazier, so the plume's smoke and sparks passed the lens as a big soft tan patch
 *  and grey streaks across the left of the frame (sweep 8): none in this shot */
const B_NO_PLUME = { smoke: 0, sparks: 0 };
/** grade (builder A's night grade) */
const GRADE = { exposure: 1.05, vignette: 0.5 };
/** the backing answers' size (as ch1 and ch2) */
const BACKING_SCALE = 1.8;
/** C in 9:16: the read-along's place on the sand below the brazier (above it the crane passes his feet) (round 3: at 0.86 it lay across the fire bowl) */
const C_SAND_P = 0.945;
const C_SAND_ON = r3On('bowl');
/** the camera's near plane (the Cinema's default) and the far one used over the cards in D (m) */
const NEAR = 0.05;
const D_NEAR = 3;
/** C's two codex labels (final-label.ts paper slips: THE LIT CIRCLE on amate, THE BOARD on black paper) at this
 *  type scale (16:9, 9:16; 1 = a 17 px title) */
const LABEL_K: [number, number] = [1.8, 2.2];
/** THE LIT CIRCLE's slip: 16:9 to the right of the ring (dx past it) and up (dy); 9:16 above the square, its leader
 *  from the ring's top (dxP right of the fire, upP above the ring), clear of the square's border and the figures */
const LIT_LABEL = { dx: 230, dy: -200, dxP: 40, upP: 110 };
/** D: THE NEW SHIP is captioned as the intro captions A SPANISH SHIP (intro-hud.ts caption, lattice style), at this
 *  scale and offset from the mind (16:9, 9:16) */
const SHIP_CAP = { k: [0.8, 0.8] as [number, number], dx: [170, 50] as [number, number], dy: [-80, -150] as [number, number] };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'X';
interface World {
  shore: PsShore;
  skeptic: CodexFigure;
  lookout: CodexFigure;
  warriors: Record<WKey, CodexFigure>;
  mind: LatticeShip;
  sticks: StickSet;
  sand: NightBoard;
  sea: NightBoard;
  how: AllowedCards;
  converge: StickSet;
  conv: { from: THREE.Vector3; to: THREE.Vector3; start: number }[];
  fill: THREE.DirectionalLight;
  pool: THREE.Mesh;
}
let W: World;
let T: ChorusTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function shotAt(t: number): Shot {
  if (t < T.point2 - B_LEAD) return 'A';
  if (t < T.you1 - C_LEAD) return 'B';
  if (t < T.how1 - D_LEAD) return 'C';
  if (t < T.you3 - E_LEAD) return 'D';
  if (t < T.allowedQ3 + BLACK_LAG) return 'E';
  return 'X';
}
const chestOf = (k: WKey) => WARRIORS[k].clone().add(V(0, 1.2, 0));
/** a card faces the camera; its profile looks toward `look` (as builder B's pre-set turnTo) */
function turnTo(pos: THREE.Vector3, cam: THREE.Vector3, look: THREE.Vector3) {
  const yaw = Math.atan2(cam.x - pos.x, cam.z - pos.z);
  const face: 1 | -1 = (look.x - pos.x) * Math.cos(yaw) - (look.z - pos.z) * Math.sin(yaw) >= 0 ? 1 : -1;
  return { yaw, face };
}
/** the A/B sticks: from points on the mind to the victims' chests, each arriving on its "stick" */
function abSpecs(): StickSpec[] {
  const from = (k: number) => MIND.centre.clone().add(V((hash(k * 3.1) - 0.5) * MIND.half, (hash(k * 5.7) - 0.5) * MIND.half * 0.6, 0));
  return [
    arriveAt({ from: from(1), to: chestOf(A_VICTIM), at: T.stick1, dur: STICK_RULE, hold: 1.0, fade: 0.5, width: STICK_W, ticks: 4 }),
    arriveAt({ from: from(2), to: chestOf(B_VICTIMS[0]), at: T.stick2, dur: STICK_RULE, hold: 1.0, fade: 0.5, width: STICK_W, ticks: 4 }),
    arriveAt({ from: from(3), to: chestOf(B_VICTIMS[1]), at: T.stick2 + 0.05, dur: STICK_RULE, hold: 1.0, fade: 0.5, width: STICK_W, ticks: 4 }),
  ];
}
const unInkOf = (t: number, k: WKey) => {
  if (k === A_VICTIM) return smooth(seg(t, T.and1, T.fall + UNINK_TAIL));
  if (k === B_VICTIMS[0]) return smooth(seg(t, T.and2, T.gone + UNINK_TAIL));
  if (k === B_VICTIMS[1]) return smooth(seg(t, T.and2 + 0.05, T.gone + UNINK_TAIL + 0.05));
  return 0;
};
/** E: the converging lines, all arriving on the last "allowed" */
/** X: the light going out 0..1 */
const xFade = (t: number) => smooth(seg(t, T.allowedQ3 + BLACK_LAG, T.allowedQ3 + BLACK_LAG + X_FADE));
const convSpecs = (): StickSpec[] =>
  W.conv.map((c) => {
    const st = lerp(T.you3 - 0.2, T.cant + CONVERGE_SPREAD, c.start);
    return { from: c.from, to: c.to, t0: st, dur: T.allowedQ3 - st, hold: 2, fade: 0.3, width: CONVERGE_W, glow: CONVERGE_GLOW, flash: 0.35, ticks: SQUARE / 7 };
  });
/** C: the rise 0..1 (from "You"¹ to just after "on") */
const riseClock = (t: number) => seg(t, T.you1 - C_LEAD, T.on - RISE_LAND);
const riseK = (t: number) => minJerk(riseClock(t));
/** D: the tilt to the horizon 0..1 */
const settleK = (t: number) => minJerk(seg(t, T.how1 - D_LEAD, T.how2 + D_SETTLE_BY));
const revealK = (t: number) => {
  const a = smooth(seg(t, T.you1 + REVEAL_LAG, T.game)) * REVEAL_AT_GAME;
  const b = smooth(seg(t, T.game, T.on + 0.5));
  return a + (1 - REVEAL_AT_GAME) * b;
};
/** 9:16: the cards as a two-line sign, HOW WAS standing on top of THAT ALLOWED? (builder B's card widths) */
function signAt(centre: THREE.Vector3, size: number, gap: number) {
  // the hero's own card width (ps-stick CARD_ASPECT: a ja / zh-Hans character counts as a full em; English = its length)
  const aspect = CARD_ASPECT;
  const rows: [number[], THREE.Vector3][] = [
    [[0, 1], centre.clone().add(V(0, Math.cos(HOW_LEAN) * size * 1.02, -Math.sin(HOW_LEAN) * size * 1.02))],
    [[2, 3], centre.clone()],
  ];
  const out: THREE.Vector3[] = [];
  for (const [idx, c] of rows) {
    const ws = idx.map((i) => aspect(FINAL.how[i]) * size);
    let x = -(ws.reduce((a, b) => a + b, 0) + gap * size * (idx.length - 1)) / 2;
    idx.forEach((i, k) => {
      out[i] = c.clone().add(V(x + ws[k] / 2, 0, 0));
      x += ws[k] + gap * size;
    });
  }
  return out;
}
function howState(P: boolean) {
  const size = P ? HOW_SIZE_P : HOW_SIZE;
  return {
    hits: [T.how2, T.was2, T.that2, T.allowedQ2],
    show: T.how1 - 0.1,
    hide: T.you3 - 0.45,
    layout: { centre: P ? HOW_AT_P : HOW_AT, size, pose: 'stand' as const, lean: HOW_LEAN, gap: 0.1, at: P ? signAt(HOW_AT_P, size, 0.1) : undefined },
    from: [MIND.centre, MIND.centre, MIND.centre, MIND.centre],
    travel: 0.3,
    surface: 'none' as const,
    glow: HOW_GLOW,
  };
}

// ---------------------------------------------------------------- cameras
/** 0 -> 1 with the speed easing up (a smoothstep ramp) over the first `ramp` of u, steady through the middle and easing
 *  down over the last `ramp`: its peak speed is 1/(1 - ramp) of the mean (smoothstep's is 1.5, min-jerk's 1.875) */
function glide(u: number, ramp: number) {
  const x = Math.min(1, Math.max(0, u));
  const v = 1 / (1 - ramp);
  const ramped = (s: number) => v * ramp * (s * s * s - 0.5 * s * s * s * s);
  if (x < ramp) return ramped(x / ramp);
  if (x > 1 - ramp) return 1 - ramped((1 - x) / ramp);
  return v * (0.5 * ramp + x - ramp);
}
function camFor(ctx: SectionCtx, s: Shot, t: number) {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    const c = P ? CAM.aP : CAM.a;
    const push = smooth(seg(t, T.t0, T.point2 - B_LEAD));
    const v = chestOf(A_VICTIM);
    const pos = c.pos.clone().lerp(v, push * 0.16);
    return { pos: pos.add(dip(t, T.stick1, HIT_DIP)), tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(v), ap: 0.012 };
  }
  if (s === 'B') {
    const c = P ? CAM.bP : CAM.b;
    const u = smooth(seg(t, T.point2 - B_LEAD, T.you1));
    const pos = c.pos.clone().add(V(-0.3, 0.1, 0.4).multiplyScalar(u));
    const mid = chestOf(B_VICTIMS[0]).lerp(chestOf(B_VICTIMS[1]), 0.5);
    return { pos: pos.add(dip(t, T.stick2, HIT_DIP)), tgt: c.tgt, fov: c.fov, focus: pos.distanceTo(mid), ap: 0.01 };
  }
  // C, D, E: one continuous crane: straight up off the skeptic until we look down on the lit square, then tilted
  // out to the horizon over the cards, then swooping back down over the square as the lines close in
  const c0 = P ? CAM.c0P : CAM.c0;
  const c1 = P ? CAM.c1P : CAM.c1;
  const d = P ? CAM.dP : CAM.d;
  const r = riseK(t);
  // the crane moves on a sphere round the lit square: its distance grows geometrically (a steady "up and up",
  // no lurch off the ground), its elevation and bearing ease from his eye line to high above; the lens turns from
  // his view out to sea onto the square while still low, then keeps the square centred all the way up
  const F = c1.tgt;
  const sph = (p: THREE.Vector3) => {
    const v = p.clone().sub(F);
    const R = v.length();
    return { R, el: Math.asin(v.y / R), az: Math.atan2(v.x, v.z) };
  };
  const s0 = sph(c0.pos);
  const s1 = sph(c1.pos);
  // (the distance's exponent on a gentler profile than the rest of the move: the reveal's rate peaks lower)
  const R = s0.R * Math.pow(s1.R / s0.R, glide(riseClock(t), RISE_RAMP));
  const el = lerp(s0.el, s1.el, minJerk(seg(riseClock(t), 0, RISE_ELEV)));
  const az = lerp(s0.az, s1.az, minJerk(seg(riseClock(t), RISE_AZ[0], RISE_AZ[1])));
  const pos = F.clone().add(V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(R));
  const d0 = c0.tgt.clone().sub(c0.pos);
  const d1 = c1.tgt.clone().sub(c1.pos);
  const aim = c0.tgt.clone().lerp(F, minJerk(seg(riseClock(t), RISE_TILT[0], RISE_TILT[1])));
  const dir = aim.sub(pos).normalize();
  const tgt = pos.clone().addScaledVector(dir, lerp(d0.length(), d1.length(), r));
  let fov = lerp(c0.fov, c1.fov, smooth(r));
  if (s === 'D') {
    // the cut on "How"¹: out to the horizon over the cards, opening D_SETTLE below the view and tilting up onto it
    const dirD = d.tgt.clone().sub(d.pos);
    const lenD = dirD.length();
    dirD.divideScalar(lenD);
    const right = new THREE.Vector3().crossVectors(dirD, V(0, 1, 0)).normalize();
    dirD.applyAxisAngle(right, -D_SETTLE * (1 - settleK(t)));
    pos.copy(d.pos);
    tgt.copy(d.pos).addScaledVector(dirD, lenD);
    fov = d.fov;
  }
  // E: swoop back down over the lit square (done by E_SWOOP after "You"), then sink slowly toward it as the
  //    lines close in
  const ce = P ? CAM.eP : CAM.e;
  const e = E_SWOOP > 0 ? easeInOutCubic(seg(t, T.you3 - E_LEAD, T.you3 + E_SWOOP)) : s === 'E' ? 1 : 0;
  pos.lerp(ce.pos, e);
  tgt.lerp(ce.tgt, e);
  fov = lerp(fov, ce.fov, e);
  const sink = easeInOutCubic(seg(t, T.you3 + E_SWOOP, T.allowedQ3));
  pos.lerp(ce.tgt, sink * E_SINK);
  // focus racks from him to the fire, and the lens stops down, smoothly through the first part of the rise
  const rk = s === 'C' ? smooth(seg(r, RACK_R[0], RACK_R[1])) : 1;
  const focus = lerp(pos.distanceTo(SKEPTIC_AT.clone().add(V(0, 1.3, 0))), pos.distanceTo(SHORE.fire), rk);
  return { pos, tgt, fov, focus, ap: lerp(0.008, 0.0, rk) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    T = finalTimes(ctx);
    const cin = ctx.cin;
    await codexReady();
    const shore = new PsShore(cin);
    ctx.group.add(shore.group);
    const skeptic = new CodexFigure(cin, 'skeptic').listen(voiceWords(ctx.clock, 'skeptic'));
    ctx.group.add(skeptic.root);
    const lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    ctx.group.add(lookout.root);
    const warriors = {} as Record<WKey, CodexFigure>;
    for (const k of Object.keys(WARRIORS) as WKey[]) {
      warriors[k] = new CodexFigure(cin, k);
      ctx.group.add(warriors[k].root);
    }
    const mind = new LatticeShip(cin);
    ctx.group.add(mind.group);
    const sticks = new StickSet(cin, 3);
    ctx.group.add(sticks.group);
    // the board of night: the sand half on the sand, the sea half riding over the wave crests
    const sand = new NightBoard({ square: SQUARE, centre: SHORE.fire, radius: BOARD_R, y: 0.05, zMin: SHORE.waterZ - 0.4, ground: shore.sand.geometry, lift: 0.03 });
    const sea = new NightBoard({ square: SQUARE, centre: SHORE.fire, radius: BOARD_R, y: SEA_Y, zMax: SHORE.waterZ - 0.4, slope: SEA_SLOPE, water: true });
    ctx.group.add(sand.mesh, sea.mesh, sand.glowMesh, sea.glowMesh, sea.waterMesh!);
    // unlit cards (out on the dark board, far from the fire, they must still read)
    const how = new AllowedCards(cin, { words: FINAL.how, lit: false });
    await how.ready;
    ctx.group.add(how.group);
    const converge = new StickSet(cin, CONVERGE_N);
    ctx.group.add(converge.group);
    const conv = Array.from({ length: CONVERGE_N }, (_, i) => {
      // sweep 7: the lines are ruled ACROSS the painted board (just over the paper, along the ground), each from a
      // far intersection of its rulings, all aimed at the lit square, like the attack lines of a game diagram (they
      // were streaks in the air from a ring round the camp, which read as a warp-speed effect)
      const a = (i / CONVERGE_N) * Math.PI * 2 + 0.35 * (hash(i * 1.7) - 0.5);
      const R = lerp(CONVERGE_R[0], CONVERGE_R[1], hash(i * 4.1));
      const sx = Math.round((Math.cos(a) * R) / SQUARE) * SQUARE;
      const sz = Math.round((Math.sin(a) * R) / SQUARE) * SQUARE;
      // (over the sea the board rides up over the wave crests, so the line rides over it there)
      const overBoard = (x: number, z: number) => V(x, CONVERGE_Y + (z < SHORE.waterZ - 0.4 ? SEA_Y + SEA_SLOPE * (SHORE.waterZ - 0.4 - z) : 0.05), z);
      const from = overBoard(SHORE.fire.x + sx + SQUARE / 2, SHORE.fire.z + sz + SQUARE / 2);
      const toA = Math.atan2(from.z - SHORE.fire.z, from.x - SHORE.fire.x);
      const to = overBoard(SHORE.fire.x + Math.cos(toA) * CONVERGE_END, SHORE.fire.z + Math.sin(toA) * CONVERGE_END);
      to.y += 0.4;
      return { from, to, start: hash(i * 6.3) };
    });
    // the overhead fill for the high shots (the paper world must still read from above)
    const fill = new THREE.DirectionalLight(new THREE.Color(PS.moon).lerp(new THREE.Color(PS.cotton), 0.45), 0);
    fill.position.set(-20, 120, 30);
    fill.target.position.set(0, 0, -20);
    ctx.group.add(fill, fill.target);
    // the lit circle as seen from above: a soft warm pool of light on the sand (the fire's light, made legible)
    const pc = document.createElement('canvas');
    pc.width = pc.height = 256;
    const pg = pc.getContext('2d')!;
    const grd = pg.createRadialGradient(128, 128, 0, 128, 128, 128);
    // a flat warm wash with a soft rim (the fire's own light makes the hot centre; this only makes the circle legible)
    grd.addColorStop(0, 'rgba(255,170,95,0.6)');
    grd.addColorStop(0.75, 'rgba(255,150,75,0.52)');
    grd.addColorStop(0.93, 'rgba(255,130,55,0.3)');
    grd.addColorStop(1, 'rgba(255,120,45,0)');
    pg.fillStyle = grd;
    pg.fillRect(0, 0, 256, 256);
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(POOL.r, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pc), color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    pool.position.set(SHORE.fire.x, 0.07, SHORE.fire.z);
    pool.renderOrder = 3;
    ctx.group.add(pool);
    W = { shore, skeptic, lookout, warriors, mind, sticks, sand, sea, how, converge, conv, fill, pool };
  },

  update(ctx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const t = sub.t;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(sub.frameT);
    // X holds E's last framing while the light goes out, so everything below runs as E
    const s: Shot = shot === 'X' ? 'E' : shot;
    const cam = camFor(ctx, s, t);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    // D: everything is far away, so a farther near plane keeps the huge cards' paper and backing from z-fighting
    // (restored in hud(), so no other section ever sees it)
    cin.camera.near = s === 'D' ? D_NEAR : NEAR;
    // ---- the mind where the ship was (builder B's ship at toMind = 1)
    // (the mind is big in frame over the cards: it dims there so its lines read, never a glow-ball)
    const mg = lerp(MIND_GLOW[0], MIND_GLOW[1], smooth(seg(t, T.you1, T.how2))) * (s === 'D' ? MIND_D : 1);
    W.mind.update(t, { toMind: 1, glow: mg, pos: MIND.shipPos(), scale: MIND.scale, heading: MIND.heading, light: 1 });
    // ---- the people (cards turn to the camera; their profiles look out to sea, toward the mind); once the crane
    //      leaves the ground they keep the turn they had, so nobody spins as we rise
    const camP = s === 'A' || s === 'B' ? cam.pos : (P ? CAM.c0P : CAM.c0).pos;
    for (const k of Object.keys(WARRIORS) as WKey[]) {
      const p = WARRIORS[k];
      W.warriors[k].pose({ ...FIGURE_POSES.ready, t, pos: p, ...turnTo(p, camP, MIND.centre), unInk: unInkOf(t, k), lift2: 0.05 });
    }
    // the skeptic: blade raised at the sea, ready for the fight he can picture (a slow breath of a sway)
    W.skeptic.pose({ ...FIGURE_POSES.ready, t, pos: SKEPTIC_AT, ...turnTo(SKEPTIC_AT, camP, MIND.centre), glint: 0.5 + 0.5 * Math.sin(t * 1.7), lift2: 0.05 });
    W.lookout.pose({ ...FIGURE_POSES.scan, t, pos: LOOKOUT_AT, ...turnTo(LOOKOUT_AT, camP, MIND.centre), lift2: 0.06 });
    // ---- the A/B sticks
    W.sticks.update(t, s === 'A' || s === 'B' ? abSpecs() : []);
    // ---- the board
    const flare = hit(t, T.game, 0.35);
    const boardOn = s === 'C' || s === 'D' || s === 'E';
    // (the ink is lit by the world, so "game"'s accent is the lit square's border warming, not a flash of the lines)
    const bs = { reveal: boardOn ? revealK(t) : 0, glow: BOARD_LINES, dark: boardOn ? BOARD_DARK * smooth(seg(t, T.you1 + 0.5, T.on)) : 0, fire: smooth(seg(t, T.know1, T.game)) * (1 + 0.8 * flare) };
    W.sand.update(bs);
    W.sea.update({ ...bs, dark: bs.dark * SEA_WATER.wash, water: boardOn ? SEA_WATER.k : 0, waterLight: SEA_WATER.light, waterFire: SEA_WATER.fire });
    // ---- the cards: the quick line drops them onto the board, the held line strikes each on its word
    W.how.group.visible = s === 'D' || s === 'E';
    if (W.how.group.visible) W.how.update(t, howState(P));
    // ---- E: the converging lines
    W.converge.update(t, s === 'E' ? convSpecs() : []);
    W.fill.intensity = boardOn ? SKY_FILL * smooth(seg(t, T.you1 + 0.3, T.game)) : 0;
    const poolK = boardOn ? POOL.amt * smooth(seg(t, T.you1 + 0.6, T.you2 + 0.4)) * (0.94 + 0.06 * Math.sin(t * 9.1) * Math.sin(t * 5.3)) : 0;
    (W.pool.material as THREE.MeshBasicMaterial).color.setRGB(poolK, poolK, poolK);
    W.pool.visible = poolK > 0.002;
    // ---- the world (after cin.shot): the fire full, the mind's glade on the waves
    const hi = boardOn ? smooth(seg(t, T.you1, T.you2)) : 0;
    W.shore.update(cin, { t, fire: 1, intensity: lerp(1, FIRE_HIGH.intensity, hi), radius: lerp(SHORE.radius, FIRE_HIGH.radius, hi), ship: W.mind.lightInfo(), glade: 0.6, moon: boardOn ? lerp(1, BOARD_MOON, smooth(seg(t, T.you1, T.game))) : 1, moonDisc: P && s === 'A' && R8_MOON ? 0 : 1, sparks: s === 'B' ? B_NO_PLUME.sparks : 1 - hi, smoke: s === 'B' ? B_NO_PLUME.smoke : 1 - 0.8 * hi, shadows: s !== 'D', lay: boardOn ? { front: revealK(t) * BOARD_R - SEA_LAY.behind, soft: SEA_LAY.soft } : null });
    gradeShore(cin, { exposure: GRADE.exposure, vignette: GRADE.vignette });
    // overhead: no glow-ball, so the paper and the people read
    const over = s === 'C' || s === 'E' ? hi : 0;
    cin.grade.bloom = lerp(cin.grade.bloom, HIGH_BLOOM, over);
    cin.grade.halation = lerp(cin.grade.halation, HIGH_HALATION, over);
    // X: the light goes out (exposure, so the read-along still finishes over it)
    if (shot === 'X') {
      const k = 1 - xFade(t);
      cin.grade.exposure *= k;
      cin.grade.bloom *= k;
    }
  },

  shutter: (ctx, t) => (shotAt(t) === 'C' ? 0.3 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    cin.camera.near = NEAR;
    const c = cin.hud;
    const P = cin.portrait;
    const shot = shotAt(t);
    // X: E's halos fade with the light
    const xk = shot === 'X' ? 1 - xFade(t) : 1;
    if (xk <= 0.001) return;
    const s: Shot = shot === 'X' ? 'E' : shot;
    // labels big enough to read on a phone
    const k = P ? LABEL_K[1] : LABEL_K[0];
    // the lattice halos (builder B's heroes)
    W.mind.drawGlow(cin, (s === 'D' ? 0.1 : 0.2) * xk);
    if (s === 'A' || s === 'B') W.sticks.drawGlow(cin, t, abSpecs());
    if (s === 'D' || s === 'E') W.how.drawGlow(cin, t, xk);
    if (s === 'E') W.converge.drawGlow(cin, t, convSpecs(), 0.3 * xk);
    if (s === 'C') {
      // the lit square and the board, named once the rise has made them readable
      const a = smooth(seg(t, T.you2 + 0.2, T.you2 + 0.6));
      if (a > 0.01) {
        const p = cin.project(SHORE.fire);
        const ring = Math.max(20, Math.abs(cin.project(V(SQUARE / 2, 0, 0)).x - p.x) * 0.92);
        paperLabel(c, { x: p.x, y: p.y, ring, lx: P ? p.x + LIT_LABEL.dxP : p.x + ring + LIT_LABEL.dx, ly: P ? p.y - ring - LIT_LABEL.upP : p.y + LIT_LABEL.dy, label: FINAL.circle.label, sub: FINAL.circle.sub, a, tone: 'light', k, pen: PS.fire });
        const q = cin.project(W.sea.squareAt(...BOARD_TAG_SQ[P ? 1 : 0]));
        if (q.visible) paperLabel(c, { x: q.x, y: q.y, ring: 12, lx: Math.max(q.x + 60, P ? 380 : 420), ly: q.y - (P ? 140 : 90), label: FINAL.board.label, sub: FINAL.board.sub, a, tone: 'dark', k });
      }
    }
    if (s === 'D') {
      const a = smooth(seg(t, T.how2 + 0.2, T.was2)) * (1 - smooth(seg(t, T.you3 - 0.6, T.you3 - 0.25)));
      const i = P ? 1 : 0;
      if (a > 0.01) caption(cin, MIND.centre, { title: FINAL.mind.label, sub: FINAL.mind.sub, a, dx: SHIP_CAP.dx[i], dy: SHIP_CAP.dy[i], k: SHIP_CAP.k[i], style: 'lattice' });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // A/B: the read-along in the clean night sky (the fire sits low in frame); the answers at phone size
    const voices = { ...VOICES.voices, backing: { font: 'serif' as const, theme: 'night' as const, scale: BACKING_SCALE } };
    if (s === 'A' || s === 'B') return { ...VOICES, voices, place: P ? 0.14 : 0.13, pulse: ctx.clock.audio.kickP(t, 0.12) };
    // 9:16 C: on the plain sand between him and the brazier, off the fire bowl, the shot's light (round 3, `&r3bowl=0`)
    if (s === 'C') return { ...VOICES, place: P ? (C_SAND_ON ? C_SAND_P : 0.86) : 0.88, pulse: 0.7 };
    if (s === 'D') return { ...VOICES, place: P ? 0.88 : 0.9, mode: 'quiet', pulse: 0.6, repeatInPlace: true };
    // X: the last words finish where E's were, low, as the light goes out
    if (s === 'E' || s === 'X') return { ...VOICES, place: P ? 0.86 : 0.88, pulse: 0.8 };
    return { ...VOICES, place: 'mid', pulse: 0.5 };
  },
};
export default section;
