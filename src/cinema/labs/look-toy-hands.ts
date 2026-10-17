import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HAND_BONES, HANDS, buildHand, handBindJoints, poseHand, type FingerPose } from '../look/toy/hands.ts';
import { vinyl } from '../look/toy/materials.ts';
import { FAMILY } from '../look/toy/rig.ts';

/**
 * THE TOY HAND LAB: the shared five-finger hand (src/cinema/look/toy/hands.ts) on its own, in every preset, for look-dev.
 *
 *   npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 0,1,2 --out <dir>
 *
 *   t = 0      every preset, the backs of the hands (fingers up)
 *   t = 1      the same, the palms
 *   t = 2      the same, from the thumb's side
 *   t = 3..13  each preset (HANDS order) close, three-quarter from the back
 *   t = 14..16 round the glass, a mug, the carton (the cup grips, perform.ts CUP_FINGERS)
 *   t = 17     flat on the table (TABLE_FINGERS), from the front and above
 * &samples=N (default 4)
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** the hand's world scale (a figure's S × DIMS.hand) */
const K = 1.5;
const NAMES = Object.keys(HANDS) as (keyof typeof HANDS)[];
/** the cup grips as perform.ts has them (hand space grip position, the cup's world radius, the fingers) */
const CUPS: { pos: [number, number, number]; r: number; f: FingerPose }[] = [
  { pos: [0.002, -0.0377, 0.03], r: 0.037, f: { curl: [0.78, 0.8, 0.84], tip: 0.95, spread: 0.0, thumb: 0.6, thumbCurl: 0.2 } },
  { pos: [0.002, -0.0417, 0.03], r: 0.043, f: { curl: [0.74, 0.78, 0.82], tip: 0.95, spread: 0.0, thumb: 0.85, thumbCurl: 0.35 } },
  { pos: [0.002, -0.0477, 0.028], r: 0.052, f: { curl: [0.58, 0.6, 0.64], tip: 0.95, spread: 0.0, thumb: 0.5, thumbCurl: 0.15 } },
];
const TABLE_FINGERS: FingerPose = { curl: [0.1, 0.12, 0.14], tip: 0.25, spread: 0.06, thumb: 0.05, thumbCurl: 0.1 };

interface LabHand {
  frame: THREE.Group;
  bones: THREE.Bone[];
}
let hands: LabHand[] = [];
let cup: THREE.Mesh;
let table: THREE.Mesh;

