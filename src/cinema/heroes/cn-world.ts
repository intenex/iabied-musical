import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { CN } from '../songs/nest/palette.ts';
import { riverStoneGeometries, wetStoneMaterial } from './cn-nest.ts';

/**
 * THE NIGHT HILL AND ITS SKY (No. 06 "Correct Nest", builder A). Every section
 * stands on this world: a long grassy hill on another planet at night, shot
 * like a nature film: real long grass moving in the wind, dew catching the
 * moon, wet river stones, fireflies; above it an alien sky with a Milky Way
 * band, two small moons, a faint horizon glow and the little yellow star (our
 * Sun, seen from very far away); a moonlight rig.
 *
 * Units: metres. The hill's crest is at the origin (ground y = 0 there); the
 * ridge runs along x; the ground falls away ~14 m over 80 m to a valley, with
 * far ridgelines (silhouettes, 220–380 m) all round. The big moon hangs over
 * the -z side (looking from +z toward the crest it backlights the grass).
 * Never move `world.group` (the grass is built in world space).
 *
 * ---------------------------------------------------------------- API
 *   const W = new CnWorld(cin, {                 // in setup()
 *     grass?: boolean,                           // the grass fields (true)
 *     stones?: number,                           // wet stones scattered in the grass near the crest (36)
 *     fireflies?: number,                        // firefly count (140)
 *     dew?: number,                              // dew sparkles on the blade tips (9000)
 *     hill?: boolean,                            // ground + far ridges (true); false = sky only
 *     nearR?: number, midR?: number,             // dense / sparse grass radii (7, 38 m)
 *   })
 *   await W.ready
 *   ctx.group.add(W.group)                       // the lights are inside W.group
 *   // every sub-frame, AFTER cin.shot(...) (the sky follows the camera):
 *   W.update(cin, {
 *     t,                                         // seconds (wind, twinkle, fireflies)
 *     wind?: number,                             // breeze strength (1 = a soft night breeze; 0 still; 2 windy)
 *     gust?: number,                             // gust waves rolling through the grass (0.6)
 *     windDir?: [x, z],                          // direction the wind blows toward ([0.8, -0.6])
 *     grassHeight?: number,                      // grass height multiplier (1; ~0.15–0.45 m blades)
 *     grassAt?: {x, z},                          // centre of the dense grass patch (default: under the
 *                                                //   camera's focus point). Keep it still within a shot.
 *     clear?: { x, z, r, press? }[],             // up to 8 circles of pressed/parted grass (nests, birds)
 *     moonlight?: number,                        // key light multiplier (1)
 *     shadowAt?: {x, z}, shadowSize?: number,    // where moon shadows are sharp (default grassAt, 3 m)
 *     sky?: SkyState,                            // see CnSky below
 *     fireflies?: number,                        // 0..1 (1)
 *     dew?: number,                              // 0..1 (1)
 *     haze?: number,                             // distance haze over the land (1)
 *   })
 *   groundY(x, z) / groundNormal(x, z)           // the hill surface (exported functions)
 *   W.sky                                        // the CnSky inside the world
 *   W.key / W.fill / W.hemi                      // the moon rig (DirectionalLight ×2, HemisphereLight)
 *   W.moonScreen(cin, 'A' | 'B' | 'sol')         // where a moon / the yellow star is on the HUD
 *
 *   The sky on its own (B's star-worlds, E's flight):
 *   const S = new CnSky(cin); group.add(S.mesh)
 *   S.update(cin, t, {
 *     stars?: 0..1,         // the star field (1). The intro fades it up from one star.
 *     milky?: 0..1,         // the Milky Way band (1)
 *     moons?: 0..1,         // both moons (1)
 *     glow?: 0..1,          // the faint horizon glow (1)
 *     cloud?: 0..1,         // thin moonlit cloud (0)
 *     sol?: 0..1,           // the little yellow star's emphasis (0.35; 1 = it twinkles and glows: outro/bridge)
 *     one?: 0..1,           // 1 = only the single "faraway star" (SKY.one) shows (intro's first frames)
 *     oneGlow?: number,     // the faraway star's soft halo, times (1)
 *     oneCore?: number,     // the faraway star's own point, times (1): the intro holds it at full strength under a dim sky
 *     defocus?: 0..1,       // how much the sky follows the lens blur (0.25; 0 = always crisp)
 *     exposure?: number,    // sky brightness (1)
 *     cool?: 0..1,          // v2's colder sky: less warm in the band, bluer (0)
 *     space?: 0..1,         // 1 = out in space: no ground, no horizon, no extinction (stars all round) (0)
 *   })
 *
 * SKY (exported) holds every direction (unit vectors, world space): the moons
 * (SKY.moonA big, SKY.moonB small), the system's own sun below the horizon
 * (SKY.sun, sets the moons' phases and the horizon glow), the Milky Way's
 * pole and core (SKY.bandPole, SKY.core), the little yellow star (SKY.sol) and
 * the intro's faraway star (SKY.one). Copy these to match the sky anywhere.
 * NIGHT_GRADE is the look the world was lit for (start from it in cin.grade).
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const N = (x: number, y: number, z: number) => V(x, y, z).normalize();

// ---------------------------------------------------------------- the sky's layout
/** the Milky Way's core (galactic centre): low over the -z horizon, right of the big moon */
const CORE = N(0.42, 0.2, -1);
/** a second point on the band: it climbs from the core up past the zenith */
const BAND2 = N(-0.25, 1, 0.35);
export const SKY = {
  /** the big moon: low over the -z side, left of the core (angular radius in radians) */
  moonA: N(-0.42, 0.33, -1),
  moonAR: 0.0115,
  /** the small moon: high on the +x side */
  moonB: N(0.78, 0.66, -0.12),
  moonBR: 0.0052,
  /** the system's own sun, below the horizon (lights the moons: A gibbous, B a half moon) */
  sun: N(0.78, -0.36, 0.52),
  core: CORE,
  bandPole: CORE.clone().cross(BAND2).normalize(),
  /** the little yellow star: our Sun, seen from the birds' world (outro, bridge) */
  sol: N(-0.08, 0.6, -0.8),
  /** the intro's single faraway star (the first thing on screen) */
  one: N(0.05, 0.93, -0.36),
};

/** the grade the world is lit for: a moonlit nature film (sections start here and tune) */
export const NIGHT_GRADE = {
  exposure: 1.0,
  bloom: 0.32,
  bloomRadius: 0.85,
  halation: 0.22,
  vignette: 0.42,
  aberration: 0.35,
  grain: 0.045,
  contrast: 1.04,
  saturation: 0.92,
  lift: [0.006, 0.008, 0.014] as [number, number, number],
};

// ---------------------------------------------------------------- the hill (JS + GLSL, identical)
const H_OFF = 0.25 * Math.sin(1.3) * Math.sin(0.4);
/** the crest is smooth within this radius (m), undulating fully beyond the second */
const CREST_FLAT = [2.5, 7];
/** ground height at (x, z): the crest at the origin, a ridge along x, gentle undulations */
export function groundY(x: number, z: number) {
  const qx = x / 1.8;
  const r2 = qx * qx + z * z;
  let h = 16 * (Math.exp(-r2 / (2 * 40 * 40)) - 1);
  // the crest itself is smooth (a flat-ish hilltop for the birds and the nests); undulations further out
  const rr = Math.hypot(x, z);
  const und = rr < CREST_FLAT[0] ? 0 : rr > CREST_FLAT[1] ? 1 : ((rr - CREST_FLAT[0]) / (CREST_FLAT[1] - CREST_FLAT[0])) ** 2 * (3 - 2 * ((rr - CREST_FLAT[0]) / (CREST_FLAT[1] - CREST_FLAT[0])));
  h += 0.25 * Math.sin(x * 0.21 + 1.3) * Math.sin(z * 0.17 + 0.4);
  h += und * (0.12 * Math.sin(x * 0.53 + z * 0.31) + 0.05 * Math.sin(x * 1.7 + 0.5) * Math.sin(z * 1.3 + 1.1));
  return h - H_OFF;
}
export function groundNormal(x: number, z: number) {
  const e = 0.05;
  const dx = (groundY(x + e, z) - groundY(x - e, z)) / (2 * e);
  const dz = (groundY(x, z + e) - groundY(x, z - e)) / (2 * e);
  return V(-dx, 1, -dz).normalize();
}
const H_GLSL = /* glsl */ `
float groundY(vec2 p){
  vec2 q = vec2(p.x/1.8, p.y);
  float h = 16.0*(exp(-dot(q,q)/3200.0) - 1.0);
  float und = smoothstep(${CREST_FLAT[0].toFixed(2)}, ${CREST_FLAT[1].toFixed(2)}, length(p));
  h += 0.25*sin(p.x*0.21+1.3)*sin(p.y*0.17+0.4);
  h += und * (0.12*sin(p.x*0.53 + p.y*0.31) + 0.05*sin(p.x*1.7+0.5)*sin(p.y*1.3+1.1));
  return h - ${H_OFF.toFixed(6)};
}
`;

