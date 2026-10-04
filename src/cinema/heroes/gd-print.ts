import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { INKC, h2, vnoise2, drawManicule, type Scale } from './gd-book.ts';

/**
 * THE BOOK'S PRINTING (No. 15, builder A; part of the gd-book hero). Canvas2D tools that draw in PAGE CM through
 * a page's Scale (S), so a plate looks the same at any canvas resolution:
 *
 *   page.draw((c, S) => {
 *     const body = pathCm(S, smooth([[0, 0], [3, 1], [2, 5]]));     // a shape (Path2D in px)
 *     hatch(c, S, body, { angle: 0.4, gap: 0.09, tone: (x, y) => 0.3 + 0.5 * (x / 3) });   // lines that swell with tone
 *     burin(c, S, [[0, 0], [3, 1]], 0.04);                             // one engraved line, swelling and tapering
 *     outline(c, S, pts, 0.03, { light: [-1, 1] });                    // a keyline thicker on the shadow side
 *   });
 *   page.paint((c, S) => washPath(c, S, pts, GD.vermilion, { alpha: 0.6 }));   // hand-colour, straying a hair
 *
 * ENGRAVING: burin(c, S, pts, w, o) · hatch(c, S, clip, o) (families: 'parallel' at an angle, 'bend' (arcs across a
 * cylinder), 'rings' (concentric round a centre), 'flow' (offsets of a guide curve); a crossing family where the
 * tone passes o.cross) · stipple(c, S, clip, o) (faces and hands) · outline(c, S, pts, w, o) (a swelling keyline)
 * · borderRules(c, S, box, o) (a plate's ruled frame).
 * WOODCUT (the broadside, Death's dance): o.woodcut on hatch/outline → fewer, bolder, cruder cuts; gouge(c, S,
 * pts, w) cuts white back out of black.
 * TYPE: setType(c, S, text, box, o) (Fraunces roman via kit/fit; caps are spaced, V for U only where you write it),
 * dropCap(c, S, letter, box, o) (a historiated initial in a hatched square with a vine), catchword/signature.
 * ORNAMENT: fleuron(c, S, x, y, size), ruleOrn(c, S, x0, x1, y), manicule (from gd-book).
 * PATHS: pathCm(S, pts, closed), smooth(ctrl, closed, n), ellipsePts(cx, cy, rx, ry, n, rot), rectPts(x0, y0, x1, y1).
 * WASH: washPath(c, S, pts | Path2D, color, o) — transparent pigment laid a little off the lines, uneven.
 * Ink colours are gd-book's INKC channels (draw() composites 'lighter'): pass o.ink = INKC.red for rubric red.
 */

export type P = [number, number];

