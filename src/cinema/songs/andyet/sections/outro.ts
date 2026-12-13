import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { HUD, callout, frameMarks, mono } from '../../../hud.ts';
import { easeInOutCubic, hit, lerp, seg, smooth } from '../../../kit/anim.ts';
import {
  CANDLES,
  GODS,
  GT,
  SEAT_ANGLE,
  SQ,
  TRACK,
  TRACK2,
  attachGodTable,
  getGodTable,
  lerpCam,
  seatSurface,
  humanRest,
  shoot,
  square2Pos,
  type CamPose,
  type GodId,
  type GodTable,
  type MaskPose,
} from '../../../heroes/godtable.ts';
import { Piece } from '../../../heroes/pieces.ts';
import { LightPlayer } from '../../../heroes/lightplayer.ts';
import { AI_BOX, RuledLight, boxAt, brackets, flashAt, groundLine, pickPlace, pieceBox, reticle, strike, tethers } from '../../../heroes/ay-aimove.ts';
import { OUTRO, SHARED } from '../copy.ts';
import { HUMAN_CARVED } from './table-masks.ts';

/**
 * OUTRO (173.85–209.81) · "Said the AI". The exact mirror of the intro.
 * Book: Ch. 1's parable told again from the other seat. The hominid-god's
 * first line, "It's going to take me a few more moves, but I think I've got
 * this game in the bag", is now the machine's; and we are the gods in the
 * confused silence, peering at the board, trying to see what we missed.
 *
 * Shots (hits keyed to the aligned words, by text; fallbacks in FB):
 *  1 ember   173.85–~175.6  the ape-god's candle is out: its wick smokes, a last ember; past it the
 *                           dark table, only the board (gone cold blue) and the new player glow
 *  2 move    "It's going to take me a few more moves."  behind the target square, the new player
 *                           beyond the board. It has no hands and never lifts a finger: it moves by RULED
 *                           LIGHT (heroes/ay-aimove.ts). On "It's" brackets select its piece and four ruled
 *                           tethers run from its brain to them; on "going to take" the route draws itself
 *                           on the board to the bright spiral's first square; the piece follows it exactly
 *                           (straight up, across, down) and lands on "moves"; the plan runs on, faint, over
 *                           the next squares ("a few more moves")
 *  3 bag     "But I think I've got this game in the bag."  low by the pieces, the figure beyond; from
 *                           "think" one ruled line rules its way from the brain across the board and taps
 *                           it beside the piece on "bag" (the ape-god's index tap, as light); the planned
 *                           squares light; silence
 *  4 peer    184–~194.5  the confused silence, ours now: the human masks beside the old, dark god
 *                           masks (lowered in by the final chorus) lean in one after another and peer; the camera orbits low
 *                           round the AI piece under their gaze; their porcelain faces lit from below by its cube (PEER_SRC);
 *                           the focus racks out to them and back to the pieces as they peer (PEER_LENS, the intro's mirror)
 *  5 crane   ~194.5–207  a slow crane up and away: the whole table, the candles out, one blue
 *                           figure, the bright spiral climbing off the board; the end card
 *  6 said    "(Said the AI)"  the AI nameplate at the new player's seat lights; the ember dies; fade
 *
 * Words on screen: copy.ts SHARED.endCard (+ TABLE.plates.new, the AI nameplate). Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning (seconds)
/** fallbacks, used only if a word is missing from the timing (the aligned take's own values) */
const FB = { start: 173.854, its: 175.84, going: 176.0, take: 176.28, moves: 177.42, but: 178.04, I: 181.48, think: 181.6, bag: 183.64, close: 189.17, crane: 194.5, said: 207.44, end: 209.81 };
/** shot 1 → 2 cut, this long before "It's" */
const MOVE_CUT_LEAD = 0.3;
/**
 * THE AI'S MOVE (no hands: ruled light from its brain; heroes/ay-aimove.ts).
 * On "It's" + SELECT the brackets snap round the piece; the tethers leave the brain on "It's" + TETHER_LEAD and
 * take TETHER_DUR to reach them. The route draws over ["going" + ROUTE[0], "take" + ROUTE[1]], the target reticle
 * round "take". The piece lifts on "take" + MOVE_FROM and lands on "moves" (pick-and-place, LIFT metres up).
 * The tethers let go RELEASE after "moves" (back into the brain over RELEASE_BACK); the brackets go with them.
 * "A few more moves": the plan runs on along the bright spiral (a ruled route through its squares) to ghost brackets on
 * GHOST_SQ, each jump longer than the last (it speeds up). Each leg draws from "moves" + GHOST_AT, GHOST_STEP apart, at
 * GHOST_ALPHA; the route stays on the board, fainter (GHOST_PEER), while we peer (the ghost brackets go: they crowded the
 * peer), and goes in the crane.
 * GHOST_SQ must stay on the near side of the spiral: squares 8 and up sit behind the AI piece in the bag shot, so the
 * tap on "bag" (the last of them) would land out of sight.
 */
const SELECT = [0.0, 0.16] as const;
const TETHER_LEAD = 0.02;
const TETHER_DUR = 0.3;
const ROUTE = [0.0, 0.0] as const;
const MOVE_FROM = 0.04;
const LIFT = 0.16;
const RELEASE = 0.14;
const RELEASE_BACK = 0.45;
const GHOST_SQ = [2, 4, 6];
const GHOST_AT = 0.12;
const GHOST_STEP = 0.16;
const GHOST_ALPHA = 0.5;
const GHOST_PEER = 0.16;
/** line weights (px at 1080): tethers, the route, brackets and reticles (heavy enough to read on a phone) */
const W_TETHER = 2.0;
/** the tethers' brightness: landscape sees the four nearly edge-on (they stack into one ruled beam), portrait fans them out */
const TETHER_ALPHA = { L: 0.6, P: 0.95 };
const W_ROUTE = 2.4;
const W_MARK = 1.9;
/** the move's camera: behind the target square, the player beyond the board (az = θ round the table, r, height, fov, aperture; aim = metres from the piece toward the player) */
const MOVE_CAM = { az: 4.75, r: 3.4, y: 1.45, push: 0.25, fov: 44, ap: 0.008, aim: 1.15, aimY: 0.12 };
const MOVE_CAM_P = { az: 3.62, r: 2.75, y: 2.35, push: 0.1, fov: 58, ap: 0.008, aim: 1.2, aimY: 0.05 };
/** shot 2 → 3 cut, this long after "moves" */
const BAG_CUT_AFTER = 1.2;
/** the tap: one ruled line leaves the brain on "think" + STRIKE_LEAD, rules across the board at constant speed and
 * taps the END of its plan (bright-spiral square TAP_SQ) on "bag"; it holds STRIKE_HOLD and runs back over STRIKE_BACK.
 * The planned squares light one after another from "bag", LIGHT_STEP apart. */
const STRIKE_LEAD = 0.0;
const STRIKE_HOLD = 0.35;
const STRIKE_BACK = 0.6;
const TAP_SQ = GHOST_SQ[GHOST_SQ.length - 1];
const LIGHT_STEP = 0.11;
/** in the bag shot the AI piece's own light is held down a little (it sits close to the lens); in the move too, so its
 * lattice reads while it travels instead of blowing out */