// ---------------------------------------------------------------- the sky
/** the Milky Way's great rift (dust lane): its half-width (radians of latitude, varied ±35% by noise), how dark
 *  its core gets (0..1), and the darkness where the lane thins (× depth): one continuous lane, never black holes */
const RIFT = { w: 0.042, depth: 0.78, floor: 0.45 };
/**
 * THE STAR FIELD'S DEPTH AND SCALE (sweep 10). `?cnstars=0` shows the sky as it was (for a pair).
 *   count     how many first-magnitude stars the whole sky holds (a 16:9 frame sees three or four of them)
 *   seed      their places: fixed in the sky, so a star never pops; change it to move every one of them
 *   flux      the brightest one's core (the others run down to a third of it; few are bright)
 *   glow      the soft halo round each (0 = none); `glowPx` its radius in 1080p pixels
 *   spikes    four faint glints (0 = none); `spikePx` their length in 1080p pixels
 *   twinkle   slow scintillation (0 = steady)
 *   size      how much the old layers' brightest stars grow with their magnitude (0 = every star one pixel wide)
 *   color     how far every star's tint leaves white (1 = as before): warm orange giants, blue-white hot stars
 *   keepOff   radians kept clear round the moons, the little yellow star and the intro's faraway star
 *   softCells when the lens throws the sky out of focus, each old-layer star's disc fades over this fraction of its
 *             grid cell instead of being cut at the cell's wall (0 = the hard cut: triangles and squares in the blur)
 */
const STARS_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnstars') === '0');
export const STAR_LOOK = {
  count: 72,
  seed: 11,
  flux: 7,
  glow: 0.07,
  glowPx: 4,
  spikes: 0.1,
  spikePx: 9,
  twinkle: 0,
  size: 0.8,
  color: 1.5,
  keepOff: 0.14,
  softCells: 0.25,
};
// ---------------------------------------------------------------- the sky
export interface SkyState {
  oneGlow?: number;
  oneCore?: number;
  stars?: number;
  milky?: number;
  moons?: number;
  glow?: number;
  cloud?: number;
  sol?: number;
  one?: number;
  defocus?: number;
  exposure?: number;
  cool?: number;
  space?: number;
}

const SKY_VS = /* glsl */ `
  uniform mat4 uBaseView, uBaseProj; uniform vec2 uJit, uRes;
  varying vec3 vRay;
  void main(){
    vec2 ndc = position.xy;
    // the ray through this pixel for the unjittered camera, nudged by this sub-frame's pixel jitter (AA)
    vec2 q = ndc - uJit * 2.0 / uRes;
    mat4 iP = inverse(uBaseProj); mat4 iV = inverse(uBaseView);
    vec4 v = iP * vec4(q, 1.0, 1.0); v /= v.w;
    vRay = (iV * vec4(v.xyz, 0.0)).xyz;
    gl_Position = vec4(ndc, 0.99999, 1.0);
  }
`;

