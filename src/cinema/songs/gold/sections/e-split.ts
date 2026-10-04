import * as THREE from 'three';
import { GdBook, INKC, contactShadow, type GdPage, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, bboxOf, washPath, borderRules, gouge, type P } from '../../../heroes/gd-print.ts';
import { GdFigure } from '../../../heroes/gd-figures.ts';
import { GdDeath } from '../../../heroes/gd-death.ts';
import { GdProtons } from '../../../heroes/gd-crucible.ts';
import { clamp01, seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { E_FINAL } from '../copy.ts';
import { GD } from '../palette.ts';
import { furniture, cloud, cloudPts, groundStipple } from './e-art.ts';
import type { ETimes } from './e-time.ts';

/**
 * THE SPLIT SPREAD (builder E; the final chorus). A printed dialogue: the brother's page in RED ink (his reasons), the
 * sister's in BLACK (her answer). Each page is a little paper stage: the road printed on the page (it crosses the
 * gutter, its ink turning from red to black), a backdrop standing up behind it (left: the town, the road to the King's
 * castle and, in the sky under a cloud, his vision of plenty; right: a woodcut churchyard with the finish post over the
 * grave), the jointed figures standing on the road (the brother leading two rival alchemists; the sister facing them,
 * Death behind her at the open grave), and in the gutter, on the road, the PROTONS slip on a little paper easel: 82,
 * the milestone neither of them moves.
 *
 *   const sp = await buildSplit(book, T)   (setup; draws the spread 'e-split' and the page before it, 'e-pre')
 *   sp.update(t)                           per sub-frame (figures, Death, the cloud, the sick man, the easel)
 *   sp.at(name) → world point              look-at targets: 'brother' | 'sister' | 'gutter' | 'card' | 'death' |
 *                                          'cloud' | 'rivals' | 'spread' (fixed: from the figures' feet, not live poses)
 * Positions (page cm) are the SPOT table below. Words: copy.ts › E_FINAL. Times: e-time.ts (word times).
 */

// ---------------------------------------------------------------- tweakables (page cm; s)
/** where everything stands (page-local cm on its own page; L = the brother's page, R = the sister's) */
export const SPOT = {
  brother: { x: 4.4, y: -6.6, h: 9.2 },
  rivalA: { x: -0.9, y: -5.3, h: 8.3, variant: 1 },
  rivalB: { x: -5.8, y: -7.1, h: 7.9, variant: 3 },
  sister: { x: -4.4, y: -6.6, h: 8.8 },
  death: { x: 2.4, y: -5.1, scale: 1.22 },
  /** the backdrops' bases (page y) and size */
  backdrop: { y: -0.9, w: 19.4, h: 10.4 },
  /** the road band (page y) */
  road: { y0: -9.9, y1: -3.6 },
  /** the open grave (right page) */
  grave: { x0: 4.3, x1: 9.3, y0: -9.6, y1: -4.6 },
  /** the gutter's slip: page y of its foot on the road, its size */
  card: { y: -6.9, size: 1.25 },
};
/** the vision under the cloud (left backdrop cm, centre and half-size) */
const VISION = { x: -0.4, y: 2.5, rx: 6.2, ry: 2.35 };
/** the leaf lands this long into the section (the turn started before the cut) */
export const LAND = { before: 0.35, dur: 0.85 };
/** rises (s): the brother as his page lands; the rivals on "someone" / "worse"; the sister as the camera arrives; Death on "Death" */
const RISE = { brother: 0.6, rival: 0.45, sister: 0.55, death: 0.6, card: 0.5 };
/** everything folds flat before the page turns away, this long before the turn and over this long */
export const FOLD = { lead: 1.25, dur: 0.6 };
/** the cloud lifts on "feed" (lead, duration, how far: rad) and drifts back on "hope" */
const CLOUD = { lead: 0.15, dur: 0.55, open: 2.05, closeDur: 0.9 };
/** the sick man sits up on "cure" (rad, duration) */
const SICK = { angle: 1.05, dur: 0.5 };

export interface Split {
  update(t: number): void;
  at(name: string): THREE.Vector3;
  brother: GdFigure;
  sister: GdFigure;
  rivals: GdFigure[];
  death: GdDeath;
  /** the turn away (song s) that update() folds everything for */
  turnAway: number;
}

// ---------------------------------------------------------------- the pages
const RED = INKC.red;
const BLK = INKC.black;

/** the road on a page (plan view: verges, ruts, stones); x0..x1 page cm; ink per page */
function road(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, ink: string, seed: number) {
  const { y0, y1 } = SPOT.road;
  const edge = (y: number, k: number): P[] => Array.from({ length: 60 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 59;
    return [x, y + 0.18 * Math.sin(x * 0.7 + k) + 0.08 * Math.sin(x * 2.3 + k * 2)];
  });
  const top = edge(y1, seed), bot = edge(y0, seed + 3);
  // the verges: stippled grass, tufts
  groundStipple(c, S, [...top, [x1, y1 + 2.0], [x0, y1 + 2.0]], 0.35, { ink, seed });
  groundStipple(c, S, [...bot, [x1, y0 - 1.6], [x0, y0 - 1.6]], 0.3, { ink, seed: seed + 1 });
  for (let i = 0; i < 26; i++) {
    const x = x0 + 0.5 + (x1 - x0 - 1) * ((i * 0.618 + seed * 0.1) % 1);
    const up = i % 2 === 0;
    const y = up ? y1 + 0.3 + 1.3 * ((i * 0.37) % 1) : y0 - 0.3 - 1.0 * ((i * 0.53) % 1);
    for (let k = -2; k <= 2; k++) burin(c, S, [[x + k * 0.06, y], [x + k * 0.12, y + 0.35 + 0.1 * Math.abs(k % 2)]], 0.025, { taper: 0.5, ink });
  }
  // the road's edges and its ruts; a light tone of dust; stones
  burin(c, S, top, 0.05, { taper: 0.02, ink });
  burin(c, S, bot, 0.06, { taper: 0.02, ink });
  for (const ry of [y0 + 1.6, y0 + 2.1, y1 - 2.1, y1 - 1.6]) burin(c, S, edge(ry, seed + ry).map(([x, y]) => [x, y] as P), 0.022, { taper: 0.05, jitter: 0.03, seed: Math.round(ry * 10), ink });
  const band: P[] = [...top, ...bot.slice().reverse()];
  hatch(c, S, pathCm(S, band), { box: bboxOf(band), gap: 0.11, angle: 0.02, tone: (x, y) => 0.06 + 0.1 * Math.abs(Math.sin(x * 0.5 + y)), cross: 2, third: 2, ink });
  for (let i = 0; i < 18; i++) {
    const x = x0 + 0.4 + (x1 - x0 - 0.8) * ((i * 0.381 + seed * 0.07) % 1), y = y0 + 0.5 + (y1 - y0 - 1) * ((i * 0.713) % 1);
    const st = ellipsePts(x, y, 0.16 + 0.08 * ((i * 7) % 3), 0.1, 10);
    hatch(c, S, pathCm(S, st), { box: bboxOf(st), gap: 0.035, angle: 0.8, tone: () => 0.55, cross: 2, ink });
    outline(c, S, st, 0.02, { ink });
  }
}

/** the brother's page (left), printed in red */
function drawLeftPage(page: GdPage) {
  furniture(page, E_FINAL.headL, E_FINAL.folioL, 'gold/final/L', { ink: 'red' });
  page.draw((c, S) => {
    road(c, S, -10.4, 11, RED, 2);
    // the milestone at the road's start: TO THE KING, an arrow along the road
    const st: P[] = [[-9.8, -11.9], [-6.2, -11.9], [-6.2, -10.9], [-8.0, -10.5], [-9.8, -10.9]];
    hatch(c, S, pathCm(S, st), { box: bboxOf(st), gap: 0.05, angle: 0, tone: (_x, y) => 0.15 + 0.5 * ((-10.5 - y) / 1.4), cross: 2, ink: RED });
    outline(c, S, st, 0.035, { ink: RED });
    setType(c, S, E_FINAL.road, { x: -9.6, y: -11.0, w: 3.2, h: 0.75 }, { id: 'gold/final/road', caps: true, size: 0.3, weight: 700, tracking: 0.12, ink: RED });
    burin(c, S, [[-5.6, -11.3], [-3.6, -11.3]], 0.06, { taper: 0.1, ink: RED });
    burin(c, S, [[-4.0, -11.0], [-3.55, -11.3], [-4.0, -11.6]], 0.05, { taper: 0.2, ink: RED });
  });
  page.text(E_FINAL.capL, { x: -9.4, y: -12.5, w: 18.8, h: 1.6 }, { italic: true, size: 0.45, lines: 2, ink: 'red', id: 'gold/final/capL' });
  page.paint((c, S) => {
    // a faint vermilion glaze over the road's dust and the verges' green
    washPath(c, S, rectPts(-10.4, SPOT.road.y0, 11, SPOT.road.y1), GD.vermilion, { alpha: 0.12, stray: 0.2 });
    washPath(c, S, rectPts(-10.4, SPOT.road.y1, 11, SPOT.road.y1 + 2.0), GD.verdigris, { alpha: 0.28, stray: 0.25, seed: 3 });
    washPath(c, S, rectPts(-10.4, SPOT.road.y0 - 1.6, 11, SPOT.road.y0), GD.verdigris, { alpha: 0.24, stray: 0.25, seed: 4 });
  });
}

/** the sister's page (right), printed in black: the road ends in the open grave */
function drawRightPage(page: GdPage) {
  furniture(page, E_FINAL.headR, E_FINAL.folioR, 'gold/final/R');
  const G = SPOT.grave;
  page.draw((c, S) => {
    road(c, S, -11, G.x0 + 0.4, BLK, 5);
    // the grave: a pit cut square into the turf, black, its far wall lit, a mound of earth and a spade beside it
    const pit = rectPts(G.x0, G.y0, G.x1, G.y1);
    groundStipple(c, S, [[G.x0 - 1.2, G.y0 - 1.4], [10.6, G.y0 - 1.4], [10.6, G.y1 + 2.2], [G.x0 - 1.2, G.y1 + 2.2]], 0.42, { seed: 9 });
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pit));
    c.restore();
    c.fillStyle = BLK;
    c.fill(pathCm(S, pit));
    // the inner walls: the far (upper) wall lit, cut back out in white strokes (a woodcut's gouge)
    for (let k = 0; k < 9; k++) gouge(c, S, [[G.x0 + 0.25 + k * 0.03, G.y1 - 0.25 - k * 0.11], [G.x1 - 0.25 - k * 0.03, G.y1 - 0.25 - k * 0.11]], 0.06 - k * 0.004, k);
    for (let k = 0; k < 5; k++) gouge(c, S, [[G.x0 + 0.2 + k * 0.12, G.y1 - 0.3], [G.x0 + 0.2 + k * 0.12, G.y0 + 0.6]], 0.035, 20 + k);
    outline(c, S, pit, 0.07);
    // the mound
    const mound = smooth([[G.x0 - 0.2, G.y0 - 0.2], [G.x1 + 0.4, G.y0 - 0.3], [G.x1 + 0.9, G.y0 - 1.0], [G.x1, G.y0 - 1.9], [G.x0 + 1.2, G.y0 - 2.0], [G.x0 - 0.6, G.y0 - 1.1]], true, 8);
    hatch(c, S, pathCm(S, mound), { box: bboxOf(mound), gap: 0.07, angle: 0.4, tone: (x, y) => 0.35 + 0.35 * ((G.y0 - 1 - y) / 1.2) + 0.1 * Math.sin(x * 3), cross: 0.55, woodcut: true });
    outline(c, S, mound, 0.05, { woodcut: true });
    // the spade stuck in the mound
    burin(c, S, [[G.x1 + 0.2, G.y0 - 1.0], [G.x1 + 1.3, G.y0 + 1.4]], 0.09, { taper: 0.05 });
    const blade: P[] = [[G.x1 - 0.05, G.y0 - 1.5], [G.x1 + 0.55, G.y0 - 1.2], [G.x1 + 0.3, G.y0 - 0.6], [G.x1 - 0.2, G.y0 - 0.9]];
    hatch(c, S, pathCm(S, blade), { box: bboxOf(blade), gap: 0.04, angle: 1.2, tone: () => 0.7, cross: 2 });
    outline(c, S, blade, 0.03);
  });
  page.text(E_FINAL.capR, { x: -9.4, y: -12.5, w: 18.8, h: 1.6 }, { italic: true, size: 0.45, lines: 2, id: 'gold/final/capR' });
  page.paint((c, S) => {
    washPath(c, S, rectPts(-11, SPOT.road.y1, 10.5, SPOT.road.y1 + 2.0), GD.verdigris, { alpha: 0.24, stray: 0.25, seed: 5 });
    washPath(c, S, rectPts(-11, SPOT.road.y0 - 1.6, G.x0 - 1.2, SPOT.road.y0), GD.verdigris, { alpha: 0.2, stray: 0.25, seed: 6 });
    washPath(c, S, rectPts(G.x0 - 1.2, G.y0 - 2.2, G.x1 + 1.2, G.y0), '#7A5A3A', { alpha: 0.35, stray: 0.2, seed: 7 });
  });
}