const AI_LIGHT_BAG = 0.75;
const AI_LIGHT_MOVE = 0.6;
/** the camera's kick when the tap lands (metres) */
const BAG_KICK = 0.012;
/** portrait: how far the bag shot's aim leans toward the tap point (0..1) */
const BAG_LEAN_P = 0.3;
/** the confused silence: the human masks (lowered in by the final chorus) lean in one every LEAN_STEP from LEAN_FROM, peer from PEER_AT */
const LEAN_FROM = 185.6;
const LEAN_STEP = 1.27;
const LEAN_ORDER: GodId[] = ['whale', 'scorpion', 'bacteria', 'redwood', 'smallpox', 'tiger'];
const PEER_AT = 192.0;
/** the peer orbit: camera azimuth round the two pieces (radians; ~π/2 looks across them side by side) */
const PEER_AZ = [1.2, 2.0] as const;
/** in the peer and the crane the AI piece's own light is held down so its lattice reads (and the bloom with it) */
const AI_LIGHT_PEER = 0.6;
const BLOOM_PEER = 0.6;
/**
 * the peer and the crane's light (sweep 7: ~20 s of grey masks over a dim board, the plainest long hold). The candles are
 * out, so the cold light we're left with does the work, as the warm board did for the gods in the intro's peer: the
 * board's glow rises (board; it under-lights the leaning human masks in Cherenkov blue), and the oculus beam opens
 * over the table (moon; the dust motes drift in it); the masks' own cold fill drops to `fill` (x their lean light) so the
 * board's light from below models the faces. All ease in over `in` s from the orbit's start and hold.
 * aimUp: the orbit aims this much higher (m, 16:9 / 9:16) so the leaning masks stand in the frame, not cut by its top.
 */
const PEER_LOOK = { board: 1.6, moon: 0.8, fill: 0.42, in: 2.5, aimUp: [0.14, 0.1] as const };
/**
 * the glow we peer into (sweep 7, fourth pass): the human masks are lit from below and in front by the AI's cube, the
 * one bright thing on the table, the way a face is lit by a screen in a dark room: under the chin and the cheeks, a
 * glaze highlight on the porcelain, a thin cold rim, the oculus silvering the crown. `col` x `k` (eased in with
 * PEER_LOOK.in); `y` = the source's height over the cube's foot (m): below the board, as the cube and the lit board
 * under it light them together, so the light comes up under the chin and the brows, not flat from the front. Only the outro sets it (ch3's swap shares the masks and keeps its candlelight).
 */
const PEER_SRC = { col: new THREE.Color(0.2, 0.36, 0.72), k: 1.1, y: -0.9 };
/**
 * THE LAST SHOT'S ROOM (sweep 10 round 4; critic4 defect 3 and AAA gap 1: 25 s of a dim blue floor, the cube, a tiny piece
 * and two faces in black). It goes with the carved human masks (table-masks.ts HUMAN_CARVED): `?hmask=0` on the URL shows
 * the before (the porcelain faces under the cube's light from below, the hall near black, the masks in the top-down end).
 *   hall, moon   the rotunda behind the table in the oculus's cold light (its floor, columns and plinths: depth behind
 *                the masks) and the beam with its dust; eased in with PEER_LOOK.in (were 0.55 and PEER_LOOK.moon)
 *   fill         the masks keep their own warm key through the peer (was PEER_LOOK.fill): one material in every shot
 *   src          the cube's blue on them is a faint cool edge, never a light from below (was PEER_SRC.k)
 *   ember        the ape-god's wick is the last warm light: a small warm rim on the human piece from its side (keep
 *                `power` low: at 0.4 the lacquer mirrored it as a hot orange spot at the pieces' feet in 9:16)
 *                (`power`, `range` m, `up` m over the board, `out` m from the piece toward the wick); it dies with the ember
 *   hoist        the masks are hoisted back up into the dark on their chains as the crane lifts, so the last frames hold the
 *                board, the AI and its line, and no mask is seen from above or cut by the frame: from `after` s past the
 *                crane's start, one every `step` s in LEAN_ORDER, each over `dur` s (godtable lifts a mask 6 m at show 0)
 */
const ROOM = {
  hall: 1.4,
  moon: 1.0,
  fill: 0.95,
  src: 0.22,
  ember: { col: new THREE.Color(1.0, 0.56, 0.24), power: 0.16, range: 0.45, up: 0.26, out: 0.22 },
  hoist: { after: 0.4, step: 0.22, dur: 5.6 },
};
/**
 * the crane out through the oculus beam (sweep 10 round 8, critic8 defect 4): the beam is an open shell of light round the
 * table; the orbit runs inside it and the crane backs out through it at about 200.5, where its near wall came over the
 * whole frame in one frame (mean luma 23.6 to 39.0, a pale blue veil). The shell now fades out within `d` metres of the
 * lens (godtable beamNear), eased in over `in` s from the crane's start, so the veil gathers as the camera pulls away;
 * from the crane's end the fade eases back to none over `out` s, so the end frame keeps the whole veil it had.
 * `?beamnear=0` shows the before.
 */
const BEAM_NEAR_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('beamnear') !== '0';
const BEAM_NEAR = { d: 3.2, in: 1.5, out: 2.5 };
/**
 * the masks' name, once (critic4 defect 3: "nothing names them"): a callout on one human mask in the peer, as THE APE-GOD
 * names the hand in the intro (copy.ts OUTRO.humanGods). `after` s past the orbit's start, held `hold` s (16:9 / 9:16:
 * the narrow frame waits until its mask has swung whole into view); the mask is the one nearest `x` (fraction of the
 * frame width) at the tag's middle, chosen once from the camera's path.
 */
// (sweep 10 round 8, critic8 defect 12: the tag was 12 to 16 px tall at 1080, and 9:16's lit while its mask was still half
// outside the left edge. `k` 1.5 to 2.5; 9:16's `after` 3.0 to 4.3 and `hold` 3.8 to 2.8. `?tagsize=0` shows the before)
const TAG_BIG_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('tagsize') !== '0';
const NAME_TAG = { after: { L: 1.3, P: TAG_BIG_ON ? 4.3 : 3.0 }, hold: { L: 4.6, P: TAG_BIG_ON ? 2.8 : 3.8 }, x: { L: 0.36, P: 0.4 }, col: '#E8B860', k: TAG_BIG_ON ? 2.5 : 1.5 };
/**
 * the peer's lens (the mirror of the intro's peer): the focus racks out to the human masks as they lean in, the two
 * pieces soft in the foreground, and back to the pieces as the masks peer down at them. `ap` aperture; the rack out
 * runs over [orbit start + out[0], + out[1]] s, back over [PEER_AT + back[0], PEER_AT + back[1]].
 */
