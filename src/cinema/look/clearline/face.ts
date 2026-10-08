import * as THREE from 'three';
import { srgb } from './color.ts';

/**
 * CLEAR LINE faces: every feature is a clean shape drawn in the head's own
 * fragment shader (no textures, so it stays razor-sharp at any size and every
 * parameter animates continuously).
 *
 * Face space: centimetres on the head surface. fx = the arc length around the
 * head's vertical axis (atan(x, z − cz) × R), fy = the head-local height. The
 * head's +x is the character's own LEFT; "L"/"R" below are the character's.
 *
 *   eyes     an almond opening (upper and lower lid curves), a big iris with a
 *            limbal ring and pupil, two catch-lights fixed to the key light, an
 *            optional screen catch-light (June's laptop), the upper lid's shadow,
 *            a tapered lash line (with an outer flick if `flick`), a light lower lid
 *   lids     blink (per eye), tired droop (upper lid), squint (lower lid up)
 *   brows    tapered strokes: raise, inner raise (worried), outer raise, per side
 *   mouth    a parametric shape: open, wide, round, smile, press (M/B/P),
 *            teeth, fv (lower lip under the teeth), tongue; plus the jaw drop
 *   nose     a small underside stroke (the 3D nose carries the profile)
 *   cheeks   blush
 *
 * FaceParams is what a scene engine drives; FaceSpec is the character's design.
 */

export interface FaceSpec {
  /** eye centre x (cm from the midline, on the surface), y (cm, head space) */
  eyeX: number;
  eyeY: number;
  /** eye half-width, upper and lower curve heights (cm) */
  eyeHW: number;
  eyeUp: number;
  eyeLo: number;
  /** outer corners raised (cm) */
  eyeTilt: number;
  /** iris and pupil radius (cm) */
  iris: number;
  pupil: number;
  /** lash line thickness (cm) and outer flick length (cm, 0 = none) */
  lash: number;
  flick: number;
  /** brows: inner x, outer x, base y, thickness, arch (cm) */
  browIn: number;
  browOut: number;
  browY: number;
  browTh: number;
  browArch: number;
  /** mouth centre y, half width (cm) */
  mouthY: number;
  mouthHW: number;
  /** nose underside: y, half width (cm), opacity */
  noseY: number;
  noseW: number;
  noseA: number;
  /** blush: x, y (cm), amount */
  blushX: number;
  blushY: number;
  blush: number;
  /** resting droop of the upper lids (cm): tired */
  droop: number;
  /** colours (display sRGB) */
  irisColor: string;
  sclera: string;
  ink: string;
  brow: string;
  mouthIn: string;
  tongue: string;
  teeth: string;
  blushColor: string;
  /** a rectangular screen catch-light in the iris (0 = none) */
  screenCatch: number;
  /** head surface radius for the arc projection (cm) and its axis z (m) */
  R: number;
  cz: number;
}

/** the expression state a scene engine drives (all 0 at rest) */
export interface FaceParams {
  /** viseme blend (see VISEMES / mouthFrom) */
  mouth: MouthParams;
  /** 0 open … 1 closed, per eye */
  blinkL: number;
  blinkR: number;
  /** iris offset in the eye, −1..1 (x: toward the character's left, y: up) */
  lookX: number;
  lookY: number;
  /** extra upper-lid droop (cm, + tired) and lower-lid squint (0..1, + happy/laughing) */
  droop: number;
  squint: number;
  /** brows (cm): raise both, inner raise (worried) / outer raise, per side */
  browL: { raise: number; inner: number; outer: number };
  browR: { raise: number; inner: number; outer: number };
  /** extra blush 0..1 */
  blush: number;
}

export interface MouthParams {
  /** jaw opening 0..1 */
  open: number;
  /** stretched wide 0..1 (E) */
  wide: number;
  /** rounded/puckered 0..1 (O, U) */
  round: number;
  /** corners up 0..1 (smile; with open: a laugh) */
  smile: number;
  /** lips pressed 0..1 (M, B, P) */
  press: number;
  /** upper teeth showing 0..1 */
  teeth: number;
  /** lower lip tucked under the upper teeth 0..1 (F, V) */
  fv: number;
  /** tongue showing 0..1 */
  tongue: number;
}

export type Viseme = 'rest' | 'A' | 'E' | 'O' | 'U' | 'MBP' | 'FV' | 'L' | 'smile' | 'laugh';

