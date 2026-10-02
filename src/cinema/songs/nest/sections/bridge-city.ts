import * as THREE from 'three';
import { CN } from '../palette.ts';

/**
 * THE WARM HUMAN CONSTELLATION, "their nest" (bridge, builder E; re-used by
 * builder C's final chorus). The birds' stars re-form into a little town of
 * people drawn as a constellation: a horizon, a family holding hands (the
 * child hops on "happy"), a child flying a kite ("free"), a small heart over
 * the family ("loved"), and a house whose windows light up ("safe at home").
 * It glows warm like a correct nest. It has 43 stars (a prime: to the birds,
 * a correct nest; never labelled).
 *
 * Also here: MindPattern, the grown mind's own blue pattern (a branching
 * lattice of Cherenkov points), which overlays the city and doesn't match.
 *
 * Both are rigid objects you place on your sky. Stars are lens-aware point
 * sprites (they defocus into bokeh with cin.lensUniforms, never split into
 * sub-frame copies); lines are thin camera-facing ribbons in design pixels.
 *
 * API (pure functions of the params you pass; call update() every sub-frame):
 *   const city = new CityConstellation(cin.lensUniforms);  group.add(city.group)
 *   city.place(center, facing, size, up?)  centre (world), the direction it faces (toward the viewer),
 *                                          its width in world units, its up vector (default +y)
 *   city.update({
 *     t,                      // seconds (twinkle, the kite's flutter, the child's hop)
 *     reveal: 1 | { ground, family, kite, heart, home },  // 0..1 each: stars fly in from the sky, then lines draw
 *     hop: 0..1,              // the child's hop (optional; bridge drives it on "happy")
 *     glow: 0..1,             // the warm nest glow behind it (default 1)
 *     vis: 0..1,              // overall fade (default 1)
 *     star: 1, line: 1,       // intensity multipliers
 *   })
 *   city.bounds()   world-space bounding Sphere (route your trail around it: it never touches)
 *   city.stars()    world positions of the 43 stars (after the last update)
 *   CITY_W, CITY_H  the drawing's local size (width 2.2, height 1.0) before place()'s scale
 *
 *   const mind = new MindPattern(cin.lensUniforms);  group.add(mind.group)
 *   mind.place(center, facing, size, up?)   same as above
 *   mind.update({ t, reveal: 0..1, vis, offset: Vector2 (local units), spin: radians })
 */

export const CITY_W = 2.2;
export const CITY_H = 1.0;

type V2 = [number, number];
export type CityGroup = 'ground' | 'family' | 'kite' | 'heart' | 'home';
export const CITY_GROUPS: CityGroup[] = ['ground', 'family', 'kite', 'heart', 'home'];

interface Vtx {
  p: V2;
  g: CityGroup;
  /** draw a star sprite here (43 of them) */
  star: boolean;
  /** brightness 0..1 */
  b: number;
  /** moves with the hop */
  hop?: boolean;
  /** flutters with the kite */
  kite?: boolean;
}

const hashJS = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// ------------------------------------------------------------------ the drawing
// local units: x in [-1.1, 1.1], y in [-0.45, 0.55]; the ground runs along y ≈ -0.42
const V: Vtx[] = [];
const E: [number, number][] = [];
/** head rings: centre vertex index, radius */
const RINGS: { c: number; r: number; g: CityGroup }[] = [];
const vx = (x: number, y: number, g: CityGroup, star = true, b = 0.5, extra: Partial<Vtx> = {}) => {
  V.push({ p: [x, y], g, star, b, ...extra });
  return V.length - 1;
};
const line = (...ids: number[]) => {
  for (let i = 0; i + 1 < ids.length; i++) E.push([ids[i], ids[i + 1]]);
};

