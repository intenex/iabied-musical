import { WL } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { filmLang, hasCJK } from '../../../kit/i18n.ts';

/**
 * THE SAMPLER's design (builder D, the prayer): a cross-stitch sampler on even-weave linen, in the tradition of
 * the schoolgirls' samplers that kept needlework's verses and its makers' names: a strawberry-vine border, the
 * alphabet in two rows, a band of diamonds, the verse (SHARED.panels.sampler.verse: the authors' prayer to be
 * wrong, in the lyric's words), another band, a little house with a family, their dog and two apple trees, and
 * WROUGHT BY ALL OF US WHO WARNED (the authors are never named or shown).
 *
 * Pure data on the counted grid: cell (i, j), i from the left, j from the TOP, one cross per cell at PITCH m.
 * samplerPlan() turns it into a wl-stitch StitchPlan in cloth 2D (metres from the sampler's bottom-left corner),
 * with ids the prayer schedules by:
 *   sampler.border.*  sampler.alpha.*  sampler.band.*   (stitched long ago: there when the prayer starts)
 *   sampler.w.<k>     the verse's k-th word (0..25 in reading order, the dot skipped), cells left to right
 *   sampler.house.*   sampler.wrought.*
 * The verse's words line up one to one with the sung words of the prayer's first four lines (26 each).
 *
 * The letters are the sampler's own 5 × 7 cross-stitch capitals; every line is checked to fit the inner width on
 * the grid at build (an overflow is reported to qa-fit's registry, as kit/fit.ts does).
 */

/** cell pitch (m): 2.5 mm crosses, as wl-stitch's default */
export const PITCH = 0.0025;
/** the grid */
export const COLS = 208;
export const ROWS = 206;
/** the border band's width and the gap inside it (cells) */
const BAND = 11;
const GAP = 4;

/** the sampler's threads, fresh (they fade in the prayer: see prayer.ts › FADE) */
export const SC = {
  red: WL.samplerRed,
  green: WL.samplerGreen,
  blue: WL.samplerBlue,
  brown: WL.walnut,
  gold: WL.weld,
  skin: WL.buff,
  pink: '#C27A6E',
} as const;

// ---------------------------------------------------------------- the 5 × 7 capitals
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '·': ['.', '.', '.', '#', '.', '.', '.'],
};
const SPACE = 3;
const TRACK = 1;

/** a line's width in cells */
export function lineWidth(s: string) {
  let w = 0;
  let first = true;
  for (const ch of s) {
    if (ch === ' ') {
      w += SPACE;
      first = true;
      continue;
    }
    const g = FONT[ch];
    if (!g) continue;
    w += (first ? 0 : TRACK) + g[0].length;
    first = false;
  }
  return w;
}

export interface Cell {
  i: number;
  j: number;
  color: string;
  /** the id of the item it belongs to */
  id: string;
  /** a fine cross, over one thread (half the pitch; i, j on the half grid): SAMPLER_CJK */
  fine?: boolean;
}

interface Grid {
  cells: Cell[];
  /** each verse word's cell box (i0, j0, i1, j1), in reading order */
  words: { i0: number; j0: number; i1: number; j1: number; text: string; line: number }[];
  /** boxes (cells) of the parts the camera visits */
  boxes: Record<'alpha' | 'verse' | 'house' | 'wrought' | 'all', { i0: number; j0: number; i1: number; j1: number }>;
}

function report(id: string, text: string, need: string) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __fitOverflows?: { id: string; text: string; need: string }[] };
  const list = (w.__fitOverflows ??= []);
  if (!list.some((x) => x.id === id && x.text === text)) list.push({ id, text, need });
  console.warn(`[fit] OVERFLOW ${id}: "${text}" needs ${need}`);
}

