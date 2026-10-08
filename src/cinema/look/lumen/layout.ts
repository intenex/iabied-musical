import * as THREE from 'three';

/**
 * LUMEN LAYOUT: where everything stands in the kitchen (metres, y up, the
 * wide camera looks down -Z). One place to move furniture.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const LAYOUT = {
  table: { y: 0.75, cx: 0, cz: 0, hx: 0.56, hz: 0.4, r: 0.07, thick: 0.034 },
  /** characters sit at the table's ends, bodies cheated ~20° toward camera */
  june: { pos: V(-0.9, 0.47, 0.02), yaw: 1.22 },
  felix: { pos: V(0.9, 0.47, 0.02), yaw: -1.22 },
  /** pendant: bottom of the shade, centre over the table */
  lamp: { pos: V(0.0, 1.62, -0.02), r: 0.16, h: 0.15, ceiling: 2.8 },
  /** the window wall */
  wall: { z: -1.95, x0: -6, x1: 6, y0: -3, y1: 4.0 },
  window: { x0: -3.1, x1: 2.25, y0: 0.6, y1: 2.6, mullions: [-1.9, -0.66, 0.66, 1.6], transom: 2.2 },
  /** the corner window carries on along the left wall (z range) */
  windowL: { z0: -1.95, z1: 0.9, mullions: [-1.0, -0.05] },
  /** side walls (the kitchen counter is on the left, the fridge on the right) */
  sideL: -3.1,
  sideR: 3.1,
  /** props on the table top */
  laptop: { pos: V(-0.33, 0.75, -0.04), yaw: -Math.PI / 2 + 0.12, open: 1.86, w: 0.31, d: 0.215 },
  mugJune: V(-0.37, 0.75, 0.25),
  mugFelix: V(0.36, 0.75, 0.21),
  glass: V(0.13, 0.75, 0.2),
  box: { pos: V(0.05, 0.75, -0.24), yaw: 0.1, w: 0.34, d: 0.24, h: 0.19 },
  moon: V(8.5, 11.5, -72),
};
