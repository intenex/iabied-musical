import { CN } from '../palette.ts';

/**
 * Builder D's HUD kit for verse 3 (Canvas2D, design units: short side = 1080).
 *
 *   note()      the mathematician's hairline margin note: thin Martian Mono that
 *               writes itself on letter by letter, an optional hairline leader to
 *               a tracked 3D point (the storyboard's device 3: the birds never do
 *               sums; the maths lives in a human's notes at the edge of frame)
 *   tag()       a filled film-UI chip (SAME FORECAST, RIVER, HOME, ...)
 *   tick()      a small count-off numeral with a hairline tick (the 7 x 13 rows)
 *   bracket()   a hairline bracket joining two points (the two forecasts)
 *   glowText()  the same text drawn onto cin.glow so it blooms like light
 *
 * Every element keeps >= EDGE px from the frame edge in both aspects.
 */

export const EDGE = 72;
export const NOTE = CN.note;
export const EMBER = CN.ember;
export const INKC = '#141821';

type C2D = CanvasRenderingContext2D & { letterSpacing?: string };

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

export function mono(c: CanvasRenderingContext2D, px: number, w = 400) {
  c.font = `${w} ${px}px "Martian Mono"`;
}

export interface NoteOpts {
  /** text size in px (default 24) */
  size?: number;
  weight?: number;
  color?: string;
  align?: 'left' | 'right' | 'center';
  /** write-on progress 0..1 (letters appear left to right with a hairline caret) */
  write?: number;
  /** overall alpha */
  a?: number;
  /** a leader from the note to this point (design units) */
  to?: { x: number; y: number } | null;
  /** a small ring at the leader's end */
  ring?: number;
  /** letter spacing in px */
  track?: number;
  /** a hairline under the text (a mathematician's underline) */
  underline?: boolean;
}

