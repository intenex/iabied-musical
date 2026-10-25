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
