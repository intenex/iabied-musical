import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { PC } from '../songs/pc/palette.ts';

/**
 * THE SPARKS (No. 14 "Prompt Critical", builder A; docs/storyboard-14.md ›
 * Recurring devices). The chain-reaction engine every section counts with:
 * fast white sparks (a millionth of a second each) and the 65-in-10,000 slow
 * blue ones that hang back for seconds. The same engine fills the CRT in v1
 * (2D canvas drawing), the core in v2 and the build (3D points) and the chips
 * in v3. Deterministic in time: nothing is stored between frames (frames
 * render in parallel workers), every call is a pure function of what you pass.
 *
 *   import { SPARKS, fmt, population, drawChain, drawGrid, drawBurst, drawTrack, SparkCloud,
 *            SLOW_CELLS, isSlow, gridCount, CRT_INK } from '../../../heroes/pc-sparks.ts';
 *
 * NUMBERS (whole sparks per 10,000; never percentages on screen):
 *   SPARKS.per 10,000 · SPARKS.slow 65 · SPARKS.steady 10,000 · SPARKS.safe 10,006 · SPARKS.gone 10,065
 *   SPARKS.withoutSlow(k) → k − 65 (10,006 → 9,941 dies; 10,065 → 10,000 holds on the fast ones alone)
 *   population(k, gens, n0 = 1) → n0·(k/10,000)^gens          fmt(n) → "10,065" (rounded, en-US commas)
 *
 * 2D (draw onto any canvas: the room's CRT canvas, a manual plate, the HUD). All sizes in canvas px.
 *   drawChain(c, o) → { gen, newest, total }   ONE SPARK SPLITS: a radial tree from (o.x, o.y) filling radius o.r.
 *       o.gen is the fractional generation reached NOW (you drive it from word times; accelerate it for "faster
 *       and faster"). Each split flashes, sparks run along the branches to the next atoms, older generations fade
 *       with o.persist (generations of afterglow, default 2.2). o.branch children per split (2), o.maxGen (11;
 *       past it the screen just fills: o.gen ≥ maxGen + 1 → `whiteout` 0..1 returned), o.seed, o.ink (CRT_INK),
 *       o.dot (spark radius px, default r/90), o.slowEvery (every Nth child is a slow blue one that hangs; 0 = none),
 *       o.layout 'radial' | 'down' ('down': a family tree from (x, y) downward in an o.w × o.h box, 1 → 2 → 4 → 8).
 *       treeRowY(g, h, maxGen) gives the 'down' layout's row for generation g (to choose a yScale).
 *       o.yScale (default 1) stretches the tree's rows downward at draw time (dots stay round): pass more than 1 while
 *       only the first generations are out, so a young tree fills the screen's height and the rows close up as it grows.
 *   drawGrid(c, o) → { count }   THE LEDGER: a 100×100 grid of sparks (10,000) in the square (o.x, o.y, o.size).
 *       o.fill 0..1 the grid counting up (row by row, default 1) · o.blue 0..1 the 65 slow ones turning blue
 *       (staggered) · o.lift 0..1 the 65 blue lifted out (they rise and fade, leaving holes) · o.extra n extra
 *       sparks beyond 10,000 (0…65), drawn as a tail row under the grid (o.extraIn 0..1 reveals them) ·
 *       o.refill 0..1 the extras fly up into the holes the blue left · o.t (twinkle) · o.dim 0..1.
 *       count = 10,000 − lifted + extras (gridCount(o) gives the same without drawing).
 *   drawBurst(c, o)   FAST FLY, SLOW HANG: o.n sparks split from (o.x, o.y); fast ones fly out at once, o.slowN
 *       blue ones glow in place for o.hang seconds, then fly. o.t = seconds since the split. o.r = flight radius.
 *   drawTrack(c, o) → { n }   A CHAIN OVER GENERATIONS: population along a strip (o.x, o.y, o.w, o.h): o.k per
 *       10,000, o.gens shown so far (fractional), o.span gens across the box, o.gain visual gain on (k − 10,000)
 *       per generation so 6 in 10,000 is visible (default 1; say so on screen if you exaggerate), o.ink.
 *   CRT_INK { fast, slow, glow }: phosphor green and slow blue as canvas colours.
 *
 * 3D (the core, the chips):
 *   const cloud = new SparkCloud(cin, {
 *     count: 3000,                                     // spark slots
 *     origin: (i, cycle, rnd, out) => out.set(...),    // where slot i starts on its cycle-th life (rnd() ∈ [0,1))
 *     slowFrac: 0.08, speed: 0.5, size: 0.01, fastLife: 0.22, slowHang: 1.4,
 *   });
 *   ctx.group.add(cloud.points);
 *   update(ctx, sub) → cloud.update(sub.t, { tau?, alive?, gain?, intensity? })
 *       tau: the reaction clock (default t). To speed the reaction up, pass a monotonic tau = ∫ rate dt.
 *       alive(p, t) 0..1: rods swallow sparks (0 = dark there). gain(p, t) ≥ 0: brightness/size (flare > 1).
 *       intensity: overall HDR gain (default 1; > 1 blooms).
 *   cloud.positions: the Float32Array posed by the last update (xyz per slot), if you need the points yourself.
 *
 * Owner: builder A. Stable API; it only grows.
 */

