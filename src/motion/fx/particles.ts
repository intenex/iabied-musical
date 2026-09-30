import { C, rgba } from '../palette.ts';
import { clamp, hash, TAU } from '../math.ts';

// Deterministic particle systems: every particle's state is a closed-form
// function of (seed, index, age). No simulation state, fully seekable.

export interface BurstOpts {
  n?: number;
  speed?: number; // units/s
  spread?: number; // radians (TAU = all directions)
  dir?: number; // radians
  gravity?: number;
  drag?: number; // 0..1 per second-ish
  life?: number; // seconds
  size?: number;
  color?: string;
  hot?: string;
  streak?: number; // motion-blur length in seconds of travel
  seed?: number;
}

/** spark burst emitted at t0 from (x,y). Draw on the glow layer. */
export function sparks(c: CanvasRenderingContext2D, x: number, y: number, t: number, t0: number, o: BurstOpts = {}) {
  const age = t - t0;
  const life = o.life ?? 0.9;
  if (age < 0 || age > life * 1.6) return;
  const n = o.n ?? 70;
  const sp = o.speed ?? 900;
  const spread = o.spread ?? TAU;
  const dir = o.dir ?? -Math.PI / 2;
  const g = o.gravity ?? 900;
  const drag = o.drag ?? 2.2;
  const seed = o.seed ?? 1;
  const streak = o.streak ?? 0.035;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const L = life * (0.35 + 0.65 * hash(seed, i, 1));
    if (age > L) continue;
    const a = dir + (hash(seed, i, 2) - 0.5) * spread;
    const v = sp * (0.25 + 0.75 * Math.pow(hash(seed, i, 3), 0.6));
    // position with exponential drag: x = v/k (1 - e^-kt)
    const k = drag;
    const pos = (tt: number) => {
      const d = (1 - Math.exp(-k * tt)) / k;
      return [x + Math.cos(a) * v * d, y + Math.sin(a) * v * d + 0.5 * g * tt * tt] as const;
    };
    const [px, py] = pos(age);
    const [qx, qy] = pos(Math.max(0, age - streak));
    const f = 1 - age / L;
    const w = (o.size ?? 2.2) * (0.5 + f);
    c.strokeStyle = rgba(i % 3 === 0 ? o.hot ?? C.cherenkovHot : o.color ?? C.cherenkov, clamp(f * 1.2));
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(qx, qy);
    c.lineTo(px, py);
    c.stroke();
  }
  c.restore();
}

