import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { Atmosphere } from '../../../atmosphere.ts';
import { Dust } from '../../../dust.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import {
  Beam,
  CellProg,
  FlapBoard,
  HALL,
  NPOOL,
  POOLS,
  Pendants,
  sandFloorMaterial,
  windowMaterial,
  Style,
  fc,
  flapAtlas,
  floorMaterial,
  lacquerMaterial,
  setLamps,
  stoneMaterial,
  type CellSpec,
  type Lamp,
  type LandOpts,
  type RiffleOpts,
} from '../../../heroes/flapboard.ts';
import { BOARD_KEY, boardKeyAmount, realFlaps } from '../../../heroes/ec-flapreal.ts';
import { realLacquer } from '../../../heroes/ec-lacquer.ts';
import { SHARED } from '../copy.ts';

/**
 * THE HALL OF THE FUTURE: the world of the intro and all three choruses
 * (built once, shared; each section re-parents it under its own group).
 *
 * The board faces +z, its face at z = 0, standing on the polished floor
 * (y = 0) in front of an engraved stone wall. Columns (cell counts):
 *
 *   DEPARTS 8 | FROM 23 | ROUTE 6 | DESTINATION 13 | STATUS 9
 *
 * 12 data rows, a header row of big flaps and a small sub-header, and above
 * it all the MONUMENTAL board: 4 rows x 9 colossal flaps that spells the
 * thesis. Lamps: 0-2 board pendants, 3-4 floods on the monumental board,
 * 5-6 hall pendants down the nave, 7 the single intimate lamp.
 *
 * The painted labels come from copy.ts (SHARED.board); what the flaps say is
 * scheduled by intro.ts and chorus.ts. Edit map: ../EDIT.md.
 */

export const COLS = { departs: [0, 8], from: [8, 23], route: [31, 6], dest: [37, 13], status: [50, 9] } as const;
export type ColKey = keyof typeof COLS;
export const NCOL = 59;
export const NROW = 12;
const S = 0.46;
const PX = 0.335;
const GAPX = 0.3;
const PY = 0.6;
const ROW0 = 10.2;
export const HEADER_N = 23;
export const SUB_N = 28;
const HS = 0.8;
export const HPX = 0.64;
const SS = 0.27;
const SPX = 0.22;
export const MONO_R = 4;
export const MONO_C = 9;
const MS = 2.0;
const MPX = 1.62;
const MPY = 2.48;
export const MONO_Y = 18.25;

/** x of a data column (board-local), gaps between groups */
export function colX(c: number) {
  let gaps = 0;
  if (c >= COLS.from[0]) gaps++;
  if (c >= COLS.route[0]) gaps++;
  if (c >= COLS.dest[0]) gaps++;
  if (c >= COLS.status[0]) gaps++;
  const w = NCOL * PX + 4 * GAPX;
  return -w / 2 + PX / 2 + c * PX + gaps * GAPX;
}
export const rowY = (r: number) => ROW0 - r * PY;
export const BOARD_W = NCOL * PX + 4 * GAPX;
export const BOARD_TOP = 12.6;
export const BOARD_BOT = rowY(NROW - 1) - 0.4;
/**
 * the monumental board's frame stops this far above BOARD_TOP: its bottom rail (from here up to the monumental
 * board's own bottom edge, 12.79) and its side rails rest on the main board's top frame, clear of the header row's
 * big flaps (the header's bezels top out at 12.49). The rail used to hang 0.31 below BOARD_TOP, in front of the
 * header, and cut off the top of the EASY CALL letters in every wide shot (the user, 2026-10-30). Keep it above the
 * header hood (12.53-12.58) and off BOARD_TOP itself (coplanar undersides flicker).
 */
export const MONO_FRAME_GAP = 0.05;

export interface Layout {
  /** data cells [row][col] -> cell index */
  grid: number[][];
  header: number[];
  sub: number[];
  n: number;
  /** monumental cells [row][col] (its own board) */
  mono: number[][];
  monoN: number;
}

