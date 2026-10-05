import { CLEAR, Picture, type Ink } from '../../../heroes/sd-cards.ts';

/**
 * THE STUNT'S BLOCK CAPITALS for narrow pictures (builder A). A real card-stunt designer letters on the seat grid,
 * one card per pixel, from a block alphabet, not a typeface: a 5 × 7 grid per letter. 9:16 sees only about 80 seats
 * across the stand, where a typeface rasterised and thresholded onto 8 cards a letter breaks into blobs; this
 * alphabet lands every stroke on whole cards. Each font pixel is `px` cards wide and `py` rows tall (integers), and
 * the word is laid out on the band's seat columns only (the aisles skipped: see a-pics › aisleSafeText).
 *
 *   blockWidth(text, px)                  cards a line needs at a pixel width
 *   blockText(q, text, box, ink, o)       draw into picture q, centred in box (cells), the largest integer pixel size
 *                                         that fits; returns false if even 1 × 1 doesn't fit
 */

const G: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['111', '010', '010', '010', '010', '010', '111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ',': ['00', '00', '00', '00', '00', '01', '10'],
  '.': ['0', '0', '0', '0', '0', '0', '1'],
  '!': ['1', '1', '1', '1', '1', '0', '1'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  "'": ['1', '1', '0', '0', '0', '0', '0'],
  '’': ['1', '1', '0', '0', '0', '0', '0'],
  '-': ['000', '000', '000', '111', '000', '000', '000'],
  ' ': ['00', '00', '00', '00', '00', '00', '00'],
};
const glyph = (ch: string) => G[ch.toUpperCase()] ?? G[' '];
/** columns between letters (in font pixels) */
const GAP = 1;

/** cards a line needs at pixel width px */
export function blockWidth(text: string, px: number) {
  const chars = [...text];
  return chars.reduce((w, ch, i) => w + glyph(ch)[0].length * px + (i < chars.length - 1 ? GAP * px : 0), 0);
}

/** the largest integer pixel size that fits text in box (w cells, h rows); 0 if none */
export function blockFit(text: string, w: number, h: number) {
  let px = Math.floor(w / blockWidth(text, 1));
  let py = Math.floor(h / 7);
  if (px < 1 || py < 1) return { px: 0, py: 0 };
  // keep the letters from going wider than tall as they read (rows look shorter than a card is wide)
  px = Math.min(px, Math.max(1, Math.round(py * 0.75)));
  py = Math.max(1, Math.min(py, px * 3));
  return { px, py };
}

/** draw a line of block capitals into q, centred in box (cells); false if it can't fit */
export function blockText(q: Picture, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink): boolean {
  const { px, py } = blockFit(text, box.w, box.h);
  if (!px) return false;
  const W = blockWidth(text, px);
  let x = Math.round(box.x + (box.w - W) / 2);
  const y0 = Math.round(box.y + (box.h - 7 * py) / 2);
  for (const ch of text) {
    const g = glyph(ch);
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < g[r].length; c++)
        if (g[r][c] === '1') for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) q.set(x + c * px + i, y0 + r * py + j, ink);
    x += g[0].length * px + GAP * px;
  }
  return true;
}

/**
 * The same, laid out the way a stunt designer works round the stand: letter by letter from the left, each letter
 * pushed right until no card of its box falls on an empty cell (an aisle or a tunnel mouth: `empty(x, y)`), so the
 * aisles fall between letters. Tries a few start positions and keeps the most centred layout that fits; false if
 * none does at any size.
 */
export function blockTextAvoid(q: Picture, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, empty: (x: number, y: number) => boolean): boolean {
  const chars = [...text];
  for (let shrink = 0; shrink < 4; shrink++) {
    let { px, py } = blockFit(text, box.w * (0.86 - 0.08 * shrink), box.h);
    if (!px) return false;
    const y0 = Math.round(box.y + (box.h - 7 * py) / 2);
    const H = 7 * py;
    const clear = (x: number, w: number) => {
      for (let y = y0; y < y0 + H; y++) for (let i = 0; i < w; i++) if (empty(x + i, y)) return false;
      return true;
    };
    let best: number[] | null = null;
    let bestBal = 1e9;
    const slack = Math.max(0, box.w - blockWidth(text, px));
    for (let s0 = 0; s0 <= slack; s0++) {
      const xs: number[] = [];
      let x = box.x + s0;
      let ok = true;
      for (const ch of chars) {
        const gw = glyph(ch)[0].length * px;
        if (ch !== ' ') while (x + gw <= box.x + box.w && !clear(x, gw)) x++;
        if (x + gw > box.x + box.w) {
          ok = false;
          break;
        }
        xs.push(x);
        x += gw + GAP * px;
      }
      if (!ok) break;
      const end = x - GAP * px;
      const bal = Math.abs(xs[0] - box.x - (box.x + box.w - end));
      if (bal < bestBal) {
        bestBal = bal;
        best = xs;
      }
    }
    if (best) {
      chars.forEach((ch, k) => {
        const g = glyph(ch);
        for (let r = 0; r < 7; r++)
          for (let c = 0; c < g[r].length; c++)
            if (g[r][c] === '1') for (let j = 0; j < py; j++) for (let i = 0; i < px; i++) q.set(best![k] + c * px + i, y0 + r * py + j, ink);
      });
      return true;
    }
    void px;
  }
  return false;
}

