import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { text3d, setText, type Text3D } from '../kit/text3d.ts';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, box, torus, cylinder, displace, vnoise3, type V3 } from './pieces-sculpt.ts';
import { withHuman } from './pieces-human.ts';

/**
 * THE PIECES (No. 02 "And Yet"): the sculpted game figurines that stand on
 * the gods' board. Heirloom chess-set quality: ivory, bronze, stone, glass and
 * light, each on a turned black-stone base with an enamel band and a
 * heraldic shield in its god's colour. Shared by builders A (intro/outro),
 * B (verse 1, pre-chorus), C (choruses), D (verse 2) and E (bridge).
 *
 * ─────────────────────────────────────────────────────────────── API (stable)
 *
 *   import { Piece, PieceLights, HERALDRY, type PieceKind } from '../../../heroes/pieces.ts';
 *
 *   const tiger = new Piece('tiger');            // build once, in setup()
 *   ctx.group.add(tiger.group);
 *   tiger.group.position.set(x, boardY, z);      // stand it on the board
 *   tiger.group.scale.setScalar(s);              // pieces are ~1 unit tall (see UNITS)
 *   tiger.group.rotation.y = a;                  // face the camera: the piece's "show" side is +Z
 *   // every sub-frame, in update(): a pure function of time
 *   tiger.update({ claws: seg(t, tClaws, tClaws + 0.2), glow: talking, time: t });
 *   // HUD / camera targets (world space; call after posing):
 *   const p = tiger.anchor('weapon');            // 'top' | 'head' | 'brain' | 'weapon' | 'tag' | 'base' | 'center'
 *   // an engraved brass tag on the base front (call in setup() or prepare(), never update()):
 *   tiger.setTag('CLAWS');                       // words come from your copy.ts
 *
 *   Lights: pieces use physically based materials (MeshPhysicalMaterial) and
 *   take whatever lights your section has (plus the renderer's environment
 *   map, kept low). If you have none, add `new PieceLights()` (a candle-warm
 *   key upper-left, a Cherenkov rim behind right, a dim fill): `ctx.group.add(new PieceLights().group)`.
 *   Pieces bring their own soft contact shadow (renderer shadows are off).
 *
 * UNITS. The piece's origin is the bottom centre of its base (put it on the
 * board surface). +Y is up; the side to show the camera is +Z (animals are
 * sculpted in profile along X with the head at +X, so from +Z you see them
 * side-on with the face turned a little toward you). Heights, base included:
 *
 *   kind       look                                          height  base Ø
 *   ape        small skinny ivory primate → modern human      0.60    0.44   (evolve; the human: pieces-human.ts)
 *   tiger      gilded bronze, niello stripes, prowling        0.48    0.70
 *   redwood    fluted red-brown trunk, evergreen crown masses 1.22    0.56   (grow → ×3 tall)
 *   scorpion   black obsidian, venom-green enamel             0.48    0.70
 *   whale      sperm whale, blue-black scrimshaw on a wave    0.60    0.62
 *   bacteria   teal glass bacilli colony on a dish            0.36    0.56   (spread → creeps out to r ≈ 1.6)
 *   smallpox   ochre "lantern" virion on a turned collar      0.54    0.50
 *   beaver     walnut beaver with a stick                     0.42    0.56
 *   saturn     Saturn V in white enamel on a gold-banded base 1.26    0.40   (rise → lifts up to +3.2)
 *   ai         a small block of datacenter made of light      0.62    0.50
 *
 * PARAMS (PieceParams; every one optional, default 0 / 'none'; set every
 * frame, nothing is remembered between calls):
 *
 *   all        glow 0..1       rim light in the god's colour ("this one's talking"),
 *                              the enamel band brightens too
 *              time  seconds   idle motion (flame flicker, venom shimmer, tail sway,
 *                              AI seams); pass the sub-frame time
 *              light ≥ 0       emission level, default 1: scales everything the piece emits
 *                              (inner glow, lanterns, the lit brain, the AI piece's light, the
 *                              Saturn V's flame); 0 = dark, >1 = brighter (added 2026-10)
 *   ape        evolve 0..1     0 hunched ape (long arms, small cranium, muzzle), straightening
 *                              as it rises; from 0.72 to 0.97 it turns into the MODERN HUMAN
 *                              (a seam of light climbs from the feet), and from 0.97 on it is
 *                              the modern human: shirt, trousers, shoes, short hair
 *                              (pieces-human.ts: HUMAN_SWAP, HUMAN_LOOK, the sculpt)
 *              holding         'none' | 'torch' | 'spear' | 'tools' (right hand; the human
 *                              holds a book for 'tools')
 *              look            radians: the modern human turns its head (+ = its left)
 *              brain 0..1      the brain lights inside the head as engraved wiring
 *              sag 0..1        slumps: shoulders droop, head drops, knees give (the laugh)
 *   tiger      claws 0..1      claws spring out of the front paws, the near paw lifts, head rears
 *   redwood    grow 0..1       grows to 3× its height (1 + 2·grow), a little wider
 *   scorpion   strike 0..1     the tail arches and the stinger snaps forward, pincers
 *                              open; a venom drop swells and glints on the tip
 *   whale      brainGlow 0..1  the brain lit inside the head, glowing through the skin
 *   bacteria   spread 0..1     the colony creeps off the dish across the board like frost
 *   smallpox   pulse 0..1      the lantern-virion's inner light swells (drive it with a
 *                              decaying pulse for a laugh, or a sine)
 *   saturn     rise 0..1       lifts off: flame and glow under the engines, rises 3.2 units
 *   ai         grow 0..1       grows from a seed of light: the lattice branches upward,
 *                              the rack's shelves and posts build around it
 *
 * Anchors (anchor(name) → world-space THREE.Vector3): 'top' a little above
 * the highest point (tags, callouts), 'head', 'brain', 'weapon' (claws,
 * canopy tip, stinger, flukes, colony front, virion, engines, lattice core),
 * 'tag' (the brass tag on the base front), 'base' (base top centre),
 * 'center'. They follow the pose (the ape's head moves as it stands up).
 *
 * Colours: HERALDRY[kind].color is the god's colour (hex) and .name its
 * label, so masks (A), seals (C) and HUD tints match the pieces.
 *
 * Performance: geometry is sculpted once per kind per page (SDF → surface
 * nets, ~0.1–0.6 s each) and shared by every Piece of that kind. A Piece
 * costs one draw call per part (3–14 parts).
 *
 * Implementation: sculpts are SDFs in pieces-sculpt.ts (meshed at setup with
 * baked AO and skin weights); materials are MeshPhysicalMaterial with a
 * carved-detail shader patch (pattern bump, inlay, crevice patina, brain
 * glow, glow rim).
 */

export type PieceKind = 'ape' | 'tiger' | 'redwood' | 'scorpion' | 'whale' | 'bacteria' | 'smallpox' | 'beaver' | 'saturn' | 'ai';
export const PIECE_KINDS: PieceKind[] = ['ape', 'tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox', 'beaver', 'saturn', 'ai'];
export type Holding = 'none' | 'torch' | 'spear' | 'tools';
export type AnchorName = 'top' | 'head' | 'brain' | 'weapon' | 'tag' | 'base' | 'center';

export interface PieceParams {
  glow?: number;
  time?: number;
  evolve?: number;
  holding?: Holding;
  brain?: number;
  sag?: number;
  claws?: number;
  grow?: number;
  strike?: number;
  brainGlow?: number;
  spread?: number;
  pulse?: number;
  rise?: number;
  /** the modern human's head turn (radians, + = toward its left) */
  look?: number;
  /** the ape → modern human swap, 0..1 (the seam of light's height). Default: from evolve (HUMAN_SWAP in pieces-human.ts); pass it to time the swap yourself */
  human?: number;
  /** emission level (default 1): scales everything the piece emits (inner glow, lanterns, the lit brain, the AI's light) */
  light?: number;
}

export interface PieceOpts {
  /** the turned base (default true) */
  base?: boolean;
  /** the soft contact shadow under the base (default true) */
  shadow?: boolean;
}

