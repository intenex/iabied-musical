import * as THREE from 'three';
import type { Cinema, SubFrame } from '../cinema.ts';
import { fitText, drawFitted, withoutTextAudit as withoutAudit, type FitOptions, type FitBox, type FitResult } from '../kit/fit.ts';
import { hash, noise1 } from '../kit/anim.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { AL } from '../songs/alarm/palette.ts';
import { SHARED } from '../songs/alarm/copy.ts';

/**
 * THE FILM STOCK (No. 16 "I Don't Want to Be Alarmist", builder A; docs/storyboard-16.md › The look).
 * Every screen section (the intro's sound short, v1 … the bridge) is seen as a projected 1920s NITRATE
 * PRINT: silver grain, wear, gate weave, density flicker, a projector hot-spot and the soft rounded
 * corners of the gate, tinted by the period's dye-bath code, with stencil colour for meaning. The 3D world
 * is filmed through it (the Cinema still does real DOF and motion blur): this is the lens, never a filter
 * on a flat picture.
 *
 * HOW IT WORKS. A camera-locked overlay (two full-frame quads drawn last in the section's group): a
 * MULTIPLY pass (grain, flicker, hot-spot, gate, dark dust/scratches/hair, iris, the burn's char) and an
 * ADD pass (white dust/scratches, the cue dot, the burn's lamp and glowing edges), both in HDR before the
 * tone curve. The grade (filmGrade) never desaturates: the TINT is a per-channel gain/lift after the tone
 * curve (blacks stay black, the base takes the dye), so stencil hues survive. Gate weave turns the camera
 * a hair per film frame (call look() LAST in update, after cin.shot). All wear is a pure function of the
 * film frame (24 fps from sub.frameT), so every sub-frame of an output frame sees the same frame of film.
 *
 *   import { FilmStock, filmT, silverMat, ortho, stencilDye, Intertitle, loadFilmFonts } from '../../../heroes/al-film.ts';
 *   // setup(ctx):
 *   await loadFilmFonts();
 *   const film = new FilmStock(ctx.group, { seed: 3 });      // one per section
 *   const card = new Intertitle(ctx.group);                  // as many as you need (each on its own stage)
 *   const mat = silverMat(ctx.cin, 0.62, { rough: 0.5 });    // author in SILVER tones only
 *   const lipTone = ortho('#B0302A');                        // the tone a real colour takes on ortho stock (dark)
 *   stencilDye(needleMesh, 'reading');                       // hand-cut stencil colour, slightly off its edges
 *   // prepare(ctx, t):  card.set(ctx.cin, { style: 'fact', text: SHARED.premise.card });   (redraws only on change)
 *   // update(ctx, sub):
 *   const ft = filmT(sub, 18);                               // undercranked newsreel time (18 fps, jerky)
 *   ...pose the world at ft (newsreel) or sub.t (studio), set the camera with cin.shot(...)...
 *   card.shoot(ctx.cin, { push: 0.3 });                      // OR: the card fills the frame (on intertitle shots)
 *   film.look(ctx.cin, sub, { tint: 'sepia', cut: shotStart, cueAt: T.reelChange, iris: { r: 0.4 } });  // LAST
 *
 * FilmStock.look(cin, sub, o: FilmLook) — every amount comes from the caller (defaults in brackets):
 *   tint 'amber'|'night'|'sepia'|'rose'|'none' ['none'], tintAmt [1], tintTo + tintMix (cross-dye, e.g. amber→rose),
 *   exposure [1], contrast [1.18], halation (neutral bloom) [0.6], hotspot [1], flicker [1], weave [1],
 *   grain [1], grainSize [1], wear (scratches + dust) [1], dust [wear], scratches [wear], hair [0] (0..1, a hair
 *   caught in the gate), gate [1] (rounded corners), splices [true], cut (time of the shot's cut: a frame-line slip
 *   for 3 film frames), cueAt (time or times of a reel change: the cue dot flashes in the 6 film frames before
 *   each), iris { x, y (0..1 of frame), r (fraction of the half-diagonal; ≥1 = open), soft }, burn { p 0..1,
 *   x, y (0..1), lamp [1] } (the gate burn: blister, spreading holes with glowing edges, the white lamp; set
 *   lamp → 0 for dark), freeze (time: the film stops in the gate; grain, weave and wear hold at that frame),
 *   fade [0], seed (per section) [ctor seed], on [true] (false: the overlay hides; for live house shots),
 *   grade [true] (false: the overlay and weave only, the caller's grade stays: pushing into the house's screen).
 * filmGrade(cin, o) — only the grade part (tint, contrast, halation); FilmStock.look calls it.
 * filmT(sub | t, fps = 18) — undercranked time: the frame's time quantised to the newsreel's film frames
 *   (chosen from sub.frameT), plus the shutter offset (motion blur stays). Pose newsreel subjects with it.
 * filmFrame(t) — the projected film frame index (24 fps).
 * silver(tone) — a grey THREE.Color for a print tone 0 (black) … 1 (white); silverMat(cin, tone, o) — a
 *   standard (or physical: clearcoat/sheen) material in that tone with the environment under control.
 * ortho(colour) — the print tone (0..1) of a real-world colour on orthochromatic stock (reds dark, blues pale).
 * stencilDye(mesh, 'reading'|'flame', { density, offset, spill }) — a transparent dye copy of the mesh (child),
 *   misregistered 1–3 px per film frame, spilling a little past the edge. Give the base mesh a LIGHT silver
 *   (≈0.7) so the dye reads saturated. Rigid meshes (not skinned).
 * Intertitle(parent, { at? }) — the art-deco title card (cream on black, a double keyline with stepped corners
 *   and fan ornaments, the TT monogram), text laid out with kit/fit.ts. set(cin, spec) in prepare (redraws on
 *   change); shoot(cin, { push }) points the camera at it so it fills the frame; .mesh to place it yourself.
 *   spec: { style: 'reel'|'title'|'fact'|'dialogue'|'tiny'|'programme', text, kicker?, sub?, foot?, lines?, id? }.
 *   'reel' with { reel: 0..3 } draws SHARED.newsreel.reels[reel] (TEENY-TONE NEWS · REEL n · year · title · motto).
 * FILM_SCREEN_GLSL / filmScreenMaterial(map) — the same print as a material for the house's screen (al-house).
 */

// ---------------------------------------------------------------- constants
/** the projector's rate: wear, grain, weave and flicker step per film frame */
export const FILM_FPS = 24;
/** default undercranked newsreel rate */
export const NEWSREEL_FPS = 18;
/** the frame line slipping into view after a cut: the picture's jump per film frame after the cut (fraction of the
 *  frame's height). r1 jumped [0.045, 0.022, 0.008] on EVERY cut: a hiccup on each cut (mv-16's camera probe: a
 *  15–25 px jolt per cut); r2 keeps the cuts clean, as the user asked of every camera ("never jerky") */
export const CUT_SLIP = [0, 0, 0];
/** a splice through the gate: how far the picture jumps (design px; r1 7) and how often (per film frame × wear) */
export const SPLICE = { jump: 3, rate: 0.004 };

export type Tint = 'amber' | 'night' | 'sepia' | 'rose' | 'none';
type V3 = [number, number, number];

