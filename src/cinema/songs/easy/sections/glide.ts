import { clamp01 } from '../../../kit/anim.ts';

/**
 * A camera move's share done at u (0..1): its speed eases up over the first share aIn, holds, and eases down over the
 * last share aOut (raised-cosine ramps; aIn + aOut <= 1). Its peak speed is 1 / (1 - (aIn + aOut) / 2) of its mean
 * (a smoothstep's and an ease-in-out cubic's are 1.5), so for the same move in the same time a short-ramped glide
 * peaks lower; a long ease-in lets another move (a line-up) finish before this one runs at full speed (No. 01's slow
 * moves: the pre crane, the intro push, ch2's pull-back; mv-01s, 2026-10-26).
 */
export function glide(u: number, aIn: number, aOut = aIn) {
  const x = clamp01(u);
  const vmax = 1 / (1 - (aIn + aOut) / 2);
  const ramp = (v: number, a: number) => vmax * (v / 2 - (a / (2 * Math.PI)) * Math.sin((Math.PI * v) / a));
  if (x < aIn) return ramp(x, aIn);
  if (x > 1 - aOut) return 1 - ramp(1 - x, aOut);
  return vmax * (aIn / 2 + x - aIn);
}

/**
 * Quintic smootherstep: a move's share done at u (0..1) that starts and ends with no acceleration (no speed kink at
 * either end, and a smooth peak with no corner); its peak speed is 1.875x its mean (an ease-in-out cubic's is 3x, with
 * a corner at the middle), so a move of the same length and time reads calmer (No. 01's cover swing, page 3's pull
 * back, turn 3, shot F; mv7-01, 2026-11-04).
 */
export const ease5 = (u: number) => {
  const x = clamp01(u);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
