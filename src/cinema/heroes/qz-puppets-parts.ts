import * as THREE from 'three';
import type { Sphere } from '../kit/contact.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { QZ } from '../songs/quiz/palette.ts';
import { PUPPETS } from '../songs/quiz/copy.ts';
import type { PuppetKind, MouthShape, Side } from './qz-puppets.ts';

/**
 * THE PUPPETS' PARTS (internal to heroes/qz-puppets.ts, builder B): the rig,
 * the meshes hung on it, the faces (eyes, lids, brows, replacement mouths), the
 * hands and the props (question card, stick mic). Import Puppet from
 * ./qz-puppets.ts, not this.
 *
 * FIRST PASS: primitive forms on the final rig, so every builder can block
 * shots now. The sculpted puppets replace the meshes behind the same rig.
 *
 * Figure space: metres, feet at y = 0, facing +Z, +X = the puppet's left.
 */

export type V3 = [number, number, number];
export type JointName = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'shoulderL' | 'thighL';

export interface RigDef {
  J: Record<JointName, V3>;
  /** upper arm, forearm, hand (wrist → fingertip), thigh, shin lengths */
  upper: number;
  fore: number;
  hand: number;
  palmThick: number;
  thigh: number;
  shin: number;
  /** the crown (top of the hair) */
  crown: number;
  /** the face: centre of the head and its radii */
  headC: V3;
  headR: V3;
}

/** proportions: 1960s stop-motion caricatures (heads a touch large) */
export const RIG: Record<PuppetKind, RigDef> = {
  hostess: {
    J: { hips: [0, 0.97, 0], spine: [0, 1.07, 0], chest: [0, 1.23, 0], neck: [0, 1.44, -0.012], head: [0, 1.52, -0.004], shoulderL: [0.168, 1.405, -0.016], thighL: [0.082, 0.93, 0] },
    upper: 0.275,
    fore: 0.25,
    hand: 0.165,
    palmThick: 0.016,
    thigh: 0.44,
    shin: 0.43,
    crown: 2.02,
    headC: [0, 1.625, 0.018],
    headR: [0.088, 0.118, 0.1],
  },
  skeptic: {
    J: { hips: [0, 0.87, 0], spine: [0, 0.97, 0], chest: [0, 1.13, 0], neck: [0, 1.335, -0.012], head: [0, 1.41, -0.004], shoulderL: [0.205, 1.29, -0.02], thighL: [0.1, 0.83, 0] },
    upper: 0.26,
    fore: 0.245,
    hand: 0.18,
    palmThick: 0.02,
    thigh: 0.4,
    shin: 0.39,
    crown: 1.66,
    headC: [0, 1.52, 0.02],
    headR: [0.112, 0.135, 0.118],
  },
};

/** colours and finishes */
export const LOOK = {
  skinHostess: 0xf3d6c0,
  skinSkeptic: 0xe9bfa0,
  platinum: 0xf2e7cf,
  gown: QZ.gold,
  glove: 0xf7f3ea,
  lips: 0xc81e2e,
  liner: 0x0c0a0c,
  tweed: QZ.tweed,
  trousers: 0x4a3420,
  shirt: 0xf3efe6,
  bowtie: QZ.bowtie,
  hairSkeptic: 0x2a1c12,
  horn: 0x0b0908,
  shoe: 0x120c08,
  iris: { hostess: 0x2f6f8f, skeptic: 0x5a3a1e },
};

// ---------------------------------------------------------------- hands
export interface HandShape {
  /** curls index..pinky 0 straight .. 1 fist */
  curl: [number, number, number, number];
  /** thumb flex 0..1 */
  thumb: number;
  /** finger fan 0..1 */
  spread: number;
  /** thumb across the palm 0..1 */
  thumbIn?: number;
}

export const HAND_SHAPES = {
  relaxed: { curl: [0.25, 0.3, 0.36, 0.42], thumb: 0.25, spread: 0.2, thumbIn: 0.2 },
  card: { curl: [0.35, 0.62, 0.7, 0.76], thumb: 0.32, spread: 0.05, thumbIn: 0.55 },
  mic: { curl: [0.72, 0.78, 0.82, 0.86], thumb: 0.6, spread: 0.0, thumbIn: 0.8 },
  point: { curl: [0.0, 0.9, 0.95, 0.98], thumb: 0.65, spread: 0.0, thumbIn: 0.85 },
  present: { curl: [0.08, 0.1, 0.13, 0.16], thumb: 0.05, spread: 0.35, thumbIn: 0.0 },
  flat: { curl: [0.02, 0.02, 0.03, 0.04], thumb: 0.05, spread: 0.12, thumbIn: 0.05 },
  fist: { curl: [0.95, 0.97, 0.98, 1.0], thumb: 0.8, spread: 0.0, thumbIn: 0.9 },
} satisfies Record<string, HandShape>;

