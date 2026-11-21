import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { curve, type Key } from '../kit/motion.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { AL } from '../songs/alarm/palette.ts';

/**
 * THE FIRE (No. 16 "I Don't Want to Be Alarmist", builder B; docs/storyboard-16.md › Recurring devices). The
 * house on fire, a little more each time: flames (layered tongues that lick and lean, a hot core, ragged tips
 * that break off), smoke that rolls up, spreads under a ceiling and catches the fire's light, embers that rise
 * on the draught, and the light it throws, all at a settable LEVEL on a REGION.
 *   - FILM mode: the print sees fire as light (silver white); the hand-cut stencil dyes it AL.flame, a hair
 *     off its edges (slightly larger and misregistered, stepping per film frame); smoke is grey; the light is
 *     neutral white (a coloured light would tint the print; al-film dyes the frame).
 *   - LIVE mode: real HDR fire for the house (white-hot core → AL.flame → deep red edges), orange light.
 *
 *   import { AlFire } from '../../../heroes/al-fire.ts';
 *   const f = AlFire.create(ctx.cin, { mode: 'film', region: { kind: 'line', a: [-0.4, 0, 0], b: [0.4, 0, 0], h: 0.35 } });
 *   ctx.group.add(f.group); f.group.position.copy(SILL);          // the region is in the group's local frame (metres)
 *   f.level([{ t: T.house, v: 0 }, { t: T.fire, v: 0.25 }, { t: T.fire + 1.5, v: 0.4 }]);   // keys (kit/motion curve)
 *   f.smoke([{ t: T.whisper - 1, v: 0 }, { t: T.whisper, v: 0.6 }]);                       // optional (default: follows level)
 *   f.scorch(curtainMaterial);                                  // the curtain chars and holes where the fire has been
 *   update(ctx, sub) → f.update(sub.t)
 *
 *   AlFire.create(cin, opts) → AlFire (synchronous)
 *     opts.mode       'film' | 'live' (default 'film')
 *     opts.region     where the fire burns, in the group's local frame (metres):
 *                       { kind: 'line', a: [x,y,z], b: [x,y,z], h }   along an edge (a sill, a hem, footlights): tongues
 *                                                                     rise from the segment up to h at level 1
 *                       { kind: 'box', w, d, h }                       a bed of fire (x ±w/2, z ±d/2, base y = 0)
 *                       { kind: 'sheet', w, h, d? }                    a hanging surface in the xy plane (a curtain,
 *                                                                     a wall, the proscenium): x ±w/2, y 0..h; the fire
 *                                                                     burns in broad merged bands along a ragged FRONT
 *                                                                     that climbs from the bottom (a few strays lick
 *                                                                     above it); smoke and embers rise off the front.
 *                                                                     Pair it with scorch(mat, { glow }) so the cloth
 *                                                                     below glows and chars
 *     opts.tongues    flame count (default from the region's size); opts.seed (default 1)
 *     opts.ceiling    local y under which the smoke rolls out flat (default: none, it rises and thins)
 *     opts.embers     ember count (default 60 × size), opts.puffs smoke puff count (default 40 × size)
 *     opts.light      a flickering PointLight (default true): f.light (local, above the fire's centre)
 *     opts.lightPower the light's intensity at level 1 (default 1.2 film, 3 live; it sits 0.3 m in front of the fire), opts.lightRange (default 6 m)
 *     opts.scale      size multiplier for the tongues (default 1)
 *     opts.band       (sheet) how deep the burning band reaches below the front (fraction of h, default 0.4)
 *     opts.intensity  the flames' brightness multiplier (default 1)
 *     opts.smokeColor the smoke's colour (default dark smoke; a lit haze against a dark ground wants a light grey)
 *   f.level(keys | (t0, t1, from, to))   the fire's size 0..1 (0 out, 0.1 a wisp, 0.3 a lick, 1 ablaze, up to 1.5)
 *   f.smoke(keys | (t0, t1, from, to))   smoke density 0..1 (default: follows the level, with a lead)
 *   f.front(keys | (t0, t1, from, to))   (sheet) how far up the fire has climbed 0..1 (default: the level)
 *   f.levelAt(t), f.smokeAt(t), f.frontAt(t)
 *   f.flicker(t) → ~0.7..1.3   the light's flicker (to drive rim lights elsewhere, e.g. the crooner's back light)
 *   f.glowAt(t) → number       level × flicker: what the fire's light contributes at t (0 when out)
 *   f.scorch(mat, { holes = false, edge = 0.05, spread = 0.25, blister = 0, glow = 0, holeDepth = edge × 1.2 })   char a Standard/Physical
 *                      material where the fire has passed (below the front, near the flames), with a glowing ember
 *                      edge; holes = true burns cloth away behind the edge (lace, a curtain); spread = how far past
 *                      a sheet's sides the char reaches; blister = a band (m) ahead of the front where the surface
 *                      bubbles and browns (wallpaper); glow = a band (m) behind the front where the burnt cloth
 *                      still glows with winking embers (a stage curtain). Several fires may scorch one material.
 *                      Call before the first render.
 *   f.update(t)        call every sub-frame
 *
 * Every call takes values or times from the caller. Pure function of time. Owner: builder B. Stable API; it
 * only grows.
 */

export type FireMode = 'film' | 'live';
type V3 = [number, number, number];
export type FireRegion = { kind: 'line'; a: V3; b: V3; h: number } | { kind: 'box'; w: number; d: number; h: number } | { kind: 'sheet'; w: number; h: number; d?: number };

