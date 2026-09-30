import { C, rgba } from '../palette.ts';
import { clamp, ease, hash, lerp, seg, spring } from '../math.ts';
import { fontStr, glyphs, measure, setFont, type FontSpec } from '../type.ts';
import type { Stage } from '../stage.ts';

// Kinetic typography: the lyrics are the hero. Every function is a pure
// function of time. Letters fly in from 3D depth with motion trails, decode
// from noise, draw their own outlines, become windows onto other imagery,
// extrude, tile into walls, and glitch.

export type Align = 'left' | 'center' | 'right';

function alignX(total: number, align: Align = 'center') {
  return align === 'center' ? -total / 2 : align === 'right' ? -total : 0;
}

// ---------------------------------------------------------------------------
// 3D fly-in per letter

export interface FlyOpts {
  align?: Align;
  color?: string;
  /** seconds between letters */
  stagger?: number;
  /** seconds per letter flight */
  dur?: number;
  /** where letters come from */
  from?: 'camera' | 'depth' | 'below' | 'above' | 'scatter' | 'left' | 'right';
  /** exit start time (absolute), optional */
  t1?: number;
  exitDur?: number;
  exitTo?: 'camera' | 'depth' | 'scatter' | 'up';
  /** motion trail copies */
  trails?: number;
  weightFrom?: number;
  weightTo?: number;
  spin?: number;
  seed?: number;
  alpha?: number;
  stroke?: number;
  /** per-letter color override */
  letterColor?: (i: number, p: number) => string | undefined;
  /** scale multiplier over time (e.g. slow push) */
  drift?: number;
}

function letterPose(p: number, i: number, o: FlyOpts, n: number) {
  // p: 0 (start) .. 1 (landed)
  const seed = o.seed ?? 11;
  const r1 = hash(seed, i, 1) - 0.5;
  const r2 = hash(seed, i, 2) - 0.5;
  const r3 = hash(seed, i, 3) - 0.5;
  const q = 1 - p;
  const e = q * q * q;
  let dx = 0,
    dy = 0,
    z = 0,
    rot = 0;
  switch (o.from ?? 'camera') {
    case 'camera':
      z = -0.85 * e; // toward the viewer -> huge
      dx = r1 * 300 * e;
      dy = r2 * 200 * e;
      rot = r3 * 1.2 * e;
      break;
    case 'depth':
      z = 6 * e;
      dx = r1 * 80 * e;
      dy = r2 * 60 * e;
      rot = r3 * 0.6 * e;
      break;
    case 'below':
      dy = 220 * e;
      rot = r3 * 0.5 * e;
      z = 0.6 * e;
      break;
    case 'above':
      dy = -220 * e;
      rot = r3 * 0.5 * e;
      z = 0.6 * e;
      break;
    case 'left':
      dx = -600 * e;
      z = 0.3 * e;
      break;
    case 'right':
      dx = 600 * e;
      z = 0.3 * e;
      break;
    case 'scatter':
      dx = r1 * 1400 * e;
      dy = r2 * 900 * e;
      z = r3 * 3 * e;
      rot = r3 * 4 * e;
      break;
  }
  rot += (o.spin ?? 0) * e * (i % 2 ? 1 : -1);
  void n;
  return { dx, dy, z, rot };
}

/**
 * Letters fly in from 3D. `t0` is when the first letter starts. Returns the
 * run width. Draws on ctx `c`.
 */
