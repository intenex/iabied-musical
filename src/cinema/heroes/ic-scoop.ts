import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { IC } from '../songs/icecream/palette.ts';
import { SCOOP } from '../songs/icecream/copy.ts';

/**
 * THE ICE CREAM (No. 05 "Ice Cream", builder A). Food-commercial scoops,
 * waffle cones, towers that land and squash, pint tubs, a melted bowl, and
 * the AI's scoop: glowing Cherenkov blue (the only blue ice cream in the film).
 *
 * Real meshes (they composite with everything and take every light): a
 * displaced icosphere per scoop with the ridged, torn lip a scoop leaves, the
 * curl seam and drag folds; a physical material with procedural flavour
 * (mint chips, vanilla-bean specks, strawberry ribbons and fruit), creamy
 * micro-bump, wet clearcoat, sheen, and a translucent rim (fake subsurface)
 * that glows when lit from behind. Drips run down from the lip and catch light.
 *
 * Units: a scoop of radius 1 (scale the group; a real scoop is ~0.035 m).
 * Every Scoop/Cone/Tower group has its origin at its SEAT (where it sits),
 * +y up. ALWAYS pass `env: cin.envMap` (three r186 env override).
 *
 * ---------------------------------------------------------------- API
 *   await scoopReady()                         fonts for tub labels (call in setup)
 *   initAreaLights()                           once, before using THREE.RectAreaLight (soft boxes)
 *   FLAVOURS / FLAVOUR_COLOR[f]                'strawberry' | 'mint' | 'vanilla' | 'chocolate' | 'ai'
 *
 *   new Scoop({ flavour, seed?, drips?: 0..6, env })
 *     .group (origin = seat, the scoop's bottom centre), .height (seat → top, radius units)
 *     .set({ pos?, scale?, rotY?, tilt?, squash?: 1 rest / <1 squashed, drip?: 0..1 run length,
 *            melt?: 0..1 (gloss + sag), glow?: 0..1 (AI: the glow; others: a light kiss), frost?: 0..1 (rime + glints on the ridges),
 *            rimDir?: world dir to the back light (translucent rim), time?, visible? })
 *   new Cone({ env, height?: 2.6, rim?: 0.86 })     waffle cone with real relief; .group origin = rim centre (top)
 *     .setWarm(k)  a faint warm self-light (0..1): keeps it golden waffle under coloured light (the AI's blue)
 *   new Cherry({ env })   .set({ pos, scale, squash })
 *   new Tower({ flavours: Flavour[], cone?: true, cherry?: true, seed?, drips?, env })
 *     .pose(t, { lands: number[] (one landing time per scoop), cherryAt?, drop?: height they fall from,
 *                fall?: fall duration, dripAfter?: s after landing before drips run, melt?, glow?: number[], frost?,
 *                rimDir? }) → { kick }  (kick = landing impulse 0..1 for camera shake)
 *     .seat(k)   local seat position of scoop k (k = scoops.length → the top)
 *   new Tub({ flavour, label?, env })  a pint tub; .set({ pos, scale, rotY, lid?: 0..1 lifted })
 *   new TubField({ count, env, labels? })  instanced tubs for shelves; .place(i, matrix, flavourIndex); .commit()
 *   new MeltBowl({ flavour, env, bowl?: colour })  .set({ level?: 0..1, t, lump?: 0..1, frozen?: 0..1 })  the melted puddle in a bowl
 *     (frozen 1 = the same serving still frozen: one perfect scoop in the bowl, no puddle; frost: rime on it)
 *
 * Default strings (tub labels) come from copy.ts › SCOOP.
 */

export type Flavour = 'strawberry' | 'mint' | 'vanilla' | 'chocolate' | 'ai';
export const FLAVOURS: Flavour[] = ['strawberry', 'mint', 'vanilla', 'chocolate', 'ai'];
const FID: Record<Flavour, number> = { strawberry: 0, mint: 1, vanilla: 2, chocolate: 3, ai: 4 };
/** base albedo (sRGB) per flavour */
export const FLAVOUR_COLOR: Record<Flavour, string> = {
  strawberry: '#F493B6',
  mint: '#A2E9CB',
  vanilla: '#F4E1B4',
  chocolate: '#5E3221',
  ai: '#1A2C5E',
};
/** the colour light picks up inside the cream (the subsurface tint) */
const SSS_COLOR: Record<Flavour, string> = {
  strawberry: '#FF4F8E',
  mint: '#3FE0A6',
  vanilla: '#FFC46B',
  chocolate: '#B5542A',
  ai: IC.cherenkov,
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const h3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function vn3(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h3(ix, iy, iz), h3(ix + 1, iy, iz), ux), l(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), ux), uy),
    l(l(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), ux), l(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), ux), uy),
    uz,
  );
}
const fbm = (x: number, y: number, z: number, o = 4) => {
  let a = 0.5, s = 0;
  for (let i = 0; i < o; i++) {
    s += a * vn3(x, y, z);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 3.7;
    z = z * 2.03 + 9.2;
    a *= 0.5;
  }
  return s;
};

let readyP: Promise<void> | null = null;
export function scoopReady() {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(['900 100px "Big Shoulders Display"', '500 40px "Martian Mono"', 'italic 500 60px "Fraunces"'].map((f) => document.fonts.load(f)));
  })();
  return readyP;
}

let areaInit = false;
/** RectAreaLight support (LTC tables); idempotent */
export function initAreaLights() {
  if (areaInit) return;
  RectAreaLightUniformsLib.init();
  areaInit = true;
}

// ---------------------------------------------------------------- scoop geometry
/** where the lip (the torn ring the scoop leaves) sits, as a unit-sphere y */
const LIP_Y = -0.48;
/** the seat: the scoop's flattened bottom, unit-sphere y */
const SEAT_Y = -0.8;
const SQUASH_Y = 0.93;

const geoCache = new Map<number, THREE.BufferGeometry>();
function scoopGeometry(seed: number) {
  const hit = geoCache.get(seed);
  if (hit) return hit;
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 72);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const s = seed * 13.17;
  // the curl seam: a tilted plane through the ball where the scooped sheet overlaps itself
  const sa = hash(seed + 1) * Math.PI * 2;
  const seamN = new THREE.Vector3(Math.cos(sa) * 0.8, 0.45, Math.sin(sa) * 0.8).normalize();
  // drag folds run across one axis (the direction the scoop was pulled)
  const fa = sa + 1.3;
  const foldD = new THREE.Vector3(Math.cos(fa), 0.25, Math.sin(fa)).normalize();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const x = v.x, y = v.y, z = v.z;
    const th = Math.atan2(z, x);
    let r = 1;
    // broad lumpiness (no two scoops alike)
    r += 0.045 * (fbm(x * 1.6 + s, y * 1.6, z * 1.6, 3) - 0.5);
    // drag folds: soft ridges across the top, fading toward the lip
    const fd = x * foldD.x + y * foldD.y + z * foldD.z;
    const warp = 1.8 * fbm(x * 2.2 + s, y * 2.2 + 5, z * 2.2, 3);
    const fold = Math.sin(fd * 15 + warp * 3.1);
    const ridge = 1 - Math.abs(fold);
    r += 0.016 * (ridge * ridge - 0.4) * seg(y, -0.25, 0.4);
    // the curl seam: a step with a crease (one layer of cream lying over the next)
    const sd = x * seamN.x + y * seamN.y + z * seamN.z;
    const sm = seg(y, -0.35, -0.05) * (1 - seg(y, 0.85, 0.98));
    r += sm * (0.022 * (1 / (1 + Math.exp(-sd / 0.018))) - 0.02 * Math.exp(-((sd + 0.01) * (sd + 0.01)) / 0.0005));
    // the lip: a ragged, torn ring bulging out just below the equator
    const ly = (y - LIP_Y) / 0.1;
    const lipBand = Math.exp(-ly * ly);
    const jag = fbm(Math.cos(th) * 3.1 + s, Math.sin(th) * 3.1, y * 6, 3);
    const teeth = Math.pow(Math.abs(Math.sin(th * 9 + jag * 6)), 0.6);
    r += lipBand * (0.038 + 0.026 * jag + 0.022 * teeth * (0.5 + jag));
    // torn shreds under the lip
    const under = Math.exp(-(((y - LIP_Y + 0.12) / 0.07) ** 2));
    r += under * 0.03 * (fbm(Math.cos(th) * 9 + s, Math.sin(th) * 9, y * 14, 2) - 0.45);
    // below the lip the ball tucks into the cone
    r *= 1 - 0.2 * seg(y, LIP_Y - 0.08, SEAT_Y);
    // fine cream grain
    r += 0.006 * (fbm(x * 9 + s, y * 9, z * 9, 2) - 0.5);
    let px = x * r, py = y * r * SQUASH_Y, pz = z * r;
    // the seat: flatten the bottom where it sits
    const seatY = SEAT_Y * SQUASH_Y;
    if (py < seatY) {
      const k = seatY - py;
      py = seatY - k * 0.08;
      px *= 1 - 0.25 * Math.min(1, k * 2);
      pz *= 1 - 0.25 * Math.min(1, k * 2);
    }
    p.setXYZ(i, px, py - seatY, pz);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  geoCache.set(seed, g);
  return g;
}
/** seat → top height of the scoop geometry (radius units) */
export const SCOOP_HEIGHT = (1 - SEAT_Y) * SQUASH_Y + 0.02;
/** radius of the lip ring (where drips start) */
const LIP_R = 1.06;
const LIP_H = (LIP_Y - SEAT_Y) * SQUASH_Y;