/** each god's heraldic colour (matches the gods' table GOD_HEX; masks, seals, HUD tints) */
export const HERALDRY: Record<PieceKind, { name: string; color: number }> = {
  ape: { name: 'ape', color: 0xd9a845 },
  tiger: { name: 'tiger', color: 0xff9a2e },
  redwood: { name: 'redwood', color: 0xa8c25a },
  scorpion: { name: 'scorpion', color: 0x7cf04a },
  whale: { name: 'whale', color: 0x4f6bff },
  bacteria: { name: 'bacteria', color: 0x2fe0c8 },
  smallpox: { name: 'smallpox', color: 0xe2b83c },
  beaver: { name: 'beaver', color: 0xa5703f },
  saturn: { name: 'saturn', color: 0xd9a845 },
  ai: { name: 'ai', color: 0x3d7bff },
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ====================================================================== materials

/** carved-detail patterns (shader) */
export const PAT = { none: 0, ivory: 1, tiger: 2, bark: 3, leaf: 4, scrimshaw: 5, pocks: 6, stone: 7, saturn: 8, fur: 9, lapis: 10, chitin: 11 } as const;
type PatName = keyof typeof PAT;

interface MatSpec {
  color: number;
  roughness: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: number;
  /** colour gathered in crevices (from the baked AO) */
  cavity?: number;
  cavityAmt?: number;
  /** crevices lose metal and polish (bronze patina) */
  patina?: number;
  pat?: PatName;
  patScale?: number;
  /** bump depth of the pattern, in piece units */
  patDepth?: number;
  /** inlay colour (niello, scrimshaw lines, rocket paint) */
  ink?: number;
  inkAmt?: number;
  /** metalness of the inlay (gold flecks = 1) */
  inkMetal?: number;
  /** HDR emission colour driven by uEmit (lanterns, flames) */
  emit?: number;
  envMapIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

const FRAG_PARS = /* glsl */ `
${NOISE}
varying float vAO;
varying float vRegion;
varying vec3 vObj;
uniform float uBrainScale, uRegionAmt;
uniform vec3 uFurCol;
float gBare;    // bare-skin region (ape face, hands, feet): no fur there
uniform float uGlow, uBrainAmt, uTime, uCavityAmt, uPatina, uPatScale, uPatDepth, uInkAmt, uEmitAmt, uBand, uPatAmt, uInkMetal;
uniform vec3 uGlowCol, uBrainCol, uCavity, uInk, uEmitCol;
uniform vec4 uBrain;
uniform float uBrainSoft;
vec2 gPat;      // x: height (1 = surface, 0 = groove), y: inlay amount
float gCav;     // crevice amount from AO
float gFade;    // pattern fade (anti-alias)
float gVein;    // pale veins (lapis)
float lineAA(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; return 1.0 - smoothstep(w - aa, w + aa, x); }
vec2 piecePattern(vec3 p){
  vec2 r = vec2(1.0, 0.0);
#if PAT == 1
  // ivory: faint long grain (Schreger-like) and the odd growth line
  float g = fbm3(p * vec3(18.0, 3.0, 18.0) * uPatScale);
  float f = g * 22.0;
  r.x = 1.0 - 0.5 * lineAA(f, 0.05);
  gFade = 1.0 - smoothstep(0.25, 0.6, fwidth(f));
#elif PAT == 2
  // tiger: many narrow niello stripes (varying width, forked, broken on the belly), carved fur
  vec3 q = p * uPatScale;
  float s = q.x * 30.0 + 2.6 * fbm3(q * vec3(3.0, 13.0, 13.0)) + 0.8 * sin(q.z * 40.0 + q.y * 25.0);
  float id = floor(s);
  float w = mix(0.05, 0.2, hash12(vec2(id, 3.1))) * smoothstep(0.11, 0.17, q.y + 0.03 * vnoise(q * 60.0));
  float stripe = lineAA(s, w);
  // a forked partner stripe on some
  float s2 = s + 0.35 + 0.3 * vnoise(q * 30.0);
  stripe = max(stripe, lineAA(s2, w * 0.45) * step(0.55, hash12(vec2(id, 7.7))));
  float fur = fbm3(q * vec3(90.0, 260.0, 90.0));
  r.x = 1.0 - 0.6 * stripe - 0.3 * smoothstep(0.45, 0.8, fur);
  r.y = stripe;
  gFade = 1.0 - smoothstep(0.3, 0.7, fwidth(s));
#elif PAT == 3
  // bark: deep vertical furrows, braided
  float a = atan(p.z, p.x);
  float f = a * 14.0 / 6.2832 * 6.0 + 1.6 * fbm3(p * vec3(18.0, 3.0, 18.0) * uPatScale);
  float fur = abs(fract(f) - 0.5) * 2.0;
  r.x = smoothstep(0.0, 0.7, fur);
  gFade = 1.0 - smoothstep(0.12, 0.35, fwidth(f));
#elif PAT == 4
  // canopy: fine drooping needle strokes carved into the clumps
  vec3 q = p * uPatScale;
  float f = fbm3(q * vec3(55.0, 12.0, 55.0)) * 16.0 + q.y * 30.0;
  float l = lineAA(f, 0.16);
  r.x = 1.0 - 0.7 * l;
  gFade = 1.0 - smoothstep(0.3, 0.75, fwidth(f));
#elif PAT == 5
  // scrimshaw: fine bone engraved lines on dark stone
  vec3 q = p * uPatScale + 0.05 * vec3(fbm3(p * 9.0), fbm3(p * 9.0 + 7.1), fbm3(p * 9.0 + 3.3));
  float f = (q.y * 0.95 + q.x * 0.2) * 150.0;
  float l = lineAA(f, 0.05);
  r.x = 1.0 - 0.3 * l;
  r.y = l;
  gFade = 1.0 - smoothstep(0.25, 0.6, fwidth(f));
#elif PAT == 6
  // pocks: cratered pustules
  vec3 q = p * 26.0 * uPatScale;
  vec3 ip = floor(q); vec3 fp = fract(q);
  float md = 1.0;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){
    vec3 o = vec3(float(i), float(j), float(k));
    vec3 c = o + vec3(hash13(ip + o), hash13(ip + o + 3.1), hash13(ip + o + 7.7));
    md = min(md, length(c - fp));
  }
  float pit = smoothstep(0.38, 0.1, md);
  r.x = 1.0 - pit * 0.9;
  r.y = pit;
  gFade = 1.0 - smoothstep(0.08, 0.3, fwidth(q.x));
#elif PAT == 7
  // stone: polished black marble with faint veins
  float v = fbm3(p * 7.0 * uPatScale);
  float vein = lineAA(v * 9.0, 0.03);
  r.y = vein * 0.5;
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(v * 9.0));
#elif PAT == 8
  // Saturn V paint: black/white roll pattern and bands (by height in piece units)
  float a = atan(p.z, p.x);
  float quad = step(0.0, sin(a * 2.0));
  float y = p.y;
  float ink = 0.0;
  ink = max(ink, quad * step(0.06, y) * step(y, 0.22));
  ink = max(ink, step(0.355, y) * step(y, 0.385));
  ink = max(ink, step(0.40, y) * step(y, 0.425));
  ink = max(ink, quad * step(0.725, y) * step(y, 0.80));
  ink = max(ink, step(0.88, y) * step(y, 0.895));
  r.y = ink;
  r.x = 1.0 - 0.3 * lineAA(y * 140.0, 0.04) * step(0.04, y);
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(y * 140.0));
#elif PAT == 9
  // fur: carved strands falling down the form
  vec3 q = p * uPatScale;
  float f = fbm3(q * vec3(30.0, 5.0, 30.0)) * 10.0 + (q.x * 0.8 + q.z * 0.6) * 90.0;
  float l = lineAA(f, 0.18);
  r.x = 1.0 - 0.75 * l;
  gFade = 1.0 - smoothstep(0.3, 0.75, fwidth(f));
#elif PAT == 10
  // lapis: ultramarine stone with pyrite flecks and pale calcite veins
  vec3 q = p * 260.0 * uPatScale;
  vec3 ip = floor(q);
  vec3 c = vec3(hash13(ip), hash13(ip + 3.1), hash13(ip + 7.7));
  float fleck = step(0.86, hash13(ip + 11.0)) * smoothstep(0.3, 0.12, length(fract(q) - c * 0.6 - 0.2));
  float vein = lineAA(fbm3(p * 9.0) * 7.0, 0.012) * 0.35;
  r.y = fleck;
  r.x = 1.0 - 0.2 * vein;
  gVein = vein;
  gFade = 1.0 - smoothstep(0.2, 0.6, fwidth(q.x));
#elif PAT == 11
  // chitin: fine granulation
  float g = vnoise(p * 420.0 * uPatScale);
  r.x = 1.0 - 0.45 * smoothstep(0.5, 0.85, g);
  gFade = 1.0 - smoothstep(0.2, 0.5, fwidth(p.x * 420.0));
#endif
  float amt = uPatAmt * (1.0 - gBare);
  r.x = mix(1.0, r.x, amt);
  r.y *= amt;
  return r;
}
vec3 pieceBump(vec3 surfPos, vec3 n, float h, float faceDir){
  vec3 sx = dFdx(surfPos); vec3 sy = dFdy(surfPos);
  vec3 r1 = cross(sy, n); vec3 r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDir;
  vec2 dh = vec2(dFdx(h), dFdy(h));
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * n - grad);
}
`;

let hallTex: THREE.DataTexture | null = null;
/**
 * The pieces' own reflection environment: the candlelit hall (a dark warm
 * room, a ring of candle flames at the horizon, the table's glow below, the
 * cold moon oculus overhead). Bronze, gold, obsidian and clearcoats reflect
 * this instead of the renderer's neutral studio room.
 */
export function hallEnvironment() {
  if (hallTex) return hallTex;
  const W = 512;
  const H = 256;
  const data = new Float32Array(W * H * 4);
  const candles: [number, number, number][] = [];
  for (let i = 0; i < 18; i++) candles.push([(i / 18) * Math.PI * 2 + h1(i) * 0.2, 0.06 + 0.1 * h1(i * 3.1), 0.6 + 0.6 * h1(i * 7.7)]);
  for (let y = 0; y < H; y++) {
    const el = (0.5 - (y + 0.5) / H) * Math.PI; // +pi/2 up
    for (let x = 0; x < W; x++) {
      const az = ((x + 0.5) / W) * Math.PI * 2;
      let r = 0.006;
      let g = 0.005;
      let b = 0.006;
      // the table's warm glow below the horizon
      if (el < 0) {
        const k = Math.exp(-((el + 0.35) ** 2) / 0.06);
        r += 0.05 * k;
        g += 0.03 * k;
        b += 0.012 * k;
      }
      // the moon oculus
      const up = Math.max(0, Math.sin(el));
      const m = Math.pow(up, 40);
      r += 0.3 * m;
      g += 0.42 * m;
      b += 0.8 * m;
      // candle flames
      for (const [ca, ce, ci] of candles) {
        let da = Math.abs(az - ca);
        da = Math.min(da, Math.PI * 2 - da);
        const d2 = (da * Math.cos(el)) ** 2 + ((el - ce) * 0.7) ** 2;
        const f = Math.exp(-d2 / 0.00035) * 40 * ci + Math.exp(-d2 / 0.006) * 0.4 * ci;
        r += f * 1.0;
        g += f * 0.6;
        b += f * 0.25;
      }
      const o = (y * W + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 1;
    }
  }
  hallTex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  hallTex.mapping = THREE.EquirectangularReflectionMapping;
  hallTex.colorSpace = THREE.LinearSRGBColorSpace;
  hallTex.magFilter = THREE.LinearFilter;
  hallTex.minFilter = THREE.LinearFilter;
  hallTex.flipY = true;
  hallTex.needsUpdate = true;
  return hallTex;
}

function pieceMaterial(s: MatSpec) {
  const m = new THREE.MeshPhysicalMaterial({
    color: s.color,
    roughness: s.roughness,
    metalness: s.metalness ?? 0,
    clearcoat: s.clearcoat ?? 0,
    clearcoatRoughness: s.clearcoatRoughness ?? 0.15,
    sheen: s.sheen ?? 0,
    sheenColor: new THREE.Color(s.sheenColor ?? 0xffffff),
    envMap: hallEnvironment(),
    envMapIntensity: s.envMapIntensity ?? 1,
    transparent: s.transparent ?? false,
    opacity: s.opacity ?? 1,
  });
  const u = {
    uGlow: { value: 0 },
    uGlowCol: { value: new THREE.Color(1, 1, 1) },
    uBrain: { value: new THREE.Vector4(0, 0, 0, 0.03) },
    uBrainAmt: { value: 0 },
    uBrainSoft: { value: 0.07 },
    uBrainScale: { value: 0.02 },
    uBrainCol: { value: new THREE.Color(0.35, 0.6, 1.6) },
    uTime: { value: 0 },
    uCavity: { value: new THREE.Color(s.cavity ?? 0x2a2218) },
    uCavityAmt: { value: s.cavityAmt ?? 0.6 },
    uPatina: { value: s.patina ?? 0 },
    uPatScale: { value: s.patScale ?? 1 },
    uPatDepth: { value: s.patDepth ?? 0.0015 },
    uInk: { value: new THREE.Color(s.ink ?? 0x050505) },
    uInkAmt: { value: s.inkAmt ?? 0 },
    uEmitCol: { value: new THREE.Color(s.emit ?? 0x000000) },
    uEmitAmt: { value: 0 },
    uBand: { value: 0 },
    uPatAmt: { value: 1 },
    uRegionAmt: { value: 0 },
    uFurCol: { value: new THREE.Color(0x8a6a44) },
    uInkMetal: { value: s.inkMetal ?? 0 },
  };
  const pat = PAT[s.pat ?? 'none'];
  m.defines = { ...(m.defines ?? {}), PAT: pat };
  m.customProgramCacheKey = () => `piece-${pat}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nattribute float region;\nvarying float vAO;\nvarying float vRegion;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;\nvRegion = region;\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        gFade = 1.0;
        gVein = 0.0;
        gBare = clamp(vRegion, 0.0, 1.0) * uRegionAmt;
        gPat = piecePattern(vObj);
        // fur: a warmer, darker stain in the furred regions (fades with the pattern)
        diffuseColor.rgb = mix(diffuseColor.rgb, uFurCol, 0.82 * uRegionAmt * (1.0 - gBare) * uPatAmt);
        gPat = mix(vec2(1.0, gPat.y * 0.6), gPat, gFade);
        gCav = 1.0 - smoothstep(0.3, 0.95, vAO);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCavity, gCav * uCavityAmt);
        diffuseColor.rgb = mix(diffuseColor.rgb, uInk, clamp(gPat.y * uInkAmt, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.6, 0.7), gVein * gFade);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.7), gCav * uPatina);
        roughnessFactor = mix(roughnessFactor, mix(max(roughnessFactor, 0.45), 0.25, uInkMetal), clamp(gPat.y * uInkAmt, 0.0, 1.0));`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - 0.85 * gCav * uPatina;
        metalnessFactor = mix(metalnessFactor, uInkMetal, clamp(gPat.y * uInkAmt, 0.0, 1.0));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          float objToView = length(dFdx(-vViewPosition)) / max(length(dFdx(vObj)), 1e-6);
          float hh = (gPat.x - 1.0) * uPatDepth * objToView * gFade;
          normal = pieceBump(-vViewPosition, normal, hh, faceDirection);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 Vv = normalize(vViewPosition);
          float fres = pow(1.0 - clamp(dot(normal, Vv), 0.0, 1.0), 2.5);
          totalEmissiveRadiance += uGlowCol * uGlow * (fres * 1.5 + 0.02);
          totalEmissiveRadiance += uGlowCol * uBand * (0.6 + fres);
          // the brain: light scattering out through the skin, wiring visible in the skull
          if(uBrainAmt > 0.001){
            // a gaussian spot of light where the brain sits under the skin, engraved wiring inside it
            vec3 bq = vObj - uBrain.xyz;
            float bd = length(bq);
            float spot = exp(-bd * bd / (uBrain.w * uBrain.w));
            vec3 q = bq / uBrainScale;
            float wire = lineAA(fbm3(q * 2.2 + 3.0) * 7.0, 0.075) + 0.6 * lineAA(fbm3(q * 4.5 + 9.0) * 6.0, 0.06);
            totalEmissiveRadiance += uBrainCol * uBrainAmt * spot * (uBrainSoft + 1.8 * wire);
          }
          totalEmissiveRadiance += uEmitCol * uEmitAmt * (0.35 + 0.65 * (1.0 - gPat.x + gPat.y));
        }`,
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(0.15, 1.0, vAO);
        reflectedLight.indirectSpecular *= mix(0.25, 1.0, vAO);
        reflectedLight.directDiffuse *= mix(0.45, 1.0, vAO);
        reflectedLight.directSpecular *= mix(0.35, 1.0, vAO);`,
      );
  };
  return Object.assign(m, { u });
}
type PieceMat = ReturnType<typeof pieceMaterial>;

/** every geometry used with pieceMaterial needs an `ao` attribute */
function withAO<T extends THREE.BufferGeometry>(g: T, ao = 1): T {
  if (!g.getAttribute('ao')) g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(ao), 1));
  return g;
}

/** the shared materials of the set */
const MAT = {
  ivory: (): MatSpec => ({ color: 0xe6d6b4, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 0.35, sheenColor: 0xfff0d0, cavity: 0x5a4024, cavityAmt: 0.8, pat: 'ivory', patDepth: 0.0005, envMapIntensity: 1 }),
  bronze: (): MatSpec => ({ color: 0xb87a35, roughness: 0.32, metalness: 1, cavity: 0x1c2618, cavityAmt: 0.9, patina: 1, pat: 'tiger', patDepth: 0.0011, ink: 0x080605, inkAmt: 0.92, envMapIntensity: 1 }),
  obsidian: (): MatSpec => ({ color: 0x08090b, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, cavity: 0x000000, cavityAmt: 0.5, pat: 'chitin', patDepth: 0.00025, envMapIntensity: 1 }),
  baseStone: (): MatSpec => ({ color: 0x070708, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, cavity: 0x000000, cavityAmt: 0.4, pat: 'stone', ink: 0x4a4a52, inkAmt: 0.25, envMapIntensity: 1 }),
  gold: (): MatSpec => ({ color: 0xd9a84e, roughness: 0.24, metalness: 1, envMapIntensity: 1 }),
};

// ====================================================================== shared parts

const CELL = 0.0042; // sculpt grid (piece units); the ape uses a finer one

/** the turned base: profile (r, y) for a base of radius R and height Hb */
function baseProfile(R: number, Hb: number) {
  const p: [number, number][] = [
    [0, 0],
    [R, 0],
    [R, 0.14],
    [R * 0.985, 0.2],
    [R * 0.955, 0.24],
    [R * 0.93, 0.32],
    [R * 0.935, 0.4],
    [R * 0.95, 0.46],
    [R * 0.935, 0.52],
    [R * 0.9, 0.56],
    [R * 0.875, 0.66],
    [R * 0.88, 0.78],
    [R * 0.89, 0.86],
    [R * 0.875, 0.93],
    [R * 0.84, 0.985],
    [R * 0.8, 1],
    [0, 1],
  ];
  return p.map(([r, y]) => new THREE.Vector2(r, y * Hb));
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

let shadowTex: THREE.Texture | null = null;
function contactShadowTexture() {
  if (shadowTex) return shadowTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.92)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.38)');
  g.addColorStop(0.8, 'rgba(0,0,0,0.1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(cv);
  return shadowTex;
}

/** a heraldic shield outline (heater shape), width 1, height 1.2, origin at centre */
function shieldShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.6);
  s.lineTo(0.5, 0.6);
  s.lineTo(0.5, 0.05);
  s.quadraticCurveTo(0.48, -0.42, 0, -0.6);
  s.quadraticCurveTo(-0.48, -0.42, -0.5, 0.05);
  s.closePath();
  return s;
}

class Base {
  readonly group = new THREE.Group();
  readonly stone: PieceMat;
  readonly enamel: PieceMat;
  readonly gold: PieceMat;
  readonly tagPlate: THREE.Mesh;
  tagText: Text3D | null = null;
  constructor(readonly R: number, readonly Hb: number, color: number, opts: { shadow: boolean; goldBase?: boolean }) {
    this.stone = pieceMaterial(MAT.baseStone());
    this.enamel = pieceMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, cavity: 0x000000, cavityAmt: 0, envMapIntensity: 1 });
    this.gold = pieceMaterial(MAT.gold());
    const body = new THREE.Mesh(withAO(cached(`base-${R}-${Hb}`, () => new THREE.LatheGeometry(baseProfile(R, Hb), 96))), this.stone);
    this.group.add(body);
    // enamel band in the cove, gold fillets either side
    const band = new THREE.Mesh(withAO(cached(`band-${R}-${Hb}`, () => new THREE.CylinderGeometry(R * 0.9, R * 0.9, Hb * 0.075, 96, 1, true))), this.enamel);
    band.position.y = Hb * 0.6;
    const f1 = new THREE.Mesh(withAO(cached(`fillet-${R}`, () => new THREE.TorusGeometry(R * 0.945, Hb * 0.022, 8, 96))), this.gold);
    f1.rotation.x = Math.PI / 2;
    f1.position.y = Hb * 0.46;
    const f2 = new THREE.Mesh(withAO(cached(`fillet2-${R}`, () => new THREE.TorusGeometry(R * 0.885, Hb * 0.018, 8, 96))), this.gold);
    f2.rotation.x = Math.PI / 2;
    f2.position.y = Hb * 0.86;
    this.group.add(band, f1, f2);
    // the heraldic shield on the front of the foot
    const sh = new THREE.Mesh(
      withAO(cached('shield', () => new THREE.ExtrudeGeometry(shieldShape(), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 3, curveSegments: 18 }))),
      this.enamel,
    );
    const ss = Hb * 0.36;
    sh.scale.set(ss, ss, ss * 0.5);
    sh.position.set(0, Hb * 0.27, R * 0.975);
    sh.rotation.x = -0.05;
    const rim = new THREE.Mesh(withAO(cached('shield-rim', () => new THREE.ExtrudeGeometry(shieldShape(), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.09, bevelSegments: 2, curveSegments: 18 }))), this.gold);
    rim.scale.set(ss, ss, ss * 0.5);
    rim.position.set(0, Hb * 0.27, R * 0.965);
    rim.rotation.x = -0.05;
    this.group.add(rim, sh);
    // the brass tag plate (text set by setTag)
    this.tagPlate = new THREE.Mesh(withAO(cached(`tag-${R}`, () => new THREE.BoxGeometry(R * 0.62, Hb * 0.2, 0.004))), this.gold);
    this.tagPlate.position.set(0, Hb * 0.72, R * 0.885 + 0.004);
    this.tagPlate.rotation.x = -0.12;
    this.tagPlate.visible = false;
    this.group.add(this.tagPlate);
    if (opts.shadow) {
      const s = new THREE.Mesh(
        cached('shadow-plane', () => new THREE.PlaneGeometry(1, 1)),
        // the map is black with a soft alpha falloff
        new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      );
      s.rotation.x = -Math.PI / 2;
      s.position.y = 0.0015;
      s.scale.setScalar(R * 3.0);
      s.renderOrder = -1;
      this.group.add(s);
    }
  }
  setTag(str: string | null) {
    if (!str) {
      this.tagPlate.visible = false;
      if (this.tagText) this.tagText.visible = false;
      return;
    }
    this.tagPlate.visible = true;
    if (!this.tagText) {
      this.tagText = text3d(str, { font: 'monoMed', size: this.Hb * 0.11, color: 0x1a1208, letterSpacing: 0.12, anchorX: 'center', anchorY: 'middle' });
      this.tagText.position.set(0, 0, 0.0024);
      this.tagPlate.add(this.tagText);
    } else setText(this.tagText, str);
    this.tagText.visible = true;
  }
}

