import { STROKE_FONT } from './sh-trails.ts';

/**
 * THE LAST PANEL's DESIGN (No. 19, builder E; docs/storyboard-19.md › The idea, INK MEANS NOT BUILT). Pure data and
 * geometry in PANEL CENTIMETRES, no three.js: the plans the frame (wl-frame.ts) renders, and that any builder can import
 * for a wide shot. Words come from copy.ts (SHARED.panels.last), passed in by the caller.
 *
 * PANEL COORDINATES. Origin at the centre of the frame's working area (the linen between the two rollers and the two
 * stretchers); x to the viewer's right (east along the chronicle), y up, centimetres. The working area is LAST.W wide
 * and LAST.H tall (the hanging's height); its upper and lower LAST.border cm are the borders (D's), between them the
 * main register (y from −mainH/2 to +mainH/2).
 *
 * THE COMPOSITION (left to right, the chronicle's west to east, past to future):
 *   - SUNRISE (upper left): a far horizon of low hills, the stitched sun half risen on it, its couched gold rays, and
 *     standing on the horizon against the sun the great IF, the thesis's first word, in couched gold;
 *   - THE THESIS (upper middle): ANYONE BUILDS IT, / EVERYONE DIES, two lines of stem-stitched Roman capitals beside
 *     the IF, so the whole reads IF ANYONE BUILDS IT, EVERYONE DIES (inked first; stitched in walnut in the final);
 *   - THE RACE (lower half): horsemen galloping east, mallets raised, half stitched, toward
 *   - IT (right): a vast shape only drawn in the designer's ink (many eyes, a smiling mask, reaching arms), so big it
 *     breaks out of the register into the upper border; labelled IT in ink. Never stitched.
 *   - the inked caption HERE THEY RACE TO BUILD AN AI SMARTER THAN US between the thesis and the race;
 *   - in the lower border's blank stretch, THE REST IS NOT STITCHED YET (stitched last).
 */

export type P = [number, number];
export type Strokes = P[][];

/** the working area and its bands (cm). H follows the hanging's height (wl-hall); the layout below scales with it */
export const LAST = {
  W: 160,
  H: 50,
  border: 8,
};

/** the layout's anchors (cm), for the default 160 × 60 working area */
export function layout(W = LAST.W, H = LAST.H, border = LAST.border) {
  const top = H / 2 - border;
  const bot = -top;
  const mainH = top - bot;
  const k = mainH / 42; // the design was drawn for a 42 cm main register
  const horizonY = bot + mainH * 0.48;
  return {
    W,
    H,
    border,
    top,
    bot,
    k,
    /** the far horizon under the sunrise */
    horizon: { x0: -W / 2, x1: -W / 2 + 46 * k, y: horizonY },
    /** the stitched sun, half risen on the horizon */
    sun: { x: -W / 2 + 17 * k, y: horizonY, r: 10.5 * k, rays: [12.2 * k, 17.5 * k] as [number, number], n: 15 },
    /** the gold IF: its letters' left baseline and cap height (standing on the horizon) */
    ifBox: { x: -W / 2 + 8.2 * k, y: horizonY + 0.2 * k, cap: 13.2 * k },
    /** the thesis beside it (two lines of stem-stitched capitals): left x, baselines, cap height */
    thesis: { x: -W / 2 + 37 * k, y1: top - 7.2 * k, y2: top - 15.2 * k, cap: 5.4 * k },
    /** the inked caption: left x, two baselines, cap height */
    caption: { x: -W / 2 + 41 * k, y1: horizonY + 2.2 * k, y2: horizonY - 1.4 * k, cap: 2.25 * k },
    /** the race's ground line, and the horsemen's span */
    ground: { y: bot + 2.2 * k, x0: -W / 2 + 2, x1: W / 2 - 46 * k },
    race: { x0: -W / 2 + 10 * k, x1: W / 2 - 52 * k, n: 4 },
    /** IT: the inked shape's box (it breaks out of the register into the upper border) */
    it: { x0: W / 2 - 44 * k, x1: W / 2 - 1.5 * k, y0: bot + 0.6 * k, y1: top + border * 0.8, label: { x: W / 2 - 21 * k, y: bot + 4.5 * k, cap: 8.5 * k } },
    /** THE REST IS NOT STITCHED YET: two lines in the lower border's blank stretch */
    rest: { x: W / 2 - 46 * k, y1: -H / 2 + border * 0.63, y2: -H / 2 + border * 0.2, cap: border * 0.3 },
    /** where the parked needle goes in and out of the linen (beside the IF, to its right), and where its tail is anchored */
    needle: { inX: -W / 2 + 25.0 * k, inY: horizonY + 4.6 * k, outX: -W / 2 + 25.7 * k, outY: horizonY + 8.4 * k },
    /** the IF's first stitch (the foot of the I): D's pierce on "But we will not…" */
    ifStart: { x: -W / 2 + 10.4 * k, y: horizonY + 0.9 * k },
  };
}
export type Layout = ReturnType<typeof layout>;

