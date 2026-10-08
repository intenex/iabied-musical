import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { Lab } from './index.ts';
import { buildSet, TABLE_Y, type ToySet } from '../look/toy/set.ts';
import { ToyCharacter, VISEMES, mouthAt, blinkAt, lerpMouth, addMouth, type CharPose, type ArmPose } from '../look/toy/character.ts';
import { MOUTH_REST, type MouthShape } from '../look/toy/materials.ts';
import { springStep, springKick, minJerk, follow, curve } from '../kit/motion.ts';
import { noise1 } from '../kit/anim.ts';

/**
 * LOOK-DEV for the show's book scenes: the DESIGNER TOY direction.
 * Soft matte-vinyl characters (src/cinema/look/toy/), sculpted as signed-distance shapes and baked
 * to meshes once (in Web Workers), posed by pure functions of time, in a contemporary city kitchen
 * at 1 a.m.: a warm mustard pendant (its cone leans toward Felix), the laptop's blue on June, a cool
 * window and a warm shelf LED behind her.
 *
 *   npx tsx render/frames.ts --lab look-toy --video easy-3d --at 0,1,2 --out <dir>
 *   npx tsx render/frames.ts --lab look-toy --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   motion test: --at 4,4.0833,…,6 (12 fps)
 *
 *   t = 0      16:9 wide two-shot (both, the table, the window and the moon)
 *   t = 1      June close-up, speaking (an open "A"), eyes on Felix, the laptop's glow on her face
 *   t = 2      Felix close-up, mid-laugh, the offer letter in his hand
 *   t = 3      the two-shot recomposed for 9:16 (render at 1080×1920): staged in depth from the corner
 *   t = 4..6   motion test: Felix "Nobody can predict the future" (a viseme track, a nod on "nobody",
 *              one blink, the letter raised and beaten on "predict" and "future"); June listens
 *              (breath, a glance to the letter and back, a skeptical brow)
 *   t = 10..17 debug head cameras (June/Felix: front, three-quarter, profile, back), 19 Felix's letter hand
 *
 * Query: &samples=N (default 4) · &hide=june,felix,set,june:hair,felix:outer… · &solo=pendant|laptop|moon|fill|kicker…
 *
 * HOW A SCENE ENGINE DRIVES THIS (the pieces a full engine reuses)
 *   - characters: ToyCharacter.create(id, env) once; per sub-frame c.pose(CharPose) (character.ts header):
 *     mouth from mouthAt(t, visemeTrack) (ElevenLabs word/character timings → visemes), blinkAt(t, times),
 *     look targets (the other's faceWorld(), cheated toward the lens by EYE_CHEAT in two-shots), brows,
 *     lids, squint from the line's audio tag ([tired] → lids/brows), head nods on *emphasis* words with
 *     springStep/springKick, arm presets (rest on the table, raise a held prop, point) solved by IK.
 *   - cameras: wide / two-shot / close-up are functions of the posed heads (cuCam: head-relative,
 *     CU.az off the speaker's facing, looking room ahead of the eyes), so coverage follows the acting.
 *   - the set and its light rig are static; only the props a line touches move.
 */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const SAMPLES = q.has('samples') ? Number(q.get('samples')) : 4;
/** look-dev debugging: &hide=june,felix,set,june:hair,felix:outer… */
const HIDE = (q.get('hide') ?? '').split(',').filter(Boolean);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

let set: ToySet;
let june: ToyCharacter;
let felix: ToyCharacter;

