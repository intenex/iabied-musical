import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { SHARED } from '../copy.ts';

/**
 * HUD for builder D's sections (v2, pre2). The plain captions are printed the
 * way a film prints its own edge: a strip of developed film base (smoky amber,
 * translucent) with sprocket holes along both edges, the words in edge-print
 * yellow and a frame number with its arrow at the end (SHARED.edge.frame). The
 * medium explaining itself on its own margin. Every word is fitted into its box
 * (kit/fit.ts); everything keeps 64 design px from every frame edge, in both aspects.
 *
 *   caption(cin, text, o)   o = { id, y (0..1, strip centre), x? (0..1, 0.5), w? (fraction of frame width),
 *                           a (0..1), frame? (frame number), size? (max px) }
 *   tag(cin, text, x, y, o) a small edge-print tag at a screen point with a leader to (tx, ty)
 *   readout(cin, o)         the run instrument (top right / top centre in portrait): RUN hh:mm:ss and INTERPRETED %
 */

export const SAFE = 64;
const BASE = 'rgba(26,14,6,0.86)';
const EDGE = '#FFD99A';
const HOLE = 'rgba(0,0,0,0.55)';

export interface CaptionO {
  id: string;
  y: number;
  x?: number;
  w?: number;
  a: number;
  frame?: number;
  size?: number;
}

function sprockets(c: CanvasRenderingContext2D, x: number, y: number, w: number, hw: number, hh: number, pitch: number) {
  c.fillStyle = HOLE;
  for (let px = x + pitch * 0.5; px < x + w - hw; px += pitch) {
    const r = Math.min(hw, hh) * 0.3;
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

export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const w = Math.min(W - SAFE * 2, W * (o.w ?? (P ? 0.88 : 0.56)));
  const size = o.size ?? (P ? 44 : 38);
  const lines = P ? 3 : 2;
  const rail = Math.round(size * 0.52);
  const textH = size * (1 + (lines - 1) * 1.08) + 10;
  const h = textH + rail * 2 + 8;
  let x = (o.x ?? 0.5) * W - w / 2;
  x = Math.max(SAFE, Math.min(W - SAFE - w, x));
  let y = o.y * H - h / 2;
  y = Math.max(SAFE, Math.min(H - SAFE - h, y));
  const a = clamp01(o.a);
  // the strip slides in sideways a touch, like film pulled through a gate
  const slide = (1 - a) * 24;
  c.save();
  c.globalAlpha = a;
  c.translate(slide, 0);
  c.fillStyle = BASE;
  c.fillRect(x, y, w, h);
  // the base's sheen: a faint lighter band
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
  // frame number and arrow at the right end (edge print)
  const fr = SHARED.edge.frame(o.frame ?? 14);
  c.font = `600 ${Math.round(rail * 0.62)}px "Martian Mono"`;
  c.fillStyle = 'rgba(255,217,154,0.75)';
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  c.fillText(`${fr} ▸`, x + w - 10, y + h - rail / 2);
  c.textAlign = 'left';
  c.fillText(SHARED.edge.run, x + 10, y + rail / 2);
  // the words
  c.fillStyle = EDGE;
  const r = fitText(c, text, { x: x + 18, y: y + rail + 4, w: w - 36, h: textH }, { id: o.id, family: 'Inter Tight', weight: 750, maxSize: size, minSize: 18, upper: true, tracking: 0.02, maxLines: lines, lineHeight: 1.08, padding: 4 });
  drawFitted(c, r);
  c.restore();
  // a little glow on the words (edge print catches the light)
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
  /** leader target (screen); omit for none */
  tx?: number;
  ty?: number;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

/** a small edge-print tag (amber base, yellow mono caps) at a screen point, optional leader to a target */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 30 : 24);
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.font = `600 ${size}px "Martian Mono"`;
  const maxW = cin.W - SAFE * 2;
  const tw = Math.min(maxW - size, c.measureText(text.toUpperCase()).width + size * 1.2);
  const w = tw;
  const h = size * 1.9;
  let bx = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
  let by = y - h / 2;
  bx = Math.max(SAFE, Math.min(cin.W - SAFE - w, bx));
  by = Math.max(SAFE, Math.min(cin.H - SAFE - h, by));
  if (o.tx !== undefined && o.ty !== undefined) {
    c.strokeStyle = o.color ?? EDGE;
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
  c.fillStyle = BASE;
  c.fillRect(bx, by, w, h);
  c.fillStyle = o.color ?? EDGE;
  const r = fitText(c, text, { x: bx + size * 0.4, y: by, w: w - size * 0.8, h }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: 1, padding: 2 });
  drawFitted(c, r);
  c.restore();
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
