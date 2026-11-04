import * as THREE from 'three';
import { TIMER, legRails, timerBoxAt } from '../../../heroes/sh-hall-tripod.ts';
import { easeIO } from '../../../kit/motion.ts';
import { boxOf, contactCheck, type Sphere } from '../../../kit/contact.ts';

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
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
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
/** the key is 4 mm thick: each fingertip's centre sits this far off the key's mid-plane (the tip radius plus the key's
 *  half thickness plus a hair), so the fingers touch its faces and never pass into it */
const TIP_R = 0.0075;
const TIP_Z = TIP_R + 0.002 + 0.0006;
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
/** how far the thumb and index open (rad about their knuckles) */
const OPEN = 0.55;
/** the back of the hand's outline: a rounded square (superellipse exponent across the knuckles and down to the wrist;
 *  2 = the old ellipsoid, which read as a ball once the depth pre-pass hid the parts inside it; sweep 7) */
const PALM_SQUARE = 3.2;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const Y = new THREE.Vector3(0, 1, 0);

/**
 * (sweep 7) a sculpted limb: one smooth tube through its joints (a Catmull-Rom spine), its radius tapering joint to
 * joint with a slight swell at each knuckle, a cross-section a little wider than deep, and rounded ends: the tip's
 * pad is a cap beyond the last point (so a fingertip's centre stays where the pinch puts it), the base tucks back into
 * the palm. It replaced chains of plain capsules (the fingers read as sausages in I7's close).
 */
function limb(pts: THREE.Vector3[], radii: number[], o: { tip?: number; base?: number; flat?: number; swell?: number } = {}) {
  const n = pts.length;
  const t0 = pts[1].clone().sub(pts[0]).normalize();
  const t1 = pts[n - 1].clone().sub(pts[n - 2]).normalize();
  const base = o.base ?? radii[0];
  const tip = o.tip ?? radii[n - 1];
  const spine = [pts[0].clone().addScaledVector(t0, -base), ...pts.map((p) => p.clone()), pts[n - 1].clone().addScaledVector(t1, tip)];
  const curve = new THREE.CatmullRomCurve3(spine, false, 'centripetal');
  const S = 28, M = 14;
  const frames = curve.computeFrenetFrames(S, false);
  // the arc-length share of each control point, so radii follow the joints
  const lens = [0];
  for (let i = 1; i < spine.length; i++) lens.push(lens[i - 1] + spine[i].distanceTo(spine[i - 1]));
  const L = lens[lens.length - 1];
  const rAt = (u: number) => {
    const d = u * L;
    if (d <= lens[1]) return radii[0] * Math.sqrt(Math.max(0, 1 - Math.pow(1 - d / lens[1], 2))); // the rounded base
    if (d >= lens[n]) return radii[n - 1] * Math.sqrt(Math.max(0, 1 - Math.pow((d - lens[n]) / (L - lens[n]), 2))); // the pad
    let i = 1;
    while (i < n && lens[i + 1] < d) i++;
    const f = (d - lens[i]) / (lens[i + 1] - lens[i]);
    const r = radii[i - 1] + (radii[Math.min(i, n - 1)] - radii[i - 1]) * f;
    // a knuckle's swell at each joint (strongest on the joint itself)
    return r * (1 + (o.swell ?? 0.07) * Math.pow(Math.cos(Math.PI * f), 8));
  };
  const pos: number[] = [];
  const idx: number[] = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= S; i++) {
    const u = i / S;
    curve.getPointAt(u, P);
    const r = Math.max(1e-5, rAt(u));
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j < M; j++) {
      const a = (j / M) * Math.PI * 2;
      const cx = Math.cos(a) * r * (o.flat ?? 0.92), cy = Math.sin(a) * r * 1.06;
      pos.push(P.x + N.x * cx + B.x * cy, P.y + N.y * cx + B.y * cy, P.z + N.z * cx + B.z * cy);
    }
  }
  for (let i = 0; i < S; i++)
    for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** the palm's pad: a unit sphere pushed out to a rounded square across y and z (PALM_SQUARE), still round through its
 *  thickness (x); the sphere's seam is turned to the pad's edge, where it can't show */
