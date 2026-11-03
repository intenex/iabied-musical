import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, setType, dropCap, gouge, rectPts, washPath, type P } from '../../../heroes/gd-print.ts';
import { GdDeath, GdProcession } from '../../../heroes/gd-death.ts';
import { GdDial, GdProtons } from '../../../heroes/gd-crucible.ts';
import type { WalkerSpec } from '../../../heroes/gd-b-woodcut.ts';
import { deathTimes, downbeats, type DeathTimes } from './b-time.ts';
import type { SectionCtx } from '../../../song.ts';
import type { Shot } from './b-cam.ts';
import { GD } from '../palette.ts';
import { DEATH1, DEATH2 } from '../copy.ts';

/**
 * THE DANCE OF DEATH spread (builder B; death1, and death2's night version). The right page is a WOODCUT (relief
 * print: no plate mark, a heavy ruled border, bold black cuts): a sky of cut lines, the King's capital on its
 * hill, a road down to the meadow, and in the foreground a slot along the ground where the racers walk, one
 * place at a time, to an open grave under a signpost TO THE KING'S PRIZE. Death stands on the dug earth beyond
 * it, crowned with the victor's laurel, beckoning with his hourglass. The left page carries the chapter's head,
 * a few lines of the parable, and the brother's own notebook on a flap (RECIPES FOR GOLD) whose leaves are empty.
 *
 *   const d = await buildDance(book, 'dance', { walkers, night? })   in setup(); d.death, d.proc, d.flap, d.right, d.left
 *   WOOD (page cm): the plate's box, the slot's y (GY), the grave's x (GX0…GX1), Death's feet, the notebook
 * Words: copy.ts › DEATH1 (SETUP). Drawn with gd-print's woodcut tools (o.woodcut, gouge).
 */

// ---------------------------------------------------------------- layout (right page cm)
export const WOOD = {
  x0: -8.9,
  x1: 8.9,
  y0: -12.2,
  y1: 10.6,
  /** the slot the racers walk in (their feet), and the grave on it */
  GY: -6.2,
  GX0: 3.2,
  GX1: 6.8,
  /** Death on the dug earth beyond the grave (his feet) */
  death: [6.9, -5.0] as P,
  /** the signpost (its post at the grave's near edge; its board high over the walkers' heads, pointing in) */
  post: 2.95,
  /** the grave's pit bottom (the walkers are cut away below it) */
  pit: -10.6,
  /** the procession's place spacing (cm) */
  spacing: 2.75,
};
/** the brother's notebook on the left page (centre, size); its cover opens to the left */
export const NOTEBOOK = { x: 3.0, y: -0.6, w: 8.2, h: 10.4 };

