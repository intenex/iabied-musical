import * as THREE from 'three';
import { TIMER, legRails, timerBoxAt } from '../../../heroes/sh-hall-tripod.ts';
import { ShHand } from '../../../heroes/sh-hand.ts';
import { boxOf, contactCheck, type Sphere } from '../../../kit/contact.ts';

/**
 * THE HAND THAT WINDS THE TIMER, in the intro's I7 ("Sixteen hours, overnight."): a real hand in a shirt sleeve (sweep 8,
 * heroes/sh-hand.ts; it was a see-through additive mitten with sausage fingers). It reaches in along its forearm from
 * outside the tripod (under the field camera, which overhangs the timer), pinches the winding key between thumb and
 * index (one pad on each face of the key), turns it with the forearm, as a real wrist winds a key, lets go and withdraws.
 * Nothing but the two pads touches anything (render/qa-contact.ts; the probe is `spheres()`/`boxes()` below).
 *
 *   const h = await TimerHand.create(env); group.add(h.group);
 *   h.update(keyWorld, { reach, turn, pinch, t })   reach 0 away .. 1 on the key (min-jerk: pass a linear share);
 *                                                   turn: the key's turn (rad); pinch 0 open .. 1 closed on the key
 * Geometry is in the timer box's frame (TIMER.yaw): x to the box's right, y up, z out of its face; origin = the key.
 *
 * Tweak: `ARM_DIR` (where the forearm goes), `AWAY` (how far back it waits: out of frame), `COCK` (the wrist's lead on the
 * way in), `FINGER_LAG` in intro.ts (the fingers close after the wrist has landed).
 */

/** where the hand waits before and after: this far (m) back along its own forearm, turned with the key, so it comes in and
 *  withdraws the way a reaching arm does; far enough to be out of the close-up's frame */
const AWAY = 0.36;
/** the forearm's way (the box's frame): out and up to a person standing outside the tripod, on the lens's side of the
 *  front leg and under the camera's base (the base overhangs the timer 0.19 m above the key, so the arm can't rise
 *  straight up). It stays put while the key turns: the hand turns about it, as a wrist winds a key (sweep 8: the whole arm
 *  swung round with the key, through the front leg). This elevation and the key's turns (KEY_FROM, TIMER.wound) keep the fingers,
 *  the palm and the sleeve clear of the box, the front leg's rails and the camera's base (found by search; qa-contact checks it) */
const ARM_DIR = new THREE.Vector3(-0.554, 0.819, -0.148).normalize();
/** the wrist's lead: on the way in the hand is tipped back this far about the pads' line (rad), straightening as it lands */
const COCK = 0.28;
/** how far from the bind pinch the closed hand stays (a share of OPEN): the bind's pads overlap the thin key by a few mm */
const GRIP_OPEN = 0.2;
/** the key is thin: the thumb goes behind it, the index in front (the pads' line runs along the key's face normal, index → thumb) */
const PAD_AXIS = new THREE.Vector3(0, 0, -1);

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);
const minJerk = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u);

export class TimerHand {
  /** placed at the key in world space, turned to the timer box's frame */
  readonly group = new THREE.Group();
  readonly hand: ShHand;
  /** the key's own frame (it turns with the key), for the contact probe */
  private keyFrame = new THREE.Object3D();
  /** the tripod's parts near the hand (the front leg's two rails, the head plate, the camera's base), placed relative to
   *  the key (the tripod's axes: the group's yaw undone), for the probe */
  private rails: THREE.Object3D[] = [];
  private railSize: THREE.Vector3[] = [];

  private constructor(hand: ShHand) {
    this.hand = hand;
    this.group.add(hand.group);
    this.group.add(this.keyFrame);
    const legs = new THREE.Object3D();
    legs.rotation.y = -TIMER.yaw;
    const key = timerBoxAt().add(TIMER.key);
    const part = (pos: THREE.Vector3, quat: THREE.Quaternion, size: THREE.Vector3, name: string) => {
      const o = new THREE.Object3D();
      o.position.copy(pos).sub(key);
      o.quaternion.copy(quat);
      o.name = name;
      legs.add(o);
      this.rails.push(o);
      this.railSize.push(size);
    };
    legRails(0).forEach((r, i) => part(r.pos, r.quat, r.size, `leg rail ${i}`));
    const q0 = new THREE.Quaternion();
    part(V(0, 1.3, 0), q0, V(0.15, 0.045, 0.15), 'head plate');
    part(V(0, 1.3, 0), new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 4), V(0.15, 0.045, 0.15), 'head plate 45');
    part(V(0, 1.345, -0.03), q0, V(0.21, 0.022, 0.38), 'camera base');
    this.group.add(legs);
    this.group.rotation.y = TIMER.yaw;
    this.group.visible = false;
  }

  static async create(env?: THREE.Texture | null) {
    return new TimerHand(await ShHand.create({ env, envAmount: 0.1 }));
  }

  /** the key's centre in world space from the timer face's centre (hall.anchor('timer')) */
  static keyFrom(timerFace: THREE.Vector3) {
    const zAxis = new THREE.Vector3(Math.sin(TIMER.yaw), 0, Math.cos(TIMER.yaw));
    return timerFace.clone().addScaledVector(zAxis, -TIMER.face).add(TIMER.key);
  }

  update(keyWorld: THREE.Vector3, o: { reach: number; turn: number; pinch: number; visible?: boolean; t?: number }) {
    const r = minJerk(Math.min(1, Math.max(0, o.reach)));
    this.group.visible = o.visible !== false && r > 0.0005;
    this.group.position.copy(keyWorld);
    // the hand and the key turn together about the key's axis
    const q = new THREE.Quaternion().setFromAxisAngle(Y, o.turn);
    const axis = PAD_AXIS.clone().applyQuaternion(q);
    this.hand.place(new THREE.Vector3(0, 0, 0), axis, ARM_DIR, { away: AWAY * (1 - r), cock: COCK * (1 - r) });
    this.hand.pose(Math.max(GRIP_OPEN, 1 - Math.min(1, Math.max(0, o.pinch))));
    this.keyFrame.rotation.set(0, o.turn, 0);
    // render/qa-contact.ts: the hand against the key (only the two pads may touch it), the timer box, its bezel and strap
    if (this.group.visible && o.t !== undefined) contactCheck('I7 hand vs timer', o.t, () => this.spheres(), () => this.boxes(), { allow: [{ box: 'key', parts: ['index.tip', 'thumb.tip', 'index.2', 'thumb.2'], depth: 0.0035 }] });
  }

  private spheres(): Sphere[] {
    this.group.updateWorldMatrix(true, true);
    return this.hand.spheres() as Sphere[];
  }

  /** the key (it turns), the timer's box, its bezel and its strap (TIMER's frame: the key is at TIMER.key), the front
   *  leg's two rails the timer is strapped to, the head plate and the camera's base board above */
  private boxes() {
    const k = TIMER.key;
    return [
      boxOf(this.keyFrame, { x: 0.02, y: 0.012, z: 0.004 }, 'key'),
      boxOf(this.group, { x: 0.115, y: 0.115, z: 0.05 }, 'timer box', { x: -k.x, y: -k.y, z: -k.z }),
      boxOf(this.group, { x: 0.102, y: 0.102, z: 0.01 }, 'bezel', { x: -k.x, y: -k.y, z: TIMER.face - k.z }),
      boxOf(this.group, { x: 0.13, y: 0.02, z: 0.06 }, 'strap', { x: -k.x, y: -k.y, z: -0.03 - k.z }),
      ...this.rails.map((o, i) => boxOf(o, this.railSize[i], o.name)),
    ];
  }
}
