import * as THREE from 'three';
import { groundY } from '../../../heroes/cn-world.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { CN } from '../palette.ts';
import { Embers, slabGeometry, boulderGeometry, BOULDER_CROWN, stoneMaterial, V, h1 } from './v3-set.ts';
import { Bird, Flock, type BirdPose } from '../../../heroes/cn-birds.ts';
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
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>) {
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
    this.crowd = new Flock(this.spots.length, { env });
    // the wise old bird (greyer): walks in from the plinth's right end to beside the heap
    this.old = new Bird('elder', { env, seed: 99 });
    // parent the birds only once they've loaded (cn-birds stands its feet on y = 0 in world space)
    this.ready = Promise.all([this.nest.ready, this.crowd.ready, this.old.ready]).then(() => {
      this.group.add(this.crowd.group, this.old.group);
    });
    void CN;
  }

  nestWorld() {
    return this.nest.centreWorld();
  }
  gridCentreWorld() {
    return this.nest.rowWorld(3, GRID, GAP, GRID_AT);
  }
  gridStoneWorld(i: number) {
    return this.nest.gridWorld(i, GRID, GAP, GRID_AT);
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
    const look = this.nest.centreWorld().add(V(0, 0.35, 0));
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
