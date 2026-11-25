import * as THREE from 'three';
import { boxOf, type Sphere, type Box } from '../kit/contact.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { loadCanvasFonts, CF } from './ic-studio.ts';
import { QZ } from '../songs/quiz/palette.ts';
import { PUPPETS } from '../songs/quiz/copy.ts';
import type { PuppetKind, MouthShape, Side } from './qz-puppets.ts';
import { PIECES, BONES, EYES, SEAM, LENS, MOUTH_SHAPES, SCULPT_KEY, type GeoData, type Kind } from './qz-puppets-sculpt.ts';
import { puppetMaterial, eyeMaterial, corneaMaterial, type RegionLook } from './qz-puppets-mat.ts';
import { solidAttrs } from './qz-puppets-mesh.ts';
import { ANATOMY, NBONES, boneFrames, boneOf, restPose, type HandPose as AyPose } from './ay-hand.ts';
import { BIND_POSE } from './hand-real.ts';

/**
 * THE PUPPETS' PARTS (internal to heroes/qz-puppets.ts, builder B): the rig,
 * the sculpted meshes hung on it, the faces (eyes, lids, brows, replacement
 * mouths), the hands and the props (question card, stick mic). Import Puppet
 * from ./qz-puppets.ts, not this.
 *
 * The sculpts (qz-puppets-sculpt.ts) are meshed ONCE per page in a pool of Web
 * Workers (qz-puppets-worker.ts) and shared by every Puppet of that kind.
 * The hands are No. 02's anatomical hand (heroes/ay-hand.ts), skinned to its
 * own 17-bone skeleton under each wrist: the hostess's in white satin opera
 * gloves, the skeptic's in painted resin. Thumb and four fingers each.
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

/** proportions (the sculpts in qz-puppets-sculpt.ts are built on these joints) */
export const RIG: Record<PuppetKind, RigDef> = {
  hostess: {
    J: { hips: [0, 0.97, 0], spine: [0, 1.07, 0], chest: [0, 1.23, 0], neck: [0, 1.44, -0.012], head: [0, 1.52, -0.004], shoulderL: [0.168, 1.405, -0.016], thighL: [0.082, 0.93, 0] },
    upper: 0.275,
    fore: 0.25,
    hand: 0.165,
    palmThick: 0.016,
    thigh: 0.44,
    shin: 0.43,
    crown: 1.99,
    headC: [0, 1.625, 0.018],
    headR: [0.088, 0.118, 0.1],
  },
  skeptic: {
    J: { hips: [0, 0.87, 0], spine: [0, 0.97, 0], chest: [0, 1.13, 0], neck: [0, 1.335, -0.012], head: [0, 1.41, -0.004], shoulderL: [0.205, 1.29, -0.02], thighL: [0.1, 0.83, 0] },
    upper: 0.26,
    fore: 0.245,
    hand: 0.178,
    palmThick: 0.02,
    thigh: 0.4,
    shin: 0.39,
    crown: 1.665,
    headC: [0, 1.52, 0.02],
    headR: [0.112, 0.135, 0.118],
  },
};

/** colours and finishes per region (the material's 8 slots; see qz-puppets-sculpt.ts) */
export const LOOK: Record<PuppetKind, RegionLook[]> = {
  hostess: [
    { color: 0xf2cdb2, rough: 0.46, coat: 0.45, sheen: 0.35, cavity: 0xa85a40, cavityAmt: 0.2, medium: 'resin' }, // painted resin skin (cavity 0.45 browned the creases round her mouth into a muzzle, review round 2)
    { color: 0xe2ad3c, rough: 0.2, metal: 1, coat: 0.2, cavity: 0x3a2206, cavityAmt: 0.6, medium: 'sequins' }, // the gold sequin gown
    { color: 0xf6f2ea, rough: 0.5, coat: 0.0, sheen: 1.0, cavity: 0x9a948a, cavityAmt: 0.45, medium: 'satin' }, // white satin gloves
    { color: 0xf2e2b4, rough: 0.36, coat: 0.5, sheen: 0.8, cavity: 0x7a6030, cavityAmt: 0.6, medium: 'comb' }, // the platinum (champagne) beehive
    { color: 0xc4182a, rough: 0.2, coat: 0.9, sheen: 0.2, cavity: 0x5a0610, cavityAmt: 0.4, medium: 'gloss' }, // red lips
    { color: 0x0b090b, rough: 0.28, coat: 0.7, cavity: 0x000000, cavityAmt: 0.2, medium: 'gloss' }, // liner, lashes, the velvet bow
    { color: 0x3a0a0e, rough: 0.6, coat: 0.3, cavity: 0x080000, cavityAmt: 0.6, medium: 'gloss' }, // inside the mouth
    { color: 0xf5efe2, rough: 0.25, coat: 0.8, cavity: 0x9a8a70, cavityAmt: 0.3, medium: 'gloss' }, // teeth
  ],
  skeptic: [
    { color: 0xeab89a, rough: 0.48, coat: 0.4, sheen: 0.3, cavity: 0x9a5038, cavityAmt: 0.28, medium: 'resin' }, // ruddy painted resin
    { color: 0x7a5232, rough: 0.88, coat: 0.0, sheen: 0.55, cavity: 0x22140a, cavityAmt: 0.55, medium: 'tweed' }, // brown tweed (a fuzzy sheen)
    { color: 0xf2eee4, rough: 0.6, coat: 0.1, sheen: 0.2, cavity: 0x8a8478, cavityAmt: 0.45, medium: 'poplin' }, // white shirt
    { color: 0x241710, rough: 0.3, coat: 0.85, sheen: 0.5, cavity: 0x050302, cavityAmt: 0.5, medium: 'pomade' }, // oiled hair, horn buttons, brogues
    { color: 0xa0473e, rough: 0.35, coat: 0.5, cavity: 0x4a1810, cavityAmt: 0.4, medium: 'gloss' }, // thin lips
    { color: 0xb3202a, rough: 0.32, coat: 0.3, sheen: 0.9, cavity: 0x400408, cavityAmt: 0.5, medium: 'satinTie' }, // the red bow tie
    { color: 0x3a0c0c, rough: 0.6, coat: 0.3, cavity: 0x080000, cavityAmt: 0.6, medium: 'gloss' },
    { color: 0xeee6d2, rough: 0.28, coat: 0.7, cavity: 0x9a8a70, cavityAmt: 0.3, medium: 'gloss' },
  ],
};
const HAND_REGION: Record<PuppetKind, number> = { hostess: 2, skeptic: 0 };
const IRIS: Record<PuppetKind, number> = { hostess: 0x3f7f9a, skeptic: 0x6a4424 };
/** the lids' own palette: skin, eyeshadow, liner */
const LID_LOOK: Record<PuppetKind, RegionLook[]> = {
  hostess: [LOOK.hostess[0], { color: 0x9fd4cf, rough: 0.4, coat: 0.45, sheen: 0.5, cavity: 0x4a7a78, cavityAmt: 0.35, medium: 'gloss' }, LOOK.hostess[5]],
  skeptic: [LOOK.skeptic[0], LOOK.skeptic[0], LOOK.skeptic[0]],
};
/** lid angles (rad about the eye's X): [open (rest), closed]; + rotates the edge down */
export const LIDS: Record<PuppetKind, { up: [number, number]; down: [number, number] }> = {
  hostess: { up: [-0.42, 0.5], down: [0.44, 0.34] },
  skeptic: { up: [-0.3, 0.52], down: [0.42, 0.34] },
};

