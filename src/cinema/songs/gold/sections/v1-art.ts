import { INKC, h2, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, washPath, setType, stipple, bboxOf, borderRules, fleuron, type P } from '../../../heroes/gd-print.ts';
import { SHARED, A_V1, A_BOOK } from '../copy.ts';
import { GD } from '../palette.ts';
import { PIG, ashlar } from './a-art.ts';

/**
 * V1's PLATES (builder A): the brother's workshop across a spread.
 *   LEFT  the room: ceiling beams, a timbered wall with a leaded window, two shelves of vessels (the jars LEAD,
 *         CALAMINE, SULPHUR, AGED URINE are labelled: A_V1.jars), the King's decree pinned to the wall with its purse
 *         of gold (A_V1.wallDecree), a plank door left ajar (where the sister comes in), floorboards. The brother and
 *         the sister are C's paper figures standing on it (WS.brother, WS.sister).
 *   RIGHT the furnace wall: brick and a hood, the floor, the plate mark; gd-b's GdCrucible prints itself over it at
 *         WS.rig, then the PROTONS note goes under its window.
 * Page cm, the engraver's light from the upper left.
 */

export const WS = {
  /** the left page's plate and the right page's */
  plateL: { x0: -9.4, y0: -13.4, x1: 11.4, y1: 12.6 },
  plateR: { x0: -11.4, y0: -13.4, x1: 9.4, y1: 12.6 },
  /** the jars on the upper shelf: name → centre x (left page) and their shelf's y */
  shelfY: 6.2,
  shelf2Y: 1.9,
  jars: [
    { key: 'lead', x: -7.9, w: 1.5, h: 1.7, kind: 'box' },
    { key: 'calamine', x: -5.95, w: 1.7, h: 2.4, kind: 'jar' },
    { key: 'sulphur', x: -3.85, w: 1.7, h: 2.6, kind: 'jar' },
    { key: 'urine', x: -1.75, w: 1.5, h: 2.9, kind: 'flask' },
  ] as const,
  /** the decree on the wall (left page cm: its centre, size) */
  decree: { x: 5.6, y: 6.4, w: 5.0, h: 6.2 },
  /** the window */
  window: { x: 0.9, y0: 0.6, y1: 5.2, w: 3.4 },
  /** the door (where the sister appears) */
  door: { x0: -9.2, x1: -5.6, y0: -9.6, y1: 0.6 },
  /** the floor line (feet stand on it) */
  floorY: -9.6,
  /** C's figures: feet (left page cm), height (cm), turn toward the candle */
  /** the brother stands on the furnace page, in front of and left of his furnace (right page cm) */
  brother: { x: -7.9, y: -11.7, h: 7.2, turn: -0.3 },
  sister: { x: -7.2, y: -10.1, h: 6.8, turn: -0.3 },
  /** gd-b's rig on the right page (its centre) */
  rig: { x: -0.6, y: -0.4 },
};

