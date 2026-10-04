import * as THREE from 'three';
import { fitText } from '../../../kit/fit.ts';
import { h2, vnoise2, mkCanvas, mkTexture } from '../../../heroes/ft-page.ts';
import { FT } from '../palette.ts';

/**
 * THE MISSION PATCHES (builder C, v2): embroidered, as a real patch is made.
 * Each patch is a stitch program run on a canvas: a twill ground (diagonal
 * ribs), satin-stitch areas (long parallel threads edge to edge, each with a
 * round cross-section), tatami fills (rows of short staggered stitches),
 * running-stitch outlines, satin letters stitched radially round the text
 * band, and in 3D a merrowed edge (an overlocked roll of thread wrapping the
 * rim). Three maps come out of the program: colour, height (the bump) and the
 * thread direction (an anisotropy map, so satin shimmers along its stitches
 * under the lamp as the card flips). Generic designs only: no agency insignia
 * (brief › Don'ts).
 *
 *   const art = patchArt(DESIGNS.observer(SHARED.probes.observer), 'try/v2/patch/observer');
 *   const patch = buildPatch(art, { r: 3.0, envMap: cin.envMap });   // cm; faces +z, base at z = 0
 *
 * Deterministic (hash noise, never Math.random). Words come from the caller (copy.ts SHARED.probes).
 */

/** canvas size of a patch's maps (px) and the patch radius they cover (cm) */
const N = 1024;
export const PATCH_R = 3.0;
const K = N / 2 / PATCH_R; // px per cm
const C0 = N / 2;
/** thread pitch (px): ~0.35 mm */
const PITCH = 0.036 * K;

type Shape = (c: CanvasRenderingContext2D) => void;
type Stitch = 'satin' | 'radial' | 'tatami' | 'twill' | 'run';
export interface Region {
  /** fills the region's mask in white (canvas px; the patch centre is (512, 512)) */
  shape: Shape;
  color: string;
  stitch: Stitch;
  /** stitch direction (rad, canvas: 0 = +x, π/2 = down) for satin / tatami / twill */
  angle?: number;
  /** for 'run': the outline to stitch along (stroked), and its width */
  path?: Shape;
  width?: number;
  /** raise above the ground (0..1), default by stitch */
  lift?: number;
}
export interface PatchArt {
  albedo: HTMLCanvasElement;
  height: HTMLCanvasElement;
  aniso: HTMLCanvasElement;
  edge: string;
  edgeAlt?: string;
}

