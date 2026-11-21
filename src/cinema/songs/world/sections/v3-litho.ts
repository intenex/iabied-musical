import * as THREE from 'three';
import { PRINT_GLSL, paperTexture, PRINT_SHARED, hexRGB } from '../../../heroes/wd-print.ts';

/**
 * THE CHROMOLITHOGRAPH LOOK for v3's plate (builder C): a plate from a
 * natural-history book after Haeckel's *Art Forms in Nature*. How the real
 * thing was made, and how each mark is simulated:
 *   - the GROUND: a black stone printed over the whole image area, the figures
 *     left in RESERVE (bare paper) so they glow out of the black; the black
 *     stone's crayon grain mottles it and a few paper specks show where the
 *     stone didn't take (groundGLSL / plateMaterial);
 *   - the COLOUR STONES: each figure is printed from three stones (a light
 *     tint, a mid colour, a dark), every stone drawn in litho crayon on grained
 *     stone, so its tone is a stochastic GRAIN of dots, thicker where darker,
 *     never a smooth gradient (lgCover); the stones overprint as transparent
 *     inks and land a hair out of register (uSlip);
 *   - the KEY: the drawing stone's stipple in the deepest shadows (lgStipple),
 *     and a fine bright reserve line around each figure where the black stone
 *     was cut back from it (lithoHull);
 *   - shading is FIXED ON THE PAPER: the light is a draughtsman's (from the
 *     upper left) and the viewing direction is the plate's normal, so the
 *     camera can move over the plate without the drawing changing; only a
 *     figure's own motion re-draws it (an animated plate);
 *   - every figure is FLATTENED onto the paper (uFlat), so its 3D form shades it
 *     but it never floats off the sheet.
 * Colours are display hex and come out exact under wd-print's printGrade.
 *
 *   lithoMaterial(o)   a figure's material (instancing and per-vertex tints supported)
 *   lithoHull(o)       its reserve line (an inverted hull, constant width on screen)
 *   plateMaterial(o)   the sheet: cream paper margin, the black stone ground, foxing
 *   labelMaterial(tex) a printed label (a canvas) on the plate, printing on with the stone grain
 *   LITHO              the pigments
 */

export const LITHO = {
  /** the paper (reserve) */
  paper: '#EFE6D0',
  paperEdge: '#E2D3B2',
  /** the black stone (a blue-black, as Haeckel's printers mixed it) */
  ground: '#15171D',
  groundLift: '#262A33',
  /** colour stones */
  rose: '#E3A08E',
  roseDeep: '#B5583F',
  ochre: '#D9A548',
  sepia: '#7B5636',
  umber: '#4A3423',
  green: '#9CBF6A',
  greenMid: '#5E8F43',
  greenDeep: '#2F5A32',
  ice: '#DCE9EE',
  iceMid: '#97B7C6',
  iceDeep: '#4F7487',
  blue: '#7F9FD0',
  blueDeep: '#2F4F86',
  vermilion: '#D4502F',
  copper: '#D08A4A',
  copperDeep: '#7E4224',
  plasma: '#F4C9B5',
  /** the key's stipple */
  key: '#1B1612',
} as const;

/**
 * THE LAMP over the plate (sweep 7): the printed sheet lies under a reading lamp up to its upper left (as the
 * bench's lamp in the intro, wd-print `BENCH_LAMP`), so the plate has a pool of light and a far corner that
 * falls off, not an evenly lit screen. Every mark on the plate (the sheet, the figures, their reserve lines, the
 * labels) takes the same light at its plate position (`lgLamp`), so a key anywhere on the plate sees one lamp,
 * and the camera moving over the plate never changes it. Where the ink is dark (the black stone, a figure's
 * darkest stone) its oily surface and the crayon's tooth catch a warm sheen near the lamp; the pale paper and
 * the colour stones only take the pool (nothing brighter than `lift` above the print's own colour).
 * The pool's centre is a share of the sheet from its centre, so both aspects' plates are lit alike (setLamp).
 */