export interface FilmLook {
  tint?: Tint;
  tintAmt?: number;
  tintTo?: Tint;
  tintMix?: number;
  exposure?: number;
  contrast?: number;
  halation?: number;
  hotspot?: number;
  flicker?: number;
  weave?: number;
  grain?: number;
  grainSize?: number;
  wear?: number;
  dust?: number;
  scratches?: number;
  hair?: number;
  gate?: number;
  splices?: boolean;
  cut?: number;
  cueAt?: number | number[];
  iris?: { x?: number; y?: number; r: number; soft?: number } | null;
  burn?: { p: number; x?: number; y?: number; lamp?: number } | null;
  freeze?: number;
  fade?: number;
  seed?: number;
  on?: boolean;
  /** false: leave the grade alone (the overlay only; e.g. while pushing into the house's screen) */
  grade?: boolean;
}

// ---------------------------------------------------------------- time
export const filmFrame = (t: number, fps = FILM_FPS) => Math.floor(t * fps + 1e-6);

/**
 * Undercranked time for newsreel subjects: the output frame's time snapped to the newsreel's own film
 * frames (chosen from frameT so every sub-frame agrees), plus this sub-frame's shutter offset.
 */
export function filmT(sub: SubFrame | number, fps = NEWSREEL_FPS): number {
  if (typeof sub === 'number') return Math.floor(sub * fps + 1e-6) / fps;
  return Math.floor(sub.frameT * fps + 1e-6) / fps + (sub.t - sub.frameT);
}

// ---------------------------------------------------------------- silver
/** a grey for a print tone 0 (black) … 1 (white), in linear light */
export function silver(tone: number): THREE.Color {
  const v = Math.pow(Math.min(1, Math.max(0, tone)), 2.2);
  return new THREE.Color(v, v, v);
}
/** the print tone (0..1) a real colour records on orthochromatic stock: blind to red, keen on blue */
export function ortho(c: string | THREE.Color): number {
  const col = typeof c === 'string' ? new THREE.Color(c) : c;
  const s = col.clone().convertLinearToSRGB();
  return Math.min(1, Math.max(0, 0.05 * s.r + 0.37 * s.g + 0.58 * s.b));
}
export interface SilverOpts {
  rough?: number;
  metal?: number;
  /** environment reflection (0.01–0.05 keeps a key light's drama) */
  env?: number;
  clearcoat?: number;
  sheen?: number;
  emissive?: number;
  map?: THREE.Texture | null;
  side?: THREE.Side;
}
/** a material in a silver tone with the environment under control (docs/07-cinema.md › environment light) */
export function silverMat(cin: Cinema, tone: number, o: SilverOpts = {}): THREE.MeshStandardMaterial {
  const physical = (o.clearcoat ?? 0) > 0 || (o.sheen ?? 0) > 0;
  const base = {
    color: silver(tone),
    roughness: o.rough ?? 0.6,
    metalness: o.metal ?? 0,
    envMap: cin.envMap,
    envMapIntensity: o.env ?? 0.03,
    map: o.map ?? null,
    side: o.side ?? THREE.FrontSide,
  };
  const m = physical
    ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: o.clearcoat ?? 0, clearcoatRoughness: 0.25, sheen: o.sheen ?? 0, sheenColor: silver(Math.min(1, tone + 0.25)), sheenRoughness: 0.5 })
    : new THREE.MeshStandardMaterial(base);
  if (o.emissive) {
    m.emissive = silver(tone);
    m.emissiveIntensity = o.emissive;
  }
  return m;
}

// ---------------------------------------------------------------- stencil colour
const STENCIL_HUE = { reading: AL.reading, flame: AL.flame } as const;
/** shared by every dye: the misregistration of this film frame (NDC), set by FilmStock.look */
const DYE = { uDyeOff: { value: new THREE.Vector2() } };
/** the dyes draw last in the opaque pass: after the print they colour, before any glass in front of it */
const DYE_ORDER = 1e6;
export interface DyeOpts {
  /** 0..1 how strong the dye is (default 0.92) */
  density?: number;
  /** misregistration scale (default 1 ≈ 1–3 design px) */
  offset?: number;
  /** how far the dye spills past the mesh's surface, world units along the normal (default 0) */
  spill?: number;
}
/** hand-cut stencil colour (Pathécolor): a transparent dye copy of `mesh`, added as its child */
export function stencilDye(mesh: THREE.Mesh, hue: keyof typeof STENCIL_HUE, o: DyeOpts = {}): THREE.Mesh {
  const dye = new THREE.Color(STENCIL_HUE[hue]);
  const d = o.density ?? 0.92;
  const col = new THREE.Color(1, 1, 1).lerp(dye, d);
  // drawn LAST in the OPAQUE pass (transparent: false; renderOrder DYE_ORDER) with a multiply blend: after the
  // print it colours (so a dial face can't paint over the dye where it strays off a thin needle), before any glass
  // or other transparent in front of it (which could otherwise sort ahead of it and hide it)
  const mat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: false,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
  });
  const k = o.offset ?? 1;
  const spill = o.spill ?? 0;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDyeOff = DYE.uDyeOff;
    sh.uniforms.uDyeK = { value: k };
    sh.uniforms.uSpill = { value: spill };
    sh.vertexShader = 'uniform vec2 uDyeOff; uniform float uDyeK; uniform float uSpill;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normal * uSpill;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.xy += uDyeOff * uDyeK * gl_Position.w;');
  };
  mat.customProgramCacheKey = () => 'al-dye';
  const m = new THREE.Mesh(mesh.geometry, mat);
  m.name = `dye:${hue}`;
  // after every other opaque (a dial face drawn later would paint over the dye where it strays off a thin needle)
  m.renderOrder = DYE_ORDER;
  m.userData.stencil = hue;
  mesh.add(m);
  return m;
}

// ---------------------------------------------------------------- the tints (display-linear, after the tone curve)
interface TintGrade {
  gain: V3;
  lift: V3;
  gamma: V3;
}
function dyeGain(hex: string): V3 {
  const c = new THREE.Color(hex);
  const m = Math.max(c.r, c.g, c.b);
  return [c.r / m, c.g / m, c.b / m];
}
const TINTS: Record<Tint, TintGrade> = {
  /** the bare print: a faintly warm base, blacks a hair above zero */
  none: { gain: [1.0, 0.985, 0.95], lift: [0.006, 0.0055, 0.005], gamma: [1, 1, 1] },
  /** interiors and lamplight */
  amber: { gain: dyeGain(AL.amber), lift: [0.006, 0.004, 0.001], gamma: [1.02, 1, 0.97] },
  /** night */
  night: { gain: dyeGain(AL.night), lift: [0.002, 0.004, 0.009], gamma: [0.97, 1, 1.04] },
  /** sepia TONING (daylight history): the silver itself turns brown, the whites stay cream */
  sepia: { gain: [1.0, 0.93, 0.8], lift: [0.016, 0.0075, 0.0028], gamma: [1.05, 0.99, 0.88] },
  /** the fire scenes */
  rose: { gain: dyeGain(AL.rose), lift: [0.006, 0.002, 0.001], gamma: [1.02, 1, 1] },
};
/** how far each dye bath goes toward its pure colour at tintAmt 1 (real tints were pale washes, never saturated) */
const TINT_STRENGTH: Record<Tint, number> = { none: 0, amber: 0.62, night: 0.8, sepia: 1, rose: 0.7 };
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function tintOf(o: FilmLook): TintGrade {
  const amt = o.tintAmt ?? 1;
  const base = TINTS.none;
  const tg = (t: Tint, a: number): TintGrade => {
    const T = TINTS[t];
    // a tint's full strength reads as a real dye bath; tintAmt eases it toward the bare print
    const g = mix3(base.gain, T.gain, a * (t === 'sepia' ? 1 : TINT_STRENGTH[t]));
    return { gain: g, lift: mix3(base.lift, T.lift, a), gamma: mix3(base.gamma, T.gamma, a) };
  };
  const A = tg(o.tint ?? 'none', amt);
  if (!o.tintTo || !o.tintMix) return A;
  const B = tg(o.tintTo, amt);
  const k = Math.min(1, Math.max(0, o.tintMix));
  return { gain: mix3(A.gain, B.gain, k), lift: mix3(A.lift, B.lift, k), gamma: mix3(A.gamma, B.gamma, k) };
}