// the horizon (7 stars), on "nest"
{
  const xs = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05];
  const ys = [-0.4, -0.43, -0.41, -0.44, -0.42, -0.4, -0.43];
  const ids = xs.map((x, i) => vx(x, ys[i], 'ground', true, 0.35 + 0.3 * hashJS(i + 3)));
  line(...ids);
}
// a figure: head ring + neck + hips + two feet + two hands; returns ids
function figure(x: number, s: number, g: CityGroup, o: { hop?: boolean; handL?: number; handR?: number; armUp?: boolean } = {}) {
  const head = vx(x, -0.42 + 0.4 * s, g, false, 0, { hop: o.hop });
  const neck = vx(x, -0.42 + 0.34 * s, g, true, 0.7, { hop: o.hop });
  const hips = vx(x, -0.42 + 0.16 * s, g, true, 0.5, { hop: o.hop });
  const fL = vx(x - 0.05 * s, -0.42, g, true, 0.45, { hop: o.hop });
  const fR = vx(x + 0.05 * s, -0.42, g, true, 0.45, { hop: o.hop });
  const hL = o.handL ?? vx(x - 0.09 * s, -0.42 + 0.21 * s, g, true, 0.55, { hop: o.hop });
  const hR = o.handR ?? (o.armUp ? vx(x + 0.08 * s, -0.42 + 0.44 * s, g, true, 0.75) : vx(x + 0.09 * s, -0.42 + 0.21 * s, g, true, 0.55, { hop: o.hop }));
  RINGS.push({ c: head, r: 0.055 * s, g });
  line(neck, hips);
  line(hips, fL);
  line(hips, fR);
  line(hL, neck, hR);
  return { head, neck, hips, fL, fR, hL, hR };
}
// the family, on "happy people": two grown-ups and a child between them, holding hands
const A1 = figure(-0.22, 1.0, 'family');
const C1 = figure(-0.04, 0.62, 'family', { hop: true, handL: A1.hR });
const A2 = figure(0.13, 0.98, 'family', { handL: C1.hR });
// the second child and the kite, on "free"
const K = figure(0.52, 0.64, 'kite', { armUp: true });
{
  // the string: a gentle sag from the hand to the kite (no stars along it)
  const kx = 0.93;
  const ky = 0.36;
  const hand = V[K.hR].p;
  const n = 7;
  let prev = K.hR;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = hand[0] + (kx - hand[0]) * u;
    const y = hand[1] + (ky - 0.08 - hand[1]) * u - Math.sin(u * Math.PI) * 0.06;
    const id = vx(x, y, 'kite', false, 0, { kite: true });
    line(prev, id);
    prev = id;
  }
  // the kite: a diamond with spars, and a tail of bows
  const top = vx(kx, ky + 0.1, 'kite', true, 0.8, { kite: true });
  const rt = vx(kx + 0.065, ky + 0.01, 'kite', true, 0.6, { kite: true });
  const bot = vx(kx, ky - 0.08, 'kite', true, 0.65, { kite: true });
  const lt = vx(kx - 0.065, ky + 0.01, 'kite', true, 0.6, { kite: true });
  line(prev, bot);
  line(top, rt, bot, lt, top);
  line(top, bot);
  line(lt, rt);
  const t1 = vx(kx + 0.03, ky - 0.14, 'kite', true, 0.35, { kite: true });
  const t2 = vx(kx - 0.01, ky - 0.2, 'kite', true, 0.3, { kite: true });
  const t3 = vx(kx + 0.025, ky - 0.26, 'kite', true, 0.3, { kite: true });
  line(bot, t1, t2, t3);
}
// the heart over the family, on "loved"
{
  const cx = -0.04;
  const cy = 0.2;
  const s = 0.0052;
  const pts: number[] = [];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(a), 3);
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    // stars on the two lobes and the point
    const isStar = i === 3 || i === 13 || i === 8;
    pts.push(vx(cx + x * s, cy + y * s, 'heart', isStar, isStar ? 0.75 : 0));
  }
  line(...pts, pts[0]);
}
// the house and its chimney, on "safe at home"; its windows light up warm
const HOUSE = { x0: -0.95, x1: -0.45, y0: -0.42, y1: -0.14, apex: 0.12 };
{
  const { x0, x1, y0, y1, apex } = HOUSE;
  const xm = (x0 + x1) / 2;
  const bl = vx(x0, y0, 'home', true, 0.55);
  const tl = vx(x0, y1, 'home', true, 0.6);
  const ap = vx(xm, apex, 'home', true, 0.85);
  const tr = vx(x1, y1, 'home', true, 0.6);
  const br = vx(x1, y0, 'home', true, 0.55);
  // eaves overhang
  const el = vx(x0 - 0.04, y1 - 0.03, 'home', false);
  const er = vx(x1 + 0.04, y1 - 0.03, 'home', false);
  line(bl, tl);
  line(el, ap, er);
  line(tr, br);
  // chimney
  // sits on the right roof slope (apex -> right eave)
  const slope = (x: number) => apex + ((x - xm) * (y1 - 0.03 - apex)) / (x1 + 0.04 - xm);
  const c0 = vx(x1 - 0.12, slope(x1 - 0.12), 'home', false);
  const c1 = vx(x1 - 0.12, apex + 0.0, 'home', true, 0.4);
  const c2 = vx(x1 - 0.07, apex + 0.0, 'home', false);
  const c3 = vx(x1 - 0.07, slope(x1 - 0.07), 'home', false);
  line(c0, c1, c2, c3);
  // the door
  const d0 = vx(xm - 0.04, y0, 'home', false);
  const d1 = vx(xm - 0.04, y0 + 0.13, 'home', false);
  const d2 = vx(xm + 0.04, y0 + 0.13, 'home', false);
  const d3 = vx(xm + 0.04, y0, 'home', false);
  line(d0, d1, d2, d3);
}
/** the windows' glows (local centre, half size) */
const WINDOWS: { c: V2; h: V2; g: CityGroup; panes: number }[] = [
  { c: [-0.85, -0.25], h: [0.042, 0.038], g: 'home', panes: 1 },
  { c: [-0.55, -0.25], h: [0.042, 0.038], g: 'home', panes: 1 },
  { c: [-0.7, -0.36], h: [0.032, 0.058], g: 'home', panes: 0 },
];

