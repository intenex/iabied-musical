/**
 * A camera kick that never pops: the impact's envelope rises over KICK_ATTACK s and then decays (tau), instead
 * of jumping to full on the impact's frame (kit/anim.ts hit() starts at 1, which moved the camera a centimetre
 * between two frames: the probe's one-frame POPs at 43.6, 82.2 and 82.8). Use it for every camera shake or
 * drop keyed to an impact; hit() is still right for light and glow flashes.
 */
export const KICK_ATTACK = 0.045;
export const softHit = (t: number, t0: number, tau = 0.12) => (t < t0 ? 0 : (1 - Math.exp(-(t - t0) / KICK_ATTACK)) * Math.exp(-(t - t0) / tau));
