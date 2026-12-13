import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { SD } from '../palette.ts';
import { Stadium, VIEWS, SEATS, SECTIONS, PYLONS, seatIndex, seatFrame, bowlPoint, bankOff, bankOn, setExtraLights, type BankState, type ExtraLight } from '../../../heroes/sd-stadium.ts';
import { CardSection, INK, INK_HEX, DOWN, CARD_GRADE, type Picture, type Layer, type Region } from '../../../heroes/sd-cards.ts';
import { setPool } from '../../../heroes/sd-stadium-light.ts';
import { Scoreboard } from '../../../heroes/sd-board.ts';
import { SdPerson } from '../../../heroes/sd-people.ts';
import { contactCheck } from '../../../kit/contact.ts';
import { HOLD_ALLOW } from './d-time.ts';
import { smooth, seg, hash } from '../../../kit/anim.ts';
import { move, minJerk } from '../../../kit/motion.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { SEAM_AISLE, SIDE, SPLIT_P, bickerPictures, bickerInks, jobsPictures, jobsInks, robotsPictures, robotsInks, robotsHalfInks, robotsHalfPictures, ROBOT_HALVES, ROBOT_HALVES_P, anythingInks, liveInks, STANDS, westAim, westRegions, type WestRegions } from './d-pics.ts';
import { framed } from './a-cams.ts';
import { boardArc } from './b-cam.ts';
import { PeopleLookdev } from './d-lookdev.ts';

/**
 * BRIDGE (124.67–140.30, builder D): AGREE ON NOTHING BUT THIS. The narrator sings (`lead`) over the stomp; the
 * floodlights drop to one warm bank. The stands disagree, neutral and equal (the book: allies can disagree about
 * jobs and about killer robots; keep the coalition broad, bundled with nothing; nearly all of us agree we'd rather
 * live). Shots, by frame time (d-time.ts):
 *   J  jobs      bridgeOn → SEAM_AT   "You don't have to agree on jobs": the money shot of the WEST stand (from the
 *                                     east stand's camera platform) as the floods die to one warm bank; its LEFT half
 *                                     flips orange on "agree" (AI TAKES / OUR JOBS, a worker frowning at a robot),
 *                                     its RIGHT half violet on "jobs" (AI MAKES / US RICHER, a worker smiling at one)
 *   S  bicker    SEAM_AT → "You"2      J's camera, still pushing: the left half YOU'RE WRONG with an arrow over the seam, the
 *                                      right half NO, YOU'RE WRONG a beat later (sweep 8; it was a close: two neighbours either side of
 *                                     it holding opposite colours, turning to each other, each pointing at the
 *                                     other across the aisle and laughing about it
 *   R  robots    "You"2 → "You"3       a high wide from the south: the split TURNS: on "agree" the upper tier flips
 *                                     violet NO KILLER ROBOTS, on "robot" the lower tier orange ROBOTS, NOT PEOPLE, /
 *                                     ON THE FRONT LINE (only two quadrants change: the lines of disagreement cross)
 *   A  anything  "You"3 → "anything"  pitchside on the west stand: every pair of sections flips to a dispute of its
 *                                     own, both sides side by side (PINEAPPLE ON PIZZA: YES | NO in the middle)
 *   W  whole     "anything" → BOARD_AT  the pull back: high over the bowl, the patchwork all round; on "live" every
 *                                     section flips together, WE'D RATHER / LIVE on every stand, white on red
 *   O  one ask   BOARD_AT → "for" − MARCH_CUT the scoreboard three-quarter from the field (BOARD_ARC): ONE ASK. NOTHING ELSE
 *                                     BUNDLED. tips in word by word, the rest of the board empty; the lyric low on the stand
 *   M  marching  "for" − MARCH_CUT → end pitchside, low: the front rows stand up with their cards as it opens
 * Every on-screen word: copy.ts (SHARED.disagree; the pictures' layout in d-pics.ts). EDIT.md › D.
 */

// ---------------------------------------------------------------- tweakables
/** the seam close starts this long after "jobs" ends (s) */
const SEAM_LAG = 0.6;
/** the right half answers the left's YOU'RE WRONG this long after it (s) */
const BICKER_REPLY = 0.42;
/**
 * 9:16's jobs shot, ONE HALF AT A TIME (sweep 10 round 3; `&sdhalf=0` shows the before: the slice whole from the first
 * frame, both halves' words a small band over a black pitch). The lens holds the LEFT half alone as it flips (AI TAKES
 * / OUR JOBS and its worker), cuts to the RIGHT half `cut` s after "jobs", as that half's flip lands (AI MAKES / US
 * RICHER), and the bicker (S) opens on the slice whole: each half's words twice the size. `lag`: 9:16's own SEAM_LAG
 * (the bicker starts this long after "jobs" ends, so each half is read for most of a second; no word is sung there).
 * `pad`: how far past the seam aisle and the slice's outer edge a half's frame reaches (u).
 */
const HALVES_P = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdhalf') !== '0',
  cut: 0.5,
  lag: 0.85,
  pad: 0.003,
};
/**
 * 9:16's BICKER ON ONE HALF (sweep 10, round 6, second run; `&sdbicker=0` shows the before: the slice whole for the
 * bicker's 1.2 s, both halves' words a band a fifth of a phone frame over a black pitch, YOU'RE / WRONG in thin
 * strokes). The lens goes back to the `half` that accuses (the left: YOU'RE / WRONG and its arrow at the other side)
 * as it flips, twice the size; the reply on the other half is 16:9's. With the robot war a half at a time (d-pics ›
 * ROBOT_HALVES_P) that war opens on the same frame with no cut, and its first message wipes down over the accusation:
 * the left half no longer goes back to the jobs words first. A Japanese or Chinese robot war (the slice whole) cuts
 * out to it as before.
 */
