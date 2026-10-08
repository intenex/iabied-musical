import * as THREE from 'three';

/**
 * DESIGNER TOY · MATERIALS.
 *
 * vinyl(o)  soft-touch matte vinyl: a physical material with a gentle sheen and
 *           a thin satin coat, WRAP lighting with a warm tint where the light
 *           wraps past the terminator (fake subsurface: the glow of thick soft
 *           vinyl), a micro-speckle (the fleck in pigmented vinyl), baked
 *           per-vertex occlusion (attribute `ao`), and optional surface media:
 *             knit   chunky knit stitches + ribbed bands (attribute `knit` = mask, phase)
 *             twill  a fine woven diagonal (overshirt), jersey (T-shirt)
 *             hair   sculpted hair: soft anisotropic-ish sheen bands, no strands
 *             face   blush, a lip tint and THE MOUTH: a soft dark opening drawn
 *                    in the shader from 8 continuous parameters (FaceUniforms),
 *                    crisp at any zoom, with an inward lip bevel, teeth and tongue.
 * eyeMaterial()     glossy painted eyeballs: iris, pupil, limbal ring, a soft lid
 *                   shadow, and crisp catchlights that always find the camera.
 *
 * Patterns read the REST position (before skinning), so they stay on the surface.
 */

export interface MouthShape {
  /** jaw / lip opening 0..1 */
  open: number;
  /** -1 narrow .. 1 wide (E) */
  wide: number;
  /** -1 frown .. 1 smile (corners) */
  smile: number;
  /** 0..1 rounded, pursed (O, U, W) */
  round: number;
  /** 0..1 lips pressed (M, B, P) */
  press: number;
  /** 0..1 lower lip tucked under the top teeth (F, V) */
  fv: number;
  /** 0..1 top teeth showing */
  teeth: number;
  /** 0..1 tongue showing (L, TH, A) */
  tongue: number;
}
export const MOUTH_REST: MouthShape = { open: 0, wide: 0, smile: 0, round: 0, press: 0, fv: 0, teeth: 0, tongue: 0 };

export interface FaceUniforms {
  uMouthA: { value: THREE.Vector4 };
  uMouthB: { value: THREE.Vector4 };
  uMouthC: { value: THREE.Vector4 };
  uMouthCurve: { value: number };
  uBlush: { value: THREE.Vector4 };
  uBlushCol: { value: THREE.Color };
  uLip: { value: THREE.Color };
  uLipAmt: { value: number };
  /** 5 o'clock shadow: amount, the nose's height (the shadow sits below it), and its colour */
  uStubble: { value: THREE.Vector2 };
  uStubbleCol: { value: THREE.Color };
  /** how far (head-space units) the jaw drops at open = 1 (the chin moves: the silhouette changes) */
  uJaw: { value: number };
}
export function faceUniforms(o: { mouth: [number, number, number]; hw: number; curve: number; blush: number; blushAmt: number; lip: number; lipAmt: number; stubble?: number; stubbleCol?: number; noseY?: number; jaw?: number }): FaceUniforms {
  return {
    uMouthA: { value: new THREE.Vector4() },
    uMouthB: { value: new THREE.Vector4() },
    uMouthC: { value: new THREE.Vector4(o.mouth[0], o.mouth[1], o.mouth[2], o.hw) },
    uMouthCurve: { value: o.curve },
    uBlush: { value: new THREE.Vector4(0.068, 0.084, 0.024, o.blushAmt) },
    uBlushCol: { value: new THREE.Color(o.blush) },
    uLip: { value: new THREE.Color(o.lip) },
    uLipAmt: { value: o.lipAmt },
    uStubble: { value: new THREE.Vector2(o.stubble ?? 0, o.noseY ?? 0.09) },
    uStubbleCol: { value: new THREE.Color(o.stubbleCol ?? 0x3a2a24) },
    uJaw: { value: o.jaw ?? 0.008 },
  };
}
export function setMouth(F: FaceUniforms, m: MouthShape) {
  F.uMouthA.value.set(m.open, m.wide, m.smile, m.round);
  F.uMouthB.value.set(m.press, m.fv, m.teeth, m.tongue);
}

