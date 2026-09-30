import type { Clock, VideoContext } from '../../motion/video.ts';
import type { Stage } from '../../motion/stage.ts';
import type { Theme } from '../../motion/kit/theme.ts';
import { Growth } from '../../motion/growth.ts';
import { contours, sampleField, type ContourSet } from '../../motion/contours.ts';
import { makeNoise, rng } from '../../motion/math.ts';

export interface F {
  s: Stage;
  c: Clock;
  th: Theme;
  ink: CanvasRenderingContext2D;
  glow: CanvasRenderingContext2D;
  hud: CanvasRenderingContext2D;
  cache: Assets;
  ctx: VideoContext;
}

export interface Assets {
  growthA: Growth;
  growthB: Growth;
  growthC: Growth;
  field: { cols: number; rows: number; data: Float32Array; sets: ContourSet[]; fn: (u: number, v: number) => number };
  path: { u: number; v: number; h: number }[];
  weights: string[];
  dna: string;
}

/**
 * Growths are computed in a normalized square of radius 1000 units centered
 * on the origin, then mapped onto the frame at draw time, so they cover the
 * frame at any aspect ratio.
 */
function discAttractors(seed: number, n: number, r0: number, r1: number, ox = 0, oy = 0) {
  const R = rng(seed);
  const pts: { x: number; y: number }[] = [];
  while (pts.length < n) {
    const x = (R.next() * 2 - 1) * r1;
    const y = (R.next() * 2 - 1) * r1;
    const d = Math.hypot(x - ox, y - oy);
    if (d < r0) continue;
    // denser near the root so the first moments bloom quickly
    const keep = 0.35 + 0.65 * Math.exp(-d / 900);
    if (R.next() < keep) pts.push({ x, y });
  }
  return pts;
}

export function buildAssets(): Assets {
  const growthA = new Growth({
    seed: 11,
    roots: [{ x: 0, y: 0 }],
    attractors: discAttractors(3, 5200, 12, 1150),
    step: 9,
    influence: 110,
    kill: 14,
    maxIter: 260,
    jitter: 0.5,
  });
  const growthB = new Growth({
    seed: 29,
    roots: [{ x: 260, y: -60 }],
    attractors: discAttractors(8, 5600, 10, 1200, 260, -60),
    step: 9,
    influence: 110,
    kill: 14,
    maxIter: 280,
    jitter: 0.55,
  });
  const growthC = new Growth({
    seed: 47,
    roots: [
      { x: 0, y: 0 },
      { x: -700, y: 380 },
      { x: 720, y: -360 },
      { x: -620, y: -420 },
      { x: 640, y: 440 },
    ],
    attractors: discAttractors(19, 7000, 10, 1250),
    step: 9,
    influence: 105,
    kill: 13,
    maxIter: 240,
    jitter: 0.5,
  });

  // loss landscape: a basin with ridges, valleys and a few local minima
  const N = makeNoise(77);
  const fn = (u: number, v: number) => {
    const x = (u - 0.5) * 2;
    const y = (v - 0.5) * 2;
    const basin = 0.55 * ((x - 0.18) ** 2 + (y + 0.08) ** 2);
    const ridges = 0.22 * N.fbm2(x * 1.6 + 3, y * 1.6 - 1, 4) + 0.08 * N.fbm2(x * 4.5, y * 4.5, 3);
    const pit = -0.35 * Math.exp(-((x - 0.2) ** 2 + (y + 0.1) ** 2) * 9);
    return basin + ridges + pit;
  };
  const cols = 130;
  const rows = 90;
  const data = sampleField(cols, rows, fn);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of data) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const levels: number[] = [];
  for (let i = 1; i < 34; i++) levels.push(lo + ((hi - lo) * i) / 34);
  const sets = contours(data, cols, rows, levels);

  // gradient descent path from a high corner
  const path: { u: number; v: number; h: number }[] = [];
  let u = 0.9;
  let v = 0.12;
  const eps = 0.002;
  for (let i = 0; i < 900; i++) {
    const h = fn(u, v);
    path.push({ u, v, h });
    const gu = (fn(u + eps, v) - fn(u - eps, v)) / (2 * eps);
    const gv = (fn(u, v + eps) - fn(u, v - eps)) / (2 * eps);
    const lr = 0.0009 + 0.0022 * Math.exp(-i / 200);
    // a little momentum-y wobble so the trail reads as a search, not a line
    u -= gu * lr + Math.sin(i * 0.9) * 0.0012 * Math.exp(-i / 300);
    v -= gv * lr + Math.cos(i * 1.3) * 0.0012 * Math.exp(-i / 300);
    u = Math.min(0.98, Math.max(0.02, u));
    v = Math.min(0.98, Math.max(0.02, v));
  }

  const R = rng(5);
  const weights: string[] = [];
  for (let i = 0; i < 4000; i++) {
    const w = R.gauss() * 0.6;
    weights.push((w >= 0 ? '+' : '−') + Math.abs(w).toFixed(3));
  }
  const bases = 'ACGT';
  let dna = '';
  for (let i = 0; i < 12000; i++) dna += bases[Math.floor(R.next() * 4)];

  return { growthA, growthB, growthC, field: { cols, rows, data, sets, fn }, path, weights, dna };
}

/** map normalized growth coords onto the frame */
export function growthXf(s: Stage, zoom = 1, ox = 0, oy = 0) {
  const R = (Math.max(s.W, s.H) / 2 / 1000) * 1.05 * zoom;
  return (x: number, y: number): [number, number] => [s.cx + ox + x * R, s.cy + oy + y * R];
}
