import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { mkCanvas } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, setType, stipple, ruleOrn, bboxOf, type P } from '../../../heroes/gd-print.ts';
import { washLayer } from '../../../heroes/gd-b-paper.ts';
import { GD } from '../palette.ts';
import { CH1 } from '../copy.ts';

/**
 * THE DREAM (builder B; ch1's "With the gold we'll feed the hungry, we'll cure every ill"). An EMBLEM, the period's
 * own form for an idea: a motto over a picture over a verse. In a round engraved medallion, a hand reaches out of
 * the clouds holding a horn of plenty that pours loaves, fish, fruit and the physicians' flasks and herbs down over
 * the little town. It is printed plain, and the colourist's washes bloom into it as he sings: the bread and fruit on
 * "feed the hungry", the physic in green on "cure every ill" (the dream is good: it is drawn lovingly).
 *
 *   const dr = buildDream(book, 'dream')     in setup(); dr.right (the emblem), dr.left (its chapter head)
 *   dr.update(t, { feed, cure })             feed / cure 0..1: the washes blooming in
 *   DREAM (page cm): the medallion's centre and radius
 * Words: copy.ts › CH1 (dreamMotto, dreamVerse).
 */

export const DREAM = { cx: 0, cy: 2.0, r: 8.4 };
/**
 * the dream's sky and fields (sweep 7, pass 12, lens B): the medallion stayed a pale grey print round its coloured
 * goods (51.9-55.1); now the colourist's glazes bloom into the whole vision, the sky's blue on "feed" (strongest at
 * the top, gone by the roofs: `sky.top`, `sky.fade` page cm) with the bread, the fields' green in front of the wall
 * on "cure" (`fields.below`). The cloud, the horn and the goods keep their own colours. k: each glaze's strength.
 */
export const DREAM_GLAZE = {
  sky: { color: '#8AAEDD', k: 0.78, top: 10.4, fade: -0.4 },
  fields: { color: GD.verdigris, k: 0.5, below: -3.7 },
};

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
function dense(pts: P[], n = 16): P[] {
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
const line = (c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number) => burin(c, S, dense(pts), w, { taper: 0.25 });
function paper(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, pts));
  c.restore();
}

/** the horn's centreline from its tip (in the hand) to its mouth, and its radius along it */
const HORN = (u: number): P => {
  const x = -4.9 + 5.6 * u + 1.3 * Math.sin(u * Math.PI);
  const y = 6.9 - 3.4 * u + 1.7 * Math.sin(u * Math.PI * 0.9);
  return [x, y];
};
/** the cloud the hand reaches out of (centre) */
const CLOUD: P = [-5.6, 7.6];
const hornR = (u: number) => 0.14 + 1.45 * Math.pow(u, 1.3);

/** what pours out of the horn: positions along the stream (cm), kinds */
type Good = { x: number; y: number; kind: 'loaf' | 'round' | 'fish' | 'apple' | 'grapes' | 'flask' | 'herb'; a: number; s: number };
function goods(): Good[] {
  const out: Good[] = [];
  const kinds: Good['kind'][] = ['loaf', 'apple', 'flask', 'round', 'fish', 'herb', 'grapes', 'loaf', 'flask', 'apple', 'round', 'herb', 'flask', 'loaf', 'apple', 'fish', 'flask', 'grapes', 'round', 'herb', 'loaf', 'flask', 'apple', 'round', 'grapes', 'herb'];
  kinds.forEach((kind, i) => {
    const u = (i + 0.5) / kinds.length;
    // the stream falls from the mouth in a widening arc down and right over the town
    const sx = 1.5 + u * 4.8 + (hash(i * 3.1) - 0.5) * 2.0 * (0.35 + u);
    const sy = 2.4 - u * 4.6 - u * u * 0.6 + (hash(i * 7.7) - 0.5) * 1.0;
    out.push({ x: sx, y: sy, kind, a: (hash(i * 1.9) - 0.5) * 1.6, s: 1.25 + 0.4 * hash(i * 5.3) - 0.3 * u });
  });
  return out;
}
const GOODS = goods();

