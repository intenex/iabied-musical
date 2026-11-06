import type { GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { GD } from '../palette.ts';
import { SHARED, D_ROCKET } from '../copy.ts';
import { h1 } from './d-art.ts';
import { burinD, type C2 } from './d-engrave.ts';

/**
 * ROCKET FOUR's drawings (builder D, rocket R1–R8): everything printed or cut for the rocket spread.
 *   LEFT page  drawRocketLeft: the running head, the mother's printed list of questions, and the table HOW OFTEN
 *              ROCKETS BLOW UP (SHARED.rocket.rows): each row a figure and a block of 100 tiny engraved rockets with
 *              that many burst in rubric red, so the odds are seen, not just read; a blank fourth row waits for the
 *              engineer's stamp (stampImpression: 10–20 IN 100, its block with 10 burst and 10 more hatched "maybe")
 *   RIGHT page drawRocketGround: the launch field seen from above (a flagged pad, grass, the pull-tab's legend)
 *   folds      skyDraw (the backdrop: a sky of engraved clouds, the town on the horizon), rocketDraw (a 17th-century
 *              multi-stage rocket, as the period's gunners drew them: stages bound with iron bands, fins, a finial,
 *              ROCKET FOUR on its band, its launch tower), hullDraw / hullBack (the hull door with its portholes;
 *              the children in the one that opens), crowdDraw (the cutaway behind the door: everyone aboard, the
 *              town and today's people, deck above deck), capDraw (a fool's cap with bells)
 * Fold drawers use the fold's own centred cm (x right, y up; the fold's base is y = −h/2).
 */

const RED = INKC.red;
/** the mother's caption, close under her feet (at 2.0 it hung under the note shots' low scroll) */
const MOTHER_CAP_Y = 4.7;
/** the width of a row's strip of 100 rockets (20 × 5) */
const STRIP_W = 9.4;
const BLK = INKC.black;
/** how many of each row's 100 rockets burst (SHARED.rocket.rows: about 30, 6 to 8, about 1) */
export const ROW_BURSTS = [30, 7, 1];

export const RK = {
  /** the table on the left page (page cm) */
  table: { x0: -9.2, x1: 9.2, y0: -13.4, y1: -0.6 },
  rowH: 2.55,
  /** the rocket fold (right page) and its size; the hull door on it (fold cm, centred); the children's porthole */
  rocket: { x: 0.6, y: -1.4, w: 10.0, h: 24.0 },
  hull: { x: -0.35, y: -1.2, w: 4.6, h: 8.4 },
  port: { x: 0.0, y: 2.0, r: 0.95 },
  /** the sky backdrop behind it */
  sky: { y: 7.2, w: 21.0, h: 21.0 },
};

// ---------------------------------------------------------------- the 100-rocket blocks
/** the cells of a strip that burst: scattered, deterministic (the first `burst` of this order) */
export function stripOrder(seed: number) {
  return Array.from({ length: 100 }, (_, i) => i).sort((a, b) => h1(a * 3.7 + seed) - h1(b * 3.7 + seed));
}
/** a table row's strip of 100 on the left page: its left edge, its top and its cell (page cm) */
export function stripAt(row: number) {
  const T = RK.table;
  const y1 = T.y1 - 0.35 - 1.55 - row * RK.rowH;
  return { x0: T.x1 - 0.45 - STRIP_W, y1: y1 - 0.15, cell: STRIP_W / 20 };
}
/** cell i's centre in a strip of 20 x 5 (x0 its left edge, y1 its top, cm) */
export const cellXY = (x0: number, y1: number, cell: number, i: number): C2 => [x0 + ((i % 20) + 0.5) * cell, y1 - (Math.floor(i / 20) + 0.5) * cell];
/** a burst: an eight-pointed star round (cx, cy), outer radius r; `fat` lifts its notches (a die-cut card's outline) */
export function burstPts(cx: number, cy: number, r: number, i: number, seed: number, fat = 0.42): C2[] {
  return Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * Math.PI * 2 + 0.2 + h1(i * 1.3 + seed) * 0.4;
    const rr = k % 2 ? r * fat : r * (0.85 + 0.25 * h1(i * 7.1 + k));
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as C2;
  });
}
/** a tiny engraved rocket: a slim body, a pointed nose, two fins, centred on (cx, cy) in a cell */
export function tinyRocket(c: CanvasRenderingContext2D, S: Scale, cx: number, cy: number, cell: number, ink: string) {
  const w = cell * 0.26, hgt = cell * 0.7;
  c.save();
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(S.x(cx), S.y(cy + hgt / 2 + cell * 0.12));
  c.lineTo(S.x(cx + w / 2), S.y(cy + hgt / 2 - cell * 0.06));
  c.lineTo(S.x(cx + w / 2), S.y(cy - hgt / 2));
  c.lineTo(S.x(cx + w), S.y(cy - hgt / 2 - cell * 0.1));
  c.lineTo(S.x(cx - w), S.y(cy - hgt / 2 - cell * 0.1));
  c.lineTo(S.x(cx - w / 2), S.y(cy - hgt / 2));
  c.lineTo(S.x(cx - w / 2), S.y(cy + hgt / 2 - cell * 0.06));
  c.closePath();
  c.fill();
  c.restore();
}
/** where a rocket blew up (under a flipped burst card): a sooty blot and a ring of blast flicks, all inside the card's
 *  die-cut outline (FLIP: so nothing shows round a card still lying flat) */
export function scorch(c: CanvasRenderingContext2D, S: Scale, cx: number, cy: number, cell: number, seed: number) {
  const blot: C2[] = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2, r = cell * (0.09 + 0.05 * h1(seed * 1.9 + k));
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as C2;
  });
  c.save();
  c.fillStyle = BLK;
  c.fill(G.pathCm(S, blot));
  c.restore();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + h1(seed * 3.1 + k) * 0.5;
    const r0 = cell * (0.15 + 0.03 * h1(seed + k * 1.7)), r1 = cell * (0.26 + 0.05 * h1(seed * 2.3 + k));
    burinD(c, S, [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], cell * 0.045, { taper: 0.6 });
  }
}
/** a regular eight-pointed burst (outer radius r, notches at `fat` of it), a point due right: the same mirrored */
export const regBurst = (r: number, fat: number): C2[] => Array.from({ length: 16 }, (_, k) => {
  const a = (k / 16) * Math.PI * 2, rr = k % 2 ? r * fat : r;
  return [Math.cos(a) * rr, Math.sin(a) * rr] as C2;
});

/**
 * a block of 100 tiny rockets (20 x 5) in a box (cm); `burst` of them burst in red, `maybe` more hatched. With `flip`
 * the burst cells print where a rocket blew up (scorch): a die-cut burst card lies over each, a rocket printed on its
 * back, and flips up on the row's word (rocket-spread.ts › FLIP)
 */
