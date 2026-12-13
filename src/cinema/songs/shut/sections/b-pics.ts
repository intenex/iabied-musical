import { INK, CLEAR, Picture, type Ink, type CardSection, type Region } from '../../../heroes/sd-cards.ts';
import { NATIONS, NATION_COUNT, NATIONS_SPREAD, nationOfSection, drawEmblem, sealPixels } from '../../../heroes/sd-seals.ts';
import { SEATS } from '../../../heroes/sd-stadium.ts';
import { B_CHORUS } from '../copy.ts';
import { LINE, stuntPlan, type StuntSpacing } from './a-pics.ts';
import { SEAT_LINE, lineGlyphs, markSplits, placeLetters, seatLinePlan, seatRows, seatWords, type SeatAccess } from './a-font.ts';

/**
 * THE CHORUS's PICTURES (builder B; chorus1, chorus2; E's chorus 3 may import them). Each painter fills a picture
 * sized for a FAR-stand region with gaps (cards.picture({ u0, u1, from }): 85 rows, A's three bands with the
 * promenade and balcony between them) and lays its content out band by band, the way a real stunt designer works
 * a picture onto three tiers: the stands' bands are the picture's lines. Words come from copy.ts › B_CHORUS.
 *
 *   chantPic(p)                 SHUT / IT / DOWN! (white on red, one word per band)
 *   treatyPic(p) · signaturePic(p) · sealsPic(p, from) · tickPic(p)
 *                               the treaty's page (title, terms), its signature (CLEAR elsewhere: a wipe draws it), the
 *                               nations' seals stamped in a row, the inspector's tick
 *   sealOfSeat(seat)            per-seat ink: every section shows its own nation's seal (A's nationOfSection): a layer
 *                               `fn` for "Every nation" round the whole bowl
 *   pausePic(p) · promisePic(p) · releasePic(p)
 *                               the three companies' gestures ("Not a pause, not a promise, not a press release"); each is
 *                               turned face down with a layer of ink INK.stock (the cards flipped to their blank backs)
 *   letterPic(p, nations)       the sealed envelope (chorus 2), its wax seal in several nations' colours, labelled
 *                               A SOMBERLY WRITTEN LETTER where the address goes
 *   meterPic(p, k)              the power meter, its needle at k (0..1; past 0.7 is the red)
 */

/**
 * the content's span across the far stand (0..1): the 16:9 money shot frames the middle of the straight, so a word
 * or a pictogram stays inside it (the ends of the straight run on as ground); a 9:16 slice is all frame (NARROW)
 */
export const CONTENT: [number, number] = [0.1, 0.9];
export const CONTENT_NARROW: [number, number] = [0.04, 0.96];
/** B's own 16:9 far region (b-chorus FAR_U): the span between the tunnel mouths of bands 0 and 2 */
export const CONTENT_WIDE: [number, number] = [0.2, 0.8];
/** band 1's tunnel mouths open in its front rows (A's tunnelRows [0, 5] of 25): its words keep above them */
const BAND1_TUNNEL = 6 / 25;
/** the picture rows of each band in an 85-row picture over the whole height (v-row 84 at the top) */
export const BANDS_Y: Record<0 | 1 | 2, [number, number]> = { 2: [0, 25], 1: [31, 56], 0: [60, 85] };

/**
 * A picture's LAYOUT: where its region's three bands fall in its rows (measured from the seats: a region read from a
 * high 9:16 camera has its bands elsewhere than one read from the 16:9 platform) and the span of its content across
 * it. Painters read it from the picture (`laidOut(p, layoutOf(cards, region))`); without one they use BANDS_Y and
 * CONTENT.
 */
export interface Layout {
  bands: Record<0 | 1 | 2, [number, number]>;
  /** where words go in each band (band 1 stops above its tunnel mouths) */
  text: Record<0 | 1 | 2, [number, number]>;
  content: [number, number];
  /** a 9:16 slice (narrow: everything a little bigger and nearer the edges) */
  narrow: boolean;
  /** each band's full sections, left to right: [x0, x1] in cells (the aisles lie between them); measured when the
   *  region map carries x (layoutOf), so a painter can keep its letters off the aisles */
  secs?: Record<0 | 1 | 2, [number, number][]>;
  /** per picture cell, 1 where a seat's card lands (measured with `secs`): a wide picture's words are set letter by
   *  letter round the cells with no card (standWords) */
  cells?: Uint8Array;
  /** the caller letters this picture's words in SEAT space (9:16: b-chorus › seatFace): the painters leave them out
   *  of the picture and list them (seatInks) */
  seat?: boolean;
}
/** a section counts (for `secs`) when it has at least this fraction of its band's fullest section's seats */
const SEC_MIN = 0.4;
const LAYOUT = new WeakMap<Picture, Layout>();
export function laidOut<T extends Picture>(p: T, L: Layout): T {
  LAYOUT.set(p, L);
  return p;
}
export const layOf = (p: Picture): Layout => LAYOUT.get(p) ?? { bands: BANDS_Y, text: BANDS_Y, content: CONTENT, narrow: false };
/** measure a region's layout (its seats' bands in picture rows); `narrow` for a 9:16 slice; `seat` when the caller
 *  letters the words in seat space (seatInks) */
export function layoutOf(m: { idx: Int32Array; py: Float32Array; h: number; px?: Float32Array; w?: number }, narrow: boolean, seat = false): Layout {
  const b: Record<0 | 1 | 2, [number, number]> = { 0: [1e9, -1e9], 1: [1e9, -1e9], 2: [1e9, -1e9] };
  for (let k = 0; k < m.idx.length; k++) {
    const band = SEATS.band[m.idx[k]] as 0 | 1 | 2;
    const y = m.py[k] * m.h;
    b[band][0] = Math.min(b[band][0], y);
    b[band][1] = Math.max(b[band][1], y);
  }
  for (const k of [0, 1, 2] as const) b[k] = [Math.floor(b[k][0]), Math.ceil(b[k][1])];
  const text = { ...b, 1: [b[1][0], Math.round(b[1][1] - (b[1][1] - b[1][0]) * BAND1_TUNNEL)] as [number, number] };
  const measured = m.px && m.w ? { secs: sectionsOf(m.idx, m.px, m.w, m.py, m.h), cells: cellsOf(m.px, m.py, m.w, m.h) } : {};
  return { bands: b, text, content: narrow ? CONTENT_NARROW : CONTENT_WIDE, narrow, seat, ...measured };
}
/** 1 in every picture cell a seat's card lands in */
function cellsOf(px: Float32Array, py: Float32Array, w: number, h: number) {
  const cells = new Uint8Array(w * h);
  for (let k = 0; k < px.length; k++) {
    const x = Math.min(w - 1, Math.max(0, Math.floor(px[k] * w)));
    const y = Math.min(h - 1, Math.max(0, Math.floor(py[k] * h)));
    cells[y * w + x] = 1;
  }
  return cells;
}
/** each band's sections in picture cells, left to right (slivers at the region's edges dropped: SEC_MIN). Each is the
 *  span every one of its rows covers (the inner edges: seen in perspective an aisle runs on a slant, so the outer
 *  extent would put letters on it), ignoring the band's top and bottom SEC_TRIM of rows */
