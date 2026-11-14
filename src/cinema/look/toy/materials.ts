import * as THREE from 'three';
import { WINDOW } from './set-layout.ts';
import { FACE, type CharId } from './rig.ts';
import { faceAnchors, mouthFrame, TEETH, HEAD2 } from './sculpt-face.ts';
import { bindCapsules, handBindJoints } from './hands.ts';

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
 *
 * THE SKIN (anim-r3, medium 'skin'; docs/progress/anim-r3/skin.md): a film's skin over the same material.
 *   diffusion   each lamp's light wraps past the terminator further in red than in green and blue (SKIN_SCATTER): a warm
 *               red-orange band where the light falls off; a cast shadow's edge takes the same tint (SKIN_PENUMBRA)
 *   through     thin flesh (the ears, the nose's wings, the fingers) lets a lamp behind it through, deep red (SKIN_THRU),
 *               where that lamp's shadow map says nothing thicker than SKIN_THRU_BIAS stands between
 *   zones       painted in the rest space, keyed to the face's anchors (skinZones): flushed cheeks, nose tip and ears, a
 *               cooler under-eye and jaw, a lighter forehead; on a hand (opts.hand) the knuckles and fingertips
 *   lips        their own colour (SKIN[who].lip), darker toward the line where they meet, a soft moist highlight
 *   specular    a broad soft sheen (the base lobe) under a tighter oily one (the coat, × the oil zones: the nose's bridge
 *               and tip, the forehead, the cheekbones, the lower lip); fine pores as a bump at close range only
 *   SKIN[who]   each character's numbers; `&toyskin=off` (or `&toyskin=scatter:0,zones:0,...`, SKIN_FX) for A/B
 */

/**
 * each character's skin. `tone` re-tints whatever colour the wardrobe hands a skin material (rig.ts FACE.skin: the lids
 * come a shade darker, and stay so). `flush` is how red the cheeks, nose tip, ears, knuckles and fingertips go and `cool`
 * how much cooler the under-eye and the jaw; `lip` the lips' colour and `lipAmt` how much of it; `oil` the oily highlight's
 * strength; `beard` how dark the shadow where stubble grows (× FACE.stubble; the hairs are r3-hair's) and `beardDots` the
 * old painted dots' share (Okafor's grey stubble, until he has hairs).
 */
export interface SkinSpec {
  tone: number;
  flush: number;
  cool: number;
  lip: number;
  lipAmt: number;
  oil: number;
  beard: number;
  beardDots: number;
}
export const SKIN: Record<CharId, SkinSpec> = {
  // June: a light warm tan, a rose tint on the lips
  // (tones lighter and less saturated than the first pass's 0xd6966c and 0xc98656: on the human head, under the warm key,
  // those read as a sunburn, the director at 9f33c618)
  // r3:face3 (lip 0xcc7a6e at 0.65: on the fuller lips they read pale, near the skin's tone; a soft rose a little deeper than her skin)
  june: { tone: 0xe0a37c, flush: 1, cool: 0.6, lip: 0xc8706a, lipAmt: 0.92, oil: 1, beard: 0, beardDots: 0 },
  // Felix: a deeper warm tan, lips close to his skin, a cooler shadow where his stubble grows
  felix: { tone: 0xd0946b, flush: 0.8, cool: 0.8, lip: 0xb9735a, lipAmt: 0.45, oil: 1.1, beard: 0.5, beardDots: 0 },
  // r3:cast (Okafor on the human head: a deep warm brown, less orange than 0x9a623f under the hall's lamp; less flush (a red nose tip on the broad nose); no painted beard dots (was beardDots 1); lips a shade deeper than the skin, was 0x8a4c3c)
  okafor: { tone: 0x8e5a3b, flush: 0.1 /* 0.35: the nose tip's flush a pale pink disc on his deep skin */, cool: 0.6, lip: 0x7c4234, lipAmt: 0.5, oil: 0.45 /* 1: the lamp's highlight a pale disc on the nose's tip */, beard: 0, beardDots: 0 },
  // r3:cast (a child: June's tone, rosy cheeks, almost no oil, soft rose lips; was lipAmt 0.45, oil 0.6, cool 0.5)
  ada: { tone: 0xe0a37c, flush: 1.15, cool: 0.4, lip: 0xcc7a6e, lipAmt: 0.75, oil: 0.4, beard: 0, beardDots: 0 },
};
/**
 * the skin's features' strengths (1 = on), for A/B: `&toyskin=off` is all at 0 (the round-2 vinyl skin, near enough);
 * `&toyskin=scatter:0,thru:2` sets some. scatter (the diffusion and the penumbra's tint), thru (light through thin flesh),
 * zones (the painted colour), oil (the oily lobe), pores, lips (the lips' own colour and gloss), tone (SKIN[who].tone)
 */
/** the skin's base lobe (the broad sheen): its least roughness and its specular intensity (× three's F0 0.04) */
export const SKIN_BASE = { rough: 0.58, spec: 0.75 };
export const SKIN_FX = { scatter: 1, thru: 1, zones: 1, oil: 1, pores: 1, lips: 1, tone: 1 };
{
  const s = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyskin') : null;
  if (s === 'off') for (const k of Object.keys(SKIN_FX) as (keyof typeof SKIN_FX)[]) SKIN_FX[k] = 0;
  else if (s)
    for (const kv of s.split(',')) {
      const [k, v] = kv.split(':');
      if (k in SKIN_FX && Number.isFinite(Number(v))) SKIN_FX[k as keyof typeof SKIN_FX] = Number(v);
    }
}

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

export type Medium = 'plain' | 'knit' | 'twill' | 'jersey' | 'hair' | 'skin' | 'denim' | 'check' | 'terry' | 'teeth' | 'tongue';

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
  /** whose material this is (character.ts): a skin takes that character's SKIN and, with `face`, its face's anchors */
  who?: CharId;
  /** a hand's skin (hands.ts hand space): 1 the right hand, -1 the left (its mirror): knuckles, fingertips, thin fingers */
  hand?: number;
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
#ifdef TOY_LID
// A LID SHELL (asLid): a dome over the eyeball, lit as a dome it reads as a goggle on the face (paler or deeper than the
// skin round it, the integration check's must-fix 1). LID_FLAT turns its shading normal this far toward the eye's forward
// axis: about the face's own normal at the socket, so the shell takes the light the face round it takes
varying vec3 vToyFwd;
#define LID_FLAT 0.7
#endif
// the baked occlusion as the fragment uses it (the skin lifts it round the eyes)
float toyAO = 1.0;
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
#define SKIN_COOL 0.8
// how far skin facing down takes its direct light in its own hue and sheds its gloss (the jaw's underside: see the shader)
#define SKIN_UNDER_HUE 0.9
// how much the neck darkens toward its sides as they turn from the lens
#define NECK_ROUND 0.8
#define SKIN_NECK_AO 0.8
// how much of a screen's glow and of the exposure key the teeth and the tongue lose inside the mouth (TOY_WARMLIT)
#define MOUTH_INNER_GLOW 0.75
#define MOUTH_INNER_KEY 0.5
#if defined(TOY_TEETH) || defined(TOY_TONGUE)
// ---------------------------------------------------------------- THE TEETH AND THE TONGUE (anim-r3)
uniform vec4 uMouthGeo;
uniform vec2 uTeethEdge;
#define TEETH_LIP_SHADE vec3(0.0015, 0.008, 0.45)
#define TEETH_SIDE vec3(0.6, 1.05, 0.45)
#define TEETH_SHADE_COL vec3(0.62, 0.5, 0.44)
#define TEETH_EDGE_W 0.0011
#define TEETH_EDGE_COL vec3(0.86, 0.9, 0.95)
#define TONGUE_ROOT_COL vec3(0.5, 0.36, 0.38)
#define TONGUE_GROOVE 0.14
#define TONGUE_SPEC 0.25
#endif
#ifdef TOY_SKIN
// ---------------------------------------------------------------- THE SKIN (anim-r3)
// SKIN_SCATTER: how far past the terminator a lamp's light wraps, per channel (red scatters furthest under skin): the warm
// red-orange band where the light falls off. × toyScatK (1 + SKIN_SCATTER_THIN on thin flesh). The falloff is the
// energy-keeping wrap, ((n·l + w) / (1 + w)) ^ (1 + w)
#define SKIN_SCATTER vec3(0.3, 0.15, 0.08)
#define SKIN_SCATTER_THIN 0.4
// SKIN_PENUMBRA: a cast shadow's edge on skin, per channel: the shadow s (0 dark .. 1 lit) to these powers (red comes back
// first: the edge of the nose's, the hair's, a hand's shadow glows warm instead of going grey)
#define SKIN_PENUMBRA vec3(0.8, 1.0, 1.15)
// SKIN_THRU: light through thin flesh from a lamp behind it: its strength, its colour (deep red: what is left after a
// centimetre of flesh), and the wrap of the lamp's side (how far round toward the lit side it shows: x · -n·l + y)
#define SKIN_THRU 0.2
#define SKIN_THRU_COL vec3(1.0, 0.16, 0.05)
#define SKIN_THRU_WRAP vec2(0.6, 0.4)
// how much of its own hue skin keeps under a screen's glow (0.35 for every other material)
#define SKIN_GLOW_HUE 0.6
// the exposure key and the fill on skin take the same colour shift where they wrap round (added to their own wraps)
#define SKIN_KEY_SCATTER vec3(0.1, 0.0, -0.05)
// the exposure key's own wrap on skin (it was 0.3 for every material: n·l × (1 - w) + w, squared): tighter, so the side of a
// face turned from the key falls off into shade and the face has form
#define SKIN_KEY_WRAP 0.2
// the baked occlusion on skin, per channel (its powers): a crease goes warm red-brown, never grey
#define SKIN_AO_TINT vec3(0.86, 1.0, 1.09)
// the painted zones (× SKIN[who]: uSkinA = flush, cool, oil, pores; uSkinFlush the flush's tint on the skin's own colour)
#define SKIN_FLUSH_CHEEK 0.5
#define SKIN_FLUSH_NOSE 0.42
#define SKIN_FLUSH_EAR 0.28
#define SKIN_FLUSH_CHIN 0.1
// round each eye's opening the zones fade out (from, to, in openings from its middle): the lid shells are plain skin
// (face.ts lidM), and the face round them must be the same skin
#define SKIN_LID_CLEAR vec2(1.25, 2.1)
#define SKIN_SOCKET_LIFT 0.5
#define SKIN_LID_AO_LIFT 0.5
// the face right at an opening's rim is matt (its sheen and highlights × 1 - this): the fold's tight edge drew a pale hard
// line round each eye, the goggle's rim
#define SKIN_RIM_MATT 0.9
// r3:face3 a HEAD2 lid shell's occlusion: the face's own right round an opening after SKIN_LID_AO_LIFT (measured 0.82 to 0.85, June and Felix)
#define LID_AO 0.84
// a nostril's hollow: its colour (× the skin) and how much of the light it loses
#define SKIN_NOSTRIL_COL vec3(0.5, 0.36, 0.32)
#define SKIN_NOSTRIL_DARK 0.85
#define SKIN_NOSTRIL_REACH vec2(1.4, 3.2)
#define SKIN_FLUSH_KNUCKLE 0.4
#define SKIN_FLUSH_TIP 0.4
// the cooler zones: under the eye, the jaw; how grey-cool they go (the tint on the skin's own luminance) and how much
#define SKIN_COOL_TINT vec3(0.97, 1.0, 1.06)
#define SKIN_COOL_UNDER 0.15
#define SKIN_COOL_JAW 0.1
// the forehead: a little lighter and yellower (per channel gain at full)
#define SKIN_FOREHEAD vec3(0.05, 0.04, -0.02)
// a slow mottle over all skin (hue only, a few percent: never blotches) and its grain (cells per rest unit)
#define SKIN_MOTTLE 0.045
#define SKIN_MOTTLE_GRAIN 46.0
// the palm side of a hand: lighter and pinker
#define SKIN_PALM vec3(1.05, 0.99, 0.97)
// the oily lobe (the clear coat on skin): its strength off the zones, on them (× uSkinA.z), and its roughness; on the lips
#define SKIN_COAT_BASE 0.06
#define SKIN_COAT_OIL 0.2
#define SKIN_COAT_ROUGH 0.48
#define SKIN_LIP_COAT 0.22
// how much of the room's reflection the lips' coat loses (a moist highlight from the lamps, not a pale veil off the room)
#define LIP_ENV 0.75
// under a cool light (the moon, a screen) the lips keep their warmth: how much of a cool highlight on them comes back
// warm-white (LIP_COOL), and how much of a screen's glow they lose (LIP_GLOW_CUT): moist rose lips under the laptop's blue
// read lavender (12 at 10.5)
#define LIP_COOL 0.85
#define LIP_GLOW_CUT 0.35
#define SKIN_LIP_ROUGH 0.26
// pores: a fine dimpled bump, cells per rest unit and depth; gone once a cell is near a pixel (wides stay clean)
#define SKIN_PORE_GRAIN 1500.0
#define SKIN_PORE_H 0.00005
uniform vec4 uSkinA;
uniform vec3 uSkinFlush;
uniform vec4 uSkinFx;
uniform vec3 uSkinFx2;
#ifdef TOY_FACE
// the face's anchors (skinZones): the nose's tip (x 0, y, z, radius), an ear (|x|, y, z, radius), a cheek (|x|, y, z, radius),
// and the lip tint of SKIN[who]
uniform vec4 uSkinNose; uniform vec4 uSkinEar; uniform vec4 uSkinCheek; uniform vec4 uSkinLip; uniform vec4 uSkinBeard;
// an eye's opening: its middle (|x|, y) and its half-width and half-height; a nostril's hollow: its middle (|x|, y, z), its radii
uniform vec4 uSkinEye; uniform vec3 uNostrilC; uniform vec3 uNostrilR;
#endif
#ifdef TOY_HAND
// a hand's joints (the knuckles, the middle and end joints, the thumb's two; hand space, x × the hand's side) and its tips
uniform vec3 uHandJ[14]; uniform vec3 uHandTip[5]; uniform float uHandSide;
#endif
// this light's shadow edge tint, its light before its shadow (what comes through thin flesh), how thin the flesh here
// is (0..1), the scatter's reach here, how oily (0..1)
vec3 toyPen = vec3(1.0);
vec3 toyThru = vec3(0.0);
float toyThin = 0.0;
float toyScatK = 1.0;
float toyOil = 0.0;
// 1 off an eye's opening, 0 right round it (SKIN_LID_CLEAR); 1 inside a nostril's hollow
float toyLidF = 1.0;
float toyNostril = 0.0;
float toyRimMatt = 0.0;
// (look-dev, &toydbg=8: the zones as data: flush red, oil green, cool blue; &toydbg=9: thin flesh)
vec3 toyZoneDbg = vec3(0.0);
// (LIP_COOL) a cool highlight comes back warm-white at its own brightness, by k
vec3 toyWarmSpec(vec3 s, float k) {
  float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
  float c = clamp((s.b - s.r) / max(l, 1e-4), 0.0, 1.0);
  return mix(s, l * vec3(1.06, 0.98, 0.9), k * c);
}
vec3 toyPenumbra(float s) { return mix(vec3(1.0), pow(vec3(max(s, 1e-3)), SKIN_PENUMBRA - 1.0), uSkinFx.x); }
#endif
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
#define MOUTH_IN_REACH 0.058
#define MOUTH_IN_SEAL 0.8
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
// (anim-r3) the skin's lips: how much darker by the line where they meet, over what distance (head units × the face's k),
// and how much lighter the lower lip's middle
// (0.12 over 0.003: at 0.3 over 0.0065, the whole height of a thin lip, the lips went a dark maroon mass round a small
// opening, "dark lipstick or a hole", the director's review 3, 01 at 41)
#define LIP_INNER 0.12
#define LIP_INNER_W 0.003
#define LIP_LOWER_MID 0.12
// a sealed pucker's lips on the skin's lips: this much more of the tint, this much darker (the toy's LIP_PURSE 0.35 and
// LIP_PURSE_DEEPEN 0.1 made a pucker a dark ring)
#define LIP_PURSE2 0.08
#define LIP_PURSE2_DEEPEN 0.02
// the upper lip a shade deeper than the lower; fine upright creases at close range (depth, lines per rest unit)
#define LIP_UPPER 0.95
#define SKIN_CORNER 0.45
#define LIP_CREASE_H 0.00003
#define LIP_CREASE_GRAIN 1100.0
// the shadow where stubble grows: the skin's colour × this (cooler, darker), at SKIN[who].beard × FACE.stubble
#define SKIN_BEARD_TINT vec3(0.66, 0.74, 0.84)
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
#ifdef TOY_LID
varying vec3 vToyFwd;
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
#ifdef TOY_LID
// (the eye's forward axis in view space: the lid shells' own +z)
vToyFwd = normalMatrix * vec3(0.0, 0.0, 1.0);
#endif
`;

/** the colour step: occlusion into albedo, speckle, the face */
const FRAG_COLOR = /* glsl */ `
#ifdef TOY_AO
  toyAO = vAO;
#ifdef TOY_SKIN
  // SKIN_NECK_AO: the neck and the bust under it (the neck's mark on toyShade, sculpt.ts bustGeo) give back this share of
  // their baked occlusion: the two meshes' bakes differ where they cross, and the bust's, under the tee and the cardigan,
  // came out a deeper orange with a hard edge across the base of June's neck (the integration check, 05 at 36, 19 at 54)
  toyAO = mix(toyAO, 1.0, SKIN_NECK_AO * step(1.5, vToyShade));
#endif
#endif
#if defined(TOY_SKIN) && defined(TOY_FACE)
  {
    // SKIN_SOCKET_LIFT: the baked occlusion round the eyes and at the nose's root gives back this share (the brow, the
    // lids' fold and the nose's side occlude the sockets: with the tighter key they read as dark hollows, Felix's frown at
    // 16 31 "menacing", the director's review 2); SKIN_LID_AO_LIFT right round an opening (the lid shells carry no such
    // occlusion: a paler crescent beside the face's, June's laugh at 19 51)
    vec2 toyEo = (vec2(abs(vRest.x), vRest.y) - uSkinEye.xy) / uSkinEye.zw;
    toyLidF = smoothstep(SKIN_LID_CLEAR.x, SKIN_LID_CLEAR.y, length(toyEo));
    toyRimMatt = SKIN_RIM_MATT * (1.0 - smoothstep(1.1, 1.7, length(toyEo))) * uSkinFx.w;
    float toySock = (1.0 - smoothstep(1.7, 3.2, length(toyEo * vec2(0.8, 1.0)))) * smoothstep(0.0, 0.04, vRest.z);
    toyAO = mix(toyAO, 1.0, max(SKIN_SOCKET_LIFT * toySock, SKIN_LID_AO_LIFT * (1.0 - toyLidF)) * uSkinFx.z);
    // SKIN_NOSTRIL: inside a nostril's hollow (uNostrilC, uNostrilR: sculpt-face.ts HEAD2.nose.nostril) the skin is dark
    // and takes almost none of the key, the fill or a highlight: its far wall, facing the lens, lit as open skin, was a
    // bright speck under the nose's tip (01 at 41, 19 at 51)
    // (wide and soft, SKIN_NOSTRIL_REACH in the hollow's radii: the hollow is carved with a blend, and its lit far wall
    // showed a little outside its ellipsoid; the fade round it reads as the nostril's own soft shade)
    float toyNd = length((vec3(abs(vRest.x), vRest.y, vRest.z) - uNostrilC) / uNostrilR);
    toyNostril = 1.0 - smoothstep(SKIN_NOSTRIL_REACH.x, SKIN_NOSTRIL_REACH.y, toyNd);
  }
#endif
#if defined(TOY_LID2) && defined(TOY_SKIN)
  // r3:face3 A HEAD2 LID SHELL IS THE SKIN ROUND ITS OPENING (the last of the goggles: a lowered lid read as a paler, pinker
  // oval, 01 at 60 in 9:16). Two things the face's skin has right at the opening's edge and the shell had not: its baked
  // occlusion (lifted there by SKIN_LID_AO_LIFT to about LID_AO: the shells bake none, so they took the whole ambient light,
  // untinted) and the rim's matt (SKIN_RIM_MATT: the shells kept the skin's full sheen and highlights, a pale veil)
  toyAO = min(toyAO, LID_AO);
  toyRimMatt = SKIN_RIM_MATT * uSkinFx.w;
#endif
#ifdef TOY_AO
#ifdef TOY_SKIN
  // (SKIN_AO_TINT: a crease in skin goes warm red-brown, never grey)
  diffuseColor.rgb *= pow(vec3(mix(1.0, toyAO, toyAOAlb)), mix(vec3(1.0), SKIN_AO_TINT, uSkinFx.x));
#else
  diffuseColor.rgb *= mix(1.0, toyAO, toyAOAlb);
#endif
#endif
#ifdef TOY_SKIN
  {
    // SKIN_MOTTLE: a slow drift of hue over all skin (warmer, cooler), a few percent
    float mo = toyNoise(vRest * SKIN_MOTTLE_GRAIN) - 0.5 + 0.5 * (toyNoise(vRest * SKIN_MOTTLE_GRAIN * 2.3 + 7.1) - 0.5);
    diffuseColor.rgb *= 1.0 + SKIN_MOTTLE * uSkinFx.z * mo * vec3(1.0, -0.5, -1.0);
  }
#ifdef TOY_HAND
  {
    // A HAND (hand space; x × the side): flushed knuckles and joints on its back, flushed fingertips, a lighter pinker
    // palm; the fingers and the thumb are thin flesh (a lamp behind them comes through)
    vec3 hp = vec3(vRest.x * uHandSide, vRest.y, vRest.z);
    float back = smoothstep(-0.35, 0.45, normalize(vRestN).y);
    float kn = 0.0;
    for (int i = 0; i < 14; i++) { vec3 d = hp - uHandJ[i]; kn += exp(-dot(d, d) / (0.0052 * 0.0052)); }
    float tp = 0.0;
    for (int i = 0; i < 5; i++) { vec3 d = hp - uHandTip[i]; tp += exp(-dot(d, d) / (0.0078 * 0.0078)); }
    float fl = clamp(SKIN_FLUSH_KNUCKLE * min(kn, 1.0) * back + SKIN_FLUSH_TIP * min(tp, 1.0), 0.0, 1.0) * uSkinA.x * uSkinFx.z;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uSkinFlush, fl);
    diffuseColor.rgb *= mix(vec3(1.0), SKIN_PALM, (1.0 - back) * uSkinFx.z);
    // (the fingers start at the knuckle line, uHandJ[0].z about; the thumb is the flesh near its two joints and its tip)
    float thumbD = min(min(length(hp - uHandJ[12]), length(hp - uHandJ[13])), length(hp - uHandTip[4]));
    toyThin = max(smoothstep(uHandJ[0].z - 0.006, uHandJ[0].z + 0.012, hp.z), 1.0 - smoothstep(0.008, 0.016, thumbD)) * 0.5;
    toyScatK = 1.0 + SKIN_SCATTER_THIN * toyThin;
    toyZoneDbg = vec3(fl, 0.0, 0.0);
  }
