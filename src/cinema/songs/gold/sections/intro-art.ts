import * as THREE from 'three';
import { INKC, h2, vnoise2, mkCanvas, mkTexture, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, washPath, setType, stipple, bboxOf, borderRules, fleuron, ruleOrn, gouge, dropCap, type P } from '../../../heroes/gd-print.ts';
import { fitText, fontString } from '../../../kit/fit.ts';
import { SHARED, A_INTRO, A_BOOK } from '../copy.ts';
import { GD } from '../palette.ts';
import { PIG, ashlar } from './a-art.ts';

/**
 * THE INTRO'S PLATES AND PAGES (builder A). Everything draws in page cm through a Scale (gd-book's page.draw /
 * page.paint, or a piece's own canvas), the engraver's light from the upper left:
 *
 *   drawTitlePage / paintTitlePage    the engraved architectural title page: two columns on plinths marked LEAD (♄)
 *                                     and GOLD (☉), an entablature on which the King stands (C's figure, TITLE_KING),
 *                                     the title on a hanging cloth (SHARED.book), the printer's device with its motto
 *                                     (A_INTRO.motto), the imprint in red
 *   drawTextPage                      the parable told in the book's own type (A_INTRO.text*): a historiated initial,
 *                                     justified roman, a running head and folio, a catchword
 *   drawGatePlate / paintGatePlate    the town gate in stone with its plank doors, where the broadside is pasted
 *   drawBroadside / paintBroadside    the King's broadside (SHARED.decree): a woodcut royal arms, BY THE KING, the
 *                                     prize, the rule in red, GOD SAVE THE KING, and a woodcut border of the town's
 *                                     people, figure by figure, each labelled (A_INTRO.border)
 *   WaxSeal                           the King's seal: red wax with a crown pressed in, a silk ribbon; it drops on a word
 */

// ---------------------------------------------------------------- symbols
/** ☉ the sun = gold (a circle and its point) */
export function sunSign(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, w = 0.05) {
  outline(c, S, ellipsePts(x, y, r, r, 36), w, { min: 0.8 });
  c.beginPath();
  c.arc(S.x(x), S.y(y), S.s(r * 0.22), 0, Math.PI * 2);
  c.fill();
}
/** ♄ Saturn = lead (a cross above a sickle) */
export function saturnSign(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, w = 0.05) {
  // a tall stroke crossed near its top, an 'h'-shoulder springing from its middle and ending in a little hook
  burin(c, S, [[x - r * 0.28, y + r * 1.0], [x - r * 0.28, y - r * 0.62]], w, { taper: 0.04 });
  burin(c, S, [[x - r * 0.62, y + r * 0.62], [x + r * 0.06, y + r * 0.62]], w, { taper: 0.04 });
  burin(c, S, smooth([[x - r * 0.28, y + r * 0.02], [x + r * 0.05, y + r * 0.3], [x + r * 0.36, y + r * 0.16], [x + r * 0.4, y - r * 0.3], [x + r * 0.22, y - r * 0.72], [x + r * 0.36, y - r * 0.98], [x + r * 0.56, y - r * 0.9]], false, 6), w, { taper: 0.12 });
}

/** a marbled paper (the pastedown inside a cover): combed bands of red, blue and ochre with black veins (the wash) */
export function paintMarbled(c: CanvasRenderingContext2D, S: Scale, box: { x0: number; y0: number; x1: number; y1: number }, seed = 0) {
  // a stone marble (the period's commonest pastedown): muted red, slate blue, ochre and grey, in irregular veined cells
  const cols = ['#9C4A36', '#5B7290', '#C2A060', '#4E5E6E', '#A8806A', '#D8C59A'];
  const N = 220;
  const dx = (box.x1 - box.x0) / N;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < 160; j++) {
      const x = box.x0 + i * dx, y = box.y0 + (j / 160) * (box.y1 - box.y0);
      // a nonpareil comb: stripes along y, dragged by a wave and a slow turbulence
      const wx = x + 2.2 * vnoise2(x * 0.35, y * 0.35, seed) + 0.8 * vnoise2(x * 1.1, y * 1.1, seed + 5);
      const wy = y + 2.2 * vnoise2(x * 0.35 + 9, y * 0.35, seed + 1);
      const cell = Math.floor(vnoise2(wx * 0.6, wy * 0.6, seed + 2) * 7.3 + vnoise2(wx * 1.7, wy * 1.7, seed + 3) * 2.1);
      const col = cols[((cell % cols.length) + cols.length) % cols.length];
      c.fillStyle = col;
      c.globalAlpha = 0.46;
      c.fillRect(S.x(x), S.y(y + (box.y1 - box.y0) / 160), S.s(dx) + 1, S.s((box.y1 - box.y0) / 160) + 1);
    }
  }
  c.globalAlpha = 1;
}
/** the marbling's dark veins (ink) */
export function drawMarbledVeins(c: CanvasRenderingContext2D, S: Scale, box: { x0: number; y0: number; x1: number; y1: number }, seed = 0) {
  // dark veins where the colour cells meet (the field's level steps), a fine broken line
  const N = 160, M = 230;
  const dx = (box.x1 - box.x0) / N, dy = (box.y1 - box.y0) / M;
  const lev = (x: number, y: number) => {
    const wx = x + 2.2 * vnoise2(x * 0.35, y * 0.35, seed) + 0.8 * vnoise2(x * 1.1, y * 1.1, seed + 5);
    const wy = y + 2.2 * vnoise2(x * 0.35 + 9, y * 0.35, seed + 1);
    return Math.floor(vnoise2(wx * 0.6, wy * 0.6, seed + 2) * 7.3 + vnoise2(wx * 1.7, wy * 1.7, seed + 3) * 2.1);
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const x = box.x0 + i * dx, y = box.y0 + j * dy;
      const a = lev(x, y);
      if (a !== lev(x + dx, y) || a !== lev(x, y + dy)) c.fillRect(S.x(x), S.y(y + dy), S.s(dx) * 1.2, S.s(dy) * 1.2);
    }
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#000';
  c.lineWidth = S.s(0.08);
  c.strokeRect(S.x(box.x0), S.y(box.y1), S.s(box.x1 - box.x0), S.s(box.y1 - box.y0));
  c.restore();
}

// ---------------------------------------------------------------- justified paragraphs
/**
 * A justified paragraph in the book's roman (cm box, x/y top-left), the first `indent.lines` lines narrowed by
 * `indent.w` (for a drop cap). The size is the largest that fits (≤ o.size cm cap); the layout is registered with
 * kit/fit's audit through fitText (the same text, box and size). Returns the size used (cm).
 */
export function paragraph(c: CanvasRenderingContext2D, S: Scale, text: string, box: { x: number; y: number; w: number; h: number }, o: { size: number; min?: number; lead?: number; indent?: { lines: number; w: number }; id: string; italic?: boolean; ink?: string; last?: 'left' | 'center' }) {
  const lead = o.lead ?? 1.32;
  const words = text.split(/\s+/).filter(Boolean);
  const layout = (capCm: number) => {
    const px = S.s(capCm / 0.7);
    c.font = fontString({ family: 'Fraunces', weight: 430, italic: o.italic }, px);
    const lines: { words: string[]; x: number; w: number }[] = [];
    let cur: string[] = [];
    const widthOf = (ws: string[]) => c.measureText(ws.join(' ')).width;
    for (const w of words) {
      const li = lines.length;
      const ind = o.indent && li < o.indent.lines ? S.s(o.indent.w) : 0;
      const maxW = S.s(box.w) - ind;
      if (!cur.length || widthOf([...cur, w]) <= maxW) cur.push(w);
      else {
        lines.push({ words: cur, x: ind, w: maxW });
        cur = [w];
      }
    }
    if (cur.length) {
      const li = lines.length;
      const ind = o.indent && li < o.indent.lines ? S.s(o.indent.w) : 0;
      lines.push({ words: cur, x: ind, w: S.s(box.w) - ind });
    }
    return { lines, px, lineH: px * lead * 0.72 };
  };
  let cap = o.size;
  let L = layout(cap);
  while (L.lines.length * L.lineH > S.s(box.h) && cap > (o.min ?? 0.15)) {
    cap *= 0.94;
    L = layout(cap);
  }
  // register with the fit audit (same text in the same box at this size; it reports an overflow if it can't fit)
  fitText(c, text, { x: S.x(box.x), y: S.y(box.y), w: S.s(box.w), h: S.s(box.h) }, { id: o.id, family: 'Fraunces', weight: 430, italic: o.italic, maxSize: L.px, minSize: S.s((o.min ?? 0.15) / 0.7), lineHeight: lead * 0.72, padding: 0 });
  c.save();
  c.fillStyle = o.ink ?? INKC.black;
  c.font = fontString({ family: 'Fraunces', weight: 430, italic: o.italic }, L.px);
  c.textBaseline = 'alphabetic';
  L.lines.forEach((ln, i) => {
    const y = S.y(box.y) + L.px * 0.74 + i * L.lineH;
    const last = i === L.lines.length - 1;
    if (last) {
      const tw = c.measureText(ln.words.join(' ')).width;
      const x0 = o.last === 'center' ? S.x(box.x) + ln.x + (ln.w - tw) / 2 : S.x(box.x) + ln.x;
      c.fillText(ln.words.join(' '), x0, y);
      return;
    }
    const ww = ln.words.map((w) => c.measureText(w).width);
    const gap = (ln.w - ww.reduce((a, b) => a + b, 0)) / Math.max(1, ln.words.length - 1);
    let x = S.x(box.x) + ln.x;
    ln.words.forEach((w, k) => {
      c.fillText(w, x, y);
      x += ww[k] + gap;
    });
  });
  c.restore();
  return cap;
}