export interface FaceState {
  eyeYaw: number;
  eyePitch: number;
  blink: number;
  wink: number;
  open: number;
  brow: number;
  browL: number;
  browR: number;
  smile: number;
  mouth: MouthShape;
  t: number;
}

export interface PuppetParts {
  root: THREE.Group;
  rig: RigDef;
  bones: Record<'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'upperL' | 'foreL' | 'handL' | 'upperR' | 'foreR' | 'handR' | 'thighL' | 'shinL' | 'thighR' | 'shinR', THREE.Bone>;
  anchors: Record<'head' | 'eyes' | 'mouth' | 'chest' | 'top' | 'handL' | 'handR' | 'card' | 'mic' | 'feet' | 'gripL' | 'gripR', THREE.Object3D>;
  face(f: FaceState): void;
  props(p: { card: number; cardText?: string; mic: boolean; t: number }): void;
  setHand(side: Side, h: HandShape): void;
  spheres(): Sphere[];
}

// ---------------------------------------------------------------- materials
const lin = (hex: number | string) => new THREE.Color(hex as THREE.ColorRepresentation);

function mat(env: THREE.Texture | undefined, o: THREE.MeshPhysicalMaterialParameters & { envI?: number }) {
  const { envI, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial(rest);
  if (env) {
    m.envMap = env;
    m.envMapIntensity = envI ?? 0.35;
  }
  return m;
}

// ---------------------------------------------------------------- rig
type BoneName = keyof PuppetParts['bones'];

function makeBones(R: RigDef) {
  const J = R.J;
  const b = (): THREE.Bone => new THREE.Bone();
  const bones = {
    hips: b(),
    spine: b(),
    chest: b(),
    neck: b(),
    head: b(),
    upperL: b(),
    foreL: b(),
    handL: b(),
    upperR: b(),
    foreR: b(),
    handR: b(),
    thighL: b(),
    shinL: b(),
    thighR: b(),
    shinR: b(),
  } as Record<BoneName, THREE.Bone>;
  const rel = (a: V3, p: V3) => new THREE.Vector3(a[0] - p[0], a[1] - p[1], a[2] - p[2]);
  bones.hips.position.set(...J.hips);
  bones.spine.position.copy(rel(J.spine, J.hips));
  bones.chest.position.copy(rel(J.chest, J.spine));
  bones.neck.position.copy(rel(J.neck, J.chest));
  bones.head.position.copy(rel(J.head, J.neck));
  bones.upperL.position.copy(rel(J.shoulderL, J.chest));
  bones.upperR.position.copy(rel([-J.shoulderL[0], J.shoulderL[1], J.shoulderL[2]], J.chest));
  bones.foreL.position.set(0, -R.upper, 0);
  bones.foreR.position.set(0, -R.upper, 0);
  bones.handL.position.set(0, -R.fore, 0);
  bones.handR.position.set(0, -R.fore, 0);
  bones.thighL.position.copy(rel(J.thighL, J.hips));
  bones.thighR.position.copy(rel([-J.thighL[0], J.thighL[1], J.thighL[2]], J.hips));
  bones.shinL.position.set(0, -R.thigh, 0);
  bones.shinR.position.set(0, -R.thigh, 0);
  bones.hips.add(bones.spine, bones.thighL, bones.thighR);
  bones.spine.add(bones.chest);
  bones.chest.add(bones.neck, bones.upperL, bones.upperR);
  bones.neck.add(bones.head);
  bones.upperL.add(bones.foreL);
  bones.foreL.add(bones.handL);
  bones.upperR.add(bones.foreR);
  bones.foreR.add(bones.handR);
  bones.thighL.add(bones.shinL);
  bones.thighR.add(bones.shinR);
  return bones;
}

/** the rest-pose figure-space position of a bone (bones are only translated at rest) */
function restPos(b: THREE.Object3D) {
  const acc = new THREE.Vector3();
  let p: THREE.Object3D | null = b;
  while (p && (p as THREE.Bone).isBone) {
    acc.add(p.position);
    p = p.parent;
  }
  return acc;
}

/** hang a mesh on a bone, positioned in figure space (rest pose) */
function hang(b: THREE.Object3D, m: THREE.Object3D, fig: V3) {
  m.position.copy(new THREE.Vector3(...fig).sub(restPos(b)));
  b.add(m);
  return m;
}

function marker(b: THREE.Object3D, fig: V3) {
  return hang(b, new THREE.Object3D(), fig);
}

/** a capsule between two figure-space points, hung on a bone */
function limb(b: THREE.Object3D, a: V3, c: V3, r0: number, r1: number, m: THREE.Material) {
  const A = new THREE.Vector3(...a);
  const C = new THREE.Vector3(...c);
  const L = A.distanceTo(C);
  const g = new THREE.CylinderGeometry(r1, r0, L, 24, 1, false);
  const mesh = new THREE.Mesh(g, m);
  const mid = A.clone().add(C).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), C.clone().sub(A).normalize());
  hang(b, mesh, [mid.x, mid.y, mid.z]);
  // round caps
  const s0 = new THREE.Mesh(new THREE.SphereGeometry(r0, 20, 14), m);
  hang(b, s0, a);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(r1, 20, 14), m);
  hang(b, s1, c);
  return mesh;
}

