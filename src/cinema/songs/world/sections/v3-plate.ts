import * as THREE from 'three';
import { fitText, drawFitted, type FitBox } from '../../../kit/fit.ts';
import { C_PLATE, C_FIGS, C_V3 } from '../copy.ts';
import { LITHO, plateMaterial, labelMaterial, setLamp } from './v3-litho.ts';
import { LAMP } from './v3-litho.ts';
import { benchCanvas, paperTexture, PRINT_GLSL, PRINT_SHARED, PRINT_VERT } from '../../../heroes/wd-print.ts';

/**
 * THE PLATE ON THE BENCH (sweep 10, round 6). When the whole plate is in frame (140.4-145.7, 148.3-150.1, and in 9:16
 * wherever a frame hangs off the sheet's foot) it hung on a flat blue-black field: a slide, between two stretches of
 * warm lit paper. Now it lies on the film's own bench, the intro's cherry boards (wd-print `benchCanvas`), under the
 * plate's own lamp (v3-litho `LAMP`: the same pool that lights the sheet), with the sheet's shadow on the wood: a
 * tight dark line under its edge and a soft one thrown away from the lamp. `dim` is how dark the boards are away from
 * the pool and `lit` under it (`pool`: its width) (the read-along's white lines lie on this wood below the sheet, so keep it dark),
 * `boards` how many plate widths one tile of five boards spans, `shadow` = [how dark, how soft (plate units), how far
 * it is thrown (plate units)], `contact` the tight line's darkness. A function of the bench point only: nothing moves.
 * `?wdpbench=0` shows the flat field.
 */
/**
 * FIG. 4 AND FIG. 5'S PLAIN WORDS (sweep 10, round 8): ONE WEEK OF EXPERIMENTS and ITS OWN TOOLS, EACH GENERATION
 * REPLACING THE LAST are what the AI does, and they were the smallest type in the film. Their label boxes grow (plate
 * units, `[down, up]` per layout and label), always upward: the framings are solved from the labels (v3 solveFrame), and
 * a box grown downward came into 9:16's frame at 140.5 and pulled the camera back; in 16:9 the read-along sits just under
 * them. Fig. 4 does not grow in 16:9 (its calendar's stick lies over the box's top) and the plain English takes `en` of the box (the others: 0.5),
 * so those words are about 1.3-1.4x as tall. `?wdfig45=0` shows the old labels.
 */
export const FIG45 = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdfig45') === '0'),
  grow: { l: { week: [0, 0], tools: [0, 0.12] }, p: { week: [0, 0.08], tools: [0, 0.12] } } as Record<'l' | 'p', Record<'week' | 'tools', [number, number]>>,
  en: 0.6,
};

export const PLATE_BENCH = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdpbench') === '0'),
  dim: 0.27,
  lit: 0.98,
  /** the pool's width on the wood, as a share of its width on the sheet */
  pool: 1.05,
  boards: 1.15,
  shadow: [0.62, 0.55, 0.16] as [number, number, number],
  contact: 0.5,
};

function benchMaterial(W: number, H: number) {
  const tex = new THREE.CanvasTexture(benchCanvas());
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const B = PLATE_BENCH;
  return new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: /* glsl */ `
uniform sampler2D uBench;
uniform vec4 uLamp;
uniform vec2 uHalf;
uniform vec4 uB;
uniform vec4 uShadow;
varying vec3 vLocal;
${PRINT_GLSL}
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main(){
  vec2 p = vLocal.xy;
  vec3 col = texture2D(uBench, p / uB.z).rgb;
  // the plate's lamp: its pool on the wood (the cosine-cubed law the sheet takes)
  float r = length(p - uLamp.xy) / (uLamp.z * uB.w);
  float e = pow(1.0 + r * r, -1.5);
  col *= mix(uB.x, uB.y, e);
  // the sheet's shadow, thrown away from the lamp, and the tight line under its edge
  vec2 away = normalize(-uLamp.xy);
  float soft = 1.0 - smoothstep(-uShadow.y * 0.35, uShadow.y, sdBox(p - away * uShadow.z, uHalf));
  float tight = 1.0 - smoothstep(0.0, uShadow.y * 0.12, sdBox(p - away * uShadow.z * 0.12, uHalf));
  col *= (1.0 - uShadow.x * soft) * (1.0 - uShadow.w * tight);
  gl_FragColor = vec4(wdToHDR(col), 1.0);
}`,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uSlip: { value: new THREE.Vector2(0, 0) },
      uBench: { value: tex },
      uLamp: LAMP.u,
      uHalf: { value: new THREE.Vector2(W / 2, H / 2) },
      uB: { value: new THREE.Vector4(B.dim, B.lit, W * B.boards, B.pool) },
      uShadow: { value: new THREE.Vector4(B.shadow[0], B.shadow[1], B.shadow[2], B.contact) },
    },
  });
}

/**
 * V3's PLATE (builder C): the sheet of a natural-history book, PLATE XII of
 * "Art Forms Beyond Nature", laid out for each aspect (a landscape folding
 * plate in 16:9, an upright plate in 9:16), with its printed furniture (the
 * book and plate number in the top margin, the plate's title and the
 * draughtsman's and printer's lines in the bottom one) and every figure's
 * printed label (number, Latin name, plain English). All words: copy.ts
 * C_PLATE, C_FIGS, C_V3. Laid out with kit/fit.ts into canvas textures,
 * printed onto the sheet with the stone grain (v3-litho.ts labelMaterial).
 *
 *   const plate = new Plate(portrait); group.add(plate.group)
 *   plate.L                        the layout (figure places, label boxes, camera rects) in plate units
 *   plate.label(key).print(v)      print a label on (0..1)
 *   plate.setDynamic(key, text)    redraw a changing label (in prepare(): the ribosome's count, the swarm's)
 */

