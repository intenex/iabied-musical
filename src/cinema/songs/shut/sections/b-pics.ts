import { INK, CLEAR, Picture, type Ink } from '../../../heroes/sd-cards.ts';
import { NATIONS, NATION_COUNT, NATIONS_SPREAD, nationOfSection, drawEmblem, sealPixels } from '../../../heroes/sd-seals.ts';
import { SEATS } from '../../../heroes/sd-stadium.ts';
import { B_CHORUS } from '../copy.ts';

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
}
/** a section counts (for `secs`) when it has at least this fraction of its band's fullest section's seats */
const SEC_MIN = 0.4;
const LAYOUT = new WeakMap<Picture, Layout>();
export function laidOut<T extends Picture>(p: T, L: Layout): T {
  LAYOUT.set(p, L);
  return p;
}
export const layOf = (p: Picture): Layout => LAYOUT.get(p) ?? { bands: BANDS_Y, text: BANDS_Y, content: CONTENT, narrow: false };
/** measure a region's layout (its seats' bands in picture rows); `narrow` for a 9:16 slice */
export function layoutOf(m: { idx: Int32Array; py: Float32Array; h: number; px?: Float32Array; w?: number }, narrow: boolean): Layout {
  const b: Record<0 | 1 | 2, [number, number]> = { 0: [1e9, -1e9], 1: [1e9, -1e9], 2: [1e9, -1e9] };
  for (let k = 0; k < m.idx.length; k++) {
    const band = SEATS.band[m.idx[k]] as 0 | 1 | 2;
    const y = m.py[k] * m.h;
    b[band][0] = Math.min(b[band][0], y);
    b[band][1] = Math.max(b[band][1], y);
  }
  for (const k of [0, 1, 2] as const) b[k] = [Math.floor(b[k][0]), Math.ceil(b[k][1])];
  const text = { ...b, 1: [b[1][0], Math.round(b[1][1] - (b[1][1] - b[1][0]) * BAND1_TUNNEL)] as [number, number] };
  return { bands: b, text, content: narrow ? CONTENT_NARROW : CONTENT_WIDE, narrow, secs: m.px && m.w ? sectionsOf(m.idx, m.px, m.w, m.py, m.h) : undefined };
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

export function chantPic(p: Picture) {
  p.fill(INK.red);
  const words = B_CHORUS.chant;
  const L = layOf(p);
  ([2, 1, 0] as const).forEach((band, k) => {
    if (!words[k]) return;
    const box = bandBox(p, band, L.narrow ? 1 : 4, 1);
    // 800, and a cell needs half its area inked: at 25 rows a 900's S closes its counters into an 8
    const o = { weight: 800, threshold: 0.5 };
    const secs = CHANT_DODGE ? L.secs?.[band] : undefined;
    p.text(words[k], secs?.length ? dodgeAisles(p, words[k], box, secs, INK.white, `b/chant/${k}`, o) : box, INK.white, { id: `b/chant/${k}`, ...o });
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
        all = 0;
      for (let y = y0; y < y1; y++) {
        const row = y * q.w;
        for (let x = 0; x < q.w; x++)
          if (q.px[row + x] === ink) {
            all++;
            if (!seat[x]) lost++;
          }
        for (const [l, r] of gaps) if (l >= 0 && r < q.w && q.px[row + l] === ink && q.px[row + r] === ink) lost += CHANT_SPLIT;
      }
      const cost = lost / Math.max(1, all) + 0.002 * Math.abs(dx) + 0.05 * (1 - k);
      if (cost < best.cost) best = { cost, box: b };
    }
  return best.box;
}

// ---------------------------------------------------------------- the treaty
/** the page: white, THE TREATY over its terms */
export function treatyPic(p: Picture) {
  p.fill(INK.white);
  p.text(B_CHORUS.treaty.title, bandBox(p, 2, layOf(p).narrow ? 1 : 10, 2), INK.black, { id: 'b/treaty/title', stretch: 1.8, maxLines: layOf(p).narrow ? 2 : 1 });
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
/** a lab door with a sign hung on it: PAUSED · BACK SOON */
export function pausePic(p: Picture) {
  p.fill(INK.white);
  // the door: black, down the middle of every band; a knob; the hanger's string from a nail at the top of band 2
  const B = layOf(p).bands;
  const Lay = layOf(p);
  const door = PAUSE_ON_SECTIONS && !Lay.narrow ? middlePair(p, Lay.secs?.[0]) : null;
  // the sign over band 1's aisle nearest the door's (the bands' aisles need not line up)
  const sign = door ? middlePair(p, Lay.secs?.[1], (door[0][1] + door[1][0]) / 2) : null;
  const x0 = door ? door[0][0] - 1 : cxAt(p, PAUSE_DOOR.x0),
    x1 = door ? door[1][1] + 1 : cxAt(p, PAUSE_DOOR.x1);
  p.rect(x0, 0, x1, p.h, INK.black);
  p.disc(x1 - (x1 - x0) * 0.1, (B[0][0] + B[0][1]) / 2 - 3, 2.2, INK.gold);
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
    p.rect(bx0, b1.y, bx1, b1.y + b1.h, INK.gold);
    p.rect(bx0 + 2, b1.y + 1, bx1 - 2, b1.y + b1.h - 1, INK.black);
    const w = B_CHORUS.pause.sign;
    const k = Math.ceil(w.length / 2);
    pairWords(p, [sign[0][0] + 1, sign[0][1]], [sign[1][0], sign[1][1] - 1], b1.y + 1.5, b1.h - 3, [w.slice(0, k), w.slice(k)], INK.gold, 'b/pause/sign', { stretch: 1.4 });
  } else {
    p.rect(b1.x, b1.y, b1.x + b1.w, b1.y + b1.h, INK.gold);
    p.rect(b1.x + 2, b1.y + 1, b1.x + b1.w - 2, b1.y + b1.h - 1, INK.black);
    p.text(B_CHORUS.pause.sign, { x: b1.x + 3, y: b1.y + 1.5, w: b1.w - 6, h: b1.h - 3 }, INK.gold, { id: 'b/pause/sign', stretch: 1.4 });
  }
  const narrow = layOf(p).narrow;
  const sub = B_CHORUS.pause.sub.split(' ');
  if (door && sub.length === 2) {
    const t0 = bandBox(p, 0, 2, 2);
    pairWords(p, door[0], door[1], t0.y, t0.h, [sub[0], sub[1]], INK.white, 'b/pause/sub', { stretch: 1.3, weight: 900 });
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
  p.text(B_CHORUS.promise[0], bandBox(p, 2, ix, 1.5, 0.05, 0.95), INK.black, { id: 'b/promise/0', stretch: 1.6 });
  p.text(B_CHORUS.promise[1], bandBox(p, 1, ix, 1.5, 0.05, 0.95), INK.black, { id: 'b/promise/1', stretch: 1.6 });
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
  p.text(B_CHORUS.release, bandBox(p, 2, narrow ? 1 : 4, narrow ? 1 : 2, 0.03, 0.97), INK.black, { id: 'b/release/head', stretch: 1.5, maxLines: narrow ? 2 : 1 });
  for (const band of [1, 0] as const) {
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
    p.text(line, bandBox(p, band, narrow ? 1 : 4, 1.5, 0.02, 0.98), INK.black, { id: `b/letter/label${k}`, stretch: 1.5, maxLines: narrow ? 2 : 1 });
  });
  return p;
}
/**
 * A power meter, its needle at k (0..1; past 0.7 is the red zone), on white paper (a dark ground reads as the crowd
 * between the cards from across the field): a gold dial arc over bands 2 and 1, its last stretch red, ticks, a thick
 * black needle on a hub
 */
export function meterPic(p: Picture, k: number) {
  p.fill(INK.white);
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
  // the needle and its hub
  const ang = Math.PI + Math.PI * Math.min(1, Math.max(0, k));
  p.line(cx, cy, cx + Math.cos(ang) * R * 0.95, cy + (Math.sin(ang) * R * 0.95) / p.aspect, 3.2, INK.black);
  p.disc(cx, cy, 3.4, INK.black);
  return p;
}
