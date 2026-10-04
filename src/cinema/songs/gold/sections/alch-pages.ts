import type { GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import { GD } from '../palette.ts';
import { SHARED, D_ALCH } from '../copy.ts';
import { burin, keyline, contour, hatch, pathOf, wash, txt, shade, curve, h1, type P2 } from './d-art.ts';
import { furniture, foot, flow, rule, fleuron, headpiece } from './d-type.ts';

/**
 * The bridge's text pages (builder D, alch A0–A1):
 *   drawEndLeft / drawEndRight   the last spread of chapter one (its closing line, a tail-piece of the road to the
 *                                capital, THE END OF THE FIRST CHAPTER); turned over on the bar before "Five"
 *   drawOpening                  the second chapter's opening (right page): headpiece, CHAP. II., the title
 *                                (SHARED.book.chapter2), the dateline, a historiated initial F (a glass with a mind
 *                                growing in it, under the letter) and the justified body round it, a winged hourglass
 *                                tail-piece (five hundred years: time flies)
 * Words: copy.ts › D_ALCH.endPage, D_ALCH.opening, SHARED.book.chapter2.
 */

export function drawEndLeft(page: GdPage) {
  furniture(page, 'The first Chapter.', '47', 'gold/alch/end-L');
  page.text(D_ALCH.endPage.text, { x: -8.6, y: 12.4, w: 17.2, h: 3.0 }, { italic: true, size: 0.62, lines: 2, id: 'gold/alch/end-text' });
  // a tail-piece: an oval vignette of the road winding to the capital, a small figure on it
  page.draw((c, S) => {
    const cx = 0, cy = 2.4, rx = 6.4, ry = 4.3;
    const oval = Array.from({ length: 90 }, (_, i) => [S.x(cx + Math.cos((i / 90) * 6.283) * rx), S.y(cy + Math.sin((i / 90) * 6.283) * ry)] as P2);
    const clip = pathOf(oval);
    // sky: fine horizontal lines, heavier toward the top
    hatch(c, clip, { angle: 0, gap: S.s(0.11), w: S.s(0.05), tone: (_x, y) => 0.1 + 0.55 * (1 - (y - S.y(cy + ry)) / S.s(ry * 1.2)), floor: 0.15, box: [S.x(cx - rx), S.y(cy + ry), S.x(cx + rx), S.y(cy)] });
    // the hills: three bands receding, each hatched along its slope
    for (let k = 0; k < 3; k++) {
      const base = cy - 0.4 - k * 1.1;
      const hill = (u: number) => base + 0.9 * Math.sin(u * 3.1 + k * 1.7) * (0.6 + 0.4 * h1(k)) + 0.4 * Math.sin(u * 7 + k);
      const poly: P2[] = [];
      for (let i = 0; i <= 60; i++) {
        const x = cx - rx + (i / 60) * rx * 2;
        poly.push([S.x(x), S.y(hill((x - cx) / rx))]);
      }
      poly.push([S.x(cx + rx), S.y(cy - ry)], [S.x(cx - rx), S.y(cy - ry)]);
      const hp = pathOf(poly);
      c.save();
      c.clip(clip);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(hp);
      c.restore();
      c.save();
      c.clip(clip);
      contour(c, (u, v) => {
        const x = cx - rx + u * rx * 2;
        return [S.x(x), S.y(hill((x - cx) / rx) - v * 3)];
      }, { n: 26, w: S.s(0.05), tone: (u, v) => 0.25 + 0.2 * k + 0.25 * v + 0.15 * Math.sin(u * 9 + k), floor: 0.12, clip: hp });
      burin(c, poly.slice(0, 61), S.s(0.04), { taper: 0.05 });
      c.restore();
    }
    // the road: two lines converging to the horizon, a city's towers at its end
    c.save();
    c.clip(clip);
    const road = (side: number) => curve((u) => [S.x(cx + side * (1.4 - 1.3 * u) + Math.sin(u * 4) * 1.4 * (1 - u)), S.y(cy - ry + 0.2 + u * 4.3)] as P2, 40);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    const rp = [...road(-1), ...road(1).reverse()];
    c.fill(pathOf(rp));
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = INKC.black;
    burin(c, road(-1), S.s(0.04), { taper: 0.1 });
    burin(c, road(1), S.s(0.04), { taper: 0.1 });
    // the capital's towers on the horizon
    for (let i = 0; i < 7; i++) {
      const tx = cx + 0.4 + (i - 3) * 0.32, th = 0.5 + 0.6 * h1(i * 2.7);
      c.fillRect(S.x(tx - 0.07), S.y(cy + 0.7 + th), S.s(0.14), S.s(th));
      c.beginPath();
      c.moveTo(S.x(tx - 0.1), S.y(cy + 0.7 + th));
      c.lineTo(S.x(tx), S.y(cy + 0.95 + th));
      c.lineTo(S.x(tx + 0.1), S.y(cy + 0.7 + th));
      c.fill();
    }
    // a small walking figure with his satchel, near the foreground
    const fx = cx - 0.3, fy = cy - 2.6;
    c.beginPath();
    c.arc(S.x(fx), S.y(fy + 0.62), S.s(0.12), 0, Math.PI * 2);
    c.fill();
    burin(c, [[S.x(fx), S.y(fy + 0.5)], [S.x(fx + 0.02), S.y(fy + 0.05)]], S.s(0.14), { taper: 0.1, min: 0.6 });
    burin(c, [[S.x(fx), S.y(fy + 0.1)], [S.x(fx - 0.14), S.y(fy - 0.35)]], S.s(0.07), { taper: 0.2 });
    burin(c, [[S.x(fx + 0.02), S.y(fy + 0.1)], [S.x(fx + 0.16), S.y(fy - 0.35)]], S.s(0.07), { taper: 0.2 });
    c.fillRect(S.x(fx + 0.06), S.y(fy + 0.38), S.s(0.16), S.s(0.2));
    c.restore();
    keyline(c, oval, S.s(0.06), { lit: 0.3 });
    keyline(c, Array.from({ length: 90 }, (_, i) => [S.x(cx + Math.cos((i / 90) * 6.283) * (rx + 0.2)), S.y(cy + Math.sin((i / 90) * 6.283) * (ry + 0.2))] as P2), S.s(0.02), { lit: 0 });
  });
  page.paint((c, S) => {
    const oval = Array.from({ length: 90 }, (_, i) => [S.x(Math.cos((i / 90) * 6.283) * 6.4), S.y(2.4 + Math.sin((i / 90) * 6.283) * 4.3)] as P2);
    wash(c, pathOf(oval), '#E8D7AE', { alpha: 0.5, stray: S.s(0.15), seed: 41 });
    const hills: P2[] = [[S.x(-6.4), S.y(1.8)], [S.x(6.4), S.y(1.4)], [S.x(6.4), S.y(-1.9)], [S.x(-6.4), S.y(-1.9)]];
    wash(c, pathOf(hills), GD.verdigris, { alpha: 0.35, stray: S.s(0.2), seed: 42 });
  });
  page.text(D_ALCH.endPage.finis, { x: -7, y: -3.2, w: 14, h: 0.9 }, { caps: true, size: 0.42, weight: 600, lines: 1, id: 'gold/alch/end-finis' });
  page.draw((c, S) => fleuron(c, S, 0, -5.0, 1.2));
  foot(page, '', '', 'gold/alch/end-L');
}

export function drawEndRight(page: GdPage) {
  // a blank verso but for the printer's ornament and the catchword
  page.draw((c, S) => {
    for (let i = -2; i <= 2; i++) fleuron(c, S, i * 1.1, 13.2, 0.7);
  });
  foot(page, '', 'CHAP.', 'gold/alch/end-R');
}

/** the historiated initial: a square block, the letter in solid ink on a field of hatching, a glass with a growing mind in it */
function initial(c: CanvasRenderingContext2D, S: Scale, x0: number, y1: number, size: number, letter: string) {
  const P = (x: number, y: number): P2 => [S.x(x), S.y(y)];
  const x1 = x0 + size, y0 = y1 - size;
  const sq: P2[] = [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)];
  const clip = pathOf(sq);
  // the field: cross-hatched, darker toward the lower right
  hatch(c, clip, { angle: 0.0, gap: S.s(0.075), w: S.s(0.045), tone: (x, y) => 0.45 + 0.3 * ((x - S.x(x0)) / S.s(size)) + 0.2 * ((y - S.y(y1)) / S.s(size)), floor: 0.1, box: [S.x(x0), S.y(y1), S.x(x1), S.y(y0)] });
  hatch(c, clip, { angle: 0.78, gap: S.s(0.1), w: S.s(0.035), tone: (x, y) => -0.1 + 0.6 * ((x - S.x(x0)) / S.s(size)) + 0.3 * ((y - S.y(y1)) / S.s(size)), floor: 0.18, box: [S.x(x0), S.y(y1), S.x(x1), S.y(y0)] });
  // the glass with the mind, spared from the field at the lower right
  const gx = x0 + size * 0.68, gy = y0 + size * 0.32, gr = size * 0.2;
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.beginPath();
  c.arc(S.x(gx), S.y(gy), S.s(gr), 0, Math.PI * 2);
  c.rect(S.x(gx - gr * 0.25), S.y(gy + gr * 1.9), S.s(gr * 0.5), S.s(gr * 1.1));
  c.fill();
  c.restore();
  keyline(c, Array.from({ length: 48 }, (_, i) => P(gx + Math.cos((i / 48) * 6.283) * gr, gy + Math.sin((i / 48) * 6.283) * gr)), S.s(0.035), { lit: 0.6 });
  burin(c, [P(gx - gr * 0.25, gy + gr * 0.95), P(gx - gr * 0.25, gy + gr * 1.9)], S.s(0.03), { taper: 0.05 });
  burin(c, [P(gx + gr * 0.25, gy + gr * 0.95), P(gx + gr * 0.25, gy + gr * 1.9)], S.s(0.03), { taper: 0.05 });
  for (let k = 0; k < 7; k++) {
    const yy = gy - gr * 0.5 + (k / 7) * gr * 1.1;
    const half = Math.sqrt(Math.max(0, gr * gr * 0.62 - (yy - gy) * (yy - gy)));
    burin(c, curve((u) => P(gx - half + u * half * 2, yy + 0.04 * Math.sin(u * 14 + k)), 16), S.s(0.022), { taper: 0.3 });
  }
  // the letter: solid ink with a paper outline (a spared halo), slightly left of centre
  c.save();
  const fs = S.s(size * 0.92);
  c.font = `700 ${fs}px "Fraunces"`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const lx = S.x(x0 + size * 0.42), ly = S.y(y0 + size * 0.14);
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#000';
  c.lineJoin = 'round';
  c.lineWidth = S.s(0.22);
  c.strokeText(letter, lx, ly);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = INKC.black;
  c.fillText(letter, lx, ly);
  c.restore();
  keyline(c, sq, S.s(0.06), { lit: 0.3 });
}

