import * as THREE from 'three';
import { loadModel, eachMaterial, type ModelInstance } from '../kit/models.ts';
import { SKY } from './cn-world.ts';

/**
 * THE TWO BIRD-ALIENS (No. 06 "Correct Nest", builder A). "They looked a bit
 * like birds, thought a bit like humans." A real rigged songbird model
 * (`bird` in assets/models.json: the sparrow; `dove` for variety in flocks),
 * driven by its own clips plus bone posing for the poses it has no clip for
 * (lying back in the grass, sitting, nuzzling, pointing with a wing). Plumage
 * gets a subtle alien sheen: HIS is warmer (gold), HERS cooler (teal-violet),
 * so you can always tell them apart. Never humans, never robots.
 *
 * Units: metres. A bird is BIRD.length (0.34 m) from bill tip to tail tip by
 * default: a big, crow-sized songbird next to 5.5 cm river stones.
 * Facing: yaw 0 = the beak points toward +z; yaw = π/2 → toward +x.
 * `pos` is the ground point under the bird (between its feet; for 'lie', the
 * point its back rests on).
 *
 * ---------------------------------------------------------------- API
 *   const him = new Bird('him', { env: cin.envMap })     // 'him' | 'her' | 'elder' | 'flock'
 *   await him.ready; group.add(him.group)
 *   him.pose({                       // every sub-frame (pure function of time)
 *     t,                             // seconds (breathing, idle clip, flap)
 *     pos, yaw?, pitch?, roll?,      // placement; pitch/roll tilt the whole body (radians)
 *     action?,                       // 'idle' (default: standing, small head turns from the Look clip)
 *                                    // 'peck' (the Bite clip; u = 0..1 through one peck)
 *                                    // 'carry' (standing, head low, beak just open: a stone in it)
 *                                    // 'shake' (a feather shake; u 0..1)
 *                                    // 'sit' (settled low on its belly, legs tucked: brooding on a nest)
 *                                    // 'lie' (lying in the grass as a bird lies: settled on its belly, chest up,
 *                                    //        head tipped back to the stars; NOT on its back, which reads as dead;
 *                                    //        `wing` 0..1 + `side` reaches one wing toward the other)
 *                                    // 'nuzzle' (sitting, head tipped against the other's: pass `look` = the
 *                                    //        other's headWorld())
 *                                    // 'point' (standing tall, one wing raised to point along `aim`)
 *                                    // 'liftoff' (u 0..1: crouch, jump, first wingbeats; move pos up yourself)
 *                                    // 'fly' (flapping, the Fly clip at `flap` beats/s)
 *                                    // 'glide' (wings held out)
 *                                    // 'land' (u 0..1: wings flare and brake, feet down, fold)
 *     u?,                            // 0..1 progress through one-shot actions
 *     flap?,                         // wingbeat rate multiplier for 'fly' (1)
 *     look?,                         // world point the head turns toward (within a natural range)
 *     head?: { yaw?, pitch?, tilt? },// extra head turn after `look` (radians)
 *     aim?, side?, wing?,            // 'point': world direction to point along, 'L' | 'R' (R), 0..1 raise
 *     breathe?,                      // breathing amplitude (1)
 *     scale?,                        // size multiplier (1 = BIRD.length)
 *     clipT?,                        // override the clip time (s)
 *   })
 *   him.beakWorld()                  // bill tip (world): where a held stone sits (Nest.update({ held }))
 *   him.headWorld() / him.eyeWorld() // for framing, focus and HUD
 *   him.chestWorld()                 // body centre
 *   Bird.TEMPORARY                   // true while a stand-in model is used (false: the real sparrow)
 *
 *   const flock = new Flock(n, { env, model?: 'bird' | 'dove' | 'mix' })   // cheap clones, varied tints
 *   await flock.ready; group.add(flock.group)
 *   flock.update(t, (i) => BirdPose)  // pose member i
 *   flock.birds[i]                    // each member is a Bird
 */

export const BIRD = {
  /** bill tip to tail tip (m) */
  length: 0.34,
  /** the model ids used (credit them on the end card) */
  models: ['bird', 'dove'] as const,
};

const DBG_ALBEDO = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnbirddbg') === '1';
/** plumage correction over the feather texture: pale → buff, red patches → chestnut (0..1), overall gain */
const PLUMAGE = { buff: 1.0, buffRGB: [0.066, 0.047, 0.03], streakRGB: [0.03, 0.019, 0.012], chestnut: 1.0, gain: 1.0 };
/** the bill: where it starts along head → tip (0..1), its radius (× length), its horn colour (linear) */
const BEAK = { start: 0.42, radius: 0.32, horn: [0.075, 0.062, 0.05] };
/** the highest a bird's gaze goes (rad above horizontal) */
const LOOK_MAX_EL = 0.7;
/** the jaw at rest: an extra close (rad, about the bird's side axis) so the beak never hangs open */
export const JAW = { close: -0.3 };
/** a grounded bird's tail scale (the model's tail is fanned; a resting sparrow's is closed) */
const TAIL_REST = 0.68;
/** Loop subdivision levels for the sparrow's body (rounder silhouette in close-ups) */
const SUBDIV = 1;
/** the eye: its spot in the feather texture (uv), how far it sits out of the head and its radius (mesh units) */
const EYE = { uv: [0.711, 0.318], out: -0.12, r: 0.36, catch: 0.2 };
const CATCH_GEO = new THREE.SphereGeometry(1, 10, 8);
const CATCH_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.7) });
/** the 'lie' pose: chest raised (rad), sunk into the grass / shifted back (× length), legs folded, head tipped back */
export const LIE = { recline: 0.16, lift: 0.15, back: 0.0, leg: 0.9, knee: 1.2, chin: 0.35 };
/** how a wing folds against the body (tuned by eye against the sparrow) */
export const FOLD = { back: 0.95, down: 0.65, out: -0.05, roll: 0.9, len: 0.28, elbow: 0.0 };