function goodShape(g: Good): P[] {
  const { x, y, a, s } = g;
  const rot = (pts: P[]): P[] => pts.map(([px, py]) => [x + (px * Math.cos(a) - py * Math.sin(a)) * s, y + (px * Math.sin(a) + py * Math.cos(a)) * s]);
  switch (g.kind) {
    case 'loaf':
      return rot(ellipsePts(0, 0, 0.55, 0.28, 20));
    case 'round':
      return rot(ellipsePts(0, 0, 0.36, 0.33, 20));
    case 'apple':
      return rot(ellipsePts(0, 0, 0.24, 0.23, 16));
    case 'grapes':
      return rot(smooth([[0, 0.32], [0.26, 0.1], [0.12, -0.3], [-0.12, -0.3], [-0.26, 0.1]], true, 4));
    case 'fish':
      return rot(smooth([[-0.55, 0], [-0.1, 0.18], [0.35, 0.05], [0.55, 0.18], [0.5, -0.18], [0.35, -0.05], [-0.1, -0.18]], true, 3));
    case 'flask':
      return rot(smooth([[-0.06, 0.45], [0.06, 0.45], [0.07, 0.18], [0.28, 0.0], [0.26, -0.28], [0, -0.38], [-0.26, -0.28], [-0.28, 0.0], [-0.07, 0.18]], true, 3));
    case 'herb':
      return rot(smooth([[0, 0.45], [0.18, 0.1], [0.08, -0.4], [-0.08, -0.4], [-0.18, 0.1]], true, 3));
  }
}

/** a town seen from outside its wall: houses with steep gables behind a crenellated wall, a church tower (cm) */
function townSkyline(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, wallY: number) {
  // houses (back row first)
  const houses: { x: number; w: number; h: number; row: number }[] = [];
  let x = x0;
  let i = 0;
  while (x < x1 - 0.6) {
    const w = 0.9 + 0.6 * hash(i * 2.7);
    houses.push({ x, w, h: 1.2 + 1.1 * hash(i * 5.1), row: i % 2 });
    x += w * (0.75 + 0.2 * hash(i * 1.3));
    i++;
  }
  for (const row of [1, 0]) for (const hs of houses.filter((q) => q.row === row)) {
    const by = wallY + 0.9 + row * 0.6;
    const top = by + hs.h;
    const gable: P[] = [[hs.x, by], [hs.x + hs.w, by], [hs.x + hs.w, top], [hs.x + hs.w / 2, top + hs.w * 0.7], [hs.x, top]];
    paper(c, S, gable);
    hatch(c, S, pathCm(S, gable), { box: bboxOf(gable), gap: 0.07, angle: 1.57, tone: () => 0.3 + 0.25 * row, cross: 2, third: 2, seed: i });
    outline(c, S, gable, 0.03);
    // a roof slope in shade, a window or two
    const roof: P[] = [[hs.x + hs.w / 2, top + hs.w * 0.7], [hs.x + hs.w, top], [hs.x + hs.w + 0.12, top - 0.08], [hs.x + hs.w / 2 + 0.1, top + hs.w * 0.72]];
    c.save();
    c.fill(pathCm(S, roof));
    c.restore();
    for (let k = 0; k < 2; k++) {
      const wx = hs.x + hs.w * (0.3 + 0.35 * k), wy = by + hs.h * 0.55;
      c.fillRect(S.x(wx - 0.07), S.y(wy + 0.12), S.s(0.14), S.s(0.24));
    }
  }
  // the church: a tower with a spire
  const tx = (x0 + x1) / 2 - 1.4;
  const tower: P[] = [[tx - 0.55, wallY + 0.9], [tx + 0.55, wallY + 0.9], [tx + 0.55, wallY + 4.4], [tx - 0.55, wallY + 4.4]];
  paper(c, S, tower);
  hatch(c, S, pathCm(S, tower), { box: bboxOf(tower), gap: 0.06, angle: 1.57, tone: (xx) => (xx > tx ? 0.75 : 0.2), cross: 2, seed: 77 });
  outline(c, S, tower, 0.035);
  const spire: P[] = [[tx - 0.65, wallY + 4.4], [tx, wallY + 6.6], [tx + 0.65, wallY + 4.4]];
  paper(c, S, spire);
  hatch(c, S, pathCm(S, spire), { box: bboxOf(spire), gap: 0.06, angle: 0.4, tone: (xx) => (xx > tx ? 0.85 : 0.3), cross: 2, seed: 78 });
  outline(c, S, spire, 0.035);
  line(c, S, [[tx, wallY + 6.6], [tx, wallY + 7.1]], 0.03);
  line(c, S, [[tx - 0.18, wallY + 6.9], [tx + 0.18, wallY + 6.9]], 0.03);
  // the wall in front, with merlons and a gate
  const wall: P[] = [[x0, wallY], [x1, wallY], [x1, wallY + 1.0], [x0, wallY + 1.0]];
  paper(c, S, wall);
  hatch(c, S, pathCm(S, wall), { box: bboxOf(wall), gap: 0.08, angle: 0, tone: () => 0.45, cross: 2, seed: 79 });
  outline(c, S, wall, 0.04);
  for (let mx = x0; mx < x1 - 0.2; mx += 0.5) c.fillRect(S.x(mx), S.y(wallY + 1.22), S.s(0.26), S.s(0.22));
  const gx = (x0 + x1) / 2 + 2.2;
  const gate: P[] = smooth([[gx - 0.45, wallY], [gx - 0.45, wallY + 0.6], [gx, wallY + 0.85], [gx + 0.45, wallY + 0.6], [gx + 0.45, wallY]], false, 5);
  c.save();
  c.fill(pathCm(S, gate));
  c.restore();
}