const M = (open: number, wide: number, round: number, smile: number, press: number, teeth: number, fv: number, tongue: number): MouthParams => ({ open, wide, round, smile, press, teeth, fv, tongue });

/** mouth shapes (the closed set a lip-sync track picks from) */
export const VISEMES: Record<Viseme, MouthParams> = {
  rest: M(0, 0, 0, 0.12, 0, 0, 0, 0),
  A: M(0.85, 0.25, 0.1, 0.05, 0, 0.85, 0, 0.7),
  E: M(0.38, 0.95, 0, 0.25, 0, 1, 0, 0.15),
  O: M(0.62, 0, 0.95, 0, 0, 0.2, 0, 0.45),
  U: M(0.3, 0, 1, 0, 0, 0, 0, 0.2),
  MBP: M(0, 0, 0.1, 0, 1, 0, 0, 0),
  FV: M(0.18, 0.3, 0, 0.1, 0, 1, 1, 0),
  L: M(0.45, 0.35, 0.15, 0.1, 0, 0.9, 0, 1),
  smile: M(0.05, 0.4, 0, 1, 0, 0.3, 0, 0),
  laugh: M(0.8, 0.55, 0, 1, 0, 1, 0, 0.75),
};

/** weighted sum of mouth shapes: [[viseme, weight], …] (weights need not sum to 1) */
export function mouthFrom(ws: [Viseme | MouthParams, number][]): MouthParams {
  const o = M(0, 0, 0, 0, 0, 0, 0, 0);
  let tot = 0;
  for (const [v, w] of ws) tot += w;
  if (tot <= 1e-6) return { ...VISEMES.rest };
  for (const [v, w] of ws) {
    const p = typeof v === 'string' ? VISEMES[v] : v;
    const k = w / tot;
    (Object.keys(o) as (keyof MouthParams)[]).forEach((key) => (o[key] += p[key] * k));
  }
  return o;
}

export const restFace = (): FaceParams => ({
  mouth: { ...VISEMES.rest },
  blinkL: 0,
  blinkR: 0,
  lookX: 0,
  lookY: 0,
  droop: 0,
  squint: 0,
  browL: { raise: 0, inner: 0, outer: 0 },
  browR: { raise: 0, inner: 0, outer: 0 },
  blush: 0,
});

export type FaceUniforms = Record<string, THREE.IUniform>;

export function faceUniforms(s: FaceSpec): FaceUniforms {
  return {
    uEyeA: { value: new THREE.Vector4(s.eyeX, s.eyeY, s.eyeHW, s.eyeUp) },
    uEyeB: { value: new THREE.Vector4(s.eyeLo, s.iris, s.pupil, s.eyeTilt) },
    uLook: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLids: { value: new THREE.Vector4(s.droop, 0, s.flick, s.lash) },
    uBrowL: { value: new THREE.Vector4() },
    uBrowR: { value: new THREE.Vector4() },
    uBrowShape: { value: new THREE.Vector4(s.browIn, s.browOut, s.browY, s.browTh) },
    uBrowArch: { value: s.browArch },
    uMouthA: { value: new THREE.Vector4() },
    uMouthB: { value: new THREE.Vector4() },
    uMouthShape: { value: new THREE.Vector4(s.mouthY, s.mouthHW, 0, 0) },
    uJaw: { value: 0 },
    uNose: { value: new THREE.Vector4(s.noseY, s.noseW, s.noseA, 0) },
    uBlushP: { value: new THREE.Vector4(s.blushX, s.blushY, s.blush, 0) },
    uIrisC: { value: srgb(s.irisColor) },
    uScleraC: { value: srgb(s.sclera) },
    uInkF: { value: srgb(s.ink) },
    uBrowC: { value: srgb(s.brow) },
    uMouthC: { value: srgb(s.mouthIn) },
    uTongueC: { value: srgb(s.tongue) },
    uTeethC: { value: srgb(s.teeth) },
    uBlushC: { value: srgb(s.blushColor) },
    uCatch: { value: s.screenCatch },
    uFaceR: { value: s.R },
    uFaceCz: { value: s.cz },
  };
}

