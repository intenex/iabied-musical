import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * CUT PAPER for verse 2 ("The caper"): Saul Bass in 3D. Every set is built
 * from flat coloured card (signal red, cream, mustard, teal, black) cut into
 * silhouettes and stood up in layers, lit like a stage:
 *
 *  - Rig: one KEY spotlight (soft cone, optional venetian-blind gobo, soft
 *    PCSS shadow so every layer throws a shadow on the next), a second SPOT
 *    (coloured, no shadow: the red alarm), two point GLOWs (the pawns' blue
 *    light, a practical lamp), a BACK light (moon), rim, fill, fog.
 *  - Cut: a card plane whose art (colour + alpha cut) is painted once with
 *    Canvas2D; an optional emissive map (lit windows, neon), a hairline of
 *    white card core along every cut edge, fibres and tooth as a bump.
 *  - PBox: a box-folded card prism (crates, server towers, buildings), one
 *    painted texture per face, a light crease along each fold.
 *  - NoteField: hundreds of pinned paper notes on one board (instanced).
 *
 * All of it is a pure function of the uniforms set per sub-frame.
 */

// ---------------------------------------------------------------- palette
export const PAL = {
  black: '#121110',
  ink: '#1b1916',
  red: '#C8321F',
  redHot: '#E8452C',
  cream: '#EDE2C6',
  creamDim: '#D9CCAA',
  mustard: '#D49A1E',
  mustardDeep: '#A8740F',
  teal: '#1E6A66',
  tealDeep: '#0F3B3A',
  night: '#0A1F21',
  cork: '#B98A55',
  wood: '#6B4426',
  crate: '#C99A5B',
};

// ---------------------------------------------------------------- fonts (canvas art)
export const FAM = {
  display: 'GHV2Display',
  display7: 'GHV2Display7',
  sans: 'GHV2Sans',
  serif: 'GHV2Serif',
  serifI: 'GHV2SerifI',
  mono: 'GHV2Mono',
};
let fontsP: Promise<void> | null = null;
export function ensureFonts() {
  if (!fontsP) {
    const list: [string, string][] = [
      [FAM.display, '/fonts/static/BigShoulders-900.ttf'],
      [FAM.display7, '/fonts/static/BigShoulders-700.ttf'],
      [FAM.sans, '/fonts/static/InterTight-800.ttf'],
      [FAM.serif, '/fonts/static/Fraunces-700.ttf'],
      [FAM.serifI, '/fonts/static/Fraunces-300i.ttf'],
      [FAM.mono, '/fonts/static/MartianMono-500.ttf'],
    ];
    fontsP = Promise.all(
      list.map(async ([fam, url]) => {
        const f = new FontFace(fam, `url(${url})`);
        await f.load();
        document.fonts.add(f);
      }),
    ).then(() => undefined);
  }
  return fontsP;
}

/** paint a texture once (colour + alpha); px is the canvas size */
export function art(pw: number, ph: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = pw;
  cv.height = ph;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, pw, ph);
  draw(c, pw, ph);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** a scissor-cut polygon: straight runs with a little hand wobble */
