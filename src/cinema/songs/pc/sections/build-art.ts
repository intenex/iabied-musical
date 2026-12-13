import * as THREE from 'three';
import { fitText, drawFitted, withoutTextAudit, type FitOptions } from '../../../kit/fit.ts';
import { PC } from '../palette.ts';
import { drawChartPaper } from '../../../heroes/pc-room.ts';
import { SHARED, BUILD } from '../copy.ts';

/**
 * BUILD's 2D art (builder D): every canvas the build draws, as pure functions
 * of what the caller passes (frames render in parallel; nothing is kept
 * between frames except caches built at setup).
 *
 *   await buildFonts()                       the faces these canvases use (once, in setup)
 *   mkCanvas(w, h) · canvasTex(cv)           a canvas and its texture
 *   paperBase(w, h, o)                       aged paper: fibre, mottling, foxing, yellowing (SETUP, cached)
 *   SheetArt                                 the shift's test sheet on the clipboard (S1, S3): base at setup,
 *                                            then draw(c, { strikes 0..3, stamp 0..1 }) per frame
 *   PlateArt                                 the operating manual's plate (S11): two-colour offset print,
 *                                            draw(c, { pedal 0..1, needle 0..1.2 }) per frame
 *   chartDraw(c, W, H, o)                    the strip-chart paper and its ink (S7): o.value(tPaper), o.now
 *   placard(text, o)                         a museum-model tag (cream card, black rule, condensed type) → canvas
 *   engravedPlate(text, o)                   a Bakelite label plate with white engraved letters → canvas
 *   digitStrip()                             ten digits round a counter wheel → canvas (u = digit/10)
 *   dialFace(o)                              the rod clock's enamel face → canvas
 *
 * Words come from copy.ts (BUILD, SHARED.night); this file only draws.
 */

// ---------------------------------------------------------------- canvas basics
export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
export function canvasTex(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
/** the faces the build's canvases draw with */
export function buildFonts() {
  fontsP ??= (async () => {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('700 64px "Big Shoulders Display"'),
      document.fonts.load('900 64px "Big Shoulders Display"'),
      document.fonts.load('500 64px "Big Shoulders Display"'),
      document.fonts.load('300 64px "Martian Mono"'),
      document.fonts.load('500 64px "Martian Mono"'),
      document.fonts.load('600 64px "Inter Tight"'),
      document.fonts.load('800 64px "Inter Tight"'),
    ]);
  })();
  return fontsP;
}

export const FACE = {
  /** condensed engineering sans: engraved labels, stencils, printed forms */
  label: 'Big Shoulders Display',
  /** the typewriter */
  type: 'Martian Mono',
  sans: 'Inter Tight',
};

// ---------------------------------------------------------------- noise
export const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
const fbm2 = (x: number, y: number, s = 0) => vnoise2(x, y, s) * 0.55 + vnoise2(x * 2.1, y * 2.1, s + 3) * 0.28 + vnoise2(x * 4.3, y * 4.3, s + 7) * 0.17;

const hexRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// ---------------------------------------------------------------- paper
const paperCache = new Map<string, HTMLCanvasElement>();
/**
 * Aged paper at w × h px: the base colour, low mottling, fibres, a few foxing
 * spots, darker towards the edges, optional thumb wear at the bottom right.
 */
