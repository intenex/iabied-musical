import * as THREE from 'three';
import { Sculpt, meshSculpt, chain, sphere, ellipsoid, cone, xform, vnoise3, type V3 } from './pieces-sculpt.ts';
import { applyStudioEnv } from './ic-studio.ts';

/**
 * THE PEACOCK (No. 05 "Ice Cream", owner builder C; reused by builder E as the
 * twin of Mink's "angry" rung, and by builder A behind a ch2 freezer door).
 * Verse 2: "Peacock with a tail so big the tiger gets a turn." The book's
 * point (Ch. 4): a PREY animal grows a huge, heavy, visible tail because
 * peahens prefer it (sexual selection) — the opposite of what evolution's
 * "one job" would seem to want.
 *
 * Built to be accurate (the user's realism note):
 *   - an Indian peafowl male: iridescent cobalt-blue neck and breast with fine
 *     scale texture, bronze-green scaly back, barred buff-and-black wing
 *     coverts with chestnut primaries drooping in display, white face patches
 *     above and below the eye, a horn-coloured bill, grey-brown legs;
 *   - a crest of ~24 bare shafts with fan-shaped blue-green tips;
 *   - a train of ~170 instanced eyespot feathers in rows of increasing length
 *     (the eyes form concentric bands across the fan), fishtail feathers at the
 *     fan's edges; each feather has a cream shaft, loose bronze-green barbs and
 *     an ocellus: a violet-black heart with a notch, cobalt blue, turquoise,
 *     a copper ring, a gold-olive ring and a brown line, in a metallic green
 *     vane. Thin-film iridescence (MeshPhysicalMaterial) shifts the colours with
 *     the view angle.
 *   - the fan opening: the train lifts from trailing on the ground to upright,
 *     then spreads into a cupped fan; a "train rattle" shiver shimmers it.
 *
 * Units: metres. Origin: the ground between the feet; the bird faces +z.
 * The head is ~1.0 high; the full fan is ~3 m wide and reaches ~2 m.
 *
 * ---------------------------------------------------------------- API
 *   const p = new Peacock({ env, crest?: true, quality?: 'hero' | 'cameo' })
 *     env      the env map (cin.envMap or ic-studio's studioEnv(renderer, 'jungle'))
 *     quality  'cameo' meshes the body coarser (faster setup) for small views
 *   ctx.group.add(p.group); await p.ready   (the body is sculpted at setup: ~1 s)
 *   p.pose({ t, fan, shiver?, head?, show? })
 *     fan     0 = train trailing on the ground behind, 1 = full display fan
 *             (lift happens over fan 0..0.6, spread over 0.3..1)
 *     shiver  0..1 the train rattle (a fast shimmer of the whole fan)
 *     head    { yaw, pitch } radians (small turns of the neck and head)
 *     show    { body?: boolean, train?: boolean } (e.g. a tail-only door cameo)
 *     drape   0..1 (default 1) how much a trailing train lies on the ground (0 = the bird is off it, e.g. carried)
 *   p.anchors() -> world points { head, eye, breast, fanCenter, fanTop, fanLeft, fanRight }
 *   p.featherTips(n) -> world positions of the eyes of n train feathers (for
 *     drifting-feather hand-offs)
 *   new PeacockFeather({ env, length? }) -> one loose eyespot feather (drifting,
 *     a door cameo): f.group (base at origin, length along +y, face +z);
 *     f.pose({ pos, quat, curl?, t })
 *   PEACOCK: sizes (fan origin, radius)
 */