// ---------------------------------------------------------------- colours
const hexRGB = (hex: string) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const shade = (hex: string, k: number) => {
  const [r, g, b] = hexRGB(hex);
  const f = (x: number) => Math.max(0, Math.min(255, Math.round(k >= 1 ? x + (255 - x) * (k - 1) : x * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

// ---------------------------------------------------------------- the stitch program
interface Layers {
  a: CanvasRenderingContext2D;
  h: CanvasRenderingContext2D;
  d: CanvasRenderingContext2D;
}
function layers(): Layers {
  return { a: mkCanvas(N, N)[1], h: mkCanvas(N, N)[1], d: mkCanvas(N, N)[1] };
}
function clearLayers(L: Layers) {
  for (const c of [L.a, L.h, L.d]) {
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, N, N);
  }
}
/** anisotropy colour for a stitch direction (canvas angle; texture v runs up, so y flips) and strength */
const dirCol = (ang: number, s: number) => `rgb(${Math.round((Math.cos(ang) * 0.5 + 0.5) * 255)},${Math.round((-Math.sin(ang) * 0.5 + 0.5) * 255)},${Math.round(s * 255)})`;

/** one thread: a round cross-section (dark flanks, a lit crown), colour jittered per stitch */
function thread(L: Layers, x0: number, y0: number, x1: number, y1: number, col: string, w: number, seed: number, lift: number, ang: number, aniso: number) {
  const j = 0.9 + 0.2 * h2(seed, 3.1);
  L.a.lineCap = L.h.lineCap = L.d.lineCap = 'round';
  // flanks
  L.a.strokeStyle = shade(col, 0.62 * j);
  L.a.lineWidth = w * 1.18;
  L.a.beginPath();
  L.a.moveTo(x0, y0);
  L.a.lineTo(x1, y1);
  L.a.stroke();
  L.a.strokeStyle = shade(col, 0.95 * j);
  L.a.lineWidth = w * 0.78;
  L.a.stroke();
  L.a.strokeStyle = shade(col, 1.12 * j);
  L.a.lineWidth = w * 0.32;
  L.a.stroke();
  // height: valley → crown
  const g = (v: number) => `rgb(${v},${v},${v})`;
  const base = Math.round(70 + 120 * lift);
  L.h.strokeStyle = g(base - 40);
  L.h.lineWidth = w * 1.18;
  L.h.beginPath();
  L.h.moveTo(x0, y0);
  L.h.lineTo(x1, y1);
  L.h.stroke();
  L.h.strokeStyle = g(base + 10);
  L.h.lineWidth = w * 0.75;
  L.h.stroke();
  L.h.strokeStyle = g(Math.min(255, base + 45));
  L.h.lineWidth = w * 0.3;
  L.h.stroke();
  // direction
  L.d.strokeStyle = dirCol(ang, aniso);
  L.d.lineWidth = w * 1.18;
  L.d.beginPath();
  L.d.moveTo(x0, y0);
  L.d.lineTo(x1, y1);
  L.d.stroke();
}

function bbox(): [number, number, number, number] {
  return [0, 0, N, N];
}

/** parallel satin across the whole region at `ang` */
function satin(L: Layers, r: Region, seed: number) {
  const ang = r.angle ?? 0.6;
  const ux = Math.cos(ang), uy = Math.sin(ang); // along the stitch
  const vx = -uy, vy = ux; // across
  const D = N * 1.5;
  const lift = r.lift ?? 0.75;
  let k = 0;
  for (let s = -D / 2; s < D / 2; s += PITCH * (0.94 + 0.12 * h2(k, seed))) {
    const cx = C0 + vx * s, cy = C0 + vy * s;
    // a hair of wobble: real satin isn't ruler-straight
    const wob = (h2(k, seed + 1) - 0.5) * 0.04;
    const a2 = ang + wob;
    thread(L, cx - Math.cos(a2) * D, cy - Math.sin(a2) * D, cx + Math.cos(a2) * D, cy + Math.sin(a2) * D, r.color, PITCH * 1.05, k * 7 + seed, lift, a2, 0.95);
    k++;
  }
}

/** radial satin (round the text band): stitches point at the centre */
function radial(L: Layers, r: Region, seed: number, r0 = 1.9 * K, r1 = PATCH_R * K) {
  const lift = r.lift ?? 0.85;
  const rm = (r0 + r1) / 2;
  const n = Math.round((2 * Math.PI * rm) / (PITCH * 0.95));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (h2(i, seed) - 0.5) * 0.003;
    const c = Math.cos(a), s = Math.sin(a);
    thread(L, C0 + c * r0, C0 + s * r0, C0 + c * r1, C0 + s * r1, r.color, PITCH * 1.05, i + seed * 13, lift, a, 0.95);
  }
}

/** tatami fill: rows of ~3 mm stitches, staggered brickwise */
function tatami(L: Layers, r: Region, seed: number) {
  const ang = r.angle ?? 0.2;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const vx = -uy, vy = ux;
  const D = N * 1.5;
  const len = 0.3 * K;
  const lift = r.lift ?? 0.55;
  let row = 0;
  for (let s = -D / 2; s < D / 2; s += PITCH * 1.05, row++) {
    const off = ((row * 3) % 7) / 7;
    for (let q = -D / 2 + off * len; q < D / 2; q += len) {
      const cx = C0 + vx * s + ux * q, cy = C0 + vy * s + uy * q;
      const l = len * (0.86 + 0.08 * h2(row, q, seed));
      thread(L, cx, cy, cx + ux * l, cy + uy * l, r.color, PITCH * 1.0, row * 31 + Math.round(q) + seed, lift, ang, 0.6);
    }
  }
}

/** twill ground: diagonal ribs and woven texture */
function twill(L: Layers, r: Region, seed: number) {
  const a = L.a, h = L.h, d = L.d;
  a.fillStyle = r.color;
  a.fillRect(0, 0, N, N);
  h.fillStyle = 'rgb(60,60,60)';
  h.fillRect(0, 0, N, N);
  d.fillStyle = dirCol(-Math.PI / 4, 0.25);
  d.fillRect(0, 0, N, N);
  // ribs at 45°: a weave every ~0.5 mm, each rib a little different
  const pitch = 0.05 * K;
  a.lineCap = h.lineCap = 'butt';
  let k = 0;
  for (let s = -N; s < N * 2; s += pitch, k++) {
    const j = 0.86 + 0.22 * h2(k, seed);
    a.strokeStyle = shade(r.color, 0.8 * j);
    a.lineWidth = pitch * 0.45;
    a.beginPath();
    a.moveTo(s, 0);
    a.lineTo(s - N, N);
    a.stroke();
    a.strokeStyle = shade(r.color, 1.08 * j);
    a.lineWidth = pitch * 0.25;
    a.beginPath();
    a.moveTo(s + pitch * 0.4, 0);
    a.lineTo(s + pitch * 0.4 - N, N);
    a.stroke();
    h.strokeStyle = 'rgb(85,85,85)';
    h.lineWidth = pitch * 0.5;
    h.beginPath();
    h.moveTo(s + pitch * 0.3, 0);
    h.lineTo(s + pitch * 0.3 - N, N);
    h.stroke();
  }
  // the weave's crossing points and fibre fuzz
  const img = a.getImageData(0, 0, N, N);
  const D = img.data;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const n = 0.92 + 0.16 * vnoise2(x / 3, y / 3, seed) + 0.06 * (h2(x, y, seed) - 0.5);
      D[i] = Math.min(255, D[i] * n);
      D[i + 1] = Math.min(255, D[i + 1] * n);
      D[i + 2] = Math.min(255, D[i + 2] * n);
    }
  a.putImageData(img, 0, 0);
}

/** running stitch along a stroked path: dashes of ~2.4 mm */
function run(L: Layers, r: Region, seed: number) {
  const w = (r.width ?? 0.06) * K;
  for (const [c, kind] of [[L.a, 'a'], [L.h, 'h'], [L.d, 'd']] as const) {
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash([0.24 * K, 0.05 * K]);
    if (kind === 'a') {
      c.strokeStyle = shade(r.color, 0.65);
      c.lineWidth = w * 1.25;
      r.path!(c);
      c.stroke();
      c.strokeStyle = r.color;
      c.lineWidth = w * 0.8;
      r.path!(c);
      c.stroke();
      c.strokeStyle = shade(r.color, 1.15);
      c.lineWidth = w * 0.3;
      r.path!(c);
      c.stroke();
    } else if (kind === 'h') {
      c.strokeStyle = 'rgb(150,150,150)';
      c.lineWidth = w * 1.2;
      r.path!(c);
      c.stroke();
      c.strokeStyle = 'rgb(225,225,225)';
      c.lineWidth = w * 0.4;
      r.path!(c);
      c.stroke();
    } else {
      c.strokeStyle = dirCol(0, 0.4);
      c.lineWidth = w * 1.2;
      r.path!(c);
      c.stroke();
    }
    c.restore();
  }
  void seed;
}

/** run the program: every region stitched in order, later over earlier */
export function patchArt(regions: Region[], o: { edge: string; edgeAlt?: string; seed?: number }): PatchArt {
  const [, A] = mkCanvas(N, N);
  const [, H] = mkCanvas(N, N);
  const [, D] = mkCanvas(N, N);
  A.fillStyle = '#222';
  A.fillRect(0, 0, N, N);
  H.fillStyle = 'rgb(40,40,40)';
  H.fillRect(0, 0, N, N);
  D.fillStyle = dirCol(0, 0);
  D.fillRect(0, 0, N, N);
  const L = layers();
  const [, M] = mkCanvas(N, N);
  const seed0 = o.seed ?? 1;
  regions.forEach((r, i) => {
    clearLayers(L);
    const seed = seed0 * 17 + i * 5;
    if (r.stitch === 'twill') twill(L, r, seed);
    else if (r.stitch === 'satin') satin(L, r, seed);
    else if (r.stitch === 'radial') radial(L, r, seed);
    else if (r.stitch === 'tatami') tatami(L, r, seed);
    else if (r.stitch === 'run') run(L, r, seed);
    if (r.stitch !== 'run') {
      // the region's mask (every fill and stroke of its shape, unioned), then keep the stitches inside it
      M.globalCompositeOperation = 'source-over';
      M.clearRect(0, 0, N, N);
      M.fillStyle = '#fff';
      M.strokeStyle = '#fff';
      r.shape(M);
      for (const c of [L.a, L.h, L.d]) {
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(M.canvas, 0, 0);
        c.globalCompositeOperation = 'source-over';
      }
    }
    // a raised region casts a soft step: darken the ground just outside it (height only)
    if (r.stitch !== 'twill') {
      H.save();
      H.filter = 'blur(3px)';
      H.globalAlpha = 0.35;
      H.globalCompositeOperation = 'multiply';
      H.drawImage(L.h.canvas, 2, 2);
      H.restore();
    }
    A.drawImage(L.a.canvas, 0, 0);
    H.drawImage(L.h.canvas, 0, 0);
    D.drawImage(L.d.canvas, 0, 0);
  });
  void bbox;
  return { albedo: A.canvas, height: H.canvas, aniso: D.canvas, edge: o.edge, edgeAlt: o.edgeAlt };
}

// ---------------------------------------------------------------- design helpers (cm → px about the centre)
const P = (x: number, y: number) => [C0 + x * K, C0 - y * K] as const;
export const disc = (r: number, x = 0, y = 0): Shape => (c) => {
  const [px, py] = P(x, y);
  c.beginPath();
  c.arc(px, py, r * K, 0, Math.PI * 2);
  c.fill();
};
export const ring = (r0: number, r1: number): Shape => (c) => {
  c.beginPath();
  c.arc(C0, C0, r1 * K, 0, Math.PI * 2);
  c.arc(C0, C0, r0 * K, 0, Math.PI * 2, true);
  c.fill('evenodd');
};
const poly = (pts: [number, number][]): Shape => (c) => {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(...P(x, y)) : c.moveTo(...P(x, y))));
  c.closePath();
  c.fill();
};
const rect = (x: number, y: number, w: number, h: number, rot = 0): Shape => (c) => {
  const [px, py] = P(x, y);
  c.save();
  c.translate(px, py);
  c.rotate(-rot);
  c.fillRect((-w / 2) * K, (-h / 2) * K, w * K, h * K);
  c.restore();
};
const ellipseStroke = (rx: number, ry: number, rot: number, w: number): Shape => (c) => {
  c.save();
  c.lineWidth = w * K;
  c.beginPath();
  c.ellipse(C0, C0, rx * K, ry * K, -rot, 0, Math.PI * 2);
  c.stroke();
  c.restore();
};
const ellipsePath = (rx: number, ry: number, rot: number, x = 0, y = 0): Shape => (c) => {
  const [px, py] = P(x, y);
  c.beginPath();
  c.ellipse(px, py, rx * K, ry * K, -rot, 0, Math.PI * 2);
};
const star = (x: number, y: number, r: number): Shape => (c) => {
  const [px, py] = P(x, y);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = (i % 2 ? r * 0.42 : r) * K;
    const xx = px + Math.cos(a) * rr, yy = py + Math.sin(a) * rr;
    i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
  }
  c.closePath();
  c.fill();
};
const many = (...s: Shape[]): Shape => (c) => s.forEach((f) => f(c));
const clipTo = (shape: Shape, clip: Shape): Shape => (c) => {
  // draw `shape` only inside `clip` (both as fills)
  const [cv, k] = mkCanvas(N, N);
  k.fillStyle = '#fff';
  clip(k);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = '#fff';
  k.fillRect(0, 0, N, N);
  const [cv2, k2] = mkCanvas(N, N);
  k2.fillStyle = '#fff';
  shape(k2);
  k2.globalCompositeOperation = 'destination-in';
  k2.drawImage(cv, 0, 0);
  c.drawImage(cv2, 0, 0);
};

