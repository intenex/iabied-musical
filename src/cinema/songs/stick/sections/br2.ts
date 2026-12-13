import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hash, hit, easeInOutCubic, easeOutBack } from '../../../kit/anim.ts';
import { setText as setText3d } from '../../../kit/text3d.ts';
import { Thread, Glints, Hands, Fans, SIG, cargoShip, clayStamp, signalsReady, AnatomyFigure, type Pulse, type PaperPiece } from '../../../heroes/ps-signals.ts';
import { codexReady, CODEX, CodexFigure, FIGURE_POSES, type CodexCard } from '../../../heroes/ps-codex.ts';
import { PsShore, gradeShore } from '../../../heroes/ps-shore.ts';
import { LatticeShip } from '../../../heroes/ps-ship.ts';
import { StickSet, arriveAt, type StickSpec } from '../../../heroes/ps-stick.ts';
import { SegBuilder, LatticeLines } from '../../../heroes/ps-lattice.ts';
import { slam, InkPrint, inkMotion } from '../../../heroes/hc-stamp.ts';
import { Silhouette } from '../../../heroes/hc-silhouette.ts';
import { artReady } from '../../../heroes/hc-art.ts';
import { VOICES, layFilmLook, r3On, r6On, r8On, LENS, lensPlanes } from '../look.ts';
import { BR1, BR2 } from '../copy.ts';
import { PS } from '../palette.ts';
import { br2Times, type Br2Times } from './br2-time.ts';
import { DiagramStage, STAGE, sandY, sandMeshY } from './br1-stage.ts';
import { MIND_AT, MindBox, LatticeLabel, BOX_PAD, BOX_LABEL } from './br1-mind.ts';
import { findLine } from './br1-time.ts';
import { endCam, SCREEN_LIGHT } from './br1-shots.ts';
import { envelopeCard, chainCard, postCard, botBrain, walletCard, docCard, tagCard, followerType, richCoinCard, POST, DOC, FOLLOWERS_AT } from './br2-cards.ts';
import { voiceWords } from './talk.ts';
import { lyricScrim } from './scrim.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * BRIDGE 2 · 181.3–204.9 · builder E. Storyboard: docs/storyboard-08.md (BRIDGE 2).
 * Book: Ch. 6, "no hands" (@Truth_Terminal, "that already happened", eager
 * helpers), "not stuck in a computer any more than you're stuck in a brain"
 * (the email that ships cargo, the phone call), "where it would hit" (biology,
 * the brain, "maybe, maybe not").
 *
 * On builder A's night beach (the fire is a screen's cool glow now; the mind
 * hangs over the sea where the ship was), the lookout's diagrams (br1-stage.ts):
 * the anatomy figure that just stood up, and the world as a dark codex map
 * unrolled on the sand. The signal that made him stand runs on out of his
 * fingertip and across the world: a warm thread of light (a HUMAN signal is
 * fire-gold; the AI's own reach is lattice blue).
 *
 * Shots (frame time; every hit keyed to a sung word, br2-time.ts):
 *   A  → ships      he points at the map; the pulse runs down his arm and out of his
 *                   fingertip as a cable over the sand and onto the map, to the ENVELOPE
 *                   at the Gulf coast, which inks itself on "email"            "An email"
 *   B  → a          the route lights from the Gulf across the Atlantic; the paper cargo
 *                   ship sails it from "cargo"                                    "ships the cargo."
 *   C  → An²        a phone line: CALL → ORDER → LAUNCH cards ink themselves on "phone",
 *                   "fires", "missile" (sober: a missile in its frame, nothing fired)
 *   D  → Official   the AI's POST pops up (a lattice-brain avatar, "I'd like money to rent
 *                   my own computer."); the rich investor (a faceless black-paper silhouette)
 *                   on "rich"; coins arc into ITS WALLET, which counts to $50,000 on "fifty
 *                   thousand"
 *   E  → hands      "Official.": DOCUMENTED · 2024 (@Truth_Terminal, small) lies back on the
 *                   map; the clay stamp prints ALREADY HAPPENED on the choir's "happened"
 *   F  → And²       up over the world (the other cards gone): paper hands pop up
 *                   everywhere, each holding up a coin, a lattice line from the AI to each;
 *                   then down to the post as cheering fans pop up, 250,000 FOLLOWERS
 *   G  → end        the knowledge map, carried by the body: he holds up a stone in a tight
 *                   pool of light (PHYSICS: we know how it falls), his body dim (BIOLOGY: the
 *                   heart), his head dark (THE BRAIN), each label on a stake in the sand
 *                   beside its region (K_POSTS); one ruled
 *                   line from the mind on the horizon goes straight into the dark head on
 *                   "hits"; "maybe, maybe not (we don't know these rules)"
 * Words: copy.ts BR2. Edit map: ../EDIT.md (E · BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** A: the envelope framing settles in from this much further out (fraction of its distance) while the cable lands */
const A_SETTLE = 0.12;
/** A: the cut to the envelope comes this long after the cable leaves his fingertip */
const A_CUT_LAG = 0.25;
/** F: the cut down to the post comes this long before "and" (…and cheering fans); each F framing pushes in F_PUSH */
const F_CUT_LEAD = 0.1;
/** B: the cut from the envelope to the ship comes this long before "cargo"; the envelope framing pushes in B_PUSH;
 *  then the ship's whole sail in one still framing */
const B_CUT_LEAD = 0.1;
const B_PUSH = 0.05;
/** A to B, the envelope's shot (round 8; `&r8hop=0` shows the before): one eased move for the whole shot, from the cut
 *  in to the cut to the ship: A's close framing on the card settles in and goes on toward B's higher one over the
 *  route's start, `ENV_MOVE` of the way (l 16:9, p 9:16; at 1 the move peaks at 25 px a frame in 16:9 and 48 in
 *  9:16, at 0 the route's head leaves the phone frame before the cut), the lamp travelling with it. It used to jump
 *  from the one framing to the other on "ships", 0.6 s after the cut in and 0.6 s before the cut out: three picture
 *  changes in 1.2 s, the middle one a jump cut */
const ENV_MOVE = { l: 0.5, p: 0.5 };
const R8_HOP = r8On('hop');
/** Round 8, second run (`&r8chart=0` shows the before): in 9:16's C (CALL / ORDER / LAUNCH) the lower 45% of the
 *  phone frame was a plain dark field (the chart between the lens and the cards, out of the wash's pool). The wash
 *  is hung this far (m) nearer the lens and at this share of MAP_WASH, so the chart's paper, graticule and coast
 *  run down to the frame's foot under the read-along; 16:9 is as it was */
const C_CHART_P = r8On('chart') ? { toward: 0.9, k: 5.5 } : null;
/** B: the still framing of the ship's sail: the stretch it sails on screen (to this far ahead of where it is at
 *  the cut out of the shot, as a fraction of the route) spans 1/B_FILL of the frame's width; the camera sits this
 *  high for its distance (a gentle look down onto the map) */
const B_AHEAD = 0.04;
const B_FILL = { l: 1.15, p: 0.72 };
const B_RISE = { l: 0.45, p: 0.8 };
/** C: one still framing of the whole chain, CALL -> ORDER -> LAUNCH, each card inking on its word, with a slow drift
 *  from the cut (at rest) to C_TRACK_END s after "missile": its aim from C_TRACK[0] to C_TRACK[1] of the way from CALL
 *  to LAUNCH, the camera C_DIST times the old close distance (sweep 7: a close lateral track 0.05 -> 0.95 swung
 *  32 px/frame in 16:9 and 31 in 9:16, was already moving on the cut, and CALL was half out of frame on "call") */
const C_TRACK = { l: [0.43, 0.5] as [number, number], p: [0.47, 0.53] as [number, number] };
const C_DIST = { l: 1.3, p: 1.9 };
const C_TRACK_END = 0.3;
const F_PUSH = 0.06;
/** A: the cable ends on the map this far in front of the envelope card's centre (m; at its foot, clear of its face) */
const CABLE_FOOT = 0.009;
/** A: the pulse leaves the fingertip this long before "email"; the cable takes CABLE_DUR to reach the envelope */
const CABLE_LEAD = 0.45;
const CABLE_DUR = 0.5;
/** B: the route draws from "ships" over ROUTE_DUR; the ship sails from "cargo" for SHIP_DUR, from SHIP_FROM to SHIP_TO along it */
const ROUTE_DUR = 1.25;
const SHIP_DUR = 2.4;
const SHIP_FROM = 0.06;
const SHIP_TO = 0.55;
/** C: each chain card inks itself over this long from the moment the line reaches it (on its word) */
const CHAIN_INK = 0.22;
/** D: the post is already standing when the shot cuts in on "An" (it springs up over POST_POP s, finishing on the
 *  cut, while C's camera can't see it); it used to pop up 0.2 s into the shot, so ORDER/LAUNCH cut to five empty
 *  frames and then the card swung up past the lens, blurred (mv-08e). The investor on "rich" + INVESTOR_LAG */
const POST_POP = 0.45;
/** D: the opening framing, from the post's centre (m: `pos` the camera, `tgt` its aim; 16:9 `l`, 9:16 `p`): the whole
 *  card in the upper two thirds, the read-along on the dark sand below it; then one slow pull-back to the investor
 *  on "rich" (sweep 7: it opened on a close of the blank card, 0.6 m off: plain cream, a black disc, and "computer
 *  fund." washed out across the card's pale lower half) */
const D_OPEN = { l: { pos: [0.0, 0.06, 1.12], tgt: [0.02, -0.08, 0] }, p: { pos: [0.0, 0.07, 1.42], tgt: [0.02, -0.07, 0] } } as const;
/** D: the post inks itself (frame, name, words) over POST_INK_DUR s from the cut, done well before "asked" (it inked
 *  from "AI" to "asked", 1.1 s of a blank card first); its lattice-brain avatar is drawn while the card pops up out
 *  of C's view (so its dark ring never shows empty) and glows on "AI" */
const POST_INK_DUR = 1.0;
const INVESTOR_LAG = 0.0;
/** D: the investor's warm edge glow (hc-silhouette's `glow`, an emissive over the whole paper): low, so the black-paper
 *  silhouette reads black against the sea band (sweep 7: at 0.7 it read as a tan cut-out, at 0.12 red-brown) */
const INVESTOR_GLOW = 0;
/** D: coins leave the investor from "sent" (`COINS`, one every so often up to "thousand"). Sweep 8: they flew over the
 *  post's name and words as dim smudges; now each drops from his side (`from`, m from his feet), lands on the sand and
 *  skips along it (`hops`, the first `hop` m high, each lower) under the post's words, over its icon row only, and slips
 *  in at the wallet's right edge (`into`, m from its foot), never across its number */
const COINS = 14;
const COIN_PATH = { from: [-0.09, 0.2, 0.08], into: [0.17, 0.035, 0.0], dur: 0.8, land: 0.2, hops: 3, hop: 0.05, sand: 0.016, spin: 11 };
/** the coins' own warm glow, so they read as gold on the dark map (emissive intensity) */
const COIN_GLOW = 0.55;
/** D: the rich man stands in front of a big gold coin (a standee, a card): black paper on the dark sand was invisible, a
 *  thin black post. `scale` the coin's scale per aspect (the card is 1 m across at 1), `back` m behind him, `lift` its
 *  own light, `wide` how much broader the man is cut than the stock standee (a thin stick on the coin otherwise) */
const RICH_COIN = { scale: { l: 0.34, p: 0.28 }, back: 0.03, lift: 0.5, wide: 1.45 };
/** F: the fans fill the frame's foot: it darkens behind the read-along (kit-free, in hud()) */
const FANS_SCRIM = { from: 0.68, alpha: 0.6 };
/** D: the wallet's counter rolls from COUNT_LEAD s before "fifty" and lands on COUNT_LAND s after "thousand" starts, so
 *  $50,000 stands whole before the cut on "Official" (sweep 8: it landed on the cut itself) */
const COUNT_LEAD = 0.2;
const COUNT_LAND = 0.2;
/** E: the frame (per aspect): the camera `back` times further along its old line, its aim at (`aim` cm on the document's
 *  own drawing). Sweep 8: the document filled the 16:9 height, so the read-along lay across its foot ("the book, Ch. 6,
 *  note 3"), and the wallet was cut by the frame's corner (".000"). Now the whole document stands clear above the
 *  read-along with the whole wallet at its side (16:9) or over its head (9:16); the post is hidden in E */
const E_FRAME = { l: { back: 1.32, aim: [-19, 13] as [number, number] }, p: { back: 1.2, aim: [0, 25] as [number, number] } };
/** E: the wallet lies back with the document, on its plane: `at` where its foot stands (cm on the document's drawing) */
const E_WALLET = { l: { at: [-45, 14] as [number, number], scale: 0.42 }, p: { at: [0, 45.5] as [number, number], scale: 0.42 } };
/** E: the stamp lands on "happened" + STAMP_LAG; it holds STAMP_HOLD and lifts away over STAMP_LIFT */
const STAMP_LAG = 0.0;
const STAMP_HOLD = 0.16;
const STAMP_LIFT = 0.3;
/** E: the document lies back this much (rad) so the stamp comes down onto it */
const DOC_TILT = -1.0;
/** E: the document's size when it has popped up (the camera frames this settled card) */
const DOC_SCALE = 0.62;
/** E: the stamp's print, in the document's own metres (width, height) */
const PRINT = { w: 0.38, h: 0.14 };
/** F: the hands pop up between "hands" and the end of "everywhere"; how tall one stands (m) */
const HAND_N = 34;
const HAND_SIZE = 0.32;
/** F: the AI's reach: one fine ruled line of lattice light from the post's avatar to the fingertips of each raised
 *  hand, arcing low over the map like a chart's route (its rise = lift0 + lift × its length, m), thin and dim with
 *  'max' blending so the bundle at the avatar never piles into a white bloom (sweep 7: bright fountain streaks, the
 *  segments of each arc growing at once into dashes). Each pen starts once its hand is up (`at` s after the hand
 *  springs, over `dur` s), so a line never hangs in the air waiting for its hand. A short tick crosses each line every
 *  `tick` m (`tickLen` long; the lattice's measured construction lines; tick 0 = none). `glow`: its halo in hud() */
const REACH = { width: 0.75, intensity: 1.0, lift0: 0.06, lift: 0.1, at: 0.22, dur: 0.5, tick: 0.12, tickLen: 0.02, glow: 0.1 };
/** F's wide in 16:9: the whole world in frame, so every line lands on a hand you can see (the map's centre + `cam`,
 *  looking at the map's centre + `aim`, m; `fov` deg); 9:16 keeps its closer view toward the post */
const F_WIDE = { cam: [0.0, 2.3, 2.9], aim: [0.02, 0, -0.15], fov: 40 };
/** F's high view in 9:16: the camera and its aim truck this far east (m), so the chatbot card's right border sits
 *  inside the frame through the push (round 3: it sat on the edge at 196.4; `&r3card=0` shows the before) */
const F_P_TRUCK = 0.17;
const F_P_TRUCK_ON = r3On('card');
/** F's wide: the lamp over the chart opens to the whole world (a soft pool, so the dark map reads as paper): its
 *  intensity, cone angle (rad), where it hangs and what it points at (the map's centre + `at` / `aim`, m; aimed a
 *  little south so the bare beach past the map's far edge falls into the penumbra) */
const F_LAMP = { intensity: 10, angle: 0.8, at: [-0.4, 2.8, 1.8], aim: [0, 0, 0.3] };
/** A (once the camera is on the envelope) and B: a soft warm wash over the whole chart from F_LAMP's place (the body
 *  light, free there), so the paper continents and their paint read while the key keeps the envelope / the ship the
 *  brightest thing (sweep 7: a black ocean with thin gold coasts) */
const MAP_WASH = { intensity: 7, angle: 0.85, penumbra: 1 };
/** round 6 (`&r6map=0` shows the before): the wash stays on over the chart in C, D, E and F, hung over the station the
 *  camera looks at (B keeps it over the chart's centre), at this share of MAP_WASH per shot (0 = off, as it was: the
 *  phone row, the wallet and the post stood on black, the lower 45% of the 9:16 frame empty). The cards stay the
 *  brightest things (their paper has a knee); above about 2.5 the chart goes evenly brown and C's warm pool is lost */
const MAP_WASH_K: Record<string, number> = r6On('map') ? { B: 1, C: 1.8, D: 1.8, E: 2.2, F: 1.5 } : { B: 1 };
/** F: the fans round the post */
const FAN_N = 26;
/** G: the line from the mind arrives in the dark head on "hits" + LINE_LAG, travelling LINE_DUR */
const LINE_LAG = 0.05;
const LINE_DUR = 0.55;
/** G: paper brightness by region (the body under the knowledge map's light); the head stays dark but drawn, its outline
 *  and features under a dark wash (sweep 7: at 0.1 it was a pure black disc, a void rather than a head we can't see
 *  into) */
const REGIONS = { body: 0.58, head: 0.28 };
/** G: where he holds the stone up (relative to his feet: forward, up) and its pool of light */
const OFFER = { x: 1.3, y: 1.18 };
const STONE_POOL = { intensity: 34, angle: 0.085 };
/** G: the dim light on the body (biology: half lit) */
const BODY_LIGHT = 6;
/** G: tag size (× the tag's drawing) */
const K_TAG = 2.0;
/** G: the knowledge labels stand on wooden stakes planted in the sand, each beside the part it names (sweep 7: they
 *  hung in mid-air across his torso and arm). One stake just past the held stone carries THE BRAIN at his head's
 *  height and PHYSICS under the stone; BIOLOGY's stake stands behind him at his waist. They stand there, written,
 *  from the cut (THE BRAIN's white type is paint, so it can't ink on with the others). `gap`/`gapP`: the stake's distance past the stone (m, forward; 16:9 / 9:16, where PHYSICS's board
 *  must stay inside the frame's right edge); `scaleP`: the boards' size in 9:16 (× K_TAG); `drop`: PHYSICS's top under the stone;
 *  `bio`: BIOLOGY's stake behind the waist (m; its board clear of his back, its stake clear of the 16:9 read-along's
 *  right end, `G_LYRIC`); `brain`: THE BRAIN's board centre over his head's centre (m, clear of the outstretched arm); `z`: the stakes' depth off his plane (+ toward the camera); `w`: the
 *  stake's thickness; `under`/`over`: how deep it's planted / how far it rises past its top board; `roll`: each
 *  board's hand-nailed tilt */
const K_POSTS = { gap: 0.17, gapP: 0.15, scaleP: 0.8, drop: 0.12, bio: -0.56, brain: 0.05, z: 0.03, w: 0.03, under: 0.25, over: 0.03, roll: 0.015 };
/** the warm light travelling with the head of the signal (it lights the paper it passes) */
const SIGNAL_LIGHT = 0.28;
/** the fire stays low (embers); the night is lit by the screen's glow, the moon and our pools */
const FIRE = 0.12;
/** the mind on the horizon glows quieter behind the diagrams (full in G) */
const MIND_GLOW = 0.5;
/** grade (A's night grade, gradeShore) */
const GRADE = { exposure: 1.05, vignette: 0.5, bloom: 0.42 };

/** places on the map (lon, lat) */
const PLACE = {
  veracruz: [-96.1, 19.2] as [number, number],
  route: [
    [-96.1, 19.2], [-92.5, 22.6], [-86, 24.0], [-81, 24.2], [-79.6, 26.2], [-72, 31.5], [-55, 38.5], [-35, 43.8], [-16, 47.2], [-6, 48.8], [0, 50.0], [2.6, 51.2], [4.1, 51.9],
  ] as [number, number][],
  chain: [[-38, -12], [-24, -12], [-10, -12]] as [number, number][],
  post: [62, -20] as [number, number],
  investor: [86, -20.5] as [number, number],
  wallet: [43, -33] as [number, number],
  /** 9:16: lower and a touch right, whole in frame, over only the post's first icon like the 16:9 stack (sweep
   *  2026-10-30 #30: at [43, -33] the plate was cut by the frame's left edge, TS WALLET, and covered the post's corner;
   *  lower still, it would sit on the read-along) */
  walletP: [47, -42] as [number, number],
  doc: [66, -54] as [number, number],
};
/** cities where hands pop up ("everywhere"), lon/lat */
const CITIES: [number, number][] = [
  [-74, 40.7], [-87.6, 41.9], [-118.2, 34], [-99.1, 19.4], [-122.4, 37.8], [-79.4, 43.7], [-46.6, -23.5], [-58.4, -34.6], [-77, -12], [-74.1, 4.7], [-0.1, 51.5], [2.35, 48.85],
  [13.4, 52.5], [-3.7, 40.4], [12.5, 41.9], [37.6, 55.75], [31.2, 30], [3.4, 6.5], [36.8, -1.3], [28, -26.2], [18.4, -33.9], [46.7, 24.7], [55.3, 25.2], [72.9, 19.1],
  [77.2, 28.6], [88.4, 22.6], [90.4, 23.8], [100.5, 13.75], [106.8, -6.2], [103.8, 1.35], [116.4, 39.9], [121.5, 31.2], [139.7, 35.7], [126.98, 37.57], [151.2, -33.9], [144.96, -37.8],
];

/** G in 9:16: the camera trucks this far right (stage m) and aims across at `aim` (was 0.36 with no truck): a pan left
 *  brings the far COMPUTER sign whole into frame (sweep 2026-10-30 #30: it read MPUTER), and the truck keeps the near
 *  figure and the knowledge cards where they were (parallax: the far sign moves, the near cards hardly) */
const G_P = { truck: 0.2, aim: 0.29 };
/** G's read-along in 16:9: low on the dark sand left of BIOLOGY's stake (`x` the block's centre, `width` its max
 *  width, fractions of the frame; sweep 7: at x 0.33 its right end ran over the stake) */
const G_LYRIC = { place: 0.86, x: 0.28, width: 0.5 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
let T: Br2Times;
interface World {
  shore: PsShore;
  st: DiagramStage;
  fig: AnatomyFigure;
  mind: LatticeShip;
  box: MindBox;
  boxLabel: LatticeLabel;
  lookout: CodexFigure;
  screen: THREE.PointLight;
  cable: Thread;
  route: Thread;
  phone: Thread;
  ship: PaperPiece;
  envelope: CodexCard;
  chain: CodexCard[];
  post: CodexCard;
  brain: LatticeLines;
  investor: Silhouette;
  richCoin: CodexCard;
  wallet: ReturnType<typeof walletCard>;
  followers: ReturnType<typeof followerType>;
  doc: CodexCard;
  stamp: THREE.Group;
  print: InkPrint;
  coins: THREE.InstancedMesh;
  hands: Hands;
  reach: LatticeLines;
  fans: Fans;
  glints: Glints;
  signal: THREE.PointLight;
  kTags: CodexCard[];
  /** G: the two stakes the knowledge labels stand on (K_POSTS) */
  kPosts: THREE.Mesh[];
  kTitle: CodexCard;
  kCaption: CodexCard;
  sticks: StickSet;
  bodyLight: THREE.SpotLight;
  pointAt: THREE.Vector3;
  handPos: THREE.Vector3[];
  handT: number[];
  fanPos: THREE.Vector3[];
}
let W: World;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ll = (p: [number, number], y = 0) => W.st.map.ll(p[0], p[1], y);

const shotAt = (t: number): Shot =>
  t < T.ships - 0.05 ? 'A' : t < T.a - 0.12 ? 'B' : t < T.an2 - 0.2 ? 'C' : t < T.official - 0.12 ? 'D' : t < T.hands - 0.3 ? 'E' : t < T.and2 - 0.12 ? 'F' : 'G';

/** the arm pulse reaches the fingertip at cableT0() and runs on as the cable */
const cableT0 = () => T.email - CABLE_LEAD;
const armPulses = (): Pulse[] => {
  const t0 = cableT0() - (AnatomyFigure.fingerTime({ t0: 0, branches: 'arm' }) - 0);
  return [
    { t0, branches: 'arm' },
    { t0: t0 + 0.32, branches: 'arm' },
  ];
};
const cableHead = (t: number) => clamp01((t - cableT0()) / CABLE_DUR);
const envInkT = () => cableT0() + CABLE_DUR;
const routeHead = (t: number) => clamp01((t - T.ships) / ROUTE_DUR);
const shipU = (t: number) => SHIP_FROM + (1 - Math.pow(1 - clamp01((t - T.cargo + 0.1) / SHIP_DUR), 2)) * (SHIP_TO - SHIP_FROM);
/** the phone line reaches card k on its word: "phone", "fires", "missile" */
const chainT = (k: number) => [T.phone, T.fires, T.missile][k];
const phoneHead = (t: number) => {
  const stops = [0.5, 0.75, 1.0];
  const t0 = T.a - 0.12;
  if (t < t0) return 0;
  if (t < chainT(0)) return lerp(0, stops[0], smooth((t - t0) / (chainT(0) - t0)));
  if (t < chainT(1)) return lerp(stops[0], stops[1], smooth((t - chainT(0)) / (chainT(1) - chainT(0))));
  if (t < chainT(2)) return lerp(stops[1], stops[2], smooth((t - chainT(1)) / (chainT(2) - chainT(1))));
  return 1;
};
/** a coin's height along its run (u 0..1): it falls from the rich man's side to the sand by COIN_PATH.land, skips along
 *  the sand in shrinking hops, and the last hop ends on the wallet's face */
function coinY(u: number, y0: number, y1: number, ground: number) {
  const { land, hops, hop, sand } = COIN_PATH;
  const g = ground + sand;
  if (u < land) { const k = u / land; return lerp(y0, g, k * k); }
  const v = ((u - land) / (1 - land)) * hops;
  const n = Math.min(hops - 1, Math.floor(v));
  const k = v - n;
  const h = hop * Math.pow(0.7, n);
  const end = n === hops - 1 ? y1 : g;
  return lerp(g, end, k) + 4 * h * k * (1 - k);
}
const popUp = (t: number, t0: number, dur = 0.42, k = 1.3) => easeOutBack(clamp01((t - t0) / dur), k);
const stampT = () => T.happened + STAMP_LAG;
/** F: the reach's draw runs over this span of frame time (the last hand's line lands inside it) */
const reachSpan = (): [number, number] => [T.hands - 0.4, T.everywhereEnd + REACH.at + REACH.dur + 0.1];
const amountAt = (t: number) => {
  const u = smooth(clamp01((t - (T.fifty - COUNT_LEAD)) / (T.thousand + COUNT_LAND - (T.fifty - COUNT_LEAD))));
  return Math.round((u * BR2.wallet.final) / 50) * 50;
};
/** the line from the mind into the dark head (the knowledge map) */
const lineSpec = (): StickSpec => arriveAt({ from: MIND_AT.centre.clone().add(V(0, -6, 0)), to: W.fig.brainWorld(), at: T.hits + LINE_LAG, dur: LINE_DUR, hold: 4, fade: 0.4, glow: 1.2, width: 2.2 });

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
/** the chart's wash (MAP_WASH, hung at F_LAMP's place) on the body light, at k (0 = off) */
function mapWash(st: DiagramStage, k: number, over?: THREE.Vector3) {
  const M = STAGE.map;
  const mc = over ? V(over.x, st.ground(over.x, over.z), over.z) : V(M.x, st.ground(M.x, M.z), M.z);
  W.bodyLight.intensity = MAP_WASH.intensity * k;
  W.bodyLight.angle = MAP_WASH.angle;
  W.bodyLight.penumbra = MAP_WASH.penumbra;
  W.bodyLight.position.copy(mc.clone().add(V(F_LAMP.at[0], F_LAMP.at[1], F_LAMP.at[2])));
  W.bodyLight.target.position.copy(mc.clone().add(V(F_LAMP.aim[0], F_LAMP.aim[1], F_LAMP.aim[2])));
  W.bodyLight.target.updateMatrixWorld();
}

/** the far boxed mind and its COMPUTER sign: not behind the post in 16:9's D, where the post's top edge and then the
 *  frame's cut the sign in half (sweep 8), nor over F's fans (9:16: the frame's top cut it); the post is the AI there */
const boxShown = (s: Shot, P: boolean, ft: number) => !(s === 'D' && !P) && !(s === 'F' && ft >= T.and - F_CUT_LEAD);

/** run f with the document in its SETTLED pose (full size, lying back at DOC_TILT), whatever its pop is doing */
function settledDoc<R>(f: () => R): R {
  const r = W.doc.root;
  const keep = { p: r.position.clone(), q: r.quaternion.clone(), s: r.scale.clone() };
  r.position.copy(ll(PLACE.doc, 0));
  r.rotation.set(DOC_TILT, 0, 0, 'YXZ');
  r.scale.setScalar(DOC_SCALE);
  r.updateMatrixWorld(true);
  const out = f();
  r.position.copy(keep.p);
  r.quaternion.copy(keep.q);
  r.scale.copy(keep.s);
  r.updateMatrixWorld(true);
  return out;
}

/** A's framing of the envelope: close and low on the card as the cable lands; it settles in slowly (A_SETTLE of the way) */
function envCamA(P: boolean, t: number, u = minJerk(seg(t, cableT0() + A_CUT_LAG, T.ships - 0.05))): Cam {
  const env = ll(PLACE.veracruz, 0.06);
  const p1 = env.clone().add(P ? V(-0.3, 0.26, 0.7) : V(-0.42, 0.22, 0.55));
  const pos = p1.clone().lerp(env, -A_SETTLE * (1 - u));
  return { pos, tgt: env, fov: P ? 46 : 34, ap: 0.005 };
}
/** B's framing of the envelope: higher, looking along the route as it lights from the card (a slow push) */
function envCamB(P: boolean, t: number): Cam {
  const env = ll(PLACE.veracruz, 0.0);
  const tgt = env.clone().add(V(0.25, 0, -0.1));
  const pos = env.clone().add(P ? V(-0.4, 0.5, 0.75) : V(-0.38, 0.42, 0.6)).lerp(tgt, B_PUSH * minJerk(seg(t, T.ships - 0.05, T.cargo)));
  return { pos, tgt, fov: P ? 50 : 36, ap: 0.0035, focus: pos.distanceTo(env) };
}
/** the envelope's shot as one move (round 8, R8_HOP): its clock, 0 at the cut in .. 1 at the cut to the ship */
const envMoveU = (t: number) => minJerk(seg(t, cableT0() + A_CUT_LAG, T.cargo - B_CUT_LEAD));
/** ... and how far it has gone from A's framing toward B's */
const envMoveK = (P: boolean, t: number) => (P ? ENV_MOVE.p : ENV_MOVE.l) * envMoveU(t);
/** the envelope's shot as one move: A's framing settling in and easing on toward B's (round 8) */
function envCam(P: boolean, t: number): Cam {
  const a = envCamA(P, t, envMoveU(t));
  const b = envCamB(P, t);
  const w = envMoveK(P, t);
  const pos = a.pos.clone().lerp(b.pos, w);
  return { pos, tgt: a.tgt.clone().lerp(b.tgt, w), fov: lerp(a.fov, b.fov, w), ap: lerp(a.ap, b.ap, w), focus: lerp(a.focus ?? a.pos.distanceTo(a.tgt), b.focus ?? b.pos.distanceTo(b.tgt), w) };
}

function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  if (s === 'A') {
    // br1's last framing holds (the standing figure points; the pulse runs down his arm) until the cable leaves
    // his fingertip; then a cut (picked on the frame's time) to the envelope on the map as the cable runs in and
    // lands on "email"; that framing settles in slowly (A_SETTLE of the way)
    if (ft < cableT0() + A_CUT_LAG) {
      const c0 = endCam(W.st, P);
      return { pos: c0.pos, tgt: c0.tgt, fov: c0.fov, ap: 0.01 };
    }
    return R8_HOP ? envCam(P, t) : envCamA(P, t);
  }
  if (s === 'B') {
    // over the envelope as the route lights from it (a still framing, a slow push); on "cargo" a cut (on the
    // frame's time) to the ship sailing it, tracked side-on at a steady offset (the route's overall heading,
    // turned a little with the ship, so the camera never swings)
    if (ft < T.cargo - B_CUT_LEAD) return R8_HOP ? envCam(P, t) : envCamB(P, t);
    // the stretch of route the ship sails while it's on screen, in one still framing, broadside from the land
    // side (it is a paper standee); the ship crosses the frame; a slow push
    const a = W.route.at(SHIP_FROM);
    const b = W.route.at(Math.min(SHIP_TO, shipU(T.a) + B_AHEAD));
    const mid = a.clone().lerp(b, 0.5);
    const along = b.clone().sub(a).setY(0);
    const span = along.length();
    const dir = along.normalize();
    let side = V(-dir.z, 0, dir.x);
    if (side.z < 0) side = side.negate();
    const fovV = P ? 50 : 36;
    const hHalf = Math.atan(Math.tan((fovV * Math.PI) / 360) * (ctx.cin.W / ctx.cin.H));
    // (9:16: the stretch overflows the narrow frame, so the ship sails in from the left and across, bigger)
    const dist = (span * 0.5 * (P ? B_FILL.p : B_FILL.l)) / Math.tan(hHalf);
    const base = mid.clone().addScaledVector(side, dist).add(V(0, dist * (P ? B_RISE.p : B_RISE.l), 0));
    const pos = base.lerp(mid, B_PUSH * minJerk(seg(t, T.cargo - B_CUT_LEAD, T.a)));
    const ship = W.route.at(Math.max(0.01, shipU(t)));
    return { pos, tgt: mid.clone().add(V(0, 0.03, 0)), fov: fovV, ap: 0.0025, focus: pos.distanceTo(ship) };
  }
  if (s === 'C') {
    // the whole chain CALL → ORDER → LAUNCH in one framing (front, a little low), drifting slowly along it
    const u = smooth(seg(t, T.a - 0.12, T.missile + C_TRACK_END));
    const a = ll(PLACE.chain[0], 0.09);
    const b = ll(PLACE.chain[2], 0.09);
    const tr = P ? C_TRACK.p : C_TRACK.l;
    const tgt = a.clone().lerp(b, lerp(tr[0], tr[1], u));
    const pos = tgt.clone().add((P ? V(-0.05, 0.08, 0.72) : V(-0.1, 0.05, 0.5)).multiplyScalar(P ? C_DIST.p : C_DIST.l));
    return { pos, tgt, fov: P ? 50 : 38, ap: 0.006 };
  }
  if (s === 'D') {
    // the whole post (standing at the cut, POST_POP; D_OPEN), pulling back to post + investor + wallet
    // (min-jerk: an in-out cubic's speed peaks on a corner, a kink mid-move)
    const u = minJerk(seg(t, T.an2 - 0.2, T.rich + 0.5));
    const v = minJerk(seg(t, T.he - 0.4, T.fifty + 0.2));
    const post = ll(PLACE.post, 0.25);
    const o = P ? D_OPEN.p : D_OPEN.l;
    const pos0 = post.clone().add(V(o.pos[0], o.pos[1], o.pos[2]));
    const pos1 = post.clone().add(P ? V(0.1, 0.1, 1.9) : V(0.12, 0.08, 1.25));
    const pos2 = post.clone().add(P ? V(0.0, 0.18, 2.1) : V(0.02, 0.14, 1.4));
    const tgt0 = post.clone().add(V(o.tgt[0], o.tgt[1], o.tgt[2]));
    const tgt1 = post.clone().add(V(P ? 0.1 : 0.12, -0.09, 0));
    const tgt2 = post.clone().add(V(P ? 0.02 : 0.03, -0.12, 0.1));
    return { pos: pos0.lerp(pos1, u).lerp(pos2, v), tgt: tgt0.lerp(tgt1, u).lerp(tgt2, v), fov: P ? 48 : 34, ap: 0.006 };
  }
  if (s === 'E') {
    // looking down onto the document as it lies back; the stamp lands. The camera is set from the document's
    // SETTLED pose (full size, lying back at DOC_TILT), not its pop: keyed to the popping card it moved 32 px in
    // its first frame after the cut on "Official" (mv-08e)
    const F = P ? E_FRAME.p : E_FRAME.l;
    const { doc, aim, nrm } = settledDoc(() => ({
      doc: W.doc.world(DOC.stamp[0], DOC.stamp[1] + 6).clone(),
      aim: W.doc.world(F.aim[0], F.aim[1]).clone(),
      nrm: new THREE.Vector3(0, 0, 1).applyQuaternion(W.doc.root.quaternion).normalize(),
    }));
    const u = smooth(seg(t, T.official - 0.15, T.hands));
    const line = nrm.clone().multiplyScalar(P ? 0.6 : 0.42).add(V(0, P ? -0.06 : -0.04, P ? 0.2 : 0.16)).add(V(0, P ? 0.06 : 0.045, 0)).multiplyScalar(F.back);
    void doc;
    const pos = aim.clone().add(line).addScaledVector(nrm, -0.05 * u);
    return { pos, tgt: aim, fov: P ? 46 : 37, ap: 0.0022 };
  }
  if (s === 'F') {
    // a cut (on the frame's time) to high over the world for "hands for hire everywhere", the hands popping up
    // across it; then on "and" a cut down to the post and its cheering fans; each framing holds with a slow push
    const M = STAGE.map;
    const centre = V(M.x + 0.25, W.st.ground(M.x, M.z), M.z - 0.05);
    if (ft < T.and - F_CUT_LEAD) {
      const mc = V(M.x, W.st.ground(M.x, M.z), M.z);
      const tx = P && F_P_TRUCK_ON ? F_P_TRUCK : 0;
      const high = P ? centre.clone().add(V(-0.6 + tx, 1.9, 2.6)) : mc.clone().add(V(F_WIDE.cam[0], F_WIDE.cam[1], F_WIDE.cam[2]));
      const tgt = P ? centre.clone().add(V(0.5 + tx, 0, -0.35)) : mc.clone().add(V(F_WIDE.aim[0], F_WIDE.aim[1], F_WIDE.aim[2]));
      const pos = high.clone().lerp(tgt, F_PUSH * minJerk(seg(t, T.hands - 0.3, T.and)));
      return { pos, tgt, fov: P ? 52 : F_WIDE.fov, ap: 0.003 };
    }
    const post = ll(PLACE.post, 0.18);
    const fansCam = post.clone().add(P ? V(0.05, 0.5, 1.5) : V(0.05, 0.36, 1.1));
    const pos = fansCam.clone().lerp(post, F_PUSH * minJerk(seg(t, T.and - F_CUT_LEAD, T.and2)));
    return { pos, tgt: post, fov: P ? 46 : 36, ap: 0.004 };
  }
  // G: the knowledge map: from his back side, so the far mind sits left on the horizon and the figure (facing
  // right, the stone held out) right; a slow push
  const u = smooth(seg(t, T.and2 - 0.12, T.t1));
  const tx = P ? G_P.truck : 0;
  const pos = W.st.at((P ? -0.55 : -1.0) + tx, P ? 1.05 : 0.88, P ? 4.0 : 3.6).lerp(W.st.at((P ? -0.5 : -0.9) + tx, P ? 1.1 : 0.95, P ? 3.6 : 3.1), u);
  const tgt = W.st.at(P ? G_P.aim : -0.35, P ? 1.12 : 1.12, -0.6);
  return { pos, tgt, fov: P ? 54 : 36, ap: 0.006 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    T = br2Times(ctx);
    const cin = ctx.cin;
    await Promise.all([signalsReady(), codexReady(), artReady()]);
    const shore = new PsShore(cin, {});
    ctx.group.add(shore.group);
    const st = new DiagramStage(cin, shore);
    ctx.group.add(st.group);
    W = { shore, st } as World;
    W.fig = st.fig;
    W.mind = new LatticeShip(cin);
    ctx.group.add(W.mind.group);
    // the same world as br1's last shot: the mind still in its COMPUTER box, the lookout beside her drawing
    const mc = MIND_AT.shipPos(1).add(V(0, 12.5 * MIND_AT.scale, 0));
    W.box = new MindBox(cin, mc, BOX_PAD.clone().multiplyScalar(MIND_AT.half));
    ctx.group.add(W.box.group);
    W.boxLabel = new LatticeLabel(cin, BR1.box, BOX_LABEL.size);
    ctx.group.add(W.boxLabel.group);
    W.lookout = new CodexFigure(cin, 'lookout').listen(voiceWords(ctx.clock, 'lookout'));
    ctx.group.add(W.lookout.root);
    const l1 = findLine(ctx, 'br2', 'An email ships the cargo. A phone call fires the missile.');
    if (l1) W.lookout.speak(l1.t0, l1.words[3].t1 + 0.1, { words: l1.words.slice(0, 4).map((w) => w.t0) });
    W.screen = new THREE.PointLight(SCREEN_LIGHT.color, SCREEN_LIGHT.intensity, 14, 1.4);
    W.screen.position.set(0, 1.2, 0.1);
    ctx.group.add(W.screen);
    // where he points (the map's west edge in front of him) and his fingertip there
    const F0 = STAGE.figure;
    W.pointAt = V(STAGE.map.x - STAGE.map.w / 2 + 0.1, st.ground(F0.x + 1, F0.z), F0.z + 0.05);
    W.fig.update({ t: T.email, stand: 1, point: W.pointAt, pointAmt: 1, seat: true });
    const f = W.fig.finger();
    // ---- A: the cable: fingertip → the sand → onto the map → across to the envelope, ending on the map at the card's
    // foot (sweep 7: its end climbed 3 cm up the card's face, across the EMAIL label)
    const env = ll(PLACE.veracruz, 0.0);
    // (on the drawn sand: the smooth formula dips under the mesh in hollows)
    const g = (x: number, z: number, y = 0.006) => V(x, sandMeshY(W.shore, x, z) + y, z);
    const edge = ll([-175, 4], 0.004);
    const cablePts = [f.clone(), f.clone().lerp(W.pointAt, 0.5).add(V(0, -0.06, 0)), g(W.pointAt.x - 0.15, W.pointAt.z), edge, ll([-140, 12], 0.004), ll([-112, 18], 0.004), env.clone().add(V(-0.05, 0.004, 0.025)), env.clone().add(V(-0.012, 0.004, CABLE_FOOT))];
    W.cable = new Thread(cin, cablePts, { radius: 0.0028, color: SIG.gold, intensity: 1.2 });
    ctx.group.add(W.cable.mesh);
    W.envelope = envelopeCard(cin);
    ctx.group.add(W.envelope.root);
    // ---- B: the sea route and the ship
    W.route = new Thread(cin, st.map.route(PLACE.route, 0.0035), { radius: 0.0022, color: SIG.gold, intensity: 1.0, dash: 0.02 });
    ctx.group.add(W.route.mesh);
    W.ship = cargoShip(cin, 0.17);
    ctx.group.add(W.ship.root);
    // ---- C: the phone line and its cards
    W.phone = new Thread(cin, st.map.route([PLACE.veracruz, [-80, 6], [-58, -6], ...PLACE.chain], 0.0035), { radius: 0.0022, color: SIG.gold, intensity: 1.1 });
    ctx.group.add(W.phone.mesh);
    W.chain = [0, 1, 2].map((k) => {
      const c = chainCard(cin, k);
      ctx.group.add(c.root);
      return c;
    });
    // ---- D: the post and its lattice avatar, the investor, the wallet, the coins
    W.post = postCard(cin);
    ctx.group.add(W.post.root);
    W.brain = botBrain(cin, POST.avatarR * 0.01 * 0.78);
    W.post.piece.parts.card.add(W.brain.mesh);
    W.brain.mesh.position.set(POST.avatar[0] * 0.01, POST.avatar[1] * 0.01, 0.006);
    W.followers = followerType();
    W.followers.position.set(FOLLOWERS_AT[0] * 0.01, FOLLOWERS_AT[1] * 0.01, 0.004);
    W.post.piece.parts.card.add(W.followers);
    W.investor = new Silhouette({ kind: 'man', figure: 'full', mode: 'standee', height: 0.36, hat: true, facing: -1, env: cin.envMap, seed: 8 });
    ctx.group.add(W.investor.root);
    W.richCoin = richCoinCard(cin);
    ctx.group.add(W.richCoin.root);
    W.wallet = walletCard(cin);
    ctx.group.add(W.wallet.card.root);
    const coinMat = new THREE.MeshStandardMaterial({ color: PS.maize, metalness: 0.6, roughness: 0.35, emissive: new THREE.Color(PS.maize), emissiveIntensity: COIN_GLOW });
    coinMat.envMap = cin.envMap;
    coinMat.envMapIntensity = 0.6;
    W.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.0025, 24), coinMat, COINS);
    W.coins.castShadow = true;
    W.coins.frustumCulled = false;
    ctx.group.add(W.coins);
    // ---- E: the document, the stamp and its print
    W.doc = docCard(cin);
    ctx.group.add(W.doc.root);
    W.stamp = clayStamp(cin, PRINT.w * 0.62, PRINT.h * 0.62);
    ctx.group.add(W.stamp);
    W.print = new InkPrint(cin as never, BR2.stamp, { w: PRINT.w, h: PRINT.h, seed: 5, color: 0xb01e14 });
    W.doc.piece.parts.card.add(W.print.mesh);
    W.print.mesh.position.set(DOC.stamp[0] * 0.01, DOC.stamp[1] * 0.01, 0.0045);
    W.print.mesh.rotation.z = 0.05;
    // ---- F: hands everywhere, the AI's reach to each, the fans
    W.hands = new Hands(cin, HAND_N, HAND_SIZE);
    ctx.group.add(W.hands.group);
    W.handPos = CITIES.slice(0, HAND_N).map((c) => ll(c, 0.0));
    W.handT = W.handPos.map((_, i) => lerp(T.hands - 0.1, T.everywhereEnd - 0.25, Math.pow(hash(i * 3.7 + 1), 0.8)));
    const reachB = new SegBuilder();
    const avatar = () => ll(PLACE.post, 0).add(V(POST.avatar[0] * 0.01 * 0.92, POST.avatar[1] * 0.01 * 0.92, 0.01));
    const [t0r, t1r] = reachSpan();
    W.handPos.forEach((p, i) => {
      const a = avatar();
      // the middle finger's tip (the hand's outline peaks 0.318 × size/0.32 up, a hair right of its axis)
      const b = p.clone().add(V(0.0036 * (HAND_SIZE / 0.32), HAND_SIZE * 0.99, 0));
      const mid = a.clone().lerp(b, 0.5).add(V(0, REACH.lift0 + REACH.lift * a.distanceTo(b) * (0.85 + 0.3 * hash(i * 1.3)), 0));
      const N = 16;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        pts.push(a.clone().multiplyScalar((1 - u) * (1 - u)).add(mid.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u)));
      }
      // one pen along the arc: each segment starts where the last ends (a poly given one order grows all at once)
      const o0 = (W.handT[i] + REACH.at - t0r) / (t1r - t0r);
      const dur = REACH.dur / (t1r - t0r);
      const cum = [0];
      for (let k = 0; k < N; k++) cum.push(cum[k] + pts[k].distanceTo(pts[k + 1]));
      const L = cum[N];
      for (let k = 0; k < N; k++) reachB.line(pts[k], pts[k + 1], { kind: 1, order: o0 + (cum[k] / L) * dur, dur: ((cum[k + 1] - cum[k]) / L) * dur, bright: 0.75 });
      // measured ticks across the line (in its own upright plane), inked as the pen passes
      if (REACH.tick > 0)
        for (let s = REACH.tick; s < L - REACH.tick * 0.5; s += REACH.tick) {
          let k = 0;
          while (k < N - 1 && cum[k + 1] < s) k++;
          const f = (s - cum[k]) / (cum[k + 1] - cum[k]);
          const q = pts[k].clone().lerp(pts[k + 1], f);
          const tan = pts[k + 1].clone().sub(pts[k]).normalize();
          const n = tan.clone().cross(V(0, 1, 0)).cross(tan).normalize().multiplyScalar(-REACH.tickLen * 0.5);
          reachB.line(q.clone().sub(n), q.clone().add(n), { kind: 2, order: o0 + (s / L) * dur, dur: 0.004, bright: 0.5 });
        }
    });
    W.reach = new LatticeLines(cin, reachB, { width: REACH.width, intensity: REACH.intensity, blend: 'max', haloPx: 1.6, halo: 0.14 });
    ctx.group.add(W.reach.mesh);
    W.fans = new Fans(cin, FAN_N);
    ctx.group.add(W.fans.group);
    W.fanPos = Array.from({ length: FAN_N }, (_, i) => {
      const a = lerp(-1.25, 1.25, i / (FAN_N - 1)) + (hash(i * 5.1) - 0.5) * 0.08;
      const r = 0.42 + 0.14 * (i % 3) + 0.05 * hash(i * 2.2);
      const lo = PLACE.post[0] + (Math.sin(a) * r * 60) / 1;
      const la = PLACE.post[1] - Math.cos(a) * r * 0.55 * 60 - 7;
      return ll([lo, la], 0);
    });
    // ---- glints at the heads of the threads, and the travelling signal light
    W.glints = new Glints(cin, 8, { color: SIG.goldHot, size: 0.02 });
    ctx.group.add(W.glints.points);
    W.signal = new THREE.PointLight(0xffb45a, 0, 0.9, 1.6);
    ctx.group.add(W.signal);
    // ---- G: the knowledge map: tags at the body's regions, the title, the caption, the line
    const K = BR2.knowledge;
    W.kTags = [
      tagCard(cin, K.physics.name, { band: CODEX.yellow, size: 5.2, seed: 271, sub: K.physics.note }),
      tagCard(cin, K.biology.name, { band: CODEX.white, size: 5.2, seed: 272, sub: K.biology.note }),
      tagCard(cin, K.brain.name, { band: CODEX.obs, size: 5.2, seed: 273, sub: K.brain.note, text: CODEX.white }),
    ];
    W.kTags.forEach((c) => ctx.group.add(c.root));
    const postMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6B4A2A'), roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.02 });
    W.kPosts = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), postMat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.visible = false;
      ctx.group.add(m);
      return m;
    });
    W.kTitle = tagCard(cin, K.title, { band: CODEX.white, size: 4.2, seed: 274 });
    ctx.group.add(W.kTitle.root);
    const cap = K.caption.split(' (');
    W.kCaption = tagCard(cin, cap[0], { band: CODEX.white, size: 5.6, seed: 275, sub: `(${cap[1] ?? ''}` });
    ctx.group.add(W.kCaption.root);
    W.sticks = new StickSet(cin, 2);
    ctx.group.add(W.sticks.group);
    W.bodyLight = new THREE.SpotLight(0xffb070, 0, 8, 0.32, 0.8, 1.6);
    ctx.group.add(W.bodyLight, W.bodyLight.target);
  },

  prepare(ctx, t) {
    setText3d(W.wallet.amount, BR2.wallet.amount(amountAt(t).toLocaleString('en-US')));
    const fu = smooth(clamp01((t - T.cheering) / (T.freeEnd - T.cheering)));
    const n = Math.round((fu * 250000) / 1000) * 1000;
    setText3d(W.followers, BR2.post.followers(n.toLocaleString('en-US')));
  },

  update(ctx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.shoreFar); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    const P = cin.portrait;
    const st = W.st;
    const map = s !== 'G';
    // ---- the figure: standing, pointing at the map; the arm pulses; the knowledge map's regions
    const knowledge = s === 'G' ? smooth(seg(t, T.and2 - 0.1, T.smarter + 0.3)) : 0;
    const pointAmt = s === 'G' ? 1 : smooth(seg(t, T.t0, T.t0 + 0.42));
    const offer = st.at(OFFER.x, OFFER.y, 0.05);
    W.fig.update({
      t,
      stand: 1,
      point: s === 'G' ? offer : W.pointAt,
      pointAmt,
      stone: s === 'G' ? easeOutBack(clamp01((t - (T.and2 - 0.1)) / 0.35), 1.6) : 0,
      pulses: armPulses(),
      brain: s === 'A' ? 0.6 : 0.15 * (1 - knowledge),
      nerves: s === 'A' ? 0.5 : 0,
      // br1's skull box leaves at G's cut (its SKULL chip would sit against THE BRAIN's board while it faded)
      skullBox: s === 'G' ? 0 : 1,
      // the knowledge map is its own shot (a cut): the seat and the lookout leave it to the body
      seat: s !== 'G',
      regions: { body: lerp(1, REGIONS.body, knowledge), head: lerp(1, REGIONS.head, knowledge) },
    });
    // ---- the mind on the horizon (builder B's ship at toMind = 1, where it folded in br1)
    W.mind.update(t, { toMind: 1, glow: s === 'G' ? 1 : MIND_GLOW, pos: MIND_AT.shipPos(1), scale: MIND_AT.scale, heading: MIND_AT.heading, light: 0.6 });
    // ---- the boxed mind (as br1 left it) and the lookout beside her drawing
    const mc = MIND_AT.shipPos(1).add(V(0, 12.5 * MIND_AT.scale, 0));
    W.box.lines.set({ draw: 1, glow: 0.7 });
    const cp = camFor(ctx, s, t, sub.frameT).pos;
    const boxOn = boxShown(s, P, sub.frameT);
    W.mind.group.visible = boxOn;
    W.box.group.visible = boxOn;
    W.boxLabel.set({ pos: mc.clone().add(V(0, MIND_AT.half * BOX_PAD.y * 1.12, MIND_AT.half * BOX_PAD.z)), show: boxOn ? 1 : 0, face: cp });
    const L = STAGE.lookout;
    W.lookout.pose({ ...FIGURE_POSES.point, t, pos: V(L.x, sandY(W.shore, L.x, L.z), L.z), face: 1, arm: [1.05, 0.15], head: 0.05, lift2: 0.1 });
    W.lookout.root.visible = s !== 'G';
    // ---- A: the cable and the envelope
    const ch = cableHead(t);
    W.cable.set({ draw: ch, base: lerp(0.9, 0.35, smooth(seg(t, envInkT(), envInkT() + 1.2))), head: 3, show: map && s !== 'F' ? 1 : 0 });
    // it pops up out of the map as the cable arrives, and inks itself as the cable lands
    const eu = popUp(t, envInkT() - 0.3, 0.35, 1.5);
    W.envelope.set({ pos: ll(PLACE.veracruz, 0), scale: 0.36 * Math.max(0.001, eu), tilt: -(1 - Math.min(1, eu)) * 1.4, draw: smooth(seg(t, envInkT() - 0.05, envInkT() + 0.35)), lift2: 0.04 + 0.2 * hit(t, envInkT(), 0.4), yaw: -0.15, show: eu > 0.001 && map && s !== 'F' ? 1 : 0 });
    // ---- B: the route lights; the ship sails
    W.route.set({ draw: routeHead(t), base: 0.7, head: 3, show: map ? 1 : 0 });
    const su = shipU(t);
    const sp = W.route.at(su);
    const sp2 = W.route.at(Math.min(1, su + 0.01));
    W.ship.root.position.copy(sp).add(V(0, -0.0015, 0));
    W.ship.root.rotation.set(0, -Math.atan2(sp2.z - sp.z, sp2.x - sp.x), Math.sin(t * 2.2) * 0.03);
    W.ship.root.visible = t > T.ships - 0.2 && map;
    // ---- C: the phone line and the chain
    const ph = phoneHead(t);
    W.phone.set({ draw: ph, base: 0.8, head: 3.5, show: t > T.a - 0.15 && map && s !== 'F' ? 1 : 0 });
    W.chain.forEach((c, k) => {
      const tk = chainT(k);
      const up = popUp(t, T.a - 0.25 + k * 0.08);
      c.set({ pos: ll(PLACE.chain[k], 0), scale: 0.42 * Math.max(0.001, up), tilt: -(1 - Math.min(1, up)) * 1.4, draw: smooth(seg(t, tk - 0.08, tk + CHAIN_INK)), lift2: 0.04 + 0.3 * hit(t, tk, 0.5), show: up > 0.001 && (s === 'C' || s === 'D') ? 1 : 0 });
    });
    // ---- D: the post, the investor, the wallet, the coins
    const pu = s === 'A' || s === 'B' || s === 'C' ? 0 : popUp(t, T.an2 - 0.2 - POST_POP, POST_POP, 1.2);
    const postP = ll(PLACE.post, 0);
    // it inks itself from the cut (POST_INK_DUR), its words up before she sings "asked"
    W.post.set({ pos: postP, scale: 0.92 * Math.max(0.001, pu), tilt: -(1 - Math.min(1, pu)) * 1.5, draw: smooth(seg(t, T.an2 - 0.2, T.an2 - 0.2 + POST_INK_DUR)), lift2: 0.1, show: pu > 0.001 && map && s !== 'E' ? 1 : 0 });
    W.brain.set({ draw: smooth(seg(t, T.an2 - 0.2 - POST_POP, T.an2 - 0.2)), glow: 1 + 0.6 * hit(t, T.ai, 0.4) });
    const iu = popUp(t, T.rich + INVESTOR_LAG - 0.15, 0.4, 1.4);
    const invP = ll(PLACE.investor, 0);
    const cardsOn = s === 'D' || s === 'E';
    W.investor.root.position.copy(invP);
    W.investor.root.rotation.set(-(1 - Math.min(1, iu)) * 1.5, -0.25, 0);
    W.investor.root.scale.set(RICH_COIN.wide * Math.max(0.001, iu), Math.max(0.001, iu), Math.max(0.001, iu));
    W.investor.root.visible = iu > 0.001 && s === 'D';
    W.investor.update({ t, glow: INVESTOR_GLOW });
    W.richCoin.set({ pos: invP.clone().add(V(0, 0, -RICH_COIN.back)), scale: (P ? RICH_COIN.scale.p : RICH_COIN.scale.l) * Math.max(0.001, iu), tilt: -(1 - Math.min(1, iu)) * 1.5, yaw: -0.25, draw: 1, lift2: RICH_COIN.lift, show: iu > 0.001 && s === 'D' ? 1 : 0 });
    const wu = popUp(t, T.he - 0.35, 0.4, 1.3);
    const walP = ll(P ? PLACE.walletP : PLACE.wallet, 0);
    if (s === 'E') {
      // on the document's plane, whole in the frame: the money and its paperwork side by side
      const Wa = P ? E_WALLET.p : E_WALLET.l;
      const at = settledDoc(() => W.doc.world(Wa.at[0], Wa.at[1]).clone());
      W.wallet.card.set({ pos: at, scale: Wa.scale, tilt: DOC_TILT, yaw: 0, draw: 1, lift2: 0.1, show: 1 });
    } else W.wallet.card.set({ pos: walP, scale: 0.6 * Math.max(0.001, wu), tilt: -(1 - Math.min(1, wu)) * 1.5, yaw: 0.2, draw: smooth(seg(t, T.he - 0.2, T.sent + 0.3)), lift2: 0.1 + 0.4 * hit(t, T.thousand + COUNT_LAND, 0.5), show: wu > 0.001 && cardsOn ? 1 : 0 });
    W.wallet.amount.visible = wu > 0.6;
    W.followers.visible = t > T.cheering - 0.2;
    const from = invP.clone().add(V(COIN_PATH.from[0], COIN_PATH.from[1], COIN_PATH.from[2]));
    const to = walP.clone().add(V(COIN_PATH.into[0], COIN_PATH.into[1], COIN_PATH.into[2]));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < COINS; i++) {
      const t0 = lerp(T.sent, T.thousand, i / COINS);
      const u = clamp01((t - t0) / COIN_PATH.dur);
      const vis = u > 0 && u < 1 && s === 'D';
      const p = from.clone().lerp(to, u);
      p.y = coinY(u, from.y, to.y, W.wallet.card.root.position.y);
      q.setFromEuler(new THREE.Euler(Math.PI / 2 + u * COIN_PATH.spin + i, u * 4, 0));
      m4.compose(p, q, new THREE.Vector3().setScalar(vis ? 1 - smooth(seg(u, 0.92, 1)) * 0.9 : 0.0001));
      W.coins.setMatrixAt(i, m4);
    }
    W.coins.instanceMatrix.needsUpdate = true;
    // ---- E: the document lies back; the stamp comes down along its normal
    const du = popUp(t, T.official - 0.25, 0.4, 1.2);
    const fUp = s === 'F' ? smooth(seg(t, T.hands - 0.2, T.hands + 0.4)) : 0;
    W.doc.set({ pos: ll(PLACE.doc, 0), scale: DOC_SCALE * Math.max(0.001, du * (1 - fUp)), tilt: lerp(-1.5, DOC_TILT, Math.min(1, du)), draw: smooth(seg(t, T.official - 0.1, T.official + 0.5)), lift2: 0.06, show: du > 0.001 && (s === 'E' || (s === 'F' && fUp < 1)) ? 1 : 0 });
    W.doc.root.updateMatrixWorld(true);
    const sl = slam(t, stampT(), { hover: 0.5, drop: 0.09, hold: STAMP_HOLD, lift: STAMP_LIFT, liftTo: 0.7 });
    void STAMP_LIFT;
    const contact = W.doc.world(DOC.stamp[0], DOC.stamp[1]).clone();
    const nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(W.doc.root.quaternion).normalize();
    W.stamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    W.stamp.rotateY(0.05);
    W.stamp.rotateX(sl.tilt);
    // it swings in from above and behind the card, presses along its normal, and leaves the same way
    // (never toward the lens: a near, defocused stamp is a blur across the frame)
    const away = Math.max(0, sl.after - STAMP_HOLD);
    const come = sl.after < 0 ? sl.height : 0;
    W.stamp.position.copy(contact).addScaledVector(nrm, 0.003 + Math.min(come, 0.04)).add(V(0, come * 0.7 + away * 2.5, -(come * 1.6 + away * 6)));
    W.stamp.scale.set(1 + sl.squash * 0.05, 1 - sl.squash * 0.08, 1 + sl.squash * 0.05);
    W.stamp.visible = (sl.after < 0 ? sl.show > 0 : sl.after < STAMP_HOLD + 0.05) && s === 'E';
    W.print.set({ ...inkMotion(t, stampT()), show: 1 });
    // ---- F: hands, the reach, the fans (the other cards are gone: only the post, the AI, remains)
    for (let i = 0; i < HAND_N; i++) {
      const up = popUp(t, W.handT[i], 0.35, 1.6);
      W.hands.set(i, { pos: W.handPos[i], yaw: 0.1 * (hash(i) - 0.5), up: s === 'F' ? up : 0, scale: 1, sway: 0.06 * Math.sin(t * 3 + i) * clamp01(up) });
    }
    const [t0r, t1r] = reachSpan();
    W.reach.set({ draw: clamp01((t - t0r) / (t1r - t0r)), glow: s === 'F' ? 1 - 0.7 * smooth(seg(t, T.cheering - 0.3, T.fans)) : 0 });
    for (let i = 0; i < FAN_N; i++) {
      const tu = lerp(T.cheering - 0.15, T.free - 0.2, hash(i * 7.3 + 2));
      const up = popUp(t, tu, 0.3, 1.8);
      const cheer = smooth(seg(t, tu + 0.15, tu + 0.5));
      W.fans.set(i, { pos: W.fanPos[i], yaw: (hash(i) - 0.5) * 0.3, up: s === 'F' ? up : 0, cheer, t, scale: 1.25 });
    }
    // ---- glints and the travelling light at whichever thread is drawing
    W.glints.clear();
    let lightAt: THREE.Vector3 | null = null;
    if (ch > 0 && ch < 1) lightAt = W.cable.at(ch);
    else if (routeHead(t) > 0 && routeHead(t) < 1) lightAt = W.route.at(routeHead(t));
    else if (s === 'C' && ph > 0 && ph < 1) lightAt = W.phone.at(ph);
    if (lightAt) W.glints.set(0, lightAt.clone().add(V(0, 0.004, 0)), 1.4, 0.025);
    W.glints.commit();
    W.signal.intensity = lightAt ? SIGNAL_LIGHT : 0;
    if (lightAt) W.signal.position.copy(lightAt).add(V(0, 0.05, 0));
    // ---- G: the knowledge map: the labels on their stakes (K_POSTS), the title, the caption, the line
    // one stake just past the held stone (THE BRAIN at head height, PHYSICS under the stone), one behind his waist
    // (BIOLOGY); the pose is still in G, so the stakes stand still
    const kSc = (P ? K_POSTS.scaleP : 1) * K_TAG;
    const kYaw = -0.15;
    const stoneP = W.fig.stoneWorld();
    const headP = W.fig.headWorld();
    const hipP = W.fig.hipWorld();
    const kH = (k: number) => W.kTags[k].size.h * kSc;
    const stakeA = V(stoneP.x + (P ? K_POSTS.gapP : K_POSTS.gap), 0, stoneP.z + K_POSTS.z);
    const stakeB = V(hipP.x + K_POSTS.bio, 0, hipP.z + K_POSTS.z);
    const tagAt = [V(stakeA.x, stoneP.y - K_POSTS.drop - kH(0), stakeA.z), V(stakeB.x, hipP.y - kH(1) / 2, stakeB.z), V(stakeA.x, headP.y + K_POSTS.brain - kH(2) / 2, stakeA.z)];
    W.kTags.forEach((c, k) => {
      c.set({ pos: tagAt[k], scale: kSc, draw: 1, lift2: [0.4, 0.25, 0.3][k], show: s === 'G' ? 1 : 0, roll: (k - 1) * K_POSTS.roll, yaw: kYaw });
    });
    // each stake just behind its boards, from under the sand to just past its top board
    const behind = V(Math.sin(kYaw), 0, Math.cos(kYaw)).multiplyScalar(-(K_POSTS.w / 2 + 0.008));
    [[stakeA, tagAt[2].y + kH(2)], [stakeB, tagAt[1].y + kH(1)]].forEach(([at, top], i) => {
      const p = at as THREE.Vector3;
      const y0 = sandY(W.shore, p.x, p.z) - K_POSTS.under;
      const y1 = (top as number) + K_POSTS.over;
      const m = W.kPosts[i];
      m.position.set(p.x, (y0 + y1) / 2, p.z).add(behind);
      m.scale.set(K_POSTS.w, y1 - y0, K_POSTS.w);
      m.rotation.set(0, kYaw, 0);
      m.visible = s === 'G';
    });
    const ti = smooth(seg(t, T.and2 - 0.05, T.and2 + 0.35));
    W.kTitle.set({ pos: P ? st.at(0.22, 2.42, -0.3) : st.at(-1.25, 2.05, -0.5), scale: (P ? 0.78 : 0.95) * K_TAG * Math.max(0.001, ti), draw: smooth(seg(t, T.and2, T.smarter + 0.3)), lift2: 0.35, show: s === 'G' && ti > 0.001 ? 1 : 0, roll: 0.02 });
    const ci = smooth(seg(t, T.where - 0.1, T.where + 0.35));
    W.kCaption.set({ pos: P ? st.at(-0.12, 2.0, 0.1) : st.at(-0.95, 1.55, -0.2), scale: (P ? 0.7 : 0.85) * K_TAG * Math.max(0.001, ci), draw: smooth(seg(t, T.where - 0.05, T.where + 0.4)), lift2: 0.4, show: s === 'G' && ci > 0.001 ? 1 : 0, roll: -0.03 });
    W.sticks.update(t, s === 'G' ? [lineSpec()] : []);
    // ---- lights: the world (A's shore), the screen's glow, our pools
    W.screen.intensity = SCREEN_LIGHT.intensity;
    if (s === 'G') {
      // the knowledge map: a tight pool on the held stone (physics), a dim wash on the body, the head left dark
      st.aimKey(W.fig.stoneWorld().add(V(0.6, 1.6, 1.4)), W.fig.stoneWorld(), lerp(20, STONE_POOL.intensity, knowledge), lerp(0.3, STONE_POOL.angle, knowledge), 0.4);
      W.bodyLight.intensity = BODY_LIGHT * knowledge;
      W.bodyLight.angle = 0.32;
      W.bodyLight.penumbra = 0.8;
      W.bodyLight.position.copy(st.at(0.9, 0.6, 2.2));
      W.bodyLight.target.position.copy(st.at(0.05, 0.75, 0));
      W.bodyLight.target.updateMatrixWorld();
    } else if (R8_HOP && (s === 'A' || s === 'B') && sub.frameT >= cableT0() + A_CUT_LAG && sub.frameT < T.cargo - B_CUT_LEAD) {
      // the envelope's shot, one move (round 8): the lamp and the chart's wash go from A's to B's with the camera
      const w = envMoveK(P, t);
      const fB = envCamB(P, t).tgt;
      mapWash(st, lerp(1, MAP_WASH_K.B ?? 0, w));
      st.aimKey(ll(PLACE.veracruz, 1.6).add(V(-0.5, 0, 1.2)).lerp(fB.clone().add(V(-0.6, 1.7, 1.3)), w), ll(PLACE.veracruz, 0.05).lerp(fB, w), lerp(5, 7, w), lerp(0.42, 0.32, w), 0.85);
    } else if (s === 'A') {
      // the key cuts with the camera: on the figure, then on the envelope
      const u = sub.frameT < cableT0() + A_CUT_LAG ? 0 : 1;
      mapWash(st, u);
      st.aimKey(st.at(1.4, 2.3, 2.4).lerp(ll(PLACE.veracruz, 1.6).add(V(-0.5, 0, 1.2)), u), st.at(0.1, 0.8, 0).lerp(ll(PLACE.veracruz, 0.05), u), lerp(20, 5, u), lerp(0.36, 0.42, u), 0.85);
    } else {
      // over the map: a warm pool on the station the camera looks at
      const cam = camFor(ctx, s, t, sub.frameT);
      const focus = cam.tgt;
      if (s === 'C' && P && C_CHART_P) {
        const lens = V(cam.pos.x - focus.x, 0, cam.pos.z - focus.z).normalize();
        mapWash(st, C_CHART_P.k, focus.clone().addScaledVector(lens, C_CHART_P.toward));
      } else mapWash(st, MAP_WASH_K[s] ?? 0, s === 'B' ? undefined : focus);
      if (s === 'F' && sub.frameT < T.and - F_CUT_LEAD) {
        // the wide over the world: the lamp opens to the whole chart
        const M = STAGE.map;
        const mc = V(M.x, st.ground(M.x, M.z), M.z);
        st.aimKey(mc.clone().add(V(F_LAMP.at[0], F_LAMP.at[1], F_LAMP.at[2])), mc.clone().add(V(F_LAMP.aim[0], F_LAMP.aim[1], F_LAMP.aim[2])), F_LAMP.intensity, F_LAMP.angle, 1);
      } else st.aimKey(focus.clone().add(V(-0.6, 1.7, 1.3)), focus, s === 'F' ? 5 : 7, s === 'F' ? 0.6 : 0.32, 0.85);
    }
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    W.shore.update(cin, { t, fire: FIRE, moon: 1, sparks: 0, smoke: 0.3, ship: W.mind.lightInfo() });
    gradeShore(cin, { exposure: GRADE.exposure, vignette: GRADE.vignette, bloom: GRADE.bloom });
    cin.grade.flash = 0.08 * hit(t, stampT(), 0.1);
    cin.grade.flashColor = [1, 0.4, 0.3];
  },

  shutter: (ctx, t) => (shotAt(t) === 'A' && t > T.email - 0.2 && t < envInkT() + 0.1 ? 0.25 : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const s = shotAt(t);
    if (boxShown(s, cin.portrait, t)) {
      W.mind.drawGlow(cin, s === 'G' ? 0.6 : MIND_GLOW * 0.7);
      W.box.lines.drawGlow(cin, 0.35);
    }
    W.reach.drawGlow(cin, s === 'F' ? REACH.glow : 0);
    W.brain.drawGlow(cin, s === 'D' ? 0.8 : 0);
    if (s === 'F' && t >= T.and - F_CUT_LEAD) lyricScrim(cin.hud, cin.W, cin.H, FANS_SCRIM.from, FANS_SCRIM.alpha);
    if (s === 'G') W.sticks.drawGlow(cin, t, [lineSpec()]);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    if (s === 'G') return P ? { ...VOICES, place: 0.88 } : { ...VOICES, ...G_LYRIC };
    return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.4 };
  },
};
export default section;
