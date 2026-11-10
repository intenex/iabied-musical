import * as THREE from 'three';
import { GdBook, BOOK_SIZE, INKC, contactShadow, vnoise2, type GdPage, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, bboxOf, washPath, borderRules, gouge, type P } from '../../../heroes/gd-print.ts';
import { GdFigure } from '../../../heroes/gd-figures.ts';
import { GdDeath } from '../../../heroes/gd-death.ts';
import { GdProtons } from '../../../heroes/gd-crucible.ts';
import { clamp01, seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { E_FINAL, A_BOOK } from '../copy.ts';
import { GD } from '../palette.ts';
import { furniture, groundStipple } from './e-art.ts';
import { drawLeftBackdrop, paintLeftBackdrop, buildVision, VISION } from './e-vision.ts';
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
  card: { y: -6.9, size: 1.25, raise: 1.0 },
};
/**
 * the slip's easel across the gutter (cm; sweep 7, defect 18): the pages rise out of the gutter (1.1 cm on the right,
 * 1.45 on the thicker left within the foot's span), so the easel's hinge sits `clear` above the highest page point
 * under it and its foot is a card band cut to the gutter's own curve (sampled from the book), standing on both pages:
 * `band` its height above the hinge, `slipIn` how far the slip's foot stands above the hinge, tucked behind the band.
 * Folded flat, it bridges the gutter level; it swings up clear of the pages (the struts fold against its back).
 */
const EASEL = { clear: 0.12, band: 0.3, slipIn: 0.05 };
/** the easel's struts lean back this far (rad) once it stands (folded flat against the slip's back while it lies) */
const STRUT_LEAN = 0.42;
/** the reader's note on the road beside the slip (right page cm: x, y = top-left), written on "how" */
export const NOTE_BOX = { x: -10.0, y: -7.3, w: 8.2, h: 1.7 };
/**
 * the leaf lands this long into the section (the turn started before the cut); curl: it carries the backdrop's left
 * half and the vision folded flat on its back, so it turns as stiff card (sweep 7, defect 18: with the book's usual
 * curl, 1, the flat folds stood off the bending leaf and crossed it and the page, 173.6-174.0, 52-61 px)
 */
export const LAND = { before: 0.35, dur: 0.85, curl: 0 };
/** rises (s): the brother as his page lands; the rivals on "someone" / "worse"; the sister as the camera arrives; Death on "Death" */
const RISE = { brother: 0.6, rival: 0.45, sister: 0.55, death: 0.6, card: 0.5 };
/** everything folds flat before the page turns away, this long before the turn and over this long; the backdrops and
 * the mound fold first, the figures `figs` s after them and Death and the slip as before (sweep 7: the brother and the
 * sister fell back while the backdrops still stood and their heads cut through them, 194.83-195.0, 0.5 cm) */
export const FOLD = { lead: 1.25, dur: 0.6, figs: 0.15 };
/** the brother rises this long before his page lands, with the backdrops (0.3 s before): he swings up in front of them
 * (rising after them, his head cut 0.67 cm into the left backdrop as it rose, 173.83-174.0) */
const BROTHER_RISE_AT = 0.3;
/** the flat left backdrop hides under the fold-out's landing leaf past this much of the turn (linear, 0..1) */
const BD_COVER_U = 0.7;
/**
 * the figures that come up on a word after the backdrops stand (the rivals on "someone" / "worse", the sister as the
 * camera arrives) and Death (on "Death") slide up out of a slit cut in the road, a pull-tab like the rocket's engineer:
 * lying flat on a fold they reached past the backdrops' base (y -0.9) with their heads under the standing backdrop and
 * rose up through it (sweep 7; the user's "heads buried under the page"). They go back down their slits when they leave:
 * the rivals on "Death" (two of the three Deaths: they lose), the sister and Death in the fold-down. `extra`: the slit's
 * length over the figure's width (cm); `ink`: the cut's hairline (cm)
 */
const SLIT = { extra: 0.35, ink: 0.045 };
/** the cloud doors part on "feed" (lead, duration) and close again on "hope" */
const CLOUD = { lead: 0.2, dur: 0.6, closeDur: 0.9 };
/** the sick man sits up on "cure" (duration) */
const SICK = { dur: 0.5 };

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
/** red ink prints lighter than black (and the candle rakes the brother's page): its lines are cut this much heavier */
const RED_WEIGHT = 1.9;

