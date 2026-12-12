import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { ChessGame, ChessArrow, SpotBeam, GH, lookFlag } from '../../../heroes/gh-chess.ts';
import { PAL, cutSheet, floorSheet, rectPts, discPts, paperType, FONT_URL, paperFont } from './v3-paper.ts';
import { BRIDGE } from '../copy.ts';
import { seg, smooth, hit, clamp01 } from '../../../kit/anim.ts';
import type { BridgeTimes } from './v3-time.ts';

/**
 * BRIDGE, shots 1–2: THREE MINDS, ONE MOVE (book Ch. 3: "Deep Blue and
 * Stockfish and human grandmasters all defend their queens, despite the fact
 * that their minds consider the game of chess in very different ways.
 * Different pathways; same endpoint.").
 *
 * A stripped black stage (the music drops to bongos, bass and a clock). Three
 * spotlights snap on, one per sung name, over three little tables, each with
 * builder B's chess set on it (heroes/gh-chess.ts) in the same position, a
 * bishop eyeing the queen:
 *   1 "Chess computer": a 1990s cabinet of black racks with blinking lamps and
 *     a green-screen terminal (unnamed). Its queen moves by itself.
 *   2 "world champion": a seated silhouette, chin on hand (no likeness).
 *   3 "a kid who's really good": a kid on a booster cushion at a gingham
 *     kitchen table, a glass of milk.
 * On "same move" all three queens step to safety at once; three gold lines
 * rise off the boards and fuse into one: DIFFERENT MINDS · SAME MOVE.
 * Placards on the table fronts say how differently each one thinks.
 * Words: copy.ts BRIDGE.minds / BRIDGE.title.
 */

// ---------------------------------------------------------------- tuning
/** where the three tables stand (x), landscape; portrait packs them tighter */
export const SLOT_X = [-2.35, 0, 2.35];
export const SLOT_X_P = [-1.25, 0, 1.25];
/** table height and the board's scale on it */
export const TABLE_H = 0.72;
/** the chess computer's two racks, how far back from the table's middle (the themed board reaches back to -0.62) */
const RACK_Z = [-0.9, -0.95];
export const BOARD_S = 0.12;
/** the position on every board: queen d4, bishop g7 eyeing it; the safe square */
const POSITION = '5rk1/5pbp/6p1/8/3Q4/2N5/5PPP/5RK1';
const SAFE = 'e3';
/** the queens land this long after "move" (all three at once) */
const MOVE_LAG = 0.0;
const MOVE_DUR = 0.34;
/** the fused line: where the three meet (above the middle table) and how long it takes */
const FUSE_AT = new THREE.Vector3(0, 1.98, -0.35);
/** sweep 10 r3: the middle board's gold line swings out this far to the champion's side (world x) on its way up to
 *  FUSE_AT; straight up, it ran down through his head and body (150.3-153.4). 0 = straight */
const MID_DETOUR_X: number = 0.55;
const FUSE_T = 0.55;
/** spotlight power, and the flicker as each one snaps on */
const SPOT_POWER = 30;
/** sweep 10 round 8 (second builder): each spot strikes up over `dur` s from `from` of its power, eased, instead of
 *  the old 0.12 s on/off flicker, which left one dark frame after the champion's spot came on (148.50: the frame's mean
 *  fell 67.5 -> 61.9 -> 67.9, a blink). `&ghstrike=0` shows the before */
const STRIKE_EASE = lookFlag('ghstrike');
const STRIKE = { from: 0.7, dur: 0.1 };
/** the colour disc behind each mind: radius, centre height, depth, colours (machine, champion, kid) */
const BACKDROP = { r: 1.05, y: 1.3, z: -1.25, colors: [PAL.mustard, PAL.cream, PAL.teal] };
/** the haze in each beam */
const BEAM_AMT = 0.025;
/** sweep 10 round 8: the stage floor under the three tables. It was near-black paper (`before`), so the spots' pools
 *  and the tables' shadows did not show and the minds stood in a void. `color`: dark stage boards that take each
 *  spot's pool; `seam`: the gaps between the boards (running to the footlights): colour, width and pitch (m), 0 pitch
 *  = none. `&ghfloor=0` shows the before */
