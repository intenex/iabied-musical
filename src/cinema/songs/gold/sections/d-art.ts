import * as THREE from 'three';
import { loadFonts } from '../../../../motion/fonts.ts';
import { fitText, drawFitted, type FitOptions, type FitBox } from '../../../kit/fit.ts';

/**
 * Builder D's engraving toolkit (alch + rocket): everything here draws INK (white = ink coverage, read as the
 * alpha of the print) or a hand-colour WASH (its own canvas, multiplied over the paper) into a 2D canvas the way a
 * copperplate engraver and a colourist did it, so the plates print onto the book's paper as one impression.
 *
 *   mkCanvas(w, h) → [canvas, ctx]          mkTexture(canvas, srgb?)          fontsReady()
 *   burin(c, pts, w, o?)                    one engraved line: enters fine, swells to w, leaves fine (o.swell(u) profile)
 *   contour(c, P, o)                        lines that FOLLOW FORM: iso-v lines of a patch P(u, v) → px, each swelling where
 *                                           tone(u, v) is dark and tapering to nothing in the light; a crossing family
 *                                           (iso-u) only in the shadows, and dot-and-lozenge in the deepest
 *   hatch(c, clip, o)                       straight parallel hatching clipped to a Path2D (skies, walls, floors), each
 *                                           line swelling with tone(x, y)
 *   stipple(c, clip, o)                     dots for faces and hands, denser where tone is dark
 *   keyline(c, pts, w, o?)                  a closed outline whose weight swells on the side turned from the light
 *   wash(c, path, color, o?)                a transparent watercolour wash: strays past the line, pools at its edge, granulates
 *   txt(c, text, box, o)                    type laid out with kit/fit.ts (never a fixed size)
 *   shade(nx, ny, nz?)                      the engraver's light (upper left): a normal → tone 0 (lit) … 1 (dark)
 *   h2, vnoise2, fbm2                       hash and value noise for canvas grain
 * Coordinates are canvas px; P(u, v) patches map 0..1 × 0..1 to px.
 */

export type P2 = [number, number];

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: false })!];
}

export function mkTexture(cv: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
export function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['400 40px "Fraunces"', '500 40px "Fraunces"', '600 40px "Fraunces"', '700 40px "Fraunces"', '900 40px "Fraunces"', 'italic 400 40px "Fraunces"', 'italic 500 40px "Fraunces"', 'italic 600 40px "Fraunces"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return fontsP;
}

export const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const h1 = (x: number) => h2(x, 0.37);
export function vnoise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export const fbm2 = (x: number, y: number) => vnoise2(x, y) * 0.55 + vnoise2(x * 2.1 + 5.3, y * 2.1) * 0.3 + vnoise2(x * 4.3, y * 4.3 + 1.7) * 0.15;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** the engraver's light: from the upper left, a little toward the viewer (canvas y points down) */
const L = (() => {
  const v = [-0.55, -0.6, 0.58];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l) as [number, number, number];
})();
/** a normal (canvas axes: x right, y DOWN, z toward the viewer) → tone 0 (lit) … 1 (deep shadow) */
export function shade(nx: number, ny: number, nz = 0) {
  const l = Math.hypot(nx, ny, nz) || 1;
  const d = (nx * L[0] + ny * L[1] + nz * L[2]) / l;
  return clamp01(0.62 - 0.72 * d);
}

/** a polyline sampled from f(u), u in 0..1 */
export function curve(f: (u: number) => P2, n = 48): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) out.push(f(i / n));
  return out;
}

/** fill a ribbon along pts whose half-width at each point is hw[i] */
function ribbon(c: CanvasRenderingContext2D, pts: P2[], hw: number[]) {
  const n = pts.length;
  if (n < 2) return;
  const left: P2[] = [], right: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    left.push([pts[i][0] - dy * hw[i], pts[i][1] + dx * hw[i]]);
    right.push([pts[i][0] + dy * hw[i], pts[i][1] - dx * hw[i]]);
  }
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) c.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  c.fill();
}

/**
 * An engraved line along pts (px): the burin enters fine, swells to `w` and leaves fine. o.taper (0..0.5) is how
 * much of each end tapers (default 0.25); o.min the end width as a fraction of w; o.swell(u) an extra profile.
 */