/** the print's grade (tint, contrast, a neutral halation); FilmStock.look calls it */
export function filmGrade(cin: Cinema, o: FilmLook = {}) {
  const G = cin.grade;
  const T = tintOf(o);
  G.exposure = o.exposure ?? 1;
  G.contrast = o.contrast ?? 1.34;
  G.saturation = 1;
  const hal = o.halation ?? 0.6;
  G.bloom = 0.1 + 0.28 * hal;
  G.bloomRadius = 0.95;
  G.halation = 0;
  G.vignette = 0;
  G.aberration = 0.12;
  G.grain = 0.022;
  G.gain = T.gain;
  G.lift = T.lift;
  G.gamma = T.gamma;
  G.fade = o.fade ?? 0;
}

// ---------------------------------------------------------------- the overlay
const GLSL_NOISE = /* glsl */ `
float alIh(uvec2 q){ q = q * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 16; n *= 2246822519u; n ^= n >> 13; return float(n) * (1.0/4294967296.0); }
float alHh(vec2 p){ return alIh(uvec2(ivec2(floor(p)) + 65536)); }
float alVn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(alHh(i), alHh(i+vec2(1.0,0.0)), u.x), mix(alHh(i+vec2(0.0,1.0)), alHh(i+vec2(1.0,1.0)), u.x), u.y); }
float alFbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<4;i++){ s += a*alVn(p); p = p*2.03 + vec2(17.1, 9.7); a *= 0.5; } return s; }
`;

const OVERLAY_VERT = /* glsl */ `
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const OVERLAY_FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uScale, uPass, uFrame;
uniform vec2 uWeave;
uniform float uGrain, uGrainSize, uDensity, uHot, uGate;
uniform vec4 uScr[6];
uniform vec4 uDustA[14]; uniform vec4 uDustB[14];
uniform vec4 uHair; uniform vec4 uHair2;
uniform vec4 uSplice; uniform float uSlip;
uniform vec3 uCue;
uniform vec4 uIris;
uniform vec4 uBurn; uniform vec3 uBlister, uGlowCol, uLamp;
${GLSL_NOISE}
void main(){
  vec2 p = gl_FragCoord.xy / uScale; p.y = uRes.y - p.y;   // design units, y down, fixed to the gate
  vec2 q = p - uWeave;                                        // on the film (weaves with the image)
  float mn = min(uRes.x, uRes.y);
  float mult = 1.0; vec3 add = vec3(0.0);
  // ---- grain: clumped silver, a new pattern every film frame
  if (uGrain > 0.0) {
    vec2 go = vec2(alIh(uvec2(uint(uFrame) + 11u, 7u)), alIh(uvec2(uint(uFrame) + 11u, 13u))) * 2048.0;
    float gs = 1.25 * uGrainSize;
    float g = (alVn(q / gs + go) - 0.5) * 1.0 + (alVn(q / (gs * 2.7) + go.yx) - 0.5) * 0.75 + (alHh(q + go) - 0.5) * 0.3;
    mult *= 1.0 + uGrain * g * 0.42;
  }
  // ---- the projector: density flicker and the hot-spot
  vec2 c = (p - 0.5 * uRes) / (0.5 * length(uRes));
  float r = length(c);
  mult *= uDensity * (1.0 + uHot * (0.1 * (1.0 - r * r) - 0.5 * smoothstep(0.42, 1.08, r)));
  // ---- scratches: wandering verticals that live across many frames
  for (int i = 0; i < 6; i++) {
    vec4 s = uScr[i];
    if (s.z == 0.0) continue;
    float wob = sin(q.y * 0.0045 + s.w * 6.28) * 1.6 + sin(q.y * 0.013 + s.w * 3.1) * 0.5;
    float dx = abs(q.x - s.x - wob);
    float line = 1.0 - smoothstep(s.y * 0.5, s.y * 0.5 + 0.9, dx);
    float brk = smoothstep(0.28, 0.58, alVn(vec2(s.w * 91.0, q.y / 42.0 + uFrame * 1.7)));
    float a = line * brk * abs(s.z);
    if (s.z > 0.0) add += vec3(a * 0.85); else mult *= 1.0 - a * 0.8;
  }
  // ---- dust: specks and fibres that live a frame
  for (int i = 0; i < 14; i++) {
    vec4 a = uDustA[i];
    if (a.w == 0.0) continue;
    vec4 b = uDustB[i];
    vec2 d = q - a.xy;
    float ca = cos(b.y), sa = sin(b.y);
    d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
    float k;
    if (b.x < 0.5) {
      float rr = length(d / vec2(a.z, a.z * b.z));
      float n = alVn(d / max(a.z * 0.45, 0.6) + b.w * 13.0);
      k = 1.0 - smoothstep(0.62, 1.0, rr + (n - 0.5) * 0.7);
    } else {
      float L = b.z; float x = d.x / L;
      float yc = sin(x * 4.5 + b.w * 6.28) * L * 0.12 + x * x * L * 0.3 * (b.w - 0.5);
      float dist = abs(d.y - yc);
      k = (1.0 - smoothstep(a.z * 0.5, a.z * 0.5 + 0.8, dist)) * (1.0 - smoothstep(0.4, 0.5, abs(x)));
    }
    if (a.w > 0.0) add += vec3(k * a.w); else mult *= 1.0 - k * (-a.w);
  }
  // ---- a hair caught in the gate (fixed to the gate, wiggles every frame)
  if (uHair.x > 0.0) {
    float xin = uHair.w < 0.0 ? p.x : uRes.x - p.x;
    float L = uHair2.x, A = uHair2.y;
    float yAt0 = uHair.y + sin(xin * 0.045 + uHair.z) * A + sin(xin * 0.11 + uHair.z * 1.7) * A * 0.35 + xin * 0.2 * sin(uHair.z * 0.7);
    float x1 = xin + 1.0;
    float yAt1 = uHair.y + sin(x1 * 0.045 + uHair.z) * A + sin(x1 * 0.11 + uHair.z * 1.7) * A * 0.35 + x1 * 0.2 * sin(uHair.z * 0.7);
    float sl = yAt1 - yAt0;
    float dist = abs(p.y - yAt0) / sqrt(1.0 + sl * sl);
    float k = (1.0 - smoothstep(0.6, 1.5, dist)) * (1.0 - smoothstep(L * 0.8, L, xin)) * step(-2.0, xin);
    mult *= 1.0 - k * uHair.x * 0.92;
  }
  // ---- a splice going through the gate
  if (uSplice.x > 0.0) {
    float d = abs(q.y - uSplice.y);
    float band = 1.0 - smoothstep(uSplice.z * 0.5, uSplice.z * 0.5 + 1.5, d);
    mult *= 1.0 - band * 0.5 * uSplice.x;
    float edge = 1.0 - smoothstep(0.0, 1.4, abs(d - uSplice.z * 0.5 - 1.2));
    add += vec3(edge * 0.4 * uSplice.x);
  }
  // ---- the frame line slipping into view after a cut
  if (uSlip > 0.0) mult *= smoothstep(uSlip - 1.5, uSlip + 1.5, p.y);
  // ---- the cue dot (the projectionist's changeover signal, upper right, on the film)
  if (uCue.x > 0.0) {
    float rc = 0.029 * mn;
    vec2 dc = q - uCue.yz;
    float n = (alVn(dc / 3.0 + uFrame * 3.1) - 0.5) * 0.16 * rc;
    float dd = length(dc) + n;
    float disk = 1.0 - smoothstep(rc - 1.5, rc + 1.5, dd);
    float rim = 1.0 - smoothstep(0.0, 2.6, abs(dd - rc));
    add += vec3(disk * 0.62 * uCue.x);
    mult *= 1.0 - rim * 0.7 * uCue.x;
  }
  // ---- the iris (in front of the lens: weaves with the image)
  if (uIris.z >= 0.0) mult *= 1.0 - smoothstep(uIris.z - uIris.w, uIris.z + uIris.w, length(q - uIris.xy));
  vec3 mult3 = vec3(mult);
  // ---- the gate burn: the frame stops, a blister blooms, holes spread with glowing edges, the lamp shows through
  if (uBurn.x > 0.0) {
    float pb = uBurn.x;
    float sdh = 1e5;
    for (int k = 0; k < 6; k++) {
      vec2 ck = uBurn.yz;
      float st = 0.0, sz = 1.15;
      if (k > 0) {
        ck += (vec2(alIh(uvec2(uint(k), 3u)), alIh(uvec2(uint(k), 5u))) - 0.5) * vec2(uRes.x * 0.95, uRes.y * 0.85);
        st = 0.16 + 0.09 * float(k); sz = 0.55;
      }
      float u = clamp((pb - st) / (1.0 - st), 0.0, 1.0);
      float rk = pow(u, 1.45) * length(uRes) * sz - 24.0;
      float nb = alFbm((q - ck) / 22.0 + float(k) * 7.3);
      float dk = length(q - ck) - rk + (nb - 0.5) * (14.0 + max(rk, 0.0) * 0.42);
      if (u > 0.0) sdh = min(sdh, dk);
    }
    float heat = 1.0 - smoothstep(0.0, 34.0 + 70.0 * pb, sdh);
    float bub = alVn(q / 4.5 + 3.0) * 0.6 + alVn(q / 11.0) * 0.4;
    mult3 *= mix(vec3(1.0), uBlister * (0.55 + 0.7 * bub), heat * 0.92);
    float hole = 1.0 - smoothstep(-1.5, 1.5, sdh);
    mult3 *= 1.0 - hole;
    float rim = exp(-abs(sdh) / 3.5) * step(-8.0, sdh);
    add += (uGlowCol * rim * 4.0 + uLamp * hole) * uBurn.w;
  }
  // ---- the gate: the soft rounded corners of the aperture (fixed: never weaves)
  float ins = uGate * 0.0035 * mn, R = uGate * 0.042 * mn;
  vec2 dd2 = abs(p - 0.5 * uRes) - (0.5 * uRes - ins) + R;
  float sd = length(max(dd2, 0.0)) + min(max(dd2.x, dd2.y), 0.0) - R;
  float soft = 0.8 + 2.4 * uGate;
  float gate = 1.0 - smoothstep(-soft, soft, sd);
  gate *= mix(1.0, smoothstep(0.0, 0.05 * mn, -sd), 0.25 * uGate);
  if (uPass < 0.5) gl_FragColor = vec4(mult3 * gate, 1.0);
  else gl_FragColor = vec4(add * gate, 0.0);
}
`;

