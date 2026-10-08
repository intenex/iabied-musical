import * as THREE from 'three';
import { piece, mirrorX } from './bake.ts';
import { BONES, BI, FACE, HAND_POSES, restJoints, RIG, type BoneName, type CharId, type HandPoseName, type V3 } from './rig.ts';
import { faceAnchors, PIECES } from './sculpt.ts';
import { vinyl, eyeMaterial, faceUniforms, setMouth, MOUTH_REST, type FaceUniforms, type MouthShape, type EyeLights, type Medium } from './materials.ts';

/**
 * DESIGNER TOY · A CHARACTER (June, Felix; more are a FACE + wardrobe entry away).
 *
 * Soft matte-vinyl figures, sculpted as signed-distance shapes and baked to
 * meshes once (sculpt.ts, in workers), posed every sub-frame by a pure
 * function of a CharPose: nothing is carried between frames.
 *
 * ── THE DRIVE API (what a scene engine sets, per sub-frame) ──────────────
 *   const c = await ToyCharacter.create('june', env)   // bakes (cached), builds materials
 *   scene.add(c.root); c.root.position/rotation       // placement in the set
 *   c.pose(p: CharPose, cam)                          // poses everything for this instant
 *
 *   CharPose (every field optional; defaults = seated, relaxed, forearms on the table):
 *     lean, twist, sway       torso pitch forward (+), yaw to her left (+), roll (rad), spread over hips/spine/chest
 *     breath                  0..1 inhale (chest rises, shoulders lift)
 *     head {yaw,pitch,roll}   added on top of the look-at: turn, NOD (+pitch = down), TILT
 *     look                    world point the eyes converge on; headFollow (0..1, default 0.55) of it turns the head
 *     eyes {x,y}              extra eye dart (rad) on top of the look
 *     blink                   0 open .. 1 shut (use blinkAt() for a natural shape)
 *     lids                    upper-lid droop 0..1 (tired), negative = wide open (surprise)
 *     squint                  0..1 lower lids up (a real smile reaches the eyes)
 *     brows {L,R}             { raise -1..1, worry 0..1 (inner ends up), angry 0..1 (inner ends down) }
 *     mouth                   MouthShape (materials.ts): open, wide, smile, round, press, fv, teeth, tongue.
 *                             Visemes: VISEMES.closed / A / E / O / U / MBP / FV / L / smile / laugh;
 *                             mouthAt(t, track) blends a timed viseme track with coarticulation.
 *     arms {L,R}              ArmPose: wrist target (figure space), pole (where the elbow points),
 *                             hand (HAND_POSES: rest, hold, point, open, mug), wrist euler or an absolute
 *                             handQuat, shrug. Presets: armRest(id, side), armRaise(...), armPoint(...)
 *
 *   Helpers: blinkAt(t, times), visemes → mouthAt, lerpMouth, handFrame(side) (world frame of a hand,
 *   for hanging a held prop at its grip), headFrame(), eyeWorld(side).
 */

// ------------------------------------------------------------------ poses
export interface BrowPose {
  raise?: number;
  worry?: number;
  angry?: number;
}
export interface ArmPose {
  /** the wrist target in figure space */
  wrist: THREE.Vector3;
  /** the direction the elbow points (figure space; default: the rest pose's) */
  pole?: THREE.Vector3;
  hand?: HandPoseName;
  /** wrist rotation in the hand's own frame (x flex, y deviation, z twist) */
  wristEuler?: [number, number, number];
  /** absolute hand orientation (figure space, of hand space) */
  handQuat?: THREE.Quaternion;
  shrug?: number;
}
export interface CharPose {
  lean?: number;
  twist?: number;
  sway?: number;
  breath?: number;
  head?: { yaw?: number; pitch?: number; roll?: number };
  look?: THREE.Vector3 | null;
  headFollow?: number;
  eyes?: { x?: number; y?: number };
  blink?: number;
  lids?: number;
  squint?: number;
  brows?: { L?: BrowPose; R?: BrowPose };
  mouth?: MouthShape;
  arms?: { L?: ArmPose; R?: ArmPose };
}