export interface Place {
  x: number;
  y: number;
  s: number;
  rot?: number;
}
export interface Rect {
  x: number;
  y: number;
  /** the framed height (plate units) */
  h: number;
}

export interface Layout {
  W: number;
  H: number;
  inset: [number, number, number, number];
  grass: Place;
  alga: Place;
  ribosome: Place;
  week: Place;
  tools: Place[];
  machine: Place;
  bird: Place;
  plane: Place;
  cell: Place;
  cmachine: Place;
  coils: Place;
  /** the swarm's hex spacing and how far it may spread (the ground) */
  swarm: { spacing: number; s: number };
  /** label boxes (plate units: x, y = bottom-left) */
  labels: Record<LabelKey, FitBox>;
  /** the one hand-set camera rect: the cut onto the plate, close on the blade of grass (every other framing is
   *  solved from the layout by v3.ts solveFrame: move a figure or a label and the cameras re-frame themselves) */
  cam: { grassClose: Rect };
}

export type LabelKey =
  | 'grass' | 'alga' | 'proof' | 'ribosome' | 'rate' | 'added' | 'rna' | 'protein'
  | 'week' | 'tools' | 'gen0' | 'gen1' | 'gen2' | 'gen3' | 'machine' | 'elements' | 'compare'
  | 'cBird' | 'cPlane' | 'cCell' | 'cMachine' | 'swarm' | 'coils' | 'reaction';

/**
 * 16:9: the plate's right half (x ≈ 0.85..7.45, right of the ribosome's column) in two bands, so the rostrum can hold each
 * close enough to read at 720p (mv-1213, 2026-10-26: Fig. 6's column and Fig. 7's 2 x 2 were each about as tall as the
 * plate, and a 16:9 frame that tall is as wide as the plate, so the solver framed the whole plate and their captions
 * printed ~7-8 px tall; now each band is a 16:9-shaped strip, framed at h ≈ 4, and they print ~15-20 px):
 *  top     Fig. 6, the machine, with its caption and the C/H/O/N legend in a column to its right (on "copy" it becomes the
 *          swarm; Fig. 8, the coils, later takes its place, its caption and reaction in the same column)
 *  bottom  Fig. 7, a row of four (a bird's wing, an airliner's | a cell, its machine), their captions under them, the
 *          analogy under those
 * `top`/`row` the bands' figure centres, `textX`/`textW` the text column, `captionH` Fig. 6's (and Fig. 8's) caption box
 * (low enough that its English prints on one line), `xs` Fig. 7's column centres, `capH` and
 * `capW` its captions, `figScale` its figures (the 2 x 2's scales), `compareW`/`compareH` the analogy's box (centred under
 * the row; one line).
 */
const LAND_RIGHT = { top: 2.0, textX: 3.85, textW: 3.55, captionH: 0.62, row: -1.3, xs: [1.6, 3.2, 4.85, 6.45], capW: 1.6, capH: 0.45, compareW: 5.6, compareH: 0.62, figScale: 0.9 };
const R6 = LAND_RIGHT;
/** Fig. 7's caption boxes' bottom and the analogy's (the captions' tops 0.5 under the figures' centres, the analogy 0.1 under them) */
const R7_CAP_Y = R6.row - 0.5 - R6.capH;
const R7_COMPARE_Y = R7_CAP_Y - 0.1 - R6.compareH;
/**
 * 16:9: how far Fig. 1 (the blade, its label and the camera's close on it, `cam.grassClose`) sits below where it was drawn
 * first (plate units). The "never" framing holds the ribosome with its ↑ PROTEIN OUT label (the chain folds up under it)
 * and the algae whole, so its top is that label's; a 16:9 frame that tall is wide enough to take in Fig. 1's label too,
 * which must then be whole inside the frame's safe area, and at 3.43..3.76 it was not (the solver could only keep it out
 * by cutting the frame's top under it, through the algae's flagella and the chain: 131-135, sweep 2026-10-31). The blade
 * moves with its label (its tip sits just under it) and the close moves with the blade, so the cut onto it is unchanged.
 */
const GRASS_DROP = 0.15;