/** the road on a page (plan view: verges, ruts, stones); x0..x1 page cm; ink per page */
function road(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, ink: string, seed: number) {
  const { y0, y1 } = SPOT.road;
  const K = ink === RED ? RED_WEIGHT : 1;
  const edge = (y: number, k: number): P[] => Array.from({ length: 60 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 59;
    return [x, y + 0.18 * Math.sin(x * 0.7 + k) + 0.08 * Math.sin(x * 2.3 + k * 2)];
  });
  const top = edge(y1, seed), bot = edge(y0, seed + 3);
  // the verges: stippled grass, tufts
  groundStipple(c, S, [...top, [x1, y1 + 2.0], [x0, y1 + 2.0]], 0.35 * K, { ink, seed });
  groundStipple(c, S, [...bot, [x1, y0 - 1.6], [x0, y0 - 1.6]], 0.3 * K, { ink, seed: seed + 1 });
  for (let i = 0; i < 26; i++) {
    const x = x0 + 0.5 + (x1 - x0 - 1) * ((i * 0.618 + seed * 0.1) % 1);
    const up = i % 2 === 0;
    const y = up ? y1 + 0.3 + 1.3 * ((i * 0.37) % 1) : y0 - 0.3 - 1.0 * ((i * 0.53) % 1);
    for (let k = -2; k <= 2; k++) burin(c, S, [[x + k * 0.06, y], [x + k * 0.12, y + 0.35 + 0.1 * Math.abs(k % 2)]], 0.025 * K, { taper: 0.5, ink });
  }
  // the road's edges and its ruts; a light tone of dust; stones
  burin(c, S, top, 0.05 * K, { taper: 0.02, ink });
  burin(c, S, bot, 0.06 * K, { taper: 0.02, ink });
  for (const ry of [y0 + 1.6, y0 + 2.1, y1 - 2.1, y1 - 1.6]) burin(c, S, edge(ry, seed + ry).map(([x, y]) => [x, y] as P), 0.022 * K, { taper: 0.05, jitter: 0.03, seed: Math.round(ry * 10), ink });
  const band: P[] = [...top, ...bot.slice().reverse()];
  hatch(c, S, pathCm(S, band), { box: bboxOf(band), gap: 0.11, angle: 0.02, tone: (x, y) => (0.06 + 0.1 * Math.abs(Math.sin(x * 0.5 + y))) * K, cross: 2, third: 2, ink });
  for (let i = 0; i < 18; i++) {
    const x = x0 + 0.4 + (x1 - x0 - 0.8) * ((i * 0.381 + seed * 0.07) % 1), y = y0 + 0.5 + (y1 - y0 - 1) * ((i * 0.713) % 1);
    const st = ellipsePts(x, y, 0.16 + 0.08 * ((i * 7) % 3), 0.1, 10);
    hatch(c, S, pathCm(S, st), { box: bboxOf(st), gap: 0.035, angle: 0.8, tone: () => Math.min(0.9, 0.55 * K), cross: 2, ink });
    outline(c, S, st, 0.02 * K, { ink });
  }
}

/**
 * the pages' captions at their feet ("His reasons: …", "Her answer: …"), boxes in page cm (x, y = top-left). (sweep 9,
 * critic #17) Across the page, 18.8 cm, the final's low close shots cut them by the frame's edges (9:16 "r: whoever wins
 * the race…", "Her answer: whoev"; 16:9 at 179 "…the road ends in"): now narrower, in up to three lines, inside every
 * shot that shows them: the left one toward the gutter under the brother (`l`), the right one under the sister and Death
 * (`r`); 9:16 narrower still (`lP`, `rP`). `portrait` is set by buildSplit
 */