export interface AlFireOpts {
  mode?: FireMode;
  region: FireRegion;
  tongues?: number;
  seed?: number;
  ceiling?: number;
  embers?: number;
  puffs?: number;
  light?: boolean;
  lightPower?: number;
  lightRange?: number;
  scale?: number;
  /** (sheet) how deep the burning band reaches below the front, as a fraction of the sheet's height (default 0.4) */
  band?: number;
  /** the flames' brightness multiplier (default 1; lower it for a hot-exposed live shot) */
  intensity?: number;
  /** the smoke's colour (default a dark smoke; a lit haze against a dark ground wants a lighter grey) */
  smokeColor?: string;
  /** (live sheet, sweep 10) 'tongues' draws the sheet as LIVE_TONGUES' fire (rows of tongues with a hot core and soft edges);
   *  default: the mv7/sweep 8 heat field, unchanged */
  look?: 'tongues';
  /** (sweep 10) the sparks' size and brightness (× the default embers'; default 1) and how long each lives (s; default 2.4) */
  sparks?: number;
  sparkLife?: number;
  /** (live sheet, mv7 w11) how patchy the band below the front burns: 0 a solid wall, 1 soft islands over the char (default LIVE_SHEET.patch) */
  patch?: number;
  /** (mv7 w11) the smoke's drift over a puff's life (m, the group's frame): e.g. [0, 0, 1.5] rolls it out toward the house */
  smokeDrift?: [number, number, number];
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let fireCount = 0;

/**
 * (mv7 w11) THE LIVE SHEET FIRE's look (the final's curtains, proscenium, valance, floor; film mode is unchanged):
 *   lick   how far the tongues reach above the burning front, in tongue heights: lick[0] + lick[1] × level
 *   rise   how fast the big shapes [0] and the fine flicker [1] climb (noise units a second; ×2 = tongues a second)
 *   patch  how patchy the band below the front burns (0 a solid wall of flame, 1 soft islands over the char)
 *   patchLick how far each island's own flame reaches up from it (tongue heights)
 *   yellow the ramp's yellow step between orange and white-hot (linear HDR multiplier on AL.fireWhite × AL.flame)
 */
/**
 * (mv7 w11) THE LIVE SMOKE's look (film mode is unchanged): a puff's size × size (on the region's default), its
 * peak opacity (alpha), how much of the fire's light it carries all through (lit) and on its low underside (under),
 * how much it thins over its life (thin: 0.6 = to 40% by the time it fades)
 */
/**
 * (sweep 10, round 3) LIVE TONGUES: the live sheet fire as a camera photographs it (opts.look 'tongues'; without it a
 * sheet is the heat field above, pixel for pixel). The sweep 8 field was contrast-stretched noise veined with ridges: it
 * read as a soft streaky texture on a flat plane. Here the cloth burns as ROWS OF TONGUES: each tongue is broad and
 * white-yellow at its root, narrows as it rises (the bar the rising noise must clear climbs with height), tears into
 * licks at its tip, and fades out through orange to deep red at a soft edge; between tongues the dark shows.
 *   w        a tongue's width and height in the noise (× 1 / tongue height: bigger = narrower, shorter shapes)
 *   rise     how fast the big shapes [0] and the licks inside them [1] climb (noise units a second). CALM: these move
 *            the picture; a tongue crosses its own height in about w[1] / rise[0] ÷ 2 s
 *   contrast the noise's stretch (more = harder gaps between tongues)
 *   gap      the bar at a tongue's root (0 a solid wall of flame along the root, 0.5 separate tongues with dark between)
 *   taper    how the bar climbs to the tip (1 a straight cone, below 1 tongues narrow early, above 1 they stay broad)
 *   span     the noise margin from a tongue's edge (heat 0: nothing, then deep red) to its white-hot core (heat 1): one
 *            smooth slope, so a tongue shades from its rim to its heart and cools toward its tip (the bar climbs)
 *   gamma    that slope's curve (below 1 = more of the tongue is hot)
 *   wisp     a third, fine scale on the edges (0 = none; it never veins the body)
 *   sway     how far the slow draught and the faster curl lean the tongues (tongue heights; both grow with height)
 *   reach    the front row's reach above the burning front (× LIVE_SHEET.lick's)
 *   row      through the band below the front a row of tongues roots every `row` tongue heights, each `rowReach` of the
 *            front row's reach, its root line ragged by `rowRag` (× row); `rowGap` is those rows' bar at the root (higher
 *            than `gap`: separate tongues on the cloth, never a flat-footed wall) and `rowFoot` how far up a tongue they
 *            fade in from the cloth (0.12 = the front row's crisp foot)
 *   ramp     the heats where the colour turns: red rim in by [0], orange by [1], yellow by [2], white-hot from [3]
 */
export const LIVE_TONGUES = {
  w: [1.4, 0.4] as [number, number],
  rise: [0.8, 1.7] as [number, number],
  contrast: 2.5,
  gap: 0.12,
  taper: 1.4,
  span: 0.72,
  gamma: 1.0,
  wisp: 0.1,
  sway: [0.5, 0.2] as [number, number],
  reach: 1.25,
  row: 0.85,
  rowReach: 0.95,
  rowRag: 0.9,
  rowGap: 0.24,
  rowFoot: 0.5,
  ramp: [0.12, 0.38, 0.76, 0.93] as [number, number, number, number],
  /** the ramp's colours (linear HDR): the rim, the body, the yellow, the white-hot core */
  edge: ['#B02A12', 1.2] as [string, number],
  mid: ['#F28C28', 1.5] as [string, number],
  yellow: ['#FFC24A', 2.3] as [string, number],
  hot: ['#FFE2A0', 3.0] as [string, number],
};
export const LIVE_SMOKE = { size: 1.8, alpha: 0.42, lit: 0.2, under: 0.55, thin: 0.6 };
export const LIVE_SHEET = { lick: [0.8, 0.7] as [number, number], rise: [0.9, 2.0] as [number, number], patch: 0.85, patchLick: 0.9, yellow: 2.2 };

/** the burning front's ragged line on a sheet (GLSL; x and H in metres, t seconds): flames, smoke and scorch agree */
const RAG = (x: string, t: string, H: string) =>
  `((vnoise(vec3(${x} * 2.2, 0.5, 7.0)) - 0.5) * 0.12 * ${H} + (vnoise(vec3(${x} * 6.0, ${t} * 0.35, 3.0)) - 0.5) * 0.04 * ${H})`;
type Track = Key[] | null;
const evalTrack = (k: Track, t: number, fb: number) => (k && k.length ? curve(t, k) : fb);
const toKeys = (a: Key[] | number, t1?: number, from?: number, to?: number): Key[] =>
  typeof a === 'number' ? [{ t: a, v: from ?? 0 }, { t: t1 ?? a, v: to ?? 1 }] : a;

// ---------------------------------------------------------------- shaders
/** a tongue of flame: a quad billboarded about the vertical, its shape from layered noise rising through it */
const FLAME_VERT = /* glsl */ `
  attribute vec3 aBase; attribute vec4 aP; // aP: width, height, seed, phase
  uniform float uTime, uLevel, uFront, uSheet, uSheetH, uScale, uBand;
  varying vec2 vUv; varying float vSeed; varying float vLife; varying float vH; varying float vRowI;
  float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  ${NOISE}
  void main(){
    vUv = uv; vSeed = aP.z;
    // which tongues burn at this level: a few at a lick, all at a blaze
    float rank = h1(aP.z * 3.1);
    float on = smoothstep(rank - 0.08, rank + 0.02, uLevel * 1.15);
    float t = uTime;
    vec3 base = aBase;
    vRowI = 1.0;
    if (uSheet > 0.5) {
      // a SHEET burns in bands along its FRONT: a ragged line that climbs; aBase.y is the tongue's depth below
      // the front as a fraction of the band (rows 0 … 1), negative for the few strays licking above it
      on = mix(on, 1.0, 0.75);
      float rag = ${RAG('aBase.x', 't', 'uSheetH')};
      float front = uFront * uSheetH + rag;
      float yb = front - aBase.y * uBand;
      on *= step(0.0015, uFront) * smoothstep(-0.06 * uSheetH, 0.0, yb);
      if (aBase.y < 0.0) on *= smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(t * (2.0 + 2.0 * h1(aP.z * 5.3)) + aP.w * 3.0));
      base.y = clamp(yb, 0.0, uSheetH * 1.02);
      vRowI = aBase.y < 0.0 ? 0.75 : 1.0 - 0.4 * clamp(aBase.y, 0.0, 1.0);
    }
    // each tongue breathes: its height surges and sags on its own beat
    float breath = 0.72 + 0.28 * sin(t * (5.3 + 3.0 * h1(aP.z)) + aP.w) * sin(t * (2.1 + 1.7 * h1(aP.z * 1.7)) + aP.w * 2.0);
    float lv = clamp(uLevel, 0.0, 1.5);
    float H = aP.y * uScale * (0.35 + 0.65 * lv) * breath * on;
    float W = aP.x * uScale * (0.6 + 0.4 * lv) * (0.8 + 0.2 * on);
    vLife = on; vH = H;
    vec3 c = (modelMatrix * vec4(base, 1.0)).xyz;
    vec3 toCam = cameraPosition - c; toCam.y = 0.0;
    vec3 fwd = normalize(toCam + vec3(1e-4));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
    // lean with the draught (sways along the region)
    float lean = 0.18 * sin(t * 1.3 + aP.w) + 0.08 * sin(t * 3.7 + aP.z);
    // a sheet's tongues start a little below their base, so the rows merge into one burning band
    float drop = uSheet > 0.5 ? 0.22 * H : 0.0;
    vec3 wp = c + right * (position.x * W + lean * position.y * H) + vec3(0.0, position.y * H - drop, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime, uFilm, uI, uStep, uSheet;
  uniform vec3 uHot, uMid, uEdge, uDye;
  varying vec2 vUv; varying float vSeed; varying float vLife; varying float vH; varying float vRowI;
  ${NOISE}
  float fbm2(vec2 p, float s){ float a = 0.5, r = 0.0; for(int i = 0; i < 4; i++){ r += a * vnoise(vec3(p, s)); p = p * 2.07 + 13.1; a *= 0.5; } return r; }
  // the flame's body (0..1) at uv: a tongue that licks (sways along its height), tears at its tip and keeps a crisp edge
  float body(vec2 uv, out float core){
    float y = uv.y; float x = (uv.x - 0.5) * 2.0; float t = uTime;
    float n = fbm2(vec2(x * 1.4, y * 2.0 - t * 2.8), vSeed);
    float m = fbm2(vec2(x * 3.0 + 7.0, y * 4.6 - t * 4.6), vSeed + 3.0);
    // a lone tongue pinches at its root; a sheet's tongues keep a broad base that melts into the band below
    float w = mix(0.92, 0.06, pow(clamp(y, 0.0, 1.0), 0.7)) * (uSheet > 0.5 ? 1.0 : smoothstep(-0.04, 0.14, y));
    float xd = x + (n - 0.5) * 1.3 * y + sin(y * 5.0 - t * 6.0 + vSeed) * 0.12 * y;
    float d = abs(xd) / max(w, 1e-3);
    float shape = d + (m - 0.5) * 0.9 * y + y * y * 0.25;
    float b = 1.0 - smoothstep(0.62, 1.0, shape);
    // the tip tears into licks that break off and rise
    float tear = fbm2(vec2(x * 2.2, y * 5.0 - t * 5.5), vSeed + 9.0);
    b *= 1.0 - smoothstep(0.47, 0.66, tear) * smoothstep(0.35, 0.8, y);
    b *= smoothstep(1.0, 0.68, y + (n - 0.5) * 0.5);
    core = (1.0 - smoothstep(0.0, 0.55, d)) * (1.0 - smoothstep(0.0, 0.5, y));
    if (uSheet > 0.5) b *= smoothstep(0.0, 0.16, y);
    return clamp(b, 0.0, 1.0);
  }
  void main(){
    if (vLife < 0.01 || vH < 1e-4) discard;
    float core;
    float b = body(vUv, core);
    if (uFilm > 0.5) {
      // the print: fire is light (silver white, hot core blown out), then the stencil's dye, cut a little
      // larger and a hair off register (the offset steps per film frame, as a hand-cut stencil would)
      float c2;
      vec2 off = vec2(0.03 * sin(uStep * 1.7 + vSeed), -0.02 + 0.015 * cos(uStep * 2.3 + vSeed));
      vec2 duv = (vUv - vec2(0.5, 0.0)) * vec2(0.8, 0.88) + vec2(0.5, 0.0) + off;
      float dye = smoothstep(0.0, 0.18, body(duv, c2));
      if (b <= 0.002 && dye <= 0.002) discard;
      vec3 lum = vec3(1.0) * (0.5 * b + 0.9 * core * b);
      vec3 col = lum * mix(vec3(1.0), uDye * 1.15, dye * 0.9) + uDye * dye * 0.28;
      gl_FragColor = vec4(col * uI * vLife * vRowI, 1.0);
    } else {
      if (b <= 0.002) discard;
      vec3 col = mix(uEdge, uMid, smoothstep(0.0, 0.6, b));
      col = mix(col, uHot, core);
      col = mix(col, uEdge * 0.8, smoothstep(0.55, 0.95, vUv.y) * (1.0 - core));
      gl_FragColor = vec4(col * b * uI * vLife * vRowI, 1.0);
    }
  }`;

/**
 * A SHEET's fire as one continuous field on the cloth (a plane just in front of it): fbm noise advected upward,
 * cut by a height profile (full at the ragged front, licking up above it in tongues that thin and tear, burning on
 * patchily through the band below it, out below that), coloured by temperature (live) or as silver light with the
 * flame stencil a hair larger (film).
 */
const SHEET_VERT = /* glsl */ `
  varying vec2 vP;
  uniform float uW, uTop;
  void main(){
    vP = vec2((uv.x - 0.5) * uW, uv.y * uTop);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const SHEET_FRAG = /* glsl */ `
  uniform float uTime, uLevel, uFront, uH, uBand, uTongue, uFilm, uI, uStep, uPatch, uTongues;
  uniform vec3 uHot, uMid, uEdge, uDye, uYel;
  // (live) how far the licks reach above the front, in tongues: x + y × level; how fast the big shapes and the fine
  // flicker rise (tongue heights a second)
  const vec2 LIVE_LICK = vec2(${LIVE_SHEET.lick[0].toFixed(3)}, ${LIVE_SHEET.lick[1].toFixed(3)});
  const vec2 LIVE_RISE = vec2(${LIVE_SHEET.rise[0].toFixed(3)}, ${LIVE_SHEET.rise[1].toFixed(3)});
  const float LIVE_PATCH_LICK = ${LIVE_SHEET.patchLick.toFixed(3)};
  varying vec2 vP;
  ${NOISE}
  // a ridged noise: bright where the noise crosses its middle, so it draws thin sheets, not soft clouds
  float ridge3(vec3 p){ float n = fbm3(p); return 1.0 - abs(2.0 * n - 1.0) * 1.8; }
  float field(vec2 p, float t){
    float k = 1.0 / uTongue;
    // the licks curl: warp x by a slow noise that grows with height
    float wv = fbm3(vec3(p.x * k * 0.7, p.y * k * 0.55 - t * 0.9, t * 0.2 + 9.0)) - 0.5;
    float wf = fbm3(vec3(p.x * k * 2.0 + 4.0, p.y * k * 1.2 - t * 1.6, t * 0.3 + 3.0)) - 0.5;
    p.x += (wv * 0.7 + wf * 0.22) * uTongue;
    float n = fbm3(vec3(p.x * k * 2.1, p.y * k * 0.9 - t * 1.7, t * 0.22));
    float m = fbm3(vec3(p.x * k * 4.6 + 3.1, p.y * k * 1.9 - t * 3.1, t * 0.4 + 2.0));
    // (sweep 8) the thin sheets inside the tongues: the film's fire had soft blobby tongues too
    float r = ridge3(vec3(p.x * k * 10.0 + 1.7, p.y * k * 3.2 - t * 4.8, t * 0.7 + 7.0));
    return n * 0.58 + m * 0.3 + (r - 0.5) * 0.14 + 0.06;
  }
  // how much fire at p (0..1) and how hot
  float fire(vec2 p, float t, out float temp){
    float front = uFront * uH + ${RAG('p.x', 't', 'uH')};
    float lv = clamp(uLevel, 0.0, 1.5);
    float tongue = uTongue * (0.55 + 0.6 * lv);
    // flames rise from the burning band (its foot is where the cloth has burnt through) and lick up past the
    // front, thinning as they rise: dense at the foot, torn tongues at the tips
    float foot = front - uBand + (vnoise(vec3(p.x * 4.0 / uTongue, 1.3, 2.0)) - 0.5) * uBand * 0.35 + (vnoise(vec3(p.x * 14.0 / uTongue, 2.7, t * 0.5)) - 0.5) * uTongue * 0.18;
    float rise = p.y - foot;
    // the foot is soft: the flames thin into the glowing char below rather than stopping on a line
    float prof = 1.0 - max(rise, 0.0) / (uBand + tongue);
    prof *= smoothstep(-0.12 * uTongue, 0.22 * uTongue, rise + (vnoise(vec3(p.x * 9.0 / uTongue, p.y * 3.0 / uTongue, t * 0.7)) - 0.5) * 0.25 * uTongue);
    prof *= step(0.0015, uFront) * smoothstep(-0.02, 0.06, p.y + 0.02);
    // fbm sits in a narrow band round 0.5: stretch it to 0..1 so the profile's threshold carves real tongues
    float f = clamp((field(p, t) - 0.5) * 2.6 + 0.5, 0.0, 1.0);
    float v = f + prof - 1.0;
    temp = clamp(prof * 0.75 + (f - 0.5) * 0.7, 0.0, 1.0);
    float flame = smoothstep(0.0, 0.12, v);
    // under the flames, the burnt cloth's ember bed: a dull glow that winks
    float bed = (1.0 - smoothstep(0.0, 0.35 * uTongue, -rise)) * (1.0 - smoothstep(-0.05 * uTongue, 0.1 * uTongue, rise)) * step(0.0015, uFront);
    bed *= 0.25 + 0.75 * smoothstep(0.45, 0.75, vnoise(vec3(p.x * 14.0 / uTongue, p.y * 14.0 / uTongue, t * 0.9)));
    temp = mix(0.12, temp, flame);
    return max(flame, bed * 0.45) * smoothstep(0.0, 0.15, lv);
  }
  // LIVE (mv7 w11): a real fire on the cloth. One heat field H(p): tall rising noise carved by a profile (full at
  // the ragged front, falling off over the licks above it, burning on in soft patches through the band below it).
  // Colour AND brightness both come from H through a blackbody ramp (soot-dark → deep red → orange → yellow →
  // white-hot), so no edge is a threshold: every tongue fades out through red at its rim and its tip.
  vec3 rampLive(float h){
    // (sweep 8) a photographed fire: thin dark-red rims, a body of saturated orange, yellow where it's thick, white only
    // in the hottest core of a tongue
    vec3 c = uEdge * smoothstep(0.0, 0.14, h) * (0.35 + 0.65 * smoothstep(0.03, 0.2, h));
    c = mix(c, uMid, smoothstep(0.12, 0.42, h));
    c = mix(c, uYel, smoothstep(0.4, 0.76, h));
    return mix(c, uHot, smoothstep(0.78, 1.0, h));
  }
  float heatLive(vec2 p, float t){
    float lv = clamp(uLevel, 0.0, 1.5);
    float L = uTongue * (LIVE_LICK.x + LIVE_LICK.y * lv);
    float front = uFront * uH + ${RAG('p.x', 't', 'uH')};
    float r = p.y - front;
    vec2 q = p / uTongue;
    float up = clamp(r / L, 0.0, 1.0);
    // (sweep 8) the flow: the whole fire sways slowly and the sway grows with height, then a faster, smaller curl; the
    // tongues are advected through it, so their edges lean and fold instead of standing as vertical streaks
    float w1 = fbm3(vec3(q.x * 0.5, q.y * 0.32 - t * 0.5, t * 0.1 + 9.0)) - 0.5;
    float w2 = fbm3(vec3(q.x * 1.5 + 4.0, q.y * 0.85 - t * 1.25, t * 0.21 + 3.0)) - 0.5;
    q.x += w1 * (0.55 + 0.9 * up) + w2 * (0.16 + 0.34 * up);
    // tongues: noise stretched tall and rising; big shapes slow, the sheets inside them faster and finer
    float n1 = fbm3(vec3(q.x * 1.25, q.y * 0.42 - t * LIVE_RISE.x, t * 0.14));
    float n2 = fbm3(vec3(q.x * 2.9 + 3.1, q.y * 0.9 - t * LIVE_RISE.y, t * 0.27 + 2.0));
    float n3 = ridge3(vec3(q.x * 6.2 + 1.7, q.y * 1.5 - t * LIVE_RISE.y * 1.7, t * 0.45 + 7.0));
    float n4 = ridge3(vec3(q.x * 13.0 + 5.3, q.y * 3.0 - t * LIVE_RISE.y * 2.6, t * 0.8 + 1.0));
    float n = n1 * 0.6 + n2 * 0.27 + (n3 - 0.5) * 0.17 * (0.4 + 0.6 * up) + (n4 - 0.5) * 0.07;
    n = clamp((n - 0.5) * 2.9 + 0.5, 0.0, 1.0);
    float above = 1.0 - max(r, 0.0) / L;
    // below the front the cloth is mostly char: the fire burns on there in soft patches that thin toward the foot
    float d = max(-r, 0.0) / max(uBand, 1e-3);
    // each burning patch is a small fire of its own: its flame reaches up from the patch (the patch map sampled
    // below p, weaker the further below), so the noise carves licks above every island instead of a soft blob
    float pa = 0.0;
    for (int k = 0; k < 4; k++) {
      float dy = float(k) * LIVE_PATCH_LICK / 3.0;
      float m = smoothstep(0.36, 0.66, fbm3(vec3(q.x * 0.8, (q.y - dy) * 0.42 - t * 0.1, 5.0)));
      pa = max(pa, m * (1.0 - float(k) * 0.24));
    }
    float below = mix(1.0, mix(1.0, pa, uPatch), smoothstep(0.0, 0.3, d)) * (1.0 - smoothstep(0.7, 1.0, d));
    float prof = r > 0.0 ? above : below;
    prof *= step(0.0015, uFront) * smoothstep(-0.02, 0.06, p.y + 0.02);
    return clamp(n + prof - 1.0, 0.0, 1.0) * smoothstep(0.0, 0.15, lv);
  }
  // ---- (sweep 10, round 3) LIVE TONGUES (see LIVE_TONGUES above)
  const vec2 TG_W = vec2(${LIVE_TONGUES.w[0].toFixed(3)}, ${LIVE_TONGUES.w[1].toFixed(3)});
  const vec2 TG_RISE = vec2(${LIVE_TONGUES.rise[0].toFixed(3)}, ${LIVE_TONGUES.rise[1].toFixed(3)});
  const vec2 TG_SWAY = vec2(${LIVE_TONGUES.sway[0].toFixed(3)}, ${LIVE_TONGUES.sway[1].toFixed(3)});
  const vec4 TG_RAMP = vec4(${LIVE_TONGUES.ramp.map((v) => v.toFixed(3)).join(', ')});
  const float TG_CONTRAST = ${LIVE_TONGUES.contrast.toFixed(3)};
  const float TG_GAP = ${LIVE_TONGUES.gap.toFixed(3)};
  const float TG_TAPER = ${LIVE_TONGUES.taper.toFixed(3)};
  const float TG_SPAN = ${LIVE_TONGUES.span.toFixed(3)};
  const float TG_GAMMA = ${LIVE_TONGUES.gamma.toFixed(3)};
  const float TG_WISP = ${LIVE_TONGUES.wisp.toFixed(3)};
  const float TG_REACH = ${LIVE_TONGUES.reach.toFixed(3)};
  const float TG_ROW = ${LIVE_TONGUES.row.toFixed(3)};
  const float TG_ROWREACH = ${LIVE_TONGUES.rowReach.toFixed(3)};
  const float TG_ROWRAG = ${LIVE_TONGUES.rowRag.toFixed(3)};
  const float TG_ROWGAP = ${LIVE_TONGUES.rowGap.toFixed(3)};
  const float TG_ROWFOOT = ${LIVE_TONGUES.rowFoot.toFixed(3)};
  vec3 rampTongues(float h){
    vec3 c = uEdge * smoothstep(0.0, TG_RAMP.x, h);
    c = mix(c, uMid, smoothstep(TG_RAMP.x * 0.6, TG_RAMP.y, h));
    c = mix(c, uYel, smoothstep(TG_RAMP.y, TG_RAMP.z, h));
    return mix(c, uHot, smoothstep(TG_RAMP.w, 1.0, h));
  }
  // one row of tongues rooted on a line: q = p in tongue heights, rq = height above the root, L = the row's reach,
  // sway = the draught's lean at p (grows with height here), k = the row's seed. Returns the heat 0..1
  float tongueRow(vec2 q, float rq, float L, float sway, float t, float k, float gap, float foot){
    float up = rq / L;
    if (up < -0.1 || up > 1.0) return 0.0;
    float u = clamp(up, 0.0, 1.0);
    q.x += sway * (0.3 + u);
    float n1 = fbm3(vec3(q.x * TG_W.x + k * 7.3, q.y * TG_W.y - t * TG_RISE.x, t * 0.12 + k * 3.1));
    float n2 = fbm3(vec3(q.x * TG_W.x * 2.4 + 3.1 + k * 5.1, q.y * TG_W.y * 2.2 - t * TG_RISE.y, t * 0.25 + 2.0 + k));
    float n = (n1 * 0.72 + n2 * 0.28 - 0.5) * TG_CONTRAST + 0.5;
    n += (vnoise(vec3(q.x * 8.5 + k, q.y * 3.0 - t * TG_RISE.y * 2.1, t * 0.5 + 4.0)) - 0.5) * TG_WISP * (0.25 + 0.75 * u);
    n = clamp(n, 0.0, 1.0);
    // a tongue narrows as it rises: the bar the noise must clear climbs from the root's to 1 at the tip
    float v = n - mix(gap, 1.0, pow(u, TG_TAPER));
    return pow(clamp(v / TG_SPAN, 0.0, 1.0), TG_GAMMA) * smoothstep(-0.1, foot, up);
  }
  float heatTongues(vec2 p, float t){
    float lv = clamp(uLevel, 0.0, 1.5);
    float L = (LIVE_LICK.x + LIVE_LICK.y * lv) * TG_REACH;
    float front = uFront * uH + ${RAG('p.x', 't', 'uH')};
    vec2 q = p / uTongue;
    float fq = front / uTongue;
    float w1 = fbm3(vec3(q.x * 0.5, q.y * 0.32 - t * 0.45, t * 0.1 + 9.0)) - 0.5;
    float w2 = fbm3(vec3(q.x * 1.5 + 4.0, q.y * 0.85 - t * 1.1, t * 0.2 + 3.0)) - 0.5;
    float sway = w1 * TG_SWAY.x * 2.0 + w2 * TG_SWAY.y * 2.0;
    // the front's own row
    float h = tongueRow(q, q.y - fq, L, sway, t, 0.0, TG_GAP, 0.12);
    // the rows through the band below it: the cloth burns on in tongues rooted every TG_ROW, where the patch map burns
    float bandQ = uBand / uTongue;
    float Lr = L * TG_ROWREACH;
    float k0 = floor(q.y / TG_ROW + 0.5);
    for (int i = 0; i < 3; i++) {
      float k = k0 - float(i);
      float root = (k + (vnoise(vec3(q.x * 0.7, k * 3.7, 1.0)) - 0.5) * TG_ROWRAG) * TG_ROW;
      // a row burns if its root is under the front, inside the band and on the cloth
      float on = smoothstep(0.0, 0.25, fq - root) * (1.0 - smoothstep(0.75, 1.0, (fq - root) / max(bandQ, 1e-3))) * step(-0.3, root);
      if (on < 0.004) continue;
      float pm = smoothstep(0.34, 0.64, fbm3(vec3(q.x * 0.8, root * 0.42 - t * 0.08, 5.0 + k)));
      on *= mix(1.0, pm, uPatch);
      h = max(h, tongueRow(q, q.y - root, Lr, sway, t, k + 1.0, TG_ROWGAP, TG_ROWFOOT) * on);
    }
    h *= step(0.0015, uFront) * smoothstep(-0.02, 0.06, p.y + 0.02);
    return clamp(h, 0.0, 1.0) * smoothstep(0.0, 0.15, lv);
  }
  void main(){
    float t = uTime;
    if (uFilm < 0.5 && uTongues > 0.5) {
      float h = heatTongues(vP, t);
      if (h < 0.004) discard;
      gl_FragColor = vec4(rampTongues(h) * uI, 1.0);
      return;
    }
    if (uFilm < 0.5) {
      float h = heatLive(vP, t);
      if (h < 0.004) discard;
      gl_FragColor = vec4(rampLive(h) * uI, 1.0);
      return;
    }
    float temp;
    float a = fire(vP, t, temp);
    if (uFilm > 0.5) {
      // the stencil: the same fire cut a little larger and a hair off register, stepping per film frame
      vec2 off = vec2(0.02 * sin(uStep * 1.7), -0.015 + 0.01 * cos(uStep * 2.3)) * uTongue;
      float tmp2;
      float dyeA = smoothstep(0.0, 0.5, fire(vP * vec2(0.97, 0.97) + off, t, tmp2) * 1.6);
      if (a < 0.002 && dyeA < 0.002) discard;
      vec3 lum = vec3(1.0) * a * (0.3 + 1.0 * temp * temp);
      vec3 col = lum * mix(vec3(1.0), uDye * 1.15, dyeA * 0.9) + uDye * dyeA * 0.25;
      gl_FragColor = vec4(col * uI, 1.0);
    } else {
      if (a < 0.002) discard;
      vec3 col = mix(uEdge * 0.6, uMid, smoothstep(0.1, 0.6, temp));
      col = mix(col, uHot, smoothstep(0.72, 1.0, temp));
      gl_FragColor = vec4(col * a * uI * (0.45 + 0.75 * temp), 1.0);
    }
  }`;

/** smoke puffs: soft rolling billboards that rise, spread under a ceiling, and take the fire's light from below */
const SMOKE_VERT = /* glsl */ `
  attribute vec4 aS; // birth offset (0..1 of the cycle), seed, x along the region (0..1), z jitter
  uniform float uTime, uDensity, uLife, uRise, uCeil, uHasCeil, uSpread, uSize;
  uniform vec3 uA, uB, uDrift; uniform float uSheet, uFrontY;
  varying vec2 vUv; varying float vA; varying float vSeed; varying float vLow; varying float vAge;
  float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main(){
    vUv = uv; vSeed = aS.y;
    float cyc = uTime / uLife + aS.x;
    float age = fract(cyc);
    float gen = floor(cyc);
    float s = aS.y + gen * 7.31;
    vec3 base = mix(uA, uB, fract(aS.z + h1(s) * 0.5));
    // on a sheet the smoke rises off the burning front
    if (uSheet > 0.5) base.y = uFrontY + base.y * 0.6;
    // rise, slow down, drift; under a ceiling, roll out flat along it
    float y = uRise * (1.0 - pow(max(1.0 - age, 0.0), 1.6));
    vec3 p = base + vec3((h1(s * 2.1) - 0.5) * 0.3 * age, y, (h1(s * 3.3) - 0.5) * 0.25 * age + aS.w * 0.1);
    if (uHasCeil > 0.5) {
      float over = max(0.0, p.y - uCeil);
      p.y = min(p.y, uCeil) - 0.05 * h1(s * 4.4);
      p.x += sign(h1(s * 5.5) - 0.5) * over * uSpread;
    }
    // (mv7 w11) a draught carries it (out under the arch toward the house), more as it ages
    p += uDrift * pow(age, 1.4) * (0.7 + 0.6 * h1(s * 9.1));
    float size = uSize * (0.35 + 1.3 * age) * (0.7 + 0.6 * h1(s * 6.6));
    vAge = age;
    vLow = 1.0 - smoothstep(0.0, 0.5, age);
    vA = uDensity * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.55, 1.0, age));
    vec3 c = (modelMatrix * vec4(p, 1.0)).xyz;
    vec3 toCam = normalize(cameraPosition - c);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
    vec3 up = cross(toCam, right);
    float rot = (h1(s * 8.8) - 0.5) * 0.8 + uTime * 0.15 * (h1(s) - 0.5);
    float stretch = mix(1.8, 1.0, smoothstep(0.0, 0.7, age));
    vec2 pp = vec2(position.x / sqrt(stretch), position.y * sqrt(stretch));
    vec2 q = vec2(cos(rot) * pp.x - sin(rot) * pp.y, sin(rot) * pp.x + cos(rot) * pp.y);
    vec3 wp = c + (right * q.x + up * q.y) * size;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

