import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, spring, hit, shake, lerp, clamp01 } from '../../../kit/anim.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { buildWorld, POOL_U, TOOTH_U, type World } from './v2-world.ts';
import { buildBalance, type Balance } from './v2-balance.ts';
import { buildRiver, type River } from './v2-river.ts';
import { buildTiles, type Tiles } from './v2-tiles.ts';
import { buildTown, LIGHT_AT, LANE_Z, type Town } from './v2-town.ts';
import { buildHand, type HandSet } from './v2-hand.ts';
import { buildPower, type PowerSet } from './v2-power.ts';
import { SHARED, V2 } from '../copy.ts';

/**
 * VERSE 2 · "HOW? PREDICT AND STEER" (89.26–113.20). The gods' table turns
 * into a bright teaching board and the ape-god explains the trick. Book:
 * Ch. 1, "the history of our species as it actually happened" (beavers are
 * born knowing dams; we learn them), intelligence as PREDICTING and
 * STEERING (the yellow light, the drive to the airport, the one-in-a-zillion
 * nerve patterns), and generality ("That is our special power").
 *
 *  balance   "It ain't the size, it's the wiring, it's the way that it's made"
 *            inside the human brain's wiring (C's push lands here), pulling out to a
 *            brass balance; the whale brain (≈ 8 kg) drops on "size" and wins the
 *            weighing; the plate flips SIZE → DESIGN on "wiring"; the wiring blazes
 *            and the beam swings to the little human brain on "made"
 *  river     "Beaver builds a dam 'cause the genes wrote the trade"
 *    beaver  the beaver lays its stick on "dam"; a brass DNA helix rises out of it on
 *            "genes", unrolls a tape of dam steps, stamped INSTRUCTIONS: BUILT IN on "trade"
 *    human   "Human sees the dam, figures out how it's done": the human piece's dashed
 *            sight line reaches the dam on "dam"; a thought cloud sketches the dam
 *            stroke by stroke; stamped LEARNED · NOT IN THE GENES on "done"
 *    works   "Now we're damming up the rivers, now we're catching the sun": crane down-
 *            river; a concrete arch dam rises on "damming", the reservoir fills, a power
 *            plant and pylons on "rivers", heliostat mirrors turn and beam a brass sun onto
 *            a solar tower on "sun". NO OTHER SPECIES BUILDS THESE
 *  tiles     "Two moves, that's the game: predict and steer": two ivory tiles rise on
 *            "Two", slam face up, PREDICT on "predict", STEER on "steer";
 *            INTELLIGENCE = … + … printed above
 *  town      "Predict: know the yellow light's about to appear": a toy car rolls at a
 *            brass traffic light; its PREDICTION bubble lights yellow on "yellow" while the
 *            real light is green; the real light turns yellow on "appear"
 *  routes    "Steer: find the road to the airport": a cut to the map; dozens of routes
 *            (red ink, dead ends ✗) fan out from "road"; one lights blue to AIRPORT on
 *            "airport"
 *  hand      "…find the nerve for your hand / Zillion wrong twitches, you pick the right
 *            one. Understand?": the driver's hand on the wheel, its nerves lighting wrist to
 *            fingertips on "nerve" (NERVE SIGNALS above the hand); on "Zillion" a cloud of
 *            red-ink ghost hands twitches; they collapse onto the one hand on "right", which
 *            turns the wheel smoothly
 *  power     "THAT'S THE SPECIAL POWER!": the whole board from above; the animals at the
 *            rim each own one lit skill (DAMS, HIVES, ONE MAZE); from the human at the
 *            centre, beams light medallion after medallion (chemistry … driving);
 *            PREDICT + STEER · ACROSS MORE OF THE WORLD THAN ANY OTHER ANIMAL
 *
 * Sets: v2-world (the board, light), v2-balance, v2-river, v2-tiles, v2-town, v2-hand,
 * v2-power; textures and print in v2-paper; the SDF mesher in v2-sdf. Pieces (beaver,
 * human) are builder B's heroes/pieces.ts. Every hit is a word found by lyric text in
 * timesFor(); FB holds the named fallbacks.
 * Words on screen: copy.ts (V2). Edit map: ../EDIT.md (Verse 2 rows).
 */

// ---------------------------------------------------------------- tuning
/** fallback word times (s), used only if a lyric word can't be found in the timing */
const FB = {
  size: 90.54, wiring: 91.16, made: 92.32,
  beaver: 92.76, dam: 93.44, genes: 94.06, wrote: 94.4, trade: 94.84,
  human: 95.34, sees: 95.66, dam2: 95.98, figures: 96.32, done: 97.44,
  now: 97.9, damming: 98.22, rivers: 98.84, catching: 99.48, sun: 100.0,
  two: 100.46, game: 101.44, predict: 101.92, steer: 102.48,
  predict2: 102.86, yellow: 103.66, appear: 104.86,
  steer2: 105.2, road: 105.9, airport: 106.58, nerve: 107.18, hand: 107.82,
  zillion: 108.14, wrong: 108.46, twitches: 108.76, pick: 109.28, right: 109.62, one: 109.96, understand: 110.1,
  thats: 110.98, special: 111.56, power: 112.28,
  /** first word of chorus 2 ("AND"): the verse holds the screen until just before it */
  ch2: 113.32,
};
/** each cut leads its line's first word by (s) */
const CUT_LEAD = 0.06;
/** 9:16: the human shot (over his shoulder, the dam and his thought cloud) rides this much higher (m), so the cloud's
 *  top stays in the tall frame (mv-sweep-3: it was cut by the top edge, 96.0-97.8) */
const HUMAN_UP_P = 0.05;
/** 16:9: the works' lyric (from "Now") sits a little left of centre */
const RIVER_LYRIC_X = 0.44;
/**
 * 16:9, the beaver and the human (sweep 7, window 2): the read-along lay across the beaver and its dam for ~5 s
 * (92.7-97.8). Both lines now sit low in two rows (`w`, a fraction of the frame's width: "Beaver builds a dam 'cause /
 * the genes wrote the trade", "Human sees the dam, / figures out how it's done") at `x`, on the clean board between the
 * dam and the human, their last row's baseline at `place` (a fraction of the frame's height; the kit's 'low' is 0.86),
 * a touch smaller (`scale`), so the beaver's two rows fit the gap between the dam and the human as they pass it.
 * The camera makes room: the close's two keys and the wide's two (the cut on "genes" since window 3) tilt down
 * (`closeDrop` / `wideDrop`: m off the aim's height) and the wide's keys open to `wideFov`, so the beaver and its dam
 * stand above the words; the pan's key on the human keeps part of the tilt (`panDrop`) and the "trade" key leads the
 * pan `panLead` m toward the human, so the dam has slid left of the beaver's line before the human's line pushes it up
 * (it rose across the dam at 94.9-95.5); the human's keys aim `humanSide` m left of him, so he stands right of his own
 * line. The works keep RIVER_LYRIC_X and the kit's width.
 */
const RIVER_LYRIC = { x: 0.61, w: 0.33, place: 0.88, scale: 0.92, closeDrop: 0.065, wideDrop: 0.068, panDrop: 0.05, panLead: 0.04, humanSide: 0.04, wideFov: 34 };
/** 16:9: the lyric's max width (fraction of the frame) in the town, routes and wheel shots. At the house 0.72 the Steer
 *  line wrapped with "hand" alone on its second row; at 0.62 it breaks "...find the nerve / for your hand", and the
 *  Predict and Zillion lines keep their wraps (Predict one row, 1135 of 1190 px; Zillion "...right one. / Understand?") */
const STEER_LYRIC_W = 0.62;
/** the works' caption: type size (px at the frame's scale), height (16:9 px; 9:16 a fraction of the frame), its paper slip */
const WORKS_CAP = { px: 26, pxP: 32, y: 150, yP: 0.2, pad: 14, slip: 'rgba(243,237,224,0.94)' };
/**
 * 16:9 town (sweep 8): the chase's aim drops `drop` (m) and its lens opens to `fov`, so the toy car stands above the
 * read-along (the line lay across the car for the whole shot) and the light stays in frame; the line sits `x`, `place`.
 */
const TOWN_LYRIC = { drop: 0.05, fov: 40, x: 0.47, place: 0.865 };
/**
 * 9:16 town (round 3, second builder): the chase's aim sits this far (m) further toward the bubble's side of the lane, so
 * the car's PREDICTION bubble stands whole inside the frame's left edge (it was cut by it for the whole shot, 102.8-105.2:
 * critic3 defect 12). About 9% of the frame's width. 0 = the old picture.
 */
