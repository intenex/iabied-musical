/**
 * C's PANEL PLANS (builder C: Panels 3, 5 and 6): the stitch-plan schema (the kit's, wl-stitch.ts), schedules
 * (`Sched`), geometry helpers, and the helpers that keep any fill from lying under another (holes clipped to
 * their fill, lines that stop at a motif, big grounds re-laid and re-couched).
 *
 * A plan is what the embroiderer drew on the linen before stitching, and what was stitched over it: paths
 * (outlines, lettering), fills with a lay direction, knots, text in a box. Every item has a dotted id
 * ('p3.officer3.arm'), so a section SCHEDULES its time-lapse by id prefix ([prefix, t0, t1]: the items under it
 * are worked in array order between t0 and t1) and the plan itself stays timeless.
 *
 * Coordinates are PANEL-LOCAL METRES as wl-hall's panel map gives them: x along the cloth from the panel's start
 * (reading left to right), y up from the bottom hem. The hanging is 0.50 m tall: the lower border 0–0.08 and
 * the upper 0.42–0.50 are D's (wl-border); the main register, 0.08–0.42, is C's to draw. A standing adult
 * (wl-figures) is 0.20 m.
 */

// ------------------------------------------------------------------ the schema (wl-a's, from the kit)
import type { P2, Stitch, StitchPlan } from '../../../heroes/wl-stitch.ts';
export type { P2, Stitch, StitchPlan };

/** a time-lapse window for every item whose id starts with `prefix` (song seconds) */
export type Sched = [prefix: string, t0: number, t1: number][];

/** the hanging's bands (panel-local y, m; wl-a's HANGING): the main register is REG.y0..REG.y1 */
export const REG = { y0: 0.08, y1: 0.42, h: 0.5 } as const;

// ------------------------------------------------------------------ geometry

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** deterministic hash 0..1 */
export function h1(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const merge = (...plans: (StitchPlan | undefined | null | false)[]): StitchPlan => ({ items: plans.flatMap((p) => (p ? p.items : [])) });

/** Catmull-Rom through the points, `n` samples per span */
export function spline(p: P2[], n = 8, closed = false): P2[] {
  if (p.length < 3) return p.slice();
  const q: P2[] = [];
  const N = p.length;
  const at = (i: number) => (closed ? p[(i + N) % N] : p[Math.max(0, Math.min(N - 1, i))]);
  const spans = closed ? N : N - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      q.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) q.push(p[N - 1]);
  return q;
}

/** move, scale, mirror, turn a point list */
export function xf(p: P2[], o: { x?: number; y?: number; s?: number; sx?: number; sy?: number; flip?: boolean; rot?: number }): P2[] {
  const sx = (o.sx ?? o.s ?? 1) * (o.flip ? -1 : 1);
  const sy = o.sy ?? o.s ?? 1;
  const c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0);
  return p.map(([x, y]) => {
    const a = x * sx, b = y * sy;
    return [(o.x ?? 0) + a * c - b * s, (o.y ?? 0) + a * s + b * c];
  });
}

