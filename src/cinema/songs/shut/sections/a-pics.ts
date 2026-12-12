import { INK, CLEAR, Picture, type CardSection, type Region, type Ink } from '../../../heroes/sd-cards.ts';
import { project, type WorldOpts } from '../../../heroes/sd-map.ts';
import { blockTextAvoid, lineGlyphs, placeLetters, typeEach, typeScript, typeStep, TYPE_WEIGHT, type GapKind, type Spacing } from './a-font.ts';
import { BLOCK_GLYPHS, BLOCK_ROWS, BLOCK_W, blockLine, drawBlockGlyph } from '../../../heroes/sd-block-alphabet.ts';
import { SEATS } from '../../../heroes/sd-stadium.ts';

/**
 * THE INTRO'S AND V1'S STUNT PICTURES (builder A), drawn at seat resolution with B's card-section helpers
 * (heroes/sd-cards-picture.ts). Each painter draws in APPARENT space (`ap`: x in cells across, y in cells down × the
 * picture's aspect, so shapes come out true as the picture reads from its viewpoint) and knows where the stand's
 * three bands fall in the picture (`Layout`), so a word sits inside one band and the promenade and the balcony cut
 * through the big shapes the way they would in a real stunt. Words come from copy.ts (A_INTRO, A_V1) via the
 * callers; nothing here has its own text except the horse's blanket (A_V1.horse, passed in).
 *
 *   layoutOf(cards, region) → Layout       the picture's size and its bands' apparent y ranges
 *   race(p, L, o)          THE RACE (intro): racers in two lanes charging at the finish banner, one flip frame per beat
 *   labs(p, L, o)          v1's skyline of AI labs: flares, the padlock, the cranes of the others
 *   ramp(p, L, o)          v1's white hats and black hats racing up the same ramp to the same banner
 *   horse(p, L, o)         v1's galloping horse (the AI mind): a 4-frame gallop, loose reins, hands grabbing and missing
 *   bandWords(p, L, band, text, ink, id)   one line of capitals filling one band
 *   wallWind(p, L, o)      over B's world (sd-map paintWorld): one country walled in red bricks, rising; the wind's
 *                          white streamlines crossing every border and the wall
 */

export interface Layout {
  w: number;
  h: number;
  aspect: number;
  /** apparent height (cells × aspect) */
  H: number;
  /** each band's apparent y range [top, bottom] in the picture (band 0 = the lower tier's front … 2 = the balcony) */
  band: [number, number][];
  /** each band's x range in cells where every one of its rows has seats (the bowl curves away, so the balcony's span
   *  in the picture is narrower than the front's): words in a band stay inside it */
  bx: [number, number][];
  /** per band, per picture column: how many of the band's seats fall in it (0 = an aisle or a tunnel: no card) */
  occ: Uint16Array[];
  /** per picture cell: 1 where a seat's card lands (aisles slant across columns in perspective, so this is per cell) */
  cells: Uint8Array;
}

/** where the bands fall in a region's picture (apparent units) */
export function layoutOf(cards: CardSection, R: Region): Layout {
  const m = cards.regionMap(R);
  const band: [number, number][] = [
    [1e9, -1e9],
    [1e9, -1e9],
    [1e9, -1e9],
  ];
  for (let k = 0; k < m.idx.length; k++) {
    const b = SEATS.band[m.idx[k]];
    const y = m.py[k] * m.h * m.aspect;
    band[b][0] = Math.min(band[b][0], y);
    band[b][1] = Math.max(band[b][1], y);
  }
  // a seat's cell spans half a row either side of its centre
  const half = m.aspect * 0.5;
  for (const r of band) {
    r[0] -= half;
    r[1] += half;
  }
  // per row: the x extent of its seats; per band: the intersection of its rows' extents
  const rows = new Map<number, [number, number, number]>();
  for (let k = 0; k < m.idx.length; k++) {
    const row = Math.round(m.py[k] * m.h);
    const x = m.px[k] * m.w;
    const r = rows.get(row) ?? [1e9, -1e9, SEATS.band[m.idx[k]]];
    r[0] = Math.min(r[0], x);
    r[1] = Math.max(r[1], x);
    rows.set(row, r);
  }
  const bx: [number, number][] = [
    [-1e9, 1e9],
    [-1e9, 1e9],
    [-1e9, 1e9],
  ];
  for (const [a, b, bnd] of rows.values()) {
    bx[bnd][0] = Math.max(bx[bnd][0], a);
    bx[bnd][1] = Math.min(bx[bnd][1], b + 1);
  }
  for (const r of bx) if (r[0] < -1e8) r.splice(0, 2, 0, m.w);
  const occ = [0, 1, 2].map(() => new Uint16Array(m.w));
  for (let k = 0; k < m.idx.length; k++) {
    const x = Math.min(m.w - 1, Math.max(0, Math.floor(m.px[k] * m.w)));
    occ[SEATS.band[m.idx[k]]][x]++;
  }
  const cells = new Uint8Array(m.w * m.h);
  for (let k = 0; k < m.idx.length; k++) {
    const x = Math.min(m.w - 1, Math.max(0, Math.floor(m.px[k] * m.w)));
    const y = Math.min(m.h - 1, Math.max(0, Math.floor(m.py[k] * m.h)));
    cells[y * m.w + x] = 1;
  }
  return { w: m.w, h: m.h, aspect: m.aspect, H: m.h * m.aspect, band, bx, occ, cells };
}

type Ctx = CanvasRenderingContext2D;
/** draw in apparent units (x cells across, y apparent cells down) */
function ap(p: Picture, ink: Ink, fn: (c: Ctx) => void, thr = 0.42) {
  p.shape(
    (c, _W, _H, kx) => {
      c.save();
      c.scale(kx, kx);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      fn(c);
      c.restore();
    },
    ink,
    thr,
  );
}
const bandH = (L: Layout, b: number) => L.band[b][1] - L.band[b][0];
const bandMid = (L: Layout, b: number) => (L.band[b][0] + L.band[b][1]) / 2;

/** lines lettered a band each (the thesis) as a-font › typeGroup wants them, so the bands keep one weight: `band(i)`
 *  the i-th line's band */
export const bandLines = (L: Layout, parts: string[], band: (i: number) => number, inset = 1) => parts.map((text, i) => ({ text, rows: bandH(L, band(i)) / L.aspect - 2 * inset, across: L.aspect * TYPE_WEIGHT.wide }));
/** one line of capitals filling one band (inset a row top and bottom); `letters`: set letter by letter round the
 *  aisles (stuntLine) on a wide picture, else (or if that can't fit) aisleSafeText */
export function bandWords(p: Picture, L: Layout, b: number, text: string, ink: Ink, id: string, o: { x0?: number; x1?: number; inset?: number; lines?: number; letters?: boolean } = {}) {
  const inset = o.inset ?? 1;
  const y0 = L.band[b][0] / L.aspect + inset;
  const y1 = L.band[b][1] / L.aspect - inset;
  // inside the band's own span (the balcony is narrower in the picture than the front)
  const m = narrow(p) ? 1 : 2;
  const x0 = Math.max(o.x0 ?? 0, L.bx[b][0]) + m;
  const x1 = Math.min(o.x1 ?? p.w, L.bx[b][1]) - m;
  // a narrow stand drops a phrase's trailing comma (three cards it can't spare; the lyric carries the punctuation)
  const t = narrow(p) ? text.replace(/[,.]$/, '') : text;
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  if (o.letters && !narrow(p) && (o.lines ?? 1) === 1 && stuntLine(p, L, t, box, ink)) return;
  aisleSafeText(p, L, b, t.replace(/\|/g, ''), box, ink, id, o.lines ?? 1);
}