// ====================================================================== bones helper

interface Rig {
  bones: THREE.Bone[];
  rest: THREE.Vector3[];
}
/** make bones from joint positions (figure space) and parent indices */
function makeRig(joints: V3[], parents: number[]): Rig {
  const bones = joints.map(() => new THREE.Bone());
  joints.forEach((j, i) => {
    const p = parents[i];
    if (p < 0) bones[i].position.set(j[0], j[1], j[2]);
    else bones[i].position.set(j[0] - joints[p][0], j[1] - joints[p][1], j[2] - joints[p][2]);
    if (p >= 0) bones[p].add(bones[i]);
  });
  return { bones, rest: bones.map((b) => b.position.clone()) };
}
function skinned(geo: THREE.BufferGeometry, mat: THREE.Material, rig: Rig) {
  const m = new THREE.SkinnedMesh(geo, mat);
  m.add(rig.bones[0]);
  m.updateMatrixWorld(true);
  m.bind(new THREE.Skeleton(rig.bones));
  m.frustumCulled = false;
  return m;
}
const resetRig = (r: Rig) =>
  r.bones.forEach((b, i) => {
    b.position.copy(r.rest[i]);
    b.rotation.set(0, 0, 0);
    b.scale.set(1, 1, 1);
  });
const marker = (parent: THREE.Object3D, x: number, y: number, z: number) => {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
};
/** place a marker given in figure space under a bone (bones are at rest, unrotated) */
function boneMarker(b: THREE.Bone, fig: V3) {
  b.updateMatrixWorld(true);
  const w = new THREE.Vector3(...fig);
  // bones are only translated at rest, so subtract the bone's rest world position in figure space
  const o = new THREE.Object3D();
  let p: THREE.Object3D | null = b;
  const acc = new THREE.Vector3();
  while (p && p instanceof THREE.Bone) {
    acc.add(p.position);
    p = p.parent;
  }
  o.position.copy(w.sub(acc));
  b.add(o);
  return o;
}

// ====================================================================== the kinds

interface Built {
  /** figure root: y = 0 is the top of the base */
  fig: THREE.Group;
  height: number;
  baseR: number;
  mats: PieceMat[];
  anchors: Partial<Record<AnchorName, THREE.Object3D>>;
  apply(p: PieceParams): void;
  goldBase?: boolean;
}

// ---------------------------------------------------------------------- ape → human
const APE_J: V3[] = [
  [0, 0.235, 0], // 0 hips
  [0, 0.27, 0], // 1 spine
  [0, 0.33, 0], // 2 chest
  [0, 0.383, 0.002], // 3 neck
  [0, 0.403, 0.004], // 4 head
  [0, 0.4, 0.02], // 5 jaw (muzzle, brow)
  [0, 0.418, 0], // 6 cranium
  [0.057, 0.362, 0], // 7 upper arm L
  [0.067, 0.288, 0.002], // 8 forearm L
  [0.072, 0.218, 0.005], // 9 hand L
  [-0.057, 0.362, 0], // 10 upper arm R
  [-0.067, 0.288, 0.002], // 11 forearm R
  [-0.072, 0.218, 0.005], // 12 hand R
  [0.027, 0.232, 0], // 13 thigh L
  [0.029, 0.126, 0.004], // 14 shin L
  [0.03, 0.026, -0.002], // 15 foot L
  [-0.027, 0.232, 0], // 16 thigh R
  [-0.029, 0.126, 0.004], // 17 shin R
  [-0.03, 0.026, -0.002], // 18 foot R
];
const APE_P = [-1, 0, 1, 2, 3, 4, 4, 2, 7, 8, 2, 10, 11, 0, 13, 14, 0, 16, 17];

/** how much thicker than a skeleton-thin figure the ape's body and limbs are (a stocky chimp) */
const APE_BULK = 1.32;
function apeSculpt() {
  const S = new Sculpt().bounds([-0.11, -0.006, -0.06], [0.11, 0.46, 0.072]);
  // pelvis and a pot belly
  S.add(ellipsoid([0, 0.243, 0], [0.034 * APE_BULK, 0.025 * APE_BULK, 0.024 * APE_BULK]), 0, 0.01);
  S.add(sphere([0.015, 0.236, -0.012], 0.0145 * APE_BULK), 0, 0.01);
  S.add(sphere([-0.015, 0.236, -0.012], 0.0145 * APE_BULK), 0, 0.01);
  S.add(ellipsoid([0, 0.274, 0.008], [0.032 * APE_BULK, 0.034 * APE_BULK, 0.026 * APE_BULK]), 1, 0.012);
  // a barrel chest, broad shoulders, a muscled hump of trapezius behind the neck
  S.add(ellipsoid([0, 0.33, 0], [0.045 * APE_BULK, 0.042 * APE_BULK, 0.03 * APE_BULK]), 2, 0.012);
  S.add(ellipsoid([0.016, 0.344, 0.016], [0.018 * APE_BULK, 0.013 * APE_BULK, 0.01 * APE_BULK]), 2, 0.008);
  S.add(ellipsoid([-0.016, 0.344, 0.016], [0.018 * APE_BULK, 0.013 * APE_BULK, 0.01 * APE_BULK]), 2, 0.008);
  S.add(ellipsoid([0, 0.338, -0.014], [0.034 * APE_BULK, 0.034 * APE_BULK, 0.018 * APE_BULK]), 2, 0.01);
  S.add(cone([-0.054, 0.358, -0.002], [0.054, 0.358, -0.002], 0.0128 * APE_BULK, 0.0128 * APE_BULK), 2, 0.012);
  S.add(sphere([0.057, 0.357, 0], 0.0155 * APE_BULK), 7, 0.006); // deltoids
  S.add(sphere([-0.057, 0.357, 0], 0.0155 * APE_BULK), 10, 0.006);
  S.add(cone([0, 0.384, -0.009], [0.044, 0.364, -0.004], 0.0145 * APE_BULK, 0.008 * APE_BULK), 2, 0.01);
  S.add(cone([0, 0.384, -0.009], [-0.044, 0.364, -0.004], 0.0145 * APE_BULK, 0.008 * APE_BULK), 2, 0.01);
  // a short, thick neck and the head: low cranium, a heavy brow ridge, a short muzzle
  S.add(cone([0, 0.36, -0.004], [0, 0.393, 0.004], 0.0138, 0.0122), 3, 0.008);
  S.add(ellipsoid([0, 0.421, -0.007], [0.0245, 0.023, 0.027]), 6, 0.009); // cranium
  S.add(ellipsoid([0, 0.404, 0.011], [0.0205, 0.0205, 0.019]), 4, 0.008); // face
  // the brow ridge: two arcs that taper to the temples and meet over the nose, in the cranium's fur (bone 6). A straight ivory
  // bar (bone 5, bare skin) read as a sausage, or a cap's brim, in the 55 s close
  S.add(cone([-0.0172, 0.4158, 0.0228], [-0.0042, 0.4186, 0.0292], 0.0038, 0.0054), 6, 0.009);
  S.add(cone([0.0172, 0.4158, 0.0228], [0.0042, 0.4186, 0.0292], 0.0038, 0.0054), 6, 0.009);
  S.add(sphere([0, 0.4178, 0.0296], 0.005), 6, 0.009);
  S.add(ellipsoid([0, 0.3955, 0.0245], [0.0158, 0.0122, 0.0118]), 5, 0.006); // muzzle (short)
  S.add(ellipsoid([0, 0.3995, 0.0318], [0.0122, 0.0068, 0.0058]), 5, 0.004); // upper lip
  S.add(ellipsoid([0, 0.3875, 0.0262], [0.0112, 0.0058, 0.0078]), 5, 0.004); // chin
  S.add(ellipsoid([0, 0.4065, 0.0318], [0.0062, 0.0038, 0.003]), 4, 0.003); // flat broad nose
  S.add(sphere([0.0125, 0.4035, 0.0215], 0.0062), 4, 0.004); // cheekbones
  S.add(sphere([-0.0125, 0.4035, 0.0215], 0.0062), 4, 0.004);
  S.add(ellipsoid([0.022, 0.411, -0.002], [0.003, 0.0055, 0.0048]), 4, 0.003); // ears
  S.add(ellipsoid([-0.022, 0.411, -0.002], [0.003, 0.0055, 0.0048]), 4, 0.003);
  S.sub(sphere([0.0078, 0.4098, 0.0292], 0.0033), 0.002); // deep-set eyes under the brow
  S.sub(sphere([-0.0078, 0.4098, 0.0292], 0.0033), 0.002);
  S.add(sphere([0.0078, 0.4098, 0.0266], 0.0024), 4, 0.001);
  S.add(sphere([-0.0078, 0.4098, 0.0266], 0.0024), 4, 0.001);
  S.sub(ellipsoid([0, 0.3938, 0.0335], [0.0078, 0.0012, 0.004]), 0.0015); // mouth line
  for (const s of [1, -1]) {
    const b = s > 0 ? 7 : 10;
    // long, muscled arms and big hands (knuckles, a short thumb)
    S.add(cone([s * 0.057, 0.36, 0], [s * 0.067, 0.29, 0.002], 0.0125 * APE_BULK, 0.0095 * APE_BULK), b, 0.006);
    S.add(ellipsoid([s * 0.062, 0.328, 0.005], [0.0088 * APE_BULK, 0.019 * APE_BULK, 0.0088 * APE_BULK]), b, 0.005);
    S.add(sphere([s * 0.067, 0.289, -0.002], 0.0078 * APE_BULK), b + 1, 0.004);
    S.add(cone([s * 0.067, 0.288, 0.002], [s * 0.072, 0.222, 0.005], 0.0102 * APE_BULK, 0.0074 * APE_BULK), b + 1, 0.005);
    S.add(ellipsoid([s * 0.069, 0.27, 0.004], [0.0085 * APE_BULK, 0.017 * APE_BULK, 0.0078 * APE_BULK]), b + 1, 0.005);
    S.add(ellipsoid([s * 0.073, 0.206, 0.006], [0.0064 * APE_BULK, 0.0135 * APE_BULK, 0.0098 * APE_BULK]), b + 2, 0.004);
    for (let f = 0; f < 4; f++) {
      const z = 0.0128 - f * 0.0048;
      S.add(chain([[s * 0.073, 0.196, z * 0.9], [s * 0.0755, 0.186, z], [s * 0.074, 0.18, z * 1.05]], [0.0026, 0.0023, 0.002], 0.0015), b + 2, 0.002);
    }
    S.add(cone([s * 0.07, 0.205, 0.013], [s * 0.067, 0.197, 0.017], 0.0026 * APE_BULK, 0.002 * APE_BULK), b + 2, 0.002);
    // short, bowed legs; big grasping feet with an opposable big toe
    const l = s > 0 ? 13 : 16;
    S.add(cone([s * 0.027, 0.236, 0], [s * 0.032, 0.13, 0.004], 0.0165 * APE_BULK, 0.011 * APE_BULK), l, 0.008);
    S.add(ellipsoid([s * 0.029, 0.188, 0.008], [0.0118 * APE_BULK, 0.03 * APE_BULK, 0.01 * APE_BULK]), l, 0.007);
    S.add(sphere([s * 0.032, 0.126, 0.007], 0.0088 * APE_BULK), l + 1, 0.004);
    S.add(cone([s * 0.032, 0.124, 0.004], [s * 0.031, 0.03, -0.002], 0.0102 * APE_BULK, 0.0066 * APE_BULK), l + 1, 0.005);
    S.add(ellipsoid([s * 0.032, 0.092, -0.006], [0.009 * APE_BULK, 0.022 * APE_BULK, 0.009 * APE_BULK]), l + 1, 0.006);
    S.add(sphere([s * 0.031, 0.026, -0.003], 0.0066 * APE_BULK), l + 2, 0.003);
    S.add(ellipsoid([s * 0.031, 0.01, 0.011], [0.0092 * APE_BULK, 0.0066 * APE_BULK, 0.021 * APE_BULK]), l + 2, 0.005);
    for (let tq = 0; tq < 3; tq++) S.add(sphere([s * (0.0265 + tq * 0.0035), 0.005, 0.029], 0.0028 * APE_BULK), l + 2, 0.002);
    S.add(cone([s * 0.036, 0.007, 0.018], [s * 0.043, 0.006, 0.027], 0.0036 * APE_BULK, 0.003 * APE_BULK), l + 2, 0.002); // big toe, splayed
  }
  return S;
}

/** bare-skin regions of the ape (face, hands, feet): 1 there, 0 in the fur, from the skin weights */
const APE_BARE = [4, 5, 9, 12, 15, 18];
function withRegion(g: THREE.BufferGeometry, bare: number[]) {
  if (g.getAttribute('region')) return g;
  const si = g.getAttribute('skinIndex');
  const sw = g.getAttribute('skinWeight');
  const n = g.getAttribute('position').count;
  const out = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    let w = 0;
    for (let q = 0; q < 4; q++) if (bare.includes(si.getComponent(v, q))) w += sw.getComponent(v, q);
    out[v] = Math.min(1, w * 1.15);
  }
  g.setAttribute('region', new THREE.BufferAttribute(out, 1));
  return g;
}

