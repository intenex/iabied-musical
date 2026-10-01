/**
 * Builder B's HUD kit for verse 1 (and the outro's end card): film-UI chips in
 * Martian Mono on filled cards, a leader line to a tracked 3D point, a year
 * counter. Design units (short side 1080); everything stays >= 64 px from the
 * frame edge (EDGE).
 */

export const EDGE = 64;
export const INK = '#1B1420';
export const CREAM = '#FFF3E2';

export interface ChipOpts {
  /** card colour */
  bg?: string;
  /** title colour */
  ink?: string;
  /** sub-line colour */
  sub?: string;
  /** size multiplier (1 = 22 px title) */
  k?: number;
  /** anchor the card's left (default), right or centre at x */
  align?: 'left' | 'right' | 'center';
  /** a small header above the title (e.g. PREDICTION #1) */
  kicker?: string;
  kickerInk?: string;
}

function fontMono(c: CanvasRenderingContext2D, px: number, w = 500) {
  c.font = `${w} ${px}px "Martian Mono"`;
}

/** a filled chip: kicker, title, sub lines; returns its box {x, y, w, h} (y = top). a: 0..1 (slides up as it arrives) */
export function chip(c: CanvasRenderingContext2D, x: number, y: number, title: string, lines: string[], a: number, o: ChipOpts = {}) {
  if (a <= 0.01) return { x, y, w: 0, h: 0 };
  const k = o.k ?? 1;
  const tp = 22 * k;
  const sp = 15 * k;
  const kp = 13 * k;
  const pad = 14 * k;
  c.save();
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${1.2 * k}px`;
  fontMono(c, tp, 600);
  let w = c.measureText(title).width;
  fontMono(c, sp, 400);
  for (const l of lines) w = Math.max(w, c.measureText(l).width);
  if (o.kicker) {
    fontMono(c, kp, 600);
    w = Math.max(w, c.measureText(o.kicker).width);
  }
  w += pad * 2;
  const h = pad * 2 + tp + (o.kicker ? kp + 8 * k : 0) + lines.length * (sp + 7 * k);
  const bx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  const e = a * a * (3 - 2 * a);
  const by = y + (1 - e) * 14 * k;
  c.globalAlpha = e;
  c.fillStyle = o.bg ?? CREAM;
  c.beginPath();
  c.roundRect(bx, by, w, h, 6 * k);
  c.fill();
  let yy = by + pad;
  c.textBaseline = 'top';
  if (o.kicker) {
    fontMono(c, kp, 600);
    c.fillStyle = o.kickerInk ?? '#C2457E';
    c.fillText(o.kicker, bx + pad, yy);
    yy += kp + 8 * k;
  }
  fontMono(c, tp, 600);
  c.fillStyle = o.ink ?? INK;
  c.fillText(title, bx + pad, yy);
  yy += tp + 7 * k;
  fontMono(c, sp, 400);
  c.fillStyle = o.sub ?? 'rgba(27,20,32,0.78)';
  for (const l of lines) {
    c.fillText(l, bx + pad, yy);
    yy += sp + 7 * k;
  }
  c.restore();
  return { x: bx, y: by, w, h };
}

/** a leader line from a tracked point (px, py) to a chip's edge, with a ring on the point */
export function leader(c: CanvasRenderingContext2D, px: number, py: number, box: { x: number; y: number; w: number; h: number }, a: number, color = CREAM, k = 1) {
  if (a <= 0.01 || box.w <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = 1.6 * k;
  const ex = px < box.x ? box.x : px > box.x + box.w ? box.x + box.w : px;
  const ey = py < box.y ? box.y : box.y + box.h;
  c.beginPath();
  c.arc(px, py, 9 * k, 0, Math.PI * 2);
  c.stroke();
  const dx = ex - px;
  const dy = ey - py;
  const L = Math.hypot(dx, dy) || 1;
  c.beginPath();
  c.moveTo(px + (dx / L) * 9 * k, py + (dy / L) * 9 * k);
  c.lineTo(ex, ey);
  c.stroke();
  c.restore();
}

/** keep a box inside the frame (EDGE margin) */
export function clampBox(x: number, y: number, w: number, h: number, W: number, H: number) {
  return { x: Math.max(EDGE, Math.min(W - EDGE - w, x)), y: Math.max(EDGE, Math.min(H - EDGE - h, y)) };
}
