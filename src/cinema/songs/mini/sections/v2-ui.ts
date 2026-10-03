import { fitWidth } from '../../../kit/fit.ts';
import { clamp01, hash } from '../../../kit/anim.ts';
import { statusBar as uiStatusBar, caption as uiCaption, type Rect } from '../../../heroes/mn-ui.ts';
import { drawOrb } from '../../../heroes/mn-orb.ts';

/**
 * v2's screen toolkit (builder C): small helpers every v2 app screen draws
 * with, in PHONE POINTS (390 × 844; the phone's screen canvas arrives scaled
 * to points). The phone's own interface (status bar, caption, banners, the
 * alibi keyboard, the orb) comes from builder A's kit (heroes/mn-ui.ts,
 * heroes/mn-orb.ts); these wrap it for v2's screens.
 */

export const PT_W = 390;
export const PT_H = 844;
export const SANS = 'Inter Tight';
export const MONO = 'Martian Mono';
export const SERIF = 'Fraunces';

export type C2 = CanvasRenderingContext2D;

export function rrect(c: C2, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

export const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function setTrack(c: C2, px: number) {
  (c as C2 & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** one line of UI text, shrunk to fit maxW (never overflows), drawn at (x, y) baseline-middle */
export function label(
  c: C2,
  s: string,
  x: number,
  y: number,
  maxW: number,
  o: { id: string; size: number; weight?: number; color: string; align?: CanvasTextAlign; family?: string; tracking?: number; italic?: boolean },
) {
  fitWidth(c, s, maxW, { id: o.id, family: o.family ?? SANS, weight: o.weight ?? 500, maxSize: o.size, minSize: Math.max(3, o.size * 0.4), tracking: o.tracking, italic: o.italic });
  c.fillStyle = o.color;
  c.textAlign = o.align ?? 'left';
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
  setTrack(c, 0);
  c.textAlign = 'left';
}

/** the status bar (A's kit) across the screen's width */
export function statusBar(c: C2, o: { ink?: string; time?: string } = {}) {
  uiStatusBar(c, PT_W, o);
}

/** Sable-mini's face at icon size (A's orb, drawn in 2D); `core` thins the skin to Sable's blue */
export function orbIcon(c: C2, x: number, y: number, r: number, t: number, core = 0) {
  drawOrb(c, x, y, r, { t, core, halo: 0.6 });
}

/** THE CAPTION in the phone's own voice (A's kit: mono caps on a dark chip); `k` 0..1 reveals it */
export function captionCard(c: C2, text: string, box: Rect, k: number, o: { id: string }) {
  uiCaption(c, box, text, { k, id: o.id });
}

/** a tiny haptic jolt (points) after a hit: a fast decaying wobble */
export function haptic(t: number, t0: number, amp = 1.2) {
  if (t < t0) return 0;
  const x = t - t0;
  return Math.exp(-x / 0.06) * Math.sin(x * 140) * amp;
}

let NOISE: HTMLCanvasElement | null = null;
/** a 256² tile of monochrome noise (built once; deterministic) */
export function noiseTile() {
  if (NOISE) return NOISE;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  const im = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const v = Math.floor(hash(i * 0.7131 + 11.3) * 255);
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  NOISE = cv;
  return cv;
}

/** sensor / film grain over a rect (points), shifted per `seed` (use the frame number for live video) */
export function grainRect(c: C2, x: number, y: number, w: number, h: number, amt: number, seed: number, cell = 1) {
  if (amt <= 0) return;
  const tile = noiseTile();
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.globalAlpha *= amt;
  c.globalCompositeOperation = 'overlay';
  const ox = Math.floor(hash(seed * 1.31) * 256);
  const oy = Math.floor(hash(seed * 2.17 + 4) * 256);
  const s = 256 * cell * 0.5;
  for (let yy = y - (oy * cell * 0.5) % s - s; yy < y + h; yy += s)
    for (let xx = x - (ox * cell * 0.5) % s - s; xx < x + w; xx += s) c.drawImage(tile, xx, yy, s, s);
  c.restore();
}
