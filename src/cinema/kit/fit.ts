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
import { hasCJK, i18nFit, solidScript, trackingScale, wrapSolid } from './i18n.ts';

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
    // a language with no word spaces (kit/i18n.ts): break between characters, or at the spaces its translator marked
    if (solidScript() && hasCJK(p)) {
      out.push(...wrapSolid(p, (x) => inkWidth(c, x), maxW));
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
  const whole = i18nFit(text, box, o);
  const s = o.upper ? whole.toUpperCase() : whole;
  const pad = o.padding ?? Math.round(Math.min(box.w, box.h) * 0.04);
  const slant = o.italic ? 0.06 : 0;
  const innerW = box.w - pad * 2;
  const innerH = box.h - pad * 2;
  const lh = o.lineHeight ?? (o.upper ? 1.0 : 1.15);
  // a full-width character reads smaller than a condensed Latin capital is wide, and a label laid out for caps may need it
  const minSize = Math.floor((o.minSize ?? Math.max(8, Math.round(o.maxSize * 0.35))) * (solidScript() && hasCJK(s) ? 0.6 : 1));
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
  // TEXT IN THE MIDDLE OF ITS BOX is centred on its optical band, the face's own cap height down to the last baseline
  // (CSS `text-box: cap alphabetic`), not on the em block: that put caps 0.05-0.1 of their size high in every plate,
  // board and chip (Big Shoulders' caps are 0.8 em, Fraunces' 0.7, and the baseline sat at 0.8 em; No. 18's scoreboard
  // words rode 4-5 px high, 2026-10-30). Descenders hang below the band as in any set title; where the box is too
  // tight for them the block rises just enough to keep its ink inside the padding, so nothing leaves the box.
  // 'top' and 'bottom' keep their edges.
  const mid = valign === 'middle';
  const top = valign === 'top' ? box.y + pad : valign === 'bottom' ? box.y + box.h - pad - best.blockH : box.y + pad + (innerH - best.blockH) / 2;
  let base0 = top + best.size * 0.8;
  // (vertical metrics from the alphabetic baseline, as drawFitted draws: a caller may have left 'middle' set)
  const savedBase = c.textBaseline;
  c.textBaseline = 'alphabetic';
  if (mid) {
    const capH = c.measureText('H').actualBoundingBoxAscent;
    base0 = box.y + pad + (innerH - (capH + (best.lines.length - 1) * best.size * lh)) / 2 + capH;
    let inkTop = Infinity;
    let inkBot = -Infinity;
    best.lines.forEach((l, i) => {
      const m = c.measureText(l);
      inkTop = Math.min(inkTop, base0 + i * best.size * lh - m.actualBoundingBoxAscent);
      inkBot = Math.max(inkBot, base0 + i * best.size * lh + m.actualBoundingBoxDescent);
    });
    const hi = box.y + pad;
    const lo = box.y + box.h - pad;
    if (inkBot > lo) base0 -= Math.min(inkBot - lo, Math.max(0, inkTop - hi));
    else if (inkTop < hi) base0 += Math.min(hi - inkTop, Math.max(0, lo - inkBot));
  }
  const lines: FitLine[] = best.lines.map((text, i) => {
    const w = best.widths[i];
    // centred lines centre their INK: `w` counts trailing tracking and the side bearing, so tracked words sat left of
    // centre by half of that (216 of 252 near-centred words, the user's "To"; docs/progress/mv/sweep8/probe.md)
    const m = align === 'center' ? c.measureText(text) : null;
    const ink = m ? (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? w) : w;
    const x = align === 'left' ? box.x + pad : align === 'right' ? box.x + box.w - pad - w : box.x + box.w / 2 - (ink > 0 ? ink : w) / 2;
    const y = base0 + i * best.size * lh;
    return { text, x, y, w };
  });
  fitQA(c, o, box, pad, lines, mid);
  c.textBaseline = savedBase;
  c.font = saved;
  // (the tracking as it will be drawn: a per-letter layout adds it itself. The letterSpacing setter already scales it in another language)
  return { id: o.id, size: best.size, font: best.font, tracking: best.track * trackingScale(), lines, overflow, box };
}

/**
 * QA (tools/mvqa/textfit.mts --fitted): a page that defines `window.__fitQA = []` gets every middle-set fitted block:
 * its box, its padding, and where its optical band (cap height to the last baseline) and its ink sit, in the canvas's
 * pixels. The check reports how far the band's centre is from the box's (caps) and any ink past the box.
 */
