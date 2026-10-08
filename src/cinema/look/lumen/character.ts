import * as THREE from 'three';
import { Loft, Star, ORDER, type Chain } from './forms.ts';
import { Form } from './form.ts';
import { Head, type Expr, type FeatureLine, type HeadDesign } from './head.ts';
import { Hand, HAND_SHAPES, type HandShape } from './hand.ts';
import { shade } from './light.ts';
import type { LumenLines } from './lines.ts';


/**
 * LUMEN CHARACTER: a seated person drawn in lines of light.
 *
 * ── Driving a character (the scene engine's API) ───────────────────────────
 *   const june = new Character(cin.scene, JUNE_DESIGN, { pos, yaw })
 *   june.pose(P)        once per sub-frame: P is a Pose (below); pure, no state
 *   june.draw(lines, eye)  extract outlines + features into a LumenLines batch
 *
 *   Pose
 *     face: Expr        mouth (jaw, wide, smile, press, teeth, tuck, round), eyes
 *                       (blink, lid, squint, wideEye), brows (browUp, browIn,
 *                       browKnit, browAsym). perform.ts turns word timings into these.
 *     look              world point the eyes look at (the irises turn; lids follow)
 *     yaw/pitch/roll    head turn / nod (+ = chin down) / tilt, radians, relative to the chest
 *     lean/side/twist   torso lean forward (+), side bend, twist (radians)
 *     breath            -1..1 chest rise
 *     shrug             0..1
 *     handL / handR     { pos (world wrist), dir (fingers), palm (palm normal), shape }
 *                       shape: HandShape or a name from HAND_SHAPES (rest, hold, point,
 *                       open, mug, type); elbows solve by two-bone IK (`elbow` biases out)
 *     hairLag           [x, y] head-space sway of loose strands (from a spring, see perform.ts)
 *
 *   Helpers: aimHead(target) → { yaw, pitch } toward a world point (relative to the chest);
 *   headWorld / chestWorld matrices and headPoint(local) for camera framing.
 *
 * ── How it draws ───────────────────────────────────────────────────────────
 * Every body part is a Form (forms.ts): a closed mesh whose contour from the
 * camera is extracted per sub-frame, so silhouettes are true from any angle
 * and turn with the head. Faces, hair strands and clothing seams are strokes
 * designed on those surfaces (head.ts, cast.ts). Every point is lit by the
 * rig (light.ts): warm pendant key, the laptop's blue, a cool window rim.
 */

export interface HandPose {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  palm: THREE.Vector3;
  shape: HandShape | keyof typeof HAND_SHAPES;
  /** push the elbow out from the body (0..1) */
  elbow?: number;
}

export interface Pose {
  face: Expr;
  look?: THREE.Vector3 | null;
  yaw?: number;
  pitch?: number;
  roll?: number;
  lean?: number;
  side?: number;
  twist?: number;
  breath?: number;
  shrug?: number;
  handL: HandPose;
  handR: HandPose;
  hairLag?: [number, number];
  /** where they are: the floor point under the pelvis and the body's heading (rad; 0 faces +Z). Default: the constructor's seat */
  root?: { pos: THREE.Vector3; yaw: number };
  /** 1 = seated (pelvis on the seat), 0 = standing; in between = getting up or sitting down */
  sit?: number;
  /** seat height (m), default 0.47 */
  seatY?: number;
  /** walking: gait phase in cycles (one cycle = a left and a right step) and how much (0..1) */
  walk?: { phase: number; amt: number; stride?: number };
}

export interface Palette {
  /** line colours (linear, before lighting) */
  skin: [number, number, number];
  hair: [number, number, number];
  cloth: [number, number, number];
  /** fills */
  skinFill: THREE.ColorRepresentation;
  clothFill: THREE.ColorRepresentation;
  hairFill: THREE.ColorRepresentation;
  fillAmt: number;
  /** iris colour multiplier */
  iris?: [number, number, number];
}

export interface HairPiece {
  star: Star;
  /** head-space placement */
  at?: THREE.Matrix4;
  /** draw its outline only where this holds (local direction), e.g. inside the hairline */
  mask?: (x: number, y: number, z: number) => boolean;
}

