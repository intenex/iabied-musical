import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import { LumenLines } from './lines.ts';
import { ORDER } from './forms.ts';
import { Character, type Pose } from './character.ts';
import { JUNE_DESIGN, FELIX_DESIGN } from './cast.ts';
import { KitchenSet } from './set.ts';
import { Props } from './props.ts';
import { LAYOUT } from './layout.ts';
import { RIG, syncFills } from './light.ts';
import { add, blinkAt, breath, lag, mouthAt, visemeKeys, type Word } from './perform.ts';
import { springKick, springStep, wobble, minJerk } from '../../kit/motion.ts';

/**
 * THE TEST MOMENT (identical brief for the four look-dev directions):
 * a kitchen at 1 a.m. JUNE at her laptop, FELIX across the table mid-laugh
 * with his offer letter. The lab's time picks the frame:
 *   0      wide two-shot (16:9)
 *   1      June close-up, speaking ("O"), eyes on Felix, laptop light on her face
 *   2      Felix close-up, mid-laugh, letter in hand
 *   3      the two-shot recomposed for 9:16 (render at 1080×1920)
 *   4–6    motion test: Felix says "Nobody can predict the future" (12 fps);
 *          June listens (breathing, a glance at the letter and back)
 *
 * TIMING (tweak here): the line's word times are what ElevenLabs would return.
 */
export const LINE_WORDS: Word[] = [
  { text: 'Nobody', t0: 4.1, t1: 4.6, stress: 1 },
  { text: 'can', t0: 4.64, t1: 4.8 },
  { text: 'predict', t0: 4.84, t1: 5.3, stress: 0.6 },
  { text: 'the', t0: 5.33, t1: 5.42 },
  { text: 'future', t0: 5.46, t1: 5.95, stress: 0.8 },
];
/** the nod lands on "NO-body", Felix blinks at the comma of breath, June glances at the letter and back */
const T_NOD = 4.08;
const T_FELIX_BLINK = 5.31;
const T_LETTER_UP = 4.86;
const T_LETTER_WAG = 5.48;
const T_GLANCE_DOWN = 4.72;
const T_GLANCE_BACK = 5.28;
const KEYS = visemeKeys(LINE_WORDS, {
  nobody: ['L', 'O', 'MBP', 'A', 'L', 'I'],
  can: ['K', 'A', 'L'],
  predict: ['MBP', 'K', 'E', 'L', 'I', 'K', 'L'],
  the: ['TH', 'E'],
  future: ['FV', 'U', 'CH', 'K'],
});

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inWin = (t: number) => t >= 3.9 && t <= 6.3;

export class Moment {
  readonly lines: LumenLines;
  readonly set: KitchenSet;
  readonly props: Props;
  readonly june: Character;
  readonly felix: Character;
  private jEye = V();
  private fEye = V();

  constructor(readonly cin: Cinema) {
    cin.scene.background = new THREE.Color(0x010204);
    this.set = new KitchenSet(cin, cin.scene);
    this.props = new Props(cin.scene);
    this.lines = new LumenLines(cin, { order: ORDER.lines, mirrorOrder: ORDER.mirror });
    const T = LAYOUT.table;
    this.lines.setMirror(T.y, T.cx, T.cz, T.hx, T.hz, T.r);
    cin.scene.add(this.lines.group);
    this.june = new Character(cin.scene, JUNE_DESIGN, LAYOUT.june);
    this.felix = new Character(cin.scene, FELIX_DESIGN, LAYOUT.felix);
  }

  /* ---------------------------------------------------------------- acting */

  junePose(t: number, still: number): Pose {
    if (t >= 10) return { ...this.junePose(0, 0), face: { lid: 0.2 } };
    const b = breath(t, 4.6, 0.7);
    const face = { lid: 0.42, browIn: 0.12, browKnit: 0.4, browUp: -0.15, smile: -0.06 };
    let look: THREE.Vector3 = this.fEye.clone();
    let extraYaw = 0, extraPitch = 0;
    if (still === 1) {
      // speaking: an open "O", worried brows
      Object.assign(face, { jaw: 0.4, round: 0.72, browIn: 0.22, browKnit: 0.45, lid: 0.36 });
    }
    let blink = 0;
    if (inWin(t)) {
      // a glance down at the letter and back (saccades are quick; the head follows late and less)
      const down = minJerk((t - T_GLANCE_DOWN) / 0.07) * (1 - minJerk((t - T_GLANCE_BACK) / 0.07));
      const letter = V(0, 0.02, 0).applyMatrix4(this.props.letterM);
      look = this.fEye.clone().lerp(letter, down);
      const hd = springStep(t, T_GLANCE_DOWN + 0.05, 1.6, 0.8) - springStep(t, T_GLANCE_BACK + 0.06, 1.6, 0.8);
      extraYaw += hd * 0.12;
      extraPitch += hd * 0.13;
      blink = blinkAt(t, [T_GLANCE_BACK + 0.02]);
      // a flicker of doubt on "predict"
      Object.assign(face, { browAsym: -0.35 * (springStep(t, 5.0, 1.8, 0.7) - springStep(t, 5.75, 1.5, 0.8)) });
    }
    return {
      face: { ...face, blink },
      look,
      lean: 0.1,
      twist: 0.05,
      breath: b,
      shrug: 0.08 + 0.04 * b,
      yaw: extraYaw + 0.02 * Math.sin(t * 0.7),
      pitch: extraPitch + 0.03 + 0.012 * Math.sin(t * 0.9 + 1),
      roll: -0.05,
      handL: { pos: V(-0.49, 0.777, -0.1), dir: V(1, -0.08, 0.06), palm: V(0, -1, 0), shape: 'type' },
      handR: { pos: V(-0.54, 0.776, 0.1), dir: V(1, -0.05, -0.12), palm: V(0, -1, 0.05), shape: 'rest' },
    };
  }

