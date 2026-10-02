import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { QZ } from '../palette.ts';

/**
 * STAND-IN STAGE for v1 (builder B) until builder A's heroes/qz-studio.ts
 * lands: a black mirror floor, a dark backdrop, the slot layout and a light
 * rig. CLEARLY A STAND-IN: v1.ts switches to STUDIO as soon as it exists.
 */
export const STANDIN_SLOTS = {
  hostess: new THREE.Vector3(-2.1, 0, 0.4),
  contestant: new THREE.Vector3(2.1, 0, 0.4),
  plinth: new THREE.Vector3(0, 0, 0),
  floor: new THREE.Vector3(0, 0, 2.6),
};

export class StandInStage {
  readonly group = new THREE.Group();
  readonly key: THREE.SpotLight;
  readonly fillL: THREE.SpotLight;
  readonly fillR: THREE.SpotLight;
  readonly rim: THREE.DirectionalLight;
  readonly exhibit: THREE.SpotLight;
  constructor(cin: Cinema) {
    const floorM = new THREE.MeshPhysicalMaterial({ color: 0x0b0c10, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    floorM.envMap = cin.envMap;
    floorM.envMapIntensity = 0.12;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorM);
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);
    const backM = new THREE.MeshStandardMaterial({ color: new THREE.Color(QZ.turquoiseDeep).multiplyScalar(0.3), roughness: 0.8 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), backM);
    back.position.set(0, 6, -6);
    this.group.add(back);
    const mkSpot = (color: number, power: number, pos: THREE.Vector3, target: THREE.Vector3, angle = 0.35) => {
      const s = new THREE.SpotLight(color, power, 0, angle, 0.5, 1.6);
      s.position.copy(pos);
      s.target.position.copy(target);
      this.group.add(s, s.target);
      return s;
    };
    this.key = mkSpot(0xffe2b8, 60, new THREE.Vector3(-3, 7, 6), new THREE.Vector3(0, 1.2, 0), 0.7);
    this.fillL = mkSpot(0xffd9a8, 30, new THREE.Vector3(-4, 5, 5), STANDIN_SLOTS.hostess.clone().setY(1.4), 0.3);
    this.fillR = mkSpot(0xffd9a8, 30, new THREE.Vector3(4, 5, 5), STANDIN_SLOTS.contestant.clone().setY(1.3), 0.3);
    this.exhibit = mkSpot(0xeef3ff, 60, new THREE.Vector3(0.5, 6, 2), new THREE.Vector3(0, 1, 0), 0.22);
    this.rim = new THREE.DirectionalLight(new THREE.Color(QZ.turquoise).lerp(new THREE.Color(0xffffff), 0.4), 1.4);
    this.rim.position.set(0, 4, -6);
    this.group.add(this.rim);
    this.group.add(new THREE.HemisphereLight(0x302820, 0x050608, 0.25));
  }
}
