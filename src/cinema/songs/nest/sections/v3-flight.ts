import * as THREE from 'three';
import { groundY } from '../../../heroes/cn-world.ts';
import { Nest } from '../../../heroes/cn-nest.ts';
import { River, Wind, V, boulderGeometry, BOULDER_CROWN, stoneMaterial, h1 } from './v3-set.ts';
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
/** the two flights share their first part (side by side, up into the wind, toward -x) and split here */
export const SPLIT = V(PERCH.x - 2.2, PERCH.y + 1.0, PERCH.z - 2.6);
/**
 * The parting's layout, seen from behind the split (shot E): both destinations lie DEST_AHEAD metres
 * ahead along PART_DIR, DEST_SIDE metres either side of it, so the V of the two flights fits a long
 * lens with the river (left) and home (right) both in frame.
 */
export const PART_DIR = V(-0.11, 0, -0.99).normalize();
const PART_RIGHT = V(-PART_DIR.z, 0, PART_DIR.x);
export const DEST_AHEAD = 5.6;
export const DEST_SIDE = 2.0;
const ahead = (d: number, side: number) => SPLIT.clone().addScaledVector(PART_DIR, d).addScaledVector(PART_RIGHT, side);
/** where she lands: a stone on the river's near bank */
export const RIVER_ROCK = 0.3;
const rv = ahead(DEST_AHEAD, -DEST_SIDE);
export const RIVER_AT = V(rv.x, gy(rv.x, rv.z) + RIVER_ROCK, rv.z);
/** the home nest, warm on the hillside to the right (on a low rock above the grass) */
export const HOME_ROCK = 0.3;
const hm = ahead(DEST_AHEAD + 0.4, DEST_SIDE + 0.2);
export const HOME_AT = V(hm.x, gy(hm.x, hm.z) + HOME_ROCK, hm.z);
/** the river: a stream that winds down the -z slope into the valley, passing just beyond her stone (world x/z) */
export const RIVER_PTS: [number, number][] = (() => {
  // the centreline runs 1.5 m beyond the stone (away from the split), across the line of sight
  const c = RIVER_AT.clone().addScaledVector(PART_DIR, 0.9).addScaledVector(PART_RIGHT, -1.2);
  return [
    [c.x - 20, c.z + 13],
    [c.x - 12, c.z + 8],
    [c.x - 5, c.z + 3.5],
    [c.x, c.z],
    [c.x + 2.5, c.z - 5],
    [c.x + 4.5, c.z - 14],
    [c.x + 8, c.z - 28],
    [c.x + 13, c.z - 44],
  ];
})();
/** the water's surface sits this high over the ground at every point of it, in a bed the grass leaves open (the world's
 *  `channel`, from River.channel(): no blades in the water, the lip's blades leaning out over it), so the turf forms its
 *  banks. It was 0.38, level with the grass tops: a glossy ribbon laid on top of the grass (critic-l w2 #2) */
export const RIVER_LIFT = 0.04;
/** how much of the water's half width the grass leaves open (< 1: the bank's blades overhang its edges) */
export const RIVER_OPEN = 0.85;
/** how bright home's warm pool of light is on the grass */
export const HOME_LIGHT = 4;
/** the river's width (m) */
export const RIVER_W = 2.4;
/** on the boulder they stand in profile, both facing into the wind (it blows from -x toward +x: east) */
export const PERCH_SPOT = { her: V(-0.2, 0, 0.08), him: V(0.2, 0, -0.08) };
/**
 * D's perch stone (sweep 7): with the moon behind it, its face toward the lens was one black mass under the lyric. Now
 * it is v3-set's weathered rock plus the open sky's soft fill (`sky`: its shoulders catch the sky, its belly falls into
 * shade toward the turf), the moonlit meadow's bounce on the face toward the lens (`bounce`, world +z), damp moss at its
 * foot (`moss`: how far up it reaches, m above the turf; `mossK` how green-dark), a few weathered fissures (`crack`: how much darker at a fissure's heart, `crackW` its
 * width, m; `crackCell` the fracture network's cell size, m), pale crustose lichen on the faces (`lichen`), weathering streaks down from the crown (`streak`) and a drier coat (`coat`, `spec`: the crown's moon sheen was one white smear). The river's and home's rocks
 * (shot E) keep the plain stone. Look-dev: `?cnperch=sky=0;bounce=0;mossK=0;crack=0;lichen=0;streak=0;coat=0.15;spec=1;facets=0` = before.
 */
