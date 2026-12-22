import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { SD } from '../palette.ts';
import { Stadium, VIEWS, SEATS, SECTIONS, BOWL, seatIndex, seatFrame, bowlPoint, pathPoint, bankOff, bankOn, setExtraLights, PYLON_COUNT, BANKS, type BankState } from '../../../heroes/sd-stadium.ts';
import { CardSection, INK, CLEAR, CARD_GRADE, hs, type Picture, type Layer } from '../../../heroes/sd-cards.ts';
import { Scoreboard, BOARD } from '../../../heroes/sd-board.ts';
import { SdShadows, SdTorches, TRACK, trackPoint, preloadSdPeople } from '../../../heroes/sd-people.ts';
import { smooth, seg, hash } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { chantPicture, liveInks, westAim, westRegions, type WestRegions } from './d-pics.ts';
import { March, MARCH } from './d-march.ts';
import { Cutout } from '../../../kit/cutout.ts';
import { boardArc } from './b-cam.ts';

/**
 * QUARTER (140.30–157.59, builder D): A QUARTER, AND KNOWING EVERYONE ELSE DOES. The narrator sings (`lead`); the
 * music drops almost to nothing (140.54–148.47), the beat comes back on "Moms", a drum build from 154.4. The book
 * (Ch. 14): if everyone believed a quarter of what the authors believe, and everyone knew everyone else believed
 * it, they'd walk out into the street, soldiers and police beside moms and dads. The card stunt pays off its own
 * grammar here: nobody can see the picture from their own seat, until they turn round. Shots, by frame time:
 *   D  dark      quarterOn → BOARD25   the west stand (the money shot), three-quarter from the east stand's north end
 *                                      (DARK_CAM), WE'D RATHER LIVE lit (DARK_LIT): on "If" every floodlight dies bank by bank
 *                                      (the lamps' glass glows orange and cools) and the cards come down; from
 *                                      "believed" a quarter of them go back up in the dark: SHUT IT DOWN!, faint
 *   C  count     BOARD25 → ALONE       the scoreboard under its work lamps: CARDS UP [25%] hung on "quarter"
 *   L  alone     ALONE → WIDE         a woman standing with her card up in the dark west stand, from the front, close: she
 *                                      can't see anybody else's. On "knew" the stranger beside her puts on his phone's
 *                                      torch: he has a card too; on "that" the one on her other side; then torches spread
 *                                      through the rows behind and show that all of them had theirs up in the dark all
 *                                      along. The lens draws back to take them in, and she lifts hers high.
 *                                      (Cutouts: show/numbers/shut.hpp, `Alone`)
 *   W  wide      WIDE → BOARD100       the west stand as the banks strike on one by one and everyone else stands and
 *                                      lifts their card: on "too" the picture is solid
 *   O  hundred   BOARD100 → ROW        the scoreboard three-quarter from the field (BOARD100_ARC): CARDS UP [100%]
 *                                      swinging on its hooks, AND EVERYONE CAN SEE EVERYONE ELSE'S; the lyric low
 *   R  row       ROW → "Would"         one row of the east stand from the front, a wall of raised red cards: on each word a
 *                                      card comes down and there is somebody behind it: a mom, a dad with his arm round
 *                                      his daughter (hers goes up over her head), a police officer, a soldier.
 *                                      (Cutouts: `StadiumRow`)
 *   A  aisles    "Would" → "right"     from the south-west pylon: people stream down every aisle of the east stand,
 *                                      out through the front wall and round the track, cards up
 *   K  walk      "right" → end         the march comes toward the lens on the track, the same people in front with an empty
 *                                      place between them; on "you" the mom holds out her hand: it's yours. (`Marchers`)
 * Every on-screen word: copy.ts (SHARED.quarter, SHARED.chant). EDIT.md › D.
 */

// ---------------------------------------------------------------- tweakables
/** the banks die this far apart on "If" (s), and strike again this far apart from "else" */
const KILL_STEP = 0.045;
const STRIKE_STEP = 0.11;
/**
 * THE REVEAL (W, "…everyone else did too", 145.7-146.87; sweep 10, round 8; `&sdreveal=0` shows the before): the wide
 * played dim, SHUT IT / DOWN! forming small and pale. The cards take up to `cards` × their light as they rise (from
 * "else" to "too", with the banks), and the lens is `fov` / `fovP` (30 / 50 the before), so the picture is the frame's
 * brightest and biggest thing by "too"; still under the row's backlit cards at 147.9
 */
const REVEAL = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdreveal') !== '0', cards: (Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('sdrevlvl')) || 1), fov: (Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('sdrevfov')) || 26), fovP: 46 };
/** the cards come down over this long on "If"; a quarter go up from "believed" to "quarter"; the rest from "else" to "too" */
const DOWN_DUR = 0.7;
/**
 * THE REVEAL'S WORDS WHOLE BEFORE THE CUT (sweep 10, round 9; `&sdrevealup=0` shows the before): everyone else's cards
 * went up over "else" to "too" (0.88 s), so the last of SHUT IT / DOWN! rose only as the shot cut to the board
 * (146.87): at 146.5 the words were still a speckle. They now go up over `dur` s from "else", and the words stand
 * whole while "too" is sung.
 */
const REVEAL_UP = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdrevealup') !== '0', dur: 0.5 };
/**
 * with the floods off, a low moon over the east rim (A's shared light: B's cards and the concrete; and the people): low
 * so the cards held UP (facing it) catch its cool light while the ones down on the laps stay dark, and the quarter
 * reads as a quarter of the cards up, not a dim scatter
 */
