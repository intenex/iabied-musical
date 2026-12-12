import * as THREE from 'three';
import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { SHARED } from '../copy.ts';
import { SD } from '../palette.ts';
import { Stadium, VIEWS, SEATS, SECTIONS, BOWL, seatIndex, seatFrame, bowlPoint, pathPoint, bankOff, bankOn, setExtraLights, PYLON_COUNT, BANKS, type BankState } from '../../../heroes/sd-stadium.ts';
import { CardSection, INK, CLEAR, CARD_GRADE, hs, type Picture, type Layer } from '../../../heroes/sd-cards.ts';
import { Scoreboard, BOARD } from '../../../heroes/sd-board.ts';
import { SdPerson, SdShadows, SdTorches, TRACK, trackPoint, preloadSdPeople, type SdRole } from '../../../heroes/sd-people.ts';
import { smooth, seg, hash } from '../../../kit/anim.ts';
import { minJerk, curve } from '../../../kit/motion.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { chantPicture, liveInks, westAim, westRegions, type WestRegions } from './d-pics.ts';
import { March, MARCH } from './d-march.ts';
import { HOLD_ALLOW } from './d-time.ts';
import { contactCheck } from '../../../kit/contact.ts';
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
 *   L  alone     ALONE → "everyone"    behind one woman in the dark west stand, her card up; the rows below her
 *                                      mostly down; she looks left and right and can't see anyone else's picture; on
 *                                      "knew" phone torches come on round her, one by one; on "that" she turns round
 *   P  pov       "everyone" → WIDE     her eyes: the rows behind her holding their cards up, lit by their torches
 *                                      (they see each other); on "else" the floodlights clank back on over them
 *   W  wide      WIDE → BOARD100       the west stand as the banks strike on one by one and everyone else stands and
 *                                      lifts their card: on "too" the picture is solid
 *   O  hundred   BOARD100 → ROW        the scoreboard three-quarter from the field (BOARD100_ARC): CARDS UP [100%]
 *                                      swinging on its hooks, AND EVERYONE CAN SEE EVERYONE ELSE'S; the lyric low
 *   R  row       ROW → "Would"         behind one row of the east stand, against the far stand's light, one slow
 *                                      track along it (16:9 holds all four): each one acts on their word: a mum,
 *                                      a dad (a child on his shoulders), a police officer, a
 *                                      soldier, all the same card up
 *   A  aisles    "Would" → "right"     from the south-west pylon: people stream down every aisle of the east stand,
 *                                      out through the front wall and round the track, cards up
 *   K  walk      "right" → end         walking with them on the track at shoulder height; on "you" a stranger
 *                                      falls in step beside the lens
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
const EXPOSURE = { dark: 2.9, board: 1.4, alone: 3.6, pov: 1.45, wide: 1.8, row: 1.3, aisles: 1.6, walk: 0.95 };
/** where the lines sit, per shot: 16:9 'low' on these shots (the rest 'high'); 9:16 'high' on every shot, in the sky
 *  (sweep 7: 9:16 'low' laid "And knew that…" on P's wall of people, "Moms and dads…" on the row's backs and "Would
 *  be marching…" on the marchers, and "And knew that…" went high-low-high-low across L, P, W and O's cuts. 16:9 R
 *  'high' too: 'low' laid "Moms and dads…" across the row's heads and caps, 149.5, and it jumped up at the R → A cut
 *  with "Would be…"; now in the dark over the far stand. No line crosses the O → R cut ("And knew…" has gone by
 *  147.5, "Moms…" arrives 148.04), so O stays 'low': 'high' put "And knew…" on the board's upper rows, 146.95.
 *  16:9 W 'low' too, over the pitch: "And knew…" ran P 'low' → W 'high' → O 'low', jumping at 145.65 and 146.86; it still
 *  jumps at L → P, 144.85: L's 'low' is on the heads in front of her and P's sky has the board's corner) */