const SMOKE_FRAG = /* glsl */ `
  uniform float uTime, uGlow, uLive;
  uniform vec3 uSmoke, uLit;
  varying vec2 vUv; varying float vA; varying float vSeed; varying float vLow; varying float vAge;
  ${NOISE}
  void main(){
    vec2 p = vUv - 0.5;
    float t = uTime * 0.22;
    if (uLive > 0.5) {
      // (mv7 w11) LIVE: a soft volume, not a mottle: low-frequency density that billows slowly, a round soft body
      // that thins as the puff grows; the fire lights it (warm through all of it, hot on its underside while low)
      vec3 q = vec3(vUv * 1.2, vSeed * 0.37);
      vec2 warp = vec2(fbm3(q + vec3(0.0, -t, 0.0)), fbm3(q + vec3(5.2, -t, 1.3))) - 0.5;
      float n = fbm3(vec3((vUv + warp * 0.55) * 1.7, vSeed * 0.37 + t * 0.4));
      float r = length(p) * 2.0;
      float body = 1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.75);
      // it thins as it rises and spreads
      float a = body * body * (0.5 + 0.5 * n) * vA * (1.0 - ${LIVE_SMOKE.thin.toFixed(3)} * vAge) * ${LIVE_SMOKE.alpha.toFixed(3)};
      if (a < 0.002) discard;
      float under = smoothstep(0.3, -0.5, p.y) * (0.3 + 0.7 * vLow);
      vec3 col = uSmoke * (0.8 + 0.4 * n) + uLit * uGlow * (${LIVE_SMOKE.lit.toFixed(3)} * (0.4 + 0.6 * vLow) + under * ${LIVE_SMOKE.under.toFixed(3)});
      gl_FragColor = vec4(col, a);
      return;
    }
    // curling smoke: domain-warped noise gives tendrils and billows, not blobs
    vec3 q = vec3(vUv * 2.2, vSeed * 0.37);
    vec2 warp = vec2(fbm3(q + vec3(0.0, -t, 0.0)), fbm3(q + vec3(5.2, -t, 1.3))) - 0.5;
    float n = fbm3(vec3((vUv + warp * 0.7) * 3.2, vSeed * 0.37 + t * 0.5));
    float r = length(p) * 2.0;
    float body = smoothstep(1.0, 0.15, r + (n - 0.5) * 1.3);
    float curl = smoothstep(0.38, 0.7, n);
    float a = body * (0.25 + 0.95 * curl) * vA;
    if (a < 0.003) discard;
    // the underside catches the fire's light (more when young and low)
    float under = smoothstep(0.25, -0.5, p.y) * vLow;
    vec3 col = uSmoke * (0.7 + 0.6 * n) + uLit * uGlow * under * (0.5 + curl);
    gl_FragColor = vec4(col, a * 0.9);
  }`;