// ---------------------------------------------------------------- the room (left page)
export function drawRoom(c: CanvasRenderingContext2D, S: Scale) {
  const P0 = WS.plateL;
  borderRules(c, S, P0, { w: 0.07, gap: 0.2 });
  setType(c, S, A_BOOK.runningHead[0], { x: -9.4, y: 14.6, w: 13, h: 0.7 }, { id: 'gold/v1/rh-l', caps: true, weight: 560, size: 0.34, align: 'left', tracking: 0.2 });
  setType(c, S, '36', { x: -10.6, y: 14.6, w: 1.2, h: 0.7 }, { id: 'gold/v1/folio-l', size: 0.34, align: 'left' });
  const IN = { x0: P0.x0 + 0.32, y0: P0.y0 + 0.32, x1: P0.x1 - 0.32, y1: P0.y1 - 0.32 };
  c.save();
  c.beginPath();
  c.rect(S.x(IN.x0), S.y(IN.y1), S.s(IN.x1 - IN.x0), S.s(IN.y1 - IN.y0));
  c.clip();
  // the plastered wall: fine horizontal strokes, darker low and toward the corners
  const wall = rectPts(IN.x0, WS.floorY, IN.x1, 10.2);
  hatch(c, S, pathCm(S, wall), { box: bboxOf(wall), gap: 0.065, angle: 0, tone: (x, y) => 0.3 + 0.22 * Math.max(0, (Math.abs(x - 1) - 6) / 3) + 0.2 * Math.max(0, (WS.floorY + 3 - y) / 3), cross: 0.58, jitter: 0.015 });
  // timber posts and a rail
  for (const x of [-4.8, 3.0, 9.6]) {
    const post = rectPts(x - 0.35, WS.floorY, x + 0.35, 10.2);
    hatch(c, S, pathCm(S, post), { box: bboxOf(post), gap: 0.05, angle: Math.PI / 2, tone: (xx) => 0.45 + 0.4 * Math.max(0, (xx - x) / 0.35), cross: 0.5, jitter: 0.01 });
    outline(c, S, post, 0.04);
  }
  // the ceiling: heavy beams in perspective, joists between
  const ceil = rectPts(IN.x0, 10.2, IN.x1, IN.y1);
  hatch(c, S, pathCm(S, ceil), { box: bboxOf(ceil), gap: 0.045, angle: 0, tone: () => 0.72, cross: 0.45 });
  for (let x = IN.x0 + 0.6; x < IN.x1; x += 1.6) {
    const j = [[x, 10.2], [x + (x - 1) * 0.08, IN.y1]] as P[];
    burin(c, S, j, 0.14, { taper: 0 });
  }
  const beam = rectPts(IN.x0, 9.8, IN.x1, 10.6);
  hatch(c, S, pathCm(S, beam), { box: bboxOf(beam), gap: 0.045, angle: 0, tone: (x, y) => 0.5 + 0.35 * Math.max(0, (10.2 - y) / 0.4), cross: 0.55 });
  outline(c, S, beam, 0.05);
  // the floorboards in perspective
  const floor = rectPts(IN.x0, IN.y0, IN.x1, WS.floorY);
  hatch(c, S, pathCm(S, floor), { box: bboxOf(floor), gap: 0.06, angle: 0, tone: (x, y) => 0.32 + 0.25 * Math.max(0, (y - IN.y0) / (WS.floorY - IN.y0)), cross: 0.65 });
  for (let k = -8; k <= 9; k++) burin(c, S, [[k * 1.25 + 1, WS.floorY], [k * 1.9 + 1, IN.y0]], 0.025, { taper: 0 });
  burin(c, S, [[IN.x0, WS.floorY], [IN.x1, WS.floorY]], 0.06, { taper: 0 });
  // the leaded window: diamond panes left as light, the lead between, a deep reveal, a sill
  {
    const W0 = WS.window;
    const win: P[] = [[W0.x - W0.w / 2, W0.y0], [W0.x + W0.w / 2, W0.y0], [W0.x + W0.w / 2, W0.y1 - W0.w / 2], ...Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI;
      return [W0.x + Math.cos(a) * W0.w / 2, W0.y1 - W0.w / 2 + Math.sin(a) * W0.w / 2] as P;
    }).slice(1, -1), [W0.x - W0.w / 2, W0.y1 - W0.w / 2]];
    // the reveal (the wall's thickness) round it, in shadow on the right
    const rev = win.map(([x, y]) => [W0.x + (x - W0.x) * 1.16, W0.y0 - 0.3 + (y - W0.y0) * 1.08] as P);
    hatch(c, S, pathCm(S, rev), { box: bboxOf(rev), gap: 0.045, angle: 0.4, tone: (x) => 0.35 + 0.5 * Math.max(0, (x - W0.x) / (W0.w * 0.6)), cross: 0.55 });
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, win));
    c.restore();
    c.save();
    c.clip(pathCm(S, win));
    for (let k = -12; k <= 12; k++) {
      burin(c, S, [[W0.x + k * 0.55 - 4, W0.y0 - 1], [W0.x + k * 0.55 + 4, W0.y1 + 2]], 0.035, { taper: 0 });
      burin(c, S, [[W0.x + k * 0.55 + 4, W0.y0 - 1], [W0.x + k * 0.55 - 4, W0.y1 + 2]], 0.035, { taper: 0 });
    }
    c.restore();
    outline(c, S, win, 0.07);
    burin(c, S, [[W0.x, W0.y0], [W0.x, W0.y1]], 0.09, { taper: 0 });
    const sill = rectPts(W0.x - W0.w / 2 - 0.5, W0.y0 - 0.45, W0.x + W0.w / 2 + 0.5, W0.y0 - 0.05);
    hatch(c, S, pathCm(S, sill), { box: bboxOf(sill), gap: 0.04, angle: 0, tone: () => 0.55, cross: 0.5 });
    outline(c, S, sill, 0.04);
  }
  // the shelves and their vessels
  for (const [y, x0, x1] of [[WS.shelfY, -9.0, -0.6], [WS.shelf2Y, -9.0, -2.6]] as const) {
    const sh = rectPts(x0, y - 0.32, x1, y);
    hatch(c, S, pathCm(S, sh), { box: bboxOf(sh), gap: 0.035, angle: 0, tone: () => 0.75, cross: 0.4 });
    outline(c, S, sh, 0.04);
    for (const bx of [x0 + 0.6, x1 - 0.6]) {
      const br: P[] = [[bx - 0.1, y - 0.32], [bx + 0.1, y - 0.32], [bx + 0.05, y - 1.0], [bx - 0.05, y - 1.0]];
      hatch(c, S, pathCm(S, br), { box: bboxOf(br), gap: 0.03, angle: 0, tone: () => 0.8, cross: 2 });
    }
  }
  for (const j of WS.jars) vessel(c, S, j.x, WS.shelfY, j.w, j.h, j.kind, A_V1.jars[j.key]);
  // the lower shelf: an alembic, a retort, a mortar and pestle, a closed book
  alembic(c, S, -7.6, WS.shelf2Y);
  retort(c, S, -5.3, WS.shelf2Y);
  mortar(c, S, -3.6, WS.shelf2Y);
  // a workbench under the window: a recipe book open on it, bellows hung beside, tongs, a stool, a chest
  {
    const top = rectPts(-3.2, -4.6, 6.6, -4.1);
    hatch(c, S, pathCm(S, top), { box: bboxOf(top), gap: 0.04, angle: 0, tone: () => 0.55, cross: 0.5 });
    outline(c, S, top, 0.05);
    const front = rectPts(-3.0, -5.6, 6.4, -4.6);
    hatch(c, S, pathCm(S, front), { box: bboxOf(front), gap: 0.045, angle: 0, tone: (x) => 0.5 + 0.3 * Math.max(0, (x - 3) / 3.4), cross: 0.55, jitter: 0.012 });
    outline(c, S, front, 0.045);
    for (const lx of [-2.6, 6.0]) {
      const leg = rectPts(lx - 0.22, WS.floorY, lx + 0.22, -5.6);
      hatch(c, S, pathCm(S, leg), { box: bboxOf(leg), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.45 + 0.4 * Math.max(0, (x - lx) / 0.22), cross: 0.6 });
      outline(c, S, leg, 0.04);
    }
    burin(c, S, [[-2.4, -8.2], [5.8, -8.2]], 0.1, { taper: 0 });
    // the open recipe book: two pages of scribbled receipts, a quill across it
    const bl: P[] = [[-1.8, -4.1], [0.9, -4.1], [0.95, -2.5], [-1.75, -2.45]];
    const br: P[] = [[0.9, -4.1], [3.6, -4.1], [3.55, -2.45], [0.95, -2.5]];
    for (const pg of [bl, br]) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(pathCm(S, pg));
      c.restore();
      outline(c, S, pg, 0.03);
    }
    for (let k = 0; k < 7; k++) {
      const y = -2.75 - k * 0.19;
      burin(c, S, [[-1.55, y], [-1.55 + 2.1 * (0.6 + 0.4 * h2(k, 1)), y]], 0.018, { taper: 0.3, jitter: 0.015, seed: k });
      burin(c, S, [[1.15, y], [1.15 + 2.1 * (0.5 + 0.5 * h2(k, 2)), y]], 0.018, { taper: 0.3, jitter: 0.015, seed: k + 9 });
    }
    burin(c, S, smooth([[1.6, -3.9], [3.0, -3.0], [4.6, -2.0]], false, 5), 0.05, { taper: 0.3 });
    // bellows hanging on the wall
    const bel = smooth([[7.6, -1.0], [8.9, -1.3], [9.2, -3.0], [8.25, -3.9], [7.3, -3.0], [7.3, -1.3]], true, 5);
    hatch(c, S, pathCm(S, bel), { box: bboxOf(bel), gap: 0.045, angle: 0.2, tone: (x) => 0.35 + 0.45 * Math.max(0, (x - 7.3) / 1.9), cross: 0.55 });
    outline(c, S, bel, 0.045);
    for (let k = 0; k < 4; k++) burin(c, S, [[7.4 + k * 0.05, -1.6 - k * 0.5], [9.05 - k * 0.05, -1.6 - k * 0.5]], 0.02, { taper: 0.2 });
    burin(c, S, [[8.25, -3.9], [8.25, -4.9]], 0.07, { taper: 0.1 });
    burin(c, S, [[8.25, -1.0], [8.25, 0.0]], 0.02, { taper: 0 });
    // a stool and a strong chest on the floor
    const stool = rectPts(-4.6, -7.3, -2.8, -6.95);
    hatch(c, S, pathCm(S, stool), { box: bboxOf(stool), gap: 0.035, angle: 0, tone: () => 0.6, cross: 2 });
    outline(c, S, stool, 0.04);
    for (const sx of [-4.4, -3.0]) burin(c, S, [[sx, -7.3], [sx + (sx < -3.7 ? -0.15 : 0.15), WS.floorY - 0.6]], 0.08, { taper: 0 });
    const chest = rectPts(1.4, WS.floorY - 1.4, 5.6, WS.floorY + 0.9);
    hatch(c, S, pathCm(S, chest), { box: bboxOf(chest), gap: 0.045, angle: 0, tone: (x) => 0.45 + 0.35 * Math.max(0, (x - 1.4) / 4.2), cross: 0.55, jitter: 0.012 });
    outline(c, S, chest, 0.05);
    for (const y of [WS.floorY - 0.9, WS.floorY + 0.35]) burin(c, S, [[1.4, y], [5.6, y]], 0.09, { taper: 0 });
    const lock = rectPts(3.3, WS.floorY - 0.15, 3.7, WS.floorY + 0.25);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, lock));
    c.restore();
    outline(c, S, lock, 0.03);
  }
  // the door, left ajar onto the dark
  {
    const D = WS.door;
    const gap = rectPts(D.x0, D.y0, D.x0 + 0.9, D.y1);
    hatch(c, S, pathCm(S, gap), { box: bboxOf(gap), gap: 0.035, angle: 0.3, tone: () => 0.95, cross: 0.3 });
    const leaf: P[] = [[D.x0 + 0.9, D.y0], [D.x1, D.y0 - 0.3], [D.x1, D.y1 + 0.25], [D.x0 + 0.9, D.y1]];
    hatch(c, S, pathCm(S, leaf), { box: bboxOf(leaf), gap: 0.06, angle: Math.PI / 2, tone: (x) => 0.4 + 0.25 * Math.max(0, (x - D.x0) / (D.x1 - D.x0)), cross: 0.65, jitter: 0.02 });
    for (let x = D.x0 + 1.5; x < D.x1; x += 0.6) burin(c, S, [[x, D.y0 - 0.2], [x, D.y1 + 0.2]], 0.03, { taper: 0 });
    for (const y of [D.y0 + 1.6, D.y1 - 1.6]) burin(c, S, [[D.x0 + 0.95, y], [D.x1 - 0.1, y - 0.08]], 0.12, { taper: 0.02 });
    outline(c, S, leaf, 0.05);
    burin(c, S, [[D.x0 - 0.15, D.y0], [D.x0 - 0.15, D.y1 + 0.3], [D.x1 + 0.2, D.y1 + 0.3], [D.x1 + 0.2, D.y0]], 0.09, { taper: 0 });
  }
  c.restore();
}