export interface FitQA {
  id: string;
  text: string;
  upper: boolean;
  capMid: boolean;
  box: FitBox;
  pad: number;
  size: number;
  /** the cap band's [top, bottom] and the ink's [top, bottom] */
  band: [number, number];
  ink: [number, number];
}
function fitQA(c: CanvasRenderingContext2D, o: FitOptions, box: FitBox, pad: number, lines: FitLine[], capMid: boolean) {
  const log = (globalThis as { __fitQA?: FitQA[] }).__fitQA;
  if (!log || (o.valign ?? 'middle') !== 'middle' || !lines.length) return;
  const tb = c.textBaseline;
  c.textBaseline = 'alphabetic';
  const cap = c.measureText('H').actualBoundingBoxAscent;
  let it = Infinity;
  let ib = -Infinity;
  for (const l of lines) {
    const m = c.measureText(l.text);
    it = Math.min(it, l.y - m.actualBoundingBoxAscent);
    ib = Math.max(ib, l.y + m.actualBoundingBoxDescent);
  }
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(c.font)?.[1] ?? '0');
  c.textBaseline = tb;
  log.push({ id: o.id, text: lines.map((l) => l.text).join(' / '), upper: !!o.upper, capMid, box, pad, size, band: [lines[0].y - cap, lines[lines.length - 1].y], ink: [it, ib] });
  if (log.length > 20000) log.splice(0, 10000);
}

/** draw a fitted block with the context's current fill (and stroke, if `stroke`) */
export function drawFitted(c: CanvasRenderingContext2D, r: FitResult, stroke = false) {
  const savedAlign = c.textAlign;
  const savedBase = c.textBaseline;
  setFont(c, r.font, r.tracking / trackingScale());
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

/** the first source line outside this kit on the current stack (where a flagged text was drawn), for QA reports */
function caller() {
  const line = new Error().stack?.split('\n').find((l) => /\/src\/|\/assets\//.test(l) && !/kit\/(fit|audit3d|i18n)\.ts/.test(l));
  const m = line?.match(/\/(src\/[^?:)]+)(?:\?[^:)]*)?:(\d+)/);
  return m ? ` [${m[1]}:${m[2]}]` : '';
}

