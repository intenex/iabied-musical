import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import MANIFEST from '../../../assets/models.json';

/**
 * REAL 3D MODELS (glTF / GLB from Sketchfab and friends), for creatures,
 * people and real objects that must look accurate. Policy:
 * docs/models.md (which models, licences, credits, how to re-download).
 *
 * The files live in `assets/models/` (gitignored: paid "Standard" licence
 * files may not be redistributed). Vite serves that folder at `/models/` on
 * the dev and preview servers only (vite.config.ts `modelsDir`), so no model
 * ever ships to the public site. `assets/models.json` (committed) maps an id
 * to its file and its credit.
 *
 *   const tiger = await loadModel('tiger');      // in setup(); throws if the file is missing
 *   const t1 = tiger.instance();                 // a fresh clone (skinned meshes cloned properly)
 *   ctx.group.add(t1.root);
 *   fitHeight(t1.root, 0.9);                     // stand it on y = 0, 0.9 units tall, centred
 *   // per sub-frame, a pure function of time:
 *   t1.pose(0, (t - t0) * 1.0);                  // clip index or name, clip time (seconds, wraps)
 *   t1.bone('mixamorigHead')?.rotation.x += 0.2; // procedural tweaks after pose()
 *
 * `tryModel(id)` returns null instead of throwing and records the miss.
 * studio/main.ts reports misses as section errors, so a strict release
 * render refuses to ship a placeholder in place of a real model.
 */

export interface ModelEntry {
  /** path under assets/models/ (a .glb, or a .gltf with its bin and textures beside it) */
  file: string;
  title: string;
  author: string;
  url: string;
  license: string;
  /** true for paid store models (never redistribute the file) */
  paid?: boolean;
  /** the credit line for the separate credit screen and docs/models.md (never inside a film) */
  credit: string;
}

export const MODELS = MANIFEST as unknown as Record<string, ModelEntry>;

/** ids requested with tryModel() whose file wasn't there */
export const MODEL_MISSES = new Set<string>();

export interface ModelInstance {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clips: THREE.AnimationClip[];
  /**
   * pose the instance at `time` seconds into a clip (index or name), as a
   * pure function of time (the mixer is reset each call). `loop` wraps the
   * time (default true); false clamps to the clip. Pass `weights` to blend
   * several clips: [[clip, time, weight], ...].
   */
  pose(clip: number | string, time: number, opts?: { loop?: boolean }): void;
  blend(layers: [clip: number | string, time: number, weight: number][]): void;
  bone(name: string): THREE.Bone | undefined;
  bones(): Map<string, THREE.Bone>;
  meshes(): THREE.Mesh[];
}

export interface Model {
  id: string;
  entry: ModelEntry;
  gltf: GLTF;
  clips: THREE.AnimationClip[];
  instance(): ModelInstance;
}

const cache = new Map<string, Promise<Model>>();
let loader: GLTFLoader | null = null;