export const PLATE_LAMP = {
  /** the pool's centre, as a share of the sheet's width and height from its centre (x right, y up) */
  at: [-0.32, 0.36] as const,
  /** the lamp's height over the sheet, in sheet diagonals: lower = a tighter pool and a darker far corner */
  height: 0.62,
  /** how much the light falls away from the pool (the multiplier at the far corner is ~1 - far * 0.8) */
  far: 0.16,
  /** how much the pool's centre lifts the print (1 + lift): small, so the paper never blows out */
  lift: 0.04,
  /** the warm sheen on dark ink under the lamp (display units at the pool's centre) */
  sheen: 0.095,
  /** the share of the sheen carried by the crayon's tooth (the grain's peaks) rather than spread evenly */
  tooth: 0.5,
  /** the sheen's colour (display, the lamp's warm tungsten) */
  warm: [1.0, 0.84, 0.64] as const,
};

/**
 * THE PLATE AS A PHOTOGRAPHED SHEET (sweep 10, round 3). The lamp above lit a flat graphic: a pool and a sheen, no
 * surface. PLATE_PHOTO gives the sheet the heavy plate paper's tooth and felt marks in relief under that same lamp
 * (lit on the lamp's side, shaded on the other), on the margin, under the colour stones and, as breaks in the oily
 * sheen, on the black stone. Every mark passes through `lgLamp`, so the whole plate gains it at once. Fixed to the
 * plate (a function of the plate point only, never of time or the camera): it cannot boil or swim, and it fades
 * where the plate is so small on screen that the tooth would alias. `?wdplate=0` shows the plate as it was.
 */
export const PLATE_PHOTO = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdplate') === '0'),
  /** relief of the paper's fibres and felt marks (0 = none) */
  fibre: 0.2,
  /** relief of the tooth (0 = none) and its size (cycles per paper px, 140 px a plate unit; 0.3 = about 3 px) */
  tooth: 0.085,
  toothF: 0.3,
  /** the felt's coarser marks, as a share of the tooth: what is left of the surface when the whole plate is in frame */
  felt: 1.1,
  /** the most the relief may lighten or darken a mark (so no speck reads as a spot) */
  max: 0.055,
  /** how strongly the relief breaks the lamp's sheen on dark ink (0 = an even sheen) */
  sheen: 7,
  /** the relief on dark ink away from the lamp, in display units per unit of relief (the black is never a flat field) */
  ink: 0.28,
};

/** the lamp's shared uniforms (every litho material reads the same): (cx, cy, height, on), (far, lift, sheen, tooth) */
export const LAMP = {
  u: { value: new THREE.Vector4(0, 0, 10, 0) },
  k: { value: new THREE.Vector4(PLATE_LAMP.far, PLATE_LAMP.lift, PLATE_LAMP.sheen, PLATE_LAMP.tooth) },
  warm: { value: new THREE.Vector3(...PLATE_LAMP.warm) },
};

/** place the lamp over a w × h sheet (centred at the plate's origin) and turn it on */
export function setLamp(w: number, h: number) {
  const L = PLATE_LAMP;
  LAMP.u.value.set(w * L.at[0], h * L.at[1], Math.hypot(w, h) * L.height, 1);
  LAMP.k.value.set(L.far, L.lift, L.sheen, L.tooth);
}

const v3 = (hex: string) => new THREE.Vector3(...hexRGB(hex));

/**
 * THE TINT STONE (sweep 8: the black stone was a flat ground, the plate sparse beside Haeckel's): an extra stone prints radiolaria over the
 * whole sheet in a tone a little off the black, each with its own shells, spokes and pores (`lgRadiolarian`), broken by the crayon's grain.
 * `amt`: how far toward the paper it prints; keep it under the labels' contrast (they read on it at full size in both aspects).
 */
export const TINT = { amt: 0.115 };

