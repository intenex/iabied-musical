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

import { BLOCK_GLYPHS as G } from '../../../heroes/sd-block-alphabet.ts';
const glyph = (ch: string) => G[ch.toUpperCase()] ?? G[' '];
/**
 * The alphabet's NARROW cut (4 × 7; M, W, T, I, Q and the marks keep their own): B's 9:16 lines try it last, when a
 * line can't be spaced round the aisles in the 5-wide letters (TO BE CAREFUL: CAREFUL is 41 cards at the tightest,
 * one more than a section's 40, so an aisle had to leave the C alone)
 */
const G4: Record<string, string[]> = {
  A: ['0110', '1001', '1001', '1111', '1001', '1001', '1001'],
  B: ['1110', '1001', '1001', '1110', '1001', '1001', '1110'],
  C: ['0111', '1000', '1000', '1000', '1000', '1000', '0111'],
  D: ['1110', '1001', '1001', '1001', '1001', '1001', '1110'],
  E: ['1111', '1000', '1000', '1110', '1000', '1000', '1111'],
  F: ['1111', '1000', '1000', '1110', '1000', '1000', '1000'],
  G: ['0111', '1000', '1000', '1011', '1001', '1001', '0111'],
  H: ['1001', '1001', '1001', '1111', '1001', '1001', '1001'],
  K: ['1001', '1010', '1100', '1100', '1010', '1001', '1001'],
  L: ['1000', '1000', '1000', '1000', '1000', '1000', '1111'],
  N: ['1001', '1101', '1101', '1011', '1011', '1001', '1001'],
  O: ['0110', '1001', '1001', '1001', '1001', '1001', '0110'],
  P: ['1110', '1001', '1001', '1110', '1000', '1000', '1000'],
  R: ['1110', '1001', '1001', '1110', '1010', '1001', '1001'],
  S: ['0111', '1000', '1000', '0110', '0001', '0001', '1110'],
  U: ['1001', '1001', '1001', '1001', '1001', '1001', '0110'],
  V: ['1001', '1001', '1001', '1001', '1001', '0110', '0110'],
  Y: ['1001', '1001', '1001', '0110', '0010', '0010', '0010'],
  Z: ['1111', '0001', '0010', '0100', '1000', '1000', '1111'],
};
const glyphOf = (ch: string, narrow = false) => (narrow && G4[ch.toUpperCase()]) || glyph(ch);
/** columns between letters (in font pixels) */
const GAP = 1;

// ---------------------------------------------------------------- the stunt designer's spacing (both aspects)
/**
 * HOW A STUNT DESIGNER SPACES A LINE ROUND THE AISLES (the thesis; sweep 2026-10-30 #4). A line is a row of glyphs
 * with a gap before each: a `letter` gap inside a word, a `split` gap where a word may part (`|` in the text, from
 * copy.ts's hints: ANY|ONE reads as one word parted), a `word` gap (a space), a `punct` gap (before a comma).
 * `placeLetters` puts every glyph at a whole column (cell or seat) where `open(i, x)` allows it (its box on cards,
 * never across an aisle) by a dynamic programme over the glyphs' columns that prices each gap:
 *   - a gap with no aisle aims at `gap` (a word gap at `word`, a comma at `punct`);
 *   - a gap with an aisle in it aims at the aisle's own width plus `aisle` (the letters sit close round it), and
 *     costs `letterCost` per unit of aisle width squared inside a word (a wide aisle or a tunnel mouth parts a word
 *     far more than a thin one) or `splitCost` per unit at a split, so the aisles go to the
 *     word gaps and the splits first; one that would leave a single letter alone at a word's end costs `lone`
 *     more; a comma is never parted from its word; a word gap holding an aisle aims at least at the aisle plus two
 *     margins;
 *   - a word gap, or a split holding an aisle, may grow past its aim cheaply (`slack` per unit, where the other
 *     gaps pay the square), so spare room goes there and not between the letters of a word (US · RICHER, not
 *     US RI · CHER); a word gap never shrinks under `wordMin` of its aim (AI TAKES must not read AITAKES);
 *   - the line's margins are kept even (`centre`).
 * `gapOf(a, b)` measures a gap from a glyph's right edge a to the next one's left edge b: its visual width `v` and
 * the aisle width `f` inside it (16:9's pictures count the aisle's empty cells in the gap; 9:16's seat space adds the
 * aisle's apparent width, the stairs having no seats).
 */
