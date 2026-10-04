import { INKC, h2, vnoise2, type GdPage, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, stipple, bboxOf, washPath, type P } from '../../../heroes/gd-print.ts';
import { GD } from '../palette.ts';

/**
 * Builder E's engraving helpers (final + outro), drawn in page cm through a Scale with gd-print's tools, so the same
 * drawing prints on a page, a fold-out panel or a slip at any resolution. Every helper takes `ink` (INKC.black, or
 * INKC.red for the brother's page, printed in red).
 *
 *   furniture(page, head, folio, id, o)   running head (spaced caps) + folio + the rule under them
 *   nucleus(c, S, x, y, r, n, o)          an engraved clump of n balls (an atom's heart: 82 lead, 79 gold)
 *   printedDial(c, S, x, y, R, v, stops, o)  a small printed dial (the riffle's flip-book) at reading v
 *   cloud(…) / cloudPts(…)                 an engraved cloud bank (scalloped, hatched under)
 *   offScale(S, dx)                        the same Scale shifted dx cm (a panel's drawing in plate coordinates)
 */

/** a Scale shifted by dx (cm): draw in a wider plate's coordinates onto one of its panels */
export function offScale(S: Scale, dx: number, dy = 0): Scale {
  return { ...S, x: (x: number) => S.x(x - dx), y: (y: number) => S.y(y - dy) };
}

/** the running head (spaced caps, centred), the folio at the outer corner, and a rule under them */
export function furniture(page: GdPage, head: string, folio: string, id: string, o: { ink?: 'black' | 'red' } = {}) {
  page.text(head, { x: -7, y: 15.2, w: 14, h: 0.75 }, { caps: true, size: 0.4, lines: 1, tracking: 0.22, ink: o.ink, id: `${id}-head` });
  const outer = page.side < 0 ? -9.8 : 7.8;
  if (folio) page.text(folio, { x: outer, y: 15.2, w: 2, h: 0.75 }, { size: 0.36, align: page.side < 0 ? 'left' : 'right', lines: 1, ink: o.ink, id: `${id}-folio` });
  page.draw((c, S) => burin(c, S, [[-9.4, 14.25], [9.4, 14.25]], 0.028, { taper: 0, ink: o.ink === 'red' ? INKC.red : INKC.black }));
}

/** an engraved clump of n balls (the heart of an atom), lit from the upper left; o.wash: a hand-colour per ball */
export function nucleus(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, n: number, o: { ink?: string; seed?: number; skip?: number[] } = {}) {
  const ink = o.ink ?? INKC.black;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const b = (r / Math.sqrt(n)) * 1.18;
  const balls: { x: number; y: number; d: number; i: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (o.skip?.includes(i)) continue;
    const rr = (r - b * 0.6) * Math.sqrt((i + 0.5) / n);
    const a = i * golden + (o.seed ?? 0);
    // a little depth: balls near the middle sit on top (a sphere seen from the front)
    balls.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.96, d: rr, i });
  }
  balls.sort((p, q) => q.d - p.d);
  for (const B of balls) {
    const bb = b * (0.94 + 0.12 * h2(B.i, 3, o.seed ?? 0));
    const pts = ellipsePts(B.x, B.y, bb, bb, 22);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pts));
    c.restore();
    hatch(c, S, pathCm(S, pts), {
      box: bboxOf(pts),
      gap: Math.max(0.028, bb * 0.2),
      kind: 'rings',
      center: [B.x - bb * 0.35, B.y + bb * 0.35],
      tone: (px, py) => Math.min(1, Math.max(0, (Math.hypot(px - (B.x - bb * 0.35), py - (B.y + bb * 0.35)) / (bb * 1.5)) ** 1.4 + 0.05 + 0.25 * (B.d / r))),
      cross: 0.8,
      ink,
    });
    outline(c, S, pts, Math.max(0.012, bb * 0.09), { ink });
  }
}

/** the hand-colour for a nucleus: a vermilion glaze over the clump */
export function nucleusWash(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number, color: string = GD.vermilion, alpha = 0.5) {
  washPath(c, S, ellipsePts(x, y, r * 1.02, r * 1.0, 40), color, { alpha, stray: r * 0.05, seed: Math.round(x * 10) });
}