export function flyText(c: CanvasRenderingContext2D, f: FontSpec, text: string, x: number, y: number, t: number, t0: number, o: FlyOpts = {}) {
  const gs = glyphs(c, f, text);
  const total = measure(c, f, text);
  const ox = alignX(total, o.align);
  const n = gs.length;
  const st = o.stagger ?? 0.025;
  const dur = o.dur ?? 0.55;
  const trails = o.trails ?? 4;
  const focal = 1;
  const baseA = o.alpha ?? 1;
  c.save();
  c.textAlign = 'left';
  for (let i = 0; i < n; i++) {
    const g = gs[i];
    if (g.ch === ' ') continue;
    const ti = t0 + i * st;
    if (t < ti) continue;
    // exit
    let exitP = 0;
    if (o.t1 !== undefined) exitP = clamp((t - (o.t1 + i * st * 0.5)) / (o.exitDur ?? 0.4));
    if (exitP >= 1) continue;
    for (let k = trails; k >= 0; k--) {
      const tk = t - k * 0.012;
      const p = clamp((tk - ti) / dur);
      if (p <= 0) continue;
      const pe = ease.outCubic(p);
      const pose = letterPose(pe, i, o, n);
      let { dx, dy, z, rot } = pose;
      if (exitP > 0) {
        const xe = ease.inCubic(exitP);
        const r = hash(o.seed ?? 11, i, 7) - 0.5;
        switch (o.exitTo ?? 'depth') {
          case 'camera':
            z += -0.9 * xe;
            dx += r * 200 * xe;
            break;
          case 'depth':
            z += 5 * xe;
            break;
          case 'scatter':
            dx += r * 1600 * xe;
            dy += (hash(o.seed ?? 11, i, 8) - 0.5) * 1000 * xe;
            rot += r * 5 * xe;
            break;
          case 'up':
            dy -= 300 * xe;
            break;
        }
      }
      const sc = focal / Math.max(0.08, focal + z);
      const a = baseA * clamp(p * 2.5) * (1 - exitP) * (k === 0 ? 1 : 0.22 * (1 - k / (trails + 1)));
      if (a < 0.01) continue;
      const w = lerp(o.weightFrom ?? f.weight ?? 400, o.weightTo ?? f.weight ?? 400, ease.outCubic(p));
      c.font = fontStr({ ...f, weight: w });
      (c as any).letterSpacing = '0px';
      const gx = x + ox + g.x + g.w / 2;
      c.save();
      c.globalAlpha = a;
      c.translate(lerp(gx, (gx - x) * sc + x, 1) + dx, y + dy);
      c.rotate(rot);
      c.scale(sc, sc);
      const col = o.letterColor?.(i, p) ?? o.color ?? '#fff';
      if (o.stroke) {
        c.strokeStyle = col;
        c.lineWidth = o.stroke / sc;
        c.strokeText(g.ch, -g.w / 2, 0);
      } else {
        c.fillStyle = col;
        c.fillText(g.ch, -g.w / 2, 0);
      }
      c.restore();
    }
  }
  c.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Scramble / decode

const GLYPHS = '!<>-_\\/[]{}—=+*^?#%&$@01234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** text resolves left to right from random glyphs; p 0..1 */
export function scramble(text: string, p: number, t: number, seed = 1, charset = GLYPHS) {
  const n = text.length;
  const resolved = Math.floor(clamp(p) * (n + 4)) - 4;
  let s = '';
  for (let i = 0; i < n; i++) {
    const ch = text[i];
    if (ch === ' ' || i < resolved) s += ch;
    else if (i < resolved + 6) s += charset[Math.floor(hash(seed, i, Math.floor(t * 30)) * charset.length)];
    else s += p > 0 ? charset[Math.floor(hash(seed + 9, i, Math.floor(t * 20)) * charset.length)] : ' ';
  }
  return s;
}

// ---------------------------------------------------------------------------
// Outline draw-on (animated dash offset on glyph contours)

export function drawOnText(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  p: number,
  o: { align?: Align; color?: string; width?: number; fill?: number; fillColor?: string; dashLen?: number } = {},
) {
  if (p <= 0) return;
  setFont(c, f);
  const total = measure(c, f, text);
  c.save();
  c.textAlign = 'left';
  const L = o.dashLen ?? f.size * 6;
  c.setLineDash([L, L]);
  c.lineDashOffset = L * (1 - clamp(p));
  c.strokeStyle = o.color ?? '#fff';
  c.lineWidth = o.width ?? Math.max(1, f.size * 0.012);
  c.strokeText(text, x + alignX(total, o.align), y);
  c.setLineDash([]);
  if (o.fill && o.fill > 0) {
    c.globalAlpha *= clamp(o.fill);
    c.fillStyle = o.fillColor ?? o.color ?? '#fff';
    c.fillText(text, x + alignX(total, o.align), y);
  }
  c.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Text as a window onto other imagery (mask)

const scratch = new WeakMap<Stage, Map<string, HTMLCanvasElement>>();
export function scratchCanvas(s: Stage, key: string) {
  let m = scratch.get(s);
  if (!m) scratch.set(s, (m = new Map()));
  let cv = m.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    m.set(key, cv);
  }
  if (cv.width !== s.pxW || cv.height !== s.pxH) {
    cv.width = s.pxW;
    cv.height = s.pxH;
  }
  return cv;
}

/**
 * Draw `fill` (in design units) clipped to the text shape, onto `target`.
 * Uses a stage-sized scratch canvas.
 */
export function maskedText(
  s: Stage,
  target: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  fill: (c: CanvasRenderingContext2D) => void,
  o: { align?: Align; key?: string; composite?: GlobalCompositeOperation; alpha?: number } = {},
) {
  const cv = scratchCanvas(s, o.key ?? 'mask');
  const c = cv.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, cv.width, cv.height);
  // match the target's current transform so the mask lands where expected
  c.setTransform(target.getTransform());
  fill(c);
  c.globalCompositeOperation = 'destination-in';
  setFont(c, f);
  c.textAlign = 'left';
  c.fillStyle = '#fff';
  c.fillText(text, x + alignX(measure(c, f, text), o.align), y);
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.globalAlpha = o.alpha ?? 1;
  if (o.composite) target.globalCompositeOperation = o.composite;
  target.drawImage(cv, 0, 0);
  target.restore();
}