/** an ellipse polygon (or arc from a0 to a1) */
export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 24, a0 = 0, a1 = Math.PI * 2): P2[] {
  const q: P2[] = [];
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const m = full ? n : n + 1;
  for (let i = 0; i < m; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    q.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return q;
}

export function rect(x0: number, y0: number, x1: number, y1: number): P2[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

/** a wavy line from x0 to x1 at height y (the Bayeux sea's crests: a rounded rise, a sharper fall) */
export function wave(x0: number, x1: number, y: number, amp: number, period: number, seed = 0, step = 0.01): P2[] {
  const q: P2[] = [];
  for (let x = x0; x <= x1 + 1e-9; x += step) {
    const ph = ((x - x0) / period) * Math.PI * 2 + seed * 7.1;
    const s = Math.sin(ph) + 0.28 * Math.sin(2 * ph + 0.6);
    q.push([x, y + amp * s * 0.8]);
  }
  return q;
}

// ------------------------------------------------------------------ fills that don't stack
/**
 * Real embroidery never lays one fill over another: the ground fill stops short of a motif, leaving a little bare
 * linen round it. With the kit's relief, stacked fills fight each other. These helpers cut holes in a fill for the
 * motifs that sit on it, and re-lay big fills across their short side.
 */

/** the convex hull of a point set (Andrew's monotone chain) */
export function convexHull(pts: P2[]): P2[] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: P2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** grow a convex polygon outward from its centroid by `d` metres */
export function grow(poly: P2[], d: number): P2[] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, y]) => {
    const dx = x - cx, dy = y - cy;
    const L = Math.hypot(dx, dy) || 1;
    return [x + (dx / L) * d, y + (dy / L) * d] as P2;
  });
}

/** every point an item lays thread on (for silhouettes) */
export function itemPoints(it: Stitch): P2[] {
  if ('poly' in it) return it.poly;
  if ('at' in it) return it.at;
  if ('cells' in it) return it.cells;
  if ('box' in it) return [[it.box.x, it.box.y], [it.box.x + it.box.w, it.box.y], [it.box.x + it.box.w, it.box.y + it.box.h], [it.box.x, it.box.y + it.box.h]];
  return it.path;
}

/** the silhouette (grown convex hull) of the items under a prefix */
export function silhouette(plan: StitchPlan, prefix: string, margin = 0.002): P2[] {
  const pts = plan.items.filter((it) => (it.id ?? '').startsWith(prefix)).flatMap(itemPoints);
  return pts.length >= 3 ? grow(convexHull(pts), margin) : [];
}

/**
 * outer ∩ clip, for a CONVEX clip polygon (Sutherland–Hodgman; the outer may be concave). A hole must lie inside
 * its fill: the kit fills by even-odd crossings, so any part of a hole outside the outline would be filled.
 */
