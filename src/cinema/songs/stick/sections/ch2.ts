import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, easeOutBack, hit, hash, clamp01 } from '../../../kit/anim.ts';
import { callout } from '../../../hud.ts';
import { VOICES, layFilmLook, VOICES_ON_PAPER, r3On, r8On, r10On, LENS, lensPlanes } from '../look.ts';
import { CH2 } from '../copy.ts';
import { PS } from '../palette.ts';
import { ch2Times, type ChorusTimes } from './ch2-time.ts';
import { CodexHand, FINGERS } from './ch2-hand.ts';
import { lyricScrim } from './scrim.ts';
import { StickSet, AllowedCards, arriveAt, type StickSpec } from '../../../heroes/ps-stick.ts';
import { Ladder, LADDER, RUNG_SCALE, PoolLight, boardsReady, struck, hop, type InkPose } from '../../../heroes/ps-boards.ts';
import { minJerk, move, springStep } from '../../../kit/motion.ts';
import { dip, type Dip } from './kick.ts';

/**
 * CHORUS 2 · 133.7–157.0 · the stick on the boards (builder D). Storyboard:
 * docs/storyboard-08.md (CHORUS 2). Book: Ch. 6's gameboard ladder ("the less
 * you understand … the more an intelligent opponent can attack you in ways that
 * would leave you saying 'how was that allowed?'") and the parable's weapons
 * "we can't dodge no matter how fast we jump".
 *
 * The same four boards as v2b (builder C's Ladder: tic-tac-toe, chess, hidden
 * pieces, unknown rules), each in its pool of light on black velvet.
 * Shots (chosen by frame time, keyed to the sung words in ch2-time.ts):
 *   A  133.7 → "Point"²-B_LEAD  the chessboard: the king walled in behind its pawns, facing the enemy (SAFE, by
 *                               every rule it knew); on "stick" a ruled line from the dark beyond its own back
 *                               edge strikes it from behind; its ink un-draws and it tips on "fall"
 *                                                    "Point a stick (and you fall)"
 *   B  → "You"¹-C_LEAD          the hidden-pieces board: a line comes out of the fog and strikes a piece that
 *                               can't see what's in there; it tips on "gone"   "Point a stick (and you're gone)"
 *   C  → "How"¹-D_LEAD          the player's codex hand reaches to move its queen (YOUR MOVE); the line gets there
 *                               first, from off the board; on "game" the camera lifts over the whole ladder and
 *                               the velvet shows lines already ruled toward every board: the game was on
 *                                                    "You didn't know it was allowed / … the game was on"
 *   D  → "You"³-E_LEAD          from above: HOW WAS THAT ALLOWED? on codex glyph-cards lying across the squares
 *                               (builder B's AllowedCards), each struck by a line as it's sung  "How was that allowed?" ×2
 *   E  → "How"³-F_LEAD          a knight attacked by two pawns; a faint construction line is ALREADY AIMED at a square;
 *                               on "dodge" it jumps its perfect L there, and the line meets it as it lands; it tips
 *                                                    "You can't dodge what you don't understand"
 *   F  → end                    from above: the empty square, a small pool of light closing on it   "How was that allowed?"
 * Words: copy.ts CH2 (+ BOARDS placards, builder C). Word times: ch2-time.ts. Edit map: ../EDIT.md (D block).
 */

// ---------------------------------------------------------------- tweakables
/** A, B, C, E: the camera's one soft dip as the line strikes the piece (m, lead and rise s; kick.ts dip(): it was a
 *  handheld shake() that wobbled the close for half a second) */
const HIT_DIP: Dip = { amt: 0.006, lead: 0.02, rise: 0.12 };
/** A: the SAFE tag (round 10 `safe`). Since round 9's timing fix the cut to the board comes 1.17 s later (the held
 *  "stage" ends 134.75), so the tag fades in from the cut (SAFE_IN s) and stays up past the sung "stick": full until
 *  "stick"'s start + SAFE_HOLD (about 0.3 s past the word's end), then out over SAFE_OUT. Up about 1.2 s in all (the
 *  release: 1.4 s, all before the cut moved). `&r10safe=0`: main's code (in at T.t0+0.2..0.6, out at "stick"). */
const R10_SAFE = r10On('safe');
const SAFE_IN = 0.15;
const SAFE_HOLD = 0.62;
const SAFE_OUT = 0.2;
/** shot starts: this long before their word (s) */
const B_LEAD = 0.14;
const C_LEAD = 0.14;
const D_LEAD = 0.12;
const E_LEAD = 0.22;
const F_LEAD = 0.3;
/** a stick takes this long to rule itself (it is timed to ARRIVE on its word) */
const STICK_RULE = 0.34;
/** the sticks' core width (px at 1080) */
const STICK_W = 2.2;
/** the struck piece starts to un-ink this long before the choir's "(and" (builder C's struck(): ink gone in 0.75 s,
 *  tips at 0.6 s, down 0.42 s later, so it lands on "fall" / "gone") */
