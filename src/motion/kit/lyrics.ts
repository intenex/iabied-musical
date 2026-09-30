import type { TimedLine } from '../../score/timemap.ts';
import { C } from '../palette.ts';
import { clamp, ease, seg, spring } from '../math.ts';
import { drawRun, fitSize, layoutWords, measure, setFont, type FontSpec } from '../type.ts';
import type { Theme } from './theme.ts';

// Lyric presenters. Three word states everywhere:
//   unsung  → a ghost impression (like blind embossing on the sheet)
//   singing → lit, swelling in weight, with a progress underline
//   sung    → settled ink

export function wordP(t: number, t0: number, t1: number) {
  if (t < t0) return -1;
  if (t >= t1) return 2;
  return (t - t0) / Math.max(0.001, t1 - t0);
}

/** strip parentheses/quotes for display where they'd read as noise */
export const clean = (s: string) => s.replace(/^[("]+|[)"]+$/g, '');

export interface CaptionOpts {
  x: number;
  y: number; // baseline of the current line
  maxW: number;
  size: number;
  font?: FontSpec['family'];
  italic?: boolean;
  align?: 'left' | 'center';
  color?: string;
  accent?: string;
  ghost?: number;
  /** show this many previous lines stacked above */
  history?: number;
  weightRest?: number;
  weightPeak?: number;
}

/**
 * Verse captions: current line at (x,y), previous lines drift up and fade.
 */
export function captionLyrics(c: CanvasRenderingContext2D, th: Theme, lines: TimedLine[], t: number, o: CaptionOpts) {
  const hist = o.history ?? 1;
  // find the current line index (last started)
  let cur = -1;
  for (let i = 0; i < lines.length; i++) if (t >= lines[i].t0 - 0.12) cur = i;
  if (cur < 0) return;
  const fam = o.font ?? 'Fraunces';
  const wr = o.weightRest ?? 380;
  const wp = o.weightPeak ?? 640;
  const lh = o.size * 1.28;
  for (let k = 0; k <= hist; k++) {
    const i = cur - k;
    if (i < 0) break;
    const L = lines[i];
    const next = lines[i + 1];
    // age of this line as the "current" one
    const enter = seg(t, L.t0 - 0.12, L.t0 + 0.18);
    const shift = next ? ease.inOutCubic(seg(t, next.t0 - 0.12, next.t0 + 0.2)) : 0;
    const slot = k === 0 ? shift : k - 1 + shift + 1;
    const fade = k === 0 ? enter : clamp(1 - (slot - 0.6) / (hist + 0.4)) * (1 - seg(t, L.t1 + 6, L.t1 + 7));
    const endFade = 1 - seg(t, L.t1 + 2.2, L.t1 + 2.9) * (next && t > next.t0 ? 0 : 1);
    const a = fade * endFade * (k === 0 ? 1 : 0.55);
    if (a <= 0.01) continue;
    const y = o.y - slot * lh + (1 - enter) * lh * 0.35;
    const f: FontSpec = { family: fam, size: o.size, weight: wr, italic: o.italic };
    const words = L.words.map((w) => ({ text: w.text, t0: w.t0, t1: w.t1 }));
    // lay out at peak weight so a swelling word never collides with its neighbour
    const lay = layoutWords(c, { ...f, weight: wp }, words, o.maxW, 1.15, o.align === 'center' ? 'center' : 'left');
    const bx = o.align === 'center' ? o.x - lay.width / 2 : o.x;
    for (const b of lay.boxes) {
      const p = wordP(t, b.word.t0, b.word.t1);
      const lit = p >= 0;
      const pk = p < 0 ? 0 : p > 1 ? Math.max(0, 1 - (t - b.word.t1) / 0.35) : ease.outCubic(Math.min(1, p * 2.2));
      const wght = wr + (wp - wr) * pk;
      c.save();
      c.globalAlpha = a * (lit ? 1 : o.ghost ?? 0.2);
      c.fillStyle = lit ? o.color ?? th.ink : th.ink;
      drawRun(c, { ...f, weight: wght }, b.word.text, bx + b.x, y + b.y - (lay.lines - 1) * o.size * 1.15);
      if (p >= 0 && p <= 1.6) {
        // progress underline in accent
        const up = clamp(p);
        c.globalAlpha = a * (1 - seg(t, b.word.t1, b.word.t1 + 0.3));
        c.fillStyle = o.accent ?? C.cherenkov;
        c.fillRect(bx + b.x, y + b.y - (lay.lines - 1) * o.size * 1.15 + o.size * 0.16, b.w * up, Math.max(2, o.size * 0.045));
      }
      c.restore();
    }
  }
}

export interface HeroOpts {
  cx: number;
  cy: number;
  maxW: number;
  size: number;
  family?: FontSpec['family'];
  color: string;
  weightRest?: number;
  weightPeak?: number;
  lineHeight?: number;
  /** seconds to hold after the line ends */
  hold?: number;
  /** fade-out duration (s) */
  fadeDur?: number;
  outline?: (word: string, idx: number) => boolean;
  tracking?: number;
  italic?: boolean;
  /** style for words not yet sung: hidden (0) or ghost alpha */
  ghost?: number;
  /** overall alpha multiplier (e.g. for a halo pass on the glow layer) */
  alpha?: number;
}

/**
 * Hero lyric: one line, big, centered. Words appear as they are sung with a
 * springy weight swell; the line dissolves upward when done.
 */
export function heroLine(c: CanvasRenderingContext2D, L: TimedLine, t: number, o: HeroOpts) {
  const hold = o.hold ?? 0.5;
  const fd = o.fadeDur ?? 0.5;
  if (t < L.t0 - 0.2 || t > L.t1 + hold + fd) return;
  const f: FontSpec = { family: o.family ?? 'Fraunces', size: o.size, weight: o.weightRest ?? 300, tracking: o.tracking, italic: o.italic };
  const words = L.words.map((w) => ({ text: clean(w.text), t0: w.t0, t1: w.t1 }));
  const lay = layoutWords(c, { ...f, weight: o.weightPeak ?? 800 }, words, o.maxW, o.lineHeight ?? 1.02, 'center');
  const out = seg(t, L.t1 + hold, L.t1 + hold + fd);
  const x0 = o.cx - lay.width / 2;
  const y0 = o.cy - lay.height / 2 + o.size * 0.8;
  for (const b of lay.boxes) {
    const p = wordP(t, b.word.t0 - 0.03, b.word.t1);
    if (p < 0 && !o.ghost) continue;
    const since = t - b.word.t0;
    const sp = p < 0 ? 0 : spring(since, 2.4, 0.45);
    const wght = (o.weightRest ?? 300) + ((o.weightPeak ?? 800) - (o.weightRest ?? 300)) * clamp(p < 0 ? 0 : Math.min(1, since / 0.18)) * (1 - 0.35 * seg(since, 0.3, 1.2));
    c.save();
    c.globalAlpha = (p < 0 ? o.ghost ?? 0 : clamp(sp * 1.4)) * (1 - out) * (o.alpha ?? 1);
    const dy = (1 - sp) * o.size * 0.25 - out * o.size * 0.4;
    const outl = o.outline?.(b.word.text, b.index);
    if (outl) {
      setFont(c, { ...f, weight: wght });
      c.strokeStyle = o.color;
      c.lineWidth = Math.max(1.2, o.size * 0.018);
      c.textAlign = 'left';
      c.strokeText(b.word.text, x0 + b.x, y0 + b.y + dy);
    } else {
      c.fillStyle = o.color;
      drawRun(c, { ...f, weight: wght }, b.word.text, x0 + b.x, y0 + b.y + dy);
    }
    c.restore();
  }
}

/** giant single phrase fit to width, slammed on a chop */
export function chop(
  c: CanvasRenderingContext2D,
  text: string,
  t: number,
  t0: number,
  o: { cx: number; cy: number; maxW: number; maxH: number; color: string; family?: FontSpec['family']; weight?: number; outline?: boolean; dur?: number; alpha?: number; lineWidth?: number },
) {
  const age = t - t0;
  const dur = o.dur ?? 1.2;
  if (age < 0 || age > dur) return;
  const f: FontSpec = { family: o.family ?? 'Fraunces', size: 100, weight: o.weight ?? 900, tracking: -0.02 };
  const size = Math.min(fitSize(c, f, text, o.maxW), o.maxH);
  const sc = 1 + 0.12 * Math.exp(-age / 0.08) + age * 0.03;
  c.save();
  c.globalAlpha = clamp(1 - seg(age, dur * 0.7, dur)) * (o.alpha ?? 1);
  c.translate(o.cx, o.cy);
  c.scale(sc, sc);
  const ff = { ...f, size };
  setFont(c, ff);
  c.textAlign = 'center';
  if (o.outline) {
    c.strokeStyle = o.color;
    c.lineWidth = o.lineWidth ?? size * 0.012;
    c.strokeText(text, 0, size * 0.35);
  } else {
    c.fillStyle = o.color;
    c.fillText(text, 0, size * 0.35);
  }
  c.restore();
  return size;
}

export { measure };