// ---------------------------------------------------------------- hands
export interface HandShape {
  /** curls index..pinky 0 straight .. 1 fist */
  curl: [number, number, number, number];
  /** thumb flex 0..1 */
  thumb: number;
  /** finger fan 0..1 */
  spread: number;
  /** thumb across the palm 0..1 (negative lifts it toward the back of the hand: a hand laid flat) */
  thumbIn?: number;
}

export const HAND_SHAPES = {
  relaxed: { curl: [0.22, 0.28, 0.34, 0.4], thumb: 0.2, spread: 0.2, thumbIn: 0.15 },
  card: { curl: [0.42, 0.66, 0.74, 0.8], thumb: 0.35, spread: 0.05, thumbIn: 0.7 },
  mic: { curl: [0.78, 0.82, 0.85, 0.88], thumb: 0.55, spread: 0.0, thumbIn: 0.85 },
  point: { curl: [0.0, 0.92, 0.96, 0.98], thumb: 0.6, spread: 0.0, thumbIn: 0.9 },
  present: { curl: [0.08, 0.1, 0.13, 0.16], thumb: 0.05, spread: 0.35, thumbIn: 0.0 },
  /** a hand laid flat on a surface (the thumb lifted alongside the index, not hanging below the palm) */
  flat: { curl: [0.02, 0.02, 0.03, 0.04], thumb: 0.05, spread: 0.12, thumbIn: -0.6 },
  fist: { curl: [0.95, 0.97, 0.98, 1.0], thumb: 0.8, spread: 0.0, thumbIn: 0.9 },
} satisfies Record<string, HandShape>;

/** our hand shape → the anatomical hand's joint angles */
function ayPose(h: HandShape): AyPose {
  const base = restPose();
  const fan = [0.1, 0.02, -0.06, -0.15];
  base.fingers.forEach((f, i) => {
    const c = h.curl[i];
    f.yaw = fan[i] * (0.4 + h.spread * 1.2) * (1 - c * 0.6);
    f.flex = [0.05 + c * 1.35, 0.08 + c * 1.6, 0.04 + c * 1.05];
  });
  const ti = h.thumbIn ?? 0;
  // (a tucked thumb, sweep 8: from thumbIn 0.3 up it folds in over the fingers, pad toward the palm; it stuck out past the fist)
  const tuck = Math.min(1, Math.max(0, (ti - 0.3) / 0.4));
  const tk = tuck * tuck * (3 - 2 * tuck);
  base.thumb = { flex0: 0.05 + ti * 0.55, swing: ti * 0.45 + tk * (-ti * 0.95), roll: ti * 0.35 + tk * (-0.3 - ti * 0.95), flex: [0.1 + h.thumb * 0.55, 0.1 + h.thumb * 0.75] };
  return base;
}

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
  props(p: { card: number; cardText?: string; cardOut?: number; cardFill?: number; mic: boolean; t: number }): void;
  /** finger shape; wrist = the hand bone's local rotation (keeps the hand's forearm stub along the forearm) */
  setHand(side: Side, h: HandShape, wrist?: THREE.Quaternion): void;
  spheres(): Sphere[];
  /** the held card's oriented box (world), or null when no card is shown */
  cardBox(): Box | null;
}