// ---------------------------------------------------------------- deterministic helpers
export const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Chaikin corner cutting (endpoints kept) */
export function chaikin(p: P[], n = 2, closed = false): P[] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: P[] = closed ? [] : [q[0]];
    const m = closed ? q.length : q.length - 1;
    for (let i = 0; i < m; i++) {
      const [ax, ay] = q[i];
      const [bx, by] = q[(i + 1) % q.length];
      r.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    if (!closed) r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}

/** an ellipse as a closed polyline */
export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 28, rot = 0): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
}

/** a polyline's length */
export function polyLen(p: P[]) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return L;
}

/** resample at a spacing (cm) */
export function resample(p: P[], step: number): P[] {
  if (p.length < 2) return p.slice();
  const out: P[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let j = 1; j <= n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  return out;
}

/** the designer's hand: a polyline wobbled slightly (a quick pen, not a ruler) */
export function hand(p: P[], amp: number, seed: number, step = 0.8): P[] {
  const r = resample(p, step);
  return r.map(([x, y], i) => {
    const u = i * 0.21;
    const n1 = Math.sin(u * 2.3 + seed * 1.7) * 0.6 + Math.sin(u * 5.1 + seed * 3.1) * 0.4;
    const n2 = Math.cos(u * 1.9 + seed * 2.3) * 0.6 + Math.cos(u * 4.7 + seed * 0.7) * 0.4;
    return [x + n1 * amp, y + n2 * amp] as P;
  });
}

// ---------------------------------------------------------------- lettering (centre lines)

const ADV = 5.4;
/**
 * Roman capitals as centre lines (sh-trails's single-stroke STROKE_FONT; cap height 6 units), in panel cm, left
 * baseline at (x, y), cap height `cap`. Each glyph is slightly irregular, as hand-drawn letters are (seeded), and
 * words are parted by a stitched dot (the Bayeux idiom) when `dots` is set. Returns one entry per glyph (for
 * letter-by-letter stitching) and the run's width.
 */
export function capitals(str: string, x: number, y: number, cap: number, o: { seed?: number; jitter?: number; tracking?: number; dots?: boolean; slant?: number } = {}) {
  const k = cap / 6;
  const jit = o.jitter ?? 0.03;
  const seed = o.seed ?? 1;
  const slant = o.slant ?? 0;
  const adv = ADV + (o.tracking ?? 0.5);
  const glyphs: { ch: string; strokes: Strokes; x0: number; x1: number }[] = [];
  let cx = 0;
  let gi = 0;
  const text = o.dots ? str.replace(/ /g, ' · ') : str;
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') {
      cx += adv * 0.45;
      continue;
    }
    if (ch === '·') {
      const d: Strokes = [[[cx + 0.7, 2.6], [cx + 0.7, 3.1]]];
      glyphs.push({ ch, strokes: d.map((s) => s.map(([a, b]) => [x + a * k, y + b * k] as P)), x0: x + cx * k, x1: x + (cx + 1.4) * k });
      cx += 1.4;
      continue;
    }
    const g = STROKE_FONT[ch];
    if (!g) {
      cx += adv;
      continue;
    }
    const dy = (h2(gi, seed, 5) - 0.5) * jit * 6;
    const dx = (h2(gi, seed, 6) - 0.5) * jit * 3;
    const sc = 1 + (h2(gi, seed, 7) - 0.5) * jit * 1.5;
    const rot = (h2(gi, seed, 8) - 0.5) * jit * 0.5;
    const ox = cx + 2;
    const strokes = g.map((s) =>
      chaikin(s, 1).map(([a, b]) => {
        const u = (a - 2) * sc, v = (b - 3) * sc;
        const ru = u * Math.cos(rot) - v * Math.sin(rot), rv = u * Math.sin(rot) + v * Math.cos(rot);
        const xx = ox + ru + dx, yy = 3 + rv + dy;
        return [x + (xx + yy * slant) * k, y + yy * k] as P;
      }),
    );
    glyphs.push({ ch, strokes, x0: x + cx * k, x1: x + (cx + 4) * k });
    cx += adv;
    gi++;
  }
  return { glyphs, strokes: glyphs.flatMap((g) => g.strokes), width: Math.max(0, cx - (adv - 4)) * k };
}

