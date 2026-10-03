import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { SHARED } from '../songs/sixteen/copy.ts';

/**
 * THE CAPTION LOOK of No. 10 "Sixteen Hours" (builder D owns it; every section
 * uses it for its plain captions and small labels). The film explains itself
 * the way film prints its own edge: a strip of developed film base (smoky,
 * translucent amber) with sprocket holes along both edges, the words in
 * edge-print yellow (Inter Tight caps), the run's edge print at the start
 * (SHARED.edge.run) and a frame number with its arrow at the end
 * (SHARED.edge.frame). The medium writing on its own margin. Every word is laid
 * out with kit/fit.ts inside the strip; the strip keeps CAPTION.safe design px
 * from every frame edge, in both aspects. Words stay in each caller's copy.ts block.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { drawCaption, drawTag, captionFade, CAPTION } from '../../../heroes/sh-caption.ts';
 *
 *   drawCaption(cin, text, {
 *     id,                 QA id for fit.ts (e.g. 'sixteen/v2/cap-guard')
 *     y,                  the strip's centre, 0..1 of the frame height
 *     x?,                 its centre, 0..1 of the frame width (0.5); clamped inside the safe margin
 *     w?,                 width as a fraction of the frame width (0.56 landscape, 0.88 portrait)
 *     align?,             'center' (default) | 'left' | 'right': the words inside the strip
 *     a?,                 opacity 0..1, OR fade by time with t / tIn / tOut (below)
 *     t?, tIn?, tOut?,    fade in over CAPTION.fade s from tIn, out over the same before tOut
 *     frame?,             the frame number at the strip's end (14)
 *     size?,              the largest cap size, design px (38 landscape, 44 portrait)
 *     lines?,             most lines (2 landscape, 3 portrait)
 *     glow?,              0..1 how much the words glow in the HDR overlay (0.22)
 *   }) → { x, y, w, h } the strip's box (design px), or null if it isn't drawn
 *
 *   drawTag(cin, text, x, y, { id, a? | t/tIn/tOut, tx?, ty?, size?, color?, align? })
 *       a small edge-print label (film base, mono caps) at a screen point (design px), with an optional
 *       leader and ring to a target point (tx, ty): for "what this is" labels on things in the shot
 *
 *   captionFade(t, tIn, tOut?, fade?) → 0..1   the same fade the caption uses (for your own HUD)
 *   CAPTION.base / .edge / .hole / .safe / .fade   the colours and constants
 */

export const CAPTION = {
  /** the film base (strip ground) */
  base: 'rgba(26,14,6,0.86)',
  /** edge-print yellow (the words) */
  edge: '#FFD99A',
  /** the edge print's small type */
  edgeDim: 'rgba(255,217,154,0.75)',
  /** sprocket holes (the scene shows through, darkened) */
  hole: 'rgba(0,0,0,0.55)',
  /** design px kept clear of every frame edge */
  safe: 64,
  /** fade time (s) */
  fade: 0.3,
};

export function captionFade(t: number, tIn: number, tOut = Infinity, fade = CAPTION.fade) {
  const a = Math.min(1, Math.max(0, (t - tIn) / fade));
  const b = Math.min(1, Math.max(0, (tOut - t) / fade));
  return Math.min(a, b);
}

interface Fade {
  a?: number;
  t?: number;
  tIn?: number;
  tOut?: number;
}
const alphaOf = (o: Fade) => (o.a !== undefined ? o.a : o.t !== undefined && o.tIn !== undefined ? captionFade(o.t, o.tIn, o.tOut) : 1);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export interface CaptionOpts extends Fade {
  id: string;
  y: number;
  x?: number;
  w?: number;
  align?: 'left' | 'center' | 'right';
  frame?: number;
  size?: number;
  lines?: number;
  glow?: number;
}

