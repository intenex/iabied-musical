import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE POP-UP BOOK: a giant storybook of heavy bone card, lying open under one
 * warm lamp in the dark, its far half resting on a stand so the far page is
 * the sky of the scene and the near page its ground.
 *
 * Coordinates: the spine is the x axis (at z = 0, y = BOOK.HY). A leaf's
 * angle `a` is measured from lying flat on the near side (a = 0, pointing +z
 * toward the camera) up over the spine (a = 90 deg, standing) to resting on
 * the far side (a = BOOK.BETA). Every leaf bends as a circular arc
 * (curvature k0, plus k1 across its width for a diagonal curl), so turning
 * pages flex like real card. Pop-up pieces ride on their page's frame.
 *
 *  - Leaf: a closed slab (front print, back print, cut edges) whose shape is
 *    computed in the vertex shader from its pose; the cover's outside is
 *    cloth with a blind-embossed title.
 *  - Card: a cut-out paper piece (silhouette alpha, engraving tone + hatch
 *    angle, solid strokes, watercolour wash) posed as a hinged plane; it can
 *    bow, cup and curl (shrivel).
 *  - InstCards: hundreds of small pop-up cards (trees, ferns, stalks) posed
 *    on a leaf in the shader, each rising about its hinge on its own cue.
 *  - Boxes: box-fold paper buildings that shear flat like real box pop-ups.
 *  - ShadowPass: a soft (PCSS) shadow map from the lamp, rendered per
 *    sub-frame from every caster (layer 1), so pop-ups cast long soft
 *    shadows with crisp contact where they meet the page.
 *
 * Paper everywhere is lit the same way: lamp with a soft cone and shadow,
 * light passing through thin card when backlit (tinted by the paper and
 * blocked by the ink), a Cherenkov rim, fibres and tooth as a bump.
 *
 * Art is drawn once with Canvas2D (Art): tone + hatch angle + strokes +
 * alpha, and a wash colour + animation mask. The shader cuts resolution-
 * independent engraving lines from tone and angle, so the illustration stays
 * crisp in macro.
 */

export const BOOK = {
  /** page width (along x) and depth (spine to edge) */
  W: 4.2,
  D: 2.6,
  /** cover board size */
  CW: 4.34,
  CD: 2.68,
  TH: 0.016,
  CTH: 0.036,
  /** resting angle of the far half (radians from the near side) */
  BETA: THREE.MathUtils.degToRad(116),
  /** spine hinge height above the table */
  HY: 0.12,
};

export function popupUniforms() {
  return {
    uLampPos: { value: new THREE.Vector3(-4.2, 5.6, 4.4) },
    uLampDir: { value: new THREE.Vector3(0.5, -0.6, -0.5).normalize() },
    uLampCol: { value: new THREE.Vector3(1.0, 0.87, 0.7).multiplyScalar(3.4) },
    uLampCone: { value: new THREE.Vector2(Math.cos(0.32), Math.cos(0.62)) },
    uLampRange: { value: 11 },
    /** direction toward the back light, and its colour */
    uBackDir: { value: new THREE.Vector3(0.25, 0.55, -1).normalize() },
    uBackCol: { value: new THREE.Vector3(0.24, 0.48, 1.0).multiplyScalar(0.22) },
    uRimCol: { value: new THREE.Vector3(0.24, 0.48, 1.0).multiplyScalar(0.35) },
    uAmb: { value: new THREE.Vector3(0.006, 0.006, 0.009) },
    /** warm room bounce (fills the shadows) */
    uFill: { value: new THREE.Vector3(0.06, 0.05, 0.04) },
    uGlowPos: { value: new THREE.Vector3() },
    uGlowCol: { value: new THREE.Vector3() },
    uGlowRange: { value: 1 },
    uShadow: { value: null as THREE.Texture | null },
    uShadowVP: { value: new THREE.Matrix4() },
    uShadowFar: { value: 24 },
    uShadowTan: { value: Math.tan(THREE.MathUtils.degToRad(22)) },
    uShadowOn: { value: 0 },
    uLightSize: { value: 0.75 },
    uPass: { value: 0 },
    uTime: { value: 0 },
    uFogCol: { value: new THREE.Vector3(0.002, 0.0025, 0.004) },
    uFogD: { value: 0.01 },
    /** overall paper exposure (per shot) */
    uPaperGain: { value: 1 },
  };
}
export type PopupU = ReturnType<typeof popupUniforms>;