/** lay one line of capitals centred at row j0 (top), returning its cells grouped by word */
function setLine(text: string, j0: number, color: string, idOf: (word: number) => string, inner: [number, number], qaId: string) {
  const w = lineWidth(text);
  const room = inner[1] - inner[0];
  if (w > room) report(qaId, text, `${w} cells of ${room}`);
  let x = Math.round(inner[0] + (room - w) / 2);
  const cells: Cell[] = [];
  const words: { i0: number; i1: number; text: string }[] = [];
  let word = -1;
  let first = true;
  let cur = '';
  let i0 = x;
  const flush = (end: number) => {
    if (cur) words.push({ i0, i1: end, text: cur });
    cur = '';
  };
  for (const ch of text) {
    if (ch === ' ') {
      flush(x - 1);
      x += SPACE;
      first = true;
      continue;
    }
    const g = FONT[ch];
    if (!g) continue;
    if (!first) x += TRACK;
    if (first && ch !== '·') {
      word++;
      i0 = x;
    }
    if (ch !== '·') cur += ch;
    for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') cells.push({ i: x + c, j: j0 + r, color, id: ch === '·' ? `${idOf(-1)}` : idOf(word) });
    x += g[0].length;
    first = false;
  }
  flush(x - 1);
  return { cells, words };
}

// ---------------------------------------------------------------- the verse in Japanese and Chinese (round 10, B1)
/**
 * SAMPLER_CJK (round 10, B1): copy.ts's verse, alphabet and makers' line are translated before they are laid out, and
 * the 5 x 7 capitals above have no CJK glyphs, so in ja and zh-Hans every line came out empty: the verse had no words,
 * `lines()` boxed nothing (Infinity), and P1/P3's camera framed NaN (black, 218-226 and 229-233). A line with CJK in it
 * is now stitched in the language's sans, rasterized once per character, in finer crosses worked over one thread
 * (half the pitch: `fine`, as samplers set small lettering), `G` half-cells a character, so a dense character such as
 * 警 or 错 keeps its strokes. A cell is a cross when `cover` of it is ink. The layout keeps the capitals' rows (a
 * character is G/2 full cells; the verse's lines stay 11 rows apart). English never takes this path. `&wlcjk=0` =
 * before (the empty lines).
 *   verse / alpha / wrought   the characters' size in half-cells (the verse's longest Japanese line, 16, fits at 20)
 *   weight                    the face's weight (500: at 700 the strokes of a dense character run together)
 */
export const SAMPLER_CJK = { on: true, verse: 20, alpha: 18, wrought: 20, weight: 500, cover: 0.45, faces: { ja: '"Noto Sans JP"', 'zh-Hans': '"Noto Sans SC"' } as Record<string, string> };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlcjk') === '0') SAMPLER_CJK.on = false;
/**
 * The English verse's words per line, split at its stop (·): the ids `sampler.w.<k>` are the clock's sung words (the
 * clock stays English), so a translated line's characters share out its English words' ids, part by part.
 */
const VERSE_WORDS = [[4], [5], [7], [2, 1], [4], [3]];
const CJK_DOT = /[·・･]/;
const glyphs = new Map<string, string[]>();
let probe: { ctx: CanvasRenderingContext2D; size: number; font: string; dy: number } | null = null;
/** one character as G x G cells ('#' = a cross), the em box centred on the language's 国 */
function cjkGlyph(ch: string, G: number): string[] {
  const key = `${G}|${ch}`;
  const hit = glyphs.get(key);
  if (hit) return hit;
  const SS = 8;
  const size = G * SS;
  const font = `${SAMPLER_CJK.weight} ${size}px ${SAMPLER_CJK.faces[filmLang()] ?? 'sans-serif'}, sans-serif`;
  if (!probe || probe.size !== size || probe.font !== font) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.font = font;
    const m = ctx.measureText('\u56fd');
    probe = { ctx, size, font, dy: (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 };
  }
  const { ctx } = probe;
  ctx.clearRect(0, 0, size, size);
  ctx.font = font;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ch, size / 2, size / 2 + probe.dy);
  const px = ctx.getImageData(0, 0, size, size).data;
  const rows: string[] = [];
  for (let r = 0; r < G; r++) {
    let row = '';
    for (let q = 0; q < G; q++) {
      let a = 0;
      for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) a += px[((r * SS + y) * size + q * SS + x) * 4 + 3];
      row += a / (SS * SS * 255) >= SAMPLER_CJK.cover ? '#' : '.';
    }
    rows.push(row);
  }
  glyphs.set(key, rows);
  return rows;
}
/** does this line take the CJK path? */
const cjkLine = (text: string) => SAMPLER_CJK.on && typeof document !== 'undefined' && hasCJK(text);
/**
 * one CJK line centred at row j0 (top) in fine crosses, G half-cells a character; `split` the English words per part
 * (VERSE_WORDS): character c of a part goes to its English word floor(c n / m); a dot is its own id (idOf(-1)); a
 * space is one cell. Cells are on the half grid (i, j fractional: cellXY puts them right); word boxes in full cells.
 */