export function burin(c: CanvasRenderingContext2D, pts: P2[], w: number, o: { taper?: number; min?: number; swell?: (u: number) => number } = {}) {
  if (pts.length < 2) return;
  const taper = o.taper ?? 0.25, mn = o.min ?? 0.06;
  const Ls: number[] = [0];
  for (let i = 1; i < pts.length; i++) Ls.push(Ls[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = Ls[Ls.length - 1] || 1;
  const hw = pts.map((_, i) => {
    const u = Ls[i] / tot;
    const e = Math.min(u, 1 - u);
    let k = taper > 0 ? Math.min(1, e / taper) : 1;
    k = mn + (1 - mn) * Math.sin((k * Math.PI) / 2);
    return Math.max(0.3, (w * k * (o.swell ? o.swell(u) : 1)) / 2);
  });
  ribbon(c, pts, hw);
}

export interface ContourOpts {
  /** how many lines across v (the primary family runs along u) */
  n: number;
  /** samples along each line */
  samples?: number;
  /** widest line (px), reached where tone = 1 */
  w: number;
  /** darkness 0..1 at (u, v) */
  tone: (u: number, v: number) => number;
  /** below this the line vanishes into the light (tapering to a point) */
  floor?: number;
  /** a crossing family (iso-u lines) where tone exceeds `cross`; `nCross` lines across u */
  cross?: number;
  nCross?: number;
  /** dots in the gaps where tone exceeds `dots` */
  dots?: number;
  /** a small hand wobble (px) */
  wobble?: number;
  seed?: number;
  /** clip to this path first */
  clip?: Path2D;
  /** u and v sub-ranges to draw (default 0..1) */
  u0?: number;
  u1?: number;
  v0?: number;
  v1?: number;
}

/** engraved lines that follow a form: iso-v lines of the patch P(u, v), swelling with tone (see the file header) */
export function contour(c: CanvasRenderingContext2D, P: (u: number, v: number) => P2, o: ContourOpts) {
  const floor = o.floor ?? 0.12;
  const S = o.samples ?? 64;
  const seed = o.seed ?? 0;
  const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, v0 = o.v0 ?? 0, v1 = o.v1 ?? 1;
  const wob = o.wobble ?? 0.35;
  c.save();
  if (o.clip) c.clip(o.clip);
  const fam = (n: number, along: 'u' | 'v', start: number, wScale: number) => {
    for (let j = 0; j < n; j++) {
      const q = (j + 0.5) / n;
      let run: P2[] = [];
      let hw: number[] = [];
      const flush = () => {
        if (run.length > 1) ribbon(c, run, hw);
        run = [];
        hw = [];
      };
      for (let i = 0; i <= S; i++) {
        const p = i / S;
        const u = along === 'u' ? u0 + (u1 - u0) * p : u0 + (u1 - u0) * q;
        const v = along === 'u' ? v0 + (v1 - v0) * q : v0 + (v1 - v0) * p;
        const tn = o.tone(u, v);
        const k = smooth(start, Math.min(1, start + (1 - start) * 0.85), tn);
        if (k <= 0.02) {
          flush();
          continue;
        }
        const pt = P(u, v);
        const jw = wob * (vnoise2(p * 7 + seed, j * 1.3 + (along === 'u' ? 0 : 50)) - 0.5) * 2;
        run.push([pt[0] + jw * 0.5, pt[1] + jw]);
        hw.push(Math.max(0.28, (o.w * wScale * Math.pow(k, 0.8)) / 2));
      }
      flush();
    }
  };
  fam(o.n, 'u', floor, 1);
  if (o.cross !== undefined) fam(o.nCross ?? o.n, 'v', o.cross, 0.8);
  if (o.dots !== undefined) {
    const nc = o.nCross ?? o.n;
    for (let j = 0; j < o.n; j++)
      for (let i = 0; i < nc; i++) {
        const u = u0 + (u1 - u0) * ((i + 1) / nc);
        const v = v0 + (v1 - v0) * ((j + 1) / o.n);
        const tn = o.tone(u, v);
        if (tn < o.dots) continue;
        const pt = P(u, v);
        c.beginPath();
        c.arc(pt[0], pt[1], o.w * 0.35 * smooth(o.dots, 1, tn), 0, Math.PI * 2);
        c.fill();
      }
  }
  c.restore();
}

export interface HatchOpts {
  angle: number;
  gap: number;
  w: number;
  tone: (x: number, y: number) => number;
  floor?: number;
  wave?: number;
  waveLen?: number;
  seed?: number;
  /** curve the lines: an offset (px) perpendicular to the line as a function of the position along it */
  bend?: (s: number, line: number) => number;
  /** only within this rectangle (px) — speeds up small regions */
  box?: [number, number, number, number];
}

/** straight parallel engraved lines inside `clip`, each line's width following tone */
export function hatch(c: CanvasRenderingContext2D, clip: Path2D | null, o: HatchOpts) {
  const [bx0, by0, bx1, by1] = o.box ?? [0, 0, c.canvas.width, c.canvas.height];
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const R = Math.hypot(bx1 - bx0, by1 - by0) / 2 + o.gap;
  const ca = Math.cos(o.angle), sa = Math.sin(o.angle);
  const floor = o.floor ?? 0.06;
  const step = Math.max(1.2, o.gap * 0.4);
  const seed = o.seed ?? 0;
  c.save();
  if (clip) c.clip(clip);
  for (let k = -R; k <= R; k += o.gap) {
    const li = Math.round(k / o.gap);
    let run: P2[] = [];
    let hw: number[] = [];
    const flush = () => {
      if (run.length > 1) ribbon(c, run, hw);
      run = [];
      hw = [];
    };
    for (let s = -R; s <= R; s += step) {
      const wv = (o.wave ?? 0) * Math.sin((s / (o.waveLen ?? 90)) * 6.283 + h1(li * 1.7 + seed) * 6.283);
      const off = k + wv + (o.bend ? o.bend(s, li) : 0);
      const x = cx + ca * s - sa * off;
      const y = cy + sa * s + ca * off;
      if (x < bx0 - o.gap || y < by0 - o.gap || x > bx1 + o.gap || y > by1 + o.gap) {
        flush();
        continue;
      }
      const tn = o.tone(x, y);
      const kk = smooth(floor, Math.min(1, floor + 0.85 * (1 - floor)), tn);
      if (kk <= 0.02) {
        flush();
        continue;
      }
      run.push([x, y]);
      hw.push(Math.max(0.28, (o.w * Math.pow(kk, 0.8)) / 2));
    }
    flush();
  }
  c.restore();
}

/** stipple dots inside clip: density and size follow tone (faces, hands, soft forms) */
export function stipple(c: CanvasRenderingContext2D, clip: Path2D | null, o: { gap: number; r: number; tone: (x: number, y: number) => number; seed?: number; box: [number, number, number, number] }) {
  const [x0, y0, x1, y1] = o.box;
  const seed = o.seed ?? 0;
  c.save();
  if (clip) c.clip(clip);
  for (let y = y0; y < y1; y += o.gap) {
    for (let x = x0; x < x1; x += o.gap) {
      const jx = x + (h2(x * 0.37 + seed, y * 0.11) - 0.5) * o.gap;
      const jy = y + (h2(x * 0.13, y * 0.41 + seed) - 0.5) * o.gap;
      const tn = o.tone(jx, jy);
      if (h2(jx * 0.7, jy * 0.3 + seed) > tn * 1.1) continue;
      c.beginPath();
      c.arc(jx, jy, o.r * (0.5 + 0.7 * tn), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/**
 * A closed (or open) outline whose weight swells on the side turned from the engraver's light (lower right) and
 * thins on the lit side (upper left), the way an engraver cut a keyline.
 */
export function keyline(c: CanvasRenderingContext2D, pts: P2[], w: number, o: { closed?: boolean; lit?: number } = {}) {
  const closed = o.closed ?? true;
  const lit = o.lit ?? 0.55;
  const ps = closed ? [...pts, pts[0], pts[1]] : pts;
  const n = ps.length;
  const hw: number[] = [];
  // orientation (to know which way is "out")
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sgn = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = ps[Math.max(0, i - 1)], b = ps[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    // outward normal (canvas y down)
    const nx = (sgn * dy) / l, ny = (-sgn * dx) / l;
    const face = nx * 0.7071 + ny * 0.7071; // +1 toward lower right (shadow side)
    hw.push(Math.max(0.35, (w * (1 - lit * 0.5 + lit * 0.5 * face)) / 2));
  }
  ribbon(c, ps, hw);
}

/** a path from points */
export function pathOf(pts: P2[], closed = true) {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  if (closed) p.closePath();
  return p;
}

/** an ellipse as points */
export function ellipsePts(cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = Math.PI * 2, n = 72): P2[] {
  return curve((u) => [cx + Math.cos(a0 + (a1 - a0) * u) * rx, cy + Math.sin(a0 + (a1 - a0) * u) * ry], n);
}

/**
 * A hand-laid watercolour wash over `path` (on the WASH canvas): the body thin and granulated, the edge pooling
 * darker, and the whole wash strayed a little past the line (o.stray px, a random direction per wash).
 */
export function wash(c: CanvasRenderingContext2D, path: Path2D, color: string, o: { alpha?: number; stray?: number; pool?: number; seed?: number; grain?: number; box?: [number, number, number, number] } = {}) {
  const a = o.alpha ?? 0.55;
  const stray = o.stray ?? 3;
  const seed = o.seed ?? 1;
  const dx = (h1(seed * 3.1) - 0.5) * 2 * stray, dy = (h1(seed * 5.7) - 0.5) * 2 * stray;
  c.save();
  c.translate(dx, dy);
  c.globalAlpha = a * 0.72;
  c.fillStyle = color;
  c.fill(path);
  c.globalAlpha = a * (o.pool ?? 0.6);
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.5, stray * 0.9);
  c.save();
  c.clip(path);
  c.shadowColor = color;
  c.shadowBlur = Math.max(2, stray * 1.4);
  c.stroke(path);
  c.restore();
  c.restore();
  const g = o.grain ?? 0.2;
  if (g > 0) {
    const [x0, y0, x1, y1] = o.box ?? [0, 0, c.canvas.width, c.canvas.height];
    c.save();
    c.translate(dx, dy);
    c.clip(path);
    c.globalCompositeOperation = 'destination-out';
    const s = Math.max(3, Math.round(Math.min(c.canvas.width, c.canvas.height) / 300));
    for (let y = y0 - stray; y < y1 + stray; y += s)
      for (let x = x0 - stray; x < x1 + stray; x += s) {
        const n = vnoise2(x / 19 + seed, y / 19) * 0.6 + vnoise2(x / 4.7, y / 4.7 + seed) * 0.4;
        if (n < 0.5) continue;
        c.globalAlpha = (n - 0.5) * g * 2.2;
        c.fillRect(x, y, s, s);
      }
    c.restore();
  }
}

/** type laid into a box with kit/fit.ts, in the current fillStyle */
export function txt(c: CanvasRenderingContext2D, text: string, box: FitBox, o: Partial<FitOptions> & { id: string; maxSize: number }) {
  const r = fitText(c, text, box, { family: 'Fraunces', weight: 500, minSize: 6, ...o });
  drawFitted(c, r);
  return r;
}

/** a manicule (☞, the printer's pointing hand) drawn in ink, pointing right, fitting a box of height h at (x, y) top-left */
export function manicule(c: CanvasRenderingContext2D, x: number, y: number, h: number) {
  // drawn as a small engraved hand: a cuff, the back of the hand, the pointing finger, curled fingers below
  const s = h / 10;
  c.save();
  c.translate(x, y);
  const lw = Math.max(0.8, s * 0.55);
  const P = (pts: P2[]) => pts.map(([a, b]) => [a * s, b * s] as P2);
  // cuff
  c.fillRect(0, 2.2 * s, 1.6 * s, 5.6 * s);
  // hand outline
  const outline = P([
    [1.6, 2.4], [4.2, 1.9], [6.4, 2.6], [13.6, 2.6], [14.4, 3.2], [13.6, 3.9], [7.2, 4.0], [7.4, 4.6], [7.0, 5.2], [7.6, 5.6], [7.2, 6.3], [7.6, 6.7], [7.0, 7.4], [6.2, 7.8], [3.6, 7.9], [1.6, 7.6],
  ]);
  keyline(c, outline, lw * 1.2, { lit: 0.6 });
  // knuckle creases (curled fingers)
  for (const yy of [4.6, 5.6, 6.6]) burin(c, P([[4.2, yy], [5.6, yy - 0.15], [6.9, yy]]), lw, { taper: 0.4 });
  // nail
  burin(c, P([[12.6, 2.9], [13.3, 3.25], [12.6, 3.6]]), lw * 0.8, { taper: 0.4 });
  // shading on the back of the hand
  for (let i = 0; i < 4; i++) burin(c, P([[2.2 + i * 0.5, 6.4], [3.4 + i * 0.6, 7.3]]), lw * 0.7, { taper: 0.4 });
  c.restore();
  return 14.6 * s;
}

/** the frame's ink colour (white = full ink coverage in an ink canvas) */
export const INK = '#ffffff';
