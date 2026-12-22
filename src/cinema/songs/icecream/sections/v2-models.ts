import * as THREE from 'three';
import { loadModel, eachMaterial, bounds, type ModelInstance } from '../../../kit/models.ts';

/**
 * VERSE 2's stork (builder C; shots G–H), a real CC BY 4.0 model (docs/models.md, assets/models.json; its credit goes on
 * the separate credit screen, never in the film: docs/models.md). It reads its performance from v2.ts as data (storkPose),
 * so the timing lives in one place.
 *
 * Conventions after setup (the model is re-oriented and re-scaled here): the bird's HEAD points along its holder's local
 * -x, up is +y, origin at the body's centre; ~1.0 m bill tip to tail, wings from the clip `Take 001`.
 *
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
