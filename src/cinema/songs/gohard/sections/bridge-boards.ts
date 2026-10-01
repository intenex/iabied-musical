import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { PAL, cutSheet, floorSheet, rectPts, discPts, paperType } from './v3-paper.ts';
import { Ribbon } from './v3-city.ts';
import { BRIDGE } from '../copy.ts';
import { seg, smooth, hit, clamp01, easeInOutCubic } from '../../../kit/anim.ts';
import type { BridgeTimes } from './v3-time.ts';

/**
 * BRIDGE, shots 3–4: EVERY GAME HAS WINNING MOVES (book Ch. 3: "in games like
 * 'cure cancer' or 'develop futuristic technology'… a winning player will pick
 * actions that carefully control scarce resources, that route around whatever
 * obstacles arise, and that steer through narrow openings"; in the startup
 * game, winning means keeping your top talent).
 *
 * The three chessboards flip over like cards, one per sung game:
 *   WIN A MARKET   a startup board: the scarce thing is TALENT (people)
 *   CURE A CANCER  a lab bench: the scarce thing is a rare sample
 *   ACE A TEST     an exam desk: the scarce thing is TIME
 * Every board has the same lay-out (start, three scarce tokens, a guard in
 * the way, a narrow gap between two walls, the goal), so on "Grab what's
 * scarce, get round the guard, slip through the gap" one gold winning line
 * draws itself on all three at once, and the three steps light in turn:
 * SCARCE RESOURCES · AROUND THE GUARD · THROUGH THE GAP. On "the same" the
 * three lines lift off and lie on top of each other: one shape.
 * Words: copy.ts BRIDGE.boards / BRIDGE.steps.
 */

// ---------------------------------------------------------------- tuning
/** board size (world) */
export const BOARD_W = 1.28;
/** the flips: each lands on its game's word (+ lag); the flip takes this long */
const FLIP_T = 0.32;
const FLIP_LAG = 0.0;
/** the winning line's three stages end on these words: scarce, guard, gap; it reaches the goal on "same" */
/** the three lines lift this high on "the same" */
const LIFT_H = 0.3;
/** props (tokens, guard, goal) are drawn at this scale */
const PROP_S = 1.8;
/** the winning line's width */
const LINE_W = 0.045;
/** the step labels hang this far in front of the camera, in the top of the frame */
const STEP_D = 5.0;

type Theme = 'market' | 'lab' | 'exam';
const THEMES: Theme[] = ['market', 'lab', 'exam'];

// the shared lay-out, in board units (-0.5..0.5; x across, z toward the viewer)
const L = {
  start: new THREE.Vector2(-0.4, 0.38),
  tokens: [new THREE.Vector2(-0.34, 0.06), new THREE.Vector2(-0.24, -0.04), new THREE.Vector2(-0.38, -0.12)],
  guard: new THREE.Vector2(0.02, -0.02),
  wallA: new THREE.Vector2(0.25, -0.28),
  wallB: new THREE.Vector2(0.42, -0.2),
  goal: new THREE.Vector2(0.4, -0.4),
};
/** the winning line through the lay-out (board units): start → the tokens → around the guard → through the gap → goal */
const LINE = [
  [-0.4, 0.38], [-0.4, 0.2], [-0.34, 0.06], [-0.24, -0.04], [-0.38, -0.12], [-0.3, -0.2],
  [-0.12, -0.2], [0.0, -0.17], [0.1, -0.12], [0.16, -0.02], [0.14, 0.1], [0.24, 0.12], [0.32, 0.02],
  [0.335, -0.12], [0.335, -0.24], [0.335, -0.32], [0.4, -0.4],
].map(([x, z]) => new THREE.Vector2(x, z));
/** arc-length fractions where each stage ends (tokens, guard, gap) */
const STAGE = [0.36, 0.7, 0.92];

export interface BoardSet {
  /** per slot: the flipper (rotates), the themed board under it */
  boards: THREE.Group[];
  lines: Ribbon[];
  tokens: THREE.Group[][];
  steps: THREE.Group[];
  plates: THREE.Group[];
  ghostLines: Ribbon[];
}