export type GapKind = 'start' | 'letter' | 'split' | 'word' | 'punct';
export interface Spacing {
  gap: number;
  word: number;
  punct: number;
  aisle: number;
  letterCost: number;
  splitCost: number;
  lone: number;
  slack: number;
  wordMin: number;
  centre: number;
  /** false: a split holding an aisle keeps to its aim like a letter gap (B's splits are syllables, TREA|TY, where a
   *  wide gap would part the word; the thesis's ANY|ONE may open like a word gap: default true) */
  splitSoft?: boolean;
}
/** the glyphs of a line with `|` split marks and spaces: each glyph's character and the kind of gap before it */
export function lineGlyphs(text: string): { ch: string; kind: GapKind }[] {
  const out: { ch: string; kind: GapKind }[] = [];
  let pending: GapKind = 'letter';
  for (const ch of [...text.toUpperCase()]) {
    if (ch === ' ') pending = 'word';
    else if (ch === '|') pending = pending === 'word' ? 'word' : 'split';
    else {
      out.push({ ch, kind: !out.length ? 'start' : /[,.!?]/.test(ch) ? 'punct' : pending });
      pending = 'letter';
    }
  }
  return out;
}
/** mark where an aisle may part a word: each hint ('ANY|ONE') marks its word wherever the word stands whole in text */
export function markSplits(text: string, hints: readonly string[] = []): string {
  return text
    .split(' ')
    .map((w) => {
      const core = w.replace(/[^A-Za-z’']/g, '');
      const h = hints.find((s) => s.replace(/\|/g, '').toUpperCase() === core.toUpperCase());
      return h ? w.replace(core, h) : w;
    })
    .join(' ');
}
export function placeLetters(
  w: number[],
  kinds: GapKind[],
  X0: number,
  X1: number,
  open: (i: number, x: number) => boolean,
  gapOf: (a: number, b: number) => { v: number; f: number },
  o: Spacing,
): { xs: number[]; cost: number } | null {
  const n = w.length;
  const N = X1 - X0 + 1;
  if (!n || N < 1) return null;
  // a letter gap that would leave one letter alone at either end of its word (or of a split part: E|VERYWHERE,
  // EVERYWHER|E) costs `lone` more when an aisle falls in it
  const lone = kinds.map((k, i) => {
    if (k !== 'letter') return false;
    const letter = (j: number) => kinds[j] !== 'punct';
    let a = 0,
      b = 0;
    for (let j = i - 1; j >= 0; j--) {
      if (letter(j)) a++;
      if (kinds[j] !== 'letter' && kinds[j] !== 'punct') break;
    }
    for (let j = i; j < n && (j === i || kinds[j] === 'letter' || kinds[j] === 'punct'); j++) if (letter(j)) b++;
    return a === 1 || b === 1;
  });
  const price = (i: number, a: number, b: number) => {
    const k = kinds[i];
    const { v, f } = gapOf(a, b);
    if (v < (k === 'punct' ? 0.3 : 1)) return Infinity;
    if (k === 'punct') return f > 0 ? Infinity : (v - o.punct) ** 2;
    // a word gap, or a split holding an aisle, takes spare room cheaply (`slack`): the letters of a word (and of
    // each part of it) stay evenly spaced, and the line's slack goes to the gaps that part it anyway
    const dev = (aim: number, soft: boolean) => (v > aim && soft ? o.slack * (v - aim) : (v - aim) ** 2);
    if (k === 'word') return v < o.word * o.wordMin ? Infinity : dev(Math.max(o.word, f + 2 * o.aisle), true);
    if (f === 0) return dev(o.gap, false);
    return dev(f + o.aisle, k === 'split' && o.splitSoft !== false) + (k === 'split' ? o.splitCost * f : o.letterCost * f * f) + (lone[i] ? o.lone : 0);
  };
  const aimOf = (k: GapKind) => (k === 'word' ? o.word : k === 'punct' ? o.punct : k === 'start' ? 0 : o.gap);
  const ideal = w.reduce((a, v) => a + v, 0) + kinds.reduce((a, k) => a + aimOf(k), 0);
  const margin = (X1 - X0 - ideal) / 2;
  const cost = new Float64Array(n * N).fill(Infinity);
  const from = new Int32Array(n * N).fill(-1);
  for (let x = X0; x <= X1; x++) if (open(0, x)) cost[x - X0] = o.centre * (x - X0 - margin) ** 2;
  for (let i = 1; i < n; i++)
    for (let x = X0; x <= X1; x++) {
      if (!open(i, x)) continue;
      let c = Infinity,
        f = -1;
      for (let xp = X0; xp + w[i - 1] < x; xp++) {
        const cp = cost[(i - 1) * N + xp - X0];
        if (cp === Infinity) continue;
        const v = cp + price(i, xp + w[i - 1], x);
        if (v < c) (c = v), (f = xp);
      }
      cost[i * N + x - X0] = c;
      from[i * N + x - X0] = f;
    }
  let end = -1,
    best = Infinity;
  for (let x = X0; x <= X1; x++) {
    const c = cost[(n - 1) * N + x - X0];
    if (c === Infinity) continue;
    const v = c + o.centre * (X1 - (x + w[n - 1]) - margin) ** 2;
    if (v < best) (best = v), (end = x);
  }
  if (end < 0) return null;
  const xs = new Array<number>(n);
  xs[n - 1] = end;
  for (let i = n - 1; i > 0; i--) xs[i - 1] = from[i * N + xs[i] - X0];
  return { xs, cost: best };
}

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

export type SeatAccess = { rowOf: (i: number) => number; uOf: (i: number) => number; secOf: (i: number) => number; dir?: number; inset?: number };
/** a band's seats as rows (back row first, each left to right as the field sees it), the seats every row has (C) and
 *  the aisles: the ordinals where the section changes */
export function seatRows(seats: ArrayLike<number>, o: SeatAccess) {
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
  return { rows, keys, C, bnd };
}
/** ink each set pixel of block glyphs at seat ordinals xs (rows from y0, pixel size px × py) */
function inkSeats(out: Map<number, Ink>, rows: Map<number, number[]>, keys: number[], chars: string[], xs: number[], y0: number, px: number, py: number, ink: Ink, narrow = false) {
  chars.forEach((ch, k) => {
    const g = glyphOf(ch, narrow);
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] !== '1') continue;
        for (let j = 0; j < py; j++) {
          const row = rows.get(keys[y0 + r * py + j]);
          if (!row) continue;
          for (let i = 0; i < px; i++) {
            const seat = row[xs[k] + c * px + i];
            if (seat !== undefined) out.set(seat, ink);
          }
        }
      }
  });
}

