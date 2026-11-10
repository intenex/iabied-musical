import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { minJerk } from '../../../kit/motion.ts';
import { fitText } from '../../../kit/fit.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { GD } from '../palette.ts';
import { D_ALCH } from '../copy.ts';
import { h1 } from './d-art.ts';
import { burinD, type C2 } from './d-engrave.ts';
import { WellCurb, CURB, CURB_OUT } from './alch-well.ts';

/**
 * THE WISHES SPREAD (builder D, alch A8: "Those aren't blueprints. Those are wishes.").
 *   LEFT  A BLUEPRINT: a crisp, measured drawing of a timber truss bridge on two stone piers (every member drawn to
 *         scale, dimension lines with their arrows and figures, lettered parts and their key, a scale of feet), the
 *         whole plate washed blue by the colourist: a blue print. It is printed on the back of the keynote's page,
 *         so it lands face up as that leaf turns over.
 *   RIGHT THE WISHING WELL: a pop-up well (a round curb of engraved stone rising as a parallelogram fold, alch-well.ts;
 *         its posts, roof, winch and bucket a taller fold behind it, the dark shaft printed inside the curb). The slogans' slips, shaken loose by the
 *         turning leaf, float down and drop into it one by one on "Those are wishes"; the reader's hand writes the
 *         reason beneath.
 *   buildWishes(book, left, right) → { well: { set(r) }, mouth: page cm, note(t0, t1) }
 * Words: copy.ts › D_ALCH.wishes.
 */

export const WELL = {
  /** the shaft's centre and radius on the page (cm) */
  x: 0.4,
  y: -1.2,
  /** the shaft's radius: the curb's inside (alch-well.ts › CURB; it was 3.5 inside a flat front card, pass 10) */
  r: CURB.rIn,
  /** the far wall with its posts and roof (a fold standing just behind the curb) */
  back: { w: 9.6, h: 12.6 },
  /** the back fold's line behind the curb's outside (cm) */
  backGap: 0.15,
};

const RED = INKC.black;
/** a dimension's figure keeps this far (cm) inside the blueprint's border rules */
const DIM_IN = 0.45;