const MOON = { pos: new THREE.Vector3(640, 150, 60), color: '#A8C0F0', power: 1.7, range: 2400, people: 0.3 };
/**
 * THE QUARTER'S PITCH (sweep 10, round 8, fourth stretch; `&sdqpitch=0` shows the before, `&sdqpitch=<k>` scales it):
 * the bridge's night has a soft cool glow over the pitch (bridge.ts › NIGHT.pitch); the quarter's dark had none, so
 * 9:16's wide of the quarter (142) laid the stand over a near-black foot. The same glow (same place, cone and colour),
 * at `power` for this section's pushed exposure (EXPOSURE.dark 2.9 against the bridge's 1.5), opens with the iris on
 * the dark and goes as the banks strike on "else". No motion of its own
 */
const Q_PITCH = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdqpitch') !== '0',
  k: Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('sdqpitch')) || 1,
  pos: new THREE.Vector3(0, 80, 0),
  dir: new THREE.Vector3(0, -1, 0),
  angle: 0.55,
  soft: 0.7,
  power: 3,
  range: 400,
  color: '#9FB6E8',
  out: 0.5,
};
/** the night sky's glow over the rim while the floods are off (A's pose sky) */
const DARK_SKY = 1.0;
/** the dark shot zooms in by this fraction as the quarter of cards rise */
const DARK_ZOOM = 0.5;
/**
 * D (the dark), sweep 7's tenth pass: the west stand three-quarter from the north end of the east stand (square-on, its
 * WE'D RATHER LIVE under every bank was the film's flattest frame, a poster): the camera's place in the east stand
 * (`from`: u, v, lift m over the seats; u 0.155 ≈ 16° off square-on from the north-east, the mirror of the bridge's
 * robot wide from the south-east), its aim on the west stand (`aim`: u, v), the lens per aspect (`fov`, `fovP`, before
 * DARK_ZOOM) and the slow push over the shot (`push`, a fraction of the way to the aim)
 */
const DARK_CAM = { from: { u: 0.155, v: 0.5, lift: 2.2 }, aim: { u: 0.75, v: 0.46 }, fov: 29, fovP: 52, push: 0.05 };
/**
 * D's light while the floods are still on (the bridge's WE'D RATHER LIVE, until the banks die on "If"): the stunt's
 * grade (sd-cards › CARD_GRADE: the red reads red, not a salmon veil of bloom), the exposure of a lit stand (`lit`;
 * EXPOSURE.dark's push made it a flat pink poster), easing to EXPOSURE.dark from `open[0]` to `open[1]` s after "If" as
 * the last banks go (an iris opening on the dark), and the bowl's haze and the beams up (`haze`, `beams`) so each
 * bank's death reads in the air, bank by bank
 */
const DARK_LIT = { lit: 0.95, open: [0.7, 1.3], haze: 1.4, beams: 1.7 };
/** the quarter of the cards go up over this long from "believed" (s), so they hold up a while before the board */
const QUARTER_UP = 0.55;
/** the fraction of the cards held up in the dark */
const QUARTER = 0.25;
/**
 * D, round 4: THE QUARTER YOU CAN COUNT (the wide in the dark, 140.3–143.0; `&sdquarter=0` shows the before). The
 * quarter was a random scatter of the chant's own red and white cards under a dim moon: a speckle with a white smear
 * where the letters are, and no way to see "one in four". Now one card is up in every block of `rows` × `cols` seats
 * (2 × 2 = a quarter), every one of them red (the chant's white comes with everyone else, on "else"), the raised
 * cards take `cards` times the moon's light and the fans between them keep `fans` of theirs, so the grid is the
 * picture. `zoomP`: 9:16's DARK_ZOOM (the stand was a band a third of the phone's height; closer, the grid fills it),
 * and `aimP` m its aim rises as it closes in, so the stand's top stays under the lyric's two rows; 9:16's zoom starts
 * on "If" (16:9's on "believed"), which keeps the picture's speed under 25 px a frame.
 * Only this shot: the lone woman's rows (L, P) and the reveal (W) keep the scatter they had
 */
const QUARTER_GRID = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdquarter') !== '0', rows: 2, cols: 2, cards: 1.8, fans: 0.3, zoomP: 0.6, aimP: 7 };
/** from "right" the whole bowl turns white round the bowl over this long (chorus 3 starts from white) */
const WHITE_DUR = 1.6;
/** cuts (s relative to their words) */
const CUT = { board25: 0.5, alone: 1.2, wide: 0.12, board100: 0.42, row: -0.6 };
/**
 * O (the hundred): the score row (CARDS UP [100%] still swinging on its hooks) and the caption under it, three-quarter
 * from the field's north-east, the home angle of every board shot (THE COUNT's in the choruses, v1's questions, the
 * bridge's ONE ASK; b-cam `boardArc`): where on the face the camera aims (board metres, y up from the face's foot),
 * the lens, and the arc per aspect (yaw degrees off square-on, the swing toward it, distance and push in m, how far
 * below the aim), one slow dolly in over the shot. 16:9 holds the score row and the caption in the frame's upper half,
 * the board's empty top rows off the frame's top, the north stand under its foot, where the lyric sits ('low', as in
 * the row after it). 9:16 holds the whole board over the stand. Sweep 7's ninth pass: square-on, the face's three
 * empty rows over CARDS UP 100% (the lyric hung over the clock)
 */
const BOARD100_ARC = {
  land: { y: 1.2, fov: 26, arc: { yaw: 20, swing: 2.5, dist: 44, push: 2, below: 2.5 } },
  port: { y: 6.6, fov: 32, arc: { yaw: 18, swing: 2, dist: 104, push: 3, below: 8 } },
};
/** exposure per shot (the dark shots are pushed: the grain is the dark) */
const EXPOSURE = { dark: 2.9, board: 1.4, alone: 1.45, wide: 1.8, row: 1.08, aisles: 1.6, walk: 0.95 };
/** where the lines sit, per shot: 16:9 'low' on these shots (the rest 'high'); 9:16 'high' on every shot, in the sky
 *  (sweep 7: 9:16 'low' laid "And knew that…" on P's wall of people, "Moms and dads…" on the row's backs and "Would
 *  be marching…" on the marchers, and "And knew that…" went high-low-high-low across L, P, W and O's cuts. 16:9 R
 *  'high' too: 'low' laid "Moms and dads…" across the row's heads and caps, 149.5, and it jumped up at the R → A cut
 *  with "Would be…"; now in the dark over the far stand. No line crosses the O → R cut ("And knew…" has gone by
 *  147.5, "Moms…" arrives 148.04), so O stays 'low': 'high' put "And knew…" on the board's upper rows, 146.95.
 *  16:9 W 'low' too, over the pitch: "And knew…" ran P 'low' → W 'high' → O 'low', jumping at 145.65 and 146.86; it is
 *  'low' from L on now, under her card) */