/** letters round the band: text centred at the top (top = true) or bottom, each glyph upright to the arc */
function arcText(text: string, rMid: number, top: boolean, capH: number, id: string): Shape {
  return (c) => {
    const size = capH * K * 1.38;
    c.save();
    c.font = `800 ${size}px "Big Shoulders Display"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const track = size * 0.12;
    const widths = [...text].map((ch) => c.measureText(ch).width + track);
    let total = widths.reduce((a, b) => a + b, 0) - track;
    // keep it inside its half of the band: shrink if needed (and report through fit's registry once)
    const maxArc = Math.PI * 0.86 * rMid * K;
    let scale = 1;
    if (total > maxArc) {
      scale = maxArc / total;
      void fitText; // the band is a fixed arc: scale to it (fit.ts lays out boxes; this is an arc)
    }
    total *= scale;
    let s = -total / 2;
    [...text].forEach((ch, i) => {
      const w = widths[i] * scale;
      const mid = s + (w - track * scale) / 2;
      s += w;
      const a = mid / (rMid * K);
      const ang = top ? -Math.PI / 2 + a : Math.PI / 2 - a;
      const x = C0 + Math.cos(ang) * rMid * K, y = C0 + Math.sin(ang) * rMid * K;
      c.save();
      c.translate(x, y);
      c.rotate(top ? ang + Math.PI / 2 : ang - Math.PI / 2);
      c.scale(scale, 1);
      c.fillText(ch, 0, 0);
      c.restore();
    });
    c.restore();
    void id;
  };
}

// ---------------------------------------------------------------- the four designs (generic, no insignia)
interface ProbeWords {
  name: string;
  year: string;
}
const BAND = { r0: 2.18, r1: 2.86, mid: 2.53, cap: 0.38 };

function bandRegions(w: ProbeWords, band: string, letters: string, rule: string): Region[] {
  return [
    { shape: ring(BAND.r0, 3.0), color: band, stitch: 'twill' },
    { shape: arcText(w.name, BAND.mid, true, BAND.cap, 'name'), color: letters, stitch: 'radial', lift: 0.95 },
    { shape: arcText(w.year, BAND.mid, false, BAND.cap, 'year'), color: letters, stitch: 'radial', lift: 0.95 },
    // the satin rule between band and scene
    { shape: ring(BAND.r0 - 0.11, BAND.r0 + 0.02), color: rule, stitch: 'radial', lift: 0.9 },
  ];
}

const MARS = '#C4552A';
const MARS_DK = '#8E3418';
const SKY_NAVY = FT.threadNavy;
const GOLD = FT.threadGold;
const ORANGE = FT.threadOrange;
const WHITE = FT.threadWhite;
const SILVER = '#B9C0C8';
const PANEL = '#2D4E9A';
const SCENE = disc(BAND.r0 - 0.08);

/**
 * A generic orbiter, embroidered (no real craft's insignia): a gold-foil box (lit face, a lighter top, a shaded side),
 * a solar wing on a silver yoke with its cell grid couched in silver, and a white dish on a boom with its feed.
 * (x, y) = the box centre (patch cm), rot = its tilt (rad), s = its scale, wing = which side the wing is on.
 */
function orbiter(x: number, y: number, rot: number, s: number, wing: 'left' | 'right' | 'both'): Region[] {
  const T = (u: number, v: number): [number, number] => [x + s * (u * Math.cos(rot) - v * Math.sin(rot)), y + s * (u * Math.sin(rot) + v * Math.cos(rot))];
  const quad = (pts: [number, number][]) => poly(pts.map(([u, v]) => T(u, v)));
  const lines = (segs: [number, number, number, number][], w: number): Shape => (c) => {
    c.save();
    c.lineWidth = w * s * K;
    c.lineCap = 'round';
    for (const [u0, v0, u1, v1] of segs) {
      c.beginPath();
      c.moveTo(...P(...T(u0, v0)));
      c.lineTo(...P(...T(u1, v1)));
      c.stroke();
    }
    c.restore();
  };
  const along = -rot; // satin across the box (canvas angles run clockwise)
  const out: Region[] = [];
  const wings: [number, number][] = [];
  if (wing !== 'right') wings.push([-1.36, -0.46]);
  if (wing !== 'left') wings.push([0.56, 1.46]);
  for (const [u0, u1] of wings) {
    const yoke = u0 < 0 ? [-0.24, u1] : [0.32, u0];
    out.push({ shape: lines([[yoke[0], 0, yoke[1], 0]], 0.06), color: SILVER, stitch: 'satin', angle: along + Math.PI / 2 });
    out.push({ shape: quad([[u0, -0.19], [u1, -0.19], [u1, 0.19], [u0, 0.19]]), color: PANEL, stitch: 'tatami', angle: along });
    const grid: [number, number, number, number][] = [[u0, 0, u1, 0]];
    for (let k = 1; k < 5; k++) grid.push([u0 + ((u1 - u0) * k) / 5, -0.19, u0 + ((u1 - u0) * k) / 5, 0.19]);
    out.push({ shape: lines(grid, 0.028), color: SILVER, stitch: 'satin', angle: along + Math.PI / 2, lift: 0.85 });
  }
  // the box: the lit face, the top, the shaded side
  out.push({ shape: quad([[-0.24, -0.26], [0.22, -0.26], [0.22, 0.24], [-0.24, 0.24]]), color: GOLD, stitch: 'satin', angle: along + Math.PI / 2 });
  out.push({ shape: quad([[-0.24, 0.24], [0.22, 0.24], [0.34, 0.34], [-0.12, 0.34]]), color: '#E9C979', stitch: 'satin', angle: along });
  out.push({ shape: quad([[0.22, -0.26], [0.34, -0.16], [0.34, 0.34], [0.22, 0.24]]), color: '#94692A', stitch: 'satin', angle: along + Math.PI / 2 });
  // the boom, the dish (a white bowl seen at an angle) and its feed
  out.push({ shape: lines([[0.02, 0.34, 0.1, 0.62], [0.12, 0.74, 0.12, 0.98]], 0.045), color: SILVER, stitch: 'satin', angle: along });
  out.push({ shape: (c) => { const [px, py] = P(...T(0.12, 0.74)); c.save(); c.translate(px, py); c.rotate(-rot); c.beginPath(); c.ellipse(0, 0, 0.34 * s * K, 0.13 * s * K, 0, 0, Math.PI); c.closePath(); c.fill(); c.restore(); }, color: WHITE, stitch: 'satin', angle: along + 1.1 });
  return out;
}

export const DESIGNS = {
  /** MARS OBSERVER · 1992: an orbiter over Mars, its orbit, stars */
  observer(w: ProbeWords): Region[] {
    return [
      { shape: SCENE, color: SKY_NAVY, stitch: 'twill' },
      ...[[-1.2, 1.1, 0.12], [1.35, 1.05, 0.09], [-0.4, 1.6, 0.07], [1.6, -0.2, 0.08], [-1.6, -0.3, 0.06]].map(([x, y, r]) => ({ shape: star(x, y, r), color: WHITE, stitch: 'satin' as const, angle: 1.2 })),
      { shape: clipTo(disc(1.15, -0.25, -0.55), SCENE), color: MARS, stitch: 'satin', angle: 0.5 },
      { shape: clipTo((c) => { ellipsePath(0.45, 0.2, 0.3, -0.62, -0.42)(c); c.fill(); ellipsePath(0.32, 0.14, -0.2, 0.25, -1.0)(c); c.fill(); }, disc(1.15, -0.25, -0.55)), color: MARS_DK, stitch: 'tatami', angle: 0.3 },
      { shape: clipTo(ellipseStroke(1.85, 0.62, 0.32, 0.07), SCENE), color: WHITE, stitch: 'satin', angle: 1.9, lift: 0.85 },
      // the orbiter on its orbit: a gold box, one long solar wing, a white dish
      ...orbiter(0.62, 0.78, 0.32, 0.95, 'right'),
      ...bandRegions(w, SKY_NAVY, GOLD, GOLD),
    ];
  },
  /** MARS CLIMATE ORBITER · 1999: Mars with cloud bands, an orbiter with one wing */
  climate(w: ProbeWords): Region[] {
    return [
      { shape: SCENE, color: '#16171B', stitch: 'twill' },
      ...[[-1.4, 0.9, 0.08], [1.5, 0.6, 0.1], [0.2, 1.65, 0.07], [-0.9, 1.5, 0.06]].map(([x, y, r]) => ({ shape: star(x, y, r), color: WHITE, stitch: 'satin' as const, angle: 1.2 })),
      { shape: clipTo(disc(1.3, 0, -0.75), SCENE), color: MARS, stitch: 'satin', angle: 0.25 },
      { shape: clipTo((c) => { for (const [y, w2] of [[-0.25, 0.08], [-0.75, 0.1], [-1.25, 0.08]]) { c.save(); c.lineWidth = w2 * K; c.beginPath(); c.moveTo(...P(-1.3, y)); c.bezierCurveTo(...P(-0.4, y + 0.2), ...P(0.4, y - 0.2), ...P(1.3, y + 0.05)); c.stroke(); c.restore(); } }, disc(1.3, 0, -0.75)), color: WHITE, stitch: 'satin', angle: 1.3, lift: 0.9 },
      // the orbiter, one wing out to the left
      ...orbiter(-0.42, 0.98, -0.2, 0.9, 'left'),
      ...bandRegions(w, ORANGE, WHITE, WHITE),
    ];
  },
  /** MARS POLAR LANDER · 1999: a lander on three legs coming down over a polar cap */
  polar(w: ProbeWords): Region[] {
    return [
      { shape: SCENE, color: '#24366E', stitch: 'twill' },
      { shape: clipTo(disc(2.6, 0, -3.2), SCENE), color: MARS, stitch: 'satin', angle: 0.1 },
      { shape: clipTo((c) => { ellipsePath(1.1, 0.3, 0, 0, -0.72)(c); c.fill(); }, disc(2.6, 0, -3.2)), color: WHITE, stitch: 'satin', angle: 1.45 },
      // the lander coming down: two fan solar wings with their cell lines, a hexagonal deck (lit top, shaded side),
      // legs and footpads, the descent engines firing, a dish on its mast
      { shape: many(poly([[-0.72, 0.36], [-1.42, 0.62], [-1.42, 0.12], [-0.72, 0.2]]), poly([[0.72, 0.36], [1.42, 0.62], [1.42, 0.12], [0.72, 0.2]])), color: PANEL, stitch: 'tatami', angle: 0.05 },
      { shape: (c) => { c.save(); c.lineWidth = 0.026 * K; for (const sg of [-1, 1]) for (const k of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(...P(sg * (0.72 + 0.7 * k), 0.36 + 0.26 * k)); c.lineTo(...P(sg * (0.72 + 0.7 * k), 0.2 - 0.08 * k)); c.stroke(); } c.restore(); }, color: SILVER, stitch: 'satin', angle: Math.PI / 2, lift: 0.85 },
      { shape: (c) => { c.save(); for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(...P(sg * 0.18, -0.06)); c.lineTo(...P(sg * 0.32, -0.06)); c.lineTo(...P(sg * 0.25, -0.42)); c.closePath(); c.fill(); } c.restore(); }, color: ORANGE, stitch: 'satin', angle: Math.PI / 2 },
      { shape: poly([[-0.55, 0.55], [0.55, 0.55], [0.75, 0.25], [0.55, -0.05], [-0.55, -0.05], [-0.75, 0.25]]), color: GOLD, stitch: 'satin', angle: Math.PI / 2 },
      { shape: poly([[-0.75, 0.25], [0.75, 0.25], [0.55, -0.05], [-0.55, -0.05]]), color: '#94692A', stitch: 'satin', angle: Math.PI / 2 },
      { shape: (c) => { c.save(); c.lineWidth = 0.09 * K; c.lineCap = 'round'; for (const [x0, x1] of [[-0.55, -0.95], [0.55, 0.95], [0, 0]]) { c.beginPath(); c.moveTo(...P(x0, 0)); c.lineTo(...P(x1, -0.62)); c.stroke(); } c.restore(); }, color: SILVER, stitch: 'satin', angle: 0.2 },
      { shape: many(disc(0.12, -0.97, -0.66), disc(0.12, 0.97, -0.66), disc(0.12, 0, -0.66)), color: SILVER, stitch: 'satin', angle: 0 },
      { shape: (c) => { c.save(); c.lineWidth = 0.05 * K; c.lineCap = 'round'; c.beginPath(); c.moveTo(...P(0.18, 0.55)); c.lineTo(...P(0.3, 0.86)); c.stroke(); c.restore(); }, color: SILVER, stitch: 'satin', angle: 0.4 },
      { shape: (c) => { const [px, py] = P(0.32, 0.92); c.save(); c.translate(px, py); c.rotate(-0.35); c.beginPath(); c.ellipse(0, 0, 0.3 * K, 0.11 * K, 0, Math.PI, 0); c.closePath(); c.fill(); c.restore(); }, color: WHITE, stitch: 'satin', angle: 1.2 },
      ...[[-1.3, 1.2, 0.08], [1.25, 1.35, 0.07], [1.55, 0.4, 0.06]].map(([x, y, r]) => ({ shape: star(x, y, r), color: WHITE, stitch: 'satin' as const, angle: 1.2 })),
      ...bandRegions(w, '#16171B', WHITE, ORANGE),
    ];
  },
  /** VIKING 1 LANDER · 1976: the lander on the plain, its dish antenna, a butterscotch sky */
  viking(w: ProbeWords): Region[] {
    return [
      { shape: SCENE, color: '#C98A52', stitch: 'twill' },
      { shape: clipTo(rect(0, -1.25, 5, 1.6), SCENE), color: MARS, stitch: 'tatami', angle: 0.05 },
      { shape: clipTo(many(disc(0.18, -1.1, -0.75), disc(0.12, 1.2, -0.95), disc(0.1, 0.6, -1.5)), SCENE), color: MARS_DK, stitch: 'satin', angle: 0.6 },
      // the lander: a body, three legs, and the dish on its mast
      { shape: poly([[-0.65, 0.05], [0.65, 0.05], [0.5, -0.32], [-0.5, -0.32]]), color: SILVER, stitch: 'satin', angle: Math.PI / 2 },
      { shape: poly([[-0.58, -0.12], [0.58, -0.12], [0.5, -0.32], [-0.5, -0.32]]), color: '#7F868F', stitch: 'satin', angle: Math.PI / 2 },
      { shape: many(disc(0.1, -0.87, -0.65), disc(0.1, 0.87, -0.65)), color: SILVER, stitch: 'satin', angle: 0 },
      { shape: (c) => { c.save(); c.lineWidth = 0.08 * K; c.lineCap = 'round'; for (const [x0, x1] of [[-0.5, -0.85], [0.5, 0.85]]) { c.beginPath(); c.moveTo(...P(x0, -0.2)); c.lineTo(...P(x1, -0.62)); c.stroke(); } c.beginPath(); c.moveTo(...P(0.15, 0.05)); c.lineTo(...P(0.3, 0.6)); c.stroke(); c.restore(); }, color: '#3A3F46', stitch: 'satin', angle: 0.3 },
      { shape: (c) => { const [px, py] = P(0.42, 0.85); c.save(); c.translate(px, py); c.rotate(0.5); c.beginPath(); c.ellipse(0, 0, 0.48 * K, 0.18 * K, 0, Math.PI, 0); c.closePath(); c.fill(); c.restore(); }, color: WHITE, stitch: 'satin', angle: 1.1 },
      { shape: rect(-0.32, 0.32, 0.36, 0.42), color: GOLD, stitch: 'satin', angle: 0 },
      ...bandRegions(w, SKY_NAVY, WHITE, GOLD),
    ];
  },
};

// ---------------------------------------------------------------- the merrowed edge's thread (a tile)
let wrapP: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture }[] = [];
const wrapCache = new Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture }>();
function wrapTex(color: string) {
  const hit = wrapCache.get(color);
  if (hit) return hit;
  const W = 512, H = 64;
  const [a, A] = mkCanvas(W, H);
  const [b, B] = mkCanvas(W, H);
  A.fillStyle = shade(color, 0.5);
  A.fillRect(0, 0, W, H);
  B.fillStyle = '#202020';
  B.fillRect(0, 0, W, H);
  const n = 40; // wraps per tile
  for (let i = 0; i < n + 2; i++) {
    const x = (i / n) * W;
    const j = 0.9 + 0.2 * h2(i, 77);
    for (const [ctx, isB] of [[A, false], [B, true]] as const) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 6, -4);
      ctx.lineTo(x + 6, H + 4);
      ctx.strokeStyle = isB ? '#707070' : shade(color, 0.7 * j);
      ctx.lineWidth = (W / n) * 0.95;
      ctx.stroke();
      ctx.strokeStyle = isB ? '#D0D0D0' : shade(color, 1.05 * j);
      ctx.lineWidth = (W / n) * 0.45;
      ctx.stroke();
      ctx.strokeStyle = isB ? '#FFFFFF' : shade(color, 1.18 * j);
      ctx.lineWidth = (W / n) * 0.14;
      ctx.stroke();
    }
  }
  const map = mkTexture(a, true, true);
  const bump = mkTexture(b, false, true);
  const r = { map, bump };
  wrapCache.set(color, r);
  wrapP = [...wrapCache.values()];
  return r;
}

// ---------------------------------------------------------------- the patch in 3D
export interface PatchMesh {
  group: THREE.Group;
  /** the patch's thickness at its crown (cm) */
  thick: number;
}

/** an embroidered patch (cm): radius r, its face toward +z, its base on z = 0 */
export function buildPatch(art: PatchArt, o: { r?: number; envMap?: THREE.Texture; envK?: number } = {}): PatchMesh {
  const r = o.r ?? PATCH_R;
  const g = new THREE.Group();
  const albedo = mkTexture(art.albedo);
  const height = mkTexture(art.height, false);
  const aniso = mkTexture(art.aniso, false);
  const thick = 0.16;
  // the face: a disc with a little dome (the embroidery pulls the twill taut)
  const face = new THREE.CircleGeometry(r * 0.985, 96, 0, Math.PI * 2);
  const P = face.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i);
    const q = Math.hypot(x, y) / r;
    P.setZ(i, thick * (0.78 + 0.22 * (1 - q * q)));
  }
  face.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    map: albedo,
    bumpMap: height,
    bumpScale: 1.6,
    roughness: 0.55,
    metalness: 0,
    anisotropy: 0.75,
    anisotropyMap: aniso,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0.5, 0.5, 0.5),
  });
  if (o.envMap) {
    mat.envMap = o.envMap;
    mat.envMapIntensity = o.envK ?? 0.12;
    mat.userData.envBase = mat.envMapIntensity;
  }
  const faceM = new THREE.Mesh(face, mat);
  g.add(faceM);
  // the base cloth's side (under the roll)
  const side = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.99, r * 0.99, thick * 0.8, 96, 1, true), new THREE.MeshStandardMaterial({ color: art.edge, roughness: 0.8 }));
  side.rotation.x = Math.PI / 2;
  side.position.z = thick * 0.4;
  g.add(side);
  // the merrowed edge: a roll of overlocked thread round the rim
  const tube = 0.13;
  const torus = new THREE.TorusGeometry(r - tube * 0.55, tube, 18, 320);
  const wt = wrapTex(art.edge);
  const wm = wt.map.clone();
  wm.repeat.set(Math.round((2 * Math.PI * r) / 0.04 / 40), 1);
  wm.needsUpdate = true;
  const wb = wt.bump.clone();
  wb.repeat.copy(wm.repeat);
  wb.needsUpdate = true;
  const edgeMat = new THREE.MeshPhysicalMaterial({ map: wm, bumpMap: wb, bumpScale: 1.2, roughness: 0.5, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(0.55, 0.55, 0.55) });
  if (o.envMap) {
    edgeMat.envMap = o.envMap;
    edgeMat.envMapIntensity = o.envK ?? 0.12;
    edgeMat.userData.envBase = edgeMat.envMapIntensity;
  }
  // torus UVs: u round the ring, v round the tube; the wraps tile along u
  const edge = new THREE.Mesh(torus, edgeMat);
  edge.position.z = thick * 0.62;
  edge.scale.z = 0.9;
  g.add(edge);
  void wrapP;
  return { group: g, thick: thick + tube * 0.5 };
}