/** embers: sparks that rise on the draught, wander and wink out (defocus themselves) */
const EMBER_VERT = /* glsl */ `
  attribute vec4 aE; // birth offset, seed, x along region, speed
  uniform float uTime, uLevel, uLife, uRise, uSpark; uniform vec3 uA, uB; uniform float uSheet, uFrontY;
  uniform float uFocus, uCoC, uPxH; uniform mat4 uBaseView, uBaseProj;
  varying float vA; varying float vSoft; varying float vHeat;
  float h1(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
  void main(){
    float cyc = uTime / uLife + aE.x;
    float age = fract(cyc);
    float s = aE.y + floor(cyc) * 5.17;
    vec3 base = mix(uA, uB, fract(aE.z + h1(s) * 0.7));
    if (uSheet > 0.5) base.y = uFrontY + base.y * 0.5;
    float rise = uRise * age * (0.5 + aE.w);
    vec3 p = base + vec3(sin(age * 9.0 + s) * 0.06 + (h1(s * 2.0) - 0.5) * 0.4 * age, rise, cos(age * 7.0 + s) * 0.05);
    vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.05, -mv.z);
    float core = (1.0 + 1.2 * h1(s * 3.0)) * uPxH * 0.0012 * uSpark / z;
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
    float size = max(core, coc);
    gl_PointSize = clamp(size, 1.0, 120.0);
    float alive = step(h1(s * 4.0), clamp(uLevel, 0.0, 1.0));
    vA = alive * (1.0 - age) * smoothstep(0.0, 0.05, age) * clamp((core * core) / (size * size), 0.03, 1.0) * (0.6 + 0.4 * sin(uTime * 23.0 + s * 10.0));
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vHeat = 1.0 - age;
  }`;
