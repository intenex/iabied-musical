import * as THREE from 'three';
import type { Lab } from './index.ts';
import { KitchenSet, LAMP_OUT } from '../look/toy/set.ts';
import { CAMERAS, type CamSpec } from '../look/toy/set-layout.ts';
import type { StageState, PropState } from '../../show/stage/blocking.ts';

/**
 * THE TOY KITCHEN SET on its own (no cast): the master wide through the night,
 * the area wides, the prop states and close looks at the printed props.
 *
 *   npx tsx render/frames.ts --lab look-toy-set --video easy-3d --at 0,1,2,3 --out <dir>
 *   npx tsx render/frames.ts --lab look-toy-set --video easy-3d --w 1080 --h 1920 --at 0,3 --out <dir>
 *
 *   t = 0  master wide, 12:00 a.m. (lamp on, laptop on, the ice cube most of the way)
 *   t = 1  master wide, 4:00 a.m.
 *   t = 2  master wide, 6:00 a.m. (the grey hour)
 *   t = 3  master wide, 6:40 a.m. (dawn: the sun's beam across the table)
 *   t = 4  window wide, 1:21 a.m., the window open (scene 06)
 *   t = 5  kitchen wide, the freezer open, the kettle hissing
 *   t = 6  door wide, 2:51 a.m., the front door open onto the landing (scene 10)
 *   t = 7  hall wide, dawn (scene 19: Ada's doorway)
 *   t = 8  reverse (from the window back into the room), midnight
 *   t = 9..10   the lamp going out at 9.0 (LAMP_OUT s), held dark after
 *   t = 11 the table top close: letter, glass, phone up, mugs, the carton
 *   t = 12 the offer letter, close
 *   t = 13 Ada's homework on the fridge, close
 *   t = 14 the kettle shrieking, close
 *   t = 15 the letter face down at dawn, table close
 *   t = 16 bird's-eye plan of the room (layout check)
 *   t = 17 the wall clock and the hall doorway (June's single background)
 *   t = 18 Felix's single background (the kitchen and the door)
 *   t = 19 master wide at dawn with the lamp off (the sun's beam on its own)
 *   t = 20 down the hall to Ada's door, dawn · 21 the same at 1 a.m. (her nightlight)
 *   t = 22 Felix's phone face up (the notification), close
 *
 * Query: &samples=N (default 4) · &clock=H (override the clock)
 */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

let set: KitchenSet;

interface View {
  cam: CamSpec | ((P: boolean) => CamSpec);
  clock: number;
  props: Record<string, string | number | [string | number, string | number | undefined, number]>;
}

const C = (k: keyof typeof CAMERAS) => (P: boolean) => (P ? CAMERAS[k].port : CAMERAS[k].land);
const cam = (pos: [number, number, number], target: [number, number, number], fov: number): CamSpec => ({ pos, target, fov, focus: Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]) });
const base = { lamp: 'on', window: 'closed', door: 'closed', phone: 'down', laptop: 'on', icecube: 0.85, freezer: 'closed', kettle: 'off' };