/** shared GLSL: the stone grain, stipple, transparent overprint, the ground, the lamp */
export const LITHO_GLSL = /* glsl */ `
uniform vec3 uGroundC, uGroundLiftC, uPaperC;
uniform float uGrainK;
uniform vec4 uLamp, uLampK;
uniform vec3 uLampWarm;
// the stone's grain: two octaves of value noise (0..1)
float lgGrain(vec2 p){ return wdNoise(p) * 0.62 + wdNoise(p * 2.31 + 11.3) * 0.38; }
// coverage of a stone that wants tone 'want' (0..1): a stochastic grain, anti-aliased, fading to the mean
// tone when the grain is finer than a couple of pixels
float lgCover(vec2 p, float want, float seed){
  if(want <= 0.001) return 0.0;
  if(want >= 0.999) return 1.0;
  vec2 q = p * uGrainK;
  float n = lgGrain(q + seed * 17.13);
  float th = mix(0.12, 0.88, want);
  float fw = length(fwidth(q));
  float w = 0.035 + fw * 0.35;
  float c = smoothstep(n - w, n + w, th);
  return mix(c, want, smoothstep(0.6, 1.6, fw));
}
// the key stone's stipple: dots on a jittered grid, radius grows with darkness
float lgStipple(vec2 p, float dark, float seed){
  if(dark <= 0.001) return 0.0;
  vec2 q = p * uGrainK * 0.42;
  vec2 i = floor(q), f = fract(q);
  vec2 c = vec2(wdHash(i + seed), wdHash(i + seed + 7.7)) * 0.5 + 0.25;
  float r = sqrt(clamp(dark, 0.0, 1.0)) * 0.46;
  float fw = length(fwidth(q));
  float d = length(f - c);
  float m = 1.0 - smoothstep(r - fw * 0.7, r + fw * 0.7, d);
  return mix(m, dark * dark * 0.6, smoothstep(0.35, 0.9, fw));
}
// a transparent litho ink over what's below
vec3 lgLay(vec3 below, vec3 ink, float d){
  vec3 m = below * clamp(ink / max(uPaperC, vec3(0.05)), 0.0, 1.2);
  return mix(below, m, clamp(d, 0.0, 1.0));
}
// one radiolarian, the plate's tint stone (TINT in v3-litho): q in its cell's units (-0.5..0.5), h its hash, fw a pixel in those units
float lgLine(float d, float w, float fw){ return 1.0 - smoothstep(w, w + fw * 1.2, abs(d)); }
float lgRadiolarian(vec2 q, float h, float fw){
  float a0 = h * 40.0;
  q = mat2(cos(a0), -sin(a0), sin(a0), cos(a0)) * q;
  float r = length(q);
  if(r > 0.49) return 0.0;
  float a = atan(q.y, q.x);
  float n = 6.0 + 2.0 * floor(fract(h * 3.7) * 4.0);
  float sect = 6.28318 / n;
  float sa = mod(a + sect * 0.5, sect) - sect * 0.5;   // the angle from the nearest spoke
  float sb = mod(a, sect) - sect * 0.5;                // the angle from the nearest gap
  float R1 = 0.13 + 0.09 * fract(h * 7.3);
  float R2 = R1 + 0.1 + 0.05 * fract(h * 11.1);
  float R3 = R2 + 0.1;
  float m = max(lgLine(r - R1, 0.0035, fw), lgLine(r - R2, 0.0035, fw));
  // the spokes, past the outer shell, each ending in a little fork
  float tip = R3 + 0.06 + 0.05 * fract(h * 5.9);
  float spoke = lgLine(sa * r, 0.0028, fw) * step(R1, r) * step(r, tip);
  m = max(m, spoke);
  vec2 sp = vec2(r - tip, sa * r);
  m = max(m, lgLine(abs(sp.y) - (r - (tip - 0.05)) * 0.5, 0.0028, fw) * step(tip - 0.05, r) * step(r, tip + 0.02));
  // the lattice between the shells: a pore in every gap, a smaller one over it
  float Rm = (R1 + R2) * 0.5;
  m = max(m, lgLine(length(vec2(r - Rm, sb * r)) - (R2 - R1) * 0.3, 0.0028, fw));
  m = max(m, lgLine(length(vec2(r - (R2 + 0.04), sa * r)) - 0.018, 0.0025, fw) * step(R2 + 0.01, r));
  // the core
  m = max(m, lgLine(r - R1 * 0.45, 0.003, fw));
  return m;
}
// the tint stone's plate-wide tracery
float lgTint(vec2 p){
  vec2 g = p / 2.25;
  float ro = floor(g.y);
  g.x += mod(ro, 2.0) * 0.5;
  vec2 c = floor(g);
  vec2 q = fract(g) - 0.5;
  float h = wdHash(c + 3.3);
  if(h < 0.3) return 0.0;
  // a form's size within its cell, from a small one to one that fills it: so it never reads as wallpaper
  float sc = 0.98 + 0.75 * fract(h * 19.0);
  // measured from the plate point, not the wrapped cell: a derivative across a cell's edge would mark the seam
  float fw = max(length(fwidth(p)) / 2.25 * sc, 1e-4);
  // too small to cut cleanly: the tracery goes to its mean tone
  float keep = 1.0 - smoothstep(0.004, 0.012, fw);
  // and a little off its cell's centre
  vec2 off = (vec2(fract(h * 23.0), fract(h * 37.0)) - 0.5) * (1.0 - 1.0 / sc) * 0.9;
  return lgRadiolarian((q + off) * sc, h, fw) * keep * (0.5 + 0.5 * fract(h * 13.0));
}
// the black stone ground at plate point p (with the paper's fibre under it)
vec3 lgGround(vec2 p){
  vec3 fib = wdPaperRaw(p * 140.0);
  float g = lgGrain(p * uGrainK * 0.5 + 3.1);
  float m = wdFbm(p * 0.6 + 9.0);
  vec3 c = mix(uGroundC, uGroundLiftC, clamp(g * 0.55 + (m - 0.5) * 0.5, 0.0, 1.0) * 0.55);
  // the tint stone: radiolaria cut in a tone a little off the black, broken by the crayon's grain (TINT)
  c = mix(c, uPaperC, lgTint(p) * ${TINT.amt.toFixed(3)} * smoothstep(0.2, 0.55, g));
  // specks of paper where the stone didn't take: round, jittered, a lithographer's flecks (they were square, and printed as pixels in a close)
  vec2 sq = p * uGrainK * 0.7;
  vec2 si = floor(sq);
  float sh = wdHash(si + 5.0);
  if(sh > 0.992 && wdNoise(p * 3.0) > 0.55){
    vec2 sc = vec2(wdHash(si + 8.1), wdHash(si + 2.9)) * 0.5 + 0.25;
    float sr = 0.14 + 0.2 * fract(sh * 91.0);
    float fw = length(fwidth(sq));
    c = mix(c, uPaperC * 0.8, (1.0 - smoothstep(sr - fw, sr + fw, length(fract(sq) - sc))) * 0.35);
  }
  c *= 1.0 + fib.x * 0.05;
  return c;
}
// the lamp's light on plate point p (PLATE_LAMP): 1 under the lamp, falling off by the cosine-cubed law
float lgPool(vec2 p){
  float r = length(p - uLamp.xy) / uLamp.z;
  return pow(1.0 + r * r, -1.5);
}
// a mark of display colour c at plate point p under the lamp: the pool's light, and a warm sheen where the ink
// is dark, carried mostly by the crayon's tooth
${PLATE_PHOTO.on ? `
// PLATE_PHOTO: the sheet's surface at plate point p (fibres and felt marks, the tooth between them), and its relief
// under the lamp: the height's fall toward the lamp, fading where the paper's px are finer than the screen's
float lgHeight(vec2 q, float fineK){
  float f = texture2D(uPaperTex, q / 1024.0).r - 0.5;
  // the tooth: a fine grain (gone where it would be finer than the screen) over the felt's coarser marks
  float t = ((wdNoise(q * ${PLATE_PHOTO.toothF.toFixed(3)}) - 0.5) + (wdNoise(q * ${(PLATE_PHOTO.toothF * 2.6).toFixed(3)} + 4.2) - 0.5) * 0.5) * fineK
    + (wdNoise(q * ${(PLATE_PHOTO.toothF * 0.4).toFixed(3)} + 9.1) - 0.5) * ${PLATE_PHOTO.felt.toFixed(2)};
  return f * ${PLATE_PHOTO.fibre.toFixed(3)} + t * ${PLATE_PHOTO.tooth.toFixed(3)};
}
float lgRelief(vec2 p){
  vec2 q = p * 140.0;
  vec2 L = normalize(uLamp.xy - p);
  float fw = length(fwidth(q));
  float all = 1.0 - smoothstep(2.4, 4.2, fw);
  if(all <= 0.0) return 0.0;
  float fineK = 1.0 - smoothstep(0.8, 1.7, fw);
  float d = max(1.6, fw * 0.9);
  return clamp((lgHeight(q, fineK) - lgHeight(q + L * d, fineK)) * all, -${PLATE_PHOTO.max.toFixed(3)}, ${PLATE_PHOTO.max.toFixed(3)});
}` : 'float lgRelief(vec2 p){ return 0.0; }'}
vec3 lgLamp(vec3 c, vec2 p){
  if(uLamp.w <= 0.0) return c;
  float e = lgPool(p);
  float rl = lgRelief(p);
  float lit = mix(1.0 - uLampK.x, 1.0 + uLampK.y, e) * (1.0 + rl);
  float dark = 1.0 - smoothstep(0.1, 0.42, dot(c, vec3(0.299, 0.587, 0.114)));
  // the tooth: a grain finer than the stone's mottle, fading to its mean where it would be finer than ~2 px
  vec2 q = p * uGrainK * 1.1 + 3.1;
  float tooth = smoothstep(0.3, 0.8, lgGrain(q));
  tooth = mix(tooth, 0.5, smoothstep(0.45, 1.1, length(fwidth(q))));
  float sh = uLampK.z * e * e * e * dark * mix(1.0, tooth * 1.6, uLampK.w) * clamp(1.0 + rl * ${PLATE_PHOTO.sheen.toFixed(2)}, 0.0, 2.0);
  // the oily black is a surface too: away from the pool the relief still lifts and shades it a little
  vec3 ink = dark * rl * ${PLATE_PHOTO.ink.toFixed(3)} * uLampWarm * mix(0.55, 1.0, e);
  return mix(c, max(c * lit + sh * uLampWarm + ink, 0.0), uLamp.w);
}
`;