// ---------------------------------------------------------------- staging constants
/** the motion test's line, syllable onsets (s after t = 4) */
const LINE_T0 = 0.22;
const VIS: { t: number; v: keyof typeof VISEMES; w?: number }[] = [
  { t: 0.22, v: 'L', w: 0.55 }, // N-
  { t: 0.29, v: 'O' }, // -o
  { t: 0.37, v: 'MBP' }, // b-
  { t: 0.43, v: 'O', w: 0.75 }, // -o
  { t: 0.5, v: 'L', w: 0.6 }, // d-
  { t: 0.56, v: 'I' }, // -y
  { t: 0.63, v: 'E', w: 0.55 }, // c-
  { t: 0.69, v: 'A' }, // -a-
  { t: 0.76, v: 'L', w: 0.5 }, // -n
  { t: 0.81, v: 'MBP' }, // p-
  { t: 0.87, v: 'U', w: 0.6 }, // -r-
  { t: 0.92, v: 'E' }, // -e
  { t: 0.98, v: 'L', w: 0.55 }, // d-
  { t: 1.03, v: 'I' }, // -i-
  { t: 1.09, v: 'E', w: 0.4 }, // -ct
  { t: 1.14, v: 'L', w: 0.7 }, // th-
  { t: 1.19, v: 'E', w: 0.6 }, // -e
  { t: 1.26, v: 'FV' }, // f-
  { t: 1.33, v: 'U' }, // -u
  { t: 1.42, v: 'U', w: 0.7 }, // -ch-
  { t: 1.5, v: 'O', w: 0.55 }, // -ure
];
const LINE_END = 1.6;

// ---------------------------------------------------------------- performances
function rest(c: ToyCharacter, side: 'L' | 'R', dx = 0, dz = 0, hand: ArmPose['hand'] = 'rest'): ArmPose {
  // the wrist on the table (figure space), lifted clear of the top by the sleeve's thickness
  const a = c.armRest(side, hand);
  const lift = c.id === 'june' ? 0.046 : 0.03;
  const tableFig = TABLE_Y - 0.27;
  a.wrist.y = tableFig + lift;
  a.wrist.x += dx;
  a.wrist.z += dz;
  return a;
}

/** world direction → figure-space direction of a character */
function dirFig(c: ToyCharacter, d: THREE.Vector3) {
  return d.clone().applyQuaternion(c.root.quaternion.clone().invert());
}

/** Felix's left hand holding the letter up toward `toward` (world), raised `up` (0 = on the table, 1 = shown) */
function felixLetterArm(t: number, up: number, toward: THREE.Vector3, wag: number, high = 0): ArmPose {
  const base = rest(felix, 'L', 0.0, -0.02, 'hold');
  // raised out to his left at shoulder height, beside his face (never over his mouth); `high` lifts it for a close-up
  const raised = V(0.2 - 0.03 * high, 0.3 + 0.08 * high, 0.16 - 0.02 * high);
  const wrist = base.wrist.clone().lerp(raised, up);
  wrist.x += wag * 0.012;
  wrist.y += wag * 0.008;
  // the hand: fingers up, the palm (and the letter gripped in the fist) toward the camera
  const camFig = dirFig(felix, toward.clone().sub(felix.root.position)).normalize();
  const Zh = V(0.2 * (1 - up), 1, 0.25 + 0.6 * (1 - up)).normalize();
  const Yh = camFig.clone().negate().addScaledVector(Zh, camFig.dot(Zh)).normalize();
  const Xh = new THREE.Vector3().crossVectors(Yh, Zh).normalize();
  const qShown = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xh, Yh, Zh));
  const tilt = new THREE.Quaternion().setFromAxisAngle(Yh, wag * 0.14);
  const handQuat = tilt.multiply(qShown);
  return { wrist, hand: 'hold', handQuat, pole: V(0.4, -1, -0.5).normalize() };
}

interface Perf {
  june: CharPose;
  felix: CharPose;
}

function breath(t: number, period: number, phase: number) {
  return 0.5 + 0.5 * Math.sin(((t + phase) / period) * Math.PI * 2);
}
function idleHead(t: number, seed: number, amt = 1) {
  return { yaw: noise1(t * 0.35, seed) * 0.03 * amt, pitch: noise1(t * 0.3, seed + 7) * 0.02 * amt, roll: noise1(t * 0.25, seed + 13) * 0.02 * amt };
}

/**
 * eyelines cheated toward the lens in two-shots: each looks at a point between the other's face and
 * the camera, so the faces read three-quarter instead of profile (close-ups don't cheat: their cameras do)
 */