const BICKER_HALF_P = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbicker') !== '0',
  half: 'l' as 'l' | 'r',
};
/**
 * 9:16's SPILL (sweep 10 round 3, with HALVES_P; `&sdhalf=0` switches it off too): under the stand a 9:16 frame is
 * all pitch, and with the floods down it was black. Each half's raised cards now throw their colour on the track
 * and the grass at their foot: a wide soft lamp at the middle of the half's cards (`from`: v up the stand, m over the
 * seats) aimed at the pitch `reach` of the way from the stand's foot to the centre spot, up with its half's flip
 * (`up` s), `irr` its strength on the grass (0 = the black pitch), falling to nothing by `range` m. From "robot" the
 * lower tier is the violet side across both halves, so both lamps go `b` (over `turn` s); out by the third "You".
 */
/**
 * 9:16's PITCH SPILL (sweep 10, round 8; `&sdpitchspill=0` shows the before): each lit half's colour carried from the
 * track onto the first metres of the pitch under it, so the phone's lower half ties to the words above it. One soft
 * spot a half from the half's foot (`from`: v, lift m), aimed `reach` of the way from the stand's foot toward the centre
 * spot, its cone `angle`, at `irr` (`&sdpsirr=<n>` to tune; 2 is hardly seen, 4 makes a hot spot at the track); up and down with SPILL_P (the flips; out
 * before "anything"). No motion of its own.
 */
const PITCH_SPILL_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdpitchspill') !== '0', from: { v: 0.2, lift: 8 }, reach: 0.2, angle: 0.6, irr: Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('sdpsirr')) || 3, range: 160 };
const SPILL_P = { irr: 1.2, from: { v: 0.45, lift: 3 }, reach: 0.38, angle: 1.05, range: 120, up: 0.6, turn: 0.45, out: 0.4, a: '#FF7A2E', b: '#8A5CFF' };
/**
 * 9:16's anything shot (sweep 7, tenth pass: aimed across the field at fov 50 the disputes sat in the frame's upper
 * third over a black field, the lower 40% empty): the disputes' slice whole under the lyric (a-cams `framed`) from
 * the east stand's front rows (`u`, `v`, `lift` m over the seats), the rows in front of the lens under the field;
 * one slow push over the shot (`push` from, to: framed's widening → the exact fit)
 */
const ANY_P = { u: 0.256, v: 0.2, lift: 1.4, push: [0.5, 1] as [number, number] };
/** the robot-war wide drifts round the upper tier of the south-east stand (u from, to) as the split turns */
const ROBOT_CAM = { u0: 0.33, u1: 0.312, fov: 27 };
/** 16:9 with the robot war on the halves (d-pics › ROBOT_HALVES, round 8): R is no cut to the high wide (the stand
 *  was 40% of a dark frame there, its words half the size of the bicker's before it). The jobs shot's camera holds
 *  and, from the second "You" to the third, eases to where the anything shot starts (`settle`: position, aim, lens
 *  and exposure), so that shot begins without a cut. Held at the jobs framing instead (`settle: false`), the cut to
 *  "anything" is a 54 px jump between two near-identical frames (campath, 132.87). */
const ROBOT_HOLD_W = { settle: true };
/** 16:9's anything shot: low across the field from the east stand's front rows, a slow drift north (u 0..1 over it) */
const anyViewW = (u: number) => VIEWS.opposite({ u: 0.75, portrait: false, fov: 30, from: { u: 0.25 - 0.012 + u * 0.024, v: 0.1, lift: 1.8 } });
/** the aerial's rise over the shot (m): the bowl stays big enough to read WE'D RATHER LIVE (sweep 8: at +140 it shrank to half the frame on a brown disc) */
const AERIAL_RISE = 70;
/** the disputes' scatter flip (s; sweep 8: at 0.9 it was noise most of the way to "anything") */
const ANY_FLIP = 0.32;
/** the board shot starts this long after "live" (s); it holds to MARCH_CUT before "for" (sweep 9: from "live" + 0.78
 *  to "marching" − 0.12, ONE ASK. NOTHING ELSE BUNDLED., the bridge's one explanatory line, read for 0.36 s) */
const BOARD_LAG = 0.66;
/** the marching shot starts this long before "for" (s); its front rows stand up as it opens */
const MARCH_CUT = 0.12;
/** the board's caption lands this long after the board shot starts */
const BOARD_LAND = 0.2;
/**
 * the board shot (O): the caption row (ONE ASK. NOTHING ELSE BUNDLED.) three-quarter from the field's north-east, the
 * home angle of THE COUNT's board in the choruses and of v1's questions (b-cam `boardArc`): where on the face the
 * camera aims (board metres, y up from the face's foot), the lens, and the arc per aspect (yaw degrees off square-on,
 * the swing toward it, distance and push in m, how far below the aim), one slow dolly in over the shot. 16:9 aims
 * under the caption row so it sits in the frame's upper half, the empty score row over it (nothing else on the board:
 * nothing else bundled) and the north stand under the board's foot, where the lyric sits ('low', as in the aerial
 * before and the marching shot after: no jump at either cut). 9:16 holds the whole board over the stand, as v1's.
 * Sweep 7's ninth pass: square-on it was a static crop of the caption row, the lyric over the board's empty rows
 */