const LAND: Layout = {
  W: 16,
  H: 9,
  inset: [0.42, 0.62, 0.42, 0.62],
  // columns: grass (x < -5.9) · algae over week (≈ -4.4) · ribosome over tools (≈ -1.2) · right of them, Fig. 6 (later Fig. 8)
  // over Fig. 7 (LAND_RIGHT)
  grass: { x: -6.6, y: -3.3 - GRASS_DROP, s: 1, rot: 0.04 },
  alga: { x: -4.6, y: 2.2, s: 0.58 },
  ribosome: { x: -1.3, y: 1.95, s: 0.56 },
  week: { x: -4.6, y: -0.95, s: 1 },
  tools: [-2.55, -1.65, -0.75, 0.15].map((x) => ({ x, y: -0.9, s: 0.25 })),
  machine: { x: 2.3, y: R6.top, s: 0.62 },
  bird: { x: R6.xs[0], y: R6.row, s: 0.48 * R6.figScale },
  plane: { x: R6.xs[1], y: R6.row, s: 0.42 * R6.figScale },
  cell: { x: R6.xs[2], y: R6.row, s: 0.5 * R6.figScale },
  cmachine: { x: R6.xs[3], y: R6.row + 0.32 * R6.figScale, s: 0.34 * R6.figScale },
  coils: { x: 2.25, y: R6.top - 0.05, s: 0.5 },
  swarm: { spacing: 0.98, s: 0.25 },
  labels: {
    grass: { x: -7.5, y: 3.35 - GRASS_DROP, w: 1.8, h: 0.45 },
    alga: { x: -5.85, y: 0.55, w: 2.5, h: 0.6 },
    proof: { x: -5.85, y: -0.08, w: 2.5, h: 0.56 },
    ribosome: { x: -2.95, y: 0.55, w: 3.3, h: 0.6 },
    rate: { x: -0.75, y: 2.6, w: 1.15, h: 0.66 },
    added: { x: -0.75, y: 2.2, w: 1.15, h: 0.36 },
    rna: { x: -3.05, y: 1.82, w: 0.95, h: 0.28 },
    protein: { x: -1.75, y: 3.42, w: 1.25, h: 0.3 },
    week: { x: -5.85, y: -2.1, w: 2.5, h: 0.5 },
    tools: { x: -3.05, y: -2.1, w: 3.7, h: 0.5 },
    gen0: { x: -2.8, y: -0.36, w: 0.5, h: 0.28 },
    gen1: { x: -1.9, y: -0.36, w: 0.5, h: 0.28 },
    gen2: { x: -1.0, y: -0.36, w: 0.5, h: 0.28 },
    gen3: { x: -0.1, y: -0.36, w: 0.5, h: 0.28 },
    machine: { x: R6.textX, y: R6.top + 0.15, w: R6.textW, h: R6.captionH },
    elements: { x: R6.textX, y: R6.top - 0.7, w: R6.textW, h: 0.5 },
    compare: { x: (R6.xs[0] + R6.xs[3]) / 2 - R6.compareW / 2, y: R7_COMPARE_Y, w: R6.compareW, h: R6.compareH },
    cBird: { x: R6.xs[0] - R6.capW / 2, y: R7_CAP_Y, w: R6.capW, h: R6.capH },
    cPlane: { x: R6.xs[1] - R6.capW / 2, y: R7_CAP_Y, w: R6.capW, h: R6.capH },
    cCell: { x: R6.xs[2] - R6.capW / 2, y: R7_CAP_Y, w: R6.capW, h: R6.capH },
    cMachine: { x: R6.xs[3] - R6.capW / 2, y: R7_CAP_Y, w: R6.capW, h: R6.capH },
    swarm: { x: -1.5, y: 3.2, w: 3.0, h: 0.55 },
    coils: { x: R6.textX, y: R6.top + 0.15, w: R6.textW, h: R6.captionH },
    reaction: { x: R6.textX, y: R6.top - 0.85, w: R6.textW, h: 0.62 },
  },
  cam: {
    grassClose: { x: -6.45, y: 0.2 - GRASS_DROP, h: 2.6 },
  },
};

/**
 * 9:16: Fig. 7 as a 2 x 2 grid under Fig. 6's column (plate units): a bird's wing beside an airliner's, a cell beside its
 * machine, the analogy under them. Four across the upright plate, its captions had 1.6 units each and printed ~7 px tall
 * at 720x1280; two across, 3.0 units each (`labelW`, `labelH`), they print about twice that (mv-small 2026-10-26).
 * `cx` the grid's centre (right of the grass blade), `dx` half the column pitch, `rowA`/`rowB` the figures' centres,
 * `labA`/`labB` the caption boxes' bottoms, `compareY` the analogy's.
 */
// sweep 7: the lower row printed through the upper row's captions (the cell's flagella and the machine's top spikes
// ran up through A BIRD'S WING / AN AIRPLANE'S WING, 138-156 s): the wings and their captions sit a little higher
// (rowA -4.1 -> -4.0, labA -5.05 -> -4.9) and the cell and its machine a little lower (rowB -5.5 -> -5.65), so each
// figure clears the caption above it and its own caption under it
// sweep 7 (window 6): the analogy is one line in a box `compareW` wide centred on the grid (it was 7.1 wide, and its width set
// Fig. 7's frame: h 14.45; now the frame is set by Fig. 6's machine above and the foot imprint below, h ~12, and the analogy
// prints the same size on screen as before), and each row's figures are larger (`scaleA` the wings, `scaleB` the cell and
// its machine; both were 0.76), each centred in the band between the captions above and under it: the C/H/O/N legend
// sits 0.1 higher (`elements` in PORT) to give the wings room
const PORT_FIG7 = { cx: 0.45, dx: 1.6, rowA: -3.82, rowB: -5.6, labA: -4.9, labB: -6.5, labelW: 3.0, labelH: 0.55, compareY: -7.35, compareW: 6.0, scaleA: 0.97, scaleB: 0.82 };
const F7 = PORT_FIG7;
/** 9:16's foot imprint (sweep 7): the title's line `hi` and drawn · printed's line `lo` as [bottom, height] fractions of the
 *  foot margin; `title` the title's width, `side` each of drawn / printed's widths, meeting `gap` apart at the middle */
const FOOT_PORT = { hi: [0.44, 0.4] as [number, number], lo: [0.1, 0.32] as [number, number], title: 5.2, side: 2.5, gap: 0.3 };

