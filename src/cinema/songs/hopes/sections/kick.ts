import * as THREE from 'three';

/**
 * The camera's kick on an impact (the whole-film camera pass, mv-cam-a, 2026-10-26).
 *
 * Every stamp slam used kit shake() (noise in three directions, 3-12 mm) or a hit() drop, scaled by the stamp's
 * impulse, which is at full on the impact's frame: the camera jumped in one frame (the probe's POPs at 29.9 v1,
 * 51.9 v2, 65.8 v3, 79.2 v4, 92.7 chorus E, 107.2/111.2 patter, 181.7 coda) and then wobbled. Now each slam is one
 * small dip that eases in from rest, bottoms out KICK_RISE s after the impact and settles (gone by ~4 x KICK_RISE):
 * no one-frame jump, no wobble. (kit softHit() still starts at its full slope on the impact's frame: at 30 fps its
 * 0.08 s attack is two frames, so a dip driven by it still kinked in the probe; this pulse starts flat.)
 * The tube's thunks and the letters' landings get no kick at all (they're light).
 */
/** s from the impact to the bottom of the dip */
export const KICK_RISE = 0.15;

/** the kick's envelope `after` s after the impact: 0 before it, rising from rest to 1 at KICK_RISE, then settling
 *  (0.26 at 2.5 x, 0.04 at 4 x); `after` is a stamp's SlamState.after */
export function kickEnv(after: number, rise = KICK_RISE) {
  if (after <= 0) return 0;
  const x = after / rise;
  return x * x * Math.exp(2 * (1 - x));
}

/** the kick's envelope for an impact at t0 */
export const kickAt = (t: number, t0: number, rise = KICK_RISE) => kickEnv(t - t0, rise);

/** one dip straight down, k x amt m (k from kickEnv / kickAt; amt is the dip's depth at its bottom) */
export const kickDip = (k: number, amt: number) => new THREE.Vector3(0, -k * amt, 0);