// ---------------------------------------------------------------- the blueprint (left)
function drawBlueprint(page: GdPage) {
  const W = D_ALCH.wishes;
  page.text(W.blueprint, { x: -8, y: 14.3, w: 16, h: 1.5 }, { caps: true, size: 0.85, weight: 700, lines: 1, id: 'gold/alch/blueprint-title' });
  page.text(W.blueprintSub, { x: -8.5, y: 12.6, w: 17, h: 1.0 }, { italic: true, size: 0.44, lines: 1, id: 'gold/alch/blueprint-sub' });
  const box = { x0: -9.4, y0: -11.6, x1: 9.4, y1: 11.3 };
  page.plate({ x0: box.x0 - 0.5, y0: box.y0 - 0.5, x1: box.x1 + 0.5, y1: box.y1 + 0.5 });
  page.draw((c, S) => {
    const ln = (pts: C2[], w = 0.03) => {
      c.save();
      c.lineWidth = S.s(w);
      c.lineJoin = 'miter';
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(S.x(x), S.y(y)) : c.moveTo(S.x(x), S.y(y))));
      c.stroke();
      c.restore();
    };
    const rect = (x0: number, y0: number, x1: number, y1: number, w = 0.03) => ln([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], w);
    G.borderRules(c, S, box, { w: 0.06, gap: 0.16 });
    // a fine grid (the draughtsman's squared paper), very light
    c.save();
    c.globalAlpha = 0.28;
    for (let x = box.x0 + 0.5; x < box.x1; x += 0.5) ln([[x, box.y0 + 0.3], [x, box.y1 - 0.3]], 0.008);
    for (let y = box.y0 + 0.5; y < box.y1; y += 0.5) ln([[box.x0 + 0.3, y], [box.x1 - 0.3, y]], 0.008);
    c.restore();
    // ---- the elevation: water line, two piers, abutments, the truss
    const wy = -1.6; // water level
    const deck = 3.6, chordTop = 7.6;
    const L = -7.6, R = 7.6;
    // abutments (hatched masonry) at each bank
    for (const [x0, x1] of [[-9.0, L], [R, 9.0]]) {
      const ab: C2[] = [[x0, -4.8], [x1, -4.8], [x1, deck], [x0, deck]];
      G.hatch(c, S, G.pathCm(S, ab), { box: G.bboxOf(ab), gap: 0.12, angle: 0.785, tone: () => 0.35, cross: 2, third: 2 });
      rect(x0, -4.8, x1, deck, 0.04);
      for (let y = -4.8 + 0.6; y < deck; y += 0.6) ln([[x0, y], [x1, y]], 0.018);
    }
    // two piers (stone), with cutwaters
    const piers = [-2.6, 2.6];
    for (const px of piers) {
      const p: C2[] = [[px - 0.6, -6.2], [px + 0.6, -6.2], [px + 0.6, deck], [px - 0.6, deck]];
      G.hatch(c, S, G.pathCm(S, p), { box: G.bboxOf(p), gap: 0.12, angle: 0.785, tone: () => 0.35, cross: 2, third: 2 });
      rect(px - 0.6, -6.2, px + 0.6, deck, 0.045);
      for (let y = -6.2 + 0.55; y < deck; y += 0.55) ln([[px - 0.6, y], [px + 0.6, y]], 0.018);
      ln([[px - 0.6, wy - 0.4], [px, wy + 0.6], [px + 0.6, wy - 0.4]], 0.03);
    }
    // the truss: chords, posts, diagonals (a Howe truss over each span)
    ln([[L, deck], [R, deck]], 0.08);
    ln([[L, chordTop], [R, chordTop]], 0.08);
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const x = L + ((R - L) * i) / n;
      ln([[x, deck], [x, chordTop]], 0.05);
      if (i < n) {
        const x2 = L + ((R - L) * (i + 1)) / n;
        if (i < n / 2) ln([[x, deck], [x2, chordTop]], 0.05);
        else ln([[x, chordTop], [x2, deck]], 0.05);
      }
    }
    ln([[L, deck], [L, chordTop]], 0.09);
    ln([[R, deck], [R, chordTop]], 0.09);
    // water: horizontal waved lines
    for (let k = 0; k < 7; k++) {
      const y = wy - 0.35 - k * 0.42;
      const pts: C2[] = [];
      for (let i = 0; i <= 80; i++) {
        const x = -9.0 + (i / 80) * 18;
        if (Math.abs(x - piers[0]) < 0.62 || Math.abs(x - piers[1]) < 0.62) {
          if (pts.length > 1) burinD(c, S, pts.slice(), 0.025, { taper: 0.15 });
          pts.length = 0;
          continue;
        }
        pts.push([x, y + 0.06 * Math.sin(x * 5 + k)]);
      }
      if (pts.length > 1) burinD(c, S, pts, 0.025, { taper: 0.15 });
    }
    // the riverbed
    ln([[-9.0, -6.2], [9.0, -6.2]], 0.04);
    G.hatch(c, S, G.pathCm(S, G.rectPts(-9.0, -6.7, 9.0, -6.2)), { box: { x0: -9.0, y0: -6.7, x1: 9.0, y1: -6.2 }, gap: 0.1, angle: 0.785, tone: () => 0.5, cross: 2, third: 2 });
    // ---- dimension lines with arrows and figures
    const arrow = (x: number, y: number, dx: number, dy: number) => {
      const l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, s = 0.32;
      c.beginPath();
      c.moveTo(S.x(x), S.y(y));
      c.lineTo(S.x(x - ux * s - uy * s * 0.32), S.y(y - uy * s + ux * s * 0.32));
      c.lineTo(S.x(x - ux * s + uy * s * 0.32), S.y(y - uy * s - ux * s * 0.32));
      c.closePath();
      c.fill();
    };
    const dimH = (x0: number, x1: number, y: number, label: string, id: string) => {
      ln([[x0, y - 0.35], [x0, y + 0.35]], 0.02);
      ln([[x1, y - 0.35], [x1, y + 0.35]], 0.02);
      const mid = (x0 + x1) / 2;
      ln([[x0, y], [mid - 1.0, y]], 0.022);
      ln([[mid + 1.0, y], [x1, y]], 0.022);
      arrow(x0, y, -1, 0);
      arrow(x1, y, 1, 0);
      G.setType(c, S, label, { x: mid - 1.0, y: y + 0.32, w: 2.0, h: 0.64 }, { italic: true, size: 0.38, lines: 1, id });
    };
    const dimV = (x: number, y0: number, y1: number, label: string, id: string) => {
      ln([[x - 0.35, y0], [x + 0.35, y0]], 0.02);
      ln([[x - 0.35, y1], [x + 0.35, y1]], 0.02);
      const mid = (y0 + y1) / 2;
      ln([[x, y0], [x, mid - 0.45]], 0.022);
      ln([[x, mid + 0.45], [x, y1]], 0.022);
      arrow(x, y0, 0, -1);
      arrow(x, y1, 0, 1);
      // (sweep 9) measured in the film's language: a long label (ja "18フィート") stands in from the plate's border
      // (`DIM_IN` cm inside it) instead of crossing it; a short one stays centred in the line's gap
      const m = fitText(c, label, { x: 0, y: 0, w: S.s(5), h: S.s(0.64) }, { id: `${id}-measure`, family: 'Fraunces', italic: true, weight: 430, maxSize: S.s(0.36) / 0.7, minSize: S.s(0.16), maxLines: 1, padding: 1 });
      const tw = (m.lines[0]?.w ?? 0) / S.s(1);
      const cx = Math.min(x, box.x1 - DIM_IN - tw / 2), bw = Math.max(2.0, tw + 0.3);
      G.setType(c, S, label, { x: cx - bw / 2, y: mid + 0.32, w: bw, h: 0.64 }, { italic: true, size: 0.36, lines: 1, id });
    };
    dimH(L, R, chordTop + 1.2, W.dims[0], 'gold/alch/bp-dim0');
    dimV(R + 0.85, -6.2, chordTop, W.dims[1], 'gold/alch/bp-dim1');
    dimV(piers[0] - 1.55, -6.2, wy - 0.3, W.dims[2], 'gold/alch/bp-dim2');
    // lettered parts
    const tag = (x: number, y: number, ch: string, tx: number, ty: number) => {
      ln([[x, y], [tx, ty]], 0.018);
      c.beginPath();
      c.arc(S.x(tx), S.y(ty), S.s(0.32), 0, Math.PI * 2);
      c.lineWidth = S.s(0.025);
      c.stroke();
      G.setType(c, S, ch, { x: tx - 0.3, y: ty + 0.26, w: 0.6, h: 0.52 }, { caps: true, size: 0.3, weight: 700, lines: 1, tracking: 0, id: `gold/alch/bp-tag-${ch}` });
    };
    tag(-4.4, (deck + chordTop) / 2, 'A', -5.6, 10.0);
    tag(2.6 + 0.6, -3.0, 'B', 5.0, -4.4);
    tag(0, deck + 0.05, 'C', 0.9, 1.4);
    // the load: a cart drawn on the deck, with a weight's arrow
    const cart: C2[] = G.rectPts(-1.0, deck + 0.1, 1.0, deck + 0.9);
    rect(-1.0, deck + 0.1, 1.0, deck + 0.9, 0.035);
    for (const wx of [-0.6, 0.6]) {
      c.beginPath();
      c.arc(S.x(wx), S.y(deck + 0.12), S.s(0.22), 0, Math.PI * 2);
      c.lineWidth = S.s(0.03);
      c.stroke();
    }
    void cart;
    // a beam's section (detail): 12 in. square, hatched
    const sx = -7.6, sy = -8.2;
    G.setType(c, S, 'DETAIL OF A', { x: sx - 1.0, y: sy + 1.9, w: 3.6, h: 0.5 }, { caps: true, size: 0.24, lines: 1, id: 'gold/alch/bp-detail' });
    G.hatch(c, S, G.pathCm(S, G.rectPts(sx, sy - 0.2, sx + 1.4, sy + 1.2)), { box: { x0: sx, y0: sy - 0.2, x1: sx + 1.4, y1: sy + 1.2 }, gap: 0.09, angle: 0.785, tone: () => 0.4, cross: 2, third: 2 });
    rect(sx, sy - 0.2, sx + 1.4, sy + 1.2, 0.04);
    // ---- the key and the scale of feet
    W.key.forEach((k, i) => G.setType(c, S, k, { x: -4.6, y: -7.4 - i * 0.9, w: 13.4, h: 0.75 }, { italic: true, size: 0.38, align: 'left', lines: 1, id: `gold/alch/bp-key-${i}` }));
    const sbx = -4.6, sby = -10.6;
    for (let i = 0; i < 5; i++) {
      const x0 = sbx + i * 2.0;
      if (i % 2 === 0) c.fillRect(S.x(x0), S.y(sby + 0.2), S.s(2.0), S.s(0.2));
      rect(x0, sby, x0 + 2.0, sby + 0.2, 0.02);
      G.setType(c, S, String(i * 10), { x: x0 - 0.5, y: sby - 0.12, w: 1.0, h: 0.45 }, { size: 0.24, lines: 1, id: `gold/alch/bp-scale-${i}` });
    }
    G.setType(c, S, W.scale, { x: sbx + 10.3, y: sby + 0.35, w: 3.6, h: 0.5 }, { caps: true, size: 0.22, lines: 1, align: 'left', id: 'gold/alch/bp-scale' });
  });
  page.paint((c, S) => {
    // the colourist's blue: a flat azurite wash over the whole plate (a blue print)
    G.washPath(c, S, G.rectPts(box.x0 + 0.1, box.y0 + 0.1, box.x1 - 0.1, box.y1 - 0.1), GD.azurite, { alpha: 0.72, stray: 0.12, seed: 91 });
  });
}