function ellipsoid(b: THREE.Object3D, c: V3, r: V3, m: THREE.Material, seg = 32) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), m);
  mesh.scale.set(...r);
  hang(b, mesh, c);
  return mesh;
}

// ---------------------------------------------------------------- hand (first pass: jointed capsules)
interface HandRig {
  group: THREE.Group;
  fingers: THREE.Object3D[][];
  thumb: THREE.Object3D[];
  set(h: HandShape): void;
  /** sphere centres for the contact probe (hand-local objects) */
  probes: { o: THREE.Object3D; r: number; part: string }[];
}

/**
 * a LEFT hand in its own frame: wrist at the origin, fingers along -Y, the back
 * of the hand +X, the thumb +Z. The right hand is this mirrored (scale.x = -1).
 */
function buildHand(len: number, m: THREE.Material, mirror: boolean): HandRig {
  const g = new THREE.Group();
  const k = len / 0.165;
  const palmL = 0.085 * k;
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), m);
  palm.scale.set(0.014 * k, palmL * 0.55, 0.036 * k);
  palm.position.set(0, -palmL * 0.5, 0);
  g.add(palm);
  const fingers: THREE.Object3D[][] = [];
  const probes: HandRig['probes'] = [];
  const zs = [0.026, 0.009, -0.008, -0.024];
  const lens = [0.074, 0.082, 0.077, 0.062];
  const rs = [0.0082, 0.0085, 0.008, 0.0072];
  for (let i = 0; i < 4; i++) {
    const chain: THREE.Object3D[] = [];
    let parent: THREE.Object3D = g;
    const base = new THREE.Object3D();
    base.position.set(0, -palmL * 0.98, zs[i] * k);
    g.add(base);
    parent = base;
    const seg = [0.45, 0.31, 0.24].map((f) => f * lens[i] * k);
    for (let s = 0; s < 3; s++) {
      const j = new THREE.Object3D();
      if (s > 0) j.position.set(0, -seg[s - 1], 0);
      parent.add(j);
      const r = rs[i] * k * (1 - s * 0.12);
      const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, seg[s] - r * 1.2), 6, 14), m);
      cyl.position.set(0, -seg[s] / 2, 0);
      j.add(cyl);
      const pr = new THREE.Object3D();
      pr.position.set(0, -seg[s] * 0.6, 0);
      j.add(pr);
      probes.push({ o: pr, r: r * 0.9, part: `${['index', 'middle', 'ring', 'pinky'][i]}.${s}` });
      chain.push(j);
      parent = j;
    }
    fingers.push(chain);
  }
  // the thumb: from the heel of the palm, forward and down
  const thumb: THREE.Object3D[] = [];
  {
    const base = new THREE.Object3D();
    base.position.set(-0.004 * k, -0.026 * k, 0.03 * k);
    base.rotation.set(0.75, 0, 0.0);
    g.add(base);
    let parent: THREE.Object3D = base;
    const seg = [0.034, 0.03, 0.026].map((v) => v * k);
    for (let s = 0; s < 3; s++) {
      const j = new THREE.Object3D();
      if (s > 0) j.position.set(0, -seg[s - 1], 0);
      parent.add(j);
      const r = 0.0098 * k * (1 - s * 0.1);
      const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, seg[s] - r * 1.1), 6, 14), m);
      cyl.position.set(0, -seg[s] / 2, 0);
      j.add(cyl);
      const pr = new THREE.Object3D();
      pr.position.set(0, -seg[s] * 0.6, 0);
      j.add(pr);
      probes.push({ o: pr, r: r * 0.9, part: `thumb.${s}` });
      thumb.push(j);
      parent = j;
    }
  }
  if (mirror) g.scale.x = -1;
  return {
    group: g,
    fingers,
    thumb,
    probes,
    set(h: HandShape) {
      for (let i = 0; i < 4; i++) {
        const c = h.curl[i];
        const fan = (i - 1.5) * 0.09 * h.spread;
        fingers[i][0].rotation.set(fan, 0, -c * 1.35);
        fingers[i][1].rotation.set(0, 0, -c * 1.55);
        fingers[i][2].rotation.set(0, 0, -c * 1.1);
      }
      const ti = h.thumbIn ?? 0;
      thumb[0].rotation.set(0.0, 0, -0.25 - ti * 0.6);
      thumb[1].rotation.set(0, 0, -h.thumb * 0.8);
      thumb[2].rotation.set(0, 0, -h.thumb * 0.9);
    },
  };
}