// ---------------------------------------------------------------------------
// Extruded 3D text (stacked copies)

export function extrudeText(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  o: { depth?: number; dx?: number; dy?: number; front?: string; side?: string; sideAlpha?: number; align?: Align; outlineFront?: boolean; lineWidth?: number },
) {
  setFont(c, f);
  const total = measure(c, f, text);
  const ax = x + alignX(total, o.align);
  const depth = o.depth ?? 24;
  const dx = o.dx ?? 1;
  const dy = o.dy ?? 1;
  c.save();
  c.textAlign = 'left';
  for (let k = depth; k > 0; k--) {
    c.globalAlpha = (o.sideAlpha ?? 0.9) * (0.35 + 0.65 * (1 - k / depth));
    c.fillStyle = o.side ?? '#222';
    c.fillText(text, ax + dx * k, y + dy * k);
  }
  c.globalAlpha = 1;
  if (o.outlineFront) {
    c.strokeStyle = o.front ?? '#fff';
    c.lineWidth = o.lineWidth ?? 2;
    c.strokeText(text, ax, y);
  } else {
    c.fillStyle = o.front ?? '#fff';
    c.fillText(text, ax, y);
  }
  c.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Type wall: rows of repeated text scrolling in alternating directions

export function typeWall(
  c: CanvasRenderingContext2D,
  t: number,
  o: {
    x: number;
    y: number;
    w: number;
    h: number;
    text: string;
    f: FontSpec;
    speed?: number;
    color?: string;
    alt?: string;
    lineHeight?: number;
    highlight?: (row: number, col: number) => string | undefined;
    outlineRows?: (row: number) => boolean;
    skew?: number;
  },
) {
  const f = o.f;
  setFont(c, f);
  const unit = measure(c, f, o.text + '  ');
  const lh = f.size * (o.lineHeight ?? 0.92);
  const rows = Math.ceil(o.h / lh) + 1;
  c.save();
  c.beginPath();
  c.rect(o.x, o.y, o.w, o.h);
  c.clip();
  if (o.skew) c.transform(1, 0, o.skew, 1, -o.skew * (o.y + o.h / 2), 0);
  c.textAlign = 'left';
  for (let r = 0; r < rows; r++) {
    const dir = r % 2 ? 1 : -1;
    const off = ((t * (o.speed ?? 120) * dir) % unit + unit) % unit;
    const yy = o.y + r * lh + f.size * 0.82;
    const outl = o.outlineRows?.(r);
    let col = 0;
    for (let xx = o.x - unit + off - unit; xx < o.x + o.w + unit; xx += unit) {
      const hc = o.highlight?.(r, col);
      if (outl && !hc) {
        c.strokeStyle = o.alt ?? o.color ?? '#fff';
        c.lineWidth = Math.max(1, f.size * 0.01);
        c.strokeText(o.text, xx, yy);
      } else {
        c.fillStyle = hc ?? (r % 2 ? o.alt ?? o.color ?? '#fff' : o.color ?? '#fff');
        c.fillText(o.text, xx, yy);
      }
      col++;
    }
  }
  c.restore();
}

// ---------------------------------------------------------------------------
// Glitch text: RGB split + slice displacement

export function glitchText(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  t: number,
  amt: number,
  o: { align?: Align; color?: string; seed?: number } = {},
) {
  setFont(c, f);
  const total = measure(c, f, text);
  const ax = x + alignX(total, o.align);
  const seed = o.seed ?? 3;
  const frame = Math.floor(t * 24);
  c.save();
  c.textAlign = 'left';
  if (amt > 0) {
    const off = amt * f.size * 0.06;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,40,40,0.8)';
    c.fillText(text, ax - off * (0.5 + hash(seed, frame)), y);
    c.fillStyle = 'rgba(40,200,255,0.8)';
    c.fillText(text, ax + off * (0.5 + hash(seed, frame, 2)), y);
    c.globalCompositeOperation = 'source-over';
  }
  // slices
  const slices = 7;
  const top = y - f.size * 0.85;
  const hgt = f.size * 1.05;
  for (let i = 0; i < slices; i++) {
    const sy = top + (hgt * i) / slices;
    const sh = hgt / slices + 1;
    const d = amt > 0 && hash(seed, i, frame) < amt * 0.6 ? (hash(seed, i, frame + 1) - 0.5) * f.size * 0.5 * amt : 0;
    c.save();
    c.beginPath();
    c.rect(ax - 20 + d, sy, total + 40, sh);
    c.clip();
    c.fillStyle = o.color ?? '#fff';
    c.fillText(text, ax + d, y);
    c.restore();
  }
  c.restore();
  return total;
}