#endif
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
#ifdef TOY_TEETH
  {
    // THE TEETH (uMouthGeo: the lip line's height, the face's k, the mouth's half-width, its front z): the upper lip's soft
    // shadow toward the gum (TEETH_LIP_SHADE: from, to in head units / k in from the biting edge, how dark), the row going into the
    // mouth's dark toward its ends (TEETH_SIDE: from, to in half-widths, how dark), and the biting edge a little
    // translucent (TEETH_EDGE: its width / k, its tint)
    float ty = (vRest.y - uMouthGeo.x) / uMouthGeo.y;
    float side = smoothstep(TEETH_SIDE.x, TEETH_SIDE.y, abs(vRest.x) / uMouthGeo.z);
    float upper = step(uTeethEdge.x - 0.0002, ty);
    // (de: how far into the tooth from its biting edge: the edge is the lightest, the shade grows toward the gum. Measured
    // off the lip line it darkened the edge itself once the teeth sat lower, TEETH_LOW, and an open mouth's teeth went
    // brown: the mouth read as one dark shape, the director's review 3, 01 at 41)
    float de = mix(uTeethEdge.y - ty, ty - uTeethEdge.x, upper);
    float gum = smoothstep(TEETH_LIP_SHADE.x, TEETH_LIP_SHADE.y, de);
    float edge = 1.0 - smoothstep(0.0, TEETH_EDGE_W, de);
    diffuseColor.rgb *= mix(vec3(1.0), TEETH_SHADE_COL, clamp(gum * TEETH_LIP_SHADE.z + side * TEETH_SIDE.z, 0.0, 1.0));
    diffuseColor.rgb *= mix(vec3(1.0), TEETH_EDGE_COL, edge);
  }