/** the emblem's ink (right page) */
export function drawDream(c: CanvasRenderingContext2D, S: Scale) {
  const D = DREAM;
  c.lineCap = c.lineJoin = 'round';
  const disc = ellipsePts(D.cx, D.cy, D.r, D.r, 160);
  c.save();
  c.clip(pathCm(S, disc));
  // the sky: fine horizontal ruling, a glory of rays out of the cloud
  hatch(c, S, pathCm(S, disc), { box: bboxOf(disc), gap: 0.085, angle: 0, tone: (x, y) => 0.18 + 0.22 * Math.max(0, (y - 2) / 8), cross: 2, third: 2, seed: 2 });
  for (let i = 0; i < 26; i++) {
    const ang = -1.25 + (i / 25) * 1.6;
    const len = i % 2 ? 9.0 : 6.6;
    line(c, S, [[CLOUD[0] + Math.cos(ang) * 1.8, CLOUD[1] + Math.sin(ang) * 1.8], [CLOUD[0] + Math.cos(ang) * len, CLOUD[1] + Math.sin(ang) * len]], i % 2 ? 0.025 : 0.05);
  }
  // the cloud the hand comes out of
  const cloud: P[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = 1 + 0.16 * Math.abs(Math.sin(a * 4.5));
    cloud.push([CLOUD[0] + Math.cos(a) * 2.4 * r, CLOUD[1] + Math.sin(a) * 1.25 * r]);
  }
  paper(c, S, cloud);
  hatch(c, S, pathCm(S, cloud), { box: bboxOf(cloud), gap: 0.075, angle: 0.15, tone: (x, y) => Math.max(0, 0.15 + 0.6 * (CLOUD[1] - 0.2 - y) / 1.4), cross: 0.65, seed: 3 });
  outline(c, S, cloud, 0.04, { seed: 4 });
  // ---- the town below: its wall, its roofs and gables, the church tower, seen from outside the wall
  townSkyline(c, S, -7.6, 7.8, -3.4);
  // the ground in front of the wall
  for (let k = 0; k < 7; k++) line(c, S, smooth([[-8.6, -4.4 - k * 0.5], [-3, -4.2 - k * 0.52], [3, -4.45 - k * 0.5], [8.6, -4.15 - k * 0.52]], false, 8), 0.02 + 0.004 * k);
  // ---- the horn of plenty: fluted, swelling, its mouth open toward the town
  const N = 60;
  const L: P[] = [], R: P[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const p = HORN(u), q = HORN(Math.min(1, u + 0.01)), q0 = HORN(Math.max(0, u - 0.01));
    const tx = q[0] - q0[0], ty = q[1] - q0[1], tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl;
    const r = hornR(u);
    L.push([p[0] + nx * r, p[1] + ny * r]);
    R.push([p[0] - nx * r, p[1] - ny * r]);
  }
  const horn: P[] = [...L, ...R.slice().reverse()];
  paper(c, S, horn);
  // flutes: lines spiralling round the horn, swelling on its shadow side
  for (let f = 0; f < 9; f++) {
    const pts: P[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = HORN(u), q = HORN(Math.min(1, u + 0.01)), q0 = HORN(Math.max(0, u - 0.01));
      const tx = q[0] - q0[0], ty = q[1] - q0[1], tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const ph = f / 9 * Math.PI * 2 + u * 7.0;
      const k = Math.cos(ph);
      if (Math.sin(ph) < -0.2) {
        if (pts.length > 1) burin(c, S, pts.slice(), 0.03 + 0.03 * Math.max(0, -k), { taper: 0.2 });
        pts.length = 0;
        continue;
      }
      pts.push([p[0] + nx * hornR(u) * k, p[1] + ny * hornR(u) * k]);
    }
    if (pts.length > 1) burin(c, S, pts, 0.035, { taper: 0.2 });
  }
  hatch(c, S, pathCm(S, horn), { box: bboxOf(horn), gap: 0.08, angle: -0.6, tone: (x, y) => Math.max(0, 0.15 + 0.5 * ((x - y * 0.4) - (-6 - 8 * 0.4)) / 9) * 0.7, cross: 0.7, seed: 5 });
  outline(c, S, horn, 0.05, { seed: 6 });
  // the mouth: an open ellipse, dark inside
  const m = HORN(1), m0 = HORN(0.98);
  const ma = Math.atan2(m[1] - m0[1], m[0] - m0[0]);
  const mouth = ellipsePts(m[0], m[1], 0.42, hornR(1) * 1.02, 36, ma);
  paper(c, S, mouth);
  hatch(c, S, pathCm(S, mouth), { box: bboxOf(mouth), gap: 0.05, angle: 0.9, tone: () => 0.95, cross: 0.6, seed: 7 });
  outline(c, S, mouth, 0.045, { seed: 8 });
  // ---- the hand out of the cloud, gripping the horn near its tip
  const hp = HORN(0.06);
  const sleeve: P[] = smooth([[CLOUD[0] - 0.4, CLOUD[1] + 0.55], [CLOUD[0] + 0.7, CLOUD[1] + 0.5], [hp[0] - 0.3, hp[1] + 0.7], [hp[0] - 0.7, hp[1] + 0.1], [CLOUD[0] + 0.1, CLOUD[1] - 0.45]], true, 5);
  paper(c, S, sleeve);
  hatch(c, S, pathCm(S, sleeve), { box: bboxOf(sleeve), gap: 0.07, angle: 1.0, tone: (x, y) => (y < 9.0 ? 0.65 : 0.3), cross: 0.6, seed: 9 });
  outline(c, S, sleeve, 0.045, { seed: 10 });
  const fist: P[] = smooth([[hp[0] - 0.55, hp[1] + 0.55], [hp[0] + 0.15, hp[1] + 0.6], [hp[0] + 0.4, hp[1] + 0.15], [hp[0] + 0.2, hp[1] - 0.45], [hp[0] - 0.4, hp[1] - 0.4], [hp[0] - 0.7, hp[1] + 0.05]], true, 5);
  paper(c, S, fist);
  stipple(c, S, pathCm(S, fist), { box: bboxOf(fist), gap: 0.05, r: 0.016, tone: (x, y) => Math.max(0, 0.15 + (x - hp[0]) * 0.5 + (hp[1] - y) * 0.4), seed: 11 });
  outline(c, S, fist, 0.04, { seed: 12 });
  for (let k = 0; k < 3; k++) line(c, S, [[hp[0] - 0.25 + k * 0.2, hp[1] + 0.45], [hp[0] - 0.15 + k * 0.22, hp[1] - 0.25]], 0.02);
  // ---- the goods pouring out, each engraved: bread, fish, fruit, the physicians' flasks and herbs
  for (const g of GOODS) {
    const sh = goodShape(g);
    paper(c, S, sh);
    hatch(c, S, pathCm(S, sh), { box: bboxOf(sh), gap: 0.055, angle: g.a + 0.6, tone: (x, y) => Math.max(0, 0.1 + ((x - g.x) - (y - g.y)) * 0.9), cross: 0.65, seed: Math.round(g.x * 10) });
    outline(c, S, sh, 0.035, { seed: Math.round(g.y * 10) });
    if (g.kind === 'loaf') line(c, S, [[g.x - 0.15 * g.s, g.y + 0.12 * g.s], [g.x + 0.1 * g.s, g.y - 0.08 * g.s]], 0.02);
    if (g.kind === 'round') {
      line(c, S, [[g.x - 0.2 * g.s, g.y], [g.x + 0.2 * g.s, g.y]], 0.018);
      line(c, S, [[g.x, g.y - 0.2 * g.s], [g.x, g.y + 0.2 * g.s]], 0.018);
    }
    if (g.kind === 'apple') line(c, S, [[g.x, g.y + 0.2 * g.s], [g.x + 0.06 * g.s, g.y + 0.36 * g.s]], 0.025);
    if (g.kind === 'fish') c.beginPath(), c.arc(S.x(g.x + 0.3 * g.s * Math.cos(g.a)), S.y(g.y + 0.3 * g.s * Math.sin(g.a)), S.s(0.035), 0, Math.PI * 2), c.fill();
  }
  // motion: a few falling lines along the stream
  for (let i = 0; i < 12; i++) {
    const x = -0.8 + i * 0.5 + hash(i) * 0.3, y = 3.2 - i * 0.55;
    line(c, S, [[x, y], [x - 0.15, y + 0.6]], 0.012);
  }
  c.restore();
  // the medallion's frame: a heavy rule, a fillet and a ring of beads
  for (const [r, w] of [[D.r, 0.09], [D.r + 0.32, 0.03], [D.r + 0.62, 0.05]] as [number, number][]) burin(c, S, ellipsePts(D.cx, D.cy, r, r, 180).concat([[D.cx + r, D.cy]]), w, { taper: 0 });
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    c.beginPath();
    c.arc(S.x(D.cx + Math.cos(a) * (D.r + 0.47)), S.y(D.cy + Math.sin(a) * (D.r + 0.47)), S.s(0.06), 0, Math.PI * 2);
    c.fill();
  }
}