/** home positions of the stars only (local), in order */
const STAR_IDS = V.map((v, i) => (v.star ? i : -1)).filter((i) => i >= 0);
export const CITY_STAR_COUNT = STAR_IDS.length;

// ------------------------------------------------------------------ shaders
const STAR_VERT = /* glsl */ `
  attribute float aB; attribute float aSeed; attribute float aOn;
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uTime, uSize, uI;
  varying float vA; varying float vSoft; varying float vB; varying float vSpk;
  void main(){
    vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.05, -mv.z);
    float tw = 0.85 + 0.15 * sin(uTime * (1.3 + aSeed * 2.1) + aSeed * 40.0);
    float core = uSize * (0.9 + 1.5 * aB) * uPxH / 1080.0;
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
    float spk = smoothstep(0.55, 0.85, aB);
    float sprite = core * mix(5.0, 11.0, spk);
    float size = max(sprite, coc);
    gl_PointSize = clamp(size, 1.0, 220.0);
    vA = aOn * uI * tw * (0.5 + 1.1 * aB) * clamp((sprite * sprite) / (size * size), 0.02, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vB = core / max(size, 1.0);
    vSpk = spk;
    if(aOn < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const STAR_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform vec3 uHot;
  varying float vA; varying float vSoft; varying float vB; varying float vSpk;
  void main(){
    vec2 c = (gl_PointCoord - 0.5) * 2.0; float r = length(c); if(r > 1.0) discard;
    // in focus: a hot core, a halo and (bright stars) four diffraction spikes; defocused: a bokeh disc
    float k = max(vB, 0.02);
    float core = exp(-pow(r / (k * 0.9), 2.0));
    float halo = exp(-r / (k * 2.2)) * 0.35;
    float spikes = vSpk * (exp(-abs(c.x) / (k * 0.18)) + exp(-abs(c.y) / (k * 0.18))) * (1.0 - smoothstep(0.2, 1.0, r)) * 0.45;
    float focused = core * 2.4 + halo + spikes;
    float disc = 0.85 + 0.15 * smoothstep(0.7, 0.98, r);
    float fall = mix(focused, disc, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    vec3 col = mix(uCol, uHot, clamp(core * 1.2, 0.0, 1.0));
    gl_FragColor = vec4(col * vA * fall, 1.0);
  }`;