const INK_EARLY = 0.1;
/** E: the knight starts to un-ink this long before "understand" (so it tips on the word) */
const KNIGHT_TIP = 1.0;
/** one board square in world units (builder C's chess-size rungs) */
const SQ = RUNG_SCALE;
/** the chessboard's game in ch2 (FEN; paper = near side): a castled king behind f2 g2 h2, a knight on d4
 *  attacked by the pawns on c5 and e5 (why it jumps), the queen on d1 for the hand */
const CHESS_FEN = 'r1bq1rk1/pp2bppp/2np1n2/2p1p3/3NP3/2N1B3/PPP2PPP/R2Q1RK1';
/** A: the king that thought it was safe (id = its start square); where its line comes from (world, off the
 *  board behind the king's own back rank, up in the dark) */
const A_PIECE = 'g1';
/** A: which way it tips (radians about +y; 0 = toward +z): away from the line, onto its own pawns */
const A_TIP = 3.6;
const A_FROM = new THREE.Vector3(LADDER.chess.x + 0.6, 3.0, 9.5);
/** B: the hidden-pieces board's victim (paper bishop) and where its line comes from (inside the fog) */
const B_PIECE = 'e3';
const B_FROM = new THREE.Vector3(LADDER.fog.x - 0.9, 0.7, -1.9);
/** B: which way it tips (sideways to the camera) */
const B_TIP = -1.9;
/** C: the piece the hand reaches for, and its line from off the board (the dark left of the board) */
const C_PIECE = 'd1';
const C_FROM = new THREE.Vector3(LADDER.chess.x - 4.4, 1.6, 2.2);
/** C: lines already ruled across the velvet on "game", toward every board (per board) */
const AHEAD_PER = 3;
/** C: the hand's reach (world, from off frame up-right to the piece): it comes in on an arc whose sideways part
 *  dies first, so the last of it is a straight drop and the crown enters the gap between finger and thumb from
 *  below (a slide in from the side swept the finger across the crown); HAND_OVER is its landing's overshoot */
const HAND_REACH = 0.9;
const HAND_OVER = 0.02;
/** C: the grip is ON the queen's crown; the hand (with the index finger) stands HAND_LAYER squares behind it along
 *  the lens's line of sight and the thumb HAND_LAYER in front (ch2-hand.ts: each scaled about the lens, so the hand
 *  looks one piece), so the crown sits between finger and thumb and the thumb's tip covers it (sweep 7: the whole
 *  card stood 0.18 in front, and the crown showed through the gap, never held). The thumb closes on the crown from
 *  GRIP_CLOSE[0] s before "know" to GRIP_CLOSE[1] after, and springs open as the hand flinches; it flinches back
 *  RECOIL_LAG s after the line lands, a spring of RECOIL_HZ */
const HAND_LAYER = 0.25;
/** C: the queen darkens this much in the hand's shade while the grip is on it (the lamp above can't reach under the
 *  hand; the board's painted shadow is ch2-hand.ts SHADE) */
const HAND_SHADE_Q = 0.3;
const GRIP_CLOSE: [number, number] = [0.08, 0.14];
const GRIP_OPEN = 0.12;
/** C: where on the queen the grip closes (a fraction of its height: the band under the crown), taken from the
 *  queen standing on its square, so the hand never follows it down when it topples after the strike */
const CROWN_H = 0.82;
const RECOIL_LAG = 0.03;
const RECOIL_HZ = 2.6;
/** C: the flinch's travel (world: right, up; back along the arm), and the hand's retreat the way it came, off
 *  the board, starting RETREAT_LAG s after the line lands and taking RETREAT s: it never parks with another
 *  piece's head in its grip (a hover after the flinch framed the pawn behind the queen) */
const RECOIL: [number, number] = [0.26, 0.16];
const RETREAT_LAG = 0.12;
const RETREAT = 1.0;
/** C: where the retreat ends past its arc (squares: right, up, along the forearm): out of the frame (sweep 8: it parked
 *  just inside the frame's top edge for two seconds, finger and thumb alone, a fork hanging over the board) */
const EXIT: [number, number] = [1.3, 2.6];
/** D: the cards' height (squares), where they lie on the board, and the squares they cover (their pieces step off) */
/** D: the cards' paper colour, unlit (sweep 8: under the board's lamp black ink went tan on overexposed cream, 1.8:1) */
const HOW_FLAT: [number, number, number] = [0.8, 0.71, 0.57];
/** D: the read-along's ground: the frame's foot darkens (kit-free, in hud()) so the small line reads on the lit squares;
 *  `from` where the shade starts (fraction of the height), `alpha` at the frame's foot */
