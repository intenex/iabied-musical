import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { LD } from '../palette.ts';

/**
 * STAND-IN NIGHT for builder B's hooks until A's `heroes/ld-night.ts` lands (rooftop, one tower, rain, haze,
 * cloud). Crude on purpose; DELETE once hook1/hook2 build on ld-night.
 */
export class StandinNight {
  readonly group = new THREE.Group();
  readonly ladderFrame = new THREE.Group();
  private rain: THREE.LineSegments;
  private cloud: THREE.Mesh;
  constructor(env?: THREE.Texture) {
    const roofMat = new THREE.MeshStandardMaterial({ color: LD.roof, roughness: 0.12, metalness: 0.1 });
    if (env) {
      roofMat.envMap = env;
      roofMat.envMapIntensity = 0.03;
    }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), roofMat);
    roof.rotation.x = -Math.PI / 2;
    this.group.add(roof);
    const steel = new THREE.MeshStandardMaterial({ color: LD.steel, roughness: 0.4, metalness: 0.4 });
    if (env) {
      steel.envMap = env;
      steel.envMapIntensity = 0.04;
    }
    // a lattice tower behind the ladder: four legs and cross bracing
    const H = 46;
    const legs = [
      [-1.0, -0.25],
      [1.0, -0.25],
      [-1.0, -2.2],
      [1.0, -2.2],
    ];
    for (const [x, z] of legs) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, 0.16), steel);
      g.position.set(x, H / 2, z);
      this.group.add(g);
    }
    for (let y = 0.5; y < H; y += 2.0) {
      for (const [a, b] of [
        [0, 1],
        [2, 3],
        [0, 2],
        [1, 3],
      ]) {
        const p0 = new THREE.Vector3(legs[a][0], y, legs[a][1]);
        const p1 = new THREE.Vector3(legs[b][0], y + 2.0, legs[b][1]);
        const d = p1.clone().sub(p0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, d.length(), 0.05), steel);
        m.position.copy(p0).add(p1).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        this.group.add(m);
      }
    }
    // foot platform
    const plat = new THREE.Mesh(new THREE.BoxGeometry(4, 0.12, 3), steel);
    plat.position.set(0, 3.94, -0.8);
    this.group.add(plat);
    this.ladderFrame.position.set(0, 4.0, 0);
    this.group.add(this.ladderFrame);
    // rain: streaks in a box (the shutter streaks them further)
    const n = 4000;
    const pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 12345.678) % 1;
      const z = (Math.sin(i * 39.425) * 24634.6345) % 1;
      const X = x * 14, Y = Math.abs(y) * 40, Z = z * 10;
      pos.set([X, Y, Z, X + 0.01, Y - 0.35, Z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.09, 0.1, 0.13), transparent: true, opacity: 0.6 }));
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    this.cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.cloud).multiplyScalar(0.6), transparent: true, opacity: 0.97, side: THREE.DoubleSide }),
    );
    this.cloud.rotation.x = Math.PI / 2;
    this.group.add(this.cloud);
  }
  update(cin: Cinema, t: number, o: { cloudBase: number; blackout?: number; camera: THREE.Vector3 }) {
    cin.scene.background = new THREE.Color(LD.night);
    cin.scene.fog = new THREE.FogExp2(new THREE.Color(LD.cloud).multiplyScalar(0.5), 0.022);
    this.cloud.position.y = o.cloudBase;
    const fall = (t * 9) % 40;
    this.rain.position.set(o.camera.x - 7, o.camera.y - 20 - fall + 20, o.camera.z - 9);
    (this.rain.material as THREE.LineBasicMaterial).opacity = 0.5 * (o.blackout ?? 1) + 0.05;
  }
}
