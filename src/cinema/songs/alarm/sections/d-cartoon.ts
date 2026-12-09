import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { clamp01, lerp } from '../../../kit/anim.ts';
import { AL } from '../palette.ts';

/**
 * THE TEENY-TONE CARTOON (builder D, the bridge): a 1908 "fantasmagorie" in the manner of the first animated
 * cartoons. Drawn in black ink on white paper and printed in NEGATIVE, so the screen shows a white pen line on
 * black. Its material signatures:
 *   - BOIL: every drawing is redrawn by hand, so the line shivers 12 times a second (a fresh tremor per drawing,
 *     smooth along each stroke, the same for every sub-frame of a film frame);
 *   - DRAW-ON: lines appear as the pen draws them (a stroke grows along its length);
 *   - METAMORPHOSIS: one drawing turns into the next (strokes resampled and blended point by point);
 *   - one weight of pen line, round ends, a little blot where the pen rests; lettering by hand (Big Shoulders
 *     outlines for the title, Fraunces for the captions).
 * The film stock (al-film) prints it: grain, dust, weave, flicker, the gate burn.
 *
 *   const cart = new Cartoon(parent);          // a plane on its own stage; cart.shoot(cin) fills the frame
 *   prepare: cart.begin(cin, t) → c.stroke(strokes, { draw, alpha }), c.text(...), cart.end()
 *
 * Drawing space ("units"): y up, the subject box x ∈ [-1.2, 1.2], y ∈ [-1, 1]; in 16:9 the box fills 90% of
 * the frame's height (lines may run past it to the frame's edges); in 9:16 it fills 94% of the width and sits a
 * little above centre. Shapes are polylines [[x, y], …] built with the helpers below.
 */

export type Pt = [number, number];
export interface Stroke {
  pts: Pt[];
  closed?: boolean;
  /** line weight multiplier */
  w?: number;
}

/** 12 drawings a second (the boil) */
export const BOIL_FPS = 12;
/** (mv7 w11) the pen: an open stroke's width at its ends (× its middle's), a closed loop's breathing (how much thinner
 *  at its thinnest), how long a straight run is before it's drawn as several pen moves (units) */
export const PEN = { min: 0.45, loop: 0.25, step: 0.05 };
/** (mv7 w13) THE CHALKY EDGE: a white line on black reads as chalk on a board, so the line is chalk, not a vector.
 *  Around each stroke a dusty halo (the same ribbon `spread` × wider, filled with loose specks of the line's
 *  colour at `halo`; `dust` = how much of the halo's area the specks cover), and through the line itself the
 *  board's black shows in specks where the chalk skipped its tooth (`tooth` = their strength, `teeth` = how much
 *  of the line they cover, clumped). Grain size `grain` (canvas px at 1080 lines; it scales with the canvas).
 *  Chalk lays a broader line than a pen, and the tooth eats some of it: the line's weight × `weight`.
 *  Every drawing of the boil gets the grain at a fresh offset, so the chalk boils with the line (12 a second). */
export const CHALK = { halo: 0.45, spread: 1.0, dust: 0.25, tooth: 0.85, teeth: 0.2, grain: 1.5, weight: 1.15 };
/** (mv7 w14) the lettering is chalk too, but lightly (legibility first): the board's black shows through it in the
 *  lines' clumped tooth (the same grain and offset as theirs for this drawing) at `tooth` (0 = crisp type), and no
 *  halo. Each text is drawn on a scratch canvas, the tooth knocked out of it, then laid on the board */
export const LETTER_CHALK = { tooth: 0.4 };
/**
 * (sweep 10, round 6) THE SLATE: the cartoon is photographed as chalk on a school slate under one lamp, not printed on
 * a dead black (24 s of hairline on #000; in 9:16 the top and bottom thirds were empty). The chalk layer is as it
 * was (white on black, with its knock-outs); it is ADDED over a board painted once per frame size:
 *   - `tone`: the slate's grey at the light's centre (sRGB 0..255); `mottle`: how far its clouds move the tone
 *     (0..1); `grain`: the stone's fine speckle;
 *   - `smears` eraser swipes of chalk dust at strength `smear`, and `ghost`: rubbed-out drawings still faintly there
 *     (a chalk cartoon is drawn, photographed, rubbed out and drawn again);
 *   - `pool`: the lamp's pool, its centre (fractions of the frame, y down), its radii (× the frame's short side)
 *     and how dark the far edge falls (`edge`, × the centre);
 *   - `rail`: the wooden rails' thickness (× the frame's height); 16:9 sees all four at the frame's edge when the
 *     camera is back; 9:16 sees a tall slice of the same board: its top and bottom rails at `port.y0` and
 *     `port.y1` (fractions of the height), a chalk ledge under it (`port.ledge`) with a stick of chalk at
 *     `port.chalkX`, the wall above and below, and the read-along on the wall under the board;
 *   - `weight`: chalk lays a broader line than the pen did (× CHALK.weight).
 * Nothing on the board moves. `?alslate=0` (or `--q '&alslate=0'`) is the cartoon on black, as before.
 */
