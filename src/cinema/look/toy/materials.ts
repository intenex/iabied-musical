import * as THREE from 'three';
import { WINDOW } from './set-layout.ts';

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
 *             face   blush, stubble, the lips' tint (attribute `lipc`, sculpt-face.ts) and
 *                    THE MOUTH'S INSIDE: the face is two-sided and its back faces (the
 *                    head's inside, seen through the parted lips) shade as the mouth's
 *                    wet dark (MOUTH_IN); the lips, teeth and tongue are geometry.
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
  /** the lip line (sculpt-face.ts MOUTH): its height at the middle, its rise at the corners, the mouth's half-width */
  uMouthLine?: { value: THREE.Vector4 };
  /** the creases' weights (face.ts sets them each pose): browInnerUp L, R, browDown L, R */
  uWrinkA?: { value: THREE.Vector4 };
  /** squint (with the cheek's push) L, R, noseWrinkle, chinRaise */
  uWrinkB?: { value: THREE.Vector4 };
  /** where the creases sit (head space): the left brow's inner end x, its height, its length, the face's k */
  uBrowGeo?: { value: THREE.Vector4 };
  /** the left eye's centre x, y, its radius, centre z */
  uEyeGeo?: { value: THREE.Vector4 };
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
    uMouthLine: { value: new THREE.Vector4(o.mouth[1], 0, o.hw, 0) },
    uWrinkA: { value: new THREE.Vector4() },
    uWrinkB: { value: new THREE.Vector4() },
    uBrowGeo: { value: new THREE.Vector4(0.04, 0.18, 0.044, 1) },
    uEyeGeo: { value: new THREE.Vector4(0.056, 0.127, 0.03, 0.1) },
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
  /** with face: all of it is the mouth's inside (the mouth's bag, face.ts; drawn BackSide, where three.js flips gl_FrontFacing) */
  mouthIn?: boolean;
  /**
   * a cool light comes back toward the material's own hue, as on skin (SKIN_COOL, SKIN_WARM) without the rest of the skin:
   * the teeth and the tongue (under the blue key the tongue went purple-black, 12 at 10.46-12.63, critic r10)
   */
  warmLit?: boolean;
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

/** the jaw's underside's occlusion (SKIN_UNDER_AO, in the vertex stage; the fragment stage has it too) */
const SKIN_UNDER_DEFS = /* glsl */ `
// SKIN_UNDER_AO: how much of its baked occlusion the jaw's underside sheds (where sculpt-face.ts JAW_UNDER shades it, at
// full from SKIN_UNDER_AO_AT of toyShade): the neck and chest under it baked it near black, and in the warm lamp light, where
// that underside lives on the room's fill, it read as a hard purple-brown strap from chin to ear (critic r8, 16 at 24.0)
#define SKIN_UNDER_AO 0.6
#define SKIN_UNDER_AO_AT 0.5
`;

