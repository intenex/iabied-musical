import * as THREE from 'three';
import { TIMER, legRails, timerBoxAt } from '../../../heroes/sh-hall-tripod.ts';
import { ShHand } from '../../../heroes/sh-hand.ts';
import { boxOf, contactCheck, type Sphere } from '../../../kit/contact.ts';

/**
 * THE HAND THAT WINDS THE TIMER, in the intro's I7 ("Sixteen hours, overnight."): a real (left) hand in a shirt sleeve (sweep 8,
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
 * Tweak: `PAD_AXIS`, `HAND_ARM` (how the hand holds the key), `FOREARM` (where the forearm goes; the wrist bends between),
 * `AWAY` (how far back it waits: out of frame), `COCK` (the wrist's lead on the way in), `FINGER_LAG` in intro.ts (the
 * fingers close after the wrist has landed).
 */

/** where the hand waits before and after: this far (m) back along its forearm (FOREARM), so it comes in and withdraws
 *  the way a reaching arm does; far enough to be out of the close-up's frame */
const AWAY = 0.36;
/**
 * HOW THE HAND HOLDS THE KEY (sweep 9; it read as a bare foot: the lens saw the palm and the curled fingers in a row
 * like toes). The pinch (sh-hand.ts PINCH) puts the thumb on the key's near face and the bent index on its far face,
 * so the lens sees the hand three-quarter from the back: the knuckles above the tips, the thumb with its nail, the
 * other fingers curled behind, the shirt cuff in frame.
 *   PAD_AXIS  the pads' line (index → thumb) at the key's turn 0, the box's frame: it turns with the key
 *   HAND_ARM  the hand's own way back to the wrist at the key's turn 0 (it turns with the key too)
 *   FOREARM   the forearm's way from the wrist: it stays put while the key turns, and the wrist (ShHand.pose's `arm`)
 *             takes up the difference, as a real wrist winds a key. Out from the tripod to a person standing on the
 *             lens's left of it, square to the lens, rising 15 degrees toward the elbow (it can't rise far: the camera's
 *             base overhangs the key 0.15 m up)
 * It is a LEFT hand (No. 02's right hand mirrored, MIRROR): a right hand held this way would need its forearm to come
 * in from the tripod's middle, through its legs. All three are in the mirrored frame (the box's frame with x flipped).
 * The key turns KEY_FROM → TIMER.wound (intro.ts, sh-hall-tripod.ts); the two straddle the turn (−0.8) at which the
 * hand is square to the lens. Found by search over every way to hold it (fingers, palm and sleeve clear of the box,
 * the three legs, the head and the camera's base); qa-contact checks it.
 */
export const PAD_AXIS = new THREE.Vector3(0, 0, 1);
const HAND_ARM = new THREE.Vector3(1, 0.05, 0).normalize();
export const FOREARM = new THREE.Vector3(0.673, 0.259, -0.693).normalize();
/** the hand's mirror across the box's x (−1: a left hand) */
const MIRROR = -1;
/** the wrist's lead: on the way in the hand is tipped back this far about the pads' line (rad), straightening as it lands */
const COCK = 0.28;
/** how far from the bind pinch the closed hand stays (a share of OPEN): the bind's pads overlap the thin key by a few mm */
const GRIP_OPEN = 0.23;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);
/**
 * THE SKIN'S OWN LIGHTS in the close-up (sweep 10 round 3; the hand read as a smooth mitten: one soft light from beside
 * the lens, so no knuckle, tendon or fold drew). Lights only the skin sees (ShHand.rim), given in the LENS'S frame
 * (x to its right, y up, z back toward the lens), so they keep their shape in both aspects:
 *   scene   the share of the set's own lights the skin keeps (I7's key is nearly frontal: it flattens)
 *   key     warm, from above and a little behind the hand: it rakes across the back, so the knuckles, the tendons
 *           and the folds over the joints draw
 *   rim     the control room's green screens behind it: an edge along the wrist and the back of the hand
 *   bounce  the brass and the lit dial under it, faint and warm
 * rgb is linear light; [0, 0, 0] = off. `&skin10=0` shows the hand as it was (none of these).
 */
export const HAND_RIG = {
  scene: 0.45,
  key: { dir: V(0.55, 0.6, -0.6), rgb: [1.25, 0.86, 0.56] },
  rim: { dir: V(-0.4, 0.5, -0.8), rgb: [0.07, 0.5, 0.26] },
  bounce: { dir: V(0.15, -0.9, 0.35), rgb: [0.1, 0.07, 0.04] },
};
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
    hand.group.scale.x = MIRROR;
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
    // (sweep 9) the other two legs too: the forearm now comes in from the lens's right, across the tripod's side
    for (const leg of [1, 2]) legRails(leg).forEach((r, i) => part(r.pos, r.quat, r.size, `leg ${leg} rail ${i}`));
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
    // the hand and the key turn together about the key's axis (mirrored: the turn's sense flips); the forearm stays put
    const q = new THREE.Quaternion().setFromAxisAngle(Y, o.turn * MIRROR);
    const axis = PAD_AXIS.clone().applyQuaternion(q);
    this.hand.place(new THREE.Vector3(0, 0, 0), axis, HAND_ARM.clone().applyQuaternion(q), { cock: COCK * (1 - r) });
    this.hand.root.position.addScaledVector(FOREARM, AWAY * (1 - r));
    this.hand.root.updateMatrix();
    const armLocal = FOREARM.clone().applyQuaternion(this.hand.root.quaternion.clone().invert());
    this.hand.pose(Math.max(GRIP_OPEN, 1 - Math.min(1, Math.max(0, o.pinch))), armLocal);
    this.keyFrame.rotation.set(0, o.turn, 0);
    // render/qa-contact.ts: the hand against the key (only the two pads may touch it), the timer box, its bezel and strap
    if (this.group.visible && o.t !== undefined) contactCheck('I7 hand vs timer', o.t, () => this.spheres(), () => this.boxes(), { allow: [{ box: 'key', parts: ['index.tip', 'thumb.tip', 'index.2', 'thumb.2'], depth: 0.0035 }] });
  }

  /** the skin's own lights for a lens at `pos` looking at `tgt` (HAND_RIG; every frame of the shot) */
  light(pos: THREE.Vector3, tgt: THREE.Vector3) {
    const real = this.hand.real;
    if (!real) return;
    const f = tgt.clone().sub(pos).normalize();
    const r = new THREE.Vector3().crossVectors(f, Y).normalize();
    const u = new THREE.Vector3().crossVectors(r, f);
    real.sceneLight(HAND_RIG.scene);
    [HAND_RIG.key, HAND_RIG.rim, HAND_RIG.bounce].forEach((L, i) => {
      const d = r.clone().multiplyScalar(L.dir.x).addScaledVector(u, L.dir.y).addScaledVector(f, -L.dir.z);
      real.light(i, d, L.rgb[0], L.rgb[1], L.rgb[2]);
    });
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
