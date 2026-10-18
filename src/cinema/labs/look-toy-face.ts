import * as THREE from 'three';
// LAB_TIMES: 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,25,30
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ToyCharacter, type FacePose } from '../look/toy/character.ts';
import { standPose } from '../look/toy/poses.ts';
import { vinyl } from '../look/toy/materials.ts';
import { VISEME_CH, both, type ChannelPose } from '../look/toy/face-rig.ts';
import type { CharId } from '../look/toy/rig.ts';

/**
 * THE FACE LAB: the toy cast's faces (src/cinema/look/toy/face.ts, face-rig.ts, sculpt-face.ts) through their
 * expressions and mouth shapes, in a soft three-light portrait set. For the face's builders, the acting and the critics.
 *
 *   npx tsx render/frames.ts --lab look-toy-face --video easy-3d --at 0,1,2,...,19 --out <dir> --sheet [--q '&who=felix']
 *
 *   t = 0..19    front:          the expression EXPR[t] (neutral, smile, laugh, sad, worried, angry, surprised, skeptical,
 *                                tender, tired, then the visemes A E I O U MBP FV L TH S)
 *   t = 20..39   three-quarter:  the same
 *   t = 40..59   profile:        the same
 *   &who=june|felix|okafor|ada (default june); &samples=N (default 4); &fov=10&dy=-0.07 (the mouth close); &dx= (aim sideways)
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
const WHO = (q.get('who') ?? 'june') as CharId;
/** &fov= and &dy= (head-relative aim, m): a closer look (the mouth: &fov=10&dy=-0.07) */
const FOV = q.has('fov') ? Number(q.get('fov')) : 24;
const DY = q.has('dy') ? Number(q.get('dy')) : -0.01;
/** &dx= (head-relative, m, the character's left +): aim off the middle (a mouth corner: &fov=3&dx=0.05&dy=-0.07) */
const DX = q.has('dx') ? Number(q.get('dx')) : 0;
/** &ch={"cheekRaiseL":1.2,...}: these channels on every expression (look-dev: a pose before it goes in EXPR); &blink=0..1 */
const CH_OVER: ChannelPose | null = q.has('ch') ? JSON.parse(q.get('ch')!) : null;
const BLINK = q.has('blink') ? Number(q.get('blink')) : 0;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the sheet: a name and the face (the old inputs and the channels) */
export const EXPR: { name: string; face: FacePose }[] = [
  // (every expression a little lopsided, as a face is: L is the character's left)
  { name: 'neutral', face: {} },
  { name: 'smile', face: { ch: { lipCornerPullL: 1, lipCornerPullR: 0.85, cheekRaiseL: 0.8, cheekRaiseR: 0.7, squintL: 0.35, squintR: 0.28, browOuterUpL: 0.2, browOuterUpR: 0.1, browInnerUpL: 0.12, browInnerUpR: 0.08, upperLipRaiseL: 0.1 } } },
  { name: 'laugh', face: { ch: { ...VISEME_CH.laugh, jawOpen: 0.95, lipCornerPullL: 1, lipCornerPullR: 0.9, cheekRaiseL: 1, cheekRaiseR: 0.95, squintL: 0.6, squintR: 0.5, upperLipRaiseL: 0.5, upperLipRaiseR: 0.45, browInnerUpL: 0.4, browInnerUpR: 0.3, browOuterUpL: 0.5, browOuterUpR: 0.35 } } },
  { name: 'sad', face: { ch: { browInnerUpL: 1, browInnerUpR: 0.85, lipCornerDepressL: 0.9, lipCornerDepressR: 0.75, chinRaise: 0.85, lidDownL: 0.3, lidDownR: 0.4, lipPress: 0.25, mouthClose: 0.3 } } },
  { name: 'worried', face: { ch: { browInnerUpL: 0.9, browInnerUpR: 0.75, browDownL: 0.35, browDownR: 0.3, lipStretchL: 0.5, lipStretchR: 0.35, lidUpL: 0.3, lidUpR: 0.2, jawOpen: 0.1, lipCornerDepressL: 0.3, lipCornerDepressR: 0.2 } } },
  { name: 'angry', face: { ch: { browDownL: 1, browDownR: 0.9, squintL: 0.5, squintR: 0.4, lidDownL: 0.35, lidDownR: 0.3, noseWrinkleL: 0.7, noseWrinkleR: 0.55, upperLipRaiseL: 0.65, upperLipRaiseR: 0.5, jawOpen: 0.22, lipStretchL: 0.5, lipStretchR: 0.45, lipCornerDepressL: 0.35, lipCornerDepressR: 0.3, lowerLipDepressL: 0.3, lowerLipDepressR: 0.25 } } },
  { name: 'surprised', face: { ch: { browInnerUpL: 1, browInnerUpR: 0.9, browOuterUpL: 1, browOuterUpR: 0.85, lidUpL: 0.7, lidUpR: 0.6, jawOpen: 0.55, lipFunnel: 0.35 } } },
  { name: 'skeptical', face: { ch: { browOuterUpL: 0.95, browInnerUpL: 0.3, browDownR: 0.7, squintR: 0.55, lipCornerPullL: 0.5, dimpleL: 0.6, mouthSide: 0.4, lipPress: 0.3, cheekRaiseL: 0.2 } } },
  { name: 'tender', face: { ch: { lipCornerPullL: 0.5, lipCornerPullR: 0.4, browInnerUpL: 0.55, browInnerUpR: 0.45, cheekRaiseL: 0.4, cheekRaiseR: 0.35, lidDownL: 0.3, lidDownR: 0.25, squintL: 0.2, squintR: 0.15 } } },
  { name: 'tired', face: { ch: { lidDownL: 0.75, lidDownR: 0.65, browInnerUpL: 0.3, browInnerUpR: 0.25, lipCornerDepressL: 0.25, lipCornerDepressR: 0.2, jawOpen: 0.06 } } },
  ...(['A', 'E', 'I', 'O', 'U', 'MBP', 'FV', 'L', 'TH', 'S'] as const).map((v) => ({ name: v, face: { ch: VISEME_CH[v] as ChannelPose } })),
];