const SEC_TRIM = 0.1;
function sectionsOf(idx: Int32Array, px: Float32Array, w: number, py: Float32Array, h: number): Record<0 | 1 | 2, [number, number][]> {
  const out = { 0: [], 1: [], 2: [] } as Record<0 | 1 | 2, [number, number][]>;
  for (const band of [0, 1, 2] as const) {
    const by = new Map<number, { n: number; sx: number; rows: Map<number, [number, number]> }>();
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k];
      if (SEATS.band[i] !== band) continue;
      const b = by.get(SEATS.sec[i]) ?? { n: 0, sx: 0, rows: new Map<number, [number, number]>() };
      b.n++;
      b.sx += px[k];
      const r = Math.round(py[k] * h);
      const e = b.rows.get(r) ?? [1e9, -1e9];
      b.rows.set(r, [Math.min(e[0], px[k]), Math.max(e[1], px[k])]);
      by.set(SEATS.sec[i], b);
    }
    const full = Math.max(0, ...[...by.values()].map((b) => b.n));
    out[band] = [...by.values()]
      .filter((b) => b.n >= full * SEC_MIN)
      .sort((a, b) => a.sx / a.n - b.sx / b.n)
      .map((b) => {
        const rows = [...b.rows.entries()].sort((a, c) => a[0] - c[0]).map(([, e]) => e);
        const cut = Math.floor(rows.length * SEC_TRIM);
        const mid = rows.slice(cut, Math.max(cut + 1, rows.length - cut));
        return [Math.ceil(Math.max(...mid.map((e) => e[0])) * w), Math.floor(Math.min(...mid.map((e) => e[1])) * w)] as [number, number];
      });
  }
  return out;
}
/** a box (cells) inside a band, inset by `ix` cells each side and `iy` rows top and bottom, across [x0, x1] of the
 *  content span (0..1 of it) */
export const bandBox = (p: Picture, band: 0 | 1 | 2, ix = 3, iy = 1.5, x0 = 0, x1 = 1) => {
  const L = layOf(p);
  const [a, b] = L.text[band];
  const c0 = L.content[0] + (L.content[1] - L.content[0]) * x0,
    c1 = L.content[0] + (L.content[1] - L.content[0]) * x1;
  return { x: p.w * c0 + ix, y: a + iy, w: p.w * (c1 - c0) - 2 * ix, h: b - a - 2 * iy };
};
/** x (cells) at fraction f of the content span */
const cxAt = (p: Picture, f: number) => {
  const c = layOf(p).content;
  return p.w * (c[0] + (c[1] - c[0]) * f);
};

// ---------------------------------------------------------------- the stunts' words round the aisles
/**
 * THE STUNTS' WORDS ROUND THE AISLES (sweep 2026-10-31 #48), as the chant and the thesis got: THE TREATY, WE PROMISE /
 * TO BE CAREFUL, FOR IMMEDIATE RELEASE and A SOMBERLY / WRITTEN LETTER were set in the typeface across their band,
 * and the aisles and tunnel mouths ate letters wherever they fell (THE TREA▮TY, PROM▮ISE, REL▮ASE, A S▮MBERLY).
 *  - a wide picture with a measured layout (16:9): set LETTER BY LETTER as the thesis (a-pics › stuntPlan): every
 *    letter's box on cards only, the aisles in the word gaps and at copy.ts's B_CHORUS.splits (syllables) only. These
 *    lines are longer than the thesis's, so their letters keep a tight gap (STAND_LINE) and each line takes the
 *    biggest letters (STAND_ROWS, STAND_STRETCH) at which that holds; the press release's heading takes two bands
 *    (B_CHORUS.releaseTall).
 *  - a 9:16 slice (`seat` set by the caller): the words are left out of the picture and lettered on the band's seats
 *    in the stunt's block capitals (a-font › seatLinePlan, as 9:16's thesis and bridge), over the picture (seatInks);
 *    the caller's layer takes them as `fn` (b-chorus › seatFace).
 * false = the typeface across the band, as before.
 */
const STAND_LETTERS = true;
/** 16:9: the spacing (the thesis's a-pics LINE, but a fixed letter gap of `gap` cells: an aisle inside a word parts it
 *  whatever the gap round it, so these long lines keep their words tight and short and put the aisles in the word
 *  gaps and at the splits, B_CHORUS.splits (syllables: kept to a letter gap's width, not opened like the thesis's
 *  ANY|ONE); an aisle anywhere else inside a word costs `letterCost` per cell² of it; holes only straight up and down
 *  (the far stand's front rows step across the picture's rows in diagonal seams, which are no aisle)) */
const STAND_LINE: StuntSpacing = { ...LINE, gap: 3, even: 0, word: 10, wordGaps: 3, letterCost: 4, splitSoft: false, holeDiag: false };
/** 16:9: the letters' heights tried, from the box's rows down to `min` of them, and their widths (stretch over the
 *  typeface's own). A line takes the layout with the lowest score: each aisle inside a word 1 (`nonSplit` away from a
 *  split), less `size` × its height's share of the box and `width` × its stretch's share of the widest (so a word is
 *  parted once more only for letters about `1 / size` taller, and never off a split while a smaller size avoids it),
 *  plus `cost` × the layout's own price (its gaps off their aims: a line strung out round a stand's curve) */
const STAND_ROWS = { min: 0.5, nonSplit: 10, size: 3.5, width: 0.5, cost: 0.02 };
const STAND_STRETCH = [2.0, 1.8, 1.6, 1.4, 1.2, 1.0, 0.8];
/** 9:16: the seat-space spacings tried in turn, every letter a card per stroke (px 1, as the thesis's): SEAT_LINE's
 *  (splits kept to a letter gap's width, as STAND_LINE's), then the font's one-card letter gap and a narrower word gap,
 *  then that in the alphabet's narrow cut (a-font G4: TO BE CAREFUL); else the plain pushed layout (seatWords) */
const STAND_SEAT: { sp: typeof SEAT_LINE; narrow: boolean }[] = [
  { sp: { ...SEAT_LINE, splitSoft: false }, narrow: false },
  { sp: { ...SEAT_LINE, gap: 1, word: 4, splitSoft: false }, narrow: false },
  { sp: { ...SEAT_LINE, gap: 1, word: 4, splitSoft: false }, narrow: true },
];

/** the words a seat-lettered picture leaves out (band, text with `|` split marks, ink; `span`: lettered only on the
 *  seats in these picture columns, e.g. a sign's or a door's sections) */
interface SeatWord {
  band: 0 | 1 | 2;
  text: string;
  ink: Ink;
  span?: [number, number];
  /** set in the typeface on the seats, letter by letter (the chant's last word: chantSeats), not in block capitals */
  type?: boolean;
  /** chantSeats' type for this word (default CHANT_LETTERS.seat) */
  style?: Partial<SeatType>;
}
const SEAT_WORDS = new WeakMap<Picture, SeatWord[]>();

/** one line of a stunt's words in a band (box in cells): lettered round the aisles (see STAND_LETTERS), else the
 *  typeface as before (`o` as Picture.text's) */
function standWords(p: Picture, band: 0 | 1 | 2, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, id: string, o: { stretch?: number; weight?: number; maxLines?: number; size?: number; sp?: Partial<StuntSpacing> } = {}, span?: [number, number]) {
  const L = layOf(p);
  const t = markSplits(text, B_CHORUS.splits);
  if (STAND_LETTERS && L.seat) {
    let list = SEAT_WORDS.get(p);
    if (!list) SEAT_WORDS.set(p, (list = []));
    list.push({ band, text: t, ink, span });
    return;
  }
  if (STAND_LETTERS && L.cells && !L.narrow && standLine(p, L, band, t, box, ink, o.size ?? STAND_ROWS.size, STAND_ROWS.width, o.sp)) return;
  const { size: _size, sp: _sp, ...to } = o;
  p.text(text, box, ink, { id, ...to });
}

/** 16:9: the line set letter by letter (a-pics › stuntPlan) in the layout STAND_ROWS scores best: the fewest aisles
 *  inside its words for the biggest letters (the span centred on the box before the band's whole sections). False if
 *  nothing fits */