/** a vessel on a shelf with its paper label (bottom at shelf y) */
function vessel(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number, h: number, kind: 'box' | 'jar' | 'flask', label: string) {
  let body: P[];
  if (kind === 'box') body = rectPts(x - w / 2, y, x + w / 2, y + h);
  else if (kind === 'jar') body = smooth([[x - w * 0.42, y], [x + w * 0.42, y], [x + w * 0.5, y + h * 0.55], [x + w * 0.36, y + h * 0.88], [x + w * 0.3, y + h], [x - w * 0.3, y + h], [x - w * 0.36, y + h * 0.88], [x - w * 0.5, y + h * 0.55]], true, 5);
  else body = smooth([[x - w * 0.5, y], [x + w * 0.5, y], [x + w * 0.52, y + h * 0.35], [x + w * 0.16, y + h * 0.62], [x + w * 0.14, y + h * 0.95], [x - w * 0.14, y + h * 0.95], [x - w * 0.16, y + h * 0.62], [x - w * 0.52, y + h * 0.35]], true, 5);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, body));
  c.restore();
  hatch(c, S, pathCm(S, body), { box: bboxOf(body), gap: 0.04, kind: kind === 'box' ? 'parallel' : 'bend', bend: 0.12, angle: kind === 'box' ? Math.PI / 2 : 0, tone: (xx, yy) => Math.min(1, 0.38 + 0.7 * Math.max(0, (xx - x) / (w * 0.5) + 0.2) + 0.15 * Math.max(0, (y + 0.4 - yy) / 0.4)), cross: 0.5, third: 0.82 });
  // a highlight down its lit side, left as bare paper
  if (kind !== 'box') {
    c.save();
    c.globalCompositeOperation = 'source-over';
    burin(c, S, [[x - w * 0.24, y + h * 0.15], [x - w * 0.28, y + h * 0.5], [x - w * 0.2, y + h * 0.8]], w * 0.07, { taper: 0.4, ink: '#000' });
    c.restore();
  }
  outline(c, S, body, 0.055);
  if (kind === 'flask') {
    const cork = rectPts(x - w * 0.12, y + h * 0.95, x + w * 0.12, y + h * 1.08);
    hatch(c, S, pathCm(S, cork), { box: bboxOf(cork), gap: 0.03, angle: 0, tone: () => 0.6, cross: 2 });
  } else if (kind === 'jar') {
    const lid = rectPts(x - w * 0.36, y + h, x + w * 0.36, y + h + 0.18);
    hatch(c, S, pathCm(S, lid), { box: bboxOf(lid), gap: 0.03, angle: 0, tone: () => 0.7, cross: 2 });
    outline(c, S, lid, 0.03);
  }
  // the label: a pasted paper slip with the name in capitals
  const lw = w * 0.86, lh = Math.min(0.75, h * 0.32);
  const ly = y + (kind === 'flask' ? h * 0.18 : h * 0.3);
  const lab = rectPts(x - lw / 2, ly, x + lw / 2, ly + lh);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, lab));
  c.restore();
  outline(c, S, lab, 0.022);
  setType(c, S, label, { x: x - lw / 2 + 0.04, y: ly + lh - 0.02, w: lw - 0.08, h: lh - 0.04 }, { id: `gold/v1/jar-${label}`, caps: true, weight: 700, size: 0.3, tracking: 0.04, lines: label.includes(' ') ? 2 : 1, lineHeight: 0.95 });
}