const K = INKC.black;
const B = (pts: P[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};
/** paint paper back over the ink (a woodcutter clearing a region) */
function clear(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, pts));
  c.restore();
}
function solid(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.fillStyle = K;
  c.fill(pathCm(S, pts));
  c.restore();
}
const line = (c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number, seed = 0) => burin(c, S, dense(pts), w, { taper: 0.08, jitter: w * 0.3, seed });
function dense(pts: P[], n = 18): P[] {
  if (pts.length >= n) return pts;
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const m = Math.ceil(n / (pts.length - 1));
    for (let k = 0; k < m; k++) {
      const u = k / m;
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the woodcut plate (right page ink) */
export function drawDanceWoodcut(c: CanvasRenderingContext2D, S: Scale, o: { night?: boolean } = {}) {
  const W = WOOD;
  c.lineCap = c.lineJoin = 'round';
  const inner: P[] = rectPts(W.x0 + 0.3, W.y0 + 0.3, W.x1 - 0.3, W.y1 - 0.3);
  c.save();
  c.clip(pathCm(S, inner));
  // ---- the sky: horizontal cuts, closer and heavier toward the top (by night: solid black, stars cut out)
  const skyB = { x0: W.x0, y0: 0.6, x1: W.x1, y1: W.y1 };
  const sky = rectPts(skyB.x0, skyB.y0, skyB.x1, skyB.y1);
  if (o.night) {
    solid(c, S, sky);
    for (let i = 0; i < 70; i++) {
      const x = W.x0 + hash(i * 3.1) * (W.x1 - W.x0), y = 3 + hash(i * 7.7) * 7.4;
      const r = 0.03 + 0.07 * hash(i * 1.3);
      clear(c, S, ellipsePts(x, y, r, r, 8));
      if (r > 0.08) for (let k = 0; k < 4; k++) gouge(c, S, [[x, y], [x + Math.cos(k * 1.57) * r * 2.6, y + Math.sin(k * 1.57) * r * 2.6]], 0.025, i + k);
    }
    // a thin moon
    clear(c, S, ellipsePts(-5.6, 8.4, 0.9, 0.9, 32));
    solid(c, S, ellipsePts(-5.25, 8.6, 0.85, 0.85, 32));
  } else {
    hatch(c, S, pathCm(S, sky), { box: skyB, gap: 0.2, angle: 0, tone: (x, y) => 0.12 + 0.55 * Math.pow(Math.max(0, (y - 0.6) / 9.8), 1.3), cross: 2, woodcut: true, seed: 3 });
    // clouds: cut white, scalloped edges
    for (const [cx, cy, s] of [[-4.6, 7.6, 1.0], [3.6, 8.7, 0.8], [6.8, 6.2, 0.55]] as [number, number, number][]) {
      const lobes: P[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const r = 1 + 0.18 * Math.abs(Math.sin(a * 3.5));
        lobes.push([cx + Math.cos(a) * 2.4 * s * r, cy + Math.sin(a) * 0.75 * s * r]);
      }
      clear(c, S, lobes);
      outline(c, S, lobes, 0.07, { woodcut: true, seed: 5 });
      for (let k = 0; k < 3; k++) line(c, S, smooth([[cx - 1.6 * s, cy - 0.3 * s + k * 0.18], [cx, cy - 0.45 * s + k * 0.18], [cx + 1.5 * s, cy - 0.32 * s + k * 0.18]], false, 6), 0.035, 9 + k);
    }
    // ravens
    for (const [bx, by, s] of [[-1.6, 6.4, 0.5], [-0.6, 7.1, 0.4], [0.4, 6.6, 0.45], [-2.6, 7.6, 0.35]] as [number, number, number][]) {
      line(c, S, smooth([[bx - s, by + 0.15 * s], [bx - s * 0.45, by + 0.35 * s], [bx, by], [bx + s * 0.45, by + 0.35 * s], [bx + s, by + 0.15 * s]], false, 6), 0.07 * (s + 0.3), 20);
    }
  }
  // ---- the far hills, the capital on its hill
  const hill1: P[] = smooth([[W.x0 - 1, 2.6], [-6.2, 3.5], [-3.4, 2.5], [-0.4, 2.9], [3.0, 4.4], [5.6, 4.7], [8.0, 4.2], [W.x1 + 1, 3.8]], false, 8);
  const hill1Fill: P[] = [...hill1, [W.x1 + 1, -0.2], [W.x0 - 1, -0.2]];
  clear(c, S, hill1Fill);
  hatch(c, S, pathCm(S, hill1Fill), { box: B(hill1Fill), gap: 0.16, angle: 0.12, tone: (x, y) => (o.night ? 0.62 : 0.32) + 0.25 * Math.max(0, (x - 2) / 7), cross: 2, woodcut: true, seed: 31 });
  line(c, S, hill1, 0.09, 32);
  // the capital: walls with merlons, three towers with cone roofs, the keep with the King's banner
  const cityX0 = 3.3, cityX1 = 8.1, wallY = 4.6;
  const wall: P[] = rectPts(cityX0, wallY - 0.1, cityX1, wallY + 0.85);
  clear(c, S, wall);
  hatch(c, S, pathCm(S, wall), { box: B(wall), gap: 0.13, angle: 1.57, tone: (x) => 0.2 + 0.5 * ((x - cityX0) / (cityX1 - cityX0)), cross: 2, woodcut: true, seed: 33 });
  outline(c, S, wall, 0.07, { woodcut: true });
  for (let i = 0; i < 10; i++) solid(c, S, rectPts(cityX0 + i * 0.5, wallY + 0.85, cityX0 + i * 0.5 + 0.26, wallY + 1.08));
  solid(c, S, smooth([[5.3, wallY - 0.1], [5.3, wallY + 0.5], [5.55, wallY + 0.68], [5.8, wallY + 0.5], [5.8, wallY - 0.1]], true, 4));
  for (const [tx, h, w] of [[3.8, 2.0, 0.75], [5.55, 3.0, 0.95], [7.4, 1.8, 0.7]] as [number, number, number][]) {
    const tw: P[] = rectPts(tx - w / 2, wallY, tx + w / 2, wallY + h);
    clear(c, S, tw);
    hatch(c, S, pathCm(S, tw), { box: B(tw), gap: 0.12, angle: 1.57, tone: (x) => (x > tx ? 0.75 : 0.15), cross: 2, woodcut: true, seed: 34 });
    outline(c, S, tw, 0.07, { woodcut: true });
    const roof: P[] = [[tx - w / 2 - 0.12, wallY + h], [tx, wallY + h + w * 1.3], [tx + w / 2 + 0.12, wallY + h]];
    clear(c, S, roof);
    hatch(c, S, pathCm(S, roof), { box: B(roof), gap: 0.11, angle: 0.9, tone: () => 0.7, cross: 2, woodcut: true, seed: 35 });
    outline(c, S, roof, 0.06, { woodcut: true });
    for (let k = 0; k < 2; k++) solid(c, S, rectPts(tx - 0.08, wallY + h * (0.45 + k * 0.28), tx + 0.08, wallY + h * (0.45 + k * 0.28) + 0.25));
  }
  // the King's banner on the keep
  const fy = wallY + 3.0 + 0.95 * 1.3;
  line(c, S, [[5.55, fy - 0.1], [5.55, fy + 1.2]], 0.05, 36);
  const flag: P[] = smooth([[5.58, fy + 1.15], [6.4, fy + 1.05], [7.3, fy + 1.12], [6.7, fy + 0.85], [7.2, fy + 0.6], [6.3, fy + 0.68], [5.58, fy + 0.62]], true, 4);
  clear(c, S, flag);
  outline(c, S, flag, 0.05, { woodcut: true });
  // ---- the near hills and the road coming down from them
  const hill2: P[] = smooth([[W.x0 - 1, 0.8], [-6.0, 2.0], [-3.0, 1.0], [0.5, 1.3], [2.8, 0.7], [W.x1 + 1, 1.2]], false, 8);
  const hill2Fill: P[] = [...hill2, [W.x1 + 1, W.GY], [W.x0 - 1, W.GY]];
  clear(c, S, hill2Fill);
  line(c, S, hill2, 0.08, 40);
  // the meadow: tufts and a few stones, thicker toward the front
  for (let i = 0; i < 46; i++) {
    const x = W.x0 + 0.4 + hash(i * 1.7) * (W.x1 - W.x0 - 0.8);
    const y = W.GY + 0.3 + hash(i * 3.9) * 6.0;
    if (y > 1.0 + (x > 2.8 ? -0.3 : 0.6)) continue;
    const s = 0.12 + 0.18 * (1 - (y - W.GY) / 7);
    for (let k = -1; k <= 1; k++) line(c, S, [[x + k * s * 0.4, y], [x + k * s * 0.8, y + s * (1.4 - Math.abs(k) * 0.3)]], 0.035, i + k);
  }
  // the road: from the hills on the left down into the slot
  line(c, S, smooth([[-7.3, 1.5], [-6.4, 0.2], [-6.8, -2.4], [-8.2, -4.4], [W.x0 - 0.4, -5.1]], false, 8), 0.07, 41);
  line(c, S, smooth([[-6.5, 1.6], [-5.0, -0.2], [-4.9, -2.8], [-5.4, -4.9], [-6.0, W.GY + 0.05]], false, 8), 0.07, 42);
  // ---- the dug earth beyond the grave (a mound of clods), the spade stuck in it
  const mound: P[] = smooth([[W.GX1 - 0.4, W.GY], [W.GX1 + 0.2, W.GY + 1.1], [7.4, W.GY + 1.55], [8.4, W.GY + 1.3], [W.x1 + 0.5, W.GY + 0.6], [W.x1 + 0.5, W.GY]], true, 6);
  clear(c, S, mound);
  hatch(c, S, pathCm(S, mound), { box: B(mound), gap: 0.13, angle: 0.4, tone: (x) => 0.35 + 0.35 * Math.max(0, (x - 7) / 2), cross: 0.55, woodcut: true, seed: 50 });
  outline(c, S, mound, 0.08, { woodcut: true, seed: 51 });
  for (let i = 0; i < 9; i++) {
    const x = W.GX1 + 0.3 + hash(i * 5.3) * 2.0, y = W.GY + 0.3 + hash(i * 2.9) * 0.9;
    const cl = ellipsePts(x, y, 0.16 + 0.1 * hash(i), 0.11, 10, hash(i * 9));
    clear(c, S, cl);
    outline(c, S, cl, 0.04, { woodcut: true });
  }
  line(c, S, [[8.05, W.GY + 1.2], [8.45, W.GY + 4.4]], 0.11, 52);
  line(c, S, [[8.2, W.GY + 4.4], [8.75, W.GY + 4.3]], 0.1, 53);
  const blade: P[] = [[7.75, W.GY + 1.4], [8.35, W.GY + 1.32], [8.2, W.GY + 0.45], [7.95, W.GY + 0.35], [7.8, W.GY + 0.45]];
  clear(c, S, blade);
  outline(c, S, blade, 0.05, { woodcut: true });
  // ---- the signpost at the grave's edge: a tall post, its board high over the walkers' heads, an arrow pointing in
  const px = W.post;
  line(c, S, [[px, W.GY], [px + 0.04, W.GY + 6.9]], 0.17, 60);
  const by0 = W.GY + 5.8, by1 = W.GY + 6.75;
  const board: P[] = [[px - 3.9, by0], [px + 0.05, by0], [px + 0.75, (by0 + by1) / 2], [px + 0.05, by1], [px - 3.9, by1]];
  clear(c, S, board);
  outline(c, S, board, 0.08, { woodcut: true, seed: 61 });
  for (let k = 0; k < 2; k++) line(c, S, [[px - 3.75, by0 + 0.1 + k * 0.75], [px - 0.1, by0 + 0.1 + k * 0.75]], 0.025, 62 + k);
  setType(c, S, DEATH1.sign, { x: px - 3.75, y: by1 - 0.13, w: 3.95, h: by1 - by0 - 0.26 }, { id: 'gold/death/sign', caps: true, weight: 800, tracking: 0.05, size: 0.42, lines: 1 });
  // ---- the foreground earth (below the slot): heavy horizontal cuts, stones and roots; the grave's pit cut black
  const earth: P[] = [[W.x0 - 1, W.GY], [W.x1 + 1, W.GY], [W.x1 + 1, W.y0 - 1], [W.x0 - 1, W.y0 - 1]];
  clear(c, S, earth);
  hatch(c, S, pathCm(S, earth), { box: { x0: W.x0, y0: W.y0, x1: W.x1, y1: W.GY }, gap: 0.2, angle: 0.03, tone: (x, y) => 0.38 + 0.4 * Math.min(1, (W.GY - y) / 6), cross: 2, woodcut: true, seed: 66 });
  for (let i = 0; i < 9; i++) {
    const x = W.x0 + 0.8 + hash(i * 2.3 + 1) * (W.x1 - W.x0 - 1.6);
    const y = W.GY - 1.0 - hash(i * 4.1) * 4.4;
    const r = 0.3 + 0.32 * hash(i * 7.3);
    const st: P[] = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + hash(i + k) * 0.5;
      const rr = r * (0.75 + 0.35 * hash(i * 3 + k));
      st.push([x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr * 0.7]);
    }
    clear(c, S, st);
    hatch(c, S, pathCm(S, st), { box: B(st), gap: 0.1, angle: 0.5, tone: (xx) => (xx > x ? 0.7 : 0.15), cross: 2, woodcut: true, seed: i });
    outline(c, S, st, 0.07, { woodcut: true, seed: i });
  }
  // grass along the lip
  for (let i = 0; i < 40; i++) {
    const x = W.x0 + 0.3 + (i / 40) * (W.x1 - W.x0 - 0.6);
    if (x > W.GX0 - 0.2 && x < W.GX1 + 0.2) continue;
    for (let k = -1; k <= 1; k++) line(c, S, [[x + k * 0.07, W.GY - 0.05], [x + k * 0.16, W.GY + 0.28 - Math.abs(k) * 0.08]], 0.035, i * 3 + k);
  }
  burin(c, S, dense([[W.x0, W.GY], [W.GX0, W.GY]]), 0.1, { taper: 0.02 });
  burin(c, S, dense([[W.GX1, W.GY], [W.x1, W.GY]]), 0.1, { taper: 0.02 });
  // the grave: an opening in the meadow seen from the front (a dark parallelogram lying on the ground, receding),
  // its far wall's face of cut earth catching the light, a ragged lip of turf; the dug earth heaped beyond it
  const skew = 0.55, deep = 1.25;
  const mouth: P[] = [[W.GX0, W.GY], [W.GX1, W.GY], [W.GX1 + skew, W.GY + deep], [W.GX0 + skew, W.GY + deep]];
  clear(c, S, mouth);
  solid(c, S, mouth);
  // the far inside wall: a band of cut earth under the far lip
  const wallIn: P[] = [[W.GX0 + skew * 0.3 + 0.1, W.GY + deep * 0.55], [W.GX1 + skew * 0.3 - 0.1, W.GY + deep * 0.55], [W.GX1 + skew - 0.05, W.GY + deep - 0.05], [W.GX0 + skew + 0.05, W.GY + deep - 0.05]];
  for (let k = 0; k < 4; k++) gouge(c, S, [[W.GX0 + skew * (0.4 + 0.15 * k) + 0.15, W.GY + deep * (0.6 + 0.1 * k)], [W.GX1 + skew * (0.4 + 0.15 * k) - 0.15, W.GY + deep * (0.6 + 0.1 * k)]], 0.05, 73 + k);
  void wallIn;
  outline(c, S, mouth, 0.09, { woodcut: true, seed: 74 });
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    const x = W.GX0 + skew + (W.GX1 - W.GX0) * u;
    line(c, S, [[x - 0.08, W.GY + deep], [x + 0.02, W.GY + deep + 0.3]], 0.04, 75 + i);
  }
  // the slot itself: a hairline cut in the paper the walkers ride in
  c.restore();
  // ---- the block's border: a heavy rule and a hairline inside it
  c.save();
  c.strokeStyle = K;
  c.lineWidth = S.s(0.2);
  c.strokeRect(S.x(W.x0), S.y(W.y1), S.s(W.x1 - W.x0), S.s(W.y1 - W.y0));
  c.lineWidth = S.s(0.05);
  c.strokeRect(S.x(W.x0 + 0.3), S.y(W.y1 - 0.3), S.s(W.x1 - W.x0 - 0.6), S.s(W.y1 - W.y0 - 0.6));
  c.restore();
}