const LOW_LYRICS = { land: ['P', 'W', 'O', 'K'], port: [] as string[] };
/** the lone woman: her section (band 1, the west stand's middle), row and seat */
const ALONE = { u: 0.858, row: 11, col: 20 };
/** the camera behind her (m back, m to her left, m above the seat pan) */
const ALONE_CAM = { back: 1.35, side: 0.36, up: 1.12 };
/** L: the light left on the fans round her */
const ALONE_NEAR_LEVEL = 0.2;
/** P (her eyes on "everyone"): the look up the rows behind her rises this far (m at 9 m) over the shot, eased in and
 *  out so it starts and rests on its cuts (round 3, the camera probe: a linear tilt crossed both cuts at 4 px a frame) */
const POV_TILT = 0.5;
/** P: the look up the rows (m up at 9 m back) and the lens: the rows fill the frame (sweep 8: at 4.6 m the top half was the
 *  balcony's underside and the board's foot, the rows a strip at the foot); `down` rows behind her with their cards on
 *  their laps, if any (0: a near fan's head has no face; the rows' cards hide theirs) */
const POV_CAM = { up: 2.1, upP: 3.5, fov: 36, fovP: 46, downRows: 0, downCols: 0, chest: [6, 2] as [number, number] };
/** her glance to her left (s after the shot's cut, s long, radians of turn), held, then back as she turns round */
const GLANCE = { at: 0.1, dur: 0.38, amt: 0.3 };
/** the torches round her: how many, how far (sections either side, rows), when they come on (s after "knew") */
const TORCH = { n: 220, secs: 2, spread: 1.7 };
/** the row: east stand band 1, this row, starting at this seat; the cast in seat order */
const ROW = { row: 9, col: 14 };
const ROW_CAST: [SdRole, number][] = [
  ['fan', 21],
  ['mom', 0],
  ['dad', 0],
  ['fan', 22],
  ['cop', 0],
  ['soldier', 0],
  ['fan', 23],
  ['fan', 24],
];
/** which cast member is centred on which word (index into ROW_CAST) */
const ROW_BEATS = { moms: 1, dads: 2, cops: 4, soldiers: 5 };
/**
 * the row's camera: how far behind the row (m), how high over the row's tread, the lens, and ONE slow min-jerk track
 * along the row over the whole shot, from cast index to cast index (`land`: 16:9 holds all four heroes in one frame
 * and drifts under a seat; `port`: 9:16, narrower, travels from the mum to the soldier, each one near the middle on
 * their word). It was a stop-start step per word (0.42 s each, 100+ px a frame), the polish pass
 */
const ROW_CAM = { back: 2.3, up: 2.0, aimUp: 2.0, fov: 40, fovP: 56, land: [2.6, 3.4], port: [1.25, 4.75] };
/** the dad's head turned (rad, toward his left) as he looks round and up at his daughter: from behind, her body
 *  on his shoulders hid his head straight on and he read as headless (sweep 7); always a little, more on his word */
const DAD_TURN = { rest: 0.35, beat: 0.35 };
/**
 * the row stands a little looser than its seats (sweep 7, the collision probe): at the seats' 0.48 m pitch the
 * jackets crossed, the dad's elbows (his hands round his daughter's shins) went into both neighbours and the mum's
 * arm, reaching back to the baby, into the fan beside her. Each one stands `spread` × the pitch further from the
 * row's middle per place (the seat beyond each end is left empty: those two have gone to march, `rowPlace`) and
 * `back[k]` m behind the seat's line (− in front), staggered so neighbours' raised elbows pass one in front of the
 * other instead of through each other: the mum back (her baby with her), the dad forward (his chest clear of the
 * baby). The camera's track follows the same places (all but the dad's room: `rowLine`), so each one is still
 * centred on their word. Sweep 7's sixth pass: ±0.08 m left the raised elbows of neighbours 4-6 cm into each other as the shot opened (fan22/cop, cop/soldier,
 * fan21/mum and her card); ±0.13 passes them clear. Sweep 7's eighth pass: the dad (a child on his shoulders, his
 * elbows out round her shins) gets `room` m more each side (everyone beyond him steps that much further out), and
 * the places behind the line stand 0.2 back: at 0.13 and no room his left forearm lay 6 cm into fan22's raised elbow
 * for the whole shot and the mum's raised arm 4 cm into his right; the room alone took 1 cm off (the elbows overlap in
 * depth, not side by side), the deeper stagger clears them (and the cop/soldier and fan23/fan24 grazes)
 */
