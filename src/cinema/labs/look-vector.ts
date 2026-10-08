import * as THREE from 'three';
import type { Lab } from './index.ts';
import { VecStage } from '../look/vector/stage.ts';
import { Person, JUNE, FELIX, restFace, type PersonState } from '../look/vector/person.ts';
import { Kitchen, ORDER, WIDE_LAYOUT, TALL_LAYOUT } from '../look/vector/kitchen.ts';
import { Explain } from '../look/vector/explain.ts';
import { visemeWeights, type VisKey } from '../look/vector/visemes.ts';
import { blink, breath, nod, glance, flick } from '../look/vector/act.ts';
import { curve, hold, move, springStep, easeIO } from '../kit/motion.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev):
 * KINETIC VECTOR (2.5D). Flat vector characters and sets on layered cards in
 * real 3D (src/cinema/look/vector/: stage.ts the compositor, person.ts the
 * character rig and its API, kitchen.ts the set, explain.ts the diagram,
 * visemes.ts mouth shapes, act.ts acting helpers), lit by colour design,
 * with analytic anti-aliasing and per-layer defocus.
 *
 *   npx tsx render/frames.ts --lab look-vector --video easy-3d --at 0,1,2,7 --out <dir>
 *   npx tsx render/frames.ts --lab look-vector --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   motion strip: --at 4,4.0833,…,6 --sheet
 *
 *   t = 0    wide two-shot (16:9)
 *   t = 1    June close-up, speaking ("A"), eyes on Felix, laptop glow on her face
 *   t = 2    Felix close-up, mid-laugh, letter in hand
 *   t = 3    the two-shot recomposed for 9:16 (render at 1080×1920)
 *   t = 4–6  motion test: Felix "Nobody can predict the future", June listens
 *   t = 7    the explain moment: the easy call and the hard call above the table
 * &samples=N sets the stage's motion-blur sub-frames (default 6; 1 is enough live).
 * &hide=a,b hides named parts (e.g. glass, beam, lamp, city0…3, wall, uppers) to isolate a layer.
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = Number(q.get('samples') ?? 6);
/** &hide=glass,beam,… hides named parts (look-dev debugging) */
const HIDE = new Set((q.get('hide') ?? '').split(',').filter(Boolean));

let stage: VecStage;
let june: Person;
let felix: Person;
let set: Kitchen;
let explain: Explain;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

// ------------------------------------------------------------------ poses

function juneRest(): PersonState {
  const face = restFace();
  face.lid = 0.85;
  face.squint = 0.1;
  face.brow = { raise: 0.05, worry: 0.4, knit: 0.1, asym: 0 };
  face.smile = -0.12;
  face.look = [0.75, 0.04];
  return {
    yaw: 0.72,
    pitch: 0.06,
    roll: 0.05,
    lean: 0.1,
    breath: 0.3,
    shrug: 0.1,
    face,
    near: { hand: [0.3, 0.315], bend: -1, handAngle: -0.05, grip: { open: 0.55, point: 0, thumb: 0.4 } },
    far: { hand: [0.34, 0.31], bend: -1, handAngle: 0.05, grip: { open: 0.75, point: 0, thumb: 0.3 } },
  };
}

function felixRest(): PersonState {
  const face = restFace();
  face.mouth = { laugh: 1 };
  face.squint = 1.0;
  face.brow = { raise: 0.6, worry: 0, knit: 0, asym: 0.25 };
  face.look = [0.7, 0.1];
  return {
    yaw: 0.64,
    pitch: -0.1,
    roll: -0.08,
    lean: -0.04,
    breath: 0.5,
    shrug: 0.3,
    face,
    near: { hand: [0.25, 0.53], bend: -1, handAngle: 1.3, grip: { open: 0.0, point: 0, thumb: 0.85 } },
    far: { hand: [0.34, 0.305], bend: -1, handAngle: 0.0, grip: { open: 0.7, point: 0, thumb: 0.3 } },
  };
}