export type BirdWho = 'him' | 'her' | 'elder' | 'flock';
export type BirdAction = 'idle' | 'peck' | 'carry' | 'shake' | 'sit' | 'lie' | 'nuzzle' | 'point' | 'liftoff' | 'fly' | 'glide' | 'land';

export interface BirdPose {
  t: number;
  pos: THREE.Vector3Like;
  yaw?: number;
  pitch?: number;
  roll?: number;
  action?: BirdAction;
  u?: number;
  flap?: number;
  look?: THREE.Vector3Like | null;
  head?: { yaw?: number; pitch?: number; tilt?: number };
  aim?: THREE.Vector3Like;
  side?: 'L' | 'R';
  wing?: number;
  breathe?: number;
  scale?: number;
  clipT?: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** plumage looks: base tint (multiplies the feather texture), sheen colour, iridescence */
const LOOK: Record<BirdWho, { tint: string; sheen: string; sheenK: number; irid: number; desat: number }> = {
  him: { tint: '#FFF4E8', sheen: '#FFB45A', sheenK: 0.025, irid: 0.12, desat: 0 },
  her: { tint: '#F4F4F2', sheen: '#7FC8E0', sheenK: 0.025, irid: 0.16, desat: 0.08 },
  elder: { tint: '#E0DCD6', sheen: '#C9D6EE', sheenK: 0.02, irid: 0.06, desat: 0.55 },
  flock: { tint: '#F0EDE8', sheen: '#B8C8E8', sheenK: 0.02, irid: 0.1, desat: 0.1 },
};

/** the sparrow's rig: bone names, clips (names end with these), facing */
const RIG = {
  bird: {
    head: 'head_03',
    beak: 'beak_end_05',
    jaw: 'beak_04',
    hips: 'hips_02',
    tail: 'tail2_end_end_035',
    tailBase: 'tail1_014',
    wingL: ['l_shoulder_017', 'l_wing1_018', 'l_wing2_019'],
    wingR: ['r_shoulder_020', 'r_wing1_021', 'r_wing2_022'],
    tipL: 'l_wing2_end_00',
    tipR: 'r_wing2_end_023',
    legs: ['l_hip_06', 'r_hip_024'],
    knees: ['l_knee_07', 'l_knee1_025'],
    toes: ['l_ball_09', 'l_ball1_027'],
    clip: { fly: 'AA_Sparrow_Fly', peck: 'Sparrow_Bite', jump: 'Sparrow_Jump', look: 'Sparrow_Look', shake: 'Sparrow_Shake' },
  },
  dove: {
    head: 'Head_M_043',
    beak: 'JawEnd_M_045',
    jaw: 'Jaw_M_044',
    hips: 'Root_M_02',
    tail: 'Tail5_M_030',
    tailBase: 'Tail1_M_023',
    wingL: ['bd_Shoulder_L_048', 'Elbow_L_049', 'Wrist_L_050'],
    wingR: ['bd_Shoulder_R_037', 'Elbow_R_038', 'Wrist_R_039'],
    tipL: 'IndexFinger2_L_052',
    tipR: 'IndexFinger2_R_041',
    legs: ['Hip_L_00', 'Hip_R_03'],
    knees: ['Knee_L_053', 'Knee_R_04'],
    toes: ['Toes_L_058', 'Toes_R_09'],
    clip: { fly: 'Take 001', peck: 'Take 001', jump: 'Take 001', look: 'Take 001', shake: 'Take 001' },
  },
} as const;
type RigId = keyof typeof RIG;

function boneLike(inst: ModelInstance, frag: string) {
  const f = frag.replace(/[\s.:]/g, '_');
  const exact = inst.bone(frag);
  if (exact) return exact;
  for (const [name, b] of inst.bones()) if (name.replace(/[\s.:]/g, '_').includes(f)) return b;
  return undefined;
}

/** average normals across UV seams (the sparrow is low-poly: no hard creases) */
function smoothSeams(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  if (!n) return;
  const key = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const acc = new Map<string, THREE.Vector3>();
  for (let i = 0; i < p.count; i++) {
    const k = key(i);
    const v = acc.get(k) ?? V(0, 0, 0);
    v.add(V(n.getX(i), n.getY(i), n.getZ(i)));
    acc.set(k, v);
  }
  for (let i = 0; i < p.count; i++) {
    const v = acc.get(key(i))!.clone().normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}


/**
 * One level of Loop subdivision for a SKINNED mesh (the sparrow is low-poly: this rounds its
 * silhouette for close-ups). Topology is welded by position so UV seams don't crack; new vertices
 * average their parents' uv and skin weights (top 4 joints kept).
 */
function subdivideSkinned(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const si = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
  const sw = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
  const index = geo.getIndex();
  if (!index || !si || !sw) return geo;
  const nV = pos.count;
  const idx = Array.from(index.array as ArrayLike<number>);
  // weld by position
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const wid = new Int32Array(nV);
  const wpos: THREE.Vector3[] = [];
  const kmap = new Map<string, number>();
  for (let i = 0; i < nV; i++) {
    const k = key(i);
    let w = kmap.get(k);
    if (w === undefined) {
      w = wpos.length;
      kmap.set(k, w);
      wpos.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
    }
    wid[i] = w;
  }
  const nW = wpos.length;
  // welded edges: count faces per edge, and the opposite vertices
  const ek = (a: number, b: number) => (a < b ? a * nW + b : b * nW + a);
  const edgeOpp = new Map<number, number[]>();
  const nbr: Set<number>[] = Array.from({ length: nW }, () => new Set<number>());
  for (let f = 0; f < idx.length; f += 3) {
    const w = [wid[idx[f]], wid[idx[f + 1]], wid[idx[f + 2]]];
    for (let e = 0; e < 3; e++) {
      const a = w[e];
      const b = w[(e + 1) % 3];
      const c = w[(e + 2) % 3];
      if (a === b) continue;
      const k = ek(a, b);
      const o = edgeOpp.get(k) ?? [];
      o.push(c);
      edgeOpp.set(k, o);
      nbr[a].add(b);
      nbr[b].add(a);
    }
  }
  const isBoundaryEdge = (a: number, b: number) => (edgeOpp.get(ek(a, b))?.length ?? 0) !== 2;
  // new positions for the original (welded) vertices
  const newW: THREE.Vector3[] = wpos.map((p, v) => {
    const ns = [...nbr[v]];
    const bn = ns.filter((n) => isBoundaryEdge(v, n));
    if (bn.length >= 2) {
      // boundary rule
      return p.clone().multiplyScalar(0.75).addScaledVector(wpos[bn[0]], 0.125).addScaledVector(wpos[bn[1]], 0.125);
    }
    const n = ns.length;
    if (n < 3) return p.clone();
    const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
    const out = p.clone().multiplyScalar(1 - n * beta);
    for (const q of ns) out.addScaledVector(wpos[q], beta);
    return out;
  });
  // edge points (welded)
  const edgePos = new Map<number, THREE.Vector3>();
  const edgePoint = (a: number, b: number) => {
    const k = ek(a, b);
    let e = edgePos.get(k);
    if (e) return e;
    const opp = edgeOpp.get(k) ?? [];
    if (opp.length === 2) e = wpos[a].clone().add(wpos[b]).multiplyScalar(0.375).addScaledVector(wpos[opp[0]], 0.125).addScaledVector(wpos[opp[1]], 0.125);
    else e = wpos[a].clone().add(wpos[b]).multiplyScalar(0.5);
    edgePos.set(k, e);
    return e;
  };
  // build the new unwelded vertex arrays
  const P: number[] = [];
  const UV: number[] = [];
  const SI: number[] = [];
  const SW: number[] = [];
  const skinOf = (i: number) => {
    const m = new Map<number, number>();
    for (let c = 0; c < 4; c++) {
      const w = sw.getComponent(i, c);
      if (w > 0) m.set(si.getComponent(i, c), w);
    }
    return m;
  };
  const pushSkin = (m: Map<number, number>) => {
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = top.reduce((s, [, w]) => s + w, 0) || 1;
    for (let c = 0; c < 4; c++) {
      SI.push(top[c]?.[0] ?? 0);
      SW.push((top[c]?.[1] ?? 0) / tot);
    }
  };
  for (let i = 0; i < nV; i++) {
    const p = newW[wid[i]];
    P.push(p.x, p.y, p.z);
    if (uv) UV.push(uv.getX(i), uv.getY(i));
    pushSkin(skinOf(i));
  }
  const mid = new Map<string, number>();
  const midOf = (i: number, j: number) => {
    const k = i < j ? `${i}_${j}` : `${j}_${i}`;
    let m = mid.get(k);
    if (m !== undefined) return m;
    const e = edgePoint(wid[i], wid[j]);
    m = P.length / 3;
    P.push(e.x, e.y, e.z);
    if (uv) UV.push((uv.getX(i) + uv.getX(j)) / 2, (uv.getY(i) + uv.getY(j)) / 2);
    const a = skinOf(i);
    for (const [jn, w] of skinOf(j)) a.set(jn, (a.get(jn) ?? 0) + w);
    pushSkin(a);
    mid.set(k, m);
    return m;
  };
  const I: number[] = [];
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f];
    const b = idx[f + 1];
    const c = idx[f + 2];
    const ab = midOf(a, b);
    const bc = midOf(b, c);
    const ca = midOf(c, a);
    I.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  out.setIndex(I);
  out.computeVertexNormals();
  smoothSeams(out);
  return out;
}

interface Rig {
  head?: THREE.Bone;
  beak?: THREE.Bone;
  jaw?: THREE.Bone;
  hips?: THREE.Bone;
  tail?: THREE.Bone;
  tailBase?: THREE.Bone;
  wingL: THREE.Bone[];
  wingR: THREE.Bone[];
  tipL?: THREE.Bone;
  tipR?: THREE.Bone;
  legs: THREE.Bone[];
  knees: THREE.Bone[];
  toes: THREE.Bone[];
  rest: Map<THREE.Bone, THREE.Quaternion>;
}

export class Bird {
  /** false: the real sparrow model is in use */
  static TEMPORARY = false;
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly who: BirdWho;
  inst!: ModelInstance;
  private body = new THREE.Group();
  private pivot = new THREE.Group();
  private rig!: Rig;
  private rigId: RigId = 'bird';
  private clipNames: Record<string, string> = {};
  private seed = 1;
  private natLen = 1;
  private restP = new Map<THREE.Bone, THREE.Vector3>();
  private restS = new Map<THREE.Bone, THREE.Vector3>();
  /** every bone back to its bind pose (bones a clip doesn't animate must not keep last frame's tweaks) */
  private resetBones() {
    for (const [b, q] of this.rig.rest) {
      b.quaternion.copy(q);
      const p = this.restP.get(b);
      if (p) b.position.copy(p);
      const s = this.restS.get(b);
      if (s) b.scale.copy(s);
    }
  }
  constructor(who: BirdWho, o: { env: THREE.Texture; model?: RigId; seed?: number; tint?: THREE.ColorRepresentation; sheen?: THREE.ColorRepresentation }) {
    this.who = who;
    this.rigId = o.model ?? 'bird';
    this.seed = o.seed ?? (who === 'him' ? 1 : who === 'her' ? 2 : who === 'elder' ? 3 : 4);
    this.group.add(this.body);
    this.body.add(this.pivot);
    this.ready = (async () => {
      const m = await loadModel(this.rigId);
      const inst = (this.inst = m.instance());
      const R = RIG[this.rigId];
      for (const [k, frag] of Object.entries(R.clip)) {
        const c = m.clips.find((cl) => cl.name.endsWith(frag)) ?? m.clips[0];
        this.clipNames[k] = c.name;
      }
      const B = (f: string) => boneLike(inst, f);
      const rest = new Map<THREE.Bone, THREE.Quaternion>();
      const restP = new Map<THREE.Bone, THREE.Vector3>();
      const restS = new Map<THREE.Bone, THREE.Vector3>();
      for (const b of inst.bones().values()) {
        rest.set(b, b.quaternion.clone());
        restP.set(b, b.position.clone());
        restS.set(b, b.scale.clone());
      }
      this.restP = restP;
      this.restS = restS;
      this.rig = {
        head: B(R.head),
        beak: B(R.beak),
        jaw: B(R.jaw),
        hips: B(R.hips),
        tail: B(R.tail),
        tailBase: B(R.tailBase),
        wingL: R.wingL.map(B).filter(Boolean) as THREE.Bone[],
        wingR: R.wingR.map(B).filter(Boolean) as THREE.Bone[],
        tipL: B(R.tipL),
        tipR: B(R.tipR),
        legs: R.legs.map(B).filter(Boolean) as THREE.Bone[],
        knees: R.knees.map(B).filter(Boolean) as THREE.Bone[],
        toes: R.toes.map(B).filter(Boolean) as THREE.Bone[],
        rest,
      };
      if (!this.rig.head || !this.rig.beak) throw new Error(`bird model "${this.rigId}": head/beak bones not found (${[...inst.bones().keys()].slice(0, 16).join(', ')})`);
      // the model faces -z: turn it so the beak points along +z; measure its length in the standing clip
      this.pivot.add(inst.root);
      this.pivot.rotation.y = Math.PI;
      inst.pose(this.clipNames.look, 0);
      this.group.updateMatrixWorld(true);
      // measured in the bird group's own space (it may already sit under a moved or scaled parent)
      const loc = (o: THREE.Object3D) => this.group.worldToLocal(o.getWorldPosition(V(0, 0, 0)));
      const bw = loc(this.rig.beak!);
      const tw = loc(this.rig.tail ?? this.rig.hips!);
      this.natLen = Math.max(1e-4, bw.distanceTo(tw));
      const s = BIRD.length / this.natLen;
      this.pivot.scale.setScalar(s);
      this.group.updateMatrixWorld(true);
      // stand the feet on y = 0
      let minY = Infinity;
      for (const t of this.rig.toes) minY = Math.min(minY, loc(t).y);
      if (!Number.isFinite(minY)) minY = 0;
      this.pivot.position.y = -minY + BIRD.length * 0.012;
      // plumage: the feather texture, smooth normals, a subtle alien sheen and thin-film shimmer
      const L = LOOK[who];
      const tint = new THREE.Color(o.tint ?? L.tint);
      if (who === 'flock') tint.offsetHSL((h1(this.seed * 3.1) - 0.5) * 0.04, (h1(this.seed * 5.3) - 0.5) * 0.1, (h1(this.seed * 7.9) - 0.5) * 0.12);
      eachMaterial(inst.root, (mat, mesh) => {
        const src = mat as THREE.MeshStandardMaterial;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && this.rigId === 'bird') {
          let g = mesh.geometry as THREE.BufferGeometry;
          for (let k = 0; k < SUBDIV; k++) g = subdivideSkinned(g);
          mesh.geometry = g;
          this.addEyes(mesh as THREE.SkinnedMesh, o.env);
          this.markBeak(mesh as THREE.SkinnedMesh);
        } else smoothSeams(mesh.geometry as THREE.BufferGeometry);
        const pm = new THREE.MeshPhysicalMaterial({
          map: src.map ?? null,
          color: tint,
          roughness: 0.78,
          metalness: 0,
          sheen: L.sheenK,
          sheenColor: new THREE.Color(o.sheen ?? L.sheen),
          sheenRoughness: 0.3,
          iridescence: L.irid,
          iridescenceIOR: 1.35,
          iridescenceThicknessRange: [180, 520],
          envMap: o.env,
          envMapIntensity: 0.08,
          specularIntensity: 0.35,
          side: THREE.DoubleSide,
          transparent: false,
          alphaTest: src.transparent ? 0.5 : 0,
        });
        // natural plumage first: the texture's pale breast becomes a warm buff grey (a sparrow's, not
        // bleached white) and its red-brown patches a soft chestnut; then a gentle per-bird hue shift
        const ds = L.desat;
        pm.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aBeak; varying float vBeak;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeak = aBeak;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBeak;').replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             {
               // the texture is a photo-projected sparrow whose breast is near-white and whose speckles run
               // red; under moonlight that bleaches and reads as smears. Remap: pale → warm buff at a natural
               // mid albedo, reddish → dark chestnut-brown streaks; the brown back is kept as is.
               vec3 c = diffuseColor.rgb;
               float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
               float redK = smoothstep(0.012, 0.06, c.r - max(c.g, c.b)) * ${PLUMAGE.chestnut.toFixed(3)};
               float paleK = smoothstep(0.04, 0.3, lum) * ${PLUMAGE.buff.toFixed(3)} * (1.0 - redK);
               vec3 buff = vec3(${PLUMAGE.buffRGB.join(', ')}) * (0.75 + 0.5*lum);
               c = mix(c, buff, paleK);
               c = mix(c, vec3(${PLUMAGE.streakRGB.join(', ')}) * (0.8 + 0.6*lum), redK);
               lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
               diffuseColor.rgb = mix(c, vec3(lum), ${ds.toFixed(3)}) * ${PLUMAGE.gain.toFixed(3)};
               // the bill: a smooth horn colour, darker toward the tip
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${BEAK.horn.join(', ')}) * (1.0 - 0.35*smoothstep(0.6, 1.0, vBeak)), clamp(vBeak, 0.0, 1.0));
             }`,
          );
          // look-dev only: ?cnbirddbg=1 shows the plumage albedo unlit
          if (DBG_ALBEDO) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor = vec4(diffuseColor.rgb * 0.5, 1.0);');
        };
        return pm;
      });
    })();
  }

  /**
   * mark the beak's vertices (an `aBeak` 0..1 attribute) by where they sit along the head → bill-tip
   * axis in the bind pose, so the shader can give the beak its own horn colour (the texture's beak is
   * near-black, which from below reads as an open mouth)
   */
  private markBeak(mesh: THREE.SkinnedMesh) {
    const g = mesh.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const sk = mesh.skeleton;
    const at = (b?: THREE.Bone) => {
      const i = b ? sk.bones.indexOf(b) : -1;
      if (i < 0) return null;
      // the bone's origin in the mesh's bind space
      return new THREE.Vector3().applyMatrix4(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()).applyMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
    };
    const head = at(this.rig.head);
    const tip = at(this.rig.beak);
    const a = new Float32Array(pos.count);
    if (head && tip) {
      const ax = tip.clone().sub(head);
      const L = ax.length();
      ax.normalize();
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).sub(head);
        const along = v.dot(ax) / L;
        const radial = v.clone().addScaledVector(ax, -v.dot(ax)).length() / L;
        // ahead of the face, inside the bill's taper
        a[i] = smooth((along - BEAK.start) / 0.08) * (1 - smooth((radial - BEAK.radius * (1.15 - along)) / 0.06));
      }
    }
    g.setAttribute('aBeak', new THREE.BufferAttribute(a, 1));
  }

  /** wet eyes: glossy dark spheres set into the sockets (found by the eye's spot in the feather texture) */
  private addEyes(mesh: THREE.SkinnedMesh, env: THREE.Texture) {
    const g = mesh.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const head = this.rig.head;
    if (!uv || !head) return;
    const bi = mesh.skeleton.bones.indexOf(head);
    if (bi < 0) return;
    const toBone = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[bi], mesh.bindMatrix);
    const mat = new THREE.MeshPhysicalMaterial({ color: '#050302', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 0.12 });
    for (const sgn of [1, -1]) {
      const acc = new THREE.Vector3();
      let wsum = 0;
      for (let i = 0; i < pos.count; i++) {
        if (Math.sign(pos.getX(i)) !== sgn) continue;
        const d = Math.hypot(uv.getX(i) - EYE.uv[0], uv.getY(i) - EYE.uv[1]);
        if (d > 0.025) continue;
        const w = 1 / (d + 0.003);
        acc.add(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).multiplyScalar(w));
        wsum += w;
      }
      if (!wsum) continue;
      acc.multiplyScalar(1 / wsum);
      acc.x += sgn * EYE.out;
      const local = acc.clone().applyMatrix4(toBone);
      const unit = new THREE.Vector3(1, 0, 0).applyMatrix4(toBone).sub(new THREE.Vector3(0, 0, 0).applyMatrix4(toBone)).length();
      const eye = new THREE.Mesh(new THREE.SphereGeometry(EYE.r * unit, 24, 16), mat);
      eye.position.copy(local);
      eye.castShadow = false;
      head.add(eye);
      // the moon's catch-light: a tiny bright dot exactly where the big moon reflects in the eye
      // (placed per render from the camera, so the face always feels alive)
      const dot = new THREE.Mesh(CATCH_GEO, CATCH_MAT);
      dot.castShadow = false;
      dot.frustumCulled = false;
      const c = new THREE.Vector3();
      const n = new THREE.Vector3();
      const sc = new THREE.Vector3();
      dot.onBeforeRender = (_r, _s, cam) => {
        eye.getWorldPosition(c);
        eye.matrixWorld.decompose(n, new THREE.Quaternion(), sc);
        const er = EYE.r * unit * sc.x;
        n.copy(cam.position).sub(c).normalize().add(SKY.moonA).normalize();
        c.addScaledVector(n, er * 0.95);
        dot.matrixWorld.makeScale(er * EYE.catch, er * EYE.catch, er * EYE.catch).setPosition(c);
      };
      head.add(dot);
    }
  }

  // ---------------------------------------------------------------- bone helpers (axis-agnostic)
  /** rotate a bone about an axis given in the BIRD's frame (x right wing, y up, z beak-forward) */
  private turn(b: THREE.Bone | undefined, axis: THREE.Vector3, ang: number) {
    if (!b || !ang) return;
    const parent = b.parent!;
    parent.updateMatrixWorld(true);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const gq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const ax = axis.clone().applyQuaternion(gq).normalize();
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    // local' = pq^-1 * rw * pq * local
    const l = pq.clone().invert().multiply(rw).multiply(pq).multiply(b.quaternion);
    b.quaternion.copy(l);
    b.updateMatrixWorld(true);
  }
  /** rotate bone b (world) so the direction from `from` bone to `to` bone swings toward world dir `want` by k */
  private aimChain(b: THREE.Bone | undefined, from: THREE.Object3D | undefined, to: THREE.Object3D | undefined, want: THREE.Vector3, k: number, maxAng = Math.PI) {
    if (!b || !from || !to || k <= 0) return;
    this.group.updateMatrixWorld(true);
    const a = from.getWorldPosition(V(0, 0, 0));
    const c = to.getWorldPosition(V(0, 0, 0));
    const cur = c.sub(a).normalize();
    const w = want.clone().normalize();
    let ang = Math.acos(Math.max(-1, Math.min(1, cur.dot(w))));
    if (ang < 1e-4) return;
    ang = Math.min(ang, maxAng) * k;
    const ax = cur.clone().cross(w).normalize();
    const parent = b.parent!;
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, ang);
    b.quaternion.copy(pq.clone().invert().multiply(rw).multiply(pq).multiply(b.quaternion));
    b.updateMatrixWorld(true);
  }
  /**
   * fold a wing back along the body (the model's own clips keep the wings half spread): swing the
   * shoulder so the wing points to the tail, roll its surface flat against the flank, shorten it a little
   */
  private foldWing(side: 'L' | 'R', k: number, roll = FOLD.roll, len = FOLD.len) {
    if (k <= 0) return;
    const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
    const tip = side === 'L' ? this.rig.tipL : this.rig.tipR;
    const sh = bones[0];
    if (!sh || !tip) return;
    const gq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const F = V(0, 0, 1).applyQuaternion(gq);
    const U = V(0, 1, 0).applyQuaternion(gq);
    const R = V(1, 0, 0).applyQuaternion(gq);
    // the model's left wing is on the bird's left: with the beak along +z, that's +x
    const sg = side === 'L' ? 1 : -1;
    const want = F.clone().multiplyScalar(-FOLD.back).addScaledVector(U, FOLD.down).addScaledVector(R, sg * FOLD.out).normalize();
    this.aimChain(sh, sh, tip, want, k);
    // roll about the wing's own axis so its feathers lie against the flank
    const a = sh.getWorldPosition(V(0, 0, 0));
    const ax = tip.getWorldPosition(V(0, 0, 0)).sub(a).normalize();
    const pq = sh.parent!.getWorldQuaternion(new THREE.Quaternion());
    const rw = new THREE.Quaternion().setFromAxisAngle(ax, sg * roll * k);
    sh.quaternion.copy(pq.clone().invert().multiply(rw).multiply(pq).multiply(sh.quaternion));
    const base = this.restS.get(sh);
    if (base) sh.scale.copy(base).multiplyScalar(1 - (1 - len) * k);
    // the forearm and hand tuck in a little
    this.turn(bones[1], U, sg * FOLD.elbow * k);
    sh.updateMatrixWorld(true);
  }
  private restWing(side: 'L' | 'R', k: number) {
    const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
    for (const b of bones) {
      const r = this.rig.rest.get(b);
      if (r) b.quaternion.slerp(r, k);
    }
  }

  pose(p: BirdPose) {
    if (!this.inst) return;
    const t = p.t;
    const act = p.action ?? 'idle';
    const u = clamp01(p.u ?? 0);
    const C = this.clipNames;
    const sd = this.seed;
    // ---- placement
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.set(0, p.yaw ?? 0, 0);
    this.group.scale.setScalar(p.scale ?? 1);
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    const Lb = BIRD.length;
    // ---- the clip under the pose
    this.resetBones();
    const idleT = t * 0.8 + sd * 1.37;
    switch (act) {
      case 'peck':
        this.inst.pose(C.peck, p.clipT ?? u * 1.875, { loop: false });
        break;
      case 'shake':
        this.inst.pose(C.shake, p.clipT ?? u * 0.958, { loop: false });
        break;
      case 'fly':
        this.inst.pose(C.fly, p.clipT ?? t * (p.flap ?? 1) + sd * 0.31);
        break;
      case 'glide':
        this.inst.pose(C.fly, p.clipT ?? 0.18);
        break;
      case 'liftoff': {
        // crouch + jump (first 40%), then wingbeats
        if (u < 0.4) this.inst.pose(C.jump, (u / 0.4) * 0.625, { loop: false });
        else this.inst.blend([[C.jump, 0.625, 1 - smooth((u - 0.4) / 0.2)], [C.fly, (u - 0.4) * 2.2 + t * 0.2, smooth((u - 0.4) / 0.2)]]);
        break;
      }
      case 'land': {
        // braking wingbeats, then folding to the standing idle
        if (u < 0.65) this.inst.pose(C.fly, p.clipT ?? t * 1.3 + sd);
        else this.inst.blend([[C.fly, t * 1.3 + sd, 1 - smooth((u - 0.65) / 0.3)], [C.look, idleT, smooth((u - 0.65) / 0.3)]]);
        break;
      }
      default:
        this.inst.pose(C.look, p.clipT ?? idleT);
    }
    // beaks stay closed unless the bird is pecking or carrying a stone
    if (act !== 'peck' && act !== 'carry') {
      for (const b of [this.rig.jaw, this.rig.beak]) {
        const r = b && this.rig.rest.get(b);
        if (b && r) b.quaternion.copy(r);
      }
    }
    const jawClose = act !== 'peck' && act !== 'carry' ? JAW.close : 0;
    this.group.updateMatrixWorld(true);
    const X = V(1, 0, 0);
    const Y = V(0, 1, 0);
    const Z = V(0, 0, 1);
    const breathe = (p.breathe ?? 1) * Math.sin(t * 2.6 + sd);
    // grounded birds keep their wings folded (the clips hold them half open)
    const grounded = act === 'idle' || act === 'peck' || act === 'carry' || act === 'sit' || act === 'nuzzle' || act === 'point' || act === 'lie';
    if (grounded && this.rig.tailBase) {
      // a resting songbird closes its tail (the model holds it fanned)
      const base = this.restS.get(this.rig.tailBase);
      if (base) this.rig.tailBase.scale.copy(base).multiplyScalar(TAIL_REST);
    }
    if (grounded) {
      const wingK = 1;
      if (!(act === 'point' && (p.side ?? 'R') === 'L')) this.foldWing('L', wingK);
      if (!(act === 'point' && (p.side ?? 'R') === 'R')) this.foldWing('R', wingK);
    } else if (act === 'land') this.foldWing('L', smooth((u - 0.7) / 0.3)), this.foldWing('R', smooth((u - 0.7) / 0.3));
    else if (act === 'liftoff') this.foldWing('L', 1 - smooth(u / 0.35)), this.foldWing('R', 1 - smooth(u / 0.35));
    else if (act === 'shake') {
      const k = 1 - Math.sin(Math.PI * u) * 0.8;
      this.foldWing('L', k);
      this.foldWing('R', k);
    }
    // ---- action-specific body + bones
    if (act === 'sit' || act === 'nuzzle') {
      // settled low: legs folded under the belly feathers
      this.body.position.y = -Lb * 0.12;
      for (const l of this.rig.legs) this.turn(l, X, 0.9);
      for (const k of this.rig.knees) this.turn(k, X, -1.2);
      this.turn(this.rig.hips, X, 0.04 * breathe * 0.2);
    } else if (act === 'lie') {
      // lying in the grass the way a bird lies: settled low on its belly, chest raised, head tipped back to
      // the stars (a songbird on its back reads as dead: never). `look` aims the gaze (default: straight up)
      this.body.rotation.x = -LIE.recline;
      this.body.position.set(0, -Lb * LIE.lift, -Lb * LIE.back);
      for (const l of this.rig.legs) this.turn(l, X, LIE.leg);
      for (const k of this.rig.knees) this.turn(k, X, -LIE.knee);
      this.turn(this.rig.head, X, -LIE.chin);
      // the inner wing reaches out a little toward the other bird (wings just touching)
      if (p.wing) {
        const sd2 = p.side ?? 'R';
        this.foldWing(sd2, 1 - 0.18 * smooth(p.wing), FOLD.roll, 0.45);
      }
    } else if (act === 'carry') {
      this.turn(this.rig.head, X, 0.35);
    } else if (act === 'point') {
      const side = p.side ?? 'R';
      const k = smooth(p.wing ?? 1);
      // stand tall, chest out
      this.turn(this.rig.hips, X, -0.2 * k);
      this.restWing(side, k);
      const bones = side === 'L' ? this.rig.wingL : this.rig.wingR;
      const tip = side === 'L' ? this.rig.tipL : this.rig.tipR;
      if (p.aim) this.aimChain(bones[0], bones[0], tip, V(p.aim.x, p.aim.y, p.aim.z), k);
    } else if (act === 'liftoff' || act === 'land') {
      const k = act === 'liftoff' ? smooth((u - 0.3) / 0.4) : 1 - smooth((u - 0.6) / 0.35);
      this.body.rotation.x = -0.35 * k;
    }
    if (jawClose) this.turn(this.rig.jaw, X, jawClose);
    // breathing: the chest rises
    this.turn(this.rig.hips, X, 0.012 * breathe);
    // ---- head: look at a point, then extra turns
    let lookAt: THREE.Vector3Like | null = p.look ?? null;
    if (!lookAt && act === 'lie' && this.rig.head) {
      // default gaze: up at the sky, a little ahead of the beak
      this.group.updateMatrixWorld(true);
      const fw = V(Math.sin(p.yaw ?? 0), 0, Math.cos(p.yaw ?? 0));
      lookAt = this.rig.head.getWorldPosition(V(0, 0, 0)).add(fw.multiplyScalar(0.55)).add(V(0, 1, 0));
    }
    if (lookAt && this.rig.head) {
      const want = V(lookAt.x, lookAt.y, lookAt.z).sub(this.rig.head.getWorldPosition(V(0, 0, 0)));
      // a bird gazing up tips its head, but never points its beak straight at the zenith (that shows
      // the underside of the beak and reads as a gaping mouth)
      const horiz = Math.hypot(want.x, want.z);
      const el = Math.atan2(want.y, horiz);
      if (el > LOOK_MAX_EL) {
        const fw = horiz > 1e-4 ? V(want.x / horiz, 0, want.z / horiz) : V(Math.sin(p.yaw ?? 0), 0, Math.cos(p.yaw ?? 0));
        want.copy(fw.multiplyScalar(Math.cos(LOOK_MAX_EL))).add(V(0, Math.sin(LOOK_MAX_EL), 0));
      }
      const k = act === 'lie' ? 1 : act === 'nuzzle' ? 0.95 : 0.85;
      this.aimChain(this.rig.head, this.rig.head, this.rig.beak, want, k, act === 'lie' ? 1.7 : 1.4);
    }
    if (act === 'nuzzle') this.turn(this.rig.head, Z, (p.head?.tilt ?? 0) + 0.35);
    if (p.head) {
      this.turn(this.rig.head, Y, p.head.yaw ?? 0);
      this.turn(this.rig.head, X, -(p.head.pitch ?? 0));
      if (act !== 'nuzzle') this.turn(this.rig.head, Z, p.head.tilt ?? 0);
    }
    // ---- extra body tilt from the caller
    if (p.pitch || p.roll) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(p.pitch ?? 0), 0, p.roll ?? 0, 'YXZ'));
      this.body.quaternion.premultiply(q);
    }
    this.group.updateMatrixWorld(true);
  }

  beakWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.beak ? this.rig.beak.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
  headWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.head ? this.rig.head.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
  /** a point between the eyes (a little ahead of the head bone toward the beak) */
  eyeWorld() {
    const h = this.headWorld();
    const b = this.beakWorld();
    return h.lerp(b, 0.35);
  }
  chestWorld() {
    this.group.updateMatrixWorld(true);
    return this.rig?.hips ? this.rig.hips.getWorldPosition(V(0, 0, 0)) : this.group.position.clone();
  }
}

export class Flock {
  readonly group = new THREE.Group();
  readonly birds: Bird[] = [];
  readonly ready: Promise<void>;
  constructor(n: number, o: { env: THREE.Texture; model?: 'bird' | 'dove' | 'mix' }) {
    for (let i = 0; i < n; i++) {
      const model: RigId = o.model === 'dove' ? 'dove' : o.model === 'mix' ? (h1(i * 9.1) < 0.3 ? 'dove' : 'bird') : 'bird';
      const b = new Bird('flock', { env: o.env, model, seed: 10 + i });
      this.birds.push(b);
      this.group.add(b.group);
    }
    this.ready = Promise.all(this.birds.map((b) => b.ready)).then(() => undefined);
  }
  update(_t: number, poseOf: (i: number) => BirdPose | null) {
    this.birds.forEach((b, i) => {
      const p = poseOf(i);
      b.group.visible = !!p;
      if (p) b.pose(p);
    });
  }
}