export function clipConvex(outer: P2[], clip: P2[]): P2[] {
  if (clip.length < 3 || outer.length < 3) return [];
  // the clip's winding (counter-clockwise > 0)
  let area = 0;
  for (let i = 0; i < clip.length; i++) {
    const [ax, ay] = clip[i], [bx, by] = clip[(i + 1) % clip.length];
    area += ax * by - bx * ay;
  }
  const sgn = area >= 0 ? 1 : -1;
  let out = outer.slice();
  for (let i = 0; i < clip.length && out.length; i++) {
    const A = clip[i], B = clip[(i + 1) % clip.length];
    const inside = (p: P2) => sgn * ((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) >= 0;
    const cross = (p: P2, q: P2): P2 => {
      const a1 = B[1] - A[1], b1 = A[0] - B[0], c1 = a1 * A[0] + b1 * A[1];
      const a2 = q[1] - p[1], b2 = p[0] - q[0], c2 = a2 * p[0] + b2 * p[1];
      const det = a1 * b2 - a2 * b1 || 1e-12;
      return [(b2 * c1 - b1 * c2) / det, (a1 * c2 - a2 * c1) / det];
    };
    const inp = out;
    out = [];
    for (let k = 0; k < inp.length; k++) {
      const P = inp[k], Q = inp[(k + 1) % inp.length];
      const pi = inside(P), qi = inside(Q);
      if (pi && qi) out.push(Q);
      else if (pi && !qi) out.push(cross(P, Q));
      else if (!pi && qi) out.push(cross(P, Q), Q);
    }
  }
  return out.length >= 3 ? out : [];
}

/** add holes to the fills under `fillPrefix` (laid or satin), each clipped to the fill's outline (holes convex) */
export function cutHoles(plan: StitchPlan, fillPrefix: string, holes: P2[][]): StitchPlan {
  const hs = holes.filter((h) => h.length >= 3);
  return {
    items: plan.items.map((it) => {
      if (!((it.kind === 'laid' || it.kind === 'satin') && (it.id ?? '').startsWith(fillPrefix))) return it;
      const clipped = hs.map((h) => clipConvex(it.poly, h)).filter((h) => h.length >= 3);
      return { ...it, holes: [...(it.holes ?? []), ...clipped] };
    }),
  };
}

/** re-lay the fills under a prefix in a new direction (big shapes are laid across their short side) */
export function relay(plan: StitchPlan, fillPrefix: string, angle: number): StitchPlan {
  return { items: plan.items.map((it) => ((it.kind === 'laid' || it.kind === 'satin') && (it.id ?? '').startsWith(fillPrefix) ? { ...it, angle } : it)) };
}

/** the polygon of the first fill under an exact id (or []) */
export function fillPoly(plan: StitchPlan, id: string): P2[] {
  const it = plan.items.find((i) => i.id === id);
  return it && 'poly' in it ? it.poly : [];
}

/** the box of the first text item under a prefix, grown by `m`, as a polygon (or []) */
export function textHole(plan: StitchPlan, prefix: string, m = 0.003): P2[] {
  const it = plan.items.find((i) => i.kind === 'text' && (i.id ?? '').startsWith(prefix));
  if (!it || !('box' in it)) return [];
  const b = it.box;
  return [[b.x - m, b.y - m], [b.x + b.w + m, b.y - m], [b.x + b.w + m, b.y + b.h + m], [b.x - m, b.y + b.h + m]];
}

/**
 * wl-figures' little house (ids `${id}.wall|window|door|roof|chimney|person`): its wall fill stops round the window
 * and the door, the window's fill round the person in it (no fill under another).
 */
export function houseHoles(plan: StitchPlan, id: string): StitchPlan {
  plan = cutHoles(plan, `${id}.wall.fill`, [fillPoly(plan, `${id}.window.fill`), fillPoly(plan, `${id}.door.fill`)]);
  const person = silhouette(plan, `${id}.person.`, 0.0015);
  if (person.length) plan = cutHoles(plan, `${id}.window.fill`, [person]);
  return plan;
}

/** re-couch the fills under a prefix: the couching colour and the rows' spacing (m) */
export function recouch(plan: StitchPlan, fillPrefix: string, couch: string, spacing?: number): StitchPlan {
  return { items: plan.items.map((it) => (it.kind === 'laid' && (it.id ?? '').startsWith(fillPrefix) ? { ...it, couch, ...(spacing ? { spacing } : {}) } : it)) };
}

/** point in polygon (even-odd) */
export function inPoly(p: P2, poly: P2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi || 1e-12) + xi) c = !c;
  }
  return c;
}

/**
 * Lines that a motif sits on stop at it (the sea's wave lines don't run through the submarine): the path items
 * under `prefix` are cut where they enter any of `polys`, split into the pieces outside (resampled at `step` m).
 */
export function clipPathsOutside(plan: StitchPlan, prefix: string, polys: P2[][], step = 0.004): StitchPlan {
  const ps = polys.filter((q) => q.length >= 3);
  const items: Stitch[] = [];
  for (const it of plan.items) {
    if (!('path' in it) || !(it.id ?? '').startsWith(prefix) || !ps.length) {
      items.push(it);
      continue;
    }
    // resample, then keep the runs of points outside every polygon
    const pts: P2[] = [];
    for (let i = 1; i < it.path.length; i++) {
      const [ax, ay] = it.path[i - 1], [bx, by] = it.path[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
      for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    pts.push(it.path[it.path.length - 1]);
    let run: P2[] = [];
    const flush = () => {
      if (run.length >= 2) items.push({ ...it, path: run, closed: false } as Stitch);
      run = [];
    };
    for (const q of pts) {
      if (ps.some((poly) => inPoly(q, poly))) flush();
      else run.push(q);
    }
    flush();
  }
  return { items };
}