const D_SCRIM = { from: 0.76, alpha: 0.72 };
/** the callouts' size (SAFE, FROM OFF THE BOARD; `E`: ALREADY AIMED HERE). Sweep 8: at 1.35 / 1.6 the small line under
 *  each was 15-18 px at 1080, unreadable on a phone */
const CALLOUT_K = { l: 2.0, p: 2.3, lE: 2.1, pE: 2.5 };
/** C: FROM OFF THE BOARD sits in the black above the board (fractions of the frame; sweep 8: its small italic line was
 *  on the lit squares, 1.2:1) */
const OFF_BOARD_AT = { l: 0.2, p: 0.1 };
const HOW_SIZE = 1.45;
const HOW_SIZE_P = 1.05;
const HOW_RANKS = [3, 4, 5, 6];
/** E: the knight, its L (two up, one right) and the line already aimed at the landing square (world) */
const E_FROM = 'd4';
const E_TO = 'e6';
const E_LINE_FROM = new THREE.Vector3(LADDER.chess.x - 5.2, 2.2, -2.6);
/** E: which way the struck knight tips (radians about +y; 0 = toward +z, the near side): into the empty d5, between
 *  the black pawns on d6 and e5 (sweep 7: at 2.2 it fell toward f7 and lay through the black knight on f6, both aspects) */
const E_TIP = -0.785;
/** E: the hop lasts this long from "dodge"; the construction line shows this long before "dodge" */
const HOP = 0.5;
const AIM_LEAD = 0.6;
/** E: the camera's follow of the hop: the aim slides from E_AIM[0] to E_AIM[1] of the way d4 -> e6 on a min-jerk
 *  from E_FOLLOW[0] s before "dodge" to E_FOLLOW[1] s after the landing, so the knight moves in a near-still frame and
 *  the camera drifts after it (round 3, mv-08g: 25% -> 85% on a smoothstep over 0.8 s peaked 28 px/frame and started
 *  and stopped on a corner, 150.3-151.1) */
const E_AIM: [number, number] = [0.38, 0.68];
const E_FOLLOW: [number, number] = [0.25, 0.65];
/** E: the planned L is dashed in from "can't" over L_DRAW s (DASHES per square of its short leg) and fades after the landing */
const L_DRAW = 0.4;
const DASHES = 5;
/** E: shutter (fraction of a frame) */
const E_SHUTTER = 0.15;
/** C: the lift over the ladder is fast; a shorter shutter keeps it from smearing */
/** C: on "game" the cut to the wide over the ladder comes this long early; the wide drifts up this far (m) */
const C_WIDE_LEAD = 0.1;
const C_WIDE_RISE = 0.8;
/** F: the small pool closing on the empty square: radius from → to (world) */
const F_POOL: [number, number] = [0.9, 0.32];
/** cameras: offsets from each shot's subject (world; 16:9 / 9:16) */
const CAM = {
  /** A: low, from the board's east edge: the king in profile, its pawn wall between it and the enemy (frame
   *  right); the line comes from behind it (frame left), off its own back edge */
  a: { off: new THREE.Vector3(1.75, -0.02, 0.62), fov: 30 },
  aP: { off: new THREE.Vector3(1.9, 0.05, 0.75), fov: 44 },
  /** B: from the near corner, low, the fog bank behind the piece */
  b: { off: new THREE.Vector3(1.35, 0.06, 2.0), fov: 32 },
  bP: { off: new THREE.Vector3(1.3, 0.12, 2.5), fov: 46 },
  /** C: the hand's side of the board, low; then (after "game") high over the whole ladder: 16:9 aimed at the row's
   *  middle so the four pools sit mid-frame (sweep 7: they sat in the top half over black); 9:16 from beyond the
   *  first board, looking along the row, so the four boards climb the tall frame (it cut the first one off at the
   *  left edge) */
  c: { off: new THREE.Vector3(-0.95, 0.75, 2.9), fov: 32 },
  cP: { off: new THREE.Vector3(-0.45, 1.3, 2.7), fov: 44 },
  c2: { pos: new THREE.Vector3(7.6, 12.4, 10.8), tgt: new THREE.Vector3(7.6, 0, -3.6), fov: 44 },
  c2P: { pos: new THREE.Vector3(-7.2, 19, 4.1), tgt: new THREE.Vector3(4.2, 0, -2.4), fov: 60 },
  /** D: above the board */
  d: { off: new THREE.Vector3(0, 3.6, 1.5), fov: 38 },
  dP: { off: new THREE.Vector3(0, 5.2, 0.7), fov: 50 },
  /** E: from the east and above, so the squares of the L show; the hop crosses the frame, the aimed line comes
   *  out of the dark beyond */
  e: { off: new THREE.Vector3(2.5, 0.95, 1.5), fov: 32 },
  eP: { off: new THREE.Vector3(2.4, 1.35, 1.9), fov: 46 },
  /** F: down onto the empty square */
  f: { off: new THREE.Vector3(-0.5, 2.2, 1.3), fov: 34 },
  fP: { off: new THREE.Vector3(-0.35, 2.8, 1.2), fov: 46 },
};
const APERTURE = 0.01;
/** the read-along's place per shot (16:9, 9:16): always on a clean band of velvet or board edge */
const LYRIC: Record<Shot, [number, number]> = { A: [0.14, 0.12], B: [0.88, 0.86], C: [0.86, 0.84], D: [0.9, 0.88], E: [0.13, 0.12], F: [0.86, 0.84] };
/** the backing answers' size (the kit's echo is 0.66 of a lead line; this brings it to phone size, as ch1) */
const BACKING_SCALE = 1.8;
const B_INK_ON = r3On('chess');
/** Round 8, second run (`&r8dink=0` shows the before): 9:16 D ("HOW WAS THAT ALLOWED?" with the four cards up): the
 *  small read-along lay pale on the board's lit cream squares; it is inked dark on the paper as B's is, with no foot
 *  scrim under it (the scrim made the cream squares muddy and dark ink on it would sink) */