/**
 * THE STUNT DESIGNER'S LINE (wide pictures; the thesis, sweep 2026-10-30 #4). aisleSafeText lets an aisle run
 * through a letter as a gap and a tunnel mouth eat its foot, so the thesis read "IF A▮NVONE", "ANVWH ERE", "B▮UI▮LDS";
 * here the line is set LETTER BY LETTER, as a real stunt is designed round its stand: no letter's box holds an aisle
 * or a tunnel mouth (its whole box is on cards: no stroke split or lost), and the gaps are priced by a-font ›
 * placeLetters (the aisles go to the word gaps and the `|` splits first, a gap with an aisle in it is no wider than
 * the aisle needs, the other gaps even; the letter gap follows the band's thinnest aisle, LINE.even). The letters
 * keep the box's height and widen together over LINE.stretch; each width's layout is priced, plus LINE.size per glyph
 * per unit of stretch narrower than the widest, and the cheapest is drawn. False when nothing fits (the caller falls
 * back to aisleSafeText). Used by v1's thesis (THESIS_LETTERS); 9:16 letters the thesis in seat space (a-font ›
 * seatLine).
 */
export type StuntSpacing = Spacing & {
  stretch: [number, number, number];
  size: number;
  even: number;
  wordGaps: number;
  weight: number;
  threshold: number;
  /** the aisle the letter gap follows: the band's thinnest ('min', the thesis) or the middle one of the aisles whole
   *  inside the span ('median') */
  evenOf?: 'min' | 'median';
  /** false: an empty cell is a hole only with an empty cell straight above or below it, not diagonally (B's chorus
   *  pictures: read from inside the crowd, the far stand's curving front rows step across the picture's rows in
   *  diagonal seams of the seat map, which are no aisle; default true, the thesis) */
  holeDiag?: boolean;
  /** a glyph's width over the line's stretch (default 1): B's chant gives the letters with a closed counter (D, O) a
   *  little more than the others, so the counter stays open at a narrow stretch (round 8) */
  widen?: (ch: string) => number;
};
export const LINE: StuntSpacing = {
  /** the letters' widening over the typeface's own width: [widest, narrowest, step] (under 0.8 the strokes break up
   *  on the card grid) */
  stretch: [2.2, 0.8, 0.05],
  /** what narrower letters cost: per glyph, per unit of stretch below the widest */
  size: 10,
  /** the gap between two letters, in cells (at least; an aisle is 2-10 cells wide over a band from the money shot) */
  gap: 3,
  /** the letter gap as a share of the band's thinnest aisle's width (so an aisle inside a word reads as a letter gap) */
  even: 1.2,
  /** a word gap, in cells (at least), and in letter gaps */
  word: 9,
  wordGaps: 2.2,
  /** the gap before a comma, in cells */
  punct: 1,
  /** a gap with an aisle in it aims at the aisle's width plus this (cells) */
  aisle: 1.5,
  /** what an aisle inside a word costs per cell² of its width, and at a split (`|`) per cell */
  letterCost: 1,
  splitCost: 0.3,
  /** what an aisle costs that leaves one letter alone at a word's end (E|VERYWHERE) */
  lone: 40,
  /** a word gap, or a split holding an aisle, grows past its aim at this price per cell (spare room goes there) */
  slack: 0.5,
  /** a word gap is never narrower than this share of its aim */
  wordMin: 0.8,
  /** how strongly the line is centred in its box (per cell² of imbalance between the margins) */
  centre: 0.04,
  /** the type (as Picture.text's): its weight and the coverage a cell needs to take the ink */
  weight: 900,
  threshold: 0.42,
};
let measurer: CanvasRenderingContext2D | null = null;
/** kana, CJK ideographs and full-width punctuation: a line with any keeps its ink inside the picture (stuntPlan) */
const CJK_LINE = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/;
/** rows a Japanese or Chinese line's ink stays clear of the picture's top and bottom */
const CJK_CLEAR = 0.25;
export function stuntLine(p: Picture, L: Pick<Layout, 'cells'>, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, S: StuntSpacing = LINE): boolean {
  const plan = stuntPlan(p, L, text, box, ink, S);
  plan?.draw();
  return !!plan;
}
/** stuntLine's cheapest layout (its price, and a draw that inks it into p) without drawing it, or null when nothing
 *  fits: B's chorus pictures price a line at several heights (b-pics › standLine) */
