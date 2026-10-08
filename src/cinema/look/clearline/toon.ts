import * as THREE from 'three';
import { COLOR_GLSL, srgb } from './color.ts';
import { FACE_GLSL, faceUniforms, type FaceUniforms } from './face.ts';

/**
 * CLEAR LINE toon materials.
 *
 * Every surface is shaded in display sRGB from a designed PAIR of colours:
 * `base` (the colour in the warm key light) and `shade` (its night-ambient
 * shadow tone, cooler and darker). Lights only decide which of the pair shows
 * where, with crisp anti-aliased band edges:
 *
 *   key     the pendant (a spot cone with a hard edge, an inner brighter pool,
 *           hard cast shadows from a shadow map, N·L terminator)
 *   laptop  the screen's Cherenkov blue: a soft cool wash over whatever faces
 *           the screen within range (a banded second light broke faces and
 *           hands into blotches; the hard bands stay with the key)
 *   rim     cool window light on edges turned toward the window (a toon rim)
 *   spec    a crisp highlight shape (glaze, hair sheen, metal)
 *   band    an optional warm band at the terminator (off on the cast: it
 *           striped necks)
 *   shadows the pendant's cast shadows, crisp; skipped past the terminator
 *           (wrap zone) and off on faces and clothes (spiky hair/arm shadows)
 *
 * Every material writes two targets (MRT): the colour (rgb, alpha = glow) and
 * a G-buffer (view normal octahedral xy, view depth, ink id) that the ink pass
 * turns into designed outlines (renderer.ts).
 */

export interface Lights {
  uKeyPos: { value: THREE.Vector3 };
  uKeyAxis: { value: THREE.Vector3 };
  uKeyCos: { value: number };
  uKeyPoolCos: { value: number };
  uKeyPoolOuter: { value: number };
  /** the key reaches this far at full strength, then (dimmer) to range2, then stops: the lamp's pool */
  uKeyRange: { value: number };
  uKeyRange2: { value: number };
  uKeyTint: { value: THREE.Color };
  uLapPos: { value: THREE.Vector3 };
  uLapN: { value: THREE.Vector3 };
  uLapTint: { value: THREE.Color };
  uLapRange: { value: number };
  uLapAmt: { value: number };
  /** how squarely a surface must face the screen to catch its light (N·L) */
  uLapTh: { value: number };
  uRimDir: { value: THREE.Vector3 };
  uRimTint: { value: THREE.Color };
  uAmb: { value: THREE.Color };
  uShadowMap: { value: THREE.Texture | null };
  uShadowMat: { value: THREE.Matrix4 };
  uShadowBias: { value: number };
  uShadowTexel: { value: number };
}

export function makeLights(): Lights {
  return {
    uKeyPos: { value: new THREE.Vector3(0, 1.8, 0) },
    uKeyAxis: { value: new THREE.Vector3(0, -1, 0) },
    uKeyCos: { value: Math.cos(THREE.MathUtils.degToRad(62)) },
    uKeyPoolCos: { value: Math.cos(THREE.MathUtils.degToRad(34)) },
    uKeyPoolOuter: { value: 0.9 },
    uKeyRange: { value: 1.3 },
    uKeyRange2: { value: 1.62 },
    uKeyTint: { value: new THREE.Color(1, 0.97, 0.9) },
    uLapPos: { value: new THREE.Vector3() },
    uLapN: { value: new THREE.Vector3(1, 0, 0) },
    uLapTint: { value: srgb('#78A6FF') },
    uLapRange: { value: 0.8 },
    uLapAmt: { value: 1 },
    uLapTh: { value: 0.35 },
    uRimDir: { value: new THREE.Vector3(0, 0.35, -1).normalize() },
    uRimTint: { value: srgb('#A9B8FF') },
    uAmb: { value: new THREE.Color(1, 1, 1) },
    uShadowMap: { value: null },
    uShadowMat: { value: new THREE.Matrix4() },
    uShadowBias: { value: 0.0006 },
    uShadowTexel: { value: 1 / 2048 },
  };
}