const D_INK_ON = r8On('dink');
/** grade: the boards' noir (as v2b) */
const GRADE = { exposure: 0.95, bloom: 0.24, vignette: 0.55, contrast: 1.12 };
/** the haze in each pool's beam (builder C's beam, 0..1): low, so the boards keep their blacks */
const BEAM = 0.22;
/** how far the unknown-rules board's edge has dissolved in ch2 (builder C's edge 0..1) */
const EDGE = 0.35;
/** D: the shot over the cards sits a little darker, the strikes a little softer, so the words keep their contrast */
const D_EXPOSURE = 0.85;
const D_GLOW = 0.7;

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
interface World {
  ladder: Ladder;
  hand: CodexHand;
  sticks: StickSet;
  how: AllowedCards;
  pool: PoolLight;
  /** E: the knight's planned L, dashed on the squares in firelight (our move, the game we know) */
  dashes: THREE.Mesh[];
  ahead: { from: THREE.Vector3; to: THREE.Vector3; d: number }[];
}
let W: World;
let T: ChorusTimes;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function shotAt(t: number): Shot {
  if (t < T.point2 - B_LEAD) return 'A';
  if (t < T.you1 - C_LEAD) return 'B';
  if (t < T.how1 - D_LEAD) return 'C';
  if (t < T.you3 - E_LEAD) return 'D';
  if (t < T.how3 - F_LEAD) return 'E';
  return 'F';
}
const chess = () => W.ladder.rungs.chess;
const fog = () => W.ladder.rungs.fog;
/** a point above a chess square (world), h in squares */
const onChess = (name: string, h = 0) => chess().sqWorld(name).add(V(0, h * SQ, 0));
const onFog = (name: string, h = 0) => fog().sqWorld(name).add(V(0, h * SQ, 0));
/** E: the knight's hop 0..1 */
const hopK = (t: number) => seg(t, T.dodge, T.dodge + HOP);
const landT = () => T.dodge + HOP;

/** every stick on screen in shot s, as builder B's specs (each ARRIVES on its word) */
function stickSpecs(s: Shot): StickSpec[] {
  const out: StickSpec[] = [];
  const st = (from: THREE.Vector3, to: THREE.Vector3, at: number, o: Partial<StickSpec> = {}) => out.push(arriveAt({ from, to, at, dur: STICK_RULE, hold: 0.9, fade: 0.45, width: STICK_W, ...o }));
  if (s === 'A') st(A_FROM, onChess(A_PIECE, 1.05), T.stick1);
  if (s === 'B') st(B_FROM, onFog(B_PIECE, 0.7), T.stick2, { dur: 0.3 });
  if (s === 'C') {
    st(C_FROM, onChess(C_PIECE, 0.8), T.allowed1, { dur: 0.5, hold: 4 });
    // on "game": lines already ruled across the velvet toward every board
    for (const a of W.ahead) out.push({ from: a.from, to: a.to, t0: T.game - 0.45 + a.d, dur: 0.22, hold: 6, width: 1.1, glow: 0.55, flash: 0, ticks: 0 });
  }
  if (s === 'E') {
    // the landing square ruled round in lattice light: the opponent already marked it
    const c = onChess(E_TO, 0.02);
    const h = SQ * 0.46;
    const k = [V(-h, 0, -h), V(h, 0, -h), V(h, 0, h), V(-h, 0, h)].map((d) => c.clone().add(d));
    for (let i = 0; i < 4; i++) out.push({ from: k[i], to: k[(i + 1) % 4], t0: T.dodge - AIM_LEAD + 0.05 * i, dur: 0.12, hold: AIM_LEAD + HOP + 1.5, fade: 0.3, width: 1.6, glow: 0.9, flash: 0, ticks: SQ / 8 });
  }
  if (s === 'E' || s === 'F') {
    // the faint construction line, already aimed at the landing square before the jump
    out.push({ from: E_LINE_FROM, to: onChess(E_TO, 0.6), t0: T.dodge - AIM_LEAD - 0.3, dur: 0.3, hold: AIM_LEAD + HOP, fade: 0.2, width: 0.9, glow: 0.45, flash: 0, ticks: 0.12 });
    st(E_LINE_FROM, onChess(E_TO, 0.6), landT(), { dur: 0.26, hold: 1.2 });
  }
  return out;
}
function howState(P: boolean) {
  return {
    hits: [T.how2, T.was2, T.that2, T.allowedQ2],
    show: T.how1 - 0.1,
    layout: { centre: onChess('d5').add(V(SQ * 0.5, 0.005, SQ * 0.25)), size: (P ? HOW_SIZE_P : HOW_SIZE) * SQ, pose: 'lie' as const, stack: true, gap: 0.12 },
    from: [V(LADDER.chess.x - 6, 2.6, -5), V(LADDER.chess.x + 6, 3, -6), V(LADDER.chess.x - 6.5, 2, 3), V(LADDER.chess.x + 6.5, 2.4, 4)],
    travel: 0.22,
    surface: 'board' as const,
    glow: D_GLOW,
  };
}