export function stuntPlan(p: Picture, L: Pick<Layout, 'cells'>, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, S: StuntSpacing = LINE): { cost: number; draw: () => void; xs: number[]; w: number[]; kinds: GapKind[]; f: number[] } | null {
  const y0 = Math.ceil(box.y),
    y1 = Math.floor(box.y + box.h);
  const rows = y1 - y0;
  const gl = lineGlyphs(text);
  if (rows < 4 || !gl.length) return null;
  measurer ??= document.createElement('canvas').getContext('2d')!;
  const REF = 100;
  // a Japanese or Chinese line takes the weight its rows can carry (a-font › TYPE_WEIGHT); the caps' size is measured
  // at the stunt's own weight either way
  const tw = typeStep(text, rows, p.aspect * TYPE_WEIGHT.wide);
  // and each of its characters the heaviest step it can carry (a-font › TYPE_EACH): measured and drawn at its own
  const tws = gl.map((g) => typeEach(g.ch, tw, rows, p.aspect * TYPE_WEIGHT.wide));
  const font = (px: number, weight = tw?.weight ?? S.weight) => `${weight} ${px}px "Big Shoulders Display"`;
  const fontOf = (px: number, i: number) => font(px, tws[i]?.weight ?? S.weight);
  measurer.font = font(REF, S.weight);
  const cap = measurer.measureText('H').actualBoundingBoxAscent / REF;
  measurer.font = font(REF);
  // a Japanese or Chinese line (round 5): its glyphs stand taller than a capital and hang under the baseline, so at
  // the caps' size they inked past the picture's top and bottom in 16:9 ("が", "造" of the thesis). Such a line keeps
  // the caps' size and baseline while its ink stays inside the picture (a quarter row clear); otherwise it moves up or
  // down, and if it is still too tall it shrinks to the picture's height. Latin lines are untouched.
  let span = cap,
    base = y1;
  if (CJK_LINE.test(text)) {
    let asc = 0,
      desc = 0;
    for (const [i, g] of gl.entries()) {
      measurer.font = fontOf(REF, i);
      const m = measurer.measureText(g.ch);
      asc = Math.max(asc, m.actualBoundingBoxAscent / REF);
      desc = Math.max(desc, m.actualBoundingBoxDescent / REF);
    }
    const lo = CJK_CLEAR,
      hi = p.h - CJK_CLEAR;
    const top = y1 - (asc * rows) / cap,
      bot = y1 + (desc * rows) / cap;
    if (bot - top > hi - lo) {
      span = ((asc + desc) * rows) / (hi - lo);
      base = hi - (desc * rows) / span;
    } else base = y1 + Math.max(0, lo - top) - Math.max(0, bot - hi);
  }
  // metrics at REF px → rows down / cells across at the size whose caps fill the box's rows (stretch 1)
  const toRows = rows / (span * REF),
    toCols = toRows * p.aspect;
  // short letters take the stunt's block capitals (sd-block-alphabet): each pixel on whole cells, the counters open
  const block = rows <= BLOCK_ROWS && blockLine(text);
  const met = gl.map((g, i) => {
    if (block) {
      const cols = BLOCK_GLYPHS[g.ch].length ? BLOCK_GLYPHS[g.ch][0].length : 5;
      return { l: 0, w: (cols / 7) * rows * p.aspect * BLOCK_W, r0: y0, r1: y1 };
    }
    measurer!.font = fontOf(REF, i);
    const m = measurer!.measureText(g.ch);
    // the rows the glyph inks (a comma's tail may hang a row under the box; past that it is just cut)
    const r0 = Math.max(y0, Math.floor(base - m.actualBoundingBoxAscent * toRows + 0.4));
    const r1 = Math.max(r0 + 1, Math.min(y1 + 1, Math.ceil(base + m.actualBoundingBoxDescent * toRows - 0.4)));
    return { l: m.actualBoundingBoxLeft * toCols, w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * toCols, r0, r1 };
  });
  const X0 = Math.max(0, Math.ceil(box.x)),
    X1 = Math.min(p.w, Math.floor(box.x + box.w));
  if (X1 - X0 < 4) return null;
  // the stand's holes: a row with (almost) no cards across the box is a seam of the seat map (two rows of seats fell in
  // one row of cells), not a gap in the stand; an empty cell with an empty cell above or below it (straight or
  // diagonal) is an aisle or a tunnel mouth; a lone empty cell, or a run along one row, is only the seat map (two
  // seats sharing a cell; a curved row stepping across the picture's rows)
  const has = (x: number, y: number) => x >= 0 && x < p.w && y >= 0 && y < p.h && L.cells[y * p.w + x] === 1;
  const seam = new Uint8Array(p.h);
  for (let y = 0; y < p.h; y++) {
    let k = 0;
    for (let x = X0; x < X1; x++) k += has(x, y) ? 1 : 0;
    seam[y] = k < (X1 - X0) * 0.3 ? 1 : 0;
  }
  const E = (x: number, y: number) => y >= 0 && y < p.h && !seam[y] && !has(x, y);
  const diag = S.holeDiag !== false;
  const hole = (x: number, y: number) => E(x, y) && (E(x, y - 1) || E(x, y + 1) || (diag && (E(x - 1, y - 1) || E(x + 1, y - 1) || E(x - 1, y + 1) || E(x + 1, y + 1))));
  // per row range: how many columns before x hold a hole in those rows
  const shut = new Map<string, Int32Array>();
  const shutBefore = (r0: number, r1: number) => {
    const key = `${r0}:${r1}`;
    let s = shut.get(key);
    if (!s) {
      s = new Int32Array(p.w + 2);
      for (let x = 0; x <= p.w; x++) {
        let e = x >= p.w ? 1 : 0;
        for (let y = r0; y < r1 && !e; y++) if (hole(x, y)) e = 1;
        s[x + 1] = s[x] + e;
      }
      shut.set(key, s);
    }
    return s;
  };
  const band = shutBefore(y0, y1);
  const gapOf = (a: number, b: number) => ({ v: b - a, f: band[Math.max(0, b)] - band[Math.min(p.w + 1, Math.max(0, Math.ceil(a)))] });
  const kinds = gl.map((g) => g.kind);
  // the gaps follow the band's aisles: a letter gap about as wide as the gap round its thinnest aisle (`even` of
  // that aisle's width over the band's rows; the wide ones go to the word gaps and splits), so an aisle inside a word
  // reads as an ordinary letter gap, not a word break
  const runs: number[] = [];
  const inner: number[] = [];
  for (let x = X0, a = -1; x <= X1 + 1; x++) {
    const e = x <= X1 && band[x + 1] - band[x] > 0;
    if (e && a < 0) a = x;
    if (!e && a >= 0) {
      runs.push(x - a);
      if (a > X0 && x <= X1) inner.push(x - a);
      a = -1;
    }
  }
  inner.sort((a, b) => a - b);
  const ref = S.evenOf === 'median' && inner.length ? inner[Math.floor(inner.length / 2)] : Math.min(99, ...runs);
  const gap = Math.max(S.gap, S.even * ref);
  const space: Spacing = { ...S, gap, word: Math.max(S.word, S.wordGaps * gap) };
  let best: { xs: number[]; sx: number; cost: number; w: number[] } | null = null;
  const kOf = gl.map((g) => S.widen?.(g.ch) ?? 1);
  for (let sx = S.stretch[0]; sx >= S.stretch[1] - 1e-9; sx -= S.stretch[2]) {
    const w = met.map((m, i) => m.w * sx * kOf[i]);
    const open = (i: number, x: number) => {
      const s = shutBefore(met[i].r0, met[i].r1);
      return x + w[i] <= X1 && s[Math.min(p.w + 1, Math.ceil(x + w[i]))] - s[x] === 0;
    };
    const r = placeLetters(w, kinds, X0, X1, open, gapOf, space);
    if (!r) continue;
    const cost = r.cost + S.size * gl.length * (S.stretch[0] - sx);
    if (!best || cost < best.cost) best = { xs: r.xs, sx, cost, w };
  }
  if (!best) return null;
  const { xs, sx } = best;
  // one pass per weight the line holds (a threshold goes with each ladder step); a Latin line is one pass
  const stepOf = (i: number) => tws[i]?.step ?? -1;
  const passes = block ? [-1] : [...new Set(gl.map((_, i) => stepOf(i)))];
  const draw = () => {
    for (const pass of passes)
      p.shape(
        (c, _W, _H, kx, ky) => {
          if (block) {
            gl.forEach((g, i) => drawBlockGlyph(c, g.ch, xs[i], y0, best!.w[i], rows, kx, ky));
            return;
          }
          c.textBaseline = 'alphabetic';
          gl.forEach((g, i) => {
            if (stepOf(i) !== pass) return;
            c.font = fontOf((rows * ky) / span, i);
            c.setTransform(sx * kOf[i], 0, 0, 1, (xs[i] + sx * kOf[i] * met[i].l) * kx, 0);
            c.fillText(g.ch, 0, base * ky);
          });
          c.setTransform(1, 0, 0, 1, 0, 0);
        },
        ink,
        pass < 0 ? S.threshold : TYPE_WEIGHT.ladder[pass][1],
      );
  };
  // the aisle's width inside each gap (0 before the first glyph)
  const f = xs.map((x, i) => (i ? gapOf(xs[i - 1] + best!.w[i - 1], x).f : 0));
  return { cost: best.cost, draw, xs, w: best.w, kinds, f };
}

