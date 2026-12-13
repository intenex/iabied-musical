import * as THREE from 'three';
import { groundY } from '../../../heroes/cn-world.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { CN } from '../palette.ts';
import { Embers, slabGeometry, boulderGeometry, BOULDER_CROWN, stoneMaterial, V, h1, type StoneFinish } from './v3-set.ts';
import { Bird, Flock, type BirdPose, type BirdFill } from '../../../heroes/cn-birds.ts';
import { hopState, poseHop } from './bird-moves.ts';

/**
 * VERSE 3 · the festival set (builder D), on builder A's world (heroes/cn-world.ts):
 * the valley floor below the hill, where the big moon hangs low over -z.
 *
 *   FEST          the festival's centre on the valley floor (world)
 *   Festival      the plinth (a big flat river rock), the grand 91-stone nest on
 *                 its left end (cn-nest 'heap', fooled into glowing), the 7 x 13
 *                 grid's place beside it (nest.update({ grid, gridAt })), a few
 *                 small correct nests glowing on standing rocks round it, the
 *                 festival of nests far across the valley (Embers: warm lens-blurred
 *                 points), the crowd of birds ringing it, and the wise old bird
 *                 who lays the stones out
 *
 *   f.nestWorld()            the heap's centre (world)
 *   f.gridCentreWorld()      the rectangle's centre (world)
 *   f.gridStoneWorld(i)      stone i's grid slot (world); row = floor(i / 13), col = i % 13
 *   f.update(t, s)           pose (see FestState)
 */

/** the festival's centre (world x, z); y = the ground there */
export const FEST_XZ = { x: 3, z: -104 };
/** the stone size (half-length, m): the grand nest's stones are a little bigger than the hill's */
export const STONE = 0.03;
/** the grid: rows x cols (src: book, "a rectangle of 7 pebbles by 13 pebbles") */
export const GRID = { rows: 7, cols: 13 };
/** centre-to-centre spacing of the grid */
export const GAP = STONE * 2.5;
/** the plinth's top above the ground (the stones sit on it) */
export const SLAB_TOP = 0.2;
/** the grand nest sits this far left of the plinth's centre (local x) */
export const NEST_X = -0.55;
/** the grid's centre, in the nest's local space: beside the heap, to its right */
export const GRID_AT = V(1.05, 0, 0);
/** how many little nests glow far across the valley (the festival) */
export const FAR_LIGHTS = 260;
/** the plinth's size (x: long, z: deep; m, half-extents) */
export const PLINTH = { x: 1.32, z: 0.72 };
/** the small correct nests on their standing rocks round the plinth: [x, z, stones] (festival-local) */
export const SMALL_NESTS: [number, number, number][] = [
  [-2.5, -1.6, 7],
  [2.7, -1.9, 11],
  [-3.6, 0.4, 5],
  [3.4, 0.2, 13],
  [0.6, -3.2, 17],
  [-1.2, -3.6, 3],
];
/** the standing rocks' tops above the turf (clear of the long grass) */
export const ROCK_TOP = 0.3;
/** how far the crowd turns away (rad) once 91 is shown up: a glance away, profiles still readable */
export const CROWD_TURN = 0.75;
/** the elder's facing once it's in place (rad; -π/2 = toward the heap, in profile to the B camera) */
export const OLD_YAW = -Math.PI * 0.42;
/** the elder starts on the plinth this far from its spot by the heap (m, plinth local) and hops in */
export const OLD_HOP_FROM = V(0.34, 0, -0.06);