const LOW_LYRICS = { land: ['L', 'W', 'O', 'K'], port: [] as string[] };
/** the lone woman: her section (band 1, the west stand's middle), row and seat */
const ALONE = { u: 0.858, row: 11, col: 20 };
/**
 * L's camera, in front of her: `dist` m away at the start and the end (it draws back as the others appear), `y` m over her
 * feet, aiming at `aim` m over them; both shapes
 */
const ALONE_CAM = {
  aperture: 0.02,
  land: { dist: [2.25, 3.1], y: 1.5, aim: [1.46, 1.6], fov: 28 },
  port: { dist: [2.55, 3.35], y: 1.55, aim: [1.66, 1.86], fov: 46 },
};
/** L: the light on the crowd behind her in the dark (its cards and its fans) and once the torches are on, which takes from
 *  "that" to `by` s after "everyone" */
const ALONE_CROWD = { cards: [0.05, 0.85], fans: [0.02, 0.35], by: 0.45 };
/** L: the seats left empty: the cast's own, and those under the lens (rows and columns, inclusive) */
const ALONE_SEATS = { cols: [17, 23] as [number, number], front: [4, 10] as [number, number], frontCols: [8, 32] as [number, number] };
/** L's people against the crowd behind them: a plain exposure */
const ALONE_WHO = { gain: 0.85 };
/** the torches round her: how many, how far (sections either side), when the first comes on (s after "that") and how long they take */
const TORCH = { n: 220, secs: 2, after: 0.1, spread: 1.3 };
/**
 * R, the row: one row of the east stand seen from the front, a wall of raised red cards. On each word a card comes down and
 * shows who is behind it: a mom, a dad with his daughter, a police officer, a soldier. The people are June and Felix's
 * company, filmed for this shot as cutouts (docs/numbers.md, "Cutouts"; their places, timing and faces are in
 * show/numbers/shut.hpp). `row` and the seats `cols` they stand in are left empty by the crowd; so are the rows
 * `front` (below them, where the camera floats).
 */
const ROW = { row: 9, cols: [14, 22] as [number, number], front: [3, 8] as [number, number], frontCols: [8, 28] as [number, number] };
/**
 * R's camera: `dist` m in front of the row, `up` m over the row's tread, aimed level, `fov`. `z` is where along the row it
 * stands (m, world; the mom is at 18.18, the soldier at 20.50). 16:9 holds all of them with one slow drift; 9:16 travels
 * from the mom to the soldier at an even walking pace, each one in the middle on their word, eased over `ease` s at the ends
 */
const ROW_CAM = { dist: 3.2, up: 1.52, fov: 29.5, aperture: 0.03, z: [19.27, 19.43], in: 0.12, distP: 3.2, upP: 1.62, fovP: 40, zP: [18.1, 20.54], ease: 0.35 };
/**
 * the backlit shots (the director, round 3): the row (≈148.5–152) and the walk (≈155.5–157.6). The banks of the
 * pylons BEHIND the camera dim to `level` (the row looks west: NE 0 and SE 1 are behind it; the walk heads north:
 * SE 1 and SW 2), the cards take `cards` × the light so the stunt stays the brightest thing, and a warm spot from the
 * far side (`rim`: m ahead of the people, m up, power) rims the people's edges against it
 */
const BACKLIT = {
  // (the walk's rim stands high behind the march: a held card within centimetres of a spot's apex blows to infinity)
  walk: { dim: [0, 3], level: 0.34, cards: 1.6, rim: { ahead: -16, up: 9, power: 420 } },
  // the aisles (sweep 7, as F2's TRACK_LIGHT and the walk's): the lens looks north up the track, so the two south
  // pylons behind it (SE 1, SW 2) dim and the north ones light the river of people from ahead: rimmed, the shadows
  // laid back toward the lens; the bowl's haze and the beams up (`haze`, `beams`) so the north pylons' beams read;
  // the concrete drier (`wet`: the north pylons' sheen on the apron below the lens was a white smear)
  aisles: { dim: [1, 2], level: 0.12, cards: 1.6, haze: 1.5, beams: 1.8, wet: 0.1 },
};
/** R's people against the stand behind them: a plain exposure */
const ROW_WHO = { gain: 1 };
/** the march: the east stand's band-0 aisles, how many marchers, when the first set off (off screen) */
const MARCH_U: [number, number] = [0.12, 0.38];
const MARCH_N = 2200;
/**
 * the aisles shot (sweep 7: it was a plain high wide looking south, evenly lit): a crane over the track at the south
 * end of the east straight (u0, d m from the wall; −: toward the field), coming down from y[0] to y[1] m over the
 * shot (one min-jerk move), looking NORTH up the track (to u1, aimD, aimY) the way the march goes and the walk then
 * walks: the rivers pour down the aisles on the right and flow away up the track toward the scoreboard, backlit by the
 * north pylons (BACKLIT.aisles, the walk's light), every marcher's shadow laid back toward the lens
 */
