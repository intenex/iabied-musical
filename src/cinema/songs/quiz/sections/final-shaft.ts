import * as THREE from 'three';
import { STUDIO } from '../../../heroes/qz-studio.ts';
import { QZ } from '../palette.ts';

/**
 * THE SHAFT (builder E, final chorus): the fly tower turned into an elevator
 * shaft the set rides up through. Marquee bulbs line the two side walls in
 * vertical strings and horizontal rows every SHAFT.row metres, fixed to the
 * tower (house coordinates), so as the set rises every camera that rides
 * with it sees the walls stream DOWN past it, and every camera in the house
 * sees the set climb THROUGH them. The bulbs also chase upward, faster as the
 * set climbs. They run from the pit (final-lift.ts) up the tower, so no wall below
 * the rising deck is empty. Pure function of (beat, level).
 *
 *   const shaft = new FinalShaft(); S.studio.house.add(shaft.group)
 *   shaft.update(beat, level)          // level 0..1+ (0 = dark, 1 = blazing)
 */

export const SHAFT = {
  /** the side walls' bulb planes (|x|, m): just inside the tower walls (STUDIO.slots.tower.x = 10.5) */
  x: 9.9,
  /** the vertical strings' z positions (m) */
  zs: [-6.2, -4.4, -2.6, -0.8, 1.0, 2.4],
  /** bulb pitch along a string (m), the horizontal rows' spacing (m), how high it runs (m) */
  pitch: 0.42,
  row: 3.2,
  y0: -1.6,
  y1: 78,
  /** bulb radius (m) and HDR brightness at level 1 */
  r: 0.035,
  bright: 7,
};

export class FinalShaft {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  /** per bulb: height (for the chase) and a little colour-temperature spread */
  private ys: number[] = [];
  private warm: number[] = [];
  constructor() {
    const pts: THREE.Vector3[] = [];
    const S = SHAFT;
    for (const sx of [-1, 1]) {
      // vertical strings
      for (const z of S.zs) for (let y = S.y0; y <= S.y1; y += S.pitch) pts.push(new THREE.Vector3(sx * S.x, y, z));
      // horizontal rows between the strings
      for (let y = S.y0 + S.row / 2; y <= S.y1; y += S.row)
        for (let z = S.zs[0]; z <= S.zs[S.zs.length - 1]; z += S.pitch) pts.push(new THREE.Vector3(sx * S.x, y, z));
    }
    // clip to the tower footprint (z)
    const T = STUDIO.slots.tower;
    const keep = pts.filter((p) => p.z > T.z0 + 0.2 && p.z < T.z1 + 0.1);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(S.r, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), keep.length);
    const m4 = new THREE.Matrix4();
    keep.forEach((p, i) => {
      this.mesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z));
      this.mesh.setColorAt(i, new THREE.Color(0, 0, 0));
      this.ys.push(p.y);
      const h = Math.sin(i * 12.9898) * 43758.5453;
      this.warm.push(h - Math.floor(h));
    });
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  /** beat = the song's continuous beat; level 0..1+ */
  update(beat: number, level: number) {
    const base = new THREE.Color(QZ.bulb);
    const hot = new THREE.Color(QZ.goldHot);
    const c = new THREE.Color();
    for (let i = 0; i < this.ys.length; i++) {
      // a chase running UP the walls: bands of light every 2.4 m climbing two bands a beat
      const ph = (this.ys[i] / 2.4 - beat * 2) % 1;
      const band = (ph < 0 ? ph + 1 : ph) < 0.45 ? 1 : 0.28;
      c.copy(base).lerp(hot, this.warm[i] * 0.5).multiplyScalar(SHAFT.bright * level * band * (0.8 + 0.4 * this.warm[i]));
      this.mesh.setColorAt(i, c);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.group.visible = level > 0.001;
  }
}