  felixPose(t: number, still: number): Pose {
    if (t >= 10) return { ...this.felixPose(0, 0), face: t >= 13.6 ? { smile: 1, jaw: 0.55, teeth: 1, squint: 0.9, browUp: 0.45, wide: 0.3 } : {}, pitch: 0, roll: 0 };
    const b = breath(t, 3.8, 0.2);
    // base: mid-laugh, head back, letter up
    let face = { smile: 1, jaw: 0.46, teeth: 1, squint: 0.85, browUp: 0.45, wide: 0.3 } as Record<string, number>;
    let pitch = -0.06, roll = 0.08, lean = -0.04;
    let handPos = V(0.5, 0.9, -0.02);
    let tilt = 0;
    let blink = 0;
    let laughBob = 0.012 * Math.sin(t * 15) * (still === 2 || still === 0 || still === 3 ? 1 : 0);
    if (inWin(t)) {
      // speaking with a grin
      const m = mouthAt(t, KEYS, 1.05);
      face = add({ smile: 0.45, browUp: 0.3, squint: 0.25, teeth: 0.2 }, m) as Record<string, number>;
      face.smile = Math.max(0.2, (face.smile ?? 0) - (m.round ?? 0) * 0.5);
      // the nod on "NO-body", a lift on "pre-DICT", a tilt on "FU-ture"
      const nod = springKick(t, T_NOD, 2.2, 0.45) * 0.16;
      const lift = springStep(t, 4.82, 2.0, 0.6) * -0.05;
      pitch = -0.02 + nod + lift + springKick(t, 5.44, 2.4, 0.5) * 0.05;
      roll = 0.03 + 0.06 * springStep(t, 5.4, 1.6, 0.6);
      lean = -0.01 + 0.03 * springStep(t, 4.8, 1.5, 0.7);
      blink = blinkAt(t, [T_FELIX_BLINK]);
      // the letter: a small dip (anticipation), up and toward June, a wag on "future"
      const up = springStep(t, T_LETTER_UP, 2.1, 0.55);
      const dip = Math.exp(-(((t - (T_LETTER_UP - 0.07)) / 0.06) ** 2)) * 0.012;
      handPos = V(0.53 - 0.06 * up, 0.86 + 0.06 * up - dip, -0.02 + 0.012 * up);
      tilt = 0.22 * up + 0.12 * wobble(t, T_LETTER_WAG, 2.6, 0.32);
      laughBob = 0;
    }
    const lock = lag(t, (s) => this.felixPitchAt(s), 2.4, 0.3) - this.felixPitchAt(t);
    return {
      face: { ...face, blink },
      look: this.jEye.clone(),
      pitch: pitch + laughBob,
      roll,
      lean,
      twist: -0.04,
      breath: b,
      yaw: 0.015 * Math.sin(t * 0.8),
      hairLag: [0, -lock * 6],
      handL: { pos: V(0.5, 0.777, 0.15), dir: V(-1, -0.06, 0.05), palm: V(0, -1, 0), shape: 'rest' },
      handR: {
        pos: handPos,
        dir: V(-0.3 - tilt * 0.6, 1, 0.05).normalize(),
        palm: V(-0.8, 0.12 + tilt * 0.2, 0.55).normalize(),
        shape: 'hold',
        elbow: 0.25,
      },
    };
  }

  /** Felix's head pitch alone (for the hair spring) */
  private felixPitchAt(t: number) {
    if (!inWin(t)) return -0.06;
    return -0.02 + springKick(t, T_NOD, 2.2, 0.45) * 0.16 + springStep(t, 4.82, 2.0, 0.6) * -0.05 + springKick(t, 5.44, 2.4, 0.5) * 0.05;
  }

  /* ---------------------------------------------------------------- shots */

