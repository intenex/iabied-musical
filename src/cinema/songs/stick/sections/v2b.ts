import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake } from '../../../kit/anim.ts';
import { VOICES } from '../look.ts';
import { V2B } from '../copy.ts';
import { Ladder, LADDER, boardsReady, type MoveSpec } from '../../../heroes/ps-boards.ts';
import { callout } from '../../../hud.ts';
import { v2bTimes, type V2bTimes } from './v2b-time.ts';

/**
 * VERSE 2b · ≈112.9 → ≈133.7 · THE LADDER (builder C). Storyboard: docs/storyboard-08.md
 * (VERSE 2b). Book: Ch. 6, the gameboard ladder ("the more complicated the gameboard, the more
 * advantage goes to the player with more knowledge"): tic-tac-toe has no surprises left (and
 * Ch. 1 fn. ii); chess and Go: moves that shock you, but afterward you see why the rules said you
 * lost; a less observable board; rules you don't understand ("how was that allowed?").
 *
 * Shots (chosen by frame time):
 *   L  start → "Tic"      four boards wait on black velvet; their pools switch on, one per word,
 *                          on "more rules than you": THE LADDER
 *                          "That's what it's like to face a mind that knows more rules than you"
 *   T  "Tic" → "Chess"    rung 1: a whole game of tic-tac-toe plays out (a draw), then its whole tree
 *                          draws itself above it; ALL OUTCOMES: KNOWN
 *                          "Tic-tac-toe, there's no surprises, you can see the whole game through"
 *   C  "Chess" → "Hide"   rung 2: the ink rook lands on your back rank, your king topples on "lose";
 *                          the tree runs off into the dark (MOVES: UNKNOWN · RESULT: KNOWN); then the
 *                          mate's rule-lines glow round the fallen king (THE CAGE = THE RULES)
 *                          "Chess, you lose, but afterward you understand the cage"
 *   F  "Hide" → "change"  rung 3: fog rolls over half the board; pieces move inside it (PIECES: HIDDEN)
 *   E  "change" → end     rung 4: the frame dissolves, the squares run on into the dark (RULES:
 *                          UNKNOWN); the camera rises: the dark squares become the night sea and the
 *                          beach is one lit square        "Hide the pieces, change the rules: now the
 *                          whole world is the stage"
 * Words: copy.ts V2B (+ BOARDS). Word times: v2b-time.ts. Boards: heroes/ps-boards.ts.
 * Edit map: ../EDIT.md (C · V2A + V2B).
 */

// ---------------------------------------------------------------- tweakables
/** L: the pools switch on, one per word, on "more", "rules", "than", "you" */
const POOL_ON = 0.12;
/** T: the tic-tac-toe game (X then O, a draw), one move every TTT_STEP s from "Tic-tac-toe" */
const TTT_GAME = ['b2', 'a1', 'c3', 'a3', 'a2', 'c2', 'b1', 'b3', 'c1'];
const TTT_STEP = 0.2;
/** T: the tree draws itself from "no" over TREE_DUR s */
const TREE_DUR = 1.7;
/** C: the ink rook lands this long after "Chess"; the king topples on "lose" */
const ROOK_LAG = 0.3;
const CHESS_TREE_DUR = 1.1;
/** F: moves inside the fog (from "Hide") */
const FOG_MOVES: [string, string, number][] = [
  ['c6', 'b4', 0.5],
  ['c3', 'b5', 0.9],
  ['a8', 'c8', 1.2],
];
/** cameras: offset from the rung's world position (landscape / portrait), lens */
const CAM = {
  L: { l: { pos: new THREE.Vector3(-4.5, 6.5, 13.5), tgt: new THREE.Vector3(9.3, 0.4, -1), fov: 38 }, p: { pos: new THREE.Vector3(-6, 9, 18), tgt: new THREE.Vector3(9.3, 0.4, -1), fov: 60 } },
  T: { l: { pos: new THREE.Vector3(0, 2.6, 8.2), tgt: new THREE.Vector3(0, 1.7, -1), fov: 36 }, p: { pos: new THREE.Vector3(0, 3.2, 10.5), tgt: new THREE.Vector3(0, 2.0, -1), fov: 58 } },
  C: { l: { pos: new THREE.Vector3(0, 3.4, 7.4), tgt: new THREE.Vector3(0, 1.2, -1.2), fov: 38 }, p: { pos: new THREE.Vector3(0, 4.2, 9.5), tgt: new THREE.Vector3(0, 1.5, -1.2), fov: 60 } },
  F: { l: { pos: new THREE.Vector3(-1.5, 3.6, 6.4), tgt: new THREE.Vector3(0, 0.3, 0), fov: 38 }, p: { pos: new THREE.Vector3(-1, 4.6, 8.5), tgt: new THREE.Vector3(0, 0.3, 0), fov: 58 } },
  E: { l: { pos: new THREE.Vector3(0, 4.2, 6.8), tgt: new THREE.Vector3(0, 0, 0), fov: 40 }, p: { pos: new THREE.Vector3(0, 5.2, 9), tgt: new THREE.Vector3(0, 0, 0), fov: 60 } },
};
/** E: on "world" the camera rises to look down on the endless board */
const RISE = { l: new THREE.Vector3(0, 22, 9), p: new THREE.Vector3(0, 28, 12) };
const APERTURE = 0.05;
const GRADE = { exposure: 1.0, bloom: 0.3, vignette: 0.45 };