export type Medium = 'plain' | 'knit' | 'twill' | 'jersey' | 'hair' | 'skin' | 'denim' | 'check' | 'terry';

export interface VinylOpts {
  color: number | THREE.Color;
  rough?: number;
  sheen?: number;
  sheenColor?: number;
  sheenRough?: number;
  coat?: number;
  coatRough?: number;
  /** wrap amount (0 = Lambert) and the colour the wrapped light takes */
  wrap?: number;
  sss?: [number, number, number];
  speckle?: number;
  /** how much the baked occlusion darkens the albedo (it always darkens indirect light) */
  aoAlb?: number;
  ao?: boolean;
  skinned?: boolean;
  medium?: Medium;
  face?: FaceUniforms;
  /** the geometry carries a `knit` attribute (ribbed bands) */
  knitAttr?: boolean;
  env?: THREE.Texture;
  envI?: number;
  /** scale on direct (punctual and area) light: < 1 flags the lamps off a character */
  direct?: number;
  /** emissive (screens, bulbs) */
  emissive?: number | THREE.Color;
  emissiveI?: number;
  map?: THREE.Texture;
  side?: THREE.Side;
  metal?: number;
  transparent?: boolean;
  opacity?: number;
}

const GLSL_COMMON = /* glsl */ `
uniform float toyWrap;
uniform vec3 toySSS;
uniform float toySpeckle;
uniform float toyAOAlb;
uniform float toyDirect;
uniform vec3 toyGlowDir;
uniform vec3 toyGlowCol;
uniform vec3 toyKeyDir;
uniform vec3 toyKeyCol;
uniform vec3 toyFillDir;
uniform vec3 toyFillCol;
varying vec3 vRest;
varying vec3 vRestN;
#ifdef TOY_AO
varying float vAO;
#endif
#ifdef TOY_KNIT
varying vec2 vKnit;
#endif
float toyHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float toyNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(toyHash(i), toyHash(i + vec3(1,0,0)), f.x), mix(toyHash(i + vec3(0,1,0)), toyHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(toyHash(i + vec3(0,0,1)), toyHash(i + vec3(1,0,1)), f.x), mix(toyHash(i + vec3(0,1,1)), toyHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 toyBump(vec3 surf_pos, vec3 surf_norm, float h, float fd) {
  vec3 sx = dFdx(surf_pos); vec3 sy = dFdy(surf_pos);
  vec3 R1 = cross(sy, surf_norm); vec3 R2 = cross(surf_norm, sx);
  float det = dot(sx, R1) * fd;
  float dhx = dFdx(h); float dhy = dFdy(h);
  vec3 g = sign(det) * (dhx * R1 + dhy * R2);
  return normalize(abs(det) * surf_norm - g);
}
#ifdef TOY_FACE
uniform vec4 uMouthA; uniform vec4 uMouthB; uniform vec4 uMouthC; uniform float uMouthCurve;
uniform vec4 uBlush; uniform vec3 uBlushCol; uniform vec3 uLip; uniform float uLipAmt; uniform vec2 uStubble; uniform vec3 uStubbleCol; uniform float uJaw;
// the mouth's outline in face coordinates (metres): F < 0 inside the opening
void toyMouth(vec2 p, out float F, out float top, out float bot, out float w, out float mid) {
  float open = uMouthA.x, wide = uMouthA.y, smile = uMouthA.z, rnd = uMouthA.w;
  float press = uMouthB.x, fv = uMouthB.y;
  w = uMouthC.w * (1.0 + 0.32 * wide - 0.4 * rnd + 0.1 * smile - 0.1 * press + 0.04 * fv);
  float s = clamp(abs(p.x) / w, 0.0, 1.0);
  float s2 = s * s;
  float yc = 0.0068 * smile - 0.0015 * press;
  float hT = open * (0.0062 + 0.005 * rnd) + 0.0012 * fv;
  float hB = open * (0.021 + 0.003 * rnd - 0.002 * max(smile, 0.0)) + 0.0004 * fv;
  float aT = mix(1.1, 0.5, rnd);
  float aB = mix(0.62, 0.5, rnd);
  float q = max(1.0 - s2, 0.0);
  top = yc * s2 + hT * pow(q, aT);
  bot = yc * s2 - hB * pow(q, aB);
  mid = yc * min(abs(p.x) / w, 1.12) * min(abs(p.x) / w, 1.12);
  F = max(max(p.y - top, bot - p.y), abs(p.x) - w);
}
#endif
`;