/**
 * Lay a line of capitals in band b the way a stunt designer would: the aisles and tunnel mouths are columns with no
 * cards, so a stroke that lands on one would vanish ("IF" reading "F"). The words are laid out on the band's seat
 * columns only (the empty columns squeezed out), then spread back over the stand: an aisle runs through a letter as a
 * gap, as it does in a real stunt, but no stroke is lost.
 */
export function aisleSafeText(p: Picture, L: Layout, b: number, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, id: string, lines = 1) {
  const occ = L.occ[b];
  let mx = 0;
  for (const v of occ) mx = Math.max(mx, v);
  const cols: number[] = [];
  for (let x = 0; x < p.w; x++) if (occ[x] >= mx * 0.3) cols.push(x);
  const before = (x: number) => cols.filter((c) => c < x).length;
  const x0 = before(box.x);
  const x1 = before(box.x + box.w);
  const q = new Picture(cols.length, p.h, p.aspect);
  const B = { x: x0, y: box.y, w: Math.max(1, x1 - x0), h: box.h };
  // a narrow picture (9:16) letters in the block alphabet, a card per pixel (a-font.ts); a wide one in the typeface
  if (narrow(p) && lines === 1) {
    // a cell is an aisle when neither it nor a neighbour has a card (a lone gap is just two seats sharing a cell)
    const has = (x: number, y: number) => x >= 0 && x < p.w && y >= 0 && y < p.h && L.cells[y * p.w + x] === 1;
    const empty = (x: number, y: number) => !has(x, y) && (!has(x - 1, y) || !has(x + 1, y));
    if (blockTextAvoid(p, text, box, ink, empty)) return;
  }
  q.text(text, B, ink, { id, maxLines: lines });
  for (let y = 0; y < q.h; y++)
    for (let j = 0; j < q.w; j++) {
      const v = q.px[y * q.w + j];
      if (v !== CLEAR) p.set(cols[j], y, v);
    }
}

/** a banner's words in two lines across the balcony band (each line half the band: the letters stay big enough);
 *  a single word fills the band */
/** a narrow picture (9:16's slice of the stand: fewer, smaller figures so every one is whole) */
export const narrow = (p: Picture) => p.w < NARROW_W;
/** pictures narrower than this many cards are drawn for 9:16 */
const NARROW_W = 110;
/** the banner's one line (16:9), lettered round the aisles: tight letters, the aisles at the word gaps */
const BANNER_INSET = 0.1;
const BANNER_LINE: StuntSpacing = { ...LINE, gap: 2, even: 0, word: 6, wordGaps: 2.5, stretch: [2.0, 0.8, 0.05], size: 2 };
/**
 * THE BANNER'S PLATE (sweep 10 round 3; 16:9): SMARTER THAN US was white on the chip blue in one-card strokes, and
 * thin bright strokes break up into dots between the cards: the critic read pale blue on blue, the weakest words in
 * the frame, and the banner is the race picture's point. Now a white plate inside the blue (the blue stays as the
 * banner's frame: `trim` rows of it above and below, `side` cells at each end) with the words in black, as a finish
 * gantry's panel: thin DARK strokes close up between the cards instead. `&sdbanner=0`: white on blue, as before.
 * 9:16's one seat-lettered word (SMARTER) is big enough and stays white on blue.
 */
export const BANNER_PLATE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbanner') !== '0', trim: 2.6, side: 3, ink: INK.black };
/**
 * THE BANNER IN BOLD (round 4; `&sdbold=0` shows the before). Three words on the balcony came out in strokes one card
 * wide, about 5 px at 1080p, with the aisles parting T|HAN and U|S: the critic read SMAR TER T HAN U S. The balcony's
 * span holds about a hundred cards, which is 13 letters at one card a stroke or 7 at two. So 16:9 now letters the one
 * word 9:16 always has (`finishShort`, SMARTER) in two-card strokes (`line`: its spacing; the letter gap follows the
 * aisles so an aisle inside the word reads as a gap), black on the white plate, with a thinner blue frame (`trim`,
 * `side`) so the letters get the rows. The board and the lyric carry "than every human alive". 9:16's seat-lettered
 * word, pale blue on blue before, is black on a white plate too (`trimP`, `sideP`).
 */
export const BANNER_BOLD = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sdbold') !== '0',
  trim: 1.4,
  side: 2,
  trimP: 1.6,
  sideP: 1,
  line: { ...LINE, gap: 2, even: 1, stretch: [3.6, 1.6, 0.1], size: 6 } as StuntSpacing,
};
/** the banner's words for a picture: the one word in 9:16 always, and in 16:9 with BANNER_BOLD (in the block capitals:
 *  a Japanese or Chinese banner keeps its sentence) */
export const bannerText = (full: string, short: string, portrait: boolean) => (portrait || (BANNER_BOLD.on && BANNER_PLATE.on && !typeScript(full)) ? short : full);
/** 9:16's seat-lettered word: black on BANNER_BOLD's plate, white on the blue without it */
export const bannerInkP = (short: string): Ink => (BANNER_BOLD.on && BANNER_PLATE.on && !typeScript(short) ? BANNER_PLATE.ink : INK.white);
/** the banner: its blue field over the balcony band from x0 to x1 (cells), 16:9's plate, its words */
export function banner(p: Picture, L: Layout, text: string, id: string, x0: number, x1: number, wx0: number, wx1: number) {
  const y = L.band[2][0] + 0.6 * L.aspect;
  const h = bandH(L, 2) - 1.2 * L.aspect;
  ap(p, INK.chip, (c) => c.fillRect(x0, y, x1 - x0, h));
  const plate = BANNER_PLATE.on;
  // (a Japanese or Chinese banner keeps round 3's: its characters are set in the typeface, where two-card strokes
  // mean nothing and black on white closes a dense character up)
  const bold = plate && BANNER_BOLD.on && !typeScript(text);
  // (a narrow picture's banner words are lettered in seat space by the section: a-font › seatWords; BANNER_BOLD gives
  // them the white plate)
  if (narrow(p)) {
    if (bold) ap(p, INK.white, (c) => c.fillRect(x0 + BANNER_BOLD.sideP, y + BANNER_BOLD.trimP * L.aspect, x1 - x0 - 2 * BANNER_BOLD.sideP, h - 2 * BANNER_BOLD.trimP * L.aspect));
    return;
  }
  const trim = bold ? BANNER_BOLD.trim : BANNER_PLATE.trim;
  const side = bold ? BANNER_BOLD.side : BANNER_PLATE.side;
  if (plate) ap(p, INK.white, (c) => c.fillRect(x0 + side, y + trim * L.aspect, x1 - x0 - 2 * side, h - 2 * trim * L.aspect));
  bannerWords(p, L, text, plate ? BANNER_PLATE.ink : INK.white, id, wx0, wx1);
}
export function bannerWords(p: Picture, L: Layout, text: string, ink: Ink, id: string, x0: number, x1: number) {
  x0 = Math.max(x0, L.bx[2][0] + 2);
  x1 = Math.min(x1, L.bx[2][1] - 2);
  const w = text.split(' ');
  const top = L.band[2][0] / L.aspect + 1.2;
  const bot = L.band[2][1] / L.aspect - 1.2;
  // one word: the whole band (BANNER_BOLD: two-card strokes, letter by letter round the aisles)
  if (w.length === 1) {
    const box = { x: x0, y: top, w: x1 - x0, h: bot - top };
    if (BANNER_BOLD.on && !narrow(p) && !typeScript(text)) {
      const h = Math.min(bot - top - 2 * BANNER_BOLD.trim + 1.6, BLOCK_ROWS);
      if (stuntLine(p, L, text, { x: x0 + BANNER_BOLD.side + 1, y: top + (bot - top - h) / 2, w: x1 - x0 - 2 * BANNER_BOLD.side - 2, h }, ink, BANNER_BOLD.line)) return;
    }
    aisleSafeText(p, L, 2, text, box, ink, `${id}-1`);
    return;
  }
  // a wide stand: one line across the band in the block capitals (sweep 8: two thin lines of type read as a blur)
  if (!narrow(p)) {
    const box = { x: x0, y: top, w: x1 - x0, h: bot - top };
    // the first and last sections' outer aisles lean with the stand's curve: keep the line off them
    const inset = (x1 - x0) * BANNER_INSET;
    // (at most BLOCK_ROWS rows tall: the block capitals' open counters, centred in the band)
    const h = Math.min(bot - top, BLOCK_ROWS);
    if (stuntLine(p, L, text, { x: x0 + inset, y: top + (bot - top - h) / 2, w: x1 - x0 - 2 * inset, h }, ink, BANNER_LINE)) return;
    aisleSafeText(p, L, 2, text.replace(/\|/g, ''), box, ink, `${id}-1`);
    return;
  }
  const half = Math.ceil(w.length / 2);
  const lines = [w.slice(0, half).join(' '), w.slice(half).join(' ')];
  const mid = (top + bot) / 2;
  aisleSafeText(p, L, 2, lines[0], { x: x0, y: top, w: x1 - x0, h: mid - top - 0.4 }, ink, `${id}-1`);
  aisleSafeText(p, L, 2, lines[1], { x: x0, y: mid + 0.4, w: x1 - x0, h: bot - mid - 0.4 }, ink, `${id}-2`);
}

