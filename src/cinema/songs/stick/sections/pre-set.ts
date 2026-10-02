import * as THREE from 'three';
import { SHORE } from '../../../heroes/ps-shore.ts';

/**
 * Builder B's shared set for pre and ch1: where the two speakers stand, where
 * the ship rides, and how a paper cut-out turns to the camera. World: builder
 * A's shore (heroes/ps-shore.ts): metres, the brazier at the origin, the sea
 * toward -z, the waterline at z ≈ -5.4, the lit circle's radius 6.5.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the speakers and props (feet, world) */
export const PLACES = {
  /** THE LOOKOUT, left of the fire (seen from the land) */
  lookout: SHORE.slots.lookout.clone(),
  /** THE SKEPTIC, right of the fire */
  skeptic: SHORE.slots.skeptic.clone(),
  /** the waterline in front of the fire (the skeptic waits here in the chorus) */
  water: V(-0.4, 0, -4.9),
  /** the blank amate sheet he slams down on the sand, in front of him, toward her */
  sheet: V(1.1, 0, -1.6),
};

/** the lattice ship on the night sea in pre and ch1 (waterline centre, world) and its heading */
export const SHIP_AT = V(25, 0, -170);
export const SHIP_HEADING = -0.28;
/** the ship's brightness here (its many lines add up at a distance) */
export const SHIP_GLOW = 0.45;
/** the cold light it casts on the paper waves (ps-ship `light`) */
export const SHIP_LIGHT = 0.35;

/** the close set-up on the skeptic laughing with his driftwood stick (pre's last shot, ch1's first) */
export const MOCK_CAM = {
  land: { pos: V(0.75, 1.42, 1.25), tgt: V(1.75, 1.48, -1.5), fov: 34 },
  port: { pos: V(0.75, 1.5, 1.9), tgt: V(1.6, 1.42, -1.5), fov: 48 },
};

/**
 * A codex figure is a flat cut-out: turn its front to the camera, and pick which way its
 * profile looks (face 1 = its local +x) so it looks toward `look`.
 */
export function turnTo(pos: THREE.Vector3Like, cam: THREE.Vector3Like, look: THREE.Vector3Like) {
  const yaw = Math.atan2(cam.x - pos.x, cam.z - pos.z);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const face: 1 | -1 = (look.x - pos.x) * rx + (look.z - pos.z) * rz >= 0 ? 1 : -1;
  return { yaw, face };
}