// ---------------------------------------------------------------- scoop material
// Look (sweep 10): the scoop's skin. Recipes: songs/icecream/EDIT.md "Look: the ice cream".
export const SCOOP_LOOK = {
  bump: 0.07, // relief of the drag lines and the crumb (a slope in the scoop's own units: the same at every size)
  drag: 0.55, // depth of the spade's drag lines (0 = a smooth ball)
  dragFreq: 7.5, // drag lines per unit of the scoop's radius
  crumb: 0.5, // depth of the torn, crumbly patches between the clean drags
  matte: 0.62, // roughness of the frosty body
  gloss: 0.13, // roughness of the melting film (the skirt under the lip, the softened patches)
  meltFrom: -0.3, // object y where the melting film starts (the lip is at -0.45)...
  meltFull: -0.5, // ...and where it's whole
  rime: 0.28, // pale frost on the ridge tops when a shot asks for no `frost` (0..1)
  occl: 0.2, // how much the grooves darken
  through: 1.35, // light passing through the thin edges (x the old rim)
  // the wet highlight (sweep 10 round 6): the key mirrored in the melt film, when a shot passes `wetHi` and `keyDir`
  wetBody: 0.4, // the thin glaze on the frosty body, against 1 on the melting skirt and the softened hollows (0 = skirt only)
  glint: 6, // the tight glint's brightness...
  glintPow: 220, // ...and how tight it is (higher = smaller)
  box: 0.75, // the soft box's broad sheen round the glint...
  boxPow: 34, // ...and how wide it is (lower = wider)
};
const glf = (x: number) => x.toFixed(4);
const SCOOP_PARS = /* glsl */ `
  uniform float uFlavour, uTime, uMelt, uGlow, uSeed, uSSSAmt, uBump, uFrost, uWet, uWetHi;
  varying float vScl;
  uniform vec3 uSSS, uRimDir, uKeyDir;
  varying vec3 vObj;
  ${NOISE}
  // cellular: distance to nearest feature point, and its id
  vec2 cell3(vec3 p){
    vec3 i = floor(p), f = fract(p); float d = 9.0; float id = 0.0;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
      vec3 o = vec3(float(x), float(y), float(z));
      vec3 h = vec3(hash13(i+o), hash13(i+o+7.1), hash13(i+o+13.7));
      vec3 r = o + h - f; float dd = dot(r, r);
      if(dd < d){ d = dd; id = hash13(i+o+3.3); }
    }
    return vec2(sqrt(d), id);
  }
  // the cream's height field (micro relief) and its inclusions, in object space
  // the way the spade rolled this scoop: its drag lines run around this axis (one per seed)
  vec3 dragAxis(){ float a = uSeed*2.4 + 0.6; return normalize(vec3(cos(a)*0.55, 0.62, sin(a)*0.55)); }
  // long ridges along the drag: ridged noise stretched around the roll axis (no repeat, so no moire)
  float dragN(vec3 p, float f){
    vec3 a = dragAxis(); vec3 b1 = normalize(cross(a, vec3(0.0, 1.0, 0.0))); vec3 b2 = cross(a, b1);
    float s = dot(p, a) + 0.09*vnoise(p*3.1 + 4.0);
    float n = vnoise(vec3(s*f, dot(p, b1)*f*0.12, dot(p, b2)*f*0.12));
    return 1.0 - abs(2.0*n - 1.0);
  }
  float creamH(vec3 p){
    // 1. soft folds (cream, not plaster)
    float h = vnoise(p*5.0)*0.4;
    // 2. the spade's drag lines, where it cut cleanly; they fade out before they get finer than a pixel
    float band = smoothstep(0.3, 0.62, vnoise(p*1.9 + 9.0));
    float px = fwidth(dot(p, dragAxis())) * ${glf(SCOOP_LOOK.dragFreq)};
    float d1 = mix(0.5, dragN(p, ${glf(SCOOP_LOOK.dragFreq)}), smoothstep(0.9, 0.25, px));
    float d2 = mix(0.5, dragN(p + 7.0, ${glf(SCOOP_LOOK.dragFreq * 2.6)}), smoothstep(0.9, 0.25, px*2.6));
    h += (d1*0.68 + d2*0.32) * ${glf(SCOOP_LOOK.drag)} * mix(0.4, 1.0, band);
    // 3. torn, crumbly cream where the spade pulled it apart
    float t1 = 1.0 - abs(2.0*vnoise(p*13.0 + 1.0) - 1.0);
    float t2 = abs(2.0*vnoise(p*29.0 + 2.0) - 1.0);
    h += (t1*0.6 + t2*0.4) * ${glf(SCOOP_LOOK.crumb)} * (1.0 - band) * smoothstep(1.2, 0.3, px*1.7);
    // 4. ice-crystal grain
    h += vnoise(p*64.0) * 0.1 * smoothstep(0.9, 0.2, px*8.0);
    return h;
  }
`;

