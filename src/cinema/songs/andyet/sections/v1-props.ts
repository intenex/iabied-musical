import * as THREE from 'three';
import { hallEnvironment } from '../../../heroes/pieces.ts';

/**
 * Verse-1 props:
 *   TruckGhost   the "brain the size of a pickup truck" gag: a pickup truck
 *                drawn in blueprint light (glowing outline + faint fill),
 *                which pops out of the whale's head on "pickup" and then
 *                deflates to the brain's real size.
 *   Lens         the gods' brass magnifying glass that swings over the ape
 *                (real glass: refracts what is behind it).
 */

/** a pickup truck in side profile (length 1, wheels on y = 0, facing +x) */
function truckShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.09);
  s.lineTo(-0.5, 0.27); // tailgate
  s.lineTo(-0.08, 0.27); // bed rail
  s.lineTo(-0.06, 0.3);
  s.lineTo(-0.02, 0.43); // cab back
  s.lineTo(0.16, 0.44); // roof
  s.lineTo(0.27, 0.3); // windshield
  s.lineTo(0.47, 0.27); // hood
  s.lineTo(0.5, 0.2);
  s.lineTo(0.5, 0.09); // bumper
  s.lineTo(0.42, 0.09);
  s.absarc(0.31, 0.09, 0.11, 0, Math.PI, false); // front wheel arch
  s.lineTo(-0.2, 0.09);
  s.absarc(-0.31, 0.09, 0.11, 0, Math.PI, false); // rear wheel arch
  s.lineTo(-0.5, 0.09);
  return s;
}

export class TruckGhost {
  readonly group = new THREE.Group();
  private fillMat: THREE.MeshBasicMaterial;
  private lineMat: THREE.LineBasicMaterial;
  private wheels: THREE.Mesh[] = [];
  constructor(color = new THREE.Color(0.35, 0.6, 1.6)) {
    const shape = truckShape();
    this.fillMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.18), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.lineMat = new THREE.LineBasicMaterial({ color: color.clone().multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -0.18);
    this.group.add(new THREE.Mesh(g, this.fillMat));
    this.group.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), this.lineMat));
    // window and door lines
    const detail = new THREE.BufferGeometry().setFromPoints(
      [
        [0.0, 0.29, 0.181, 0.0, 0.41, 0.181],
        [0.0, 0.41, 0.181, 0.15, 0.415, 0.181],
        [0.15, 0.415, 0.181, 0.24, 0.3, 0.181],
        [0.24, 0.3, 0.181, 0.0, 0.29, 0.181],
        [0.0, 0.29, 0.181, 0.0, 0.13, 0.181],
        [-0.48, 0.25, 0.181, -0.1, 0.25, 0.181],
      ].flatMap(([a, b, c, d, e, f]) => [new THREE.Vector3(a, b, c), new THREE.Vector3(d, e, f)]),
    );
    this.group.add(new THREE.LineSegments(detail, this.lineMat));
    for (const x of [0.31, -0.31])
      for (const z of [0.16, -0.16]) {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 32), this.lineMat as unknown as THREE.Material);
        w.position.set(x, 0.09, z);
        this.wheels.push(w);
        this.group.add(w);
      }
  }
  /** a = visibility 0..1, flicker 0..1 (a blueprint shimmer) */
  set(a: number, flicker = 0) {
    this.group.visible = a > 0.002;
    this.fillMat.opacity = a * (0.85 + 0.15 * flicker);
    this.lineMat.opacity = a;
  }
}

export class Lens {
  readonly group = new THREE.Group();
  constructor() {
    const env = hallEnvironment();
    const brass = new THREE.MeshPhysicalMaterial({ color: 0xc89a4a, metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1 });
    const ebony = new THREE.MeshPhysicalMaterial({ color: 0x0c0907, roughness: 0.25, clearcoat: 1, envMap: env, envMapIntensity: 1 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.0, transmission: 1, thickness: 0.35, ior: 1.52, envMap: env, envMapIntensity: 1, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02 });
    const R = 0.5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 16, 96), brass);
    ring.rotation.x = Math.PI / 2;
    // a biconvex lens: a squashed sphere
    const disc = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24), glass);
    disc.scale.set(1, 0.12, 1);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 24), brass);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(R + 0.1, 0, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 24), ebony);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(R + 0.62, 0, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), brass);
    cap.position.set(R + 1.08, 0, 0);
    this.group.add(ring, disc, collar, handle, cap);
  }
}