const AISLES_CAM = { u0: 0.33, u1: 0.23, d: -10, y: [12.5, 8.5], aimD: -5, aimY: 0.5, fov: 38, fovP: 50 };
const MARCH_T0 = 96;
/**
 * K, the walk: the march comes toward the lens, which walks backwards ahead of it. Mom and the officer are in front with an
 * empty place between them; behind it the dad carries his daughter on his shoulders. On "you" the mom holds out her hand and
 * the girl waves: that place is yours. The people are cutouts (show/numbers/shut.hpp, `Marchers`; their places
 * are written there too). `s0` is how far along the track (m) the front of the march has come by "right", `speed` its pace.
 * `dist`: how far ahead of them the lens is at the start and the end (it lets them come nearer); `y` its height, `aim` the
 * height it looks at in the front row; both shapes
 */
const WALK = {
  lane: 3.2, s0: 30, speed: MARCH.speed, bob: 0.008, aperture: 0.016,
  land: { dist: [3.25, 2.75], y: 1.5, aim: 1.5, fov: 38 },
  port: { dist: [3.6, 3.15], y: 1.5, aim: 1.72, fov: 53 },
};
/** where K's people walk: [m to the lens's right of the empty place, m behind the front row], for their shadows on the track */
const WALK_CAST: [number, number][] = [[-0.52, 0], [0.52, 0.04], [0.04, 1.3], [-1.46, 0.25], [1.46, 0.3], [-1.74, 2.0], [1.7, 1.95]];
/** the instanced marchers are cleared from this circle round the front row (m) */
const WALK_CLEAR = 4.6;
/** the walk's shutter (fraction of a frame) */
const WALK_SHUTTER = 0.2;
/** K's people against the march behind them: a plain exposure */
const WALK_WHO = { gain: 1 };

// ---------------------------------------------------------------- state
/** a reusable seat frame */
const TF = seatFrame(0);
let st: Stadium;
let cards: CardSection;
let board: Scoreboard;
let T: DTimes;
let chant: Picture;
let live: Uint8Array;
let westSeat: Uint8Array;
let alone!: Cutout;
let aloneSeat = 0;
/** the seats of L that the crowd leaves empty */
let aloneSeats: number[] = [];
let torches: SdTorches;
let torchSeats: number[] = [];
let torchOn: number[] = [];
let row!: Cutout;
/** the seats of R that the crowd leaves empty: the cast's own, and those under the camera */
let rowSeats: number[] = [];
let march: March;
let walk!: Cutout;
/** their shadows on the track */
let walkShadows: SdShadows;
let moon: THREE.DirectionalLight;
let walkRim: THREE.SpotLight;
/** the card program (built once: the shared card section recomputes when the array changes) */
let LAYERS: Layer[] = [];
/** L's: every card red, none of them turning */
const LAYERS_RED: Layer[] = [];
/** D's layers and thresholds with the grid (QUARTER_GRID) */
let LAYERS_GRID: Layer[] = [];
let gridThr: Float32Array;
/** every seat's chant ink (the west stand's picture, red elsewhere), and the dark: only the raised quarter's */
let fullInks: Uint8Array;
let quarterInks: Uint8Array;
/** the far stand's regions for this aspect */
let V: WestRegions;

type ShotId = 'D' | 'C' | 'L' | 'W' | 'O' | 'R' | 'A' | 'K';
function shotAt(t: number) {
  const cuts: [ShotId, number][] = [
    ['D', -1e9],
    ['C', T.quarter + CUT.board25],
    ['L', T.quarter + CUT.alone],
    ['W', T.else + CUT.wide],
    ['O', T.too + CUT.board100],
    ['R', T.moms + CUT.row],
    ['A', T.would],
    ['K', T.right],
  ];
  let k = 0;
  for (let i = 0; i < cuts.length; i++) if (t >= cuts[i][1]) k = i;
  return { id: cuts[k][0], t0: Math.max(T.quarterOn, cuts[k][1]), t1: cuts[k + 1]?.[1] ?? T.chorus3On };
}

/** every bank dies on "If" (one after another) and strikes again from "else" */
function banks(t: number) {
  return (p: number, b: number): BankState => {
    const k = p * BANKS + b;
    const tOn = T.else + k * STRIKE_STEP;
    if (t >= tOn) return bankOn(t, tOn);
    return bankOff(t, T.if + k * KILL_STEP);
  };
}

/** D: 0 while the floods are on, 1 once the iris has opened on the dark (DARK_LIT.open, s after "If") */
function darkOpen(t: number) {
  return smooth(seg(t, T.if + DARK_LIT.open[0], T.if + DARK_LIT.open[1]));
}

/** how many cards are up (fraction, ramped): all (the bridge's) → none on "If" → a quarter → all */
function upRamp(t: number, grid = false) {
  if (t < T.believed) return cards.holdersUp(0, T.if, DOWN_DUR, 1);
  // D's grid: the one seat in each block goes up (QUARTER_GRID); every card is down when the thresholds change
  if (t < T.else) return cards.holdersUp(QUARTER, T.believed, QUARTER_UP, 0, grid ? gridThr : undefined);
  return cards.holdersUp(1, T.else, REVEAL_UP.on ? REVEAL_UP.dur : Math.max(0.3, T.too - T.else), QUARTER);
}
function standRamp(t: number) {
  if (t < T.else) return cards.standing(0, T.if, 0.8, 0.35);
  return cards.standing(1, T.else, Math.max(0.4, T.too - T.else + 0.2), 0);
}

/**
 * The card program. A card that's down lies face-up on its holder's lap showing its ink, so in the dark the seats
 * that stay down are given the dark (black) side: only the quarter held up shows SHUT IT DOWN! (B's holdersUp picks
 * the raised seats by hs(i, 71) < fraction, the same test as here). On "else" everyone's card takes the chant.
 */