function palmPad() {
  const g = new THREE.SphereGeometry(1, 36, 24);
  g.rotateY(Math.PI / 2);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const yz = Math.pow(Math.abs(y) ** PALM_SQUARE + Math.abs(z) ** PALM_SQUARE, 1 / PALM_SQUARE);
    const r = Math.hypot(x, yz) || 1;
    a.setXYZ(i, x / r, y / r, z / r);
  }
  g.computeVertexNormals();
  return g;
}

/** a finger as a group pivoting at its knuckle (so it can open): one sculpted limb from the knuckle through the joints */
function finger(pts: THREE.Vector3[], r: number[], mat: THREE.Material) {
  const g = new THREE.Group();
  g.position.copy(pts[0]);
  const local = pts.map((p) => p.clone().sub(pts[0]));
  g.add(new THREE.Mesh(limb(local, r), mat));
  return { g, spine: spineSpheres(local, r) };
}

/** probe spheres along a limb's joints (each joint and the midpoints between, at the limb's radius there) for
 *  render/qa-contact.ts; [local point, radius, part] in the limb's own frame */
type Probe = [THREE.Vector3, number, string];
function spineSpheres(pts: THREE.Vector3[], r: number[]): [THREE.Vector3, number][] {
  const out: [THREE.Vector3, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    out.push([pts[i].clone(), r[i]]);
    if (i + 1 < pts.length) out.push([pts[i].clone().lerp(pts[i + 1], 0.5), (r[i] + r[i + 1]) / 2]);
  }
  return out;
}