/** the woodcut's hand-colour: a little green in the meadow, the King's banner red, the sky's blue by day */
export function paintDanceWoodcut(c: CanvasRenderingContext2D, S: Scale, o: { night?: boolean } = {}) {
  const W = WOOD;
  if (!o.night) washPath(c, S, rectPts(W.x0 + 0.4, 3.5, W.x1 - 0.4, W.y1 - 0.4), GD.azurite, { alpha: 0.22, stray: 0.15, seed: 2 });
  washPath(c, S, rectPts(W.x0 + 0.4, W.GY + 0.1, W.x1 - 0.4, 1.5), GD.verdigris, { alpha: 0.28, stray: 0.2, seed: 3 });
  washPath(c, S, smooth([[5.6, 9.4], [7.3, 9.3], [6.7, 9.0], [7.2, 8.8], [5.6, 8.85]], true, 4), GD.vermilion, { alpha: 0.7, stray: 0.06, seed: 4 });
  washPath(c, S, smooth([[W.GX1 - 0.3, W.GY], [7.4, W.GY + 1.5], [W.x1 - 0.3, W.GY + 1.0], [W.x1 - 0.3, W.GY]], true, 5), GD.foxing, { alpha: 0.45, stray: 0.1, seed: 5 });
}

/** the left page: the chapter's head, a historiated initial and the parable in letterpress, the notebook printed open */
export function drawDanceLeft(c: CanvasRenderingContext2D, S: Scale) {
  setType(c, S, DEATH1.chapter, { x: -8.4, y: 14.0, w: 16.8, h: 1.0 }, { id: 'gold/death/chapter', caps: true, weight: 640, size: 0.5, lines: 1 });
  burin(c, S, dense([[-6, 12.75], [6, 12.75]]), 0.03, { taper: 0.3 });
  dropCap(c, S, DEATH1.text[0], { x: -8.4, y: 12.2, s: 2.1 }, { id: 'gold/death/initial' });
  setType(c, S, DEATH1.text.slice(1), { x: -6.0, y: 12.25, w: 14.4, h: 2.15 }, { id: 'gold/death/text-a', size: 0.42, align: 'left', valign: 'top', lineHeight: 1.18 });
  // the notebook's leaves under its cover: a little ruled book, the leaves empty
  const N = NOTEBOOK;
  const leaf: P[] = rectPts(N.x - N.w / 2 + 0.25, N.y - N.h / 2 + 0.2, N.x + N.w / 2 - 0.15, N.y + N.h / 2 - 0.2);
  outline(c, S, leaf, 0.035, { seed: 90 });
  // the stack of leaves at its edges
  for (let k = 1; k <= 4; k++) {
    burin(c, S, dense([[N.x + N.w / 2 - 0.15 + k * 0.04, N.y - N.h / 2 + 0.2 + k * 0.03], [N.x + N.w / 2 - 0.15 + k * 0.04, N.y + N.h / 2 - 0.2 - k * 0.03]]), 0.018, { taper: 0.1 });
    burin(c, S, dense([[N.x - N.w / 2 + 0.25, N.y - N.h / 2 + 0.2 - k * 0.04], [N.x + N.w / 2 - 0.15 + k * 0.04, N.y - N.h / 2 + 0.2 - k * 0.04]]), 0.018, { taper: 0.1 });
  }
  // its faint ruling (the brother ruled it for his recipes; he never wrote one)
  for (let y = N.y + N.h / 2 - 1.4; y > N.y - N.h / 2 + 0.6; y -= 0.62) burin(c, S, dense([[N.x - N.w / 2 + 0.7, y], [N.x + N.w / 2 - 0.6, y]]), 0.008, { taper: 0.02 });
  burin(c, S, dense([[N.x - N.w / 2 + 1.3, N.y + N.h / 2 - 0.5], [N.x - N.w / 2 + 1.3, N.y - N.h / 2 + 0.5]]), 0.01, { taper: 0.02 });
  drawQuillVignette(c, S);
}

