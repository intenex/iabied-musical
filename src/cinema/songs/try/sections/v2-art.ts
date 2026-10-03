import { fitText, drawFitted, type FitResult } from '../../../kit/fit.ts';
import { h2, vnoise2, mkCanvas, letterStrokes } from '../../../heroes/ft-page.ts';
import { FT } from '../palette.ts';

/**
 * Builder C's flat art for v2 (canvases): the archive card's two faces (the
 * front's card stock under the sewn patch; the back's ruled index card with
 * the typed failure report, carbon-black and red-ribbon type), the pen's
 * sketches on the card backs (stroke lists in card cm, each with its own time
 * window, drawn up to t), the typed slips and the space caption strip.
 * Deterministic (hash noise). Every word comes from the caller (copy.ts).
 */

/** px per cm on the card faces */
export const CARD_PX = 120;
export const CARD = { w: 13.2, h: 6.3 };

// ---------------------------------------------------------------- paper
function fibre(c: CanvasRenderingContext2D, W: number, H: number, seed: number, amt = 1) {
  const img = c.getImageData(0, 0, W, H);
  const d = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const n = 1 + amt * (0.035 * (vnoise2(x / 9, y / 9, seed) - 0.5) + 0.03 * (vnoise2(x / 2.5, y / 2.5, seed + 1) - 0.5) + 0.02 * (h2(x, y, seed) - 0.5));
      d[i] = Math.min(255, d[i] * n);
      d[i + 1] = Math.min(255, d[i + 1] * n);
      d[i + 2] = Math.min(255, d[i + 2] * n);
    }
  c.putImageData(img, 0, 0);
  // a few long fibres
  c.save();
  c.lineCap = 'round';
  for (let k = 0; k < (W * H) / 9000; k++) {
    const x = h2(k, seed, 1) * W, y = h2(k, seed, 2) * H, a = h2(k, seed, 3) * 6.28, L = 6 + 18 * h2(k, seed, 4);
    c.strokeStyle = h2(k, seed, 5) < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(90,70,40,0.10)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a + 0.5) * L * 0.5, y + Math.sin(a + 0.5) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L);
    c.stroke();
  }
  c.restore();
}

/** aged edges: a warm darkening toward the border and a little corner wear */
function edges(c: CanvasRenderingContext2D, W: number, H: number, k = 1) {
  c.save();
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(150,110,50,${0.08 * k})`);
  g.addColorStop(0.08, 'rgba(150,110,50,0)');
  g.addColorStop(0.92, 'rgba(150,110,50,0)');
  g.addColorStop(1, `rgba(150,110,50,${0.1 * k})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const g2 = c.createLinearGradient(0, 0, W, 0);
  g2.addColorStop(0, `rgba(150,110,50,${0.07 * k})`);
  g2.addColorStop(0.04, 'rgba(150,110,50,0)');
  g2.addColorStop(0.96, 'rgba(150,110,50,0)');
  g2.addColorStop(1, `rgba(150,110,50,${0.08 * k})`);
  c.fillStyle = g2;
  c.fillRect(0, 0, W, H);
  c.restore();
}

/** the front: plain manila card stock (the patch is sewn on in 3D), a small printed archive line */
export function cardFront(o: { seed: number; print: string; no: string; id: string }) {
  const W = Math.round(CARD.w * CARD_PX), H = Math.round(CARD.h * CARD_PX);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#E7D6AE';
  c.fillRect(0, 0, W, H);
  fibre(c, W, H, o.seed, 1.4);
  edges(c, W, H, 1.3);
  // printed in archive blue, small, along the hinge side
  const px = CARD_PX;
  c.fillStyle = 'rgba(31,62,140,0.78)';
  const r = fitText(c, o.print, { x: W - 4.6 * px, y: 0.35 * px, w: 4.2 * px, h: 0.42 * px }, { id: `${o.id}/print`, family: 'Martian Mono', weight: 500, maxSize: 0.3 * px, minSize: 10, tracking: 0.08, align: 'right', valign: 'middle', upper: true });
  drawFitted(c, r);
  const r2 = fitText(c, o.no, { x: W - 4.6 * px, y: H - 0.8 * px, w: 4.2 * px, h: 0.45 * px }, { id: `${o.id}/no`, family: 'Martian Mono', weight: 500, maxSize: 0.32 * px, minSize: 10, tracking: 0.08, align: 'right', valign: 'middle', upper: true });
  drawFitted(c, r2);
  // the sewing: a ring of needle holes round where the patch sits (the stitches are on the patch's roll)
  return cv;
}