const VERT_PRE = /* glsl */ `
varying vec3 vRest;
varying vec3 vRestN;
#ifdef TOY_FACE
uniform vec4 uMouthA; uniform vec4 uMouthC; uniform float uJaw;
#endif
#ifdef TOY_AO
attribute float ao;
varying float vAO;
#endif
#ifdef TOY_KNIT
attribute vec2 knit;
varying vec2 vKnit;
#endif
`;

const VERT_BODY = /* glsl */ `
vRest = position;
vRestN = normal;
#ifdef TOY_FACE
{
  // the jaw drops with the mouth: everything below the lip line moves down, fading out at the cheeks and
  // the throat, so the chin's silhouette opens on the vowels
  float wy = smoothstep(uMouthC.y + 0.002, uMouthC.y - 0.014, position.y) * smoothstep(-0.035, 0.0, position.y);
  float wx = 1.0 - smoothstep(0.04, 0.095, abs(position.x));
  float wz = smoothstep(uMouthC.z - 0.09, uMouthC.z - 0.04, position.z);
  transformed.y -= uJaw * uMouthA.x * wy * wx * wz;
}
#endif
#ifdef TOY_AO
vAO = ao;
#endif
#ifdef TOY_KNIT
vKnit = knit;
#endif
`;

/** the colour step: occlusion into albedo, speckle, the face */
const FRAG_COLOR = /* glsl */ `
#ifdef TOY_AO
  diffuseColor.rgb *= mix(1.0, vAO, toyAOAlb);
#endif
  {
    float sp = toyHash(floor(vRest * 900.0));
    float sp2 = step(0.985, toyHash(floor(vRest * 420.0) + 3.1));
    diffuseColor.rgb *= 1.0 + toySpeckle * ((sp - 0.5) - sp2 * 1.6);
  }
#ifdef TOY_CHECK
  {
    // a soft flannel check: two crossing bands of a lighter and a darker tone, on the rest pose
    vec3 rn = normalize(vRestN);
    float bx = rn.z * rn.z / max(rn.x * rn.x + rn.z * rn.z, 1e-4);
    float u = mix(vRest.z, vRest.x, bx);
    float a = smoothstep(0.35, 0.5, abs(fract(u / 0.028) - 0.5) * 2.0);
    float b = smoothstep(0.35, 0.5, abs(fract(vRest.y / 0.028) - 0.5) * 2.0);
    float thin = step(0.92, abs(fract(u / 0.028 + 0.25) - 0.5) * 2.0) + step(0.92, abs(fract(vRest.y / 0.028 + 0.25) - 0.5) * 2.0);
    diffuseColor.rgb *= 0.86 + 0.16 * (a + b) - 0.06 * a * b;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.9, 0.86), min(thin, 1.0) * 0.18);
  }
#endif
#ifdef TOY_HAIR
  {
    // a gentle tonal variation along the big locks
    float n = toyNoise(vRest * vec3(40.0, 40.0, 40.0));
    diffuseColor.rgb *= 0.9 + 0.2 * n;
  }
#endif
  float toyMouthIn = 0.0;
  float toyBevel = 0.0;
#ifdef TOY_FACE
  {
    vec2 p = vRest.xy - uMouthC.xy;
    float front = smoothstep(uMouthC.z - 0.035, uMouthC.z - 0.02, vRest.z);
    // blush
    vec2 bp = vec2(abs(vRest.x) - uBlush.x, vRest.y - uBlush.y);
    float bl = exp(-dot(bp, bp) / (uBlush.z * uBlush.z)) * uBlush.w * smoothstep(0.03, 0.07, vRest.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, uBlushCol, bl);
    if (uStubble.x > 0.0) {
      // the 5 o'clock shadow: below the nose, round the mouth and chin, along the jaw; never on the lips
      float below = 1.0 - smoothstep(uStubble.y - 0.035, uStubble.y - 0.018, vRest.y);
      float jaw = smoothstep(-0.005, 0.02, vRest.y) * smoothstep(0.0, 0.04, vRest.z + 0.02 - abs(vRest.x) * 0.35);
      float cheekCut = 1.0 - smoothstep(0.075, 0.115, abs(vRest.x) + max(vRest.y - 0.05, 0.0) * 1.5);
      vec2 lp = vRest.xy - uMouthC.xy;
      float lips = smoothstep(0.9, 1.25, length(vec2(lp.x / (uMouthC.w * 1.1), lp.y / 0.009)));
      float st = below * jaw * cheekCut * lips * uStubble.x;
      float dots = step(0.55, toyHash(floor(vRest * 1500.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, uStubbleCol, st * (0.3 + 0.22 * dots));
    }
    float F, top, bot, w, mid;
    toyMouth(p, F, top, bot, w, mid);
    // lip tint: a soft shape round the opening, fuller on the lower lip
    float lipD = length(vec2(p.x / (w * 1.08 + 0.002), (p.y - (top + bot) * 0.5 + 0.0012) / (max(top - bot, 0.0) * 0.5 + 0.0042)));
    float lipM = (1.0 - smoothstep(0.82, 1.0, lipD)) * uLipAmt * front;
    diffuseColor.rgb = mix(diffuseColor.rgb, uLip, lipM);
    // the closed line: tapered, a little heavier when pressed, past the corners a touch
    float sx = abs(p.x) / w;
    float th = mix(0.00095, 0.00035, smoothstep(0.2, 1.12, sx)) * (1.0 + 0.7 * uMouthB.x);
    float lineD = max(abs(p.y - mid) - th, sx - 1.12);
    float open = max(top - bot, 0.0);
    float D = min(F, lineD);
    float fw = max(fwidth(D), 1e-6);
    float m = (1.0 - smoothstep(-fw, fw, D)) * front;
    // inside: dark at the top (under the lip) to a warmer red, tongue, top teeth
    float tt = clamp((top - p.y) / max(open, 1e-4), 0.0, 1.0);
    vec3 inner = mix(vec3(0.05, 0.012, 0.016), vec3(0.2, 0.045, 0.05), tt * tt);
    float tq = length(vec2(p.x / (0.66 * w), (p.y - bot) / max(open * 0.62 * uMouthB.w, 1e-5)));
    float tongue = (1.0 - smoothstep(0.9, 1.0, tq)) * step(0.0005, open) * step(0.01, uMouthB.w);
    vec3 tcol = vec3(0.62, 0.2, 0.22) * (0.75 + 0.35 * smoothstep(1.0, 0.2, tq));
    inner = mix(inner, tcol, tongue);
    float teethH = (0.0026 + 0.0012 * uMouthB.y) * uMouthB.z;
    float te = (top - p.y) - teethH;
    float tw = abs(p.x) - w * 0.74;
    float teethD = max(te, tw);
    float fwT = max(fwidth(teethD), 1e-6);
    float teeth = (1.0 - smoothstep(-fwT, fwT, teethD)) * step(0.0003, open);
    vec3 tc = vec3(0.92, 0.9, 0.86) * (0.8 + 0.2 * smoothstep(-teethH, 0.0, -te));
    inner = mix(inner, tc, teeth);
    // inside the opening vs the line (the line is a dark crease)
    float inOpen = 1.0 - smoothstep(-fw, fw, F);
    vec3 crease = mix(diffuseColor.rgb * 0.25, vec3(0.07, 0.02, 0.025), 0.6);
    vec3 mc = mix(crease, inner, inOpen);
    diffuseColor.rgb = mix(diffuseColor.rgb, mc, m);
    toyMouthIn = m * (1.0 - teeth * 0.6);
    // the lips roll in toward the opening
    toyBevel = front * (exp(-max(F, 0.0) / 0.0016) * step(0.0004, open) + exp(-max(lineD, 0.0) / 0.0009) * 0.35);
  }
#endif
`;