/**
 * the page's own vignette above the notebook (sweep 7, critic #2: W2's left half was bare paper until the cover
 * lifted): the brother's quill laid across a DRY inkwell, a cobweb in its mouth (he never dipped it: no recipe was
 * ever written). Printed, static, clear of the open cover's footprint (x < NOTEBOOK's left edge, y > its top) and
 * of the parable's last line (y ≈ 10.1); the pot's foot stands 0.7 cm clear of the open cover's top edge. QUILL (page cm): the pot's base centre, radius and height; the quill's nib
 * and feather tip; the shaft's bow.
 */
export const QUILL = { pot: [-3.8, 5.65] as P, r: 1.05, h: 1.9, nib: [-8.6, 5.8] as P, tip: [-1.0, 8.9] as P, bow: 0.12 };
const POT_K = 0.3;
/** the inkwell's profile radius at height h (0 base … 1 lip): a squat stoneware pot, shoulder, neck and lip */
const potR = (u: number) => QUILL.r * (u < 0.62 ? 0.9 + 0.1 * Math.sin((Math.PI * u) / 0.62 * 0.5 + 0.35) : u < 0.86 ? 1.0 - 0.52 * Math.sin(((u - 0.62) / 0.24) * Math.PI / 2) : 0.48 + 0.1 * Math.sin(((u - 0.86) / 0.14) * Math.PI / 2));
function potShape(): P[] {
  const [cx, by] = QUILL.pot, H = QUILL.h, n = 24;
  const right: P[] = [], left: P[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, r = potR(u);
    right.push([cx + r, by + u * H]);
    left.push([cx - r, by + u * H]);
  }
  const rb = potR(0), rl = potR(1);
  const base: P[] = [], lip: P[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    base.push([cx + Math.cos(Math.PI + a) * rb, by + Math.sin(Math.PI + a) * rb * POT_K]);
    lip.push([cx + Math.cos(a) * rl, by + H + Math.sin(a) * rl * POT_K]);
  }
  // left profile down, the base's near arc left → right, the right profile up, the lip's far arc right → left
  return [...left.slice().reverse(), ...base.slice(1), ...right.slice(1), ...lip.slice(1)];
}
/** the quill's shaft at u (0 nib … 1 tip), its direction and its upper normal */
function quillAt(u: number) {
  const [nx, ny] = QUILL.nib, [tx, ty] = QUILL.tip;
  const dx = tx - nx, dy = ty - ny, L = Math.hypot(dx, dy);
  const d: P = [dx / L, dy / L], n: P = [-dy / L, dx / L];
  const b = QUILL.bow * Math.sin(Math.PI * u);
  return { p: [nx + dx * u + n[0] * b, ny + dy * u + n[1] * b] as P, d, n, L };
}
/** the vane's half-widths at u: the broad side (up) and the narrow side (down) */
const vane = (u: number) => {
  if (u < 0.3) return 0;
  const s = (u - 0.3) / 0.7;
  return Math.sin((Math.PI / 2) * Math.min(1, s / 0.22)) * Math.sqrt(Math.max(0, 1 - s ** 4));
};
const VANE_W = [0.62, 0.36];
function quillShape(): P[] {
  const up: P[] = [], dn: P[] = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, { p, d, n } = quillAt(u);
    const hw = u < 0.06 ? 0.05 * (u / 0.06) : u < 0.3 ? 0.05 : 0.05 - 0.035 * ((u - 0.3) / 0.7);
    const wa = Math.max(hw, VANE_W[0] * vane(u)), wb = Math.max(hw, VANE_W[1] * vane(u));
    up.push([p[0] + n[0] * wa + d[0] * wa * 0.4, p[1] + n[1] * wa + d[1] * wa * 0.4]);
    dn.push([p[0] - n[0] * wb + d[0] * wb * 0.4, p[1] - n[1] * wb + d[1] * wb * 0.4]);
  }
  return [...up, ...dn.reverse()];
}
export function drawQuillVignette(c: CanvasRenderingContext2D, S: Scale) {
  const [cx, by] = QUILL.pot, R = QUILL.r, H = QUILL.h;
  // the pot's shadow on the page, cast right and a little down (the candle is on the left)
  const sh = ellipsePts(cx + R * 0.95, by - 0.02, R * 1.45, R * 0.36, 40);
  hatch(c, S, pathCm(S, sh), { box: B(sh), gap: 0.055, angle: 0.05, tone: (x) => 0.66 * Math.max(0, 1 - Math.max(0, x - cx) / (R * 2.4)), cross: 2, seed: 600 });
  // the quill's shadow on the page (only past the pot: it rests on the lip)
  const qs: P[] = [];
  for (let i = 0; i <= 30; i++) {
    const { p } = quillAt(i / 30 * 0.42);
    qs.push([p[0] + 0.1, p[1] - 0.16]);
  }
  burin(c, S, dense(qs, 30), 0.09, { taper: 0.35, jitter: 0.01, seed: 601 });
  // the pot: cleared, then engraved round its form (lit on the left, a spared highlight, dark on the right)
  const pot = potShape();
  clear(c, S, pot);
  hatch(c, S, pathCm(S, pot), {
    box: B(pot), gap: 0.05, angle: Math.PI / 2,
    tone: (x, y) => {
      const r = potR(Math.min(1, Math.max(0, (y - by) / H))), u = (x - cx) / r;
      const hi = Math.exp(-(((u + 0.42) / 0.2) ** 2));
      const shoulder = (y - by) / H > 0.62 && (y - by) / H < 0.86 ? 0.08 : 0;
      return Math.min(0.92, Math.max(0, 0.2 + 0.32 * (u + 1) + (u > 0.55 ? 0.14 : 0) + shoulder - 0.32 * hi));
    },
    cross: 0.62, seed: 602, jitter: 0.008,
  });
  outline(c, S, pot, 0.04, { seed: 603, light: [-1, 1] });
  // the shoulder's turn and the base's foot ring
  const ring = (u: number, k = 1) => {
    const r = potR(u) * k, pts: P[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI + (i / 20) * Math.PI;
      pts.push([cx - Math.cos(a) * r, by + u * H + Math.sin(a) * r * POT_K]);
    }
    return pts;
  };
  burin(c, S, ring(0.62), 0.02, { taper: 0.15 });
  burin(c, S, ring(0.86), 0.025, { taper: 0.15 });
  burin(c, S, ring(0.06, 1.0), 0.018, { taper: 0.2 });
  // the mouth: its far wall in shade, the near rim lit; dry, a cobweb strung across it
  const rl = potR(1), mouth = ellipsePts(cx, by + H, rl * 0.86, rl * 0.86 * POT_K, 32);
  clear(c, S, ellipsePts(cx, by + H, rl, rl * POT_K, 32));
  hatch(c, S, pathCm(S, mouth), { box: B(mouth), gap: 0.035, angle: 0, tone: (x, y) => 0.75 - 0.4 * Math.max(0, (by + H - y) / (rl * POT_K)), cross: 2, seed: 604 });
  outline(c, S, ellipsePts(cx, by + H, rl, rl * POT_K, 32), 0.03, { seed: 605 });
  outline(c, S, mouth, 0.018, { seed: 606 });
  const hub: P = [cx + rl * 0.12, by + H + 0.01];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    burin(c, S, [hub, [cx + Math.cos(a) * rl * 0.84, by + H + Math.sin(a) * rl * 0.84 * POT_K]], 0.007, { taper: 0.05 });
  }
  for (const f of [0.35, 0.62]) {
    const pts: P[] = [];
    for (let k = 0; k <= 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3;
      pts.push([hub[0] + (Math.cos(a) * rl * 0.84 + cx - hub[0]) * f, hub[1] + Math.sin(a) * rl * 0.84 * POT_K * f]);
    }
    burin(c, S, pts, 0.006, { taper: 0.02 });
  }
  // the quill, laid across the lip: cleared, then the barbs swept toward the tip, the shaft and the cut nib
  const q = quillShape();
  clear(c, S, q);
  const steps = 150;
  for (let i = 0; i <= steps; i++) {
    const u = 0.3 + (i / steps) * 0.695, { p, d, n } = quillAt(u), v = vane(u);
    // a few splits where the barbs have parted (a used feather)
    const split = Math.abs(Math.sin(u * 37.0)) > 0.97 ? 0.7 : 1;
    for (const [side, W, w] of [[1, VANE_W[0], 0.011], [-1, VANE_W[1], 0.016]] as const) {
      const L = W * v * split;
      if (L < 0.02) continue;
      const end: P = [p[0] + n[0] * L * side + d[0] * L * 0.4, p[1] + n[1] * L * side + d[1] * L * 0.4];
      const mid: P = [p[0] + n[0] * L * 0.55 * side + d[0] * L * 0.12, p[1] + n[1] * L * 0.55 * side + d[1] * L * 0.12];
      burin(c, S, [p, mid, end], w, { taper: 0.25, jitter: 0.004, seed: 610 + i * 2 + (side > 0 ? 0 : 1) });
    }
  }
  // the down at the vane's foot
  for (let k = 0; k < 9; k++) {
    const u = 0.27 + k * 0.006, { p, d, n } = quillAt(u), side = k % 2 ? 1 : -1, L = 0.22 + 0.1 * hash(k + 40);
    burin(c, S, smooth([p, [p[0] + n[0] * L * 0.6 * side - d[0] * 0.1, p[1] + n[1] * L * 0.6 * side - d[1] * 0.1], [p[0] + n[0] * L * side + d[0] * 0.05, p[1] + n[1] * L * side + d[1] * 0.08]], false, 5), 0.008, { taper: 0.3 });
  }
  // the shaft: the barrel's two edges to the vane, the rachis on through it
  const edge = (s: number) => {
    const pts: P[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = 0.04 + (i / 24) * 0.27, { p, n } = quillAt(u), hw = u < 0.06 ? 0.05 * (u / 0.06) : 0.05;
      pts.push([p[0] + n[0] * hw * s, p[1] + n[1] * hw * s]);
    }
    return pts;
  };
  burin(c, S, edge(1), 0.016, { taper: 0.05 });
  burin(c, S, edge(-1), 0.026, { taper: 0.05 });
  const rach: P[] = [];
  for (let i = 0; i <= 40; i++) rach.push(quillAt(0.3 + (i / 40) * 0.7).p);
  burin(c, S, rach, 0.03, { taper: 0.3 });
  // the nib's cut and slit (clean: no ink ever dried on it)
  const n0 = quillAt(0).p, n1 = quillAt(0.05);
  burin(c, S, [n0, [n1.p[0] - n1.n[0] * 0.05, n1.p[1] - n1.n[1] * 0.05]], 0.014, { taper: 0.1 });
  burin(c, S, [n0, [n0[0] + n1.d[0] * 0.22, n0[1] + n1.d[1] * 0.22]], 0.006, { taper: 0.1 });
}
/** the vignette's colourist: a stoneware glaze on the pot, a warm grey on the feather */
export function paintQuillVignette(c: CanvasRenderingContext2D, S: Scale) {
  washPath(c, S, potShape(), '#8a6a44', { alpha: 0.3, stray: 0.05, seed: 620 });
  washPath(c, S, quillShape(), '#9a9080', { alpha: 0.16, stray: 0.04, seed: 621 });
}

