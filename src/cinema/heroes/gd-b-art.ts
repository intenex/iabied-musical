import * as THREE from 'three';
import { loadFonts } from '../../motion/fonts.ts';
import { hash } from '../kit/anim.ts';

/**
 * Builder B's canvas helpers for No. 15 "Lead Into Gold" (the crucible's printed parts and Death's woodcut).
 * Everything here draws INK (or a hand-colour WASH) into a 2D canvas the way the medium does it:
 *
 *   mkCanvas(w, h) → [canvas, ctx]              mkTexture(canvas, srgb?)
 *   fontsReady()                                await before drawing any text at setup (Fraunces roman + italic)
 *   burin(c, pts, w, o?)                        an engraved line: swells in the middle, tapers to points at both ends
 *   hatch(c, clip, o)                           parallel burin lines clipped to a Path2D; each line swells where
 *                                               tone(x, y) is dark (the engraver's way of shading)
 *   stipple(c, clip, o)                         dots for faces and hands, denser where tone is dark
 *   wash(c, path, color, o?)                    a transparent watercolour wash laid by hand: a little outside the
 *                                               line, pooling darker at its edge, granulated
 *   gouge(c, pts, w, o?)                        a woodcut line: bold, blunt-ended, its edge nicked by the knife
 *   arcText(c, text, cx, cy, r, a, arc, o)      spaced capitals along an arc, fitted so they never exceed `arc`
 *   h2(x, y), vnoise2(x, y)                     hash / value noise for canvas grain
 *
 * Owner: builder B (gd-b). Used by heroes/gd-crucible.ts and heroes/gd-death.ts.
 */

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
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
      ['400 40px "Fraunces"', '600 40px "Fraunces"', '700 40px "Fraunces"', '900 40px "Fraunces"', 'italic 400 40px "Fraunces"', 'italic 600 40px "Fraunces"'].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

export const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function vnoise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

type P = [number, number];

/**
 * An engraved line along pts (px): the burin enters fine, swells to `w` and leaves fine. o.taper (0..0.5) is how
 * much of each end tapers (default 0.3); o.min the end width as a fraction of w (default 0.08); o.swell(u) an
 * extra width profile (0..1 along the line) multiplied in, e.g. darker where the form turns from the light.
 */
export function burin(c: CanvasRenderingContext2D, pts: P[], w: number, o: { taper?: number; min?: number; swell?: (u: number) => number } = {}) {
  if (pts.length < 2) return;
  const taper = o.taper ?? 0.3, mn = o.min ?? 0.08;
  // cumulative length
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1] || 1;
  const left: P[] = [], right: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const u = L[i] / tot;
    const e = Math.min(u, 1 - u);
    let k = taper > 0 ? Math.min(1, e / taper) : 1;
    k = mn + (1 - mn) * Math.sin((k * Math.PI) / 2);
    const ww = (w * k * (o.swell ? o.swell(u) : 1)) / 2;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    left.push([pts[i][0] - dy * ww, pts[i][1] + dx * ww]);
    right.push([pts[i][0] + dy * ww, pts[i][1] - dx * ww]);
  }
  c.beginPath();
  c.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) c.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
  c.closePath();
  c.fill();
}

/** sample a curve into a polyline: f(u) for u in 0..1 */
export function curvePts(f: (u: number) => P, n = 48): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) out.push(f(i / n));
  return out;
}

export interface HatchOpts {
  /** angle of the lines (rad, canvas space) */
  angle: number;
  /** spacing between lines (px) */
  gap: number;
  /** the widest line (px), reached where tone = 1 */
  w: number;
  /** darkness 0..1 at a point (px); lines vanish (paper) below `floor` */
  tone: (x: number, y: number) => number;
  floor?: number;
  /** waviness (px) so the hatching reads as hand-cut, and its wavelength (px) */
  wave?: number;
  waveLen?: number;
  seed?: number;
  /** curve the lines: an offset (px) perpendicular to the line as a function of the position along it (px) */
  bend?: (s: number, line: number) => number;
}