function alembic(c: CanvasRenderingContext2D, S: Scale, x: number, y: number) {
  const pot = smooth([[x - 0.7, y], [x + 0.7, y], [x + 0.8, y + 0.8], [x + 0.3, y + 1.5], [x - 0.3, y + 1.5], [x - 0.8, y + 0.8]], true, 5);
  const head = smooth([[x - 0.35, y + 1.5], [x + 0.35, y + 1.5], [x + 0.45, y + 2.0], [x, y + 2.3], [x - 0.45, y + 2.0]], true, 5);
  for (const p of [pot, head]) {
    hatch(c, S, pathCm(S, p), { box: bboxOf(p), gap: 0.045, kind: 'bend', bend: 0.1, angle: 0, tone: (xx) => 0.15 + 0.6 * Math.max(0, (xx - x) / 0.8 + 0.2), cross: 0.6 });
    outline(c, S, p, 0.04);
  }
  burin(c, S, smooth([[x + 0.35, y + 2.0], [x + 1.2, y + 1.9], [x + 1.6, y + 1.2]], false, 6), 0.08, { taper: 0.3 });
}
function retort(c: CanvasRenderingContext2D, S: Scale, x: number, y: number) {
  const bulb = ellipsePts(x, y + 0.65, 0.68, 0.62, 30);
  hatch(c, S, pathCm(S, bulb), { box: bboxOf(bulb), gap: 0.045, kind: 'rings', center: [x - 0.25, y + 0.85], tone: (xx, yy) => Math.min(1, Math.max(0, 0.2 + 0.7 * ((xx - x + (y + 0.65 - yy)) / 1.3 + 0.3))), cross: 0.6 });
  outline(c, S, bulb, 0.04);
  burin(c, S, smooth([[x + 0.3, y + 1.15], [x + 0.9, y + 1.45], [x + 1.4, y + 1.2]], false, 6), 0.12, { taper: 0.5 });
}
function mortar(c: CanvasRenderingContext2D, S: Scale, x: number, y: number) {
  const bowl = smooth([[x - 0.65, y + 0.85], [x + 0.65, y + 0.85], [x + 0.5, y + 0.25], [x + 0.3, y], [x - 0.3, y], [x - 0.5, y + 0.25]], true, 5);
  hatch(c, S, pathCm(S, bowl), { box: bboxOf(bowl), gap: 0.045, kind: 'bend', bend: 0.08, angle: 0, tone: (xx) => 0.25 + 0.6 * Math.max(0, (xx - x) / 0.65 + 0.2), cross: 0.6 });
  outline(c, S, bowl, 0.04);
  burin(c, S, [[x + 0.1, y + 0.75], [x + 0.65, y + 1.6]], 0.13, { taper: 0.1 });
}