export const POPUP_GLSL = /* glsl */ `
uniform vec3 uLampPos, uLampDir, uLampCol, uBackDir, uBackCol, uRimCol, uAmb, uFill, uGlowPos, uGlowCol, uFogCol;
uniform vec2 uLampCone;
uniform float uLampRange, uGlowRange, uFogD, uTime, uPass, uShadowOn, uShadowFar, uShadowTan, uLightSize, uPaperGain;
uniform sampler2D uShadow;
uniform mat4 uShadowVP;
${NOISE}

vec3 lampAt(vec3 p, out vec3 L){
  vec3 d = uLampPos - p; float r = length(d); L = d / max(r, 1e-4);
  float c = dot(-L, uLampDir);
  float cone = smoothstep(uLampCone.y, uLampCone.x, c);
  cone = cone * 0.94 + 0.06 * smoothstep(uLampCone.y - 0.2, uLampCone.y, c);
  float att = 1.0 / (1.0 + (r*r) / (uLampRange*uLampRange));
  return uLampCol * cone * att;
}
vec3 glowAt(vec3 p, vec3 n){
  vec3 d = uGlowPos - p; float r = length(d);
  float w = clamp(dot(n, d / max(r, 1e-4)) * 0.85 + 0.15, 0.0, 1.0);
  return uGlowCol * w / (1.0 + (r*r) / (uGlowRange*uGlowRange));
}
vec3 fogMix(vec3 col, vec3 p){
  float d = length(cameraPosition - p);
  return mix(col, uFogCol, 1.0 - exp(-d * uFogD));
}

const vec2 PD[16] = vec2[16](
  vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.09418410, -0.92938870), vec2(0.34495938, 0.29387760),
  vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
  vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
  vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));

// soft shadow from the lamp (PCSS): blocker search, penumbra from blocker distance, rotated Poisson PCF
float shadowAt(vec3 p, vec3 n, vec3 L){
  if(uShadowOn < 0.5) return 1.0;
  vec3 q = p + n * 0.004 + L * 0.006;
  vec4 sc = uShadowVP * vec4(q, 1.0);
  if(sc.w <= 0.0) return 1.0;
  vec2 uv = sc.xy / sc.w * 0.5 + 0.5;
  if(uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  float dr = length(q - uLampPos);
  float drn = dr / uShadowFar;
  float bias = 0.0003;
  float ang = hash12(gl_FragCoord.xy * 0.73 + fract(uTime * 3.17) * 131.0) * 6.2831853;
  float ca = cos(ang), sa = sin(ang);
  mat2 R = mat2(ca, -sa, sa, ca);
  float fw = 2.0 * dr * uShadowTan;
  float search = uLightSize / fw;
  float bs = 0.0, bn = 0.0;
  for(int i = 0; i < 8; i++){
    float d = texture2D(uShadow, uv + R * PD[i*2] * search).r;
    if(d < drn - bias){ bs += d; bn += 1.0; }
  }
  if(bn < 0.5) return 1.0;
  float db = bs / bn * uShadowFar;
  float pen = uLightSize * (dr - db) / max(db, 1e-3);
  float r = clamp(pen / fw, 0.7 / 2048.0, 0.035);
  float lit = 0.0;
  for(int i = 0; i < 16; i++){
    float d = texture2D(uShadow, uv + R * PD[i] * r).r;
    lit += d < drn - bias ? 0.0 : 1.0;
  }
  return lit / 16.0;
}

// resolution-independent engraving: the hatch lines are iso-lines of a phase field (units), their
// width is the tone; a fixed diagonal cross-hatch joins in the darks
float engr(vec2 pc, float tone, float phase, float freq){
  if(tone < 0.012) return 0.0;
  float wob = 0.12 * sin(pc.x * 9.0 + pc.y * 4.3) + 0.06 * vnoise(vec3(pc * 11.0, 2.0));
  float f = phase * freq + wob;
  float w = clamp(tone * 1.05, 0.0, 0.92);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 0.9;
  float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
  L = mix(L, w, smoothstep(0.28, 0.75, aa));
  if(tone > 0.55){
    float f2 = dot(pc, vec2(0.62, 0.78)) * freq * 0.85 + wob * 0.7;
    float w2 = clamp((tone - 0.55) * 1.6, 0.0, 0.75);
    float x2 = abs(fract(f2) - 0.5);
    float aa2 = fwidth(f2) * 0.9;
    float L2 = 1.0 - smoothstep(w2*0.5 - aa2, w2*0.5 + aa2, x2);
    L2 = mix(L2, w2, smoothstep(0.28, 0.75, aa2));
    L = max(L, L2);
  }
  return L;
}

// paper surface height: long fibres, cloudy formation, tooth (for bump)
float paperH(vec2 pc){
  float fib = vnoise(vec3(pc.x * 90.0, pc.y * 24.0, 1.3)) * 0.6 + vnoise(vec3(pc.x * 30.0 + pc.y * 70.0, pc.y * 160.0, 4.1)) * 0.4;
  float tooth = vnoise(vec3(pc * 380.0, 7.7));
  return fib * 0.0012 + tooth * 0.0005;
}
vec3 bumpN(vec3 surfPos, vec3 surfNorm, float h){
  vec2 dH = vec2(dFdx(h), dFdy(h));
  vec3 sx = dFdx(surfPos); vec3 sy = dFdy(surfPos);
  vec3 R1 = cross(sy, surfNorm); vec3 R2 = cross(surfNorm, sx);
  float det = dot(sx, R1);
  vec3 g = sign(det) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(det) * surfNorm - g);
}

// light on paper: lamp (soft cone, shadow), light through the sheet when backlit, back light, rim, sheen
// trans: how much light passes through (0 board .. 0.5 thin card); tAlb: albedo of transmitted light
vec3 paperShade(vec3 P, vec3 n, vec3 V, vec3 alb, float trans, vec3 tAlb, float gloss){
  vec3 L; vec3 E = lampAt(P, L);
  float ndl = dot(n, L);
  float sh = 1.0;
  if(max(E.r, max(E.g, E.b)) > 1e-4) sh = shadowAt(P, ndl >= 0.0 ? n : -n, L);
  vec3 col = alb * E * max(ndl, 0.0) * sh;
  col += tAlb * E * max(-ndl, 0.0) * sh * trans;
  float bdl = dot(n, uBackDir);
  col += alb * uBackCol * max(bdl, 0.0) * 0.4 + tAlb * uBackCol * max(-bdl, 0.0) * trans * 2.2;
  vec3 H = normalize(L + V);
  col += E * sh * pow(max(dot(n, H), 0.0), 14.0) * gloss * step(0.0, ndl);
  float fres = pow(1.0 - clamp(abs(dot(n, V)), 0.0, 1.0), 5.0);
  col += uRimCol * fres * 0.6;
  col += alb * (uAmb + glowAt(P, n));
  // soft bounce from the lit page and the room: keeps shadows warm and legible
  float cone = smoothstep(uLampCone.y - 0.35, uLampCone.x, dot(normalize(P - uLampPos), uLampDir));
  col += alb * uFill * cone * (0.55 + 0.45 * abs(n.y));
  return col * uPaperGain;
}

// watercolour: granulation and edge pooling on a wash colour
vec3 washMix(vec3 paper, vec3 wash, vec2 pc){
  float gran = 0.86 + 0.28 * vnoise(vec3(pc * 26.0, 5.0)) + 0.1 * (vnoise(vec3(pc * 90.0, 8.0)) - 0.5);
  vec3 w = mix(vec3(1.0), wash, clamp(gran, 0.0, 1.3));
  return paper * w;
}

// animated recolouring front (sky turning blue, moss spreading): k = 1 behind the front
uniform vec3 uAnimA, uAnimB, uAnimO, uAnimS, uAnimGlow;
uniform float uAnimR, uAnimSoft, uAnimNoise;
float animK(vec3 pw){
  vec3 d = (pw - uAnimO) * uAnimS;
  float r = length(d) + uAnimNoise * (fbm3(pw * 2.3) - 0.5) + uAnimNoise * 0.4 * (vnoise(pw * 9.0) - 0.5);
  return 1.0 - smoothstep(uAnimR - uAnimSoft, uAnimR + uAnimSoft, r);
}
`;

/** the per-material uniforms used by animK (each material owns its own set) */
export function animUniforms() {
  return {
    uAnimA: { value: new THREE.Color(1, 1, 1) },
    uAnimB: { value: new THREE.Color(1, 1, 1) },
    uAnimO: { value: new THREE.Vector3() },
    uAnimS: { value: new THREE.Vector3(1, 1, 1) },
    uAnimR: { value: -1 },
    uAnimSoft: { value: 0.3 },
    uAnimNoise: { value: 0.5 },
    /** light along the front (the edge of the wave) */
    uAnimGlow: { value: new THREE.Color(0, 0, 0) },
  };
}
export type AnimU = ReturnType<typeof animUniforms>;

// ---------------------------------------------------------------- shadow pass
export class ShadowPass {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam: THREE.PerspectiveCamera;
  private dummy: THREE.DataTexture;
  constructor(readonly U: PopupU, size = 2048, fovDeg = 44) {
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    });
    this.cam = new THREE.PerspectiveCamera(fovDeg, 1, 0.5, U.uShadowFar.value);
    this.cam.layers.set(1);
    U.uShadowTan.value = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
    this.dummy = new THREE.DataTexture(new Float32Array([1, 1, 1, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    this.dummy.needsUpdate = true;
  }
  /** render depth from the lamp (call from update(), after posing every caster) */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, target: THREE.Vector3) {
    const U = this.U;
    this.cam.position.copy(U.uLampPos.value);
    this.cam.lookAt(target);
    this.cam.updateMatrixWorld(true);
    this.cam.updateProjectionMatrix();
    U.uShadowVP.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    U.uPass.value = 1;
    U.uShadow.value = this.dummy;
    U.uShadowOn.value = 0;
    const prev = renderer.getRenderTarget();
    const cc = renderer.getClearColor(new THREE.Color());
    const ca = renderer.getClearAlpha();
    const bg = scene.background;
    scene.background = null;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear(true, true, false);
    renderer.render(scene, this.cam);
    scene.background = bg;
    renderer.setRenderTarget(prev);
    renderer.setClearColor(cc, ca);
    U.uPass.value = 0;
    U.uShadow.value = this.rt.texture;
    U.uShadowOn.value = 1;
  }
}

/** the depth written by every caster in the shadow pass (linear distance from the lamp / far) */
export const SHADOW_OUT = /* glsl */ `
  if(uPass > 0.5){ gl_FragColor = vec4(length(vW - uLampPos) / uShadowFar, 0.0, 0.0, 1.0); return; }
`;

// ---------------------------------------------------------------- leaves
export const LEAF_GLSL = /* glsl */ `
uniform vec3 uHinge; uniform float uA0, uK0, uK1, uLW, uOff;
void leafFrame(float x, float s, out vec3 P, out vec3 T, out vec3 N){
  float k = uK0 + uK1 * (x / uLW);
  float a = uA0 + k * s;
  vec2 zy = abs(k) < 1e-4 ? s * vec2(cos(uA0), sin(uA0)) : vec2(sin(a) - sin(uA0), cos(uA0) - cos(a)) / k;
  T = vec3(0.0, sin(a), cos(a));
  N = vec3(0.0, cos(a), -sin(a));
  P = uHinge + vec3(x, zy.y, zy.x) + N * uOff;
}
`;

export function leafUniforms(w = BOOK.W) {
  return {
    uHinge: { value: new THREE.Vector3(0, BOOK.HY, 0) },
    uA0: { value: 0 },
    uK0: { value: 0 },
    uK1: { value: 0 },
    uLW: { value: w },
    uOff: { value: 0 },
  };
}
export type LeafU = ReturnType<typeof leafUniforms>;