function scoopMaterial(flavour: Flavour, seed: number, env?: THREE.Texture) {
  const ai = flavour === 'ai';
  const m = new THREE.MeshPhysicalMaterial({
    color: FLAVOUR_COLOR[flavour],
    roughness: flavour === 'chocolate' ? 0.28 : 0.34,
    metalness: 0,
    clearcoat: ai ? 0.9 : 0.7,
    clearcoatRoughness: 0.12,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(FLAVOUR_COLOR[flavour]).lerp(new THREE.Color('#ffffff'), 0.5),
    envMapIntensity: 0.24,
  });
  if (env) m.envMap = env;
  const u = {
    uFlavour: { value: FID[flavour] },
    uTime: { value: 0 },
    uMelt: { value: 0 },
    uGlow: { value: 0 },
    uSeed: { value: seed },
    uSSS: { value: new THREE.Color(SSS_COLOR[flavour]) },
    uSSSAmt: { value: ai ? 1.0 : 0.38 },
    uBump: { value: 1 },
    uFrost: { value: 0 },
    uWet: { value: 0 },
    uRimDir: { value: new THREE.Vector3(0.3, 0.5, -1).normalize() },
    uWetHi: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(-0.55, 0.42, -0.4).normalize() },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying float vScl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nvScl = length(modelMatrix[0].xyz);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${SCOOP_PARS}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        vec3 P = vObj + vec3(uSeed*3.1, 0.0, uSeed*1.7);
        float incl = 0.0; // 1 where an inclusion (chip, bean, fruit) sits: glossier, raised
        if (uFlavour < 0.5) {
          // strawberry: deeper ribbons of fruit swirled through, and little fruit pieces
          float rib = fbm3(P*vec3(2.2, 4.5, 2.2) + vec3(0.0, fbm3(P*1.5)*2.0, 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.36, 0.55), smoothstep(0.55, 0.75, rib)*0.55);
          vec2 c = cell3(P*5.5);
          float fruit = smoothstep(0.30, 0.18, c.x) * step(0.72, c.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.12, 0.26), fruit*0.85);
          // seeds in the fruit
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.85, 0.5), fruit * step(0.93, vnoise(P*70.0)));
          incl = fruit;
        } else if (uFlavour < 1.5) {
          // mint chip: shards of dark chocolate, flat and angular
          vec2 c = cell3(P*vec3(2.6, 4.2, 2.6));
          float chip = smoothstep(0.3, 0.22, c.x + 0.1*vnoise(P*24.0)) * step(0.42, c.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.07, 0.05), chip);
          incl = chip;
        } else if (uFlavour < 2.5) {
          // vanilla bean: sparse black specks, a warm ripple of richer cream
          float sp = step(0.86, vnoise(P*110.0)) * step(0.5, vnoise(P*9.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.08, 0.05), sp*0.9);
          diffuseColor.rgb *= 0.94 + 0.1*fbm3(P*3.0);
        } else if (uFlavour < 3.5) {
          // chocolate: rich, a touch of variation
          diffuseColor.rgb *= 0.85 + 0.25*fbm3(P*4.0);
        } else {
          // the AI's scoop: a pale Cherenkov-blue cream (it reads as ice cream; the glow comes from inside)
          diffuseColor.rgb = mix(vec3(0.34, 0.5, 0.95), vec3(0.62, 0.74, 1.0), fbm3(P*2.2));
        }
        float inclusion = incl;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        float cH = creamH(P);
        float cN = clamp(cH * 0.9, 0.0, 1.0);
        // where the cream is wet: the melting skirt under the lip, softened patches in the hollows, anything melted
        float skirt = smoothstep(${glf(SCOOP_LOOK.meltFrom)}, ${glf(SCOOP_LOOK.meltFull)}, vObj.y + 0.07*(vnoise(P*5.0 + 2.0) - 0.5));
        float wet = max(max(skirt, uMelt), uWet);
        wet = max(wet, 0.65 * smoothstep(0.55, 0.8, vnoise(P*4.0 + 11.0)) * smoothstep(0.7, 0.3, cN));
        // a frosty matte body, a glossy melting film
        roughnessFactor = mix(roughnessFactor * ${glf(SCOOP_LOOK.matte / 0.34)}, ${glf(SCOOP_LOOK.gloss)}, wet);
        roughnessFactor = mix(roughnessFactor, 0.2, inclusion*0.7);
        // wet cream is deeper in colour; the grooves hold shade
        diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(1.22)), wet*0.6);
        diffuseColor.rgb *= mix(1.0, mix(${glf(1 - SCOOP_LOOK.occl)}, 1.04, smoothstep(0.15, 0.7, cN)), clamp(uBump, 0.0, 1.0) * (1.0 - wet*0.6));
        // frost: a pale bloom on the dry ridge tops always; fine grains of rime when the shot asks for frost
        float rimeFine = uFrost * smoothstep(0.55, 0.75, cN) * smoothstep(0.62, 0.86, vnoise(P*110.0));
        float rimeSoft = ${glf(SCOOP_LOOK.rime)} * smoothstep(0.5, 0.95, cN) * (1.0 - wet) * clamp(uBump, 0.0, 1.0);
        float rime = max(rimeFine, rimeSoft * 0.6);
        roughnessFactor = mix(roughnessFactor, 0.7, rime);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 1.0), rime * 0.85);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        {
          // procedural bump (screen-space derivatives of the cream's height field)
          float H = (cH * mix(1.0, 0.25, max(uMelt, uWet)) * mix(1.0, 0.45, skirt) + inclusion * 0.35) * uBump;
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dhx = dFdx(H), dhy = dFdy(H);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - ${glf(SCOOP_LOOK.bump)} * vScl * grad);
          // no sparkle: where the relief turns faster than a pixel, the highlight widens
          roughnessFactor = min(1.0, roughnessFactor + 0.3 * smoothstep(0.15, 0.9, length(fwidth(normal))));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vViewPosition);
          float nv = clamp(dot(normal, V), 0.0, 1.0);
          vec3 Lr = normalize((viewMatrix * vec4(uRimDir, 0.0)).xyz);
          // light passing through the thin edges when it comes from behind (the cream glows at the rim)
          float back = pow(clamp(dot(-V, Lr), 0.0, 1.0), 2.0);
          float edge = pow(1.0 - nv, 2.2);
          vec3 sss = uSSS * uSSSAmt * (0.035 + ${glf(SCOOP_LOOK.through)} * (edge * (0.12 + 0.9 * back) + 0.08 * back * (1.0 - nv)));
          totalEmissiveRadiance += sss * (1.0 - inclusion*0.8);
          if (uWetHi > 0.0) {
            // the wet highlight: the key mirrored in the melt film. Whole on the skirt and the softened hollows, a thin
            // glaze on the body, none on rime; the relief breaks it into streaks along the drag lines, and where the
            // relief is finer than a pixel the tight glint goes (no sparkle)
            vec3 Kv = normalize((viewMatrix * vec4(uKeyDir, 0.0)).xyz);
            float nh = clamp(dot(normal, normalize(Kv + V)), 0.0, 1.0);
            float film = max(wet, ${glf(SCOOP_LOOK.wetBody)}) * (1.0 - rime);
            float calm = smoothstep(0.9, 0.2, length(fwidth(normal)));
            totalEmissiveRadiance += vec3(1.0, 0.985, 0.96) * uWetHi * film * (${glf(SCOOP_LOOK.glint)} * pow(nh, ${glf(SCOOP_LOOK.glintPow)}) * calm + ${glf(SCOOP_LOOK.box)} * pow(nh, ${glf(SCOOP_LOOK.boxPow)}));
          }
          // frost glints: tiny crystals that catch the light
          float gl = step(0.985, hash13(floor(P * 140.0))) * smoothstep(0.52, 0.78, cN);
          totalEmissiveRadiance += vec3(1.0) * gl * uFrost * 1.4 * (0.4 + 0.6 * back + 0.5 * nv);
          if (uFlavour > 3.5) {
            // the AI's ice cream: a glow from inside the cream, brightest through its thin edges,
            // slowly breathing (no surface pattern: we can't read what's in it)
            float breathe = 0.85 + 0.15 * sin(uTime * 2.2 + fbm3(P*1.4) * 4.0);
            vec3 ck = vec3(0.24, 0.48, 1.0);
            totalEmissiveRadiance += ck * uGlow * breathe * (0.35 + 1.6 * edge + 0.25 * fbm3(P*1.8 + vec3(0.0, -uTime*0.2, 0.0)));
            totalEmissiveRadiance += vec3(0.75, 0.88, 1.0) * uGlow * pow(edge, 3.0) * 0.9;
          } else {
            totalEmissiveRadiance += diffuseColor.rgb * uGlow * 0.25;
          }
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        /* glsl */ `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          // the lacquer is the melt film: none on the frosty body
          material.clearcoat *= mix(0.08, 1.0, wet);
        #endif`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- drips
