import { SD } from '../songs/shut/palette.ts';
import { fitText, drawFitted, type FitBox } from '../kit/fit.ts';
import { BLOCK_GLYPHS, BLOCK_ROWS, BLOCK_W, blockLine, drawBlockGlyph } from './sd-block-alphabet.ts';

/**
 * STUNT PICTURES for No. 18's card section (builder B; part of heroes/sd-cards.ts, which re-exports this).
 *
 * A picture is a small grid at SEAT RESOLUTION: one cell per card, each cell a card colour (an INK index) or
 * CLEAR (keep whatever the layer below shows). Build one with `cards.picture(region, (p) => ...)` (sized so one
 * cell is one seat of that region, with the cell's apparent aspect as seen from the region's viewpoint) or
 * `new Picture(w, h, aspect)`, then paint it with the stunt helpers below. Everything is in CELLS, x to the right,
 * y DOWN from the top row of the stand.
 *
 *   p.fill(INK.red)                                   every cell
 *   p.rect(x0, y0, x1, y1, INK.white)                 a block (inclusive-exclusive cell bounds; fractions of w/h with p.rel)
 *   p.text('SHUT IT DOWN!', box, INK.white, opts)      card-stunt capitals: Big Shoulders rasterised onto the grid and
 *                                                      thresholded (two or three cards per stroke), laid out with
 *                                                      kit/fit.ts inside `box` (cells); opts { id, weight, maxLines,
 *                                                      align, valign, threshold, tracking }
 *   p.shape((c, W, H) => {...}, INK.chip, thr)         any Canvas2D drawing in APPARENT space (W × H px = the grid as it
 *                                                      reads from the viewpoint, so circles come out round), thresholded
 *   p.disc(cx, cy, r, ink) · p.ring(cx, cy, r0, r1, inkAt(angle)) · p.poly(points, ink) · p.line(x0, y0, x1, y1, w, ink)
 *   p.blit(other, x, y)                               paste another picture's non-CLEAR cells
 *   p.at(px, py)                                      the ink at a normalised point (0..1, y down)
 *
 * Inks are the stunt's colour set (palette.ts SD.card*): what each means is in palette.ts (red = stop/the chant,
 * chip = AI chips only, gold/green/orange/violet/white = the nations, black = DIES, sea/land = the world).
 */

/** card colours, by index (the stunt's colour set; palette.ts) */
export const INK = {
  red: 0,
  white: 1,
  black: 2,
  chip: 3,
  gold: 4,
  green: 5,
  orange: 6,
  violet: 7,
  sea: 8,
  land: 9,
  /** sky blue for the Earth's clouds and the "breathe" palette's light sea */
  ice: 10,
  /** the card's blank back (white stock with the stencilled seat number) shown to the field */
  stock: 11,
} as const;
export type Ink = number;
/** keep whatever the layer below shows */
export const CLEAR = 255;
/** the card is down on the lap (not held up) */
export const DOWN = 254;
/** nobody in the seat (no person, no card) */
export const EMPTY = 253;

/** sRGB hex per ink index (the shader takes them linear) */
export const INK_HEX: string[] = [
  SD.cardRed,
  SD.cardWhite,
  SD.cardBlack,
  SD.cardChip,
  SD.cardGold,
  SD.cardGreen,
  SD.cardOrange,
  SD.cardViolet,
  SD.cardSea,
  SD.cardLand,
  '#8FB4E0',
  '#E6E1D6',
];
/** the nations' seal inks (always several at once, never two) */
export const SEAL_INKS = [INK.gold, INK.green, INK.orange, INK.violet, INK.white];

const FAMILY = 'Big Shoulders Display';

export interface StuntTextOpts {
  id: string;
  weight?: number;
  maxLines?: number;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  /** coverage (0..1) a cell needs to take the ink (default 0.42) */
  threshold?: number;
  /** the stunt's block capitals: true always, false never, unset under BLOCK_ROWS rows tall */
  block?: boolean;
  tracking?: number;
  /** largest cap height in cells (default: the box) */
  maxRows?: number;
  /** padding in cells (default 0.6) */
  pad?: number;
  /**
   * widen the letters to fill the box's width, up to this factor (default 2.2; 1 = the font's own proportions).
   * Card-stunt capitals are blocky and wide: a stand is far wider than it is tall, and a word should fill its band.
   */
  stretch?: number;
}

/** supersampling of the apparent-space canvas per cell */
const SS = 6;

let scratch: HTMLCanvasElement | null = null;
function canvas(w: number, h: number) {
  if (!scratch) scratch = document.createElement('canvas');
  if (scratch.width < w) scratch.width = w;
  if (scratch.height < h) scratch.height = h;
  const c = scratch.getContext('2d', { willReadFrequently: true })!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, scratch.width, scratch.height);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  return c;
}