// ---------------------------------------------------------------- numbers
export const SPARKS = {
  per: 10000,
  slow: 65,
  steady: 10000,
  safe: 10006,
  gone: 10065,
  withoutSlow: (k: number) => k - 65,
} as const;

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const population = (k: number, gens: number, n0 = 1) => n0 * Math.pow(k / 10000, gens);

export const CRT_INK = { fast: PC.phosphor, slow: PC.slow, glow: '#D8FFE0' } as const;

// ---------------------------------------------------------------- hashing (pure)
export function hash3(a: number, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};

// ---------------------------------------------------------------- the 65 slow cells
/** row-major indices (0…9,999) of the 65 slow sparks in the 100×100 ledger, scattered evenly (deterministic) */
export const SLOW_CELLS: number[] = (() => {
  const out: number[] = [];
  const used = new Set<number>();
  // jittered stratification: 65 strata through the grid so they read as scattered, not clumped
  for (let k = 0; out.length < SPARKS.slow; k++) {
    const s = out.length;
    const row = Math.min(99, Math.floor(((s + hash3(k, 1, 7)) / SPARKS.slow) * 100));
    const col = Math.floor(hash3(k, 2, 7) * 100);
    const i = row * 100 + col;
    if (used.has(i)) continue;
    used.add(i);
    out.push(i);
  }
  return out;
})();
const SLOW_SET = new Map(SLOW_CELLS.map((c, k) => [c, k]));
export const isSlow = (i: number) => SLOW_SET.has(i);

// ---------------------------------------------------------------- drawing helpers
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
  if (a <= 0.002 || r <= 0) return;
  c.globalAlpha = Math.min(1, a);
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function glowDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) {
  if (a <= 0.002) return;
  dot(c, x, y, r * 2.6, col, a * 0.18);
  dot(c, x, y, r * 1.5, col, a * 0.35);
  dot(c, x, y, r, col, a);
  dot(c, x, y, r * 0.5, '#FFFFFF', a * 0.8);
}

// ---------------------------------------------------------------- the chain (one spark splits)
export interface ChainOpts {
  x: number;
  y: number;
  /** radius the tree grows into (px) */
  r: number;
  /** fractional generation reached now (0 = the first spark only) */
  gen: number;
  branch?: number;
  maxGen?: number;
  persist?: number;
  seed?: number;
  ink?: { fast: string; slow: string; glow?: string };
  dot?: number;
  /** every Nth child is slow (blue, hangs a generation and a half before it splits); 0 = none */
  slowEvery?: number;
  /** overall alpha */
  alpha?: number;
  /** 'radial' (default: from the centre out to radius r) or 'down' (a family tree: the first spark at (x, y), each
   *  generation one row lower, filling a w × h box below it; 1 → 2 → 4 → 8 reads at a glance) */
  layout?: 'radial' | 'down';
  /** stretch the rows downward at draw time (default 1; the layout itself is unchanged, dots stay round) */
  yScale?: number;
  /** the 'down' layout's box (px; default 2r × 1.6r) */
  w?: number;
  h?: number;
}