const GLSL_COMMON = /* glsl */ `
${SKIN_UNDER_DEFS}uniform float toyWrap;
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
#ifdef TOY_SKIN
varying float vToyShade;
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
// the skin's warm shade (TOY_SKIN): how far its indirect light goes to its own hue, and the hue's tint
#define SKIN_WARM 0.65
#define SKIN_WARM_TINT vec3(1.08, 0.96, 0.88)
// how much of the 5 o'clock shadow goes where the skin faces down (under the jaw), and over what turn of the normal's y it
// fades (from the first to the second: it starts while the jaw still faces the lens, so no edge marks where it turns under)
#define STUBBLE_UNDER 1.0
#define STUBBLE_TURN vec2(0.25, -0.3)
// the clear ring round the lips (in mouth half-widths: the stubble starts at the first, full at the second; the corners clean)
#define STUBBLE_LIP vec2(1.05, 1.7)
// how much of the room's reflection skin facing down loses (under the jaw)
#define SKIN_UNDER_SPEC 0.85
// how far a cool direct light on skin goes to the skin's own warm hue (at its own brightness)
#define SKIN_COOL 0.7
// how far skin facing down takes its direct light in its own hue and sheds its gloss (the jaw's underside: see the shader)
#define SKIN_UNDER_HUE 0.9
// how much the neck darkens toward its sides as they turn from the lens
#define NECK_ROUND 0.8
// how much of a screen's glow and of the exposure key the teeth and the tongue lose inside the mouth (TOY_WARMLIT)
#define MOUTH_INNER_GLOW 0.75
#define MOUTH_INNER_KEY 0.5
vec3 toyBump(vec3 surf_pos, vec3 surf_norm, float h, float fd) {
  vec3 sx = dFdx(surf_pos); vec3 sy = dFdy(surf_pos);
  vec3 R1 = cross(sy, surf_norm); vec3 R2 = cross(surf_norm, sx);
  float det = dot(sx, R1) * fd;
  float dhx = dFdx(h); float dhy = dFdy(h);
  vec3 g = sign(det) * (dhx * R1 + dhy * R2);
  return normalize(abs(det) * surf_norm - g);
}
#ifdef TOY_FACE
// the mouth's inside (linear colours): by the lips, deep in; the lips' tint strength (× FACE lipAmt)
#define MOUTH_IN_NEAR vec3(0.22, 0.05, 0.045)
#define MOUTH_IN_DEEP vec3(0.025, 0.006, 0.008)
#define MOUTH_IN_LIP 1.25
// the lips' inner side seen through the parting: from the cut out to (x, y) head units off the line (× the mouth's
// half-width / 0.03), no deeper than z behind the mouth's front; its colour (× the lip tint) and how lit it is (0 the dark)
#define MOUTH_IN_RIM vec3(0.0012, 0.0058, 0.012)
#define MOUTH_IN_RIM_COL vec3(0.72, 0.5, 0.5)
#define MOUTH_IN_RIM_LIT 0.8
#define MOUTH_IN_RIM_X vec2(0.5, 0.8)
// the lips: at least this much of the lip tint, this much darker than the tint, and this share of the lip gloss
#define LIP_MIN 0.3
#define LIP_DEEPEN 0.12
// a sealed pucker's lips: this much more of the tint, and this much darker
#define LIP_PURSE 0.35
#define LIP_PURSE_DEEPEN 0.1
#define LIP_GLOSS 0.4
// the closed lips' line: its half-width (head units) and how dark
#define MOUTH_LINE_W 0.0011
#define MOUTH_LINE_DARK 0.55
// how much of that line a sealed pucker takes away outside its hole
#define MOUTH_LINE_SEAL 0.85
// the corners' shade: its radius (head units at a 3 cm half-width) and how dark at the middle
#define MOUTH_CORNER_R 0.0042
#define MOUTH_CORNER_DARK 0.5
uniform vec4 uMouthA; uniform vec4 uMouthB; uniform vec4 uMouthC; uniform float uMouthCurve;
uniform vec4 uBlush; uniform vec3 uBlushCol; uniform vec3 uLip; uniform float uLipAmt; uniform vec2 uStubble; uniform vec3 uStubbleCol; uniform float uJaw;
uniform vec4 uMouthLine;
varying float vLipC;
uniform vec4 uWrinkA; uniform vec4 uWrinkB; uniform vec4 uBrowGeo; uniform vec4 uEyeGeo;
// THE SKIN'S CREASES (head units of bump height at full weight): the forehead's folds over a lifted inner brow, the knit's
// upright lines between the brows, crow's feet and the crease under the lower lid with a squint or a cheek's push, the
// nose's bridge wrinkled, the chin's dimpling as it pushes up. They ride the skin (vRest is the rest position)
// (broad and soft, a vinyl fold's roll: hairline creases read as cracks or whiskers, the director at 5bcf6773)
// (forehead 0.0012, knit 0.002: at 0.0008 and 0.0016 they didn't read in a 480 px close tile, critic r11)
// (run 4, a hint only: forehead 0.0005, knit 0.0009, worry 0.25, under 0.0002, crow's feet and the chin's dimpling off; at
// 0.0012, 0.002, 0.6, 0.0006, 0.0007, 0.0003 the folds aged and hardened the faces, the user, 2026-10-19)
#define WRK_FOREHEAD 0.0005
#define WRK_FOREHEAD_Y 0.02
#define WRK_FOREHEAD_W 0.007
#define WRK_KNIT 0.0009
#define WRK_WORRY 0.25
#define WRK_KNIT_W 0.0065
#define WRK_CROW 0.0
#define WRK_CROW_ANG -0.2
#define WRK_CROW_SPREAD 0.32
#define WRK_UNDER 0.0002
#define WRK_NOSE 0.0006
#define WRK_CHIN 0.0
float toyWrinkles(vec3 p) {
  float k = uBrowGeo.w, xin = uBrowGeo.x, by = uBrowGeo.y, bl = uBrowGeo.z;
  float ax = abs(p.x);
  // (the sides blend across the middle: switched at x = 0, a one-sided knit drew a hard line up the forehead)
  float sL = smoothstep(-0.006 * k, 0.006 * k, p.x);
  float inUp = mix(uWrinkA.y, uWrinkA.x, sL);
  float dn = mix(uWrinkA.w, uWrinkA.z, sL);
  // (the worry knit, WRK_WORRY: inner brows up and a little down together crease the skin between them, the corrugator:
  // critic r11 asked the grief brow on a stressed word to push up and together hard enough to crease the forehead)
  float kn = dn + WRK_WORRY * inUp * smoothstep(0.05, 0.3, dn);
  float sq = mix(uWrinkB.y, uWrinkB.x, sL);
  float h = 0.0;
  if (inUp > 0.001) {
    // the forehead folds over the inner brow, arching up toward the middle
    float cx = xin + bl * 0.15;
    float mx = 1.0 - smoothstep(bl * 0.2, bl * 0.85, abs(ax - cx));
    float yy = p.y - by + 0.35 * (ax - cx) * (ax - cx) / bl;
    // (one soft fold, WRK_FOREHEAD_Y over the brow, WRK_FOREHEAD_W wide: a row of cos folds read as scratches on a child's
    // forehead, critic r16 at 16 counting-her)
    float qf = (yy - WRK_FOREHEAD_Y * k) / (WRK_FOREHEAD_W * k);
    h -= WRK_FOREHEAD * min(inUp, 1.2) * mx * exp(-qf * qf);
  }
  if (kn > 0.001) {
    // the knit: two short upright creases between the brows
    // (soft and a little bowed: a hairline crease read as a scratch)
    // (bells across and along, no edges: the window's lower ramp drew a dashed dark line across the brow bridge, and the
    // narrow V a hairline, critic r6 at 16 31.42-32.09)
    float xc = 0.0068 * k + 0.12 * (p.y - by + 0.004 * k);
    float qx = (ax - xc) / (WRK_KNIT_W * k);
    float lx = exp(-qx * qx);
    float qy = (p.y - (by - 0.003 * k)) / (0.009 * k);
    float ly = exp(-qy * qy * qy * qy);
    h -= WRK_KNIT * min(kn, 1.3) * lx * ly;
  }
  if (sq > 0.001) {
    // crow's feet: one soft fold off the eye's outer corner, a little below level (WRK_CROW_ANG, its spread WRK_CROW_SPREAD rad)
    // (a fan of rays, cos(6 ang), stacked two or three ripples and the children read aged, critic r10: 19 at 60.2, the lab's
    // laugh)
    vec2 c = vec2(uEyeGeo.x + uEyeGeo.z * 1.12, uEyeGeo.y + uEyeGeo.z * 0.05);
    vec2 d = vec2(ax, p.y) - c;
    float r = length(d);
    float ang = atan(d.y, d.x);
    float qa = (ang - WRK_CROW_ANG) / WRK_CROW_SPREAD;
    float rays = exp(-qa * qa);
    float mr = smoothstep(0.0015 * k, 0.004 * k, r) * (1.0 - smoothstep(0.009 * k, 0.015 * k, r)) * (1.0 - smoothstep(0.75, 1.15, abs(ang)));
    h -= WRK_CROW * min(sq, 1.3) * rays * mr;
    // the crease under the lower lid, as the cheek pushes up into it
    // (a short arc just under the lid, no wider than the eye: at 1.32 r and the whole lower half it ran across the cheeks)
    vec2 e = (vec2(ax, p.y) - uEyeGeo.xy) / vec2(1.0, 0.8);
    float ring = abs(length(e) - uEyeGeo.z * 1.12);
    float below = 1.0 - smoothstep(uEyeGeo.y - uEyeGeo.z * 0.85, uEyeGeo.y - uEyeGeo.z * 0.5, p.y);
    float span = 1.0 - smoothstep(uEyeGeo.z * 0.45, uEyeGeo.z * 0.8, abs(ax - uEyeGeo.x));
    h -= WRK_UNDER * min(sq, 1.3) * (1.0 - smoothstep(0.0, 0.006 * k, ring)) * below * span;
  }
  if (uWrinkB.z > 0.001) {
    // the nose's bridge: short crosswise wrinkles under the brows' middle
    float lx = 1.0 - smoothstep(0.004 * k, 0.012 * k, ax);
    float yy = p.y - (uEyeGeo.y + 0.002 * k);
    float ly = 1.0 - smoothstep(0.004 * k, 0.012 * k, abs(yy));
    h -= WRK_NOSE * min(uWrinkB.z, 1.2) * lx * ly * (0.5 - 0.5 * cos(6.2831853 * yy / (0.007 * k)));
  }
  if (uWrinkB.w > 0.001) {
    // the chin's dimpling as it pushes up
    float cm = 1.0 - smoothstep(0.008 * k, 0.02 * k, length(vec2(p.x * 0.9, p.y - (uMouthLine.x - 0.024 * k))));
    h -= WRK_CHIN * min(uWrinkB.w, 1.2) * cm * toyNoise(p * 700.0 / k);
  }
  return h * step(0.0, p.z);
}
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
attribute float lipc;
varying float vLipC;
#endif
#ifdef TOY_AO
attribute float ao;
varying float vAO;
#endif
#ifdef TOY_SKIN
attribute float toyShade;
varying float vToyShade;
${SKIN_UNDER_DEFS}#endif
#ifdef TOY_KNIT
attribute vec2 knit;
varying vec2 vKnit;
#endif
`;