function buildCells(): { cells: CellSpec[]; mono: CellSpec[]; L: Layout } {
  const cells: CellSpec[] = [];
  const grid: number[][] = [];
  for (let r = 0; r < NROW; r++) {
    grid.push([]);
    for (let c = 0; c < NCOL; c++) {
      grid[r].push(cells.length);
      cells.push({ x: colX(c), y: rowY(r), s: S });
    }
  }
  const header: number[] = [];
  for (let i = 0; i < HEADER_N; i++) {
    header.push(cells.length);
    cells.push({ x: (i - (HEADER_N - 1) / 2) * HPX, y: 12.05, s: HS });
  }
  const sub: number[] = [];
  for (let i = 0; i < SUB_N; i++) {
    sub.push(cells.length);
    cells.push({ x: (i - (SUB_N - 1) / 2) * SPX, y: 11.28, s: SS });
  }
  const mono: CellSpec[] = [];
  const mg: number[][] = [];
  for (let r = 0; r < MONO_R; r++) {
    mg.push([]);
    for (let c = 0; c < MONO_C; c++) {
      mg[r].push(mono.length);
      mono.push({ x: (c - (MONO_C - 1) / 2) * MPX, y: MONO_Y + (1.5 - r) * MPY, s: MS });
    }
  }
  return { cells, mono, L: { grid, header, sub, n: cells.length, mono: mg, monoN: mono.length } };
}

// ---------------------------------------------------------------- schedules
export interface TextOpts extends LandOpts {
  style?: number;
  /** seconds between successive letters landing (left to right) */
  stagger?: number;
  /** riffle lead before the landing (seconds) */
  lead?: number;
  /** random extra lead per cell (seconds) */
  jitter?: number;
}

/** per-cell programs for one board, built from text events */
export class Sched {
  readonly progs: CellProg[];
  constructor(n: number, salt = 0) {
    this.progs = Array.from({ length: n }, (_, i) => new CellProg(0, i * 1.37 + salt * 91.3));
  }
  /** land str on cells (padded with blanks), letter i at T + i*stagger */
  text(cells: number[], str: string, T: number, o: TextOpts = {}) {
    const st = o.style ?? Style.Night;
    const up = str.toUpperCase();
    cells.forEach((ci, i) => {
      const ch = up[i] ?? ' ';
      const Ti = T + i * (o.stagger ?? 0.028);
      const lead = (o.lead ?? 0.45) + (o.jitter ?? 0.12) * hsh(ci * 0.71 + T);
      this.progs[ci].land(Ti, fc(ch, ch === ' ' && st !== Style.Easy && st !== Style.Hard ? Style.Night : st), { ...o, from: o.from ?? Ti - lead });
    });
    return this;
  }
  /** set cells instantly (no flip) */
  set(cells: number[], str: string, t: number, style: number = Style.Night) {
    const up = str.toUpperCase();
    cells.forEach((ci, i) => this.progs[ci].set(t, fc(up[i] ?? ' ', style)));
    return this;
  }
  /** riffle cells from t0 until their next event */
  riffle(cells: number[], t0: number, o: RiffleOpts & { jitter?: number } = {}) {
    cells.forEach((ci) => this.progs[ci].riffle(t0 + (o.jitter ?? 0) * hsh(ci * 1.93 + t0), o));
    return this;
  }
  compile() {
    this.progs.forEach((p) => p.compile());
    return this;
  }
}
const hsh = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** cells of a column group in a row, optionally a sub-range */
export function field(L: Layout, row: number, col: ColKey, from = 0, len?: number) {
  const [c0, n] = COLS[col];
  const out: number[] = [];
  for (let i = from; i < (len === undefined ? n : Math.min(n, from + len)); i++) out.push(L.grid[row][c0 + i]);
  return out;
}

/** world position of a data cell's centre */
export function cellPos(row: number, col: number) {
  return new THREE.Vector3(colX(col), rowY(row), 0);
}
/** world centre of a column group in a row */
export function fieldPos(row: number, col: ColKey, frac = 0.5) {
  const [c0, n] = COLS[col];
  const a = colX(c0);
  const b = colX(c0 + n - 1);
  return new THREE.Vector3(a + (b - a) * frac, rowY(row), 0);
}
export function monoPos(r: number, c: number) {
  return new THREE.Vector3((c - (MONO_C - 1) / 2) * MPX, MONO_Y + (1.5 - r) * MPY, 0);
}

// ---------------------------------------------------------------- the world
export interface World {
  root: THREE.Group;
  mirrorRoot: THREE.Group;
  board: FlapBoard;
  mono: FlapBoard;
  L: Layout;
  lamps: Lamp[];
  beams: Beam[];
  beamsM: Beam[];
  pendants: Pendants;
  pendantsM: Pendants;
  dust: Dust;
  atmo: Atmosphere;
  labels: Text3D[];
  floor: THREE.Mesh;
  mats: THREE.ShaderMaterial[];
  decor: Pendants;
  decorM: Pendants;
  decorBeams: Beam[];
  decorBeamsM: Beam[];
  shafts: Beam[];
  windows: THREE.ShaderMaterial;
  sandFloor: THREE.Mesh;
  /** red strike-through bars (one per data row), scale.x 0..1 from the row's left edge */
  strikes: THREE.Mesh[];
  /** status lamps either side of each monumental row: setStatus(row, rgb HDR) */
  statusCol: THREE.InstancedBufferAttribute;
}