export interface ToonOpts {
  /** colour in the key light (display sRGB hex) */
  base: string;
  /** colour in shadow (display sRGB hex); default derived from base */
  shade?: string;
  /** ink id (renderer.inkId) */
  id: number;
  /** toon rim strength 0..1 (default 0.85) and threshold (default 0.42) */
  rim?: number;
  rimTh?: number;
  /** crisp specular: strength 0..1, size (1 - cos of the highlight's half-angle), colour */
  spec?: number;
  specSize?: number;
  specColor?: string;
  /** warm band at the terminator: colour and width in N·L */
  band?: string;
  bandW?: number;
  /** wrap the key's terminator round the form (0 = at N·L 0; 0.3 lights a bit past the side) */
  wrap?: number;
  /** how strongly the laptop lights this surface (default 1) */
  lap?: number;
  /** emissive: shows `base` flat (unlit) and flags `glow` for bloom */
  flat?: boolean;
  glow?: number;
  /** receive the pendant's cast shadows (default true) */
  shadows?: boolean;
  side?: THREE.Side;
  /** transparent overlay (glass, water): colour alpha; never writes the G-buffer */
  alpha?: number;
  /** a face (head mesh): draws features from these uniforms */
  face?: FaceUniforms;
  /** extra GLSL defines / chunks */
  defines?: Record<string, string | number>;
  /** fragment hook: GLSL run after the base/shade pair is chosen (can edit base, shade, inkC, inkA, glow); uses vL (local pos), vW, N */
  frag?: string;
  /** extra uniforms used by `frag` */
  uniforms?: Record<string, THREE.IUniform>;
  /** vertex hook: GLSL that edits `p` (local position) and `n` before the transforms */
  vert?: string;
  /** shade normal blend toward an ellipsoid (face smoothing): centre, radii (local), amount */
  smoothNormal?: { c: THREE.Vector3; r: THREE.Vector3; amt: number };
}

const VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vNW;
varying vec3 vL;
varying vec3 vV;
varying vec3 vNV;
varying vec3 vNS;
varying vec2 vUv;
uniform vec3 uSmC, uSmR;
uniform float uSmAmt;
#ifdef FACE
uniform float uJaw;
uniform vec4 uMouthShape;
#endif
VERT_UNIFORMS
void main(){
  vec3 p = position;
  vec3 n = normal;
  vL = position;
  vUv = uv;
#ifdef FACE
  // the jaw: the front of the lower face drops a little as the mouth opens
  float my = uMouthShape.x * 0.01;
  float wj = smoothstep(my + 0.006, my - 0.03, p.y) * smoothstep(-0.02, 0.05, p.z);
  p.y -= uJaw * wj * 0.017;
  p.z -= uJaw * wj * 0.004;
#endif
  VERT_HOOK
  mat4 M = modelMatrix;
#ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
#endif
  vec4 wp = M * vec4(p, 1.0);
  mat3 nm = transpose(inverse(mat3(M)));
  vW = wp.xyz;
  vNW = normalize(nm * n);
  vec3 ns = normalize((p - uSmC) / (uSmR * uSmR));
  vNS = normalize(nm * ns);
  vec4 mv = viewMatrix * wp;
  vV = mv.xyz;
  vNV = normalize(mat3(viewMatrix) * vNW);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
layout(location = 0) out highp vec4 oColor;
layout(location = 1) out highp vec4 oG;
varying vec3 vW;
varying vec3 vNW;
varying vec3 vL;
varying vec3 vV;
varying vec3 vNV;
varying vec3 vNS;
varying vec2 vUv;
uniform vec3 uBase, uShade, uBand, uSpecColor;
uniform float uBandW, uId, uRim, uRimTh, uSpec, uSpecSize, uGlow, uFlat, uLap, uRecv, uAlpha, uSmAmt, uWrap;
uniform vec3 uKeyPos, uKeyAxis, uKeyTint;
uniform float uKeyCos, uKeyPoolCos, uKeyPoolOuter, uKeyRange, uKeyRange2;
uniform vec3 uLapPos, uLapN, uLapTint;
uniform float uLapRange, uLapAmt, uLapTh;
uniform vec3 uRimDir, uRimTint, uAmb;
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform float uShadowBias, uShadowTexel;
FRAG_UNIFORMS
${COLOR_GLSL}
float aastep(float e, float x){ float w = max(fwidth(x), 1e-5) * 0.7; return smoothstep(e - w, e + w, x); }
vec2 octEnc(vec3 n){
  n /= (abs(n.x) + abs(n.y) + abs(n.z));
  vec2 o = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return o;
}
float shadowAt(vec3 P, vec3 N){
  // normal offset grows at grazing angles (no acne, no dripping edges on curved cloth)
  float g = 1.0 - abs(dot(N, normalize(uKeyPos - P)));
  vec4 sc = uShadowMat * vec4(P + N * (0.005 + 0.012 * g), 1.0);
  if (sc.w <= 0.0) return 1.0;
  vec3 s = sc.xyz / sc.w;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float z = s.z - uShadowBias;
  // a wide filter first (grazing edges are under-sampled), then a crisp threshold: clean cel shadow shapes
  float acc = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) acc += texture(uShadowMap, vec3(s.xy + (vec2(float(i), float(j)) - 1.5) * uShadowTexel * 1.6, z));
  acc /= 16.0;
  float w = max(fwidth(acc), 0.05);
  return smoothstep(0.5 - w, 0.5 + w, acc);
}
${FACE_GLSL}
void main(){
  vec3 N = normalize(vNW);
  if (!gl_FrontFacing) N = -N;
  vec3 Ns = normalize(mix(N, normalize(vNS) * (gl_FrontFacing ? 1.0 : -1.0), uSmAmt));
  vec3 V = normalize(cameraPosition - vW);
  vec3 base = uBase;
  vec3 shade = uShade;
  vec3 inkC = vec3(0.0);
  float inkA = 0.0;
  float glow = uGlow;
  float lapK = uLap;
  float alpha = uAlpha;
#ifndef NO_BACK_DARK
  if (!gl_FrontFacing) { base *= 0.62; shade *= 0.62; }
#endif
#ifdef FACE
  faceShade(vL, base, shade, inkC, inkA);
#endif
  FRAG_HOOK
  vec3 col;
  if (uFlat > 0.5) {
    col = base;
  } else {
    vec3 Lk = uKeyPos - vW;
    float dk = length(Lk);
    Lk /= dk;
    float ndl = dot(Ns, Lk);
    float ca = dot(-Lk, uKeyAxis);
    float cone = aastep(uKeyCos, ca);
    // past the terminator (the wrap zone) a surface is always behind itself in the shadow map: skip the test there
    float sh = uRecv > 0.5 ? mix(1.0, shadowAt(vW, N), smoothstep(-0.02, 0.12, dot(N, Lk))) : 1.0;
    float reach = 1.0 - aastep(uKeyRange2, dk);
    float lit = aastep(-uWrap, ndl) * cone * sh * reach;
    float pool = mix(uKeyPoolOuter, 1.0, aastep(uKeyPoolCos, ca)) * mix(0.8, 1.0, 1.0 - aastep(uKeyRange, dk));
    col = shade * uAmb;
    col = mix(col, base * uKeyTint * pool, lit);
    if (uBandW > 0.0) {
      float b = aastep(-uWrap, ndl) * (1.0 - aastep(-uWrap + uBandW, ndl)) * cone * sh * reach;
      col = mix(col, uBand * pool, b);
    }
    // the laptop screen: a soft cool wash over whatever faces it (hard bands stay with the key;
    // a banded second light breaks faces and hands into blotches)
    vec3 Ll = uLapPos - vW;
    float dl = length(Ll);
    Ll /= dl;
    float facing = smoothstep(-0.1, 0.35, dot(-Ll, uLapN));
    float lw = smoothstep(uLapTh - 0.45, uLapTh + 0.25, dot(Ns, Ll)) * facing * (1.0 - smoothstep(uLapRange * 0.35, uLapRange, dl)) * uLapAmt * lapK;
    vec3 cool = col * vec3(0.7, 0.85, 1.14) + uLapTint * 0.22;
    col = mix(col, cool, lw);
    // toon rim from the window
    float r = (1.0 - max(dot(Ns, V), 0.0)) * max(dot(Ns, uRimDir), 0.0);
    col = mix(col, uRimTint * mix(vec3(1.0), base, 0.45), aastep(uRimTh, r) * uRim);
    // crisp specular shape
    if (uSpec > 0.0) {
      vec3 H = normalize(Lk + V);
#ifdef HAIR_BAND
      // a hair shine: a ring with a jagged, strand-like edge
      float hb = dot(Ns, H);
      float ha = atan(vL.x, vL.z);
      float jag = 0.02 * sin(ha * 34.0) + 0.012 * sin(ha * 71.0 + 1.3);
      float s = aastep(1.0 - uSpecSize + jag, hb) * (1.0 - aastep(1.0 - uSpecSize * 0.3 + jag * 0.5, hb)) * lit;
#else
      float s = aastep(1.0 - uSpecSize, dot(Ns, H)) * lit;
#endif
      col = mix(col, uSpecColor, s * uSpec);
    }
  }
  col = mix(col, inkC, inkA);
  oColor = vec4(clamp(col, 0.0, 1.0), glow);
  if (uAlpha < 1.0) {
    oColor.a = clamp(alpha, 0.0, 1.0);
    oG = vec4(0.0);
  } else {
    oG = vec4(octEnc(normalize(vNV) * (gl_FrontFacing ? 1.0 : -1.0)), -vV.z, uId);
  }
}
`;

/** derive a shadow tone: darker, cooler, a little desaturated (night ambient) */
export function shadeOf(base: string, k = 1): string {
  const c = srgb(base);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  // pull the hue toward blue-violet, drop lightness
  const target = 0.68;
  let dh = target - hsl.h;
  if (dh > 0.5) dh -= 1;
  if (dh < -0.5) dh += 1;
  const h = (hsl.h + dh * 0.28 * k + 1) % 1;
  const s = hsl.s * (1 - 0.18 * k);
  const l = hsl.l * (1 - 0.46 * k);
  const o = new THREE.Color().setHSL(h, s, l);
  return '#' + o.getHexString();
}

export interface ToonMaterial extends THREE.ShaderMaterial {
  uniforms: Record<string, THREE.IUniform> & { uBase: { value: THREE.Color }; uShade: { value: THREE.Color }; uId: { value: number } };
}

export function toon(L: Lights, o: ToonOpts): ToonMaterial {
  const uniforms: Record<string, THREE.IUniform> = {
    ...L,
    uBase: { value: srgb(o.base) },
    uShade: { value: srgb(o.shade ?? shadeOf(o.base)) },
    uBand: { value: srgb(o.band ?? '#000000') },
    uBandW: { value: o.band ? (o.bandW ?? 0.1) : 0 },
    uSpecColor: { value: srgb(o.specColor ?? '#FFF6E8') },
    uId: { value: o.id },
    uRim: { value: o.rim ?? 0.85 },
    uRimTh: { value: o.rimTh ?? 0.42 },
    uSpec: { value: o.spec ?? 0 },
    uSpecSize: { value: o.specSize ?? 0.02 },
    uGlow: { value: o.glow ?? 0 },
    uFlat: { value: o.flat ? 1 : 0 },
    uLap: { value: o.lap ?? 1 },
    uWrap: { value: o.wrap ?? 0 },
    uRecv: { value: o.shadows === false ? 0 : 1 },
    uAlpha: { value: o.alpha ?? 1 },
    uSmC: { value: o.smoothNormal?.c ?? new THREE.Vector3() },
    uSmR: { value: o.smoothNormal?.r ?? new THREE.Vector3(1, 1, 1) },
    uSmAmt: { value: o.smoothNormal?.amt ?? 0 },
    ...(o.face ?? {}),
    ...(o.uniforms ?? {}),
  };
  const defines: Record<string, string | number> = { ...(o.defines ?? {}) };
  if (o.face) defines.FACE = 1;
  const extraU = Object.keys(o.uniforms ?? {})
    .map((k) => {
      const v = o.uniforms![k].value;
      const t = typeof v === 'number' ? 'float' : v instanceof THREE.Color || v instanceof THREE.Vector3 ? 'vec3' : v instanceof THREE.Vector2 ? 'vec2' : v instanceof THREE.Vector4 ? 'vec4' : v instanceof THREE.Matrix4 ? 'mat4' : v instanceof THREE.Texture ? 'sampler2D' : 'float';
      return `uniform ${t} ${k};`;
    })
    .join('\n');
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    defines,
    vertexShader: VERT.replace('VERT_UNIFORMS', extraU).replace('VERT_HOOK', o.vert ?? ''),
    fragmentShader: FRAG.replace('FRAG_UNIFORMS', extraU).replace('FRAG_HOOK', o.frag ?? ''),
    side: o.side ?? THREE.FrontSide,
    transparent: (o.alpha ?? 1) < 1,
    depthWrite: (o.alpha ?? 1) >= 1,
  }) as ToonMaterial;
  if ((o.alpha ?? 1) < 1) {
    // colour blends; the G-buffer (alpha 0) and the glow channel keep what's behind
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.SrcAlphaFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor;
    m.blendDstAlpha = THREE.OneFactor;
  }
  return m;
}

export { faceUniforms };