const EYE_CHEAT = 0.4;
function cheat(target: THREE.Vector3, cam: THREE.Vector3, k: number) {
  return target.clone().lerp(cam, k);
}

/** the held stills: June tired and serious, Felix mid-laugh with the letter up */
function stillPerf(t: number, view: number, cam: THREE.Vector3): Perf {
  const k = view === 1 || view === 2 ? 0 : EYE_CHEAT;
  const jl = cheat(felix.faceWorld(), cam, k);
  const fl = cheat(june.faceWorld(), cam, k);
  const juneSpeaking = view === 1;
  const jp: CharPose = {
    lean: 0.06,
    breath: 0.4,
    look: jl,
    headFollow: 0.72,
    head: { roll: -0.05, pitch: 0.02, yaw: 0 },
    lids: 0.22,
    brows: { L: { raise: 0.1, worry: 0.45 }, R: { raise: 0.15, worry: 0.5 } },
    mouth: juneSpeaking ? addMouth(VISEMES.A, { open: -0.1, smile: -0.15 }) : addMouth(MOUTH_REST, { smile: -0.1 }),
    arms: { L: rest(june, 'L', 0.01, 0.0), R: rest(june, 'R', 0.0, 0.01) },
  };
  const fp: CharPose = {
    lean: -0.06,
    twist: 0.05,
    breath: 0.7,
    look: fl,
    headFollow: 0.72,
    head: { pitch: -0.1, roll: 0.06, yaw: 0.05 },
    squint: 0.65,
    lids: 0.05,
    brows: { L: { raise: 0.5 }, R: { raise: 0.35 } },
    mouth: VISEMES.laugh,
    arms: { L: felixLetterArm(t, 1, cam, 0, view === 2 ? 1 : 0), R: rest(felix, 'R', 0.0, 0.01) },
  };
  return { june: jp, felix: fp };
}