// ---------------------------------------------------------------- the eyes
const eyeVert = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
void main(){
  vP = position;
  vN = normalize(normalMatrix * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

function eyeMaterial(iris: number, env?: THREE.Texture) {
  const m = mat(env, { color: 0xffffff, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envI: 0.6 });
  const ic = lin(iris);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEyeP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEyeP;\nconst vec3 IRIS = vec3(${ic.r.toFixed(4)}, ${ic.g.toFixed(4)}, ${ic.b.toFixed(4)});`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 p = normalize(vEyeP);
          float r = length(p.xy) * step(0.0, p.z);
          float ang = atan(p.y, p.x);
          vec3 sclera = vec3(0.93, 0.9, 0.86) * (0.92 + 0.08 * p.z);
          float fib = 0.75 + 0.25 * sin(ang * 46.0 + sin(ang * 13.0) * 2.0);
          vec3 iris = IRIS * mix(0.55, 1.25, smoothstep(0.08, 0.36, r)) * fib;
          iris = mix(iris, IRIS * 0.25, smoothstep(0.33, 0.4, r));
          float inIris = 1.0 - smoothstep(0.39, 0.41, r);
          float pupil = 1.0 - smoothstep(0.15, 0.17, r);
          vec3 c = mix(sclera, iris, inIris);
          c = mix(c, vec3(0.01), pupil);
          if (p.z < 0.0) c = sclera;
          diffuseColor.rgb = c;
        }`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- the question card
const cardTex = new Map<string, THREE.Texture>();
export const CARD = { w: 0.2, h: 0.27, t: 0.003 };

/** the question card's face for `text` ('QUESTION' over the big number, or 'HEAD\\nBIG'), cached per page */
export async function cardTexture(text: string) {
  const key = text;
  const got = cardTex.get(key);
  if (got) return got;
  await loadCanvasFonts();
  const W = 512;
  const H = Math.round((W * CARD.h) / CARD.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // cream card stock, a gold double rule, the number big
  c.fillStyle = QZ.cream;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = QZ.gold;
  c.lineWidth = 10;
  c.strokeRect(22, 22, W - 44, H - 44);
  c.lineWidth = 3;
  c.strokeRect(40, 40, W - 80, H - 80);
  const [head, big] = text.includes('\n') ? text.split('\n') : [PUPPETS.card.head, text];
  c.fillStyle = '#5a3c10';
  const rh = fitText(c, head, { x: 60, y: 70, w: W - 120, h: 90 }, { id: 'quiz/puppets/card-head', family: CF.display7, weight: 700, maxSize: 72, upper: true, tracking: 0.08 });
  drawFitted(c, rh);
  c.fillStyle = '#B0212B';
  const rb = fitText(c, big, { x: 60, y: 170, w: W - 120, h: H - 290 }, { id: 'quiz/puppets/card-number', family: CF.display, weight: 900, maxSize: 420, minSize: 60, upper: true });
  drawFitted(c, rb);
  c.fillStyle = '#5a3c10';
  const rs = fitText(c, PUPPETS.card.show, { x: 60, y: H - 120, w: W - 120, h: 60 }, { id: 'quiz/puppets/card-show', family: CF.display7, weight: 700, maxSize: 40, upper: true, tracking: 0.12 });
  drawFitted(c, rs);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cardTex.set(key, tex);
  return tex;
}

// ---------------------------------------------------------------- build
export async function buildPuppetParts(kind: PuppetKind, o: { env?: THREE.Texture }): Promise<PuppetParts> {
  const R = RIG[kind];
  const env = o.env;
  const root = new THREE.Group();
  const bones = makeBones(R);
  root.add(bones.hips);
  root.updateMatrixWorld(true);
  const H = kind === 'hostess';
  const skin = mat(env, { color: H ? LOOK.skinHostess : LOOK.skinSkeptic, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xffd8c0, envI: 0.25 });
  const glove = mat(env, { color: LOOK.glove, roughness: 0.38, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.35, envI: 0.25 });
  const gown = mat(env, { color: LOOK.gown, metalness: 0.9, roughness: 0.28, clearcoat: 0.5, envI: 0.8 });
  const hair = mat(env, { color: H ? LOOK.platinum : LOOK.hairSkeptic, roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: 0xffffff, envI: 0.35 });
  const tweed = mat(env, { color: LOOK.tweed, roughness: 0.85, sheen: 0.6, sheenColor: 0xc89a6a, envI: 0.15 });
  const trousers = mat(env, { color: LOOK.trousers, roughness: 0.85, sheen: 0.4, envI: 0.15 });
  const shirt = mat(env, { color: LOOK.shirt, roughness: 0.6, sheen: 0.4, envI: 0.25 });
  const bow = mat(env, { color: LOOK.bowtie, roughness: 0.35, sheen: 0.8, sheenColor: 0xff8080, clearcoat: 0.3, envI: 0.3 });
  const horn = mat(env, { color: LOOK.horn, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envI: 0.6 });
  const shoe = mat(env, { color: LOOK.shoe, roughness: 0.2, clearcoat: 1, envI: 0.5 });
  // the hostess's question cards are drawn up front so the first frame already has them
  if (kind === 'hostess') await Promise.all([1, 2, 3, 4, 5].map((n) => cardTexture(PUPPETS.card.label(n))).concat([cardTexture(PUPPETS.card.bonus)]));
  const lipsM = mat(env, { color: H ? LOOK.lips : 0xb06a5a, roughness: 0.22, clearcoat: 0.8, envI: 0.4 });
  const darkM = mat(env, { color: 0x1a0606, roughness: 0.7, envI: 0.05 });
  const teethM = mat(env, { color: 0xf4efe4, roughness: 0.3, clearcoat: 0.6, envI: 0.3 });
  const browM = mat(env, { color: H ? 0x6b5a40 : 0x1e140c, roughness: 0.6, envI: 0.1 });
  const linerM = mat(env, { color: LOOK.liner, roughness: 0.3, clearcoat: 0.5, envI: 0.2 });
  const J = R.J;
  const B = bones;

  // ---- torso and legs
  if (H) {
    // the gown: a sequin column from the bust to the floor, flaring at the hem
    const prof: THREE.Vector2[] = [];
    const pts: [number, number][] = [
      [0.0, 0.0],
      [0.25, 0.0],
      [0.235, 0.05],
      [0.17, 0.3],
      [0.135, 0.6],
      [0.15, 0.9],
      [0.17, 1.02],
      [0.13, 1.12],
      [0.142, 1.24],
      [0.152, 1.31],
      [0.12, 1.355],
      [0.0, 1.36],
    ];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const gl = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), gown);
    gl.scale.set(1, 1, 0.72);
    // the skirt hangs from the hips; the bodice rides the chest
    hang(B.hips, gl, [0, 0, 0]);
    ellipsoid(B.chest, [0, 1.3, 0.006], [0.15, 0.08, 0.105], gown);
    // bare shoulders and neck
    ellipsoid(B.chest, [0, 1.38, -0.01], [0.14, 0.05, 0.08], skin);
    limb(B.neck, [0, 1.4, -0.012], [0, 1.53, 0.0], 0.045, 0.04, skin);
    // shoes peeking at the hem
    for (const s of [1, -1]) ellipsoid(B.hips, [s * 0.07, 0.03, 0.09], [0.04, 0.03, 0.08], gown);
  } else {
    // the tweed suit: jacket over a barrel chest, trousers, shoes
    ellipsoid(B.chest, [0, 1.17, 0.0], [0.215, 0.2, 0.15], tweed);
    ellipsoid(B.spine, [0, 0.97, 0.01], [0.2, 0.16, 0.155], tweed);
    ellipsoid(B.hips, [0, 0.86, 0.0], [0.19, 0.1, 0.14], trousers);
    // shirt front, collar and the red bow tie
    ellipsoid(B.chest, [0, 1.25, 0.11], [0.06, 0.08, 0.04], shirt);
    limb(B.neck, [0, 1.3, -0.012], [0, 1.43, 0.0], 0.065, 0.06, skin);
    ellipsoid(B.neck, [0, 1.335, 0.035], [0.075, 0.025, 0.06], shirt);
    const tie = new THREE.Group();
    for (const s of [1, -1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.055, 4), bow);
      wing.rotation.z = (s * Math.PI) / 2;
      wing.position.x = s * 0.028;
      wing.scale.set(1, 1, 0.45);
      tie.add(wing);
    }
    tie.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), bow));
    hang(B.neck, tie, [0, 1.315, 0.1]);
    for (const s of [1, -1]) {
      const th = s > 0 ? B.thighL : B.thighR;
      const sh = s > 0 ? B.shinL : B.shinR;
      const x = s * J.thighL[0];
      limb(th, [x, J.thighL[1], 0], [x, J.thighL[1] - R.thigh, 0.005], 0.085, 0.07, trousers);
      limb(sh, [x, J.thighL[1] - R.thigh, 0.005], [x, 0.08, -0.005], 0.07, 0.06, trousers);
      ellipsoid(sh, [x, 0.04, 0.05], [0.055, 0.04, 0.12], shoe);
    }
  }

  // ---- arms: the upper arm, the forearm (gloved for the hostess)
  for (const side of ['L', 'R'] as Side[]) {
    const s = side === 'L' ? 1 : -1;
    const up = side === 'L' ? B.upperL : B.upperR;
    const fo = side === 'L' ? B.foreL : B.foreR;
    const S: V3 = [s * J.shoulderL[0], J.shoulderL[1], J.shoulderL[2]];
    const E: V3 = [S[0], S[1] - R.upper, S[2]];
    const W: V3 = [S[0], E[1] - R.fore, S[2]];
    if (H) {
      limb(up, S, [E[0], E[1] + 0.09, E[2]], 0.042, 0.034, skin);
      limb(up, [E[0], E[1] + 0.1, E[2]], E, 0.036, 0.033, glove);
      limb(fo, E, W, 0.033, 0.024, glove);
    } else {
      limb(up, S, E, 0.068, 0.058, tweed);
      limb(fo, E, [W[0], W[1] + 0.02, W[2]], 0.058, 0.05, tweed);
      limb(fo, [W[0], W[1] + 0.03, W[2]], [W[0], W[1] + 0.005, W[2]], 0.04, 0.04, shirt);
    }
  }
  // ---- hands
  const handM = H ? glove : skin;
  const hands = {
    L: buildHand(R.hand, handM, false),
    R: buildHand(R.hand, handM, true),
  };
  B.handL.add(hands.L.group);
  B.handR.add(hands.R.group);

  // ---- head
  const hc = R.headC;
  const hr = R.headR;
  const face = new THREE.Group();
  hang(B.head, face, [0, 0, 0]);
  face.position.set(0, 0, 0);
  // the skull and face
  if (H) {
    ellipsoid(B.head, hc, hr, skin, 48);
    ellipsoid(B.head, [0, hc[1] - 0.07, hc[2] + 0.03], [0.055, 0.045, 0.06], skin); // the chin and jaw
    // the beehive: a tall platinum dome rising from the crown, swept up from the sides
    ellipsoid(B.head, [0, hc[1] + 0.06, hc[2] - 0.02], [0.098, 0.1, 0.11], hair, 48);
    ellipsoid(B.head, [0, hc[1] + 0.2, hc[2] - 0.025], [0.09, 0.17, 0.1], hair, 48);
    ellipsoid(B.head, [0, hc[1] + 0.06, hc[2] + 0.085], [0.07, 0.03, 0.03], hair, 32); // the swept fringe
  } else {
    ellipsoid(B.head, hc, hr, skin, 48);
    ellipsoid(B.head, [0, hc[1] - 0.08, hc[2] + 0.02], [0.1, 0.06, 0.1], skin); // the square jaw
    // the comb-over: a thin dark cap, the sides short
    const cap = ellipsoid(B.head, [0, hc[1] + 0.03, hc[2] - 0.012], [hr[0] * 1.02, hr[1] * 0.92, hr[2] * 1.02], hair, 40);
    cap.scale.y *= 0.9;
    // ears
    for (const s of [1, -1]) ellipsoid(B.head, [s * hr[0] * 1.0, hc[1], hc[2] - 0.01], [0.018, 0.035, 0.022], skin);
  }
  // nose
  ellipsoid(B.head, [0, hc[1] - 0.015, hc[2] + hr[2] * 0.98], H ? [0.012, 0.02, 0.016] : [0.022, 0.03, 0.026], skin);
  // ---- eyes and lids
  const ex = H ? 0.036 : 0.042;
  const ey = hc[1] + (H ? 0.018 : 0.02);
  const ez = hc[2] + hr[2] * 0.8;
  const er = H ? 0.017 : 0.016;
  const eyeM = eyeMaterial(H ? LOOK.iris.hostess : LOOK.iris.skeptic, env);
  const eyes: THREE.Object3D[] = [];
  const lidsU: THREE.Object3D[] = [];
  const lidsD: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const pivot = marker(B.head, [s * ex, ey, ez]);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(er, 32, 24), eyeM);
    pivot.add(ball);
    eyes.push(pivot);
    const lidU = new THREE.Object3D();
    const lidD = new THREE.Object3D();
    pivot.parent!.add(lidU, lidD);
    lidU.position.copy(pivot.position);
    lidD.position.copy(pivot.position);
    const shellU = new THREE.Mesh(new THREE.SphereGeometry(er * 1.12, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), skin);
    shellU.rotation.x = Math.PI / 2; // dome faces +Z; open edge at the eye's equator
    lidU.add(shellU);
    const shellD = new THREE.Mesh(new THREE.SphereGeometry(er * 1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), skin);
    shellD.rotation.x = Math.PI / 2;
    lidD.add(shellD);
    if (H) {
      // cat-eye liner along the upper lid, flicked out at the corner
      const liner = new THREE.Mesh(new THREE.TorusGeometry(er * 1.13, er * 0.12, 6, 24, Math.PI), linerM);
      liner.rotation.set(0, 0, 0);
      lidU.add(liner);
      const wing = new THREE.Mesh(new THREE.ConeGeometry(er * 0.14, er * 0.9, 6), linerM);
      wing.position.set(s * er * 1.2, er * 0.25, er * 0.2);
      wing.rotation.z = s * -1.0;
      lidU.add(wing);
    }
    lidsU.push(lidU);
    lidsD.push(lidD);
  }
  // brows
  const brows: THREE.Object3D[] = [];
  for (const s of [1, -1]) {
    const b = marker(B.head, [s * ex, ey + er * 1.9, ez + 0.006]);
    const bm = new THREE.Mesh(new THREE.CapsuleGeometry(H ? 0.0035 : 0.007, H ? 0.032 : 0.036, 4, 8), browM);
    bm.rotation.z = Math.PI / 2 + s * (H ? -0.25 : 0.06);
    b.add(bm);
    brows.push(b);
  }
  // glasses (the skeptic): thick black horn rims with lenses that catch the light
  if (!H) {
    const glasses = new THREE.Group();
    const lens = mat(env, { color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, envI: 1.2, depthWrite: false });
    for (const s of [1, -1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 10, 32), horn);
      rim.scale.set(1.15, 0.85, 1);
      rim.position.set(s * 0.045, 0, 0);
      glasses.add(rim);
      const ln = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), lens);
      ln.scale.set(1.15, 0.85, 1);
      ln.position.set(s * 0.045, 0, 0.001);
      glasses.add(ln);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.12), horn);
      arm.position.set(s * 0.083, 0.008, -0.06);
      glasses.add(arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), horn);
    bridge.position.set(0, 0.012, 0.004);
    glasses.add(bridge);
    hang(B.head, glasses, [0, ey, ez + er + 0.008]);
  }
  // ---- replacement mouths
  const mouthAt: V3 = [0, hc[1] - (H ? 0.052 : 0.065), hc[2] + hr[2] * (H ? 0.84 : 0.86)];
  const mouthRoot = marker(B.head, mouthAt);
  const mouths = new Map<MouthShape, THREE.Group>();
  const MW = H ? 0.03 : 0.036;
  const shapes: Record<MouthShape, { w: number; h: number; teeth: number; curve: number }> = {
    closed: { w: 1, h: 0.0, teeth: 0, curve: 0 },
    A: { w: 0.95, h: 0.75, teeth: 0.6, curve: 0.1 },
    E: { w: 1.2, h: 0.35, teeth: 1, curve: 0.2 },
    O: { w: 0.62, h: 0.62, teeth: 0.2, curve: 0 },
    F: { w: 1.05, h: 0.18, teeth: 1, curve: 0 },
    smile: { w: 1.22, h: 0.08, teeth: 0.4, curve: 0.55 },
    grim: { w: 0.9, h: 0.0, teeth: 0, curve: -0.35 },
  };
  for (const [name, sh] of Object.entries(shapes) as [MouthShape, (typeof shapes)['A']][]) {
    const g = new THREE.Group();
    const w = MW * sh.w;
    const h = MW * sh.h;
    if (h > 0.001) {
      const cav = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), darkM);
      cav.scale.set(w, h * 0.55 + 0.002, 0.012);
      g.add(cav);
      if (sh.teeth > 0) {
        const th = new THREE.Mesh(new THREE.BoxGeometry(w * 1.3, Math.min(h * 0.35, 0.008), 0.006), teethM);
        th.position.set(0, h * 0.42, 0.004);
        g.add(th);
      }
    }
    // lips: an upper and a lower roll
    const lipU = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 8, 24, Math.PI), lipsM);
    lipU.scale.set(w, Math.max(0.004, h * 0.55 + 0.004 + sh.curve * 0.004), 0.012);
    lipU.position.set(0, sh.curve * 0.004, 0.004);
    g.add(lipU);
    const lipD = new THREE.Mesh(new THREE.TorusGeometry(1, 0.26, 8, 24, Math.PI), lipsM);
    lipD.scale.set(w * 0.92, -Math.max(0.005, h * 0.6 + 0.005 - sh.curve * 0.006), 0.012);
    lipD.position.set(0, sh.curve * 0.004, 0.004);
    g.add(lipD);
    g.visible = false;
    mouthRoot.add(g);
    mouths.set(name, g);
  }

  // ---- props: the question card (left grip) and the stick mic (right grip)
  const gripL = marker(B.handL, [0, 0, 0]);
  gripL.position.set(0.0, -R.hand * 0.42, 0.02);
  B.handL.remove(gripL);
  hands.L.group.add(gripL);
  const gripR = new THREE.Object3D();
  gripR.position.set(-0.012, -R.hand * 0.5, 0.0);
  hands.R.group.add(gripR);
  // the card: thin cream board; its edge sits in the pinch, the face toward the palm side
  const cardMat = mat(env, { color: 0xffffff, roughness: 0.6, envI: 0.15 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(CARD.t, CARD.h, CARD.w), [cardMat, cardMat, cardMat, cardMat, cardMat, cardMat]);
  const cardHold = new THREE.Object3D();
  cardHold.position.set(-0.014, -0.02, CARD.w * 0.3);
  card.position.set(0, -CARD.h * 0.38, 0);
  cardHold.add(card);
  gripL.add(cardHold);
  const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), mat(env, { color: 0xffffff, roughness: 0.55, envI: 0.12 }));
  cardFace.rotation.y = -Math.PI / 2;
  cardFace.position.set(-CARD.t / 2 - 0.0004, 0, 0);
  card.add(cardFace);
  const cardAnchor = new THREE.Object3D();
  card.add(cardAnchor);
  let cardShown = '';
  const chrome = mat(env, { color: 0xdedede, metalness: 1, roughness: 0.16, envI: 1.0 });
  const grille = mat(env, { color: 0x9a9a9a, metalness: 1, roughness: 0.45, envI: 0.8 });
  const blackM = mat(env, { color: 0x101010, roughness: 0.4, envI: 0.3 });
  const mic = new THREE.Group();
  {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.0085, 0.2, 24), chrome);
    handle.position.y = 0.03;
    mic.add(handle);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0128, 0.0125, 0.02, 24), blackM);
    band.position.y = 0.135;
    mic.add(band);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.023, 28, 20), grille);
    ball.position.y = 0.162;
    mic.add(ball);
  }
  const micHold = new THREE.Object3D();
  micHold.rotation.x = -Math.PI / 2; // the handle runs through the fist along the thumb axis (+Z), grille up/out
  micHold.add(mic);
  gripR.add(micHold);
  const micAnchor = new THREE.Object3D();
  micAnchor.position.y = 0.162;
  mic.add(micAnchor);

  // ---- anchors
  const anchors: PuppetParts['anchors'] = {
    head: marker(B.head, hc),
    eyes: marker(B.head, [0, ey, ez + er]),
    mouth: marker(B.head, mouthAt),
    chest: marker(B.chest, [0, J.chest[1] + 0.05, 0.12]),
    top: marker(B.head, [0, R.crown, 0]),
    handL: (() => {
      const m = new THREE.Object3D();
      m.position.set(-0.012, -R.hand * 0.35, 0);
      hands.L.group.add(m);
      return m;
    })(),
    handR: (() => {
      const m = new THREE.Object3D();
      m.position.set(-0.012, -R.hand * 0.35, 0);
      hands.R.group.add(m);
      return m;
    })(),
    card: cardAnchor,
    mic: micAnchor,
    feet: (() => {
      const m = new THREE.Object3D();
      root.add(m);
      return m;
    })(),
    gripL,
    gripR,
  };
  hands.L.set(HAND_SHAPES.relaxed);
  hands.R.set(HAND_SHAPES.relaxed);

  const lidRest = { u: 0.42, d: -0.55 };
  return {
    root,
    rig: R,
    bones,
    anchors,
    face(f: FaceState) {
      eyes.forEach((e) => e.rotation.set(-f.eyePitch, f.eyeYaw, 0));
      lidsU.forEach((l, i) => {
        const wink = H && i === 0 ? f.wink : 0;
        const c = Math.max(f.blink, wink);
        // upper lid: open (rotated back over the eye) → closed (down over the eye)
        const open = lidRest.u + (1 - f.open) * 0.35;
        l.rotation.set(-1.25 + open * 0 - (1 - c) * 0.95 + (1 - f.open) * 0.3, 0, 0);
        l.rotation.x = -Math.PI / 2 + (1 - c) * -0.95 * f.open + c * 0.25;
      });
      lidsD.forEach((l, i) => {
        const wink = H && i === 0 ? f.wink : 0;
        const c = Math.max(f.blink, wink);
        l.rotation.x = Math.PI / 2 + (1 - c) * 0.8 + c * -0.18 - f.smile * 0.12;
      });
      brows.forEach((b, i) => {
        const v = f.brow + (i === 0 ? f.browL : f.browR);
        b.position.y = b.userData.y0 ?? (b.userData.y0 = b.position.y);
        b.position.y = b.userData.y0 + v * 0.009;
        b.rotation.z = (i === 0 ? -1 : 1) * v * 0.15;
      });
      for (const [name, g] of mouths) g.visible = name === f.mouth;
    },
    props(p) {
      cardHold.visible = H && p.card > 0;
      if (cardHold.visible) {
        const text = p.cardText ?? PUPPETS.card.label(p.card);
        if (text !== cardShown) {
          cardShown = text;
          const m = cardFace.material as THREE.MeshPhysicalMaterial;
          const tx = cardTex.get(text);
          if (tx) {
            m.map = tx;
            m.needsUpdate = true;
          } else void cardTexture(text).then((tex) => {
            if (cardShown === text) {
              m.map = tex;
              m.needsUpdate = true;
            }
          });
        }
      }
      micHold.visible = H && p.mic;
    },
    setHand(side, h) {
      hands[side].set(h);
    },
    spheres() {
      const out: Sphere[] = [];
      for (const side of ['L', 'R'] as Side[]) {
        for (const pr of hands[side].probes) {
          const c = pr.o.getWorldPosition(new THREE.Vector3());
          const s = pr.o.getWorldScale(new THREE.Vector3());
          out.push({ c, r: pr.r * Math.abs(s.y), part: `${side}.${pr.part}` });
        }
      }
      return out;
    },
  };
}

/** prepare the card faces a section will show (call in setup so the first frame has them) */
export async function preloadCards(texts: string[]) {
  await Promise.all(texts.map((t) => cardTexture(t)));
}