export function cutPath(c: CanvasRenderingContext2D, pts: [number, number][], wob = 0, seed = 1) {
  let s = seed * 9.73;
  const rnd = () => {
    s = (s * 16807.0 + 0.5) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
  c.beginPath();
  pts.forEach(([x, y], i) => {
    const jx = x + rnd() * wob;
    const jy = y + rnd() * wob;
    if (i === 0) c.moveTo(jx, jy);
    else c.lineTo(jx, jy);
  });
  c.closePath();
}

/** fit a line of text into a width (returns the font size used) */
export function fitText(c: CanvasRenderingContext2D, s: string, fam: string, weight: number | string, maxW: number, maxSize: number, track = 0) {
  let size = maxSize;
  for (let i = 0; i < 40; i++) {
    c.font = `${weight} ${size}px "${fam}"`;
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${track * size}px`;
    if (c.measureText(s).width <= maxW) break;
    size *= 0.95;
  }
  return size;
}

export function setFont(c: CanvasRenderingContext2D, fam: string, weight: number | string, size: number, track = 0) {
  c.font = `${weight} ${size}px "${fam}"`;
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${track * size}px`;
}

// ---------------------------------------------------------------- the light rig
export function rigUniforms() {
  return {
    uKeyPos: { value: new THREE.Vector3(-4, 6, 6) },
    uKeyDir: { value: new THREE.Vector3(0.4, -0.6, -0.6).normalize() },
    uKeyCol: { value: new THREE.Vector3(1.0, 0.86, 0.66).multiplyScalar(3.0) },
    /** cos(inner), cos(outer) half-angles */
    uKeyCone: { value: new THREE.Vector2(Math.cos(0.3), Math.cos(0.55)) },
    uKeyRange: { value: 14 },
    /** venetian-blind gobo in the key: amount, slats per unit of light-space, softness */
    uGobo: { value: 0 },
    uGoboFreq: { value: 14 },
    uGoboTilt: { value: 0 },
    uSpotPos: { value: new THREE.Vector3(0, 6, 0) },
    uSpotDir: { value: new THREE.Vector3(0, -1, 0) },
    uSpotCol: { value: new THREE.Vector3(0, 0, 0) },
    uSpotCone: { value: new THREE.Vector2(Math.cos(0.4), Math.cos(0.7)) },
    uSpotRange: { value: 12 },
    uGlowPos: { value: new THREE.Vector3() },
    uGlowCol: { value: new THREE.Vector3() },
    uGlowRange: { value: 2 },
    uGlow2Pos: { value: new THREE.Vector3() },
    uGlow2Col: { value: new THREE.Vector3() },
    uGlow2Range: { value: 2 },
    /** a practical lamp's cone (no shadow): the clock's banker's lamp on the desk (black = off) */
    uLampPos: { value: new THREE.Vector3(0, 2, 0) },
    uLampDir: { value: new THREE.Vector3(0, -1, 0) },
    uLampCol: { value: new THREE.Vector3(0, 0, 0) },
    uLampCone: { value: new THREE.Vector2(Math.cos(0.5), Math.cos(1.0)) },
    uLampRange: { value: 2 },
    /** the lamp lights nothing below this height (the desk top: an unshadowed cone would light the floor through it) */
    uLampFloor: { value: -1e4 },
    uBackDir: { value: new THREE.Vector3(0.3, 0.5, -1).normalize() },
    uBackCol: { value: new THREE.Vector3(0.1, 0.22, 0.3) },
    uRimCol: { value: new THREE.Vector3(0.05, 0.12, 0.2) },
    uAmb: { value: new THREE.Vector3(0.01, 0.014, 0.016) },
    uFill: { value: new THREE.Vector3(0.03, 0.03, 0.035) },
    uFogCol: { value: new THREE.Vector3(0.004, 0.008, 0.01) },
    uFogD: { value: 0.01 },
    uTime: { value: 0 },
    uPass: { value: 0 },
    uShadow: { value: null as THREE.Texture | null },
    uShadowVP: { value: new THREE.Matrix4() },
    uShadowFar: { value: 40 },
    uShadowTan: { value: Math.tan(THREE.MathUtils.degToRad(25)) },
    uShadowOn: { value: 0 },
    uLightSize: { value: 0.5 },
    /** overall exposure of the paper (per shot) */
    uGain: { value: 1 },
  };
}
export type RigU = ReturnType<typeof rigUniforms>;

export const RIG_GLSL = /* glsl */ `
uniform vec3 uKeyPos, uKeyDir, uKeyCol, uSpotPos, uSpotDir, uSpotCol, uGlowPos, uGlowCol, uGlow2Pos, uGlow2Col;
uniform vec3 uLampPos, uLampDir, uLampCol;
uniform vec3 uBackDir, uBackCol, uRimCol, uAmb, uFill, uFogCol;
uniform vec2 uKeyCone, uSpotCone, uLampCone;
uniform float uKeyRange, uSpotRange, uGlowRange, uGlow2Range, uLampRange, uLampFloor, uGobo, uGoboFreq, uGoboTilt;
uniform float uFogD, uTime, uPass, uShadowOn, uShadowFar, uShadowTan, uLightSize, uGain;
uniform sampler2D uShadow;
uniform mat4 uShadowVP;
${NOISE}

const vec2 PD[16] = vec2[16](
  vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.09418410, -0.92938870), vec2(0.34495938, 0.29387760),
  vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
  vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
  vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));

float shadowAt(vec3 p, vec3 n, vec3 L){
  if(uShadowOn < 0.5) return 1.0;
  vec3 q = p + n * 0.006 + L * 0.01;
  vec4 sc = uShadowVP * vec4(q, 1.0);
  if(sc.w <= 0.0) return 1.0;
  vec2 uv = sc.xy / sc.w * 0.5 + 0.5;
  if(uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  float dr = length(q - uKeyPos);
  float drn = dr / uShadowFar;
  float bias = 0.0004;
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
  float r = clamp(pen / fw, 0.8 / 2048.0, 0.03);
  float lit = 0.0;
  for(int i = 0; i < 16; i++){
    float d = texture2D(uShadow, uv + R * PD[i] * r).r;
    lit += d < drn - bias ? 0.0 : 1.0;
  }
  return lit / 16.0;
}

float goboAt(vec3 p){
  if(uGobo < 0.001) return 1.0;
  vec4 sc = uShadowVP * vec4(p, 1.0);
  vec2 uv = sc.xy / max(sc.w, 1e-3);
  float y = uv.y + uv.x * uGoboTilt;
  float s = abs(fract(y * uGoboFreq) - 0.5);
  float aa = fwidth(y * uGoboFreq) * 1.5 + 0.04;
  float slat = smoothstep(0.17 - aa, 0.17 + aa, s);
  return mix(1.0, 0.06 + 0.94 * slat, uGobo);
}

vec3 keyAt(vec3 p, out vec3 L){
  vec3 d = uKeyPos - p; float r = length(d); L = d / max(r, 1e-4);
  float c = dot(-L, uKeyDir);
  float cone = smoothstep(uKeyCone.y, uKeyCone.x, c);
  float att = 1.0 / (1.0 + (r*r) / (uKeyRange*uKeyRange));
  return uKeyCol * cone * att * goboAt(p);
}
vec3 spotAt(vec3 p, vec3 n){
  vec3 d = uSpotPos - p; float r = length(d); vec3 L = d / max(r, 1e-4);
  float cone = smoothstep(uSpotCone.y, uSpotCone.x, dot(-L, uSpotDir));
  float att = 1.0 / (1.0 + (r*r) / (uSpotRange*uSpotRange));
  return uSpotCol * cone * att * max(dot(n, L), 0.0);
}
vec3 lampAt(vec3 p, vec3 n){
  if(max(uLampCol.r, max(uLampCol.g, uLampCol.b)) < 1e-4) return vec3(0.0);
  vec3 d = uLampPos - p; float r = length(d); vec3 L = d / max(r, 1e-4);
  float cone = smoothstep(uLampCone.y, uLampCone.x, dot(-L, uLampDir));
  float att = 1.0 / (1.0 + (r*r) / (uLampRange*uLampRange));
  return uLampCol * cone * att * max(dot(n, L), 0.0) * smoothstep(uLampFloor - 0.03, uLampFloor, p.y);
}
vec3 pointAt(vec3 p, vec3 n, vec3 pos, vec3 col, float range){
  vec3 d = pos - p; float r = length(d);
  float w = clamp(dot(n, d / max(r, 1e-4)) * 0.8 + 0.2, 0.0, 1.0);
  return col * w / (1.0 + (r*r) / (range*range));
}
vec3 fogMix(vec3 col, vec3 p){
  float d = length(cameraPosition - p);
  return mix(col, uFogCol, 1.0 - exp(-d * uFogD));
}
float paperH(vec2 pc){
  float fib = vnoise(vec3(pc.x * 70.0, pc.y * 19.0, 1.3)) * 0.6 + vnoise(vec3(pc.x * 25.0 + pc.y * 55.0, pc.y * 120.0, 4.1)) * 0.4;
  float tooth = vnoise(vec3(pc * 300.0, 7.7));
  return fib * 0.0011 + tooth * 0.00045;
}
vec3 bumpN(vec3 surfPos, vec3 surfNorm, float h){
  vec2 dH = vec2(dFdx(h), dFdy(h));
  vec3 sx = dFdx(surfPos); vec3 sy = dFdy(surfPos);
  vec3 R1 = cross(sy, surfNorm); vec3 R2 = cross(surfNorm, sx);
  float det = dot(sx, R1);
  vec3 g = sign(det) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(det) * surfNorm - g);
}
// light on card: key (cone, gobo, soft shadow), light through the sheet when backlit, alarm spot, glows, back, rim, fill
vec3 shade(vec3 P, vec3 n, vec3 V, vec3 alb, float trans, float gloss){
  vec3 L; vec3 E = keyAt(P, L);
  float ndl = dot(n, L);
  float sh = 1.0;
  if(max(E.r, max(E.g, E.b)) > 1e-4) sh = shadowAt(P, ndl >= 0.0 ? n : -n, L);
  vec3 col = alb * E * max(ndl, 0.0) * sh;
  col += alb * alb * E * max(-ndl, 0.0) * sh * trans * 1.6;
  col += alb * spotAt(P, n);
  col += alb * lampAt(P, n);
  col += alb * pointAt(P, n, uGlowPos, uGlowCol, uGlowRange);
  col += alb * pointAt(P, n, uGlow2Pos, uGlow2Col, uGlow2Range);
  col += alb * uBackCol * max(dot(n, uBackDir), 0.0) * 0.5;
  vec3 H = normalize(L + V);
  col += E * sh * pow(max(dot(n, H), 0.0), 18.0) * gloss * step(0.0, ndl);
  float fres = pow(1.0 - clamp(abs(dot(n, V)), 0.0, 1.0), 4.0);
  col += uRimCol * fres * 0.5;
  col += alb * (uAmb + uFill);
  return col * uGain;
}
`;

export const SHADOW_OUT = /* glsl */ `
  if(uPass > 0.5){ gl_FragColor = vec4(length(vW - uKeyPos) / uShadowFar, 0.0, 0.0, 1.0); return; }
`;

/** soft shadow map from the key light (call render() from update(), after posing every caster) */
export class KeyShadow {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam: THREE.PerspectiveCamera;
  private dummy: THREE.DataTexture;
  constructor(readonly U: RigU, size = 2048) {
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.FloatType,
      format: THREE.RedFormat,
      depthBuffer: true,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    });
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.3, U.uShadowFar.value);
    this.cam.layers.set(1);
    this.dummy = new THREE.DataTexture(new Float32Array([1]), 1, 1, THREE.RedFormat, THREE.FloatType);
    this.dummy.needsUpdate = true;
  }
  /** aim the key at target (also sets the gobo's projection); render the depth map when `cast` */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, target: THREE.Vector3, fovDeg: number, cast = true) {
    const U = this.U;
    const cam = this.cam;
    cam.fov = fovDeg;
    cam.far = U.uShadowFar.value;
    cam.position.copy(U.uKeyPos.value);
    cam.up.set(0, 1, 0);
    if (Math.abs(target.clone().sub(cam.position).normalize().y) > 0.98) cam.up.set(0, 0, -1);
    cam.lookAt(target);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    U.uShadowTan.value = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
    U.uShadowVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uKeyDir.value.copy(target).sub(U.uKeyPos.value).normalize();
    if (!cast) {
      U.uShadowOn.value = 0;
      return;
    }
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
    renderer.render(scene, cam);
    scene.background = bg;
    renderer.setRenderTarget(prev);
    renderer.setClearColor(cc, ca);
    U.uPass.value = 0;
    U.uShadow.value = this.rt.texture;
    U.uShadowOn.value = 1;
  }
}