/** C: how close the hand is to its grip on the queen, 0..1 (1 = on the crown): the reach in, the flinch and the
 *  withdrawal, as the hand's own `away` and recoil (frame()) */
function handOver(t: number) {
  const reach = move(t, T.you1 - C_LEAD, T.know1 + 0.15, { over: HAND_OVER, settle: 0.3, pIn: 1.6, pOut: 2.8 });
  const away = 1 - reach + move(t, T.allowed1 + RETREAT_LAG, T.allowed1 + RETREAT_LAG + RETREAT, { pIn: 1.5, pOut: 1.8 });
  const recoil = springStep(t, T.allowed1 + RECOIL_LAG, RECOIL_HZ, 0.5);
  return clamp01(1 - Math.abs(away) - 0.6 * Math.abs(recoil));
}
/** how each chess piece stands at t (builder C's mod hook) */
function chessMod(t: number, s: Shot) {
  return (id: string, p: InkPose) => {
    // (struck pieces hold their full ink with the line touching them until the choir's "(and", then un-draw)
    if (id === A_PIECE) Object.assign(p, struck(t, T.and1 - INK_EARLY, A_TIP));
    if (id === C_PIECE) Object.assign(p, struck(t, T.allowed1, -1.1), { dim: HAND_SHADE_Q * handOver(t) });
    // D: the cards take the middle squares; whatever stood there steps off for the shot
    if (s === 'D') {
      const rank = Number(id.slice(1));
      if (HOW_RANKS.includes(rank)) p.visible = false;
    }
    if (id === E_FROM) {
      if (s === 'E' || s === 'F') Object.assign(p, hop(E_FROM, E_TO, easeInOutCubic(hopK(t))));
      if (t >= landT()) Object.assign(p, struck(t, Math.max(landT() + 0.2, T.understand - KNIGHT_TIP), E_TIP));
      if (s === 'F') p.visible = false;
    }
  };
}

