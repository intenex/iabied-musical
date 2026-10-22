import * as THREE from 'three';

/**
 * CALM CAMERAS for No. 10 (the music-video polish pass, 2026-10-23). The user's rule: a camera holds still within
 * a shot, or makes one slow, eased, motivated move; the subject moves inside a still frame. These helpers replace
 * cameras that rode a moving subject (a printed line through the paper's feeds and tear-offs, the climbing pen, a
 * sliding loupe), which turned every step of the subject into a jerk of the whole frame.
 *
 *   steadyOn(fn, a, b, n?)        the mean of a moving point over [a, b]: aim a still shot where the subject spends
 *                                 the shot (a pure function of the shot's bounds, so every frame agrees)
 *   softFollow(fn, t, w, n?)      a Hann-weighted average of fn over [t − w, t + w]: an operator's smooth follow of a
 *                                 subject that moves in steps (a step becomes one soft S-curve of about w; n samples:
 *                                 too few and each sample crossing a step nudges the frame visibly)
 *   aim(pos, yaw, pitch, dist?)   a look point from the lens's own angles (radians; yaw 0 looks down −z, pitch up +):
 *                                 ease the ANGLES for a tilt or a pan, never the aim point's height (a tilt that eases
 *                                 the aim's height bunches up as the aim passes lens height)
 *   glide(u)                      the house ease for a single slow move (minimum jerk: no corners at either end)
 */

export function steadyOn(fn: (t: number) => THREE.Vector3, a: number, b: number, n = 24): THREE.Vector3 {
  const out = new THREE.Vector3();
  if (!(b > a)) return out.copy(fn(a));
  for (let i = 0; i < n; i++) out.add(fn(a + ((i + 0.5) / n) * (b - a)));
  return out.multiplyScalar(1 / n);
}

export function softFollow(fn: (t: number) => THREE.Vector3, t: number, w: number, n = 41): THREE.Vector3 {
  const out = new THREE.Vector3();
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n; // 0..1 across the window
    const wt = 0.5 - 0.5 * Math.cos(2 * Math.PI * x);
    out.addScaledVector(fn(t + (x * 2 - 1) * w), wt);
    sum += wt;
  }
  return out.multiplyScalar(1 / sum);
}

export function aim(pos: THREE.Vector3, yaw: number, pitch: number, dist = 10): THREE.Vector3 {
  const c = Math.cos(pitch);
  return new THREE.Vector3(pos.x - Math.sin(yaw) * c * dist, pos.y + Math.sin(pitch) * dist, pos.z - Math.cos(yaw) * c * dist);
}

export const glide = (u: number) => {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  return x * x * x * (10 - 15 * x + 6 * x * x);
};

/** a max/min with a round corner of about k (an aim clamped by a hard max() kinks when the clamp lets go) */
export const softMax = (a: number, b: number, k: number) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
export const softMin = (a: number, b: number, k: number) => 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k));
