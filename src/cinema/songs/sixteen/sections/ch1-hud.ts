import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';

/**
 * THE LOG's own voice on builder C's HUD (ch1, ch2): a small green-on-black
 * mono tag (the panel's colour), for lines the company's log "says" beside a
 * thing in the shot (ALARMS RUNG: 0 ✓ beside a silent bell). Plain captions
 * and labels use the film's house look instead (heroes/sh-caption.ts,
 * drawCaption / drawTag). Fitted with kit/fit.ts; 64 design px from every edge.
 *
 *   logTag(cin, text, x, y, { id, a, tx?, ty?, size?, lines?, maxW? })   at a screen point, optional leader to (tx, ty)
 */

export const SAFE = 64;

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
export function logTag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 30 : 24);
  const ink = o.ink ?? LOG_TAG.ink;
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
  c.fillStyle = o.base ?? LOG_TAG.base;
  c.fillRect(bx, by, w, h);
  c.fillStyle = ink;
  const r = fitText(c, text, { x: bx + size * 0.4, y: by, w: w - size * 0.8, h }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: lines, padding: 2, lineHeight: 1.1 });
  drawFitted(c, r);
  c.restore();
}

/** THE LOG's tag colours (green on near-black) */
export const LOG_TAG = { ink: SH.logGreen, base: 'rgba(3,10,6,0.82)' };