interface Wear {
  scr: THREE.Vector4[];
  dustA: THREE.Vector4[];
  dustB: THREE.Vector4[];
}

/** one per section: the gate overlay, the weave, the grade. Add it in setup(); call look() last in update(). */
export class FilmStock {
  readonly group = new THREE.Group();
  private uniforms: Record<string, THREE.IUniform>;
  private cacheKey = '';
  private weave = new THREE.Vector2();
  private seed: number;

  constructor(parent: THREE.Object3D, o: { seed?: number } = {}) {
    this.seed = o.seed ?? 1;
    const v4s = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.uniforms = {
      uRes: { value: new THREE.Vector2(1920, 1080) },
      uScale: { value: 1 },
      uPass: { value: 0 },
      uFrame: { value: 0 },
      uWeave: { value: new THREE.Vector2() },
      uGrain: { value: 1 },
      uGrainSize: { value: 1 },
      uDensity: { value: 1 },
      uHot: { value: 1 },
      uGate: { value: 1 },
      uScr: { value: v4s(6) },
      uDustA: { value: v4s(14) },
      uDustB: { value: v4s(14) },
      uHair: { value: new THREE.Vector4() },
      uHair2: { value: new THREE.Vector4() },
      uSplice: { value: new THREE.Vector4() },
      uSlip: { value: 0 },
      uCue: { value: new THREE.Vector3() },
      uIris: { value: new THREE.Vector4(0, 0, -1, 1) },
      uBurn: { value: new THREE.Vector4() },
      uBlister: { value: new THREE.Vector3(1.0, 0.62, 0.3) },
      uGlowCol: { value: new THREE.Color(AL.flame) },
      uLamp: { value: new THREE.Vector3(3.2, 3.05, 2.8) },
    };
    const mk = (pass: number) => {
      const u = { ...this.uniforms, uPass: { value: pass } };
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader: OVERLAY_VERT,
          fragmentShader: OVERLAY_FRAG,
          uniforms: u,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: pass === 0 ? THREE.ZeroFactor : THREE.OneFactor,
          blendDst: pass === 0 ? THREE.SrcColorFactor : THREE.OneFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 1e9 + pass;
      m.name = pass === 0 ? 'film:multiply' : 'film:add';
      return m;
    };
    this.group.add(mk(0), mk(1));
    this.group.name = 'al-film';
    parent.add(this.group);
  }

  /** the film frame's wear (deterministic from the frame index and seed) */
  private wear(f: number, W: number, H: number, o: FilmLook): Wear {
    const seed = (o.seed ?? this.seed) * 101.7;
    const h = (a: number, b = 0) => hash(a * 12.9898 + b * 78.233 + seed);
    const wear = o.wear ?? 1;
    const scrAmt = o.scratches ?? wear;
    const dustAmt = o.dust ?? wear;
    const scr = (this.uniforms.uScr.value as THREE.Vector4[]).map((v) => v.set(0, 0, 0, 0));
    for (let s = 0; s < 6; s++) {
      const L = Math.floor(30 + 110 * h(s, 1));
      const ep = Math.floor((f + s * 37) / L);
      const e0 = ep * L - s * 37;
      const live = h(s * 7 + 3, ep) < 0.24 * scrAmt;
      if (!live) continue;
      // intermittent: a scratch drops out for a few frames now and then
      if (h(s * 13 + 1, f) < 0.12) continue;
      const x0 = W * (0.06 + 0.88 * h(s, ep + 0.5));
      const drift = (h(s, ep + 0.7) - 0.5) * 0.5;
      const x = x0 + drift * (f - e0) + (h(s, f) - 0.5) * 0.7;
      const w = 0.7 + 1.5 * h(s + 9, ep);
      const white = h(s + 21, ep) < 0.62;
      const inten = (0.22 + 0.4 * h(s + 5, f)) * Math.min(1, scrAmt);
      scr[s].set(x, w, white ? inten : -inten, h(s + 2, ep));
    }
    const A = this.uniforms.uDustA.value as THREE.Vector4[];
    const B = this.uniforms.uDustB.value as THREE.Vector4[];
    A.forEach((v) => v.set(0, 0, 0, 0));
    const n = Math.min(14, Math.floor(dustAmt * (1 + 7 * Math.pow(h(f, 2), 2))));
    for (let i = 0; i < n; i++) {
      const fibre = h(f + i * 3.1, 4) < 0.18;
      const big = h(f + i, 5);
      const size = fibre ? 0.8 + 0.8 * big : 0.9 + 4.5 * Math.pow(big, 3);
      const white = h(f + i, 6) < 0.32;
      const inten = (0.55 + 0.4 * h(f + i, 7)) * (white ? 0.9 : 1);
      A[i].set(W * h(f + i, 8), H * h(f + i, 9), size, white ? inten : -inten);
      B[i].set(fibre ? 1 : 0, 6.283 * h(f + i, 10), fibre ? 10 + 34 * h(f + i, 11) : 0.55 + 0.45 * h(f + i, 12), h(f + i, 13));
    }
    return { scr, dustA: A, dustB: B };
  }