  shot(t: number) {
    const cin = this.cin;
    const P = cin.portrait;
    const still = Math.floor(t + 1e-6);
    if (t >= 10) {
      // dev turntables (not part of the test): 10–12 June's head, 12–14 Felix's; 0 = straight on, +1 = profile
      const ch = t < 12 ? this.june : this.felix;
      const u = (t - (t < 12 ? 10 : 12)) * 0.5;
      const h = ch.headPoint(V(0, -0.005, 0));
      const f = ch.headPoint(V(0, -0.005, 1)).sub(h).setY(0).normalize();
      const side = V(-f.z, 0, f.x);
      const a = u * Math.PI * 0.5;
      const dir = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      cin.shot(h.clone().addScaledVector(dir, 0.75).add(V(0, 0.01, 0)), h, { fov: 22, aperture: 0 });
      return 0;
    }
    if (inWin(t) && !P) {
      // motion test: dialogue coverage. June in profile in the left foreground (her glance reads
      // in profile), Felix three-quarter front beyond her, speaking.
      cin.shot(V(-1.15, 1.34, 1.66), V(-0.1, 1.14, 0.0), { fov: 30, aperture: 0 });
      return 0.008;
    }
    if (still === 1) {
      // from near Felix's eyeline, swung 24° toward the camera side; June on the left third, looking right
      const h = this.june.headPoint(V(0, -0.012, 0.0));
      const toF = this.fEye.clone().sub(h).setY(0).normalize().applyAxisAngle(V(0, 1, 0), -0.42);
      const cam = h.clone().addScaledVector(toF, 0.95).add(V(0, -0.025, 0));
      const right = V().crossVectors(h.clone().sub(cam), V(0, 1, 0)).normalize();
      cin.shot(cam, h.clone().addScaledVector(right, P ? 0.0 : 0.045).add(V(0, -0.012, 0)), { fov: P ? 30 : 19.5, aperture: 0 });
      return 0.014;
    }
    if (still === 2) {
      // from near June's eyeline, swung toward the camera side; Felix on the right third, the letter on the left
      const h = this.felix.headPoint(V(0, -0.012, 0.0));
      const toJ = this.jEye.clone().sub(h).setY(0).normalize().applyAxisAngle(V(0, 1, 0), 0.42);
      const cam = h.clone().addScaledVector(toJ, 1.25).add(V(0, -0.01, 0));
      const right = V().crossVectors(h.clone().sub(cam), V(0, 1, 0)).normalize();
      cin.shot(cam, h.clone().addScaledVector(right, P ? 0.0 : -0.12).add(V(0, -0.06, 0)), { fov: P ? 32 : 23, aperture: 0 });
      return 0.009;
    }
    if (P || still === 3) {
      // 9:16: from Felix's shoulder side, the table running away from us, June beyond
      cin.shot(V(1.72, 1.72, 3.25), V(0.17, 1.12, -0.05), { fov: 52, aperture: 0 });
      return 0.004;
    }
    cin.shot(V(0, 1.52, 3.2), V(0, 1.04, -0.1), { fov: 37, aperture: 0 });
    return 0.004;
  }

  /* ---------------------------------------------------------------- frame */

  update(sub: SubFrame) {
    const t = sub.t;
    const still = Math.floor(sub.frameT + 1e-6);
    const cin = this.cin;
    // eye targets from the previous solve (heads barely move between passes)
    this.felix.pose(this.felixPose(t, still));
    this.june.pose(this.junePose(t, still));
    this.jEye.copy(this.june.headPoint(V(0, 0.003, 0.08)));
    this.fEye.copy(this.felix.headPoint(V(0, 0.002, 0.085)));
    // letter hangs from Felix's grip
    this.props.letterOn = true;
    const L = new THREE.Matrix4().copy(this.felix.wrist[1]).multiply(new THREE.Matrix4().makeTranslation(0.03, 0.17, -0.062)).multiply(new THREE.Matrix4().makeRotationZ(0.12)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    this.props.placeLetter(L);
    const fp = this.felixPose(t, still);
    const jp = this.junePose(t, still);
    const fa = this.felix.aimHead(this.jEye, 0.75);
    const ja = this.june.aimHead(this.fEye, 0.72);
    fp.yaw = (fp.yaw ?? 0) + fa.yaw;
    fp.pitch = (fp.pitch ?? 0) + fa.pitch * 0.6;
    jp.yaw = (jp.yaw ?? 0) + ja.yaw;
    jp.pitch = (jp.pitch ?? 0) + ja.pitch * 0.6;
    this.felix.pose(fp);
    this.june.pose(jp);
    const aperture = this.shot(sub.frameT);
    const eye = cin.camera.position;
    syncFills(eye);
    RIG.key.copy(LAYOUT.lamp.pos).add(V(0, 0.03, 0));
    this.set.lines.aperture = aperture;
    this.lines.aperture = aperture;
    this.lines.sync();
    this.lines.begin();
    this.set.update(cin.camera, this.lines);
    this.props.draw(this.lines, eye, t);
    this.june.draw(this.lines, eye);
    this.felix.draw(this.lines, eye);
    this.lines.end();
    const G = cin.grade;
    G.exposure = 1.0;
    G.bloom = 0.34;
    G.bloomRadius = 0.5;
    G.halation = 0.1;
    G.vignette = 0.42;
    G.grain = 0.025;
    G.aberration = 0.35;
    G.contrast = 1.06;
    G.lift = [0.002, 0.003, 0.006];
  }
}
