import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { colonize, scatter, pruneTree, GrowthMesh, GrowthPoints, type Tree } from '../../../heroes/growth.ts';

/**
 * CODA · the glimpse behind the door (builder E): what the crack of the MACHINE
 * door shows, a grown lattice of Cherenkov light (No. 03's growth hero,
 * heroes/growth.ts, used read-only): branches grown by space colonisation
 * filling the dark room behind the door, signals racing along them. Busy with
 * something else. Never a robot, never a face.
 *
 *   const lat = new Lattice(cin, centre, size, seed?, keep?)   centre: world point behind the door;
 *                                                keep(x, y, z): where it may grow (e.g. beyond the open leaf)
 *   office.behind.add(lat.group)                 (only drawn while the door is open)
 *   lat.update(t, { glow, signal })              every sub-frame
 */
export class Lattice {
  readonly group = new THREE.Group();
  readonly mesh: GrowthMesh;
  readonly pts: GrowthPoints;
  readonly tree: Tree;

  constructor(cin: Cinema, centre: THREE.Vector3, size: THREE.Vector3, seed = 17, keep: (x: number, y: number, z: number) => boolean = () => true) {
    // attractors fill an ellipsoid behind the door; roots rise from the floor and come out of the walls
    const box = new THREE.Box3(centre.clone().sub(size.clone().multiplyScalar(0.5)), centre.clone().add(size.clone().multiplyScalar(0.5)));
    const att = scatter(4600, box, (x, y, z) => {
      const dx = (x - centre.x) / (size.x / 2);
      const dy = (y - centre.y) / (size.y / 2);
      const dz = (z - centre.z) / (size.z / 2);
      return dx * dx + dy * dy + dz * dz < 1 && keep(x, y, z);
    }, seed);
    const roots: [number, number, number][] = [
      // the great trunk: rising from the floor just behind the doorway, spreading through the room
      [centre.x - 0.02, box.min.y, centre.z + size.z * 0.25],
      [centre.x - size.x * 0.3, box.min.y, centre.z + size.z * 0.1],
      [centre.x + size.x * 0.25, box.min.y, centre.z - size.z * 0.2],
      [centre.x - size.x * 0.48, centre.y + size.y * 0.1, centre.z],
      [centre.x + size.x * 0.48, centre.y - size.y * 0.05, centre.z + size.z * 0.15],
      [centre.x, box.max.y, centre.z - size.z * 0.1],
    ];
    const grown = colonize({ attractors: att, roots, influence: 0.5, kill: 0.09, step: 0.04, rTip: 0.0026, rMax: 0.085, rExp: 2.0, jitter: 0.3, seed, maxNodes: 22000 });
    this.tree = pruneTree(grown, (x, y, z) => !keep(x, y, z));
    this.mesh = new GrowthMesh(this.tree, { rings: 22, rTipMin: 0.45 });
    this.pts = new GrowthPoints(this.tree, cin.lensUniforms as unknown as Record<string, THREE.IUniform>, 40);
    const u = this.mesh.u;
    u.uFront.value = 1e9;
    u.uTipHeat.value = 0;
    // depth falls off into the dark room: near branches crisp and bright, far ones fade to black
    u.uFogD.value = 0.14;
    u.uFog.value.set(0.0, 0.002, 0.008);
    u.uSway.value = 0.35;
    this.group.add(this.mesh, this.pts);
  }

  /** glow: overall emission 0..1; signal: how busy the signals are 0..1 */
  update(t: number, o: { glow?: number; signal?: number } = {}) {
    const g = o.glow ?? 1;
    const s = o.signal ?? 1;
    const u = this.mesh.u;
    u.uTime.value = t;
    u.uEmit.value = 0.6 * g;
    u.uSignal.value = 3.6 * s * g;
    u.uSigSpeed.value = 4;
    u.uDim.value = 0.35 + 0.4 * Math.min(g, 1.2);
    u.uRimAmt.value = 2.2 * g;
    u.uLineAmt.value = 0.35;
    const p = this.pts.u;
    p.uTime.value = t;
    p.uFront.value = 1e9;
    p.uTips.value = 0;
    p.uAct.value = 2.4 * s * g;
    p.uScale.value = 0.8;
    p.uWaveSpeed.value = 1.6;
    p.uWaveLen.value = 1.2;
    p.uSway.value = 0.35;
  }
}