/** thin ribbons between two world points, width in design px (short side = 1080) */
const RIB_VERT = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute float aOn; attribute float aW;
  uniform float uPxH, uWidth, uAspect;
  varying float vX; varying float vOn;
  void main(){
    vec4 ca = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
    vec4 cb = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
    vec4 c = mix(ca, cb, position.x);
    vec2 na = ca.xy / max(ca.w, 1e-4), nb = cb.xy / max(cb.w, 1e-4);
    vec2 d = (nb - na) * vec2(uAspect, 1.0);
    float L = length(d);
    vec2 n = L > 1e-6 ? vec2(-d.y, d.x) / L : vec2(0.0, 1.0);
    n.x /= uAspect;
    float w = uWidth * aW * (uPxH / 1080.0) / uPxH * 2.0;
    c.xy += n * position.y * w * c.w;
    gl_Position = c;
    vX = position.y; vOn = aOn;
    if(aOn < 0.002 || ca.w < 0.0 || cb.w < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const RIB_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uI;
  varying float vX; varying float vOn;
  void main(){
    float a = 1.0 - smoothstep(0.35, 1.0, abs(vX));
    gl_FragColor = vec4(uCol * uI * vOn * a, 1.0);
  }`;

const GLOW_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RECT_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform vec3 uDeep; uniform float uI, uPanes; uniform vec2 uHalf; varying vec2 vUv;
  void main(){
    vec2 p = (vUv - 0.5) * 2.0 * (uHalf + 0.06);
    vec2 q = abs(p) - uHalf;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float fill = 1.0 - smoothstep(-0.003, 0.003, d);
    // a lamp-lit room: warmer and deeper toward the bottom, a cross of glazing bars
    float bars = uPanes * (1.0 - smoothstep(0.003, 0.006, abs(p.x))) + uPanes * (1.0 - smoothstep(0.003, 0.006, abs(p.y)));
    vec3 room = mix(uDeep, uCol, smoothstep(-uHalf.y, uHalf.y * 0.8, p.y));
    float halo = exp(-max(d, 0.0) / 0.02) * 0.32;
    gl_FragColor = vec4((room * fill * (1.0 - 0.75 * clamp(bars, 0.0, 1.0)) * 0.9 + uCol * halo) * uI, 1.0);
  }`;
const HAZE_FRAG = /* glsl */ `
  uniform vec3 uCol; uniform float uI; varying vec2 vUv;
  void main(){
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p * vec2(1.0, 1.7));
    gl_FragColor = vec4(uCol * uI * exp(-r * r * 3.2) * 0.045, 1.0);
  }`;

const additive = (m: THREE.ShaderMaterial) => {
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  return m;
};

type LensU = Record<string, THREE.IUniform>;

/** an instanced ribbon set for n segments */
export class Ribbons {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly aA: THREE.InstancedBufferAttribute;
  readonly aB: THREE.InstancedBufferAttribute;
  readonly aOn: THREE.InstancedBufferAttribute;
  readonly aW: THREE.InstancedBufferAttribute;
  constructor(n: number, color: THREE.ColorRepresentation, width: number) {
    const g = new THREE.InstancedBufferGeometry();
    // x along (0..1), y across (-1..1)
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.aOn = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.aW = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
    for (const a of [this.aA, this.aB, this.aOn]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', this.aA);
    g.setAttribute('aB', this.aB);
    g.setAttribute('aOn', this.aOn);
    g.setAttribute('aW', this.aW);
    g.instanceCount = n;
    this.mat = additive(
      new THREE.ShaderMaterial({
        vertexShader: RIB_VERT,
        fragmentShader: RIB_FRAG,
        uniforms: { uCol: { value: new THREE.Color(color) }, uI: { value: 1 }, uWidth: { value: width }, uPxH: { value: 1080 }, uAspect: { value: 16 / 9 } },
      }),
    );
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = (r, _s, cam) => {
      const sz = r.getSize(new THREE.Vector2());
      this.mat.uniforms.uPxH.value = sz.y;
      this.mat.uniforms.uAspect.value = (cam as THREE.PerspectiveCamera).aspect ?? sz.x / sz.y;
    };
  }
  set(i: number, a: THREE.Vector3, b: THREE.Vector3, on: number) {
    this.aA.setXYZ(i, a.x, a.y, a.z);
    this.aB.setXYZ(i, b.x, b.y, b.z);
    this.aOn.setX(i, on);
  }
  flush() {
    this.aA.needsUpdate = true;
    this.aB.needsUpdate = true;
    this.aOn.needsUpdate = true;
  }
}

/** lens-aware star sprites */
export class Stars {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  readonly pos: THREE.BufferAttribute;
  readonly on: THREE.BufferAttribute;
  constructor(lens: LensU, b: number[], color: THREE.ColorRepresentation, hot: THREE.ColorRepresentation, size: number) {
    const n = b.length;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.on = new THREE.BufferAttribute(new Float32Array(n), 1);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.on.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('aOn', this.on);
    g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(b), 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(b.map((_, i) => hashJS(i * 3.7 + 1.1))), 1));
    this.mat = additive(
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: { ...lens, uTime: { value: 0 }, uSize: { value: size }, uI: { value: 1 }, uCol: { value: new THREE.Color(color) }, uHot: { value: new THREE.Color(hot) } },
      }),
    );
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  flush() {
    this.pos.needsUpdate = true;
    this.on.needsUpdate = true;
  }
}