/** the masks of what the washes bloom into (in the medallion's box, 2·r square) */
function maskFor(kinds: Good['kind'][], extra?: (c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, s: number) => void) {
  const D = DREAM;
  const px = 40;
  const W = Math.round(2 * D.r * px);
  const [cv, c] = mkCanvas(W, W);
  const X = (x: number) => (x - (D.cx - D.r)) * px, Y = (y: number) => (D.cy + D.r - y) * px;
  c.fillStyle = '#fff';
  c.filter = 'blur(2px)';
  for (const g of GOODS) {
    if (!kinds.includes(g.kind)) continue;
    const sh = goodShape(g);
    c.beginPath();
    sh.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
    c.closePath();
    c.fill();
  }
  extra?.(c, X, Y, px);
  return cv;
}

export interface Dream {
  left: GdPage;
  right: GdPage;
  update(t: number, o: { feed: number; cure: number }): void;
}

/**
 * the colourist's glazes over the dream (dream cm masks, DREAM's square at maskFor's 40 px/cm), each with its colour and
 * its full strength: ch1's emblem lays them as wash layers brought up on the words (buildDream); ch2's miniature on the
 * map prints them whole (paintDreamMini)
 */
function dreamGlazes() {
  const D = DREAM;
  const bread = maskFor(['loaf', 'round', 'grapes', 'fish']);
  const fruit = maskFor(['apple'], (c, X, Y, px) => {
    // the town's roofs warm a little with the bread
    c.globalAlpha = 0.45;
    c.filter = 'blur(10px)';
    c.beginPath();
    c.ellipse(X(0.1), Y(-1.2), 7.2 * px, 2.2 * px, 0, 0, Math.PI * 2);
    c.fill();
  });
  const physic = maskFor(['flask', 'herb']);
  const horn = maskFor([], (c, X, Y) => {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = HORN(i / 40);
      const r = hornR(i / 40);
      if (i === 0) c.moveTo(X(p[0]), Y(p[1] + r));
      c.lineTo(X(p[0]), Y(p[1] + r));
    }
    for (let i = 40; i >= 0; i--) {
      const p = HORN(i / 40);
      c.lineTo(X(p[0]), Y(p[1] - hornR(i / 40)));
    }
    c.closePath();
    c.fill();
  });
  // the sky and the fields (DREAM_GLAZE): clipped to the medallion, the cloud, the horn and the goods lifted out
  const spare = (c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number) => {
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 1 + 0.16 * Math.abs(Math.sin(a * 4.5));
      const x = CLOUD[0] + Math.cos(a) * 2.4 * r, y = CLOUD[1] + Math.sin(a) * 1.25 * r;
      if (i === 0) c.moveTo(X(x), Y(y));
      else c.lineTo(X(x), Y(y));
    }
    c.closePath();
    c.fill();
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = HORN(i / 40);
      c.lineTo(X(p[0]), Y(p[1] + hornR(i / 40) + 0.1));
    }
    for (let i = 40; i >= 0; i--) {
      const p = HORN(i / 40);
      c.lineTo(X(p[0]), Y(p[1] - hornR(i / 40) - 0.1));
    }
    c.closePath();
    c.fill();
    for (const g of GOODS) {
      c.beginPath();
      goodShape(g).forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
      c.closePath();
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  };
  const disc = (c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, px: number) => {
    c.beginPath();
    c.arc(X(D.cx), Y(D.cy), D.r * px, 0, Math.PI * 2);
    c.clip();
  };
  const SG = DREAM_GLAZE;
  const sky = maskFor([], (c, X, Y, px) => {
    c.save();
    disc(c, X, Y, px);
    const g = c.createLinearGradient(0, Y(SG.sky.top), 0, Y(SG.sky.fade));
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, c.canvas.width, Y(SG.sky.fade));
    spare(c, X, Y);
    c.restore();
  });
  const fields = maskFor([], (c, X, Y, px) => {
    c.save();
    disc(c, X, Y, px);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(0, Y(SG.fields.below), c.canvas.width, c.canvas.height);
    spare(c, X, Y);
    c.restore();
  });
  return {
    sky: { mask: sky, color: SG.sky.color, k: SG.sky.k },
    fields: { mask: fields, color: SG.fields.color, k: SG.fields.k },
    horn: { mask: horn, color: '#d7b45a', k: 0.55 },
    bread: { mask: bread, color: GD.ochre, k: 0.75 },
    fruit: { mask: fruit, color: GD.vermilion, k: 0.55 },
    physic: { mask: physic, color: GD.verdigris, k: 0.85 },
  };
}