export class TimerHand {
  /** placed at the key in world space, turned to the timer box's frame */
  readonly group = new THREE.Group();
  /** the whole hand (turns about the key's axis with the key) */
  private hand = new THREE.Group();
  private index: THREE.Group;
  private thumb: THREE.Group;
  private mat: THREE.ShaderMaterial;
  /** the key's own frame (it turns with the key), for the contact probe */
  private keyFrame = new THREE.Object3D();
  /** the tripod's parts near the hand (the front leg's two rails, the head plate, the camera's base), placed relative
   *  to the key (the tripod's axes: the group's yaw undone), for the probe */
  private rails: THREE.Object3D[] = [];
  private railSize: THREE.Vector3[] = [];
  /** probe spheres per part, each in its object's local frame */
  private probes: [THREE.Object3D, Probe[]][] = [];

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
    // (the tip points and TIP_R are the pinch's contact: unchanged; the joints between are the fingers' own)
    const index = finger([V(0.03, 0.05, -0.014), V(0.02, 0.037, -0.0135), V(0.0095, 0.019, -0.0125), V(0.0, 0.004, -TIP_Z)], [0.0094, 0.0086, 0.008, TIP_R], m);
    const thumb = finger([V(0.036, 0.032, 0.026), V(0.016, 0.014, 0.017), V(0.0, 0.004, TIP_Z)], [0.0105, 0.0092, TIP_R], m);
    // the other three fingers curled into the palm, each a little shorter and slimmer
    const middle = finger([V(0.036, 0.05, -0.028), V(0.026, 0.035, -0.03), V(0.025, 0.022, -0.027), V(0.031, 0.016, -0.022)], [0.0094, 0.0087, 0.008, 0.0074], m);
    const ring = finger([V(0.04, 0.054, -0.04), V(0.031, 0.04, -0.041), V(0.03, 0.028, -0.038), V(0.036, 0.022, -0.033)], [0.0088, 0.0082, 0.0076, 0.007], m);
    const pinky = finger([V(0.044, 0.058, -0.05), V(0.037, 0.046, -0.051), V(0.037, 0.037, -0.048), V(0.041, 0.032, -0.044)], [0.0076, 0.0071, 0.0066, 0.006], m);
    this.index = index.g;
    this.thumb = thumb.g;
    // the palm: a flattened pad from the knuckles to the wrist (wider across the knuckles), the thumb's ball joining
    // it to the thumb, then the wrist narrowing into the forearm, which rises nearly straight up out of the frame (its
    // axis is the key's, so turning the key is a turn of the forearm)
    const palm = new THREE.Mesh(palmPad(), m);
    palm.scale.set(0.017, 0.033, 0.036);
    palm.position.set(0.045, 0.073, -0.029);
    palm.rotation.set(0, 0, -0.27);
    const thenar = new THREE.Mesh(limb([V(0.05, 0.086, -0.006), V(0.045, 0.06, 0.012), V(0.036, 0.032, 0.026)], [0.016, 0.014, 0.0105], { swell: 0.0, flat: 0.8 }), m);
    const wrist = V(0.05, 0.112, -0.024);
    const armPts = [V(0.047, 0.09, -0.022), wrist, wrist.clone().addScaledVector(ARM_DIR, 0.06), wrist.clone().addScaledVector(ARM_DIR, ARM_LEN * 0.55), wrist.clone().addScaledVector(ARM_DIR, ARM_LEN)];
    const armR = [0.021, 0.02, 0.024, 0.031, 0.033];
    const arm = new THREE.Mesh(limb(armPts, armR, { swell: 0.0, flat: 0.78 }), m);
    this.hand.add(this.index, this.thumb, middle.g, ring.g, pinky.g, palm, thenar, arm);
    // the contact probe's spheres (render/qa-contact.ts): each finger's tip is its last joint
    const named = (sp: [THREE.Vector3, number][], part: string): Probe[] => sp.map(([c, r], i) => [c, r, i === sp.length - 1 ? `${part}.tip` : `${part}.${i}`]);
    this.probes.push([this.index, named(index.spine, 'index')], [this.thumb, named(thumb.spine, 'thumb')], [middle.g, named(middle.spine, 'middle')], [ring.g, named(ring.spine, 'ring')], [pinky.g, named(pinky.spine, 'pinky')]);
    const palmP: Probe[] = [];
    // (the palm is a scaled unit sphere: points in its unit frame, radii in its units, scaled by its thinnest axis)
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) palmP.push([V(0, u, v), 0.95 * Math.sqrt(1 - u * u - v * v), `palm.${palmP.length}`]);
    this.probes.push([palm, palmP]);
    this.probes.push([this.hand, spineSpheres([V(0.05, 0.086, -0.006), V(0.045, 0.06, 0.012), V(0.036, 0.032, 0.026)], [0.016, 0.014, 0.0105]).map(([c, r], i) => [c, r * 0.8, `thenar.${i}`] as Probe)]);
    this.probes.push([this.hand, spineSpheres(armPts, armR).map(([c, r], i) => [c, r * 0.78, `arm.${i}`] as Probe)]);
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
    // a depth pre-pass (sweep 7): each part first writes its depth alone (no colour), so the additive colour pass
    // draws only the hand's outer shell; the joints and the parts' far sides inside it used to show through as stacked
    // see-through balls
    const depthMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', colorWrite: false, depthWrite: true });
    const parts: THREE.Mesh[] = [];
    this.hand.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh);
    });
    for (const p of parts) p.add(new THREE.Mesh(p.geometry, depthMat));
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
    // thumb and index open while travelling, close on the key's faces on arrival
    const open = OPEN * (1 - Math.min(1, Math.max(0, o.pinch)));
    this.index.rotation.set(open, 0, 0);
    this.thumb.rotation.set(-open, 0, 0);
    this.keyFrame.rotation.set(0, o.turn, 0);
    // render/qa-contact.ts: the hand against the key (only the two pads may touch it), the timer box, its bezel and strap
    if (this.group.visible && o.t !== undefined) contactCheck('I7 ghost hand vs timer', o.t, () => this.spheres(), () => this.boxes(), { allow: [{ box: 'key', parts: ['index.tip', 'thumb.tip'], depth: 0.0008 }] });
  }

  /** the hand's probe spheres in world space (qa only) */
  private spheres(): Sphere[] {
    this.group.updateWorldMatrix(true, true);
    const out: Sphere[] = [];
    for (const [obj, list] of this.probes) {
      const sc = obj.getWorldScale(new THREE.Vector3());
      for (const [c, r, part] of list) out.push({ c: obj.localToWorld(c.clone()), r: r * Math.min(sc.x, sc.y, sc.z), part });
    }
    return out;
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