/** the motion test: u = t - 4 in 0..2 */
function motionPerf(u: number, cam: THREE.Vector3): Perf {
  const jl = cheat(felix.faceWorld(), cam, EYE_CHEAT);
  const fl = cheat(june.faceWorld(), cam, EYE_CHEAT);
  // ---- Felix
  const mouth = (() => {
    let m = mouthAt(u, VIS, 0.1);
    // a triumphant grin after the line
    const grin = springStep(u, LINE_END - 0.02, 2.2, 0.75);
    m = lerpMouth(m, addMouth(VISEMES.smile, { open: 0.12, teeth: 0.6 }), Math.min(1, grin));
    // talking with a smile underneath
    return addMouth(m, { smile: 0.25 * (1 - grin) });
  })();
  // a nod on "nobody": down with anticipation, up, settle (springs)
  const nod = -0.03 * springKick(u, LINE_T0 - 0.12, 2.4, 0.55) + 0.13 * (springStep(u, LINE_T0 - 0.02, 3.2, 0.5) - springStep(u, LINE_T0 + 0.2, 2.6, 0.55));
  // a tilt into "predict", forward on "future"
  const tilt = 0.06 * (springStep(u, 0.78, 2, 0.7) - springStep(u, 1.3, 1.6, 0.7));
  const leanF = 0.05 * springStep(u, 1.2, 1.8, 0.65) - 0.05 * springStep(u, 1.75, 1.5, 0.7);
  // the letter: raised on "nobody", a beat on "predict" and "future", follow-through on the paper
  const up = 0.15 + 0.85 * springStep(u, 0.08, 1.7, 0.72);
  const wag = (t: number) => 0.9 * springKick(t, 0.8, 3.2, 0.35) + 0.8 * springKick(t, 1.26, 3, 0.35);
  const wagF = follow(u, wag, { freq: 3.5, zeta: 0.45 });
  const fBlink = blinkAt(u, [1.0]);
  // brows lift with the emphasis (overlap: they lead the nod)
  const browUp = 0.35 + 0.35 * (springStep(u, LINE_T0 - 0.08, 3, 0.6) - springStep(u, 0.6, 2, 0.8)) + 0.3 * springStep(u, 1.2, 2.4, 0.6);
  const fp: CharPose = {
    lean: 0.02 + leanF,
    twist: 0.04,
    breath: breath(u, 2.6, 0.3),
    look: fl,
    headFollow: 0.72,
    head: { pitch: nod + idleHead(u, 3).pitch - 0.02, yaw: idleHead(u, 3).yaw + 0.03, roll: 0.04 + tilt + idleHead(u, 3).roll },
    blink: fBlink,
    squint: 0.25 + 0.4 * springStep(u, LINE_END - 0.05, 2, 0.8),
    brows: { L: { raise: browUp }, R: { raise: browUp * 0.85 } },
    mouth,
    arms: { L: felixLetterArm(u, up, cam, wagF), R: rest(felix, 'R', 0.0, 0.01) },
  };
  // ---- June listens: breathing, a glance to the letter and back, a skeptical brow
  const letterW = new THREE.Vector3();
  set.letter.getWorldPosition(letterW);
  const glance = minJerk((u - 0.62) / 0.07) - minJerk((u - 1.22) / 0.08);
  const look = jl.clone().lerp(letterW, Math.max(0, Math.min(1, glance)));
  const skeptic = springStep(u, 1.45, 1.6, 0.8);
  const jp: CharPose = {
    lean: 0.06 + 0.012 * breath(u, 3.6, 0),
    breath: breath(u, 3.6, 0),
    look,
    headFollow: 0.68,
    head: { roll: -0.05 + idleHead(u, 9, 0.6).roll, pitch: 0.02 + idleHead(u, 9, 0.6).pitch + 0.015 * glance, yaw: idleHead(u, 9, 0.6).yaw },
    lids: 0.25 - 0.08 * glance,
    blink: blinkAt(u, [1.78]),
    brows: { L: { raise: 0.1 + 0.25 * skeptic, worry: 0.4 }, R: { raise: 0.1 + 0.55 * skeptic, worry: 0.35 - 0.2 * skeptic } },
    mouth: addMouth(MOUTH_REST, { smile: -0.1 - 0.1 * skeptic, press: 0.3 * skeptic }),
    arms: { L: rest(june, 'L', 0.01, 0.0), R: rest(june, 'R', 0.0, 0.01) },
  };
  void curve;
  return { june: jp, felix: fp };
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  aperture: number;
  focus?: number;
}
/** close-ups: the camera sits CU.az off the speaker's facing on the room side, CU.d from the face, looking room ahead of the eyes */
const CU = { az: 0.55, d: 0.8, fov: 26, lead: 0.08, aperture: 0.0035 };
function cuCam(c: ToyCharacter, az: number, d: number, fov: number, lead: number, P: boolean): Cam {
  c.headGroup.updateWorldMatrix(true, false);
  const m = c.headGroup.matrixWorld;
  const rot = new THREE.Quaternion().setFromRotationMatrix(m);
  const ctr = new THREE.Vector3(0, 0.125, 0.04).applyMatrix4(m);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rot).setY(0).normalize();
  const off = new THREE.Vector3(Math.sin(az), 0.04, Math.cos(az)).applyQuaternion(rot).normalize().multiplyScalar(P ? d * 1.25 : d);
  const pos = ctr.clone().add(off);
  const tgt = ctr.clone().addScaledVector(fwd, P ? 0 : lead).add(V(0, P ? -0.06 : -0.02, 0));
  return { pos, tgt, fov: P ? fov * 1.5 : fov, aperture: CU.aperture, focus: pos.distanceTo(c.eyeWorld()) };
}
/** a camera on a character's head: az radians round from its front (+ = toward its left), el up, d metres */
function headCam(c: ToyCharacter, az: number, el: number, d: number, fov: number): Cam {
  c.headGroup.updateWorldMatrix(true, false);
  const m = c.headGroup.matrixWorld;
  const ctr = new THREE.Vector3(0, 0.13, 0.03).applyMatrix4(m);
  const off = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d);
  const rot = new THREE.Quaternion().setFromRotationMatrix(m);
  const pos = ctr.clone().add(off.applyQuaternion(rot));
  return { pos, tgt: ctr, fov, aperture: 0, focus: d };
}
function camFor(view: number, P: boolean, u = 0): Cam {
  // debug views: 10/11 June/Felix head front, 12/13 three-quarter, 14/15 profile, 16/17 back three-quarter
  if (view >= 10 && view <= 17) {
    const c = view % 2 === 0 ? june : felix;
    const k = Math.floor((view - 10) / 2);
    const az = [0, 0.6, 1.5707, 2.4][k];
    return headCam(c, az, 0.08, 0.62, 30);
  }
  if (view === 18) return { pos: V(0, 0.75, 1.6), tgt: V(0, 0.55, 0), fov: 50, aperture: 0 };
  if (view === 19) {
    // Felix's letter hand, close
    const m = felix.handFrame('L');
    const h = new THREE.Vector3(0, 0, 0.05).applyMatrix4(m);
    return { pos: h.clone().add(V(-0.25, 0.05, 0.3)), tgt: h, fov: 30, aperture: 0 };
  }
  if (view === 1) return cuCam(june, -CU.az * 0.8, CU.d, CU.fov, CU.lead, P);
  if (view === 2) {
    const c = cuCam(felix, CU.az, CU.d * 1.14, CU.fov, CU.lead * 0.6, P);
    c.tgt.y -= 0.02;
    return c;
  }
  if (view >= 4) {
    // the motion test: a medium two-shot, a slow push
    const push = minJerk(u / 2);
    const pos = V(0.03, 0.92, 1.8 - 0.06 * push);
    return { pos, tgt: V(0.03, 0.69, 0), fov: 30, aperture: 0.004, focus: 1.7 };
  }
  // 9:16: staged in depth from the front-left corner (June near, Felix beyond), the lamp and window above
  if (P) return { pos: V(-0.55, 1.1, 2.7), tgt: V(0.03, 0.8, 0), fov: 54, aperture: 0.004 };
  return { pos: V(0.0, 0.98, 2.15), tgt: V(0.0, 0.7, -0.05), fov: 33, aperture: 0.005 };
}