const PEER_LENS = { ap: 0.011, out: [0.9, 2.7] as const, back: [0.4, 1.9] as const };
/**
 * the close (sweep 7, fifth pass): between the orbit and the crane we cut to one human mask's face as it peers, close,
 * dark round it: the porcelain lit from below by the cube, and the cube itself mirrored in the
 * glaze (we look straight at the AI's move and see only its reflection). The cut in is `T.close` (CLOSE_BAR: the
 * downbeat of the outro's 7th bar, in the choir's "ahh"); the cut out is the crane's (`T.crane`). `mask` = whose face (the whale's leans
 * in first, so it is still when we cut, and it peers on PEER_AT). The camera stands `d` m from the leaned face (pushing
 * from d[0] to d[1]) on the line from the face down to the cube, turned `yaw` rad round the face (a 3/4 view; + away from its god's
 * mask, - toward it: then the god's dark mask, its jaw lit by the board, stays out of frame) and `tilt` rad up; the
 * frame's centre sits `lead` m past the face, the way it looks (16:9 / 9:16: the face a little off centre, looking into the frame) and `aim` m above it; `track` = how much of the face's own
 * peer the frame follows (0 = none, 1 = locked) and `follow` how much of it the camera itself rides along (so the face
 * leaning in as it peers grows a little in the frame, not out of it); fov (16:9 / 9:16) and aperture.
 */
const CLOSE = { mask: 'whale' as GodId, d: [2.6, 2.4] as const, yaw: -0.75, tilt: 0.0, lead: { L: 0.35, P: 0.05 }, aim: 0.1, track: 1.0, follow: 0.5, fov: { L: 24, P: 38 }, ap: 0.014 };
/**
 * the cube in the glaze: the human masks' porcelain mirrors the AI piece's lattice cube (heroes/ay-masks.ts traces the
 * reflected view ray against its box). The close's masks only: in the peer and the crane the box shrank to a hard pinpoint
 * (a bright dot on the brow, specks at the lips: sweep 7's gating check), so the wides keep the glaze's soft point highlight.
 * `k` = its radiance in the glaze (x the cube's blue, eased in with PEER_LOOK.in); `grow` = the mirrored box over the
 * piece's selection box (AI_BOX: the lattice and its glow).
 */
const MIRROR = { k: 30, grow: 1.25 };
/**
 * the close's light (a per-shot cheat, the way a close is relit on set; the wides keep PEER_LOOK / PEER_SRC): the cold
 * fill drops to `fill` (x the lean light), the cube's light on the face rises `src` times with a harder terminator
 * (`wrap`; 0.25 in the wides) from lower down (`y` m under the cube's foot; PEER_SRC.y in the wides: the lit board below
 * it), so the face models from below and the crown falls into the dark. `craze` = the glaze's
 * crack network (all the outro's human masks; it fades out below a pixel, so it only reads here). `aoLift` = how far the
 * shell's baked occlusion is lifted toward its rolled rim (the close only: the rim's fillet read as a soft dark stain on
 * the crown's shadow side; ay-masks.ts `uAoLift`).
 */
const CLOSE_LIGHT = { fill: 0.05, src: 1.6, wrap: 0.05, y: -2.0, craze: 1.0, aoLift: 1.0 };
/** the crane's first leg (up off the orbit to the high mid pose) takes this share of the crane; it was 0.35 and peaked at
 *  29 px a frame (16:9) and 47 (9:16); the longer leg keeps it calm */
const CRANE_SPLIT = 0.5;
/**
 * 16:9's end frame (sweep 10 round 10, second run; `?endaim=0` shows the before). The crane's far pose aimed at the
 * table's middle from behind the AI's seat, so from about 201.4 the figure sank to the frame's foot and the film's last
 * image (203.5-209.8) showed only the top of its head and its chair rail: a framing slip. `tgtY` lowers that pose's aim
 * (m; was 0.25) so the camera looks down past the figure: head, shoulders and chair back sit inside the frame, seated
 * with its back to us before the whole lit board, its nameplate in view as "(Said the AI)" lights it, as 9:16's far pose
 * already does. 16:9 only (9:16's far pose is its own and unchanged). The change starts at the crane's second leg
 * (CRANE_SPLIT, about 201.4) and runs to the end; the end card is screen-placed (END_CARD_X) and does not move.
 */
const END_AIM = { tgtY: -0.75 };
const END_AIM_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('endaim') !== '0';
const END_AIM_TRY = typeof location === 'undefined' ? NaN : Number(new URLSearchParams(location.search).get('endaimy') ?? 'NaN');
/** the orbit runs until the crane (`T.crane`), then the crane up and away until the end card */
const ORBIT_LEAD = 0.45;
/**
 * the close's two cuts, keyed to the outro's bar lines (the score's beat map, so they follow the take; never a bare
 * time). The cut in lands CLOSE_LEAD s before the downbeat of the outro's bar CLOSE_BAR (0 = its first bar: the 7th
 * bar, in the choir's "ahh"); the cut out to the crane CRANE_LAG s after the downbeat of bar CRANE_BAR (the 9th). At
 * 30 fps the first close frame is 189.20 and the first crane frame 194.50, as when they were bare times (189.17,
 * 194.5); FB.close / FB.crane are those times, used only if the score has no outro.
 */
const CLOSE_BAR = 6;
/**
 * the close on one human mask (sweep 7, fifth pass) is OFF since sweep 10 round 3: a pale mask with lidded, hollow eyes
 * filled the frame for 5.3 s under the cube's light from below and read as eerie and unexplained (critic3 defect 4; the
 * user has turned down scary faces before). Off, the low orbit holds on to the crane (it already ran its course to
 * `T.crane`, so nothing else moves). true brings the close back (CLOSE, CLOSE_LIGHT, MIRROR still tune it).
 */
const CLOSE_SHOT = false;
const CLOSE_LEAD = 0.09;
const CRANE_BAR = 8;
const CRANE_LAG = 0.09;
/** the end card fades in over [END_CARD_AT, +1.2] */
const END_CARD_AT = 201.5;
/** the end card's centre as a fraction of the frame width (L 16:9, P 9:16). The crane ends with the AI's back of light at
 *  the bottom centre, so the card sits in the dark to its left (centred, it ran into the figure's head) */
const END_CARD_X = { L: 0.28, P: 0.27 };
/** the nameplate lights and the ember dies from "(Said" ; the frame fades to black over [end - a, end - b] */
const FADE = [0.55, 0.05] as const;
/**
 * "(Said the AI)", the song's twist (sweep 10 round 3): its size (the kit's scale; it was 1.0, the smallest lyric in the
 * film: a whisper's echo is drawn at two thirds) and its place (fraction of the frame height, 16:9 / 9:16). With FADE at
 * [0.55, 0.05] the picture holds whole until 209.26, so "AI" (208.14) is lit a full second before the fade (it began at
 * 208.41, 0.3 s after "AI", and was black by 209.4).
 */
/**
 * The bag shot, 178.6-184.1 (sweep 10 round 8, critic8 defect 15): "But I think I've got this game in the bag." is sung over five seconds and
 * its unsung words (dim mono) sat on the lit squares' outlines. A soft dark shade rises under the row: from `from` (fraction of the frame's
 * height; `fromP` in 9:16) to full `k` at `to` / `toP` and below. `?bagshade=0` shows the before.
 */