/** a small printed dial (half-round scale, five stops, a pointer at v; v in stops 0..4) */
export function printedDial(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, R: number, v: number, stops: string[], o: { ink?: string; id: string; wash?: CanvasRenderingContext2D; SW?: Scale } = { id: 'gold/e/dial' }) {
  const ink = o.ink ?? INKC.black;
  const span = 3.6;
  const n = stops.length;
  const ang = (s: number) => -span / 2 + ((s + 0.5) / n) * span; // from 12 o'clock, clockwise +
  const at = (a: number, rr: number): P => [x + Math.sin(a) * rr, y + Math.cos(a) * rr];
  const arc = (rr: number, a0: number, a1: number, k = 48): P[] => Array.from({ length: k + 1 }, (_, i) => at(a0 + ((a1 - a0) * i) / k, rr));
  // the band, each stop's sector, darker to the grey end
  for (let i = 0; i < n; i++) {
    const a0 = -span / 2 + (i / n) * span, a1 = a0 + span / n;
    const sec: P[] = [...arc(R * 0.93, a0, a1, 12), ...arc(R * 0.72, a1, a0, 12)];
    hatch(c, S, pathCm(S, sec), { box: bboxOf(sec), gap: R * 0.045, angle: 0.7, tone: () => [0.8, 0.5, 0.28, 0.14, 0.05][i], cross: 0.6, ink });
    burin(c, S, [at(a0, R * 0.7), at(a0, R * 1.02)], R * 0.02, { taper: 0.1, ink });
    if (o.wash && o.SW) washPath(o.wash, o.SW, sec, ['#8d8c86', '#b0a05a', '#dcb850', GD.ochre, '#cf8e2c'][i], { alpha: 0.7, stray: R * 0.02, seed: i + 3 });
    // the stop's name, set small inside the scale
    const m = (a0 + a1) / 2;
    const [lx, ly] = at(m, R * 0.56);
    setType(c, S, stops[i], { x: lx - R * 0.3, y: ly + R * 0.09, w: R * 0.6, h: R * 0.18 }, { id: `${o.id}-stop${i}`, caps: true, size: R * 0.06, min: 0.05, weight: 640, tracking: 0.06, lines: 2, ink });
  }
  burin(c, S, [at(span / 2, R * 0.7), at(span / 2, R * 1.02)], R * 0.02, { taper: 0.1, ink });
  burin(c, S, arc(R * 1.02, -span / 2, span / 2), R * 0.022, { taper: 0, ink });
  burin(c, S, arc(R * 0.7, -span / 2, span / 2), R * 0.014, { taper: 0, ink });
  // the pointer: a long tapered index from the hub
  const a = ang(v);
  const tip = at(a, R * 0.9), l = at(a - Math.PI / 2, R * 0.07), r2 = at(a + Math.PI / 2, R * 0.07);
  const ptr: P[] = [l, tip, r2, at(a + Math.PI, R * 0.15)];
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, ptr));
  c.restore();
  hatch(c, S, pathCm(S, ptr), { box: bboxOf(ptr), gap: R * 0.03, angle: a + 0.3, tone: () => 0.62, cross: 2, ink });
  outline(c, S, ptr, R * 0.018, { ink });
  if (o.wash && o.SW) washPath(o.wash, o.SW, ptr, GD.vermilion, { alpha: 0.85, stray: R * 0.01 });
  const hub = ellipsePts(x, y, R * 0.08, R * 0.08, 18);
  hatch(c, S, pathCm(S, hub), { box: bboxOf(hub), gap: R * 0.02, angle: 0.4, tone: () => 0.8, ink });
  outline(c, S, hub, R * 0.015, { ink });
}

/** an engraved cloud bank: scalloped tops, hatched dark beneath (cm points of its outline) */
export function cloudPts(x0: number, x1: number, y: number, h: number, seed = 0): P[] {
  const top: P[] = [];
  const n = Math.max(4, Math.round((x1 - x0) / (h * 0.9)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const bump = 0.55 + 0.45 * h2(i, 7, seed);
    top.push([x0 + (x1 - x0) * u, y + h * (0.35 + 0.65 * bump) * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.85 + 0.0))]);
  }
  const ctrl: P[] = [[x0, y], ...top, [x1, y], [x1 - (x1 - x0) * 0.1, y - h * 0.25], [x0 + (x1 - x0) * 0.1, y - h * 0.25]];
  return smooth(ctrl, true, 8);
}
export function cloud(c: CanvasRenderingContext2D, S: Scale, pts: P[], o: { ink?: string; knock?: boolean; tone?: number; seed?: number } = {}) {
  const ink = o.ink ?? INKC.black;
  const bb = bboxOf(pts);
  if (o.knock !== false) {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, pts));
    c.restore();
  }
  hatch(c, S, pathCm(S, pts), { box: bb, gap: 0.075, angle: 0.05, tone: (_x, yy) => Math.max(0, (o.tone ?? 0.7) * (1 - (yy - bb.y0) / (bb.y1 - bb.y0)) ** 1.6 - 0.05 + 0.08 * vnoise2(_x * 0.7, yy, o.seed ?? 0)), cross: 0.75, ink });
  outline(c, S, pts, 0.035, { ink, light: [-0.3, 1] });
}

/** stippled ground (grass verges, the churchyard) */
export function groundStipple(c: CanvasRenderingContext2D, S: Scale, pts: P[], tone: number, o: { ink?: string; seed?: number } = {}) {
  stipple(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: 0.085, r: 0.024, tone: (x, y) => Math.min(1, tone * (0.6 + 0.9 * vnoise2(x * 0.7, y * 0.7, o.seed ?? 0))), seed: o.seed, ink: o.ink });
}

/** a plain rectangle hatched to a tone (a box, a slot's shadow) */
export function toneRect(c: CanvasRenderingContext2D, S: Scale, x0: number, y0: number, x1: number, y1: number, tone: number, o: { ink?: string; angle?: number; gap?: number } = {}) {
  const pts = rectPts(x0, y0, x1, y1);
  hatch(c, S, pathCm(S, pts), { box: bboxOf(pts), gap: o.gap ?? 0.06, angle: o.angle ?? 0.6, tone: () => tone, cross: 0.6, ink: o.ink });
}