// ---------------------------------------------------------------- the eyes' light (view space)
const tmp = new THREE.Vector3();
/** the screen glow's colour on June's skin (linear; #3D7BFF-ish, pre-multiplied) */
const GLOW = [0.04, 0.36, 1.8];
function eyeLights(cin: Cinema, c: ToyCharacter, laptop: number) {
  const cam = cin.camera;
  cam.updateMatrixWorld(true);
  const viewQ = cam.quaternion.clone().invert();
  const eye = c.eyeWorld();
  const toView = (w: THREE.Vector3) => w.clone().applyQuaternion(viewQ).normalize();
  const key = toView(set.bulb.clone().sub(eye));
  const moon = toView(set.lights.moon.position.clone().sub(set.lights.moon.target.position));
  const lapW = new THREE.Vector3();
  set.laptopScreen.getWorldPosition(lapW);
  const blue = toView(lapW.sub(eye));
  const camDir = new THREE.Vector3(0, 0, 1);
  // catchlights: halfway between the light and the lens, so they always read in the iris
  const catch1 = key.clone().multiplyScalar(0.45).add(camDir.clone().multiplyScalar(0.55)).add(tmp.set(-0.08, 0.12, 0)).normalize();
  const catch2 = new THREE.Vector3(0.22, -0.16, 1).normalize();
  const catchBlue = blue.clone().multiplyScalar(0.6).add(camDir.clone().multiplyScalar(0.4)).normalize();
  // the laptop's screen glow on June's skin (stylised: keeps the blue on warm skin)
  c.setGlow(laptop > 0 ? blue : null, new THREE.Color(GLOW[0], GLOW[1], GLOW[2]).multiplyScalar(laptop));
  c.lightEyes({
    key: { dir: key, col: new THREE.Color(1.05, 0.78, 0.52) },
    fill: { dir: moon, col: new THREE.Color(0.08, 0.11, 0.2) },
    blue: { dir: blue, col: new THREE.Color(0.1, 0.22, 0.75).multiplyScalar(laptop) },
    amb: new THREE.Color(0.05, 0.045, 0.05),
    catch1,
    catch2,
    catchBlue,
    catchBlueAmt: laptop * 1.2,
  });
}