const CAPS = {
  portrait: false,
  l: { x: -4.6, y: -12.4, w: 13.6, h: 2.0 },
  r: { x: -6.8, y: -12.4, w: 13.6, h: 2.0 },
  lP: { x: -0.4, y: -12.3, w: 10.6, h: 2.2 },
  rP: { x: -5.4, y: -12.3, w: 10.6, h: 2.2 },
  left() {
    return this.portrait ? this.lP : this.l;
  },
  right() {
    return this.portrait ? this.rP : this.r;
  },
};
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
  page.text(E_FINAL.capL, CAPS.left(), { italic: true, size: 0.45, lines: 3, ink: 'red', weight: 560, id: 'gold/final/capL' });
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
    // the grave: a pit cut into the turf, drawn as the engraver would show a hole seen from the road: its far wall lit
    // (courses of earth), its floor and near side in deep shadow, its side walls raking in, a lip of turf round it
    const pit = rectPts(G.x0, G.y0, G.x1, G.y1);
    groundStipple(c, S, [[G.x0 - 1.0, G.y0 - 1.2], [10.6, G.y0 - 1.2], [10.6, G.y1 + 1.6], [G.x0 - 1.0, G.y1 + 1.6]], 0.5, { seed: 9 });
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pit));
    c.restore();
    const inset = 0.7, wallH = (G.y1 - G.y0) * 0.42;
    const floorPts: P[] = [[G.x0 + inset, G.y0], [G.x1 - inset, G.y0], [G.x1 - inset, G.y1 - wallH], [G.x0 + inset, G.y1 - wallH]];
    const farWall: P[] = [[G.x0, G.y1], [G.x1, G.y1], [G.x1 - inset, G.y1 - wallH], [G.x0 + inset, G.y1 - wallH]];
    const wallL: P[] = [[G.x0, G.y0], [G.x0 + inset, G.y0], [G.x0 + inset, G.y1 - wallH], [G.x0, G.y1]];
    const wallR: P[] = [[G.x1 - inset, G.y0], [G.x1, G.y0], [G.x1, G.y1], [G.x1 - inset, G.y1 - wallH]];
    // the far wall: lit earth in courses, stones
    hatch(c, S, pathCm(S, farWall), { box: bboxOf(farWall), gap: 0.07, angle: 0.02, tone: (_x, y) => 0.25 + 0.3 * ((G.y1 - y) / wallH), cross: 2, jitter: 0.02 });
    for (let k = 1; k < 5; k++) burin(c, S, [[G.x0 + 0.15 * k, G.y1 - k * wallH / 5], [G.x1 - 0.15 * k, G.y1 - k * wallH / 5 + 0.04]], 0.03, { taper: 0.2, jitter: 0.03, seed: k });
    // the side walls in half shadow, the left darker (the candle is behind the far left)
    hatch(c, S, pathCm(S, wallL), { box: bboxOf(wallL), gap: 0.06, angle: 1.2, tone: () => 0.62, cross: 0.55 });
    hatch(c, S, pathCm(S, wallR), { box: bboxOf(wallR), gap: 0.06, angle: -1.2, tone: () => 0.45, cross: 0.6 });
    // the floor: deep shadow, crossed and re-crossed
    hatch(c, S, pathCm(S, floorPts), { box: bboxOf(floorPts), gap: 0.055, angle: 0.3, tone: (_x, y) => 0.95 - 0.15 * ((y - G.y0) / (G.y1 - wallH - G.y0)), cross: 0.3, third: 0.5 });
    for (const q of [farWall, wallL, wallR, floorPts]) outline(c, S, q, 0.025);
    // the lip: a heavy edge, turf tufts hanging over it
    burin(c, S, [...pit, pit[0]], 0.09, { taper: 0, jitter: 0.03, seed: 4 });
    for (let x = G.x0 + 0.1; x < G.x1; x += 0.22) burin(c, S, [[x, G.y1 + 0.05], [x + 0.06, G.y1 - 0.22 - 0.1 * ((x * 7) % 1)]], 0.03, { taper: 0.5 });
  });
  page.text(E_FINAL.capR, CAPS.right(), { italic: true, size: 0.45, lines: 3, id: 'gold/final/capR' });
  page.paint((c, S) => {
    washPath(c, S, rectPts(-11, SPOT.road.y1, 10.5, SPOT.road.y1 + 2.0), GD.verdigris, { alpha: 0.24, stray: 0.25, seed: 5 });
    washPath(c, S, rectPts(-11, SPOT.road.y0 - 1.6, G.x0 - 1.2, SPOT.road.y0), GD.verdigris, { alpha: 0.2, stray: 0.25, seed: 6 });
    washPath(c, S, rectPts(G.x0 - 1.2, G.y0 - 2.2, G.x1 + 1.2, G.y0), '#7A5A3A', { alpha: 0.35, stray: 0.2, seed: 7 });
  });
}