#endif
#ifdef TOY_TONGUE
  {
    // THE TONGUE: deeper toward its root, a faint groove down its middle
    float tb = smoothstep(uMouthGeo.w - 0.012 * uMouthGeo.y, uMouthGeo.w - 0.04 * uMouthGeo.y, vRest.z);
    diffuseColor.rgb *= mix(vec3(1.0), TONGUE_ROOT_COL, tb);
    float gx = vRest.x / (0.0018 * uMouthGeo.y);
    diffuseColor.rgb *= 1.0 - TONGUE_GROOVE * exp(-gx * gx) * smoothstep(0.2, 0.7, normalize(vRestN).y);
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
#ifdef TOY_SKIN
    // (the painted blush gives way to the zones, uSkinFx.z)
    bl *= 1.0 - uSkinFx.z;
#endif
    diffuseColor.rgb = mix(diffuseColor.rgb, uBlushCol, bl);
#ifdef TOY_SKIN
    float fk = uBrowGeo.w;
    {
      // THE FACE'S ZONES (rest space, keyed to the face's anchors: skinZones). Flushed: the cheeks, the nose's tip and
      // wings, the ears, a little on the chin. Cooler: under the eyes, the jaw. Lighter: the forehead. Oily (the tight
      // highlight): the nose's bridge and tip, the forehead's middle, the cheekbones, the chin. Thin: the ears, the nose
      float ax = abs(vRest.x);
      float faceF = smoothstep(-0.01, 0.045, vRest.z);
      // (SKIN_LID_CLEAR: no zone on the skin right round an eye's opening)
      float lidF = toyLidF;
      vec3 dck = (vec3(ax, vRest.y, vRest.z) - uSkinCheek.xyz) / (uSkinCheek.w * vec3(1.0, 0.8, 1.6));
      float cheek = exp(-dot(dck, dck)) * faceF;
      vec3 dns = (vRest - uSkinNose.xyz) / (uSkinNose.w * vec3(1.3, 1.0, 1.1));
      float nose = exp(-dot(dns, dns));
      vec2 dey = (vRest.yz - uSkinEar.yz) / (uSkinEar.w * vec2(1.0, 0.72));
      float ear = smoothstep(uSkinEar.x - 0.5 * uSkinEar.w, uSkinEar.x - 0.1 * uSkinEar.w, ax) * (1.0 - smoothstep(0.95, 1.5, length(dey)));
      vec2 dch = (vRest.xy - vec2(0.0, uMouthLine.x - 0.03 * fk)) / (vec2(0.022, 0.014) * fk);
      float chin = exp(-dot(dch, dch)) * faceF;
      // (under the eye: a soft crescent below the lower lid)
      vec2 due = (vec2(ax, vRest.y) - vec2(uSkinEye.x, uSkinEye.y - 1.75 * uSkinEye.w)) / (uSkinEye.zw * vec2(1.0, 0.5));
      float under = exp(-dot(due, due)) * faceF;
      float jawZ = (1.0 - smoothstep(uMouthLine.x - 0.02 * fk, uMouthLine.x + 0.012 * fk, vRest.y - 0.25 * ax)) * smoothstep(-0.03, 0.03, vRest.z);
      float fore = smoothstep(uBrowGeo.y + 0.008 * fk, uBrowGeo.y + 0.03 * fk, vRest.y) * faceF;
      float flush = clamp(SKIN_FLUSH_CHEEK * cheek + SKIN_FLUSH_NOSE * nose + SKIN_FLUSH_EAR * ear + SKIN_FLUSH_CHIN * chin, 0.0, 1.0) * uSkinA.x * uSkinFx.z * lidF;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uSkinFlush, flush);
      float co = clamp(SKIN_COOL_UNDER * under + SKIN_COOL_JAW * jawZ * (1.0 - chin), 0.0, 1.0) * uSkinA.y * uSkinFx.z * lidF;
      vec3 grey = vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, grey, 0.45) * SKIN_COOL_TINT, co);
      diffuseColor.rgb *= 1.0 + SKIN_FOREHEAD * fore * (1.0 - smoothstep(0.05 * fk, 0.1 * fk, ax)) * uSkinFx.z;
      float bridge = (1.0 - smoothstep(0.005 * fk, 0.015 * fk, ax)) * smoothstep(uSkinNose.y - 1.2 * uSkinNose.w, uSkinNose.y, vRest.y) * (1.0 - smoothstep(uSkinEye.y, uSkinEye.y + 0.03 * fk, vRest.y));
      // (the forehead's oil: a soft band over the brows, on the middle, well under the hairline)
      float foreO = (1.0 - smoothstep(0.02 * fk, 0.06 * fk, ax)) * smoothstep(uBrowGeo.y + 0.006 * fk, uBrowGeo.y + 0.02 * fk, vRest.y) * (1.0 - smoothstep(uBrowGeo.y + 0.026 * fk, uBrowGeo.y + 0.05 * fk, vRest.y)) * faceF;
      vec2 dcb = (vec2(ax, vRest.y) - vec2(uSkinEye.x + 0.5 * uSkinEye.z, uSkinEye.y - 2.3 * uSkinEye.w)) / (uSkinEye.zw * vec2(1.2, 0.8));
      float cheekbone = exp(-dot(dcb, dcb));
      toyOil = clamp(bridge + 0.8 * nose + 0.35 * foreO + 0.55 * cheekbone + 0.3 * chin, 0.0, 1.0) * faceF * lidF;
      toyThin = max(0.8 * ear, 0.3 * nose) * (1.0 - toyNostril);
      toyScatK = 1.0 + SKIN_SCATTER_THIN * toyThin;
      diffuseColor.rgb *= mix(vec3(1.0), SKIN_NOSTRIL_COL, toyNostril);
      toyOil *= 1.0 - toyNostril;
      toyZoneDbg = vec3(flush, toyOil, co);
    }