export function hundred(c: CanvasRenderingContext2D, S: Scale, x0: number, y1: number, size: number, burst: number, maybe = 0, seed = 1, inkAll?: string, flip = false) {
  const cell = size / 20;
  const order = stripOrder(seed);
  const bursts = new Set(order.slice(0, burst));
  const maybes = new Set(order.slice(burst, burst + maybe));
  for (let i = 0; i < 100; i++) {
    const [cx, cy] = cellXY(x0, y1, cell, i);
    if (flip && bursts.has(i)) {
      scorch(c, S, cx, cy, cell, seed * 31 + i);
      continue;
    }
    if (bursts.has(i) || maybes.has(i)) {
      // a burst: a solid eight-pointed star (a "maybe" is the same star in outline only)
      const star = burstPts(cx, cy, cell * 0.5, i, seed);
      const ink = inkAll ?? RED;
      if (!maybes.has(i)) {
        c.save();
        c.fillStyle = ink;
        c.fill(G.pathCm(S, star));
        c.restore();
      } else G.outline(c, S, star, cell * 0.07, { ink });
      continue;
    }
    tinyRocket(c, S, cx, cy, cell, inkAll ?? BLK);
  }
}

// ---------------------------------------------------------------- the left page
export function drawRocketLeft(page: GdPage) {
  const L = D_ROCKET.left;
  // the running head sits left of her questions' board (at the page's centre the standing board cut it, "Of Rocket F")
  page.text(L.head, { x: -7.6, y: 15.1, w: 7.2, h: 0.7 }, { italic: true, size: 0.36, lines: 1, align: 'left', id: 'gold/rocket/left-head' });
  page.text('53', { x: -9.6, y: 15.1, w: 2, h: 0.7 }, { size: 0.34, align: 'left', lines: 1, id: 'gold/rocket/left-folio' });
  // her questions stand beside her on a drafting board (QB; rocket-spread.ts builds it): the page under it carries
  // only the board's glued foot
  page.text(L.mother, { x: -7.6, y: MOTHER_CAP_Y, w: 9.2, h: 0.9 }, { italic: true, size: 0.42, lines: 1, id: 'gold/rocket/mother-cap' });
  // the table
  const T = RK.table;
  page.draw((c, S) => {
    G.borderRules(c, S, { x0: T.x0, y0: T.y0, x1: T.x1, y1: T.y1 }, { w: 0.07, gap: 0.18 });
    // the title band
    const tb = T.y1 - 0.35;
    G.setType(c, S, SHARED.rocket.tableHead, { x: T.x0 + 0.4, y: tb, w: T.x1 - T.x0 - 0.8, h: 1.1 }, { caps: true, size: 0.52, weight: 700, lines: 1, id: 'gold/rocket/table-head' });
    G.ruleOrn(c, S, T.x0 + 1.0, T.x1 - 1.0, tb - 1.3);
    SHARED.rocket.rows.forEach((r, i) => {
      const y1 = tb - 1.55 - i * RK.rowH;
      G.setType(c, S, r.what, { x: T.x0 + 0.5, y: y1 - 0.1, w: 7.6, h: 0.95 }, { italic: true, size: 0.46, lines: 1, align: 'left', id: `gold/rocket/row-${i}-what` });
      G.setType(c, S, r.n, { x: T.x0 + 0.5, y: y1 - 1.0, w: 7.7, h: 1.3 }, { caps: true, size: 0.62, weight: 760, lines: 1, align: 'left', tracking: 0.04, id: `gold/rocket/row-${i}-n` });
      hundred(c, S, T.x1 - 0.45 - STRIP_W, y1 - 0.15, STRIP_W, ROW_BURSTS[i], 0, i + 1, undefined, true);
      if (i < 2) burinD(c, S, [[T.x0 + 0.4, y1 - RK.rowH + 0.12], [T.x1 - 0.4, y1 - RK.rowH + 0.12]], 0.02, { taper: 0.05 });
    });
  });
  page.paint((c, S) => {
    G.washPath(c, S, G.rectPts(T.x0 + 0.2, T.y0 + 0.2, T.x1 - 0.2, T.y1 - 0.2), '#E2C27E', { alpha: 0.61, stray: 0.12, seed: 101 });
  });
}