/** a sky object placed by centre / facing / size */
class Placed {
  readonly group = new THREE.Group();
  /** local -> world scale (world units per local unit) */
  scale = 1;
  place(center: THREE.Vector3Like, facing: THREE.Vector3Like, size: number, up: THREE.Vector3Like = { x: 0, y: 1, z: 0 }) {
    this.scale = size / CITY_W;
    const z = new THREE.Vector3(facing.x, facing.y, facing.z).normalize();
    const u = new THREE.Vector3(up.x, up.y, up.z);
    const x = new THREE.Vector3().crossVectors(u, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    this.group.matrixAutoUpdate = true;
    this.group.position.set(center.x, center.y, center.z);
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.group.scale.setScalar(this.scale);
    this.group.updateMatrixWorld(true);
  }
}

export interface CityReveal {
  ground: number;
  family: number;
  kite: number;
  heart: number;
  home: number;
}
export interface CityParams {
  t: number;
  reveal?: number | Partial<CityReveal>;
  hop?: number;
  glow?: number;
  vis?: number;
  star?: number;
  line?: number;
}

export class CityConstellation extends Placed {
  private readonly stars_: Stars;
  private readonly lines: Ribbons;
  private readonly windows: THREE.Mesh[] = [];
  private readonly haze: THREE.Mesh;
  private readonly local: THREE.Vector3[] = V.map(() => new THREE.Vector3());
  private readonly scatter: THREE.Vector3[];
  private readonly worldStars: THREE.Vector3[] = STAR_IDS.map(() => new THREE.Vector3());
  /** segments: the edges plus the head rings (12 segments each) */
  private readonly segs: { a: () => THREE.Vector3; b: () => THREE.Vector3; g: CityGroup; k: number; along: number }[] = [];

