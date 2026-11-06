import * as THREE from 'three';
import { loadFonts } from '../../motion/fonts.ts';

/**
 * How much of the light printed paper gives back (sweep 8). Under the lamp and the stage's key white paper sat far over white, in the
 * tone curve's shoulder, and its black print came up to tan with it (1.3:1 in the text audit). Down here the paper still reads white
 * and the print black. Every printed sheet in the film takes it as its material's `color`: `paperTone()`.
 */
export const PAPER_LIGHT = 0.72;
export const paperTone = (k = 1) => new THREE.Color(PAPER_LIGHT * k, PAPER_LIGHT * k, PAPER_LIGHT * k);

/**
 * Canvas art for No. 07's shared heroes (owner: builder A; used by
 * hc-office.ts, hc-letter.ts, hc-stamp.ts). Everything here is drawn once at
 * setup into canvases and turned into textures: laid paper with deckle
 * edges, letterpress type with uneven ink, damask wallpaper, floorboards,
 * engraved hatching helpers for vignettes. Deterministic (hash, never
 * Math.random), so every render draws the same art.
 *
 * Builders may import the helpers (engrave*, inkText, hatchRect) to draw
 * their own vignettes in the same hand.
 */

export const hash2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  // software canvases: the art reads pixels back (getImageData), and GPU canvases under memory pressure
  // were seen returning another canvas's pixels (garbled glyphs on a card)
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}

export function texture(cv: HTMLCanvasElement, srgb = true, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
/** wait for the faces the canvas art draws with (once, before building any hc hero) */
export function artReady(): Promise<void> {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      [
        '900 100px "Big Shoulders Display"',
        '800 100px "Big Shoulders Display"',
        '700 100px "Big Shoulders Display"',
        '600 100px "Fraunces"',
        '400 100px "Fraunces"',
        'italic 400 100px "Fraunces"',
        'italic 600 100px "Fraunces"',
        '500 40px "Martian Mono"',
      ].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

/** a value-noise field (0..1) on a w×h grid of cell size `cell` (px), deterministic */
export function noiseAt(x: number, y: number, cell: number, seed = 0) {
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** the default laid paper (a shade under HC.paper so it holds its tooth in the lamp's hot spot) */
export const PAPER_BASE = '#E6DAC1';

/**
 * Cream laid paper: warm base, faint chain lines and laid lines, fibre flecks,
 * a slight mottle. Draws into c over (0,0,w,h).
 */
export function laidPaper(c: CanvasRenderingContext2D, w: number, h: number, o: { base?: string; seed?: number; laid?: boolean; mottle?: number } = {}) {
  const seed = o.seed ?? 1;
  c.fillStyle = o.base ?? PAPER_BASE;
  c.fillRect(0, 0, w, h);
  // mottle: big soft blotches (drawn small, scaled up smooth)
  const m = o.mottle ?? 1;
  const sw = Math.max(8, Math.ceil(w / 8));
  const sh = Math.max(8, Math.ceil(h / 8));
  const [mc, mx] = canvas(sw, sh);
  const img = mx.createImageData(sw, sh);
  const d = img.data;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const n = noiseAt(x, y, 11, seed) * 0.65 + noiseAt(x, y, 3, seed + 3) * 0.35;
      const k = (n - 0.5) * 2;
      const i = (y * sw + x) * 4;
      if (k > 0) {
        d[i] = 255;
        d[i + 1] = 250;
        d[i + 2] = 235;
      } else {
        d[i] = 90;
        d[i + 1] = 70;
        d[i + 2] = 40;
      }
      d[i + 3] = Math.round(Math.abs(k) * 255 * 0.035 * m);
    }
  }
  mx.putImageData(img, 0, 0);
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(mc, 0, 0, w, h);
  c.restore();
  if (o.laid !== false) {
    // laid lines (fine, horizontal) and chain lines (vertical, every ~25 mm)
    c.save();
    c.globalAlpha = 0.05;
    c.strokeStyle = '#8A7A5C';
    c.lineWidth = Math.max(1, w / 1400);
    for (let y = 0; y < h; y += Math.max(3, w / 260)) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y + (hash2(y, 1, seed) - 0.5) * 2);
      c.stroke();
    }
    c.globalAlpha = 0.07;
    c.lineWidth = Math.max(1.5, w / 700);
    for (let x = w * 0.07; x < w; x += w / 8.4) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + (hash2(x, 2, seed) - 0.5) * 4, h);
      c.stroke();
    }
    c.restore();
  }
  // fibre flecks
  c.save();
  for (let i = 0; i < (w * h) / 9000; i++) {
    const x = hash2(i, 11, seed) * w;
    const y = hash2(i, 13, seed) * h;
    const a = hash2(i, 17, seed) * Math.PI;
    const l = (2 + hash2(i, 19, seed) * 9) * (w / 1400);
    c.globalAlpha = 0.08 + hash2(i, 23, seed) * 0.12;
    c.strokeStyle = hash2(i, 29, seed) > 0.7 ? '#6E5A3C' : '#B8A47E';
    c.lineWidth = Math.max(0.8, w / 2400);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.restore();
}