/** the engineer's stamp, printed into the table's fourth row (red ink): drawn into the page's ink when it lands */
export function stampImpression(c: CanvasRenderingContext2D, S: Scale, k: number) {
  const T = RK.table;
  const tb = T.y1 - 0.35;
  const y1 = tb - 1.55 - 3 * RK.rowH + 0.1;
  c.save();
  c.globalAlpha = k;
  // a stamp's frame (a little skewed, as a hand-stamp lands), its claim, whose number it is, and its block of 100
  const cx = 0, cy = y1 - 1.15;
  c.translate(S.x(cx), S.y(cy));
  c.rotate(-0.045);
  c.translate(-S.x(cx), -S.y(cy));
  c.fillStyle = RED;
  c.strokeStyle = RED;
  G.outline(c, S, G.rectPts(T.x0 + 0.3, y1 - 2.3, T.x1 - 0.3, y1 + 0.05), 0.07, { ink: RED });
  G.setType(c, S, SHARED.rocket.claim, { x: T.x0 + 0.5, y: y1 - 0.08, w: 7.6, h: 1.45 }, { caps: true, size: 0.95, weight: 800, lines: 1, align: 'left', tracking: 0.04, ink: RED, id: 'gold/rocket/stamp-claim' });
  G.setType(c, S, D_ROCKET.left.claimBy, { x: T.x0 + 0.5, y: y1 - 1.5, w: 7.6, h: 0.7 }, { italic: true, size: 0.4, lines: 1, align: 'left', ink: RED, id: 'gold/rocket/stamp-by' });
  hundred(c, S, T.x1 - 0.45 - STRIP_W, y1 - 0.13, STRIP_W, 10, 10, 7, RED);
  // the stamp's uneven inking: knock a few specks out
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  for (let i = 0; i < 260; i++) {
    const x = T.x0 + 0.3 + (T.x1 - T.x0 - 0.6) * h1(i * 1.73), y = y1 - 2.3 + 2.35 * h1(i * 2.91 + 3);
    c.globalAlpha = 0.5 * k;
    c.beginPath();
    c.arc(S.x(x), S.y(y), S.s(0.02 + 0.04 * h1(i * 7.7)), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

// ---------------------------------------------------------------- HER QUESTIONS: her list pinned to a drafting board
/**
 * the board (card cm, centred: x right, y up the board): a little drafting board cut from card, its grain engraved
 * and washed oak-brown, a ledge along its foot with her slide rule lying on it; the sheet of questions is a second
 * card pinned on it (QB.sheet, its own piece, a hair in front, rocket-spread.ts)
 */
export const QB = {
  /** the board's foot on the left page (page cm), its size (cm) */
  x: 4.7,
  y: 8.45,
  w: 8.8,
  h: 4.6,
  /** the sheet on it: size and centre on the board (cm) */
  sheet: { w: 7.7, h: 3.55, y: 0.42 },
};
export function qBoardDraw(c: CanvasRenderingContext2D, S: Scale) {
  const w = QB.w / 2, h = QB.h / 2;
  G.outline(c, S, G.rectPts(-w + 0.08, -h + 0.08, w - 0.08, h - 0.08), 0.035);
  // the board's grain: long, slightly wandering burin lines, closer toward the edges
  for (let k = 0; k < 34; k++) {
    const y0 = -h + 0.2 + (k / 33) * (QB.h - 0.4);
    const pts: C2[] = Array.from({ length: 9 }, (_, j) => [-w + 0.15 + (j / 8) * (QB.w - 0.3), y0 + 0.05 * Math.sin(j * 0.9 + k * 1.7) + 0.03 * (h1(k * 3.3 + j) - 0.5)] as C2);
    burinD(c, S, pts, 0.012 + 0.012 * h1(k * 5.1), { taper: 0.2 });
  }
  // the ledge along its foot, and her slide rule lying on it: two scales, the cursor
  const ly = -h + 0.42;
  G.outline(c, S, G.rectPts(-w + 0.08, -h + 0.08, w - 0.08, ly), 0.03);
  G.hatch(c, S, G.pathCm(S, G.rectPts(-w + 0.08, -h + 0.08, w - 0.08, ly)), { box: { x0: -w, y0: -h, x1: w, y1: ly }, gap: 0.05, angle: 0, tone: () => 0.6 });
  const r0 = ly + 0.04, r1 = ly + 0.36, rx0 = -w + 0.5, rx1 = w - 0.9;
  c.save();
  c.fillStyle = '#000';
  c.globalCompositeOperation = 'destination-out';
  c.fillRect(S.x(rx0), S.y(r1), S.s(rx1 - rx0), S.s(r1 - r0));
  c.restore();
  G.outline(c, S, G.rectPts(rx0, r0, rx1, r1), 0.022);
  burinD(c, S, [[rx0, (r0 + r1) / 2], [rx1, (r0 + r1) / 2]], 0.012);
  for (let k = 0; k <= 60; k++) {
    const x = rx0 + 0.15 + (Math.log10(1 + (k / 60) * 9)) * (rx1 - rx0 - 0.3);
    const tl = k % 10 === 0 ? 0.11 : k % 5 === 0 ? 0.075 : 0.045;
    burinD(c, S, [[x, r1 - 0.01], [x, r1 - 0.01 - tl]], 0.008);
    burinD(c, S, [[x, r0 + 0.01], [x, r0 + 0.01 + tl]], 0.008);
  }
  const cx = rx0 + (rx1 - rx0) * 0.62;
  G.outline(c, S, G.rectPts(cx - 0.18, r0 - 0.04, cx + 0.18, r1 + 0.04), 0.022);
  burinD(c, S, [[cx, r0 - 0.03], [cx, r1 + 0.03]], 0.01, { ink: RED });
}
export function qBoardPaint(c: CanvasRenderingContext2D, S: Scale) {
  const w = QB.w / 2, h = QB.h / 2;
  G.washPath(c, S, G.rectPts(-w, -h, w, h), '#9C6A3A', { alpha: 0.62, stray: 0.05, seed: 171 });
  // the slide rule is boxwood: the board's brown lifted out under it, a pale ochre laid in
  const ly = -h + 0.42, rx0 = -w + 0.5, rx1 = w - 0.9;
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  c.fillRect(S.x(rx0), S.y(ly + 0.36), S.s(rx1 - rx0), S.s(0.32));
  c.restore();
  G.washPath(c, S, G.rectPts(rx0, ly + 0.04, rx1, ly + 0.36), GD.ochre, { alpha: 0.42, stray: 0.02, seed: 172 });
}
/** the sheet of her questions (sheet cm, centred): the heading in spaced capitals, the three questions in italic */
export function qSheetDraw(c: CanvasRenderingContext2D, S: Scale) {
  const L = D_ROCKET.left;
  const w = QB.sheet.w / 2, h = QB.sheet.h / 2;
  G.setType(c, S, L.questionsHead, { x: -w + 0.35, y: h - 0.22, w: 2 * w - 0.7, h: 0.62 }, { caps: true, size: 0.34, weight: 650, lines: 1, align: 'left', id: 'gold/rocket/q-head' });
  burinD(c, S, [[-w + 0.35, h - 0.9], [w - 0.35, h - 0.9]], 0.014, { taper: 0.1 });
  L.questions.forEach((q, i) => G.setType(c, S, `${i + 1}. ${q}`, { x: -w + 0.35, y: h - 1.0 - i * 0.84, w: 2 * w - 0.7, h: 0.8 }, { italic: true, size: 0.4, lines: 1, align: 'left', id: `gold/rocket/q-${i}` }));
}

// ---------------------------------------------------------------- the right page: the launch field from above
export function drawRocketGround(page: GdPage) {
  page.text(D_ROCKET.right.plate + ' ' + SHARED.rocket.name, { x: -6, y: 15.1, w: 12, h: 0.7 }, { caps: true, size: 0.32, lines: 1, id: 'gold/rocket/right-head' });
  page.text('54', { x: 7.6, y: 15.1, w: 2, h: 0.7 }, { size: 0.34, align: 'right', lines: 1, id: 'gold/rocket/right-folio' });
  page.draw((c, S) => {
    // the pad: a ring of flagstones round where the rocket stands, scorched
    const R = RK.rocket;
    for (let ring = 0; ring < 3; ring++)
      for (let k = 0; k < 14 + ring * 6; k++) {
        const n = 14 + ring * 6;
        const a0 = (k / n) * Math.PI * 2, a1 = ((k + 0.9) / n) * Math.PI * 2;
        const r0 = 1.4 + ring * 1.35, r1 = r0 + 1.25;
        const st: C2[] = [...Array.from({ length: 5 }, (_, i) => {
          const a = a0 + (a1 - a0) * (i / 4);
          return [R.x + Math.cos(a) * r0, R.y + Math.sin(a) * r0 * 0.9] as C2;
        }), ...Array.from({ length: 5 }, (_, i) => {
          const a = a1 - (a1 - a0) * (i / 4);
          return [R.x + Math.cos(a) * r1, R.y + Math.sin(a) * r1 * 0.9] as C2;
        })];
        G.hatch(c, S, G.pathCm(S, st), { box: G.bboxOf(st), gap: 0.07, angle: a0 + 1, tone: () => 0.2 + 0.35 * (1 - ring / 3) * h1(k + ring * 31), cross: 2, third: 2 });
        G.outline(c, S, st, 0.03);
      }
    // grass beyond the pad
    for (let k = 0; k < 170; k++) {
      const x = -9.8 + 19.6 * h1(k * 1.31 + 9), y = -13 + 26 * h1(k * 2.17 + 7);
      if (Math.hypot(x - R.x, (y - R.y) / 0.9) < 6.1) continue;
      const n = 3 + Math.floor(h1(k * 5.3) * 4);
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 1.1;
        burinD(c, S, [[x + (i - n / 2) * 0.05, y], [x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4]], 0.028, { taper: 0.3 });
      }
    }
  });
  page.paint((c, S) => {
    G.washPath(c, S, G.rectPts(-10, -14, 10, 13.5), GD.verdigris, { alpha: 0.65, stray: 0.2, seed: 111 });
    G.washPath(c, S, G.ellipsePts(RK.rocket.x, RK.rocket.y, 5.6, 5.0, 60), '#A89878', { alpha: 0.61, stray: 0.1, seed: 112 });
  });
}

// ---------------------------------------------------------------- the sky backdrop (a standing fold)
/**
 * THE LAUNCH FIELD'S SKY (sweep 7, pass 12, lens B): the backdrop behind ROCKET FOUR (150-166 s) read at full size as a
 * blank grey card: its ruling was faint in the band the camera sees (the lower half), its one blue wash went grey
 * under the candle, and its clouds sat above the frame. Now it is an engraver's evening sky, hand-coloured: the
 * ruling deepens from the hills to the top (`rule`: tone `low` at `from` cm above the horizon, `high` at `to`); the
 * colourist's graded wash in glazes (`wash`: bands [from, to] cm above the horizon, each laid over the last, so they
 * multiply as watercolour does): a rose glow over the hills, then the sky's blue deepening upward; a bank of
 * cumulus over the town (`bank`) and the high clouds (`high`), spared white from the ruling and the wash, shaded
 * underneath (`cloudShade`, a cool grey-violet wash on the lower half); a few birds over the town (`birds`). The town
 * on the horizon is engraved firmer (`townTone`) with a slate wash. All static, printed on the fold.
 */
export const SKY = {
  rule: { gap: 0.085, low: 0.05, high: 0.5, from: 1.0, to: 14 },
  wash: [
    { from: -0.4, to: 3.4, color: '#EDB59A', alpha: 0.5 },
    { from: 2.4, to: 22, color: '#7FA8DE', alpha: 0.6 },
    { from: 5.5, to: 22, color: '#4C7CC4', alpha: 0.45 },
    { from: 10, to: 22, color: '#3D6FB0', alpha: 0.42 },
  ],
  /** clouds: [x, y above the horizon, size] (fold cm) */
  bank: [[-8.4, 2.6, 1.25], [-4.9, 3.5, 1.55], [4.6, 3.1, 1.4], [8.6, 3.9, 1.1]] as [number, number, number][],
  high: [[-6.5, 13.6, 2.2], [6.2, 10.9, 1.8], [-1.2, 16.2, 1.5], [7.6, 16.0, 1.2]] as [number, number, number][],
  cloudShade: { color: '#9C92B5', alpha: 0.45 },
  /** birds: [x, y above the horizon, span] (fold cm) */
  birds: [[-6.1, 7.4, 0.42], [-5.3, 7.9, 0.34], [-4.7, 7.3, 0.3], [5.6, 6.6, 0.32]] as [number, number, number][],
  townTone: 0.55,
  townWash: { color: '#7C8794', alpha: 0.45 },
  /** the meadow's verdigris, laid inside the hill line (`skyHillPts`), straying a hair past it */
  meadow: { alpha: 0.66, stray: 0.08 },
};
const skyHz = () => -RK.sky.h / 2 + 2.6;
const skyHill = (x: number) => skyHz() + 0.5 * Math.sin(x * 0.45 + 1.2) + 0.3 * Math.sin(x * 1.3);
/** the hills' outline: the hill line across the fold, closed along its foot (fold cm) */
function skyHillPts(): C2[] {
  const { w, h } = RK.sky;
  return [...Array.from({ length: 61 }, (_, i) => {
    const x = -w / 2 + (i / 60) * w;
    return [x, skyHill(x)] as C2;
  }), [w / 2, -h / 2], [-w / 2, -h / 2]];
}
/** a cumulus: lobed on top, flatter below (fold cm) */
function cloudPts(cx: number, cy: number, s: number): C2[] {
  const pts: C2[] = [];
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const r = s * (0.85 + 0.25 * Math.abs(Math.sin(a * 3 + cx)));
    pts.push([cx + Math.cos(a) * r * 1.6, cy + Math.sin(a) * r * (a > Math.PI ? 0.45 : 0.85)]);
  }
  return pts;
}
const skyClouds = () => [...SKY.bank, ...SKY.high].map(([x, y, s]) => [x, skyHz() + y, s] as [number, number, number]);
/** the town's houses on the hills: [outline, has a spire] */
function skyTown(): { house: C2[]; x: number; top: number; spire: boolean }[] {
  const out: { house: C2[]; x: number; top: number; spire: boolean }[] = [];
  for (let i = 0; i < 16; i++) {
    const x = -8.5 + i * 1.1 + 0.3 * h1(i);
    if (Math.abs(x) < 3.2) continue;
    const y = skyHill(x) - 0.1;
    const hh = 0.5 + 0.6 * h1(i * 3.1);
    out.push({ house: [[x - 0.35, y], [x + 0.35, y], [x + 0.35, y + hh], [x, y + hh + 0.4], [x - 0.35, y + hh]], x, top: y + hh + 0.4, spire: i % 5 === 2 });
  }
  return out;
}

export function skyDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = RK.sky;
  const b = -h / 2, t = h / 2;
  const hz = skyHz();
  const box: C2[] = G.rectPts(-w / 2, b, w / 2, t);
  const R = SKY.rule;
  // the sky: horizontal engraved lines, closer and heavier toward the top (the engraver's sky)
  G.hatch(c, S, G.pathCm(S, box), { box: G.bboxOf(box), gap: R.gap, angle: 0, tone: (_x, y) => R.low + (R.high - R.low) * clamp01((y - hz - R.from) / (R.to - R.from)), cross: 2, third: 2 });
  // clouds: billows spared from the sky, outlined, shaded underneath
  for (const [cx, cy, s] of skyClouds()) {
    const pts = cloudPts(cx, cy, s);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
    G.hatch(c, S, G.pathCm(S, pts), { box: G.bboxOf(pts), gap: 0.06, kind: 'bend', bend: 0.3, angle: 0, tone: (_x, y) => clamp01((cy - y) / (s * 0.6)) * 0.55, cross: 2, third: 2 });
    G.outline(c, S, pts, 0.04);
  }
  // a few birds over the town: two strokes each, a shallow v
  for (const [bx, by, sp] of SKY.birds) {
    const y = hz + by;
    burinD(c, S, [[bx - sp, y + sp * 0.35], [bx - sp * 0.45, y + sp * 0.18], [bx, y]], 0.022, { taper: 0.4 });
    burinD(c, S, [[bx, y], [bx + sp * 0.45, y + sp * 0.18], [bx + sp, y + sp * 0.35]], 0.022, { taper: 0.4 });
  }
  // the horizon: hills, and the town on them (towers, roofs, a church): the people the rocket would carry
  const hl = skyHillPts();
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, hl));
  c.restore();
  G.hatch(c, S, G.pathCm(S, hl), { box: G.bboxOf(hl), gap: 0.06, angle: 0.15, tone: () => 0.5, cross: 0.7 });
  burinD(c, S, hl.slice(0, 61), 0.04, { taper: 0.05 });
  for (const { house, x, top, spire } of skyTown()) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, house));
    c.restore();
    G.hatch(c, S, G.pathCm(S, house), { box: G.bboxOf(house), gap: 0.045, angle: Math.PI / 2, tone: () => SKY.townTone, cross: 2, third: 2 });
    G.outline(c, S, house, 0.03);
    // a spire
    if (spire) burinD(c, S, [[x, top], [x, top + 1.0]], 0.06, { taper: 0.4 });
  }
}