/** parallel engraved lines inside `clip`, each line's width following the tone so the hatching models form */
export function hatch(c: CanvasRenderingContext2D, clip: Path2D, o: HatchOpts) {
  const W = c.canvas.width, H = c.canvas.height;
  const R = Math.hypot(W, H);
  const ca = Math.cos(o.angle), sa = Math.sin(o.angle);
  const floor = o.floor ?? 0.04;
  const step = Math.max(1.5, o.gap * 0.35);
  const seed = o.seed ?? 0;
  c.save();
  c.clip(clip);
  for (let k = -R; k <= R; k += o.gap) {
    const li = Math.round(k / o.gap);
    // walk along the line, drawing a quad strip whose half-width follows tone
    let run: { x: number; y: number; w: number; nx: number; ny: number }[] = [];
    const flush = () => {
      if (run.length > 1) {
        c.beginPath();
        for (let i = 0; i < run.length; i++) {
          const p = run[i];
          if (i === 0) c.moveTo(p.x + p.nx * p.w, p.y + p.ny * p.w);
          else c.lineTo(p.x + p.nx * p.w, p.y + p.ny * p.w);
        }
        for (let i = run.length - 1; i >= 0; i--) {
          const p = run[i];
          c.lineTo(p.x - p.nx * p.w, p.y - p.ny * p.w);
        }
        c.closePath();
        c.fill();
      }
      run = [];
    };
    for (let s = -R; s <= R; s += step) {
      const wv = (o.wave ?? 0) * Math.sin((s / (o.waveLen ?? 90)) * 6.283 + hash(li * 1.7 + seed) * 6.283);
      const off = k + wv + (o.bend ? o.bend(s, li) : 0);
      const x = W / 2 + ca * s - sa * off;
      const y = H / 2 + sa * s + ca * off;
      if (x < -o.gap || y < -o.gap || x > W + o.gap || y > H + o.gap) {
        flush();
        continue;
      }
      const tn = o.tone(x, y);
      if (tn <= floor) {
        flush();
        continue;
      }
      const ww = Math.max(0.35, (o.w * Math.min(1, tn)) / 2);
      run.push({ x, y, w: ww, nx: -sa, ny: ca });
    }
    flush();
  }
  c.restore();
}