// ---------------------------------------------------------------- cameras
function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t) {
  const P = ctx.cin.portrait;
  const pick = <K extends 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>(k: K) => (P ? CAM[`${k}P` as const] : CAM[k]);
  if (s === 'A') {
    const c = pick('a');
    const tgt = onChess(A_PIECE, 0.85);
    const push = smooth(seg(t, T.t0, T.fall + 0.6));
    const pos = tgt.clone().add(c.off).lerp(tgt, push * 0.14);
    return { pos: pos.add(dip(t, T.stick1, HIT_DIP)), tgt, fov: c.fov, focus: pos.distanceTo(tgt), ap: APERTURE };
  }
  if (s === 'B') {
    const c = pick('b');
    const tgt = onFog(B_PIECE, 0.6).lerp(onFog('d6', 0.6), 0.3);
    const push = smooth(seg(t, T.point2 - B_LEAD, T.goneEnd + 0.3));
    const pos = tgt.clone().add(c.off).lerp(tgt, push * 0.12);
    return { pos: pos.add(dip(t, T.stick2, HIT_DIP)), tgt, fov: c.fov, focus: pos.distanceTo(onFog(B_PIECE, 0.6)), ap: APERTURE };
  }
  if (s === 'C') {
    const c = pick('c');
    const c2 = P ? CAM.c2P : CAM.c2;
    const tgt0 = onChess(C_PIECE, 1.1).add(V(0.3, 0.0, -0.1));
    // on "game" a cut (picked on the frame's time) from the hand on its board to high over the whole ladder, where
    // the lines already ruled across the velvet converge on every board; it drifts up a little while it holds
    if (ft >= T.game - C_WIDE_LEAD) {
      const up = minJerk(seg(t, T.game - C_WIDE_LEAD, T.how1 - D_LEAD)) * C_WIDE_RISE;
      const pos = c2.pos.clone().add(V(0, up, up * 0.4));
      return { pos, tgt: c2.tgt, fov: c2.fov, focus: pos.distanceTo(c2.tgt), ap: 0.01 };
    }
    const pos = tgt0.clone().add(c.off);
    return { pos: pos.add(dip(t, T.allowed1, HIT_DIP)), tgt: tgt0, fov: c.fov, focus: pos.distanceTo(tgt0), ap: APERTURE };
  }
  if (s === 'D') {
    const c = pick('d');
    const tgt = onChess('d5').add(V(SQ * 0.5, 0, SQ * 0.35));
    const u = smooth(seg(t, T.how1 - D_LEAD, T.you3));
    const off = c.off.clone().applyAxisAngle(V(0, 1, 0), lerp(-0.14, 0.1, u)).multiplyScalar(lerp(1.0, 0.86, u));
    const pos = tgt.clone().add(off);
    return { pos, tgt, fov: c.fov, focus: pos.distanceTo(tgt), ap: 0.012 };
  }
  if (s === 'E') {
    const c = pick('e');
    const a = onChess(E_FROM, 0.6);
    const b = onChess(E_TO, 0.6);
    const follow = minJerk(seg(t, T.dodge - E_FOLLOW[0], landT() + E_FOLLOW[1]));
    const tgt = a.clone().lerp(b, lerp(E_AIM[0], E_AIM[1], follow)).add(V(0, -0.15, 0));
    const pos = a.clone().lerp(b, 0.5).add(c.off).add(V(0.1, 0.05, -0.25).multiplyScalar(follow));
    const kn = chess().pieceWorld(E_FROM, 'center');
    return { pos: pos.add(dip(t, landT(), HIT_DIP)), tgt, fov: c.fov, focus: pos.distanceTo(kn), ap: APERTURE * 0.5 };
  }
  // F: down onto the empty square
  const c = pick('f');
  const sqP = onChess(E_TO);
  const u = easeInOutCubic(seg(t, T.how3 - F_LEAD, T.t1));
  const pos = sqP.clone().add(c.off.clone().multiplyScalar(lerp(1, 0.7, u)));
  return { pos, tgt: sqP, fov: c.fov, focus: pos.distanceTo(sqP), ap: 0.02 };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    T = ch2Times(ctx);
    await boardsReady();
    const ladder = new Ladder(ctx.cin, { chess: { position: CHESS_FEN } });
    ctx.group.add(ladder.group);
    const hand = new CodexHand(ctx.cin.envMap);
    hand.group.scale.setScalar(SQ);
    ctx.group.add(hand.group, hand.shade);
    const sticks = new StickSet(ctx.cin, 28);
    ctx.group.add(sticks.group);
    const how = new AllowedCards(ctx.cin, { words: CH2.how, lit: false, flat: HOW_FLAT });
    await how.ready;
    ctx.group.add(how.group);
    const pool = new PoolLight(ctx.cin.renderer, { radius: F_POOL[0], height: 5, power: 9 });
    ctx.group.add(pool.group);
    // C: lines ruled across the velvet toward each board, from the dark all round
    const ahead: World['ahead'] = [];
    for (const [k, at] of Object.entries(LADDER)) {
      for (let i = 0; i < AHEAD_PER; i++) {
        const a = ((i + 0.5) / AHEAD_PER) * Math.PI * 2 + hash(i * 3.1 + k.length) * 0.5 + (k === 'chess' ? 0.3 : 0);
        const dir = V(Math.cos(a), 0, Math.sin(a));
        // keep to the open velvet behind and beside the row of boards (never from under the lifting camera)
        if (Math.abs(dir.x) > 0.8) dir.set(Math.sign(dir.x) * 0.55, 0, Math.sign(dir.z || 1) * 0.83);
        if (dir.z > 0.3) dir.set(dir.x, 0, -dir.z);
        ahead.push({ from: at.clone().addScaledVector(dir, 14 + 6 * hash(i * 7.7)).setY(0.02), to: at.clone().addScaledVector(dir, 2.75).setY(0.02), d: 0.03 * ahead.length * 0.4 });
      }
    }
    // E: the planned L (d4 → d6 → e6) as warm dashes on the squares
    const dashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PS.fireHot).multiplyScalar(2.2), transparent: true, depthWrite: false });
    const dashes: THREE.Mesh[] = [];
    W = { ladder, hand, sticks, how, pool, ahead, dashes };
    const lpts = [onChess(E_FROM), onChess('d6'), onChess(E_TO)].map((p) => p.add(V(0, 0.006, 0)));
    for (let leg = 0; leg < 2; leg++) {
      const a = lpts[leg];
      const b = lpts[leg + 1];
      const n = leg === 0 ? DASHES * 2 : DASHES;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.004, 0.022), dashMat);
        m.position.copy(a).lerp(b, u);
        m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        m.userData.k = (leg === 0 ? u * 0.67 : 0.67 + u * 0.33);
        ctx.group.add(m);
        dashes.push(m);
      }
    }
  },

  update(ctx, sub: SubFrame) {
    lensPlanes(ctx.cin, LENS.far); // round 9 `far`: this section's planes, whatever drew before (look.ts LENS)
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color(0x020203);
    // ---- the boards: every pool lit (as v2b left them), the fog over the hidden-pieces board
    const fClose = smooth(seg(t, T.how3 - F_LEAD, T.how3 + 0.6));
    W.ladder.set({
      t,
      sub,
      ttt: { light: 1, tree: 0, outcomes: 0, placard: 1, beam: BEAM },
      // (the chess placard steps out of the close shots, where it would fill the foreground)
      chess: { light: 1 - 0.8 * fClose, mod: chessMod(t, s), placard: s === 'C' || s === 'E' || s === 'F' ? 0 : 1, beam: BEAM },
      fog: {
        fog: 0.5,
        light: 0.7,
        beam: BEAM,
        // (its placard would stand in front of the lens in B)
        placard: s === 'B' ? 0 : 1,
        mod: (id, p) => {
          if (id === B_PIECE) Object.assign(p, struck(t, T.and2 - INK_EARLY, B_TIP));
        },
      },
      // (the unknown-rules board only half dissolved here: its endless squares would sheet the whole velvet)
      edge: { light: 1, edge: EDGE, placard: 1, beam: BEAM },
    });
    // ---- F: a small pool closing on the empty square
    W.pool.set({ at: onChess(E_TO), light: s === 'F' ? 1 : 0, radius: lerp(F_POOL[0], F_POOL[1], smooth(seg(t, T.how3, T.t1))), height: 5, sub, time: t, beam: 0.4 });
    // ---- C: the hand reaches for its queen; the line gets there first
    // the hand comes down and settles on the queen's crown by "know" (a soft landing, a touch of overshoot),
    // holds it (choosing), flinches back along the arm when the line lands (a startle: fast, overshoots), and
    // withdraws the way it came while the queen falls
    const reach = move(t, T.you1 - C_LEAD, T.know1 + 0.15, { over: HAND_OVER, settle: 0.3, pIn: 1.6, pOut: 2.8 });
    const away = 1 - reach + move(t, T.allowed1 + RETREAT_LAG, T.allowed1 + RETREAT_LAG + RETREAT, { pIn: 1.5, pOut: 1.8 });
    const recoil = springStep(t, T.allowed1 + RECOIL_LAG, RECOIL_HZ, 0.5);
    // the grip on the crown: the finger's layer behind it and the thumb's in front, along the lens's line of sight
    const queen = chess().game.piece(C_PIECE);
    queen.group.updateWorldMatrix(true, false);
    const crown = queen.group.localToWorld(V(0, queen.geo.top * CROWN_H, 0));
    const lens = camFor(ctx, 'C', t, sub.frameT).pos;
    const exit = move(t, T.allowed1 + RETREAT_LAG, T.allowed1 + RETREAT_LAG + RETREAT, { pIn: 1.5, pOut: 1.8 });
    W.hand.group.position.copy(crown).add(V(HAND_REACH * away * Math.abs(away) + RECOIL[0] * recoil + EXIT[0] * exit, 0.55 * HAND_REACH * away + RECOIL[1] * recoil + EXIT[1] * exit, 0));
    W.hand.group.rotation.set(0, -0.12, 0.12 * away * Math.abs(away) - 0.08 * recoil);
    W.hand.group.visible = s === 'C';
    W.hand.group.updateMatrixWorld(true);
    const closeAt = (x: number) => smooth(seg(x, T.know1 - GRIP_CLOSE[0], T.know1 + GRIP_CLOSE[1])) * (1 - smooth(seg(x, T.allowed1 + RECOIL_LAG, T.allowed1 + RECOIL_LAG + GRIP_OPEN)));
    const close = closeAt(t);
    // the other fingers follow the thumb a beat late, and start curling as the hand nears the piece
    const curl = FINGERS.map((f) => Math.max(closeAt(t - f.lag), 0.45 * smooth(reach) * (1 - exit)));
    W.hand.set({ open: 1 - close, eye: W.hand.group.worldToLocal(lens.clone()), layer: HAND_LAYER, curl });
    // its painted shadow on the board, thrown by the board's own lamp (ch2-hand.ts SHADE)
    // (on the board's top: the height the queen stands at)
    W.hand.shadeOn(chess().pool.spot.getWorldPosition(V(0, 0, 0)), V(0, 0, 0).setFromMatrixPosition(queen.group.matrixWorld).y, s === 'C' ? 1 : 0);
    // ---- D: the question on the squares
    W.how.group.visible = s === 'D';
    if (s === 'D') W.how.update(t, howState(cin.portrait));
    // ---- E: the planned L dashes itself in, then fades once the knight lands
    const lDraw = seg(t, T.cant, T.cant + L_DRAW);
    const lFade = 1 - smooth(seg(t, landT() + 0.2, landT() + 0.8));
    for (const d of W.dashes) d.visible = s === 'E' && (d.userData.k as number) <= lDraw && lFade > 0.01;
    (W.dashes[0]?.material as THREE.MeshBasicMaterial | undefined)?.setValues({ opacity: lFade });
    // ---- every stick in this shot (builder B's StickSet)
    W.sticks.update(t, stickSpecs(s));
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    Object.assign(cin.grade, GRADE);
    if (s === 'E') cin.grade.bloom = GRADE.bloom * 0.7;
    if (s === 'D') cin.grade.exposure = D_EXPOSURE;
  },

  // E: a short shutter keeps the knight crisp in the air
  shutter: (ctx, t) => (shotAt(t) === 'E' ? E_SHUTTER : 0.5),

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? CALLOUT_K.p : CALLOUT_K.l;
    W.sticks.drawGlow(cin, t, stickSpecs(s));
    if (s === 'D') W.how.drawGlow(cin, t);
    const tag = (p: THREE.Vector3, lx: number, ly: number, L: { label: string; sub: string }, a: number, col: string) => {
      const q = cin.project(p);
      if (q.visible) callout(c, q.x, q.y, 22, q.x + lx, q.y + ly, L.label, L.sub, a, col, k);
    };
    if (s === 'A') {
      const safeA = R10_SAFE
        ? smooth(seg(t, T.t0, T.t0 + SAFE_IN)) * (1 - smooth(seg(t, T.stick1 + SAFE_HOLD, T.stick1 + SAFE_HOLD + SAFE_OUT)))
        : smooth(seg(t, T.t0 + 0.2, T.t0 + 0.6)) * (1 - smooth(seg(t, T.stick1 - 0.05, T.stick1 + 0.1)));
      tag(onChess(A_PIECE, 1.3), P ? -120 : -260, P ? -120 : -60, CH2.safe, safeA, PS.fireHot);
    }
    if (s === 'C') {
      const from = cin.project(onChess(C_PIECE, 0.8).lerp(C_FROM, 0.3));
      tag(onChess(C_PIECE, 0.8).lerp(C_FROM, 0.3), P ? 40 : 60, cin.H * (P ? OFF_BOARD_AT.p : OFF_BOARD_AT.l) - from.y, CH2.offBoard, smooth(seg(t, T.allowed1 + 0.1, T.allowed1 + 0.4)) * (1 - smooth(seg(t, T.game - 0.45, T.game - 0.2))), PS.lattice);
    }
    if (s === 'D' && !(P && D_INK_ON)) lyricScrim(c, cin.W, cin.H, D_SCRIM.from, D_SCRIM.alpha);
    if (s === 'E') {
      const kk = P ? CALLOUT_K.pE : CALLOUT_K.lE;
      const lab = (p: THREE.Vector3, lx: number, ly: number, L: { label: string; sub: string }, a: number, col: string) => {
        const q = cin.project(p);
        if (q.visible) callout(c, q.x, q.y, 26, q.x + lx, q.y + ly, L.label, L.sub, a, col, kk);
      };
      lab(onChess(E_TO, 0.05), P ? 30 : 160, P ? -230 : -160, CH2.aimed, smooth(seg(t, T.dodge - AIM_LEAD, T.dodge - AIM_LEAD + 0.25)) * (1 - smooth(seg(t, landT(), landT() + 0.3))), PS.lattice);
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    const [l, p] = LYRIC[s];
    // the choir's answers "(and you fall)" / "(and you're gone)" are the payoff: phone size (as ch1)
    // 9:16 B: the words lie on a lit cream square, so they're inked on it in dark (paper) with no dark pad (round 3,
    // `&r3chess=0` shows the before: a soft grey oval round light type read as a stain on the board)
    const inked = P && ((s === 'B' && B_INK_ON) || (s === 'D' && D_INK_ON));
    const voices = inked
      ? { ...VOICES_ON_PAPER.voices, backing: { font: 'serif' as const, theme: 'paper' as const, scale: BACKING_SCALE } }
      : { ...VOICES.voices, backing: { font: 'serif' as const, theme: 'night' as const, scale: BACKING_SCALE } };
    return { ...VOICES, voices, place: P ? p : l, mode: s === 'D' ? 'quiet' : 'full', pulse: ctx.clock.audio.kickP(t, 0.12), repeatInPlace: true };
  },
};
export default section;