const VERT_BODY = /* glsl */ `
vRest = position;
vRestN = normal;
#ifdef TOY_FACE
vLipC = lipc;
#endif
#ifdef TOY_AO
vAO = ao;
#endif
#ifdef TOY_SKIN
vToyShade = toyShade;
#ifdef TOY_AO
vAO = mix(ao, 1.0, SKIN_UNDER_AO * clamp(toyShade / SKIN_UNDER_AO_AT, 0.0, 1.0) * (1.0 - step(1.5, toyShade)));
#endif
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
  float toyLipGloss = 0.0;
  float toyInside = 0.0;
  // (the teeth and the tongue, TOY_WARMLIT: inside the mouth the lips shade them from the screens' glow and the exposure
  // key, MOUTH_INNER_GLOW and MOUTH_INNER_KEY: lit like the cheeks, a laptop's blue lit them blue-white in a black mouth,
  // 12 at 10.46-12.42, critic r10)
  float toyInner = 0.0;
#ifdef TOY_WARMLIT
  toyInner = 1.0;
#endif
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
      float lips = smoothstep(STUBBLE_LIP.x, STUBBLE_LIP.y, length(vec2(lp.x / (uMouthC.w * 1.1), lp.y / 0.009)));
      // (thinning under the jaw, where it faces down: dark there, under the night room's cool light it read as a pewter-blue
      // band between the face and the neck, the critics' "bruised" underside, 16 at 24.0 and 31.1, 19 at 60.2)
      // (and a hard strap along the jaw in the warm lamp light, critic r8: the fade began only once the jaw had turned under)
      float under = 1.0 - STUBBLE_UNDER * smoothstep(STUBBLE_TURN.x, STUBBLE_TURN.y, normalize(vRestN).y);
      float st = below * jaw * cheekCut * lips * under * uStubble.x;
      // (the dots fade to their mean once a dot is under a pixel: hard sub-pixel dots read as grain on the shadow side)
      float dots = smoothstep(0.42, 0.62, toyNoise(vRest * 1500.0));
      dots = mix(0.45, dots, 1.0 - smoothstep(0.35, 0.9, fwidth(vRest.x * 1500.0) + fwidth(vRest.y * 1500.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, uStubbleCol, st * (0.3 + 0.22 * dots));
    }
    // the lips' tint (the sculpted lips, sculpt-face.ts) and a wetter sheen on them
    // (deeper and warmer than the skin, never lighter: LIP_MIN of the tint at least, then LIP_DEEPEN darker; the gloss soft)
    float lipW = clamp(vLipC, 0.0, 1.0);
    // (a sealed pucker's lips are pursed and deeper in colour, LIP_PURSE × uMouthLine.w: an OO is a lip-coloured ring round
    // its hole, not a skin-coloured nub, critic r13)
    float lipT = clamp(uLipAmt * MOUTH_IN_LIP + LIP_MIN + LIP_PURSE * uMouthLine.w, 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, uLip, lipW * lipT) * (1.0 - (LIP_DEEPEN + LIP_PURSE_DEEPEN * uMouthLine.w) * lipW);
    toyLipGloss = lipW * LIP_GLOSS;
    {
      // the line where the lips meet: a soft dark crease (shut, it's the mouth's line; parted, the lips' wet inner edge)
      float lx = vRest.x / uMouthLine.z;
      float dl = abs(vRest.y - (uMouthLine.x + uMouthLine.y * lx * lx));
      float along = 1.0 - smoothstep(0.96, 1.12, abs(lx));
      float crease = (1.0 - smoothstep(0.0, MOUTH_LINE_W, dl)) * along * front;
      // (a sealed pucker, uMouthLine.w: no closed line from the round hole out to the corners; with it the hole read as
      // sitting at one end of a long mouth, critic r11 at 01 40.88-40.97)
      crease *= 1.0 - MOUTH_LINE_SEAL * uMouthLine.w * smoothstep(0.35, 0.7, abs(lx));
      // the corners: a soft shade where the lips tuck into the cheek (it rides the skin: vRest is the rest position)
      float kk = uMouthLine.z / 0.03;
      float dc = length(vec2((abs(vRest.x) - uMouthLine.z) * 0.8, vRest.y - (uMouthLine.x + uMouthLine.y)));
      float corner = (1.0 - smoothstep(0.0, MOUTH_CORNER_R * kk, dc)) * front;
      diffuseColor.rgb *= (1.0 - MOUTH_LINE_DARK * crease) * (1.0 - MOUTH_CORNER_DARK * corner);
    }
#ifdef TOY_MOUTH_IN
    if (true) {
#else
    if (!gl_FrontFacing) {
#endif
      // THE MOUTH'S INSIDE: the head's inside seen through the parted lips, a wet dark red by the lips going to near black
      float dm = length((vRest - vec3(uMouthC.x, uMouthC.y - 0.004, uMouthC.z - 0.004)) * vec3(0.6, 1.0, 1.0));
      diffuseColor.rgb = mix(MOUTH_IN_NEAR, MOUTH_IN_DEEP, smoothstep(0.003, 0.03, dm));
      toyMouthIn = 1.0;
      toyInside = 1.0;
#ifndef TOY_MOUTH_IN
      {
        // the lips' wet inner side (MOUTH_IN_RIM): the inside within a few mm of the cut, near the face's front, is the lip
        // rolled in, lip-coloured and partly lit: the parting went straight from the lip's edge to black, so an OO read as
        // a dark pinched hole and every open mouth as a void (critic r11 at 12 10.46, 01 40.90)
        float lxr = vRest.x / uMouthLine.z;
        float kr = uMouthLine.z / 0.03;
        float dr = abs(vRest.y - (uMouthLine.x + uMouthLine.y * lxr * lxr));
        // (gone by MOUTH_IN_RIM_X of the half-width: out to the corners, a wide-open mouth showed the inner cheeks there as pale
        // crescents, fangs, at the larger jaw of critic r14's round)
        float rim = (1.0 - smoothstep(MOUTH_IN_RIM.x * kr, MOUTH_IN_RIM.y * kr, dr)) * (1.0 - smoothstep(MOUTH_IN_RIM_X.x, MOUTH_IN_RIM_X.y, abs(lxr)))
          * smoothstep(uMouthC.z - MOUTH_IN_RIM.z * kr, uMouthC.z - MOUTH_IN_RIM.z * 0.5 * kr, vRest.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLip * MOUTH_IN_RIM_COL, rim);
        toyMouthIn = 1.0 - MOUTH_IN_RIM_LIT * rim;
        toyInside = 1.0 - MOUTH_IN_RIM_LIT * rim;
      }
#endif
    }
  }
#endif
`;