export const SLATE = {
  tone: 58, mottle: 0.11, grain: 0.1,
  smears: 11, smear: 0.05, ghost: 0.065,
  pool: { land: { x: 0.5, y: 0.43, rx: 1.5, ry: 1.15 }, port: { x: 0.5, y: 0.39, rx: 1.25, ry: 1.3 }, edge: 0.36 },
  rail: { land: 0.022, port: 0.0135 }, wood: 128,
  port: { y0: 0.043, y1: 0.735, ledge: 0.011, chalkX: 0.7 },
  weight: 1.22,
};
export const AL_SLATE = typeof location === 'undefined' || !/[?&]alslate=0(&|$)/.test(location.search);
/** the slate's bare surface on a canvas W × H (px): the chalk stops at its edge */
function slateRect(W: number, H: number) {
  if (H > W) return { x0: 0, x1: W, y0: Math.round(SLATE.port.y0 * H), y1: Math.round(SLATE.port.y1 * H), rail: Math.round(SLATE.rail.port * H), sides: false };
  const r = Math.round(SLATE.rail.land * H);
  return { x0: r, x1: W - r, y0: r, y1: H - r, rail: r, sides: true };
}
/** a hash in 0..1 (the board's grain, smears and wood are drawn from it: the same board every time) */
function h01(x: number, y: number, s: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** a grey cloud canvas n × m of value noise on a lattice of `cell` px, mid grey ± amp (for 'overlay') */
function cloud(n: number, m: number, cell: number, amp: number, seed: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = n;
  cv.height = m;
  const g = cv.getContext('2d')!;
  const im = g.createImageData(n, m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < n; x++) {
      const fx = x / cell, fy = y / cell;
      const i = Math.floor(fx), j = Math.floor(fy);
      const u = fx - i, v = fy - j;
      const eu = u * u * (3 - 2 * u), ev = v * v * (3 - 2 * v);
      const a = lerp(lerp(h01(i, j, seed), h01(i + 1, j, seed), eu), lerp(h01(i, j + 1, seed), h01(i + 1, j + 1, seed), eu), ev);
      const q = Math.round(127.5 * (1 + (a * 2 - 1) * amp));
      const o = (y * n + x) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = q;
      im.data[o + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  return cv;
}
const LINE = AL.line;

/** a 256 px tile of chalk grain (cached): 'dust' = loose specks of the line's colour (alpha varies per speck),
 *  'tooth' = clumped black specks; both tile seamlessly (the clumps are value noise on a 64-cell lattice) */
const GRAIN: Record<string, HTMLCanvasElement> = {};
function grainTile(kind: 'dust' | 'tooth'): HTMLCanvasElement {
  const key = `${kind}:${CHALK.dust}:${CHALK.teeth}`;
  if (GRAIN[key]) return GRAIN[key];
  const N = 256, M = 64, cell = N / M;
  const hash = (x: number, y: number, s: number) => {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const lat = (i: number, j: number, s: number) => hash(((i % M) + M) % M, ((j % M) + M) % M, s);
  const vnoise = (x: number, y: number, s: number) => {
    const fx = x / cell, fy = y / cell;
    const i = Math.floor(fx), j = Math.floor(fy);
    const u = fx - i, v = fy - j;
    const eu = u * u * (3 - 2 * u), ev = v * v * (3 - 2 * v);
    return lerp(lerp(lat(i, j, s), lat(i + 1, j, s), eu), lerp(lat(i, j + 1, s), lat(i + 1, j + 1, s), eu), ev);
  };
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!;
  const im = g.createImageData(N, N);
  const hex = parseInt(LINE.slice(1), 16);
  const [r, gg, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  // the tooth: clumps (value noise) broken up by single grains; the threshold leaves `teeth` of the tile black
  const m = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) m[y * N + x] = 0.62 * vnoise(x, y, 7) + 0.38 * hash(x, y, 23);
  const cut = Float32Array.from(m).sort()[Math.floor(N * N * (1 - CHALK.teeth))];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4;
      if (kind === 'dust') {
        const h = hash(x, y, 11), v = vnoise(x, y, 5);
        // loose specks, a little denser in the clumps; each its own strength
        const on = h < CHALK.dust * (0.5 + v);
        im.data[o] = r;
        im.data[o + 1] = gg;
        im.data[o + 2] = b;
        im.data[o + 3] = on ? Math.round(255 * (0.35 + 0.65 * hash(x, y, 31))) : 0;
      } else im.data[o + 3] = m[y * N + x] > cut ? 255 : 0;
    }
  g.putImageData(im, 0, 0);
  return (GRAIN[key] = cv);
}

// ---------------------------------------------------------------- shape helpers (units)
export function circle(cx: number, cy: number, r: number, n = 40, a0 = 0, a1 = Math.PI * 2, ry = r): Stroke {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]);
  }
  return { pts };
}
export function line(...pts: Pt[]): Stroke {
  return { pts };
}
/** a smooth curve through points (Catmull-Rom, n samples per span) */
export function curve(ctrl: Pt[], n = 8, closed = false): Stroke {
  const m = ctrl.length;
  if (m < 3) return { pts: ctrl.slice(), closed };
  const get = (i: number) => (closed ? ctrl[((i % m) + m) % m] : ctrl[Math.max(0, Math.min(m - 1, i))]);
  const out: Pt[] = [];
  const spans = closed ? m : m - 1;
  for (let i = 0; i < spans; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(ctrl[m - 1]);
  else out.push(out[0]);
  return { pts: out, closed };
}
/** move, scale and rotate strokes (about the origin, then offset) */
export function xf(ss: Stroke[], o: { x?: number; y?: number; s?: number; sx?: number; sy?: number; r?: number }): Stroke[] {
  const c = Math.cos(o.r ?? 0), s = Math.sin(o.r ?? 0);
  const kx = (o.sx ?? 1) * (o.s ?? 1), ky = (o.sy ?? 1) * (o.s ?? 1);
  return ss.map((st) => ({
    ...st,
    pts: st.pts.map(([x, y]) => {
      const X = x * kx, Y = y * ky;
      return [X * c - Y * s + (o.x ?? 0), X * s + Y * c + (o.y ?? 0)] as Pt;
    }),
  }));
}
/** resample a stroke to n points evenly along its length */
export function resample(st: Stroke, n: number): Pt[] {
  const p = st.pts;
  if (p.length < 2) return Array.from({ length: n }, () => (p[0] ?? [0, 0]) as Pt);
  const L: number[] = [0];
  for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const tot = L[L.length - 1] || 1;
  const out: Pt[] = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const d = (tot * i) / (n - 1);
    while (j < L.length - 1 && L[j] < d) j++;
    const u = (d - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]);
    out.push([lerp(p[j - 1][0], p[j][0], clamp01(u)), lerp(p[j - 1][1], p[j][1], clamp01(u))]);
  }
  return out;
}
/** the metamorphosis: drawing A becomes drawing B (k 0..1); extra strokes shrink to a point or grow from one */
export function morph(A: Stroke[], B: Stroke[], k: number, n = 48): Stroke[] {
  if (k <= 0) return A;
  if (k >= 1) return B;
  const m = Math.max(A.length, B.length);
  const centre = (ss: Stroke[]): Pt => {
    let x = 0, y = 0, c = 0;
    for (const s of ss) for (const p of s.pts) (x += p[0]), (y += p[1]), c++;
    return c ? [x / c, y / c] : [0, 0];
  };
  const ca = centre(A), cb = centre(B);
  const out: Stroke[] = [];
  // each stroke's own timing staggers a little, so the change ripples through the drawing
  for (let i = 0; i < m; i++) {
    const a = A[i] ? resample(A[i], n) : Array.from({ length: n }, () => ca);
    const b = B[i] ? resample(B[i], n) : Array.from({ length: n }, () => cb);
    const kk = clamp01((k - 0.25 * (i / m)) / 0.75);
    const e = kk * kk * (3 - 2 * kk);
    // the line bulges sideways mid-change, like a drawing caught between drawings
    const pts = a.map((p, j) => {
      const q = b[j];
      const bulge = Math.sin(Math.PI * e) * 0.06 * Math.sin(j * 0.4 + i);
      return [lerp(p[0], q[0], e) + bulge, lerp(p[1], q[1], e) - bulge * 0.5] as Pt;
    });
    out.push({ pts, w: lerp(A[i]?.w ?? 1, B[i]?.w ?? 1, e) });
  }
  return out;
}
/** a five-pointed star outline */
export function star(cx: number, cy: number, r: number, rot = 0): Stroke {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = rot + Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return { pts, closed: true };
}