// ---------------------------------------------------------------- the backdrops
/** the brother's backdrop (red): his town, the road to the King's castle, and the vision of plenty in the sky */
function drawLeftBackdrop(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = SPOT.backdrop;
  const x0 = -w / 2 + 0.3, x1 = w / 2 - 0.3, y0 = -h / 2 + 0.3, y1 = h / 2 - 0.3;
  borderRules(c, S, { x0, y0, x1, y1 }, { w: 0.07, gap: 0.16, ink: RED });
  // the sky: fine level lines, closer toward the top
  for (let y = 0.2; y < y1 - 0.2; y += 0.085) {
    const k = (y - 0.2) / (y1 - 0.4);
    burin(c, S, [[x0 + 0.25, y], [x1 - 0.25, y]], 0.008 + 0.022 * k, { taper: 0.02, ink: RED });
  }
  // hills on the horizon, the King's castle on the far right hill
  const ridge: P[] = Array.from({ length: 50 }, (_, i) => {
    const x = x0 + 0.2 + ((x1 - x0 - 0.4) * i) / 49;
    return [x, -0.4 + 0.7 * Math.sin(x * 0.42 + 1) + 0.9 * Math.exp(-(((x - 6.6) / 2.2) ** 2))];
  });
  const land: P[] = [...ridge, [x1 - 0.2, y0 + 0.2], [x0 + 0.2, y0 + 0.2]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, land));
  c.restore();
  hatch(c, S, pathCm(S, land), { box: bboxOf(land), gap: 0.075, angle: 0.08, tone: (x, y) => 0.18 + 0.12 * Math.sin(x * 0.8) * Math.cos(y * 1.3) + 0.1 * (y < -2 ? 1 : 0), cross: 0.75, ink: RED });
  burin(c, S, ridge, 0.04, { taper: 0.02, ink: RED });
  // the castle
  const cx = 6.6, cy = 1.2;
  const keep = rectPts(cx - 0.9, cy - 0.2, cx + 0.9, cy + 1.6);
  const towerL = rectPts(cx - 1.6, cy - 0.2, cx - 0.9, cy + 2.2), towerR = rectPts(cx + 0.9, cy - 0.2, cx + 1.6, cy + 2.2);
  for (const q of [keep, towerL, towerR]) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, q));
    c.restore();
    hatch(c, S, pathCm(S, q), { box: bboxOf(q), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.25 + 0.4 * Math.max(0, (x - cx) / 1.6), cross: 0.6, ink: RED });
    outline(c, S, q, 0.03, { ink: RED });
    const [qa, qb] = [q[0][0], q[1][0]];
    for (let x = qa; x < qb - 0.1; x += 0.3) burin(c, S, [[x + 0.07, q[2][1]], [x + 0.07, q[2][1] + 0.18]], 0.12, { taper: 0, ink: RED });
  }
  for (const tx of [cx - 1.25, cx + 1.25]) {
    const cone: P[] = [[tx - 0.45, cy + 2.4], [tx + 0.45, cy + 2.4], [tx, cy + 3.3]];
    hatch(c, S, pathCm(S, cone), { box: bboxOf(cone), gap: 0.045, angle: Math.PI / 2, tone: (x) => 0.3 + 0.5 * Math.max(0, (x - tx) / 0.45), cross: 2, ink: RED });
    outline(c, S, cone, 0.03, { ink: RED });
  }
  // the King's banner on the keep (a crown in gold leaf: the King's only)
  burin(c, S, [[cx, cy + 1.6], [cx, cy + 3.4]], 0.04, { taper: 0, ink: RED });
  const flag: P[] = [[cx, cy + 3.35], [cx + 1.1, cy + 3.15], [cx + 0.9, cy + 2.85], [cx + 1.15, cy + 2.6], [cx, cy + 2.7]];
  outline(c, S, flag, 0.025, { ink: RED });
  c.fillStyle = INKC.gold;
  c.fill(pathCm(S, ellipsePts(cx + 0.5, cy + 2.98, 0.18, 0.12, 12)));
  // the road from the foreground winding back to the castle gate
  const roadL: P[] = smooth([[-2.5, y0 + 0.25], [0.5, -2.6], [3.4, -1.4], [5.4, -0.3], [cx, cy - 0.15]], false, 10);
  const roadR: P[] = smooth([[2.0, y0 + 0.25], [3.0, -2.6], [4.6, -1.4], [6.0, -0.4], [cx + 0.25, cy - 0.15]], false, 10);
  const roadPoly: P[] = [...roadL, ...roadR.slice().reverse()];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, roadPoly));
  c.restore();
  hatch(c, S, pathCm(S, roadPoly), { box: bboxOf(roadPoly), gap: 0.09, angle: 0.0, tone: () => 0.08, cross: 2, ink: RED });
  burin(c, S, roadL, 0.035, { taper: 0.05, ink: RED });
  burin(c, S, roadR, 0.035, { taper: 0.05, ink: RED });
  // the brother's town on the left: little houses and the church spire
  for (let i = 0; i < 9; i++) {
    const hx = -8.4 + i * 0.75 + 0.2 * Math.sin(i * 3), hy = -2.9 + 0.5 * Math.sin(i * 1.7);
    const hw = 0.6 + 0.2 * ((i * 7) % 3) / 2, hh = 0.55 + 0.25 * ((i * 5) % 3) / 2;
    const house: P[] = [[hx - hw / 2, hy], [hx + hw / 2, hy], [hx + hw / 2, hy + hh], [hx, hy + hh + 0.45], [hx - hw / 2, hy + hh]];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, house));
    c.restore();
    hatch(c, S, pathCm(S, house), { box: bboxOf(house), gap: 0.045, angle: Math.PI / 2, tone: (x) => 0.15 + 0.45 * Math.max(0, (x - hx) / hw + 0.3), cross: 0.65, ink: RED });
    outline(c, S, house, 0.025, { ink: RED });
    burin(c, S, [[hx - 0.05, hy], [hx - 0.05, hy + 0.25]], 0.08, { taper: 0, ink: RED });
  }
  const spire: P[] = [[-5.2, -2.6], [-4.6, -2.6], [-4.6, -1.0], [-4.9, 0.4], [-5.2, -1.0]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, spire));
  c.restore();
  hatch(c, S, pathCm(S, spire), { box: bboxOf(spire), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.2 + 0.5 * Math.max(0, (x + 4.9) / 0.3), cross: 0.7, ink: RED });
  outline(c, S, spire, 0.025, { ink: RED });
  // the vision of plenty (under the cloud): a feast and a sickbed made well
  drawVision(c, S);
}