/** the normal step: speckle bump, knit, weave, the lip bevel */
const FRAG_NORMAL = /* glsl */ `
  {
    float h = 0.0;
    h += (toyNoise(vRest * 2600.0) - 0.5) * 0.00002 * toySpeckle * 25.0;
#ifdef TOY_KNIT
    {
      // chunky knit: columns of V stitches, projected along whichever horizontal axis the surface faces
      // (two projections blended by the rest normal, so the sides of the body don't smear into stripes);
      // ribbed bands where the attribute says so
      vec3 rn = normalize(vRestN);
      float wx = rn.x * rn.x, wz = rn.z * rn.z;
      float bx = wz / max(wx + wz, 1e-4);
      float knitH = 0.0;
      for (int k = 0; k < 2; k++) {
        float u = k == 0 ? vRest.x : vRest.z;
        float col = u / 0.012;
        float fc = fract(col) - 0.5;
        float row = vRest.y / 0.0082 + abs(fc) * 0.9;
        float st = 1.0 - pow(abs(fract(row) - 0.5) * 2.0, 2.0);
        float lane = 1.0 - pow(abs(fc) * 2.0, 3.0);
        knitH += st * lane * 0.0006 * (k == 0 ? bx : 1.0 - bx);
      }
      float ribH = (0.5 + 0.5 * cos(vKnit.y * 6.2831853)) * 0.0008;
      h += mix(knitH, ribH, clamp(vKnit.x, 0.0, 1.0));
    }
#endif
#ifdef TOY_TWILL
    h += (0.5 + 0.5 * sin((vRest.x + vRest.y) * 1400.0)) * 0.00005 + (toyNoise(vRest * vec3(300.0, 900.0, 300.0)) - 0.5) * 0.00012;
#endif
#ifdef TOY_JERSEY
    h += (toyNoise(vRest * vec3(1400.0, 500.0, 1400.0)) - 0.5) * 0.00012;
#endif
#ifdef TOY_TERRY
    // terry towelling: dense soft loops
    h += (toyNoise(vRest * 1800.0) - 0.5) * 0.00045 + (toyNoise(vRest * 700.0) - 0.5) * 0.0003;
#endif
#ifdef TOY_HAIR
    {
      float n = toyNoise(vRest * vec3(160.0, 160.0, 160.0));
      h += n * 0.0006;
    }
#endif
#ifdef TOY_FACE
    h -= toyBevel * 0.0011;
#endif
    normal = toyBump(-vViewPosition, normal, h, faceDirection);
  }
`;

