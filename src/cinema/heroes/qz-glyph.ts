import { CF, loadCanvasFonts } from './ic-studio.ts';
import { hasCJK, solidScript } from '../kit/i18n.ts';

/**
 * Where the bulbs go inside a marquee letter (internal to heroes/qz-studio.ts;
 * builder A). A channel letter on a 1960s marquee carries a row of bulbs down
 * the middle of every stroke. We rasterise the glyph (Big Shoulders 900, the
 * same TrueType the extruded letters use), take the distance to the nearest
 * edge inside it, keep the ridge (the strokes' centre lines), and pick points
 * along it at an even spacing. Units: cap height = 1, x from the glyph's
 * origin, y up from the baseline (the same frame as blocktype.ts's shapes).
 * Cached per character and spacing.
 */

const cache = new Map<string, { x: number; y: number }[]>();

export async function glyphBulbsReady() {
  await loadCanvasFonts();
}

export function glyphBulbs(ch: string, spacing = 0.15): { x: number; y: number }[] {
  const key = `${ch}|${spacing}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const CAP = 200;
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.font = `900 400px ${CF.display}`;
  const capR = c.measureText('H').actualBoundingBoxAscent / 400 || 0.72;
  // a character of a solid script stands an em tall on the cap band, as blocktype.ts draws its letter
  const solid = solidScript() && hasCJK(ch);
  const size = solid ? CAP : CAP / capR;
  c.font = `900 ${size}px ${CF.display}`;
  const m = c.measureText(ch);
  const pad = 20;
  const W = Math.ceil(m.width + pad * 2 + 10);
  const H = Math.ceil(CAP * 1.4 + pad * 2);
  cv.width = W;
  cv.height = H;
  c.font = `900 ${size}px ${CF.display}`;
  c.fillStyle = '#fff';
  const base = pad + CAP * 1.15;
  c.fillText(ch, pad, solid ? base - 0.12 * CAP : base);
  const img = c.getImageData(0, 0, W, H).data;
  const inside = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) inside[i] = img[i * 4 + 3] > 127 ? 1 : 0;
  // chamfer distance (3-4) to the nearest outside pixel
  const INF = 1e6;
  const d = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = inside[i] ? INF : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[y * W + x]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }
  let dmax = 0;
  for (let i = 0; i < W * H; i++) if (inside[i]) dmax = Math.max(dmax, d[i]);
  // ridge candidates: local maxima across the stroke, deep enough to hold a bulb
  const cand: { x: number; y: number; v: number }[] = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const v = d[y * W + x];
      if (v < dmax * 0.6) continue;
      const hx = v >= at(x - 1, y) && v >= at(x + 1, y);
      const hy = v >= at(x, y - 1) && v >= at(x, y + 1);
      if (hx || hy) cand.push({ x, y, v });
    }
  cand.sort((a, b) => b.v - a.v);
  const sp = spacing * CAP;
  const picked: { x: number; y: number }[] = [];
  for (const p of cand) {
    if (picked.every((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 >= sp * sp)) picked.push(p);
  }
  // order them top to bottom, left to right (a chase reads down the letter)
  picked.sort((a, b) => a.y - b.y || a.x - b.x);
  const out = picked.map((p) => ({ x: (p.x - pad) / CAP, y: (base - p.y) / CAP }));
  cache.set(key, out);
  return out;
}