  /** set the look for this sub-frame; call LAST in update (after cin.shot) */
  look(cin: Cinema, sub: SubFrame, o: FilmLook = {}) {
    const on = o.on ?? true;
    this.group.visible = on;
    if (!on) return;
    if (o.grade !== false) filmGrade(cin, o);
    const W = cin.W;
    const H = cin.H;
    const U = this.uniforms;
    const tF = o.freeze != null ? Math.min(sub.frameT, o.freeze) : sub.frameT;
    const f = filmFrame(tF);
    const seed = (o.seed ?? this.seed) * 31.3;
    const h = (a: number, b = 0) => hash(a * 12.9898 + b * 78.233 + seed);
    const frozen = o.freeze != null && sub.frameT >= o.freeze;
    const key = `${f}|${W}|${H}|${JSON.stringify(o)}`;
    if (key !== this.cacheKey) {
      this.cacheKey = key;
      (U.uRes.value as THREE.Vector2).set(W, H);
      U.uScale.value = cin.scale;
      U.uFrame.value = f;
      U.uGrain.value = 1.0 * (o.grain ?? 1);
      U.uGrainSize.value = o.grainSize ?? 1;
      U.uHot.value = o.hotspot ?? 1;
      U.uGate.value = o.gate ?? 1;
      // density flicker: each frame a touch brighter or darker, with a slow breathing under it
      const fl = o.flicker ?? 1;
      U.uDensity.value = 1 + fl * ((h(f, 31) - 0.5) * 0.09 + noise1(f * 0.11, seed) * 0.035);
      this.wear(f, W, H, o);
      // gate weave: a lateral step every frame, a smaller vertical one, a jump on splices
      const wv = frozen ? 0 : (o.weave ?? 1);
      let wx = (noise1(f * 0.37, seed + 1) * 0.65 + (h(f, 41) - 0.5) * 0.8) * 1.1 * wv;
      let wy = (noise1(f * 0.29, seed + 2) * 0.5 + (h(f, 43) - 0.5) * 0.6) * 0.8 * wv;
      // splices: now and then a glue line goes through the gate and the picture jumps
      const spl = U.uSplice.value as THREE.Vector4;
      spl.set(0, 0, 0, 0);
      if ((o.splices ?? true) && !frozen && h(f, 51) < SPLICE.rate * (o.wear ?? 1)) {
        spl.set(1, H * (h(f, 52) < 0.5 ? 0.04 + 0.08 * h(f, 53) : 0.88 + 0.08 * h(f, 53)), 3 + 3 * h(f, 54), 0);
        wy += SPLICE.jump * (h(f, 55) < 0.5 ? -1 : 1);
      }
      // the frame line slips into view for three frames after a cut
      let slip = 0;
      if (o.cut != null && sub.frameT >= o.cut) {
        const k = filmFrame(sub.frameT) - filmFrame(o.cut);
        if (k < 3) slip = CUT_SLIP[k] * H;
      }
      U.uSlip.value = slip;
      wy += slip;
      this.weave.set(wx, wy);
      (U.uWeave.value as THREE.Vector2).set(wx, wy);
      // a hair in the gate
      const hair = o.hair ?? 0;
      (U.uHair.value as THREE.Vector4).set(hair, H * (0.3 + 0.4 * hash(seed * 3.3)), f * 0.9 + noise1(f * 0.5, seed) * 2, hash(seed * 5.1) < 0.5 ? -1 : 1);
      (U.uHair2.value as THREE.Vector4).set(60 + 90 * hash(seed * 7.7), 6 + 8 * hash(seed * 9.1), 0, 0);
      // the cue dot: the 6 film frames before each reel change
      const cues = o.cueAt == null ? [] : Array.isArray(o.cueAt) ? o.cueAt : [o.cueAt];
      let cue = 0;
      for (const ct of cues) {
        const k = filmFrame(ct) - filmFrame(sub.frameT);
        if (k >= 1 && k <= 6) cue = 1;
      }
      (U.uCue.value as THREE.Vector3).set(cue, W - 0.105 * Math.min(W, H) * (W > H ? 1.25 : 1), 0.105 * Math.min(W, H));
      // the iris
      const ir = U.uIris.value as THREE.Vector4;
      if (o.iris && o.iris.r < 1.2) {
        const hd = 0.5 * Math.hypot(W, H);
        ir.set(W * (o.iris.x ?? 0.5), H * (o.iris.y ?? 0.5), Math.max(0, o.iris.r) * hd, (o.iris.soft ?? 0.035) * hd);
      } else ir.set(0, 0, -1, 1);
      // the burn
      const b = U.uBurn.value as THREE.Vector4;
      if (o.burn && o.burn.p > 0) b.set(Math.min(1, o.burn.p), W * (o.burn.x ?? 0.5), H * (o.burn.y ?? 0.5), o.burn.lamp ?? 1);
      else b.set(0, 0, 0, 0);
      // the stencils' misregistration this frame
      DYE.uDyeOff.value.set(((h(f, 61) - 0.5) * 2 * 1.5 + 0.6) * (2 / W), ((h(f, 62) - 0.5) * 2 * 1.1 - 0.3) * (-2 / H));
    }
    // the weave turns the camera a hair (design units → radians at this fov)
    const k = ((cin.lens.fov * Math.PI) / 180) / H;
    cin.camera.rotateY(this.weave.x * k);
    cin.camera.rotateX(this.weave.y * k);
  }
}

// ---------------------------------------------------------------- fonts
/** await in setup() before any card is drawn */
export async function loadFilmFonts() {
  await loadFonts();
  await Promise.all(
    ['400', '500', '600', '700', '800', '900'].map((w) => document.fonts.load(`${w} 64px "Big Shoulders Display"`)).concat(
      ['300', '400', '500', '600', '700'].flatMap((w) => [document.fonts.load(`${w} 64px "Fraunces"`), document.fonts.load(`italic ${w} 64px "Fraunces"`)]),
    ),
  );
}