const TOWN_AIM_P = 0.03;
/**
 * the routes shot (105.14-107.12, round 3 second builder): the Steer line sits high on the bare map paper above the
 * street grid (16:9 / 9:16, fractions of the frame's height), not low across the red streets and the blue route, where its
 * unsung second row was grey on cream under red lines (critic3 defect 6). 'low' / 0.86 = the old places.
 */
const ROUTES_LYRIC = { place: 0.135, placeP: 0.26 };
/** the slate's paper slip slides in this long after the section starts (as the pull-out reveals the bright board) */
const SLIP_IN = 0.55;
/** balance: the push through the brain lasts this long from the section start */
const BAL_PUSH = 1.0;
/** balance: the pull-out settles on the whole balance this long before the whale lands */
const BAL_SETTLE = 0.12;
/** the pull-out's middle key, as a fraction of BAL_PUSH and a distance from the brain: placed so the pull-out is one even move (at 0.75 and 0.7 m it crept, then whipped) */
const BAL_MID = { at: 0.62, d: 0.92 };
/** balance: the whale brain lands this long before "size" (so the thud is on the word) */
const WHALE_LEAD = 0.02;
/** balance: the plate starts flipping this long after "wiring" */
const PLATE_LAG = 0.0;
/** balance: the beam starts its swing to the human this long before "made" */
const MADE_LEAD = 0.1;
/**
 * Look (sweep 10): the grounding on the pale map, where built things stand on the paper. `ao` 0..1 the soft shade in
 * the creases and where a thing meets the paper, `radius` its reach in world units (the houses and the terraces are
 * about 0.1 high), `contact` 0..1 the thin dark line that closes the gap right under a piece (thrown from the board's
 * key light). `shots`: 0 = off, 1 = whole. Off where it muddies the picture: the hand on the wheel (dark creases),
 * the balance, and the beaver's stick dam (the pile goes black); the river shot takes it up over the crane to the works.
 */
const GROUND = { ao: 0.45, radius: 0.05, contact: 0.6, shots: { balance: 0, river: 0, works: 1, tiles: 1, town: 1, routes: 1, hand: 0, power: 1 } };
/**
 * the base grade for the bright board. `film` 0..1 = how much of the film's tone curve (FILM_LOOK in video.ts) this
 * section takes. 0 = the old curve: on the pale paper the film curve lifts the whole map (mean luma 163 -> 175) and
 * pushes the one-frame glint of the "?" cards as they flip up (100.57) past the flash meter's warning (sweep 10's gate).
 */
const GRADE = { exposure: 0.76, bloom: 0.035, halation: 0.03, vignette: 0.45, contrast: 1.15, grain: 0.045, saturation: 1.08, gamma: 0.92, film: 0 };
/**
 * The board's light, per shot (sweep 7: the river, routes and power shots were flat high-key paper). Each design:
 * `dir` the key's direction (towards the light; null = the house KEY_DIR, upper left), `key` its intensity and `keyCol`
 * its colour, `hemi` the sky/paper fill, `rim` the cool Cherenkov rim and `rimFrom` where it comes from (an offset from the
 * set: low and behind, it grazes the silhouettes and leaves the flat paper warm), `pool` the lamp's pool on the
 * board ([x, z] offset from the set, radius, how dark the paper falls outside it 0..1), `tooth` the paper's fibre relief
 * (world height; raking light shows it), `hall` the candle haze low on the hall's walls (0..1).
 * `house` is everything else in verse 2 (balance, tiles, the town's predict shot, the wheel).
 */
const BOARD_LIGHT: Record<'house' | 'river' | 'routes' | 'power', { dir: [number, number, number] | null; key: number; keyCol: [number, number, number]; hemi: number; rim: number; rimFrom: [number, number, number]; pool: [number, number, number, number]; tooth: number; hall: number }> = {
  house: { dir: null, key: 1.9, keyCol: [1.0, 0.95, 0.86], hemi: 0.32, rim: 1.2, rimFrom: [2.5, 3.2, -6], pool: [0, 0, 100, 0], tooth: 0, hall: 0 },
  /** the beaver and the human: a low lamp from the front left (about 28°), so both faces (they face each other) catch
   *  it and their long shadows fall back across the paper in frame; the far board falls off into the candlelit hall */
  river: { dir: [-0.55, 0.47, 0.69], key: 4.2, keyCol: [1.0, 0.83, 0.64], hemi: 0.1, rim: 2.6, rimFrom: [3.0, 1.3, -6], pool: [0.15, 0.55, 1.3, 0.82], tooth: 0.00035, hall: 1 },
  /** routes: a raking key from the front left (about 38°), so the game houses cast shadows across the streets */
  routes: { dir: [-0.7, 0.5, 0.3], key: 3.0, keyCol: [1.0, 0.86, 0.68], hemi: 0.13, rim: 1.6, rimFrom: [3.0, 1.3, -6], pool: [0.25, -0.3, 1.7, 0.8], tooth: 0.00025, hall: 1 },
  /** the special power: a warm lamp over the human at the centre, the ring in its pool, the board's edge in shadow */
  power: { dir: [-0.62, 0.62, 0.36], key: 2.7, keyCol: [1.0, 0.86, 0.68], hemi: 0.13, rim: 1.8, rimFrom: [3.0, 1.3, -6], pool: [0, 0.3, 2.9, 0.78], tooth: 0.0002, hall: 1 },
};
/** routes: where the lens stands over the map (offsets from the town). It was straight down onto a grey grid; it now
 *  looks down at about 58° from the south-east, so the houses stand up and cast shadows (sweep 7) */
/** the light blends from the human's lamp to the house light over the cut to the works (ends this long after "damming") */
const LIGHT_BLEND_WORKS = 0.3;
/** routes: the lens's aperture on the map (0 = all sharp) */
const ROUTES_AP = 0.0022;
const ROUTES_TOP = { p: [0.86, 2.95, 1.26], q: [0.3, 0, -0.5], pP: [0.9, 4.95, 2.0], qP: [0.7, 0, -0.7] };

/** where each set stands on the table */
const AT = {
  balance: new THREE.Vector3(-3.4, 0, 2.6),
  river: new THREE.Vector3(1.2, 0, 1.6),
  tiles: new THREE.Vector3(-1.5, 0, 4.6),
  town: new THREE.Vector3(2.9, 0, -2.5),
  hand: new THREE.Vector3(-2.9, 0, -2.5),
  power: new THREE.Vector3(0, 0, 0),
};
/** the cut to the whole board comes this long after "Understand?" starts */
/** the power shot's slow push, as a fraction of the camera's distance (from further back, so the top medallions stay under the choir's line) */
const POWER_SETTLE = 0.05;
/** hand: the ghosts collapse onto the hand over this long, ending on "right" */
const MERGE_LEAD = 0.25;
/** town: the car's lane positions (x) at the cut and where it stops for the yellow */
const CAR_FROM = -0.95;
const CAR_STOP = -0.17;
/** routes: the camera dives into the car this long before the cut to the hand */
/** routes: the slow push across the shot, as a fraction of the distance to the map */
const ROUTES_PUSH = 0.05;
/** tiles: each tile's slam lasts this long and ends on its word ("predict", "steer") */
const TILE_FALL = 0.16;
/** river: the stick leaves the beaver's arms this long before "dam" (laid in a short low arc onto the crest) */
const STICK_FLIGHT = 0.3;
/** river: before that the beaver shuffles up to its dam over this long (v2-river.ts BEAVER_FROM -> BEAVER_TO) */
const BEAVER_STEP = 0.3;
/** river: each stamp falls for this long and lands on its word ("trade", "done") */
const STAMP_FALL = 0.12;

/** the power shot's header leaves with its shot: from the cut to chorus 2 (Times.end) its place is outside the frame
 *  (a fraction of the frame's height; 16:9 above the top, 9:16 below the foot). lyrics() */
const HDR_CUT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('hdrcut') !== '0';
const HDR_OFF = { l: -0.5, p: 1.6 };

