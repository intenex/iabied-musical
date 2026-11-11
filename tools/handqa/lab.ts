// HAND LAB: a neutral studio for look-dev on the hands, no film around them.
//   tools/handqa/shot.mts screenshots it. Query: ?kind=old|real&view=back|side|palm|top&pose=rest|point|press|grip|tap
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RealHand, HAND_LOOKS, RH_POSES } from '../../src/cinema/heroes/hand-real.ts';
import { boneFrames, restPose, handField, buildHandGeometry, skinMaterial, NBONES } from '../../src/cinema/heroes/ay-hand.ts';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 960), H = Number(q.get('h') ?? 540);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.setPixelRatio(1);
r.toneMapping = THREE.AgXToneMapping;
r.toneMappingExposure = Number(q.get('exp') ?? 1.2);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(q.get('bg') ?? '#1a1b1e');
const pm = new THREE.PMREMGenerator(r);
const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env;
scene.environmentIntensity = 0.35;
const key = new THREE.DirectionalLight(0xfff1e0, 2.6);
key.position.set(0.5, 1.0, 0.6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -0.3;
key.shadow.camera.right = key.shadow.camera.top = 0.3;
key.shadow.camera.near = 0.1;
key.shadow.camera.far = 3;
key.shadow.bias = -0.0004;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.8);
rim.position.set(-0.6, 0.4, -0.8);
scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.7 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.06;
floor.receiveShadow = true;
scene.add(floor);

const view = q.get('view') ?? 'back';
const cam = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 28), W / H, 0.01, 10);
const tgt = new THREE.Vector3(0.09, 0, 0);
const VIEWS: Record<string, [number, number, number]> = {
  back: [0.09, 0.5, 0.02],
  palm: [0.09, -0.5, 0.02],
  side: [0.09, 0.06, 0.5],
  thumb: [0.12, 0.08, -0.5],
  three: [0.42, 0.34, 0.3],
  threeb: [0.46, 0.3, -0.3],
  tip: [0.62, 0.1, 0.05],
  closea: [0.26, 0.2, 0.14],
  closeb: [0.24, 0.22, -0.16],
  under: [0.3, -0.26, -0.24],
};
cam.position.set(...VIEWS[view]);
cam.up.set(0, 1, 0);
if (view === 'back' || view === 'palm') cam.up.set(1, 0, 0);
if (view.startsWith('close')) tgt.set(0.135, 0, -0.005);
if (q.get('tx')) tgt.set(Number(q.get('tx')), Number(q.get('ty') ?? 0), Number(q.get('tz') ?? 0));
cam.lookAt(tgt);

async function main() {
  const kind = q.get('kind') ?? 'real';
  const poseName = (q.get('pose') ?? 'rest') as keyof typeof RH_POSES;
  if (kind === 'old') {
    const P = restPose();
    const field = handField(P, { shape: { knuckles: 1, thumb: 1, wrist: 1 } });
    const geo = buildHandGeometry(P, field, { cell: 0.0008 });
    const mat = skinMaterial({ color: 0xd4a38c, detail: true });
    const root = new THREE.Group();
    const bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      root.add(b);
      return b;
    });
    const bind = boneFrames(P);
    bones.forEach((b, i) => b.matrix.copy(bind[i]));
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    root.add(mesh);
    root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
    const F = boneFrames(RH_POSES[poseName]());
    bones.forEach((b, i) => {
      b.matrix.copy(F[i]);
      b.matrixWorldNeedsUpdate = true;
    });
    scene.add(root);
  } else {
    const look = (q.get('look') ?? 'operator') as keyof typeof HAND_LOOKS;
    const h = await RealHand.create({ look, env, skin: q.get('skin') === '1' });
    h.setPose(RH_POSES[poseName]());
    scene.add(h.group);
    (window as any).__hand = h;
  }
  r.render(scene, cam);
  (window as any).__ready = true;
}
main().catch((e) => {
  console.error(e);
  (window as any).__ready = 'error: ' + e.message;
});