const PORT: Layout = {
  W: 9,
  H: 16,
  inset: [0.36, 0.6, 0.36, 0.6],
  // rows: algae + ribosome (y ≈ 6) · week + tools (≈ 2.9) · machine / coils (≈ 0), its label and legend under it · Fig. 7, a 2 x 2
  // grid (≈ -4.1 and -5.5) and its analogy (≈ -7); the grass up the left edge
  grass: { x: -3.62, y: -6.3, s: 1.5, rot: 0.02 },
  alga: { x: -1.5, y: 5.9, s: 0.5 },
  // Fig. 3 and Fig. 4 a little larger (sweep 7: each was ~25 % of its 9:16 close's width over a half-empty stone): the
  // ribosome 0.5 -> 0.58, its small subunit on its caption, PROTEIN OUT over the folded chain; Fig. 3 is a portrait block,
  // its rate, count and RNA IN in a column at its left and its caption narrower in bigger type (labels below), so the
  // `ribo` close (set by the block's width) is h 6.8, was 8.0: the ribosome ~40 % of the frame's width;
  // the tear-off pad 0.95 -> 1.25, standing high enough that its torn leaves fall away above its caption (at 2.9 they swept
  // down over Fig. 4. Hebdomas. every 0.4 s; WeekPad.pose's fall is 1.2 local units)
  ribosome: { x: 2.42, y: 5.72, s: 0.57 },
  week: { x: -1.6, y: 3.2, s: 1.25 },
  tools: [0.75, 1.6, 2.45, 3.3].map((x) => ({ x, y: 2.85, s: 0.23 })),
  // Fig. 6 is one narrow column (the machine, its label, the C/H/O/N legend under it) so the 9:16 camera can hold it
  // close enough to read on a phone: across the row, the legend made the framing as wide as the plate (labels ~9 px at
  // 720x1280; mv-small 2026-10-26). The machine is a little smaller (s 0.8 -> 0.7) and lower, so the close framing's top
  // edge clears the week's and the tools' labels above it (the solver keeps every other label whole or out of frame).
  // Fig. 7 is a 2 x 2 grid under it (PORT_FIG7), its figures a little smaller (x scale) and its captions twice the size.
  machine: { x: -0.6, y: -0.15, s: 0.7 },
  bird: { x: F7.cx - F7.dx, y: F7.rowA, s: 0.4 * F7.scaleA },
  plane: { x: F7.cx + F7.dx, y: F7.rowA, s: 0.35 * F7.scaleA },
  cell: { x: F7.cx - F7.dx, y: F7.rowB, s: 0.42 * F7.scaleB },
  cmachine: { x: F7.cx + F7.dx, y: F7.rowB + 0.3 * F7.scaleB, s: 0.28 * F7.scaleB },
  // Fig. 8 takes Fig. 6's place, a little higher and smaller (sweep 7, window 7: 0/-0.1/0.6), its caption and the reaction
  // in a column under it (were a 4.6-wide caption under the machine's and the reaction to the right), so the 9:16 coils
  // frame (v3 PORT_COILS) fits between Fig. 4/5's captions and Fig. 7's wings and the coils fill most of its width
  coils: { x: -0.6, y: 0.36, s: 0.45 },
  swarm: { spacing: 0.92, s: 0.24 },
  labels: {
    grass: { x: -4.05, y: 6.85, w: 1.6, h: 0.45 },
    alga: { x: -3.05, y: 4.5, w: 3.1, h: 0.6 },
    proof: { x: -3.05, y: 3.95, w: 2.8, h: 0.5 },
    // Fig. 3's portrait block (sweep 7): the caption 2.9 wide (was 3.75 at y 4.5, h 0.6), rate/added/RNA IN stacked at the
    // ribosome's left (were at its right and far left), so the block is ~2.9 wide
    ribosome: { x: 0.85, y: 4.35, w: 2.9, h: 0.75 },
    rate: { x: 0.85, y: 6.3, w: 0.9, h: 0.6 },
    added: { x: 0.85, y: 5.95, w: 0.9, h: 0.32 },
    rna: { x: 0.85, y: 5.56, w: 0.85, h: 0.28 },
    protein: { x: 1.37, y: 7.16, w: 1.3, h: 0.3 },
    // Fig. 4/5's captions sit 0.1 higher than the machine needs (sweep 7): 9:16 Fig. 7's frame (v3 FIG7_PORT_FRAME) tops out
    // between Fig. 6's machine and them
    week: { x: -3.05, y: 1.85, w: 3.1, h: 0.45 },
    tools: { x: 0.35, y: 1.85, w: 3.75, h: 0.45 },
    gen0: { x: 0.5, y: 3.4, w: 0.5, h: 0.28 },
    gen1: { x: 1.35, y: 3.4, w: 0.5, h: 0.28 },
    gen2: { x: 2.2, y: 3.4, w: 0.5, h: 0.28 },
    gen3: { x: 3.05, y: 3.4, w: 0.5, h: 0.28 },
    machine: { x: -3.0, y: -2.35, w: 4.6, h: 0.55 },
    elements: { x: -2.05, y: -3.35, w: 2.9, h: 0.95 },
    compare: { x: F7.cx - F7.compareW / 2, y: F7.compareY, w: F7.compareW, h: 0.75 },
    cBird: { x: F7.cx - F7.dx - F7.labelW / 2, y: F7.labA, w: F7.labelW, h: F7.labelH },
    cPlane: { x: F7.cx + F7.dx - F7.labelW / 2, y: F7.labA, w: F7.labelW, h: F7.labelH },
    cCell: { x: F7.cx - F7.dx - F7.labelW / 2, y: F7.labB, w: F7.labelW, h: F7.labelH },
    cMachine: { x: F7.cx + F7.dx - F7.labelW / 2, y: F7.labB, w: F7.labelW, h: F7.labelH },
    swarm: { x: -2.2, y: 6.75, w: 3.0, h: 0.55 },
    coils: { x: -1.65, y: -1.1, w: 2.1, h: 0.72 },
    reaction: { x: -1.65, y: -1.86, w: 2.1, h: 0.72 },
  },
  cam: {
    grassClose: { x: -3.45, y: -0.5, h: 4.0 },
  },
};

/** canvas px per plate unit for labels */
const PPU = 420;

