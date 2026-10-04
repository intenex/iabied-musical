import * as THREE from 'three';
import { loadFonts } from '../../../../motion/fonts.ts';
import { fitText, fontString, type FitBox, type FitOptions, type FitResult } from '../../../kit/fit.ts';

/**
 * Builder E's canvas toolkit (final + outro): the sign-painter's, the showcard printer's and the bill-poster's hands.
 * Free for E's files only (the fire curtain, the annunciator easel's cards, the pasted bills, the end card).
 *
 *   mkCanvas(w, h) → [canvas, ctx]          mkTexture(canvas, srgb?)
 *   fontsReady()                            await before drawing any text at setup
 *   h2(x, y), vnoise2(x, y), fbm2(x, y, o)  hash / value noise / fbm for canvas texture
 *   rng(seed)                               a seeded random (pure: same seed, same painting)
 *   brushFill(c, path, colour, o)           a flat oil colour laid with a brush: streaks along a direction, a lighter
 *                                           and darker stroke here and there, a soft painted edge
 *   craquelure(c, w, h, o)                  the cracked paint of an old painted cloth (dark cracks, light lips, flakes)
 *   signText(c, text, box, fit, o)          sign-writer's lettering, laid out with kit/fit: a block shade (drop),
 *                                           a keyline outline, the fill, a split highlight on the lit edge
 *   arcText(c, text, cx, cy, r, a0, a1, fit, o)  lettering along an arc (a ribbon, a globe's rim), fitted to the arc's length
 *   decoFrame(c, x, y, w, h, o)             a double keyline with stepped (ziggurat) corners and fan ornaments
 *   inkTexture(c, x, y, w, h, o)            letterpress unevenness: speckle and light patches knocked out of the ink
 *   paperGround(c, w, h, o)                 cream paper: mottling, fibre, a little foxing
 */

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}

