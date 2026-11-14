import * as THREE from 'three';
// LAB_TIMES: 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ToyCharacter, type FacePose } from '../look/toy/character.ts';
import { standPose } from '../look/toy/poses.ts';
import { vinyl } from '../look/toy/materials.ts';
import { both, type ChannelPose, type VisemeCh } from '../look/toy/face-rig.ts';
import { SHAPE_CH } from '../look/toy/lipsync.ts';
import type { CharId } from '../look/toy/rig.ts';

/**
 * THE LIPS LAB (anim-r3, r3-lips): every mouth shape the lip-sync plays (lipsync.ts, face-rig.ts VISEME_CH), the mouth
 * close, to fit against the reference's crops (docs/progress/anim-r3/lips.md §3). One shape per second:
 *
 *   npx tsx render/frames.ts --lab look-toy-lips --video easy-3d --at 0,1,...,23 --w 640 --h 480 --out <dir> --sheet [--q '&who=felix&view=2']
 *
 *   t = 0..23   SHAPES[t]: rest, MBP, MBP over an open jaw, FV, AH (stressed, mid, small), AW, EH, EE, OH, OO, W, UL, R, CH,
 *               S, TH, L, UH, then smile-talk AH / EE and frown-talk AH / EE
 *   &who=june|felix|okafor|ada (default june); &view=0 front, 1 three-quarter, 2 profile; &fov= (default 9); &dy= (default
 *   -0.062, the mouth) and &fz= (default 0.075: the mouth in front of the head's centre, m); &ch={...} adds channels to every shape; &only={...} replaces the shape at every t (look-dev)
 */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const WHO = (q.get('who') ?? 'june') as CharId;
const VIEW = q.has('view') ? Number(q.get('view')) : 0;
const FOV = q.has('fov') ? Number(q.get('fov')) : 9;
const DY = q.has('dy') ? Number(q.get('dy')) : -0.062;
const FZ = q.has('fz') ? Number(q.get('fz')) : 0.075;
const CH_OVER: ChannelPose | null = q.has('ch') ? JSON.parse(q.get('ch')!) : null;
const ONLY: ChannelPose | null = q.has('only') ? JSON.parse(q.get('only')!) : null;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** a viseme as the lip-sync plays it: its lips from lipsync.ts SHAPE_CH (VISEME_CH with the round's changes, so `&toyoff=`
 *  shows the before), the jaw the syllable's (`jaw`, where the track sets it) */
const vis = (v: VisemeCh, jaw?: number, more: ChannelPose = {}): ChannelPose => ({ ...SHAPE_CH[v], ...(jaw === undefined ? {} : { jawOpen: jaw }), ...more });
/** a warm phrase's corners (lipsync.ts CORNERS warm) with the cheeks: what a vowel is said through */
const SMILE: ChannelPose = { ...both('lipCornerPull', 0.7), ...both('cheekRaise', 0.5), ...both('squint', 0.2) };
/** a hurt or angry phrase's */
const FROWN: ChannelPose = { ...both('lipCornerDepress', 0.6), ...both('browDown', 0.4), chinRaise: 0.2 };
const add = (a: ChannelPose, b: ChannelPose): ChannelPose => {
  const o: Record<string, number> = { ...a };
  for (const k in b) o[k] = (o[k] ?? 0) + ((b as Record<string, number>)[k] ?? 0);
  return o as ChannelPose;
};

export const SHAPES: { name: string; ch: ChannelPose }[] = [
  { name: 'rest', ch: {} },
  { name: 'MBP', ch: vis('MBP', 0.06) },
  { name: 'MBP jaw .3', ch: vis('MBP', 0.3) },
  { name: 'FV', ch: vis('FV') },
  { name: 'AH stressed', ch: vis('A', 0.85) },
  { name: 'AH mid', ch: vis('A', 0.6) },
  { name: 'AH small', ch: vis('A', 0.3) },
  { name: 'AW (job)', ch: vis('AW', 0.65) },
  { name: 'EH', ch: vis('E', 0.5) },
  { name: 'EE', ch: vis('I', 0.3) },
  { name: 'OH', ch: vis('O', 0.45) },
  { name: 'OO', ch: vis('U') },
  { name: 'W', ch: vis('W') },
  { name: 'UL (good)', ch: vis('UL') },
  { name: 'R', ch: vis('R') },
  { name: 'SH/CH', ch: vis('CH', 0.2) },
  { name: 'S', ch: vis('S') },
  { name: 'TH', ch: vis('TH') },
  { name: 'L (tongue)', ch: vis('TONGUE', 0.25, both('upperLipRaise', 0.3)) },
  { name: 'UH', ch: vis('UH') },
  { name: 'smile AH', ch: add(vis('A', 0.6), SMILE) },
  { name: 'smile EE', ch: add(vis('I', 0.3), SMILE) },
  { name: 'frown AH', ch: add(vis('A', 0.6), FROWN) },
  { name: 'frown EE', ch: add(vis('I', 0.3), FROWN) },
];

// (look-dev, r3-lips2: `&set=[["name",{...channels}],...]` plays these shapes instead, one per second, to try a shape's variants in one page load)
if (q.has('set')) {
  const alt = JSON.parse(q.get('set')!) as [string, ChannelPose][];
  SHAPES.length = 0;
  for (const [name, ch] of alt) SHAPES.push({ name, ch });
}

let cast: ToyCharacter;

const lab: Lab = {
  duration: SHAPES.length,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    const g = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), vinyl({ color: 0x3e4a58, rough: 0.9, coat: 0, sheen: 0, env, envI: 0.3 }));
    wall.position.set(0, 2.5, -2.0);
    g.add(wall);
    // the face lab's portrait light: a soft warm key high and to camera left, a cool fill, a warm rim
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
    cin.scene.add(g);
    cast = await ToyCharacter.create(WHO, env);
    cin.scene.add(cast.root);
    cin.samples = 4;
  },
  frame(cin, t) {
    cin.begin();
    const s = SHAPES[Math.min(SHAPES.length - 1, Math.max(0, Math.round(t)))];
    cin.frame(t, () => {
      const face: FacePose = { ch: ONLY ?? { ...s.ch, ...CH_OVER } };
      cast.pose(standPose(cast, 0, 0.6, 0, { look: V(0, 1.45, 4), ...face }));
      const h = cast.headWorld();
      const az = [0, 0.62, 1.5][VIEW] ?? 0;
      const d = 0.95;
      // (the aim is the mouth itself, FZ in front of the head's centre, so the profile frames the lips, not the cheek)
      const aim = h.clone().add(V(0, DY, FZ));
      const pos = aim.clone().add(V(Math.sin(az) * d, 0.03, Math.cos(az) * d));
      cin.shot(pos, aim, { fov: FOV, aperture: 0.002 });
      cin.scene.background = new THREE.Color(0x0c0e12);
      const G = cin.grade;
      G.exposure = 1.0;
      G.bloom = 0.1;
      G.vignette = 0.1;
      G.grain = 0.01;
      G.aberration = 0.05;
    });
  },
};
export default lab;