/**
 * 9:16's THESIS LINE in seat space (sweep 2026-10-30 #4): seatWords pushes each letter right past an aisle, which
 * left lone letters and word-like gaps ("ANYWHER E", "E VERYWH ERE"); here the block letters are spaced by
 * placeLetters (SEAT_LINE): no letter across an aisle, the aisles at the word gaps and the `|` splits first (ANY|WHERE
 * reads as one word parted), never one letter left alone, the letters of a word evenly spaced. An aisle has no
 * seats, so a gap holding one is as wide as its seats plus the stairs (SEAT_LINE.stairs, in seats). Falls back to
 * seatWords when nothing fits.
 */
export const SEAT_LINE: Spacing & { stairs: number } = {
  /** seats between two letters, a word gap, before a comma */
  gap: 2,
  word: 5,
  punct: 1,
  /** a gap with an aisle in it aims at the stairs' width plus this (seats) */
  aisle: 0.5,
  /** what an aisle inside a word costs per seat² of the stairs' width; at a split, per seat */
  letterCost: 1,
  splitCost: 0.3,
  /** an aisle that leaves one letter alone at a word's end */
  lone: 40,
  /** a word gap or a split takes spare room at this price per seat */
  slack: 0.5,
  /** a word gap never narrower than this share of its aim */
  wordMin: 0.8,
  /** how strongly the line is centred (per seat² of imbalance) */
  centre: 0.04,
  /** the stairs' apparent width, in seats (an aisle is about this wide from the 9:16 camera) */
  stairs: 4.5,
};
export function seatLine(seats: ArrayLike<number>, text: string, ink: Ink, o: SeatAccess): Map<number, Ink> {
  return seatLineFit(seats, text, ink, o) ?? seatWords(seats, text.replace(/\|/g, ''), ink, o);
}
/** seatLine's layout at a given spacing, or null when the line can't be spaced round the aisles at all. B's chorus
 *  pictures try tighter spacings, a pixel size of at most `f.px` (their letters a card per stroke, as the thesis's)
 *  and the narrow cut (`f.narrow`, G4) before giving up */
