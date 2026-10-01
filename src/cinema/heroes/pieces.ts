import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { text3d, setText, type Text3D } from '../kit/text3d.ts';
import { Sculpt, meshSculpt, sphere, ellipsoid, cone, chain, box, torus, cylinder, displace, vnoise3, type V3 } from './pieces-sculpt.ts';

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
 *   ape        small skinny ivory primate → human (evolve)    0.60    0.44
 *   tiger      gilded bronze, niello stripes, prowling        0.48    0.70
 *   redwood    rosewood trunk, jade canopy                    1.18    0.56   (grow → ×3 tall)
 *   scorpion   black obsidian, venom-green enamel             0.48    0.70
 *   whale      sperm whale, blue-black scrimshaw on a wave    0.60    0.62
 *   bacteria   teal glass bacilli colony on a dish            0.36    0.56   (spread → creeps out to r ≈ 1.6)
 *   smallpox   ochre "lantern" virion on a stem               0.82    0.50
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
 *   ape        evolve 0..1     0 hunched ape (long arms, small cranium, muzzle)
 *                              → 1 upright human (big cranium, flat face)
 *              holding         'none' | 'torch' | 'spear' | 'tools' (right hand)
 *              brain 0..1      the brain lights inside the head as engraved wiring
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
  claws?: number;
  grow?: number;
  strike?: number;
  brainGlow?: number;
  spread?: number;
  pulse?: number;
  rise?: number;
}

export interface PieceOpts {
  /** the turned base (default true) */
  base?: boolean;
  /** the soft contact shadow under the base (default true) */
  shadow?: boolean;
}

/** each god's heraldic colour (masks, seals, HUD tints should match) */
export const HERALDRY: Record<PieceKind, { name: string; color: number }> = {
  ape: { name: 'ape', color: 0xd9a845 },
  tiger: { name: 'tiger', color: 0xf0922e },
  redwood: { name: 'redwood', color: 0x7f9a46 },
  scorpion: { name: 'scorpion', color: 0x8fe04a },
  whale: { name: 'whale', color: 0x3c6cd6 },
  bacteria: { name: 'bacteria', color: 0x2fc9b5 },
  smallpox: { name: 'smallpox', color: 0xc9a43a },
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
export const PAT = { none: 0, ivory: 1, tiger: 2, bark: 3, leaf: 4, scrimshaw: 5, pocks: 6, stone: 7, saturn: 8, fur: 9 } as const;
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
  /** HDR emission colour driven by uEmit (lanterns, flames) */
  emit?: number;
  envMapIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}