// ---------------------------------------------------------------- the drawings (units)
/** the engineer at his drafting board. o.look: 0 = down at the board, 1 = up and away (dreaming); o.arm: pencil phase */
export function engineer(o: { look?: number; arm?: number; blind?: boolean; smile?: number } = {}): Stroke[] {
  const look = o.look ?? 0;
  const ph = o.arm ?? 0;
  const S: Stroke[] = [];
  const thin = (st: Stroke): Stroke => ({ ...st, w: 0.62 });
  // (sweep 8) a man, drawn: r1's was a circle on two curves. In profile on his stool, shirtsleeves and waistcoat, spectacles
  // and a pencil: one tender drawing a viewer can believe in, still a single pen line
  // the floor, with a little shadow hatched under the stool
  S.push(line([-1.25, -0.95], [1.25, -0.95]));
  for (let i = 0; i < 9; i++) S.push(thin(line([-0.9 + i * 0.07, -0.965], [-0.94 + i * 0.07, -1.0])));
  // the stool: a round seat seen a little from above, three splayed legs, a rung his foot hooks on
  S.push(circle(-0.62, -0.385, 0.2, 26, 0, Math.PI * 2, 0.042));
  S.push(curve([[-0.82, -0.385], [-0.8, -0.44], [-0.62, -0.47], [-0.44, -0.44], [-0.42, -0.385]], 6));
  S.push(line([-0.76, -0.45], [-0.86, -0.95]), line([-0.48, -0.45], [-0.38, -0.95]), line([-0.62, -0.47], [-0.62, -0.9]));
  S.push(curve([[-0.82, -0.72], [-0.62, -0.75], [-0.42, -0.72]], 6));
  // the head (its own frame: centre, the tilt turning it down to the board or up to the sky)
  const hx = -0.47 + look * 0.02, hy = 0.33 + look * 0.03;
  const tilt = lerp(-0.22, 0.42, look);
  const H = (x: number, y: number): Pt => {
    const c = Math.cos(tilt), sn = Math.sin(tilt);
    return [hx + x * c - y * sn, hy + x * sn + y * c];
  };
  const hs = (...p: Pt[]) => p.map(([x, y]) => H(x, y));
  // the face's line, brow to chin to the jaw's angle
  S.push(curve(hs([0.052, 0.135], [0.105, 0.09], [0.122, 0.04], [0.108, 0.018], [0.135, -0.018], [0.172, -0.042], [0.128, -0.056], [0.13, -0.074], [0.113, -0.084], [0.126, -0.098], [0.108, -0.112], [0.116, -0.136], [0.078, -0.158], [0.0, -0.132], [-0.04, -0.075]), 5));
  // the skull and the back of his neck
  S.push(curve(hs([0.052, 0.135], [-0.02, 0.172], [-0.115, 0.13], [-0.158, 0.03], [-0.128, -0.075], [-0.085, -0.135]), 7));
  // his hair: the parting and a few combed lines, a sideburn
  S.push(thin(curve(hs([0.05, 0.13], [-0.02, 0.135], [-0.095, 0.09], [-0.125, 0.02]), 6)));
  S.push(thin(curve(hs([0.03, 0.105], [-0.03, 0.105], [-0.08, 0.065]), 5)));
  S.push(thin(curve(hs([-0.005, 0.078], [-0.045, 0.072], [-0.085, 0.03]), 5)));
  S.push(curve(hs([-0.02, 0.06], [-0.014, 0.02], [-0.02, -0.02]), 4));
  // the ear
  S.push(curve(hs([-0.038, 0.012], [-0.066, 0.016], [-0.075, -0.015], [-0.058, -0.048], [-0.04, -0.04]), 5));
  S.push(thin(curve(hs([-0.05, 0.0], [-0.06, -0.016], [-0.05, -0.03]), 4)));
  if (!o.blind) {
    // spectacles, the arm back to the ear
    const c0 = H(0.074, 0.018);
    S.push(circle(c0[0], c0[1], 0.031, 16));
    S.push(line(H(0.044, 0.024), H(-0.044, 0.01)));
    S.push(line(H(0.105, 0.016), H(0.112, 0.018)));
    // the eye: a dot looking down at his work, or a happy closed arc looking up
    const e = H(0.08 + look * 0.004, 0.015);
    if (look < 0.5) S.push(circle(e[0], e[1], 0.009, 8));
    else S.push(circle(e[0], e[1] - 0.006, 0.02, 10, Math.PI * 0.15 + tilt, Math.PI * 0.85 + tilt));
    // the brow, lifting as he looks up
    S.push(curve(hs([0.05, 0.062 + look * 0.012], [0.08, 0.072 + look * 0.014], [0.108, 0.058 + look * 0.008]), 4));
  }
  // the smile's crease in his cheek
  S.push(thin(curve(hs([0.098, -0.05], [0.082, -0.075], [0.09, -0.098]), 4)));
  // the collar and bow tie
  S.push(curve([[-0.53, 0.2], [-0.47, 0.165], [-0.385, 0.21]], 5));
  S.push({ pts: [[-0.385, 0.2], [-0.33, 0.235], [-0.335, 0.165], [-0.385, 0.2], [-0.42, 0.165], [-0.43, 0.235], [-0.385, 0.2]] });
  // his back, comfortably rounded, down to the seat
  S.push(curve([[-0.56, 0.21], [-0.68, 0.06], [-0.72, -0.14], [-0.68, -0.3], [-0.6, -0.38]], 8));
  // the waistcoat's front and hem, its buttons
  S.push(curve([[-0.39, 0.16], [-0.34, 0.02], [-0.36, -0.14], [-0.42, -0.25]], 7));
  S.push(curve([[-0.42, -0.25], [-0.54, -0.285], [-0.67, -0.27]], 5));
  for (let i = 0; i < 3; i++) S.push(circle(-0.385 + i * 0.002, 0.07 - i * 0.09, 0.009, 7));
  // a hatch of shadow down his back
  for (let i = 0; i < 6; i++) S.push(thin(line([-0.69 + i * 0.002, 0.04 - i * 0.06], [-0.63 + i * 0.006, 0.0 - i * 0.06])));
  // the thigh, knee, shin, turn-up and shoe (the near leg, its foot on the floor)
  S.push(curve([[-0.6, -0.36], [-0.42, -0.255], [-0.25, -0.265], [-0.19, -0.31]], 7));
  S.push(curve([[-0.6, -0.395], [-0.44, -0.385], [-0.31, -0.39]], 6));
  S.push(curve([[-0.19, -0.31], [-0.2, -0.56], [-0.22, -0.84]], 7), curve([[-0.31, -0.39], [-0.32, -0.6], [-0.335, -0.84]], 7));
  S.push(line([-0.34, -0.845], [-0.215, -0.84]));
  S.push(curve([[-0.33, -0.85], [-0.345, -0.92], [-0.325, -0.948], [-0.08, -0.948], [-0.07, -0.915], [-0.16, -0.885], [-0.22, -0.85]], 6));
  S.push(thin(line([-0.3, -0.948], [-0.3, -0.925])));
  // the far leg: its foot hooked on the stool's rung
  S.push(curve([[-0.5, -0.41], [-0.56, -0.6], [-0.56, -0.68]], 5), curve([[-0.42, -0.41], [-0.46, -0.6], [-0.48, -0.69]], 5));
  S.push(curve([[-0.56, -0.69], [-0.58, -0.735], [-0.45, -0.745], [-0.43, -0.715], [-0.48, -0.69]], 5));
  // the drawing arm: a rolled sleeve from the shoulder to the elbow, the forearm, a hand with a pencil scribbling
  const hand: Pt = [0.0 + Math.cos(ph * 9) * 0.03 * (1 - look), 0.08 + Math.sin(ph * 7) * 0.02 * (1 - look) + look * 0.06];
  const elbow: Pt = [(hand[0] - 0.52) * 0.55 - 0.08, -0.12 + (hand[1] - 0.08) * 0.4];
  S.push(curve([[-0.53, 0.17], [-0.47, 0.03], [elbow[0] - 0.03, elbow[1] - 0.045]], 6), curve([[-0.42, 0.14], [-0.37, 0.03], [elbow[0] + 0.02, elbow[1] + 0.05]], 6));
  S.push(curve([[elbow[0] - 0.03, elbow[1] - 0.045], [elbow[0] + 0.1, elbow[1] + 0.02], [hand[0] - 0.05, hand[1] - 0.028]], 6), line([elbow[0] + 0.02, elbow[1] + 0.05], [hand[0] - 0.07, hand[1] + 0.022]));
  // the sleeve's roll
  S.push(thin(curve([[elbow[0] - 0.045, elbow[1] + 0.03], [elbow[0] - 0.0, elbow[1] + 0.03], [elbow[0] + 0.015, elbow[1] - 0.03]], 4)));
  // the hand: the knuckles' curve, a thumb, the pencil between them
  S.push(curve([[hand[0] - 0.07, hand[1] + 0.022], [hand[0] - 0.02, hand[1] + 0.05], [hand[0] + 0.03, hand[1] + 0.03], [hand[0] + 0.035, hand[1] - 0.008], [hand[0] - 0.005, hand[1] - 0.038], [hand[0] - 0.05, hand[1] - 0.028]], 4));
  S.push(thin(curve([[hand[0] - 0.012, hand[1] + 0.012], [hand[0] + 0.02, hand[1] + 0.012], [hand[0] + 0.02, hand[1] - 0.01]], 3)));
  S.push({ pts: [[hand[0] + 0.012, hand[1] - 0.012], [hand[0] + 0.1, hand[1] + 0.09]], w: 1.15 });
  // the drafting board: a thick tilted board with a ledge and a pencil on it, its pedestal and its crank
  S.push(...boardOutline());
  S.push(thin(line([-0.06, -0.17], [0.86, -0.09])), thin(line([0.83, 0.56], [0.905, -0.1])));
  S.push(line([-0.1, -0.245], [0.9, -0.16]), line([-0.1, -0.245], [-0.08, -0.2]), line([0.9, -0.16], [0.88, -0.12]));
  S.push({ pts: [[0.1, -0.2], [0.42, -0.175]], w: 1.2 });
  // two clips holding his sheet, the pedestal, the crank, the foot
  S.push(thin(line([0.02, 0.48], [0.06, 0.44])), thin(line([0.72, 0.56], [0.76, 0.52])));
  S.push(line([0.43, -0.2], [0.43, -0.82]), line([0.47, -0.2], [0.47, -0.82]));
  S.push(circle(0.45, -0.46, 0.038, 12), line([0.45, -0.46], [0.56, -0.53]), circle(0.57, -0.535, 0.014, 8));
  S.push(curve([[0.43, -0.82], [0.3, -0.9], [0.22, -0.95]], 4), curve([[0.47, -0.82], [0.6, -0.9], [0.68, -0.95]], 4), line([0.43, -0.82], [0.47, -0.82]));
  // a hatch down the pedestal's shadow side
  for (let i = 0; i < 7; i++) S.push(thin(line([0.47, -0.3 - i * 0.07], [0.495, -0.33 - i * 0.07])));
  // the lamp over the board: its cord, a pleated shade, the bulb, a fan of light
  S.push(line([0.35, 1.05], [0.35, 0.86]), curve([[0.22, 0.7], [0.29, 0.84], [0.41, 0.84], [0.48, 0.7]], 5), line([0.22, 0.7], [0.48, 0.7]));
  for (const x of [0.28, 0.35, 0.42]) S.push(thin(line([0.35 + (x - 0.35) * 0.5, 0.83], [x, 0.71])));
  S.push(circle(0.35, 0.68, 0.028, 10, Math.PI, Math.PI * 2));
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.3;
    S.push(thin(line([0.35 + Math.cos(a) * 0.09, 0.68 + Math.sin(a) * 0.09], [0.35 + Math.cos(a) * 0.17, 0.68 + Math.sin(a) * 0.17])));
  }
  // the wastebasket and the drafts that missed it: he has been at this for a long time
  S.push(curve([[0.92, -0.62], [0.94, -0.8], [0.97, -0.95]], 4), curve([[1.22, -0.62], [1.2, -0.8], [1.17, -0.95]], 4), circle(1.07, -0.62, 0.15, 18, 0, Math.PI * 2, 0.03));
  for (let i = 0; i < 4; i++) S.push(thin(line([0.97 + i * 0.065, -0.65], [1.0 + i * 0.047, -0.94])));
  for (const [x, y, r] of [[1.02, -0.57, 0.05], [1.12, -0.56, 0.06], [0.84, -0.905, 0.045]] as [number, number, number][]) {
    S.push(curve([[x - r, y], [x - r * 0.5, y + r * 0.8], [x + r * 0.2, y + r * 0.6], [x + r, y + r * 0.2], [x + r * 0.6, y - r * 0.7], [x - r * 0.3, y - r * 0.8]], 3, true));
    S.push(thin(line([x - r * 0.4, y + r * 0.1], [x + r * 0.3, y - r * 0.2])), thin(line([x, y + r * 0.5], [x + r * 0.2, y - r * 0.1])));
  }
  return S;
}
function boardOutline(): Stroke[] {
  // corners of the tilted board
  return [{ pts: [[-0.08, -0.2], [0.88, -0.12], [0.8, 0.58], [-0.14, 0.48], [-0.08, -0.2]], closed: true }];
}
/** his design on the board: a round "mind" with lines to little nodes (what he's building) */
export function design(o: { x?: number; y?: number; s?: number } = {}): Stroke[] {
  const S: Stroke[] = [];
  const cx = 0.38, cy = 0.17;
  S.push(circle(cx, cy, 0.11, 24));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const x1 = cx + Math.cos(a) * 0.11, y1 = cy + Math.sin(a) * 0.11;
    const x2 = cx + Math.cos(a) * 0.22, y2 = cy + Math.sin(a) * 0.19;
    S.push(line([x1, y1], [x2, y2]), circle(x2, y2, 0.02, 8));
  }
  S.push(curve([[cx - 0.05, cy + 0.02], [cx, cy + 0.06], [cx + 0.05, cy + 0.0], [cx, cy - 0.05]], 4));
  return xf(S, { x: o.x ?? 0, y: o.y ?? 0, s: o.s ?? 1 });
}
/** the pay envelope (a rectangle, its flap's V); the word is drawn separately */
export function envelope(cx: number, cy: number, w = 0.34, h = 0.2, r = 0): Stroke[] {
  const S: Stroke[] = [
    { pts: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]], closed: true },
    line([-w / 2, h / 2], [0, 0.02], [w / 2, h / 2]),
  ];
  return xf(S, { x: cx, y: cy, r });
}
/** a thought balloon: a bumpy cloud of radius r at (cx, cy), and three little puffs trailing to (tx, ty) */
export function balloon(cx: number, cy: number, r: number, ry: number, tx: number, ty: number, puffs = 1): Stroke[] {
  const pts: Pt[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    for (let k = 0; k <= 8; k++) {
      const a = lerp(a0, a1, k / 8);
      const bump = Math.sin((k / 8) * Math.PI) * 0.12;
      pts.push([cx + Math.cos(a) * r * (1 + bump), cy + Math.sin(a) * ry * (1 + bump)]);
    }
  }
  const S: Stroke[] = [{ pts, closed: true }];
  for (let k = 0; k < 3; k++) {
    const u = (k + 1) / 4;
    const px = lerp(tx, cx + (tx - cx) * 0.0 - Math.sign(cx - tx) * r * 0.7, 1 - u);
    const py = lerp(ty, cy - ry * 0.8, 1 - u);
    S.push(circle(lerp(tx, px, 0.5 + 0.5 * u), lerp(ty, py, 0.5 + 0.5 * u), (0.02 + 0.02 * k) * puffs, 12));
  }
  return S;
}
/** a medicine bottle (a cross on its label) */
export function bottle(cx: number, cy: number, s = 1): Stroke[] {
  const S: Stroke[] = [
    curve([[-0.05, 0.2], [-0.05, 0.12], [-0.16, 0.04], [-0.17, -0.4], [-0.12, -0.46], [0.12, -0.46], [0.17, -0.4], [0.16, 0.04], [0.05, 0.12], [0.05, 0.2]], 6),
    line([-0.065, 0.2], [0.065, 0.2], [0.06, 0.28], [-0.06, 0.28], [-0.065, 0.2]),
    { pts: [[-0.11, -0.28], [0.11, -0.28], [0.11, -0.04], [-0.11, -0.04], [-0.11, -0.28]], closed: true },
    line([0, -0.23], [0, -0.09]),
    line([-0.07, -0.16], [0.07, -0.16]),
    // (sweep 8) the medicine's level and its bubbles, the label's inner rule, the cork's grain, a glint down the glass
    curve([[-0.165, -0.02], [-0.08, -0.005], [0.0, -0.018], [0.08, -0.003], [0.163, -0.02]], 5),
    circle(-0.08, 0.0 - 0.34, 0.014, 8),
    circle(0.06, -0.37, 0.011, 8),
    circle(0.09, -0.33, 0.007, 6),
    { pts: [[-0.095, -0.265], [0.095, -0.265], [0.095, -0.055], [-0.095, -0.055], [-0.095, -0.265]], closed: true, w: 0.6 },
    { pts: [[-0.03, 0.215], [-0.03, 0.27]], w: 0.6 },
    { pts: [[0.02, 0.21], [0.02, 0.265]], w: 0.6 },
    { pts: [[0.135, 0.0], [0.145, -0.2]], w: 0.62 },
  ];
  return xf(S, { x: cx, y: cy, s });
}
/** flowers blooming from (x, y): stems that grow by k (0..1), each with a flower */
export function bloom(x: number, y: number, k: number, s = 1): Stroke[] {
  const S: Stroke[] = [];
  const stems: [number, number, number][] = [[-0.32, 0.46, -0.5], [-0.12, 0.62, -0.15], [0.1, 0.66, 0.15], [0.3, 0.5, 0.5], [0.0, 0.38, 0.0]];
  stems.forEach(([dx, dy, lean], i) => {
    const kk = clamp01(k * 1.4 - i * 0.08);
    if (kk <= 0) return;
    const tip: Pt = [x + dx * kk * s, y + dy * kk * s];
    S.push(curve([[x, y], [x + dx * 0.3 * kk * s + lean * 0.05, y + dy * 0.5 * kk * s], tip], 6));
    const r = 0.06 * s * clamp01(kk * 1.6 - 0.4);
    if (r > 0.004) {
      S.push(circle(tip[0], tip[1], r * 0.35, 10));
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2 + i;
        S.push(circle(tip[0] + Math.cos(a) * r * 0.8, tip[1] + Math.sin(a) * r * 0.8, r * 0.45, 10));
      }
    }
    // a leaf on each stem
    if (kk > 0.5) S.push(circle(x + dx * 0.45 * s + 0.03 * Math.sign(dx || 1), y + dy * 0.4 * s, 0.04 * s, 10, 0, Math.PI * 2, 0.018 * s));
  });
  return S;
}
/** a rocket of the old pictures: an ogive nose, a round body with a porthole, three fins; its trail of puffs below */
export function rocket(cx: number, cy: number, s = 1, r = 0, trail = 1): Stroke[] {
  const S: Stroke[] = [
    curve([[-0.07, -0.22], [-0.08, 0.05], [-0.05, 0.2], [0, 0.3], [0.05, 0.2], [0.08, 0.05], [0.07, -0.22]], 6),
    line([-0.07, -0.22], [0.07, -0.22]),
    circle(0, 0.06, 0.03, 12),
    line([-0.07, -0.1], [-0.15, -0.26], [-0.07, -0.22]),
    line([0.07, -0.1], [0.15, -0.26], [0.07, -0.22]),
    line([0, -0.22], [0, -0.29]),
    // (sweep 8) the nose's band, a row of rivets, a little face looking out of the porthole (the dream has people in it), the flame
    curve([[-0.058, 0.17], [0, 0.185], [0.058, 0.17]], 4),
    curve([[-0.075, -0.1], [0, -0.085], [0.075, -0.1]], 4),
    ...[-0.05, -0.025, 0, 0.025, 0.05].map((x) => circle(x, -0.135, 0.004, 5)),
    circle(0, 0.06, 0.04, 14),
    circle(-0.01, 0.068, 0.0035, 5),
    circle(0.011, 0.068, 0.0035, 5),
    circle(0, 0.056, 0.012, 7, Math.PI * 1.15, Math.PI * 1.85),
    curve([[-0.045, -0.24], [-0.03, -0.34], [0, -0.41], [0.03, -0.34], [0.045, -0.24]], 5),
    curve([[-0.02, -0.24], [0, -0.33], [0.02, -0.24]], 4),
  ];
  const T: Stroke[] = [];
  for (let k = 0; k < 6 * trail; k++) T.push(circle((k % 2 ? 1 : -1) * 0.02 * k, -0.34 - k * 0.1, 0.03 + k * 0.012, 12));
  return xf([...S, ...T], { x: cx, y: cy, s, r });
}
/** a spiral galaxy with little cities along its arms (k: how many cities have appeared, 0..1) */
export function galaxy(cx: number, cy: number, R: number, k: number, spin = 0): Stroke[] {
  const S: Stroke[] = [];
  for (let arm = 0; arm < 2; arm++) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const a = spin + arm * Math.PI + u * Math.PI * 2.4;
      const rr = R * (0.12 + 0.88 * u);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6]);
    }
    S.push({ pts });
  }
  S.push(circle(cx, cy, R * 0.1, 16, 0, Math.PI * 2, R * 0.07));
  // cities along the arms: a skyline (towers, a dome, a spire) sitting on the arm
  const n = 10;
  for (let i = 0; i < n; i++) {
    if (i / n >= k) break;
    const arm = i % 2;
    const u = 0.25 + 0.7 * ((i * 0.37) % 1);
    const a = spin + arm * Math.PI + u * Math.PI * 2.4;
    const rr = R * (0.12 + 0.88 * u);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.6;
    const w = 0.05 + 0.03 * ((i * 0.53) % 1);
    S.push(line([x - w, y], [x - w, y + 0.03], [x - w * 0.5, y + 0.03], [x - w * 0.5, y + 0.06], [x, y + 0.06], [x, y + 0.035], [x + w * 0.6, y + 0.035], [x + w * 0.6, y + 0.02], [x + w, y + 0.02], [x + w, y]));
    S.push(circle(x - w * 0.25, y + 0.06, 0.015, 8, 0, Math.PI));
    // (sweep 8) lit windows
    S.push({ pts: [[x - w * 0.8, y + 0.012], [x - w * 0.6, y + 0.012]], w: 0.6 }, { pts: [[x - w * 0.2, y + 0.03], [x, y + 0.03]], w: 0.6 }, { pts: [[x + w * 0.2, y + 0.012], [x + w * 0.5, y + 0.012]], w: 0.6 });
  }
  // (sweep 8) stardust along the arms, and what else a dream like this holds: two ringed planets and a comet, drawn on with the cities
  for (let arm = 0; arm < 2; arm++)
    for (let i = 0; i < 26; i++) {
      const u = 0.1 + 0.88 * (i / 26);
      const a = spin + arm * Math.PI + u * Math.PI * 2.4 + 0.11 * Math.sin(i * 2.3);
      const rr = R * (0.12 + 0.88 * u) * (1 + 0.06 * Math.sin(i * 5.1));
      if (i / 26 < k + 0.4) S.push(circle(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 0.0035 + 0.003 * (i % 3), 5));
    }
  if (k > 0.2) {
    const pl = Math.min(1, (k - 0.2) / 0.5);
    for (const [px, py, pr] of [[cx - R * 0.72, cy + R * 0.42, 0.07], [cx + R * 0.82, cy - R * 0.2, 0.05]] as [number, number, number][]) {
      S.push(circle(px, py, pr * pl, 18));
      S.push(circle(px, py, pr * 1.75 * pl, 22, -0.3, Math.PI * 1.1, pr * 0.42 * pl));
      S.push({ pts: [[px - pr * 0.6 * pl, py + pr * 0.25 * pl], [px + pr * 0.6 * pl, py + pr * 0.32 * pl]], w: 0.6 });
    }
    const hx = cx + R * 0.55, hy = cy + R * 0.48;
    S.push(circle(hx, hy, 0.022 * pl, 10), line([hx + 0.02 * pl, hy + 0.012 * pl], [hx + 0.2 * pl, hy + 0.09 * pl]), line([hx + 0.02 * pl, hy - 0.004 * pl], [hx + 0.17 * pl, hy + 0.04 * pl]));
  }
  return S;
}
/** the sea: a wavy horizon across the whole frame at height y, with a few crests (x0..x1 in units) */
export function sea(y: number, x0: number, x1: number, phase = 0): Stroke[] {
  const pts: Pt[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    pts.push([x, y + Math.sin(x * 9 + phase) * 0.012 + Math.sin(x * 23 + phase * 1.7) * 0.005]);
  }
  const S: Stroke[] = [{ pts }];
  for (let k = 0; k < 9; k++) {
    const x = lerp(x0, x1, (k + 0.5) / 9) + Math.sin(k * 3.1 + phase * 0.3) * 0.05;
    const yy = y - 0.08 - (k % 3) * 0.07;
    S.push(curve([[x - 0.06, yy], [x - 0.02, yy + 0.025], [x + 0.02, yy + 0.015]], 5));
  }
  return S;
}
/**
 * a liner in profile (bow to the right): the hull, the deck line, a row of portholes, `funnels` raked funnels
 * with bands, two masts and the wire between. Unit length ≈ 1.6 at s = 1; (cx, cy) = the waterline's centre.
 */