/** the vision: a cloud-bordered oval with the town at a long table of bread, and a physician at a sickbed */
function drawVision(c: CanvasRenderingContext2D, S: Scale) {
  const V = VISION;
  const oval = ellipsePts(V.x, V.y, V.rx, V.ry, 64);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, oval));
  c.restore();
  // a glory of rays inside the oval
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    burin(c, S, [[V.x + Math.cos(a) * V.rx * 0.2, V.y + Math.sin(a) * V.ry * 0.2], [V.x + Math.cos(a) * V.rx * 0.98, V.y + Math.sin(a) * V.ry * 0.98]], 0.018, { taper: 0.4, ink: RED });
  }
  // knock out the scene's ground
  const floor = rectPts(V.x - V.rx * 0.82, V.y - V.ry * 0.78, V.x + V.rx * 0.82, V.y + 0.2);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, floor));
  c.restore();
  // the long table (left two thirds): a cloth, loaves and fish, the town's people seated behind it
  const tx0 = V.x - 5.0, tx1 = V.x + 0.9, ty = V.y - 0.6;
  for (let i = 0; i < 8; i++) {
    const px = tx0 + 0.45 + i * ((tx1 - tx0 - 0.9) / 7), py = ty + 0.35;
    const head = ellipsePts(px, py + 0.75, 0.17, 0.2, 14);
    const body: P[] = [[px - 0.3, py], [px + 0.3, py], [px + 0.22, py + 0.55], [px - 0.22, py + 0.55]];
    for (const q of [body, head]) {
      hatch(c, S, pathCm(S, q), { box: bboxOf(q), gap: 0.04, angle: 1.2, tone: (x) => 0.2 + 0.5 * Math.max(0, (x - px) / 0.3 + 0.3), cross: 2, ink: RED });
      outline(c, S, q, 0.02, { ink: RED });
    }
    // an arm raised with bread
    burin(c, S, [[px + 0.2, py + 0.45], [px + 0.42, py + 0.85]], 0.05, { taper: 0.1, ink: RED });
    outline(c, S, ellipsePts(px + 0.45, py + 0.92, 0.12, 0.07, 10), 0.02, { ink: RED });
  }
  const cloth: P[] = [[tx0, ty + 0.35], [tx1, ty + 0.35], [tx1 + 0.15, ty - 0.45], [tx0 - 0.15, ty - 0.45]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, cloth));
  c.restore();
  outline(c, S, cloth, 0.03, { ink: RED });
  for (let x = tx0; x < tx1; x += 0.35) burin(c, S, [[x, ty + 0.35], [x - 0.04, ty - 0.45]], 0.012, { taper: 0.2, ink: RED });
  for (let i = 0; i < 7; i++) {
    const lx = tx0 + 0.5 + i * 0.82;
    const loaf = ellipsePts(lx, ty + 0.52, 0.26, 0.15, 16);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, loaf));
    c.restore();
    hatch(c, S, pathCm(S, loaf), { box: bboxOf(loaf), gap: 0.035, angle: 0.3, tone: (x, y) => 0.15 + 0.6 * Math.max(0, (x - lx) / 0.26 - (y - ty - 0.52) / 0.15 + 0.2), cross: 0.7, ink: RED });
    outline(c, S, loaf, 0.02, { ink: RED });
    burin(c, S, [[lx - 0.12, ty + 0.6], [lx + 0.08, ty + 0.5]], 0.012, { taper: 0.3, ink: RED });
  }
  setType(c, S, E_FINAL.fed, { x: tx0, y: ty - 0.55, w: tx1 - tx0, h: 0.6 }, { id: 'gold/final/fed', italic: true, size: 0.36, lines: 1, ink: RED });
  // the sickbed (right third): a canopied bed, the physician with his flask; the sick man is a pivoting piece
  const bx = V.x + 3.1, by = V.y - 0.65;
  const bed: P[] = [[bx - 1.5, by], [bx + 1.5, by], [bx + 1.5, by + 0.55], [bx - 1.5, by + 0.55]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, bed));
  c.restore();
  hatch(c, S, pathCm(S, bed), { box: bboxOf(bed), gap: 0.045, angle: 0, tone: () => 0.35, cross: 0.6, ink: RED });
  outline(c, S, bed, 0.03, { ink: RED });
  burin(c, S, [[bx - 1.5, by], [bx - 1.5, by + 1.6]], 0.05, { taper: 0, ink: RED });
  burin(c, S, [[bx + 1.5, by], [bx + 1.5, by + 1.0]], 0.05, { taper: 0, ink: RED });
  // the physician at the bed's foot holding up a flask
  const ph = bx + 2.1;
  const gown: P[] = [[ph - 0.35, by - 0.1], [ph + 0.35, by - 0.1], [ph + 0.2, by + 1.2], [ph - 0.2, by + 1.2]];
  hatch(c, S, pathCm(S, gown), { box: bboxOf(gown), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.3 + 0.5 * Math.max(0, (x - ph) / 0.35 + 0.2), cross: 0.65, ink: RED });
  outline(c, S, gown, 0.022, { ink: RED });
  outline(c, S, ellipsePts(ph, by + 1.42, 0.17, 0.2, 14), 0.022, { ink: RED });
  burin(c, S, [[ph - 0.15, by + 0.9], [ph - 0.55, by + 1.4]], 0.05, { taper: 0.1, ink: RED });
  const flask = ellipsePts(ph - 0.6, by + 1.6, 0.16, 0.18, 14);
  outline(c, S, flask, 0.02, { ink: RED });
  burin(c, S, [[ph - 0.6, by + 1.78], [ph - 0.6, by + 1.98]], 0.04, { taper: 0, ink: RED });
  setType(c, S, E_FINAL.cured, { x: bx - 1.9, y: by - 0.1, w: 3.8, h: 0.6 }, { id: 'gold/final/cured', italic: true, size: 0.36, lines: 1, ink: RED });
  outline(c, S, oval, 0.05, { ink: RED });
}

