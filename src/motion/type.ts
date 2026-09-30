import { clamp } from './math.ts';

// Typography engine for Canvas2D: glyph-level layout with real kerning (via
// prefix measurement), variable-weight animation, karaoke word states, text on
// arbitrary paths, and fit-to-box sizing.

export type Family = 'Fraunces' | 'Martian Mono' | 'Inter Tight' | 'Big Shoulders Display';

export interface FontSpec {
  family: Family;
  size: number;
  weight?: number;
  italic?: boolean;
  /** Martian Mono only: condensed..semi-expanded */
  stretch?: 'condensed' | 'semi-condensed' | 'normal' | 'semi-expanded';
  tracking?: number; // em
}

export function fontStr(f: FontSpec): string {
  return `${f.italic ? 'italic ' : ''}${Math.round(f.weight ?? 400)} ${f.size}px "${f.family}"`;
}

export function setFont(ctx: CanvasRenderingContext2D, f: FontSpec) {
  ctx.font = fontStr(f);
  (ctx as any).fontStretch = f.stretch ?? 'normal';
  (ctx as any).letterSpacing = `${(f.tracking ?? 0) * f.size}px`;
  (ctx as any).fontKerning = 'normal';
}

// width cache keyed by font+text
const wcache = new Map<string, number>();
export function measure(ctx: CanvasRenderingContext2D, f: FontSpec, text: string): number {
  const key = fontStr(f) + '|' + (f.stretch ?? '') + '|' + (f.tracking ?? 0) + '|' + text;
  let w = wcache.get(key);
  if (w === undefined) {
    setFont(ctx, f);
    w = ctx.measureText(text).width;
    if (wcache.size > 20000) wcache.clear();
    wcache.set(key, w);
  }
  return w;
}

export interface Glyph {
  ch: string;
  x: number; // left edge, relative to run start
  w: number;
  i: number;
}

const gcache = new Map<string, Glyph[]>();
/** glyph positions using prefix widths (captures kerning) */
export function glyphs(ctx: CanvasRenderingContext2D, f: FontSpec, text: string): Glyph[] {
  const key = fontStr(f) + '|' + (f.stretch ?? '') + '|' + (f.tracking ?? 0) + '|' + text;
  let g = gcache.get(key);
  if (g) return g;
  const chars = Array.from(text);
  g = [];
  let prefix = '';
  for (let i = 0; i < chars.length; i++) {
    prefix += chars[i];
    const pw = measure(ctx, f, prefix);
    const cw = measure(ctx, f, chars[i]);
    // left edge = end of prefix minus this char's own advance (keeps kerning)
    g.push({ ch: chars[i], x: pw - cw, w: cw, i });
  }
  if (gcache.size > 4000) gcache.clear();
  gcache.set(key, g);
  return g;
}

