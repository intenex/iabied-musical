import * as THREE from 'three';
import { loadModel, eachMaterial, bounds, type ModelInstance } from '../../../kit/models.ts';

/**
 * VERSE 2's real animals (builder C): the tiger (F2's eyes in the grass, F3's
 * pounce) and the stork (G–H), from real CC BY 4.0 models (docs/models.md,
 * assets/models.json; their credits go on the separate credit screen, never in the film: docs/models.md).
 * Each class reads the performance from v2.ts as data (tigerPose / storkPose),
 * so the timing lives in one place.
 *
 * Conventions after setup (both models are re-oriented and re-scaled here):
 *   - the animal's HEAD points along its holder's local -x (as the old
 *     sculpted placeholders did), up is +y, origin at the body's centre;
 *   - ModelTiger: 2.6 m nose to tail tip, shoulder height ~0.95 m;
 *   - ModelStork: ~1.0 m bill tip to tail, wings from the clip `Take 001`.
 *
 *   const tg = new ModelTiger(env); await tg.ready; group.add(tg.group)
 *   tg.pose({ t, pos, yaw, pitch, roll, clipT, scale? })   clipT = seconds into the Run loop
 *   tg.headWorld() / tg.eyesWorld()  where the face is (for framing the insert)
 *   const st = new ModelStork(env); await st.ready; group.add(st.group)
 *   st.pose({ t, pos, yaw, pitch, roll, clipT, bob, scale? })
 *   st.bundle  the cloth bundle (hangs from the bill tip; restyle or hide it)
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** find a bone by a name fragment (GLTFLoader sanitises names: spaces become underscores) */
function boneLike(inst: ModelInstance, frag: string) {
  const f = frag.replace(/[\s]/g, '_');
  for (const [name, b] of inst.bones()) if (name.replace(/[\s]/g, '_').includes(f)) return b;
  return undefined;
}

/** turn `inst.root` inside `holder` so the vector from `tail` to `head` (root-parent space) points at -x, then scale/centre */
function orient(holder: THREE.Group, inst: ModelInstance, head: THREE.Vector3, tail: THREE.Vector3, length: number) {
  const d = head.clone().sub(tail);
  d.y = 0;
  d.normalize();
  const yaw = Math.atan2(d.z, -d.x); // rotation about +y taking d to (-1, 0, 0)
  const pivot = new THREE.Group();
  holder.add(pivot);
  pivot.add(inst.root);
  pivot.rotation.y = -yaw;
  pivot.updateMatrixWorld(true);
  const b = bounds(pivot);
  const len = b.max.x - b.min.x || 1;
  const s = length / len;
  pivot.scale.setScalar(s);
  pivot.updateMatrixWorld(true);
  const b2 = bounds(pivot);
  const c = b2.getCenter(V(0, 0, 0));
  pivot.position.sub(c);
  return pivot;
}

/** where the eyes are relative to the tiger's head bone (m, at scale 1): ahead along the body, and up */
export const TIGER_FACE = { fwd: 0.15, up: 0.045 };