// ---------------------------------------------------------------- figures
/** a sprinter in profile running right (or left: dir −1), feet at (x, yFoot), height s; frame 0/1 alternates the stride */
function runner(c: Ctx, x: number, yFoot: number, s: number, frame: number, dir = 1, lean = 0.18) {
  const hip = { x, y: yFoot - s * 0.5 };
  const sh = { x: x + dir * s * lean, y: yFoot - s * 0.8 };
  const head = { x: sh.x + dir * s * 0.06, y: yFoot - s * 0.92 };
  const w = Math.max(2.2, s * 0.16);
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(hip.x, hip.y);
  c.lineTo(sh.x, sh.y);
  // legs: one driving forward, one kicked back (swapped per frame)
  const f = frame % 2 === 0 ? 1 : -1;
  const knA = { x: hip.x + dir * s * 0.22 * f, y: hip.y + s * 0.2 };
  const ftA = { x: knA.x + dir * s * (f > 0 ? -0.02 : -0.2), y: yFoot - (f > 0 ? 0 : s * 0.12) };
  const knB = { x: hip.x - dir * s * 0.16 * f, y: hip.y + s * 0.24 };
  const ftB = { x: knB.x - dir * s * (f > 0 ? 0.18 : -0.02), y: yFoot - (f > 0 ? s * 0.14 : 0) };
  c.moveTo(hip.x, hip.y);
  c.lineTo(knA.x, knA.y);
  c.lineTo(ftA.x, ftA.y);
  c.moveTo(hip.x, hip.y);
  c.lineTo(knB.x, knB.y);
  c.lineTo(ftB.x, ftB.y);
  // arms swing opposite the legs
  const elA = { x: sh.x + dir * s * 0.16 * f, y: sh.y + s * 0.14 };
  c.moveTo(sh.x, sh.y);
  c.lineTo(elA.x, elA.y);
  c.lineTo(elA.x + dir * s * 0.1, elA.y - s * 0.1 * f);
  const elB = { x: sh.x - dir * s * 0.16 * f, y: sh.y + s * 0.16 };
  c.moveTo(sh.x, sh.y);
  c.lineTo(elB.x, elB.y);
  c.lineTo(elB.x - dir * s * 0.04, elB.y + s * 0.12);
  c.stroke();
  c.beginPath();
  c.arc(head.x, head.y, s * 0.1 + w * 0.15, 0, Math.PI * 2);
  c.fill();
  return head;
}