export function standLine(p: Picture, L: Layout, band: 0 | 1 | 2, text: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, sizeWeight = STAND_ROWS.size, widthWeight = STAND_ROWS.width, sp: Partial<StuntSpacing> = {}) {
  const S = L.secs?.[band];
  const c = box.x + box.w / 2;
  const spans: [number, number][] = [];
  if (S?.length) {
    const a = S[0][0],
      b = S[S.length - 1][1] + 1;
    const half = Math.max(box.w / 2, Math.min(c - a, b - c));
    spans.push([c - half, c + half]);
    if (b - a > 2 * half + 2) spans.push([a, b]);
  } else spans.push([box.x, box.x + box.w]);
  const full = Math.floor(box.h);
  // the letters centred on the box, and on the band's rows that run the whole span (a curved stand's back rows stop
  // short of its ends and its front rows of its middle, seen from the pitch: the north end's are an arch)
  const [a, b] = [Math.max(0, Math.floor(spans[spans.length - 1][0])), Math.min(p.w, Math.ceil(spans[spans.length - 1][1]))];
  const count = (y: number) => {
    let n = 0;
    for (let x = a; x < b; x++) n += L.cells![y * p.w + x];
    return n;
  };
  const ys: number[] = [];
  for (let y = Math.ceil(box.y); y < Math.floor(box.y + box.h); y++) ys.push(y);
  const most = Math.max(0, ...ys.map(count));
  const whole = ys.filter((y) => count(y) >= most * 0.9);
  const mids = [box.y + box.h / 2];
  if (whole.length && Math.abs((whole[0] + whole[whole.length - 1] + 1) / 2 - mids[0]) >= 1) mids.push((whole[0] + whole[whole.length - 1] + 1) / 2);
  let fewest: { bad: number; draw: () => void } | null = null;
  for (let rows = full; rows >= Math.max(4, Math.ceil(full * STAND_ROWS.min)); rows--)
    for (const sx of STAND_STRETCH)
      for (const mid of mids)
        for (const [x0, x1] of spans) {
          const y = Math.max(box.y, Math.min(box.y + box.h - rows, mid - rows / 2));
          const plan = stuntPlan(p, { cells: L.cells! }, text, { x: x0, y, w: x1 - x0, h: rows }, ink, { ...STAND_LINE, ...sp, stretch: [sx, sx, 1] });
          if (!plan) continue;
          // the aisles inside words (one away from a split counts more), less the letters' size, plus the layout's price
          const parts = plan.kinds.reduce((n, k, i) => n + (plan.f[i] > 0 ? (k === 'letter' ? STAND_ROWS.nonSplit : k === 'split' ? 1 : 0) : 0), 0);
          const bad = parts - sizeWeight * (rows / full) - widthWeight * (sx / STAND_STRETCH[0]) + STAND_ROWS.cost * plan.cost;
          if (!fewest || bad < fewest.bad - 1e-9) fewest = { bad, draw: plan.draw };
        }
  fewest?.draw();
  return !!fewest;
}

/**
 * 9:16: every seat's ink for a seat-lettered picture (the picture where its region's seats read it, its words
 * lettered over it on their bands' seats), or undefined when it has no words. Each band's words are set on the seats
 * every one of its rows has across the same span of u (so a letter's columns line up row to row) and only on whole
 * rows (a row a tunnel mouth shortens would shift the letters after it), in the first of STAND_SEAT's spacings where
 * no aisle parts a word away from a split (else the one with the fewest).
 */
export function seatInks(cards: CardSection, R: Region, p: Picture): Uint8Array | undefined {
  const words = SEAT_WORDS.get(p);
  if (!words?.length) return undefined;
  const m = cards.regionMap(R);
  const inks = new Uint8Array(SEATS.count).fill(CLEAR);
  for (let q = 0; q < m.idx.length; q++) inks[m.idx[q]] = p.at(m.px[q], m.py[q]);
  // u unwrapped round the region's middle (the north end runs through u 0) and signed to run left to right in the
  // picture (seen from the pitch the north end's u runs the other way)
  let cx = 0,
    cy = 0;
  for (const x of m.idx) (cx += Math.cos(SEATS.u[x] * 2 * Math.PI)), (cy += Math.sin(SEATS.u[x] * 2 * Math.PI));
  const uc = Math.atan2(cy, cx) / (2 * Math.PI);
  const du = (x: number) => ((((SEATS.u[x] - uc) % 1) + 1.5) % 1) - 0.5;
  let mu = 0,
    mx = 0,
    cov = 0;
  for (let q = 0; q < m.idx.length; q++) (mu += du(m.idx[q])), (mx += m.px[q]);
  (mu /= Math.max(1, m.idx.length)), (mx /= Math.max(1, m.idx.length));
  for (let q = 0; q < m.idx.length; q++) cov += (du(m.idx[q]) - mu) * (m.px[q] - mx);
  const dir = cov < 0 ? -1 : 1;
  const uOf = (x: number) => dir * du(x);
  const acc = { rowOf: (x: number) => Math.round(SEATS.v[x] * 84), uOf, secOf: (x: number) => SEATS.sec[x] };
  const cellX = new Map<number, number>();
  for (let q = 0; q < m.idx.length; q++) cellX.set(m.idx[q], m.px[q] * m.w);
  for (const w of words) {
    const all = Array.from(m.idx).filter((x) => SEATS.band[x] === w.band && (!w.span || (cellX.get(x)! >= w.span[0] && cellX.get(x)! <= w.span[1])));
    const rows = new Map<number, number[]>();
    for (const x of all) {
      const r = acc.rowOf(x);
      const a = rows.get(r);
      if (a) a.push(x);
      else rows.set(r, [x]);
    }
    let ua = -1e9,
      ub = 1e9;
    for (const a of rows.values()) {
      let lo = 1e9,
        hi = -1e9;
      for (const x of a) (lo = Math.min(lo, uOf(x))), (hi = Math.max(hi, uOf(x)));
      (ua = Math.max(ua, lo)), (ub = Math.min(ub, hi));
    }
    const span = new Map<number, number[]>();
    for (const [r, a] of rows) span.set(r, a.filter((x) => uOf(x) >= ua - 1e-6 && uOf(x) <= ub + 1e-6));
    const most = Math.max(0, ...[...span.values()].map((a) => a.length));
    const seats = [...span.values()].filter((a) => a.length === most).flat();
    const plain = w.text.replace(/\|/g, '');
    // the first spacing with no aisle inside a word away from a split (else the one with the fewest)
    let best: { map: Map<number, Ink>; nonSplit: number } | null = null;
    const typed = w.type ? chantSeats(seats, w.text, w.ink, acc, w.style) : null;
    for (const t of typed ? [] : STAND_SEAT) {
      if (best && !best.nonSplit) break;
      const plan = seatLinePlan(seats, w.text, w.ink, acc, t.sp, { px: 1, narrow: t.narrow });
      if (plan && (!best || plan.nonSplit < best.nonSplit)) best = plan;
    }
    const out = typed ?? best?.map ?? seatWords(seats, plain, w.ink, acc);
    for (const [seat, k] of out) inks[seat] = k;
  }
  return inks;
}

const FIELD_INK: Record<string, Ink> = { cardGold: INK.gold, cardGreen: INK.green, cardOrange: INK.orange, cardViolet: INK.violet, cardWhite: INK.white };
const fieldInk = (n: number) => FIELD_INK[NATIONS[n].fieldKey] ?? INK.white;
const markInk = (n: number) => FIELD_INK[NATIONS[n].markKey] ?? INK.white;

// ---------------------------------------------------------------- the chant
/** on a measured layout, each chant word keeps its size and band but slides (up to CHANT_SLIDE cells either way) and
 *  narrows (to CHANT_NARROW of its box) to the placing where its strokes lose the least to the aisles: an aisle took
 *  the left arm of SHUT's T in 16:9 ("SHUI", 52.9-53.6 and 64.8-67.0) and split IT's T in 9:16's middle tunnel aisle.
 *  A stroke that crosses an aisle (ink on both sides of it in one row) costs CHANT_SPLIT cells, so the aisles fall in
 *  the gaps between letters. false = each word drawn where its box puts it (before 2026-10-30) */
const CHANT_DODGE = true;
const CHANT_SLIDE = 10;
const CHANT_NARROW = [1, 0.94, 0.88, 0.82, 0.76, 0.7];
const CHANT_SPLIT = 3;

