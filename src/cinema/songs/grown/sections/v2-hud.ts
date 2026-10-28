import { HUD, mono } from '../../../hud.ts';

/** Small film-UI drawing helpers shared by verse 2 and pre-chorus 2 (design units). */

export function chip(c: CanvasRenderingContext2D, x: number, y: number, label: string, a: number, bg = HUD.blue, fg = '#05070b', size = 13) {
  if (a <= 0.01) return 0;
  c.save();
  c.globalAlpha = a;
  mono(c, size, 500);
  const w = c.measureText(label).width + 16;
  c.fillStyle = bg;
  c.fillRect(x, y - size * 0.85, w, size * 1.5);
  c.fillStyle = fg;
  c.fillText(label, x + 8, y + size * 0.28);
  c.restore();
  return w;
}

export function label(c: CanvasRenderingContext2D, x: number, y: number, s: string, a: number, color = HUD.dim, size = 12, weight = 400, align: CanvasTextAlign = 'left', tracking = 0) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  mono(c, size, weight);
  c.fillStyle = color;
  c.textAlign = align;
  if (tracking) (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
  c.fillText(s, x, y);
  c.restore();
}

export function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: number, color = HUD.faint, w = 1) {
  if (a <= 0.01) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  c.restore();
}