/** the sky's hand-colouring (multiply glazes on the fold's wash canvas): the graded sky, the clouds spared, the meadow */
export function skyPaint(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = RK.sky;
  const hz = skyHz();
  SKY.wash.forEach((g, i) => G.washPath(c, S, G.rectPts(-w / 2, hz + g.from, w / 2, Math.min(h / 2, hz + g.to)), g.color, { alpha: g.alpha, stray: 0.15, seed: 131 + i * 7 }));
  // the clouds keep the paper: erase the sky's wash inside them, then a cool shade on their undersides
  for (const [cx, cy, s] of skyClouds()) {
    const pts = cloudPts(cx, cy, s);
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
    c.save();
    c.clip(G.pathCm(S, pts));
    G.washPath(c, S, G.rectPts(cx - s * 2, cy - s, cx + s * 2, cy - s * 0.05), SKY.cloudShade.color, { alpha: SKY.cloudShade.alpha, stray: 0.1, seed: 151 + cx });
    c.restore();
  }
  // the meadow: the sky's glazes lifted out under the hill line, then the green laid inside it (SKY.meadow), so the
  // hills are green to their crest and the sky is clear above them (it was a straight band 3.2 cm up the fold: its
  // edge ran across the sky above the hills and through the houses, and read as the page seen through the card)
  const hills = skyHillPts();
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.globalAlpha = 1;
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, hills));
  c.restore();
  G.washPath(c, S, hills, GD.verdigris, { alpha: SKY.meadow.alpha, stray: SKY.meadow.stray, seed: 132 });
  // the town's slate
  for (const { house } of skyTown()) G.washPath(c, S, house, SKY.townWash.color, { alpha: SKY.townWash.alpha, stray: 0.04, seed: 171 });
}

