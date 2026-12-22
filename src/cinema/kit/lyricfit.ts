/**
 * THE READ-ALONG'S TEXT FIT: how lyric type sits on its ground (the plate, slip, scroll, card, tape or scrim
 * behind it), and the QA record of it.
 *
 * The optical band. A line of type is centred on its ground by its optical band, never by the em box the font
 * size names (the em box puts Big Shoulders' caps, Fraunces' caps and a CJK face at three different heights):
 *   - a row of Latin type: from the cap height (the font's own 'H', measured) down to the baseline. Ascenders
 *     and descenders hang a little past it, as they do in any well-set title (CSS `text-box: cap alphabetic`);
 *   - a row with CJK in it (the site's live ja/zh lyrics): the ideographic face, the ink of '国' in the row's
 *     font stack (a CJK face sits lower and taller than Latin caps).
 * bandOf() measures it; kit/lyrics.ts centres every ground on the band of the rows it carries.
 *
 * The QA record (tools/mvqa/textfit.mts): a page that defines `window.__lyricFit = []` gets one record per
 * lyric call per frame: the ground as drawn (its outer edge, the inner edge the ink must stay inside, and the
 * box the text is centred in) and every row as drawn (baseline, ink box, optical band, the karaoke underline),
 * all in design units (the short side is 1080). Off unless the page asks for it: no cost in the films.
 */

export type FitBox = [x0: number, y0: number, x1: number, y1: number];

export interface FitGround {
  /** what the ground is: 'banderole', 'printSlip', 'printout', 'poemSlip', 'intertitle', 'lantern', 'neon', 'enamel', 'linen', 'scrim', 'card', 'placard' */
  kind: string;
  /** the ground's visible edge */
  outer: FitBox;
  /** the edge the ink must stay inside (keylines, rules, a wave's dip) */
  inner: FitBox;
  /** the box the text is centred in (the ground, less any room kept for something else, like the sing-along ball) */
  box: FitBox;
  /** a soft ground (the scrim): no edge to clip against */
  soft?: boolean;
}

export interface FitRow {
  text: string;
  /** the baseline as drawn */
  y: number;
  /** the ink of the row's glyphs as drawn (at rest: no pop) */
  ink: FitBox;
  /** the row's optical band [top, bottom] (bandOf) */
  band: [number, number];
  /** the karaoke underline under this row's sung word, if it's drawn on this row now */
  under?: FitBox;
  /** the row is at rest: arrived, not leaving, not rising */
  settled: boolean;
  /** how far the row is lifted from its resting place (design px, + = up) by its arrival or exit: y, ink, band and
   * under are as drawn, so its resting place is them moved down by this */
  rise: number;
  /** the hud's textAlign when the row was drawn (the rows are laid out for 'left') */
  textAlign: string;
}

export interface FitRec {
  theme: string;
  place: string | number;
  align: string;
  /** the type size of the newest line (design px) */
  size: number;
  /** the ground behind all the rows (null: none drawn this frame) */
  ground: FitGround | null;
  /** the ground's strength (0..1) */
  vis: number;
  /** no line is moving in the stack and no ground is easing back after a line left */
  stable: boolean;
  rows: FitRow[];
  /** No. 18's cards: each word is its own ground, with its own row */
  cards: { ground: FitGround; row: FitRow }[];
}

/** the page's QA list, if it asked for one */
export const fitLog = (): FitRec[] | undefined => (globalThis as { __lyricFit?: FitRec[] }).__lyricFit;

let cur: FitRec | null = null;

/** start a record for one lyric call (only when the page asked for them) */
export function fitBegin(theme: string, place: string | number, align: string, size: number, vis: number, stable: boolean) {
  cur = fitLog() ? { theme, place, align, size, ground: null, vis, stable, rows: [], cards: [] } : null;
}

/** the ground as drawn */
export function fitGround(kind: string, outer: FitBox, inner: FitBox = outer, box: FitBox = outer, soft = false) {
  if (cur) cur.ground = { kind, outer, inner, box, soft };
}

export const fitting = () => cur !== null;

export function fitRow(row: FitRow) {
  cur?.rows.push(row);
}

export function fitCard(ground: FitGround, row: FitRow) {
  cur?.cards.push({ ground, row });
}

export function fitEnd() {
  const log = fitLog();
  if (cur && log && (cur.rows.length || cur.cards.length)) log.push(cur);
  cur = null;
}

/** characters that set a row on the ideographic face (CJK ideographs, kana, hangul, CJK punctuation, fullwidth forms) */
export const CJK = /[⺀-鿿가-힯豈-﫿︰-﹏＀-￯]/;

const bandCache = new Map<string, { cap: number; faceA: number; faceD: number }>();
// a face that finishes loading changes what a font string measures (the site loads the CJK faces as it draws)
if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', () => bandCache.clear());

/**
 * the optical band of a row of `text` in the context's current font, as [ascent above the baseline, descent below
 * it] (design px): Latin, the cap height and 0; with CJK in it, the ideographic face's ink ('国' in the same stack)
 */
export function bandOf(c: CanvasRenderingContext2D, text: string): [number, number] {
  const key = c.font;
  let m = bandCache.get(key);
  if (!m) {
    // (measured from the alphabetic baseline, whatever baseline a caller left set)
    const tb = c.textBaseline;
    c.textBaseline = 'alphabetic';
    const H = c.measureText('H');
    const F = c.measureText('国');
    c.textBaseline = tb;
    m = { cap: H.actualBoundingBoxAscent, faceA: F.actualBoundingBoxAscent, faceD: F.actualBoundingBoxDescent };
    if (bandCache.size > 400) bandCache.clear();
    bandCache.set(key, m);
  }
  return CJK.test(text) ? [m.faceA, m.faceD] : [m.cap, 0];
}

/** the ink box of `text` drawn at (x, y) (left-aligned, alphabetic baseline) in the context's current font */
export function inkOf(c: CanvasRenderingContext2D, text: string, x: number, y: number): FitBox {
  const tb = c.textBaseline;
  const ta = c.textAlign;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const m = c.measureText(text);
  c.textBaseline = tb;
  c.textAlign = ta;
  return [x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent];
}

export const unionBox = (a: FitBox | null, b: FitBox): FitBox => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b]);
