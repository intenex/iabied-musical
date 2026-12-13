import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { VOICES, layFilmLook, r3On, r4On, LENS, lensPlanes } from '../look.ts';
import { lyricScrim } from './scrim.ts';
import { V2B } from '../copy.ts';
import { Ladder, LADDER, boardsReady, type MoveSpec } from '../../../heroes/ps-boards.ts';
import { Forge, FORGE, forgeReady } from '../../../heroes/ps-forge.ts';
import { PS } from '../palette.ts';
import { readout } from './v2b-hud.ts';
import { PsShore, SHORE, gradeShore } from '../../../heroes/ps-shore.ts';
import { NightBoard } from './final-board.ts';
import { codexReady, CodexFigure } from '../../../heroes/ps-codex.ts';
import { v2bTimes, type V2bTimes } from './v2b-time.ts';
import { pullBack, forgePull, pullClock, L_WIDE_LEAD, G_CARD_P, R4_FRAME, type PullClock } from './v2-pull.ts';
import { voiceWords } from './talk.ts';
import { easeIO, minJerk } from '../../../kit/motion.ts';

/**
 * VERSE 2b · ≈112.9 → ≈133.7 · THE LADDER (builder C). Storyboard: docs/storyboard-08.md
 * (VERSE 2b). Book: Ch. 6, the gameboard ladder ("the more complicated the gameboard, the more
 * advantage goes to the player with more knowledge"): tic-tac-toe has no surprises left (and
 * Ch. 1 fn. ii); chess and Go: moves that shock you, but afterward you see why the rules said you
 * lost; a less observable board; rules you don't understand ("how was that allowed?").
 *
 * Shots (chosen by frame time):
 *   L  start → "Tic"      the forge again, now a diorama standing in the dark on black velvet: the camera
 *                          pulls back from the blacksmith's circle of light; on "mind" the tear the blueprint
 *                          came out of glows (A MIND THAT KNOWS MORE RULES); on "knows more rules than" four
 *                          boards light up beyond the forge, each in its own pool (a cut on "more" to the wide
 *                          of the line, which pulls back slowly): THE LADDER
 *                          "That's what it's like to face a mind that knows more rules than you"
 *   T  "Tic" → "Chess"    rung 1: a whole game of tic-tac-toe plays out (a draw); from "there's" its whole
 *                          tree draws itself above it as a fan of tiny boards; ALL OUTCOMES: KNOWN
 *                          "Tic-tac-toe, there's no surprises, you can see the whole game through"
 *   C  "Chess" → "Hide"   rung 2: the ink rook lands on your back rank and your king topples on "lose"; its
 *                          tree runs off into the dark (MOVES: UNKNOWN · RESULT: KNOWN); then the mate's
 *                          rule-lines glow round the fallen king (THE CAGE = THE RULES)
 *                          "Chess, you lose, but afterward you understand the cage"
 *   F  "Hide" → "change"  rung 3: fog rolls over half the board; pieces move inside it (PIECES: HIDDEN)
 *   E  "change" → "world" rung 4: the frame dissolves, the squares run on into the dark under a faint moon
 *                          (RULES: UNKNOWN: they were always there); from "now" the camera cranes up over the
 *                          endless board and one square lights with a fire
 *   W  "world" → end      match cut: the same square is now the real beach (builder A's ps-shore) seen from
 *                          high above, its lit circle one square of faint ruled lines laid over the night sea;
 *                          the crane keeps rising (THE BEACH · one lit square)
 *                          "Hide the pieces, change the rules: now the whole world is the stage"
 * Words: copy.ts V2B (+ BOARDS). Word times: v2b-time.ts. Boards: heroes/ps-boards.ts; the forge:
 * heroes/ps-forge.ts. Readouts: v2b-hud.ts. Edit map: ../EDIT.md (C · V2A + V2B).
 */

// ---------------------------------------------------------------- tweakables
const R4_ROOM = r4On('room');
/** L: the pools switch on, one per word, on "knows", "more", "rules", "than" */
const POOL_ON = 0.12;
/** L: the forge diorama on the velvet, before rung 1 (world), its scale */
const FORGE_AT = new THREE.Vector3(-5.6, 0, 3.2);
const FORGE_SCALE = 0.42;
/** L: the pull-back from G's framing to the whole forge diorama: L_START, L_MID, L_PULL_AFTER, L_MID_HOLD and
 *  L_WIDE_LEAD live in ./v2-pull.ts (one move on one clock across the match cut v2a G → v2b L) */