/** the sister's backdrop (black, a woodcut): a night churchyard, the church tower, a yew, the finish post over the grave */
function drawRightBackdrop(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = SPOT.backdrop;
  const x0 = -w / 2 + 0.3, x1 = w / 2 - 0.3, y0 = -h / 2 + 0.3, y1 = h / 2 - 0.3;
  // a night sky cut as a woodcut: black, with white lines gouged out across it
  const skyBox = rectPts(x0, -1.0, x1, y1);
  c.fillStyle = BLK;
  c.fill(pathCm(S, skyBox));
  for (let y = -0.8, k = 0; y < y1 - 0.15; y += 0.24, k++) {
    const pts: P[] = Array.from({ length: 30 }, (_, i) => [x0 + 0.2 + ((x1 - x0 - 0.4) * i) / 29, y + 0.05 * Math.sin(i * 0.9 + k)] as P);
    gouge(c, S, pts, 0.05 + 0.05 * (1 - (y + 1) / (y1 + 1)), k);
  }
  // the moon: a crescent cut clean
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.beginPath();
  c.arc(S.x(-6.4), S.y(3.4), S.s(0.85), 0, Math.PI * 2);
  c.fill();
  c.fillStyle = BLK;
  c.beginPath();
  c.arc(S.x(-6.0), S.y(3.6), S.s(0.75), 0, Math.PI * 2);
  c.fill();
  c.restore();
  // the ground: a black churchyard rise with gouged grass
  const rise: P[] = Array.from({ length: 40 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 39;
    return [x, -1.2 + 0.4 * Math.sin(x * 0.35 + 2)] as P;
  });
  const ground: P[] = [...rise, [x1, y0], [x0, y0]];
  c.fillStyle = BLK;
  c.fill(pathCm(S, ground));
  for (let i = 0; i < 70; i++) {
    const x = x0 + 0.3 + (x1 - x0 - 0.6) * ((i * 0.618) % 1), y = y0 + 0.3 + (2.6 * ((i * 0.381) % 1));
    gouge(c, S, [[x, y], [x + 0.1, y + 0.3]], 0.04, i);
  }
  // the church tower (right) and the yew (left of it), black against the gouged sky with their edges cut light
  const tower = rectPts(5.4, -1.0, 7.0, 3.2);
  c.fillStyle = BLK;
  c.fill(pathCm(S, tower));
  const roof: P[] = [[5.2, 3.2], [7.2, 3.2], [6.2, 4.4]];
  c.fill(pathCm(S, roof));
  gouge(c, S, [[5.55, -0.9], [5.55, 3.1]], 0.05, 3);
  for (let y = -0.4; y < 3.0; y += 0.55) gouge(c, S, [[5.6, y], [6.9, y]], 0.03, Math.round(y * 10));
  gouge(c, S, [[6.0, 1.6], [6.0, 2.4], [6.4, 2.4], [6.4, 1.6]], 0.05, 8);
  const yew = smooth([[2.4, -1.1], [3.5, -1.1], [3.7, 0.6], [3.3, 2.6], [2.95, 3.4], [2.6, 2.6], [2.2, 0.6]], true, 8);
  c.fill(pathCm(S, yew));
  for (let k = 0; k < 14; k++) gouge(c, S, [[2.5 + 0.08 * k, -0.6 + 0.26 * k], [2.75 + 0.06 * k, -0.4 + 0.26 * k]], 0.03, k + 40);
  // headstones and crosses along the rise, cut white with black lettering marks
  const stones = [-8.4, -6.9, -5.1, -3.6, -1.9, 0.0, 1.2];
  stones.forEach((sx, i) => {
    const sy = -1.4 + 0.3 * Math.sin(sx);
    if (i % 2) {
      gouge(c, S, [[sx, sy - 0.8], [sx, sy + 0.8]], 0.16, i);
      gouge(c, S, [[sx - 0.45, sy + 0.35], [sx + 0.45, sy + 0.35]], 0.15, i + 10);
    } else {
      const st: P[] = [[sx - 0.42, sy - 0.8], [sx + 0.42, sy - 0.8], [sx + 0.42, sy + 0.35], [sx, sy + 0.75], [sx - 0.42, sy + 0.35]];
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(pathCm(S, st));
      c.restore();
      outline(c, S, st, 0.05, { woodcut: true });
      burin(c, S, [[sx - 0.2, sy + 0.1], [sx + 0.2, sy + 0.1]], 0.04, { taper: 0.1 });
      burin(c, S, [[sx - 0.2, sy - 0.2], [sx + 0.15, sy - 0.2]], 0.04, { taper: 0.1 });
    }
  });
  // the finish post over the grave (its foot behind the grave on the page): THE WINNER, the laurel, the King's prize
  const px = 6.7, pyB = y0 + 0.2, pyT = 3.0;
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, rectPts(px - 0.18, pyB, px + 0.18, pyT)));
  const board = rectPts(px - 2.3, pyT - 0.2, px + 2.3, pyT + 1.0);
  c.fill(pathCm(S, board));
  c.restore();
  hatch(c, S, pathCm(S, rectPts(px - 0.18, pyB, px + 0.18, pyT)), { box: { x0: px - 0.2, y0: pyB, x1: px + 0.2, y1: pyT }, gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.3 + 0.6 * Math.max(0, (x - px) / 0.18), cross: 2 });
  outline(c, S, rectPts(px - 0.18, pyB, px + 0.18, pyT), 0.03);
  outline(c, S, board, 0.05);
  setType(c, S, E_FINAL.post, { x: px - 2.2, y: pyT + 0.95, w: 4.4, h: 1.1 }, { id: 'gold/final/post', caps: true, size: 0.55, weight: 760, tracking: 0.14, lines: 1 });
  // the laurel wreath hung from the board
  const wr = ellipsePts(px - 1.2, pyT - 1.25, 0.65, 0.65, 40);
  burin(c, S, [...wr, wr[0]], 0.05, { taper: 0 });
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const lx = px - 1.2 + Math.cos(a) * 0.65, ly = pyT - 1.25 + Math.sin(a) * 0.65;
    const leaf = ellipsePts(lx + Math.cos(a + 0.6) * 0.14, ly + Math.sin(a + 0.6) * 0.14, 0.16, 0.06, 10, a + 0.6);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, leaf));
    c.restore();
    outline(c, S, leaf, 0.02);
  }
  burin(c, S, [[px - 1.2, pyT - 0.6], [px - 1.2, pyT - 0.2]], 0.02, { taper: 0 });
  // the prize: a purse on a cord, tagged
  burin(c, S, [[px + 1.2, pyT - 0.2], [px + 1.2, pyT - 0.9]], 0.02, { taper: 0 });
  const purse = smooth([[px + 0.75, pyT - 1.0], [px + 1.65, pyT - 1.0], [px + 1.85, pyT - 1.9], [px + 1.2, pyT - 2.4], [px + 0.55, pyT - 1.9]], true, 8);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, purse));
  c.restore();
  hatch(c, S, pathCm(S, purse), { box: bboxOf(purse), gap: 0.045, angle: 0.5, tone: (x) => 0.2 + 0.6 * Math.max(0, (x - px - 1.2) / 0.6 + 0.2), cross: 0.6 });
  outline(c, S, purse, 0.03);
  const tag = rectPts(px + 2.0, pyT - 2.15, px + 3.9, pyT - 1.25);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, tag));
  c.restore();
  outline(c, S, tag, 0.025);
  burin(c, S, [[px + 1.75, pyT - 1.55], [px + 2.0, pyT - 1.7]], 0.015, { taper: 0 });
  setType(c, S, E_FINAL.prize, { x: px + 2.05, y: pyT - 1.3, w: 1.8, h: 0.8 }, { id: 'gold/final/prize', caps: true, size: 0.22, weight: 700, tracking: 0.06, lines: 2 });
  // the border last, over everything
  borderRules(c, S, { x0, y0, x1, y1 }, { w: 0.08, gap: 0.16 });
}