#endif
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
#ifdef TOY_SKIN
      // (the shadow where the stubble grows, cooler and darker, uSkinBeard.x; the painted dots only at uSkinBeard.y: the
      // hairs themselves are r3-hair's)
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * SKIN_BEARD_TINT, st * uSkinBeard.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, uStubbleCol, st * (0.3 + 0.22 * dots) * uSkinBeard.y);
#else
      diffuseColor.rgb = mix(diffuseColor.rgb, uStubbleCol, st * (0.3 + 0.22 * dots));
#endif
    }
    // the lips' tint (the sculpted lips, sculpt-face.ts) and a wetter sheen on them
    // (deeper and warmer than the skin, never lighter: LIP_MIN of the tint at least, then LIP_DEEPEN darker; the gloss soft)
    float lipW = clamp(vLipC, 0.0, 1.0);
    // (a sealed pucker's lips are pursed and deeper in colour, LIP_PURSE × uMouthLine.w: an OO is a lip-coloured ring round
    // its hole, not a skin-coloured nub, critic r13)
    float lipT = clamp(uLipAmt * MOUTH_IN_LIP + LIP_MIN + LIP_PURSE * uMouthLine.w, 0.0, 1.0);
#ifdef TOY_SKIN
    {
      // THE LIPS (SKIN[who].lip, uSkinLip): their own colour, deeper toward the line where they meet (LIP_INNER over
      // LIP_INNER_W), a little lighter on the lower lip's middle (LIP_LOWER_MID); the lower lip takes the moist highlight
      float lxl = vRest.x / uMouthLine.z;
      float dline = vRest.y - (uMouthLine.x + uMouthLine.y * lxl * lxl);
      float inner = 1.0 - smoothstep(0.0, LIP_INNER_W * fk, abs(dline));
      float lower = 1.0 - smoothstep(-0.002 * fk, 0.001 * fk, dline);
      vec3 lc = uSkinLip.rgb * (1.0 - LIP_INNER * inner) * (1.0 + LIP_LOWER_MID * lower * (1.0 - smoothstep(0.15, 0.75, abs(lxl))) * (1.0 - inner)) * mix(LIP_UPPER, 1.0, lower);
      float la = clamp(uSkinLip.w + LIP_PURSE2 * uMouthLine.w, 0.0, 1.0);
      vec3 oldLip = mix(diffuseColor.rgb, uLip, lipW * lipT) * (1.0 - (LIP_DEEPEN + LIP_PURSE_DEEPEN * uMouthLine.w) * lipW);
      vec3 newLip = mix(diffuseColor.rgb, lc, smoothstep(0.0, 0.7, lipW) * la) * (1.0 - LIP_PURSE2_DEEPEN * uMouthLine.w * lipW);
      diffuseColor.rgb = mix(oldLip, newLip, uSkinFx2.y);
      toyLipGloss = lipW * mix(LIP_GLOSS, 0.45 + 0.55 * lower, uSkinFx2.y);
    }