/**
 * THE CHANT'S LAST WORD, LETTER BY LETTER (sweep 10, round 8; `&sddown=0` on the page's address shows the before).
 * DOWN! is the widest of the three words and sits on the lower tier, whose aisles are widest and carry the tunnel
 * mouths. Set in one piece and slid (CHANT_DODGE) it still lost strokes: in 16:9 the O stood hard against an aisle
 * and kept a card-wide left stroke ("D JWN!"); in 9:16 the word was pressed into one section, three-card strokes
 * with one-card counters ("]OWN!"), its "!" alone across the aisle. A caller now asks for one of two settings of a
 * Latin word in `bands` (chantPic's `o`):
 *  - `letters` (a wide picture; the cells of a measured layout): each letter placed on its own (a-pics › stuntPlan:
 *    every letter's box on cards only, so no stroke is split or lost), an aisle may fall between two letters at a
 *    small price, the "!" stays with its word, and the letters with a closed counter take a little more width;
 *  - `seat` (a 9:16 slice, whose picture is too coarse for letters: 76 cells across 70 seats and more): the word is
 *    left out of the picture and set in the same typeface on the tier's SEATS, on its whole sections (chantSeats:
 *    each letter's box a run of seats inside one section, the same score); the caller's layer takes seatInks as `fn`.
 *   bands    the tiers whose word is set this way (0 = the lower tier: DOWN!)
 *   rows     the letters' heights tried, as shares of the tier's rows
 *   stretch  their widths tried, over the typeface's own
 *   counter  the letters with a closed counter and the extra widths tried for them (× the stretch)
 *   size, width, open, aisle, cost   the score: a layout gains `size` per share of the rows, `width` per share of
 *            the widest stretch and `open` per unit of extra counter width, and pays `aisle` for each aisle inside
 *            the word and `cost` × the layout's own price
 *   line     the spacing (a-pics LINE): the chant's weight and threshold, a fixed letter gap, a cheap aisle
 *   seat     9:16: `row` a row's apparent height in seat widths from the slice's camera, `stretch` the widths tried,
 *            `weight` and `threshold` the type (lighter than a picture's: a seat is a whole card, and two-card strokes
 *            keep the counters open), `cost` × the layout's price (a squeezed gap costs more here),
 *            `line` the seat spacing (a-font SEAT_LINE: `gap` seats between two letters, `punct` before the "!"), `K`
 *            the raster's pixels a seat
 * A Japanese or Chinese word keeps the dodge (their ろ！ and 它！ were whole).
 */
const CHANT_LETTERS = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('sddown') !== '0',
  bands: [0] as number[],
  rows: [1, 0.92, 0.84],
  stretch: [2.0, 1.8, 1.6, 1.4, 1.2, 1.0],
  counter: { chars: 'DOQ0', k: [1.3, 1.15, 1] },
  size: 2,
  width: 1,
  open: 0.5,
  aisle: 0.12,
  cost: 0.002,
  line: { ...LINE, weight: 800, threshold: 0.5, gap: 2, even: 0, letterCost: 0.02, lone: 6, centre: 0.02, holeDiag: false } as StuntSpacing,
  seat: { row: 0.95, stretch: [1.6, 1.4, 1.2, 1.1, 1.0, 0.9, 0.8, 0.7], weight: 400, threshold: 0.36, cost: 0.08, line: { ...SEAT_LINE, gap: 3, punct: 2, letterCost: 0.02, lone: 6 }, K: 6 },
};
type SeatType = typeof CHANT_LETTERS.seat;
const CHANT_CJK = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/;
export interface ChantOpts {
  /** a wide picture: the last word letter by letter on these cells (a measured layout: layoutOf); its rows are the
   *  layout's own tier when the picture has none */
  letters?: Layout;
  /** a 9:16 slice: the last word lettered on the seats (the caller reads seatInks) */
  seat?: boolean;
  /** the tiers whose word is set this way in this call (0 = the lower tier; default CHANT_LETTERS.bands). Chorus 3
   *  also asks for 2, the top tier's SHUT (round 9) */
  bands?: number[];
  /** with `seat`: the seat type for these words (default CHANT_LETTERS.seat; chorus 2's 9:16 IT is heavier and wider) */
  seatStyle?: Partial<SeatType>;
}

/** a chant word set letter by letter on its tier's cards (CHANT_LETTERS); false when nothing fits */
function chantLetters(p: Picture, M: Layout, word: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, counterChars: string = CHANT_LETTERS.counter.chars): boolean {
  if (!M.cells) return false;
  const full = Math.floor(box.h);
  let best: { score: number; draw: () => void } | null = null;
  for (const rk of CHANT_LETTERS.rows) {
    const rows = Math.round(full * rk);
    const y = box.y + (box.h - rows) / 2;
    for (const sx of CHANT_LETTERS.stretch)
      for (const k of CHANT_LETTERS.counter.k) {
        const widen = (ch: string) => (counterChars.includes(ch) ? k : 1);
        const plan = stuntPlan(p, { cells: M.cells }, word, { x: box.x, y, w: box.w, h: rows }, ink, { ...CHANT_LETTERS.line, stretch: [sx, sx, 1], widen });
        if (!plan) continue;
        const aisles = plan.f.filter((f) => f > 0).length;
        const score = CHANT_LETTERS.size * rk + (CHANT_LETTERS.width * sx) / CHANT_LETTERS.stretch[0] + CHANT_LETTERS.open * (k - 1) - CHANT_LETTERS.aisle * aisles - CHANT_LETTERS.cost * plan.cost;
        if (!best || score > best.score + 1e-9) best = { score, draw: plan.draw };
      }
  }
  best?.draw();
  return !!best;
}
/** a Latin chant line set as chantLetters sets the chorus's words (every letter on cards only, the "!" with its word),
 *  for another picture's band (d-pics › chantPicture, the quarter's reveal); `counterChars` the letters that may take
 *  the extra width. False for a Japanese or Chinese line, or when nothing fits */
export function chantLine(p: Picture, M: Layout, word: string, box: { x: number; y: number; w: number; h: number }, ink: Ink, counterChars?: string): boolean {
  if (CHANT_CJK.test(word)) return false;
  return chantLetters(p, M, word, box, ink, counterChars);
}
/**
 * 9:16: a chant word in the typeface on a tier's seats (seat → ink), or null when nothing fits. As chantLetters, in
 * seat space: a letter's box is `w` seats of every row (the aisles have no seats, so no stroke is lost; no box crosses
 * one), placed by a-font › placeLetters, and each glyph's ink box is rasterised to fill its seats exactly.
 */
