import * as THREE from 'three';
import type { DiagramStage } from './br1-stage.ts';

/**
 * Bridge 1 → bridge 2 hand-off constants (builder E): the screen's cool glow
 * that replaced the fire, and the camera br1 ends on (br2's first frame starts
 * from it, so the cut is seamless).
 */

/** the screen's glow at the brazier: a neutral cool white (not lattice blue: that is the mind's colour) */
export const SCREEN_LIGHT = { color: 0xd8e2f0, intensity: 2.2 };

/** the framing on the standing anatomy figure that ends br1 and opens br2 */
export function endCam(st: DiagramStage, portrait: boolean) {
  return portrait
    ? { pos: st.at(0.55, 1.05, 4.9), tgt: st.at(0.2, 1.05, 0), fov: 46 }
    : { pos: st.at(1.6, 0.85, 3.8), tgt: st.at(0.78, 1.0, -0.4), fov: 37 };
}
export type EndCam = ReturnType<typeof endCam> & { pos: THREE.Vector3 };