interface Node {
  x: number;
  y: number;
  a: number;
  g: number;
  parent: number;
  slow: boolean;
}
const chainCache = new Map<string, Node[]>();
/** the 'down' layout's row height for generation g (fractional ok) in a box h tall: rows generous at the top
 *  (1, 2, 4 read clearly), tighter as they multiply. Use it to pick drawChain's yScale. */
export function treeRowY(g: number, h: number, maxGen = 11) {
  return h * Math.pow(Math.max(0, g) / maxGen, 0.8);
}
function treeNodes(w: number, h: number, branch: number, maxGen: number, seed: number, slowEvery: number): Node[] {
  const key = `down|${w}|${h}|${branch}|${maxGen}|${seed}|${slowEvery}`;
  const hit = chainCache.get(key);
  if (hit) return hit;
  const nodes: Node[] = [{ x: 0, y: 0, a: 0, g: 0, parent: -1, slow: false }];
  const span: [number, number][] = [[-w / 2, w / 2]];
  let level = [0];
  for (let g = 1; g <= maxGen; g++) {
    const next: number[] = [];
    // rows: generous at the top (1, 2, 4 read clearly), tighter as they multiply
    const y = treeRowY(g, h, maxGen);
    for (const pi of level) {
      const [a, b] = span[pi];
      for (let k = 0; k < branch; k++) {
        const id = nodes.length;
        const ca = a + ((b - a) * k) / branch, cb = a + ((b - a) * (k + 1)) / branch;
        const jit = (hash3(id, seed, 3) - 0.5) * (cb - ca) * 0.35;
        const yj = (hash3(id, seed, 4) - 0.5) * (h / maxGen) * 0.25;
        nodes.push({ x: (ca + cb) / 2 + jit, y: y + yj, a: 0, g, parent: pi, slow: slowEvery > 0 && id % slowEvery === 0 });
        span.push([ca, cb]);
        next.push(id);
      }
    }
    level = next;
  }
  chainCache.set(key, nodes);
  return nodes;
}

function chainNodes(r: number, branch: number, maxGen: number, seed: number, slowEvery: number): Node[] {
  const key = `${r}|${branch}|${maxGen}|${seed}|${slowEvery}`;
  const hit = chainCache.get(key);
  if (hit) return hit;
  const nodes: Node[] = [{ x: 0, y: 0, a: hash3(seed, 9) * Math.PI * 2, g: 0, parent: -1, slow: false }];
  let level = [0];
  for (let g = 1; g <= maxGen; g++) {
    const next: number[] = [];
    const rr = r * Math.pow(g / maxGen, 0.62);
    const rp = r * Math.pow((g - 1) / maxGen, 0.62);
    for (const pi of level) {
      const p = nodes[pi];
      const spread = (Math.PI * 2) / Math.pow(branch, Math.min(g, 3)) / (g < 2 ? 1 : 1.2);
      for (let k = 0; k < branch; k++) {
        const id = nodes.length;
        const j = hash3(id, seed, 3) - 0.5;
        const a = g === 1 ? p.a + (k / branch) * Math.PI * 2 : p.a + (k - (branch - 1) / 2) * spread + j * spread * 0.5;
        const step = (rr - rp) * (0.75 + 0.5 * hash3(id, seed, 4));
        const px = g === 1 ? 0 : p.x, py = g === 1 ? 0 : p.y;
        const dist = Math.hypot(px, py) + step;
        // grow outward from the centre, bending gently toward the branch's own angle
        const x = Math.cos(a) * dist + j * step * 0.4;
        const y = Math.sin(a) * dist + (hash3(id, seed, 5) - 0.5) * step * 0.4;
        nodes.push({ x, y, a, g, parent: pi, slow: slowEvery > 0 && id % slowEvery === 0 });
        next.push(id);
      }
    }
    level = next;
  }
  chainCache.set(key, nodes);
  return nodes;
}