let chantCanvas: HTMLCanvasElement | null = null;
function chantSeats(seats: number[], word: string, ink: Ink, acc: SeatAccess, style: Partial<SeatType> = {}): Map<number, Ink> | null {
  const { rows, keys, C, bnd } = seatRows(seats, acc);
  const H = keys.length - 2;
  const gl = lineGlyphs(word);
  if (H < 6 || !gl.length) return null;
  const S = { ...CHANT_LETTERS.seat, ...style };
  chantCanvas ??= document.createElement('canvas');
  const c = chantCanvas.getContext('2d', { willReadFrequently: true })!;
  const REF = 100;
  const font = `${S.weight} ${REF}px "Big Shoulders Display"`;
  c.font = font;
  const cap = c.measureText('H').actualBoundingBoxAscent / REF;
  const met = gl.map((g) => {
    const m = c.measureText(g.ch);
    return { l: m.actualBoundingBoxLeft / REF, w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / REF };
  });
  const kinds = gl.map((g) => g.kind);
  const gapOf = (a: number, b: number) => {
    const f = bnd.some((d) => d >= a && d <= b) ? S.line.stairs : 0;
    return { v: b - a + f, f };
  };
  let best: { score: number; xs: number[]; ws: number[]; hc: number } | null = null;
  for (const rk of CHANT_LETTERS.rows) {
    const hc = Math.round(H * rk);
    for (const sx of S.stretch)
      for (const k of CHANT_LETTERS.counter.k) {
        const ws = met.map((m, i) => Math.max(2, Math.round((m.w / cap) * hc * S.row * sx * (CHANT_LETTERS.counter.chars.includes(gl[i].ch) ? k : 1))));
        const open = (i: number, x: number) => x >= 1 && x + ws[i] <= C - 1 && !bnd.some((b) => b > x && b < x + ws[i]);
        const r = placeLetters(ws, kinds, 1, C - 1, open, gapOf, S.line);
        if (!r) continue;
        const aisles = r.xs.filter((x, i) => i > 0 && gapOf(r.xs[i - 1] + ws[i - 1], x).f > 0).length;
        const score = CHANT_LETTERS.size * rk + (CHANT_LETTERS.width * sx) / S.stretch[0] + CHANT_LETTERS.open * (k - 1) - CHANT_LETTERS.aisle * aisles - S.cost * r.cost;
        if (!best || score > best.score + 1e-9) best = { score, xs: r.xs, ws, hc };
      }
  }
  if (!best) return null;
  const { xs, ws, hc } = best;
  const out = new Map<number, Ink>();
  const y0 = 1 + Math.floor((H - hc) / 2);
  const K = S.K;
  gl.forEach((g, i) => {
    const cw = ws[i] * K,
      ch = hc * K;
    chantCanvas!.width = cw;
    chantCanvas!.height = ch;
    const q = chantCanvas!.getContext('2d', { willReadFrequently: true })!;
    q.clearRect(0, 0, cw, ch);
    q.fillStyle = '#fff';
    q.textBaseline = 'alphabetic';
    q.font = font;
    // the glyph's ink box onto the box: its caps the box's rows, its width the box's seats
    q.setTransform(cw / (met[i].w * REF), 0, 0, ch / (cap * REF), 0, 0);
    q.fillText(g.ch, met[i].l * REF, cap * REF);
    q.setTransform(1, 0, 0, 1, 0, 0);
    const d = q.getImageData(0, 0, cw, ch).data;
    for (let j = 0; j < hc; j++) {
      const row = rows.get(keys[y0 + j]);
      if (!row) continue;
      for (let x = 0; x < ws[i]; x++) {
        let a = 0;
        for (let yy = j * K; yy < (j + 1) * K; yy++) for (let xx = x * K; xx < (x + 1) * K; xx++) a += d[(yy * cw + xx) * 4 + 3];
        const seat = row[xs[i] + x];
        if (seat !== undefined && a / (K * K * 255) >= S.threshold) out.set(seat, ink);
      }
    }
  });
  return out;
}
/** the picture columns of a tier's whole sections (a section the region's edge cuts, or one the measure could not
 *  span, is left out at the left; the right runs to the picture's edge when its last section did not measure) */
function wholeSpan(p: Picture, L: Layout, band: 0 | 1 | 2): [number, number] {
  const S = L.secs?.[band] ?? [];
  const ok = S.filter(([a, b]) => b - a >= 4);
  if (!ok.length) return [0, p.w];
  const last = S[S.length - 1];
  return [ok[0][0] - 0.5, last[1] - last[0] >= 4 ? last[1] + 1.5 : p.w];
}

export function chantPic(p: Picture, o: ChantOpts = {}) {
  p.fill(INK.red);
  const words = B_CHORUS.chant;
  const L = layOf(p);
  ([2, 1, 0] as const).forEach((band, k) => {
    if (!words[k]) return;
    const box = bandBox(p, band, L.narrow ? 1 : 4, 1);
    if (CHANT_LETTERS.on && (o.bands ?? CHANT_LETTERS.bands).includes(band) && !CHANT_CJK.test(words[k])) {
      if (o.seat) {
        const style = o.seatStyle;
        let list = SEAT_WORDS.get(p);
        if (!list) SEAT_WORDS.set(p, (list = []));
        list.push({ band, text: words[k], ink: INK.white, span: wholeSpan(p, L, band), type: true, ...(style ? { style } : {}) });
        return;
      }
      if (o.letters) {
        // the picture's own tier, or the measured one when the picture carries no layout
        const [a, b] = LAYOUT.has(p) ? L.text[band] : o.letters.text[band];
        if (chantLetters(p, o.letters, words[k], { x: box.x, y: a + 1, w: box.w, h: b - a - 2 }, INK.white)) return;
      }
    }
    // 800, and a cell needs half its area inked: at 25 rows a 900's S closes its counters into an 8
    const to = { weight: 800, threshold: 0.5 };
    const secs = CHANT_DODGE ? L.secs?.[band] : undefined;
    p.text(words[k], secs?.length ? dodgeAisles(p, words[k], box, secs, INK.white, `b/chant/${k}`, to) : box, INK.white, { id: `b/chant/${k}`, ...to });
  });
  return p;
}

/** the box (a slide and a narrowing of `box`) where `word` loses the least to the aisles: inked cells in the columns
 *  outside every one of the band's sections (`secs`, inner edges), plus CHANT_SPLIT for each row where a stroke runs
 *  across an aisle; ties go to the least moved */
function dodgeAisles(p: Picture, word: string, box: { x: number; y: number; w: number; h: number }, secs: [number, number][], ink: Ink, id: string, o: { weight: number; threshold: number }) {
  const seat = new Uint8Array(p.w);
  for (const [a, b] of secs) for (let x = Math.max(0, Math.ceil(a)); x <= Math.min(p.w - 1, Math.floor(b)); x++) seat[x] = 1;
  // the aisles between sections: the last seat column before each and the first after it
  const gaps: [number, number][] = [];
  for (let i = 0; i + 1 < secs.length; i++) gaps.push([Math.floor(secs[i][1]), Math.ceil(secs[i + 1][0])]);
  const y0 = Math.max(0, Math.floor(box.y)),
    y1 = Math.min(p.h, Math.ceil(box.y + box.h));
  let best = { cost: Infinity, box };
  for (const k of CHANT_NARROW)
    for (let dx = -CHANT_SLIDE; dx <= CHANT_SLIDE; dx++) {
      const w = box.w * k;
      const b = { x: box.x + (box.w - w) / 2 + dx, y: box.y, w, h: box.h };
      const q = new Picture(p.w, p.h, p.aspect);
      q.text(word, b, ink, { id: `${id}-try`, ...o });
      let lost = 0,
        all = 0,
        edge = false;
      for (let y = y0; y < y1; y++) {
        const row = y * q.w;
        // a slide that puts ink on the picture's first or last column is clipped there (sweep 9: 9:16's ja "ろ！" and
        // zh-Hans "它！" ran 8 px past the picture's edge)
        if (q.px[row] === ink || q.px[row + q.w - 1] === ink) edge = true;
        for (let x = 0; x < q.w; x++)
          if (q.px[row + x] === ink) {
            all++;
            if (!seat[x]) lost++;
          }
        for (const [l, r] of gaps) if (l >= 0 && r < q.w && q.px[row + l] === ink && q.px[row + r] === ink) lost += CHANT_SPLIT;
      }
      const cost = lost / Math.max(1, all) + 0.002 * Math.abs(dx) + 0.05 * (1 - k) + (edge ? 10 : 0);
      if (cost < best.cost) best = { cost, box: b };
    }
  return best.box;
}