const SKY_FS = /* glsl */ `
  uniform float uOneGlow, uOneCore;
  uniform float uT, uStars, uMilky, uMoons, uGlow, uCloud, uSol, uOne, uExp, uCool, uPix, uBlur, uSpace;
  uniform vec3 uMoonA, uMoonB, uSun, uPole, uCore, uSolDir, uOneDir;
  uniform float uMoonAR, uMoonBR;
  #define NB ${STAR_LOOK.count}
  #define STAR_SOFT ${STARS_ON && STAR_LOOK.softCells > 0 ? 1 : 0}
  #define STAR_SOFT_W ${Math.max(0.01, STAR_LOOK.softCells).toFixed(3)}
  uniform vec4 uBright[NB];   // the first-magnitude stars: xyz direction, w temperature 0..1
  uniform float uBrightF[NB]; // their magnitude 0..1
  uniform vec4 uStarLook;     // flux, glow, spikes, twinkle
  uniform vec4 uStarLook2;    // glowPx, spikePx, size, color
  uniform vec2 uRes;
  varying vec3 vRay;
  #define RIFT_W ${RIFT.w.toFixed(4)}
  #define RIFT_DEPTH ${RIFT.depth.toFixed(3)}
  #define RIFT_FLOOR ${RIFT.floor.toFixed(3)}
  ${NOISE}
  vec3 hash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float fbmS(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.07+11.3; a*=0.5; } return s; }
  // blackbody-ish star tint from a 0..1 temperature
  vec3 starTint(float k){
    vec3 c = mix(vec3(1.0, 0.62, 0.38), vec3(1.0, 0.93, 0.84), smoothstep(0.0, 0.45, k));
    c = mix(c, vec3(0.72, 0.82, 1.0), smoothstep(0.55, 1.0, k));
    // push the tint away from white (uStarLook2.w = 1 leaves it as it was)
    return max(mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, uStarLook2.w), 0.0);
  }
  // the first-magnitude stars: fixed places, a tight core, a small soft glow, four faint glints
  vec3 brightStars(vec3 d){
    vec3 acc = vec3(0.0);
    if(uStarLook.x <= 0.0) return acc;
    float px = uPix * uRes.y / 1080.0; // a 1080p pixel: the glow keeps its size in the frame at any resolution
    float reach = px * (uStarLook2.y * 5.0 + 20.0) + uBlur * 3.0;
    float sharp = 1.0 - smoothstep(px, px * 3.0, uBlur);
    for(int i = 0; i < NB; i++){
      vec3 sd = uBright[i].xyz;
      if(dot(d, sd) < 0.99) continue;
      float ang = length(cross(d, sd));
      if(ang > reach) continue;
      float b = uBrightF[i];
      float s0 = max(px * (0.8 + 0.5*b), uPix * 0.62);
      float sig = max(s0, uBlur);
      float core = exp(-0.5*ang*ang/(sig*sig)) * (s0*s0)/(sig*sig);
      float hr = max(px * uStarLook2.x, uBlur * 1.5);
      float halo = uStarLook.y * (0.3 + 0.7*b) * (exp(-ang/hr) + 0.22*exp(-ang/(hr*3.5))) * (px*uStarLook2.x/hr);
      vec3 su = normalize(cross(sd, vec3(0.0, 1.0, 0.0))); vec3 sv = cross(su, sd);
      float gx = dot(d - sd, su) / px; float gy = dot(d - sd, sv) / px;
      float L = uStarLook2.y * (0.5 + 0.5*b);
      float spike = (exp(-abs(gy)*1.4) * exp(-abs(gx)/L) + exp(-abs(gx)*1.4) * exp(-abs(gy)/L)) * uStarLook.z * b * sharp;
      float fi = float(i);
      float tw = 1.0 + uStarLook.w * (vnoise(vec3(fi*17.3, uT*(2.0 + 3.0*fract(fi*0.37)), 5.1)) - 0.5);
      acc += starTint(uBright[i].w) * tw * (uStarLook.x * (0.35 + 0.65*b) * core + halo + spike);
    }
    return acc;
  }
  // one layer of point stars on a 3D cell grid (one star per cell, kept off the cell walls, so only the
  // pixel's own cell is tested); gaussian footprint never smaller than a pixel (AA) and widened by the blur
  vec3 starLayer(vec3 d, float scale, float density, float bright, float seed, float sig0){
    vec3 p = d * scale;
    vec3 c = floor(p);
    vec3 h = hash33(c + seed);
    if(h.x > density) return vec3(0.0);
    vec3 sp = c + 0.25 + 0.5*hash33(c + seed + 7.1);
    vec3 sd = normalize(sp);
    float ang = length(cross(d, sd));
    if(dot(d, sd) < 0.0) return vec3(0.0);
    // magnitude: many faint, few bright (power law); the bright ones are a little wider too (uStarLook2.z)
    float m = pow(h.y, 9.0);
    float s1 = uPix*0.62 * (1.0 + uStarLook2.z * m);
    float sig = max(max(sig0, s1), uBlur);
    float flux = bright * (0.015 + 0.25*h.y*h.y + 3.0*m);
    // a slow scintillation, stronger near the horizon
    float tw = 1.0 + (0.18 + 0.5*(1.0 - smoothstep(0.0, 0.35, d.y))) * (vnoise(vec3(h.z*91.0, uT*(3.0 + 5.0*h.x), 3.7)) - 0.5);
    // out of focus a star carries the light it had before the lift (the extra width is an in-focus look), and
    // its disc fades out toward its cell's walls instead of being cut by them (the cut drew triangles and squares)
    float oof = smoothstep(s1, s1*3.0, uBlur);
    float sN = mix(s1, uPix*0.62, oof);
    float g = exp(-0.5*ang*ang/(sig*sig)) * (sN*sN) / (sig*sig);
    #if STAR_SOFT
    vec3 cf = fract(p);
    vec3 cw = smoothstep(0.0, STAR_SOFT_W, cf) * smoothstep(0.0, STAR_SOFT_W, 1.0 - cf);
    g *= mix(1.0, cw.x*cw.y*cw.z, oof);
    #endif
    return starTint(h.z) * flux * tw * g;
  }
  float milkyBand(vec3 d, out float lat, out float lon){
    lat = asin(clamp(dot(d, uPole), -1.0, 1.0));
    vec3 e1 = uCore; vec3 e2 = normalize(cross(uPole, uCore));
    lon = atan(dot(d, e2), dot(d, e1));
    float coreK = exp(-lon*lon/0.55);
    float w = 0.16 + 0.12*coreK;
    return exp(-lat*lat/(2.0*w*w));
  }
  vec3 moonDisc(vec3 d, vec3 m, float R, vec3 alb, float seed, inout float occl){
    float cosA = dot(d, m);
    float ang = acos(clamp(cosA, -1.0, 1.0));
    float aa = max(uPix, uBlur) * 1.2;
    float inside = 1.0 - smoothstep(R - aa*0.5, R + aa*0.5, ang);
    vec3 col = vec3(0.0);
    // a soft halo (moonlight scattered in the air) whether or not we're on the disc
    float halo = exp(-ang/(R*2.5)) * 0.035 + exp(-ang/(R*12.0)) * 0.008;
    col += alb * halo;
    if(inside <= 0.0) return col;
    vec3 u = normalize(cross(m, vec3(0.0, 1.0, 0.0)));
    vec3 v = cross(u, m);
    float x = dot(d, u) / R; float y = dot(d, v) / R;
    float r2 = min(x*x + y*y, 1.0);
    vec3 n = normalize(x*u + y*v - sqrt(1.0 - r2)*m);
    float lam = max(dot(n, uSun), 0.0);
    // the terminator is soft, the limb a little darker
    lam = smoothstep(-0.02, 0.25, dot(n, uSun)) * (0.55 + 0.45*lam);
    vec3 q = n * 3.0 + seed;
    float maria = smoothstep(0.42, 0.62, fbmS(q*1.3));
    float crater = 0.0;
    for(int i=0;i<2;i++){
      vec3 cq = n * (7.0 + 9.0*float(i)) + seed*3.1;
      vec3 cc = floor(cq); vec3 f = fract(cq) - 0.5 - 0.3*(hash33(cc) - 0.5);
      float rr = length(f);
      crater += (smoothstep(0.32, 0.22, rr) * 0.18 - smoothstep(0.36, 0.32, rr)*smoothstep(0.30, 0.34, rr)*0.25) * step(0.5, hash33(cc+2.0).x);
    }
    float detail = 0.86 + 0.28*fbmS(n*24.0 + seed);
    vec3 surf = alb * (1.0 - 0.38*maria) * detail * (1.0 - crater);
    // planetshine: the night side is not quite black
    vec3 lit = surf * (lam * 1.15 + 0.02);
    col = mix(col, lit, inside);
    occl = max(occl, inside);
    return col;
  }
  void main(){
    vec3 d = normalize(vRay);
    float occl = 0.0;
    // out in space there is no horizon: every horizon term sees 'straight up'
    float el = mix(d.y, 1.0, uSpace);
    // ---- base night sky: deep blue at the zenith, lighter toward the horizon (airglow), dark below
    vec3 zen = vec3(0.0035, 0.0055, 0.014);
    vec3 hor = vec3(0.012, 0.022, 0.040);
    float hz = 1.0 - smoothstep(-0.02, 0.45, el);
    vec3 col = mix(zen, hor, hz*hz) * mix(1.0, 0.6, uSpace);
    // airglow: a faint green-teal band ~8 degrees up, all round
    col += vec3(0.006, 0.016, 0.011) * exp(-pow((el - 0.12)/0.08, 2.0)) * uGlow * (1.0 - uSpace);
    // the faint horizon glow toward the hidden sun (warm, low)
    vec2 sa = normalize(uSun.xz); float az = max(dot(normalize(d.xz + 1e-5), sa), 0.0);
    col += vec3(0.05, 0.03, 0.018) * pow(az, 6.0) * exp(-max(el, 0.0)/0.07) * uGlow * (1.0 - uSpace);
    col += vec3(0.010, 0.016, 0.026) * exp(-max(el, 0.0)/0.05) * uGlow * (1.0 - uSpace);
    // moon-lit sky brightening around the big moon (wide)
    float mA = max(dot(d, uMoonA), 0.0);
    col += vec3(0.012, 0.017, 0.028) * pow(mA, 8.0) * uMoons;
    // ---- the Milky Way: a band of unresolved stars, star clouds, dust lanes, a warm core
    float lat, lon;
    float band = milkyBand(d, lat, lon);
    float coreK = exp(-lon*lon/0.35);
    vec3 bp = d * 4.0;
    // fine structure fades with the blur (no swimming detail when the lens is wide open)
    float sharp = 1.0 - smoothstep(0.0, 0.004, uBlur);
    float clouds = fbmS(bp*1.6 + 3.0);
    float fine = mix(0.5, vnoise(d*90.0)*0.5 + vnoise(d*190.0)*0.5, sharp);
    float glowB = band * (0.35 + 0.9*clouds) * (0.75 + 0.5*fine);
    // dust: the great rift along the band's centre line, a CONTINUOUS lane whose width and depth vary, its edges
    // frayed by fine wisps (it was a hard threshold on one noise: a chain of separate near-black blobs)
    float rw = RIFT_W * (0.65 + 0.7*fbmS(bp*1.3 + 5.0));
    float wob = 0.025*sin(lon*3.0) + 0.02*(fbmS(bp*3.1 + 2.0) - 0.5);
    float rift = exp(-pow((lat + wob)/rw, 2.0)) * mix(RIFT_FLOOR, 1.0, smoothstep(0.3, 0.7, fbmS(bp*2.4 + 9.0)));
    float wisp = smoothstep(0.48, 0.78, fbmS(bp*8.0 + 4.0)) * exp(-pow((lat + wob)/(rw*2.4), 2.0));
    float dust = clamp(rift*RIFT_DEPTH + wisp*0.3 + smoothstep(0.55, 0.75, fbmS(bp*5.0 + 1.0)) * band * 0.45, 0.0, 0.85);
    vec3 bandCol = mix(vec3(0.62, 0.70, 0.95), vec3(1.0, 0.86, 0.68), coreK*(1.0 - uCool));
    // faint pink emission nebulae dotted along the band
    float neb = smoothstep(0.62, 0.8, fbmS(bp*3.0 + 21.0)) * band;
    vec3 milky = (bandCol * glowB * (0.055 + 0.11*coreK) + vec3(0.06, 0.02, 0.03)*neb*(1.0 - uCool)) * (1.0 - dust);
    col += milky * uMilky * smoothstep(-0.05, 0.12, el);
    // ---- stars: three layers; denser and brighter inside the band
    float ext = smoothstep(-0.02, 0.18, el); // extinction near the horizon
    vec3 st = vec3(0.0);
    st += starLayer(d, 38.0, 0.30, 2.2, 4.0, 0.0);
    st += starLayer(d, 105.0, 0.10 + 0.35*band, 0.55 + 0.4*band, 1.0, 0.0) * (1.0 - dust*0.8);
    st += starLayer(d, 290.0, 0.015 + 0.30*band, 0.10 + 0.25*band, 2.0, 0.0) * (1.0 - dust);
    st += brightStars(d);
    // the intro's one faraway star fades in first; everything else waits on uOne
    float oneA = acos(clamp(dot(d, uOneDir), -1.0, 1.0));
    float oneSig = max(uPix*0.7, uBlur);
    vec3 oneStar = vec3(1.0, 0.94, 0.86) * 9.0 * uOneCore * exp(-0.5*oneA*oneA/(oneSig*oneSig)) * (uPix*uPix*0.49)/(oneSig*oneSig);
    oneStar += vec3(1.0, 0.9, 0.78) * (0.05 * exp(-oneA/(uPix*6.0)) + 0.012 * exp(-oneA/(uPix*30.0))) * uOne * uOneGlow;
    oneStar *= 1.0 + 0.25*sin(uT*2.3) * sin(uT*3.7 + 1.0);
    // the little yellow star (our Sun): a steady warm point, a soft glow when emphasised
    float solA = acos(clamp(dot(d, uSolDir), -1.0, 1.0));
    float solSig = max(uPix*(0.8 + 0.7*uSol), uBlur);
    float solTw = 1.0 + uSol*0.35*(vnoise(vec3(uT*4.0, 1.0, 2.0)) - 0.5);
    // a STAR, not a moon: a tight warm point that never grows a disc, a soft warm halo and fine
    // four-point glints when emphasised (so it reads as a sun far away, distinct from the moons)
    float solCore = exp(-0.5*solA*solA/(solSig*solSig)) * (uPix*uPix*0.56)/(solSig*solSig);
    vec3 solStar = vec3(1.0, 0.76, 0.34) * (2.0 + 14.0*uSol) * solTw * solCore;
    solStar += vec3(1.0, 0.7, 0.3) * uSol * (0.09 * exp(-solA/(uPix*3.5)) + 0.02 * exp(-solA/(uPix*16.0)));
    {
      vec3 su = normalize(cross(uSolDir, vec3(0.0, 1.0, 0.0))); vec3 sv = cross(su, uSolDir);
      float gx = dot(d - uSolDir, su) / uPix; float gy = dot(d - uSolDir, sv) / uPix;
      float spike = exp(-abs(gy)*1.6) * exp(-abs(gx)/(7.0 + 9.0*uSol)) + exp(-abs(gx)*1.6) * exp(-abs(gy)/(7.0 + 9.0*uSol));
      solStar += vec3(1.0, 0.8, 0.45) * spike * 0.16 * uSol * solTw * step(0.0, dot(d, uSolDir));
    }
    float field = uStars * (1.0 - uOne);
    col += (st * field + solStar * max(field, uSol)) * ext;
    col += oneStar * max(uOne, uStars) * ext;
    // ---- thin moonlit cloud (a high layer projected onto a plane)
    if(uCloud > 0.0 && el > 0.0){
      vec2 cp = d.xz / max(el, 0.04) * 1.2 + vec2(uT*0.01, uT*0.004);
      float cd = smoothstep(0.45, 0.85, fbmS(vec3(cp*1.4, 0.3)) * (0.7 + 0.6*fbmS(vec3(cp*0.3, 5.0))));
      cd *= uCloud * smoothstep(0.0, 0.12, el);
      float fwd = pow(max(dot(d, uMoonA), 0.0), 18.0);
      vec3 cl = vec3(0.020, 0.026, 0.040) + vec3(0.25, 0.27, 0.30) * fwd;
      col = mix(col, cl, cd*0.85);
    }
    // ---- the moons (drawn over the stars; they hide what's behind them)
    vec3 mcol = vec3(0.0);
    mcol += moonDisc(d, uMoonA, uMoonAR, vec3(0.82, 0.84, 0.88), 1.7, occl);
    mcol += moonDisc(d, uMoonB, uMoonBR, vec3(0.92, 0.84, 0.76), 5.3, occl);
    col = col * (1.0 - occl * uMoons) + mcol * uMoons;
    // below the horizon: the dark land (the ridges cover most of it)
    col *= smoothstep(-0.12, 0.0, el) * 0.9 + 0.1;
    gl_FragColor = vec4(col * uExp, 1.0);
  }
`;

