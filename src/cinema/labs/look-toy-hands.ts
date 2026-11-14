import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HAND_BONES, HANDS, HAND_STYLE, NAIL_LOOK, buildHand, buildNails, handBindJoints, nailColor, poseHand, type FingerPose, type HandWho } from '../look/toy/hands.ts';
import { vinyl } from '../look/toy/materials.ts';
import { DIMS, FACE } from '../look/toy/rig.ts';
import { CUP_GRIP, CUP_HOLD_FINGERS, cupAxis, type CupKind } from '../look/toy/character.ts';

/**
 * THE TOY HAND LAB: the shared five-finger hand (src/cinema/look/toy/hands.ts) on its own, in every preset, for look-dev.
 *
 *   npx tsx render/frames.ts --lab look-toy-hands --video easy-3d --at 0,1,2 --out <dir>
 *
 *   t = 0      every preset, the backs of the hands (fingers up)
 *   t = 1      the same, the palms
 *   t = 2      the same, from the thumb's side
 *   t = 3..13  each preset (HANDS order) close, three-quarter from the back
 *   t = 14..16 round the glass, a mug, the carton (character.ts cupHold: CUP_HOLD_FINGERS round cupAxis), the fingers' side
 *   t = 17     flat on the table (TABLE_FINGERS), from the front and above
 *   t = 18..20 the cups from the thumb's side (through the clear glass), 21..23 from above
 *   t = 24..29 the presets after the eleventh (HANDS order: 24 is the twelfth, brow), as t = 3..13
 *   t = 30     one hand, free: &pose=<a HANDS name> &az=<deg round it; 0 the back, 180 the palm, 90 the thumb's side>
 *              &el=<deg above> &dist=<m> (anim-r3)
 *   t = 31..33 June's hand beside Felix's, relaxed: the backs, the palms, three-quarter from the thumb's side
 * &who=june|felix|okafor|ada (default felix): whose hand (hands.ts HAND_STYLE); &samples=N (default 4)
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const WHO = (q.get('who') ?? 'felix') as HandWho;
/** the hand's world scale (a figure's S × DIMS.hand) */
const K = 1.5;
const kOf = (who: HandWho) => DIMS[who].S * DIMS[who].hand;
const NAMES = Object.keys(HANDS) as (keyof typeof HANDS)[];
/** the cup grips (character.ts cupHold at this lab's hand scale) */
const CUPS: CupKind[] = ['cupS', 'cupM', 'cupL'];
const TABLE_FINGERS: FingerPose = { curl: [0.1, 0.12, 0.14], tip: 0.25, spread: 0.06, thumb: 0.05, thumbCurl: 0.1 };

interface LabHand {
  frame: THREE.Group;
  bones: THREE.Bone[];
}
let hands: LabHand[] = [];
/** June's and Felix's, side by side (t = 31..33) */
let pair: LabHand[] = [];
let makePair: () => LabHand[] = () => [];
let cup: THREE.Mesh;
let cupClear: THREE.MeshPhysicalMaterial;
let cupSolid: THREE.Material;
let table: THREE.Mesh;