// ---------------------------------------------------------------- the title page
/** where C's King figure stands on the title page (page cm: feet), and his height */
export const TITLE_KING = { x: 0, y: 9.15, h: 4.6 };
const TP = { x0: -9.3, x1: 9.3, y0: -13.6, y1: 14.3 };
export const TITLE_PLATE = { x0: TP.x0 - 0.25, y0: TP.y0 - 0.25, x1: TP.x1 + 0.25, y1: TP.y1 + 0.25 };

function column(c: CanvasRenderingContext2D, S: Scale, x: number, y0: number, y1: number, r: number) {
  const shaft = rectPts(x - r, y0, x + r, y1);
  hatch(c, S, pathCm(S, shaft), { box: bboxOf(shaft), gap: 0.055, angle: Math.PI / 2, tone: (xx) => {
    const u = (xx - x) / r;
    return Math.max(0, Math.min(1, 0.2 + 0.8 * (u * 0.5 + 0.5) ** 1.4 + 0.3 * Math.max(0, -u - 0.75) * 5));
  }, cross: 0.6 });
  // flutes
  for (let k = -3; k <= 3; k++) {
    const fx = x + (k / 3.6) * r;
    burin(c, S, [[fx, y0 + 0.3], [fx, y1 - 0.3]], 0.02 + 0.02 * Math.max(0, k / 3), { taper: 0.04 });
  }
  outline(c, S, shaft, 0.05);
  // base and capital (stacked mouldings)
  for (const [yy, hh, ww] of [[y0 - 0.35, 0.35, r * 1.35], [y0 - 0.6, 0.25, r * 1.55], [y1, 0.3, r * 1.3], [y1 + 0.3, 0.4, r * 1.6]] as const) {
    const m = rectPts(x - ww, yy, x + ww, yy + hh);
    hatch(c, S, pathCm(S, m), { box: bboxOf(m), gap: 0.05, angle: 0, tone: (xx) => 0.2 + 0.5 * Math.max(0, (xx - x) / ww), cross: 0.6 });
    outline(c, S, m, 0.04);
  }
  // volutes
  for (const s of [-1, 1]) {
    const vx = x + s * r * 1.45, vy = y1 + 0.5;
    const sp: P[] = [];
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * Math.PI * 3.2;
      const rr = 0.32 * (1 - i / 36);
      sp.push([vx + s * Math.cos(a) * rr, vy + Math.sin(a) * rr]);
    }
    burin(c, S, sp, 0.04, { taper: 0.2 });
  }
}

/** the title page's ink */
export function drawTitlePage(c: CanvasRenderingContext2D, S: Scale) {
  borderRules(c, S, TP, { w: 0.08, gap: 0.22 });
  // the ground: a paved floor in perspective under the arch
  const floor: P[] = [[TP.x0 + 0.4, TP.y0 + 0.4], [TP.x1 - 0.4, TP.y0 + 0.4], [TP.x1 - 0.4, -8.2], [TP.x0 + 0.4, -8.2]];
  hatch(c, S, pathCm(S, floor), { box: bboxOf(floor), gap: 0.06, angle: 0, tone: (x, y) => 0.32 + 0.25 * Math.max(0, (y + 9) / 4.6), cross: 0.55, third: 2 });
  for (let x = -9; x <= 9; x += 1.5) burin(c, S, [[x * 0.55, -8.2], [x, TP.y0 + 0.4]], 0.02, { taper: 0 });
  // the back wall between the columns: a niche of stone, dark at its edges
  const niche: P[] = [[-6.3, -8.2], [6.3, -8.2], [6.3, 7.5], [-6.3, 7.5]];
  hatch(c, S, pathCm(S, niche), { box: bboxOf(niche), gap: 0.055, angle: 0, tone: (x, y) => 0.42 + 0.45 * Math.abs(x / 6.3) ** 3 + 0.2 * Math.max(0, (y - 5) / 2.5), cross: 0.5 });
  for (let y = -7.8; y < 7.5; y += 0.6) burin(c, S, [[-6.3, y], [6.3, y]], 0.015, { taper: 0 });
  // plinths with their signs: LEAD ♄ and GOLD ☉
  for (const s of [-1, 1]) {
    const px = s * 7.45;
    const pl = rectPts(px - 1.45, -11.9, px + 1.45, -7.4);
    hatch(c, S, pathCm(S, pl), { box: bboxOf(pl), gap: 0.05, angle: 0, tone: (x) => 0.32 + 0.55 * Math.max(0, (x - px) / 1.45 + 0.2), cross: 0.55 });
    outline(c, S, pl, 0.05);
    // a sunk panel with the sign and the word
    const pn = rectPts(px - 1.1, -11.4, px + 1.1, -7.9);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pn));
    c.restore();
    outline(c, S, pn, 0.03);
    if (s < 0) saturnSign(c, S, px, -9.15, 0.75, 0.06);
    else sunSign(c, S, px, -9.15, 0.62, 0.06);
    setType(c, S, s < 0 ? A_INTRO.plinthL : A_INTRO.plinthR, { x: px - 1.0, y: -10.25, w: 2.0, h: 0.8 }, { id: `gold/intro/plinth-${s}`, caps: true, weight: 640, size: 0.5, tracking: 0.16 });
    column(c, S, px, -6.8, 6.9, 0.78);
  }
  // the entablature
  const ent = rectPts(TP.x0 + 0.5, 7.6, TP.x1 - 0.5, 9.1);
  hatch(c, S, pathCm(S, ent), { box: bboxOf(ent), gap: 0.045, angle: 0, tone: (x, y) => 0.3 + 0.5 * Math.max(0, (8.0 - y) / 0.4), cross: 0.5 });
  outline(c, S, ent, 0.05);
  for (const y of [7.95, 8.75]) burin(c, S, [[TP.x0 + 0.5, y], [TP.x1 - 0.5, y]], 0.03, { taper: 0 });
  // dentils
  for (let x = TP.x0 + 0.7; x < TP.x1 - 0.6; x += 0.32) {
    const d = rectPts(x, 7.62, x + 0.16, 7.92);
    hatch(c, S, pathCm(S, d), { box: bboxOf(d), gap: 0.035, angle: Math.PI / 2, tone: () => 0.75, cross: 2 });
  }
  // a smoking crucible (an urn) at each end of the entablature
  for (const s of [-1, 1]) {
    const ux = s * 7.4;
    const urn = smooth([[ux - 0.7, 9.1], [ux - 0.9, 9.8], [ux - 0.6, 10.5], [ux + 0.6, 10.5], [ux + 0.9, 9.8], [ux + 0.7, 9.1]], false, 6);
    hatch(c, S, pathCm(S, urn), { box: bboxOf(urn), gap: 0.05, kind: 'bend', bend: 0.15, angle: 0, tone: (x) => 0.2 + 0.6 * Math.max(0, (x - ux) / 0.9 + 0.2), cross: 0.6 });
    outline(c, S, urn, 0.045);
    for (let k = 0; k < 3; k++) {
      const sm: P[] = [];
      for (let i = 0; i <= 18; i++) {
        const u = i / 18;
        sm.push([ux + (k - 1) * 0.25 + Math.sin(u * 7 + k * 2) * 0.22 * u, 10.6 + u * 2.2]);
      }
      burin(c, S, sm, 0.035, { taper: 0.4 });
    }
  }
  // a glory of engraved rays behind the King (he stands on the entablature's middle)
  for (let k = 0; k < 46; k++) {
    const a = Math.PI * (0.06 + (0.88 * k) / 45);
    const L = k % 2 ? 3.4 : 4.4;
    const r0 = 0.6;
    burin(c, S, [[Math.cos(a) * r0, 11.5 + Math.sin(a) * r0 * 0.9], [Math.cos(a) * (r0 + L), 11.5 + Math.sin(a) * (r0 + L) * 0.62]], k % 2 ? 0.03 : 0.05, { taper: 0.5 });
  }
  // the King's dais (C's figure stands on it): a low step with a fringed cloth
  const dais = rectPts(-2.0, 9.1, 2.0, 9.32);
  hatch(c, S, pathCm(S, dais), { box: bboxOf(dais), gap: 0.04, angle: 0, tone: () => 0.6, cross: 2 });
  outline(c, S, dais, 0.04);
  for (let x = -1.9; x <= 1.9; x += 0.16) burin(c, S, [[x, 9.1], [x + 0.02, 8.92]], 0.025, { taper: 0.3 });
  // the hanging cloth with the title
  const cloth = smooth([[-5.6, 6.8], [0, 7.05], [5.6, 6.8], [5.5, 0.4], [4.2, -0.4], [0, -0.2], [-4.2, -0.4], [-5.5, 0.4]], true, 8);
  hatch(c, S, pathCm(S, cloth), { box: bboxOf(cloth), gap: 0.06, angle: Math.PI / 2, tone: (x) => 0.06 + 0.2 * Math.max(0, Math.sin(x * 1.3)) + 0.25 * Math.max(0, Math.abs(x) / 5.6 - 0.8) * 5, cross: 2, third: 2 });
  outline(c, S, cloth, 0.05);
  // its fold lines and tassels
  for (const x of [-4.8, -2.2, 2.2, 4.8]) burin(c, S, smooth([[x, 6.9], [x + 0.12, 3], [x - 0.1, 0.0]], false, 6), 0.03, { taper: 0.3 });
  for (const x of [-5.4, 5.4]) {
    burin(c, S, [[x, 0.4], [x, -0.5]], 0.03, { taper: 0 });
    const tas = smooth([[x - 0.15, -0.5], [x + 0.15, -0.5], [x + 0.22, -1.1], [x - 0.22, -1.1]], true, 4);
    hatch(c, S, pathCm(S, tas), { box: bboxOf(tas), gap: 0.04, angle: Math.PI / 2, tone: () => 0.7, cross: 2 });
  }
  // the title: red caps over two lines, the sub in black italic, a rule
  setType(c, S, SHARED.book.title, { x: -5.0, y: 6.3, w: 10.0, h: 2.6 }, { id: 'gold/intro/title', caps: true, weight: 700, size: 1.0, lines: 2, ink: INKC.red, tracking: 0.12, lineHeight: 1.25 });
  ruleOrn(c, S, -3.6, 3.6, 3.35, 0.035);
  setType(c, S, SHARED.book.sub, { x: -4.8, y: 2.9, w: 9.6, h: 2.9 }, { id: 'gold/intro/sub', italic: true, size: 0.52, lines: 3, lineHeight: 1.18 });
  // the printer's device below: an oval medallion with a furnace and crucible, the motto on a ribbon
  const med = ellipsePts(0, -4.4, 2.5, 2.0, 64);
  const medIn = ellipsePts(0, -4.4, 2.15, 1.65, 64);
  hatch(c, S, pathCm(S, med), { box: bboxOf(med), gap: 0.045, kind: 'rings', center: [0, -4.4], tone: () => 0.62, cross: 2 });
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, medIn));
  c.restore();
  outline(c, S, med, 0.05);
  outline(c, S, medIn, 0.035);
  // inside: a small furnace with a crucible and a flame
  const furn: P[] = [[-0.9, -5.7], [0.9, -5.7], [0.75, -4.3], [-0.75, -4.3]];
  hatch(c, S, pathCm(S, furn), { box: bboxOf(furn), gap: 0.05, angle: 0, tone: (x) => 0.25 + 0.5 * Math.max(0, x / 0.9 + 0.2), cross: 0.6 });
  outline(c, S, furn, 0.04);
  for (let y = -5.4; y < -4.3; y += 0.28) burin(c, S, [[-0.85, y], [0.85, y]], 0.012, { taper: 0 });
  const mouth = ellipsePts(0, -5.1, 0.32, 0.22, 20);
  hatch(c, S, pathCm(S, mouth), { box: bboxOf(mouth), gap: 0.035, angle: 0, tone: () => 0.95, cross: 0.4 });
  const cru = smooth([[-0.45, -4.3], [-0.55, -3.7], [0.55, -3.7], [0.45, -4.3]], false, 4);
  hatch(c, S, pathCm(S, [...cru]), { box: bboxOf(cru), gap: 0.04, kind: 'bend', bend: 0.08, angle: 0, tone: (x) => 0.2 + 0.6 * Math.max(0, x / 0.55), cross: 0.6 });
  outline(c, S, cru, 0.035);
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k - 2) * 0.32;
    burin(c, S, [[Math.cos(a) * 0.1, -3.5], [Math.cos(a) * 0.5, -3.5 + 0.55 + 0.15 * (k % 2)]], 0.03, { taper: 0.4 });
  }
  // the motto's ribbon across the medallion's foot
  const rib: P[] = [];
  for (let i = 0; i <= 20; i++) rib.push([-2.9 + (i / 20) * 5.8, -6.55 + Math.sin((i / 20) * Math.PI) * 0.25]);
  const ribB = [...rib.map(([x, y]) => [x, y + 0.36] as P), ...rib.slice().reverse().map(([x, y]) => [x, y - 0.36] as P)];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, ribB));
  c.restore();
  outline(c, S, ribB, 0.035);
  setType(c, S, A_INTRO.motto, { x: -2.5, y: -6.25, w: 5.0, h: 0.6 }, { id: 'gold/intro/motto', caps: true, weight: 600, size: 0.26, tracking: 0.16 });
  // the imprint, red and black, across the foot between the plinths; the red date's
  // figures sit clear above the frame's hairline (TP.y0 + 0.22), never on it
  const imp = SHARED.book.imprint.split(' · ');
  setType(c, S, imp[0], { x: -5.8, y: -11.9, w: 11.6, h: 0.75 }, { id: 'gold/intro/imprint-1', caps: true, weight: 560, size: 0.36, tracking: 0.1 });
  setType(c, S, imp[1] ?? '', { x: -3, y: -12.65, w: 6, h: 0.75 }, { id: 'gold/intro/imprint-2', caps: true, weight: 640, size: 0.42, ink: INKC.red, tracking: 0.2 });
}