export const PEACOCK = {
  /** where every train feather is rooted (the rump) */
  fanOrigin: new THREE.Vector3(0, 0.52, -0.25),
  /** the longest train feather */
  fanRadius: 1.5,
  headY: 0.98,
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The trailing train's drape (fan near 0): each feather is a straight instance, so in the vertex shader its points
 * are pulled to a hanging curve, H(b), over b = the horizontal distance from the rump: it leaves the rump level,
 * curves down and lies on the ground from DRAPE.reach on. aB.w (set per feather in pose()) is how much of it applies:
 * 1 trailing, 0 once that feather's lift passes DRAPE.release. The shadow pass (trainDepth) drapes the same way.
 */
export const DRAPE = {
  /** where the train meets the ground, metres behind the rump (horizontal) */
  reach: 0.9,
  /** the curve's shape: 0 = a straight ramp, 1 = smoothstep (leaves the rump level) */
  ease: 0.75,
  /** the feather's height off the ground where it lies (metres, + a little per feather so the rows layer) */
  ground: 0.006,
  layer: 0.014,
  /** the train's body: a dome this high along its middle (metres), over this half-width */
  dome: 0.035,
  domeHalf: 0.3,
  /** the stack's depth where the train leaves the rump (metres, short rows on top) */
  stack: 0.07,
  /** the trailing train's spread, as a share of the spread it has while lifting (narrower, like a cape) */
  narrow: 0.55,
  /** a feather's drape is gone once its lift reaches this */
  release: 0.5,
  /** how matte a lying feather goes (its grazing sheen, thin film and Fresnel cut; 0 = as when fanned) */
  matte: 0.92,
  /** the same for any feather seen edge-on (its grazing sheen and Fresnel; 0 = off) */
  graze: 0.85,
  /** a lying train's self-shadow (the barbs shade each other): its diffuse x (1 - occlusion) */
  occlusion: 0.5,
  /**
   * The part on the ground (from `lieFrom` x `reach` behind the rump) is a heap of loose feathers, not one card: each
   * is turned about its shaft by up to `lieTilt` radians (seeded), so the sun catches some and not others; the heap is
   * a little darker than a raised feather (`lieShade`: its barbs shade each other, deep bronze-green on the dirt); each
   * takes a seeded tone (diffuse x 1 - up to `lieTone`); and its vane's outer barbs are darker (`lieEdge`), so every
   * feather shows its own edge over the one beneath. (It read as a pale flat oval on the dirt, 59.2-60.2.)
   */
  lieFrom: 0.6,
  lieTilt: 0.9,
  lieShade: 0.3,
  lieTone: 0.45,
  lieEdge: 0.6,
};
/** how much of a draped feather's point lies on the ground (0..1); `p` is the shaped point in instance space */
const LIE_GLSL = (p: string) => /* glsl */ `
  float lieAmt = 0.0;
  #ifdef USE_INSTANCING
  {
    vec3 lwp = (instanceMatrix * vec4(${p}, 1.0)).xyz;
    float lb = length(lwp.xz - vec2(${PEACOCK.fanOrigin.x.toFixed(4)}, ${PEACOCK.fanOrigin.z.toFixed(4)}));
    lieAmt = aB.w * smoothstep(${DRAPE.lieFrom.toFixed(4)}, 1.0, lb / ${DRAPE.reach.toFixed(4)});
  }
  #endif
`;
const DRAPE_GLSL = /* glsl */ `
#ifdef USE_INSTANCING
if (aB.w > 0.0) {
  vec3 wp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  float b = length(wp.xz - vec2(${PEACOCK.fanOrigin.x.toFixed(4)}, ${PEACOCK.fanOrigin.z.toFixed(4)}));
  float u = clamp(b / ${DRAPE.reach.toFixed(4)}, 0.0, 1.0);
  float k = mix(u, u * u * (3.0 - 2.0 * u), ${DRAPE.ease.toFixed(4)});
  // the rows layer (the short ones on top), and the train has body: a low dome along its middle, thinning to the tips,
  // and a stack at the rump (the short rows leave it highest)
  float shortRow = clamp((1.6 - aF.x) / 1.2, 0.0, 1.0);
  float g = ${DRAPE.ground.toFixed(4)} + ${DRAPE.layer.toFixed(4)} * (shortRow + 0.3 * aB.z)
          + ${DRAPE.dome.toFixed(4)} * (1.0 - smoothstep(0.0, ${DRAPE.domeHalf.toFixed(4)}, abs(wp.x - ${PEACOCK.fanOrigin.x.toFixed(4)}))) * (1.0 - smoothstep(0.5, 1.5, b));
  float y0 = ${PEACOCK.fanOrigin.y.toFixed(4)} - 0.02 + ${DRAPE.stack.toFixed(4)} * (shortRow - 0.5);
  float H = g + (y0 - g) * (1.0 - k);
  transformed += inverse(mat3(instanceMatrix)) * vec3(0.0, (H - wp.y) * aB.w, 0.0);
}
#endif
`;
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

// ================================================================ the feather pattern (GLSL)
const FEATHER_GLSL = /* glsl */ `
float fhash(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
// how far out on a vane a fragment sits (0 the eye, 1 the vane's outer barbs; 0.5 the loose barbs below), for a lying feather's edge
float fEdge;
// uv: 0..1 across / along; F = (length, width, seed, eye scale); fish = 1 for an edge fishtail feather
void featherPattern(in vec2 uv, in vec4 F, in float fish, out vec3 col, out float alpha, out float irid, out float rough){
  float L = F.x, W = F.y, seed = F.z, es = F.w;
  float X = (uv.x - 0.5) * W;
  float Y = uv.y * L;
  float ax = abs(X);
  col = vec3(0.0); alpha = 0.0; irid = 0.0; rough = 0.45; fEdge = 0.5;
  // barbs leave the shaft at an angle toward the tip
  float s = 0.0034;
  float b = (Y - ax*0.85) / s;
  float bi = floor(b);
  float bf = fract(b);
  float line = smoothstep(0.0, 0.2, bf) * (1.0 - smoothstep(0.45, 0.7, bf));
  float h = fhash(bi + seed*91.7 + step(0.0, X)*13.1);
  float h2 = fhash(bi*1.7 + seed*33.3);
  // colours
  vec3 bronze = vec3(0.17, 0.12, 0.03);
  vec3 green  = vec3(0.03, 0.17, 0.06);
  vec3 gold   = vec3(0.30, 0.25, 0.05);
  // loose barbs below the vane: long, sparse, wispy
  float prof = smoothstep(0.04, 0.5, uv.y);
  float bl = W * 0.5 * prof * (0.45 + 0.55*h);
  if (ax < bl && line > 0.35 && h2 > 0.18) {
    alpha = 1.0;
    col = mix(bronze, green, 0.35 + 0.5*h) * (0.7 + 0.4*h2);
    irid = 0.55; rough = 0.38;
  }
  if (fish > 0.5) {
    // fishtail edge feather: a broad forked vane at the tip, metallic bronze-green
    float y0 = L - 0.2;
    float t = clamp((Y - y0) / 0.2, 0.0, 1.0);
    float hw = W * 0.5 * (0.25 + 0.75*sqrt(t));
    float notch = (1.0 - smoothstep(0.0, 0.25, ax/(W*0.5))) * smoothstep(0.75, 1.0, t);
    if (Y > y0 && ax < hw && Y < L - notch*0.07 && line > 0.15) {
      alpha = 1.0;
      col = mix(green, gold, 0.4 + 0.4*t) * (0.8 + 0.3*h);
      irid = 0.8; rough = 0.3; fEdge = 0.3;
    }
  } else {
    // the vane around the eye: a rounded teardrop near the tip
    float ey = 0.05*es, ex = 0.036*es;
    float Ye = L - ey*1.45;
    float vy = ey*2.15, vx = min(W*0.5, ex*1.9);
    float Yv = L - vy*1.02;
    float qy = (Y - Yv) / vy;
    float qx = X / (vx * (0.72 + 0.28*smoothstep(-1.0, 0.2, qy)));
    float dv = length(vec2(qx, qy));
    if (dv < 1.0 && (dv < 0.86 || line > 0.3)) {
      alpha = 1.0;
      fEdge = smoothstep(0.62, 0.95, dv);
      float rho = length(vec2(X/ex, (Y - Ye)/ey));
      // the vane's outer barbs: metallic green with a gold sheen
      col = mix(green*1.15, gold, 0.2 + 0.3*h) * (0.75 + 0.35*line);
      irid = 0.85; rough = 0.3;
      if (rho < 1.12) {
        // the ocellus, outside in
        vec3 c = vec3(0.16, 0.11, 0.04);                              // brown line
        c = mix(c, vec3(0.42, 0.36, 0.08), smoothstep(1.1, 1.0, rho));   // gold-olive ring
        c = mix(c, vec3(0.45, 0.18, 0.05), smoothstep(0.93, 0.86, rho)); // copper ring
        c = mix(c, vec3(0.02, 0.30, 0.30), smoothstep(0.83, 0.74, rho)); // turquoise
        c = mix(c, vec3(0.02, 0.11, 0.55), smoothstep(0.66, 0.56, rho)); // cobalt
        // the violet-black heart, notched at the bottom
        float hx = X / (ex*0.47);
        float hy = (Y - Ye - ey*0.06) / (ey*0.56);
        float heart = length(vec2(hx, hy));
        float notch = length(vec2(X/(ex*0.2), (Y - (Ye - ey*0.5))/(ey*0.2)));
        float inHeart = (1.0 - smoothstep(0.92, 1.05, heart)) * smoothstep(0.85, 1.1, notch);
        c = mix(c, vec3(0.025, 0.02, 0.10), inHeart);
        col = c * (0.92 + 0.12*line);
        fEdge = 0.0;
        irid = mix(1.0, 0.7, inHeart);
        rough = mix(0.25, 0.2, inHeart);
      }
    }
  }
  // the shaft: cream, thinning toward the tip
  float sw = mix(0.0026, 0.0007, uv.y);
  if (ax < sw) { alpha = 1.0; col = vec3(0.62, 0.55, 0.38); irid = 0.0; rough = 0.55; fEdge = 0.0; }
}
`;

/** the train-feather material (instanced; attributes aF = (L, W, seed, eyeScale), aB = (bend, fish, phase, 0)) */
function trainMaterial(env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0,
    iridescence: 1,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 520],
    sheen: 0.3,
    sheenColor: new THREE.Color(0x6fa0ff),
    sheenRoughness: 0.5,
    envMap: env,
    envMapIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const u = { uT: { value: 0 }, uShiver: { value: 0 }, uIrid: { value: 1 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aF; attribute vec4 aB; uniform float uT, uShiver; varying vec2 vFUv; varying vec4 vF; varying float vFish; varying float vDrape; varying float vLie;')
      .replace(
        '#include <beginnormal_vertex>',
        // a feather lying on the ground is turned about its shaft by a seeded angle (DRAPE.lieTilt)
        `${LIE_GLSL('vec3(position.x * aF.y / aF.x, position.y, position.z + aB.x * position.y * position.y)')}
         vec3 objectNormal = normalize(vec3(0.0, -2.0*aB.x*position.y, 1.0));
         float lieA = ${DRAPE.lieTilt.toFixed(4)} * (2.0 * fract(sin(aF.z * 91.3 + 17.1) * 43758.5453) - 1.0) * lieAmt;
         objectNormal = vec3(objectNormal.z * sin(lieA), objectNormal.y, objectNormal.z * cos(lieA));
         #ifdef USE_TANGENT
         vec3 objectTangent = vec3( tangent.xyz );
         #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
         transformed.x *= aF.y / aF.x;
         float yy = transformed.y;
         float sh = uShiver * sin(uT*41.0 + aB.z*6.2831 + yy*2.0) * yy * yy;
         transformed.z += aB.x * yy * yy + sh * 0.018;
         transformed.x += sh * 0.03;
         ${DRAPE_GLSL}
         vFUv = uv; vF = aF; vFish = aB.y; vDrape = aB.w; vLie = lieAmt;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uIrid; varying vec2 vFUv; varying vec4 vF; varying float vFish; varying float vDrape; varying float vLie;\n' + FEATHER_GLSL)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
         vec3 fCol; float fA, fIrid, fRough;
         featherPattern(vFUv, vF, vFish, fCol, fA, fIrid, fRough);
         if (fA < 0.5) discard;
         if (!gl_FrontFacing) { fCol = mix(vec3(0.16, 0.13, 0.09), fCol, 0.25); fIrid *= 0.15; fRough = 0.6; }`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = fCol * (1.0 - ${DRAPE.occlusion.toFixed(3)} * vDrape)\n  * max(1.0 - vLie * (${DRAPE.lieShade.toFixed(3)} + ${DRAPE.lieTone.toFixed(3)} * fhash(vF.z * 7.13 + 1.7) + ${DRAPE.lieEdge.toFixed(3)} * fEdge), 0.12);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
      .replace(
        '#include <lights_physical_fragment>',
        // a train lying on the ground is seen at a grazing angle: its loose barbs scatter, they don't mirror the sky
        // (without this the Fresnel, sheen and thin film washed it out to cream)
        // (and so is a raised train seen edge-on from the side: there it read as a beam of light)
        `#include <lights_physical_fragment>
         float nvG = abs(dot(normal, normalize(vViewPosition)));
         float matte = max(DRAPE_MATTE * vDrape, GRAZE_MATTE * (1.0 - smoothstep(0.05, 0.4, nvG)));
         #ifdef USE_IRIDESCENCE
         material.iridescence = fIrid * uIrid * (1.0 - matte);
         #endif
         material.specularF90 *= 1.0 - matte;
         material.specularColor *= 1.0 - 0.75 * matte;
         material.roughness = mix(material.roughness, 0.75, matte);
         #ifdef USE_SHEEN
         material.sheenColor *= 1.0 - matte;
         #endif`,
      )
      .replace('#include <common>', `#include <common>\n#define DRAPE_MATTE ${DRAPE.matte.toFixed(3)}\n#define GRAZE_MATTE ${DRAPE.graze.toFixed(3)}`);
  };
  return { mat: m, u };
}

/** the depth material for the train's shadows (same cutout) */
function trainDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aF; attribute vec4 aB; varying vec2 vFUv; varying vec4 vF; varying float vFish;')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); transformed.x *= aF.y / aF.x; transformed.z += aB.x*transformed.y*transformed.y;\n' + DRAPE_GLSL + '\nvFUv = uv; vF = aF; vFish = aB.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFUv; varying vec4 vF; varying float vFish;\n' + FEATHER_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvec3 fCol; float fA, fIrid, fRough; featherPattern(vFUv, vF, vFish, fCol, fA, fIrid, fRough); if (fA < 0.5) discard;');
  };
  return m;
}

function featherGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 3, 28);
  g.translate(0, 0.5, 0);
  return g;
}

// ================================================================ the body (sculpted, shaded by region)
const BODY_GLSL = /* glsl */ `
float bh3(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
// cellular scales: returns (edge distance 0..1, cell id)
vec2 scales(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p);
  float d1 = 9.0, d2 = 9.0; float id = 0.0;
  for(int z=-1; z<=1; z++) for(int y=-1; y<=1; y++) for(int x=-1; x<=1; x++){
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 c = o + vec3(bh3(i+o), bh3(i+o+7.1), bh3(i+o+13.7))*0.8;
    float d = length(c - f);
    if (d < d1){ d2 = d1; d1 = d; id = bh3(i+o+3.3); } else if (d < d2) d2 = d;
  }
  return vec2(d2 - d1, id);
}
// region colours for the peacock body (object space, metres)
void bodyPattern(vec3 p, vec3 n, out vec3 col, out float irid, out float rough){
  irid = 0.0; rough = 0.45;
  float ax = abs(p.x);
  // blue: neck, breast, head (front and up)
  float neck = smoothstep(0.50, 0.62, p.y + p.z*0.55);
  vec2 sc = scales(p * vec3(230.0, 290.0, 230.0));
  float edge = smoothstep(0.0, 0.18, sc.x);
  vec3 blue = mix(vec3(0.004, 0.02, 0.16), vec3(0.01, 0.09, 0.42), 0.45 + 0.55*edge) * (0.8 + 0.35*sc.y);
  // the back: bronze-green scales with dark edges
  vec2 bs = scales(p * vec3(85.0, 85.0, 85.0));
  vec3 back = mix(vec3(0.03, 0.05, 0.02), mix(vec3(0.10, 0.26, 0.08), vec3(0.32, 0.27, 0.07), bs.y), smoothstep(0.0, 0.22, bs.x));
  float isBack = smoothstep(0.0, -0.12, p.z) * smoothstep(0.42, 0.56, p.y) * (1.0 - neck);
  // belly: dark
  vec3 belly = vec3(0.03, 0.035, 0.05);
  col = mix(belly, blue, neck);
  irid = neck * 0.9;
  rough = mix(0.5, 0.28, neck);
  col = mix(col, back, isBack);
  irid = max(irid, isBack*0.7);
  // wings (the drooping sides): barred buff and black coverts, chestnut primaries toward the tips
  float wing = smoothstep(0.1, 0.12, ax) * smoothstep(0.6, 0.53, p.y) * smoothstep(0.08, -0.04, p.z);
  float bars = smoothstep(0.35, 0.65, sin((p.y*0.9 + p.z*0.4)*1100.0 + sin(p.z*140.0)*2.0 + bh3(floor(p*180.0))*2.5)*0.5 + 0.5);
  vec3 cov = mix(vec3(0.08, 0.06, 0.04), vec3(0.34, 0.28, 0.18), bars * 0.7);
  float prim = smoothstep(0.4, 0.3, p.y + p.z*0.25);
  vec3 chestnut = vec3(0.36, 0.13, 0.04) * (0.8 + 0.3*bars);
  col = mix(col, mix(cov, chestnut, prim), wing);
  irid = mix(irid, 0.1, wing);
  rough = mix(rough, 0.55, wing);
  // thighs and legs: grey-brown, scaly
  float leg = smoothstep(0.3, 0.26, p.y) * smoothstep(0.11, 0.095, ax);
  vec2 ls = scales(p * 260.0);
  col = mix(col, vec3(0.30, 0.26, 0.22) * (0.75 + 0.35*smoothstep(0.0, 0.2, ls.x)), leg);
  irid = mix(irid, 0.0, leg);
  rough = mix(rough, 0.6, leg);
  // the face: white patches above and below the eye (both sides)
  vec3 e = vec3(0.028, 0.982, 0.19);
  vec3 q = vec3(ax, p.y, p.z);
  float above = 1.0 - smoothstep(0.0, 0.006, length((q - (e + vec3(0.0, 0.012, -0.004)))*vec3(1.0, 2.6, 0.9)) - 0.014);
  float below = 1.0 - smoothstep(0.0, 0.006, length((q - (e + vec3(0.0, -0.013, -0.002)))*vec3(1.0, 2.2, 1.0)) - 0.013);
  float face = max(above, below) * step(0.95, p.y);
  col = mix(col, vec3(0.86, 0.86, 0.84), face);
  irid = mix(irid, 0.0, face);
}
`;

