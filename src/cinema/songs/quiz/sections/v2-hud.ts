import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01, seg } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { rrPath } from './v2-props.ts';

/**
 * HUD for builder C's sections (v2, v3): the show's own on-screen captions
 * ("supers"), drawn like a 1960s broadcast caption card: a black lacquer chip,
 * a gold hairline frame with corner ticks, cream display caps, an optional
 * small serif sub-line. Every word is fitted into its box (kit/fit.ts) and the
 * card keeps 64 px (design units) from every frame edge, in both aspects.
 *
 *   caption(cin, text, o)   o = { y (0..1 of frame height, the card's centre), x (0..1, default
 *                           0.5), w (fraction of the frame width, default 0.62 / 0.86 portrait),
 *                           a (0..1 fade), sub?, accent? (frame colour), size? (max cap px),
 *                           id (QA id), glow? (0..1 a bloom pass on the glow canvas) }
 *   chip(cin, text, x, y, o)   a small label chip at a screen point (mono caps), centred
 *   checkFlash(cin, t, t0)     STAND-IN for builder B's verdict flash (the gold ✓ on "Ding ding!")
 */

export const SAFE = 64;

export interface CaptionO {
  id: string;
  y: number;
  x?: number;
  w?: number;
  a: number;
  sub?: string;
  accent?: string;
  size?: number;
  glow?: number;
  /** ink on a light card (daylight shots) */
  light?: boolean;
}

export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const w = Math.min(W - SAFE * 2, W * (o.w ?? (P ? 0.86 : 0.62)));
  const size = o.size ?? (P ? 46 : 44);
  // measure: title lines at up to `size`, sub at 0.5
  const padX = 26;
  const padY = 18;
  const titleBoxH = size * (P ? 2.3 : 1.25);
  const subH = o.sub ? size * 0.62 : 0;
  const h = titleBoxH + subH + padY * 2;
  const cx = (o.x ?? 0.5) * W;
  let x = cx - w / 2;
  x = Math.max(SAFE, Math.min(W - SAFE - w, x));
  let y = o.y * H - h / 2;
  y = Math.max(SAFE, Math.min(H - SAFE - h, y));
  const rise = (1 - clamp01(o.a)) * 14;
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.translate(0, rise);
  // the card
  c.fillStyle = o.light ? 'rgba(243,231,207,0.94)' : 'rgba(7,8,12,0.86)';
  rrPath(c, x, y, w, h, 10);
  c.fill();
  const acc = o.accent ?? QZ.gold;
  c.strokeStyle = acc;
  c.lineWidth = 1.6;
  rrPath(c, x + 6, y + 6, w - 12, h - 12, 7);
  c.stroke();
  // corner ticks
  c.lineWidth = 3;
  for (const [px, py, sx, sy] of [
    [x + 6, y + 6, 1, 1],
    [x + w - 6, y + 6, -1, 1],
    [x + 6, y + h - 6, 1, -1],
    [x + w - 6, y + h - 6, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(px, py + sy * 16);
    c.lineTo(px, py);
    c.lineTo(px + sx * 16, py);
    c.stroke();
  }
  c.fillStyle = o.light ? '#17110A' : QZ.cream;
  const tr = fitText(c, text, { x: x + padX, y: y + padY, w: w - padX * 2, h: titleBoxH }, { id: o.id, family: 'Big Shoulders Display', weight: 800, maxSize: size, minSize: 18, upper: true, tracking: 0.03, maxLines: P ? 2 : 2, lineHeight: 1.02, padding: 2 });
  drawFitted(c, tr);
  if (o.sub) {
    c.fillStyle = o.light ? 'rgba(23,17,10,0.75)' : 'rgba(243,231,207,0.72)';
    const sr = fitText(c, o.sub, { x: x + padX, y: y + padY + titleBoxH, w: w - padX * 2, h: subH }, { id: `${o.id}/sub`, family: 'Fraunces', weight: 500, italic: true, maxSize: size * 0.5, minSize: 14, padding: 2, maxLines: 1 });
    drawFitted(c, sr);
  }
  c.restore();
  if (o.glow && !o.light) {
    const g = cin.glow;
    g.save();
    g.globalAlpha = clamp01(o.a) * o.glow * 0.35;
    g.translate(0, rise);
    g.strokeStyle = acc;
    g.lineWidth = 2;
    rrPath(g, x + 6, y + 6, w - 12, h - 12, 7);
    g.stroke();
    g.restore();
  }
}

export function chip(cin: Cinema, text: string, x: number, y: number, o: { id: string; a: number; color?: string; ink?: string; size?: number }) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 26 : 22);
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.font = `600 ${size}px "Martian Mono"`;
  const tw = c.measureText(text.toUpperCase()).width + size * 0.6;
  const w = tw + size * 1.1;
  const h = size * 1.7;
  let bx = x - w / 2;
  let by = y - h / 2;
  bx = Math.max(SAFE, Math.min(cin.W - SAFE - w, bx));
  by = Math.max(SAFE, Math.min(cin.H - SAFE - h, by));
  c.fillStyle = o.color ?? QZ.cream;
  rrPath(c, bx, by, w, h, 6);
  c.fill();
  c.fillStyle = o.ink ?? '#07080C';
  const r = fitText(c, text, { x: bx + size * 0.4, y: by + 2, w: w - size * 0.8, h: h - 4 }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 12, upper: true, tracking: 0.06, padding: 1 });
  drawFitted(c, r);
  c.restore();
}