function makeHand(g: THREE.BufferGeometry, m: THREE.Material, scene: THREE.Object3D): LabHand {
  const frame = new THREE.Group();
  frame.scale.setScalar(K);
  scene.add(frame);
  const bind = handBindJoints().map((p) => V(p[0], p[1], p[2]));
  const bones = HAND_BONES.map((n, i) => {
    const b = new THREE.Bone();
    b.name = n;
    b.position.copy(bind[i]);
    frame.add(b);
    return b;
  });
  const sk = new THREE.Skeleton(bones, bind.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  const mesh = new THREE.SkinnedMesh(g, m);
  mesh.bind(sk, new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  frame.add(mesh);
  return { frame, bones };
}
function poseLab(h: LabHand, f: FingerPose) {
  const P = poseHand(f);
  h.bones.forEach((b, i) => {
    b.position.copy(P.p[i]);
    b.quaternion.copy(P.q[i]);
  });
}
/** a hand frame: fingers along `z`, the back of the hand toward `y` */
function place(h: LabHand, at: THREE.Vector3, z: THREE.Vector3, y: THREE.Vector3) {
  const Z = z.clone().normalize();
  const Y = y.clone().addScaledVector(Z, -y.dot(Z)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  h.frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  h.frame.position.copy(at);
  h.frame.visible = true;
}

const lab: Lab = {
  duration: 18,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    const g = buildHand();
    const skin = vinyl({ color: FAMILY.skin, rough: 0.5, sheen: 0.3, coat: 0.18, coatRough: 0.42, wrap: 0.45, sss: [0.95, 0.42, 0.3], speckle: 0.025, medium: 'skin', aoAlb: 0.5, ao: true, env, envI: 0.4, direct: 0.7 });
    hands = NAMES.map(() => makeHand(g, skin, cin.scene));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), vinyl({ color: 0x40505e, rough: 0.9, coat: 0, sheen: 0, env, envI: 0.3 }));
    back.position.set(0, 0, -1.2);
    back.receiveShadow = true;
    cin.scene.add(back);
    cup = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), vinyl({ color: 0xa8c8d8, rough: 0.2, coat: 0.6, sheen: 0, env, envI: 0.5 }));
    cup.castShadow = cup.receiveShadow = true;
    cin.scene.add(cup);
    table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.8), vinyl({ color: 0xd8b48a, rough: 0.55, coat: 0.3, env, envI: 0.3 }));
    table.receiveShadow = true;
    cin.scene.add(table);
    const key = new THREE.SpotLight(0xffd2a0, 30, 12, 0.6, 0.6, 2);
    key.position.set(1.2, 2.2, 2.6);
    key.target.position.set(0, 0, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.01;
    key.shadow.radius = 3;
    cin.scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0x9fb4ff, 0.7);
    fill.position.set(-3, 1, 2);
    cin.scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffe0c0, 1.2);
    rim.position.set(-1, 2, -3);
    cin.scene.add(rim);
    cin.scene.add(new THREE.HemisphereLight(0x8090b0, 0x3a2a20, 0.5));
    cin.samples = SAMPLES;
  },
  frame(cin, t) {
    cin.begin();
    const view = Math.round(t);
    cin.frame(t, () => {
      for (const h of hands) h.frame.visible = false;
      cup.visible = false;
      table.visible = false;
      let cam = { pos: V(0, 0, 1), target: V(0, 0, 0), fov: 30 };
      if (view <= 2) {
        NAMES.forEach((n, i) => {
          const h = hands[i];
          poseLab(h, HANDS[n]);
          const at = V((i % 6) * 0.17 - 0.425, i < 6 ? 0.04 : -0.17, 0);
          const yv = view === 0 ? V(0, 0, 1) : view === 1 ? V(0, 0, -1) : V(1, 0, 0);
          place(h, at, V(0, 1, 0), yv);
        });
        cam = { pos: V(0, -0.05, 1.45), target: V(0, -0.06, 0), fov: 40 };
      } else if (view <= 13) {
        const i = Math.min(NAMES.length - 1, view - 3);
        const h = hands[i];
        poseLab(h, HANDS[NAMES[i]]);
        place(h, V(0, -0.075, 0), V(0, 1, 0.1), V(0.5, 0, 1));
        cam = { pos: V(0.1, 0.03, 0.3), target: V(0, 0.0, 0), fov: 26 };
      } else if (view <= 16) {
        const c = CUPS[view - 14];
        const h = hands[0];
        poseLab(h, c.f);
        // the cup upright, its axis along the hand's X (the thumb side up), the hand round its side
        place(h, V(0, 0, 0), V(0, 0, -1), V(1, 0, 0));
        h.frame.updateMatrixWorld(true);
        const axisAt = V(...c.pos).applyMatrix4(h.frame.matrixWorld);
        cup.visible = true;
        // (the cup's top level with the middle of the hand: from above, the fingers' wrap against its rim)
        cup.scale.set(c.r, 0.1, c.r);
        cup.position.copy(axisAt).add(V(0, -0.05, 0));
        cam = { pos: axisAt.clone().add(V(-0.02, 0.36, 0.06)), target: axisAt.clone().add(V(0.0, 0, -0.01)), fov: 30 };
      } else {
        const h = hands[0];
        poseLab(h, TABLE_FINGERS);
        table.visible = true;
        table.position.set(0, -0.02 - 0.0165, 0);
        place(h, V(-0.06, 0, 0), V(1, 0, -0.35), V(0, 1, 0));
        cam = { pos: V(0.04, 0.1, 0.3), target: V(0.04, 0, 0), fov: 30 };
      }
      cin.shot(cam.pos, cam.target, { fov: cam.fov, aperture: 0.0005 });
      cin.scene.background = new THREE.Color(0x101318);
      const G = cin.grade;
      G.exposure = 1.0;
      G.bloom = 0.08;
      G.vignette = 0.2;
      G.grain = 0.01;
      G.aberration = 0.05;
    });
  },
};
export default lab;