/** the plinth's stone: colour, roughness, noise scale, bump (stoneMaterial) */
const SLAB_STONE = { color: '#5a554d', rough: 0.66, scale: 2.2, bump: 1.2 };
/**
 * THE SLAB'S FOOT (sweep 10 round 9): what a stone in a meadow has where it meets the ground.
 *   tufts   untrampled grass hugging the foot: `n` tufts of `blades` blades each, standing `h` m tall (min, max) within
 *           `out` m of the stone, leaning away from it by up to `lean` rad; blade width `w` m. Shaded as the hill's own
 *           blades are (cn-world grassMaterial: the same root / mid / tip colours, roughness and env strength), so
 *           they read as the same grass, where the crowd has not stepped, and the low moon behind them shines through
 *           the blades as it does through the hill's (the same translucency term). None on the camera's long side
 *           (directions whose sine is over `near`): there they would stand in front of the stone's face.
 *   shade   a soft contact shadow on the trampled ground round the foot: `k` deep at the stone, gone `reach` m out,
 *           floating `lift` m over the ground (the pressed blades lie under 3 cm)
 */
export const SLAB_FOOT = { n: 170, blades: 7, h: [0.1, 0.3], out: 0.09, lean: 0.6, w: 0.011, near: 0.45, k: 0.62, reach: 0.5, lift: 0.035 };
/** what the Festival is built with when the slab's finish is on (v3.ts SLAB_FINISH); nothing = the set as it was */
export interface FestFinish {
  /** the stone's second scale */
  stone?: StoneFinish;
  /** tufts and contact shadow at the slab's foot */
  foot?: boolean;
  /** the crowd's own fill light (cn-birds BirdFill): the section sets its uniforms by film time */
  crowdFill?: BirdFill;
}

export interface FestState {
  t: number;
  /** grid rows landed 0..7 (fractional: the row sliding in) */
  rows: number;
  /** the grand nest's glow 0..1 (91 is "fooled": it glows until it drains) */
  glow: number;
  /** the woven rim round the heap 0..1 */
  rim: number;
  /** the festival lights 0..1 */
  lights: number;
  /** the crowd's heads: 0 admiring the nest (look up), 1 turned away */
  away: number;
  /** the old bird: walk-in 0..1, a peck pulse 0..1, a nod pulse 0..1 */
  oldWalk: number;
  /** the old bird's two hops to the heap: takeoff times (s); without them it stands at the heap (oldWalk 1) */
  oldHops?: number[];
  oldPeck: number;
  oldNod: number;
  /** where the old bird looks (world), e.g. the row being laid */
  oldLook?: THREE.Vector3 | null;
}