// ---------------------------------------------------------------- the well (right)
function backDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = WELL.back;
  const bot = -h / 2;
  // the far half of the wall (its inner face, in shadow), rising 3.4 cm
  const wallTop = bot + 3.4;
  const inner: C2[] = [[-w / 2 + 0.2, bot], [w / 2 - 0.2, bot], [w / 2 - 0.2, wallTop - 0.4], ...Array.from({ length: 31 }, (_, i) => {
    const u = i / 30;
    return [w / 2 - 0.2 - u * (w - 0.4), wallTop - 0.4 + Math.sin(u * Math.PI) * 0.4] as C2;
  })];
  G.hatch(c, S, G.pathCm(S, inner), { box: G.bboxOf(inner), gap: 0.06, kind: 'bend', bend: 0.3, angle: 0, tone: (x) => 0.6 + 0.25 * Math.abs(x) / (w / 2), cross: 0.6, third: 0.85 });
  G.outline(c, S, inner, 0.06);
  for (let k = 1; k < 5; k++) {
    const y = bot + k * 0.7;
    burinD(c, S, Array.from({ length: 31 }, (_, i) => {
      const u = i / 30;
      return [-w / 2 + 0.2 + u * (w - 0.4), y + Math.sin(u * Math.PI) * 0.35] as C2;
    }), 0.03, { taper: 0.05 });
  }
  // two posts and the roof: a little gabled roof of shingles, a winch with a crank, a rope, a bucket
  for (const sx of [-1, 1]) {
    const px = sx * (w / 2 - 0.9);
    const post: C2[] = G.rectPts(px - 0.32, wallTop - 0.4, px + 0.32, h / 2 - 3.4);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, post));
    c.restore();
    G.hatch(c, S, G.pathCm(S, post), { box: G.bboxOf(post), gap: 0.055, angle: Math.PI / 2, tone: (x) => 0.2 + 0.7 * clamp01((x - px + 0.32) / 0.64), cross: 0.7 });
    G.outline(c, S, post, 0.05);
    // the grain
    for (let k = 0; k < 3; k++) burinD(c, S, [[px - 0.15 + k * 0.12, wallTop], [px - 0.12 + k * 0.12, h / 2 - 3.6]], 0.015, { taper: 0.2 });
  }
  const roofY = h / 2 - 3.4;
  const roof: C2[] = [[-w / 2 - 0.3, roofY], [w / 2 + 0.3, roofY], [0.0, h / 2 - 0.1]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, roof));
  c.restore();
  // shingles: rows of scallops
  for (let r = 0; r < 7; r++) {
    const y = roofY + 0.2 + r * 0.45;
    const half = (w / 2 + 0.3) * (1 - (y - roofY) / (h / 2 - 0.1 - roofY));
    for (let x = -half + 0.25; x < half - 0.1; x += 0.55) {
      burinD(c, S, Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * (i / 8);
        return [x + Math.cos(a) * -0.27 + 0.27 * 0, y - Math.sin(a) * 0.22] as C2;
      }), 0.03, { taper: 0.1 });
    }
  }
  G.hatch(c, S, G.pathCm(S, roof), { box: G.bboxOf(roof), gap: 0.07, angle: 0.4, tone: (x) => 0.2 + 0.45 * clamp01(x / (w / 2) + 0.5), cross: 0.65 });
  G.outline(c, S, roof, 0.07);
  // the winch: a log between the posts, its crank, the rope wound on it and hanging into the shaft with a bucket
  const wy = roofY - 1.0;
  const winch: C2[] = G.rectPts(-w / 2 + 1.0, wy - 0.3, w / 2 - 1.0, wy + 0.3);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, winch));
  c.restore();
  G.hatch(c, S, G.pathCm(S, winch), { box: G.bboxOf(winch), gap: 0.05, kind: 'bend', bend: 0, angle: 0, tone: (_x, y) => 0.15 + 0.7 * clamp01((wy + 0.3 - y) / 0.6), cross: 0.7 });
  for (let k = 0; k < 9; k++) burinD(c, S, [[-1.0 + k * 0.25, wy - 0.3], [-0.9 + k * 0.25, wy + 0.3]], 0.035, { taper: 0.05 });
  G.outline(c, S, winch, 0.05);
  burinD(c, S, [[w / 2 - 0.6, wy], [w / 2 + 0.5, wy], [w / 2 + 0.5, wy - 1.0], [w / 2 + 0.9, wy - 1.0]], 0.08, { taper: 0.02 });
  burinD(c, S, [[0.4, wy - 0.3], [0.38, wallTop + 0.4]], 0.06, { taper: 0.02 });
  const bucket: C2[] = [[-0.25, wallTop + 0.4], [1.05, wallTop + 0.4], [0.9, wallTop - 0.8], [-0.1, wallTop - 0.8]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, bucket));
  c.restore();
  G.hatch(c, S, G.pathCm(S, bucket), { box: G.bboxOf(bucket), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.3 + 0.5 * clamp01((x + 0.25) / 1.3), cross: 0.7 });
  G.outline(c, S, bucket, 0.05);
  burinD(c, S, [[-0.25, wallTop + 0.4], [0.4, wallTop + 1.0], [1.05, wallTop + 0.4]], 0.03, { taper: 0.1 });
}
function backCut(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = WELL.back;
  const bot = -h / 2;
  const wallTop = bot + 3.4;
  const roofY = h / 2 - 3.4;
  const wy = roofY - 1.0;
  // the far wall, the two posts, the roof, the winch and its crank, the rope and the bucket: the rest is open air
  c.fill(G.pathCm(S, [[-w / 2 + 0.2, bot], [w / 2 - 0.2, bot], [w / 2 - 0.2, wallTop - 0.4], ...Array.from({ length: 31 }, (_, i) => {
    const u = i / 30;
    return [w / 2 - 0.2 - u * (w - 0.4), wallTop - 0.4 + Math.sin(u * Math.PI) * 0.4] as C2;
  })]));
  for (const sx of [-1, 1]) {
    const px = sx * (w / 2 - 0.9);
    c.fill(G.pathCm(S, G.rectPts(px - 0.34, wallTop - 0.6, px + 0.34, roofY + 0.1)));
  }
  c.fill(G.pathCm(S, [[-w / 2 - 0.35, roofY - 0.05], [w / 2 + 0.35, roofY - 0.05], [0, h / 2 - 0.05]]));
  c.fill(G.pathCm(S, G.rectPts(-w / 2 + 0.95, wy - 0.33, w / 2 - 0.95, wy + 0.33)));
  c.fill(G.pathCm(S, G.rectPts(w / 2 - 0.65, wy - 1.1, w / 2 + 0.98, wy + 0.1)));
  c.fill(G.pathCm(S, G.rectPts(0.3, wallTop + 0.3, 0.48, wy)));
  c.fill(G.pathCm(S, [[-0.3, wallTop + 0.45], [1.1, wallTop + 0.45], [0.95, wallTop - 0.85], [-0.15, wallTop - 0.85]]));
  c.fill(G.pathCm(S, [[-0.3, wallTop + 0.4], [0.4, wallTop + 1.08], [1.1, wallTop + 0.4]]));
}