export const VISEMES = {
  closed: MOUTH_REST,
  A: { ...MOUTH_REST, open: 0.85, wide: 0.08, teeth: 0.75, tongue: 0.55 },
  E: { ...MOUTH_REST, open: 0.34, wide: 0.7, smile: 0.25, teeth: 1, tongue: 0.2 },
  I: { ...MOUTH_REST, open: 0.24, wide: 0.55, smile: 0.35, teeth: 1 },
  O: { ...MOUTH_REST, open: 0.62, round: 1, teeth: 0.25, tongue: 0.35 },
  U: { ...MOUTH_REST, open: 0.26, round: 1, wide: -0.2 },
  MBP: { ...MOUTH_REST, press: 1, wide: -0.05 },
  FV: { ...MOUTH_REST, open: 0.12, fv: 1, teeth: 1 },
  L: { ...MOUTH_REST, open: 0.45, wide: 0.2, teeth: 0.8, tongue: 0.9 },
  smile: { ...MOUTH_REST, smile: 1, wide: 0.15 },
  laugh: { ...MOUTH_REST, open: 1, smile: 0.9, wide: 0.4, teeth: 0.85, tongue: 0.6 },
} satisfies Record<string, MouthShape>;
export type Viseme = keyof typeof VISEMES;

export function lerpMouth(a: MouthShape, b: MouthShape, u: number): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(a) as (keyof MouthShape)[]) o[k] = a[k] + (b[k] - a[k]) * u;
  return o;
}
export function addMouth(a: MouthShape, b: Partial<MouthShape>, w = 1): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(b) as (keyof MouthShape)[]) o[k] += (b[k] ?? 0) * w;
  return o;
}

/**
 * a timed viseme track → the mouth at t, with coarticulation: every key is a
 * target the mouth moves toward (a smooth cubic through the targets, never a
 * snap), held shapes ease, and the mouth closes to rest `rest` s after the last key.
 * keys: [{ t, v }] (v: a viseme name or a MouthShape)
 */