// ---------------------------------------------------------------- state
interface State {
  ladder: Ladder;
  T: V2bTimes;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'L' | 'T' | 'C' | 'F' | 'E';
function shotAt(T: V2bTimes, t: number): Shot {
  if (t < T.tictactoe - 0.25) return 'L';
  if (t < T.chess - 0.15) return 'T';
  if (t < T.hide - 0.15) return 'C';
  if (t < T.change - 0.1) return 'F';
  return 'E';
}

const section: CinemaSection = {
  async setup(ctx) {
    await boardsReady();
    const T = v2bTimes(ctx);
    const tttMoves = TTT_GAME.map((at, i) => ({ at, t: T.tictactoe + i * TTT_STEP }));
    const chessMoves: MoveSpec[] = [{ from: 'e8', to: 'e1', t: T.chess + ROOK_LAG, dur: 0.4 }];
    const fogMoves: MoveSpec[] = FOG_MOVES.map(([from, to, d]) => ({ from, to, t: T.hide + d }));
    const ladder = new Ladder(ctx.cin, {
      ttt: { moves: tttMoves },
      chess: { position: '4r1k1/5ppp/8/7Q/8/8/5PPP/6K1', moves: chessMoves, topples: [{ sq: 'g1', t: T.lose, dir: 0.4 }] },
      fog: { moves: fogMoves },
    });
    ctx.group.add(ladder.group);
    ST.set(ctx, { ladder, T });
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
    L.set({
      t,
      sub,
      ttt: { light: on(T.more), tree: seg(t, T.no, T.no + TREE_DUR), outcomes: seg(t, T.whole1 - 0.1, T.whole1 + 0.4) },
      chess: { light: on(T.rules1), tree: seg(t, T.chess, T.chess + CHESS_TREE_DUR), cage: seg(t, T.understand - 0.3, T.cage) },
      fog: { light: on(T.than), fog: seg(t, T.hide - 0.4, T.hide + 0.5) },
      edge: { light: on(T.you1), edge: seg(t, T.change, T.rules2 + 0.4), sea: seg(t, T.world - 0.3, T.stage), beach: seg(t, T.whole2, T.world + 0.4), radius: lerp(2.6, 1.0, seg(t, T.change, T.rules2 + 0.4)) },
    });

    // camera
    const rung = shot === 'T' ? LADDER.ttt : shot === 'C' ? LADDER.chess : shot === 'F' ? LADDER.fog : shot === 'E' ? LADDER.edge : new THREE.Vector3();
    const c = CAM[shot][k];
    const pos = rung.clone().add(c.pos);
    const tgt = rung.clone().add(c.tgt);
    if (shot === 'L') {
      const u = easeInOutCubic(seg(t, T.t0, T.tictactoe));
      pos.lerp(tgt, -0.05 + 0.18 * u);
    } else if (shot === 'E') {
      const u = easeInOutCubic(seg(t, T.now - 0.2, T.stage + 0.2));
      pos.lerp(rung.clone().add(RISE[k]), u);
    } else {
      const t0 = shot === 'T' ? T.tictactoe : shot === 'C' ? T.chess : T.hide;
      const u = easeInOutCubic(seg(t, t0 - 0.3, t0 + 4));
      pos.lerp(tgt, 0.12 * u);
    }
    pos.add(shake(t, 0.01, 81));
    cin.shot(pos, tgt, { fov: c.fov, aperture: APERTURE, focus: pos.distanceTo(tgt) });
    Object.assign(cin.grade, GRADE);
  },

  hud(ctx, t) {
    const S = ST.get(ctx);
    if (!S) return;
    const T = S.T;
    const cin = ctx.cin;
    const c = cin.hud;
    const shot = shotAt(T, t);
    const k = cin.portrait ? 1.5 : 1.3;
    const R = S.ladder.rungs;
    const at = (v: THREE.Vector3) => cin.project(v);
    if (shot === 'T') {
      const a = smooth(seg(t, T.whole1 - 0.1, T.whole1 + 0.3));
      const p = at(R.ttt.poolCentre().add(new THREE.Vector3(0, 4.2, -2)));
      callout(c, p.x, p.y, 18, p.x + (cin.portrait ? 60 : 200), p.y - 60, V2B.tttReadout.label, V2B.tttReadout.value, a, '#FFD08A', k);
    }
    if (shot === 'C') {
      const a = smooth(seg(t, T.lose, T.lose + 0.3));
      const p = at(R.chess.sqWorld('g1'));
      callout(c, p.x, p.y, 22, p.x + (cin.portrait ? -40 : 160), p.y - 220, V2B.chessReadout.label, V2B.chessReadout.value, a, '#FFD08A', k);
    }
    if (shot === 'F') {
      const a = smooth(seg(t, T.pieces - 0.2, T.pieces + 0.2));
      const p = at(R.fog.sqWorld('b4'));
      callout(c, p.x, p.y, 22, p.x + 160, p.y - 200, V2B.fogReadout.label, V2B.fogReadout.value, a, '#ECE6D8', k);
    }
    if (shot === 'E') {
      const a = smooth(seg(t, T.rules2, T.rules2 + 0.3)) * (1 - smooth(seg(t, T.world, T.world + 0.3)));
      const p = at(R.edge.sqWorld('a8'));
      callout(c, p.x, p.y, 22, p.x + 120, p.y - 120, V2B.edgeReadout.label, V2B.edgeReadout.value, a, '#ECE6D8', k);
    }
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    return { ...VOICES, place: P ? 0.86 : 0.88 };
  },
};
export default section;