const BAG_SHADE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('bagshade') !== '0';
const BAG_SHADE = { from: 0.62, to: 0.84, fromP: 0.62, toP: 0.82, k: 0.78 };
const SAID_LYRIC = { scale: 2.0, place: 0.6, placeP: 0.58 };
/** E's bridge leaves these: the player's scale, the pieces' scale and their spots beside NOW */
const PLAYER_SCALE = 1.93;
const PIECE_SCALE = 0.55;
/** the AI piece grows a size on every flip of the final chorus (C's ch3 ends it here) */
const AI_SCALE = 0.92;
const APE_AT = new THREE.Vector3(-0.17, 0, 0.05);
const AI_AT = new THREE.Vector3(0.16, 0, -0.02);
const CHER = new THREE.Color(0.24, 0.48, 1.0);
/** the move is shot from this side of the table (θ), square to the slide */
const MOVE_AZ = 5.25;
/** the grade */
const GRADE = { exposure: 1.3, bloom: 0.46, halation: 0.3, vignette: 0.55, grain: 0.06, contrast: 1.08, lift: [0.0015, 0.002, 0.004] as [number, number, number] };

// ---------------------------------------------------------------- word times
const norm = (s: string) => s.toLowerCase().replace(/[^a-z']/g, '');
type T = typeof FB;
function timesFor(ctx: SectionCtx): T {
  const lines = ctx.clock.linesIn('outro');
  const line = (start: string) => lines.find((l) => norm(l.words[0]?.text ?? '') === start);
  const w = (l: ReturnType<typeof line>, word: string, fb: number) => l?.words.find((x) => norm(x.text) === word)?.t0 ?? fb;
  const l1 = line("it's");
  const l2 = line('but');
  const l3 = line('said');
  const [start, end] = ctx.clock.range('outro');
  // the close's cuts on the outro's bar lines (CLOSE_BAR / CRANE_BAR)
  const sec = ctx.clock.score.sections.find((x) => x.id === 'outro');
  const barAt = (k: number, fb: number) => (sec ? ctx.clock.T(sec.bar + k) : fb);
  return {
    start: start ?? FB.start,
    its: w(l1, "it's", FB.its),
    going: w(l1, 'going', FB.going),
    take: w(l1, 'take', FB.take),
    moves: w(l1, 'moves', FB.moves),
    but: w(l2, 'but', FB.but),
    I: w(l2, 'i', FB.I),
    think: w(l2, 'think', FB.think),
    bag: w(l2, 'bag', FB.bag),
    close: barAt(CLOSE_BAR, FB.close + CLOSE_LEAD) - CLOSE_LEAD,
    crane: barAt(CRANE_BAR, FB.crane - CRANE_LAG) + CRANE_LAG,
    said: w(l3, 'said', FB.said),
    end: end ?? FB.end,
  };
}

// ---------------------------------------------------------------- state
let gt: GodTable | null = null;
let TT: T | null = null;
/** the output frame's time: shots switch on it (never mid-shutter), so a cut frame never averages two shots */
let FT = 0;
let lp: LightPlayer | null = null;
let rl: RuledLight | null = null;
let ai: Piece | null = null;
let ape: Piece | null = null;
const NOW = TRACK[SQ.now].p.clone().setY(GT.tileY);

type Shot = 'ember' | 'move' | 'bag' | 'peer' | 'close' | 'crane';
function shotAt(T: T, t: number): Shot {
  if (t < T.its - MOVE_CUT_LEAD) return 'ember';
  if (t < T.moves + BAG_CUT_AFTER) return 'move';
  if (t < T.bag + ORBIT_LEAD) return 'bag';
  if (t < T.close) return 'peer';
  if (t < T.crane) return CLOSE_SHOT ? 'close' : 'peer';
  return 'crane';
}

/** where the AI piece stands: beside NOW, then moved (pick-and-place: up, across, down) onto the bright spiral's first square */
function aiPos(T: T, t: number) {
  return pickPlace(t, T.take + MOVE_FROM, T.moves, NOW.clone().add(AI_AT), square2Pos(1), LIFT);
}
/** the board point under a bright-spiral square (the route and the reticles lie a hair above it) */
const onSq = (i: number) => square2Pos(i).add(new THREE.Vector3(0, 0.004, 0));

// ---------------------------------------------------------------- the AI's move, in ruled light
/** draw this sub-frame's ruled light (after the player and the piece are posed): the move, then the tap */
function drawMove(T: T, t: number, P: boolean) {
  if (!rl || !lp || !ai) return;
  rl.begin();
  const brain = lp.head();
  const from = NOW.clone().add(AI_AT).setY(GT.tileY + 0.004);
  const to = onSq(1);
  // 1 select + tether: brackets round the piece, four ruled lines from the brain to their top corners
  const box = pieceBox(ai.group);
  const sel = seg(t, T.its + SELECT[0], T.its + SELECT[1]);
  const letGo = seg(t, T.moves + RELEASE, T.moves + RELEASE + RELEASE_BACK);
  brackets(rl, box, { draw: sel, alpha: 0.95 * (1 - letGo), width: W_MARK });
  const arrive = tethers(rl, brain, box.top, { t, t0: T.its + TETHER_LEAD, dur: TETHER_DUR, release: T.moves + RELEASE, back: RELEASE_BACK, width: W_TETHER, alpha: P ? TETHER_ALPHA.P : TETHER_ALPHA.L, signal: T.take + MOVE_FROM - 0.3 });
  for (const c of box.top) rl.flash(c, 0.45 * flashAt(t, arrive), t - arrive);
  // 2 plan: the route on the board and the target reticle, drawn before the piece moves
  const route = seg(t, T.going + ROUTE[0], T.take + ROUTE[1]);
  // the plan's brightness once the move is made: GHOST_ALPHA, fainter while we peer, gone in the crane
  const peerK = seg(t, T.bag + ORBIT_LEAD, T.bag + ORBIT_LEAD + 1.5);
  const ghostA = lerp(GHOST_ALPHA, GHOST_PEER, peerK) * (1 - seg(t, T.crane, T.crane + 2.5));
  const fade = lerp(1, ghostA, seg(t, T.moves + 0.3, T.moves + 0.9));
  groundLine(rl, from, to, { draw: route, alpha: fade, width: W_ROUTE });
  const tgt = TRACK2[1];
  reticle(rl, to, tgt.size * 0.92, tgt.tan, { draw: seg(t, T.take - 0.12, T.take + 0.08), alpha: fade, width: W_MARK });
  // 4 the landing: a flash at the base
  rl.flash(to, 0.9 * flashAt(t, T.moves), t - T.moves);
  // 3' "a few more moves": the plan runs on along the spiral to ghost brackets on the squares it means to take next
  let prev = 1;
  const R = rl;
  GHOST_SQ.forEach((sq, k) => {
    const a0 = T.moves + GHOST_AT + k * GHOST_STEP;
    const al = ghostA * (1 + 1.1 * squareLit(T, t, k));
    const pts: THREE.Vector3[] = [];
    for (let i = prev; i <= sq; i++) pts.push(onSq(i));
    R.poly(pts, { draw: seg(t, a0, a0 + GHOST_STEP), alpha: al, width: W_ROUTE * 0.8, ticks: 0.05 });
    // (after the move shot only the tapped square keeps its brackets: from the low bag camera the others stack up round the human)
    const keep = sq === TAP_SQ || shotAt(T, FT) === 'move' ? 1 : 0;
    brackets(R, boxAt(onSq(sq), ATN + Math.PI, AI_SCALE), { draw: seg(t, a0 + GHOST_STEP * 0.7, a0 + GHOST_STEP * 1.5), alpha: al * keep * (1 - peerK), width: W_MARK * 0.85 });
    prev = sq;
  });
  // 6 "...in the bag": one ruled line from the brain taps the board beside the piece on the word
  if (t > T.think + STRIKE_LEAD - 0.01) {
    const tap = tapPoint();
    strike(rl, brain, tap, { t, at: T.bag, dur: T.bag - (T.think + STRIKE_LEAD), hold: STRIKE_HOLD, back: STRIKE_BACK, width: W_TETHER });
  }
  rl.end();
}
/** where the tap lands: the last square of its plan */
const tapPoint = () => onSq(TAP_SQ);
/** the planned squares light one after another from "bag" (k = index into GHOST_SQ) */
function squareLit(T: T, t: number, k: number) {
  const t0 = T.bag + k * LIGHT_STEP;
  return t < t0 ? 0 : 0.55 + 0.45 * Math.exp(-(t - t0) / 0.35);
}

// ---------------------------------------------------------------- masks
function humanPoses(T: T, t: number, look = 0, close = 0, hide: GodId[] = []) {
  const out: Partial<Record<GodId, MaskPose & { show?: number }>> = {};
  const src = aiPos(T, t).add(new THREE.Vector3(0, close ? CLOSE_LIGHT.y : PEER_SRC.y, 0));
  const srcCol = PEER_SRC.col.clone().multiplyScalar((HUMAN_CARVED ? ROOM.src : PEER_SRC.k) * look * (close ? CLOSE_LIGHT.src : 1));
  // the cube in the glaze (MIRROR, the close only): the AI piece's box, world centre and half extents
  let mirror: MaskPose['mirror'];
  if (close && look > 0 && ai) {
    const box = pieceBox(ai.group);
    const s = ai.group.scale.x * MIRROR.grow;
    mirror = { centre: box.centre, half: new THREE.Vector3(AI_BOX.half * s, ((AI_BOX.top - AI_BOX.bottom) / 2) * s, AI_BOX.half * s), col: CHER.clone().multiplyScalar(MIRROR.k * look) };
  }
  GODS.forEach((g, k) => {
    const li = LEAN_ORDER.indexOf(g);
    // the final chorus lowered them in ("Now we're the gods who laugh"): they're already there
    // (round 4: then hoisted back out as the crane lifts, ROOM.hoist)
    const h0 = T.crane + ROOM.hoist.after + Math.max(0, li) * ROOM.hoist.step;
    const show = hide.includes(g) ? 0 : HUMAN_CARVED ? 1 - easeInOutCubic(seg(t, h0, h0 + ROOM.hoist.dur)) : 1;
    void k;
    const lean = easeInOutCubic(seg(t, LEAN_FROM + li * LEAN_STEP, LEAN_FROM + li * LEAN_STEP + 1.6));
    const peer = smooth(seg(t, PEER_AT + li * 0.12, PEER_AT + li * 0.12 + 1.4));
    const fill = close ? CLOSE_LIGHT.fill : lerp(1, HUMAN_CARVED ? ROOM.fill : PEER_LOOK.fill, look);
    out[g] = { show, lean, peer, light: (1 + 0.5 * lean) * fill, turnTo: square2Pos(1), turn: 0.7 * lean, src, srcCol, mirror, srcWrap: close ? CLOSE_LIGHT.wrap : 0.25, craze: CLOSE_LIGHT.craze * look, aoLift: close ? CLOSE_LIGHT.aoLift : 0 };
  });
  return out;
}

/** the ember's warm rim on the human piece (ROOM.ember): a small light on the ape-god's side of it, alive while the ember is */
function emberRim(T: T, t: number, look: number) {
  const piece = NOW.clone().add(APE_AT);
  const wick = CANDLES.find((c) => c.kind === 'ape')!.pos;
  const dir = new THREE.Vector3(wick.x - piece.x, 0, wick.z - piece.z).normalize();
  const E = ROOM.ember;
  return { pos: piece.addScaledVector(dir, E.out).setY(GT.tileY + E.up), color: E.col, power: E.power * look * (1 - smooth(seg(t, T.said, T.said + 1.2))), range: E.range };
}
/**
 * 9:16, the peer: a human mask that hangs half in at the frame's RIGHT side as the orbit begins (the narrow frame cut one
 * in two there, 184.1-187, and the orbit then carried it out) is left out of this take: any mask whose rest place is in
 * this band of the frame's half width to the right of centre (0 = centre, 1 = the right edge) in the orbit's first 3 s.
 * The mask on the left, which leans whole into the frame and takes the name tag, is untouched.
 */
const PEER_EDGE_P = [0.7, 1.4] as const;
let edgeHide: GodId[] | null = null;
function peerEdgeMasks(T: T, aspect: number): GodId[] {
  if (edgeHide) return edgeHide;
  const out: GodId[] = [];
  const t0 = T.bag + ORBIT_LEAD;
  for (const tt of [t0, t0 + 1.5, t0 + 3]) {
    const c = orbitCam(T, tt, true);
    const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.1, 100);
    cam.position.copy(c.pos);
    cam.lookAt(c.tgt);
    cam.updateMatrixWorld();
    for (const g of GODS) {
      const n = humanRest(g).pos.clone().project(cam);
      if (n.z < 1 && n.x > PEER_EDGE_P[0] && n.x < PEER_EDGE_P[1] && !out.includes(g)) out.push(g);
    }
  }
  edgeHide = out;
  return out;
}
let tagPick: { P: boolean; id: GodId } | null = null;
/** the human mask the name tag points at (NAME_TAG): the one nearest NAME_TAG.x at the tag's middle, from the orbit's own path */
function tagMask(T: T, P: boolean, aspect: number): GodId {
  if (tagPick && tagPick.P === P) return tagPick.id;
  const tm = T.bag + ORBIT_LEAD + (P ? NAME_TAG.after.P : NAME_TAG.after.L) + (P ? NAME_TAG.hold.P : NAME_TAG.hold.L) / 2;
  const c = orbitCam(T, tm, P);
  const cam = new THREE.PerspectiveCamera(c.fov, aspect, 0.1, 100);
  cam.position.copy(c.pos);
  cam.lookAt(c.tgt);
  cam.updateMatrixWorld();
  let best: GodId = GODS[0];
  let bd = 1e9;
  for (const g of GODS) {
    const n = humanRest(g).pos.clone().project(cam);
    // (its rest pose: a mask hangs higher before it leans in, so only its side-to-side place is tested)
    if (n.z > 1 || Math.abs(n.x) > 0.8 || (P && peerEdgeMasks(T, aspect).includes(g))) continue;
    const d = Math.abs((n.x + 1) / 2 - (P ? NAME_TAG.x.P : NAME_TAG.x.L));
    if (d < bd) {
      bd = d;
      best = g;
    }
  }
  tagPick = { P, id: best };
  return best;
}

// ---------------------------------------------------------------- camera
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture: number, focus?: number): CamPose => ({ pos, tgt, fov, aperture, focus: focus ?? pos.distanceTo(tgt) });
const ATN = SEAT_ANGLE.new;
const at = (th: number, r: number, y: number) => V(Math.sin(th) * r, y, Math.cos(th) * r);