export const PERCH_LOOK: Record<string, number> = { sky: 1.2, bounce: 1.4, moss: 0.14, mossK: 0.7, crack: 0.35, crackW: 0.012, crackCell: 0.3, lichen: 0.8, streak: 0.3, coat: 0.04, spec: 0.55, facets: 1 };
/** the sky's fill and the meadow's bounce at `sky` 1, `bounce` 1 (linear radiance × albedo; as the ledge's, v3-ledge.ts) */
const PERCH_SKY = [0.15, 0.19, 0.3];
const PERCH_BOUNCE = [0.1, 0.12, 0.1];
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cnperch') : null;
  if (q) for (const kv of q.split(';')) if (kv.split('=')[0] in PERCH_LOOK) PERCH_LOOK[kv.split('=')[0]] = Number(kv.split('=')[1]);
}
/**
 * D's perch shape: the field boulder with a few fracture faces round its sides (a glacial erratic's broken planes; it
 * was a smooth egg), the crown where the birds stand left whole. `n` planes round it, each cutting `depth` [min, max]
 * in from the stone's furthest point that way (unit boulder space), tilted up or down by up to `tilt`; the cut fades
 * out over `keep` [from, to] of the height so the crown never moves. `?cnperch=facets=0` = before.
 */
const PERCH_FACETS = { n: 7, depth: [0.05, 0.14], tilt: 0.35, keep: [0.68, 0.9] };
export function perchGeometry() {
  const g = boulderGeometry(7.7, 12);
  if (!PERCH_LOOK.facets) return g;
  const p = g.attributes.position as THREE.BufferAttribute;
  const c = V(0, 0.5, 0);
  const v = new THREE.Vector3();
  const F = PERCH_FACETS;
  const planes = Array.from({ length: F.n }, (_, i) => {
    const a = (i / F.n) * Math.PI * 2 + 0.6 * (h1(i * 3.1 + 0.7) - 0.5);
    const nrm = V(Math.cos(a), F.tilt * (2 * h1(i * 5.3 + 1.1) - 1), Math.sin(a)).normalize();
    let mx = 0;
    for (let k = 0; k < p.count; k++) mx = Math.max(mx, v.fromBufferAttribute(p, k).sub(c).dot(nrm));
    return { nrm, d: mx - THREE.MathUtils.lerp(F.depth[0], F.depth[1], h1(i * 7.7 + 2.3)) };
  });
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k);
    const w = 1 - THREE.MathUtils.smoothstep(v.y, F.keep[0], F.keep[1]);
    for (const pl of planes) {
      const s = v.clone().sub(c).dot(pl.nrm) - pl.d;
      if (s > 0) v.addScaledVector(pl.nrm, -s * w);
    }
    p.setXYZ(k, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** the perch's stone (PERCH_LOOK); footY: the turf's height in the stone's own frame (metres above its origin) */
export function perchMaterial(env: THREE.Texture, footY: number) {
  const L = PERCH_LOOK;
  const m = stoneMaterial(env, '#5e5952', 0.78, 2.6, 1);
  m.clearcoat = L.coat;
  m.specularIntensity = L.spec;
  const base = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uSky = { value: new THREE.Vector3(...PERCH_SKY).multiplyScalar(L.sky) };
    sh.uniforms.uBounce = { value: new THREE.Vector3(...PERCH_BOUNCE).multiplyScalar(L.bounce) };
    sh.uniforms.uFoot = { value: footY };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSky, uBounce; uniform float uFoot;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           // weathered fissures: the joints of a fracture network (a jittered cell pattern's edges, ~${L.crackCell} m cells),
           // only some of them open (a slow noise picks which), so short broken cracks, never loops
           float crack = 0.0;
           {
             vec3 x = vSO / ${L.crackCell.toFixed(3)} + 0.25 * vec3(v3n(vSO * 9.0), v3n(vSO * 9.0 + 4.1), v3n(vSO * 9.0 + 8.3));
             vec3 ci = floor(x), cf = fract(x);
             float d1 = 8.0, d2 = 8.0;
             for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
               vec3 g = vec3(float(a), float(b), float(c));
               vec3 o = vec3(v3h(ci + g), v3h(ci + g + 17.3), v3h(ci + g + 41.9));
               float d = length(g + o - cf);
               if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
             }
             crack = (1.0 - smoothstep(0.0, ${L.crackW.toFixed(4)} / ${L.crackCell.toFixed(3)}, d2 - d1)) * smoothstep(0.5, 0.68, v3n(vSO * 2.6 + 9.1));
           }
           diffuseColor.rgb *= 1.0 - ${L.crack.toFixed(3)} * crack;
           // damp moss where the stone meets the turf
           float moss = (1.0 - smoothstep(uFoot + 0.02, uFoot + ${Math.max(0.03, L.moss).toFixed(3)}, vSO.y)) * (0.6 + 0.4 * v3n(vSO * 14.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.065, 0.035), moss * ${L.mossK.toFixed(3)});
           // crustose lichen: pale grey-green rosettes on the faces
           float lr = smoothstep(0.6, 0.66, v3f(vSO * 7.0 + vec3(1.3, 4.1, 0.2))) * (0.7 + 0.3 * v3n(vSO * 60.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.45, 1.5, 1.3) + vec3(0.012, 0.014, 0.01), lr * ${L.lichen.toFixed(3)});
           // weathering streaks running down the faces from the crown
           float sx = vSO.x * 7.0 + 0.6 * v3n(vec3(vSO.x * 3.0, vSO.y * 4.0, 2.2));
           float st = smoothstep(0.62, 0.88, v3n(vec3(sx, vSO.y * 0.9, 3.7))) * smoothstep(uFoot + 0.15, uFoot + 0.45, vSO.y);
           diffuseColor.rgb *= 1.0 - ${L.streak.toFixed(3)} * st;
         }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           vec3 nW = inverseTransformDirection(normal, viewMatrix);
           // the open sky's fill: strongest on what looks up, a little on the faces, none from below
           reflectedLight.indirectDiffuse += diffuseColor.rgb * uSky * (0.32 + 0.68 * clamp(nW.y, 0.0, 1.0)) * (0.55 + 0.45 * clamp(nW.y + 1.0, 0.0, 1.0));
           // the moonlit meadow's bounce on the face toward the lens (+z)
           reflectedLight.indirectDiffuse += diffuseColor.rgb * uBounce * clamp(nW.z, 0.0, 1.0) * (1.0 - clamp(abs(nW.y), 0.0, 1.0));
         }`,
      );
  };
  m.customProgramCacheKey = () => 'cn-v3-perch';
  return m;
}

export type Who = 'him' | 'her';
/** "and still they part" (sweep 10 r3 critic #9): the two climbs used to run side by side to the split, so on "part"
 *  the picture said "together". Each course now opens away from the other from the lift-off: the climb's control
 *  point `up` and the split point `split` are pushed this far (m) to its own side, square to the climb (her left, to
 *  the river; him right, to home), so by "part" they are visibly drawing apart. `?cnpart=0` = side by side, before */
export const PART_OPEN = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnpart') === '0') ? { up: 0, split: 0 } : { up: 0.1, split: 0.22 };
const CLIMB = SPLIT.clone().sub(PERCH);
const CLIMB_RIGHT = V(-CLIMB.z, 0, CLIMB.x).normalize();
const sideOf = (who: Who) => (who === 'her' ? -1 : 1);
/** the unit vector to a bird's own side, square to the climb (her left, to the river; him right, to home) */
export const partSide = (who: Who) => CLIMB_RIGHT.clone().multiplyScalar(sideOf(who));
/** where a bird's course meets the split (its own side of SPLIT) */
const splitOf = (who: Who) => SPLIT.clone().add(V(PERCH_SPOT[who].x * 1.2, 0, PERCH_SPOT[who].z * 2)).addScaledVector(CLIMB_RIGHT, sideOf(who) * PART_OPEN.split);
/** the lift-off, then each bird's own way (control points): a gentle arc from the split down to its place */
function course(who: Who): THREE.Vector3[] {
  const off = PERCH_SPOT[who];
  const p0 = PERCH.clone().add(off);
  const up = PERCH.clone().add(V(-0.9 + off.x, 0.75, -1.0 + off.z * 2)).addScaledVector(CLIMB_RIGHT, sideOf(who) * PART_OPEN.up);
  const split = splitOf(who);
  const end = who === 'her' ? RIVER_AT.clone() : HOME_AT.clone().add(V(-0.16, 0.05, 0.14));
  const mid = split.clone().lerp(end, 0.45);
  mid.y = THREE.MathUtils.lerp(split.y, end.y, 0.3) + 0.15;
  const near = end.clone().lerp(split, 0.18);
  near.y = end.y + 0.55;
  const last = end.clone().lerp(split, 0.05);
  last.y = end.y + 0.18;
  return [p0, up, split, mid, near, last, end];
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
    const sp = splitOf(who);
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
  /** the river's course for the grass (cn-world `channel`): the bed it lies in */
  readonly channel: [number, number, number][];
  readonly home: Nest;
  readonly perch: THREE.Mesh;
  readonly wind: Wind;
  readonly homeLight: THREE.PointLight;
  readonly homeRock: THREE.Mesh;
  readonly riverRock: THREE.Mesh;
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture, perchMat: THREE.Material) {
    // the stream: lies on the slope, a little above the turf
    const pts = RIVER_PTS.map(([x, z]) => V(x, gy(x, z) + RIVER_LIFT, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.river = new River(curve, RIVER_W, 260, { ground: gy, lift: RIVER_LIFT });
    this.channel = this.river.channel(32, RIVER_OPEN);
    this.river.mesh.renderOrder = 1;
    this.group.add(this.river.mesh);
    // home: a correct nest of 11, lit warm, on the hillside
    this.home = new Nest({ n: 11, env, layout: 'nest', rim: true, light: true, seed: 11.7 });
    this.home.group.position.copy(HOME_AT);
    this.group.add(this.home.group);
    this.riverRock = new THREE.Mesh(boulderGeometry(5.1), perchMat);
    this.riverRock.scale.set(0.34, (RIVER_ROCK + 0.04) / BOULDER_CROWN, 0.3);
    this.riverRock.position.copy(RIVER_AT).add(V(0, -this.riverRock.scale.y * BOULDER_CROWN, 0));
    this.riverRock.castShadow = this.riverRock.receiveShadow = true;
    this.group.add(this.riverRock);
    this.homeRock = new THREE.Mesh(boulderGeometry(3.3), perchMat);
    this.homeRock.scale.set(0.36, (HOME_ROCK + 0.04) / BOULDER_CROWN, 0.32);
    this.homeRock.position.copy(HOME_AT).add(V(0, -this.homeRock.scale.y * BOULDER_CROWN, 0));
    this.homeRock.castShadow = this.homeRock.receiveShadow = true;
    this.group.add(this.homeRock);
    // its light on the grass round it (home is a warm place)
    this.homeLight = new THREE.PointLight(new THREE.Color(CN.ember), 0, 7, 1.6);
    this.homeLight.position.copy(HOME_AT).add(V(0, 0.35, 0));
    this.group.add(this.homeLight);
    // the perch stone on the crest
    this.perch = new THREE.Mesh(perchGeometry());
    this.perch.scale.set(0.52, (PERCH_TOP + 0.06) / BOULDER_CROWN, 0.4);
    this.perch.position.copy(PERCH).add(V(0, -this.perch.scale.y * BOULDER_CROWN, 0));
    this.perch.material = perchMaterial(env, gy(PERCH.x, PERCH.z) - this.perch.position.y);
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