// ---------------------------------------------------------------- the sunrise

/** the far horizon: low hills (closed outline of the hill band, and its upper edge as a line) */
export function hills(L: Layout) {
  const { x0, x1, y } = L.horizon;
  const k = L.k;
  const top: P[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = x0 + (x1 - x0) * u;
    const hump = Math.sin(u * Math.PI * 2.2 + 0.6) * 0.9 + Math.sin(u * Math.PI * 5.3 + 1.1) * 0.35;
    // the sun sits in a dip between two hills
    const dx = (x - L.sun.x) / (L.sun.r * 1.3);
    const dip = Math.exp(-dx * dx) * 0.9;
    top.push([x, y + (hump - dip) * k]);
  }
  const band: P[] = [...top, [x1, y - 3.6 * k], [x0, y - 3.6 * k]];
  return { top, band };
}

/** the sun: its disc (closed, the part above the horizon), and its rays (each a short couched line) */
export function sun(L: Layout) {
  const { x, y, r, rays, n } = L.sun;
  const disc: P[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI;
    disc.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  const rayLines: Strokes = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const long = i % 2 === 0;
    const r1 = long ? rays[1] : (rays[0] + rays[1]) / 2 + 0.6;
    rayLines.push([
      [x + Math.cos(a) * rays[0], y + Math.sin(a) * rays[0]],
      [x + Math.cos(a) * r1, y + Math.sin(a) * r1],
    ]);
  }
  return { disc, rays: rayLines };
}

// ---------------------------------------------------------------- IT (only ever ink)