export function mkTexture(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
export function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      [
        '900 80px "Big Shoulders Display"',
        '800 80px "Big Shoulders Display"',
        '700 80px "Big Shoulders Display"',
        '400 40px "Fraunces"',
        '600 40px "Fraunces"',
        '800 40px "Fraunces"',
        '900 40px "Fraunces"',
        'italic 400 40px "Fraunces"',
        'italic 600 40px "Fraunces"',
        'italic 800 40px "Fraunces"',
      ].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

// ---------------------------------------------------------------- noise
export const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function vnoise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm2(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise2(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}
/** a seeded random sequence (mulberry32): the same seed always paints the same picture */
export function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** mix two #rrggbb colours (k 0..1) → css rgb() */
export function mix(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * k);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
export function rgba(hex: string, a: number) {
  const p = parseInt(hex.slice(1), 16);
  return `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${a})`;
}

// ---------------------------------------------------------------- paint
export interface BrushOpts {
  /** stroke direction (radians; 0 = horizontal) */
  angle?: number;
  /** the stroke width in px */
  width?: number;
  /** how much the streaks vary the colour (0..1) */
  streak?: number;
  seed?: number;
  /** a soft edge: the fill's own outline brushed a little wider and fainter */
  soft?: number;
}

/**
 * A flat oil colour laid with a brush inside `path`: the base colour, then long streaks a touch lighter and darker
 * along the brush direction (the bristle tracks a sign-painter leaves in flat colour), then a soft painted edge.
 */
export function brushFill(c: CanvasRenderingContext2D, path: Path2D, colour: string, o: BrushOpts = {}) {
  const ang = o.angle ?? 0;
  const bw = o.width ?? 18;
  const st = o.streak ?? 0.08;
  const R = rng(o.seed ?? 7);
  c.save();
  c.clip(path);
  c.fillStyle = colour;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  // streaks: long thin strokes along the brush direction, in a rotated frame
  const W = c.canvas.width, H = c.canvas.height;
  const diag = Math.hypot(W, H);
  c.translate(W / 2, H / 2);
  c.rotate(ang);
  const n = Math.round((diag / bw) * 2.2);
  for (let i = 0; i < n; i++) {
    const y = -diag / 2 + (i / n) * diag + (R() - 0.5) * bw;
    const x0 = -diag / 2 + R() * diag * 0.3;
    const len = diag * (0.25 + R() * 0.6);
    const light = R() < 0.5;
    c.strokeStyle = light ? `rgba(255,248,232,${st * (0.25 + R() * 0.75)})` : `rgba(20,10,4,${st * (0.25 + R() * 0.75)})`;
    c.lineWidth = bw * (0.15 + R() * 0.6);
    c.beginPath();
    c.moveTo(x0, y);
    // a slight wander, as a hand would
    const k = 6;
    for (let j = 1; j <= k; j++) c.lineTo(x0 + (len * j) / k, y + (R() - 0.5) * bw * 0.35);
    c.stroke();
  }
  c.restore();
  if (o.soft) {
    c.save();
    c.strokeStyle = colour;
    c.globalAlpha = 0.35;
    c.lineWidth = o.soft;
    c.stroke(path);
    c.restore();
  }
}

/**
 * The cracked paint of an old painted cloth (craquelure): a network of small polygonal islands of paint, their
 * edges dark hairline cracks with a light lip on one side, denser where the cloth has flexed most (a noise field),
 * some edges unbroken (cracks never close every cell), and a few flakes where the paint has come away to the grey
 * cloth. Built on a jittered grid (each cell split along a random diagonal), so it reads as real crazing rather than
 * stray hairs. `cell` is the islands' size in px; draw it last, over everything painted.
 */
export function craquelure(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  o: { seed?: number; cell?: number; scale?: number; alpha?: number; flakes?: number; ground?: string; cracks?: number } = {},
) {
  const R = rng(o.seed ?? 3);
  const sc = o.scale ?? Math.max(w, h) / 1800;
  const cell = o.cell ?? 34 * sc;
  const a = o.alpha ?? 0.5;
  const nx = Math.ceil(w / cell) + 1, ny = Math.ceil(h / cell) + 1;
  // jittered lattice
  const P: [number, number][] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i + (R() - 0.5) * 0.7) * cell, (j + (R() - 0.5) * 0.7) * cell]);
  const at = (i: number, j: number) => P[j * (nx + 1) + i];
  // where the cloth has flexed: cracks are visible (dense) there, sparse elsewhere
  const field = (x: number, y: number) => fbm2(x / (w * 0.22) + (o.seed ?? 3), y / (h * 0.22), 3);
  const edges: [number, number, number, number][] = [];
  const keep = (x0: number, y0: number, x1: number, y1: number) => {
    const f = field((x0 + x1) / 2, (y0 + y1) / 2);
    if (R() < 0.25 + f * 0.75) edges.push([x0, y0, x1, y1]);
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const p00 = at(i, j), p10 = at(i + 1, j), p01 = at(i, j + 1), p11 = at(i + 1, j + 1);
      keep(p00[0], p00[1], p10[0], p10[1]);
      keep(p00[0], p00[1], p01[0], p01[1]);
      if (R() < 0.45) (R() < 0.5 ? keep(p00[0], p00[1], p11[0], p11[1]) : keep(p10[0], p10[1], p01[0], p01[1]));
    }
  c.save();
  c.lineCap = 'round';
  const lw = 0.9 * sc;
  c.strokeStyle = `rgba(255,246,226,${a * 0.3})`;
  c.lineWidth = lw * 1.1;
  c.beginPath();
  // (the same wander for the lip and the crack: two identically seeded sequences)
  const R2 = rng((o.seed ?? 3) + 1);
  for (const [x0, y0, x1, y1] of edges) {
    const mx = (x0 + x1) / 2 + (R2() - 0.5) * cell * 0.18, my = (y0 + y1) / 2 + (R2() - 0.5) * cell * 0.18;
    c.moveTo(x0 + lw * 0.8, y0 + lw * 0.8);
    c.quadraticCurveTo(mx + lw * 0.8, my + lw * 0.8, x1 + lw * 0.8, y1 + lw * 0.8);
  }
  c.stroke();
  c.strokeStyle = `rgba(28,18,10,${a})`;
  c.lineWidth = lw;
  c.beginPath();
  const R3 = rng((o.seed ?? 3) + 1);
  for (const [x0, y0, x1, y1] of edges) {
    const mx = (x0 + x1) / 2 + (R3() - 0.5) * cell * 0.18, my = (y0 + y1) / 2 + (R3() - 0.5) * cell * 0.18;
    c.moveTo(x0, y0);
    c.quadraticCurveTo(mx, my, x1, y1);
  }
  c.stroke();
  // flakes: a few islands where the paint has lifted to the grey cloth beneath
  const nf = o.flakes ?? Math.round((w * h) / (cell * cell * 300));
  for (let i = 0; i < nf; i++) {
    const x = R() * w, y = R() * h, r = cell * (0.15 + R() * 0.25);
    c.fillStyle = o.ground ?? 'rgba(150,140,124,0.5)';
    c.beginPath();
    const k = 6;
    for (let j = 0; j < k; j++) {
      const an = (j / k) * Math.PI * 2 + R() * 0.4;
      const rr = r * (0.55 + R() * 0.6);
      const px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr * 0.85;
      j ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(30,20,12,0.3)';
    c.lineWidth = lw;
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- lettering
export interface SignOpts {
  fill: string;
  /** the block shade's colour (drawn as a solid extrusion down-right) */
  shade?: string;
  /** the shade's depth as a fraction of the size */
  shadeDepth?: number;
  /** the shade's direction (radians; default down-right) */
  shadeAngle?: number;
  /** the keyline outline (around fill and shade) */
  outline?: string;
  outlineW?: number;
  /** the split highlight on the lit (upper-left) edge of each stroke */
  highlight?: string;
  /** horizontal squeeze/stretch (1 = none) */
  stretch?: number;
}

function setFontTrack(c: CanvasRenderingContext2D, font: string, track: number) {
  c.font = font;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${track}px`;
}

/** sign-writer's lettering: fit `text` into `box` (kit/fit), then paint shade, outline, fill and highlight */
export function signText(c: CanvasRenderingContext2D, text: string, box: FitBox, fit: FitOptions, o: SignOpts): FitResult {
  const r = fitText(c, text, box, fit);
  paintFitted(c, r, o);
  return r;
}

/** paint an already-fitted block with sign-writer's effects */
export function paintFitted(c: CanvasRenderingContext2D, r: FitResult, o: SignOpts) {
  c.save();
  setFontTrack(c, r.font, r.tracking);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const size = r.size;
  const depth = (o.shadeDepth ?? 0.06) * size;
  const sa = o.shadeAngle ?? Math.PI * 0.25;
  const dx = Math.cos(sa), dy = Math.sin(sa);
  for (const l of r.lines) {
    const m = c.measureText(l.text);
    const x = l.x + (m.actualBoundingBoxLeft ?? 0);
    const y = l.y;
    // outline behind everything (fill + shade)
    if (o.outline) {
      c.strokeStyle = o.outline;
      c.lineWidth = (o.outlineW ?? 0.07) * size;
      const steps = Math.max(1, Math.round(depth));
      for (let s = 0; s <= steps; s++) c.strokeText(l.text, x + (dx * depth * s) / steps, y + (dy * depth * s) / steps);
    }
    if (o.shade && depth > 0) {
      c.fillStyle = o.shade;
      const steps = Math.max(1, Math.round(depth));
      for (let s = steps; s >= 1; s--) c.fillText(l.text, x + (dx * depth * s) / steps, y + (dy * depth * s) / steps);
    }
    c.fillStyle = o.fill;
    c.fillText(l.text, x, y);
    if (o.highlight) {
      // a thin light line on the upper-left of every stroke: the fill, clipped by itself shifted down-right
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = o.highlight;
      c.fillText(l.text, x, y);
      c.fillStyle = o.fill;
      c.fillText(l.text, x + size * 0.022, y + size * 0.022);
      c.restore();
    }
  }
  c.restore();
}

/**
 * Lettering along an arc (centre cx, cy; radius r; from angle a0 to a1, radians, 0 = right, clockwise in canvas
 * space). The size is fitted with kit/fit to a straight box as long as the arc and as tall as `band`, so the text
 * never overruns its ribbon. `inside` flips the letters to read from inside the circle (a bottom arc).
 */
export function arcText(
  c: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  band: number,
  fit: Omit<FitOptions, 'maxLines' | 'noWrap'>,
  o: SignOpts & { inside?: boolean },
) {
  const len = Math.abs(a1 - a0) * r;
  const [, mc] = mkCanvas(8, 8);
  const fr = fitText(mc, text, { x: 0, y: 0, w: len, h: band }, { ...fit, maxLines: 1, noWrap: true });
  const s = fr.lines[0]?.text ?? '';
  c.save();
  setFontTrack(c, fr.font, fr.tracking);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // per-glyph advance
  const widths = [...s].map((ch) => c.measureText(ch).width + fr.tracking);
  const total = widths.reduce((p, q) => p + q, 0);
  const mid = (a0 + a1) / 2;
  const dir = o.inside ? -1 : 1;
  let acc = -total / 2;
  const depth = (o.shadeDepth ?? 0.05) * fr.size;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const wch = widths[i];
    const a = mid + (dir * (acc + wch / 2)) / r;
    acc += wch;
    if (ch === ' ') continue;
    c.save();
    c.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    c.rotate(a + (o.inside ? -Math.PI / 2 : Math.PI / 2));
    if (o.outline) {
      c.strokeStyle = o.outline;
      c.lineWidth = (o.outlineW ?? 0.07) * fr.size;
      c.lineJoin = 'round';
      c.strokeText(ch, depth * 0.7, depth * 0.7);
      c.strokeText(ch, 0, 0);
    }
    if (o.shade) {
      c.fillStyle = o.shade;
      const steps = Math.max(1, Math.round(depth));
      for (let k = steps; k >= 1; k--) c.fillText(ch, (depth * 0.7 * k) / steps, (depth * 0.7 * k) / steps);
    }
    c.fillStyle = o.fill;
    c.fillText(ch, 0, 0);
    c.restore();
  }
  c.restore();
  return fr;
}

// ---------------------------------------------------------------- frames and grounds
/**
 * An art-deco keyline: two rules with stepped (ziggurat) corners, and a small fan ornament at each corner and the
 * middle of the top and bottom. Line widths in px; `gap` between the two rules.
 */
export function decoFrame(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { colour: string; outer?: number; inner?: number; gap?: number; step?: number; fans?: boolean } = { colour: '#000' },
) {
  const st = o.step ?? Math.min(w, h) * 0.05;
  const g = o.gap ?? Math.min(w, h) * 0.018;
  const stepped = (inset: number, s: number) => {
    const X0 = x + inset, Y0 = y + inset, X1 = x + w - inset, Y1 = y + h - inset;
    const p = new Path2D();
    p.moveTo(X0 + s, Y0);
    p.lineTo(X1 - s, Y0);
    p.lineTo(X1 - s, Y0 + s * 0.5);
    p.lineTo(X1 - s * 0.5, Y0 + s * 0.5);
    p.lineTo(X1 - s * 0.5, Y0 + s);
    p.lineTo(X1, Y0 + s);
    p.lineTo(X1, Y1 - s);
    p.lineTo(X1 - s * 0.5, Y1 - s);
    p.lineTo(X1 - s * 0.5, Y1 - s * 0.5);
    p.lineTo(X1 - s, Y1 - s * 0.5);
    p.lineTo(X1 - s, Y1);
    p.lineTo(X0 + s, Y1);
    p.lineTo(X0 + s, Y1 - s * 0.5);
    p.lineTo(X0 + s * 0.5, Y1 - s * 0.5);
    p.lineTo(X0 + s * 0.5, Y1 - s);
    p.lineTo(X0, Y1 - s);
    p.lineTo(X0, Y0 + s);
    p.lineTo(X0 + s * 0.5, Y0 + s);
    p.lineTo(X0 + s * 0.5, Y0 + s * 0.5);
    p.lineTo(X0 + s, Y0 + s * 0.5);
    p.closePath();
    return p;
  };
  c.save();
  c.strokeStyle = o.colour;
  c.lineJoin = 'miter';
  c.lineWidth = o.outer ?? Math.max(2, Math.min(w, h) * 0.008);
  c.stroke(stepped(0, st));
  c.lineWidth = o.inner ?? Math.max(1, Math.min(w, h) * 0.003);
  c.stroke(stepped(g, st));
  if (o.fans !== false) {
    const fan = (fx: number, fy: number, a: number, r: number) => {
      c.save();
      c.translate(fx, fy);
      c.rotate(a);
      c.fillStyle = o.colour;
      const k = 5;
      for (let i = 0; i < k; i++) {
        const a0 = -Math.PI / 2 - 0.62 + (i / (k - 1)) * 1.24;
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, r, a0 - 0.07, a0 + 0.07);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    const r = st * 0.9;
    const i = g + st * 0.15;
    fan(x + w / 2, y + i + r * 1.05, 0, r);
    fan(x + w / 2, y + h - i - r * 1.05, Math.PI, r);
    fan(x + i + st * 0.9, y + i + st * 0.9, -Math.PI / 4, r * 0.7);
    fan(x + w - i - st * 0.9, y + i + st * 0.9, Math.PI / 4, r * 0.7);
    fan(x + i + st * 0.9, y + h - i - st * 0.9, (-Math.PI * 3) / 4, r * 0.7);
    fan(x + w - i - st * 0.9, y + h - i - st * 0.9, (Math.PI * 3) / 4, r * 0.7);
  }
  c.restore();
}

/**
 * cream paper: a base colour, low-frequency mottling (painted at 1/8 size and scaled up, so it's cheap), a fine grain
 * (a 256 px noise tile), fibre flecks and a little foxing near the edges
 */
export function paperGround(c: CanvasRenderingContext2D, w: number, h: number, o: { base: string; seed?: number; fox?: number; fibre?: number } = { base: '#E9E1CC' }) {
  c.fillStyle = o.base;
  c.fillRect(0, 0, w, h);
  const sd = (o.seed ?? 1) * 17.3;
  // mottling
  const sw = Math.max(8, Math.round(w / 8)), sh = Math.max(8, Math.round(h / 8));
  const [mc, mx] = mkCanvas(sw, sh);
  const img = mx.createImageData(sw, sh);
  const fs = 20 / Math.max(sw, sh);
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const n = fbm2(x * fs + sd, y * fs - sd, 4) - 0.5;
      const edge = Math.min(x, y, sw - 1 - x, sh - 1 - y) / Math.max(1, Math.min(sw, sh) * 0.08);
      const fox = (o.fox ?? 0.06) * Math.max(0, 1 - edge) * (0.6 + n);
      const i = (y * sw + x) * 4;
      const dark = Math.max(0, -n) * 0.18 + fox;
      const light = Math.max(0, n) * 0.14;
      // encode: dark as brownish multiply-ish overlay, light as white
      img.data[i] = light > dark ? 255 : 90;
      img.data[i + 1] = light > dark ? 252 : 64;
      img.data[i + 2] = light > dark ? 240 : 30;
      img.data[i + 3] = Math.round(255 * Math.min(0.5, Math.max(light, dark)));
    }
  mx.putImageData(img, 0, 0);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(mc, 0, 0, w, h);
  // fine grain: a noise tile
  const T = 256;
  const [tc, tx] = mkCanvas(T, T);
  const ti = tx.createImageData(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const v = h2(x + sd, y - sd);
      const i = (y * T + x) * 4;
      const lightPix = v > 0.5;
      ti.data[i] = lightPix ? 255 : 60;
      ti.data[i + 1] = lightPix ? 250 : 45;
      ti.data[i + 2] = lightPix ? 236 : 25;
      ti.data[i + 3] = Math.round(255 * Math.abs(v - 0.5) * 2 * (o.fibre ?? 0.07));
    }
  tx.putImageData(ti, 0, 0);
  c.fillStyle = c.createPattern(tc, 'repeat')!;
  c.fillRect(0, 0, w, h);
  c.restore();
  // a few fibres
  const R = rng(o.seed ?? 1);
  c.save();
  for (let i = 0; i < (w * h) / 6000; i++) {
    const x = R() * w, y = R() * h, a = R() * Math.PI, l = 3 + R() * 9;
    c.strokeStyle = R() < 0.5 ? 'rgba(90,70,40,0.10)' : 'rgba(255,255,255,0.16)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (R() - 0.5) * 3, y + Math.sin(a) * l * 0.5 + (R() - 0.5) * 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.restore();
}

/**
 * Letterpress unevenness inside a rectangle of already-printed ink: tiny specks and soft patches where the ink
 * didn't take, knocked out toward the paper colour (destination-out at low alpha), and a grain to the solids.
 */
export function inkTexture(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: { seed?: number; amount?: number } = {}) {
  const R = rng(o.seed ?? 5);
  const a = o.amount ?? 1;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < (w * h) / 900 * a; i++) {
    const px = x + R() * w, py = y + R() * h;
    c.fillStyle = `rgba(0,0,0,${0.15 + R() * 0.5})`;
    c.fillRect(px, py, 1 + R() * 2.2, 1 + R() * 2.2);
  }
  for (let i = 0; i < 18 * a; i++) {
    const px = x + R() * w, py = y + R() * h, r = 10 + R() * Math.min(w, h) * 0.08;
    const g = c.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(0,0,0,${0.08 + R() * 0.14})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(px - r, py - r, r * 2, r * 2);
  }
  c.restore();
}

/** a font string for direct drawing (no fitting): for ornaments only, never for words */
export const font = (family: string, weight: number, size: number, italic = false) => fontString({ family, weight, italic }, size);