function buildApe(): Built {
  const geo = cached('ape', () => withRegion(meshSculpt(apeSculpt(), 0.0016, APE_J.length, { aoScale: 0.0035, boneSoft: 0.005 }).geometry, APE_BARE));
  const mat = pieceMaterial({ ...MAT.ivory(), color: 0xf0e2c6, roughness: 0.55, clearcoat: 0.12, sheen: 0.15, sheenColor: 0xffe0b0, pat: 'fur', patDepth: 0.0018, patScale: 2.6, cavity: 0x2a1608 });
  mat.u.uFurCol.value.set(0x6a3c16);
  mat.u.uRegionAmt.value = 1;
  // the brain lights INSIDE the skull (sweep 7): a small, deep spot in the cranium's upper back (the skull's radius is
  // ~0.021), so the light reaches the skin soft and dimmer toward the brow and the face; it was r 0.028 at the skull's
  // centre and lit the whole head like a glowing cap
  mat.u.uBrain.value.set(0, 0.429, -0.008, 0.017);
  mat.u.uBrainScale.value = 0.016;
  mat.u.uBrainCol.value.set(0.42, 0.68, 1.9);
  // a faint core of light under the wiring, so it reads as a light inside the head; the scalp's brown stays between the
  // threads (sweep 8: at 0.55 the core filled the crown with pale blue, a cap)
  mat.u.uBrainSoft.value = 0.14;
  const rig = makeRig(APE_J, APE_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  // props in the right hand (bone 12)
  const wood = pieceMaterial({ color: 0x5b3a22, roughness: 0.6, cavity: 0x120a04, cavityAmt: 0.5, pat: 'bark', patDepth: 0.0003, patScale: 4 });
  const flint = pieceMaterial({ color: 0x3a3632, roughness: 0.3, clearcoat: 0.6, cavity: 0x0a0908, cavityAmt: 0.4, envMapIntensity: 1 });
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main(){
        float f = abs(dot(normalize(vN), normalize(vV)));
        float y = clamp(vP.y / 0.034 + 0.5, 0.0, 1.0);
        float n = fbm3(vec3(vP.x * 300.0, vP.y * 200.0 - uT * 9.0, vP.z * 300.0));
        vec3 hot = mix(vec3(5.0, 3.2, 1.4), vec3(3.2, 0.9, 0.18), y);
        float a = pow(f, 1.5) * (1.0 - y * 0.85) * (0.7 + 0.6 * n);
        gl_FragColor = vec4(hot * a, a);
      }`,
  });
  const handFig: V3 = [-0.073, 0.2, 0.008];
  const torch = new THREE.Group();
  {
    const stick = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.0026, 0.002, 0.1, 10)), wood);
    stick.position.set(0, 0.03, 0);
    const head = new THREE.Mesh(withAO(new THREE.SphereGeometry(0.0062, 12, 10)), wood);
    head.scale.set(1, 1.5, 1);
    head.position.set(0, 0.08, 0);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 16, 12), flameMat);
    fl.scale.set(1, 1.9, 1);
    fl.position.set(0, 0.099, 0);
    torch.add(stick, head, fl);
    torch.userData.flame = fl;
  }
  const spear = new THREE.Group();
  {
    const shaft = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.002, 0.002, 0.3, 8)), wood);
    shaft.position.set(0, 0.06, 0);
    const tip = new THREE.Mesh(withAO(new THREE.OctahedronGeometry(0.01, 0)), flint);
    tip.scale.set(0.55, 2.0, 0.3);
    tip.position.set(0, 0.225, 0);
    const bind = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.0028, 0.0028, 0.008, 8)), wood);
    bind.position.set(0, 0.207, 0);
    spear.add(shaft, tip, bind);
  }
  const tools = new THREE.Group();
  {
    const axe = new THREE.Mesh(withAO(new THREE.IcosahedronGeometry(0.012, 0)), flint);
    axe.scale.set(0.75, 1.5, 0.4);
    axe.position.set(0, -0.012, 0.006);
    tools.add(axe);
  }
  const handR = boneMarker(B[12], handFig);
  handR.add(torch, spear, tools);
  const anchors = {
    top: boneMarker(B[6], [0, 0.5, 0]),
    head: boneMarker(B[4], [0, 0.41, 0.01]),
    brain: boneMarker(B[6], [0, 0.425, -0.002]),
    weapon: handR,
    center: boneMarker(B[2], [0, 0.3, 0]),
  };
  const footL = new THREE.Vector3();
  const footR = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  // the soles (under the balls of the feet): the lower one is pinned to the base
  const soleL = boneMarker(B[15], [0.031, 0.0015, 0.012]);
  const soleR = boneMarker(B[18], [-0.031, 0.0015, 0.012]);
  // the knuckles: at ape, the arms reach down until these touch the base
  const knuckL = boneMarker(B[9], [0.074, 0.18, 0.006]);
  const knuckR = boneMarker(B[12], [-0.074, 0.18, 0.006]);
  const kv = new THREE.Vector3();
  return {
    fig,
    height: 0.46,
    baseR: 0.22,
    mats: [mat, wood, flint],
    anchors,
    goldBase: true,
    apply(p) {
      const e = smooth(p.evolve ?? 0);
      const t = p.time ?? 0;
      const sag = smooth(p.sag ?? 0);
      resetRig(rig);
      const a = 1 - e;
      const br = 0.012 * Math.sin(t * 1.6);
      // hunch → upright; sag slumps the shoulders and drops the head
      B[0].rotation.x = 0.28 * a + 0.06 * sag;
      B[1].rotation.x = 0.4 * a + 0.12 * sag;
      B[2].rotation.x = 0.3 * a + br + 0.14 * sag;
      B[3].rotation.x = -0.36 * a + 0.22 * sag;
      B[4].rotation.x = -0.5 * a + 0.3 * sag;
      // a big ape head on the stocky body; then the cranium grows, muzzle and brow recede
      B[4].scale.setScalar(lerp(1.16, 1.0, e));
      B[6].scale.setScalar(lerp(0.86, 1.14, e));
      B[5].scale.set(lerp(1.06, 0.82, e), lerp(1.08, 0.88, e), lerp(1.0, 0.55, e));
      // long arms reaching down (ape) → shorter, relaxed (human)
      for (const [ua, fa, s] of [
        [7, 8, 1],
        [10, 11, -1],
      ] as const) {
        B[ua].scale.set(1, lerp(1.3, 0.94, e), 1);
        B[fa].scale.set(1, lerp(1.34, 0.95, e), 1);
        B[ua].rotation.x = -0.38 * a + 0.1 * sag;
        B[ua].rotation.z = s * (lerp(0.12, 0.07, e) - 0.05 * sag);
        B[fa].rotation.x = -0.18 * a - 0.1 * e;
      }
      // bent legs (ape) → straight, longer (human)
      for (const [th, sh, ft] of [
        [13, 14, 15],
        [16, 17, 18],
      ] as const) {
        B[th].scale.set(1, lerp(0.9, 1.04, e), 1);
        B[sh].scale.set(1, lerp(0.9, 1.04, e), 1);
        B[th].rotation.x = -0.68 * a - 0.18 * sag;
        B[sh].rotation.x = 0.88 * a + 0.28 * sag;
        B[ft].rotation.x = -0.2 * a - 0.1 * sag;
      }
      // holding: the right arm raises what it holds
      const hold = p.holding ?? 'none';
      torch.visible = hold === 'torch';
      spear.visible = hold === 'spear';
      tools.visible = hold === 'tools';
      if (hold === 'torch') {
        B[10].rotation.x += -0.9;
        B[11].rotation.x += -0.7;
        B[12].rotation.x = 1.5;
        const fl = torch.userData.flame as THREE.Mesh;
        const k = 1 + 0.16 * Math.sin(t * 23) + 0.1 * Math.sin(t * 37 + 1);
        fl.scale.set(1 / Math.sqrt(k), 1.9 * k, 1 / Math.sqrt(k));
        flameMat.uniforms.uT.value = t;
      } else if (hold === 'spear') {
        B[10].rotation.x += -0.35;
        B[11].rotation.x += -0.6;
        B[12].rotation.x = 0.95;
      } else if (hold === 'tools') {
        B[10].rotation.x += -0.5;
        B[11].rotation.x += -0.9;
      }
      // keep the feet on the base. (updateWorldMatrix(true, true) refreshes the parents first: a
      // stale parent matrix here mixed with fresh ones below put the hips in the wrong place for one
      // sub-frame after a move: a faint "ghost" copy of the piece and its anchors)
      fig.updateWorldMatrix(true, true);
      inv.copy(fig.matrixWorld).invert();
      soleL.getWorldPosition(footL).applyMatrix4(inv);
      soleR.getWorldPosition(footR).applyMatrix4(inv);
      const low = Math.min(footL.y, footR.y);
      B[0].position.y += 0.004 - low;
      // knuckle-walking: at ape, each free arm swings until its knuckles rest on the base
      if (a > 0.01) {
        fig.updateWorldMatrix(true, true);
        const arms: [number, THREE.Object3D][] = [[7, knuckL]];
        if (hold === 'none') arms.push([10, knuckR]);
        for (const [ua, kn] of arms) {
          const relaxed = B[ua].rotation.x;
          const yAt = (ang: number) => {
            B[ua].rotation.x = ang;
            B[ua].updateMatrixWorld(true);
            kn.getWorldPosition(kv).applyMatrix4(inv);
            return kv.y;
          };
          // sample from back to forward; take the most forward angle that reaches the base
          let best = relaxed;
          let bestErr = 1e9;
          for (let k = 0; k <= 16; k++) {
            const ang = 0.5 - (k / 16) * 1.9;
            const err = Math.abs(yAt(ang) - 0.004);
            if (err < bestErr - 1e-4 || (err < 0.004 && ang < best)) {
              best = ang;
              bestErr = err;
            }
          }
          B[ua].rotation.x = lerp(relaxed, best, a);
          B[ua].updateMatrixWorld(true);
        }
      }
      // fur fades as it becomes human; the brain lights as wiring
      mat.u.uPatAmt.value = lerp(1, 0.08, e);
      mat.u.uBrainAmt.value = clamp01(p.brain ?? 0);
    },
  };
}

// ---------------------------------------------------------------------- tiger (bronze)
const TIG_J: V3[] = [
  [0, 0.18, 0], // 0 body
  [0.19, 0.225, 0.008], // 1 head
  [0.12, 0.18, 0.045], // 2 front leg near (+z): the raised paw
  [0.095, 0.18, -0.045], // 3 front leg far
  [-0.2, 0.19, 0], // 4 tail 1
  [-0.29, 0.18, 0.015], // 5 tail 2
  [-0.34, 0.24, 0.025], // 6 tail 3
  [0.255, 0.205, 0.012], // 7 jaw
];
const TIG_P = [-1, 0, 0, 0, 0, 4, 5, 1];
function tigerSculpt() {
  const S = new Sculpt().bounds([-0.37, -0.004, -0.1], [0.32, 0.35, 0.11]);
  // torso: chest, shoulders, ribs, belly line, loins, haunches
  S.add(ellipsoid([0.085, 0.178, 0], [0.09, 0.078, 0.058]), 0, 0.03);
  S.add(ellipsoid([0.108, 0.205, 0.038], [0.055, 0.045, 0.026]), 0, 0.02);
  S.add(ellipsoid([0.108, 0.205, -0.038], [0.055, 0.045, 0.026]), 0, 0.02);
  S.add(ellipsoid([0.0, 0.172, 0], [0.12, 0.062, 0.056]), 0, 0.04);
  S.add(ellipsoid([0.01, 0.14, 0], [0.085, 0.028, 0.042]), 0, 0.03);
  S.add(ellipsoid([-0.095, 0.176, 0], [0.07, 0.052, 0.046]), 0, 0.035);
  S.add(ellipsoid([-0.148, 0.178, 0.033], [0.064, 0.068, 0.034]), 0, 0.03);
  S.add(ellipsoid([-0.148, 0.178, -0.033], [0.064, 0.068, 0.034]), 0, 0.03);
  S.add(cone([-0.03, 0.225, 0], [0.12, 0.228, 0], 0.012, 0.014), 0, 0.03); // spine ridge
  // neck and head
  S.add(cone([0.12, 0.2, 0], [0.19, 0.226, 0.006], 0.05, 0.043), 1, 0.03);
  S.add(sphere([0.212, 0.24, 0.008], 0.044), 1, 0.02); // cranium
  S.add(ellipsoid([0.212, 0.218, 0.044], [0.03, 0.034, 0.018]), 1, 0.014); // cheek ruff (near)
  S.add(ellipsoid([0.212, 0.218, -0.028], [0.03, 0.034, 0.018]), 1, 0.014);
  S.add(ellipsoid([0.255, 0.244, 0.008], [0.036, 0.014, 0.017]), 1, 0.012); // nose bridge
  S.add(ellipsoid([0.262, 0.224, 0.008], [0.032, 0.025, 0.028]), 1, 0.012); // muzzle
  S.add(sphere([0.283, 0.214, 0.02], 0.0125), 1, 0.006); // whisker pads
  S.add(sphere([0.283, 0.214, -0.004], 0.0125), 1, 0.006);
  S.add(ellipsoid([0.293, 0.231, 0.008], [0.0085, 0.008, 0.012]), 1, 0.005); // nose pad
  S.add(ellipsoid([0.24, 0.256, 0.026], [0.014, 0.008, 0.011]), 1, 0.006); // brows
  S.add(ellipsoid([0.24, 0.256, -0.01], [0.014, 0.008, 0.011]), 1, 0.006);
  S.add(ellipsoid([0.196, 0.276, 0.04], [0.011, 0.016, 0.0065]), 1, 0.007); // ears
  S.add(ellipsoid([0.196, 0.276, -0.024], [0.011, 0.016, 0.0065]), 1, 0.007);
  S.sub(ellipsoid([0.2, 0.276, 0.045], [0.006, 0.01, 0.003]), 0.002);
  S.sub(ellipsoid([0.2, 0.276, -0.029], [0.006, 0.01, 0.003]), 0.002);
  S.sub(sphere([0.255, 0.244, 0.031], 0.0068), 0.003); // eye sockets
  S.sub(sphere([0.255, 0.244, -0.015], 0.0068), 0.003);
  S.add(sphere([0.252, 0.244, 0.0285], 0.0048), 1, 0.0015); // eyes
  S.add(sphere([0.252, 0.244, -0.0125], 0.0048), 1, 0.0015);
  S.add(ellipsoid([0.262, 0.197, 0.008], [0.026, 0.011, 0.02]), 7, 0.008); // lower jaw
  S.add(cone([0.282, 0.205, 0.016], [0.284, 0.192, 0.017], 0.0032, 0.0008), 7, 0.001); // fangs
  S.add(cone([0.282, 0.205, 0.0], [0.284, 0.192, -0.001], 0.0032, 0.0008), 7, 0.001);
  // front legs: shoulder, forearm, wrist, paw with toes
  for (const [b, z, dx] of [
    [2, 0.046, 0],
    [3, -0.046, -0.028],
  ] as const) {
    S.add(cone([0.118 + dx, 0.18, z], [0.143 + dx, 0.092, z * 1.03], 0.034, 0.023), b, 0.02);
    S.add(ellipsoid([0.14 + dx, 0.12, z * 1.04], [0.024, 0.04, 0.02]), b, 0.012);
    S.add(cone([0.143 + dx, 0.092, z * 1.03], [0.152 + dx, 0.03, z * 1.04], 0.022, 0.017), b, 0.012);
    S.add(ellipsoid([0.164 + dx, 0.015, z * 1.04], [0.028, 0.015, 0.023]), b, 0.01);
    for (let k = 0; k < 4; k++) S.add(sphere([0.185 + dx, 0.011, z * 1.04 + (k - 1.5) * 0.0105], 0.0072), b, 0.004);
  }
  // hind legs: thigh, gaskin, hock, paw
  for (const [z, dx] of [
    [0.046, 0.02],
    [-0.046, -0.01],
  ] as const) {
    S.add(ellipsoid([-0.145 + dx * 0.5, 0.152, z], [0.058, 0.064, 0.027]), 0, 0.025);
    S.add(cone([-0.16 + dx, 0.11, z], [-0.193 + dx, 0.046, z], 0.025, 0.015), 0, 0.014);
    S.add(cone([-0.193 + dx, 0.046, z], [-0.17 + dx, 0.018, z], 0.0155, 0.016), 0, 0.008);
    S.add(ellipsoid([-0.155 + dx, 0.014, z], [0.026, 0.0135, 0.021]), 0, 0.008);
    for (let k = 0; k < 4; k++) S.add(sphere([-0.135 + dx, 0.0105, z + (k - 1.5) * 0.0095], 0.0066), 0, 0.004);
  }
  // tail: down, then a proud curl up
  S.add(chain([[-0.19, 0.195, 0], [-0.24, 0.185, 0.005], [-0.29, 0.18, 0.015]], [0.017, 0.015, 0.0135], 0.006), 4, 0.012);
  S.add(chain([[-0.29, 0.18, 0.015], [-0.325, 0.2, 0.022], [-0.34, 0.24, 0.025]], [0.0135, 0.0125, 0.0115], 0.006), 5, 0.006);
  S.add(chain([[-0.34, 0.24, 0.025], [-0.335, 0.28, 0.026], [-0.315, 0.305, 0.024], [-0.296, 0.302, 0.02]], [0.0115, 0.011, 0.0105, 0.0095], 0.005), 6, 0.006);
  return S;
}
function clawSculpt() {
  const S = new Sculpt().bounds([-0.004, -0.024, -0.006], [0.02, 0.004, 0.006]);
  S.add(chain([[0, 0, 0], [0.008, -0.002, 0], [0.014, -0.008, 0], [0.016, -0.016, 0], [0.014, -0.021, 0]], [0.0042, 0.0034, 0.0024, 0.0014, 0.0005], 0.002));
  return S;
}
function buildTiger(): Built {
  const geo = cached('tiger', () => meshSculpt(tigerSculpt(), CELL * 0.62, TIG_J.length, { aoScale: 0.007, boneSoft: 0.01 }).geometry);
  const clawGeo = cached('claw', () => meshSculpt(clawSculpt(), 0.0009, 1, { aoScale: 0.002 }).geometry);
  const mat = pieceMaterial(MAT.bronze());
  const clawMat = pieceMaterial({ ...MAT.gold(), color: 0xf0d088, roughness: 0.12, envMapIntensity: 1 });
  const rig = makeRig(TIG_J, TIG_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  // four claws per front paw, retracted inside the toes
  const claws: THREE.Mesh[] = [];
  for (const [b, z, dx] of [
    [2, 0.046, 0],
    [3, -0.046, -0.028],
  ] as const) {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(clawGeo, clawMat);
      const zz = z * 1.04 + (i - 1.5) * 0.0105;
      const mk = boneMarker(B[b], [0.19 + dx, 0.012, zz]);
      mk.add(m);
      claws.push(m);
    }
  }
  const anchors = {
    top: boneMarker(B[1], [0.22, 0.32, 0.01]),
    head: boneMarker(B[1], [0.24, 0.24, 0.012]),
    brain: boneMarker(B[1], [0.215, 0.245, 0.008]),
    weapon: boneMarker(B[2], [0.2, 0.012, 0.048]),
    center: boneMarker(B[0], [0, 0.18, 0]),
  };
  return {
    fig,
    height: 0.34,
    baseR: 0.35,
    mats: [mat, clawMat],
    anchors,
    apply(p) {
      const c = clamp01(p.claws ?? 0);
      const t = p.time ?? 0;
      resetRig(rig);
      const sc = smooth(c);
      // heraldic passant: the near paw always a little raised; claws lift it into a swipe, the head rears and snarls
      B[2].rotation.z = 0.22 + 0.75 * sc;
      B[2].rotation.x = -0.1 * sc;
      B[1].rotation.z = 0.05 + 0.16 * c;
      B[1].rotation.y = -0.18 * c;
      B[7].rotation.z = -0.32 * c;
      B[0].rotation.z = 0.04 * c;
      B[0].position.y -= 0.004 * c;
      const sway = Math.sin(t * 1.5) * 0.1 + c * 0.25;
      B[4].rotation.y = sway * 0.4;
      B[5].rotation.z = 0.05 + sway * 0.25;
      B[6].rotation.z = 0.12 * Math.sin(t * 2.1);
      claws.forEach((m, i) => {
        const k = smooth((c - (i % 4) * 0.04) / 0.84);
        m.position.set(lerp(-0.012, 0.003, k), lerp(0.004, 0, k), 0);
        m.scale.setScalar(lerp(0.3, 1.7, k));
        m.visible = k > 0.01;
      });
    },
  };
}

// ---------------------------------------------------------------------- redwood
/** the redwood's trunk: thick, tapered, flared at the foot, fluted with deep vertical furrows and bark */
function trunkSDF() {
  const top = 1.0;
  const f = (x: number, y: number, z: number) => {
    const r = Math.sqrt(x * x + z * z);
    const th = Math.atan2(z, x);
    const yy = Math.max(0, Math.min(top, y));
    // taper: massive at the foot (buttress flare), thinning through the crown
    const R = 0.034 + 0.03 * (1 - smoothJS((yy - 0.05) / 0.85)) + 0.05 * Math.exp(-yy / 0.045) - 0.022 * smoothJS((yy - 0.55) / 0.45);
    // fluting: 11 deep furrows that wander a little as they climb, plus bark grain
    // (the fine bark grain is the material's bump; the SDF carries the furrows)
    const flute = Math.cos(th * 11 + 1.6 * vnoise3(x * 6, y * 3.5, z * 6) + y * 2.0);
    const Rm = R * (1 + 0.085 * flute);
    const dr = (r - Rm) * 0.75;
    const dy = Math.max(-y, y - top);
    return Math.max(dr, dy);
  };
  return Object.assign(f, { bb: [[-0.14, -0.01, -0.14], [0.14, top + 0.01, 0.14]] as [V3, V3] });
}
function smoothJS(x: number) {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}
function trunkSculpt() {
  const S = new Sculpt().bounds([-0.14, -0.004, -0.14], [0.14, 1.0, 0.14]);
  S.add(trunkSDF(), 0, 0.01);
  // root flare: a few low buttress roots spreading onto the base
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const r = 0.095 + 0.015 * h1(i * 3.3);
    S.add(cone([Math.cos(a) * r, 0.006, Math.sin(a) * r], [Math.cos(a) * 0.03, 0.09 + 0.02 * h1(i), Math.sin(a) * 0.03], 0.014, 0.022), 0, 0.03);
  }
  // short limbs reaching into the foliage masses
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const y = 0.5 + u * 0.44;
    const a = i * 2.2 + 0.5;
    const L = 0.1 * (1 - u * 0.6);
    S.add(cone([0, y - 0.03, 0], [Math.cos(a) * L, y, Math.sin(a) * L], 0.012 * (1 - u * 0.5), 0.005), 0, 0.008);
  }
  return S;
}
/** foliage noise: lumpy, ragged clump edges (|value| <= 0.007) */
const leafNoise = (x: number, y: number, z: number) => 0.0045 * (vnoise3(x * 90, y * 90, z * 90) - 0.5) * 2 + 0.0025 * (vnoise3(x * 230 + 7, y * 230, z * 230) - 0.5) * 2;
function canopySculpt() {
  const S = new Sculpt().bounds([-0.17, 0.42, -0.17], [0.17, 1.12, 0.17]).noise(leafNoise, 0.007);
  // a redwood's narrow, ragged cone: short drooping branches in whorls up the upper half of
  // the trunk, each carrying a few small, lumpy foliage clumps (many small clumps with noisy
  // edges, not stacked boxes); gaps between whorls let the trunk show through
  const whorls = 15;
  let k = 0;
  for (let i = 0; i < whorls; i++) {
    const u = i / (whorls - 1);
    const y = 0.5 + u * 0.5 + (h1(i * 4.1) - 0.5) * 0.015;
    const reach = (0.13 * Math.pow(1 - u, 0.8) + 0.025) * (0.8 + 0.4 * h1(i * 2.3));
    const arms = 3 + Math.round(2 * (1 - u) + h1(i * 7.7));
    for (let j = 0; j < arms; j++) {
      const a = (j / arms) * Math.PI * 2 + i * 1.37 + h1(i * 11 + j) * 0.7;
      const len = reach * (0.7 + 0.45 * h1(i * 13 + j * 3));
      const clumps = 2 + Math.round(2 * (1 - u) * h1(i * 5 + j));
      for (let c = 0; c < clumps; c++) {
        const f = (c + 1) / (clumps + 0.4);
        const r = len * f;
        const droop = 0.03 * f * f + 0.01 * (1 - u);
        const sz = (0.016 + 0.024 * (1 - u * 0.7)) * (0.75 + 0.5 * h1(k * 3.1));
        const cx = Math.cos(a) * r;
        const cz = Math.sin(a) * r;
        S.add(ellipsoid([cx, y - droop, cz], [sz * 1.2, sz * 0.62, sz * 1.2]), 0, 0.011);
        k++;
      }
    }
  }
  // the leader: a slim spire of small clumps
  for (let i = 0; i < 4; i++) S.add(ellipsoid([0, 1.0 + i * 0.025, 0], [0.016 - i * 0.003, 0.02, 0.016 - i * 0.003]), 0, 0.01);
  S.add(cone([0, 1.06, 0], [0, 1.11, 0], 0.008, 0.0015), 0, 0.008);
  return S;
}
/** the redwood's growth: grow = 1 stretches the trunk by 1 + RW_TRUNK and the crown by 1 + RW_CROWN */
export const RW_TRUNK = 2.4;
export const RW_CROWN = 1.4;
/** how much the trunk's girth and the crown's spread grow with it (xz scale 1 + k x grow; was 0.6 for both) */
const RW_GIRTH = 1.15;
const RW_SPREAD = 1.0;
/** the grown root flare stays on the base's top: the foot's girth grows only to 1 + RW_ROOT x grow, blending up to the
 *  bole's RW_GIRTH over the foot's height RW_FOOT (sculpt units, before the stretch). Sweep 7 (the collision probe):
 *  at grow 1 the whole trunk took 2.15x, so the flare (0.125 wide ungrown) spilled 0.04 past the base's top rim and
 *  through its upper gold fillet (pre 56.9-68.7, v1 shot A) */
const RW_ROOT = 0.7;
const RW_FOOT: [number, number] = [0.02, 0.15];
function buildRedwood(): Built {
  const tg = cached('trunk', () => meshSculpt(trunkSculpt(), CELL * 0.7, 1, { aoScale: 0.008 }).geometry);
  // this tree's own copy of the trunk, its foot reshaped as it grows (RW_ROOT); at grow 0 it is the cached mesh exactly
  const tgi = tg.clone();
  const P0 = tg.getAttribute('position').array as Float32Array;
  const N0 = tg.getAttribute('normal').array as Float32Array;
  let footG = 0;
  /** the group keeps the bole's xz scale G; the geometry narrows the foot by k(y) = (1 + g (RW_ROOT + (RW_GIRTH - RW_ROOT) w(y))) / G */
  const shapeFoot = (g: number) => {
    if (g === footG) return;
    footG = g;
    const pa = tgi.getAttribute('position');
    const na = tgi.getAttribute('normal');
    const P = pa.array as Float32Array;
    const N = na.array as Float32Array;
    const G = 1 + RW_GIRTH * g;
    const span = RW_FOOT[1] - RW_FOOT[0];
    for (let i = 0; i < P.length; i += 3) {
      const x = P0[i];
      const y = P0[i + 1];
      const z = P0[i + 2];
      const c = (y - RW_FOOT[0]) / span;
      const w = smoothJS(c);
      const dw = c > 0 && c < 1 ? (6 * c * (1 - c)) / span : 0;
      const k = (1 + g * (RW_ROOT + (RW_GIRTH - RW_ROOT) * w)) / G;
      const kp = (g * (RW_GIRTH - RW_ROOT) * dw) / G;
      P[i] = x * k;
      P[i + 1] = y;
      P[i + 2] = z * k;
      // normals by the inverse transpose of the map (x, y, z) -> (x k(y), y, z k(y))
      const nx = N0[i] / k;
      const nz = N0[i + 2] / k;
      const ny = N0[i + 1] - (kp * (x * N0[i] + z * N0[i + 2])) / k;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      N[i] = nx / l;
      N[i + 1] = ny / l;
      N[i + 2] = nz / l;
    }
    pa.needsUpdate = true;
    na.needsUpdate = true;
    tgi.computeBoundingSphere();
  };
  const cg = cached('canopy', () => meshSculpt(canopySculpt(), CELL * 0.8, 1, { aoScale: 0.012 }).geometry);
  const wood = pieceMaterial({ color: 0xb8582e, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3, cavity: 0x2a0c05, cavityAmt: 0.7, pat: 'bark', patScale: 1.6, patDepth: 0.0012, envMapIntensity: 1 });
  const jade = pieceMaterial({ color: 0x3e6e34, roughness: 0.62, clearcoat: 0.1, clearcoatRoughness: 0.5, sheen: 0.5, sheenColor: 0xb8dc90, cavity: 0x040a04, cavityAmt: 0.97, pat: 'leaf', patScale: 1.8, patDepth: 0.003, envMapIntensity: 1 });
  // the trunk stretches as it grows; the crown keeps its shape and rides up on it
  const tree = new THREE.Group();
  const trunk = new THREE.Group();
  const crown = new THREE.Group();
  trunk.add(new THREE.Mesh(tgi, wood));
  crown.add(new THREE.Mesh(cg, jade));
  tree.add(trunk, crown);
  const fig = new THREE.Group();
  fig.add(tree);
  const CROWN_Y = 0.5;
  const anchors = {
    top: marker(crown, 0, 1.14, 0),
    head: marker(crown, 0, 0.95, 0),
    brain: marker(trunk, 0, 0.45, 0),
    weapon: marker(crown, 0, 1.1, 0),
    center: marker(trunk, 0, 0.5, 0),
  };
  return {
    fig,
    height: 1.1,
    baseR: 0.28,
    mats: [wood, jade],
    anchors,
    apply(p) {
      const g = Math.max(0, p.grow ?? 0);
      const t = p.time ?? 0;
      // about 3x: the trunk to 3.4x its length, the crown 2.4x taller; both thicken with it (RW_GIRTH, RW_SPREAD) so the
      // grown tree keeps a redwood's massive, fluted bole and broad crown instead of thinning to a pole (sweep 7)
      const sy = 1 + RW_TRUNK * g;
      const cy = 1 + RW_CROWN * g;
      trunk.scale.set(1 + RW_GIRTH * g, sy, 1 + RW_GIRTH * g);
      shapeFoot(g);
      crown.scale.set(1 + RW_SPREAD * g, cy, 1 + RW_SPREAD * g);
      crown.position.y = CROWN_Y * sy - CROWN_Y * cy;
      tree.rotation.z = 0.006 * Math.sin(t * 0.9) * (1 + g);
    },
  };
}

// ---------------------------------------------------------------------- scorpion
const SCO_J: V3[] = [
  [0, 0.045, 0], // 0 body
  [-0.135, 0.05, 0], // 1 tail base
  [-0.19, 0.09, 0], // 2
  [-0.215, 0.15, 0], // 3
  [-0.2, 0.21, 0], // 4
  [-0.155, 0.255, 0], // 5
  [-0.095, 0.27, 0], // 6 telson
  [0.11, 0.05, 0.04], // 7 claw near
  [0.11, 0.05, -0.04], // 8 claw far
];
const SCO_P = [-1, 0, 1, 2, 3, 4, 5, 0, 0];
function scorpionSculpt() {
  const S = new Sculpt().bounds([-0.26, -0.004, -0.2], [0.4, 0.33, 0.2]);
  // a heavy carapace with a median ridge and eye tubercle
  S.add(ellipsoid([0.085, 0.053, 0], [0.062, 0.03, 0.052]), 0, 0.01);
  S.add(ellipsoid([0.098, 0.078, 0], [0.016, 0.008, 0.012]), 0, 0.006);
  S.add(sphere([0.106, 0.082, 0.007], 0.004), 0, 0.002);
  S.add(sphere([0.106, 0.082, -0.007], 0.004), 0, 0.002);
  // seven thick, overlapping tergites with a keel
  for (let i = 0; i < 7; i++) {
    const x = 0.035 - i * 0.026;
    const w = 0.056 - i * 0.0035;
    S.add(ellipsoid([x, 0.052 + i * 0.0012, 0], [0.02, 0.028, w]), 0, 0.003);
    S.add(ellipsoid([x + 0.004, 0.078 + i * 0.0012, 0], [0.012, 0.004, 0.008]), 0, 0.003);
  }
  // the metasoma: five fat, beaded segments
  const tp: V3[] = [
    [-0.135, 0.055, 0],
    [-0.19, 0.095, 0],
    [-0.215, 0.155, 0],
    [-0.2, 0.215, 0],
    [-0.155, 0.26, 0],
    [-0.095, 0.275, 0],
  ];
  for (let i = 0; i < 5; i++) {
    const r = 0.026 - i * 0.0016;
    const a0 = tp[i];
    const b0 = tp[i + 1];
    const m: V3 = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2, 0];
    S.add(cone(a0, m, r * 0.8, r), i + 1, 0.003);
    S.add(cone(m, b0, r, r * 0.82), i + 1, 0.003);
  }
  // telson: a big venom vesicle and a hooked stinger
  S.add(ellipsoid([-0.069, 0.271, 0], [0.032, 0.021, 0.021]), 6, 0.005);
  S.add(chain([[-0.042, 0.268, 0], [-0.026, 0.254, 0], [-0.021, 0.235, 0], [-0.027, 0.22, 0]], [0.009, 0.0058, 0.003, 0.0008], 0.002), 6, 0.003);
  // two big chelae: thick arms ending in bulbous claws with open pincers
  for (const [bn, sg] of [
    [7, 1],
    [8, -1],
  ] as const) {
    S.add(chain([[0.11, 0.055, sg * 0.045], [0.15, 0.072, sg * 0.1]], [0.014, 0.013], 0.004), bn, 0.005);
    S.add(chain([[0.15, 0.072, sg * 0.1], [0.2, 0.07, sg * 0.108]], [0.013, 0.016], 0.004), bn, 0.005);
    S.add(ellipsoid([0.248, 0.07, sg * 0.104], [0.052, 0.031, 0.037]), bn, 0.008);
    // the fixed finger (upper) and the movable finger (lower), a gap between them
    S.add(chain([[0.288, 0.081, sg * 0.113], [0.323, 0.08, sg * 0.108], [0.352, 0.073, sg * 0.097]], [0.0125, 0.0075, 0.0022], 0.002), bn, 0.004);
    S.add(chain([[0.288, 0.058, sg * 0.094], [0.318, 0.056, sg * 0.091], [0.344, 0.063, sg * 0.087]], [0.0115, 0.0068, 0.002], 0.002), bn, 0.004);
  }
  // eight legs: femur up and out, patella, tibia down, tarsus to the ground
  for (let i = 0; i < 4; i++) {
    const x = 0.075 - i * 0.03;
    const sweep = (1.5 - i) * 0.035;
    for (const sg of [1, -1]) {
      const p0: V3 = [x, 0.046, sg * 0.04];
      const p1: V3 = [x + sweep * 0.6, 0.088, sg * 0.088];
      const p2: V3 = [x + sweep * 1.1, 0.063, sg * 0.122];
      const p3: V3 = [x + sweep * 1.5, 0.004, sg * (0.146 + i * 0.006)];
      S.add(chain([p0, p1, p2, p3], [0.009, 0.0078, 0.0058, 0.003], 0.003), 0, 0.004);
    }
  }
  return S;
}
function buildScorpion(): Built {
  const geo = cached('scorpion', () => meshSculpt(scorpionSculpt(), CELL * 0.6, SCO_J.length, { aoScale: 0.006, boneSoft: 0.007 }).geometry);
  const mat = pieceMaterial({ ...MAT.obsidian(), color: 0x101214, roughness: 0.16 });
  const rig = makeRig(SCO_J, SCO_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  const venomMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 4.0, 0.9) });
  const venom = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 16, 12), venomMat);
  const tip = boneMarker(B[6], [-0.027, 0.218, 0]);
  tip.add(venom);
  const anchors = {
    top: boneMarker(B[5], [-0.15, 0.33, 0]),
    head: boneMarker(B[0], [0.12, 0.065, 0]),
    brain: boneMarker(B[0], [0.1, 0.055, 0]),
    weapon: tip,
    center: boneMarker(B[0], [0, 0.08, 0]),
  };
  return {
    fig,
    height: 0.3,
    baseR: 0.35,
    mats: [mat],
    anchors,
    apply(p) {
      const s = clamp01(p.strike ?? 0);
      const t = p.time ?? 0;
      resetRig(rig);
      const idle = Math.sin(t * 2.1) * 0.04;
      // the tail coils back (anticipation), then snaps forward
      const coil = s < 0.5 ? Math.sin(s * Math.PI) : 0;
      const snap = smooth((s - 0.35) / 0.65);
      for (let i = 1; i <= 5; i++) B[i].rotation.z = idle * 0.5 + 0.16 * coil - 0.26 * snap;
      B[6].rotation.z = -0.75 * snap + 0.25 * coil;
      B[1].rotation.z += 0.3 * snap;
      // the whole body lunges with the strike
      B[0].position.x += 0.012 * snap - 0.006 * coil;
      B[0].rotation.z = -0.04 * snap;
      // pincers open
      B[7].rotation.y = -0.25 * s;
      B[8].rotation.y = 0.25 * s;
      const drop = 0.4 + 0.9 * smooth((s - 0.4) / 0.6);
      venom.scale.set(drop, drop * (1 + 0.35 * snap), drop);
      venom.position.y = -0.004 * snap;
      venomMat.color.setRGB(1.2 * (0.5 + s), 4.0 * (0.5 + s) * (1 + 0.15 * Math.sin(t * 9)), 0.9 * (0.5 + s));
    },
  };
}

// ---------------------------------------------------------------------- whale (sperm whale over a carved wave)
function whaleSculpt() {
  const S = new Sculpt().bounds([-0.41, -0.004, -0.13], [0.34, 0.4, 0.13]);
  // the wave pedestal: a column of water curling into a breaker under the whale
  S.add(cone([0.02, 0, 0], [-0.01, 0.2, 0], 0.05, 0.028), 1, 0.03);
  S.add(chain([[0.03, 0.06, 0.0], [0.08, 0.1, 0.01], [0.12, 0.14, 0.015], [0.14, 0.17, 0.015], [0.13, 0.19, 0.012], [0.11, 0.18, 0.01], [0.105, 0.162, 0.009]], [0.03, 0.026, 0.02, 0.015, 0.011, 0.008, 0.005], 0.006), 1, 0.02);
  S.add(chain([[-0.02, 0.05, -0.01], [-0.07, 0.08, -0.02], [-0.11, 0.1, -0.02], [-0.13, 0.118, -0.015], [-0.12, 0.13, -0.012]], [0.028, 0.022, 0.016, 0.01, 0.006], 0.006), 1, 0.02);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    S.add(sphere([0.06 * Math.cos(a), 0.015 + 0.01 * h1(i), 0.06 * Math.sin(a)], 0.022 + 0.008 * h1(i * 2)), 1, 0.02);
  }
  // head block (spermaceti): squared, blunt front, slightly tapered top
  S.add(box([0.17, 0.268, 0], [0.13, 0.07, 0.056], 0.05), 0, 0.03);
  S.add(ellipsoid([0.21, 0.3, 0], [0.09, 0.04, 0.05]), 0, 0.03);
  S.add(ellipsoid([-0.02, 0.26, 0], [0.165, 0.068, 0.06]), 0, 0.05);
  S.add(cone([-0.14, 0.268, 0], [-0.32, 0.292, 0], 0.048, 0.014), 0, 0.04);
  // flukes: swept wings with a notch
  for (const s of [1, -1]) {
    S.add(chain([[-0.32, 0.292, 0], [-0.345, 0.296, s * 0.04], [-0.37, 0.299, s * 0.075], [-0.385, 0.3, s * 0.088]], [0.012, 0.009, 0.006, 0.003], 0.004), 0, 0.01);
    S.add(chain([[-0.33, 0.294, s * 0.02], [-0.36, 0.297, s * 0.05], [-0.38, 0.3, s * 0.07]], [0.009, 0.007, 0.004], 0.004), 0, 0.008);
  }
  // underslung jaw, flippers, dorsal knuckles, blowhole, eyes
  S.add(cone([0.27, 0.206, 0], [0.07, 0.21, 0], 0.01, 0.02), 0, 0.012);
  S.add(ellipsoid([0.07, 0.212, 0.06], [0.034, 0.007, 0.02]), 0, 0.012);
  S.add(ellipsoid([0.07, 0.212, -0.06], [0.034, 0.007, 0.02]), 0, 0.012);
  for (let i = 0; i < 5; i++) S.add(sphere([-0.1 - i * 0.04, 0.322 - i * 0.005, 0], 0.011 - i * 0.0016), 0, 0.02);
  S.sub(ellipsoid([0.285, 0.33, 0.02], [0.008, 0.004, 0.004]), 0.003);
  S.sub(sphere([0.12, 0.242, 0.058], 0.0062), 0.003);
  S.sub(sphere([0.12, 0.242, -0.058], 0.0062), 0.003);
  return S;
}
function buildWhale(): Built {
  const geo = cached('whale', () => meshSculpt(whaleSculpt(), CELL * 0.75, 1, { aoScale: 0.009 }).geometry);
  const mat = pieceMaterial({ color: 0x1a2f86, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, cavity: 0x02040e, cavityAmt: 0.6, pat: 'lapis', patDepth: 0.0002, ink: 0xe8c060, inkAmt: 1, inkMetal: 1, envMapIntensity: 1 });
  mat.u.uBrain.value.set(0.08, 0.262, 0, 0.07);
  mat.u.uBrainScale.value = 0.03;
  mat.u.uBrainCol.value.set(0.9, 1.3, 3.0);
  const body = new THREE.Mesh(geo, mat);
  const fig = new THREE.Group();
  fig.add(body);
  const anchors = {
    top: marker(fig, 0.05, 0.4, 0),
    head: marker(fig, 0.2, 0.28, 0.03),
    brain: marker(fig, 0.08, 0.262, 0),
    weapon: marker(fig, 0.08, 0.262, 0),
    center: marker(fig, 0, 0.26, 0),
  };
  return {
    fig,
    height: 0.34,
    baseR: 0.31,
    mats: [mat],
    anchors,
    apply(p) {
      mat.u.uBrainAmt.value = clamp01(p.brainGlow ?? 0);
    },
  };
}

// ---------------------------------------------------------------------- bacteria colony
const COLONY_N = 2600;
function buildBacteria(): Built {
  const R0 = 0.28;
  const glass = pieceMaterial({ color: 0x2bb3a2, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.5, sheenColor: 0x9ff7e8, cavity: 0x02201c, cavityAmt: 0.3, emit: 0x1fbfa8, envMapIntensity: 1 });
  const geo = withAO(cached('bacillus', () => new THREE.CapsuleGeometry(0.0065, 0.018, 4, 10)));
  const inst = new THREE.InstancedMesh(geo, glass, COLONY_N);
  inst.frustumCulled = false;
  // a shallow glass dish on the base
  const dishMat = pieceMaterial({ color: 0x0c1a1a, roughness: 0.08, clearcoat: 1, envMapIntensity: 1, cavity: 0x000000, cavityAmt: 0 });
  const dish = new THREE.Mesh(withAO(cached('dish', () => new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.215, 0.012), new THREE.Vector2(0.222, 0.03), new THREE.Vector2(0.214, 0.032), new THREE.Vector2(0.205, 0.008), new THREE.Vector2(0, 0.008)], 64))), dishMat);
  // the colony: a dome of rods in the dish, then a mat that creeps across the board
  const pts: { p: THREE.Vector3; r: number; th: number; yaw: number; tilt: number; s: number; board: boolean }[] = [];
  const nDome = 900;
  for (let i = 0; i < nDome; i++) {
    // nested shells of a squashed dome
    const shell = h1(i * 3.1);
    const u = (i + 0.5) / nDome;
    const th = i * 2.399963;
    const phi = Math.acos(1 - u) * 0.98;
    const rad = 0.17 * (0.55 + 0.45 * Math.sqrt(shell));
    const p = V(Math.sin(phi) * Math.cos(th) * rad, 0.012 + Math.cos(phi) * rad * 0.75, Math.sin(phi) * Math.sin(th) * rad);
    pts.push({ p, r: 0, th, yaw: h1(i * 7.7) * Math.PI * 2, tilt: (h1(i * 5.3) - 0.5) * 2.4, s: 0.8 + 0.5 * h1(i), board: false });
  }
  for (let i = nDome; i < COLONY_N; i++) {
    const u = (i - nDome + 0.5) / (COLONY_N - nDome);
    const r = R0 * 1.02 + Math.pow(u, 0.8) * 1.35;
    const th = h1(i * 1.37) * Math.PI * 2;
    pts.push({ p: V(Math.cos(th) * r, 0.0035, Math.sin(th) * r), r, th, yaw: h1(i * 2.9) * Math.PI * 2, tilt: Math.PI / 2, s: 0.7 + 0.5 * h1(i * 4.1), board: true });
  }
  // fingers: the frost front is ragged in angle
  const finger = (th: number) => {
    let f = 0;
    for (let k = 1; k <= 3; k++) f += Math.sin(th * (5 * k) + k * 1.7 + Math.sin(th * 3 * k) * 0.8) / k;
    return 0.5 + 0.32 * f;
  };
  const fig = new THREE.Group();
  // the board rods live in base-space (y = board): put them under the piece group, not on the base top
  const boardHolder = new THREE.Group();
  fig.add(dish, inst);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const front = marker(fig, R0 * 1.3, 0.01, 0.2);
  const anchors = {
    top: marker(fig, 0, 0.2, 0),
    head: marker(fig, 0, 0.13, 0),
    brain: marker(fig, 0, 0.1, 0),
    weapon: front,
    center: marker(fig, 0, 0.08, 0),
  };
  let baseTop = 0.12;
  const built: Built & { setBaseTop?: (y: number) => void } = {
    fig,
    height: 0.24,
    baseR: R0,
    mats: [glass, dishMat],
    anchors,
    apply(p) {
      const sp = Math.max(0, p.spread ?? 0);
      const t = p.time ?? 0;
      const reach = R0 * 1.02 + sp * 1.4;
      front.position.set(reach * 0.75, -baseTop, reach * 0.6);
      for (let i = 0; i < COLONY_N; i++) {
        const P = pts[i];
        let s = P.s;
        pos.copy(P.p);
        if (P.board) {
          const R = R0 + (reach - R0) * finger(P.th);
          const k = clamp01((R - P.r) / 0.07);
          s *= k;
          pos.y -= baseTop;
        } else {
          const wob = 1 + 0.06 * Math.sin(t * 2 + i);
          s *= wob;
        }
        e.set(P.tilt, P.yaw, 0);
        q.setFromEuler(e);
        sc.setScalar(Math.max(s, 1e-4));
        m4.compose(pos, q, sc);
        inst.setMatrixAt(i, m4);
      }
      inst.instanceMatrix.needsUpdate = true;
      glass.u.uEmitAmt.value = 0.08 + 0.12 * sp + 0.25 * (p.pulse ?? 0);
    },
    setBaseTop(y: number) {
      baseTop = y;
    },
  };
  void boardHolder;
  return built;
}

// ---------------------------------------------------------------------- smallpox virion
function virionSculpt() {
  const S = new Sculpt().bounds([-0.15, -0.004, -0.13], [0.15, 0.5, 0.13]);
  // a short turned collar
  S.add(cone([0, 0, 0], [0, 0.05, 0], 0.075, 0.042), 0, 0.02);
  S.add(torus([0, 0.062, 0], 0.036, 0.011), 0, 0.008);
  S.add(cone([0, 0.06, 0], [0, 0.11, 0], 0.03, 0.04), 0, 0.02);
  // the brick-shaped virion, knobbed all over with short surface tubules
  const brick = box([0, 0.27, 0], [0.11, 0.14, 0.09], 0.075);
  S.add(
    displace(
      brick,
      (x, y, z) => {
        const n = vnoise3(x * 95, y * 95, z * 95);
        const k = Math.min(1, Math.max(0, (n - 0.5) / 0.3));
        return -0.006 * k * k * (3 - 2 * k) + 0.001;
      },
      0.007,
    ),
    0,
    0.02,
  );
  return S;
}
function buildSmallpox(): Built {
  const geo = cached('virion', () => meshSculpt(virionSculpt(), CELL * 0.62, 1, { aoScale: 0.006 }).geometry);
  const mat = pieceMaterial({ color: 0x9a7424, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: 0xffe08a, cavity: 0x241402, cavityAmt: 0.9, pat: 'pocks', patScale: 1.4, patDepth: 0.0025, ink: 0x2a1802, inkAmt: 0.5, emit: 0xffa830, envMapIntensity: 1 });
  const body = new THREE.Mesh(geo, mat);
  const fig = new THREE.Group();
  fig.add(body);
  const anchors = {
    top: marker(fig, 0, 0.47, 0),
    head: marker(fig, 0, 0.29, 0.1),
    brain: marker(fig, 0, 0.27, 0),
    weapon: marker(fig, 0, 0.27, 0),
    center: marker(fig, 0, 0.24, 0),
  };
  return {
    fig,
    height: 0.42,
    baseR: 0.25,
    mats: [mat],
    anchors,
    apply(p) {
      const pu = clamp01(p.pulse ?? 0);
      const t = p.time ?? 0;
      mat.u.uEmitAmt.value = 0.25 + 2.2 * pu + 0.08 * Math.sin(t * 1.9);
      const k = 1 + 0.04 * pu;
      body.scale.set(k, 1 + 0.03 * pu, k);
    },
  };
}

// ---------------------------------------------------------------------- beaver
function beaverSculpt() {
  const S = new Sculpt().bounds([-0.2, -0.004, -0.12], [0.16, 0.32, 0.12]);
  S.add(ellipsoid([0, 0.12, 0], [0.085, 0.11, 0.075]), 0, 0.03); // body (sitting up)
  S.add(ellipsoid([0.01, 0.07, 0], [0.095, 0.07, 0.085]), 0, 0.04); // haunch
  S.add(sphere([0.025, 0.25, 0.01], 0.055), 0, 0.03); // head
  S.add(ellipsoid([0.07, 0.235, 0.01], [0.035, 0.03, 0.035]), 0, 0.02); // muzzle
  S.add(sphere([0.012, 0.29, 0.05], 0.011), 0, 0.006); // ears
  S.add(sphere([0.012, 0.29, -0.03], 0.011), 0, 0.006);
  S.add(box([0.1, 0.212, 0.01], [0.008, 0.012, 0.012], 0.004), 0, 0.004); // teeth
  S.add(cone([0.05, 0.17, 0.05], [0.09, 0.14, 0.04], 0.018, 0.014), 0, 0.012); // arms
  S.add(cone([0.05, 0.17, -0.03], [0.09, 0.14, -0.02], 0.018, 0.014), 0, 0.012);
  S.add(ellipsoid([0.04, 0.015, 0.05], [0.04, 0.014, 0.025]), 0, 0.012); // feet
  S.add(ellipsoid([0.04, 0.015, -0.05], [0.04, 0.014, 0.025]), 0, 0.012);
  S.add(box([-0.12, 0.012, 0], [0.07, 0.008, 0.045], 0.008), 0, 0.02); // flat tail
  S.sub(sphere([0.06, 0.262, 0.045], 0.007), 0.003);
  S.sub(sphere([0.06, 0.262, -0.025], 0.007), 0.003);
  return S;
}
function buildBeaver(): Built {
  const geo = cached('beaver', () => meshSculpt(beaverSculpt(), CELL * 0.8, 1, { aoScale: 0.008 }).geometry);
  const mat = pieceMaterial({ color: 0x6b4126, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25, cavity: 0x140904, cavityAmt: 0.8, pat: 'fur', patDepth: 0.0012, envMapIntensity: 1 });
  const stickMat = pieceMaterial({ color: 0x8a6a44, roughness: 0.55, cavity: 0x241608, cavityAmt: 0.5, pat: 'bark', patDepth: 0.001 });
  const fig = new THREE.Group();
  fig.add(new THREE.Mesh(geo, mat));
  const stick = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.007, 0.006, 0.2, 10)), stickMat);
  stick.position.set(0.1, 0.15, 0.01);
  stick.rotation.x = Math.PI / 2;
  stick.rotation.z = 0.15;
  fig.add(stick);
  const anchors = {
    top: marker(fig, 0.02, 0.34, 0),
    head: marker(fig, 0.04, 0.25, 0.01),
    brain: marker(fig, 0.025, 0.26, 0.01),
    weapon: marker(fig, 0.1, 0.15, 0.01),
    center: marker(fig, 0, 0.14, 0),
  };
  return { fig, height: 0.31, baseR: 0.28, mats: [mat, stickMat], anchors, apply() {} };
}

// ---------------------------------------------------------------------- Saturn V
function saturnProfile() {
  const r1 = 0.05;
  const r3 = 0.034;
  const pts: [number, number][] = [
    [0, 0.035],
    [r1 * 0.96, 0.035],
    [r1, 0.045],
    [r1, 0.38],
    [r1 * 0.98, 0.39],
    [r1, 0.4],
    [r1, 0.66],
    [r1 * 0.98, 0.665],
    [r3, 0.72],
    [r3, 0.88],
    [r3 * 1.03, 0.882],
    [r3 * 1.03, 0.894],
    [r3, 0.896],
    [0.022, 0.95],
    [0.022, 0.985],
    [0.0215, 0.988],
    [0.006, 1.022],
    [0.0035, 1.026],
    [0.0028, 1.03],
    [0.0028, 1.075],
    [0.0055, 1.082],
    [0.0055, 1.105],
    [0.0018, 1.13],
    [0, 1.132],
  ];
  return pts.map(([r, y]) => new THREE.Vector2(r, y));
}
function buildSaturn(): Built {
  const enamel = pieceMaterial({ color: 0xf1ede4, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, cavity: 0x3a3a3a, cavityAmt: 0.3, pat: 'saturn', patDepth: 0.0003, ink: 0x0a0a0c, inkAmt: 1, envMapIntensity: 1 });
  const metal = pieceMaterial({ color: 0x44464c, roughness: 0.35, metalness: 1, envMapIntensity: 1 });
  const gold = pieceMaterial(MAT.gold());
  const rocket = new THREE.Group();
  const body = new THREE.Mesh(withAO(cached('saturn', () => new THREE.LatheGeometry(saturnProfile(), 64))), enamel);
  rocket.add(body);
  // fins, engine bells, engine fairings
  const finGeo = withAO(
    cached('fin', () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.034, 0);
      s.lineTo(0.034, 0.03);
      s.lineTo(0, 0.085);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 });
      g.translate(0, 0, -0.002);
      return g;
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const f = new THREE.Mesh(finGeo, enamel);
    f.position.set(Math.cos(a) * 0.048, 0.03, Math.sin(a) * 0.048);
    f.rotation.y = -a;
    rocket.add(f);
    const fair = new THREE.Mesh(withAO(cached('fairing', () => new THREE.ConeGeometry(0.012, 0.06, 16))), enamel);
    fair.position.set(Math.cos(a) * 0.046, 0.045, Math.sin(a) * 0.046);
    fair.rotation.x = Math.PI;
    rocket.add(fair);
  }
  const bellGeo = withAO(cached('bell', () => new THREE.LatheGeometry([new THREE.Vector2(0.004, 0.035), new THREE.Vector2(0.006, 0.03), new THREE.Vector2(0.011, 0.012), new THREE.Vector2(0.0135, 0)], 24)));
  const bells: THREE.Vector3[] = [V(0, 0, 0), V(0.025, 0, 0.025), V(-0.025, 0, 0.025), V(0.025, 0, -0.025), V(-0.025, 0, -0.025)];
  for (const b of bells) {
    const m = new THREE.Mesh(bellGeo, metal);
    m.position.copy(b);
    rocket.add(m);
  }
  // the flame: a hot core and a plume that lengthens with the rise
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uT, uAmt; varying vec2 vUv; varying vec3 vP;
      ${NOISE}
      void main(){
        float y = vUv.y;
        float n = fbm3(vec3(vUv.x*6.0, y*5.0 + uT*14.0, uT*3.0));
        float core = pow(y, 1.8);
        vec3 hot = mix(vec3(3.0, 0.9, 0.2), vec3(5.0, 4.2, 3.0), smoothstep(0.7, 1.0, y));
        float a = core * (0.55 + 0.6*n) * uAmt;
        gl_FragColor = vec4(hot * a, a);
      }`,
  });
  const plume = new THREE.Mesh(
    cached('plume', () => {
      const g = new THREE.ConeGeometry(0.055, 0.5, 24, 1, true);
      g.translate(0, 0.25, 0);
      g.rotateX(Math.PI);
      return g;
    }),
    flameMat,
  );
  plume.position.y = 0.005;
  rocket.add(plume);
  const fig = new THREE.Group();
  fig.add(rocket);
  const anchors = {
    top: marker(rocket, 0, 1.18, 0),
    head: marker(rocket, 0, 1.0, 0),
    brain: marker(rocket, 0, 0.9, 0),
    weapon: marker(rocket, 0, 0.0, 0),
    center: marker(rocket, 0, 0.55, 0),
  };
  return {
    fig,
    height: 1.132,
    baseR: 0.2,
    mats: [enamel, metal, gold],
    anchors,
    goldBase: true,
    apply(p) {
      const r = clamp01(p.rise ?? 0);
      const t = p.time ?? 0;
      const lift = Math.pow(r, 1.6) * 3.2;
      rocket.position.y = lift + (r > 0 ? 0.002 * Math.sin(t * 60) * (1 - r) : 0);
      const amt = smooth(r / 0.08);
      flameMat.uniforms.uAmt.value = amt * Math.max(0, p.light ?? 1);
      flameMat.uniforms.uT.value = t;
      plume.scale.set(1 + 0.6 * r, 0.4 + 1.6 * Math.min(1, r * 3) + 0.08 * Math.sin(t * 40), 1 + 0.6 * r);
      plume.visible = amt > 0.001;
      metal.u.uEmitCol.value.setRGB(3, 1.2, 0.3);
      metal.u.uEmitAmt.value = amt * 0.8;
    },
  };
}

