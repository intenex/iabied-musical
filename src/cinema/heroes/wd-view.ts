import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { WD } from '../songs/world/palette.ts';
import {
  PIGMENT,
  PRINT_GLSL,
  PRINT_VERT,
  paperTexture,
  disp,
  fillMaterial,
  keyMaterial,
  keyLine,
  printShape,
  outline,
  curl,
  cloudBand,
  circle,
  ellipse,
  rect,
  rng,
  setAlpha,
  setPass,
  setHeat,
  setOver,
  hexRGB,
  type PrintMaterial,
  type FillOpts,
} from './wd-print.ts';

/**
 * THE VIEW (No. 12; builder A owns it, every builder returns to it): the 3D
 * world of the film's one shot, the book's first image of Ch. 9: birds on a
 * wire, a field, a factory on the horizon, the hills and the sea, the sun
 * climbing. Rendered through the woodblock look (wd-print.ts). The film is a
 * series of prints of exactly this view; each print is a STATE of it.
 * Storyboard: docs/storyboard-12.md › The idea, Recurring devices 1.
 *
 * ─── API (published; it may only grow) ────────────────────────────────────
 *
 *   const view = new View();                 // build once in setup(); ctx.group.add(view.group)
 *   view.update(viewState(3, { heat: 0.8 }), sub.t);   // every sub-frame: a pure function of (params, t)
 *   viewCam(ctx.cin);                        // THE LOCKED CAMERA (both aspects): the exact framing of every print
 *   printGrade(ctx.cin)                      // (from wd-print.ts) the clean grade the colours are made for
 *   frame(ctx.cin, { view: 3 })              // (from wd-print.ts, in hud()) the print's margin, cartouche, seal
 *
 * viewState(view, over?) → ViewParams: the canonical state of print `view` (1–7; fractional values blend
 * between neighbouring prints), with `over` applied on top. The params (all optional in `over`):
 *   view      1..7    which print (drives the cartouche number, and the defaults below)
 *   sun       0..1    the sun's climb (0 = on the hill line, 1 = high)
 *   sunDim    0..1    the swarm over the sun (View 5): dots of orbiting panels cover and dim it
 *   field     0..1    how much of the farmland is still farmed (View 1 = 0.85; parcels nearest the factory go first)
 *   glass     0..1    solar glass over the parcels (View 4)
 *   factory   0..2    the factory's size (1 = View 1's; 2 = twice the halls)
 *   reactor   0..1    a reactor dome beside the factory (v2's "inelegance")
 *   fusion    0..1    fusion plants on the hills (v3's end)
 *   machines  0..1    machines tiling the hills (View 3)
 *   androids  0..1    how many androids walk the road to the factory (0..ANDROIDS)
 *   humans    0..1    the human travellers on the road (a straw-hatted walker or two)
 *   heat      0..1    the sky and sea bleaching toward white and ochre; printed heat shimmer (Views 3–4)
 *   steam     0..1    Hokusai steam curls rising off the sea (View 4/6)
 *   birds     0..5    birds on the wire (fractional = the last one fading in)
 *   singing   0..1    the birds singing (beaks open, tiny printed notes)
 *   flyOff    0..1    the birds leaving the wire, one by one
 *   smoke     0..1    chimney smoke
 *   ink       0..1    black ink over the whole sheet (View 7): fills go to ink, keylines to a faint grey
 *   wind      0..1    cloud drift and grass sway
 *
 * Intro passes (the print being printed): view.passes({ key, sky, sun, hills, sea, field, road, factory,
 * clouds, birds, poles, androids }) each 0..1 (0 = that block not printed yet, 1 = printed), with optional
 * `wet` (0..1, fresh pigment) per call: view.passes({ field: 0.4 }, { field: 1 }). Unset blocks stay printed.
 * Call it after update() in the same sub-frame (update resets nothing; passes persist until set again).
 *
 * Anchors (world points, fixed: use them for HUD callouts and look-at targets, never the live camera):
 *   ANCHOR.wire, .birds, .pole, .farPole, .factory, .chimney, .road, .field, .sea, .hills, .horizon, .sun
 *   view.birdHead(i) / view.birdFeet(i)    a bird's head / perch point (world), after update()
 *   view.sunCenter()                       the sun's centre (world), after update()
 *
 * Cameras:
 *   viewCam(cin, o?)          the locked view; o.push (0..1, a slow dolly toward the birds), o.drift (0..1, a
 *                             near-imperceptible breathing), o.t (time for the drift). Returns the pose.
 *   viewPose(cin)             { pos, target, fov } of the locked view for this aspect (to build your own moves)
 *   shotOn(cin, at, k, o?)    from the locked view (k = 0) to a close framing of an anchor (k = 1):
 *                             at = 'birds' | 'sun' | 'factory' | 'road' | 'field' | 'sea' | 'hills'
 *
 * Everything is a pure function of (params, t): no state carries between frames.
 */

// ───────────────────────────────────────────────────────────── the world's layout

/** the eye: standing on a low bank, looking up a little at the wire against the sky */
const EYE = new THREE.Vector3(0, 2.4, 14);
/** the ground's far edge and the sky's plane */
const SKY_Z = -270;
const HORIZON_Y = EYE.y; // eye level
/** the near pole (left), the far pole (right) */
const POLE_A = new THREE.Vector3(-3.15, 0, 9.4);
const POLE_B = new THREE.Vector3(8.6, 0, 2.2);
const POLE_A_H = 4.55;
const POLE_B_H = 5.4;
/** the line of smaller poles along the road, receding to the factory */
const ROW_POLES = [-6, -22, -38, -54];
/** the factory complex: the road's end */
const FACTORY = new THREE.Vector3(7.5, 0, -74);
const ROAD = { x0: 1.6, z0: 16, x1: FACTORY.x - 0.6, z1: FACTORY.z + 4, w: 1.5 };
/** the shore: the sea fills the right side beyond this line (x > SHORE.x + SHORE.k * (z - SHORE.z)) */
const SHORE = { x: 15, z: -36, k: -0.3 };
/** birds and androids built (the params scale how many show) */
export const BIRDS = 5;
/** the swallows are drawn larger than life, as a print's foreground subject is */
const BIRD_SCALE = 1.9;
/** which wire the birds sit on (0 upper-near, 1 upper-far, 2 lower-near, 3 lower-far) */
const BIRD_WIRE = 2;
export const ANDROIDS = 14;

export const ANCHOR = {
  wire: new THREE.Vector3(0.4, 3.1, 7.0),
  birds: new THREE.Vector3(0.6, 3.2, 6.9),
  pole: new THREE.Vector3(POLE_A.x, 4.6, POLE_A.z),
  farPole: new THREE.Vector3(POLE_B.x, 6.4, POLE_B.z),
  factory: new THREE.Vector3(FACTORY.x, 4, FACTORY.z),
  chimney: new THREE.Vector3(FACTORY.x + 3.2, 11, FACTORY.z - 2),
  road: new THREE.Vector3(3.6, 0, -18),
  field: new THREE.Vector3(-6, 0, -12),
  sea: new THREE.Vector3(50, 0, -160),
  hills: new THREE.Vector3(-50, 12, -200),
  horizon: new THREE.Vector3(0, HORIZON_Y, SKY_Z),
  sun: new THREE.Vector3(-42, 46, SKY_Z + 10),
};

// ───────────────────────────────────────────────────────────── params

export interface ViewParams {
  view: number;
  sun: number;
  sunDim: number;
  field: number;
  glass: number;
  factory: number;
  reactor: number;
  fusion: number;
  machines: number;
  androids: number;
  humans: number;
  heat: number;
  steam: number;
  birds: number;
  singing: number;
  flyOff: number;
  smoke: number;
  ink: number;
  wind: number;
}