export class Festival {
  readonly group = new THREE.Group();
  readonly origin: THREE.Vector3;
  readonly nest: Nest;
  readonly small: Nest[] = [];
  readonly embers: Embers;
  readonly rocks: THREE.Mesh[] = [];
  readonly crowd: Flock;
  readonly spots: { p: THREE.Vector3; yaw: number; seed: number }[] = [];
  readonly old: Bird;
  readonly slab: THREE.Mesh;
  /** the slab's two stones: as it always was, and with the second scale (null without FestFinish.stone) */
  readonly slabPlain: THREE.Material;
  readonly slabFine: THREE.Material | null = null;
  /** tufts and contact shadow at the slab's foot (null without FestFinish.foot); the section shows it per shot */
  readonly foot: THREE.Group | null = null;
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>, fin: FestFinish = {}) {
    const gy = groundY(FEST_XZ.x, FEST_XZ.z);
    this.origin = V(FEST_XZ.x, gy, FEST_XZ.z);
    this.group.position.copy(this.origin);
    // the plinth: a long flat river rock, sunk a little into the turf
    this.slab = new THREE.Mesh(slabGeometry(1, SLAB_TOP + 0.12, 3.1, 5), stoneMaterial(env, '#5a554d', 0.66, 2.2, 1.2));
    this.slab.scale.set(PLINTH.x, 1, PLINTH.z);
    this.slab.position.set(0.0, -0.12, 0);
    this.slab.castShadow = true;
    this.slab.receiveShadow = true;
    this.group.add(this.slab);
    this.slabPlain = this.slab.material as THREE.Material;
    if (fin.stone) this.slabFine = stoneMaterial(env, SLAB_STONE.color, SLAB_STONE.rough, SLAB_STONE.scale, SLAB_STONE.bump, fin.stone);
    if (fin.foot) {
      this.foot = slabFoot(this.slab, env, gy);
      this.foot.visible = false;
      this.group.add(this.foot);
    }
    // the grand nest of 91 (a heap; it glows because the birds are fooled)
    this.nest = new Nest({ n: 91, env, stone: STONE, layout: 'heap', rim: true, light: true, seed: 9.1 });
    this.nest.group.position.set(NEST_X, SLAB_TOP, 0);
    this.group.add(this.nest.group);
    // small correct nests on standing rocks round the plinth (part of the festival)
    const rockMat = stoneMaterial(env, '#57524b', 0.66, 3, 1);
    SMALL_NESTS.forEach(([x, z, n], i) => {
      const gyl = groundY(FEST_XZ.x + x, FEST_XZ.z + z) - gy;
      const rock = new THREE.Mesh(boulderGeometry(6.6 + i * 1.7), rockMat);
      const w = 0.42 + 0.08 * h1(i * 2.1);
      rock.scale.set(w, (ROCK_TOP + 0.04) / BOULDER_CROWN, w * 0.82);
      rock.position.set(x, gyl + ROCK_TOP - rock.scale.y * BOULDER_CROWN, z);
      rock.rotation.y = h1(i * 5.3) * 6.28;
      rock.castShadow = rock.receiveShadow = true;
      this.rocks.push(rock);
      this.group.add(rock);
      // the two nearest the camera light the turf round them
      const s = new Nest({ n, env, layout: 'nest', rim: true, light: i === 2 || i === 3, seed: n * 1.3 });
      s.group.position.set(x, gyl + ROCK_TOP - 0.005, z);
      s.group.rotation.y = h1(n) * 6.28;
      this.small.push(s);
      this.group.add(s.group);
    });
    // the festival of nests: hundreds of little ember glows across the valley floor and up its slopes
    const far: { p: THREE.Vector3; size: number; warm: number }[] = [];
    for (let i = 0; i < FAR_LIGHTS * 2 && far.length < FAR_LIGHTS; i++) {
      const a = h1(i * 3.1 + 0.7) * Math.PI * 2;
      const r = 6 + Math.pow(h1(i * 7.3 + 1.1), 0.8) * 70;
      const x = Math.cos(a) * r * 1.4;
      const z = Math.sin(a) * r;
      // keep the camera's side (+z) of the plinth clear of near lights
      if (z > 0 && r < 14) continue;
      far.push({ p: V(x, groundY(FEST_XZ.x + x, FEST_XZ.z + z) - gy + 0.45, z), size: 0.22 + 0.16 * h1(i * 5.5), warm: h1(i * 9.9) });
    }
    this.embers = new Embers(lens, far);
    this.group.add(this.embers.points);
    // the crowd: birds ringing the plinth, admiring the nest (the camera's side left open)
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * 0.08 - (i / 25) * Math.PI * 1.16 + (h1(i * 4.4) - 0.5) * 0.12;
      const ring = 1.25 + 0.5 * h1(i * 2.9 + 3) + (i % 3) * 0.28;
      const x = Math.cos(a) * ring * 1.35 + 0.18;
      const z = Math.sin(a) * ring;
      this.spots.push({ p: V(x, groundY(FEST_XZ.x + x, FEST_XZ.z + z) - gy, z), yaw: Math.atan2(NEST_X - x, 0 - z), seed: i });
    }
    // three in the foreground corners (the camera looks past them)
    for (const [x, z] of [
      [-1.5, 1.9],
      [1.9, 2.1],
      [-2.5, 1.2],
    ] as [number, number][]) {
      this.spots.push({ p: V(x, groundY(FEST_XZ.x + x, FEST_XZ.z + z) - gy, z), yaw: Math.atan2(NEST_X - x, -z), seed: 40 + this.spots.length });
    }
    this.crowd = fin.crowdFill ? new Flock(this.spots.length, { env, fill: fin.crowdFill }) : new Flock(this.spots.length, { env });
    // the wise old bird (greyer): walks in from the plinth's right end to beside the heap
    this.old = new Bird('elder', { env, seed: 99 });
    // parent the birds only once they've loaded (cn-birds stands its feet on y = 0 in world space)
    this.ready = Promise.all([this.nest.ready, this.crowd.ready, this.old.ready]).then(() => {
      this.group.add(this.crowd.group, this.old.group);
    });
    void CN;
  }

  /** the nest's world matrix from the scene root down, posed now. (cn-nest's *World() update the nest's own matrix and
   *  its children only, so before a page's first render its parents' were still the identity: the first frame drawn
   *  on a page aimed the camera and the landing glow from the wrong place; round 10 purity) */
  private posed() {
    this.nest.group.updateWorldMatrix(true, false);
    return this.nest;
  }
  nestWorld() {
    return this.posed().centreWorld();
  }
  gridCentreWorld() {
    return this.posed().rowWorld(3, GRID, GAP, GRID_AT);
  }
  gridStoneWorld(i: number) {
    return this.posed().gridWorld(i, GRID, GAP, GRID_AT);
  }
  /** the world centre of grid row r */
  rowWorld(r: number) {
    return this.posed().rowWorld(r, GRID, GAP, GRID_AT);
  }
  /** the old bird's spot while laying (plinth local) */
  static OLD_AT = V(NEST_X + 0.5, SLAB_TOP, -0.42);
  static OLD_FROM = V(1.75, 0, -0.9);

  update(s: FestState) {
    const t = s.t;
    this.nest.update({ t, glow: s.glow, fooled: true, rim: s.rim, grid: { rows: GRID.rows, cols: GRID.cols, done: s.rows }, gridGap: GAP, gridAt: GRID_AT, cool: 1 });
    this.small.forEach((n, i) => n.update({ t: t + i * 1.7, glow: s.lights, flash: 0.6 * s.lights, cool: 1 }));
    this.embers.update(t, s.lights);
    // the crowd: heads up toward the grand nest; turning away once it's grey (positions are plinth-local)
    const look = this.posed().centreWorld().add(V(0, 0.35, 0));
    this.crowd.update(t, (i): BirdPose => {
      const { p, yaw, seed } = this.spots[i];
      const turn = s.away * (h1(seed * 3.3) > 0.5 ? 1 : -1) * CROWD_TURN * (0.7 + 0.6 * h1(seed));
      // once 91 is shown up, they turn away and lose interest (heads down a little, no more gazing)
      return {
        t: t + seed * 0.37,
        pos: p,
        yaw: yaw + turn,
        action: 'idle',
        look: s.away < 0.5 ? look : null,
        scale: 0.9 + 0.2 * h1(seed * 1.9),
      };
    });
    // the old bird: two hops along the plinth to the heap (keyed to "someone"), then the peck on "laid"
    // (it used to slide 1.9 m across the turf in 0.75 s with one bounce)
    const from = Festival.OLD_AT.clone().add(OLD_HOP_FROM);
    const mid = from.clone().lerp(Festival.OLD_AT, 0.5);
    const hops = s.oldHops ?? [];
    const st =
      hops.length >= 2
        ? hopState(t, from, [
            { t: hops[0], to: mid, h: 0.05, air: 0.2 },
            { t: hops[1], to: Festival.OLD_AT.clone(), h: 0.05, air: 0.2 },
          ])
        : hopState(t, s.oldWalk > 0.5 ? Festival.OLD_AT.clone() : from, []);
    const face = Math.atan2(Festival.OLD_AT.x - from.x, Festival.OLD_AT.z - from.z);
    // hopping toward the heap, then turned to the heap and the grid (in profile to the camera)
    const turned = hops.length >= 2 ? Math.min(1, Math.max(0, (t - hops[1] - 0.3) / 0.35)) : 1;
    const yaw = THREE.MathUtils.lerp(face, OLD_YAW, turned * turned * (3 - 2 * turned));
    const base = { t, yaw, look: s.oldLook ?? null, head: { pitch: 0.25 * s.oldNod } };
    if (s.oldPeck > 0.02) {
      this.old.pose({
        ...base,
        pos: st.pos,
        action: 'peck',
        u: 0.5 - 0.5 * Math.cos(Math.PI * s.oldPeck),
        look: s.oldLook ?? null,
      });
    } else poseHop(this.old, st, base);
  }
}