  constructor(lens: LensU) {
    super();
    const ember = new THREE.Color(CN.ember);
    this.stars_ = new Stars(lens, STAR_IDS.map((i) => V[i].b), ember.clone().multiplyScalar(1.6), CN.emberHot, 3.2);
    this.group.add(this.stars_.points);
    // where each star starts: an ordinary sky star somewhere around the city
    this.scatter = V.map((_, i) => new THREE.Vector3((hashJS(i * 5.1 + 0.3) - 0.5) * 3.4, (hashJS(i * 7.3 + 1.7) - 0.5) * 2.0, 0));
    // segments
    for (const [a, b] of E) {
      const g = V[a].g === V[b].g ? V[a].g : V[b].g;
      this.segs.push({ a: () => this.local[a], b: () => this.local[b], g, k: this.segs.length, along: 0 });
    }
    for (const ring of RINGS) {
      const N = 12;
      for (let i = 0; i < N; i++) {
        const pa = new THREE.Vector3();
        const pb = new THREE.Vector3();
        const a0 = (i / N) * Math.PI * 2;
        const a1 = ((i + 1) / N) * Math.PI * 2;
        this.segs.push({
          a: () => pa.copy(this.local[ring.c]).add(new THREE.Vector3(Math.sin(a0) * ring.r, Math.cos(a0) * ring.r, 0)),
          b: () => pb.copy(this.local[ring.c]).add(new THREE.Vector3(Math.sin(a1) * ring.r, Math.cos(a1) * ring.r, 0)),
          g: ring.g,
          k: this.segs.length,
          along: i / N,
        });
      }
    }
    this.lines = new Ribbons(this.segs.length, ember.clone().multiplyScalar(0.55), 1.15);
    this.group.add(this.lines.mesh);
    for (const w of WINDOWS) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry((w.h[0] + 0.06) * 2, (w.h[1] + 0.06) * 2),
        additive(
          new THREE.ShaderMaterial({
            vertexShader: GLOW_VERT,
            fragmentShader: RECT_FRAG,
            uniforms: { uCol: { value: new THREE.Color(CN.emberHot) }, uDeep: { value: new THREE.Color(CN.ember).multiplyScalar(0.8) }, uI: { value: 0 }, uPanes: { value: w.panes }, uHalf: { value: new THREE.Vector2(w.h[0], w.h[1]) } },
          }),
        ),
      );
      m.position.set(w.c[0], w.c[1], 0.001);
      this.windows.push(m);
      this.group.add(m);
    }
    this.haze = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_W * 1.35, CITY_H * 1.5),
      additive(new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: HAZE_FRAG, uniforms: { uCol: { value: new THREE.Color(CN.ember) }, uI: { value: 0 } } })),
    );
    this.haze.position.set(-0.1, -0.12, -0.01);
    this.group.add(this.haze);
  }

  private prog(rv: CityParams['reveal'], g: CityGroup) {
    if (rv === undefined) return 1;
    if (typeof rv === 'number') return rv;
    return rv[g] ?? 0;
  }

  update(P: CityParams) {
    const t = P.t;
    const vis = P.vis ?? 1;
    const hop = P.hop ?? 0;
    // vertices: fly in from the scatter position, then sit (the hop, the kite's flutter)
    const arrive: number[] = [];
    V.forEach((v, i) => {
      const p = this.prog(P.reveal, v.g);
      const stag = hashJS(i * 2.9 + 0.7) * 0.25;
      const a = ease(seg(p, stag, stag + 0.55));
      arrive.push(a);
      let x = v.p[0];
      let y = v.p[1];
      if (v.hop) y += Math.sin(Math.PI * clamp01(hop)) * 0.06;
      if (v.kite) {
        const k = clamp01((y - (-0.1)) / 0.5);
        x += Math.sin(t * 1.7 + y * 6.0) * 0.012 * k;
        y += Math.sin(t * 1.3 + x * 4.0) * 0.008 * k;
      }
      const s = this.scatter[i];
      this.local[i].set(s.x + (x - s.x) * a, s.y + (y - s.y) * a, 0);
    });
    // stars
    STAR_IDS.forEach((vi, k) => {
      const p = this.local[vi];
      this.stars_.pos.setXYZ(k, p.x, p.y, p.z);
      // a star is visible from the start of its fly-in (it's one of the sky's stars until it arrives)
      const pr = this.prog(P.reveal, V[vi].g);
      this.stars_.on.setX(k, clamp01(pr * 6) * (0.45 + 0.55 * arrive[vi]) * vis);
      this.worldStars[k].copy(p).applyMatrix4(this.group.matrixWorld);
    });
    this.stars_.flush();
    this.stars_.mat.uniforms.uTime.value = t;
    this.stars_.mat.uniforms.uI.value = P.star ?? 1;
    // lines draw once their stars have arrived
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    for (const s of this.segs) {
      const p = this.prog(P.reveal, s.g);
      const d = seg(p, 0.5 + s.along * 0.35, 0.85 + s.along * 0.15);
      A.copy(s.a());
      B.copy(s.b());
      B.lerpVectors(A, B, ease(d));
      this.lines.set(s.k, A, B, d > 0 ? vis : 0);
    }
    this.lines.flush();
    this.lines.mat.uniforms.uI.value = P.line ?? 1;
    // windows light on "home"; the nest glow
    const home = this.prog(P.reveal, 'home');
    this.windows.forEach((w, i) => {
      const on = seg(home, 0.75 + i * 0.06, 0.95 + i * 0.03);
      (w.material as THREE.ShaderMaterial).uniforms.uI.value = on * vis * (0.95 + 0.05 * Math.sin(t * 3.1 + i));
    });
    const all = CITY_GROUPS.reduce((s, g) => s + this.prog(P.reveal, g), 0) / CITY_GROUPS.length;
    (this.haze.material as THREE.ShaderMaterial).uniforms.uI.value = (P.glow ?? 1) * all * vis;
  }

  /** world-space bounding sphere of the drawing (plus the kite) */
  bounds() {
    const c = new THREE.Vector3(0, 0.05, 0).applyMatrix4(this.group.matrixWorld);
    return new THREE.Sphere(c, 1.18 * this.scale);
  }
  /** world positions of the stars after the last update() */
  stars() {
    return this.worldStars.map((v) => v.clone());
  }
  /** a named point of the drawing in world space (for HUD labels): 'house' | 'family' | 'kite' | 'heart' */
  anchor(which: 'house' | 'family' | 'kite' | 'heart' | 'ground') {
    const loc: Record<string, V2> = { house: [-0.7, 0.16], family: [-0.04, 0.02], kite: [0.93, 0.5], heart: [-0.04, 0.3], ground: [0, -0.46] };
    const p = loc[which];
    return new THREE.Vector3(p[0], p[1], 0).applyMatrix4(this.group.matrixWorld);
  }
}

