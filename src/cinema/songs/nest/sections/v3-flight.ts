import * as THREE from 'three';
import { groundY } from '../../../heroes/cn-world.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { River, Wind, V, boulderGeometry } from './v3-set.ts';
import { CN } from '../palette.ts';

/**
 * VERSE 3 · the parting (builder D): two birds read the same wind, lift off
 * together from the hill's crest, and part: one to the river, one home.
 * (Ch. 1: smarter people agree more about traffic, but one drives to the park
 * and the other to the theatre.) On builder A's world (heroes/cn-world.ts).
 *
 *   PERCH                 the stone on the crest where the two birds sit (world)
 *   RIVER_AT / HOME_AT    where each one lands (world): a stone on the river's bank,
 *                         the rim of a lit nest on the hillside
 *   Parting               the river (moonlit water), the home nest (a warm correct nest),
 *                         the wind streaks
 *   flightPos(who, u, t)  a bird's world position along its flight (u: 0 perch → 1 landed),
 *                         and flightDir (its heading)
 */

const gy = (x: number, z: number) => groundY(x, z);
/** the boulder the two birds perch on: its top, clear of the long grass */
export const PERCH_TOP = 0.52;
export const PERCH = V(0.4, gy(0.4, 0.9) + PERCH_TOP, 0.9);
/** the river: a stream that winds down the -z slope into the valley (control points, world x/z) */
export const RIVER_PTS: [number, number][] = [
  [-28, 3],
  [-19, -2],
  [-13, -6.5],
  [-9.6, -11],
  [-7.6, -17],
  [-5, -27],
  [-1, -40],
  [5, -56],
];
/** the water's surface sits this high above the turf (level with the grass tops: a stream between grassy banks) */
export const RIVER_LIFT = 0.38;
/** how bright home's warm pool of light is on the grass */
export const HOME_LIGHT = 4;
/** the river's width (m) */
export const RIVER_W = 2.6;
/** where she lands: a stone on the river's bank */
export const RIVER_ROCK = 0.4;
export const RIVER_AT = V(-8.3, gy(-8.3, -10.6) + RIVER_ROCK, -10.6);
/** the home nest, warm on the hillside to the right (on a low rock above the grass) */
export const HOME_ROCK = 0.36;
export const HOME_AT = V(2.6, gy(2.6, -11.5) + HOME_ROCK, -11.5);
/** the two flights share their first part (side by side, up into the wind, toward -x) and split here */
export const SPLIT = V(PERCH.x - 2.2, PERCH.y + 1.0, PERCH.z - 2.6);
/** on the boulder they stand in profile, both facing into the wind (it blows from -x toward +x: east) */
export const PERCH_SPOT = { her: V(-0.2, 0, 0.08), him: V(0.2, 0, -0.08) };

export type Who = 'him' | 'her';
/** the lift-off, then each bird's own way (control points) */
function course(who: Who): THREE.Vector3[] {
  const off = PERCH_SPOT[who];
  const p0 = PERCH.clone().add(off);
  const up = PERCH.clone().add(V(-0.9 + off.x, 0.75, -1.0 + off.z * 2));
  const split = SPLIT.clone().add(V(off.x * 1.2, 0, off.z * 2));
  if (who === 'her') {
    const end = RIVER_AT.clone();
    return [p0, up, split, V(-4.4, end.y + 1.9, -5.4), V(-6.9, end.y + 1.3, -8.4), V(-8.0, end.y + 0.45, -10.0), end];
  }
  const end = HOME_AT.clone().add(V(-0.16, 0.05, 0.14));
  return [p0, up, split, V(-0.6, PERCH.y + 1.1, -5.8), V(1.5, end.y + 0.8, -9.4), V(2.4, end.y + 0.3, -11.0), end];
}
const COURSES = {
  him: new THREE.CatmullRomCurve3(course('him'), false, 'centripetal'),
  her: new THREE.CatmullRomCurve3(course('her'), false, 'centripetal'),
};
/** a bird's position along its course (u: 0 perched → 1 landed, by distance flown, so a trail's head matches it) */
export function flightPos(who: Who, u: number) {
  return COURSES[who].getPointAt(Math.max(0, Math.min(1, u)));
}
/** how far along each course (by distance) the split point is */
export const SPLIT_U: Record<Who, number> = (() => {
  const out = { him: 0, her: 0 } as Record<Who, number>;
  for (const who of ['him', 'her'] as Who[]) {
    const sp = SPLIT.clone().add(V(PERCH_SPOT[who].x * 1.2, 0, PERCH_SPOT[who].z * 2));
    let best = 1e9;
    for (let i = 0; i <= 400; i++) {
      const d = COURSES[who].getPointAt(i / 400).distanceTo(sp);
      if (d < best) {
        best = d;
        out[who] = i / 400;
      }
    }
  }
  return out;
})();
export function flightDir(who: Who, u: number) {
  const a = flightPos(who, Math.max(0, u - 0.01));
  const b = flightPos(who, Math.min(1, u + 0.01));
  return b.sub(a).normalize();
}
/** the whole course (for its trail) */
export function coursePoints(who: Who, n = 60) {
  return Array.from({ length: n + 1 }, (_, i) => flightPos(who, i / n));
}

