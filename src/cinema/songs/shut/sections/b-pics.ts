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
 * the content's span across the far stand (0..1): the money shot frames the middle of the straight, so a word or a
 * pictogram stays inside it (the ends of the straight run on as ground)
 */
export const CONTENT: [number, number] = [0.1, 0.9];
/** the picture rows of each band in an 85-row picture over the whole height (v-row 84 at the top) */
export const BANDS_Y: Record<0 | 1 | 2, [number, number]> = { 2: [0, 25], 1: [31, 56], 0: [60, 85] };
/** a box (cells) inside a band, inset by `ix` cells each side and `iy` rows top and bottom */
export const bandBox = (p: Picture, band: 0 | 1 | 2, ix = 3, iy = 1.5, x0 = CONTENT[0], x1 = CONTENT[1]) => {
  const [a, b] = BANDS_Y[band];
  return { x: p.w * x0 + ix, y: a + iy, w: p.w * (x1 - x0) - 2 * ix, h: b - a - 2 * iy };
};

const FIELD_INK: Record<string, Ink> = { cardGold: INK.gold, cardGreen: INK.green, cardOrange: INK.orange, cardViolet: INK.violet, cardWhite: INK.white };
const fieldInk = (n: number) => FIELD_INK[NATIONS[n].fieldKey] ?? INK.white;
const markInk = (n: number) => FIELD_INK[NATIONS[n].markKey] ?? INK.white;

// ---------------------------------------------------------------- the chant
export function chantPic(p: Picture) {
  p.fill(INK.red);
  const words = B_CHORUS.chant;
  ([2, 1, 0] as const).forEach((band, k) => {
    // 800, and a cell needs half its area inked: at 25 rows a 900's S closes its counters into an 8
    if (words[k]) p.text(words[k], bandBox(p, band, 4, 1), INK.white, { id: `b/chant/${k}`, weight: 800, threshold: 0.5 });
  });
  return p;
}