export interface DecorCtx {
  ch: Character;
  pose: Pose;
}

export interface CharacterDesign {
  name: string;
  head: HeadDesign;
  /** hair volumes (contoured forms riding the head) */
  hair: (head: Head) => HairPiece[];
  torso: Loft;
  neck: Loft;
  upperArm: Loft;
  foreArm: Loft;
  armLen: [number, number];
  /** chest-space shoulder joint (left side; mirrored) */
  shoulder: [number, number, number];
  thigh: Loft;
  shin: Loft;
  handScale: number;
  palette: Palette;
  /** bare forearms (rolled sleeves): skin lines and fill */
  foreSkin?: boolean;
  /** cheek warmth: a soft glow on each cheek (colour, size in metres, resting amount) */
  blush?: { color: THREE.ColorRepresentation; size: number; rest: number };
  /** strokes on the head (hairline, strands, earrings), in head space */
  decorHead?: (c: DecorCtx, out: FeatureLine[]) => void;
  /** strokes on the torso, chest space */
  decorChest?: (c: DecorCtx, out: FeatureLine[]) => void;
  /** strokes on an upper arm / forearm, in that bone's space (side +1 = left) */
  decorUpper?: (c: DecorCtx, side: 1 | -1, out: FeatureLine[]) => void;
  decorFore?: (c: DecorCtx, side: 1 | -1, out: FeatureLine[]) => void;
}

interface Styled {
  form: Form;
  w: number;
  col: [number, number, number];
  k?: number;
  /** fade lines below this world height */
  fade?: boolean;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BLUSH_VERT = /* glsl */ `
uniform float uInset;
varying vec3 vL;
varying vec3 vN;
varying vec3 vW;
void main(){
  vec3 p = position + normal * uInset;
  vL = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const BLUSH_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uAmt, uSize; uniform vec3 uCam;
varying vec3 vL; varying vec3 vN; varying vec3 vW;
void main(){
  vec2 a = vec2(abs(vL.x) - 0.036, vL.y + 0.024);
  float g = exp(-dot(a, a) / (uSize * uSize * 0.18)) * step(0.0, vL.z);
  float facing = clamp(dot(normalize(vN), normalize(uCam - vW)), 0.0, 1.0);
  gl_FragColor = vec4(uColor * uAmt * g * facing * facing, 0.0);
}`;
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const SCR_C: number[] = [];
const IDENTITY = new THREE.Matrix4();
const SCR_W: number[] = [];
const FLAT: number[] = [];
const FLATN: number[] = [];

/** a rigid frame with Y along `y` and Z as close as possible to `zHint` */
export function frameY(origin: THREE.Vector3, y: THREE.Vector3, zHint: THREE.Vector3, out = new THREE.Matrix4()) {
  const Y = _a.copy(y).normalize();
  const Zh = _b.copy(zHint).addScaledVector(Y, -zHint.dot(Y));
  if (Zh.lengthSq() < 1e-8) Zh.set(0, 0, 1).addScaledVector(Y, -Y.z);
  Zh.normalize();
  const Xv = _c.crossVectors(Y, Zh).normalize();
  out.makeBasis(Xv, Y, Zh);
  out.setPosition(origin);
  return out;
}

export class Character {
  readonly root = new THREE.Matrix4();
  /** the root's footprint on the floor (heading, y = 0) */
  readonly floorM = new THREE.Matrix4();
  private shown = true;
  readonly chest = new THREE.Matrix4();
  readonly neckM = new THREE.Matrix4();
  readonly headM = new THREE.Matrix4();
  readonly upper: [THREE.Matrix4, THREE.Matrix4] = [new THREE.Matrix4(), new THREE.Matrix4()];
  readonly fore: [THREE.Matrix4, THREE.Matrix4] = [new THREE.Matrix4(), new THREE.Matrix4()];
  readonly wrist: [THREE.Matrix4, THREE.Matrix4] = [new THREE.Matrix4(), new THREE.Matrix4()];
  readonly head: Head;
  readonly headForm: Form;
  readonly hairForms: { form: Form; at: THREE.Matrix4 }[] = [];
  readonly hands: [Hand, Hand];
  private styled: Styled[] = [];
  private torsoF: Form;
  private neckF: Form;
  private upperF: [Form, Form];
  private foreF: [Form, Form];
  private thighF: [Form, Form];
  private shinF: [Form, Form];
  private shoeF: [Form, Form];
  private curPose: Pose | null = null;
  private feats: FeatureLine[] = [];
  readonly group = new THREE.Group();
  private blushMat: THREE.ShaderMaterial | null = null;
  private blushMesh: THREE.Mesh | null = null;
  private reveal = 1;
  private dim = 1;
  private ambK = 1;
  private screenK = 1;