// ---------------------------------------------------------------- the treaty
/** the page: white, THE TREATY over its terms */
export function treatyPic(p: Picture) {
  p.fill(INK.white);
  standWords(p, 2, B_CHORUS.treaty.title, bandBox(p, 2, layOf(p).narrow ? 1 : 10, 2), INK.black, 'b/treaty/title', { stretch: 1.8, maxLines: layOf(p).narrow ? 2 : 1 });
  // the signature line (a black rule) across the bottom of band 1 (the terms are on the scoreboard: SHARED.treaty.line)
  const b1 = bandBox(p, 1, 8, 1);
  const yRule = Math.round(b1.y + b1.h * 0.9);
  p.rect(cxAt(p, 0.03), yRule, cxAt(p, 0.97), yRule + 1, INK.black);
  return p;
}
/** the signature, scrawled over the rule (everything else CLEAR, so a wipe draws it left to right) */
export function signaturePic(p: Picture) {
  const b1 = bandBox(p, 1, 8, 1);
  const y0 = b1.y + b1.h * 0.55,
    y1 = b1.y + b1.h * 0.92;
  p.shape(
    (c, _W, _H, kx, ky) => {
      c.lineWidth = 1.35 * kx;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      const x0 = cxAt(p, 0.08),
        x1 = cxAt(p, 0.92);
      const n = 9;
      c.moveTo(x0 * kx, y1 * ky);
      // a looping hand: a tall first stroke, loops, a long underline flourish
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t;
        const up = i % 2 ? y0 + (y1 - y0) * (0.1 + 0.25 * Math.sin(i * 1.7) ** 2) : y1 - (y1 - y0) * 0.15;
        c.quadraticCurveTo((x - (x1 - x0) / n / 2) * kx, (i % 2 ? y0 : y1) * ky, x * kx, up * ky);
      }
      c.stroke();
    },
    INK.black,
    0.3,
  );
  return p;
}
/** a nation's seal: a disc in its field ink with its emblem in its mark ink (round in apparent space) */
export function seal(p: Picture, n: number, cx: number, cy: number, r: number) {
  // a dark rim first, so a white-field seal still reads on white paper
  p.disc(cx, cy, r + 1.3, INK.black);
  p.disc(cx, cy, r, fieldInk(n));
  p.shape((c, _W, _H, kx, ky) => drawEmblem(c, n, cx * kx, cy * ky, r * 1.25 * kx, '#ffffff'), markInk(n), 0.4);
  return p;
}
/** five nations' seals stamped in a row along band 0 */
export function sealsPic(p: Picture, from = 0, k = 5) {
  const b0 = bandBox(p, 0, 6, 1.5);
  const ns = NATIONS_SPREAD(k, from);
  // r in cells across: the disc must fit the band's apparent height and its slot's width
  const r = Math.min((b0.h * p.aspect) / 2, (b0.w / k / 2) * 0.86) * 0.94 - 1.3;
  ns.forEach((n, i) => seal(p, n, b0.x + (b0.w / k) * (i + 0.5), b0.y + b0.h / 2, r));
  return p;
}
/** the inspector's tick: a big black check over the page's right side (black: red means stop in this film) */
export function tickPic(p: Picture) {
  const B = layOf(p).bands;
  const x0 = cxAt(p, 0.92),
    y0 = (B[1][0] + B[1][1]) / 2;
  const w = layOf(p).narrow ? 2.2 : 3.2;
  p.line(x0 - p.w * 0.04, y0 - 2, x0, y0 + 6, w, INK.black);
  p.line(x0, y0 + 6, x0 + p.w * 0.06, B[2][0] + 6, w, INK.black);
  return p;
}

/** per seat: every section shows its own nation's seal, a disc centred in the section (outside it: CLEAR) */
const SEAL_RY = 10.5;
const SEAL_RX = 14.5;
export function sealOfSeat(seat: number): Ink {
  const sec = SEATS.sec[seat];
  const n = nationOfSection(sec) % NATION_COUNT;
  const dx = SEATS.col[seat] - 20.5,
    dy = 13 - SEATS.row[seat];
  const q = (dx / SEAL_RX) ** 2 + (dy / SEAL_RY) ** 2;
  if (q > 1) return CLEAR;
  const S = 16;
  const pix = sealPixels(n, S);
  const ix = Math.min(S - 1, Math.max(0, Math.floor((dx / SEAL_RX / 0.86 * 0.5 + 0.5) * S)));
  const iy = Math.min(S - 1, Math.max(0, Math.floor((-dy / SEAL_RY / 0.86 * 0.5 + 0.5) * S)));
  return pix[iy * S + ix] ? markInk(n) : fieldInk(n);
}

// ---------------------------------------------------------------- the world's ocean round the map ("breathe")
const fr = (x: number) => x - Math.floor(x);
const h2 = (x: number, y: number) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function vnoise(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy),
    b = h2(ix + 1, iy),
    c = h2(ix, iy + 1),
    d = h2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
/** per seat: the rest of the bowl as the Earth's ocean (sea) with pale swirls of cloud (ice) */
export function oceanOfSeat(seat: number): Ink {
  const u = SEATS.u[seat] * 160,
    v = SEATS.v[seat] * 14;
  const n = vnoise(u * 0.5 + vnoise(u * 0.13, v * 0.4) * 3, v * 1.3) * 0.65 + vnoise(u * 1.7, v * 3.1) * 0.35;
  // pale cloud only (no white: the breath is the white band that runs round it)
  if (n > 0.68) return INK.ice;
  return INK.sea;
}

// ---------------------------------------------------------------- the three gestures
/** the door's span (fractions of the content width) and, in the wide (one-line) layout, BACK SOON's box inside it:
 *  white on the black door, so every letter must stay on the door (round 3: its box ran 0.19-0.81, past the door's
 *  0.25-0.75, and the B and the N fell on white cards and vanished: it read ACK SOO, 60.75 / 113.0 / 166.0) */
const PAUSE_DOOR = { x0: 0.25, x1: 0.75 };
const PAUSE_SUB = { x0: 0.27, x1: 0.73 };
/** wide (16:9 slices), on a measured layout: the door is the two sections either side of the aisle nearest the
 *  middle, BACK in the left one and SOON in the right (PAUSED split PAU | SED the same way on the sign), each word
 *  hugging the aisle like a word space, so no letter lies on an aisle (round 3: ch1's aisles ran through the A and the
 *  N, 61.0); the cells of margin round each word. 9:16's narrow slices keep the fixed spans (BACK / SOON stacked
 *  inside the door when it's narrow). false = the fixed spans everywhere */
