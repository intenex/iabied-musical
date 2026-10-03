import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { drawCaption, drawTag, CAPTION } from '../../../heroes/sh-caption.ts';

/**
 * HUD for builder B's sections (v1, pre1). Two voices, each in its medium:
 *   - caption(): the house caption (heroes/sh-caption.ts, builder D): THE EXPOSURE explaining itself on
 *     its own margin, a strip of developed film base with sprocket holes and edge print.
 *   - ledger(): THE LOG's figures: a torn strip of green-bar paper, the words in ribbon-black mono caps.
 *   - tag(): the house edge-print tag with a leader and a ring on a 3D point.
 * Every word is fitted into its box (kit/fit.ts); everything keeps SAFE design px from every frame edge, in
 * both aspects, and stays out of the lyric band.
 */

export const SAFE = CAPTION.safe;

export interface CaptionO {
  id: string;
  /** strip centre, 0..1 of the frame height */
  y: number;
  x?: number;
  /** fraction of the frame width */
  w?: number;
  a: number;
  frame?: number;
  size?: number;
  lines?: number;
}

/** the house film-edge caption strip (heroes/sh-caption.ts) */
export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  drawCaption(cin, text, { id: o.id, y: o.y, x: o.x, w: o.w, a: o.a, frame: o.frame, size: o.size, lines: o.lines });
}

export interface LedgerO {
  id: string;
  /** centre (0..1 of the frame) */
  x: number;
  y: number;
  a: number;
  size?: number;
  /** a leader to this screen point */
  tx?: number;
  ty?: number;
  /** the strip's fraction of the frame width (max) */
  w?: number;
}

/** a torn strip of green-bar paper with mono caps: the log's own voice for a figure */
export function ledger(cin: Cinema, lines: string[], o: LedgerO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const size = o.size ?? (P ? 40 : 32);
  const lh = size * 1.5;
  c.save();
  c.font = `600 ${size}px "Martian Mono"`;
  const tw = Math.max(...lines.map((l) => c.measureText(l.toUpperCase()).width));
  const maxW = Math.min(cin.W - SAFE * 2, cin.W * (o.w ?? 0.9));
  const w = Math.min(maxW, tw + size * 2.6);
  const h = lh * lines.length + size * 0.9;
  let x = o.x * cin.W - w / 2;
  let y = o.y * cin.H - h / 2;
  x = Math.max(SAFE, Math.min(cin.W - SAFE - w, x));
  y = Math.max(SAFE, Math.min(cin.H - SAFE - h, y));
  const a = clamp01(o.a);
  c.globalAlpha = a;
  if (o.tx !== undefined && o.ty !== undefined) {
    c.strokeStyle = 'rgba(230,239,225,0.85)';
    c.lineWidth = 2;
    c.beginPath();
    const sx = Math.max(x, Math.min(x + w, o.tx));
    const sy = o.ty < y ? y : y + h;
    c.moveTo(sx, sy);
    c.lineTo(o.tx, o.ty);
    c.stroke();
    c.beginPath();
    c.arc(o.tx, o.ty, 8, 0, Math.PI * 2);
    c.stroke();
  }
  // the strip: paper, torn ends, bars every line pair, tractor holes on both edges
  const tear = (yy: number, dir: number) => {
    for (let i = 0; i <= 24; i++) {
      const xx = x + (w * i) / 24;
      const j = ((Math.sin(i * 12.9898 + yy) * 43758.5453) % 1 + 1) % 1;
      c.lineTo(xx, yy + dir * j * size * 0.18);
    }
  };
  c.beginPath();
  c.moveTo(x, y);
  tear(y, 1);
  c.lineTo(x + w, y + h);
  for (let i = 24; i >= 0; i--) {
    const xx = x + (w * i) / 24;
    const j = ((Math.sin(i * 78.233 + y) * 43758.5453) % 1 + 1) % 1;
    c.lineTo(xx, y + h - j * size * 0.18);
  }
  c.closePath();
  c.fillStyle = SH.paper;
  c.fill();
  c.save();
  c.clip();
  const m = size * 0.9;
  c.fillStyle = SH.bar;
  for (let i = 0; i < lines.length; i++) if (i % 2 === 0) c.fillRect(x + m, y + size * 0.45 + i * lh, w - 2 * m, lh);
  c.fillStyle = 'rgba(20,24,20,0.55)';
  for (let yy = y + size * 0.6; yy < y + h; yy += size * 0.9) {
    for (const xx of [x + m * 0.45, x + w - m * 0.45]) {
      c.beginPath();
      c.arc(xx, yy, size * 0.17, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
  c.fillStyle = SH.ink;
  lines.forEach((l, i) => {
    const r = fitText(c, l, { x: x + m * 1.1, y: y + size * 0.45 + i * lh, w: w - m * 2.2, h: lh }, { id: `${o.id}/${i}`, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: 1, padding: 2, align: 'center', valign: 'middle' });
    drawFitted(c, r);
  });
  c.restore();
}

export interface TagO {
  id: string;
  a: number;
  tx?: number;
  ty?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** the house edge-print tag (heroes/sh-caption.ts) at a screen point, optional leader to a target */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  drawTag(cin, text, x, y, { id: o.id, a: o.a, tx: o.tx, ty: o.ty, size: o.size, color: o.color, align: o.align });
}

/** fade a HUD element in over `fi` s from a, out over `fo` s to b */
export function env(t: number, a: number, b: number, fi = 0.25, fo = 0.25) {
  return clamp01((t - a) / fi) * clamp01((b - t) / fo);
}