// ---------------------------------------------------------------- the cloud (a hinged piece over the vision)
function drawCloudPiece(c: CanvasRenderingContext2D, S: Scale) {
  const V = VISION;
  const pts = cloudPts(-V.rx - 0.6, V.rx + 0.6, -V.ry - 0.2, V.ry * 2 + 0.6, 4);
  cloud(c, S, pts, { ink: RED, tone: 0.75, seed: 3 });
  // a banderole across the cloud: IF I GO
  const bw = 5.2, bh = 0.95, by = -0.35;
  const band: P[] = [[-bw / 2, by - bh / 2], [bw / 2, by - bh / 2], [bw / 2, by + bh / 2], [-bw / 2, by + bh / 2]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, band));
  c.restore();
  outline(c, S, band, 0.035, { ink: RED });
  for (const s of [-1, 1]) {
    const tail: P[] = [[s * bw / 2, by + bh / 2], [s * (bw / 2 + 0.8), by + bh * 0.3], [s * (bw / 2 + 0.45), by], [s * (bw / 2 + 0.8), by - bh * 0.45], [s * bw / 2, by - bh / 2]];
    hatch(c, S, pathCm(S, tail), { box: bboxOf(tail), gap: 0.05, angle: 0.6, tone: () => 0.55, cross: 0.4, ink: RED });
    outline(c, S, tail, 0.03, { ink: RED });
  }
  setType(c, S, E_FINAL.cloud, { x: -bw / 2 + 0.2, y: by + bh / 2 - 0.08, w: bw - 0.4, h: bh - 0.16 }, { id: 'gold/final/cloud', caps: true, size: 0.5, weight: 700, tracking: 0.24, lines: 1, ink: RED });
}
function cutCloud(c: CanvasRenderingContext2D, S: Scale) {
  const V = VISION;
  c.fillStyle = '#fff';
  c.fill(pathCm(S, cloudPts(-V.rx - 0.6, V.rx + 0.6, -V.ry - 0.2, V.ry * 2 + 0.6, 4)));
  // the banderole's tails stick out a little past the cloud
  c.fill(pathCm(S, rectPts(-3.5, -0.85, 3.5, 0.15)));
}