/** how far the human masks in view stand from the lens along its axis (weighted toward the frame's centre) */
function maskDepth(pos: THREE.Vector3, tgt: THREE.Vector3, fov: number) {
  const fwd = tgt.clone().sub(pos).normalize();
  const c = Math.cos(THREE.MathUtils.degToRad(fov * 0.6));
  let sw = 0;
  let sd = 0;
  for (const g of GODS) {
    const d = gt!.human(g).pos.clone().sub(pos);
    const along = d.dot(fwd);
    const w = Math.max(0, d.normalize().dot(fwd) - c);
    sw += w;
    sd += w * along;
  }
  return sw > 1e-4 ? sd / sw : 5.0;
}

/** the close (CLOSE): from the cube's side up at one human mask's leaned face in 3/4, its god's mask behind, a slow push */
function closeCam(T: T, t: number, P: boolean): CamPose {
  const g = CLOSE.mask;
  const rest = humanRest(g).pos;
  const inward = V(-rest.x, 0, -rest.z).normalize();
  // round the ring toward the god's own mask (the human masks hang HUMAN_DA past it)
  const toGod = V(0, 1, 0).cross(inward);
  // the face once leaned in (poseMask: 0.7 m in, 0.35 m down), before it peers: the camera's fixed base
  const base = rest.clone().addScaledVector(inward, 0.7).add(V(0, -0.35, 0));
  const cube = square2Pos(1).add(V(0, (AI_BOX.top * AI_SCALE) / 2, 0));
  const dir = cube.sub(base).normalize();
  const h = Math.hypot(dir.x, dir.z);
  dir.addScaledVector(toGod, -Math.tan(CLOSE.yaw) * h).add(V(0, Math.tan(CLOSE.tilt) * h, 0)).normalize();
  const u = smooth(seg(t, T.close, T.crane));
  const face = gt!.human(g).pos;
  const pos = base.clone().lerp(face, CLOSE.follow).addScaledVector(dir, lerp(CLOSE.d[0], CLOSE.d[1], u));
  const tgt = base.clone().lerp(face, CLOSE.track).addScaledVector(toGod, Math.sign(CLOSE.yaw) * (P ? CLOSE.lead.P : CLOSE.lead.L)).add(V(0, CLOSE.aim, 0));
  return pose(pos, tgt, P ? CLOSE.fov.P : CLOSE.fov.L, CLOSE.ap, pos.distanceTo(face));
}