const FLOOR_ON = !(typeof location !== 'undefined' && /[?&]ghfloor=0(&|$)/.test(location.search));
const FLOOR = { before: '#0E0C0B', color: '#3A2B1F', seam: { color: '#120D09', width: 0.012, pitch: 0.42 } };
/** sweep 10 round 8 (second builder): a soft warm pool on the boards BETWEEN and BEHIND the three tables (never in
 *  front, where the read-along stands), rising with the spots, from a lamp high over the tables aimed at `aim`
 *  (z < 0: behind the tables' front edge). Only in the wide (from its cut, `WIDE_CUT_LEAD` before "Three": in the
 *  close pushes before it the floor stands behind the read-along) and off in the high shots (`shotBoards`, bridge.ts).
 *  9:16 only: in 16:9 the line stands at the tables' feet, and the pool raised the band under it (33.9 -> 36.6 mean at
 *  151.8), so 16:9 keeps the dark floor. `&ghpool=0` shows the before */
const POOL_ON = lookFlag('ghpool');
const POOL = { power: 14, color: 0xffd9a8, pos: [0, 4.4, 0.4], aim: [0, 0, -0.75], angle: 0.5, penumbra: 0.9, decay: 1.2 };

export interface Mind {
  root: THREE.Group;
  game: ChessGame;
  spot: THREE.SpotLight;
  beam: SpotBeam;
  hand?: THREE.Group;
  plate: THREE.Group;
  leds?: THREE.InstancedMesh;
  ledMat?: THREE.MeshStandardMaterial;
  screen?: THREE.MeshStandardMaterial;
  backdrop: THREE.Mesh;
  /** the machine's terminal on its stand (hidden once the boards flip) */
  term?: THREE.Group;
}

export interface MindsSet {
  group: THREE.Group;
  minds: Mind[];
  fuse: { tube: THREE.Mesh; mat: THREE.ShaderMaterial }[];
  trunk: { tube: THREE.Mesh; mat: THREE.ShaderMaterial };
  title1: THREE.Group;
  title2: THREE.Group;
  threat: ChessArrow[];
  /** the aspect the fused lines were built for */
  aspect?: boolean;
  /** the soft pool on the boards between and behind the tables (POOL) */
  pool: THREE.SpotLight;
}

const V = (x: number, y: number) => new THREE.Vector2(x, y);