// ---------------------------------------------------------------- timing
interface Times {
  start: number;
  end: number;
  w: Record<keyof typeof FB, number>;
  cut: { river: number; tiles: number; town: number; routes: number; hand: number; power: number };
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
function timesFor(ctx: SectionCtx): Times {
  const c = ctx.clock;
  const sec = c.sec(ctx.id);
  const L = c.linesIn(ctx.id);
  const Lc2 = c.linesIn('ch2');
  /** a word's onset, found by its line's opening words and its own text (nth occurrence) */
  const word = (lineStart: string, text: string, fb: number, nth = 0, lines = L) => {
    const l = lines.find((x) => norm(x.text).startsWith(lineStart));
    if (!l) return fb;
    const hits = l.words.filter((w) => norm(w.text) === text);
    return hits[nth]?.t0 ?? fb;
  };
  const w = {
    size: word('itaint', 'size', FB.size),
    wiring: word('itaint', 'wiring', FB.wiring),
    made: word('itaint', 'made', FB.made),
    beaver: word('beaver', 'beaver', FB.beaver),
    dam: word('beaver', 'dam', FB.dam),
    genes: word('beaver', 'genes', FB.genes),
    wrote: word('beaver', 'wrote', FB.wrote),
    trade: word('beaver', 'trade', FB.trade),
    human: word('human', 'human', FB.human),
    sees: word('human', 'sees', FB.sees),
    dam2: word('human', 'dam', FB.dam2),
    figures: word('human', 'figures', FB.figures),
    done: word('human', 'done', FB.done),
    now: word('nowweredamming', 'now', FB.now),
    damming: word('nowweredamming', 'damming', FB.damming),
    rivers: word('nowweredamming', 'rivers', FB.rivers),
    catching: word('nowweredamming', 'catching', FB.catching),
    sun: word('nowweredamming', 'sun', FB.sun),
    two: word('twomoves', 'two', FB.two),
    game: word('twomoves', 'game', FB.game),
    predict: word('twomoves', 'predict', FB.predict),
    steer: word('twomoves', 'steer', FB.steer),
    predict2: word('predictknow', 'predict', FB.predict2),
    yellow: word('predictknow', 'yellow', FB.yellow),
    appear: word('predictknow', 'appear', FB.appear),
    steer2: word('steerfind', 'steer', FB.steer2),
    road: word('steerfind', 'road', FB.road),
    airport: word('steerfind', 'airport', FB.airport),
    nerve: word('steerfind', 'nerve', FB.nerve),
    hand: word('steerfind', 'hand', FB.hand),
    zillion: word('zillion', 'zillion', FB.zillion),
    wrong: word('zillion', 'wrong', FB.wrong),
    twitches: word('zillion', 'twitches', FB.twitches),
    pick: word('zillion', 'pick', FB.pick),
    right: word('zillion', 'right', FB.right),
    one: word('zillion', 'one', FB.one),
    understand: word('zillion', 'understand', FB.understand),
    thats: word('thatsthespecial', 'thats', FB.thats),
    special: word('thatsthespecial', 'special', FB.special),
    power: word('thatsthespecial', 'power', FB.power),
    ch2: Lc2[0]?.words[0]?.t0 ?? FB.ch2,
  };
  return {
    start: c.T(sec.bar),
    end: w.ch2 - 0.12,
    w,
    cut: {
      river: w.beaver - CUT_LEAD,
      tiles: w.two - CUT_LEAD,
      town: w.predict2 - CUT_LEAD,
      routes: w.steer2 - CUT_LEAD,
      hand: w.nerve - CUT_LEAD,
      power: w.thats,
    },
  };
}
type Shot = 'balance' | 'river' | 'tiles' | 'town' | 'routes' | 'hand' | 'power';
function shotAt(T: Times, t: number): Shot {
  const c = T.cut;
  if (t < c.river) return 'balance';
  if (t < c.tiles) return 'river';
  if (t < c.town) return 'tiles';
  if (t < c.routes) return 'town';
  if (t < c.hand) return 'routes';
  if (t < c.power) return 'hand';
  return 'power';
}

// ---------------------------------------------------------------- the sets
interface Sets {
  world: World;
  balance: Balance;
  river: River;
  tiles: Tiles;
  town: Town;
  hand: HandSet;
  power: PowerSet;
}
let S: Sets | null = null;
let TT: Times | null = null;
/** the output frame's time: shots and the river's phases switch on it (never mid-shutter), so a cut frame never averages two shots */
let FT = 0;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 9:16, the beaver: the pull back (was 1.2) and a sideways shift of its keys (m, world x = screen left in that shot), so
 *  the beaver stood cut by the frame's left edge at 93.6 no longer is (sweep 7) */
const BEAVER_P = { pull: 1.32, shift: -0.015 };
/**
 * 9:16's river camera (sweep 7, fifth pass: it pulled out at ~48 px a frame as the helix rose, and the cut to the human
 * landed mid-pan at ~52): its own keys on each side of two cuts. The beaver: the close on the stick's landing eases
 * between its own two keys and holds; on "genes" (- CUT_LEAD) it CUTS to the wide (the 16:9's "wrote" key: the helix
 * rising, the tape) and drifts to the "trade" key, `drift` of the way, holding into the cut (a pull-out between them
 * ran 31-48 px a frame in the tall frame however long it took). The human: from the cut the over-the-shoulder holds and
 * drifts in to its "done" pose (no pan carried across).
 */
const RIVER_P = { drift: 1.0, wideShift: -0.17, tradeShift: -0.07, tradeWiden: 1.06 };
/** (9:16, sweep 7 window 3: the wide after the cut on "genes" aimed at the dam, so the helix that rises on "genes" stood
 *  cut by the frame's left edge and then left it, and the tape came in from nowhere. The wide's "wrote" key shifts
 *  `wideShift` m along world x (screen right is +x in that shot), so the helix, the beaver and the dam share the frame on
 *  "genes"; its "trade" key shifts only `tradeShift` and opens its lens by `tradeWiden`, so the drift follows the tape
 *  right to its INSTRUCTIONS stamp on "trade" with the helix still in frame) */
/**
 * the works (sweep 7, fifth pass): the crane swung off the human onto the dam in 0.7 s, a whip of 340 px a frame (16:9)
 * and 660 (9:16). Now it CUTS on "Now" straight to the dam pose, `back` times its distance from the dam (a little
 * further out), and pushes in to it as the dam rises on "damming"; then the slow rise to the whole works for "sun".
 */
const WORKS_CUT = { back: 1.06 };
/**
 * 9:16's works (sweep 7, window 3): the push-in leg and then the rise to the whole works peaked at 38 px a frame in the
 * tall frame (the rise had 1.83 s). Now one slow eased move from the cut on "Now" to the wide over the whole shot, `reach`
 * of the way there (the dam rises in the cut's frame; the kick on "damming" stays).
 */
const WORKS_P = { reach: 1.0 };
/** 9:16: pull the camera back along its line of sight (the narrow frame needs more room) and widen a little */
function portraitPull(cam: { p: THREE.Vector3; q: THREE.Vector3; fov: number }, k: number, fovK: number) {
  cam.p = cam.q.clone().add(cam.p.clone().sub(cam.q).multiplyScalar(k));
  cam.fov *= fovK;
  return cam;
}
/** camera keys: Catmull-Rom through positions and targets, time-mapped per segment */
interface Key {
  t: number;
  p: THREE.Vector3;
  q: THREE.Vector3;
  fov: number;
}
function keyCam(keys: Key[], t: number) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const u = clamp01((t - a.t) / Math.max(1e-4, b.t - a.t));
  const p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(n - 1, i + 2)];
  const cr = (v0: THREE.Vector3, v1: THREE.Vector3, v2: THREE.Vector3, v3: THREE.Vector3) => {
    const u2 = u * u, u3 = u2 * u;
    return new THREE.Vector3(
      0.5 * (2 * v1.x + (-v0.x + v2.x) * u + (2 * v0.x - 5 * v1.x + 4 * v2.x - v3.x) * u2 + (-v0.x + 3 * v1.x - 3 * v2.x + v3.x) * u3),
      0.5 * (2 * v1.y + (-v0.y + v2.y) * u + (2 * v0.y - 5 * v1.y + 4 * v2.y - v3.y) * u2 + (-v0.y + 3 * v1.y - 3 * v2.y + v3.y) * u3),
      0.5 * (2 * v1.z + (-v0.z + v2.z) * u + (2 * v0.z - 5 * v1.z + 4 * v2.z - v3.z) * u2 + (-v0.z + 3 * v1.z - 3 * v2.z + v3.z) * u3),
    );
  };
  return { p: cr(p0.p, a.p, b.p, p3.p), q: cr(p0.q, a.q, b.q, p3.q), fov: lerp(a.fov, b.fov, smooth(u)) };
}