// ------------------------------------------------------------------ the grown mind's pattern
/**
 * A branching lattice of blue points, grown on a hex grid from a seed (BFS with
 * hashed pruning): a structure, plainly not a town of people. Its points sit
 * between the city's stars; overlaid, the two don't match.
 */
export class MindPattern extends Placed {
  private readonly stars_: Stars;
  private readonly lines: Ribbons;
  private readonly nodes: THREE.Vector3[] = [];
  private readonly depth: number[] = [];
  private readonly edges: [number, number][] = [];
  private readonly local: THREE.Vector3[] = [];
  private maxD = 1;

  constructor(lens: LensU) {
    super();
    // hex lattice nodes in the city's bounds, grown from a seed off-centre
    const pitch = 0.13;
    const key = (i: number, j: number) => `${i},${j}`;
    const pos = (i: number, j: number): V2 => [(i + (j & 1) * 0.5) * pitch - 1.0, j * pitch * 0.866 - 0.42];
    const seen = new Map<string, number>();
    const q: [number, number][] = [[9, 3]];
    seen.set(key(9, 3), 0);
    this.nodes.push(new THREE.Vector3(...pos(9, 3), 0));
    this.depth.push(0);
    while (q.length) {
      const [i, j] = q.shift()!;
      const me = seen.get(key(i, j))!;
      const nb = (j & 1) ? [[1, 0], [-1, 0], [0, 1], [1, 1], [0, -1], [1, -1]] : [[1, 0], [-1, 0], [-1, 1], [0, 1], [-1, -1], [0, -1]];
      for (const [di, dj] of nb) {
        const ni = i + di;
        const nj = j + dj;
        const [x, y] = pos(ni, nj);
        if (x < -1.05 || x > 1.05 || y < -0.44 || y > 0.52) continue;
        const h = hashJS(ni * 31.7 + nj * 7.3);
        const k = key(ni, nj);
        if (seen.has(k)) {
          // a few cross-links make it a lattice, not a tree
          const o = seen.get(k)!;
          if (h < 0.12 && o !== me && !this.edges.some(([a, b]) => (a === o && b === me) || (a === me && b === o))) this.edges.push([me, o]);
          continue;
        }
        if (h > 0.62) continue;
        const id = this.nodes.length;
        seen.set(k, id);
        this.nodes.push(new THREE.Vector3(x, y, 0));
        this.depth.push(this.depth[me] + 1);
        this.edges.push([me, id]);
        q.push([ni, nj]);
      }
    }
    this.maxD = Math.max(...this.depth, 1);
    this.local = this.nodes.map((n) => n.clone());
    const cher = new THREE.Color(CN.cherenkov);
    this.stars_ = new Stars(lens, this.nodes.map((_, i) => 0.25 + 0.4 * hashJS(i * 1.3 + 9.1)), cher.clone().multiplyScalar(1.8), '#BFD6FF', 2.6);
    this.lines = new Ribbons(this.edges.length, cher.clone().multiplyScalar(0.7), 1.0);
    this.group.add(this.stars_.points, this.lines.mesh);
  }

  update(P: { t: number; reveal?: number; vis?: number; offset?: THREE.Vector2; spin?: number }) {
    const rv = P.reveal ?? 1;
    const vis = P.vis ?? 1;
    const off = P.offset ?? new THREE.Vector2();
    const c = Math.cos(P.spin ?? 0);
    const s = Math.sin(P.spin ?? 0);
    const front = rv * (this.maxD + 2);
    this.nodes.forEach((n, i) => {
      const x = n.x * c - n.y * s + off.x;
      const y = n.x * s + n.y * c + off.y;
      this.local[i].set(x, y, 0);
      this.stars_.pos.setXYZ(i, x, y, 0);
      this.stars_.on.setX(i, clamp01(front - this.depth[i]) * vis);
    });
    this.stars_.flush();
    this.stars_.mat.uniforms.uTime.value = P.t;
    this.edges.forEach(([a, b], k) => {
      const d = clamp01(front - this.depth[b] + 0.5);
      const B = new THREE.Vector3().lerpVectors(this.local[a], this.local[b], d);
      this.lines.set(k, this.local[a], B, d > 0 ? vis : 0);
    });
    this.lines.flush();
  }
}