// ---------------------------------------------------------------- the backdrops
/** value noise for the woodcut's cuts */
const vn = (a: number, b: number) => vnoise2(a * 0.73, b * 0.61, 7);
/** the sister's backdrop (black, a woodcut): a night churchyard, the church tower, a yew, the finish post over the grave */
function drawRightBackdrop(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = SPOT.backdrop;
  const x0 = -w / 2 + 0.3, x1 = w / 2 - 0.3, y0 = -h / 2 + 0.3, y1 = h / 2 - 0.3;
  // a night sky cut as a woodcut: black, white lines gouged across it, each cut swelling and breaking off, ringed round
  // the moon, a few stars; the cuts thin out toward the top (the darkest sky)
  const skyBox = rectPts(x0, -1.0, x1, y1);
  c.fillStyle = BLK;
  c.fill(pathCm(S, skyBox));
  const mx = -6.4, my = 3.3;
  for (let y = -0.75, k = 0; y < y1 - 0.12; y += 0.2, k++) {
    let x = x0 + 0.15 + 0.6 * vn(k, 1);
    while (x < x1 - 0.2) {
      const len = 0.8 + 2.6 * vn(k, x);
      const xe = Math.min(x1 - 0.15, x + len);
      const pts: P[] = [];
      for (let xx = x; xx <= xe; xx += 0.12) {
        // the lines bow round the moon
        const d = Math.hypot(xx - mx, y - my);
        const bow = d < 2.6 ? (2.6 - d) * 0.35 * Math.sign(y - my) : 0;
        pts.push([xx, y + bow + 0.04 * Math.sin(xx * 1.3 + k)]);
      }
      const wv = (0.035 + 0.06 * (1 - (y + 1) / (y1 + 1))) * (0.6 + 0.8 * vn(k, x * 3));
      if (pts.length > 1 && Math.hypot(x - mx, y - my) > 1.0) gouge(c, S, pts, wv, k * 31 + Math.round(x * 10));
      x = xe + 0.25 + 0.7 * vn(k + 3, x);
    }
  }
  // the moon: a crescent cut clean, a ring of light round it
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.beginPath();
  c.arc(S.x(mx), S.y(my), S.s(0.8), 0, Math.PI * 2);
  c.fill();
  c.fillStyle = BLK;
  c.beginPath();
  c.arc(S.x(mx + 0.38), S.y(my + 0.22), S.s(0.7), 0, Math.PI * 2);
  c.fill();
  c.restore();
  const halo = ellipsePts(mx, my, 1.15, 1.15, 48);
  gouge(c, S, [...halo, halo[0]], 0.025, 3);
  for (const [sx, sy] of [[-2.2, 4.1], [1.5, 3.7], [4.6, 4.4], [-8.4, 1.6], [-3.6, 2.2], [8.4, 3.6], [0.2, 4.6]] as P[]) {
    gouge(c, S, [[sx - 0.13, sy], [sx + 0.13, sy]], 0.04, 1);
    gouge(c, S, [[sx, sy - 0.13], [sx, sy + 0.13]], 0.04, 2);
  }
  // the ground: a black churchyard rise with gouged grass
  const rise: P[] = Array.from({ length: 40 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 39;
    return [x, -1.2 + 0.4 * Math.sin(x * 0.35 + 2)] as P;
  });
  const ground: P[] = [...rise, [x1, y0], [x0, y0]];
  c.fillStyle = BLK;
  c.fill(pathCm(S, ground));
  gouge(c, S, rise, 0.05, 9);
  for (let i = 0; i < 90; i++) {
    const x = x0 + 0.3 + (x1 - x0 - 0.6) * ((i * 0.618) % 1), y = y0 + 0.3 + (2.6 * ((i * 0.381) % 1));
    gouge(c, S, [[x, y], [x + 0.08, y + 0.28]], 0.035, i);
  }
  // the church tower (right) and the yew: black against the sky, their edges and courses cut light
  const tower = rectPts(5.4, -1.0, 7.0, 3.0);
  const roof: P[] = [[5.15, 3.0], [7.25, 3.0], [6.2, 4.3]];
  for (const q of [tower, roof]) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, q));
    c.restore();
    c.fillStyle = BLK;
    c.fill(pathCm(S, q));
  }
  // a white keyline round tower and roof (the block cut away round them)
  gouge(c, S, [[5.3, -0.9], [5.3, 3.05], [5.05, 3.05], [6.2, 4.4], [7.35, 3.05], [7.1, 3.05], [7.1, -0.9]], 0.06, 4);
  for (let y = -0.5; y < 2.9; y += 0.45) gouge(c, S, [[5.6, y], [6.8, y]], 0.025, Math.round(y * 10));
  gouge(c, S, [[6.0, 1.5], [6.0, 2.3], [6.4, 2.3], [6.4, 1.5], [6.0, 1.5]], 0.05, 8);
  for (let k = 0; k < 8; k++) gouge(c, S, [[5.3 + 0.12 * k, 3.15 + 0.13 * k], [7.1 - 0.12 * k, 3.15 + 0.13 * k]], 0.022, 60 + k);
  const yew = smooth([[2.3, -1.1], [3.5, -1.1], [3.8, 0.6], [3.35, 2.4], [2.95, 3.3], [2.55, 2.4], [2.1, 0.6]], true, 8);
  c.fillStyle = BLK;
  c.fill(pathCm(S, yew));
  gouge(c, S, [...yew, yew[0]], 0.05, 12);
  for (let k = 0; k < 16; k++) gouge(c, S, [[2.5 + 0.03 * k, -0.7 + 0.24 * k], [2.85 + 0.03 * k, -0.55 + 0.24 * k]], 0.03, k + 40);
  // headstones and crosses along the rise, cut white with a black inscription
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
  // the tag hung under the purse on a string: THE KING'S PRIZE
  const tag = rectPts(px + 0.25, pyT - 3.45, px + 2.35, pyT - 2.6);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, tag));
  c.restore();
  outline(c, S, tag, 0.025);
  burin(c, S, [[px + 1.2, pyT - 2.4], [px + 1.3, pyT - 2.6]], 0.015, { taper: 0 });
  setType(c, S, E_FINAL.prize, { x: px + 0.32, y: pyT - 2.66, w: 1.96, h: 0.74 }, { id: 'gold/final/prize', caps: true, size: 0.22, min: 0.1, weight: 700, tracking: 0.05, lines: 2 });
  // the border last, over everything
  borderRules(c, S, { x0, y0, x1, y1 }, { w: 0.08, gap: 0.16 });
}

