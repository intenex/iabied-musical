import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WD } from '../songs/world/palette.ts';
import { PRINT_GLSL, PRINT_SHARED, disp, paperTexture, type PrintMaterial } from './wd-print.ts';
import { BONES, DOOR, LANE, Lane, ROAD_MAIN, SONG, newPose, walkPose, type ArmHold, type BoneName, type Build, type Gait, type Pose } from './wd-gait.ts';

/**
 * The road folk (No. 12, sweep 8): the people walking out of the factory and the androids walking in. Every figure is
 * modelled in 3D and printed as the rest of the view is: flat pigment on washi (`figureMaterial`: a colour block, a second
 * darker block cut along the form, the paper's tooth and the baren's pass), a sumi key line (`hullMaterial`, thinner with
 * distance as a cut line would be) and a flat printed shadow on the ground (`shadowMaterial`: a union of capsules, so a
 * body's shadow is one shape, joined to the feet).
 *
 * To edit: a person is one entry in `PEOPLE` (build, inks, hair, what they carry, how they walk, when they leave the door);
 * the android is `ANDROID_BUILD`, `ANDROID_GAIT`, `ANDROID_INK` and `buildAndroid`; the column's spacing and step are
 * `COLUMN`. The walk itself is `wd-gait.ts`. `npx tsx src/cinema/songs/world/folk-check.mts` measures foot slide and spacing.
 */

// ───────────────────────────────────────────────────────────── the column and the print

/** one world unit is about 1.55 m (a hall's wall is 5 m, its windows 1.4 m): a person is 0.94-1.13 tall, an android 1.2 */
export const ANDROID_H = 1.2;
/** the android column: `every` strides between walkers (sweep 9: 7.5, so each walks half a cycle off the one ahead, never in
 *  lockstep; `every` x `stride` is the spacing, 5.04, as it was); `stride` (a full cycle, two steps) and `perBeat` (steps a beat
 *  of the song: 1.25, 85 a minute, a natural cadence at this pace; the ground speed `stride x perBeat x bpm / 120` is as it was,
 *  so who is where, the door shot and the gaps are unchanged);
 *  `first`: where along the causeway walkers come into being, off the frame's left in both aspects; `shift`: whole strides
 *  the column is ahead by, to set who is at the door in the door shot (v1 DOOR_SHOT); `gaps`: the slots left empty (slot k is at
 *  arc `head - k * spacing`): these would come up the frame's foot as cut-off heads in the long lens of the window shot */
export const COLUMN = { every: 7.5, count: 19, stride: 0.672, perBeat: 1.25, first: 46, shift: 0, gaps: [-11, -12, -14, -15, -16, -17, -19] as number[] };

/** the androids' ground speed, world units a second (0.476: keep it, the column's choreography hangs on it) */
export const androidSpeed = () => (COLUMN.stride * COLUMN.perBeat * SONG.bpm) / 120;

/** the shadow's ink and strength; how far it falls per unit of height (`reach` x the sun's distance / its height, between `minK` and `maxK`:
 *  it shortens as the sun climbs) and which way on the ground, `dir` (towards us and to the right: the sun is behind the factory, up to the left) */
export const SHADOW = { ink: '#232B46', amt: 0.62, reach: 0.25, maxK: 1.5, minK: 0.85, dir: [0.52, 0.85] as [number, number], edge: 0.012 };
/** the line: its width in world units, and the design px it stays between */
export const KEY_LINE = { world: 0.011, min: 0.7, max: 2.6 };
/** the walkers as the print's own people (sweep 10, round 3; `?wdworks=0` is the before, with wd-view WORKS_PRINT): close up the
 *  key line is cut bolder (`key`: its width in world units; far off it stays the hairline `KEY_LINE.min`), and the colour
 *  blocks land a hair off the key (`slip`, design px), as a block printed a touch out of register does */
export const FIG_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdworks') === '0'),
  key: 0.0165,
  keyMax: 3.0,
  slip: [0.85, -0.55] as [number, number],
};
/** the light the second block is cut for (world): up, from the sun's side, a little towards us */
const BLOCK_LIGHT = new THREE.Vector3(-0.58, 0.68, 0.45).normalize();

// ───────────────────────────────────────────────────────────── materials

const FIG_VERT = /* glsl */ `
uniform vec2 uSlip;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vLocal = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 clip = projectionMatrix * viewMatrix * w;
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  clip.xy += uSlip * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;

const FIG_FRAG = /* glsl */ `
uniform vec3 uInk, uShade, uHi, uPaperCol, uLight, uMark;
uniform float uDensity, uPass, uWet, uAlpha, uGrainAmt, uSeed, uHeat, uShadeAt, uHiAt, uFace, uStripes;
uniform vec4 uOver;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec3 vN;
varying vec4 vClip;
${PRINT_GLSL}
// a calm face in a few cut lines (head units: the head's height is 1): two eyes, brows, the nose's side, the mouth
float faceMark(vec2 q){
  q.x = abs(q.x);
  vec2 e = (q - vec2(0.15, 0.53)) / vec2(0.036, 0.016);
  float eye = length(e) - 1.0;
  float eyeL = eye * 0.016;
  float brow = max(abs(q.y - 0.615 - (q.x - 0.15) * -0.1) - 0.007, abs(q.x - 0.155) - 0.058);
  float mouth = max(abs(q.y - 0.255) - 0.0055, q.x - 0.062);
  return min(min(eyeL, brow), mouth);
}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  // the second block: cut by hand along the form (a stable wobble on the body, not on the screen)
  vec3 n = normalize(vN);
  float nl = dot(n, uLight) + (wdNoise(vLocal.xy * 34.0 + uSeed) - 0.5) * 0.09;
  float fw = max(fwidth(nl), 1e-3);
  vec3 ink = mix(uShade, uInk, smoothstep(uShadeAt - fw, uShadeAt + fw, nl));
  if(uHiAt < 1.5) ink = mix(ink, uHi, smoothstep(uHiAt - fw, uHiAt + fw, nl));
  if(uStripes > 0.0){
    float q = vLocal.y * uStripes + wdNoise(vLocal.xz * 6.0 + uSeed) * 0.2;
    float d = abs(fract(q) - 0.5);
    float sfw = fwidth(q);
    float m = (1.0 - smoothstep(0.17 - sfw, 0.17 + sfw, d)) * (1.0 - smoothstep(0.25, 0.5, sfw));
    ink = mix(ink, uMark, m * 0.6);
  }
  if(uFace > 0.0 && vLocal.z > 0.0){
    float s = faceMark(vec2(vLocal.x, vLocal.y) / uFace);
    float sw = max(fwidth(s), 1e-5);
    // the marks fade into tone when a head is too small to hold them
    float vis = 1.0 - smoothstep(0.09, 0.22, sw);
    ink = mix(ink, uMark, (1.0 - smoothstep(-sw, sw, s)) * vis * 0.9);
  }
  float grain = wdGrain(vLocal.xy * 3.0 + uSeed * 13.0, 1.4, 0.2);
  float dens = uDensity * wdTake(px, paper, grain, uGrainAmt);
  dens *= wdBaren(px, uPass, uSeed);
  dens *= 1.0 + uWet * (0.18 + 0.25 * (wdFbm(px * 0.02 + uSeed) - 0.5));
  vec3 col = wdLay(sheet, ink, clamp(dens, 0.0, 1.06));
  col *= 1.0 - 0.025 * clamp(-paper.x, 0.0, 1.0) * dens;
  col = wdHeat(col, uHeat);
  vec3 over = uOver.rgb * (1.0 + paper.x * 0.05);
  if(dot(uOver.rgb, vec3(0.3333)) < 0.12) over = wdBlackOn(col, over, vClip);
  col = mix(col, over, uOver.a);
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;

export interface FigInk {
  ink: string;
  /** the second block (default: the ink, darker and cooler) */
  shade?: string;
  /** the shade's edge in light (-1..1); lower = less shade */
  shadeAt?: number;
  /** a third, pale block on what faces the light (enamel, a rubbed knee) */
  hi?: string;
  hiAt?: number;
  grain?: number;
  /** the head's height, to draw a face at this scale */
  face?: number;
  mark?: string;
  /** cross lines per unit (a knit, a corduroy) */
  stripes?: number;
}

function darker(hex: string) {
  const v = disp(hex);
  const r = v.x * 0.64;
  const g = v.y * 0.66;
  const b = v.z * 0.74;
  const h = (x: number) => Math.round(Math.min(1, x) * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

let seedN = 400;
function figureMaterial(o: FigInk): PrintMaterial {
  const s = seedN++;
  const m = new THREE.ShaderMaterial({
    vertexShader: FIG_VERT,
    fragmentShader: FIG_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uInk: { value: disp(o.ink) },
      uShade: { value: disp(o.shade ?? darker(o.ink)) },
      uHi: { value: disp(o.hi ?? o.ink) },
      uMark: { value: disp(o.mark ?? WD.sumi) },
      uPaperCol: { value: disp(WD.washi) },
      uLight: { value: BLOCK_LIGHT },
      uShadeAt: { value: o.shadeAt ?? 0.02 },
      uHiAt: { value: o.hi ? (o.hiAt ?? 0.62) : 2 },
      uDensity: { value: 1 },
      uPass: { value: 1 },
      uWet: { value: 0 },
      uAlpha: { value: 1 },
      uGrainAmt: { value: o.grain ?? 0.28 },
      uSlip: { value: FIG_PRINT.on ? new THREE.Vector2(...FIG_PRINT.slip) : new THREE.Vector2(0, 0) },
      uSeed: { value: s * 0.618 },
      uHeat: { value: 0 },
      uOver: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFace: { value: o.face ?? 0 },
      uStripes: { value: o.stripes ?? 0 },
    },
    extensions: { derivatives: true } as never,
  }) as PrintMaterial;
  m.isPrint = true;
  return m;
}

const HULL_VERT = /* glsl */ `
uniform float uWorld, uMinPx, uMaxPx;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec3 nv = normalize(normalMatrix * normal);
  vec2 nc = (projectionMatrix * vec4(nv, 0.0)).xy;
  float l = length(nc);
  nc = l > 1e-5 ? nc / l : vec2(0.0);
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  // the line's width in world units on the short side of the frame, kept between a hairline and a brush's full weight
  float px = uWorld * max(projectionMatrix[0][0], projectionMatrix[1][1]) / max(clip.w, 1e-3) * 540.0;
  px = clamp(px, uMinPx, uMaxPx);
  clip.xy += nc * px * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;
const HULL_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uAlpha;
uniform vec4 uOver;
varying vec4 vClip;
${PRINT_GLSL}
void main(){
  vec3 paper = wdPaper(wdDesignPx(vClip));
  vec3 col = uInk * (1.0 + max(paper.x, 0.0) * 0.4);
  col = mix(col, uOver.rgb, uOver.a);
  gl_FragColor = vec4(wdToHDR(col), uAlpha);
}`;
function hullMaterial() {
  const m = new THREE.ShaderMaterial({
    vertexShader: HULL_VERT,
    fragmentShader: HULL_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uWorld: { value: FIG_PRINT.on ? FIG_PRINT.key : KEY_LINE.world },
      uMinPx: { value: KEY_LINE.min },
      uMaxPx: { value: FIG_PRINT.on ? FIG_PRINT.keyMax : KEY_LINE.max },
      uInk: { value: disp(WD.sumi) },
      uAlpha: { value: 1 },
      uOver: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    side: THREE.BackSide,
  });
  return m;
}

const SHADOW_CAPS = 12;
const SHADOW_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vClip = projectionMatrix * viewMatrix * w;
  gl_Position = vClip;
}`;
const SHADOW_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uAmt, uPass, uSeed, uEdge;
uniform vec4 uCap[${SHADOW_CAPS}];
uniform float uCapR[${SHADOW_CAPS}];
varying vec3 vWorld;
varying vec4 vClip;
${PRINT_GLSL}
void main(){
  vec2 p = vWorld.xz;
  float d = 1e6;
  for(int i = 0; i < ${SHADOW_CAPS}; i++){
    vec2 a = uCap[i].xy, b = uCap[i].zw;
    vec2 ab = b - a;
    float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    d = min(d, length(p - a - ab * h) - uCapR[i]);
  }
  // a hand-cut edge
  d += (wdNoise(p * 16.0 + uSeed) - 0.5) * uEdge;
  float fw = max(fwidth(d), 1e-4);
  // never thinner than a line of ink: from a low eye the ground is so foreshortened that a real shadow would be under a pixel
  d -= min(fw * 0.7, 0.3);
  float a = 1.0 - smoothstep(-fw, fw, d);
  if(a < 0.003) discard;
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  float take = wdTake(px, paper, 0.0, 0.0);
  gl_FragColor = vec4(wdToHDR(uInk), a * uAmt * clamp(take, 0.0, 1.1) * wdBaren(px, uPass, uSeed));
}`;
function shadowMaterial(seed: number) {
  const caps = Array.from({ length: SHADOW_CAPS }, () => new THREE.Vector4(0, 0, 0, 0));
  const m = new THREE.ShaderMaterial({
    vertexShader: SHADOW_VERT,
    fragmentShader: SHADOW_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uStroke: PRINT_SHARED.uStroke,
      uStrokeP: PRINT_SHARED.uStrokeP,
      uInk: { value: disp(SHADOW.ink) },
      uAmt: { value: SHADOW.amt },
      uPass: { value: 1 },
      uWet: { value: 0 },
      uSeed: { value: seed * 0.37 },
      uEdge: { value: SHADOW.edge },
      uCap: { value: caps },
      uCapR: { value: new Float32Array(SHADOW_CAPS) },
    },
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true } as never,
  });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  m.polygonOffsetUnits = -12;
  return m;
}