/** the room's hand-colour */
export function paintRoom(c: CanvasRenderingContext2D, S: Scale) {
  const P0 = WS.plateL;
  washPath(c, S, rectPts(P0.x0 + 0.3, WS.floorY, P0.x1 - 0.3, 10.2), '#D9C29A', { alpha: 0.45, stray: 0.2 });
  washPath(c, S, rectPts(P0.x0 + 0.3, P0.y0 + 0.3, P0.x1 - 0.3, WS.floorY), PIG.timber, { alpha: 0.5 });
  washPath(c, S, rectPts(P0.x0 + 0.3, 9.8, P0.x1 - 0.3, P0.y1 - 0.3), PIG.timber, { alpha: 0.6 });
  // the window's panes: a cool daylight wash (the window light is the fill)
  const W0 = WS.window;
  washPath(c, S, rectPts(W0.x - W0.w / 2, W0.y0, W0.x + W0.w / 2, W0.y1), '#B9CBDF', { alpha: 0.55 });
  // the jars: calamine a pale grey-green, sulphur yellow, the flask amber
  washPath(c, S, rectPts(-6.8, WS.shelfY, -5.1, WS.shelfY + 2.4), '#7FA08A', { alpha: 0.85 });
  washPath(c, S, rectPts(-4.7, WS.shelfY, -3.0, WS.shelfY + 2.6), '#E0B82A', { alpha: 0.95 });
  washPath(c, S, rectPts(-2.5, WS.shelfY, -1.0, WS.shelfY + 2.9), '#B8862E', { alpha: 0.8 });
  washPath(c, S, rectPts(-8.65, WS.shelfY, -7.15, WS.shelfY + 1.7), '#6E7882', { alpha: 0.85 });
  // the lower shelf's glass and earthenware
  washPath(c, S, rectPts(-8.5, WS.shelf2Y, -5.9, WS.shelf2Y + 2.3), '#8FA7A0', { alpha: 0.55 });
  washPath(c, S, rectPts(-4.3, WS.shelf2Y, -2.9, WS.shelf2Y + 0.9), '#9C6A3E', { alpha: 0.6 });
  const D = WS.door;
  washPath(c, S, rectPts(D.x0 + 0.9, D.y0, D.x1, D.y1), PIG.timber, { alpha: 0.55 });
  washPath(c, S, rectPts(-3.2, -5.6, 6.6, -4.1), PIG.timber, { alpha: 0.55, seed: 4 });
  washPath(c, S, rectPts(1.4, WS.floorY - 1.4, 5.6, WS.floorY + 0.9), '#7A4A2A', { alpha: 0.5, seed: 5 });
  washPath(c, S, smooth([[7.6, -1.0], [8.9, -1.3], [9.2, -3.0], [8.25, -3.9], [7.3, -3.0], [7.3, -1.3]], true, 5), '#8C5A3A', { alpha: 0.5 });
}

