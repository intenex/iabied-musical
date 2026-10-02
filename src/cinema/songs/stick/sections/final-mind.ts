import * as THREE from 'three';
import { SHIP } from '../../../heroes/ps-ship.ts';

/**
 * WHERE THE MIND HANGS (builder D; final.ts and outro.ts share it): builder B's
 * lattice ship at toMind = 1, far out over the paper sea where the ship first
 * appeared (the intro's SHIP_AT, (-16, 0, -360)), low over the horizon and
 * off to the left of the fire, so it reads as FAR, never as a brain hovering
 * over the camp (about the ship's own size out there). Edit `centre` (the brain's centre, world m) and `half` (its
 * half-length, m) to move or resize it in both sections.
 */
const centre = new THREE.Vector3(-16, 27, -360);
const half = 17;
const scale = half / SHIP.brainScale;

export const MIND = {
  centre,
  half,
  scale,
  /** the ship's heading at toMind = 1 (the brain's long axis follows it) */
  heading: -0.28,
  /** the ship's waterline position that puts the brain's centre at `centre` */
  shipPos: () => centre.clone().addScaledVector(SHIP.brainCentre, -scale),
};
