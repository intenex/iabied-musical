import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { ChessGame, ChessPiece, ChessArrow, ChessLights, sq, GH } from '../../../heroes/gh-chess.ts';
import { PAL, paperType } from './v3-paper.ts';
import { V3 } from '../copy.ts';
import { seg, smooth, hit, clamp01 } from '../../../kit/anim.ts';
import type { V3Times } from './v3-time.ts';

/**
 * SHOT H · "Winners guard the queen. It's the game, not the player. Settle."
 * (144.8–147.6). Book Ch. 3: "Winning moves tend to be those that don't
 * blunder away a queen. That's a fact about the game, not a fact about the
 * player." On builder B's chess set (heroes/gh-chess.ts):
 *  - "Winners": a bishop's red line of attack lands on the queen;
 *  - "queen": the queen steps to safety (the gold line);
 *  - "It's the game": a red ghost of the queen that stayed behind is taken
 *    and the board itself lights red under it: the bad move loses, whoever
 *    plays it;
 *  - "game": A FACT ABOUT THE GAME stands up behind the board, NOT ABOUT THE
 *    PLAYER on "player"; "Settle." lands like a gavel.
 * Words: copy.ts V3.queen.
 */

// ---------------------------------------------------------------- tuning
/** the position (FEN placement): white queen on d4, black bishop on g7 eyeing it */
const POSITION = '5rk1/5pbp/6p1/8/3Q4/2N5/5PPP/5RK1';
/** the safe square, and how long the queen's slide takes */
const SAFE = 'e3';
const MOVE_DUR = 0.36;
/** board scale in the world */
const SCALE = 0.42;
/** the title stands behind the board */
const TITLE_Z = -2.35;
const TITLE_Y = 0.45;
/** sweep 10 r3, 16:9: both titles stand this much higher (world units, about 50 px at 960 wide), so the sung line can
 *  stand in the dark under NOT ABOUT THE PLAYER, above the board (v3.ts H_PLACE); 9:16 keeps 0 */
const TITLE_LIFT_W = 0.4;
/** how much the titles light themselves; the second line's size and its red (brighter than the palette's, on black) */
const TITLE_GLOW = 0.42;
const TITLE2_SIZE = 0.2;
const TITLE2_RED = '#F2543F';

export interface QueenSet {
  group: THREE.Group;
  game: ChessGame;
  ghost: ChessPiece;
  threat: ChessArrow;
  safe: ChessArrow;
  take: ChessArrow;
  lights: ChessLights;
  title1: THREE.Group;
  title2: THREE.Group;
}

export function buildQueen(font: BlockFont, parent: THREE.Group, renderer: THREE.WebGLRenderer, T: V3Times): QueenSet {
  const group = new THREE.Group();
  parent.add(group);
  const game = new ChessGame({
    position: POSITION,
    white: 'cream',
    black: 'ink',
    board: { squares: 'creamblack' },
    moves: [{ from: 'd4', to: SAFE, t: T.w.queen, dur: MOVE_DUR, style: 'slide' }],
  });
  game.group.scale.setScalar(SCALE);
  group.add(game.group);
  const ghost = new ChessPiece('Q', 'red');
  game.group.add(ghost.group);
  const threat = new ChessArrow(GH.redHot.clone(), { width: 0.14, glow: 1.2 });
  const safe = new ChessArrow(new THREE.Color(PAL.gold), { width: 0.14, glow: 1.0 });
  const take = new ChessArrow(GH.redHot.clone(), { width: 0.18, glow: 1.6 });
  game.group.add(threat.group, safe.group, take.group);
  const mk = (str: string, size: number, color: string, seed: number) => {
    const g = new THREE.Group();
    const tp = paperType(font, str, color, { size, depth: 0.04, seed, tracking: 0.06 });
    // the titles stand beyond the key's pool: they light themselves a little (sweep 8: the red line was near black)
    (tp.mesh.material as THREE.MeshStandardMaterial).emissive.set(color).multiplyScalar(TITLE_GLOW);
    g.add(tp.mesh);
    const back = paperType(font, str, PAL.ink, { size, depth: 0.03, seed: seed + 1, tracking: 0.06 });
    back.mesh.position.set(size * 0.05, -size * 0.05, -0.05);
    g.add(back.mesh);
    return g;
  };
  const title1 = mk(V3.queen.title[0], 0.28, PAL.cream, 801);
  const title2 = mk(V3.queen.title[1], TITLE2_SIZE, TITLE2_RED, 803);
  group.add(title1, title2);
  const lights = new ChessLights(renderer, { sweeps: 0 });
  group.add(lights.group);
  game.setStudio(lights.studio);
  return { group, game, ghost, threat, safe, take, lights, title1, title2 };
}