/** the first-magnitude stars' places, temperatures and magnitudes (seeded: the same sky in every shot and render) */
const BRIGHT = (() => {
  let a = STAR_LOOK.seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const avoid = [SKY.moonA, SKY.moonB, SKY.sol, SKY.one];
  const dir: THREE.Vector4[] = [];
  const mag: number[] = [];
  const n = STAR_LOOK.count;
  let guard = 0;
  while (dir.length < n && guard++ < 20000) {
    const y = rnd() * 1.9 - 0.95;
    const ph = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    const v = new THREE.Vector3(r * Math.cos(ph), y, r * Math.sin(ph));
    const kt = rnd();
    if (avoid.some((m) => v.angleTo(m) < STAR_LOOK.keepOff)) continue;
    if (dir.some((q) => v.angleTo(new THREE.Vector3(q.x, q.y, q.z)) < 0.16)) continue;
    // one in five warm, one in four blue-white, the rest near white
    const temp = kt < 0.2 ? 0.04 + 0.16 * rnd() : kt < 0.75 ? 0.4 + 0.2 * rnd() : 0.8 + 0.2 * rnd();
    dir.push(new THREE.Vector4(v.x, v.y, v.z, temp));
    // few are bright: the i-th of n gets ((i+1)/n)^2.5
    mag.push(Math.pow((dir.length) / n, 2.5));
  }
  while (dir.length < n) { dir.push(new THREE.Vector4(0, -1, 0, 0.5)); mag.push(0); }
  return { dir, mag };
})();

export class CnSky {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(cin: Cinema) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uBaseView: cin.lensUniforms.uBaseView,
        uBaseProj: cin.lensUniforms.uBaseProj,
        uJit: { value: new THREE.Vector2() },
        uRes: { value: new THREE.Vector2(cin.pxW, cin.pxH) },
        uT: { value: 0 },
        uStars: { value: 1 },
        uMilky: { value: 1 },
        uMoons: { value: 1 },
        uGlow: { value: 1 },
        uCloud: { value: 0 },
        uSol: { value: 0.35 },
        uOne: { value: 0 },
        uOneGlow: { value: 1 },
        uOneCore: { value: 1 },
        uExp: { value: 1 },
        uCool: { value: 0 },
        uSpace: { value: 0 },
        uPix: { value: 0.001 },
        uBlur: { value: 0 },
        uMoonA: { value: SKY.moonA.clone() },
        uMoonB: { value: SKY.moonB.clone() },
        uMoonAR: { value: SKY.moonAR },
        uMoonBR: { value: SKY.moonBR },
        uSun: { value: SKY.sun.clone() },
        uPole: { value: SKY.bandPole.clone() },
        uCore: { value: SKY.core.clone() },
        uSolDir: { value: SKY.sol.clone() },
        uOneDir: { value: SKY.one.clone() },
        uBright: { value: BRIGHT.dir },
        uBrightF: { value: BRIGHT.mag },
        uStarLook: { value: new THREE.Vector4(STARS_ON ? STAR_LOOK.flux : 0, STAR_LOOK.glow, STAR_LOOK.spikes, STAR_LOOK.twinkle) },
        uStarLook2: { value: new THREE.Vector4(STAR_LOOK.glowPx, STAR_LOOK.spikePx, STARS_ON ? STAR_LOOK.size : 0, STARS_ON ? STAR_LOOK.color : 1) },
      },
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      depthWrite: false,
      depthTest: false,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }
  /** call each sub-frame after cin.shot(); `k`/`n` are the sub-frame index/count (for the AA jitter) */
  update(cin: Cinema, t: number, s: SkyState = {}, sub?: { k: number; n: number }) {
    const u = this.mat.uniforms;
    u.uT.value = t;
    u.uStars.value = s.stars ?? 1;
    u.uMilky.value = s.milky ?? 1;
    u.uMoons.value = s.moons ?? 1;
    u.uGlow.value = s.glow ?? 1;
    u.uCloud.value = s.cloud ?? 0;
    u.uSol.value = s.sol ?? 0.35;
    u.uOne.value = s.one ?? 0;
    u.uOneGlow.value = s.oneGlow ?? 1;
    u.uOneCore.value = s.oneCore ?? 1;
    u.uExp.value = s.exposure ?? 1;
    u.uCool.value = s.cool ?? 0;
    u.uSpace.value = s.space ?? 0;
    u.uRes.value.set(cin.pxW, cin.pxH);
    const fov = THREE.MathUtils.degToRad(cin.lens.fov);
    const pix = (2 * Math.tan(fov / 2)) / cin.pxH;
    u.uPix.value = pix;
    // blur radius (radians) of a point at infinity, scaled by how much the sky follows the lens
    const cocPx = (2 * cin.lens.aperture * cin.pxH) / (2 * Math.tan(fov / 2)) / Math.max(0.05, cin.lens.focus);
    u.uBlur.value = cocPx * 0.5 * pix * (s.defocus ?? 0.25);
    const k = sub?.k ?? 0;
    const n = sub?.n ?? cin.samples;
    if (n > 1) u.uJit.value.set(((0.5 + k * 0.7548776662) % 1) - 0.5, ((0.5 + k * 0.5698402909) % 1) - 0.5);
    else u.uJit.value.set(0, 0);
  }
}