/** a hat: a cowboy hat's crown and brim centred on (x, y) (the brim line), width s */
function hatShape(c: Ctx, x: number, y: number, s: number) {
  c.beginPath();
  c.ellipse(x, y, s * 0.55, s * 0.12, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(x - s * 0.28, y);
  c.quadraticCurveTo(x - s * 0.3, y - s * 0.42, x - s * 0.1, y - s * 0.42);
  c.lineTo(x, y - s * 0.34);
  c.lineTo(x + s * 0.1, y - s * 0.42);
  c.quadraticCurveTo(x + s * 0.3, y - s * 0.42, x + s * 0.28, y);
  c.closePath();
  c.fill();
}

// ---------------------------------------------------------------- THE RACE (intro)
export interface RaceOpts {
  /** flip frame (one per beat from "race") */
  k: number;
  /** the racers' visors are chip blue (from "AI") */
  visors: boolean;
  /** the finish banner is up (from "smarter") */
  banner: boolean;
  bannerText: string;
}
/** where the finish line stands (fraction of the width) */
export const RACE_FINISH = 0.86;
export function race(p: Picture, L: Layout, o: RaceOpts) {
  const W = p.w;
  // the track: bands 0 and 1 white paper, a black lane line under each lane (black on white reads cleanest)
  p.fill(CLEAR);
  ap(p, INK.white, (c) => c.fillRect(0, L.band[1][0] - 1, W, L.band[0][1] - L.band[1][0] + 2));
  for (const b of [0, 1]) ap(p, INK.black, (c) => c.fillRect(0, L.band[b][1] - 1.2 * L.aspect, W, 1.0 * L.aspect));
  // the finish line: a chequered post across both lanes
  const fx = W * RACE_FINISH;
  ap(p, INK.black, (c) => {
    for (const b of [0, 1]) {
      const [y0, y1] = L.band[b];
      const cell = 2.2 * L.aspect;
      for (let y = y0, i = 0; y < y1; y += cell, i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) c.fillRect(fx + j * 2, y, 2, cell);
    }
  });
  // the racers: three in each lane (two when narrow), staggered, advancing a stride per beat
  const step = (W * RACE_FINISH - 4) / 13.5;
  const heads: { x: number; y: number; s: number; dir: number }[] = [];
  const nr = narrow(p) ? 2 : 3;
  for (const b of [1, 0]) {
    const s = Math.min(bandH(L, b) * 0.9, W * 0.24);
    const yFoot = L.band[b][1] - 1.4 * L.aspect;
    for (let r = 0; r < nr; r++) {
      const start = -s * 0.4 - r * W * (narrow(p) ? 0.34 : 0.22) - (b === 0 ? W * 0.08 : 0);
      const x = Math.min(fx - s * 0.45, start + o.k * step * (1 + 0.04 * r));
      if (x < -s) continue;
      let head = { x: 0, y: 0 };
      ap(p, INK.black, (c) => (head = runner(c, x, yFoot, s, o.k + r, 1)));
      heads.push({ ...head, s, dir: 1 });
    }
  }
  // the visors: a band across the front of each head (chip blue once they're AI)
  if (o.visors)
    ap(p, INK.chip, (c) => {
      for (const h of heads) c.fillRect(h.x - h.s * 0.02, h.y - h.s * 0.05, h.s * 0.16, h.s * 0.08);
    });
  // the finish banner in the balcony band: chip blue (where the race is going: a mind smarter than every human)
  if (o.banner) {
    const [b0, b1] = L.bx[2];
    banner(p, L, o.bannerText, 'intro/finish', b0 + 1, b1 - 1, b0 + 3, b1 - 3);
  }
}

// ---------------------------------------------------------------- THE LABS (v1)
export interface LabsOpts {
  /** 'skyline' → 'flares' (reckless) → 'lock' (the padlock) → 'build' (the others keep building) */
  phase: 'skyline' | 'flares' | 'lock' | 'build';
  /** flip frame within the phase (flares rise, cranes swing, floors go up) */
  k: number;
}
/** the labs: seven blocks across the stand, the middle one (index 3) the reckless one */
const LABS = [
  { x: 0.05, w: 0.13, h: 0.6 },
  { x: 0.24, w: 0.12, h: 0.72 },
  { x: 0.42, w: 0.16, h: 0.66 },
  { x: 0.64, w: 0.12, h: 0.76 },
  { x: 0.82, w: 0.13, h: 0.58 },
];
/** narrow (9:16): three labs, the middle one reckless */
const LABS3 = [
  { x: 0.05, w: 0.24, h: 0.62 },
  { x: 0.37, w: 0.27, h: 0.7 },
  { x: 0.72, w: 0.23, h: 0.76 },
];
/** the reckless one (index into LABS; LABS3's is 1) */
const RECKLESS = 2;
export function labs(p: Picture, L: Layout, o: LabsOpts) {
  const W = p.w;
  const top = L.band[2][0];
  const ground = L.band[0][1];
  const span = ground - top;
  p.fill(INK.white);
  const list = narrow(p) ? LABS3 : LABS;
  const reckless = narrow(p) ? 1 : RECKLESS;
  const extra = (i: number) => (o.phase === 'build' && i !== reckless ? Math.min(3, o.k + 1) * 0.07 : 0);
  const body = (i: number) => {
    const b = list[i];
    const h = (b.h + extra(i)) * span;
    return { x: b.x * W, y: ground - h, w: b.w * W, h };
  };
  // the buildings (black silhouettes on the white paper), their window grids lit (white)
  ap(p, INK.black, (c) => {
    for (let i = 0; i < list.length; i++) {
      const r = body(i);
      c.fillRect(r.x, r.y, r.w, r.h);
      // the roof: a parapet step and a mast
      c.fillRect(r.x + r.w * 0.15, r.y - 2.2 * L.aspect, r.w * 0.5, 2.2 * L.aspect);
      c.fillRect(r.x + r.w * 0.72, r.y - 7 * L.aspect, 1.8, 7 * L.aspect);
    }
  });
  ap(p, INK.white, (c) => {
    for (let i = 0; i < list.length; i++) {
      const r = body(i);
      // three columns of tall lit windows, a floor every 4.5 rows
      const cols = 3;
      for (let y = r.y + 3 * L.aspect; y < ground - 8 * L.aspect; y += 4.5 * L.aspect)
        for (let j = 0; j < cols; j++) c.fillRect(r.x + (r.w * (j + 0.22)) / cols, y, (r.w / cols) * 0.56, 2.2 * L.aspect);
    }
  });
  // a chip-blue chip on every lab's front (they're AI labs): the die with its pins
  ap(p, INK.chip, (c) => {
    for (let i = 0; i < list.length; i++) {
      const r = body(i);
      const s = Math.min(r.w * 0.55, 10);
      const cx = r.x + r.w / 2;
      const cy = ground - 4.5 * L.aspect;
      c.fillRect(cx - s / 2, cy - s * 0.42, s, s * 0.84);
    }
  });
  // the reckless lab's flares: sparks shooting up into the balcony band
  if (o.phase === 'flares') {
    const r = body(reckless);
    ap(p, INK.red, (c) => {
      for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.32;
        const len = (0.35 + 0.25 * ((o.k + j) % 3)) * (r.y - top);
        const x0 = r.x + r.w / 2;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x0, r.y);
        c.lineTo(x0 + Math.cos(a) * len, r.y + Math.sin(a) * len);
        c.stroke();
        c.beginPath();
        c.arc(x0 + Math.cos(a) * len, r.y + Math.sin(a) * len, 2.4, 0, Math.PI * 2);
        c.fill();
      }
    });
  }
  // the padlock snapped shut over it (red: stopped)
  if (o.phase === 'lock' || o.phase === 'build') {
    const r = body(reckless);
    const lw = r.w * 0.86;
    const lh = Math.min(r.h * 0.5, lw * 0.8);
    const lx = r.x + (r.w - lw) / 2;
    const ly = r.y + r.h * 0.42;
    ap(p, INK.white, (c) => {
      c.lineWidth = lw * 0.16;
      c.beginPath();
      c.arc(lx + lw / 2, ly, lw * 0.28, Math.PI, 0);
      c.lineTo(lx + lw / 2 + lw * 0.28, ly + 1);
      c.moveTo(lx + lw / 2 - lw * 0.28, ly);
      c.lineTo(lx + lw / 2 - lw * 0.28, ly + 1);
      c.stroke();
    });
    ap(p, INK.red, (c) => c.fillRect(lx, ly, lw, lh));
    ap(p, INK.white, (c) => {
      c.beginPath();
      c.arc(lx + lw / 2, ly + lh * 0.4, lw * 0.08, 0, Math.PI * 2);
      c.fill();
      c.fillRect(lx + lw / 2 - lw * 0.04, ly + lh * 0.4, lw * 0.08, lh * 0.32);
    });
  }
  // the others keep building: a crane on every other lab, its jib swinging a frame per beat
  if (o.phase === 'build') {
    ap(p, INK.gold, (c) => {
      for (const i of narrow(p) ? [0, 2] : [0, 1, 3, 4]) {
        const r = body(i);
        const mx = r.x + r.w * 0.3;
        const mt = r.y - span * 0.14;
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(mx, r.y);
        c.lineTo(mx, mt);
        const sw = ((o.k + i) % 2 === 0 ? 1 : -1) * 0.25;
        const jx = Math.cos(sw) * r.w * 1.1;
        const jy = Math.sin(sw) * r.w * 0.4;
        c.moveTo(mx - jx * 0.3, mt - jy * 0.3);
        c.lineTo(mx + jx, mt + jy);
        c.moveTo(mx + jx * 0.9, mt + jy * 0.9);
        c.lineTo(mx + jx * 0.9, mt + jy * 0.9 + span * 0.08);
        c.stroke();
      }
    });
  }
}

