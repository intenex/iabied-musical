/**
 * The stamp's slams and lifts are the fastest things in the film (the die drops in two frames and lifts in a few):
 * under a normal shutter the eight sub-frames show as separate see-through copies of the brass (the polish pass,
 * mv-07). Around every slam the shutter closes down to SLAM_SHUTTER, so the drop reads as one crisp, slightly
 * blurred stamp. Use it in each section's `shutter` with the slam times it stamps on.
 */
/** the shutter (fraction of a frame) around a slam, and the window it covers (s before the slam, s after) */
export const SLAM_SHUTTER = 0.12;
export const SLAM_WINDOW = [0.3, 0.75] as const;

/**
 * THE DROP (round 8; `?slamdrop=0` shows SLAM_SHUTTER through it). The die ends its drop at 6 to 14 m/s (hc-stamp.ts
 * slam(): hover 0.3-0.5 m in 0.07-0.14 s), so even SLAM_SHUTTER's 4 ms held eight sub-frames 3 to 7 mm apart: the one
 * frame that catches the press in the air showed it as a ladder of see-through copies (29.90, 51.90, 79.20, 97.83).
 * From `before` s ahead of a slam to `after` s past it the shutter closes to `shutter`: under 1 ms, the copies within
 * a millimetre or so of each other, one crisp press in the air.
 */
export const SLAM_DROP = { shutter: 0.015, before: 0.16, after: 0.02 };
const SLAM_DROP_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('slamdrop') !== '0';

/** SLAM_SHUTTER while t is near any of the slams (SLAM_DROP.shutter through the drop itself), else `base` */
export function slamShutter(t: number, slams: number[], base: number, window: readonly [number, number] = SLAM_WINDOW) {
  for (const s of slams) if (t > s - window[0] && t < s + window[1]) return SLAM_DROP_ON && t > s - SLAM_DROP.before && t < s + SLAM_DROP.after ? SLAM_DROP.shutter : SLAM_SHUTTER;
  return base;
}