/** greedy word wrap */
export function wrap(ctx: CanvasRenderingContext2D, f: FontSpec, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (measure(ctx, f, next) > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** largest size (<= maxSize) such that text fits width (single line) */
export function fitSize(ctx: CanvasRenderingContext2D, f: FontSpec, text: string, maxW: number, maxSize = 1000) {
  const w = measure(ctx, { ...f, size: 100 }, text);
  return Math.min(maxSize, (100 * maxW) / Math.max(1, w));
}

export interface GlyphStyle {
  dx?: number;
  dy?: number;
  rot?: number;
  scale?: number;
  sx?: number;
  sy?: number;
  alpha?: number;
  color?: string;
  weight?: number;
  /** stroke instead of fill */
  stroke?: number;
  hide?: boolean;
}

/**
 * Draw a run of text glyph by glyph. `style(g, i, n)` returns per-glyph
 * transforms. Positions are computed at the base weight so animating weight
 * doesn't make the line jitter.
 */
export function drawRun(
  ctx: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  opts: { align?: 'left' | 'center' | 'right'; color?: string; style?: (g: Glyph, i: number, n: number) => GlyphStyle } = {},
) {
  const gs = glyphs(ctx, f, text);
  const total = measure(ctx, f, text);
  const ox = opts.align === 'center' ? -total / 2 : opts.align === 'right' ? -total : 0;
  const n = gs.length;
  const baseColor = opts.color ?? (ctx.fillStyle as string);
  ctx.save();
  ctx.textAlign = 'left';
  for (let i = 0; i < n; i++) {
    const g = gs[i];
    if (g.ch === ' ') continue;
    const s = opts.style ? opts.style(g, i, n) : {};
    if (s.hide || s.alpha === 0) continue;
    const w = s.weight ?? f.weight ?? 400;
    ctx.font = fontStr({ ...f, weight: w });
    (ctx as any).fontStretch = f.stretch ?? 'normal';
    (ctx as any).letterSpacing = '0px';
    const gx = x + ox + g.x + g.w / 2;
    ctx.globalAlpha = clamp(s.alpha ?? 1);
    ctx.setTransform(ctx.getTransform());
    ctx.save();
    ctx.translate(gx + (s.dx ?? 0), y + (s.dy ?? 0));
    if (s.rot) ctx.rotate(s.rot);
    const sc = s.scale ?? 1;
    ctx.scale(sc * (s.sx ?? 1), sc * (s.sy ?? 1));
    if (s.stroke) {
      ctx.strokeStyle = s.color ?? baseColor;
      ctx.lineWidth = s.stroke;
      ctx.strokeText(g.ch, -g.w / 2, 0);
    } else {
      ctx.fillStyle = s.color ?? baseColor;
      ctx.fillText(g.ch, -g.w / 2, 0);
    }
    ctx.restore();
  }
  ctx.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Karaoke

export interface KWord {
  text: string;
  t0: number;
  t1: number;
}

/** -1 = not yet, 0..1 = being sung (progress), 2 = done */
export function wordState(w: KWord, t: number): number {
  if (t < w.t0) return -1;
  if (t >= w.t1) return 2;
  return (t - w.t0) / Math.max(0.001, w.t1 - w.t0);
}

export interface WordBox {
  word: KWord;
  x: number;
  y: number;
  w: number;
  line: number;
  index: number;
}

/**
 * Lay out timed words into wrapped lines. Returns boxes relative to (0,0) as
 * the top-left of the block and the block size.
 */
export function layoutWords(
  ctx: CanvasRenderingContext2D,
  f: FontSpec,
  words: KWord[],
  maxW: number,
  lineHeight = 1.1,
  align: 'left' | 'center' | 'right' = 'left',
) {
  const space = measure(ctx, f, ' ');
  const boxes: WordBox[] = [];
  let x = 0;
  let line = 0;
  const lineWidths: number[] = [0];
  words.forEach((w, index) => {
    const ww = measure(ctx, f, w.text);
    if (x > 0 && x + ww > maxW) {
      lineWidths[line] = x - space;
      line++;
      x = 0;
      lineWidths[line] = 0;
    }
    boxes.push({ word: w, x, y: line * f.size * lineHeight, w: ww, line, index });
    x += ww + space;
  });
  lineWidths[line] = x - space;
  const width = Math.max(...lineWidths);
  if (align !== 'left') {
    for (const b of boxes) {
      const lw = lineWidths[b.line];
      b.x += align === 'center' ? (width - lw) / 2 : width - lw;
    }
  }
  return { boxes, width, height: (line + 1) * f.size * lineHeight, lines: line + 1 };
}

// ---------------------------------------------------------------------------
// Text on a path

export interface PathSampler {
  length: number;
  at(d: number): { x: number; y: number; a: number };
}

export function polylineSampler(pts: { x: number; y: number }[]): PathSampler {
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const length = cum[cum.length - 1];
  return {
    length,
    at(d: number) {
      d = clamp(d, 0, length);
      let lo = 0;
      let hi = cum.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (cum[m] <= d) lo = m;
        else hi = m;
      }
      const seg = cum[hi] - cum[lo] || 1;
      const f = (d - cum[lo]) / seg;
      const a = pts[lo];
      const b = pts[hi];
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, a: Math.atan2(b.y - a.y, b.x - a.x) };
    },
  };
}

export function drawOnPath(
  ctx: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  path: PathSampler,
  start: number,
  opts: { color?: string; style?: (g: Glyph, i: number, n: number) => GlyphStyle; normalOffset?: number } = {},
) {
  const gs = glyphs(ctx, f, text);
  setFont(ctx, f);
  ctx.save();
  const n = gs.length;
  for (let i = 0; i < n; i++) {
    const g = gs[i];
    if (g.ch === ' ') continue;
    const s = opts.style ? opts.style(g, i, n) : {};
    if (s.hide) continue;
    const p = path.at(start + g.x + g.w / 2);
    ctx.save();
    ctx.globalAlpha = clamp(s.alpha ?? 1);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a + (s.rot ?? 0));
    ctx.translate(s.dx ?? 0, (s.dy ?? 0) + (opts.normalOffset ?? 0));
    const sc = s.scale ?? 1;
    ctx.scale(sc, sc);
    ctx.font = fontStr({ ...f, weight: s.weight ?? f.weight });
    ctx.fillStyle = s.color ?? opts.color ?? '#fff';
    ctx.fillText(g.ch, -g.w / 2, 0);
    ctx.restore();
  }
  ctx.restore();
}