function bodyMaterial(env: THREE.Texture, kind: 'body' | 'bill') {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.4,
    iridescence: kind === 'body' ? 1 : 0,
    iridescenceIOR: 1.4,
    iridescenceThicknessRange: [220, 480],
    sheen: kind === 'body' ? 0.6 : 0,
    sheenColor: new THREE.Color(0x3d7bff),
    sheenRoughness: 0.45,
    clearcoat: kind === 'bill' ? 0.6 : 0,
    envMap: env,
    envMapIntensity: 0.85,
  });
  if (kind === 'bill') {
    m.color = new THREE.Color(0x9a8a74);
    m.roughness = 0.4;
    return m;
  }
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vObj; varying vec3 vObjN; varying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal; vAO = ao;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN; varying float vAO;\n' + BODY_GLSL)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
         vec3 bCol; float bIrid, bRough; bodyPattern(vObj, normalize(vObjN), bCol, bIrid, bRough);`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = bCol * mix(0.45, 1.0, vAO);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = bRough;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\nmaterial.iridescence = bIrid;\n#endif');
  };
  return m;
}

function sculptBody(cell: number) {
  const S = new Sculpt();
  const rotX = (f: ReturnType<typeof ellipsoid>, a: number, c: V3) => xform(f, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]).multiply(new THREE.Matrix4().makeRotationX(a)).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])));
  // body: a long egg, front raised
  S.add(rotX(ellipsoid([0, 0.46, -0.03], [0.125, 0.135, 0.235]), -0.28, [0, 0.46, -0.03]), 0, 0.03);
  // breast
  S.add(ellipsoid([0, 0.53, 0.105], [0.095, 0.115, 0.105]), 0, 0.05);
  // rump (where the train is rooted)
  S.add(ellipsoid([0, 0.5, -0.22], [0.095, 0.09, 0.1]), 0, 0.04);
  // neck: a slender S
  S.add(chain([[0, 0.6, 0.115], [0, 0.69, 0.152], [0, 0.785, 0.17], [0, 0.875, 0.17], [0, 0.94, 0.166]], [0.052, 0.036, 0.028, 0.0245, 0.024], 0.02), 0, 0.03);
  // head
  S.add(ellipsoid([0, 0.977, 0.181], [0.027, 0.031, 0.043]), 0, 0.016);
  // thighs and legs
  for (const s of [-1, 1]) {
    S.add(ellipsoid([s * 0.058, 0.32, -0.005], [0.042, 0.07, 0.058]), 0, 0.03);
    S.add(chain([[s * 0.062, 0.27, 0.0], [s * 0.066, 0.15, 0.012], [s * 0.07, 0.03, 0.022]], [0.0145, 0.012, 0.011], 0.004), 0, 0.012);
    // toes: three forward, one back
    for (const a of [-0.45, 0, 0.45]) S.add(chain([[s * 0.07, 0.022, 0.022], [s * 0.07 + Math.sin(a) * 0.07, 0.008, 0.022 + Math.cos(a) * 0.07]], [0.0085, 0.0055], 0.003), 0, 0.006);
    S.add(chain([[s * 0.07, 0.022, 0.02], [s * 0.07, 0.01, -0.02]], [0.0075, 0.005], 0.003), 0, 0.006);
    // wings: folded coverts, and the chestnut primaries folded along the lower flank, tips back toward the rump
    // (kept above the thighs, y > ~0.32: a primary hanging toward the ground read as a third leg)
    const wingC: V3 = [s * 0.112, 0.45, -0.04];
    S.add(xform(ellipsoid([0, 0, 0], [0.03, 0.095, 0.17]), new THREE.Matrix4().makeTranslation(...wingC).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.42, 0, s * -0.12)))), 0, 0.05);
    S.add(xform(ellipsoid([0, 0, 0], [0.02, 0.042, 0.15]), new THREE.Matrix4().makeTranslation(s * 0.118, 0.385, -0.13).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.12, s * 0.1, s * -0.08)))), 0, 0.03);
  }
  // a hint of plumage texture over everything
  S.noise((x, y, z) => 0.0012 * (vnoise3(x * 90, y * 90, z * 90) - 0.5), 0.0012);
  S.bounds([-0.24, -0.01, -0.36], [0.24, 1.03, 0.26]);
  return meshSculpt(S, cell, 1, { aoScale: 0.012 }).geometry;
}

function sculptBill() {
  const S = new Sculpt();
  S.add(cone([0, 0.972, 0.214], [0, 0.962, 0.256], 0.0105, 0.0022), 0, 0.004);
  // the slight hook of the upper mandible
  S.add(cone([0, 0.966, 0.25], [0, 0.958, 0.259], 0.004, 0.0015), 0, 0.003);
  S.bounds([-0.02, 0.945, 0.2], [0.02, 0.99, 0.27]);
  return meshSculpt(S, 0.0012, 1, { aoScale: 0.003 }).geometry;
}

// ================================================================ the crest
const CREST_GLSL = /* glsl */ `
void crestPattern(vec2 uv, out vec3 col, out float alpha, out float irid){
  // a bare shaft with a small fan-shaped tip (a spatula of blue-green barbs)
  float x = uv.x - 0.5; float y = uv.y;
  alpha = 0.0; col = vec3(0.0); irid = 0.0;
  if (abs(x) < 0.05*(1.0 - 0.5*y)) { alpha = 1.0; col = vec3(0.10, 0.10, 0.12); }
  float ty = (y - 0.78) / 0.22;
  float r = length(vec2(x/0.5, ty*0.9));
  if (ty > -0.15 && r < 1.0 && y < 1.0) {
    alpha = 1.0;
    col = mix(vec3(0.02, 0.25, 0.55), vec3(0.05, 0.45, 0.38), r);
    irid = 1.0;
  }
}
`;

function crestMaterial(env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 480], envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCUv = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCUv;\n' + CREST_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvec3 cCol; float cA, cIrid; crestPattern(vCUv, cCol, cA, cIrid); if (cA < 0.5) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = cCol;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\nmaterial.iridescence = cIrid;\n#endif');
  };
  return m;
}

// ================================================================ the peacock
interface FeatherDef {
  row: number;
  phi: number;
  L: number;
  W: number;
  seed: number;
  eye: number;
  fish: number;
  delay: number;
}

export class Peacock {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private bird = new THREE.Group();
  private head = new THREE.Group();
  private train: THREE.InstancedMesh;
  private crest: THREE.InstancedMesh;
  private defs: FeatherDef[] = [];
  private tu: { uT: { value: number }; uShiver: { value: number }; uIrid: { value: number } };
  private eyes: THREE.Mesh[] = [];
  /** aB per feather; its w is the drape (see DRAPE) */
  private drape: THREE.InstancedBufferAttribute;
  constructor(o: { env: THREE.Texture; crest?: boolean; quality?: 'hero' | 'cameo' }) {
    const env = o.env;
    this.group.add(this.bird);
    // ---- the train
    const rows = [
      { L: 0.42, n: 11, eye: 0.62 },
      { L: 0.6, n: 15, eye: 0.72 },
      { L: 0.78, n: 19, eye: 0.82 },
      { L: 0.96, n: 23, eye: 0.9 },
      { L: 1.14, n: 27, eye: 0.96 },
      { L: 1.32, n: 31, eye: 1.0 },
      { L: 1.5, n: 35, eye: 1.04 },
    ];
    const PHI = 1.72; // the fan's half-spread (radians from vertical)
    let id = 0;
    rows.forEach((r, k) => {
      for (let i = 0; i < r.n; i++) {
        const u = (i + 0.5 + (k % 2 ? 0.5 : 0)) / (r.n + 0.5);
        const phi = (u * 2 - 1) * PHI * (0.9 + 0.1 * (k / (rows.length - 1)));
        const edge = Math.abs(phi) / PHI;
        this.defs.push({
          row: k,
          phi: phi + (h1(id * 3.3) - 0.5) * 0.03,
          L: r.L * (0.97 + 0.06 * h1(id * 1.7)) * (1 - 0.06 * edge * edge),
          W: 0.15 * (0.8 + 0.25 * r.eye),
          seed: h1(id * 9.1),
          eye: r.eye * (0.95 + 0.1 * h1(id * 4.9)),
          fish: 0,
          delay: 0,
        });
        id++;
      }
    });
    // fishtail feathers along the outermost edges (no eye)
    for (let i = 0; i < 16; i++) {
      const side = i < 8 ? -1 : 1;
      const k = i % 8;
      this.defs.push({ row: 7, phi: side * (PHI * 0.9 + k * 0.022), L: 1.0 + 0.5 * h1(i * 2.1) - k * 0.03, W: 0.13, seed: h1(i * 5.5 + 40), eye: 0, fish: 1, delay: 0 });
    }
    // the long upper rows sit behind the short ones; render back to front
    this.defs.sort((a, b) => b.row - a.row);
    const n = this.defs.length;
    const geo = featherGeometry();
    const aF = new Float32Array(n * 4);
    const aB = new Float32Array(n * 4);
    this.defs.forEach((d, i) => {
      aF.set([d.L, d.W, d.seed, Math.max(0.01, d.eye)], i * 4);
      aB.set([0.04 + 0.03 * d.seed, d.fish, d.seed, 0], i * 4);
    });
    geo.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4));
    this.drape = new THREE.InstancedBufferAttribute(aB, 4);
    geo.setAttribute('aB', this.drape);
    const tm = trainMaterial(env);
    this.tu = tm.u;
    this.train = new THREE.InstancedMesh(geo, tm.mat, n);
    this.train.customDepthMaterial = trainDepth();
    this.train.castShadow = true;
    this.train.frustumCulled = false;
    this.bird.add(this.train);
    // ---- the crest
    const cg = new THREE.PlaneGeometry(0.012, 0.07, 1, 6);
    cg.translate(0, 0.035, 0);
    const nc = o.crest === false ? 0 : 24;
    this.crest = new THREE.InstancedMesh(cg, crestMaterial(env), Math.max(1, nc));
    this.crest.count = nc;
    const cm = new THREE.Matrix4();
    for (let i = 0; i < nc; i++) {
      const u = i / (nc - 1);
      const a = (u * 2 - 1) * 0.55;
      const back = -0.25 - 0.15 * h1(i * 3.7);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(back, 0, -a, 'YXZ'));
      const L = 0.85 + 0.25 * Math.cos(a * 2) + 0.08 * h1(i);
      cm.compose(V(Math.sin(a) * 0.006, 0.0, -0.004 + 0.004 * h1(i * 2)), q, V(1, L, 1));
      this.crest.setMatrixAt(i, cm);
    }
    this.crest.position.set(0, 1.005, 0.17);
    this.head.add(this.crest);
    // eyes: glossy dark beads
    const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x0c0806, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 1.2 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 16, 10), eyeM);
      e.position.set(s * 0.027, 0.983, 0.192);
      this.head.add(e);
      this.eyes.push(e);
    }
    // the head group pivots at the neck's top
    this.head.position.set(0, 0, 0);
    this.bird.add(this.head);
    this.ready = (async () => {
      const cell = o.quality === 'cameo' ? 0.009 : 0.0055;
      const bodyG = sculptBody(cell);
      const body = new THREE.Mesh(bodyG, bodyMaterial(env, 'body'));
      body.castShadow = true;
      body.receiveShadow = true;
      this.bird.add(body);
      const bill = new THREE.Mesh(sculptBill(), bodyMaterial(env, 'bill'));
      bill.castShadow = true;
      this.head.add(bill);
      applyStudioEnv(this.group, env);
    })();
  }

  /** rowLag: how far each row trails the next in the lift (a share of it; default 0.04: the rows fan apart as they rise; small keeps the train together) */
  pose(p: { t: number; fan: number; shiver?: number; head?: { yaw?: number; pitch?: number }; show?: { body?: boolean; train?: boolean }; drape?: number; rowLag?: number }) {
    const drapeK = clamp01(p.drape ?? 1);
    const f = clamp01(p.fan);
    const lift = sm(f / 0.6);
    const spread = sm((f - 0.25) / 0.75);
    this.tu.uT.value = p.t;
    this.tu.uShiver.value = (p.shiver ?? 0) * sm((f - 0.8) / 0.2);
    const O = PEACOCK.fanOrigin;
    const m = new THREE.Matrix4();
    const dir = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const xax = new THREE.Vector3();
    const rot = new THREE.Matrix4();
    this.defs.forEach((d, i) => {
      // per-row lag: the inner rows lead the lift, the outer rows lead the spread
      const lag = p.rowLag ?? 0.04;
      const lf = sm((lift - lag * (6 - Math.min(6, d.row))) / (1 - 6 * lag));
      const dr = (1 - sm(lf / DRAPE.release)) * drapeK;
      this.drape.setW(i, dr);
      const sp = sm((spread - 0.03 * Math.abs(d.phi)) / (1 - 0.05));
      const phi = d.phi * (0.2 + 0.8 * sp) * (1 - (1 - DRAPE.narrow) * dr);
      // in the fan plane (facing +z): pointing up at angle phi from vertical
      dir.set(Math.sin(phi), Math.cos(phi), 0);
      nrm.set(0, 0, 1);
      // the cup: the fan curves toward the viewer at its edges; the train droops when trailing
      const edge = Math.abs(d.phi) / 1.72;
      const cupA = (0.12 + 0.34 * edge * edge) * lf;
      rot.makeRotationAxis(V(Math.cos(phi), -Math.sin(phi), 0), cupA);
      dir.applyMatrix4(rot);
      nrm.applyMatrix4(rot);
      // tilt back: at lf = 0 the feathers point behind and down (trailing on the ground)
      const tilt = -(Math.PI / 2 + 0.3) * (1 - lf);
      rot.makeRotationX(tilt);
      dir.applyMatrix4(rot);
      nrm.applyMatrix4(rot);
      xax.crossVectors(dir, nrm).normalize();
      nrm.crossVectors(xax, dir).normalize();
      m.makeBasis(xax, dir, nrm);
      m.scale(V(d.L, d.L, d.L));
      // rooted at the rump; longer rows sit a hair further back
      m.setPosition(O.x + Math.sin(phi) * 0.02, O.y + (1 - lf) * -0.02, O.z - d.row * 0.012 * lf - (1 - lf) * 0.02 * d.row);
      this.train.setMatrixAt(i, m);
    });
    this.train.instanceMatrix.needsUpdate = true;
    this.drape.needsUpdate = true;
    // head turns (the neck's top is the pivot)
    const yaw = p.head?.yaw ?? 0;
    const pitch = p.head?.pitch ?? 0;
    this.head.position.set(0, 0.94, 0.166);
    this.head.rotation.set(pitch, yaw, 0, 'YXZ');
    this.head.children.forEach((c) => {
      if (!c.userData.offset) {
        c.userData.offset = true;
        c.position.sub(V(0, 0.94, 0.166));
      }
    });
    this.train.visible = p.show?.train ?? true;
    for (const c of this.bird.children) if (c !== this.train) c.visible = p.show?.body ?? true;
  }

  anchors() {
    this.group.updateMatrixWorld(true);
    const w = (v: THREE.Vector3) => this.group.localToWorld(v.clone());
    const O = PEACOCK.fanOrigin;
    return {
      head: this.eyes[1].getWorldPosition(new THREE.Vector3()).add(V(0, 0.02, 0)),
      eye: this.eyes[1].getWorldPosition(new THREE.Vector3()),
      breast: w(V(0, 0.55, 0.2)),
      fanCenter: w(O.clone().add(V(0, 0.75, 0))),
      fanTop: w(O.clone().add(V(0, PEACOCK.fanRadius, 0.2))),
      fanLeft: w(O.clone().add(V(-PEACOCK.fanRadius * 0.95, 0.35, 0.3))),
      fanRight: w(O.clone().add(V(PEACOCK.fanRadius * 0.95, 0.35, 0.3))),
    };
  }

  /** world positions of the eyes of up to n train feathers (current pose) */
  featherTips(n: number) {
    const out: THREE.Vector3[] = [];
    const m = new THREE.Matrix4();
    this.group.updateMatrixWorld(true);
    const step = Math.max(1, Math.floor(this.defs.length / n));
    for (let i = 0; i < this.defs.length && out.length < n; i += step) {
      this.train.getMatrixAt(i, m);
      const d = this.defs[i];
      const tip = V(0, 1 - 0.07 / d.L, 0).applyMatrix4(m);
      out.push(this.train.localToWorld(tip));
    }
    return out;
  }
}

// ================================================================ one loose feather
export class PeacockFeather {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private u: { uT: { value: number }; uShiver: { value: number }; uIrid: { value: number } };
  constructor(o: { env: THREE.Texture; length?: number; seed?: number; fish?: boolean }) {
    const L = o.length ?? 0.9;
    const geo = featherGeometry();
    geo.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array([L, 0.15, o.seed ?? 0.37, 1.0]), 4));
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array([0.05, o.fish ? 1 : 0, o.seed ?? 0.37, 0]), 4));
    const tm = trainMaterial(o.env);
    this.u = tm.u;
    this.mesh = new THREE.InstancedMesh(geo, tm.mat, 1);
    this.mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(L, L, L));
    this.mesh.customDepthMaterial = trainDepth();
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }
  pose(p: { pos: THREE.Vector3Like; quat?: THREE.Quaternion; curl?: number; t?: number; flutter?: number }) {
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    if (p.quat) this.group.quaternion.copy(p.quat);
    const a = this.mesh.geometry.getAttribute('aB') as THREE.InstancedBufferAttribute;
    a.setX(0, 0.05 + (p.curl ?? 0) * 0.3);
    a.needsUpdate = true;
    this.u.uT.value = p.t ?? 0;
    this.u.uShiver.value = p.flutter ?? 0;
  }
}