/** the mound of earth over the grave's far side: woodcut clods and a spade (a fold, cm round its centre, base at −h/2) */
const MOUND: P[] = smooth([[-3.15, -1.3], [-2.6, -0.2], [-1.4, 0.55], [0.2, 0.8], [1.6, 0.35], [2.7, -0.4], [3.15, -1.3]], false, 10);
function drawMound(c: CanvasRenderingContext2D, S: Scale) {
  const body: P[] = [...MOUND, [3.15, -1.3]];
  c.fillStyle = BLK;
  c.fill(pathCm(S, body));
  // clods and stones cut white out of the black
  for (let i = 0; i < 26; i++) {
    const x = -2.6 + 5.2 * ((i * 0.618) % 1), y = -1.1 + 1.5 * ((i * 0.381) % 1) * (1 - Math.abs(x) / 3.4);
    gouge(c, S, [[x - 0.12, y], [x + 0.1, y + 0.04]], 0.05, i);
  }
  for (let k = 0; k < 5; k++) gouge(c, S, MOUND.slice(2 + k, 8 + k).map(([x, y]) => [x * (0.85 - k * 0.12), y - 0.18 - k * 0.2] as P), 0.04, 50 + k);
  // the spade: a haft and a blade stuck in the earth
  const hx = 1.5;
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, [[hx - 0.09, 0.0], [hx + 0.09, 0.0], [hx + 0.48, 1.3], [hx + 0.3, 1.3]]));
  c.restore();
  burin(c, S, [[hx, 0.0], [hx + 0.42, 1.3]], 0.14, { taper: 0 });
  burin(c, S, [[hx + 0.18, 1.25], [hx + 0.62, 1.22]], 0.12, { taper: 0 });
  const blade: P[] = [[hx - 0.3, 0.1], [hx + 0.3, 0.1], [hx + 0.24, -0.5], [hx - 0.24, -0.5]];
  c.fillStyle = BLK;
  c.fill(pathCm(S, blade));
  gouge(c, S, [[hx - 0.18, 0.0], [hx - 0.14, -0.38]], 0.04, 7);
}
function cutMound(c: CanvasRenderingContext2D, S: Scale) {
  c.fillStyle = '#fff';
  c.fill(pathCm(S, [...MOUND, [3.15, -1.3]]));
  c.fill(pathCm(S, [[1.3, -0.6], [1.75, -0.6], [2.25, 1.35], [2.25, 1.4], [1.6, 1.4], [1.3, 0.1]]));
}

