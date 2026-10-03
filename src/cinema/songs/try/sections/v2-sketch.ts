import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { letters, circlePts, linePts, curvePts, wobble, type Sk, type Pts } from './v2-art.ts';

/**
 * The pen's sketches on the card backs (builder C, v2), in card-back cm: x from
 * the hinge side (0) to the outer edge (13.2), y DOWN from the top (0 → 6.3).
 * They sit inside the patch's stitch ring (centre (9.85, 3.15), r 2.9). Each
 * item draws its strokes in order over [t0, t1]; the base drawing is already
 * on the card (t0 = t1 = −∞: the engineer drew it before the loss), the marks
 * that make the failure draw themselves on the sung words. Words: copy.ts
 * V2.sketch / V2.viking.
 *
 * Tweak a hit: change the word it keys to (T.leaky → T.little) or its LEAD below.
 */
export type ProbeKey = 'observer' | 'climate' | 'polar' | 'viking';

/** where each sketch sits */
export const RING = { x: 9.85, y: 3.15, r: 2.9 };
const PRE = -1e9; // already drawn
const S = 0.27; // label cap height (cm)

const drop = (x: number, y: number, s: number): Pts => {
  // a teardrop, point up (card y runs down)
  const pts: Pts = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pts.push([x + Math.sin(a) * Math.sin(a / 2) * s * 0.75, y - Math.cos(a) * s]);
  }
  return pts;
};
const starburst = (x: number, y: number, r0: number, r1: number, n: number, seed = 1): Pts[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + 0.2 * Math.sin(i * 7.1 + seed);
    const k = 0.75 + 0.35 * Math.abs(Math.sin(i * 3.3 + seed));
    return linePts(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1 * k, y + Math.sin(a) * r1 * k);
  });
const cloud = (cx: number, cy: number, w: number, h: number): Pts => {
  const pts: Pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * w / 2, y0 = cy + Math.sin(a0) * h / 2;
    const x1 = cx + Math.cos(a1) * w / 2, y1 = cy + Math.sin(a1) * h / 2;
    const am = (a0 + a1) / 2;
    const bx = cx + Math.cos(am) * w * 0.68, by = cy + Math.sin(am) * h * 0.72;
    curvePts([x0, y0], [bx, by], [bx, by], [x1, y1], 8).forEach((p, k) => (k || !i ? pts.push(p) : 0));
  }
  return pts;
};