function makeHand(g: THREE.BufferGeometry, m: THREE.Material, scene: THREE.Object3D, nails?: THREE.BufferGeometry, nailM?: THREE.Material, k = K, who: HandWho = WHO): LabHand {
  const frame = new THREE.Group();
  frame.scale.set(k * HAND_STYLE[who].broad, k, k);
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
  if (nails && nailM) {
    const nm = new THREE.SkinnedMesh(nails, nailM);
    nm.bind(sk, new THREE.Matrix4());
    nm.frustumCulled = false;
    nm.receiveShadow = true;
    frame.add(nm);
  }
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
  duration: 34,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    const skinOf = (who: HandWho) => vinyl({ color: FACE[who].skin, rough: 0.5, sheen: 0.3, coat: 0.18, coatRough: 0.42, wrap: 0.45, sss: [0.95, 0.42, 0.3], speckle: 0.025, medium: 'skin', aoAlb: 0.5, ao: true, env, envI: 0.4, direct: 0.7 });
    const nailOf = (who: HandWho) => vinyl({ color: nailColor(FACE[who].skin), rough: NAIL_LOOK.rough, sheen: NAIL_LOOK.sheen, coat: NAIL_LOOK.coat, coatRough: NAIL_LOOK.coatRough, wrap: 0.45, sss: [0.95, 0.42, 0.3], speckle: 0.025, medium: 'skin', aoAlb: 0.5, ao: true, env, envI: 0.4, direct: 0.7 });
    const NO_NAILS = (q.get('toyoff') ?? '').split(',').includes('nails');
    const g = buildHand(WHO);
    const skin = skinOf(WHO);
    const ng = NO_NAILS ? undefined : buildNails(WHO), nm = nailOf(WHO);
    hands = NAMES.map(() => makeHand(g, skin, cin.scene, ng, nm));
    // (June's and Felix's side by side: built when a view first asks for them)
    makePair = () => (['june', 'felix'] as HandWho[]).map((w) => (w === WHO ? makeHand(g, skin, cin.scene, ng, nm, kOf(w), w) : makeHand(buildHand(w), skinOf(w), cin.scene, NO_NAILS ? undefined : buildNails(w), nailOf(w), kOf(w), w)));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), vinyl({ color: 0x40505e, rough: 0.9, coat: 0, sheen: 0, env, envI: 0.3 }));
    back.position.set(0, 0, -1.2);
    back.receiveShadow = true;
    cin.scene.add(back);
    cupSolid = vinyl({ color: 0xd0674c, rough: 0.35, coat: 0.55, sheen: 0, env, envI: 0.5 });
    cupClear = new THREE.MeshPhysicalMaterial({ color: 0xdfeef5, roughness: 0.08, transparent: true, opacity: 0.32, envMap: env, envMapIntensity: 0.6, depthWrite: false });
    cup = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), cupSolid);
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
      for (const h of [...hands, ...pair]) h.frame.visible = false;
      cup.visible = false;
      table.visible = false;
      let cam = { pos: V(0, 0, 1), target: V(0, 0, 0), fov: 30 };
      if (view <= 2) {
        NAMES.forEach((n, i) => {
          const h = hands[i];
          poseLab(h, HANDS[n]);
          const at = V((i % 6) * 0.17 - 0.425, 0.12 - Math.floor(i / 6) * 0.2, 0);
          const yv = view === 0 ? V(0, 0, 1) : view === 1 ? V(0, 0, -1) : V(1, 0, 0);
          place(h, at, V(0, 1, 0), yv);
        });
        cam = { pos: V(0, -0.02, 1.0), target: V(0, -0.02, 0), fov: 40 };
      } else if (view === 30) {
        // one hand, free (&pose, &az, &el, &dist)
        const name = (q.get('pose') ?? 'relaxed') as keyof typeof HANDS;
        const h = hands[0];
        poseLab(h, HANDS[name] ?? HANDS.relaxed);
        place(h, V(0, -0.075, 0), V(0, 1, 0), V(0, 0, 1));
        const az = (Number(q.get('az') ?? 20) * Math.PI) / 180, el = (Number(q.get('el') ?? 15) * Math.PI) / 180, dist = Number(q.get('dist') ?? 0.34);
        cam = { pos: V(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist), target: V(0, 0, 0), fov: 26 };
      } else if (view >= 31) {
        // June's beside Felix's, each at its own size
        if (!pair.length) pair = makePair();
        pair.forEach((h, i) => {
          poseLab(h, HANDS.relaxed);
          const yv = view === 31 ? V(0, 0, 1) : view === 32 ? V(0, 0, -1) : V(0.8, 0, 0.6);
          place(h, V(i * 0.14 - 0.07, -0.075, 0), V(0, 1, 0), yv);
        });
        cam = { pos: V(0, 0.01, 0.42), target: V(0, 0, 0), fov: 30 };
      } else if (view <= 13 || view >= 24) {
        // (presets past the eleventh: t = 24 on, as t = 3..13)
        const i = Math.min(NAMES.length - 1, view <= 13 ? view - 3 : view - 13);
        const h = hands[i];
        poseLab(h, HANDS[NAMES[i]]);
        place(h, V(0, -0.075, 0), V(0, 1, 0.1), V(0.5, 0, 1));
        cam = { pos: V(0.1, 0.03, 0.3), target: V(0, 0.0, 0), fov: 26 };
      } else if (view <= 16 || view >= 18) {
        const ci = view <= 16 ? view - 14 : (view - 18) % 3;
        const look = view <= 16 ? 'fingers' : view <= 20 ? 'thumb' : 'above';
        const kind = CUPS[ci];
        const ax = cupAxis(kind, K);
        const h = hands[0];
        poseLab(h, { ...CUP_HOLD_FINGERS[kind], wrap: { y: ax.y, z: ax.z, r: ax.r, rise: ax.rise } });
        // the cup upright, its axis along the hand's X (the thumb side up), the hand round its side: fingers along -Z, the
        // back of the hand toward +X (so the fingers wrap the cup's -Z side and the thumb its +Z side)
        place(h, V(0, 0, 0), V(0, 0, -1), V(1, 0, 0));
        h.frame.updateMatrixWorld(true);
        const axisAt = V(ax.x, ax.y, ax.z).applyMatrix4(h.frame.matrixWorld);
        cup.visible = true;
        cup.material = kind === 'cupS' ? cupClear : cupSolid;
        const rw = CUP_GRIP[kind].r;
        const ht = kind === 'cupS' ? 0.115 : kind === 'cupM' ? 0.1 : 0.2;
        cup.scale.set(rw, ht, rw);
        cup.position.copy(axisAt).add(V(0, ht * 0.02, 0));
        const off = look === 'fingers' ? V(0.06, 0.05, -0.26) : look === 'thumb' ? V(-0.06, 0.06, 0.26) : V(-0.03, 0.3, 0.02);
        cam = { pos: axisAt.clone().add(off), target: axisAt.clone().add(V(0.02, 0.0, 0)), fov: 28 };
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