const VIEWS: Record<number, View> = {
  0: { cam: C('wide'), clock: 0.0, props: { ...base } },
  1: { cam: C('wide'), clock: 4.0, props: { ...base, icecube: 0.1 } },
  2: { cam: C('wide'), clock: 5.95, props: { ...base, icecube: 0 } },
  3: { cam: C('wide'), clock: 6.67, props: { ...base, icecube: 0, letter: 'facedown' } },
  4: { cam: C('window'), clock: 1.35, props: { ...base, window: 'open', icecube: 0.45 } },
  5: { cam: C('kitchen'), clock: 1.0, props: { ...base, freezer: 'open', kettle: 'hiss', icecube: 0.55 } },
  6: { cam: C('door'), clock: 2.85, props: { ...base, door: 'open', icecube: 0.15 } },
  7: { cam: C('hall'), clock: 6.7, props: { ...base, icecube: 0 } },
  8: { cam: C('reverse'), clock: 0.0, props: { ...base } },
  9: { cam: C('wide'), clock: 2.9, props: { ...base, lamp: ['off', 'on', 9.0] } },
  11: { cam: (P) => (P ? cam([0.3, 1.25, 0.95], [0.12, 0.66, -0.02], 50) : cam([0.35, 1.18, 0.9], [0.12, 0.68, -0.02], 40)), clock: 1.1, props: { ...base, phone: 'up', icecube: 0.5 } },
  12: { cam: (P) => cam([0.28, 0.98, 0.0], [0.28, 0.63, -0.02], P ? 50 : 34), clock: 0.2, props: { ...base } },
  13: { cam: (P) => cam([1.75, 1.2, -0.85], [1.9, 1.12, -1.61], P ? 42 : 30), clock: 1.4, props: { ...base } },
  14: { cam: (P) => cam([0.95, 1.2, -1.15], [1.3, 1.05, -1.95], P ? 55 : 42), clock: 5.23, props: { ...base, kettle: 'shriek', icecube: 0 } },
  15: { cam: (P) => (P ? cam([-0.2, 1.3, 1.0], [0.15, 0.66, -0.05], 55) : cam([-0.3, 1.25, 1.05], [0.15, 0.66, -0.05], 42)), clock: 6.67, props: { ...base, letter: 'facedown', icecube: 0 } },
  16: { cam: (P) => cam([0.1, 9.5, 0.4], [0.1, 0, 0.35], P ? 62 : 38), clock: 0.0, props: { ...base } },
  17: { cam: (P) => cam([0.6, 1.25, 0.4], [-2.0, 1.4, -1.2], P ? 55 : 36), clock: 0.5, props: { ...base } },
  18: { cam: (P) => cam([-0.6, 1.2, 0.6], [2.0, 1.2, -1.0], P ? 55 : 36), clock: 0.5, props: { ...base } },
  19: { cam: C('wide'), clock: 6.67, props: { ...base, icecube: 0, lamp: 'off' } },
  20: { cam: C('hall'), clock: 6.67, props: { ...base } },
  21: { cam: C('hall'), clock: 1.0, props: { ...base } },
  22: { cam: (P) => cam([0.62, 0.95, -0.05], [0.44, 0.63, -0.3], P ? 50 : 36), clock: 3.7, props: { ...base, phone: 'up' } },
};

function stateAt(v: View, t: number): StageState {
  const props: Record<string, PropState> = {};
  for (const [k, val] of Object.entries(v.props)) {
    if (Array.isArray(val)) props[k] = { value: val[0], prev: val[1], since: val[2] };
    else props[k] = { value: val, prev: undefined, since: -1e9 };
  }
  return { t, actors: {}, props };
}

const lab: Lab = {
  duration: 20,
  async setup(cin) {
    set = await KitchenSet.create(cin);
    cin.scene.add(set.root);
    cin.samples = SAMPLES;
    // profiling: &off=pendant,bounce,… turns lights off; &hide=room,kitchen,furniture,city,props hides parts
    for (const name of (q.get('off') ?? '').split(',').filter(Boolean)) {
      const l = (set.lights as unknown as Record<string, THREE.Light>)[name];
      if (l) l.visible = false;
      if (name === 'shadows') cin.renderer.shadowMap.enabled = false;
    }
    for (const name of (q.get('hide') ?? '').split(',').filter(Boolean)) {
      if (name === 'props') for (const p of Object.values(set.pr.props)) p.obj.visible = false;
      const part = (set as unknown as Record<string, { root?: THREE.Object3D }>)[name];
      if (part?.root) part.root.visible = false;
    }
  },
  frame(cin, t) {
    cin.begin();
    const key = t >= 9 && t < 11 ? 9 : Math.round(t);
    const v = VIEWS[key] ?? VIEWS[0];
    const P = cin.portrait;
    cin.frame(t, (sub) => {
      const c = typeof v.cam === 'function' ? v.cam(P) : v.cam;
      cin.shot(V(...c.pos), V(...c.target), { fov: c.fov, focus: c.focus, aperture: 0.003 });
      const clock = q.has('clock') ? Number(q.get('clock')) : v.clock + (key === 9 ? (sub.t - 9) / 3600 : 0);
      set.update({ t: sub.t, frameT: sub.frameT, state: stateAt(v, sub.t), clock });
      cin.scene.background = new THREE.Color(0x05070b);
      const G = cin.grade;
      G.exposure = 1.0;
      G.bloom = 0.16;
      G.bloomRadius = 0.75;
      G.halation = 0.1;
      G.vignette = 0.28;
      G.aberration = 0.1;
      G.grain = 0.02;
      G.contrast = 1.04;
      G.saturation = 1.04;
      G.lift = [0.004, 0.005, 0.009];
    });
    void LAMP_OUT;
  },
};
export default lab;
