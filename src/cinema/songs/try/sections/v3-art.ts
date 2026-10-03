import { mkCanvas, h2, vnoise2, type Strokes } from '../../../heroes/ft-page.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';

/**
 * V3 art (builder D): the canvases and pen strokes the section draws onto the
 * page. Words come from copy.ts › V3 (passed in by the caller).
 *   - clipping2026Draw  the 2026 newspaper clipping (masthead, kicker, headline, deck, a halftone photo of a
 *                       datacenter aisle, the source line), aged newsprint
 *   - washCanvas        an uneven wash of machine-blue ink (the hijacked NEXT box)
 *   - squareRow         a row of pen squares at the tray's pitch (memory past the slot)
 *   - boxWithSkip       the sealed box drawn in pen, with one tiny skip in its line (the hole nobody saw)
 *   - braceStrokes, arrowStrokes, escapeStrokes
 */

// ---------------------------------------------------------------- halftone (a newspaper's 45° screen)
function halftone(src: HTMLCanvasElement, cell: number, paper: string, ink: string) {
  const W = src.width, H = src.height;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = paper;
  c.fillRect(0, 0, W, H);
  const d = src.getContext('2d')!.getImageData(0, 0, W, H).data;
  c.fillStyle = ink;
  const a = Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
  const R = Math.hypot(W, H);
  for (let v = -R; v < R; v += cell)
    for (let u = -R; u < R; u += cell) {
      const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      const xi = Math.min(W - 1, Math.max(0, x | 0)), yi = Math.min(H - 1, Math.max(0, y | 0));
      const lum = d[(yi * W + xi) * 4] / 255;
      const r = (cell / 2) * Math.sqrt(1 - lum) * 1.2;
      if (r < 0.35) continue;
      c.beginPath();
      c.arc(x, y, r, 0, 6.2832);
      c.fill();
    }
  return cv;
}