/** the title page's hand-colour */
export function paintTitlePage(c: CanvasRenderingContext2D, S: Scale) {
  washPath(c, S, smooth([[-5.6, 6.8], [0, 7.05], [5.6, 6.8], [5.5, 0.4], [4.2, -0.4], [0, -0.2], [-4.2, -0.4], [-5.5, 0.4]], true, 8), '#E9B7A2', { alpha: 0.55, stray: 0.12 });
  for (const s of [-1, 1]) {
    washPath(c, S, rectPts(s * 7.45 - 0.8, -6.8, s * 7.45 + 0.8, 6.9), PIG.stone, { alpha: 0.4, seed: s + 3 });
    washPath(c, S, rectPts(s * 7.45 - 1.45, -11.9, s * 7.45 + 1.45, -7.4), s < 0 ? '#9AA0A6' : GD.ochre, { alpha: 0.6, seed: s + 5 });
  }
  washPath(c, S, ellipsePts(0, -4.4, 2.5, 2.0, 48), GD.verdigris, { alpha: 0.4, seed: 9 });
  washPath(c, S, rectPts(-6.3, -8.2, 6.3, 7.5), '#B8A27A', { alpha: 0.45, seed: 11 });
  washPath(c, S, rectPts(TP.x0 + 0.4, TP.y0 + 0.4, TP.x1 - 0.4, -8.2), '#A89070', { alpha: 0.4, seed: 12 });
}

// ---------------------------------------------------------------- the text page (left page of the decree spread)
export function drawTextPage(c: CanvasRenderingContext2D, S: Scale) {
  setType(c, S, A_BOOK.runningHead[0], { x: -8.5, y: 14.6, w: 13, h: 0.7 }, { id: 'gold/intro/rh-l', caps: true, weight: 560, size: 0.34, align: 'left', tracking: 0.2 });
  setType(c, S, '2', { x: -10.2, y: 14.6, w: 1.2, h: 0.7 }, { id: 'gold/intro/folio-2', size: 0.34, align: 'left' });
  burin(c, S, [[-8.5, 13.7], [8.5, 13.7]], 0.025, { taper: 0 });
  // a headpiece: a band of printer's flowers
  for (let x = -7.6; x <= 7.6; x += 0.95) fleuron(c, S, x, 12.6, 0.62, (Math.round(x * 10) % 2) * Math.PI);
  setType(c, S, A_INTRO.textHead, { x: -8.5, y: 11.6, w: 17, h: 1.1 }, { id: 'gold/intro/text-head', caps: true, weight: 640, size: 0.58, tracking: 0.18 });
  // the historiated initial and the text
  dropCap(c, S, A_INTRO.textCap, { x: -8.5, y: 9.8, s: 3.0 }, { id: 'gold/intro/cap' });
  paragraph(c, S, A_INTRO.textBody, { x: -8.5, y: 9.8, w: 17, h: 12.6 }, { size: 0.5, indent: { lines: 4, w: 3.35 }, id: 'gold/intro/text-body' });
  ruleOrn(c, S, -4, 4, -4.2, 0.03);
  setType(c, S, A_INTRO.textTail, { x: -8.5, y: -4.9, w: 17, h: 1.6 }, { id: 'gold/intro/text-tail', italic: true, size: 0.46, lines: 2 });
  // a tailpiece: a little engraved crown over crossed sceptres (the King's mark)
  {
    const cy = -9.6;
    const crown: P[] = [[-1.6, cy], [1.6, cy], [1.9, cy + 1.5], [1.0, cy + 0.8], [0, cy + 1.9], [-1.0, cy + 0.8], [-1.9, cy + 1.5]];
    hatch(c, S, pathCm(S, crown), { box: bboxOf(crown), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.2 + 0.5 * Math.max(0, x / 1.9 + 0.2), cross: 0.6 });
    outline(c, S, crown, 0.05);
    for (const [x, y] of [[-1.9, cy + 1.5], [0, cy + 1.9], [1.9, cy + 1.5]]) {
      c.beginPath();
      c.arc(S.x(x), S.y(y + 0.18), S.s(0.18), 0, Math.PI * 2);
      c.fill();
    }
    const band = rectPts(-1.7, cy - 0.5, 1.7, cy);
    hatch(c, S, pathCm(S, band), { box: bboxOf(band), gap: 0.045, angle: 0, tone: () => 0.6, cross: 0.5 });
    outline(c, S, band, 0.04);
    for (const s of [-1, 1]) burin(c, S, [[s * 2.6, cy - 1.8], [-s * 2.4, cy + 2.4]], 0.07, { taper: 0.1 });
  }
  // the catchword at the foot
  setType(c, S, 'BY', { x: 5.5, y: -14.3, w: 3, h: 0.6 }, { id: 'gold/intro/catch', size: 0.34, align: 'right' });
}

// ---------------------------------------------------------------- the gate plate (right page of the decree spread)
export const GATE_PLATE = { x0: -9.3, x1: 9.3, y0: -12.6, y1: 13.6 };
/** the broadside pasted on the gate (page cm: its centre), and its size */
export const BROADSIDE = { x: 0, y: 0.2, w: 12.4, h: 16.4 };

