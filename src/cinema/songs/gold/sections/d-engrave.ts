import type { GdPage, Scale } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { mkCanvas, contour, pathOf, shade, type P2 } from './d-art.ts';

/**
 * ETCH (builder D): an engraved plate cut onto a page of the book (gd-book's GdPage ink canvas) with the book's own
 * tools (heroes/gd-print.ts: burin, hatch families, stipple, swelling outlines, type), plus lines that follow a
 * curved or receding form (a patch's iso-lines). Shapes are cut back to front on a scratch layer: each shape first
 * blacks out what lies behind it (an engraver simply doesn't cut lines there), then its lines are cut; etch.done()
 * adds the layer to the page's ink. Everything is in page centimetres (the page frame: origin at its centre, +y up).
 *
 *   const e = new Etch(page);
 *   e.region(pts, { gap: 0.07, angle: 0.3, tone: (x, y) => …, cross: 0.6 }, { outline: 0.03 })
 *   e.patch(poly, (u, v) => [x, y], { gap: 0.07, tone: (u, v) => …, cross: 0.6 })   lines along u, spaced along v
 *   e.burin(pts, w) · e.outline(pts, w) · e.stipple(pts, { gap, r, tone }) · e.fill(pts) · e.occlude(pts)
 *   e.type(text, box, o) · e.raw((c, S) => …) · e.done()
 */

export type C2 = [number, number];

/** a simple perspective: world (X, Y, depth z ≥ 1) → page cm, about the vanishing point vp, front plane at z = 1 */
export function persp(vp: C2, k = 1) {
  return (X: number, Y: number, z: number): C2 => [vp[0] + ((X - vp[0]) * k) / z, vp[1] + ((Y - vp[1]) * k) / z];
}

/** bilinear point on a quad a-b-c-d (a→b = u, a→d = v) */
export function bilin(q: C2[], u: number, v: number): C2 {
  const [a, b, c, d] = q;
  const x0 = a[0] + (b[0] - a[0]) * u, y0 = a[1] + (b[1] - a[1]) * u;
  const x1 = d[0] + (c[0] - d[0]) * u, y1 = d[1] + (c[1] - d[1]) * u;
  return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v];
}

export const bbox = (pts: C2[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
};

const RED = '#ff0000';

/** subdivide a polyline so every segment is at most `step` cm (gd-print's burin tapers to nothing at each
 * end of the polyline, so a two-point line would vanish: give it points to swell between) */
export function densify(pts: C2[], step = 0.12, min = 9): C2[] {
  if (pts.length < 2) return pts;
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.max(min, Math.ceil(L / step));
  if (pts.length >= n) return pts;
  const out: C2[] = [];
  const seg: number[] = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const d = (k / n) * L;
    while (j < pts.length - 2 && seg[j + 1] < d) j++;
    const u = (d - seg[j]) / Math.max(1e-9, seg[j + 1] - seg[j]);
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
  }
  return out;
}
/** gd-print's burin on a densified line (cm) */
export function burinD(c: CanvasRenderingContext2D, S: Scale, pts: C2[], w: number, o: G.BurinOpts = {}) {
  G.burin(c, S, densify(pts), w, o);
}

export interface PatchOpts {
  /** line spacing (cm, measured across v at u = 0.5) */
  gap: number;
  tone: (u: number, v: number) => number;
  /** width at tone 1 as a fraction of the gap (default 0.85) */
  maxW?: number;
  floor?: number;
  cross?: number;
  /** crossing lines' spacing (cm, across u at v = 0.5); default = gap */
  crossGap?: number;
  dots?: number;
  samples?: number;
  wobble?: number;
  seed?: number;
  occlude?: boolean;
  outline?: number;
}

