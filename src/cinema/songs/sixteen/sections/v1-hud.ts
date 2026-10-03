import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { SH } from '../palette.ts';
import { SHARED } from '../copy.ts';

/**
 * HUD for builder B's sections (v1, pre1). Two voices, each in its medium:
 *   - caption(): THE EXPOSURE explaining itself on its own margin: a strip of developed film base (smoky
 *     amber, translucent) with sprocket holes along both edges and the edge print (the run, a frame number
 *     with its arrow), the words in edge-print yellow. The same strip builder D uses (v2-hud.ts).
 *   - ledger(): THE LOG's figures: a torn strip of green-bar paper, the words in ribbon-black mono caps.
 *   - tag(): a small edge-print tag with a leader and a ring on a 3D point.
 * Every word is fitted into its box (kit/fit.ts); everything keeps SAFE design px from every frame edge, in
 * both aspects, and stays out of the lyric band.
 */

export const SAFE = 64;
const BASE = 'rgba(26,14,6,0.86)';
const EDGE = '#FFD99A';
const HOLE = 'rgba(0,0,0,0.55)';

function sprockets(c: CanvasRenderingContext2D, x: number, y: number, w: number, hw: number, hh: number, pitch: number) {
  c.fillStyle = HOLE;
  const r = Math.min(hw, hh) * 0.3;
  for (let px = x + pitch * 0.5; px < x + w - hw; px += pitch) {
    c.beginPath();
    c.roundRect(px, y, hw, hh, r);
    c.fill();
  }
}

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

/** a film-edge caption strip (see the header) */
export function caption(cin: Cinema, text: string, o: CaptionO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const w = Math.min(W - SAFE * 2, W * (o.w ?? (P ? 0.88 : 0.56)));
  const size = o.size ?? (P ? 44 : 36);
  const lines = o.lines ?? (P ? 3 : 2);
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
  c.fillStyle = 'rgba(255,217,154,0.75)';
  const ef = { family: 'Martian Mono', weight: 600, maxSize: Math.round(rail * 0.62), minSize: 8, maxLines: 1, padding: 1 } as const;
  drawFitted(c, fitText(c, `${SHARED.edge.frame(o.frame ?? 14)} ▸`, { x: x + w * 0.7, y: y + h - rail, w: w * 0.3 - 10, h: rail }, { ...ef, id: `${o.id}/edge-frame`, align: 'right', valign: 'middle' }));
  drawFitted(c, fitText(c, SHARED.edge.run, { x: x + 10, y, w: w * 0.6, h: rail }, { ...ef, id: `${o.id}/edge-run`, align: 'left', valign: 'middle' }));
  c.fillStyle = EDGE;
  const r = fitText(c, text, { x: x + 18, y: y + rail + 4, w: w - 36, h: textH }, { id: o.id, family: 'Inter Tight', weight: 750, maxSize: size, minSize: 18, upper: true, tracking: 0.02, maxLines: lines, lineHeight: 1.08, padding: 4, align: 'center', valign: 'middle' });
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

/** a small edge-print tag (amber base, yellow mono caps) at a screen point, optional leader to a target */
export function tag(cin: Cinema, text: string, x: number, y: number, o: TagO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const size = o.size ?? (cin.portrait ? 32 : 26);
  c.save();
  c.globalAlpha = clamp01(o.a);
  c.font = `600 ${size}px "Martian Mono"`;
  const maxW = cin.W - SAFE * 2;
  const w = Math.min(maxW, c.measureText(text.toUpperCase()).width + size * 1.4);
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
    c.arc(o.tx, o.ty, 8, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = BASE;
  c.fillRect(bx, by, w, h);
  c.fillStyle = o.color ?? EDGE;
  const r = fitText(c, text, { x: bx + size * 0.45, y: by, w: w - size * 0.9, h }, { id: o.id, family: 'Martian Mono', weight: 600, maxSize: size, minSize: 14, upper: true, maxLines: 1, padding: 2, align: 'center', valign: 'middle' });
  drawFitted(c, r);
  c.restore();
}

/** fade a HUD element in over `fi` s from a, out over `fo` s to b */
export function env(t: number, a: number, b: number, fi = 0.25, fo = 0.25) {
  return clamp01((t - a) / fi) * clamp01((b - t) / fo);
}