export function seatLineFit(seats: ArrayLike<number>, text: string, ink: Ink, o: SeatAccess, sp: Spacing & { stairs: number } = SEAT_LINE, f: { px?: number; narrow?: boolean } = {}): Map<number, Ink> | null {
  return seatLinePlan(seats, text, ink, o, sp, f)?.map ?? null;
}
/** seatLineFit's layout with how many of its aisles fall inside a word: at a split (`splits`) and away from one
 *  (`nonSplit`), so a caller can try another spacing when an aisle parts a word badly */
export function seatLinePlan(
  seats: ArrayLike<number>,
  text: string,
  ink: Ink,
  o: SeatAccess,
  sp: Spacing & { stairs: number } = SEAT_LINE,
  f: { px?: number; narrow?: boolean } = {},
): { map: Map<number, Ink>; nonSplit: number; splits: number } | null {
  if (typeScript(text)) return null;
  const { rows, keys, C, bnd } = seatRows(seats, o);
  const inset = o.inset ?? 1;
  const H = keys.length - 2 * inset;
  const gl = lineGlyphs(text);
  const plain = gl.map((g) => g.ch).join('');
  const fit = blockFit(plain, C - 2, H);
  if (!fit.px) return null;
  const px = Math.min(fit.px, f.px ?? fit.px);
  const py = Math.max(1, Math.min(fit.py, px * 3));
  const w = gl.map((g) => glyphOf(g.ch, f.narrow)[0].length * px);
  const open = (i: number, x: number) => x >= 1 && x + w[i] <= C - 1 && !bnd.some((b) => b > x && b < x + w[i]);
  const gapOf = (a: number, b: number) => {
    const f = bnd.some((d) => d >= a && d <= b) ? sp.stairs : 0;
    return { v: b - a + f, f };
  };
  const r = placeLetters(
    w,
    gl.map((g) => g.kind),
    1,
    C - 1,
    open,
    gapOf,
    sp,
  );
  if (!r) return null;
  const out = new Map<number, Ink>();
  inkSeats(out, rows, keys, gl.map((g) => g.ch), r.xs, inset + Math.floor((H - 7 * py) / 2), px, py, ink, f.narrow);
  let nonSplit = 0,
    splits = 0;
  for (let i = 1; i < gl.length; i++) {
    if (!gapOf(r.xs[i - 1] + w[i - 1], r.xs[i]).f) continue;
    if (gl[i].kind === 'letter') nonSplit++;
    else if (gl[i].kind === 'split') splits++;
  }
  return { map: out, nonSplit, splits };
}

/**
 * 9:16's words in Japanese or Chinese (sweep 9: they have no block glyphs, and every 9:16 stunt word in ja and zh-Hans
 * was blank: the thesis, WHO? and US, the gestures, the garage, the stamp, the bridge). Set in the typeface in seat
 * space, a character to a box pushed right past the aisles as seatWords does (no character across an aisle), as
 * tall as the band allows, centred, each box rasterised and thresholded onto its seats. `row`: a row's apparent
 * height in seat widths (a character's width in seats is its advance × the band's rows × `row`); `gap` seats between
 * characters; `fill` the font's size in the box; `threshold` the ink a seat needs; `minRows` the smallest character
 */