export class Etch {
  readonly cv: HTMLCanvasElement;
  readonly c: CanvasRenderingContext2D;
  readonly S: Scale;
  constructor(readonly page: GdPage) {
    this.S = page.S;
    [this.cv, this.c] = mkCanvas(page.ink.width, page.ink.height);
    this.clear();
  }
  private clear() {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.fillStyle = RED;
    c.strokeStyle = RED;
  }
  p = (q: C2): P2 => [this.S.x(q[0]), this.S.y(q[1])];
  path(pts: C2[], closed = true) {
    return G.pathCm(this.S, pts, closed);
  }
  /** black out (an occluder: nothing behind it shows) */
  occlude(pts: C2[] | Path2D) {
    const c = this.c;
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(Array.isArray(pts) ? this.path(pts) : pts);
    c.restore();
  }
  /** a region hatched with the book's tools (gd-print hatch options; box from the points) */
  region(pts: C2[], o: Omit<G.HatchOpts, 'box'>, f: { occlude?: boolean; outline?: number; light?: C2 } = {}) {
    if (f.occlude !== false) this.occlude(pts);
    const c = this.c;
    c.save();
    c.fillStyle = RED;
    G.hatch(c, this.S, this.path(pts), { ...o, box: bbox(pts), ink: RED });
    c.restore();
    if (f.outline) this.outline(pts, f.outline, { light: f.light });
  }
  /** lines that follow a form: iso-v lines of the patch P(u, v) (cm), spaced o.gap apart, swelling with tone */
  patch(poly: C2[] | null, P: (u: number, v: number) => C2, o: PatchOpts) {
    const c = this.c;
    if (poly && o.occlude !== false) this.occlude(poly);
    // the patch's extent across v and across u (cm), for the line counts
    const len = (f: (s: number) => C2) => {
      let L = 0, prev = f(0);
      for (let i = 1; i <= 24; i++) {
        const q = f(i / 24);
        L += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
        prev = q;
      }
      return L;
    };
    const lv = len((s) => P(0.5, s));
    const lu = len((s) => P(s, 0.5));
    const n = Math.max(2, Math.round(lv / o.gap));
    const nc = Math.max(2, Math.round(lu / (o.crossGap ?? o.gap)));
    c.save();
    c.fillStyle = RED;
    contour(c, (u, v) => this.p(P(u, v)), {
      n,
      nCross: nc,
      samples: o.samples ?? Math.max(24, Math.round(lu / 0.06)),
      w: this.S.s(o.gap * (o.maxW ?? 0.85)),
      tone: o.tone,
      floor: o.floor ?? 0.08,
      cross: o.cross,
      dots: o.dots,
      wobble: o.wobble ?? this.S.s(0.006),
      seed: o.seed,
      clip: poly ? this.path(poly) : undefined,
    });
    c.restore();
    if (poly && o.outline) this.outline(poly, o.outline);
  }
  burin(pts: C2[], w: number, o: G.BurinOpts = {}) {
    G.burin(this.c, this.S, densify(pts), w, { ...o, ink: RED });
  }
  outline(pts: C2[], w: number, o: { light?: C2; min?: number; closed?: boolean } = {}) {
    G.outline(this.c, this.S, pts, w, { ...o, ink: RED });
  }
  stipple(pts: C2[], o: { gap: number; r: number; tone: (x: number, y: number) => number; seed?: number; occlude?: boolean }) {
    if (o.occlude) this.occlude(pts);
    G.stipple(this.c, this.S, this.path(pts), { ...o, box: bbox(pts), ink: RED });
  }
  fill(pts: C2[] | Path2D) {
    const c = this.c;
    c.save();
    c.fillStyle = RED;
    c.fill(Array.isArray(pts) ? this.path(pts) : pts);
    c.restore();
  }
  type(text: string, box: { x: number; y: number; w: number; h: number }, o: G.TypeOpts) {
    return G.setType(this.c, this.S, text, box, { ...o, ink: RED });
  }
  /** any px drawing on the layer (fill/stroke in RED = ink, '#000' = paper) */
  raw(fn: (c: CanvasRenderingContext2D, S: Scale) => void) {
    const c = this.c;
    c.save();
    c.fillStyle = RED;
    c.strokeStyle = RED;
    fn(c, this.S);
    c.restore();
  }
  /** add the layer to the page's ink (black ink channel) and clear it */
  done() {
    const src = this.cv;
    this.page.draw((c) => {
      c.globalCompositeOperation = 'lighter';
      c.drawImage(src, 0, 0);
    });
    this.clear();
  }
}

/** tone for a face from its world normal (X right, Y up, Z toward the viewer) */
export const faceTone = (nx: number, ny: number, nz: number) => shade(nx, -ny, nz);
export { pathOf };