// ---------------------------------------------------------------- geometry, meshed once per page in workers
interface Job {
  kind: Kind | 'hand';
  piece: string;
  resolve: (d: GeoData) => void;
  reject: (e: unknown) => void;
}
const queue: Job[] = [];
const idle: Worker[] = [];
let alive = 0;
let nextId = 1;
let workersBroken = false;
const pending = new Map<number, Job>();
let reapTimer: ReturnType<typeof setTimeout> | null = null;

function poolSize() {
  const n = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(2, Math.min(8, n - 2));
}

function spawn(): Worker | null {
  if (workersBroken || typeof Worker === 'undefined') return null;
  try {
    const w = new Worker(new URL('./qz-puppets-worker.ts', import.meta.url), { type: 'module' });
    alive++;
    w.onmessage = (e: MessageEvent<{ id: number; data?: GeoData; error?: string }>) => {
      const jb = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (jb) {
        if (e.data.data) jb.resolve(e.data.data);
        else jb.reject(new Error(e.data.error));
      }
      idle.push(w);
      pump();
    };
    w.onerror = (e) => {
      console.warn('[qz-puppets] worker failed, meshing on the main thread', e.message);
      workersBroken = true;
      for (const [id, jb] of pending) {
        pending.delete(id);
        queue.unshift(jb);
      }
      pump();
    };
    return w;
  } catch {
    workersBroken = true;
    return null;
  }
}

async function runLocal(jb: Job) {
  try {
    if (jb.kind === 'hand') {
      const ay = await import('./ay-hand.ts');
      const P = ay.restPose();
      const g = ay.buildHandGeometry(P, ay.handField(P), { cell: Number(jb.piece) });
      const attrs: GeoData['attrs'] = {};
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO']) attrs[k === 'aAO' ? 'ao' : k] = { array: g.getAttribute(k).array as Float32Array, itemSize: g.getAttribute(k).itemSize };
      jb.resolve({ attrs, index: g.getIndex()!.array as Uint32Array, ms: 0 });
    } else {
      const { buildPiece } = await import('./qz-puppets-sculpt.ts');
      jb.resolve(buildPiece(jb.kind, jb.piece));
    }
  } catch (e) {
    jb.reject(e);
  }
}

function pump() {
  while (queue.length) {
    if (workersBroken) {
      void runLocal(queue.shift()!);
      continue;
    }
    let w = idle.pop();
    if (!w && alive < poolSize()) w = spawn() ?? undefined;
    if (!w) {
      if (workersBroken) continue;
      break;
    }
    const jb = queue.shift()!;
    const id = nextId++;
    pending.set(id, jb);
    w.postMessage({ id, kind: jb.kind, piece: jb.piece });
  }
  // let the workers go once everything is meshed
  if (!queue.length && !pending.size) {
    if (reapTimer) clearTimeout(reapTimer);
    reapTimer = setTimeout(() => {
      if (queue.length || pending.size) return;
      for (const w of idle) w.terminate();
      alive -= idle.length;
      idle.length = 0;
    }, 3000);
  }
}

/** rough cost of each piece (the queue runs the longest first, so the pool finishes together) */
const COST: Record<string, number> = { head: 10, body: 9, hair: 7, legs: 3, arms: 3, glasses: 2, hand: 2, skirt: 0, lidU: 1, lidD: 1, brow: 0 };
const cost = (kind: string, piece: string) => (kind === 'hand' ? COST.hand : (COST[piece] ?? 5)) + (kind === 'skeptic' ? 0.5 : 0);
function job(kind: Kind | 'hand', piece: string) {
  return new Promise<GeoData>((resolve, reject) => {
    queue.push({ kind, piece, resolve, reject });
    queue.sort((a, b) => cost(b.kind, b.piece) - cost(a.kind, a.piece));
    queueMicrotask(pump);
  });
}

function toGeometry(d: GeoData) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(d.attrs)) g.setAttribute(name, new THREE.BufferAttribute(a.array, a.itemSize));
  g.setIndex(new THREE.BufferAttribute(d.index, 1));
  g.computeBoundingSphere();
  return g;
}

/** mirror a geometry across x (or z): positions, normals, winding */
function mirrorGeo(g0: THREE.BufferGeometry, axis: 'x' | 'z' = 'x') {
  const g = g0.clone();
  for (const name of ['position', 'normal']) {
    const a = g.getAttribute(name);
    for (let i = 0; i < a.count; i++) {
      if (axis === 'x') a.setX(i, -a.getX(i));
      else a.setZ(i, -a.getZ(i));
    }
  }
  const idx = g.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  g.computeBoundingSphere();
  return g;
}

/**
 * the page-wide cache (on globalThis, keyed by the sculpt module's URL): every section that builds a
 * puppet shares one meshing, even when the dev server hands sections separate copies of this module
 */