// ------------------------------------------------------------------ the motion test (t 4 … 6)
// Felix: "Nobody can predict the future." Word times as the voice aligner would give them;
// the viseme keys are what the scene engine derives from the voice model's character timing.
export const WORDS = [
  { text: 'Nobody', t0: 4.1, t1: 4.5 },
  { text: 'can', t0: 4.52, t1: 4.68 },
  { text: 'predict', t0: 4.7, t1: 5.04 },
  { text: 'the', t0: 5.06, t1: 5.16 },
  { text: 'future', t0: 5.18, t1: 5.62 },
];
const FELIX_VIS: VisKey[] = [
  { t: 4.11, v: 'L', k: 0.6 }, { t: 4.18, v: 'O' }, { t: 4.27, v: 'MBP' }, { t: 4.34, v: 'A' }, { t: 4.42, v: 'E', k: 0.7 }, { t: 4.48, v: 'I' },
  { t: 4.55, v: 'E', k: 0.6 }, { t: 4.61, v: 'A' }, { t: 4.67, v: 'E', k: 0.6 },
  { t: 4.72, v: 'MBP' }, { t: 4.77, v: 'U', k: 0.7 }, { t: 4.83, v: 'I' }, { t: 4.89, v: 'E', k: 0.7 }, { t: 4.95, v: 'I' }, { t: 5.01, v: 'E', k: 0.6 },
  { t: 5.08, v: 'L', k: 0.8 }, { t: 5.13, v: 'A', k: 0.5 },
  { t: 5.2, v: 'FV' }, { t: 5.28, v: 'U' }, { t: 5.38, v: 'I', k: 0.7 }, { t: 5.46, v: 'U' }, { t: 5.56, v: 'U', k: 0.5 },
];

function felixTalk(t: number): PersonState {
  const st = felixRest();
  const f = st.face;
  const speaking = hold(t, 4.06, 4.12, 5.6, 5.72);
  const end = hold(t, 5.6, 5.9);
  f.mouth = visemeWeights(t, FELIX_VIS, 0.045);
  f.mouth.smile = (f.mouth.smile ?? 0) + end;
  f.squint = 0.3 + 0.45 * end;
  f.lid = 0.35;
  // brows: up for "predict", a smug lift at the end
  const up = springStep(t, 4.66, 2.2, 0.5) - 0.7 * springStep(t, 5.06, 1.6, 0.8);
  f.brow = { raise: 0.2 + 0.65 * up + 0.35 * end, worry: 0, knit: 0, asym: 0.15 + 0.4 * end };
  f.blink = blink(t, 4.92);
  f.look = [0.85, 0.02 - 0.06 * end];
  // head: a nod landing on "NO-body", a tilt into "predict", back and away on "future"
  st.pitch = -0.03 + nod(t, 4.17, 0.11) + 0.05 * hold(t, 4.65, 4.85, 5.05, 5.3) - 0.07 * hold(t, 5.2, 5.5);
  st.roll = curve(t, [{ t: 4.0, v: -0.02 }, { t: 4.75, v: 0.06 }, { t: 5.15, v: 0.0 }, { t: 5.55, v: -0.08 }, { t: 6.0, v: -0.06 }]);
  st.yaw = 0.62 + 0.05 * hold(t, 4.6, 4.9, 5.2, 5.5);
  st.lean = curve(t, [{ t: 4.0, v: -0.01 }, { t: 4.6, v: 0.05 }, { t: 5.1, v: 0.07 }, { t: 5.6, v: -0.03 }, { t: 6.0, v: -0.03 }]);
  st.shrug = 0.08 + 0.35 * hold(t, 5.25, 5.48, 5.75, 6.15);
  st.breath = breath(t, 3.0, 0.15) * (1 - speaking * 0.5);
  // the letter: lifted on "predict" (pull back, rise, overshoot, settle), a flourish on "future"
  const lift = move(t, 4.6, 4.88, { antic: 0.25, over: 0.1, settle: 0.4 });
  st.near.hand = [lerp(0.24, 0.29, lift), lerp(0.47, 0.6, lift)];
  st.near.handAngle = lerp(1.15, 1.32, lift) + flick(t, 5.24, 4.2, 0.2, 0.28);
  return st;
}

function juneListen(t: number): PersonState {
  const st = juneRest();
  const f = st.face;
  st.breath = breath(t, 3.8, 0.55);
  // a glance down at the screen, and back up to him (eyes lead, the head follows a beat later)
  const g = glance(t, 4.42, 5.22, 0.14);
  const gh = glance(t, 4.5, 5.3, 0.22);
  f.look = [lerp(0.75, 0.35, g), lerp(0.04, -0.75, g)];
  st.pitch = 0.06 + 0.07 * gh;
  st.yaw = 0.72 - 0.06 * gh;
  f.blink = blink(t, 5.24);
  // a dry, skeptical brow as he lands "future"
  const sk = hold(t, 5.4, 5.62);
  f.brow = { raise: 0.05 + 0.2 * sk, worry: 0.4 - 0.25 * sk, knit: 0.1, asym: 0.55 * sk };
  f.smile = -0.12 - 0.1 * sk;
  st.roll = 0.05 + 0.03 * sk;
  return st;
}