/** L: the diorama's hearth (a little lower than in v2a: from out here its flames bloom) */
const L_HEARTH = 0.7;
/** L (round 4): the set's wall and floor keep v2a's brightness across the match cut though the hearth runs lower (× the room's wash) */
const L_WASH = 1.3;
/** L (round 4, `&r4room=0` = before): the match cut keeps v2a's light: the diorama's hearth and its front bounce open
 *  at v2a's levels (`cut`) and ease to L_HEARTH and the diorama's bounce over `ease` s of the pull-back; the
 *  blueprint stays pinned on the set's wall where v2a left it */
const L_MATCH = { hearth: 0.92, bounce: 1, ease: 1.6 };
/** L (round 4, `&r4mitt=0` = before): no frost on the smith's hand in the diorama. At the diorama's scale the frost's
 *  lace closed into a solid white, and his raised hand was a white mitten, the brightest thing on him; without it the
 *  hand is the same cream card as his sleeve */
const L_HAND_FROST = r4On('mitt') ? 0 : 1;
const L_END = { l: { pos: new THREE.Vector3(0.4, 9.6, 16.4), tgt: new THREE.Vector3(7.2, -0.8, -4.4), fov: 37 }, p: { pos: new THREE.Vector3(-7.5, 14, 15), tgt: new THREE.Vector3(6.5, 0.3, -4.2), fov: 60 } };
/** L: then a cut, L_WIDE_LEAD (./v2-pull.ts) before "more" (the first pool lights on "knows", its cone behind the
 *  forge), to the wide of the whole line of boards (the rip's readout cuts out with the forge), which pulls back slowly
 *  from L_WIDE_IN of L_END's distance to L_END, done L_END_BY before the cut on "Tic-tac-toe" (it was one 3 s pull-back from the forge to the line, peaking at 61 px a frame 9:16 and 43 16:9,
 *  with the tic-tac-toe board sweeping past the lens out of focus: mv-08f) */
const L_WIDE_IN = 0.85;
const L_END_BY = 0.3;
/** L and T (sweep 7): the gallery in the dark. Each pool's light spills past its board onto the velvet (`spill` ×
 *  its radius, soft from 0.8), dust drifts in the beams (`motes`), the haze is thinner in T's close (`beamT`), and a
 *  cool moon skims the velvet from behind the line (`rim`, × LADDER_RIM.power) so the floor reads out to the dark;
 *  `velvet` lifts the cloth's colour so its pile shows where the pools spill; `tttL` dims the near (white) board in the
 *  wide so it doesn't burn. Sweep 7, third pass: `beamT` 0.38 → 0.2 (in T's close the haze cone filled the empty
 *  half of the frame before the tree draws; the dust carries the beam now); `rimP` the moon in 9:16, whose high wide
 *  sees its pool alone in the dark past the line (at 1 it read as a blue blob); `beamLP` the wide's haze in 9:16, whose
 *  high side view merged the four cones into one pointed orange plume over the line */
const GALLERY = { spill: 1.6, motes: 1, beamL: 0.42, beamLP: 0.2, beamT: 0.2, rim: 1, rimP: 0.3, velvet: 2.2, tttL: 0.8 };
/** T: the tic-tac-toe game (X then O, a draw), one move every TTT_STEP s from "Tic-tac-toe" */
const TTT_GAME = ['b2', 'a1', 'c3', 'a3', 'a2', 'c2', 'b1', 'b3', 'c1'];
const TTT_STEP = 0.13;
/** T: the close's slow push in (fraction of the distance; 16:9, 9:16).  Sweep 7: CAM.T's 16:9 aim came down from 1.75 to
 *  0.8 m (fov 38 → 45) so the board sits above the read-along (the lines lay across its front edge) with the whole
 *  tree and its outcome rim still in frame; its push is cut to 0.015 so the rim stays 5% clear of the top */
const T_PUSH = { l: 0.015, p: 0.1 };
/** T: the tree draws itself from "there's" over TREE_DUR s; the outcome rim lights on "whole" */
const TREE_DUR = 0.85;
/** C: THE CAGE = THE RULES hangs this many px above this square (16:9 `l`, 9:16 `p`), on clear floor (sweep 7: 190 px
 *  over f1 in 16:9 it sat on the ink rook's head on e1; 260 px over it in 9:16 it grazed the rook's head) */