export function probeSketches(k: ProbeKey, T: V2Times): Sk[] {
  if (k === 'observer') {
    const L = V2.sketch.observer;
    const vx = 9.85, vy = 2.6;
    return [
      // the fuel line through a valve (drawn before the loss)
      {
        t0: PRE, t1: PRE,
        pts: [
          wobble(linePts(7.25, vy - 0.17, vx - 0.36, vy - 0.17), 0.01, 1), wobble(linePts(7.25, vy + 0.17, vx - 0.36, vy + 0.17), 0.01, 2),
          wobble(linePts(vx + 0.36, vy - 0.17, 12.45, vy - 0.17), 0.01, 3), wobble(linePts(vx + 0.36, vy + 0.17, 12.45, vy + 0.17), 0.01, 4),
          [[vx - 0.36, vy - 0.34], [vx, vy], [vx - 0.36, vy + 0.34], [vx - 0.36, vy - 0.34]],
          [[vx + 0.36, vy - 0.34], [vx, vy], [vx + 0.36, vy + 0.34], [vx + 0.36, vy - 0.34]],
          linePts(vx, vy, vx, vy - 0.75), linePts(vx - 0.32, vy - 0.75, vx + 0.32, vy - 0.75),
          ...letters(L.line, 7.35, vy - 0.42, S),
          ...letters(L.valve, vx + 0.5, vy - 0.62, S),
        ],
      },
      // drips on "leaky … little … valve"
      { t0: T.leaky, t1: T.leaky + 0.12, color: 'blue', w: 0.045, pts: [drop(vx, vy + 0.75, 0.18)] },
      { t0: T.little, t1: T.little + 0.12, color: 'blue', w: 0.045, pts: [drop(vx + 0.05, vy + 1.35, 0.2)] },
      { t0: T.valve, t1: T.valve + 0.12, color: 'blue', w: 0.045, pts: [drop(vx - 0.03, vy + 2.0, 0.22)] },
      { t0: T.valve + 0.05, t1: T.valve + 0.32, color: 'blue', pts: [...letters(L.leak, vx + 0.45, vy + 1.55, S)] },
      // "boom": the rupture
      { t0: T.boom, t1: T.boom + 0.12, color: 'red', w: 0.055, pts: starburst(vx, vy, 0.42, 1.05, 11, 2) },
      { t0: T.boom + 0.08, t1: T.boom + 0.32, color: 'red', w: 0.05, pts: letters(L.burst, vx, vy + 2.95, 0.34, { align: 'center' }) },
    ];
  }
  if (k === 'climate') {
    const L = V2.sketch.climate;
    const mx = 11.0, my = 3.35, mr = 0.95;
    const atm: Pts[] = [];
    for (let i = 0; i < 28; i++) atm.push(circlePts(mx, my, mr + 0.33, (i / 28) * Math.PI * 2, ((i + 0.55) / 28) * Math.PI * 2, 4));
    const start: [number, number] = [7.3, 1.05];
    // planned: passes outside the air; actual: ×4.45 lower, into it, then two fates
    const planned = curvePts(start, [8.6, 0.9], [10.0, 1.4], [mx, my - 1.85], 32).concat(curvePts([mx, my - 1.85], [11.8, my - 1.85], [12.4, my - 1.6], [12.7, my - 1.2], 12).slice(1));
    const dive: [number, number] = [mx - 0.25, my - 1.12];
    const actual = curvePts(start, [8.5, 1.3], [9.6, 2.0], dive, 32);
    const burned = curvePts(dive, [mx + 0.25, my - 1.1], [mx + 0.5, my - 0.95], [mx + 0.55, my - 0.72], 12);
    const skipped = curvePts(dive, [mx + 0.5, my - 1.3], [mx + 1.2, my - 1.9], [12.75, 0.55], 16);
    return [
      { t0: PRE, t1: PRE, pts: [wobble(circlePts(mx, my, mr, 0, Math.PI * 2, 64), 0.008, 5), ...letters(L.mars, mx, my + 0.13, 0.25, { align: 'center' })] },
      { t0: PRE, t1: PRE, w: 0.03, pts: atm },
      // "pounds": the path it flew, in red
      { t0: T.pounds + 0.36, t1: T.not + 0.05, color: 'red', w: 0.05, pts: [actual, ...letters(L.pounds, 7.35, 2.05, 0.25, { rot: 0.28 })] },
      // "metric": the path it should have flown, in blue
      { t0: T.metric, t1: T.metric + 0.32, color: 'blue', w: 0.045, pts: [planned, ...letters(L.metric, 7.4, 0.72, 0.25)] },
      { t0: T.metric + 0.28, t1: T.burned, color: 'ink', w: 0.03, pts: [linePts(9.5, 1.32, 9.5, 1.95), linePts(9.42, 1.42, 9.5, 1.32), linePts(9.58, 1.42, 9.5, 1.32), ...letters(L.factor, 9.62, 1.85, 0.2)] },
      // "burned … bounced": two fates
      { t0: T.burned, t1: T.burned + 0.2, color: 'red', w: 0.05, pts: [burned, ...starburst(mx + 0.55, my - 0.72, 0.06, 0.24, 7, 4)] },
      { t0: T.burned + 0.12, t1: T.burned + 0.36, color: 'red', pts: [linePts(mx + 0.7, my - 0.6, mx + 1.05, my + 1.3), ...letters(L.burned, 12.75, my + 1.75, S, { align: 'right' })] },
      { t0: T.bounced, t1: T.bounced + 0.24, color: 'red', w: 0.045, dash: [0.12, 0.09], pts: [skipped] },
      { t0: T.bounced + 0.14, t1: T.bounced + 0.4, color: 'red', pts: letters(L.skipped, 12.7, 0.45, S, { align: 'right' }) },
    ];
  }
  if (k === 'polar') {
    const L = V2.sketch.polar;
    const lx = 9.7, ly = 1.95; // the deck's centre
    const gy = 5.15;
    const deck: Pts = [[lx - 0.7, ly - 0.2], [lx + 0.7, ly - 0.2], [lx + 0.9, ly + 0.12], [lx + 0.7, ly + 0.42], [lx - 0.7, ly + 0.42], [lx - 0.9, ly + 0.12], [lx - 0.7, ly - 0.2]];
    const legs: Pts[] = [linePts(lx - 0.65, ly + 0.42, lx - 1.15, ly + 1.35), linePts(lx + 0.65, ly + 0.42, lx + 1.15, ly + 1.35), linePts(lx, ly + 0.42, lx, ly + 1.4)];
    const pads: Pts[] = [linePts(lx - 1.35, ly + 1.37, lx - 0.95, ly + 1.37), linePts(lx + 0.95, ly + 1.37, lx + 1.35, ly + 1.37), linePts(lx - 0.2, ly + 1.42, lx + 0.2, ly + 1.42)];
    const nozzle: Pts = [[lx - 0.15, ly + 0.42], [lx - 0.22, ly + 0.66], [lx + 0.22, ly + 0.66], [lx + 0.15, ly + 0.42]];
    const flame: Pts = [[lx - 0.18, ly + 0.7], [lx - 0.08, ly + 1.05], [lx, ly + 0.92], [lx + 0.08, ly + 1.12], [lx + 0.18, ly + 0.7]];
    const hatch: Pts[] = [];
    for (let x = 7.3; x < 12.4; x += 0.28) hatch.push(linePts(x, gy + 0.04, x - 0.22, gy + 0.32));
    const shakes = (x: number, y: number, s: number): Pts[] => [0, 1, 2].map((j) => circlePts(x + s * (0.18 + j * 0.13), y, 0.12 + j * 0.06, -0.7, 0.7, 6));
    return [
      { t0: PRE, t1: PRE, pts: [deck, ...legs, ...pads, nozzle, wobble(linePts(7.25, gy, 12.45, gy), 0.012, 9), ...letters(L.ground, 12.4, gy + 0.72, 0.25, { align: 'right' })] },
      { t0: PRE, t1: PRE, w: 0.028, pts: hatch },
      { t0: PRE, t1: PRE, color: 'red', w: 0.035, pts: [flame] },
      // "shaky": the legs shudder
      { t0: T.shaky, t1: T.shaky + 0.25, w: 0.03, pts: [...shakes(lx - 1.2, ly + 1.0, -1), ...shakes(lx + 1.2, ly + 1.0, 1)] },
      // "thought": it thinks it has landed
      { t0: T.thought, t1: T.thought + 0.35, pts: [circlePts(lx + 1.05, ly - 0.32, 0.06), circlePts(lx + 1.3, ly - 0.5, 0.09), cloud(lx + 2.05, ly - 0.72, 1.7, 0.66), ...letters(L.thought, lx + 2.05, ly - 0.58, 0.28, { align: 'center' })] },
      // "touched": the engine goes off, still in the air
      { t0: T.touched, t1: T.touched + 0.16, color: 'red', w: 0.05, pts: [linePts(lx - 0.35, ly + 0.66, lx + 0.35, ly + 1.2), linePts(lx + 0.35, ly + 0.66, lx - 0.35, ly + 1.2)] },
      { t0: T.touched + 0.06, t1: T.touched + 0.32, color: 'red', pts: [linePts(lx - 0.4, ly + 0.95, 8.55, ly + 1.55), ...letters(L.engine, 7.3, ly + 1.95, 0.24)] },
      { t0: T.touched + 0.1, t1: T.ground - 0.02, color: 'blue', w: 0.035, pts: [linePts(lx + 1.75, ly + 1.45, lx + 1.75, gy - 0.05), linePts(lx + 1.62, ly + 1.6, lx + 1.75, ly + 1.45), linePts(lx + 1.88, ly + 1.6, lx + 1.75, ly + 1.45), linePts(lx + 1.62, gy - 0.2, lx + 1.75, gy - 0.05), linePts(lx + 1.88, gy - 0.2, lx + 1.75, gy - 0.05), ...letters(L.air, lx + 1.6, ly + 2.55, 0.2, { align: 'right' })] },
      // "ground": it falls
      { t0: T.ground, t1: T.ground + 0.18, color: 'red', w: 0.045, dash: [0.1, 0.08], pts: [linePts(lx, ly + 1.5, lx, gy - 0.1)] },
      { t0: T.ground + 0.15, t1: T.ground + 0.28, color: 'red', w: 0.055, pts: starburst(lx, gy - 0.05, 0.08, 0.45, 9, 6) },
    ];
  }
  // viking: the lander and its mast (the 3D cut-out dish pivots at the top of the mast)
  const lx = 9.4, ly = 3.6;
  const L = V2.viking;
  return [
    {
      t0: PRE, t1: PRE,
      pts: [
        [[lx - 0.95, ly - 0.25], [lx + 0.95, ly - 0.25], [lx + 0.75, ly + 0.35], [lx - 0.75, ly + 0.35], [lx - 0.95, ly - 0.25]],
        linePts(lx - 0.7, ly + 0.35, lx - 1.3, ly + 1.3), linePts(lx + 0.7, ly + 0.35, lx + 1.3, ly + 1.3),
        linePts(lx - 1.5, ly + 1.32, lx - 1.1, ly + 1.32), linePts(lx + 1.1, ly + 1.32, lx + 1.5, ly + 1.32),
        linePts(lx + 0.3, ly - 0.25, lx + 0.65, ly - 1.75),
        ...letters(L.dish, 11.3, 1.25, 0.24),
        linePts(11.25, 1.18, lx + 0.95, ly - 1.75),
      ],
    },
  ];
}

/** the Viking dish's pivot on the card back (card cm), at the top of the drawn mast */
export const VIKING_DISH = { x: 9.4 + 0.65, y: 3.6 - 1.75 };
