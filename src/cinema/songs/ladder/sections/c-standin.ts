import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { LD } from '../palette.ts';
import { ldSurface, NIGHT } from '../../../heroes/ld-neon.ts';

/**
 * STAND-IN NIGHT for builder C (boss, v2): a copy of builder B's stand-in until A's `heroes/ld-night.ts` is committed: the same shape as its API
 * (Night.create(cin, { layout: 'row' }) → { group, towers[i].ladderFrame, update(cin, t, { frameT, cloudBase,
 * blackout }) }), crude on purpose: a wet roof, the row of eight lattice towers 16 m apart at z = −24, rain
 * streaks, a cloud deck. DELETE once boss/v2 import ld-night.
 */
export interface StandinTower {
  index: number;
  group: THREE.Group;
  roofY: number;
  ladderFrame: THREE.Object3D;
}

export class StandinNight {
  readonly group = new THREE.Group();
  readonly towers: StandinTower[] = [];
  private rain: THREE.LineSegments;
  private cloud: THREE.Mesh;
  static async create(_cin: Cinema, _o: { layout?: string } = {}) {
    return new StandinNight();
  }
  tower(i: number) {
    return this.towers[i];
  }
  constructor() {
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), ldSurface({ color: LD.roof, rough: 0.3, wet: 0.9 }));
    roof.rotation.x = -Math.PI / 2;
    this.group.add(roof);
    const steel = ldSurface({ color: LD.steel, rough: 0.45, wet: 0.6 });
    const H = 46;
    const legGeo = new THREE.BoxGeometry(0.16, H, 0.16);
    for (let i = 0; i < 8; i++) {
      const x = -56 + 16 * i;
      const g = new THREE.Group();
      g.position.set(x, 0, -24);
      const legs = [
        [-1.1, -0.18],
        [1.1, -0.18],
        [-1.1, -1.78],
        [1.1, -1.78],
      ];
      for (const [lx, lz] of legs) {
        const m = new THREE.Mesh(legGeo, steel);
        m.position.set(lx, H / 2, lz);
        g.add(m);
      }
      for (let y = 1.5; y < H; y += 1.5) {
        for (const [a, b] of [
          [0, 1],
          [2, 3],
          [0, 2],
          [1, 3],
        ]) {
          const p0 = new THREE.Vector3(legs[a][0], y, legs[a][1]);
          const p1 = new THREE.Vector3(legs[b][0], y, legs[b][1]);
          const d = p1.clone().sub(p0);
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, d.length(), 0.06), steel);
          m.position.copy(p0).add(p1).multiplyScalar(0.5);
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
          g.add(m);
        }
      }
      const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 2.4), steel);
      plat.position.set(0, 3.55, -0.6);
      g.add(plat);
      const lf = new THREE.Group();
      lf.position.set(0, 3.6, 0.18);
      g.add(lf);
      this.group.add(g);
      this.towers.push({ index: i, group: g, roofY: 0, ladderFrame: lf });
    }
    const n = 6000;
    const pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const fx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
      const fy = Math.abs((Math.sin(i * 78.233) * 12345.678) % 1);
      const fz = Math.abs((Math.sin(i * 39.425) * 24634.6345) % 1);
      const X = (fx - 0.5) * 24, Y = fy * 30, Z = -fz * 16;
      pos.set([X, Y, Z, X + 0.01, Y - 0.3, Z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0.05, 0.055, 0.07), transparent: true, opacity: 0.6 }));
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    this.cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(LD.cloud).multiplyScalar(0.45), side: THREE.DoubleSide }),
    );
    this.cloud.rotation.x = Math.PI / 2;
    this.group.add(this.cloud);
    NIGHT.hook(this.group);
  }
  update(cin: Cinema, t: number, o: { frameT?: number; cloudBase?: number; blackout?: number }) {
    cin.scene.background = new THREE.Color(LD.night);
    cin.scene.fog = null;
    this.cloud.position.y = o.cloudBase ?? 40;
    const cam = cin.camera.position;
    const fall = (t * 9) % 30;
    this.rain.position.set(cam.x, cam.y - 15 - fall + 15, cam.z - 2);
    (this.rain.material as THREE.LineBasicMaterial).opacity = 0.5 * (1 - (o.blackout ?? 0)) + 0.05;
  }
}