// ---------------------------------------------------------------- the rocket (a standing fold)
/** the rocket's outline (fold cm): base at y = −h/2 */
function rocketShape(): { body: C2[]; finL: C2[]; finR: C2[]; nose: C2[] } {
  const { h } = RK.rocket;
  const b = -h / 2;
  const R = 2.35;
  const top = b + 17.5;
  const body: C2[] = [[-R, b + 2.4], [R, b + 2.4], [R, top], [-R, top]];
  const nose: C2[] = [[-R, top], [R, top], ...Array.from({ length: 21 }, (_, i) => {
    const u = i / 20;
    const y = top + u * 5.2;
    const r = R * Math.pow(1 - u, 0.75);
    return [r, y] as C2;
  }), ...Array.from({ length: 21 }, (_, i) => {
    const u = 1 - i / 20;
    const y = top + u * 5.2;
    const r = -R * Math.pow(1 - u, 0.75);
    return [r, y] as C2;
  })];
  const finL: C2[] = [[-R, b + 6.4], [-R, b + 2.4], [-R - 2.0, b + 0.2], [-R - 2.0, b + 2.0]];
  const finR: C2[] = finL.map(([x, y]) => [-x, y] as C2);
  return { body, finL, finR, nose };
}
export function rocketDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { h } = RK.rocket;
  const b = -h / 2;
  const R = 2.35;
  const { body, finL, finR, nose } = rocketShape();
  const blk = (pts: C2[]) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
  };
  // the launch tower behind, at the right: a timber scaffold with a ladder (only its front posts on this fold)
  for (const x of [R + 0.9, R + 2.4]) {
    const post: C2[] = G.rectPts(x - 0.16, b, x + 0.16, b + 19);
    blk(post);
    G.hatch(c, S, G.pathCm(S, post), { box: G.bboxOf(post), gap: 0.05, angle: Math.PI / 2, tone: () => 0.55, cross: 2 });
    G.outline(c, S, post, 0.035);
  }
  for (let k = 0; k < 13; k++) {
    const y = b + 0.8 + k * 1.4;
    burinD(c, S, [[R + 0.9, y], [R + 2.4, y]], 0.07, { taper: 0.02 });
    if (k % 3 === 1) burinD(c, S, [[R + 0.9, y], [R + 2.4, y + 1.4]], 0.05, { taper: 0.02 });
  }
  // fins: flat plates, hatched, riveted
  for (const fin of [finL, finR]) {
    blk(fin);
    G.hatch(c, S, G.pathCm(S, fin), { box: G.bboxOf(fin), gap: 0.06, angle: 0.6, tone: () => (fin === finL ? 0.4 : 0.75), cross: 0.65 });
    G.outline(c, S, fin, 0.05);
  }
  // the body: lines that run round the cylinder (bend hatching), shaded toward the right
  blk(body);
  const bb = G.bboxOf(body);
  G.hatch(c, S, G.pathCm(S, body), { box: bb, gap: 0.065, kind: 'bend', bend: -0.32, angle: 0, tone: (x) => 0.1 + 0.85 * clamp01(0.5 - 0.5 * Math.cos(((x + R) / (2 * R)) * Math.PI) - 0.15) + 0.0, cross: 0.62 });
  // the stages: three, divided by iron bands with rivets; the nozzle at the foot
  const bands = [b + 2.4, b + 7.6, b + 12.6, b + 17.5];
  for (const y of bands) {
    const band: C2[] = [[-R - 0.08, y - 0.28], [R + 0.08, y - 0.28], [R + 0.08, y + 0.28], [-R - 0.08, y + 0.28]];
    blk(band);
    G.hatch(c, S, G.pathCm(S, band), { box: G.bboxOf(band), gap: 0.05, kind: 'bend', bend: -0.32, angle: 0, tone: (x) => 0.35 + 0.55 * clamp01((x + R) / (2 * R)), cross: 0.7 });
    G.outline(c, S, band, 0.04);
    for (let k = 0; k < 9; k++) {
      const u = (k + 0.5) / 9;
      const x = -R + 2 * R * (0.5 - 0.5 * Math.cos(u * Math.PI));
      G.outline(c, S, G.ellipsePts(x, y, 0.06, 0.06, 8), 0.025);
    }
  }
  // the nose: a cone (lines round it), a finial and a pennant
  blk(nose);
  G.hatch(c, S, G.pathCm(S, nose), { box: G.bboxOf(nose), gap: 0.065, kind: 'bend', bend: -0.18, angle: 0, tone: (x, y) => 0.12 + 0.75 * clamp01((x / (R * Math.max(0.1, 1 - (y - bands[3]) / 5.2)) + 1) / 2 - 0.15), cross: 0.65 });
  G.outline(c, S, nose, 0.05);
  const tip = bands[3] + 5.2;
  burinD(c, S, [[0, tip], [0, tip + 1.0]], 0.07, { taper: 0.2 });
  G.outline(c, S, G.ellipsePts(0, tip + 1.05, 0.14, 0.14, 12), 0.04);
  const pen: C2[] = [[0.02, tip + 0.95], [1.5, tip + 0.8], [1.2, tip + 0.6], [1.5, tip + 0.4], [0.02, tip + 0.45]];
  blk(pen);
  G.hatch(c, S, G.pathCm(S, pen), { box: G.bboxOf(pen), gap: 0.05, angle: 0.2, tone: () => 0.4, cross: 2 });
  G.outline(c, S, pen, 0.03);
  // the nozzle
  const noz: C2[] = [[-1.0, b + 2.4], [1.0, b + 2.4], [1.45, b + 0.9], [-1.45, b + 0.9]];
  blk(noz);
  G.hatch(c, S, G.pathCm(S, noz), { box: G.bboxOf(noz), gap: 0.055, kind: 'bend', bend: -0.2, angle: 0, tone: (x) => 0.45 + 0.4 * clamp01((x + 1.4) / 2.8), cross: 0.6 });
  G.outline(c, S, noz, 0.05);
  // the stage above and below the door: two more portholes each (glass dark, a rim)
  for (const [px, py] of [[-1.0, b + 15.0], [1.0, b + 15.0], [-1.0, b + 4.9], [1.0, b + 4.9]] as C2[]) port(c, S, px, py, 0.62);
  // the name on its band, on the upper stage (between the door and the nose)
  const nb: C2[] = G.rectPts(-R + 0.25, bands[2] + 0.6, R - 0.25, bands[2] + 1.55);
  blk(nb);
  G.outline(c, S, nb, 0.04);
  G.setType(c, S, SHARED.rocket.name, { x: -R + 0.4, y: bands[2] + 1.45, w: 2 * R - 0.8, h: 0.8 }, { caps: true, size: 0.46, weight: 760, lines: 1, id: 'gold/rocket/name' });
  G.outline(c, S, body, 0.06);
}
export function rocketCut(c: CanvasRenderingContext2D, S: Scale) {
  const { h } = RK.rocket;
  const b = -h / 2;
  const R = 2.35;
  const { body, finL, finR, nose } = rocketShape();
  for (const p of [body, finL, finR, nose]) c.fill(G.pathCm(S, p.map(([x, y]) => [x * 1.02, y] as C2)));
  c.fill(G.pathCm(S, [[-1.5, b + 2.5], [1.5, b + 2.5], [1.55, b + 0.85], [-1.55, b + 0.85]]));
  c.fill(G.pathCm(S, G.rectPts(R + 0.6, b, R + 2.7, b + 19.2)));
  const tip = b + 17.5 + 5.2;
  c.fill(G.pathCm(S, G.rectPts(-0.12, tip - 0.2, 1.6, tip + 1.25)));
}