// ------------------------------------------------------------------ the explain moment (t 7)
function juneExplain(): PersonState {
  const st = juneRest();
  const f = st.face;
  f.mouth = { E: 0.7 };
  f.lid = 0.6;
  f.brow = { raise: 0.25, worry: 0.2, knit: 0, asym: 0.2 };
  f.look = [0.85, 0.25];
  st.lean = 0.14;
  st.yaw = 0.78;
  st.pitch = -0.02;
  st.far = { hand: [0.43, 0.56], bend: -1, handAngle: 0.62, grip: { open: 0.0, point: 1, thumb: 0.2 } };
  return st;
}

function felixExplain(): PersonState {
  const st = felixRest();
  const f = st.face;
  f.mouth = { O: 0.55 };
  f.squint = 0.0;
  f.brow = { raise: 0.75, worry: 0.15, knit: 0, asym: 0.1 };
  f.look = [0.55, 0.6];
  st.pitch = -0.08;
  st.roll = 0.03;
  st.lean = 0.02;
  st.shrug = 0.1;
  st.near = { hand: [0.14, 0.36], bend: -1, handAngle: 1.0, grip: { open: 0.0, point: 0, thumb: 0.85 } };
  return st;
}

// ------------------------------------------------------------------ cameras

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  aperture: number;
}

function camFor(t: number, view: number, P: boolean): Cam {
  if (view === 1) return { pos: V(-0.36, 1.2, 1.02), tgt: V(-0.92, 1.1, 0), fov: 28, aperture: 0.014 };
  if (view === 2) return { pos: V(0.38, 1.22, 1.02), tgt: V(0.9, 1.13, 0), fov: 28, aperture: 0.014 };
  if (view >= 4 && view <= 6 && !P) {
    // a slow push-in across the two-shot: the window, lamp and people slide against each other
    const u = easeIO((t - 4) / 2, 1.6, 2.2);
    return { pos: V(lerp(0.08, -0.04, u), lerp(1.31, 1.28, u), lerp(4.05, 3.7, u)), tgt: V(lerp(0.02, -0.02, u), 1.19, 0), fov: 23, aperture: 0.0025 };
  }
  if (view === 7 && !P) return { pos: V(0, 1.26, 3.45), tgt: V(0, 1.22, 0), fov: 27, aperture: 0.0025 };
  if (P) return { pos: V(0, 1.05, 3.1), tgt: V(0, 1.3, 0), fov: 53, aperture: 0.0025 };
  return { pos: V(0, 1.3, 4.0), tgt: V(0, 1.2, 0), fov: 23, aperture: 0.0025 };
}

// ------------------------------------------------------------------ the lab

