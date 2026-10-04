import * as THREE from 'three';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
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
  stamp: { x: 760, y: 1138, w: 520, h: 150, rot: -0.07 },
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
    // rules box: the rule pre-printed in red
    const ry = 1330;
    print(c, BUILD.sheet.rulesLabel, { x: M, y: ry, w: 400, h: 34 }, { id: 'pc/build/sheet-rodl', ink, tracking: 0.1 });
    c.strokeStyle = PC.manualRed;
    c.lineWidth = 4;
    c.strokeRect(M, ry + 50, W - M * 2, 150);
    print(c, SHARED.night.rule, { x: M + 30, y: ry + 74, w: W - M * 2 - 60, h: 104 }, { id: 'pc/build/sheet-rule', ink: PC.manualRed, weight: 900, align: 'center', tracking: 0.03 });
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
/** the manual plate's layout (px, a portrait page 1300 × 1800) */
export const PLATE = { W: 1300, H: 1800 };

/**
 * The operating manual's plate "THE EMERGENCY BRAKE, AS BUILT": a two-colour
 * offset technical drawing (black key plate + a red plate printed slightly out
 * of register): a pedal labelled BRAKE on a pivot, a push rod and bell crank
 * up to a round gauge labelled GAS. Pressing the pedal swings the needle into
 * the red. Paper: yellowed, a staple at the top left, thumb wear.
 */
export class PlateArt {
  readonly base: HTMLCanvasElement;
  readonly red: HTMLCanvasElement;
  /** misregistration of the red plate (px) */
  static REG = { x: 5, y: -3 };
  constructor() {
    const { W, H } = PLATE;
    const [cv, c] = mkCanvas(W, H);
    this.base = cv;
    c.drawImage(paperBase(W, H, { tone: PC.manual, age: 0.7, seed: 8, thumb: true }), 0, 0);
    const ink = PC.manualInk;
    // folio
    print(c, BUILD.plate.folio, { x: 110, y: 92, w: 760, h: 34 }, { id: 'pc/build/plate-folio', ink, weight: 700, tracking: 0.14 });
    print(c, BUILD.plate.page, { x: W - 300, y: 88, w: 190, h: 40 }, { id: 'pc/build/plate-page', ink, weight: 900, align: 'right' });
    c.fillStyle = ink;
    c.fillRect(110, 146, W - 220, 4);
    // the figure caption
    print(c, BUILD.plate.fig, { x: 110, y: 1530, w: W - 220, h: 64 }, { id: 'pc/build/plate-fig', ink, weight: 900, tracking: 0.03 });
    const r = fitText(c, BUILD.plate.caption, { x: 110, y: 1610, w: W - 220, h: 110 }, { id: 'pc/build/plate-cap', family: FACE.label, weight: 500, maxSize: 54, minSize: 18, upper: true, maxLines: 2, padding: 0, tracking: 0.02 });
    c.fillStyle = ink;
    drawFitted(c, r);
    // a staple at the top left
    c.save();
    c.translate(150, 60);
    c.rotate(-0.5);
    c.fillStyle = 'rgba(40,40,44,0.85)';
    c.fillRect(-36, -4, 72, 8);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(-34, -4, 68, 2);
    c.restore();
    const [rc] = mkCanvas(W, H);
    this.red = rc;
  }