function tokenOf(theme: Theme, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  if (theme === 'market') {
    // a little person (talent), standing
    g.add(cutSheet(discPts(0.018, 14, 0, 0.075), 0.004, PAL.gold, { seed }));
    g.add(cutSheet([V(-0.02, 0), V(0.02, 0), V(0.024, 0.055), V(-0.024, 0.055)], 0.004, PAL.gold, { seed: seed + 1 }));
  } else if (theme === 'lab') {
    // a rare sample: a vial with a glowing top
    g.add(cutSheet([V(-0.014, 0), V(0.014, 0), V(0.014, 0.07), V(-0.014, 0.07)], 0.004, '#BFE8E0', { seed }));
    g.add(cutSheet(rectPts(0.034, 0.014, 0, 0.075), 0.004, PAL.gold, { seed: seed + 1, emissive: PAL.gold, emissiveIntensity: 0.6 }));
  } else {
    // time: a little clock
    g.add(cutSheet(discPts(0.035, 20, 0, 0.04), 0.004, PAL.gold, { seed }));
    g.add(cutSheet([V(-0.003, 0.04), V(0.003, 0.04), V(0.003, 0.068), V(-0.003, 0.068)], 0.002, PAL.ink, { seed: seed + 1 }));
    g.children[1].position.z = 0.003;
  }
  return g;
}

function guardOf(theme: Theme, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  if (theme === 'market') {
    // the rival: a top-hatted silhouette
    g.add(cutSheet([V(-0.04, 0), V(0.04, 0), V(0.035, 0.1), V(-0.035, 0.1)], 0.006, PAL.red, { seed }));
    g.add(cutSheet(discPts(0.028, 16, 0, 0.125), 0.006, PAL.red, { seed: seed + 1 }));
    g.add(cutSheet([V(-0.04, 0.145), V(0.04, 0.145), V(0.04, 0.152), V(0.024, 0.152), V(0.024, 0.2), V(-0.024, 0.2), V(-0.024, 0.152), V(-0.04, 0.152)], 0.006, PAL.ink, { seed: seed + 2 }));
  } else if (theme === 'lab') {
    // an obstacle: a red stop sign on a post
    g.add(cutSheet(rectPts(0.008, 0.12, 0, 0.06), 0.004, PAL.ink, { seed }));
    const oct = Array.from({ length: 8 }, (_, k) => {
      const a = Math.PI / 8 + (k / 8) * Math.PI * 2;
      return V(Math.cos(a) * 0.045, 0.14 + Math.sin(a) * 0.045);
    });
    g.add(cutSheet(oct, 0.006, PAL.red, { seed: seed + 1 }));
  } else {
    // a trick question: a red question mark card
    g.add(cutSheet(rectPts(0.08, 0.11, 0, 0.055), 0.006, PAL.red, { seed }));
  }
  return g;
}

function goalOf(theme: Theme, font: BlockFont, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  // a pennant on a pole (the win), with a mark per game
  g.add(cutSheet(rectPts(0.008, 0.2, 0, 0.1), 0.004, PAL.ink, { seed }));
  g.add(cutSheet([V(0.004, 0.2), V(0.1, 0.17), V(0.004, 0.14)], 0.004, PAL.gold, { seed: seed + 1, emissive: PAL.gold, emissiveIntensity: 0.25 }));
  const mark = theme === 'market' ? '$' : theme === 'lab' ? '+' : 'A+';
  const tp = paperType(font, mark, PAL.ink, { size: 0.03, depth: 0.002, seed: seed + 2 });
  tp.mesh.position.set(0.04, 0.162, 0.004);
  g.add(tp.mesh);
  return g;
}