/**
 * Block capitals laid out in SEAT space, the way a stunt's instruction cards are actually written: every row of a
 * band is the list of its seats in the region, left to right as the field sees them, and letter pixel (c, r) is the
 * c-th seat (counting seats only, so the aisles are skipped and never eat a stroke) of the r-th row from the back.
 * Strokes are exactly one card wide in every row. Letters are pushed off the aisles (section boundaries), so an
 * aisle falls between letters. Returns seat → ink for a card layer's `fn` (seats not in a letter: CLEAR).
 *   seats   the region's seats in that band (SEATS indices)
 *   rowOf, uOf, secOf   accessors (the seat map's v-row, u and section)
 *   dir     +1 when increasing u runs left to right as seen from the field side (the far stand), −1 otherwise
 */
/** seat-space words over a band of a card region (the shared accessors for A's sections) */
export function bandSeatWords(idx: ArrayLike<number>, band: number, text: string, ink: Ink, S: { v: ArrayLike<number>; u: ArrayLike<number>; sec: ArrayLike<number>; band: ArrayLike<number> }, inset = 1) {
  const seats = Array.from(idx).filter((x) => S.band[x] === band);
  const m = seatWords(seats, text, ink, { rowOf: (x) => Math.round(S.v[x] * 84), uOf: (x) => S.u[x], secOf: (x) => S.sec[x], inset });
  return (x: number) => m.get(x) ?? CLEAR;
}

export function seatWords(
  seats: ArrayLike<number>,
  text: string,
  ink: Ink,
  o: { rowOf: (i: number) => number; uOf: (i: number) => number; secOf: (i: number) => number; dir?: number; inset?: number },
): Map<number, Ink> {
  const rows = new Map<number, number[]>();
  for (let k = 0; k < seats.length; k++) {
    const i = seats[k];
    const r = o.rowOf(i);
    let a = rows.get(r);
    if (!a) rows.set(r, (a = []));
    a.push(i);
  }
  const dir = o.dir ?? 1;
  const keys = [...rows.keys()].sort((a, b) => b - a); // back row first (the top of the letters)
  for (const k of keys) rows.get(k)!.sort((a, b) => dir * (o.uOf(a) - o.uOf(b)));
  const C = Math.min(...keys.map((k) => rows.get(k)!.length));
  const ref = rows.get(keys[Math.floor(keys.length / 2)])!;
  // the aisles: ordinals where the section changes
  const bnd: number[] = [];
  for (let j = 1; j < C; j++) if (o.secOf(ref[j]) !== o.secOf(ref[j - 1])) bnd.push(j);
  const inset = o.inset ?? 1;
  const H = keys.length - 2 * inset;
  const out = new Map<number, Ink>();
  const chars = [...text];
  for (let shrink = 0; shrink < 3; shrink++) {
    const { px, py } = blockFit(text, (C - 2 - 3 * bnd.length) * (1 - 0.1 * shrink), H);
    if (!px) return out;
    const crosses = (x: number, w: number) => bnd.some((b) => b > x && b < x + w);
    let best: number[] | null = null;
    let bestBal = 1e9;
    const slack = Math.max(0, C - blockWidth(text, px));
    for (let s0 = 1; s0 <= slack; s0++) {
      const xs: number[] = [];
      let x = s0;
      let ok = true;
      for (const ch of chars) {
        const gw = glyph(ch)[0].length * px;
        if (ch !== ' ') while (x + gw <= C && crosses(x, gw)) x++;
        if (x + gw > C - 1) {
          ok = false;
          break;
        }
        xs.push(x);
        x += gw + GAP * px;
      }
      if (!ok) break;
      const bal = Math.abs(xs[0] - (C - (x - GAP * px)));
      if (bal < bestBal) {
        bestBal = bal;
        best = xs;
      }
    }
    if (!best) continue;
    const y0 = inset + Math.floor((H - 7 * py) / 2);
    chars.forEach((ch, k) => {
      const g = glyph(ch);
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < g[r].length; c++) {
          if (g[r][c] !== '1') continue;
          for (let j = 0; j < py; j++) {
            const row = rows.get(keys[y0 + r * py + j]);
            if (!row) continue;
            for (let i = 0; i < px; i++) {
              const seat = row[best![k] + c * px + i];
              if (seat !== undefined) out.set(seat, ink);
            }
          }
        }
    });
    return out;
  }
  return out;
}
void CLEAR;