function setLineCJK(text: string, j0: number, color: string, idOf: (word: number) => string, inner: [number, number], qaId: string, G: number, split: number[] = [1]) {
  const chars = [...text];
  const room = 2 * (inner[1] - inner[0]);
  const widthAt = (track: number) => {
    let w = 0;
    let first = true;
    for (const ch of chars) {
      if (!ch.trim()) {
        w += 2;
        continue;
      }
      w += (first ? 0 : track) + (CJK_DOT.test(ch) ? 3 : G);
      first = false;
    }
    return w;
  };
  const track = widthAt(2) <= room ? 2 : widthAt(1) <= room ? 1 : 0;
  const w = widthAt(track);
  if (w > room) report(qaId, text, `${w / 2} cells of ${room / 2}`);
  // the parts (at the dots) and their English words
  const parts: string[][] = [[]];
  for (const ch of chars) if (CJK_DOT.test(ch)) parts.push([]);
  else if (ch.trim()) parts[parts.length - 1].push(ch);
  const total = split.reduce((a, b) => a + b, 0);
  const useParts = split.length === parts.length ? parts : [parts.flat()];
  const useSplit = split.length === parts.length ? split : [total];
  const wordOf: number[] = [];
  let base = 0;
  useParts.forEach((p, pi) => {
    p.forEach((_, c) => wordOf.push(base + Math.floor((c * useSplit[pi]) / p.length)));
    base += useSplit[pi];
  });
  const h0 = 2 * j0;
  let x = Math.round(2 * inner[0] + (room - w) / 2);
  const cells: Cell[] = [];
  const put = (hx: number, hy: number, id: string) => cells.push({ i: hx / 2 - 0.25, j: hy / 2 - 0.25, color, id, fine: true });
  const boxes = new Map<number, { i0: number; i1: number; text: string }>();
  let first = true;
  let g = 0;
  for (const ch of chars) {
    if (!ch.trim()) {
      x += 2;
      continue;
    }
    if (!first) x += track;
    first = false;
    if (CJK_DOT.test(ch)) {
      const m = Math.floor((G - 3) / 2);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (r === 1 || c === 1) put(x + c, h0 + m + r, idOf(-1));
      x += 3;
      continue;
    }
    const word = wordOf[g++] ?? 0;
    const gl = cjkGlyph(ch, G);
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) if (gl[r][c] === '#') put(x + c, h0 + r, idOf(word));
    const b = boxes.get(word);
    const i0 = Math.floor(x / 2);
    const i1 = Math.ceil((x + G - 1) / 2);
    if (b) {
      b.i1 = i1;
      b.text += ch;
    } else boxes.set(word, { i0, i1, text: ch });
    x += G;
  }
  const words = [...boxes.entries()].sort((a, b) => a[0] - b[0]).map(([, b]) => b);
  return { cells, words, gh: Math.ceil(G / 2) };
}