export function mouthAt(t: number, keys: { t: number; v: Viseme | MouthShape; w?: number }[], rest = 0.12): MouthShape {
  if (!keys.length) return MOUTH_REST;
  const shape = (k: { v: Viseme | MouthShape; w?: number }) => {
    const s = typeof k.v === 'string' ? VISEMES[k.v] : k.v;
    return k.w === undefined ? s : lerpMouth(MOUTH_REST, s, k.w);
  };
  const ks = [{ t: keys[0].t - rest, s: MOUTH_REST }, ...keys.map((k) => ({ t: k.t, s: shape(k) })), { t: keys[keys.length - 1].t + rest * 1.6, s: MOUTH_REST }];
  if (t <= ks[0].t) return MOUTH_REST;
  if (t >= ks[ks.length - 1].t) return MOUTH_REST;
  let i = 0;
  while (i < ks.length - 2 && t >= ks[i + 1].t) i++;
  const a = ks[i];
  const b = ks[i + 1];
  const u = (t - a.t) / (b.t - a.t);
  // Catmull-Rom-ish per channel with clamped tangents (no ringing)
  const p0 = ks[Math.max(0, i - 1)];
  const p3 = ks[Math.min(ks.length - 1, i + 2)];
  const out = { ...MOUTH_REST };
  for (const k of Object.keys(MOUTH_REST) as (keyof MouthShape)[]) {
    const y0 = p0.s[k], y1 = a.s[k], y2 = b.s[k], y3 = p3.s[k];
    const h = b.t - a.t;
    let m1 = ((y2 - y0) / Math.max(1e-3, b.t - p0.t)) * h;
    let m2 = ((y3 - y1) / Math.max(1e-3, p3.t - a.t)) * h;
    // keep monotone between keys
    const d = y2 - y1;
    if (d === 0) {
      m1 = 0;
      m2 = 0;
    } else {
      if (m1 * d < 0) m1 = 0;
      if (m2 * d < 0) m2 = 0;
      m1 = Math.sign(m1) * Math.min(Math.abs(m1), Math.abs(d) * 3);
      m2 = Math.sign(m2) * Math.min(Math.abs(m2), Math.abs(d) * 3);
    }
    const u2 = u * u, u3 = u2 * u;
    out[k] = (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * m2;
  }
  return out;
}

/** a natural blink: lids drop fast (70 ms), hold a beat, rise slower (130 ms) */
export function blinkAt(t: number, times: number[]) {
  let b = 0;
  for (const t0 of times) {
    const x = t - t0;
    if (x < -0.07 || x > 0.2) continue;
    if (x < 0) b = Math.max(b, 1 - (x / -0.07) ** 2);
    else if (x < 0.03) b = Math.max(b, 1);
    else b = Math.max(b, 1 - Math.pow((x - 0.03) / 0.17, 0.8));
  }
  return Math.max(0, Math.min(1, b));
}

// ------------------------------------------------------------------ wardrobes
interface Look {
  color: number;
  rough?: number;
  sheen?: number;
  coat?: number;
  coatRough?: number;
  wrap?: number;
  sss?: [number, number, number];
  speckle?: number;
  medium?: Medium;
  aoAlb?: number;
  envI?: number;
}
interface Wardrobe {
  skin: Look;
  hair: Look;
  top: Look;
  outer: Look;
  legs: Look;
  shoes: Look;
  brow: Look;
  lash: Look;
}
const SKIN_SSS: [number, number, number] = [0.95, 0.42, 0.3];
export const WARDROBE: Record<CharId, Wardrobe> = {
  june: {
    skin: { color: FACE.june.skin, rough: 0.5, sheen: 0.3, coat: 0.18, coatRough: 0.42, wrap: 0.45, sss: SKIN_SSS, speckle: 0.025, medium: 'skin', aoAlb: 0.5 },
    hair: { color: 0x3b2622, rough: 0.42, sheen: 0.6, coat: 0.35, coatRough: 0.3, wrap: 0.25, sss: [0.6, 0.4, 0.35], speckle: 0.02, medium: 'hair', aoAlb: 0.7 },
    top: { color: 0x34405a, rough: 0.7, sheen: 0.5, coat: 0.0, wrap: 0.25, medium: 'jersey', aoAlb: 0.75 },
    outer: { color: 0xe3d3bb, rough: 0.78, sheen: 0.8, coat: 0.0, wrap: 0.35, sss: [0.8, 0.6, 0.45], speckle: 0.05, medium: 'knit', aoAlb: 0.6 },
    legs: { color: 0x3a3f4a, rough: 0.75, sheen: 0.5, coat: 0, wrap: 0.25, medium: 'jersey' },
    shoes: { color: 0xc96f5a, rough: 0.6, sheen: 0.3, coat: 0.15, wrap: 0.3 },
    brow: { color: 0x3b2622, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3 },
    lash: { color: 0x22161a, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
  felix: {
    skin: { color: FACE.felix.skin, rough: 0.5, sheen: 0.3, coat: 0.18, coatRough: 0.42, wrap: 0.45, sss: SKIN_SSS, speckle: 0.025, medium: 'skin', aoAlb: 0.5 },
    hair: { color: 0x5b3a26, rough: 0.42, sheen: 0.6, coat: 0.35, coatRough: 0.3, wrap: 0.25, sss: [0.6, 0.4, 0.35], speckle: 0.02, medium: 'hair', aoAlb: 0.7 },
    top: { color: 0xe8ac3a, rough: 0.7, sheen: 0.45, coat: 0.0, wrap: 0.3, medium: 'jersey', aoAlb: 0.7 },
    outer: { color: 0x2e5f92, rough: 0.72, sheen: 0.45, coat: 0.0, wrap: 0.3, speckle: 0.04, medium: 'twill', aoAlb: 0.6 },
    legs: { color: 0x2c3448, rough: 0.72, sheen: 0.4, coat: 0, wrap: 0.25, medium: 'twill' },
    shoes: { color: 0x34507a, rough: 0.6, sheen: 0.3, coat: 0.15, wrap: 0.3 },
    brow: { color: 0x4a2e1e, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3 },
    lash: { color: 0x2a1a14, rough: 0.4, sheen: 0.1, coat: 0.3, wrap: 0.1 },
  },
};

// ------------------------------------------------------------------ math
const V = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const Q = new THREE.Quaternion();
const qE = (x: number, y: number, z: number, order: THREE.EulerOrder = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
function basisQ(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

interface BoneState {
  q: THREE.Quaternion; // delta from rest (figure space)
  p: THREE.Vector3; // posed pivot (figure space)
}

export class ToyCharacter {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly rest: Record<BoneName, THREE.Vector3>;
  readonly face: FaceUniforms;
  readonly eyes: { group: THREE.Group; ball: THREE.Mesh; lidU: THREE.Object3D; lidD: THREE.Object3D; lash: THREE.Object3D; uni: ReturnType<typeof eyeMaterial>['uniforms'] }[] = [];
  readonly brows: THREE.Group[] = [];
  readonly headGroup = new THREE.Group();
  readonly neckGroup = new THREE.Group();
  readonly hands: Record<'L' | 'R', { group: THREE.Group; frame: THREE.Group; poses: Partial<Record<HandPoseName, THREE.Mesh>> }>;
  readonly anchors: ReturnType<typeof faceAnchors>;
  /** the hand frame's rest orientation (hand space → figure space) per side */
  private handRestQ: Record<'L' | 'R', THREE.Quaternion>;
  private restPole: Record<'L' | 'R', THREE.Vector3>;
  private state = new Map<BoneName, BoneState>();
  /** last computed look direction (for debugging) */
  meshes: THREE.Mesh[] = [];
  /** the skin materials (the screen glow drives these) */
  readonly skinMats: THREE.MeshPhysicalMaterial[] = [];

  private constructor(readonly id: CharId) {
    this.anchors = faceAnchors(id);
    const J = restJoints(id);
    this.rest = Object.fromEntries(BONES.map((b) => [b, V(J[b])])) as Record<BoneName, THREE.Vector3>;
    const F = FACE[id];
    const A = this.anchors;
    this.face = faceUniforms({ mouth: A.mouth, hw: F.mouth.hw, curve: A.mouthCurve, blush: F.blush, blushAmt: id === 'june' ? 0.3 : 0.16, lip: F.lip, lipAmt: F.lipAmt, stubble: id === 'felix' ? 0.9 : 0, noseY: F.nose.y });
    const mk = () => ({ group: new THREE.Group(), frame: new THREE.Group(), poses: {} });
    this.hands = { L: mk(), R: mk() };
    this.handRestQ = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
    this.restPole = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    for (const s of ['L', 'R'] as const) {
      const el = this.rest[s === 'L' ? 'foreL' : 'foreR'];
      const wr = this.rest[s === 'L' ? 'handL' : 'handR'];
      const sh = this.rest[s === 'L' ? 'upperL' : 'upperR'];
      // hand space: +Z to the fingertips along the forearm, +Y the back of the hand (up), +X = Y × Z
      // (the thumb side of the right hand; the left hand's mesh is mirrored, so its thumb lands inward too)
      const z = wr.clone().sub(el).normalize();
      const y = new THREE.Vector3(0, 1, 0).addScaledVector(z, -z.y).normalize();
      const x = new THREE.Vector3().crossVectors(y, z).normalize();
      this.handRestQ[s] = basisQ(x, y, z);
      const d = wr.clone().sub(sh).normalize();
      const e = el.clone().sub(sh);
      this.restPole[s] = e.sub(d.clone().multiplyScalar(e.dot(d))).normalize();
    }
  }

  static async create(id: CharId, env: THREE.Texture) {
    const c = new ToyCharacter(id);
    await c.build(env);
    return c;
  }

  private async build(env: THREE.Texture) {
    const id = this.id;
    const W = WARDROBE[id];
    const geo = Object.fromEntries(await Promise.all(PIECES[id].map(async (p) => [p, await piece(id, p)] as const))) as Record<string, THREE.BufferGeometry>;
    const look = (l: Look, extra: Partial<Parameters<typeof vinyl>[0]> = {}) =>
      vinyl({ color: l.color, rough: l.rough, sheen: l.sheen, coat: l.coat, coatRough: l.coatRough, wrap: l.wrap, sss: l.sss, speckle: l.speckle, medium: l.medium, aoAlb: l.aoAlb, ao: true, env, envI: l.envI ?? 0.4, ...extra });
    const skinM = look(W.skin);
    const faceM = look(W.skin, { face: this.face });
    const hairM = look(W.hair);
    const topM = look(W.top);
    const outerM = look(W.outer, { knitAttr: !!geo.outer.getAttribute('knit') });
    const legsM = look(W.legs);
    const shoesM = look(W.shoes);
    const browM = look(W.brow);
    const lashM = look(W.lash);
    const lidM = look(W.skin, { aoAlb: 0.25, wrap: 0.25, sss: [0.7, 0.55, 0.5] });
    this.skinMats.push(skinM, faceM, lidM);

    // bones: flat children of the root, posed in figure space every sub-frame
    const inv: THREE.Matrix4[] = [];
    for (const b of BONES) {
      const bone = new THREE.Bone();
      bone.name = b;
      bone.position.copy(this.rest[b]);
      this.root.add(bone);
      this.bones.push(bone);
      inv.push(new THREE.Matrix4().makeTranslation(-this.rest[b].x, -this.rest[b].y, -this.rest[b].z));
    }
    const skeleton = new THREE.Skeleton(this.bones, inv);
    const skinned = (g: THREE.BufferGeometry, m: THREE.Material, name = '') => {
      const mesh = new THREE.SkinnedMesh(g, m);
      mesh.name = name;
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };
    const rigid = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, name = '') => {
      const mesh = new THREE.Mesh(g, m);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      this.meshes.push(mesh);
      return mesh;
    };
    skinned(geo.top, topM, 'top');
    skinned(geo.outer, outerM, 'outer');
    if (geo.arms) skinned(geo.arms, skinM, 'arms');
    // legs and shoes stay put on the seat
    rigid(geo.legs, legsM, this.root, 'legs');
    rigid(geo.shoes, shoesM, this.root, 'shoes');
    rigid(geo.soles, look({ color: 0xf2eee8, rough: 0.6, sheen: 0.1, coat: 0.1, wrap: 0.3 }), this.root, 'soles');
    // the neck rides its bone; geometry is in figure space, so offset by the rest pivot
    this.root.add(this.neckGroup);
    const neck = rigid(geo.neck, skinM, this.neckGroup, 'neck');
    neck.position.copy(this.rest.neck).negate();
    // the head (head space: the origin at the head pivot)
    this.root.add(this.headGroup);
    rigid(geo.head, faceM, this.headGroup, 'head');
    rigid(geo.hair, hairM, this.headGroup, 'hair');
    const F = FACE[id];
    const A = this.anchors;
    for (const s of [1, -1]) {
      const group = new THREE.Group();
      group.position.set(A.eyeL[0] * s, A.eyeL[1], A.eyeL[2]);
      group.rotation.set(0, F.eye.splay * s, 0);
      group.scale.set(s, 1, 1);
      this.headGroup.add(group);
      const { mat, uniforms } = eyeMaterial(F.iris, F.irisA, F.pupilA);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(F.eye.r, 64, 48), mat);
      group.add(ball);
      const lidU = rigid(geo.lidU, lidM, group, 'lidU');
      const lidD = rigid(geo.lidD, lidM, group, 'lidD');
      const lash = rigid(geo.lash, lashM, lidU, 'lash');
      for (const m of [lidU, lidD, lash]) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
      this.eyes.push({ group, ball, lidU, lidD, lash, uni: uniforms });
      // the brow
      const bg = new THREE.Group();
      bg.position.set(A.browL[0] * s, A.browL[1], A.browL[2] + 0.0015);
      bg.rotation.set(A.browPitch, A.browYaw * s, 0, 'YXZ');
      bg.scale.set(s, 1, 1);
      this.headGroup.add(bg);
      const inner = new THREE.Group();
      bg.add(inner);
      const brow = rigid(geo.brow, browM, inner, 'brow');
      brow.castShadow = false;
      this.brows.push(inner);
    }
    // hands: one mesh per pose, shown one at a time
    for (const side of ['L', 'R'] as const) {
      const H = this.hands[side];
      this.root.add(H.group);
      H.group.add(H.frame);
      for (const p of HAND_POSES) {
        const g0 = geo[`hand:${p}`];
        if (!g0) continue;
        const g = side === 'L' ? mirrorX(g0) : g0;
        const m = rigid(g, skinM, H.frame, `hand:${p}`);
        m.visible = false;
        H.poses[p] = m;
      }
    }
    this.pose({});
  }

  /** rest arm pose (forearm on the table) */
  armRest(side: 'L' | 'R', hand: HandPoseName = 'rest'): ArmPose {
    return { wrist: this.rest[side === 'L' ? 'handL' : 'handR'].clone(), hand };
  }

  private bone(b: BoneName) {
    return this.state.get(b)!;
  }
  private setBone(b: BoneName, q: THREE.Quaternion, p: THREE.Vector3) {
    this.state.set(b, { q, p });
    const bone = this.bones[BI[b]];
    bone.position.copy(p);
    bone.quaternion.copy(q);
  }
  /** child pivot under a posed parent */
  private carry(parent: BoneName, child: BoneName) {
    const P = this.bone(parent);
    return this.rest[child].clone().sub(this.rest[parent]).applyQuaternion(P.q).add(P.p);
  }

  /** world → figure space */
  toFigure(p: THREE.Vector3) {
    this.root.updateMatrixWorld();
    return this.root.worldToLocal(p.clone());
  }

  /** pose everything for one instant (pure: depends only on p) */
  pose(p: CharPose) {
    const lean = p.lean ?? 0;
    const twist = p.twist ?? 0;
    const sway = p.sway ?? 0;
    const br = p.breath ?? 0;
    // spine: lean / twist / sway spread over three bones
    const hipsQ = qE(lean * 0.25, twist * 0.2, sway * 0.3);
    this.setBone('hips', hipsQ, this.rest.hips.clone());
    const spineQ = hipsQ.clone().multiply(qE(lean * 0.35, twist * 0.35, sway * 0.35));
    this.setBone('spine', spineQ, this.carry('hips', 'spine'));
    const chestQ = spineQ.clone().multiply(qE(lean * 0.4 - br * 0.025, twist * 0.45, sway * 0.35));
    this.setBone('chest', chestQ, this.carry('spine', 'chest'));
    // the look: the head turns part of the way, the eyes do the rest
    const H = p.head ?? {};
    let lookYaw = 0;
    let lookPitch = 0;
    let lookFig: THREE.Vector3 | null = null;
    const neckP = this.carry('chest', 'neck');
    if (p.look) {
      lookFig = this.toFigure(p.look);
      const eyeMid = new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]).add(this.rest.head);
      const d = lookFig.clone().sub(eyeMid);
      // relative to the chest's facing
      d.applyQuaternion(chestQ.clone().invert());
      lookYaw = Math.atan2(d.x, d.z);
      lookPitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
    }
    const follow = p.headFollow ?? 0.7;
    const yaw = lookYaw * follow + (H.yaw ?? 0);
    const pitch = lookPitch * follow * 0.7 + (H.pitch ?? 0) + br * 0.01;
    const roll = H.roll ?? 0;
    const neckQ = chestQ.clone().multiply(qE(pitch * 0.35, yaw * 0.3, roll * 0.3));
    this.setBone('neck', neckQ, neckP);
    const headQ = neckQ.clone().multiply(qE(pitch * 0.65, yaw * 0.7, roll * 0.7));
    this.setBone('head', headQ, this.carry('neck', 'head'));
    this.neckGroup.position.copy(this.bone('neck').p);
    this.neckGroup.quaternion.copy(neckQ);
    this.headGroup.position.copy(this.bone('head').p);
    this.headGroup.quaternion.copy(headQ);
    // arms
    for (const side of ['L', 'R'] as const) this.poseArm(side, p.arms?.[side] ?? this.armRest(side), chestQ, br);
    // face
    this.poseFace(p, lookFig);
  }

  private poseArm(side: 'L' | 'R', a: ArmPose, chestQ: THREE.Quaternion, br: number) {
    const clav = side === 'L' ? 'clavL' : 'clavR';
    const upper = side === 'L' ? 'upperL' : 'upperR';
    const fore = side === 'L' ? 'foreL' : 'foreR';
    const hand = side === 'L' ? 'handL' : 'handR';
    const sgn = side === 'L' ? 1 : -1;
    const shrug = (a.shrug ?? 0) + br * 0.35;
    const clavQ = chestQ.clone().multiply(qE(0, 0, 0.08 * shrug * sgn));
    this.setBone(clav, clavQ, this.carry('chest', clav));
    const S = this.rest[upper].clone().sub(this.rest[clav]).applyQuaternion(clavQ).add(this.bone(clav).p);
    // two-bone IK
    const R = RIG[this.id].arm;
    const L1 = R.upper;
    const L2 = R.fore;
    const W = a.wrist.clone();
    const d = W.clone().sub(S);
    let len = d.length();
    len = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min(L1 + L2 - 1e-4, len));
    const dn = d.clone().normalize();
    const pole = (a.pole ?? this.restPole[side].clone().applyQuaternion(chestQ)).clone();
    const ed = pole.sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
    const x = (L1 * L1 - L2 * L2 + len * len) / (2 * len);
    const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const E = S.clone().addScaledVector(dn, x).addScaledVector(ed, h);
    const Wc = S.clone().addScaledVector(dn, len);
    // frames: the hinge axis n is shared by upper and fore
    const rs = this.rest[upper], re = this.rest[fore], rw = this.rest[hand];
    const xr = re.clone().sub(rs).normalize();
    const yr = rw.clone().sub(re).normalize();
    const nr = new THREE.Vector3().crossVectors(xr, yr).normalize();
    const xp = E.clone().sub(S).normalize();
    const yp = Wc.clone().sub(E).normalize();
    let np = new THREE.Vector3().crossVectors(xp, yp);
    if (np.lengthSq() < 1e-8) np = nr.clone().applyQuaternion(chestQ);
    np.normalize();
    const frame = (a1: THREE.Vector3, n: THREE.Vector3) => basisQ(a1, n, new THREE.Vector3().crossVectors(a1, n));
    const upQ = frame(xp, np).multiply(frame(xr, nr).invert());
    const foQ = frame(yp, np).multiply(frame(yr, nr).invert());
    this.setBone(upper, upQ, S);
    this.setBone(fore, foQ, E);
    // the hand
    let hq: THREE.Quaternion;
    const restQ = this.handRestQ[side];
    if (a.handQuat) hq = a.handQuat.clone().multiply(restQ.clone().invert());
    else {
      const we = a.wristEuler ?? [0, 0, 0];
      const mir = side === 'L' ? -1 : 1;
      const local = qE(we[0], we[1] * mir, we[2] * mir, 'XYZ');
      hq = foQ.clone().multiply(restQ.clone().multiply(local).multiply(restQ.clone().invert()));
    }
    this.setBone(hand, hq, Wc);
    const HH = this.hands[side];
    HH.group.position.copy(Wc);
    HH.group.quaternion.copy(hq);
    HH.frame.quaternion.copy(restQ);
    const show = a.hand ?? 'rest';
    for (const [k, m] of Object.entries(HH.poses)) m!.visible = k === show;
  }

  private poseFace(p: CharPose, lookFig: THREE.Vector3 | null) {
    const F = FACE[this.id];
    const blink = p.blink ?? 0;
    const droop = p.lids ?? 0;
    const squint = p.squint ?? 0;
    // the look target in head space
    const headInv = new THREE.Matrix4().compose(this.headGroup.position, this.headGroup.quaternion, new THREE.Vector3(1, 1, 1)).invert();
    const tgtHead = lookFig ? lookFig.clone().applyMatrix4(headInv) : null;
    let pitchAvg = 0;
    this.eyes.forEach((e, i) => {
      // eye-socket space (the group mirrors x for the right eye)
      let yaw = 0;
      let pitch = 0;
      if (tgtHead) {
        e.group.updateMatrix();
        const loc = tgtHead.clone().applyMatrix4(e.group.matrix.clone().invert());
        yaw = Math.atan2(loc.x, loc.z);
        pitch = Math.atan2(-loc.y, Math.hypot(loc.x, loc.z));
      }
      const dx = (p.eyes?.x ?? 0) * (i === 0 ? 1 : -1);
      yaw = Math.max(-0.5, Math.min(0.5, yaw + dx));
      pitch = Math.max(-0.4, Math.min(0.45, pitch + (p.eyes?.y ?? 0)));
      e.ball.rotation.set(pitch, yaw, 0, 'YXZ');
      pitchAvg += pitch / 2;
      const m3 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e.ball.rotation));
      e.uni.uGaze.value.copy(m3);
      // lids follow the eyes' pitch, droop, squint, blink
      const open = F.lidUp - droop * 0.32 - pitch * 0.75 - squint * 0.08;
      const shut = -0.16 - pitch * 0.2;
      const eU = open + (shut - open) * blink;
      const lowOpen = F.lidDown + squint * 0.32 - pitch * 0.3;
      const eD = lowOpen + (shut - 0.035 - lowOpen) * blink * 0.75;
      e.lidU.rotation.set(-eU, 0, 0);
      e.lidD.rotation.set(-eD, 0, 0);
      e.uni.uLidU.value = eU;
      e.uni.uLidD.value = eD;
    });
    void pitchAvg;
    // brows
    const BRK = 0.0065;
    (['L', 'R'] as const).forEach((s, i) => {
      const b = p.brows?.[s] ?? {};
      const g = this.brows[i];
      const raise = (b.raise ?? 0) + (p.lids ?? 0) * -0.15;
      g.position.set(-(b.worry ?? 0) * 0.002, raise * BRK + (b.worry ?? 0) * 0.002 - (b.angry ?? 0) * 0.003, 0);
      g.rotation.set(0, 0, -(b.worry ?? 0) * 0.32 + (b.angry ?? 0) * 0.3);
    });
    setMouth(this.face, p.mouth ?? MOUTH_REST);
  }

  /** world-space frame of a hand (hand space: origin at the wrist, +Z to the fingertips) */
  handFrame(side: 'L' | 'R') {
    const H = this.hands[side];
    H.frame.updateWorldMatrix(true, false);
    return H.frame.matrixWorld.clone();
  }
  /** the hand's frame group (attach held props here, in hand space) */
  handGroup(side: 'L' | 'R') {
    return this.hands[side].frame;
  }
  /** world position of the eye-line centre (for cameras) */
  eyeWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]).applyMatrix4(this.headGroup.matrixWorld);
  }
  /** world point between the eyes, nudged forward (where another character looks) */
  faceWorld() {
    this.headGroup.updateWorldMatrix(true, false);
    return new THREE.Vector3(0, this.anchors.eyeL[1] - 0.01, this.anchors.eyeL[2] + 0.03).applyMatrix4(this.headGroup.matrixWorld);
  }

  /** a practical's glow on the skin (stylised): view-space direction toward it, linear colour (null = off) */
  setGlow(viewDir: THREE.Vector3 | null, col: THREE.Color) {
    for (const m of this.skinMats) {
      const u = m.userData.toyUniforms as { toyGlowDir: { value: THREE.Vector3 }; toyGlowCol: { value: THREE.Color } };
      if (viewDir) u.toyGlowDir.value.copy(viewDir);
      u.toyGlowCol.value.copy(viewDir ? col : new THREE.Color(0, 0, 0));
    }
  }

  /** feed the eye shader this frame's lights (view space) */
  lightEyes(L: EyeLights) {
    for (const e of this.eyes) {
      const u = e.uni;
      u.uKeyDir.value.copy(L.key.dir);
      u.uKeyCol.value.copy(L.key.col);
      u.uFillDir.value.copy(L.fill.dir);
      u.uFillCol.value.copy(L.fill.col);
      u.uBlueDir.value.copy(L.blue.dir);
      u.uBlueCol.value.copy(L.blue.col);
      u.uAmb.value.copy(L.amb);
      u.uCatch1.value.copy(L.catch1);
      u.uCatch2.value.copy(L.catch2);
      u.uCatchB.value.copy(L.catchBlue);
      u.uCatchBAmt.value = L.catchBlueAmt;
    }
  }
}
void Q;