/**
 * the cover's outline (flap cm, centred): limp calf with its corners rounded by wear, COVER_ROUND cm in from each
 * corner. The flap is cut to it (sweep 7: the flap was its whole square, so a pale washed corner showed past the
 * rounded print at full size, 65-68), and its contact shadow follows it
 */
const COVER_ROUND = 0.3;
function coverOutline(): P[] {
  const w = NOTEBOOK.w, h = NOTEBOOK.h, r = COVER_ROUND;
  return smooth([[-w / 2, -h / 2 + r], [-w / 2 + r, -h / 2], [w / 2 - r, -h / 2], [w / 2, -h / 2 + r], [w / 2, h / 2 - r], [w / 2 - r, h / 2], [-w / 2 + r, h / 2], [-w / 2, h / 2 - r]], true, 3);
}
/**
 * the notebook's paper label: an aged buff paper (`color`, a multiply wash at `alpha`), not the page's cream (sweep 7,
 * pass 17: left bare it burned to clipped white as the cover lifted its face to the candle, 66.2-66.4, both aspects:
 * 6-9% of its pixels at a clipped red; at 0.4 or 0.7 alpha of a paler buff it still clipped, the tone curve's shoulder
 * eats a light wash). Now its hottest is a warm buff under the page's own highlights. The calf round it keeps its own
 * wash. Hotter/whiter: lower `alpha`
 */