export function buildDream(book: GdBook, name = 'dream'): Dream {
  const s = book.spread(name);
  const D = DREAM;
  s.right.text(CH1.dreamMotto, { x: -9.4, y: 14.4, w: 18.8, h: 1.4 }, { caps: true, weight: 700, size: 0.66, id: 'gold/dream/motto' });
  s.right.draw((c, S) => drawDream(c, S));
  s.right.draw((c, S) => ruleOrn(c, S, -5, 5, -7.95, 0.03));
  s.right.text(CH1.dreamVerse, { x: -8.8, y: -8.5, w: 17.6, h: 2.6 }, { italic: true, size: 0.5, lines: 2, id: 'gold/dream/verse' });
  s.right.plate({ x0: -9.8, y0: -11.6, x1: 9.8, y1: 12.2 });
  // the colourist's washes, laid as glazes over the print and brought up on the words
  const m = s.right.mount(D.cx, D.cy, 0.003);
  const G = dreamGlazes();
  const SG = DREAM_GLAZE;
  // made in this order (their draw order among equals), added below in the layering order
  const [bread, fruit, physic, horn, sky, fields] = (['bread', 'fruit', 'physic', 'horn', 'sky', 'fields'] as const).map((n) => washLayer(2 * D.r, 2 * D.r, G[n].mask, G[n].color));
  for (const l of [sky, fields, horn, bread, fruit, physic]) m.add(l);
  const k = (l: THREE.Mesh) => (l.material as THREE.ShaderMaterial).uniforms.uK as { value: number };
  return {
    left: s.left,
    right: s.right,
    update(t, o) {
      k(sky).value = SG.sky.k * o.feed;
      k(fields).value = SG.fields.k * o.cure;
      k(horn).value = 0.55 * Math.max(o.feed, 0.25);
      k(bread).value = 0.75 * o.feed;
      k(fruit).value = 0.55 * o.feed;
      k(physic).value = 0.85 * o.cure;
      void t;
    },
  };
}