/** STAND-IN for builder B's verdict flash: a full-frame gold ✓ for a few frames, a bell-white flash */
export function checkFlash(cin: Cinema, t: number, t0: number) {
  const u = t - t0;
  if (u < 0 || u > 0.32) return 0;
  const a = u < 0.1 ? 1 : 1 - seg(u, 0.1, 0.32);
  const c = cin.hud;
  const g = cin.glow;
  const s = Math.min(cin.W, cin.H) * (0.42 + 0.06 * (1 - a));
  for (const ctx of [c, g]) {
    ctx.save();
    ctx.globalAlpha = a * (ctx === g ? 0.6 : 0.92);
    ctx.strokeStyle = ctx === g ? QZ.goldHot : QZ.gold;
    ctx.lineWidth = s * 0.16;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cin.cx - s * 0.5, cin.cy + s * 0.02);
    ctx.lineTo(cin.cx - s * 0.12, cin.cy + s * 0.38);
    ctx.lineTo(cin.cx + s * 0.55, cin.cy - s * 0.42);
    ctx.stroke();
    ctx.restore();
  }
  return a;
}

export interface PartCardO {
  id: string;
  /** card centre (design units) */
  x: number;
  y: number;
  /** card width (design units) */
  w: number;
  a: number;
  /** the part's screen point (the leader's end), or null for no leader */
  to?: { x: number; y: number } | null;
  /** title cap size (px) */
  size?: number;
}

/**
 * A part's moment (v2 shot B): the show's caption card, title in display caps and an
 * explanatory serif sub-line, with a thin gold leader and ring out to the flying part.
 * The card stays put (moving text can't be read); the leader follows the part.
 */
export function partCard(cin: Cinema, title: string, sub: string, o: PartCardO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 54 : 46);
  const padX = 22;
  const padY = 14;
  const titleH = size * 1.05;
  const subH = sub ? size * 0.82 : 0;
  const h = titleH + subH + padY * 2;
  let x = o.x - o.w / 2;
  let y = o.y - h / 2;
  x = Math.max(SAFE, Math.min(cin.W - SAFE - o.w, x));
  y = Math.max(SAFE, Math.min(cin.H - SAFE - h, y));
  const pop = 1 - clamp01(o.a);
  c.save();
  c.globalAlpha = clamp01(o.a);
  // leader: from the card's nearest edge to the part, a ring at the part
  if (o.to) {
    const cx = Math.max(x, Math.min(x + o.w, o.to.x));
    const cy = o.to.y < y ? y : o.to.y > y + h ? y + h : y + h / 2;
    c.strokeStyle = QZ.gold;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(o.to.x, o.to.y);
    c.stroke();
    c.beginPath();
    c.arc(o.to.x, o.to.y, 14, 0, Math.PI * 2);
    c.stroke();
  }
  c.translate(0, pop * 10);
  c.fillStyle = 'rgba(7,8,12,0.88)';
  rrPath(c, x, y, o.w, h, 10);
  c.fill();
  c.strokeStyle = QZ.gold;
  c.lineWidth = 1.6;
  rrPath(c, x + 5, y + 5, o.w - 10, h - 10, 7);
  c.stroke();
  c.fillStyle = QZ.goldHot;
  drawFitted(c, fitText(c, title, { x: x + padX, y: y + padY, w: o.w - padX * 2, h: titleH }, { id: o.id, family: 'Big Shoulders Display', weight: 800, maxSize: size, minSize: 18, upper: true, tracking: 0.04, padding: 2, maxLines: 1 }));
  if (sub) {
    c.fillStyle = QZ.cream;
    drawFitted(c, fitText(c, sub, { x: x + padX, y: y + padY + titleH, w: o.w - padX * 2, h: subH }, { id: `${o.id}/sub`, family: 'Fraunces', weight: 500, italic: true, maxSize: size * 0.62, minSize: 14, padding: 2, maxLines: 1 }));
  }
  c.restore();
}