const LABEL_WASH = { color: '#b89e74', alpha: 0.75 };
/** the flap's cut (book.flap › cut): the cover's outline */
export function cutNotebookCover(c: CanvasRenderingContext2D, S: Scale) {
  c.fill(pathCm(S, coverOutline()));
}
/** the notebook's cover (a flap: limp leather over the leaves, a paper label, two ties) */
export function drawNotebookCover(c: CanvasRenderingContext2D, S: Scale) {
  const N = NOTEBOOK;
  const w = N.w, h = N.h;
  const cover: P[] = coverOutline();
  // limp calf: close, fine engraved lines, scuffed lighter in the middle
  hatch(c, S, pathCm(S, cover), { box: B(cover), gap: 0.07, angle: 0.25, tone: (x, y) => 0.55 + 0.25 * Math.min(1, Math.hypot(x / w, y / h) * 1.8), cross: 0.62, seed: 91 });
  outline(c, S, cover, 0.05, { seed: 92 });
  // blind-tooled frame
  outline(c, S, rectPts(-w / 2 + 0.5, -h / 2 + 0.5, w / 2 - 0.5, h / 2 - 0.5), 0.03, { seed: 93 });
  // the label
  const lab: P[] = rectPts(-2.7, 0.4, 2.7, 2.9);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, lab));
  c.restore();
  outline(c, S, lab, 0.04, { seed: 94 });
  setType(c, S, DEATH1.bookTitle, { x: -2.5, y: 2.75, w: 5.0, h: 1.6 }, { id: 'gold/death/notebook', caps: true, weight: 700, size: 0.5, lines: 2, lineHeight: 1.05, tracking: 0.08 });
  setType(c, S, DEATH1.bookOwner, { x: -2.5, y: 1.15, w: 5.0, h: 0.6 }, { id: 'gold/death/notebook-owner', italic: true, size: 0.3, lines: 1 });
  // the ties on the fore-edge
  for (const y of [1.6, -1.6]) burin(c, S, dense(smooth([[w / 2 - 0.2, y], [w / 2 + 0.4, y - 0.1], [w / 2 + 0.9, y - 0.5], [w / 2 + 1.0, y - 1.0]], false, 6)), 0.09, { taper: 0.2 });
}
/** the inside of the cover (seen when it lies open): the leather turned in round a pasted paper, a stain or two */
/**
 * the inside of the notebook's cover: a combed marbled endpaper (the period's Dutch comb pattern) inside the calf's
 * turn-in (sweep 7: before, a bare hatched ring that read as a dark slab while the cover lay open, 65-68).
 * MARBLE: the comb's rows (cm apart), the waves' size, and the colours' wash alpha.
 */