/** light a monumental row's status lamps (HDR rgb; 0 = dark glass) */
export function setStatus(W: World, row: number, r: number, g: number, b: number) {
  for (const side of [0, 1]) W.statusCol.setXYZ(row * 2 + side, r, g, b);
  W.statusCol.needsUpdate = true;
}

/** strike a data row through (0..1 drawn), with HDR red */
export function setStrike(W: World, row: number, amt: number, glow = 1) {
  const m = W.strikes[row];
  m.visible = amt > 0.001;
  m.scale.x = Math.max(1e-3, amt);
  (m.material as THREE.MeshBasicMaterial).color.setRGB(1.6 * glow, 0.2 * glow, 0.14 * glow);
}

/** the lamp rig at rest (powers are posed per shot) */
/**
 * the monument's two floods (lamps 3-4): the height they aim at and their cone (outer, inner half angles, radians).
 * Aimed at 19.5 with a 0.42 cone, the pool of light stopped above the fourth row, so DIES, the thesis's last word, was
 * the dimmest on the board (critic3 #3, sweep 10 round 3). A wider cone takes it in and leaves the rows above as lit.
 * Before: { aimY: 19.5, outer: 0.42, inner: 0.16 }; `&flood=0` on the studio URL shows it.
 * Round 4 (critic4 #4): at outer 0.62 the D of DIES, the row's first cell, straight above the left flood and 38 degrees
 * off its axis, was still outside both cones, so the title's last word read "_IES" three times. `outer` 0.8 takes the
 * cell in (the cone's falloff is a smoothstep between the two cosines); `&floodwide=0` shows 0.62.
 */
const _floodQ = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const MONO_FLOOD =
  _floodQ?.get('flood') === '0'
    ? { aimY: 19.5, outer: 0.42, inner: 0.16 }
    : _floodQ?.get('floodwide') === '0'
      ? { aimY: 17.6, outer: 0.62, inner: 0.26 }
      : { aimY: 17.6, outer: 0.8, inner: 0.26 };
function baseLamps(): Lamp[] {
  const warm = new THREE.Color(1.0, 0.86, 0.68);
  const mk = (pos: THREE.Vector3, target: THREE.Vector3, outer: number, inner: number, range: number, color = warm): Lamp => ({ pos, target, color: color.clone(), power: 0, outer, inner, range });
  return [
    mk(new THREE.Vector3(0, 32, 14), new THREE.Vector3(0, 7.0, 0), 0.24, 0.1, 30),
    mk(new THREE.Vector3(-14.35, 15.2, 5.6), new THREE.Vector3(-5.5, 7.6, 0), 0.4, 0.08, 16),
    mk(new THREE.Vector3(14.35, 15.2, 5.6), new THREE.Vector3(6.0, 7.0, 0), 0.4, 0.08, 16),
    mk(new THREE.Vector3(-6.5, 12.9, 5.2), new THREE.Vector3(-2.5, MONO_FLOOD.aimY, 0), MONO_FLOOD.outer, MONO_FLOOD.inner, 16, new THREE.Color(0.95, 0.9, 0.82)),
    mk(new THREE.Vector3(6.5, 12.9, 5.2), new THREE.Vector3(2.5, MONO_FLOOD.aimY, 0), MONO_FLOOD.outer, MONO_FLOOD.inner, 16, new THREE.Color(0.95, 0.9, 0.82)),
    mk(new THREE.Vector3(0, 21, 21), new THREE.Vector3(0, 0, 23), 0.3, 0.12, 22),
    mk(new THREE.Vector3(0, 21, 37), new THREE.Vector3(0, 0, 39), 0.3, 0.12, 22),
    mk(new THREE.Vector3(-3.2, 9.2, 3.2), new THREE.Vector3(-3.6, 6.2, 0), 0.34, 0.1, 7),
  ];
}
/** lamps with a visible pendant fixture */
export const PENDANT_LAMPS = [7];
/** decorative station pendants down both sides of the nave (beam + floor pool, not in the light rig) */
export const DECOR = [-1, 1].flatMap((sx) => [14, 26, 38, 50].map((z) => new THREE.Vector3(sx * 10.5, 17.2, z)));
/** clerestory windows in the side walls (centre), and where their moonlight shafts land */
export const WINDOWS = [-1, 1].flatMap((sx) => [9, 23, 37].map((z) => ({ c: new THREE.Vector3(sx * 23.9, 21, z), land: new THREE.Vector3(-sx * 3.5, 0, z + 5) })));