/** wrap lighting with a warm tint where the light wraps past the terminator */
const LIGHTS_CHUNK = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/,
  `float toyNdl = dot( geometryNormal, directLight.direction );
	float dotNL = saturate( toyNdl );
	float toyW = saturate( ( toyNdl + toyWrap ) / ( 1.0 + toyWrap ) );
	vec3 toyExtra = ( toyW - dotNL ) * toySSS * directLight.color;
	vec3 irradiance = dotNL * directLight.color;`,
).replace(
  /reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert\( material\.diffuseContribution \) \* \( 1\.0 - F \);/,
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F ) + toyExtra * BRDF_Lambert( material.diffuseContribution );',
);
if (!LIGHTS_CHUNK.includes('toyExtra * BRDF_Lambert')) console.warn('[look-toy] wrap lighting patch did not apply');

let matId = 0;

export function vinyl(o: VinylOpts): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color,
    roughness: o.rough ?? 0.55,
    metalness: o.metal ?? 0,
    sheen: o.sheen ?? 0.35,
    // sheen takes the material's own colour (a white sheen is a milky veil that washes out dark details)
    sheenColor: o.sheenColor !== undefined ? new THREE.Color(o.sheenColor) : new THREE.Color(o.color as THREE.ColorRepresentation).multiplyScalar(0.85),
    sheenRoughness: o.sheenRough ?? 0.55,
    clearcoat: o.coat ?? 0.15,
    clearcoatRoughness: o.coatRough ?? 0.4,
    side: o.side ?? THREE.FrontSide,
    map: o.map ?? null,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
  });
  if (o.emissive !== undefined) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.emissiveI ?? 1;
  }
  if (o.env) {
    m.envMap = o.env;
    m.envMapIntensity = o.envI ?? 0.6;
  }
  const medium = o.medium ?? 'plain';
  const defines: Record<string, string> = {};
  if (o.ao) defines.TOY_AO = '';
  if (medium === 'knit') defines.TOY_KNIT = '';
  if (medium === 'twill' || medium === 'denim') defines.TOY_TWILL = '';
  if (medium === 'jersey') defines.TOY_JERSEY = '';
  if (medium === 'hair') defines.TOY_HAIR = '';
  if (medium === 'check') defines.TOY_CHECK = '';
  if (medium === 'terry') defines.TOY_TERRY = '';
  if (o.face) defines.TOY_FACE = '';
  if (medium === 'knit' && !o.knitAttr) defines.TOY_KNIT_NOATTR = '';
  const uniforms = {
    toyWrap: { value: o.wrap ?? 0.3 },
    toySSS: { value: new THREE.Vector3(...(o.sss ?? [0.5, 0.42, 0.38])) },
    toySpeckle: { value: o.speckle ?? 0.035 },
    toyAOAlb: { value: o.aoAlb ?? 0.55 },
    // a flag on the direct light (the cast takes the kitchen's lamps a little softer than the set does)
    toyDirect: { value: o.direct ?? 1 },
    // a stylised practical glow (a laptop screen on a face): view-space direction toward it, linear colour
    toyGlowDir: { value: new THREE.Vector3(0, 0, 1) },
    toyGlowCol: { value: new THREE.Color(0, 0, 0) },
    // a soft key on the skin (the lamp made up where it falls short): view-space direction, linear colour; it
    // lights the skin's own colour, so a face far from the lamp reads the same brown, brighter, never paler
    toyKeyDir: { value: new THREE.Vector3(0, 0, 1) },
    toyKeyCol: { value: new THREE.Color(0, 0, 0) },
    // a soft fill (the lit table top bouncing the lamp up into faces): view-space direction, linear colour
    toyFillDir: { value: new THREE.Vector3(0, -1, 0) },
    toyFillCol: { value: new THREE.Color(0, 0, 0) },
    ...(o.face ?? {}),
  };
  const key = `toy-${medium}-${Object.keys(defines).sort().join(',')}`;
  m.defines = { ...(m.defines ?? {}), ...defines };
  m.userData.toyUniforms = uniforms;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const knitNoAttr = medium === 'knit' && !o.knitAttr;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PRE.replace('attribute vec2 knit;', knitNoAttr ? '' : 'attribute vec2 knit;')}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${knitNoAttr ? VERT_BODY.replace('vKnit = knit;', 'vKnit = vec2(0.0);') : VERT_BODY}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}`)
      .replace('#include <lights_physical_pars_fragment>', LIGHTS_CHUNK)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, toyMouthIn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= toyDirect;
  reflectedLight.directSpecular *= toyDirect;
  {
    // the screen glow keeps its colour on warm skin (light that reflects as if off a paler surface)
    float gw = clamp(dot(normal, normalize(toyGlowDir)) * 0.85 + 0.15, 0.0, 1.0);
    vec3 alb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.35);
    reflectedLight.directDiffuse += toyGlowCol * alb * gw * gw * gw * (1.0 - toyMouthIn * 0.8);
    // the exposure key: wrapped a little past the terminator, on the material's own colour (real light, not a veil)
    float kw = clamp(dot(normal, normalize(toyKeyDir)) * 0.7 + 0.3, 0.0, 1.0);
    reflectedLight.directDiffuse += toyKeyCol * diffuseColor.rgb * kw * kw * (1.0 - toyMouthIn);
    float fl = clamp(dot(normal, normalize(toyFillDir)) * 0.5 + 0.5, 0.0, 1.0);
#ifdef TOY_AO
    fl *= vAO;
#endif
    reflectedLight.directDiffuse += toyFillCol * diffuseColor.rgb * fl * fl * (1.0 - toyMouthIn);
  }
#ifdef TOY_AO
  reflectedLight.indirectDiffuse *= vAO;
  reflectedLight.indirectSpecular *= vAO * vAO;
#endif
  reflectedLight.directSpecular *= 1.0 - toyMouthIn;
  reflectedLight.indirectSpecular *= 1.0 - toyMouthIn;
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= 1.0 - toyMouthIn;
  clearcoatSpecularIndirect *= 1.0 - toyMouthIn;
#endif
#ifdef USE_SHEEN
  sheenSpecularDirect *= 1.0 - toyMouthIn;
  sheenSpecularIndirect *= 1.0 - toyMouthIn;
#endif`,
      );
  };
  m.customProgramCacheKey = () => key + (o.knitAttr ? '-ka' : '');
  m.userData.id = matId++;
  return m;
}