const CAGE_CHIP = { l: { sq: 'd3', lift: 120 }, p: { sq: 'f1', lift: 340 } } as const;
/** C: the ink rook lands this long after "Chess"; the king topples on "lose" */
const ROOK_LAG = 0.3;
const CHESS_TREE_DUR = 1.0;
/** F: moves inside the fog (from "Hide") */
const FOG_MOVES: [string, string, number][] = [
  ['c6', 'b4', 0.5],
  ['c3', 'b5', 0.9],
  ['a8', 'c8', 1.2],
];
/** W: the board laid over the world: one square (m) holds the beach's lit circle (radius 6.5) */
const WORLD_SQUARE = 11;
/** E → W: the crane looks down at this pitch (rad from horizontal); its distance before the cut (from the
 *  beach square, m) and after it (from the fire: WORLD_SQUARE / 0.5 × that, so the square matches), then rising */
const CRANE_PITCH = 1.15;
const CRANE_D0 = { l: 1.9, p: 1.75 };
const CRANE_RISE = { l: 1.7, p: 1.45 };
/** W: the rise lands this long after "stage" ends, at rest just before the cut to chorus 2 (round 3, mv-08g: 0.3 ran
 *  past the cut, so the crane was still moving when the chessboard cut in) */
const W_RISE_END = 0.15;
/** W: as builder D's final overhead (sweep 7: the same board, painted on the world in codex ink, final-board.ts):
 *  the moonlit overhead fill, the ink's strength, the checker's wash, the moon on the paper sea, bloom cut */
const SKY_FILL = 1.6;
const BOARD_LINES = 1.0;
const BOARD_DARK = 0.62;
const BOARD_MOON = 3.0;
/** W: the sea half of the board rides just over the paper wave crests (as final.ts SEA_Y / SEA_SLOPE) */
const SEA_Y = 0.05;
const SEA_SLOPE = 0.0125;
/** W: the sea half's squares painted as codex water, the paper wave rows lying flat under it (as final.ts SEA_WATER;
 *  sweep 7: from above the rows read as even navy stripes under the board): its strength, the moon's level on it, the
 *  fire's warmth on the nearest squares, and the checker's wash over it as a part of the sand's */
const SEA_WATER = { k: 1, light: 0.6, fire: 0.1, wash: 0.5 };
const HIGH_BLOOM = 0.12;
const HIGH_HALATION = 0.08;
/** W: the people on the beach (seen from above: tiny figures and their long shadows in the lit square) */
const BEACH_PEOPLE: { kind: 'lookout' | 'skeptic' | 'w1' | 'w2' | 'w3'; at: THREE.Vector3; face: 1 | -1; yaw: number }[] = [
  { kind: 'skeptic', at: new THREE.Vector3(-0.4, 0, -4.3), face: 1, yaw: 0.3 },
  { kind: 'lookout', at: new THREE.Vector3(-2.3, 0, -1.9), face: -1, yaw: -0.2 },
  { kind: 'w1', at: new THREE.Vector3(2.6, 0, -3.6), face: 1, yaw: 0.1 },
  { kind: 'w2', at: new THREE.Vector3(-3.6, 0, -3.8), face: -1, yaw: 0.2 },
  { kind: 'w3', at: new THREE.Vector3(3.9, 0, -0.9), face: -1, yaw: -0.3 },
];
/** W: the cut lands this long before "world" */
const W_LEAD = 0.04;
/** E: the cut from the edgeless board to high over its one lit square comes this long before "now" */
const NOW_CUT_LEAD = 0.1;
/** E: in the wide, from this long after "rules" (the 2nd) until the cut on "now", the board's pool goes out
 *  (down to POOL_LEFT) and the one square's fire comes up, so the close over that square opens dark, exposed
 *  like the wide and the beach after it (round 2 cut into the full pool: a blown-out cream frame, luma 31 -> 134
 *  16:9 / 170 9:16, then the pool drained and the pieces shrank over 0.4 s inside the close, read as a dive) */
const LIGHTS_OUT_FROM = 0.0;
const POOL_LEFT = 0.08;
/** E, the close over the lit square (from the cut on "now"): exposure, so the fire-lit squares sit near the wide's
 *  and the beach's level */
const NOW_EXPOSURE = { l: 0.42, p: 0.34 };
/** C: the move down to the fallen king runs from C2_FROM s before "but" to C2_LAND s before "cage" (round 3, mv-08g:
 *  it landed on "understand" after 2.1 s, 51 px/frame 9:16, 36 16:9; now it lands as "the cage" is sung, while the
 *  cage's rule-lines glow). 9:16 (tenth pass): from "lose" as the king topples to 0.3 s after "cage", just before
 *  the cut on "Hide" (a negative C2_LAND lands after "cage"), so the push has 4.2 s) */