/** the strawberry vine round the border band */
function border(cells: Cell[]) {
  const per = 2 * (COLS + ROWS);
  const mid = (BAND - 1) / 2;
  // walk the band's centre line round the sampler; the vine waves across it
  const along: [number, number, number, number][] = []; // s, i, j, normal-in (di, dj) packed below
  for (let s = 0; s < per; s++) along.push([s, 0, 0, 0]);
  const put = (i: number, j: number, color: string, id: string) => {
    if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return;
    cells.push({ i, j, color, id });
  };
  const sides = [
    { n: COLS, at: (u: number, o: number) => [u, o] },
    { n: ROWS, at: (u: number, o: number) => [COLS - 1 - o, u] },
    { n: COLS, at: (u: number, o: number) => [COLS - 1 - u, ROWS - 1 - o] },
    { n: ROWS, at: (u: number, o: number) => [o, ROWS - 1 - u] },
  ];
  const P = 18;
  const seen = new Set<string>();
  const once = (i: number, j: number, color: string, id: string) => {
    const k = `${i},${j}`;
    if (seen.has(k)) return;
    seen.add(k);
    put(i, j, color, id);
  };
  sides.forEach((sd, si) => {
    for (let u = BAND; u < sd.n - BAND; u++) {
      const ph = (u - BAND) / P;
      const off = Math.round(mid + 2.6 * Math.sin(ph * Math.PI * 2));
      const [i, j] = sd.at(u, off);
      once(i, j, SC.green, `sampler.border.vine.${si}`);
      // berries at the crests (alternate sides), leaves at the crossings
      const k = (u - BAND) % P;
      const crest = k === Math.round(P / 4) || k === Math.round((3 * P) / 4);
      if (crest) {
        const up = k === Math.round(P / 4);
        const o0 = up ? off + 1 : off - 1;
        const dir = up ? 1 : -1;
        // the berry: a rounded 4 × 4 heart below (or above) the vine, a calyx on the vine
        const berry = ['.##.', '####', '####', '.##.'];
        berry.forEach((row, r) =>
          [...row].forEach((ch, c) => {
            if (ch !== '#') return;
            const [bi, bj] = sd.at(u - 1 + c, o0 + dir * (1 + r));
            once(bi, bj, r === 1 && c === 2 ? SC.pink : SC.red, `sampler.border.berry.${si}`);
          }),
        );
        for (const c of [-1, 0, 1, 2]) {
          const [ci, cj] = sd.at(u + c - 1 + (c === 0 || c === 1 ? 0 : 0), o0);
          once(ci, cj, SC.green, `sampler.border.calyx.${si}`);
        }
      } else if (k === 0 || k === Math.round(P / 2)) {
        const dir = k === 0 ? 1 : -1;
        for (const [a, b] of [[1, 1], [2, 1], [2, 2], [3, 2]]) {
          const [li, lj] = sd.at(u + a, off - dir * b);
          once(li, lj, SC.green, `sampler.border.leaf.${si}`);
        }
      }
    }
  });
  // corner rosettes
  const ros = ['..#..', '.###.', '##.##', '.###.', '..#..'];
  for (const [ci, cj] of [[mid, mid], [COLS - 1 - mid, mid], [COLS - 1 - mid, ROWS - 1 - mid], [mid, ROWS - 1 - mid]])
    ros.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && once(ci - 2 + c, cj - 2 + r, r === 2 ? SC.red : SC.blue, 'sampler.border.rose')));
  // a keyline inside the band
  for (let i = BAND; i < COLS - BAND; i++) {
    once(i, BAND, SC.green, 'sampler.border.key');
    once(i, ROWS - 1 - BAND, SC.green, 'sampler.border.key');
  }
  for (let j = BAND; j < ROWS - BAND; j++) {
    once(BAND, j, SC.green, 'sampler.border.key');
    once(COLS - 1 - BAND, j, SC.green, 'sampler.border.key');
  }
  void along;
}

/** a band of small diamonds, alternating colours, across the inner width at row j0 (5 rows tall) */
function diamonds(cells: Cell[], j0: number, inner: [number, number], id: string) {
  const d = ['..#..', '.#.#.', '#...#', '.#.#.', '..#..'];
  let k = 0;
  for (let x = inner[0] + 2; x + 5 <= inner[1] - 1; x += 7, k++)
    d.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && cells.push({ i: x + c, j: j0 + r, color: k % 2 ? SC.red : SC.green, id })));
  // the centre dot of each
  k = 0;
  for (let x = inner[0] + 2; x + 5 <= inner[1] - 1; x += 7, k++) cells.push({ i: x + 2, j: j0 + 2, color: SC.blue, id });
}