/** the sick man, sitting up on a rivet at his hip (a piece of its own on the backdrop) */
function drawSickMan(c: CanvasRenderingContext2D, S: Scale) {
  // drawn lying along +x from the hip (0,0): torso, head on a pillow-less bed, a nightcap; rotates up about the hip
  const torso: P[] = [[0, -0.2], [1.1, -0.22], [1.15, 0.22], [0, 0.24]];
  hatch(c, S, pathCm(S, torso), { box: bboxOf(torso), gap: 0.035, angle: 0, tone: (_x, y) => 0.15 + 0.5 * Math.max(0, -y / 0.22 + 0.2), cross: 2, ink: RED });
  outline(c, S, torso, 0.022, { ink: RED });
  const head = ellipsePts(1.4, 0.02, 0.22, 0.2, 16);
  hatch(c, S, pathCm(S, head), { box: bboxOf(head), gap: 0.03, angle: 0.4, tone: (x, y) => 0.08 + 0.4 * Math.max(0, (x - 1.4) / 0.22 - (y - 0.02) / 0.2), cross: 2, ink: RED });
  outline(c, S, head, 0.022, { ink: RED });
  const cap: P[] = [[1.42, 0.16], [1.65, 0.2], [1.95, 0.42], [1.55, 0.05]];
  outline(c, S, cap, 0.02, { ink: RED });
  // an arm reaching up
  burin(c, S, [[0.9, 0.18], [1.3, 0.55]], 0.06, { taper: 0.1, ink: RED });
}