/** the peer's low orbit round the two pieces (also read by the name tag's pick) */
function orbitCam(T: T, tt: number, P: boolean): CamPose {
  const pair = square2Pos(1).add(NOW.clone().add(APE_AT)).multiplyScalar(0.5);
  {
    const u = smooth(seg(tt, T.bag + ORBIT_LEAD, T.crane));
    const az = lerp(PEER_AZ[0], PEER_AZ[1], u);
    const R = P ? 1.75 : 1.95;
    const pos = pair.clone().add(V(Math.sin(az) * R, P ? lerp(0.34, 0.42, u) : lerp(0.46, 0.52, u), Math.cos(az) * R));
    const tgt = pair.clone().add(V(-Math.sin(az) * 3.5, (P ? lerp(1.0, 1.15, u) : lerp(0.72, 0.82, u)) + PEER_LOOK.aimUp[P ? 1 : 0], -Math.cos(az) * 3.5));
    // focus racks out to the leaning masks and back to the pieces as they peer (PEER_LENS)
    const o0 = T.bag + ORBIT_LEAD;
    const toMask = smooth(seg(tt, o0 + PEER_LENS.out[0], o0 + PEER_LENS.out[1])) * (1 - smooth(seg(tt, PEER_AT + PEER_LENS.back[0], PEER_AT + PEER_LENS.back[1])));
    const focus = toMask > 0 ? lerp(R + 0.05, maskDepth(pos, tgt, P ? 58 : 50), toMask) : R + 0.05;
    return pose(pos, tgt, P ? 58 : 50, PEER_LENS.ap, focus);
  }
}

