import * as THREE from 'three';
import type { Lab } from './index.ts';
import type { Cinema } from '../cinema.ts';
import { ClearLine } from '../look/clearline/renderer.ts';
import { neutralGrade } from '../look/clearline/color.ts';
import { buildSet, LAMP } from '../look/clearline/set.ts';
import { buildProps, type Props } from '../look/clearline/props.ts';
import { Character, JUNE, FELIX, type CharacterPose, type ArmPose } from '../look/clearline/character.ts';
import { restFace, VISEMES, mouthFrom, type FaceParams } from '../look/clearline/face.ts';
import { HAND, blendHand } from '../look/clearline/hand.ts';
import { visemeKeys, mouthAt, blinkAt, nod, glance, breath, sway, type Word } from '../look/clearline/acting.ts';
import { curveV3, springStep, minJerk } from '../kit/motion.ts';

/**
 * LOOK-DEV for the show's book scenes (docs/16-the-show.md › Look-dev): CLEAR LINE.
 * Modern cel-shaded 3D, ligne-claire ink: flat designed colours in 2–3 hard
 * light bands, a toon rim, crisp outlines with designed weights (heavier
 * silhouettes, lighter folds and overlaps), faces drawn as clean shapes.
 *
 *   npx tsx render/frames.ts --lab look-clearline --video easy-3d --at 0,1,2 --out <dir>
 *   npx tsx render/frames.ts --lab look-clearline --video easy-3d --w 1080 --h 1920 --at 3 --out <dir>
 *   npx tsx render/frames.ts --lab look-clearline --video easy-3d --at 4,4.0833,…,6 --sheet --out <dir>
 *   &cltime=1 logs the lab's own GPU-synced ms per frame (as page warnings); &ss=1..3 sets the
 *   internal supersampling (default 2; ss=3 shows a faint pale line on June's cheek in the close-up,
 *   not yet traced, so the look-dev frames use 2).
 *
 * The moment: a kitchen at 1 a.m. JUNE (laptop glow on her face) and FELIX
 * (mid-laugh, the offer letter held up) at a round table under a pendant.
 *   t = 0          16:9 wide two-shot
 *   t = 1          June close-up, speaking ("A"/"O"), eyes on Felix, laptop light
 *   t = 2          Felix close-up, mid-laugh, letter in hand
 *   t = 3          the two-shot recomposed for 9:16 (render at --w 1080 --h 1920)
 *   t = 4.0–6.0    motion test at 12 fps: Felix says "Nobody can predict the future"
 *                  (visemes from fake word timings, a nod on "nobody", one blink, a flourish
 *                  of the letter); June listens (breathing, a glance at the letter, back)
 *
 * ENGINE API (what a scene engine drives; see each file's header):
 *   look/clearline/renderer.ts   ClearLine(cin): world scene, lights, ink(name, style) → id
 *   look/clearline/toon.ts       toon(lights, { base, shade, id, rim, spec, band, lap, flat, glow, face, frag })
 *   look/clearline/character.ts  new Character(cl, JUNE|FELIX); .pose(CharacterPose):
 *                                  face (FaceParams), look (world point) + headFollow, head yaw/pitch/roll,
 *                                  spine pitch/roll/yaw (lean), breathe, armL/armR { wrist, fwd, back, pole, hand }
 *   look/clearline/face.ts       FaceParams: mouth (VISEMES rest/A/E/O/U/MBP/FV/L/smile/laugh, mouthFrom blends),
 *                                  blinkL/R, lookX/Y, droop, squint, browL/R { raise, inner, outer }, blush
 *   look/clearline/hand.ts       HAND rest/flat/hold/point/open/mug/type, blendHand(a, b, k); Hand.grip(local) for props
 *   look/clearline/acting.ts     visemeKeys(words) + mouthAt(t), blinkAt/autoBlinks, nod, glance, breath, sway
 *   look/clearline/set.ts        buildSet(cl): the kitchen, window, city, table, pendant (the key light)
 *   look/clearline/props.ts      buildProps(cl): laptop (+ screenFrame for the blue light), mugs, glass+ice, box+plant, letter
 */

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const TIME = q.get('cltime') === '1';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- staging (tweak here)
const SEAT_Y = 0.47;
// both chairs are cheated open toward the lens (an animated series' staging); the heads turn part of
// the way to each other (HEAD_FOLLOW) and the eyes do the rest, so faces read in three-quarter
const JUNE_AT = { pos: V(-0.74, SEAT_Y, 0.06), yaw: THREE.MathUtils.degToRad(60) };
const FELIX_AT = { pos: V(0.76, SEAT_Y, 0.06), yaw: THREE.MathUtils.degToRad(-60) };
const HEAD_FOLLOW = { june: 0.6, felix: 0.58 };
/** June's hands on the laptop's palm rest, in the laptop's own frame (x toward the hinge, z toward her right) */
const JUNE_HANDS = { R: V(-0.168, 0.026, 0.078), L: V(-0.172, 0.024, -0.082) };

interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
}
const CAMS: Record<'wide' | 'june' | 'felix' | 'portrait' | 'motion', Cam> = {
  wide: { pos: V(0.0, 1.25, 2.62), tgt: V(0.0, 1.08, -0.1), fov: 36 },
  // the close-ups are aimed at the measured eyes in setup (see aimCloseUps)
  june: { pos: V(0.3, 1.19, 0.82), tgt: V(-0.64, 1.11, 0.05), fov: 21 },
  felix: { pos: V(-0.28, 1.2, 0.84), tgt: V(0.66, 1.13, 0.05), fov: 21 },
  portrait: { pos: V(0.0, 1.2, 2.85), tgt: V(0.0, 1.03, -0.1), fov: 56 },
  motion: { pos: V(0.1, 1.22, 1.6), tgt: V(0.04, 1.1, -0.05), fov: 39 },
};

// Felix's line in the motion test (seconds from t = 4)
const LINE: Word[] = [
  { text: 'Nobody', t0: 0.08, t1: 0.5 },
  { text: 'can', t0: 0.53, t1: 0.7 },
  { text: 'predict', t0: 0.74, t1: 1.12 },
  { text: 'the', t0: 1.14, t1: 1.24 },
  { text: 'future', t0: 1.27, t1: 1.75 },
];
const LINE_KEYS = visemeKeys(LINE);

let cl: ClearLine;
let june: Character;
let felix: Character;
let props: Props;
let juneEyes = V(-0.62, 1.16, 0.05);
let felixEyes = V(0.64, 1.17, 0.05);

// ---------------------------------------------------------------- poses
const arm = (wrist: THREE.Vector3, fwd: THREE.Vector3, back: THREE.Vector3, pole: THREE.Vector3, hand = HAND.rest): ArmPose => ({ wrist, fwd: fwd.normalize(), back: back.normalize(), pole: pole.normalize(), hand });

function face(o: Partial<FaceParams> = {}): FaceParams {
  return { ...restFace(), ...o };
}

const onLaptop = (p: THREE.Vector3) => p.clone().applyMatrix4(props.laptop.matrixWorld);
const lapDir = (x: number, y: number, z: number) => V(x, y, z).transformDirection(props.laptop.matrixWorld);

/** June: tired, serious; at the laptop, eyes on Felix */
function junePose(t: number, mode: 'listen' | 'speak' | 'motion'): CharacterPose {
  const u = t - 4;
  const sw = sway(t, 1.3);
  let f = face({ mouth: { ...VISEMES.rest, smile: 0.02 }, browL: { raise: -0.04, inner: 0.16, outer: 0 }, browR: { raise: -0.02, inner: 0.14, outer: 0 } });
  let look = felixEyes.clone();
  let headYaw = 0.02 * sw, headPitch = 0.02, headRoll = -0.05;
  if (mode === 'speak') {
    f = face({
      mouth: mouthFrom([['A', 0.55], ['O', 0.45]]),
      browL: { raise: 0.1, inner: 0.34, outer: -0.05 },
      browR: { raise: 0.12, inner: 0.3, outer: -0.05 },
    });
    headPitch = -0.02;
    headRoll = -0.07;
  }
  if (mode === 'motion') {
    // listening: a glance down at the letter as he waves it, then back to his face
    const g = glance(u, 1.32, 1.78);
    look = felixEyes.clone().lerp(props.letter.getWorldPosition(new THREE.Vector3()), g);
    f.blinkL = f.blinkR = blinkAt(u, [0.42]);
    f.browL.inner = f.browR.inner = 0.16 + 0.1 * glance(u, 1.4, 1.9);
    f.mouth = mouthFrom([['rest', 1], ['MBP', 0.25 * minJerk((u - 0.9) / 0.3)]]);
    headPitch = 0.02 + 0.03 * g;
    headRoll = -0.05 - 0.03 * minJerk((u - 0.6) / 0.8);
  }
  const b = breath(t, 0.26, 0.4);
  return {
    face: f,
    look,
    headFollow: HEAD_FOLLOW.june,
    head: { yaw: headYaw, pitch: headPitch, roll: headRoll },
    spine: { pitch: 0.12 + 0.006 * sw, roll: 0.03, yaw: 0.05 },
    breathe: b,
    armR: arm(onLaptop(JUNE_HANDS.R), lapDir(1, -0.12, -0.22), V(0, 1, 0), V(-0.45, -0.75, 0.6), blendHand(HAND.rest, HAND.flat, 0.4)),
    armL: arm(onLaptop(JUNE_HANDS.L), lapDir(1, -0.14, 0.3), V(0.05, 1, 0), V(0.4, -0.75, -0.6), HAND.rest),
  };
}