const MARBLE = { row: 0.3, wave: 0.2, period: 1.3, alpha: 0.3, cols: [GD.azurite, GD.vermilion, GD.ochre, GD.azurite, '#5E7F5A', GD.ochre] };
function marbleRows(N: typeof NOTEBOOK, inset: number) {
  const rows: P[][] = [];
  const x0 = -N.w / 2 + inset, x1 = N.w / 2 - inset, y0 = -N.h / 2 + inset, y1 = N.h / 2 - inset;
  for (let y = y0 + MARBLE.row / 2, r = 0; y < y1; y += MARBLE.row, r++) {
    const pts: P[] = [];
    for (let x = x0; x <= x1 + 1e-6; x += 0.05) {
      // the comb drawn through the floated colours: a slow swell, the comb's finer ripple riding on it, both drifting
      // along the row (a stone's marbling, never a regular zigzag)
      const ph = (x / MARBLE.period) * Math.PI * 2 + r * 0.55;
      const swell = MARBLE.wave * Math.sin(ph) * (0.7 + 0.3 * Math.sin(x * 0.9 + r * 1.3));
      pts.push([x, Math.min(y1, Math.max(y0, y + swell + 0.04 * Math.sin(ph * 3.1 + r * 2.0)))]);
    }
    rows.push(pts);
  }
  return rows;
}
export function paintNotebookInside(c: CanvasRenderingContext2D, S: Scale) {
  const N = NOTEBOOK;
  // the calf's turn-in round the edge, then the marbled paper in combed bands of colour
  washPath(c, S, rectPts(-N.w / 2, -N.h / 2, N.w / 2, N.h / 2), '#7a4a26', { alpha: 0.45, stray: 0.05, seed: 501 });
  marbleRows(N, 0.6).forEach((row, i) => {
    const band: P[] = [...row.map(([x, y]) => [x, y + MARBLE.row * 0.42] as P), ...row.slice().reverse().map(([x, y]) => [x, y - MARBLE.row * 0.42] as P)];
    washPath(c, S, band, MARBLE.cols[i % MARBLE.cols.length], { alpha: MARBLE.alpha, stray: 0.05, seed: 510 + i });
  });
}

export function drawNotebookInside(c: CanvasRenderingContext2D, S: Scale) {
  const N = NOTEBOOK;
  // the calf's turn-in follows the cover's rounded outline (the flap is cut to it)
  const outer: P[] = coverOutline();
  const inner: P[] = rectPts(-N.w / 2 + 0.6, -N.h / 2 + 0.6, N.w / 2 - 0.6, N.h / 2 - 0.6);
  // the comb's fine veins between the colour bands
  for (const row of marbleRows(N, 0.6)) burin(c, S, row, 0.012, { taper: 0.05 });
  const ring = new Path2D();
  ring.addPath(pathCm(S, outer));
  ring.addPath(pathCm(S, inner.slice().reverse()));
  hatch(c, S, ring, { box: B(outer), gap: 0.07, angle: 0.25, tone: () => 0.62, cross: 0.6 });
  outline(c, S, inner, 0.03);
  outline(c, S, outer, 0.04);
}

export interface Dance {
  left: GdPage;
  right: GdPage;
  death: GdDeath;
  proc: GdProcession;
  flap: { group: import('three').Group; set(open: number): void; glow(front: number, back: number): void } | null;
  /** death2's left page: the brother's dial at SO CLOSE beside the PROTONS slip at 82 */
  dial?: GdDial;
  protons?: GdProtons;
}
/** death2's left page: the chapter head and its text, then the dial and the slip (page cm) */
export const DANCE2_LEFT = { dial: [-1.8, 3.4] as P, protons: [6.6, 2.4] as P };

/** build the spread `name` in this book: the woodcut, Death, the procession; the left page for death1 (notebook) */
export async function buildDance(book: GdBook, name: string, o: { walkers: WalkerSpec[]; night?: boolean; notebook?: boolean; start?: number; spacing?: number }) {
  const s = book.spread(name, { px: 96 });
  s.right.draw((c, S) => drawDanceWoodcut(c, S, { night: o.night }));
  s.right.paint((c, S) => paintDanceWoodcut(c, S, { night: o.night }));
  s.right.text(DEATH1.head, { x: -8.9, y: 14.3, w: 17.8, h: 1.25 }, { caps: true, weight: 700, size: 0.78, id: 'gold/death/head' });
  s.right.text(DEATH1.plate, { x: -8.9, y: -12.55, w: 17.8, h: 0.7 }, { italic: true, size: 0.36, id: 'gold/death/plate' });
  let flap: Dance['flap'] = null;
  let dial: GdDial | undefined, protons: GdProtons | undefined;
  if (o.notebook === false) {
    // death2: the chapter of the town, and the brother's dial (at SO CLOSE now) beside the slip that still says 82
    s.left.draw((c, S) => {
      setType(c, S, DEATH2.chapter, { x: -8.4, y: 14.0, w: 16.8, h: 1.0 }, { id: 'gold/death2/chapter', caps: true, weight: 640, size: 0.5, lines: 1 });
      burin(c, S, dense([[-6, 12.75], [6, 12.75]]), 0.03, { taper: 0.3 });
      dropCap(c, S, DEATH2.text[0], { x: -8.4, y: 12.2, s: 2.1 }, { id: 'gold/death2/initial' });
      setType(c, S, DEATH2.text.slice(1), { x: -6.0, y: 12.25, w: 14.4, h: 3.2 }, { id: 'gold/death2/text', size: 0.42, align: 'left', valign: 'top', lineHeight: 1.18 });
    });
    dial = await GdDial.create({ book, page: s.left, x: DANCE2_LEFT.dial[0], y: DANCE2_LEFT.dial[1] });
    protons = await GdProtons.create({ book, page: s.left, x: DANCE2_LEFT.protons[0], y: DANCE2_LEFT.protons[1], size: 0.85 });
  }
  if (o.notebook ?? true) {
    s.left.draw((c, S) => drawDanceLeft(c, S));
    s.left.paint((c, S) => paintQuillVignette(c, S));
    flap = book.flap(s.left, { x: NOTEBOOK.x, y: NOTEBOOK.y, w: NOTEBOOK.w, h: NOTEBOOK.h, hinge: 'left', cut: cutNotebookCover, draw: (c, S) => drawNotebookCover(c, S), back: (c, S) => drawNotebookInside(c, S), backPaint: (c, S) => paintNotebookInside(c, S), paint: (c, S) => {
      // the calf, a warm brown wash round the paper label
      c.save();
      c.globalAlpha = 0.5;
      c.fillStyle = '#7a4a26';
      c.beginPath();
      c.rect(0, 0, c.canvas.width, c.canvas.height);
      c.rect(S.x(-2.7), S.y(2.9), S.s(5.4), S.s(2.5));
      c.fill('evenodd');
      // the label's aged buff paper (LABEL_WASH)
      c.globalAlpha = LABEL_WASH.alpha;
      c.fillStyle = LABEL_WASH.color;
      c.fillRect(S.x(-2.7), S.y(2.9), S.s(5.4), S.s(2.5));
      c.restore();
    } });
  }
  const proc = await GdProcession.create({ book, page: s.right, ground: WOOD.GY, entry: WOOD.x0 + 0.3, grave: WOOD.GX0 + 0.55, walkers: o.walkers, spacing: o.spacing ?? WOOD.spacing, start: o.start ?? 1, depth: 6.5 });
  const death = await GdDeath.create({ book, page: s.right, x: WOOD.death[0], y: WOOD.death[1], facing: -1 });
  return { left: s.left, right: s.right, death, proc, flap, dial, protons } as Dance;
}