function camera(T: T, t: number, P: boolean): CamPose {
  const sh = shotAt(T, FT);
  const wick = CANDLES.find((c) => c.kind === 'ape')!.pos.clone();
  const seat = seatSurface('new').pos;
  if (sh === 'ember') {
    // the ape-god's wick, smoking; past it the new player; focus racks from the wick to the player
    const u = smooth(seg(t, T.start, T.its - MOVE_CUT_LEAD));
    const fig = seat.clone().add(V(0, 0.9, 0));
    const pos = wick.clone().add(P ? V(-0.62 - 0.1 * u, 0.1 + 0.06 * u, 0.12 + 0.1 * u) : V(-0.6 - 0.12 * u, 0.08 + 0.07 * u, 0.02 + 0.1 * u));
    const tgt = wick.clone().lerp(fig, 0.3 + 0.25 * u).add(V(0, 0.02, 0));
    const rack = smooth(seg(t, T.start + 0.5, T.start + 1.4));
    const focus = lerp(pos.distanceTo(wick), pos.distanceTo(fig), rack);
    return pose(pos, tgt, P ? 58 : 46, 0.014, focus);
  }
  if (sh === 'move') {
    // behind the target square, the new player beyond the board: its ruled tethers run from its brain down to the
    // piece (toward us), the route draws itself on the board, and the piece follows it onto the bright spiral
    const C = P ? MOVE_CAM_P : MOVE_CAM;
    const u = smooth(seg(t, T.its - MOVE_CUT_LEAD, T.moves + BAG_CUT_AFTER));
    const pos = at(C.az, C.r - C.push * u, C.y - 0.1 * u);
    const toSeat = seat.clone().sub(NOW).setY(0).normalize();
    const tgt = NOW.clone().addScaledVector(toSeat, C.aim).setY(C.aimY);
    return pose(pos, tgt, C.fov, C.ap, pos.distanceTo(aiPos(T, t)));
  }
  if (sh === 'bag') {
    // low by the pieces on NOW, the figure of light beyond them
    const u = smooth(seg(t, T.moves + BAG_CUT_AFTER, T.bag + ORBIT_LEAD));
    const p = square2Pos(1);
    const dir = seat.clone().sub(p).setY(0).normalize();
    const side = V(-dir.z, 0, dir.x);
    const pos = p.clone().addScaledVector(dir, -(P ? 2.2 : 1.85) + 0.12 * u).addScaledVector(side, 0.55 - 0.1 * u).setY(0.5 + 0.04 * u);
    // (portrait leans toward the planned squares, so the tap on "bag" lands in frame)
    const tgt = p.clone().addScaledVector(dir, 1.7).setY(0.55).lerp(tapPoint().setY(0.4), P ? BAG_LEAN_P : 0);
    // a tiny camera kick when the ruled tap lands on "bag"
    const kick = t > T.bag ? BAG_KICK * Math.exp(-(t - T.bag) / 0.09) * Math.cos((t - T.bag) * 40) : 0;
    pos.y -= kick;
    tgt.y -= kick * 0.6;
    return pose(pos, tgt, P ? 54 : 40, 0.018, pos.distanceTo(p) + 0.1);
  }
  // the confused silence, ours: a low orbit round the two pieces side by side (the AI piece on the bright
  // spiral, the small human left on NOW), the human masks leaning in behind them; both pieces stay in focus
  const orbit = (tt: number) => orbitCam(T, tt, P);
  if (sh === 'peer') return orbit(t);
  if (sh === 'close') return closeCam(T, t, P);
  // crane up and away behind the new player's seat (the mirror of the intro's wide behind the ape-god's):
  // its back of light in the foreground, its nameplate, the table, the human masks across it peering in
  const u = easeInOutCubic(seg(t, T.crane, T.said + 0.8));
  const a = orbit(T.crane);
  const mid = pose(at(ATN - 0.02, 4.8, 2.3), V(-0.3, 0.7, -0.9), P ? 54 : 44, 0.016);
  const far = P ? pose(at(ATN - 0.12, 8.4, 4.6), V(-0.6, 0.15, -1.0), 54, 0.012) : pose(at(ATN - 0.2, 6.9, 3.7), V(-0.7, END_AIM_ON ? (Number.isFinite(END_AIM_TRY) ? END_AIM_TRY : END_AIM.tgtY) : 0.25, -1.0), 48, 0.014);
  const c = u < CRANE_SPLIT ? lerpCam(a, mid, smooth(u / CRANE_SPLIT)) : lerpCam(mid, far, smooth((u - CRANE_SPLIT) / (1 - CRANE_SPLIT)));
  // keep drifting away after "said"
  c.pos.addScaledVector(at(ATN, 1, 0.5).normalize(), 0.18 * Math.max(0, t - T.said));
  return c;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    TT = timesFor(ctx);
    gt = await getGodTable(ctx);
    lp = new LightPlayer(ctx.cin.lensUniforms);
    lp.group.scale.setScalar(PLAYER_SCALE);
    ctx.group.add(lp.group);
    rl = new RuledLight(ctx.cin.lensUniforms);
    ctx.group.add(rl.group);
    ai = new Piece('ai');
    ape = new Piece('ape');
    ai.group.scale.setScalar(AI_SCALE);
    ape.group.scale.setScalar(PIECE_SCALE);
    ctx.group.add(ai.group, ape.group);
  },

  samples: (ctx, t) => (t < 175.6 ? 16 : 12),

  update(ctx, sub) {
    const T = TT;
    if (!gt || !T || !lp || !ai || !ape) return;
    attachGodTable(gt, ctx);
    const cin = ctx.cin;
    const t = sub.t;
    FT = sub.frameT;
    const P = cin.portrait;
    // ---- the player of light at its chair, and its arm
    const s = seatSurface('new');
    lp.group.position.copy(s.pos);
    lp.group.rotation.y = s.yaw;
    // it has no hands: the arms rest on the table edge while its ruled light moves the piece (drawMove)
    const said = smooth(seg(t, T.said - 0.05, T.said + 0.6));
    lp.update({
      t,
      reveal: 1,
      glow: 1 + 0.25 * said,
      pulse: 0.5 * hit(t, T.its, 0.3) + 0.8 * hit(t, T.moves, 0.3) + 0.4 * smooth(seg(t, T.think, T.bag)) * (t < T.bag ? 1 : 0) + 0.7 * hit(t, T.bag, 0.25) + 0.5 * hit(t, T.said, 0.6),
      lean: 0.1,
      headPitch: 0.4,
      look: t < T.moves + BAG_CUT_AFTER ? aiPos(T, t) : tapPoint(),
      lookAmt: 0.8,
      armR: { amt: 0 },
    });
    // ---- the pieces
    ape.group.position.copy(NOW).add(APE_AT).setY(GT.tileY);
    ape.group.rotation.y = Math.PI * 0.85;
    ape.update({ evolve: 1, time: t, glow: 0.08 });
    ai.group.position.copy(aiPos(T, t));
    ai.group.rotation.y = ATN + Math.PI;
    // in the peer and the crane the AI piece's own light is held down so its lattice reads
    const sh = shotAt(T, FT);
    const aiK = sh === 'peer' || sh === 'close' || sh === 'crane' ? AI_LIGHT_PEER : sh === 'bag' ? AI_LIGHT_BAG : sh === 'move' ? AI_LIGHT_MOVE : 1;
    ai.update({ grow: 1, time: t, light: aiK, glow: 0.18 + 0.5 * hit(t, T.moves, 0.5) + 0.3 * hit(t, T.bag, 0.4) });
    // ---- its ruled light (after the player and the piece are posed)
    drawMove(T, t, P);
    // ---- the table: candles out, smoke, the last ember, the board cold, the bright spiral lit
    const head = lp.head();
    const masks: Partial<Record<GodId, MaskPose>> = {};
    for (const g of GODS) masks[g] = { light: 0, glow: 0 };
    // the cold light of the peer and the crane (PEER_LOOK)
    const look = smooth(seg(t, T.bag + ORBIT_LEAD, T.bag + ORBIT_LEAD + PEER_LOOK.in));
    gt.update({
      t,
      hall: HUMAN_CARVED ? lerp(0.55, ROOM.hall, look) : 0.55,
      moonShaft: lerp(0.35, HUMAN_CARVED ? ROOM.moon : PEER_LOOK.moon, look),
      beamNear: BEAM_NEAR_ON ? BEAM_NEAR.d * smooth(seg(t, T.crane, T.crane + BEAM_NEAR.in)) * (1 - smooth(seg(t, T.said + 0.8, T.said + 0.8 + BEAM_NEAR.out))) : 0,
      candles: 0,
      gutter: 1,
      smoke: 1 - 0.6 * smooth(seg(t, T.start, T.said)),
      // the ape-god's wick smokes hardest; the rest are thin threads
      smokeOf: (c) => (c.kind === 'ape' ? 1 : 0.45),
      ember: (0.85 + 0.15 * Math.sin(t * 2.3)) * (1 - smooth(seg(t, T.said, T.said + 1.2))),
      board: lerp(0.85, PEER_LOOK.board, look),
      boardCold: 0.85,
      track: 1,
      track2: 1,
      track2Light: (i) => (i === 1 ? 0.9 * hit(t, T.moves, 0.6) + 0.35 * smooth(seg(t, T.moves, T.moves + 0.3)) + 0.5 * hit(t, T.bag, 0.4) : GHOST_SQ.includes(i) ? 0.6 * squareLit(T, t, GHOST_SQ.indexOf(i)) * (1 - seg(t, T.crane, T.crane + 2.5)) : 0),
      masks,
      humans: humanPoses(T, t, look, sh === 'close' ? 1 : 0, HUMAN_CARVED && P && (sh === 'peer' || sh === 'crane') ? peerEdgeMasks(T, cin.W / cin.H) : []),
      plates: { new: said },
      newChair: 1,
      newChairGlow: 0.6 + 0.4 * said,
      lights: [
        { pos: head.clone().add(new THREE.Vector3(0, 0.1, 0)), color: CHER, power: 0.7 + 0.3 * said, range: 2.4 },
        { pos: aiPos(T, t).add(new THREE.Vector3(0, 0.35, 0)), color: CHER, power: (0.35 + 0.5 * hit(t, T.moves, 0.5)) * aiK, range: 1.4 },
        ...(HUMAN_CARVED ? [emberRim(T, t, look)] : []),
      ],
      shadows: [
        { x: NOW.x + APE_AT.x, z: NOW.z + APE_AT.z, r: 0.13, k: 0.4 },
        { x: aiPos(T, t).x, z: aiPos(T, t).z, r: 0.14, k: 0.4 },
      ],
    });
    // ---- camera
    shoot(cin, camera(T, t, P));
    cin.scene.background = new THREE.Color(0x010203);
    // ---- grade
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = (GRADE.bloom + 0.12 * hit(t, T.moves, 0.5)) * (sh === 'peer' || sh === 'close' || sh === 'crane' ? BLOOM_PEER : 1);
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.grain = GRADE.grain;
    G.contrast = GRADE.contrast;
    G.lift = GRADE.lift;
    G.saturation = 0.95;
    G.fade = smooth(seg(t, T.end - FADE[0], T.end - FADE[1]));
  },

  hud(ctx, t) {
    const T = TT;
    if (!T || !gt) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const g = cin.glow;
    const P = cin.portrait;
    const pad = 64;
    const fadeOut = 1 - seg(t, T.end - FADE[0], T.end - FADE[1]);
    frameMarks(c, cin.W, cin.H, 0.4 * fadeOut);
    // the bag shot: a soft shade under the slow read-along line (BAG_SHADE; cuts in and out with the shot)
    if (BAG_SHADE_ON && shotAt(T, t) === 'bag') {
      const sh = BAG_SHADE;
      const y0 = cin.H * (P ? sh.fromP : sh.from);
      const sg = c.createLinearGradient(0, y0, 0, cin.H * (P ? sh.toP : sh.to));
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(1, `rgba(0,0,0,${sh.k})`);
      c.save();
      c.fillStyle = sg;
      c.fillRect(0, y0, cin.W, cin.H - y0);
      c.restore();
    }
    // the human masks' name, once, in the peer (NAME_TAG)
    if (HUMAN_CARVED) {
      const n0 = T.bag + ORBIT_LEAD + (P ? NAME_TAG.after.P : NAME_TAG.after.L);
      const nh = P ? NAME_TAG.hold.P : NAME_TAG.hold.L;
      const na = smooth(seg(t, n0, n0 + 0.5)) * (1 - smooth(seg(t, n0 + nh, n0 + nh + 0.6)));
      if (na > 0.01) {
        const m = gt.human(tagMask(T, P, cin.W / cin.H));
        // the board's lower edge, under the chin
        const p = cin.project(m.pos.clone().add(new THREE.Vector3(0, -0.62, 0)));
        const right = p.x < cin.W * 0.5;
        callout(c, p.x, p.y, 10, p.x + (right ? 120 : -120), p.y + (P ? 110 : 90), OUTRO.humanGods, '', na, NAME_TAG.col, NAME_TAG.k);
      }
    }
    // the ruled light's soft halo (so the AI's lines read on a phone)
    rl?.drawGlow(cin, 0.9 * fadeOut);
    // the end card
    const aE = smooth(seg(t, END_CARD_AT, END_CARD_AT + 1.2)) * fadeOut;
    if (aE > 0.01) {
      const ls = (cx: CanvasRenderingContext2D, px: number) => ((cx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);
      const big = P ? 24 : 26;
      const cardX = cin.W * (P ? END_CARD_X.P : END_CARD_X.L);
      const y = cin.H - pad - (P ? 120 : 34);
      const ty = y - (P ? 34 : 26);
      c.save();
      c.globalAlpha = aE;
      c.textAlign = 'center';
      c.font = `500 ${big}px "Martian Mono"`;
      ls(c, P ? 4 : 6);
      c.fillStyle = HUD.bone;
      c.fillText(SHARED.endCard.title, cardX, ty);
      ls(c, 1);
      mono(c, P ? 10 : 11, 400);
      c.fillStyle = HUD.dim;
      if (P) {
        const [a1, a2] = SHARED.endCard.sub.split(' · ');
        c.fillText(a1 ?? SHARED.endCard.sub, cardX, y + 4);
        if (a2) c.fillText(a2, cardX, y + 24);
      } else c.fillText(SHARED.endCard.sub, cardX, y + 6);
      ls(c, 0);
      const rw = (P ? 360 : 520) * easeInOutCubic(seg(t, END_CARD_AT + 0.4, END_CARD_AT + 1.6));
      const ry = ty - big - 14;
      c.strokeStyle = HUD.faint;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(cardX - rw / 2, ry);
      c.lineTo(cardX + rw / 2, ry);
      c.stroke();
      c.restore();
      g.save();
      g.globalAlpha = aE * 0.25;
      g.textAlign = 'center';
      g.font = `500 ${big}px "Martian Mono"`;
      ls(g, P ? 4 : 6);
      g.fillStyle = '#9FC0FF';
      g.fillText(SHARED.endCard.title, cardX, ty);
      ls(g, 0);
      g.restore();
    }
  },

  lyrics(ctx, t) {
    const T = TT;
    const P = ctx.cin.portrait;
    if (!T) return { font: 'mono', theme: 'blue' };
    // the AI: robot mono in Cherenkov blue; "(Said the AI)": a red whisper above the end card
    if (t > T.said - 1.0) return { font: 'mono', theme: 'red', place: P ? SAID_LYRIC.placeP : SAID_LYRIC.place, scale: SAID_LYRIC.scale };
    // the move plays out on the board (the route and the plan for the next squares): landscape puts the line high,
    // portrait at the foot of the frame (the player is at the top)
    if (shotAt(T, t) === 'move') return { font: 'mono', theme: 'blue', place: P ? 0.9 : 'high', scale: 1.08, width: P ? 0.9 : 0.8 };
    return { font: 'mono', theme: 'blue', place: P ? 0.84 : 0.87, scale: 1.08, width: P ? 0.9 : 0.8 };
  },
};
export default section;