const PAUSE_ON_SECTIONS = true;
const PAUSE_MARGIN = 1.5;
/** the two sections either side of the aisle nearest the picture's middle, or null */
function middlePair(p: Picture, S: [number, number][] | undefined, at = p.w / 2): [[number, number], [number, number]] | null {
  if (!S || S.length < 2) return null;
  let best = -1;
  let bd = 1e9;
  for (let i = 0; i + 1 < S.length; i++) {
    const d = Math.abs((S[i][1] + S[i + 1][0]) / 2 - at);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return [S[best], S[best + 1]];
}
/** two words either side of an aisle at one letter size, each hugging it (the stunt's word space) */
function pairWords(p: Picture, L: [number, number], R: [number, number], y: number, h: number, words: [string, string], ink: Ink, id: string, o: { stretch?: number; weight?: number }) {
  const box = (s: [number, number]) => ({ x: s[0] + PAUSE_MARGIN, y, w: s[1] - s[0] - 2 * PAUSE_MARGIN, h });
  const size = Math.min(...words.map((w, k) => p.clone().text(w, box(k ? R : L), ink, { id: `${id}-probe${k}`, ...o }).size));
  const maxRows = size / (6 * p.aspect * 1.35);
  p.text(words[0], box(L), ink, { id: `${id}-0`, ...o, maxRows, align: 'right' });
  p.text(words[1], box(R), ink, { id: `${id}-1`, ...o, maxRows, align: 'left' });
}
/** the door's knob: cells in from its right edge, rows down from band 0's top, radius; `room` cells SOON keeps clear */
const PAUSE_KNOB = { in: 2.4, down: 1.8, r: 1.5, room: 4 };
/** one word lettered inside a section (cells s[0]..s[1]) round its holes, as tall as fits (rows from h down) */
function sectionWord(p: Picture, L: ReturnType<typeof layOf>, word: string, s: [number, number], y: number, h: number, ink: Ink) {
  const full = Math.floor(h);
  for (let rows = full; rows >= Math.max(4, Math.ceil(full * 0.55)); rows--)
    for (const sx of STAND_STRETCH) {
      const plan = stuntPlan(p, { cells: L.cells! }, word, { x: s[0] + PAUSE_MARGIN, y: y + (h - rows) / 2, w: s[1] - s[0] - 2 * PAUSE_MARGIN, h: rows }, ink, { ...STAND_LINE, stretch: [sx, sx, 1] });
      if (plan) return plan;
    }
  return null;
}
/** a lab door with a sign hung on it: PAUSED · BACK SOON */
export function pausePic(p: Picture) {
  p.fill(INK.white);
  // the door: black, down the middle of every band; a knob; the hanger's string from a nail at the top of band 2
  const B = layOf(p).bands;
  const Lay = layOf(p);
  // 9:16 lettered on the seats: the door and the sign on whole sections too (the words go on their seats, aisle to
  // aisle: PAUSED read PA▮SED and BACK SOON lost letters to the slice's aisles), the sign the band's full height
  const seat = STAND_LETTERS && !!Lay.seat;
  const door = PAUSE_ON_SECTIONS && (!Lay.narrow || seat) ? middlePair(p, Lay.secs?.[0]) : null;
  // the sign over band 1's aisle nearest the door's (the bands' aisles need not line up)
  const sign = door ? middlePair(p, Lay.secs?.[1], (door[0][1] + door[1][0]) / 2) : null;
  const x0 = door ? door[0][0] - 1 : cxAt(p, PAUSE_DOOR.x0),
    x1 = door ? door[1][1] + 1 : cxAt(p, PAUSE_DOOR.x1);
  p.rect(x0, 0, x1, p.h, INK.black);
  // the knob at the door's edge, over the words (sweep 9: on the door's face it sat on SOON's N: RACK SCON)
  p.disc(x1 - PAUSE_KNOB.in, B[0][0] + PAUSE_KNOB.down, PAUSE_KNOB.r, INK.gold);
  const nx = (x0 + x1) / 2;
  p.disc(nx, B[2][0] + 4, 1.4, INK.gold);
  p.line(nx, B[2][0] + 4, x0 + (x1 - x0) * 0.12, B[2][1] - 1, 0.9, INK.gold);
  p.line(nx, B[2][0] + 4, x1 - (x1 - x0) * 0.12, B[2][1] - 1, 0.9, INK.gold);
  // the sign hung over band 1: a gold-edged board, PAUSED in gold on black (black ink on a light ground reads as the
  // crowd between the cards from across the field; light on dark reads as cards); under it on the door: BACK SOON
  const b1 = bandBox(p, 1, 0, 1, layOf(p).narrow ? 0.02 : 0.262, layOf(p).narrow ? 0.98 : 0.737);
  if (sign) {
    // the sign over the two sections round band 1's middle aisle: PAU | SED
    const bx0 = sign[0][0] - 1,
      bx1 = sign[1][1] + 1;
    const by0 = seat ? B[1][0] : b1.y,
      by1 = seat ? B[1][1] + 1 : b1.y + b1.h;
    p.rect(bx0, by0, bx1, by1, INK.gold);
    p.rect(bx0 + 2, by0 + 1, bx1 - 2, by1 - 1, INK.black);
    const w = B_CHORUS.pause.sign;
    const k = Math.ceil(w.length / 2);
    if (seat) standWords(p, 1, w, b1, INK.gold, 'b/pause/sign', {}, [bx0 + 2, bx1 - 2]);
    else pairWords(p, [sign[0][0] + 1, sign[0][1]], [sign[1][0], sign[1][1] - 1], b1.y + 1.5, b1.h - 3, [w.slice(0, k), w.slice(k)], INK.gold, 'b/pause/sign', { stretch: 1.4 });
  } else {
    p.rect(b1.x, b1.y, b1.x + b1.w, b1.y + b1.h, INK.gold);
    p.rect(b1.x + 2, b1.y + 1, b1.x + b1.w - 2, b1.y + b1.h - 1, INK.black);
    p.text(B_CHORUS.pause.sign, { x: b1.x + 3, y: b1.y + 1.5, w: b1.w - 6, h: b1.h - 3 }, INK.gold, { id: 'b/pause/sign', stretch: 1.4 });
  }
  const narrow = layOf(p).narrow;
  const sub = B_CHORUS.pause.sub.split(' ');
  if (door && sub.length === 2) {
    const t0 = bandBox(p, 0, 2, 2);
    if (seat) standWords(p, 0, B_CHORUS.pause.sub, t0, INK.white, 'b/pause/sub', {}, [x0, x1]);
    else {
      // 16:9: each word lettered inside its own section round the holes (a tunnel mouth, a seam), right up to the
      // aisle between them (sweep 9: in the typeface an aisle cut SOON's O and BACK lost its spine: RACK SCON)
      const plans = Lay.cells ? [sectionWord(p, Lay, sub[0], [door[0][0], door[0][1]], t0.y, t0.h, INK.white), sectionWord(p, Lay, sub[1], [door[1][0], door[1][1] - PAUSE_KNOB.room], t0.y, t0.h, INK.white)] : [];
      if (plans.length === 2 && plans.every(Boolean)) plans.forEach((pl) => pl!.draw());
      else pairWords(p, door[0], door[1], t0.y, t0.h, [sub[0], sub[1]], INK.white, 'b/pause/sub', { stretch: 1.3, weight: 900 });
    }
  } else p.text(B_CHORUS.pause.sub, bandBox(p, 0, 2, 2, PAUSE_SUB.x0, PAUSE_SUB.x1), INK.white, { id: 'b/pause/sub', stretch: 1.3, weight: 900, maxLines: narrow ? 2 : 1 });
  return p;
}
/** the crossed-fingers hand under WE PROMISE / TO BE CAREFUL: its size (a fraction of band 0's height), how far below
 *  the band's middle it sits (cells), the fingers' length and width and the front finger's white edge (× size) */
const PROMISE_HAND = { size: 0.36, drop: 4, len: 1.45, finger: 0.3, edge: 0.15 };
/** WE PROMISE / TO BE CAREFUL, and the hand behind its back with its fingers crossed */
export function promisePic(p: Picture) {
  p.fill(INK.white);
  const ix = layOf(p).narrow ? 1 : 6;
  standWords(p, 2, B_CHORUS.promise[0], bandBox(p, 2, ix, 1.5, 0.05, 0.95), INK.black, 'b/promise/0', { stretch: 1.6 });
  standWords(p, 1, B_CHORUS.promise[1], bandBox(p, 1, ix, 1.5, 0.05, 0.95), INK.black, 'b/promise/1', { stretch: 1.6 });
  // band 0: a hand held behind a back (a gold jacket's hem across the band), its first two fingers crossed: a black
  // silhouette, the front finger edged in white so the cross reads from across the field (it was a gold blob on white:
  // the polish pass; PROMISE_HAND sizes it)
  const b0 = layOf(p).bands[0];
  const cx = p.w * 0.5,
    cy = (b0[0] + b0[1]) / 2 + PROMISE_HAND.drop;
  p.rect(cxAt(p, 0), b0[0], cxAt(p, 1), b0[0] + 7, INK.gold);
  p.shape(
    (c, _W, _H, kx, ky) => {
      const s = (b0[1] - b0[0]) * PROMISE_HAND.size * ky;
      c.translate(cx * kx, cy * ky);
      const finger = (x0: number, x1: number, edge: boolean) => {
        c.lineCap = 'round';
        if (edge) {
          // the white edge round the front finger, so it reads as crossing over the other
          c.save();
          c.globalCompositeOperation = 'destination-out';
          c.lineWidth = s * (PROMISE_HAND.finger + PROMISE_HAND.edge * 2);
          c.beginPath();
          c.moveTo(x0 * s, 0);
          c.lineTo(x1 * s, -s * PROMISE_HAND.len);
          c.stroke();
          c.restore();
        }
        c.lineWidth = s * PROMISE_HAND.finger;
        c.beginPath();
        c.moveTo(x0 * s, 0);
        c.lineTo(x1 * s, -s * PROMISE_HAND.len);
        c.stroke();
      };
      // the cuff up into the hem, the back of the hand, the curled ring and little fingers as knuckles, the thumb
      c.fillRect(-s * 0.5, s * 0.6, s * 1.0, s * 1.2);
      c.beginPath();
      c.ellipse(0, s * 0.35, s * 0.72, s * 0.62, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(s * 0.42, -s * 0.12, s * 0.2, 0, Math.PI * 2);
      c.arc(s * 0.62, s * 0.08, s * 0.18, 0, Math.PI * 2);
      c.fill();
      c.lineCap = 'round';
      c.lineWidth = s * 0.26;
      c.beginPath();
      c.moveTo(-s * 0.55, s * 0.45);
      c.lineTo(-s * 0.95, -s * 0.05);
      c.stroke();
      // the middle finger, then the index crossed over it
      finger(0.22, -0.32, false);
      finger(-0.22, 0.34, true);
    },
    INK.black,
  );
  return p;
}
/** a press release: FOR IMMEDIATE RELEASE over lines of type */
export function releasePic(p: Picture) {
  p.fill(INK.white);
  const narrow = layOf(p).narrow;
  // lettered round the aisles (both aspects on a measured layout): the heading over two bands (B_CHORUS.releaseTall:
  // one line can't be spaced round the aisles at a legible size), the type under it in the third
  const tall = STAND_LETTERS && (layOf(p).seat || (!!layOf(p).cells && !narrow));
  if (tall) B_CHORUS.releaseTall.forEach((line, k) => standWords(p, (2 - k) as 2 | 1, line, bandBox(p, (2 - k) as 2 | 1, 1, 1), INK.black, `b/release/head${k}`));
  else standWords(p, 2, B_CHORUS.release, bandBox(p, 2, narrow ? 1 : 4, narrow ? 1 : 2, 0.03, 0.97), INK.black, 'b/release/head', { stretch: 1.5, maxLines: narrow ? 2 : 1 });
  for (const band of tall ? ([0] as const) : ([1, 0] as const)) {
    const [a, b] = layOf(p).bands[band];
    for (let y = a + 2, k = 0; y < b - 2; y += 4, k++) {
      const end = 0.98 - ((k * 37 + band * 11) % 23) / 100 - (y + 4 >= b - 2 && band === 0 ? 0.4 : 0);
      p.rect(cxAt(p, 0), y, cxAt(p, end), y + 2, INK.black);
    }
  }
  return p;
}

// ---------------------------------------------------------------- chorus 2: the letter and the meter
/**
 * A sealed envelope: its flap's V across band 2, the wax seal of several nations where the flap meets, and its label
 * where the address goes, big, one line per band: A SOMBERLY / WRITTEN LETTER (B_CHORUS.letterLines)
 */
export function letterPic(p: Picture, nations = NATIONS_SPREAD(5, 2)) {
  p.fill(INK.white);
  const B = layOf(p).bands;
  const narrow = layOf(p).narrow;
  const r = Math.min((B[2][1] - B[2][0]) * 0.42 * p.aspect, p.w * 0.12);
  const tipY = B[2][1] - r / p.aspect - 1;
  p.line(cxAt(p, 0), B[2][0] + 1, p.w / 2, tipY, 1.2, INK.black);
  p.line(cxAt(p, 1), B[2][0] + 1, p.w / 2, tipY, 1.2, INK.black);
  // the wax seal: wedges of several nations' wax round a dark core
  nations.forEach((n, k) => p.ring(p.w / 2, tipY, 0, r, (a) => (Math.floor(((a + Math.PI / 2) / (Math.PI * 2)) * nations.length + 0.5) % nations.length === k ? fieldInk(n) : CLEAR)));
  p.ring(p.w / 2, tipY, 0, r * 0.42, () => INK.black);
  // the label: the picture names itself (the board too)
  B_CHORUS.letterLines.forEach((line, k) => {
    const band = (k === 0 ? 1 : 0) as 0 | 1;
    standWords(p, band, line, bandBox(p, band, narrow ? 1 : 4, 1.5, 0.02, 0.98), INK.black, `b/letter/label${k}`, { stretch: 1.5, maxLines: narrow ? 2 : 1 });
  });
  return p;
}
/**
 * A power meter, its needle at k (0..1; past 0.7 is the red zone), on white paper (a dark ground reads as the crowd
 * between the cards from across the field): a gold dial arc over bands 2 and 1, its last stretch red, ticks, a thick
 * black needle on a hub
 */
/** the gauge's label in band 0 under the dial, black on the paper (16:9 lettered into the picture round the aisles;
 *  9:16 a seat-lettered word: draw it on a CLEAR picture and lay its seats over the meter). Sweep 10 round 3: it was
 *  UNEXPLAINED POWER DRAW, 20 letters squeezed three cards wide each into three sections, which the critic read as
 *  UNEXPLAINEL POWER URPW (and jargon once read). Now one plain word (copy.ts › SHARED.count.powerLabel: HID|DEN, a syllable to a
 *  section either side of the middle aisle), as big as the band's whole rows (`size`: how much a taller letter is worth against one more aisle at a
 *  syllable, b-pics › STAND_ROWS.size; `sp`: its own tighter gaps, cells, so the letters take the room), and the dial carries a lightning bolt so it reads as a POWER meter without
 *  the word (`bolt`: its height in dial radii, its centre from the hub in dial radii, x and up) */
export const METER_LABEL = { size: 7, sp: { gap: 2, word: 6, wordGaps: 2.5 } as Partial<StuntSpacing>, bolt: { h: 0.36, x: -0.33, up: 0.25 } };
export function meterLabel(p: Picture) {
  const narrow = layOf(p).narrow || !!layOf(p).seat;
  standWords(p, 0, narrow ? B_CHORUS.meterLabelP : B_CHORUS.meterLabel, bandBox(p, 0, narrow ? 1 : 6, 1.5, 0.05, 0.95), INK.black, 'b/meter/label', { stretch: 1.6, size: METER_LABEL.size, sp: METER_LABEL.sp });
  return p;
}
export function meterPic(p: Picture, k: number, onPaper = false) {
  // (`onPaper`: p is already the paper, its label lettered: meterLabel)
  if (!onPaper) p.fill(INK.white);
  const B = layOf(p).bands;
  const cx = p.w / 2,
    cy = B[1][1] - 1;
  const R = Math.min(p.w * (layOf(p).narrow ? 0.46 : 0.34), (cy - B[2][0] - 1.5) * p.aspect);
  // the dial: a thick arc (angles π..2π as drawn: left → over the top → right), gold, then red past 0.7
  p.ring(cx, cy, R * 0.66, R, (a) => {
    if (a < Math.PI) return CLEAR;
    return (a - Math.PI) / Math.PI > 0.7 ? INK.red : INK.gold;
  });
  // ticks every tenth across the arc
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (Math.PI * i) / 10;
    p.line(cx + Math.cos(a) * R * 0.66, cy + (Math.sin(a) * R * 0.66) / p.aspect, cx + Math.cos(a) * R * 0.84, cy + (Math.sin(a) * R * 0.84) / p.aspect, 1.0, INK.black);
  }
  // a lightning bolt inside the dial, left of the hub (the needle crosses it once on its way up): a POWER meter
  {
    const s = R * METER_LABEL.bolt.h;
    const bx = cx + R * METER_LABEL.bolt.x - s * 0.3;
    const by = cy - (R * METER_LABEL.bolt.up + s / 2) / p.aspect;
    const pts: [number, number][] = [[0.36, 0], [0, 0.56], [0.27, 0.56], [0.14, 1], [0.6, 0.4], [0.33, 0.4], [0.52, 0]];
    p.shape((c, _W, _H, kx, ky) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo((bx + x * s) * kx, (by + (y * s) / p.aspect) * ky) : c.moveTo((bx + x * s) * kx, (by + (y * s) / p.aspect) * ky)));
      c.closePath();
      c.fill();
    }, INK.black);
  }
  // the needle and its hub
  const ang = Math.PI + Math.PI * Math.min(1, Math.max(0, k));
  p.line(cx, cy, cx + Math.cos(ang) * R * 0.95, cy + (Math.sin(ang) * R * 0.95) / p.aspect, 3.2, INK.black);
  p.disc(cx, cy, 3.4, INK.black);
  return p;
}