/** the face of one themed board (top at y = 0, facing +y) */
function themedBoard(theme: Theme, font: BlockFont, seed: number) {
  const g = new THREE.Group();
  const W = BOARD_W;
  const base = theme === 'market' ? PAL.mustard : theme === 'lab' ? '#BFE0D6' : '#F2EBD6';
  const top = floorSheet(rectPts(W, W), 0.03, base, { seed, ragAmp: 0.004 });
  g.add(top);
  const flat = (pts: THREE.Vector2[], col: string, s: number, y = 0.002) => {
    const m = floorSheet(pts, 0.001, col, { seed: s, ragAmp: 0.002, castShadow: false });
    m.position.y = y;
    g.add(m);
    return m;
  };
  const P = (x: number, z: number) => new THREE.Vector2(x * W, -z * W);
  if (theme === 'market') {
    // property bands round the edge and a little street grid, like a board game
    const cols = [PAL.red, PAL.mustard, PAL.teal, '#2F7A4E'];
    for (let k = 0; k < 8; k++) {
      const u = -0.5 + (k + 0.5) / 8;
      flat(rectPts(W / 8 - 0.02, 0.06, u * W, -0.47 * W), cols[k % 4], seed + 10 + k);
      flat(rectPts(W / 8 - 0.02, 0.06, u * W, 0.47 * W), cols[(k + 2) % 4], seed + 20 + k);
    }
    for (let k = 1; k < 4; k++) flat(rectPts(W * 0.86, 0.012, 0, (-0.5 + k / 4) * W), PAL.cream, seed + 30 + k);
    for (let k = 1; k < 4; k++) flat(rectPts(0.012, W * 0.86, (-0.5 + k / 4) * W, 0), PAL.cream, seed + 40 + k);
  } else if (theme === 'lab') {
    // white tiles and a ruled grid; petri dishes in a corner
    for (let k = 1; k < 8; k++) flat(rectPts(W * 0.96, 0.008, 0, (-0.5 + k / 8) * W), '#F4FAF8', seed + 10 + k);
    for (let k = 1; k < 8; k++) flat(rectPts(0.008, W * 0.96, (-0.5 + k / 8) * W, 0), '#F4FAF8', seed + 20 + k);
    for (let k = 0; k < 3; k++) {
      const d = flat(discPts(0.07, 24, (0.2 + k * 0.1) * W, -0.38 * -W * -1), '#D9E9E4', seed + 30 + k, 0.004);
      d.position.set(0, 0.004, 0);
    }
  } else {
    // lined exam paper: blue rules, a red margin, a name line
    for (let k = 1; k < 12; k++) flat(rectPts(W * 0.94, 0.007, 0, (-0.5 + k / 12) * W), '#7E9CBC', seed + 10 + k);
    flat(rectPts(0.009, W * 0.98, -0.36 * W, 0), '#C9564A', seed + 30);
  }
  // walls: two blocks with the narrow gap between them
  const wallCol = theme === 'market' ? '#2A2622' : theme === 'lab' ? '#7FA9A3' : '#5A4A3A';
  for (const [c, s] of [
    [L.wallA, 1],
    [L.wallB, 2],
  ] as const) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.11 * W, 0.12, 0.09 * W), new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.8 }));
    wall.position.set(c.x * W + (s === 1 ? -0.035 : 0.035) * W, 0.06, c.y * W);
    wall.castShadow = wall.receiveShadow = true;
    g.add(wall);
  }
  // guard, goal, start mark
  const gd = guardOf(theme, seed + 50);
  gd.scale.setScalar(PROP_S);
  gd.position.set(L.guard.x * W, 0, L.guard.y * W);
  g.add(gd);
  const gl = goalOf(theme, font, seed + 60);
  gl.scale.setScalar(PROP_S);
  gl.position.set(L.goal.x * W, 0, L.goal.y * W);
  g.add(gl);
  const st = flat(discPts(0.04, 20, L.start.x * W, -L.start.y * W), PAL.ink, seed + 70, 0.003);
  void st;
  void P;
  const tokens = L.tokens.map((p, k) => {
    const tk = tokenOf(theme, seed + 80 + k * 3);
    tk.scale.setScalar(PROP_S);
    tk.position.set(p.x * W, 0, p.y * W);
    g.add(tk);
    return tk;
  });
  return { g, tokens };
}