/** stand-up: 0 before t0, a card hinged at its base swings up and lands at t0 */
function standUp(g: THREE.Group, t: number, t0: number, x: number, y: number, z: number, k = 1) {
  const u = seg(t, t0 - 0.2, t0);
  g.visible = u > 0;
  const over = t > t0 ? 0.06 * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 28) : 0;
  g.position.set(x, y, z);
  g.rotation.x = -(1 - u * u) * 1.45 + over;
  g.scale.setScalar(k);
}

export function poseQueen(S: QueenSet, T: V3Times, t: number, sub: { k: number; n: number }, portrait: boolean) {
  const w = T.w;
  const b = S.game.board!;
  b.clearMarks();
  const t0 = T.L[7] - 0.08;
  // the ghost: the queen that stayed on d4 (red), shown from "It's"
  const gt = w.game - 0.3;
  const gAlpha = seg(t, gt - 0.05, gt + 0.1) * (1 - seg(t, w.player + 0.1, w.player + 0.4));
  const taken = seg(t, w.game - 0.05, w.game + 0.25);
  S.ghost.set({ pos: sq('d4'), visible: gAlpha > 0.01, topple: smooth(taken), toppleYaw: 2.4, dim: 0.0, glow: 1.2 * gAlpha, lift: 0 });
  S.game.pose(t);
  S.threat.set({ from: 'g7', to: 'd4', grow: smooth(seg(t, w.winners, w.winners + 0.3)), alpha: 1 - seg(t, w.queen, w.queen + 0.3) * 0.7, lift: 0.006 });
  S.safe.set({ from: 'd4', to: SAFE, grow: smooth(seg(t, w.guard, w.queen)), alpha: 1 - seg(t, w.game - 0.4, w.game) * 0.6, lift: 0.01, glow: hit(t, w.queen, 0.4) * 2 });
  S.take.set({ from: 'g7', to: 'd4', grow: smooth(seg(t, gt, w.game)), alpha: gAlpha, lift: 0.012, glow: hit(t, w.game, 0.3) * 2 });
  // marks: the board lights the attacked square, then rejects the stayed queen
  b.mark('d4', GH.redHot, 1.2 * seg(t, w.winners + 0.2, w.winners + 0.4) * (1 - seg(t, w.queen, w.queen + 0.2)));
  b.mark(SAFE, new THREE.Color(PAL.gold), 0.9 * hit(t, w.queen, 0.6) * (t > w.queen ? 1 : 0));
  const rej = hit(t, w.game, 0.5) * (t > w.game ? 1 : 0);
  for (const s of ['c3', 'c5', 'd3', 'd5', 'e4', 'e5', 'c4', 'd4']) b.mark(s, GH.redHot, s === 'd4' ? 2.2 * rej : 0.7 * rej);
  b.set({ dim: 0.05 * seg(t, w.settle, w.settle + 0.2) });
  // titles stand up behind the board
  const tk = portrait ? 0.72 : 1;
  const ty = TITLE_Y + (portrait ? 0 : TITLE_LIFT_W);
  standUp(S.title1, t, w.game, 0, ty + 0.45 * tk, TITLE_Z, tk);
  standUp(S.title2, t, w.player, 0, ty + 0.05 * tk, TITLE_Z + 0.02, tk);
  // the noir key through blinds, a cool rim
  S.lights.set({
    key: { pos: new THREE.Vector3(-2.6, 4.2, 2.6), target: new THREE.Vector3(0.1, 0, -0.2), power: 70, angle: 0.48, penumbra: 0.4, blinds: 0.55, soft: 0.22 },
    rim: { pos: new THREE.Vector3(1.8, 2.2, -3.2), target: new THREE.Vector3(0, 0.2, 0), power: 30 },
    fill: 0.08,
    sub,
  });
  void t0;
  void clamp01;
}

/** camera: a low three-quarter view that drifts in; a gavel kick on "Settle" */
export function cameraQueen(T: V3Times, t: number, portrait: boolean) {
  const u = smooth(seg(t, T.L[7] - 0.08, T.w.settleEnd + 0.2));
  const pos = portrait ? new THREE.Vector3(1.0 - 0.25 * u, 2.6 - 0.2 * u, 4.4 - 0.4 * u) : new THREE.Vector3(1.3 - 0.35 * u, 1.85 - 0.15 * u, 3.5 - 0.35 * u);
  const look = new THREE.Vector3(portrait ? -0.05 : -0.1, portrait ? 0.55 : 0.32, -0.75);
  return { pos, look, fov: portrait ? 50 : 38, kick: hit(t, T.w.settle, 0.12) };
}