function layers(quarter: Uint8Array = quarterInks): Layer[] {
  return [
    // the bridge's last picture, still up as the quarter starts
    { t0: T.quarterOn - 5, fn: (i) => live[i], flip: { kind: 'cut' }, clean: true },
    // in the dark, as the cards come down: the chant only on the cards of the quarter that will go up
    { t0: T.if + 0.3, fn: (i) => quarter[i], flip: { kind: 'cut' }, clean: true },
    // "else": every card takes the chant as it rises
    { t0: T.else - 0.05, fn: (i) => fullInks[i], flip: { kind: 'cut' }, clean: true },
    // the drum build: every card in the bowl turns to its white side, a wave round the bowl (chorus 3 flips it red)
    { t0: T.right, ink: INK.white, flip: { kind: 'round', from: 0.25, dur: WHITE_DUR, both: true } },
  ];
}

/**
 * the lone woman's section: band 1 of the west stand, just north of the chant's letters, so the rows behind her hold
 * up the chant's red (her POV is a wall of red cards in torchlight, not the letters' white)
 */
function westMid() {
  const B = BOWL.bands[1];
  let best = B.first;
  let bd = 1e9;
  for (let s = 0; s < B.sections; s++) {
    const d = Math.abs(SECTIONS[B.first + s].uMid - ALONE.u);
    if (d < bd) {
      bd = d;
      best = B.first + s;
    }
  }
  return best;
}
/** a square-on view that fits board slots side by side in the 16:9 frame (as Scoreboard.view does one slot) */
function rowView(b: Scoreboard, slots: ('nameL' | 'numL' | 'nameR' | 'numR')[], fov: number) {
  const S = slots.map((k) => BOARD.slots[k]);
  const x0 = Math.min(...S.map((s) => s.x - s.w / 2)),
    x1 = Math.max(...S.map((s) => s.x + s.w / 2));
  const cx = (x0 + x1) / 2,
    cy = S[S.length - 1].y,
    w = x1 - x0 + 1.5,
    h = Math.max(...S.map((s) => s.h)) + 1.5;
  const t = Math.tan((fov * Math.PI) / 360);
  const d = Math.max(h / 2 / t, w / 2 / (t * (16 / 9))) / 0.85;
  return { pos: b.world(cx, cy, d), target: b.world(cx, cy, 0), fov };
}
/** 0 to 1 over `d` s at an even pace, getting up to speed and slowing down over `e` s */
function evenly(t: number, d: number, e: number) {
  const x = Math.max(0, Math.min(d, t));
  return (x < e ? (x * x) / (2 * e) : x > d - e ? d - e - ((d - x) * (d - x)) / (2 * e) : x - e / 2) / (d - e);
}
function eastMid() {
  const B = BOWL.bands[1];
  let best = B.first;
  let bd = 1e9;
  for (let s = 0; s < B.sections; s++) {
    const d = Math.abs(SECTIONS[B.first + s].uMid - 0.25);
    if (d < bd) {
      bd = d;
      best = B.first + s;
    }
  }
  return best;
}