/** cut-paper step label (the three verbs across the top) */
function stepLabel(font: BlockFont, str: string, seed: number) {
  const g = new THREE.Group();
  const tp = paperType(font, str, PAL.ink, { size: 0.16, depth: 0.012, seed, tracking: 0.06 });
  // self-lit (it hangs in front of the camera, outside the stage lights)
  const card = cutSheet(rectPts(tp.width + 0.2, 0.3, 0, 0.08), 0.012, PAL.gold, { seed: seed + 1, ragAmp: 0.004, emissive: PAL.gold, emissiveIntensity: 0.55 });
  card.position.z = -0.014;
  g.add(card, tp.mesh);
  return g;
}

export function buildBoards(font: BlockFont, slots: THREE.Group[], parent: THREE.Group, tableH: number): BoardSet {
  const boards: THREE.Group[] = [];
  const lines: Ribbon[] = [];
  const tokens: THREE.Group[][] = [];
  const plates: THREE.Group[] = [];
  const ghostLines: Ribbon[] = [];
  THEMES.forEach((theme, i) => {
    const tb = themedBoard(theme, font, 1600 + i * 100);
    // the themed board starts face down under the chessboard and flips up
    const holder = new THREE.Group();
    holder.position.set(0, tableH + 0.05, 0.02);
    holder.add(tb.g);
    slots[i].add(holder);
    boards.push(holder);
    tokens.push(tb.tokens);
    const rb = new Ribbon(LINE.map((p) => new THREE.Vector2(p.x * BOARD_W, p.y * BOARD_W)), { color: '#FF9A1C', width: LINE_W, glow: 1.3, y: 0.006 });
    tb.g.add(rb.mesh);
    lines.push(rb);
    // a copy of the line that lifts off on "the same"
    const gh = new Ribbon(LINE.map((p) => new THREE.Vector2(p.x * BOARD_W, p.y * BOARD_W)), { color: '#FFB347', width: LINE_W, glow: 1.6, y: 0 });
    tb.g.add(gh.mesh);
    ghostLines.push(gh);
    // the game's name on a sign standing at the back edge of its board
    const pg = new THREE.Group();
    const tp = paperType(font, BRIDGE.boards[theme], PAL.paper, { size: 0.13, depth: 0.006, seed: 1700 + i, tracking: 0.06 });
    const card = cutSheet(rectPts(tp.width + 0.18, 0.26, 0, 0.05), 0.012, PAL.red, { seed: 1710 + i, ragAmp: 0.004 });
    card.position.z = -0.008;
    pg.add(card, tp.mesh);
    pg.position.set(0, 0.17, -BOARD_W / 2 + 0.1);
    tb.g.add(pg);
    plates.push(pg);
  });
  const steps = BRIDGE.steps.map((s, k) => {
    const g = stepLabel(font, s, 1800 + k * 5);
    // they hang in front of the camera: drawn over the set, never hidden behind a prop
    let order = 0;
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // the card first, its letters over it
      m.renderOrder = 20 + k * 4 + order++;
      const over = (mm: THREE.Material) => {
        const c = mm.clone();
        c.depthTest = false;
        c.depthWrite = false;
        return c;
      };
      // (keep a single material single: an array on a geometry without groups draws nothing)
      m.material = Array.isArray(m.material) ? m.material.map(over) : over(m.material);
      m.castShadow = false;
    });
    parent.add(g);
    return g;
  });
  return { boards, lines, tokens, steps, plates, ghostLines };
}

/** when each board flips up (on its game's word) */
export function flipAt(T: BridgeTimes, i: number) {
  return [T.w.market, T.w.cancer, T.w.test][i] + FLIP_LAG;
}