// ---------------------------------------------------------------- typewriter ink
/** fitted text as typed: each letter a touch heavier or lighter, a hair off the line, the ribbon's fuzz */
export function typeInk(c: CanvasRenderingContext2D, r: FitResult, color: string, seed = 1) {
  c.save();
  c.font = r.font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
  c.fillStyle = color;
  r.lines.forEach((ln, li) => {
    let x = ln.x;
    for (let i = 0; i < ln.text.length; i++) {
      const ch = ln.text[i];
      const hv = h2(i + seed * 31, li, 7);
      c.globalAlpha = 0.66 + 0.34 * hv;
      const dy = (h2(i + seed * 17, li, 8) - 0.5) * r.size * 0.06;
      c.fillText(ch, x, ln.y + dy);
      // the ribbon's halo: a faint offset strike (carbon smudge)
      c.globalAlpha = 0.12 * hv;
      c.fillText(ch, x + r.size * 0.025, ln.y + dy + r.size * 0.02);
      x += c.measureText(ch).width + r.tracking;
    }
  });
  c.restore();
}

// ---------------------------------------------------------------- the back: the ruled index card, typed
export interface ReportWords {
  head: string;
  no: string;
  mission: string;
  name: string;
  year: string;
  /** prefix (red ribbon) and the rest (carbon) */
  causePre: string;
  cause: string;
  status: string;
  costLabel: string;
  cost: string;
}
/** the text zone on the back (card cm from the hinge side, from the top) */
export const BACK = { x0: 0.45, x1: 6.55, rule: 1.12, pitch: 0.6 };

/** the static base of a card back: stock, the red rule and blue lines, the typed report, the patch's stitch ring */
export function cardBack(w: ReportWords, o: { seed: number; id: string; ring: { x: number; y: number; r: number }; threads: string[] }) {
  const px = CARD_PX;
  const W = Math.round(CARD.w * px), H = Math.round(CARD.h * px);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#F5F1E4';
  c.fillRect(0, 0, W, H);
  fibre(c, W, H, o.seed + 40, 1);
  // the index card's print: one red rule, pale blue lines
  c.fillStyle = 'rgba(206,40,48,0.75)';
  c.fillRect(0, BACK.rule * px, W, 0.03 * px);
  c.fillStyle = 'rgba(80,130,190,0.42)';
  for (let y = BACK.rule + BACK.pitch; y < CARD.h - 0.2; y += BACK.pitch) c.fillRect(0, y * px, W, 0.018 * px);
  edges(c, W, H, 1);
  // the patch's stitch ring, from the other side: the bobbin thread in a circle of short stitches, two loose tails taped down
  const R = o.ring;
  c.save();
  c.lineCap = 'round';
  const nS = Math.round((2 * Math.PI * R.r) / 0.32);
  for (let i = 0; i < nS; i++) {
    const a0 = (i / nS) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / nS * 0.72;
    c.strokeStyle = 'rgba(70,64,58,0.75)';
    c.lineWidth = 0.035 * px;
    c.beginPath();
    c.arc(R.x * px, R.y * px, R.r * px, a0, a1);
    c.stroke();
    // the needle hole at each end
    c.fillStyle = 'rgba(40,30,20,0.55)';
    c.beginPath();
    c.arc(R.x * px + Math.cos(a0) * R.r * px, R.y * px + Math.sin(a0) * R.r * px, 0.018 * px, 0, 6.283);
    c.fill();
  }
  // tails
  const tail = (a: number, col: string, k: number) => {
    const x0 = R.x * px + Math.cos(a) * R.r * px, y0 = R.y * px + Math.sin(a) * R.r * px;
    c.strokeStyle = col;
    c.lineWidth = 0.03 * px;
    c.beginPath();
    c.moveTo(x0, y0);
    c.bezierCurveTo(x0 + 0.4 * px * k, y0 + 0.5 * px, x0 + 0.9 * px * k, y0 + 0.2 * px, x0 + 1.25 * px * k, y0 + 0.75 * px);
    c.stroke();
  };
  tail(1.25, o.threads[0] ?? FT.threadGold, 1);
  tail(1.3, o.threads[1] ?? FT.threadNavy, 0.8);
  // a bit of masking tape over the tails
  c.translate(R.x * px + Math.cos(1.28) * R.r * px + 0.6 * px, R.y * px + Math.sin(1.28) * R.r * px + 0.4 * px);
  c.rotate(-0.35);
  c.fillStyle = 'rgba(232,218,170,0.82)';
  c.fillRect(-0.7 * px, -0.28 * px, 1.4 * px, 0.56 * px);
  c.restore();

  // the typed report
  const line = (k: number) => BACK.rule + BACK.pitch * k - 0.08; // baseline row k (1 = first under the rule)
  const box = (k: number, rows = 1) => ({ x: BACK.x0 * px, y: (line(k) - 0.46) * px, w: (BACK.x1 - BACK.x0) * px, h: (BACK.pitch * (rows - 1) + 0.5) * px });
  const carbon = '#20232E';
  const red = '#B3171D';
  const ty = (text: string, b: { x: number; y: number; w: number; h: number }, id: string, color: string, o2: { align?: 'left' | 'right'; max?: number; lines?: number } = {}) => {
    const r = fitText(c, text, b, { id: `${o.id}/${id}`, family: 'Martian Mono', weight: 450, maxSize: (o2.max ?? 0.34) * px, minSize: 12, tracking: 0.01, align: o2.align ?? 'left', valign: 'bottom', upper: true, lineHeight: BACK.pitch / (o2.max ?? 0.34), maxLines: o2.lines ?? 1, padding: 1 });
    typeInk(c, r, color, o.seed + id.length);
    return r;
  };
  // header above the red rule
  ty(w.head, { x: BACK.x0 * px, y: 0.3 * px, w: 3.6 * px, h: 0.72 * px }, 'head', carbon, { max: 0.4 });
  ty(w.no, { x: (BACK.x1 - 2.2) * px, y: 0.3 * px, w: 2.2 * px, h: 0.72 * px }, 'no', carbon, { align: 'right', max: 0.32 });
  ty(`${w.mission}: ${w.name} (${w.year})`, box(1), 'mission', carbon);
  // the cause: red ribbon for its prefix, carbon for the rest, wrapped onto the ruled lines
  const pre = w.causePre ? w.causePre + ' ' : '';
  const full = pre + w.cause;
  const rc = fitText(c, full, box(2, 3), { id: `${o.id}/cause`, family: 'Martian Mono', weight: 450, maxSize: 0.34 * px, minSize: 12, tracking: 0.01, align: 'left', valign: 'top', upper: true, lineHeight: BACK.pitch / 0.34, maxLines: 3, padding: 1 });
  // snap the cause's lines onto the rules
  rc.lines.forEach((ln, i) => (ln.y = (line(2 + i) - 0.02) * px - rc.size * 0.15));
  typeInkSplit(c, rc, pre.length, red, carbon, o.seed + 3);
  const after = 2 + rc.lines.length;
  ty(w.status, box(after), 'status', carbon);
  // the cost is the red price stamp (3D, it lands on its word)
  return cv;
}