export function liner(cx: number, cy: number, s = 1, r = 0, funnels = 4): Stroke[] {
  const S: Stroke[] = [];
  // the hull: the sheer line sweeps down amidships and up to a near-upright bow (right) and a round counter stern
  S.push(curve([[-0.72, 0.0], [-0.79, 0.03], [-0.84, 0.085], [-0.8, 0.13], [-0.4, 0.118], [0.0, 0.112], [0.4, 0.122], [0.82, 0.15], [0.79, 0.07], [0.76, 0.0]], 6));
  S.push(line([-0.72, 0.0], [0.76, 0.0]));
  // the boot-topping stripe and a row of portholes
  S.push(line([-0.76, 0.028], [0.77, 0.028]));
  for (let i = 0; i < 22; i++) S.push(circle(-0.68 + i * 0.066, 0.075, 0.007, 6));
  // the superstructure: a long low band (promenade and boat decks), the bridge forward
  S.push(line([-0.52, 0.117], [-0.52, 0.2], [0.4, 0.2], [0.4, 0.12]));
  S.push(line([-0.5, 0.158], [0.38, 0.158]));
  S.push(line([0.36, 0.2], [0.36, 0.232], [0.46, 0.232], [0.46, 0.124]));
  // the funnels: raked aft, a black band at each top
  for (let i = 0; i < funnels; i++) {
    const fx = -0.3 + i * (0.56 / Math.max(1, funnels - 1)) * (funnels > 1 ? 1 : 0);
    S.push(line([fx - 0.026, 0.2], [fx - 0.046, 0.37], [fx + 0.016, 0.37], [fx + 0.034, 0.2]));
    S.push(line([fx - 0.043, 0.345], [fx + 0.019, 0.345]));
  }
  // masts, the wire between them, the forestay and backstay
  // two masts raked aft, a crow's nest on the foremast, a flag at the stern
  S.push(line([0.56, 0.135], [0.53, 0.42]), line([-0.6, 0.122], [-0.625, 0.4]));
  S.push({ pts: [[0.515, 0.33], [0.555, 0.33], [0.55, 0.355], [0.52, 0.355], [0.515, 0.33]], closed: true });
  S.push(line([-0.8, 0.13], [-0.82, 0.22]), line([-0.82, 0.22], [-0.88, 0.205], [-0.82, 0.19]));
  return xf(S, { x: cx, y: cy, s, r });
}
/** a lifeboat hanging at the boat deck (a small hull under two davits) at deck x, appearing with pop k (0..1+) */
export function lifeboat(x: number, y: number, k: number, s = 1): Stroke[] {
  if (k <= 0) return [];
  const sc = s * (k < 1 ? k * (1 + 0.35 * Math.sin(Math.PI * k)) : 1);
  const S: Stroke[] = [
    curve([[-0.045, 0.03], [-0.04, 0.0], [0.04, 0.0], [0.045, 0.03]], 4),
    line([-0.045, 0.03], [0.045, 0.03]),
    line([-0.04, 0.03], [-0.045, 0.08], [-0.03, 0.09]),
    line([0.04, 0.03], [0.045, 0.08], [0.03, 0.09]),
  ];
  return xf(S, { x, y, s: sc });
}