export class Picture {
  readonly px: Uint8Array;
  /**
   * @param w cells across (one per card)
   * @param h cells down (one per row of the stand)
   * @param aspect a cell's apparent height / width as it reads from the viewpoint (rows of a raked stand read taller
   *        or flatter than a seat is wide); the canvas helpers draw in that apparent space so shapes come out true
   */
  constructor(
    readonly w: number,
    readonly h: number,
    readonly aspect = 1,
  ) {
    this.px = new Uint8Array(w * h).fill(CLEAR);
  }
  clone() {
    const p = new Picture(this.w, this.h, this.aspect);
    p.px.set(this.px);
    return p;
  }
  /** the ink at a normalised point (0..1 across, 0..1 DOWN) */
  at(px: number, py: number) {
    const x = Math.min(this.w - 1, Math.max(0, Math.floor(px * this.w)));
    const y = Math.min(this.h - 1, Math.max(0, Math.floor(py * this.h)));
    return this.px[y * this.w + x];
  }
  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return CLEAR;
    return this.px[y * this.w + x];
  }
  set(x: number, y: number, ink: Ink) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.px[y * this.w + x] = ink;
    return this;
  }
  fill(ink: Ink) {
    this.px.fill(ink);
    return this;
  }
  /** a fraction of the width/height in cells */
  rx(f: number) {
    return f * this.w;
  }
  ry(f: number) {
    return f * this.h;
  }
  rect(x0: number, y0: number, x1: number, y1: number, ink: Ink) {
    const a = Math.max(0, Math.round(x0)),
      b = Math.min(this.w, Math.round(x1));
    const c = Math.max(0, Math.round(y0)),
      d = Math.min(this.h, Math.round(y1));
    for (let y = c; y < d; y++) this.px.fill(ink, y * this.w + a, y * this.w + Math.max(a, b));
    return this;
  }
  /** paste another picture's non-CLEAR cells with its top-left at (x, y) */
  blit(o: Picture, x = 0, y = 0) {
    for (let j = 0; j < o.h; j++)
      for (let i = 0; i < o.w; i++) {
        const v = o.px[j * o.w + i];
        if (v !== CLEAR) this.set(x + i, y + j, v);
      }
    return this;
  }
  /** replace every cell of ink a by b (CLEAR allowed either side) */
  swap(a: Ink, b: Ink) {
    for (let i = 0; i < this.px.length; i++) if (this.px[i] === a) this.px[i] = b;
    return this;
  }
  /**
   * Any Canvas2D drawing in APPARENT space: the canvas is W × H = (w·SS) × (h·SS·aspect) pixels, so (x, y) in cells
   * maps to (x·SS, y·SS·aspect). Whatever is drawn opaque (alpha ≥ threshold coverage) takes `ink`.
   * `fn` gets (ctx, W, H, k) with k = SS (pixels per cell across) and ky = SS·aspect (pixels per cell down).
   */
  shape(fn: (c: CanvasRenderingContext2D, W: number, H: number, kx: number, ky: number) => void, ink: Ink, threshold = 0.42) {
    const kx = SS,
      ky = SS * this.aspect;
    const W = Math.ceil(this.w * kx),
      H = Math.ceil(this.h * ky);
    const c = canvas(W, H);
    c.fillStyle = '#fff';
    c.strokeStyle = '#fff';
    fn(c, W, H, kx, ky);
    this.threshold(c, W, H, kx, ky, ink, threshold);
    return this;
  }
  private threshold(c: CanvasRenderingContext2D, W: number, H: number, kx: number, ky: number, ink: Ink, thr: number) {
    const img = c.getImageData(0, 0, W, H).data;
    for (let y = 0; y < this.h; y++) {
      const ya = Math.floor(y * ky),
        yb = Math.max(ya + 1, Math.floor((y + 1) * ky));
      for (let x = 0; x < this.w; x++) {
        const xa = Math.floor(x * kx),
          xb = Math.max(xa + 1, Math.floor((x + 1) * kx));
        let s = 0,
          n = 0;
        for (let yy = ya; yy < yb && yy < H; yy++)
          for (let xx = xa; xx < xb && xx < W; xx++) {
            s += img[(yy * W + xx) * 4 + 3];
            n++;
          }
        if (n && s / (n * 255) >= thr) this.px[y * this.w + x] = ink;
      }
    }
  }
  /**
   * Card-stunt capitals: the words laid out with kit/fit.ts inside `box` (cells), rasterised in apparent space and
   * thresholded onto the grid. Returns the fit (sizes in apparent px) for callers that align other marks to it.
   */
  text(str: string, box: FitBox, ink: Ink, o: StuntTextOpts) {
    const kx = SS,
      ky = SS * this.aspect;
    const pad = (o.pad ?? 0.6) * kx;
    const B = { x: box.x * kx, y: box.y * ky, w: box.w * kx, h: box.h * ky };
    const W = Math.ceil(this.w * kx),
      H = Math.ceil(this.h * ky);
    const c = canvas(W, H);
    const maxSize = Math.min(B.h * 1.25, (o.maxRows ?? 1e9) * ky * 1.35);
    const r = fitText(c, str, B, {
      id: `shut/cards/${o.id}`,
      family: FAMILY,
      weight: o.weight ?? 900,
      maxSize,
      minSize: Math.max(4, Math.min(maxSize, 3.2 * ky)),
      upper: true,
      align: o.align ?? 'center',
      valign: o.valign ?? 'middle',
      maxLines: o.maxLines ?? 1,
      tracking: o.tracking ?? 0.04,
      lineHeight: 1.0,
      padding: pad,
    });
    c.fillStyle = '#fff';
    // short letters take the stunt's block capitals (sd-block-alphabet): each pixel on whole cells, the counters open
    const capRows = (r.size * 0.72) / ky;
    if ((o.block === true || (capRows <= BLOCK_ROWS && o.block !== false)) && r.lines.every((l) => blockLine(l.text))) {
      const rows = Math.max(5, Math.round(capRows));
      for (const l of r.lines) {
        const y0 = Math.round(l.y / ky) - rows;
        const chars = [...l.text.toUpperCase()];
        const gap = Math.max(1, Math.round(rows / 7));
        const wide = (ch: string) => (BLOCK_GLYPHS[ch] ? BLOCK_GLYPHS[ch][0].length : 5) / 7;
        const natural = chars.reduce((a, ch) => a + wide(ch) * rows * this.aspect * BLOCK_W, 0);
        const room = box.w - 2 * (o.pad ?? 0.6) - gap * (chars.length - 1);
        const k = Math.min(o.stretch ?? 2.2, Math.max(0.55, room / Math.max(1, natural)));
        const total = natural * k + gap * (chars.length - 1);
        const align = o.align ?? 'center';
        let x = align === 'left' ? box.x + (o.pad ?? 0.6) : align === 'right' ? box.x + box.w - (o.pad ?? 0.6) - total : box.x + (box.w - total) / 2;
        for (const ch of chars) {
          const w = wide(ch) * rows * this.aspect * BLOCK_W * k;
          drawBlockGlyph(c, ch, x, y0, w, rows, kx, ky);
          x += w + gap;
        }
      }
      this.threshold(c, W, H, kx, ky, ink, o.threshold ?? 0.42);
      return r;
    }
    // widen to the box (about its centre) when the words are height-bound
    const widest = Math.max(1, ...r.lines.map((l) => l.w));
    const sx = Math.max(1, Math.min(o.stretch ?? 2.2, (B.w - 2 * pad) / widest));
    if (sx > 1.001) {
      const cx = B.x + B.w / 2;
      c.save();
      c.translate(cx, 0);
      c.scale(sx, 1);
      c.translate(-cx, 0);
      drawFitted(c, r);
      c.restore();
    } else drawFitted(c, r);
    this.threshold(c, W, H, kx, ky, ink, o.threshold ?? 0.42);
    return r;
  }
  disc(cx: number, cy: number, r: number, ink: Ink) {
    return this.shape(
      (c, _W, _H, kx, ky) => {
        c.beginPath();
        c.arc(cx * kx, cy * ky, r * kx, 0, Math.PI * 2);
        c.fill();
      },
      ink,
    );
  }
  /**
   * A ring of cells between radii r0 and r1 (cells across) round (cx, cy); `inkAt(a)` gives the ink at angle a
   * (0 = right, increasing clockwise as drawn, radians 0..2π) or CLEAR, so a ring can be segmented into nations or
   * drawn part way round (closing seat by seat).
   */
  ring(cx: number, cy: number, r0: number, r1: number, inkAt: (a: number) => Ink) {
    const asp = this.aspect;
    for (let y = Math.floor(cy - r1 / asp - 2); y <= cy + r1 / asp + 2; y++)
      for (let x = Math.floor(cx - r1 - 2); x <= cx + r1 + 2; x++) {
        const dx = x + 0.5 - cx,
          dy = (y + 0.5 - cy) * asp;
        const d = Math.hypot(dx, dy);
        if (d < r0 || d > r1) continue;
        let a = Math.atan2(dy, dx);
        if (a < 0) a += Math.PI * 2;
        const ink = inkAt(a);
        if (ink !== CLEAR) this.set(x, y, ink);
      }
    return this;
  }
  poly(pts: [number, number][], ink: Ink) {
    return this.shape(
      (c, _W, _H, kx, ky) => {
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x * kx, y * ky) : c.moveTo(x * kx, y * ky)));
        c.closePath();
        c.fill();
      },
      ink,
    );
  }
  line(x0: number, y0: number, x1: number, y1: number, width: number, ink: Ink) {
    return this.shape(
      (c, _W, _H, kx, ky) => {
        c.lineWidth = width * kx;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x0 * kx, y0 * ky);
        c.lineTo(x1 * kx, y1 * ky);
        c.stroke();
      },
      ink,
    );
  }
}

/** a solid picture (1 × 1) */
export const solid = (ink: Ink) => new Picture(1, 1).fill(ink);