// ---------------------------------------------------------------------- the AI piece: a small block of datacenter made of light
interface Branch {
  a: THREE.Vector3;
  b: THREE.Vector3;
  t0: number;
  t1: number;
  r: number;
}
function aiLattice(): Branch[] {
  // deterministic growth: a trunk from the seed, branching upward and outward inside a 0.3 x 0.4 x 0.3 block
  const out: Branch[] = [];
  const W = 0.13;
  const top = 0.4;
  let seed = 1;
  const rnd = () => h1(seed++ * 1.618);
  const grow = (p: THREE.Vector3, dir: THREE.Vector3, t: number, depth: number, r: number) => {
    if (depth > 6 || t > 0.97) return;
    const steps = 3 + Math.floor(rnd() * 3);
    let cur = p.clone();
    let d = dir.clone();
    for (let s = 0; s < steps; s++) {
      const len = 0.028 + rnd() * 0.02;
      d.add(V((rnd() - 0.5) * 0.7, (rnd() - 0.3) * 0.5, (rnd() - 0.5) * 0.7)).normalize();
      const nxt = cur.clone().addScaledVector(d, len);
      nxt.x = Math.max(-W, Math.min(W, nxt.x));
      nxt.z = Math.max(-W, Math.min(W, nxt.z));
      nxt.y = Math.max(0.01, Math.min(top, nxt.y));
      const dt = len * 1.4;
      out.push({ a: cur.clone(), b: nxt.clone(), t0: t, t1: t + dt, r });
      t += dt;
      cur = nxt;
      if (rnd() < 0.42) grow(cur, V(rnd() - 0.5, 0.6 + rnd() * 0.5, rnd() - 0.5).normalize(), t, depth + 1, r * 0.72);
    }
    grow(cur, V(d.x * 0.5, 1, d.z * 0.5).normalize(), t, depth + 1, r * 0.8);
  };
  for (let k = 0; k < 6; k++) grow(V(0, 0.01, 0), V(Math.cos(k * 1.047) * 0.45, 1, Math.sin(k * 1.047) * 0.45).normalize(), k * 0.02, 0, 0.0052);
  const tmax = Math.max(...out.map((b) => b.t1));
  for (const b of out) {
    b.t0 /= tmax;
    b.t1 /= tmax;
  }
  return out;
}
function buildAI(): Built {
  const blue = new THREE.Color(HERALDRY.ai.color);
  // the lattice: tubes whose `birth` attribute gates them in as grow passes
  const geo = cached('ai-lattice', () => {
    const br = aiLattice();
    const parts: THREE.BufferGeometry[] = [];
    for (const b of br) {
      const d = b.b.clone().sub(b.a);
      const L = d.length();
      const g = new THREE.CylinderGeometry(b.r * 0.85, b.r, L, 6, 1, true);
      g.translate(0, L / 2, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
      g.applyQuaternion(q);
      g.translate(b.a.x, b.a.y, b.a.z);
      const n = g.getAttribute('position').count;
      const birth = new Float32Array(n);
      const pos = g.getAttribute('position');
      for (let i = 0; i < n; i++) {
        const v = V(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(b.a);
        const u = clamp01(v.dot(d) / (L * L));
        birth[i] = lerp(b.t0, b.t1, u);
      }
      g.setAttribute('birth', new THREE.BufferAttribute(birth, 1));
      g.deleteAttribute('uv');
      parts.push(g);
      // a node at each joint
      const s = new THREE.SphereGeometry(b.r * 1.5, 8, 6);
      s.translate(b.b.x, b.b.y, b.b.z);
      s.setAttribute('birth', new THREE.BufferAttribute(new Float32Array(s.getAttribute('position').count).fill(b.t1), 1));
      s.deleteAttribute('uv');
      parts.push(s);
    }
    return mergeGeos(parts);
  });
  const latMat = new THREE.ShaderMaterial({
    uniforms: { uGrow: { value: 1 }, uCol: { value: blue.clone().multiplyScalar(4.0) }, uT: { value: 0 } },
    vertexShader: /* glsl */ `attribute float birth; varying float vB; varying vec3 vN; varying vec3 vV; void main(){ vB = birth; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uGrow, uT; uniform vec3 uCol; varying float vB; varying vec3 vN; varying vec3 vV;
      void main(){
        if(vB > uGrow) discard;
        float front = exp(-(uGrow - vB) * 14.0);
        float f = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 1.5);
        float shimmer = 0.85 + 0.15 * sin(vB * 90.0 - uT * 6.0);
        vec3 c = uCol * (0.55 + 0.6 * f) * shimmer + vec3(2.5, 3.0, 4.0) * front * 2.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const lattice = new THREE.Mesh(geo, latMat);
  // the rack: four light posts and shelves of glass, built as the lattice reaches them
  const glassMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: blue.clone() }, uAmt: { value: 1 }, uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uAmt, uT; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float f = pow(max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0), 2.0);
        // LED rows along the front edge of each shelf
        vec2 g = vec2(vP.x * 90.0, vP.z * 90.0);
        float led = step(0.82, fract(g.x)) * step(0.0, 1.0);
        float blink = step(0.55, h(floor(g) + floor(uT * 3.0)));
        vec3 c = uCol * (0.12 + 0.9 * f) + uCol * led * blink * 0.0;
        gl_FragColor = vec4(c * uAmt, 1.0);
      }`,
  });
  const postMat = new THREE.MeshBasicMaterial({ color: blue.clone().multiplyScalar(3.0) });
  const rack = new THREE.Group();
  const shelves: THREE.Mesh[] = [];
  const posts: THREE.Mesh[] = [];
  const W = 0.15;
  const top = 0.42;
  const nShelf = 8;
  const shelfGeo = cached('ai-shelf', () => new THREE.BoxGeometry(W * 2, 0.006, W * 2));
  for (let i = 0; i < nShelf; i++) {
    const s = new THREE.Mesh(shelfGeo, glassMat);
    s.position.y = 0.012 + (i / (nShelf - 1)) * (top - 0.012);
    rack.add(s);
    shelves.push(s);
  }
  const postGeo = cached('ai-post', () => new THREE.BoxGeometry(0.013, 1, 0.013).translate(0, 0.5, 0));
  // the frame's top and bottom edges
  const barGeo = cached('ai-bar', () => new THREE.BoxGeometry(W * 2 + 0.013, 0.01, 0.01));
  const bars: THREE.Mesh[] = [];
  for (const y of [0.006, top])
    for (const [z, rot] of [
      [W, 0],
      [-W, 0],
      [0, 1],
    ] as const) {
      for (const sgn of rot ? [1, -1] : [1]) {
        const m = new THREE.Mesh(barGeo, postMat);
        if (rot) {
          m.rotation.y = Math.PI / 2;
          m.position.set(sgn * W, y, 0);
        } else m.position.set(0, y, z);
        m.userData.y = y;
        rack.add(m);
        bars.push(m);
      }
    }
  for (const [x, z] of [
    [W, W],
    [-W, W],
    [W, -W],
    [-W, -W],
  ]) {
    const p = new THREE.Mesh(postGeo, postMat);
    p.position.set(x, 0, z);
    rack.add(p);
    posts.push(p);
  }
  // LED dots on the shelves' front edges (tiny emissive boxes)
  const ledGeo = cached('ai-led', () => new THREE.BoxGeometry(0.006, 0.0035, 0.002));
  const leds = new THREE.InstancedMesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), nShelf * 12);
  {
    const m4 = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < nShelf; i++)
      for (let j = 0; j < 12; j++) {
        m4.makeTranslation(-W + 0.02 + j * 0.022, shelves[i].position.y + 0.005, W + 0.002);
        leds.setMatrixAt(k, m4);
        leds.setColorAt(k, new THREE.Color().copy(blue).multiplyScalar(h1(k * 3.3) > 0.4 ? 3.5 : 0.4));
        k++;
      }
  }
  leds.frustumCulled = false;
  rack.add(leds);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), new THREE.MeshBasicMaterial({ color: blue.clone().multiplyScalar(4) }));
  core.position.y = 0.02;
  const fig = new THREE.Group();
  fig.add(lattice, rack, core);
  const anchors = {
    top: marker(fig, 0, 0.5, 0),
    head: marker(fig, 0, 0.4, 0),
    brain: marker(fig, 0, 0.22, 0),
    weapon: marker(fig, 0, 0.22, 0),
    center: marker(fig, 0, 0.21, 0),
  };
  return {
    fig,
    height: 0.43,
    baseR: 0.25,
    mats: [],
    anchors,
    apply(p) {
      const g = clamp01(p.grow ?? 0);
      const t = p.time ?? 0;
      const L = Math.max(0, p.light ?? 1);
      latMat.uniforms.uCol.value.copy(blue).multiplyScalar(4.0 * L);
      glassMat.uniforms.uAmt.value = L;
      postMat.color.copy(blue).multiplyScalar(3.0 * L);
      latMat.uniforms.uGrow.value = g * 1.02;
      latMat.uniforms.uT.value = t;
      glassMat.uniforms.uT.value = t;
      const height = g * top;
      shelves.forEach((s, i) => {
        const k = clamp01((height - s.position.y) / 0.05 + 0.2);
        s.visible = k > 0.01;
        s.scale.set(lerp(0.2, 1, smooth(k)), 1, lerp(0.2, 1, smooth(k)));
      });
      posts.forEach((p) => {
        p.scale.y = Math.max(0.001, height);
        p.visible = g > 0.01;
      });
      bars.forEach((b) => {
        const y = b.userData.y as number;
        const k = y < 0.05 ? smooth(g / 0.15) : smooth((g - 0.9) / 0.1);
        b.visible = k > 0.01;
        b.scale.set(Math.max(0.01, k), 1, 1);
      });
      // LEDs only on built shelves, blinking deterministically
      const m4 = new THREE.Matrix4();
      const c = new THREE.Color();
      let k = 0;
      for (let i = 0; i < nShelf; i++)
        for (let j = 0; j < 12; j++) {
          const built = shelves[i].visible && shelves[i].scale.x > 0.95;
          const on = h1(k * 3.3 + Math.floor(t * 4 + h1(k) * 4)) > 0.45;
          m4.makeTranslation(-W + 0.02 + j * 0.022, shelves[i].position.y + 0.005, W + 0.002);
          if (!built) m4.scale(V(0, 0, 0));
          leds.setMatrixAt(k, m4);
          leds.setColorAt(k, c.copy(blue).multiplyScalar((on ? 4.0 : 0.35) * L));
          k++;
        }
      leds.instanceMatrix.needsUpdate = true;
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
      core.scale.setScalar(0.45 + 0.25 * (1 - g) + 0.05 * Math.sin(t * 3));
      (core.material as THREE.MeshBasicMaterial).color.copy(blue).multiplyScalar((1.6 + 1.2 * (1 - g)) * L);
    },
  };
}