const lab: Lab = {
  duration: 8,
  async setup(cin) {
    cin.samples = 1;
    stage = new VecStage(cin);
    stage.vignette = 0.32;
    set = new Kitchen(stage);
    june = new Person(stage, JUNE, { far: ORDER.farArm, torso: ORDER.torso, head: ORDER.head, near: ORDER.juneNear, thumb: ORDER.juneThumb });
    june.facing = 1;
    stage.scene.add(june.root);
    set.chair(june.rig, 'chairJ');
    felix = new Person(stage, FELIX, { far: ORDER.farArm, torso: ORDER.torso, head: ORDER.head, near: ORDER.felixNear, thumb: ORDER.felixThumb });
    felix.facing = -1;
    stage.scene.add(felix.root);
    set.chair(felix.rig, 'chairF');
    felix.thumb.visible = true;
    // light linking: the pendant is gentler on June (the screen keys her), the screen never reaches Felix
    for (const p of [june.head, june.torso, june.armNear, june.armFar]) (p.u.uLGain.value as THREE.Vector2).set(0.28, 1);
    for (const p of [felix.head, felix.torso, felix.armNear, felix.armFar, felix.thumb]) (p.u.uLGain.value as THREE.Vector2).set(1, 0);
    // the letter hangs from Felix's near hand (in his root space: never mirrored)
    felix.root.add(set.parts.letter);
    explain = new Explain(stage, ORDER.diagram);
    await explain.ready;
    for (const p of stage.parts) if (HIDE.has(p.name)) p.material.visible = false;
  },
  frame(cin, t) {
    cin.begin();
    const view = Math.floor(t + 1e-6);
    const P = cin.portrait;
    cin.frame(
      t,
      () => {
        cin.scene.background = new THREE.Color(0);
        // the stage arrives through the HUD (exact colours); keep only a fine film grain on top
        cin.grade.grain = 0.022;
        cin.grade.bloom = 0;
        cin.grade.halation = 0;
      },
      () => {
        stage.render(
          t,
          (ts) => {
            const cam = stage.camera;
            const c = camFor(ts, view, P);
            cam.position.copy(c.pos);
            cam.lookAt(c.tgt);
            cam.fov = c.fov;
            stage.focus = c.pos.distanceTo(c.tgt);
            stage.aperture = c.aperture;
            set.layout = P ? TALL_LAYOUT : WIDE_LAYOUT;
            const L = set.layout;
            june.root.position.set(-L.seatX, 0.46, 0);
            felix.root.position.set(L.seatX, 0.46, 0);
            // light by colour: a warm pendant over the table, the laptop's Cherenkov blue on June
            stage.ambient.setRGB(0.085, 0.09, 0.18);
            const [lamp, screen] = stage.lights;
            lamp.pos.copy(set.lampPos).add(V(0, -0.04, 0));
            lamp.radius = 0.95;
            lamp.color.setRGB(1.0, 0.6, 0.3).multiplyScalar(1.45);
            lamp.dir.set(0, -1, 0);
            lamp.cone = 0.1;
            lamp.tint = 0.12;
            screen.pos.set(L.laptopX + 0.13, 0.87, 0.05);
            screen.radius = 0.42;
            screen.color.setRGB(0.16, 0.42, 1.0).multiplyScalar(3.0);
            screen.dir.set(-1, 0.28, 0).normalize();
            screen.cone = -0.05;
            screen.tint = 0.62;
            // performances
            let js: PersonState;
            let fs: PersonState;
            if (view >= 4 && view <= 6) {
              js = juneListen(ts);
              fs = felixTalk(ts);
            } else if (view === 7) {
              js = juneExplain();
              fs = felixExplain();
            } else {
              js = juneRest();
              fs = felixRest();
              if (view === 1) {
                js.face.mouth = { A: 1 };
                js.face.brow = { raise: 0.3, worry: 0.55, knit: 0, asym: 0.15 };
                js.face.lid = 0.72;
                js.face.squint = 0.12;
              }
            }
            // when June points across the table her far arm must draw over the table top
            june.armFar.renderOrder = view === 7 ? ORDER.juneNear - 1 : ORDER.farArm;
            june.pose(js, cam);
            felix.pose(fs, cam);
            // the letter in Felix's near hand
            const g = felix.handPoint('near', 0.045, 0.0);
            const letter = set.parts.letter;
            letter.position.set(felix.facing * (g.x + 0.05), g.y + 0.078, 0.08);
            letter.rotation.set(0, 0, felix.facing * (-0.1 + (fs.near.handAngle - 1.3) * 0.8));
            const wj = june.rig.localToWorld(V(june.wristNear.x, june.wristNear.y, 0));
            const wj2 = june.rig.localToWorld(V(june.wristFar.x, june.wristFar.y, 0));
            const wf = felix.rig.localToWorld(V(felix.wristFar.x, felix.wristFar.y, 0));
            set.update(ts, cam, [
              new THREE.Vector4(wj.x + 0.04, -wj.z, 0.05, 0.6),
              new THREE.Vector4(wj2.x + 0.04, -wj2.z, view === 7 ? 0 : 0.05, 0.6),
              new THREE.Vector4(wf.x - 0.04, -wf.z, 0.05, 0.6),
            ]);
            // the explain diagram (pops in just before t = 7; hidden elsewhere)
            explain.group.visible = view === 7;
            if (view === 7) {
              const glass = V(L.glass[0], 0.74 + 0.115, L.glass[1]);
              explain.update(ts, 6.15, cam, glass, V(0, 1.36, 0.28), 0.29);
            }
          },
          SAMPLES,
        );
      },
    );
  },
};
export default lab;