// ---------------------------------------------------------------- shot: balance
function poseBalance(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const B = S!.balance;
  const w = T.w;
  const P = ctx.cin.portrait;
  const land = w.size - WHALE_LEAD;
  const fall = 0.42;
  const dropU = seg(t, land - fall, land);
  const whaleDrop = t < land - fall ? 0 : dropU * dropU; // gravity
  const squash = hit(t, land, 0.07) * (t >= land ? 1 : 0);
  // beam: human side down at first; the whale thuds it down; "made" swings it to the human
  const tipW = 0.2;
  const b1 = (tt: number) => (tt < land ? -0.1 : lerp(-0.1, tipW, spring(tt, land, 2.2, 0.32)));
  const madeT = w.made - MADE_LEAD;
  const beam = t < madeT ? b1(t) : lerp(b1(madeT), -0.22, spring(t, madeT, 2.4, 0.3));
  const flip = easeInOutCubic(seg(t, w.wiring + PLATE_LAG, w.wiring + PLATE_LAG + 0.38));
  const lit = 0.25 + 0.75 * smooth(seg(t, w.wiring - 0.05, w.wiring + 0.3)) + 0.6 * hit(t, w.made, 0.35);
  B.root.position.copy(AT.balance);
  B.pose({ t, beam, whaleDrop, squash, flip, lit });
  // the opening (still inside chorus 1's push): the shell thin, the wiring bright; it thickens as we pull out
  B.glass.uniforms.uAlpha.value = lerp(0.42, 1, smooth(seg(t, T.start + 0.25, T.start + BAL_PUSH)));
  // camera: through the brain (continuing chorus 1's push) and out, round to the front
  const H = B.humanCenter.clone().add(AT.balance);
  const O = AT.balance;
  const t0 = T.start;
  const dir = V(0.42, 0.3, 1).normalize();
  const keys: Key[] = [
    { t: t0, p: H.clone().addScaledVector(dir, 0.3), q: H.clone(), fov: 38 },
    { t: t0 + 0.3, p: H.clone().addScaledVector(dir, 0.33), q: H.clone(), fov: 38 },
    { t: t0 + BAL_PUSH * BAL_MID.at, p: H.clone().addScaledVector(dir, BAL_MID.d), q: H.clone().add(V(-0.08, -0.01, 0)), fov: 36 },
    // the camera has settled on the whole balance just before the whale lands, so the tags read on "size"
    { t: land - BAL_SETTLE, p: O.clone().add(V(0.36, 0.8, 1.85)), q: O.clone().add(V(0.0, 0.56, 0)), fov: 33 },
    { t: land + 0.3, p: O.clone().add(V(0.33, 0.8, 1.92)), q: O.clone().add(V(0.0, 0.57, 0)), fov: 33 },
    { t: w.made, p: O.clone().add(V(0.22, 0.8, 2.15)), q: O.clone().add(V(0.0, 0.58, 0)), fov: 32 },
    { t: T.cut.river + 0.2, p: O.clone().add(V(0.16, 0.78, 2.05)), q: O.clone().add(V(0.0, 0.58, 0)), fov: 32 },
  ];
  const cam = keyCam(keys, t);
  if (P) portraitPull(cam, t < t0 + BAL_PUSH ? 1.15 : 1.5, 1.3);
  const sh = shake(t * 9, 0.0025 * (hit(t, land, 0.14) + hit(t, w.made, 0.14)), 3);
  cam.p.add(sh);
  const fov = cam.fov;
  const inside = t < t0 + BAL_PUSH * 0.4;
  // focus: the fibres, then the human brain, the whale as it lands, the whole balance from "wiring"
  const dH = cam.p.distanceTo(H);
  const dW = cam.p.distanceTo(B.whaleCenter.clone().add(AT.balance));
  const dC = cam.p.distanceTo(O.clone().add(V(0.1, 0.62, 0)));
  let focus = dH - 0.1;
  focus = lerp(focus, dW, smooth(seg(t, land - 0.25, land)));
  focus = lerp(focus, dC, smooth(seg(t, w.wiring, w.wiring + 0.4)));
  ctx.cin.shot(cam.p, cam.q, { fov, focus, aperture: inside ? 0.006 : 0.012 });
  B.face(cam.p);
  S!.world.aimKey(O.clone().add(V(0, 0.4, 0)), 1.4, k, n);
  ctx.cin.grade.exposure = GRADE.exposure * (0.75 + 0.25 * smooth(seg(t, t0, t0 + BAL_PUSH * 0.7)));
}