/** a hairline margin note at (x, y) (baseline); returns its width */
export function note(c: CanvasRenderingContext2D, x: number, y: number, text: string, o: NoteOpts = {}) {
  // (kept for callers that want an unclamped note; v3 uses cn-nest's shared drawNote via safeNote below)
  const a = o.a ?? 1;
  if (a <= 0.01) return 0;
  const size = o.size ?? 24;
  const write = clamp01(o.write ?? 1);
  const cc = c as C2D;
  c.save();
  cc.letterSpacing = `${o.track ?? size * 0.08}px`;
  mono(c, size, o.weight ?? 300);
  const full = c.measureText(text).width;
  const n = Math.round(text.length * write);
  const shown = text.slice(0, n);
  const w = c.measureText(shown).width;
  const x0 = o.align === 'right' ? x - full : o.align === 'center' ? x - full / 2 : x;
  c.globalAlpha = a;
  c.fillStyle = o.color ?? NOTE;
  c.textBaseline = 'alphabetic';
  // a soft dark halo so a hairline note reads over a busy sky
  c.shadowColor = 'rgba(2,4,8,0.85)';
  c.shadowBlur = size * 0.5;
  c.fillText(shown, x0, y);
  c.shadowBlur = 0;
  if (write < 1 && write > 0) {
    c.fillRect(x0 + w + 2, y - size * 0.8, Math.max(1, size * 0.06), size * 0.95);
  }
  c.strokeStyle = o.color ?? NOTE;
  c.lineWidth = Math.max(1, size * 0.045);
  if (o.underline && write > 0) {
    c.beginPath();
    c.moveTo(x0, y + size * 0.32);
    c.lineTo(x0 + full * write, y + size * 0.32);
    c.stroke();
  }
  if (o.to && write > 0) {
    // the leader starts at the note's nearer side, runs out to the point
    const sx = o.to.x < x0 ? x0 - size * 0.4 : o.to.x > x0 + full ? x0 + full + size * 0.4 : x0 + full / 2;
    const sy = o.to.x >= x0 && o.to.x <= x0 + full ? (o.to.y < y ? y - size * 1.05 : y + size * 0.45) : y - size * 0.32;
    const k = sm(write * 1.6);
    const ex = sx + (o.to.x - sx) * k;
    const ey = sy + (o.to.y - sy) * k;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(ex, ey);
    c.stroke();
    if (o.ring && k > 0.98) {
      c.beginPath();
      c.arc(o.to.x, o.to.y, o.ring, 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
  return full;
}

export interface TagOpts {
  k?: number;
  bg?: string;
  ink?: string;
  sub?: string;
  subInk?: string;
  align?: 'left' | 'right' | 'center';
  /** a leader from the tag's nearest edge to this point */
  to?: { x: number; y: number } | null;
  lineColor?: string;
}

/** a filled chip; a: 0..1 (rises as it arrives). Returns its box. */
export function tag(c: CanvasRenderingContext2D, x: number, y: number, title: string, a: number, o: TagOpts = {}) {
  if (a <= 0.01) return { x, y, w: 0, h: 0 };
  const k = o.k ?? 1;
  const tp = 24 * k;
  const sp = 15 * k;
  const pad = 13 * k;
  const cc = c as C2D;
  c.save();
  cc.letterSpacing = `${1.6 * k}px`;
  mono(c, tp, 600);
  let w = c.measureText(title).width;
  if (o.sub) {
    mono(c, sp, 400);
    w = Math.max(w, c.measureText(o.sub).width);
  }
  w += pad * 2;
  const h = pad * 2 + tp + (o.sub ? sp + 8 * k : 0);
  let bx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  // keep the chip inside the safe area (EDGE from every side), whatever its anchor
  const cw = (c.canvas.width / (c.getTransform().a || 1));
  const ch = (c.canvas.height / (c.getTransform().d || 1));
  bx = Math.min(cw - EDGE - w, Math.max(EDGE, bx));
  const e = sm(a);
  const by = Math.min(ch - EDGE - h, Math.max(EDGE, y - h / 2)) + (1 - e) * 12 * k;
  c.globalAlpha = e;
  if (o.to) {
    c.strokeStyle = o.lineColor ?? o.bg ?? EMBER;
    c.lineWidth = 1.6 * k;
    const sx = o.to.x < bx ? bx : o.to.x > bx + w ? bx + w : bx + w / 2;
    const sy = o.to.y < by ? by : o.to.y > by + h ? by + h : by + h / 2;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(o.to.x, o.to.y);
    c.stroke();
    c.beginPath();
    c.arc(o.to.x, o.to.y, 5 * k, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = o.bg ?? EMBER;
  c.beginPath();
  c.roundRect(bx, by, w, h, 5 * k);
  c.fill();
  c.textBaseline = 'top';
  mono(c, tp, 600);
  c.fillStyle = o.ink ?? INKC;
  c.fillText(title, bx + pad, by + pad);
  if (o.sub) {
    mono(c, sp, 400);
    c.fillStyle = o.subInk ?? 'rgba(20,24,33,0.78)';
    c.fillText(o.sub, bx + pad, by + pad + tp + 8 * k);
  }
  c.restore();
  return { x: bx, y: by, w, h };
}

/** a count-off numeral with a short hairline tick toward (tx, ty); a: 0..1, pop: 0..1 flash on landing */
export function tick(c: CanvasRenderingContext2D, x: number, y: number, label: string, a: number, o: { size?: number; color?: string; pop?: number; tx?: number; ty?: number; align?: 'left' | 'right' | 'center' } = {}) {
  if (a <= 0.01) return;
  const size = o.size ?? 26;
  c.save();
  c.globalAlpha = sm(a);
  mono(c, size * (1 + 0.25 * (o.pop ?? 0)), 400);
  c.fillStyle = o.color ?? NOTE;
  c.textAlign = o.align ?? 'center';
  c.textBaseline = 'middle';
  c.shadowColor = 'rgba(2,4,8,0.9)';
  c.shadowBlur = size * 0.5;
  c.fillText(label, x, y);
  c.shadowBlur = 0;
  if (o.tx !== undefined && o.ty !== undefined) {
    c.strokeStyle = o.color ?? NOTE;
    c.lineWidth = 1.2;
    c.beginPath();
    const dx = o.tx - x;
    const dy = o.ty - y;
    const L = Math.hypot(dx, dy) || 1;
    c.moveTo(x + (dx / L) * size * 0.8, y + (dy / L) * size * 0.8);
    c.lineTo(o.tx, o.ty);
    c.stroke();
  }
  c.restore();
}

/** a hairline bracket from a to b with a short stem at its middle toward the tag (drawn up to progress p) */
export function bracket(c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, stem: number, p: number, color = NOTE, lw = 1.6) {
  if (p <= 0.01) return;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.globalAlpha = sm(p * 1.5);
  const mx = (a.x + b.x) / 2;
  const top = Math.min(a.y, b.y) - stem;
  const e = sm(p);
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(a.x, a.y + (top - a.y) * e);
  c.lineTo(a.x + (mx - a.x) * e, top);
  c.moveTo(b.x, b.y);
  c.lineTo(b.x, b.y + (top - b.y) * e);
  c.lineTo(b.x + (mx - b.x) * e, top);
  c.moveTo(mx, top);
  c.lineTo(mx, top - stem * 0.5 * e);
  c.stroke();
  c.restore();
}

/** a dashed hairline from a to b drawn up to progress p, ending in an arrowhead */
export function dashed(c: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, p: number, color = NOTE, lw = 1.4, arrow = 10) {
  if (p <= 0.01) return;
  const e = sm(p);
  const ex = a.x + (b.x - a.x) * e;
  const ey = a.y + (b.y - a.y) * e;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.setLineDash([lw * 5, lw * 4]);
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(ex, ey);
  c.stroke();
  c.setLineDash([]);
  if (arrow > 0 && e > 0.2) {
    const th = Math.atan2(b.y - a.y, b.x - a.x);
    c.beginPath();
    c.moveTo(ex - Math.cos(th - 0.45) * arrow, ey - Math.sin(th - 0.45) * arrow);
    c.lineTo(ex, ey);
    c.lineTo(ex - Math.cos(th + 0.45) * arrow, ey - Math.sin(th + 0.45) * arrow);
    c.stroke();
  }
  c.restore();
}

/** clamp a screen point into the safe area (EDGE from every side) */
export function safe(W: number, H: number, x: number, y: number, m = EDGE) {
  return { x: Math.min(W - m, Math.max(m, x)), y: Math.min(H - m, Math.max(m, y)) };
}

/**
 * the shared margin note (cn-nest's drawNote), kept inside the safe area: its x is
 * pulled in so the whole note (measured at full write-on) clears EDGE on both sides
 */
export function safeNote(
  draw: (c: CanvasRenderingContext2D, x: number, y: number, text: string, o: Record<string, unknown>) => number,
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  o: { k?: number; align?: 'left' | 'right' | 'center'; [key: string]: unknown } = {},
) {
  const k = o.k ?? 1;
  c.save();
  c.font = `300 ${24 * k}px "Martian Mono"`;
  const w = [...text].reduce((s, ch) => s + (ch === '✓' || ch === '✗' ? 24 * k * 0.95 : c.measureText(ch).width), 0);
  c.restore();
  const cw = c.canvas.width / (c.getTransform().a || 1);
  const x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  const dx = Math.min(cw - EDGE - w, Math.max(EDGE, x0)) - x0;
  return draw(c, x + dx, y, text, o);
}
