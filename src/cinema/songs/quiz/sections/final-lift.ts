import * as THREE from 'three';
import { qzChrome, qzBrass, qzSatin } from '../../../heroes/qz-rig.ts';
import { STUDIO } from '../../../heroes/qz-studio.ts';

/**
 * THE LIFT (builder E, final chorus): the stage is an elevator. Under the deck,
 * six telescoping hydraulic rams (chrome stages with brass collars, on black
 * base plates bolted to the house floor) push the whole set up the fly tower;
 * each stage slides out of the one below as the set rises, so the machinery
 * reads from the house. Pure function of `rise`.
 *
 *   const lift = new FinalLift(env); ctx.group.add(lift.group)   // house coordinates (it stays put)
 *   lift.update(rise)                                           // the same rise as the studio's
 */

/** the rams' feet on the house floor (x, z) under the deck */
const RAMS: [number, number][] = [
  [-6.2, -4.6],
  [6.2, -4.6],
  [-6.2, 1.4],
  [6.2, 1.4],
  [-2.2, -1.6],
  [2.2, -1.6],
];
/** telescoping stages: radius of each (m), the longest each can extend (m) */
const STAGES = { radii: [0.34, 0.29, 0.245, 0.205, 0.17], reach: 11 };

export class FinalLift {
  readonly group = new THREE.Group();
  private stages: THREE.Mesh[][] = [];
  constructor(env: THREE.Texture) {
    const chrome = qzChrome(env);
    const brass = qzBrass(env);
    const black = qzSatin('#0c0c0d', env, { roughness: 0.7, env: 0.1 });
    const floorY = STUDIO.floorY;
    const tube = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
    tube.translate(0, 0.5, 0);
    const collarG = new THREE.CylinderGeometry(1, 1, 1, 32);
    for (const [x, z] of RAMS) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.12, 32), black);
      base.position.set(x, floorY + 0.06, z);
      this.group.add(base);
      const list: THREE.Mesh[] = [];
      STAGES.radii.forEach((r, i) => {
        const m = new THREE.Mesh(tube, chrome);
        m.scale.set(r, 1, r);
        m.position.set(x, floorY + 0.12, z);
        // a brass collar at the top of each stage (the gland the next one slides out of)
        const collar = new THREE.Mesh(collarG, i === 0 ? black : brass);
        collar.scale.set(r + 0.03, 0.09, r + 0.03);
        collar.position.y = 1;
        m.add(collar);
        this.group.add(m);
        list.push(m);
      });
      this.stages.push(list);
    }
  }

  /** extend the rams to hold the deck `rise` metres up (the deck's underside is at the riser's foot, y = floorY + rise) */
  update(rise: number) {
    const floorY = STUDIO.floorY;
    const top = floorY + Math.max(0, rise) + 0.02;
    const n = STAGES.radii.length;
    for (const list of this.stages) {
      // the outer (fat) stage is fixed; the others share the travel, each out by up to STAGES.reach
      const travel = Math.max(0.01, top - (floorY + 0.12));
      const each = Math.min(STAGES.reach, travel / n + 0.4);
      list.forEach((m, i) => {
        const y0 = floorY + 0.12 + Math.min(travel - each, i * (travel / n));
        m.position.y = y0;
        m.scale.y = Math.max(0.01, Math.min(each, top - y0));
        m.visible = travel > 0.05;
        // the collar sits at the stage's top regardless of its stretch
        const collar = m.children[0];
        collar.scale.y = 0.09 / m.scale.y;
      });
    }
  }
}