const EMBER_FRAG = /* glsl */ `
  uniform float uFilm; uniform vec3 uDye;
  varying float vA; varying float vSoft; varying float vHeat;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0 || vA < 0.002) discard;
    float a = mix(1.0 - smoothstep(0.3, 1.0, r), 1.0 - smoothstep(0.85, 1.0, r), vSoft) * vA;
    vec3 col = uFilm > 0.5 ? mix(vec3(1.6), uDye * 2.2, 0.75) : mix(vec3(2.4, 0.7, 0.15), vec3(4.0, 2.6, 1.2), vHeat);
    gl_FragColor = vec4(col * a, 1.0);
  }`;

// ---------------------------------------------------------------- the fire
export class AlFire {
  readonly group = new THREE.Group();
  readonly mode: FireMode;
  readonly region: FireRegion;
  readonly light?: THREE.PointLight;
  private flames: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** a sheet's continuous fire field */
  private sheetMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private smokeMesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private embers: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private levelK: Track = null;
  private smokeK: Track = null;
  private frontK: Track = null;
  private power: number;
  private seed: number;
  private scorchU = {
    uFireInv: { value: new THREE.Matrix4() },
    uFront: { value: 0 },
    uFireLevel: { value: 0 },
    uFireTime: { value: 0 },
  };
  private ext: { a: THREE.Vector3; b: THREE.Vector3; h: number; w: number };
  /** this fire's id (its scorch uniforms are named by it) */
  private uid = fireCount++;