/**
 * THE WELL'S MEADOW (sweep 7, pass 12, lens B): the page round the well was a flat green tint with 140 tufts strewn
 * evenly, like a wallpaper. Now an engraved meadow: the ground ruled in fine horizontal lines, heavier toward the
 * page's foot (`rule`: tone at the back and at the foot); tufts in clumps of uneven size, larger and more of them
 * toward the foot (`clumps`, `perClump`, `tuft`); a few wildflowers with a touch of colour (`flowers`); a path of
 * flagstones from the page's foot to the curb, right of the note (`path`), spared from the ruling; the colourist's
 * glazes: the green deepening toward the foot (`glaze.deep`, bands laid over each other) and a warm ochre patch
 * where the light falls (`glaze.sun`). The reader's note under the well keeps a clean ground (`clear`, soft-edged).
 */
export const MEADOW = {
  box: { x0: -10, y0: -12, x1: 10, y1: 11 },
  rule: { gap: 0.08, back: 0.06, foot: 0.38 },
  clumps: 84,
  perClump: [3, 7] as [number, number],
  /** a tuft's height (cm): at the back of the page, added at its foot */
  tuft: { back: 0.36, fore: 0.32 },
  flowers: 26,
  /** the flagstone path from the page's foot (right of the note) to the curb: its line (page cm), stone size, count */
  path: { pts: [[8.7, -11.7], [8.2, -9.6], [7.0, -7.9], [5.6, -6.6], [4.3, -5.4]] as C2[], stone: 0.62, n: 9 },
  clear: { x0: -7.3, y0: -11.3, x1: 7.3, y1: -7.9, soft: 0.6 },
  glaze: {
    deep: [{ y1: -2.5, alpha: 0.2 }, { y1: -7.5, alpha: 0.16 }],
    sun: { cx: -4.6, cy: 5.8, rx: 5.6, ry: 3.8, alpha: 0.24 },
  },
};
/** 1 inside the note's clearing, 0 outside (soft edge) */
function meadowClear(x: number, y: number) {
  const C = MEADOW.clear;
  const d = Math.max(C.x0 - x, x - C.x1, C.y0 - y, y - C.y1);
  return clamp01(1 - (d + C.soft) / C.soft);
}
/** where nothing grows: the curb's footprint, the note's clearing, the title */
const meadowBare = (x: number, y: number, pad: number) => Math.hypot(x - WELL.x, y - WELL.y) < CURB_OUT + 0.7 + pad || meadowClear(x, y) > 0.05 || y > 12.4 - pad || Math.abs(x) > 9.6 - pad || y < -11.6 + pad || meadowStones().some((st) => Math.hypot(x - st.x, y - st.y) < st.r + 0.25 + pad * 0.5);
let stonesCache: { x: number; y: number; r: number; pts: C2[] }[] | null = null;
/** the path's flagstones: irregular rounded slabs along MEADOW.path (page cm) */
function meadowStones() {
  if (stonesCache) return stonesCache;
  const P = MEADOW.path, L: number[] = [0];
  for (let i = 1; i < P.pts.length; i++) L.push(L[i - 1] + Math.hypot(P.pts[i][0] - P.pts[i - 1][0], P.pts[i][1] - P.pts[i - 1][1]));
  const total = L[L.length - 1], out: { x: number; y: number; r: number; pts: C2[] }[] = [];
  for (let k = 0; k < P.n; k++) {
    const d = (k + 0.5) / P.n * total;
    let i = 1;
    while (i < L.length - 1 && L[i] < d) i++;
    const u = (d - L[i - 1]) / (L[i] - L[i - 1]);
    const [ax, ay] = P.pts[i - 1], [bx, by] = P.pts[i];
    const side = (h1(k * 3.3 + 0.7) - 0.5) * 0.5;
    const nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
    const x = ax + (bx - ax) * u + (nx / nl) * side, y = ay + (by - ay) * u + (ny / nl) * side;
    const r = P.stone * (0.82 + 0.36 * h1(k * 7.7));
    const rot = h1(k * 2.9) * Math.PI;
    const pts: C2[] = Array.from({ length: 9 }, (_, j) => {
      const a = (j / 9) * Math.PI * 2 + rot;
      const rr = r * (0.8 + 0.3 * h1(k * 11.3 + j * 1.9));
      return [x + Math.cos(a) * rr * 1.15, y + Math.sin(a) * rr * 0.85] as C2;
    });
    out.push({ x, y, r, pts });
  }
  return (stonesCache = out);
}
let tuftsCache: { x: number; y: number; n: number; s: number }[] | null = null;
function meadowTufts() {
  if (tuftsCache) return tuftsCache;
  const M = MEADOW, out: { x: number; y: number; n: number; s: number }[] = [];
  for (let k = 0; k < M.clumps; k++) {
    // more clumps toward the foot: y drawn with a bias down the page
    const u = h1(k * 2.17 + 3);
    const cx = -9.2 + 18.4 * h1(k * 1.31), cy = 11.4 - 22.8 * Math.pow(u, 0.75);
    const fore = clamp01((11 - cy) / 22);
    const m = M.perClump[0] + Math.floor(h1(k * 4.7) * (M.perClump[1] - M.perClump[0] + 1));
    for (let j = 0; j < m; j++) {
      const a = h1(k * 9.1 + j) * Math.PI * 2, r = 0.25 + 0.55 * h1(k * 3.9 + j * 1.3);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6;
      const s = (M.tuft.back + M.tuft.fore * fore) * (0.75 + 0.5 * h1(k + j * 5.5));
      if (meadowBare(x, y, s)) continue;
      out.push({ x, y, n: 3 + Math.floor(h1(k * 5.3 + j) * 4), s });
    }
  }
  return (tuftsCache = out);
}
let flowersCache: { x: number; y: number; color: string }[] | null = null;
function meadowFlowers() {
  if (flowersCache) return flowersCache;
  const out: { x: number; y: number; color: string }[] = [];
  const cols = [GD.ochre, GD.vermilion, '#F4EEDF'];
  for (let k = 0; out.length < MEADOW.flowers && k < 200; k++) {
    const x = -9 + 18 * h1(k * 6.13 + 1), y = -11 + 22 * h1(k * 4.41 + 2);
    if (meadowBare(x, y, 0.4)) continue;
    out.push({ x, y, color: cols[k % 3] });
  }
  return (flowersCache = out);
}