export function drawGatePlate(c: CanvasRenderingContext2D, S: Scale) {
  const G = GATE_PLATE;
  borderRules(c, S, G, { w: 0.07, gap: 0.2 });
  setType(c, S, A_BOOK.runningHead[1], { x: -6.5, y: 15.4, w: 15, h: 0.7 }, { id: 'gold/intro/rh-r', caps: true, weight: 560, size: 0.34, align: 'right', tracking: 0.2 });
  setType(c, S, '3', { x: 9.0, y: 15.4, w: 1.2, h: 0.7 }, { id: 'gold/intro/folio-3', size: 0.34, align: 'right' });
  // masonry: dressed ashlar, each block cut in its own tone with chamfered edges
  ashlar(c, S, { x0: G.x0 + 0.35, y0: G.y0 + 0.35, x1: G.x1 - 0.35, y1: G.y1 - 0.35 }, { course: 1.2, tone: 0.34, seed: 2 });
  // the arch: voussoirs round a dark opening; the plank doors closed in it
  const ax = 0, ay = -12.2, aw = 13.6, ah = 21.5;
  const arch: P[] = [[ax - aw / 2, ay], [ax + aw / 2, ay], [ax + aw / 2, ay + ah - aw / 2], ...Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI;
    return [ax + Math.cos(a) * aw / 2, ay + ah - aw / 2 + Math.sin(a) * aw / 2] as P;
  }).slice(1, -1), [ax - aw / 2, ay + ah - aw / 2]];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, arch));
  c.restore();
  // voussoirs
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    const r0 = aw / 2, r1 = aw / 2 + 1.1;
    burin(c, S, [[ax + Math.cos(a) * r0, ay + ah - aw / 2 + Math.sin(a) * r0], [ax + Math.cos(a) * r1, ay + ah - aw / 2 + Math.sin(a) * r1]], 0.04, { taper: 0 });
  }
  const ring: P[] = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI;
    return [ax + Math.cos(a) * (aw / 2 + 1.1), ay + ah - aw / 2 + Math.sin(a) * (aw / 2 + 1.1)] as P;
  });
  burin(c, S, ring, 0.05, { taper: 0 });
  // the doors: vertical planks with iron straps and nails
  const doors = arch;
  hatch(c, S, pathCm(S, doors), { box: bboxOf(doors), gap: 0.07, angle: Math.PI / 2, tone: (x) => 0.38 + 0.25 * (x / (aw / 2) * 0.5 + 0.5), cross: 0.65, jitter: 0.02 });
  for (let x = ax - aw / 2 + 1.1; x < ax + aw / 2; x += 1.1) burin(c, S, [[x, ay], [x, ay + ah - aw / 2 + Math.sqrt(Math.max(0, (aw / 2) ** 2 - (x - ax) ** 2)) - 0.05]], 0.045, { taper: 0 });
  burin(c, S, [[ax, ay], [ax, ay + ah]], 0.08, { taper: 0 });
  for (const y of [ay + 2.2, ay + 7.5, ay + 13]) {
    burin(c, S, [[ax - aw / 2 + 0.3, y], [ax - 0.3, y]], 0.22, { taper: 0.02 });
    burin(c, S, [[ax + 0.3, y], [ax + aw / 2 - 0.3, y]], 0.22, { taper: 0.02 });
    for (let x = ax - aw / 2 + 0.7; x < ax + aw / 2 - 0.4; x += 0.9) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.beginPath();
      c.arc(S.x(x), S.y(y), S.s(0.06), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
  outline(c, S, arch, 0.07);
  // the broadside's paste shadow is drawn by its own piece; a ground line at the foot
  burin(c, S, [[G.x0 + 0.35, G.y0 + 0.75], [G.x1 - 0.35, G.y0 + 0.75]], 0.05, { taper: 0 });
  setType(c, S, `${A_INTRO.gatePlate}.  ${A_INTRO.gateCaption}`, { x: -8.5, y: -13.0, w: 17, h: 0.8 }, { id: 'gold/intro/gate-cap', italic: true, size: 0.42 });
}

export function paintGatePlate(c: CanvasRenderingContext2D, S: Scale) {
  washPath(c, S, rectPts(GATE_PLATE.x0 + 0.35, GATE_PLATE.y0 + 0.35, GATE_PLATE.x1 - 0.35, GATE_PLATE.y1 - 0.35), PIG.stone, { alpha: 0.45, stray: 0.15 });
  washPath(c, S, rectPts(-6.8, -12.2, 6.8, 2.5), PIG.timber, { alpha: 0.5, seed: 3 });
}

// ---------------------------------------------------------------- the broadside
const B = BROADSIDE;
/** the border's cells (broadside-local cm: x0, y0, x1, y1) in reading order round the frame, bottom row first */
export function borderCells() {
  const hw = B.w / 2, hh = B.h / 2;
  const side = 1.95, top = 3.0, bot = 3.3;
  const cells: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const bw = B.w / 6;
  for (let i = 0; i < 6; i++) cells.push({ x0: -hw + i * bw, y0: -hh, x1: -hw + (i + 1) * bw, y1: -hh + bot });
  const ch = (B.h - top - bot) / 3;
  for (let i = 0; i < 3; i++) cells.push({ x0: hw - side, y0: -hh + bot + i * ch, x1: hw, y1: -hh + bot + (i + 1) * ch });
  for (let i = 2; i >= 0; i--) cells.push({ x0: -hw, y0: -hh + bot + i * ch, x1: -hw + side, y1: -hh + bot + (i + 1) * ch });
  return { cells, side, top, bot };
}
/** the inner text box (broadside cm) */
export function broadsideText() {
  const { side, top, bot } = borderCells();
  return { x0: -B.w / 2 + side + 0.3, x1: B.w / 2 - side - 0.3, y0: -B.h / 2 + bot + 0.3, y1: B.h / 2 - top - 0.2 };
}
/** where the rule clause sits and where the seal lands (broadside cm) */
export const RULE_BOX = { x: -3.95, y: -0.55, w: 7.9, h: 2.95 };
export const SEAL_AT: P = [4.25, -4.55];

export type WoodKind = 'baker' | 'sister' | 'washer' | 'baby' | 'smith' | 'shepherd' | 'miller' | 'oldman' | 'children' | 'fiddler' | 'goosegirl' | 'priest';
const KINDS: WoodKind[] = ['baker', 'sister', 'washer', 'baby', 'smith', 'shepherd', 'miller', 'oldman', 'children', 'fiddler', 'goosegirl', 'priest'];

/**
 * A woodcut figure in the manner of the period's broadside cuts: a bold black silhouette, its lit (left) side opened
 * up by white gouges that follow the cloth, a white face in three-quarter profile, hands white, a prop that says who
 * it is. (cx, base): its feet; h: its height (cm).
 */
export function woodFigure(c: CanvasRenderingContext2D, S: Scale, cx: number, base: number, h: number, kind: WoodKind, seed = 0) {
  const u = h;
  const q = (x: number, y: number): P => [cx + x * u, base + y * u];
  const sm = (ctrl: [number, number][], closed = true, n = 6) => smooth(ctrl.map(([x, y]) => q(x, y)), closed, n);
  const lw = (k: number) => k * u;
  const black = (pts: P[]) => c.fill(pathCm(S, pts));
  const white = (pts: P[], line = 0.012) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pts));
    c.restore();
    outline(c, S, pts, lw(line), { min: 0.55, woodcut: true, seed });
  };
  /** white gouges across a black shape along a flow (lines bending with `bend`), denser toward the light (left) */
  const gouges = (pts: P[], angle: number, gap: number, bend = 0, lit = 1) => {
    const bb = bboxOf(pts);
    c.save();
    c.clip(pathCm(S, pts));
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const mx = (bb.x0 + bb.x1) / 2, my = (bb.y0 + bb.y1) / 2;
    const R = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 2 + gap;
    const w0 = bb.x1 - bb.x0;
    for (let k = -R; k <= R; k += gap * u) {
      const line: P[] = [];
      for (let s2 = -R; s2 <= R; s2 += gap * u * 0.4) {
        const v = s2 / R;
        line.push([mx + ca * s2 - sa * (k + bend * u * (1 - v * v)), my + sa * s2 + ca * (k + bend * u * (1 - v * v))]);
      }
      burin(c, S, line, 0, {
        taper: 0.15,
        jitter: gap * u * 0.15,
        seed: seed + k,
        ink: '#000',
        widthAt: (x) => {
          const l = 1 - (x - bb.x0) / Math.max(1e-6, w0);
          return Math.max(0, (l * 1.25 - 0.32) * lit) * gap * u * 0.62;
        },
      });
    }
    c.restore();
  };
  const face = (hx: number, hy: number, r: number, hair: 'coif' | 'hat' | 'cap' | 'hood' | 'bare' | 'kerchief') => {
    // three-quarter profile facing right: brow, nose, lips, chin
    const f = sm([[hx - r, hy + r * 0.2], [hx - r * 0.6, hy + r * 1.05], [hx + r * 0.55, hy + r * 1.0], [hx + r * 0.95, hy + r * 0.35], [hx + r * 1.22, hy - r * 0.05], [hx + r * 0.95, hy - r * 0.2], [hx + r * 1.0, hy - r * 0.5], [hx + r * 0.7, hy - r * 0.95], [hx - r * 0.2, hy - r * 1.05], [hx - r * 0.9, hy - r * 0.5]], true, 5);
    white(f, 0.011);
    // the eye, a brow, the mouth
    burin(c, S, [q(hx + r * 0.32, hy + r * 0.18), q(hx + r * 0.62, hy + r * 0.2)], lw(0.011), { taper: 0.3 });
    burin(c, S, [q(hx + r * 0.25, hy + r * 0.42), q(hx + r * 0.7, hy + r * 0.45)], lw(0.008), { taper: 0.4 });
    burin(c, S, [q(hx + r * 0.62, hy - r * 0.45), q(hx + r * 0.9, hy - r * 0.42)], lw(0.008), { taper: 0.4 });
    // the hair or headgear
    if (hair === 'coif' || hair === 'kerchief') {
      const cf = sm([[hx - r * 1.25, hy - r * 0.6], [hx - r * 1.2, hy + r * 0.9], [hx - r * 0.2, hy + r * 1.55], [hx + r * 0.85, hy + r * 1.25], [hx + r * 0.55, hy + r * 0.85], [hx - r * 0.55, hy + r * 0.75], [hx - r * 0.6, hy - r * 0.55]], true, 5);
      white(cf, 0.012);
      for (let k = 0; k < 3; k++) burin(c, S, [q(hx - r * (1.05 - k * 0.2), hy - r * 0.4), q(hx - r * (0.85 - k * 0.3), hy + r * 1.1)], lw(0.006), { taper: 0.4 });
      if (hair === 'kerchief') black(sm([[hx - r * 1.3, hy - r * 0.7], [hx - r * 1.6, hy - r * 1.4], [hx - r * 1.0, hy - r * 1.1]], true, 3));
    } else if (hair === 'hat') {
      black(sm([[hx - r * 1.8, hy + r * 0.85], [hx - r * 0.2, hy + r * 1.05], [hx + r * 1.9, hy + r * 0.8], [hx + r * 1.6, hy + r * 0.62], [hx - r * 1.5, hy + r * 0.62]], true, 4));
      black(sm([[hx - r * 0.95, hy + r * 0.85], [hx - r * 0.8, hy + r * 1.9], [hx + r * 0.75, hy + r * 1.95], [hx + r * 0.9, hy + r * 0.85]], true, 4));
      black(sm([[hx - r * 1.0, hy + r * 0.7], [hx - r * 1.15, hy - r * 0.3], [hx - r * 0.7, hy - r * 0.2], [hx - r * 0.55, hy + r * 0.6]], true, 4));
    } else if (hair === 'cap') {
      black(sm([[hx - r * 1.15, hy + r * 0.45], [hx - r * 0.9, hy + r * 1.35], [hx + r * 0.4, hy + r * 1.5], [hx + r * 1.05, hy + r * 0.8], [hx + r * 0.6, hy + r * 0.7], [hx - r * 0.6, hy + r * 0.75]], true, 4));
      black(sm([[hx - r * 1.05, hy + r * 0.5], [hx - r * 1.15, hy - r * 0.35], [hx - r * 0.75, hy - r * 0.25], [hx - r * 0.6, hy + r * 0.5]], true, 4));
    } else if (hair === 'hood') {
      const hd = sm([[hx - r * 1.5, hy - r * 1.6], [hx - r * 1.55, hy + r * 1.0], [hx - r * 0.2, hy + r * 1.7], [hx + r * 1.2, hy + r * 1.15], [hx + r * 0.7, hy + r * 0.9], [hx - r * 0.6, hy + r * 0.85], [hx - r * 0.75, hy - r * 1.3]], true, 5);
      black(hd);
      gouges(hd, Math.PI / 2 - 0.3, 0.025, 0.01);
      // a beard
      const bd = sm([[hx + r * 0.95, hy - r * 0.55], [hx + r * 0.6, hy - r * 1.7], [hx - r * 0.1, hy - r * 1.3], [hx + r * 0.2, hy - r * 0.8]], true, 4);
      white(bd, 0.01);
      for (let k = 0; k < 4; k++) burin(c, S, [q(hx + r * (0.15 + k * 0.18), hy - r * 0.8), q(hx + r * (0.05 + k * 0.17), hy - r * 1.45)], lw(0.006), { taper: 0.4 });
    } else {
      black(sm([[hx - r * 1.05, hy + r * 0.3], [hx - r * 0.85, hy + r * 1.15], [hx + r * 0.3, hy + r * 1.25], [hx + r * 0.85, hy + r * 0.7], [hx + r * 0.1, hy + r * 0.75], [hx - r * 0.5, hy + r * 0.35], [hx - r * 0.75, hy - r * 0.4]], true, 4));
    }
  };
  const hand = (x: number, y: number, r = 0.028) => white(ellipsePts(cx + x * u, base + y * u, r * u, r * 0.85 * u, 12), 0.008);
  /** a sleeve from the shoulder to the wrist (tapered), black with gouges */
  const sleeve = (sh: [number, number], el: [number, number], wr: [number, number], w = 0.055) => {
    const pts = [q(...sh), q(...el), q(...wr)];
    const nrm = (a: P, b: P) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l] as P;
    };
    const n0 = nrm(pts[0], pts[1]), n1 = nrm(pts[0], pts[2]), n2 = nrm(pts[1], pts[2]);
    const W = [w * u * 0.55, w * u * 0.5, w * u * 0.38];
    const L: P[] = [[pts[0][0] + n0[0] * W[0], pts[0][1] + n0[1] * W[0]], [pts[1][0] + n1[0] * W[1], pts[1][1] + n1[1] * W[1]], [pts[2][0] + n2[0] * W[2], pts[2][1] + n2[1] * W[2]]];
    const R: P[] = [[pts[2][0] - n2[0] * W[2], pts[2][1] - n2[1] * W[2]], [pts[1][0] - n1[0] * W[1], pts[1][1] - n1[1] * W[1]], [pts[0][0] - n0[0] * W[0], pts[0][1] - n0[1] * W[0]]];
    const sl = smooth([...L, ...R], true, 4);
    black(sl);
    gouges(sl, Math.atan2(pts[2][1] - pts[0][1], pts[2][0] - pts[0][0]) + Math.PI / 2, 0.022, 0, 0.8);
  };
  const ground = () => {
    burin(c, S, [q(-0.4, 0.0), q(0.4, 0.0)], lw(0.016), { taper: 0.25, jitter: lw(0.004), seed });
    for (let k = 0; k < 6; k++) burin(c, S, [q(-0.36 + k * 0.14, 0.0), q(-0.33 + k * 0.14 + 0.02 * Math.sin(k * 3 + seed), 0.035 + 0.02 * (k % 2))], lw(0.008), { taper: 0.5 });
  };
  const shoes = (xs: number[]) => {
    for (const x of xs) black(sm([[x - 0.03, 0.0], [x + 0.06, 0.0], [x + 0.065, 0.025], [x - 0.02, 0.035]], true, 3));
  };
  /** a woman's long gown from the shoulders, its skirt flaring to the hem */
  const gown = (o: { apron?: boolean; light?: boolean } = {}) => {
    const g = sm([[-0.1, 0.77], [0.09, 0.77], [0.08, 0.55], [0.11, 0.42], [0.19, 0.02], [0.0, -0.01], [-0.19, 0.02], [-0.12, 0.42], [-0.085, 0.55]], true, 6);
    if (o.light) {
      white(g, 0.016);
      // engraved-like folds in black on the light gown
      for (let k = -2; k <= 3; k++) burin(c, S, sm([[k * 0.035, 0.5], [k * 0.045 + 0.01, 0.25], [k * 0.06, 0.03]], false, 5), lw(0.01 + 0.004 * Math.max(0, k)), { taper: 0.3 });
    } else {
      black(g);
      gouges(g, Math.PI / 2 - 0.08, 0.022, 0.012);
    }
    if (o.apron) {
      const ap = sm([[-0.075, 0.5], [0.075, 0.5], [0.1, 0.1], [0.0, 0.08], [-0.1, 0.1]], true, 4);
      white(ap, 0.012);
      for (let k = -1; k <= 1; k++) burin(c, S, sm([[k * 0.035, 0.48], [k * 0.04, 0.3], [k * 0.05, 0.11]], false, 4), lw(0.006), { taper: 0.4 });
    }
    burin(c, S, [q(-0.085, 0.55), q(0.08, 0.55)], lw(0.02), { taper: 0 });
  };
  /** a man's doublet and hose */
  const doublet = (o: { light?: boolean; long?: boolean } = {}) => {
    shoes([-0.05, 0.05]);
    for (const s of [-1, 1]) {
      const leg = sm([[s * 0.05 - 0.03, 0.03], [s * 0.05 + 0.03, 0.03], [s * 0.045 + 0.035, 0.38], [s * 0.045 - 0.04, 0.38]], true, 3);
      black(leg);
      gouges(leg, Math.PI / 2, 0.02, 0, 0.7);
    }
    const db = sm([[-0.105, 0.77], [0.095, 0.77], [0.085, 0.5], [0.13, o.long ? 0.22 : 0.36], [-0.13, o.long ? 0.22 : 0.36], [-0.09, 0.5]], true, 5);
    if (o.light) {
      white(db, 0.016);
      for (let k = 0; k < 5; k++) burin(c, S, [q(-0.08 + k * 0.04, 0.74), q(-0.07 + k * 0.045, o.long ? 0.25 : 0.39)], lw(0.008 + 0.003 * k), { taper: 0.3 });
    } else {
      black(db);
      gouges(db, 0.25, 0.022);
    }
    burin(c, S, [q(-0.09, 0.5), q(0.085, 0.5)], lw(0.022), { taper: 0 });
  };

  c.save();
  c.fillStyle = INKC.black;
  c.strokeStyle = INKC.black;
  ground();
  const HX = 0.005, HY = 0.875, HR = 0.062;
  switch (kind) {
    case 'baker': {
      doublet({ light: true });
      const ap = sm([[-0.09, 0.52], [0.09, 0.52], [0.1, 0.12], [-0.1, 0.12]], true, 3);
      white(ap, 0.012);
      sleeve([-0.085, 0.74], [-0.06, 0.6], [0.02, 0.6]);
      sleeve([0.085, 0.74], [0.12, 0.62], [0.13, 0.66]);
      const loaf = sm([[-0.02, 0.6], [0.06, 0.66], [0.2, 0.66], [0.24, 0.6], [0.17, 0.56], [0.0, 0.56]], true, 5);
      white(loaf, 0.016);
      for (let k = 0; k < 3; k++) burin(c, S, [q(0.04 + k * 0.06, 0.58), q(0.07 + k * 0.06, 0.65)], lw(0.01), { taper: 0.3 });
      hand(0.02, 0.6);
      face(HX, HY, HR, 'cap');
      break;
    }
    case 'sister': {
      gown({ apron: true, light: true });
      sleeve([-0.08, 0.74], [-0.07, 0.6], [0.02, 0.57], 0.05);
      sleeve([0.08, 0.74], [0.09, 0.6], [0.03, 0.58], 0.05);
      hand(0.025, 0.575, 0.03);
      face(HX, HY, HR, 'coif');
      break;
    }
    case 'washer': {
      gown({ apron: true });
      // the swaddled baby in her arms
      const sw = sm([[-0.04, 0.6], [0.06, 0.7], [0.2, 0.72], [0.22, 0.64], [0.06, 0.55]], true, 5);
      white(sw, 0.014);
      for (let k = 0; k < 4; k++) burin(c, S, [q(0.0 + k * 0.05, 0.58 + k * 0.012), q(0.03 + k * 0.05, 0.69)], lw(0.008), { taper: 0.3 });
      const bh = ellipsePts(cx + 0.205 * u, base + 0.705 * u, 0.04 * u, 0.04 * u, 14);
      white(bh, 0.01);
      sleeve([-0.08, 0.74], [-0.05, 0.6], [0.06, 0.6], 0.05);
      hand(0.07, 0.6);
      face(HX, HY, HR, 'kerchief');
      // the wash-tub and a paddle at her feet
      const tub = sm([[0.17, 0.0], [0.43, 0.0], [0.46, 0.2], [0.14, 0.2]], true, 3);
      black(tub);
      gouges(tub, Math.PI / 2, 0.02, 0, 0.9);
      burin(c, S, [q(0.15, 0.08), q(0.45, 0.08)], lw(0.014), { taper: 0, ink: '#000' });
      burin(c, S, [q(0.15, 0.15), q(0.45, 0.15)], lw(0.014), { taper: 0, ink: '#000' });
      break;
    }
    case 'baby': {
      // the cradle on its rockers, the baby swaddled in it, a little hand out
      const cr = sm([[-0.32, 0.12], [0.3, 0.12], [0.34, 0.4], [0.2, 0.36], [-0.3, 0.36]], true, 3);
      black(cr);
      gouges(cr, Math.PI / 2, 0.025, 0, 0.9);
      burin(c, S, sm([[-0.38, 0.13], [0.0, 0.03], [0.38, 0.13]], false, 6), lw(0.03), { taper: 0.15 });
      const hood = sm([[0.18, 0.36], [0.22, 0.58], [0.4, 0.56], [0.36, 0.38]], true, 4);
      black(hood);
      gouges(hood, 0.3, 0.022);
      const sw = sm([[-0.25, 0.35], [0.14, 0.36], [0.2, 0.47], [-0.22, 0.46]], true, 4);
      white(sw, 0.014);
      for (let k = 0; k < 5; k++) burin(c, S, [q(-0.2 + k * 0.08, 0.36), q(-0.17 + k * 0.08, 0.46)], lw(0.009), { taper: 0.3 });
      const bh = ellipsePts(cx + 0.24 * u, base + 0.47 * u, 0.065 * u, 0.06 * u, 16);
      white(bh, 0.012);
      burin(c, S, [q(0.255, 0.48), q(0.28, 0.48)], lw(0.01), { taper: 0.3 });
      break;
    }
    case 'smith': {
      doublet({});
      const ap = sm([[-0.1, 0.66], [0.1, 0.66], [0.11, 0.06], [-0.11, 0.06]], true, 3);
      white(ap, 0.014);
      for (let k = 0; k < 4; k++) burin(c, S, [q(-0.06 + k * 0.04, 0.6), q(-0.06 + k * 0.045, 0.1)], lw(0.009 + 0.004 * k), { taper: 0.3 });
      sleeve([0.08, 0.74], [0.17, 0.82], [0.2, 0.95], 0.05);
      burin(c, S, [q(0.2, 0.95), q(0.2, 0.76)], lw(0.018), { taper: 0 });
      black(sm([[0.14, 0.95], [0.27, 0.95], [0.27, 1.01], [0.14, 1.01]], true, 2));
      hand(0.2, 0.93);
      sleeve([-0.08, 0.74], [-0.13, 0.6], [-0.18, 0.5], 0.05);
      hand(-0.18, 0.5);
      face(HX, HY, HR, 'bare');
      black(sm([[-0.46, 0.24], [-0.16, 0.24], [-0.2, 0.31], [-0.5, 0.31], [-0.56, 0.27]], true, 3));
      black(sm([[-0.38, 0.0], [-0.24, 0.0], [-0.27, 0.24], [-0.35, 0.24]], true, 2));
      break;
    }
    case 'shepherd': {
      doublet({ light: true, long: true });
      sleeve([0.085, 0.74], [0.17, 0.62], [0.2, 0.66], 0.05);
      burin(c, S, [q(0.21, 0.0), q(0.21, 1.0)], lw(0.018), { taper: 0 });
      burin(c, S, sm([[0.21, 0.98], [0.28, 1.08], [0.35, 1.0], [0.3, 0.94]], false, 5), lw(0.018), { taper: 0.2 });
      hand(0.2, 0.66);
      sleeve([-0.085, 0.74], [-0.11, 0.6], [-0.1, 0.48], 0.05);
      face(HX, HY, HR, 'hat');
      // the sheep: a cloud of scallops on four legs
      const sp = ellipsePts(cx - 0.33 * u, base + 0.16 * u, 0.14 * u, 0.085 * u, 24);
      white(sp, 0.012);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const arc: P[] = [];
        for (let i = 0; i <= 5; i++) arc.push([cx - 0.33 * u + Math.cos(a) * 0.1 * u + Math.cos(a - 1 + i * 0.4) * 0.03 * u, base + 0.16 * u + Math.sin(a) * 0.06 * u + Math.sin(a - 1 + i * 0.4) * 0.025 * u]);
        burin(c, S, arc, lw(0.007), { taper: 0.3 });
      }
      black(ellipsePts(cx - 0.2 * u, base + 0.2 * u, 0.04 * u, 0.03 * u, 12));
      for (const lx of [-0.43, -0.37, -0.28, -0.23]) burin(c, S, [q(lx, 0.0), q(lx, 0.1)], lw(0.014), { taper: 0 });
      break;
    }
    case 'miller': {
      doublet({});
      // the sack over his shoulder, held at the neck
      const sack = sm([[-0.02, 0.76], [0.12, 0.8], [0.3, 0.88], [0.28, 1.04], [0.08, 1.02], [-0.04, 0.9]], true, 5);
      white(sack, 0.016);
      for (let k = 0; k < 4; k++) burin(c, S, sm([[0.05 + k * 0.05, 0.82], [0.07 + k * 0.05, 0.92], [0.04 + k * 0.05, 1.0]], false, 4), lw(0.008), { taper: 0.3 });
      sleeve([0.08, 0.74], [0.13, 0.84], [0.06, 0.86], 0.05);
      hand(0.06, 0.86);
      sleeve([-0.085, 0.74], [-0.11, 0.6], [-0.1, 0.48], 0.05);
      face(HX - 0.02, HY - 0.01, HR, 'cap');
      break;
    }
    case 'oldman': {
      const robe = sm([[-0.1, 0.74], [0.08, 0.74], [0.12, 0.4], [0.16, 0.02], [-0.16, 0.02], [-0.12, 0.4]], true, 5);
      black(robe);
      gouges(robe, Math.PI / 2 - 0.1, 0.022, 0.01);
      sleeve([0.07, 0.72], [0.17, 0.6], [0.24, 0.52], 0.055);
      burin(c, S, sm([[0.26, 0.0], [0.25, 0.4], [0.24, 0.6], [0.29, 0.66]], false, 5), lw(0.02), { taper: 0.05 });
      hand(0.24, 0.53);
      face(HX + 0.03, HY - 0.05, HR, 'hood');
      break;
    }
    case 'children': {
      for (const [dx, girl] of [[-0.17, false], [0.17, true]] as const) {
        const k = 0.6;
        const qq = (x: number, y: number): [number, number] => [dx + x * k, y * k];
        if (girl) {
          const g = sm([qq(-0.09, 0.75), qq(0.09, 0.75), qq(0.17, 0.02), qq(-0.17, 0.02)], true, 4);
          white(g, 0.014);
          for (let j = -1; j <= 2; j++) burin(c, S, sm([qq(j * 0.04, 0.6), qq(j * 0.06, 0.05)], false, 3), lw(0.008), { taper: 0.3 });
          face(dx + 0.005 * k, 0.875 * k, HR * k, 'coif');
        } else {
          for (const s2 of [-1, 1]) black(sm([qq(s2 * 0.05 - 0.03, 0.02), qq(s2 * 0.05 + 0.03, 0.02), qq(s2 * 0.045 + 0.035, 0.38), qq(s2 * 0.045 - 0.035, 0.38)], true, 2));
          const db = sm([qq(-0.1, 0.76), qq(0.1, 0.76), qq(0.12, 0.36), qq(-0.12, 0.36)], true, 4);
          black(db);
          gouges(db, 0.3, 0.02);
          face(dx + 0.005 * k, 0.875 * k, HR * k, 'bare');
        }
      }
      burin(c, S, [q(-0.1, 0.36), q(0.1, 0.36)], lw(0.024), { taper: 0.1 });
      hand(0.0, 0.36, 0.02);
      break;
    }
    case 'fiddler': {
      doublet({ light: true });
      sleeve([-0.085, 0.74], [-0.04, 0.66], [0.03, 0.74], 0.05);
      const fid = sm([[-0.02, 0.72], [0.08, 0.78], [0.2, 0.83], [0.22, 0.78], [0.1, 0.72], [0.02, 0.68]], true, 5);
      black(fid);
      burin(c, S, [q(0.2, 0.8), q(0.32, 0.85)], lw(0.014), { taper: 0 });
      sleeve([0.085, 0.74], [0.15, 0.6], [0.16, 0.7], 0.05);
      burin(c, S, [q(0.05, 0.9), q(0.3, 0.62)], lw(0.009), { taper: 0 });
      hand(0.16, 0.7);
      face(HX, HY, HR, 'hat');
      break;
    }
    case 'goosegirl': {
      gown({ apron: true, light: true });
      sleeve([0.08, 0.74], [0.15, 0.6], [0.22, 0.52], 0.05);
      burin(c, S, [q(0.22, 0.52), q(0.42, 0.3)], lw(0.009), { taper: 0.3 });
      hand(0.22, 0.52);
      sleeve([-0.08, 0.74], [-0.1, 0.6], [-0.08, 0.48], 0.05);
      face(HX, HY, HR, 'kerchief');
      const g = sm([[0.22, 0.03], [0.48, 0.05], [0.52, 0.16], [0.44, 0.22], [0.28, 0.18]], true, 5);
      white(g, 0.014);
      for (let k = 0; k < 3; k++) burin(c, S, sm([[0.3 + k * 0.05, 0.08], [0.34 + k * 0.05, 0.15]], false, 2), lw(0.008), { taper: 0.4 });
      burin(c, S, sm([[0.47, 0.2], [0.49, 0.33], [0.55, 0.36]], false, 5), lw(0.022), { taper: 0.1 });
      black([q(0.55, 0.37), q(0.62, 0.345), q(0.55, 0.33)]);
      break;
    }
    case 'priest':
    default: {
      const robe = sm([[-0.105, 0.77], [0.095, 0.77], [0.15, 0.4], [0.19, 0.02], [-0.19, 0.02], [-0.15, 0.4]], true, 5);
      black(robe);
      gouges(robe, Math.PI / 2 - 0.06, 0.022, 0.012);
      white(sm([[-0.05, 0.77], [0.05, 0.77], [0.0, 0.7]], true, 2), 0.01);
      const bk = sm([[0.0, 0.52], [0.13, 0.55], [0.13, 0.65], [0.0, 0.62]], true, 2);
      white(bk, 0.012);
      sleeve([0.08, 0.74], [0.12, 0.6], [0.06, 0.57], 0.055);
      sleeve([-0.08, 0.74], [-0.06, 0.6], [0.02, 0.57], 0.055);
      hand(0.04, 0.58);
      face(HX, HY, HR, 'cap');
      break;
    }
  }
  c.restore();
}