function tubeMat(color: THREE.ColorRepresentation) {
  return new THREE.ShaderMaterial({
    uniforms: { uP: { value: 0 }, uCol: { value: new THREE.Color(color) }, uGlow: { value: 1.6 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uP, uGlow; uniform vec3 uCol; varying vec2 vUv;
      void main(){ if (vUv.x > uP) discard; float head = exp(-(uP - vUv.x) * 18.0);
        gl_FragColor = vec4(uCol * uGlow * (0.8 + 2.0 * head), 1.0); }`,
  });
}

/** a hand seen from above, pinching (for moving a piece): palm, thumb, index; points along +x */
function handShape(scale: number) {
  const s = scale;
  const pts: THREE.Vector2[] = [];
  // sleeve end to palm to fingers (outline, counter-clockwise)
  const raw = [
    [-0.42, -0.07], [-0.12, -0.08], [0.0, -0.1], [0.1, -0.09], [0.2, -0.05], [0.26, -0.02], [0.27, 0.0], [0.22, 0.01],
    [0.13, 0.0], [0.17, 0.05], [0.18, 0.08], [0.13, 0.09], [0.04, 0.09], [-0.03, 0.1], [-0.12, 0.08], [-0.42, 0.07],
  ];
  for (const [x, y] of raw) pts.push(V(x * s, y * s));
  return pts;
}

function table(kind: 'plain' | 'gingham' | 'desk', seed: number) {
  const g = new THREE.Group();
  const w = 1.5;
  const d = 1.15;
  const topCol = kind === 'gingham' ? PAL.cream : kind === 'desk' ? '#2B2622' : '#3A2416';
  const top = floorSheet(rectPts(w, d), 0.05, topCol, { seed, ragAmp: 0.004 });
  top.position.y = TABLE_H;
  g.add(top);
  if (kind === 'gingham') {
    // a red check cloth: stripes both ways (paper strips), and a drop over the front
    for (let k = 0; k < 9; k++) {
      const sx = floorSheet(rectPts(0.09, d + 0.02, -w / 2 + 0.09 + k * 0.165, 0), 0.002, PAL.red, { seed: seed + 10 + k, ragAmp: 0.002, castShadow: false });
      sx.position.y = TABLE_H + 0.002;
      g.add(sx);
    }
    for (let k = 0; k < 7; k++) {
      const sz = floorSheet(rectPts(w + 0.02, 0.09, 0, -d / 2 + 0.09 + k * 0.165), 0.002, '#B8261C', { seed: seed + 30 + k, ragAmp: 0.002, castShadow: false });
      sz.position.y = TABLE_H + 0.004;
      g.add(sz);
    }
    const drop = cutSheet(rectPts(w + 0.04, 0.22, 0, TABLE_H - 0.1), 0.004, PAL.cream, { seed: seed + 50, ragAmp: 0.004 });
    drop.position.z = d / 2 + 0.01;
    g.add(drop);
    for (let k = 0; k < 9; k++) {
      const st = cutSheet(rectPts(0.09, 0.22, -w / 2 + 0.09 + k * 0.165, TABLE_H - 0.1), 0.002, PAL.red, { seed: seed + 60 + k, ragAmp: 0.002 });
      st.position.z = d / 2 + 0.016;
      g.add(st);
    }
  }
  // legs (front pair visible)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = cutSheet(rectPts(0.05, TABLE_H, 0, TABLE_H / 2), 0.05, '#1C1410', { seed: seed + 70 });
      leg.position.set(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08) + 0.025);
      g.add(leg);
    }
  return g;
}

function plate(font: BlockFont, lines: readonly string[], seed: number, fontSub: BlockFont) {
  const g = new THREE.Group();
  const big = paperType(font, lines[0], PAL.ink, { size: 0.095, depth: 0.004, seed, tracking: 0.08 });
  const sub = paperType(fontSub, lines[1], '#3A2E22', { size: 0.058, depth: 0.003, seed: seed + 1, tracking: 0.0 });
  const w = Math.max(big.width, sub.width) + 0.14;
  // a lit placard (it hangs under the table top's shadow)
  const card = cutSheet(rectPts(w, 0.25, 0, -0.015), 0.008, PAL.cream, { seed: seed + 2, ragAmp: 0.003, emissive: PAL.cream, emissiveIntensity: 0.22 });
  card.position.z = -0.006;
  big.mesh.position.set(0, 0.012, 0.002);
  sub.mesh.position.set(0, -0.085, 0.002);
  g.add(card, big.mesh, sub.mesh);
  return g;
}

// ---------------------------------------------------------------- the three minds
function cabinet(seed: number) {
  const g = new THREE.Group();
  const mk = (w: number, h: number, d: number, col: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 }));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  // two racks of the 1990s machine behind the table, and a terminal on a stand
  // (behind the themed board's far edge too: sweep 8, they stood on it, with its WIN A MARKET sign and its pennant inside them)
  mk(0.55, 1.75, 0.5, '#121212', -0.33, 0.875, RACK_Z[0]);
  mk(0.55, 1.75, 0.5, '#151515', 0.3, 0.875, RACK_Z[1]);
  mk(0.5, 0.06, 0.45, '#2A2A2A', -0.33, 1.78, RACK_Z[0]);
  mk(0.5, 0.06, 0.45, '#2A2A2A', 0.3, 1.78, RACK_Z[1]);
  // lamps: a grid on each rack face
  const ledMat = new THREE.MeshStandardMaterial({ color: '#330800', emissive: '#FF5A1F', emissiveIntensity: 2, roughness: 0.5 });
  const nx = 6;
  const ny = 9;
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.022, 0.01), ledMat, nx * ny * 2);
  const col = new Float32Array(nx * ny * 2 * 3);
  let k = 0;
  for (const [x0, z0] of [
    [-0.33, RACK_Z[0] + 0.255],
    [0.3, RACK_Z[1] + 0.255],
  ])
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        leds.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x0 - 0.17 + i * 0.068, 0.95 + j * 0.075, z0));
        col.set([1, 1, 1], k * 3);
        k++;
      }
  leds.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
  g.add(leds);
  // the terminal: a beige CRT with a green screen
  // (on its own stand at the table's right, so the board in front stays clear)
  const term = new THREE.Group();
  const crt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.36), new THREE.MeshStandardMaterial({ color: '#CFC4A8', roughness: 0.75 }));
  crt.castShadow = crt.receiveShadow = true;
  term.add(crt);
  const screen = new THREE.MeshStandardMaterial({ color: '#031006', emissive: '#2BFF6A', emissiveIntensity: 0.35, roughness: 0.3 });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), screen);
  sm.position.set(0, 0.01, 0.181);
  term.add(sm);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.3, TABLE_H + 0.1, 0.3), new THREE.MeshStandardMaterial({ color: '#1A1A1A', roughness: 0.8 }));
  stand.position.y = -(TABLE_H + 0.1) / 2 - 0.17;
  stand.castShadow = stand.receiveShadow = true;
  term.add(stand);
  term.position.set(0.98, TABLE_H + 0.27, -0.3);
  term.rotation.y = -0.5;
  g.add(term);
  return { g, leds, ledMat, screen, term };
}

function champion(seed: number) {
  const g = new THREE.Group();
  const P = (pts: THREE.Vector2[], col: string, z: number, s: number) => {
    const m = cutSheet(pts, 0.012, col, { seed: seed + s, ragAmp: 0.004 });
    m.position.z = z;
    g.add(m);
    return m;
  };
  // chair back, body, shirt, tie, head, the arm with the chin in the hand
  P([V(-0.34, 0.45), V(0.34, 0.45), V(0.3, 1.42), V(-0.3, 1.42)], '#0B0A09', -0.06, 1);
  P([V(-0.27, 0.62), V(0.27, 0.62), V(0.3, 1.26), V(0.12, 1.32), V(-0.12, 1.32), V(-0.3, 1.26)], '#2A2B30', 0, 2);
  P([V(-0.1, 1.31), V(0.1, 1.31), V(0.0, 1.06)], PAL.cream, 0.004, 3);
  P([V(-0.022, 1.29), V(0.022, 1.29), V(0.035, 1.07), V(0.0, 1.0), V(-0.035, 1.07)], PAL.red, 0.008, 4);
  const head = P(discPts(0.105, 28, 0.0, 1.47, 0.13), '#161412', 0.004, 5);
  void head;
  // the arm: elbow on the table, hand at the chin
  P([V(0.2, 1.22), V(0.3, 1.2), V(0.33, 0.8), V(0.24, 0.79)], '#24252A', 0.012, 6);
  P([V(0.24, 0.82), V(0.33, 0.8), V(0.14, 1.34), V(0.06, 1.33)], '#24252A', 0.016, 7);
  P(discPts(0.05, 16, 0.09, 1.37, 0.04), '#161412', 0.02, 8);
  g.position.set(0, 0, -0.62);
  return g;
}

function kid(seed: number) {
  const g = new THREE.Group();
  const P = (pts: THREE.Vector2[], col: string, z: number, s: number) => {
    const m = cutSheet(pts, 0.012, col, { seed: seed + s, ragAmp: 0.004 });
    m.position.z = z;
    g.add(m);
    return m;
  };
  // chair, booster cushion, striped shirt, big head with a tuft, a glass of milk on the table
  P([V(-0.3, 0.45), V(0.3, 0.45), V(0.27, 1.18), V(-0.27, 1.18)], '#5A3218', -0.06, 1);
  P([V(-0.24, 0.72), V(0.24, 0.72), V(0.22, 0.8), V(-0.22, 0.8)], PAL.teal, -0.02, 2);
  P([V(-0.17, 0.8), V(0.17, 0.8), V(0.19, 1.13), V(-0.19, 1.13)], PAL.cream, 0, 3);
  for (let k = 0; k < 4; k++) P(rectPts(0.38, 0.04, 0, 0.85 + k * 0.08), PAL.red, 0.004, 10 + k);
  P(discPts(0.13, 28, 0, 1.3, 0.14), '#E6B48C', 0.004, 4);
  P([V(-0.13, 1.36), V(-0.05, 1.47), V(0.02, 1.44), V(0.1, 1.5), V(0.13, 1.36), V(0.0, 1.41)], '#2A1810', 0.008, 5);
  P(discPts(0.014, 10, -0.045, 1.31), '#1A1210', 0.01, 6);
  P(discPts(0.014, 10, 0.045, 1.31), '#1A1210', 0.01, 7);
  g.position.set(0, 0, -0.6);
  const milk = new THREE.Group();
  const glass = cutSheet([V(-0.04, 0), V(0.04, 0), V(0.05, 0.15), V(-0.05, 0.15)], 0.01, '#F6F2E8', { seed: seed + 20 });
  milk.add(glass);
  milk.position.set(0.55, TABLE_H, 0.15);
  return { g, milk };
}

export function buildMinds(font: BlockFont, parent: THREE.Group, T: BridgeTimes, sub: BlockFont): MindsSet {
  const group = new THREE.Group();
  parent.add(group);
  const floor = floorSheet(rectPts(16, 10, 0, -1), 0.02, FLOOR_ON ? FLOOR.color : FLOOR.before, { seed: 901, ragAmp: 0, tile: 1.6, castShadow: false });
  group.add(floor);
  if (FLOOR_ON && FLOOR.seam.pitch > 0) {
    // the boards' gaps: thin dark strips just over the floor, front to back
    const n = Math.floor(8 / FLOOR.seam.pitch);
    for (let k = -n; k <= n; k++) {
      const seam = floorSheet(rectPts(FLOOR.seam.width, 10, (k + 0.5) * FLOOR.seam.pitch, -1), 0.001, FLOOR.seam.color, { seed: 950 + k, ragAmp: 0, castShadow: false });
      seam.position.y = 0.0015;
      group.add(seam);
    }
  }
  const back = cutSheet(rectPts(16, 6, 0, 3), 0.02, '#141110', { seed: 902, ragAmp: 0, castShadow: false });
  back.position.z = -2.2;
  group.add(back);
  const minds: Mind[] = [];
  const kinds = ['desk', 'plain', 'gingham'] as const;
  for (let i = 0; i < 3; i++) {
    const root = new THREE.Group();
    group.add(root);
    root.add(table(kinds[i], 910 + i * 100));
    const game = new ChessGame({
      position: POSITION,
      white: i === 0 ? 'light' : 'cream',
      black: 'ink',
      board: { squares: i === 2 ? 'creamred' : 'creamblack', plinth: false },
      moves: [{ from: 'd4', to: SAFE, t: T.w.move + MOVE_LAG, dur: MOVE_DUR, style: 'slide' }],
    });
    game.group.scale.setScalar(BOARD_S);
    game.group.position.set(0, TABLE_H + 0.05 + 0.008, 0.02);
    root.add(game.group);
    const spot = new THREE.SpotLight(0xfff0dc, 0, 0, 0.4, 0.45, 1.3);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.radius = 5;
    spot.shadow.bias = -0.0006;
    spot.shadow.normalBias = 0.01;
    spot.shadow.camera.near = 1;
    spot.shadow.camera.far = 12;
    spot.position.set(0.3, 4.2, 1.9);
    spot.target.position.set(0, 1.0, -0.5);
    root.add(spot, spot.target);
    const beam = new SpotBeam();
    root.add(beam.mesh);
    // a disc of coloured paper behind each mind (Saul Bass: a silhouette reads against a colour field)
    const bd = cutSheet(discPts(BACKDROP.r, 64, 0, BACKDROP.y), 0.02, BACKDROP.colors[i], { seed: 940 + i, ragAmp: 0.01 });
    bd.position.z = BACKDROP.z;
    root.add(bd);
    const m: Mind = { root, game, spot, beam, plate: new THREE.Group(), backdrop: bd };
    if (i === 0) {
      const c = cabinet(1000);
      root.add(c.g);
      m.leds = c.leds;
      m.ledMat = c.ledMat;
      m.screen = c.screen;
      m.term = c.term;
    } else if (i === 1) {
      root.add(champion(1100));
    } else {
      const k = kid(1200);
      root.add(k.g, k.milk);
    }
    if (i > 0) {
      // the moving hand: a sleeve-and-hand silhouette lying just above the board
      const hand = new THREE.Group();
      const hs = handShape(i === 1 ? 0.55 : 0.4);
      const h = floorSheet(hs, 0.008, i === 1 ? '#1E1C1A' : '#E6B48C', { seed: 1300 + i, ragAmp: 0.002 });
      hand.add(h);
      if (i === 1) {
        const cuff = floorSheet(rectPts(0.03, 0.09, -0.12 * 0.55 * 2.4, 0), 0.009, PAL.cream, { seed: 1310, ragAmp: 0.002 });
        cuff.position.y = 0.001;
        hand.add(cuff);
      } else {
        const sleeve = floorSheet(rectPts(0.12, 0.08, -0.12, 0), 0.009, PAL.red, { seed: 1320, ragAmp: 0.002 });
        sleeve.position.y = 0.001;
        hand.add(sleeve);
      }
      root.add(hand);
      m.hand = hand;
    }
    const pl = plate(font, BRIDGE.minds[(['cabinet', 'champion', 'kid'] as const)[i]], 1400 + i * 10, sub);
    pl.position.set(0, TABLE_H - 0.13, 0.6);
    root.add(pl);
    m.plate = pl;
    minds.push(m);
  }
  // the three lines that fuse into one, and the trunk above the meeting point
  const fuse: MindsSet['fuse'] = [];
  for (let i = 0; i < 3; i++) {
    const mat = tubeMat(PAL.gold);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(0, 1, 0), FUSE_AT.clone()]), 48, 0.02, 8), mat);
    tube.frustumCulled = false;
    group.add(tube);
    fuse.push({ tube, mat });
  }
  const trunkMat = tubeMat(PAL.gold);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([FUSE_AT.clone(), FUSE_AT.clone().add(new THREE.Vector3(0, 0.35, 0)), FUSE_AT.clone().add(new THREE.Vector3(0, 0.6, 0))]), 24, 0.045, 10), trunkMat);
  group.add(trunk);
  // the title
  const mk = (str: string, size: number, color: string, seed: number) => {
    const g = new THREE.Group();
    // (no shadows: the title's own spot would print it on the backdrops)
    const tp = paperType(font, str, color, { size, depth: 0.04, seed, tracking: 0.06, castShadow: false });
    g.add(tp.mesh);
    const bk = paperType(font, str, PAL.ink, { size, depth: 0.03, seed: seed + 1, tracking: 0.06, castShadow: false });
    bk.mesh.position.set(size * 0.05, -size * 0.05, -0.05);
    g.add(bk.mesh);
    return g;
  };
  const title1 = mk(BRIDGE.title[0], 0.26, PAL.cream, 1500);
  const title2 = mk(BRIDGE.title[1], 0.38, PAL.gold, 1502);
  group.add(title1, title2);
  // its own light, so the title reads over the dark stage
  const pool = new THREE.SpotLight(POOL.color, 0, 0, POOL.angle, POOL.penumbra, POOL.decay);
  pool.position.set(POOL.pos[0], POOL.pos[1], POOL.pos[2]);
  pool.target.position.set(POOL.aim[0], POOL.aim[1], POOL.aim[2]);
  group.add(pool, pool.target);
  const tl = new THREE.SpotLight(0xfff2e0, 14, 0, 0.5, 0.6, 1.2);
  tl.position.set(0.5, FUSE_AT.y + 1.6, 3.2);
  tl.target.position.set(0, FUSE_AT.y + 0.8, -0.6);
  group.add(tl, tl.target);
  const threat: ChessArrow[] = minds.map((m) => {
    const a = new ChessArrow(GH.redHot.clone(), { width: 0.14, glow: 1.2 });
    m.game.group.add(a.group);
    return a;
  });
  return { group, minds, fuse: fuse, trunk: { tube: trunk, mat: trunkMat }, title1, title2, threat, pool };
}

/** each mind's spotlight snaps on at its name: the cut time for spot i */
export function spotOn(T: BridgeTimes, i: number) {
  return [T.w.chess, T.w.world, T.w.kid][i] - 0.04;
}

export function poseMinds(S: MindsSet, T: BridgeTimes, t: number, portrait: boolean) {
  const w = T.w;
  const xs = portrait ? SLOT_X_P : SLOT_X;
  let lit = 0;
  S.minds.forEach((m, i) => {
    m.root.position.set(xs[i], 0, portrait ? [0.0, -0.55, -1.1][i] : 0);
    m.root.scale.setScalar(portrait ? 0.85 : 1);
    const on = spotOn(T, i);
    // snap on with a flicker
    const u = t - on;
    const flick = u < 0 ? 0 : STRIKE_EASE ? (u < STRIKE.dur ? STRIKE.from + (1 - STRIKE.from) * smooth(u / STRIKE.dur) : 1) : u < 0.12 ? (Math.sin(u * 160) > 0 ? 1 : 0.25) : 1;
    m.spot.intensity = SPOT_POWER * flick;
    lit += flick / 3;
    m.beam.set({ from: m.root.localToWorld(m.spot.position.clone()), to: m.root.localToWorld(new THREE.Vector3(0, 0, 0.1)), radius: 1.0 * (portrait ? 0.85 : 1), amt: BEAM_AMT * flick, time: t });
    m.backdrop.visible = flick > 0;
    m.beam.mesh.visible = flick > 0;
    m.game.pose(t);
    const b = m.game.board!;
    b.clearMarks();
    b.mark('d4', GH.redHot, 1.0 * seg(t, w.three, w.three + 0.3) * (1 - seg(t, w.move, w.move + 0.2)));
    b.mark(SAFE, new THREE.Color(PAL.gold), 1.2 * hit(t, w.move, 0.7) * (t > w.move ? 1 : 0));
    b.set({ dim: 1 - flick });
    S.threat[i].set({ from: 'g7', to: 'd4', grow: smooth(seg(t, w.three + i * 0.08, w.three + 0.3 + i * 0.08)), alpha: 1 - seg(t, w.move, w.move + 0.25), lift: 0.006 });
    // the hand: comes in, lifts the queen with it, leaves
    if (m.hand) {
      const qp = m.game.posOf('d4', t).clone().multiplyScalar(BOARD_S).add(m.game.group.position);
      const inU = smooth(seg(t, w.move - MOVE_DUR - 0.25, w.move - MOVE_DUR));
      const outU = smooth(seg(t, w.move + 0.08, w.move + 0.4));
      const reach = inU * (1 - outU);
      m.hand.visible = reach > 0.01;
      const dir = i === 1 ? new THREE.Vector3(0.35, 0, -0.55) : new THREE.Vector3(-0.45, 0, -0.4);
      m.hand.position.copy(qp).add(new THREE.Vector3(0, 0.2, 0)).addScaledVector(dir, 1 - reach);
      m.hand.rotation.y = Math.atan2(-dir.z, dir.x) + Math.PI;
    }
    if (m.ledMat && m.leds) {
      // the machine thinks: lamps chatter, faster just before its move
      const busy = 0.4 + 2.5 * seg(t, w.same - 0.6, w.move) * (1 - seg(t, w.move, w.move + 0.4));
      const n = m.leds.count;
      const c = m.leds.instanceColor!;
      for (let k = 0; k < n; k++) {
        const f = Math.sin(k * 12.9898 + Math.floor(t * (6 + 20 * busy) + k * 0.37) * 78.233) * 43758.5453;
        const on2 = f - Math.floor(f) > 0.55 ? 1 : 0.08;
        c.setXYZ(k, on2, on2, on2);
      }
      c.needsUpdate = true;
      m.ledMat.emissiveIntensity = 2.2 * flick;
      if (m.screen) m.screen.emissiveIntensity = (0.3 + 0.8 * hit(t, w.move, 0.5)) * flick;
    }
    m.plate.visible = flick > 0;
    // the fused line from this board's safe square
    if (S.aspect !== portrait) {
      // e3 on this board, in the world (rebuilt only when the aspect changes)
      m.root.updateMatrixWorld(true);
      const from = m.root.localToWorld(new THREE.Vector3(0.5 * BOARD_S, TABLE_H + 0.16, 0.02 + 1.5 * BOARD_S));
      const mid = Math.abs(from.x - FUSE_AT.x) < 0.5 && MID_DETOUR_X !== 0;
      const curve = mid
        ? new THREE.CatmullRomCurve3([from, from.clone().add(new THREE.Vector3(MID_DETOUR_X * 0.6, 0.35, 0)), new THREE.Vector3(FUSE_AT.x + MID_DETOUR_X, 1.25, from.z - 0.1), new THREE.Vector3(FUSE_AT.x + MID_DETOUR_X * 0.6, FUSE_AT.y - 0.3, FUSE_AT.z), FUSE_AT])
        : new THREE.CatmullRomCurve3([from, from.clone().add(new THREE.Vector3(0, 0.7, 0)), FUSE_AT.clone().add(new THREE.Vector3((from.x - FUSE_AT.x) * 0.25, -0.35, 0)), FUSE_AT]);
      const tube = S.fuse[i].tube;
      tube.geometry.dispose();
      tube.geometry = new THREE.TubeGeometry(curve, 48, 0.018, 8);
    }
    S.fuse[i].mat.uniforms.uP.value = smooth(seg(t, w.move + 0.05, w.move + 0.05 + FUSE_T));
  });
  S.pool.intensity = POOL_ON && portrait ? POOL.power * lit : 0;
  S.aspect = portrait;
  S.trunk.mat.uniforms.uP.value = smooth(seg(t, w.move + FUSE_T, w.move + FUSE_T + 0.3));
  // the title: DIFFERENT MINDS on "minds", SAME MOVE on "move"
  const k = portrait ? 0.62 : 1;
  // from = +1 drops from above, -1 rises from below (the second line rises, so it never passes through the first)
  const drop = (g: THREE.Group, t0: number, y: number, from = 1) => {
    const u = seg(t, t0 - 0.2, t0);
    g.visible = u > 0;
    const yy = (t < t0 ? (1 - u * u) * 1.2 : -0.05 * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 30)) * from;
    g.position.set(0, y + yy, -0.6);
    g.scale.setScalar(k);
  };
  drop(S.title1, w.minds, FUSE_AT.y + 1.08 * k);
  drop(S.title2, w.move, FUSE_AT.y + 0.62 * k, -0.5);
  void clamp01;
}

/** camera, shots 1–2: each name gets its own spotlight; then the wide for the same move */
/** the cut to the wide on "Three" lands this long before the word; the wide then pushes in this far (m) */
export const WIDE_CUT_LEAD = 0.08;
export const WIDE_PUSH = 0.45;
/** 9:16 (sweep 10 round 6): the wide's distance and its push. At 7.4 pushing 0.45 the left table's placard ran off the
 *  frame's left edge (CHESS COMPUTER's small line read "earches millions of moves a second", 150.9-153.4): the three
 *  tables are as wide as the tall frame, so the wide stands back until the placards have a margin, and pushes less.
 *  `&ghminds=0` shows the before */
const WIDE_P = /[?&]ghminds=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? { z: 7.4, push: WIDE_PUSH } : { z: 8.05, push: 0.25 };
/** the cameras: which mind (or the wide) is picked by the output frame's time `ft` (a cut never splits a frame's
 *  sub-frames); the push inside each runs on `t` */
export function cameraMinds(T: BridgeTimes, t: number, portrait: boolean, ft = t) {
  const w = T.w;
  const xs = portrait ? SLOT_X_P : SLOT_X;
  // shot 1: a hard cut to each mind as it is named
  const slot = ft < spotOn(T, 1) ? 0 : ft < spotOn(T, 2) ? 1 : 2;
  // a hard cut to each mind on its name (a pan smeared the placards), with a slow push inside each cut
  const pan = xs[slot];
  const push = seg(t, spotOn(T, slot), slot < 2 ? spotOn(T, slot + 1) : w.three);
  // shot 2: a hard cut to the wide on "Three" (r1 pulled back from the kid in 0.9 s: 87 px a frame), a slow push
  const wideU = ft >= w.three - WIDE_CUT_LEAD ? 1 : 0;
  const near = new THREE.Vector3(pan + 0.12 * push, 1.25 - 0.05 * push, (portrait ? 3.0 : 3.3) - 0.25 * push);
  // (looking a little low, so the placard sits above the lyric line; sweep 8: in 9:16 at 1.0 the read-along lay on its last row)
  const nearLook = new THREE.Vector3(pan, portrait ? 0.86 : 0.86, -0.2);
  const wp = smooth(seg(t, w.three - WIDE_CUT_LEAD, T.L[2]));
  const wide = portrait ? new THREE.Vector3(0, 2.3, WIDE_P.z - WIDE_P.push * wp) : new THREE.Vector3(0, 1.75, 7.0 - WIDE_PUSH * wp);
  const wideLook = new THREE.Vector3(0, portrait ? 1.6 : 1.55, -0.4);
  const pos = near.clone().lerp(wide, wideU);
  const look = nearLook.clone().lerp(wideLook, wideU);
  return { pos, look, fov: portrait ? 50 : 36 };
}

export { paperFont, FONT_URL };