// ---------------------------------------------------------------- shot: the river (beaver, human, works)
type RiverPhase = 'beaver' | 'human' | 'works';
function riverPhase(T: Times, t: number): RiverPhase {
  if (t < T.w.human - CUT_LEAD) return 'beaver';
  if (t < T.w.now - CUT_LEAD) return 'human';
  return 'works';
}
function riverState(T: Times, t: number) {
  const w = T.w;
  const stampP = (at: number) => (t < at - STAMP_FALL ? 0 : t < at ? smooth(seg(t, at - STAMP_FALL, at)) * 0.9 : 1);
  return {
    t,
    stick: seg(t, w.dam - STICK_FLIGHT, w.dam),
    step: smooth(seg(t, w.dam - STICK_FLIGHT - BEAVER_STEP, w.dam - STICK_FLIGHT)),
    nod: hit(t, w.dam - 0.3, 0.25) * (t > w.dam - 0.3 ? 1 : 0) + smooth(seg(t, w.dam - 0.5, w.dam - 0.3)) * (t < w.dam - 0.3 ? 1 : 0),
    helix: easeOutExpo(seg(t, w.dam + 0.05, w.genes)),
    genes: seg(t, w.genes, w.wrote + 0.1),
    tape: easeInOutCubic(seg(t, w.wrote - 0.05, w.trade - 0.1)),
    stamp: stampP(w.trade),
    sees: easeInOutCubic(seg(t, w.sees, w.dam2)),
    card: Math.max(0, Math.min(1.08, spring(t, w.dam2 - 0.12, 2.6, 0.45))),
    sketch: seg(t, w.figures - 0.1, w.done - 0.05),
    learned: stampP(w.done),
    dam: Math.max(0, spring(t, w.damming - 0.12, 2.0, 0.42)),
    water: easeInOutCubic(seg(t, w.rivers - 0.15, w.rivers + 0.55)),
    plant: easeOutExpo(seg(t, w.rivers, w.catching + 0.15)),
    panels: seg(t, w.catching - 0.05, w.sun),
    sun: smooth(seg(t, w.sun - 0.1, w.sun + 0.05)) * (0.55 + 0.45 * hit(t, w.sun, 0.35)),
    power: smooth(seg(t, w.sun, w.sun + 0.35)),
  };
}
function poseRiver(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const R = S!.river;
  const w = T.w;
  const P = ctx.cin.portrait;
  const ph = riverPhase(T, FT);
  const st = riverState(T, t);
  R.root.position.copy(AT.river);
  // (once the works cut in, the beaver's set is gone: from the wide its helix, cloud and little human showed behind the
  // reservoir, a man waist-deep in the water)
  R.pose({ ...st, portrait: P, near: ph !== 'works', works: ph === 'works' || t > w.now - 0.3 });
  const O = AT.river;
  const L = (x: number, y: number, z: number) => O.clone().add(V(x, y, z));
  // beaver → human is one eased pan (Catmull-Rom keys); the works are a separate crane
  const kHumanEnd: Key = { t: w.done, p: L(0.38, 0.37, 1.38), q: L(0.3, 0.32, 0.3), fov: 33 };
  const keys: Key[] = [
    { t: T.cut.river, p: L(0.16, 0.12, 0.72), q: L(-0.06, 0.1, 0.2), fov: 30 },
    { t: w.dam + 0.15, p: L(0.12, 0.15, 0.78), q: L(-0.06, 0.13, 0.2), fov: 30 },
    { t: w.wrote + 0.05, p: L(0.18, 0.36, 1.6), q: L(0.12, 0.29, 0.24), fov: 32 },
    { t: w.trade + 0.25, p: L(0.19, 0.37, 1.52), q: L(0.13, 0.3, 0.24), fov: 32 },
    { t: w.human + 0.4, p: L(0.34, 0.36, 1.5), q: L(0.3, 0.31, 0.3), fov: 33 },
    kHumanEnd,
    { ...kHumanEnd, t: w.now },
  ];
  if (P) {
    // 9:16: over the human's shoulder, so the dam it studies and its thought cloud share the tall frame; the lens rides
    // HUMAN_UP_P higher, so the cloud's top stays in frame (it was cut by the top edge, 96.0-97.8)
    const up = HUMAN_UP_P;
    keys[4] = { t: w.human + 0.4, p: L(1.0, 0.36 + up, 0.75), q: L(0.18, 0.26 + up, 0.14), fov: 36 };
    keys[5] = { t: w.done, p: L(0.98, 0.4 + up, 0.7), q: L(0.22, 0.3 + up, 0.18), fov: 36 };
    keys[6] = { ...keys[5], t: w.now };
  }
  if (!P) {
    // 16:9: the close's and the wide's keys tilt down (RIVER_LYRIC), so the beaver and its dam stand above the
    // low read-along; the wide's keys open a little so the helix's tape stays in frame
    for (let i = 0; i < 4; i++) {
      const d = i < 2 ? RIVER_LYRIC.closeDrop : RIVER_LYRIC.wideDrop;
      keys[i] = { ...keys[i], q: keys[i].q.clone().add(V(0, -d, 0)), fov: i < 2 ? keys[i].fov : RIVER_LYRIC.wideFov };
    }
    keys[3] = { ...keys[3], q: keys[3].q.clone().add(V(RIVER_LYRIC.panLead, 0, 0)) };
    keys[4] = { ...keys[4], q: keys[4].q.clone().add(V(-RIVER_LYRIC.humanSide, -RIVER_LYRIC.panDrop, 0)) };
    for (const i of [5, 6]) keys[i] = { ...keys[i], q: keys[i].q.clone().add(V(-RIVER_LYRIC.humanSide, 0, 0)) };
  }
  if (P) {
    // 9:16: the beaver's keys sit a little further back and to its side (BEAVER_P), so it stands clear of the left edge
    for (let i = 0; i < 4; i++) {
      keys[i] = { ...keys[i], p: keys[i].p.clone().add(V(BEAVER_P.shift, 0, 0)), q: keys[i].q.clone().add(V(BEAVER_P.shift, 0, 0)) };
    }
    keys[2] = { ...keys[2], p: keys[2].p.clone().add(V(RIVER_P.wideShift, 0, 0)), q: keys[2].q.clone().add(V(RIVER_P.wideShift, 0, 0)) };
    keys[3] = { ...keys[3], p: keys[3].p.clone().add(V(RIVER_P.tradeShift, 0, 0)), q: keys[3].q.clone().add(V(RIVER_P.tradeShift, 0, 0)), fov: keys[3].fov * RIVER_P.tradeWiden };
  }
  let cam = keyCam(keys, t);
  // both aspects: the close on the stick's landing eases between its own two keys and holds; on "genes" (- CUT_LEAD)
  // it CUTS to the wide, the "wrote" key (sweep 7, window 3: the 16:9 pull-out between them peaked at 53 px a frame)
  // (the cut switches on the frame's time, never mid-shutter)
  const wideCut = w.genes - CUT_LEAD;
  if (ph === 'beaver' && FT < wideCut) {
    const u = smooth(seg(t, keys[0].t, keys[1].t));
    cam = { p: keys[0].p.clone().lerp(keys[1].p, u), q: keys[0].q.clone().lerp(keys[1].q, u), fov: lerp(keys[0].fov, keys[1].fov, u) };
  } else if (P && ph === 'beaver') {
    const u = smooth(seg(t, wideCut, w.human - CUT_LEAD)) * RIVER_P.drift;
    cam = { p: keys[2].p.clone().lerp(keys[3].p, u), q: keys[2].q.clone().lerp(keys[3].q, u), fov: lerp(keys[2].fov, keys[3].fov, u) };
  } else if (!P && ph !== 'works') {
    // 16:9 after the cut: the wide drifts from the cut into the "trade" key and on into the one eased pan to the human
    // (the pan's path from the "trade" key on is unchanged: its tangent there still comes from the "wrote" key). The
    // drift's clock starts slow and reaches the pan's own pace at the "trade" key, so the pan picks up without a kink.
    const tail = [{ ...keys[2], t: wideCut }, ...keys.slice(3)];
    let te = t;
    if (t > wideCut && t < keys[3].t) {
      const r = Math.min(2, Math.max(1, (keys[3].t - wideCut) / (keys[4].t - keys[3].t)));
      const s = seg(t, wideCut, keys[3].t);
      te = wideCut + ((2 - r) * s + (r - 1) * s * s) * (keys[3].t - wideCut);
    }
    cam = keyCam(tail, te);
  }
  if (P && ph === 'human') {
    const u = smooth(seg(t, w.human - CUT_LEAD, w.done));
    cam = { p: keys[4].p.clone().lerp(keys[5].p, u), q: keys[4].q.clone().lerp(keys[5].q, u), fov: keys[4].fov };
  }
  if (P && ph !== 'works') portraitPull(cam, ph === 'human' ? 1.0 : BEAVER_P.pull, ph === 'human' ? 1.25 : 1.3);
  if (ph === 'works') {
    // the works: a cut on "Now" to the dam, pushing in as it rises ("damming") (WORKS_CUT),
    // then up and back to the whole works for "sun"
    const dam: Key = { t: w.damming + 0.3, p: L(2.6, 0.95, 1.9), q: L(1.75, 0.24, 0.0), fov: 36 };
    const wk: Key[] = [
      { t: w.now - CUT_LEAD, p: dam.q.clone().add(dam.p.clone().sub(dam.q).multiplyScalar(WORKS_CUT.back)), q: dam.q.clone(), fov: 36 },
      dam,
      { t: w.sun + 0.35, p: P ? L(4.2, 2.5, 1.4) : L(4.6, 2.0, 1.0), q: P ? L(2.1, 0.05, -0.05) : L(2.25, 0.02, -0.08), fov: 36 },
    ];
    // two eased legs: the push in to the dam (landing as it rises), then the slow rise to the whole works
    const a = w.now - CUT_LEAD, m = wk[1].t, b = w.sun + 0.35;
    if (!P) cam = keyCam(wk, t < m ? a + (m - a) * easeInOutCubic(seg(t, a, m)) : m + (b - m) * smooth(seg(t, m, b)));
    else {
      // 9:16: one slow eased move from the cut to the works, WORKS_P.reach of the way to the wide (no push-in leg)
      const u = smooth(seg(t, a, b)) * WORKS_P.reach;
      cam = { p: wk[0].p.clone().lerp(wk[2].p, u), q: wk[0].q.clone().lerp(wk[2].q, u), fov: 36 * 1.15 };
    }
  }
  cam.p.add(shake(t * 8, 0.004 * (hit(t, w.dam, 0.15) + hit(t, w.trade, 0.15) + hit(t, w.done, 0.15) + 2 * hit(t, w.damming, 0.2)), 5));
  const fov = cam.fov;
  const focusOn = ph === 'beaver' ? (FT < wideCut ? L(-0.1, 0.12, 0.25) : L(0.05, 0.3, 0.25)) : ph === 'human' ? (P ? R.at.card.clone().add(O) : L(0.3, 0.3, 0.32)) : L(1.2, 0.25, 0);
  ctx.cin.shot(cam.p, cam.q, { fov, focus: cam.p.distanceTo(focusOn), aperture: ph === 'works' ? 0.01 : 0.005 });
  if (ph === 'works') S!.world.aimKey(L(1.5, 0.2, 0), 2.4, k, n);
  else S!.world.aimKey(L(0.2, 0.2, 0.2), 1.1, k, n, 0.035, KEY_OVERRIDE ?? undefined);
}