/** a winged hourglass: the tail-piece for "five hundred years later" (time flies) */
function hourglass(c: CanvasRenderingContext2D, S: Scale, cx: number, cy: number, s: number) {
  const P = (x: number, y: number): P2 => [S.x(cx + x * s), S.y(cy + y * s)];
  // the glass: two bulbs, the frame's turned posts
  const bulb = (dir: number): P2[] => curve((u) => {
    const a = u * Math.PI;
    const y = dir * (0.08 + 0.92 * (1 - Math.cos(a)) * 0.5);
    const w = 0.08 + 0.42 * Math.sin(a * 0.5 + (dir > 0 ? 0 : 0)) * (0.4 + 0.6 * Math.sin(a));
    return P(w, y);
  }, 30);
  const right = [...bulb(1), ...bulb(-1).reverse()];
  const glass = [...right, ...right.map(([x, y]) => [2 * S.x(cx) - x, y] as P2).reverse()];
  keyline(c, glass, S.s(0.04 * s), { lit: 0.5 });
  // the sand: the top bulb nearly empty, the bottom heaped (it has run a long time)
  c.beginPath();
  c.moveTo(...P(-0.36, -0.85));
  c.quadraticCurveTo(...P(0, -0.35), ...P(0.36, -0.85));
  c.lineTo(...P(0.3, -0.92));
  c.lineTo(...P(-0.3, -0.92));
  c.fill();
  burin(c, [P(0, 0.06), P(0, -0.5)], S.s(0.025 * s), { taper: 0.1 });
  // frame: top and bottom boards, three posts
  for (const y of [1.0, -1.0]) c.fillRect(S.x(cx - 0.62 * s), S.y(cy + (y + 0.06) * s), S.s(1.24 * s), S.s(0.12 * s));
  for (const x of [-0.55, 0.55]) burin(c, [P(x, 0.95), P(x, -0.95)], S.s(0.06 * s), { taper: 0.02, swell: (u) => 1 + 0.6 * Math.sin(u * Math.PI * 6) * 0.5 });
  // wings: feathers fanning out on both sides, each a curved outline with hatching
  for (const sd of [-1, 1]) {
    for (let f = 0; f < 7; f++) {
      const a0 = 0.15 + f * 0.17;
      const len = 1.1 + 0.35 * Math.sin(f * 0.6) + f * 0.05;
      const tip = P(sd * (0.65 + Math.cos(a0) * len), 0.15 + Math.sin(a0) * len * 0.75);
      const root = P(sd * 0.62, 0.15 + f * 0.04);
      const mid = P(sd * (0.65 + Math.cos(a0) * len * 0.55), 0.15 + Math.sin(a0) * len * 0.5 + 0.12);
      burin(c, [root, mid, tip], S.s(0.05 * s), { taper: 0.35 });
      const mid2 = P(sd * (0.65 + Math.cos(a0 - 0.1) * len * 0.55), 0.15 + Math.sin(a0 - 0.1) * len * 0.5 - 0.02);
      burin(c, [root, mid2, tip], S.s(0.025 * s), { taper: 0.35 });
    }
  }
}