let worldP: Promise<World> | null = null;
export function getWorld(ctx: SectionCtx): Promise<World> {
  if (!worldP) worldP = buildWorld(ctx);
  return worldP;
}

async function buildWorld(ctx: SectionCtx): Promise<World> {
  const t0 = performance.now();
  const atlas = await flapAtlas();
  const root = new THREE.Group();
  root.name = 'hall';
  const mirrorRoot = new THREE.Group();
  mirrorRoot.scale.set(1, -1, 1);
  root.add(mirrorRoot);
  const mats: THREE.ShaderMaterial[] = [];

  const atmo = new Atmosphere();
  const au = atmo.mat.uniforms;
  au.uTop.value.setRGB(0.0026, 0.0032, 0.0048);
  au.uBottom.value.setRGB(0.0012, 0.0014, 0.002);
  au.uGlowCol.value.setRGB(0.002, 0.003, 0.006);
  au.uMurk.value = 0.35;
  root.add(atmo.mesh);

  // ---- boards
  const { cells, mono: monoCells, L } = buildCells();
  const board = new FlapBoard(cells, atlas, { aspect: 0.64 });
  root.add(board.group);
  mirrorRoot.add(board.mirror());
  const mono = new FlapBoard(monoCells, atlas, { aspect: 0.64 });
  root.add(mono.group);
  mirrorRoot.add(mono.mirror());
  // sweep 10: the flaps as real objects under one side key (heroes/ec-flapreal.ts, FLAP_LOOK; ?flapreal=0 = before)
  realFlaps(board);
  realFlaps(mono);

  // ---- board body, hoods, frames (lacquer)
  const lac = lacquerMaterial({ pin: 0 });
  const lacM = lacquerMaterial({ pin: 0, mirror: true });
  const hood = lacquerMaterial({ strip: 1, pin: 0.25 });
  const hoodM = lacquerMaterial({ strip: 1, pin: 0.25, mirror: true });
  // the lamp cans are cylinders: they keep a lacquer of their own (the mirror's rounded edge is for boxes only)
  const canLac = lacquerMaterial({ pin: 0 });
  mats.push(lac, lacM, hood, hoodM, canLac);
  // sweep 10, parked: the lacquer mirrors the hall (heroes/ec-lacquer.ts, LACQUER_LOOK). Off unless ?lacquer=1
  realLacquer([lac, lacM, hood, hoodM], [board, mono]);
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, m = lac, mm = lacM) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const a = new THREE.Mesh(g, m);
    a.position.set(x, y, z);
    root.add(a);
    const b = new THREE.Mesh(g, mm);
    b.position.set(x, y, z);
    b.renderOrder = -5;
    mirrorRoot.add(b);
  };
  const bw = BOARD_W + 0.9;
  const top = BOARD_TOP;
  const bot = BOARD_BOT;
  addBox(bw, top - bot, 0.3, 0, (top + bot) / 2, -0.21);
  // frame
  addBox(bw + 0.7, 0.4, 0.6, 0, top + 0.2, -0.08);
  addBox(bw + 0.7, 0.5, 0.6, 0, bot - 0.25, -0.08);
  addBox(0.35, top - bot + 0.9, 0.6, -bw / 2 - 0.18, (top + bot) / 2, -0.08);
  addBox(0.35, top - bot + 0.9, 0.6, bw / 2 + 0.18, (top + bot) / 2, -0.08);
  // hoods over every data row and the header
  for (let r = 0; r < NROW; r++) addBox(BOARD_W + 0.4, 0.035, 0.16, 0, rowY(r) + 0.3, 0.02, hood, hoodM);
  addBox(HEADER_N * HPX + 0.6, 0.05, 0.22, 0, 12.05 + 0.5, 0.03, hood, hoodM);
  // the board stands on two lacquer pylons over a low kick base (the wall glows through beneath it)
  for (const sx of [-1, 1]) addBox(0.7, bot - 0.2, 0.7, sx * (bw / 2 - 1.6), (bot - 0.2) / 2, -0.1);
  addBox(bw + 1.2, 0.32, 1.0, 0, 0.16, 0.0);
  // the monumental board's body and frame
  const mw = MONO_C * MPX + 1.2;
  const mh = MONO_R * MPY + 1.0;
  addBox(mw, mh, 0.3, 0, MONO_Y, -0.35);
  addBox(mw + 0.8, 0.5, 0.8, 0, MONO_Y + mh / 2 + 0.25, -0.1);
  // the bottom rail and the side rails end on the main board's top frame, clear of the header's flaps (MONO_FRAME_GAP)
  const monoBot = BOARD_TOP + MONO_FRAME_GAP;
  const monoTop = MONO_Y + mh / 2 + 0.5;
  const bodyBot = Math.max(monoBot + 0.05, MONO_Y - mh / 2);
  addBox(mw + 0.8, bodyBot - monoBot, 0.8, 0, (monoBot + bodyBot) / 2, -0.1);
  addBox(0.4, monoTop - monoBot, 0.8, -mw / 2 - 0.2, (monoTop + monoBot) / 2, -0.1);
  addBox(0.4, monoTop - monoBot, 0.8, mw / 2 + 0.2, (monoTop + monoBot) / 2, -0.1);
  for (let r = 0; r < MONO_R; r++) addBox(MONO_C * MPX + 0.3, 0.08, 0.5, 0, MONO_Y + (1.5 - r) * MPY + MS * 0.62, 0.05, hood, hoodM);

  // ---- the stone wall and side walls
  const wall = stoneMaterial({ mode: 'wall' });
  const wallM = stoneMaterial({ mode: 'wall', mirror: true });
  mats.push(wall, wallM);
  const wg = new THREE.PlaneGeometry(120, 48);
  wg.translate(0, 24, -0.55);
  root.add(new THREE.Mesh(wg, wall));
  const wm = new THREE.Mesh(wg, wallM);
  wm.renderOrder = -5;
  mirrorRoot.add(wm);
  for (const sx of [-1, 1]) {
    const sg = new THREE.PlaneGeometry(90, 48);
    sg.rotateY((-sx * Math.PI) / 2);
    sg.translate(sx * 24, 24, 44);
    root.add(new THREE.Mesh(sg, wall));
    const s2 = new THREE.Mesh(sg, wallM);
    s2.renderOrder = -5;
    mirrorRoot.add(s2);
  }

  // ---- fluted columns down both sides of the nave
  const prof: THREE.Vector2[] = [];
  const P = (r: number, y: number) => prof.push(new THREE.Vector2(r, y));
  P(0.0, 0);
  P(1.25, 0);
  P(1.25, 0.5);
  P(1.05, 0.62);
  P(0.98, 0.75);
  P(0.92, 0.95);
  for (let k = 0; k <= 12; k++) P(0.9 - 0.08 * (k / 12), 1.0 + (k / 12) * 18.2);
  P(0.9, 19.4);
  P(1.1, 19.7);
  P(1.3, 20.1);
  P(1.3, 20.5);
  P(0.0, 20.5);
  const colG = new THREE.LatheGeometry(prof, 56);
  const colPos: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) colPos.push(new THREE.Vector3(sx * 15.5, 0, 5 + k * 8.5));
  const cm = stoneMaterial({ mode: 'column', instanced: true });
  const cmM = stoneMaterial({ mode: 'column', instanced: true, mirror: true });
  mats.push(cm, cmM);
  const cols = new THREE.InstancedMesh(colG, cm, colPos.length);
  const colsM = new THREE.InstancedMesh(colG, cmM, colPos.length);
  colPos.forEach((p, i) => {
    const m = new THREE.Matrix4().setPosition(p);
    cols.setMatrixAt(i, m);
    colsM.setMatrixAt(i, m);
  });
  cols.frustumCulled = colsM.frustumCulled = false;
  colsM.renderOrder = -5;
  root.add(cols);
  mirrorRoot.add(colsM);

  // ---- the floor (drawn after the mirrored world, before everything else)
  const floorG = new THREE.PlaneGeometry(160, 160);
  floorG.rotateX(-Math.PI / 2);
  floorG.translate(0, 0, 40);
  const fm = floorMaterial();
  mats.push(fm);
  const floor = new THREE.Mesh(floorG, fm);
  floor.renderOrder = -4;
  root.add(floor);

  // ---- lamps: fixtures, beams (and their reflections)
  const lamps = baseLamps();
  const pendants = new Pendants(PENDANT_LAMPS.length);
  const pendantsM = new Pendants(PENDANT_LAMPS.length, true);
  root.add(pendants.group);
  mirrorRoot.add(pendantsM.group);
  const beams: Beam[] = [];
  const beamsM: Beam[] = [];
  lamps.forEach((l) => {
    const len = l.pos.distanceTo(l.target) * 1.6 + 4;
    const b = new Beam(len, l.outer * 0.92);
    const bm = new Beam(len, l.outer * 0.92, true);
    beams.push(b);
    beamsM.push(bm);
    root.add(b.mesh);
    mirrorRoot.add(bm.mesh);
  });

  // ---- column-mounted floods for lamps 1-2 (a lacquer can on the first column, aimed at the board)
  const canG = new THREE.CylinderGeometry(0.24, 0.32, 0.7, 24, 1, true);
  canG.translate(0, 0.25, 0);
  for (const li of [1, 2]) {
    const l = lamps[li];
    const d = l.target.clone().sub(l.pos).normalize();
    const can = new THREE.Mesh(canG, canLac);
    can.position.copy(l.pos);
    can.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    root.add(can);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.88, 0.7).multiplyScalar(6), toneMapped: false }));
    lens.position.copy(l.pos).addScaledVector(d, -0.08);
    lens.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    root.add(lens);
  }
  // ---- decorative station pendants down the nave, each with its beam and floor pool
  const decor = new Pendants(DECOR.length, false, 1.45);
  const decorM = new Pendants(DECOR.length, true, 1.45);
  root.add(decor.group);
  mirrorRoot.add(decorM.group);
  const decorBeams: Beam[] = [];
  const decorBeamsM: Beam[] = [];
  DECOR.forEach(() => {
    const b = new Beam(19, 0.34);
    const bm = new Beam(19, 0.34, true);
    decorBeams.push(b);
    decorBeamsM.push(bm);
    root.add(b.mesh);
    mirrorRoot.add(bm.mesh);
  });
  // ---- clerestory windows (moonlight) and their shafts across the nave
  const winMat = windowMaterial();
  const shafts: Beam[] = [];
  WINDOWS.forEach((w) => {
    const g = new THREE.PlaneGeometry(4.6, 15);
    const m = new THREE.Mesh(g, winMat);
    m.position.copy(w.c);
    m.rotation.y = w.c.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(m);
    const sh = new Beam(70, 0.075);
    shafts.push(sh);
    root.add(sh.mesh);
  });
  // ---- sand creeping over the marble (ch1's tag)
  const sandG = new THREE.PlaneGeometry(76, 34);
  sandG.rotateX(-Math.PI / 2);
  sandG.translate(0, 0.006, 17);
  const sandFloor = new THREE.Mesh(sandG, sandFloorMaterial());
  sandFloor.renderOrder = -3;
  sandFloor.visible = false;
  root.add(sandFloor);

  // ---- dust in the light
  const dust = new Dust(ctx.cin.lensUniforms, 3200, new THREE.Vector3(34, 18, 18), new THREE.Color(0.95, 0.85, 0.7));
  dust.points.position.set(0, 8.5, 8);
  dust.mat.uniforms.uAmt.value = 0.28;
  dust.mat.uniforms.uRise.value = 0.03;
  root.add(dust.points);

  // ---- painted column labels on the board's fascia
  const labels: Text3D[] = [];
  const lab = (str: string, x: number, y: number, size = 0.215, anchor: 'left' | 'center' = 'left') => {
    const t = text3d(str, { font: 'monoMed', size, color: 0xece6d8, intensity: 0.55, anchorX: anchor, letterSpacing: 0.12 });
    t.position.set(x, y, 0.03);
    root.add(t);
    labels.push(t);
    return t;
  };
  const ly = rowY(0) + 0.5;
  const CL = SHARED.board.columns;
  lab(CL.departs, colX(COLS.departs[0]) - PX * 0.4, ly);
  lab(CL.from, colX(COLS.from[0]) - PX * 0.4, ly);
  lab(CL.route, colX(COLS.route[0]) - PX * 0.4, ly);
  lab(CL.dest, colX(COLS.dest[0]) - PX * 0.4, ly);
  lab(CL.status, colX(COLS.status[0]) - PX * 0.4, ly);
  for (let r = 0; r < NROW; r++) lab(String(r + 1).padStart(2, '0'), -BOARD_W / 2 - 0.12, rowY(r) - 0.05, 0.12, 'left').position.x = -BOARD_W / 2 - 0.36;
  lab(SHARED.board.monoTitle, 0, MONO_Y + (MONO_R * MPY + 1.0) / 2 + 0.75, 0.3, 'center').position.z = 0.35;

  // ---- strike bars across rows (FROM through DESTINATION)
  const strikes: THREE.Mesh[] = [];
  const sx0 = colX(COLS.from[0]) - PX * 0.45;
  const sx1 = colX(COLS.from[0] + COLS.from[1] - 1) + PX * 0.45;
  for (let r = 0; r < NROW; r++) {
    const g = new THREE.BoxGeometry(1, 0.018, 0.012);
    g.translate(0.5, 0, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.3), toneMapped: false }));
    m.position.set(sx0, rowY(r) + 0.02, 0.06);
    m.scale.set(1e-3, 1, 1);
    const holder = new THREE.Group();
    holder.add(m);
    m.userData.len = sx1 - sx0;
    // the bar is unit length: scale the holder to the row's span, the bar by the draw amount
    holder.scale.x = 1;
    m.geometry.scale(sx1 - sx0, 1, 1);
    m.visible = false;
    root.add(holder);
    strikes.push(m);
  }
  // ---- status lamps beside each monumental row (glass domes in lacquer cups)
  const lampG = new THREE.SphereGeometry(0.2, 24, 16);
  const statusCol = new THREE.InstancedBufferAttribute(new Float32Array(MONO_R * 2 * 3), 3);
  lampG.setAttribute('aCol', statusCol);
  const lampMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `attribute vec3 aCol; varying vec3 vCol; varying vec3 vN; varying vec3 vW;
      void main(){ vCol = aCol; mat4 M = modelMatrix * instanceMatrix; vec4 w = M * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(M) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `varying vec3 vCol; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(max(1.0 - max(dot(normalize(vN), V), 0.0), 0.0), 2.0);
        vec3 glass = vec3(0.01, 0.006, 0.006) + vec3(0.3, 0.05, 0.04) * f * 0.2;
        gl_FragColor = vec4(glass + vCol * (0.6 + 0.4 * (1.0 - f)), 1.0); }`,
  });
  const lampsI = new THREE.InstancedMesh(lampG, lampMat, MONO_R * 2);
  for (let r = 0; r < MONO_R; r++)
    for (const side of [0, 1]) {
      const x = (side ? 1 : -1) * ((MONO_C * MPX) / 2 + 0.95);
      lampsI.setMatrixAt(r * 2 + side, new THREE.Matrix4().setPosition(x, MONO_Y + (1.5 - r) * MPY, 0.15));
    }
  lampsI.frustumCulled = false;
  root.add(lampsI);

  // every static material shares the light rig; keep a handle for dimming
  console.log(`[easy/hall] built ${cells.length}+${monoCells.length} cells in ${(performance.now() - t0).toFixed(0)}ms`);
  return { root, mirrorRoot, board, mono, L, lamps, beams, beamsM, pendants, pendantsM, dust, atmo, labels, floor, mats, strikes, statusCol, decor, decorM, decorBeams, decorBeamsM, shafts, windows: winMat, sandFloor };
}

// ---------------------------------------------------------------- per-frame posing
export interface HallPose {
  /** power per lamp (index = lamp) */
  power: number[];
  /** beam density multiplier */
  haze?: number;
  /** board row-hood light (HDR) */
  hood?: number;
  /** split-line leak gain */
  split?: number;
  fogD?: number;
  ink?: number;
  /** overall dim of the static set (walls, columns, frames) */
  setDim?: number;
  /** floor reflection amount */
  reflect?: number;
  dust?: number;
  /** painted labels opacity */
  labels?: number;
  /** per-lamp beam density multipliers (default 1) */
  beams?: number[];
  /** lamps whose pendant fixture is hidden this frame */
  hideFixture?: number[];
  /** decorative nave pendants (power multiplier, 0 = off) */
  decor?: number;
  /** moonlight: clerestory windows + shafts (0..1) */
  shafts?: number;
  /** wall washers (scallops), halo behind the boards, stone tone */
  wallWash?: [number, number, number];
  /** the grazing uplight along the wall's base (default 1): chorus.ts dims it where the read-along sits on the stone */
  wallUp?: number;
  /** sand silting the lower modules (0..1) */
  silt?: number;
  /** riffling cells recede into the background (0..0.8) */
  rifDim?: number;
  /** sand advancing across the floor (0..1) */
  sand?: number;
  t: number;
}

/** look-dev switch: ?easydbg=nobeam,nodust,nomirror,nofloor,nowall,nobody */
const DBG = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('easydbg') ?? '' : '';
export function poseHall(W: World, p: HallPose) {
  if (DBG) {
    W.beams.forEach((b) => (b.mesh.visible = !DBG.includes('nobeam')));
    W.beamsM.forEach((b) => (b.mesh.visible = !DBG.includes('nobeam')));
    W.dust.points.visible = !DBG.includes('nodust');
    W.mirrorRoot.visible = !DBG.includes('nomirror');
    W.floor.visible = !DBG.includes('nofloor');
    W.atmo.mesh.visible = !DBG.includes('noatmo');
  }
  HALL.uTime.value = p.t;
  W.atmo.update(p.t);
  W.dust.update(p.t);
  W.lamps.forEach((l, i) => (l.power = p.power[i] ?? 0));
  setLamps(W.lamps);
  const haze = p.haze ?? 1;
  W.lamps.forEach((l, i) => {
    const bm = p.beams?.[i] ?? 1;
    W.beams[i].pose(l, (i === 0 ? 0.0022 : 0.032) * haze * bm);
    W.beamsM[i].pose(l, (i === 0 ? 0.0022 : 0.032) * haze * bm);
    if (DBG.includes('nobeam')) W.beams[i].mesh.visible = W.beamsM[i].mesh.visible = false;
  });
  PENDANT_LAMPS.forEach((li, k) => {
    const l = W.lamps[li];
    const g = Math.min(1.5, l.power / 6);
    const hide = p.hideFixture?.includes(li);
    const far = hide ? { ...l, pos: new THREE.Vector3(0, -500, 0), target: new THREE.Vector3(0, -501, 0) } : l;
    W.pendants.pose(k, far, g);
    W.pendantsM.pose(k, far, g);
  });
  // ---- decor pendants, their beams and pools
  const dec = p.decor ?? 1;
  const pools = POOLS.uPool.value;
  for (const v of pools) v.w = 0;
  DECOR.forEach((pos, k) => {
    const L: Lamp = { pos, target: pos.clone().setY(0), color: new THREE.Color(1.0, 0.86, 0.68), power: 2.0 * dec, outer: 0.34, inner: 0.12, range: 18 };
    W.decor.pose(k, L, 0.55 * dec);
    W.decorM.pose(k, L, 0.55 * dec);
    W.decorBeams[k].pose(L, 0.042 * haze);
    W.decorBeamsM[k].pose(L, 0.042 * haze);
    pools[k].set(pos.x, pos.z, 3.2, 0.2 * dec);
    POOLS.uPoolCol.value[k].set(1.0, 0.86, 0.68);
  });
  // ---- moonlight through the clerestory
  const sh = p.shafts ?? 0;
  W.windows.uniforms.uAmt.value = 0.35 + 2.2 * sh;
  WINDOWS.forEach((w, k) => {
    const dir = w.land.clone().sub(w.c).normalize();
    const L: Lamp = { pos: w.c.clone().addScaledVector(dir, -24), target: w.land, color: new THREE.Color(0.55, 0.68, 1.0), power: sh, outer: 0.075, inner: 0.03, range: 99 };
    W.shafts[k].pose(L, 0.07 * haze);
    const pi = DECOR.length + k;
    if (pi < NPOOL) {
      pools[pi].set(w.land.x, w.land.z, 2.4, 0.06 * sh);
      POOLS.uPoolCol.value[pi].set(0.55, 0.68, 1.0);
    }
  });
  const ww = p.wallWash ?? [1, 1, 1];
  // the hall behind the boards is lit a little, so the black has a room in it (BOARD_KEY.hall, ?boardkey=0 = before)
  const bk = boardKeyAmount() * Math.min(1, p.wallUp ?? 1);
  const bh = BOARD_KEY.hall;
  HALL.uWallWash.value.set(ww[0] * (1 + (bh.wash - 1) * bk), ww[1] * (1 + (bh.halo - 1) * bk), ww[2] * (1 + (bh.stone - 1) * bk));
  HALL.uWash.value = p.wallUp ?? 1;
  HALL.uSilt.value = p.silt ?? 0;
  HALL.uRifDim.value = p.rifDim ?? 0;
  const sa = p.sand ?? 0;
  W.sandFloor.visible = sa > 0.001;
  (W.sandFloor.material as THREE.ShaderMaterial).uniforms.uAdvance.value = sa;
  HALL.uHood.value.set(0.22, 0.2, 0.17).multiplyScalar(p.hood ?? 1);
  HALL.uSplit.value = p.split ?? 1;
  HALL.uFogD.value = p.fogD ?? 0.012;
  HALL.uInkLum.value = p.ink ?? 0.06;
  const dim = p.setDim ?? 1;
  for (const m of W.mats) if (m.uniforms.uDim) m.uniforms.uDim.value = dim;
  (W.floor.material as THREE.ShaderMaterial).uniforms.uReflect.value = p.reflect ?? 0.75;
  W.dust.mat.uniforms.uAmt.value = 0.28 * (p.dust ?? 1);
  const la = p.labels ?? 1;
  for (const l of W.labels) {
    l.visible = la > 0.01;
    (l as unknown as { fillOpacity: number }).fillOpacity = la;
  }
}