// ---------------------------------------------------------------- the intertitle card
export type CardStyle = 'reel' | 'title' | 'fact' | 'dialogue' | 'tiny' | 'programme';
export interface CardSpec {
  style: CardStyle;
  /** the main text (fact, dialogue, title, tiny); for 'reel' the reel's title unless `reel` is given */
  text?: string;
  /** a small line above the main text (Big Shoulders caps) */
  kicker?: string;
  /** a line under the main text (Fraunces italic) */
  sub?: string;
  /** a small line at the foot of the card (Fraunces italic) */
  foot?: string;
  /** 'programme': the bill, line by line (caps lines in Big Shoulders, the rest in Fraunces italic) */
  lines?: string[];
  /** 'programme': which lines are the caps lines (by index). Unset: a line in all capitals is one. Set it when the
   *  lines may be translated: Japanese and Chinese have no case, so every line would count as caps. */
  caps?: number[];
  /** 'reel': index into SHARED.newsreel.reels */
  reel?: number;
  /** a stable QA id for fit.ts (defaults to alarm/card/<style>) */
  id?: string;
  /** 'tiny': the size of the tiny type as a fraction of the card's short side (default 0.02) */
  tiny?: number;
  /** hide the monogram */
  noMonogram?: boolean;
  /** keep this fraction of the card's height clear at the bottom (for the lyric card), 0..0.4 */
  reserve?: number;
  /** 'fact': the main text lit word by word (a card that is its own read-along); absent = all of it at full strength */
  lit?: CardLit;
  /** 'dialogue': the sub line's size (and its share of the card's height) times this; absent = 1, as before */
  subScale?: number;
}
/**
 * (sweep 10, round 8) A card's main text as its own read-along. `dim`: how strong a word not yet spoken is (0..1 of
 * the cream). `levels`: one 0..1 per word of the text, in order (0 = dim, 1 = full); used when their count is the
 * text's word count. Otherwise `sweep` (0..1): that share of the text's characters is lit, from the first on, with a
 * soft edge (a language whose card isn't the spoken line word for word). Quantise both: the card redraws when they change.
 */
export interface CardLit {
  dim: number;
  levels?: number[];
  sweep?: number;
}

const CREAM = '#ECE6D6';
const CARD_BLACK = '#0B0A09';
const CARD_STAGE = new THREE.Vector3(0, -4000, 0);
let stageCount = 0;

/** a deco frame: a double keyline with stepped (ziggurat) corners, fans top and bottom; returns the inner box */
export function drawDecoFrame(c: CanvasRenderingContext2D, w: number, h: number, o: { inset?: number; fans?: boolean; color?: string } = {}): FitBox {
  const mn = Math.min(w, h);
  const m = (o.inset ?? 0.05) * mn;
  const gap = 0.014 * mn;
  const step = 0.016 * mn;
  c.save();
  c.strokeStyle = o.color ?? CREAM;
  c.lineJoin = 'miter';
  const zig = (x0: number, y0: number, x1: number, y1: number, s: number, n: number) => {
    // a rectangle whose four corners step inward n times (s per step)
    c.beginPath();
    const P: [number, number][] = [];
    const corner = (cx: number, cy: number, dx: number, dy: number, rev: boolean) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        pts.push([cx + dx * s * (n - i), cy + dy * s * i]);
        if (i < n) pts.push([cx + dx * s * (n - i - 1), cy + dy * s * i]);
      }
      if (rev) pts.reverse();
      P.push(...pts);
    };
    // top-left corner: from the left edge up to the top edge
    corner(x0, y0, 1, 1, true);
    corner(x1, y0, -1, 1, false);
    corner(x1, y1, -1, -1, true);
    corner(x0, y1, 1, -1, false);
    P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.stroke();
  };
  c.lineWidth = Math.max(2, 0.0034 * mn);
  zig(m, m, w - m, h - m, step, 3);
  c.lineWidth = Math.max(1, 0.0016 * mn);
  zig(m + gap, m + gap, w - m - gap, h - m - gap, step * 0.8, 3);
  if (o.fans ?? true) {
    // a half sunburst sitting on the inner keyline, opening into the card (dir +1 = downward)
    const fan = (cx: number, cy: number, dir: number) => {
      const R = 0.05 * mn;
      c.lineWidth = Math.max(1, 0.0016 * mn);
      c.fillStyle = CARD_BLACK;
      c.beginPath();
      c.arc(cx, cy, R * 1.16, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : 2 * Math.PI);
      c.fill();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI;
        const dx = Math.cos(a);
        const dy = Math.sin(a) * dir;
        c.beginPath();
        c.moveTo(cx + dx * R * 0.36, cy + dy * R * 0.36);
        c.lineTo(cx + dx * R * (i % 2 ? 0.78 : 0.95), cy + dy * R * (i % 2 ? 0.78 : 0.95));
        c.stroke();
      }
      c.fillStyle = o.color ?? CREAM;
      c.beginPath();
      c.arc(cx, cy, R * 0.26, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : 2 * Math.PI);
      c.fill();
      c.beginPath();
      c.arc(cx, cy, R * 1.08, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : 2 * Math.PI);
      c.stroke();
    };
    fan(w / 2, m + gap, 1);
    fan(w / 2, h - m - gap, -1);
  }
  c.restore();
  const pad = m + gap + 0.05 * mn;
  return { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad };
}

/** the studio's monogram in a roundel (real title cards carried one in a corner) */
export function drawMonogram(c: CanvasRenderingContext2D, x: number, y: number, r: number, color = CREAM) {
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = Math.max(1, r * 0.06);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.84, 0, Math.PI * 2);
  c.lineWidth = Math.max(1, r * 0.03);
  c.stroke();
  const res = fitText(c, SHARED.newsreel.monogram, { x: x - r * 0.62, y: y - r * 0.62, w: r * 1.24, h: r * 1.24 }, {
    id: 'alarm/card/monogram', family: 'Big Shoulders Display', weight: 800, maxSize: r * 1.2, minSize: 6, align: 'center', valign: 'middle', padding: 0, tracking: -0.04,
  });
  drawFitted(c, res);
  c.restore();
}

/** the card stock: near-black, unevenly lit as photographed, with a faint fibre */
function drawCardGround(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = CARD_BLACK;
  c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(w * 0.48, h * 0.46, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgba(60,56,50,0.32)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  // fibre: short pale strokes, deterministic
  c.save();
  c.strokeStyle = 'rgba(210,200,180,0.035)';
  c.lineWidth = 1;
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 1.37) * w;
    const y = hash(i * 2.11 + 4) * h;
    const a = hash(i * 3.7) * Math.PI;
    const l = 4 + 14 * hash(i * 5.3);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.restore();
}

const BIG = 'Big Shoulders Display';
const SERIF = 'Fraunces';

interface StackItem {
  text: string;
  weight: number;
  fit: Omit<FitOptions, 'id'>;
  color?: string;
  rule?: boolean;
  lit?: CardLit;
}

/** the soft edge of a CardLit sweep, in characters */
const LIT_EDGE = 2;
/** a fitted block drawn word by word (or character by character), each at its own strength (CardLit) */
function drawLit(c: CanvasRenderingContext2D, r: FitResult, lit: CardLit) {
  const a0 = c.globalAlpha;
  // drawFitted sets the block's font and tracking on the context and reports the lines to the text audit; at alpha 0 it
  // paints nothing
  c.globalAlpha = 0;
  drawFitted(c, r);
  const align = c.textAlign;
  const base = c.textBaseline;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const words = r.lines.reduce((n, l) => n + l.text.split(/ +/).filter(Boolean).length, 0);
  const chars = r.lines.reduce((n, l) => n + Array.from(l.text.replace(/ /g, '')).length, 0);
  const byWord = !!lit.levels && lit.levels.length === words;
  let k = 0;
  withoutAudit(() => {
    for (const l of r.lines) {
      const x0 = l.x + (c.measureText(l.text).actualBoundingBoxLeft ?? 0);
      const parts = byWord ? l.text.split(/( +)/) : Array.from(l.text);
      let pre = '';
      for (const part of parts) {
        if (part.trim()) {
          const lv = byWord ? lit.levels![k] : Math.min(1, Math.max(0, ((lit.sweep ?? 1) * (chars + LIT_EDGE) - k) / LIT_EDGE));
          c.globalAlpha = a0 * (lit.dim + (1 - lit.dim) * lv);
          c.fillText(part, x0 + c.measureText(pre + part).width - c.measureText(part).width, l.y);
          k++;
        }
        pre += part;
      }
    }
  });
  c.globalAlpha = a0;
  c.textAlign = align;
  c.textBaseline = base;
}