function drawWellPage(page: GdPage) {
  const W = D_ALCH.wishes;
  page.text(W.well, { x: -8, y: 14.3, w: 16, h: 1.5 }, { caps: true, size: 0.8, weight: 700, lines: 1, id: 'gold/alch/well-title' });
  page.draw((c, S) => {
    // the ground round the well: the engraver's meadow (MEADOW): ruled ground, tufts in clumps, wildflowers
    const M = MEADOW, B = M.box;
    const ground = G.rectPts(B.x0, B.y0, B.x1, B.y1);
    G.hatch(c, S, G.pathCm(S, ground), { box: G.bboxOf(ground), gap: M.rule.gap, angle: 0, tone: (x, y) => (M.rule.back + (M.rule.foot - M.rule.back) * clamp01((B.y1 - y) / (B.y1 - B.y0))) * (1 - meadowClear(x, y)), cross: 2, third: 2, seed: 41 });
    // the flagstones: spared from the ruling, cut in a light tone, a heavier line on their shadow side (away from the candle)
    for (const st of meadowStones()) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(G.pathCm(S, st.pts));
      c.restore();
      G.hatch(c, S, G.pathCm(S, st.pts), { box: G.bboxOf(st.pts), gap: 0.05, angle: 0.5 + st.x, tone: (x, y) => 0.16 + 0.38 * clamp01(((x - st.x) - (y - st.y)) / (2 * st.r) + 0.5), cross: 2, third: 2 });
      G.outline(c, S, st.pts, 0.022);
      // the shadow side's run of the outline (rotated so the run doesn't wrap round the polygon's start)
      const lit = ([x, y]: C2) => x - st.x - (y - st.y) <= 0.1 * st.r;
      const k0 = Math.max(0, st.pts.findIndex(lit));
      const ring = [...st.pts.slice(k0), ...st.pts.slice(0, k0)];
      const run = ring.filter((p) => !lit(p));
      if (run.length > 1) burinD(c, S, run, 0.045, { taper: 0.3 });
    }
    for (const t of meadowTufts()) {
      for (let i = 0; i < t.n; i++) {
        const a = Math.PI / 2 + (i / (t.n - 1) - 0.5) * 1.25 + (h1(t.x * 7.1 + i) - 0.5) * 0.25;
        const l = t.s * (0.7 + 0.45 * h1(t.y * 3.3 + i * 1.7));
        burinD(c, S, [[t.x + (i - t.n / 2) * 0.045 * t.s / 0.45, t.y], [t.x + Math.cos(a) * l, t.y + Math.sin(a) * l]], 0.026 + 0.012 * t.s, { taper: 0.35 });
      }
    }
    for (const f of meadowFlowers()) {
      burinD(c, S, [[f.x, f.y - 0.05], [f.x + 0.04, f.y - 0.42]], 0.018, { taper: 0.2 });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + f.x;
        G.outline(c, S, G.ellipsePts(f.x + Math.cos(a) * 0.11, f.y + Math.sin(a) * 0.11, 0.085, 0.085, 8), 0.014);
      }
    }
    // the shaft: a dark round hole, its far inner wall's courses just catching the light
    const hole = G.ellipsePts(WELL.x, WELL.y, WELL.r, WELL.r, 90);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, hole));
    c.restore();
    G.hatch(c, S, G.pathCm(S, hole), { box: G.bboxOf(hole), gap: 0.05, kind: 'rings', center: [WELL.x, WELL.y], tone: (x, y) => 0.75 + 0.25 * clamp01(1 - Math.hypot(x - WELL.x, y - WELL.y) / WELL.r) , cross: 0.6, third: 0.75 });
    G.outline(c, S, hole, 0.08);
    // a ring of coping stones round the rim (printed: the top of the wall)
    for (let k = 0; k < 22; k++) {
      const a0 = (k / 22) * Math.PI * 2, a1 = ((k + 0.92) / 22) * Math.PI * 2;
      const st: C2[] = [...Array.from({ length: 6 }, (_, i) => {
        const a = a0 + (a1 - a0) * (i / 5);
        return [WELL.x + Math.cos(a) * WELL.r, WELL.y + Math.sin(a) * WELL.r] as C2;
      }), ...Array.from({ length: 6 }, (_, i) => {
        const a = a1 - (a1 - a0) * (i / 5);
        return [WELL.x + Math.cos(a) * (WELL.r + 0.75), WELL.y + Math.sin(a) * (WELL.r + 0.75)] as C2;
      })];
      G.hatch(c, S, G.pathCm(S, st), { box: G.bboxOf(st), gap: 0.06, angle: a0 + 1.2, tone: () => 0.2 + 0.4 * (0.5 - 0.5 * Math.cos(a0 - 0.8)), cross: 2, third: 2 });
      G.outline(c, S, st, 0.035);
    }
  });
  page.paint((c, S) => {
    G.washPath(c, S, G.rectPts(-10, -12, 10, 11), GD.verdigris, { alpha: 0.6, stray: 0.2, seed: 95 });
    // the glazes: the grass deeper toward the foot, a warm patch where the light falls, the flowers' touches
    const Gz = MEADOW.glaze;
    Gz.deep.forEach((d, i) => G.washPath(c, S, G.rectPts(-10, -12, 10, d.y1), GD.verdigris, { alpha: d.alpha, stray: 0.35, seed: 97 + i }));
    G.washPath(c, S, G.ellipsePts(Gz.sun.cx, Gz.sun.cy, Gz.sun.rx, Gz.sun.ry, 40), GD.ochre, { alpha: Gz.sun.alpha, stray: 0.4, seed: 99 });
    for (const f of meadowFlowers()) G.washPath(c, S, G.ellipsePts(f.x, f.y, 0.24, 0.24, 12), f.color, { alpha: 0.75, stray: 0.04, seed: f.x });
    // the flagstones keep their own colour: the grass's glazes lifted off them, then a warm stone wash
    for (const st of meadowStones()) {
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = 1;
      c.fillStyle = '#000';
      c.fill(G.pathCm(S, st.pts));
      c.restore();
      G.washPath(c, S, st.pts, '#C2B394', { alpha: 0.6, stray: 0.03, seed: st.y });
    }
    G.washPath(c, S, G.ellipsePts(WELL.x, WELL.y, WELL.r + 0.8, WELL.r + 0.8, 60), '#A2967E', { alpha: 0.57, stray: 0.1, seed: 96 });
  });
}

