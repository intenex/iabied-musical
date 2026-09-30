import { C } from '../palette.ts';
import { clamp, ease, hash, seg } from '../math.ts';
import { drawRun, measure, setFont, type FontSpec } from '../type.ts';
import type { Theme } from './theme.ts';

// SIGNAL instruments: the probability panel, odometers, readouts, typewriter.

export interface ProbRow {
  label: string;
  p: number;
}

/**
 * p( next │ context ) panel. `reveal` grows the panel, `pick` (0..1) sweeps a
 * sampling cursor down to `chosen` row; `chosenColor` lights it.
 */
export function probPanel(
  c: CanvasRenderingContext2D,
  th: Theme,
  x: number,
  y: number,
  w: number,
  rows: ProbRow[],
  o: { reveal: number; pick?: number; chosen?: number; chosenColor?: string; title?: string; scale?: number; wrong?: number },
) {
  const r = o.reveal;
  if (r <= 0) return;
  const sc = o.scale ?? 1;
  const fs = 17 * sc;
  const rowH = fs * 1.9;
  const h = rowH * (rows.length + 1.4);
  const grow = ease.outExpo(clamp(r * 1.6));
  c.save();
  c.globalAlpha = clamp(r * 3);
  c.strokeStyle = th.ink;
  c.lineWidth = 1;
  // frame grows downward
  c.beginPath();
  c.rect(x, y, w, h * grow);
  c.stroke();
  c.save();
  c.beginPath();
  c.rect(x, y, w, h * grow);
  c.clip();
  const mono: FontSpec = { family: 'Martian Mono', size: fs * 0.72, weight: 400, tracking: 0.03 };
  c.fillStyle = th.dim;
  drawRun(c, mono, o.title ?? 'p( next │ context )', x + fs * 0.7, y + rowH * 0.75);
  drawRun(c, mono, 'sampled', x + w - fs * 0.7, y + rowH * 0.75, { align: 'right' });
  c.beginPath();
  c.moveTo(x, y + rowH * 1.1);
  c.lineTo(x + w, y + rowH * 1.1);
  c.globalAlpha = 0.5 * clamp(r * 3);
  c.stroke();
  c.globalAlpha = clamp(r * 3);
  const valF: FontSpec = { family: 'Martian Mono', size: fs * 0.8, weight: 400 };
  const labF: FontSpec = { family: 'Martian Mono', size: fs, weight: 500 };
  const barX = x + w * 0.3;
  const barW = w * 0.45;
  const pick = o.pick ?? 0;
  const sweepRow = pick * (o.chosen ?? 0);
  rows.forEach((row, i) => {
    const ry = y + rowH * (1.4 + i) + rowH * 0.62;
    const rowP = seg(r, 0.15 + i * 0.07, 0.55 + i * 0.07);
    if (rowP <= 0) return;
    const chosen = o.chosen === i && pick >= 1;
    const near = Math.max(0, 1 - Math.abs(sweepRow - i) * 1.5) * (pick > 0 && pick < 1 ? 1 : 0);
    const col = chosen ? o.chosenColor ?? C.cherenkov : th.ink;
    c.globalAlpha = clamp(r * 3) * rowP;
    // cursor
    if (near > 0 || chosen) {
      c.fillStyle = chosen ? col : th.ink;
      c.globalAlpha *= chosen ? 1 : near;
      drawRun(c, labF, '▸', x + fs * 0.55, ry);
      c.globalAlpha = clamp(r * 3) * rowP;
    }
    c.fillStyle = col;
    drawRun(c, labF, row.label, x + fs * 1.6, ry);
    // bar
    const bw = barW * Math.pow(row.p, 0.55) * ease.outCubic(rowP);
    c.globalAlpha *= 0.25;
    c.fillRect(barX, ry - fs * 0.45, barW, 1);
    c.globalAlpha = clamp(r * 3) * rowP;
    c.fillRect(barX, ry - fs * 0.62, bw, fs * 0.38);
    drawRun(c, valF, (row.p * ease.outCubic(rowP)).toFixed(3), x + w - fs * 0.7, ry, { align: 'right' });
  });
  c.restore();
  c.restore();
}

/** rolling odometer digits for a number string (digits roll, punctuation static) */
export function odometer(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  x: number,
  y: number,
  value: number,
  opts: { digits?: number; color?: string; align?: 'left' | 'right'; group?: boolean } = {},
) {
  const digits = opts.digits ?? 9;
  const v = Math.max(0, value);
  const intPart = Math.floor(v);
  let s = String(intPart).padStart(digits, '0');
  if (opts.group) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  setFont(c, f);
  const cw = measure(c, f, '0');
  const total = s.length * cw;
  let cx = opts.align === 'right' ? x - total : x;
  c.save();
  c.fillStyle = opts.color ?? '#000';
  c.beginPath();
  c.rect(cx - 2, y - f.size * 0.84, total + 4, f.size * 1.04);
  c.clip();
  // fractional roll: each digit column rolls when lower digits wrap
  let place = 1;
  const cols: { ch: string; frac: number }[] = [];
  const digitsOnly = s.replace(/,/g, '');
  for (let i = digitsOnly.length - 1; i >= 0; i--) {
    const dv = v / place;
    const d = Math.floor(dv) % 10;
    const lower = dv - Math.floor(dv);
    const frac = place === 1 ? lower : lower > 0.9 ? (lower - 0.9) * 10 : 0;
    cols.unshift({ ch: String(d), frac });
    place *= 10;
  }
  let di = 0;
  for (const ch of s) {
    if (ch === ',') {
      c.fillText(',', cx, y);
      cx += cw;
      continue;
    }
    const col = cols[di++];
    const d = Number(col.ch);
    const off = ease.inOutCubic(col.frac) * f.size * 1.15;
    c.fillText(String(d), cx, y - off);
    if (off > 0.5) c.fillText(String((d + 1) % 10), cx, y - off + f.size * 1.15);
    cx += cw;
  }
  c.restore();
  return total;
}

/**
 * Typewriter text: characters appear at their times, each with a tiny,
 * deterministic misregistration (baseline, rotation, ink density).
 */
export function typewriter(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  shown: number,
  o: { color?: string; seed?: number; jitter?: number; cursor?: boolean; cursorBlink?: number; charColor?: (i: number) => string | undefined } = {},
) {
  const seed = o.seed ?? 7;
  const J = o.jitter ?? 1;
  const n = Math.min(text.length, Math.floor(shown));
  setFont(c, f);
  let px = x;
  c.save();
  for (let i = 0; i < n; i++) {
    const ch = text[i];
    const w = measure(c, f, ch);
    const dy = (hash(seed, i, 1) - 0.5) * f.size * 0.05 * J;
    const rot = (hash(seed, i, 2) - 0.5) * 0.035 * J;
    const dens = 0.78 + hash(seed, i, 3) * 0.22;
    c.save();
    c.translate(px + w / 2, y + dy);
    c.rotate(rot);
    c.globalAlpha = dens;
    c.fillStyle = o.charColor?.(i) ?? o.color ?? '#000';
    c.fillText(ch, -w / 2, 0);
    c.restore();
    px += w;
  }
  if (o.cursor) {
    const blink = o.cursorBlink ?? 1;
    if (blink > 0.5) {
      c.fillStyle = o.color ?? '#000';
      c.globalAlpha = 0.85;
      c.fillRect(px + 2, y - f.size * 0.78, f.size * 0.52, f.size * 0.95);
    }
  }
  c.restore();
  return px;
}