/** C (16:9): the frame's foot darkens under the read-along, so the chess line's unsung half reads on the lit squares
 *  (round 3; `&r3cage=0` shows the before). `from` = where the dark starts (fraction of the height), `alpha` at the edge */
const C_SCRIM = { from: 0.7, alpha: 0.8 };
const C_SCRIM_ON = r3On('cage');
const C2_FROM = { l: 0.1, p: 0.5 };
const C2_LAND = { l: 0.1, p: -0.3 };
/** C: the move down to the king runs on pullBack() (its distance shrinks geometrically, the aim slides in step, the
 *  lens closes at an even zoom rate: fovGeo) (1) or a straight lerp of the camera, the aim and the lens (0). The lerp
 *  pushed in hardest at its end, where the distance is small. Tenth pass, 9:16: 31.8 -> 21.6 px/frame, with C2_FROM /
 *  C2_LAND.p and CAM.C2.p's fov 52 -> 60 (C's: a pure dolly, the end a little wider); 16:9 (22.5) keeps the lerp */
const C2_GEO = { l: 0, p: 1 };
/** cameras: offset from the rung's world position (landscape / portrait), lens */
const CAM = {
  T: { l: { pos: new THREE.Vector3(0, 2.3, 8.4), tgt: new THREE.Vector3(0, 0.8, -1.2), fov: 45 }, p: { pos: new THREE.Vector3(0, 2.5, 11.5), tgt: new THREE.Vector3(0, 2.05, -1.2), fov: 54 } },
  C: { l: { pos: new THREE.Vector3(0.6, 3.2, 6.8), tgt: new THREE.Vector3(0.2, 1.2, -1.4), fov: 40 }, p: { pos: new THREE.Vector3(0.3, 4.0, 9.2), tgt: new THREE.Vector3(0.1, 1.5, -1.4), fov: 60 } },
  /** C, on "understand": down to the fallen king and the glowing cage */
  C2: { l: { pos: new THREE.Vector3(1.6, 2.4, 3.4), tgt: new THREE.Vector3(1.0, 0.1, 1.4), fov: 38 }, p: { pos: new THREE.Vector3(1.3, 3.0, 4.0), tgt: new THREE.Vector3(1.0, 0.1, 1.3), fov: 60 } },
  F: { l: { pos: new THREE.Vector3(-1.2, 3.3, 5.6), tgt: new THREE.Vector3(-0.3, 0.3, 0), fov: 40 }, p: { pos: new THREE.Vector3(-0.8, 4.4, 7.4), tgt: new THREE.Vector3(-0.3, 0.3, 0), fov: 58 } },
  E: { l: { pos: new THREE.Vector3(0.4, 3.4, 5.6), tgt: new THREE.Vector3(0, 0.1, 0), fov: 42 }, p: { pos: new THREE.Vector3(0.3, 4.4, 7.4), tgt: new THREE.Vector3(0, 0.1, 0), fov: 60 } },
  /** E, from "now": craning up until the board is a sea seen from above, the beach one lit square */
  E2: { l: { pos: new THREE.Vector3(0.55, 5.2, 4.6), tgt: new THREE.Vector3(0.25, 0, -0.4), fov: 42 }, p: { pos: new THREE.Vector3(0.45, 7.0, 5.6), tgt: new THREE.Vector3(0.25, 0, -0.7), fov: 56 } },
};
const APERTURE = 0.03;
const GRADE = { exposure: 1.0, bloom: 0.24, halation: 0.14, vignette: 0.46, contrast: 1.12 };