interface PageCache {
  geo: Map<string, Promise<Record<string, THREE.BufferGeometry>>>;
  hand?: Promise<THREE.BufferGeometry>;
}
const PAGE: PageCache = ((globalThis as unknown as { __qzPuppets?: PageCache }).__qzPuppets ??= { geo: new Map() });
const geoCache = PAGE.geo;
/** every sculpted piece of a puppet (meshed once per page; shared) */
export function puppetGeometry(kind: Kind) {
  const key = `${kind}|${SCULPT_KEY}`;
  let p = geoCache.get(key);
  if (!p) {
    p = (async () => {
      const t0 = performance.now();
      const names = PIECES[kind];
      const datas = await Promise.all(names.map((n) => job(kind, n)));
      const out: Record<string, THREE.BufferGeometry> = {};
      names.forEach((n, i) => (out[n] = toGeometry(datas[i])));
      const nv = Object.values(out).reduce((a, g) => a + g.getAttribute('position').count, 0);
      const work = datas.reduce((a, d) => a + d.ms, 0);
      const slow = names.map((n, i) => [n, datas[i].ms] as const).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, ms]) => `${n} ${ms.toFixed(0)}`).join(', ');
      console.warn(`[qz-puppets] ${kind}: ${names.length} pieces, ${nv} vertices, ${(performance.now() - t0).toFixed(0)} ms wall, ${work.toFixed(0)} ms work (${slow}), pool ${poolSize()} key ${SCULPT_KEY.split("/").pop()}`);
      return out;
    })();
    geoCache.set(key, p);
  }
  return p;
}
/** the anatomical hand (a right hand, ay-hand's frame), meshed once per page */
const HAND_CELL = 0.0011;
export function handGeometry() {
  if (!PAGE.hand) PAGE.hand = job('hand', String(HAND_CELL)).then(toGeometry);
  return PAGE.hand;
}

// ---------------------------------------------------------------- rig
type BoneName = keyof PuppetParts['bones'];

function makeBones(R: RigDef) {
  const J = R.J;
  const bones = Object.fromEntries(BONES.map((n) => [n, new THREE.Bone()])) as Record<BoneName, THREE.Bone>;
  for (const n of BONES) bones[n].name = n;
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
/** hang an object on a bone, positioned in figure space (rest pose) */
function hang<T extends THREE.Object3D>(b: THREE.Object3D, m: T, fig: V3 = [0, 0, 0]): T {
  m.position.copy(new THREE.Vector3(...fig).sub(restPos(b)));
  b.add(m);
  return m;
}
function marker(b: THREE.Object3D, fig: V3) {
  return hang(b, new THREE.Object3D(), fig);
}

// ---------------------------------------------------------------- the anatomical hand on a wrist
/** the hand's forearm stub keeps the wrist's twist about the forearm (sweep 7; false: the stub undoes it too) */
const STUB_TWIST = true;
interface HandRig {
  root: THREE.Group;
  bones: THREE.Bone[];
  mirror: boolean;
  set(h: HandShape, wrist?: THREE.Quaternion): void;
  /** world point given in a bone's local frame (ay-hand units) */
  pt(b: number, x: number, y: number, z: number, out?: THREE.Vector3): THREE.Vector3;
  spheres(side: Side): Sphere[];
}
const S_Z = new THREE.Matrix4().makeScale(1, 1, -1);

function buildHandRig(geo: THREE.BufferGeometry, mat: THREE.Material, side: Side, scale: number): HandRig {
  const mirror = side === 'L';
  const root = new THREE.Group();
  // ay-hand's frame (fingers +X, back +Y, thumb −Z: a right hand) → ours (fingers −Y; back +X on the left
  // hand, −X on the right; thumb +Z). The left hand is the right one mirrored in z.
  const M = new THREE.Matrix4();
  if (mirror) M.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1));
  else M.makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1));
  root.quaternion.setFromRotationMatrix(M);
  root.scale.setScalar(scale);
  const g = mirror ? mirrorGeo(geo, 'z') : geo;
  const bones = Array.from({ length: NBONES }, () => {
    const b = new THREE.Bone();
    b.matrixAutoUpdate = false;
    root.add(b);
    return b;
  });
  const fix = (m: THREE.Matrix4) => (mirror ? S_Z.clone().multiply(m).multiply(S_Z) : m.clone());
  const bind = boneFrames(BIND_POSE());
  bones.forEach((b, i) => b.matrix.copy(fix(bind[i])));
  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  const tmp = new THREE.Vector3();
  const rig: HandRig = {
    root,
    bones,
    mirror,
    set(h: HandShape, wrist?: THREE.Quaternion) {
      const F = boneFrames(ayPose(h));
      bones.forEach((b, i) => {
        b.matrix.copy(fix(F[i]));
        b.matrixWorldNeedsUpdate = true;
      });
      // the forearm stub (bone 0) stays along the puppet's forearm whatever the wrist does:
      // R = M⁻¹ · wrist⁻¹ · M in the hand root's frame (M = the root's fixed orientation)
      // (sweep 7) only the wrist's SWING is undone: its twist about the forearm (Y) rides with the stub. The elbow is
      // a hinge, so a held-up card puts the whole pronation in the wrist; undoing it too left the stub and the palm a
      // big twist apart, and their blended skin slid off the forearm's axis as a second thin tube beside it (v3 B1).
      // The stub is round enough inside the glove's cuff that its twist never shows.
      if (wrist) {
        const M = root.quaternion;
        const tw = STUB_TWIST ? new THREE.Quaternion(0, wrist.y, 0, wrist.w) : new THREE.Quaternion();
        if (tw.lengthSq() < 1e-10) tw.identity();
        else tw.normalize();
        const R = M.clone().invert().multiply(wrist.clone().invert()).multiply(tw).multiply(M);
        bones[0].matrix.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(R));
      }
    },
    pt(b, x, y, z, out = new THREE.Vector3()) {
      return out.set(x, y, mirror ? -z : z).applyMatrix4(bones[b].matrixWorld);
    },
    spheres(sd: Side) {
      const out: Sphere[] = [];
      const ws = root.getWorldScale(tmp).x;
      for (let d = 0; d < 5; d++) {
        const D = ANATOMY.digits[d];
        for (let k = 0; k < 3; k++) {
          const b = boneOf(d, k);
          for (const u of [0.3, 0.75]) out.push({ c: rig.pt(b, D.len[k] * u, 0, 0), r: D.r[k] * 0.85 * ws, part: `${sd}.${['index', 'middle', 'ring', 'pinky', 'thumb'][d]}.${k}` });
        }
      }
      for (const [x, z] of [
        [0.04, -0.01],
        [0.065, 0.01],
      ])
        out.push({ c: rig.pt(1, x, 0, z), r: 0.016 * ws, part: `${sd}.palm` });
      return out;
    },
  };
  return rig;
}

