import * as THREE from 'three';

/**
 * CAMERA KICKS (No. 09, round 3, 2026-10-25; the brief: "a hit gets one small eased dip that settles, or nothing").
 * The kit's shake() fed by hit() (full on the impact's own frame) moved the camera up to ~19 px in one frame on the
 * hits (the probe's POPs: the plaque slams 54.3, 70.7, 120.1, the buzz 113.6, "Never!" 130.1, the DING 157.3), and
 * the chorus cues shook it on every "DING!", "YES!" and "do that". Now:
 *   - a plaque's slam dips the camera SLAM_DIP m straight down at most and it settles (the row's kick is
 *     softHit-shaped: heroes/qz-plaques.ts DROP.kick);
 *   - the verdict's ✕ / ✓ keeps its small eased flinch (heroes/qz-podium.ts VERDICT.kick, softHit);
 *   - the chorus cues, the bridge's headline and year stamps and the protein's snap kick nothing.
 */
export const SLAM_DIP = 0.012;
/** the slam's dip (add to the camera's position and aim): kick 0..1 from the row */
export const slamDip = (kick: number) => new THREE.Vector3(0, -SLAM_DIP * kick, 0);

/** a camera kick a hit at t0 starts, eased, peaking at 1 about `attack` s after it and settling over `tau` s.
 *  Round 3: the onset is quadratic, (1 - exp(-(a/attack)^2)), so the camera leaves rest with zero speed (softHit's
 *  1 - exp(-a/attack) starts at full speed: the YES kick at 12.0 still read as a one-frame POP in 9:16, 6 px) */
export function softKick(t: number, t0: number, o: { attack: number; tau: number }) {
  if (t < t0) return 0;
  const f = (a: number) => (1 - Math.exp(-((a / o.attack) ** 2))) * Math.exp(-a / o.tau);
  let peak = 0;
  for (let i = 1; i <= 64; i++) peak = Math.max(peak, f((i / 64) * 3 * o.attack));
  return f(t - t0) / peak;
}