// ---------------------------------------------------------------- state
interface State {
  ladder: Ladder;
  forge: Forge;
  shore: PsShore;
  grid: [NightBoard, NightBoard];
  people: CodexFigure[];
  T: V2bTimes;
  /** the forge pull-back's clock, shared with v2a's G */
  pull: PullClock;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'L' | 'T' | 'C' | 'F' | 'E' | 'W';
/** a lens change from fov a to b (deg) at an even zoom rate: tan(fov / 2) moves geometrically */
function fovGeo(a: number, b: number, u: number) {
  const ta = Math.tan(THREE.MathUtils.degToRad(a / 2));
  const tb = Math.tan(THREE.MathUtils.degToRad(b / 2));
  return 2 * THREE.MathUtils.radToDeg(Math.atan(ta * Math.pow(tb / ta, u)));
}

function shotAt(T: V2bTimes, t: number): Shot {
  if (t < T.tictactoe - 0.25) return 'L';
  if (t < T.chess - 0.15) return 'T';
  if (t < T.hide - 0.15) return 'C';
  if (t < T.change - 0.1) return 'F';
  if (t < T.world - W_LEAD) return 'E';
  return 'W';
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin); // the film's shared look (sweep 10): ../look.ts FILM_LOOK
    await boardsReady();
    await forgeReady();
    const T = v2bTimes(ctx);
    const tttMoves = TTT_GAME.map((at, i) => ({ at, t: T.tictactoe + 0.05 + i * TTT_STEP }));
    const chessMoves: MoveSpec[] = [{ from: 'e8', to: 'e1', t: T.chess + ROOK_LAG, dur: 0.4 }];
    const fogMoves: MoveSpec[] = FOG_MOVES.map(([from, to, d]) => ({ from, to, t: T.hide + d }));
    const ladder = new Ladder(ctx.cin, {
      ttt: { moves: tttMoves },
      chess: { position: '4r1k1/5ppp/8/7Q/8/8/5PPP/6K1', moves: chessMoves, topples: [{ sq: 'g1', t: T.lose, dir: 0.4 }] },
      fog: { moves: fogMoves },
    });
    ctx.group.add(ladder.group);
    // (round 4: the diorama keeps its wall and floor as a stage set; `&r4room=0` = the bare diorama)
    const forge = new Forge(ctx.cin, { hits: [], room: 'set' });
    forge.group.position.copy(FORGE_AT);
    forge.group.scale.setScalar(FORGE_SCALE);
    ctx.group.add(forge.group);
    // the real world (builder A's shore), for the last beat only; it stands at the origin
    const shore = new PsShore(ctx.cin, { rows: 26, sparks: 40 });
    shore.group.visible = false;
    ctx.group.add(shore.group);
    // the board painted on the world: the sand half on the crumpled sand itself, the sea half over the wave crests
    const gridSand = new NightBoard({ square: WORLD_SQUARE, centre: SHORE.fire, radius: 1500, zMin: SHORE.waterZ - 0.4, ground: shore.sand.geometry, lift: 0.03 });
    const gridSea = new NightBoard({ square: WORLD_SQUARE, centre: SHORE.fire, radius: 1500, y: SEA_Y, zMax: SHORE.waterZ - 0.4, slope: SEA_SLOPE, water: true });
    const grid: [NightBoard, NightBoard] = [gridSand, gridSea];
    for (const g of grid) shore.group.add(g.mesh, g.glowMesh);
    shore.group.add(gridSea.waterMesh!);
    // from above, a moonlit overhead fill lets the paper sand and sea read under the board (W only)
    const skyFill = new THREE.DirectionalLight(new THREE.Color(PS.moon).lerp(new THREE.Color(PS.cotton), 0.45), 0);
    skyFill.position.set(-20, 120, 30);
    skyFill.target.position.set(0, 0, -20);
    shore.group.add(skyFill, skyFill.target);
    shore.group.userData.skyFill = skyFill;
    await codexReady();
    const people = BEACH_PEOPLE.map((b) => {
      const f = new CodexFigure(ctx.cin, b.kind).listen(voiceWords(ctx.clock, b.kind));
      shore.group.add(f.root);
      return f;
    });
    ST.set(ctx, { ladder, forge, shore, grid, people, T, pull: pullClock(ctx) });
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const S = ST.get(ctx)!;
    const T = S.T;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    cin.scene.background = new THREE.Color(0x020203);