/** a porthole: a riveted ring round dark glass with a window's reflection spared */
export function port(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number) {
  const ring = G.ellipsePts(x, y, r * 1.28, r * 1.28, 40);
  const glass = G.ellipsePts(x, y, r, r, 40);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, ring));
  c.restore();
  G.hatch(c, S, G.pathCm(S, ring), { box: G.bboxOf(ring), gap: 0.05, kind: 'rings', center: [x, y], tone: () => 0.3, cross: 2, third: 2 });
  G.hatch(c, S, G.pathCm(S, glass), { box: G.bboxOf(glass), gap: 0.045, angle: 0.8, tone: (px, py) => 0.85 - 0.5 * clamp01(1 - Math.hypot(px - x + r * 0.35, py - y - r * 0.35) / (r * 0.5)), cross: 0.5, third: 0.7 });
  G.outline(c, S, ring, 0.04);
  G.outline(c, S, glass, 0.04);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    G.outline(c, S, G.ellipsePts(x + Math.cos(a) * r * 1.14, y + Math.sin(a) * r * 1.14, r * 0.06, r * 0.06, 6), 0.02);
  }
}

// ---------------------------------------------------------------- the hull door (a flap on the rocket) and the porthole's children
export function hullDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = RK.hull;
  const box: C2[] = G.rectPts(-w / 2, -h / 2, w / 2, h / 2);
  // riveted plates: the same round-the-cylinder hatching as the body, so the door sits in it
  G.hatch(c, S, G.pathCm(S, box), { box: G.bboxOf(box), gap: 0.065, kind: 'bend', bend: -0.3, angle: 0, tone: (x) => 0.12 + 0.75 * clamp01(0.5 - 0.5 * Math.cos(((x + w / 2 + 0.3) / (w + 0.6)) * Math.PI) - 0.12), cross: 0.62 });
  for (const y of [-h / 2 + 2.6, h / 2 - 2.6]) burinD(c, S, [[-w / 2, y], [w / 2, y]], 0.035, { taper: 0.02 });
  for (const sx of [-1, 1]) for (let k = 0; k < 14; k++) G.outline(c, S, G.ellipsePts(sx * (w / 2 - 0.2), -h / 2 + 0.3 + k * ((h - 0.6) / 13), 0.05, 0.05, 6), 0.02);
  // the door's portholes: the children's (it opens) and two more (closed)
  const P = RK.port;
  port(c, S, P.x, P.y, P.r);
  port(c, S, -0.9, -2.0, 0.62);
  port(c, S, 0.9, -2.0, 0.62);
  // a handle and hinges
  burinD(c, S, [[w / 2 - 0.5, -0.5], [w / 2 - 0.5, 0.5]], 0.14, { taper: 0.1 });
  for (const y of [-h / 2 + 1.0, h / 2 - 1.0]) G.outline(c, S, G.rectPts(-w / 2 - 0.05, y - 0.3, -w / 2 + 0.5, y + 0.3), 0.03);
  G.outline(c, S, box, 0.06);
}
/** the door's inside: riveted plates, a locking bar, a stencilled notice (it faces away once the door is open) */
export function hullBack(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = RK.hull;
  const box: C2[] = G.rectPts(-w / 2, -h / 2, w / 2, h / 2);
  G.hatch(c, S, G.pathCm(S, box), { box: G.bboxOf(box), gap: 0.06, angle: 0, tone: (_x, y) => 0.45 + 0.2 * clamp01((y + h / 2) / h), cross: 0.6 });
  for (const y of [-h / 2 + 2.6, h / 2 - 2.6]) burinD(c, S, [[-w / 2, y], [w / 2, y]], 0.05, { taper: 0.02 });
  for (const sx of [-1, 1]) for (let k = 0; k < 12; k++) G.outline(c, S, G.ellipsePts(sx * (w / 2 - 0.25), -h / 2 + 0.4 + k * ((h - 0.8) / 11), 0.06, 0.06, 6), 0.025);
  const bar: C2[] = G.rectPts(-w / 2 + 0.5, -0.25, w / 2 - 0.5, 0.25);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, bar));
  c.restore();
  G.hatch(c, S, G.pathCm(S, bar), { box: G.bboxOf(bar), gap: 0.04, angle: 0, kind: 'bend', bend: 0, tone: (_x, y) => 0.25 + 0.6 * clamp01((0.25 - y) / 0.5), cross: 2 });
  G.outline(c, S, bar, 0.04);
  G.outline(c, S, box, 0.06);
}