const FRAG_PARS = /* glsl */ `
${NOISE}
varying float vAO;
varying vec3 vObj;
uniform float uGlow, uBrainAmt, uTime, uCavityAmt, uPatina, uPatScale, uPatDepth, uInkAmt, uEmitAmt, uBand;
uniform vec3 uGlowCol, uBrainCol, uCavity, uInk, uEmitCol;
uniform vec4 uBrain;
vec2 gPat;      // x: height (1 = surface, 0 = groove), y: inlay amount
float gCav;     // crevice amount from AO
float gFade;    // pattern fade (anti-alias)
float lineAA(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; return 1.0 - smoothstep(w - aa, w + aa, x); }
vec2 piecePattern(vec3 p){
  vec2 r = vec2(1.0, 0.0);
#if PAT == 1
  // ivory: long fine grain and faint growth lines
  float g = fbm3(p * vec3(14.0, 2.5, 14.0) * uPatScale);
  float f = g * 18.0;
  r.x = 1.0 - 0.6 * lineAA(f, 0.06);
  gFade = 1.0 - smoothstep(0.25, 0.6, fwidth(f));
#elif PAT == 2
  // tiger: niello stripes across the body (tapering toward the belly) and fur strokes
  float s = p.x * uPatScale * 9.0 + 1.3 * fbm3(p * vec3(3.0, 11.0, 11.0)) + 0.7 * sin(p.z * 30.0);
  float w = 0.16 * smoothstep(0.05, 0.3, p.y) + 0.02;
  float stripe = lineAA(s, w);
  float fur = fbm3(p * vec3(60.0, 160.0, 60.0) * uPatScale);
  r.x = 1.0 - 0.5 * stripe - 0.25 * smoothstep(0.45, 0.75, fur);
  r.y = stripe;
  gFade = 1.0 - smoothstep(0.3, 0.7, fwidth(s));
#elif PAT == 3
  // bark: deep vertical furrows, braided
  float a = atan(p.z, p.x);
  float f = a * 14.0 / 6.2832 * 6.0 + 1.6 * fbm3(p * vec3(18.0, 3.0, 18.0) * uPatScale);
  float fur = abs(fract(f) - 0.5) * 2.0;
  r.x = smoothstep(0.0, 0.7, fur);
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(f));
#elif PAT == 4
  // canopy: carved needle sprays (overlapping scales)
  vec2 q = vec2(atan(p.z, p.x) * 6.0, p.y * 40.0) * uPatScale;
  vec2 cell = floor(q); vec2 fq = fract(q) - 0.5;
  float sc = length(fq * vec2(1.0, 1.6));
  r.x = smoothstep(0.62, 0.25, sc) * 0.7 + 0.3;
  r.x *= 0.85 + 0.15 * fbm3(p * 90.0);
  gFade = 1.0 - smoothstep(0.35, 0.8, max(fwidth(q.x), fwidth(q.y)));
#elif PAT == 5
  // scrimshaw: bone engraved contour lines on dark stone
  vec3 q = p * uPatScale + 0.06 * vec3(fbm3(p * 9.0), fbm3(p * 9.0 + 7.1), fbm3(p * 9.0 + 3.3));
  float f = (q.y * 0.9 + q.x * 0.25) * 70.0;
  float l = lineAA(f, 0.11);
  r.x = 1.0 - 0.4 * l;
  r.y = l;
  gFade = 1.0 - smoothstep(0.3, 0.75, fwidth(f));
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
  float pit = smoothstep(0.42, 0.12, md);
  r.x = 1.0 - pit * 0.9;
  r.y = pit;
  gFade = 1.0 - smoothstep(0.08, 0.3, fwidth(q.x));
#elif PAT == 7
  // stone: polished black marble with faint veins
  float v = fbm3(p * 7.0 * uPatScale);
  float vein = lineAA(v * 9.0, 0.03);
  r.x = 1.0;
  r.y = vein * 0.5;
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(v * 9.0));
#elif PAT == 8
  // Saturn V paint: black/white roll pattern and bands (by height in piece units)
  float a = atan(p.z, p.x);
  float quad = step(0.0, sin(a * 2.0));
  float y = p.y;
  float ink = 0.0;
  ink = max(ink, quad * step(0.06, y) * step(y, 0.22));           // S-IC roll pattern (lower)
  ink = max(ink, step(0.355, y) * step(y, 0.385));                // S-IC top band
  ink = max(ink, step(0.40, y) * step(y, 0.425));                 // S-II lower band
  ink = max(ink, quad * step(0.725, y) * step(y, 0.80));          // S-IVB pattern
  ink = max(ink, step(0.88, y) * step(y, 0.895));                 // instrument unit
  r.y = ink;
  r.x = 1.0 - 0.3 * lineAA(y * 140.0, 0.04) * step(0.04, y);      // panel seams
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(y * 140.0));
#elif PAT == 9
  // fur: fine carved strokes (beaver)
  float f = fbm3(p * vec3(70.0, 180.0, 70.0) * uPatScale);
  r.x = 1.0 - 0.45 * smoothstep(0.4, 0.75, f);
  gFade = 1.0 - smoothstep(0.3, 0.8, fwidth(p.y * 180.0));
#endif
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

function pieceMaterial(s: MatSpec) {
  const m = new THREE.MeshPhysicalMaterial({
    color: s.color,
    roughness: s.roughness,
    metalness: s.metalness ?? 0,
    clearcoat: s.clearcoat ?? 0,
    clearcoatRoughness: s.clearcoatRoughness ?? 0.15,
    sheen: s.sheen ?? 0,
    sheenColor: new THREE.Color(s.sheenColor ?? 0xffffff),
    envMapIntensity: s.envMapIntensity ?? 0.35,
    transparent: s.transparent ?? false,
    opacity: s.opacity ?? 1,
  });
  const u = {
    uGlow: { value: 0 },
    uGlowCol: { value: new THREE.Color(1, 1, 1) },
    uBrain: { value: new THREE.Vector4(0, 0, 0, 0.03) },
    uBrainAmt: { value: 0 },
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
  };
  const pat = PAT[s.pat ?? 'none'];
  m.defines = { ...(m.defines ?? {}), PAT: pat };
  m.customProgramCacheKey = () => `piece-${pat}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAO;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = ao;\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        gFade = 1.0;
        gPat = piecePattern(vObj);
        gPat = mix(vec2(1.0, gPat.y * 0.6), gPat, gFade);
        gCav = 1.0 - smoothstep(0.3, 0.95, vAO);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCavity, gCav * uCavityAmt);
        diffuseColor.rgb = mix(diffuseColor.rgb, uInk, clamp(gPat.y * uInkAmt, 0.0, 1.0));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.7), gCav * uPatina);
        roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.45), clamp(gPat.y * uInkAmt, 0.0, 1.0));`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - 0.85 * gCav * uPatina;
        metalnessFactor *= 1.0 - clamp(gPat.y * uInkAmt, 0.0, 1.0);`,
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
          totalEmissiveRadiance += uGlowCol * uGlow * (fres * 2.6 + 0.05);
          totalEmissiveRadiance += uGlowCol * uBand * (0.6 + fres);
          // the brain: light scattering out through the skin, wiring visible in the skull
          if(uBrainAmt > 0.001){
            float bd = length(vObj - uBrain.xyz);
            float sss = exp(-max(bd - uBrain.w, 0.0) / (uBrain.w * 0.8));
            float inside = smoothstep(uBrain.w * 1.35, uBrain.w * 0.7, bd);
            vec3 q = vObj / uBrain.w;
            float n1 = fbm3(q * 2.2 + 3.0);
            float wire = lineAA(n1 * 7.0, 0.07) + 0.6 * lineAA(fbm3(q * 4.5 + 9.0) * 6.0, 0.05);
            totalEmissiveRadiance += uBrainCol * uBrainAmt * (sss * 0.35 + inside * wire * 2.2 + inside * 0.25);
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
  ivory: (): MatSpec => ({ color: 0xeee2c8, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: 0xfff3dd, cavity: 0x6b5232, cavityAmt: 0.75, pat: 'ivory', patDepth: 0.0006 }),
  bronze: (): MatSpec => ({ color: 0xc88a3c, roughness: 0.3, metalness: 1, cavity: 0x23301f, cavityAmt: 0.85, patina: 1, pat: 'tiger', patDepth: 0.0012, ink: 0x0b0806, inkAmt: 0.9, envMapIntensity: 0.6 }),
  obsidian: (): MatSpec => ({ color: 0x0b0c0e, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, cavity: 0x000000, cavityAmt: 0.5, envMapIntensity: 0.7 }),
  baseStone: (): MatSpec => ({ color: 0x0d0d10, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.12, cavity: 0x000000, cavityAmt: 0.4, pat: 'stone', ink: 0x5a5a62, inkAmt: 0.25, envMapIntensity: 0.6 }),
  gold: (): MatSpec => ({ color: 0xe0b45a, roughness: 0.22, metalness: 1, envMapIntensity: 0.8 }),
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
    this.enamel = pieceMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, cavity: 0x000000, cavityAmt: 0, envMapIntensity: 0.6 });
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
  [0.05, 0.364, 0], // 7 upper arm L
  [0.059, 0.296, 0.001], // 8 forearm L
  [0.063, 0.233, 0.004], // 9 hand L
  [-0.05, 0.364, 0], // 10 upper arm R
  [-0.059, 0.296, 0.001], // 11 forearm R
  [-0.063, 0.233, 0.004], // 12 hand R
  [0.027, 0.232, 0], // 13 thigh L
  [0.029, 0.126, 0.004], // 14 shin L
  [0.03, 0.026, -0.002], // 15 foot L
  [-0.027, 0.232, 0], // 16 thigh R
  [-0.029, 0.126, 0.004], // 17 shin R
  [-0.03, 0.026, -0.002], // 18 foot R
];
const APE_P = [-1, 0, 1, 2, 3, 4, 4, 2, 7, 8, 2, 10, 11, 0, 13, 14, 0, 16, 17];

