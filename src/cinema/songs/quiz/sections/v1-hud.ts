import type { Cinema } from '../../../cinema.ts';
import * as THREE from 'three';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { clamp01 } from '../../../kit/anim.ts';
import { CF } from '../../../heroes/ic-studio.ts';
import { QZ } from '../palette.ts';

/**
 * V1 HUD (builder B): the show's own on-screen captions ("supers") as a 1960s
 * broadcast caption card (black lacquer chip, gold hairline frame with corner
 * ticks, cream display caps, a small serif sub-line).
 * Every word is fitted into its box (kit/fit.ts); everything keeps SAFE design
 * units from every frame edge in both aspects, and stays out of the lyric zone
 * (callers place supers in the top third).
 */
export const SAFE = 64;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export interface SuperO {
  id: string;
  /** 0..1 of the frame height: the card's centre */
  y: number;
  x?: number;
  /** fraction of the frame width */
  w?: number;
  a: number;
  sub?: string;
  /** the frame colour (gold by default; buzzer red for a wrong answer) */
  accent?: string;
  size?: number;
}

/** a broadcast caption card */
export function superCard(cin: Cinema, text: string, o: SuperO) {
  if (o.a <= 0.01) return;
  const c = cin.hud;
  const P = cin.portrait;
  const W = cin.W;
  const H = cin.H;
  const w = Math.min(W - SAFE * 2, W * (o.w ?? (P ? 0.86 : 0.6)));
  const size = o.size ?? (P ? 50 : 46);
  const padX = 28;
  const padY = 18;
  const titleH = size * (P ? 2.25 : 1.2);
  const subH = o.sub ? size * 0.66 : 0;
  const h = titleH + subH + padY * 2;
  let x = (o.x ?? 0.5) * W - w / 2;
  x = Math.max(SAFE, Math.min(W - SAFE - w, x));
  let y = o.y * H - h / 2;
  y = Math.max(SAFE, Math.min(H - SAFE - h, y));
  const k = clamp01(o.a);
  c.save();
  c.globalAlpha = k;
  c.translate(0, (1 - k) * 14);
  // the chip
  c.fillStyle = 'rgba(8,8,10,0.86)';
  rr(c, x, y, w, h, 10);
  c.fill();
  const ac = o.accent ?? QZ.gold;
  c.strokeStyle = ac;
  c.lineWidth = 1.6;
  rr(c, x + 6, y + 6, w - 12, h - 12, 7);
  c.stroke();
  // corner ticks
  c.lineWidth = 3;
  for (const [cx, cy, sx, sy] of [
    [x + 6, y + 6, 1, 1],
    [x + w - 6, y + 6, -1, 1],
    [x + 6, y + h - 6, 1, -1],
    [x + w - 6, y + h - 6, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(cx, cy + sy * 16);
    c.lineTo(cx, cy);
    c.lineTo(cx + sx * 16, cy);
    c.stroke();
  }
  c.fillStyle = QZ.cream;
  drawFitted(c, fitText(c, text, { x: x + padX, y: y + padY, w: w - padX * 2, h: titleH }, { id: `${o.id}/title`, family: CF.display7, weight: 700, maxSize: size, minSize: 18, upper: true, tracking: 0.04, maxLines: P ? 2 : 1, padding: 2 }));
  if (o.sub) {
    c.fillStyle = 'rgba(243,231,207,0.82)';
    drawFitted(c, fitText(c, o.sub, { x: x + padX, y: y + padY + titleH, w: w - padX * 2, h: subH }, { id: `${o.id}/sub`, family: CF.serifIt, weight: 300, italic: true, maxSize: size * 0.58, minSize: 14, maxLines: 1, padding: 2 }));
  }
  c.restore();
  // the same card's title, softly, into the glow pass (the caption is lit like a light box)
  const g = cin.glow;
  g.save();
  g.globalAlpha = 0.18 * k;
  g.strokeStyle = ac;
  g.lineWidth = 6;
  rr(g, x + 6, y + 6, w - 12, h - 12, 7);
  g.stroke();
  g.restore();
}