// ---------------------------------------------------------------- shot: the two tiles
function poseTiles(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const Ti = S!.tiles;
  const w = T.w;
  const P = ctx.cin.portrait;
  const lift = 1 - Math.pow(1 - seg(t, w.two, w.two + 0.6), 3);
  const tile = (land: number, i: number) => {
    const l = seg(t, land - TILE_FALL, land);
    return { lift, land: l * l, spin: (1 - l) * (0.5 * Math.sin(t * 1.1 + i * 2) + (i ? -0.35 : 0.35)) * lift, dust: t >= land ? Math.exp(-(t - land) / 0.4) : 0 };
  };
  Ti.root.position.copy(AT.tiles);
  Ti.pose({ t, tiles: [tile(w.predict, 0), tile(w.steer, 1)], header: smooth(seg(t, w.game - 0.35, w.game + 0.05)), portrait: P });
  const O = AT.tiles;
  // a held wide on the rising tiles, then the camera tips down over them as they land
  const u = easeInOutCubic(seg(t, w.game - 0.2, w.predict + 0.1));
  const p = P ? O.clone().add(V(0.0, lerp(1.2, 1.3, u), lerp(1.25, 0.7, u))) : O.clone().add(V(lerp(0.08, 0.02, u), lerp(0.62, 0.92, u), lerp(1.3, 0.78, u)));
  const q = P ? O.clone().add(V(0, lerp(0.15, 0.0, u), lerp(-0.1, -0.06, u))) : O.clone().add(V(0, lerp(0.17, -0.02, u), lerp(-0.08, -0.1, u)));
  p.add(shake(t * 9, 0.006 * (hit(t, w.predict, 0.16) + hit(t, w.steer, 0.16)), 7));
  ctx.cin.shot(p, q, { fov: P ? 46 : 34, focus: p.distanceTo(O), aperture: 0.008 });
  S!.world.aimKey(O.clone().add(V(0, 0.2, 0)), 1.0, k, n);
}

// ---------------------------------------------------------------- shots: the town (predict) and the routes (steer)
function townState(T: Times, t: number) {
  const w = T.w;
  return {
    t,
    carX: lerp(CAR_FROM, CAR_STOP, 1 - Math.pow(1 - seg(t, T.cut.town - 0.4, w.appear + 0.15), 2.2)),
    light: smooth(seg(t, w.appear - 0.02, w.appear + 0.06)),
    bubble: Math.max(0, Math.min(1.06, spring(t, w.predict2 - 0.05, 2.4, 0.45))),
    guess: smooth(seg(t, w.yellow - 0.04, w.yellow + 0.14)),
    check: easeInOutCubic(seg(t, w.appear + 0.04, w.appear + 0.32)),
    fan: seg(t, w.road - 0.15, w.airport - 0.05),
    good: easeInOutCubic(seg(t, w.airport - 0.4, w.airport + 0.06)),
    fade: smooth(seg(t, w.airport, w.airport + 0.3)),
    routes: t >= T.cut.routes,
  };
}
function poseTown(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const Tn = S!.town;
  const w = T.w;
  const P = ctx.cin.portrait;
  const st = townState(T, t);
  Tn.root.position.copy(AT.town);
  Tn.pose(st);
  const O = AT.town;
  const L = (x: number, y: number, z: number) => O.clone().add(V(x, y, z));
  const car = L(st.carX, 0, LANE_Z);
  // predict: a chase from behind the car, the bubble over it, the light ahead
  const chaseP = car.clone().add(P ? V(-0.5, 0.32, 0.14) : V(-0.46, 0.22, 0.27));
  const chaseQ = L(lerp(st.carX, LIGHT_AT.x, P ? 0.4 : 0.62), P ? 0.12 : 0.1 - TOWN_LYRIC.drop, LANE_Z - (P ? 0.07 + TOWN_AIM_P : 0.02));
  let p = chaseP, q = chaseQ, fov = P ? 52 : TOWN_LYRIC.fov, focus = chaseP.distanceTo(car.clone().add(V(0.12, 0.08, 0))), ap = 0.004;
  if (FT >= T.cut.routes) {
    // steer: a cut on "Steer" to the map from above, then a slow push (sweep 8: the crane up and the dive back into the car
    // whipped, 258-434 and 12,000+ px a frame; `ROUTES_PUSH`)
    const topP = P ? L(...(ROUTES_TOP.pP as [number, number, number])) : L(...(ROUTES_TOP.p as [number, number, number]));
    const topQ = P ? L(...(ROUTES_TOP.qP as [number, number, number])) : L(...(ROUTES_TOP.q as [number, number, number]));
    q = topQ;
    p = topP.clone().lerp(topQ, ROUTES_PUSH * smooth(seg(t, T.cut.routes, T.cut.hand)));
    fov = P ? 44 : 38;
    focus = p.distanceTo(q);
    // a shallow focus on the map's middle: the near and far streets soften a little, so the toy town reads as a miniature
    ap = ROUTES_AP;
  }
  p.add(shake(t * 7, 0.002 * hit(t, w.appear, 0.2), 9));
  ctx.cin.shot(p, q, { fov, focus, aperture: ap });
  if (t >= T.cut.routes) S!.world.aimKey(L(0.2, 0, -0.2), 2.2, k, n, 0.035, KEY_OVERRIDE ?? undefined);
  else S!.world.aimKey(L(-0.3, 0, 0.3), 0.9, k, n);
}

// ---------------------------------------------------------------- shot: the hand on the wheel (the nerve fan)
function handState(T: Times, t: number) {
  const w = T.w;
  return {
    t,
    turn: -0.55 * easeInOutCubic(seg(t, w.right, w.understand + 0.35)),
    nerveFront: seg(t, w.nerve - 0.05, w.hand + 0.15),
    nerve: smooth(seg(t, w.nerve - 0.1, w.nerve + 0.1)),
    ghosts: smooth(seg(t, w.zillion - 0.1, w.zillion + 0.22)),
    wild: smooth(seg(t, w.zillion - 0.12, w.zillion + 0.12)),
    merge: easeInOutCubic(seg(t, w.right - MERGE_LEAD, w.right + 0.04)),
    /** the shot's word times: v2-hand keys its own turn (anticipation, overshoot, settle), grip and arm on them */
    keys: { nerve: w.nerve, hand: w.hand, zillion: w.zillion, right: w.right, one: w.one, understand: w.understand, cut: T.cut.power },
  };
}
function poseHand(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const H = S!.hand;
  const w = T.w;
  const P = ctx.cin.portrait;
  H.root.position.copy(AT.hand);
  const st = handState(T, t);
  H.pose(st);
  const O = AT.hand;
  const kn = H.at.knuckles.clone().add(O);
  const wc = O.clone().add(V(0, 0.36, 0));
  // the camera's three beats (close on the hand, wide for the ghost fan, in on the turn) live in v2-hand.ts (CAM)
  const hc = H.camera(st, P);
  const p = hc.pos.clone().add(O);
  const q = hc.aim.clone().add(O);
  p.add(shake(t * 8, 0.003 * hit(t, w.right, 0.25) + 0.0015 * st.wild * (1 - st.merge), 11));
  const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('v2view') : null;
  // look-dev: ?v2cam=dx,dy,dz,fov,aim frames the hand from the wheel centre + (dx,dy,dz), aiming `aim` of the way to the knuckles
  const cam = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('v2cam') : null;
  if (cam) {
    const c = cam.split(',').map(Number);
    const cp = wc.clone().add(V(c[0], c[1], c[2])), cq = wc.clone().lerp(kn, c[4] ?? 0.55);
    ctx.cin.shot(cp, cq, { fov: c[3] ?? 34, focus: cp.distanceTo(kn), aperture: 0.002 });
    S!.world.aimKey(O.clone().add(V(0, 0.3, 0)), 0.8, k, n);
    return;
  }
  if (dbg) {
    const c = O.clone().add(V(0, 0.36, 0));
    const views: Record<string, [THREE.Vector3, THREE.Vector3]> = {
      driver: [c.clone().add(V(0, 0.25, 0.55)), c],
      side: [c.clone().add(V(0.7, 0.05, 0.0)), c],
      top: [c.clone().add(V(0.05, 0.7, 0.05)), c],
      // close-ups on the hand (look-dev)
      close: [kn.clone().add(V(-0.02, 0.1, 0.24)), kn],
      back: [kn.clone().add(V(0.2, 0.12, 0.12)), kn],
      inner: [kn.clone().add(V(-0.2, 0.02, 0.1)), kn],
    };
    const [vp, vq] = views[dbg];
    ctx.cin.shot(vp, vq, { fov: 40, aperture: 0 });
    return;
  }
  // while the ghosts twitch the lens stops down (every wrong hand stays a crisp drawing)
  ctx.cin.shot(p, q, { fov: hc.fov, focus: p.distanceTo(kn), aperture: lerp(0.004, 0.0008, st.ghosts * (1 - st.merge)) });
  S!.world.aimKey(O.clone().add(V(0, 0.3, 0)), 0.8, k, n);
}

