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
    needle: { inX: -W / 2 + 33.5 * k, inY: horizonY + 3.0 * k, outX: -W / 2 + 34.6 * k, outY: horizonY + 6.4 * k },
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

/**
 * IT: a vast shape only drawn in ink (the designer's quick pen): a bulk like a hill of jelly on the ground, its top
 * breaking into reaching arms (some into the upper border), many eyes, and one smiling mask on its front (the
 * musical's creature wears a friendly mask). Each part is a stroke list; the whole is drawn as a plan, never stitched.
 */
export function itDrawing(L: Layout) {
  const { x0, x1, y0, y1 } = L.it;
  const W = x1 - x0;
  const top = L.top;
  const k = L.k;
  const X = (u: number) => x0 + u * W;
  const Hm = top - y0; // height to the register's top
  const Y = (v: number) => y0 + v * Hm;
  // the body's outline (a closed lumpy mound), seen from the race's side
  const ctrl: P[] = [
    [X(0.0), Y(0.0)],
    [X(0.02), Y(0.18)],
    [X(0.07), Y(0.36)],
    [X(0.04), Y(0.5)],
    [X(0.1), Y(0.66)],
    [X(0.2), Y(0.76)],
    [X(0.28), Y(0.86)],
    [X(0.42), Y(0.9)],
    [X(0.55), Y(0.97)],
    [X(0.68), Y(0.93)],
    [X(0.8), Y(0.95)],
    [X(0.9), Y(0.82)],
    [X(0.97), Y(0.66)],
    [X(1.0), Y(0.42)],
    [X(0.98), Y(0.18)],
    [X(1.0), Y(0.0)],
  ];
  const body = hand(chaikin(ctrl, 3), 0.18 * k, 11, 0.7);
  // reaching arms: tapering double lines from the crown, curling; two reach toward the race (left)
  const arm = (bx: number, by: number, pts: P[], seed: number): Strokes => {
    const c = chaikin([[bx, by], ...pts], 3);
    const left: P[] = [];
    const right: P[] = [];
    for (let i = 0; i < c.length; i++) {
      const [ax, ay] = c[Math.max(0, i - 1)];
      const [cx2, cy2] = c[Math.min(c.length - 1, i + 1)];
      let tx = cx2 - ax, ty = cy2 - ay;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const w = (1 - i / (c.length - 1)) * 1.1 * k + 0.12 * k;
      left.push([c[i][0] - ty * w, c[i][1] + tx * w]);
      right.push([c[i][0] + ty * w, c[i][1] - tx * w]);
    }
    return [hand(left, 0.1 * k, seed, 0.6), hand(right, 0.1 * k, seed + 0.5, 0.6)];
  };
  const arms: Strokes = [
    ...arm(X(0.24), Y(0.82), [[X(0.16), Y(0.98)], [X(0.06), Y(1.06)], [X(-0.06), Y(1.02)], [X(-0.1), Y(0.92)]], 21),
    ...arm(X(0.08), Y(0.62), [[X(-0.04), Y(0.66)], [X(-0.14), Y(0.6)], [X(-0.18), Y(0.48)], [X(-0.13), Y(0.42)]], 22),
    ...arm(X(0.4), Y(0.9), [[X(0.38), Y(1.05)], [X(0.3), Y(1.16)], [X(0.22), Y(1.2)]], 23),
    ...arm(X(0.56), Y(0.96), [[X(0.6), Y(1.1)], [X(0.56), Y(1.2)], [X(0.62), Y((y1 - y0) / Hm)]], 24),
    ...arm(X(0.74), Y(0.94), [[X(0.8), Y(1.08)], [X(0.9), Y(1.14)], [X(0.94), Y(1.08)]], 25),
    ...arm(X(0.88), Y(0.84), [[X(0.98), Y(0.96)], [X(1.02), Y(1.06)]], 26),
  ];
  // the mask: a smiling oval face on its front, two eye holes and a curved smile, a tie at each side
  const mx = X(0.33), my = Y(0.52), mrx = 0.13 * W, mry = 0.19 * Hm;
  const mask: Strokes = [
    hand(ellipse(mx, my, mrx, mry, 36), 0.08 * k, 31, 0.6),
    hand(ellipse(mx - mrx * 0.38, my + mry * 0.22, mrx * 0.17, mry * 0.1, 18), 0.04 * k, 32, 0.4),
    hand(ellipse(mx + mrx * 0.38, my + mry * 0.22, mrx * 0.17, mry * 0.1, 18), 0.04 * k, 33, 0.4),
    hand(
      chaikin([[mx - mrx * 0.55, my - mry * 0.18], [mx - mrx * 0.2, my - mry * 0.52], [mx + mrx * 0.2, my - mry * 0.52], [mx + mrx * 0.55, my - mry * 0.18]], 3),
      0.04 * k,
      34,
      0.4,
    ),
    hand([[mx - mrx, my + mry * 0.1], [mx - mrx * 1.45, my + mry * 0.26]], 0.04 * k, 35, 0.4),
    hand([[mx + mrx, my + mry * 0.1], [mx + mrx * 1.4, my + mry * 0.3]], 0.04 * k, 36, 0.4),
  ];
  // the eyes: almond shapes with a pupil, scattered over the bulk (none on the mask)
  const eyes: Strokes = [];
  const pupils: P[] = [];
  const spots: [number, number, number][] = [
    [0.62, 0.78, 1.0], [0.78, 0.8, 0.8], [0.88, 0.6, 1.1], [0.7, 0.58, 1.35], [0.54, 0.66, 0.75], [0.84, 0.36, 0.9],
    [0.64, 0.38, 0.7], [0.92, 0.2, 0.65], [0.15, 0.22, 0.8], [0.24, 0.12, 0.6], [0.45, 0.82, 0.6], [0.17, 0.72, 0.55],
    [0.52, 0.22, 0.55], [0.36, 0.83, 0.5], [0.08, 0.42, 0.5], [0.96, 0.5, 0.45],
  ];
  spots.forEach(([u, v, s], i) => {
    const ex = X(u), ey = Y(v), rx = 1.5 * s * k, ry = 0.75 * s * k;
    const rot = (h2(i, 3) - 0.5) * 0.6;
    eyes.push(hand(ellipse(ex, ey, rx, ry, 22, rot), 0.03 * k, 40 + i, 0.3));
    pupils.push([ex + (h2(i, 4) - 0.7) * rx * 0.5, ey]);
  });
  // shading: quick parallel hatching on its shadowed (east, lower) side, each hatch clipped to the body roughly
  const hatch: Strokes = [];
  for (let i = 0; i < 26; i++) {
    const u = 0.6 + (i / 26) * 0.38;
    const v0 = 0.04 + h2(i, 9) * 0.06;
    const v1 = 0.3 + h2(i, 10) * 0.18 - Math.max(0, u - 0.9) * 2;
    hatch.push(hand([[X(u), Y(v0)], [X(u + 0.05), Y(v1)]], 0.05 * k, 60 + i, 0.5));
  }
  // the designer's construction marks: a faint guide arc and a scale tick (it's a plan)
  const marks: Strokes = [hand(chaikin([[X(-0.02), Y(0.98)], [X(0.4), Y(1.12)], [X(0.9), Y(1.02)]], 3), 0.06 * k, 70, 0.6)];
  return { body, arms, mask, eyes, pupils, hatch, marks };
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