/** point-in-polygon (even-odd) */
function insidePoly(poly: P[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** the parts of segment a→b that lie inside poly (and pass `keep`), sampled at `step` */
function clipInside(a: P, b: P, poly: P[], step: number, keep: (x: number, y: number) => boolean = () => true): P[][] {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  const out: P[][] = [];
  let cur: P[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p: P = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    if (insidePoly(poly, p[0], p[1]) && keep(p[0], p[1])) cur.push(p);
    else if (cur.length) {
      if (cur.length > 1) out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}
/** an arc (centre, radius, from angle a0 to a1) */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 18): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/**
 * IT: a vast shape only drawn in ink, in the designer's confident pen (the musical's creature: a heaving mass of
 * many eyes and reaching arms, wearing a smiling mask): its silhouette and the folds of its lobes, contour hatching
 * on its shadowed side, sixteen lidded eyes, the mask with its brows, eye holes, smile and ties (and the shadow under
 * its edge: it's a mask over something), arms tapering into curls with suckers (the long ones reach toward the race
 * and break out of the register into the upper border), its name on a scroll, and the designer's construction marks.
 * Each part is a stroke list (cm); the whole is a plan, never stitched.
 */
export function itDrawing(L: Layout) {
  const { x0, x1, y0 } = L.it;
  const W = x1 - x0;
  const k = L.k;
  const top = L.top;
  const Hm = top - y0;
  const X = (u: number) => x0 + u * W;
  const Y = (v: number) => y0 + v * Hm;
  const U = (u: number, v: number): P => [X(u), Y(v)];
  const pen = 0.12 * k;
  // the silhouette: a heaving many-lobed mass pooled on the ground
  const ctrl: P[] = [
    U(0.0, 0.0), U(0.03, 0.12), U(-0.01, 0.24), U(0.05, 0.38), U(0.02, 0.5), U(0.09, 0.6), U(0.07, 0.7), U(0.16, 0.78),
    U(0.22, 0.86), U(0.3, 0.86), U(0.36, 0.95), U(0.46, 0.93), U(0.52, 0.86), U(0.6, 0.97), U(0.7, 0.99), U(0.76, 0.9),
    U(0.84, 0.88), U(0.9, 0.8), U(0.96, 0.7), U(0.95, 0.58), U(1.0, 0.46), U(0.97, 0.32), U(1.0, 0.18), U(0.96, 0.06),
    U(1.0, 0.0),
  ];
  const outline = chaikin(ctrl, 3);
  const body = hand(outline, pen, 11, 0.6);
  const poly: P[] = [...outline, U(0.5, -0.02)];
  // folds: the lobes' creases, curving down from the crown
  const folds: Strokes = [
    [U(0.22, 0.85), U(0.27, 0.72), U(0.24, 0.6)],
    [U(0.52, 0.86), U(0.56, 0.74), U(0.53, 0.66)],
    [U(0.76, 0.9), U(0.8, 0.76), U(0.86, 0.62), U(0.84, 0.5)],
    [U(0.07, 0.7), U(0.14, 0.62)],
    [U(0.95, 0.58), U(0.88, 0.48), U(0.9, 0.36)],
    [U(0.97, 0.32), U(0.9, 0.24), U(0.92, 0.14)],
  ].map((c, i) => hand(chaikin(c, 3), pen * 0.8, 50 + i, 0.6));
  // the mask (a comedy mask, worn over the mass): face, brows, eye holes, smile, ties, and the shadow under its rim
  const mx = X(0.37), my = Y(0.5), mw = 0.135 * W, mh = 0.2 * Hm;
  const face: P[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    // wide at the cheeks, a domed brow, a rounded chin
    const rx = mw * (s < 0 ? 0.86 + 0.14 * Math.pow(Math.abs(c), 0.5) : 1.0);
    const ry = mh * (s < 0 ? 1.08 : 0.94);
    face.push([mx + c * rx, my + s * ry]);
  }
  const eyeHole = (sx: number): P[] => {
    const cx = mx + sx * mw * 0.42, cy = my + mh * 0.18;
    return [...arc(cx, cy - mh * 0.02, mw * 0.2, mh * 0.13, Math.PI * 0.05, Math.PI * 0.95, 12), ...arc(cx, cy + mh * 0.06, mw * 0.2, mh * 0.08, Math.PI * 1.05, Math.PI * 1.95, 12)];
  };
  const smileTop = arc(mx, my + mh * 0.05, mw * 0.55, mh * 0.42, Math.PI * 1.12, Math.PI * 1.88, 18);
  const smileBot = arc(mx, my + mh * 0.0, mw * 0.5, mh * 0.6, Math.PI * 1.22, Math.PI * 1.78, 16);
  const mask: Strokes = [
    hand(face, pen * 0.6, 31, 0.5),
    hand(eyeHole(-1), pen * 0.3, 32, 0.3),
    hand(eyeHole(1), pen * 0.3, 33, 0.3),
    hand(arc(mx - mw * 0.42, my + mh * 0.5, mw * 0.24, mh * 0.12, Math.PI * 0.15, Math.PI * 0.85, 10), pen * 0.3, 34, 0.3),
    hand(arc(mx + mw * 0.42, my + mh * 0.5, mw * 0.24, mh * 0.12, Math.PI * 0.15, Math.PI * 0.85, 10), pen * 0.3, 35, 0.3),
    hand(smileTop, pen * 0.3, 36, 0.3),
    hand(smileBot, pen * 0.3, 37, 0.3),
    hand([[mx - mw * 0.97, my + mh * 0.1], [mx - mw * 1.25, my + mh * 0.2], [mx - mw * 1.45, my + mh * 0.05], [mx - mw * 1.5, my - mh * 0.2]], pen * 0.3, 38, 0.4),
    hand([[mx + mw * 0.97, my + mh * 0.1], [mx + mw * 1.3, my + mh * 0.24], [mx + mw * 1.55, my + mh * 0.1]], pen * 0.3, 39, 0.4),
  ];
  // the shadow under the mask's rim (short strokes just outside its lower right edge)
  const maskShade: Strokes = [];
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * 0.9 + (i / 15) * Math.PI * 0.95;
    const c = Math.cos(a), s = Math.sin(a);
    const p: P = [mx + c * mw * 1.0, my + s * mh * 1.06];
    maskShade.push([p, [p[0] + 0.5 * k, p[1] - 0.5 * k]]);
  }
  // sixteen lidded eyes over the mass (none on the mask)
  const spots: [number, number, number, number][] = [
    [0.66, 0.84, 1.05, 0.1], [0.82, 0.76, 0.85, -0.2], [0.88, 0.56, 1.15, 0.15], [0.7, 0.6, 1.4, -0.05], [0.56, 0.72, 0.75, 0.2],
    [0.82, 0.36, 0.95, 0.1], [0.66, 0.4, 0.75, -0.15], [0.92, 0.2, 0.7, 0.2], [0.14, 0.26, 0.8, -0.1], [0.27, 0.14, 0.6, 0.15],
    [0.44, 0.84, 0.6, -0.1], [0.14, 0.66, 0.55, 0.2], [0.55, 0.24, 0.6, 0.05], [0.33, 0.86, 0.5, 0.1], [0.07, 0.44, 0.5, -0.2],
    [0.96, 0.44, 0.45, 0.1],
  ];
  const eyes: Strokes = [];
  const pupils: P[] = [];
  spots.forEach(([u, v, sz, rot], i) => {
    const ex = X(u), ey = Y(v), rx = 1.45 * sz * k, ry = 0.62 * sz * k;
    const R = (p: P): P => {
      const dx = p[0] - ex, dy = p[1] - ey;
      return [ex + dx * Math.cos(rot) - dy * Math.sin(rot), ey + dx * Math.sin(rot) + dy * Math.cos(rot)];
    };
    const upper = arc(ex, ey - ry * 0.55, rx, ry * 1.55, Math.PI * 0.08, Math.PI * 0.92, 14).map(R);
    const lower = arc(ex, ey + ry * 0.45, rx * 0.98, ry * 1.25, Math.PI * 1.1, Math.PI * 1.9, 12).map(R);
    const lid = arc(ex, ey - ry * 0.35, rx * 0.92, ry * 1.55, Math.PI * 0.18, Math.PI * 0.82, 10).map(R);
    const iris = ellipse(ex + (h2(i, 4) - 0.5) * rx * 0.3, ey, ry * 0.68, ry * 0.68, 14);
    eyes.push(hand(upper, 0.03 * k, 40 + i, 0.25), hand(lower, 0.03 * k, 60 + i, 0.25), hand(lid, 0.03 * k, 80 + i, 0.25), iris);
    pupils.push([ex + (h2(i, 4) - 0.5) * rx * 0.3, ey]);
  });
  // arms: tapering, curling at the tips, suckers along their undersides
  const armCurves: P[][] = [
    [U(0.17, 0.78), U(0.08, 0.92), U(-0.04, 1.0), U(-0.14, 0.98), U(-0.19, 0.9), U(-0.16, 0.84), U(-0.12, 0.86)],
    [U(0.06, 0.56), U(-0.04, 0.6), U(-0.13, 0.55), U(-0.19, 0.45), U(-0.17, 0.37), U(-0.13, 0.38)],
    [U(0.4, 0.94), U(0.38, 1.06), U(0.32, 1.15), U(0.25, 1.19), U(0.21, 1.15)],
    [U(0.64, 0.98), U(0.67, 1.1), U(0.63, 1.2), U(0.68, 1.25), U(0.72, 1.22)],
    [U(0.82, 0.88), U(0.9, 1.0), U(0.99, 1.04), U(1.02, 0.98)],
  ];
  const arms: Strokes = [];
  const suckers: Strokes = [];
  armCurves.forEach((pts, ai) => {
    const c = chaikin(pts, 3);
    const left: P[] = [];
    const right: P[] = [];
    const w0 = (ai < 2 ? 1.25 : 1.0) * k;
    for (let i = 0; i < c.length; i++) {
      const [ax, ay] = c[Math.max(0, i - 1)];
      const [bx, by] = c[Math.min(c.length - 1, i + 1)];
      let tx = bx - ax, ty = by - ay;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const f = i / (c.length - 1);
      const w = w0 * (1 - f) * (1 - f * 0.2) + 0.1 * k;
      left.push([c[i][0] - ty * w, c[i][1] + tx * w]);
      right.push([c[i][0] + ty * w, c[i][1] - tx * w]);
      // suckers on the right-hand (under) side, every few points along the first two thirds
      if (i % 5 === 2 && f < 0.7) suckers.push(ellipse(c[i][0] + ty * w * 0.55, c[i][1] - tx * w * 0.55, w * 0.32, w * 0.32, 10));
    }
    arms.push(hand(left, 0.06 * k, 20 + ai, 0.5), hand(right, 0.06 * k, 25 + ai, 0.5), hand([left[left.length - 1], right[right.length - 1]], 0.02 * k, 29 + ai, 0.3));
  });
  // its name on a scroll (a banderole drawn in ink, the ends turned back), on its flank
  const sx = X(0.6), sy = Y(0.08), sw = 0.34 * W, sh = 0.13 * Hm;
  const notScroll = (x: number, y: number) => !(x > sx - 2.2 * k && x < sx + sw + 2.2 * k && y > sy - 1.2 * k && y < sy + sh + 1.8 * k);
  // contour hatching on the shadowed side (east and low), following the mass's curve; cross-hatching deepest
  const hatch: Strokes = [];
  const notMask = (x: number, y: number) => Math.hypot((x - mx) / (mw * 1.15), (y - my) / (mh * 1.15)) > 1;
  const notEye = (x: number, y: number) => spots.every(([u, v, sz]) => Math.hypot((x - X(u)) / (1.7 * sz * k), (y - Y(v)) / (1.0 * sz * k)) > 1);
  for (let i = 0; i < 46; i++) {
    const u = 0.5 + (i / 46) * 0.55;
    const a: P = U(u - 0.12, -0.02);
    const b: P = U(u + 0.02, 0.62 - Math.max(0, u - 0.8) * 1.1);
    for (const sgm of clipInside(a, b, poly, 0.4, (x, y) => notMask(x, y) && notEye(x, y) && notScroll(x, y))) hatch.push(hand(sgm, 0.03 * k, 100 + i, 0.4));
  }
  for (let i = 0; i < 26; i++) {
    const u = 0.68 + (i / 26) * 0.34;
    const a: P = U(u + 0.06, -0.02);
    const b: P = U(u - 0.08, 0.3);
    for (const sgm of clipInside(a, b, poly, 0.4, (x, y) => notEye(x, y) && notScroll(x, y))) hatch.push(hand(sgm, 0.03 * k, 160 + i, 0.4));
  }
  // its pooled base: short strokes along the ground
  for (let i = 0; i < 12; i++) {
    const u = 0.04 + i * 0.08;
    hatch.push([U(u, -0.012), U(u + 0.05, -0.012)]);
  }
  // the designer's construction: a faint guide arc over the crown, a scale tick, a pentimento of the first outline
  const marks: Strokes = [
    hand(chaikin([U(-0.04, 0.96), U(0.35, 1.1), U(0.88, 1.02)], 3), 0.06 * k, 70, 0.6),
    hand(chaikin([U(0.05, 0.4), U(0.0, 0.62), U(0.12, 0.8)], 3), 0.08 * k, 71, 0.6),
  ];
  const scroll: Strokes = [
    hand([[sx, sy], [sx + sw, sy + 0.6 * k], [sx + sw, sy + sh + 0.6 * k], [sx, sy + sh], [sx, sy]], 0.04 * k, 90, 0.4),
    hand([[sx, sy], [sx - 1.6 * k, sy - 0.8 * k], [sx - 1.0 * k, sy + sh * 0.5], [sx - 1.6 * k, sy + sh + 0.6 * k], [sx, sy + sh]], 0.04 * k, 91, 0.4),
    hand([[sx + sw, sy + 0.6 * k], [sx + sw + 1.6 * k, sy - 0.2 * k], [sx + sw + 1.0 * k, sy + sh * 0.5 + 0.6 * k], [sx + sw + 1.6 * k, sy + sh + 1.4 * k], [sx + sw, sy + sh + 0.6 * k]], 0.04 * k, 92, 0.4),
  ];
  const label = { x: sx + sw * 0.5, y: sy + sh * 0.18, cap: sh * 0.66 };
  return { body, folds, arms, suckers, mask, maskShade, eyes, pupils, hatch, marks, scroll, label };
}

// ---------------------------------------------------------------- the race (stand-in until wl-figures' horsemen)

/**
 * A horseman at full gallop, facing east, in the Bayeux idiom: one closed outline for the horse's body, neck and
 * head, separate legs (stretched fore and aft), a tail, and a rider with a builder's mallet raised. Origin = the
 * point on the ground under the horse's belly; `s` = scale (1 ≈ a 12 cm tall group). `phase` varies the legs.
 * STAND-IN: wl-figures (B) owns the stitched people; the frame swaps to B's horseman when it lands.
 */
export function horseman(ox: number, oy: number, s: number, phase = 0, seed = 1) {
  const T = (pts: P[]): P[] => pts.map(([x, y]) => [ox + x * s, oy + y * s] as P);
  const body = T(
    chaikin(
      [
        [-4.3, 5.0], [-1.0, 4.7], [3.0, 4.7], [4.6, 5.2], [5.4, 6.4], [6.3, 7.9], [7.6, 8.6], [9.0, 8.3], [9.3, 7.7],
        [8.0, 7.4], [7.0, 7.1], [6.4, 6.2], [5.9, 7.6], [6.6, 9.4], [7.2, 10.2], [6.4, 10.4], [5.6, 9.6], [4.4, 8.4],
        [2.6, 8.0], [0.2, 7.7], [-2.4, 8.0], [-4.0, 8.0], [-5.0, 7.0], [-4.9, 5.8],
      ],
      2,
      true,
    ),
  );
  const sw = Math.sin(phase * 6.283) * 0.5;
  const leg = (pts: P[]) => T(chaikin(pts, 2));
  const legs: Strokes = [
    leg([[3.6, 4.9], [5.6, 3.6 + sw * 0.4], [7.6, 2.6 + sw], [8.4, 2.1 + sw]]),
    leg([[2.7, 4.8], [3.9, 2.9], [4.7, 1.4 - sw * 0.3], [5.3, 0.9]]),
    leg([[-3.2, 5.0], [-5.0, 3.6], [-6.6, 2.6 - sw * 0.5], [-7.6, 2.2]]),
    leg([[-2.4, 4.8], [-3.0, 3.0], [-3.8, 1.2 + sw * 0.3], [-4.2, 0.4]]),
  ];
  const tail = T(chaikin([[-4.9, 7.4], [-6.2, 7.6], [-7.4, 6.6], [-8.0, 5.2]], 2));
  const mane = T(chaikin([[5.6, 9.2], [4.8, 8.8], [4.0, 8.5]], 1));
  const eye: P = [ox + 7.6 * s, oy + 9.4 * s];
  const rider = {
    torso: T(chaikin([[0.6, 8.2], [0.9, 10.4], [1.2, 12.6]], 2)),
    head: T(ellipse(1.5, 13.8, 1.05, 1.15, 16)),
    leg: T(chaikin([[0.6, 8.4], [2.2, 7.4], [2.4, 6.0], [2.0, 5.0]], 2)),
    arm: T(chaikin([[1.1, 12.0], [2.6, 12.9], [3.1, 14.6]], 2)),
    reins: T(chaikin([[1.3, 11.0], [4.0, 10.6], [6.8, 9.0]], 2)),
    mallet: T([[3.1, 14.6], [3.5, 17.6]]),
    malletHead: T([[2.3, 17.4], [4.7, 18.0], [4.9, 17.1], [2.5, 16.5], [2.3, 17.4]]),
  };
  void seed;
  return { body, legs, tail, mane, eye, rider };
}
export type Horseman = ReturnType<typeof horseman>;

/** the race: n horsemen staggered along the ground, the leader nearest IT (stand-in placement) */
export function race(L: Layout) {
  const out: { h: Horseman; x: number; y: number; s: number; lead: number }[] = [];
  const { x0, x1, n } = L.race;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = x0 + (x1 - x0) * u;
    const y = L.ground.y + (i % 2 ? 0.9 : 0) * L.k;
    const s = 1.02 * L.k * (0.94 + (i % 2) * 0.08);
    out.push({ h: horseman(x, y, s, i * 0.37, i + 1), x, y, s, lead: u });
  }
  return out;
}