const FIG_VERT = /* glsl */ `
uniform float uFlat, uPlateZ;
uniform vec2 uSlip;
uniform vec4 uWave; // amp, k, speed, time: a flagellum's beat (local x by local y)
uniform float uUseInst;
attribute vec3 aTint;
attribute vec4 aInst;
varying vec3 vN;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec4 vClip;
varying vec3 vTint;
varying vec4 vInst;
varying float vWdAsp;
void main(){
  vec3 pos = position;
  if(uWave.x > 0.0){
    float s = max(pos.y, 0.0);
    pos.x += sin(s * uWave.y - uWave.w * uWave.z) * uWave.x * s;
  }
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(pos, 1.0);
  vN = normalize(mat3(M) * normal);
  w.z = uPlateZ + (w.z - uPlateZ) * uFlat;
  vWorld = w.xyz;
  vLocal = pos;
  vTint = aTint;
  #ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
  #endif
  vInst = uUseInst > 0.5 ? aInst : vec4(1.0, 0.0, 0.0, 0.0);
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec4 clip = projectionMatrix * viewMatrix * w;
  float asp = vWdAsp;
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  clip.xy += uSlip * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;

const FIG_FRAG = /* glsl */ `
uniform vec3 uS1, uS2, uS3, uKeyC, uEdgeC;
uniform vec3 uLight;
uniform float uPrint, uGhost, uRim, uSeed, uAlpha, uTintAmt, uToneBias, uLines, uLinesK, uEdge;
varying vec3 vN;
varying vec3 vWorld;
varying vec3 vLocal;
varying vec4 vClip;
varying vec3 vTint;
varying vec4 vInst;
${PRINT_GLSL}
${LITHO_GLSL}
void main(){
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  vec2 p = vWorld.xy;
  // the draughtsman's light, fixed on the paper; the eye is the plate's normal
  float lam = dot(N, normalize(uLight));
  float facing = clamp(N.z, 0.0, 1.0);
  float tone = clamp(0.5 + 0.5 * lam + uToneBias, 0.0, 1.0);
  // the form turns away at its silhouette: a dark edge for solid things, a bright one for glassy things
  float edge = 1.0 - facing;
  tone = mix(tone, tone * (1.0 - 0.45 * smoothstep(0.35, 0.95, edge)), 1.0 - uRim);
  tone = max(tone, uRim * smoothstep(0.45, 0.98, edge));
  // veins / ridges drawn along the form (grass blades, coil windings)
  if(uLines > 0.0){
    float l = abs(fract(vLocal.x * uLinesK) - 0.5) * 2.0;
    float fw = fwidth(vLocal.x * uLinesK) * 2.0;
    float ln = 1.0 - smoothstep(0.18 - fw, 0.18 + fw, l);
    ln *= 1.0 - smoothstep(0.3, 0.8, fw);
    tone = mix(tone, tone * 0.55, ln * uLines);
  }
  float seed = uSeed + vInst.z * 13.0;
  // the three stones: light everywhere but the scraped highlight, mid below the light, dark in shadow
  float c1 = lgCover(p, smoothstep(0.985, 0.78, tone), seed + 1.0);
  float c2 = lgCover(p, smoothstep(0.80, 0.34, tone), seed + 2.0);
  float c3 = lgCover(p, smoothstep(0.46, 0.06, tone), seed + 3.0);
  float st = lgStipple(p, smoothstep(0.30, 0.0, tone), seed + 4.0);
  // printing on: the reserve first, then each stone in turn (each with its own grain)
  float pr = uPrint * vInst.x;
  float res = lgCover(p, clamp(pr / 0.35, 0.0, 1.0), seed + 9.0);
  c1 *= lgCover(p, clamp((pr - 0.25) / 0.3, 0.0, 1.0), seed + 21.0);
  c2 *= lgCover(p, clamp((pr - 0.4) / 0.3, 0.0, 1.0), seed + 22.0);
  c3 *= lgCover(p, clamp((pr - 0.55) / 0.3, 0.0, 1.0), seed + 23.0);
  st *= step(0.8, pr);
  vec3 s1 = uS1, s2 = uS2, s3 = uS3;
  if(uTintAmt > 0.0){
    s1 = mix(s1, mix(uPaperC, vTint, 0.45), uTintAmt);
    s2 = mix(s2, vTint, uTintAmt);
    s3 = mix(s3, vTint * 0.55, uTintAmt);
  }
  vec3 col = uPaperC * (1.0 + wdPaperRaw(p * 140.0).x * 0.04);
  col = lgLay(col, s1, c1);
  col = lgLay(col, s2, c2);
  col = lgLay(col, s3, c3);
  col = mix(col, uKeyC, st * 0.85);
  // a ghost: the colour stones lifted, only a faint reserve of the form left
  float gh = clamp(uGhost + vInst.y, 0.0, 1.0);
  vec3 ground = lgGround(p);
  vec3 ghost = mix(ground, mix(uPaperC, uEdgeC, 0.5) * 0.42, 0.18 + 0.5 * smoothstep(0.5, 0.95, edge));
  col = mix(col, ghost, gh);
  col = mix(ground, col, res);
  gl_FragColor = vec4(wdToHDR(lgLamp(col, p)), uAlpha);
}`;

export interface LithoOpts {
  /** the three stones: light, mid, dark (display hex) */
  s1: string;
  s2: string;
  s3: string;
  /** the key's stipple colour */
  key?: string;
  /** glassy (bright silhouette) 0..1, else a solid form darkening at its edge */
  rim?: number;
  /** shift the lighting (+ lighter) */
  toneBias?: number;
  /** the draughtsman's light (plate space; default from the upper left, a little in front) */
  light?: [number, number, number];
  /** per-vertex tints (attribute aTint, display sRGB 0..1) replace the stones' hue by this much */
  tint?: number;
  /** stripes along local x (veins): amount and frequency */
  lines?: number;
  linesK?: number;
  /** registration slip of the colour stones (design px) */
  slip?: [number, number];
  /** flatten onto the plate: z scale about uPlateZ */
  flat?: number;
  plateZ?: number;
  seed?: number;
  /** per-instance attribute aInst = (print, ghost, seed, -) */
  inst?: boolean;
  transparent?: boolean;
  alpha?: number;
  /** the reserve line's colour (also the ghost's) */
  edge?: string;
}

export type LithoMaterial = THREE.ShaderMaterial;

const shared = () => ({
  uPaperTex: { value: paperTexture() },
  uSheet: PRINT_SHARED.uSheet,
  uGroundC: { value: v3(LITHO.ground) },
  uGroundLiftC: { value: v3(LITHO.groundLift) },
  uPaperC: { value: v3(LITHO.paper) },
  uGrainK: GRAIN,
  uLamp: LAMP.u,
  uLampK: LAMP.k,
  uLampWarm: LAMP.warm,
});

/** grain cells per plate unit (shared: the plate's whole print has one stone grain) */
export const GRAIN = { value: 46 };

export function lithoMaterial(o: LithoOpts): LithoMaterial {
  const l = o.light ?? [-0.55, 0.62, 0.56];
  return new THREE.ShaderMaterial({
    vertexShader: FIG_VERT,
    fragmentShader: FIG_FRAG,
    uniforms: {
      ...shared(),
      uS1: { value: v3(o.s1) },
      uS2: { value: v3(o.s2) },
      uS3: { value: v3(o.s3) },
      uKeyC: { value: v3(o.key ?? LITHO.key) },
      uEdgeC: { value: v3(o.edge ?? LITHO.paper) },
      uLight: { value: new THREE.Vector3(...l).normalize() },
      uPrint: { value: 1 },
      uGhost: { value: 0 },
      uRim: { value: o.rim ?? 0 },
      uToneBias: { value: o.toneBias ?? 0 },
      uSeed: { value: o.seed ?? 1 },
      uAlpha: { value: o.alpha ?? 1 },
      uTintAmt: { value: o.tint ?? 0 },
      uLines: { value: o.lines ?? 0 },
      uLinesK: { value: o.linesK ?? 8 },
      uSlip: { value: new THREE.Vector2(...(o.slip ?? [1.2, -0.8])) },
      uFlat: { value: o.flat ?? 0.05 },
      uPlateZ: { value: o.plateZ ?? 0.3 },
      uWave: { value: new THREE.Vector4(0, 0, 0, 0) },
      uUseInst: { value: o.inst ? 1 : 0 },
    },
    transparent: !!o.transparent,
    depthWrite: !o.transparent,
    side: THREE.FrontSide,
  });
}

const HULL_VERT = /* glsl */ `
uniform float uFlat, uPlateZ, uWidth, uUseInst;
uniform vec4 uWave;
attribute vec4 aInst;
varying vec4 vClip;
varying vec3 vWorld;
varying vec4 vInst;
varying float vWdAsp;
void main(){
  vec3 pos = position;
  if(uWave.x > 0.0){
    float s = max(pos.y, 0.0);
    pos.x += sin(s * uWave.y - uWave.w * uWave.z) * uWave.x * s;
  }
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(pos, 1.0);
  vec3 n = normalize(mat3(M) * normal);
  w.z = uPlateZ + (w.z - uPlateZ) * uFlat;
  vWorld = w.xyz;
  vInst = uUseInst > 0.5 ? aInst : vec4(1.0, 0.0, 0.0, 0.0);
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec4 clip = projectionMatrix * viewMatrix * w;
  vec2 nc = (projectionMatrix * viewMatrix * vec4(n, 0.0)).xy;
  float l = length(nc);
  nc = l > 1e-5 ? nc / l : vec2(0.0);
  float asp = vWdAsp;
  vec2 k = vec2(1.0 / max(asp, 1.0), min(asp, 1.0)) / 540.0;
  clip.xy += nc * uWidth * k * clip.w;
  vClip = clip;
  gl_Position = clip;
}`;

const HULL_FRAG = /* glsl */ `
uniform vec3 uEdgeC;
uniform float uPrint, uGhost, uAlpha, uSeed;
varying vec4 vClip;
varying vec3 vWorld;
varying vec4 vInst;
${PRINT_GLSL}
${LITHO_GLSL}
void main(){
  vec2 p = vWorld.xy;
  float pr = uPrint * vInst.x;
  float c = lgCover(p, clamp(pr / 0.35, 0.0, 1.0), uSeed + 31.0);
  float gh = clamp(uGhost + vInst.y, 0.0, 1.0);
  vec3 ground = lgGround(p);
  vec3 line = uEdgeC * (0.92 + 0.08 * lgGrain(p * uGrainK));
  vec3 col = mix(ground, mix(line, mix(ground, line * 0.5, 0.45), gh), c);
  gl_FragColor = vec4(wdToHDR(lgLamp(col, p)), uAlpha);
}`;

/** the reserve line around a figure: an inverted hull, `width` design px on screen */
export function lithoHull(o: { width?: number; edge?: string; flat?: number; plateZ?: number; inst?: boolean; seed?: number } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: HULL_VERT,
    fragmentShader: HULL_FRAG,
    uniforms: {
      ...shared(),
      uEdgeC: { value: v3(o.edge ?? LITHO.paper) },
      uWidth: { value: o.width ?? 1.6 },
      uFlat: { value: o.flat ?? 0.05 },
      uPlateZ: { value: o.plateZ ?? 0.3 },
      uPrint: { value: 1 },
      uGhost: { value: 0 },
      uAlpha: { value: 1 },
      uSeed: { value: o.seed ?? 1 },
      uWave: { value: new THREE.Vector4(0, 0, 0, 0) },
      uUseInst: { value: o.inst ? 1 : 0 },
    },
    side: THREE.BackSide,
  });
}

/** set a figure's (and its hull's) printing-on and ghost */
export function setPrint(mats: THREE.ShaderMaterial[], print: number, ghost = 0) {
  for (const m of mats) {
    m.uniforms.uPrint.value = print;
    m.uniforms.uGhost.value = ghost;
  }
}

const PLATE_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
varying float vWdAsp;
void main(){
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PLATE_FRAG = /* glsl */ `
uniform vec4 uInset;   // the black stone's rectangle (x0, y0, x1, y1), plate units
uniform vec2 uSize;    // the sheet (w, h)
uniform vec3 uEdgeC;
uniform float uGround; // 0..1 the black stone printed (the reveal)
varying vec3 vLocal;
varying vec3 vWorld;
${PRINT_GLSL}
${LITHO_GLSL}
void main(){
  vec2 p = vLocal.xy;
  vec3 fib = wdPaperRaw(p * 140.0);
  // the sheet: cream, toned toward its edges with age, a few foxing spots
  vec2 e = min(p - (-uSize * 0.5), uSize * 0.5 - p);
  float edge = min(e.x, e.y);
  vec3 paper = uPaperC * (1.0 + fib.x * 0.05 + fib.y * 0.015) - fib.z * 0.06;
  paper = mix(uEdgeC, paper, smoothstep(0.0, 0.9, edge));
  float fox = smoothstep(0.78, 0.86, wdFbm(p * 1.7 + 4.0)) * smoothstep(0.55, 0.75, wdNoise(p * 9.0));
  paper = mix(paper, paper * vec3(0.86, 0.76, 0.62), fox * 0.5);
  // the black stone: a crisp block edge, slightly ragged with the grain
  vec2 a = p - uInset.xy, b = uInset.zw - p;
  float d = min(min(a.x, a.y), min(b.x, b.y));
  float rag = (lgGrain(p * uGrainK * 0.8) - 0.5) * 0.012;
  float inside = smoothstep(-0.004, 0.004, d + rag);
  inside *= lgCover(p, uGround, 41.0);
  vec3 col = mix(paper, lgGround(p), inside);
  gl_FragColor = vec4(wdToHDR(lgLamp(col, p)), 1.0);
}`;

/** the plate's sheet: w × h plate units, the black stone inset by `inset` = [left, bottom, right, top] */
export function plateMaterial(w: number, h: number, inset: [number, number, number, number]) {
  return new THREE.ShaderMaterial({
    vertexShader: PLATE_VERT,
    fragmentShader: PLATE_FRAG,
    uniforms: {
      ...shared(),
      uInset: { value: new THREE.Vector4(-w / 2 + inset[0], -h / 2 + inset[1], w / 2 - inset[2], h / 2 - inset[3]) },
      uSize: { value: new THREE.Vector2(w, h) },
      uEdgeC: { value: v3(LITHO.paperEdge) },
      uGround: { value: 1 },
    },
  });
}

const LABEL_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uPrint, uSeed, uAlpha;
uniform float uOnGround;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec2 vUv;
${PRINT_GLSL}
${LITHO_GLSL}
void main(){
  vec4 t = texture2D(uMap, vUv);
  if(t.a < 0.004) discard;
  vec2 p = vWorld.xy;
  float c = lgCover(p, clamp(uPrint, 0.0, 1.0), uSeed);
  // printed type: a little ink squash and the paper's fibre in it
  float a = t.a * c * uAlpha * (0.94 + 0.06 * lgGrain(p * uGrainK * 1.7));
  gl_FragColor = vec4(wdToHDR(lgLamp(t.rgb, p)), a);
}`;

const LABEL_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
varying vec2 vUv;
varying float vWdAsp;
void main(){
  vLocal = position;
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** a printed label on the plate from a canvas texture (sRGB display colours), printing on with uPrint */
export function labelMaterial(tex: THREE.Texture, seed = 1) {
  return new THREE.ShaderMaterial({
    vertexShader: LABEL_VERT,
    fragmentShader: LABEL_FRAG,
    uniforms: {
      ...shared(),
      uMap: { value: tex },
      uPrint: { value: 1 },
      uSeed: { value: seed },
      uAlpha: { value: 1 },
      uOnGround: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
  });
}
