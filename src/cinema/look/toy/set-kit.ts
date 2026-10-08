import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { vinyl, type VinylOpts } from './materials.ts';

/**
 * The set builders' shared helpers: one vinyl material factory that registers
 * every material (so the night can scale their reflections together), a mesh
 * adder, and cached rounded boxes (the toy world's crisp soft bevels).
 */
export class SetKit {
  readonly mats: { m: THREE.MeshPhysicalMaterial; envI: number }[] = [];
  private rb = new Map<string, THREE.BufferGeometry>();

  constructor(readonly env: THREE.Texture) {}

  /** a vinyl material lit by the kitchen's environment (envI: its reflection strength at envLevel 1) */
  V(o: Omit<VinylOpts, 'env'> & { envI?: number }): THREE.MeshPhysicalMaterial {
    const envI = o.envI ?? 0.3;
    const m = vinyl({ ...o, env: this.env, envI });
    this.mats.push({ m, envI });
    return m;
  }

  /** scale every registered material's reflections (the lamp off, the dawn up) */
  setEnvLevel(k: number) {
    for (const { m, envI } of this.mats) m.envMapIntensity = envI * k;
  }

  RB(w: number, h: number, d: number, r: number, seg = 3) {
    const key = `${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${r.toFixed(4)},${seg}`;
    let g = this.rb.get(key);
    if (!g) {
      g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
      this.rb.set(key, g);
    }
    return g;
  }

  add(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], o: { cast?: boolean; receive?: boolean; name?: string } = {}) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = o.receive ?? true;
    if (o.name) mesh.name = o.name;
    parent.add(mesh);
    return mesh;
  }

  /** a box spanning [x0,x1]×[y0,y1]×[z0,z1] with rounded edges */
  span(m: THREE.Material, parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.008, o: { cast?: boolean; receive?: boolean; name?: string } = {}) {
    return this.add(this.RB(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r), m, parent, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], o);
  }

  /** a cylinder between two points */
  rod(m: THREE.Material, parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, seg = 14) {
    const len = a.distanceTo(b);
    const mesh = this.add(new THREE.CylinderGeometry(r1, r0, len, seg), m, parent, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return mesh;
  }
}

/** an unlit HDR emitter (bulbs, LEDs, flames): colour × intensity, not tone-mapped away */
export function glowMat(color: number | THREE.Color, intensity = 1, o: { transparent?: boolean; opacity?: number; side?: THREE.Side; blending?: THREE.Blending } = {}) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  const m = new THREE.MeshBasicMaterial({ color: c, transparent: o.transparent ?? false, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, blending: o.blending ?? THREE.NormalBlending });
  m.userData.base = new THREE.Color(color);
  return m;
}
/** set an emitter's brightness (keeps its hue) */
export function setGlow(m: THREE.MeshBasicMaterial, k: number, tint?: THREE.Color) {
  const b = (m.userData.base as THREE.Color) ?? new THREE.Color(1, 1, 1);
  m.color.copy(b).multiplyScalar(k);
  if (tint) m.color.multiply(tint);
}

export const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** 0 → 1 over [a, b] smoothly */
export const ramp = (x: number, a: number, b: number) => smooth((x - a) / (b - a));
/** deterministic hash noise in 0..1 */
export function hash1(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise1(x: number, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 17.3), hash1(i + 1 + seed * 17.3), u);
}