function mergeGeos(gs: THREE.BufferGeometry[]) {
  // minimal merge (position, normal, birth), all non-indexed or indexed
  const ng = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of ng) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const bir = new Float32Array(n);
  let o = 0;
  for (const g of ng) {
    const c = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array as Float32Array, o * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
    bir.set(g.getAttribute('birth').array as Float32Array, o);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('birth', new THREE.BufferAttribute(bir, 1));
  out.computeBoundingSphere();
  return out;
}

// ====================================================================== Piece

// shared with pieces-human.ts (the modern human the ape becomes)
export { pieceMaterial, cached, withAO, makeRig, skinned, resetRig, boneMarker };
export type { MatSpec, PieceMat, Built, Rig };

const BUILD: Record<PieceKind, () => Built> = {
  /** the ape, with the modern human it turns into at the top of the evolve dial */
  ape: () => withHuman(buildApe()),
  tiger: buildTiger,
  redwood: buildRedwood,
  scorpion: buildScorpion,
  whale: buildWhale,
  bacteria: buildBacteria,
  smallpox: buildSmallpox,
  beaver: buildBeaver,
  saturn: buildSaturn,
  ai: buildAI,
};

const BASE_H = 0.12;

export class Piece {
  /** add this to your scene; its origin is the bottom centre of the base */
  readonly group = new THREE.Group();
  readonly kind: PieceKind;
  /** total height, base included, at rest (piece units) */
  readonly height: number;
  /** base radius (piece units) */
  readonly baseR: number;
  /** the god's colour */
  readonly color: THREE.Color;
  private built: Built;
  private base: Base | null = null;
  private tmp = new THREE.Vector3();