// ---------------------------------------------------------------- shot: the special power (the whole board)
function powerState(T: Times, t: number) {
  const w = T.w;
  const N = S!.power.count;
  return {
    t,
    lit: N * seg(t, w.thats - 0.06, w.power - 0.04),
    cap1: smooth(seg(t, w.thats - 0.05, w.thats + 0.3)),
    cap2: smooth(seg(t, w.special - 0.1, w.special + 0.3)),
    glow: smooth(seg(t, T.cut.power, w.thats)),
    flash: hit(t, w.power, 0.45),
  };
}
function posePower(ctx: SectionCtx, T: Times, t: number, k: number, n: number) {
  const Pw = S!.power;
  const w = T.w;
  const P = ctx.cin.portrait;
  Pw.root.position.copy(AT.power);
  Pw.pose({ ...powerState(T, t), portrait: P });
  const O = AT.power;
  // a cut on "THAT'S" to the whole board, pushing in POWER_SETTLE of its distance as the medallions light (sweep 8: it cut in
  // mid "Understand?" and rocketed up from the human's close in 0.7 s, a 14,000 px-a-frame whip in 9:16)
  const u = smooth(seg(t, T.cut.power, w.power));
  const p1 = O.clone().add(P ? V(0, 8.9, 4.3) : V(0, 4.75, 4.95)), q = O.clone().add(P ? V(0, 0, 0.1) : V(0, 0, 0.82));
  const p = q.clone().lerp(p1, lerp(1 + POWER_SETTLE, 1, u));
  p.add(shake(t * 6, 0.006 * hit(t, w.power, 0.3), 13));
  ctx.cin.shot(p, q, { fov: P ? 50 : 40, focus: p.distanceTo(O), aperture: 0.005 });
  S!.world.aimKey(O.clone(), 3.4, k, n, 0.035, KEY_OVERRIDE ?? undefined);
  ctx.cin.grade.flash = 0.12 * hit(t, w.power, 0.18);
  ctx.cin.grade.flashColor = [0.85, 0.92, 1.0];
}

// ---------------------------------------------------------------- pose dispatcher
/** the shot's key direction override (null = the house KEY_DIR); poses pass it to aimKey */
let KEY_OVERRIDE: THREE.Vector3 | null = null;
/** the house key's direction (KEY_DIR in v2-world.ts, towards the light), for blending into a shot's own */
const HOUSE_DIR: [number, number, number] = [-0.55, 0.95, 0.42];
/** apply design `a`, blended toward `b` by k (0..1) where a continuous move carries one light into the other
 *  (the town's chase craning up into the routes; the human's shot craning down-river to the works) */
function boardLight(W: World, a: keyof typeof BOARD_LIGHT, atA: THREE.Vector3, b: keyof typeof BOARD_LIGHT = a, atB: THREE.Vector3 = atA, k = 0) {
  const A = BOARD_LIGHT[a], B = BOARD_LIGHT[b];
  const m = (x: number, y: number) => x + (y - x) * k;
  const dA = V(...(A.dir ?? HOUSE_DIR)).normalize(), dB = V(...(B.dir ?? HOUSE_DIR)).normalize();
  KEY_OVERRIDE = A.dir || B.dir ? dA.lerp(dB, k).normalize() : null;
  W.key.intensity = m(A.key, B.key);
  W.key.color.setRGB(m(A.keyCol[0], B.keyCol[0]), m(A.keyCol[1], B.keyCol[1]), m(A.keyCol[2], B.keyCol[2]));
  W.hemi.intensity = m(A.hemi, B.hemi);
  W.rim.intensity = m(A.rim, B.rim);
  W.rimFrom.set(m(A.rimFrom[0], B.rimFrom[0]), m(A.rimFrom[1], B.rimFrom[1]), m(A.rimFrom[2], B.rimFrom[2]));
  // the pool: a house design has no pool (its depth is 0), so blend the depth and keep the real pool's place and size
  const pa = A.pool[3] > 0 ? A : B, pb = B.pool[3] > 0 ? B : A;
  const ca = A.pool[3] > 0 ? atA : atB, cb = B.pool[3] > 0 ? atB : atA;
  POOL_U.value.set(m(ca.x + pa.pool[0], cb.x + pb.pool[0]), m(ca.z + pa.pool[1], cb.z + pb.pool[1]), m(pa.pool[2], pb.pool[2]), m(A.pool[3], B.pool[3]));
  TOOTH_U.value = m(A.tooth, B.tooth);
  W.hallGlow(Math.round(m(A.hall, B.hall) * 20) / 20);
}
function pose(ctx: SectionCtx, t: number, k: number, n: number) {
  const T = TT!;
  const s = shotAt(T, FT);
  const W = S!.world;
  // the shot's light (BOARD_LIGHT); where a continuous crane carries one light into the next, it blends over the move
  if (s === 'river') boardLight(W, 'river', AT.river, 'house', AT.river, smooth(seg(t, T.w.now - CUT_LEAD, T.w.damming + LIGHT_BLEND_WORKS)));
  else if (s === 'routes' || (s === 'town' && t >= T.cut.routes)) boardLight(W, 'house', AT.town, 'routes', AT.town, 1);
  else if (s === 'power') boardLight(W, 'power', AT.power);
  else boardLight(W, 'house', AT.power);
  ctx.cin.scene.background = new THREE.Color(0x0b0806);
  const g = ctx.cin.grade;
  g.exposure = GRADE.exposure;
  g.bloom = GRADE.bloom;
  g.halation = GRADE.halation;
  g.vignette = GRADE.vignette;
  g.contrast = GRADE.contrast;
  g.grain = GRADE.grain;
  g.saturation = GRADE.saturation;
  g.gamma = [GRADE.gamma, GRADE.gamma, GRADE.gamma];
  g.bloomRadius = 0.7;
  g.film = GRADE.film;
  // the grounding (GROUND): by frame time, so every sub-frame of a frame gets the same shade
  const gk = s === 'river' ? Math.max(GROUND.shots.river, GROUND.shots.works * smooth(seg(FT, T.w.now - CUT_LEAD, T.w.damming + LIGHT_BLEND_WORKS))) : GROUND.shots[s];
  if (gk > 0) {
    g.ao = GROUND.ao * gk;
    g.aoRadius = GROUND.radius;
    g.contact = GROUND.contact * gk;
    g.contactLight = W.key;
  }
  S!.balance.root.visible = s === 'balance';
  S!.river.root.visible = s === 'river';
  S!.tiles.root.visible = s === 'tiles';
  S!.town.root.visible = s === 'town' || s === 'routes';
  S!.hand.root.visible = s === 'hand';
  S!.power.root.visible = s === 'power';
  W.root.visible = true;
  if (s === 'balance') poseBalance(ctx, T, t, k, n);
  else if (s === 'river') poseRiver(ctx, T, t, k, n);
  else if (s === 'tiles') poseTiles(ctx, T, t, k, n);
  else if (s === 'town' || s === 'routes') poseTown(ctx, T, t, k, n);
  else if (s === 'hand') poseHand(ctx, T, t, k, n);
  else posePower(ctx, T, t, k, n);
}

// ---------------------------------------------------------------- HUD
/**
 * A callout for the bright board (tracks a world point): a blue ring and leader,
 * a blue chip with bone type, and the sub-line in ink on a paper slip (the shared
 * hud.ts callout draws its sub-line in bone, which vanishes on paper).
 */