/** the woodcut royal arms: a crowned shield bearing the sun, its mantling in leafy scrolls */
function royalArms(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, s: number) {
  const sh: P[] = smooth([[x - s * 0.5, y + s * 0.48], [x, y + s * 0.44], [x + s * 0.5, y + s * 0.48], [x + s * 0.48, y - s * 0.05], [x + s * 0.3, y - s * 0.42], [x, y - s * 0.6], [x - s * 0.3, y - s * 0.42], [x - s * 0.48, y - s * 0.05]], true, 6);
  // the field: vertical lines (gules, by the heralds' hatching), the sun reserved in white
  hatch(c, S, pathCm(S, sh), { box: bboxOf(sh), gap: s * 0.05, angle: Math.PI / 2, tone: () => 0.62, cross: 2, woodcut: true });
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, ellipsePts(x, y + s * 0.0, s * 0.3, s * 0.3, 30)));
  c.restore();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r1 = k % 2 ? 0.26 : 0.3;
    const tip: P = [x + Math.cos(a) * s * r1, y + Math.sin(a) * s * r1];
    const l: P = [x + Math.cos(a - 0.12) * s * 0.15, y + Math.sin(a - 0.12) * s * 0.15];
    const r: P = [x + Math.cos(a + 0.12) * s * 0.15, y + Math.sin(a + 0.12) * s * 0.15];
    c.fill(pathCm(S, [l, tip, r]));
  }
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, ellipsePts(x, y, s * 0.15, s * 0.15, 24)));
  c.restore();
  outline(c, S, ellipsePts(x, y, s * 0.15, s * 0.15, 24), s * 0.03, { min: 0.8 });
  c.beginPath();
  c.arc(S.x(x), S.y(y), S.s(s * 0.035), 0, Math.PI * 2);
  c.fill();
  outline(c, S, sh, s * 0.07, { min: 0.75, woodcut: true });
  // the crown: a band of jewels, three fleurons, two arches
  const cy = y + s * 0.5;
  const band = rectPts(x - s * 0.4, cy, x + s * 0.4, cy + s * 0.13);
  c.fill(pathCm(S, band));
  for (let k = -2; k <= 2; k++) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.beginPath();
    c.arc(S.x(x + k * s * 0.15), S.y(cy + s * 0.065), S.s(s * 0.03), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  for (const k of [-1, 0, 1]) {
    const fx = x + k * s * 0.32;
    c.fill(pathCm(S, smooth([[fx - s * 0.07, cy + s * 0.13], [fx - s * 0.09, cy + s * 0.25], [fx, cy + s * 0.38], [fx + s * 0.09, cy + s * 0.25], [fx + s * 0.07, cy + s * 0.13]], true, 4)));
  }
  burin(c, S, smooth([[x - s * 0.38, cy + s * 0.13], [x - s * 0.2, cy + s * 0.42], [x, cy + s * 0.46]], false, 6), s * 0.035, { taper: 0.1 });
  burin(c, S, smooth([[x + s * 0.38, cy + s * 0.13], [x + s * 0.2, cy + s * 0.42], [x, cy + s * 0.46]], false, 6), s * 0.035, { taper: 0.1 });
  c.beginPath();
  c.arc(S.x(x), S.y(cy + s * 0.52), S.s(s * 0.06), 0, Math.PI * 2);
  c.fill();
  // mantling: acanthus-like scrolls of black cut with white veins, either side
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const lx = x + sd * s * (0.6 + k * 0.18), ly = y + s * (0.32 - k * 0.32);
      const leaf = smooth([[lx - sd * s * 0.1, ly + s * 0.12], [lx + sd * s * 0.22, ly + s * 0.18], [lx + sd * s * 0.3, ly - s * 0.02], [lx + sd * s * 0.12, ly - s * 0.16], [lx - sd * s * 0.08, ly - s * 0.08]], true, 5);
      c.fill(pathCm(S, leaf));
      gouge(c, S, smooth([[lx - sd * s * 0.04, ly], [lx + sd * s * 0.12, ly + s * 0.04], [lx + sd * s * 0.24, ly - s * 0.02]], false, 5), s * 0.025, k);
    }
  }
}