/** a fitted block typed with its first `n` characters in one colour (the red ribbon), the rest in another */
function typeInkSplit(c: CanvasRenderingContext2D, r: FitResult, n: number, colA: string, colB: string, seed: number) {
  c.save();
  c.font = r.font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${r.tracking}px`;
  let k = 0;
  r.lines.forEach((ln, li) => {
    let x = ln.x;
    for (let i = 0; i < ln.text.length; i++, k++) {
      const ch = ln.text[i];
      const hv = h2(i + seed * 31, li, 7);
      c.fillStyle = k < n ? colA : colB;
      c.globalAlpha = 0.66 + 0.34 * hv;
      const dy = (h2(i + seed * 17, li, 8) - 0.5) * r.size * 0.06;
      c.fillText(ch, x, ln.y + dy);
      c.globalAlpha = 0.12 * hv;
      c.fillText(ch, x + r.size * 0.025, ln.y + dy + r.size * 0.02);
      x += c.measureText(ch).width + r.tracking;
    }
    k++; // the space the line break ate
  });
  c.restore();
}

// ---------------------------------------------------------------- the pen on the card (sketches)
export type Pts = [number, number][];
export interface Sk {
  /** polylines in card cm (x from the hinge side, y down from the top) */
  pts: Pts[];
  t0: number;
  t1: number;
  color?: 'ink' | 'red' | 'blue';
  w?: number;
  dash?: number[];
}
const INK = { ink: '#121318', red: '#B0141B', blue: '#1F3E8C' };

/** hand lettering (the page's single-stroke capitals) at (x, y) baseline-left in card cm, y down; size = cap height */
export function letters(text: string, x: number, y: number, size: number, o: { align?: 'left' | 'center' | 'right'; rot?: number; seed?: number } = {}): Pts[] {
  const ls = letterStrokes(text, size, { slant: 0.1, jitter: 0.04, seed: o.seed ?? 3 });
  const ax = o.align === 'center' ? -ls.width / 2 : o.align === 'right' ? -ls.width : 0;
  const cr = Math.cos(o.rot ?? 0), sr = Math.sin(o.rot ?? 0);
  // letterStrokes are y up; the card is y down
  return ls.strokes.map((s) => s.map(([px, py]) => {
    const lx = px + ax, ly = -py;
    return [x + lx * cr - ly * sr, y + lx * sr + ly * cr] as [number, number];
  }));
}
export const lettersW = (text: string, size: number) => letterStrokes(text, size, { slant: 0.1 }).width;

/** a polyline's length */
const plen = (p: Pts) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/** draw the sketches as they stand at t (each runs its strokes in order over [t0, t1]) */
export function drawSketches(c: CanvasRenderingContext2D, sks: Sk[], t: number) {
  const px = CARD_PX;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const s of sks) {
    if (t <= s.t0) continue;
    const u = Math.min(1, (t - s.t0) / Math.max(1e-3, s.t1 - s.t0));
    const lens = s.pts.map(plen);
    const total = lens.reduce((a, b) => a + b, 0) + 0.25 * s.pts.length;
    let budget = u * total;
    const col = INK[s.color ?? 'ink'];
    const w = (s.w ?? 0.04) * px;
    c.setLineDash((s.dash ?? []).map((d) => d * px));
    for (let i = 0; i < s.pts.length && budget > 0; i++) {
      const p = s.pts[i];
      const L = lens[i];
      const take = Math.min(L, budget);
      budget -= L + 0.25;
      // a little bleed into the fibre, then the line
      for (const [ww, a] of [[w * 1.9, 0.12], [w, 0.92]] as const) {
        c.strokeStyle = col;
        c.globalAlpha = a;
        c.lineWidth = ww;
        c.beginPath();
        let acc = 0;
        c.moveTo(p[0][0] * px, p[0][1] * px);
        for (let k = 1; k < p.length; k++) {
          const d = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
          if (acc + d >= take) {
            const f = (take - acc) / Math.max(1e-6, d);
            c.lineTo((p[k - 1][0] + (p[k][0] - p[k - 1][0]) * f) * px, (p[k - 1][1] + (p[k][1] - p[k - 1][1]) * f) * px);
            break;
          }
          c.lineTo(p[k][0] * px, p[k][1] * px);
          acc += d;
        }
        if (p.length === 1) c.lineTo(p[0][0] * px + 0.5, p[0][1] * px);
        c.stroke();
      }
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- shape helpers for sketches (card cm, y down)
export const circlePts = (cx: number, cy: number, r: number, a0 = 0, a1 = Math.PI * 2, n = 48): Pts => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number];
});
export const linePts = (x0: number, y0: number, x1: number, y1: number): Pts => [[x0, y0], [x1, y1]];
export const curvePts = (p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], n = 32): Pts =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = 1 - u;
    return [v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]] as [number, number];
  });
/** a hand's wobble on a polyline (deterministic) */
export const wobble = (p: Pts, amt = 0.02, seed = 1): Pts => p.map(([x, y], i) => [x + (vnoise2(i * 0.3, seed, 3) - 0.5) * amt * 2, y + (vnoise2(i * 0.3, seed, 4) - 0.5) * amt * 2] as [number, number]);

// ---------------------------------------------------------------- typed slips (on the page) and the space caption (HUD)
/** a typed slip on cream bond (page paper object), caption typed in carbon */
export function slipDraw(text: string, id: string) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = '#F7F2E2';
    c.fillRect(0, 0, W, H);
    fibre(c, W, H, 11, 0.8);
    edges(c, W, H, 0.8);
    // the tape across the top edge covers ~0.8 cm: the type starts below it
    const pad = H * 0.1;
    const top = H * 0.26;
    const r = fitText(c, text, { x: pad, y: top, w: W - 2 * pad, h: H - top - pad }, { id, family: 'Martian Mono', weight: 500, maxSize: H * 0.2, minSize: 10, tracking: 0.02, align: 'left', valign: 'middle', upper: true, lineHeight: 1.22 });
    typeInk(c, r, '#1C1B1F', 5);
  };
}

/** the LOST stamp's art: the word big, the date small under it (black on clear; stampCanvas inks it) */
export function lostArt(word: string, date: string, id: string) {
  const px = 80;
  const W = Math.round(6.2 * px), H = Math.round(2.6 * px);
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#000';
  const r1 = fitText(c, word, { x: W * 0.1, y: H * 0.1, w: W * 0.8, h: H * 0.58 }, { id: `${id}/word`, family: 'Big Shoulders Display', weight: 900, maxSize: H * 0.62, minSize: 20, tracking: 0.14, align: 'center', valign: 'middle', upper: true });
  drawFitted(c, r1);
  const r2 = fitText(c, date, { x: W * 0.15, y: H * 0.64, w: W * 0.7, h: H * 0.24 }, { id: `${id}/date`, family: 'Martian Mono', weight: 600, maxSize: H * 0.18, minSize: 10, tracking: 0.12, align: 'center', valign: 'middle', upper: true });
  drawFitted(c, r2);
  return cv;
}