/**
 * Deckle edge alpha: white inside, ragged soft-torn edge (ragged by
 * `depth` px). Returns a canvas (alpha in the red channel too) the same size.
 */
export function deckleMask(w: number, h: number, depth: number, seed = 1, sides = { t: true, r: true, b: true, l: true }): HTMLCanvasElement {
  const [cv, c] = canvas(w, h);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const band = Math.ceil(depth * 1.3);
  const edge = (dist: number, along: number, on: boolean, s: number) => {
    if (!on || dist > band) return 1;
    const rag = depth * (0.35 + 0.5 * noiseAt(along, 0, depth * 2.2, s) + 0.25 * noiseAt(along, 0, depth * 0.5, s + 9));
    return Math.min(1, Math.max(0, (dist - rag) / (depth * 0.35)));
  };
  for (let y = 0; y < h; y++) {
    const nearY = y <= band || y >= h - 1 - band;
    for (let x = 0; x < w; x++) {
      if (!nearY && x > band && x < w - 1 - band) {
        x = w - 2 - band;
        continue;
      }
      const a = Math.min(edge(y, x, sides.t, seed), edge(h - 1 - y, x, sides.b, seed + 1), edge(x, y, sides.l, seed + 2), edge(w - 1 - x, y, sides.r, seed + 3));
      const v = Math.round(a * 255);
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
}

/** the font string for canvas text */
export function font(family: 'display' | 'serif' | 'serifItalic' | 'mono', weight: number, px: number) {
  if (family === 'display') return `${weight} ${px}px "Big Shoulders Display"`;
  if (family === 'serif') return `${weight} ${px}px "Fraunces"`;
  if (family === 'serifItalic') return `italic ${weight} ${px}px "Fraunces"`;
  return `${weight} ${px}px "Martian Mono"`;
}

/**
 * Text set like letterpress: drawn in ink, then broken up a little (uneven
 * inking: lighter patches, a darker squeeze at the edges, pinholes), so it
 * reads as pressed type, not a vector fill. Draws onto c. Returns the width.
 */
export function inkText(
  c: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  o: { font: string; color?: string; align?: CanvasTextAlign; track?: number; seed?: number; uneven?: number; maxW?: number },
): number {
  c.save();
  c.font = o.font;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'alphabetic';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${o.track ?? 0}px`;
  let w = c.measureText(str).width;
  let sx = 1;
  if (o.maxW && w > o.maxW) {
    sx = o.maxW / w;
    w = o.maxW;
  }
  // draw the ink into an offscreen layer, then knock out an uneven-ink mask
  const m = /(\d+)px/.exec(o.font);
  const px = m ? Number(m[1]) : 40;
  const pad = Math.ceil(px * 0.5);
  const lw = Math.ceil(w + pad * 2);
  const lh = Math.ceil(px * 1.6);
  const [lay, lc] = canvas(lw, lh);
  lc.font = o.font;
  lc.textBaseline = 'alphabetic';
  (lc as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${o.track ?? 0}px`;
  lc.fillStyle = o.color ?? '#16120E';
  lc.save();
  lc.translate(pad, px * 1.15);
  lc.scale(sx, 1);
  lc.fillText(str, 0, 0);
  lc.restore();
  const un = o.uneven ?? 1;
  if (un > 0) {
    const seed = o.seed ?? 3;
    const img = lc.getImageData(0, 0, lw, lh);
    const d = img.data;
    for (let yy = 0; yy < lh; yy++) {
      for (let xx = 0; xx < lw; xx++) {
        const i = (yy * lw + xx) * 4 + 3;
        if (d[i] === 0) continue;
        const n = noiseAt(xx, yy, px * 0.35, seed) * 0.7 + noiseAt(xx, yy, px * 0.08, seed + 5) * 0.3;
        // light patches where the forme kissed the paper lightly; pinholes
        let k = 1 - un * 0.38 * Math.max(0, (n - 0.45) / 0.55);
        if (hash2(xx, yy, seed) > 1 - 0.012 * un) k *= 0.25;
        d[i] = Math.round(d[i] * k);
      }
    }
    lc.putImageData(img, 0, 0);
  }
  const ax = o.align === 'center' ? w / 2 : o.align === 'right' ? w : 0;
  c.drawImage(lay, x - ax - pad, y - px * 1.15);
  c.restore();
  return w;
}

/** measure text in a font (with tracking) */
export function measure(c: CanvasRenderingContext2D, str: string, f: string, track = 0) {
  c.save();
  c.font = f;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${track}px`;
  const w = c.measureText(str).width;
  c.restore();
  return w;
}

/**
 * Engraving hatch: parallel lines clipped to the current path, spacing
 * `gap` px, at angle `ang`, line width varying with `tone` (0 light .. 1 dark).
 * Call after building a path with c.beginPath() ...; it clips to it.
 */
export function hatch(c: CanvasRenderingContext2D, box: [number, number, number, number], ang: number, gap: number, tone: number | ((x: number, y: number) => number), color = '#16120E') {
  const [x0, y0, x1, y1] = box;
  c.save();
  c.clip();
  c.strokeStyle = color;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + gap;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let s = -R; s <= R; s += gap) {
    // a line across the box, broken into short segments so the width can follow the tone
    const N = 24;
    for (let k = 0; k < N; k++) {
      const u0 = -R + (2 * R * k) / N;
      const u1 = -R + (2 * R * (k + 1)) / N;
      const ax = cx + ca * u0 - sa * s;
      const ay = cy + sa * u0 + ca * s;
      const bx = cx + ca * u1 - sa * s;
      const by = cy + sa * u1 + ca * s;
      const tv = typeof tone === 'number' ? tone : tone((ax + bx) / 2, (ay + by) / 2);
      if (tv <= 0.02) continue;
      c.lineWidth = Math.max(0.4, gap * 0.85 * Math.min(1, tv));
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.stroke();
    }
  }
  c.restore();
}

/** a box of engraved hatching with a ruled frame (a quick vignette backdrop) */
export function hatchRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ang = -0.6, gap = 6, tone = 0.35, color = '#16120E') {
  c.beginPath();
  c.rect(x, y, w, h);
  hatch(c, [x, y, x + w, y + h], ang, gap, tone, color);
  c.save();
  c.strokeStyle = color;
  c.lineWidth = Math.max(1, gap * 0.4);
  c.strokeRect(x, y, w, h);
  c.restore();
}

/** a printer's fleuron (a small leaf ornament) centred at x, y, size s */
export function fleuron(c: CanvasRenderingContext2D, x: number, y: number, s: number, color = '#16120E', rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -s * 0.5);
  c.bezierCurveTo(s * 0.45, -s * 0.35, s * 0.5, s * 0.15, 0, s * 0.5);
  c.bezierCurveTo(-s * 0.5, s * 0.15, -s * 0.45, -s * 0.35, 0, -s * 0.5);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.ellipse(0, s * 0.05, s * 0.09, s * 0.26, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = color;
  c.lineWidth = s * 0.06;
  c.beginPath();
  c.moveTo(-s * 0.95, 0);
  c.quadraticCurveTo(-s * 0.7, -s * 0.25, -s * 0.48, 0);
  c.moveTo(s * 0.95, 0);
  c.quadraticCurveTo(s * 0.7, -s * 0.25, s * 0.48, 0);
  c.stroke();
  c.restore();
}

/** a Victorian double rule border with corner ornaments, inset `m` px */
export function ruleBorder(c: CanvasRenderingContext2D, w: number, h: number, m: number, color = '#16120E', s = 1) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 4 * s;
  c.strokeRect(m, m, w - 2 * m, h - 2 * m);
  c.lineWidth = 1.4 * s;
  const g = 11 * s;
  c.strokeRect(m + g, m + g, w - 2 * (m + g), h - 2 * (m + g));
  // corner ornaments
  for (const [cx, cy, r] of [
    [m + g / 2, m + g / 2, 0],
    [w - m - g / 2, m + g / 2, Math.PI / 2],
    [w - m - g / 2, h - m - g / 2, Math.PI],
    [m + g / 2, h - m - g / 2, -Math.PI / 2],
  ] as const) {
    c.save();
    c.translate(cx, cy);
    c.rotate(r);
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, 7 * s, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#EFE6D2';
    c.beginPath();
    c.arc(0, 0, 3 * s, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

/** a height map for letterpress deboss: blur the ink layer (alpha) into a soft dent */
export function blurAlpha(src: HTMLCanvasElement, px: number): HTMLCanvasElement {
  const [cv, c] = canvas(src.width, src.height);
  c.filter = `blur(${px}px)`;
  c.drawImage(src, 0, 0);
  c.filter = 'none';
  return cv;
}