export function paperBase(w: number, h: number, o: { tone?: string; age?: number; seed?: number; thumb?: boolean } = {}) {
  const key = `${w}x${h}:${o.tone}:${o.age}:${o.seed}:${o.thumb}`;
  const hit = paperCache.get(key);
  if (hit) return hit;
  const [cv, c] = mkCanvas(w, h);
  const [r0, g0, b0] = hexRgb(o.tone ?? PC.manual);
  const age = o.age ?? 0.5;
  const seed = o.seed ?? 1;
  const img = c.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const mott = fbm2(u * 9, v * 9 * (h / w), seed) - 0.5;
      const fib = (vnoise2(x * 0.9, y * 0.06, seed + 11) - 0.5) * 0.6 + (vnoise2(x * 0.05, y * 0.8, seed + 13) - 0.5) * 0.4;
      const grain = h2(x, y, seed) - 0.5;
      const ex = Math.min(u, 1 - u), ey = Math.min(v, 1 - v);
      const edge = Math.max(0, 1 - Math.min(ex, ey) * 14);
      let k = 1 + mott * 0.07 * (0.6 + age) + fib * 0.035 + grain * 0.03 - edge * edge * 0.12 * age;
      // foxing: a few warm brown spots
      const fx = vnoise2(u * 26, v * 26 * (h / w), seed + 29);
      const fox = Math.max(0, fx - 0.86) * 5 * age;
      const i = (y * w + x) * 4;
      d[i] = Math.min(255, r0 * k - fox * 30);
      d[i + 1] = Math.min(255, g0 * k - fox * 52 - edge * 10 * age);
      d[i + 2] = Math.min(255, b0 * k - fox * 70 - edge * 26 * age);
      d[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  if (o.thumb) {
    // thumb wear: a soft grey smudge near the bottom right corner, where the page is turned
    const g = c.createRadialGradient(w * 0.93, h * 0.95, 0, w * 0.93, h * 0.95, w * 0.16);
    g.addColorStop(0, 'rgba(70,58,40,0.16)');
    g.addColorStop(1, 'rgba(70,58,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  paperCache.set(key, cv);
  return cv;
}

// ---------------------------------------------------------------- ink helpers
/** typewriter text: per-letter baseline jitter, ink density and a little fill-in (Martian Mono) */
export function typeLine(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, o: { ink?: string; seed?: number; maxW?: number } = {}) {
  const seed = o.seed ?? 3;
  c.save();
  c.font = `500 ${size}px "${FACE.type}"`;
  c.textBaseline = 'alphabetic';
  let adv = c.measureText('M').width;
  // A wide (CJK, full-width) glyph steps by its own measured advance (about 1 em), not the Latin 'M' pitch (0.75 em),
  // or neighbouring kanji overlap. A Latin string never takes this path, so English is unchanged.
  if (WIDE_GLYPH.test(text)) return typeWide(c, text, x, y, size, seed, o);
  if (o.maxW && adv * text.length > o.maxW) {
    const s = o.maxW / (adv * text.length);
    c.font = `500 ${size * s}px "${FACE.type}"`;
    adv = c.measureText('M').width;
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') continue;
    const j = h2(i, seed, 1);
    c.globalAlpha = 0.72 + 0.28 * h2(i, seed, 2);
    c.fillStyle = o.ink ?? '#1A1714';
    c.fillText(ch, x + i * adv + (j - 0.5) * size * 0.04, y + (h2(i, seed, 3) - 0.5) * size * 0.07);
  }
  c.restore();
  return adv * text.length;
}

/** a character outside Latin-1: typed at its own advance by `typeWide` */
const WIDE_GLYPH = /[^\x00-\xff]/;

/** `typeLine` for a line holding wide glyphs (ja / zh-Hans): each glyph steps by its measured width (a Latin glyph
 *  still by the 'M' pitch, a space between two wide glyphs by nothing); `maxW` fits the summed width. Called with the font set and the context saved. */
function typeWide(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, seed: number, o: { ink?: string; maxW?: number }) {
  const step = () => {
    const adv = c.measureText('M').width;
    const cs = [...text];
    // a space between two wide glyphs is the translator's invisible phrase break: it types as nothing
    return cs.map((ch, i) => (WIDE_GLYPH.test(ch) ? c.measureText(ch).width : ch === ' ' && WIDE_GLYPH.test(cs[i - 1] ?? '') && WIDE_GLYPH.test(cs[i + 1] ?? '') ? 0 : adv));
  };
  let steps = step();
  let total = steps.reduce((a, b) => a + b, 0);
  if (o.maxW && total > o.maxW) {
    c.font = `500 ${size * (o.maxW / total)}px "${FACE.type}"`;
    steps = step();
    total = steps.reduce((a, b) => a + b, 0);
  }
  let px = x;
  [...text].forEach((ch, i) => {
    if (ch !== ' ') {
      const j = h2(i, seed, 1);
      c.globalAlpha = 0.72 + 0.28 * h2(i, seed, 2);
      c.fillStyle = o.ink ?? '#1A1714';
      c.fillText(ch, px + (j - 0.5) * size * 0.04, y + (h2(i, seed, 3) - 0.5) * size * 0.07);
    }
    px += steps[i];
  });
  c.restore();
  return total;
}

/** a ballpoint stroke from a to b drawn up to `u` (0..1), with a wobble and uneven pressure */
export function penStroke(c: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, u: number, o: { ink?: string; width?: number; seed?: number } = {}) {
  if (u <= 0) return;
  const seed = o.seed ?? 5;
  const n = 40;
  const m = Math.max(1, Math.round(n * Math.min(1, u)));
  c.save();
  c.strokeStyle = o.ink ?? '#22337A';
  c.lineCap = 'round';
  const L = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / L, ny = (bx - ax) / L;
  let px = ax, py = ay;
  for (let i = 1; i <= m; i++) {
    const s = (i / n) * Math.min(1, u) * (n / m) * (m / n);
    const k = i / n;
    const wob = (vnoise2(k * 6, seed, 4) - 0.5) * (o.width ?? 4) * 2.2 + Math.sin(k * Math.PI) * (h2(seed, 1) - 0.5) * L * 0.02;
    const x = ax + (bx - ax) * k + nx * wob;
    const y = ay + (by - ay) * k + ny * wob;
    c.globalAlpha = 0.75 + 0.25 * vnoise2(k * 9, seed, 6);
    c.lineWidth = (o.width ?? 4) * (0.75 + 0.5 * vnoise2(k * 7, seed, 8));
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(x, y);
    c.stroke();
    px = x;
    py = y;
    void s;
  }
  c.restore();
}

/**
 * A rubber stamp: a double-ruled box with condensed caps, inked unevenly (voids
 * where the rubber didn't take, heavier at one edge), at (cx, cy), w × h,
 * rotated rot. `k` 0..1 = how far it has landed (scale settles from 1.25, ink
 * shows on contact).
 */
export function rubberStamp(c: CanvasRenderingContext2D, text: string, cx: number, cy: number, w: number, h: number, rot: number, k: number, o: { ink?: string; seed?: number; id: string }) {
  if (k <= 0) return;
  const seed = o.seed ?? 9;
  const [sc, cs] = mkCanvas(w + 40, h + 40);
  cs.translate(20, 20);
  cs.strokeStyle = cs.fillStyle = o.ink ?? PC.manualRed;
  cs.lineWidth = Math.max(3, h * 0.06);
  cs.strokeRect(cs.lineWidth / 2, cs.lineWidth / 2, w - cs.lineWidth, h - cs.lineWidth);
  const inset = h * 0.13;
  cs.lineWidth = Math.max(1.5, h * 0.025);
  cs.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  const r = fitText(cs, text, { x: inset, y: inset, w: w - inset * 2, h: h - inset * 2 }, { id: o.id, family: FACE.label, weight: 900, maxSize: h * 0.7, minSize: 10, upper: true, align: 'center', maxLines: 1, tracking: 0.04, padding: h * 0.08 });
  drawFitted(cs, r);
  // voids: knock out speckles and a dry streak
  cs.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 520; i++) {
    const x = h2(i, seed, 1) * w, y = h2(i, seed, 2) * h;
    const s = 0.6 + h2(i, seed, 3) * 2.6;
    cs.globalAlpha = 0.5 + 0.5 * h2(i, seed, 4);
    cs.beginPath();
    cs.arc(x, y, s, 0, Math.PI * 2);
    cs.fill();
  }
  const g = cs.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  cs.globalAlpha = 1;
  cs.fillStyle = g;
  cs.fillRect(-20, -20, w + 40, h + 40);
  const land = Math.min(1, k * 1.6);
  const scale = 1 + (1 - land) * 0.25;
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.scale(scale, scale);
  c.globalAlpha = 0.9 * Math.min(1, k * 3);
  c.globalCompositeOperation = 'multiply';
  c.drawImage(sc, -w / 2 - 20, -h / 2 - 20);
  c.restore();
}

/** a fitted line of print */
export function print(c: CanvasRenderingContext2D, text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<FitOptions> & { id: string; ink?: string }) {
  const r = fitText(c, text, box, { family: FACE.label, weight: 700, maxSize: box.h, minSize: 8, upper: true, maxLines: 1, padding: 0, ...o });
  c.fillStyle = o.ink ?? PC.manualInk;
  drawFitted(c, r);
  return r;
}

// ---------------------------------------------------------------- S1 / S3: the test sheet
/** the test sheet's layout (px on a 1240 × 1754 sheet, A4) */
export const SHEET = {
  W: 1240,
  H: 1754,
  /** the attempts table: row tops and height, the result column's x */
  rowY: [760, 868, 976, 1084],
  rowH: 108,
  colX: 300,
  /** the stamp on row 4 */
  stamp: { x: 800, y: 1210, w: 420, h: 88, rot: -0.03 },
};

export class SheetArt {
  readonly base: HTMLCanvasElement;
  constructor() {
    const { W, H } = SHEET;
    const [cv, c] = mkCanvas(W, H);
    this.base = cv;
    c.drawImage(paperBase(W, H, { tone: '#F1EBDB', age: 0.35, seed: 4 }), 0, 0);
    const ink = '#22303C'; // the form is printed in a blue-black
    const M = 96;
    // header strip
    c.fillStyle = ink;
    c.fillRect(M, 90, W - M * 2, 70);
    print(c, BUILD.sheet.form, { x: M + 24, y: 104, w: W - M * 2 - 48, h: 42 }, { id: 'pc/build/sheet-form', ink: '#F1EBDB', weight: 700, tracking: 0.12 });
    // title (pre-printed), the typed line under it
    print(c, SHARED.night.test, { x: M, y: 210, w: W - M * 2, h: 210 }, { id: 'pc/build/sheet-title', weight: 900, tracking: 0.02, ink });
    c.fillStyle = ink;
    c.fillRect(M, 440, W - M * 2, 5);
    typeLine(c, BUILD.sheet.what, M + 6, 520, 34, { seed: 11, maxW: W - M * 2 - 12 });
    // date box
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.strokeRect(M, 570, W - M * 2, 100);
    print(c, BUILD.sheet.dateLabel, { x: M + 18, y: 582, w: 200, h: 26 }, { id: 'pc/build/sheet-datel', ink, tracking: 0.1 });
    typeLine(c, SHARED.room.date, M + 24, 650, 40, { seed: 17 });
    // attempts table
    const { rowY, rowH, colX } = SHEET;
    print(c, BUILD.sheet.attemptsLabel, { x: M, y: rowY[0] - 50, w: 400, h: 34 }, { id: 'pc/build/sheet-attl', ink, tracking: 0.1 });
    c.lineWidth = 3;
    c.strokeRect(M, rowY[0], W - M * 2, rowH * 4);
    c.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(M, rowY[i]);
      c.lineTo(W - M, rowY[i]);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(colX, rowY[0]);
    c.lineTo(colX, rowY[0] + rowH * 4);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      print(c, String(i + 1), { x: M, y: rowY[i] + 22, w: colX - M, h: rowH - 44 }, { id: `pc/build/sheet-n${i}`, ink, weight: 900, align: 'center' });
    }
    BUILD.sheet.attempts.forEach((s, i) => typeLine(c, s, colX + 40, rowY[i] + rowH * 0.64, 44, { seed: 23 + i, maxW: W - M - colX - 70 }));
    // a remarks box: printed rules, left blank (the rods' rule lives on the rod board, not on this sheet)
    const ry = 1300;
    print(c, BUILD.sheet.remarksLabel, { x: M, y: ry, w: 400, h: 34 }, { id: 'pc/build/sheet-rem', ink, tracking: 0.1 });
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.strokeRect(M, ry + 50, W - M * 2, 260);
    c.lineWidth = 1.5;
    c.globalAlpha = 0.5;
    for (let y = ry + 50 + 65; y < ry + 50 + 260; y += 65) {
      c.beginPath();
      c.moveTo(M + 16, y);
      c.lineTo(W - M - 16, y);
      c.stroke();
    }
    c.globalAlpha = 1;
    // a coffee ring and a fold line: it has been on the desk all night
    c.save();
    c.globalAlpha = 0.08;
    c.strokeStyle = '#5A3A18';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(W * 0.82, H * 0.86, 92, 0.3, Math.PI * 1.85);
    c.stroke();
    c.restore();
    const fold = c.createLinearGradient(0, H * 0.5 - 6, 0, H * 0.5 + 6);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(60,40,20,0.10)');
    fold.addColorStop(1, 'rgba(255,255,255,0.0)');
    c.fillStyle = fold;
    c.fillRect(0, H * 0.5 - 6, W, 12);
  }

  /** the sheet at this moment: strikes 0..3 (fractional = the pen mid-stroke), stamp 0..1 (landing) */
  draw(c: CanvasRenderingContext2D, o: { strikes: number; stamp: number }) {
    c.drawImage(this.base, 0, 0);
    const { rowY, rowH, colX, stamp, W } = SHEET;
    for (let i = 0; i < 3; i++) {
      const u = Math.max(0, Math.min(1, o.strikes - i));
      const y = rowY[i] + rowH * 0.52;
      penStroke(c, colX + 24, y + 6, W - 130, y - 8, u, { seed: 40 + i, width: 6 });
    }
    rubberStamp(c, SHARED.night.attempt, stamp.x, stamp.y, stamp.w, stamp.h, stamp.rot, o.stamp, { id: 'pc/build/sheet-stamp', seed: 21 });
  }
}

// ---------------------------------------------------------------- S11: the manual plate
/** the manual plate's layout (px, a landscape fold-out plate 1800 × 1250) and its figure's box (for framing) */
export const PLATE = { W: 1800, H: 1250, fig: { x: 110, y: 170, w: 1580, h: 900 } };

/**
 * The operating manual's fold-out plate "THE EMERGENCY BRAKE, AS BUILT": a
 * two-colour offset technical drawing (a black key plate + a red plate printed
 * a little out of register). A pedal labelled BRAKE on a pivot (its pad stays
 * level on a pin), a push rod to a bell crank and a second rod up to a round
 * gauge labelled GAS. Pressing the pedal swings the gauge's needle into the red.
 * Paper: yellowed, fold creases, a binding edge with punched holes, thumb wear.
 */
export class PlateArt {
  readonly base: HTMLCanvasElement;
  readonly red: HTMLCanvasElement;
  /** misregistration of the red plate (px) */
  static REG = { x: 6, y: -4 };
  constructor() {
    const { W, H } = PLATE;
    const [cv, c] = mkCanvas(W, H);
    this.base = cv;
    c.drawImage(paperBase(W, H, { tone: PC.manual, age: 0.75, seed: 8, thumb: true }), 0, 0);
    const ink = PC.manualInk;
    // the fold-out's creases (a third and two thirds across) and the punched binding edge at the left
    for (const fx of [W / 3, (2 * W) / 3]) {
      const g = c.createLinearGradient(fx - 14, 0, fx + 14, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, 'rgba(255,250,235,0.22)');
      g.addColorStop(0.55, 'rgba(70,50,25,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(fx - 14, 0, 28, H);
    }
    for (const hy of [H * 0.22, H * 0.5, H * 0.78]) {
      c.fillStyle = 'rgba(30,26,22,0.9)';
      c.beginPath();
      c.arc(44, hy, 15, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(120,90,50,0.35)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(44, hy, 19, 0, Math.PI * 2);
      c.stroke();
    }
    // folio
    print(c, BUILD.plate.folio, { x: 110, y: 70, w: 900, h: 36 }, { id: 'pc/build/plate-folio', ink, weight: 700, tracking: 0.14 });
    print(c, BUILD.plate.page, { x: W - 330, y: 64, w: 220, h: 44 }, { id: 'pc/build/plate-page', ink, weight: 900, align: 'right' });
    c.fillStyle = ink;
    c.fillRect(110, 128, W - 220, 4);
    // the figure caption
    c.fillRect(110, 1090, W - 220, 3);
    // both rows centred on the page (they were set from the left margin and one fitted wider: neither centred nor flush)
    print(c, BUILD.plate.fig, { x: 110, y: 1106, w: W - 220, h: 52 }, { id: 'pc/build/plate-fig', ink, weight: 900, tracking: 0.03, align: 'center' });
    const r = fitText(c, BUILD.plate.caption, { x: 110, y: 1166, w: W - 220, h: 54 }, { id: 'pc/build/plate-cap', family: FACE.label, weight: 500, maxSize: 46, minSize: 18, upper: true, maxLines: 1, padding: 0, tracking: 0.03, align: 'center' });
    c.fillStyle = ink;
    drawFitted(c, r);
    const [rc] = mkCanvas(W, H);
    this.red = rc;
  }

  /** draw the plate at this moment: pedal 0..1 (pressed), needle 0..1.15 (0 = rest, 1 = deep in the red) */
  draw(c: CanvasRenderingContext2D, o: { pedal: number; needle: number }) {
    const { W, H } = PLATE;
    c.drawImage(this.base, 0, 0);
    const red = this.red.getContext('2d')!;
    red.clearRect(0, 0, W, H);
    this.figure(c, red, o);
    c.save();
    c.globalCompositeOperation = 'multiply';
    c.drawImage(this.red, PlateArt.REG.x, PlateArt.REG.y);
    c.restore();
  }

  private figure(k: CanvasRenderingContext2D, r: CanvasRenderingContext2D, o: { pedal: number; needle: number }) {
    const ink = PC.manualInk;
    const RED = PC.manualRed;
    const lw = 6;
    k.save();
    r.save();
    k.strokeStyle = ink;
    k.fillStyle = ink;
    k.lineWidth = lw;
    k.lineJoin = r.lineJoin = 'round';
    k.lineCap = r.lineCap = 'round';
    r.strokeStyle = RED;
    r.fillStyle = RED;
    const fitLabel = (ctx: CanvasRenderingContext2D, text: string, box: { x: number; y: number; w: number; h: number }, id: string, weight = 900) => {
      const fr = fitText(ctx, text, box, { id, family: FACE.label, weight, maxSize: box.h, minSize: 12, upper: true, align: 'center', maxLines: 1, padding: 0, tracking: 0.12 });
      drawFitted(ctx, fr);
    };
    // --- the floor (hatched) and the pedal: pivot P, the arm up to the right, the pad level on its pin
    const FY = 980;
    k.beginPath();
    k.moveTo(170, FY);
    k.lineTo(900, FY);
    k.stroke();
    k.lineWidth = 3;
    for (let x = 182; x < 900; x += 28) {
      k.beginPath();
      k.moveTo(x, FY + 4);
      k.lineTo(x - 20, FY + 32);
      k.stroke();
    }
    k.lineWidth = lw;
    const P = { x: 300, y: 900 };
    const ang = -0.62 + o.pedal * 0.36; // the arm's angle from horizontal (raised → pressed)
    const armL = 400;
    const end = { x: P.x + Math.cos(ang) * armL, y: P.y + Math.sin(ang) * armL };
    // pivot bracket
    k.beginPath();
    k.moveTo(P.x - 60, FY);
    k.lineTo(P.x, P.y);
    k.lineTo(P.x + 60, FY);
    k.stroke();
    k.beginPath();
    k.arc(P.x, P.y, 22, 0, Math.PI * 2);
    k.stroke();
    k.beginPath();
    k.arc(P.x, P.y, 6, 0, Math.PI * 2);
    k.fill();
    // the arm, drawn as a double line
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    k.beginPath();
    k.moveTo(P.x + nx * 14, P.y + ny * 14);
    k.lineTo(end.x + nx * 14, end.y + ny * 14);
    k.moveTo(P.x - nx * 14, P.y - ny * 14);
    k.lineTo(end.x - nx * 14, end.y - ny * 14);
    k.stroke();
    // the pad: level, on a pin at the arm's end
    const padW = 300, padH = 86;
    const pad = { x: end.x, y: end.y - padH / 2 - 10 };
    k.beginPath();
    k.arc(end.x, end.y, 10, 0, Math.PI * 2);
    k.stroke();
    k.save();
    k.translate(pad.x, pad.y);
    k.rotate(ang * 0.12);
    k.lineWidth = lw;
    k.strokeRect(-padW / 2, -padH / 2, padW, padH);
    k.lineWidth = 3;
    for (let x = -padW / 2 + 16; x <= padW / 2 - 16; x += 18) {
      k.beginPath();
      k.moveTo(x, -padH / 2 + 8);
      k.lineTo(x, -padH / 2 + 18);
      k.moveTo(x, padH / 2 - 18);
      k.lineTo(x, padH / 2 - 8);
      k.stroke();
    }
    fitLabel(k, BUILD.plate.pedal, { x: -padW / 2 + 24, y: -padH / 2 + 20, w: padW - 48, h: padH - 40 }, 'pc/build/plate-pedal');
    k.restore();
    // the press arrow (red), coming down onto the pad
    const ay = pad.y - padH / 2 - 26;
    const push = o.pedal * 18;
    r.lineWidth = 14;
    r.beginPath();
    r.moveTo(pad.x, ay - 150 + push);
    r.lineTo(pad.x, ay - 10 + push);
    r.stroke();
    r.beginPath();
    r.moveTo(pad.x - 34, ay - 46 + push);
    r.lineTo(pad.x, ay + 2 + push);
    r.lineTo(pad.x + 34, ay - 46 + push);
    r.stroke();
    // --- the push rod: from a lug half way out the arm, right to the bell crank
    const lug = { x: P.x + Math.cos(ang) * armL * 0.55, y: P.y + Math.sin(ang) * armL * 0.55 };
    const B = { x: 1010, y: 820 };
    const crankR = 100;
    const ca = Math.PI * 0.92 - o.pedal * 0.55; // the crank's lower arm
    const C1 = { x: B.x + Math.cos(ca) * crankR, y: B.y + Math.sin(ca) * crankR };
    const ca2 = ca - Math.PI * 0.55; // its upper arm
    const C2 = { x: B.x + Math.cos(ca2) * crankR * 1.2, y: B.y + Math.sin(ca2) * crankR * 1.2 };
    k.beginPath();
    k.moveTo(lug.x, lug.y);
    k.lineTo(C1.x, C1.y);
    k.stroke();
    for (const q of [lug, C1, C2]) {
      k.beginPath();
      k.arc(q.x, q.y, 10, 0, Math.PI * 2);
      k.fill();
    }
    k.beginPath();
    k.moveTo(C1.x, C1.y);
    k.lineTo(B.x, B.y);
    k.lineTo(C2.x, C2.y);
    k.closePath();
    k.stroke();
    k.beginPath();
    k.arc(B.x, B.y, 18, 0, Math.PI * 2);
    k.stroke();
    // a bracket for the crank
    k.beginPath();
    k.moveTo(B.x - 50, FY);
    k.lineTo(B.x, B.y);
    k.lineTo(B.x + 50, FY);
    k.stroke();
    // --- the gauge GAS, up and right, its rod from the crank's upper arm
    const G = { x: 1370, y: 470 };
    const gR = 280;
    k.beginPath();
    k.moveTo(C2.x, C2.y);
    k.lineTo(G.x - 120, G.y + gR * 0.9);
    k.stroke();
    k.lineWidth = 9;
    k.beginPath();
    k.arc(G.x, G.y, gR, 0, Math.PI * 2);
    k.stroke();
    k.lineWidth = 3;
    k.beginPath();
    k.arc(G.x, G.y, gR - 18, 0, Math.PI * 2);
    k.stroke();
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    for (let i = 0; i <= 20; i++) {
      const a = a0 + (a1 - a0) * (i / 20);
      const big = i % 5 === 0;
      const r0 = gR - 30, r1 = gR - (big ? 78 : 54);
      const ctx = i >= 15 ? r : k;
      ctx.lineWidth = big ? 8 : 4;
      ctx.beginPath();
      ctx.moveTo(G.x + Math.cos(a) * r0, G.y + Math.sin(a) * r0);
      ctx.lineTo(G.x + Math.cos(a) * r1, G.y + Math.sin(a) * r1);
      ctx.stroke();
    }
    r.lineWidth = 26;
    r.beginPath();
    r.arc(G.x, G.y, gR - 40, a0 + (a1 - a0) * 0.75, a1);
    r.stroke();
    k.fillStyle = ink;
    fitLabel(k, BUILD.plate.gauge, { x: G.x - 110, y: G.y + 70, w: 220, h: 110 }, 'pc/build/plate-gauge');
    // the needle (red), with its tail and a little overshoot past the stop
    const nA = a0 + (a1 - a0) * (0.06 + 0.88 * Math.min(1.1, o.needle));
    r.lineWidth = 14;
    r.beginPath();
    r.moveTo(G.x - Math.cos(nA) * 50, G.y - Math.sin(nA) * 50);
    r.lineTo(G.x + Math.cos(nA) * (gR - 56), G.y + Math.sin(nA) * (gR - 56));
    r.stroke();
    k.beginPath();
    k.arc(G.x, G.y, 26, 0, Math.PI * 2);
    k.fill();
    // the draughtsman's motion ticks while it swings
    if (o.needle > 0.45) {
      r.lineWidth = 6;
      for (let i = 1; i <= 3; i++) {
        const a = nA - i * 0.1;
        r.globalAlpha = 0.9 - i * 0.22;
        r.beginPath();
        r.arc(G.x, G.y, gR - 92 - i * 20, a - 0.06, a + 0.02);
        r.stroke();
      }
      r.globalAlpha = 1;
    }
    k.restore();
    r.restore();
  }
}

// ---------------------------------------------------------------- S7: the strip-chart
/**
 * The strip-chart paper and its ink, for builder A's recorder (room.chart: the paper moves DOWN past the
 * pens, which write on the row penRow × h). A's printed grid first (drawChartPaper, scrolled by the paper
 * fed), the scale words printed along the paper every so often (they ride down with it), then the ink: a row
 * y below the pen row shows the reading from (now − (y − penY) / px-per-second). `value(t)` is pen 1's
 * reading 0..1 across the paper; pen 2 idles at `pen2`.
 */
export function chartDraw(c: CanvasRenderingContext2D, w: number, h: number, o: { now: number; value: (t: number) => number; feed: number; penRow: number; pen2Row?: number; chartH: number; pen2: number; inks?: [string, string] }) {
  const pxPerM = h / o.chartH;
  const pxPerS = o.feed * pxPerM;
  const scroll = o.now * o.feed;
  drawChartPaper(c, w, h, scroll);
  const penY = o.penRow * h;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // pen 2: the idle channel (it writes a few mm higher, at pen2Row)
  c.strokeStyle = o.inks?.[1] ?? 'rgba(30,70,60,0.8)';
  c.globalAlpha = 0.8;
  c.lineWidth = w * 0.005;
  c.beginPath();
  c.moveTo(w * o.pen2, (o.pen2Row ?? o.penRow) * h);
  c.lineTo(w * o.pen2, h + 4);
  c.stroke();
  // pen 1: the power, in violet-red ink (with a faint wet edge)
  c.globalAlpha = 1;
  const ink = o.inks?.[0] ?? '#6E1A36';
  // a heavy felt tip: the shot is seconds long and the curve is the whole message (sweep 8: 0.0075 of the width read thin)
  for (const [alpha, lw] of [[0.22, 0.026], [1, 0.0135]] as const) {
    c.globalAlpha = alpha;
    const col = ink;
    c.strokeStyle = col;
    c.lineWidth = w * lw;
    c.beginPath();
    for (let y = penY, first = true; y <= h + 4; y += 2) {
      const tt = o.now - (y - penY) / pxPerS;
      const x = w * Math.min(0.985, Math.max(0.015, o.value(tt)));
      if (first) c.moveTo(x, y);
      else c.lineTo(x, y);
      first = false;
    }
    c.stroke();
  }
  c.restore();
  // the scale's words, on the recorder's header plate over the pen rail (sweep 8: printed along the paper, they rode down
  // under the pen's curve, which ran straight through REACTOR POWER)
  const plateY = penY - 150;
  print(c, BUILD.chart.title, { x: w * 0.3, y: plateY, w: w * 0.4, h: 62 }, { id: 'pc/build/chart-title', ink: 'rgba(120,38,30,1)', align: 'center', tracking: 0.14, weight: 800 });
  print(c, BUILD.chart.low, { x: w * 0.06, y: plateY, w: w * 0.2, h: 62 }, { id: 'pc/build/chart-low', ink: 'rgba(120,38,30,1)', align: 'left', weight: 800 });
  print(c, BUILD.chart.high, { x: w * 0.74, y: plateY, w: w * 0.2, h: 62 }, { id: 'pc/build/chart-high', ink: 'rgba(120,38,30,1)', align: 'right', weight: 900 });
}

// ---------------------------------------------------------------- tags and plates
/** a museum-model tag: cream card, thin black rule, condensed caps (returns the canvas; size ~ text) */
export function placard(text: string, o: { id: string; w?: number; h?: number; num?: string; ink?: string; ground?: string }) {
  const w = o.w ?? 900, h = o.h ?? 150;
  const [cv, c] = mkCanvas(w, h);
  c.drawImage(paperBase(w, h, { tone: o.ground ?? '#EEE6D2', age: 0.25, seed: 12 }), 0, 0);
  c.strokeStyle = o.ink ?? PC.manualInk;
  c.lineWidth = 4;
  c.strokeRect(8, 8, w - 16, h - 16);
  let x0 = 26;
  if (o.num) {
    c.fillStyle = o.ink ?? PC.manualInk;
    c.beginPath();
    c.arc(26 + h * 0.3, h / 2, h * 0.3, 0, Math.PI * 2);
    c.fill();
    print(c, o.num, { x: 26, y: h * 0.25, w: h * 0.6, h: h * 0.5 }, { id: o.id + '-n', ink: '#EEE6D2', align: 'center', weight: 900 });
    x0 = 26 + h * 0.6 + 18;
  }
  print(c, text, { x: x0, y: h * 0.2, w: w - x0 - 26, h: h * 0.6 }, { id: o.id, ink: o.ink ?? PC.manualInk, weight: 800, tracking: 0.04 });
  return cv;
}

/** a black Bakelite label plate with white engraved letters (the room's labels) */
export function engravedPlate(text: string, o: { id: string; w?: number; h?: number; ink?: string; ground?: string; weight?: number }) {
  const w = o.w ?? 1024, h = o.h ?? 160;
  const [cv, c] = mkCanvas(w, h);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2A2420');
  g.addColorStop(1, o.ground ?? PC.bakelite);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // faint moulding swirl in the Bakelite
  for (let i = 0; i < 60; i++) {
    c.strokeStyle = `rgba(90,70,50,${0.03 + 0.04 * h2(i, 3)})`;
    c.lineWidth = 1 + h2(i, 5) * 3;
    c.beginPath();
    const y = h2(i, 7) * h;
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.3, y + (h2(i, 9) - 0.5) * h, w * 0.6, y - (h2(i, 11) - 0.5) * h, w, y + (h2(i, 13) - 0.5) * h * 0.5);
    c.stroke();
  }
  // (the words keep clear of the screws: BRAKE RODS COMING DOWN ran under both, 167.5-170)
  const padX = h * 0.6;
  const r = fitText(c, text, { x: padX, y: 0, w: w - 2 * padX, h }, { id: o.id, family: FACE.label, weight: o.weight ?? 700, maxSize: h * 0.62, minSize: 10, upper: true, align: 'center', maxLines: 1, tracking: 0.12, padding: h * 0.16 });
  // the engraving: a dark lip above (the cut's shadow), then the white core
  c.fillStyle = 'rgba(0,0,0,0.85)';
  c.save();
  c.translate(0, -2);
  drawFitted(c, r);
  c.restore();
  c.fillStyle = o.ink ?? PC.label;
  drawFitted(c, r);
  // screws at both ends
  for (const x of [h * 0.32, w - h * 0.32]) {
    const sg = c.createRadialGradient(x - 4, h / 2 - 4, 1, x, h / 2, h * 0.14);
    sg.addColorStop(0, '#E8ECEE');
    sg.addColorStop(1, '#5A6064');
    c.fillStyle = sg;
    c.beginPath();
    c.arc(x, h / 2, h * 0.13, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(20,20,20,0.8)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - h * 0.09, h / 2 + 2);
    c.lineTo(x + h * 0.09, h / 2 - 2);
    c.stroke();
  }
  return cv;
}

/**
 * Ten digits round a counter wheel (white on black) for a CylinderGeometry
 * turned onto the x axis (rotateZ(π/2)): u runs round the wheel, so digit d is
 * centred at u = d / 10 and drawn turned a quarter clockwise (it reads upright
 * at the wheel's front after the turn). rotation.x = 2π·d/10 brings d to the front.
 */
export function digitStrip() {
  const W = 1280, H = 256;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = '#0E0D0C';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#F2EEE4';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${116}px "${FACE.label}"`;
  // the 0 is drawn at both ends of the strip (the wheel's seam), so its halves deliberately run off the canvas:
  // keep it out of the text audit
  withoutTextAudit(() => {
    for (let d = 0; d < 10; d++) {
      for (const x of d === 0 ? [0, W] : [(d / 10) * W]) {
        c.save();
        c.translate(x, H / 2);
        c.rotate(Math.PI / 2);
        c.fillText(String(d), 0, 4);
        c.restore();
      }
    }
  });
  // the wheel's rim bands (along both edges of the strip = both faces of the wheel)
  c.fillStyle = 'rgba(255,255,255,0.07)';
  c.fillRect(0, 0, W, 10);
  c.fillRect(0, H - 10, W, 10);
  return cv;
}

/** the rod clock's white enamel face: 0–18 s round the dial, the red ALL DOWN mark at 18, the big 18 s figure */
export function dialFace(o: { id: string }) {
  const S = 1024;
  const [cv, c] = mkCanvas(S, S);
  const cx = S / 2, cy = S / 2, R = S / 2;
  const g = c.createRadialGradient(cx, cy - S * 0.1, S * 0.05, cx, cy, R);
  g.addColorStop(0, '#F4F0E6');
  g.addColorStop(1, '#DCD6C8');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  // the scale: one turn = 18 s; ticks every 0.2 s, numerals every 3 s
  c.strokeStyle = '#141210';
  for (let i = 0; i < 90; i++) {
    const a = -Math.PI / 2 + (i / 90) * Math.PI * 2;
    const big = i % 15 === 0, mid = i % 5 === 0;
    const r0 = R * 0.94, r1 = R * (big ? 0.8 : mid ? 0.85 : 0.89);
    c.lineWidth = big ? 9 : mid ? 6 : 3;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.stroke();
  }
  c.fillStyle = '#141210';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `800 ${S * 0.085}px "${FACE.label}"`;
  for (let s = 3; s < 18; s += 3) {
    const a = -Math.PI / 2 + (s / 18) * Math.PI * 2;
    c.fillText(String(s), cx + Math.cos(a) * R * 0.68, cy + Math.sin(a) * R * 0.68);
  }
  // the red mark at the top: 18 = every rod all the way down
  c.fillStyle = PC.red;
  c.beginPath();
  c.moveTo(cx, cy - R * 0.79);
  c.lineTo(cx - R * 0.07, cy - R * 0.6);
  c.lineTo(cx + R * 0.07, cy - R * 0.6);
  c.closePath();
  c.fill();
  c.font = `800 ${S * 0.068}px "${FACE.label}"`;
  c.fillText('18', cx, cy - R * 0.5);
  // the unit above the hub, the big figure below it (clear of the 9 at the bottom)
  const u = fitText(c, BUILD.timer.clockUnit, { x: cx - R * 0.3, y: cy - R * 0.36, w: R * 0.6, h: R * 0.1 }, { id: o.id + '-unit', family: FACE.label, weight: 700, maxSize: R * 0.1, minSize: 10, upper: true, align: 'center', maxLines: 1, padding: 0, tracking: 0.2 });
  c.fillStyle = '#141210';
  drawFitted(c, u);
  const r = fitText(c, SHARED.night.rodClock, { x: cx - R * 0.34, y: cy + R * 0.16, w: R * 0.68, h: R * 0.3 }, { id: o.id + '-big', family: FACE.label, weight: 900, maxSize: R * 0.3, minSize: 20, align: 'center', maxLines: 1, padding: 0 });
  c.fillStyle = PC.red;
  drawFitted(c, r);
  return cv;
}