/**
 * The slab's foot (SLAB_FOOT): grass tufts hugging the stone and a soft contact shadow round it, in the festival's
 * local space (`gy` = the ground's height at its centre). The stone's outline at ground level is read off its own
 * geometry, so the tufts stand against the rock wherever it bulges.
 */
function slabFoot(slab: THREE.Mesh, env: THREE.Texture, gy: number): THREE.Group {
  const C = SLAB_FOOT;
  const g = new THREE.Group();
  // ---- the outline: the stone's radius per direction, at the turf's height
  const BINS = 96;
  const rad = new Array<number>(BINS).fill(0);
  const p = slab.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) * slab.scale.y + slab.position.y;
    if (y < -0.1 || y > 0.1) continue;
    const x = p.getX(i) * slab.scale.x;
    const z = p.getZ(i) * slab.scale.z;
    const b = Math.floor(((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * BINS) % BINS;
    rad[b] = Math.max(rad[b], Math.hypot(x, z));
  }
  for (let pass = 0; pass < 3; pass++) for (let b = 0; b < BINS; b++) if (rad[b] === 0) rad[b] = Math.max(rad[(b + 1) % BINS], rad[(b + BINS - 1) % BINS]);
  const outline = (a: number) => {
    const f = ((a / (Math.PI * 2) + 1) % 1) * BINS;
    const i = Math.floor(f) % BINS;
    return THREE.MathUtils.lerp(rad[i], rad[(i + 1) % BINS], f - Math.floor(f));
  };
  const ground = (x: number, z: number) => groundY(FEST_XZ.x + x, FEST_XZ.z + z) - gy;
  // ---- the tufts: blades as the hill's (a quadratic curve up and over, tapered, a rounded normal)
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const hgt: number[] = [];
  const idx: number[] = [];
  const SEG = 5;
  const root = [0.01, 0.016, 0.01];
  const mix3 = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
  const sstep = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let i = 0; i < C.n; i++) {
    const a = ((i + h1(i * 7.7)) / C.n) * Math.PI * 2;
    // (the camera's side is +z)
    if (Math.sin(a) > C.near) continue;
    const tall = 0.55 + 0.9 * h1(i * 3.9 + 2);
    for (let j = 0; j < C.blades; j++) {
      const s = i * 31 + j;
      const seed = h1(s * 1.37 + 0.5);
      const aj = a + (h1(s * 2.3) - 0.5) * 0.05;
      const r = outline(aj) + 0.012 + C.out * h1(s * 5.1) * h1(s * 6.7);
      const bx = Math.cos(aj) * r;
      const bz = Math.sin(aj) * r;
      const H = THREE.MathUtils.lerp(C.h[0], C.h[1], seed * seed) * Math.min(1.25, tall);
      // away from the stone, with its own turn
      const oa = aj + (h1(s * 9.1) - 0.5) * 1.6;
      const dir = V(Math.cos(oa), 0, Math.sin(oa));
      const leanA = 0.12 + C.lean * h1(s * 4.3);
      const p0 = V(bx, ground(bx, bz) - 0.01, bz);
      const p2 = p0.clone().add(V(0, Math.cos(leanA) * H, 0)).addScaledVector(dir, Math.sin(leanA) * H * 1.1);
      const p1 = p0.clone().add(V(0, H * 0.55, 0)).add(V((p2.x - p0.x) * 0.25, 0, (p2.z - p0.z) * 0.25));
      const ry = h1(s * 8.3) * Math.PI * 2;
      const S0 = V(-Math.sin(ry), 0, Math.cos(ry));
      const mid = mix3([0.045, 0.068, 0.04], [0.062, 0.08, 0.045], seed);
      const tip = mix3([0.115, 0.118, 0.08], [0.15, 0.14, 0.095], (seed * 5.3) % 1);
      const wv0 = C.w * (0.7 + 0.6 * ((seed * 3.7) % 1));
      const base = pos.length / 3;
      for (let k = 0; k <= SEG; k++) {
        const v = k / SEG;
        const iv = 1 - v;
        const c = p0.clone().multiplyScalar(iv * iv).addScaledVector(p1, 2 * iv * v).addScaledVector(p2, v * v);
        const T = p1.clone().sub(p0).multiplyScalar(2 * iv).addScaledVector(p2.clone().sub(p1), 2 * v).normalize();
        const S = S0.clone().addScaledVector(T, -S0.dot(T)).normalize();
        const N = new THREE.Vector3().crossVectors(S, T).normalize();
        const wv = wv0 * Math.pow(Math.max(1 - v, 0), 0.65);
        let cc = mix3(root, mid, sstep(0, 0.35, v));
        cc = mix3(cc, tip, sstep(0.55, 1, v) * 0.7).map((x) => x * 0.9);
        for (const x of [-0.5, 0.5]) {
          pos.push(c.x + S.x * x * wv, c.y + S.y * x * wv, c.z + S.z * x * wv);
          const n = N.clone().addScaledVector(S, x * 1.3).normalize();
          nor.push(n.x, n.y, n.z);
          col.push(cc[0], cc[1], cc[2]);
          hgt.push(v);
        }
        if (k < SEG) idx.push(base + k * 2, base + k * 2 + 1, base + k * 2 + 2, base + k * 2 + 1, base + k * 2 + 3, base + k * 2 + 2);
      }
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  tg.setAttribute('aH', new THREE.Float32BufferAttribute(hgt, 1));
  tg.setIndex(idx);
  const tm = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
  // the hill's blades are dew-wet toward the tips and let the moon through (cn-world grassMaterial): the same two terms
  tm.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH; varying float vTuftH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTuftH = aH;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTuftH;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.55, 0.28, smoothstep(0.3, 1.0, vTuftH));')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         #if NUM_DIR_LIGHTS > 0
           {
             vec3 Ld = directionalLights[0].direction;
             float back = pow(saturate(dot(-geometryViewDir, Ld)), 6.0);
             float wrap = saturate(dot(-normal, Ld)*0.5 + 0.5);
             vec3 tcol = vec3(0.5, 0.66, 0.38) * diffuseColor.rgb * 2.4;
             reflectedLight.directDiffuse += directionalLights[0].color * tcol * (back*1.2 + wrap*0.05) * smoothstep(0.15, 0.85, vTuftH);
           }
         #endif`,
      );
  };
  tm.customProgramCacheKey = () => 'cn-slab-tufts';
  const tufts = new THREE.Mesh(tg, tm);
  tufts.receiveShadow = true;
  tufts.frustumCulled = false;
  g.add(tufts);
  // ---- the contact shadow: a soft dark band on the ground round the foot
  const RA = 120;
  const RR = 6;
  const sp: number[] = [];
  const sa: number[] = [];
  const si: number[] = [];
  for (let i = 0; i <= RA; i++) {
    const a = (i / RA) * Math.PI * 2;
    const r0 = outline(a);
    for (let k = 0; k <= RR; k++) {
      const u = k / RR;
      const r = r0 - 0.1 + (C.reach + 0.1) * u;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      sp.push(x, ground(x, z) + C.lift, z);
      const o = Math.max(0, (r - r0) / C.reach);
      sa.push(C.k * (1 - o) * (1 - o));
    }
  }
  for (let i = 0; i < RA; i++) for (let k = 0; k < RR; k++) {
    const a0 = i * (RR + 1) + k;
    const a1 = a0 + RR + 1;
    si.push(a0, a1, a0 + 1, a1, a1 + 1, a0 + 1);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('aA', new THREE.Float32BufferAttribute(sa, 1));
  sg.setIndex(si);
  const shade = new THREE.Mesh(
    sg,
    new THREE.ShaderMaterial({
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, vA); }',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  shade.frustumCulled = false;
  g.add(shade);
  return g;
}