// ---------------------------------------------------------------- paths
export function pathCm(S: Scale, pts: P[], closed = true) {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(S.x(x), S.y(y)) : p.moveTo(S.x(x), S.y(y))));
  if (closed) p.closePath();
  return p;
}
/** centripetal Catmull-Rom through control points, n samples per span */
export function smooth(ctrl: P[], closed = true, n = 10): P[] {
  const m = ctrl.length;
  if (m < 3) return ctrl.slice();
  const get = (i: number): P => (closed ? ctrl[((i % m) + m) % m] : ctrl[Math.max(0, Math.min(m - 1, i))]);
  const spans = closed ? m : m - 1;
  const out: P[] = [];
  for (let i = 0; i < spans; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const d = (a: P, b: P) => Math.max(1e-6, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let k = 0; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const L = (a: P, b: P, ta: number, tb: number): P => {
        const u = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };
      const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
      const B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3);
      out.push(L(B1, B2, t1, t2));
    }
  }
  if (!closed) out.push(ctrl[m - 1]);
  return out;
}
export function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 48, rot = 0): P[] {
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    out.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return out;
}
export const rectPts = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function bboxOf(pts: P[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}
/** a point in polygon (cm) */
export function inside(pts: P[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

// ---------------------------------------------------------------- the burin
export interface BurinOpts {
  /** fraction of the length over which each end tapers to a point (default 0.22) */
  taper?: number;
  /** width multiplier along the line (u 0..1) */
  swell?: (u: number) => number;
  /** width at each point from the tone there (cm) — overrides w × swell when given */
  widthAt?: (x: number, y: number, u: number) => number;
  /** the hand's tremor (cm) */
  jitter?: number;
  seed?: number;
  ink?: string;
}
/** one engraved line: a ribbon whose width swells in the middle and tapers to nothing at the ends */
export function burin(c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number, o: BurinOpts = {}) {
  if (pts.length < 2) return;
  const n = pts.length;
  // arc length
  const L: number[] = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[n - 1] || 1;
  const tp = o.taper ?? 0.22;
  const left: P[] = [], right: P[] = [];
  let any = false;
  for (let i = 0; i < n; i++) {
    const u = L[i] / tot;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const endK = tp > 0 ? Math.min(1, u / tp, (1 - u) / tp) : 1;
    const ends = Math.sin((Math.PI / 2) * Math.max(0, endK));
    let ww = o.widthAt ? o.widthAt(pts[i][0], pts[i][1], u) : w * (o.swell ? o.swell(u) : 1);
    ww *= ends;
    if (ww > 0.0004) any = true;
    const j = o.jitter ? (vnoise2(L[i] * 3, o.seed ?? 0) - 0.5) * o.jitter : 0;
    const x = pts[i][0] - ty * j, y = pts[i][1] + tx * j;
    left.push([x - ty * ww * 0.5, y + tx * ww * 0.5]);
    right.push([x + ty * ww * 0.5, y - tx * ww * 0.5]);
  }
  if (!any) return;
  c.save();
  if (o.ink) c.fillStyle = o.ink;
  c.beginPath();
  left.forEach(([x, y], i) => (i ? c.lineTo(S.x(x), S.y(y)) : c.moveTo(S.x(x), S.y(y))));
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(S.x(right[i][0]), S.y(right[i][1]));
  c.closePath();
  c.fill();
  c.restore();
}

// ---------------------------------------------------------------- hatching
export interface HatchOpts {
  /** line spacing (cm) */
  gap: number;
  /** tone 0 (bare paper) … 1 (black) at a point: each line's width follows it */
  tone: (x: number, y: number) => number;
  /** the family: 'parallel' (default) | 'bend' (arcs: o.bend cm of sag across o.span) | 'rings' (round o.center) | 'flow' (offsets of o.guide) */
  kind?: 'parallel' | 'bend' | 'rings' | 'flow';
  angle?: number;
  bend?: number;
  center?: P;
  guide?: P[];
  /** tone above which a crossing family is added (default 0.62; 2 = never) */
  cross?: number;
  crossAngle?: number;
  /** tone above which a third, diagonal family is added (default 0.86) */
  third?: number;
  /** the width a line reaches at tone 1, as a fraction of the gap (default 0.82) */
  maxW?: number;
  /** woodcut: bolder, cruder, fewer tonal steps */
  woodcut?: boolean;
  jitter?: number;
  seed?: number;
  ink?: string;
  /** the region's points (cm) if no Path2D bounds are known (for the box) */
  box?: { x0: number; y0: number; x1: number; y1: number };
}

/** hatch a region (Path2D in px, built with pathCm) with lines that swell with its tone and break in its lights */
export function hatch(c: CanvasRenderingContext2D, S: Scale, clip: Path2D, o: HatchOpts & { box: { x0: number; y0: number; x1: number; y1: number } }) {
  c.save();
  c.clip(clip);
  if (o.ink) c.fillStyle = o.ink;
  const fam = (angle: number, toneMap: (t: number) => number, gap: number, seedOff: number) => {
    const B = o.box;
    const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
    const R = Math.hypot(B.x1 - B.x0, B.y1 - B.y0) / 2 + gap;
    const maxW = (o.maxW ?? (o.woodcut ? 0.95 : 0.82)) * gap;
    const step = Math.max(0.02, gap * 0.45);
    const kind = o.kind ?? 'parallel';
    const widthAt = (x: number, y: number) => {
      let t = toneMap(o.tone(x, y));
      if (o.woodcut) t = t < 0.12 ? 0 : Math.round(t * 3) / 3;
      return Math.max(0, t) * maxW;
    };
    const draw = (pts: P[], k: number) => burin(c, S, pts, 0, { taper: o.woodcut ? 0.04 : 0.08, widthAt: (x, y) => widthAt(x, y), jitter: o.jitter ?? (o.woodcut ? gap * 0.18 : gap * 0.05), seed: (o.seed ?? 0) + k * 1.37 + seedOff });
    if (kind === 'rings') {
      const [ox, oy] = o.center ?? [cx, cy];
      const Rr = Math.hypot(Math.max(Math.abs(B.x0 - ox), Math.abs(B.x1 - ox)), Math.max(Math.abs(B.y0 - oy), Math.abs(B.y1 - oy)));
      for (let k = 1, r = gap; r < Rr; k++, r += gap) {
        const n = Math.max(12, Math.ceil((2 * Math.PI * r) / step));
        const pts: P[] = [];
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2 + angle;
          pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
        }
        draw(pts, k);
      }
      return;
    }
    if (kind === 'flow' && o.guide && o.guide.length > 1) {
      const g = o.guide;
      // normals along the guide
      const nrm = g.map((p, i) => {
        const a = g[Math.max(0, i - 1)], b = g[Math.min(g.length - 1, i + 1)];
        const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
        return [-ty / l, tx / l] as P;
      });
      for (let k = -Math.ceil(R / gap) * 2; k <= Math.ceil(R / gap) * 2; k++) {
        const off = k * gap;
        draw(g.map((p, i) => [p[0] + nrm[i][0] * off, p[1] + nrm[i][1] * off] as P), k);
      }
      return;
    }
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const nk = Math.ceil(R / gap);
    for (let k = -nk; k <= nk; k++) {
      const off = k * gap;
      const pts: P[] = [];
      const m = Math.ceil((2 * R) / step);
      for (let i = 0; i <= m; i++) {
        const s = -R + (i / m) * 2 * R;
        let px = cx + ca * s - sa * off, py = cy + sa * s + ca * off;
        if (kind === 'bend') {
          const u = s / R;
          const sag = (o.bend ?? 0.3) * (1 - u * u);
          px += -sa * sag;
          py += ca * sag;
        }
        pts.push([px, py]);
      }
      draw(pts, k);
    }
  };
  const a = o.angle ?? 0.6;
  fam(a, (t) => t, o.gap, 0);
  const cr = o.cross ?? 0.62;
  if (cr < 1.5) fam(o.crossAngle ?? a + 1.15, (t) => (t - cr) / (1 - cr), o.gap * 1.05, 11);
  const th = o.third ?? 0.86;
  if (th < 1.5 && !o.woodcut) fam(a - 0.62, (t) => (t - th) / (1 - th), o.gap * 1.1, 23);
  c.restore();
}

/** stipple dots by tone (faces and hands in an engraving) */
export function stipple(c: CanvasRenderingContext2D, S: Scale, clip: Path2D, o: { gap: number; r: number; tone: (x: number, y: number) => number; seed?: number; box: { x0: number; y0: number; x1: number; y1: number }; ink?: string }) {
  c.save();
  c.clip(clip);
  if (o.ink) c.fillStyle = o.ink;
  const B = o.box;
  let k = 0;
  for (let y = B.y0; y <= B.y1; y += o.gap * 0.87) {
    const row = Math.round((y - B.y0) / (o.gap * 0.87));
    for (let x = B.x0 + (row % 2) * o.gap * 0.5; x <= B.x1; x += o.gap) {
      k++;
      const jx = (h2(k, 1, o.seed ?? 0) - 0.5) * o.gap * 0.6, jy = (h2(k, 2, o.seed ?? 0) - 0.5) * o.gap * 0.6;
      const t = o.tone(x + jx, y + jy);
      if (t <= 0.02) continue;
      const r = o.r * Math.sqrt(Math.min(1, t)) * (0.7 + 0.5 * h2(k, 3));
      c.beginPath();
      c.arc(S.x(x + jx), S.y(y + jy), Math.max(0.35, S.s(r)), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/** a keyline round a closed shape: thicker on the side turned from the light (dir), thin in the light */
export function outline(c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number, o: { light?: P; min?: number; closed?: boolean; woodcut?: boolean; ink?: string; seed?: number } = {}) {
  const L = o.light ?? [-0.7, 0.7];
  const ll = Math.hypot(L[0], L[1]) || 1;
  const closed = o.closed ?? true;
  const ring = closed ? [...pts, pts[0]] : pts;
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  burin(c, S, ring, w, {
    taper: closed ? 0 : 0.15,
    widthAt: (x, y) => {
      // outward normal ≈ from the centre: facing the light → thin
      const nx = x - cx, ny = y - cy, nl = Math.hypot(nx, ny) || 1;
      const lit = ((nx / nl) * L[0] + (ny / nl) * L[1]) / ll;
      return w * (o.min ?? 0.35) + w * (1 - (o.min ?? 0.35)) * (0.5 - 0.5 * lit);
    },
    jitter: o.woodcut ? w * 0.4 : w * 0.08,
    seed: o.seed,
    ink: o.ink,
  });
}

/** a plate's ruled frame: a heavy rule and a hairline inside it */
export function borderRules(c: CanvasRenderingContext2D, S: Scale, b: { x0: number; y0: number; x1: number; y1: number }, o: { w?: number; gap?: number; ink?: string } = {}) {
  const w = o.w ?? 0.06, g = o.gap ?? 0.18;
  c.save();
  c.strokeStyle = o.ink ?? INKC.black;
  c.lineWidth = S.s(w);
  c.strokeRect(S.x(b.x0), S.y(b.y1), S.s(b.x1 - b.x0), S.s(b.y1 - b.y0));
  c.lineWidth = S.s(w * 0.3);
  c.strokeRect(S.x(b.x0 + g), S.y(b.y1 - g), S.s(b.x1 - b.x0 - 2 * g), S.s(b.y1 - b.y0 - 2 * g));
  c.restore();
}

/** woodcut: cut white back out of black (a gouge stroke) */
export function gouge(c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number, seed = 0) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  burin(c, S, pts, w, { taper: 0.3, jitter: w * 0.3, seed, ink: '#000' });
  c.restore();
}

// ---------------------------------------------------------------- type
export interface TypeOpts {
  caps?: boolean;
  italic?: boolean;
  weight?: number;
  /** largest cap height (cm) */
  size?: number;
  min?: number;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  lines?: number;
  lineHeight?: number;
  tracking?: number;
  ink?: string;
  id: string;
}
/** set type into a box (cm, x/y = top-left) through kit/fit; returns the fit (lines in px) */
export function setType(c: CanvasRenderingContext2D, S: Scale, text: string, box: { x: number; y: number; w: number; h: number }, o: TypeOpts) {
  c.save();
  c.fillStyle = o.ink ?? INKC.black;
  const fo: FitOptions = {
    id: o.id,
    family: 'Fraunces',
    weight: o.weight ?? (o.caps ? 560 : 430),
    italic: !!o.italic,
    maxSize: S.s(o.size ?? box.h) / 0.7,
    minSize: S.s(o.min ?? 0.16),
    upper: !!o.caps,
    tracking: o.tracking ?? (o.caps ? 0.14 : 0),
    align: o.align ?? 'center',
    valign: o.valign ?? 'middle',
    maxLines: o.lines,
    lineHeight: o.lineHeight,
    padding: 1,
  };
  const r = fitText(c, text, { x: S.x(box.x), y: S.y(box.y), w: S.s(box.w), h: S.s(box.h) }, fo);
  drawFitted(c, r);
  c.restore();
  return r;
}

/** a historiated initial: the letter in a ruled square on a hatched ground with a vine (cm box, x/y top-left) */
export function dropCap(c: CanvasRenderingContext2D, S: Scale, letter: string, b: { x: number; y: number; s: number }, o: { ink?: string; id: string } = { id: 'gold/initial' }) {
  const { x, y, s } = b;
  const box = { x0: x, y0: y - s, x1: x + s, y1: y };
  c.save();
  c.fillStyle = c.strokeStyle = o.ink ?? INKC.black;
  // the ground: fine horizontal hatching
  hatch(c, S, pathCm(S, rectPts(box.x0, box.y0, box.x1, box.y1)), { box, gap: s * 0.045, angle: 0, tone: () => 0.55, cross: 2, third: 2, ink: o.ink });
  // a vine scrolling behind the letter: white back out (source-over black), then inked stems
  const vine: P[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    vine.push([x + s * (0.08 + 0.84 * u), y - s * (0.5 + 0.32 * Math.sin(u * Math.PI * 2.2))]);
  }
  c.save();
  c.globalCompositeOperation = 'source-over';
  burin(c, S, vine, s * 0.07, { taper: 0.1, ink: '#000' });
  for (let k = 0; k < 7; k++) {
    const p = vine[4 + k * 5];
    const lp = ellipsePts(p[0] + (k % 2 ? 0.08 : -0.08) * s, p[1] + (k % 2 ? -0.07 : 0.07) * s, s * 0.08, s * 0.035, 16, k % 2 ? 0.6 : -0.6);
    c.fillStyle = '#000';
    c.fill(pathCm(S, lp));
  }
  c.restore();
  burin(c, S, vine, s * 0.025, { taper: 0.1 });
  // the letter: white knocked out with an inked keyline
  c.save();
  c.font = `700 ${S.s(s * 0.86)}px "Fraunces"`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const tx = S.x(x + s / 2), ty = S.y(y - s * 0.84);
  c.globalCompositeOperation = 'source-over';
  c.lineWidth = S.s(s * 0.08);
  c.strokeStyle = '#000';
  c.strokeText(letter, tx, ty);
  c.fillStyle = '#000';
  c.fillText(letter, tx, ty);
  c.restore();
  c.save();
  c.font = `700 ${S.s(s * 0.86)}px "Fraunces"`;
  c.textAlign = 'center';
  c.lineWidth = S.s(s * 0.018);
  c.strokeStyle = o.ink ?? INKC.black;
  c.strokeText(letter, tx, ty);
  c.restore();
  // the frame
  c.lineWidth = S.s(s * 0.03);
  c.strokeRect(S.x(box.x0), S.y(box.y1), S.s(s), S.s(s));
  c.restore();
}

/** a printer's flower: the aldine ivy leaf (a heart-shaped leaf on a curling stem, a white vein down its middle) */
export function fleuron(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, size: number, rot = 0) {
  c.save();
  c.translate(S.x(x), S.y(y));
  c.rotate(-rot);
  const u = S.s(size);
  c.beginPath();
  c.moveTo(0.48 * u, 0);
  c.bezierCurveTo(0.3 * u, -0.26 * u, -0.08 * u, -0.42 * u, -0.3 * u, -0.17 * u);
  c.quadraticCurveTo(-0.32 * u, -0.04 * u, -0.2 * u, 0);
  c.quadraticCurveTo(-0.32 * u, 0.04 * u, -0.3 * u, 0.17 * u);
  c.bezierCurveTo(-0.08 * u, 0.42 * u, 0.3 * u, 0.26 * u, 0.48 * u, 0);
  c.closePath();
  c.fill();
  // the stem, curling back
  c.lineCap = 'round';
  c.lineWidth = u * 0.06;
  c.beginPath();
  c.moveTo(-0.22 * u, 0);
  c.bezierCurveTo(-0.45 * u, 0.02 * u, -0.6 * u, -0.12 * u, -0.52 * u, -0.26 * u);
  c.quadraticCurveTo(-0.46 * u, -0.34 * u, -0.38 * u, -0.28 * u);
  c.stroke();
  // the vein: cut back to paper
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = '#000';
  c.lineWidth = u * 0.035;
  c.beginPath();
  c.moveTo(-0.16 * u, 0);
  c.quadraticCurveTo(0.12 * u, -0.03 * u, 0.36 * u, 0);
  c.stroke();
  c.restore();
}

/** a rule with a fleuron in its middle */
export function ruleOrn(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, y: number, w = 0.03) {
  const xm = (x0 + x1) / 2;
  burin(c, S, [[x0, y], [xm - 0.5, y]], w, { taper: 0.3 });
  burin(c, S, [[xm + 0.5, y], [x1, y]], w, { taper: 0.3 });
  fleuron(c, S, xm, y, 0.55);
}

/** the manicule at a point (cm; x, y = its top-left), width w cm */
export function manicule(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, w: number, ink = INKC.black) {
  drawManicule(c, S.x(x), S.y(y), S.s(w), ink, false);
}

// ---------------------------------------------------------------- hand-colour
/** a transparent watercolour wash over a shape, laid a little off the lines (stray, cm), uneven in density */
export function washPath(c: CanvasRenderingContext2D, S: Scale, shape: P[] | Path2D, color: string, o: { alpha?: number; stray?: number; seed?: number; dx?: number; dy?: number } = {}) {
  c.save();
  c.globalAlpha = o.alpha ?? 0.6;
  c.fillStyle = color;
  const st = o.stray ?? 0.08;
  const sd = o.seed ?? 0;
  if (Array.isArray(shape)) {
    // displace each point a little (the colourist's brush doesn't follow the engraver's line exactly)
    const pts = shape.map(([x, y], i) => [x + (o.dx ?? 0) + (vnoise2(i * 0.3, sd) - 0.5) * 2 * st, y + (o.dy ?? 0) + (vnoise2(i * 0.3, sd + 9) - 0.5) * 2 * st] as P);
    c.fill(pathCm(S, pts));
  } else {
    c.translate(S.s(o.dx ?? st * 0.6), -S.s(o.dy ?? st * 0.4));
    c.fill(shape);
  }
  c.restore();
}
