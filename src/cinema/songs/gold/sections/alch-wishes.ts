import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { GD } from '../palette.ts';
import { D_ALCH } from '../copy.ts';
import { h1 } from './d-art.ts';
import { burinD, type C2 } from './d-engrave.ts';

/**
 * THE WISHES SPREAD (builder D, alch A8: "Those aren't blueprints. Those are wishes.").
 *   LEFT  A BLUEPRINT: a crisp, measured drawing of a timber truss bridge on two stone piers (every member drawn to
 *         scale, dimension lines with their arrows and figures, lettered parts and their key, a scale of feet), the
 *         whole plate washed blue by the colourist: a blue print. It is printed on the back of the keynote's page,
 *         so it lands face up as that leaf turns over.
 *   RIGHT THE WISHING WELL: a pop-up well (its near wall a fold in front, its far wall with posts, roof, winch and
 *         bucket a taller fold behind, the dark shaft printed between them). The slogans' slips, shaken loose by the
 *         turning leaf, float down and drop into it one by one on "Those are wishes"; the reader's hand writes the
 *         reason beneath.
 *   buildWishes(book, left, right) → { well: { set(r) }, mouth: page cm, note(t0, t1) }
 * Words: copy.ts › D_ALCH.wishes.
 */

export const WELL = {
  /** the shaft's centre and radius on the page (cm) */
  x: 0.4,
  y: -1.2,
  r: 3.5,
  /** the near wall (a fold standing at the shaft's front edge) and the far wall with its roof (behind) */
  front: { w: 9.2, h: 4.4 },
  back: { w: 9.6, h: 12.6 },
};

const RED = INKC.black;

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
      G.setType(c, S, label, { x: x - 1.0, y: mid + 0.32, w: 2.0, h: 0.64 }, { italic: true, size: 0.36, lines: 1, id });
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
    G.washPath(c, S, G.rectPts(box.x0 + 0.1, box.y0 + 0.1, box.x1 - 0.1, box.y1 - 0.1), GD.azurite, { alpha: 0.88, stray: 0.12, seed: 91 });
  });
}

// ---------------------------------------------------------------- the well (right)
function frontDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = WELL.front;
  // the near half of the round stone wall, seen a little from above: courses curve down at the sides
  const top = h / 2, bot = -h / 2;
  const wallPts: C2[] = [[-w / 2, bot], [w / 2, bot], [w / 2, top - 0.6], ...Array.from({ length: 31 }, (_, i) => {
    const u = i / 30;
    return [w / 2 - u * w, top - 0.6 + Math.sin(u * Math.PI) * 0.6] as C2;
  })];
  for (let k = 0; k < 6; k++) {
    const y0 = bot + k * ((h - 0.6) / 6);
    const y1 = y0 + (h - 0.6) / 6;
    for (let j = 0; j < 7; j++) {
      const off = (k % 2) * 0.5;
      const u0 = (j + off) / 7, u1 = (j + 1 + off) / 7;
      if (u0 >= 1) continue;
      const a = Math.min(u1, 1);
      const sag = (u: number) => Math.sin(u * Math.PI) * 0.45;
      const stone: C2[] = [[-w / 2 + u0 * w + 0.04, y0 + sag(u0) + 0.04], [-w / 2 + a * w - 0.04, y0 + sag(a) + 0.04], [-w / 2 + a * w - 0.04, y1 + sag(a) - 0.04], [-w / 2 + u0 * w + 0.04, y1 + sag(u0) - 0.04]];
      const nx = (u0 + a) / 2 - 0.5;
      G.hatch(c, S, G.pathCm(S, stone), { box: G.bboxOf(stone), gap: 0.06, kind: 'bend', bend: -0.12, angle: 0, tone: () => 0.25 + 0.6 * clamp01(nx * 1.4 + 0.45) + 0.1 * h1(k * 7 + j), cross: 0.65 });
      G.outline(c, S, stone, 0.04);
    }
  }
  // the coping (top rim): a lit band
  G.outline(c, S, wallPts, 0.07);
  // a carved plaque: WISHES
  const pl: C2[] = G.rectPts(-2.2, bot + 1.1, 2.2, bot + 2.3);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, pl));
  c.restore();
  G.outline(c, S, pl, 0.06);
  G.setType(c, S, 'WISHES', { x: -2.0, y: bot + 2.2, w: 4.0, h: 1.0 }, { caps: true, size: 0.55, weight: 720, lines: 1, id: 'gold/alch/well-plaque' });
}
function frontCut(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = WELL.front;
  const top = h / 2, bot = -h / 2;
  c.fill(G.pathCm(S, [[-w / 2, bot], [w / 2, bot], [w / 2, top - 0.6], ...Array.from({ length: 31 }, (_, i) => {
    const u = i / 30;
    return [w / 2 - u * w, top - 0.6 + Math.sin(u * Math.PI) * 0.6] as C2;
  })]));
}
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