function apeSculpt() {
  const S = new Sculpt().bounds([-0.085, -0.004, -0.045], [0.085, 0.46, 0.06]);
  // torso
  S.add(ellipsoid([0, 0.243, 0], [0.034, 0.026, 0.023]), 0, 0.01);
  S.add(ellipsoid([0, 0.282, 0.003], [0.028, 0.036, 0.021]), 1, 0.012);
  S.add(ellipsoid([0, 0.336, 0], [0.04, 0.04, 0.026]), 2, 0.012);
  S.add(cone([-0.047, 0.362, -0.002], [0.047, 0.362, -0.002], 0.012, 0.012), 2, 0.012);
  S.add(ellipsoid([0, 0.335, -0.012], [0.03, 0.03, 0.02]), 2, 0.01); // back
  // neck and head
  S.add(cone([0, 0.365, -0.002], [0, 0.398, 0.004], 0.011, 0.01), 3, 0.008);
  S.add(ellipsoid([0, 0.421, -0.003], [0.025, 0.026, 0.029]), 6, 0.01); // cranium
  S.add(ellipsoid([0, 0.405, 0.012], [0.02, 0.022, 0.02]), 4, 0.008); // face
  S.add(ellipsoid([0, 0.397, 0.027], [0.015, 0.012, 0.013]), 5, 0.008); // muzzle
  S.add(cone([-0.015, 0.417, 0.025], [0.015, 0.417, 0.025], 0.0055, 0.0055), 5, 0.006); // brow ridge
  S.add(sphere([0.024, 0.409, -0.001], 0.0058), 4, 0.004);
  S.add(sphere([-0.024, 0.409, -0.001], 0.0058), 4, 0.004);
  S.sub(sphere([0.0085, 0.41, 0.031], 0.0048), 0.003);
  S.sub(sphere([-0.0085, 0.41, 0.031], 0.0048), 0.003);
  // arms
  for (const s of [1, -1]) {
    const b = s > 0 ? 7 : 10;
    S.add(cone([s * 0.05, 0.364, 0], [s * 0.059, 0.296, 0.001], 0.0105, 0.0082), b, 0.006);
    S.add(cone([s * 0.059, 0.296, 0.001], [s * 0.063, 0.236, 0.004], 0.0082, 0.0066), b + 1, 0.005);
    S.add(ellipsoid([s * 0.064, 0.219, 0.006], [0.0068, 0.0155, 0.0088]), b + 2, 0.005);
    const l = s > 0 ? 13 : 16;
    S.add(cone([s * 0.027, 0.236, 0], [s * 0.029, 0.126, 0.004], 0.0155, 0.0105), l, 0.008);
    S.add(cone([s * 0.029, 0.126, 0.004], [s * 0.03, 0.03, -0.002], 0.0105, 0.0068), l + 1, 0.006);
    S.add(ellipsoid([s * 0.03, 0.011, 0.012], [0.0088, 0.0072, 0.021]), l + 2, 0.006);
  }
  return S;
}