// ---------------------------------------------------------------- grass
export interface Clearing {
  x: number;
  z: number;
  r: number;
  /** 0..1 how flat the grass is pressed (1) */
  press?: number;
}
/** a stream's course through the grass (CnWorld.update `channel`): up to CHAN_MAX points [x, z, half width m] along it;
 *  no blade grows closer to the line than the half width there (± a little per blade, so the banks are ragged), and the
 *  blades on the lip lean out over the water */
export type Channel = readonly (readonly [number, number, number])[];
export const CHAN_MAX = 32;

const GRASS_HEAD = /* glsl */ `
  attribute float aI;
  uniform vec2 uCenter; uniform float uCell, uSide, uRadius, uInner, uHMul, uWMul, uT, uWind, uGust;
  uniform vec2 uWindDir; uniform vec4 uClear[8];
  uniform vec4 uChan[${CHAN_MAX}]; uniform float uChanN;
  varying float vH; varying float vSeed; varying float vX; varying vec3 vWP; varying float vDry; varying float vFlat;
  ${H_GLSL}
  vec2 gh22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
  float gh12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float gn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(gh12(i), gh12(i+vec2(1,0)), f.x), mix(gh12(i+vec2(0,1)), gh12(i+vec2(1,1)), f.x), f.y); }
  // a blade: its world base, height, facing and wind-bent centreline at parameter v (0 root .. 1 tip)
  struct Blade { vec3 base; float H; vec3 F; vec3 S; float keep; float seed; vec3 lean; float flatK; };
  Blade blade(float id){
    Blade b;
    float gi = mod(id, uSide); float gj = floor(id / uSide);
    vec2 cw = floor(uCenter / uCell) + vec2(gi, gj) - floor(uSide*0.5);
    vec2 h2 = gh22(cw);
    vec2 bxz = (cw + 0.08 + 0.84*h2) * uCell;
    float seed = gh12(cw + 17.3);
    float dist = length(bxz - uCenter);
    float fo = 1.0 - smoothstep(uRadius*0.78, uRadius, dist);
    float fi = uInner > 0.0 ? smoothstep(uInner*0.82, uInner*1.08, dist) : 1.0;
    b.keep = step(gh12(cw + 5.1), fo*fi);
    // clumps: patches of taller and shorter grass; a few bare spots
    float clump = 0.62 + 0.62*gn(bxz*0.55 + 3.0) + 0.22*gn(bxz*2.3);
    float H = uHMul * (0.55 + 0.7*seed) * clump;
    vec3 lean = vec3(0.0);
    float flatK = 0.0;
    for(int k=0;k<8;k++){
      vec4 c = uClear[k]; if(c.z <= 0.0) continue;
      vec2 dv = bxz - c.xy; float dd = length(dv);
      float kk = 1.0 - smoothstep(c.z*0.55, c.z*1.3, dd);
      float pr = c.w;
      // trampled: the blades are laid flat, pointing away from the centre (a nest's hollow, a bird's bed)
      if(kk*pr > flatK){ flatK = kk*pr; lean = vec3(normalize(dv + 1e-4).x, 0.0, normalize(dv + 1e-4).y); }
      H *= mix(1.0, 0.7, kk*pr);
      b.keep *= step(0.2, 1.0 - kk*pr*0.45 + 0.2*seed);
    }
    // a stream's course (uChan, uChanN points): no blades in the water; those on the lip lean out over it
    if (uChanN > 1.5) {
      float dmin = 1e9; float hw = 0.0; vec2 away = vec2(0.0);
      for (int k = 0; k < ${CHAN_MAX - 1}; k++) {
        if (float(k) >= uChanN - 1.0) break;
        vec4 q0 = uChan[k]; vec4 q1 = uChan[k + 1];
        vec2 ab = q1.xy - q0.xy;
        float hq = clamp(dot(bxz - q0.xy, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
        vec2 dq = bxz - q0.xy - ab * hq;
        float d = length(dq);
        if (d < dmin) { dmin = d; hw = mix(q0.z, q1.z, hq); away = dq; }
      }
      b.keep *= step(hw, dmin + 0.14 * (seed - 0.5));
      float lipK = 1.0 - smoothstep(hw, hw + 0.3, dmin);
      if (lipK * 0.55 > flatK) { flatK = lipK * 0.55; lean = vec3(-normalize(away + 1e-4).x, 0.0, -normalize(away + 1e-4).y); }
    }
    b.flatK = flatK;
    b.base = vec3(bxz.x, groundY(bxz) - 0.01, bxz.y);
    b.H = H;
    float ry = gh12(cw + 9.7) * 6.2831;
    b.F = vec3(cos(ry), 0.0, sin(ry));
    b.S = vec3(-sin(ry), 0.0, cos(ry));
    b.seed = seed;
    b.lean = lean;
    return b;
  }
  vec3 bladeAt(Blade b, float v, out vec3 T){
    // a quadratic curve: up, then over (lean + wind)
    float leanA = mix(0.22 + 0.55*fract(b.seed*7.31) + 0.5*smoothstep(0.3, 0.5, b.H), 1.42 + 0.1*b.seed, b.flatK);
    vec3 dir = normalize(mix(b.F + vec3(uWindDir.x, 0.0, uWindDir.y)*0.35, b.lean + b.F*0.25, b.flatK));
    float ph = dot(b.base.xz, uWindDir);
    float sway = uWind * (0.10*sin(uT*1.6 + ph*0.9 + b.seed*6.0) + 0.05*sin(uT*3.3 + b.seed*20.0));
    float wave = uGust * smoothstep(0.35, 1.0, sin(ph*0.42 - uT*2.1 + sin(ph*0.13 + uT*0.3)*2.0)*0.5 + 0.5);
    vec3 wd = vec3(uWindDir.x, 0.0, uWindDir.y);
    vec3 p0 = b.base;
    vec3 p2 = p0 + vec3(0.0, cos(leanA), 0.0)*b.H + dir*sin(leanA)*b.H*1.1 + wd*(sway + wave*0.55)*b.H*(1.0 - 0.8*b.flatK);
    p2 = p0 + normalize(p2 - p0) * b.H;
    vec3 p1 = p0 + vec3(0.0, b.H*mix(0.55, 0.12, b.flatK), 0.0) + (p2 - p0)*vec3(0.25, 0.0, 0.25);
    float iv = 1.0 - v;
    T = normalize(2.0*iv*(p1 - p0) + 2.0*v*(p2 - p1));
    return iv*iv*p0 + 2.0*iv*v*p1 + v*v*p2;
  }
`;