/** lay a vertical stack of text blocks into a box, each in a share of the height */
function drawStack(c: CanvasRenderingContext2D, box: FitBox, items: StackItem[], id: string) {
  const total = items.reduce((s, it) => s + it.weight, 0);
  let y = box.y;
  items.forEach((it, i) => {
    const hh = (box.h * it.weight) / total;
    if (it.rule) {
      // a deco rule: a line with a small lozenge in the middle
      const cy = y + hh / 2;
      const ww = box.w * 0.34;
      c.save();
      c.strokeStyle = it.color ?? CREAM;
      c.fillStyle = it.color ?? CREAM;
      c.lineWidth = Math.max(1, hh * 0.08);
      c.beginPath();
      c.moveTo(box.x + box.w / 2 - ww / 2, cy);
      c.lineTo(box.x + box.w / 2 - hh * 0.6, cy);
      c.moveTo(box.x + box.w / 2 + hh * 0.6, cy);
      c.lineTo(box.x + box.w / 2 + ww / 2, cy);
      c.stroke();
      c.beginPath();
      c.moveTo(box.x + box.w / 2, cy - hh * 0.35);
      c.lineTo(box.x + box.w / 2 + hh * 0.35, cy);
      c.lineTo(box.x + box.w / 2, cy + hh * 0.35);
      c.lineTo(box.x + box.w / 2 - hh * 0.35, cy);
      c.closePath();
      c.fill();
      c.restore();
    } else if (it.text) {
      let r = fitText(c, it.text, { x: box.x, y, w: box.w, h: hh }, { ...it.fit, id: `${id}/${i}` });
      // balance the rag: the narrowest measure that keeps the same size and line count (no orphans)
      if (r.lines.length > 1 && r.size > (it.fit.minSize ?? 14) + 2) {
        for (let k = 0.96; k > 0.5; k -= 0.03) {
          const w = box.w * k;
          const r2 = withoutAudit(() => fitText(c, it.text, { x: box.x + (box.w - w) / 2, y, w, h: hh }, { ...it.fit, id: `${id}/${i}` }));
          if (r2.lines.length !== r.lines.length || r2.size < r.size - 0.01 || r2.overflow) break;
          r = r2;
        }
      }
      c.fillStyle = it.color ?? CREAM;
      if (it.lit) drawLit(c, r, it.lit);
      else drawFitted(c, r);
    }
    y += hh;
  });
}

/** draw a card spec onto a canvas of w × h px */
export function drawCard(c: CanvasRenderingContext2D, w: number, h: number, spec: CardSpec) {
  const id = spec.id ?? `alarm/card/${spec.style}`;
  const portrait = h > w;
  const mn = Math.min(w, h);
  drawCardGround(c, w, h);
  const inner = drawDecoFrame(c, w, h);
  if (!spec.noMonogram) drawMonogram(c, w - 0.05 * mn - 0.014 * mn - 0.075 * mn, h - 0.05 * mn - 0.014 * mn - 0.075 * mn, 0.036 * mn);
  const box = { ...inner, y: inner.y + 0.03 * mn, h: inner.h - 0.06 * mn - (spec.reserve ?? 0) * h };
  const caps = (maxSize: number, weight = 800, extra: Partial<FitOptions> = {}): Omit<FitOptions, 'id'> => ({ family: BIG, weight, maxSize, minSize: 14, upper: true, align: 'center', valign: 'middle', tracking: 0.04, lineHeight: 1.0, padding: 0, ...extra });
  const serif = (maxSize: number, italic = false, weight = 500, extra: Partial<FitOptions> = {}): Omit<FitOptions, 'id'> => ({ family: SERIF, weight, italic, maxSize, minSize: 14, align: 'center', valign: 'middle', lineHeight: 1.18, padding: 0, ...extra });
  const S = mn / 1080;
  switch (spec.style) {
    case 'reel': {
      const R = SHARED.newsreel.reels[spec.reel ?? 0];
      drawStack(c, box, [
        { text: SHARED.newsreel.name, weight: 1.1, fit: caps(64 * S, 700, { tracking: 0.28 }) },
        { text: '', weight: 0.45, fit: caps(10), rule: true },
        { text: R.n, weight: 2.2, fit: caps(230 * S, 900, { tracking: 0.06 }) },
        { text: R.year, weight: 1.4, fit: serif(120 * S, true, 600) },
        { text: '', weight: 0.4, fit: caps(10), rule: true },
        { text: spec.text ?? R.title, weight: portrait ? 2.2 : 1.5, fit: caps(96 * S, 800, { tracking: 0.05, maxLines: portrait ? 3 : 2 }) },
        { text: SHARED.newsreel.motto, weight: 0.8, fit: serif(40 * S, true, 400, { upper: false }) },
      ], id);
      break;
    }
    case 'title': {
      drawStack(c, box, [
        ...(spec.kicker ? [{ text: spec.kicker, weight: 0.8, fit: caps(56 * S, 700, { tracking: 0.24 }) }, { text: '', weight: 0.35, fit: caps(10), rule: true }] : []),
        { text: spec.text ?? '', weight: 3, fit: caps(200 * S, 900, { tracking: 0.04, maxLines: portrait ? 4 : 2 }) },
        ...(spec.sub ? [{ text: spec.sub, weight: 1, fit: serif(80 * S, true, 500) }] : []),
        ...(spec.foot ? [{ text: spec.foot, weight: 0.6, fit: serif(40 * S, true, 400) }] : []),
      ], id);
      break;
    }
    case 'fact': {
      drawStack(c, box, [
        ...(spec.kicker ? [{ text: spec.kicker, weight: 0.7, fit: caps(48 * S, 700, { tracking: 0.24 }) }, { text: '', weight: 0.3, fit: caps(10), rule: true }] : []),
        { text: spec.text ?? '', weight: 4, fit: serif(104 * S, false, 520, { tracking: 0.02, lineHeight: 1.16, maxLines: portrait ? 8 : 4 }), lit: spec.lit },
        ...(spec.sub ? [{ text: spec.sub, weight: 0.9, fit: serif(56 * S, true, 400) }] : []),
        ...(spec.foot ? [{ text: spec.foot, weight: 0.6, fit: serif(40 * S, true, 400) }] : []),
      ], id);
      break;
    }
    case 'dialogue': {
      const t = spec.text ?? '';
      const q = /^[“"]/.test(t) ? t : `“${t}”`;
      drawStack(c, box, [
        ...(spec.kicker ? [{ text: spec.kicker, weight: 0.7, fit: caps(48 * S, 700, { tracking: 0.24 }) }] : []),
        { text: q, weight: 4, fit: serif(120 * S, true, 500, { lineHeight: 1.14, maxLines: portrait ? 7 : 3 }) },
        ...(spec.sub ? [{ text: spec.sub, weight: 0.8 * (spec.subScale ?? 1), fit: serif(48 * S * (spec.subScale ?? 1), false, 400, { upper: false }) }] : []),
      ], id);
      break;
    }
    case 'tiny': {
      // a vast frame around the tiniest type: the joke is the scale
      const sz = (spec.tiny ?? 0.02) * mn;
      const r = fitText(c, spec.text ?? '', { x: box.x, y: h / 2 - sz * 2, w: box.w, h: sz * 4 }, { id, family: SERIF, weight: 500, italic: true, maxSize: sz, minSize: 8, align: 'center', valign: 'middle', padding: 0 });
      c.fillStyle = CREAM;
      drawFitted(c, r);
      break;
    }
    case 'programme': {
      const L = spec.lines ?? [];
      const items: StackItem[] = L.map((s, i) => {
        const isCaps = spec.caps ? spec.caps.includes(i) : s === s.toUpperCase();
        return isCaps
          ? { text: s, weight: i === 0 ? 2.2 : 1.5, fit: caps((i === 0 ? 170 : 104) * S, i === 0 ? 900 : 800, { tracking: i === 0 ? 0.12 : 0.05, maxLines: portrait ? 2 : 1 }) }
          : { text: s, weight: 0.9, fit: serif(54 * S, true, 400) };
      });
      drawStack(c, box, items, id);
      break;
    }
  }
}

/**
 * An intertitle: a card on its own stage (far from every set), lit as photographed. set() in prepare,
 * shoot() in update to fill the frame with it (or place .mesh in your set yourself).
 */
export class Intertitle {
  readonly mesh: THREE.Mesh;
  readonly canvas = document.createElement('canvas');
  readonly tex: THREE.CanvasTexture;
  readonly at: THREE.Vector3;
  private key = '';
  /** brightness of the card's cream (HDR); 1.25 reads as a well-exposed title */
  exposure = 1.0;

  constructor(parent: THREE.Object3D, o: { at?: THREE.Vector3 } = {}) {
    this.at = o.at?.clone() ?? CARD_STAGE.clone().add(new THREE.Vector3(stageCount++ * 60, 0, 0));
    this.canvas.width = 1920;
    this.canvas.height = 1080;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(this.exposure, this.exposure, this.exposure) });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.position.copy(this.at);
    this.mesh.name = 'al-intertitle';
    parent.add(this.mesh);
  }

  /** draw a card (only when the spec or the frame's aspect changed); call in prepare() */
  set(cin: Cinema, spec: CardSpec) {
    const w = Math.round(cin.W);
    const h = Math.round(cin.H);
    const key = `${w}x${h}|${JSON.stringify(spec)}`;
    if (key === this.key) return;
    this.key = key;
    // the card's canvas follows the frame (design units, at least 1920 on the long side)
    const k = Math.max(1, 1920 / Math.max(w, h));
    this.canvas.width = Math.round(w * k);
    this.canvas.height = Math.round(h * k);
    const c = this.canvas.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    drawCard(c, this.canvas.width, this.canvas.height, spec);
    this.tex.needsUpdate = true;
    this.mesh.scale.set((2 * w) / h, 2, 1);
  }

  /** the camera on the card so it fills the frame; `push` 0..1 = a slow push in (2.5% at 1) */
  shoot(cin: Cinema, o: { push?: number; fov?: number; brightness?: number } = {}) {
    this.mesh.visible = true;
    (this.mesh.material as THREE.MeshBasicMaterial).color.setScalar(o.brightness ?? this.exposure);
    const fov = o.fov ?? 30;
    const d = (1 / Math.tan(((fov * Math.PI) / 180) / 2)) * (1 - 0.025 * (o.push ?? 0)) * 0.985;
    cin.shot(new THREE.Vector3(this.at.x, this.at.y, this.at.z + d), this.at, { fov, aperture: 0, focus: d });
  }
}