export function reportOverflow(e: Overflow) {
  if (typeof window === 'undefined') return;
  if (!e.need.includes(' [src/')) e = { ...e, need: e.need + caller() };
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
type Frame = { l: number; t: number; r: number; b: number };
type Inked = Frame & { text: string };
const records = new WeakMap<object, { frames: Frame[]; texts: Inked[] }>();
const drawn = (cv: object) => {
  let r = records.get(cv);
  if (!r) records.set(cv, (r = { frames: [], texts: [] }));
  return r;
};
const inside = (a: Frame, b: Frame, tol: number) => a.l >= b.l - tol && a.r <= b.r + tol && a.t >= b.t - tol && a.b <= b.b + tol;
/** text centred inside a drawn frame whose ink crosses the frame's line (beyond a 2 px tolerance) */
function straddle(cv: { width: number; height: number }, f: Frame, tx: Inked, frames: Frame[]) {
  const cx = (tx.l + tx.r) / 2;
  const cy = (tx.t + tx.b) / 2;
  if (cx < f.l || cx > f.r || cy < f.t || cy > f.b) return;
  const tol = 2;
  const over = Math.max(f.l - tx.l, tx.r - f.r, f.t - tx.t, tx.b - f.b);
  if (over <= tol) return;
  // a frame smaller than the text in both directions is a box drawn inside it (a chip), not its border
  if (f.r - f.l < tx.r - tx.l && f.b - f.t < tx.b - tx.t) return;
  // the text fits its own plate, drawn after f and not around it (a banner laid over a card's corner):
  // f's line runs under that plate, not through the words. (A frame drawn after the text, or a
  // plate that encloses f, like a page border round a card, doesn't excuse it.)
  const fi = frames.indexOf(f);
  if (frames.some((g, gi) => gi > fi && inside(tx, g, tol) && !inside(f, g, tol))) return;
  reportOverflow({ id: `canvas ${cv.width}x${cv.height} border`, text: tx.text, need: `ink crosses the drawn border by ${Math.round(over)}px` });
}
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
    // a full-width glyph's ink starts well right of its origin (（), and the box below starts at the ink: measure the ink alone
    if (solidScript() && m.actualBoundingBoxLeft < 0 && maxWidth == null && align !== 'center' && align !== 'right' && align !== 'end') w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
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
    if (!out.length) {
      // inside the canvas: does it cross a border drawn on it (a card's frame, a plate's rule)?
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const rec = drawn(c.canvas);
      const box = { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys), text };
      rec.texts.push(box);
      for (const f of rec.frames) straddle(c.canvas, f, box, rec.frames);
      return;
    }
    // a frame-sized canvas (the HUD/glow overlay): text wholly outside the frame
    // isn't visible (an off-screen callout), so only text STRADDLING the frame
    // edge, visibly clipped, counts
    const frame = cw === Math.round(window.innerWidth * devicePixelRatio) && ch === Math.round(window.innerHeight * devicePixelRatio);
    if (frame && out.length === 4) return;
    const [X, Y] = out[0];
    reportOverflow({ id: `canvas ${cw}x${ch}${frame ? ' (frame)' : ''}`, text, need: `ink box reaches (${Math.round(X)}, ${Math.round(Y)}) outside the canvas` });
  };
  // borders: rectangles stroked on a canvas (strokeRect, or rect/roundRect + stroke) are its frames;
  // text whose centre is inside a frame but whose ink crosses the frame's line is an overflow too
  const toPx = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): Frame | null => {
    const m = c.getTransform();
    if (Math.abs(m.b) > 1e-3 || Math.abs(m.c) > 1e-3) return null; // rotated: skip
    const xa = m.a * x + m.e, xb = m.a * (x + w) + m.e, ya = m.d * y + m.f, yb = m.d * (y + h) + m.f;
    const lw = (c.lineWidth * Math.abs(m.a)) / 2;
    const f = { l: Math.min(xa, xb) + lw, t: Math.min(ya, yb) + lw, r: Math.max(xa, xb) - lw, b: Math.max(ya, yb) - lw };
    // ignore hairline boxes, underlines and the canvas's own edge
    if (f.r - f.l < 24 || f.b - f.t < 12) return null;
    if (f.l <= 2 && f.t <= 2 && f.r >= c.canvas.width - 2 && f.b >= c.canvas.height - 2) return null;
    return f;
  };
  const addFrame = (c: CanvasRenderingContext2D, f: Frame | null) => {
    if (!f || auditPaused > 0) return;
    const rec = drawn(c.canvas);
    rec.frames.push(f);
    for (const tx of rec.texts) straddle(c.canvas, f, tx, rec.frames);
  };
  const pending = new WeakMap<CanvasRenderingContext2D, Frame[]>();
  const strokeRect = proto.strokeRect;
  proto.strokeRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    addFrame(this, toPx(this, x, y, w, h));
    return strokeRect.call(this, x, y, w, h);
  };
  const beginPath = proto.beginPath;
  proto.beginPath = function (this: CanvasRenderingContext2D) {
    pending.delete(this);
    return beginPath.call(this);
  };
  const rect = proto.rect;
  proto.rect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    const f = toPx(this, x, y, w, h);
    if (f) pending.set(this, [...(pending.get(this) ?? []), f]);
    return rect.call(this, x, y, w, h);
  };
  const roundRect = proto.roundRect;
  if (roundRect)
    proto.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r?: number | DOMPointInit | (number | DOMPointInit)[]) {
      const f = toPx(this, x, y, w, h);
      if (f) pending.set(this, [...(pending.get(this) ?? []), f]);
      return roundRect.call(this, x, y, w, h, r);
    };
  const strokePath = proto.stroke;
  proto.stroke = function (this: CanvasRenderingContext2D, ...a: [Path2D?]) {
    if (!a.length) for (const f of pending.get(this) ?? []) addFrame(this, f);
    return (strokePath as (...x: unknown[]) => void).apply(this, a);
  };
  // a full-canvas clear or fill starts a fresh drawing
  for (const k of ['clearRect', 'fillRect'] as const) {
    const orig = proto[k];
    proto[k] = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
      const m = this.getTransform();
      if (Math.abs(w * m.a) >= this.canvas.width - 1 && Math.abs(h * m.d) >= this.canvas.height - 1) records.delete(this.canvas);
      return orig.call(this, x, y, w, h);
    };
  }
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