  constructor(kind: PieceKind, opts: PieceOpts = {}) {
    this.kind = kind;
    this.built = BUILD[kind]();
    this.color = new THREE.Color(HERALDRY[kind].color);
    const b = this.built;
    this.baseR = b.baseR;
    const useBase = opts.base !== false;
    if (useBase) {
      this.base = new Base(b.baseR, BASE_H, HERALDRY[kind].color, { shadow: opts.shadow !== false });
      if (kind === 'ai') {
        // the AI's base is dark glass with a blue band
        this.base.stone.color.set(0x05070c);
        this.base.stone.u.uInkAmt.value = 0;
      }
      this.group.add(this.base.group);
      b.fig.position.y = BASE_H;
      (b as Built & { setBaseTop?: (y: number) => void }).setBaseTop?.(BASE_H);
    } else (b as Built & { setBaseTop?: (y: number) => void }).setBaseTop?.(0);
    this.group.add(b.fig);
    this.height = b.height + (useBase ? BASE_H : 0);
    this.group.name = `piece-${kind}`;
    for (const m of b.mats) m.u.uGlowCol.value.copy(this.color).multiplyScalar(1.6);
    if (this.base) for (const m of [this.base.enamel]) m.u.uGlowCol.value.copy(this.color).multiplyScalar(1.6);
    this.update({});
  }