  constructor(parent: THREE.Object3D, readonly d: CharacterDesign, at: { pos: THREE.Vector3; yaw: number }) {
    parent.add(this.group);
    this.root.compose(at.pos, _q.setFromAxisAngle(V(0, 1, 0), at.yaw), V(1, 1, 1));
    const P = d.palette;
    // fills are optional (fillAmt 0 = pure line on black, the house look)
    const skinFill = P.fillAmt > 0 ? { tint: P.skinFill, amt: P.fillAmt } : undefined;
    const clothFill = P.fillAmt > 0 ? { tint: P.clothFill, amt: P.fillAmt * 0.6 } : undefined;
    const hairFill = P.fillAmt > 0 ? { tint: P.skinFill, amt: P.fillAmt } : undefined;
    this.head = new Head(d.head);
    this.headForm = new Form(this.head.geom, { fill: skinFill, minLen: 0.01, step: 0.0025, inset: -0.0025 }).addTo(this.group);
    this.styled.push({ form: this.headForm, w: 2.0, col: P.skin });
    for (const h of d.hair(this.head)) {
      const f = new Form(h.star.geometry(48, 64), { fill: hairFill, minLen: 0.012, step: 0.003, inset: -0.0025, mask: h.mask }).addTo(this.group);
      this.hairForms.push({ form: f, at: h.at ?? new THREE.Matrix4() });
      this.styled.push({ form: f, w: 2.0, col: P.hair });
    }
    this.neckF = new Form(d.neck.geometry(10, 24), { fill: skinFill, minLen: 0.015, step: 0.004 }).addTo(this.group);
    this.styled.push({ form: this.neckF, w: 1.8, col: P.skin });
    this.torsoF = new Form(d.torso.geometry(28, 40), { fill: clothFill, minLen: 0.02, step: 0.005, inset: -0.004 }).addTo(this.group);
    this.styled.push({ form: this.torsoF, w: 2.1, col: P.cloth, fade: true });
    const mkPair = (l: Loft, nh: number, na: number, fill: typeof clothFill, w: number, col: [number, number, number], order: number = ORDER.occ) => {
      const a = new Form(l.geometry(nh, na), { fill, minLen: 0.015, step: 0.004, order }).addTo(this.group);
      const b = new Form(l.geometry(nh, na), { fill, minLen: 0.015, step: 0.004, order }).addTo(this.group);
      this.styled.push({ form: a, w, col, fade: true }, { form: b, w, col, fade: true });
      return [a, b] as [Form, Form];
    };
    this.upperF = mkPair(d.upperArm, 14, 24, clothFill, 2.0, P.cloth);
    this.foreF = mkPair(d.foreArm, 14, 24, d.foreSkin ? skinFill : clothFill, 1.9, d.foreSkin ? P.skin : P.cloth);
    this.thighF = mkPair(d.thigh, 10, 20, clothFill, 1.8, P.cloth, ORDER.table);
    this.shinF = mkPair(d.shin, 10, 20, clothFill, 1.6, P.cloth, ORDER.table);
    const shoe = new Star((x, y, z) => {
      const r = 1 / Math.sqrt((x / 0.044) ** 2 + (y / (y > 0 ? 0.04 : 0.022)) ** 2 + (z / 0.125) ** 2);
      return r;
    });
    this.shoeF = [0, 1].map(() => {
      const f = new Form(shoe.geometry(14, 24), { minLen: 0.02, step: 0.005, order: ORDER.table }).addTo(this.group);
      this.styled.push({ form: f, w: 1.5, col: P.cloth, fade: true });
      return f;
    }) as [Form, Form];
    this.hands = [new Hand(1, d.handScale, skinFill).addTo(this.group), new Hand(-1, d.handScale, skinFill).addTo(this.group)];
    if (d.blush) {
      // warmth lives on the skin: an additive pass over the head mesh itself, so it never leaves the face
      this.blushMat = new THREE.ShaderMaterial({
        vertexShader: BLUSH_VERT,
        fragmentShader: BLUSH_FRAG,
        uniforms: {
          uInset: { value: -0.0025 },
          uColor: { value: new THREE.Color(d.blush.color) },
          uAmt: { value: 0 },
          uSize: { value: d.blush.size },
          uCam: { value: new THREE.Vector3() },
        },
        transparent: true,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendEquation: THREE.AddEquation,
      });
      const m = new THREE.Mesh(this.head.geom, this.blushMat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.renderOrder = ORDER.fill;
      this.blushMesh = m;
      this.group.add(m);
    }
    for (const h of this.hands) for (const f of h.forms) {
      f.o.minLen = f === h.palm ? 0.014 : 0.013;
      this.styled.push({ form: f, w: 1.35, col: P.skin, k: 0.85, fade: true });
    }
  }

  /** show or hide the whole character (an actor offstage) */
  setVisible(v: boolean) {
    if (v === this.shown) return;
    this.shown = v;
    for (const s of this.styled) s.form.visible = v;
    for (const h of this.hairForms) h.form.visible = v;
    this.headForm.visible = v;
    if (this.blushMesh) this.blushMesh.visible = v;
  }
  get visible() {
    return this.shown;
  }

  /** chest-space → world */
  get chestWorld() {
    return this.chest;
  }
  get headWorld() {
    return this.headM;
  }
  headPoint(local: THREE.Vector3Like, out = new THREE.Vector3()) {
    return out.set(local.x, local.y, local.z).applyMatrix4(this.headM);
  }

  /** head yaw/pitch (relative to the chest) that faces a world point */
  aimHead(target: THREE.Vector3, k = 1) {
    _m.copy(this.chest).invert();
    _v.copy(target).applyMatrix4(_m).sub(V(0, 0.6, 0.02));
    const yaw = Math.atan2(_v.x, _v.z) * k;
    const pitch = -Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * k;
    return { yaw, pitch };
  }

  pose(P: Pose) {
    this.curPose = P;
    const d = this.d;
    const sit = P.sit ?? 1;
    const walk = P.walk;
    const wAmt = walk ? walk.amt : 0;
    if (P.root) {
      const seatY = P.seatY ?? 0.47;
      // the pelvis rides highest mid-stance, lowest at double support
      const bob = walk ? Math.cos(walk.phase * Math.PI * 4) * 0.012 * wAmt : 0;
      // standing, the pelvis rides at the legs' length (the toy cast's heights: eyes 1.45 / 1.53)
      const standY = d.thigh.y1 - d.thigh.y0 + (d.shin.y1 - d.shin.y0) - 0.004;
      const y = seatY + (standY - seatY) * (1 - sit) + bob;
      this.floorM.compose(V(P.root.pos.x, 0, P.root.pos.z), _q.setFromAxisAngle(V(0, 1, 0), P.root.yaw), V(1, 1, 1));
      this.root.compose(V(P.root.pos.x, y, P.root.pos.z), _q.setFromAxisAngle(V(0, 1, 0), P.root.yaw), V(1, 1, 1));
    } else {
      this.floorM.copy(this.root).setPosition(V().setFromMatrixPosition(this.root).setY(0));
    }
    // torso
    _e.set(P.lean ?? 0, P.twist ?? 0, -(P.side ?? 0), 'YXZ');
    this.chest.copy(this.root).multiply(_m.makeTranslation(0, 0.1, -0.02)).multiply(_m2.makeRotationFromEuler(_e));
    this.chest.multiply(_m.makeTranslation(0, (P.breath ?? 0) * 0.0035, (P.breath ?? 0) * 0.002));
    this.torsoF.place(this.chest);
    // neck takes 35% of the head turn, the head the rest
    const yaw = P.yaw ?? 0, pitch = P.pitch ?? 0, roll = P.roll ?? 0;
    this.neckM.copy(this.chest).multiply(_m.makeTranslation(0, 0.425, -0.012));
    _e.set(pitch * 0.35 - 0.06, yaw * 0.35, -roll * 0.3, 'YXZ');
    this.neckM.multiply(_m.makeRotationFromEuler(_e));
    this.neckF.place(this.neckM);
    this.headM.copy(this.neckM).multiply(_m.makeTranslation(0, 0.088, 0.004));
    _e.set(pitch * 0.65 + 0.06, yaw * 0.65, -roll * 0.7, 'YXZ');
    this.headM.multiply(_m.makeRotationFromEuler(_e)).multiply(_m2.makeTranslation(0, 0.072, 0.024));
    // face: the jaw deforms the head mesh
    if (this.head.setJaw(Math.max(0, P.face.jaw ?? 0))) {
      this.headForm.defPos = this.head.defPos;
      this.headForm.defNrm = this.head.defNrm;
      this.headForm.pushDeform();
    } else if (!this.headForm.defPos) {
      this.headForm.defPos = this.head.defPos;
      this.headForm.defNrm = this.head.defNrm;
    }
    this.headForm.place(this.headM);
    for (const h of this.hairForms) h.form.place(_m.copy(this.headM).multiply(h.at));
    // arms
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? 1 : -1;
      const hp = i === 0 ? P.handL : P.handR;
      const S = V(sg * d.shoulder[0], d.shoulder[1] + (P.shrug ?? 0) * 0.022, d.shoulder[2]).applyMatrix4(this.chest);
      const T = hp.pos;
      const [la, lb] = d.armLen;
      const toT = _v.copy(T).sub(S);
      let dist = toT.length();
      const u = toT.clone().normalize();
      dist = Math.min(la + lb - 0.002, Math.max(Math.abs(la - lb) + 0.01, dist));
      const cosA = (la * la + dist * dist - lb * lb) / (2 * la * dist);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      // pole: down, out and back, in chest space
      const pole = V(sg * (0.55 + (hp.elbow ?? 0) * 0.8), -1, -0.35).transformDirection(this.chest);
      const pv = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
      const E = S.clone().addScaledVector(u, la * cosA).addScaledVector(pv, la * sinA);
      const W = S.clone().addScaledVector(u, dist);
      // wrist frame from the hand pose: Y = fingers, Z = back of the hand
      const back = hp.palm.clone().negate();
      frameY(W, hp.dir, back, this.wrist[i]);
      // forearm carries the wrist's twist
      const fz = V(0, 0, 1).transformDirection(this.wrist[i]);
      frameY(E, W.clone().sub(E), fz, this.fore[i]);
      const uz = pv.clone().negate().add(V(0, 0, 0));
      frameY(S, E.clone().sub(S), V(0, 0, 1).transformDirection(this.chest).add(uz.multiplyScalar(0.3)), this.upper[i]);
      this.upperF[i].place(this.upper[i]);
      this.foreF[i].place(this.fore[i]);
      const shape = typeof hp.shape === 'string' ? HAND_SHAPES[hp.shape] : hp.shape;
      this.hands[i].place(this.wrist[i], shape);
      // legs: two-bone IK from the hip to a foot target (seated forward under the table,
      // standing under the hip, or stepping through a gait cycle)
      const hip = V(sg * 0.092, 0.085, 0.01).applyMatrix4(this.root);
      const footSeat = V(sg * 0.105, 0.085, 0.48);
      const footStand = V(sg * 0.1, 0.085, 0.03);
      if (walk && wAmt > 0) {
        const stride = walk.stride ?? 1.3;
        const u = (((walk.phase + (i === 0 ? 0 : 0.5)) % 1) + 1) % 1;
        let z: number, lift = 0;
        if (u < 0.6) z = stride * 0.3 * (1 - (2 * u) / 0.6);
        else {
          const v = (u - 0.6) / 0.4;
          z = stride * 0.3 * (-1 + 2 * (v * v * (3 - 2 * v)));
          lift = Math.sin(Math.PI * v) * 0.09;
        }
        footStand.z += z * wAmt;
        footStand.y += lift * wAmt;
      }
      const foot = footStand.lerp(footSeat, sit).applyMatrix4(this.floorM);
      const fwd = V(0, 0, 1).transformDirection(this.floorM);
      const lt = d.thigh.y1 - d.thigh.y0, ls = d.shin.y1 - d.shin.y0;
      const toF = foot.clone().sub(hip);
      let lDist = toF.length();
      const dir = toF.normalize();
      lDist = Math.min(lt + ls - 0.002, Math.max(Math.abs(lt - ls) + 0.01, lDist));
      const lCos = (lt * lt + lDist * lDist - ls * ls) / (2 * lt * lDist);
      const lSin = Math.sqrt(Math.max(0, 1 - lCos * lCos));
      const kPole = fwd.clone().add(V(0, 0.25, 0)).addScaledVector(dir, -fwd.clone().add(V(0, 0.25, 0)).dot(dir)).normalize();
      const knee = hip.clone().addScaledVector(dir, lt * lCos).addScaledVector(kPole, lt * lSin);
      const ankle = hip.clone().addScaledVector(dir, lDist);
      frameY(hip, knee.clone().sub(hip), fwd, _m);
      this.thighF[i].place(_m);
      frameY(knee, ankle.clone().sub(knee), fwd, _m);
      this.shinF[i].place(_m);
      const toe = ankle.clone().add(V(0, -0.045, 0)).addScaledVector(fwd, 0.06);
      frameY(toe, V(0, 1, 0), fwd, _m);
      this.shoeF[i].place(_m);
    }
  }