const SERIF = 'Fraunces';
const INK_ON_GROUND = '#EFE4C8';
const INK_SOFT = '#D9C29A';
const INK_ON_PAPER = '#3A2A1C';

interface Label {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  box: FitBox;
  /** the printed ink's own extent (plate units): what a camera framing must not cut (dynamic labels: the whole box) */
  ink: FitBox;
  last?: string;
  print(v: number): void;
}

/** the extent of the drawn pixels of a label canvas, in plate units (null if blank) */
function inkBox(canvas: HTMLCanvasElement, box: FitBox): FitBox | null {
  const W = canvas.width;
  const H = canvas.height;
  const d = canvas.getContext('2d')!.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (d[(y * W + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const sx = box.w / W;
  const sy = box.h / H;
  return { x: box.x + (x0 - 2) * sx, y: box.y + (H - y1 - 3) * sy, w: (x1 - x0 + 5) * sx, h: (y1 - y0 + 5) * sy };
}

function canvasFor(box: FitBox) {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(box.w * PPU));
  c.height = Math.max(8, Math.round(box.h * PPU));
  return c;
}

function texOf(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** a figure label: "Fig. n." upright, the Latin name italic, the plain English in small spaced caps under it */
function drawFigLabel(c: CanvasRenderingContext2D, W: number, H: number, id: string, f: { n: string; latin: string; en: string }, o: { align?: 'left' | 'center' | 'right'; en?: number } = {}) {
  const align = o.align ?? 'center';
  const topH = f.en ? H * (1 - (o.en ?? 0.5)) : H;
  // number and Latin on one line: fit the pair as one run to get the size, then draw them in two styles
  const nW = W * 0.24;
  const r1 = fitText(c, f.n, { x: 0, y: 0, w: nW, h: topH }, { id: `${id}/n`, family: SERIF, weight: 560, maxSize: topH * 0.78, minSize: 8, align: 'right', valign: 'middle', maxLines: 1, padding: topH * 0.06 });
  const r2 = fitText(c, f.latin, { x: nW, y: 0, w: W - nW, h: topH }, { id: `${id}/latin`, family: SERIF, weight: 460, italic: true, maxSize: Math.min(r1.size * 1.08, topH * 0.8), minSize: 8, align: 'left', valign: 'middle', maxLines: 1, padding: topH * 0.06 });
  // centre the pair as a unit
  const used = r1.lines[0] && r2.lines[0] ? r2.lines[0].x + r2.lines[0].w - r1.lines[0].x : W;
  const shift = align === 'center' ? (W - used) / 2 - r1.lines[0].x : align === 'left' ? -r1.lines[0].x + 2 : W - used - r1.lines[0].x - 2;
  c.save();
  c.translate(shift, 0);
  c.fillStyle = INK_ON_GROUND;
  drawFitted(c, r1);
  c.fillStyle = INK_ON_GROUND;
  drawFitted(c, r2);
  c.restore();
  if (f.en) {
    c.fillStyle = INK_SOFT;
    const r3 = fitText(c, f.en, { x: 0, y: topH, w: W, h: H - topH }, { id: `${id}/en`, family: SERIF, weight: 560, maxSize: (H - topH) * 0.7, minSize: 8, upper: true, tracking: 0.08, align, valign: 'top', maxLines: 2, padding: (H - topH) * 0.05 });
    drawFitted(c, r3);
  }
}

function drawLine(c: CanvasRenderingContext2D, W: number, H: number, id: string, text: string, o: { italic?: boolean; caps?: boolean; color?: string; weight?: number; align?: 'left' | 'center' | 'right'; maxLines?: number; size?: number } = {}) {
  c.fillStyle = o.color ?? INK_ON_GROUND;
  const r = fitText(c, text, { x: 0, y: 0, w: W, h: H }, { id, family: SERIF, weight: o.weight ?? (o.caps ? 560 : 460), italic: o.italic, maxSize: o.size ?? H * 0.8, minSize: 8, upper: o.caps, tracking: o.caps ? 0.07 : 0, align: o.align ?? 'center', valign: 'middle', maxLines: o.maxLines ?? 1, padding: H * 0.06 });
  drawFitted(c, r);
  return r;
}

export class Plate {
  group = new THREE.Group();
  L: Layout;
  sheet: THREE.Mesh;
  sheetMat: THREE.ShaderMaterial;
  labels = new Map<LabelKey | string, Label>();
  portrait: boolean;
  constructor(portrait: boolean) {
    this.portrait = portrait;
    this.L = portrait ? PORT : LAND;
    const L = this.L;
    // the reading lamp over this sheet (v3-litho PLATE_LAMP): every mark on the plate takes its light
    setLamp(L.W, L.H);
    this.sheetMat = plateMaterial(L.W, L.H, L.inset);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(L.W, L.H), this.sheetMat);
    this.group.add(this.sheet);
    if (PLATE_BENCH.on) {
      // the bench under the sheet (PLATE_BENCH): far wider than any frame of the plate
      const bench = new THREE.Mesh(new THREE.PlaneGeometry(L.W * 9, L.H * 9), benchMaterial(L.W, L.H));
      bench.position.z = -0.03;
      bench.frustumCulled = false;
      this.group.add(bench);
    }
    this.furniture();
    this.figureLabels();
  }

  private addLabel(key: string, box: FitBox, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, z = 0.004) {
    const canvas = canvasFor(box);
    const c = canvas.getContext('2d')!;
    draw(c, canvas.width, canvas.height);
    const tex = texOf(canvas);
    const mat = labelMaterial(tex, this.labels.size * 1.7 + 3);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(box.w, box.h), mat);
    mesh.position.set(box.x + box.w / 2, box.y + box.h / 2, z);
    mesh.renderOrder = 5;
    this.group.add(mesh);
    const lab: Label = {
      mesh,
      mat,
      canvas,
      tex,
      box,
      ink: inkBox(canvas, box) ?? box,
      print(v: number) {
        mat.uniforms.uPrint.value = v;
        mesh.visible = v > 0.001;
      },
    };
    this.labels.set(key, lab);
    return lab;
  }

  label(key: LabelKey | string) {
    return this.labels.get(key)!;
  }

  /** the margins' printed lines (on the cream paper, in sepia) */
  private furniture() {
    const L = this.L;
    const top = L.H / 2 - L.inset[3];
    const bot = -L.H / 2;
    const mH = L.inset[3] * 0.62;
    const left = -L.W / 2 + L.inset[0];
    const wide = L.W - L.inset[0] - L.inset[2];
    const p = (key: string, box: FitBox, text: string, o: Parameters<typeof drawLine>[5]) => this.addLabel(key, box, (c, W, H) => drawLine(c, W, H, `world/v3/plate/${key}`, text, { color: INK_ON_PAPER, ...o }));
    const ty = top + (L.inset[3] - mH) * 0.5;
    p('book', { x: left, y: ty, w: wide * 0.5, h: mH }, C_PLATE.book, { caps: true, align: 'left', weight: 600 });
    p('plate', { x: left + wide * 0.5, y: ty, w: wide * 0.5, h: mH }, C_PLATE.plate, { caps: true, align: 'right', weight: 600 });
    const bH = L.inset[1] * 0.56;
    const by = bot + (L.inset[1] - bH) * 0.5;
    const side = wide * (L.W > L.H ? 0.27 : 0.3);
    // 16:9: one line across the foot (drawn · title · printed). 9:16 (sweep 7): two short lines at the foot's middle, the
    // title over drawn · printed (FOOT_PORT), so a frame on Fig. 7 a little wider than its grid holds the whole imprint;
    // across the foot it was 8.2 wide, and any frame at the sheet's foot had to be ~17 tall to hold it
    let tBox: FitBox = { x: left + side, y: by, w: wide - side * 2, h: bH };
    if (L.W > L.H) {
      p('drawn', { x: left, y: by, w: side, h: bH * 0.8 }, C_PLATE.drawn, { italic: true, align: 'left' });
      p('printed', { x: left + wide - side, y: by, w: side, h: bH * 0.8 }, C_PLATE.printed, { italic: true, align: 'right' });
    } else {
      const F = FOOT_PORT;
      const lo = { y: bot + L.inset[1] * F.lo[0], h: L.inset[1] * F.lo[1] };
      p('drawn', { x: -F.gap / 2 - F.side, y: lo.y, w: F.side, h: lo.h }, C_PLATE.drawn, { italic: true, align: 'right' });
      p('printed', { x: F.gap / 2, y: lo.y, w: F.side, h: lo.h }, C_PLATE.printed, { italic: true, align: 'left' });
      tBox = { x: -F.title / 2, y: bot + L.inset[1] * F.hi[0], w: F.title, h: L.inset[1] * F.hi[1] };
    }
    // the title: Latin italic, an em dash, the English in caps
    this.addLabel('title', tBox, (c, W, H) => {
      c.fillStyle = INK_ON_PAPER;
      const a = fitText(c, C_PLATE.title, { x: 0, y: 0, w: W * 0.48, h: H }, { id: 'world/v3/plate/title', family: SERIF, weight: 520, italic: true, maxSize: H * 0.85, minSize: 8, align: 'right', valign: 'middle', maxLines: 1, padding: H * 0.05 });
      drawFitted(c, a);
      const b = fitText(c, `— ${C_PLATE.titleEn}`, { x: W * 0.5, y: 0, w: W * 0.5, h: H }, { id: 'world/v3/plate/titleEn', family: SERIF, weight: 600, maxSize: a.size * 0.82, minSize: 8, upper: true, tracking: 0.08, align: 'left', valign: 'middle', maxLines: 1, padding: H * 0.05 });
      drawFitted(c, b);
    });
  }

  private figureLabels() {
    const L = this.L;
    const B = L.labels;
    const fig = (key: LabelKey, f: { n: string; latin: string; en: string }, align?: 'left' | 'center' | 'right') => {
      // FIG45: Fig. 4 and Fig. 5's boxes grow by FIG45.grow ([down, up]; upward only, see above) and give their plain English more of the box
      const big = FIG45.on && (key === 'week' || key === 'tools');
      const g = big ? FIG45.grow[this.L === PORT ? 'p' : 'l'][key as 'week' | 'tools'] : [0, 0];
      const b = big ? { ...B[key], y: B[key].y - g[0], h: B[key].h + g[0] + g[1] } : B[key];
      this.addLabel(key, b, (c, W, H) => drawFigLabel(c, W, H, `world/v3/fig/${key}`, f, { align, en: big ? FIG45.en : undefined }));
    };
    fig('grass', C_FIGS.grass, 'left');
    fig('alga', C_FIGS.alga);
    fig('ribosome', C_FIGS.ribosome);
    fig('week', C_FIGS.week);
    fig('tools', C_FIGS.tools);
    fig('machine', C_FIGS.machine);
    fig('coils', C_FIGS.coils);
    // Fig. 7: its number + Latin on top, the analogy itself big under it (the point of the figure)
    this.addLabel('compare', B.compare, (c, W, H) => {
      const topH = H * 0.36;
      c.fillStyle = INK_ON_GROUND;
      const r = fitText(c, `${C_FIGS.compare.n} ${C_FIGS.compare.latin}`, { x: 0, y: 0, w: W, h: topH }, { id: 'world/v3/fig/compare/n', family: SERIF, weight: 480, italic: true, maxSize: topH * 0.8, minSize: 8, align: 'center', valign: 'middle', maxLines: 1, padding: topH * 0.05 });
      drawFitted(c, r);
      c.fillStyle = '#F4E7C2';
      const r2 = fitText(c, C_FIGS.compare.en, { x: 0, y: topH, w: W, h: H - topH }, { id: 'world/v3/fig/compare/en', family: SERIF, weight: 640, maxSize: (H - topH) * 0.6, minSize: 8, upper: true, tracking: 0.06, align: 'center', valign: 'middle', maxLines: 2, padding: (H - topH) * 0.04 });
      drawFitted(c, r2);
    });
    const two = (key: LabelKey, pair: string[]) =>
      this.addLabel(key, B[key], (c, W, H) => {
        c.fillStyle = INK_ON_GROUND;
        const a = fitText(c, pair[0], { x: 0, y: 0, w: W, h: H * 0.5 }, { id: `world/v3/fig/${key}/la`, family: SERIF, weight: 460, italic: true, maxSize: H * 0.42, minSize: 8, align: 'center', valign: 'middle', maxLines: 1, padding: H * 0.03 });
        drawFitted(c, a);
        c.fillStyle = INK_SOFT;
        const b = fitText(c, pair[1], { x: 0, y: H * 0.5, w: W, h: H * 0.5 }, { id: `world/v3/fig/${key}/en`, family: SERIF, weight: 600, maxSize: H * 0.34, minSize: 8, upper: true, tracking: 0.07, align: 'center', valign: 'middle', maxLines: 1, padding: H * 0.03 });
        drawFitted(c, b);
      });
    two('cBird', C_V3.compare.bird);
    two('cPlane', C_V3.compare.plane);
    two('cCell', C_V3.compare.cell);
    two('cMachine', C_V3.compare.machine);
    const line = (key: LabelKey, text: string, o: Parameters<typeof drawLine>[5] = {}) => this.addLabel(key, B[key], (c, W, H) => drawLine(c, W, H, `world/v3/${key}`, text, o));
    line('proof', C_V3.proof, { caps: true, maxLines: 2, color: '#F4E7C2', weight: 620 });
    line('rate', C_V3.rate, { caps: true, color: '#F4E7C2', weight: 620, maxLines: 2 });
    line('rna', `${C_V3.rna} →`, { caps: true, color: INK_SOFT });
    line('protein', `↑ ${C_V3.protein}`, { caps: true, color: INK_SOFT });
    C_V3.gen.forEach((g, i) => line(`gen${i}` as LabelKey, g, { color: INK_SOFT, weight: 600 }));
    // the atoms' legend: four printed swatches with their letters, then the note
    this.addLabel('elements', B.elements, (c, W, H) => {
      const sw = Math.min(H * 0.5, W * 0.11);
      const cols = [LITHO.ice, LITHO.paper, LITHO.vermilion, LITHO.blue];
      C_V3.elements.forEach((e, i) => {
        const x = (W / 4) * i + W / 8;
        c.fillStyle = cols[i];
        c.beginPath();
        c.arc(x - sw * 0.9, sw * 0.55, sw * 0.32, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = INK_ON_GROUND;
        const r = fitText(c, e.sym, { x: x - sw * 0.5, y: 0, w: sw * 1.2, h: sw * 1.1 }, { id: `world/v3/elements/${e.sym}`, family: SERIF, weight: 640, maxSize: sw * 0.95, minSize: 8, align: 'left', valign: 'middle', maxLines: 1, padding: 1 });
        drawFitted(c, r);
      });
      c.fillStyle = INK_SOFT;
      const r = fitText(c, C_V3.elementsNote, { x: 0, y: sw * 1.15, w: W, h: H - sw * 1.15 }, { id: 'world/v3/elements/note', family: SERIF, weight: 600, maxSize: sw * 0.62, minSize: 8, upper: true, tracking: 0.06, align: 'center', valign: 'middle', maxLines: 2, padding: 2 });
      drawFitted(c, r);
    });
    // the reaction, with real superscripts, and its note
    this.addLabel('reaction', B.reaction, (c, W, H) => {
      const size = H * 0.42;
      const parts = C_V3.reaction;
      const fam = (sz: number, it = false) => `${it ? 'italic ' : ''}500 ${sz}px ${SERIF}`;
      let w = 0;
      for (const p of parts) {
        c.font = p.sup ? fam(size * 0.6) : fam(size);
        w += c.measureText(p.sup ?? p.t ?? '').width;
      }
      const scale = Math.min(1, (W * 0.92) / w);
      let x = (W - w * scale) / 2;
      const base = H * 0.44;
      c.fillStyle = '#F4E7C2';
      for (const p of parts) {
        c.font = p.sup ? fam(size * 0.6 * scale) : fam(size * scale);
        const s = p.sup ?? p.t ?? '';
        c.fillText(s, x, p.sup ? base - size * 0.42 * scale : base);
        x += c.measureText(s).width;
      }
      c.fillStyle = INK_SOFT;
      const r = fitText(c, C_V3.reactionNote, { x: 0, y: H * 0.56, w: W, h: H * 0.44 }, { id: 'world/v3/reaction/note', family: SERIF, weight: 600, maxSize: Math.min(H * 0.3, W * 0.05), minSize: 8, upper: true, tracking: 0.06, align: 'center', valign: 'middle', maxLines: 2, padding: 2 });
      drawFitted(c, r);
    });
    // dynamic labels (redrawn in prepare)
    this.addLabel('added', B.added, () => {});
    this.addLabel('swarm', B.swarm, () => {}, 0.6);
  }

  /** redraw a changing label (call from prepare(); only redraws when the text changes) */
  setDynamic(key: 'added' | 'swarm', text: string, sub?: string) {
    const lab = this.labels.get(key)!;
    const k = text + '|' + (sub ?? '');
    if (lab.last === k) return;
    lab.last = k;
    const c = lab.canvas.getContext('2d')!;
    const W = lab.canvas.width;
    const H = lab.canvas.height;
    c.clearRect(0, 0, W, H);
    if (key === 'swarm') {
      // a specimen tag pasted on the plate: cream card, a sepia rule, the count
      c.fillStyle = '#EFE3C4';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = INK_ON_PAPER;
      c.lineWidth = Math.max(2, H * 0.03);
      c.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
      c.fillStyle = INK_ON_PAPER;
      const r = fitText(c, text, { x: H * 0.12, y: H * 0.08, w: W * 0.38, h: H * 0.84 }, { id: 'world/v3/swarm/h', family: SERIF, weight: 640, maxSize: H * 0.5, minSize: 8, upper: true, tracking: 0.05, align: 'left', valign: 'middle', maxLines: 1, padding: 2 });
      drawFitted(c, r);
      if (sub) {
        const r2 = fitText(c, sub, { x: W * 0.4, y: H * 0.08, w: W * 0.58, h: H * 0.84 }, { id: 'world/v3/swarm/n', family: SERIF, weight: 520, italic: true, maxSize: H * 0.48, minSize: 8, align: 'right', valign: 'middle', maxLines: 1, padding: 2 });
        drawFitted(c, r2);
      }
    } else {
      drawLine(c, W, H, `world/v3/${key}`, text, { caps: true, color: INK_SOFT, weight: 600, size: H * 0.58 });
    }
    lab.tex.needsUpdate = true;
  }
}

/**
 * Fig. 4 · the week: a tear-off pad of seven printed leaves (DAY 1 … DAY 7), each torn off in turn.
 *   const pad = new WeekPad(); group.add(pad.group); pad.pose(t, tears[]) with tears[k] = the time leaf k goes
 */
export class WeekPad {
  group = new THREE.Group();
  leaves: { pivot: THREE.Group; mat: THREE.ShaderMaterial }[] = [];
  mats: THREE.ShaderMaterial[] = [];
  static W = 1.0;
  static H = 0.78;
  constructor() {
    const W = WeekPad.W;
    const H = WeekPad.H;
    // the card the leaves are bound to (shows once the last leaf is gone)
    for (let k = 7; k >= 0; k--) {
      const canvas = canvasFor({ x: 0, y: 0, w: W, h: H });
      const c = canvas.getContext('2d')!;
      const cw = canvas.width;
      const ch = canvas.height;
      c.fillStyle = k === 7 ? '#E2D3B2' : '#F1E6CB';
      c.fillRect(0, 0, cw, ch);
      // the binding band and its two holes
      c.fillStyle = '#B5583F';
      c.fillRect(0, 0, cw, ch * 0.2);
      c.fillStyle = '#15171D';
      for (const x of [0.3, 0.7]) {
        c.beginPath();
        c.arc(cw * x, ch * 0.1, ch * 0.045, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = INK_ON_PAPER;
      c.lineWidth = ch * 0.012;
      c.strokeRect(ch * 0.03, ch * 0.03, cw - ch * 0.06, ch - ch * 0.06);
      if (k < 7) {
        c.fillStyle = INK_ON_PAPER;
        const r = fitText(c, C_V3.day(k + 1), { x: cw * 0.06, y: ch * 0.24, w: cw * 0.88, h: ch * 0.7 }, { id: `world/v3/week/${k}`, family: SERIF, weight: 640, maxSize: ch * 0.5, minSize: 8, upper: true, tracking: 0.04, align: 'center', valign: 'middle', maxLines: 1, padding: 2 });
        drawFitted(c, r);
      } else {
        // the card under the last leaf: the week is over (it was a blank calendar for the rest of the plate)
        c.fillStyle = INK_ON_PAPER;
        drawFitted(c, fitText(c, C_V3.dayDone, { x: cw * 0.08, y: ch * 0.26, w: cw * 0.84, h: ch * 0.66 }, { id: 'world/v3/week/done', family: SERIF, weight: 640, maxSize: ch * 0.3, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 2, padding: 2 }));
      }
      const mat = labelMaterial(texOf(canvas), 50 + k);
      mat.depthWrite = true;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, -H / 2, 0), mat);
      const pivot = new THREE.Group();
      pivot.add(mesh);
      pivot.position.set(0, H / 2, 0.01 + (7 - k) * 0.004);
      mesh.renderOrder = 6 + (7 - k);
      this.group.add(pivot);
      if (k < 7) this.leaves[k] = { pivot, mat };
      this.mats.push(mat);
    }
  }
  /** tears[k]: when leaf k is torn off (it flips up off its binding and falls away) */
  pose(t: number, tears: number[]) {
    this.leaves.forEach((l, k) => {
      const u = Math.min(1, Math.max(0, (t - tears[k]) / 0.42));
      const e = u * u;
      l.pivot.rotation.x = -e * 1.9;
      l.pivot.rotation.z = (k % 2 ? 1 : -1) * e * 0.5;
      l.pivot.position.x = (k % 2 ? 1 : -1) * e * 0.6;
      l.pivot.position.y = WeekPad.H / 2 - e * 1.2;
      l.mat.uniforms.uAlpha.value = 1 - Math.min(1, Math.max(0, (u - 0.45) / 0.55));
      l.pivot.visible = u < 1;
    });
  }
  print(v: number) {
    for (const m of this.mats) m.uniforms.uPrint.value = v;
    this.group.visible = v > 0.001;
  }
}