// ---------------------------------------------------------------- THE RAMP (v1)
export interface RampOpts {
  /** flip frame: the climbers step up a stride per beat */
  k: number;
  bannerText: string;
  /** which side is called out (on "good", on "bad"): its hats flash a frame */
  flash?: 'white' | 'black';
}
/** the nations' colours for the climbers' jerseys: several on each side, never two */
const LEFT_JERSEYS = [INK.gold, INK.green, INK.orange];
const RIGHT_JERSEYS = [INK.violet, INK.gold, INK.green];
export function ramp(p: Picture, L: Layout, o: RampOpts) {
  const W = p.w;
  const top = L.band[2][0];
  const ground = L.band[0][1];
  const apexY = L.band[1][0] - 1;
  // the paper ground, and one black ramp rising from both corners to the same summit in the middle
  p.fill(INK.white);
  const slope = (x: number) => (x < W / 2 ? ground - ((ground - apexY) * x) / (W / 2) : ground - ((ground - apexY) * (W - x)) / (W / 2));
  ap(p, INK.black, (c) => {
    c.beginPath();
    c.moveTo(0, ground + 2);
    c.lineTo(W / 2, apexY);
    c.lineTo(W, ground + 2);
    c.closePath();
    c.fill();
  });
  // the summit: the same banner they all race for
  const [bb0, bb1] = L.bx[2];
  const inset = narrow(p) ? 0.02 : 0.1;
  banner(p, L, o.bannerText, 'v1/ramp-finish', bb0 + (bb1 - bb0) * inset, bb1 - (bb1 - bb0) * inset, bb0 + (bb1 - bb0) * (inset + 0.03), bb1 - (bb1 - bb0) * (inset + 0.03));
  // the climbers: two up each slope (one when narrow, bigger), a stride per beat (never reaching it in the shot)
  const nc = narrow(p) ? 1 : 2;
  const s = Math.min(bandH(L, 1) * 0.92, W * (narrow(p) ? 0.27 : 0.2));
  for (const side of [-1, 1]) {
    const dir = side < 0 ? 1 : -1;
    const jerseys = side < 0 ? LEFT_JERSEYS : RIGHT_JERSEYS;
    for (let r = 0; r < nc; r++) {
      const f = narrow(p) ? Math.min(0.7, 0.42 + o.k * 0.02) : Math.min(0.84, 0.2 + r * 0.36 + o.k * 0.02);
      const x = side < 0 ? (W / 2) * f : W - (W / 2) * f;
      const yFoot = slope(x);
      let head = { x: 0, y: 0 };
      ap(p, jerseys[r], (c) => (head = runner(c, x, yFoot, s, o.k + r, dir, 0.26)));
      // the hat: white on the left, black on the right, each outlined in the other so it reads on its ground
      const hatW = s * 0.62;
      const hx = head.x;
      const hy = head.y - s * 0.06;
      const fill = side < 0 ? INK.white : INK.black;
      const edge = side < 0 ? INK.black : INK.white;
      const lit = o.flash && ((o.flash === 'white' && side < 0) || (o.flash === 'black' && side > 0));
      ap(p, edge, (c) => hatShape(c, hx, hy, hatW * 1.25));
      ap(p, lit ? INK.gold : fill, (c) => hatShape(c, hx, hy, hatW));
    }
  }
}