/** the broadside's ink (broadside-local cm, centred) */
export function drawBroadside(c: CanvasRenderingContext2D, S: Scale) {
  const hw = B.w / 2, hh = B.h / 2;
  const { cells, top } = borderCells();
  // the outer rule (heavy, woodcut) and the inner
  c.save();
  c.strokeStyle = INKC.black;
  c.lineWidth = S.s(0.1);
  c.strokeRect(S.x(-hw + 0.08), S.y(hh - 0.08), S.s(B.w - 0.16), S.s(B.h - 0.16));
  c.restore();
  // the border: a woodcut cell for each of the town's people
  cells.forEach((cl, i) => {
    const r = rectPts(cl.x0 + 0.12, cl.y0 + 0.12, cl.x1 - 0.12, cl.y1 - 0.12);
    outline(c, S, r, 0.06, { min: 0.8, woodcut: true, seed: i });
    const kind = KINDS[i % KINDS.length];
    const labelH = 0.42;
    const fh = Math.min(cl.y1 - cl.y0 - 0.5 - labelH, (cl.x1 - cl.x0 - 0.3) * 2.1);
    woodFigure(c, S, (cl.x0 + cl.x1) / 2, cl.y0 + 0.2 + labelH + 0.08, fh, kind, i);
    setType(c, S, A_INTRO.border[i] ?? '', { x: cl.x0 + 0.15, y: cl.y0 + 0.2 + labelH, w: cl.x1 - cl.x0 - 0.3, h: labelH }, { id: `gold/intro/border-${i}`, italic: true, size: 0.2, lines: 1 });
  });
  // the head: the royal arms between two printer's flowers
  royalArms(c, S, 0, hh - top / 2 - 0.05, 1.3);
  fleuron(c, S, -3.8, hh - top / 2, 0.8);
  fleuron(c, S, 3.8, hh - top / 2, 0.8, Math.PI);
  // the text
  const T = broadsideText();
  setType(c, S, SHARED.decree.head, { x: T.x0, y: T.y1, w: T.x1 - T.x0, h: 1.5 }, { id: 'gold/intro/decree-head', caps: true, weight: 800, size: 1.05, tracking: 0.1 });
  burin(c, S, [[T.x0 + 0.3, T.y1 - 1.65], [T.x1 - 0.3, T.y1 - 1.65]], 0.05, { taper: 0.1 });
  setType(c, S, SHARED.decree.prize, { x: T.x0, y: T.y1 - 1.85, w: T.x1 - T.x0, h: 2.85 }, { id: 'gold/intro/decree-prize', size: 0.62, lines: 3, lineHeight: 1.12, weight: 520 });
  ruleOrn(c, S, T.x0 + 1.2, T.x1 - 1.2, T.y1 - 5.1, 0.035);
  setType(c, S, SHARED.decree.rule, { x: RULE_BOX.x, y: RULE_BOX.y + 0.0, w: RULE_BOX.w, h: RULE_BOX.h }, { id: 'gold/intro/decree-rule', size: 0.62, lines: 4, lineHeight: 1.12, weight: 560, ink: INKC.red });
  setType(c, S, A_INTRO.decreeFoot, { x: T.x0, y: T.y0 + 0.62, w: T.x1 - T.x0 - 1.4, h: 0.55 }, { id: 'gold/intro/decree-foot', caps: true, weight: 640, size: 0.3, tracking: 0.22 });
}

