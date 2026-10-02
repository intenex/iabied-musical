import * as THREE from 'three';
import { SHIP } from '../../../heroes/ps-ship.ts';

/**
 * WHERE THE MIND HANGS (builder D; final.ts and outro.ts share it): builder B's
 * lattice ship at toMind = 1, parked over the paper sea where the ship stood in
 * the chorus (ch1's SHIP_AT, about (-18, 0, -150)), so the mind sits exactly
 * where the boat was. Edit `centre` (the brain's centre, world m) and `half`
 * (its half-length, m) to move or resize it in both sections.
 */
const centre = new THREE.Vector3(-18, 22, -150);
const half = 15;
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