/** behind the children's porthole cover (printed on the hull door): her two children at the glass */
export function childrenDraw(c: CanvasRenderingContext2D, S: Scale) {
  const P = RK.port;
  const glass = G.ellipsePts(P.x, P.y, P.r, P.r, 40);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, glass));
  c.restore();
  c.save();
  c.clip(G.pathCm(S, glass));
  // the dark cabin behind them
  G.hatch(c, S, G.pathCm(S, glass), { box: G.bboxOf(glass), gap: 0.04, angle: 0.8, tone: () => 0.75, cross: 0.5 });
  face(c, S, P.x - 0.38, P.y - 0.08, 0.36, 0, true);
  face(c, S, P.x + 0.36, P.y - 0.18, 0.3, 1, true);
  c.restore();
  G.outline(c, S, glass, 0.05);
}

/** a small engraved face and shoulders (stipple face, hatched hair and clothes); kind varies hair and hats */
export function face(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, kind: number, child = false) {
  const blk = (pts: C2[]) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
  };
  // shoulders
  const sh: C2[] = G.smooth([[x - r * 1.9, y - r * 2.6], [x - r * 1.6, y - r * 1.2], [x - r * 0.6, y - r * 0.9], [x + r * 0.6, y - r * 0.9], [x + r * 1.6, y - r * 1.2], [x + r * 1.9, y - r * 2.6]], false, 6) as C2[];
  const shp: C2[] = [...sh, [x + r * 1.9, y - r * 3.2], [x - r * 1.9, y - r * 3.2]];
  blk(shp);
  const cloth = [0.55, 0.3, 0.75, 0.45, 0.2, 0.65][kind % 6];
  G.hatch(c, S, G.pathCm(S, shp), { box: G.bboxOf(shp), gap: Math.max(0.03, r * 0.13), angle: 1.0 + 0.2 * (kind % 3), tone: (px) => cloth + 0.25 * clamp01((px - x) / (r * 2)), cross: 0.6 });
  G.outline(c, S, sh, Math.max(0.012, r * 0.08), { closed: false });
  // the face: an oval, stippled toward the shadow side (right) and under the chin; eyes as dots under a brow,
  // a nose's shadow, a small smile (children: rounder faces, bigger eyes)
  const fr = child ? 0.86 : 0.78;
  const hd = G.ellipsePts(x, y, r * fr, r, 32);
  blk(hd);
  G.stipple(c, S, G.pathCm(S, hd), { box: G.bboxOf(hd), gap: Math.max(0.016, r * 0.075), r: Math.max(0.006, r * 0.03), tone: (px, py) => 0.06 + 0.5 * clamp01((px - x) / (r * fr) * 0.7 + 0.25) + 0.35 * clamp01((y - r * 0.55 - py) / (r * 0.45)), seed: kind + x });
  G.outline(c, S, hd, Math.max(0.012, r * 0.075));
  const er = Math.max(0.012, r * (child ? 0.11 : 0.085));
  for (const ex of [-0.32, 0.3]) {
    c.save();
    c.fillStyle = INKC.black;
    c.beginPath();
    c.arc(S.x(x + ex * r), S.y(y + r * 0.08), S.s(er), 0, Math.PI * 2);
    c.fill();
    c.restore();
    burinD(c, S, [[x + ex * r - r * 0.17, y + r * 0.3], [x + ex * r + r * 0.15, y + r * 0.33]], Math.max(0.01, r * 0.07), { taper: 0.3 });
  }
  burinD(c, S, [[x + r * 0.04, y + r * 0.02], [x + r * 0.1, y - r * 0.2], [x - r * 0.02, y - r * 0.24]], Math.max(0.01, r * 0.06), { taper: 0.3 });
  burinD(c, S, [[x - r * 0.24, y - r * 0.44], [x, y - r * 0.54], [x + r * 0.24, y - r * 0.44]], Math.max(0.01, r * 0.07), { taper: 0.3 });
  // hair or hat
  const hk = (kind + (child ? 3 : 0)) % 6;
  let top: C2[];
  if (hk === 0) top = G.smooth([[x - r * 0.85, y + r * 0.1], [x - r * 0.7, y + r * 0.9], [x, y + r * 1.15], [x + r * 0.7, y + r * 0.9], [x + r * 0.85, y + r * 0.1], [x + r * 0.6, y + r * 0.55], [x - r * 0.6, y + r * 0.55]], true, 6) as C2[];
  else if (hk === 1) top = [...G.ellipsePts(x, y + r * 0.85, r * 1.25, r * 0.22, 20)];
  else if (hk === 2) top = G.ellipsePts(x, y + r * 0.3, r * 0.95, r * 1.0, 24).filter(([, py]) => py > y + r * 0.2);
  else if (hk === 3) top = G.smooth([[x - r * 0.95, y - r * 0.6], [x - r * 0.9, y + r * 0.7], [x, y + r * 1.2], [x + r * 0.9, y + r * 0.7], [x + r * 0.95, y - r * 0.6], [x + r * 0.7, y + r * 0.4], [x - r * 0.7, y + r * 0.4]], true, 6) as C2[];
  else if (hk === 4) top = G.smooth([[x - r * 0.8, y + r * 0.35], [x - r * 0.75, y + r * 0.95], [x, y + r * 1.1], [x + r * 0.75, y + r * 0.95], [x + r * 0.8, y + r * 0.35], [x, y + r * 0.7]], true, 6) as C2[];
  else top = G.ellipsePts(x, y + r * 0.95, r * 0.7, r * 0.42, 20);
  if (top.length > 2) {
    blk(top);
    G.hatch(c, S, G.pathCm(S, top), { box: G.bboxOf(top), gap: Math.max(0.025, r * 0.1), angle: hk === 1 ? 0 : Math.PI / 2 + 0.3, tone: () => (hk === 2 || hk === 5 ? 0.7 : 0.5), cross: hk === 1 ? 0.5 : 0.8 });
    G.outline(c, S, top, Math.max(0.01, r * 0.06));
  }
  if (hk === 1) {
    const crown = G.ellipsePts(x, y + r * 1.2, r * 0.7, r * 0.42, 20);
    blk(crown);
    G.hatch(c, S, G.pathCm(S, crown), { box: G.bboxOf(crown), gap: Math.max(0.025, r * 0.1), angle: Math.PI / 2, tone: () => 0.8, cross: 0.6 });
    G.outline(c, S, crown, Math.max(0.01, r * 0.06));
  }
}