// ───────────────────────────────────────────────────────────── modelling

interface Ring {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  /** a superellipse's exponent: 2 is an ellipse, higher is boxier */
  p?: number;
}

/** a smooth solid through rings along y */
function loft(ringsIn: Ring[], o: { n?: number; capA?: boolean; capB?: boolean } = {}) {
  const rings = [...ringsIn].sort((a, b) => a.y - b.y);
  const n = o.n ?? 12;
  const pos: number[] = [];
  const idx: number[] = [];
  rings.forEach((r) => {
    const p = r.p ?? 2;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / p);
      const z = Math.sign(s) * Math.pow(Math.abs(s), 2 / p);
      pos.push((r.cx ?? 0) + x * r.rx, r.y, (r.cz ?? 0) + z * r.rz);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      const c = (i + 1) * n + j;
      const d = (i + 1) * n + ((j + 1) % n);
      idx.push(a, c, b, b, c, d);
    }
  }
  if (o.capA !== false) {
    const r = rings[0];
    const v = pos.length / 3;
    pos.push(r.cx ?? 0, r.y, r.cz ?? 0);
    for (let j = 0; j < n; j++) idx.push(v, j, (j + 1) % n);
  }
  if (o.capB !== false) {
    const r = rings[rings.length - 1];
    const v = pos.length / 3;
    pos.push(r.cx ?? 0, r.y, r.cz ?? 0);
    const b = (rings.length - 1) * n;
    for (let j = 0; j < n; j++) idx.push(v, b + (j + 1) % n, b + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the same, with the rings along z (a foot, a cap's peak): r.y is the ring's z, rz its half height, cz its height */
function loftZ(rings: { z: number; rx: number; ry: number; cy?: number; cx?: number; p?: number }[], o: { n?: number } = {}) {
  const g = loft(rings.map((r) => ({ y: r.z, rx: r.rx, rz: r.ry, cx: r.cx, cz: -(r.cy ?? 0), p: r.p })), o);
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** an ellipsoid */
function blob(rx: number, ry: number, rz: number, c: [number, number, number] = [0, 0, 0], rot?: [number, number, number]) {
  const g = new THREE.SphereGeometry(1, 12, 9);
  g.scale(rx, ry, rz);
  if (rot) g.rotateZ(rot[2]).rotateY(rot[1]).rotateX(rot[0]);
  g.translate(c[0], c[1], c[2]);
  return mergeReady(g);
}
function mergeReady(g: THREE.BufferGeometry) {
  // every geometry in a merge has position, normal and an index
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  return g;
}

/** a box with its edges softened by a few rings (a tin, a bag) */
function softBox(w: number, h: number, d: number, c: [number, number, number] = [0, 0, 0]) {
  const g = loft([
    { y: -h / 2, rx: w * 0.46, rz: d * 0.46, p: 5 },
    { y: -h * 0.44, rx: w / 2, rz: d / 2, p: 5 },
    { y: h * 0.44, rx: w / 2, rz: d / 2, p: 5 },
    { y: h / 2, rx: w * 0.46, rz: d * 0.46, p: 5 },
  ], { n: 16 });
  g.translate(c[0], c[1], c[2]);
  return g;
}

/** a tube through points (a strap, a handle) with a round section */
function tube(pts: [number, number, number][], r: number) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, Math.max(6, pts.length * 4), r, 6, false);
  return mergeReady(g);
}

/** the head's section at height f of its height (the shared profile: the hair and hats follow it) */
function headSec(f: number) {
  const T: [number, number, number, number][] = [
    [-0.1, 0.13, 0.15, 0.0], [0.0, 0.17, 0.19, 0.07], [0.12, 0.25, 0.28, 0.05], [0.27, 0.31, 0.35, 0.03], [0.45, 0.35, 0.405, 0.0], [0.65, 0.365, 0.42, -0.02],
    [0.82, 0.325, 0.38, -0.03], [0.94, 0.21, 0.255, -0.03], [1.0, 0.03, 0.04, -0.03],
  ];
  const q = Math.min(1, Math.max(-0.1, f));
  for (let i = 1; i < T.length; i++) {
    if (q <= T[i][0]) {
      const a = T[i - 1];
      const b = T[i];
      const u = (q - a[0]) / (b[0] - a[0]);
      return { rx: a[1] + (b[1] - a[1]) * u, rz: a[2] + (b[2] - a[2]) * u, cz: a[3] + (b[3] - a[3]) * u };
    }
  }
  return { rx: T[8][1], rz: T[8][2], cz: T[8][3] };
}

function headSkull(hh: number) {
  const fs = [0, 0.05, 0.12, 0.2, 0.3, 0.42, 0.55, 0.68, 0.8, 0.9, 0.96, 1];
  return loft(fs.map((f) => {
    const s = headSec(f);
    return { y: f * hh, rx: s.rx * hh, rz: s.rz * hh, cz: s.cz * hh };
  }), { n: 16 });
}

/** a shell over the skull from a hairline up: hairline heights (share of the head) at the front and back of the head */
function hairCap(hh: number, o: { front: number; back: number; grow: number; lump?: number; seed?: number; length?: number }) {
  const Y = 9;
  const N = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  const seed = o.seed ?? 3;
  for (let i = 0; i <= Y; i++) {
    const v = i / Y;
    for (let j = 0; j < N; j++) {
      const a = (j / N) * Math.PI * 2;
      // a = 0 at the front of the head; c rises to 1 at the back
      const c = (1 - Math.cos(a)) / 2;
      const hl = o.front + (o.back - o.front) * Math.pow(c, 0.7);
      const f = hl + (1.03 - hl) * (1 - Math.pow(1 - v, 1.7));
      const s = headSec(f);
      const k = 1 + o.grow * (0.3 + 0.7 * Math.sin(v * Math.PI * 0.85 + 0.2));
      const bump = o.lump ? 1 + o.lump * Math.sin(a * 7 + seed + v * 9) * Math.sin(v * 14 + a * 3) : 1;
      const rx = s.rx * k * bump;
      const rz = s.rz * k * bump;
      pos.push(Math.sin(a) * rx * hh, f * hh + (o.lump ? o.lump * 0.06 * hh : 0), (s.cz + Math.cos(a) * rz) * hh);
    }
  }
  for (let i = 0; i < Y; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j;
      const b = i * N + ((j + 1) % N);
      const c = (i + 1) * N + j;
      const d = (i + 1) * N + ((j + 1) % N);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A hand, the wrist at the origin, the fingers along -y, the palm to +z: a thumb and four fingers, relaxed as a walking hand
 * is (sweep 9: they curled into fists and lay side by side, so at the road's scale every hand printed as a mitten). The index
 * (next to the thumb, +x for thumb = 1) to the little finger: lengths, how far each curls (the little finger most), and a
 * small fan; the thumb leaves the heel of the hand at an angle, so its V against the index reads even when the hand is small.
 */
const HAND = { fingers: [3.75, 4.15, 3.85, 3.05], at: [2.15, 0.72, -0.72, -2.1], curl: [0.3, 0.36, 0.42, 0.5], fan: 0.07, r: 0.6, thumb: 0.66 };
function handGeo(H: number, thumb: number, k = 1, slim = 1) {
  const u = H * 0.01 * k;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(loft([
    { y: 0.5 * u, rx: 1.75 * u * slim, rz: 1.25 * u },
    { y: -1.5 * u, rx: 2.55 * u * slim, rz: 1.25 * u, cz: 0.2 * u },
    { y: -4.2 * u, rx: 2.95 * u * slim, rz: 1.1 * u, cz: 0.4 * u },
    { y: -5.3 * u, rx: 2.75 * u * slim, rz: 0.9 * u, cz: 0.5 * u },
  ], { n: 10 }));
  // four fingers, from the index (beside the thumb) to the little finger, each curling a little more towards the palm
  HAND.at.forEach((x0, i) => {
    const x = x0 * thumb;
    const L = HAND.fingers[i] * u;
    const curl = HAND.curl[i];
    const fan = HAND.fan * (x0 / 2.1) * thumb;
    const rr = HAND.r * u * slim * (i === 3 ? 0.85 : 1);
    const rings: Ring[] = [];
    for (let j = 0; j <= 5; j++) {
      const f = j / 5;
      const ang = curl * f * 1.6;
      const y = -5.0 * u - L * (Math.sin(ang + 1e-3) / (ang + 1e-3)) * f;
      rings.push({ y, rx: rr * (1 - f * 0.22), rz: rr * (1 - f * 0.18), cx: x * u * slim + fan * L * f, cz: 0.5 * u + L * f * f * curl * 0.9 });
    }
    parts.push(loft(rings, { n: 7 }));
  });
  // the thumb: out of the heel of the hand at an angle, towards the palm's side, its tip free of the index
  const th = thumb;
  parts.push(tube([[th * 1.9 * u * slim, -0.9 * u, 0.7 * u], [th * 3.25 * u * slim, -2.5 * u, 1.45 * u], [th * 3.8 * u * slim, -3.9 * u, 2.0 * u], [th * 3.75 * u * slim, -4.9 * u, 2.25 * u]], HAND.thumb * u * slim));
  return parts;
}

/**
 * A surface patch on a lofted body: `prof(y)` gives the section at height y (half widths rx, rz, the centre's z, the
 * superellipse's p, as the loft draws it), the patch runs y0 → y1 and from angle a0 to a1 (0 = the front, +x to the
 * body's left), lifted `lift` (a share of the section) off the surface so it never fights it. A visor, a seam, a plate's edge.
 */
function surfPatch(prof: (y: number) => { rx: number; rz: number; cz: number; p?: number }, y0: number, y1: number, a0: number, a1: number, lift: number, nY = 6, nA = 14) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nY; i++) {
    const y = y0 + ((y1 - y0) * i) / nY;
    const s = prof(y);
    const p = s.p ?? 2;
    for (let j = 0; j <= nA; j++) {
      const a = a0 + ((a1 - a0) * j) / nA;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const x = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / p) * s.rx * (1 + lift);
      const z = s.cz + Math.sign(ca) * Math.pow(Math.abs(ca), 2 / p) * s.rz * (1 + lift);
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < nY; i++) {
    for (let j = 0; j < nA; j++) {
      const a = i * (nA + 1) + j;
      const b = a + 1;
      const c = a + nA + 1;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a section that eases between [y, rx, rz, cz] rows (a profile for `loft` and `surfPatch` alike) */
function profile(rows: [number, number, number, number][], p = 2) {
  return (y: number) => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < y) i++;
    const a = rows[i - 1];
    const b = rows[i];
    const u = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
    return { rx: a[1] + (b[1] - a[1]) * u, rz: a[2] + (b[2] - a[2]) * u, cz: a[3] + (b[3] - a[3]) * u, p };
  };
}
/** a loft through a profile, sampled at its rows and between them */
function loftProfile(prof: ReturnType<typeof profile>, ys: number[], n = 16) {
  return loft(ys.map((y) => ({ y, ...prof(y) })), { n });
}

/** a shoe: the foot's part, the ankle at the origin, the sole at -ankle; and the toes' part from the ball */
function shoeGeo(b: Build, H: number, o: { wide?: number; tall?: number; pointed?: number } = {}) {
  const w = (o.wide ?? 1) * H;
  const a = b.ankle;
  const top = (o.tall ?? 1) * 0.022 * H;
  const foot = loftZ([
    { z: -b.heel - 0.004 * H, rx: 0.018 * w, ry: 0.014 * H, cy: -a + 0.015 * H },
    { z: -b.heel + 0.004 * H, rx: 0.026 * w, ry: 0.024 * H, cy: -a + 0.024 * H },
    { z: 0, rx: 0.029 * w, ry: a * 0.55 + top * 0.3, cy: -a + a * 0.55 + top * 0.3 },
    { z: b.ball * 0.5, rx: 0.033 * w, ry: 0.024 * H, cy: -a + 0.024 * H },
    { z: b.ball, rx: 0.036 * w, ry: 0.016 * H, cy: -a + 0.017 * H },
  ], { n: 12 });
  const toe = loftZ([
    { z: -0.004 * H, rx: 0.036 * w, ry: 0.016 * H, cy: 0.017 * H },
    { z: b.toe * 0.5, rx: 0.035 * w, ry: 0.0135 * H, cy: 0.0145 * H },
    { z: b.toe * 0.92, rx: 0.026 * w * (o.pointed ? 0.7 : 1), ry: 0.0095 * H, cy: 0.0105 * H },
    { z: b.toe * 1.0, rx: 0.012 * w * (o.pointed ? 0.5 : 1), ry: 0.004 * H, cy: 0.006 * H },
  ], { n: 12 });
  return { foot, toe };
}

// ───────────────────────────────────────────────────────────── builds and gaits

function makeBuild(H: number, o: { legs?: number; shoulders?: number; hips?: number; neck?: number } = {}): Build {
  const legs = o.legs ?? 1;
  return {
    ankle: 0.048 * H,
    heel: 0.045 * H,
    ball: 0.085 * H,
    toe: 0.052 * H,
    thigh: 0.243 * H * legs,
    shin: 0.232 * H * legs,
    hipW: 0.052 * H * (o.hips ?? 1),
    hipDrop: 0.03 * H,
    spine: 0.135 * H,
    chest: 0.165 * H,
    shoulderW: 0.118 * H * (o.shoulders ?? 1),
    shoulderDrop: 0.028 * H,
    // sweep 9: a little longer (a real arm: the wrist at the crotch, the fingertips at mid thigh; they ended at the hips)
    upperArm: 0.181 * H,
    foreArm: 0.152 * H,
    neck: 0.036 * H * (o.neck ?? 1),
    footX: 0.047 * H * (o.hips ?? 1),
  };
}

/** a base walk: the angles of an unremarkable person; a person's `gait` overrides what makes them themselves */
function baseGait(H: number, over: Partial<Gait> = {}): Gait {
  return {
    stride: 0.76 * H,
    duty: 0.62,
    bob: 0.012 * H,
    sway: 0.016 * H,
    pelvisYaw: 0.09,
    pelvisRoll: 0.055,
    chestYaw: 0.12,
    chestRoll: 0.03,
    lean: 0.035,
    stoop: 0.02,
    // sweep 9: the eyes a little down the road ahead, as a walker's are (at -0.03 every face tipped up at the sky)
    headPitch: 0.09,
    headYaw: 0.18,
    heelStrike: 0.33,
    toeOff: 0.62,
    clearance: 0.024 * H,
    // sweep 9: a fuller swing from the shoulder, the forearm following late (the hands barely left the hips)
    armSwing: 0.4,
    armFwd: 0.05,
    elbow: 0.2,
    elbowSwing: 0.34,
    armLag: 0.06,
    armOut: 0.08,
    ...over,
  };
}

/** a person's walk: their entry's `gait`, with the lengths given as shares of their height */
export function personGait(P: Person): Gait {
  const had = GAITS.get(P);
  if (had) return had;
  const g = P.gait;
  const H = P.H;
  const out = baseGait(H, {
    ...g,
    ...(g.stride !== undefined ? { stride: g.stride * H } : {}),
    ...(g.bob !== undefined ? { bob: g.bob * H } : {}),
    ...(g.sway !== undefined ? { sway: g.sway * H } : {}),
    ...(g.clearance !== undefined ? { clearance: g.clearance * H } : {}),
  });
  GAITS.set(P, out);
  return out;
}
const GAITS = new WeakMap<Person, Gait>();

// ───────────────────────────────────────────────────────────── the people

/** what a hand might be doing */
const HOLD = {
  /** carrying something by its handle: the arm nearly straight, hardly swinging */
  carry: { fwd: 0.02, out: 0.1, elbow: 0.08, keep: 0.28 } as ArmHold,
  /** a hand on a bag's strap at the shoulder */
  strap: { fwd: 0.18, out: 0.14, elbow: 2.25, keep: 0.05 } as ArmHold,
  /** a hand in a jacket pocket */
  pocket: { fwd: -0.16, out: 0.2, elbow: 0.62, keep: 0.1 } as ArmHold,
  /** a cup held up in front */
  cup: { fwd: 0.22, out: 0.1, elbow: 1.45, keep: 0.12 } as ArmHold,
};

type Hair =
  | { kind: 'crop' | 'long' | 'bun' | 'pony' | 'afro' | 'fringe' | 'waves'; ink: string; shade?: string }
  | { kind: 'cap' | 'hardhat' | 'beanie'; ink: string; hair?: string };
type Lower = { kind: 'trousers' | 'skirt' | 'coverall'; ink: string; stripes?: number; cuff?: string };
type Upper = { kind: 'jacket' | 'shirt' | 'sweater' | 'hoodie' | 'vest' | 'coverall' | 'bib'; ink: string; under?: string; trim?: string; collar?: string; band?: string; stripes?: number };
type Gear = 'tin' | 'satchel' | 'pack' | 'cup' | 'thermos';

export interface Person {
  /** for the edit map only (never drawn) */
  who: string;
  H: number;
  /** body widths */
  bulk: number;
  hips?: number;
  shoulders?: number;
  /** legs' length against the torso */
  legs?: number;
  skin: string;
  upper: Upper;
  lower: Lower;
  shoes: string;
  hair: Hair;
  gear?: Gear[];
  /** what makes this walk their own, on `baseGait`: stride, bob, sway and clearance as shares of their height */
  gait: Partial<Gait>;
  /** how far to their right of the road's centre line they walk (no two people walk one exact line) */
  lane: number;
  /** how much they look at the androids as they pass (0: eyes front; 1: a full turn of the head, `GLANCE`) */
  glance?: number;
  /** the second they step out of the door (song time) */
  out: number;
  /** ground speed, world units a second */
  speed: number;
}

/**
 * Ordinary working people, of many kinds, and the last shift: two old hands are already on the road, then a group comes out
 * of the door together as the androids go in, and walks away down the causeway; nobody comes after them. The song's
 * "fewer humans" is simply this list running out: the last leaves the frame before ch2. `view.humans` > 0 only gates them.
 * Keep the faster ones out first (or far enough ahead): they share a lane, and `folk-check.mts` reports the closest pass.
 */
export const PEOPLE: Person[] = [
  {
    who: 'a tall lean man in a Prussian work jacket, lunch tin in his right hand, long unhurried strides',
    H: 1.13, bulk: 0.88, shoulders: 1.0, legs: 1.04, skin: '#6E4A33',
    upper: { kind: 'jacket', ink: '#2E4F73', trim: '#223A57', under: '#C9C2B0' }, lower: { kind: 'trousers', ink: '#47454A', cuff: '#37353A' }, shoes: '#3A2A20',
    hair: { kind: 'crop', ink: '#17130F' }, gear: ['tin'],
    gait: { stride: 0.82, duty: 0.61, armR: HOLD.carry, lean: 0.03, armSwing: 0.36 }, lane: 0.28, out: 50.6, speed: 0.84,
  },
  {
    who: 'a young woman in a vermilion anorak and dark jeans, afro, small backpack, a brisk bouncing walk',
    H: 1.04, bulk: 0.86, hips: 1.08, shoulders: 0.92, skin: '#8C5B3D',
    upper: { kind: 'jacket', ink: '#C5492F', trim: '#9E3620', under: '#E7DFC9' }, lower: { kind: 'trousers', ink: '#2E3A52', cuff: '#D8D2C2' }, shoes: '#E9E2D0',
    hair: { kind: 'afro', ink: '#1E1610' }, gear: ['pack'],
    gait: { stride: 0.8, duty: 0.6, bob: 0.018, armSwing: 0.48, elbow: 0.4, lean: 0.05, sway: 0.019 }, lane: 0.42, out: 43.5, speed: 0.84,
  },
  {
    who: 'a stout woman in a blue bib-and-brace over an ochre shirt, her hair in a bun, a satchel at her hip, short quick steps',
    H: 0.94, bulk: 1.26, hips: 1.22, shoulders: 0.98, skin: '#C6946A',
    upper: { kind: 'bib', ink: '#3A5A80', under: '#CFA24B', trim: '#2C4663' }, lower: { kind: 'coverall', ink: '#3A5A80', cuff: '#2C4663' }, shoes: '#4A3424',
    hair: { kind: 'bun', ink: '#2B1E16' }, gear: ['satchel'],
    gait: { stride: 0.7, duty: 0.63, sway: 0.03, pelvisRoll: 0.07, armSwing: 0.36, armOut: 0.12, bob: 0.011 }, glance: 0.8, lane: 0.3, out: 20, speed: 0.72,
  },
  {
    who: 'an older man in a moss cardigan and corduroys, flat cap, a little stooped, a short stride favouring his right leg',
    H: 1.0, bulk: 1.0, shoulders: 0.94, skin: '#E6C4A1',
    upper: { kind: 'sweater', ink: '#5D6B46', trim: '#49563A', under: '#D9D0BC' }, lower: { kind: 'trousers', ink: '#7A5F42', stripes: 90, cuff: '#6A5138' }, shoes: '#2F2620',
    hair: { kind: 'cap', ink: '#6A6058', hair: '#BDB8AE' },
    gait: { stride: 0.62, duty: 0.65, dutyR: -0.035, stoop: 0.17, lean: 0.06, headPitch: 0.12, armSwing: 0.28, elbow: 0.32, elbowSwing: 0.2, bob: 0.009, sway: 0.021 }, glance: 1, lane: 0.36, out: -70, speed: 0.5,
  },
  {
    who: 'a big man in a hard hat and an orange high-visibility vest over a grey shirt, a long rolling stride with his arms held out a little',
    H: 1.11, bulk: 1.38, shoulders: 1.2, hips: 1.14, skin: '#D3A87F',
    upper: { kind: 'vest', ink: '#DD7A2A', under: '#8E918F', band: '#F2E9CF', trim: '#B8611E' }, lower: { kind: 'trousers', ink: '#3F4A44', cuff: '#333C37' }, shoes: '#2C2520',
    hair: { kind: 'hardhat', ink: '#E2C457', hair: '#35291F' },
    gait: { stride: 0.8, duty: 0.62, armOut: 0.16, armSwing: 0.32, sway: 0.03, pelvisRoll: 0.04, chestYaw: 0.08, pelvisYaw: 0.07 }, lane: 0.46, out: 46.8, speed: 0.84,
  },
  {
    who: 'an older woman with short silver hair in a plum cardigan and a knee-length skirt, a cup in her right hand, small careful steps',
    H: 0.96, bulk: 1.02, hips: 1.1, shoulders: 0.9, skin: '#AF7A55',
    upper: { kind: 'sweater', ink: '#6B4A62', trim: '#53384C', under: '#E3DBC8' }, lower: { kind: 'skirt', ink: '#4A5158' }, shoes: '#2B2622',
    hair: { kind: 'waves', ink: '#D5D2CB', shade: '#A7A6A6' }, gear: ['cup'],
    gait: { stride: 0.6, duty: 0.65, armR: HOLD.cup, armSwing: 0.26, bob: 0.008, stoop: 0.07, headPitch: 0.11 }, lane: 0.32, out: -52, speed: 0.5,
  },
  {
    who: 'a man in a teal hoodie and jeans, an easy loose walk, his arms swinging wide',
    H: 1.06, bulk: 0.96, skin: '#F0CFAE',
    upper: { kind: 'hoodie', ink: '#2F6A6B', trim: '#235253', under: '#2F6A6B' }, lower: { kind: 'trousers', ink: '#34425E', cuff: '#2A354C' }, shoes: '#B7B0A0',
    hair: { kind: 'crop', ink: '#6A4427' },
    gait: { stride: 0.76, duty: 0.61, armSwing: 0.44, elbowSwing: 0.4, chestYaw: 0.16, sway: 0.021, lean: 0.02 }, glance: 0.45, lane: 0.42, out: 18, speed: 0.74,
  },
  {
    who: 'a woman with a dark ponytail in grey coveralls, sleeves rolled, a steady working stride',
    H: 1.07, bulk: 0.92, hips: 1.06, skin: '#A6714C',
    upper: { kind: 'coverall', ink: '#7C8388', trim: '#5F666B', under: '#A6714C' }, lower: { kind: 'coverall', ink: '#7C8388', cuff: '#5F666B' }, shoes: '#3B2E26',
    hair: { kind: 'pony', ink: '#1C1512' },
    gait: { stride: 0.78, duty: 0.62, armSwing: 0.42, elbow: 0.26 }, glance: 0.7, lane: 0.26, out: 19, speed: 0.74,
  },
];

// ───────────────────────────────────────────────────────────── the figure: a body as parts on bones

interface Part {
  bone: BoneName;
  ink: string;
  geo: THREE.BufferGeometry;
}

class Kit {
  parts: Part[] = [];
  add(bone: BoneName, ink: string, ...geos: THREE.BufferGeometry[]) {
    for (const g of geos) this.parts.push({ bone, ink, geo: g });
  }
}

function limb(rings: [number, number, number][], o: { z?: number; n?: number } = {}) {
  // rings: [y, rx, rz]
  return loft(rings.map(([y, rx, rz]) => ({ y, rx, rz, cz: o.z ?? 0 })), { n: o.n ?? 10 });
}

/** a person from their entry in PEOPLE */
function dressPerson(p: Person, inks: Map<string, FigInk>) {
  const H = p.H;
  const k = new Kit();
  const b = makeBuild(H, { legs: p.legs, shoulders: p.shoulders, hips: p.hips });
  const fat = p.bulk;
  const hh = 0.128 * H;
  const face: FigInk = { ink: p.skin, face: hh, mark: '#2A1C14', shadeAt: -0.08 };
  inks.set(p.skin, face);
  const shoeB = shoeGeo(b, H, { wide: Math.sqrt(fat) });

  // the head
  k.add('head', p.skin, headSkull(hh));
  k.add('head', p.skin, limb([[-b.neck - 0.03 * H, 0.03 * H * Math.sqrt(fat), 0.03 * H * Math.sqrt(fat)], [hh * 0.2, 0.024 * H * Math.sqrt(fat), 0.026 * H * Math.sqrt(fat)]], { z: 0.002 * H }));
  // ears, a nose
  for (const s of [-1, 1]) k.add('head', p.skin, mergeReady(blob(0.008 * H, 0.016 * H, 0.012 * H, [s * hh * 0.365, hh * 0.47, -0.002 * H])));
  k.add('head', p.skin, mergeReady(blob(0.0075 * H, 0.0125 * H, 0.0125 * H, [0, hh * 0.39, hh * 0.42])));

  // the hair and hats
  const hr = p.hair;
  if (hr.kind === 'crop') k.add('head', hr.ink, hairCap(hh, { front: 0.74, back: 0.2, grow: 0.045 }));
  else if (hr.kind === 'fringe') k.add('head', hr.ink, hairCap(hh, { front: 0.68, back: 0.1, grow: 0.08 }));
  else if (hr.kind === 'waves') k.add('head', hr.ink, hairCap(hh, { front: 0.72, back: 0.06, grow: 0.11, lump: 0.05, seed: 2 }));
  else if (hr.kind === 'long') k.add('head', hr.ink, hairCap(hh, { front: 0.74, back: -0.1, grow: 0.08 }));
  else if (hr.kind === 'afro') k.add('head', hr.ink, hairCap(hh, { front: 0.62, back: 0.12, grow: 0.42, lump: 0.05, seed: 5 }));
  else if (hr.kind === 'bun') {
    k.add('head', hr.ink, hairCap(hh, { front: 0.72, back: 0.3, grow: 0.06 }));
    k.add('head', hr.ink, mergeReady(blob(hh * 0.2, hh * 0.19, hh * 0.19, [0, hh * 0.88, -hh * 0.36])));
  } else if (hr.kind === 'pony') {
    k.add('head', hr.ink, hairCap(hh, { front: 0.74, back: 0.3, grow: 0.06 }));
    k.add('head', '#6E2A22', mergeReady(blob(hh * 0.07, hh * 0.07, hh * 0.05, [0, hh * 0.68, -hh * 0.44])));
    // the tail hangs from its tie and lags the walk (bone `tail`)
    k.add('tail', hr.ink, loft([
      { y: hh * 0.7, rx: hh * 0.07, rz: hh * 0.08, cz: -hh * 0.47 },
      { y: hh * 0.45, rx: hh * 0.11, rz: hh * 0.1, cz: -hh * 0.54 },
      { y: hh * 0.1, rx: hh * 0.095, rz: hh * 0.085, cz: -hh * 0.56 },
      { y: -hh * 0.3, rx: hh * 0.05, rz: hh * 0.05, cz: -hh * 0.55 },
      { y: -hh * 0.45, rx: hh * 0.012, rz: hh * 0.012, cz: -hh * 0.54 },
    ], { n: 8 }));
  } else if (hr.kind === 'cap') {
    if (hr.hair) k.add('head', hr.hair, hairCap(hh, { front: 0.72, back: 0.22, grow: 0.04 }));
    // a flat cap: a soft, wide crown and a short peak
    k.add('head', hr.ink, loft([
      { y: hh * 0.71, rx: hh * 0.385, rz: hh * 0.44, cz: -hh * 0.02 },
      { y: hh * 0.82, rx: hh * 0.44, rz: hh * 0.52, cz: hh * 0.03 },
      { y: hh * 0.92, rx: hh * 0.42, rz: hh * 0.5, cz: hh * 0.05 },
      { y: hh * 1.0, rx: hh * 0.26, rz: hh * 0.33, cz: hh * 0.05 },
      { y: hh * 1.03, rx: hh * 0.05, rz: hh * 0.06, cz: hh * 0.05 },
    ], { n: 16 }));
    k.add('head', hr.ink, loftZ([
      { z: hh * 0.2, rx: hh * 0.3, ry: hh * 0.024, cy: hh * 0.74 },
      { z: hh * 0.42, rx: hh * 0.31, ry: hh * 0.024, cy: hh * 0.7 },
      { z: hh * 0.6, rx: hh * 0.23, ry: hh * 0.018, cy: hh * 0.67 },
      { z: hh * 0.66, rx: hh * 0.1, ry: hh * 0.008, cy: hh * 0.665 },
    ], { n: 12 }));
  } else if (hr.kind === 'hardhat') {
    if (hr.hair) k.add('head', hr.hair, hairCap(hh, { front: 0.66, back: 0.2, grow: 0.03 }));
    // a hard hat: a dome with a ridge, and a brim all round, longer at the front
    k.add('head', hr.ink, loft([
      { y: hh * 0.72, rx: hh * 0.42, rz: hh * 0.48, cz: -hh * 0.02 },
      { y: hh * 0.86, rx: hh * 0.39, rz: hh * 0.45, cz: -hh * 0.02 },
      { y: hh * 1.0, rx: hh * 0.28, rz: hh * 0.33, cz: -hh * 0.02 },
      { y: hh * 1.08, rx: hh * 0.13, rz: hh * 0.16, cz: -hh * 0.02 },
      { y: hh * 1.11, rx: hh * 0.03, rz: hh * 0.03, cz: -hh * 0.02 },
    ], { n: 16 }));
    k.add('head', hr.ink, loft([
      { y: hh * 0.69, rx: hh * 0.5, rz: hh * 0.62, cz: hh * 0.06 },
      { y: hh * 0.725, rx: hh * 0.5, rz: hh * 0.62, cz: hh * 0.06 },
    ], { n: 16 }));
    k.add('head', hr.ink, limb([[hh * 0.74, hh * 0.05, hh * 0.46], [hh * 1.09, hh * 0.05, hh * 0.15]], { z: -hh * 0.02 }));
  } else if (hr.kind === 'beanie') {
    k.add('head', hr.ink, hairCap(hh, { front: 0.68, back: 0.25, grow: 0.11 }));
  }

  // the torso
  const up = p.upper;
  const lw = p.lower;
  const W = 0.086 * H * fat * (p.hips ?? 1);
  const pelvisInk = lw.kind === 'skirt' ? up.under ?? lw.ink : lw.ink;
  k.add('pelvis', pelvisInk, loft([
    { y: -0.06 * H, rx: W * 0.86, rz: 0.054 * H * Math.sqrt(fat) },
    { y: -0.025 * H, rx: W, rz: 0.066 * H * Math.sqrt(fat) },
    { y: 0.03 * H, rx: W * 0.94, rz: 0.06 * H * Math.sqrt(fat) },
    { y: 0.08 * H, rx: W * 0.84, rz: 0.054 * H * Math.sqrt(fat) },
  ], { n: 12 }));

  const CW = 0.092 * H * Math.pow(fat, 0.8) * (p.shoulders ?? 1);
  const CD = 0.061 * H * Math.pow(fat, 0.85);
  const SH = b.shoulderW * 0.98;
  const waist = 0.8 * Math.max(W, CW);
  const coatInk = up.kind === 'bib' || up.kind === 'vest' ? up.under ?? up.ink : up.ink;
  // the chest (from below the waist, as a jacket's body hangs, up to the neck)
  const hemY = up.kind === 'jacket' || up.kind === 'hoodie' || up.kind === 'sweater' ? -b.spine + 0.04 * H : -0.05 * H;
  const PD = 0.06 * H * Math.sqrt(fat);
  k.add('chest', coatInk, loft([
    { y: hemY, rx: Math.max(W, CW * 0.86) * 1.08, rz: Math.max(CD, PD) * 1.12, cz: 0 },
    { y: hemY + 0.03 * H, rx: Math.max(W, CW * 0.86) * 1.05, rz: Math.max(CD, PD) * 1.08 },
    { y: -0.04 * H, rx: waist, rz: CD * 0.96 },
    { y: 0.03 * H, rx: CW * 0.94, rz: CD * 1.0, cz: 0.002 * H },
    { y: 0.1 * H, rx: CW * 1.0, rz: CD * 1.06, cz: 0.004 * H },
    // sweep 9: the shoulders slope to the neck (they were a flat shelf with square corners)
    { y: b.chest - 0.05 * H, rx: SH * 0.97, rz: CD * 0.9 },
    { y: b.chest - 0.03 * H, rx: SH * 0.86, rz: CD * 0.78 },
    { y: b.chest - 0.012 * H, rx: SH * 0.58, rz: CD * 0.62 },
    { y: b.chest + 0.008 * H, rx: 0.038 * H * Math.sqrt(fat), rz: 0.035 * H * Math.sqrt(fat) },
  ], { n: 14 }));
  // a hem band and a collar
  const trim = up.trim ?? up.ink;
  if (up.kind !== 'bib' && up.kind !== 'vest' && up.kind !== 'coverall') {
    k.add('chest', trim, loft([
      { y: hemY, rx: Math.max(W, CW * 0.86) * 1.11, rz: Math.max(CD, PD) * 1.16 },
      { y: hemY + 0.018 * H, rx: Math.max(W, CW * 0.86) * 1.1, rz: Math.max(CD, PD) * 1.15 },
    ], { n: 14 }));
  }
  if (up.kind === 'hoodie') {
    // the hood down on the shoulders
    k.add('chest', trim, loft([
      { y: b.chest - 0.03 * H, rx: 0.055 * H, rz: 0.05 * H, cz: -0.022 * H },
      { y: b.chest + 0.008 * H, rx: 0.072 * H, rz: 0.058 * H, cz: -0.026 * H },
      { y: b.chest + 0.034 * H, rx: 0.052 * H, rz: 0.044 * H, cz: -0.03 * H },
    ], { n: 12 }));
  } else {
    k.add('chest', up.kind === 'sweater' ? up.under ?? trim : trim, loft([
      { y: b.chest - 0.012 * H, rx: 0.046 * H * Math.sqrt(fat), rz: 0.043 * H * Math.sqrt(fat) },
      { y: b.chest + 0.014 * H, rx: 0.036 * H * Math.sqrt(fat), rz: 0.036 * H * Math.sqrt(fat) },
    ], { n: 12 }));
  }
  if (up.kind === 'bib') {
    // a bib-and-brace: the bib on the chest, the back panel, two straps over the shoulders
    k.add('chest', up.ink, loft([
      { y: -0.045 * H, rx: waist * 1.03, rz: CD * 1.03 },
      { y: 0.03 * H, rx: CW * 0.8, rz: CD * 1.06, cz: 0.003 * H },
      { y: 0.095 * H, rx: CW * 0.6, rz: CD * 1.1, cz: 0.004 * H },
    ], { n: 14 }));
    for (const s of [-1, 1]) k.add('chest', up.ink, tube([[s * 0.05 * H, 0.09 * H, CD * 1.03], [s * 0.066 * H, b.chest - 0.014 * H, CD * 0.46], [s * 0.066 * H, b.chest - 0.014 * H, -CD * 0.52], [s * 0.042 * H, 0.08 * H, -CD * 1.06]], 0.0085 * H));
  }
  if (up.kind === 'vest') {
    // a high-visibility vest over the shirt, with two pale bands
    k.add('chest', up.ink, loft([
      { y: -0.07 * H, rx: Math.max(W, CW * 0.86) * 1.07, rz: CD * 1.1 },
      { y: 0.02 * H, rx: CW * 1.02, rz: CD * 1.08 },
      { y: 0.1 * H, rx: CW * 1.05, rz: CD * 1.12, cz: 0.004 * H },
      { y: b.chest - 0.035 * H, rx: SH * 0.82, rz: CD * 0.9 },
      { y: b.chest - 0.018 * H, rx: SH * 0.6, rz: CD * 0.7 },
    ], { n: 14 }));
    if (up.band) {
      for (const y of [-0.025 * H, 0.04 * H]) {
        k.add('chest', up.band, loft([
          { y, rx: Math.max(W * 0.98, CW * 0.98) * 1.09, rz: CD * 1.15 },
          { y: y + 0.016 * H, rx: Math.max(W * 0.98, CW * 0.98) * 1.09, rz: CD * 1.15 },
        ], { n: 14 }));
      }
    }
  }
  if (up.kind === 'coverall') {
    // a belt, and a collar's line
    k.add('chest', trim, loft([
      { y: -b.spine * 0.48 - 0.008 * H, rx: waist * 1.04, rz: CD * 1.0 },
      { y: -b.spine * 0.48 + 0.01 * H, rx: waist * 1.04, rz: CD * 1.0 },
    ], { n: 14 }));
  }

  // the arms and hands
  const AR = 0.033 * H * Math.pow(fat, 0.8);
  const sleeve = up.kind === 'vest' || up.kind === 'bib' ? up.under ?? up.ink : up.ink;
  for (const side of ['L', 'R'] as const) {
    const armB = `arm${side}` as BoneName;
    const foreB = `fore${side}` as BoneName;
    const handB = `hand${side}` as BoneName;
    const sign = side === 'L' ? 1 : -1;
    // the shoulder's round and the upper arm
    k.add(armB, sleeve, loft([
      { y: 0.022 * H, rx: AR * 0.7, rz: AR * 0.72 },
      { y: 0.002 * H, rx: AR * 1.14, rz: AR * 1.14 },
      { y: -0.06 * H, rx: AR * 1.02, rz: AR * 1.05 },
      { y: -b.upperArm, rx: AR * 0.82, rz: AR * 0.82 },
      { y: -b.upperArm - 0.012 * H, rx: AR * 0.72, rz: AR * 0.72 },
    ], { n: 10 }));
    const rolled = up.kind === 'coverall';
    const foreInk = rolled ? p.skin : sleeve;
    k.add(foreB, foreInk, loft([
      { y: 0.014 * H, rx: AR * 0.76, rz: AR * 0.76 },
      { y: -0.04 * H, rx: AR * 0.86, rz: AR * 0.86 },
      { y: -b.foreArm * 0.72, rx: AR * 0.66, rz: AR * 0.62 },
      { y: -b.foreArm, rx: AR * 0.56, rz: AR * 0.5 },
    ], { n: 10 }));
    // a cuff, or a rolled sleeve at the elbow
    if (rolled) {
      k.add(foreB, up.ink, loft([
        { y: 0.008 * H, rx: AR * 0.9, rz: AR * 0.9 },
        { y: -0.018 * H, rx: AR * 0.95, rz: AR * 0.95 },
      ], { n: 10 }));
    } else {
      k.add(foreB, trim, loft([
        { y: -b.foreArm + 0.014 * H, rx: AR * 0.68, rz: AR * 0.62 },
        { y: -b.foreArm - 0.002 * H, rx: AR * 0.68, rz: AR * 0.62 },
      ], { n: 10 }));
    }
    k.add(handB, p.skin, ...handGeo(H, sign, Math.pow(fat, 0.2)));
  }

  // the legs
  const LT = 0.064 * H * Math.pow(fat, 0.85);
  const legInk = lw.ink;
  for (const side of ['L', 'R'] as const) {
    const th = `thigh${side}` as BoneName;
    const sh = `shin${side}` as BoneName;
    const ft = `foot${side}` as BoneName;
    const to = `toe${side}` as BoneName;
    const bare = lw.kind === 'skirt';
    const thighInk = bare ? p.skin : legInk;
    const shinInk = bare ? p.skin : legInk;
    k.add(th, thighInk, loft([
      { y: 0.028 * H, rx: LT * 0.8, rz: LT * 0.88 },
      { y: -0.02 * H, rx: LT, rz: LT * 1.04 },
      { y: -b.thigh * 0.55, rx: LT * 0.84, rz: LT * 0.88 },
      { y: -b.thigh, rx: LT * 0.66, rz: LT * 0.68 },
      { y: -b.thigh - 0.014 * H, rx: LT * 0.6, rz: LT * 0.6 },
    ], { n: 10 }));
    // the trouser leg hangs straight, a bare calf has its shape
    const SR = bare ? 0.036 * H * Math.pow(fat, 0.6) : 0.046 * H * Math.pow(fat, 0.8);
    k.add(sh, shinInk, bare
      ? loft([
        { y: 0.012 * H, rx: SR * 0.82, rz: SR * 0.86 },
        { y: -b.shin * 0.28, rx: SR, rz: SR * 1.1, cz: -0.004 * H },
        { y: -b.shin * 0.7, rx: SR * 0.66, rz: SR * 0.7 },
        { y: -b.shin, rx: SR * 0.56, rz: SR * 0.6 },
      ], { n: 10 })
      : loft([
        { y: 0.012 * H, rx: LT * 0.62, rz: LT * 0.64 },
        { y: -b.shin * 0.3, rx: SR * 0.96, rz: SR * 1.0, cz: -0.002 * H },
        { y: -b.shin * 0.92, rx: SR * 0.88, rz: SR * 0.94 },
        { y: -b.shin + 0.006 * H, rx: SR * 0.9, rz: SR * 0.96 },
      ], { n: 10 }));
    if (!bare && lw.cuff) {
      k.add(sh, lw.cuff, loft([
        { y: -b.shin + 0.02 * H, rx: SR * 0.92, rz: SR * 0.98 },
        { y: -b.shin + 0.004 * H, rx: SR * 0.94, rz: SR * 1.0 },
      ], { n: 10 }));
    }
    k.add(ft, p.shoes, shoeB.foot);
    k.add(to, p.shoes, shoeB.toe);
  }
  if (lw.kind === 'skirt') {
    // the skirt (bone `hem` widens front to back with the stride)
    const SW = W * 1.05;
    k.add('hem', lw.ink, loft([
      { y: 0.07 * H, rx: SW * 0.86, rz: 0.05 * H * Math.sqrt(fat) },
      { y: 0.0, rx: SW, rz: 0.062 * H * Math.sqrt(fat) },
      { y: -0.1 * H, rx: SW * 1.07, rz: 0.07 * H * Math.sqrt(fat) },
      { y: -0.24 * H, rx: SW * 1.16, rz: 0.076 * H * Math.sqrt(fat) },
      { y: -0.285 * H, rx: SW * 1.18, rz: 0.079 * H * Math.sqrt(fat) },
    ], { n: 14 }));
  }

  // what they carry
  for (const g of p.gear ?? []) {
    if (g === 'tin') {
      // a lunch tin, by its handle (right hand: it hangs from the fingers)
      const y0 = -0.075 * H;
      k.add('handR', '#8B8F8E', softBox(0.11 * H, 0.076 * H, 0.05 * H, [0, y0 - 0.052 * H, 0.012 * H]));
      k.add('handR', '#5F6363', softBox(0.112 * H, 0.008 * H, 0.052 * H, [0, y0 - 0.03 * H, 0.012 * H]));
      k.add('handR', '#3A3E3E', tube([[-0.02 * H, y0 - 0.014 * H, 0.012 * H], [-0.018 * H, y0 + 0.01 * H, 0.012 * H], [0.018 * H, y0 + 0.01 * H, 0.012 * H], [0.02 * H, y0 - 0.014 * H, 0.012 * H]], 0.0035 * H));
    } else if (g === 'satchel') {
      // a satchel at the right hip, its strap across the chest to the left shoulder
      const R = CW * 1.04;
      k.add('pelvis', '#7A5636', softBox(0.03 * H, 0.1 * H, 0.13 * H, [-(W + 0.016 * H), -0.04 * H, -0.006 * H]));
      k.add('pelvis', '#5F4228', softBox(0.034 * H, 0.04 * H, 0.134 * H, [-(W + 0.017 * H), -0.012 * H, -0.006 * H]));
      k.add('chest', '#5F4228', tube([[R * 0.74, b.chest - 0.018 * H, CD * 0.62], [R * 0.2, 0.09 * H, CD * 1.14], [-R * 0.92, -0.05 * H, CD * 0.84]], 0.0065 * H));
      k.add('chest', '#5F4228', tube([[R * 0.74, b.chest - 0.018 * H, -CD * 0.56], [R * 0.2, 0.09 * H, -CD * 1.1], [-R * 0.92, -0.05 * H, -CD * 0.84]], 0.0065 * H));
    } else if (g === 'pack') {
      // a small backpack
      k.add('chest', '#3F4A58', loft([
        { y: -0.045 * H, rx: 0.058 * H, rz: 0.032 * H, cz: -CD - 0.024 * H, p: 3 },
        { y: 0.0, rx: 0.068 * H, rz: 0.042 * H, cz: -CD - 0.03 * H, p: 3 },
        { y: 0.075 * H, rx: 0.062 * H, rz: 0.038 * H, cz: -CD - 0.028 * H, p: 3 },
        { y: 0.105 * H, rx: 0.045 * H, rz: 0.022 * H, cz: -CD - 0.02 * H, p: 3 },
      ], { n: 12 }));
      k.add('chest', '#2F3844', softBox(0.076 * H, 0.012 * H, 0.012 * H, [0, 0.05 * H, -CD - 0.066 * H]));
      for (const s of [-1, 1]) k.add('chest', '#2F3844', tube([[s * 0.05 * H, 0.09 * H, CD * 0.95], [s * 0.06 * H, b.chest - 0.012 * H, CD * 0.3], [s * 0.054 * H, b.chest - 0.024 * H, -CD * 0.9]], 0.0065 * H));
    } else if (g === 'cup') {
      // a tin cup in the right hand, level whatever the arm is doing (near enough: the arm hardly moves)
      k.add('handR', '#C5C2B6', loft([
        { y: -0.065 * H, rx: 0.018 * H, rz: 0.018 * H, cz: 0.022 * H },
        { y: -0.025 * H, rx: 0.021 * H, rz: 0.021 * H, cz: 0.022 * H },
      ], { n: 10 }));
    }
  }
  return { kit: k, build: b };
}

// ───────────────────────────────────────────────────────────── the android

/** the android's measures (sweep 9): a head taller than most, long in the leg, broad shoulders over a real chest, a narrower
 *  waist and the hips of a body; a neck of ordinary length (it was a long black rod under an egg) */
export const ANDROID_BUILD = makeBuild(ANDROID_H, { legs: 1.04, shoulders: 1.04, hips: 0.95, neck: 1.1 });
/**
 * The android's walk (sweep 9): calm and even, at the column's pace, but a real walk. `COLUMN.perBeat` steps a beat (it
 * stepped once a beat, 68 a minute: at that cadence the legs swung in slow motion and both feet stood down together for
 * half a second, a careful shuffle); arms swinging from the shoulder against the legs, the forearm a little late; the
 * shoulders turning against the hips; the head level, the eyes a little down the road.
 */
export const ANDROID_GAIT: Gait = baseGait(ANDROID_H, {
  stride: COLUMN.stride,
  duty: 0.61,
  bob: 0.0095 * ANDROID_H,
  sway: 0.012 * ANDROID_H,
  pelvisYaw: 0.1,
  pelvisRoll: 0.04,
  chestYaw: 0.12,
  chestRoll: 0.022,
  lean: 0.02,
  stoop: 0,
  headPitch: 0.06,
  headYaw: 0.1,
  heelStrike: 0.3,
  toeOff: 0.58,
  clearance: 0.022 * ANDROID_H,
  armSwing: 0.34,
  armFwd: 0.03,
  elbow: 0.2,
  elbowSwing: 0.3,
  armLag: 0.05,
  armOut: 0.1,
});
/** the android's inks: porcelain enamel plates, a cooler second block, sumi joints and visor, one machine-blue seam */
export const ANDROID_INK = { shell: '#E9E7DD', shade: '#8FA0AE', hi: '#FBF9F1', plate: '#AEB8BC', joint: '#23252B', light: '#4F73FF', seal: '#C8452D' };
/**
 * The android's head (sweep 9; head heights from the chin, `hh` of the body): a porcelain head of a person's shape, a
 * dark visor across the eyes from temple to temple with one fine machine-blue line in it (a calm, level look, nothing that
 * glares), round ear plates, and the blue seam from the visor over the crown to the nape. It faced nowhere before: an egg.
 */
const ANDROID_HEAD = {
  hh: 0.122,
  rows: [[0, 0.17, 0.2, 0.07], [0.1, 0.25, 0.3, 0.05], [0.25, 0.32, 0.375, 0.02], [0.45, 0.37, 0.425, 0], [0.65, 0.385, 0.445, -0.02], [0.82, 0.345, 0.4, -0.03], [0.93, 0.245, 0.29, -0.03], [1, 0.06, 0.07, -0.03]] as [number, number, number, number][],
  visor: { y0: 0.43, y1: 0.6, a: 1.28, lift: 0.035 },
  eye: { y0: 0.503, y1: 0.522, a: 0.98, lift: 0.07 },
  ear: { y: 0.47, r: 0.1, core: 0.07, w: 0.045 },
};

function buildAndroid(inks: Map<string, FigInk>) {
  const H = ANDROID_H;
  const b = ANDROID_BUILD;
  const I = ANDROID_INK;
  const k = new Kit();
  inks.set(I.shell, { ink: I.shell, shade: I.shade, hi: I.hi, hiAt: 0.8, shadeAt: 0.0, grain: 0.14 });
  inks.set(I.plate, { ink: I.plate, shade: '#73828F', shadeAt: 0.02, grain: 0.14 });
  inks.set(I.joint, { ink: I.joint, shade: '#101116', shadeAt: 0.1, grain: 0.1 });
  inks.set(I.light, { ink: I.light, shade: I.light, grain: 0 });
  inks.set(I.seal, { ink: I.seal, grain: 0.2 });
  const AH = ANDROID_HEAD;
  const hh = AH.hh * H;

  // ── the head
  const headP = profile(AH.rows.map(([f, rx, rz, cz]) => [f * hh, rx * hh, rz * hh, cz * hh]));
  k.add('head', I.shell, loftProfile(headP, [0, 0.05, 0.1, 0.18, 0.25, 0.35, 0.45, 0.55, 0.65, 0.74, 0.82, 0.88, 0.93, 0.97, 1].map((f) => f * hh), 20));
  k.add('head', I.joint, surfPatch(headP, AH.visor.y0 * hh, AH.visor.y1 * hh, -AH.visor.a, AH.visor.a, AH.visor.lift, 5, 18));
  k.add('head', I.light, surfPatch(headP, AH.eye.y0 * hh, AH.eye.y1 * hh, -AH.eye.a, AH.eye.a, AH.eye.lift, 1, 14));
  for (const sd of [-1, 1]) {
    const e = headP(AH.ear.y * hh);
    const disc = (r: number, w: number, out: number) => {
      const g = new THREE.CylinderGeometry(r, r, w, 16);
      g.rotateZ(Math.PI / 2);
      g.translate(sd * (e.rx + out), AH.ear.y * hh, e.cz - 0.03 * hh);
      return mergeReady(g);
    };
    // a plain plate (a dark core read as an eye in profile)
    k.add('head', I.shell, disc(AH.ear.r * hh, AH.ear.w * hh, 0.0));
    k.add('head', I.plate, disc(AH.ear.core * hh, AH.ear.w * hh, 0.01 * hh));
  }
  {
    // the seam: a thin strip on the head's midline, from the visor's top over the crown down to the nape
    const pos: number[] = [];
    const idx: number[] = [];
    const half = 0.028 * hh;
    const N = 28;
    const f0 = AH.visor.y1 + 0.02;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const f = u < 0.5 ? f0 + (1 - f0) * Math.sin(u * Math.PI) : 0.3 + (1 - 0.3) * Math.sin(u * Math.PI);
      const front = u < 0.5 ? 1 : -1;
      const sec = headP(Math.min(0.995, f) * hh);
      const z = sec.cz + front * sec.rz * 1.03;
      const lift = f > 0.97 ? 0.014 * hh : 0;
      pos.push(-half, f * hh + lift, z, half, f * hh + lift, z);
      if (i < N) {
        const v = i * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.add('head', I.light, g);
  }
  // the neck: a dark column of an ordinary person's thickness, two pale collars on it (it reads as jointed)
  k.add('head', I.joint, limb([[-b.neck - 0.03 * H, 0.026 * H, 0.024 * H], [0.1 * hh, 0.022 * H, 0.021 * H]]));
  for (const y of [-b.neck * 0.62, -b.neck * 0.05]) k.add('head', I.shell, limb([[y - 0.006 * H, 0.0275 * H, 0.0255 * H], [y + 0.006 * H, 0.0275 * H, 0.0255 * H]]));

  // ── the chest: a porcelain thorax, broad at the shoulders and deep in the chest, narrowing to the ribs
  const CW = 0.104 * H;
  const CD = 0.062 * H;
  const chestP = profile([
    [0.02 * H, 0.07 * H, 0.05 * H, 0],
    [0.06 * H, 0.086 * H, 0.058 * H, 0.002 * H],
    [0.1 * H, 0.099 * H, CD, 0.004 * H],
    [b.chest - 0.045 * H, CW, CD * 0.96, 0.002 * H],
    [b.chest - 0.022 * H, CW * 0.84, CD * 0.8, 0],
    [b.chest - 0.006 * H, 0.052 * H, 0.04 * H, 0],
    [b.chest + 0.004 * H, 0.032 * H, 0.029 * H, 0],
  ], 2.6);
  k.add('chest', I.shell, loftProfile(chestP, [0.02, 0.04, 0.06, 0.08, 0.1, 0.12].map((y) => y * H).concat([b.chest - 0.045 * H, b.chest - 0.033 * H, b.chest - 0.022 * H, b.chest - 0.006 * H, b.chest + 0.004 * H]), 18));
  // the waist: a dark core with two pale plates over it, a belly's; the dark between them shows the chest turning on the hips
  k.add('chest', I.joint, loft([
    { y: -b.spine + 0.03 * H, rx: 0.06 * H, rz: 0.045 * H, p: 2.4 },
    { y: -0.04 * H, rx: 0.058 * H, rz: 0.044 * H, p: 2.4 },
    { y: 0.03 * H, rx: 0.064 * H, rz: 0.047 * H, p: 2.4 },
  ], { n: 16 }));
  for (const [y, h] of [[-0.058 * H, 0.032 * H], [-0.012 * H, 0.03 * H]]) {
    k.add('chest', I.shell, loft([
      { y: y - h / 2, rx: 0.062 * H, rz: 0.047 * H, p: 2.5 },
      { y: y - h / 2 + 0.005 * H, rx: 0.066 * H, rz: 0.05 * H, p: 2.5 },
      { y: y + h / 2 - 0.005 * H, rx: 0.067 * H, rz: 0.051 * H, p: 2.5 },
      { y: y + h / 2, rx: 0.063 * H, rz: 0.048 * H, p: 2.5 },
    ], { n: 16 }));
  }
  // the seam goes on down the back, and the maker's small vermilion seal on the right shoulder blade
  k.add('chest', I.light, surfPatch(chestP, 0.03 * H, b.chest - 0.02 * H, Math.PI - 0.07, Math.PI + 0.07, 0.03, 8, 2));
  k.add('chest', I.seal, surfPatch(chestP, b.chest - 0.06 * H, b.chest - 0.04 * H, Math.PI + 0.32, Math.PI + 0.52, 0.03, 2, 3));

  // ── the hips: a pelvis of a body's width, the thighs' roots inside it
  k.add('pelvis', I.shell, loft([
    { y: -0.066 * H, rx: 0.045 * H, rz: 0.038 * H, p: 2.4 },
    { y: -0.05 * H, rx: 0.07 * H, rz: 0.048 * H, p: 2.5 },
    { y: -0.025 * H, rx: 0.083 * H, rz: 0.054 * H, p: 2.6 },
    { y: 0.012 * H, rx: 0.084 * H, rz: 0.055 * H, p: 2.6 },
    { y: 0.04 * H, rx: 0.072 * H, rz: 0.049 * H, p: 2.5 },
    { y: 0.05 * H, rx: 0.06 * H, rz: 0.043 * H, p: 2.4 },
  ], { n: 16 }));

  // ── the limbs: porcelain shells with the forms of a body (a shoulder's round, the upper arm, a forearm that tapers to the
  //    wrist, a thigh, a knee cap, a calf), sumi joints showing only where the shells part
  const shell = (rows: [number, number, number, number?][], n = 18) => loft(rows.map(([y, rx, rz, cz]) => ({ y, rx, rz, cz: cz ?? 0 })), { n });
  const ball = (r: number, c: [number, number, number] = [0, 0, 0]) => mergeReady(blob(r, r, r, c));
  for (const side of ['L', 'R'] as const) {
    const armB = `arm${side}` as BoneName;
    const foreB = `fore${side}` as BoneName;
    const handB = `hand${side}` as BoneName;
    const th = `thigh${side}` as BoneName;
    const sh = `shin${side}` as BoneName;
    const ft = `foot${side}` as BoneName;
    const to = `toe${side}` as BoneName;
    const sign = side === 'L' ? 1 : -1;
    // the shoulder: a round cap over a dark joint
    k.add(armB, I.joint, ball(0.026 * H));
    k.add(armB, I.shell, shell([[0.036 * H, 0.012 * H, 0.013 * H], [0.03 * H, 0.033 * H, 0.035 * H], [0.008 * H, 0.043 * H, 0.044 * H], [-0.022 * H, 0.04 * H, 0.041 * H], [-0.04 * H, 0.031 * H, 0.033 * H], [-0.046 * H, 0.022 * H, 0.024 * H]]));
    // the upper arm and the elbow
    k.add(armB, I.shell, shell([[-0.04 * H, 0.025 * H, 0.027 * H], [-0.06 * H, 0.029 * H, 0.031 * H, 0.002 * H], [-0.11 * H, 0.028 * H, 0.03 * H, 0.002 * H], [-b.upperArm + 0.018 * H, 0.022 * H, 0.023 * H], [-b.upperArm + 0.008 * H, 0.016 * H, 0.017 * H]]));
    k.add(foreB, I.joint, ball(0.019 * H));
    k.add(foreB, I.shell, shell([[-0.008 * H, 0.017 * H, 0.018 * H], [-0.02 * H, 0.025 * H, 0.026 * H], [-0.045 * H, 0.027 * H, 0.026 * H, 0.002 * H], [-b.foreArm * 0.7, 0.021 * H, 0.019 * H], [-b.foreArm + 0.01 * H, 0.016 * H, 0.014 * H], [-b.foreArm + 0.002 * H, 0.012 * H, 0.011 * H]]));
    // the hand: a jointed hand in the plates' grey (a thumb and four fingers, not a black mitten)
    k.add(handB, I.joint, ball(0.012 * H));
    k.add(handB, I.plate, ...handGeo(H, sign, 1.0, 0.95));
    // the thigh, the knee and its cap, the shin with its calf, the ankle
    k.add(th, I.joint, ball(0.032 * H));
    k.add(th, I.shell, shell([[0.012 * H, 0.04 * H, 0.043 * H], [-0.012 * H, 0.05 * H, 0.054 * H], [-b.thigh * 0.35, 0.049 * H, 0.052 * H, 0.003 * H], [-b.thigh * 0.78, 0.036 * H, 0.038 * H, 0.002 * H], [-b.thigh + 0.016 * H, 0.029 * H, 0.03 * H], [-b.thigh + 0.006 * H, 0.022 * H, 0.023 * H]]));
    k.add(sh, I.joint, ball(0.024 * H));
    k.add(sh, I.shell, mergeReady(blob(0.016 * H, 0.019 * H, 0.011 * H, [0, 0.002 * H, 0.019 * H])));
    k.add(sh, I.shell, shell([[-0.016 * H, 0.025 * H, 0.026 * H], [-0.03 * H, 0.031 * H, 0.034 * H, -0.002 * H], [-b.shin * 0.3, 0.034 * H, 0.039 * H, -0.006 * H], [-b.shin * 0.72, 0.024 * H, 0.025 * H, -0.002 * H], [-b.shin + 0.012 * H, 0.019 * H, 0.019 * H], [-b.shin + 0.004 * H, 0.014 * H, 0.014 * H]]));
    k.add(ft, I.joint, ball(0.016 * H));
    const shoe = shoeGeo(b, H, { wide: 0.82, tall: 0.85, pointed: 1 });
    k.add(ft, I.shell, shoe.foot);
    k.add(to, I.joint, shoe.toe);
  }
  return { kit: k, build: b };
}

// ───────────────────────────────────────────────────────────── a figure on the road

/** one body, its parts merged per bone and ink; the same geometry can be shared by many figures */
interface Rig {
  parts: { bone: BoneName; ink: string; geo: THREE.BufferGeometry }[];
  build: Build;
}

function mergeKit(kit: Kit, build: Build): Rig {
  const by = new Map<string, { bone: BoneName; ink: string; geos: THREE.BufferGeometry[] }>();
  for (const p of kit.parts) {
    const key = `${p.bone}|${p.ink}`;
    if (!by.has(key)) by.set(key, { bone: p.bone, ink: p.ink, geos: [] });
    by.get(key)!.geos.push(p.geo);
  }
  const parts: Rig['parts'] = [];
  for (const { bone, ink, geos } of by.values()) {
    const clean = geos.map((g) => {
      const c = g.index ? g : g;
      if (!c.getAttribute('normal')) c.computeVertexNormals();
      for (const name of Object.keys(c.attributes)) if (name !== 'position' && name !== 'normal') c.deleteAttribute(name);
      return c;
    });
    const merged = clean.length === 1 ? clean[0] : mergeGeometries(clean, false);
    merged.computeBoundingSphere();
    // a generous bound: the bone's matrix may scale (the skirt), and the culling sphere must not clip a line
    merged.boundingSphere!.radius *= 1.6;
    parts.push({ bone, ink, geo: merged });
  }
  return { parts, build };
}

let RIGS: { android: Rig; people: Rig[]; inks: Map<string, FigInk> } | null = null;
function rigs() {
  if (RIGS) return RIGS;
  const inks = new Map<string, FigInk>();
  const a = buildAndroid(inks);
  const android = mergeKit(a.kit, a.build);
  const people = PEOPLE.map((p) => {
    const d = dressPerson(p, inks);
    return mergeKit(d.kit, d.build);
  });
  RIGS = { android, people, inks };
  return RIGS;
}

/** a person's measures (for the checks) */
export const peopleRigBuild = (i: number) => rigs().people[i].build;

class Figure {
  readonly root = new THREE.Group();
  readonly pose: Pose = newPose();
  private meshes: { mesh: THREE.Object3D; bone: BoneName }[] = [];
  private shadow: THREE.Mesh;
  private shadowMat: THREE.ShaderMaterial;
  constructor(rig: Rig, mats: Map<string, THREE.ShaderMaterial>, hull: THREE.ShaderMaterial, private H: number, private bulk: number, seed: number, regShadow: (m: THREE.ShaderMaterial) => void) {
    for (const p of rig.parts) {
      const mesh = new THREE.Mesh(p.geo, mats.get(p.ink)!);
      mesh.matrixAutoUpdate = false;
      const h = new THREE.Mesh(p.geo, hull);
      h.matrixAutoUpdate = false;
      this.root.add(mesh, h);
      this.meshes.push({ mesh, bone: p.bone }, { mesh: h, bone: p.bone });
    }
    this.shadowMat = shadowMaterial(seed);
    regShadow(this.shadowMat);
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(g, this.shadowMat);
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 1;
    this.root.add(this.shadow);
    this.root.matrixAutoUpdate = false;
  }
  apply() {
    for (const { mesh, bone } of this.meshes) {
      mesh.matrix.copy(this.pose.m[bone]);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }
  /** the shadow on the ground: each joint falls (kx, kz) per unit of its height */
  shade(kx: number, kz: number, amt: number) {
    const p = this.pose;
    const H = this.H;
    const f = this.bulk;
    const caps = this.shadowMat.uniforms.uCap.value as THREE.Vector4[];
    const rads = this.shadowMat.uniforms.uCapR.value as Float32Array;
    const set = (i: number, a: THREE.Vector3, b: THREE.Vector3, r: number) => {
      caps[i].set(a.x + a.y * kx, a.z + a.y * kz, b.x + b.y * kx, b.z + b.y * kz);
      rads[i] = r;
    };
    set(0, p.heelL, p.toeL, 0.024 * H);
    set(1, p.heelR, p.toeR, 0.024 * H);
    set(2, p.ankleL, p.kneeL, 0.036 * H * f);
    set(3, p.ankleR, p.kneeR, 0.036 * H * f);
    set(4, p.kneeL, p.hipL, 0.052 * H * f);
    set(5, p.kneeR, p.hipR, 0.052 * H * f);
    set(6, p.pelvis, p.neck, 0.078 * H * f);
    set(7, p.neck, p.head.clone().setY(p.head.y + 0.09 * H), 0.052 * H);
    set(8, p.shoulderL, p.elbowL, 0.024 * H * f);
    set(9, p.elbowL, p.wristL, 0.02 * H * f);
    set(10, p.shoulderR, p.elbowR, 0.024 * H * f);
    set(11, p.elbowR, p.wristR, 0.02 * H * f);
    this.shadowMat.uniforms.uAmt.value = amt;
    // the quad that holds it
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < 12; i++) {
      const c = caps[i];
      x0 = Math.min(x0, c.x, c.z);
      x1 = Math.max(x1, c.x, c.z);
      z0 = Math.min(z0, c.y, c.w);
      z1 = Math.max(z1, c.y, c.w);
    }
    const pad = 0.14 * H;
    this.shadow.position.set((x0 + x1) / 2, 0.016, (z0 + z1) / 2);
    this.shadow.scale.set(x1 - x0 + pad * 2, 1, z1 - z0 + pad * 2);
    this.shadow.updateMatrix();
    this.shadow.matrixWorldNeedsUpdate = true;
  }
}

/** the head's turn towards an android passing: at most `yaw` radians, easing in from `far` world units away and full at `near` */
export const GLANCE = { yaw: 0.62, far: 2.6, near: 1.0 };

/** a person's lane, and how far along it they start (just inside the door's dark) */
const PERSON_LANES = new Map<number, Lane>();
export function personLane(P: Person) {
  let l = PERSON_LANES.get(P.lane);
  if (!l) {
    l = new Lane(ROAD_MAIN, P.lane, true);
    PERSON_LANES.set(P.lane, l);
  }
  return l;
}
/** the arc length along a lane where it first (from `fromEnd`: last) crosses a z */
export function arcAtZ(lane: Lane, z: number, fromEnd: boolean) {
  let best = 0;
  let bd = 1e9;
  for (let s = 0; s <= lane.length; s += 0.1) {
    const d = Math.abs(lane.at(s).z - z);
    // on the door's stretch only: the causeway never comes near this z
    if (d < bd && (fromEnd ? s > lane.length - 8 : s < 8)) {
      bd = d;
      best = s;
    }
  }
  return best;
}
const LANE_STARTS = new Map<Lane, number>();
/** where a person is at time t (arc length along their lane), or null when they are not on the road */
export function personS(P: Person, t: number) {
  const lane = personLane(P);
  let s0 = LANE_STARTS.get(lane);
  if (s0 === undefined) {
    s0 = arcAtZ(lane, DOOR.z - DOOR.depth + 0.18, false);
    LANE_STARTS.set(lane, s0);
  }
  const s = s0 + P.speed * (t - P.out);
  return s >= s0 && s <= lane.length - COLUMN.first ? s : null;
}

const _me = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _them = new THREE.Vector3();

const LINEUP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdlineup') ? Number(new URLSearchParams(location.search).get('wdlineup')) : null;
// LOOK-DEV ONLY: `&wdgaps=-16,-18` overrides COLUMN.gaps (to try which slots to leave empty in a shot; folk-where.mts lists them)
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdgaps') !== null) {
  COLUMN.gaps = new URLSearchParams(location.search).get('wdgaps')!.split(',').filter(Boolean).map(Number);
}

/** register a material with the view's blocks */
export interface FolkHost {
  fill: (m: THREE.ShaderMaterial) => void;
  hull: (m: THREE.ShaderMaterial) => void;
  /** machine light: ignores the heat */
  machine: (m: THREE.ShaderMaterial) => void;
}

/**
 * Every figure on the road, in one view. The two files are pure functions of the song's time: the androids' column never
 * ends and keeps its spacing to the millimetre; the people come out of the door on their own schedule and walk off.
 */
export class RoadFolk {
  readonly group = new THREE.Group();
  private androids: Figure[] = [];
  private people: Figure[] = [];
  private toDoor = new Lane(ROAD_MAIN, LANE.android);
  /** arc length along `toDoor` of the door's plane, and where a walker has gone dark inside */
  readonly doorS: number;
  private endS: number;
  /** the androids' speed: `perBeat` steps a beat, two steps a stride */
  readonly androidV = androidSpeed();

  constructor(host: FolkHost) {
    const R = rigs();
    const mats = new Map<string, THREE.ShaderMaterial>();
    for (const [ink, o] of R.inks) {
      const m = figureMaterial(o);
      mats.set(ink, m);
      host.fill(m);
      if (ink === ANDROID_INK.light) host.machine(m);
    }
    // a colour named in the kit but not given its own block settings
    const need = new Set<string>();
    R.android.parts.forEach((p) => need.add(p.ink));
    R.people.forEach((r) => r.parts.forEach((p) => need.add(p.ink)));
    for (const ink of need) {
      if (mats.has(ink)) continue;
      const m = figureMaterial({ ink });
      mats.set(ink, m);
      host.fill(m);
    }
    const hull = hullMaterial();
    host.hull(hull);
    for (let i = 0; i < COLUMN.count; i++) {
      const f = new Figure(R.android, mats, hull, ANDROID_H, 0.84, 700 + i, host.fill);
      this.androids.push(f);
      this.group.add(f.root);
    }
    PEOPLE.forEach((p, i) => {
      const f = new Figure(R.people[i], mats, hull, p.H, p.bulk, 720 + i, host.fill);
      this.people.push(f);
      this.group.add(f.root);
    });
    this.doorS = arcAtZ(this.toDoor, DOOR.z, true);
    this.endS = arcAtZ(this.toDoor, DOOR.z - DOOR.depth + 0.18, true);
  }

  /** the arc length of android slot k at time t: the first slot passes s0 at t = beat0 + a whole number of cycles */
  private columnHead(t: number) {
    return this.androidV * (t - SONG.beat0) + COLUMN.shift * COLUMN.stride;
  }

  /** where each walker is, for the checks: android slots and people, in world coordinates (pure) */
  update(p: { androids: number; humans: number; sun: THREE.Vector3; sunDim: number; ink: number; shadowDir?: [number, number] }, t: number) {
    const { every, count, stride, first } = COLUMN;
    const D = every * stride;
    // shadows: from the sun's place, clamped so a low sun doesn't lay a stripe across the fields
    const K = Math.max(SHADOW.minK, Math.min(SHADOW.maxK, (SHADOW.reach * Math.max(1, -p.sun.z)) / Math.max(6, p.sun.y)));
    const kx = K * (p.shadowDir ?? SHADOW.dir)[0];
    const kz = K * (p.shadowDir ?? SHADOW.dir)[1];
    const amt = SHADOW.amt * (1 - Math.min(1, p.sunDim)) * (1 - Math.min(1, p.ink)) * (p.sun.y > 12 ? 1 : Math.max(0, (p.sun.y - 2) / 10));

    // LOOK-DEV ONLY: `&wdlineup=<arc>` lines everyone up along the causeway from arc length <arc>, walking on the spot in time
    if (LINEUP !== null) {
      const walkAt = (f: Figure, lane: Lane, b: Build, g: Gait, base: number, i: number) => {
        walkPose(lane, b, g, base + i * 1.15 + ((t * g.stride) / 1.6) % (g.stride * 2), i * 0.13, f.pose);
        f.apply();
        f.shade(kx, kz, amt);
        f.root.visible = true;
      };
      this.people.forEach((f, i) => walkAt(f, this.toDoor, rigs().people[i].build, personGait(PEOPLE[i]), LINEUP, i));
      this.androids.forEach((f, i) => {
        f.root.visible = i < 2;
        if (i < 2) walkAt(f, this.toDoor, ANDROID_BUILD, ANDROID_GAIT, LINEUP, 8 + i);
      });
      return;
    }

    // ── the androids: slots a whole number of strides apart, every left foot on the same beat
    const head = this.columnHead(t);
    const on = p.androids > 0.01;
    const span = D * count;
    this.androids.forEach((a, i) => {
      // this mesh's slot: the one whose s lies within [first, first + span)
      const s = first + (((head - i * D - first) % span) + span) % span;
      const vis = on && s < this.endS && !COLUMN.gaps.includes(Math.round((head - s) / D));
      a.root.visible = vis;
      if (!vis) return;
      walkPose(this.toDoor, ANDROID_BUILD, ANDROID_GAIT, s, 0, a.pose);
      a.apply();
      a.shade(kx, kz, s < this.doorS ? amt : 0);
    });

    // ── the people
    const gate = p.humans > 0.001;
    this.people.forEach((f, i) => {
      const P = PEOPLE[i];
      const s = gate ? personS(P, t) : null;
      f.root.visible = s !== null;
      if (s === null) return;
      const lane = personLane(P);
      // the glance: towards the nearest android, as far as a head turns, eased by how close it is (still a pure function of t)
      let look = 0;
      if (P.glance) {
        const me = lane.at(s, _me);
        const tan = lane.tan(s, _tan);
        let best = Infinity;
        for (let k = Math.floor((head - this.endS) / D); k * D <= head - first; k++) {
          if (COLUMN.gaps.includes(k)) continue;
          const q = this.toDoor.at(head - k * D, _them);
          const d = q.distanceTo(me);
          if (d < best) {
            best = d;
            const ang = Math.atan2(tan.z * (q.x - me.x) - tan.x * (q.z - me.z), tan.x * (q.x - me.x) + tan.z * (q.z - me.z));
            look = Math.max(-GLANCE.yaw, Math.min(GLANCE.yaw, ang));
          }
        }
        const u = Math.min(1, Math.max(0, (GLANCE.far - best) / (GLANCE.far - GLANCE.near)));
        look *= P.glance * u * u * (3 - 2 * u);
      }
      walkPose(lane, rigs().people[i].build, personGait(P), s, i * 0.17, f.pose, look);
      f.apply();
      f.shade(kx, kz, f.pose.pelvis.z < DOOR.z + 0.1 ? 0 : amt);
    });
  }
}

export { BONES };