export class ModelTiger {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  inst!: ModelInstance;
  private pivot!: THREE.Group;
  private head?: THREE.Bone;
  constructor(env: THREE.Texture) {
    this.ready = (async () => {
      const m = await loadModel('tiger');
      const inst = (this.inst = m.instance());
      inst.pose('Run', 0.1);
      this.head = boneLike(inst, 'Head_06');
      const tail = boneLike(inst, 'TailNub') ?? boneLike(inst, 'Tail3');
      if (!this.head || !tail) throw new Error('tiger model: head/tail bones not found (' + [...inst.bones().keys()].slice(0, 12).join(', ') + ')');
      const holderTmp = new THREE.Group();
      holderTmp.add(inst.root);
      holderTmp.updateMatrixWorld(true);
      const hp = this.head!.getWorldPosition(V(0, 0, 0));
      const tp = tail!.getWorldPosition(V(0, 0, 0));
      holderTmp.remove(inst.root);
      this.pivot = orient(this.group, inst, hp, tp, 2.6);
      eachMaterial(inst.root, (mat, mesh) => {
        const s = mat as THREE.MeshStandardMaterial;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ('envMap' in s) {
          s.envMap = env;
          s.envMapIntensity = 0.35;
          s.roughness = 0.82;
          s.metalness = 0;
          s.needsUpdate = true;
        }
      });
    })();
  }
  pose(p: { t: number; pos: THREE.Vector3Like; yaw: number; pitch?: number; roll?: number; clipT: number; scale?: number; headPitch?: number; headYaw?: number }) {
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    // pitch (nose up/down) turns about the body's side axis (z: the head is at -x); roll about x
    this.group.rotation.set(p.roll ?? 0, p.yaw, p.pitch ?? 0, 'YZX');
    this.group.scale.setScalar(p.scale ?? 1);
    this.inst.pose('Run', p.clipT);
    if (this.head && (p.headPitch || p.headYaw)) {
      this.head.rotation.x += p.headPitch ?? 0;
      this.head.rotation.y += p.headYaw ?? 0;
    }
  }
  headWorld() {
    this.group.updateMatrixWorld(true);
    return this.head ? this.head.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
  /** a point between the eyes: FACE_FWD ahead of the head bone along the body and FACE_UP above it (holder space → world) */
  faceWorld() {
    this.group.updateMatrixWorld(true);
    const h = this.headWorld();
    const fwd = V(-1, 0, 0).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    return h.addScaledVector(fwd, TIGER_FACE.fwd * this.group.scale.x).add(V(0, TIGER_FACE.up * this.group.scale.x, 0));
  }
}

export class ModelStork {
  readonly group = new THREE.Group();
  readonly bundle = new THREE.Group();
  readonly ready: Promise<void>;
  inst!: ModelInstance;
  /** the bill tip, in the holder's (group's) local space */
  readonly billTip = new THREE.Vector3();
  private body = new THREE.Group();
  constructor(env: THREE.Texture, bundle?: THREE.Object3D) {
    this.group.add(this.body);
    if (bundle) this.bundle.add(bundle);
    this.ready = (async () => {
      const m = await loadModel('stork');
      const inst = (this.inst = m.instance());
      inst.pose(0, 0);
      // drop the reference-image planes (nodes 'left' / 'back') if they carry anything
      for (const name of ['left', 'back']) {
        const o = inst.root.getObjectByName(name);
        if (o) o.visible = false;
      }
      // the legs are the long thin static mesh (lambert7) trailing behind: the head is the other way
      const tmp = new THREE.Group();
      tmp.add(inst.root);
      tmp.updateMatrixWorld(true);
      const all = new THREE.Box3().setFromObject(inst.root, true);
      const centre = all.getCenter(V(0, 0, 0));
      let legs: THREE.Mesh | undefined;
      inst.root.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (mm.isMesh && /lambert7/.test(mm.name) && !legs) legs = mm;
      });
      const lb = legs ? new THREE.Box3().setFromObject(legs, true) : all;
      const legC = lb.getCenter(V(0, 0, 0));
      tmp.remove(inst.root);
      const pivot = orient(this.body, inst, centre, legC, 1.0);
      // the bill tip: the furthest-forward (-x) vertex of the static (unskinned) meshes, in body space
      this.body.updateMatrixWorld(true);
      let best = Infinity;
      const v = V(0, 0, 0);
      inst.root.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (!mm.isMesh || (mm as THREE.SkinnedMesh).isSkinnedMesh || !mm.visible) return;
        const pa = (mm.geometry as THREE.BufferGeometry).getAttribute('position');
        for (let i = 0; i < pa.count; i++) {
          v.fromBufferAttribute(pa, i).applyMatrix4(mm.matrixWorld);
          const lp = this.body.worldToLocal(v.clone());
          if (lp.x < best) {
            best = lp.x;
            this.billTip.copy(lp);
          }
        }
      });
      void pivot;
      eachMaterial(inst.root, (mat, mesh) => {
        const s = mat as THREE.MeshStandardMaterial;
        mesh.castShadow = true;
        if ('envMap' in s) {
          s.envMap = env;
          s.envMapIntensity = 0.5;
          s.needsUpdate = true;
        }
      });
      this.body.add(this.bundle);
      this.bundle.position.copy(this.billTip).add(V(0.0, -0.01, 0));
    })();
  }
  pose(p: { t: number; pos: THREE.Vector3Like; yaw: number; pitch?: number; roll?: number; clipT: number; bob?: number; scale?: number }) {
    this.group.position.set(p.pos.x, p.pos.y + (p.bob ?? 0), p.pos.z);
    this.group.rotation.set(p.roll ?? 0, p.yaw, p.pitch ?? 0, 'YZX');
    this.group.scale.setScalar(p.scale ?? 1);
    this.inst.pose(0, p.clipT);
    // the bundle swings a little under the bill
    this.bundle.rotation.z = 0.25 * Math.sin(p.t * 3.1);
  }
}
