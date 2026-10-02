import { CN } from '../palette.ts';

/**
 * THE BRIDGE'S HUD (builder E): the mathematician's hairline margin notes in
 * Martian Mono (the film's device: docs/storyboard-06.md › Recurring devices 3,
 * drawn as builder B's v1-hud.ts draws them), tracking rings on 3D points,
 * the two-part tags, a hairline nest sketch, the dashed heading line. Design
 * units on cin.hud (short side = 1080); everything keeps EDGE from the frame.
 */

export const EDGE = 84;
export const NOTE: string = CN.note;
export const BLUE: string = "#7FA6FF";
export const WARM: string = "#FFC98A";

type C2 = CanvasRenderingContext2D & { letterSpacing: string };

/** a hairline margin note; write = 0..1 types it on left to right */
export function note(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  a: number,
  o: { size?: number; align?: CanvasTextAlign; color?: string; weight?: number; write?: number; glow?: string; track?: number } = {},
) {
  if (a <= 0.001 || !text) return { w: 0, h: 0 };
  const size = o.size ?? 26;
  c.save();
  c.font = `${o.weight ?? 400} ${size}px "Martian Mono", monospace`;
  (c as C2).letterSpacing = `${(o.track ?? 0.04) * size}px`;
  const w = c.measureText(text).width;
  const write = o.write ?? 1;
  const shown = text.slice(0, Math.max(0, Math.min(text.length, Math.ceil(text.length * write))));
  c.globalAlpha = Math.min(1, a);
  c.shadowColor = 'rgba(0,0,0,0.85)';
  c.shadowBlur = size * 0.5;
  c.fillStyle = o.color ?? NOTE;
  const x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(shown, x0, y);
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = size * 0.9;
    c.fillText(shown, x0, y);
  }
  c.restore();
  return { w, h: size };
}

/** a hairline tracking ring with four ticks, drawn on (a 0..1 sweeps it round) */
export function ring(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, color = NOTE, lw = 1.6) {
  if (a <= 0.001) return;
  c.save();
  c.globalAlpha = Math.min(1, a * 1.5);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 6;
  const sweep = Math.min(1, a) * Math.PI * 2;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + sweep);
  c.stroke();
  for (let k = 0; k < 4; k++) {
    const th = (k * Math.PI) / 2;
    if (th > sweep) break;
    c.beginPath();
    c.moveTo(x + Math.cos(th) * (r + 4), y + Math.sin(th) * (r + 4));
    c.lineTo(x + Math.cos(th) * (r + 12), y + Math.sin(th) * (r + 12));
    c.stroke();
  }
  c.restore();
}

/** a thin straight leader (drawn on) */
export function leader(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, a: number, color = NOTE, lw = 1.4, dash: number[] = []) {
  if (a <= 0.001) return;
  const k = Math.min(1, a * 1.4);
  c.save();
  c.globalAlpha = Math.min(1, a * 1.5);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.setLineDash(dash);
  c.shadowColor = 'rgba(0,0,0,0.7)';
  c.shadowBlur = 5;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
  c.stroke();
  c.restore();
}

/** an empty label box (a heading nobody labelled) */
export function emptyBox(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number, color = BLUE) {
  if (a <= 0.001) return;
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.strokeStyle = color;
  c.lineWidth = 1.6;
  c.setLineDash([5, 5]);
  c.strokeRect(x - w / 2, y - h / 2, w, h);
  c.restore();
}

/**
 * A hairline sketch of a nest of seven stones (the birds' correct nest), as a
 * mathematician might doodle it in the margin: a woven bowl, seven pebbles.
 * (x, y) is its centre; s scales it (about 90 × 54 at s = 1).
 */
export function nestSketch(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, color = WARM) {
  if (a <= 0.001) return;
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.globalAlpha = Math.min(1, a);
  c.strokeStyle = color;
  c.lineWidth = 1.5 / s;
  c.lineCap = 'round';
  c.shadowColor = 'rgba(0,0,0,0.8)';
  c.shadowBlur = 6;
  // the bowl: two arcs and a few weave strokes
  c.beginPath();
  c.ellipse(0, 4, 44, 14, 0, 0, Math.PI);
  c.stroke();
  c.beginPath();
  c.ellipse(0, 4, 44, 9, 0, Math.PI, Math.PI * 2);
  c.stroke();
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(i * 12 - 4, 8 + Math.abs(i) * -1);
    c.lineTo(i * 12 + 6, 16 - Math.abs(i) * 1.5);
    c.stroke();
  }
  // seven pebbles, appearing one by one with a
  const P: [number, number, number][] = [
    [-24, -4, 8],
    [-8, -7, 9],
    [9, -6, 8.5],
    [25, -3, 7.5],
    [-16, -16, 7.5],
    [1, -18, 8],
    [17, -15, 7],
  ];
  P.forEach(([px, py, r], i) => {
    const k = Math.min(1, Math.max(0, a * 8 - i));
    if (k <= 0) return;
    c.globalAlpha = Math.min(1, a) * k;
    c.beginPath();
    c.ellipse(px, py, r, r * 0.78, 0.2 * i, 0, Math.PI * 2);
    c.stroke();
  });
  c.restore();
}

/** a big two-part tag: a bold first line, the second (the turn) under it; each writes on with its own a */
export function tag(c: CanvasRenderingContext2D, x: number, y: number, lines: [string, string], a: [number, number], o: { size?: number; align?: CanvasTextAlign; colors?: [string, string]; gap?: number } = {}) {
  const size = o.size ?? 34;
  const gap = o.gap ?? size * 1.5;
  const r1 = note(c, x, y, lines[0], a[0], { size, align: o.align, color: o.colors?.[0] ?? NOTE, weight: 500, write: Math.min(1, a[0] * 1.6), track: 0.06 });
  const r2 = note(c, x, y + gap, lines[1], a[1], { size, align: o.align, color: o.colors?.[1] ?? NOTE, weight: 500, write: Math.min(1, a[1] * 1.6), track: 0.06 });
  return { w: Math.max(r1.w, r2.w), h: gap + size };
}

/** "1,234,567": the number with thousands separators */
export function grouped(n: number) {
  return Math.floor(n).toLocaleString('en-US');
}

/** "≠" as pen strokes (Martian Mono has no glyph for it): two bars and a slash, centred at (x, y) */
export function neq(c: CanvasRenderingContext2D, x: number, y: number, size: number, a: number, color = NOTE) {
  if (a <= 0.001) return;
  const w = size * 0.42;
  const g = size * 0.14;
  c.save();
  c.globalAlpha = Math.min(1, a);
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.5, size * 0.06);
  c.lineCap = 'round';
  c.shadowColor = 'rgba(0,0,0,0.85)';
  c.shadowBlur = size * 0.3;
  const k = Math.min(1, a * 1.5);
  c.beginPath();
  c.moveTo(x - w, y - g);
  c.lineTo(x - w + 2 * w * k, y - g);
  c.moveTo(x - w, y + g);
  c.lineTo(x - w + 2 * w * k, y + g);
  if (a > 0.5) {
    const s = Math.min(1, (a - 0.5) * 2);
    c.moveTo(x + w * 0.45, y - size * 0.4);
    c.lineTo(x + w * 0.45 - w * 0.9 * s, y - size * 0.4 + size * 0.8 * s);
  }
  c.stroke();
  c.restore();
}