function buildApe(): Built {
  const geo = cached('ape', () => meshSculpt(apeSculpt(), 0.0021, APE_J.length, { aoScale: 0.004, boneSoft: 0.006 }).geometry);
  const mat = pieceMaterial(MAT.ivory());
  mat.u.uBrain.value.set(0, 0.423, 0, 0.022);
  mat.u.uBrainCol.value.set(0.55, 0.85, 2.4);
  const rig = makeRig(APE_J, APE_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  // props in the right hand (bone 12)
  const wood = pieceMaterial({ color: 0x5b3a22, roughness: 0.6, cavity: 0x120a04, cavityAmt: 0.5 });
  const flint = pieceMaterial({ color: 0x3a3632, roughness: 0.35, clearcoat: 0.6, cavity: 0x0a0908, cavityAmt: 0.4 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 1.9, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const handFig: V3 = [-0.064, 0.219, 0.008];
  const torch = new THREE.Group();
  {
    const stick = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.0028, 0.0022, 0.1, 10)), wood);
    stick.position.set(0, 0.03, 0);
    const head = new THREE.Mesh(withAO(new THREE.SphereGeometry(0.0065, 12, 10)), wood);
    head.scale.set(1, 1.5, 1);
    head.position.set(0, 0.08, 0);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.034, 12, 1, true), flameMat);
    fl.position.set(0, 0.1, 0);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 10), flameMat);
    core.position.set(0, 0.088, 0);
    torch.add(stick, head, fl, core);
    torch.userData.flame = fl;
    torch.userData.core = core;
  }
  const spear = new THREE.Group();
  {
    const shaft = new THREE.Mesh(withAO(new THREE.CylinderGeometry(0.0022, 0.0022, 0.3, 8)), wood);
    shaft.position.set(0, 0.06, 0);
    const tip = new THREE.Mesh(withAO(new THREE.OctahedronGeometry(0.01, 0)), flint);
    tip.scale.set(0.55, 2.0, 0.3);
    tip.position.set(0, 0.225, 0);
    spear.add(shaft, tip);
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
    brain: boneMarker(B[6], [0, 0.424, 0]),
    weapon: handR,
    center: boneMarker(B[2], [0, 0.3, 0]),
  };
  const footL = new THREE.Vector3();
  const footR = new THREE.Vector3();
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
      resetRig(rig);
      const a = 1 - e;
      // hunch → upright
      B[0].rotation.x = 0.2 * a;
      B[1].rotation.x = 0.32 * a;
      B[2].rotation.x = 0.3 * a + 0.02 * Math.sin(t * 1.3);
      B[3].rotation.x = -0.3 * a;
      B[4].rotation.x = -0.42 * a;
      // cranium grows, muzzle and brow recede
      B[6].scale.setScalar(lerp(0.84, 1.12, e));
      B[5].scale.set(lerp(1.25, 0.82, e), lerp(1.15, 0.9, e), lerp(1.65, 0.6, e));
      // long arms reaching down (ape) → shorter, relaxed (human)
      for (const [ua, fa, s] of [
        [7, 8, 1],
        [10, 11, -1],
      ] as const) {
        B[ua].scale.set(1, lerp(1.22, 0.97, e), 1);
        B[fa].scale.set(1, lerp(1.24, 0.98, e), 1);
        B[ua].rotation.x = -0.35 * a;
        B[ua].rotation.z = s * lerp(0.1, 0.06, e);
        B[fa].rotation.x = -0.15 * a;
      }
      // bent legs (ape) → straight, longer (human)
      for (const [th, sh, ft] of [
        [13, 14, 15],
        [16, 17, 18],
      ] as const) {
        B[th].scale.set(1, lerp(0.9, 1.04, e), 1);
        B[sh].scale.set(1, lerp(0.9, 1.04, e), 1);
        B[th].rotation.x = -0.55 * a;
        B[sh].rotation.x = 0.72 * a;
        B[ft].rotation.x = -0.17 * a;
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
        const k = 1 + 0.18 * Math.sin(t * 23) + 0.12 * Math.sin(t * 37 + 1);
        fl.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
        (torch.userData.core as THREE.Mesh).scale.setScalar(0.9 + 0.15 * Math.sin(t * 29));
      } else if (hold === 'spear') {
        B[10].rotation.x += -0.35;
        B[11].rotation.x += -0.6;
        B[12].rotation.x = 0.95;
      } else if (hold === 'tools') {
        B[10].rotation.x += -0.5;
        B[11].rotation.x += -0.9;
      }
      // keep the feet on the base
      fig.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(fig.matrixWorld).invert();
      B[15].getWorldPosition(footL).applyMatrix4(inv);
      B[18].getWorldPosition(footR).applyMatrix4(inv);
      const low = Math.min(footL.y, footR.y);
      B[0].position.y += APE_J[15][1] - low;
      const br = clamp01(p.brain ?? 0);
      mat.u.uBrainAmt.value = br;
      mat.u.uBrain.value.w = 0.022 * lerp(0.84, 1.12, e);
      flameMat.opacity = 1;
    },
  };
}