/** the canonical state of each print (docs/storyboard-12.md › The idea) */
export const VIEW_STATES: Record<number, ViewParams> = {
  1: { view: 1, sun: 0.35, sunDim: 0, field: 0.86, glass: 0, factory: 1, reactor: 0, fusion: 0, machines: 0, androids: 0.6, humans: 1, heat: 0, steam: 0, birds: 4, singing: 1, flyOff: 0, smoke: 0.7, ink: 0, wind: 0.5 },
  2: { view: 2, sun: 0.55, sunDim: 0, field: 0.5, glass: 0, factory: 1.7, reactor: 1, fusion: 0, machines: 0.15, androids: 1, humans: 0.5, heat: 0.1, steam: 0, birds: 4, singing: 1, flyOff: 0, smoke: 1, ink: 0, wind: 0.5 },
  3: { view: 3, sun: 0.7, sunDim: 0, field: 0.3, glass: 0, factory: 2, reactor: 1, fusion: 1, machines: 0.8, androids: 1, humans: 0, heat: 0.55, steam: 0, birds: 4, singing: 1, flyOff: 0, smoke: 1, ink: 0, wind: 0.3 },
  4: { view: 4, sun: 0.8, sunDim: 0, field: 0.05, glass: 0.9, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0.6, humans: 0, heat: 0.85, steam: 0.6, birds: 3, singing: 0.6, flyOff: 0, smoke: 1, ink: 0, wind: 0.2 },
  5: { view: 5, sun: 0.82, sunDim: 0.85, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0.3, humans: 0, heat: 0.9, steam: 0.8, birds: 0, singing: 0, flyOff: 1, smoke: 1, ink: 0, wind: 0.2 },
  6: { view: 6, sun: 0.8, sunDim: 0.3, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0, humans: 0, heat: 1, steam: 1, birds: 0, singing: 0, flyOff: 1, smoke: 1, ink: 0, wind: 0.2 },
  7: { view: 7, sun: 0.8, sunDim: 1, field: 0, glass: 1, factory: 2, reactor: 1, fusion: 1, machines: 1, androids: 0, humans: 0, heat: 1, steam: 0, birds: 0, singing: 0, flyOff: 0, smoke: 0, ink: 1, wind: 0 },
};

/** the state of print `view` (1–7, fractional blends), with `over` on top */
export function viewState(view: number, over: Partial<ViewParams> = {}): ViewParams {
  const v = Math.min(7, Math.max(1, view));
  const a = VIEW_STATES[Math.floor(v)];
  const b = VIEW_STATES[Math.min(7, Math.floor(v) + 1)];
  const u = v - Math.floor(v);
  const out = {} as ViewParams;
  for (const k of Object.keys(a) as (keyof ViewParams)[]) out[k] = a[k] + (b[k] - a[k]) * u;
  out.view = v;
  return { ...out, ...over };
}

// ───────────────────────────────────────────────────────────── cameras

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/** the locked view's pose for this aspect */
export function viewPose(cin: Cinema): Pose {
  if (cin.portrait) {
    return { pos: EYE.clone().add(new THREE.Vector3(0.9, 0.2, 0)), target: new THREE.Vector3(1.6, 3.55, 0), fov: 62 };
  }
  return { pos: EYE.clone(), target: new THREE.Vector3(0.9, 3.15, 0), fov: 37 };
}

const ss = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** THE LOCKED CAMERA: the exact framing of every print (o.push: a slow dolly toward the birds) */
export function viewCam(cin: Cinema, o: { push?: number; drift?: number; t?: number; aperture?: number } = {}) {
  const p = viewPose(cin);
  const push = o.push ?? 0;
  const dir = ANCHOR.birds.clone().sub(p.pos);
  const pos = p.pos.clone().addScaledVector(dir, push * 0.38);
  const target = p.target.clone().lerp(ANCHOR.birds, push * 0.25);
  if (o.drift && o.t !== undefined) {
    const t = o.t;
    pos.x += Math.sin(t * 0.21) * 0.025 * o.drift;
    pos.y += Math.sin(t * 0.17 + 1.3) * 0.015 * o.drift;
  }
  cin.shot(pos, target, { fov: p.fov, aperture: o.aperture ?? 0, focus: pos.distanceTo(ANCHOR.birds) });
  return { pos, target, fov: p.fov };
}

/** close framings of the anchors, for both aspects */
const CLOSE: Record<string, { at: THREE.Vector3; from: THREE.Vector3; fov: number; pfov: number }> = {
  birds: { at: ANCHOR.birds.clone().add(new THREE.Vector3(0, 0.05, 0)), from: new THREE.Vector3(0.6, 3.3, 8.6), fov: 34, pfov: 54 },
  sun: { at: ANCHOR.sun, from: EYE.clone(), fov: 16, pfov: 26 },
  factory: { at: ANCHOR.factory.clone().add(new THREE.Vector3(0.5, 2, 0)), from: new THREE.Vector3(4.2, 2.6, 2), fov: 22, pfov: 36 },
  road: { at: ANCHOR.road, from: new THREE.Vector3(2.4, 2.2, 4), fov: 30, pfov: 48 },
  field: { at: ANCHOR.field, from: new THREE.Vector3(-2.5, 3.2, 6), fov: 34, pfov: 52 },
  sea: { at: ANCHOR.sea, from: EYE.clone().add(new THREE.Vector3(1, 0.5, 0)), fov: 14, pfov: 22 },
  hills: { at: ANCHOR.hills, from: EYE.clone(), fov: 16, pfov: 26 },
};

/** from the locked view (k = 0) to a close framing of an anchor (k = 1), eased by the caller */
export function shotOn(cin: Cinema, at: keyof typeof CLOSE, k: number, o: { aperture?: number; focus?: number } = {}) {
  const p = viewPose(cin);
  const c = CLOSE[at];
  const pos = p.pos.clone().lerp(c.from, k);
  const target = p.target.clone().lerp(c.at, k);
  const fov = p.fov + ((cin.portrait ? c.pfov : c.fov) - p.fov) * k;
  cin.shot(pos, target, { fov, aperture: o.aperture ?? 0, focus: o.focus ?? pos.distanceTo(c.at) });
  return { pos, target, fov };
}

// ───────────────────────────────────────────────────────────── custom print shaders (sky, ground, hills, sun)

const COMMON_UNIFORMS = () => ({
  uPaperTex: { value: paperTexture() },
  uSlip: { value: new THREE.Vector2(0, 0) },
  uPass: { value: 1 },
  uWet: { value: 0 },
  uKeyPass: { value: 1 },
  uHeat: { value: 0 },
  uInkOver: { value: 0 },
  uTime: { value: 0 },
  uPaperCol: { value: disp(WD.washi) },
});

const COMMON_FRAG_HEAD = /* glsl */ `
uniform float uPass, uWet, uKeyPass, uHeat, uInkOver, uTime;
uniform vec3 uPaperCol;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
// finish: the sheet under everything, the pass (baren), heat, black ink over all
vec3 wdFinish(vec3 col, vec3 sheet, vec2 px, float seed){
  float cover = wdBaren(px + seed * 97.0, uPass, seed);
  col = mix(sheet, col, cover);
  col = wdHeat(col, uHeat);
  vec3 inkc = vec3(0.055, 0.047, 0.04) * (1.0 + wdPaper(px).x * 0.25);
  // black ink rolls over the sheet from the top, a wiped edge
  float over = smoothstep(0.0, 0.08, uInkOver * 1.3 - (0.5 - vClip.y / vClip.w * 0.5) * 0.3 + (wdFbm(px * 0.01) - 0.5) * 0.08);
  return mix(col, inkc, clamp(over, 0.0, 1.0) * step(0.001, uInkOver));
}
vec3 wdSheet(vec2 px){ vec3 p = wdPaper(px); return uPaperCol * (1.0 + p.x * 0.035) - p.z * 0.08; }
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uHorizon;
uniform float uDim, uHorizonY, uTopY;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  float e = (vWorld.y - uHorizonY) / (uTopY - uHorizonY);
  float wob = (wdFbm(vec2(vWorld.x * 0.006, vWorld.y * 0.02)) - 0.5) * 0.06;
  // dawn at the horizon, pale sky, then the Prussian band wiped down from the top (ichimonji bokashi)
  vec3 col = mix(uHorizon, uLow, smoothstep(0.0, 0.12, e + wob * 0.5));
  col = mix(col, uMid, smoothstep(0.08, 0.5, e + wob));
  col = mix(col, uTop, smoothstep(0.55, 0.98, e + wob * 1.4));
  // the block's grain, faint, horizontal
  float g = wdGrain(vWorld.xy * vec2(0.012, 0.03), 1.0, 0.0);
  float dens = 1.0 + g * 0.035 + paper.y * 0.05 - paper.x * 0.04;
  col = wdLay(sheet, col, dens);
  // heat shimmer: printed wavy lines low in a hot sky
  if(uHeat > 0.05){
    float hy = e * 34.0 + sin(vWorld.x * 0.05 + uTime * 0.6 + floor(e * 34.0) * 1.7) * 0.25;
    float line = 1.0 - smoothstep(0.06, 0.06 + fwidth(hy) * 1.5, abs(fract(hy) - 0.5));
    float band = smoothstep(0.45, 0.05, e) * smoothstep(-0.02, 0.03, e);
    float broken = step(0.35, wdNoise(vec2(vWorld.x * 0.03, floor(hy))));
    col = mix(col, col * vec3(0.86, 0.8, 0.7), line * band * broken * smoothstep(0.05, 0.5, uHeat));
  }
  // the swarm dims the whole sky a little
  col *= 1.0 - uDim * 0.35;
  col = wdFinish(col, sheet, px, 3.0);
  gl_FragColor = vec4(wdToHDR(col), 1.0);
}`;