/** write an expression into a head's face uniforms */
export function applyFace(u: FaceUniforms, spec: FaceSpec, p: FaceParams) {
  (u.uLook.value as THREE.Vector4).set(p.lookX, p.lookY, p.blinkL, p.blinkR);
  (u.uLids.value as THREE.Vector4).set(spec.droop + p.droop, p.squint, spec.flick, spec.lash);
  (u.uBrowL.value as THREE.Vector4).set(p.browL.raise, p.browL.inner, p.browL.outer, 0);
  (u.uBrowR.value as THREE.Vector4).set(p.browR.raise, p.browR.inner, p.browR.outer, 0);
  const m = p.mouth;
  (u.uMouthA.value as THREE.Vector4).set(m.open, m.wide, m.round, m.smile);
  (u.uMouthB.value as THREE.Vector4).set(m.press, m.teeth, m.fv, m.tongue);
  u.uJaw.value = Math.min(1, m.open * (1 - 0.6 * m.fv));
  (u.uBlushP.value as THREE.Vector4).setZ(spec.blush + p.blush);
}

export const FACE_GLSL = /* glsl */ `
#ifdef FACE
uniform vec4 uEyeA, uEyeB, uLook, uLids, uBrowL, uBrowR, uBrowShape, uMouthA, uMouthB, uMouthShape, uNose, uBlushP;
uniform float uBrowArch, uCatch, uFaceR, uFaceCz;
uniform vec3 uIrisC, uScleraC, uInkF, uBrowC, uMouthC, uTongueC, uTeethC, uBlushC;

// AA width clamped: where a curve's slope blows up (pow at an eye corner) fwidth would smear a whole column
float fcov(float sd){ float w = clamp(fwidth(sd), 1e-4, 0.18) * 0.85; return 1.0 - smoothstep(-w, w, sd); }
// a stroke of half-thickness h about a curve whose signed vertical offset is dv and slope s
float strokeSD(float dv, float slope, float h){ return abs(dv) / sqrt(1.0 + slope * slope) - h; }
float segSD(vec2 p, vec2 a, vec2 b, float ha, float hb){
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t) - mix(ha, hb, t);
}

// eye curves in the eye's own frame: u = −1 inner … +1 outer
float eyeUpper(float u, float up, float droop, float blink, float lowerY){
  float q = clamp(1.0 - u * u, 0.0, 1.0);
  float y = up * pow(q, 0.55) * (1.0 - 0.08 * u) - droop * pow(q, 0.5);
  return mix(y, lowerY + 0.02, blink);
}
float eyeLower(float u, float lo, float squint){
  float q = clamp(1.0 - u * u, 0.0, 1.0);
  return -lo * pow(q, 0.8) + squint * lo * 1.15 * pow(q, 0.7);
}

void eyeOne(float side, vec2 f, float blink, inout vec3 base, inout vec3 shade, inout vec3 inkC, inout float inkA){
  float ecx = uEyeA.x, ecy = uEyeA.y, hw = uEyeA.z, up = uEyeA.w;
  float lo = uEyeB.x, ri = uEyeB.y, rp = uEyeB.z, tilt = uEyeB.w;
  float droop = uLids.x, squint = uLids.y;
  float ax = f.x * side;
  float u = (ax - ecx) / hw;
  float v = f.y - ecy - tilt * u;
  float yl = eyeLower(u, lo, squint);
  float yu = eyeUpper(u, up, droop, blink, yl);
  float e = 0.02;
  float yuS = (eyeUpper(u + e, up, droop, blink, eyeLower(u + e, lo, squint)) - eyeUpper(u - e, up, droop, blink, eyeLower(u - e, lo, squint))) / (2.0 * e * hw) + tilt / hw;
  // the opening
  float sdOpen = max(max(v - yu, yl - v), (abs(u) - 1.0) * hw);
  float open = fcov(sdOpen) * step(blink, 0.985);
  if (open > 0.0) {
    vec3 sc = uScleraC;
    vec3 scS = mix(uScleraC, vec3(0.56, 0.6, 0.76), 0.5);
    // iris (look offset is the same direction for both eyes)
    vec2 ic = vec2(side * ecx + uLook.x * (hw - ri * 0.8), ecy + uLook.y * 0.32 - 0.1);
    vec2 d = f - ic;
    float rr = length(d);
    float iris = fcov(rr - ri);
    float pupil = fcov(rr - rp);
    float ring = 1.0 - smoothstep(ri * 0.72, ri * 0.98, rr);
    vec3 ir = mix(uIrisC * 0.55, uIrisC, ring);
    // a lighter crescent low in the iris
    ir = mix(ir, uIrisC * 1.45 + 0.04, fcov(length((d - vec2(0.0, -ri * 0.42)) / vec2(0.75, 0.42)) - ri * 0.62) * 0.55 * (1.0 - pupil));
    vec3 eyeB = mix(sc, ir, iris);
    eyeB = mix(eyeB, vec3(0.05, 0.04, 0.06), pupil);
    vec3 eyeS = mix(scS, ir * 0.62, iris);
    eyeS = mix(eyeS, vec3(0.04, 0.03, 0.05), pupil);
    // the upper lid's shadow on the eyeball
    float lidSh = fcov(-(v - (yu - 0.36 - 0.1 * up)));
    eyeB = mix(eyeB, eyeB * vec3(0.72, 0.72, 0.84), lidSh * 0.85);
    eyeS = mix(eyeS, eyeS * vec3(0.8, 0.8, 0.9), lidSh * 0.6);
    // catch-lights: fixed to the key (upper right), not mirrored
    float h1 = fcov(length(d - vec2(0.36, 0.40) * ri) - 0.30 * ri);
    float h2 = fcov(length(d - vec2(-0.34, -0.38) * ri) - 0.12 * ri);
    vec2 cq = abs(d - vec2(-0.12 * side, -0.55) * ri) - vec2(0.30, 0.12) * ri;
    float h3 = uCatch * fcov(length(max(cq, 0.0)) + min(max(cq.x, cq.y), 0.0) - 0.05 * ri);
    float hl = max(h1, h2) * iris * (1.0 - lidSh * 0.7);
    eyeB = mix(eyeB, vec3(1.0), hl);
    eyeS = mix(eyeS, vec3(0.95), hl);
    vec3 cat = vec3(0.62, 0.8, 1.0);
    eyeB = mix(eyeB, cat, h3 * iris);
    eyeS = mix(eyeS, cat, h3 * iris);
    base = mix(base, eyeB, open);
    shade = mix(shade, eyeS, open);
  }
  // the lash line along the upper lid, thicker toward the outer corner
  float lt = uLids.w * mix(0.5, 1.15, smoothstep(-1.0, 0.7, u)) * smoothstep(-1.12, -0.8, u);
  float lash = fcov(max(strokeSD(v - yu, yuS, lt * 0.5), (abs(u) - 1.04) * hw));
  // outer flick
  if (uLids.z > 0.0) {
    float uc = 0.96;
    float ylc = eyeLower(uc, lo, squint);
    vec2 a = vec2(ecx + uc * hw, ecy + tilt * uc + eyeUpper(uc, up, droop, blink, ylc));
    vec2 b = a + vec2(0.86, 0.5) * uLids.z * mix(1.0, 0.75, blink);
    lash = max(lash, fcov(segSD(vec2(ax, f.y), a, b, uLids.w * 0.55, 0.03)));
  }
  // the lower lid: a light partial line
  float lsl = (eyeLower(u + e, lo, squint) - eyeLower(u - e, lo, squint)) / (2.0 * e * hw) + tilt / hw;
  float lower = fcov(max(strokeSD(v - yl, lsl, 0.055), (abs(u) - 0.92) * hw)) * smoothstep(-0.55, 0.1, u) * 0.6 * (1.0 - blink);
  float l = max(lash, lower);
  inkC = mix(inkC, uInkF, l);
  inkA = max(inkA, l);
}

void browOne(float side, vec2 f, vec4 br, inout vec3 inkC, inout float inkA){
  float xi = uBrowShape.x, xo = uBrowShape.y, by = uBrowShape.z, th = uBrowShape.w;
  float ax = f.x * side;
  float L = xo - xi;
  float u = clamp((ax - xi) / L, 0.0, 1.0);
  float yi = by + br.x + br.y;
  float yo = by + br.x + br.z + 0.25;
  float arch = uBrowArch * (1.0 - 0.6 * clamp(br.y, 0.0, 1.0));
  float yc = mix(yi, yo, u) + arch * 4.0 * u * (1.0 - u);
  float slope = ((yo - yi) + arch * 4.0 * (1.0 - 2.0 * u)) / L;
  float h = th * 0.5 * mix(1.0, 0.42, pow(u, 0.9));
  float dx = ax - clamp(ax, xi, xo);
  float dv = (f.y - yc) / sqrt(1.0 + slope * slope);
  float sd = length(vec2(dx, dv)) - h;
  float c = fcov(sd);
  inkC = mix(inkC, uBrowC, c);
  inkA = max(inkA, c);
}

void faceShade(vec3 Lp, inout vec3 base, inout vec3 shade, inout vec3 inkC, inout float inkA){
  float R = uFaceR;
  vec2 f = vec2(atan(Lp.x, Lp.z - uFaceCz) * R, Lp.y * 100.0);
  // only the front of the head carries features
  if (Lp.z - uFaceCz < 0.0) return;
  // blush
  float bl = uBlushP.z * (1.0 - smoothstep(0.35, 1.0, length((vec2(abs(f.x), f.y) - uBlushP.xy) / vec2(1.55, 0.8))));
  base = mix(base, uBlushC, bl);
  shade = mix(shade, uBlushC * 0.7, bl * 0.6);
  // eyes (the character's left is +x)
  eyeOne(1.0, f, uLook.z, base, shade, inkC, inkA);
  eyeOne(-1.0, f, uLook.w, base, shade, inkC, inkA);
  browOne(1.0, f, uBrowL, inkC, inkA);
  browOne(-1.0, f, uBrowR, inkC, inkA);
  // nose underside
  {
    float nw = uNose.y;
    float x = f.x / nw;
    float y0 = uNose.x + 0.18 * x * x;
    float c = fcov(max(strokeSD(f.y - y0, 0.36 * x / nw, 0.06), (abs(x) - 1.0) * nw)) * uNose.z * smoothstep(1.0, 0.4, abs(x));
    inkC = mix(inkC, uInkF, c);
    inkA = max(inkA, c);
  }
  // mouth
  {
    float open = uMouthA.x, wide = uMouthA.y, rnd = uMouthA.z, smile = uMouthA.w;
    float press = uMouthB.x, teeth = uMouthB.y, fv = uMouthB.z, tongue = uMouthB.w;
    float hw = uMouthShape.y * (1.0 + 0.32 * wide - 0.42 * rnd + 0.12 * smile - 0.12 * press);
    vec2 m = f - vec2(0.0, uMouthShape.x);
    float u = m.x / hw;
    float q = clamp(1.0 - u * u, 0.0, 1.0);
    float cl = smile * 0.42 * u * u - 0.04 * (1.0 - smile) * q;
    float depth = open * 2.0 * (1.0 - 0.28 * wide) * (1.0 - 0.55 * fv);
    float topH = (0.10 + 0.28 * open * (0.35 + 0.65 * rnd)) * (1.0 - 0.7 * press) * (1.0 - 0.6 * smile * open);
    float top = cl + topH * pow(q, mix(0.95, 0.5, rnd));
    float bot = cl - depth * pow(q, mix(0.8, 0.5, rnd)) - 0.02;
    float sd = max(max(m.y - top, bot - m.y), (abs(u) - 1.0) * hw);
    float inside = fcov(sd);
    // interior: dark mouth, tongue, upper teeth (or teeth over the tucked lip for F/V)
    vec3 mc = uMouthC;
    float tg = tongue * fcov(length((m - vec2(0.0, bot + depth * 0.32)) / vec2(0.62 * hw, max(depth * 0.42, 0.05))) - 1.0);
    mc = mix(mc, uTongueC, tg);
    float th = mix(0.26 + 0.22 * open, 1.5, fv);
    float tt = teeth * fcov(-(m.y - (top - th))) ;
    mc = mix(mc, uTeethC, tt);
    base = mix(base, mc, inside);
    shade = mix(shade, mc * 0.85, inside);
    // outline (a little heavier at the corners when smiling)
    float lw = 0.085 + 0.05 * press + 0.02 * smile;
    float ol = fcov(abs(sd) - lw);
    // lower lip hint
    float lipY = bot - 0.42 - 0.12 * press - 0.25 * fv;
    float lip = fcov(max(strokeSD(m.y - lipY - 0.12 * u * u, 0.0, 0.05), abs(m.x) - hw * (0.38 + 0.2 * fv))) * (0.35 + 0.35 * press + 0.4 * fv);
    // smile creases at the corners
    float cx = hw * 1.08;
    vec2 cp = vec2(abs(m.x), m.y);
    float cr = fcov(segSD(cp, vec2(cx, cl * 1.0 + 0.32 + 0.1 * smile), vec2(cx + 0.18, cl - 0.25), 0.035, 0.05)) * smoothstep(0.45, 1.0, smile);
    float c = max(max(ol, lip * 0.8), cr);
    inkC = mix(inkC, uInkF, c);
    inkA = max(inkA, c);
  }
}
#endif
`;