// ---------------------------------------------------------------- the renderer
const CART_STAGE = new THREE.Vector3(0, -5200, 0);

export class Cartoon {
  readonly mesh: THREE.Mesh;
  readonly canvas = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private c!: CanvasRenderingContext2D;
  private S = 1;
  private cx = 0;
  private cy = 0;
  private k = 1;
  private fi = 0;
  private pat: { ctx: CanvasRenderingContext2D; key: string; dust: CanvasPattern; tooth: CanvasPattern } | null = null;
  /** (mv7 w14) the lettering's scratch canvas (LETTER_CHALK) */
  private lc: CanvasRenderingContext2D | null = null;
  readonly at = CART_STAGE.clone();
  /** (r6) the slate behind the chalk (SLATE): painted once per frame size, a child of the chalk's plane */
  private boardCv: HTMLCanvasElement | null = null;
  private boardTex: THREE.CanvasTexture | null = null;
  private boardKey = '';

  constructor(parent: THREE.Object3D) {
    this.canvas.width = 1920;
    this.canvas.height = 1080;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(1.15, 1.15, 1.15) }));
    this.mesh.position.copy(this.at);
    parent.add(this.mesh);
    if (AL_SLATE) {
      // the chalk is added over the board, so its black (and its knock-outs) lets the slate through
      const m = this.mesh.material as THREE.MeshBasicMaterial;
      m.blending = THREE.AdditiveBlending;
      m.transparent = true;
      m.depthWrite = false;
      this.mesh.renderOrder = 2;
      this.boardCv = document.createElement('canvas');
      this.boardTex = new THREE.CanvasTexture(this.boardCv);
      this.boardTex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.boardTex }));
      board.position.z = -0.002;
      board.renderOrder = 1;
      this.mesh.add(board);
    }
  }

  /** start a drawing for time t (prepare): clears to black and sets the boil's drawing index */
  begin(cin: Cinema, t: number) {
    const w = Math.round(cin.W), h = Math.round(cin.H);
    const kk = Math.max(1, 1920 / Math.max(w, h));
    const W = Math.round(w * kk), H = Math.round(h * kk);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.mesh.scale.set((2 * w) / h, 2, 1);
    const c = (this.c = this.canvas.getContext('2d')!);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    const portrait = H > W;
    if (portrait) {
      this.S = (W * 0.94) / 2.0;
      this.cx = W / 2;
      this.cy = H * 0.44;
    } else {
      this.S = (H * 0.9) / 2;
      this.cx = W / 2;
      this.cy = H * 0.46;
    }
    this.k = Math.min(W, H) / 1080;
    if (this.boardCv && this.boardKey !== `${W}x${H}`) {
      this.boardKey = `${W}x${H}`;
      this.paintBoard(W, H);
      this.c = c;
    }
    this.fi = Math.floor(t * BOIL_FPS + 1e-6);
    // (r6) the lettering's scratch canvas starts each drawing empty (only each text's own box is copied to the board,
    // so nothing showed; but lettering from seconds ago lay on it, and the text audit paired the title with "AI")
    if (this.lc) this.lc.clearRect(0, 0, this.lc.canvas.width, this.lc.canvas.height);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = LINE;
    c.fillStyle = LINE;
    return c;
  }
  /** units → canvas px */
  px(p: Pt): [number, number] {
    return [this.cx + p[0] * this.S, this.cy - p[1] * this.S];
  }
  /** the frame's extent in units (for things that run to the edges) */
  extent() {
    const W = this.canvas.width, H = this.canvas.height;
    return { x0: -this.cx / this.S, x1: (W - this.cx) / this.S, y0: -(H - this.cy) / this.S, y1: this.cy / this.S };
  }
  /** the boil: a smooth tremor along each stroke, fresh for every drawing */
  private jit(si: number, j: number, amp: number): Pt {
    const f = this.fi;
    const n = (a: number) => Math.sin(a * 12.9898 + f * 78.233 + si * 37.719) * 43758.5453 % 1;
    const s1 = j * 0.07;
    const i0 = Math.floor(s1), u = s1 - i0, e = u * u * (3 - 2 * u);
    const nx = lerp(n(i0 * 1.3 + 0.1), n((i0 + 1) * 1.3 + 0.1), e);
    const ny = lerp(n(i0 * 1.7 + 5.3), n((i0 + 1) * 1.7 + 5.3), e);
    return [nx * amp, ny * amp];
  }
  /**
   * draw strokes: draw 0..1 grows each stroke along its length (the pen drawing it), all at once or `stagger`ed
   * one after another; alpha fades; boil = tremor amplitude in units (0.006 ≈ 3 px)
   */
  stroke(ss: Stroke[], o: { draw?: number; stagger?: boolean; alpha?: number; boil?: number; w?: number; seed?: number } = {}) {
    const c = this.c;
    const draw = o.draw ?? 1;
    if (draw <= 0 || (o.alpha ?? 1) <= 0) return;
    c.save();
    const alpha = o.alpha ?? 1;
    c.globalAlpha = alpha;
    const amp = o.boil ?? 0.006;
    const n = ss.length;
    const chalk = this.chalkFor();
    ss.forEach((st, si) => {
      const kk = o.stagger ? clamp01(draw * n - si) : draw;
      if (kk <= 0 || st.pts.length < 2) return;
      // (mv7 w11) a long straight run is drawn as several pen moves, so the tremor and the pressure can vary along it
      const pts: Pt[] = [st.pts[0]];
      for (let i = 1; i < st.pts.length; i++) {
        const a = st.pts[i - 1], b = st.pts[i];
        const m = Math.min(12, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / PEN.step));
        for (let k = 1; k <= m; k++) pts.push([lerp(a[0], b[0], k / (m + 1)), lerp(a[1], b[1], k / (m + 1))]);
        pts.push(b);
      }
      let tot = 0;
      for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const lim = tot * kk;
      const base = 3.1 * CHALK.weight * (AL_SLATE ? SLATE.weight : 1) * this.k * (st.w ?? 1) * (o.w ?? 1) * (0.92 + 0.16 * ((this.fi * 7 + si * 13) % 5) / 5);
      c.lineWidth = base;
      const seed = (o.seed ?? 0) * 101 + si;
      // the drawn part, jittered (the boil), with how far along the whole stroke each point is (0..1)
      const P: [number, number][] = [];
      const U: number[] = [];
      let run = 0;
      const p0 = this.jit(seed, 0, amp);
      P.push(this.px([pts[0][0] + p0[0], pts[0][1] + p0[1]]));
      U.push(0);
      for (let i = 1; i < pts.length; i++) {
        const seglen = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        let p = pts[i];
        let u = (run + seglen) / Math.max(1e-9, tot);
        if (run + seglen > lim) {
          const f = (lim - run) / Math.max(1e-9, seglen);
          p = [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)];
          u = kk;
        }
        const j = this.jit(seed, i, amp);
        P.push(this.px([p[0] + j[0], p[1] + j[1]]));
        U.push(u);
        run += seglen;
        if (run >= lim) break;
      }
      // (mv7 w11) THE PEN'S PRESSURE: an open stroke swells in its middle and thins to its ends; a closed one (a
      // porthole, the balloon) breathes gently round its loop. Drawn as one filled ribbon with round ends, so a
      // fading stroke doesn't double up at its joints
      const first = st.pts[0], last = st.pts[st.pts.length - 1];
      const closed = !!st.closed || Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-3;
      const wAt = (u: number) => base * (closed ? 1 - PEN.loop * 0.5 * (1 + Math.sin(u * Math.PI * 2 + seed)) : PEN.min + (1 - PEN.min) * Math.pow(Math.sin(Math.PI * clamp01(u)), 0.55));
      const N: [number, number][] = [];
      const Hw: number[] = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1];
        const tl = Math.hypot(tx, ty) || 1;
        N.push([-ty / tl, tx / tl]);
        Hw.push(wAt(U[i]) / 2);
      }
      const e = P.length - 1;
      // the ribbon's winding (its signed area): the round ends wind the same way, so under 'nonzero' they add to it
      // rather than cancel where they overlap (a cap wound against the ribbon left its inner half empty)
      let area = 0;
      const side = (i: number, sg: number): [number, number] => [P[i][0] + sg * N[i][0] * Hw[i], P[i][1] + sg * N[i][1] * Hw[i]];
      const ring: [number, number][] = [];
      for (let i = 0; i <= e; i++) ring.push(side(i, 1));
      for (let i = e; i >= 0; i--) ring.push(side(i, -1));
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      const ccw = area < 0;
      // the ribbon at sc × its half-width, with round ends
      const ribbon = (sc: number) => {
        const r = new Path2D();
        r.moveTo(P[0][0] + N[0][0] * Hw[0] * sc, P[0][1] + N[0][1] * Hw[0] * sc);
        for (let i = 1; i <= e; i++) r.lineTo(P[i][0] + N[i][0] * Hw[i] * sc, P[i][1] + N[i][1] * Hw[i] * sc);
        for (let i = e; i >= 0; i--) r.lineTo(P[i][0] - N[i][0] * Hw[i] * sc, P[i][1] - N[i][1] * Hw[i] * sc);
        r.closePath();
        r.moveTo(P[0][0] + Hw[0] * sc, P[0][1]);
        r.arc(P[0][0], P[0][1], Hw[0] * sc, 0, Math.PI * 2, ccw);
        r.moveTo(P[e][0] + Hw[e] * sc, P[e][1]);
        r.arc(P[e][0], P[e][1], Hw[e] * sc, 0, Math.PI * 2, ccw);
        // a little blot where the pen rests at the end of a stroke being drawn
        if (kk < 1) {
          r.moveTo(P[e][0] + base * 0.9 * sc, P[e][1]);
          r.arc(P[e][0], P[e][1], base * 0.9 * sc, 0, Math.PI * 2, ccw);
        }
        return r;
      };
      const body = ribbon(1);
      // (mv7 w13) the chalk: a dusty halo, the line, then the board's tooth through it
      if (chalk && CHALK.halo > 0) {
        c.globalAlpha = alpha * CHALK.halo;
        c.fillStyle = chalk.dust;
        c.fill(ribbon(1 + CHALK.spread), 'nonzero');
      }
      c.globalAlpha = alpha;
      c.fillStyle = LINE;
      c.fill(body, 'nonzero');
      if (chalk && CHALK.tooth > 0) {
        c.globalAlpha = alpha * CHALK.tooth;
        c.fillStyle = chalk.tooth;
        c.fill(body, 'nonzero');
      }
    });
    c.restore();
  }
  /** (mv7 w13) the chalk's grain patterns for this drawing: a fresh offset per boil drawing, scaled with the canvas */
  private chalkFor(): { dust: CanvasPattern; tooth: CanvasPattern } | null {
    const c = this.c;
    if (!this.pat || this.pat.ctx !== c || this.pat.key !== `${CHALK.dust}:${CHALK.teeth}`) {
      const dust = c.createPattern(grainTile('dust'), 'repeat'), tooth = c.createPattern(grainTile('tooth'), 'repeat');
      if (!dust || !tooth) return null;
      this.pat = { ctx: c, key: `${CHALK.dust}:${CHALK.teeth}`, dust, tooth };
    }
    const f = this.fi;
    const fr = (a: number) => ((Math.sin(f * a) * 43758.5453) % 1 + 1) % 1;
    const g = CHALK.grain * this.k;
    this.pat.dust.setTransform(new DOMMatrix().translate(fr(12.9898) * 256 * g, fr(78.233) * 256 * g).scale(g));
    this.pat.tooth.setTransform(new DOMMatrix().translate(fr(39.3468) * 256 * g, fr(11.135) * 256 * g).scale(g));
    return this.pat;
  }
  /** hand lettering: text fitted into a box (units), filled or outlined, boiling with the drawing */
  text(text: string, box: { x: number; y: number; w: number; h: number }, o: Partial<FitOptions> & { outline?: boolean; alpha?: number; id: string }) {
    const c = this.c;
    const [x, y] = this.px([box.x, box.y + box.h]);
    const w = box.w * this.S, h = box.h * this.S;
    const r = fitText(c, text, { x, y, w, h }, { family: 'Fraunces', weight: 500, maxSize: h, minSize: 10, align: 'center', ...o, id: o.id });
    const chalk = LETTER_CHALK.tooth > 0 ? this.chalkFor() : null;
    // (mv7 w14) with the chalk, the letters go on a scratch canvas first (only the box's region, padded, is used)
    const L = chalk ? this.letterCtx() : c;
    const pad = Math.max(12 * this.k, 0.4 * h);
    const rx = Math.max(0, Math.floor(x - pad)), ry = Math.max(0, Math.floor(y - pad));
    const R = [rx, ry, Math.max(1, Math.min(this.canvas.width, Math.ceil(x + w + pad)) - rx), Math.max(1, Math.min(this.canvas.height, Math.ceil(y + h + pad)) - ry)] as const;
    L.save();
    if (chalk) {
      L.clearRect(...R);
      L.fillStyle = c.fillStyle;
      L.font = c.font;
    } else L.globalAlpha = o.alpha ?? 1;
    const j = this.jit(991, 0, 0.004);
    L.translate(j[0] * this.S, j[1] * this.S);
    if (o.outline) {
      L.lineWidth = 2.4 * this.k;
      L.strokeStyle = LINE;
      const saveFill = L.fillStyle;
      L.fillStyle = 'rgba(0,0,0,0)';
      drawFitted(L, r, true);
      L.fillStyle = saveFill;
    } else drawFitted(L, r);
    L.restore();
    if (chalk) {
      L.save();
      L.globalCompositeOperation = 'destination-out';
      L.globalAlpha = LETTER_CHALK.tooth;
      L.fillStyle = chalk.tooth;
      L.fillRect(...R);
      L.restore();
      c.save();
      c.globalAlpha = o.alpha ?? 1;
      c.drawImage(L.canvas, R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3]);
      c.restore();
    }
    return r;
  }
  /** (mv7 w14) the lettering's scratch canvas, the board's size */
  private letterCtx(): CanvasRenderingContext2D {
    const W = this.canvas.width, H = this.canvas.height;
    if (!this.lc) this.lc = document.createElement('canvas').getContext('2d')!;
    if (this.lc.canvas.width !== W || this.lc.canvas.height !== H) {
      this.lc.canvas.width = W;
      this.lc.canvas.height = H;
    }
    this.lc.setTransform(1, 0, 0, 1, 0, 0);
    return this.lc;
  }
  /** (mv7 w11) knock out what's already drawn inside a closed outline (units), so a line stops behind the thing
   *  drawn over it next (the funnels behind a lifeboat), as a cartoonist breaks a line; the gap boils with the drawing */
  knock(pts: Pt[], pad = 0.006) {
    const c = this.c;
    if (pts.length < 3) return;
    c.save();
    c.fillStyle = '#000';
    c.strokeStyle = '#000';
    c.lineWidth = pad * 2 * this.S;
    c.beginPath();
    pts.forEach((p, i) => {
      const [x, y] = this.px(p);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  /** keep drawing only above a curve (the sea hides what's sunk): call clipAbove, draw, then unclip */
  clipAbove(pts: Pt[]) {
    const c = this.c;
    c.save();
    const W = this.canvas.width;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    for (let i = pts.length - 1; i >= 0; i--) {
      const [x, y] = this.px(pts[i]);
      c.lineTo(x, y);
    }
    c.closePath();
    c.clip();
  }
  unclip() {
    this.c.restore();
  }
  /** finish the drawing (upload) */
  end() {
    if (this.boardCv) {
      // (r6) the chalk stops at the slate's edge (the sea and the floor run to the frame's edges)
      const c = this.c, W = this.canvas.width, H = this.canvas.height;
      const R = slateRect(W, H);
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, R.y0);
      c.fillRect(0, R.y1, W, H - R.y1);
      if (R.sides) {
        c.fillRect(0, 0, R.x0, H);
        c.fillRect(R.x1, 0, W - R.x1, H);
      }
      c.restore();
    }
    this.tex.needsUpdate = true;
  }
  /** (r6) THE SLATE (see SLATE): the board under the chalk, painted once for a frame size. Uses this.stroke for the
   *  ghosts, so begin() has set the units; leaves this.c on the board (begin() puts it back) */
  private paintBoard(W: number, H: number) {
    const cv = this.boardCv!;
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d')!;
    const k = this.k;
    const portrait = H > W;
    const R = slateRect(W, H);
    const grey = (v: number, a = 1) => `rgba(${Math.round(v)},${Math.round(v)},${Math.round(v)},${a})`;
    // the wall behind the board (9:16 sees it above and below)
    g.fillStyle = grey(16);
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'overlay';
    g.drawImage(cloud(Math.ceil(W / 8), Math.ceil(H / 8), 5, 0.5, 91), 0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    // ---- the slate: its tone, clouds at two scales, the stone's fine speckle
    g.save();
    g.beginPath();
    g.rect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0);
    g.clip();
    g.fillStyle = grey(SLATE.tone);
    g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.globalCompositeOperation = 'overlay';
    g.drawImage(cloud(Math.ceil(W / 16), Math.ceil(H / 16), 9, SLATE.mottle, 3), 0, 0, W, H);
    g.drawImage(cloud(Math.ceil(W / 4), Math.ceil(H / 4), 6, SLATE.mottle * 0.6, 5), 0, 0, W, H);
    const speck = g.createPattern(cloud(256, 256, 1, SLATE.grain * 2.2, 17), 'repeat');
    if (speck) {
      // two-pixel specks: single-pixel ones would crawl under the camera's slow push
      speck.setTransform(new DOMMatrix().scale(2 * Math.max(1, k)));
      g.fillStyle = speck;
      g.fillRect(0, 0, W, H);
    }
    g.globalCompositeOperation = 'lighter';
    // eraser swipes: bundles of soft streaks of chalk dust, painted small and enlarged (so they are soft)
    const q = 8;
    const sm = document.createElement('canvas');
    sm.width = Math.ceil(W / q);
    sm.height = Math.ceil(H / q);
    const sg = sm.getContext('2d')!;
    sg.lineCap = 'round';
    for (let i = 0; i < SLATE.smears; i++) {
      const x0 = (R.x0 + (R.x1 - R.x0) * (-0.1 + 1.0 * h01(i, 1, 41))) / q, y0 = (R.y0 + (R.y1 - R.y0) * h01(i, 2, 41)) / q;
      const len = (0.28 + 0.5 * h01(i, 3, 41)) * Math.min(W, H) * 1.3 / q;
      const ang = (h01(i, 4, 41) - 0.5) * 0.9 + (i % 4 === 3 ? 1.2 : 0);
      const bend = (h01(i, 5, 41) - 0.5) * 0.5 * len;
      const wide = (60 + 90 * h01(i, 6, 41)) * k / q;
      const n = 9;
      for (let j = 0; j < n; j++) {
        const off = (j / (n - 1) - 0.5) * wide;
        const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
        const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
        sg.strokeStyle = grey(255, SLATE.smear * (0.25 + 0.75 * h01(i, j, 43)) * (1 - Math.abs(j / (n - 1) - 0.5) * 1.2));
        sg.lineWidth = Math.max(1, (wide / n) * (1.3 + 1.2 * h01(i, j, 47)));
        sg.beginPath();
        sg.moveTo(x0 + nx, y0 + ny);
        sg.quadraticCurveTo((x0 + x1) / 2 + nx - Math.sin(ang) * bend, (y0 + y1) / 2 + ny + Math.cos(ang) * bend, x1 + nx, y1 + ny);
        sg.stroke();
      }
    }
    g.drawImage(sm, 0, 0, W, H);
    // ghosts: drawings that were rubbed out (this cartoon's own figures, off to the sides), each smeared sideways
    if (SLATE.ghost > 0) {
      const gc = document.createElement('canvas');
      gc.width = W;
      gc.height = H;
      const gx = gc.getContext('2d')!;
      gx.lineCap = 'round';
      gx.lineJoin = 'round';
      gx.fillStyle = LINE;
      this.c = gx;
      const keepFi = this.fi;
      this.fi = 5;
      const E = { x0: -this.cx / this.S, x1: (W - this.cx) / this.S, y0: -(H - this.cy) / this.S, y1: this.cy / this.S };
      // round things, small, clear of the captions' band at the top and of the read-along, so they read as leftovers
      const G: Stroke[] = portrait
        ? [...balloon(0.5, -0.95, 0.3, 0.17, 0.2, -1.2, 0.5), star(0.72, 0.6, 0.06, 1), star(-0.78, -0.86, 0.04, 2)]
        : [...balloon(-1.45, 0.3, 0.3, 0.19, -1.75, 0.02, 0.5), star(1.55, 0.42, 0.07, 1), star(1.3, 0.2, 0.04, 3), ...sea(-0.05, 1.0, 1.8, 2.1)];
      this.stroke(G, { boil: 0.004, seed: 77 });
      this.fi = keepFi;
      this.pat = null;
      const rub = [-13, -8, -4, 0, 4, 8, 13];
      g.globalAlpha = (SLATE.ghost * 2.2) / rub.length;
      for (const dx of rub) g.drawImage(gc, dx * k, Math.abs(dx) * 0.12 * k);
      g.globalAlpha = 1;
    }
    g.restore();
    g.globalCompositeOperation = 'source-over';
    // ---- the wooden rails (grain along each; lit from above: a top edge catches the light, an under edge is dark)
    const rail = (x: number, y: number, w: number, h: number, along: 'x' | 'y', seed: number) => {
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.fillStyle = grey(SLATE.wood);
      g.fillRect(x, y, w, h);
      const across = along === 'x' ? h : w, run = along === 'x' ? w : h;
      const n = Math.max(6, Math.round(across / (1.6 * k)));
      for (let i = 0; i < n; i++) {
        const a = h01(i, seed, 61), o = (i + h01(i, seed, 63)) / n * across;
        g.strokeStyle = a < 0.6 ? grey(0, 0.1 + 0.3 * h01(i, seed, 65)) : grey(255, 0.03 + 0.07 * h01(i, seed, 67));
        g.lineWidth = Math.max(1, (0.6 + 1.6 * h01(i, seed, 69)) * k);
        g.beginPath();
        const wob = (h01(i, seed, 71) - 0.5) * across * 0.25;
        if (along === 'x') {
          g.moveTo(x, y + o);
          g.bezierCurveTo(x + run * 0.3, y + o + wob, x + run * 0.7, y + o - wob, x + run, y + o);
        } else {
          g.moveTo(x + o, y);
          g.bezierCurveTo(x + o + wob, y + run * 0.3, x + o - wob, y + run * 0.7, x + o, y + run);
        }
        g.stroke();
      }
      g.restore();
    };
    const r = R.rail;
    rail(0, R.y0 - r, W, r, 'x', 1);
    rail(0, R.y1, W, r, 'x', 2);
    if (R.sides) {
      for (const left of [true, false]) {
        g.save();
        g.beginPath();
        if (left) {
          g.moveTo(0, 0); g.lineTo(r, r); g.lineTo(r, H - r); g.lineTo(0, H);
        } else {
          g.moveTo(W, 0); g.lineTo(W - r, r); g.lineTo(W - r, H - r); g.lineTo(W, H);
        }
        g.closePath();
        g.clip();
        rail(left ? 0 : W - r, 0, r, H, 'y', left ? 3 : 4);
        g.restore();
      }
      // the mitres
      g.strokeStyle = grey(0, 0.7);
      g.lineWidth = Math.max(1, 1.2 * k);
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(r, r); g.moveTo(W, 0); g.lineTo(W - r, r);
      g.moveTo(0, H); g.lineTo(r, H - r); g.moveTo(W, H); g.lineTo(W - r, H - r);
      g.stroke();
    }
    // edges: the top rail's upper edge and the bottom rail's upper edge catch the lamp; under each rail it is dark
    const edge = (y: number, v: number, a: number, wpx: number) => {
      g.fillStyle = grey(v, a);
      g.fillRect(R.sides ? r : 0, y, W - (R.sides ? 2 * r : 0), wpx);
    };
    const e = Math.max(1, Math.round(1.6 * k));
    edge(R.y1, 255, 0.34, e);
    edge(R.y0 - e, 0, 0.6, e);
    if (!R.sides) edge(R.y0 - r, 255, 0.22, e);
    // the top rail's shadow on the slate (the lamp is above), the side rails' thin ones
    const sh = g.createLinearGradient(0, R.y0, 0, R.y0 + 22 * k);
    sh.addColorStop(0, grey(0, 0.62));
    sh.addColorStop(1, grey(0, 0));
    g.fillStyle = sh;
    g.fillRect(R.x0, R.y0, R.x1 - R.x0, 22 * k);
    if (R.sides)
      for (const left of [true, false]) {
        const s2 = g.createLinearGradient(left ? R.x0 : R.x1, 0, left ? R.x0 + 9 * k : R.x1 - 9 * k, 0);
        s2.addColorStop(0, grey(0, 0.45));
        s2.addColorStop(1, grey(0, 0));
        g.fillStyle = s2;
        g.fillRect(left ? R.x0 : R.x1 - 9 * k, R.y0, 9 * k, R.y1 - R.y0);
      }
    // ---- 9:16: the chalk ledge under the board, a stick of chalk on it, the board's shadow on the wall
    if (portrait) {
      const ly = R.y1 + r, lh = Math.round(SLATE.port.ledge * H);
      const top = g.createLinearGradient(0, ly, 0, ly + lh);
      top.addColorStop(0, grey(SLATE.wood * 1.5));
      top.addColorStop(1, grey(SLATE.wood * 1.85));
      g.fillStyle = top;
      g.fillRect(0, ly, W, lh);
      // chalk dust lying on the ledge
      for (let i = 0; i < 260; i++) {
        g.fillStyle = grey(255, 0.05 + 0.2 * h01(i, 1, 83));
        g.fillRect(h01(i, 2, 83) * W, ly + h01(i, 3, 83) * lh, (1 + 2.5 * h01(i, 4, 83)) * k, (1 + 1.2 * h01(i, 5, 83)) * k);
      }
      rail(0, ly + lh, W, Math.round(lh * 0.7), 'x', 5);
      edge(ly + lh, 255, 0.3, e);
      const wall = g.createLinearGradient(0, ly + lh * 1.7, 0, ly + lh * 1.7 + 70 * k);
      wall.addColorStop(0, grey(0, 0.8));
      wall.addColorStop(1, grey(0, 0));
      g.fillStyle = wall;
      g.fillRect(0, ly + lh * 1.7, W, 70 * k);
      // the stick of chalk, lying along the ledge (a short cylinder: lit on top, a dark line under it)
      const cw = 58 * k, ch = 0.62 * lh, cxp = SLATE.port.chalkX * W, cyp = ly + lh * 0.3;
      g.fillStyle = grey(0, 0.5);
      g.fillRect(cxp + 2 * k, cyp + ch * 0.75, cw, ch * 0.5);
      const stick = g.createLinearGradient(0, cyp, 0, cyp + ch);
      stick.addColorStop(0, grey(236));
      stick.addColorStop(0.55, grey(205));
      stick.addColorStop(1, grey(128));
      g.fillStyle = stick;
      g.beginPath();
      g.roundRect(cxp, cyp, cw, ch, ch * 0.3);
      g.fill();
    }
    // ---- the lamp's pool: everything falls off from it (multiply)
    const P = portrait ? SLATE.pool.port : SLATE.pool.land;
    const short = Math.min(W, H);
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.translate(P.x * W, P.y * H);
    g.scale(P.rx * short, P.ry * short);
    const pool = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    const E0 = SLATE.pool.edge * 255;
    pool.addColorStop(0, grey(255));
    pool.addColorStop(0.3, grey(lerp(E0, 255, 0.86)));
    pool.addColorStop(0.62, grey(lerp(E0, 255, 0.42)));
    pool.addColorStop(1, grey(E0));
    g.fillStyle = pool;
    g.fillRect(-P.x * W / (P.rx * short) - 1, -P.y * H / (P.ry * short) - 1, W / (P.rx * short) + 2, H / (P.ry * short) + 2);
    g.restore();
    this.boardTex!.needsUpdate = true;
  }
  /** the camera on the cartoon so it fills the frame */
  shoot(cin: Cinema, push = 0) {
    this.mesh.visible = true;
    const fov = 30;
    const d = (1 / Math.tan((fov * Math.PI) / 360)) * (1 - 0.07 * push);
    cin.shot(this.at.clone().add(new THREE.Vector3(0, 0, d)), this.at, { fov, aperture: 0, focus: d });
  }
  /** a point (units) as a fraction of the frame (0..1, y down): for the gate burn's centre */
  frac(p: Pt) {
    const [x, y] = this.px(p);
    return { x: x / this.canvas.width, y: y / this.canvas.height };
  }
}
