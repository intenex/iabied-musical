import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { RH_POSES } from '../../../heroes/hand-real.ts';
import { PcRealHand, pcFrames as boneFrames, PC_ANATOMY as ANATOMY, boneOf, clonePose, pcPalmSurface as palmSurface, ArmRig, type HandPose } from '../../../heroes/pc-hand.ts';
import { operatorSleeve } from './v3-hand.ts';
import type { Sphere } from '../../../kit/contact.ts';

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];

/**
 * THE OPERATOR'S HAND for the EMERGENCY STOP (S8 "Press the emergency stop!"). The real hand (heroes/hand-real.ts; sweep 8,
 * the user: "still super weird looking") in the operator's cuff and jacket (v3-hand operatorSleeve), posed per sub-frame from a CONTACT: the caller says which point
 * of the hand touches which world point, and the hand is placed so that point lands exactly there (it touches; it never
 * passes through). Two poses blend: LIFT (the index and middle fingers a little hooked, to lift a guard from its front
 * edge) and PRESS (open and softly cupped, the palm leading onto a button).
 *
 *   const hand = await OperatorHand.create(cin);  group.add(hand.group);     // setup
 *   hand.solve({ pose: 0..1 (LIFT → PRESS), contact: 'pads' | 'heel', at: world point, fingers: world dir,
 *                back: world dir (the back of the hand, roughly up) })       // where the root goes
 *   hand.apply(pos, quat, pose, visible, curl, wrist)                        // every sub-frame
 *   hand.point('pads' | 'heel', pose) → hand-frame point (metres)            // for checks
 *   hand.spheres() → Sphere[]   collision spheres (world, a hair inside the skin) for kit/contact's probe
 *
 * The hand's frame (ay-hand): X along the fingers, Y out of the back of the hand, Z = X × Y (the thumb toward
 * −Z: a right hand). The forearm and sleeve run back along −X from the wrist.
 */

const SKIN = 0xc39a80;
/** the part of the palm that meets a big button: along the palm and across it (hand frame, m) */
const PALM_CONTACT = [0.06, 0.01] as const;
/** a per-digit extra curl (rad, from apply()'s `curl`) spreads over the three joints in these shares (knuckle, middle, end) */
const CURL_SHARE = [0.45, 0.35, 0.2];
const POSES = (() => {
  // lifting a guard's lip (sweep 9, the critic: a stiff claw, every finger hooked, the thumb stabbing down): the index and
  // middle a little bent under the lip, the ring and little fingers relaxed in a soft cascade, the thumb loose by the index
  const lift = RH_POSES.rest();
  lift.fingers.forEach((f, i) => {
    f.flex = [[0.2, 0.32, 0.18], [0.22, 0.36, 0.2], [0.3, 0.46, 0.26], [0.38, 0.54, 0.3]][i] as [number, number, number];
  });
  lift.thumb = { flex0: 0.3, swing: -0.4, roll: -0.4, flex: [0.22, 0.18] };
  // the palm on a mushroom button: the fingers curve down round its far side, the thumb comes down loosely round its near side
  // (RH_POSES.press's thumb stood off, straight, at a right angle: a stiff stick stabbing the desk)
  const press = RH_POSES.press();
  press.fingers.forEach((f, i) => {
    f.flex = [f.flex[0] + 0.1 + 0.015 * i, f.flex[1] + 0.14, f.flex[2] + 0.1];
  });
  press.thumb = { flex0: 0.14, swing: -0.2, roll: -0.42, flex: [0.42, 0.36] };
  return { lift, press };
})();

function mix(a: HandPose, b: HandPose, k: number, curl?: number[]): HandPose {
  const P = clonePose(a);
  P.fingers.forEach((f, i) => {
    f.flex = f.flex.map((x, j) => x + (b.fingers[i].flex[j] - x) * k + (curl?.[i] ?? 0) * CURL_SHARE[j]) as [number, number, number];
    f.yaw = a.fingers[i].yaw + (b.fingers[i].yaw - a.fingers[i].yaw) * k;
  });
  const ta = a.thumb, tb = b.thumb;
  P.thumb = { flex0: ta.flex0 + (tb.flex0 - ta.flex0) * k, swing: ta.swing + (tb.swing - ta.swing) * k, roll: ta.roll + (tb.roll - ta.roll) * k, flex: [ta.flex[0] + (tb.flex[0] - ta.flex[0]) * k, ta.flex[1] + (tb.flex[1] - ta.flex[1]) * k] };
  return P;
}

export interface HandPlace {
  pose: number;
  contact: 'pads' | 'heel';
  at: THREE.Vector3;
  fingers: THREE.Vector3;
  back: THREE.Vector3;
  visible?: boolean;
}