function getLoader() {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

/** load a model by manifest id (cached; each caller makes its own instance()) */
export function loadModel(id: string): Promise<Model> {
  const hit = cache.get(id);
  if (hit) return hit;
  const entry = MODELS[id];
  const p = (async (): Promise<Model> => {
    if (!entry) throw new Error(`model "${id}" is not in assets/models.json`);
    const url = `/models/${entry.file}`;
    const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (!head || !head.ok) throw new Error(`model "${id}" missing: put ${entry.file} in assets/models/ (see docs/models.md)`);
    const gltf = await getLoader().loadAsync(url);
    return { id, entry, gltf, clips: gltf.animations, instance: () => makeInstance(gltf) };
  })();
  cache.set(id, p);
  p.catch(() => cache.delete(id));
  return p;
}

/** like loadModel, but null (and a recorded miss) when the file isn't there */
export async function tryModel(id: string): Promise<Model | null> {
  try {
    return await loadModel(id);
  } catch (e) {
    MODEL_MISSES.add(id);
    console.warn(String(e));
    return null;
  }
}

function makeInstance(gltf: GLTF): ModelInstance {
  const root = SkeletonUtils.clone(gltf.scene);
  const clips = gltf.animations;
  const mixer = new THREE.AnimationMixer(root);
  const bones = new Map<string, THREE.Bone>();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
    if ((o as THREE.Mesh).isMesh) {
      meshes.push(o as THREE.Mesh);
      // a skinned mesh's bounds don't follow the pose: never cull it by its rest bounds
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.frustumCulled = false;
    }
  });
  const clipOf = (c: number | string) => (typeof c === 'number' ? clips[c] : clips.find((k) => k.name === c));
  const apply = (layers: [number | string, number, number][], loop = true) => {
    mixer.stopAllAction();
    for (const [c, time, w] of layers) {
      const clip = clipOf(c);
      if (!clip || w <= 0) continue;
      const a = mixer.clipAction(clip);
      a.reset();
      a.setEffectiveWeight(w);
      a.play();
      const d = clip.duration || 1;
      a.time = loop ? ((time % d) + d) % d : Math.min(Math.max(time, 0), d);
      a.paused = true;
    }
    mixer.update(0);
  };
  return {
    root,
    mixer,
    clips,
    pose: (clip, time, opts) => apply([[clip, time, 1]], opts?.loop ?? true),
    blend: (layers) => apply(layers),
    bone: (name) => bones.get(name),
    bones: () => bones,
    meshes: () => meshes,
  };
}

/** the object's bounds in its parent's space (forces a matrix update) */
export function bounds(obj: THREE.Object3D): THREE.Box3 {
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj, true);
}

/**
 * scale and move `obj` (in its own parent space) so it is `height` units tall,
 * stands on y = 0 and is centred on x/z. Call once after instance(), at rest
 * pose; returns the scale applied.
 */
export function fitHeight(obj: THREE.Object3D, height: number): number {
  obj.position.set(0, 0, 0);
  obj.scale.setScalar(1);
  const b = bounds(obj);
  const h = b.max.y - b.min.y || 1;
  const s = height / h;
  obj.scale.setScalar(s);
  const c = b.getCenter(new THREE.Vector3());
  obj.position.set(-c.x * s, -b.min.y * s, -c.z * s);
  return s;
}

/**
 * walk every mesh material (arrays included). Use it to restyle a model into
 * the film's look: assign cin.envMap (docs/07-cinema.md, the r186 env
 * gotcha), tune roughness, turn on shadows, swap in a house material.
 */
export function eachMaterial(root: THREE.Object3D, fn: (m: THREE.Material, mesh: THREE.Mesh) => THREE.Material | void) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((m) => fn(m, mesh) ?? m);
    else mesh.material = fn(mesh.material, mesh) ?? mesh.material;
  });
}

const pointsCache = new Map<string, Promise<THREE.BufferGeometry>>();

/**
 * a point-cloud scan (.ply with per-point colour, e.g. the redwood): its
 * geometry, with `position` and `color` attributes, cached. Draw it with
 * THREE.Points and your own material; thin it with `every`.
 */
export function loadPoints(id: string, every = 1): Promise<THREE.BufferGeometry> {
  const key = `${id}@${every}`;
  const hit = pointsCache.get(key);
  if (hit) return hit;
  const entry = MODELS[id];
  const p = (async () => {
    if (!entry) throw new Error(`model "${id}" is not in assets/models.json`);
    const url = `/models/${entry.file}`;
    const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (!head || !head.ok) throw new Error(`model "${id}" missing: put ${entry.file} in assets/models/ (see docs/models.md)`);
    const geo = await new PLYLoader().loadAsync(url);
    if (every <= 1) return geo;
    // keep every n-th point (deterministic thinning)
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.getAttribute(name) as THREE.BufferAttribute;
      const n = Math.floor(a.count / every);
      const arr = new (a.array.constructor as Float32ArrayConstructor)(n * a.itemSize);
      for (let i = 0; i < n; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.array[i * every * a.itemSize + k];
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    return out;
  })();
  pointsCache.set(key, p);
  p.catch(() => pointsCache.delete(key));
  return p;
}

/** the credit lines for a set of model ids (for the separate credit screen) */
export function credits(ids: string[]): string[] {
  return ids.map((id) => MODELS[id]?.credit).filter((c): c is string => !!c);
}