export function poseBoards(S: BoardSet, T: BridgeTimes, t: number, slots: THREE.Group[], chess: THREE.Group[], portrait: boolean, camera: THREE.Camera) {
  const w = T.w;
  // the line's progress: tokens by "scarce", round the guard by "guard", through the gap by "gap", home by "same"
  const keys = [w.grab - 0.05, w.scarce + 0.1, w.guard2 + 0.12, w.gap + 0.12, w.same2];
  const fr = [0, STAGE[0], STAGE[1], STAGE[2], 1];
  let p = 0;
  for (let k = 0; k < 4; k++) if (t >= keys[k]) p = fr[k] + (fr[k + 1] - fr[k]) * easeInOutCubic(seg(t, keys[k], keys[k + 1]));
  S.boards.forEach((h, i) => {
    const f = flipAt(T, i);
    const u = easeInOutCubic(seg(t, f - FLIP_T, f));
    // the chessboard turns over away from the viewer; the themed board comes up behind it
    h.visible = t > f - FLIP_T * 0.5;
    h.rotation.x = -(1 - u) * Math.PI;
    h.position.y = 0.77 + Math.sin(u * Math.PI) * 0.25;
    const ch = chess[i];
    ch.visible = t < f - FLIP_T * 0.5;
    ch.rotation.x = u * Math.PI;
    ch.position.y = 0.778 + Math.sin(u * Math.PI) * 0.25;
    const rb = S.lines[i];
    rb.set({ s0: 0, s1: rb.len * p, alpha: t > keys[0] ? 1 : 0, head: p < 1 ? 1 : 0, width: LINE_W * (1 + 0.4 * hit(t, w.same2, 0.4)) });
    // tokens: collected (lift, glow) as the line passes them
    S.tokens[i].forEach((tk, k) => {
      const at = keys[0] + (keys[1] - keys[0]) * (0.45 + k * 0.22);
      const c = smooth(seg(t, at, at + 0.15));
      tk.position.y = 0.0 + 0.04 * Math.sin(Math.PI * c);
      tk.scale.setScalar(1 + 0.4 * hit(t, at, 0.2) * (t > at ? 1 : 0));
    });
    // the name sign stands up as the board lands
    S.plates[i].visible = true;
    S.plates[i].rotation.x = -(1 - easeInOutCubic(seg(t, f, f + 0.25))) * 1.4;
    // the same line, lifted straight up off every board at once on "the same", glowing: one shape, three times
    const gh = S.ghostLines[i];
    const lu = easeInOutCubic(seg(t, w.same2 - 0.05, w.same2 + 0.3));
    gh.set({ s0: 0, s1: gh.len, alpha: lu > 0.01 ? 0.95 : 0, head: 0, glow: 1.6 + 1.2 * hit(t, w.same2 + 0.3, 0.5) });
    gh.mesh.position.y = 0.006 + LIFT_H * lu;
  });
  // the three steps light in turn across the top of the frame (they hang in front of the camera)
  // (at the focus distance, so they are sharp; sizes scale with STEP_D)
  const d = STEP_D / 3.2;
  const k = (portrait ? 0.36 : 0.5) * d;
  const sx = (portrait ? [0, 0, 0] : [-1.4, 0, 1.4]).map((v) => v * d);
  const sy = (portrait ? [1.3, 1.1, 0.9] : [0.7, 0.7, 0.7]).map((v) => v * d);
  const on = [w.scarce, w.guard2, w.gap];
  camera.updateMatrixWorld();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  S.steps.forEach((g, j) => {
    const u = seg(t, on[j] - 0.12, on[j]);
    g.visible = u > 0;
    const ov = t > on[j] ? 1 + 0.1 * Math.exp(-(t - on[j]) * 10) * Math.cos((t - on[j]) * 30) : u;
    g.position.copy(camera.position).addScaledVector(fwd, STEP_D).addScaledVector(right, sx[j]).addScaledVector(up, sy[j] + (1 - u) * 0.25);
    g.quaternion.copy(camera.quaternion);
    g.scale.setScalar(Math.max(0.001, ov * k));
  });
  void clamp01;
}