/** the little house, the family and their dog, two apple trees, the grass (bottom row at j1; SCENE_H rows tall) */
const SCENE_H = 46;
function scene(cells: Cell[], j1: number, inner: [number, number]) {
  const put = (i: number, jUp: number, color: string, id: string) => cells.push({ i, j: j1 - jUp, color, id });
  const rect = (x0: number, y0: number, x1: number, y1: number, color: string, id: string) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) put(x, y, color, id);
  };
  const cx = Math.round((inner[0] + inner[1]) / 2);
  // the house: brick walls, a walnut roof, a chimney, five windows with their bars and a door with a fanlight
  const hx = cx - 14;
  const HW = 37;
  const WALL = 24;
  const wins: [number, number, number][] = [[hx + 4, 3, 7], [hx + 26, 3, 7], [hx + 4, 14, 7], [hx + 26, 14, 7], [hx + 15, 15, 7]];
  const inWin = (x: number, y: number) => wins.some(([wx, wy, n]) => x >= wx && x < wx + n && y >= wy && y < wy + n);
  const door = (x: number, y: number) => x >= hx + 15 && x <= hx + 21 && y >= 1 && y <= 12;
  for (let x = hx; x < hx + HW; x++)
    for (let y = 1; y <= WALL; y++) if (!inWin(x, y) && !door(x, y)) put(x, y, SC.red, 'sampler.house.walls');
  for (const [wx, wy, n] of wins)
    for (let k = 0; k < n; k++) {
      put(wx + k, wy, SC.brown, 'sampler.house.win');
      put(wx + k, wy + n - 1, SC.brown, 'sampler.house.win');
      put(wx, wy + k, SC.brown, 'sampler.house.win');
      put(wx + n - 1, wy + k, SC.brown, 'sampler.house.win');
      put(wx + 3, wy + k, SC.brown, 'sampler.house.win');
      put(wx + k, wy + 3, SC.brown, 'sampler.house.win');
    }
  // the panes: pale blue glass
  for (const [wx, wy] of wins)
    for (const [px, py] of [[1, 1], [2, 1], [1, 2], [2, 2], [4, 1], [5, 1], [4, 2], [5, 2], [1, 4], [2, 4], [1, 5], [2, 5], [4, 4], [5, 4], [4, 5], [5, 5]])
      put(wx + px, wy + py, SC.blue, 'sampler.house.glass');
  rect(hx + 15, 1, hx + 21, 12, SC.brown, 'sampler.house.door');
  put(hx + 20, 6, SC.gold, 'sampler.house.door');
  for (let r = 0; r < 13; r++) for (let x = hx - 2 + r; x <= hx + HW + 1 - r; x++) put(x, WALL + 1 + r, r % 4 === 3 ? SC.red : SC.brown, 'sampler.house.roof');
  rect(hx + 27, WALL + 8, hx + 30, WALL + 17, SC.red, 'sampler.house.chimney');
  // the path to the door
  for (let y = 0; y < 1; y++) rect(hx + 16, y, hx + 20, y, SC.gold, 'sampler.house.path');
  // the family, hand in hand, to the left of the house: two grown-ups and two children
  const person = (x: number, tall: number, dress: string, hair: string, id: string) => {
    const legs = Math.round(tall * 0.24);
    for (let y = 1; y <= legs; y++) {
      put(x + 2, y, SC.brown, id);
      put(x + 4, y, SC.brown, id);
    }
    const b0 = legs + 1;
    const b1 = tall - 6;
    for (let y = b0; y <= b1; y++) {
      const half = y - b0 < Math.max(2, (b1 - b0) * 0.4) ? 3 : 2;
      for (let dx = -half; dx <= half; dx++) put(x + 3 + dx, y, dress, id);
    }
    // arms reaching out to the next hand
    for (let k = 1; k <= 2; k++) {
      put(x + 3 - 3 - k, b1 - 2 - (k - 1), dress, id);
      put(x + 3 + 3 + k, b1 - 2 - (k - 1), dress, id);
    }
    put(x - 3, b1 - 4, SC.skin, id);
    put(x + 9, b1 - 4, SC.skin, id);
    // neck, head, hair
    put(x + 3, b1 + 1, SC.skin, id);
    rect(x + 1, b1 + 2, x + 5, b1 + 5, SC.skin, id);
    rect(x + 1, b1 + 6, x + 5, b1 + 6, hair, id);
    put(x, b1 + 5, hair, id);
    put(x + 6, b1 + 5, hair, id);
    put(x + 2, b1 + 4, SC.brown, id);
    put(x + 4, b1 + 4, SC.brown, id);
  };
  const fx = hx - 44;
  person(fx, 23, SC.blue, SC.brown, 'sampler.house.family');
  person(fx + 11, 16, SC.green, SC.gold, 'sampler.house.family');
  person(fx + 21, 16, SC.pink, SC.brown, 'sampler.house.family');
  person(fx + 31, 24, SC.red, SC.brown, 'sampler.house.family');
  // their dog (the living one, from the border), to the right of the house
  const dx0 = hx + HW + 5;
  rect(dx0, 4, dx0 + 8, 6, SC.brown, 'sampler.house.dog');
  for (const x of [dx0, dx0 + 1, dx0 + 7, dx0 + 8]) rect(x, 1, x, 3, SC.brown, 'sampler.house.dog');
  rect(dx0 + 8, 7, dx0 + 11, 9, SC.brown, 'sampler.house.dog');
  put(dx0 + 12, 8, SC.brown, 'sampler.house.dog');
  put(dx0 + 9, 10, SC.brown, 'sampler.house.dog');
  put(dx0 + 8, 6, SC.red, 'sampler.house.dog');
  for (const [x, y] of [[-1, 6], [-2, 7], [-3, 8], [-3, 9]]) put(dx0 + x, y, SC.brown, 'sampler.house.dog');
  // two apple trees
  const tree = (x: number, id: string) => {
    rect(x - 1, 1, x + 1, 14, SC.brown, id);
    put(x - 2, 1, SC.brown, id);
    put(x + 2, 1, SC.brown, id);
    for (let y = 13; y <= 40; y++)
      for (let dx = -12; dx <= 12; dx++) {
        const rr = (dx / 12.3) ** 2 + ((y - 27) / 13.5) ** 2;
        if (rr <= 1) put(x + dx, y, SC.green, id);
      }
    for (const [ax, ay] of [[-6, 33], [5, 35], [8, 25], [-8, 22], [0, 28], [-2, 37], [4, 19], [-4, 27]]) {
      put(x + ax, ay, SC.red, `${id}.apple`);
      put(x + ax + 1, ay, SC.red, `${id}.apple`);
      put(x + ax, ay - 1, SC.red, `${id}.apple`);
      put(x + ax + 1, ay - 1, SC.red, `${id}.apple`);
    }
  };
  tree(inner[0] + 15, 'sampler.house.treeL');
  tree(inner[1] - 15, 'sampler.house.treeR');
  // the grass
  for (let x = inner[0] + 1; x <= inner[1] - 1; x++) put(x, 0, SC.green, 'sampler.house.grass');
  for (let x = inner[0] + 2; x <= inner[1] - 2; x += 3) if (x < hx + 15 || x > hx + 21) put(x, 1, SC.green, 'sampler.house.grass');
}