function sprockets(c: CanvasRenderingContext2D, x: number, y: number, w: number, hw: number, hh: number, pitch: number) {
  c.fillStyle = CAPTION.hole;
  const r = Math.min(hw, hh) * 0.3;
  for (let px = x + pitch * 0.5; px < x + w - hw; px += pitch) {
    c.beginPath();
    c.moveTo(px + r, y);
    c.lineTo(px + hw - r, y);
    c.quadraticCurveTo(px + hw, y, px + hw, y + r);
    c.lineTo(px + hw, y + hh - r);
    c.quadraticCurveTo(px + hw, y + hh, px + hw - r, y + hh);
    c.lineTo(px + r, y + hh);
    c.quadraticCurveTo(px, y + hh, px, y + hh - r);
    c.lineTo(px, y + r);
    c.quadraticCurveTo(px, y, px + r, y);
    c.fill();
  }
}

/** the film-edge caption strip (see the header) */
export function drawCaption(cin: Cinema, text: string, o: CaptionOpts) {
  const a = clamp01(alphaOf(o));
  if (a <= 0.01) return null;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const S = CAPTION.safe;
  const w = Math.min(W - S * 2, W * (o.w ?? (P ? 0.88 : 0.56)));
  const size = o.size ?? (P ? 44 : 38);
  const lines = o.lines ?? (P ? 3 : 2);
  const rail = Math.round(size * 0.52);
  const textH = size * (1 + (lines - 1) * 1.08) + 10;
  const h = textH + rail * 2 + 8;
  let x = (o.x ?? 0.5) * W - w / 2;
  x = Math.max(S, Math.min(W - S - w, x));
  let y = o.y * H - h / 2;
  y = Math.max(S, Math.min(H - S - h, y));
  // the strip slides in sideways a touch, like film pulled through a gate
  const slide = (1 - a) * 24;
  c.save();
  c.globalAlpha = a;
  c.translate(slide, 0);
  c.fillStyle = CAPTION.base;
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
  // edge print: the run at the start, the frame number and its arrow at the end
  c.font = `600 ${Math.round(rail * 0.62)}px "Martian Mono"`;
  c.fillStyle = CAPTION.edgeDim;
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  c.fillText(`${SHARED.edge.frame(o.frame ?? 14)} ▸`, x + w - 10, y + h - rail / 2);
  c.textAlign = 'left';
  c.fillText(SHARED.edge.run, x + 10, y + rail / 2);
  // the words
  c.fillStyle = CAPTION.edge;
  const r = fitText(c, text, { x: x + 18, y: y + rail + 4, w: w - 36, h: textH }, { id: o.id, family: 'Inter Tight', weight: 750, maxSize: size, minSize: 18, upper: true, tracking: 0.02, maxLines: lines, lineHeight: 1.08, padding: 4, align: o.align ?? 'center' });
  drawFitted(c, r);
  c.restore();
  // a little glow on the words (edge print catches the light)
  const gl = cin.glow;
  gl.save();
  gl.globalAlpha = a * (o.glow ?? 0.22);
  gl.translate(slide, 0);
  gl.fillStyle = CAPTION.edge;
  drawFitted(gl, r);
  gl.restore();
  return { x, y, w, h };
}

export interface TagOpts extends Fade {
  id: string;
  tx?: number;
  ty?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** a small edge-print label at a screen point (design px), with an optional leader to (tx, ty) */
export function drawTag(cin: Cinema, text: string, x: number, y: number, o: TagOpts) {
  const a = clamp01(alphaOf(o));
  if (a <= 0.01) return null;
  const c = cin.hud;
  const S = CAPTION.safe;
  const size = o.size ?? (cin.portrait ? 30 : 24);
  c.save();
  c.globalAlpha = a;
  c.font = `600 ${size}px "Martian Mono"`;
  const w = Math.min(cin.W - S * 2, c.measureText(text.toUpperCase()).width + size * 1.2);
  const h = size * 1.9;
  let bx = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
  let by = y - h / 2;
  bx = Math.max(S, Math.min(cin.W - S - w, bx));
  by = Math.max(S, Math.min(cin.H - S - h, by));
  const col = o.color ?? CAPTION.edge;
  if (o.tx !== undefined && o.ty !== undefined) {
    c.strokeStyle = col;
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
  c.fillStyle = CAPTION.base;
  c.fillRect(bx, by, w, h);
  c.fillStyle = col;
  const r = fitText(c, text, { x: bx + size * 0.4, y: by, w: w - size * 0.8, h }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: 1, padding: 2 });
  drawFitted(c, r);
  c.restore();
  return { x: bx, y: by, w, h };
}