/** slow drifting embers / dust motes filling a rect, looping forever */
export function embers(
  c: CanvasRenderingContext2D,
  t: number,
  o: { x: number; y: number; w: number; h: number; n?: number; seed?: number; color?: string; rise?: number; size?: number; alpha?: number },
) {
  const n = o.n ?? 120;
  const seed = o.seed ?? 3;
  const rise = o.rise ?? 40;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const period = o.h / rise;
    const ph = (t / period + hash(seed, i, 1)) % 1;
    const px = o.x + hash(seed, i, 2) * o.w + Math.sin(t * (0.3 + hash(seed, i, 3)) + i) * 18;
    const py = o.y + o.h - ph * o.h;
    const tw = 0.5 + 0.5 * Math.sin(t * (2 + 3 * hash(seed, i, 4)) + i * 1.7);
    const a = (o.alpha ?? 0.8) * Math.sin(ph * Math.PI) * (0.3 + 0.7 * tw);
    const r = (o.size ?? 1.6) * (0.5 + hash(seed, i, 5));
    c.fillStyle = rgba(o.color ?? C.cherenkovMist, a);
    c.beginPath();
    c.arc(px, py, r, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** expanding shockwave ring */
export function shockwave(c: CanvasRenderingContext2D, x: number, y: number, t: number, t0: number, o: { r?: number; dur?: number; color?: string; width?: number } = {}) {
  const age = t - t0;
  const dur = o.dur ?? 0.7;
  if (age < 0 || age > dur) return;
  const p = age / dur;
  const e = 1 - Math.pow(1 - p, 3);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = rgba(o.color ?? C.cherenkov, (1 - p) * 0.9);
  c.lineWidth = (o.width ?? 6) * (1 - p) + 0.5;
  c.beginPath();
  c.arc(x, y, (o.r ?? 600) * e, 0, TAU);
  c.stroke();
  c.strokeStyle = rgba(C.cherenkovHot, (1 - p) * 0.6);
  c.lineWidth = 1;
  c.beginPath();
  c.arc(x, y, (o.r ?? 600) * e * 0.92, 0, TAU);
  c.stroke();
  c.restore();
}

/** god rays radiating from a point (additive) */
export function rays(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  o: { n?: number; len?: number; width?: number; alpha?: number; seed?: number; spin?: number; color?: string } = {},
) {
  const n = o.n ?? 36;
  const len = o.len ?? 1600;
  const seed = o.seed ?? 5;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.translate(x, y);
  c.rotate(t * (o.spin ?? 0.03));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (hash(seed, i) - 0.5) * 0.12;
    const w = (o.width ?? 0.035) * (0.3 + hash(seed, i, 2));
    const L = len * (0.4 + 0.6 * hash(seed, i, 3));
    const flick = 0.55 + 0.45 * Math.sin(t * (1 + hash(seed, i, 4) * 3) + i);
    const g = c.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    g.addColorStop(0, rgba(o.color ?? C.cherenkov, (o.alpha ?? 0.18) * flick));
    g.addColorStop(1, rgba(o.color ?? C.cherenkov, 0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L);
    c.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** anamorphic lens flare: horizontal streak + ghosts toward frame center */
export function flare(c: CanvasRenderingContext2D, x: number, y: number, cx: number, cy: number, k: number, o: { width?: number; color?: string } = {}) {
  if (k <= 0.01) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  const W = (o.width ?? 1400) * (0.6 + 0.4 * k);
  const g = c.createLinearGradient(x - W, y, x + W, y);
  g.addColorStop(0, rgba(C.cherenkovDeep, 0));
  g.addColorStop(0.5, rgba(o.color ?? C.cherenkovMist, 0.55 * k));
  g.addColorStop(1, rgba(C.cherenkovDeep, 0));
  c.fillStyle = g;
  c.fillRect(x - W, y - 1.5 - 2 * k, W * 2, 3 + 4 * k);
  const g2 = c.createLinearGradient(x - W * 0.5, y, x + W * 0.5, y);
  g2.addColorStop(0, rgba(C.cherenkovHot, 0));
  g2.addColorStop(0.5, rgba(C.cherenkovHot, 0.7 * k));
  g2.addColorStop(1, rgba(C.cherenkovHot, 0));
  c.fillStyle = g2;
  c.fillRect(x - W * 0.5, y - 0.8, W, 1.6);
  // ghosts
  const dx = cx - x;
  const dy = cy - y;
  const ghosts = [0.35, 0.62, 1.1, 1.45, 1.8];
  ghosts.forEach((f, i) => {
    const gx = x + dx * f;
    const gy = y + dy * f;
    const r = [26, 60, 14, 90, 40][i] * (0.6 + k * 0.6);
    const rg = c.createRadialGradient(gx, gy, 0, gx, gy, r);
    rg.addColorStop(0, rgba(C.cherenkov, 0));
    rg.addColorStop(0.75, rgba(C.cherenkov, 0.08 * k));
    rg.addColorStop(1, rgba(C.cherenkov, 0));
    c.fillStyle = rg;
    c.beginPath();
    c.arc(gx, gy, r, 0, TAU);
    c.fill();
  });
  // core
  const core = c.createRadialGradient(x, y, 0, x, y, 120 * k);
  core.addColorStop(0, rgba(C.cherenkovHot, 0.9 * k));
  core.addColorStop(0.2, rgba(C.cherenkov, 0.4 * k));
  core.addColorStop(1, rgba(C.cherenkovDeep, 0));
  c.fillStyle = core;
  c.beginPath();
  c.arc(x, y, 120 * k, 0, TAU);
  c.fill();
  c.restore();
}

/** a glowing point of light with halo */
export function orb(c: CanvasRenderingContext2D, x: number, y: number, r: number, k = 1) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, 0, x, y, r * 4);
  g.addColorStop(0, rgba(C.cherenkovHot, k));
  g.addColorStop(0.18, rgba(C.cherenkov, 0.85 * k));
  g.addColorStop(0.5, rgba(C.cherenkovDeep, 0.25 * k));
  g.addColorStop(1, rgba(C.cherenkovDeep, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 4, 0, TAU);
  c.fill();
  c.restore();
}