const ROW_PLACE = { spread: 0.26, back: [-0.13, 0.2, -0.14, 0.2, -0.13, 0.2, -0.13, 0.2], room: 0.08 };
/** the row's dad (his index in ROW_CAST): the one given `ROW_PLACE.room` */
const ROW_DAD = ROW_CAST.findIndex(([role]) => role === 'dad');
/** how high the row holds its cards (1 = in front of the face: arms bent, the stunt's hold) */
const ROW_CARD = 0.97;
/**
 * the backlit shots (the director, round 3): the row (≈148.5–152) and the walk (≈155.5–157.6). The banks of the
 * pylons BEHIND the camera dim to `level` (the row looks west: NE 0 and SE 1 are behind it; the walk heads north:
 * SE 1 and SW 2), the cards take `cards` × the light so the stunt stays the brightest thing, and a warm spot from the
 * far side (`rim`: m ahead of the people, m up, power) rims the people's edges against it
 */
const BACKLIT = {
  row: { dim: [0, 1], level: 0.12, cards: 3.4, rim: { ahead: 8, up: 3.5, power: 260 } },
  // (the walk's rim stands high over the march: a held card within centimetres of a spot's apex blows to infinity)
  walk: { dim: [1, 2], level: 0.08, cards: 2.4, rim: { ahead: 16, up: 9, power: 1500 } },
  // the aisles (sweep 7, as F2's TRACK_LIGHT and the walk's): the lens looks north up the track, so the two south
  // pylons behind it (SE 1, SW 2) dim and the north ones light the river of people from ahead: rimmed, the shadows
  // laid back toward the lens; the bowl's haze and the beams up (`haze`, `beams`) so the north pylons' beams read;
  // the concrete drier (`wet`: the north pylons' sheen on the apron below the lens was a white smear)
  aisles: { dim: [1, 2], level: 0.12, cards: 1.6, haze: 1.5, beams: 1.8, wet: 0.1 },
};
/** how long the mum's turn to the baby and the dad's look up at his daughter hold after their word (s) */
const ROW_BEAT_HOLD = 0.9;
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
/** the walking camera: lane, shoulder height, how far it has come by "right" (m along the track), its pace */
/** (a small aperture: 8 lens samples step a far, rim-lit edge into ghost outlines) */
/** `aim`/`aimP`: the aim's height over the lens 10 m ahead (m; 16:9 / 9:16). Sweep 7: 9:16 at -0.15 brought the
 *  stranger's raised card and glove up under the right end of the line in the sky (157.4: his fingertips on YOU);
 *  aimed ~6 degrees higher his card's top sits under the line */
const WALK = { lane: 3.2, y: 1.55, s0: 30, speed: MARCH.speed, fov: 40, fovP: 58, aperture: 0.007, bob: 0.008, aim: -0.15, aimP: 0.85 };
/** the people round the walking lens: [role, variant, side (m, + = left), ahead (m)] (fan 33 walks off frame just
 *  right of the lens, behind the stranger's path in from the right) */
const WALKERS: [SdRole, number, number, number][] = [
  ['fan', 31, 0.6, 1.3],
  ['nurse', 1, -0.55, 2.3],
  ['farmer', 0, 1.25, 3.3],
  ['fan', 33, -1.5, 0.3],
  ['student', 1, 0.15, 4.4],
  ['grandma', 1, -0.5, 5.4],
  ['fan', 35, 1.9, 2.0],
  ['cook', 0, -1.9, 3.6],
  ['teacher', 1, 1.0, 6.1],
  ['fan', 37, -2.4, 5.6],
];
/** the instanced marchers are cleared from this circle round the lens (the sculpted walkers fill it) */
const WALK_CLEAR = 6.4;
/** the walk's shutter (fraction of a frame) */
const WALK_SHUTTER = 0.2;
/** how high the walkers hold their cards (1 face … 1.5 overhead; each walker ±0.12 round it). Sweep 7: 1.2 held
 *  every card just in front of the face, so from behind the head hid it and the walkers read as raised empty hands
 *  (hands up, no card); overhead, every card shows over its walker's head between the hands that hold it */