  /** draw the current pose's lines */
  /**
   * o.reveal (0..1): draw-on for entrances; every line grows from its start with a bright pen head.
   * o.scale: line width multiplier. o.features: false = silhouette only.
   */
  draw(L: LumenLines, eye: THREE.Vector3, o: { features?: boolean; scale?: number; reveal?: number; screenK?: number; dim?: number; ambK?: number } = {}) {
    this.ambK = o.ambK ?? 1;
    this.reveal = o.reveal ?? 1;
    this.dim = o.dim ?? 1;
    this.screenK = o.screenK ?? 1;
    const P = this.curPose;
    if (!P || !this.shown) return;
    // cheek warmth (a soft glow on the skin; resting amount + expression + smiling)
    if (this.blushMat && this.blushMesh) {
      const amt = this.d.blush!.rest + (P.face.blush ?? 0);
      this.blushMat.uniforms.uAmt.value = amt;
      (this.blushMat.uniforms.uCam.value as THREE.Vector3).copy(eye);
      this.blushMesh.matrix.copy(this.headM);
      this.blushMesh.matrixWorldNeedsUpdate = true;
    }
    const k = o.scale ?? 1;
    for (const s of this.styled) {
      const chains = s.form.outline(eye);
      for (const c of chains) this.strokeChain(L, c, s.w * k, s.col, (s.k ?? 1) * this.dim, !!s.fade);
    }
    if (o.features === false) return;
    // face + head decor
    const F = this.feats;
    F.length = 0;
    const face = { ...P.face };
    if (P.look) {
      _m.copy(this.headM).invert();
      _v.copy(P.look).applyMatrix4(_m).sub(V(0, this.d.head.eye.v, 0));
      const gx = Math.atan2(_v.x, _v.z) / 0.62;
      const gy = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) / 0.5;
      face.gaze = [Math.max(-1, Math.min(1, gx)), Math.max(-1, Math.min(1, gy))];
    }
    _m.copy(this.headM).invert();
    this.head.features(face, F, _v.copy(eye).applyMatrix4(_m));
    const ctx: DecorCtx = { ch: this, pose: P };
    this.d.decorHead?.(ctx, F);
    this.strokeFeatures(L, F, this.headM, this.d.palette.skin, 1.55 * k, (p, out) => this.head.normal(p, out));
    // nails on the hands
    {
      F.length = 0;
      for (const h of this.hands) for (const d of h.decor()) F.push({ p: d.p, w: d.p.map((_, i) => 0.5 * Math.sin((Math.PI * i) / (d.p.length - 1)) + 0.15), intensity: d.k });
      this.strokeFeatures(L, F, IDENTITY, this.d.palette.skin, 1.2 * k, null);
    }
    if (this.d.decorChest) {
      F.length = 0;
      this.d.decorChest(ctx, F);
      this.strokeFeatures(L, F, this.chest, this.d.palette.cloth, 1.5 * k, null);
    }
    for (let i = 0; i < 2; i++) {
      const sg = (i === 0 ? 1 : -1) as 1 | -1;
      if (this.d.decorUpper) {
        F.length = 0;
        this.d.decorUpper(ctx, sg, F);
        this.strokeFeatures(L, F, this.upper[i], this.d.palette.cloth, 1.4 * k, null);
      }
      if (this.d.decorFore) {
        F.length = 0;
        this.d.decorFore(ctx, sg, F);
        this.strokeFeatures(L, F, this.fore[i], this.d.palette.cloth, 1.4 * k, null);
      }
    }
  }

