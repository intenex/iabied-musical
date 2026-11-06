import * as THREE from 'three';
import { TIMER, legRails, timerBoxAt } from '../../../heroes/sh-hall-tripod.ts';
import { easeIO } from '../../../kit/motion.ts';
import { boxOf, contactCheck, type Sphere } from '../../../kit/contact.ts';
import { boneFrames, boneOf, type HandPose } from '../../../heroes/ay-hand.ts';
import { RH_POSES, RealHand, padLocal, solveThumbTo } from '../../../heroes/hand-real.ts';
import { mixPose } from '../../../kit/hand-motion.ts';

/**
 * THE GHOST'S HAND that winds the tripod's timer in the intro's I7 ("Sixteen hours, overnight."). A person in a long
 * exposure: translucent, lit at its edges (the same look as the darkroom's ghost hand, heroes/sh-darkroom.ts), so the
 * one person we meet in the hall reads as a hand, not as a smear. It reaches in along its forearm from outside the
 * tripod (under the field camera, which overhangs the timer), pinches the winding key on the timer's top between thumb
 * and index (one finger on each face of the key, never through it), turns it with the forearm (a pronation about the
 * key's axis, as a real wrist winds a key), lets go and withdraws. Nothing but the two pads touches anything
 * (render/qa-contact.ts; the probe is `spheres()`/`boxes()` below).
 * It replaced the full-body ghost there (polish pass 2026-10-23: the body filled half the close-up as a beige blur).
 *
 *   const h = new TimerHand(); group.add(h.group);
 *   h.update(keyWorld, { reach, turn, pinch, alpha })   reach 0 away .. 1 on the key; turn: the key's turn (rad);
 *                                                       pinch 0 open .. 1 closed on the key; alpha: how solid
 * Geometry is in the timer box's frame (TIMER.yaw): x to the box's right, y up, z out of its face; origin = the key.
 */

const VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  uniform vec4 uDQr[17];
  uniform vec4 uDQd[17];
  vec3 dqRot(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  void main(){
    ivec4 bi = ivec4(skinIndex + 0.5);
    vec4 r0 = uDQr[bi.x], r1 = uDQr[bi.y], r2 = uDQr[bi.z], r3 = uDQr[bi.w];
    float s1 = dot(r0, r1) < 0.0 ? -1.0 : 1.0, s2 = dot(r0, r2) < 0.0 ? -1.0 : 1.0, s3 = dot(r0, r3) < 0.0 ? -1.0 : 1.0;
    vec4 dr = r0 * skinWeight.x + r1 * s1 * skinWeight.y + r2 * s2 * skinWeight.z + r3 * s3 * skinWeight.w;
    vec4 dd = uDQd[bi.x] * skinWeight.x + uDQd[bi.y] * s1 * skinWeight.y + uDQd[bi.z] * s2 * skinWeight.z + uDQd[bi.w] * s3 * skinWeight.w;
    float n = length(dr);
    dr /= n; dd /= n;
    vec3 p = dqRot(dr, position) + 2.0 * (dr.w * dd.xyz - dd.w * dr.xyz + cross(dr.xyz, dd.xyz));
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * dqRot(dr, normal));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uA;
  varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(max(1.0 - abs(dot(normalize(vN), V)), 0.0), 1.6);
    gl_FragColor = vec4(uCol * (0.22 + 0.95 * rim) * uA, 1.0);
  }`;

/** the hand's colour (a warm skin in the hall's light; additive, so it reads as light, as a long exposure records a
 *  person who moved) */
const HAND_COLOR = new THREE.Color(0.62, 0.5, 0.42);
/** the key is 4 mm thick: the two pads sit this far apart, either side of it, a hair off its faces */
const PINCH_GAP = 0.0048;
/** the hand over the key (the timer box's frame): where the index's end bone points; it comes down from the right, thumb in front of the key, index behind it */
const HAND_DOWN = new THREE.Vector3(-0.35, -0.94, 0);
/** where along the end bones the two pads meet the key (near the tips: the key stands only 12 mm proud of the box), and
 *  how high above the key's centre */
const PINCH_AT = 0.86;
const PINCH_UP = 0.002;
/** where the hand waits before and after: this far (m) back along its own forearm (`ARM_DIR`, turned with the key), so it
 *  comes in and withdraws the way a reaching arm does, from outside the tripod (sweep 7: it used to wait straight up,
 *  inside the field camera that sits over the timer, and its forearm rose through the camera's base) */
const AWAY = 0.22;
/** the forearm (pose frame, at the key's turn 0): from the wrist it runs out and up to a person standing outside the
 *  tripod, under the camera's base (the base overhangs the timer 0.19 m above the key, so the arm can't rise straight
 *  up); its direction and length. The hand's turn swings it round with the key */
const ARM_DIR = new THREE.Vector3(0.5, 0.6, -0.62).normalize();
const ARM_LEN = 0.34;
/** the hand fades in over this much of its reach (and out as it withdraws): a long exposure gathers a moving hand */
const FADE_REACH = 0.3;
/** the hand opened while it travels: how much less curl its thumb and index carry */
const OPEN = 0.55;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);

export class TimerHand {
  /** placed at the key in world space, turned to the timer box's frame */
  readonly group = new THREE.Group();
  /** the whole hand (turns about the key's axis with the key) */
  private hand = new THREE.Group();
  /** the real hand's mesh and rig (sweep 8: it was tubes on a pad, and read as a mannequin's), drawn in the ghost's light */
  private real: RealHand;
  private grip: HandPose;
  private open: HandPose;
  private mat: THREE.ShaderMaterial;
  /** the key's own frame (it turns with the key), for the contact probe */
  private keyFrame = new THREE.Object3D();
  /** the tripod's parts near the hand (the front leg's two rails, the head plate, the camera's base), placed relative
   *  to the key (the tripod's axes: the group's yaw undone), for the probe */
  private rails: THREE.Object3D[] = [];
  private railSize: THREE.Vector3[] = [];

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uCol: { value: HAND_COLOR.clone() }, uA: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    // the hand: the pinch's pads on the key's two faces, the rest of the fingers following loosely
    this.real = RealHand.make({ look: { skin: 0xffffff, veins: 0, env: 0 } });
    const grip = RH_POSES.pinch();
    grip.fingers[0].flex = [0.9, 0.85, 0.5];
    // the other fingers fold well in, above the pinch and clear of the box
    grip.fingers[1].flex = [1.0, 1.25, 0.8];
    grip.fingers[2].flex = [1.1, 1.3, 0.85];
    grip.fingers[3].flex = [1.15, 1.32, 0.86];
    const padI = padLocal(0, boneFrames(grip), PINCH_AT);
    const toThumb = new THREE.Vector3(-0.05, -0.3, -0.95).normalize();
    solveThumbTo(grip, padI.clone().addScaledVector(toThumb, PINCH_GAP), { along: PINCH_AT, face: toThumb.clone().negate() });
    const padT = padLocal(4, boneFrames(grip), PINCH_AT);
    const mid = padI.clone().add(padT).multiplyScalar(0.5);
    // the hand's rotation: the pads square to the key's faces (thumb in front, index behind), the index's end bone pointing down the key
    const fr = boneFrames(grip);
    const across = toThumb.clone();
    const down = new THREE.Vector3(1, 0, 0).transformDirection(fr[boneOf(0, 2)]);
    down.addScaledVector(across, -down.dot(across)).normalize();
    const side = new THREE.Vector3().crossVectors(across, down);
    const wAcross = new THREE.Vector3(0, 0, 1);
    const wDown = HAND_DOWN.clone().normalize();
    const wSide = new THREE.Vector3().crossVectors(wAcross, wDown);
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(wAcross, wDown, wSide).multiply(new THREE.Matrix4().makeBasis(across, down, side).invert()));
    mid.addScaledVector(new THREE.Vector3(0, -PINCH_UP, 0).applyQuaternion(quat.clone().invert()), 1);
    // the forearm runs back along ARM_DIR (the hand's own frame)
    const arm = ARM_DIR.clone().applyQuaternion(quat.clone().invert());
    grip.armDir = [arm.x, arm.y, arm.z];
    this.grip = grip;
    const open = RH_POSES.rest();
    open.armDir = grip.armDir;
    open.fingers[0].flex = [0.3, 0.3, 0.16];
    open.thumb = { ...grip.thumb, flex: [grip.thumb.flex[0] * 0.5, grip.thumb.flex[1] * 0.5], swing: grip.thumb.swing + OPEN * 0.4 };
    this.open = open;
    const u = { uCol: this.mat.uniforms.uCol, uA: this.mat.uniforms.uA, uDQr: this.real.dq.uDQr, uDQd: this.real.dq.uDQd };
    this.mat.uniforms = u;
    this.real.mesh.material = this.mat;
    this.real.mesh.castShadow = false;
    this.real.mesh.receiveShadow = false;
    this.real.group.position.copy(mid.clone().applyQuaternion(quat).negate());
    this.real.group.quaternion.copy(quat);
    this.hand.add(this.real.group);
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
    // the head plate (a cylinder r 0.085-0.092 at y 1.3: two squares, square and at 45 degrees) and the camera's base
    // board (it overhangs the timer, 0.19 m above the key), tripod-local as in sh-hall-tripod.ts
    const q0 = new THREE.Quaternion();
    part(V(0, 1.3, 0), q0, V(0.15, 0.045, 0.15), 'head plate');
    part(V(0, 1.3, 0), new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 4), V(0.15, 0.045, 0.15), 'head plate 45');
    part(V(0, 1.345, -0.03), q0, V(0.21, 0.022, 0.38), 'camera base');
    this.group.add(legs);
    // a depth pre-pass (sweep 7): the hand first writes its depth alone (no colour), so the additive colour pass draws
    // only its outer shell; the far side and the fingers behind used to show through
    const depthMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', uniforms: { uDQr: this.real.dq.uDQr, uDQd: this.real.dq.uDQd }, colorWrite: false, depthWrite: true });
    const pre = new THREE.SkinnedMesh(this.real.mesh.geometry, depthMat);
    pre.frustumCulled = false;
    this.real.group.add(pre);
    this.real.group.updateMatrixWorld(true);
    pre.bind(this.real.mesh.skeleton, this.real.mesh.bindMatrix);
    this.real.mesh.renderOrder = 3;
    this.hand.renderOrder = 3;
    this.group.add(this.hand);
    this.group.rotation.y = TIMER.yaw;
    this.group.visible = false;
  }

  /** the key's centre in world space from the timer face's centre (hall.anchor('timer')) */
  static keyFrom(timerFace: THREE.Vector3) {
    const zAxis = new THREE.Vector3(Math.sin(TIMER.yaw), 0, Math.cos(TIMER.yaw));
    return timerFace.clone().addScaledVector(zAxis, -TIMER.face).add(TIMER.key);
  }

  update(keyWorld: THREE.Vector3, o: { reach: number; turn: number; pinch: number; alpha: number; t?: number }) {
    this.group.visible = o.alpha > 0.001 && o.reach > 0.001;
    const fade = Math.min(1, Math.max(0, o.reach) / FADE_REACH);
    this.mat.uniforms.uA.value = o.alpha * fade * fade * (3 - 2 * fade);
    this.group.position.copy(keyWorld);
    // in along the forearm on a slight arc: a quick start and a long soft landing on the key
    const r = easeIO(Math.min(1, Math.max(0, o.reach)), 1.6, 2.6);
    const p = ARM_DIR.clone().applyAxisAngle(Y, o.turn).multiplyScalar(AWAY * (1 - r));
    p.y += 0.02 * Math.sin(Math.PI * r); // a slight arc over on the way
    this.hand.position.copy(p);
    this.hand.rotation.set(0, o.turn, 0);
    // the hand opens while it travels and closes on the key's faces on arrival
    this.group.updateMatrixWorld(true);
    this.real.setPose(mixPose(this.open, this.grip, Math.min(1, Math.max(0, o.pinch))));
    this.keyFrame.rotation.set(0, o.turn, 0);
    // render/qa-contact.ts: the hand against the key (only the two pads may touch it), the timer box, its bezel and strap
    if (this.group.visible && o.t !== undefined) contactCheck('I7 ghost hand vs timer', o.t, () => this.spheres(), () => this.boxes(), { allow: [{ box: 'key', parts: ['index.2', 'thumb.2'], depth: 0.0012 }] });
  }

  /** the hand's probe spheres in world space (qa only) */
  private spheres(): Sphere[] {
    this.group.updateWorldMatrix(true, true);
    return this.real.spheres();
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