const DRIP_VERT = /* glsl */ `
  attribute float aS; attribute vec2 aOff;
  uniform float uLen, uR0, uR1, uDrop, uSeed;
  varying vec3 vObj;
  // a drip: runs down to uLen (0..1 of uDrop), thins, then swells into a bead at the tip
  vec3 dripPos(float s, vec2 off){
    float tip = max(uLen, 0.001);
    float sc = min(s, tip);
    float r = mix(uR0, uR1, sqrt(sc / max(tip, 0.05)));
    float bead = uR1 * (1.0 + 0.9 * smoothstep(0.05, 0.4, tip));
    r = mix(r, bead, smoothstep(tip - 0.12, tip, sc));
    float wob = sin(sc * 9.0 + uSeed) * 0.015 * uDrop;
    // it runs down and in: off the lip onto the surface below, then along its slope (+z is outward)
    float inward = 0.19 * (1.0 - exp(-sc * uDrop * 9.0)) + sc * uDrop * 0.3;
    vec3 c = vec3(wob, -sc * uDrop, -inward);
    if (s > tip) {
      // round end cap
      float a = clamp((s - tip) / 0.06, 0.0, 1.0) * 1.5708;
      return c + vec3(off * bead * cos(a), 0.0).xzy * vec3(1.0, 0.0, 1.0) + vec3(0.0, -bead * sin(a), 0.0);
    }
    return c + vec3(off.x * r, 0.0, off.y * r * 0.75);
  }
`;
function dripGeometry() {
  // a tube along -y in rings; aS = ring parameter (0 root → 1 end + cap rings), aOff = ring direction
  const R = 14;
  const N = 48;
  const CAP = 6;
  const pos: number[] = [];
  const S: number[] = [];
  const O: number[] = [];
  const idx: number[] = [];
  const rows = N + CAP;
  for (let j = 0; j <= rows; j++) {
    const s = j <= N ? j / N : 1 + ((j - N) / CAP) * 0.06;
    for (let i = 0; i <= R; i++) {
      const a = (i / R) * Math.PI * 2;
      pos.push(0, 0, 0);
      S.push(s);
      O.push(Math.cos(a), Math.sin(a));
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < R; i++) {
      const a = j * (R + 1) + i;
      const b = a + R + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aOff', new THREE.Float32BufferAttribute(O, 2));
  g.setIndex(idx);
  return g;
}
let dripGeo: THREE.BufferGeometry | null = null;

function dripMaterial(base: THREE.MeshPhysicalMaterial, seed: number) {
  const m = base.clone();
  // fresh uniform objects (the drip must not share the scoop's)
  const own: Record<string, THREE.IUniform> = {};
  for (const [k, v] of Object.entries(base.userData.u as Record<string, THREE.IUniform>)) own[k] = { value: v.value?.clone ? v.value.clone() : v.value };
  const u = { ...own, uLen: { value: 0 }, uR0: { value: 0.07 }, uR1: { value: 0.032 }, uDrop: { value: 0.9 }, uDripSeed: { value: seed } };
  m.userData.u = u;
  const orig = base.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    orig.call(m, sh, r);
    Object.assign(sh.uniforms, u, { uSeed: u.uDripSeed });
    sh.vertexShader = sh.vertexShader
      .replace('varying vec3 vObj;', DRIP_VERT)
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        vec3 dpP = dripPos(aS, aOff);
        vec3 dpA = dripPos(aS + 0.01, aOff);
        float ang = 0.05;
        vec2 o2 = vec2(aOff.x*cos(ang) - aOff.y*sin(ang), aOff.x*sin(ang) + aOff.y*cos(ang));
        vec3 dpB = dripPos(aS, o2);
        vec3 objectNormal = normalize(cross(dpB - dpP, dpA - dpP));
        if (dot(objectNormal, vec3(aOff.x, 0.0, aOff.y)) < 0.0 && aS < 0.99) objectNormal = -objectNormal;`,
      )
      .replace('#include <begin_vertex>\nvObj = position;', 'vec3 transformed = dpP; vObj = dpP;');
  };
  m.customProgramCacheKey = () => 'icdrip';
  return m;
}

// ---------------------------------------------------------------- Scoop
export interface ScoopOpts {
  flavour: Flavour;
  seed?: number;
  /** number of drips around the lip (0..6) */
  drips?: number;
  env?: THREE.Texture;
}
export interface ScoopPose {
  pos?: THREE.Vector3Like;
  scale?: number;
  rotY?: number;
  /** lean (radians, about x) */
  tilt?: number;
  /** vertical squash: 1 rest, <1 squashed (volume kept: it widens) */
  squash?: number;
  /** 0..1 how far the drips have run */
  drip?: number;
  melt?: number;
  glow?: number;
  frost?: number;
  rimDir?: THREE.Vector3Like;
  /** 0..1 the wet highlight on the melt film (SCOOP_LOOK.glint, box), from the key at `keyDir` (world, toward the light) */
  wetHi?: number;
  keyDir?: THREE.Vector3Like;
  time?: number;
  visible?: boolean;
}

export class Scoop {
  readonly group = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  readonly flavour: Flavour;
  readonly height = SCOOP_HEIGHT;
  private drips: { mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; delay: number; len: number }[] = [];
  private inner = new THREE.Group();
  constructor(o: ScoopOpts) {
    this.flavour = o.flavour;
    const seed = o.seed ?? 1;
    this.mat = scoopMaterial(o.flavour, seed, o.env);
    this.body = new THREE.Mesh(scoopGeometry(seed % 8), this.mat);
    this.body.rotation.y = hash(seed * 3.3) * Math.PI * 2;
    this.inner.add(this.body);
    dripGeo ??= dripGeometry();
    const n = Math.min(6, o.drips ?? 0);
    for (let i = 0; i < n; i++) {
      const mat = dripMaterial(this.mat, seed * 7 + i);
      const mesh = new THREE.Mesh(dripGeo, mat);
      mesh.frustumCulled = false;
      const a = (i / Math.max(1, n)) * Math.PI * 2 + hash(seed + i * 5.1) * 1.2;
      // start on the lip, lean along the cone's slope (inward as it falls)
      mesh.position.set(Math.cos(a) * LIP_R * 0.97, LIP_H, Math.sin(a) * LIP_R * 0.97);
      mesh.rotation.set(0, -a + Math.PI / 2, 0);
      const u = mat.userData.u;
      u.uDrop.value = 0.8 + hash(seed + i * 2.7) * 1.1;
      u.uR0.value = 0.1 + hash(seed + i) * 0.04;
      u.uR1.value = 0.05 + hash(seed + i * 9.1) * 0.025;
      this.drips.push({ mesh, mat, delay: hash(seed + i * 3.9) * 0.35, len: 0.55 + hash(seed + i * 1.3) * 0.45 });
      this.inner.add(mesh);
    }
    this.group.add(this.inner);
  }
  set(p: ScoopPose) {
    const g = this.group;
    g.visible = p.visible ?? true;
    if (p.pos) g.position.set(p.pos.x, p.pos.y, p.pos.z);
    g.scale.setScalar(p.scale ?? 1);
    g.rotation.set(p.tilt ?? 0, p.rotY ?? 0, 0);
    const sq = p.squash ?? 1;
    const w = 1 / Math.sqrt(Math.max(0.2, sq));
    const melt = p.melt ?? 0;
    // melting sags it down and out
    this.inner.scale.set(w * (1 + 0.06 * melt), sq * (1 - 0.12 * melt), w * (1 + 0.06 * melt));
    const u = this.mat.userData.u;
    u.uMelt.value = melt;
    u.uGlow.value = p.glow ?? 0;
    u.uFrost.value = p.frost ?? 0;
    u.uTime.value = p.time ?? 0;
    if (p.rimDir) u.uRimDir.value.set(p.rimDir.x, p.rimDir.y, p.rimDir.z).normalize();
    u.uWetHi.value = p.wetHi ?? 0;
    if (p.keyDir) u.uKeyDir.value.set(p.keyDir.x, p.keyDir.y, p.keyDir.z).normalize();
    const d = p.drip ?? 0;
    for (const dr of this.drips) {
      const du = dr.mat.userData.u;
      du.uLen.value = clamp01((d - dr.delay) / (1 - dr.delay)) * dr.len;
      du.uMelt.value = Math.max(0.6, melt);
      du.uGlow.value = p.glow ?? 0;
      du.uTime.value = p.time ?? 0;
      du.uRimDir.value.copy(u.uRimDir.value);
      dr.mesh.visible = du.uLen.value > 0.004;
    }
  }
}

// ---------------------------------------------------------------- waffle cone
// Look (sweep 10): the baked waffle. Recipes: songs/icecream/EDIT.md "Look: the waffle cone".
export const CONE_LOOK = {
  gold: [0.86, 0.58, 0.27], // the baked colour
  toasted: [0.56, 0.3, 0.11], // the blotches the iron toasted darker
  toast: 0.75, // how far the blotches go to `toasted` (0 = an even gold)
  ridgeToast: 0.1, // the ridge crests, a touch more toasted (it was a printed dark line at ~0.45)
  pocketShade: 0.4, // shade deepening into each pocket
  pores: 0.16, // the batter's pores and caramel flecks
  sugar: 0.2, // clearcoat: the sheen of baked sugar
  relief: 0.006, // the shaded relief added on top of the modelled pockets
};
const CONE_PARS = /* glsl */ `
  varying vec2 vSheet; uniform float uCell;
  ${NOISE}
  // 1 in the middle of a waffle pocket, 0 on the ridges (a round dimple, not a flat-floored frame)
  float waffle(vec2 s){
    vec2 q = vec2(s.x + s.y, s.x - s.y) / uCell;
    vec2 f = abs(fract(q) - 0.5);
    float rx = smoothstep(0.45, 0.13, f.x);
    float ry = smoothstep(0.45, 0.13, f.y);
    return rx * ry;
  }
`;

export class Cone {
  readonly group = new THREE.Group();
  readonly height: number;
  readonly rim: number;
  private mat!: THREE.MeshPhysicalMaterial;
  constructor(o: { env?: THREE.Texture; height?: number; rim?: number } = {}) {
    const H = (this.height = o.height ?? 2.6);
    const R = (this.rim = o.rim ?? 0.86);
    const slant = Math.hypot(H, R);
    const cell = 0.2;
    const NA = 220;
    const NV = 160;
    const pos: number[] = [];
    const sheet: number[] = [];
    const idx: number[] = [];
    const pocket = (sx: number, sy: number) => {
      const qx = (sx + sy) / cell;
      const qy = (sx - sy) / cell;
      const fx = Math.abs(qx - Math.floor(qx) - 0.5);
      const fy = Math.abs(qy - Math.floor(qy) - 0.5);
      const sm = (a: number, b: number, x: number) => {
        const t = clamp01((x - a) / (b - a));
        return t * t * (3 - 2 * t);
      };
      return sm(0.36, 0.25, fx) * sm(0.36, 0.25, fy);
    };
    // the body (tip → rim), then the rolled lip: the same sheet curls out and over (one piece, one texture)
    const ROLL = 26;
    const lipR = 0.05;
    const rows = NV + ROLL;
    for (let j = 0; j <= rows; j++) {
      let rr: number;
      let y: number;
      let rho: number;
      let dScale: number;
      if (j <= NV) {
        const v = j / NV; // 0 tip → 1 rim
        rho = v * slant;
        rr = v * R;
        y = -H + v * H;
        dScale = Math.min(1, v * 6);
      } else {
        // a half-turn roll: up from the rim, over the top, and down the outside
        const k = (j - NV) / ROLL;
        const a = Math.PI * (1 - k * 1.15);
        rr = R + lipR + lipR * Math.cos(a);
        y = lipR * Math.sin(a) * 1.1;
        rho = slant + k * Math.PI * lipR * 1.15;
        dScale = 0.45;
      }
      for (let i = 0; i <= NA; i++) {
        const th = (i / NA) * Math.PI * 2;
        // the unrolled sheet: arc length around the rim maps onto the sector
        const phi = th * (R / slant);
        const sx = rho * Math.cos(phi);
        const sy = rho * Math.sin(phi);
        const depth = 0.045 * dScale * pocket(sx, sy);
        const r = Math.max(0.004, rr - depth + 0.004 * (vn3(sx * 6, sy * 6, 1) - 0.5));
        pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
        sheet.push(sx, sy);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < NA; i++) {
        const a = j * (NA + 1) + i;
        const b = a + NA + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSheet', new THREE.Float32BufferAttribute(sheet, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ color: IC.waffle, roughness: 0.62, sheen: 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color('#FFD9A0'), envMapIntensity: 0.25, clearcoat: CONE_LOOK.sugar, clearcoatRoughness: 0.35 });
    if (o.env) m.envMap = o.env;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCell = { value: cell };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aSheet; varying vec2 vSheet;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheet = aSheet;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${CONE_PARS}`)
        .replace(
          '#include <map_fragment>',
          /* glsl */ `#include <map_fragment>
          float pk = waffle(vSheet);
          // the lattice fades to its mean before it gets finer than two pixels (no moire, no colour fringes)
          float wpx = max(fwidth(vSheet.x), fwidth(vSheet.y)) / uCell * 1.414;
          float wf = smoothstep(0.55, 0.2, wpx);
          pk = mix(0.42, pk, wf);
          // baked gold, with blotches the iron toasted darker
          float toast = vnoise(vec3(vSheet*2.3, 2.0))*0.62 + vnoise(vec3(vSheet*7.0, 4.0))*0.38;
          float toasted = smoothstep(0.38, 0.78, toast);
          vec3 base = mix(vec3(${CONE_LOOK.gold.map(glf).join(', ')}), vec3(${CONE_LOOK.toasted.map(glf).join(', ')}), toasted * ${glf(CONE_LOOK.toast)});
          // the relief does the drawing: golden ridges, shade deepening into each pocket, the crest a touch toasted
          diffuseColor.rgb = base * (1.0 - ${glf(CONE_LOOK.pocketShade)} * pk * wf);
          diffuseColor.rgb *= 1.0 - ${glf(CONE_LOOK.ridgeToast)} * smoothstep(0.14, 0.0, pk) * wf;
          // pores and caramel flecks
          float pore = smoothstep(0.7, 0.9, vnoise(vec3(vSheet*46.0, 9.0))) * smoothstep(1.0, 0.3, wpx*9.0);
          diffuseColor.rgb *= 1.0 - ${glf(CONE_LOOK.pores)} * pore;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb * 2.2;',
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.44, 0.7, pk) - 0.1 * toasted;')
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `#include <normal_fragment_maps>
          {
            float H = pk * -1.0 + (vnoise(vec3(vSheet*40.0, 1.0))*0.35 - pore*0.5) * smoothstep(1.0, 0.3, wpx*8.0);
            vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
            float dhx = dFdx(H), dhy = dFdy(H);
            vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
            float det = dot(dpx, r1);
            vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
            normal = normalize(abs(det) * normal - ${glf(CONE_LOOK.relief)} * grad);
            roughnessFactor = min(1.0, roughnessFactor + 0.3 * smoothstep(0.15, 0.9, length(fwidth(normal))));
          }`,
        );
    };
    m.side = THREE.DoubleSide;
    m.emissive = new THREE.Color('#B8742E');
    m.emissiveIntensity = 0;
    this.mat = m;
    const outer = new THREE.Mesh(g, m);
    // the inside (seen only when the cone is empty)
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(R * 0.96, H * 0.96, 96, 1, true),
      new THREE.MeshStandardMaterial({ color: '#7A4A22', roughness: 0.8, side: THREE.BackSide, envMap: o.env ?? null, envMapIntensity: 0.2 }),
    );
    inner.rotation.x = Math.PI;
    inner.position.y = -H / 2 + 0.02;
    this.group.add(outer, inner);
  }
  /** a faint warm self-light: the cone stays golden waffle under coloured light */
  setWarm(k: number) {
    this.mat.emissiveIntensity = 0.55 * k;
    this.mat.envMapIntensity = 0.25 * (1 - 0.8 * k);
    this.mat.sheen = 0.12 * (1 - k);
  }
}

// ---------------------------------------------------------------- cherry
export class Cherry {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  constructor(o: { env?: THREE.Texture } = {}) {
    const g = new THREE.SphereGeometry(0.34, 64, 48);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      // the dimple where the stem goes in, a slight heart shape
      const dim = Math.exp(-((Math.acos(Math.min(1, n.y)) / 0.42) ** 2));
      v.multiplyScalar(1 - 0.18 * dim);
      v.y *= 0.92;
      v.x *= 1 + 0.04 * Math.abs(n.z);
      p.setXYZ(i, v.x, v.y + 0.31, v.z);
    }
    g.computeVertexNormals();
    // a cherry: deep crimson glaze (not the film's signal red)
    const m = new THREE.MeshPhysicalMaterial({ color: '#9E0B25', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.2, sheenColor: new THREE.Color('#FF6A80'), envMapIntensity: 1.0 });
    if (o.env) m.envMap = o.env;
    const stemC = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0.03, 0.8, 0.02), new THREE.Vector3(0.14, 1.02, 0.05), new THREE.Vector3(0.3, 1.14, 0.06)]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemC, 24, 0.022, 8), new THREE.MeshStandardMaterial({ color: '#5D4A1E', roughness: 0.6, envMap: o.env ?? null, envMapIntensity: 0.3 }));
    this.body.add(new THREE.Mesh(g, m), stem);
    this.group.add(this.body);
  }
  set(p: { pos?: THREE.Vector3Like; scale?: number; squash?: number; visible?: boolean; rotY?: number }) {
    this.group.visible = p.visible ?? true;
    if (p.pos) this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.scale.setScalar(p.scale ?? 1);
    this.group.rotation.y = p.rotY ?? 0;
    const sq = p.squash ?? 1;
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  }
}

// ---------------------------------------------------------------- tower
export interface TowerOpts {
  flavours: Flavour[];
  cone?: boolean;
  cherry?: boolean;
  seed?: number;
  drips?: number;
  env?: THREE.Texture;
  /** give the tower its veil of cold vapour (off until a pose passes `vapour`) */
  vapour?: boolean;
}
export interface TowerPose {
  lands: number[];
  cherryAt?: number;
  /** height the scoops fall from (radius units) */
  drop?: number;
  /** fall duration (s) */
  fall?: number;
  /** drips start this long after a scoop lands */
  dripAfter?: number;
  /** drips take this long to run their full length */
  dripDur?: number;
  melt?: number;
  glow?: number[];
  /** 0..1 rime and glints on every scoop's ridges */
  frost?: number;
  rimDir?: THREE.Vector3Like;
  /** the wet highlight on every scoop (see ScoopPose) */
  wetHi?: number;
  keyDir?: THREE.Vector3Like;
  /** 0..1 cold vapour off the top scoop (a tower built with `vapour: true`) */
  vapour?: number;
}

/**
 * COLD VAPOUR (sweep 10 round 6): a thin veil of mist that leaves the top scoop's shoulders and sinks down the outside
 * of the stack, slowly. One tall card about the tower's axis that always faces the lens (the scoops hide its middle, so
 * the mist shows only past their outline); its pattern is a function of the film's time alone.
 *   color        the mist's colour (it adds to what is behind it)
 *   density      its brightness at a pose's `vapour: 1`
 *   speed        how fast the wisps sink (scoop radii a second: 0.2 is under 1 cm/s at the tower's size)
 *   reach        how far down it lives (scoop radii to 1/e)
 *   hug, spread  where the veil starts: this far from the axis (1 = the scoop's outline), drifting out by `spread` a
 *                radius fallen
 *   width, widen how far out from there it thins to 1/e at the shoulder, and what that gains a radius fallen
 *   wisp         [lo, hi] of the noise that is mist (closer together = harder strands, lower = more of it)
 *   curl         how far the noise bends itself (0 = straight streaks)
 *   sideL, sideR x the mist left and right of the stack as the lens sees it (the key is on the left)
 *   rise         seconds the veil takes to move up to a scoop that has just landed
 */
export const VAPOUR_LOOK = { color: '#CFE6FF', density: 1.15, speed: 0.2, reach: 1.7, hug: 1.0, spread: 0.04, width: 0.2, widen: 0.14, wisp: [0.3, 0.74] as [number, number], curl: 0.5, sideL: 1, sideR: 0.6, rise: 0.7 };
/** the card: half width, how far above and below the top scoop's centre it runs (scoop radii) */
const VAPOUR_CARD = { xw: 2.6, up: 1.1, down: 6.5 };
/** a scoop's centre above its seat (scoop radii) */
const SCOOP_MID = -SEAT_Y * SQUASH_Y;
class ColdVapour {
  readonly mesh: THREE.Mesh;
  private u = { uTop: { value: 0 }, uTime: { value: 0 }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(VAPOUR_LOOK.color) } };
  constructor() {
    const L = VAPOUR_LOOK;
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        uniform float uTop;
        varying vec2 vP; // x: radii from the axis, y: radii above the top scoop's centre
        void main(){
          float y = uTop + mix(${glf(-VAPOUR_CARD.down)}, ${glf(VAPOUR_CARD.up)}, uv.y);
          float x = (uv.x - 0.5) * ${glf(2 * VAPOUR_CARD.xw)};
          vP = vec2(x, y - uTop);
          vec4 c = modelViewMatrix * vec4(0.0, y, 0.0, 1.0);
          c.x += x * length(modelMatrix[0].xyz);
          gl_Position = projectionMatrix * c;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uAmt; uniform vec3 uCol; varying vec2 vP;
        float vh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(vh(i), vh(i + vec2(1.0, 0.0)), f.x), mix(vh(i + vec2(0.0, 1.0)), vh(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s / 0.875; }
        void main(){
          float side = vP.x < 0.0 ? -1.0 : 1.0;
          float ax = abs(vP.x), yr = vP.y, fall = max(-yr, 0.0);
          // the top scoop's outline at this height (above its middle the veil slides down the dome)
          float sil = sqrt(max(1.0 - pow(max(yr, 0.0) / ${glf(SQUASH_Y)}, 2.0), 0.0));
          // slow wisps that bend: the pattern sinks with time
          vec2 q = vec2(ax * 1.5 + side * 3.7 + 11.0, yr * 1.05 + uTime * ${glf(L.speed)});
          vec2 warp = vec2(fbm(q * 0.8 + vec2(0.0, uTime * ${glf(L.speed * 0.3)})), fbm(q * 0.8 + vec2(5.2, 1.3))) - 0.5;
          float wisp = smoothstep(${glf(L.wisp[0])}, ${glf(L.wisp[1])}, fbm(q + warp * ${glf(L.curl * 2)}));
          float cx = sil * ${glf(L.hug)} + ${glf(L.spread)} * fall + warp.x * 0.12, w = ${glf(L.width)} + ${glf(L.widen)} * fall;
          float band = smoothstep(cx - 0.1, cx + 0.04, ax) * exp(-max(ax - cx, 0.0) / w);
          float life = smoothstep(0.9, 0.25, yr) * exp(-fall / ${glf(L.reach)});
          float d = band * life * wisp * (side < 0.0 ? ${glf(L.sideL)} : ${glf(L.sideR)});
          gl_FragColor = vec4(uCol * (d * uAmt * ${glf(L.density)}), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  /** top: the top scoop's centre (tower units) */
  set(t: number, amt: number, top: number) {
    this.u.uTime.value = t;
    this.u.uAmt.value = amt;
    this.u.uTop.value = top;
    this.mesh.visible = amt > 0.001;
  }
}

/** each scoop rests this much lower than a full stack (they nest into each other) */
const NEST = 0.42;

export class Tower {
  readonly group = new THREE.Group();
  readonly cone?: Cone;
  readonly scoops: Scoop[];
  readonly cherry?: Cherry;
  private vapour?: ColdVapour;
  constructor(o: TowerOpts) {
    const seed = o.seed ?? 1;
    if (o.vapour) {
      this.vapour = new ColdVapour();
      this.group.add(this.vapour.mesh);
    }
    if (o.cone ?? true) {
      this.cone = new Cone({ env: o.env });
      this.group.add(this.cone.group);
    }
    this.scoops = o.flavours.map((f, i) => {
      const s = new Scoop({ flavour: f, seed: seed * 5 + i * 3 + 1, drips: i === 0 ? o.drips ?? 4 : 0, env: o.env });
      this.group.add(s.group);
      return s;
    });
    if (o.cherry ?? true) {
      this.cherry = new Cherry({ env: o.env });
      this.group.add(this.cherry.group);
    }
  }
  /** local seat of scoop k (k = scoops.length: the top of the stack) */
  seat(k: number) {
    return new THREE.Vector3(0, -0.05 + k * (SCOOP_HEIGHT - NEST), 0);
  }
  pose(t: number, p: TowerPose) {
    const drop = p.drop ?? 4;
    const fall = p.fall ?? 0.34;
    const dripAfter = p.dripAfter ?? 0.5;
    const dripDur = p.dripDur ?? 3.5;
    let kick = 0;
    // each landing squashes the scoop that lands and, less, the ones below
    const impulse = (k: number) => {
      let s = 0;
      for (let j = k; j < this.scoops.length; j++) {
        const tl = p.lands[j];
        if (tl === undefined || t < tl) continue;
        const x = t - tl;
        const amp = j === k ? 0.22 : 0.07 / (1 + (j - k));
        s += amp * Math.exp(-x / 0.09) * Math.cos(x * 34);
      }
      const tc = p.cherryAt;
      if (tc !== undefined && t >= tc) s += 0.04 * Math.exp(-(t - tc) / 0.08) * Math.cos((t - tc) * 34);
      return s;
    };
    let yAcc = 0;
    this.scoops.forEach((s, k) => {
      const tl = p.lands[k] ?? Infinity;
      const seat = this.seat(k);
      const sq = 1 - impulse(k);
      let y = seat.y + yAcc;
      if (t < tl) {
        const u = seg(t, tl - fall, tl);
        y += drop * (1 - u * u);
      }
      // the squash of the scoops below lowers the ones above
      yAcc += (sq - 1) * SCOOP_HEIGHT * 0.8;
      if (t >= tl) kick = Math.max(kick, Math.exp(-(t - tl) / 0.12));
      s.set({
        pos: { x: 0, y, z: 0 },
        rotY: k * 1.9,
        tilt: 0.04 * Math.sin(k * 2.3),
        squash: sq,
        visible: t > tl - fall,
        drip: seg(t, tl + dripAfter, tl + dripAfter + dripDur),
        melt: p.melt ?? 0,
        glow: p.glow?.[k] ?? 0,
        frost: p.frost ?? 0,
        rimDir: p.rimDir,
        wetHi: p.wetHi,
        keyDir: p.keyDir,
        time: t,
      });
    });
    if (this.vapour) {
      // the veil leaves the highest scoop that has landed and moves up to each new one
      let n = 0;
      for (const tl of p.lands) n += seg(t, tl + 0.1, tl + 0.1 + VAPOUR_LOOK.rise);
      const ease = (x: number) => x * x * (3 - 2 * x);
      const top = this.seat(0).y + SCOOP_MID + (SCOOP_HEIGHT - NEST) * Math.max(0, Math.floor(n - 1e-6) + ease(n - Math.floor(n - 1e-6)) - 1);
      this.vapour.set(t, (p.vapour ?? 0) * ease(Math.min(1, n)), top);
    }
    if (this.cherry) {
      const tc = p.cherryAt ?? Infinity;
      const top = this.seat(this.scoops.length).add(new THREE.Vector3(0, NEST * 0.6 + yAcc, 0));
      let y = top.y;
      if (t < tc) {
        const u = seg(t, tc - fall, tc);
        y += drop * (1 - u * u);
      } else y += 0.12 * Math.max(0, Math.exp(-(t - tc) / 0.1) * Math.sin((t - tc) * 30));
      this.cherry.set({ pos: { x: 0.02, y, z: 0.02 }, scale: 0.85, squash: t >= tc ? 1 - 0.15 * Math.exp(-(t - tc) / 0.06) : 1, visible: t > tc - fall, rotY: 0.6 });
      if (t >= tc) kick = Math.max(kick, 0.6 * Math.exp(-(t - tc) / 0.1));
    }
    return { kick };
  }
}

// ---------------------------------------------------------------- tubs
const TUB_W = 2048;
const TUB_H = 512;
function tubLabel(label: string, flavour: Flavour, c: CanvasRenderingContext2D, y0: number) {
  const col = FLAVOUR_COLOR[flavour];
  const deep = SSS_COLOR[flavour];
  c.fillStyle = IC.cream;
  c.fillRect(0, y0, TUB_W, TUB_H);
  // the flavour band and a wavy drip edge (generic premium pint, no brand)
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, y0);
  c.lineTo(TUB_W, y0);
  c.lineTo(TUB_W, y0 + TUB_H * 0.42);
  for (let x = TUB_W; x >= 0; x -= 16) c.lineTo(x, y0 + TUB_H * 0.42 + Math.sin(x * 0.02) * 16 + Math.sin(x * 0.051) * 9);
  c.closePath();
  c.fill();
  c.fillStyle = deep;
  c.fillRect(0, y0 + TUB_H - 60, TUB_W, 60);
  // three copies round the tub, each sized to sit inside the third you can see
  for (let k = 0; k < 3; k++) {
    const x = (k + 0.5) * (TUB_W / 3);
    const maxW = (TUB_W / 3) * 0.72;
    c.fillStyle = IC.ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let fs = 150;
    c.font = `900 ${fs}px "Big Shoulders Display"`;
    while (c.measureText(label.toUpperCase()).width > maxW && fs > 40) c.font = `900 ${(fs -= 6)}px "Big Shoulders Display"`;
    c.fillText(label.toUpperCase(), x, y0 + TUB_H * 0.64);
    let ss = 34;
    c.font = `500 ${ss}px "Martian Mono"`;
    while (c.measureText(SCOOP.tubSub).width > maxW && ss > 12) c.font = `500 ${(ss -= 2)}px "Martian Mono"`;
    c.fillText(SCOOP.tubSub, x, y0 + TUB_H * 0.2);
  }
}

export class Tub {
  readonly group = new THREE.Group();
  private lid: THREE.Mesh;
  constructor(o: { flavour: Flavour; label?: string; env?: THREE.Texture }) {
    const cv = document.createElement('canvas');
    cv.width = TUB_W;
    cv.height = TUB_H;
    tubLabel(o.label ?? SCOOP.tubs[o.flavour], o.flavour, cv.getContext('2d')!, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.84, 1.05, 72, 1, true),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, envMap: o.env ?? null, envMapIntensity: 0.5 }),
    );
    body.position.y = 0.525;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.84, 48), new THREE.MeshStandardMaterial({ color: IC.cream, roughness: 0.6 }));
    bottom.rotation.x = Math.PI / 2;
    const lidM = new THREE.MeshPhysicalMaterial({ color: FLAVOUR_COLOR[o.flavour === 'ai' ? 'vanilla' : o.flavour], roughness: 0.3, clearcoat: 0.8, envMap: o.env ?? null, envMapIntensity: 0.7 });
    this.lid = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.16, 72), lidM);
    this.lid.position.y = 1.1;
    this.group.add(body, bottom, this.lid);
  }
  set(p: { pos?: THREE.Vector3Like; scale?: number; rotY?: number; lid?: number; visible?: boolean }) {
    this.group.visible = p.visible ?? true;
    if (p.pos) this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.scale.setScalar(p.scale ?? 1);
    this.group.rotation.y = p.rotY ?? 0;
    const l = p.lid ?? 0;
    this.lid.position.set(l * 0.6, 1.1 + l * 0.9, 0);
    this.lid.rotation.z = -l * 0.5;
  }
}

/** the 4-flavour tub label atlas (strawberry, mint, vanilla, chocolate rows) for your own instanced tubs */
export function tubAtlas(labels?: string[]) {
  const fl: Flavour[] = ['strawberry', 'mint', 'vanilla', 'chocolate'];
  const cv = document.createElement('canvas');
  cv.width = TUB_W;
  cv.height = TUB_H * 4;
  const c = cv.getContext('2d')!;
  fl.forEach((f, i) => tubLabel(labels?.[i] ?? SCOOP.tubs[f], f, c, i * TUB_H));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** instanced pint tubs for freezer shelves (4 flavours in one label atlas) */
export class TubField {
  readonly group = new THREE.Group();
  readonly body: THREE.InstancedMesh;
  readonly lid: THREE.InstancedMesh;
  private flav: THREE.InstancedBufferAttribute;
  readonly count: number;
  constructor(o: { count: number; env?: THREE.Texture; labels?: string[] }) {
    this.count = o.count;
    const fl: Flavour[] = ['strawberry', 'mint', 'vanilla', 'chocolate'];
    const cv = document.createElement('canvas');
    cv.width = TUB_W;
    cv.height = TUB_H * 4;
    const c = cv.getContext('2d')!;
    fl.forEach((f, i) => tubLabel(o.labels?.[i] ?? SCOOP.tubs[f], f, c, i * TUB_H));
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const bg = new THREE.CylinderGeometry(1, 0.84, 1.05, 40, 1, true);
    bg.translate(0, 0.525, 0);
    this.flav = new THREE.InstancedBufferAttribute(new Float32Array(o.count), 1);
    bg.setAttribute('aFlav', this.flav);
    const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, envMap: o.env ?? null, envMapIntensity: 0.45 });
    bm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aFlav;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(vMapUv.x, (vMapUv.y + (3.0 - aFlav)) / 4.0);\n#endif');
    };
    this.body = new THREE.InstancedMesh(bg, bm, o.count);
    const lg = new THREE.CylinderGeometry(1.04, 1.04, 0.16, 40);
    lg.translate(0, 1.1, 0);
    this.lid = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ roughness: 0.3, envMap: o.env ?? null, envMapIntensity: 0.6 }), o.count);
    for (let i = 0; i < o.count; i++) this.lid.setColorAt(i, new THREE.Color('#ffffff'));
    this.group.add(this.body, this.lid);
  }
  place(i: number, m: THREE.Matrix4, flavourIndex: number) {
    this.body.setMatrixAt(i, m);
    this.lid.setMatrixAt(i, m);
    this.flav.setX(i, flavourIndex);
    const f = (['strawberry', 'mint', 'vanilla', 'chocolate'] as Flavour[])[flavourIndex % 4];
    this.lid.setColorAt(i, new THREE.Color(FLAVOUR_COLOR[f]));
  }
  commit() {
    this.body.instanceMatrix.needsUpdate = true;
    this.lid.instanceMatrix.needsUpdate = true;
    if (this.lid.instanceColor) this.lid.instanceColor.needsUpdate = true;
    this.flav.needsUpdate = true;
    this.body.computeBoundingSphere();
    this.lid.computeBoundingSphere();
  }
}

// ---------------------------------------------------------------- the melted bowl
export class MeltBowl {
  readonly group = new THREE.Group();
  private liquid: THREE.Mesh;
  private liqMat: THREE.MeshPhysicalMaterial;
  private lump: Scoop;
  private bits: Scoop[] = [];
  constructor(o: { flavour: Flavour; env?: THREE.Texture; bowl?: string }) {
    // a glazed ceramic dessert bowl (lathe)
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 0.5;
      prof.push(new THREE.Vector2(Math.sin(a) * 1.5, 0.15 + (1 - Math.cos(a)) * 0.95));
    }
    const outer = prof.map((p) => p.clone());
    const inner = prof
      .slice()
      .reverse()
      .map((p) => new THREE.Vector2(Math.max(0, p.x - 0.07), p.y + 0.06));
    const foot = [new THREE.Vector2(0, 0), new THREE.Vector2(0.75, 0), new THREE.Vector2(0.78, 0.08), new THREE.Vector2(0.7, 0.15)];
    const lip = [new THREE.Vector2(1.5, 1.1), new THREE.Vector2(1.47, 1.14), new THREE.Vector2(1.43, 1.11)];
    const pts = [...foot, ...outer.slice(1), ...lip, ...inner];
    const bowlM = new THREE.MeshPhysicalMaterial({ color: o.bowl ?? '#BDEBDB', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMap: o.env ?? null, envMapIntensity: 0.9 });
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), bowlM);
    // the melted cream: a soft rippling pool
    this.liqMat = scoopMaterial(o.flavour, 3, o.env);
    this.liqMat.userData.u.uMelt.value = 1;
    // melted cream: the same pale colour, a little richer (it has lost its air), with a glossy skin on top
    this.liqMat.color.set(FLAVOUR_COLOR[o.flavour]).lerp(new THREE.Color(SSS_COLOR[o.flavour]), 0.12);
    this.liqMat.envMapIntensity = 0.35;
    this.liqMat.clearcoat = 1;
    this.liqMat.clearcoatRoughness = 0.04;
    this.liqMat.roughness = 0.3;
    this.liqMat.userData.u.uMelt.value = 0.55;
    this.liqMat.userData.u.uSSSAmt.value = 0.15;
    // a liquid is smooth (no cream grain, no glitter)
    this.liqMat.userData.u.uBump.value = 0.05;
    this.liqMat.userData.u.uWet.value = 1;
    const lg = new THREE.CircleGeometry(1.3, 128, 0, Math.PI * 2);
    lg.rotateX(-Math.PI / 2);
    this.liquid = new THREE.Mesh(lg, this.liqMat);
    this.liquid.position.y = 0.55;
    // what's left of the scoop: a slumped island
    this.lump = new Scoop({ flavour: o.flavour, seed: 6, env: o.env });
    this.group.add(bowl, this.liquid, this.lump.group);
    // a few unmelted bits floating in the pool
    for (let k = 0; k < 3; k++) {
      const b = new Scoop({ flavour: o.flavour, seed: 9 + k, env: o.env });
      this.bits.push(b);
      this.group.add(b.group);
    }
  }
  set(p: { pos?: THREE.Vector3Like; scale?: number; rotY?: number; level?: number; t?: number; lump?: number; frozen?: number; frost?: number; visible?: boolean }) {
    this.group.visible = p.visible ?? true;
    if (p.pos) this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.scale.setScalar(p.scale ?? 1);
    this.group.rotation.y = p.rotY ?? 0;
    const fz = clamp01(p.frozen ?? 0);
    const lv = (p.level ?? 0.8) * (1 - fz);
    // inner radius of the bowl at this height (sphere-ish profile)
    const y = 0.2 + lv * 0.75;
    const a = Math.acos(clamp01(1 - (y - 0.21) / 0.95));
    const rr = Math.max(0.2, Math.sin(a) * 1.5 - 0.07);
    this.liquid.position.y = y;
    this.liquid.visible = lv > 0.02;
    this.liquid.scale.set(rr / 1.3, 1, rr / 1.3);
    this.liqMat.userData.u.uTime.value = p.t ?? 0;
    const l = p.lump ?? 0.35;
    // melted: a slumped island in the puddle; frozen: one whole scoop sitting in the bowl
    const lumpY = y - 0.32 * (1 - l);
    this.lump.set({
      pos: { x: 0.25 * (1 - fz), y: lumpY + (0.2 - lumpY) * fz, z: -0.1 * (1 - fz) },
      scale: 0.25 + 0.35 * l + (0.78 - (0.25 + 0.35 * l)) * fz,
      squash: 0.45 + 0.4 * l + (0.97 - (0.45 + 0.4 * l)) * fz,
      melt: 1 - fz,
      frost: (p.frost ?? 0) * fz,
      rotY: 0.7,
      visible: l > 0.02 || fz > 0.02,
      time: p.t ?? 0,
    });
    const bitPos = [
      [-0.45, 0.2],
      [0.15, 0.55],
      [-0.2, -0.5],
    ];
    this.bits.forEach((b, k) => {
      const [bx, bz] = bitPos[k];
      b.set({ pos: { x: bx * rr, y: y - 0.06, z: bz * rr }, scale: 0.13 + 0.04 * k, squash: 0.55, melt: 1, rotY: k * 2.1, visible: lv > 0.05, time: p.t ?? 0 });
    });
  }
}