  /** draw the plate at this moment: pedal 0..1 (pressed), needle 0..1.2 (0 = rest, 1 = deep in the red) */
  draw(c: CanvasRenderingContext2D, o: { pedal: number; needle: number }) {
    const { W, H } = PLATE;
    c.drawImage(this.base, 0, 0);
    // the drawing: key plate (black) straight onto c, red plate into its own layer then offset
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
    const lw = 5;
    k.save();
    r.save();
    k.strokeStyle = ink;
    k.fillStyle = ink;
    k.lineWidth = lw;
    k.lineJoin = r.lineJoin = 'round';
    k.lineCap = r.lineCap = 'round';
    r.strokeStyle = RED;
    r.fillStyle = RED;
    // --- the floor and the pedal (bottom left): pivot at P, arm to the pad
    const P = { x: 330, y: 1260 };
    const ang = -0.95 + o.pedal * 0.42; // arm angle from horizontal (raised → pressed)
    const armL = 360;
    const pad = { x: P.x + Math.cos(ang) * armL, y: P.y + Math.sin(ang) * armL };
    // floor hatching
    k.beginPath();
    k.moveTo(160, 1380);
    k.lineTo(760, 1380);
    k.stroke();
    k.lineWidth = 2.5;
    for (let x = 170; x < 760; x += 26) {
      k.beginPath();
      k.moveTo(x, 1384);
      k.lineTo(x - 18, 1410);
      k.stroke();
    }
    k.lineWidth = lw;
    // pivot bracket
    k.beginPath();
    k.moveTo(P.x - 50, 1380);
    k.lineTo(P.x, P.y);
    k.lineTo(P.x + 50, 1380);
    k.stroke();
    k.beginPath();
    k.arc(P.x, P.y, 20, 0, Math.PI * 2);
    k.stroke();
    // arm (a double line)
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    k.beginPath();
    k.moveTo(P.x + nx * 12, P.y + ny * 12);
    k.lineTo(pad.x + nx * 12, pad.y + ny * 12);
    k.moveTo(P.x - nx * 12, P.y - ny * 12);
    k.lineTo(pad.x - nx * 12, pad.y - ny * 12);
    k.stroke();
    // the pad: a ribbed rectangle at the arm's end, square to the arm
    k.save();
    k.translate(pad.x, pad.y);
    k.rotate(ang + Math.PI / 2);
    k.strokeRect(-110, -34, 220, 68);
    k.lineWidth = 2.5;
    for (let x = -96; x <= 96; x += 16) {
      k.beginPath();
      k.moveTo(x, -26);
      k.lineTo(x, -16);
      k.moveTo(x, 16);
      k.lineTo(x, 26);
      k.stroke();
    }
    const pr = fitText(k, BUILD.plate.pedal, { x: -88, y: -16, w: 176, h: 32 }, { id: 'pc/build/plate-pedal', family: FACE.label, weight: 900, maxSize: 32, minSize: 12, upper: true, align: 'center', maxLines: 1, padding: 0, tracking: 0.12 });
    drawFitted(k, pr);
    k.restore();
    // the press arrow (red) above the pad
    const ax = pad.x - nx * 0 + 60, ay = pad.y - 150;
    r.lineWidth = 9;
    r.beginPath();
    r.moveTo(ax, ay - 70 - (1 - o.pedal) * 10);
    r.lineTo(ax, ay);
    r.stroke();
    r.beginPath();
    r.moveTo(ax - 22, ay - 24);
    r.lineTo(ax, ay + 6);
    r.lineTo(ax + 22, ay - 24);
    r.stroke();
    // --- the push rod: from a lug on the arm (1/3 out) up to the bell crank
    const lug = { x: P.x + Math.cos(ang) * armL * 0.42, y: P.y + Math.sin(ang) * armL * 0.42 };
    const B = { x: 760, y: 700 }; // bell crank pivot
    const crankR = 90;
    // the crank angle follows the rod (a geometric approximation: the needle and crank turn with the pedal)
    const ca = 2.5 - o.pedal * 0.9;
    const C1 = { x: B.x + Math.cos(ca) * crankR, y: B.y + Math.sin(ca) * crankR };
    k.beginPath();
    k.moveTo(lug.x, lug.y);
    k.lineTo(C1.x, C1.y);
    k.stroke();
    k.beginPath();
    k.arc(lug.x, lug.y, 10, 0, Math.PI * 2);
    k.fill();
    // bell crank: a triangle plate on its pivot
    const ca2 = ca - 1.7;
    const C2 = { x: B.x + Math.cos(ca2) * crankR * 1.1, y: B.y + Math.sin(ca2) * crankR * 1.1 };
    k.beginPath();
    k.moveTo(C1.x, C1.y);
    k.lineTo(B.x, B.y);
    k.lineTo(C2.x, C2.y);
    k.closePath();
    k.stroke();
    k.beginPath();
    k.arc(B.x, B.y, 16, 0, Math.PI * 2);
    k.stroke();
    // a second rod up into the gauge's back
    const G = { x: 900, y: 420 };
    const gR = 230;
    k.beginPath();
    k.moveTo(C2.x, C2.y);
    k.lineTo(G.x - 40, G.y + gR * 0.75);
    k.stroke();
    // --- the gauge GAS (top right)
    k.lineWidth = 7;
    k.beginPath();
    k.arc(G.x, G.y, gR, 0, Math.PI * 2);
    k.stroke();
    k.lineWidth = 3;
    k.beginPath();
    k.arc(G.x, G.y, gR - 16, 0, Math.PI * 2);
    k.stroke();
    // scale: 240° from lower left to lower right
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    for (let i = 0; i <= 20; i++) {
      const a = a0 + (a1 - a0) * (i / 20);
      const big = i % 5 === 0;
      const r0 = gR - 26, r1 = gR - (big ? 66 : 46);
      const ctx = i >= 15 ? r : k;
      ctx.lineWidth = big ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(G.x + Math.cos(a) * r0, G.y + Math.sin(a) * r0);
      ctx.lineTo(G.x + Math.cos(a) * r1, G.y + Math.sin(a) * r1);
      ctx.stroke();
    }
    // the red zone band
    r.lineWidth = 22;
    r.beginPath();
    r.arc(G.x, G.y, gR - 34, a0 + (a1 - a0) * 0.75, a1);
    r.stroke();
    const gr = fitText(k, BUILD.plate.gauge, { x: G.x - 90, y: G.y + 60, w: 180, h: 90 }, { id: 'pc/build/plate-gauge', family: FACE.label, weight: 900, maxSize: 90, minSize: 20, upper: true, align: 'center', maxLines: 1, padding: 0, tracking: 0.1 });
    k.fillStyle = ink;
    drawFitted(k, gr);
    // the needle (red), with a small overshoot past the stop
    const nA = a0 + (a1 - a0) * (0.08 + 0.86 * Math.min(1.12, o.needle));
    r.lineWidth = 12;
    r.beginPath();
    r.moveTo(G.x - Math.cos(nA) * 40, G.y - Math.sin(nA) * 40);
    r.lineTo(G.x + Math.cos(nA) * (gR - 50), G.y + Math.sin(nA) * (gR - 50));
    r.stroke();
    k.beginPath();
    k.arc(G.x, G.y, 22, 0, Math.PI * 2);
    k.fill();
    // motion ticks beside the needle while it swings (the draughtsman's "it moves")
    if (o.needle > 0.4) {
      r.lineWidth = 5;
      for (let i = 1; i <= 3; i++) {
        const a = nA - i * 0.09;
        r.globalAlpha = 0.9 - i * 0.22;
        r.beginPath();
        r.arc(G.x, G.y, gR - 70 - i * 18, a - 0.05, a + 0.02);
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
export function chartDraw(c: CanvasRenderingContext2D, w: number, h: number, o: { now: number; value: (t: number) => number; feed: number; penRow: number; chartH: number; pen2: number }) {
  const pxPerM = h / o.chartH;
  const pxPerS = o.feed * pxPerM;
  const scroll = o.now * o.feed;
  drawChartPaper(c, w, h, scroll);
  // the scale words, printed along the paper every REPEAT px (they move down with it)
  const REPEAT = 520;
  const off = ((scroll * pxPerM) % REPEAT + REPEAT) % REPEAT;
  for (let y = off - REPEAT; y < h + REPEAT; y += REPEAT) {
    print(c, BUILD.chart.title, { x: w * 0.3, y: y + 8, w: w * 0.4, h: 30 }, { id: 'pc/build/chart-title', ink: 'rgba(160,60,50,0.75)', align: 'center', tracking: 0.14 });
    print(c, BUILD.chart.low, { x: w * 0.02, y: y + 8, w: w * 0.16, h: 30 }, { id: 'pc/build/chart-low', ink: 'rgba(160,60,50,0.75)', align: 'left' });
    print(c, BUILD.chart.high, { x: w * 0.82, y: y + 8, w: w * 0.16, h: 30 }, { id: 'pc/build/chart-high', ink: 'rgba(160,60,50,0.9)', align: 'right', weight: 900 });
  }
  const penY = o.penRow * h;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // pen 2: the idle channel, in green-black
  c.strokeStyle = 'rgba(30,70,60,0.8)';
  c.lineWidth = w * 0.005;
  c.beginPath();
  c.moveTo(w * o.pen2, penY);
  c.lineTo(w * o.pen2, h + 4);
  c.stroke();
  // pen 1: the power, in violet-red ink (with a faint wet edge)
  for (const [col, lw] of [['rgba(122,30,58,0.25)', 0.014], ['#6E1A36', 0.0075]] as const) {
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
  const r = fitText(c, text, { x: 0, y: 0, w, h }, { id: o.id, family: FACE.label, weight: o.weight ?? 700, maxSize: h * 0.62, minSize: 10, upper: true, align: 'center', maxLines: 1, tracking: 0.12, padding: h * 0.16 });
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
  for (let d = 0; d < 10; d++) {
    for (const x of d === 0 ? [0, W] : [(d / 10) * W]) {
      c.save();
      c.translate(x, H / 2);
      c.rotate(Math.PI / 2);
      c.fillText(String(d), 0, 4);
      c.restore();
    }
  }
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
  // the red ALL DOWN mark at the top (0 / 18)
  c.fillStyle = PC.red;
  c.beginPath();
  c.moveTo(cx, cy - R * 0.79);
  c.lineTo(cx - R * 0.06, cy - R * 0.62);
  c.lineTo(cx + R * 0.06, cy - R * 0.62);
  c.closePath();
  c.fill();
  c.font = `800 ${S * 0.07}px "${FACE.label}"`;
  c.fillText('18', cx, cy - R * 0.52);
  // the big figure and unit in the lower half
  const r = fitText(c, SHARED.night.rodClock, { x: cx - R * 0.42, y: cy + R * 0.16, w: R * 0.84, h: R * 0.34 }, { id: o.id + '-big', family: FACE.label, weight: 900, maxSize: R * 0.34, minSize: 20, align: 'center', maxLines: 1, padding: 0 });
  c.fillStyle = PC.red;
  drawFitted(c, r);
  const u = fitText(c, BUILD.timer.clockUnit, { x: cx - R * 0.36, y: cy + R * 0.52, w: R * 0.72, h: R * 0.11 }, { id: o.id + '-unit', family: FACE.label, weight: 700, maxSize: R * 0.11, minSize: 10, upper: true, align: 'center', maxLines: 1, padding: 0, tracking: 0.2 });
  c.fillStyle = '#141210';
  drawFitted(c, u);
  return cv;
}