export function buildWishes(book: GdBook, left: GdPage, right: GdPage) {
  drawBlueprint(left);
  drawWellPage(right);
  const B = WELL.back;
  const back = book.fold(right, {
    x: WELL.x,
    y: WELL.y + CURB_OUT + WELL.backGap,
    w: B.w,
    h: B.h,
    px: 100,
    draw: backDraw,
    cut: backCut,
    paint: (c, S) => {
      G.washPath(c, S, [[-B.w / 2, B.h / 2 - 3.4], [B.w / 2, B.h / 2 - 3.4], [0, B.h / 2]], GD.vermilion, { alpha: 0.7, stray: 0.08, seed: 97 });
      G.washPath(c, S, G.rectPts(-B.w / 2, -B.h / 2, B.w / 2, -B.h / 2 + 3.4), '#8F8470', { alpha: 0.57, stray: 0.08, seed: 98 });
    },
  });
  const curb = new WellCurb(book, right, WELL.x, WELL.y, D_ALCH.wishes.plaque);
  return {
    back,
    curb,
    /** the well's mouth (page cm) */
    mouth: { x: WELL.x, y: WELL.y },
    set(r: number) {
      back.set(r);
      curb.set(clamp01(r * 1.1 - 0.05));
    },
  };
}
export const _unused = { THREE, minJerk, seg, RED };