function drawWellPage(page: GdPage) {
  const W = D_ALCH.wishes;
  page.text(W.well, { x: -8, y: 14.3, w: 16, h: 1.5 }, { caps: true, size: 0.8, weight: 700, lines: 1, id: 'gold/alch/well-title' });
  page.draw((c, S) => {
    // the ground round the well: grass in tufts, a few stones, a path coming in from the foot of the page
    for (let k = 0; k < 140; k++) {
      const x = -9.5 + 19 * h1(k * 1.31), y = -11 + 20 * h1(k * 2.17 + 3);
      if (Math.hypot(x - WELL.x, (y - WELL.y) * 1.0) < WELL.r + 1.1) continue;
      const n = 3 + Math.floor(h1(k * 5.3) * 4);
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + (i / (n - 1) - 0.5) * 1.2;
        burinD(c, S, [[x + (i - n / 2) * 0.05, y], [x + Math.cos(a) * 0.45, y + Math.sin(a) * 0.45]], 0.03, { taper: 0.3 });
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
    G.washPath(c, S, G.rectPts(-10, -12, 10, 11), GD.verdigris, { alpha: 0.22, stray: 0.2, seed: 95 });
    G.washPath(c, S, G.ellipsePts(WELL.x, WELL.y, WELL.r + 0.8, WELL.r + 0.8, 60), '#B9AE9A', { alpha: 0.35, stray: 0.1, seed: 96 });
  });
}

export function buildWishes(book: GdBook, left: GdPage, right: GdPage) {
  drawBlueprint(left);
  drawWellPage(right);
  const F = WELL.front, B = WELL.back;
  const back = book.fold(right, {
    x: WELL.x,
    y: WELL.y + WELL.r * 0.55,
    w: B.w,
    h: B.h,
    px: 100,
    draw: backDraw,
    cut: backCut,
    paint: (c, S) => {
      G.washPath(c, S, [[-B.w / 2, B.h / 2 - 3.4], [B.w / 2, B.h / 2 - 3.4], [0, B.h / 2]], GD.vermilion, { alpha: 0.4, stray: 0.08, seed: 97 });
      G.washPath(c, S, G.rectPts(-B.w / 2, -B.h / 2, B.w / 2, -B.h / 2 + 3.4), '#9E9484', { alpha: 0.35, stray: 0.08, seed: 98 });
    },
  });
  const front = book.fold(right, {
    x: WELL.x,
    y: WELL.y - WELL.r * 0.92,
    w: F.w,
    h: F.h,
    px: 110,
    draw: frontDraw,
    cut: frontCut,
    paint: (c, S) => G.washPath(c, S, G.rectPts(-F.w / 2, -F.h / 2, F.w / 2, F.h / 2), '#A89C88', { alpha: 0.35, stray: 0.08, seed: 99 }),
  });
  return {
    back,
    front,
    /** the well's mouth (page cm) */
    mouth: { x: WELL.x, y: WELL.y },
    set(r: number) {
      back.set(r);
      front.set(clamp01(r * 1.1 - 0.05));
    },
  };
}
export const _unused = { THREE, minJerk, seg, RED };