    const on = (w: number) => smooth(seg(t, w - 0.02, w + POOL_ON));
    const L = S.ladder;
    const world = shot === 'W';
    // round 9 `far`: the wide (W) poses the shore (its far plane); the ladder's shots never do (look.ts LENS)
    lensPlanes(cin, world ? LENS.shoreFar : LENS.far);
    L.group.visible = !world;
    S.shore.group.visible = world;
    // the placards name the rungs in the wide shot; in the close ones the rung's title is on the HUD
    const plac = shot === 'L' ? 1 : 0;
    // after "change", the endless board runs out under everything: the other rungs go dark
    const others = 1 - smooth(seg(t, T.change, T.rules2));
    const lightsOut = smooth(seg(t, T.rules2 + LIGHTS_OUT_FROM, T.now - NOW_CUT_LEAD));
    const gal = shot === 'L' || shot === 'T';
    const pool = gal ? { spill: GALLERY.spill, motes: GALLERY.motes, beam: shot === 'T' ? GALLERY.beamT : P ? GALLERY.beamLP : GALLERY.beamL } : {};
    L.set({
      t,
      sub,
      rim: gal ? (P ? GALLERY.rimP : GALLERY.rim) : 0,
      // (not in the forge's close: the velvet there takes the hearth, which would only brighten it as it comes in)
      velvet: gal && !(shot === 'L' && sub.frameT < T.more - L_WIDE_LEAD) ? GALLERY.velvet : 1,
      ttt: { ...pool, light: on(T.knows) * (shot === 'E' ? others : shot === 'L' ? GALLERY.tttL : 1), placard: plac, tree: shot === 'T' ? seg(t, T.theres - 0.05, T.theres - 0.05 + TREE_DUR) : 0, outcomes: seg(t, T.whole1 - 0.1, T.whole1 + 0.3), show: shot === 'E' ? others : 1 },
      chess: { ...pool, light: on(T.more) * (shot === 'E' ? others : 1), placard: plac, tree: shot === 'C' ? seg(t, T.chess, T.chess + CHESS_TREE_DUR) : 0, cage: seg(t, T.understand - 0.3, T.cage), show: shot === 'E' ? others : 1 },
      fog: { ...pool, light: on(T.rules1) * (shot === 'E' ? others : 1), placard: plac, fog: seg(t, T.hide - 0.4, T.hide + 0.5), show: shot === 'E' ? others : 1 },
      edge: {
        ...pool,
        // as the beach's fire comes up, the board's own pool goes out: one square stays lit (all in the wide, before the cut)
        light: on(T.than) * (1 - (1 - POOL_LEFT) * lightsOut),
        placard: plac,
        edge: seg(t, T.change, T.rules2 + 0.4),
        sea: 0,
        beach: lightsOut,
        radius: lerp(2.6, 1.3, seg(t, T.change, T.rules2 + 0.4)),
      },
    });

    // the forge diorama (only seen in L): frosted, the smith staring at his hand, the tear glowing on "mind"
    const F = S.forge;
    F.group.visible = shot === 'L';
    S.grid[0].update({ reveal: world ? 1 : 0, glow: BOARD_LINES, dark: BOARD_DARK, fire: world ? 1 : 0 });
    S.grid[1].update({ reveal: world ? 1 : 0, glow: BOARD_LINES, dark: BOARD_DARK * SEA_WATER.wash, fire: world ? 1 : 0, water: world ? SEA_WATER.k : 0, waterLight: SEA_WATER.light, waterFire: SEA_WATER.fire });
    if (world) S.people.forEach((f, i) => f.pose({ t, pos: BEACH_PEOPLE[i].at, face: BEACH_PEOPLE[i].face, yaw: BEACH_PEOPLE[i].yaw }));
    if (shot === 'L') {
      const sm = { pos: FORGE.smith.clone().add(new THREE.Vector3(0.1, 0, 0)), lean: 0.02, head: 0.32, tongs: 0, hammer: 0, openHand: 1, armF: [0, 0, 0] as [number, number, number], armB: [0, 0, 0] as [number, number, number] };
      F.smith.pose(sm);
      const look = F.smith.world('head', 30, 160).add(new THREE.Vector3(0.12 * FORGE_SCALE, -0.12 * FORGE_SCALE, 0));
      sm.armF = [...F.smith.reachF(look, 0.9, -1), 0.9] as [number, number, number];
      const handRest = sm.pos.clone().add(new THREE.Vector3(0.08, 0.78, 0)).multiplyScalar(FORGE_SCALE).add(FORGE_AT);
      sm.armB = [...F.smith.reachB(handRest, 0, 1), 0] as [number, number, number];
      const matchU = smooth(seg(t, T.t0, T.t0 + L_MATCH.ease));
      F.set(cin, {
        t,
        sub,
        hearth: R4_ROOM ? lerp(L_MATCH.hearth, L_HEARTH, matchU) : L_HEARTH,
        rip: 0.4 + 0.6 * smooth(seg(t, T.mind - 0.3, T.mind + 0.2)),
        drop: R4_ROOM ? 1 : 0,
        pinned: R4_ROOM ? 1 : 0,
        unroll: 1,
        draw: 1,
        bpGlow: 1,
        smith: sm,
        press: 1,
        frost: 1.25,
        frostAmt: 1,
        handFrost: L_HAND_FROST,
        card: 1,
        cardAt: P && R4_FRAME ? G_CARD_P : undefined,
        cardLight: 1,
        bounce: R4_ROOM ? lerp(L_MATCH.bounce, 0.5, matchU) : 0.5,
        wash: lerp(1, L_WASH, matchU),
      });
    }