export const TYPE_SEATS = { row: 0.7, gap: 1, fill: 0.92, threshold: 0.42, minRows: 5, K: 6 };
/** text that needs the typeface in seat space (a CJK, kana or full-width character) */
export const typeScript = (text: string) => /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(text);
/**
 * CARD TYPE'S WEIGHT (sweep 10, round 6). A Japanese or Chinese character on a stand is ten to thirteen cards tall,
 * and the stunt's weight (900) draws its strokes about two cards thick: a character with many strokes closed up into
 * a solid block (Chinese 哪 in the thesis's middle band; 賢, 聪, 都 the same way). A stunt designer letters a dense
 * character in thinner strokes, one card each, and keeps one weight through a slogan. So a line in such a script is
 * drawn at the heaviest step of `ladder` (the weight, and the share of a card the ink must cover: thinner strokes
 * need less, or a stroke lying across two cards would drop out) at which no character of it inks more than `clog`
 * of the cards in its own box. Lines set together (the thesis's three bands) share the lightest step any of them
 * needs (typeGroup). Latin lines never come here (they have the block capitals).
 *   ladder  [weight, threshold] from heaviest to lightest
 *   clog    the most of its box a character may ink (哪 at 900 inks 0.87 of it, at 300 on eleven rows 0.57)
 *   wide    how much wider than its own shape a character is taken to stand on a wide picture (stuntPlan stretches)
 *   K       pixels per card of the measuring raster
 * `&sdtype=0` on the page's address: every line at 900 again.
 */
export const TYPE_WEIGHT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdtype') === '0'),
  ladder: [
    [900, 0.42],
    [700, 0.4],
    [500, 0.36],
    [400, 0.32],
    [300, 0.28],
  ] as [number, number][],
  clog: 0.6,
  wide: 1.3,
  K: 6,
};
export type TypeStep = { weight: number; threshold: number; step: number };
const TYPE_DENSE = /[\u3040-\u30ff\u3400-\u9fff]/;
let weighCanvas: HTMLCanvasElement | null = null;
const weighed = new Map<string, number>();
/** the share of its own box (rows × cols cards) a character inks at a ladder step */
function typeInk(ch: string, rows: number, cols: number, step: number): number {
  const key = `${ch}/${rows}/${cols}/${step}`;
  const hit = weighed.get(key);
  if (hit !== undefined) return hit;
  const [weight, thr] = TYPE_WEIGHT.ladder[step];
  const K = TYPE_WEIGHT.K;
  weighCanvas ??= document.createElement('canvas');
  weighCanvas.width = cols * K;
  weighCanvas.height = rows * K;
  const g = weighCanvas.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, cols * K, rows * K);
  g.font = `${weight} 100px "Big Shoulders Display"`;
  const m = g.measureText(ch);
  const iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
    ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  let v = 0;
  if (iw > 1 && ih > 1) {
    const sx = (cols * K) / iw,
      sy = (rows * K) / ih;
    g.setTransform(sx, 0, 0, sy, m.actualBoundingBoxLeft * sx, m.actualBoundingBoxAscent * sy);
    g.fillStyle = '#fff';
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillText(ch, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const d = g.getImageData(0, 0, cols * K, rows * K).data;
    let ink = 0;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        let a = 0;
        for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) a += d[((y * K + j) * cols * K + x * K + i) * 4 + 3];
        if (a / (K * K * 255) >= thr) ink++;
      }
    v = ink / (rows * cols);
  }
  weighed.set(key, v);
  return v;
}
let typeGrouped: TypeStep | null = null;
/**
 * The ladder step for a line whose characters stand `rows` cards tall and about `rows × across` cards wide (`across`:
 * a character's width over its height, in cards), or null for a line with no kana or ideograph (and with the flag
 * off). Inside typeGroup it answers the group's step.
 */