const SUN_FRAG = /* glsl */ `
uniform vec3 uSun, uHalo;
uniform float uDim, uR;
${COMMON_FRAG_HEAD}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec2 p = vLocal.xy / uR;
  float r = length(p);
  float fw = fwidth(r);
  // the bokashi halo: a ring of pigment wiped out to nothing
  float halo = smoothstep(1.75, 1.02, r) * 0.55;
  float disc = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
  vec3 paper = wdPaper(px);
  vec3 col = uHalo;
  float a = halo * (1.0 + paper.y * 0.1);
  // flat disc with grain
  float g = wdGrain(vLocal.xy * 0.08, 1.0, 0.3);
  vec3 sun = uSun * (1.0 + g * 0.025 + paper.y * 0.04 - paper.x * 0.03);
  col = mix(col, sun, disc);
  a = max(a, disc);
  // the swarm: rings of orbiting panels printed as dots, covering the disc
  if(uDim > 0.0){
    float ang = atan(p.y, p.x);
    float ring = r * 9.0;
    float ri = floor(ring);
    float sp = 0.6 + mod(ri * 0.37, 0.5);
    float aa = ang * (10.0 + ri * 5.0) / 6.2831 + uTime * sp * (mod(ri, 2.0) < 1.0 ? 1.0 : -1.0) * 0.4;
    vec2 cell = vec2(fract(aa) - 0.5, fract(ring) - 0.5);
    float keep = step(wdHash(vec2(floor(aa), ri)), uDim * 1.15);
    float dot_ = (1.0 - smoothstep(0.26, 0.34, length(cell * vec2(1.0, 1.0)))) * keep * step(r, 1.9);
    col = mix(col, vec3(0.1, 0.09, 0.08), dot_);
    a = max(a, dot_);
    col *= 1.0 - uDim * 0.25 * disc;
  }
  col = wdFinish(col, wdSheet(px), px, 5.0);
  if(a < 0.003) discard;
  gl_FragColor = vec4(wdToHDR(col), a * step(0.001, uPass));
}`;

const HILL_FRAG = /* glsl */ `
uniform vec3 uRidge, uBase, uKey, uMach;
uniform float uSeed, uAmp, uBaseY, uMachines, uMist;
${COMMON_FRAG_HEAD}
float ridge(float x){
  return uBaseY + uAmp * (0.55 + 0.3 * sin(x * 0.018 + uSeed) + 0.18 * sin(x * 0.047 + uSeed * 2.1) + 0.07 * sin(x * 0.13 + uSeed * 3.7)) ;
}
void main(){
  vec2 px = wdDesignPx(vClip);
  float h = ridge(vWorld.x);
  float d = vWorld.y - h;
  float fw = fwidth(d);
  if(d > fw) discard;
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  // bokashi down from the ridge into mist
  float k = clamp((h - vWorld.y) / (uAmp * 0.9), 0.0, 1.0);
  vec3 col = mix(uRidge, uBase, smoothstep(0.0, 1.0, pow(k, 0.7)));
  col = mix(col, uPaperCol, smoothstep(0.55, 1.0, k) * uMist);
  float g = wdGrain(vWorld.xy * vec2(0.03, 0.06), 1.0, -0.15);
  col = wdLay(sheet, col, 1.0 + g * 0.05 + paper.y * 0.06);
  // machines tiling the hills: a crystalline hex lattice spreading from the right
  if(uMachines > 0.0){
    vec2 q = vec2(vWorld.x * 0.5, vWorld.y * 0.58);
    vec2 r = vec2(1.0, 1.732);
    vec2 h1 = mod(q, r) - r * 0.5;
    vec2 h2 = mod(q - r * 0.5, r) - r * 0.5;
    vec2 g2 = dot(h1, h1) < dot(h2, h2) ? h1 : h2;
    float hex = max(abs(g2.x) * 0.866 + abs(g2.y) * 0.5, abs(g2.y));
    float edge = smoothstep(0.38, 0.42, hex);
    float front = smoothstep(-30.0, 30.0, vWorld.x - (220.0 - uMachines * 560.0) + (wdFbm(q * 0.05) - 0.5) * 80.0);
    col = mix(col, mix(uMach, uKey, edge * 0.7), front * 0.85);
  }
  // the ridge's keyline
  float key = wdKeyAA(d, 2.2 * (0.8 + 0.4 * wdNoise(vec2(vWorld.x * 0.05, uSeed))));
  key *= step(0.001, uKeyPass) * smoothstep(0.0, 0.02, uKeyPass * 1.02 - (vWorld.x + 400.0) / 800.0);
  vec3 outc = wdFinish(col, sheet, px, uSeed);
  outc = mix(outc, mix(uKey, vec3(0.2, 0.18, 0.16), uInkOver), key);
  float a = 1.0 - smoothstep(-fw, fw, d);
  gl_FragColor = vec4(wdToHDR(outc), 1.0);
  if(a < 0.5) discard;
}`;

const GROUND_FRAG = /* glsl */ `
uniform vec3 uLeaf, uLeafPale, uEarth, uRoad, uSea, uSeaDeep, uKey, uGlass, uGlassPale, uLot;
uniform float uField, uGlassAmt, uRoadX0, uRoadZ0, uRoadX1, uRoadZ1, uRoadW, uShoreX, uShoreZ, uShoreK, uFactZ, uFactX;
${COMMON_FRAG_HEAD}
float hash2(vec2 c){ return wdHash(c * 0.731 + 11.3); }
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  vec2 w = vWorld.xz;
  float dist = length(vWorld - cameraPosition);
  // haze toward the horizon (the printer's paler block for distance)
  float far = smoothstep(30.0, 320.0, dist);
  // the sea: beyond the shore
  float shore = uShoreX + uShoreK * (w.y - uShoreZ) + sin(w.y * 0.05) * 3.0;
  float seaD = w.x - shore;
  // the road: a straight run to the factory gate
  float rt = clamp((w.y - uRoadZ0) / (uRoadZ1 - uRoadZ0), 0.0, 1.0);
  float rx = mix(uRoadX0, uRoadX1, rt);
  float roadD = abs(w.x - rx) - uRoadW * 0.5;
  // parcels: a patchwork of farm fields with dikes between them
  vec2 cellSize = vec2(7.0, 9.0);
  vec2 cp = w / cellSize;
  cp.x += floor(cp.y) * 0.37;
  vec2 cell = floor(cp);
  vec2 f = fract(cp);
  float h = hash2(cell);
  // parcels nearest the factory are converted first
  float toFact = length((w - vec2(uFactX, uFactZ)) * vec2(0.6, 1.0));
  float keepF = smoothstep(0.0, 1.0, (toFact / 110.0) * 0.9 + h * 0.35 - (1.0 - uField) * 1.25);
  float isFarm = step(0.5, keepF);
  float isGlass = step(0.5, smoothstep(0.0, 1.0, uGlassAmt * 1.3 - h * 0.3 - (1.0 - toFact / 160.0) * 0.0)) * (1.0 - isFarm);
  // rows in each parcel: a parcel-specific direction (along or across)
  float along = step(0.5, hash2(cell + 7.0));
  float rowCoord = along > 0.5 ? (w.x + h * 3.0) * 1.6 : (w.y + h * 5.0) * 1.1;
  float rfw = fwidth(rowCoord);
  float rows = 1.0 - smoothstep(0.22 - rfw, 0.22 + rfw, abs(fract(rowCoord) - 0.5));
  rows *= 1.0 - smoothstep(0.3, 0.6, rfw);
  vec3 farm = mix(uLeaf, uLeafPale, 0.25 + 0.2 * h);
  farm = mix(farm, uLeaf * 0.82, rows * 0.55);
  // bare earth, furrowed
  vec3 earth = mix(uEarth, uRoad, 0.25 + 0.3 * hash2(cell + 3.0));
  float fur = 1.0 - smoothstep(0.08, 0.08 + fwidth(w.x * 0.7) * 1.5, abs(fract(w.x * 0.7 + h) - 0.5));
  fur *= 1.0 - smoothstep(0.3, 0.6, fwidth(w.x * 0.7));
  earth = mix(earth, earth * 0.88, fur * 0.6);
  // near the factory: paved lots
  earth = mix(earth, uLot, smoothstep(70.0, 30.0, toFact) * 0.8);
  // solar glass: panels in a grid, a pale glint
  vec2 gq = w * vec2(1.4, 0.9);
  vec2 gf = abs(fract(gq) - 0.5);
  float gfw = fwidth(gq.x) + fwidth(gq.y);
  float gline = 1.0 - smoothstep(0.42, 0.42 + gfw, 0.5 - max(gf.x, gf.y) + 0.42);
  gline *= 1.0 - smoothstep(0.4, 0.8, gfw);
  vec3 glass = mix(uGlass, uGlassPale, smoothstep(0.2, 0.9, fract(gq.x * 0.25 + gq.y * 0.5)) * 0.35);
  glass = mix(glass, uKey, gline * 0.75);
  vec3 col = mix(earth, farm, isFarm);
  col = mix(col, glass, isGlass);
  // dikes between parcels (keylines, thin, fading with distance)
  vec2 ef = min(f, 1.0 - f) * cellSize;
  float ed = min(ef.x, ef.y);
  float dike = wdKeyAA(ed, 1.6) * (1.0 - far * 0.85) * step(0.001, uKeyPass);
  // road
  vec3 road = uRoad * (1.0 + paper.y * 0.05);
  float onRoad = 1.0 - smoothstep(-fwidth(roadD), fwidth(roadD), roadD);
  col = mix(col, road, onRoad);
  float roadKey = wdKeyAA(roadD, 2.0) * step(w.y, uRoadZ0) * step(uRoadZ1, w.y);
  // the sea: Prussian with printed wave lines, deeper toward the horizon
  float onSea = smoothstep(-fwidth(seaD), fwidth(seaD), seaD) * step(w.y, uShoreZ + 30.0);
  float wl = w.y * 0.9 + sin(w.x * 0.11 + w.y * 0.05) * 0.6;
  float wfw = fwidth(wl);
  float waves = 1.0 - smoothstep(0.1 - wfw, 0.1 + wfw, abs(fract(wl) - 0.5));
  waves *= 1.0 - smoothstep(0.3, 0.6, wfw);
  vec3 sea = mix(uSea, uSeaDeep, smoothstep(40.0, 330.0, dist));
  sea = mix(sea, mix(uSea, vec3(0.92, 0.9, 0.84), 0.55), waves * 0.6);
  col = mix(col, sea, onSea);
  float shoreKey = wdKeyAA(seaD, 2.2) * step(w.y, uShoreZ + 30.0);
  // distance: lighter, softer
  col = mix(col, mix(col, uPaperCol, 0.35), far * (1.0 - onSea * 0.6));
  float g = wdGrain(w * vec2(0.08, 0.05), 1.0, 0.0);
  col = wdLay(sheet, col, 1.0 + g * 0.04 + paper.y * 0.06 - paper.x * 0.04);
  vec3 outc = wdFinish(col, sheet, px, 7.0);
  float key = max(max(dike * (1.0 - onRoad) * (1.0 - onSea), roadKey), shoreKey) * step(0.001, uKeyPass);
  outc = mix(outc, mix(uKey, vec3(0.2, 0.18, 0.16), uInkOver), key * (1.0 - far * 0.4));
  gl_FragColor = vec4(wdToHDR(outc), 1.0);
}`;

