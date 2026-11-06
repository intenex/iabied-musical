import { hasCJK, solidScript } from './i18n.ts';

/**
 * SINGLE-STROKE LETTERS FOR ANY SCRIPT. The films write in pen lines, stem stitch, neon tube and light from a hand-drawn
 * font of centre lines (heroes/sh-trails.ts STROKE_FONT: Latin capitals, cap height 6, a 4-wide cell). In a film in another
 * language (?lang=, kit/i18n.ts) a character that font doesn't have gets its centre lines from the language's own face:
 * drawn light on a small canvas, thinned to a one-pixel skeleton, traced into polylines. No stroke data to download,
 * so it works for any script the faces cover. In English nothing here runs.
 */
type Strokes = [number, number][][];

/** raster size (px): enough for a dense character to keep its strokes apart */
const PX = 112;
const PAD = 4;
/** the glyph's box in font units: a little wider than the Latin cell, into the gap (the films' advance is about 5.4) */
const X0 = -0.4;
const X1 = 4.4;
const Y0 = 0.2;
const Y1 = 5.8;
/** branches shorter than this (px) are the skeleton's whiskers at a thick join */
const SPUR = 5;
/** how far a simplified line may stray (px) */
const TOLERANCE = 0.9;

/** Zhang-Suen thinning, in place */
function thin(a: Uint8Array, w: number, h: number) {
  const at = (x: number, y: number) => a[y * w + x];
  for (let changed = true; changed; ) {
    changed = false;
    for (const step of [0, 1]) {
      const off: number[] = [];
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          if (!at(x, y)) continue;
          const n = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
          const b = n.reduce((s, v) => s + v, 0);
          if (b < 2 || b > 6) continue;
          let t = 0;
          for (let i = 0; i < 8; i++) if (!n[i] && n[(i + 1) % 8]) t++;
          if (t !== 1) continue;
          const [p2, , p4, , p6, , p8] = n;
          if (step === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
          off.push(y * w + x);
        }
      if (off.length) changed = true;
      for (const i of off) a[i] = 0;
    }
  }
}

/** trace a skeleton into polylines of pixel centres: node to node, then any closed loops */
function trace(a: Uint8Array, w: number, h: number) {
  const nbrs = (i: number) => {
    const x = i % w;
    const y = (i - x) / w;
    const out: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx;
        const Y = y + dy;
        if (X >= 0 && Y >= 0 && X < w && Y < h && a[Y * w + X]) out.push(Y * w + X);
      }
    return out;
  };
  const edgeDone = new Set<string>();
  const key = (p: number, q: number) => (p < q ? `${p}|${q}` : `${q}|${p}`);
  const lines: number[][] = [];
  const pixels: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i]) pixels.push(i);
  const isNode = (i: number) => nbrs(i).length !== 2;
  const walk = (from: number, first: number) => {
    const line = [from, first];
    edgeDone.add(key(from, first));
    let prev = from;
    let cur = first;
    while (!isNode(cur)) {
      const next = nbrs(cur).find((n) => n !== prev && !edgeDone.has(key(cur, n)));
      if (next === undefined) break;
      edgeDone.add(key(cur, next));
      line.push(next);
      prev = cur;
      cur = next;
    }
    return line;
  };
  for (const i of pixels) if (isNode(i)) for (const n of nbrs(i)) if (!edgeDone.has(key(i, n))) lines.push(walk(i, n));
  for (const i of pixels) for (const n of nbrs(i)) if (!edgeDone.has(key(i, n))) lines.push(walk(i, n));
  // whiskers: a short branch with a free end, while the character keeps longer ones
  const free = (i: number) => nbrs(i).length === 1;
  const keep = lines.filter((l) => l.length >= SPUR || !(free(l[0]) !== free(l[l.length - 1])));
  // a lone dot (a small punctuation mark can thin to one pixel)
  for (const i of pixels) if (!nbrs(i).length) keep.push([i, i]);
  return keep.map((l) => l.map((i) => [i % w, Math.floor(i / w)] as [number, number]));
}

/** Ramer-Douglas-Peucker */
function simplify(p: [number, number][], eps: number): [number, number][] {
  if (p.length < 3) return p;
  const [ax, ay] = p[0];
  const [bx, by] = p[p.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  let far = 0;
  let at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / len;
    if (d > far) {
      far = d;
      at = i;
    }
  }
  if (far <= eps) return [p[0], p[p.length - 1]];
  return [...simplify(p.slice(0, at + 1), eps).slice(0, -1), ...simplify(p.slice(at), eps)];
}

const cache = new Map<string, Strokes>();

/** a character's centre lines, in the stroke font's units */
export function charStrokes(ch: string): Strokes {
  const hit = cache.get(ch);
  if (hit) return hit;
  const S = PX + PAD * 2;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.font = `300 ${PX}px "Inter Tight"`; // (the patched font setter adds the language's sans)
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  // an em box, its baseline about 0.12 em above its foot
  c.fillText(ch, S / 2, PAD + PX * 0.88);
  const img = c.getImageData(0, 0, S, S).data;
  const bits = new Uint8Array(S * S);
  for (let i = 0; i < bits.length; i++) bits[i] = img[i * 4 + 3] > 110 ? 1 : 0;
  thin(bits, S, S);
  const toX = (x: number) => X0 + ((x - PAD) / PX) * (X1 - X0);
  const toY = (y: number) => Y1 - ((y - PAD) / PX) * (Y1 - Y0);
  const out: Strokes = trace(bits, S, S).map((l) => simplify(l, TOLERANCE).map(([x, y]) => [toX(x), toY(y)] as [number, number]));
  cache.set(ch, out);
  return out;
}

/** a stroke font that also answers for the language's characters (English: the font itself, untouched) */
export function withCharStrokes<F extends Record<string, Strokes>>(font: F): F {
  if (!solidScript()) return font;
  return new Proxy(font, {
    get(t, k: string) {
      const g = t[k];
      if (g || typeof k !== 'string' || !hasCJK(k) || [...k].length !== 1) return g;
      return charStrokes(k);
    },
  });
}