// ---------------------------------------------------------------------- tiger (bronze)
const TIG_J: V3[] = [
  [0, 0.18, 0], // 0 body
  [0.19, 0.22, 0.01], // 1 head
  [0.125, 0.18, 0.045], // 2 front leg near (+z)
  [0.095, 0.18, -0.045], // 3 front leg far
  [-0.2, 0.2, 0], // 4 tail 1
  [-0.27, 0.21, 0.004], // 5 tail 2
  [-0.33, 0.25, 0.02], // 6 tail 3
];
const TIG_P = [-1, 0, 0, 0, 0, 4, 5];
function tigerSculpt() {
  const S = new Sculpt().bounds([-0.37, -0.004, -0.11], [0.32, 0.35, 0.11]);
  S.add(ellipsoid([0.07, 0.172, 0], [0.11, 0.074, 0.062]), 0, 0.03);
  S.add(ellipsoid([-0.04, 0.164, 0], [0.1, 0.058, 0.052]), 0, 0.04);
  S.add(ellipsoid([-0.13, 0.17, 0], [0.075, 0.076, 0.062]), 0, 0.04);
  S.add(ellipsoid([0.1, 0.205, 0.035], [0.05, 0.035, 0.026]), 0, 0.02);
  S.add(ellipsoid([0.1, 0.205, -0.035], [0.05, 0.035, 0.026]), 0, 0.02);
  // neck and head
  S.add(cone([0.13, 0.19, 0], [0.2, 0.222, 0.008], 0.052, 0.044), 1, 0.03);
  S.add(sphere([0.222, 0.236, 0.012], 0.047), 1, 0.02);
  S.add(ellipsoid([0.21, 0.214, 0.012], [0.042, 0.043, 0.057]), 1, 0.02); // ruff
  S.add(ellipsoid([0.264, 0.218, 0.014], [0.032, 0.027, 0.033]), 1, 0.015); // muzzle
  S.add(ellipsoid([0.291, 0.228, 0.014], [0.011, 0.009, 0.013]), 1, 0.008); // nose
  S.add(ellipsoid([0.246, 0.252, 0.012], [0.03, 0.016, 0.042]), 1, 0.014); // brow
  S.add(ellipsoid([0.254, 0.196, 0.014], [0.03, 0.014, 0.025]), 1, 0.01); // jaw
  S.add(ellipsoid([0.2, 0.277, 0.046], [0.012, 0.017, 0.009]), 1, 0.008); // ears
  S.add(ellipsoid([0.2, 0.277, -0.022], [0.012, 0.017, 0.009]), 1, 0.008);
  S.sub(sphere([0.262, 0.244, 0.037], 0.0075), 0.004); // eyes
  S.sub(sphere([0.262, 0.244, -0.011], 0.0075), 0.004);
  // front legs
  for (const [b, z, dx] of [
    [2, 0.045, 0],
    [3, -0.045, -0.03],
  ] as const) {
    S.add(cone([0.125 + dx, 0.18, z], [0.15 + dx, 0.085, z * 1.02], 0.034, 0.023), b, 0.02);
    S.add(cone([0.15 + dx, 0.085, z * 1.02], [0.162 + dx, 0.022, z * 1.03], 0.023, 0.019), b, 0.012);
    S.add(ellipsoid([0.175 + dx, 0.014, z * 1.03], [0.03, 0.0145, 0.024]), b, 0.012);
  }
  // hind legs
  for (const z of [0.045, -0.045]) {
    S.add(ellipsoid([-0.14, 0.15, z], [0.06, 0.07, 0.03]), 0, 0.025);
    S.add(cone([-0.16, 0.1, z], [-0.195, 0.042, z], 0.026, 0.018), 0, 0.015);
    S.add(cone([-0.195, 0.042, z], [-0.162, 0.016, z], 0.018, 0.017), 0, 0.01);
    S.add(ellipsoid([-0.15, 0.013, z], [0.027, 0.013, 0.022]), 0, 0.01);
  }
  // tail
  S.add(cone([-0.19, 0.195, 0], [-0.27, 0.21, 0.004], 0.019, 0.015), 4, 0.012);
  S.add(cone([-0.27, 0.21, 0.004], [-0.33, 0.25, 0.02], 0.015, 0.012), 5, 0.008);
  S.add(chain([[-0.33, 0.25, 0.02], [-0.345, 0.3, 0.03], [-0.325, 0.335, 0.03]], [0.012, 0.0105, 0.009], 0.005), 6, 0.008);
  return S;
}
function clawSculpt() {
  const S = new Sculpt().bounds([-0.004, -0.024, -0.006], [0.02, 0.004, 0.006]);
  S.add(chain([[0, 0, 0], [0.008, -0.002, 0], [0.014, -0.008, 0], [0.016, -0.016, 0], [0.014, -0.021, 0]], [0.0042, 0.0034, 0.0024, 0.0014, 0.0005], 0.002));
  return S;
}
function buildTiger(): Built {
  const geo = cached('tiger', () => meshSculpt(tigerSculpt(), CELL * 0.8, TIG_J.length, { aoScale: 0.008, boneSoft: 0.012 }).geometry);
  const clawGeo = cached('claw', () => meshSculpt(clawSculpt(), 0.0009, 1, { aoScale: 0.002 }).geometry);
  const mat = pieceMaterial(MAT.bronze());
  const clawMat = pieceMaterial({ ...MAT.gold(), color: 0xf2d38a, roughness: 0.15 });
  const rig = makeRig(TIG_J, TIG_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  // four claws per front paw, retracted inside the toes
  const claws: { m: THREE.Mesh; home: THREE.Vector3; out: THREE.Vector3 }[] = [];
  for (const [b, z, dx] of [
    [2, 0.045, 0],
    [3, -0.045, -0.03],
  ] as const) {
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(clawGeo, clawMat);
      const zz = z * 1.03 + (i - 1.5) * 0.011;
      const home = new THREE.Vector3(0.188 + dx, 0.014, zz);
      const mk = boneMarker(B[b], [home.x, home.y, home.z]);
      mk.add(m);
      claws.push({ m, home: mk.position.clone(), out: new THREE.Vector3(0.016, 0.002, 0) });
      m.userData.mk = mk;
    }
  }
  const anchors = {
    top: boneMarker(B[1], [0.22, 0.32, 0.01]),
    head: boneMarker(B[1], [0.24, 0.24, 0.012]),
    brain: boneMarker(B[1], [0.22, 0.245, 0.012]),
    weapon: boneMarker(B[2], [0.2, 0.012, 0.046]),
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
      // the near paw lifts for a swipe, head rears, tail lashes
      B[2].rotation.z = 0.75 * smooth(c);
      B[2].rotation.x = -0.12 * smooth(c);
      B[1].rotation.z = 0.14 * c;
      B[1].rotation.y = -0.12 * c;
      B[0].rotation.z = 0.05 * c;
      B[0].position.y -= 0.006 * c;
      const sway = Math.sin(t * 1.7) * 0.12 + c * 0.3;
      B[4].rotation.y = sway * 0.4;
      B[5].rotation.z = 0.1 + sway * 0.3;
      B[6].rotation.z = 0.15 * Math.sin(t * 2.3);
      claws.forEach(({ m }, i) => {
        const k = smooth((c - (i % 4) * 0.04) / 0.84);
        m.position.set(lerp(-0.012, 0.004, k), lerp(0.004, 0, k), 0);
        m.scale.setScalar(lerp(0.25, 1.15, k));
        m.visible = k > 0.01;
      });
    },
  };
}