// ---------------------------------------------------------------- THE HORSE (v1)
export interface HorseOpts {
  /** gallop frame (0..3) */
  k: number;
  /** the hats reach for the reins (and miss) */
  reach: boolean;
  blanket: string;
}
/** the gallop's four frames: [leg angles (rad, from vertical; + = forward) for fore-near, fore-far, hind-near, hind-far], body rise */
const GALLOP: [number[], number][] = [
  [[0.55, 0.25, -0.55, -0.25], 0.0],
  [[-0.1, 0.3, 0.45, 0.1], 0.05],
  [[-0.5, -0.3, 0.15, 0.45], 0.0],
  [[0.2, -0.1, -0.2, 0.5], -0.04],
];
/** 9:16: where the barrel's centre sits on the middle band (a share of its height from the top): the head stays on it */
const NARROW_HORSE_Y = 0.68;
export function horse(p: Picture, L: Layout, o: HorseOpts) {
  const W = p.w;
  const top = L.band[2][0];
  const ground = L.band[0][1] - 1.5 * L.aspect;
  const span = ground - top;
  // Muybridge's horse: a black silhouette on the white paper
  p.fill(INK.white);
  const [legs, rise] = GALLOP[((o.k % 4) + 4) % 4];
  // head to tail is ≈1.95 S: a narrow picture gets a smaller horse, whole
  const S = Math.min(span * 0.62, W * (narrow(p) ? 0.35 : 0.52));
  const cx = W * (narrow(p) ? 0.5 : 0.47);
  // 9:16: the barrel whole on the middle band, the legs on down through the promenade (its gap ate the body and the blanket)
  const by = (narrow(p) ? L.band[1][0] + bandH(L, 1) * NARROW_HORSE_Y : ground - S * 0.62) - rise * S;
  const bw = S * 0.95;
  const bh = S * 0.34;
  // a drawn silhouette (sweep 8: an ellipse and strokes read as a camel): barrel, croup, the neck stretched out in the
  // gallop, a head with its muzzle and ears, mane and tail streaming back; units are the body's length from its centre
  const X = (u: number) => cx + bw * u;
  const Y = (v: number) => by + bw * v;
  const flap = o.k % 2 === 0 ? 1 : -1;
  ap(p, INK.black, (c) => {
    const curve = (a: number, b_: number, c_: number, d: number, e: number, f: number) => c.bezierCurveTo(X(a), Y(b_), X(c_), Y(d), X(e), Y(f));
    c.beginPath();
    c.moveTo(X(0.36), Y(-0.17)); // the withers
    curve(0.18, -0.12, -0.1, -0.13, -0.33, -0.2); // the back to the croup
    curve(-0.45, -0.22, -0.55, -0.14, -0.56, -0.03); // the rump
    curve(-0.57, 0.06, -0.5, 0.14, -0.42, 0.14); // the buttock to the flank
    curve(-0.2, 0.19, 0.1, 0.21, 0.33, 0.15); // the belly
    curve(0.46, 0.12, 0.54, 0.03, 0.56, -0.06); // the chest
    curve(0.62, -0.16, 0.7, -0.27, 0.78, -0.33); // the neck's underside to the throat
    curve(0.85, -0.3, 0.94, -0.24, 1.02, -0.2); // the jaw
    curve(1.07, -0.22, 1.08, -0.28, 1.04, -0.31); // the muzzle
    curve(0.98, -0.38, 0.91, -0.46, 0.83, -0.52); // the face
    c.lineTo(X(0.8), Y(-0.62)); // the ear
    c.lineTo(X(0.75), Y(-0.52));
    curve(0.62, -0.5, 0.48, -0.34, 0.36, -0.17); // the crest
    c.closePath();
    c.fill();
    // the mane, streaming back off the crest
    c.lineCap = 'round';
    c.lineWidth = bw * 0.055;
    for (const [u0, v0, u1, v1] of [[0.72, -0.48, 0.54, -0.56], [0.62, -0.4, 0.44, -0.47], [0.5, -0.29, 0.33, -0.36]]) {
      c.beginPath();
      c.moveTo(X(u0), Y(v0));
      c.lineTo(X(u1), Y(v1 + 0.015 * flap));
      c.stroke();
    }
    // the tail, thick at the dock and tapering out behind
    c.beginPath();
    c.moveTo(X(-0.53), Y(-0.15));
    c.bezierCurveTo(X(-0.7), Y(-0.24), X(-0.86), Y(-0.16 - 0.05 * flap), X(-1.0), Y(-0.02 - 0.06 * flap));
    c.bezierCurveTo(X(-0.86), Y(-0.04 - 0.03 * flap), X(-0.7), Y(-0.04), X(-0.55), Y(-0.03));
    c.closePath();
    c.fill();
    // the legs: a strong forearm or gaskin, a thin cannon, a hoof, each with a bend at the knee or hock
    const hips = [X(0.36), X(0.27), X(-0.34), X(-0.42)];
    const L0 = bw * 0.38;
    legs.forEach((a, i) => {
      const x0 = hips[i];
      const y0 = Y(0.09);
      const kx = x0 + Math.sin(a) * L0;
      const ky = y0 + Math.cos(a) * L0;
      const q = a + (i < 2 ? -0.6 : 0.6) * Math.sign(a || 1) * 0.6;
      const fx = kx + Math.sin(q) * L0 * 0.85;
      const fy = ky + Math.cos(q) * L0 * 0.85;
      c.lineWidth = bw * (i % 2 === 0 ? 0.12 : 0.1);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(kx, ky);
      c.stroke();
      c.lineWidth = bw * 0.065;
      c.beginPath();
      c.moveTo(kx, ky);
      c.lineTo(fx, fy);
      c.stroke();
      c.beginPath();
      c.arc(fx, fy, bw * 0.05, 0, Math.PI * 2);
      c.fill();
    });
  });
  // the blanket: chip blue (the horse is the AI), its letters white
  const bx0 = cx - bw * 0.22;
  const bx1 = cx + bw * 0.2;
  ap(p, INK.chip, (c) => c.fillRect(bx0, by - bh * 0.5, bx1 - bx0, bh * 0.85));
  p.text(o.blanket, { x: bx0 + 1, y: (by - bh * 0.42) / L.aspect, w: bx1 - bx0 - 2, h: (bh * 0.7) / L.aspect }, INK.white, { id: 'v1/horse-blanket', maxLines: 1 });
  // the reins: loose from the bit, flying back over the neck, nobody holding them
  ap(p, INK.red, (c) => {
    c.lineWidth = 1.3;
    const bitX = X(0.98);
    const bitY = Y(-0.27);
    c.beginPath();
    c.moveTo(bitX, bitY);
    c.bezierCurveTo(cx + bw * 0.4, by - bh * (1.6 + 0.3 * flap), cx + bw * 0.1, by - bh * (1.2 - 0.4 * flap), cx - bw * 0.05, by - bh * (1.9 + 0.3 * flap));
    c.stroke();
  });
  // both sides grab for them and miss: a white hat from the left, a black hat (outlined) from the right
  if (o.reach) {
    const s = Math.min(bandH(L, 0) * 0.85, W * 0.2);
    const fy = L.band[0][1] - 0.5 * L.aspect;
    const people: [number, number, Ink, Ink][] = [
      [W * (narrow(p) ? 0.1 : 0.16), 1, INK.white, INK.black],
      [W * (narrow(p) ? 0.9 : 0.8), -1, INK.black, INK.black],
    ];
    for (const [x, dir, hat, edge] of people) {
      ap(p, x < W / 2 ? INK.gold : INK.violet, (c) => {
        c.lineWidth = s * 0.14;
        c.beginPath();
        c.moveTo(x, fy);
        c.lineTo(x + dir * s * 0.1, fy - s * 0.55);
        // the arm reaching up toward the reins, high and short
        c.lineTo(x + dir * s * 0.45, fy - s * 1.15);
        c.stroke();
        c.beginPath();
        c.arc(x + dir * s * 0.1, fy - s * 0.66, s * 0.11, 0, Math.PI * 2);
        c.fill();
      });
      ap(p, edge, (c) => hatShape(c, x + dir * s * 0.1, fy - s * 0.74, s * 0.42));
      ap(p, hat, (c) => hatShape(c, x + dir * s * 0.1, fy - s * 0.74, s * 0.32));
    }
  }
}

// ---------------------------------------------------------------- the map's wall and wind (over B's paintWorld)
export interface WallWindOpts {
  /** 0..1 how high the wall is built (0 = none) */
  wall: number;
  /** the wind's flip frame (−1 = no wind yet) */
  wind: number;
  /** the map's window of the world (B's paintWorld options: lon0, lon1, lat0, lat1) */
  win?: WorldOpts;
}
/** the walled country: an irregular border round a patch of inland Asia (no real country's outline), as
 *  (lon, lat) on B's map */
const WALL_LL: [number, number][] = [
  [53, 47.5], [58, 50.5], [64, 51], [69, 49.5], [75, 50.5], [79, 47], [77.5, 42.5], [72, 39.5], [66, 38], [60, 39.5], [55, 41.5], [52.5, 44.5],
];
export function wallWind(p: Picture, L: Layout, o: WallWindOpts) {
  const W = p.w;
  const H = L.H;
  // B's projection over the picture (cells), then into apparent space
  const pts = WALL_LL.map(([lon, lat]) => project(lon, lat, { x: 0, y: 0, w: p.w, h: p.h }, o.win ?? {})).map(([x, y]) => [x, y * L.aspect] as [number, number]);
  // the wind first (under the wall): white streamlines west to east across every border, dashes marching a step a frame
  if (o.wind >= 0)
    ap(p, INK.white, (c) => {
      c.lineWidth = 1.15;
      for (let i = 0; i < 6; i++) {
        const y0 = H * (0.14 + i * 0.13);
        const ph = o.wind * 0.11 + i * 0.29;
        let pen = false;
        c.beginPath();
        for (let x = 0; x <= W; x += 1) {
          const y = y0 + Math.sin(x * 0.05 + i * 1.7) * H * 0.04;
          const on = (((x / W) * 7 - ph) % 1 + 1) % 1 < 0.6;
          if (on && pen) c.lineTo(x, y);
          else if (on) c.moveTo(x, y);
          pen = on;
        }
        c.stroke();
        // an arrowhead at the front of each dash
        for (let j = 0; j < 7; j++) {
          const x = (((j + ph + 0.6) / 7) % 1) * W;
          const y = y0 + Math.sin(x * 0.05 + i * 1.7) * H * 0.04;
          c.beginPath();
          c.moveTo(x + 2.2, y);
          c.lineTo(x - 1.2, y - 1.6);
          c.lineTo(x - 1.2, y + 1.6);
          c.closePath();
          c.fill();
        }
      }
    });
  if (o.wall > 0) {
    const th = 1.4 + 2.6 * o.wall;
    ap(p, INK.red, (c) => {
      c.lineWidth = th;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.stroke();
    });
    // the brick joints: a white gap every few cards along the wall once it's built up
    if (o.wall > 0.5)
      ap(
        p,
        INK.white,
        (c) => {
          c.lineWidth = th * 0.9;
          c.setLineDash([0.7, 3.3]);
          c.beginPath();
          pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.closePath();
          c.stroke();
        },
        0.55,
      );
  }
}