let GRID: Grid | null = null;

/** the whole design on the grid (built once) */
export function samplerGrid(): Grid {
  if (GRID) return GRID;
  const S = SHARED.panels.sampler;
  const cells: Cell[] = [];
  border(cells);
  const inner: [number, number] = [BAND + GAP, COLS - BAND - GAP];
  let j = BAND + GAP + 1;
  // the alphabet in two rows
  const half = Math.ceil(S.alphabet.length / 2);
  const a0 = j;
  // (a line with CJK in it: SAMPLER_CJK; English lays out exactly as before)
  const lineAt = (text: string, jj: number, color: string, idOf: (word: number) => string, qaId: string, G: number, split?: number[]) =>
    cjkLine(text) ? setLineCJK(text, jj, color, idOf, inner, qaId, G, split) : { ...setLine(text, jj, color, idOf, inner, qaId), gh: 7 };
  lineAt(S.alphabet.slice(0, half).split('').join(' ').replace(/ /g, ' '), j, SC.red, () => 'sampler.alpha.0', 'life/prayer/sampler/alpha', SAMPLER_CJK.alpha).cells.forEach((c) => cells.push(c));
  j += 10;
  lineAt(S.alphabet.slice(half).split('').join(' '), j, SC.blue, () => 'sampler.alpha.1', 'life/prayer/sampler/alpha', SAMPLER_CJK.alpha).cells.forEach((c) => cells.push(c));
  const a1 = j + 6;
  j += 12;
  diamonds(cells, j, inner, 'sampler.band.0');
  j += 10;
  // the verse: one word id per word, in reading order
  const v0 = j;
  const words: Grid['words'] = [];
  let k = 0;
  let lastGh = 7;
  S.verse.forEach((line, li) => {
    const start = k;
    const cjk = cjkLine(line);
    const r = lineAt(line, j, SC.blue, (w) => (w < 0 ? `sampler.dot.${li}` : `sampler.w.${String(start + w).padStart(2, '0')}`), 'life/prayer/sampler/verse', SAMPLER_CJK.verse, VERSE_WORDS[li]);
    // each line's first letter in red, as samplers set their initials (a CJK line: its first character)
    const first = r.words[0];
    const iw = cjk ? r.gh : 5;
    r.cells.forEach((c) => cells.push(first && c.i >= first.i0 && c.i < first.i0 + iw ? { ...c, color: SC.red } : c));
    r.words.forEach((w) => words.push({ i0: w.i0, i1: w.i1, j0: j, j1: j + r.gh - 1, text: w.text, line: li }));
    // a translated line keeps its English words' ids (the clock's sung words), however many characters it has
    k += cjk ? (VERSE_WORDS[li] ?? [r.words.length]).reduce((a, b) => a + b, 0) : r.words.length;
    lastGh = r.gh;
    j += 11;
  });
  const v1 = j - 5 + (lastGh - 7);
  j += 3;
  diamonds(cells, j, inner, 'sampler.band.1');
  j += 11;
  // the house scene
  const h0 = j;
  j += SCENE_H;
  scene(cells, j, inner);
  const h1 = j;
  j += 7;
  const w0 = j;
  const wr = lineAt(S.wrought, j, SC.red, () => 'sampler.wrought', 'life/prayer/sampler/wrought', SAMPLER_CJK.wrought);
  wr.cells.forEach((c) => cells.push(c));
  j += Math.max(7, wr.gh);
  if (j > ROWS - BAND - 1) report('life/prayer/sampler/rows', 'the sampler', `${j} rows of ${ROWS - BAND - 1}`);
  GRID = {
    cells,
    words,
    boxes: {
      alpha: { i0: inner[0], j0: a0, i1: inner[1], j1: a1 },
      verse: { i0: inner[0], j0: v0, i1: inner[1], j1: v1 },
      house: { i0: inner[0], j0: h0, i1: inner[1], j1: h1 },
      wrought: { i0: inner[0], j0: w0, i1: inner[1], j1: w0 + wr.gh - 1 },
      all: { i0: 0, j0: 0, i1: COLS - 1, j1: ROWS - 1 },
    },
  };
  return GRID;
}

