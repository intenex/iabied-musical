/**
 * FIT: lay text into a box so it never overflows a card, plate, label or sign.
 *
 * Use this for EVERY piece of text drawn into a bounded shape (a canvas
 * texture for a card face, a placard, a tag, a stamp, a HUD chip). Text that
 * runs off a card edge was the most common polish bug across Nos. 01–08
 * (docs/progress/02-and-yet-r2.md, item 2). fitText() wraps words into lines
 * and shrinks the size until the block fits the box, inside its padding; if it
 * still can't fit at minSize, it reports an OVERFLOW (console.warn, and the
 * window.__fitOverflows registry the QA script reads) instead of failing
 * silently.
 *
 *   import { fitText, drawFitted } from '../../kit/fit.ts';
 *   const r = fitText(c, 'BRAINS: NONE', { x: 40, y: 300, w: 432, h: 160 }, {
 *     id: 'andyet/pre/bacteria-card', family: 'Big Shoulders Display', weight: 800,
 *     maxSize: 120, minSize: 36, upper: true, align: 'center', maxLines: 2,
 *   });
 *   c.fillStyle = INK; drawFitted(c, r);              // or loop r.lines yourself
 *
 * Box and sizes are in canvas pixels. `padding` (default 4% of the smaller box
 * side) is kept clear on every side. Italic fonts get an extra slant margin.
 * Measurement uses the real glyph bounds (actualBoundingBox*), so wide or
 * overhanging letters (W, M, italics, quotes) are accounted for.
 *
 * QA: `npx tsx render/qa-fit.ts --video <id>` steps through the whole film and
 * fails if any text overflowed. Every builder runs it before sign-off
 * (docs/08-quality-bar.md checklist).
 */

export interface FitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FitOptions {
  /** a stable name for QA reports, e.g. 'andyet/pre/tiger-card' */
  id: string;
  family: string;
  weight?: number | string;
  italic?: boolean;
  /** largest size to try (px) */
  maxSize: number;
  /** smallest acceptable size (px); below this the text is reported as an overflow */
  minSize?: number;
  /** line height as a multiple of size (default 1.0 for caps, 1.15 otherwise) */
  lineHeight?: number;
  /** letter spacing as a fraction of size (default 0) */
  tracking?: number;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  /** most lines allowed (default: as many as fit) */
  maxLines?: number;
  upper?: boolean;
  /** clear margin inside the box (px); default 4% of the smaller side */
  padding?: number;
  /** never break inside these phrases: words joined by a non-breaking space stay together; '\n' forces a break */
  noWrap?: boolean;
}

export interface FitLine {
  text: string;
  /** left x of the line's ink box (already aligned) */
  x: number;
  /** baseline y */
  y: number;
  w: number;
}

export interface FitResult {
  id: string;
  size: number;
  font: string;
  tracking: number;
  lines: FitLine[];
  /** true if the text could not fit at minSize (it is still laid out at minSize) */
  overflow: boolean;
  box: FitBox;
}

interface Overflow {
  id: string;
  text: string;
  need: string;
}

declare global {
  interface Window {
    __fitOverflows?: Overflow[];
  }
}

export function fontString(o: Pick<FitOptions, 'family' | 'weight' | 'italic'>, size: number) {
  return `${o.italic ? 'italic ' : ''}${o.weight ?? 400} ${size}px "${o.family}"`;
}