// ---------------------------------------------------------------- build
export async function buildSplit(book: GdBook, T: ETimes, turnAway: number): Promise<Split> {
  CAPS.portrait = book.cin.portrait;
  // the page before (glimpsed as the leaf lands): the dialogue's title
  const pre = book.spread('e-pre');
  pre.right.text(E_FINAL.pre.head, { x: -8, y: 9.5, w: 16, h: 2.0 }, { caps: true, size: 1.0, weight: 640, tracking: 0.2, id: 'gold/final/pre-head' });
  pre.right.text(E_FINAL.pre.sub, { x: -7.5, y: 7.0, w: 15, h: 3.2 }, { italic: true, size: 0.62, lines: 3, id: 'gold/final/pre-sub' });
  pre.right.text(E_FINAL.pre.tail, { x: -7.5, y: 1.5, w: 15, h: 1.0 }, { caps: true, size: 0.42, tracking: 0.2, id: 'gold/final/pre-tail' });
  pre.right.text(E_FINAL.pre.who[0], { x: -7.5, y: 0.0, w: 15, h: 1.0 }, { size: 0.5, ink: 'red', id: 'gold/final/pre-who0' });
  pre.right.text(E_FINAL.pre.who[1], { x: -7.5, y: -1.2, w: 15, h: 1.0 }, { size: 0.5, id: 'gold/final/pre-who1' });
  furniture(pre.left, A_BOOK.runningHead[0], '110', 'gold/final/preL');
  pre.left.text(E_FINAL.pre.argument, { x: -8.5, y: 11.5, w: 17, h: 9 }, { italic: true, size: 0.62, lines: 8, align: 'left', id: 'gold/final/pre-argument' });

  const sp = book.spread('e-split', { px: 92 });
  const L = sp.left, R = sp.right;
  drawLeftPage(L);
  drawRightPage(R);

  // the backdrops: standing folds on each page
  const B = SPOT.backdrop;
  const bdL = book.fold(L, { x: 0.15, y: B.y, w: B.w, h: B.h, px: 92, draw: (c, S) => drawLeftBackdrop(c, S, B), paint: (c, S) => paintLeftBackdrop(c, S, B) });
  const bdR = book.fold(R, { x: -0.15, y: B.y, w: B.w, h: B.h, px: 92, draw: drawRightBackdrop, paint: (c, S) => {
    washPath(c, S, rectPts(-B.w / 2 + 0.4, -B.h / 2 + 0.4, B.w / 2 - 0.4, -0.8), GD.verdigris, { alpha: 0.22, stray: 0.25, seed: 8 });
  } });
  // the grave's mound of turned earth, standing up behind the pit (a little fold), a spade stuck in it
  const G = SPOT.grave;
  const mound = book.fold(R, { x: (G.x0 + G.x1) / 2 + 0.3, y: G.y1 + 0.35, w: 6.4, h: 2.6, px: 110, draw: drawMound, cut: cutMound });
  // the vision's cloud doors and the sick man, riding the left backdrop
  const vision = buildVision(book, bdL.hinge, B);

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
  /** a figure that slides up out of its slit at t0 over dur (wholly under the page before) */
  const slitUp = (f: GdFigure, t0: number, dur: number) => {
    f.setRaised(1).sink(-1e9, 0.001).sink(t0, dur, -(f.size.h + 0.3));
  };
  // the slits: a hairline cut across the road at each one's feet
  const slit = (page: GdPage, x: number, y: number, w: number) => {
    const pts: P[] = [];
    for (let i = 0; i <= 8; i++) pts.push([x - w / 2 + (w * i) / 8, y - 0.012 * Math.sin((Math.PI * i) / 8)]);
    page.draw((c, S) => burin(c, S, pts, SLIT.ink, { taper: 0.1 }));
  };
  for (const [page, spot, f] of [[L, SPOT.rivalA, rivalA], [L, SPOT.rivalB, rivalB], [R, SPOT.sister, sister]] as [GdPage, { x: number; y: number }, GdFigure][]) {
    slit(page, spot.x, spot.y, f.size.w + SLIT.extra);
  }
  // Death: a free woodcut figure standing on his own; he slides up out of the earth through a slit on "Death" (SLIT)
  const death = await GdDeath.create({ book, scale: SPOT.death.scale, facing: -1 });
  // (measured in his own frame, before he is mounted: y up his figure, his feet at 0)
  const deathBox = new THREE.Box3().setFromObject(death.group);
  const deathHinge = new THREE.Group();
  deathHinge.add(death.group);
  R.mount(SPOT.death.x, SPOT.death.y, 0.01).add(deathHinge);
  const deathTab = contactShadow(2.4, 0.9, false, 0.3, -0.005);
  /** how far Death slides down under the page (his whole height and a little), and his slit in the road */
  const deathDepth = deathBox.max.y + 0.3;
  slit(R, SPOT.death.x, SPOT.death.y, deathBox.max.x - deathBox.min.x + SLIT.extra);
  deathHinge.parent!.add(deathTab);

  // the gutter's slip on its easel (in the book's own frame, standing on the road where the pages meet)
  const prot = await GdProtons.create({ book, size: SPOT.card.size });
  const card = new THREE.Group();
  const cardTilt = new THREE.Group();
  card.add(cardTilt);
  const C = { cy: -1.45, h: 5.75 };
  // the gutter's floor where the slip stands (book frame), and the pages' height across it from the book's own curve
  book.group.updateMatrixWorld(true);
  const base = book.group.worldToLocal(book.surfacePoint(1, -10.85, SPOT.card.y, 0.05)).setX(0);
  const prof: [number, number][] = [];
  for (const side of [-1, 1]) {
    for (let s = 0; s <= 6; s += 0.05) {
      const v = book.group.worldToLocal(book.surfacePoint(side, side < 0 ? BOOK_SIZE.pageW / 2 - s : s - BOOK_SIZE.pageW / 2, SPOT.card.y, 0));
      prof.push([v.x, v.y - base.y]);
    }
  }
  prof.sort((a, b) => a[0] - b[0]);
  /** the page's height (above `base`) at book x */
  const hPage = (x: number) => {
    let i = 0;
    while (i < prof.length - 2 && prof[i + 1][0] < x) i++;
    const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
    return y0 + ((y1 - y0) * clamp01((x - x0) / (x1 - x0 || 1)));
  };
  const footW = 4.9 * SPOT.card.size + 0.3;
  let hMax = -Infinity;
  for (let x = -footW / 2; x <= footW / 2 + 1e-6; x += 0.05) hMax = Math.max(hMax, hPage(x));
  /** the easel's hinge above the gutter's floor */
  const hinge = hMax + EASEL.clear;
  // the slip's height from the old raise: the struts keep their old length
  const lift0 = -(C.cy - C.h / 2) * SPOT.card.size + SPOT.card.raise;
  prot.group.position.set(0, -(C.cy - C.h / 2) * SPOT.card.size + EASEL.slipIn, 0.02);
  cardTilt.add(prot.group);
  // the easel: two paper struts behind the slip, standing on the pages, and a foot-band cut to the gutter's curve
  const struts: THREE.Mesh[] = [];
  {
    const strutMat = new THREE.MeshStandardMaterial({ color: 0xe6d9b8, roughness: 0.92, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      // each strut leans back STRUT_LEAN from its foot; its foot edge is cut to the page's rise under it
      const cx = sx * 1.2, hw = 0.45, L = lift0 * 0.85;
      let hLow = Infinity;
      for (let x = -hw; x <= hw + 1e-6; x += 0.05) hLow = Math.min(hLow, hPage(cx + x));
      const sh = new THREE.Shape();
      const N = 12;
      for (let i = 0; i <= N; i++) {
        const x = -hw + (2 * hw * i) / N;
        const y = (hPage(cx + x) - hLow) / Math.cos(STRUT_LEAN) - 0.005;
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      sh.lineTo(hw, L);
      sh.lineTo(-hw, L);
      sh.closePath();
      const s = new THREE.Mesh(new THREE.ShapeGeometry(sh), strutMat);
      s.position.set(cx, hLow - hinge, -0.01);
      s.castShadow = true;
      cardTilt.add(s);
      struts.push(s);
    }
    // the easel's foot: a band of card the slip stands in, its lower edge cut to the gutter's curve
    const band = new THREE.Shape();
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const x = -footW / 2 + (footW * i) / N;
      const y = hPage(x) - hinge - 0.005;
      if (i === 0) band.moveTo(x, y);
      else band.lineTo(x, y);
    }
    band.lineTo(footW / 2, EASEL.band);
    band.lineTo(-footW / 2, EASEL.band);
    band.closePath();
    const foot = new THREE.Mesh(new THREE.ShapeGeometry(band), strutMat);
    foot.position.z = 0.03;
    foot.castShadow = foot.receiveShadow = true;
    cardTilt.add(foot);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(footW, 0.05, 0.35), strutMat);
    ledge.position.set(0, EASEL.band, 0.17);
    ledge.castShadow = true;
    cardTilt.add(ledge);
    book.adopt(cardTilt);
  }
  card.position.copy(base).setY(base.y + hinge);
  // its contact shade lies on the pages' curve under the foot
  const shade = contactShadow(4.6, 1.2, false, 0.32, 0.001);
  {
    const g = new THREE.PlaneGeometry(4.6 / 0.8, 1.2 / 0.8, 40, 1);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, hPage(pos.getX(i) + shade.position.x) - hinge + 0.004);
    shade.geometry.dispose();
    shade.geometry = g;
    shade.position.y = 0;
  }
  card.add(shade.rotateX(-Math.PI / 2));
  book.group.add(card);

  // the reader's note by the slip, written on "how"
  R.note(E_FINAL.note, NOTE_BOX, { t0: T.how - 0.05, t1: T.how + 1.0, size: 0.62, lines: 2, id: 'gold/final/note' });
  // ---------- the choreography (word times)
  const land = T.finalStart - LAND.before + LAND.dur;
  brother.raise(land - BROTHER_RISE_AT, RISE.brother);
  brother.pose(T.if - 0.1, 'point', 0.45, 'spring');
  brother.sing(T.if, T.willEnd);
  slitUp(rivalA, T.someone - 0.12, RISE.rival);
  rivalA.pose(T.someone + 0.3, 'fist', 0.4, 'spring');
  brother.pose(T.someone + 0.1, 'boast', 0.45, 'spring');
  brother.pose(T.willEnd + 0.1, 'rest', 0.6);
  slitUp(sister, T.willEnd + 0.15, RISE.sister);
  sister.pose(T.there1 - 0.05, 'stop', 0.4, 'spring');
  sister.sing(T.there1, T.death1End);
  death.pose(T.there1, { armN: 0.4, head: 0 }, 0.3);
  slitUp(rivalB, T.worse - 0.1, RISE.rival);
  rivalB.pose(T.worse + 0.3, 'boast', 0.45, 'spring');
  brother.sing(T.somebody, T.skillEnd);
  brother.pose(T.half - 0.05, 'point', 0.35, 'spring');
  brother.pose(T.skillEnd + 0.1, 'fist', 0.5);
  sister.pose(T.death1End + 0.1, 'rest', 0.6);
  sister.sing(T.there2, T.death2End);
  sister.pose(T.there2 - 0.05, 'plead', 0.4);
  death.dance(T.winner2 - 0.1, T.death2End + 0.2, { step: 0.4, amp: 1.1 });
  rivalA.sink(T.death2 - 0.05, 0.45);
  rivalB.sink(T.death2 + 0.12, 0.45);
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
  // (lip-sync: e-book.ts gives each singer its lines' words)
  // fold everything flat before the turn
  const f0 = turnAway - FOLD.lead;
  brother.lower(f0 + FOLD.figs, FOLD.dur);
  sister.sink(f0 + FOLD.figs, FOLD.dur);

  const deathUp = (t: number) => minJerk(seg(t, T.death1 - 0.2, T.death1 - 0.2 + RISE.death)) * (1 - minJerk(seg(t, f0 + 0.1, f0 + 0.1 + FOLD.dur)));
  const cardUp = (t: number) => minJerk(seg(t, land - 0.05, land - 0.05 + RISE.card)) * (1 - minJerk(seg(t, f0 + 0.15, f0 + 0.15 + FOLD.dur)));
  const bdUp = (t: number) => minJerk(seg(t, land - 0.3, land + 0.45)) * (1 - minJerk(seg(t, f0, f0 + FOLD.dur)));
  const cloudOpen = (t: number) => minJerk(seg(t, T.feed - CLOUD.lead, T.feed - CLOUD.lead + CLOUD.dur)) * (1 - minJerk(seg(t, T.hope, T.hope + CLOUD.closeDur)));
  const sickUp = (t: number) => minJerk(seg(t, T.cure, T.cure + SICK.dur)) * (1 - minJerk(seg(t, T.hope, T.hope + CLOUD.closeDur)));

  // fixed look-at points (world), from the spots (not live poses)
  const P = {
    brother: L.point(SPOT.brother.x, SPOT.brother.y, 0),
    rivals: L.point(-3.2, -6.0, 0),
    sister: R.point(SPOT.sister.x, SPOT.sister.y, 0),
    death: R.point(SPOT.death.x + 1.5, SPOT.death.y - 1, 0),
    card: book.group.localToWorld(base.clone()),
    note: R.point(NOTE_BOX.x + NOTE_BOX.w / 2 - 1.5, NOTE_BOX.y, 0),
    cloud: L.point(VISION.x + 0.15, B.y, 0),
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
      // Death stands on his own and slides up out of the earth through a slit (and back down in the fold-down)
      deathHinge.rotation.x = Math.PI / 2;
      deathHinge.position.z = -deathDepth * (1 - deathUp(t));
      deathHinge.visible = deathUp(t) > 0.002;
      deathTab.visible = deathUp(t) > 0.02;
      bdL.set(bdUp(t));
      bdR.set(bdUp(t));
      // folded flat, the left backdrop is a stiff card in the page's plane at its middle, so its gutter end stands above
      // the page's dip into the gutter: under the fold-out's landing leaf it hides once the leaf is this far through its
      // turn and lies over it (the book hides covered mounts later, at a 0.97 swing: its end poked through, 196.3-196.4)
      if (shown.from.name === 'e-split' && shown.to.name === 'e-fold' && shown.u > BD_COVER_U) bdL.hinge.visible = false;
      mound.set(bdUp(t) * 0.92);
      vision.set(cloudOpen(t), sickUp(t));
      const cu = cardUp(t);
      cardTilt.rotation.x = -(Math.PI / 2) * (1 - cu);
      for (const st of struts) st.rotation.x = -STRUT_LEAN * cu;
      card.visible = onSplit && cu > 0.001 && !(shown.from !== shown.to && shown.u < 1 && shown.to.name !== 'e-split' && cu < 0.02);
      void clamp01;
    },
  };
}