const WALK_CARD = 1.42;
/** the stranger's card height (as WALK_CARD) */
const STRANGER_CARD = 1.45;
/** each walker's card height varies this much round WALK_CARD (±; at 0.12 the lowest still hid behind its head) */
const WALK_CARD_SPREAD = 0.05;
/**
 * the stranger who falls in step on "you" (the hi-vis builder): walking with the march just ahead of the lens, he
 * angles in from off the frame's right edge to beside it, one min-jerk drift of `dur` s ending `after` s past "you",
 * turning in a little as he comes (`turnIn` rad, settled by the end). Per aspect, [side m (- = right of the lens),
 * ahead m] at the start and the end. (He used to come from 2 m behind the lens at 0.62 m to its side: his arm and
 * shoulder swept a third of the frame in 2-3 frames, round 3's review-b; now nothing passes near the lens)
 */
const STRANGER = {
  role: 'builder' as SdRole,
  variant: 2,
  land: { from: [-1.8, 1.45], to: [-0.8, 1.25] },
  port: { from: [-1.35, 1.6], to: [-0.55, 1.4] },
  dur: 2.0,
  after: 0.2,
  turnIn: 0.3,
};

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
let alone: SdPerson;
let aloneSeat = 0;
const povDown: number[] = [];
let torches: SdTorches;
let torchSeats: number[] = [];
let torchOn: number[] = [];
let row: { p: SdPerson; seat: number }[] = [];
/** the seats behind the row the tracking camera passes through (left empty while it does) */
let behindRow: number[] = [];
/** the seats behind her where the camera stands in her shot (left empty in that shot only) */
let behindHer: number[] = [];
let march: March;
let walkers: SdPerson[] = [];
let stranger: SdPerson;
/** the walkers' and the stranger's shadows on the track (sweep 7: the sculpted walkers had none; the marchers round them do) */
let walkShadows: SdShadows;
let moon: THREE.DirectionalLight;
let rowRim: THREE.SpotLight;
let walkRim: THREE.SpotLight;
/** the card program (built once: the shared card section recomputes when the array changes) */
let LAYERS: Layer[] = [];
/** D's layers and thresholds with the grid (QUARTER_GRID) */
let LAYERS_GRID: Layer[] = [];
let gridThr: Float32Array;
/** every seat's chant ink (the west stand's picture, red elsewhere), and the dark: only the raised quarter's */
let fullInks: Uint8Array;
let quarterInks: Uint8Array;
/** the far stand's regions for this aspect */
let V: WestRegions;