function grassMaterial(env: THREE.Texture, o: { cell: number; side: number; radius: number; inner: number; hMul: number; wMul: number }) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
  const u = {
    uCenter: { value: new THREE.Vector2() },
    uCell: { value: o.cell },
    uSide: { value: o.side },
    uRadius: { value: o.radius },
    uInner: { value: o.inner },
    uHMul: { value: o.hMul },
    uWMul: { value: o.wMul },
    uT: { value: 0 },
    uWind: { value: 1 },
    uGust: { value: 0.6 },
    uWindDir: { value: new THREE.Vector2(0.8, -0.6) },
    uClear: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uChan: { value: Array.from({ length: CHAN_MAX }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uChanN: { value: 0 },
    uTransl: { value: 1 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GRASS_HEAD)
      .replace(
        '#include <beginnormal_vertex>',
        `Blade bl = blade(aI);
         float v = uv.y; float x = uv.x - 0.5;
         vec3 Tg; vec3 cpos = bladeAt(bl, v, Tg);
         vec3 S = normalize(bl.S - Tg*dot(bl.S, Tg));
         vec3 objectNormal = normalize(cross(S, Tg));
         // a rounded blade: the normal turns across its width
         objectNormal = normalize(objectNormal + S * x * 1.3);`,
      )
      .replace(
        '#include <begin_vertex>',
        `float wv = uWMul * (0.7 + 0.6*fract(bl.seed*3.7)) * pow(max(1.0 - v, 0.0), 0.65);
         vec3 transformed = cpos + S * x * wv;
         transformed *= 1.0;
         if(bl.keep < 0.5 || bl.H < 0.02) transformed = vec3(0.0, -1000.0, 0.0);
         vH = v; vSeed = bl.seed; vX = x; vWP = transformed;
         vDry = smoothstep(0.55, 0.9, gn(bl.base.xz*0.31 + 7.0));
         vFlat = bl.flatK;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH; varying float vSeed; varying float vX; varying vec3 vWP; varying float vDry; varying float vFlat; uniform float uTransl;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 root = vec3(0.010, 0.016, 0.010);
         vec3 mid = mix(vec3(0.045, 0.068, 0.040), vec3(0.062, 0.080, 0.045), vSeed);
         vec3 tip = mix(vec3(0.115, 0.118, 0.080), vec3(0.150, 0.140, 0.095), fract(vSeed*5.3));
         vec3 gcol = mix(root, mid, smoothstep(0.0, 0.35, vH));
         gcol = mix(gcol, tip, smoothstep(0.55, 1.0, vH) * (0.5 + 0.5*vDry));
         // a pale midrib and slightly darker edges
         gcol *= 0.85 + 0.25*(1.0 - smoothstep(0.0, 0.18, abs(vX)));
         diffuseColor.rgb = gcol * (1.0 - 0.35*vFlat);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = mix(mix(0.55, 0.28, smoothstep(0.3, 1.0, vH)), 0.85, vFlat); // dew-wet toward the tips; trampled blades matte`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         // blades right at the lens are a big out-of-focus blur: their moon glint would read as a streak
         reflectedLight.directSpecular *= smoothstep(0.12, 0.9, length(vViewPosition));
         #if NUM_DIR_LIGHTS > 0
           {
             // moonlight through the thin blades (strong when the moon is behind them)
             vec3 Ld = directionalLights[0].direction;
             float back = pow(saturate(dot(-geometryViewDir, Ld)), 6.0);
             float wrap = saturate(dot(-normal, Ld)*0.5 + 0.5);
             vec3 tcol = vec3(0.5, 0.66, 0.38) * diffuseColor.rgb * 2.4;
             reflectedLight.directDiffuse += directionalLights[0].color * tcol * (back*1.2 + wrap*0.05) * smoothstep(0.15, 0.85, vH) * uTransl;
           }
         #endif`,
      );
  };
  return { mat: m, u };
}

function bladeGeometry(segs: number, n: number) {
  const g = new THREE.InstancedBufferGeometry();
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    for (const x of [0, 1]) {
      pos.push(0, 0, 0);
      uv.push(x, v);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const aI = new Float32Array(n);
  for (let i = 0; i < n; i++) aI[i] = i;
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 1));
  g.instanceCount = n;
  return g;
}

