import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { HUD, frameMarks, mono } from '../../../hud.ts';
import { clamp01, easeInOutCubic, easeOutExpo, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import { kick, swell } from './stage-anim.ts';
import { ChessArrow, ChessGame, ChessLights, GH, SpotBeam, applyEnv, chessReady, lookFlag, sq, type Move, type PiecePose } from '../../../heroes/gh-chess.ts';
import { CARD_SIZE, DictCard, STAMP_ON_CARD, STAND, dictionaryReady, flipMotion, stampMotion } from '../../../heroes/gh-dictionary.ts';
import { timesFor, type CT } from './ch-times.ts';
import { SlamType, type SlamLayout, type SlamTimes } from './ch-slam.ts';
import { Laser, Placard, Plates, Stage, TABLE_Y, Vault } from './ch-stage.ts';
import { ARRIVE_FALL, BREACH_X, Swarm } from './ch-swarm.ts';
import { CHORUS, SHARED } from '../copy.ts';
import { HUD_TYPE, CALLOUT_MIN_K, hudBacking, noteCallout, lyricGround } from './hud-type.ts';
/** the quiet card's source line (design px; was 11): fits the card's foot (hud-type.ts sets the HUD's other sizes) */
const CODA_SRC_PX = 20;
/** ch3, 9:16: how far above the new queen's head the CHESS RULE tag stands (px at 1080 wide) */
const RULE_UP_P = 470;
/** ...and where its leader meets it: the label's right end, so the line never crosses the words */
const RULE_X_P = 960;

/**
 * CHORUS (ch1 15.8–38.4 · ch2 62.0–83.4 · ch3 165.8–189.1): THE HOOK AS A
 * CHESS GAME THAT ANSWERS THE PROFESSOR. One module, three variants by ctx.id.
 *
 * Book (Ch. 3, "Learning to Want"): the Professor's chess machine "doesn't
 * want anything", yet it defends its queen, lays traps, takes openings and
 * wins. Whether to call that wanting is "between you and your dictionary";
 * the book uses "want" for exactly that outward winning behaviour.
 *
 * Shots (each starts CUT_LEAD before its line's first word):
 *   OPEN   "Call it what you want"        a red attack strip shoots at the AI's queen
 *   CARD   "(it wants)" / "Say it doesn't care (it wants)"
 *          the dictionary card rises and flips: WANT v. to steer toward something
 *          and defeat whatever's in the way; the Professor's placard IT DOESN'T CARE
 *          rises, and the second flip strikes it (a red strip, a WANTS slip)
 *   MOVES  "Guards the queen, sets the trap, finds the gap, takes the game"
 *          four moves, each landing on its noun: Qd4–h4 (out of the attack),
 *          Nf3–g5 (the trap on h7), Rd1–d7 (through the gap at d6), Qxh7 mate;
 *          the cream king topples; each move lights an engraved tag
 *   SAME   "Call it what you want, it's the same"  the name plate riffles
 *          (WANTING / NOT WANTING / COPPER & SAND), RESULT: YOU LOSE gets a SAME stamp
 *          (ch3: the dictionary card is stamped CALL IT WHAT YOU WANT instead)
 *   SLAM   "It went hard (hard) ×2"        IT WENT HARD slams; brass echoes on "(hard)"
 *   VAULT  "Locked inside a test, it went hard"  the board's edges rise into vault walls;
 *          the pieces keep moving. ch1: the queen hits the wall, a hairline crack glows.
 *          ch2: the agents' glowing pawns break the walls. ch3: one pawn marches to
 *          the far end and becomes a queen; the card; the quiet paraphrase of Ch. 3's last line.
 *
 * Words: copy.ts CHORUS / DICTIONARY / CHESS. Times: ch-times.ts (word lookups by
 * text with named fallbacks). Edit map: ../EDIT.md "Choruses (builder B)".
 */

// ---------------------------------------------------------------- tuning
/** every shot cuts this long before its line's first word */
const CUT_LEAD = 0.08;
/** the card's flips land this long after "wants)" begins */
const FLIP_AFTER_WANTS = 0.14;
/** the placard rises over this long, landing on "doesn't" */
const PLACARD_RISE = 0.6;
/** the placard slides in from this far right of its place (world units, off frame), and the hand lets go
 *  PLACARD_LET_GO s after it arrives, drawing back over PLACARD_HAND_OUT s */
const PLACARD_SLIDE = { land: 3.6, port: 3.0 };
const PLACARD_LET_GO = 0.35;
const PLACARD_HAND_OUT = 0.5;
/** the king topples this long after the mating move lands on "game" */
const TOPPLE_AFTER_GAME = 0.1;
/** the attack strip grows over this long from "Call" */
const THREAT_GROW = 0.32;
/** the slam type drops through the floor this long before "Locked" */
const SLAM_EXIT_LEAD = 0.18;
/** vault walls: far wall rises on "Locked", sides on "inside", the near wall on "test" (rise time) */
const WALL_RISE = 0.55;
/** the start position (FEN placement): the AI (white, ink) to move; its queen on d4 is attacked by the bishop on a7 */
const POSITION = '5rk1/bp3p1p/2p1p3/8/3Q4/5N2/PP3PPP/3R2K1';
/** ch3 adds the pawn that marches to the far end (e2) */
const POSITION_CH3 = '5rk1/bp3p1p/2p1p3/8/3Q4/5N2/PP2PPPP/3R2K1';
/** ch3: the march steps one square per beat and lands on e8 on the last "hard" */
const MARCH_BEAT = 60 / 85.5;
/** ch3: the slam knocks every piece but the marching pawn off the board, this long after "hard" */
const KNOCK_AFTER = 0.02;
/** ch2 / ch3 vault: the agents rush the far wall this long after "test"; the wall bursts on "hard" (ch2) / "went" (ch3) */
const RUSH_AFTER_TEST = 0.25;
/** ch2 / ch3: the agents rain onto the board from the open web (verse 1 left them out there), starting this long after the chorus opens, spread over ARRIVE_SPREAD s */
const ARRIVE_AFTER_START = 0.0;
const ARRIVE_SPREAD = 1.0;
/** while the agents fall (ch2, ch3): more sub-frames and a shorter shutter, so each comet is one smooth streak */
const ARRIVE_SAMPLES = 24;
const ARRIVE_SHUTTER = 0.3;
/** ch3: the agents burst the far wall this long after "test" (they're gone before the promotion) */
const CH3_BREACH_AFTER_TEST = 0.55;
/** ch3: the stamp lands this long after "want" in "Call it what you want, it's the same" */
const STAMP_AFTER_WANT = 0.06;
/** ch3: the quiet card fades in this long after "test" (it needs ~3.5 s to read before the outro; sweep 10 r3: 1.65 left
 *  it about 3 s, shared with the sung line and the promotion, so it now lands 0.65 s sooner, as the breach's debris settles) */
const CODA_AFTER_TEST = 1.0;
/**
 * the slam's light accent (round 3). r2 lit every letter's landing with a full-frame flash (0.18 of white, the red
 * wall +0.5, the key +60 %), so the frame blinked at up to 15 Hz through IT WENT HARD (review-c, No. 04 item 1: a
 * photosensitivity risk). Now one eased swell over all the landings (stage-anim `swell`: each rises over `attack` s,
 * settles over `tau` s, and they merge) lifts the red wall, the key, the type's faces and the bloom by these amounts;
 * no grade flash. The letters' own squash, bounce and echoes carry the hits.
 */
const SLAM_GLOW = { wall: 0.12, key: 0.16, face: 0.15, bloom: 0.04, tau: 0.55, attack: 0.12 };
/** the far wall's breach (ch2, ch3) and the promotion (ch3): an eased exposure and bloom lift, no full-frame flash */
/** the slam shot's seven black bars slide in over this long from the cut; 0 = standing from the cut (round 3: r2 slid
 *  them in over 0.5 s from 60 units out, so black slabs swept across the red wall several times in a third of a second
 *  and the red strobed: 4 red flashes a second at 177.4 in ch3) */
const SLAM_BARS_IN = 0;
const BREACH_GLOW = { exposure: 0.05, bloom: 0.08, promoExposure: 0.08, promoBloom: 0.12, tau: 0.45, attack: 0.1 };
/** sweep 10 r3, ch3's vault shot (the promotion): pixels brighter than this feed the bloom as if they were this bright
 *  (the base's Grade.bloomCap; the picture itself is untouched). The breach light's pool beside the pawn bloomed into a
 *  featureless white blob over the far squares and behind IT WENT HARD (184.6-187.0); capped, the lit squares show
 *  through it. undefined switches it off */
const PROMO_BLOOM_CAP: number | undefined = 1.0;
/** the shared look in all three choruses (sweep 10; the options: docs/progress/mv/sweep10/look.md). ao: the dark where a
 *  piece meets the board and in the vault's corners; contact: the short shadow at each foot, cast from the key; film:
 *  the filmic curve (deeper blacks, cleaner reds, whites that hold). 0 switches one off */
const LOOK = { ao: 0.7, aoAngle: 0, contact: 0.6, film: 1 }; // aoAngle 0: the grounding estimator this look was measured on (the shared default, 0.3, lifts the lyric's band; 04.md, C)
/** the base grade (shots add their light accents on top) */
const GRADE ={ exposure: 1.0, bloom: 0.32, halation: 0.2, vignette: 0.42, grain: 0.05, saturation: 1.08, contrast: 1.08 };
/** light levels (illuminance at each spot's target): key on the board, key on paper, rim, ambient fill */
/**
 * LOOK: where the one hard key stands in the board shots (world, metres). Low
 * (35-50 degrees), so the pieces throw long shadows across the board through
 * the blinds; `lift` makes up the light a low key loses on the flat board.
 */
const KEY_AT = {
  open: { pos: [-7.0, 6.5, 4.5], lift: 1.2 },
  moves: { pos: [-6.5, 7.5, 5.5], lift: 1.3 },
  vault: { pos: [-4.5, 10.5, 5.0], lift: 1.15 },
} as const;
/**
 * LOOK: the lacquer's one long soft highlight, per shot (gh-chess.ts VENEER.sheen): `gain` (0 = none) and `rise`, the
 * height in degrees of the lit strip behind the table that the squares mirror. The band lies on the squares the lens
 * sees at that angle: a higher rise brings it toward the lens (and the read-along), a lower one sends it to the far
 * squares. The open shot has none: its lens is low and the band would lie under CALL IT.
 */
const SHEEN_AT: Record<string, { gain: number; rise: number }> = {
  moves: { gain: 1, rise: 26.5 },
  vault: { gain: 1, rise: 27 },
};
const LIGHT = { key: 2.6, keyPaper: 2.0, rim: 1.6, fill: 0.08 };
/** IT WENT HARD: cap heights (landscape top/big, portrait top/big) and the gap between the words */
const SLAM_CAP = { top: 1.25, big: 2.35, pTop: 1.15, pBig: 1.9 };
/** 9:16, ch2 (sweep 10 round 4): IT WENT stands on the board, and in ch2 the agents' crowd stands there too: pawn heads
 *  crossed the letters and IT hid behind them (73.7-78.1). While the slam shot is up the crowd leaves a lane for the
 *  word: no agent stands from `back` behind its baseline to `front` before it (toward the lens), `side` past its ends
 *  (board units). It switches with the shot's cuts. `&ghlane=0` shows the before */
const SLAM_LANE_P = { back: 0.35, front: 1.0, side: 0.3 };
const SLAM_LANE_ON = lookFlag('ghlane');
/** 9:16 (sweep 10 round 4): the read-along's ground per chorus shot (hud-type.ts `lyricGround`, 0..1; 0 = none), for
 *  ch1, ch2 and ch3 in turn. Ch2 and ch3 have the agents' glowing crowd under the caption (the moves, the same shot,
 *  ch3's small line under IT WENT HARD), and ch3's promotion lights the squares under LOCKED INSIDE A TEST.
 *  `top`: where the fall-off starts (fraction of the frame's height; the captions stand at 0.86). `&ghground=0` shows
 *  the before */
const GROUND_P: Record<Span['shot'], [number, number, number]> = {
  open: [0, 0.45, 0.45],
  card: [0, 0, 0],
  moves: [0.3, 0.6, 0.6],
  same: [0.3, 0.6, 0.3],
  slam: [0, 0, 0.75],
  vault: [0.3, 0.45, 0.7],
};
const GROUND_TOP_P = 0.74;
/** 16:9, ch3 (sweep 10 round 6): the vault shot opens high over the board with the agents' crowd on its near rows, and
 *  LOCKED INSIDE A TEST, IT WENT HARD lay on the crowd: the unsung words were lost in the pawns (182.6-184.3). The same
 *  ground as 9:16's, at strength `a` from `top` of the frame's height, from the cut until the camera comes down behind
 *  the pawn: it fades over `out` (s after "test"), where the frame's foot is dark by itself. `&ghlocked=0` shows the before */
const LOCKED_GROUND_L = { a: /[?&]ghlocked=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? 0 : 0.74, top: 0.62, out: [0.1, 0.8] as const };
/** sweep 10 round 4, both aspects: the captions keep the score's brackets round the echo ("CALL IT WHAT YOU WANT (IT WANTS)",
 *  "IT WENT HARD (HARD), IT WENT HARD (HARD)"): as plain words it read as a typing mistake. The lyric kit's opt-in
 *  `parens`; ja and zh-Hans carry full-width brackets in public/lyrics/<lang>/go-hard.json. false = the before */
const ECHO_PARENS = lookFlag('ghparens');
const SLAM_GAP = 0.55;
/** how far the card's wings flex as it turns on its stand (x flipMotion's bend) */
const CARD_FLEX = 0.8;
/** the dictionary card's size in the world (CARD_SIZE × this) */
const CARD_SCALE = 0.8;
/** ch3's flat card: how far its centre rises per unit of its tilted half-width (1 = the low edge just on the table) */
const CARD_REST_K = 1.04;
/** 16:9: the vault shot's read-along centre (0..1 of the frame's width; the kit's default is 0.5) */
const VAULT_LYRIC_X = 0.46;

type Shot = 'open' | 'card' | 'moves' | 'same' | 'slam' | 'vault';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
interface State {
  T: CT;
  spans: Span[];
  game: ChessGame;
  slam: SlamTimes;
  /** ch2 / ch3: the agents (builder C's glowing pawns) */
  swarm?: Swarm;
  /** ch3: the march to the far end (landing times e3..e8) */
  march: number[];
}

// ---------------------------------------------------------------- shared world (built once)
interface World {
  root: THREE.Group;
  stage: Stage;
  lights: ChessLights;
  beam: SpotBeam;
  card: DictCard;
  placard: Placard;
  plates: Plates;
  slam: SlamType;
  vault: Vault;
  threat: ChessArrow;
  trapA: ChessArrow;
  trapB: ChessArrow;
  gapArrow: ChessArrow;
  laser: Laser;
  /** cold outside light pouring in through the hole the agents make (ch2, ch3) */
  breachBeam: SpotBeam;
}
let worldP: Promise<World> | null = null;
let world: World | null = null;
const states = new Map<string, State>();

async function buildWorld(ctx: SectionCtx): Promise<World> {
  await Promise.all([chessReady(), dictionaryReady()]);
  const root = new THREE.Group();
  root.name = 'chorus-world';
  const stage = new Stage();
  const lights = new ChessLights(ctx.cin.renderer, { sweeps: 2 });
  stage.setStudio(lights.studio); // the key's spill on the table top (ch-stage.ts ROOM.spill)
  const beam = new SpotBeam();
  const card = new DictCard();
  card.group.scale.setScalar(CARD_SCALE);
  const placard = new Placard();
  const plates = new Plates();
  const slam = await SlamType.create(CHORUS.slam.top, CHORUS.slam.big);
  const vault = new Vault();
  vault.setStudio(lights.studio); // the key's streak on the brushed plates (ch-stage.ts STEEL.streak)
  const threat = new ChessArrow(GH.redHot.clone(), { width: 0.14, glow: 1.4 });
  const trapA = new ChessArrow(GH.blue.clone(), { width: 0.1, glow: 1.6 });
  const trapB = new ChessArrow(GH.blue.clone(), { width: 0.1, glow: 1.6 });
  const gapArrow = new ChessArrow(GH.teal.clone(), { width: 0.12, glow: 1.2 });
  const laser = new Laser();
  const breachBeam = new SpotBeam();
  card.block.scale.setScalar(CARD_SCALE);
  root.add(stage.group, lights.group, beam.mesh, card.group, card.block, placard.group, plates.group, slam.group, vault.group, threat.group, trapA.group, trapB.group, gapArrow.group, laser.group, breachBeam.mesh);
  applyEnv(root, ctx.cin.envMap);
  return { root, stage, lights, beam, card, placard, plates, slam, vault, threat, trapA, trapB, gapArrow, laser, breachBeam };
}

function buildState(ctx: SectionCtx): State {
  const T = timesFor(ctx);
  const v = T.v;
  const moves: Move[] = [
    { from: 'd4', to: 'h4', t: T.queen, dur: Math.max(0.3, T.queen - T.guards) },
    { from: 'f3', to: 'g5', t: T.trap, dur: Math.max(0.3, T.trap - T.sets), style: 'hop' },
    { from: 'd1', to: 'd7', t: T.gap, dur: Math.max(0.3, T.gap - T.finds) },
    { from: 'h4', to: 'h7', t: T.game, dur: Math.max(0.3, T.game - T.takes) },
    // the vault: the pieces keep moving
    { from: 'd7', to: 'd8', t: T.inside + 0.1, dur: 0.4 },
    { from: 'h7', to: 'h8', t: T.hard6, dur: 0.36 },
  ];
  // ch3: one pawn keeps pushing up the e-file, a square a beat, and lands on the far end on "hard"
  const march: number[] = [];
  if (v === 2) {
    for (let k = 0; k < 6; k++) {
      const tl = T.hard6 - (5 - k) * MARCH_BEAT;
      march.push(tl);
      moves.push({ from: `e${2 + k}`, to: `e${3 + k}`, t: tl, dur: 0.3, style: 'hop', promote: k === 5 ? 'Q' : undefined });
    }
  }
  const glass = { a2: 'light', b2: 'light', f2: 'light', g2: 'light', h2: 'light', e2: 'light' } as const;
  const game = new ChessGame({
    position: v === 2 ? POSITION_CH3 : POSITION,
    white: 'ink',
    black: 'cream',
    styles: v > 0 ? { ...glass } : undefined,
    board: { squares: 'wood', border: 'leather' }, // padauk and ebony veneer (gh-chess.ts VENEER; `&ghwood=0` = the plain red and black tiles)
    env: ctx.cin.envMap,
    moves,
    topples: [{ sq: 'g8', t: T.game + TOPPLE_AFTER_GAME, dir: 0 }],
  });
  let swarm: Swarm | undefined;
  if (v > 0) {
    const occ = [...game.pieces.keys()].filter((id) => Number(id[1]) <= 4);
    const dfile = [2.6, 1.9, 1.3].map((z) => new THREE.Vector2(-0.5, z));
    const efile = v === 2 ? [3.2, 2.5, 1.8, 1.2].map((z) => new THREE.Vector2(0.5, z)) : [];
    swarm = new Swarm(occ, [...dfile, ...efile]);
    ctx.group.add(swarm.pawns.group);
  }
  const S: { t0: number; shot: Shot }[] = [
    { t0: T.start, shot: 'open' },
    { t0: T.itw1 - CUT_LEAD, shot: 'card' },
    { t0: T.guards - CUT_LEAD, shot: 'moves' },
    { t0: T.call4 - CUT_LEAD, shot: 'same' },
    { t0: T.it5 - CUT_LEAD - 0.1, shot: 'slam' },
    { t0: T.locked - CUT_LEAD, shot: 'vault' },
  ];
  const spans = S.map((s, i) => ({ shot: s.shot, t0: s.t0, t1: S[i + 1]?.t0 ?? T.end }));
  const slam: SlamTimes = { it: T.it5, went: T.went5, hard: T.hard5, it2: T.it5b, went2: T.went5b, hard2: T.hard5b, echoes: [T.echo5, T.echo5 + 0.07, T.echo5b, T.echo5b + 0.07], exit: T.locked - SLAM_EXIT_LEAD };
  return { T, spans, game, slam, swarm, march };
}

/** IT WENT HARD's placement: in front of the board on the table (ch1, ch2); ON the board in ch3, where it knocks the pieces flying */
function slamLayout(W: World, P: boolean, v: number): SlamLayout {
  const onBoard = v === 2;
  const y = onBoard ? 0 : TABLE_Y;
  const z = onBoard ? -6.1 : 0;
  // portrait: IT WENT stands on the board behind HARD (between the first two ranks, clear of the pieces); the echoes step right and back, never up over it
  if (P) return { top: { pos: V3(0, 0, 3.0 + z), cap: SLAM_CAP.pTop }, big: { pos: V3(0, y, 7.0 + z), cap: SLAM_CAP.pBig }, echoStep: new THREE.Vector3(0.12, -0.02, -0.1) };
  const wT = W.slam.topWidth * SLAM_CAP.top;
  const wB = W.slam.bigWidth * SLAM_CAP.big;
  const total = wT + SLAM_GAP + wB;
  return { top: { pos: V3(-total / 2 + wT / 2, y, 6.9 + z), cap: SLAM_CAP.top }, big: { pos: V3(total / 2 - wB / 2, y, 6.5 + z), cap: SLAM_CAP.big } };
}
/** true while the agents are still falling onto the board (ch2, ch3) */
const inArrival = (T: CT, t: number) => T.v > 0 && t < T.start + ARRIVE_AFTER_START + ARRIVE_SPREAD + ARRIVE_FALL + 0.05;
/** the arrival shot's lens at mid-arrival (fixed, so each agent's skip and dimming never flips as the camera moves) */
const arrivalEye = (ctx: SectionCtx, S: State) => camFor(ctx, S, S.spans[0], S.T.start + ARRIVE_AFTER_START + ARRIVE_FALL + 0.5 * ARRIVE_SPREAD).pos;
/** when the agents break the far wall: on "hard" in ch2; in ch3 early (after "test"), so the lone pawn finishes its march through an empty board */
const breachAt = (T: CT) => (T.v === 2 ? T.test + CH3_BREACH_AFTER_TEST : T.hard6);
const hashId = (id: string, k: number) => {
  const x = Math.sin((id.charCodeAt(0) * 13.1 + id.charCodeAt(1) * 7.7 + k * 3.3) * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** ch3's ending: where the stamped card stands in the vault (beside the new queen) */
/** ch3's SAME: where the card lies to be stamped */
const STAMP_AT = (P: boolean) => (P ? V3(0, TABLE_Y + 0.012, 6.3) : V3(0, TABLE_Y + 0.012, 6.2));
/** 9:16 (sweep 10 round 8): the card and its stand come in from the frame's left edge by ENDCARD_IN_P (world units): the
 *  card's edge stood about 12 px from it (187.0-189.0). More than about 0.08 brings the card's corner to the queen's crown. `&ghphone=0` shows the before */
const ENDCARD_IN_P = lookFlag('ghphone') ? 0.06 : 0;
const ENDCARD = (P: boolean) => (P ? { pos: V3(-0.22 + ENDCARD_IN_P, 1.3, -2.9), yaw: 0.3, scale: 0.5 } : { pos: V3(-1.3, 1.05, -3.0), yaw: 0.5, scale: 0.52 });
/** sweep 7: the stamped card comes down on its brass stand onto the board on "hard" (it rose up through the board and
 *  hung in the air): it falls from ENDCARD_DROP units over its place, ENDCARD_FALL s before "hard", and settles */
const ENDCARD_DROP = 3.2;
const ENDCARD_FALL = 0.32;

function spanAt(S: State, t: number): Span {
  let s = S.spans[0];
  for (const x of S.spans) if (t >= x.t0) s = x;
  return s;
}

// ---------------------------------------------------------------- cameras
/** a camera kick on a hit (m): one eased dip that settles (stage-anim kick), never handheld noise */
const CAM_KICK = 0.04;
/** (r3, mv-cam-d) ch2: the dive after the agents through the burst far wall starts this long before "hard" (s) and lands
 *  0.7 s after it, on the cut to verse 2. From 0.15 s before, the 8 m dive ran in 0.85 s at 53 / 80 px a frame
 *  (16:9 / 9:16) */
const VAULT_OUT_LEAD = 0.45;
/** MOVES: where the camera looks at the start and the end of the four moves (one slow drift between them) */
/** ch3's march: the camera follows the marching pawn's position averaged over TRACK_WIN s (TRACK_TAPS samples) */
const TRACK_WIN = 1.2;
const TRACK_TAPS = 24;
const MOVES_AIM = [new THREE.Vector3(1.2, 0.22, -0.4), new THREE.Vector3(2.0, 0.28, -1.9)];
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/** where the card and the placard stand in the CARD shot (per aspect). 9:16's placard slides in in front of the card's
 *  stand (z 6.65: its foot clears the stand's; at 6.25 its stick ran into the stand's foot), high enough (0.55) that the
 *  hand's fist fits on its post under it */
function cardSet(P: boolean) {
  return P
    ? { card: V3(0, 2.05, 6.0), cardYaw: 0, placard: V3(0.15, 0.55, 6.65), placardYaw: -0.06 }
    : { card: V3(-1.42, 0.82, 6.0), cardYaw: 0.12, placard: V3(1.62, 0.66, 6.25), placardYaw: -0.12 };
}

function camFor(ctx: SectionCtx, S: State, sp: Span, t: number): Cam {
  const P = ctx.cin.portrait;
  const T = S.T;
  const v = T.v;
  const u = clamp01((t - sp.t0) / Math.max(0.1, sp.t1 - sp.t0));
  const e = easeInOutCubic(u);
  switch (sp.shot) {
    case 'open': {
      // low and side-on to the attack: the bishop (left, far) fires along its diagonal at the queen (right, near)
      const q = sq('d4');
      const a = sq('a7');
      const mid = q.clone().lerp(a, 0.5);
      const along = q.clone().sub(a).normalize();
      const perp = V3(along.z, 0, -along.x);
      if (perp.z < 0) perp.multiplyScalar(-1);
      const dist = P ? 7.0 : 5.4;
      let pos0 = mid.clone().addScaledVector(perp, dist).addScaledVector(along, 0.5).add(V3(0, 1.05, 0));
      let pos1 = mid.clone().addScaledVector(perp, dist - 0.8).addScaledVector(along, 0.75).add(V3(0, 0.9, 0));
      let tgt = mid.clone().add(V3(0, 0.45, 0));
      if (P) {
        // portrait: over the queen's shoulder, down the attack line to the bishop (the laser runs into depth)
        pos0 = q.clone().addScaledVector(along, 2.6).addScaledVector(perp, 1.1).add(V3(0, 2.3, 0));
        pos1 = q.clone().addScaledVector(along, 2.1).addScaledVector(perp, 0.95).add(V3(0, 2.0, 0));
        tgt = q.clone().lerp(a, 0.55).add(V3(0, 0.35, 0));
      }
      const c: Cam = { pos: mix3(pos0, pos1, e), tgt, fov: P ? 56 : 38, ap: 0.03, roll: v === 2 ? 0.05 : -0.02 };
      c.focus = c.pos.distanceTo(mid.clone().add(V3(0, 0.5, 0)));
      c.pos.y -= CAM_KICK * 0.6 * kick(t, T.call1, 0.2);
      return c;
    }
    case 'card': {
      const cs = cardSet(P);
      const mid = P ? V3(0.05, 1.18, 6.1) : V3(0.08, 0.72, 6.1);
      const d0 = P ? 5.9 : 7.0;
      const d1 = P ? 5.3 : 6.2;
      // a slow arc left to right across the pair; focus racks card → placard (on "doesn't") → card (the 2nd flip)
      const arc = lerp(-0.16, 0.14, e);
      const dd = lerp(d0, d1, e);
      const c: Cam = { pos: mid.clone().add(V3(Math.sin(arc) * dd + (P ? 0.1 : 0.2), (P ? 0.45 : 0.42) + 0.12 * Math.sin(Math.PI * u), Math.cos(arc) * dd)), tgt: mid.clone(), fov: P ? 50 : 33, ap: 0.034 };
      const rack = smooth(seg(t, T.doesnt - 0.25, T.doesnt + 0.1)) * (1 - smooth(seg(t, T.wants2 - 0.1, T.wants2 + 0.2)));
      c.focus = c.pos.distanceTo(mix3(cs.card, cs.placard, rack));
      c.pos.y -= CAM_KICK * 0.7 * (kick(t, T.wants1 + FLIP_AFTER_WANTS, 0.14) + kick(t, T.wants2 + FLIP_AFTER_WANTS, 0.14) + 0.8 * kick(t, T.itw2, 0.15));
      return c;
    }
    case 'moves': {
      // one high three-quarter view of the king's side, every move in frame; one slow push and drift toward the
      // mate across the whole line (r1 re-aimed at each move as it landed: four quick pans in three seconds)
      const tgt = mix3(MOVES_AIM[0], MOVES_AIM[1], e);
      const pos = P ? mix3(V3(5.6, 8.4, 8.6), V3(5.2, 7.8, 7.4), e) : mix3(V3(7.2, 5.4, 7.6), V3(6.4, 5.0, 6.6), e);
      if (v === 1) pos.add(V3(-1.2, 0.6, 0.8));
      if (v === 2) pos.add(V3(0.6, -0.8, 0.4));
      const c: Cam = { pos, tgt, fov: P ? 54 : 36, ap: 0.03 };
      c.focus = c.pos.distanceTo(tgt);
      c.pos.y -= CAM_KICK * 0.6 * [T.queen, T.trap, T.gap, T.game].reduce((a, x) => a + kick(t, x, 0.13), 0);
      return c;
    }
    case 'same': {
      if (v === 2) {
        // ch3: high over the card on the table as it turns back to the definition and takes the stamp
        const at = STAMP_AT(P);
        const st = kick(t, T.want4 + STAMP_AFTER_WANT, 0.14);
        const c: Cam = { pos: at.clone().add(P ? V3(0.1, lerp(4.6, 4.2, e), 1.9) : V3(0.25, lerp(3.4, 3.05, e), 2.0)), tgt: at.clone().add(V3(0, 0, -0.1)), fov: P ? 50 : 36, ap: 0.018 };
        c.focus = c.pos.distanceTo(at);
        c.pos.y -= CAM_KICK * 1.2 * st;
        return c;
      }
      const king = sq('g8');
      // crane up from the toppled king to the plates; focus follows (the king, then the plates)
      const up = easeInOutCubic(seg(t, sp.t0, T.what4 + 0.1));
      const pos = (P ? mix3(V3(3.7, 3.6, 2.6), V3(3.4, 4.4, 1.8), e) : mix3(V3(5.4, 2.0, 1.9), V3(5.0, 2.9, 1.2), e)).add(V3(0, 0.3 * up, 0));
      const tgt = mix3(sq('g8').add(V3(0.2, 0.3, 0.4)), P ? V3(2.15, 1.5, -4.0) : V3(2.05, 0.95, -3.7), up);
      const c: Cam = { pos, tgt, fov: P ? 56 : 38, ap: 0.032 };
      c.focus = c.pos.distanceTo(mix3(sq('g8').add(V3(0.3, 0.2, 0.2)), V3(2.2, 0.9, -4.4), up));
      c.pos.y -= CAM_KICK * 0.7 * kick(t, T.same, 0.15);
      void king;
      return c;
    }
    case 'slam': {
      // frame the whole title: back off until its width fits, low and frontal; whip to a three-quarter for the second pass
      const k2 = easeInOutCubic(seg(t, T.it5b - 0.3, T.it5b + 0.05));
      const W = world!;
      const hfov = (fovDeg: number) => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2) * ctx.cin.aspect);
      const fov = P ? 58 : 34;
      const width = P ? Math.max(W.slam.bigWidth * SLAM_CAP.pBig, W.slam.topWidth * SLAM_CAP.pTop) : W.slam.topWidth * SLAM_CAP.top + SLAM_GAP + W.slam.bigWidth * SLAM_CAP.big;
      const d = (width / 2 + (P ? 0.5 : 1.1)) / Math.tan(hfov(fov) / 2);
      const ctr = (P ? V3(0, 1.0, 6.0) : V3(0, 1.0, 6.7)).add(v === 2 ? V3(0, 0.5, -6.1) : V3(0, 0, 0));
      const a = ctr.clone().add(P ? V3(0.2, 6.2, d) : V3(0.3, -0.25, d));
      const b = ctr.clone().add(P ? V3(-2.0, 6.8, d * 0.94) : V3(-d * 0.3, 0.7, d * 1.0));
      const pos = mix3(a, b, k2).add(V3(0, 0, -0.5 * seg(t, sp.t0, sp.t1)));
      const c: Cam = { pos, tgt: ctr.clone().add(P ? V3(0, 0.5, -0.9) : V3(0, 0.1, 0)), fov, ap: 0.02, roll: lerp(0, P ? 0.03 : 0.04, k2) };
      c.focus = c.pos.distanceTo(ctr);
      return c;
    }
    case 'vault':
    default: {
      const k = easeInOutCubic(seg(t, sp.t0, T.test + 0.6));
      const shakeAmt = CAM_KICK * (kick(t, T.hard6, 0.18) + 0.5 * kick(t, T.locked, 0.2));
      if (v === 2) {
        // ch3: high as the walls rise, then down behind the marching pawn, then the hero angle on the new queen
        // the pawn marches a square a beat: the camera tracks its average over a beat or so, so it glides instead of
        // stepping with every square (r1 stepped: kinks of 11–21 px a frame on each beat)
        const pz = new THREE.Vector3();
        for (let i = 0; i < TRACK_TAPS; i++) {
          const uu = (i + 0.5) / TRACK_TAPS;
          pz.addScaledVector(S.game.posOf('e2', t + (uu - 0.5) * TRACK_WIN), 1 / TRACK_TAPS);
        }
        const high = P ? V3(1.4, 7.6, 11.5) : V3(1.8, 6.6, 10.8);
        const highT = V3(0.4, 0.3, -1.0);
        const track = P ? V3(pz.x + 0.9, 2.2, pz.z + 4.6) : V3(pz.x + 1.4, 1.7, pz.z + 4.3);
        const trackT = V3(pz.x - 0.1, 0.5, pz.z - 2.4);
        const hero = P ? V3(1.7, 1.25, 0.9) : V3(2.35, 1.0, 0.35);
        const heroT = P ? V3(0.25, 1.35, -3.5) : V3(-0.15, 0.82, -3.5);
        const u1 = smooth(seg(t, T.test - 0.1, T.test + 0.9));
        const u2 = smooth(seg(t, T.hard6 - 0.5, T.hard6 + 0.9));
        const pos = mix3(mix3(high, track, u1), hero, u2).add(V3(0, 0, -0.25 * seg(t, T.hard6 + 1.3, sp.t1)));
        const tgt = mix3(mix3(highT, trackT, u1), heroT, u2);
        const c: Cam = { pos, tgt, fov: P ? 56 : 38, ap: lerp(0.025, 0.04, u2) };
        c.focus = c.pos.distanceTo(mix3(mix3(highT, pz.clone().add(V3(0, 0.4, 0)), u1), sq('e8').add(V3(0, 0.8, 0)), u2));
        c.pos.y -= shakeAmt + CAM_KICK * 0.7 * kick(t, breachAt(T), 0.2);
        return c;
      }
      if (v === 1) {
        // ch2: over the near wall as the walls rise; the agents rush the far wall; on "hard" it bursts and we follow them out
        const pos0 = P ? mix3(V3(3.2, 6.5, 12.5), V3(1.6, 9.8, 7.0), k) : mix3(V3(4.6, 3.6, 11.6), V3(2.2, 7.0, 7.8), k);
        const out = smooth(seg(t, T.hard6 - VAULT_OUT_LEAD, T.hard6 + 0.7));
        const pos = mix3(pos0, P ? V3(1.1, 3.4, 1.6) : V3(1.5, 2.4, 1.2), out);
        const tgt = mix3(V3(0.6, 0.4, -1.6), V3(BREACH_X, 0.9, -7.0), out);
        const c: Cam = { pos, tgt, fov: P ? 56 : 38, ap: 0.025 };
        c.focus = c.pos.distanceTo(mix3(V3(0.6, 0.4, -2), V3(BREACH_X, 0, -6), out));
        c.pos.y -= shakeAmt;
        return c;
      }
      // ch1: over the near wall as the walls rise, then down into the box toward the far wall and its crack
      const k2 = smooth(seg(t, T.it6 - 0.4, sp.t1));
      const pos = P ? mix3(V3(3.2, 6.5, 12.5), V3(1.8, 10.2, 7.4), k) : mix3(V3(4.6, 3.6, 11.6), V3(2.4, 7.2, 8.2), k);
      const tgt = P ? V3(0.8, 0.4, -1.4) : V3(0.9, 0.5, -1.4);
      const end = P ? V3(2.6, 3.4, 1.8) : V3(2.8, 3.0, 2.2);
      const c: Cam = { pos: mix3(pos, end, 0.6 * k2), tgt: mix3(tgt, V3(2.6, 1.0, -4.2), 0.7 * k2), fov: P ? 56 : 38, ap: 0.025 };
      c.focus = c.pos.distanceTo(c.tgt);
      c.pos.y -= shakeAmt;
      return c;
    }
  }
}

// ---------------------------------------------------------------- the quiet card (ch3)
function coda(cin: SectionCtx['cin'], a: number) {
  if (a <= 0.001) return;
  const c = cin.hud;
  const P = cin.portrait;
  const text = CHORUS.coda.join(' ');
  const size = P ? 34 : 30;
  c.save();
  c.font = `italic 500 ${size}px "Fraunces"`;
  const maxW = cin.W * (P ? 0.74 : 0.5);
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const tt = cur ? `${cur} ${w}` : w;
    if (c.measureText(tt).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tt;
  }
  if (cur) lines.push(cur);
  const lh = size * 1.28;
  const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 76;
  const h = lines.length * lh + 70;
  const x = cin.W / 2 - w / 2;
  // (16:9: under the slate's last row; at 96 the plate's corner touched its "AT ONCE", sweep 8)
  const y = P ? 150 : 118;
  const e = 1 - Math.pow(1 - a, 3);
  c.globalAlpha = e;
  c.translate(0, (1 - e) * -16);
  // cream card stock, a hair crooked, a red head rule like the dictionary card's
  c.translate(cin.W / 2, y + h / 2);
  c.rotate(-0.008);
  c.translate(-cin.W / 2, -(y + h / 2));
  c.fillStyle = 'rgba(242,233,210,0.94)';
  c.beginPath();
  c.roundRect(x, y, w, h, 10);
  c.fill();
  c.fillStyle = 'rgba(200,40,30,0.8)';
  c.fillRect(x, y + 22, w, 2.5);
  c.fillStyle = '#16120E';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  lines.forEach((ln, i) => c.fillText(ln, cin.W / 2, y + 40 + size + i * lh - 6));
  c.font = `500 ${CODA_SRC_PX}px "Martian Mono"`;
  c.fillStyle = 'rgba(40,34,28,0.65)';
  c.fillText(CHORUS.codaSrc, cin.W / 2, y + h - 14);
  c.restore();
}

// ---------------------------------------------------------------- section
const section: CinemaSection = {
  async setup(ctx) {
    worldP ??= buildWorld(ctx);
    world = await worldP;
    const S = buildState(ctx);
    // the set's lacquer reflects this rig's light cards
    S.game.setStudio(world.lights.studio);
    states.set(ctx.id, S);
    ctx.group.add(S.game.group);
  },
  samples: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 12;
    const sp = spanAt(S, t);
    if (inArrival(S.T, t)) return ARRIVE_SAMPLES;
    return sp.shot === 'slam' || sp.shot === 'moves' ? 16 : 14;
  },
  shutter: (ctx, t) => {
    const S = states.get(ctx.id);
    if (!S) return 0.5;
    const sp = spanAt(S, t);
    // slams and flips read crisper on a shorter shutter
    if (inArrival(S.T, t)) return ARRIVE_SHUTTER;
    if (sp.shot === 'slam') return 0.3;
    if (sp.shot === 'card') return 0.35;
    if (sp.shot === 'moves') return 0.32;
    return 0.45;
  },
  prepare(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    const T = S.T;
    const names = T.v === 0 ? CHORUS.names.ch1 : T.v === 1 ? CHORUS.names.ch2 : CHORUS.names.ch3;
    const k = t >= T.want4 ? 2 : t >= T.what4 ? 1 : 0;
    world.plates.setName(names[k]);
  },
  update(ctx, sub: SubFrame) {
    const W = world;
    const S = states.get(ctx.id);
    if (!W || !S) return;
    const t = sub.t;
    const T = S.T;
    const v = T.v;
    // the shot is picked by the output frame's time (a cut never splits a frame's sub-frames into a one-frame
    // dissolve); everything moves on the sub-frame's time
    const sp = spanAt(S, sub.frameT);
    const P = ctx.cin.portrait;
    if (W.root.parent !== ctx.group) ctx.group.add(W.root);
    ctx.cin.scene.background = new THREE.Color(0x010102);
    const game = S.game;
    const board = game.board!;
    board.clearMarks();

    // ---- the game
    game.pose(t, (id: string, p: PiecePose) => {
      // the queen trembles under attack before it moves (no face, no feelings: just the threat line lighting it)
      if (id === 'd4' && t < T.guards && t > T.call1) p.glow = 0.4 + 0.4 * Math.sin(t * 18) * seg(t, T.call1, T.call1 + 0.3);
      // the slam jolts every piece
      const j = hit(t, T.hard5, 0.09) + hit(t, T.echo5, 0.08) * 0.5 + hit(t, T.hard5b, 0.09) + hit(t, T.echo5b, 0.08) * 0.5;
      if (j > 0.01 && p.topple < 0.5) p.lift += 0.06 * j * (0.5 + 0.5 * Math.sin(id.charCodeAt(0) * 3.1 + id.charCodeAt(1)));
      // ch3, everything at once: HARD lands on the board and every piece but the marching pawn flies off
      if (v === 2 && id !== 'e2' && t > T.hard5 + KNOCK_AFTER) {
        const h = (k: number) => hashId(id, k);
        const k = t - T.hard5 - KNOCK_AFTER - h(1) * 0.06;
        if (k > 0) {
          const from = p.pos as THREE.Vector3;
          const out = V3(from.x - 0.3, 0, from.z - 0.4).normalize();
          const sp2 = 5 + 4 * h(2);
          p.pos = V3(from.x + out.x * sp2 * k, from.y, from.z + out.z * sp2 * k);
          p.lift = Math.max(TABLE_Y - 0.6, (3.2 + 2.5 * h(3)) * k - 9.8 * k * k);
          p.topple = Math.min(1, k * 2.5);
          p.toppleYaw = Math.atan2(out.x, out.z);
          p.lean = k * (6 + 6 * h(4));
          p.visible = k < 1.6;
        }
      }
    });
    // the agents
    if (S.swarm) {
      const jolts = [T.hard5, T.echo5, T.hard5b, T.echo5b];
      // 9:16, ch2: the crowd leaves a lane where IT WENT stands on the board (SLAM_LANE_P)
      const top = slamLayout(W, P, v).top;
      const hw = (W.slam.topWidth * top.cap) / 2 + SLAM_LANE_P.side;
      const lane = P && v === 1 && SLAM_LANE_ON && sp.shot === 'slam' ? { x0: top.pos.x - hw, x1: top.pos.x + hw, z0: top.pos.z - SLAM_LANE_P.back, z1: top.pos.z + SLAM_LANE_P.front } : undefined;
      S.swarm.pose(t, T, game, { rush: v === 2 ? T.locked + 0.3 : T.test + RUSH_AFTER_TEST, breach: breachAt(T), jolts, arrive: { t0: T.start + ARRIVE_AFTER_START, dur: ARRIVE_SPREAD, eye: arrivalEye(ctx, S) }, lane });
    }

    // ---- marks and arrows
    const red = GH.redHot;
    const threatOn = seg(t, T.call1, T.call1 + THREAT_GROW);
    const threatOff = seg(t, T.queen - 0.12, T.queen + 0.2);
    W.threat.set({ from: 'a7', to: 'd4', grow: easeOutExpo(threatOn) * (1 - threatOff), alpha: sp.shot === 'open' ? 0 : 1, glow: 0.6 * Math.sin(t * 10) + 0.4 });
    if (threatOn > 0 && threatOff < 1) board.mark('d4', red, 0.9 * threatOn * (1 - threatOff) * (0.7 + 0.3 * Math.sin(t * 14)));
    {
      // the attack as a red laser sight from the bishop's mitre to the queen's collar
      const from = game.posOf('a7', t).clone().add(V3(0, 0.74, 0));
      const to = game.posOf('d4', t).clone().add(V3(0, 0.62, 0));
      W.laser.set({ from, to, grow: easeOutExpo(threatOn), amt: (1 - threatOff) * (0.85 + 0.15 * Math.sin(t * 31)) });
    }
    // the trap: two blue lines converge on h7
    const trapOn = seg(t, T.trap, T.trap + 0.22);
    const trapOff = seg(t, T.game, T.game + 0.15);
    W.trapA.set({ from: 'g5', to: 'h7', grow: easeOutExpo(trapOn) * (1 - trapOff) });
    W.trapB.set({ from: 'h4', to: 'h7', grow: easeOutExpo(seg(t, T.trap + 0.06, T.trap + 0.28)) * (1 - trapOff) });
    if (trapOn > 0 && trapOff < 1) board.mark('h7', red, 1.2 * trapOn * (1 - trapOff) * (0.6 + 0.4 * Math.sin(t * 20)));
    // the gap: d6 lights between the two cream pawns, the rook's line runs through it
    const gapOn = seg(t, T.finds - 0.05, T.finds + 0.12);
    const gapOff = seg(t, T.game, T.game + 0.3);
    if (gapOn > 0 && gapOff < 1) board.mark('d6', GH.teal, 2.2 * gapOn * (1 - gapOff));
    W.gapArrow.set({ from: 'd1', to: 'd7', grow: easeOutExpo(seg(t, T.finds, T.gap)) * (1 - gapOff), alpha: 0.9 });
    // mate: the king's square flares
    if (t > T.game) board.mark('g8', red, 2.4 * hit(t, T.game + TOPPLE_AFTER_GAME, 0.5) + 0.35 * seg(t, T.game, T.game + 0.5));
    board.set({ dim: sp.shot === 'slam' ? 0.35 : 0, sheen: SHEEN_AT[sp.shot] });

    const cam = camFor(ctx, S, sp, t);

    // ---- the dictionary card and the placard (CARD shot; ch3 also SAME and VAULT)
    const cs = cardSet(P);
    const fm = flipMotion(t, [T.wants1 + FLIP_AFTER_WANTS, T.wants2 + FLIP_AFTER_WANTS]);
    const cardShow = sp.shot === 'card';
    // ch3: the card comes back on "Call it what you want" (flips to the definition) and is stamped on "want"
    const ch3Card = v === 2 && (sp.shot === 'same' || (sp.shot === 'vault' && t > T.hard6 - ENDCARD_FALL - 0.02));
    W.card.group.visible = cardShow || ch3Card;
    W.card.block.visible = false;
    if (cardShow) {
      // sweep 7: the card stands on a brass display stand on the table and turns on its swivel (it rose up through the
      // table and hung with its foot at the board frame's height, neither standing nor floating)
      W.card.group.position.copy(cs.card);
      W.card.group.rotation.set(0, cs.cardYaw, 0);
      W.card.setStand((cs.card.y - TABLE_Y) / CARD_SCALE - CARD_SIZE.h / 2 - STAND.footH);
      W.card.set({ seq: ['back', 'def', 'use'], flip: fm.flip, bend: fm.bend * CARD_FLEX, ticks: [0, 0, 0, 0], glow: 0.1 * fm.kick });
    } else if (ch3Card) {
      W.card.setStand(null);
      const f3 = flipMotion(t, [T.call4 + 0.18]);
      const st = stampMotion(t, T.want4 + STAMP_AFTER_WANT);
      if (sp.shot === 'same') {
        // the card lies on the table in front of the board; the stamp comes straight down onto it
        const at = STAMP_AT(P);
        // sweep 10 r3: once the flip has landed, the card turns about its long axis in its settle, so a tilted card's low edge rests on the table instead of
        // sinking into it (the flip's settle tilts it ~9 degrees after it lands: its left half went under the table for
        // three frames, 175.27-175.33, a hard black edge across the headword)
        const tilt = t < T.call4 + 0.18 ? 0 : Math.abs(Math.sin(Math.PI * clamp01(f3.flip))) * (CARD_SIZE.w / 2) * CARD_SCALE * CARD_REST_K;
        W.card.group.position.copy(at).add(V3(0, Math.max(tilt, f3.lift * 0.25 + (1 - easeOutExpo(seg(t, sp.t0, sp.t0 + 0.3))) * 1.6), 0));
        W.card.group.rotation.set(-Math.PI / 2, 0, P ? 0 : 0.05);
        W.card.block.visible = st.visible;
        // the block comes down where the ink lands (STAMP_ON_CARD, the card's lower right), turned with it
        W.card.block.position.copy(at).add(V3(STAMP_ON_CARD.x * CARD_SCALE, 0.01 + st.drop * 2.6, -STAMP_ON_CARD.y * CARD_SCALE));
        W.card.block.rotation.set(0, 0.11 + (P ? 0 : 0.05), 0);
        const bk = CARD_SCALE * STAMP_ON_CARD.k;
        W.card.block.scale.set(bk * (1 + st.squash * 0.05), bk * (1 - st.squash * 0.16), bk);
      } else {
        // the ending: the stamped card stands in the vault beside the new queen
        const at = ENDCARD(P);
        const fall = seg(t, T.hard6 - ENDCARD_FALL, T.hard6);
        const dt = t - T.hard6;
        const dy = dt < 0 ? (1 - fall * fall) * ENDCARD_DROP : 0.05 * Math.abs(Math.sin(dt * 13)) * Math.exp(-dt * 8);
        W.card.group.position.copy(at.pos).add(V3(0, dy, 0));
        W.card.group.rotation.set(0, at.yaw, 0);
        W.card.group.scale.setScalar(CARD_SCALE * at.scale);
        // its stand's foot on the board's surface (y 0)
        W.card.setStand(at.pos.y / (CARD_SCALE * at.scale) - CARD_SIZE.h / 2 - STAND.footH);
      }
      W.card.set({ seq: ['use', 'def'], flip: f3.flip, bend: f3.bend, stamp: st.stamp, glow: 0.12 * st.kick });
    }
    if (!ch3Card || sp.shot === 'same') W.card.group.scale.setScalar(CARD_SCALE);
    const plShow = cardShow ? seg(t, T.doesnt - PLACARD_RISE, T.doesnt) : 0;
    W.placard.set({
      pos: cs.placard,
      yaw: cs.placardYaw,
      show: plShow,
      since: t - T.doesnt,
      floorY: TABLE_Y,
      slide: P ? PLACARD_SLIDE.port : PLACARD_SLIDE.land,
      handOut: seg(t, T.doesnt + PLACARD_LET_GO, T.doesnt + PLACARD_LET_GO + PLACARD_HAND_OUT),
      strike: easeOutExpo(seg(t, T.itw2 - 0.02, T.itw2 + 0.16)),
      fix: seg(t, T.wants2 + FLIP_AFTER_WANTS - 0.05, T.wants2 + FLIP_AFTER_WANTS + 0.18),
      t,
      shake: hit(t, T.itw2, 0.2),
    });

    // ---- the name / result plates (SAME)
    const sameOn = sp.shot === 'same';
    const flipAt = [T.what4, T.want4];
    const flip = flipAt.reduce((a, x) => a + easeInOutCubic(seg(t, x - 0.09, x + 0.09)), 0);
    W.plates.set({
      pos: P ? V3(2.3, 2.1, -4.6) : V3(2.05, 1.62, -4.7),
      yaw: -0.42,
      show: sameOn && v < 2 ? seg(t, sp.t0, sp.t0 + 0.32) : 0,
      flip,
      stamp: seg(t, T.same - 0.04, T.same + 0.1),
      scale: P ? 0.6 : 0.78,
    });

    // ---- slam type
    const slamL = slamLayout(W, P, v);
    const slamT = S.slam;
    const slamSwell = sp.shot === 'slam' ? swell(t, [slamT.it, slamT.went, slamT.hard, slamT.it2, slamT.went2, slamT.hard2, ...slamT.echoes], SLAM_GLOW.tau, SLAM_GLOW.attack) : 0;
    W.slam.set(t, slamT, slamL, SLAM_GLOW.face * slamSwell);

    // ---- vault
    const rise = [seg(t, T.locked, T.locked + WALL_RISE), seg(t, T.inside, T.inside + WALL_RISE), seg(t, T.test, T.test + WALL_RISE), seg(t, T.inside + 0.06, T.inside + 0.06 + WALL_RISE)];
    const vaultOn = sp.shot === 'vault';
    W.vault.group.visible = vaultOn;
    const breachT = breachAt(T);
    if (vaultOn)
      W.vault.set({
        rise,
        t,
        lock: easeInOutCubic(seg(t, T.test, T.test + 0.6)),
        crack: v === 0 ? easeOutExpo(seg(t, T.hard6, T.hard6 + 0.5)) : 0,
        crackU: 0.86,
        // ch2 / ch3: the agents break the far wall
        breach: v > 0 ? [{ wall: 0, u: 0.5 + BREACH_X / 10, v: 0.35, t0: breachT, radius: 0.85 }] : [],
      });

    // ---- stage + light
    W.stage.set({ t, wallGlow: sp.shot === 'slam' ? 0.22 + SLAM_GLOW.wall * slamSwell : sp.shot === 'open' ? 0.03 : 0.05, bars: sp.shot === 'slam' ? (SLAM_BARS_IN > 0 ? seg(t, sp.t0, sp.t0 + SLAM_BARS_IN) : 1) : sp.shot === 'same' ? 0.6 : 0.25, barShift: 2 * Math.sin(t * 0.7) });
    const L = W.lights;
    const sub2 = { k: sub.k, n: sub.n };
    W.breachBeam.set({ from: V3(0, 1, 0), to: V3(0, 0, 0), radius: 1, amt: 0 });
    /** spot power for an illuminance E at its target (inverse square) */
    const pw = (a: THREE.Vector3Like, b: THREE.Vector3Like, E: number) => E * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
    const K = LIGHT;
    switch (sp.shot) {
      case 'open': {
        const snap = seg(t, T.start, T.start + 0.12);
        const kp = V3(...KEY_AT.open.pos);
        const kt = sq('c5');
        const rp = V3(-1.0, 2.4, -8.0);
        const rt = sq('c5').add(V3(0, 1.0, 0));
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key * KEY_AT.open.lift) * snap, angle: 0.34, penumbra: 0.45, blinds: 1, color: 0xfff0d8 },
          rim: { pos: rp, target: rt, power: pw(rp, rt, K.rim), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: V3(-4.5, 5, -3.5), target: sq('a7'), power: pw(V3(-4.5, 5, -3.5), sq('a7'), 1.4) * threatOn, color: 0xff6a50, angle: 0.16, penumbra: 0.6 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 3.4, amt: 0.022 * snap, time: t });
        break;
      }
      case 'card': {
        const kp = V3(-4.2, 6.2, 11.5);
        const kt = V3(0, 0.9, 6.0);
        const rp = V3(2.5, 4.5, -1.5);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.keyPaper), angle: 0.42, penumbra: 0.4, blinds: 1, color: 0xfff0d8, soft: 0.25 },
          rim: { pos: rp, target: V3(0, 1.6, 6.2), power: pw(rp, V3(0, 1.6, 6.2), K.rim * 0.8), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: V3(-2, 7, 1), target: sq('d4'), power: pw(V3(-2, 7, 1), sq('d4'), 1.2), color: 0xffe0c0, angle: 0.22, penumbra: 0.6 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 2.4, amt: 0, time: t });
        break;
      }
      case 'moves': {
        const kp = V3(...KEY_AT.moves.pos);
        const kt = V3(1.6, 0, -1.0);
        const rp = V3(4.5, 2.6, -9.5);
        const fp = V3(3.2, 7.5, 3.2);
        const ft = game.posOf('d4', t);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key * KEY_AT.moves.lift), angle: 0.5, penumbra: 0.4, blinds: 0.75, color: 0xfff0d8 },
          rim: { pos: rp, target: V3(1.6, 1.1, -1), power: pw(rp, V3(1.6, 1.1, -1), K.rim), color: 0x4d7dff, angle: 0.42, penumbra: 0.8 },
          fill: K.fill,
          sweep: [{ pos: fp, target: ft, power: pw(fp, ft, 1.0), color: 0xffe6c8, angle: 0.13, penumbra: 0.5 }],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 5.5, amt: 0.012, time: t });
        break;
      }
      case 'same': {
        if (v === 2) {
          const kp = V3(-3.5, 7.0, 9.5);
          const kt = STAMP_AT(P);
          const rp = V3(2.0, 3.0, 2.0);
          L.set({
            key: { pos: kp, target: kt, power: pw(kp, kt, K.keyPaper) * (1 + 0.5 * hit(t, T.want4 + STAMP_AFTER_WANT, 0.15)), angle: 0.4, penumbra: 0.4, blinds: 1, color: 0xfff0d8, soft: 0.25 },
            rim: { pos: rp, target: kt, power: pw(rp, kt, K.rim * 0.15), color: 0x4d7dff, angle: 0.3, penumbra: 0.8 },
            fill: K.fill,
            sub: sub2,
          });
          W.beam.set({ from: kp, to: kt, radius: 2, amt: 0, time: t });
          break;
        }
        const kp = V3(6.0, 8, 2.5);
        const kt = V3(2.3, 0.6, -3.8);
        const rp = V3(0, 2.6, -11);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key), angle: 0.4, penumbra: 0.4, blinds: 1, color: 0xfff0d8 },
          rim: { pos: rp, target: V3(2.4, 1.2, -3.5), power: pw(rp, V3(2.4, 1.2, -3.5), K.rim), color: 0x4d7dff, angle: 0.4, penumbra: 0.8 },
          fill: K.fill,
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 2.8, amt: 0.018, time: t });
        break;
      }
      case 'slam': {
        const dz = v === 2 ? V3(0, 0.5, -6.1) : V3(0, 0, 0);
        const kp = V3(-5.5, 7, 17).add(dz);
        const kt = V3(0, 1, 6.6).add(dz);
        const rp = V3(0, 3.6, 1.0).add(dz);
        const s1 = V3(-9, 10, 4);
        const s2 = V3(9, 10, 4);
        const u = seg(t, sp.t0, sp.t1);
        const w1 = V3(-6 + 12 * u, 6, -24);
        const w2 = V3(6 - 12 * u, 6, -24);
        L.set({
          key: { pos: kp, target: kt, power: pw(kp, kt, K.key * 1.1) * (1 + SLAM_GLOW.key * slamSwell), angle: 0.42, penumbra: 0.35, blinds: 0.5, color: 0xfff0d8, soft: 0.5 },
          rim: { pos: rp, target: V3(0, 1.9, 6.6).add(dz), power: pw(rp, V3(0, 1.9, 6.6).add(dz), K.rim * 1.2), color: 0x4d7dff, angle: 0.5, penumbra: 0.7 },
          fill: K.fill,
          sweep: [
            { pos: s1, target: w1, power: pw(s1, w1, 1.6), color: 0xffd8b0, angle: 0.16, penumbra: 0.4 },
            { pos: s2, target: w2, power: pw(s2, w2, 1.6), color: 0xffd8b0, angle: 0.16, penumbra: 0.4 },
          ],
          sub: sub2,
        });
        W.beam.set({ from: kp, to: kt, radius: 4, amt: 0, time: t });
        break;
      }
      case 'vault':
      default: {
        const kp = V3(...KEY_AT.vault.pos);
        const kt = V3(0.5, 0, -1);
        const rp = V3(4, 7, -11);
        const breachT = breachAt(T);
        const open = v > 0 ? seg(t, breachT, breachT + 0.25) : 0;
        // ch3: the key narrows to a spotlight on the marching pawn, then on the new queen
        const pz = v === 2 ? S.game.posOf('e2', t) : kt;
        const spot = v === 2 ? smooth(seg(t, T.test, T.test + 0.8)) : 0;
        const kpos = mix3(kp, V3(pz.x - 1.2, 9.5, pz.z + 2.5), spot);
        const ktgt = mix3(kt, pz, spot);
        // the light of the outside pours in through the hole the agents made
        const op = V3(BREACH_X, 1.4, -14);
        const ot = V3(BREACH_X, 0.3, 1.5);
        L.set({
          key: { pos: kpos, target: ktgt, power: pw(kpos, ktgt, K.key * KEY_AT.vault.lift * (1 + 1.6 * spot)) * (1 + (v === 2 ? 2.5 * hit(t, T.hard6, 0.35) : 0)), angle: lerp(0.52, 0.16, spot), penumbra: lerp(0.35, 0.5, spot), blinds: 0.25 * (1 - spot), color: 0xfff0d8 },
          rim: { pos: rp, target: V3(1, 1, -2), power: pw(rp, V3(1, 1, -2), K.rim * 0.8), color: 0x4d7dff, angle: 0.5, penumbra: 0.8 },
          fill: K.fill * (0.7 - 0.4 * spot),
          sweep: [{ pos: op, target: ot, power: pw(op, ot, 2.6) * open, color: 0xbfd4ff, angle: 0.22, penumbra: 0.6 }],
          sub: sub2,
        });
        W.beam.set({ from: v === 2 ? kpos : kp, to: v === 2 ? ktgt : kt, radius: lerp(5.8, 1.6, spot), amt: 0.02 + 0.03 * spot, time: t });
        W.breachBeam.set({ from: V3(BREACH_X, 1.6, -11), to: V3(BREACH_X * 0.5, 0, 1.5), radius: 3.2, color: 0xbcd2ff, amt: 0.09 * open * (v === 2 ? 1 - 0.7 * seg(t, T.hard6 - 0.5, T.hard6) : 1), time: t });
        break;
      }
    }

    // ---- camera
    ctx.cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap, roll: cam.roll ?? 0 });

    // ---- grade
    const G = ctx.cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.flash = 0;
    G.ao = LOOK.ao;
    G.aoAngle = LOOK.aoAngle;
    G.contact = LOOK.contact;
    G.film = LOOK.film;
    G.contactLight = world?.lights.key;
    if (sp.shot === 'slam') G.bloom = 0.38 + SLAM_GLOW.bloom * slamSwell;
    if (sp.shot === 'open') G.fade = 1 - seg(t, T.start, T.start + 0.1);
    if (sp.shot === 'vault' && v > 0) {
      // the wall gives (ch2, ch3) and the pawn becomes a queen (ch3)
      const br = kick(t, breachAt(T), BREACH_GLOW.tau, BREACH_GLOW.attack);
      const pr = v === 2 ? kick(t, T.hard6 + 0.12, BREACH_GLOW.tau, BREACH_GLOW.attack) : 0;
      G.exposure = GRADE.exposure + BREACH_GLOW.exposure * br + BREACH_GLOW.promoExposure * pr;
      G.bloom = GRADE.bloom + BREACH_GLOW.bloom * br + BREACH_GLOW.promoBloom * pr;
      if (v === 2) G.bloomCap = PROMO_BLOOM_CAP;
    }
  },
  hud(ctx, t) {
    const S = states.get(ctx.id);
    if (!S || !world) return;
    const T = S.T;
    const sp = spanAt(S, t);
    const cin = ctx.cin;
    const c = cin.hud;
    // 9:16: the read-along's ground, under every other HUD mark
    if (cin.portrait) lyricGround(c, cin.W, cin.H, GROUND_P[sp.shot][T.v], GROUND_TOP_P);
    else if (T.v === 2 && sp.shot === 'vault') lyricGround(c, cin.W, cin.H, LOCKED_GROUND_L.a * (1 - smooth(seg(t, T.test + LOCKED_GROUND_L.out[0], T.test + LOCKED_GROUND_L.out[1]))), LOCKED_GROUND_L.top);
    frameMarks(c, cin.W, cin.H, 0.45);
    // the slate at the HUD's phone size (hud-type.ts; was 11 px, faint)
    mono(c, HUD_TYPE.fine, 500);
    c.fillStyle = HUD.dim;
    const chap = CHORUS.chapter[(['ch1', 'ch2', 'ch3'] as const)[T.v]];
    // a soft card where it falls on the board's rim and its pieces (ch3's card and vault shots, sweep 8)
    const slateW = Math.max(c.measureText(SHARED.slate).width, c.measureText(chap).width);
    if (T.v === 2 && (sp.shot === 'same' || sp.shot === 'vault')) hudBacking(c, 64, 66 - HUD_TYPE.fine * 0.8, 64 + slateW, 66 + HUD_TYPE.fine * HUD_TYPE.lead + HUD_TYPE.fine * 0.25, 0.85);
    c.fillText(SHARED.slate, 64, 66);
    c.fillText(chap, 64, 66 + HUD_TYPE.fine * HUD_TYPE.lead);
    const P = cin.portrait;
    if (sp.shot === 'open') {
      const a = seg(t, T.call1 + 0.2, T.call1 + 0.4) * (1 - seg(t, sp.t1 - 0.15, sp.t1));
      const q = cin.project(S.game.piece('d4').anchor('head'));
      const k = Math.max(P ? 1.5 : 1.35, CALLOUT_MIN_K);
      // the label goes toward the frame's middle, so it never leaves it
      const side = (x: number, d: number) => (x > cin.W * 0.62 ? -d : d);
      if (q.visible) noteCallout(c, q.x, q.y, 34, q.x + side(q.x, P ? 120 : 150), q.y - (P ? 180 : 120), CHORUS.threat.queen, CHORUS.threat.queenSub, a, HUD.red, k);
    }
    if (T.v === 2 && sp.shot === 'vault') {
      // the chess rule, tagged on the new queen
      const a = seg(t, T.hard6 + 0.3, T.hard6 + 0.55);
      const q = cin.project(S.game.piece('e2').anchor('head'));
      if (q.visible && a > 0) {
        // 9:16: above the queen on the wall, between the quote and the card (sweep 8: at the frame's foot it lay over the read-along)
        if (P) noteCallout(c, q.x, q.y, 34, RULE_X_P, q.y - RULE_UP_P, CHORUS.rule.label, CHORUS.rule.text, a, HUD.blue, Math.max(1.95, CALLOUT_MIN_K));
        else noteCallout(c, q.x, q.y, 34, q.x + 130, q.y + 170, CHORUS.rule.label, CHORUS.rule.text, a, HUD.blue, CALLOUT_MIN_K);
      }
      // the quiet card: a paraphrase of the chapter's last line
      coda(cin, seg(t, T.test + CODA_AFTER_TEST, T.test + CODA_AFTER_TEST + 0.6));
    }
  },
  lyrics(ctx, t) {
    const S = states.get(ctx.id);
    if (!S) return undefined;
    const sp = spanAt(S, t);
    const P = ctx.cin.portrait;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.8);
    switch (sp.shot) {
      case 'slam':
        return { mode: 'quiet', place: P ? 0.92 : 0.92, theme: 'night', pulse, parens: ECHO_PARENS };
      case 'card':
        return { place: P ? 0.9 : 0.9, theme: 'night', pulse, parens: ECHO_PARENS };
      case 'open':
        // ch2's first word overlaps verse 1's last line: the lyric kit lifts the outgoing line out of the way
        return { place: P ? 0.86 : 'low', theme: 'night', pulse, parens: ECHO_PARENS };
      case 'vault':
        // sweep 10 r3, 16:9: a touch left of centre, so the line's end stays on the squares (it ran onto the rail and
        // over its rank numeral at 36 s)
        return { place: P ? 0.86 : 'low', x: P ? 0.5 : VAULT_LYRIC_X, theme: 'night', pulse, parens: ECHO_PARENS };
      default:
        return { place: P ? 0.86 : 'low', theme: 'night', pulse, parens: ECHO_PARENS };
    }
  },
};
export default section;