    // ---- camera
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 40;
    let focus: number | undefined;
    if (shot === 'L') {
      // from v2a's last framing back to the whole forge diorama (its rip glowing on "mind"); a cut on "more" (picked
      // on the frame's time) to the whole line of boards, its pools switching on, as the wide pulls back slowly
      const toW = (v: THREE.Vector3) => v.clone().multiplyScalar(FORGE_SCALE).add(FORGE_AT);
      if (sub.frameT < T.more - L_WIDE_LEAD) {
        // one move with v2a's G (./v2-pull.ts): it started there after "how", so it runs on through the cut
        const mid = forgePull(k, S.pull, t);
        pos = toW(mid.pos);
        tgt = toW(mid.tgt);
        fov = mid.fov;
      } else {
        const e = L_END[k];
        const u2 = minJerk(seg(t, T.more - L_WIDE_LEAD, T.tictactoe - L_END_BY));
        const wide = pullBack(e.tgt.clone().lerp(e.pos, L_WIDE_IN), e.tgt, e.pos, e.tgt, u2);
        pos = wide.pos;
        tgt = wide.tgt;
        fov = e.fov;
      }
      focus = pos.distanceTo(tgt);
    } else {
      const rung = shot === 'T' ? LADDER.ttt : shot === 'C' ? LADDER.chess : shot === 'F' ? LADDER.fog : LADDER.edge;
      const c = CAM[shot === 'W' ? 'E' : shot][k];
      pos = rung.clone().add(c.pos);
      tgt = rung.clone().add(c.tgt);
      fov = c.fov;
      if (shot === 'C') {
        const u = minJerk(seg(t, T.but - C2_FROM[k], T.cage - C2_LAND[k]));
        const c2 = CAM.C2[k];
        if (C2_GEO[k]) {
          const pb = pullBack(pos, tgt, rung.clone().add(c2.pos), rung.clone().add(c2.tgt), u);
          pos = pb.pos;
          tgt = pb.tgt;
          fov = fovGeo(c.fov, c2.fov, u);
        } else {
          pos.lerp(rung.clone().add(c2.pos), u);
          tgt.lerp(rung.clone().add(c2.tgt), u);
          fov = lerp(c.fov, c2.fov, u);
        }
      } else if (shot === 'E') {
        // on "now" a cut (picked on the frame's time; no dive) to high over the one square that lights with a fire,
        // looking down at CRANE_PITCH: the framing the match cut on "world" picks up
        if (sub.frameT >= T.now - NOW_CUT_LEAD) {
          const beach = L.rungs.edge.beachWorld();
          const dir = new THREE.Vector3(0, Math.sin(CRANE_PITCH), Math.cos(CRANE_PITCH));
          pos = beach.clone().addScaledVector(dir, CRANE_D0[k]);
          tgt = beach;
          fov = CAM.E2[k].fov;
        }
      } else if (shot === 'W') {
        // the same framing, the square now the beach's lit circle; then rising
        const dir = new THREE.Vector3(0, Math.sin(CRANE_PITCH), Math.cos(CRANE_PITCH));
        const d0 = CRANE_D0[k] * (WORLD_SQUARE / 0.5);
        // rising from rest (the "now" framing above was still), easing out to rest before the next section
        const u = easeIO(seg(t, T.world - W_LEAD, T.stageEnd + W_RISE_END), 1.7, 1.4);
        const fire = new THREE.Vector3(0, 0, 0);
        pos = fire.clone().addScaledVector(dir, d0 * lerp(1, CRANE_RISE[k], u));
        tgt = fire;
        fov = CAM.E2[k].fov;
      } else {
        const t0 = shot === 'T' ? T.tictactoe : T.hide;
        pos.lerp(tgt, (shot === 'T' ? T_PUSH[k] : 0.1) * easeInOutCubic(seg(t, t0 - 0.3, t0 + 4)));
      }
      focus = pos.distanceTo(tgt);
    }
    // (no handheld shake: the boards hold still, the polish pass's calm-camera rule)
    const ap = shot === 'T' ? 0.012 : shot === 'E' && sub.frameT >= T.now - NOW_CUT_LEAD ? 0.012 : shot === 'W' ? 0 : APERTURE;
    cin.shot(pos, tgt, { fov, aperture: ap, focus });
    Object.assign(cin.grade, GRADE);
    if (shot === 'E' && sub.frameT >= T.now - NOW_CUT_LEAD) cin.grade.exposure = NOW_EXPOSURE[k];
    if (world) {
      // from above: the fire swells so its circle fills its square (as builder D's final), the moon lifts the paper sea
      S.shore.update(cin, { t, fire: 1, intensity: 4, radius: 7.2, sparks: 0, smoke: 0.2, moon: BOARD_MOON, glade: 0.6, lay: { front: 1500, soft: 1 } });
      (S.shore.group.userData.skyFill as THREE.DirectionalLight).intensity = SKY_FILL;
      gradeShore(cin, { vignette: 0.55 });
      cin.grade.bloom = HIGH_BLOOM;
      cin.grade.halation = HIGH_HALATION;
    }
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const R = S.ladder.rungs;
    const P = cin.portrait;
    const at = (v: THREE.Vector3) => cin.project(v);
    if (shot === 'C' && !P && C_SCRIM_ON) lyricScrim(cin.hud, cin.W, cin.H, C_SCRIM.from, C_SCRIM.alpha);
    if (shot === 'L') {
      S.forge.glow(cin, 0.8);
      const m = at(S.forge.anchor('rip'));
      readout(cin, P ? cin.W / 2 : m.x + 160, P ? m.y - 360 : m.y - 160, V2B.mind.label, V2B.mind.value, smooth(seg(t, T.mind - 0.1, T.mind + 0.25)) * (t < T.more - L_WIDE_LEAD ? 1 : 0), { color: '#9EC2FF', align: P ? 'center' : 'left', from: { x: m.x, y: m.y }, ring: 22 });
      const a = smooth(seg(t, T.than, T.you1 + 0.2));
      readout(cin, cin.W / 2, P ? 300 : 150, V2B.title, V2B.titleSub, a, { align: 'center', k: 1.15 });
    }
    if (shot === 'C') {
      const a = smooth(seg(t, T.lose, T.lose + 0.25)) * (1 - smooth(seg(t, T.understand - 0.2, T.understand + 0.1)));
      readout(cin, cin.W / 2, P ? cin.H * 0.62 : cin.H * 0.62, V2B.chessReadout.label, V2B.chessReadout.value, a, { align: 'center' });
      const b = smooth(seg(t, T.understand + 0.2, T.understand + 0.5));
      const p = at(R.chess.sqWorld(P ? CAGE_CHIP.p.sq : CAGE_CHIP.l.sq));
      readout(cin, p.x, p.y - (P ? CAGE_CHIP.p.lift : CAGE_CHIP.l.lift), V2B.cage, '', b, { align: 'center', color: PS.fireHot });
    }
    if (shot === 'F') {
      const a = smooth(seg(t, T.pieces - 0.2, T.pieces + 0.15));
      readout(cin, cin.W / 2, P ? cin.H * 0.3 : cin.H * 0.2, V2B.fogReadout.label, V2B.fogReadout.value, a, { align: 'center', color: '#ECE6D8' });
    }
    if (shot === 'E') {
      const a = smooth(seg(t, T.rules2 - 0.1, T.rules2 + 0.2)) * (1 - smooth(seg(t, T.now + 0.1, T.now + 0.4)));
      readout(cin, cin.W / 2, P ? cin.H * 0.3 : cin.H * 0.2, V2B.edgeReadout.label, V2B.edgeReadout.value, a, { align: 'center', color: '#ECE6D8' });
    }
    if (shot === 'W') {
      const b = smooth(seg(t, T.world + 0.15, T.world + 0.45));
      const p = at(new THREE.Vector3(0, 0, 0));
      readout(cin, P ? cin.W / 2 : p.x + 120, P ? p.y - 260 : p.y - 170, V2B.beach.label, V2B.beach.value, b, { align: P ? 'center' : 'left', color: PS.fireHot, from: { x: p.x, y: p.y }, ring: 26 });
    }
  },

  shutter: 0.5,
  samples: 9,

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    return { ...VOICES, place: P ? 0.86 : 0.88 };
  },
};
export default section;