export class OperatorHand {
  readonly real: PcRealHand;
  readonly group = new THREE.Group();
  readonly root: THREE.Group;
  private heel: THREE.Vector3;
  private frames: THREE.Matrix4[] = boneFrames(POSES.lift);
  /** where the forearm points back to (world); null keeps its line */
  elbow: THREE.Vector3 | null = null;
  /** the elbow and upper arm (pc-hand ArmRig): `arm.shoulder` (world, from the elbow); null = a straight sleeve */
  readonly arm: ArmRig;

  private constructor(cin: Cinema) {
    this.real = new PcRealHand({ skin: SKIN, veins: 0.55, env: 0.1 }, cin.envMap);
    this.root = this.real.group;
    this.group.add(this.root);
    this.heel = palmSurface(PALM_CONTACT[0], PALM_CONTACT[1]);
    this.arm = new ArmRig(operatorSleeve(this.real.bones[0], cin.envMap), cin.envMap);
    this.group.add(this.arm.group);
    this.group.visible = false;
  }

  static async create(cin: Cinema) {
    return new OperatorHand(cin);
  }

  /** the contact point in the hand's frame for a pose: the index/middle finger pads, or the heel of the palm */
  point(contact: 'pads' | 'heel', pose: number) {
    if (contact === 'heel') return this.heel.clone();
    const F = boneFrames(mix(POSES.lift, POSES.press, pose));
    const out = new THREE.Vector3();
    for (const d of [0, 1]) {
      const D = ANATOMY.digits[d];
      // the pad: most of the way along the end segment, on its palm side (−Y of the segment)
      const p = new THREE.Vector3(D.len[2] * 0.62, -D.r[3] * 0.92, 0).applyMatrix4(F[boneOf(d, 2)]);
      out.add(p.multiplyScalar(0.5));
    }
    return out;
  }

  /** where the hand's root goes for a contact (nothing applied) */
  solve(o: HandPlace) {
    const X = o.fingers.clone().normalize();
    const Z = new THREE.Vector3().crossVectors(X, o.back).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const c = this.point(o.contact, o.pose).applyQuaternion(quat);
    return { pos: o.at.clone().sub(c), quat };
  }

  /** pose the hand (pose 0..1 LIFT → PRESS) with its root at pos/quat; `curl` adds a curl per digit (rad, [index,
   *  middle, ring, pinky, thumb]; the thumb's is ignored): fingers opening in flight, trailing an impact; `wrist` (rad)
   *  is how far the hand is bent back (+, fingers up) or forward (−) from the forearm, which keeps its line */
  apply(pos: THREE.Vector3, quat: THREE.Quaternion, pose: number, visible = true, curl?: number[], wrist = 0) {
    this.group.visible = visible;
    if (!visible) return;
    const P = mix(POSES.lift, POSES.press, pose, curl);
    this.root.quaternion.copy(quat);
    this.root.position.copy(pos);
    this.root.updateMatrixWorld(true);
    // the forearm points back at the elbow (the wrist bends to suit, softly up to its limits); or keeps its line
    if (this.elbow) {
      const d = this.elbow.clone().sub(pos).normalize().applyQuaternion(quat.clone().invert());
      const soft = (x: number, m: number) => m * Math.tanh(x / m);
      const flex = soft(Math.atan2(d.y, -d.x), 0.95), dev = soft(Math.atan2(d.z, Math.hypot(d.x, d.y)), 0.42);
      P.armDir = [-Math.cos(flex) * Math.cos(dev), Math.sin(flex) * Math.cos(dev), Math.sin(dev)];
    } else P.armDir = [-Math.cos(wrist), Math.sin(wrist), 0];
    this.frames = boneFrames(P);
    this.real.setPose(P);
    this.real.group.updateMatrixWorld(true);
    this.arm.update(this.real.bones[0].matrixWorld);
  }

  /** collision spheres along every digit segment and over the palm (world), a hair inside the skin */
  spheres(): Sphere[] {
    const out: Sphere[] = [];
    if (!this.group.visible) return out;
    const M = this.root.matrixWorld;
    for (let d = 0; d < 5; d++) {
      const D = ANATOMY.digits[d];
      for (let k = 0; k < 3; k++) {
        const f = this.frames[boneOf(d, k)];
        for (let j = 0; j < 3; j++) {
          const u = (j + 0.5) / 3;
          const p = new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(f).applyMatrix4(M);
          out.push({ c: p, r: (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85, part: `${DIGITS[d]}.${k}` });
        }
      }
    }
    for (const [x, z] of [
      [0.03, -0.02],
      [0.03, 0.015],
      [0.06, -0.02],
      [0.06, 0.015],
    ]) {
      const p = new THREE.Vector3(x, -0.002, z).applyMatrix4(this.frames[1]).applyMatrix4(M);
      out.push({ c: p, r: 0.016, part: 'palm' });
    }
    return out;
  }

  /** place the hand so its contact point lands exactly on o.at */
  place(o: HandPlace) {
    const r = this.solve(o);
    this.apply(r.pos, r.quat, o.pose, o.visible ?? true);
  }
}
