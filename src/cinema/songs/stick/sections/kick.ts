import * as THREE from 'three';
import { accent } from '../../../heroes/ps-talk.ts';

/**
 * A camera kick that never pops: the impact's envelope rises over KICK_ATTACK s and then decays (tau), instead
 * of jumping to full on the impact's frame (kit/anim.ts hit() starts at 1, which moved the camera a centimetre
 * between two frames: the probe's one-frame POPs at 43.6, 82.2 and 82.8). Use it for every camera shake or
 * drop keyed to an impact; hit() is still right for light and glow flashes.
 */
export const KICK_ATTACK = 0.08;
export const softHit = (t: number, t0: number, tau = 0.12) => (t < t0 ? 0 : (1 - Math.exp(-(t - t0) / KICK_ATTACK)) * Math.exp(-(t - t0) / tau));

/** One soft camera dip on an impact (it replaces every handheld shake() on a hit, which wobbled the frame 1-2 cm
 *  in a few directions for half a second): the camera eases down `amt` m from `lead` s before the impact, peaks
 *  `rise` s after that start and settles (ps-talk accent(): 0.54 of the dip at 2 x rise, 0.04 at 4 x), no wobble,
 *  no pop. Several impacts: one dip each, summed and capped at one dip's depth. */
export type Dip = { amt: number; lead: number; rise: number };
export function dip(t: number, at: number | readonly number[], D: Dip) {
  const ts = typeof at === 'number' ? [at] : at;
  let k = 0;
  for (const a of ts) k += accent(t - (a - D.lead), D.rise);
  return new THREE.Vector3(0, -Math.min(1, k) * D.amt, 0);
}