// ---------------------------------------------------------------- build
export async function buildSplit(book: GdBook, T: ETimes, turnAway: number): Promise<Split> {
  // the page before (glimpsed as the leaf lands): the dialogue's title
  const pre = book.spread('e-pre');
  pre.right.text(E_FINAL.pre.head, { x: -8, y: 9.5, w: 16, h: 2.0 }, { caps: true, size: 1.0, weight: 640, tracking: 0.2, id: 'gold/final/pre-head' });
  pre.right.text(E_FINAL.pre.sub, { x: -7.5, y: 7.0, w: 15, h: 3.2 }, { italic: true, size: 0.62, lines: 3, id: 'gold/final/pre-sub' });
  pre.right.text(E_FINAL.pre.tail, { x: -7.5, y: 1.5, w: 15, h: 1.0 }, { caps: true, size: 0.42, tracking: 0.2, id: 'gold/final/pre-tail' });
  pre.right.text(E_FINAL.pre.who[0], { x: -7.5, y: 0.0, w: 15, h: 1.0 }, { size: 0.5, ink: 'red', id: 'gold/final/pre-who0' });
  pre.right.text(E_FINAL.pre.who[1], { x: -7.5, y: -1.2, w: 15, h: 1.0 }, { size: 0.5, id: 'gold/final/pre-who1' });

  const sp = book.spread('e-split', { px: 92 });
  const L = sp.left, R = sp.right;
  drawLeftPage(L);
  drawRightPage(R);

  // the backdrops: standing folds on each page
  const B = SPOT.backdrop;
  const bdL = book.fold(L, { x: 0.15, y: B.y, w: B.w, h: B.h, px: 92, draw: drawLeftBackdrop, paint: (c, S) => {
    washPath(c, S, rectPts(-B.w / 2 + 0.4, 0.2, B.w / 2 - 0.4, B.h / 2 - 0.4), '#9DB6D8', { alpha: 0.35, stray: 0.2 });
    washPath(c, S, rectPts(-B.w / 2 + 0.4, -B.h / 2 + 0.4, B.w / 2 - 0.4, 0.4), GD.verdigris, { alpha: 0.32, stray: 0.25, seed: 2 });
    washPath(c, S, ellipsePts(VISION.x, VISION.y, VISION.rx, VISION.ry, 40), GD.ochre, { alpha: 0.42, stray: 0.15, seed: 5 });
  } });
  const bdR = book.fold(R, { x: -0.15, y: B.y, w: B.w, h: B.h, px: 92, draw: drawRightBackdrop, paint: (c, S) => {
    washPath(c, S, rectPts(-B.w / 2 + 0.4, -B.h / 2 + 0.4, B.w / 2 - 0.4, -0.8), GD.verdigris, { alpha: 0.22, stray: 0.25, seed: 8 });
  } });
  // the cloud: hinged along its top edge on the left backdrop (it swings up toward the reader on "feed")
  const V = VISION;
  const cw = V.rx * 2 + 1.6, ch = V.ry * 2 + 1.4;
  const cloudP = book.piece(cw, ch, { px: 90, draw: drawCloudPiece, paint: (c, S) => washPath(c, S, cloudPts(-V.rx - 0.6, V.rx + 0.6, -V.ry - 0.2, V.ry * 2 + 0.6, 4), '#C9D3E2', { alpha: 0.5, stray: 0.1 }), cut: cutCloud });
  // the piece is drawn round its centre (= the vision's centre); it hangs from a pivot along its top edge
  const cloudHinge = new THREE.Group();
  cloudHinge.position.set(V.x, V.y + ch / 2, 0.04);
  {
    const geo = new THREE.PlaneGeometry(cw, ch);
    geo.translate(0, -ch / 2, 0);
    const f = new THREE.Mesh(geo, cloudP.front), b = new THREE.Mesh(geo, cloudP.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      if (cloudP.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: cloudP.cutT, alphaTest: 0.5 });
      cloudHinge.add(m);
    }
  }
  // the backdrop's hinge frame: plane geometry translated up by h/2 (the fold's base at the hinge)
  const cloudMount = new THREE.Group();
  cloudMount.position.set(0, B.h / 2, 0);
  cloudMount.add(cloudHinge);
  bdL.hinge.add(cloudMount);
  // the sick man on his rivet (left backdrop, in the vision's sickbed)
  const sick = book.piece(2.2, 1.0, { px: 120, draw: (c, S) => {
    c.save();
    drawSickMan(c, { ...S, x: (x: number) => S.x(x - 1.0), y: (y: number) => S.y(y) });
    c.restore();
  }, cut: (c, S) => {
    c.fillStyle = '#fff';
    c.fill(pathCm(S, [[-1.0, -0.26], [0.2, -0.26], [0.2, 0.3], [0.85, 0.65], [1.05, 0.5], [-1.0, 0.3]]));
  } });
  const sickPivot = new THREE.Group();
  sickPivot.position.set(V.x + 3.1 - 1.1, V.y - 0.65 + 0.55 + 0.05 + B.h / 2, 0.05);
  {
    const geo = new THREE.PlaneGeometry(2.2, 1.0);
    geo.translate(1.0, 0, 0);
    const f = new THREE.Mesh(geo, sick.front), b = new THREE.Mesh(geo, sick.back);
    for (const m of [f, b]) {
      m.castShadow = true;
      if (sick.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: sick.cutT, alphaTest: 0.5 });
      sickPivot.add(m);
    }
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0xb08a40, metalness: 0.8, roughness: 0.35 }));
    rivet.rotation.x = Math.PI / 2;
    rivet.position.z = 0.02;
    sickPivot.add(rivet);
    book.adopt(sickPivot);
  }
  bdL.hinge.add(sickPivot);

  // the figures
  const fig = (role: 'brother' | 'sister' | 'alchemist', spot: { x: number; y: number; h: number; variant?: number }, page: GdPage, facing: 1 | -1) => {
    const f = new GdFigure({ role, variant: spot.variant ?? 0, height: spot.h, facing, raised: 0 });
    page.mount(spot.x, spot.y).add(f.group);
    book.adopt(f.group);
    return f;
  };
  const brother = fig('brother', SPOT.brother, L, 1);
  const rivalA = fig('alchemist', SPOT.rivalA, L, 1);
  const rivalB = fig('alchemist', SPOT.rivalB, L, 1);
  const sister = fig('sister', SPOT.sister, R, -1);
  // Death: a free woodcut figure on a fold of my own (raised off the page on "Death")
  const death = await GdDeath.create({ book, scale: SPOT.death.scale, facing: -1 });
  const deathHinge = new THREE.Group();
  deathHinge.add(death.group);
  R.mount(SPOT.death.x, SPOT.death.y, 0.01).add(deathHinge);
  const deathTab = contactShadow(2.4, 0.9, false, 0.3, -0.005);
  deathHinge.parent!.add(deathTab);

  // the gutter's slip on its easel (in the book's own frame, standing on the road where the pages meet)
  const prot = await GdProtons.create({ book, size: SPOT.card.size });
  const card = new THREE.Group();
  const cardTilt = new THREE.Group();
  card.add(cardTilt);
  const C = { cy: -1.45, h: 5.75 };
  const lift = -(C.cy - C.h / 2) * SPOT.card.size;
  prot.group.position.set(0, lift, 0.02);
  cardTilt.add(prot.group);
  // the easel: two paper struts behind the slip and a foot-tab across the gutter
  {
    const strutMat = new THREE.MeshStandardMaterial({ color: 0xe6d9b8, roughness: 0.92, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.9, lift * 0.85);
      g.translate(0, lift * 0.42, 0);
      const s = new THREE.Mesh(g, strutMat);
      s.position.set(sx * 1.2, 0, -0.01);
      s.rotation.x = -0.42;
      s.castShadow = true;
      cardTilt.add(s);
    }
    book.adopt(cardTilt);
  }
  const gutterAt = book.surfacePoint(1, -10.85, SPOT.card.y, 0.05);
  book.group.updateMatrixWorld(true);
  book.group.worldToLocal(gutterAt);
  card.position.copy(gutterAt).setX(0);
  card.add(contactShadow(4.6, 1.2, false, 0.32, 0.001).rotateX(-Math.PI / 2));
  book.group.add(card);

  // ---------- the choreography (word times)
  const land = T.finalStart - LAND.before + LAND.dur;
  brother.raise(land - 0.15, RISE.brother);
  brother.pose(T.if - 0.1, 'boast', 0.45, 'spring');
  brother.sing(T.if, T.willEnd);
  rivalA.raise(T.someone - 0.12, RISE.rival);
  rivalA.pose(T.someone + 0.3, 'fist', 0.4, 'spring');
  brother.pose(T.someone + 0.1, 'point', 0.4);
  brother.pose(T.willEnd + 0.1, 'rest', 0.6);
  sister.raise(T.willEnd + 0.15, RISE.sister);
  sister.pose(T.there1 - 0.05, 'stop', 0.4, 'spring');
  sister.sing(T.there1, T.death1End);
  death.pose(T.there1, { armN: 0.4, head: 0 }, 0.3);
  rivalB.raise(T.worse - 0.1, RISE.rival);
  rivalB.pose(T.worse + 0.3, 'boast', 0.45, 'spring');
  brother.sing(T.somebody, T.skillEnd);
  brother.pose(T.half - 0.05, 'point', 0.35, 'spring');
  brother.pose(T.skillEnd + 0.1, 'fist', 0.5);
  sister.pose(T.death1End + 0.1, 'rest', 0.6);
  sister.sing(T.there2, T.death2End);
  sister.pose(T.there2 - 0.05, 'plead', 0.4);
  death.dance(T.winner2 - 0.1, T.death2End + 0.2, { step: 0.4, amp: 1.1 });
  rivalA.lower(T.death2 - 0.05, 0.45);
  rivalB.lower(T.death2 + 0.12, 0.45);
  brother.sing(T.with, T.illEnd);
  brother.pose(T.feed - 0.1, 'present', 0.45, 'spring');
  sister.sing(T.you, T.hopeEnd);
  sister.pose(T.how - 0.2, 'point', 0.35, 'spring');
  brother.pose(T.illEnd + 0.15, 'rest', 0.6);
  sister.pose(T.hopeEnd + 0.2, 'plead', 0.5);
  brother.sing(T.there3, T.death3End);
  sister.sing(T.there3, T.death3End);
  brother.pose(T.there3, 'plead', 0.5);
  death.pose(T.death3 - 0.2, { armN: 2.5, armF: 0.6, head: 0.15, lean: -0.05 }, 0.45);
  // say: mouths on words
  const words = (a: number, b: number) => [{ t0: a, t1: b }];
  void words;
  // fold everything flat before the turn
  const f0 = turnAway - FOLD.lead;
  for (const f of [brother, sister]) f.lower(f0, FOLD.dur);

  const deathUp = (t: number) => minJerk(seg(t, T.death1 - 0.2, T.death1 - 0.2 + RISE.death)) * (1 - minJerk(seg(t, f0 + 0.1, f0 + 0.1 + FOLD.dur)));
  const cardUp = (t: number) => minJerk(seg(t, land - 0.05, land - 0.05 + RISE.card)) * (1 - minJerk(seg(t, f0 + 0.15, f0 + 0.15 + FOLD.dur)));
  const bdUp = (t: number) => minJerk(seg(t, land - 0.3, land + 0.45)) * (1 - minJerk(seg(t, f0 + 0.2, f0 + 0.2 + FOLD.dur)));
  const cloudOpen = (t: number) => CLOUD.open * minJerk(seg(t, T.feed - CLOUD.lead, T.feed - CLOUD.lead + CLOUD.dur)) * (1 - minJerk(seg(t, T.hope, T.hope + CLOUD.closeDur)));
  const sickUp = (t: number) => SICK.angle * minJerk(seg(t, T.cure, T.cure + SICK.dur)) * (1 - minJerk(seg(t, T.hope, T.hope + CLOUD.closeDur)));

  // fixed look-at points (world), from the spots (not live poses)
  const P = {
    brother: L.point(SPOT.brother.x, SPOT.brother.y, 0),
    rivals: L.point(-3.2, -6.0, 0),
    sister: R.point(SPOT.sister.x, SPOT.sister.y, 0),
    death: R.point(SPOT.death.x + 1.5, SPOT.death.y - 1, 0),
    card: book.group.localToWorld(card.position.clone()),
    cloud: L.point(V.x, B.y, 0),
    spread: L.point(11, -4, 0).lerp(R.point(-11, -4, 0), 0.5),
  };

  return {
    brother,
    sister,
    rivals: [rivalA, rivalB],
    death,
    turnAway,
    at(name: string) {
      const p = (P as Record<string, THREE.Vector3>)[name] ?? P.spread;
      return p.clone();
    },
    update(t: number) {
      const shown = book.shown(t);
      const onSplit = shown.to.name === 'e-split' || shown.from.name === 'e-split';
      for (const f of [brother, sister, rivalA, rivalB]) f.update(t);
      death.update(t);
      deathHinge.rotation.x = (Math.PI / 2) * deathUp(t);
      deathTab.visible = deathUp(t) > 0.02;
      bdL.set(bdUp(t));
      bdR.set(bdUp(t));
      cloudHinge.rotation.x = -cloudOpen(t);
      sickPivot.rotation.z = sickUp(t);
      const cu = cardUp(t);
      cardTilt.rotation.x = -(Math.PI / 2) * (1 - cu);
      card.visible = onSplit && cu > 0.001 && !(shown.from !== shown.to && shown.u < 1 && shown.to.name !== 'e-split' && cu < 0.02);
      void clamp01;
    },
  };
}