/** where Felix's letter hand is (world), as a function of the motion-test time u */
function felixLetterWrist(u: number) {
  const rest = V(0.56, 1.06, -0.12);
  if (u < 0.6) return rest.clone();
  // the flourish on "predict the future": out toward June on an arc, a shake, back
  return curveV3(u, [
    { t: 0.6, p: rest },
    { t: 0.98, p: V(0.5, 1.11, -0.07) },
    { t: 1.36, p: V(0.44, 1.09, -0.02) },
    { t: 1.62, p: V(0.46, 1.13, -0.03) },
    { t: 2.0, p: V(0.53, 1.07, -0.09) },
  ]);
}

/** Felix: mid-laugh, the letter held up */
function felixPose(t: number, mode: 'laugh' | 'motion'): CharacterPose {
  const u = t - 4;
  const sw = sway(t, 4.1);
  let f = face({
    mouth: { ...VISEMES.laugh },
    squint: 0.55,
    browL: { raise: 0.32, inner: 0.05, outer: 0.08 },
    browR: { raise: 0.26, inner: 0.05, outer: 0.06 },
    blush: 0.08,
  });
  let headPitch = -0.11, headRoll = 0.06, headYaw = 0.0;
  let spinePitch = -0.06;
  let wrist = V(0.56, 1.06, -0.12);
  let letterFwd = V(-0.25, 0.95, 0.1);
  let letterBack = V(0.72, 0.1, -0.68);
  if (mode === 'motion') {
    const mouth = mouthAt(u, LINE_KEYS, { amount: 1 });
    // he ends on a grin
    const grin = minJerk((u - 1.75) / 0.2);
    f = face({
      mouth: mouthFrom([[mouth, 1 - grin], ['smile', grin * 1.0]]),
      squint: 0.18 + 0.35 * grin,
      browL: { raise: 0.18 + 0.2 * Math.exp(-Math.pow((u - 0.2) / 0.25, 2)) + 0.18 * Math.exp(-Math.pow((u - 1.45) / 0.3, 2)), inner: 0.02, outer: 0.06 },
      browR: { raise: 0.14 + 0.2 * Math.exp(-Math.pow((u - 0.2) / 0.25, 2)) + 0.14 * Math.exp(-Math.pow((u - 1.45) / 0.3, 2)), inner: 0.02, outer: 0.05 },
      blush: 0.05,
    });
    f.blinkL = f.blinkR = blinkAt(u, [1.02]);
    headPitch = -0.04 + nod(u, 0.14, 0.13) + 0.04 * Math.sin(u * 2.1) * 0.3 - 0.05 * grin;
    headRoll = 0.03 + 0.04 * minJerk((u - 1.2) / 0.5);
    headYaw = -0.05 * minJerk((u - 0.7) / 0.6);
    spinePitch = -0.04 + 0.08 * minJerk((u - 0.8) / 0.7) - 0.03 * springStep(u, 0.1, 2, 0.5) * 0.5;
    wrist = felixLetterWrist(u);
    // the letter tips toward June as it comes forward, shakes on "future"
    const shake = Math.sin((u - 1.3) * 26) * Math.exp(-Math.max(0, u - 1.3) / 0.18) * (u > 1.3 ? 1 : 0);
    letterFwd = V(-0.25 - 0.25 * minJerk((u - 0.7) / 0.5) + shake * 0.12, 0.95, 0.1);
    letterBack = V(0.72, 0.1, -0.68 + shake * 0.1);
  }
  return {
    face: f,
    look: mode === 'motion' ? juneEyes.clone() : juneEyes.clone().add(V(0, 0.02, 0)),
    headFollow: HEAD_FOLLOW.felix,
    head: { yaw: headYaw + 0.015 * sw, pitch: headPitch, roll: headRoll },
    spine: { pitch: spinePitch + 0.005 * sw, roll: -0.04, yaw: -0.08 },
    breathe: breath(t, 0.3, 2.0),
    armR: arm(wrist, letterFwd, letterBack, V(0.3, -0.8, -0.5), HAND.hold),
    armL: arm(V(0.5, 0.766, 0.25), V(-0.85, -0.1, -0.42), V(0, 1, 0), V(0.3, -0.75, 0.6), blendHand(HAND.rest, HAND.mug, 0.3)),
  };
}