// ---------------------------------------------------------------- shared textures
let BLACK: THREE.DataTexture | null = null;
export function blackTex() {
  if (!BLACK) {
    BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
    BLACK.needsUpdate = true;
  }
  return BLACK;
}
let WHITE: THREE.DataTexture | null = null;
export function whiteTex() {
  if (!WHITE) {
    WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    WHITE.colorSpace = THREE.SRGBColorSpace;
    WHITE.needsUpdate = true;
  }
  return WHITE;
}

// ---------------------------------------------------------------- cut card
export interface CutOpts {
  w: number;
  h: number;
  map: THREE.Texture;
  /** emissive map (rgb), scaled by uEmitGain */
  emit?: THREE.Texture;
  /** where the mesh origin sits on the card: 'center' | 'bottom' | 'top' | 'left' | 'bl' */
  anchor?: 'center' | 'bottom' | 'top' | 'left' | 'bl' | 'tl';
  /** light passing through thin card when backlit (0..0.6) */
  trans?: number;
  gloss?: number;
  /** cast shadows (default true) */
  cast?: boolean;
  /** plain card back instead of the print (default false) */
  plainBack?: boolean;
  seg?: [number, number];
}

const CUT_VERT = /* glsl */ `
  uniform float uCurl, uCurlY, uWave, uWaveT;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){
    vUv = uv;
    vec3 p = position; vec3 n = normal;
    // curl: the card bends about a horizontal axis (a peeling note, a falling board)
    if(abs(uCurl) > 1e-4){
      float y = p.y - uCurlY;
      if(y > 0.0){ float a = y * uCurl; p.z += (1.0 - cos(a)) / uCurl; p.y = uCurlY + sin(a) / uCurl; n = vec3(0.0, -sin(a), cos(a)); }
    }
    // flutter
    p.z += uWave * sin(p.x * 7.0 + uWaveT * 9.0) * sin(p.y * 5.0 + uWaveT * 6.0);
    vec4 w = vec4(p, 1.0);
    #ifdef USE_INSTANCING
    w = instanceMatrix * w;
    n = mat3(instanceMatrix) * n;
    #endif
    w = modelMatrix * w;
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const CUT_FRAG = /* glsl */ `
  uniform sampler2D uMap, uEmitMap; uniform vec2 uSize;
  uniform float uTrans, uGloss, uEdge, uEmitGain, uWipe, uWipeY, uPlainBack, uDim, uAlphaCut;
  uniform vec3 uTint, uEmitCol, uFlat;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  ${RIG_GLSL}
  void main(){
    vec4 A = texture2D(uMap, vUv);
    if(A.a < uAlphaCut || vUv.x > uWipe || vUv.y < uWipeY) discard;
    ${SHADOW_OUT}
    vec2 pc = vUv * uSize;
    vec3 n0 = normalize(vN);
    bool front = gl_FrontFacing;
    if(!front) n0 = -n0;
    vec3 V = normalize(cameraPosition - vW);
    vec3 alb = A.rgb * uTint * (0.93 + 0.12 * fbm3(vec3(pc * 2.1, 5.0)));
    if(!front && uPlainBack > 0.5) alb = vec3(0.62, 0.6, 0.56) * uTint;
    float h = paperH(pc);
    vec3 n = bumpN(vW, n0, h);
    vec3 col = shade(vW, n, V, alb, uTrans, uGloss);
    // the cut edge: the card's pale core catches the light as a hairline
    float edge = 1.0 - smoothstep(0.0, 1.5, (A.a - uAlphaCut) / max(fwidth(A.a), 1e-4));
    vec3 L; vec3 E = keyAt(vW, L);
    col += vec3(0.9, 0.86, 0.78) * edge * uEdge * (E * 0.35 + uRimCol * 0.8 + uAmb * 6.0 + uFill * 2.0) * uGain;
    vec3 em = texture2D(uEmitMap, vUv).rgb;
    col += em * uEmitCol * uEmitGain;
    col = mix(col, uFlat, uDim);
    gl_FragColor = vec4(fogMix(col, vW), 1.0);
  }`;

function anchorOffset(a: CutOpts['anchor'], w: number, h: number): [number, number] {
  switch (a) {
    case 'bottom':
      return [0, h / 2];
    case 'top':
      return [0, -h / 2];
    case 'left':
      return [w / 2, 0];
    case 'bl':
      return [w / 2, h / 2];
    case 'tl':
      return [w / 2, -h / 2];
    default:
      return [0, 0];
  }
}

export function cutMaterial(U: RigU, o: { w: number; h: number; map: THREE.Texture; emit?: THREE.Texture; trans?: number; gloss?: number; plainBack?: boolean }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      ...U,
      uMap: { value: o.map },
      uEmitMap: { value: o.emit ?? blackTex() },
      uSize: { value: new THREE.Vector2(o.w, o.h) },
      uTrans: { value: o.trans ?? 0.12 },
      uGloss: { value: o.gloss ?? 0.04 },
      uEdge: { value: 1 },
      uEmitGain: { value: o.emit ? 1 : 0 },
      uEmitCol: { value: new THREE.Color(1, 1, 1) },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uWipe: { value: 2 },
      uWipeY: { value: -1 },
      uPlainBack: { value: o.plainBack ? 1 : 0 },
      uCurl: { value: 0 },
      uCurlY: { value: 0 },
      uWave: { value: 0 },
      uWaveT: { value: 0 },
      uDim: { value: 0 },
      uFlat: { value: new THREE.Color(0, 0, 0) },
      uAlphaCut: { value: 0.5 },
    },
    vertexShader: CUT_VERT,
    fragmentShader: CUT_FRAG,
  });
}

export class Cut {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly U: RigU, readonly o: CutOpts) {
    const [sx, sy] = o.seg ?? [1, 1];
    const g = new THREE.PlaneGeometry(o.w, o.h, sx, sy);
    const [ax, ay] = anchorOffset(o.anchor, o.w, o.h);
    g.translate(ax, ay, 0);
    this.mat = cutMaterial(U, o);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    if (o.cast !== false) this.mesh.layers.enable(1);
  }
  get u() {
    return this.mat.uniforms;
  }
  at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(rx, ry, rz);
    return this;
  }
}

// ---------------------------------------------------------------- box-folded card
const BOX_FRAG = /* glsl */ `
  uniform sampler2D uMap, uEmitMap; uniform vec2 uSize;
  uniform float uGloss, uEmitGain, uCrease, uDim, uXray;
  uniform vec3 uTint, uEmitCol, uFlat;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  ${RIG_GLSL}
  void main(){
    if(uXray > 0.0 && uPass < 0.5){
      // see-through face: only the frame and slats remain
      vec4 A0 = texture2D(uMap, vUv);
      if(A0.a < 0.5 + uXray * 0.6) discard;
    }
    ${SHADOW_OUT}
    vec4 A = texture2D(uMap, vUv);
    vec2 pc = vUv * uSize;
    vec3 n0 = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 alb = A.rgb * uTint * (0.93 + 0.12 * fbm3(vec3(pc * 2.1, 3.0)));
    float h = paperH(pc);
    vec3 n = bumpN(vW, n0, h);
    vec3 col = shade(vW, n, V, alb, 0.0, uGloss);
    // the fold: a pale crease along every edge
    vec2 e = min(vUv, 1.0 - vUv) * uSize;
    float d = min(e.x, e.y);
    float cr = 1.0 - smoothstep(0.0, 0.012 + fwidth(d) * 1.5, d);
    vec3 L; vec3 E = keyAt(vW, L);
    col += vec3(0.9, 0.86, 0.78) * cr * uCrease * (E * 0.25 + uRimCol + uAmb * 5.0 + uFill * 2.0) * uGain;
    col += texture2D(uEmitMap, vUv).rgb * uEmitCol * uEmitGain;
    col = mix(col, uFlat, uDim);
    gl_FragColor = vec4(fogMix(col, vW), 1.0);
  }`;

export interface BoxOpts {
  w: number;
  h: number;
  d: number;
  /** one texture per face (+x, -x, +y, -y, +z, -z); a single texture is used for all */
  maps: THREE.Texture | THREE.Texture[];
  emits?: (THREE.Texture | null)[];
  cast?: boolean;
  /** origin at the bottom face's centre (default) or the centre */
  anchor?: 'bottom' | 'center';
}

export class PBox {
  readonly mesh: THREE.Mesh;
  readonly mats: THREE.ShaderMaterial[];
  /** shared per-box uniforms */
  readonly tint = { value: new THREE.Color(1, 1, 1) };
  readonly emitGain = { value: 1 };
  readonly emitCol = { value: new THREE.Color(1, 1, 1) };
  readonly dim = { value: 0 };
  readonly flat = { value: new THREE.Color(0, 0, 0) };
  constructor(readonly U: RigU, readonly o: BoxOpts) {
    const g = new THREE.BoxGeometry(o.w, o.h, o.d);
    if (o.anchor !== 'center') g.translate(0, o.h / 2, 0);
    const maps = Array.isArray(o.maps) ? o.maps : Array(6).fill(o.maps);
    const sizes: [number, number][] = [
      [o.d, o.h],
      [o.d, o.h],
      [o.w, o.d],
      [o.w, o.d],
      [o.w, o.h],
      [o.w, o.h],
    ];
    this.mats = maps.map(
      (m, i) =>
        new THREE.ShaderMaterial({
          uniforms: {
            ...U,
            uMap: { value: m },
            uEmitMap: { value: o.emits?.[i] ?? blackTex() },
            uSize: { value: new THREE.Vector2(...sizes[i]) },
            uGloss: { value: 0.04 },
            uEmitGain: this.emitGain,
            uEmitCol: this.emitCol,
            uCrease: { value: 1 },
            uTint: this.tint,
            uDim: this.dim,
            uFlat: this.flat,
            uXray: { value: 0 },
          },
          vertexShader: CUT_VERT.replace('uniform float uCurl, uCurlY, uWave, uWaveT;', 'const float uCurl = 0.0, uCurlY = 0.0, uWave = 0.0, uWaveT = 0.0;'),
          fragmentShader: BOX_FRAG,
        }),
    );
    this.mesh = new THREE.Mesh(g, this.mats);
    this.mesh.frustumCulled = false;
    if (o.cast !== false) this.mesh.layers.enable(1);
  }
  at(x: number, y: number, z: number, ry = 0) {
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(0, ry, 0);
    return this;
  }
}

// ---------------------------------------------------------------- many pinned notes (instanced)
const NOTE_VERT = /* glsl */ `
  attribute vec4 aCell; attribute vec4 aState; // atlas rect; (appear t, gone t, seed, tint)
  uniform float uT, uFlutter;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vTint; varying float vOn;
  void main(){
    float on = smoothstep(aState.x, aState.x + 0.12, uT) * (1.0 - smoothstep(aState.y, aState.y + 0.05, uT));
    vOn = on;
    vTint = aState.w;
    vUv = aCell.xy + uv * aCell.zw;
    vec3 p = position;
    // slap on: the note arrives a little big and swings on its pin
    float age = uT - aState.x;
    float pop = 1.0 + 0.35 * exp(-max(age, 0.0) * 14.0) * step(0.0, age);
    p.xy *= pop * on;
    float sw = 0.25 * exp(-max(age, 0.0) * 5.0) * sin(max(age, 0.0) * 18.0 + aState.z * 6.0) + uFlutter * sin(uT * 7.0 + aState.z * 20.0) * 0.08;
    float c = cos(sw), s = sin(sw);
    // swing about the pin at the top centre
    vec2 q = p.xy - vec2(0.0, 0.5);
    p.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y) + vec2(0.0, 0.5);
    p.z += (p.y - 0.5) * -0.04 * (aState.z - 0.5);
    vec4 w = instanceMatrix * vec4(p, 1.0);
    w = modelMatrix * w;
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const NOTE_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uDim, uFocus; uniform vec3 uFlat, uTintA, uTintB, uTintC;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vTint; varying float vOn;
  ${RIG_GLSL}
  void main(){
    if(vOn < 0.01) discard;
    vec4 A = texture2D(uMap, vUv);
    if(A.a < 0.5) discard;
    ${SHADOW_OUT}
    vec3 paper = vTint < 0.33 ? uTintA : (vTint < 0.66 ? uTintB : uTintC);
    vec3 alb = mix(paper, A.rgb, 1.0 - step(0.99, A.r * A.g * A.b)) ;
    alb = paper * A.rgb;
    vec3 n0 = normalize(vN); if(!gl_FrontFacing) n0 = -n0;
    vec3 V = normalize(cameraPosition - vW);
    vec2 pc = vUv * 8.0;
    vec3 n = bumpN(vW, n0, paperH(pc));
    vec3 col = shade(vW, n, V, alb, 0.2, 0.03);
    col = mix(col, uFlat, uDim);
    gl_FragColor = vec4(fogMix(col, vW), 1.0);
  }`;

/** a field of notes pinned on a board: set each note's transform/appear time once, animate with uT */
export class NoteField {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  readonly cell: THREE.InstancedBufferAttribute;
  readonly state: THREE.InstancedBufferAttribute;
  constructor(U: RigU, atlas: THREE.Texture, readonly max: number) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0, 0, 0);
    this.cell = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('aCell', this.cell);
    g.setAttribute('aState', this.state);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        uMap: { value: atlas },
        uT: { value: 0 },
        uFlutter: { value: 0 },
        uDim: { value: 0 },
        uFocus: { value: 0 },
        uFlat: { value: new THREE.Color(0, 0, 0) },
        uTintA: { value: new THREE.Color('#EFE6C8') },
        uTintB: { value: new THREE.Color('#E2BC5E') },
        uTintC: { value: new THREE.Color('#D8D2C2') },
      },
      vertexShader: NOTE_VERT,
      fragmentShader: NOTE_FRAG,
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(1);
  }
}

// ---------------------------------------------------------------- pawn shadows
/**
 * A depth-only twin of the pawn swarm (heroes/gh-pawns.ts) that lives on the
 * shadow layer only, so the pawns throw their silhouettes on the paper (the
 * burglars' shadows on the wall). It shares the swarm's geometry and its
 * instance matrices, so it follows every pose with no extra work.
 */
export function pawnShadowTwin(U: RigU, mesh: THREE.InstancedMesh) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uKeyPos: U.uKeyPos, uShadowFar: U.uShadowFar },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform vec3 uKeyPos; uniform float uShadowFar; varying vec3 vW; void main(){ gl_FragColor = vec4(length(vW - uKeyPos) / uShadowFar, 0.0, 0.0, 1.0); }`,
  });
  const twin = new THREE.InstancedMesh(mesh.geometry, mat, mesh.count);
  twin.instanceMatrix = mesh.instanceMatrix;
  twin.frustumCulled = false;
  twin.layers.set(1);
  return twin;
}