// ====================================================================== eyes
export interface EyeLights {
  /** view-space directions toward each light and their colours (linear, pre-multiplied by intensity) */
  key: { dir: THREE.Vector3; col: THREE.Color };
  fill: { dir: THREE.Vector3; col: THREE.Color };
  blue: { dir: THREE.Vector3; col: THREE.Color };
  amb: THREE.Color;
  /** catchlights: view-space reflection directions and their brightness */
  catch1: THREE.Vector3;
  catch2: THREE.Vector3;
  catchBlue: THREE.Vector3;
  catchBlueAmt: number;
}

export function eyeMaterial(iris: number, irisA: number, pupilA: number) {
  const uniforms = {
    uIris: { value: new THREE.Color(iris) },
    uIrisA: { value: irisA },
    uPupilA: { value: pupilA },
    uGaze: { value: new THREE.Matrix3() },
    uLidU: { value: 0.4 },
    uLidD: { value: -0.6 },
    uKeyDir: { value: new THREE.Vector3(0, 1, 0) },
    uKeyCol: { value: new THREE.Color(1, 1, 1) },
    uFillDir: { value: new THREE.Vector3(0, 0, 1) },
    uFillCol: { value: new THREE.Color(0.2, 0.2, 0.3) },
    uBlueDir: { value: new THREE.Vector3(0, -1, 0) },
    uBlueCol: { value: new THREE.Color(0, 0, 0) },
    uAmb: { value: new THREE.Color(0.05, 0.05, 0.06) },
    uCatch1: { value: new THREE.Vector3(-0.3, 0.4, 1).normalize() },
    uCatch2: { value: new THREE.Vector3(0.35, -0.2, 1).normalize() },
    uCatchB: { value: new THREE.Vector3(0, -0.4, 1).normalize() },
    uCatchBAmt: { value: 0 },
    uCatchI: { value: 1.6 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform mat3 uGaze;
      varying vec3 vObjN; varying vec3 vSockN; varying vec3 vViewN; varying vec3 vViewPos;
      void main() {
        vObjN = normalize(position);
        vSockN = uGaze * vObjN;
        vViewN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uIris; uniform float uIrisA; uniform float uPupilA; uniform float uLidU; uniform float uLidD;
      uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uFillDir; uniform vec3 uFillCol; uniform vec3 uBlueDir; uniform vec3 uBlueCol; uniform vec3 uAmb;
      uniform vec3 uCatch1; uniform vec3 uCatch2; uniform vec3 uCatchB; uniform float uCatchBAmt; uniform float uCatchI;
      varying vec3 vObjN; varying vec3 vSockN; varying vec3 vViewN; varying vec3 vViewPos;
      void main() {
        vec3 n = normalize(vObjN);
        float ang = acos(clamp(n.z, -1.0, 1.0));
        float aw = max(fwidth(ang), 1e-4);
        float irisM = 1.0 - smoothstep(uIrisA - aw, uIrisA + aw, ang);
        float pupilM = 1.0 - smoothstep(uPupilA - aw, uPupilA + aw, ang);
        float r = ang / uIrisA;
        float phi = atan(n.y, n.x);
        vec3 ic = uIris * (0.7 + 0.9 * smoothstep(1.0, 0.3, r));
        ic *= 0.92 + 0.1 * sin(phi * 21.0 + r * 4.0) * smoothstep(0.25, 0.85, r);
        // light pooling in the lower iris, the limbal ring at the edge
        ic *= 1.0 + 0.9 * smoothstep(0.3, 0.95, r) * smoothstep(0.1, 0.9, -n.y / max(sin(ang), 1e-3));
        ic = mix(ic, uIris * 0.28, smoothstep(0.8, 1.0, r));
        vec3 white = vec3(0.86, 0.84, 0.8);
        white *= 0.82 + 0.18 * smoothstep(1.5, 0.4, ang);
        vec3 col = mix(white, ic, irisM);
        col = mix(col, vec3(0.008, 0.007, 0.008), pupilM);
        // light
        vec3 N = normalize(vViewN);
        vec3 L = uAmb;
        L += uKeyCol * clamp(dot(N, uKeyDir) * 0.55 + 0.45, 0.0, 1.0);
        L += uFillCol * clamp(dot(N, uFillDir) * 0.5 + 0.5, 0.0, 1.0);
        L += uBlueCol * clamp(dot(N, uBlueDir) * 0.6 + 0.4, 0.0, 1.0);
        // the lids shade the ball near their edges (socket space elevation)
        vec3 s = normalize(vSockN);
        float el = atan(s.y, s.z);
        float lidSh = mix(0.35, 1.0, smoothstep(uLidU - 0.02, uLidU - 0.42, el)) * mix(0.6, 1.0, smoothstep(uLidD + 0.0, uLidD + 0.3, el));
        col *= L * lidSh;
        // crisp catchlights that always find the camera
        vec3 V = normalize(-vViewPos);
        vec3 R = reflect(-V, N);
        float c1 = dot(R, normalize(uCatch1));
        float c2 = dot(R, normalize(uCatch2));
        float cb = dot(R, normalize(uCatchB));
        float w1 = max(fwidth(c1), 1e-5);
        float k1 = smoothstep(cos(0.17) - w1, cos(0.17) + w1, c1);
        float k2 = smoothstep(cos(0.065) - w1, cos(0.065) + w1, c2);
        float kb = smoothstep(cos(0.11) - w1, cos(0.11) + w1, cb);
        float occl = smoothstep(uLidU - 0.03, uLidU - 0.1, el);
        col += (k1 * vec3(1.0, 0.92, 0.82) + k2 * vec3(0.8, 0.85, 1.0) * 0.8) * uCatchI * occl;
        col += kb * vec3(0.24, 0.48, 1.0) * uCatchBAmt * occl;
        // a broad soft sheen over the cornea
        col += pow(max(dot(R, normalize(uKeyDir)), 0.0), 18.0) * uKeyCol * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return { mat, uniforms };
}