function shaderMat(frag: string, extra: Record<string, THREE.IUniform>, o: { transparent?: boolean; side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: frag,
    uniforms: { ...COMMON_UNIFORMS(), ...extra },
    transparent: !!o.transparent,
    depthWrite: !o.transparent,
    side: o.side ?? THREE.FrontSide,
    extensions: { derivatives: true } as never,
  });
}

// ───────────────────────────────────────────────────────────── the swallow

/** a barn swallow in profile, facing +x, standing on its perch point (0, 0); about 0.3 long, 0.2 tall */
function buildBird(seed: number, mats: { back: THREE.Material; throat: THREE.Material; belly: THREE.Material; key: THREE.Material; eye: THREE.Material }) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const key = { width: 0.0075, pressure: 0.3, taper: [0, 0] as [number, number], material: mats.key, seed };
  // body: a teardrop, belly pale, back Prussian
  const body = [V(0.085, 0.13), V(0.05, 0.155), V(-0.01, 0.15), V(-0.07, 0.115), V(-0.12, 0.075), V(-0.15, 0.05), V(-0.1, 0.03), V(-0.03, 0.02), V(0.04, 0.04), V(0.09, 0.08)];
  const belly = [V(0.08, 0.1), V(0.07, 0.07), V(0.03, 0.035), V(-0.04, 0.025), V(-0.1, 0.035), V(-0.06, 0.06), V(0.0, 0.07), V(0.05, 0.09)];
  const wing = [V(0.04, 0.135), V(-0.02, 0.14), V(-0.11, 0.1), V(-0.2, 0.05), V(-0.24, 0.035), V(-0.16, 0.06), V(-0.06, 0.085), V(0.02, 0.1)];
  const tailA = [V(-0.13, 0.05), V(-0.28, 0.0), V(-0.3, -0.01), V(-0.21, 0.025), V(-0.14, 0.04)];
  const tailB = [V(-0.13, 0.045), V(-0.25, -0.04), V(-0.265, -0.05), V(-0.19, 0.0), V(-0.135, 0.035)];
  const bodyS = printShape(body, { fill: false, z: 0, fillMaterial: mats.back, key: key });
  const bodyF = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(body), 8), mats.back);
  g.add(bodyF, bodyS);
  const tb = printShape(tailB, { fill: false, z: -0.002, key: key });
  tb.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tailB), 4), mats.back));
  tb.children[tb.children.length - 1].position.z = -0.002;
  g.add(tb);
  const ta = printShape(tailA, { fill: false, z: -0.001, key: key });
  ta.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tailA), 4), mats.back));
  ta.children[ta.children.length - 1].position.z = -0.001;
  g.add(ta);
  const bel = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(belly), 8), mats.belly);
  bel.position.z = 0.001;
  g.add(bel);
  // the head group pivots at the neck for singing (tilt up, beak opens)
  const head = new THREE.Group();
  head.position.set(0.07, 0.13, 0.002);
  const headPts = circle(0.042, 32, 0.02, 0.02);
  const hf = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(headPts), 8), mats.back);
  const throat = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([V(0.03, -0.02), V(0.062, 0.005), V(0.058, 0.02), V(0.03, 0.012), V(0.0, -0.01)]), 4), mats.throat);
  throat.position.z = 0.001;
  const hk = keyLine(headPts.map((p) => new THREE.Vector3(p.x, p.y, 0.0015)), { ...key, closed: true });
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 12), mats.eye);
  eye.position.set(0.03, 0.03, 0.003);
  // beak: upper fixed, lower hinged
  const upper = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([V(0.055, 0.025), V(0.1, 0.017), V(0.058, 0.012)]), 1), mats.key);
  upper.position.z = 0.002;
  const lowerG = new THREE.Group();
  lowerG.position.set(0.056, 0.013, 0.002);
  const lower = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([V(0, 0), V(0.038, 0.002), V(0.002, -0.008)]), 1), mats.key);
  lowerG.add(lower);
  head.add(hf, throat, hk, eye, upper, lowerG);
  g.add(head);
  // wing over the body (keyed)
  const wg = new THREE.Group();
  const wf = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(wing), 8), mats.back);
  const wk = keyLine(wing.map((p) => new THREE.Vector3(p.x, p.y, 0.003)), { ...key, closed: true });
  wf.position.z = 0.0025;
  wg.add(wf, wk);
  g.add(wg);
  // feet: two short strokes gripping the wire
  const feet = keyLine([V(0.0, 0.03), V(0.005, 0.0)], { ...key, width: 0.008 });
  const feet2 = keyLine([V(0.025, 0.033), V(0.03, 0.0)], { ...key, width: 0.008 });
  g.add(feet, feet2);
  return { group: g, head, lower: lowerG, wing: wg, tail: [ta, tb] };
}

/** a tiny printed eighth note (the birds' song) */
function buildNote(mat: THREE.Material) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ellipse(0.024, 0.017, 16)), 2), mat);
  head.rotation.z = 0.4;
  const stem = new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.075), mat);
  stem.position.set(0.02, 0.037, 0);
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0.017, 0.075), new THREE.Vector2(0.05, 0.045), new THREE.Vector2(0.045, 0.035), new THREE.Vector2(0.023, 0.058)]), 1), mat);
  g.add(head, stem, flag);
  return g;
}

/** an android: a plain, identical walker (helmet head, body, two legs that swing) */
function buildAndroid(mats: { body: THREE.Material; key: THREE.Material; visor: THREE.Material }, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const key = { width: 0.035, pressure: 0.2, taper: [0, 0] as [number, number], material: mats.key, seed };
  const torso = [V(-0.2, 0.95), V(0.2, 0.95), V(0.24, 1.5), V(0.14, 1.6), V(-0.14, 1.6), V(-0.24, 1.5)];
  const headP = ellipse(0.13, 0.15, 24, 0, 1.78);
  g.add(printShape(torso, { fill: false, key, fillMaterial: mats.body }));
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(torso), 2), mats.body));
  const hm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(headP), 4), mats.body);
  g.add(hm, keyLine(headP.map((p) => new THREE.Vector3(p.x, p.y, 0.001)), { ...key, closed: true }));
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.035), mats.visor);
  visor.position.set(0, 1.8, 0.002);
  g.add(visor);
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const lg = new THREE.Group();
    lg.position.set(s * 0.1, 0.97, -0.001);
    const leg = [V(-0.065, 0), V(0.065, 0), V(0.055, -0.95), V(-0.055, -0.95)];
    lg.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(leg), 1), mats.body));
    lg.add(keyLine(leg.map((p) => new THREE.Vector3(p.x, p.y, 0.001)), { ...key, closed: true }));
    g.add(lg);
    legs.push(lg);
  }
  return { group: g, legs };
}