export function paintBroadside(c: CanvasRenderingContext2D, S: Scale) {
  const { cells } = borderCells();
  // a colourist touched the town's people (the sister's verdigris, the baby's blanket)
  cells.forEach((cl, i) => {
    const kind = KINDS[i % KINDS.length];
    const col = kind === 'sister' ? GD.verdigris : kind === 'washer' ? '#C98B6A' : kind === 'baby' ? '#E8C8A8' : kind === 'goosegirl' ? GD.ochre : null;
    if (!col) return;
    const cx = (cl.x0 + cl.x1) / 2;
    washPath(c, S, rectPts(cx - 0.6, cl.y0 + 0.6, cx + 0.6, cl.y1 - 0.4), col, { alpha: kind === 'sister' ? 0.7 : 0.45, stray: 0.08, seed: i });
  });
  washPath(c, S, ellipsePts(0, B.h / 2 - 1.55, 0.7, 0.85, 24), '#B5452D', { alpha: 0.5 });
}

// ---------------------------------------------------------------- the King's wax seal (3D)
export class WaxSeal {
  readonly group = new THREE.Group();
  private disc: THREE.Mesh;
  private ribbon: THREE.Group;

  constructor(envMap?: THREE.Texture) {
    // the impression: a crown pressed into the wax (height map), the wax's own irregular rim
    const N = 256;
    const [cv, c] = mkCanvas(N, N);
    c.fillStyle = '#808080';
    c.fillRect(0, 0, N, N);
    c.fillStyle = '#2a2a2a';
    c.beginPath();
    c.arc(N / 2, N / 2, N * 0.34, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c8c8c8';
    c.beginPath();
    c.arc(N / 2, N / 2, N * 0.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#3a3a3a';
    const cr: [number, number][] = [[-0.18, 0.08], [0.18, 0.08], [0.22, -0.1], [0.1, -0.02], [0, -0.16], [-0.1, -0.02], [-0.22, -0.1]];
    c.beginPath();
    cr.forEach(([x, y], i) => (i ? c.lineTo(N / 2 + x * N, N / 2 + y * N) : c.moveTo(N / 2 + x * N, N / 2 + y * N)));
    c.closePath();
    c.fill();
    c.fillRect(N / 2 - 0.19 * N, N / 2 + 0.08 * N, 0.38 * N, 0.06 * N);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      c.beginPath();
      c.arc(N / 2 + Math.cos(a) * N * 0.32, N / 2 + Math.sin(a) * N * 0.32, N * 0.012, 0, Math.PI * 2);
      c.fill();
    }
    const bump = mkTexture(cv, false);
    // the blob: a lathe with a slumped rim, then pushed about by noise
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const r = 1.35 * Math.sin((u * Math.PI) / 2);
      prof.push(new THREE.Vector2(Math.max(0.0001, 1.35 - r * 0.0 - (1.35 - r)), 0.24 * Math.cos((u * Math.PI) / 2) ** 0.6));
    }
    const geo = new THREE.CylinderGeometry(1.25, 1.38, 0.22, 64, 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      const wob = 1 + 0.07 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 9 + 2) + 0.04 * (h2(Math.round(a * 20), 3) - 0.5);
      if (r > 0.01) pos.setXYZ(i, x * wob, y, z * wob);
    }
    geo.computeVertexNormals();
    geo.rotateX(Math.PI / 2);
    void prof;
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x8a1a10, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.3, bumpMap: bump, bumpScale: 0.8, sheen: 0.2 });
    if (envMap) {
      mat.envMap = envMap;
      mat.envMapIntensity = 0.25;
    }
    this.disc = new THREE.Mesh(geo, mat);
    this.disc.castShadow = this.disc.receiveShadow = true;
    // the silk ribbon under it (two tails)
    this.ribbon = new THREE.Group();
    const rmat = new THREE.MeshStandardMaterial({ color: 0xc9a23c, roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide });
    if (envMap) {
      rmat.envMap = envMap;
      rmat.envMapIntensity = 0.2;
    }
    for (const [a, len] of [[-2.2, 2.4], [-1.05, 2.1]]) {
      const g = new THREE.PlaneGeometry(len, 0.42, 16, 1);
      g.translate(len / 2, 0, 0);
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.04 * Math.sin(p.getX(i) * 2.2) - 0.08);
      // a swallowtail cut at the end
      for (let i = 0; i < p.count; i++) if (p.getX(i) > len - 0.01) p.setX(i, len - (Math.abs(p.getY(i)) < 0.05 ? 0.25 : 0));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, rmat);
      m.rotation.z = a;
      m.castShadow = m.receiveShadow = true;
      this.ribbon.add(m);
    }
    this.group.add(this.ribbon, this.disc);
  }

  /** dropped onto the paper at tLand (song s): it falls the last ~0.16 s, squashes, settles */
  update(t: number, tLand: number) {
    const fall = 0.16;
    if (t < tLand - fall) {
      this.group.visible = false;
      return 0;
    }
    this.group.visible = true;
    const u = Math.min(1, (t - (tLand - fall)) / fall);
    const z = 5.5 * (1 - u) * (1 - u);
    const after = Math.max(0, t - tLand);
    const squash = after > 0 ? Math.exp(-after / 0.07) * Math.cos(after * 60) * 0.35 : 0;
    this.disc.position.z = z + 0.11;
    this.disc.scale.set(1 + squash * 0.5, 1 + squash * 0.5, Math.max(0.3, 1 - squash));
    this.ribbon.visible = after > 0;
    this.ribbon.scale.setScalar(Math.min(1, after / 0.12));
    // the landing impulse (for the camera)
    return after > 0 ? Math.exp(-after / 0.12) : 0;
  }
}