let cast: ToyCharacter;

function stage(cin: Cinema) {
  const env = (() => {
    const pm = new THREE.PMREMGenerator(cin.renderer);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  })();
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), vinyl({ color: 0x3e4a58, rough: 0.9, coat: 0, sheen: 0, env, envI: 0.3 }));
  wall.position.set(0, 2.5, -2.0);
  wall.receiveShadow = true;
  g.add(wall);
  // a portrait key (soft, warm, high and to camera left), a cool fill, a warm rim
  const key = new THREE.SpotLight(0xffd8b0, 26, 12, 0.5, 0.7, 2);
  key.position.set(1.4, 2.6, 2.6);
  key.target.position.set(0, 1.45, 0.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 4;
  g.add(key, key.target);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.7);
  fill.position.set(-3, 1.6, 2);
  g.add(fill);
  const rim = new THREE.DirectionalLight(0xffe0c0, 1.6);
  rim.position.set(-1.2, 3, -3);
  g.add(rim);
  g.add(new THREE.HemisphereLight(0x8090b0, 0x3a2a20, 0.45));
  return { g, env };
}

const lab: Lab = {
  duration: 60,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const { g, env } = stage(cin);
    cin.scene.add(g);
    cast = await ToyCharacter.create(WHO, env);
    cin.scene.add(cast.root);
    cin.samples = SAMPLES;
  },
  frame(cin, t) {
    cin.begin();
    const i = Math.round(t);
    const e = EXPR[i % 20];
    const view = Math.floor(i / 20);
    cin.frame(t, () => {
      const look = V(0, 1.45, 4);
      const face = CH_OVER || BLINK ? { ...e.face, ch: { ...e.face.ch, ...CH_OVER }, blink: BLINK } : e.face;
      cast.pose(standPose(cast, 0, 0.6, 0, { look, ...face }));
      const h = cast.headWorld();
      const az = [0, 0.62, 1.5][view] ?? 0;
      const d = 0.95;
      const pos = h.clone().add(V(Math.sin(az) * d, 0.03, Math.cos(az) * d));
      const aim = h.clone().add(V(Math.sin(az) * 0.04 + DX, DY, Math.cos(az) * 0.04));
      cin.shot(pos.add(V(DX, DY, 0)), aim, { fov: FOV, aperture: 0.002 });
      cin.scene.background = new THREE.Color(0x0c0e12);
      const G = cin.grade;
      G.exposure = 1.0;
      G.bloom = 0.1;
      G.vignette = 0.22;
      G.grain = 0.012;
      G.aberration = 0.08;
    });
  },
};
export default lab;