export function typeStep(text: string, rows: number, across: number): TypeStep | null {
  if (!TYPE_WEIGHT.on || !TYPE_DENSE.test(text)) return null;
  if (typeGrouped) return typeGrouped;
  const R = Math.max(4, Math.round(rows)),
    C = Math.max(4, Math.round(rows * across));
  const chars = [...new Set([...text].filter((ch) => TYPE_DENSE.test(ch)))];
  const L = TYPE_WEIGHT.ladder;
  let step = L.length - 1;
  for (let k = 0; k < L.length; k++)
    if (chars.every((ch) => typeInk(ch, R, C, k) <= TYPE_WEIGHT.clog)) {
      step = k;
      break;
    }
  return { weight: L[step][0], threshold: L[step][1], step };
}
/**
 * A LINE'S INK, CHARACTER BY CHARACTER (sweep 10, round 6, second run). With one weight a line, a slogan that holds
 * one dense character was drawn wholly in that character's one-card strokes: the Chinese thesis (若有人 / 不论在哪 /
 * 造出它) stood at 哪's weight, a thin line beside English's capitals. A heavy face for these scripts is drawn the
 * other way: every character carries about the same ink, so one with few strokes has thick ones and a dense one
 * thin ones. So each character takes the heaviest ladder step IT can carry (the same `clog` test as the line's), at
 * most `spread` steps heavier than the line's or the group's own step; the line's step is still the lightest any of
 * its characters needs, so a dense character is drawn exactly as before.
 *   spread   how many ladder steps heavier than the line's a character may go (4 = the whole ladder; 0 = one weight)
 * `&sdeach=0` on the page's address: one weight a line again (round 6's first run); `&sdeach=2` tries a spread.
 */
