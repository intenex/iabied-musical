import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { SHARED } from '../copy.ts';

/**
 * HUD for builder C's choruses (ch1, ch2), in the film's caption style (the
 * same as builder D's v2-hud.ts, so every plain caption in the film looks
 * alike): a strip of developed film base (smoky amber, translucent) with
 * sprocket holes along both edges, the words in edge-print yellow, and a frame
 * number with its arrow (SHARED.edge). The medium explaining itself on its own
 * margin. Every word is fitted into its box (kit/fit.ts) and keeps 64 design
 * px from every frame edge, in both aspects.
 *
 *   caption(cin, text, { id, y, x?, w?, a, frame?, size? })   a strip centred at (x, y) (fractions of the frame)
 *   tag(cin, text, x, y, { id, a, tx?, ty?, size?, ink?, base? }) a small mono tag at a screen point, optional
 *                                                             leader to (tx, ty); ink/base for THE LOG's green
 */

export const SAFE = 64;
const BASE = 'rgba(26,14,6,0.86)';
const EDGE = '#FFD99A';
const HOLE = 'rgba(0,0,0,0.55)';

function sprockets(c: CanvasRenderingContext2D, x: number, y: number, w: number, hw: number, hh: number, pitch: number) {
  c.fillStyle = HOLE;
  for (let px = x + pitch * 0.5; px < x + w - hw; px += pitch) {
    const r = Math.min(hw, hh) * 0.3;
    c.beginPath();
    c.roundRect(px, y, hw, hh, r);
    c.fill();
  }
}

export interface CaptionO {
  id: string;
  y: number;
  x?: number;
  w?: number;
  a: number;
  frame?: number;
  size?: number;
}

export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const w = Math.min(W - SAFE * 2, W * (o.w ?? (P ? 0.88 : 0.62)));
  const size = o.size ?? (P ? 44 : 36);
  const lines = P ? 3 : 2;
  const rail = Math.round(size * 0.52);
  const textH = size * (1 + (lines - 1) * 1.08) + 10;
  const h = textH + rail * 2 + 8;
  let x = (o.x ?? 0.5) * W - w / 2;
  x = Math.max(SAFE, Math.min(W - SAFE - w, x));
  let y = o.y * H - h / 2;
  y = Math.max(SAFE, Math.min(H - SAFE - h, y));
  const a = clamp01(o.a);
  const slide = (1 - a) * 24;
  c.save();
  c.globalAlpha = a;
  c.translate(slide, 0);
  c.fillStyle = BASE;
  c.fillRect(x, y, w, h);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(255,190,120,0.06)');
  g.addColorStop(0.5, 'rgba(255,190,120,0)');
  g.addColorStop(1, 'rgba(255,190,120,0.04)');
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  const hw = Math.round(rail * 0.62);
  const hh = Math.round(rail * 0.5);
  sprockets(c, x, y + (rail - hh) / 2, w, hw, hh, hw * 2.3);
  sprockets(c, x, y + h - rail + (rail - hh) / 2, w, hw, hh, hw * 2.3);
  c.font = `600 ${Math.round(rail * 0.62)}px "Martian Mono"`;
  c.fillStyle = 'rgba(255,217,154,0.75)';
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  c.fillText(`${SHARED.edge.frame(o.frame ?? 30)} ▸`, x + w - 10, y + h - rail / 2);
  c.textAlign = 'left';
  c.fillText(SHARED.edge.run, x + 10, y + rail / 2);
  c.textBaseline = 'alphabetic';
  c.fillStyle = EDGE;
  const r = fitText(c, text, { x: x + 18, y: y + rail + 4, w: w - 36, h: textH }, { id: o.id, family: 'Inter Tight', weight: 750, maxSize: size, minSize: 18, upper: true, tracking: 0.02, maxLines: lines, lineHeight: 1.08, padding: 4 });
  drawFitted(c, r);
  c.restore();
  const gl = cin.glow;
  gl.save();
  gl.globalAlpha = a * 0.22;
  gl.translate(slide, 0);
  gl.fillStyle = EDGE;
  drawFitted(gl, r);
  gl.restore();
}

export interface TagO {
  id: string;
  a: number;
  tx?: number;
  ty?: number;
  size?: number;
  /** text and leader colour (edge-print yellow; SH.logGreen for THE LOG's voice) */
  ink?: string;
  base?: string;
  align?: 'left' | 'center' | 'right';
  /** most lines (default 1); the tag wraps inside maxW (fraction of the frame width) */
  lines?: number;
  maxW?: number;
}

/** a small mono tag at a screen point, with an optional leader to (tx, ty) */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 30 : 24);
  const ink = o.ink ?? EDGE;
  const lines = o.lines ?? 1;
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.font = `600 ${size}px "Martian Mono"`;
  const maxW = Math.min(cin.W - SAFE * 2, (o.maxW ?? 1) * cin.W);
  const natural = c.measureText(text.toUpperCase()).width + size * 1.2;
  const w = Math.min(maxW, lines > 1 ? Math.max(maxW * 0.5, natural / lines + size * 2) : natural);
  const h = size * (0.9 + lines * 1.1);
  let bx = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
  let by = y - h / 2;
  bx = Math.max(SAFE, Math.min(cin.W - SAFE - w, bx));
  by = Math.max(SAFE, Math.min(cin.H - SAFE - h, by));
  if (o.tx !== undefined && o.ty !== undefined) {
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.beginPath();
    const sx = Math.max(bx, Math.min(bx + w, o.tx));
    const sy = o.ty < by ? by : by + h;
    c.moveTo(sx, sy);
    c.lineTo(o.tx, o.ty);
    c.stroke();
    c.beginPath();
    c.arc(o.tx, o.ty, 7, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = o.base ?? BASE;
  c.fillRect(bx, by, w, h);
  c.fillStyle = ink;
  const r = fitText(c, text, { x: bx + size * 0.4, y: by, w: w - size * 0.8, h }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: lines, padding: 2, lineHeight: 1.1 });
  drawFitted(c, r);
  c.restore();
}

/** THE LOG's tag colours (green on near-black) */
export const LOG_TAG = { ink: SH.logGreen, base: 'rgba(3,10,6,0.82)' };