function inkCallout(ctx: SectionCtx, world: THREE.Vector3, dx: number, dy: number, label: string, sub: string, a: number, k = 1.5) {
  if (a <= 0.01) return;
  const p = ctx.cin.project(world);
  if (!p.visible) return;
  const c = ctx.cin.hud;
  const BLUE = '#1F3F99';
  const r = 10 * k;
  const lx = p.x + dx, ly = p.y + dy;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = BLUE;
  c.lineWidth = 1.6 * k * 0.8;
  c.beginPath();
  c.arc(p.x, p.y, r, 0, Math.PI * 2);
  c.stroke();
  const ang = Math.atan2(ly - p.y, lx - p.x);
  c.beginPath();
  c.moveTo(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r);
  c.lineTo(lx, ly);
  c.lineTo(lx + (dx >= 0 ? 24 : -24), ly);
  c.stroke();
  c.font = `600 ${Math.round(13 * k)}px "Martian Mono"`;
  const tw = c.measureText(label).width;
  const pd = 8 * k;
  const bx = dx >= 0 ? lx + 28 : lx - 28 - tw - pd * 2;
  c.fillStyle = BLUE;
  c.fillRect(bx, ly - 12 * k, tw + pd * 2, 21 * k);
  c.fillStyle = '#F3EDE0';
  c.fillText(label, bx + pd, ly + 3.5 * k);
  if (sub) {
    c.font = `500 ${Math.round(10.5 * k)}px "Martian Mono"`;
    const sw = c.measureText(sub).width;
    c.fillStyle = 'rgba(243,237,224,0.92)';
    c.fillRect(bx, ly + 11 * k, sw + pd * 2, 18 * k);
    c.fillStyle = '#18140F';
    c.fillText(sub, bx + pd, ly + 24 * k);
  }
  c.restore();
}
function hudDraw(ctx: SectionCtx, t: number) {
  const c = ctx.cin.hud;
  const T = TT!;
  const s = shotAt(T, t);
  if (s === 'hand') {
    const w = T.w;
    const H = S!.hand;
    const P = ctx.cin.portrait;
    const na = smooth(seg(t, w.nerve + 0.1, w.nerve + 0.35)) * (1 - seg(t, w.zillion - 0.2, w.zillion));
    // above the hand (9:16: above the wheel), clear of the lyric band below and of the hand itself
    inkCallout(ctx, H.at.wrist.clone().add(AT.hand), P ? -120 : 170, P ? -480 : -190, V2.hand.nerve, V2.hand.nerveSub, na, 1.6);
  }
  if (s === 'river') {
    const w = T.w;
    const ph = riverPhase(T, t);
    const P = ctx.cin.portrait;
    if (ph === 'works') {
      const ca = smooth(seg(t, w.sun - 0.1, w.sun + 0.15));
      if (ca > 0.01) {
        c.save();
        c.globalAlpha = ca;
        // on a paper slip (bare ink lay across the reservoir's blue and its ripples)
        const A = WORKS_CAP;
        const px = P ? A.pxP : A.px;
        c.font = `600 ${px}px "Martian Mono"`;
        c.textAlign = 'center';
        const y = P ? ctx.cin.H * A.yP : A.y;
        const tw = c.measureText(V2.works.caption).width;
        c.fillStyle = A.slip;
        c.fillRect(ctx.cin.W / 2 - tw / 2 - A.pad, y - px - A.pad * 0.55, tw + A.pad * 2, px * 1.3 + A.pad * 1.1);
        c.fillStyle = '#18140F';
        c.fillText(V2.works.caption, ctx.cin.W / 2, y);
        c.restore();
      }
    }
  }
  // the slate: in the dark opening it stays as chorus 1 left it (bone, no chip), with the chapter line
  // fading in; once the bright board shows, a paper slip slides in under it and the type turns to ink
  const slip = smooth(seg(t, T.start + SLIP_IN, T.start + SLIP_IN + 0.18));
  c.save();
  c.font = '500 15px "Martian Mono"';
  const sw = Math.max(c.measureText(SHARED.slate).width, c.measureText(V2.chapter).width);
  if (slip > 0) {
    c.fillStyle = 'rgba(239,231,214,0.86)';
    c.fillRect(54, 52, (sw + 20) * slip, 54);
  }
  const ink = (r: number, g: number, b: number, a: number, r2: number, g2: number, b2: number, a2: number) => `rgba(${Math.round(r + (r2 - r) * slip)},${Math.round(g + (g2 - g) * slip)},${Math.round(b + (b2 - b) * slip)},${a + (a2 - a) * slip})`;
  c.fillStyle = ink(236, 230, 216, 0.85, 24, 20, 15, 0.82);
  c.fillText(SHARED.slate, 64, 72);
  c.globalAlpha = smooth(seg(t, T.start, T.start + 0.35));
  c.fillStyle = ink(111, 160, 255, 0.9, 31, 63, 153, 0.92);
  c.fillText(V2.chapter, 64, 96);
  c.restore();
}

const section: CinemaSection = {
  async setup(ctx) {
    const t0 = performance.now();
    await loadFonts();
    const world = buildWorld(ctx.cin.renderer, ctx.cin.lensUniforms);
    ctx.group.add(world.root);
    const balance = buildBalance(ctx.cin.lensUniforms);
    ctx.group.add(balance.root);
    const river = buildRiver();
    ctx.group.add(river.root);
    const tiles = buildTiles();
    ctx.group.add(tiles.root);
    const town = buildTown();
    ctx.group.add(town.root);
    const hand = buildHand();
    ctx.group.add(hand.root);
    const power = buildPower();
    ctx.group.add(power.root);
    S = { world, balance, river, tiles, town, hand, power };
    // three r186: scene.environment forces envMapIntensity = 1 unless a material has its own envMap,
    // so give every lit material in this section the env map explicitly (then its intensity counts)
    ctx.group.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
        const sm = m as THREE.MeshStandardMaterial;
        if ((sm.isMeshStandardMaterial || (sm as any).isMeshPhysicalMaterial) && !sm.envMap) sm.envMap = ctx.cin.envMap;
      }
    });
    TT = timesFor(ctx);
    console.warn(`[v2] setup ${(performance.now() - t0).toFixed(0)} ms`);
  },
  update(ctx, sub) {
    if (!S || !TT) return;
    FT = sub.frameT;
    pose(ctx, sub.t, sub.k, sub.n);
  },
  hud(ctx, t) {
    if (!S || !TT) return;
    hudDraw(ctx, t);
  },
  samples(_ctx, t) {
    if (!TT) return 10;
    const s = shotAt(TT, t);
    return s === 'balance' && t < TT.start + BAL_PUSH ? 16 : 12;
  },
  shutter(_ctx, t) {
    if (!TT) return 0.5;
    const s = shotAt(TT, t);
    // the crane to the works is a long fast move: a shorter shutter keeps it from smearing
    if (s === 'river' && riverPhase(TT, t) === 'works') return 0.3;
    // the pull-out from inside the brain to the whole balance is quick: keep the tags crisp as it lands
    if (s === 'balance' && t > TT.start + 0.3 && t < TT.w.size + 0.25) return 0.25;
    // the twitching ghost hands: a fast shutter keeps each wrong pattern a crisp sketch, not a smear
    if (s === 'hand') return t > TT.w.zillion - 0.15 && t < TT.w.right + 0.1 ? 0.12 : 0.4;
    // the dive from the map into the car is a whip: keep it from smearing to grey
    return 0.5;
  },
  lyrics(ctx, t) {
    const P = ctx.cin.portrait;
    if (!TT) return { theme: 'paper' };
    const s = shotAt(TT, t);
    // the choir line is display type, high, over the lit board (the caption is engraved low); the look changes on the cut,
    // on "THAT'S", and "...Understand?" is gone with its last word (`goneBy`: three rows of it covered the top of the ring)
    const goneBy = TT.w.thats;
    // (round 8, critic8 defect 13: "POWER!" is held 0.04 s past the cut to chorus 2, so the kit kept the header up four
    // frames into the dark table, 113.20-113.33, sliding out; `goneBy` cannot end a line before its last word. From the
    // cut on, its look puts it outside the frame (HDR_OFF), so it leaves with its shot. `?hdrcut=0` shows the before.)
    if (HDR_CUT_ON && t >= TT.end - 1e-6) return { theme: 'paper', place: P ? HDR_OFF.p : HDR_OFF.l, width: P ? undefined : 0.62, font: 'display', scale: P ? 1.0 : 1.05, goneBy };
    if (s === 'power') return { theme: 'paper', place: P ? 0.92 : 0.115, width: P ? undefined : 0.62, font: 'display', scale: P ? 1.0 : 1.05, pulse: hit(t, TT.w.power, 0.4), goneBy };
    if (s === 'hand') return { theme: 'paper', place: P ? 0.86 : 'low', width: P ? undefined : STEER_LYRIC_W, goneBy };
    // 16:9 river: the beaver's and the human's lines low in two rows between the dam and the human (RIVER_LYRIC); the
    // works (a cut on "Now") at RIVER_LYRIC_X
    if (s === 'river' && !P) {
      if (riverPhase(TT, t) === 'works') return { theme: 'paper', place: 'low', x: RIVER_LYRIC_X };
      return { theme: 'paper', place: RIVER_LYRIC.place, x: RIVER_LYRIC.x, width: RIVER_LYRIC.w, scale: RIVER_LYRIC.scale };
    }
    if (!P && s === 'town') return { theme: 'paper', place: TOWN_LYRIC.place, x: TOWN_LYRIC.x, width: STEER_LYRIC_W };
    if (s === 'routes') return { theme: 'paper', place: P ? ROUTES_LYRIC.placeP : ROUTES_LYRIC.place, width: P ? undefined : STEER_LYRIC_W };
    return { theme: 'paper', place: P ? 0.86 : 'low' };
  },
};
export default section;
