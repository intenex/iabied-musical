import * as THREE from 'three';
import { TIMER } from '../../../heroes/sh-hall-tripod.ts';
import { easeIO } from '../../../kit/motion.ts';

/**
 * THE GHOST'S HAND that winds the tripod's timer in the intro's I7 ("Sixteen hours, overnight."). A person in a long
 * exposure: translucent, lit at its edges (the same look as the darkroom's ghost hand, heroes/sh-darkroom.ts), so the
 * one person we meet in the hall reads as a hand, not as a smear. It comes down from above, pinches the winding key on
 * the timer's top between thumb and index (one finger on each face of the key, never through it), turns it with the
 * forearm (the key's axis is the forearm's: a pronation, as a real wrist winds a key), lets go and lifts away.
 * It replaced the full-body ghost there (polish pass 2026-10-23: the body filled half the close-up as a beige blur).
 *
 *   const h = new TimerHand(); group.add(h.group);
 *   h.update(keyWorld, { reach, turn, pinch, alpha })   reach 0 away .. 1 on the key; turn: the key's turn (rad);
 *                                                       pinch 0 open .. 1 closed on the key; alpha: how solid
 * Geometry is in the timer box's frame (TIMER.yaw): x to the box's right, y up, z out of its face; origin = the key.
 */

const VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uA;
  varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(1.0 - abs(dot(normalize(vN), V)), 1.6);
    gl_FragColor = vec4(uCol * (0.22 + 0.95 * rim) * uA, 1.0);
  }`;

/** the hand's colour (a warm skin in the hall's light; additive, so it reads as light, as a long exposure records a
 *  person who moved) */
const HAND_COLOR = new THREE.Color(0.62, 0.5, 0.42);
/** the key is 4 mm thick: each fingertip's centre sits this far off the key's mid-plane (the tip radius plus the key's
 *  half thickness plus a hair), so the fingers touch its faces and never pass into it */
const TIP_R = 0.0075;
const TIP_Z = TIP_R + 0.002 + 0.0006;
/** where the hand waits before and after (box frame, m from the key): up and out in front of the face, clear of the
 *  leg the timer is strapped to and of the tripod's head above it (both lie toward the box's −z) */
const AWAY = new THREE.Vector3(0.06, 0.24, 0.12);
/** how far the thumb and index open (rad about their knuckles) */
const OPEN = 0.55;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function capsule(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length()), 4, 10), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** a finger as a group pivoting at its knuckle (so it can open), with its bones from the knuckle through the joints */
function finger(pts: THREE.Vector3[], r: number[], mat: THREE.Material) {
  const g = new THREE.Group();
  g.position.copy(pts[0]);
  for (let i = 0; i + 1 < pts.length; i++) g.add(capsule(pts[i].clone().sub(pts[0]), pts[i + 1].clone().sub(pts[0]), r[i], mat));
  return g;
}

export class TimerHand {
  /** placed at the key in world space, turned to the timer box's frame */
  readonly group = new THREE.Group();
  /** the whole hand (turns about the key's axis with the key) */
  private hand = new THREE.Group();
  private index: THREE.Group;
  private thumb: THREE.Group;
  private mat: THREE.ShaderMaterial;

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uCol: { value: HAND_COLOR.clone() }, uA: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = this.mat;
    // the pinch: index tip behind the key, thumb tip in front of it (box frame, origin = the key's centre)
    this.index = finger([V(0.03, 0.05, -0.014), V(0.014, 0.03, -0.013), V(0.0, 0.004, -TIP_Z)], [0.0085, TIP_R], m);
    this.thumb = finger([V(0.036, 0.032, 0.026), V(0.016, 0.014, 0.017), V(0.0, 0.004, TIP_Z)], [0.0095, TIP_R], m);
    // the other three fingers curled into the palm
    const middle = finger([V(0.036, 0.05, -0.028), V(0.024, 0.032, -0.03), V(0.03, 0.02, -0.022)], [0.0085, 0.008], m);
    const ring = finger([V(0.04, 0.054, -0.04), V(0.03, 0.036, -0.041), V(0.036, 0.026, -0.033)], [0.008, 0.0075], m);
    const pinky = finger([V(0.044, 0.058, -0.05), V(0.037, 0.043, -0.051), V(0.041, 0.035, -0.045)], [0.007, 0.0065], m);
    // the palm (two pads) and the wrist, the forearm rising nearly straight up out of the frame (its axis is the key's,
    // so turning the key is a turn of the forearm)
    const palmA = capsule(V(0.044, 0.062, -0.042), V(0.04, 0.056, -0.008), 0.02, m);
    const palmB = capsule(V(0.05, 0.08, -0.03), V(0.046, 0.074, 0.006), 0.021, m);
    const wrist = capsule(V(0.05, 0.1, -0.016), V(0.045, 0.13, -0.012), 0.024, m);
    const forearm = capsule(V(0.045, 0.13, -0.012), V(0.035, 0.42, 0.04), 0.03, m);
    this.hand.add(this.index, this.thumb, middle, ring, pinky, palmA, palmB, wrist, forearm);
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

  update(keyWorld: THREE.Vector3, o: { reach: number; turn: number; pinch: number; alpha: number }) {
    this.group.visible = o.alpha > 0.001 && o.reach > 0.001;
    this.mat.uniforms.uA.value = o.alpha;
    this.group.position.copy(keyWorld);
    // in from above on an arc: a quick start and a long soft landing on the key
    const r = easeIO(Math.min(1, Math.max(0, o.reach)), 1.6, 2.6);
    const p = AWAY.clone().multiplyScalar(1 - r);
    p.y += 0.02 * Math.sin(Math.PI * r); // a slight arc over on the way
    this.hand.position.copy(p);
    this.hand.rotation.set(0, o.turn, 0);
    // thumb and index open while travelling, close on the key's faces on arrival
    const open = OPEN * (1 - Math.min(1, Math.max(0, o.pinch)));
    this.index.rotation.set(open, 0, 0);
    this.thumb.rotation.set(-open, 0, 0);
  }
}