/**
 * ch2's miniature of the dream on the map (sweep 7, critic #3: under the lifted slip it read as a small, pale, sepia
 * roundel beside ch1's glazed emblem): the colourist's glazes printed whole into the page's wash, the sky's blue, the
 * fields' green, the bread, fruit, physic and horn (dreamGlazes, each at its full strength times MINI_GLAZE, stronger than ch1's: the miniature is
 * small and must read as the frame's most coloured thing). `S` maps
 * the dream's own cm to the page's wash canvas (as drawDream's scale does for the ink); call it from page.paint.
 */
export const MINI_GLAZE = 1.25;
export function paintDreamMini(c: CanvasRenderingContext2D, S: Scale) {
  const D = DREAM;
  const G = dreamGlazes();
  const x0 = S.x(D.cx - D.r), y0 = S.y(D.cy + D.r), sz = S.s(2 * D.r);
  for (const n of ['sky', 'fields', 'horn', 'bread', 'fruit', 'physic'] as const) {
    const g = G[n];
    const [tc, tx] = mkCanvas(g.mask.width, g.mask.height);
    tx.fillStyle = g.color;
    tx.fillRect(0, 0, tc.width, tc.height);
    tx.globalCompositeOperation = 'destination-in';
    tx.drawImage(g.mask, 0, 0);
    c.save();
    c.globalAlpha = Math.min(1, g.k * MINI_GLAZE);
    c.drawImage(tc, x0, y0, sz, sz);
    c.restore();
  }
}