// ---------------------------------------------------------------- the print as a material (the house's screen)
/**
 * The same print for a texture shown on a surface (al-house's screen): tint, grain, dust, scratches,
 * flicker and the hot-spot, computed in the material from the film frame. `intensity` is the screen's
 * brightness (HDR; a carbon-arc screen is bright).
 */
const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.needsUpdate = true;
export function filmScreenMaterial(map: THREE.Texture | null, o: { intensity?: number } = {}) {
  const uniforms = {
    map: { value: map ?? WHITE },
    uIntensity: { value: o.intensity ?? 2.2 },
    uFrame: { value: 0 },
    uTint: { value: new THREE.Vector3(1, 0.985, 0.95) },
    uWear: { value: 1 },
    uOn: { value: 1 },
    uWeave: { value: new THREE.Vector2() },
    uAspect: { value: 16 / 9 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D map; uniform float uIntensity, uFrame, uWear, uOn, uAspect; uniform vec3 uTint; uniform vec2 uWeave;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main(){
        vec2 uv = vUv + uWeave;
        vec3 img = texture2D(map, uv).rgb;
        float l = dot(img, vec3(0.2126, 0.7152, 0.0722));
        vec2 px = vUv * vec2(1080.0 * uAspect, 1080.0);
        vec2 go = vec2(alIh(uvec2(uint(uFrame) + 11u, 7u)), alIh(uvec2(uint(uFrame) + 11u, 13u))) * 2048.0;
        float g = (alVn(px / 1.4 + go) - 0.5) + (alVn(px / 3.6 + go.yx) - 0.5) * 0.7;
        float dens = 1.0 + (alIh(uvec2(uint(uFrame), 31u)) - 0.5) * 0.09;
        vec2 c = vUv - 0.5; float r = length(c * vec2(uAspect, 1.0)) / (0.5 * length(vec2(uAspect, 1.0)));
        float hot = 1.0 + 0.1 * (1.0 - r * r) - 0.45 * smoothstep(0.42, 1.08, r);
        vec3 col = img * (1.0 + g * 0.4 * uWear) * dens * hot * uTint;
        // two dust specks and a scratch per frame
        for (int i = 0; i < 3; i++) {
          vec2 dp = vec2(alIh(uvec2(uint(uFrame), uint(70 + i))), alIh(uvec2(uint(uFrame), uint(80 + i))));
          float ds = 0.002 + 0.004 * alIh(uvec2(uint(uFrame), uint(90 + i)));
          float k = 1.0 - smoothstep(ds * 0.6, ds, length((vUv - dp) * vec2(uAspect, 1.0)));
          col *= 1.0 - k * uWear * 0.85;
        }
        float sx = alIh(uvec2(uint(uFrame) / 40u, 99u));
        float sc = 1.0 - smoothstep(0.0, 0.0012, abs(vUv.x - sx - sin(vUv.y * 9.0) * 0.002));
        col += sc * 0.5 * uWear * step(0.5, alIh(uvec2(uint(uFrame) / 40u, 98u)));
        gl_FragColor = vec4(col * uIntensity * uOn, 1.0);
      }`,
  });
  return {
    material: mat,
    uniforms,
    /** step the print to the film frame at t; tint by name; wear 0..1; on 0..1 (the lamp) */
    update(t: number, o2: { tint?: Tint; tintAmt?: number; wear?: number; on?: number; aspect?: number; map?: THREE.Texture | null } = {}) {
      const f = filmFrame(t);
      uniforms.uFrame.value = f;
      const T = tintOf({ tint: o2.tint ?? 'none', tintAmt: o2.tintAmt ?? 1 });
      uniforms.uTint.value.set(T.gain[0], T.gain[1], T.gain[2]);
      uniforms.uWear.value = o2.wear ?? 1;
      uniforms.uOn.value = o2.on ?? 1;
      if (o2.aspect) uniforms.uAspect.value = o2.aspect;
      if (o2.map !== undefined) uniforms.map.value = o2.map ?? WHITE;
      uniforms.uWeave.value.set((hash(f * 1.7) - 0.5) * 0.0012, (hash(f * 2.3) - 0.5) * 0.0009);
    },
  };
}
/** the noise chunk (for other film-borne shaders) */
export const FILM_GLSL_NOISE = GLSL_NOISE;