const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    const lap = (what: string) => void (performance.now() - t0, what);
    T = dTimes(ctx);
    const { cin } = ctx;
    const env = cin.envMap;
    // the people first: their sculpts load (in workers, from the baked cache) while the rest is built
    preloadSdPeople([['nurse', 3], ['kid', 1]]);
    st = await Stadium.get(cin);
    lap('stadium');
    cards = CardSection.shared(cin);
    V = westRegions(cin.portrait);
    chant = chantPicture(cards, V);
    live = liveInks(cards, cin.portrait);
    lap('cards + pictures');
    westSeat = new Uint8Array(SEATS.count);
    const wm = cards.regionMap(V.WEST);
    for (let k = 0; k < wm.idx.length; k++) westSeat[wm.idx[k]] = 1;
    fullInks = new Uint8Array(SEATS.count).fill(INK.red);
    for (let k = 0; k < wm.idx.length; k++) {
      const c = chant.at(wm.px[k], wm.py[k]);
      if (c !== CLEAR) fullInks[wm.idx[k]] = c;
    }
    quarterInks = new Uint8Array(SEATS.count);
    for (let i = 0; i < SEATS.count; i++) quarterInks[i] = hs(i, 71) < QUARTER ? fullInks[i] : INK.black;
    LAYERS = layers();
    // the grid: one seat up in every block (its threshold under QUARTER, in a hashed order so they rise like people,
    // not like a blind), red; the rest down and black
    gridThr = new Float32Array(SEATS.count);
    const gridInks = new Uint8Array(SEATS.count);
    for (let i = 0; i < SEATS.count; i++) {
      const inGrid = SEATS.row[i] % QUARTER_GRID.rows === 0 && SEATS.col[i] % QUARTER_GRID.cols === 0;
      gridThr[i] = inGrid ? hs(i, 71) * QUARTER : QUARTER + hs(i, 71) * (1 - QUARTER);
      gridInks[i] = inGrid ? INK.red : INK.black;
    }
    LAYERS_GRID = layers(gridInks);
    // the board: CARDS UP 25% on "quarter", 100% on "too"; the caption on "everyone"
    board = new Scoreboard({ id: 'shut/quarter', env });
    await board.ready();
    ctx.group.add(board.group);
    const [upName, q25] = SHARED.quarter.believe.split(': ');
    const q100 = SHARED.quarter.all.split(': ')[1];
    board.set('nameL', upName);
    board.hang('numL', q25, T.quarter);
    board.hang('numL', q100, T.too);
    board.drop('cap', SHARED.quarter.knew, T.everyone2 + 0.6, { lines: 1 });
    // the lone woman
    const ws = westMid();
    aloneSeat = seatIndex(ws, ALONE.row, ALONE.col);
    for (let c = ALONE_SEATS.cols[0]; c <= ALONE_SEATS.cols[1]; c++) aloneSeats.push(seatIndex(ws, ALONE.row, c));
    for (let r = ALONE_SEATS.front[0]; r <= ALONE_SEATS.front[1]; r++) for (let c = ALONE_SEATS.frontCols[0]; c <= ALONE_SEATS.frontCols[1]; c++) aloneSeats.push(seatIndex(ws, r, c));
    alone = new Cutout('shut-alone');
    ctx.group.add(alone.mesh);
    // the torches round her (seats of nearby sections, in an order spreading out from her)
    const cand: { i: number; d: number }[] = [];
    const me = seatFrame(aloneSeat).pos.clone();
    for (let sec = ws - TORCH.secs; sec <= ws + TORCH.secs; sec++)
      for (let r = 1; r <= 25; r++)
        for (let c = 1; c <= 40; c++) {
          const i = seatIndex(sec, r, c);
          if (aloneSeats.includes(i) || hash(i * 0.913) > 0.12) continue;
          cand.push({ i, d: me.distanceTo(new THREE.Vector3(SEATS.pos[i * 3], SEATS.pos[i * 3 + 1], SEATS.pos[i * 3 + 2])) });
        }
    cand.sort((a, b) => a.d + hash(a.i) * 6 - (b.d + hash(b.i) * 6));
    torchSeats = cand.slice(0, TORCH.n).map((c) => c.i);
    torchOn = torchSeats.map((_, k) => T.that + TORCH.after + (k / TORCH.n) * TORCH.spread + hash(k * 3.3) * 0.15);
    torches = new SdTorches(torchSeats.length, env);
    ctx.group.add(torches.group);
    // the row in the east stand
    const es = eastMid();
    row = new Cutout('shut-row');
    ctx.group.add(row.mesh);
    for (let c = ROW.cols[0]; c <= ROW.cols[1]; c++) rowSeats.push(seatIndex(es, ROW.row, c));
    for (let r = ROW.front[0]; r <= ROW.front[1]; r++) for (let c = ROW.frontCols[0]; c <= ROW.frontCols[1]; c++) rowSeats.push(seatIndex(es, r, c));
    // the moon on the people (A's shared light carries it to the cards and the concrete)
    moon = new THREE.DirectionalLight(new THREE.Color(MOON.color), MOON.people);
    moon.position.copy(MOON.pos);
    moon.target.position.set(0, 0, 0);
    ctx.group.add(moon, moon.target);
    // the backlights: in the row and the walk the brightest light is BEHIND the people (the far stand's floods, the
    // bright cards), so they read as warm rim-lit shapes framing the stunt; a warm spot from the far side for each
    walkRim = new THREE.SpotLight(new THREE.Color(SD.floodWarm), 0, 50, 0.55, 0.8, 1.4);
    ctx.group.add(walkRim, walkRim.target);
    // the march
    march = new March({ uFrom: MARCH_U[0], uTo: MARCH_U[1], n: MARCH_N, t0: MARCH_T0, env });
    ctx.group.add(march.crowd.group);
    walk = new Cutout('shut-walk');
    ctx.group.add(walk.mesh);
    walkShadows = new SdShadows(WALK_CAST.length);
    ctx.group.add(walkShadows.mesh);
    lap('built');
    lap('people ready');
  },

  async prepare({ cin }, t) {
    const { id } = shotAt(t);
    if (id === 'L') await alone.load(cin, t);
    if (id === 'R') await row.load(cin, t);
    if (id === 'K') await walk.load(cin, t);
  },

  update(ctx, sub) {
    const { cin } = ctx;
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const portrait = cin.portrait;
    const u = (t - s.t0) / Math.max(0.01, s.t1 - s.t0);
    st.attach(ctx.group);
    cards.attach(ctx.group);
    let near = 0.2;
    let exposure = 1.5;
    const aF = seatFrame(aloneSeat);
    // K: the front of the march, and which way it goes
    const frontS = WALK.s0 + (t - T.right) * WALK.speed;
    const front = trackPoint(frontS, WALK.lane);
    const ahead = new THREE.Vector3(Math.sin(front.yaw ?? 0), 0, Math.cos(front.yaw ?? 0));
    switch (s.id) {
      case 'D': {
        const v = VIEWS.opposite({ u: DARK_CAM.aim.u, v: DARK_CAM.aim.v, portrait, fov: portrait ? DARK_CAM.fovP : DARK_CAM.fov, from: DARK_CAM.from });
        const pos = v.pos.clone().lerp(v.target, smooth(u) * DARK_CAM.push);
        // as the quarter rise, the lens closes in on the letters (a longer focal length, the far stand fuller)
        const gridP = portrait && QUARTER_GRID.on;
        // (9:16's longer zoom starts on "If", as the banks die, so it is no faster on screen than 16:9's)
        const zk = smooth(seg(t, gridP ? T.if : T.believed, T.quarter + CUT.board25));
        const fov = v.fov * (1 - (gridP ? QUARTER_GRID.zoomP : DARK_ZOOM) * zk);
        const target = gridP ? v.target.clone().setY(v.target.y + QUARTER_GRID.aimP * zk) : v.target;
        cin.shot(pos, target, { fov, focus: pos.distanceTo(v.target), aperture: 0 });
        // lit, then the iris opens on the dark (DARK_LIT): a log blend, so the eye reads it as one even change
        exposure = DARK_LIT.lit * Math.pow(EXPOSURE.dark / DARK_LIT.lit, darkOpen(t));
        break;
      }
      case 'C': {
        // 16:9 frames the label and the plate together (sweep 9: on the plate alone CARDS UP: was cropped to a stray P
        // at the frame's left edge); 9:16's narrow frame keeps the plate
        const v = portrait ? board.view('numL', portrait, 26) : rowView(board, ['nameL', 'numL'], 26);
        const pos = v.pos.clone().lerp(v.target, smooth(u) * 0.06);
        cin.shot(pos, v.target, { fov: v.fov, focus: pos.distanceTo(v.target), aperture: 0 });
        exposure = EXPOSURE.board;
        break;
      }
      case 'O': {
        // three-quarter from the field's north-east with one slow dolly in (BOARD100_ARC), the north stand under it
        const B = portrait ? BOARD100_ARC.port : BOARD100_ARC.land;
        const a = boardArc(board, { x: 0, y: B.y }, B.arc, smooth(u));
        cin.shot(a.pos, a.target, { fov: B.fov, focus: a.dist, aperture: 0 });
        exposure = EXPOSURE.board;
        break;
      }
      case 'L': {
        // close on her in the dark; the lens draws back as the others appear (held still otherwise)
        const A = portrait ? ALONE_CAM.port : ALONE_CAM.land;
        const k = minJerk(u);
        const dist = A.dist[0] + (A.dist[1] - A.dist[0]) * k;
        const at = (up: number) => aF.foot.clone().setY(aF.foot.y + up);
        cin.shot(at(A.y).addScaledVector(aF.facing, dist), at(A.aim[0] + (A.aim[1] - A.aim[0]) * k), { fov: A.fov, focus: dist, aperture: ALONE_CAM.aperture });
        exposure = EXPOSURE.alone;
        near = 0.05;
        break;
      }
      case 'W': {
        const v = VIEWS.opposite({ u: 0.75, portrait, fov: REVEAL.on ? (portrait ? REVEAL.fovP : REVEAL.fov) : portrait ? 50 : 30 });
        const pos = v.pos.clone().lerp(v.target, 0.04 - smooth(u) * 0.04);
        // portrait: read SHUT IT / DOWN! left to right as it fills
        const target = portrait ? westAim(0.75, 0.5) : v.target;
        cin.shot(pos, target, { fov: v.fov, focus: pos.distanceTo(target), aperture: 0 });
        exposure = EXPOSURE.wide;
        break;
      }
      case 'R': {
        const f = seatFrame(seatIndex(eastMid(), ROW.row, ROW.cols[0]));
        const [z0, z1] = portrait ? ROW_CAM.zP : ROW_CAM.z;
        const z = z0 + (z1 - z0) * (portrait ? evenly(t - s.t0, s.t1 - s.t0, ROW_CAM.ease) : minJerk(u));
        const p = f.foot.clone().setZ(z).setY(f.foot.y + (portrait ? ROW_CAM.upP : ROW_CAM.up));
        const dist = portrait ? ROW_CAM.distP : ROW_CAM.dist - ROW_CAM.in * minJerk(u);
        cin.shot(p.clone().addScaledVector(f.facing, dist), p, { fov: portrait ? ROW_CAM.fovP : ROW_CAM.fov, focus: dist, aperture: ROW_CAM.aperture });
        exposure = EXPOSURE.row;
        near = 0.05;
        break;
      }
      case 'A': {
        // a crane coming down over the track at the south of the east straight, looking north up it: every aisle a
        // river of people coming down through the gates and away up the track into the light (AISLES_CAM)
        const a = pathPoint(AISLES_CAM.u0, AISLES_CAM.d);
        const b = pathPoint(AISLES_CAM.u1, AISLES_CAM.aimD);
        const pos = new THREE.Vector3(a.x, AISLES_CAM.y[0] + (AISLES_CAM.y[1] - AISLES_CAM.y[0]) * minJerk(u), a.z);
        const target = new THREE.Vector3(b.x, AISLES_CAM.aimY, b.z);
        cin.shot(pos, target, { fov: portrait ? AISLES_CAM.fovP : AISLES_CAM.fov, focus: pos.distanceTo(target), aperture: 0 });
        exposure = EXPOSURE.aisles;
        near = 0.5;
        break;
      }
      case 'K': {
        // the march comes on and the lens walks backwards ahead of it, a little slower; a faint step bob, no handheld noise
        const W = portrait ? WALK.port : WALK.land;
        const dist = W.dist[0] + (W.dist[1] - W.dist[0]) * smooth(u);
        const bob = Math.sin((frontS / 0.72) * Math.PI) * WALK.bob;
        cin.shot(front.clone().addScaledVector(ahead, dist).setY(W.y + bob), front.clone().setY(W.aim + bob), { fov: W.fov, focus: dist, aperture: WALK.aperture });
        exposure = EXPOSURE.walk;
        near = 0.05;
        break;
      }
    }
    const dark = smooth(seg(t, T.if, T.if + 0.8)) * (1 - smooth(seg(t, T.else, T.else + 1.2)));
    // backlit shots: the banks behind the camera dim, the cards take a boost so the stunt stays bright
    const back = s.id === 'K' ? BACKLIT.walk : s.id === 'A' ? BACKLIT.aisles : null;
    const bk = banks(t);
    const bankFn = back ? (p: number, b: number): BankState => {
      const v = bk(p, b);
      if (!back.dim.includes(p)) return v;
      return typeof v === 'number' ? v * back.level : { ...v, level: v.level * back.level };
    } : bk;
    // D: the haze and the beams up while the floods are on (DARK_LIT), back to the bowl's own as the iris opens
    const litD = s.id === 'D' ? 1 - darkOpen(t) : 0;
    const hz = s.id === 'A' ? BACKLIT.aisles : s.id === 'D' ? { haze: 1 + (DARK_LIT.haze - 1) * litD, beams: DARK_LIT.beams, wet: undefined } : null;
    st.pose(cin, t, { banks: bankFn, near, sky: 1 + (DARK_SKY - 1) * dark, haze: hz?.haze, beams: hz?.beams, wet: hz?.wet });
    walkRim.intensity = 0;
    // no moonlight in the backlit shots (it fills the backs from the east)
    moon.intensity = back ? 0 : MOON.people;
    if (s.id === 'K') {
      walkRim.position.copy(front).addScaledVector(ahead, BACKLIT.walk.rim.ahead).setY(BACKLIT.walk.rim.up);
      walkRim.target.position.copy(front).setY(1.3);
      walkRim.intensity = BACKLIT.walk.rim.power;
    }
    cin.grade.exposure = exposure;
    // D while lit: the stunt's grade, blended back to the film's as the iris opens on the dark
    if (litD > 0) {
      const g = cin.grade;
      for (const k of ['bloom', 'halation', 'saturation', 'contrast'] as const) g[k] += (CARD_GRADE[k] - g[k]) * litD;
    }
    // ---- the torches round the lone woman (the phones held up over her neighbours' heads)
    const TL: { pos: THREE.Vector3; intensity: number }[] = [];
    const camPos = cin.camera.position;
    const lit: { pos: THREE.Vector3; on: number; d: number }[] = [];
    torches.update((k, m) => {
      const i = torchSeats[k];
      const f = seatFrame(i, TF);
      const on = smooth(seg(t, torchOn[k], torchOn[k] + 0.12)) * (1 - smooth(seg(t, T.too + 1.2, T.too + 2.4)));
      const raise = smooth(seg(t, torchOn[k] - 0.3, torchOn[k] - 0.02));
      if (raise <= 0.001 || s.id === 'R' || s.id === 'A' || s.id === 'K') {
        m.visible = false;
        return;
      }
      const side = hash(i * 1.7) < 0.5 ? 1 : -1;
      m.x = f.cardSeated.x + f.right.x * 0.18 * side;
      m.z = f.cardSeated.z + f.right.z * 0.18 * side;
      m.y = f.cardSeated.y + 0.12 + raise * 0.5;
      m.yaw = SEATS.yaw[i];
      m.pitch = 0.25;
      m.on = on;
      if (on > 0.05) lit.push({ pos: new THREE.Vector3(m.x, m.y, m.z), on, d: (m.x - camPos.x) ** 2 + (m.z - camPos.z) ** 2 });
    });
    lit.sort((a, b) => a.d - b.d);
    for (const l of lit.slice(0, 24)) TL.push({ pos: l.pos, intensity: 0.9 * l.on });
    const qp = Q_PITCH.on ? darkOpen(t) * (1 - smooth(seg(t, T.else, T.else + Q_PITCH.out))) : 0;
    const torchLights = lit.slice(0, 10).map((l) => ({ pos: l.pos, color: new THREE.Color(SD.torch), power: 0.6 * l.on, range: 6 }));
    setExtraLights([
      { pos: MOON.pos, color: MOON.color, power: MOON.power, range: MOON.range },
      ...torchLights,
      // (the pitch's glow after every torch slot, so the torches keep their slots: Q_PITCH)
      ...(qp > 0 ? [...Array(10 - torchLights.length).fill({ pos: MOON.pos, color: MOON.color, power: 0, range: 1 }), { pos: Q_PITCH.pos, dir: Q_PITCH.dir, angle: Q_PITCH.angle, penumbra: Q_PITCH.soft, color: Q_PITCH.color, power: Q_PITCH.power * Q_PITCH.k * qp, range: Q_PITCH.range }] : []),
    ]);
    // ---- the cards
    const missing = s.id === 'R' ? rowSeats : s.id === 'L' ? aloneSeats : [];
    // L: everybody behind her has a card up; the torches show it
    const found = s.id === 'L' ? smooth(seg(t, T.that, T.everyone2 + ALONE_CROWD.by)) : 0;
    const crowd = (k: number[]) => k[0] + (k[1] - k[0]) * found;
    // D's grid (QUARTER_GRID): its light comes in as the iris opens on the dark
    const grid = s.id === 'D' && QUARTER_GRID.on;
    const gk = grid ? darkOpen(t) : 0;
    cards.update(cin, sub, {
      base: INK.red,
      layers: s.id === 'L' ? LAYERS_RED : grid ? LAYERS_GRID : LAYERS,
      up: s.id === 'L' ? cards.holdersUp(1, T.if, DOWN_DUR, 1) : upRamp(sub.frameT, grid),
      stand: s.id === 'L' ? cards.standing(0, T.if, 0.8, 0) : standRamp(sub.frameT),
      missing,
      lights: { torches: s.id === 'L' ? TL.map((l) => ({ ...l, intensity: l.intensity * found })) : TL, level: back ? back.cards : s.id === 'L' ? crowd(ALONE_CROWD.cards) : s.id === 'W' && REVEAL.on ? 1 + (REVEAL.cards - 1) * smooth(seg(t, T.else, T.too)) : 1 + (QUARTER_GRID.cards - 1) * gk, fans: s.id === 'L' ? crowd(ALONE_CROWD.fans) : 1 + (QUARTER_GRID.fans / QUARTER_GRID.cards - 1) * gk },
    });
    board.update(t, { floods: st.flood, windows: [1, 1] });
    // ---- the lone woman and her neighbours (cutouts)
    alone.place(cin, { on: s.id === 'L', gain: ALONE_WHO.gain });
    // ---- the row's people (cutouts)
    row.place(cin, { on: s.id === 'R', gain: ROW_WHO.gain });
    // ---- the march and the walkers round the lens
    const walking = s.id === 'A' || s.id === 'K';
    march.update(t, { visible: walking, hide: s.id === 'K' ? { at: front, r: WALK_CLEAR } : undefined });
    walk.place(cin, { on: s.id === 'K', gain: WALK_WHO.gain });
    WALK_CAST.forEach(([side, back], k) => {
      const p = front.clone().addScaledVector(ahead, -back).add(new THREE.Vector3(ahead.z * side, 0, -ahead.x * side));
      if (s.id === 'K') walkShadows.set(k, p.x, 0, p.z, front.yaw ?? 0);
      else walkShadows.hide(k);
    });
    walkShadows.commit();
    void PYLON_COUNT;
    void TRACK;
  },

  // the walk's camera moves (its steps) and its rim light edges every walker: a shorter shutter keeps the edges
  // from stepping into ghost outlines
  shutter: (ctx, t) => (T && shotAt(t).id === 'K' ? WALK_SHUTTER : 0.5),

  lyrics(ctx, t) {
    const low = ctx.cin.portrait ? LOW_LYRICS.port : LOW_LYRICS.land;
    return { ...RALLY, place: low.includes(shotAt(t).id) ? 'low' : 'high' };
  },
};

export default section;