/** cell (i, j) → cloth 2D (m) from the sampler's bottom-left */
export const cellXY = (i: number, j: number): [number, number] => [(i + 0.5) * PITCH, (ROWS - j - 0.5) * PITCH];

/** a cell box → cloth 2D box */
export function boxXY(b: { i0: number; j0: number; i1: number; j1: number }) {
  const [x0, y1] = cellXY(b.i0, b.j0);
  const [x1, y0] = cellXY(b.i1, b.j1);
  return { x0: x0 - PITCH / 2, y0: y0 - PITCH / 2, x1: x1 + PITCH / 2, y1: y1 + PITCH / 2 };
}

/** the sampler as a wl-stitch plan: one 'cross' item per id (cells left to right, so a word stitches as it's sung) */
export function samplerPlan() {
  const g = samplerGrid();
  const byId = new Map<string, Cell[]>();
  for (const c of g.cells) {
    const key = c.fine ? `${c.id}|${c.color}|fine` : `${c.id}|${c.color}`;
    let l = byId.get(key);
    if (!l) byId.set(key, (l = []));
    l.push(c);
  }
  const items: { kind: 'cross'; cells: [number, number][]; cell: number; color: string; id: string }[] = [];
  // order: border, alphabet, bands, then the verse word by word, the house, the wrought line
  const rank = (id: string) => (id.startsWith('sampler.border') ? 0 : id.startsWith('sampler.alpha') ? 1 : id.startsWith('sampler.band') ? 2 : id.startsWith('sampler.w.') || id.startsWith('sampler.dot') ? 3 : id.startsWith('sampler.house') ? 4 : 5);
  const keys = [...byId.keys()].sort((a, b) => {
    const ia = a.split('|')[0];
    const ib = b.split('|')[0];
    const ra = rank(ia);
    const rb = rank(ib);
    if (ra !== rb) return ra - rb;
    if (ra === 3) {
      const wa = ia.startsWith('sampler.w.') ? Number(ia.split('.')[2]) : 1e3;
      const wb = ib.startsWith('sampler.w.') ? Number(ib.split('.')[2]) : 1e3;
      return wa - wb;
    }
    return 0;
  });
  for (const key of keys) {
    const [id, color, fine] = key.split('|');
    const cs = byId.get(key)!.sort((p, q) => p.i - q.i || q.j - p.j);
    items.push({ kind: 'cross', cells: cs.map((c) => cellXY(c.i, c.j)), cell: fine ? PITCH / 2 : PITCH, color, id });
  }
  return { plan: { items }, grid: g, w: COLS * PITCH, h: ROWS * PITCH };
}