#else
    diffuseColor.rgb = mix(diffuseColor.rgb, uLip, lipW * lipT) * (1.0 - (LIP_DEEPEN + LIP_PURSE_DEEPEN * uMouthLine.w) * lipW);
    toyLipGloss = lipW * LIP_GLOSS;
#endif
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
#ifdef TOY_SKIN
      // (on the skin's lips the corners' shade at SKIN_CORNER of the toy's: with it whole, the corners joined the line and
      // the inside into one dark shape)
      corner *= mix(1.0, SKIN_CORNER, uSkinFx2.y);
#endif
      diffuseColor.rgb *= (1.0 - MOUTH_LINE_DARK * crease) * (1.0 - MOUTH_CORNER_DARK * corner);
    }
#ifdef TOY_MOUTH_IN
    if (true) {
#else
    if (!gl_FrontFacing) {
#endif
      // THE MOUTH'S INSIDE: the head's inside seen through the parted lips, a wet dark red by the lips going to near black
      float dm = length((vRest - vec3(uMouthC.x, uMouthC.y - 0.004, uMouthC.z - 0.004)) * vec3(0.6, 1.0, 1.0));
      // (the falloff runs the bag's whole depth, MOUTH_IN_REACH: its near walls and floor a dark warm red, its back near black)
      diffuseColor.rgb = mix(MOUTH_IN_NEAR, MOUTH_IN_DEEP, sqrt(smoothstep(0.003, MOUTH_IN_REACH, dm)));
      // (MOUTH_IN_SEAL: through a sealed pucker's small hole the inside is near black, not the near walls' brown, r3-lips)
      diffuseColor.rgb *= 1.0 - MOUTH_IN_SEAL * uMouthLine.w;
      toyMouthIn = 1.0;
      toyInside = 1.0;
#ifdef TOY_SKIN
      toyThin = 0.0;
      toyOil = 0.0;
      toyScatK = 1.0;
#endif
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
        rim *= 1.0 - MOUTH_IN_SEAL * uMouthLine.w;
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
#ifdef TOY_SKIN
    {
      // SKIN_PORE: fine dimples, at close range only (gone once a cell nears a pixel: wides stay clean, no glitter)
      float pf = 1.0 - smoothstep(0.4, 1.0, fwidth(vRest.x * SKIN_PORE_GRAIN) + fwidth(vRest.y * SKIN_PORE_GRAIN));
      float pn = toyNoise(vRest * SKIN_PORE_GRAIN);
      h -= SKIN_PORE_H * smoothstep(0.55, 0.25, pn) * pf * uSkinA.w * uSkinFx2.x * (1.0 - toyMouthIn);
    }
#endif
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
#ifdef TOY_TONGUE
    // (the tongue's fine grain, at close range only)
    h += (toyNoise(vRest * 2000.0) - 0.5) * 0.00006 * (1.0 - smoothstep(0.4, 1.0, fwidth(vRest.x * 2000.0) + fwidth(vRest.y * 2000.0)));
#endif
#ifdef TOY_FACE
#ifdef TOY_SKIN
    {
      // the lips' fine upright creases (LIP_CREASE), at close range only
      float cf = 1.0 - smoothstep(0.4, 1.0, fwidth(vRest.x * LIP_CREASE_GRAIN));
      float cn = toyNoise(vec3(vRest.x * LIP_CREASE_GRAIN, vRest.y * LIP_CREASE_GRAIN * 0.08, 3.7));
      h -= LIP_CREASE_H * clamp(vLipC, 0.0, 1.0) * smoothstep(0.45, 0.15, cn) * cf * uSkinFx2.y * (1.0 - toyMouthIn);
    }
#endif
    h -= toyBevel * 0.0011;
#ifndef TOY_MOUTH_IN
    h += toyWrinkles(vRest);
#endif
#endif
#ifdef TOY_LID
    normal = normalize(mix(normal, normalize(vToyFwd), LID_FLAT));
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
	#ifdef TOY_SKIN
	{
		// THE SKIN'S DIFFUSION (SKIN_SCATTER): the light wraps past the terminator, red furthest; a cast shadow's edge
		// takes the penumbra's tint (toyPen, this light's)
		vec3 toyWv = SKIN_SCATTER * toyScatK;
		vec3 toyDv = pow( saturate( ( toyNdl + toyWv ) / ( 1.0 + toyWv ) ), 1.0 + 0.5 * toyWv );
		toyExtra = mix( toyExtra, ( toyDv * toyPen - dotNL ) * directLight.color, uSkinFx.x );
		// SKIN_THRU: a lamp behind thin flesh comes through it (toyThru: its light where nothing thicker is in the way)
		float toyBk = saturate( - toyNdl * SKIN_THRU_WRAP.x + SKIN_THRU_WRAP.y );
		toyExtra += SKIN_THRU * uSkinFx.y * toyThin * toyBk * toyBk * toyThru * SKIN_THRU_COL;
	}
	#endif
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

/**
 * the skin's lights loop (three's lights_fragment_begin, patched): before each lamp is shaded, toyThru takes its light
 * before its shadow × the same shadow map read SKIN_THRU_BIAS nearer the lamp (so the flesh's own thickness doesn't
 * shadow it, but the head between a far ear and the lamp does), and toyPen its shadow edge's tint (SKIN_PENUMBRA).
 * SKIN_THRU_BIAS is in the shadow map's depth units: about 2.5 cm for the pendant at a metre and for the moon
 */
const SKIN_THRU_BIAS = 0.002;
const LIGHTS_BEGIN_SKIN = THREE.ShaderChunk.lights_fragment_begin
  .replace(/(get(?:Point|Spot|Directional)LightInfo\( [^;]+;)/g, '$1\n\t\ttoyThru = directLight.color; toyPen = vec3( 1.0 );')
  .replace(
    /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( (\w+)\[ i \], (\w+)\.shadowMapSize, \2\.shadowIntensity, \2\.shadowBias, \2\.shadowRadius, (\w+)\[ i \] \) : 1\.0;/g,
    (_m, map: string, sh: string, coord: string) => `{
			float toyS = ( directLight.visible && receiveShadow ) ? getShadow( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias, ${sh}.shadowRadius, ${coord}[ i ] ) : 1.0;
			toyThru *= ( directLight.visible && receiveShadow ) ? getShadow( ${map}[ i ], ${sh}.shadowMapSize, ${sh}.shadowIntensity, ${sh}.shadowBias - ${SKIN_THRU_BIAS.toFixed(5)}, ${sh}.shadowRadius, ${coord}[ i ] ) : 1.0;
			toyPen = toyPenumbra( toyS );
			directLight.color *= toyS;
		}`,
  );
if (!LIGHTS_BEGIN_SKIN.includes('toyPenumbra( toyS )') || !LIGHTS_BEGIN_SKIN.includes('toyThru = directLight.color')) console.warn('[look-toy] the skin\'s lights patch did not apply');

/**
 * marks a skin material as a lid shell (face.ts lidM): TOY_LID, LID_FLAT. Call it once, right after the material is made
 * (before its first draw)
 */
export function asLid(m: THREE.MeshPhysicalMaterial, head2 = false) {
  // (r3:face3 TOY_LID2: a HEAD2 head's shell, flush in the skin's opening, takes the occlusion and the matt of the skin at its edge, LID_AO)
  m.defines = { ...(m.defines ?? {}), TOY_LID: '', ...(head2 ? { TOY_LID2: '' } : {}) };
  const prev = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${prev()}-lid${head2 ? '2' : ''}`;
  m.needsUpdate = true;
  return m;
}

/** the teeth's and the tongue's uniforms: the mouth's frame (sculpt-face.ts mouthFrame) and the teeth's edges */
function mouthUniforms(o: VinylOpts) {
  const M = mouthFrame(o.who ?? 'june');
  return {
    // the lip line's height, the face's k, the mouth's half-width, the mouth's front z
    uMouthGeo: { value: new THREE.Vector4(M.mY, M.k, M.hw, M.mZ) },
    // the upper teeth's biting edge and the lower teeth's (head units / k off the lip line: sculpt-face.ts TEETH)
    uTeethEdge: { value: new THREE.Vector2(TEETH.edgeU, TEETH.edgeD) },
  };
}

/** the skin's uniforms: SKIN[who]'s numbers, the face's anchors (with `face`), a hand's joints (with `hand`) */
function skinUniforms(o: VinylOpts, spec: SkinSpec | null) {
  const fx = SKIN_FX;
  const u: Record<string, { value: unknown }> = {
    // flush, cool, oil, pores
    uSkinA: { value: new THREE.Vector4(spec?.flush ?? 0.8, spec?.cool ?? 0.8, spec?.oil ?? 1, 1) },
    // the flush on the skin's own colour (linear, per channel): a peach: redder, a little deeper
    uSkinFlush: { value: new THREE.Vector3(1.09, 0.74, 0.67) },
    uSkinFx: { value: new THREE.Vector4(fx.scatter, fx.thru, fx.zones, fx.oil) },
    uSkinFx2: { value: new THREE.Vector3(fx.pores, fx.lips, 0) },
  };
  if (o.face) {
    const id = o.who;
    const F = id ? FACE[id] : FACE.june;
    const A = faceAnchors(id ?? 'june');
    const lip = new THREE.Color(spec?.lip ?? F.lip);
    // (an eye's opening: a human head's almond, sculpt-face.ts HEAD2.eye, in ball radii; the toy's round eye, most of its ball)
    const E2 = id ? HEAD2[id]?.eye : undefined;
    const N2 = id ? HEAD2[id]?.nose.nostril : undefined;
    const eyeHW = F.eye.r * (E2 ? (E2.in + E2.out) / 2 : 0.85), eyeHH = F.eye.r * (E2 ? (E2.up + E2.down) / 2 : 0.85);
    Object.assign(u, {
      uSkinEye: { value: new THREE.Vector4(A.eyeL[0], A.eyeL[1], eyeHW, eyeHH) },
      // (a nostril's hollow, off the nose's tip: a human head's; none on the toy's button)
      uNostrilC: { value: N2 ? new THREE.Vector3(N2.c[0], A.nose[1] + N2.c[1], A.nose[2] + N2.c[2]) : new THREE.Vector3(0, -10, 0) },
      uNostrilR: { value: N2 ? new THREE.Vector3(N2.r[0], N2.r[1], N2.r[2]) : new THREE.Vector3(1e-3, 1e-3, 1e-3) },
      // the nose's tip (on the middle line), its radius (the flush's reach)
      uSkinNose: { value: new THREE.Vector4(0, A.nose[1], A.nose[2], F.nose.r[0] * 1.7) },
      // an ear: its centre and its height's radius
      uSkinEar: { value: new THREE.Vector4(F.ear.c[0], F.ear.c[1], F.ear.c[2], F.ear.r[1]) },
      // a cheek: the cheek's own centre brought to the surface and a little out and down from the eye, its reach
      uSkinCheek: { value: new THREE.Vector4(F.cheek.c[0] + 0.014, F.cheek.c[1] + 0.002, F.cheek.c[2] + F.cheek.r[2] * 0.6, 0.034) },
      uSkinLip: { value: new THREE.Vector4(lip.r, lip.g, lip.b, spec?.lipAmt ?? 0.5) },
      // the beard's shadow (× FACE.stubble) and the old painted dots' share
      uSkinBeard: { value: new THREE.Vector4(spec ? spec.beard : 0, spec ? spec.beardDots : 1, 0, 0) },
    });
  }
  if (o.hand) {
    const J = handBindJoints();
    const caps = bindCapsules();
    // (the four fingers' three joints each, then the thumb's middle and end joints: HAND_BONES 1..12, 14, 15)
    const joints = [...J.slice(1, 13), J[14], J[15]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    // (each digit's tip: the far end of its last capsule: bones 3, 6, 9, 12, 15)
    const tips = [3, 6, 9, 12, 15].map((b) => caps.filter((c) => c.bone === b).pop()!.b.clone());
    Object.assign(u, { uHandJ: { value: joints }, uHandTip: { value: tips }, uHandSide: { value: o.hand } });
  }
  return u;
}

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
  if (medium === 'skin' && o.hand) defines.TOY_HAND = '';
  if (medium === 'teeth') defines.TOY_TEETH = '';
  if (medium === 'tongue') defines.TOY_TONGUE = '';
  if (o.face && o.mouthIn) defines.TOY_MOUTH_IN = '';
  if (o.warmLit && medium !== 'skin') defines.TOY_WARMLIT = '';
  if (medium === 'knit' && !o.knitAttr) defines.TOY_KNIT_NOATTR = '';
  const isSkin = medium === 'skin';
  const spec = isSkin && o.who ? SKIN[o.who] : null;
  if (isSkin && spec && SKIN_FX.tone > 0) {
    // (SKIN[who].tone over rig.ts FACE.skin, as a re-tint: a skin handed a shade of the face's colour keeps its shade)
    const from = new THREE.Color(FACE[o.who!].skin);
    const to = new THREE.Color(spec.tone);
    m.color.setRGB(m.color.r * THREE.MathUtils.lerp(1, to.r / from.r, SKIN_FX.tone), m.color.g * THREE.MathUtils.lerp(1, to.g / from.g, SKIN_FX.tone), m.color.b * THREE.MathUtils.lerp(1, to.b / from.b, SKIN_FX.tone));
    if (o.sheenColor === undefined) m.sheenColor.copy(m.color).multiplyScalar(0.85);
  }
  if (isSkin && SKIN_FX.oil > 0) {
    // (SKIN_BASE: the skin's broad sheen: a rougher base lobe than the vinyl's and a skin's reflectance (F0 0.03, not a
    // plastic's 0.04): on the human head's tighter forms the vinyl's lobe drew a hard white streak down the nose's side)
    m.roughness = Math.max(m.roughness, SKIN_BASE.rough);
    m.specularIntensity = SKIN_BASE.spec;
  }
  const uniforms = {
    toyWrap: { value: o.wrap ?? 0.3 },
    toySSS: { value: new THREE.Vector3(...(o.sss ?? [0.5, 0.42, 0.38])) },
    // (no vinyl fleck on skin once it has pores)
    toySpeckle: { value: isSkin && SKIN_FX.pores > 0 ? 0 : (o.speckle ?? 0.035) },
    ...(isSkin ? skinUniforms(o, spec) : {}),
    ...(medium === 'teeth' || medium === 'tongue' ? mouthUniforms(o) : {}),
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
  // (the skin's own tone and the lights' patches don't change the program: the key is the medium and the defines)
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
      .replace('#include <lights_fragment_begin>', isSkin ? LIGHTS_BEGIN_SKIN : '#include <lights_fragment_begin>')
      .replace(
        '#include <lights_physical_fragment>',
        isSkin
          ? `#include <lights_physical_fragment>
  // THE SKIN'S OILY LOBE: the clear coat, faint off the oil zones and tighter than the base lobe; the lips' moist highlight
  // (only where the material has a coat: a skin built with coat 0 has no clearcoat fields, and writing them stopped its
  // program from compiling, so its mesh was not drawn, r3-cloth at 01 41)
  #ifdef USE_CLEARCOAT
  material.clearcoat = mix( material.clearcoat, saturate( SKIN_COAT_BASE + SKIN_COAT_OIL * uSkinA.z * toyOil + SKIN_LIP_COAT * toyLipGloss ), uSkinFx.w );
  material.clearcoatRoughness = mix( material.clearcoatRoughness, mix( SKIN_COAT_ROUGH, SKIN_LIP_ROUGH, toyLipGloss ), uSkinFx.w );
  #endif`
          : '#include <lights_physical_fragment>',
      )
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
#ifdef TOY_SKIN
    // (SKIN_GLOW_HUE: skin keeps more of its own hue under a screen's glow than other materials do: at 0.35 the lighter,
    // less saturated skin of anim-r3 went a pale pink-mauve by the laptop, 12 at 28)
    alb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, mix(0.35, SKIN_GLOW_HUE, uSkinFx.z));
#endif
#ifdef TOY_SKIN
    gw *= 1.0 - LIP_GLOW_CUT * toyLipGloss * uSkinFx2.y;
#endif
    reflectedLight.directDiffuse += toyGlowCol * alb * gw * gw * gw * (1.0 - toyMouthIn * 0.8) * (1.0 - MOUTH_INNER_GLOW * toyInner);
    // the exposure key: wrapped a little past the terminator, on the material's own colour (real light, not a veil)
    float kw = clamp(dot(normal, normalize(toyKeyDir)) * 0.7 + 0.3, 0.0, 1.0);
#ifdef TOY_SKIN
    // (SKIN_KEY_SCATTER: where the key wraps round, red reaches further and blue less: the same warm falloff as a lamp's)
    float kraw = dot(normal, normalize(toyKeyDir)) * (1.0 - mix(0.3, SKIN_KEY_WRAP, uSkinFx.x)) + mix(0.3, SKIN_KEY_WRAP, uSkinFx.x);
    vec3 kwv = clamp(vec3(kraw) + SKIN_KEY_SCATTER * uSkinFx.x * toyScatK * (1.0 - min(kraw, 1.0)), 0.0, 1.0);
    reflectedLight.directDiffuse += toyKeyCol * diffuseColor.rgb * kwv * kwv * (1.0 - toyMouthIn) * toySh * (1.0 - MOUTH_INNER_KEY * toyInner);
#else
    reflectedLight.directDiffuse += toyKeyCol * diffuseColor.rgb * kw * kw * (1.0 - toyMouthIn) * toySh * (1.0 - MOUTH_INNER_KEY * toyInner);
#endif
    float fl = clamp(dot(normal, normalize(toyFillDir)) * 0.5 + 0.5, 0.0, 1.0);
#ifdef TOY_AO
    fl *= toyAO;
#endif
    reflectedLight.directDiffuse += toyFillCol * diffuseColor.rgb * fl * fl * (1.0 - toyMouthIn) * mix(1.0, toySh, toyNeckF);
  }
#ifdef TOY_AO
#ifdef TOY_SKIN
  reflectedLight.indirectDiffuse *= pow(vec3(toyAO), mix(vec3(1.0), SKIN_AO_TINT, uSkinFx.x));
#else
  reflectedLight.indirectDiffuse *= toyAO;
#endif
  reflectedLight.indirectSpecular *= toyAO * toyAO;
#if defined(TOY_SKIN) && defined(USE_CLEARCOAT)
  clearcoatSpecularIndirect *= toyAO * toyAO;
#endif
#if defined(TOY_SKIN) && defined(USE_SHEEN)
  sheenSpecularIndirect *= toyAO;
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
#ifdef TOY_SKIN
  {
    float toyLC = LIP_COOL * min(toyLipGloss * 1.6, 1.0) * uSkinFx2.y;
    reflectedLight.directSpecular = toyWarmSpec(reflectedLight.directSpecular, toyLC);
    reflectedLight.indirectSpecular = toyWarmSpec(reflectedLight.indirectSpecular, toyLC);
#ifdef USE_CLEARCOAT
    // (LIP_ENV: the lips' moist coat mirrors the lamps, little of the whole room: a highlight, not a pale veil)
    clearcoatSpecularIndirect *= 1.0 - LIP_ENV * toyLipGloss * uSkinFx2.y;
    clearcoatSpecularDirect = toyWarmSpec(clearcoatSpecularDirect, toyLC);
    clearcoatSpecularIndirect = toyWarmSpec(clearcoatSpecularIndirect, toyLC);
#endif
  }
#endif
#ifdef TOY_SKIN
  {
    float toyNs = 1.0 - SKIN_NOSTRIL_DARK * toyNostril;
    reflectedLight.directDiffuse *= toyNs;
    reflectedLight.indirectDiffuse *= 1.0 - 0.5 * SKIN_NOSTRIL_DARK * toyNostril;
    // (and matt at an eye's rim, SKIN_RIM_MATT)
    float toyMt = (1.0 - toyNostril) * (1.0 - toyRimMatt);
    reflectedLight.directSpecular *= toyMt;
    reflectedLight.indirectSpecular *= toyMt;
#ifdef USE_CLEARCOAT
    clearcoatSpecularDirect *= toyMt;
    clearcoatSpecularIndirect *= toyMt;
#endif
#ifdef USE_SHEEN
    sheenSpecularDirect *= toyMt;
    sheenSpecularIndirect *= toyMt;
#endif
  }
#endif
#ifdef TOY_TONGUE
  // (TONGUE_SPEC: the tongue's wet highlight at a quarter: in an open mouth it read as a white blob, the brightest thing in
  // the face after the teeth; the reference's tongue is a dim red mass, r3-lips at 01 42.6)
  reflectedLight.directSpecular *= TONGUE_SPEC;
  reflectedLight.indirectSpecular *= TONGUE_SPEC;
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= TONGUE_SPEC;
  clearcoatSpecularIndirect *= TONGUE_SPEC;
#endif
#ifdef USE_SHEEN
  sheenSpecularDirect *= TONGUE_SPEC;
  sheenSpecularIndirect *= TONGUE_SPEC;
#endif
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
  // and the occlusion (g); 4 the rest normal, down (r) and forward (g) or back (b); 8 the skin's zones (flush r, oil g, cool
  // b: on the face and the hands); 9 thin flesh (r), a nostril's hollow (g), an eye's surround (b); 10 the albedo; 11 the lips' gloss (r), the coat (g), the roughness (b))
  const toyDbg = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('toydbg') ?? 0) : 0;
  if (toyDbg && ((o.face && !o.mouthIn) || (toyDbg >= 8 && isSkin))) {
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
    if (md == 3) gl_FragColor = vec4(vToyShade, toyAO, 0.0, 1.0);
#endif
    if (md == 4) gl_FragColor = vec4(max(-normalize(vRestN).y, 0.0), max(normalize(vRestN).z, 0.0), max(-normalize(vRestN).z, 0.0), 1.0);
#ifdef TOY_SKIN
    if (md == 8) gl_FragColor = vec4(toyZoneDbg * 2.0 + 0.04, 1.0);
    if (md == 9) gl_FragColor = vec4(toyThin + 0.04, toyNostril + 0.04, 1.0 - toyLidF + 0.04, 1.0);
    if (md == 10) gl_FragColor = vec4(diffuseColor.rgb, 1.0);
    if (md == 11) gl_FragColor = vec4(vec3(toyLipGloss, material.clearcoat, material.roughness), 1.0);
#endif
  }`);
    };
  }
  m.customProgramCacheKey = () => key + (o.knitAttr ? '-ka' : '') + (toyDbg && ((o.face && !o.mouthIn) || (toyDbg >= 8 && isSkin)) ? `-dbg${toyDbg}` : '');
  m.userData.id = matId++;
  return m;
}

// ====================================================================== eyes
export { eyeMaterial, type EyeLights } from './eyes.ts'; // r3:eyes (the eyeball's shader lives in eyes.ts)