/** the letter hangs from Felix's left hand: pinched at its lower corner */
function poseLetter(u: number, motion: boolean) {
  const lw = 0.216, lh = 0.279;
  // hand geometry frame: +X fingers, +Y back, +Z thumb. Letter: X across (toward the pinky), Y up the fingers, normal toward the palm
  // (the right hand's frame is mirrored, so the sheet's front maps to +Y here to land on the palm side)
  const R = new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0));
  const pinch = V(0.082, -0.026, 0.026);
  const c = pinch.clone().add(V(lh / 2 - 0.03, 0, 0)).add(V(0, -0.004, -(lw / 2 - 0.035)));
  const local = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(R);
  const m = felix.handR.grip(local);
  m.decompose(props.letter.position, props.letter.quaternion, props.letter.scale);
  const flutter = motion ? Math.sin(u * 9) * Math.exp(-Math.abs(u - 1.45) * 2) : 0.3;
  props.bendLetter(0.45, flutter);
}

function poseWorld(t: number, view: number, sub: number) {
  const motion = view >= 4;
  felix.pose(felixPose(sub, motion ? 'motion' : 'laugh'));
  poseLetter(sub - 4, motion);
  june.pose(junePose(sub, motion ? 'motion' : view === 1 ? 'speak' : 'listen'));
  // the laptop's screen is June's key
  const sf = props.screenFrame();
  cl.lights.uLapPos.value.copy(sf.pos);
  cl.lights.uLapN.value.copy(sf.n);
}

function shot(cin: Cinema, view: number) {
  const P = cin.portrait;
  let c: Cam = CAMS.wide;
  if (view === 1) c = CAMS.june;
  else if (view === 2) c = CAMS.felix;
  else if (view === 3) c = P ? CAMS.portrait : CAMS.wide;
  else if (view >= 4) c = CAMS.motion;
  if (P && view === 0) c = CAMS.portrait;
  let fov = c.fov;
  if (P && (view === 1 || view === 2)) fov = c.fov * 1.55;
  if (P && view >= 4) c = { pos: V(-0.3, 1.36, 2.0), tgt: V(0.1, 1.05, -0.05), fov: 48 };
  cin.shot(c.pos, c.tgt, { fov, aperture: 0 });
}

const lab: Lab = {
  duration: 8,
  setup(cin) {
    cin.samples = 1;
    cl = new ClearLine(cin);
    cl.ss = Number(q.get('ss') ?? 2);
    buildSet(cl);
    props = buildProps(cl);
    cl.world.updateMatrixWorld(true);
    june = new Character(cl, JUNE);
    felix = new Character(cl, FELIX);
    june.root.position.copy(JUNE_AT.pos);
    june.root.rotation.y = JUNE_AT.yaw;
    felix.root.position.copy(FELIX_AT.pos);
    felix.root.rotation.y = FELIX_AT.yaw;
    // measure where their eyes are once posed, for the eye-lines
    june.pose(junePose(0, 'listen'));
    felix.pose(felixPose(0, 'laugh'));
    juneEyes = june.eyesWorld();
    felixEyes = felix.eyesWorld();
    // close-ups: 38° off each character's eye-line, toward the camera side, 1.2 m away
    const cu = (eyes: THREE.Vector3, other: THREE.Vector3, sign: number, c: Cam) => {
      const toOther = other.clone().sub(eyes).setY(0).normalize();
      const dir = toOther.applyAxisAngle(V(0, 1, 0), sign * THREE.MathUtils.degToRad(38));
      c.pos.copy(eyes).addScaledVector(dir, 1.2).add(V(0, 0.02, 0));
      c.tgt.copy(eyes).add(V(0, -0.05, 0));
    };
    cu(juneEyes, felixEyes, -1, CAMS.june);
    cu(felixEyes, juneEyes, 1, CAMS.felix);
    void LAMP;
  },
  frame(cin, t) {
    const t0 = performance.now();
    cin.begin();
    const view = t >= 4 ? 4 : Math.floor(t + 1e-6);
    cin.frame(t, (sub) => {
      poseWorld(t, view, view >= 4 ? sub.t : sub.t);
      shot(cin, view);
      neutralGrade(cin.grade);
    });
    if (TIME) {
      const gl = cin.renderer.getContext();
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      console.warn(`[clearline] t=${t.toFixed(3)} ${(performance.now() - t0).toFixed(1)} ms`);
    }
  },
};
export default lab;