// ---------------------------------------------------------------------- redwood
function trunkSculpt() {
  const S = new Sculpt().bounds([-0.1, -0.004, -0.1], [0.1, 0.98, 0.1]);
  S.add(cone([0, 0, 0], [0, 0.95, 0], 0.052, 0.01), 0, 0.01);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    S.add(cone([Math.cos(a) * 0.075, 0.004, Math.sin(a) * 0.075], [Math.cos(a) * 0.012, 0.13, Math.sin(a) * 0.012], 0.018, 0.016), 0, 0.03);
  }
  return S;
}
function canopySculpt() {
  const S = new Sculpt().bounds([-0.2, 0.25, -0.2], [0.2, 1.08, 0.2]);
  const tiers = 11;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const y = 0.33 + u * 0.66;
    const R = 0.165 * Math.pow(1 - u, 0.85) + 0.025;
    S.add(cone([0, y + 0.03, 0], [0, y - 0.034, 0], 0.016, R), 0, 0.012);
    // drooping lobes break the perfect cone
    for (let k = 0; k < 5; k++) {
      const a = k * 1.2566 + i * 0.7;
      const rr = R * 0.78;
      S.add(ellipsoid([Math.cos(a) * rr, y - 0.022, Math.sin(a) * rr], [R * 0.36, 0.022, R * 0.36]), 0, 0.012);
    }
  }
  S.add(cone([0, 0.98, 0], [0, 1.065, 0], 0.012, 0.002), 0, 0.01);
  return S;
}
function buildRedwood(): Built {
  const tg = cached('trunk', () => meshSculpt(trunkSculpt(), CELL, 1, { aoScale: 0.01 }).geometry);
  const cg = cached('canopy', () => meshSculpt(canopySculpt(), CELL, 1, { aoScale: 0.012 }).geometry);
  const wood = pieceMaterial({ color: 0x7a3a22, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, cavity: 0x1a0906, cavityAmt: 0.8, pat: 'bark', patDepth: 0.004, envMapIntensity: 0.4 });
  const jade = pieceMaterial({ color: 0x3f6b3a, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15, sheen: 0.3, sheenColor: 0xbfe0a0, cavity: 0x0a1608, cavityAmt: 0.85, pat: 'leaf', patDepth: 0.003, envMapIntensity: 0.45 });
  const tree = new THREE.Group();
  tree.add(new THREE.Mesh(tg, wood), new THREE.Mesh(cg, jade));
  const fig = new THREE.Group();
  fig.add(tree);
  const anchors = {
    top: marker(tree, 0, 1.12, 0),
    head: marker(tree, 0, 0.95, 0),
    brain: marker(tree, 0, 0.7, 0),
    weapon: marker(tree, 0, 1.065, 0),
    center: marker(tree, 0, 0.5, 0),
  };
  return {
    fig,
    height: 1.065,
    baseR: 0.28,
    mats: [wood, jade],
    anchors,
    apply(p) {
      const g = Math.max(0, p.grow ?? 0);
      const t = p.time ?? 0;
      tree.scale.set(1 + 0.3 * g, 1 + 2 * g, 1 + 0.3 * g);
      tree.rotation.z = 0.006 * Math.sin(t * 0.9) * (1 + g);
    },
  };
}

// ---------------------------------------------------------------------- scorpion
const SCO_J: V3[] = [
  [0, 0.045, 0], // 0 body
  [-0.14, 0.05, 0], // 1 tail base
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
  const S = new Sculpt().bounds([-0.25, -0.004, -0.2], [0.34, 0.31, 0.2]);
  S.add(ellipsoid([0.085, 0.048, 0], [0.058, 0.024, 0.048]), 0, 0.012);
  for (let i = 0; i < 6; i++) {
    const x = 0.035 - i * 0.03;
    S.add(ellipsoid([x, 0.047 + i * 0.001, 0], [0.024, 0.021, 0.054 - i * 0.004]), 0, 0.004);
  }
  // metasoma segments (tail), beaded
  const tp: V3[] = [
    [-0.135, 0.05, 0],
    [-0.19, 0.09, 0],
    [-0.215, 0.15, 0],
    [-0.2, 0.21, 0],
    [-0.155, 0.255, 0],
    [-0.095, 0.27, 0],
  ];
  for (let i = 0; i < 5; i++) {
    const r = 0.021 - i * 0.0015;
    S.add(cone(tp[i], tp[i + 1], r, r * 0.88), i + 1, 0.004);
  }
  // telson: bulb and curved stinger
  S.add(ellipsoid([-0.072, 0.266, 0], [0.026, 0.017, 0.017]), 6, 0.006);
  S.add(chain([[-0.05, 0.264, 0], [-0.034, 0.252, 0], [-0.028, 0.235, 0], [-0.033, 0.222, 0]], [0.008, 0.005, 0.0025, 0.0008], 0.002), 6, 0.004);
  // pedipalps and chelae
  for (const [b, s] of [
    [7, 1],
    [8, -1],
  ] as const) {
    S.add(chain([[0.11, 0.05, s * 0.04], [0.16, 0.058, s * 0.095], [0.215, 0.058, s * 0.085]], [0.011, 0.01, 0.011], 0.004), b, 0.006);
    S.add(ellipsoid([0.25, 0.058, s * 0.078], [0.038, 0.019, 0.024]), b, 0.006);
    S.add(chain([[0.275, 0.064, s * 0.084], [0.3, 0.064, s * 0.08], [0.322, 0.06, s * 0.072]], [0.008, 0.005, 0.0016], 0.002), b, 0.003);
    S.add(chain([[0.275, 0.052, s * 0.07], [0.298, 0.052, s * 0.066], [0.316, 0.056, s * 0.062]], [0.007, 0.0045, 0.0014], 0.002), b, 0.003);
  }
  // eight legs
  for (let i = 0; i < 4; i++) {
    const x = 0.07 - i * 0.035;
    for (const s of [1, -1]) {
      S.add(
        chain(
          [
            [x, 0.045, s * 0.04],
            [x + 0.005 - i * 0.008, 0.075, s * 0.1],
            [x - i * 0.02, 0.003, s * (0.15 + i * 0.006)],
          ],
          [0.0075, 0.006, 0.003],
          0.003,
        ),
        0,
        0.004,
      );
    }
  }
  return S;
}
function buildScorpion(): Built {
  const geo = cached('scorpion', () => meshSculpt(scorpionSculpt(), CELL * 0.62, SCO_J.length, { aoScale: 0.005, boneSoft: 0.006 }).geometry);
  const mat = pieceMaterial(MAT.obsidian());
  const rig = makeRig(SCO_J, SCO_P);
  const mesh = skinned(geo, mat, rig);
  const fig = new THREE.Group();
  fig.add(mesh);
  const B = rig.bones;
  const venom = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 4.0, 0.9) }));
  const tip = boneMarker(B[6], [-0.033, 0.219, 0]);
  tip.add(venom);
  const anchors = {
    top: boneMarker(B[5], [-0.15, 0.32, 0]),
    head: boneMarker(B[0], [0.12, 0.06, 0]),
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
      const coil = Math.sin(Math.min(s, 0.5) * Math.PI) * (s < 0.5 ? 1 : 0);
      const snap = smooth((s - 0.35) / 0.65);
      for (let i = 1; i <= 5; i++) B[i].rotation.z = idle * 0.5 + 0.08 * coil - 0.13 * snap;
      B[6].rotation.z = -0.35 * snap + 0.1 * coil;
      B[1].rotation.z += 0.12 * snap;
      // pincers open
      B[7].rotation.y = -0.25 * s;
      B[8].rotation.y = 0.25 * s;
      const drop = 0.4 + 0.9 * smooth((s - 0.4) / 0.6);
      venom.scale.set(drop, drop * (1 + 0.35 * snap), drop);
      venom.position.y = -0.004 * snap;
      (venom.material as THREE.MeshBasicMaterial).color.setRGB(1.2 * (0.5 + s), 4.0 * (0.5 + s) * (1 + 0.15 * Math.sin(t * 9)), 0.9 * (0.5 + s));
    },
  };
}

