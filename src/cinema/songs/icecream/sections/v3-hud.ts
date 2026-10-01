import { IC } from '../palette.ts';

/**
 * HUD for verse 3 and the aside (builder D): candy-commercial chips with a
 * leader to a tracked 3D point, and the documentary versions for the aside
 * (plain white cards, black type). Canvas2D in design units (short side 1080);
 * every element stays ≥ 64 px from the frame edge (the caller passes x, y
 * inside that margin; `fit` clamps).
 */

export const MARGIN = 64;
type Ctx = CanvasRenderingContext2D;
const ls = (c: Ctx, px: number) => ((c as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`);

export interface ChipStyle {
  /** fill, border, title ink, line ink */
  fill: string;
  border: string;
  title: string;
  ink: string;
  /** the leader and ring colour */
  lead: string;
  /** fonts */
  titleFont: string;
  lineFont: string;
}

export const CANDY: ChipStyle = {
  fill: 'rgba(255,246,238,0.96)',
  border: IC.pinkDeep,
  title: IC.ink,
  ink: '#6A2752',
  lead: '#FFF6EE',
  titleFont: '900 {s}px "Big Shoulders Display"',
  lineFont: '600 {s}px "Martian Mono"',
};
export const BLUE: ChipStyle = {
  fill: 'rgba(6,14,40,0.9)',
  border: IC.cherenkov,
  title: '#EAF1FF',
  ink: '#9FC0FF',
  lead: '#6FA0FF',
  titleFont: '900 {s}px "Big Shoulders Display"',
  lineFont: '500 {s}px "Martian Mono"',
};
export const DOC: ChipStyle = {
  fill: 'rgba(250,250,247,0.97)',
  border: '#1A1A1A',
  title: '#111111',
  ink: '#4A4A4A',
  lead: '#1A1A1A',
  titleFont: '800 {s}px "Inter Tight"',
  lineFont: '500 {s}px "Martian Mono"',
};

const font = (tpl: string, s: number) => tpl.replace('{s}', String(Math.round(s)));

/** measure a chip (title + lines) at scale k */
export function chipSize(c: Ctx, title: string, lines: string[], k: number, st: ChipStyle) {
  c.font = font(st.titleFont, 40 * k);
  ls(c, 2 * k);
  let w = c.measureText(title).width;
  c.font = font(st.lineFont, 17 * k);
  ls(c, 0.5 * k);
  for (const l of lines) w = Math.max(w, c.measureText(l).width);
  const pad = 18 * k;
  return { w: w + pad * 2, h: 40 * k + lines.length * 24 * k + pad * 1.6 + (lines.length ? 6 * k : 0), pad };
}

/**
 * A chip at (x, y) (top-left, design units), popping in with alpha a (0..1).
 * `to` draws a leader with a ring on the tracked point. Returns the box.
 */
export function chip(
  c: Ctx,
  W: number,
  H: number,
  x: number,
  y: number,
  title: string,
  lines: string[],
  a: number,
  o: { k?: number; style?: ChipStyle; to?: { x: number; y: number; r?: number }; align?: 'left' | 'right' } = {},
) {
  if (a <= 0.01) return null;
  const k = o.k ?? 1;
  const st = o.style ?? CANDY;
  const sz = chipSize(c, title, lines, k, st);
  let bx = o.align === 'right' ? x - sz.w : x;
  bx = Math.max(MARGIN, Math.min(W - MARGIN - sz.w, bx));
  const by = Math.max(MARGIN, Math.min(H - MARGIN - sz.h, y));
  const pop = 0.86 + 0.14 * Math.min(1, a * 1.3) + 0.05 * Math.sin(Math.min(1, a) * Math.PI);
  c.save();
  c.globalAlpha = Math.min(1, a * 1.4);
  if (o.to) {
    const r = o.to.r ?? 22 * k;
    const ex = bx + (o.to.x > bx + sz.w / 2 ? sz.w : 0);
    const ey = by + sz.h / 2;
    c.strokeStyle = st.lead;
    c.lineWidth = 2.2 * k;
    c.shadowColor = 'rgba(0,0,0,0.35)';
    c.shadowBlur = 6;
    c.beginPath();
    c.arc(o.to.x, o.to.y, r * (0.7 + 0.3 * Math.min(1, a * 1.5)), 0, Math.PI * 2);
    c.stroke();
    const dx = ex - o.to.x;
    const dy = ey - o.to.y;
    const d = Math.hypot(dx, dy) || 1;
    c.beginPath();
    c.moveTo(o.to.x + (dx / d) * r, o.to.y + (dy / d) * r);
    c.lineTo(ex, ey);
    c.stroke();
    c.shadowBlur = 0;
    c.shadowColor = 'transparent';
  }
  c.translate(bx + sz.w / 2, by + sz.h / 2);
  c.scale(pop, pop);
  c.translate(-sz.w / 2, -sz.h / 2);
  // the card
  const rr = 14 * k;
  c.beginPath();
  c.roundRect(0, 0, sz.w, sz.h, rr);
  c.fillStyle = st.fill;
  c.shadowColor = 'rgba(40,10,40,0.35)';
  c.shadowBlur = 18 * k;
  c.shadowOffsetY = 6 * k;
  c.fill();
  c.shadowColor = 'transparent';
  c.lineWidth = 3 * k;
  c.strokeStyle = st.border;
  c.stroke();
  c.textBaseline = 'alphabetic';
  c.fillStyle = st.title;
  c.font = font(st.titleFont, 40 * k);
  ls(c, 2 * k);
  c.fillText(title, sz.pad, sz.pad * 0.8 + 34 * k);
  c.font = font(st.lineFont, 17 * k);
  ls(c, 0.5 * k);
  c.fillStyle = st.ink;
  lines.forEach((l, i) => c.fillText(l, sz.pad, sz.pad * 0.8 + 34 * k + 12 * k + (i + 1) * 24 * k));
  c.restore();
  return { x: bx, y: by, w: sz.w, h: sz.h };
}

/** the film's slate, top left (tiny mono, like the house bar frames) */
export function slate(c: Ctx, text: string, a = 0.85, ink = 'rgba(255,240,248,0.8)') {
  c.save();
  c.globalAlpha = a;
  c.font = '500 15px "Martian Mono"';
  ls(c, 1.5);
  c.fillStyle = ink;
  c.textBaseline = 'alphabetic';
  c.fillText(text.toUpperCase(), MARGIN, MARGIN + 6);
  c.restore();
}

/** a one-line source pill (documentary: black mono on white), top-left at (x, y) */
export function pill(c: Ctx, W: number, H: number, x: number, y: number, text: string, a: number, o: { k?: number; style?: ChipStyle } = {}) {
  if (a <= 0.01) return;
  const k = o.k ?? 1;
  const st = o.style ?? DOC;
  c.save();
  c.globalAlpha = Math.min(1, a * 1.4);
  c.font = font(st.lineFont, 17 * k);
  ls(c, 1 * k);
  const w = c.measureText(text).width + 30 * k;
  const h = 34 * k;
  const bx = Math.max(MARGIN, Math.min(W - MARGIN - w, x));
  const by = Math.max(MARGIN, Math.min(H - MARGIN - h, y));
  c.beginPath();
  c.roundRect(bx, by, w, h, h / 2);
  c.fillStyle = st.fill;
  c.shadowColor = 'rgba(0,0,0,0.18)';
  c.shadowBlur = 8;
  c.fill();
  c.shadowBlur = 0;
  c.lineWidth = 1.5 * k;
  c.strokeStyle = st.border;
  c.stroke();
  c.fillStyle = st.title;
  c.textBaseline = 'middle';
  c.fillText(text, bx + 15 * k, by + h / 2 + 1);
  c.restore();
}