/** the photo: a datacenter aisle, racks receding, status lights, a bright end door (greyscale) */
function aislePhoto(W: number, H: number) {
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#6A6A6A';
  c.fillRect(0, 0, W, H);
  const vx = W * 0.56, vy = H * 0.46;
  // ceiling and floor planes
  const ceil = c.createLinearGradient(0, 0, 0, vy);
  ceil.addColorStop(0, '#8A8A8A');
  ceil.addColorStop(1, '#D0D0D0');
  c.fillStyle = ceil;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(W, 0);
  c.lineTo(vx + W * 0.05, vy - H * 0.06);
  c.lineTo(vx - W * 0.05, vy - H * 0.06);
  c.fill();
  const floor = c.createLinearGradient(0, vy, 0, H);
  floor.addColorStop(0, '#C8C8C8');
  floor.addColorStop(1, '#707070');
  c.fillStyle = floor;
  c.beginPath();
  c.moveTo(0, H);
  c.lineTo(W, H);
  c.lineTo(vx + W * 0.05, vy + H * 0.06);
  c.lineTo(vx - W * 0.05, vy + H * 0.06);
  c.fill();
  // ceiling light strips
  for (let k = 0; k < 7; k++) {
    const u = 1 - Math.pow(0.72, k + 1);
    const y = vy - H * 0.06 - (vy - H * 0.06) * (1 - u);
    c.fillStyle = `rgba(255,255,255,${0.75 - k * 0.08})`;
    c.fillRect(vx - (W * 0.2) * (1 - u) - 4, y, (W * 0.4) * (1 - u) + 8, Math.max(1.5, 9 * (1 - u)));
  }
  // the rack walls, each a run of cabinets with blinking status lights
  for (const side of [-1, 1]) {
    const xNear = side < 0 ? 0 : W, xFar = vx + side * W * 0.05;
    for (let k = 0; k < 9; k++) {
      const u0 = k / 9, u1 = (k + 0.92) / 9;
      const p = (u: number) => Math.pow(u, 0.55);
      const xa = xNear + (xFar - xNear) * p(u0), xb = xNear + (xFar - xNear) * p(u1);
      const ta = H * 0.04 + (vy - H * 0.06 - H * 0.04) * p(u0), tb = H * 0.04 + (vy - H * 0.06 - H * 0.04) * p(u1);
      const ba = H * 0.96 - (H * 0.96 - vy - H * 0.06) * p(u0), bb = H * 0.96 - (H * 0.96 - vy - H * 0.06) * p(u1);
      c.fillStyle = k % 2 ? '#3A3A3A' : '#4A4A4A';
      c.beginPath();
      c.moveTo(xa, ta);
      c.lineTo(xb, tb);
      c.lineTo(xb, bb);
      c.lineTo(xa, ba);
      c.fill();
      // lights
      for (let j = 0; j < 14; j++) {
        if (h2(k, j, side + 3) < 0.45) continue;
        const v = 0.15 + 0.7 * (j / 14);
        const xx = xa + (xb - xa) * (0.2 + 0.6 * h2(k, j, 9));
        const yy = ta + (ba - ta) * v + ((tb - ta) * 0.3) * (xx - xa) / Math.max(1, xb - xa);
        c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * h2(k, j, 4)})`;
        c.fillRect(xx, yy, Math.max(1.5, 4 * (1 - p(u0))), Math.max(1.5, 3 * (1 - p(u0))));
      }
    }
  }
  // the bright door at the end of the aisle
  c.fillStyle = '#F2F2F2';
  c.fillRect(vx - W * 0.035, vy - H * 0.055, W * 0.07, H * 0.11);
  const [bv, b] = mkCanvas(W, H);
  b.filter = 'blur(1.4px)';
  b.drawImage(cv, 0, 0);
  b.filter = 'none';
  return bv;
}

/** the 2026 clipping: masthead strip, kicker, headline, deck, the halftone photo, the source line; aged newsprint */
export function clipping2026Draw(w: { masthead: string; date: string; kicker: string; headline: string; deck: string; source: string }) {
  return (c: CanvasRenderingContext2D, W: number, H: number) => {
    c.fillStyle = '#ECE5D2';
    c.fillRect(0, 0, W, H);
    const m = W * 0.06;
    const ink = '#18171A';
    c.fillStyle = ink;
    // masthead strip (the clipping kept the bottom of it)
    let r = fitText(c, w.masthead, { x: m, y: H * 0.012, w: W - 2 * m, h: H * 0.075 }, { id: 'try/v3/clip-masthead', family: 'Fraunces', weight: 900, maxSize: H * 0.07, minSize: 8, tracking: 0.03, align: 'center', valign: 'middle', upper: true, padding: 1 });
    drawFitted(c, r);
    c.fillRect(m, H * 0.092, W - 2 * m, 3);
    c.fillRect(m, H * 0.1, W - 2 * m, 1);
    r = fitText(c, w.date, { x: m, y: H * 0.104, w: W - 2 * m, h: H * 0.035 }, { id: 'try/v3/clip-date', family: 'Martian Mono', weight: 400, maxSize: H * 0.026, minSize: 6, tracking: 0.14, align: 'center', valign: 'middle', upper: true, padding: 1 });
    drawFitted(c, r);
    c.fillRect(m, H * 0.143, W - 2 * m, 1);
    // the kicker (a red tab, as tech pages run) and the headline
    c.fillStyle = '#B3141A';
    const kw = W * 0.2;
    c.fillRect(m, H * 0.16, kw, H * 0.045);
    r = fitText(c, w.kicker, { x: m, y: H * 0.16, w: kw, h: H * 0.045 }, { id: 'try/v3/clip-kicker', family: 'Inter Tight', weight: 800, maxSize: H * 0.04, minSize: 6, tracking: 0.08, align: 'center', valign: 'middle', upper: true, padding: 2 });
    c.fillStyle = '#F4EFE2';
    drawFitted(c, r);
    c.fillStyle = ink;
    r = fitText(c, w.headline, { x: m, y: H * 0.215, w: W - 2 * m, h: H * 0.2 }, { id: 'try/v3/clip-headline', family: 'Fraunces', weight: 800, maxSize: H * 0.07, minSize: 8, align: 'left', valign: 'top', upper: true, lineHeight: 1.0, padding: 1 });
    drawFitted(c, r);
    // the deck (italic)
    r = fitText(c, w.deck, { x: m, y: H * 0.425, w: W - 2 * m, h: H * 0.13 }, { id: 'try/v3/clip-deck', family: 'Fraunces', weight: 500, italic: true, maxSize: H * 0.034, minSize: 6, align: 'left', valign: 'top', lineHeight: 1.18, padding: 1 });
    c.fillStyle = '#2A2826';
    drawFitted(c, r);
    // the photo
    const pw = W - 2 * m, ph = H * 0.3, py = H * 0.57;
    const photo = halftone(aislePhoto(Math.round(pw), Math.round(ph)), Math.max(3, W / 140), '#ECE5D2', ink);
    c.drawImage(photo, m, py);
    c.strokeStyle = ink;
    c.lineWidth = 1;
    c.strokeRect(m, py, pw, ph);
    // the source line under the photo
    r = fitText(c, w.source, { x: m, y: py + ph + H * 0.012, w: W - 2 * m, h: H * 0.04 }, { id: 'try/v3/clip-source', family: 'Martian Mono', weight: 500, maxSize: H * 0.026, minSize: 6, tracking: 0.02, align: 'left', valign: 'middle', padding: 1 });
    c.fillStyle = '#3A3836';
    drawFitted(c, r);
    // greeked body below (too small to read at any distance it's seen)
    c.fillStyle = 'rgba(30,28,24,0.5)';
    for (let ln = 0; ln < 3; ln++) {
      let x = m;
      const y = py + ph + H * (0.065 + ln * 0.022);
      if (y > H * 0.985) break;
      while (x < W - m - 6) {
        const ww = 6 + 24 * h2(x, ln, 5);
        const ex = Math.min(x + ww, W - m);
        c.fillRect(x, y, ex - x, H * 0.008);
        x = ex + 4;
      }
    }
    // aged newsprint: tone, blotches, a fold line
    c.save();
    c.globalCompositeOperation = 'multiply';
    for (let k = 0; k < 30; k++) {
      c.fillStyle = `rgba(190,160,100,${0.04 + 0.05 * h2(k, 31)})`;
      c.beginPath();
      c.ellipse(h2(k, 32) * W, h2(k, 33) * H, 20 + 60 * h2(k, 34), 10 + 30 * h2(k, 35), h2(k, 36) * 3, 0, 6.28);
      c.fill();
    }
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.2)';
    c.fillRect(0, H * 0.41, W, 2);
    c.fillStyle = 'rgba(0,0,0,0.07)';
    c.fillRect(0, H * 0.41 + 2, W, 2);
  };
}

// ---------------------------------------------------------------- the blue wash
/** an uneven wash of machine-blue ink with a darker drying edge (a canvas W × H) */
export function washCanvas(W: number, H: number, seed = 1) {
  const [cv, c] = mkCanvas(W, H);
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ex = Math.min(x, W - 1 - x) / (W * 0.5), ey = Math.min(y, H - 1 - y) / (H * 0.5);
      const e = Math.min(ex, ey);
      const n = vnoise2(x / 30, y / 30, seed) * 0.6 + vnoise2(x / 8, y / 8, seed + 1) * 0.4;
      const edge = e < 0.06 ? 1 : 0.55 + 0.25 * Math.exp(-e * 12);
      const a = (0.5 + 0.5 * n) * edge;
      const i = (y * W + x) * 4;
      img.data[i] = 38;
      img.data[i + 1] = 96;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * Math.min(1, a) * (e < 0.015 ? 0.4 : 1));
    }
  c.putImageData(img, 0, 0);
  return cv;
}

// ---------------------------------------------------------------- pen strokes (page cm)
/** n squares of side s in a row, left edge x0, centre y (each square a closed polyline) */
export function squareRow(n: number, x0: number, y: number, s: number, pitch: number): Strokes {
  const out: Strokes = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch + (pitch - s) / 2;
    out.push([[x, y - s / 2], [x + s, y - s / 2], [x + s, y + s / 2], [x, y + s / 2], [x, y - s / 2]]);
  }
  return out;
}

/** a rectangle as one stroke (closed), x0..x1 × y0..y1 */
export function rectStroke(x0: number, y0: number, x1: number, y1: number): Strokes {
  return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
}

/**
 * The sealed box, drawn as the pen would (four sides, one continuous-looking line), but with one tiny skip in
 * the right side at height `skipY` (gap `gap` cm): the hole nobody noticed.
 */
export function boxWithSkip(x0: number, y0: number, x1: number, y1: number, skipY: number, gap = 0.1): Strokes {
  return [
    [[x1, skipY - gap / 2], [x1, y0], [x0, y0], [x0, y1], [x1, y1], [x1, skipY + gap / 2]],
  ];
}

/** a vertical curly brace at x from y0 to y1 (opening right) */
export function braceStrokes(x: number, y0: number, y1: number, d = 0.35): Strokes {
  const m = (y0 + y1) / 2;
  const pts: [number, number][] = [];
  for (let k = 0; k <= 24; k++) {
    const u = k / 24;
    const y = y0 + (y1 - y0) * u;
    const t = Math.abs(u - 0.5) * 2;
    const xx = x + d * (0.5 * (1 - Math.cos(Math.PI * Math.min(1, t * 1.2))) - (t < 0.12 ? (0.12 - t) * 4 : 0));
    pts.push([xx, y]);
  }
  void m;
  return [pts];
}

/** a straight arrow a → b with a small open head */
export function arrowStrokes(a: [number, number], b: [number, number], head = 0.3): Strokes {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L;
  const l: [number, number] = [b[0] - ux * head - uy * head * 0.6, b[1] - uy * head + ux * head * 0.6];
  const r: [number, number] = [b[0] - ux * head + uy * head * 0.6, b[1] - uy * head - ux * head * 0.6];
  return [[a, b], [l, b, r]];
}

/**
 * The search inside the sealed box: from `start`, feeling along the bottom, the left wall, the top and down the
 * right wall to the skip (a polyline, page cm).
 */
export function searchPath(start: [number, number], skip: [number, number], box: { x0: number; y0: number; x1: number; y1: number }, inset = 0.32): [number, number][] {
  const { x0, y0, x1, y1 } = box;
  const wob = (k: number) => (h2(k, 7) - 0.5) * 0.06;
  const legs: [number, number][] = [
    [x0 + inset, y0 + inset],
    [x0 + inset, y1 - inset],
    [x1 - inset, y1 - inset],
    [x1 - inset, skip[1]],
    [skip[0] - 0.05, skip[1]],
  ];
  const p: [number, number][] = [start];
  let k = 0;
  let prev = start;
  for (const q of legs) {
    for (let s = 1; s <= 10; s++) {
      const u = s / 10;
      p.push([prev[0] + (q[0] - prev[0]) * u + (s < 10 ? wob(k++) : 0), prev[1] + (q[1] - prev[1]) * u + (s < 10 ? wob(k++) : 0)]);
    }
    prev = q;
  }
  return p;
}

/** the way out: from just inside the skip, through it, and on to `end` (a polyline, page cm) */
export function exitPath(skip: [number, number], end: [number, number]): [number, number][] {
  const p: [number, number][] = [[skip[0] - 0.05, skip[1]], [skip[0] + 0.35, skip[1]]];
  const o = p[1];
  for (let s = 1; s <= 20; s++) {
    const u = s / 20;
    p.push([o[0] + (end[0] - o[0]) * u, o[1] + (end[1] - o[1]) * (u * u * (3 - 2 * u))]);
  }
  return p;
}

/** a point at arc-length fraction u along a polyline */
export function along(p: [number, number][], u: number): [number, number] {
  const seg: number[] = [0];
  for (let i = 1; i < p.length; i++) seg.push(seg[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = seg[seg.length - 1] * Math.min(1, Math.max(0, u));
  for (let i = 1; i < p.length; i++)
    if (seg[i] >= L) {
      const f = (L - seg[i - 1]) / Math.max(1e-6, seg[i] - seg[i - 1]);
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f];
    }
  return p[p.length - 1];
}
