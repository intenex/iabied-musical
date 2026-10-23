/**
 * The stamp's slams and lifts are the fastest things in the film (the die drops in two frames and lifts in a few):
 * under a normal shutter the eight sub-frames show as separate see-through copies of the brass (the polish pass,
 * mv-07). Around every slam the shutter closes down to SLAM_SHUTTER, so the drop reads as one crisp, slightly
 * blurred stamp. Use it in each section's `shutter` with the slam times it stamps on.
 */
/** the shutter (fraction of a frame) around a slam, and the window it covers (s before the slam, s after) */
export const SLAM_SHUTTER = 0.12;
export const SLAM_WINDOW = [0.3, 0.75] as const;

/** SLAM_SHUTTER while t is near any of the slams, else `base` */
export function slamShutter(t: number, slams: number[], base: number, window: readonly [number, number] = SLAM_WINDOW) {
  for (const s of slams) if (t > s - window[0] && t < s + window[1]) return SLAM_SHUTTER;
  return base;
}