// ---------------------------------------------------------------- the question card
const cardTex = new Map<string, THREE.Texture>();
export const CARD = { w: 0.2, h: 0.27, t: 0.003 };
/** the card's shadow side (pose.cardFill, 0..1; default 0 = none): card stock passes and bounces light, so a face
 *  turned from every lamp still reads as the cream card, not as a black slab. `tint` is the bounce's colour (the gold
 *  curtain and floor), multiplied by the card's own print at the pose's level. */
export const CARD_FILL = { tint: '#FFDCA8' };

/** the question card's face for `text` ('QUESTION' over the big number, or 'HEAD\nBIG'), cached per page */
export async function cardTexture(text: string) {
  const got = cardTex.get(text);
  if (got) return got;
  await loadCanvasFonts();
  const W = 512;
  const H = Math.round((W * CARD.h) / CARD.w);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  // cream card stock with a little tooth, a gold double rule
  c.fillStyle = QZ.cream;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) {
    const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    const y = Math.abs((Math.sin(i * 78.233) * 12345.678) % 1);
    c.fillStyle = `rgba(120,90,40,${0.03 + (0.03 * ((i * 7) % 5)) / 5})`;
    c.fillRect(x * W, y * H, 1.5, 1.5);
  }
  c.strokeStyle = QZ.gold;
  c.lineWidth = 10;
  c.strokeRect(22, 22, W - 44, H - 44);
  c.lineWidth = 3;
  c.strokeRect(40, 40, W - 80, H - 80);
  const [head, big] = text.includes('\n') ? text.split('\n') : [PUPPETS.card.head, text];
  c.fillStyle = '#5a3c10';
  drawFitted(c, fitText(c, head, { x: 60, y: 70, w: W - 120, h: 90 }, { id: 'quiz/puppets/card-head', family: CF.display7, weight: 700, maxSize: 72, upper: true, tracking: 0.08 }));
  // the big number, letterpressed in red over a hair of misregistered gold
  const rb = fitText(c, big, { x: 60, y: 170, w: W - 120, h: H - 290 }, { id: 'quiz/puppets/card-number', family: CF.display, weight: 900, maxSize: 420, minSize: 60, upper: true });
  c.save();
  c.translate(2.5, 1.5);
  c.fillStyle = 'rgba(232,179,58,0.55)';
  drawFitted(c, rb);
  c.restore();
  c.fillStyle = '#B0212B';
  drawFitted(c, rb);
  c.fillStyle = '#5a3c10';
  drawFitted(c, fitText(c, PUPPETS.card.show, { x: 60, y: H - 120, w: W - 120, h: 60 }, { id: 'quiz/puppets/card-show', family: CF.display7, weight: 700, maxSize: 40, upper: true, tracking: 0.12 }));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cardTex.set(text, tex);
  return tex;
}

/** prepare the card faces a section will show (call in setup so the first frame has them) */
export async function preloadCards(texts: string[]) {
  await Promise.all(texts.map((t) => cardTexture(t)));
}

// ---------------------------------------------------------------- build
const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);
function physical(env: THREE.Texture | undefined, o: THREE.MeshPhysicalMaterialParameters & { envI?: number }) {
  const { envI, ...rest } = o;
  const m = new THREE.MeshPhysicalMaterial(rest);
  if (env) {
    m.envMap = env;
    m.envMapIntensity = envI ?? 0.35;
  }
  return m;
}