  private strokeChain(L: LumenLines, c: Chain, w: number, col: [number, number, number], k: number, fade: boolean) {
    const n = c.p.length / 3;
    if (n < 2) return;
    shade(c.p, c.n, n, SCR_C, SCR_W, { scrK: this.screenK, ambK: this.ambK });
    if (fade) for (let i = 0; i < n; i++) {
      const y = c.p[i * 3 + 1];
      // below the table the drawing thins out to a whisper (legs and chairs stay legible against the floor)
      const f = Math.min(1, Math.max(0, (y - 0.36) / 0.4));
      const ff = 0.22 + 0.78 * f * f * (3 - 2 * f);
      SCR_C[i * 3] *= ff; SCR_C[i * 3 + 1] *= ff; SCR_C[i * 3 + 2] *= ff;
    }
    if (c.closed) {
      // close the loop by repeating the first point
      c.p.push(c.p[0], c.p[1], c.p[2]);
      SCR_C.push(SCR_C[0], SCR_C[1], SCR_C[2]);
      SCR_W.push(SCR_W[0]);
    }
    L.stroke(c.p, c.p.length / 3, { width: w, color: col, intensity: k, draw: this.reveal }, SCR_W, SCR_C);
  }

  private strokeFeatures(L: LumenLines, F: FeatureLine[], M: THREE.Matrix4, col: [number, number, number], wBase: number, normalOf: ((p: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3) | null) {
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    for (const f of F) {
      FLAT.length = 0;
      FLATN.length = 0;
      for (const p of f.p) {
        _v.copy(p).applyMatrix4(M);
        FLAT.push(_v.x, _v.y, _v.z);
        if (normalOf) normalOf(p, _n);
        else _n.copy(p).setY(0).normalize();
        _n.applyMatrix3(nm).normalize();
        FLATN.push(_n.x, _n.y, _n.z);
      }
      const n = f.p.length;
      shade(FLAT, FLATN, n, SCR_C, SCR_W, { widthK: 0.6, scrK: this.screenK, ambK: this.ambK });
      const c: [number, number, number] = f.col ? [col[0] * f.col[0], col[1] * f.col[1], col[2] * f.col[2]] : col;
      if (f.dot) {
        if (this.reveal < 0.95) continue;
        L.dot(FLAT[0], FLAT[1], FLAT[2], f.dot * wBase, [c[0] * SCR_C[0], c[1] * SCR_C[1], c[2] * SCR_C[2]], f.intensity ?? 1, f.glow ?? 0.6);
        continue;
      }
      for (let i = 0; i < n; i++) SCR_W[i] *= f.w[i];
      if (f.closed) {
        FLAT.push(FLAT[0], FLAT[1], FLAT[2]);
        SCR_C.push(SCR_C[0], SCR_C[1], SCR_C[2]);
        SCR_W.push(SCR_W[0]);
      }
      L.stroke(FLAT, FLAT.length / 3, { width: wBase, color: c, intensity: f.intensity ?? 1, glow: f.glow ?? 1, draw: this.reveal }, SCR_W, SCR_C);
    }
  }
}