const BOARD_ARC = {
  land: { y: 0, fov: 26, arc: { yaw: 22, swing: 2.5, dist: 44, push: 2, below: 2.5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/**
 * 9:16's board shot (O), sweep 10, round 8 (`&sdnorthred=0` shows the before): under the board the foot of the frame
 * showed the halves of two giant letters of WE'D RATHER (the D and the R) cut by the frame and the stairs; no framing
 * clears them (the north stand is under the board, not behind it). The north stand's cards go plain red at the cut to
 * the board and take the words back at the cut to the marching shot, both on cuts and snapped (no turn), so no flip is seen
 */
const NORTH_RED_P = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdnorthred') !== '0', lag: 0 };
/** 9:16: the sky shots' (J, R, A) lines bottom-anchored at this fraction of the frame, over the west stand's top tier
 *  (sweep 7: 'high' hung a two-row line's second row on the tier's top edge: over MAKES at 129.6, CATS | DOGS at 133.9) */
const PORT_HIGH = 0.19;
/** the shots whose lines sit 'low' (the rest in the sky: 16:9 'high', 9:16 PORT_HIGH). 16:9: every shot after J: the
 *  seam close, R's high wide and A's pitchside (over the dark pitch), the aerial (the west stand's patchwork fills its
 *  top), the board (the north stand under its foot) and the marching shot (sweep 7: R and A were 'high', so "…on
 *  robots" jumped up at the S → R cut, 128.88, and "…on anything" down at the A → W cut, 134.16; no line crosses J → S).
 *  9:16: the seam close only (sweep 7: 'low' laid "But that we'd rather live…" on the marching shot's front people's
 *  shoulders, 139.5, and the line crosses the W → O and O → M cuts, so the three went into the sky together; that
 *  also ends the jump at the A → W cut, "anything", and lands the quarter's first line near its 'high') */
const LOW_SHOTS = { land: ['S', 'R', 'A', 'W', 'O', 'M'], port: [] } as { land: ShotId[]; port: ShotId[] };
/**
 * THE BRIDGE'S FIRST LINE ON TIME (sweep 10, round 10; `&sdbridgein=0` on the page's address shows the before): round
 * 9's timing held chorus 2's "breathe" to 124.66, and across a section change the kit keeps the older line its usual
 * minimum stay (its end + 0.25 s); the film's `clearFirst` then made "You don't have to agree on jobs" wait for that
 * line to rise clear (CLEAR_FIRST), so it came in ~124.96, after "You don't" (124.88) was sung. But chorus 2's line is
 * not on screen after the cut (its section stops drawing at `T.bridgeOn`), so there is nothing to clear: for `window` s
 * from the cut this call does not wait on it (`clearFirst` off), and the line arrives as the kit's section hand-off
 * times it (0.12 s before its first word). After `window` every line is drawn as before (the first line settled).
 */
const BRIDGE_IN = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbridgein') !== '0', window: 1.0 };
/** the warm bank that stays on (pylon, bank): SE's warm bank lights the west stand across the field */
const KEEP = { p: 1, b: 1 };
/** the other banks die this long after the bridge's downbeat (s) */
const DIE_LAG = 0.0;
/** on "anything" every bank strikes again, pylon by pylon, bank by bank (s between strikes) */
const RELIGHT_STEP = 0.07;
/**
 * exposure per shot (the bowl under one bank is dim; the pools and the grade bring the paper back up). Sweep 7, tenth
 * pass: the card shots take the stunt's grade (sd-cards › CARD_GRADE: little bloom and halation, the spot colours'
 * saturation), so the marching shot under every bank no longer needs the push that washed WE'D RATHER LIVE to salmon
 */
const EXPOSURE = { wide: 1.5, board: 1.25, aerial: 1.35, any: 1.6, march: 0.95, robots: 1.55 };
/** the shots graded as the stunt (CARD_GRADE); the aerial and the board keep the film's glow on the lamps */
const CARD_SHOTS = new Set<ShotId>(['J', 'S', 'R', 'A', 'M']);
/**
 * THE POOLS (sweep 7, tenth pass: the disagreements were dark cards in an unlit bowl, the words barely legible): with
 * the floods down to one warm bank, each half of the argument stands in its own pool of light, a spot from the east
 * pylon on its side (the south half warm, from SE, where the kept warm bank burns; the north half cool, from NE),
 * coming up with its half's flip and going as every bank strikes again on "anything". `irr` the irradiance at a pool's
 * middle, `size` its edge in half-widths of its half (the two meet at the seam aisle, warm into cool), `soft` the
 * penumbra (0..1 of the cone), `up` s to come up (eased: a lamp's shutter, not a strike), `out` s to go, the colours
 * near white (the stunt's own orange and violet read true under either)
 */
const POOLS = { irr: 1.0, size: 1.25, soft: 0.5, up: 0.6, out: 0.5, warm: '#FFD8B0', cool: '#D6E2FF' };
/**
 * THE NIGHT (sweep 10, round 8; `&sdnight=0` shows the before, `&sdnight=<k>` scales its power for tuning): with the
 * floods dead the dark had no shape (the lit halves floated in black; 9:16's lower half, the pitch, was plain black
 * for nine seconds). The quarter's moon (quarter.ts › MOON, the same place and colour, so the night does not change
 * between the two sections) comes up as the floods die, at `power` (the bridge's exposure is about half the
 * quarter's, so the bridge's night is the dimmer one): the pitch's lines and stripes, the track and the near seats
 * take a low cool light, the dark stand reads as rows of people, and the pools stay the brightest thing. It eases in
 * over `up` s from the floods' death and out over POOLS.out as the banks strike on "anything". No motion of its own.
 */
const NIGHT = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdnight') !== '0',
  k: typeof location === 'undefined' ? 1 : Number(new URLSearchParams(location.search).get('sdnight') ?? 1) || 1,
  pos: new THREE.Vector3(640, 150, 60),
  color: '#A8C0F0',
  power: 1.7,
  range: 2400,
  up: 0.8,
  /** the moon's share in 9:16's anything shot (A, a cut from R: its foreground is the east stand's front rows, whose white card backs
   *  glare in it) */
  any: 0,
  /** a soft cool glow over the pitch from high above its centre (`y` m), a spot whose cone (`angle`, `soft`) ends at
   *  the track: the pitch's stripes and lines come out of the black at a low level (`power`, ×`&sdpitch=<k>`) */
  pitch: { y: 80, angle: 0.55, soft: 0.7, power: 4, range: 400, color: '#9FB6E8', k: typeof location === 'undefined' ? 1 : Number(new URLSearchParams(location.search).get('sdpitch') ?? 1) },
};
/** the marching shot's air (all the banks on again): the bowl's haze and the beams up, so the floods read as light */
const MARCH_AIR = { haze: 1.35, beams: 1.6 };
/** the marching shot: the camera stands in this row of band 0 at the seam aisle, looking across at the east stand */
const MARCH_ROW = 7;
/** its height over the stair it stands on (m: a crouch, so the front rows rise into frame) and its focus */
const MARCH_CAM = { y: 1.05, focus: 3.2, aperture: 0.012, aimV: 0.02, aisle: 0.75 };
/** the seam's row (band 0) and how many seats from the aisle the two neighbours sit */
const SEAM_ROW = 1;
/**
 * the seam close (s after the shot starts): the two turn to each other (`turn`), lean toward the aisle (`sway`, rad),
 * and each points at the other across it (the hand leaves the card's edge on an arc, overshoots a touch and
 * settles: `rise`; back to the card: `back`; the right-hand neighbour a beat later: `stagger`), both laughing
 * (`laugh`). The fingertip stops `reach` m from the pointer's chest toward the other's (chest `chestY` m over the
 * seat's pan), `lift` m up. (It was a fist bump across a 2.8 m tunnel aisle: two arms stretched straight out like
 * rods, the polish pass; pointing reads at any distance, and it's the joke: each one's "you're wrong", laughing)
 */
const POINT = { lower: 0.6, turn: [0, 0.45], rise: [0.3, 0.7], back: [1.1, 1.45], laugh: [0.5, 0.85], stagger: 0.07, reach: 0.6, chestY: 0.45, lift: -0.02, sway: 0.1 };
/** on "marching" the fans stand (a fraction of everyone; the heroes in front of the lens all stand), over this long */
const STAND_FRAC = 0.35;
const STAND_DUR = 0.9;
/** the heroes in front of the marching shot's lens: [role, variant, row, seats from the aisle (− = its anticlockwise side)] */
const FRONT: [import('../../../heroes/sd-people.ts').SdRole, number, number, number][] = [
  ['student', 0, 4, -1],
  ['grandma', 0, 4, 1],
  ['fan', 3, 4, -2],
  ['nurse', 0, 3, 2],
  ['fan', 7, 3, -1],
  ['kid', 2, 3, 1],
];
/** seats left empty right beside the marching shot's lens (row, seats from the aisle) so the view is clear */
const CLEAR_BY_LENS: [number, number][] = [
  [5, -1],
  [5, 1],
  [5, -2],
  [5, 2],
  [6, -1],
  [6, 1],
];

// ---------------------------------------------------------------- state
let st: Stadium;
let cards: CardSection;
let board: Scoreboard;
let T: DTimes;
let jobs: [Picture, Picture];
let robots: [Picture, Picture];
/** 9:16: the split pictures as seat inks, their words lettered in seat space */
let jobsSeat: [Uint8Array, Uint8Array] | undefined;
let bicker: [Picture, Picture];
let bickerSeat: [Uint8Array, Uint8Array] | undefined;
let robotsSeat: [Uint8Array, Uint8Array] | undefined;
/** 9:16: the robot war a half at a time (d-pics › ROBOT_HALVES_P): [left, right] seat inks, or null (the slice whole) */
let robotsHalf: [Uint8Array, Uint8Array] | null = null;
/** 16:9: the robot war on the halves (d-pics › ROBOT_HALVES): [left, right] pictures, or null (the tiers, as before) */
let robotsHalfW: [Picture, Picture] | null = null;
let anyInks: Uint8Array;
let live: Uint8Array;
/** 9:16: the north stand's seats (NORTH_RED_P) */
let northSeats: Set<number> | null = null;
let left: SdPerson;
let right: SdPerson;
let seatL = 0;
let seatR = 0;
let front: { p: SdPerson; seat: number; k: number }[] = [];
let byLens: number[] = [];
let look: PeopleLookdev | null = null;
/** the card program (built once in setup: the shared card section recomputes when the array changes) */
let LAYERS: Layer[] = [];
/** the far stand's regions for this aspect (9:16 paints the words into the slice it sees) */
let V: WestRegions;
/** the two pools (THE POOLS): from which pylon, its aim, the cone (built once in setup from the halves) */
let pools: { from: THREE.Vector3; dir: THREE.Vector3; dist: number; angle: number; color: string }[] = [];

type ShotId = 'J' | 'S' | 'R' | 'A' | 'W' | 'O' | 'M';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}
/** SEAM_LAG, or 9:16's HALVES_P.lag (set in setup) */
let seamLag = SEAM_LAG;
const seamTime = () => T.jobsEnd + seamLag;
function shotAt(t: number): Shot {
  const seamAt = seamTime();
  const boardAt = T.live + BOARD_LAG;
  const cuts: [ShotId, number][] = [
    ['J', -1e9],
    ['S', seamAt],
    ['R', T.you2],
    ['A', T.you3],
    ['W', T.anything],
    ['O', boardAt],
    ['M', T.for - MARCH_CUT],
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (t >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: Math.max(T.bridgeOn, cuts[k][1]), t1: cuts[k + 1]?.[1] ?? T.quarterOn };
}

/** the floodlights: everything dies on the downbeat but one warm bank */
function banks(t: number) {
  return (p: number, b: number): BankState => {
    if (p === KEEP.p && b === KEEP.b) return 1;
    const tOn = T.anything + (p * 4 + b) * RELIGHT_STEP;
    return t < tOn ? bankOff(t, T.bridgeOn + DIE_LAG) : bankOn(t, tOn);
  };
}

/** the card section's program for the whole bridge (the chorus before leaves every card down) */
function layers(portrait: boolean): Layer[] {
  // 9:16 letters the split pictures' words in seat space (d-pics › jobsInks, robotsInks)
  const split = (region: Layer['region'], pic: Picture, inks: Uint8Array | undefined) => (portrait && inks ? { region, fn: (i: number) => inks[i] } : { region, picture: pic });
  return [
    { t0: T.agree1, ...split(V.WEST_L, jobs[0], jobsSeat?.[0]), flip: { kind: 'wipe', dir: 'left', dur: 0.5 } },
    { t0: T.jobs - 0.05, ...split(V.WEST_R, jobs[1], jobsSeat?.[1]), flip: { kind: 'wipe', dir: 'right', dur: 0.5 } },
    // the bicker: the left half calls the right wrong, and the right answers a beat later
    { t0: seamTime(), ...split(V.WEST_L, bicker[0], bickerSeat?.[0]), flip: { kind: 'wipe', dir: 'right', dur: 0.32 } },
    { t0: seamTime() + BICKER_REPLY, ...split(V.WEST_R, bicker[1], bickerSeat?.[1]), flip: { kind: 'wipe', dir: 'left', dur: 0.32 } },
    // the robot war's quadrants flip over the jobs' words: the bicker's words go back first
    // (9:16 with the bicker and the robot war both on the left half: the accusation stays up until the war's first
    // message wipes down over it, BICKER_HALF_P)
    // (16:9 with the robot war on the halves, ROBOT_HALVES: neither half goes back; each message wipes down over
    // the bicker's words)
    ...((portrait && robotsHalf && HALVES_P.on && BICKER_HALF_P.on && BICKER_HALF_P.half === 'l') || (!portrait && robotsHalfW) ? [] : ([{ t0: T.you2 - 0.12, ...split(V.WEST_L, jobs[0], jobsSeat?.[0]), flip: { kind: 'cut', jitter: 0.08 } }] as Layer[])),
    ...(!portrait && robotsHalfW ? [] : ([{ t0: T.you2 - 0.12, ...split(V.WEST_R, jobs[1], jobsSeat?.[1]), flip: { kind: 'cut', jitter: 0.08 } }] as Layer[])),
    // 9:16 with the robot war a half at a time: the orange side on the left half from the cut, the violet side on the
    // right half under "robot" (the lens is on the left half until ROBOT_HALVES_P.cut after it)
    ...(portrait && robotsHalf
      ? ([
          { t0: T.you2 + ROBOT_HALVES_P.at, region: V.WEST_L, fn: (i: number) => robotsHalf![0][i], flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
          { t0: T.robot - 0.05, region: V.WEST_R, fn: (i: number) => robotsHalf![1][i], flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
        ] as Layer[])
      : !portrait && robotsHalfW
        ? ([
            { t0: T.you2 + ROBOT_HALVES.at, region: V.WEST_L, picture: robotsHalfW[0], flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
            { t0: T.robot - 0.05, region: V.WEST_R, picture: robotsHalfW[1], flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
          ] as Layer[])
      : ([
          { t0: T.agree2, ...split(V.WEST_TOP, robots[0], robotsSeat?.[0]), flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
          { t0: T.robot - 0.05, ...split(V.WEST_BOT, robots[1], robotsSeat?.[1]), flip: { kind: 'wipe', dir: 'down', dur: 0.45 } },
        ] as Layer[])),
    { t0: T.you3, fn: (i) => anyInks[i], flip: { kind: 'scatter', dur: ANY_FLIP } },
    { t0: T.live - 0.04, fn: (i) => live[i], flip: { kind: 'cut', jitter: 0.06 }, clean: true },
    ...(portrait && NORTH_RED_P.on && northSeats
      ? ([
          { t0: T.live + BOARD_LAG + NORTH_RED_P.lag, fn: (i: number) => (northSeats!.has(i) ? INK.red : live[i]), flip: { kind: 'cut', snap: true }, clean: true },
          { t0: T.for - MARCH_CUT + NORTH_RED_P.lag, fn: (i: number) => live[i], flip: { kind: 'cut', snap: true }, clean: true },
        ] as Layer[])
      : []),
  ];
}

/** a pool on one half (THE POOLS): a spot from pylon p's head at the half's middle, its cone wide enough for the half */
function poolFor(r: Region, p: number, color: string) {
  const [u0, u1] = [r.u0 ?? 0.664, r.u1 ?? 0.836];
  const um = (u0 + u1) / 2;
  const mid = bowlPoint(um, 0.5, 0.8);
  const halfW = bowlPoint(u0, 0.5).distanceTo(bowlPoint(u1, 0.5)) / 2;
  const halfH = bowlPoint(um, 0).distanceTo(bowlPoint(um, 1)) / 2;
  const from = PYLONS[p].head.clone();
  const dist = from.distanceTo(mid);
  // the stand leans back from a lamp this high: its slant height projects to ~0.8 of itself across the beam
  const angle = Math.atan((POOLS.size * Math.max(halfW, 0.8 * halfH)) / dist);
  return { from, dir: mid.sub(from).normalize(), dist, angle, color };
}
/** the pools' lights this sub-frame: each up with its half's flip, both down as the banks strike on "anything" */
function poolLights(t: number): ExtraLight[] {
  const down = 1 - smooth(seg(t, T.anything, T.anything + POOLS.out));
  const at = [T.agree1, T.jobs - 0.05];
  return pools.map((P, k) => ({
    pos: P.from,
    dir: P.dir,
    angle: P.angle,
    penumbra: POOLS.soft,
    color: P.color,
    // irradiance falls to half at a fifth of the range: the range puts that half at the pool, so power = 2 × irr there
    power: 2 * POOLS.irr * smooth(seg(t, at[k], at[k] + POOLS.up)) * down,
    range: P.dist / 0.2,
  }));
}
/** the night's moon this sub-frame (THE NIGHT): up as the floods die, down as the banks strike */
const _down = new THREE.Vector3(0, -1, 0);
const _over = new THREE.Vector3(0, NIGHT.pitch.y, 0);
function nightLights(t: number, id: ShotId, portrait: boolean): ExtraLight[] {
  if (!NIGHT.on) return [];
  const k = smooth(seg(t, T.bridgeOn + DIE_LAG, T.bridgeOn + DIE_LAG + NIGHT.up)) * (1 - smooth(seg(t, T.anything, T.anything + POOLS.out)));
  if (k <= 0) return [];
  const P = NIGHT.pitch;
  return [
    { pos: NIGHT.pos, color: NIGHT.color, power: NIGHT.power * NIGHT.k * k * (portrait && id === 'A' ? NIGHT.any : 1), range: NIGHT.range },
    { pos: _over, dir: _down, angle: P.angle, penumbra: P.soft, color: P.color, power: P.power * P.k * k, range: P.range },
  ];
}
/** 9:16's spill lamps (SPILL_P): one per half, built in setup */
let spills: { from: THREE.Vector3; dir: THREE.Vector3 }[] = [];
let pitchSpills: { from: THREE.Vector3; dir: THREE.Vector3 }[] = [];
function pitchSpillFor(r: Region) {
  const um = ((r.u0 ?? 0.664) + (r.u1 ?? 0.836)) / 2;
  const from = bowlPoint(um, PITCH_SPILL_P.from.v, PITCH_SPILL_P.from.lift);
  const aim = bowlPoint(um, 0, 0).multiplyScalar(1 - PITCH_SPILL_P.reach).setY(0);
  return { from, dir: aim.sub(from).normalize() };
}
function spillFor(r: Region) {
  const um = ((r.u0 ?? 0.664) + (r.u1 ?? 0.836)) / 2;
  const from = bowlPoint(um, SPILL_P.from.v, SPILL_P.from.lift);
  const aim = bowlPoint(um, 0, 0).multiplyScalar(1 - SPILL_P.reach).setY(0);
  return { from, dir: aim.sub(from).normalize() };
}
const _ca = new THREE.Color();
const _cb = new THREE.Color();
function spillLights(t: number): ExtraLight[] {
  const out = 1 - smooth(seg(t, T.you3 - SPILL_P.out, T.you3));
  const at = [T.agree1, T.jobs - 0.05];
  // (with the robot war a half at a time the left half stays the orange side: no turn)
  const turn = robotsHalf ? 0 : smooth(seg(t, T.robot, T.robot + SPILL_P.turn));
  return spills.map((P, k) => ({
    pos: P.from,
    dir: P.dir,
    angle: SPILL_P.angle,
    penumbra: 1,
    color: k === 0 ? _ca.set(SPILL_P.a).lerp(_cb.set(SPILL_P.b), turn).clone() : SPILL_P.b,
    power: 2 * SPILL_P.irr * smooth(seg(t, at[k], at[k] + SPILL_P.up)) * out,
    range: SPILL_P.range,
  }));
}
/** 9:16's pitch spill this sub-frame (PITCH_SPILL_P): each half's colour, as its spill lamp's */
function pitchSpillLights(t: number): ExtraLight[] {
  const sp = spillLights(t);
  return pitchSpills.map((P, k) => ({ pos: P.from, dir: P.dir, angle: PITCH_SPILL_P.angle, penumbra: 1, color: sp[k].color, power: (sp[k].power / SPILL_P.irr) * PITCH_SPILL_P.irr, range: PITCH_SPILL_P.range }));
}

function setup2(ctx: SectionCtx) {
  T = dTimes(ctx);
}

const section: CinemaSection = {
  async setup(ctx) {
    const m = typeof location !== 'undefined' ? /[?&]sdlook=([a-z]+)/.exec(location.search) : null;
    if (m) {
      look = new PeopleLookdev(m[1]);
      ctx.group.add(look.group);
      await look.setup(ctx);
      return;
    }
    setup2(ctx);
    const { cin } = ctx;
    seamLag = cin.portrait && HALVES_P.on ? HALVES_P.lag : SEAM_LAG;
    st = await Stadium.get(cin);
    cards = CardSection.shared(cin);
    V = westRegions(cin.portrait);
    jobs = jobsPictures(cards, V);
    bicker = bickerPictures(cards, V);
    robots = robotsPictures(cards);
    robotsHalfW = cin.portrait ? null : robotsHalfPictures(cards);
    if (cin.portrait) {
      jobsSeat = jobsInks(cards, V);
      bickerSeat = bickerInks(cards, V);
      robotsSeat = robotsInks(cards, V);
      robotsHalf = robotsHalfInks(cards, V);
    }
    anyInks = anythingInks(cards, V);
    live = liveInks(cards, cin.portrait);
    northSeats = cin.portrait ? new Set(Array.from(cards.regionMap(STANDS[0]).idx)) : null;
    LAYERS = layers(cin.portrait);
    pools = [poolFor(V.WEST_L, 1, POOLS.warm), poolFor(V.WEST_R, 0, POOLS.cool)];
    spills = cin.portrait && HALVES_P.on ? [spillFor(V.WEST_L), spillFor(V.WEST_R)] : [];
    pitchSpills = spills.length && PITCH_SPILL_P.on ? [pitchSpillFor(V.WEST_L), pitchSpillFor(V.WEST_R)] : [];
    board = new Scoreboard({ id: 'shut/bridge', env: cin.envMap });
    await board.ready();
    ctx.group.add(board.group);
    board.drop('cap', SHARED.disagree.one, T.live + BOARD_LAG + BOARD_LAND, { lines: 1 });
    // the two neighbours at the seam: either side of the aisle, in its row
    const sL = SEAM_AISLE.secACW;
    const sR = SEAM_AISLE.secCW;
    seatL = seatIndex(sL, SEAM_ROW, 40);
    seatR = seatIndex(sR, SEAM_ROW, 1);
    left = new SdPerson('teacher', { env: cin.envMap, variant: 2, seat: [sL, SEAM_ROW, 40], card: { front: INK_HEX[SIDE.a], back: SD.cardWhite } });
    right = new SdPerson('builder', { env: cin.envMap, variant: 1, seat: [sR, SEAM_ROW, 1], card: { front: INK_HEX[SIDE.b], back: SD.cardWhite } });
    ctx.group.add(left.group, right.group);
    // the people in front of the marching shot's lens (either side of the seam aisle)
    front = FRONT.map(([role, variant, row, k]) => {
      const sec = k < 0 ? sL : sR;
      const col = k < 0 ? 41 + k : k;
      const p = new SdPerson(role, { env: cin.envMap, variant, seat: [sec, row, col], card: { front: SD.cardRed, back: SD.cardWhite } });
      ctx.group.add(p.group);
      return { p, seat: seatIndex(sec, row, col), k };
    });
    byLens = CLEAR_BY_LENS.map(([row, k]) => (k < 0 ? seatIndex(sL, row, 41 + k) : seatIndex(sR, row, k)));
    await Promise.all([left.ready, right.ready, ...front.map((f) => f.p.ready)]);
  },

  update(ctx, sub) {
    if (look) return look.update(ctx, sub);
    const { cin } = ctx;
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const portrait = cin.portrait;
    st.attach(ctx.group);
    cards.attach(ctx.group);
    let near = 0.2;
    let exposure = EXPOSURE.wide;
    const u = (t - s.t0) / Math.max(0.01, s.t1 - s.t0);
    switch (s.id) {
      case 'J':
      case 'S': {
        // one camera for "jobs" and the bicker: the push runs to the second "You" (9:16 on through R: with the seam
        // close gone, a cut to its near-identical framing read as a jump)
        const k = smooth(seg(t, T.bridgeOn, portrait ? T.you3 : T.you2));
        if (portrait) {
          // J: one half at a time (HALVES_P; the cut on the frame's own time, so no sub-frame straddles it); S: the
          // slice whole, from the platform, easing in to the exact fit
          // (S with BICKER_HALF_P: the accusing half alone)
          const half = !HALVES_P.on ? null : s.id === 'J' ? (sub.frameT < T.jobs + HALVES_P.cut ? 'l' : 'r') : BICKER_HALF_P.on ? BICKER_HALF_P.half : null;
          const span: [number, number] =
            half === 'l'
              ? [SPLIT_P.u0 - HALVES_P.pad, SEAM_AISLE.u + HALVES_P.pad]
              : half === 'r'
                ? [SEAM_AISLE.u - HALVES_P.pad, SPLIT_P.u1 + HALVES_P.pad]
                : [SPLIT_P.u0, SPLIT_P.u1];
          const f = framed(VIEWS.opposite({ u: 0.75 }).pos, span, cin.aspect, { push: k });
          cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0 });
          break;
        }
        const v = VIEWS.opposite({ u: 0.75, portrait, fov: 27 });
        const push = k * 0.06;
        const pos = v.pos.clone().lerp(v.target, push);
        cin.shot(pos, v.target, { fov: v.fov, focus: pos.distanceTo(v.target), aperture: 0 });
        break;
      }
      case 'R': {
        exposure = portrait ? EXPOSURE.wide : EXPOSURE.robots;
        if (portrait) {
          // one half at a time when the words stand a word a tier (ROBOT_HALVES_P; the cut on the frame's own time)
          const half = robotsHalf ? (sub.frameT < T.robot + ROBOT_HALVES_P.cut ? 'l' : 'r') : null;
          const span: [number, number] =
            half === 'l' ? [SPLIT_P.u0 - HALVES_P.pad, SEAM_AISLE.u + HALVES_P.pad] : half === 'r' ? [SEAM_AISLE.u - HALVES_P.pad, SPLIT_P.u1 + HALVES_P.pad] : [SPLIT_P.u0, SPLIT_P.u1];
          const f = framed(VIEWS.opposite({ u: 0.75 }).pos, span, cin.aspect, { push: smooth(seg(t, T.bridgeOn, T.you3)) });
          cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0 });
          break;
        }
        if (robotsHalfW) {
          // the jobs shot's camera holds (the halves flip in the same frame) and eases to the anything shot's start
          // (ROBOT_HOLD_W)
          const w = VIEWS.opposite({ u: 0.75, portrait, fov: 27 });
          const a = anyViewW(0);
          const k = ROBOT_HOLD_W.settle ? smooth(seg(t, T.you2, T.you3)) : 0;
          const pos = w.pos.clone().lerp(w.target, 0.06).lerp(a.pos, k);
          const target = w.target.clone().lerp(a.target, k);
          exposure = EXPOSURE.wide + (EXPOSURE.any - EXPOSURE.wide) * k;
          cin.shot(pos, target, { fov: w.fov + (a.fov - w.fov) * k, focus: pos.distanceTo(target), aperture: 0 });
          break;
        }
        const v = VIEWS.opposite({ u: 0.75, portrait, fov: ROBOT_CAM.fov, from: { u: ROBOT_CAM.u0 + (ROBOT_CAM.u1 - ROBOT_CAM.u0) * smooth(u), v: 0.95, lift: 6 } });
        cin.shot(v.pos, v.target, { fov: v.fov, focus: v.focus, aperture: 0 });
        break;
      }
      case 'A': {
        exposure = EXPOSURE.any;
        if (portrait) {
          // 9:16: the disputes' slice whole under the lyric from the east stand's front rows, one slow push (ANY_P)
          const at = VIEWS.opposite({ u: 0.75, from: { u: ANY_P.u, v: ANY_P.v, lift: ANY_P.lift } }).pos;
          const f = framed(at, [V.u0, V.u1], cin.aspect, { push: ANY_P.push[0] + (ANY_P.push[1] - ANY_P.push[0]) * smooth(u) });
          cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: 0 });
          break;
        }
        // low across the field from the east stand's front rows: the west stand's three disputes, a slow drift north
        const v = anyViewW(u);
        cin.shot(v.pos, v.target, { fov: v.fov, focus: v.focus, aperture: 0 });
        break;
      }
      case 'W': {
        const h = 200 + smooth(u) * AERIAL_RISE;
        const v = VIEWS.aerial({ portrait, height: h, tilt: 50, yaw: 270 });
        cin.shot(v.pos, v.target, { fov: v.fov, focus: v.focus, aperture: 0 });
        exposure = EXPOSURE.aerial;
        near = 1;
        break;
      }
      case 'O': {
        // three-quarter from the field's north-east with one slow dolly in (BOARD_ARC), the north stand under it
        const B = portrait ? BOARD_ARC.port : BOARD_ARC.land;
        const a = boardArc(board, { x: 0, y: B.y }, B.arc, smooth(u));
        cin.shot(a.pos, a.target, { fov: B.fov, focus: a.dist, aperture: 0 });
        exposure = EXPOSURE.board;
        break;
      }
      case 'M': {
        // standing in the seam aisle behind the front rows, looking across the field at the east stand (WE'D
        // RATHER LIVE): the people in front rise into frame with their cards on "marching", against the far stand
        const f = seatFrame(seatIndex(SEAM_AISLE.secCW, MARCH_ROW, 1));
        const pos = new THREE.Vector3(f.pos.x, SEATS.tread[seatIndex(SEAM_AISLE.secCW, MARCH_ROW, 1)] + MARCH_CAM.y, f.pos.z).addScaledVector(f.right, MARCH_CAM.aisle);
        const target = bowlPoint(0.25, MARCH_CAM.aimV, 1);
        // (held still: no handheld noise; the people rising in front are the movement)
        cin.shot(pos, target, { fov: portrait ? 46 : 40, focus: MARCH_CAM.focus, aperture: MARCH_CAM.aperture });
        exposure = EXPOSURE.march;
        near = 0.05;
        break;
      }
    }
    st.pose(cin, t, { banks: banks(t), near, ...(s.id === 'M' ? MARCH_AIR : {}) });
    // the argument's shots are already lit by their own pools (POOLS): no frame-locked pool on top
    if (CARD_SHOTS.has(s.id) && s.id !== 'M') setPool(null);
    setExtraLights([...poolLights(t), ...(spills.length ? spillLights(t) : []), ...nightLights(t, s.id, portrait), ...(pitchSpills.length ? pitchSpillLights(t) : [])]);
    if (CARD_SHOTS.has(s.id)) Object.assign(cin.grade, CARD_GRADE);
    cin.grade.exposure = exposure;
    // the stunt: the bridge's pictures, the front rows standing on "marching"
    cards.update(cin, sub, {
      base: DOWN,
      layers: LAYERS,
      stand: cards.standing(STAND_FRAC, T.for - MARCH_CUT - 0.05, STAND_DUR, 0),
      missing: [seatL, seatR, ...front.map((f) => f.seat), ...(s.id === 'M' ? byLens : [])],
      lights: {},
    });
    board.update(t, { floods: st.flood, windows: [1, 1] });
    // the two neighbours: cards up on their half's flip; in the seam close they turn to each other across the aisle,
    // point at each other across it and laugh (opposite cards, same people)
    const seam = false;
    const k0 = seam ? s.t0 : 1e9;
    const fL = seatFrame(seatL);
    const fR = seatFrame(seatR);
    const cL = fL.pos.clone().add(new THREE.Vector3(0, POINT.chestY, 0));
    const cR = fR.pos.clone().add(new THREE.Vector3(0, POINT.chestY, 0));
    const tipAt = (from: THREE.Vector3, to: THREE.Vector3) => from.clone().addScaledVector(to.clone().sub(from).normalize(), POINT.reach).add(new THREE.Vector3(0, POINT.lift, 0));
    const pointAmt = (a: number) => move(t, k0 + POINT.rise[0] + a, k0 + POINT.rise[1] + a, { over: 0.06, settle: 0.3 }) * (1 - minJerk(seg(t, k0 + POINT.back[0] + a, k0 + POINT.back[1] + a)));
    const laughK = minJerk(seg(t, k0 + POINT.laugh[0], k0 + POINT.laugh[1]));
    const turnK = minJerk(seg(t, k0 + POINT.turn[0], k0 + POINT.turn[1]));
    left.update(t, { seat: seatL, sit: 1, card: 1 - POINT.lower * turnK, turn: 0.5 * turnK, sway: POINT.sway * turnK, laugh: laughK, reach: { side: 'L', at: tipAt(cL, cR), amt: pointAmt(0), hand: 'point' }, frameT: sub.frameT });
    right.update(t, { seat: seatR, sit: 1, card: 1 - POINT.lower * turnK, turn: -0.5 * turnK, sway: -POINT.sway * turnK, laugh: laughK * 0.9, reach: { side: 'R', at: tipAt(cR, cL), amt: pointAmt(POINT.stagger), hand: 'point' }, frameT: sub.frameT });
    if (seam) for (const [nm, p] of [['left', left], ['right', right]] as const) contactCheck(`bridge/seam/${nm}`, t, () => p.spheres(), () => [p.cardBox()], { allow: HOLD_ALLOW });
    // the front rows in the marching shot: cards up (the picture's ink at their seats), standing on "marching"
    for (const f of front) {
      const d = hash(f.seat * 0.37) * 0.35;
      const up = smooth(seg(t, T.for - MARCH_CUT - 0.08 + d, T.for - MARCH_CUT + 0.62 + d));
      const ink = live[f.seat];
      f.p.card.setFront(INK_HEX[ink === 255 ? INK.red : ink]);
      f.p.update(t, { seat: f.seat, sit: 1 - up, card: t < T.live ? 0.05 : 0.9 + 0.15 * up, frameT: sub.frameT, visible: s.id === 'M' });
      if (s.id === 'M') contactCheck(`bridge/marching/${f.p.role}${f.k}`, t, () => f.p.spheres(), () => [f.p.cardBox()], { allow: HOLD_ALLOW });
    }
    void hash;
    void bowlPoint;
    void bankOn;
    void INK;
  },

  lyrics(ctx, t) {
    if (look) return { ...RALLY };
    // BRIDGE_IN: no wait on chorus 2's held "breathe" for the bridge's first line (it is gone with its section at the cut)
    const inn = BRIDGE_IN.on && t >= T.bridgeOn && t < T.bridgeOn + BRIDGE_IN.window ? { clearFirst: false } : {};
    const s = shotAt(t);
    // LOW_SHOTS: 16:9 low under the aerial (the west stand's patchwork fills the top of that frame), under the board
    // (O: the north stand under its foot, off the caption row) and the marching shot; 9:16 those three in the sky
    const P = ctx.cin.portrait;
    if ((P ? LOW_SHOTS.port : LOW_SHOTS.land).includes(s.id)) return { ...RALLY, ...inn, place: 'low' };
    return { ...RALLY, ...inn, place: P ? PORT_HIGH : 'high' };
  },
};
export default section;