// ---------------------------------------------------------------------------
// Slam: a word hits with overshoot scale + optional skew

export function slam(
  c: CanvasRenderingContext2D,
  f: FontSpec,
  text: string,
  x: number,
  y: number,
  t: number,
  t0: number,
  o: { align?: Align; color?: string; from?: number; dur?: number; t1?: number; stroke?: number; skew?: number } = {},
) {
  const age = t - t0;
  if (age < 0) return 0;
  if (o.t1 !== undefined && t > o.t1 + 0.15) return 0;
  const out = o.t1 !== undefined ? seg(t, o.t1, o.t1 + 0.15) : 0;
  const sp = spring(age, 3.2, 0.42);
  const sc = lerp(o.from ?? 2.2, 1, sp);
  setFont(c, f);
  const total = measure(c, f, text);
  c.save();
  c.globalAlpha *= clamp(age * 12) * (1 - out);
  c.translate(x, y);
  if (o.skew) c.transform(1, 0, o.skew * (1 - sp), 1, 0, 0);
  c.scale(sc, sc);
  c.textAlign = 'left';
  if (o.stroke) {
    c.strokeStyle = o.color ?? '#fff';
    c.lineWidth = o.stroke / sc;
    c.strokeText(text, alignX(total, o.align), 0);
  } else {
    c.fillStyle = o.color ?? '#fff';
    c.fillText(text, alignX(total, o.align), 0);
  }
  c.restore();
  return total;
}

/** karaoke color sweep across letters: lit up to fraction p */
export function sweepColor(i: number, n: number, p: number, lit: string, hot: string, ghost: string) {
  const k = p * n;
  if (i < k - 1) return lit;
  if (i < k) return hot;
  return ghost;
}

export { C, rgba };

/** a bold geometric math mark (+, −, ×) that springs in */
export function mark(
  c: CanvasRenderingContext2D,
  kind: '+' | '−' | '×',
  x: number,
  y: number,
  size: number,
  t: number,
  t0: number,
  o: { color?: string; width?: number; t1?: number; spin?: number } = {},
) {
  const age = t - t0;
  if (age < 0) return;
  if (o.t1 !== undefined && t > o.t1 + 0.15) return;
  const out = o.t1 !== undefined ? seg(t, o.t1, o.t1 + 0.15) : 0;
  const sp = spring(age, 2.6, 0.45);
  c.save();
  c.globalAlpha *= clamp(age * 10) * (1 - out);
  c.translate(x, y);
  c.rotate((kind === '×' ? Math.PI / 4 : 0) + (1 - sp) * (o.spin ?? 1.2));
  c.scale(lerp(2.2, 1, sp), lerp(2.2, 1, sp));
  c.strokeStyle = o.color ?? '#fff';
  c.lineWidth = o.width ?? size * 0.14;
  c.lineCap = 'butt';
  const h = size / 2;
  c.beginPath();
  c.moveTo(-h, 0);
  c.lineTo(h, 0);
  if (kind !== '−') {
    c.moveTo(0, -h);
    c.lineTo(0, h);
  }
  c.stroke();
  c.restore();
}