export async function buildPuppetParts(kind: PuppetKind, o: { env?: THREE.Texture }): Promise<PuppetParts> {
  const R = RIG[kind];
  const env = o.env;
  const H = kind === 'hostess';
  const [geo, handGeo] = await Promise.all([puppetGeometry(kind), handGeometry(), H ? preloadCards([1, 2, 3, 4, 5].map((n) => PUPPETS.card.label(n)).concat([PUPPETS.card.bonus])) : Promise.resolve()]);
  const root = new THREE.Group();
  const bones = makeBones(R);
  root.add(bones.hips);
  root.updateMatrixWorld(true);
  const B = bones;
  const E = EYES[kind];
  const mat = puppetMaterial({
    regions: LOOK[kind],
    env,
    envI: 0.3,
    hiveAxis: [0, -0.036],
    hairFlow: H ? 'up' : 'back',
    rouge: H ? { at: [[0.046, 1.598, 0.07], [-0.046, 1.598, 0.07]], r: 0.017, color: 0xff6e70, amt: 0.6 } : { at: [[0, 1.48, 0.13], [0.055, 1.5, 0.08], [-0.055, 1.5, 0.08]], r: 0.022, color: 0xff6a5a, amt: 0.28 },
    seam: { y: SEAM[kind].y, z: SEAM[kind].z, amt: 0.32 },
    // the hostess's cat-eye liner: painted wings flicked up and out past the outer corners
    paint: H
      ? [1, -1].map((s) => ({ a: [s * (E.c[0] + E.r * 0.78), E.c[1] + 0.0018, E.c[2] + 0.0118] as V3, b: [s * (E.c[0] + E.r * 1.72), E.c[1] + 0.0108, E.c[2] + 0.0005] as V3, wa: 0.0021, wb: 0.0003, color: 0x0b090b }))
      : [],
  });
  const lidMat = puppetMaterial({ regions: LID_LOOK[kind], env, envI: 0.3 });

  // ---- the body (skinned to the 15 bones)
  const body = new THREE.SkinnedMesh(geo.body, mat);
  body.frustumCulled = false;
  root.add(body);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]));
  body.bind(skeleton, body.matrixWorld);
  for (const part of [geo.legs, geo.arms]) {
    if (!part) continue;
    const m = new THREE.SkinnedMesh(part, mat);
    m.frustumCulled = false;
    root.add(m);
    root.updateMatrixWorld(true);
    m.bind(skeleton, m.matrixWorld);
  }
  // ---- the skirt (hostess): rigid on the hips
  if (H && geo.skirt) {
    if (!geo.skirt.getAttribute('regA')) solidAttrs(geo.skirt, 1);
    hang(B.hips, new THREE.Mesh(geo.skirt, mat)).frustumCulled = false;
  }
  // ---- the head, the hair, the replacement mouths (rigid on the head bone)
  const headM = hang(B.head, new THREE.Mesh(geo.head, mat));
  const hairM = hang(B.head, new THREE.Mesh(geo.hair, mat));
  headM.frustumCulled = hairM.frustumCulled = false;
  const mouths = new Map<MouthShape, THREE.Mesh>();
  for (const m of MOUTH_SHAPES) {
    const mesh = hang(B.head, new THREE.Mesh(geo[`mouth:${m}`], mat));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mouths.set(m as MouthShape, mesh);
  }
  // ---- the eyes: glossy balls under a clear cornea; the lids hinge about each eye's centre
  const eyeM = eyeMaterial(IRIS[kind], env);
  const corM = corneaMaterial(env);
  const ballG = new THREE.SphereGeometry(E.r, 48, 32);
  const corG = new THREE.SphereGeometry(E.r * 0.62, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
  corG.rotateX(Math.PI / 2);
  corG.translate(0, 0, E.r * 0.42);
  const lidUG = { L: geo.lidU, R: mirrorGeo(geo.lidU) };
    const browG = { L: geo.brow, R: mirrorGeo(geo.brow) };
  const eyes: THREE.Object3D[] = [];
  const lidsU: THREE.Object3D[] = [];
  const lidsD: THREE.Object3D[] = [];
  const brows: THREE.Object3D[] = [];
  for (const sd of ['L', 'R'] as Side[]) {
    const s = sd === 'L' ? 1 : -1;
    const c: V3 = [s * E.c[0], E.c[1], E.c[2]];
    const eye = marker(B.head, c);
    eye.add(new THREE.Mesh(ballG, eyeM));
    const cor = new THREE.Mesh(corG, corM);
    cor.renderOrder = 2;
    eye.add(cor);
    eyes.push(eye);
    const lu = marker(B.head, c);
    lu.add(new THREE.Mesh(lidUG[sd], lidMat));
    const ld = marker(B.head, c);
    lidsU.push(lu);
    lidsD.push(ld);
    const br = marker(B.head, [s * E.brow[0], E.brow[1], E.brow[2]]);
    const bm = new THREE.Mesh(browG[sd], mat);
    bm.rotation.y = s * 0.28;
    br.add(bm);
    br.userData.y0 = br.position.y;
    brows.push(br);
  }
  // ---- the skeptic's glasses: thick black horn rims, real lenses that catch the light
  if (!H && geo.glasses) {
    const horn = physical(env, { color: 0x0e0a08, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.3, envI: 0.7 });
    hang(B.head, new THREE.Mesh(geo.glasses, horn)).frustumCulled = false;
    const lensM = physical(env, { color: 0x000000, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.01, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, envI: 1.1 });
    const shape = new THREE.Shape();
    const w = LENS.w / 2 + 0.0015;
    const h = LENS.h / 2 + 0.0015;
    const r = LENS.r;
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);
    const lg = new THREE.ShapeGeometry(shape, 12);
    // a gentle bulge so the reflection rolls across the lens
    const pa = lg.getAttribute('position');
    for (let i = 0; i < pa.count; i++) pa.setZ(i, 0.0035 * (1 - (pa.getX(i) / w) ** 2 - (pa.getY(i) / h) ** 2 * 0.6));
    lg.computeVertexNormals();
    for (const s of [1, -1]) hang(B.head, new THREE.Mesh(lg, lensM), [s * LENS.c[0], LENS.c[1], LENS.c[2] - 0.002]).renderOrder = 3;
  }
  // ---- the hostess's earrings: gold clips with a pearl drop
  if (H) {
    const gold = physical(env, { color: lin(QZ.gold), metalness: 1, roughness: 0.2, envI: 1.0 });
    const pearl = physical(env, { color: 0xf3ece0, roughness: 0.18, clearcoat: 1, sheen: 1, sheenColor: 0xffe8f0, iridescence: 0.4, envI: 0.8 });
    for (const s of [1, -1]) {
      const clip = hang(B.head, new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0028, 12, 28), gold), [s * 0.0865, 1.5915, -0.003]);
      clip.rotation.y = s * (Math.PI / 2 - 0.3);
      hang(B.head, new THREE.Mesh(new THREE.SphereGeometry(0.0042, 20, 14), gold), [s * 0.0868, 1.5915, -0.003]);
      hang(B.head, new THREE.Mesh(new THREE.SphereGeometry(0.0065, 24, 16), pearl), [s * 0.087, 1.574, -0.004]).scale.set(1, 1.25, 1);
    }
  }
  // ---- hands
  const handScale = R.hand / 0.19;
  const hg = handGeo.clone();
  solidAttrs(hg, HAND_REGION[kind]);
  hg.setAttribute('ao', handGeo.getAttribute('ao'));
  const hands = { L: buildHandRig(hg, mat, 'L', handScale), R: buildHandRig(hg, mat, 'R', handScale) };
  B.handL.add(hands.L.root);
  B.handR.add(hands.R.root);

  // ---- props: the question card and the stick mic (their frames come from the fingers every frame)
  const cardMat = physical(env, { color: lin(QZ.cream), roughness: 0.7, envI: 0.12 });
  const faceMat = physical(env, { color: 0xffffff, roughness: 0.62, sheen: 0.2, envI: 0.12 });
  const backMat = physical(env, { color: lin(QZ.turquoise), roughness: 0.6, envI: 0.12 });
  faceMat.emissive = lin(CARD_FILL.tint);
  backMat.emissive = lin(QZ.turquoise).multiply(lin(CARD_FILL.tint));
  cardMat.emissive = lin(QZ.cream).multiply(lin(CARD_FILL.tint));
  faceMat.emissiveIntensity = backMat.emissiveIntensity = cardMat.emissiveIntensity = 0;
  // the card in the frame of its held edge: +Y its face normal, +Z up the card from the held edge
  const card = new THREE.Group();
  const cardBody = new THREE.Mesh(new THREE.BoxGeometry(CARD.w, CARD.t, CARD.h), [cardMat, cardMat, faceMat, backMat, cardMat, cardMat]);
  cardBody.position.set(0, 0, CARD.h / 2 - 0.012);
  cardBody.rotation.y = Math.PI; // the printed face reads upright with its top at the far end from her grip
  card.add(cardBody);
  const cardAnchor = new THREE.Object3D();
  cardAnchor.position.set(0, CARD.t, CARD.h / 2 - 0.012);
  card.add(cardAnchor);
  root.add(card);
  let cardShown = '';
  const chrome = physical(env, { color: 0xdedede, metalness: 1, roughness: 0.14, envI: 1.0 });
  const grille = physical(env, { color: 0x8c8c8c, metalness: 1, roughness: 0.42, envI: 0.8 });
  const blackM = physical(env, { color: 0x101010, roughness: 0.4, clearcoat: 0.6, envI: 0.3 });
  // the mic in the frame of the fist: +Y up the handle toward the grille
  const mic = new THREE.Group();
  {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0082, 0.19, 28), chrome);
    handle.position.y = 0.015;
    mic.add(handle);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0124, 0.0121, 0.018, 28), blackM);
    band.position.y = 0.118;
    mic.add(band);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0225, 32, 24), grille);
    ball.position.y = 0.145;
    mic.add(ball);
  }
  const micAnchor = new THREE.Object3D();
  micAnchor.position.y = 0.145;
  mic.add(micAnchor);
  root.add(mic);
  const gripL = new THREE.Object3D();
  const gripR = new THREE.Object3D();
  root.add(gripL, gripR);

  // ---- anchors
  const anchors: PuppetParts['anchors'] = {
    head: marker(B.head, R.headC),
    eyes: marker(B.head, [0, E.c[1], E.c[2] + E.r]),
    mouth: marker(B.head, H ? [0, 1.5585, 0.096] : [0, 1.4425, 0.1035]),
    chest: marker(B.chest, [0, R.J.chest[1] + 0.05, 0.12]),
    top: marker(B.head, [0, R.crown, 0]),
    handL: new THREE.Object3D(),
    handR: new THREE.Object3D(),
    card: cardAnchor,
    mic: micAnchor,
    feet: new THREE.Object3D(),
    gripL,
    gripR,
  };
  root.add(anchors.handL, anchors.handR, anchors.feet);
  hands.L.set(HAND_SHAPES.relaxed);
  hands.R.set(HAND_SHAPES.relaxed);

  const inv = new THREE.Matrix4();
  const tA = new THREE.Vector3();
  const tB = new THREE.Vector3();
  const tC = new THREE.Vector3();
  /** set a root child's local transform from a world frame (basis x, y, z and origin) */
  const setWorld = (ob: THREE.Object3D, origin: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) => {
    inv.copy(root.matrixWorld).invert();
    const s = root.getWorldScale(new THREE.Vector3()).x;
    const W = new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(s, s, s)).setPosition(origin);
    inv.multiply(W).decompose(ob.position, ob.quaternion, ob.scale);
  };
  const LD = LIDS[kind];
  return {
    root,
    rig: R,
    bones,
    anchors,
    face(f: FaceState) {
      eyes.forEach((e) => e.rotation.set(-f.eyePitch, f.eyeYaw, 0, 'YXZ'));
      lidsU.forEach((l, i) => {
        const c = Math.max(f.blink, H && i === 0 ? f.wink : 0);
        const open = LD.up[0] + (LD.up[1] - LD.up[0]) * (1 - f.open) * 0.7;
        // the upper lid follows the eye's look up and down a little
        l.rotation.x = open + (LD.up[1] - open) * c - f.eyePitch * 0.4;
      });
      lidsD.forEach((l, i) => {
        const c = Math.max(f.blink, H && i === 0 ? f.wink : 0);
        const open = LD.down[0] - f.smile * 0.1;
        l.rotation.x = open + (LD.down[1] - open) * c - f.eyePitch * 0.15;
      });
      brows.forEach((b, i) => {
        const v = f.brow + (i === 0 ? f.browL : f.browR) - (H && i === 0 ? f.wink * 0.5 : 0);
        b.position.y = b.userData.y0 + v * 0.0065;
        b.rotation.z = (i === 0 ? 1 : -1) * v * 0.12;
      });
      for (const [name, g] of mouths) g.visible = name === f.mouth;
    },
    props(p) {
      root.updateMatrixWorld(true);
      // ---- the card: pinched between the left thumb's pad and the side of the index finger
      const hl = hands.L;
      const thumb = hl.pt(boneOf(4, 2), ANATOMY.digits[4].len[2] * 0.62, -0.003, 0, tA);
      const index = hl.pt(boneOf(0, 1), ANATOMY.digits[0].len[1] * 0.55, -0.002, -ANATOMY.digits[0].r[1] * 0.9, tB);
      const palmC = hl.pt(1, 0.05, 0, 0, tC);
      const P = thumb.clone().add(index).multiplyScalar(0.5);
      const ny = thumb.clone().sub(index).normalize();
      const out = P.clone().sub(palmC);
      out.addScaledVector(ny, -out.dot(ny)).normalize();
      const nx = new THREE.Vector3().crossVectors(ny, out).normalize();
      setWorld(gripL, P, nx, ny, out);
      card.visible = H && p.card > 0;
      if (card.visible) {
        card.position.copy(gripL.position);
        card.quaternion.copy(gripL.quaternion);
        card.scale.copy(gripL.scale);
        // which way the printed face (+Y) points: toward her head ('her', 0) or away from it (1), turning
        // about the card's long axis (+Z) between
        const headW = anchors.head.getWorldPosition(new THREE.Vector3());
        const nW = ny.clone();
        const towardHer = nW.dot(headW.sub(P)) > 0;
        const turn = (towardHer ? 0 : Math.PI) + Math.PI * (p.cardOut ?? 0);
        card.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), turn));
        // while it turns the card slides out of the pinch a little (so it never sweeps through the curled fingers)
        card.translateZ(0.045 * Math.sin(Math.PI * Math.min(1, Math.max(0, p.cardOut ?? 0))));
        const text = p.cardText ?? PUPPETS.card.label(p.card);
        if (text !== cardShown) {
          const tx = cardTex.get(text);
          if (tx) {
            cardShown = text;
            faceMat.map = tx;
            faceMat.emissiveMap = tx;
            faceMat.needsUpdate = true;
          } else void cardTexture(text);
        }
        // the shadow side's bounce (CARD_FILL): the card's own print and colours, dim and warm
        const fill = Math.max(0, p.cardFill ?? 0);
        faceMat.emissiveIntensity = fill;
        backMat.emissiveIntensity = fill;
        cardMat.emissiveIntensity = fill;
      }
      // ---- the mic: through the right fist, the grille out of the thumb side
      const hr = hands.R;
      const mcpI = hr.pt(boneOf(0, 0), 0, 0, 0, tA);
      const mcpP = hr.pt(boneOf(3, 0), 0, 0, 0, tB);
      const c = new THREE.Vector3();
      for (let d = 0; d < 4; d++) {
        c.add(hr.pt(boneOf(d, 0), 0, 0, 0));
        c.add(hr.pt(boneOf(d, 1), 0, 0, 0));
      }
      c.multiplyScalar(1 / 8);
      const ax = mcpI.clone().sub(mcpP).normalize();
      const back = hr.pt(1, 0.05, 0.01, 0, tC).sub(hr.pt(1, 0.05, 0, 0)).normalize();
      back.addScaledVector(ax, -back.dot(ax)).normalize();
      const sideV = new THREE.Vector3().crossVectors(ax, back).normalize();
      setWorld(gripR, c, sideV, ax, back);
      mic.visible = H && p.mic;
      if (mic.visible) {
        mic.position.copy(gripR.position);
        mic.quaternion.copy(gripR.quaternion);
        mic.scale.copy(gripR.scale);
        mic.translateY(-0.05);
      }
      // palm anchors
      anchors.handL.position.copy(root.worldToLocal(hands.L.pt(1, 0.055, -0.012, 0)));
      anchors.handR.position.copy(root.worldToLocal(hands.R.pt(1, 0.055, -0.012, 0)));
    },
    setHand(side, h, wrist) {
      hands[side].set(h, wrist);
    },
    spheres() {
      root.updateMatrixWorld(true);
      return [...hands.L.spheres('L'), ...hands.R.spheres('R')];
    },
    cardBox() {
      if (!card.visible) return null;
      root.updateMatrixWorld(true);
      return boxOf(cardBody, { x: CARD.w, y: CARD.t, z: CARD.h }, 'card');
    },
  };
}