// ---------------------------------------------------------------- the decree on the wall (left page, printed)
export function drawWallDecree(c: CanvasRenderingContext2D, S: Scale) {
  const D = WS.decree;
  const x0 = D.x - D.w / 2, x1 = D.x + D.w / 2, y0 = D.y - D.h / 2, y1 = D.y + D.h / 2;
  // a shadow under the pinned sheet on the plaster, then the sheet itself (knocked back to paper)
  const sh: P[] = [[x0 + 0.2, y0 - 0.2], [x1 + 0.2, y0 - 0.12], [x1 + 0.22, y1 - 0.25], [x0 + 0.2, y1 - 0.3]];
  hatch(c, S, pathCm(S, sh), { box: bboxOf(sh), gap: 0.04, angle: 0.5, tone: () => 0.85, cross: 0.5 });
  const sheet: P[] = [[x0, y0 + 0.05], [x1, y0], [x1 - 0.05, y1], [x0 + 0.04, y1 + 0.04]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, sheet));
  c.restore();
  outline(c, S, sheet, 0.04);
  borderRules(c, S, { x0: x0 + 0.25, y0: y0 + 0.25, x1: x1 - 0.25, y1: y1 - 0.25 }, { w: 0.05, gap: 0.12 });
  // nails at the corners
  for (const [x, y] of [[x0 + 0.18, y1 - 0.18], [x1 - 0.18, y1 - 0.18]] as P[]) {
    c.beginPath();
    c.arc(S.x(x), S.y(y), S.s(0.1), 0, Math.PI * 2);
    c.fill();
  }
  setType(c, S, SHARED.decree.head, { x: x0 + 0.4, y: y1 - 0.45, w: D.w - 0.8, h: 0.75 }, { id: 'gold/v1/wall-head', caps: true, weight: 800, size: 0.42, tracking: 0.1 });
  setType(c, S, A_V1.wallDecree.big, { x: x0 + 0.35, y: y1 - 1.3, w: D.w - 0.7, h: 1.1 }, { id: 'gold/v1/wall-big', caps: true, weight: 800, size: 0.62, tracking: 0.06, ink: INKC.red });
  setType(c, S, A_V1.wallDecree.small, { x: x0 + 0.4, y: y1 - 2.45, w: D.w - 0.8, h: 1.0 }, { id: 'gold/v1/wall-small', italic: true, size: 0.3, lines: 2 });
  // the purse of gold: an engraved pouch, its coins in gold leaf spilling below
  const px = D.x, py = y0 + 1.55;
  const purse: P[] = smooth([[px - 0.32, py + 1.0], [px + 0.32, py + 1.0], [px + 0.2, py + 0.8], [px + 0.75, py + 0.4], [px + 0.8, py - 0.3], [px + 0.4, py - 0.75], [px - 0.4, py - 0.75], [px - 0.8, py - 0.3], [px - 0.75, py + 0.4], [px - 0.2, py + 0.8]], true, 6);
  hatch(c, S, pathCm(S, purse), { box: bboxOf(purse), gap: 0.04, kind: 'rings', center: [px - 0.3, py + 0.2], tone: (x, y) => Math.min(1, Math.max(0, 0.2 + 0.6 * ((x - px) / 0.8 + 0.4) - 0.15 * (y - py))), cross: 0.55 });
  outline(c, S, purse, 0.04);
  burin(c, S, smooth([[px - 0.3, py + 0.82], [px, py + 0.72], [px + 0.3, py + 0.82]], false, 5), 0.03, { taper: 0.2 });
  c.save();
  c.fillStyle = INKC.gold;
  for (const [cx, cy, r] of [[px - 1.15, py - 0.65, 0.22], [px + 1.1, py - 0.7, 0.2], [px + 0.95, py - 0.25, 0.17], [px - 0.95, py - 0.2, 0.16], [px + 0.05, py - 1.0, 0.2]] as [number, number, number][]) {
    c.beginPath();
    c.arc(S.x(cx), S.y(cy), S.s(r), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  for (const [cx, cy, r] of [[px - 1.15, py - 0.65, 0.22], [px + 1.1, py - 0.7, 0.2], [px + 0.95, py - 0.25, 0.17], [px - 0.95, py - 0.2, 0.16], [px + 0.05, py - 1.0, 0.2]] as [number, number, number][]) outline(c, S, ellipsePts(cx, cy, r, r, 16), 0.018, { min: 0.7 });
}

// ---------------------------------------------------------------- the furnace wall (right page; the rig prints over it)
export function drawFurnaceWall(c: CanvasRenderingContext2D, S: Scale) {
  const P0 = WS.plateR;
  borderRules(c, S, P0, { w: 0.07, gap: 0.2 });
  setType(c, S, A_BOOK.runningHead[1], { x: -3.5, y: 14.6, w: 13, h: 0.7 }, { id: 'gold/v1/rh-r', caps: true, weight: 560, size: 0.34, align: 'right', tracking: 0.2 });
  setType(c, S, '37', { x: 9.4, y: 14.6, w: 1.2, h: 0.7 }, { id: 'gold/v1/folio-r', size: 0.34, align: 'right' });
  const IN = { x0: P0.x0 + 0.32, y0: P0.y0 + 0.32, x1: P0.x1 - 0.32, y1: P0.y1 - 0.32 };
  // a brick wall (smaller courses than the gate's stone), the floor continuing from the left page
  ashlar(c, S, { x0: IN.x0, y0: WS.floorY, x1: IN.x1, y1: IN.y1 }, { course: 0.62, tone: 0.26, seed: 9 });
  const floor = rectPts(IN.x0, IN.y0, IN.x1, WS.floorY);
  hatch(c, S, pathCm(S, floor), { box: bboxOf(floor), gap: 0.06, angle: 0, tone: (x, y) => 0.32 + 0.25 * Math.max(0, (y - IN.y0) / (WS.floorY - IN.y0)), cross: 0.65 });
  for (let k = -9; k <= 8; k++) burin(c, S, [[k * 1.25 - 1, WS.floorY], [k * 1.9 - 1, IN.y0]], 0.025, { taper: 0 });
  burin(c, S, [[IN.x0, WS.floorY], [IN.x1, WS.floorY]], 0.06, { taper: 0 });
  setType(c, S, `${A_V1.plate}.  ${A_V1.caption}`, { x: -8.5, y: -13.75, w: 17, h: 0.8 }, { id: 'gold/v1/caption', italic: true, size: 0.42 });
  void h2;
  void stipple;
  void fleuron;
}
export function paintFurnaceWall(c: CanvasRenderingContext2D, S: Scale) {
  const P0 = WS.plateR;
  washPath(c, S, rectPts(P0.x0 + 0.3, WS.floorY, P0.x1 - 0.3, P0.y1 - 0.3), '#C29A7E', { alpha: 0.4, stray: 0.2 });
  washPath(c, S, rectPts(P0.x0 + 0.3, P0.y0 + 0.3, P0.x1 - 0.3, WS.floorY), PIG.timber, { alpha: 0.5 });
  void GD;
}