// ---------------------------------------------------------------- the lab
const lab: Lab = {
  duration: 8,
  async setup(cin: Cinema) {
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    set = buildSet(r);
    cin.scene.add(set.root);
    [june, felix] = await Promise.all([ToyCharacter.create('june', set.env), ToyCharacter.create('felix', set.env)]);
    june.root.position.copy(set.seats.june.pos);
    june.root.rotation.y = set.seats.june.yaw;
    felix.root.position.copy(set.seats.felix.pos);
    felix.root.rotation.y = set.seats.felix.yaw;
    felix.root.scale.setScalar(1.05);
    cin.scene.add(june.root, felix.root);
    // the letter gripped in Felix's left fist by its bottom edge: the sheet runs along the knuckles (hand X),
    // up out of the fist (hand +Z), its printed face toward the palm side (hand -Y), inside the curled fingers
    const lg = felix.handGroup('L');
    const L = set.letter;
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    L.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Z, Y.clone().negate()));
    L.position.set(0.004, -0.017, 0.028 + 0.074);
    lg.add(L);
    cin.samples = SAMPLES;
    // look-dev: &solo=laptop (or pendant, moon, fill…) keeps one light
    if (q.has('solo')) {
      const keep = q.get('solo');
      set.root.traverse((o) => {
        if ((o as THREE.Light).isLight && !(o as THREE.Light & { isAmbientLight?: boolean }).isAmbientLight) {
          const name = Object.entries(set.lights).find(([, l]) => l === o)?.[0] ?? (o as THREE.Light).name;
          if (name !== keep) (o as THREE.Light).intensity = 0;
        }
      });
    }
    for (const h of HIDE) {
      const [who, part] = h.split(':');
      const obj = who === 'june' ? june.root : who === 'felix' ? felix.root : who === 'set' ? set.root : null;
      if (!obj) continue;
      if (!part) obj.visible = false;
      else obj.traverse((o) => {
        if (o.name === part) o.visible = false;
      });
    }
  },
  frame(cin, t) {
    cin.begin();
    const view = t >= 4 && t <= 6.5 ? 4 : Math.round(t);
    const P = cin.portrait;
    cin.frame(t, (sub) => {
      const u = sub.t - 4;
      const c0 = camFor(view, P, u);
      // pose the characters (the look targets need the other's posed head: two passes)
      for (let pass = 0; pass < 2; pass++) {
        const perf = view === 4 ? motionPerf(u, c0.pos) : stillPerf(sub.t, view === 3 || view >= 10 ? 0 : view, c0.pos);
        june.pose(perf.june);
        felix.pose(perf.felix);
        june.root.updateMatrixWorld(true);
        felix.root.updateMatrixWorld(true);
      }
      const c = camFor(view, P, u);
      cin.shot(c.pos, c.tgt, { fov: c.fov, aperture: c.aperture, focus: c.focus });
      cin.scene.background = new THREE.Color(0x05070b);
      eyeLights(cin, june, 1);
      eyeLights(cin, felix, 0);
      // the ice melts (slowly)
      const melt = 1 - 0.04 * Math.max(0, sub.t);
      set.ice.scale.setScalar(melt);
      const G = cin.grade;
      G.exposure = view === 1 ? 0.94 : 1.0;
      G.bloom = 0.18;
      G.bloomRadius = 0.75;
      G.halation = 0.1;
      G.vignette = 0.3;
      G.aberration = 0.12;
      G.grain = 0.022;
      G.contrast = 1.04;
      G.saturation = 1.04;
      G.lift = [0.004, 0.005, 0.009];
    });
  },
};
export default lab;