function setFont(c: CanvasRenderingContext2D, font: string, track: number) {
  c.font = font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${track}px`;
}

/** ink width of a string (real glyph bounds, so overhangs count) */
function inkWidth(c: CanvasRenderingContext2D, s: string) {
  const m = c.measureText(s);
  const ink = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? m.width);
  return Math.max(m.width, ink);
}

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number, noWrap: boolean): string[] {
  const paras = text.split('\n');
  const out: string[] = [];
  for (const p of paras) {
    if (noWrap) {
      out.push(p);
      continue;
    }
    const words = p.split(/ +/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (!line || inkWidth(c, next) <= maxW) line = next;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

/** lay `text` into `box`; never draws. Use drawFitted() or the returned lines. */
export function fitText(c: CanvasRenderingContext2D, text: string, box: FitBox, o: FitOptions): FitResult {
  const s = o.upper ? text.toUpperCase() : text;
  const pad = o.padding ?? Math.round(Math.min(box.w, box.h) * 0.04);
  const slant = o.italic ? 0.06 : 0;
  const innerW = box.w - pad * 2;
  const innerH = box.h - pad * 2;
  const lh = o.lineHeight ?? (o.upper ? 1.0 : 1.15);
  const minSize = o.minSize ?? Math.max(8, Math.round(o.maxSize * 0.35));
  const saved = c.font;

  const tryAt = (size: number) => {
    const track = (o.tracking ?? 0) * size;
    const font = fontString(o, size);
    setFont(c, font, track);
    const avail = innerW - slant * size;
    const lines = wrap(c, s, avail, !!o.noWrap);
    const widths = lines.map((l) => inkWidth(c, l));
    const fitsW = widths.every((w) => w <= avail + 0.5);
    const fitsLines = o.maxLines == null || lines.length <= o.maxLines;
    const blockH = size * (1 + (lines.length - 1) * lh);
    const fitsH = blockH <= innerH + 0.5;
    return { size, font, track, lines, widths, ok: fitsW && fitsLines && fitsH, blockH, avail };
  };

  // largest size that fits (binary search on whole pixels)
  let lo = minSize;
  let hi = Math.max(minSize, Math.floor(o.maxSize));
  let best = tryAt(lo);
  if (!best.ok) {
    best = tryAt(minSize);
  } else {
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const r = tryAt(mid);
      if (r.ok) {
        lo = mid;
        best = r;
      } else hi = mid - 1;
    }
    best = tryAt(lo);
  }
  setFont(c, best.font, best.track);

  const overflow = !best.ok;
  if (overflow) {
    const need = `${best.lines.length} line(s), widest ${Math.round(Math.max(...best.widths))}px of ${Math.round(best.avail)}px, height ${Math.round(best.blockH)}px of ${Math.round(innerH)}px at ${best.size}px`;
    reportOverflow({ id: o.id, text: s, need });
  }

  const align = o.align ?? 'center';
  const valign = o.valign ?? 'middle';
  const top =
    valign === 'top' ? box.y + pad : valign === 'bottom' ? box.y + box.h - pad - best.blockH : box.y + pad + (innerH - best.blockH) / 2;
  const lines: FitLine[] = best.lines.map((text, i) => {
    const w = best.widths[i];
    const x = align === 'left' ? box.x + pad : align === 'right' ? box.x + box.w - pad - w : box.x + box.w / 2 - w / 2;
    // baseline: cap-height-ish (0.8 of size) below the line's top
    const y = top + best.size * 0.8 + i * best.size * lh;
    return { text, x, y, w };
  });
  c.font = saved;
  return { id: o.id, size: best.size, font: best.font, tracking: best.track, lines, overflow, box };
}

/** draw a fitted block with the context's current fill (and stroke, if `stroke`) */
export function drawFitted(c: CanvasRenderingContext2D, r: FitResult, stroke = false) {
  const savedAlign = c.textAlign;
  const savedBase = c.textBaseline;
  setFont(c, r.font, r.tracking);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  for (const l of r.lines) {
    // measureText's left bearing: draw so the INK starts at l.x
    const m = c.measureText(l.text);
    const x = l.x + (m.actualBoundingBoxLeft ?? 0);
    if (stroke) c.strokeText(l.text, x, l.y);
    c.fillText(l.text, x, l.y);
  }
  c.textAlign = savedAlign;
  c.textBaseline = savedBase;
}

/** one call: fit and draw */
export function fillFitted(c: CanvasRenderingContext2D, text: string, box: FitBox, o: FitOptions, stroke = false) {
  const r = fitText(c, text, box, o);
  drawFitted(c, r, stroke);
  return r;
}

function reportOverflow(e: Overflow) {
  if (typeof window === 'undefined') return;
  const list = (window.__fitOverflows ??= []);
  if (list.some((x) => x.id === e.id && x.text === e.text)) return;
  list.push(e);
  console.warn(`[fit] OVERFLOW ${e.id}: "${e.text}" needs ${e.need}`);
}

/** for QA tools: the overflows reported so far in this page */
export function fitOverflows(): Overflow[] {
  return typeof window === 'undefined' ? [] : (window.__fitOverflows ?? []);
}

/**
 * TEXT AUDIT (QA only; the studio turns it on with ?qafit=1, which
 * render/qa-fit.ts passes). Wraps fillText/strokeText on every 2D canvas so
 * ANY text whose ink runs past its canvas edge is reported as an overflow,
 * even text drawn without fitText() (older films). A card face is a canvas
 * texture, so text clipped by the card's edge is caught here. Ids are
 * `canvas WxH` plus the text; find the text in the film's copy.ts.
 */
let auditPaused = 0;
/**
 * Run `fn` with the text audit paused: for drawing whose text is MEANT to move
 * past the frame edge (the read-along's words rising out as they leave).
 */
export function withoutTextAudit<T>(fn: () => T): T {
  auditPaused++;
  try {
    return fn();
  } finally {
    auditPaused--;
  }
}

export function installTextAudit() {
  if (typeof window === 'undefined' || (window as unknown as { __textAudit?: boolean }).__textAudit) return;
  (window as unknown as { __textAudit?: boolean }).__textAudit = true;
  const proto = CanvasRenderingContext2D.prototype;
  const check = (c: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) => {
    if (auditPaused > 0) return;
    const cw = c.canvas.width;
    const ch = c.canvas.height;
    // skip tiny canvases and the browser-default 300x150 (font-loading probes)
    if (!text || !text.trim() || cw < 64 || ch < 64 || (cw === 300 && ch === 150)) return;
    const m = c.measureText(text);
    let w = Math.max(m.width, (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? m.width));
    if (maxWidth != null && w > maxWidth) w = maxWidth;
    const align = c.textAlign;
    const left = align === 'center' ? x - w / 2 : align === 'right' || align === 'end' ? x - w : x - (m.actualBoundingBoxLeft ?? 0);
    const asc = m.actualBoundingBoxAscent ?? m.fontBoundingBoxAscent ?? 0;
    const desc = m.actualBoundingBoxDescent ?? m.fontBoundingBoxDescent ?? 0;
    const base = c.textBaseline;
    const top = base === 'top' || base === 'hanging' ? y : base === 'middle' ? y - (asc + desc) / 2 : y - asc;
    const corners = [
      [left, top],
      [left + w, top],
      [left, top + asc + desc],
      [left + w, top + asc + desc],
    ];
    const t = c.getTransform();
    const tol = 2;
    const pts = corners.map(([px, py]) => [t.a * px + t.c * py + t.e, t.b * px + t.d * py + t.f]);
    const out = pts.filter(([X, Y]) => X < -tol || Y < -tol || X > cw + tol || Y > ch + tol);
    if (!out.length) return;
    // a frame-sized canvas (the HUD/glow overlay): text wholly outside the frame
    // isn't visible (an off-screen callout), so only text STRADDLING the frame
    // edge, visibly clipped, counts
    const frame = cw === Math.round(window.innerWidth * devicePixelRatio) && ch === Math.round(window.innerHeight * devicePixelRatio);
    if (frame && out.length === 4) return;
    const [X, Y] = out[0];
    reportOverflow({ id: `canvas ${cw}x${ch}${frame ? ' (frame)' : ''}`, text, need: `ink box reaches (${Math.round(X)}, ${Math.round(Y)}) outside the canvas` });
  };
  const fill = proto.fillText;
  const stroke = proto.strokeText;
  proto.fillText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
    check(this, text, x, y, maxWidth);
    return maxWidth == null ? fill.call(this, text, x, y) : fill.call(this, text, x, y, maxWidth);
  };
  proto.strokeText = function (this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
    check(this, text, x, y, maxWidth);
    return maxWidth == null ? stroke.call(this, text, x, y) : stroke.call(this, text, x, y, maxWidth);
  };
}

/**
 * The largest size (≤ maxSize) at which ONE line fits `maxW` (real ink width,
 * tracking included). Leaves c.font set to it. Reports an overflow if even
 * minSize is too wide. For single-line labels drawn by the caller.
 */
export function fitWidth(
  c: CanvasRenderingContext2D,
  s: string,
  maxW: number,
  o: { id: string; family: string; weight?: number | string; italic?: boolean; maxSize: number; minSize?: number; tracking?: number },
): number {
  const minSize = o.minSize ?? Math.max(8, Math.round(o.maxSize * 0.35));
  let size = Math.floor(o.maxSize);
  for (; size > minSize; size--) {
    setFont(c, fontString(o, size), (o.tracking ?? 0) * size);
    if (inkWidth(c, s) <= maxW) break;
  }
  setFont(c, fontString(o, size), (o.tracking ?? 0) * size);
  if (inkWidth(c, s) > maxW + 0.5) reportOverflow({ id: o.id, text: s, need: `${Math.round(inkWidth(c, s))}px of ${Math.round(maxW)}px at ${size}px` });
  return size;
}

/**
 * A KEY ......... VALUE row: the largest size (≤ maxSize) at which `left` and
 * `right` both fit between x0 and x1 with at least `gap` px between them.
 * Leaves c.font set. Draw `left` left-aligned at x0 and `right` right-aligned
 * at x1 yourself.
 */
export function fitPair(
  c: CanvasRenderingContext2D,
  left: string,
  right: string,
  x0: number,
  x1: number,
  o: { id: string; family: string; weight?: number | string; maxSize: number; minSize?: number; gap?: number; tracking?: number },
): number {
  const gap = o.gap ?? 40;
  const minSize = o.minSize ?? Math.max(8, Math.round(o.maxSize * 0.35));
  let size = Math.floor(o.maxSize);
  const need = () => inkWidth(c, left) + (right ? inkWidth(c, right) + gap : 0);
  for (; size > minSize; size--) {
    setFont(c, fontString(o, size), (o.tracking ?? 0) * size);
    if (need() <= x1 - x0) break;
  }
  setFont(c, fontString(o, size), (o.tracking ?? 0) * size);
  if (need() > x1 - x0 + 0.5) reportOverflow({ id: o.id, text: `${left} | ${right}`, need: `${Math.round(need())}px of ${Math.round(x1 - x0)}px at ${size}px` });
  return size;
}