/** a human traveller in a straw hat (kasa) and a Prussian coat, walking */
function buildHuman(mats: { coat: THREE.Material; hat: THREE.Material; key: THREE.Material; skin: THREE.Material }, seed: number) {
  const g = new THREE.Group();
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const key = { width: 0.035, pressure: 0.3, taper: [0, 0] as [number, number], material: mats.key, seed };
  const coat = [V(-0.24, 0.35), V(0.24, 0.35), V(0.18, 1.45), V(-0.18, 1.45)];
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(coat), 1), mats.coat));
  g.add(printShape(coat, { fill: false, key }));
  const face = circle(0.1, 16, 0, 1.55);
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(face), 2), mats.skin));
  const hat = [V(-0.36, 1.6), V(0.36, 1.6), V(0.0, 1.86)];
  const hm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(hat), 1), mats.hat);
  hm.position.z = 0.002;
  g.add(hm, keyLine(hat.map((p) => new THREE.Vector3(p.x, p.y, 0.003)), { ...key, closed: true }));
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const lg = new THREE.Group();
    lg.position.set(s * 0.08, 0.4, -0.001);
    const leg = [V(-0.045, 0), V(0.045, 0), V(0.04, -0.4), V(-0.04, -0.4)];
    lg.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(leg), 1), mats.key));
    g.add(lg);
    legs.push(lg);
  }
  return { group: g, legs };
}

// ───────────────────────────────────────────────────────────── the View

type Block = 'key' | 'sky' | 'sun' | 'hills' | 'sea' | 'field' | 'road' | 'factory' | 'clouds' | 'birds' | 'poles' | 'androids';

export class View {
  readonly group = new THREE.Group();
  private R = rng(1212);
  private sky: THREE.ShaderMaterial;
  private sunMat: THREE.ShaderMaterial;
  private sun: THREE.Mesh;
  private hills: THREE.ShaderMaterial[] = [];
  private ground: THREE.ShaderMaterial;
  /** every print material, by block (for passes, heat and ink) */
  private blocks: Record<Block, THREE.ShaderMaterial[]> = { key: [], sky: [], sun: [], hills: [], sea: [], field: [], road: [], factory: [], clouds: [], birds: [], poles: [], androids: [] };
  private all: THREE.ShaderMaterial[] = [];
  private keys: THREE.ShaderMaterial[] = [];
  private wireCurves: THREE.Vector3[][] = [];
  private birds: { group: THREE.Group; head: THREE.Group; lower: THREE.Group; wing: THREE.Group; tail: THREE.Group[]; u: number; facing: number }[] = [];
  private notes: THREE.Group[][] = [];
  private noteMat: PrintMaterial;
  private androids: { group: THREE.Group; legs: THREE.Group[] }[] = [];
  private humans: { group: THREE.Group; legs: THREE.Group[] }[] = [];
  private halls: THREE.Group[] = [];
  private reactor: THREE.Group;
  private fusions: THREE.Group[] = [];
  private smoke: { mesh: THREE.Group; mats: THREE.ShaderMaterial[]; chimney: THREE.Vector3; phase: number }[] = [];
  private clouds: { mesh: THREE.Group; x0: number; speed: number }[] = [];
  private steams: { mesh: THREE.Group; mats: THREE.ShaderMaterial[]; x: number; z: number; phase: number }[] = [];
  private headW = Array.from({ length: BIRDS }, () => new THREE.Vector3());
  private feetW = Array.from({ length: BIRDS }, () => new THREE.Vector3());
  private sunW = new THREE.Vector3();