/** JS twin of leafFrame (for posing pieces on a page) */
export class LeafPose {
  a0 = 0;
  k0 = 0;
  k1 = 0;
  off = 0;
  hinge = new THREE.Vector3(0, BOOK.HY, 0);
  constructor(public w = BOOK.W) {}
  frame(x: number, s: number, P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3()) {
    const k = this.k0 + this.k1 * (x / this.w);
    const a = this.a0 + k * s;
    let z: number;
    let y: number;
    if (Math.abs(k) < 1e-4) {
      z = s * Math.cos(this.a0);
      y = s * Math.sin(this.a0);
    } else {
      z = (Math.sin(a) - Math.sin(this.a0)) / k;
      y = (Math.cos(this.a0) - Math.cos(a)) / k;
    }
    T.set(0, Math.sin(a), Math.cos(a));
    N.set(0, Math.cos(a), -Math.sin(a));
    P.set(x, y, z).add(this.hinge).addScaledVector(N, this.off);
    return { P, T, N };
  }
  apply(u: LeafU) {
    u.uHinge.value.copy(this.hinge);
    u.uA0.value = this.a0;
    u.uK0.value = this.k0;
    u.uK1.value = this.k1;
    u.uOff.value = this.off;
  }
}

/** a closed slab: front and back faces (nx x ns grid), outer edge and side edges */
function leafGeometry(w: number, d: number, nx: number, ns: number) {
  const pos: number[] = [];
  const leaf: number[] = [];
  const thk: number[] = [];
  const idx: number[] = [];
  const vert = (x: number, s: number, code: number, t: number) => {
    pos.push(x, 0, s);
    leaf.push(x, s, code);
    thk.push(t);
    return pos.length / 3 - 1;
  };
  const sAt = (j: number) => d * Math.pow(j / ns, 1.15);
  // faces
  for (const [code, t] of [
    [0, 1],
    [1, -1],
  ] as const) {
    const base = pos.length / 3;
    for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) vert(-w / 2 + (w * i) / nx, sAt(j), code, t);
    for (let j = 0; j < ns; j++)
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        const b = a + 1;
        const c = a + nx + 1;
        const e = c + 1;
        // front: normal +y at a = 0 (x right, s toward camera): (a, c, b) winding
        if (code === 0) idx.push(a, c, b, b, c, e);
        else idx.push(a, b, c, b, e, c);
      }
  }
  // outer edge (s = d)
  {
    const base = pos.length / 3;
    for (let i = 0; i <= nx; i++) {
      vert(-w / 2 + (w * i) / nx, d, 2, 1);
      vert(-w / 2 + (w * i) / nx, d, 2, -1);
    }
    for (let i = 0; i < nx; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  // side edges (x = -w/2, +w/2)
  for (const sx of [-1, 1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= ns; j++) {
      vert((sx * w) / 2, sAt(j), 3, 1);
      vert((sx * w) / 2, sAt(j), 3, -1);
    }
    for (let j = 0; j < ns; j++) {
      const a = base + j * 2;
      if (sx > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 3));
  g.setAttribute('aThk', new THREE.Float32BufferAttribute(thk, 1));
  g.setIndex(idx);
  return g;
}

let WHITE: THREE.DataTexture | null = null;
let BLANK_INK: THREE.DataTexture | null = null;
export function whiteTex() {
  if (!WHITE) {
    WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1, THREE.RGBAFormat);
    WHITE.colorSpace = THREE.SRGBColorSpace;
    WHITE.needsUpdate = true;
  }
  return WHITE;
}
/** ink: tone 0, angle 0, stroke 0, alpha 1 */
export function blankInk() {
  if (!BLANK_INK) {
    BLANK_INK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    BLANK_INK.needsUpdate = true;
  }
  return BLANK_INK;
}

let FLAT_PH: THREE.DataTexture | null = null;
/** a phase texture of zero (no hatch structure) */
export function flatPhase() {
  if (!FLAT_PH) {
    FLAT_PH = new THREE.DataTexture(new Float32Array([0]), 1, 1, THREE.RedFormat, THREE.FloatType);
    FLAT_PH.needsUpdate = true;
  }
  return FLAT_PH;
}

export const MAX_WORDS = 20;

export interface LeafOpts {
  w?: number;
  d?: number;
  thick?: number;
  /** 0 paper, 1 cloth + emboss (front face) */
  frontCloth?: boolean;
}

/**
 * A leaf (or cover board). Prints: ink (tone, angle, stroke, alpha) + wash
 * (rgb, anim mask) per face; an optional text layer on the front whose words
 * ink in as they are sung (rects in text-uv, times t0/t1).
 */
export class Leaf {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly pose: LeafPose;
  readonly lu: LeafU;
  readonly au: AnimU;
  constructor(readonly U: PopupU, o: LeafOpts = {}) {
    const w = o.w ?? BOOK.W;
    const d = o.d ?? BOOK.D;
    this.pose = new LeafPose(w);
    this.lu = leafUniforms(w);
    this.au = animUniforms();
    const words = Array.from({ length: MAX_WORDS }, () => new THREE.Vector4(0, 0, 0, 0));
    const wordT = Array.from({ length: MAX_WORDS }, () => new THREE.Vector3(1e9, 1e9, 0));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        ...this.lu,
        ...this.au,
        uLD: { value: d },
        uThick: { value: o.thick ?? BOOK.TH },
        uInkF: { value: blankInk() },
        uWashF: { value: whiteTex() },
        uInkB: { value: blankInk() },
        uWashB: { value: whiteTex() },
        uPhF: { value: flatPhase() },
        uPhB: { value: flatPhase() },
        uFreqF: { value: 52 },
        uFreqB: { value: 52 },
        uAnimFace: { value: -1 },
        uCloth: { value: o.frontCloth ? 1 : 0 },
        uEmboss: { value: blankInk() },
        uClothCol: { value: new THREE.Color(0.018, 0.04, 0.05) },
        uFoil: { value: new THREE.Color(0.95, 0.9, 0.8) },
        uText: { value: blankInk() },
        uTextRect: { value: new THREE.Vector4(0, 0, 1, 1) },
        uWords: { value: words },
        uWordT: { value: wordT },
        uNWords: { value: 0 },
        uStampT: { value: 1e9 },
        uStampCol: { value: new THREE.Color(0.04, 0.09, 0.36) },
        uInkCol: { value: new THREE.Color(0.03, 0.026, 0.024) },
        uTrans: { value: o.thick && o.thick > 0.03 ? 0.0 : 0.28 },
        uEdgeCol: { value: new THREE.Color(0.86, 0.83, 0.76) },
        uBlankF: { value: 0 },
        uPrintFade: { value: 1 },
        // the front face's margin print (the verse, the year): x = the page y where the margin begins, y = the width of
        // the fade into it, z = the print's strength there (1 = as printed, 0 = bare paper). The stamp is not print
        uMargin: { value: new THREE.Vector3(1e9, 0.03, 1) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aLeaf; attribute float aThk;
        uniform float uThick;
        varying vec3 vW; varying vec3 vN; varying vec2 vXS; varying float vCode;
        ${LEAF_GLSL}
        void main(){
          vec3 P, T, N; leafFrame(aLeaf.x, aLeaf.y, P, T, N);
          float code = aLeaf.z;
          vec3 n = N;
          if(code > 0.5 && code < 1.5) n = -N;
          else if(code > 1.5 && code < 2.5) n = T;
          else if(code > 2.5) n = vec3(sign(aLeaf.x), 0.0, 0.0);
          vec3 p = P + N * (aThk * uThick * 0.5);
          vec4 w = modelMatrix * vec4(p, 1.0);
          vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vXS = aLeaf.xy; vCode = code;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLW, uLD, uFreqF, uFreqB, uAnimFace, uCloth, uNWords, uTrans, uBlankF, uPrintFade;
        uniform sampler2D uInkF, uWashF, uInkB, uWashB, uEmboss, uText, uPhF, uPhB;
        uniform vec3 uClothCol, uFoil, uInkCol, uEdgeCol, uStampCol;
        uniform float uStampT;
        uniform vec3 uMargin;
        uniform vec4 uTextRect;
        uniform vec4 uWords[${MAX_WORDS}];
        uniform vec3 uWordT[${MAX_WORDS}];
        varying vec3 vW; varying vec3 vN; varying vec2 vXS; varying float vCode;
        ${POPUP_GLSL}
        void main(){
          ${SHADOW_OUT}
          vec3 n0 = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          // page coordinates: u across (0 left .. 1 right as seen from the near edge), v from the spine
          vec2 pc = vec2(vXS.x + uLW * 0.5, vXS.y);
          vec2 uv = vec2(pc.x / uLW, vXS.y / uLD);
          vec3 paper = vec3(0.76, 0.722, 0.645) * (0.95 + 0.07 * fbm3(vec3(pc * 1.3, 2.0)));
          vec3 col;
          if(vCode > 1.5){
            // cut edge of the card: whiter core, fibrous
            float fib = vnoise(vec3(pc * vec2(400.0, 60.0), 3.0));
            vec3 alb = uEdgeCol * (0.85 + 0.2 * fib) * (uCloth > 0.5 ? 0.35 : 1.0);
            col = paperShade(vW, n0, V, alb, 0.0, alb, 0.05);
            gl_FragColor = vec4(fogMix(col, vW), 1.0);
            return;
          }
          bool front = vCode < 0.5;
          if(front && uCloth > 0.5){
            // cloth board with a blind-embossed, foil-filled title
            vec2 cp = pc;
            float wx = sin(cp.x * 900.0) * 0.5 + 0.5, wy = sin(cp.y * 900.0) * 0.5 + 0.5;
            float weave = mix(wx, wy, step(0.5, fract(cp.x * 143.2 + floor(cp.y * 143.2) * 0.5)));
            vec2 euv = uv;
            float e = texture2D(uEmboss, euv).r;
            float ex = texture2D(uEmboss, euv + vec2(0.0015, 0.0)).r - texture2D(uEmboss, euv - vec2(0.0015, 0.0)).r;
            float ey = texture2D(uEmboss, euv + vec2(0.0, 0.0024)).r - texture2D(uEmboss, euv - vec2(0.0, 0.0024)).r;
            float foil = texture2D(uEmboss, euv).g;
            vec3 T1 = vec3(1.0, 0.0, 0.0);
            vec3 T2 = normalize(cross(n0, T1));
            vec3 n = normalize(n0 - (T1 * ex + T2 * -ey) * 3.5 + (T1 * (weave - 0.5) + T2 * (vnoise(vec3(cp * 300.0, 1.0)) - 0.5)) * 0.06);
            vec3 L; vec3 E = lampAt(vW, L);
            float sh = shadowAt(vW, n0, L);
            vec3 cloth = uClothCol * (0.8 + 0.4 * weave) * (0.9 + 0.2 * vnoise(vec3(cp * 12.0, 4.0)));
            float dif = max(dot(n, L), 0.0);
            vec3 Hh = normalize(L + V);
            float spec = pow(max(dot(n, Hh), 0.0), 60.0);
            col = cloth * E * dif * sh + cloth * uAmb * 2.0;
            col += E * sh * pow(max(dot(n, Hh), 0.0), 8.0) * 0.04 * (1.0 - foil);
            // foil: bright metallic where embossed and filled
            float broad = pow(max(dot(n, Hh), 0.0), 6.0);
            float sheen = 0.5 + 0.5 * vnoise(vec3(cp * 30.0, 2.0));
            col = mix(col, uFoil * (E * sh * (0.35 * dif + 1.4 * broad + 3.0 * spec) * (0.8 + 0.4 * sheen) + uFill * 2.5 + uRimCol * 0.6), foil);
            // the floor of the deboss sits in its own shadow
            col *= 1.0 - 0.3 * e * (1.0 - foil);
            float fres = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
            col += uRimCol * fres * 0.4;
            gl_FragColor = vec4(fogMix(col, vW), 1.0);
            return;
          }
          vec2 tuv = front ? uv : vec2(uv.x, 1.0 - uv.y);
          vec4 I = front ? texture2D(uInkF, tuv) : texture2D(uInkB, tuv);
          vec4 Wc = front ? texture2D(uWashF, tuv) : texture2D(uWashB, tuv);
          float freq = front ? uFreqF : uFreqB;
          vec3 wash = Wc.rgb;
          float isAnimFace = front ? step(-0.5, uAnimFace) * step(uAnimFace, 0.5) : step(0.5, uAnimFace);
          float frontEdge = 0.0;
          if(isAnimFace > 0.5 && Wc.a > 0.004){
            float k = animK(vW);
            wash = mix(wash, mix(uAnimA, uAnimB, k), Wc.a);
            frontEdge = k * (1.0 - k) * 4.0 * Wc.a;
          }
          float ph = front ? texture2D(uPhF, tuv).r : texture2D(uPhB, tuv).r;
          float ink = max(engr(pc, I.r, ph, freq), I.b) * uPrintFade;
          if(front && uBlankF > 0.5) { ink = 0.0; wash = vec3(1.0); }
          // sung words ink in on the page
          float stampInk = 0.0;
          if(front && uNWords > 0.5){
            vec2 q = (pc - uTextRect.xy) / (uTextRect.zw - uTextRect.xy);
            if(q.x > -0.01 && q.x < 1.01 && q.y > -0.01 && q.y < 1.01){
              vec4 TX = texture2D(uText, vec2(q.x, 1.0 - q.y));
              float cov = TX.r;
              // the stamp slams on: ink spreads out in a few frames
              float sa = uTime - uStampT;
              float stampCov = sa < 0.0 ? 0.0 : smoothstep(0.55 - 0.35 * min(1.0, sa / 0.06), 0.62, TX.g);
              stampInk = stampCov;
              float show = 0.0; float wet = 0.0;
              for(int i = 0; i < ${MAX_WORDS}; i++){
                if(float(i) >= uNWords) break;
                vec4 R = uWords[i];
                if(q.x >= R.x && q.x <= R.z && q.y >= R.y && q.y <= R.w){
                  vec3 tt = uWordT[i];
                  float p = (uTime - tt.x) / max(0.08, tt.y - tt.x);
                  float u = (q.x - R.x) / max(1e-4, R.z - R.x);
                  float s = tt.z > 0.5 ? step(0.0, uTime - tt.x) : 1.0 - smoothstep(p - 0.08, p + 0.02, u);
                  show = max(show, s);
                  wet = max(wet, s * (1.0 - smoothstep(0.0, 0.6, uTime - tt.x - u * (tt.y - tt.x))));
                }
              }
              ink = max(ink, cov * show);
              wash = mix(wash, wash * vec3(0.92, 0.94, 1.02), wet * 0.0);
            }
          }
          // the margin's print fades under a caption slip (uMargin); the stamp stays
          if(front) ink *= mix(1.0, uMargin.z, smoothstep(uMargin.x - uMargin.y, uMargin.x, pc.y));
          float h = paperH(pc) - ink * 0.0004;
          vec3 n = bumpN(vW, n0, h);
          vec3 alb = washMix(paper, wash, pc);
          alb = mix(alb, uInkCol, ink * 0.94);
          alb = mix(alb, uStampCol, stampInk * 0.95);
          vec3 tAlb = paper * paper * (1.0 - ink * 0.85) * 1.1;
          col = paperShade(vW, n, V, alb, uTrans, tAlb, 0.035 + 0.06 * ink);
          // the advancing front glows softly, flecked where moss is popping up
          col += uAnimGlow * frontEdge * (0.55 + 1.1 * smoothstep(0.45, 0.85, vnoise(vW * 70.0)));
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(leafGeometry(w, d, 40, 90), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
  get u() {
    return this.mat.uniforms;
  }
  /** push the JS pose into the shader */
  sync() {
    this.pose.apply(this.lu);
  }
  setText(tex: THREE.Texture, rect: THREE.Vector4, words: { r: THREE.Vector4; t0: number; t1: number; instant?: boolean }[]) {
    this.u.uText.value = tex;
    this.u.uTextRect.value.copy(rect);
    const W = this.u.uWords.value as THREE.Vector4[];
    const T = this.u.uWordT.value as THREE.Vector3[];
    words.slice(0, MAX_WORDS).forEach((w, i) => {
      W[i].copy(w.r);
      T[i].set(w.t0, w.t1, w.instant ? 1 : 0);
    });
    this.u.uNWords.value = Math.min(MAX_WORDS, words.length);
  }
}

// ---------------------------------------------------------------- art (Canvas2D -> textures)
export interface ShapeOpts {
  /** engraving tone 0..1 (or a gradient factory in unit coords) */
  tone?: number | ((c: CanvasRenderingContext2D) => CanvasGradient | string);
  /** hatch angle in radians (0 = horizontal lines) */
  angle?: number;
  /** silhouette (cards): 1 = paper, 0 = cut away */
  alpha?: number;
  /** watercolour wash (css colour) */
  wash?: string | ((c: CanvasRenderingContext2D) => CanvasGradient | string);
  /** animation mask 0..1 */
  anim?: number;
}

/**
 * An illustration in physical units (w x h, origin bottom-left, y up), drawn
 * into six canvases: tone, angle, stroke, alpha (ink resolution) and wash,
 * anim (wash resolution). build() packs them into two textures.
 */
export class Art {
  readonly pw: number;
  readonly ph: number;
  readonly qw: number;
  readonly qh: number;
  readonly tone: CanvasRenderingContext2D;
  readonly ang: CanvasRenderingContext2D;
  readonly str: CanvasRenderingContext2D;
  readonly alpha: CanvasRenderingContext2D;
  readonly wash: CanvasRenderingContext2D;
  readonly anim: CanvasRenderingContext2D;
  /** explicit hatch phase (units) per pixel; NaN = derive from the region's hatch angle */
  readonly phase: Float32Array;
  constructor(readonly w: number, readonly h: number, pxPerUnit: number, washScale = 0.25, opaque = false) {
    this.pw = Math.max(4, Math.round(w * pxPerUnit));
    this.ph = Math.max(4, Math.round(h * pxPerUnit));
    this.qw = Math.max(4, Math.round(this.pw * washScale));
    this.qh = Math.max(4, Math.round(this.ph * washScale));
    const mk = (W: number, H: number, fill: string) => {
      const cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = fill;
      c.fillRect(0, 0, W, H);
      c.setTransform(W / w, 0, 0, -H / h, 0, H);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      return c;
    };
    this.tone = mk(this.pw, this.ph, '#000');
    // angle channel defaults to horizontal hatching (0.5 = angle 0)
    this.ang = mk(this.pw, this.ph, 'rgb(128,128,128)');
    this.str = mk(this.pw, this.ph, '#000');
    this.alpha = mk(this.pw, this.ph, opaque ? '#fff' : '#000');
    this.wash = mk(this.qw, this.qh, '#fff');
    this.anim = mk(this.qw, this.qh, '#000');
    this.phase = new Float32Array(this.pw * this.ph).fill(NaN);
  }
  /** hatch angle -> channel value: angles live in [-PI/2, PI/2) so the encoding is continuous through horizontal */
  static angG(angle: number) {
    const a = ((((angle + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2;
    return a / Math.PI + 0.5;
  }
  static g(v: number) {
    const k = Math.round(Math.max(0, Math.min(1, v)) * 255);
    return `rgb(${k},${k},${k})`;
  }
  /** fill a region: whichever channels are given */
  shape(p: Path2D, o: ShapeOpts) {
    if (o.alpha !== undefined) {
      this.alpha.fillStyle = Art.g(o.alpha);
      this.alpha.fill(p);
    }
    if (o.tone !== undefined) {
      this.tone.fillStyle = typeof o.tone === 'number' ? Art.g(o.tone) : o.tone(this.tone);
      this.tone.fill(p);
    }
    if (o.angle !== undefined) {
      this.ang.fillStyle = Art.g(Art.angG(o.angle));
      this.ang.fill(p);
    }
    if (o.wash !== undefined) {
      this.wash.fillStyle = typeof o.wash === 'string' ? o.wash : o.wash(this.wash);
      this.wash.fill(p);
    }
    if (o.anim !== undefined) {
      this.anim.fillStyle = Art.g(o.anim);
      this.anim.fill(p);
    }
  }
  /** a solid ink stroke (width in units) */
  line(p: Path2D, width: number, ink = 1) {
    this.str.strokeStyle = Art.g(ink);
    this.str.lineWidth = width;
    this.str.stroke(p);
  }
  /** a solid ink fill */
  ink(p: Path2D, ink = 1) {
    this.str.fillStyle = Art.g(ink);
    this.str.fill(p);
  }
  /** soften the wash (watercolour bleed) */
  blurWash(px: number) {
    const c = this.wash;
    const cv = c.canvas;
    const tmp = document.createElement('canvas');
    tmp.width = cv.width;
    tmp.height = cv.height;
    const t = tmp.getContext('2d')!;
    t.filter = `blur(${px}px)`;
    t.drawImage(cv, 0, 0);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(tmp, 0, 0);
    c.restore();
  }
  blurTone(px: number) {
    const c = this.tone;
    const cv = c.canvas;
    const tmp = document.createElement('canvas');
    tmp.width = cv.width;
    tmp.height = cv.height;
    const t = tmp.getContext('2d')!;
    t.filter = `blur(${px}px)`;
    t.drawImage(cv, 0, 0);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(tmp, 0, 0);
    c.restore();
  }
  build(): { ink: THREE.DataTexture; wash: THREE.DataTexture; phase: THREE.DataTexture } {
    const n = this.pw * this.ph;
    const T = this.tone.getImageData(0, 0, this.pw, this.ph).data;
    const A = this.ang.getImageData(0, 0, this.pw, this.ph).data;
    const S = this.str.getImageData(0, 0, this.pw, this.ph).data;
    const Al = this.alpha.getImageData(0, 0, this.pw, this.ph).data;
    const out = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      out[i * 4] = T[i * 4];
      out[i * 4 + 1] = A[i * 4];
      out[i * 4 + 2] = S[i * 4];
      out[i * 4 + 3] = Al[i * 4];
    }
    // phase: explicit where a field set it, else straight lines at the region's angle
    const ph = this.phase;
    const kx = this.w / this.pw;
    const ky = this.h / this.ph;
    for (let j = 0; j < this.ph; j++) {
      const uy = (this.ph - j - 0.5) * ky;
      for (let i = 0; i < this.pw; i++) {
        const q = j * this.pw + i;
        if (!Number.isNaN(ph[q])) continue;
        const a = (A[q * 4] / 255 - 0.5) * Math.PI;
        const ux = (i + 0.5) * kx;
        ph[q] = -Math.sin(a) * ux + Math.cos(a) * uy;
      }
    }
    const phase = new THREE.DataTexture(ph, this.pw, this.ph, THREE.RedFormat, THREE.FloatType);
    phase.minFilter = THREE.LinearFilter;
    phase.magFilter = THREE.LinearFilter;
    phase.generateMipmaps = false;
    phase.needsUpdate = true;
    const ink = new THREE.DataTexture(out, this.pw, this.ph, THREE.RGBAFormat);
    ink.generateMipmaps = true;
    ink.minFilter = THREE.LinearMipmapLinearFilter;
    ink.magFilter = THREE.LinearFilter;
    ink.anisotropy = 8;
    ink.wrapS = ink.wrapT = THREE.ClampToEdgeWrapping;
    ink.needsUpdate = true;
    const m = this.qw * this.qh;
    const Wd = this.wash.getImageData(0, 0, this.qw, this.qh).data;
    const An = this.anim.getImageData(0, 0, this.qw, this.qh).data;
    const wo = new Uint8Array(m * 4);
    for (let i = 0; i < m; i++) {
      wo[i * 4] = Wd[i * 4];
      wo[i * 4 + 1] = Wd[i * 4 + 1];
      wo[i * 4 + 2] = Wd[i * 4 + 2];
      wo[i * 4 + 3] = An[i * 4];
    }
    const wash = new THREE.DataTexture(wo, this.qw, this.qh, THREE.RGBAFormat);
    wash.colorSpace = THREE.SRGBColorSpace;
    wash.generateMipmaps = true;
    wash.minFilter = THREE.LinearMipmapLinearFilter;
    wash.magFilter = THREE.LinearFilter;
    wash.needsUpdate = true;
    return { ink, wash, phase };
  }
}

// ---------------------------------------------------------------- cut-out cards
export interface CardOpts {
  w: number;
  h: number;
  ink: THREE.Texture;
  wash: THREE.Texture;
  phase?: THREE.Texture;
  freq?: number;
  /** light through the card when backlit */
  trans?: number;
  /** grid resolution (bow / curl need segments) */
  seg?: [number, number];
  /** print on the back too (mirrored show-through otherwise) */
  back?: 'plain' | 'print';
}

/**
 * A cut-out paper piece: a hinged plane O + X*u + Up*v (X, Up carry the
 * size), with bow (across), cup and curl (shrivel) deformations.
 */
export class Card {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly au: AnimU;
  constructor(readonly U: PopupU, readonly o: CardOpts) {
    const [nx, ny] = o.seg ?? [12, 12];
    const g = new THREE.PlaneGeometry(1, 1, nx, ny);
    g.translate(0.5, 0.5, 0);
    this.au = animUniforms();
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        ...this.au,
        uO: { value: new THREE.Vector3() },
        uX: { value: new THREE.Vector3(o.w, 0, 0) },
        uUp: { value: new THREE.Vector3(0, o.h, 0) },
        uSize: { value: new THREE.Vector2(o.w, o.h) },
        uInk: { value: o.ink },
        uWash: { value: o.wash },
        uPh: { value: o.phase ?? flatPhase() },
        uFreq: { value: o.freq ?? 90 },
        uTrans: { value: o.trans ?? 0.35 },
        uBow: { value: 0 },
        uCurl: { value: 0 },
        uCup: { value: 0 },
        uDark: { value: 0 },
        uDarkCol: { value: new THREE.Color(0.2, 0.12, 0.08) },
        uInkCol: { value: new THREE.Color(0.03, 0.026, 0.024) },
        uEmit: { value: new THREE.Color(0, 0, 0) },
        uEdge: { value: 1 },
        uBackPrint: { value: o.back === 'print' ? 1 : 0 },
        uFade: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform vec3 uO, uX, uUp; uniform vec2 uSize; uniform float uBow, uCurl, uCup;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV;
        void main(){
          vec2 uv = position.xy;
          vec3 X = normalize(uX), Up = normalize(uUp);
          vec3 N = normalize(cross(X, Up));
          float w = uSize.x, h = uSize.y;
          // cup: bend across the width (about an axis along Up); curl: bend along the height
          // (about an axis along X), both centred, both toward the front normal: a shrivelled leaf
          float xc = (uv.x - 0.5) * w;
          float ax = xc * uCup;
          float px = abs(uCup) > 1e-4 ? sin(ax) / uCup : xc;
          float pz = abs(uCup) > 1e-4 ? (1.0 - cos(ax)) / uCup : 0.0;
          float yc = (uv.y - 0.5) * h;
          float ay = yc * uCurl;
          float py = abs(uCurl) > 1e-4 ? sin(ay) / uCurl : yc;
          float pz2 = abs(uCurl) > 1e-4 ? (1.0 - cos(ay)) / uCurl : 0.0;
          float bow = uBow * 4.0 * uv.x * (1.0 - uv.x) * h * 0.06 * uv.y;
          vec3 p = uO + X * (w * 0.5 + px) + Up * (h * 0.5 + py) + N * (pz + pz2 + bow);
          vec3 n = normalize(N * cos(ax) * cos(ay) - X * sin(ax) - Up * sin(ay));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n); vUV = uv;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uInk, uWash, uPh; uniform vec2 uSize; uniform float uFreq, uTrans, uDark, uEdge, uBackPrint, uFade;
        uniform vec3 uX, uUp, uDarkCol, uInkCol, uEmit;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV;
        ${POPUP_GLSL}
        void main(){
          vec2 tuv = vec2(vUV.x, 1.0 - vUV.y);
          vec4 I = texture2D(uInk, tuv);
          float a = I.a;
          if(a < 0.5 || uFade < 0.01) discard;
          ${SHADOW_OUT}
          vec2 pc = vUV * uSize;
          vec3 n0 = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          bool front = gl_FrontFacing;
          if(!front) n0 = -n0;
          vec4 Wc = texture2D(uWash, tuv);
          vec3 wash = Wc.rgb;
          float frontEdge = 0.0;
          if(Wc.a > 0.004){ float k = animK(vW); wash = mix(wash, mix(uAnimA, uAnimB, k), Wc.a); frontEdge = k * (1.0 - k) * 4.0 * Wc.a; }
          float ph = texture2D(uPh, tuv).r;
          float ink = max(engr(pc, I.r, ph, uFreq), I.b);
          vec3 paper = vec3(0.76, 0.722, 0.645) * (0.95 + 0.07 * fbm3(vec3(pc * 1.7, 5.0)));
          vec3 alb;
          if(front || uBackPrint > 0.5){
            alb = washMix(paper, wash, pc);
            alb = mix(alb, uDarkCol, uDark);
            alb = mix(alb, uInkCol, ink * 0.94);
          } else {
            // plain card back, the print faintly showing through
            alb = paper * vec3(0.92, 0.91, 0.9) * (1.0 - 0.12 * ink);
            ink = 0.0;
          }
          float h = paperH(pc) - ink * 0.0004;
          vec3 n = bumpN(vW, n0, h);
          vec3 tAlb = paper * paper * mix(vec3(1.0), wash, 0.8) * (1.0 - I.b * 0.7 - engr(pc, I.r, ph, uFreq) * 0.5) * 1.15;
          vec3 col = paperShade(vW, n, V, alb, uTrans, tAlb, 0.03 + 0.05 * ink);
          // seen edge-on (a card swinging up past the lens's angle) a card is a thin paper line, not a glowing one:
          // the rim and the cut-edge hairline fade out (they made a bright blue-white line over page 3 at 153.1)
          float gz = 1.0 - smoothstep(0.04, 0.22, abs(dot(n0, V)));
          col -= uRimCol * pow(1.0 - clamp(abs(dot(n, V)), 0.0, 1.0), 5.0) * 0.6 * uPaperGain * gz * 0.85;
          // the cut edge: the white core of the card catches the lamp as a hairline
          float edge = (1.0 - smoothstep(0.0, 1.6, (a - 0.5) / max(fwidth(a), 1e-4))) * (1.0 - 0.75 * gz);
          vec3 L; vec3 E = lampAt(vW, L);
          vec3 Xw = normalize(uX), Uw = normalize(uUp);
          vec2 ga = normalize(vec2(texture2D(uInk, tuv + vec2(0.002, 0.0)).a - texture2D(uInk, tuv - vec2(0.002, 0.0)).a,
                                   -(texture2D(uInk, tuv + vec2(0.0, 0.002)).a - texture2D(uInk, tuv - vec2(0.0, 0.002)).a)) + 1e-5);
          vec3 en = -normalize(Xw * ga.x + Uw * ga.y);
          float el = max(dot(en, L), 0.0);
          col += paper * edge * uEdge * (E * el * 0.9 + uRimCol * 0.6 + uAmb * 4.0) * uPaperGain;
          col += uEmit * (1.0 - ink * 0.5);
          col += uAnimGlow * frontEdge * (0.55 + 1.1 * smoothstep(0.45, 0.85, vnoise(vW * 70.0)));
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
  get u() {
    return this.mat.uniforms;
  }
  /**
   * pose on a page: hinge line centred at page coords (xc, s), rotated by phi
   * from lying flat toward the spine (0) through standing (PI/2).
   * lift: offset along the page normal (to sit above the page).
   */
  onPage(pose: LeafPose, xc: number, s: number, phi: number, lift = 0.0015, yaw = 0) {
    const f = pose.frame(xc, s);
    const X = new THREE.Vector3(1, 0, 0);
    if (yaw) X.applyAxisAngle(f.N, yaw);
    // X x N points away from the spine (for yaw 0): lying flat (phi 0) points back toward it
    const toSpine = X.clone().cross(f.N).negate();
    const up = toSpine.clone().multiplyScalar(Math.cos(phi)).addScaledVector(f.N, Math.sin(phi));
    const O = f.P.clone().addScaledVector(X, -this.o.w / 2).addScaledVector(f.N, lift);
    this.u.uO.value.copy(O);
    this.u.uX.value.copy(X).multiplyScalar(this.o.w);
    this.u.uUp.value.copy(up).multiplyScalar(this.o.h);
  }
}

// ---------------------------------------------------------------- instanced pop-up cards (on a leaf)
export interface InstCardDef {
  /** page coords of the hinge centre */
  x: number;
  s: number;
  w: number;
  h: number;
  /** yaw of the card on the page (radians; 0 = facing the near edge) */
  yaw: number;
  /** atlas cell */
  cell: number;
  /** rise cue (seconds) and duration */
  t0: number;
  dur: number;
  /** crossed pair: a second card at yaw + 90 deg */
  cross?: boolean;
  tint?: number;
}

/**
 * Many small pop-up cards on one leaf (trees, ferns, reeds): each rises about
 * its hinge from lying flat toward the spine to standing, with overshoot, on
 * its own time cue; they sway gently. The page frame comes from the leaf's
 * pose uniforms, so they ride along when the page turns.
 */
export class InstCards {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly lu: LeafU;
  readonly au: AnimU;
  constructor(readonly U: PopupU, defs: InstCardDef[], atlas: { ink: THREE.Texture; wash: THREE.Texture; phase?: THREE.Texture; cols: number; rows: number }, opts: { freq?: number; trans?: number } = {}) {
    const quad = new THREE.PlaneGeometry(1, 1, 1, 4);
    quad.translate(0.5, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    const list: InstCardDef[] = [];
    for (const d of defs) {
      list.push(d);
      if (d.cross) list.push({ ...d, yaw: d.yaw + Math.PI / 2, cross: false });
    }
    const N = list.length;
    const aP = new Float32Array(N * 4);
    const aT = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const d = list[i];
      aP.set([d.x, d.s, d.w, d.h], i * 4);
      aT.set([d.yaw, d.cell, d.t0, d.dur], i * 4);
    }
    const tint = new Float32Array(N);
    for (let i = 0; i < N; i++) tint[i] = list[i].tint ?? 0;
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 4));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1));
    g.instanceCount = N;
    this.lu = leafUniforms();
    this.au = animUniforms();
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        ...this.lu,
        ...this.au,
        uInk: { value: atlas.ink },
        uWash: { value: atlas.wash },
        uPh: { value: atlas.phase ?? flatPhase() },
        uGrid: { value: new THREE.Vector2(atlas.cols, atlas.rows) },
        uFreq: { value: opts.freq ?? 140 },
        uTrans: { value: opts.trans ?? 0.4 },
        uSway: { value: 1 },
        uOpen: { value: 1 },
        /** extra lift along the page normal (a lying group rests on the page's face, not inside its board) */
        uRest: { value: 0 },
        uInkCol: { value: new THREE.Color(0.03, 0.026, 0.024) },
        uTintA: { value: new THREE.Color(1, 1, 1) },
        uTintB: { value: new THREE.Color(1, 1, 1) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aP; attribute vec4 aT; attribute float aTint;
        uniform float uSway, uOpen, uRest;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV; varying vec2 vCell; varying vec2 vSize; varying float vTint; varying float vUp;
        ${LEAF_GLSL}
        uniform float uTime;
        void main(){
          vec3 P, T, N; leafFrame(aP.x, aP.y, P, T, N);
          vec3 Xp = vec3(1.0, 0.0, 0.0);
          float yaw = aT.x;
          // rotate the hinge direction about the page normal; cross(X, N) points away from the spine
          vec3 X = Xp * cos(yaw) - T * sin(yaw);
          vec3 away = normalize(cross(X, N));
          // rise: lying toward the spine (0) -> standing (PI/2), with overshoot, gated by the page opening
          float k = clamp((uTime - aT.z) / max(aT.w, 1e-3), 0.0, 1.0);
          float ov = 1.0 + 2.2 * pow(k - 1.0, 3.0) + 1.2 * pow(k - 1.0, 2.0);
          float phi = 1.5707963 * clamp(ov, 0.0, 1.12) * uOpen;
          vec3 up = -away * cos(phi) + N * sin(phi);
          float w = aP.z, h = aP.w;
          vec2 uv = position.xy;
          // sway: the top moves in the wind, more at the top
          float sw = uSway * 0.03 * uv.y * uv.y * sin(uTime * 1.3 + aP.x * 2.1 + aP.y * 1.7) * step(0.99, k);
          vec3 fwd = normalize(cross(X, up));
          vec3 p = P + X * (uv.x - 0.5) * w + up * uv.y * h + fwd * sw * h + N * (0.002 + uRest);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * fwd); vUV = uv;
          float cell = aT.y;
          vCell = vec2(mod(cell, ${atlas.cols.toFixed(1)}), floor(cell / ${atlas.cols.toFixed(1)}));
          vSize = vec2(w, h); vTint = aTint; vUp = k;
          if(k <= 0.0 && uTime < aT.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uInk, uWash, uPh; uniform vec2 uGrid; uniform float uFreq, uTrans;
        uniform vec3 uInkCol, uTintA, uTintB;
        varying vec3 vW; varying vec3 vN; varying vec2 vUV; varying vec2 vCell; varying vec2 vSize; varying float vTint; varying float vUp;
        ${POPUP_GLSL}
        void main(){
          vec2 cuv = (vCell + vec2(vUV.x, 1.0 - vUV.y)) / uGrid;
          cuv.y = cuv.y;
          vec4 I = texture2D(uInk, cuv);
          if(I.a < 0.5) discard;
          ${SHADOW_OUT}
          vec2 pc = vUV * vSize;
          vec3 n0 = normalize(vN);
          if(!gl_FrontFacing) n0 = -n0;
          vec3 V = normalize(cameraPosition - vW);
          vec4 Wc = texture2D(uWash, cuv);
          vec3 wash = Wc.rgb * mix(uTintA, uTintB, vTint);
          if(Wc.a > 0.004){ float k = animK(vW); wash = mix(wash, mix(uAnimA, uAnimB, k), Wc.a); }
          // atlas phase is in atlas units: offset per cell does not matter (lines are local)
          float ink = max(engr(pc, I.r, texture2D(uPh, cuv).r, uFreq), I.b);
          vec3 paper = vec3(0.80, 0.765, 0.69);
          vec3 alb = mix(washMix(paper, wash, pc), uInkCol, ink * 0.94);
          vec3 tAlb = paper * paper * wash * (1.0 - I.b * 0.7) * 1.2;
          vec3 col = paperShade(vW, n0, V, alb, uTrans, tAlb, 0.03);
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
  get u() {
    return this.mat.uniforms;
  }
}

// ---------------------------------------------------------------- box folds (paper buildings)
export interface BoxDef {
  x: number;
  s: number;
  w: number;
  d: number;
  h: number;
  t0: number;
  dur: number;
  /** style: 0 mud brick (flat roof, door, ladder hole), 1 tower (windows grid) */
  style: number;
  seed: number;
}

/**
 * Box-fold buildings on a leaf: each is a paper box whose vertical edges
 * rotate about their base (shearing toward the spine) as it pops up or folds
 * flat, exactly like a box pop-up. Faces get engraved brick courses or a
 * window grid; windows can glow.
 */
export class Boxes {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly lu: LeafU;
  constructor(readonly U: PopupU, defs: BoxDef[]) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    const N = defs.length;
    const aP = new Float32Array(N * 4);
    const aS = new Float32Array(N * 4);
    const aX = new Float32Array(N * 2);
    defs.forEach((d, i) => {
      aP.set([d.x, d.s, d.t0, d.dur], i * 4);
      aS.set([d.w, d.d, d.h, d.style], i * 4);
      aX.set([d.seed, 0], i * 2);
    });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 4));
    g.setAttribute('aX', new THREE.InstancedBufferAttribute(aX, 2));
    g.instanceCount = N;
    this.lu = leafUniforms();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        ...this.lu,
        uOpen: { value: 1 },
        uRest: { value: 0 },
        uMud: { value: new THREE.Color(0.78, 0.6, 0.42) },
        uStone: { value: new THREE.Color(0.8, 0.78, 0.74) },
        uWin: { value: new THREE.Color(1.0, 0.85, 0.6) },
        uWinAmt: { value: 0 },
        uInkCol: { value: new THREE.Color(0.03, 0.026, 0.024) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aP; attribute vec4 aS; attribute vec2 aX;
        uniform float uOpen, uTime, uRest;
        varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vS; varying float vStyle; varying float vSeed; varying float vRise;
        ${LEAF_GLSL}
        void main(){
          vec3 P, T, N; leafFrame(aP.x, aP.y, P, T, N);
          float k = clamp((uTime - aP.z) / max(aP.w, 1e-3), 0.0, 1.0);
          float ov = 1.0 + 2.4 * pow(k - 1.0, 3.0) + 1.4 * pow(k - 1.0, 2.0);
          float phi = 1.5707963 * clamp(ov, 0.0, 1.1) * uOpen;
          vec3 X = vec3(1.0, 0.0, 0.0);
          vec3 lp = position * vec3(aS.x, aS.z, aS.y);
          // shear: vertical edges tilt toward the spine (-T) as the box folds (phi -> 0)
          float y = lp.y;
          vec3 p = P + X * lp.x + T * lp.z + (-T * cos(phi) + N * sin(phi)) * y + N * (0.002 + uRest);
          // normals: rotate the local frame (approximate the shear for side faces)
          vec3 upv = -T * cos(phi) + N * sin(phi);
          vec3 n;
          if(abs(normal.y) > 0.5) n = N * sign(normal.y);
          else if(abs(normal.x) > 0.5) n = X * sign(normal.x);
          else n = normalize(cross(X, upv)) * sign(normal.z);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n); vL = lp; vS = aS.xyz; vStyle = aS.w; vSeed = aX.x; vRise = k;
          if(k <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uMud, uStone, uWin, uInkCol; uniform float uWinAmt;
        varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec3 vS; varying float vStyle; varying float vSeed; varying float vRise;
        ${POPUP_GLSL}
        float ln(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f); return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x); }
        // ink outline: 1 within w of an edge (physical units)
        float edgeInk(vec2 d, float w){ vec2 aa = fwidth(d) * 0.8; vec2 e = 1.0 - smoothstep(vec2(w) - aa, vec2(w) + aa, d); return max(e.x, e.y); }
        void main(){
          ${SHADOW_OUT}
          vec3 n0 = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float hw = vS.x * 0.5, hd = vS.y * 0.5, hh = vS.z;
          float ax = abs(vL.x) / hw, az = abs(vL.z) / hd, ay = vL.y / hh;
          // which face: top, an x side, or a z side (front/back)
          int face = ay > max(ax, az) - 0.0 && ay > 0.995 ? 0 : (ax > az ? 1 : 2);
          vec2 fc; vec2 dist;
          if(face == 0){ fc = vec2(vL.x, vL.z); dist = vec2(hw - abs(vL.x), hd - abs(vL.z)); }
          else if(face == 1){ fc = vec2(vL.z, vL.y); dist = vec2(hd - abs(vL.z), min(vL.y, hh - vL.y)); }
          else { fc = vec2(vL.x, vL.y); dist = vec2(hw - abs(vL.x), min(vL.y, hh - vL.y)); }
          vec3 paper = vec3(0.76, 0.722, 0.645);
          vec3 base = vStyle < 0.5 ? uMud : uStone;
          base *= 0.9 + 0.2 * hash12(vec2(vSeed, 3.1));
          float ink = edgeInk(dist, 0.0028);
          float win = 0.0;
          if(vStyle < 0.5){
            // mud brick: courses with staggered joints; a parapet line on the roof; doorway and a small window on the front
            if(face != 0){
              float row = floor(fc.y * 80.0);
              ink = max(ink, ln(fc.y * 80.0, 0.1) * 0.55);
              ink = max(ink, ln(fc.x * 36.0 + row * 0.5, 0.08) * 0.4);
              // hatching on the shaded side faces
              ink = max(ink, ln((fc.x + fc.y) * 140.0, 0.25 + 0.3 * float(face == 1)) * 0.5 * float(face == 1));
            } else {
              ink = max(ink, edgeInk(dist - 0.008, 0.0016) * 0.8);
              // the roof hatch (they entered through the roof)
              vec2 q = abs(fc - vec2(hw * 0.3 * (hash12(vec2(vSeed, 1.0)) - 0.5), 0.0));
              ink = max(ink, step(q.x, 0.012) * step(q.y, 0.012));
            }
            if(face == 2 && vL.z > 0.0){
              float door = step(abs(fc.x - hw * 0.35 * (hash12(vec2(vSeed, 2.0)) - 0.5)), 0.012) * step(fc.y, hh * 0.55);
              float wn = step(abs(fc.x + hw * 0.45), 0.008) * step(abs(fc.y - hh * 0.65), 0.008);
              ink = max(ink, max(door, wn) * 0.95);
            }
          } else {
            // tower: window grid that lights
            float cols = max(2.0, floor(vS.x * 60.0));
            float span = face == 1 ? vS.y : vS.x;
            float gx = fract((fc.x / span + 0.5) * cols);
            float gy = fract(fc.y * 70.0);
            float w = step(0.25, gx) * step(gx, 0.75) * step(0.3, gy) * step(gy, 0.8) * step(0.03, fc.y) * float(face != 0);
            float on = step(0.45, hash12(floor(vec2((fc.x / span + 0.5) * cols, fc.y * 70.0)) + vSeed * 13.0));
            ink = max(ink, w * 0.85);
            win = w * on;
          }
          vec3 alb = mix(paper * base, uInkCol, clamp(ink, 0.0, 1.0) * 0.9);
          float h = paperH(fc * 3.0);
          vec3 n = bumpN(vW, n0, h);
          vec3 col = paperShade(vW, n, V, alb, 0.1, alb, 0.03);
          col += uWin * win * uWinAmt;
          gl_FragColor = vec4(fogMix(col, vW), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
  get u() {
    return this.mat.uniforms;
  }
}

// ---------------------------------------------------------------- ghost (show-through outline)
/**
 * The outline of a cut-out (from its silhouette alpha) drawn as faint light:
 * a pencil trace of something that is not there any more (or yet). Additive.
 */
export class Ghost {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(ink: THREE.Texture, readonly w: number, readonly h: number) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0.5, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uInk: { value: ink },
        uO: { value: new THREE.Vector3() },
        uX: { value: new THREE.Vector3(w, 0, 0) },
        uUp: { value: new THREE.Vector3(0, h, 0) },
        uCol: { value: new THREE.Color(0.93, 0.89, 0.82) },
        uAmt: { value: 0 },
        uReveal: { value: 1 },
        uSize: { value: new THREE.Vector2(w, h) },
      },
      vertexShader: /* glsl */ `
        uniform vec3 uO, uX, uUp; varying vec2 vUV;
        void main(){ vUV = position.xy; vec3 p = uO + uX * position.x + uUp * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uInk; uniform vec3 uCol; uniform float uAmt, uReveal; uniform vec2 uSize; varying vec2 vUV;
        void main(){
          float a = texture2D(uInk, vec2(vUV.x, 1.0 - vUV.y)).a;
          float e = 1.0 - smoothstep(0.0, 1.4, abs(a - 0.5) / max(fwidth(a), 1e-4));
          // dashed, like a pencil trace
          float dash = step(0.42, fract((vUV.x * uSize.x + vUV.y * uSize.y) * 34.0));
          float fill = a * 0.018;
          float show = step(vUV.x, uReveal);
          gl_FragColor = vec4(uCol * (e * dash * 0.9 + fill) * uAmt * show, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  get u() {
    return this.mat.uniforms;
  }
  /** stand it on a page: hinge centre at page coords (xc, s), phi as in Card.onPage */
  onPage(pose: LeafPose, xc: number, s: number, phi: number) {
    const f = pose.frame(xc, s);
    const X = new THREE.Vector3(1, 0, 0);
    const toSpine = f.T.clone().negate();
    const up = toSpine.multiplyScalar(Math.cos(phi)).addScaledVector(f.N, Math.sin(phi));
    this.u.uO.value.copy(f.P).addScaledVector(X, -this.w / 2).addScaledVector(f.N, 0.003);
    this.u.uX.value.copy(X).multiplyScalar(this.w);
    this.u.uUp.value.copy(up).multiplyScalar(this.h);
  }
}
