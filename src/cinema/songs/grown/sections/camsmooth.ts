import * as THREE from 'three';

/**
 * A camera pose averaged over a short window of time (a Gaussian, sigma seconds). The kit's `path()` runs its
 * Catmull-Rom curve at a uniform rate per segment, so where a short segment meets a long one the camera's speed jumps
 * in one frame (a lurch mid-move: the intro crane at ~5.9 s, the outro's descent at ~221.6 and ~222.5 s). Averaging
 * the pose rounds those corners off over a few frames without moving the path, its timing or where it lands.
 * (No. 03 polish, 2026-10-23.)
 */
export function smoothPose(at: (t: number) => { pos: THREE.Vector3; tgt: THREE.Vector3 }, t: number, sigma: number, n = 6) {
  const pos = new THREE.Vector3();
  const tgt = new THREE.Vector3();
  let W = 0;
  for (let k = -n; k <= n; k++) {
    const dt = (k / n) * 2 * sigma;
    const w = Math.exp(-0.5 * (dt / sigma) ** 2);
    const p = at(t + dt);
    pos.addScaledVector(p.pos, w);
    tgt.addScaledVector(p.tgt, w);
    W += w;
  }
  return { pos: pos.divideScalar(W), tgt: tgt.divideScalar(W) };
}