export class Parting {
  readonly group = new THREE.Group();
  readonly river: River;
  readonly home: Nest;
  readonly perch: THREE.Mesh;
  readonly wind: Wind;
  readonly homeLight: THREE.PointLight;
  readonly homeRock: THREE.Mesh;
  readonly riverRock: THREE.Mesh;
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture, perchGeo: THREE.BufferGeometry, perchMat: THREE.Material) {
    // the stream: lies on the slope, a little above the turf
    const pts = RIVER_PTS.map(([x, z]) => V(x, gy(x, z) + RIVER_LIFT, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.river = new River(curve, RIVER_W, 260);
    this.river.mesh.renderOrder = 1;
    this.group.add(this.river.mesh);
    // home: a correct nest of 11, lit warm, on the hillside
    this.home = new Nest({ n: 11, env, layout: 'nest', rim: true, light: true, seed: 11.7 });
    this.home.group.position.copy(HOME_AT);
    this.group.add(this.home.group);
    this.riverRock = new THREE.Mesh(boulderGeometry(5.1), perchMat);
    this.riverRock.position.copy(RIVER_AT).add(V(0, -RIVER_ROCK - 0.04, 0));
    this.riverRock.scale.set(0.32, RIVER_ROCK + 0.04, 0.28);
    this.riverRock.castShadow = this.riverRock.receiveShadow = true;
    this.group.add(this.riverRock);
    this.homeRock = new THREE.Mesh(boulderGeometry(3.3), perchMat);
    this.homeRock.position.copy(HOME_AT).add(V(0, -HOME_ROCK - 0.04, 0));
    this.homeRock.scale.set(0.42, HOME_ROCK + 0.04, 0.36);
    this.homeRock.castShadow = this.homeRock.receiveShadow = true;
    this.group.add(this.homeRock);
    // its light on the grass round it (home is a warm place)
    this.homeLight = new THREE.PointLight(new THREE.Color(CN.ember), 0, 7, 1.6);
    this.homeLight.position.copy(HOME_AT).add(V(0, 0.35, 0));
    this.group.add(this.homeLight);
    // the perch stone on the crest
    this.perch = new THREE.Mesh(perchGeo, perchMat);
    this.perch.position.copy(PERCH).add(V(0, -0.3, 0));
    this.perch.scale.set(0.5, 0.5, 0.36);
    this.perch.castShadow = true;
    this.perch.receiveShadow = true;
    this.group.add(this.perch);
    // the wind, drawn: from the -x side across the crest toward +x (it blows east)
    this.wind = new Wind(30, 80);
    this.wind.u.uFrom.value.set(-7, PERCH.y + 0.7, -2.2);
    this.wind.u.uTo.value.set(7, PERCH.y + 1.4, -4.2);
    this.wind.u.uSpan.value.set(3.2, 1.6, 0);
    this.wind.u.uWidth.value = 0.0035;
    this.group.add(this.wind.mesh);
    this.ready = this.home.ready;
  }
  update(t: number, o: { wind: number; homeGlow: number; moonDir: THREE.Vector3 }) {
    this.river.update(t, o.moonDir);
    this.home.update({ t, glow: o.homeGlow, cool: 1 });
    this.homeLight.intensity = HOME_LIGHT * o.homeGlow;
    this.wind.update(t, o.wind);
  }
}