/** death1's line (from the front): the brother third, so he steps down into the grave on the last "Death" */
export const DEATH1_WALKERS: WalkerSpec[] = [
  { kind: 'alchemist', variant: 0 },
  { kind: 'alchemist', variant: 1 },
  { kind: 'brother' },
  { kind: 'alchemist', variant: 2 },
  { kind: 'alchemist', variant: 3 },
  { kind: 'alchemist', variant: 1 },
  { kind: 'alchemist', variant: 0 },
];
/** each step of the line starts this long before its "Death" and takes STEP_DUR */
export const STEP_LEAD = 0.15;
export const STEP_DUR = 0.65;
/** Death's dance (steps per beat) and his beckon with the hourglass on each "Death" */
export const DANCE_STEP_BEATS = 2;
export const BECKON = { armN: 1.55, head: -0.18 };
/** how long he takes to raise the hourglass (slow enough not to smear under the shutter) */
export const BECKON_DUR = 0.6;

/** death1's schedule for the dance spread (used by death1, and by ch1 for the turn into it) */
export function scheduleDeath1(d: Dance, T: DeathTimes, beat: number) {
  for (const td of [T.death1, T.death2, T.death3]) d.proc.step(td - STEP_LEAD, STEP_DUR);
  d.death.dance(T.there1 - 0.5, T.there3 - 0.2, { step: beat * DANCE_STEP_BEATS, amp: 0.8 });
  for (const td of [T.death1, T.death2, T.death3]) {
    d.death.pose(td - 0.45, BECKON, BECKON_DUR);
    d.death.pose(td + 0.9, { armN: 0.3, head: 0 }, 0.6);
  }
}

/** the leaf turns from the brother's PACK spread to the woodcut on the last downbeat before death1's first word
 * (≈58.5: ch1 shows its first frames, death1 the rest), over TURN_DUR */
export const TURN_DUR = 0.7;
/** the curl of the road's leaf as it turns to Death's second woodcut (110.1): it carries the standing pop-ups (the
 *  crucible's dial page among them), so it turns as stiff card like the pack's (b-pack.ts › PACK_LEAF_CURL); with the
 *  book's usual curl (1) the leaf bent through the dial's page (sweep 7 probe: 110.13-110.73, up to 53 px) */
export const ROAD_LEAF_CURL = 0;
export function turnTime(ctx: SectionCtx) {
  const T = deathTimes(ctx, 'death1');
  const db = downbeats(ctx, T.there1 - 1.6, T.there1);
  return (db[db.length - 1] ?? T.there1 - 0.5) - 0.05;
}
/** the camera over the whole spread while the leaf turns (ch1's last frames and death1's first share it) */
export function turnShot(book: GdBook, portrait: boolean): Shot {
  const f = book.framing('spread', portrait);
  return { pos: f.pos, target: f.target, fov: f.fov, focus: f.focus };
}

/** death2's line: the last racers, then the whole town in a chain dance, hand in hand (the sister among them) */
export const DEATH2_WALKERS: WalkerSpec[] = [
  { kind: 'alchemist', variant: 3 },
  { kind: 'man', pose: 'chain' },
  { kind: 'washer' },
  { kind: 'woman', pose: 'chain' },
  { kind: 'child', pose: 'chain' },
  { kind: 'elder', pose: 'chain' },
  { kind: 'sister', pose: 'chain' },
  { kind: 'man', pose: 'chain' },
  { kind: 'woman', pose: 'chain' },
  { kind: 'child', pose: 'chain' },
  { kind: 'man', pose: 'chain' },
];
/** death2: the line walks on steadily (the whole town) and moves up a place on each "Death" */
export function scheduleDeath2(d: Dance, T: DeathTimes, beat: number) {
  d.proc.march(T.there1 - 0.6, T.death1 - 0.2, 0.6);
  d.proc.step(T.death1 - STEP_LEAD, STEP_DUR);
  d.proc.march(T.death1End, T.death2 - 0.2, 0.6);
  d.proc.step(T.death2 - STEP_LEAD, STEP_DUR);
  d.proc.march(T.there3 - 0.3, T.death3 - 0.2, 0.6);
  d.proc.step(T.death3 - STEP_LEAD, STEP_DUR);
  d.death.dance(T.there1 - 0.5, T.there3 - 0.2, { step: beat * DANCE_STEP_BEATS, amp: 0.85 });
  for (const td of [T.death1, T.death2, T.death3]) {
    d.death.pose(td - 0.45, BECKON, BECKON_DUR);
    d.death.pose(td + 0.9, { armN: 0.3, head: 0 }, 0.6);
  }
  // the dial already at SO CLOSE, a hair further as she sings "hope"; the slip stays at 82
  d.dial?.set(-1e9, 4.0);
  d.dial?.creep(T.only - 0.2, T.hopeEnd + 0.4, 4.3);
}
/** the leaf turns from ch2's map to death2's night woodcut on the last downbeat before death2's first word */
export function turnTime2(ctx: SectionCtx) {
  const T = deathTimes(ctx, 'death2');
  const db = downbeats(ctx, T.there1 - 1.6, T.there1);
  return (db[db.length - 1] ?? T.there1 - 0.5) - 0.05;
}