type ShotId = 'D' | 'C' | 'L' | 'P' | 'W' | 'O' | 'R' | 'A' | 'K';
function shotAt(t: number) {
  const cuts: [ShotId, number][] = [
    ['D', -1e9],
    ['C', T.quarter + CUT.board25],
    ['L', T.quarter + CUT.alone],
    ['P', T.everyone2],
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
/** where row member k stands, as an offset from their seat (m, world): ROW_PLACE's spread and the dad's room, and its step back (`back`) */
function rowPlace(k: number, withBack: boolean) {
  const v = rowLine(k);
  if (withBack) v.addScaledVector(seatFrame(row[k].seat).facing, -(ROW_PLACE.back[k] ?? 0));
  return v;
}
/** the row's line at a (fractional) cast index (m, world, from that index's seat): the spread, and with `room` the
 *  dad's room. The camera's track runs along it without the room: with it, the track gained 16 cm over the same
 *  min-jerk move and 9:16's peak rose to 26.6 px a frame (over the calm ~25); the dad's neighbours stand 8 cm further
 *  out than the track's idea of them, still near the middle on their words */
function rowLine(idx: number, room = true) {
  // along the row in the cast's order (the seats' columns run toward −right)
  const along = seatFrame(row[row.length - 1].seat).pos.sub(seatFrame(row[0].seat).pos).setY(0).normalize();
  return along.multiplyScalar((idx - (row.length - 1) / 2) * ROW_PLACE.spread * 0.48 + (room ? Math.sign(idx - ROW_DAD) * ROW_PLACE.room : 0));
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
    preloadSdPeople([...ROW_CAST, ...WALKERS.map(([r, v]) => [r, v] as [SdRole, number]), [STRANGER.role, STRANGER.variant], ['nurse', 3], ['kid', 1]]);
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
    for (let r = ALONE.row + 1; r <= ALONE.row + 3; r++) for (let c = ALONE.col - 2; c <= ALONE.col + 2; c++) behindHer.push(seatIndex(ws, r, c));
    for (let r = ALONE.row + 1; r <= ALONE.row + POV_CAM.downRows; r++) for (let c = ALONE.col - POV_CAM.downCols; c <= ALONE.col + POV_CAM.downCols; c++) povDown.push(seatIndex(ws, r, c));
    alone = new SdPerson('nurse', { env, variant: 3, seat: [ws, ALONE.row, ALONE.col], card: { front: SD.cardRed, back: SD.cardWhite }, torchLight: false });
    ctx.group.add(alone.group);
    // the torches round her (seats of nearby sections, in an order spreading out from her)
    const cand: { i: number; d: number }[] = [];
    const me = seatFrame(aloneSeat).pos.clone();
    for (let sec = ws - TORCH.secs; sec <= ws + TORCH.secs; sec++)
      for (let r = 1; r <= 25; r++)
        for (let c = 1; c <= 40; c++) {
          const i = seatIndex(sec, r, c);
          if (i === aloneSeat || hash(i * 0.913) > 0.12) continue;
          cand.push({ i, d: me.distanceTo(new THREE.Vector3(SEATS.pos[i * 3], SEATS.pos[i * 3 + 1], SEATS.pos[i * 3 + 2])) });
        }
    cand.sort((a, b) => a.d + hash(a.i) * 6 - (b.d + hash(b.i) * 6));
    torchSeats = cand.slice(0, TORCH.n).map((c) => c.i);
    torchOn = torchSeats.map((_, k) => T.knew + (k / TORCH.n) * TORCH.spread + hash(k * 3.3) * 0.15);
    torches = new SdTorches(torchSeats.length, env);
    ctx.group.add(torches.group);
    // the row in the east stand
    const es = eastMid();
    row = ROW_CAST.map(([role, variant], k) => {
      const col = ROW.col + k;
      const p = new SdPerson(role, { env, variant, seat: [es, ROW.row, col], card: { front: SD.cardRed, back: SD.cardWhite } });
      ctx.group.add(p.group);
      return { p, seat: seatIndex(es, ROW.row, col) };
    });
    for (let r = ROW.row + 1; r <= ROW.row + 3; r++) for (let c = ROW.col - 3; c <= ROW.col + ROW_CAST.length + 2; c++) behindRow.push(seatIndex(es, r, c));
    // the seat beyond each end of the row is empty (ROW_PLACE: the row stands wider than its seats)
    behindRow.push(seatIndex(es, ROW.row, ROW.col - 1), seatIndex(es, ROW.row, ROW.col + ROW_CAST.length));
    // the moon on the people (A's shared light carries it to the cards and the concrete)
    moon = new THREE.DirectionalLight(new THREE.Color(MOON.color), MOON.people);
    moon.position.copy(MOON.pos);
    moon.target.position.set(0, 0, 0);
    ctx.group.add(moon, moon.target);
    // the backlights: in the row and the walk the brightest light is BEHIND the people (the far stand's floods, the
    // bright cards), so they read as warm rim-lit shapes framing the stunt; a warm spot from the far side for each
    rowRim = new THREE.SpotLight(new THREE.Color(SD.floodWarm), 0, 40, 0.6, 0.8, 1.4);
    walkRim = new THREE.SpotLight(new THREE.Color(SD.floodWarm), 0, 50, 0.55, 0.8, 1.4);
    ctx.group.add(rowRim, rowRim.target, walkRim, walkRim.target);
    // the march
    march = new March({ uFrom: MARCH_U[0], uTo: MARCH_U[1], n: MARCH_N, t0: MARCH_T0, env });
    ctx.group.add(march.crowd.group);
    walkers = WALKERS.map(([role, variant]) => {
      const p = new SdPerson(role, { env, variant, seat: null, card: { front: SD.cardRed, back: SD.cardWhite } });
      ctx.group.add(p.group);
      return p;
    });
    stranger = new SdPerson(STRANGER.role, { env, variant: STRANGER.variant, seat: null, card: { front: SD.cardRed, back: SD.cardWhite } });
    ctx.group.add(stranger.group);
    walkShadows = new SdShadows(WALKERS.length + 1);
    ctx.group.add(walkShadows.mesh);
    lap('built');
    await Promise.all([alone.ready, ...row.map((r) => r.p.ready), ...walkers.map((w) => w.ready), stranger.ready]);
    lap('people ready');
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
    // the walking camera's place on the track (and the marchers it clears round itself)
    const camS = WALK.s0 + (t - T.right) * WALK.speed;
    const camP = trackPoint(camS, WALK.lane);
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
        // behind and above her right shoulder, down the dark stand toward the field
        const pos = aF.pos.clone().addScaledVector(aF.facing, -ALONE_CAM.back).addScaledVector(aF.right, -ALONE_CAM.side).add(new THREE.Vector3(0, ALONE_CAM.up, 0));
        const target = aF.pos.clone().addScaledVector(aF.facing, 30).addScaledVector(aF.right, 2.5).add(new THREE.Vector3(0, -2.5, 0));
        // (held still behind her: no handheld noise)
        cin.shot(pos, target, { fov: portrait ? 52 : 36, focus: ALONE_CAM.back + 0.1, aperture: 0.025 });
        exposure = EXPOSURE.alone;
        near = 0.04;
        break;
      }
      case 'P': {
        // her eyes, turned round: up the stand behind her at the rows holding their cards up
        const eye = aF.eye.clone().addScaledVector(aF.facing, 0.05).add(new THREE.Vector3(0, 0.5, 0));
        const target = eye.clone().addScaledVector(aF.facing, -9).add(new THREE.Vector3(0, (portrait ? POV_CAM.upP : POV_CAM.up) + smooth(u) * POV_TILT, 0));
        // (her eyes, steady: no handheld noise; the slow tilt up the rows is the only move)
        cin.shot(eye, target, { fov: portrait ? POV_CAM.fovP : POV_CAM.fov, focus: 4, aperture: 0.015 });
        exposure = EXPOSURE.pov * (1 - 0.45 * smooth(seg(t, T.else, T.else + 0.5)));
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
        // behind the row, against the far stand's light: one slow track along it (ROW_CAM)
        const span = portrait ? ROW_CAM.port : ROW_CAM.land;
        const idx = span[0] + (span[1] - span[0]) * minJerk(u);
        const i0 = Math.max(0, Math.min(row.length - 2, Math.floor(idx)));
        const a = seatFrame(row[i0].seat);
        const b = seatFrame(row[i0 + 1].seat);
        const p = a.pos.clone().lerp(b.pos, Math.max(0, Math.min(1, idx - i0))).add(rowLine(idx, false));
        const tread = SEATS.tread[row[i0].seat];
        const pos = p.clone().addScaledVector(a.facing, -ROW_CAM.back).setY(tread + ROW_CAM.up);
        const target = p.clone().addScaledVector(a.facing, 12).setY(tread + ROW_CAM.aimUp);
        cin.shot(pos, target, { fov: portrait ? ROW_CAM.fovP : ROW_CAM.fov, focus: ROW_CAM.back + 0.2, aperture: 0.02 });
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
        // walking with them: the lens at shoulder height on the track, the march ahead and the east stand beside
        const fwd = new THREE.Vector3(Math.sin(camP.yaw ?? 0), 0, Math.cos(camP.yaw ?? 0));
        // a steadicam walking with them: a faint step bob (WALK.bob m), no handheld noise
        const bob = Math.sin(((camS / 0.72) * Math.PI) / 1) * WALK.bob;
        const pos = camP.clone().setY(WALK.y + bob);
        const target = pos.clone().addScaledVector(fwd, 10).add(new THREE.Vector3(0, portrait ? WALK.aimP : WALK.aim, 0)).addScaledVector(new THREE.Vector3(fwd.z, 0, -fwd.x), -1.2);
        cin.shot(pos, target, { fov: portrait ? WALK.fovP : WALK.fov, focus: 2.4, aperture: WALK.aperture });
        exposure = EXPOSURE.walk;
        near = 0.05;
        break;
      }
    }
    const dark = smooth(seg(t, T.if, T.if + 0.8)) * (1 - smooth(seg(t, T.else, T.else + 1.2)));
    // backlit shots: the banks behind the camera dim, the cards take a boost so the stunt stays bright
    const back = s.id === 'R' ? BACKLIT.row : s.id === 'K' ? BACKLIT.walk : s.id === 'A' ? BACKLIT.aisles : null;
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
    rowRim.intensity = 0;
    walkRim.intensity = 0;
    // no moonlight in the backlit shots (it fills the backs from the east)
    moon.intensity = back ? 0 : MOON.people;
    if (s.id === 'R') {
      const f0 = seatFrame(row[0].seat);
      const f1 = seatFrame(row[row.length - 1].seat);
      const mid = f0.pos.clone().lerp(f1.pos, 0.5);
      rowRim.position.copy(mid).addScaledVector(f0.facing, BACKLIT.row.rim.ahead).add(new THREE.Vector3(0, BACKLIT.row.rim.up, 0));
      rowRim.target.position.copy(mid).add(new THREE.Vector3(0, 1.0, 0));
      rowRim.intensity = BACKLIT.row.rim.power;
    } else if (s.id === 'K') {
      const fwdK = new THREE.Vector3(Math.sin(camP.yaw ?? 0), 0, Math.cos(camP.yaw ?? 0));
      walkRim.position.copy(camP).addScaledVector(fwdK, BACKLIT.walk.rim.ahead).add(new THREE.Vector3(0, BACKLIT.walk.rim.up, 0));
      walkRim.target.position.copy(camP).addScaledVector(fwdK, 2.5).add(new THREE.Vector3(0, 1.3, 0));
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
      const raise = smooth(seg(t, torchOn[k] - 0.5, torchOn[k] - 0.05));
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
    const missing = [aloneSeat, ...row.map((r) => r.seat), ...(s.id === 'R' ? behindRow : []), ...(s.id === 'L' || s.id === 'P' ? behindHer : [])];
    // D's grid (QUARTER_GRID): its light comes in as the iris opens on the dark
    const grid = s.id === 'D' && QUARTER_GRID.on;
    const gk = grid ? darkOpen(t) : 0;
    cards.update(cin, sub, {
      base: INK.red,
      layers: grid ? LAYERS_GRID : LAYERS,
      up: upRamp(sub.frameT, grid),
      stand: standRamp(sub.frameT),
      missing,
      down: s.id === 'P' ? povDown : undefined,
      chestNear: s.id === 'P' ? POV_CAM.chest : undefined,
      // L: the neighbours close by are dark shapes (sweep 8: at her shot's exposure they were big bright eggs that hid her)
      lights: { torches: s.id === 'L' ? [] : TL, level: back ? back.cards : s.id === 'L' ? ALONE_NEAR_LEVEL : s.id === 'W' && REVEAL.on ? 1 + (REVEAL.cards - 1) * smooth(seg(t, T.else, T.too)) : 1 + (QUARTER_GRID.cards - 1) * gk, fans: 1 + (QUARTER_GRID.fans / QUARTER_GRID.cards - 1) * gk },
    });
    board.update(t, { floods: st.flood, windows: [1, 1] });
    // ---- the lone woman: up with the quarter; one glance to her left (eased, held: GLANCE) and back; turns round on
    // "that" (it was a sine, left-right-left like a metronome, the polish pass)
    const g0 = T.quarter + CUT.alone;
    const look = curve(t, [{ t: g0 + GLANCE.at, v: 0 }, { t: g0 + GLANCE.at + GLANCE.dur, v: GLANCE.amt, d: 0 }, { t: T.that - 0.05, v: GLANCE.amt * 0.6, d: 0 }, { t: T.that + 0.35, v: 0 }]);
    const turnK = smooth(seg(t, T.that, T.everyone2 + 0.2));
    alone.update(t, {
      seat: aloneSeat,
      sit: 1 - smooth(seg(t, T.else, T.else + 0.8)),
      card: t < T.believed ? 0.05 : 0.05 + 0.95 * smooth(seg(t, T.believed + 0.2, T.believed + 0.8)),
      turn: look * (1 - turnK) - turnK * 1.5,
      nod: -0.1 * turnK,
      frameT: sub.frameT,
      visible: s.id === 'L' || s.id === 'D',
    });
    if (s.id === 'L') contactCheck('quarter/alone', t, () => alone.spheres(), () => [alone.cardBox()], { allow: HOLD_ALLOW });
    // ---- the row: standing, cards up, a little life
    // on her word the mum turns her head (in profile); on his, the
    // dad (his hands round his daughter's shins) looks up at her as she waves her card
    const beat = (w: number) => smooth(seg(t, w - 0.35, w + 0.1)) * (1 - smooth(seg(t, w + ROW_BEAT_HOLD, w + ROW_BEAT_HOLD + 0.5)));
    row.forEach((r, k) => {
      const role = ROW_CAST[k][0];
      const mom = role === 'mom' ? beat(T.moms) : 0;
      const dad = role === 'dad' ? beat(T.dads) : 0;
      r.p.update(t, {
        seat: r.seat,
        pos: rowPlace(k, true),
        sit: 0,
        card: ROW_CARD + 0.05 * Math.sin(t * 1.3 + k),
        cardOn: role !== 'dad',
        baby: mom,
        turn: -0.5 * mom + (role === 'dad' ? DAD_TURN.rest + DAD_TURN.beat * dad : 0),
        nod: -0.22 * dad,
        sway: Math.sin(t * 0.8 + k * 1.7) * 0.05,
        child: { card: 1.45 + 0.08 * Math.sin(t * 5.2) * dad, laugh: dad },
        frameT: sub.frameT,
        visible: s.id === 'R',
      });
      if (s.id === 'R' && role !== 'dad') contactCheck(`quarter/row/${role}${k}`, t, () => r.p.spheres(), () => [r.p.cardBox()], { allow: HOLD_ALLOW });
    });
    // ---- the march and the walkers round the lens
    const walking = s.id === 'A' || s.id === 'K';
    march.update(t, { visible: walking, hide: s.id === 'K' ? { at: camP.clone().addScaledVector(new THREE.Vector3(Math.sin(camP.yaw ?? 0), 0, Math.cos(camP.yaw ?? 0)), 2.5), r: WALK_CLEAR } : undefined });
    const fwd = new THREE.Vector3(Math.sin(camP.yaw ?? 0), 0, Math.cos(camP.yaw ?? 0));
    const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    walkers.forEach((w, k) => {
      const [, , side, ahead] = WALKERS[k];
      const drift = Math.sin(t * 0.7 + k * 2.1) * 0.15;
      const p = camP.clone().addScaledVector(left, side + drift * 0.3).addScaledVector(fwd, ahead + drift);
      p.y = 0;
      const stepS = camS + ahead + k * 0.37;
      w.update(t, { pos: p, yaw: camP.yaw ?? 0, walk: stepS / 0.72, card: WALK_CARD + WALK_CARD_SPREAD * Math.sin(k * 2.7), frameT: sub.frameT, visible: s.id === 'K' });
      if (s.id === 'K') walkShadows.set(k, p.x, 0, p.z, camP.yaw ?? 0);
      else walkShadows.hide(k);
    });
    const SP = portrait ? STRANGER.port : STRANGER.land;
    const sU = seg(t, T.you4 + STRANGER.after - STRANGER.dur, T.you4 + STRANGER.after);
    const sIn = minJerk(sU);
    const sSide = SP.from[0] + (SP.to[0] - SP.from[0]) * sIn;
    const sAhead = SP.from[1] + (SP.to[1] - SP.from[1]) * sIn;
    const sp = camP.clone().addScaledVector(left, sSide).addScaledVector(fwd, sAhead);
    sp.y = 0;
    const sYaw = (camP.yaw ?? 0) + STRANGER.turnIn * Math.sin(Math.PI * sIn);
    stranger.update(t, { pos: sp, yaw: sYaw, walk: (camS + sAhead) / 0.72, card: STRANGER_CARD, look: pos2(camP, fwd, left), lookAmt: 0.35 * sIn, frameT: sub.frameT, visible: s.id === 'K' });
    if (s.id === 'K') walkShadows.set(WALKERS.length, sp.x, 0, sp.z, sYaw);
    else walkShadows.hide(WALKERS.length);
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

/** a point just ahead of the lens (where the stranger glances) */
function pos2(camP: THREE.Vector3, fwd: THREE.Vector3, left: THREE.Vector3) {
  return camP.clone().addScaledVector(fwd, 1.2).addScaledVector(left, 0.2).setY(WALK.y);
}

export default section;