/** stipple dots inside clip: density and size follow tone (faces, hands, soft forms) */
export function stipple(c: CanvasRenderingContext2D, clip: Path2D, o: { gap: number; r: number; tone: (x: number, y: number) => number; seed?: number; box?: [number, number, number, number] }) {
  const [x0, y0, x1, y1] = o.box ?? [0, 0, c.canvas.width, c.canvas.height];
  const seed = o.seed ?? 0;
  c.save();
  c.clip(clip);
  for (let y = y0; y < y1; y += o.gap) {
    for (let x = x0; x < x1; x += o.gap) {
      const jx = x + (h2(x * 0.37 + seed, y * 0.11) - 0.5) * o.gap;
      const jy = y + (h2(x * 0.13, y * 0.41 + seed) - 0.5) * o.gap;
      const tn = o.tone(jx, jy);
      if (h2(jx * 0.7, jy * 0.3 + seed) > tn * 1.15) continue;
      c.beginPath();
      c.arc(jx, jy, o.r * (0.55 + 0.6 * tn), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}

/**
 * A hand-laid watercolour wash over `path` (drawn on its own canvas so it can be multiplied over the paper):
 * the body is thin and granulated, the edge pools darker, and the whole wash strays a little past the line
 * (o.stray px, in a random direction per wash) the way a colourist's brush did.
 */
export function wash(c: CanvasRenderingContext2D, path: Path2D, color: string, o: { alpha?: number; stray?: number; pool?: number; seed?: number; grain?: number } = {}) {
  const a = o.alpha ?? 0.55;
  const stray = o.stray ?? 3;
  const seed = o.seed ?? 1;
  const dx = (hash(seed * 3.1) - 0.5) * 2 * stray, dy = (hash(seed * 5.7) - 0.5) * 2 * stray;
  c.save();
  c.translate(dx, dy);
  // the body
  c.globalAlpha = a * 0.78;
  c.fillStyle = color;
  c.fill(path);
  // the pooled edge: a soft dark rim just inside the edge
  c.globalAlpha = a * (o.pool ?? 0.55);
  c.strokeStyle = color;
  c.lineWidth = Math.max(1.5, stray * 0.9);
  c.shadowColor = color;
  c.shadowBlur = Math.max(2, stray * 1.5);
  c.save();
  c.clip(path);
  c.stroke(path);
  c.restore();
  c.restore();
  // granulation: knock a little colour out of the body in a noise pattern
  const g = o.grain ?? 0.18;
  if (g > 0) {
    c.save();
    c.translate(dx, dy);
    c.clip(path);
    c.globalCompositeOperation = 'destination-out';
    const W = c.canvas.width, H = c.canvas.height;
    const s = Math.max(3, Math.round(Math.min(W, H) / 220));
    for (let y = 0; y < H; y += s)
      for (let x = 0; x < W; x += s) {
        const n = vnoise2(x / 23 + seed, y / 23) * 0.6 + vnoise2(x / 5.3, y / 5.3 + seed) * 0.4;
        if (n < 0.45) continue;
        c.globalAlpha = (n - 0.45) * g * 2;
        c.fillRect(x, y, s, s);
      }
    c.restore();
  }
}

/** a woodcut line: bold, blunt, its edges nicked where the knife wandered (Death's medium) */
export function gouge(c: CanvasRenderingContext2D, pts: P[], w: number, o: { seed?: number; rough?: number; taper?: number } = {}) {
  const seed = o.seed ?? 0;
  const rough = o.rough ?? 0.18;
  burin(c, pts, w, {
    taper: o.taper ?? 0.12,
    min: 0.35,
    swell: (u) => 1 + rough * (vnoise2(u * 9 + seed * 3.3, seed) - 0.5) * 2,
  });
}

/**
 * Spaced roman capitals along an arc centred at angle a (rad, canvas space: 0 = right, −π/2 = up), reading
 * clockwise, fitted so the word never spans more than `arc` radians: the size shrinks from o.max until it fits.
 * Returns the size used (px). o.inner: letters' feet toward the centre (true, the default, for the top of a dial).
 */
export function arcText(c: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, a: number, arc: number, o: { max: number; min?: number; weight?: number; italic?: boolean; tracking?: number; family?: string; inner?: boolean }) {
  const fam = o.family ?? 'Fraunces';
  const tr = o.tracking ?? 0.12;
  let size = o.max;
  const font = (s: number) => `${o.italic ? 'italic ' : ''}${o.weight ?? 600} ${s}px "${fam}"`;
  const widthAt = (s: number) => {
    c.font = font(s);
    let w = 0;
    for (const ch of text) w += c.measureText(ch).width + tr * s;
    return w - tr * s;
  };
  while (size > (o.min ?? 4) && widthAt(size) / r > arc) size *= 0.96;
  c.font = font(size);
  const total = widthAt(size) / r;
  const inner = o.inner ?? true;
  let ang = inner ? a - total / 2 : a + total / 2;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  for (const ch of text) {
    const cw = (c.measureText(ch).width + tr * size) / r;
    const mid = inner ? ang + (c.measureText(ch).width / r) / 2 : ang - (c.measureText(ch).width / r) / 2;
    c.save();
    c.translate(cx + Math.cos(mid) * r, cy + Math.sin(mid) * r);
    c.rotate(inner ? mid + Math.PI / 2 : mid - Math.PI / 2);
    c.fillText(ch, 0, inner ? 0 : size * 0.72);
    c.restore();
    ang += inner ? cw : -cw;
  }
  return size;
}

/**
 * Trace the outer outline of the filled region in a mask canvas (any pixel with alpha > 127) into a closed
 * polygon in canvas px, smoothed (Chaikin) and thinned to about `step` px between points. Used to cut a paper
 * figure out along its drawing plus a margin: draw the figure's strokes fattened into a mask, trace, cut.
 */
export function traceOutline(mask: HTMLCanvasElement, step = 3): [number, number][] {
  const W = mask.width, H = mask.height;
  const d = mask.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 127;
  // start: the first filled pixel scanning rows top-down
  let sx = -1, sy = -1;
  outer: for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (on(x, y)) {
        sx = x;
        sy = y;
        break outer;
      }
  if (sx < 0) return [];
  // Moore-neighbour tracing (clockwise)
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts: [number, number][] = [[sx, sy]];
  let cx = sx, cy = sy, back = 4; // we came from the left (west)
  for (let guard = 0; guard < W * H * 2; guard++) {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const di = (back + 1 + k) % 8;
      const nx = cx + dirs[di][0], ny = cy + dirs[di][1];
      if (on(nx, ny)) {
        back = (di + 4) % 8;
        cx = nx;
        cy = ny;
        found = true;
        break;
      }
    }
    if (!found) break;
    if (cx === sx && cy === sy) break;
    pts.push([cx, cy]);
  }
  // thin to ~step px, then two rounds of Chaikin smoothing
  const thin: [number, number][] = [];
  let acc = step;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc >= step) {
      thin.push(pts[i]);
      acc = 0;
    }
  }
  let poly = thin;
  for (let r = 0; r < 2; r++) {
    const nx: [number, number][] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      nx.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    poly = nx;
  }
  return poly;
}
