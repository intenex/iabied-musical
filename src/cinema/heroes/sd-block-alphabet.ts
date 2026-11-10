/**
 * THE STUNT'S BLOCK CAPITALS: a 5 × 7 grid per letter, as a real card-stunt designer letters on the seat grid. 9:16's
 * seat lettering (songs/shut/sections/a-font.ts) lays each pixel on whole cards; 16:9's small words (Picture.text and
 * a-pics › stuntPlan, under BLOCK_ROWS rows tall) snap each pixel to whole cells. Sweep 8: the typeface thresholded
 * onto ~12 rows closed its counters ("SNIARTER", "BDDN" for SOON). Words in another script have no entry here, and
 * fall back to the typeface (blockLine).
 */
export const BLOCK_GLYPHS: Record<string, string[]> = {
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
  // M and W two columns wider (sweep 8: on 5 columns the V closes up, at stunt size FOR IMMEDIATE read FOR INNEDIATE)
  M: ['1000001', '1100011', '1010101', '1001001', '1000001', '1000001', '1000001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['1000001', '1000001', '1000001', '1001001', '1010101', '1100011', '1000001'],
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
  // (sweep 9: the rules' 8 = FINE)
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '=': ['0000', '0000', '1111', '0000', '1111', '0000', '0000'],
  ' ': ['00', '00', '00', '00', '00', '00', '00'],
};

/** at most this many rows tall a line of type is lettered in block capitals; taller, the typeface holds its counters */
export const BLOCK_ROWS = 15;
/** a block letter's width at stretch 1, as a share of its height for a 5-wide letter × (5 / 7) */
export const BLOCK_W = 0.62;
/** a thin column of a wide stroke must still cover a cell */
export const blockLine = (s: string) => [...s.toUpperCase()].every((ch) => ch === '|' || BLOCK_GLYPHS[ch]);
/** draw one block glyph with its top left at (x, y), w × h (units of `kx`/`ky` px), each font pixel snapped to whole
 *  cells so a stroke never straddles a card */
export function drawBlockGlyph(c: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number, kx: number, ky: number) {
  const g = BLOCK_GLYPHS[ch.toUpperCase()];
  if (!g) return;
  const cols = g[0].length;
  const X = (i: number) => Math.round(x + (i * w) / cols) * kx;
  const Y = (j: number) => Math.round(y + (j * h) / g.length) * ky;
  for (let j = 0; j < g.length; j++)
    for (let i = 0; i < cols; i++)
      if (g[j][i] === '1') c.fillRect(X(i), Y(j), Math.max(kx, X(i + 1) - X(i)), Math.max(ky, Y(j + 1) - Y(j)));
}