  private constructor(cin: Cinema, o: AlFireOpts) {
    this.mode = o.mode ?? 'film';
    this.region = o.region;
    this.seed = o.seed ?? 1;
    const film = this.mode === 'film';
    const R = o.region;
    // the region's base segment (a → b), height and footprint
    let a: THREE.Vector3, b: THREE.Vector3, h: number, depth = 0;
    if (R.kind === 'line') {
      a = new THREE.Vector3(...R.a);
      b = new THREE.Vector3(...R.b);
      h = R.h;
    } else if (R.kind === 'box') {
      a = new THREE.Vector3(-R.w / 2, 0, 0);
      b = new THREE.Vector3(R.w / 2, 0, 0);
      h = R.h;
      depth = R.d;
    } else {
      a = new THREE.Vector3(-R.w / 2, 0, 0);
      b = new THREE.Vector3(R.w / 2, 0, 0);
      h = R.h;
      depth = R.d ?? 0.04;
    }
    const len = a.distanceTo(b);
    this.ext = { a, b, h, w: len };
    const sc = o.scale ?? 1;
    // ---- flames
    const sheet = R.kind === 'sheet';
    const nT = o.tongues ?? Math.max(6, Math.round(sheet ? (2.2 * len * Math.max(0.3, (o.band ?? 0.4) * h + Math.min(h * 0.3, 0.7) * 0.5)) / (Math.min(h * 0.3, 0.7) ** 2 * 0.45) : (len / 0.05) * Math.min(1.6, 0.5 + depth * 4)));
    const quad = new THREE.PlaneGeometry(1, 1, 1, 1);
    quad.translate(0, 0.5, 0);
    const fg = new THREE.InstancedBufferGeometry();
    fg.index = quad.index;
    fg.setAttribute('position', quad.attributes.position);
    fg.setAttribute('uv', quad.attributes.uv);
    const base = new Float32Array(nT * 3);
    const P = new Float32Array(nT * 4);
    const tongueH = sheet ? Math.min(h * 0.3, 0.7) : h;
    // a sheet's band: how deep below the front its tongues reach (the whole burning breadth of the cloth)
    const band = sheet ? (o.band ?? 0.4) * h : 0;
    for (let i = 0; i < nT; i++) {
      const s = this.seed * 13.7 + i * 1.618;
      const big = hash(s * 5.7);
      if (sheet) {
        // most tongues sit in the band, thickest at the front; one in eight is a stray licking above it
        const stray = i % 12 === 11;
        const u = (Math.floor(i * 0.618 * nT) % nT + 0.5 + (hash(s) - 0.5) * 0.9) / nT;
        const x = a.x + (b.x - a.x) * Math.min(1, Math.max(0, (i + 0.5 + (hash(s) - 0.5) * 2.2) / nT));
        const depthF = stray ? -0.08 - hash(s * 2.3) * 0.25 : Math.pow(hash(s * 2.3), 1.6);
        const z = (hash(s * 3.1) - 0.5) * depth;
        base.set([x, depthF, z], i * 3);
        void u;
        const wT = tongueH * (stray ? 0.16 + 0.1 * big : 0.32 + 0.2 * big);
        const hT = tongueH * (stray ? 0.3 + 0.25 * big : (0.8 + 0.7 * big) * (1 - 0.4 * depthF));
        P.set([wT, hT, s % 97, hash(s * 7.9) * 6.283], i * 4);
        continue;
      }
      const u = (i + 0.5 + (hash(s) - 0.5) * 0.8) / nT;
      const p = a.clone().lerp(b, Math.min(1, Math.max(0, u)));
      p.z += (hash(s * 3.1) - 0.5) * depth;
      base.set([p.x, p.y, p.z], i * 3);
      // big central tongues and small licking ones
      const wT = Math.max(0.05, Math.min(0.24, (len / nT) * 2.6)) * (0.6 + 0.8 * big);
      const hT = tongueH * (0.45 + 0.75 * big);
      P.set([wT, hT, s % 97, hash(s * 7.9) * 6.283], i * 4);
    }
    fg.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
    fg.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
    fg.instanceCount = nT;
    // tongues overlap along the region: normalise so a blaze isn't a blown-out sheet
    let wSum = 0;
    let aSum = 0;
    for (let i = 0; i < nT; i++) {
      wSum += P[i * 4];
      aSum += P[i * 4] * P[i * 4 + 1] * 0.55;
    }
    const overlap = Math.max(1, sheet ? aSum / Math.max(0.05, len * (band + tongueH * 0.6)) : wSum / Math.max(0.05, len));
    const dye = new THREE.Color(AL.flame);
    this.flames = new THREE.Mesh(
      fg,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uLevel: { value: 0 }, uFront: { value: 0 }, uSheet: { value: sheet ? 1 : 0 }, uSheetH: { value: h }, uScale: { value: sc }, uBand: { value: band },
          uFilm: { value: film ? 1 : 0 }, uI: { value: ((film ? 2.4 : 1.2) / Math.pow(overlap, 0.7)) * (o.intensity ?? 1) }, uStep: { value: 0 },
          uHot: { value: new THREE.Color(AL.fireWhite).multiplyScalar(2.6) }, uMid: { value: new THREE.Color(AL.flame).multiplyScalar(1.8) }, uEdge: { value: new THREE.Color('#B8301A').multiplyScalar(1.0) },
          uDye: { value: dye },
        },
        vertexShader: FLAME_VERT,
        fragmentShader: FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.flames.frustumCulled = false;
    this.flames.renderOrder = 8;
    this.flames.userData.stencil = 'flame';
    if (sheet) {
      // a sheet burns as one continuous field on the cloth; the instanced tongues stay for line and box regions
      this.flames.visible = false;
      const top = h + tongueH * sc * 1.6;
      const pg = new THREE.PlaneGeometry(len, top, 1, 1);
      pg.translate(0, top / 2, 0);
      this.sheetMesh = new THREE.Mesh(
        pg,
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 }, uLevel: { value: 0 }, uFront: { value: 0 }, uH: { value: h }, uBand: { value: band }, uTongue: { value: tongueH * sc },
            uW: { value: len }, uTop: { value: top }, uFilm: { value: film ? 1 : 0 }, uI: { value: (film ? 1.6 : 1.0) * (o.intensity ?? 1) }, uStep: { value: 0 },
            uHot: { value: new THREE.Color(AL.fireWhite).multiplyScalar(3.2) }, uMid: { value: new THREE.Color(AL.flame).multiplyScalar(2.0) }, uEdge: { value: new THREE.Color('#A8281A').multiplyScalar(1.1) },
            uYel: { value: new THREE.Color(AL.fireWhite).multiply(new THREE.Color(AL.flame)).lerp(new THREE.Color(AL.fireWhite), 0.35).multiplyScalar(LIVE_SHEET.yellow) },
            uPatch: { value: o.patch ?? LIVE_SHEET.patch },
            uTongues: { value: !film && o.look === 'tongues' ? 1 : 0 },
            ...(!film && o.look === 'tongues'
              ? {
                  uHot: { value: new THREE.Color(LIVE_TONGUES.hot[0]).multiplyScalar(LIVE_TONGUES.hot[1]) }, uMid: { value: new THREE.Color(LIVE_TONGUES.mid[0]).multiplyScalar(LIVE_TONGUES.mid[1]) },
                  uEdge: { value: new THREE.Color(LIVE_TONGUES.edge[0]).multiplyScalar(LIVE_TONGUES.edge[1]) }, uYel: { value: new THREE.Color(LIVE_TONGUES.yellow[0]).multiplyScalar(LIVE_TONGUES.yellow[1]) },
                }
              : {}),
            uDye: { value: dye },
          },
          vertexShader: SHEET_VERT,
          fragmentShader: SHEET_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      this.sheetMesh.position.set((a.x + b.x) / 2, 0, (R as { d?: number }).d ? ((R as { d?: number }).d as number) * 0.5 : 0.02);
      this.sheetMesh.renderOrder = 8;
      this.sheetMesh.frustumCulled = false;
      this.sheetMesh.userData.stencil = 'flame';
    }
    // ---- smoke
    const nS = o.puffs ?? Math.max(16, Math.round(40 * Math.max(0.5, len + h)));
    const sg = new THREE.InstancedBufferGeometry();
    const sq = new THREE.PlaneGeometry(1, 1);
    sg.index = sq.index;
    sg.setAttribute('position', sq.attributes.position);
    sg.setAttribute('uv', sq.attributes.uv);
    const S = new Float32Array(nS * 4);
    for (let i = 0; i < nS; i++) S.set([hash(i * 1.37 + this.seed), i * 3.71 + this.seed, hash(i * 2.91 + this.seed * 3), hash(i * 5.3) - 0.5], i * 4);
    sg.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 4));
    sg.instanceCount = nS;
    const top = a.clone().lerp(b, 0.5);
    this.smokeMesh = new THREE.Mesh(
      sg,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uDensity: { value: 0 }, uLife: { value: 5.5 }, uRise: { value: Math.max(0.6, h * 2.6) },
          uCeil: { value: o.ceiling ?? 0 }, uHasCeil: { value: o.ceiling != null ? 1 : 0 }, uSpread: { value: 1.6 }, uSize: { value: Math.max(0.18, Math.min(0.9, (len + h) * 0.35)) * sc * (film ? 1 : LIVE_SMOKE.size) },
          uLive: { value: film ? 0 : 1 }, uDrift: { value: new THREE.Vector3(...(o.smokeDrift ?? [0, 0, 0])) },
          uA: { value: a.clone().setY(a.y + tongueH * 0.6) }, uB: { value: b.clone().setY(b.y + tongueH * 0.6) }, uSheet: { value: sheet ? 1 : 0 }, uFrontY: { value: 0 },
          uGlow: { value: 0 },
          uSmoke: { value: new THREE.Color(o.smokeColor ?? (film ? '#4A4844' : AL.smoke)) },
          uLit: { value: film ? new THREE.Color('#58544E') : new THREE.Color(AL.flame).multiplyScalar(1.3) },
        },
        vertexShader: SMOKE_VERT,
        fragmentShader: SMOKE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.renderOrder = 7;
    void top;
    // ---- embers
    const nE = o.embers ?? Math.max(20, Math.round(60 * Math.max(0.5, len)));
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nE * 3), 3));
    const E = new Float32Array(nE * 4);
    for (let i = 0; i < nE; i++) E.set([hash(i * 1.91 + this.seed * 5), i * 2.17 + this.seed, hash(i * 3.33 + this.seed), 0.4 + hash(i * 4.4)], i * 4);
    eg.setAttribute('aE', new THREE.BufferAttribute(E, 4));
    this.embers = new THREE.Points(
      eg,
      new THREE.ShaderMaterial({
        uniforms: {
          ...cin.lensUniforms,
          uTime: { value: 0 }, uLevel: { value: 0 }, uLife: { value: o.sparkLife ?? 2.4 }, uRise: { value: Math.max(0.8, h * 3.5) }, uSpark: { value: o.sparks ?? 1 },
          uA: { value: a.clone().setY(a.y + tongueH * 0.3) }, uB: { value: b.clone().setY(b.y + tongueH * 0.3) }, uSheet: { value: sheet ? 1 : 0 }, uFrontY: { value: 0 },
          uFilm: { value: film ? 1 : 0 }, uDye: { value: dye },
        },
        vertexShader: EMBER_VERT,
        fragmentShader: EMBER_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.embers.frustumCulled = false;
    this.embers.renderOrder = 9;
    this.group.add(this.smokeMesh, this.flames, this.embers);
    if (this.sheetMesh) this.group.add(this.sheetMesh);
    // ---- the light it throws
    this.power = o.lightPower ?? (film ? 1.2 : 3);
    if (o.light !== false) {
      this.light = new THREE.PointLight(film ? '#FFFFFF' : AL.flame, 0, o.lightRange ?? 6, 2);
      this.light.position.copy(a.clone().lerp(b, 0.5)).add(new THREE.Vector3(0, tongueH * 0.5, 0.3));
      if (sheet) this.light.position.y = h * 0.3;
      this.group.add(this.light);
    }
  }

  static create(cin: Cinema, o: AlFireOpts) {
    return new AlFire(cin, o);
  }

  // ------------------------------------------------------------ timeline
  level(a: Key[] | number, t1?: number, from?: number, to?: number) {
    this.levelK = toKeys(a, t1, from, to);
    return this;
  }
  smoke(a: Key[] | number, t1?: number, from?: number, to?: number) {
    this.smokeK = toKeys(a, t1, from, to);
    return this;
  }
  front(a: Key[] | number, t1?: number, from?: number, to?: number) {
    this.frontK = toKeys(a, t1, from, to);
    return this;
  }
  levelAt(t: number) {
    return Math.max(0, evalTrack(this.levelK, t, 0));
  }
  smokeAt(t: number) {
    return Math.max(0, evalTrack(this.smokeK, t, Math.min(1, this.levelAt(t + 0.6) * 1.4)));
  }
  frontAt(t: number) {
    return Math.max(0, evalTrack(this.frontK, t, Math.min(1, this.levelAt(t))));
  }
  flicker(t: number) {
    const s = this.seed;
    return 1 + 0.16 * Math.sin(t * 17.3 + s) * Math.sin(t * 5.1 + s * 2) + 0.1 * Math.sin(t * 31.7 + s * 3) + 0.06 * Math.sin(t * 2.3 + s);
  }
  glowAt(t: number) {
    return this.levelAt(t) * this.flicker(t);
  }

  /** char a Standard/Physical material where the fire has passed (see the header) */
  scorch(mat: THREE.MeshStandardMaterial, o: { holes?: boolean; edge?: number; spread?: number; blister?: number; glow?: number; holeDepth?: number } = {}) {
    const U = this.scorchU;
    const holes = !!o.holes;
    const edge = o.edge ?? 0.05;
    /** (sheet) how far past the sheet's sides the char reaches (m) */
    const spread = o.spread ?? 0.25;
    /** the band ahead of the front where the surface blisters (m; 0 = none) */
    const blister = o.blister ?? 0;
    /** how far behind the front the cloth has burnt through (m; holes only) */
    const holeDepth = o.holeDepth ?? edge * 1.2;
    /** the band behind the front where the burnt cloth still glows with embers (m; 0 = none) */
    const glow = o.glow ?? 0;
    const H = this.ext.h;
    const sheet = this.region.kind === 'sheet';
    // every fire's names are its own, so several fires can scorch one material
    const n = this.uid;
    const f = (x: number) => x.toFixed(4);
    const prev = mat.onBeforeCompile;
    const prevKey = mat.customProgramCacheKey?.bind(mat);
    mat.onBeforeCompile = (sh, r) => {
      prev?.call(mat, sh, r);
      sh.uniforms[`uFireInv${n}`] = U.uFireInv;
      sh.uniforms[`uFront${n}`] = U.uFront;
      sh.uniforms[`uFireLevel${n}`] = U.uFireLevel;
      sh.uniforms[`uFireTime${n}`] = U.uFireTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vFireP${n}; uniform mat4 uFireInv${n};`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n vFireP${n} = (uFireInv${n} * modelMatrix * vec4(transformed, 1.0)).xyz;`);
      const noise = sh.fragmentShader.includes('float vnoise(vec3') ? '' : NOISE;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vFireP${n}; uniform mat4 uFireInv${n}; uniform float uFront${n}, uFireLevel${n}, uFireTime${n};\n${noise}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec3 fireEdgeGlow${n} = vec3(0.0);
          {
            vec3 P = vFireP${n};
            // the burn front: how high the fire has climbed here (ragged), and how far behind it this point is
            float fn = vnoise(vec3(P.x * 9.0, P.y * 3.0, 1.7)) * 0.6 + vnoise(vec3(P.x * 31.0, P.y * 11.0, 4.1)) * 0.4;
            float frontY = ${sheet ? `uFront${n} * ${f(H)} + ${RAG('P.x', `uFireTime${n}`, f(H))} + (fn - 0.5) * ${f(H * 0.03)}` : `uFireLevel${n} * ${f(H)} * 1.2 + (fn - 0.5) * ${f(H * 0.18)}`};
            float behind = frontY - P.y;
            // off a sheet, only what stands near the fire's base line chars (the wall over the sill, not the room)
            vec2 sa = vec2(${f(this.ext.a.x)}, ${f(this.ext.a.z)}), sb = vec2(${f(this.ext.b.x)}, ${f(this.ext.b.z)});
            vec2 sp = P.xz - sa; vec2 sd = sb - sa;
            float sdist = length(sp - sd * clamp(dot(sp, sd) / max(dot(sd, sd), 1e-6), 0.0, 1.0));
            // a sheet chars its own breadth and a little round it (the char spreads past the cloth onto the wall)
            float near = ${sheet ? `1.0 - smoothstep(${f(this.ext.w / 2)}, ${f(this.ext.w / 2 + spread)}, abs(P.x) + (fn - 0.5) * ${f(spread * 0.6)})` : `1.0 - smoothstep(${f(H * 0.15)}, ${f(H * 0.8)}, sdist + (fn - 0.5) * ${f(H * 0.3)})`};
            near *= step(-0.02, P.y + 0.02) * step(0.0005, uFireLevel${n} + uFront${n});
            float burnt = smoothstep(0.0, ${f(edge)}, behind) * near;
            float glowEdge = (1.0 - smoothstep(0.0, ${f(edge * 0.7)}, abs(behind))) * near * step(0.001, uFireLevel${n});
            ${holes ? `if (behind > ${f(holeDepth)} + (fn - 0.5) * ${f(Math.max(edge * 0.8, holeDepth * 0.5))} && near > 0.5) discard;` : ''}
            diffuseColor.rgb *= mix(1.0, 0.08, burnt);
            ${blister > 0 ? `// blisters ahead of the char: the paper bubbles and browns in spots
            float bl = smoothstep(0.0, -${f(blister)}, behind) * (1.0 - smoothstep(-${f(blister)}, -${f(blister * 2.5)}, behind));
            float spots = smoothstep(0.55, 0.8, vnoise(vec3(P.x * 60.0, P.y * 60.0, 3.3)));
            diffuseColor.rgb *= 1.0 - bl * near * step(0.001, uFireLevel${n}) * (0.25 + 0.55 * spots);` : ''}
            fireEdgeGlow${n} = vec3(${this.mode === 'film' ? '1.6, 1.5, 1.4' : '3.0, 1.1, 0.25'}) * glowEdge * (0.7 + 0.3 * sin(uFireTime${n} * 13.0 + P.x * 40.0));
            ${glow > 0 ? `// the burnt cloth behind the front: embers that glow and wink in the char
            float gb = smoothstep(0.0, ${f(edge)}, behind) * (1.0 - smoothstep(${f(glow * 0.4)}, ${f(glow)}, behind)) * near;
            float em = smoothstep(0.5, 0.85, vnoise(vec3(P.x * 38.0, P.y * 38.0 + uFireTime${n} * 0.6, uFireTime${n} * 0.8)));
            fireEdgeGlow${n} += vec3(${this.mode === 'film' ? '1.2, 1.1, 1.0' : '2.4, 0.7, 0.12'}) * gb * (0.25 + 0.75 * em) * step(0.001, uFireLevel${n});` : ''}
          }`,
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += fireEdgeGlow${n};`);
    };
    mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|al-fire-scorch-${n}-${holes}-${holeDepth}-${edge}-${spread}-${blister}-${glow}-${sheet}-${this.mode}-${H}`;
    mat.needsUpdate = true;
    return this;
  }

  update(t: number) {
    const lv = this.levelAt(t);
    const fl = this.flicker(t);
    const fm = this.flames.material.uniforms;
    fm.uTime.value = t;
    fm.uLevel.value = lv;
    fm.uFront.value = this.frontAt(t);
    fm.uSheet.value = this.region.kind === 'sheet' ? 1 : 0;
    fm.uStep.value = Math.floor(t * 18);
    this.flames.visible = lv > 0.002 && !this.sheetMesh;
    if (this.sheetMesh) {
      const u = this.sheetMesh.material.uniforms;
      u.uTime.value = t;
      u.uLevel.value = lv;
      u.uFront.value = this.frontAt(t);
      u.uStep.value = Math.floor(t * 18);
      this.sheetMesh.visible = lv > 0.002;
    }
    const sm = this.smokeMesh.material.uniforms;
    const sd = this.smokeAt(t);
    sm.uTime.value = t;
    sm.uDensity.value = Math.min(1, sd);
    sm.uGlow.value = Math.min(1.5, lv * fl);
    sm.uFrontY.value = this.frontAt(t) * this.ext.h;
    this.smokeMesh.visible = sd > 0.002;
    const em = this.embers.material.uniforms;
    em.uTime.value = t;
    em.uLevel.value = Math.min(1, lv * 1.2);
    em.uFrontY.value = this.frontAt(t) * this.ext.h;
    this.embers.visible = lv > 0.05;
    if (this.light) this.light.intensity = this.power * lv * fl;
    // scorch uniforms: the fire's frame (world → local) and the front
    this.group.updateWorldMatrix(true, false);
    this.scorchU.uFireInv.value.copy(this.group.matrixWorld).invert();
    this.scorchU.uFront.value = this.frontAt(t);
    this.scorchU.uFireLevel.value = lv;
    this.scorchU.uFireTime.value = t;
  }
}