export function drawChain(c: CanvasRenderingContext2D, o: ChainOpts) {
  const branch = o.branch ?? 2;
  const maxGen = o.maxGen ?? 11;
  const persist = o.persist ?? 2.2;
  const seed = o.seed ?? 1;
  const ink = o.ink ?? CRT_INK;
  const R = o.dot ?? Math.max(1.2, o.r / 90);
  const A = o.alpha ?? 1;
  const nodes = o.layout === 'down'
    ? treeNodes(o.w ?? o.r * 2, o.h ?? o.r * 1.6, branch, maxGen, seed, o.slowEvery ?? 0)
    : chainNodes(o.r, branch, maxGen, seed, o.slowEvery ?? 0);
  const G = Math.max(0, o.gen);
  const ys = o.yScale ?? 1;
  c.save();
  c.translate(o.x, o.y);
  c.lineCap = 'round';
  let newest = 0;
  let total = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    // a slow child arrives late: it hangs 1.5 generations before its branch runs
    const lag = n.slow ? 1.5 : 0;
    const born = n.g + lag; // generation at which the spark reaches this atom
    if (G < born - 1) continue;
    const u = clamp01(G - (born - 1)); // travel progress along the branch into this node
    const age = G - born; // generations since it arrived
    const fade = age > 0 ? Math.exp(-age / persist) : 1;
    const col = n.slow ? ink.slow : ink.fast;
    const ny = n.y * ys;
    if (n.parent >= 0) {
      const p = nodes[n.parent];
      const py = p.y * ys;
      const x1 = p.x + (n.x - p.x) * u, y1 = py + (ny - py) * u;
      c.globalAlpha = A * fade * (n.slow ? 0.45 : 0.6);
      c.strokeStyle = col;
      c.lineWidth = Math.max(0.6, R * (n.g < 4 ? 0.9 : 0.55));
      c.beginPath();
      c.moveTo(p.x, py);
      c.lineTo(x1, y1);
      c.stroke();
      if (u < 1) {
        // the running spark (the neutron in flight)
        glowDot(c, x1, y1, R * (n.slow ? 0.9 : 1.1), col, A);
      }
    }
    if (u >= 1) {
      total++;
      if (age < 1) newest++;
      // the split: a flash when the spark hits the atom, then an afterglow dot
      const flash = Math.exp(-Math.max(0, age) * 5);
      glowDot(c, n.x, ny, R * (1 + 1.6 * flash), col, A * Math.max(fade, 0.15 * fade + flash));
    }
  }
  // past maxGen the tree can't be drawn any more: it fills the screen
  const whiteout = smooth((G - maxGen) / 1.2);
  if (whiteout > 0 && o.layout === 'down') c.translate(0, ((o.h ?? o.r * 1.6) * ys) / 2);
  if (whiteout > 0) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, o.r * 1.4);
    g.addColorStop(0, ink.glow ?? '#FFFFFF');
    g.addColorStop(1, ink.fast);
    c.globalAlpha = A * whiteout;
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, o.r * (0.2 + 1.4 * whiteout), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  return { gen: G, newest, total, whiteout };
}

// ---------------------------------------------------------------- the ledger (100 × 100)
export interface GridOpts {
  x: number;
  y: number;
  /** side of the 100×100 square (px) */
  size: number;
  fill?: number;
  blue?: number;
  lift?: number;
  extra?: number;
  extraIn?: number;
  refill?: number;
  t?: number;
  dim?: number;
  ink?: { fast: string; slow: string };
  alpha?: number;
}

export function gridCount(o: Pick<GridOpts, 'lift' | 'extra' | 'extraIn' | 'fill'>) {
  const lifted = Math.round(SPARKS.slow * clamp01(o.lift ?? 0));
  const extras = Math.round((o.extra ?? 0) * clamp01(o.extraIn ?? 1));
  const filled = Math.round(10000 * clamp01(o.fill ?? 1));
  return Math.max(0, filled - (filled >= 10000 ? lifted : 0) + extras);
}

