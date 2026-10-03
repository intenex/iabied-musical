import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { drawCaption, drawTag, CAPTION } from '../../../heroes/sh-caption.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { SHARED } from '../copy.ts';

/**
 * HUD for builder D's sections (v2, pre2). Captions and tags are the film's
 * house caption look (heroes/sh-caption.ts: a film-edge strip, edge-print
 * yellow); these are thin wrappers. Every word is fitted into its box
 * (kit/fit.ts); everything keeps 64 design px from every frame edge, in both aspects.
 *
 *   caption(cin, text, o)   o = { id, y (0..1, strip centre), x? (0..1, 0.5), w? (fraction of frame width),
 *                           a (0..1), frame? (frame number), size? (max px) }
 *   tag(cin, text, x, y, o) a small edge-print tag at a screen point with a leader to (tx, ty)
 *   readout(cin, o)         the run instrument (top right / top centre in portrait): RUN hh:mm:ss and INTERPRETED %
 */

export const SAFE = CAPTION.safe;

export interface CaptionO {
  id: string;
  y: number;
  x?: number;
  w?: number;
  a: number;
  frame?: number;
  size?: number;
}

/** the film's caption strip (heroes/sh-caption.ts, the house caption look) */
export function caption(cin: Cinema, text: string, o: CaptionO) {
  drawCaption(cin, text, o);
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

/** a small edge-print tag (heroes/sh-caption.ts drawTag) */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  drawTag(cin, text, x, y, o);
}

/** the run instrument: RUN hh:mm:ss · INTERPRETED nn% (top right; portrait: top centre) */
export function readout(cin: Cinema, o: { hms: string; pct: number; a: number; label: string; flash?: number }) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const size = P ? 30 : 24;
  const w = size * 15.5;
  const h = size * 3.3;
  const x = P ? cin.W / 2 - w / 2 : cin.W - SAFE - w;
  const y = SAFE + (P ? 30 : 0);
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.fillStyle = 'rgba(4,7,12,0.55)';
  c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(236,230,216,0.28)';
  c.lineWidth = 1.2;
  c.strokeRect(x + 4, y + 4, w - 8, h - 8);
  const fl = clamp01(o.flash ?? 0);
  c.fillStyle = fl > 0 ? `rgba(255,255,255,${0.8 + 0.2 * fl})` : '#E8F0FF';
  const r1 = fitText(c, SHARED.hourLabel(o.hms), { x: x + 12, y: y + 6, w: w - 24, h: h * 0.5 }, { id: 'sixteen/v2/readout-run', family: 'Martian Mono', weight: 600, maxSize: size * 1.1, minSize: 12, maxLines: 1, padding: 2, align: 'left' });
  drawFitted(c, r1);
  c.fillStyle = SH.logGreen;
  const r2 = fitText(c, `${o.label} ${SHARED.interpreted(o.pct)}`, { x: x + 12, y: y + h * 0.5 - 2, w: w - 24, h: h * 0.46 }, { id: 'sixteen/v2/readout-int', family: 'Martian Mono', weight: 500, maxSize: size * 0.9, minSize: 12, maxLines: 1, padding: 2, align: 'left' });
  drawFitted(c, r2);
  c.restore();
  if (fl > 0) {
    const g = cin.glow;
    g.save();
    g.globalAlpha = fl * 0.6;
    g.fillStyle = '#FFFFFF';
    drawFitted(g, r1);
    g.restore();
  }
}

/**
 * A graduated filter over the bottom of the frame (as a cinematographer's grad ND): bright paper below
 * the lyric line goes darker, so the read-along (and its dim read-ahead words) stays legible. Draw it
 * first in hud(), before captions.
 */
export function gradND(cin: Cinema, o: { from?: number; alpha?: number; a?: number } = {}) {
  const a = clamp01(o.a ?? 1) * (o.alpha ?? 0.55);
  if (a <= 0.01) return;
  const c = cin.hud;
  const y0 = cin.H * (o.from ?? 0.6);
  const g = c.createLinearGradient(0, y0, 0, cin.H);
  g.addColorStop(0, 'rgba(4,3,2,0)');
  g.addColorStop(0.45, `rgba(4,3,2,${a * 0.75})`);
  g.addColorStop(1, `rgba(4,3,2,${a})`);
  c.save();
  c.fillStyle = g;
  c.fillRect(0, y0, cin.W, cin.H - y0);
  c.restore();
}
