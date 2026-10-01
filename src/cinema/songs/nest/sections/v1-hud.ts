import { CN } from '../palette.ts';

/**
 * THE MATHEMATICIAN'S MARGIN NOTES (builder B: v1, v2). The birds never do
 * sums; the numbers live only in a human's fine hairline notes at the edge of
 * the frame, in Martian Mono (docs/storyboard-06.md › Recurring devices 3).
 * Everything here draws in design units on cin.hud and keeps 64 px from the
 * frame edges.
 */

export const EDGE = 84;
export const NOTE = CN.note;

/** a hairline margin note; a = 0..1 (writes on left to right) */
export function note(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  a: number,
  o: { size?: number; align?: CanvasTextAlign; color?: string; weight?: number; write?: number; glow?: string; track?: number } = {},
) {
  if (a <= 0.001) return { w: 0, h: 0 };
  const size = o.size ?? 26;
  c.save();
  c.font = `${o.weight ?? 400} ${size}px "Martian Mono", monospace`;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  const tr = o.track ?? 0.04;
  (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tr * size}px`;
  const w = c.measureText(text).width;
  const write = o.write ?? a;
  const n = Math.max(0, Math.min(text.length, Math.ceil(text.length * write)));
  const shown = text.slice(0, n);
  c.globalAlpha = Math.min(1, a * 1.2);
  // a soft dark halo keeps hairline ink legible on any sky
  c.shadowColor = 'rgba(0,0,0,0.85)';
  c.shadowBlur = size * 0.5;
  c.fillStyle = o.color ?? NOTE;
  const x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  c.textAlign = 'left';
  c.fillText(shown, x0, y);
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = size * 0.8;
    c.fillText(shown, x0, y);
  }
  c.restore();
  return { w, h: size };
}

/** a thin rule (the margin line) */
export function rule(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: number, color = NOTE, w = 1.4) {
  if (a <= 0.001) return;
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x0 + (x1 - x0) * Math.min(1, a * 1.3), y0 + (y1 - y0) * Math.min(1, a * 1.3));
  c.stroke();
  c.restore();
}

/**
 * The footnote vignette: a small fine-line figure carrying a child away from
 * a fire (the book: "right" is also saving a child from a burning building).
 * Drawn like an engraver's margin sketch, about 150 × 110 design units at s = 1,
 * with (x, y) its bottom-left. The flames flicker (t).
 */
export function rescueVignette(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, t: number) {
  if (a <= 0.001) return;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.globalAlpha = a;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = 'rgba(0,0,0,0.9)';
  c.shadowBlur = 8;
  // the burning house: a doorway frame and roof line, hatched
  c.strokeStyle = 'rgba(233,226,210,0.75)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(4, 0);
  c.lineTo(4, -62);
  c.lineTo(34, -88);
  c.lineTo(64, -62);
  c.lineTo(64, 0);
  c.stroke();
  c.beginPath();
  c.moveTo(22, 0);
  c.lineTo(22, -34);
  c.lineTo(46, -34);
  c.lineTo(46, 0);
  c.stroke();
  // flames in the doorway and over the roof (ember, flickering)
  const flame = (fx: number, fy: number, h: number, ph: number) => {
    const k = 1 + 0.12 * Math.sin(t * 9 + ph) + 0.06 * Math.sin(t * 17 + ph * 2);
    const hh = h * k;
    c.beginPath();
    c.moveTo(fx - h * 0.28, fy);
    c.bezierCurveTo(fx - h * 0.34, fy - hh * 0.45, fx - h * 0.05, fy - hh * 0.6, fx + 0.06 * h * Math.sin(t * 7 + ph), fy - hh);
    c.bezierCurveTo(fx + h * 0.1, fy - hh * 0.55, fx + h * 0.36, fy - hh * 0.45, fx + h * 0.28, fy);
    c.closePath();
    c.fill();
    c.stroke();
  };
  c.fillStyle = 'rgba(255,180,90,0.28)';
  c.strokeStyle = CN.ember;
  c.lineWidth = 2;
  flame(34, 0, 30, 0);
  flame(27, 0, 20, 1.7);
  flame(41, 0, 22, 3.1);
  flame(22, -70, 18, 2.2);
  flame(42, -74, 24, 4.4);
  // the rescuer, striding away to the right, the child held high against the chest
  c.strokeStyle = CN.note;
  c.fillStyle = CN.note;
  c.lineWidth = 3;
  const bx = 104;
  // legs (mid-stride)
  c.beginPath();
  c.moveTo(bx, -34);
  c.lineTo(bx - 12, 0);
  c.moveTo(bx, -34);
  c.lineTo(bx + 13, -2);
  c.stroke();
  // torso, leaning forward
  c.beginPath();
  c.moveTo(bx, -34);
  c.lineTo(bx + 5, -68);
  c.stroke();
  // head
  c.beginPath();
  c.arc(bx + 8, -79, 7.5, 0, Math.PI * 2);
  c.fill();
  // arms wrapped round the child
  c.beginPath();
  c.moveTo(bx + 4, -64);
  c.lineTo(bx + 18, -56);
  c.lineTo(bx + 24, -66);
  c.moveTo(bx + 4, -62);
  c.lineTo(bx + 15, -48);
  c.lineTo(bx + 22, -54);
  c.stroke();
  // the child: a small head and body against the rescuer's chest
  c.lineWidth = 2.6;
  c.beginPath();
  c.arc(bx + 26, -73, 5, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(bx + 24, -68);
  c.lineTo(bx + 20, -54);
  c.moveTo(bx + 21, -57);
  c.lineTo(bx + 29, -49);
  c.stroke();
  // ground line
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(233,226,210,0.5)';
  c.beginPath();
  c.moveTo(-4, 1);
  c.lineTo(150, 1);
  c.stroke();
  c.restore();
}