class GrassField {
  readonly mesh: THREE.Mesh;
  readonly u: ReturnType<typeof grassMaterial>['u'];
  readonly mat: THREE.MeshStandardMaterial;
  constructor(env: THREE.Texture, o: { side: number; cell: number; radius: number; inner: number; hMul: number; wMul: number; segs: number }) {
    const n = o.side * o.side;
    const g = bladeGeometry(o.segs, n);
    const { mat, u } = grassMaterial(env, o);
    this.mat = mat;
    this.u = u;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
}

// ---------------------------------------------------------------- dew + fireflies (points that defocus themselves)
const LENS_POINT = /* glsl */ `
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH; uniform vec2 uJit, uRes;
  // project with the unjittered camera, add this sub-frame's pixel jitter, size = max(core, CoC)
  vec4 lensProject(vec3 wp, float corePx, out float size, out float energy, out float soft){
    vec4 mv = uBaseView * vec4(wp, 1.0);
    vec4 cp = uBaseProj * mv;
    cp.xy += uJit * 2.0 / uRes * cp.w;
    float z = max(0.05, -mv.z);
    float core = corePx / z;
    float coc = uCoC * abs(1.0/z - 1.0/uFocus);
    size = max(max(core, coc), 1.2);
    energy = clamp((max(core, 1.2)*max(core, 1.2))/(size*size), 0.004, 1.0);
    soft = clamp(coc / size, 0.0, 1.0);
    return cp;
  }
`;

class Dew {
  readonly points: THREE.Points;
  readonly u: Record<string, THREE.IUniform>;
  constructor(cin: Cinema, n: number, grassU: Record<string, THREE.IUniform>) {
    const g = new THREE.BufferGeometry();
    const aI = new Float32Array(n);
    const aR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // a blade index in the dense field; where on the blade (toward the tip)
      aI[i] = Math.floor(hashJ(i * 1.3 + 0.7) * (grassU.uSide.value * grassU.uSide.value));
      aR[i] = hashJ(i * 2.9 + 4.1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aI', new THREE.BufferAttribute(aI, 1));
    g.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
    this.u = {
      ...grassU,
      uBaseView: cin.lensUniforms.uBaseView,
      uBaseProj: cin.lensUniforms.uBaseProj,
      uFocus: cin.lensUniforms.uFocus,
      uCoC: cin.lensUniforms.uCoC,
      uPxH: cin.lensUniforms.uPxH,
      uJit: { value: new THREE.Vector2() },
      uRes: { value: new THREE.Vector2(cin.pxW, cin.pxH) },
      uMoon: { value: SKY.moonA.clone() },
      uCam: { value: new THREE.Vector3() },
      uAmt: { value: 1 },
    };
    const vs = GRASS_HEAD.replace('attribute float aI;', '') + LENS_POINT + /* glsl */ `
      attribute float aI; attribute float aR; uniform vec3 uMoon, uCam; uniform float uAmt;
      varying float vA; varying float vSoft;
      void main(){
        Blade b = blade(aI);
        vec3 T; vec3 p = bladeAt(b, 0.62 + 0.33*aR, T);
        float size, energy, soft;
        gl_Position = lensProject(p, uPxH*0.0011*(0.6 + aR), size, energy, soft);
        gl_PointSize = clamp(size, 1.0, 160.0);
        // a droplet mirrors the moon only when its facet is turned just right: glints
        vec3 nrm = normalize(vec3(sin(aR*91.0), 0.6 + 0.4*fract(aR*13.0), cos(aR*57.0)));
        vec3 vdir = normalize(uCam - p);
        vec3 h = normalize(vdir + uMoon);
        float spec = pow(max(dot(nrm, h), 0.0), 60.0);
        float tw = 0.6 + 0.4*sin(uT*(2.0 + 3.0*aR) + aR*50.0);
        vA = (0.08 + 3.0*spec*tw) * energy * uAmt * b.keep * step(0.05, b.H);
        vSoft = soft;
      }`;
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: vs,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          float fall = mix(exp(-r*r*4.0), 0.8 + 0.2*smoothstep(0.7, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * vA * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
}

class Fireflies {
  readonly points: THREE.Points;
  readonly u: Record<string, THREE.IUniform>;
  constructor(cin: Cinema, n: number) {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      // scattered over the crest and its slopes, mostly just above the grass
      const a = hashJ(i * 3.1 + 1.0) * Math.PI * 2;
      const r = 1.2 + Math.pow(hashJ(i * 5.7 + 2.0), 0.7) * 26;
      seed.set([Math.cos(a) * r * 1.4, Math.sin(a) * r, hashJ(i * 7.3 + 3.0), hashJ(i * 1.9 + 4.0)], i * 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aS', new THREE.BufferAttribute(seed, 4));
    this.u = {
      uBaseView: cin.lensUniforms.uBaseView,
      uBaseProj: cin.lensUniforms.uBaseProj,
      uFocus: cin.lensUniforms.uFocus,
      uCoC: cin.lensUniforms.uCoC,
      uPxH: cin.lensUniforms.uPxH,
      uJit: { value: new THREE.Vector2() },
      uRes: { value: new THREE.Vector2(cin.pxW, cin.pxH) },
      uT: { value: 0 },
      uAmt: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: H_GLSL + LENS_POINT + /* glsl */ `
        attribute vec4 aS; uniform float uT, uAmt; varying float vA; varying float vSoft;
        void main(){
          float s = aS.z, q = aS.w;
          vec2 xz = aS.xy + vec2(sin(uT*0.21 + s*40.0)*0.9 + sin(uT*0.53 + q*13.0)*0.25, cos(uT*0.17 + q*31.0)*0.9 + cos(uT*0.47 + s*7.0)*0.25);
          float y = groundY(xz) + 0.35 + 0.9*q + 0.25*sin(uT*0.4 + s*20.0);
          float size, energy, soft;
          gl_Position = lensProject(vec3(xz.x, y, xz.y), uPxH*0.0030, size, energy, soft);
          gl_PointSize = clamp(size, 1.0, 200.0);
          // a slow blink: each one flashes for ~0.6 s every 2.5–6 s
          float per = 2.5 + 3.5*s;
          float ph = fract(uT/per + q);
          float flash = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.1, 0.24, ph));
          vA = (0.03 + 1.6*flash) * energy * uAmt;
          vSoft = soft;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          float fall = mix(exp(-r*r*3.0), 0.82 + 0.18*smoothstep(0.7, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vec3(0.78, 1.0, 0.36) * vA * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
  }
}

function hashJ(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------------------------------------------------------- ground + far ridges
/** the distance haze's colour over the land (linear rgb): the dark night air; CnWorld.update's `hazeCol` overrides it per shot */
const HAZE_COL: readonly [number, number, number] = [0.01, 0.016, 0.03];
function groundMaterial(env: THREE.Texture) {
  // physical with a low specular: rough meadow at grazing angles must not mirror the low moon into a pale sheet
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0, specularIntensity: 0.08, envMap: env, envMapIntensity: 0.02 });
  const u = { uHaze: { value: 1 }, uCam: { value: new THREE.Vector3() }, uHazeCol: { value: new THREE.Color(...HAZE_COL) }, uHazeVar: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW; uniform float uHaze, uHazeVar; uniform vec3 uCam, uHazeCol;\n' + NOISE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float n1 = fbm3(vec3(vGW.xz*0.35, 1.0)); float n2 = vnoise(vec3(vGW.xz*3.1, 2.0)); float n3 = vnoise(vec3(vGW.xz*0.06, 4.0));
         float n4 = vnoise(vec3(vGW.xz*vec2(9.0, 23.0), 6.0)); // a fine grassy grain, so the far meadow isn't a smooth plain
         vec3 gA = vec3(0.007, 0.013, 0.006); vec3 gB = vec3(0.015, 0.02, 0.009); vec3 soil = vec3(0.007, 0.0065, 0.005);
         diffuseColor.rgb = mix(mix(gA, gB, n1), soil, smoothstep(0.62, 0.8, n2)*0.5) * (0.75 + 0.45*n3) * (0.7 + 0.5*n4);`,
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
         float hd = length(vGW - uCam);
         float hk = (1.0 - exp(-hd*0.006)) * uHaze;
         // a patchy ground mist (hazeVar; 0 = the even haze): thicker in the low swales, thinner over the rises
         if (uHazeVar > 0.0) hk *= 1.0 + uHazeVar * (fbm3(vec3(vGW.xz * 0.045, 7.0)) * 2.0 - 1.0);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeCol, clamp(hk, 0.0, 0.9));`,
      );
  };
  return { m, u };
}

function buildGround() {
  const NR = 150;
  const NS = 220;
  const R = 200;
  const pos: number[] = [];
  const idx: number[] = [];
  pos.push(0, groundY(0, 0), 0);
  for (let i = 1; i <= NR; i++) {
    const r = R * Math.pow(i / NR, 2.2);
    for (let j = 0; j < NS; j++) {
      const a = (j / NS) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, groundY(x, z), z);
    }
  }
  for (let j = 0; j < NS; j++) idx.push(0, 1 + ((j + 1) % NS), 1 + j);
  for (let i = 1; i < NR; i++) {
    for (let j = 0; j < NS; j++) {
      const a = 1 + (i - 1) * NS + j;
      const b = 1 + (i - 1) * NS + ((j + 1) % NS);
      const c = 1 + i * NS + j;
      const d = 1 + i * NS + ((j + 1) % NS);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildRidges() {
  // three rings of far hills: silhouettes that grow paler with distance (moonlit air)
  const group = new THREE.Group();
  const layers = [
    { r: 215, base: -26, amp: 22, freq: 5, col: [0.006, 0.009, 0.016] },
    { r: 290, base: -22, amp: 34, freq: 4, col: [0.010, 0.015, 0.026] },
    { r: 370, base: -18, amp: 46, freq: 3, col: [0.016, 0.022, 0.038] },
  ];
  layers.forEach((L, li) => {
    const NS = 720;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= NS; j++) {
      const a = (j / NS) * Math.PI * 2;
      let h = 0;
      let f = L.freq;
      let amp = 1;
      for (let o = 0; o < 5; o++) {
        h += amp * (Math.sin(a * f + li * 7.1 + o * 2.3) * 0.5 + 0.5 * Math.sin(a * f * 1.7 + o * 4.1 + li));
        f *= 2.1;
        amp *= 0.45;
      }
      h = L.base + L.amp * (0.25 + 0.4 * h);
      const x = Math.cos(a) * L.r;
      const z = Math.sin(a) * L.r;
      pos.push(x, -60, z, x, h, z);
    }
    for (let j = 0; j < NS; j++) {
      const a = j * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Vector3(...L.col) }, uMoon: { value: SKY.moonA.clone() } },
      vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uCol, uMoon; varying vec3 vW;
        void main(){
          // a touch brighter on the side under the big moon, darker at the foot
          float side = pow(max(dot(normalize(vec3(vW.x, 0.0, vW.z)), normalize(vec3(uMoon.x, 0.0, uMoon.z))), 0.0), 3.0);
          float foot = smoothstep(-40.0, 10.0, vW.y);
          gl_FragColor = vec4(uCol * (0.7 + 0.6*side) * (0.6 + 0.4*foot), 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  return group;
}

// ---------------------------------------------------------------- the world
/** base blade height scale (m) of the dense and sparse grass */
const NEAR_H = 0.27;
const MID_H = 0.26;

export interface WorldOpts {
  grass?: boolean;
  stones?: number;
  fireflies?: number;
  dew?: number;
  hill?: boolean;
  nearR?: number;
  midR?: number;
}

export interface WorldState {
  t: number;
  wind?: number;
  gust?: number;
  windDir?: [number, number];
  /** grass height multiplier (1) */
  grassHeight?: number;
  grassAt?: { x: number; z: number };
  clear?: Clearing[];
  /** a stream's course through the grass (none = no stream) */
  channel?: Channel;
  moonlight?: number;
  shadowAt?: { x: number; z: number };
  shadowSize?: number;
  sky?: SkyState;
  fireflies?: number;
  dew?: number;
  haze?: number;
  /** the haze's colour (linear rgb; default HAZE_COL, the dark night air): a shot can lift it into a moonlit ground mist */
  hazeCol?: readonly [number, number, number];
  /** how patchy the haze is (0 = even): a shot's ground mist thick in places, thin in others */
  hazeVar?: number;
  /** the sub-frame (pass the SubFrame from update()): the sky and points use its pixel jitter */
  sub?: { k: number; n: number };
}

export class CnWorld {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly sky: CnSky;
  readonly key: THREE.DirectionalLight;
  readonly fill: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  near?: GrassField;
  mid?: GrassField;
  private dew?: Dew;
  private flies?: Fireflies;
  private ground?: { mesh: THREE.Mesh; u: ReturnType<typeof groundMaterial>['u'] };
  private ridges?: THREE.Group;
  readonly stones?: THREE.Group;
  constructor(cin: Cinema, o: WorldOpts = {}) {
    const env = cin.envMap;
    this.sky = new CnSky(cin);
    this.group.add(this.sky.mesh);
    // ---- the moon rig: the big moon is the key, the small one a dim fill, the sky a faint blue bounce
    this.key = new THREE.DirectionalLight(new THREE.Color(CN.moon), 2.4);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.01;
    this.fill = new THREE.DirectionalLight(new THREE.Color('#D9C9C2'), 0.35);
    this.hemi = new THREE.HemisphereLight(new THREE.Color('#2A3C66'), new THREE.Color('#0A0C08'), 0.55);
    this.group.add(this.key, this.key.target, this.fill, this.fill.target, this.hemi);
    if (o.hill !== false) {
      const gm = groundMaterial(env);
      const gmesh = new THREE.Mesh(buildGround(), gm.m);
      gmesh.receiveShadow = true;
      this.ground = { mesh: gmesh, u: gm.u };
      this.group.add(gmesh);
      this.ridges = buildRidges();
      this.group.add(this.ridges);
      if (o.grass !== false) {
        const nearR = o.nearR ?? 7;
        const midR = o.midR ?? 38;
        const nc = 0.042;
        const nside = Math.ceil((nearR * 2) / nc);
        this.near = new GrassField(env, { side: nside, cell: nc, radius: nearR, inner: 0, hMul: NEAR_H, wMul: 0.010, segs: 6 });
        const mc = 0.13;
        const mside = Math.ceil((midR * 2) / mc);
        this.mid = new GrassField(env, { side: mside, cell: mc, radius: midR, inner: nearR * 0.9, hMul: MID_H, wMul: 0.026, segs: 3 });
        this.group.add(this.near.mesh, this.mid.mesh);
        if ((o.dew ?? 9000) > 0) {
          this.dew = new Dew(cin, o.dew ?? 9000, this.near.u as unknown as Record<string, THREE.IUniform>);
          this.group.add(this.dew.points);
        }
      }
      if ((o.fireflies ?? 140) > 0) {
        this.flies = new Fireflies(cin, o.fireflies ?? 140);
        this.group.add(this.flies.points);
      }
      const ns = o.stones ?? 36;
      if (ns > 0) {
        const sg = new THREE.Group();
        const geos = riverStoneGeometries();
        const mat = wetStoneMaterial(env, { wet: 0.8 });
        const per = Math.ceil(ns / geos.length);
        geos.forEach((geo, gi) => {
          const im = new THREE.InstancedMesh(geo, mat, per);
          im.castShadow = true;
          im.receiveShadow = true;
          const m4 = new THREE.Matrix4();
          const q = new THREE.Quaternion();
          const c = new THREE.Color();
          for (let i = 0; i < per; i++) {
            const k = gi * per + i;
            const a = hashJ(k * 4.7 + 1.1) * Math.PI * 2;
            const r = 2.4 + Math.pow(hashJ(k * 2.3 + 3.3), 0.8) * 10;
            const x = Math.cos(a) * r * 1.5;
            const z = Math.sin(a) * r;
            const s = 0.03 + 0.08 * Math.pow(hashJ(k * 6.1 + 2.2), 2.5);
            const nrm = groundNormal(x, z);
            q.setFromUnitVectors(V(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hashJ(k * 9.1) * 6.28));
            m4.compose(V(x, groundY(x, z) + s * 0.15, z), q, V(s, s, s));
            im.setMatrixAt(i, m4);
            c.setHSL(0.08 + 0.05 * hashJ(k * 1.7), 0.06 + 0.08 * hashJ(k * 3.9), 0.25 + 0.2 * hashJ(k * 8.3));
            im.setColorAt(i, c);
          }
          sg.add(im);
        });
        this.stones = sg;
        this.group.add(sg);
      }
    }
    this.ready = Promise.resolve();
  }

  update(cin: Cinema, s: WorldState) {
    const t = s.t;
    const cam = cin.camera.position;
    this.sky.update(cin, t, s.sky ?? {}, s.sub);
    // where the camera's focus lands on the ground: the default centre for the dense grass and the shadows
    const fwd = new THREE.Vector3();
    cin.camera.getWorldDirection(fwd);
    const fp = cam.clone().addScaledVector(fwd, Math.min(cin.lens.focus, 30));
    const at = s.grassAt ?? { x: fp.x, z: fp.z };
    const wind = s.wind ?? 1;
    const wd = s.windDir ?? [0.8, -0.6];
    const wl = Math.hypot(wd[0], wd[1]) || 1;
    const jit = new THREE.Vector2();
    const k = s.sub?.k ?? 0;
    const n = s.sub?.n ?? cin.samples;
    if (n > 1) jit.set(((0.5 + k * 0.7548776662) % 1) - 0.5, ((0.5 + k * 0.5698402909) % 1) - 0.5);
    for (const f of [this.near, this.mid]) {
      if (!f) continue;
      f.u.uHMul.value = (f === this.near ? NEAR_H : MID_H) * (s.grassHeight ?? 1);
      f.u.uCenter.value.set(at.x, at.z);
      f.u.uT.value = t;
      f.u.uWind.value = wind;
      f.u.uGust.value = (s.gust ?? 0.6) * wind;
      f.u.uWindDir.value.set(wd[0] / wl, wd[1] / wl);
      const cl = s.clear ?? [];
      for (let i = 0; i < 8; i++) {
        const c = cl[i];
        f.u.uClear.value[i].set(c ? c.x : 0, c ? c.z : 0, c ? c.r : 0, c ? (c.press ?? 1) : 0);
      }
      const ch = s.channel ?? [];
      f.u.uChanN.value = Math.min(CHAN_MAX, ch.length);
      for (let i = 0; i < Math.min(CHAN_MAX, ch.length); i++) f.u.uChan.value[i].set(ch[i][0], ch[i][1], ch[i][2], 0);
    }
    if (this.dew) {
      this.dew.u.uJit.value.copy(jit);
      this.dew.u.uRes.value.set(cin.pxW, cin.pxH);
      this.dew.u.uCam.value.copy(cam);
      this.dew.u.uAmt.value = s.dew ?? 1;
      this.dew.points.visible = (s.dew ?? 1) > 0.001;
    }
    if (this.flies) {
      this.flies.u.uJit.value.copy(jit);
      this.flies.u.uRes.value.set(cin.pxW, cin.pxH);
      this.flies.u.uT.value = t;
      this.flies.u.uAmt.value = s.fireflies ?? 1;
      this.flies.points.visible = (s.fireflies ?? 1) > 0.001;
    }
    if (this.ground) {
      this.ground.u.uCam.value.copy(cam);
      this.ground.u.uHaze.value = s.haze ?? 1;
      this.ground.u.uHazeCol.value.setRGB(...(s.hazeCol ?? HAZE_COL));
      this.ground.u.uHazeVar.value = s.hazeVar ?? 0;
    }
    // ---- the moon rig
    const sa = s.shadowAt ?? at;
    const ss = s.shadowSize ?? 3;
    const gy = groundY(sa.x, sa.z);
    this.key.target.position.set(sa.x, gy, sa.z);
    this.key.position.copy(this.key.target.position).addScaledVector(SKY.moonA, 40);
    const sc = this.key.shadow.camera as THREE.OrthographicCamera;
    if (sc.right !== ss) {
      sc.left = -ss;
      sc.right = ss;
      sc.top = ss;
      sc.bottom = -ss;
      sc.near = 1;
      sc.far = 80;
      sc.updateProjectionMatrix();
    }
    this.key.intensity = 2.4 * (s.moonlight ?? 1);
    this.fill.target.position.set(sa.x, gy, sa.z);
    this.fill.position.copy(this.fill.target.position).addScaledVector(SKY.moonB, 40);
  }

  /** a sky point on the HUD: a moon or the yellow star */
  moonScreen(cin: Cinema, which: 'A' | 'B' | 'sol' | 'one') {
    const d = which === 'A' ? SKY.moonA : which === 'B' ? SKY.moonB : which === 'sol' ? SKY.sol : SKY.one;
    return cin.project(cin.camera.position.clone().addScaledVector(d, 300));
  }
}
