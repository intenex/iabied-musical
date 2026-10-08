import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

  private cache = new Map<string, THREE.MeshPhysicalMaterial>();

  /** a vinyl material lit by the kitchen's environment (envI: its reflection strength at envLevel 1); identical options share one material */
  V(o: Omit<VinylOpts, 'env'> & { envI?: number }): THREE.MeshPhysicalMaterial {
    const envI = o.envI ?? 0.3;
    const key = JSON.stringify(o, (k, v) => (v && typeof v === 'object' && (v as THREE.Texture).isTexture ? (v as THREE.Texture).uuid : v));
    const hit = this.cache.get(key);
    if (hit) return hit;
    const m = vinyl({ ...o, env: this.env, envI });
    this.mats.push({ m, envI });
    this.cache.set(key, m);
    return m;
  }

  /**
   * merge the static meshes under `root` into one mesh per material (and shadow flags), so the
   * set draws in a few dozen calls instead of hundreds. Subtrees in `keep` are left alone (they move
   * or toggle; merge inside them separately). Transparent and mirrored meshes stay as they are.
   */
  mergeStatic(root: THREE.Object3D, keep: Set<THREE.Object3D> = new Set()) {
    root.updateMatrixWorld(true);
    const rootInv = root.matrixWorld.clone().invert();
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
    const visit = (o: THREE.Object3D) => {
      for (const c of o.children) {
        if (keep.has(c)) continue;
        const m = c as THREE.Mesh;
        if (m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(m.material) && m.visible && !m.material.transparent && m.renderOrder === 0 && m.matrixWorld.determinant() > 0) {
          const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}`;
          let b = buckets.get(key);
          if (!b) buckets.set(key, (b = { mat: m.material, cast: m.castShadow, receive: m.receiveShadow, geos: [], meshes: [] }));
          let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
          if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
          if (!g.getAttribute('normal')) g.computeVertexNormals();
          g.morphAttributes = {};
          g = g.applyMatrix4(rootInv.clone().multiply(m.matrixWorld));
          b.geos.push(g);
          b.meshes.push(m);
        }
        visit(c);
      }
    };
    visit(root);
    let merged = 0;
    for (const b of buckets.values()) {
      if (b.geos.length < 2) continue;
      const g = mergeGeometries(b.geos, false);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = b.receive;
      mesh.name = 'merged';
      root.add(mesh);
      for (const m of b.meshes) {
        m.removeFromParent();
        // keep any children (none expected on meshes we build)
      }
      merged += b.meshes.length;
    }
    return merged;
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

/** a soft round pool of light painted on a surface (additive): a lamp's glow on the wall without the cost of a light */
let glowTex: THREE.Texture | null = null;
export function glowPool(color: number, w: number, h: number) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    glowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.userData.base = new THREE.Color(color);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.renderOrder = 1;
  return mesh;
}