export function drawGrid(c: CanvasRenderingContext2D, o: GridOpts) {
  const ink = o.ink ?? CRT_INK;
  const S = o.size;
  const cell = S / 100;
  const r = cell * 0.36;
  const fill = clamp01(o.fill ?? 1);
  const blue = clamp01(o.blue ?? 0);
  const lift = clamp01(o.lift ?? 0);
  const refill = clamp01(o.refill ?? 0);
  const dim = 1 - clamp01(o.dim ?? 0);
  const A = (o.alpha ?? 1) * dim;
  const t = o.t ?? 0;
  const rowsOn = fill * 100;
  c.save();
  // the fast ones: one rect per spark (cheap, crisp at any size)
  c.fillStyle = ink.fast;
  for (let row = 0; row < 100; row++) {
    const ra = clamp01(rowsOn - row);
    if (ra <= 0) break;
    for (let col = 0; col < 100; col++) {
      const i = row * 100 + col;
      if (SLOW_SET.has(i)) continue;
      const tw = 0.72 + 0.28 * Math.sin(t * (3 + 4 * hash3(i, 11)) + hash3(i, 12) * 40);
      c.globalAlpha = A * ra * tw;
      c.fillRect(o.x + col * cell + cell / 2 - r, o.y + row * cell + cell / 2 - r, r * 2, r * 2);
    }
  }
  // the 65 slow ones: they turn blue (staggered), then lift away
  for (let k = 0; k < SLOW_CELLS.length; k++) {
    const i = SLOW_CELLS[k];
    const row = Math.floor(i / 100), col = i % 100;
    const ra = clamp01(rowsOn - row);
    if (ra <= 0) continue;
    const bk = smooth((blue * 1.6 - (k / SLOW_CELLS.length) * 0.6) / 1.0);
    const lk = smooth((lift * 1.5 - (k / SLOW_CELLS.length) * 0.5) / 1.0);
    const x = o.x + col * cell + cell / 2;
    const y = o.y + row * cell + cell / 2 - lk * S * 0.35 * (0.6 + 0.4 * hash3(k, 21));
    const a = A * ra * (1 - lk);
    if (bk > 0) {
      glowDot(c, x, y, r * (1 + 1.4 * bk), ink.slow, a * bk);
      if (bk < 1) {
        c.globalAlpha = a * (1 - bk);
        c.fillStyle = ink.fast;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    } else {
      c.globalAlpha = a;
      c.fillStyle = ink.fast;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // the extras: a tail row under the grid, flying up into the holes on refill
  const extra = Math.max(0, Math.round(o.extra ?? 0));
  const extraIn = clamp01(o.extraIn ?? 1);
  const shown = Math.round(extra * extraIn);
  for (let e = 0; e < shown; e++) {
    const hx = o.x + (e % 100) * cell + cell / 2;
    const hy = o.y + S + cell * (2.5 + Math.floor(e / 100) * 1.0);
    let x = hx, y = hy;
    if (refill > 0 && e < SLOW_CELLS.length) {
      const i = SLOW_CELLS[e];
      const tx = o.x + (i % 100) * cell + cell / 2, ty = o.y + Math.floor(i / 100) * cell + cell / 2;
      const u = smooth(refill * 1.4 - (e / SLOW_CELLS.length) * 0.4);
      x = hx + (tx - hx) * u;
      y = hy + (ty - hy) * u - Math.sin(u * Math.PI) * S * 0.06;
    }
    glowDot(c, x, y, r * 1.1, ink.fast, A);
  }
  c.restore();
  return { count: gridCount(o) };
}

// ---------------------------------------------------------------- fast fly, slow hang
export interface BurstOpts {
  x: number;
  y: number;
  r: number;
  /** seconds since the split */
  t: number;
  n?: number;
  slowN?: number;
  /** seconds the slow ones hang */
  hang?: number;
  /** seconds a fast spark takes to cross r (on screen; really a millionth of a second) */
  fly?: number;
  seed?: number;
  ink?: { fast: string; slow: string };
  dot?: number;
  alpha?: number;
}
export function drawBurst(c: CanvasRenderingContext2D, o: BurstOpts) {
  const n = o.n ?? 160;
  const slowN = o.slowN ?? 6;
  const hang = o.hang ?? 2;
  const fly = o.fly ?? 0.35;
  const ink = o.ink ?? CRT_INK;
  const R = o.dot ?? Math.max(1.2, o.r / 70);
  const A = o.alpha ?? 1;
  const seed = o.seed ?? 3;
  if (o.t < 0) return;
  c.save();
  for (let i = 0; i < n + slowN; i++) {
    const slow = i >= n;
    const a = hash3(i, seed, 1) * Math.PI * 2;
    const reach = o.r * (0.55 + 0.45 * hash3(i, seed, 2));
    const t0 = slow ? hang * (0.85 + 0.3 * hash3(i, seed, 3)) : 0;
    const u = (o.t - t0) / (fly * (0.8 + 0.4 * hash3(i, seed, 4)));
    const col = slow ? ink.slow : ink.fast;
    if (u < 0) {
      // hanging: a slow spark glows in place, breathing
      const jx = Math.cos(a) * R * 7 * (0.4 + 0.6 * hash3(i, seed, 5)), jy = Math.sin(a) * R * 7 * (0.4 + 0.6 * hash3(i, seed, 5));
      glowDot(c, o.x + jx, o.y + jy, R * (1.5 + 0.25 * Math.sin(o.t * 5 + i)), col, A);
      continue;
    }
    const d = reach * Math.min(1, u);
    const x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d;
    // the phosphor holds the track: a long fading trail behind each head
    const fade = u > 1 ? Math.exp(-(u - 1) * 0.55) : 1;
    const tail = Math.min(d, reach * 0.7);
    const g = c.createLinearGradient(x - Math.cos(a) * tail, y - Math.sin(a) * tail, x, y);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, col);
    c.globalAlpha = A * 0.55 * fade;
    c.strokeStyle = g;
    c.lineWidth = R * 0.7;
    c.beginPath();
    c.moveTo(x - Math.cos(a) * tail, y - Math.sin(a) * tail);
    c.lineTo(x, y);
    c.stroke();
    glowDot(c, x, y, R, col, A * Math.max(fade, 0));
  }
  c.restore();
}

// ---------------------------------------------------------------- a chain over generations
export interface TrackOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  k: number;
  gens: number;
  span?: number;
  gain?: number;
  n0?: number;
  ink?: { fast: string; slow: string };
  alpha?: number;
  /** draw as a column of dots per generation (true) or a line (false) */
  dots?: boolean;
}
export function drawTrack(c: CanvasRenderingContext2D, o: TrackOpts) {
  const span = o.span ?? 40;
  const gain = o.gain ?? 1;
  const ink = o.ink ?? CRT_INK;
  const A = o.alpha ?? 1;
  const kVis = 10000 + (o.k - 10000) * gain;
  const yOf = (n: number) => o.y + o.h / 2 - Math.log2(Math.max(1e-6, n)) * (o.h * 0.25);
  const G = Math.max(0, Math.min(o.gens, span));
  c.save();
  c.strokeStyle = ink.fast;
  c.lineWidth = Math.max(1, o.h / 60);
  c.globalAlpha = A;
  c.beginPath();
  for (let g = 0; g <= G; g += 0.25) {
    const n = population(kVis, g, o.n0 ?? 1);
    const x = o.x + (g / span) * o.w;
    const y = Math.max(o.y, Math.min(o.y + o.h, yOf(n)));
    if (g === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  const nHead = population(kVis, G, o.n0 ?? 1);
  glowDot(c, o.x + (G / span) * o.w, Math.max(o.y, Math.min(o.y + o.h, yOf(nHead))), Math.max(2, o.h / 30), ink.fast, A);
  c.restore();
  return { n: population(o.k, G, o.n0 ?? 1) };
}

// ---------------------------------------------------------------- 3D sparks
export interface CloudOpts {
  count: number;
  /** where slot i starts its cycle-th life; rnd() gives deterministic numbers in [0,1) */
  origin: (i: number, cycle: number, rnd: () => number, out: THREE.Vector3) => void;
  /** fraction of slots that are slow (default 0.08: more than 65 in 10,000 so they read; say so if it matters) */
  slowFrac?: number;
  /** travel speed of a fast spark (world units per tau-second, default 0.5) */
  speed?: number;
  /** world size of a spark (default 0.01) */
  size?: number;
  /** a fast spark's life (tau seconds, default 0.22) */
  fastLife?: number;
  /** how long a slow spark hangs before it flies (default 1.4) */
  slowHang?: number;
  fastColor?: THREE.ColorRepresentation;
  slowColor?: THREE.ColorRepresentation;
}

export interface CloudPose {
  tau?: number;
  alive?: (p: THREE.Vector3, t: number) => number;
  gain?: (p: THREE.Vector3, t: number) => number;
  intensity?: number;
}

export class SparkCloud {
  readonly points: THREE.Points;
  readonly positions: Float32Array;
  private bright: Float32Array;
  private kind: Float32Array;
  private geo: THREE.BufferGeometry;
  private mat: THREE.ShaderMaterial;
  private o: Required<Omit<CloudOpts, 'origin'>> & Pick<CloudOpts, 'origin'>;
  private tmp = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor(cin: Cinema, o: CloudOpts) {
    this.o = {
      slowFrac: 0.08,
      speed: 0.5,
      size: 0.01,
      fastLife: 0.22,
      slowHang: 1.4,
      fastColor: PC.label,
      slowColor: PC.slow,
      ...o,
    };
    const n = o.count;
    this.positions = new Float32Array(n * 3);
    this.bright = new Float32Array(n);
    this.kind = new Float32Array(n);
    for (let i = 0; i < n; i++) this.kind[i] = hash3(i, 77, 1) < this.o.slowFrac ? 1 : 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('bright', new THREE.BufferAttribute(this.bright, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('kind', new THREE.BufferAttribute(this.kind, 1));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...cin.lensUniforms,
        uSize: { value: this.o.size },
        uGain: { value: 1 },
        uFast: { value: new THREE.Color(this.o.fastColor) },
        uSlow: { value: new THREE.Color(this.o.slowColor) },
      },
      vertexShader: /* glsl */ `
        attribute float bright; attribute float kind;
        uniform float uSize, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj;
        varying float vB; varying float vK; varying float vSoft;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 mv = uBaseView * wp;
          gl_Position = uBaseProj * mv;
          float z = max(0.02, -mv.z);
          float core = uSize * (0.6 + 0.6 * clamp(bright, 0.0, 3.0)) * uPxH * uBaseProj[1][1] * 0.5 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 96.0);
          vB = bright * clamp((core*core)/(size*size), 0.03, 1.0);
          vK = kind;
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          if (bright <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFast, uSlow; uniform float uGain;
        varying float vB; varying float vK; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
          float core = exp(-r*r*7.0); float halo = exp(-r*r*2.2) * 0.35;
          float f = mix(core + halo, 0.8 * (1.0 - smoothstep(0.85, 1.0, r)), vSoft);
          vec3 col = mix(uFast, uSlow, vK);
          gl_FragColor = vec4(col * f * vB * uGain * 4.0, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }

  update(t: number, p: CloudPose = {}) {
    const o = this.o;
    const tau = p.tau ?? t;
    const n = o.count;
    const P = this.positions, B = this.bright;
    const tmp = this.tmp, dir = this.dir;
    for (let i = 0; i < n; i++) {
      const slow = this.kind[i] > 0.5;
      const life = slow ? o.slowHang + o.fastLife * 1.5 : o.fastLife * (0.7 + 0.6 * hash3(i, 5));
      const phase = hash3(i, 6) * life;
      const local = tau + phase;
      const cycle = Math.floor(local / life);
      const u = local - cycle * life; // seconds into this life
      let s = (hash3(i, cycle, 101) * 4294967296) | 0;
      const rnd = () => {
        s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) | 0;
        return ((s >>> 0) % 1000003) / 1000003;
      };
      o.origin(i, cycle, rnd, tmp);
      // a direction for this life
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
      dir.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      let b: number;
      if (slow) {
        const fly = Math.max(0, u - o.slowHang);
        tmp.addScaledVector(dir, fly * o.speed);
        b = u < o.slowHang ? 0.55 + 0.15 * Math.sin(u * 6 + i) : 1 - fly / (o.fastLife * 1.5);
      } else {
        tmp.addScaledVector(dir, u * o.speed);
        const x = u / life;
        b = Math.min(1, x * 8) * (1 - x * x);
      }
      if (p.alive) b *= clamp01(p.alive(tmp, t));
      if (p.gain && b > 0) b *= Math.max(0, p.gain(tmp, t));
      P[i * 3] = tmp.x;
      P[i * 3 + 1] = tmp.y;
      P[i * 3 + 2] = tmp.z;
      B[i] = Math.max(0, b);
    }
    this.mat.uniforms.uGain.value = p.intensity ?? 1;
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.bright as THREE.BufferAttribute).needsUpdate = true;
  }
}