export const TYPE_EACH = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('sdeach') : null;
  return { on: q !== '0', spread: q && q !== '0' && Number.isFinite(+q) ? +q : 4 };
})();
/** the step one character of a line takes: `line` the line's step (typeStep), `rows` and `across` as typeStep's */
export function typeEach(ch: string, line: TypeStep | null, rows: number, across: number): TypeStep | null {
  if (!line || !TYPE_EACH.on || !TYPE_DENSE.test(ch)) return line;
  const R = Math.max(4, Math.round(rows)),
    C = Math.max(4, Math.round(rows * across));
  const L = TYPE_WEIGHT.ladder;
  let step = line.step;
  for (let k = Math.max(0, line.step - TYPE_EACH.spread); k < line.step; k++)
    if (typeInk(ch, R, C, k) <= TYPE_WEIGHT.clog) {
      step = k;
      break;
    }
  return step === line.step ? line : { weight: L[step][0], threshold: L[step][1], step };
}
/** lines set together keep one weight: the lightest step any of `lines` needs, for every typeStep asked inside `fn` */
export function typeGroup<T>(lines: { text: string; rows: number; across: number }[], fn: () => T): T {
  const prev = typeGrouped;
  typeGrouped = null;
  let g: TypeStep | null = null;
  for (const l of lines) {
    const s = typeStep(l.text, l.rows, l.across);
    if (s && (!g || s.step > g.step)) g = s;
  }
  typeGrouped = g;
  try {
    return fn();
  } finally {
    typeGrouped = prev;
  }
}
let typeCanvas: HTMLCanvasElement | null = null;
function typeSeats(seats: ArrayLike<number>, text: string, ink: Ink, o: SeatAccess): Map<number, Ink> {
  const { rows, keys, C, bnd } = seatRows(seats, o);
  const inset = o.inset ?? 1;
  const H = keys.length - 2 * inset;
  const out = new Map<number, Ink>();
  const chars = [...text.replace(/\|/g, '')];
  typeCanvas ??= document.createElement('canvas');
  const c = typeCanvas.getContext('2d', { willReadFrequently: true })!;
  // the weight the band's rows can carry (TYPE_WEIGHT): a character's ink is about 0.8 of the band tall
  const tw = typeStep(text, H * 0.8, (TYPE_SEATS.row * 0.9) / 0.8);
  // each character at the heaviest step it can carry (TYPE_EACH)
  const tws = chars.map((ch) => typeEach(ch, tw, H * 0.8, (TYPE_SEATS.row * 0.9) / 0.8));
  const font = (px: number, k = -1) => `${(k < 0 ? tw : tws[k])?.weight ?? 900} ${px}px "Big Shoulders Display"`;
  const adv = chars.map((ch, k) => {
    c.font = font(100, k);
    return ch === ' ' ? 0.3 : Math.max(0.3, c.measureText(ch).width / 100);
  });
  const S = TYPE_SEATS;
  const crosses = (x: number, w: number) => bnd.some((b) => b > x && b < x + w);
  for (let hc = H; hc >= S.minRows; hc--) {
    const ws = adv.map((a) => Math.max(1, Math.round(a * hc * S.row)));
    const need = ws.reduce((a, b) => a + b, 0) + S.gap * (chars.length - 1);
    const slack = C - need;
    if (slack < 0) continue;
    let best: number[] | null = null;
    let bestBal = 1e9;
    for (let s0 = 0; s0 <= slack; s0++) {
      const xs: number[] = [];
      let x = s0;
      let ok = true;
      for (let k = 0; k < chars.length; k++) {
        if (chars[k] !== ' ') while (x + ws[k] <= C && crosses(x, ws[k])) x++;
        if (x + ws[k] > C) {
          ok = false;
          break;
        }
        xs.push(x);
        x += ws[k] + S.gap;
      }
      if (!ok) break;
      const bal = Math.abs(xs[0] - (C - (x - S.gap)));
      if (bal < bestBal) {
        bestBal = bal;
        best = xs;
      }
    }
    if (!best) continue;
    const y0 = inset + Math.floor((H - hc) / 2);
    const rowPx = S.K * S.row;
    chars.forEach((ch, k) => {
      if (ch === ' ') return;
      const cw = Math.ceil(ws[k] * S.K),
        chh = Math.ceil(hc * rowPx);
      typeCanvas!.width = cw;
      typeCanvas!.height = chh;
      const g = typeCanvas!.getContext('2d', { willReadFrequently: true })!;
      g.clearRect(0, 0, cw, chh);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      // the em is the box's height; squeezed to the box's width if the advance rounded down
      const size = chh * S.fill;
      g.font = font(size, k);
      const mw = g.measureText(ch).width;
      g.save();
      g.translate(cw / 2, chh / 2);
      if (mw > cw) g.scale(cw / mw, 1);
      g.fillText(ch, 0, 0);
      g.restore();
      const d = g.getImageData(0, 0, cw, chh).data;
      for (let j = 0; j < hc; j++) {
        const row = rows.get(keys[y0 + j]);
        if (!row) continue;
        const ya = Math.floor(j * rowPx),
          yb = Math.max(ya + 1, Math.floor((j + 1) * rowPx));
        for (let i = 0; i < ws[k]; i++) {
          let a = 0,
            n = 0;
          for (let yy = ya; yy < yb && yy < chh; yy++)
            for (let xx = i * S.K; xx < (i + 1) * S.K && xx < cw; xx++) {
              a += d[(yy * cw + xx) * 4 + 3];
              n++;
            }
          if (n && a / n / 255 > (tws[k]?.threshold ?? S.threshold)) {
            const seat = row[best![k] + i];
            if (seat !== undefined) out.set(seat, ink);
          }
        }
      }
    });
    return out;
  }
  return out;
}

export function seatWords(seats: ArrayLike<number>, text: string, ink: Ink, o: SeatAccess): Map<number, Ink> {
  if (typeScript(text)) return typeSeats(seats, text, ink, o);
  const { rows, keys, C, bnd } = seatRows(seats, o);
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
    inkSeats(out, rows, keys, chars, best, inset + Math.floor((H - 7 * py) / 2), px, py, ink);
    return out;
  }
  return out;
}
void CLEAR;