  /** pose the piece (call every sub-frame; pure function of the params) */
  update(p: PieceParams) {
    // the pose math below works in the figure's space through world matrices: bring them up to date
    // (a parent moved since the last render would otherwise leave them stale for one sub-frame)
    this.group.updateWorldMatrix(true, true);
    const g = clamp01(p.glow ?? 0);
    for (const m of this.built.mats) {
      m.u.uGlow.value = g;
      m.u.uTime.value = p.time ?? 0;
    }
    if (this.base) {
      this.base.enamel.u.uBand.value = 0.35 * g;
      this.base.enamel.u.uGlow.value = g * 0.5;
    }
    this.built.apply(p);
    // light: one dial for everything the piece emits (inner glows, lanterns, the brain, the AI's light)
    const L = Math.max(0, p.light ?? 1);
    if (L !== 1)
      for (const m of this.built.mats) {
        m.u.uEmitAmt.value *= L;
        m.u.uBrainAmt.value *= L;
      }
  }

  /** world-space position of an anchor (after the last update and the group's transform) */
  anchor(name: AnchorName): THREE.Vector3 {
    this.group.updateWorldMatrix(true, true);
    if (name === 'base') return this.group.localToWorld(this.tmp.set(0, BASE_H, 0)).clone();
    if (name === 'tag') return this.group.localToWorld(this.tmp.set(0, BASE_H * 0.72, this.baseR * 0.9)).clone();
    const o = this.built.anchors[name] ?? this.built.anchors.center!;
    return o.getWorldPosition(new THREE.Vector3());
  }

  /** an engraved brass tag on the base front (null hides it). Call in setup() or prepare(). */
  setTag(text: string | null) {
    this.base?.setTag(text);
  }
}

/** a ready-made light rig for pieces: candle-warm key upper left, Cherenkov rim behind right, dim fill */
export class PieceLights {
  readonly group = new THREE.Group();
  readonly key: THREE.DirectionalLight;
  readonly rim: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  constructor(intensity = 1) {
    this.key = new THREE.DirectionalLight(0xffe2b8, 3.2 * intensity);
    this.key.position.set(-3, 5, 3);
    this.rim = new THREE.DirectionalLight(0x5b8cff, 2.6 * intensity);
    this.rim.position.set(3, 2.5, -4);
    this.fill = new THREE.HemisphereLight(0x4a5a78, 0x0a0806, 0.35 * intensity);
    this.group.add(this.key, this.rim, this.fill);
  }
}