// ---------------------------------------------------------------- the King's purse (a cut-out hanging from his hand)
const PURSE: P[] = smooth([[-0.16, 0.5], [0.16, 0.5], [0.12, 0.38], [0.34, 0.2], [0.42, -0.2], [0.24, -0.55], [-0.22, -0.56], [-0.42, -0.2], [-0.34, 0.2], [-0.12, 0.38]], true, 6);
export function drawPurse(c: CanvasRenderingContext2D, S: Scale) {
  // gold coins at its mouth (gold leaf)
  c.save();
  c.fillStyle = INKC.gold;
  for (const [x, y] of [[-0.2, 0.42], [0.05, 0.47], [0.22, 0.4]] as P[]) {
    c.beginPath();
    c.arc(S.x(x), S.y(y), S.s(0.11), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  for (const [x, y] of [[-0.2, 0.42], [0.05, 0.47], [0.22, 0.4]] as P[]) outline(c, S, ellipsePts(x, y, 0.11, 0.11, 18), 0.018, { min: 0.6 });
  hatch(c, S, pathCm(S, PURSE), { box: bboxOf(PURSE), gap: 0.035, kind: 'rings', center: [-0.15, 0.05], tone: (x, y) => Math.min(1, Math.max(0, 0.25 + 0.7 * ((x + 0.42) / 0.84) * 0.8 - 0.3 * y)), cross: 0.55 });
  outline(c, S, PURSE, 0.03);
  // the gathered neck and its drawstring
  for (let k = -2; k <= 2; k++) burin(c, S, [[k * 0.05, 0.36], [k * 0.07, 0.2]], 0.012, { taper: 0.3 });
  burin(c, S, smooth([[-0.2, 0.33], [0.0, 0.3], [0.2, 0.33], [0.3, 0.18], [0.36, 0.0]], false, 5), 0.02, { taper: 0.2 });
}
export function paintPurse(c: CanvasRenderingContext2D, S: Scale) {
  washPath(c, S, PURSE, '#8C4A2A', { alpha: 0.65, stray: 0.02 });
}
export function cutPurse(c: CanvasRenderingContext2D, S: Scale) {
  c.fill(pathCm(S, PURSE));
  for (const [x, y] of [[-0.2, 0.42], [0.05, 0.47], [0.22, 0.4]] as P[]) c.fill(pathCm(S, ellipsePts(x, y, 0.13, 0.13, 18)));
}