/** the normal step: speckle bump, knit, weave, the lip bevel */
const FRAG_NORMAL = /* glsl */ `
  {
    float h = 0.0;
    // (the speckle fades once its grain is under a pixel: sub-pixel bumps glittered as grain on the shadow side)
    h += (toyNoise(vRest * 2600.0) - 0.5) * 0.00002 * toySpeckle * 25.0 * (1.0 - smoothstep(0.3, 0.8, fwidth(vRest.x * 2600.0) + fwidth(vRest.y * 2600.0)));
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
#ifndef TOY_MOUTH_IN
    h += toyWrinkles(vRest);
#endif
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
/**
 * HAIR_WIN: caps the brightness (luminance) of the hair's light from the window's area light (set.ts `window`, the sky through the glass) at `cap`, and turns the colour of
 * the share it takes off `warm` of the way to a warm white, on the hair only, and only near the glass: all of it within 0.25 m of the window's
 * rectangle, none from 1 m out (a third value 1 takes every area light, for diagnosis). Felix standing at the window in 18 has his head within ~30 cm of it,
 * where it gives nearly its whole luminance: its cool grey-blue on his dark brown hair read as greying (review-r8 item 7).
 * three.js has no light linking, so the hair's shader picks the window out of the area lights by its size (its half-width
 * and half-height, which the view's rotation keeps).
 */
/**
 * (on by default since the whole-show window look, 2026-10-22: cap 0.4, warm 0.5. Before it, off: the window's whole light
 * on the hair. Only 18 and 18~enforce change, where Felix stands at the window: the night window in 06 is under the cap.
 * `&toyhairwin=off` plays it off; `&toyhairwin=<cap>[,<warm>[,1]]` tries other values)
 */
const HAIR_WIN_DEFAULT = { cap: 0.4, warm: 0.5 };
const HAIR_WIN_S = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyhairwin') : null;
const HAIR_WIN_Q = HAIR_WIN_S && HAIR_WIN_S !== 'off' ? HAIR_WIN_S.split(',').map(Number) : undefined;
const HAIR_WIN = HAIR_WIN_S === 'off' ? null : { ...(HAIR_WIN_Q && Number.isFinite(HAIR_WIN_Q[0]) ? { cap: HAIR_WIN_Q[0], warm: HAIR_WIN_Q[1] ?? 0 } : HAIR_WIN_DEFAULT), halfW: HAIR_WIN_Q?.[2] === 1 ? -1 : (WINDOW.x1 - WINDOW.x0) / 2, halfH: (WINDOW.y1 - WINDOW.y0) / 2 };
const LIGHTS_CHUNK_HAIRWIN = LIGHTS_CHUNK.replace(
  'vec3 lightColor = rectAreaLight.color;',
  `vec3 lightColor = rectAreaLight.color;
		if ( toyHairWin.z < 0.0 || ( abs( length( rectAreaLight.halfWidth ) - toyHairWin.z ) < 0.01 && abs( length( rectAreaLight.halfHeight ) - toyHairWin.w ) < 0.01 ) ) {
			// (by the hair's distance from the glass, the window's rectangle (not its plane, which runs along the back wall
			// past the stove and the fridge): the whole change within 0.25 m, none from 1 m out)
			vec3 toyRel = geometryPosition - rectAreaLight.position;
			vec3 toyOn = rectAreaLight.position
				+ rectAreaLight.halfWidth * clamp( dot( toyRel, rectAreaLight.halfWidth ) / dot( rectAreaLight.halfWidth, rectAreaLight.halfWidth ), -1.0, 1.0 )
				+ rectAreaLight.halfHeight * clamp( dot( toyRel, rectAreaLight.halfHeight ) / dot( rectAreaLight.halfHeight, rectAreaLight.halfHeight ), -1.0, 1.0 );
			float toyNear = 1.0 - smoothstep( 0.25, 1.0, length( geometryPosition - toyOn ) );
			// (capped, not scaled: the night's dim window keeps its cool rim, the grey dawn's glare comes down to the cap; the
			// warmth goes with the share taken off)
			float toyLum = dot( lightColor, vec3( 0.2126, 0.7152, 0.0722 ) );
			float toyCap = toyLum > toyHairWin.x ? toyHairWin.x / toyLum : 1.0;
			vec3 toyWarm = vec3( 1.0, 0.8, 0.6 ) / dot( vec3( 1.0, 0.8, 0.6 ), vec3( 0.2126, 0.7152, 0.0722 ) );
			lightColor = mix( lightColor, toyLum * toyWarm, toyHairWin.y * ( 1.0 - toyCap ) * toyNear ) * mix( 1.0, toyCap, toyNear );
		}`,
);
if (HAIR_WIN && LIGHTS_CHUNK_HAIRWIN === LIGHTS_CHUNK) console.warn('[look-toy] hair window patch did not apply');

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
  if (medium === 'skin') defines.TOY_SKIN = '';
  if (o.face && o.mouthIn) defines.TOY_MOUTH_IN = '';
  if (o.warmLit && medium !== 'skin') defines.TOY_WARMLIT = '';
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
    ...(medium === 'hair' && HAIR_WIN ? { toyHairWin: { value: new THREE.Vector4(HAIR_WIN.cap, HAIR_WIN.warm, HAIR_WIN.halfW, HAIR_WIN.halfH) } } : {}),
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
      .replace('#include <lights_physical_pars_fragment>', medium === 'hair' && HAIR_WIN ? `uniform vec4 toyHairWin;\n${LIGHTS_CHUNK_HAIRWIN}` : LIGHTS_CHUNK)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor * (1.0 - 0.28 * toyLipGloss), 1.0, toyMouthIn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= toyDirect;
  reflectedLight.directSpecular *= toyDirect;
  float toySh = 1.0;
  float toyNeckF = 0.0;
#ifdef TOY_SKIN
  // (the shade under the head, baked (sculpt-face.ts NECK_JOIN and JAW_UNDER, the attribute toyShade; 0 on all other skin):
  // the room's lights and the exposure key, not a screen's glow, which lights the planes under the chin on purpose)
  // (the neck's toyShade carries + 2, its mark: NECK_ROUND)
  float toyNeck = step(1.5, vToyShade);
  toyNeckF = toyNeck;
  toySh = 1.0 - (vToyShade - 2.0 * toyNeck);
  {
    // NECK_ROUND: the neck turns away toward its sides and back, darker as it goes (a column of one flat orange read as a
    // paper cutout behind the chin, the director at 76097ac1)
    float toyNV = clamp(dot(normal, normalize(vViewPosition) * -1.0), 0.0, 1.0);
    float toyRound = mix(1.0, 0.35 + 0.65 * smoothstep(0.05, 0.85, toyNV), NECK_ROUND * toyNeck);
    toySh *= toyRound;
    reflectedLight.indirectDiffuse *= toyRound;
  }
  {
    // SKIN_COOL: a cool light on skin (the moon, the window, the screens' panels) comes back warmer, as light scattered under
    // skin does: the family's warm brown in any light. Under the jaw, out of the lamp and facing the window, the moon alone
    // lit a pewter-blue band between the face and the neck (critics r3-r6: "bruised", "a pewter collar", 16 at 24.0)
    vec3 toyAlbD = max(diffuseColor.rgb, vec3(1e-3));
    vec3 toyIrr = reflectedLight.directDiffuse / toyAlbD;
    float toyL = dot(toyIrr, vec3(0.2126, 0.7152, 0.0722));
    float toyCool = clamp((toyIrr.b - toyIrr.r) / max(toyL, 1e-4), 0.0, 1.0);
    reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, toyL * toyAlbD * SKIN_WARM_TINT, SKIN_COOL * toyCool);
  }
  reflectedLight.directDiffuse *= toySh;
  reflectedLight.directSpecular *= toySh;
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= toySh;
#endif
#ifdef USE_SHEEN
  sheenSpecularDirect *= toySh;
#endif
#endif
#ifdef TOY_WARMLIT
  {
    // (TOY_WARMLIT: SKIN_COOL and SKIN_WARM on a material that isn't skin: the teeth and the tongue)
    vec3 toyAlbW = max(diffuseColor.rgb, vec3(1e-3));
    vec3 toyIrrW = reflectedLight.directDiffuse / toyAlbW;
    float toyLW = dot(toyIrrW, vec3(0.2126, 0.7152, 0.0722));
    float toyCoolW = clamp((toyIrrW.b - toyIrrW.r) / max(toyLW, 1e-4), 0.0, 1.0);
    reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, toyLW * toyAlbW * SKIN_WARM_TINT, SKIN_COOL * toyCoolW);
    float toyIrrLW = dot(reflectedLight.indirectDiffuse / toyAlbW, vec3(0.2126, 0.7152, 0.0722));
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, toyIrrLW * toyAlbW * SKIN_WARM_TINT, SKIN_WARM);
  }
#endif
  {
    // the screen glow keeps its colour on warm skin (light that reflects as if off a paler surface)
    float gw = clamp(dot(normal, normalize(toyGlowDir)) * 0.85 + 0.15, 0.0, 1.0);
    vec3 alb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.35);
    reflectedLight.directDiffuse += toyGlowCol * alb * gw * gw * gw * (1.0 - toyMouthIn * 0.8) * (1.0 - MOUTH_INNER_GLOW * toyInner);
    // the exposure key: wrapped a little past the terminator, on the material's own colour (real light, not a veil)
    float kw = clamp(dot(normal, normalize(toyKeyDir)) * 0.7 + 0.3, 0.0, 1.0);
    reflectedLight.directDiffuse += toyKeyCol * diffuseColor.rgb * kw * kw * (1.0 - toyMouthIn) * toySh * (1.0 - MOUTH_INNER_KEY * toyInner);
    float fl = clamp(dot(normal, normalize(toyFillDir)) * 0.5 + 0.5, 0.0, 1.0);
#ifdef TOY_AO
    fl *= vAO;
#endif
    reflectedLight.directDiffuse += toyFillCol * diffuseColor.rgb * fl * fl * (1.0 - toyMouthIn) * mix(1.0, toySh, toyNeckF);
  }
#ifdef TOY_AO
  reflectedLight.indirectDiffuse *= vAO;
  reflectedLight.indirectSpecular *= vAO * vAO;
#if defined(TOY_SKIN) && defined(USE_CLEARCOAT)
  clearcoatSpecularIndirect *= vAO * vAO;
#endif
#if defined(TOY_SKIN) && defined(USE_SHEEN)
  sheenSpecularIndirect *= vAO;
#endif
#endif
#ifdef TOY_SKIN
  {
    // SKIN_UNDER_SPEC: skin facing down mirrors little of the room: under the jaw, at a grazing angle, the gloss, the coat
    // and the sheen reflected the night room's blue as a pewter band between the face and the neck (critics r3-r6:
    // "bruised", "a pewter collar"; 16 at 24.0, 19 at 60.2)
    float toyDown = smoothstep(-0.15, -0.65, inverseTransformDirection(normal, viewMatrix).y);
    float toyUS = 1.0 - SKIN_UNDER_SPEC * toyDown;
    reflectedLight.indirectSpecular *= toyUS;
#ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= toyUS;
#endif
#ifdef USE_SHEEN
    sheenSpecularIndirect *= toyUS;
#endif
  }
#endif
#ifdef TOY_SKIN
  {
    // SKIN_WARM: shaded skin keeps the family's warmth, as skin does (light scattered under it comes back red): the
    // indirect light on skin is pulled toward its own brightness in the skin's own hue. Under the night room's cool
    // fill alone (a neck in the head's shadow), the skin went mauve, hue 348 against the cheek's 16 (keeper, 16 at 24.04)
    vec3 toyAlb = max(diffuseColor.rgb, vec3(1e-3));
    float toyIrrL = dot(reflectedLight.indirectDiffuse / toyAlb, vec3(0.2126, 0.7152, 0.0722));
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, toyIrrL * toyAlb * SKIN_WARM_TINT, SKIN_WARM);
  }
#endif
#ifdef TOY_SKIN
  {
    // SKIN_UNDER_HUE: skin facing down in the room (the jaw's underside, whatever way the head turns; never the neck) takes
    // its light in its own hue and loses its gloss: a lavender strip under Felix's jaw, a back light's blue on the coat and
    // the sheen, read as a strap from chin to ear in the warm rooms (critic r8, 16 at 24.0, 01 at 89.6)
    // (only a cool light shifts (a warm lamp's light stays as it is); never inside the mouth)
    float toyDn = SKIN_UNDER_HUE * smoothstep(-0.25, -0.65, inverseTransformDirection(normal, viewMatrix).y) * (1.0 - toyNeckF) * (1.0 - toyMouthIn) * (1.0 - toyInside);
    vec3 toyA = max(diffuseColor.rgb, vec3(1e-3));
    vec3 toyDD = reflectedLight.directDiffuse;
    vec3 toyDI = toyDD / toyA;
    float toyDL = dot(toyDI, vec3(0.2126, 0.7152, 0.0722));
    float toyDC = clamp((toyDI.b - toyDI.r) / max(toyDL, 1e-4) + 0.25, 0.0, 1.0);
    reflectedLight.directDiffuse = mix(toyDD, toyDL * toyA * SKIN_WARM_TINT, toyDn * toyDC);
    reflectedLight.directSpecular *= 1.0 - toyDn;
#ifdef USE_CLEARCOAT
    clearcoatSpecularDirect *= 1.0 - toyDn;
    clearcoatSpecularIndirect *= 1.0 - toyDn;
#endif
#ifdef USE_SHEEN
    sheenSpecularDirect *= 1.0 - toyDn;
    sheenSpecularIndirect *= 1.0 - toyDn;
#endif
  }
#endif
  // (inside the mouth only what comes in through the lips: little of the room's light)
  reflectedLight.indirectDiffuse *= 1.0 - 0.75 * toyInside;
  reflectedLight.directDiffuse *= 1.0 - 0.5 * toyInside;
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
  // (?toydbg=N, look-dev: the face's skin drawn as data: 1 front (green) or back (red) faces; 2 the shading normal in the
  // world, down (magenta under -0.25) or up (green); 7 the same from the true surface (screen derivatives); 3 toyShade (r)
  // and the occlusion (g); 4 the rest normal, down (r) and forward (g) or back (b))
  const toyDbg = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('toydbg') ?? 0) : 0;
  if (toyDbg && o.face && !o.mouthIn) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
  {
    int md = ${toyDbg};
    vec3 wn = inverseTransformDirection(normal, viewMatrix);
    if (md == 7) { vec3 gn = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition))); if (dot(gn, vViewPosition) < 0.0) gn = -gn; wn = inverseTransformDirection(gn, viewMatrix); }
    if (md == 1) gl_FragColor = vec4(gl_FrontFacing ? vec3(0.1, 0.8, 0.1) : vec3(0.9, 0.1, 0.1), 1.0);
    if (md == 2 || md == 7) gl_FragColor = vec4(max(-wn.y, 0.0), max(wn.y, 0.0), wn.y < -0.25 ? 1.0 : 0.0, 1.0);
#ifdef TOY_SKIN
    if (md == 3) gl_FragColor = vec4(vToyShade, vAO, 0.0, 1.0);
#endif
    if (md == 4) gl_FragColor = vec4(max(-normalize(vRestN).y, 0.0), max(normalize(vRestN).z, 0.0), max(-normalize(vRestN).z, 0.0), 1.0);
  }`);
    };
  }
  m.customProgramCacheKey = () => key + (o.knitAttr ? '-ka' : '') + (toyDbg && o.face && !o.mouthIn ? `-dbg${toyDbg}` : '');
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