export function drawOpening(page: GdPage) {
  const O = D_ALCH.opening;
  furniture(page, O.head, '49', 'gold/alch/open');
  page.draw((c, S) =>
    headpiece(c, S, -8.6, 11.5, 8.6, 13.6, (cc, cx, cy, rx, ry) => {
      cc.save();
      cc.fillStyle = INKC.black;
      txt(cc, 'II', { x: cx - rx * 0.8, y: cy - ry * 0.7, w: rx * 1.6, h: ry * 1.4 }, { id: 'gold/alch/open-cartouche', maxSize: ry * 1.2, weight: 700, upper: true, align: 'center', maxLines: 1, padding: 1 });
      cc.restore();
    }),
  );
  page.text(O.chap, { x: -6, y: 11.0, w: 12, h: 0.9 }, { caps: true, size: 0.5, ink: 'red', weight: 640, lines: 1, id: 'gold/alch/open-chap' });
  page.text(SHARED.book.chapter2, { x: -8.4, y: 9.9, w: 16.8, h: 4.0 }, { caps: true, size: 0.78, weight: 640, lines: 3, lineHeight: 1.22, id: 'gold/alch/open-title' });
  rule(page, -4, 4, 5.55, { double: true });
  page.text(O.dateline, { x: -8, y: 5.15, w: 16, h: 0.9 }, { italic: true, size: 0.46, lines: 1, id: 'gold/alch/open-date' });
  // the historiated initial, then the body round it
  const IX = -8.5, IY = 3.9, IS = 3.8;
  page.draw((c, S) => initial(c, S, IX, IY, IS, O.initial));
  flow(page, O.body, [
    { x: IX + IS + 0.35, y: IY + 0.05, w: 8.5 - (IX + IS + 0.35), h: IS - 0.15 },
    { x: -8.5, y: IY - IS - 0.15, w: 17, h: 6.2 },
  ], { maxCap: 0.36, minCap: 0.22 });
  // the tail-piece
  page.draw((c, S) => hourglass(c, S, 0, -9.6, 1.55));
  foot(page, 'Gg', 'THE', 'gold/alch/open');
  page.paint((c, S) => {
    // the colourist touched the initial's glass in azurite and the hourglass's sand in ochre
    c.globalAlpha = 0.5;
    c.fillStyle = GD.azurite;
    c.beginPath();
    c.arc(S.x(IX + IS * 0.68), S.y(IY - IS + IS * 0.32), S.s(IS * 0.2), 0, Math.PI * 2);
    c.fill();
    c.fillStyle = GD.ochre;
    c.globalAlpha = 0.45;
    c.beginPath();
    c.ellipse(S.x(0), S.y(-9.6 - 1.05), S.s(0.55), S.s(0.4), 0, 0, Math.PI * 2);
    c.fill();
  });
  void shade;
  void contour;
}