/** the cabin behind the hull door (decks, a lamp on each, a panelled back wall): everyone aboard stands on these decks
 * (rocket-spread.ts mounts the people, cut-out figures, on the rocket's fold) */
export const CABIN = { decks: 3, floor: 0.2 };
export function crowdDraw(c: CanvasRenderingContext2D, S: Scale, cx: number, cy: number) {
  const { w, h } = RK.hull;
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const box: C2[] = G.rectPts(x0, y0, x0 + w, y0 + h);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, box));
  c.restore();
  c.save();
  c.clip(G.pathCm(S, box));
  const n = CABIN.decks;
  for (let d = 0; d < n; d++) {
    const dy = y0 + (d * h) / n, top = dy + h / n;
    // the back wall: panelled, lit by the deck's lamp (bare paper round it, closer hatching away from it)
    const wall: C2[] = G.rectPts(x0, dy, x0 + w, top);
    const lx = cx + (d % 2 ? 0.9 : -0.9), ly = top - 0.45;
    G.hatch(c, S, G.pathCm(S, wall), { box: G.bboxOf(wall), gap: 0.05, angle: 0, tone: (x, y) => 0.2 + 0.55 * clamp01(Math.hypot((x - lx) / 2.4, (y - ly) / 1.8)), cross: 0.65 });
    for (let k = 1; k < 4; k++) burinD(c, S, [[x0 + (k * w) / 4, dy + 0.2], [x0 + (k * w) / 4, top - 0.1]], 0.025, { taper: 0.05 });
    // the lamp: a hanging lantern
    burinD(c, S, [[lx, top], [lx, ly + 0.18]], 0.025, { taper: 0 });
    G.outline(c, S, G.ellipsePts(lx, ly, 0.12, 0.17, 12), 0.03);
    // the deck: a plank floor with its edge
    const fl: C2[] = G.rectPts(x0, dy, x0 + w, dy + CABIN.floor);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, fl));
    c.restore();
    G.hatch(c, S, G.pathCm(S, fl), { box: G.bboxOf(fl), gap: 0.04, angle: 0, tone: () => 0.6, cross: 2 });
    G.outline(c, S, fl, 0.03);
  }
  c.restore();
  G.outline(c, S, box, 0.06);
}
/** the cabin's hand-colour: warm lamplight on the walls, ochre round each lamp */
export function cabinPaint(c: CanvasRenderingContext2D, S: Scale, cx: number, cy: number) {
  const { w, h } = RK.hull;
  const x0 = cx - w / 2, y0 = cy - h / 2;
  G.washPath(c, S, G.rectPts(x0, y0, x0 + w, y0 + h), '#D9A35E', { alpha: 0.55, stray: 0.04, seed: 136 });
  for (let d = 0; d < CABIN.decks; d++) {
    const top = y0 + ((d + 1) * h) / CABIN.decks;
    G.washPath(c, S, G.ellipsePts(cx + (d % 2 ? 0.9 : -0.9), top - 0.45, 0.6, 0.5, 20), GD.ochre, { alpha: 0.61, stray: 0.05, seed: 140 + d });
  }
}

// ---------------------------------------------------------------- the fool's cap (a cut paper piece)
export function capShape(): C2[] {
  // a three-pointed jester's cap: a band at the foot, three drooping horns with bells
  return G.smooth([[-1.4, -0.9], [1.4, -0.9], [1.35, -0.3], [2.2, 0.5], [1.7, 0.4], [0.7, 0.2], [0.35, 1.3], [0.0, 0.3], [-0.35, 1.3], [-0.7, 0.2], [-1.7, 0.4], [-2.2, 0.5], [-1.35, -0.3]], true, 6) as C2[];
}
export function capDraw(c: CanvasRenderingContext2D, S: Scale) {
  const sh = capShape();
  G.hatch(c, S, G.pathCm(S, sh), { box: G.bboxOf(sh), gap: 0.055, kind: 'bend', bend: 0.25, angle: 0, tone: (x, y) => 0.25 + 0.4 * clamp01((x + 2) / 4) + 0.2 * clamp01(-y), cross: 0.7 });
  // the band: chequered
  const band: C2[] = G.rectPts(-1.4, -0.9, 1.4, -0.35);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, band));
  c.restore();
  for (let i = 0; i < 7; i++) if (i % 2 === 0) G.hatch(c, S, G.pathCm(S, G.rectPts(-1.4 + i * 0.4, -0.9, -1.0 + i * 0.4, -0.35)), { box: { x0: -1.4 + i * 0.4, y0: -0.9, x1: -1.0 + i * 0.4, y1: -0.35 }, gap: 0.04, angle: 0.8, tone: () => 0.9, cross: 0.5 });
  G.outline(c, S, band, 0.035);
  G.outline(c, S, sh, 0.05);
  // the bells on the horns' tips
  for (const [x, y] of [[2.2, 0.45], [0.35, 1.3], [-0.35, 1.3], [-2.2, 0.45]] as C2[]) {
    const bell = G.ellipsePts(x, y + 0.12, 0.17, 0.17, 12);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, bell));
    c.restore();
    G.hatch(c, S, G.pathCm(S, bell), { box: G.bboxOf(bell), gap: 0.035, kind: 'rings', center: [x - 0.05, y + 0.17], tone: (px, py) => clamp01(Math.hypot(px - x + 0.05, py - y - 0.17) / 0.2), cross: 2 });
    G.outline(c, S, bell, 0.03);
  }
}
export const capPaint = (c: CanvasRenderingContext2D, S: Scale) => {
  const sh = capShape();
  G.washPath(c, S, sh.filter(([x]) => x < 0.1), GD.vermilion, { alpha: 0.65, stray: 0.06, seed: 121 });
  G.washPath(c, S, sh.filter(([x]) => x > -0.1), GD.ochre, { alpha: 0.65, stray: 0.06, seed: 122 });
};