  constructor() {
    const keyMat = (block: Block, o: Parameters<typeof keyMaterial>[0] = {}) => {
      const m = keyMaterial(o);
      this.keys.push(m);
      this.blocks.key.push(m);
      this.all.push(m);
      void block;
      return m;
    };
    const fill = (block: Block, o: FillOpts) => {
      const m = fillMaterial(o);
      this.blocks[block].push(m);
      this.all.push(m);
      return m;
    };
    const reg = (block: Block, m: THREE.ShaderMaterial) => {
      this.blocks[block].push(m);
      this.all.push(m);
      return m;
    };

    // ── sky: one big plane far behind everything
    this.sky = reg(
      'sky',
      shaderMat(SKY_FRAG, {
        uTop: { value: disp(WD.prussian) },
        uMid: { value: disp(PIGMENT.sky) },
        uLow: { value: disp('#EFE3CF') },
        uHorizon: { value: disp(PIGMENT.dawn) },
        uDim: { value: 0 },
        uHorizonY: { value: HORIZON_Y },
        uTopY: { value: 190 },
      }),
    );
    const skyM = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), this.sky);
    skyM.position.set(0, 300, SKY_Z);
    this.group.add(skyM);

    // ── the sun (disc + halo + swarm on one quad)
    this.sunMat = reg(
      'sun',
      shaderMat(SUN_FRAG, { uSun: { value: disp(WD.vermilion) }, uHalo: { value: disp(WD.rose) }, uDim: { value: 0 }, uR: { value: 19 } }, { transparent: true }),
    );
    this.sun = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), this.sunMat);
    this.group.add(this.sun);

    // ── banded clouds (paper-white with a rose bokashi underneath, embossed)
    const cloudKey = keyMat('clouds', { rough: 0.25, voids: 0.2 });
    const R = this.R;
    const CL = [
      { x: -80, y: 78, z: -235, w: 100, h: 8.5 },
      { x: 40, y: 98, z: -250, w: 130, h: 9.5 },
      { x: 100, y: 46, z: -225, w: 74, h: 6.5 },
      { x: -26, y: 34, z: -215, w: 60, h: 5.2 },
      { x: -140, y: 40, z: -240, w: 80, h: 6 },
    ];
    CL.forEach((c, i) => {
      const pts = cloudBand(c.w, c.h, { seed: i * 1.7 + 0.3 });
      const m = fill('clouds', { ink: '#FBF6EA', ink2: PIGMENT.dawn, bokashi: { axis: 'y', from: -c.h * 0.5, to: c.h * 0.1, wobble: 0.6 }, grain: 0.2, emboss: 0.8, seed: 40 + i });
      const s = printShape(pts, { fill: false, fillMaterial: m, key: { width: c.h * 0.05, pressure: 0.3, taper: [0, 0], material: cloudKey, seed: i } });
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 12), m);
      s.add(fm);
      s.position.set(c.x, c.y, c.z);
      this.group.add(s);
      this.clouds.push({ mesh: s, x0: c.x, speed: 0.4 + R() * 0.5 });
    });

    // ── hills: far (blue) and near (blue-green), with bokashi down from the ridge
    const HL = [
      { z: -250, seed: 1.3, amp: 36, base: -5, ridge: '#4E6F8F', baseC: '#B9C6CF', mist: 0.8, x: -110, w: 420 },
      { z: -175, seed: 4.1, amp: 24, base: -3, ridge: '#3F6B5A', baseC: '#9FB49A', mist: 0.6, x: -95, w: 300 },
    ];
    HL.forEach((h) => {
      const m = reg(
        'hills',
        shaderMat(HILL_FRAG, {
          uRidge: { value: disp(h.ridge) },
          uBase: { value: disp(h.baseC) },
          uKey: { value: disp(WD.sumi) },
          uMach: { value: disp('#B7C3CC') },
          uSeed: { value: h.seed },
          uAmp: { value: h.amp },
          uBaseY: { value: h.base },
          uMachines: { value: 0 },
          uMist: { value: h.mist },
        }),
      );
      this.hills.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.amp * 2.4), m);
      mesh.position.set(h.x, h.amp * 0.6, h.z);
      this.group.add(mesh);
    });

    // ── ground: field parcels, the road, the sea
    this.ground = reg(
      'field',
      shaderMat(GROUND_FRAG, {
        uLeaf: { value: disp(WD.leaf) },
        uLeafPale: { value: disp(PIGMENT.leafPale) },
        uEarth: { value: disp(PIGMENT.earth) },
        uRoad: { value: disp(PIGMENT.road) },
        uSea: { value: disp('#2E5584') },
        uSeaDeep: { value: disp(WD.prussian) },
        uKey: { value: disp(WD.sumi) },
        uGlass: { value: disp('#2F4A6E') },
        uGlassPale: { value: disp('#9FB4CC') },
        uLot: { value: disp('#B9AE98') },
        uField: { value: 0.86 },
        uGlassAmt: { value: 0 },
        uRoadX0: { value: ROAD.x0 },
        uRoadZ0: { value: ROAD.z0 },
        uRoadX1: { value: ROAD.x1 },
        uRoadZ1: { value: ROAD.z1 },
        uRoadW: { value: ROAD.w },
        uShoreX: { value: SHORE.x },
        uShoreZ: { value: SHORE.z },
        uShoreK: { value: SHORE.k },
        uFactZ: { value: FACTORY.z },
        uFactX: { value: FACTORY.x },
      }),
    );
    const groundM = new THREE.Mesh(new THREE.PlaneGeometry(1200, SKY_Z * -1 + 30, 1, 1), this.ground);
    groundM.rotation.x = -Math.PI / 2;
    groundM.position.set(0, 0, (16 + SKY_Z) / 2);
    this.group.add(groundM);

    // ── the factory: sawtooth halls, chimneys, smoke (flat blocks on the horizon)
    const facKey = keyMat('factory', { rough: 0.3 });
    const wall = fill('factory', { ink: PIGMENT.stone, ink2: '#8E8371', bokashi: { axis: 'y', from: 0, to: 6 }, grain: 0.4, seed: 60 });
    const roof = fill('factory', { ink: '#5B5A66', grain: 0.5, seed: 61 });
    const win = fill('factory', { ink: '#2B2A2E', grain: 0.1, seed: 62 });
    const V = (x: number, y: number) => new THREE.Vector2(x, y);
    const HALLS = 8;
    for (let k = 0; k < HALLS; k++) {
      const hg = new THREE.Group();
      const w = 7 + (k % 3);
      const hh = 3.2 + (k % 2) * 0.8;
      // sawtooth roof teeth
      const teeth = 3;
      const pts = [V(0, 0), V(w, 0), V(w, hh)];
      for (let i = teeth; i > 0; i--) {
        const x1 = (i / teeth) * w;
        const x0 = ((i - 1) / teeth) * w;
        pts.push(V(x1 - 0.15 * w / teeth, hh + 1.3), V(x0, hh));
      }
      const body = printShape(pts, { fill: false, key: { width: 0.09, pressure: 0.25, taper: [0, 0], material: facKey, seed: k } });
      body.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 2), wall));
      // roof faces (the sloped tooth faces) in slate
      for (let i = 0; i < teeth; i++) {
        const x0 = (i / teeth) * w;
        const x1 = ((i + 1) / teeth) * w;
        const tooth = [V(x0, hh), V(x1 - 0.15 * w / teeth, hh + 1.3), V(x1 - 0.15 * w / teeth, hh + 1.0), V(x0 + 0.2, hh)];
        const tm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tooth), 1), roof);
        tm.position.z = 0.01;
        body.add(tm);
      }
      // a row of windows
      const shapes: THREE.Shape[] = [];
      for (let i = 0; i < Math.floor(w / 1.1); i++) shapes.push(new THREE.Shape(rect(0.45, 0.9, 0.7 + i * 1.1, hh * 0.55)));
      const wm = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 1), win);
      wm.position.z = 0.012;
      body.add(wm);
      hg.add(body);
      // place: the first halls straddle the road's end; later ones extend left and right
      const side = k % 2 === 0 ? 1 : -1;
      const step = Math.floor((k + 1) / 2);
      const x = FACTORY.x - 4 + side * step * 8.5 - (side < 0 ? w : 0) + (side > 0 && k > 0 ? 0 : 0);
      hg.position.set(x, 0, FACTORY.z - (k % 3) * 2.2);
      this.group.add(hg);
      this.halls.push(hg);
    }
    // chimneys
    const chimneys: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      const cx = FACTORY.x - 1 + k * 3.4;
      const ch = 9 + k * 1.6;
      const pts = [V(-0.45, 0), V(0.45, 0), V(0.3, ch), V(-0.3, ch)];
      const c = printShape(pts, { fill: false, key: { width: 0.08, pressure: 0.2, taper: [0, 0], material: facKey, seed: 20 + k } });
      c.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 1), wall));
      // a vermilion band near the top
      const band = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([V(-0.33, ch - 1.4), V(0.33, ch - 1.4), V(0.31, ch - 0.9), V(-0.31, ch - 0.9)]), 1), fill('factory', { ink: WD.vermilion, grain: 0.3, seed: 63 + k }));
      band.position.z = 0.01;
      c.add(band);
      c.position.set(cx, 0, FACTORY.z - 3.5);
      this.group.add(c);
      chimneys.push(new THREE.Vector3(cx, ch, FACTORY.z - 3.5));
    }
    // smoke: banded puffs drifting off each chimney (pale, keyed)
    const smokeKey = keyMat('factory', { rough: 0.3, voids: 0.2 });
    chimneys.forEach((ch, ci) => {
      for (let j = 0; j < 4; j++) {
        const pts = cloudBand(4.2, 1.1, { seed: ci * 4 + j });
        const m = fill('factory', { ink: '#E9E2D2', ink2: '#B8B0A0', bokashi: { axis: 'y', from: -0.6, to: 0.4 }, grain: 0.2, emboss: 0.5, seed: 70 + ci * 4 + j });
        const s = printShape(pts, { fill: false, key: { width: 0.07, pressure: 0.3, taper: [0, 0], material: smokeKey, seed: ci * 4 + j } });
        const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts), 8), m);
        fm.position.z = -0.01;
        s.add(fm);
        this.group.add(s);
        this.smoke.push({ mesh: s, mats: [m], chimney: ch, phase: j / 4 + ci * 0.13 });
      }
    });
    // the reactor: a clumsy, over-thick dome and its stack (v2: "inelegance")
    this.reactor = new THREE.Group();
    {
      const dome: THREE.Vector2[] = [V(-5, 0), V(5, 0)];
      for (let i = 0; i <= 24; i++) dome.push(V(5 * Math.cos((i / 24) * Math.PI), 4 + 5 * Math.sin((i / 24) * Math.PI) * 0.8));
      const d = printShape(dome, { fill: false, key: { width: 0.22, pressure: 0.5, taper: [0, 0], material: facKey, seed: 31 } });
      d.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(dome), 4), fill('factory', { ink: '#C9BFAE', ink2: '#9C9282', bokashi: { axis: 'x', from: 5, to: -5 }, grain: 0.4, seed: 64 })));
      this.reactor.add(d);
      this.reactor.position.set(FACTORY.x + 16, 0, FACTORY.z - 6);
      this.group.add(this.reactor);
    }
    // fusion plants on the hills: tori seen edge-on with a small machine-blue ring
    for (let k = 0; k < 4; k++) {
      const fg = new THREE.Group();
      const ring = ellipse(4, 1.6, 40);
      const s = printShape(ring, { fill: false, key: { width: 0.2, pressure: 0.2, taper: [0, 0], material: facKey, seed: 40 + k } });
      s.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ring), 6), fill('factory', { ink: '#D8DCE0', ink2: '#9AA6B4', bokashi: { axis: 'y', from: -1.6, to: 1.6 }, grain: 0.2, seed: 80 + k })));
      const core = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ellipse(1.6, 0.55, 24)), 2), fill('factory', { ink: WD.cherenkov, grain: 0.1, seed: 90 + k }));
      core.position.z = 0.02;
      s.add(core);
      s.position.set(-120 + k * 28, 17 + (k % 2) * 4, -170);
      s.scale.setScalar(1.6);
      fg.add(s);
      this.group.add(fg);
      this.fusions.push(fg);
    }

    // ── poles (real 3D: tapered cylinders with crossarms and insulators, outlined)
    const wood = fill('poles', { ink: '#7A5A3A', ink2: '#4A3424', bokashi: { axis: 'x', from: 0.1, to: -0.12 }, grain: 0.8, grainScale: 6, grainAngle: Math.PI / 2, seed: 100 });
    const glassIns = fill('poles', { ink: '#8FB3A6', ink2: '#4F7A6C', bokashi: { axis: 'x', from: 0.04, to: -0.04 }, grain: 0, seed: 101 });
    const insulators: THREE.Vector3[][] = [];
    for (const [P, H, s] of [
      [POLE_A, POLE_A_H, 1],
      [POLE_B, POLE_B_H, 1.25],
    ] as const) {
      const pg = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s * 0.8, 0.14 * s * 0.8, H, 20, 1), wood);
      pole.position.y = H / 2;
      outline(pole, { width: 2.6, pressure: 0.3 });
      pg.add(pole);
      const ins: THREE.Vector3[] = [];
      for (const [ay, aw] of [
        [H - 0.55, 1.7],
        [H - 1.35, 1.25],
      ] as const) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(aw * s * 0.8, 0.12 * s * 0.6, 0.12 * s * 0.6), wood);
        arm.position.y = ay;
        outline(arm, { width: 2.2, pressure: 0.3 });
        pg.add(arm);
        for (const sx of [-1, 1]) {
          const iz = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.06 * s, 0.16 * s, 12), glassIns);
          iz.position.set(sx * aw * s * 0.36, ay + 0.12 * s, 0);
          outline(iz, { width: 1.8, pressure: 0.2 });
          pg.add(iz);
          ins.push(new THREE.Vector3(P.x + sx * aw * s * 0.36, ay + 0.2 * s, P.z));
        }
      }
      pg.position.copy(P);
      // the poles face the line between them
      pg.rotation.y = Math.atan2(POLE_B.x - POLE_A.x, POLE_B.z - POLE_A.z) + Math.PI / 2;
      this.group.add(pg);
      // insulator world positions after the rotation
      const rot = new THREE.Matrix4().makeRotationY(pg.rotation.y);
      insulators.push(ins.map((v) => v.clone().sub(P).applyMatrix4(rot).add(P)));
    }
    // ── the wires: catenaries between the insulators; the birds sit on wire 2
    const wireKey = keyMat('key', { rough: 0.15, voids: 0.15 });
    for (let i = 0; i < 4; i++) {
      const a = insulators[0][i];
      const b = insulators[1][i];
      const pts: THREE.Vector3[] = [];
      const N = 80;
      const sag = 0.9 + i * 0.05;
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const p = a.clone().lerp(b, u);
        p.y -= sag * 4 * u * (1 - u) * (1 + 0.15 * (u - 0.5));
        pts.push(p);
      }
      this.wireCurves.push(pts);
      const mid = pts[Math.floor(N * 0.4)];
      const nrm = EYE.clone().sub(mid).normalize();
      const line = keyLine(pts, {
        width: 0.02,
        taper: [0, 0],
        pressure: 0.15,
        normal: nrm,
        smooth: false,
        material: wireKey,
        seed: 50 + i,
        profile: (u) => {
          const p = pts[Math.min(N, Math.round(u * N))];
          return p.distanceTo(EYE) / 6.5;
        },
      });
      this.group.add(line);
    }

    // ── a line of smaller poles along the road, receding toward the factory (depth, and the line goes on)
    {
      const prev: THREE.Vector3[] = [];
      ROW_POLES.forEach((z, k) => {
        const rt = (z - ROAD.z0) / (ROAD.z1 - ROAD.z0);
        const x = ROAD.x0 + (ROAD.x1 - ROAD.x0) * rt - 2.4;
        const H = 5.2;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, H, 10, 1), wood);
        pole.position.set(x, H / 2, z);
        outline(pole, { width: 1.6, pressure: 0.3, seed: 300 + k });
        this.group.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), wood);
        arm.position.set(x, H - 0.5, z);
        outline(arm, { width: 1.4, pressure: 0.3, seed: 310 + k });
        this.group.add(arm);
        const tips = [new THREE.Vector3(x - 0.5, H - 0.35, z), new THREE.Vector3(x + 0.5, H - 0.35, z)];
        if (prev.length) {
          for (let w = 0; w < 2; w++) {
            const a = prev[w];
            const b = tips[w];
            const pts: THREE.Vector3[] = [];
            for (let i = 0; i <= 24; i++) {
              const u = i / 24;
              const q = a.clone().lerp(b, u);
              q.y -= 0.5 * 4 * u * (1 - u);
              pts.push(q);
            }
            const nrm = EYE.clone().sub(pts[12]).normalize();
            this.group.add(keyLine(pts, { width: 0.05, taper: [0, 0], pressure: 0.1, normal: nrm, smooth: false, material: wireKey, seed: 400 + k * 2 + w, profile: (u) => pts[Math.round(u * 24)].distanceTo(EYE) / 20 }));
          }
        }
        prev.length = 0;
        prev.push(...tips);
      });
    }

    // ── the birds: swallows on wire 3 (the lower right one), facing both ways
    const bmats = {
      back: fill('birds', { ink: '#1E2A44', ink2: '#33466B', bokashi: { axis: 'y', from: 0.15, to: 0.03 }, grain: 0.2, grainScale: 30, seed: 110 }),
      throat: fill('birds', { ink: '#B5442C', grain: 0.1, seed: 111 }),
      belly: fill('birds', { ink: '#F3EBDA', ink2: '#E5C9A8', bokashi: { axis: 'y', from: 0.03, to: 0.09 }, grain: 0.1, seed: 112 }),
      key: keyMat('birds', { rough: 0.2, voids: 0.1 }),
      eye: fill('birds', { ink: '#0E0C0A', grain: 0, seed: 113 }),
    };
    const BU = [0.3, 0.38, 0.45, 0.53, 0.6];
    const BF = [1, -1, 1, 1, -1];
    for (let i = 0; i < BIRDS; i++) {
      const b = buildBird(i + 1, bmats);
      this.group.add(b.group);
      this.birds.push({ ...b, u: BU[i], facing: BF[i] });
      const notes: THREE.Group[] = [];
      for (let k = 0; k < 3; k++) {
        const n = buildNote(bmats.key);
        this.group.add(n);
        notes.push(n);
      }
      this.notes.push(notes);
    }
    this.noteMat = bmats.key as PrintMaterial;

    // ── androids on the road (identical), and a human or two
    const amats = {
      body: fill('androids', { ink: '#C8CDD2', ink2: '#9AA3AC', bokashi: { axis: 'x', from: 0.25, to: -0.25 }, grain: 0.1, seed: 120 }),
      key: keyMat('androids', { rough: 0.2 }),
      visor: fill('androids', { ink: WD.cherenkov, grain: 0, seed: 121 }),
    };
    for (let i = 0; i < ANDROIDS; i++) {
      const a = buildAndroid(amats, i);
      this.group.add(a.group);
      this.androids.push(a);
    }
    const hmats = {
      coat: fill('androids', { ink: WD.prussian, grain: 0.3, seed: 122 }),
      hat: fill('androids', { ink: '#D8B86A', ink2: '#B08F45', bokashi: { axis: 'y', from: 1.6, to: 1.86 }, grain: 0.6, seed: 123 }),
      key: amats.key,
      skin: fill('androids', { ink: '#E9C9A6', grain: 0, seed: 124 }),
    };
    for (let i = 0; i < 2; i++) {
      const h = buildHuman(hmats, i);
      this.group.add(h.group);
      this.humans.push(h);
    }

    // ── steam off the sea (Hokusai curls), hidden until steam > 0
    const steamKey = keyMat('sea', { rough: 0.3, voids: 0.25 });
    for (let k = 0; k < 9; k++) {
      const x = 40 + k * 26 + (R() - 0.5) * 12;
      const z = -70 - R() * 120;
      const sg = new THREE.Group();
      const r = 3 + R() * 3;
      const c1 = curl({ r, turns: 1.1, dir: k % 2 ? 1 : -1, rise: r * 2.2, tight: 0.7 });
      const ln = keyLine(c1, { width: r * 0.16, taper: [0.05, 0.55], pressure: 0.3, material: steamKey, seed: 200 + k });
      const c2 = curl({ x: r * 0.9, y: r * 1.6, r: r * 0.6, turns: 1.0, dir: k % 2 ? -1 : 1, rise: r, tight: 0.7 });
      const ln2 = keyLine(c2, { width: r * 0.12, taper: [0.05, 0.6], pressure: 0.3, material: steamKey, seed: 210 + k });
      sg.add(ln, ln2);
      sg.position.set(x, 0, z);
      this.group.add(sg);
      this.steams.push({ mesh: sg, mats: [], x, z, phase: R() });
    }
  }

  /** world position of bird i's head (after update) */
  birdHead(i: number) {
    return this.headW[Math.min(BIRDS - 1, Math.max(0, i))].clone();
  }
  /** world position of bird i's perch (after update) */
  birdFeet(i: number) {
    return this.feetW[Math.min(BIRDS - 1, Math.max(0, i))].clone();
  }
  /** the sun's centre (after update) */
  sunCenter() {
    return this.sunW.clone();
  }

  /** a point on wire `w` (0..3) at u (0..1) */
  wireAt(w: number, u: number) {
    const pts = this.wireCurves[w];
    const f = Math.min(1, Math.max(0, u)) * (pts.length - 1);
    const i = Math.floor(f);
    return pts[i].clone().lerp(pts[Math.min(pts.length - 1, i + 1)], f - i);
  }

  /** the intro's passes: each block 0..1 printed, with optional wetness */
  passes(p: Partial<Record<Block, number>>, wet: Partial<Record<Block, number>> = {}) {
    for (const k of Object.keys(p) as Block[]) {
      const v = p[k] ?? 1;
      const wv = wet[k] ?? 0;
      if (k === 'key') {
        for (const m of this.keys) setPass(m, v, wv);
        for (const m of [this.sky, this.ground, ...this.hills, this.sunMat]) m.uniforms.uKeyPass.value = v;
        continue;
      }
      for (const m of this.blocks[k]) {
        if (this.keys.includes(m)) continue;
        setPass(m, v, wv);
      }
    }
  }

  update(p: ViewParams, t: number) {
    const ink = p.ink;
    // global uniforms
    for (const m of this.all) {
      if (m.uniforms.uTime) m.uniforms.uTime.value = t;
      if (m.uniforms.uInkOver) m.uniforms.uInkOver.value = ink;
      setHeat(m, p.heat);
      if (m.uniforms.uOver && !(m.uniforms.uInkOver)) setOver(m, this.keys.includes(m) ? '#3A342C' : WD.ink, ink);
    }
    // sky + sun
    this.sky.uniforms.uDim.value = p.sunDim;
    this.sky.uniforms.uTopY.value = 190;
    const sx = -50 + p.sun * 14;
    const sy = 10 + p.sun * 74;
    this.sun.position.set(sx, sy, SKY_Z + 12);
    this.sunW.copy(this.sun.position);
    this.sunMat.uniforms.uDim.value = p.sunDim;
    // hills: machines
    for (const h of this.hills) h.uniforms.uMachines.value = p.machines;
    // ground
    this.ground.uniforms.uField.value = p.field;
    this.ground.uniforms.uGlassAmt.value = p.glass;
    // clouds drift
    for (const c of this.clouds) c.mesh.position.x = c.x0 + t * c.speed * p.wind * 2;
    // factory halls rise with size
    this.halls.forEach((h, k) => {
      const need = k < 3 ? 0 : (k - 2) / 5;
      const s = ss((p.factory - 1 - need) * 3 + (k < 3 ? 10 : 0));
      const vis = k < 3 ? 1 : s;
      h.visible = vis > 0.002;
      h.scale.set(1, Math.max(0.002, vis), 1);
    });
    this.reactor.visible = p.reactor > 0.002;
    this.reactor.scale.set(1, Math.max(0.002, ss(p.reactor)), 1);
    this.fusions.forEach((f, k) => {
      const s = ss(p.fusion * 4 - k);
      f.visible = s > 0.002;
      f.scale.setScalar(Math.max(0.002, s));
    });
    // smoke: puffs rise and drift right, fading out
    for (const s of this.smoke) {
      const u = (((t * 0.07 + s.phase) % 1) + 1) % 1;
      const a = Math.min(1, u * 5) * (1 - ss((u - 0.6) / 0.4)) * p.smoke;
      s.mesh.visible = a > 0.01;
      s.mesh.position.set(s.chimney.x + 0.6 + u * 14, s.chimney.y + 0.7 + u * 3.2, s.chimney.z - 0.2);
      s.mesh.scale.setScalar(0.6 + u * 1.4);
      for (const m of s.mats) setAlpha(m, a);
    }
    // steam
    for (const s of this.steams) {
      const u = (((t * 0.11 + s.phase) % 1) + 1) % 1;
      const a = p.steam * Math.min(1, u * 4) * (1 - ss((u - 0.7) / 0.3));
      s.mesh.visible = a > 0.02;
      s.mesh.position.set(s.x, u * 9, s.z);
      s.mesh.scale.setScalar(0.5 + a * 0.8);
    }
    // birds
    const nb = Math.round(Math.max(0, Math.min(BIRDS, p.birds)) * 1000) / 1000;
    this.birds.forEach((b, i) => {
      const present = Math.min(1, Math.max(0, nb - i));
      const leave = ss(p.flyOff * BIRDS * 1.2 - (BIRDS - 1 - i) * 1.0);
      const vis = present > 0.01;
      b.group.visible = vis;
      const perch = this.wireAt(BIRD_WIRE, b.u);
      const seed = i * 13.7;
      // idle: a bob, a tail flick, a head turn
      const bob = Math.sin(t * 2.1 + seed) * 0.004;
      const sing = p.singing * (0.5 + 0.5 * Math.sin(t * 5.3 + seed * 2)) * (0.6 + 0.4 * Math.sin(t * 0.9 + seed));
      const fly = leave;
      const pos = perch.clone();
      if (fly > 0) {
        pos.x += fly * fly * 9 * b.facing;
        pos.y += fly * fly * 5 + Math.sin(fly * 3) * 0.2;
        pos.z -= fly * 8;
      }
      b.group.position.set(pos.x, pos.y + bob, pos.z);
      b.group.scale.set(b.facing * BIRD_SCALE, BIRD_SCALE, BIRD_SCALE);
      b.group.rotation.z = -0.08 * b.facing + Math.sin(t * 0.7 + seed) * 0.03;
      b.head.rotation.z = 0.25 * sing + Math.sin(t * 0.5 + seed) * 0.08;
      b.lower.rotation.z = -0.55 * sing;
      b.tail[0].rotation.z = Math.sin(t * 3.7 + seed) * 0.06 * (1 - fly);
      b.wing.rotation.z = fly > 0 ? Math.sin(t * 28 + seed) * 0.9 * Math.min(1, fly * 4) : 0;
      b.wing.scale.y = fly > 0 ? 1 + Math.sin(t * 28 + seed) * 0.6 : 1;
      b.group.visible = vis && fly < 0.98;
      this.feetW[i].copy(perch);
      this.headW[i].set(pos.x + 0.09 * b.facing * BIRD_SCALE, pos.y + 0.15 * BIRD_SCALE, pos.z);
      // notes: three slots per bird, each emitted every 3·P seconds, rising and fading
      const P = 0.7 + (i % 3) * 0.17;
      this.notes[i].forEach((n, s) => {
        const ph = seed * 0.37 + s * P;
        const k = Math.floor((t - ph) / (3 * P));
        const t0 = ph + k * 3 * P;
        const age = t - t0;
        const on = p.singing > 0.3 && vis && fly < 0.2 && age < 1.6;
        n.visible = on;
        if (!on) return;
        const ux = (age / 1.6);
        n.position.set(this.headW[i].x + b.facing * (0.08 + ux * 0.2) * BIRD_SCALE + Math.sin(age * 4 + s) * 0.03, this.headW[i].y + (0.05 + ux * 0.5) * BIRD_SCALE, pos.z + 0.01);
        const sc = BIRD_SCALE * Math.min(1, age * 6) * (1 - ss((ux - 0.6) / 0.4));
        n.scale.setScalar(Math.max(0.001, sc));
        n.rotation.z = Math.sin(age * 3 + s) * 0.3;
      });
    });
    // androids: a line walking to the factory gate (away from us), looping
    const na = p.androids * ANDROIDS;
    this.androids.forEach((a, i) => {
      const vis = i < na;
      a.group.visible = vis;
      if (!vis) return;
      const L = ROAD.z0 - 4 - ROAD.z1;
      const u = (((t * 0.035 + i / ANDROIDS) % 1) + 1) % 1;
      const z = ROAD.z0 - 8 - u * (L - 6);
      const rt = (z - ROAD.z0) / (ROAD.z1 - ROAD.z0);
      const x = ROAD.x0 + (ROAD.x1 - ROAD.x0) * rt + 0.25;
      a.group.position.set(x, 0, z);
      const ph = t * 4.2 + i * 0.5;
      a.legs[0].rotation.z = Math.sin(ph) * 0.25;
      a.legs[1].rotation.z = -Math.sin(ph) * 0.25;
      a.group.position.y = Math.abs(Math.cos(ph)) * 0.03;
      a.group.scale.setScalar(0.9);
    });
    // humans: walking the other way (toward us), fewer as the views go on
    this.humans.forEach((h, i) => {
      const vis = i < p.humans * 2 - 0.0001 && p.humans > 0;
      h.group.visible = vis;
      if (!vis) return;
      const u = (((t * 0.02 + 0.3 + i * 0.45) % 1) + 1) % 1;
      const z = ROAD.z1 + 10 + u * 40;
      const rt = (z - ROAD.z0) / (ROAD.z1 - ROAD.z0);
      const x = ROAD.x0 + (ROAD.x1 - ROAD.x0) * rt - 0.35;
      h.group.position.set(x, 0, z);
      const ph = t * 3.6 + i;
      h.legs[0].rotation.z = Math.sin(ph) * 0.3;
      h.legs[1].rotation.z = -Math.sin(ph) * 0.3;
    });
    void this.noteMat;
  }
}

export { hexRGB };