// ---------------------------------------------------------------- the treaty
/** the page: white, THE TREATY over its terms */
export function treatyPic(p: Picture) {
  p.fill(INK.white);
  p.text(B_CHORUS.treaty.title, bandBox(p, 2, 10, 2), INK.black, { id: 'b/treaty/title', stretch: 1.8 });
  // the signature line (a black rule) across the bottom of band 1 (the terms are on the scoreboard: SHARED.treaty.line)
  const b1 = bandBox(p, 1, 8, 1);
  const yRule = Math.round(b1.y + b1.h * 0.9);
  p.rect(p.w * 0.12, yRule, p.w * 0.88, yRule + 1, INK.black);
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
      const x0 = p.w * 0.16,
        x1 = p.w * 0.84;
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
  const b1 = BANDS_Y[1],
    b2 = BANDS_Y[2];
  const x0 = p.w * 0.84,
    y0 = (b1[0] + b1[1]) / 2;
  p.line(x0 - p.w * 0.04, y0 - 2, x0, y0 + 6, 3.2, INK.black);
  p.line(x0, y0 + 6, x0 + p.w * 0.1, b2[0] + 6, 3.2, INK.black);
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
/** a lab door with a sign hung on it: PAUSED · BACK SOON */
export function pausePic(p: Picture) {
  p.fill(INK.white);
  // the door: black, down the middle of every band; its frame white; a knob
  const x0 = p.w * 0.3,
    x1 = p.w * 0.7;
  p.rect(x0, 0, x1, p.h, INK.black);
  p.disc(x1 - p.w * 0.05, (BANDS_Y[0][0] + BANDS_Y[0][1]) / 2 - 3, 2.2, INK.gold);
  // the hanger's string from a nail at the top of band 2 down to the sign
  const nx = (x0 + x1) / 2;
  p.disc(nx, BANDS_Y[2][0] + 4, 1.4, INK.gold);
  p.line(nx, BANDS_Y[2][0] + 4, x0 + p.w * 0.06, BANDS_Y[2][1] - 1, 0.9, INK.gold);
  p.line(nx, BANDS_Y[2][0] + 4, x1 - p.w * 0.06, BANDS_Y[2][1] - 1, 0.9, INK.gold);
  // the sign hung over band 1: a gold-edged board, PAUSED in gold on black (black ink on a light ground reads as the
  // crowd between the cards from across the field; light on dark reads as cards); under it on the door: BACK SOON
  const b1 = bandBox(p, 1, 0, 1, 0.31, 0.69);
  p.rect(b1.x, b1.y, b1.x + b1.w, b1.y + b1.h, INK.gold);
  p.rect(b1.x + 2, b1.y + 1, b1.x + b1.w - 2, b1.y + b1.h - 1, INK.black);
  p.text(B_CHORUS.pause.sign, { x: b1.x + 3, y: b1.y + 1.5, w: b1.w - 6, h: b1.h - 3 }, INK.gold, { id: 'b/pause/sign', stretch: 1.4 });
  p.text(B_CHORUS.pause.sub, bandBox(p, 0, 2, 2, 0.31, 0.69), INK.white, { id: 'b/pause/sub', stretch: 1.3, weight: 900 });
  return p;
}
/** WE PROMISE / TO BE CAREFUL, and the hand behind its back with its fingers crossed */
export function promisePic(p: Picture) {
  p.fill(INK.white);
  p.text(B_CHORUS.promise[0], bandBox(p, 2, 6, 1.5, 0.14, 0.86), INK.black, { id: 'b/promise/0', stretch: 1.6 });
  p.text(B_CHORUS.promise[1], bandBox(p, 1, 6, 1.5, 0.14, 0.86), INK.black, { id: 'b/promise/1', stretch: 1.6 });
  // band 0: a hand held behind a back (a jacket's hem across the band), its fingers crossed: gold, big
  const b0 = BANDS_Y[0];
  const cx = p.w * 0.5,
    cy = (b0[0] + b0[1]) / 2 + 3;
  p.rect(p.w * CONTENT[0], b0[0], p.w * CONTENT[1], b0[0] + 7, INK.black);
  p.shape(
    (c, _W, _H, kx, ky) => {
      const s = (b0[1] - b0[0]) * 0.42 * ky;
      c.translate(cx * kx, cy * ky);
      // the cuff (from the jacket hem), the fist, two fingers crossed
      c.fillRect(-s * 0.55, s * 0.55, s * 1.1, s * 0.8);
      c.beginPath();
      c.ellipse(0, s * 0.25, s * 0.9, s * 0.62, 0, 0, Math.PI * 2);
      c.fill();
      c.lineCap = 'round';
      c.lineWidth = s * 0.36;
      c.beginPath();
      c.moveTo(-s * 0.36, 0);
      c.lineTo(s * 0.26, -s * 1.25);
      c.moveTo(s * 0.32, 0);
      c.lineTo(-s * 0.22, -s * 1.25);
      c.stroke();
    },
    INK.gold,
  );
  return p;
}
/** a press release: FOR IMMEDIATE RELEASE over lines of type */
export function releasePic(p: Picture) {
  p.fill(INK.white);
  p.text(B_CHORUS.release, bandBox(p, 2, 4, 2, 0.16, 0.84), INK.black, { id: 'b/release/head', stretch: 1.5 });
  for (const band of [1, 0] as const) {
    const [a, b] = BANDS_Y[band];
    for (let y = a + 2, k = 0; y < b - 2; y += 4, k++) {
      const end = 0.92 - ((k * 37 + band * 11) % 23) / 100 - (y + 4 >= b - 2 && band === 0 ? 0.35 : 0);
      p.rect(p.w * 0.08, y, p.w * end, y + 2, INK.black);
    }
  }
  return p;
}

// ---------------------------------------------------------------- chorus 2: the letter and the meter
/** a sealed envelope: its flap's V, the wax seal of several nations where the flap meets, the address lines */
export function letterPic(p: Picture, nations = NATIONS_SPREAD(5, 2)) {
  p.fill(INK.white);
  const top = BANDS_Y[2][0],
    bot = BANDS_Y[0][1];
  const midY = (BANDS_Y[1][0] + BANDS_Y[1][1]) / 2;
  p.line(1, top + 1, p.w / 2, midY, 1.2, INK.black);
  p.line(p.w - 1, top + 1, p.w / 2, midY, 1.2, INK.black);
  // its label typed where the address goes: A SOMBERLY WRITTEN LETTER (the picture names itself; the board too)
  // two lines, big: at one line its letters are narrower than an aisle, and a tunnel aisle ate an M
  const label = B_CHORUS.board2.letter.replace(/ (WRITTEN)/, '\n$1');
  p.text(label, bandBox(p, 0, 2, 1, 0.3, 0.92), INK.black, { id: 'b/letter/label', maxLines: 2, stretch: 1.3 });
  // the wax seal: rings of several nations' colours
  const r = 9;
  nations.forEach((n, k) => p.ring(p.w / 2, midY, 0, r, (a) => (Math.floor(((a + Math.PI / 2) / (Math.PI * 2)) * nations.length + 0.5) % nations.length === k ? fieldInk(n) : CLEAR)));
  p.ring(p.w / 2, midY, 0, r * 0.45, () => INK.black);
  return p;
}
/**
 * A power meter, its needle at k (0..1; past 0.7 is the red zone), on white paper (a dark ground reads as the crowd
 * between the cards from across the field): a gold dial arc over bands 2 and 1, its last stretch red, ticks, a thick
 * black needle on a hub
 */
export function meterPic(p: Picture, k: number) {
  p.fill(INK.white);
  const cx = p.w / 2,
    cy = BANDS_Y[1][1] - 1;
  const R = Math.min(p.w * 0.34, (cy - 1.5) * p.aspect);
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