// ---------------------------------------------------------------------- whale (sperm whale over a carved wave)
function whaleSculpt() {
  const S = new Sculpt().bounds([-0.4, -0.004, -0.13], [0.34, 0.4, 0.13]);
  // the wave pedestal
  S.add(cone([0.02, 0, 0], [-0.01, 0.19, 0], 0.055, 0.03), 1, 0.03);
  S.add(ellipsoid([0.06, 0.12, 0.02], [0.05, 0.03, 0.035]), 1, 0.03);
  S.add(ellipsoid([-0.05, 0.075, -0.015], [0.055, 0.028, 0.04]), 1, 0.03);
  S.add(chain([[0.09, 0.13, 0.025], [0.13, 0.15, 0.03], [0.15, 0.13, 0.03], [0.14, 0.11, 0.025]], [0.022, 0.016, 0.01, 0.006], 0.01), 1, 0.01);
  // head block (spermaceti), trunk, tail stock, flukes
  S.add(box([0.17, 0.27, 0], [0.13, 0.072, 0.058], 0.055), 0, 0.03);
  S.add(ellipsoid([-0.02, 0.262, 0], [0.165, 0.068, 0.06]), 0, 0.05);
  S.add(cone([-0.14, 0.27, 0], [-0.32, 0.292, 0], 0.048, 0.015), 0, 0.04);
  S.add(ellipsoid([-0.355, 0.296, 0.05], [0.036, 0.007, 0.06]), 0, 0.012);
  S.add(ellipsoid([-0.355, 0.296, -0.05], [0.036, 0.007, 0.06]), 0, 0.012);
  // underslung jaw, flippers, dorsal knuckles
  S.add(cone([0.27, 0.205, 0], [0.07, 0.21, 0], 0.011, 0.021), 0, 0.012);
  S.add(ellipsoid([0.07, 0.212, 0.062], [0.034, 0.008, 0.02]), 0, 0.012);
  S.add(ellipsoid([0.07, 0.212, -0.062], [0.034, 0.008, 0.02]), 0, 0.012);
  for (let i = 0; i < 4; i++) S.add(sphere([-0.11 - i * 0.04, 0.322 - i * 0.004, 0], 0.012 - i * 0.002), 0, 0.02);
  S.sub(sphere([0.13, 0.243, 0.06], 0.0065), 0.004);
  S.sub(sphere([0.13, 0.243, -0.06], 0.0065), 0.004);
  return S;
}
function buildWhale(): Built {
  const geo = cached('whale', () => meshSculpt(whaleSculpt(), CELL * 0.85, 1, { aoScale: 0.01 }).geometry);
  const mat = pieceMaterial({ color: 0x0f1d36, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.1, cavity: 0x020408, cavityAmt: 0.6, pat: 'scrimshaw', patScale: 1, patDepth: 0.0008, ink: 0xd9d2c0, inkAmt: 0.8, envMapIntensity: 0.6 });
  mat.u.uBrain.value.set(0.075, 0.262, 0, 0.032);
  mat.u.uBrainCol.value.set(0.6, 1.0, 2.6);
  const body = new THREE.Mesh(geo, mat);
  const fig = new THREE.Group();
  fig.add(body);
  const anchors = {
    top: marker(fig, 0.05, 0.4, 0),
    head: marker(fig, 0.2, 0.28, 0.03),
    brain: marker(fig, 0.075, 0.262, 0),
    weapon: marker(fig, 0.075, 0.262, 0),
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
  const glass = pieceMaterial({ color: 0x2bb3a2, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.5, sheenColor: 0x9ff7e8, cavity: 0x02201c, cavityAmt: 0.3, emit: 0x1fbfa8, envMapIntensity: 0.7 });
  const geo = withAO(cached('bacillus', () => new THREE.CapsuleGeometry(0.0065, 0.018, 4, 10)));
  const inst = new THREE.InstancedMesh(geo, glass, COLONY_N);
  inst.frustumCulled = false;
  // a shallow glass dish on the base
  const dishMat = pieceMaterial({ color: 0x0c1a1a, roughness: 0.08, clearcoat: 1, envMapIntensity: 0.8, cavity: 0x000000, cavityAmt: 0 });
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
  const S = new Sculpt().bounds([-0.14, -0.004, -0.12], [0.14, 0.7, 0.12]);
  S.add(cone([0, 0, 0], [0, 0.28, 0], 0.05, 0.022), 0, 0.02);
  S.add(torus([0, 0.285, 0], 0.03, 0.009), 0, 0.01);
  S.add(cone([0, 0.28, 0], [0, 0.34, 0], 0.022, 0.03), 0, 0.02);
  // brick-shaped virion with knobbly surface tubules
  const brick = box([0, 0.48, 0], [0.105, 0.135, 0.085], 0.07);
  S.add(
    displace(brick, (x, y, z) => {
      const n = vnoise3(x * 55, y * 55, z * 55);
      const n2 = vnoise3(x * 120 + 3, y * 120, z * 120);
      return -0.006 * Math.abs(Math.sin(n * 9)) - 0.002 * n2;
    }),
    0,
    0.02,
  );
  return S;
}
function buildSmallpox(): Built {
  const geo = cached('virion', () => meshSculpt(virionSculpt(), CELL * 0.75, 1, { aoScale: 0.008 }).geometry);
  const mat = pieceMaterial({ color: 0xa8842e, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: 0xffe08a, cavity: 0x2a1a04, cavityAmt: 0.8, pat: 'pocks', patScale: 1, patDepth: 0.003, ink: 0x3a2405, inkAmt: 0.4, emit: 0xffb43c, envMapIntensity: 0.45 });
  const body = new THREE.Mesh(geo, mat);
  const fig = new THREE.Group();
  fig.add(body);
  const anchors = {
    top: marker(fig, 0, 0.7, 0),
    head: marker(fig, 0, 0.5, 0.09),
    brain: marker(fig, 0, 0.48, 0),
    weapon: marker(fig, 0, 0.48, 0),
    center: marker(fig, 0, 0.4, 0),
  };
  return {
    fig,
    height: 0.62,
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
  const mat = pieceMaterial({ color: 0x6b4126, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25, cavity: 0x140904, cavityAmt: 0.8, pat: 'fur', patDepth: 0.0012, envMapIntensity: 0.4 });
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
  const enamel = pieceMaterial({ color: 0xf1ede4, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, cavity: 0x3a3a3a, cavityAmt: 0.3, pat: 'saturn', patDepth: 0.0003, ink: 0x0a0a0c, inkAmt: 1, envMapIntensity: 0.55 });
  const metal = pieceMaterial({ color: 0x44464c, roughness: 0.35, metalness: 1, envMapIntensity: 0.7 });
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
      flameMat.uniforms.uAmt.value = amt;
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
  for (let k = 0; k < 4; k++) grow(V(0, 0.01, 0), V(Math.cos(k * 1.57) * 0.4, 1, Math.sin(k * 1.57) * 0.4).normalize(), k * 0.03, 0, 0.0042);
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
    uniforms: { uGrow: { value: 1 }, uCol: { value: blue.clone().multiplyScalar(3.2) }, uT: { value: 0 } },
    vertexShader: /* glsl */ `attribute float birth; varying float vB; varying vec3 vN; varying vec3 vV; void main(){ vB = birth; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uGrow, uT; uniform vec3 uCol; varying float vB; varying vec3 vN; varying vec3 vV;
      void main(){
        if(vB > uGrow) discard;
        float front = exp(-(uGrow - vB) * 14.0);
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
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
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        // LED rows along the front edge of each shelf
        vec2 g = vec2(vP.x * 90.0, vP.z * 90.0);
        float led = step(0.82, fract(g.x)) * step(0.0, 1.0);
        float blink = step(0.55, h(floor(g) + floor(uT * 3.0)));
        vec3 c = uCol * (0.12 + 0.9 * f) + uCol * led * blink * 0.0;
        gl_FragColor = vec4(c * uAmt, 1.0);
      }`,
  });
  const postMat = new THREE.MeshBasicMaterial({ color: blue.clone().multiplyScalar(2.2) });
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
  const postGeo = cached('ai-post', () => new THREE.BoxGeometry(0.008, 1, 0.008).translate(0, 0.5, 0));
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
          leds.setColorAt(k, c.copy(blue).multiplyScalar(on ? 4.0 : 0.35));
          k++;
        }
      leds.instanceMatrix.needsUpdate = true;
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
      core.scale.setScalar(0.6 + 0.4 * (1 - g) + 0.08 * Math.sin(t * 3));
      (core.material as THREE.MeshBasicMaterial).color.copy(blue).multiplyScalar(2 + 3 * (1 - g * 0.6));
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

const BUILD: Record<PieceKind, () => Built> = {
  ape: buildApe,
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
  }

  /** world-space position of an anchor (after the last update and the group's transform) */
  anchor(name: AnchorName): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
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
