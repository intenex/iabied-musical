import * as THREE from 'three';
import { NOISE, SDF } from '../glsl/common.glsl.ts';

/**
 * THE ICE CUBE: a raymarched, physically-minded refractive ice cube, and the
 * two worlds it lives in (No. 01 "Easy Call").
 *
 *   IceScene  (verse 1)  a tumbler of steaming water on a black lacquer table.
 *                        The cube falls in, splashes (crown, droplets), plunges,
 *                        bobs, trails bubbles, and melts in time-lapse while a
 *                        thermal view shows its cold plume mixing to one even
 *                        glow.
 *   IceScene  (break, `city: true`)  the cube floats in the void with a tiny
 *                        engraved town frozen inside it, lit from within; it
 *                        melts evenly from the top down into a puddle on a
 *                        black mirror floor (its shape each frame comes from
 *                        the section: `cityIce`), and the last thin film breaks
 *                        into patches all over the town and is gone.
 *
 * One full-screen quad (like the shoggoth): reads the jittered camera matrices,
 * traces every ray through the media it crosses (air, water, ice, glass) with
 * refraction at each interface (refract at entry and exit, total internal
 * reflection inside the cube), Fresnel reflections of a procedural studio
 * (a softbox key, a Cherenkov strip rim, a bone fill card), a dispersion hint
 * on the final lookup, and volumes marched along the way (steam wisps above
 * the water, the cube's cloudy core and bubble veils, the thermal plume). It
 * writes gl_FragDepth, so meshes composite with it and it inherits motion
 * blur and depth of field from the Cinema accumulation.
 *
 * Units: centimetres. Water surface at y = 0 in the tumbler.
 */

export const NCR = 5; // cracks inside the cube
export const NIB = 18; // bubbles trapped inside the cube
export const NDROP = 28; // splash droplets
export const NBUB = 36; // air bubbles in the water

export interface IceParams {
  /** cube centre (world), orientation, half-size (cm) */
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  size: number;
  /** 0..1 melt: shrink, round, flutes (city: melts from the top down) */
  melt: number;
  ice: boolean;
  /** 0..1 fresh-from-the-freezer frost on the edges */
  frost: number;
  /** 0..1 cloudy core density */
  core: number;
  /** glow from inside the cube (city lights, or a Cherenkov kiss) */
  innerGlow: number;
  /** studio */
  keyDir: THREE.Vector3;
  keyCol: THREE.Color;
  rimDir: THREE.Vector3;
  rimCol: THREE.Color;
  fillCol: THREE.Color;
  /** a long horizon strip light behind the set, at elevation backY (direction y) */
  backCol: THREE.Color;
  backY: number;
  /** a soft backdrop light card (direction from the camera, colour; black = off) */
  cardDir: THREE.Vector3;
  cardCol: THREE.Color;
  /** how much of the strip lights is seen straight on (escaping primary rays) */
  direct: number;
  env: number;
  /** tumbler + water */
  glass: boolean;
  water: boolean;
  table: boolean;
  impT: number;
  impXZ: THREE.Vector2;
  impAmp: number;
  steam: number;
  /** thermal view: 0 off; mix 0 = structured cold plume, 1 = one even glow */
  thermal: number;
  thermalMix: number;
  /** thermal camera overlay: opacity, the screen-uv rect (x0, y0, x1, y1) it fills, and the scan bar (uv x) */
  thermCam: number;
  thermRect: THREE.Vector4;
  thermSplit: number;
  drops: THREE.Vector4[];
  bubbles: THREE.Vector4[];
  /** extra scalar for the table caustic strength */
  caustic: number;
  /** city (break) */
  cityGlow: number;
  flicker: number;
  wheel: number;
  puddleR: number;
  floorY: number;
  /**
   * city: the ice's shape in unit-cube space (the town's ground is at y = -0.7, the plinth's edge at 0.9):
   * x = top height, y = side half-extent, z = edge radius, w = how uneven the top is (break.ts iceShape())
   */
  cityIce: THREE.Vector4;
  t: number;
}

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const defaultIce = (): IceParams => ({
  pos: V3(0, 0, 0),
  quat: new THREE.Quaternion(),
  size: 1.3,
  melt: 0,
  ice: true,
  frost: 0.3,
  core: 1,
  innerGlow: 0,
  keyDir: V3(-0.55, 0.62, 0.56).normalize(),
  keyCol: new THREE.Color(5.0, 4.75, 4.35),
  rimDir: V3(0.62, 0.22, -0.75).normalize(),
  rimCol: new THREE.Color(1.1, 1.8, 3.4),
  fillCol: new THREE.Color(0.35, 0.33, 0.3),
  backCol: new THREE.Color(0.9, 1.15, 1.8),
  backY: 0.26,
  cardDir: V3(0, 0, -1),
  cardCol: new THREE.Color(0, 0, 0),
  direct: 0.15,
  env: 1,
  glass: true,
  water: true,
  table: true,
  impT: 1e9,
  impXZ: new THREE.Vector2(0, 0),
  impAmp: 1,
  steam: 1,
  thermal: 0,
  thermalMix: 0,
  thermCam: 0,
  thermRect: new THREE.Vector4(0, 0, 0, 0),
  thermSplit: 0,
  drops: [],
  bubbles: [],
  caustic: 1,
  cityGlow: 1,
  flicker: 0,
  wheel: 0,
  puddleR: 0,
  floorY: -2,
  cityIce: new THREE.Vector4(1, 1, 0.035, 0),
  t: 0,
});

/** tumbler dimensions (cm) */
export const GLASS = { ri: 3.6, ro: 3.86, yRim: 3.3, yBase: -7.0, yFoot: -8.1 };

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// the cube's inner life: a few fracture sheets and trapped bubbles (unit cube space)
function cracks() {
  const N: THREE.Vector4[] = [];
  const C: THREE.Vector4[] = [];
  const defs: [number[], number[], number][] = [
    [[0.35, 0.9, 0.2], [0.15, 0.05, 0.1], 0.72],
    [[-0.8, 0.3, 0.5], [-0.2, -0.25, 0.2], 0.55],
    [[0.2, -0.4, 0.9], [0.3, 0.3, -0.25], 0.5],
    [[0.9, 0.1, -0.35], [0.35, -0.35, -0.1], 0.42],
    [[-0.25, 0.75, -0.6], [-0.3, 0.35, -0.3], 0.38],
  ];
  for (const [n, c, r] of defs) {
    const v = V3(n[0], n[1], n[2]).normalize();
    N.push(new THREE.Vector4(v.x, v.y, v.z, 0));
    C.push(new THREE.Vector4(c[0], c[1], c[2], r));
  }
  return { N, C };
}
function innerBubbles() {
  const B: THREE.Vector4[] = [];
  for (let i = 0; i < NIB; i++) {
    // most bubbles cluster in the core, a few stray toward the faces
    const core = i < 12;
    const r = core ? 0.25 + 0.3 * h1(i + 5) : 0.45 + 0.35 * h1(i + 9);
    const d = V3(h1(i + 1) - 0.5, (h1(i + 2) - 0.5) * 0.8, h1(i + 3) - 0.5).normalize().multiplyScalar(r);
    B.push(new THREE.Vector4(d.x, d.y, d.z, core ? 0.018 + 0.03 * h1(i + 7) : 0.03 + 0.05 * h1(i + 11)));
  }
  return B;
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform float uTime;
uniform vec3 uIcePos; uniform vec4 uIceQ; uniform float uIceSize, uMelt, uIceOn, uFrost, uCore, uInnerGlow;
uniform vec4 uCrackN[${NCR}]; uniform vec4 uCrackC[${NCR}]; uniform vec4 uIBub[${NIB}];
uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uFillCol, uBackCol, uCardDir, uCardCol; uniform float uEnvGain, uBackY, uDirect;
uniform float uGlassOn, uWaterOn, uTableOn;
uniform float uImpT, uImpAmp; uniform vec2 uImpXZ;
uniform float uSteam, uThermal, uThermalMix, uCaustic, uThermCam, uThermSplit;
uniform vec4 uThermRect;
uniform vec4 uDrop[${NDROP}]; uniform vec4 uBub[${NBUB}];
uniform float uCityGlow, uFlicker, uWheel, uPuddleR, uFloorY; uniform vec4 uCityIce;
varying vec2 vUv;
${NOISE}
${SDF}

const vec3 BONE = vec3(0.93, 0.89, 0.82);
const vec3 CHER = vec3(0.24, 0.48, 1.0);
const vec3 WARM = vec3(1.0, 0.86, 0.66);
const float RI = ${GLASS.ri.toFixed(3)};
const float RO = ${GLASS.ro.toFixed(3)};
const float YRIM = ${GLASS.yRim.toFixed(3)};
const float YBASE = ${GLASS.yBase.toFixed(3)};
const float YFOOT = ${GLASS.yFoot.toFixed(3)};
const float N_ICE = 1.31;
const float N_WATER = 1.333;

vec3 qinv(vec4 q, vec3 v){ return qrot(vec4(-q.xyz, q.w), v); }
float fres(float cosi, float n1, float n2){
  float r0 = (n1 - n2) / (n1 + n2); r0 *= r0;
  float c = 1.0 - clamp(cosi, 0.0, 1.0);
  float c2 = c*c;
  return r0 + (1.0 - r0) * c2*c2*c;
}
bool gDirect = false;
bool gStrip = false;
bool gFloor = false;
float jitter(float k){ return hash13(vec3(gl_FragCoord.xy, fract(uTime*7.31)*917.0 + k)); }

// ---------------------------------------------------------------- the studio
vec3 env(vec3 d){
  vec3 c = mix(vec3(0.0010, 0.0012, 0.0018), vec3(0.0026, 0.0032, 0.0052), smoothstep(-0.3, 0.9, d.y));
  float kd = dot(d, uKeyDir);
  if(kd > 0.0){
    vec3 kx = normalize(cross(uKeyDir, vec3(0.0, 1.0, 0.0)));
    vec3 ky = cross(kx, uKeyDir);
    vec2 uv = vec2(dot(d, kx), dot(d, ky)) / kd;
    float bx = smoothstep(0.56, 0.5, abs(uv.x)) * smoothstep(0.37, 0.32, abs(uv.y));
    // the diffuser's baffle seams (give highlights a crafted structure)
    float seam = 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.012, abs(uv.x))) - 0.2 * (1.0 - smoothstep(0.0, 0.01, abs(uv.y + 0.1)));
    c += uKeyCol * bx * seam * (0.8 + 0.35 * smoothstep(0.5, 0.0, length(uv)));
    c += uKeyCol * 0.012 * pow(kd, 5.0);
  }
  float rdd = dot(d, uRimDir);
  if(rdd > 0.0){
    vec3 rx = normalize(cross(uRimDir, vec3(0.0, 1.0, 0.0)));
    vec3 ry = cross(rx, uRimDir);
    vec2 uv = vec2(dot(d, rx), dot(d, ry)) / rdd;
    float st = smoothstep(0.075, 0.04, abs(uv.x)) * smoothstep(1.3, 0.9, abs(uv.y));
    float dk = (gDirect || gFloor) ? uDirect : 1.0;
    c += uRimCol * st * dk;
    c += uRimCol * 0.018 * pow(rdd, 4.0) * mix(0.15, 1.0, dk);
  }
  // a bone fill card, low and front-right; a thin top strip
  c += uFillCol * smoothstep(0.955, 0.975, dot(d, normalize(vec3(0.62, -0.05, 0.78))));
  c += uFillCol * 0.6 * smoothstep(0.985, 0.995, dot(d, normalize(vec3(0.1, 0.99, 0.1))));
  c += vec3(0.008, 0.010, 0.014) * exp(-abs(d.y + 0.02) * 16.0);
  // a soft backdrop card (product photography: glass reads dark-edged against it)
  float cdd = dot(d, uCardDir);
  if(cdd > 0.5 && uCardCol.g > 0.0){
    vec3 cx = normalize(cross(uCardDir, vec3(0.0, 1.0, 0.0)));
    vec3 cy = cross(cx, uCardDir);
    vec2 uv = vec2(dot(d, cx), dot(d, cy)) / cdd;
    float card = smoothstep(0.42, 0.18, abs(uv.x)) * smoothstep(0.55, 0.25, abs(uv.y));
    c += uCardCol * card * (0.75 + 0.25*smoothstep(-0.5, 0.5, uv.y));
  }
  // a long horizon strip behind the set: what the water, the crown and the droplets catch
  float hz = smoothstep(0.045, 0.012, abs(d.y - uBackY)) * smoothstep(0.05, 0.55, -d.z) * (0.7 + 0.3*sin(d.x*3.0 + 1.0));
  // (light-linked: only the water surface, the crown and the droplets see it)
  if(gStrip){
    c += uBackCol * hz;
    c += uBackCol * 0.05 * exp(-abs(d.y - uBackY)*5.0) * smoothstep(0.0, 0.6, -d.z);
  }
  return c * uEnvGain;
}
// the final lookup with a hint of dispersion
vec3 envDisp(vec3 d, vec3 disp){
  if(dot(disp, disp) < 1e-8) return env(d);
  float dl = length(disp);
  disp *= min(dl, 0.022) / dl;
  return vec3(env(normalize(d - disp)).r, env(d).g, env(normalize(d + disp)).b);
}

// ---------------------------------------------------------------- the ice
float sdRBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }

#ifdef CITY
// the town's cube melts evenly: the top comes down through the town, the sides recede to just inside the plinth and
// the edges round, all from the section's shape (uCityIce = top y, side half-extent, edge radius, top roughness;
// break.ts iceShape()). The bottom stays on the floor, so what's left under the town's ground hides in the plinth.
float iceUnit(vec3 q){
  float top = uCityIce.x;
  float sx = uCityIce.y;
  float hy = (top + 1.0) * 0.5;
  vec3 c = vec3(0.0, -1.0 + hy, 0.0);
  vec3 b = vec3(sx, hy, sx*0.98);
  float r = min(uCityIce.z, hy*0.9);
  vec3 p = q - c;
  float d = sdRBox(p, b, r);
  if(abs(d) > 0.1) return d;
  // vertical meltwater runnels (sharp, not lumpy) down the sides
  float run = abs(vnoise(vec3(q.x*9.0, q.y*1.5, q.z*9.0) + 3.1) - 0.5);
  d += run * 0.016 * uMelt * (1.0 - smoothstep(hy - 0.3, hy, p.y));
  d += (vnoise(q*3.0 + 7.7) - 0.5) * 0.006;
  // the top is gently uneven, more so as it thins, so the last film breaks into patches all over the town at once
  float onTop = smoothstep(hy - 0.25, hy - 0.02, p.y);
  d += ((vnoise(vec3(q.xz*6.0, 4.1)) - 0.5) + 0.35*(vnoise(vec3(q.xz*15.0, 8.3)) - 0.5)) * uCityIce.w * onTop;
  return d;
}
#else
float iceUnit(vec3 q){
  float m = uMelt;
  float s = 1.0 - 0.86*m;
  q.xz /= 1.0 + 0.06*q.y;
  vec3 b = vec3(1.0, 0.93, 0.97) * s;
  float r = mix(0.12, 0.9, smoothstep(0.0, 0.85, m)) * b.y;
  float d = sdRBox(q, b, r);
  // far from the surface the detail can't matter: skip the noise (most march steps)
  if(abs(d) > 0.14) return d;
  // the freezer dimple on top
  d = smax(d, -(length(q - vec3(0.08, b.y + 2.2*s, -0.04)) - 2.26*s), 0.06*s);
  // melt flutes and irregularity
  d += (vnoise(q*2.6 + 3.1) - 0.5) * 0.035 * (1.0 + 2.5*m);
  d += (vnoise(q*vec3(6.0, 1.6, 6.0) + 9.7) - 0.5) * 0.03 * m;
  return d;
}
#endif
float iceMap(vec3 p){
  vec3 q = qinv(uIceQ, p - uIcePos) / uIceSize;
  return iceUnit(q) * uIceSize * 0.85;
}
vec3 iceNormal(vec3 p){
  float e = 0.0015 * uIceSize;
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy*iceMap(p + k.xyy*e) + k.yyx*iceMap(p + k.yyx*e) + k.yxy*iceMap(p + k.yxy*e) + k.xxx*iceMap(p + k.xxx*e));
}
float traceIce(vec3 ro, vec3 rd, float tmax){
  if(uIceOn < 0.5) return -1.0;
  vec3 oc = ro - uIcePos; float R = uIceSize * 1.95;
#ifdef CITY
  R = uIceSize * 2.6;
#endif
  float b = dot(oc, rd); float c = dot(oc, oc) - R*R; float h = b*b - c;
  if(h < 0.0) return -1.0;
  h = sqrt(h);
  float t = max(0.0, -b - h); float t1 = min(-b + h, tmax);
  for(int i = 0; i < 90; i++){
    if(t > t1) break;
    float d = iceMap(ro + rd*t);
    if(d < 0.0003*uIceSize + 0.00015*t) return t;
    t += max(d, 0.0004*uIceSize);
  }
  return -1.0;
}
float marchInside(vec3 ro, vec3 rd){
  float t = 0.003 * uIceSize;
  for(int i = 0; i < 64; i++){
    float d = iceMap(ro + rd*t);
    if(d > -0.0004*uIceSize) return t;
    t += max(-d, 0.0015*uIceSize);
  }
  return t;
}
// how "edge" a point on the cube is (frost gathers on edges and corners)
float edginess(vec3 p){
  vec3 q = abs(qinv(uIceQ, p - uIcePos) / uIceSize);
  float s = 1.0 - 0.86*uMelt;
  vec3 a = q / (vec3(1.0, 0.93, 0.97)*s);
  float mx = max(a.x, max(a.y, a.z));
  float mn = min(a.x, min(a.y, a.z));
  float md = a.x + a.y + a.z - mx - mn;
  return smoothstep(0.72, 0.97, md) + 0.6*smoothstep(0.8, 0.98, mn);
}

void voro(vec3 x, out vec3 id, out float edge){
  vec3 i = floor(x), f = fract(x);
  float d1 = 8.0, d2 = 8.0;
  for(int k = 0; k < 27; k++){
    vec3 g = vec3(float(k - (k/3)*3), float((k/3) - (k/9)*3), float(k/9)) - 1.0;
    vec3 o = vec3(hash13(i + g), hash13(i + g + 17.3), hash13(i + g + 41.9));
    vec3 r = g + o - f;
    float d = dot(r, r);
    if(d < d1){ d2 = d1; d1 = d; id = i + g; } else if(d < d2){ d2 = d; }
  }
  edge = sqrt(d2) - sqrt(d1);
}

#ifdef CITY
// ---------------------------------------------------------------- the town frozen in the ice
// (unit cube space; ground at y = -0.7)
float gCityMat; vec3 gCityL; float gWin;
const float GY = -0.7;
const vec3 SCH = vec3(-0.5, -0.7, 0.47);
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
// a house: body + gable roof (ridge along z), eaves overhang a little
float house(vec3 p, vec3 hb, float roof){
  float body = sdBox(p - vec3(0.0, hb.y, 0.0), hb);
  vec3 r = p - vec3(0.0, hb.y*2.0, 0.0);
  float slope = max(abs(r.x)*roof + r.y - roof*hb.x*1.12, -r.y);
  float gable = max(slope * 0.7, abs(r.z) - hb.z*1.08);
  return min(body, gable);
}
// the school: a long hall with two floors of tall windows, a clock tower with a spire
float schoolSDF(vec3 l){
  float hall = sdBox(l - vec3(0.0, 0.075, 0.0), vec3(0.22, 0.075, 0.08));
  vec3 r = l - vec3(0.0, 0.15, 0.0);
  float roof = max(max(abs(r.z)*0.75 + r.y - 0.075*1.1, -r.y), abs(r.x) - 0.225);
  float tower = sdBox(l - vec3(0.0, 0.16, 0.06), vec3(0.045, 0.16, 0.045));
  vec3 s = l - vec3(0.0, 0.32, 0.06);
  float spire = max(max(abs(s.x), abs(s.z)) + s.y*0.42 - 0.052, -s.y);
  return min(min(hall, roof * 0.8), min(tower, spire * 0.8));
}
float wheelSDF(vec3 p){
  // ferris wheel in the x-y plane, radius 0.28
  vec3 c = vec3(0.44, GY + 0.36, -0.46);
  vec3 q = p - c;
  float d = 1e9;
  float rim = length(vec2(length(q.xy) - 0.28, abs(q.z) - 0.035)) - 0.008;
  d = min(d, rim);
  float a = atan(q.y, q.x) - uWheel;
  float sec = 6.2831853 / 8.0;
  float aa = mod(a + sec*0.5, sec) - sec*0.5;
  vec2 sp = length(q.xy) * vec2(cos(aa), sin(aa));
  float spoke = length(vec2(sp.y, abs(q.z) - 0.035)) - 0.004;
  spoke = max(spoke, sp.x - 0.28);
  d = min(d, spoke);
  d = min(d, length(q) - 0.03);
  float gA = floor((a + sec*0.5)/sec) * sec + uWheel;
  vec3 gp = vec3(cos(gA)*0.28, sin(gA)*0.28 - 0.045, 0.0);
  d = min(d, sdBox(q - gp, vec3(0.028, 0.026, 0.03)) - 0.006);
  vec3 lq = vec3(q.x, q.y, abs(q.z));
  d = min(d, sdCapsule(lq, vec3(0.0, 0.0, 0.045), vec3(-0.18, GY - c.y, 0.09), 0.009));
  d = min(d, sdCapsule(lq, vec3(0.0, 0.0, 0.045), vec3(0.18, GY - c.y, 0.09), 0.009));
  return d;
}
// streetlights: one side of each street
vec2 poleA(vec2 sq){ return vec2(mod(sq.x + 0.15, 0.3) - 0.15, sq.y - 0.12); }
vec2 poleB(vec2 sq){ return vec2(sq.x + 0.12, mod(sq.y + 0.15, 0.3) - 0.15); }
float cityMap(vec3 p){
  gCityMat = 0.0; gWin = 0.0;
  if(p.y > 0.2 && length(p.xz - vec2(0.44, -0.46)) > 0.4) return p.y - 0.18;
  float d = p.y - GY;
  d = max(d, sdBox(p, vec3(0.9, 1.2, 0.9)));
  float m = 1.0;
  gCityL = p;
  // houses on a grid, avoiding the streets, the school block and the fair
  vec2 cell = floor((p.xz + 0.9) / 0.3);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 cc = cell + vec2(float(i), float(j));
    if(cc.x < 0.0 || cc.y < 0.0 || cc.x > 5.0 || cc.y > 5.0) continue;
    vec2 ctr = (cc + 0.5) * 0.3 - 0.9;
    if(abs(ctr.x) < 0.16 || abs(ctr.y) < 0.16) continue;
    if(ctr.x > 0.1 && ctr.y < -0.1) continue;
    if(cc.x < 1.5 && cc.y > 3.5) continue;
    float hh = hash12(cc + 3.1);
    vec3 hp = vec3(p.x - ctr.x - (hh - 0.5)*0.03, p.y - GY, p.z - ctr.y);
    float rot = floor(hh*4.0) * 1.5707963;
    hp.xz = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * hp.xz;
    bool tall = abs(cc.x - 1.0) < 0.5 && abs(cc.y - 1.0) < 0.5;
    float hd;
    if(tall){
      // an apartment block: flat roof, four floors
      hd = sdBox(hp - vec3(0.0, 0.17, 0.0), vec3(0.085, 0.17, 0.085));
    } else {
      vec3 hb = vec3(0.07 + 0.02*hh, 0.04 + 0.035*fract(hh*7.0), 0.065);
      hd = house(hp, hb, 0.9);
    }
    if(hd < d){ d = hd; m = tall ? 8.0 : 2.0; gCityL = hp; gWin = hh; }
  }
  // the school
  vec3 sl = p - SCH;
  if(length(sl.xz) < 0.5){
    float sd = schoolSDF(sl);
    if(sd < d){ d = sd; m = 3.0; gCityL = sl; }
  }
  vec2 sq = p.xz;
  if(max(abs(sq.x), abs(sq.y)) < 0.86){
    float ps = min(length(poleA(sq)), length(poleB(sq)));
    float pd = max(ps - 0.005, max(p.y - (GY + 0.13), GY - p.y));
    if(pd < d){ d = pd; m = 4.0; }
    float bulb = length(vec3(ps, p.y - (GY + 0.135), 0.0)) - 0.011;
    if(bulb < d){ d = bulb; m = 5.0; }
  }
  // a row of trees along the back
  vec2 tc = vec2(mod(sq.x + 0.1, 0.2) - 0.1, sq.y + 0.84);
  float tree = length(vec3(tc.x, (p.y - GY - 0.075)*0.85, tc.y)) - 0.045;
  if(abs(sq.x) < 0.8 && tree < d){ d = tree; m = 6.0; }
  float wd = wheelSDF(p);
  if(wd < d){ d = wd; m = 7.0; }
  gCityMat = m;
  return d;
}
vec3 cityNormal(vec3 p){
  vec2 k = vec2(1.0, -1.0); float e = 0.0012;
  return normalize(k.xyy*cityMap(p + k.xyy*e) + k.yyx*cityMap(p + k.yyx*e) + k.yxy*cityMap(p + k.yxy*e) + k.xxx*cityMap(p + k.xxx*e));
}
vec3 cityLightAt(vec3 p, vec3 n){
  vec3 L = vec3(0.0);
  for(int k = 0; k < 2; k++){
    vec2 cell = k == 0 ? vec2(floor((p.x + 0.15)/0.3)*0.3, 0.12) : vec2(-0.12, floor((p.z + 0.15)/0.3)*0.3);
    vec3 b = vec3(cell.x, GY + 0.135, cell.y);
    vec3 dl = b - p; float dd = length(dl);
    L += WARM * 0.012 / (dd*dd + 0.004) * clamp(dot(n, dl/dd)*0.7 + 0.3, 0.0, 1.0);
  }
  vec3 wc = vec3(0.44, GY + 0.36, -0.46);
  vec3 dw = wc - p; float dwl = length(dw);
  L += BONE * 0.01 / (dwl*dwl + 0.02) * clamp(dot(n, dw/dwl)*0.6 + 0.4, 0.0, 1.0);
  return L * uCityGlow;
}
// engraving that never aliases: it fades to its average tone where it can't be resolved
float engraveCity(float f, float lit){
  float w = mix(0.08, 0.55, lit);
  float fw = fwidth(f);
  float line = 1.0 - smoothstep(w*0.5 - fw, w*0.5 + fw, abs(fract(f) - 0.5));
  return mix(line, w, smoothstep(0.18, 0.45, fw));
}
vec3 shadeCity(vec3 pu, vec3 rdw, float mat){
  vec3 n = cityNormal(pu);
  vec3 nw = qrot(uIceQ, n);
  float dif = clamp(dot(nw, uKeyDir), 0.0, 1.0);
  float fres_ = pow(1.0 - clamp(dot(nw, -rdw), 0.0, 1.0), 3.0);
  vec3 Lc = cityLightAt(pu, n);
  dif *= 0.55;
  float lit = clamp(dif*0.25 + dot(Lc, vec3(0.3))*1.1, 0.0, 1.0);
  vec3 base = vec3(0.006, 0.007, 0.01);
  vec3 col;
  bool ground = pu.y < GY + 0.004 && n.y > 0.7;
  if(pu.y < GY - 0.01){
    // the plinth under the town: smooth obsidian with one bright lip along the top edge
    col = base*0.8 + BONE*0.02*dif + Lc*0.04;
    col += (BONE*0.5 + WARM*0.4*uCityGlow) * smoothstep(0.012, 0.0, abs(pu.y - (GY - 0.012))) * 0.5;
  } else if(ground){
    // streets: smooth and dark with warm pools of lamplight; blocks: a faint paving grid
    bool street = abs(pu.x) < 0.16 || abs(pu.z) < 0.16;
    col = base + Lc*0.09 + BONE*0.01*dif;
    if(!street) col = mix(col, BONE*0.015 + Lc*0.12, engraveCity((pu.x + pu.z)*40.0, 0.3)*0.5);
  } else {
    // walls: siding courses; roofs: shingle courses that catch the moonlight and the rim
    float f = pu.y * 110.0 + 0.3*vnoise(pu*40.0);
    col = mix(base, BONE * (0.02 + 0.25*dif) + Lc*0.5, engraveCity(f, lit));
    col += Lc * 0.03;
    bool roof = n.y > 0.25 && n.y < 0.95;
    if(roof){
      col += BONE * 0.22 * dif*dif + uRimCol * 0.22 * fres_;
    }
  }
  col += uRimCol * 0.05 * fres_;
  if((mat > 1.5 && mat < 3.5) || mat > 7.5){
    // windows in rows, a few dark (someone's asleep)
    vec3 l = gCityL;
    vec2 wp = abs(n.x) > 0.6 ? l.zy : l.xy;
    float cols = mat > 2.5 && mat < 3.5 ? 18.0 : 26.0;
    float rows = mat > 2.5 && mat < 3.5 ? 13.0 : 24.0;
    vec2 g = vec2(fract(wp.x * cols), fract(wp.y * rows - 0.3));
    float win = step(0.28, g.x) * step(g.x, 0.72) * step(0.25, g.y) * step(g.y, 0.8);
    float top = mat > 7.5 ? 0.32 : (mat > 2.5 ? 0.14 : 0.075);
    win *= step(0.012, l.y) * step(l.y, top) * step(abs(n.y), 0.4);
    float on = step(0.25, hash12(floor(wp * vec2(cols, rows)) + gWin*31.0 + mat));
    col += WARM * win * on * 2.4 * uCityGlow;
    // the school clock, on the tower's face
    if(mat > 2.5 && mat < 3.5){
      vec2 cq = vec2(l.x, l.y - 0.255);
      float onFace = step(0.1, l.z) * step(abs(n.z), 1.1) * step(0.8, n.z);
      float rr = length(cq);
      float face = smoothstep(0.03, 0.027, rr) * onFace;
      float ah = 2.1, am = 0.5;
      vec2 hh2 = vec2(sin(ah), cos(ah)), mm2 = vec2(sin(am), cos(am));
      float hand = max(smoothstep(0.004, 0.002, abs(dot(cq, vec2(hh2.y, -hh2.x)))) * step(0.0, dot(cq, hh2)) * step(dot(cq, hh2), 0.016),
                       smoothstep(0.003, 0.0015, abs(dot(cq, vec2(mm2.y, -mm2.x)))) * step(0.0, dot(cq, mm2)) * step(dot(cq, mm2), 0.024));
      float ring = smoothstep(0.003, 0.0, abs(rr - 0.027)) * onFace;
      col = mix(col, BONE * 2.2 * uCityGlow, face);
      col = mix(col, vec3(0.01), (hand*face + ring) * 0.9);
    }
  }
  if(mat > 3.5 && mat < 4.5) col = base + BONE*0.06*dif + Lc*0.15;
  if(mat > 4.5 && mat < 5.5){
    // streetlight bulbs; one flickers at the end of normal
    float fl = 1.0 - uFlicker * step(0.0, pu.x - 0.1) * step(pu.x, 0.2) * step(abs(pu.z - 0.12), 0.02);
    col = WARM * 5.0 * uCityGlow * fl;
  }
  if(mat > 6.5 && mat < 7.5){
    vec3 q = pu - vec3(0.44, GY + 0.36, -0.46);
    float rr = length(q.xy);
    float bulbs = smoothstep(0.3, 0.9, sin((atan(q.y, q.x) - uWheel) * 24.0)) * smoothstep(0.02, 0.0, abs(rr - 0.28));
    col = base + BONE*(0.04 + 0.3*dif) + uRimCol*0.15*fres_ + BONE * bulbs * 3.0 * uCityGlow;
  }
  if(mat > 5.5 && mat < 6.5) col = vec3(0.008, 0.012, 0.01) + BONE*0.05*dif + Lc*0.12 + uRimCol*0.1*fres_;
  return col;
}
#endif

// interior: cracks, trapped bubbles, cloudy core, the veils, the town
vec3 iceInterior(vec3 ro, vec3 rd, float tExit, inout vec3 thr, out float stop){
  stop = 0.0;
  vec3 col = vec3(0.0);
  vec3 lo = qinv(uIceQ, ro - uIcePos) / uIceSize;
  vec3 ld = qinv(uIceQ, rd);
  float te = tExit / uIceSize;
#ifdef CITY
  float s = 1.0;
  // the town: trace it inside the ice first (it may stop the ray)
  float tc = -1.0;
  {
    float t = 0.0;
    for(int i = 0; i < 70; i++){
      if(t > te) break;
      float d = cityMap(lo + ld*t);
      if(d < 0.0008) { tc = t; break; }
      t += max(d*0.8, 0.002);
    }
  }
  if(tc > 0.0) te = tc;
#else
  float s = 1.0 - 0.86*uMelt;
#endif
  for(int i = 0; i < ${NCR}; i++){
#ifdef CITY
    if(i > 1) break;
#endif
    vec3 n = uCrackN[i].xyz; vec3 c = uCrackC[i].xyz * s; float R = uCrackC[i].w * s;
#ifdef CITY
    c = c*0.7 + vec3(0.1, 0.35, -0.1); R *= 0.85;
#endif
    float dn = dot(ld, n);
    if(abs(dn) < 1e-3) continue;
    float t = dot(c - lo, n) / dn;
    if(t <= 0.0 || t >= te) continue;
    vec3 p = lo + ld*t;
    vec3 dp = p - c;
    float r = length(dp - n*dot(dp, n));
    float edge = R * (0.62 + 0.6*vnoise(p*3.3 + float(i)*7.1));
    float mask = smoothstep(edge, edge*0.78, r) * (1.0 - uMelt);
    if(mask <= 0.001) continue;
    float g = pow(1.0 - abs(dn), 3.0);
    float F = 0.06 + 0.94*g;
    vec3 wn = qrot(uIceQ, n) * (dn > 0.0 ? -1.0 : 1.0);
    vec3 film = 0.9 + 0.1*cos(6.2831*(vec3(0.0, 0.33, 0.67) + r*2.6 + g*1.4));
    float stria = 0.65 + 0.35*sin(dot(p, vec3(23.0, 17.0, 31.0)) + vnoise(p*9.0)*5.0);
    col += thr * mask * F * env(reflect(rd, wn)) * film * stria * 0.8;
    // the fracture front: a faint, broken feather line (not a drawn ring)
    float front = smoothstep(0.03, 0.0, abs(r - edge*0.86)) * mask * smoothstep(0.45, 0.75, vnoise(p*14.0 + float(i)));
    col += thr * front * BONE * 0.015 * (0.4 + 0.6*clamp(dot(uKeyDir, wn)*0.5 + 0.5, 0.0, 1.0));
    thr *= 1.0 - mask*F*0.55;
  }
  for(int i = 0; i < ${NIB}; i++){
    vec3 c = uIBub[i].xyz * s; float rr = uIBub[i].w * mix(1.0, 0.6, uMelt);
#ifdef CITY
    rr *= 0.35; c.y = c.y*0.5 + 0.35;
#endif
    vec3 oc = lo - c; float b = dot(oc, ld); float cc = dot(oc, oc) - rr*rr; float h = b*b - cc;
    if(h < 0.0) continue;
    float t = -b - sqrt(h);
    if(t <= 0.0 || t >= te) continue;
    vec3 n = normalize(lo + ld*t - c);
    float cosi = abs(dot(n, ld));
    float ring = pow(1.0 - cosi, 2.2);
    vec3 wn = qrot(uIceQ, n);
    col += thr * (env(reflect(rd, wn)) * (0.12 + 0.88*ring) + BONE*0.03*ring + uInnerGlow*WARM*0.02*ring);
    thr *= mix(0.5, 0.92, cosi);
  }
  // cloudy core + veils of micro-bubbles (the freezing front), a short volume march
  float jit = jitter(3.0);
  const int NV = 10;
  float dt = te / float(NV);
  vec3 kIn = uKeyCol * 0.05;
  for(int i = 0; i < NV; i++){
    vec3 p = lo + ld*dt*(float(i) + jit);
#ifdef CITY
    float rc = length((p - vec3(0.0, 0.2, 0.0)) / vec3(0.9, 0.7, 0.9));
    float core = smoothstep(1.1, 0.5, rc) * smoothstep(-0.6, 0.0, p.y) * 0.25;
#else
    float rc = length(p / vec3(0.5, 0.46, 0.5) / s);
    float core = smoothstep(1.0, 0.15, rc);
#endif
    float n1 = fbm3(p*3.0 + 1.7);
    vec3 pd = p / max(length(p), 1e-3);
    // feathers: streams of micro-bubbles that grew inward from each face
    float feather = smoothstep(0.6, 0.9, vnoise(pd*13.0 + vec3(0.0, rc*3.0, 0.0))) * smoothstep(1.4, 0.5, rc) * smoothstep(0.1, 0.5, rc) * (0.5 + vnoise(p*7.0));
    float veil = smoothstep(0.62, 0.8, vnoise(pd*6.5 + rc*1.3)) * smoothstep(1.35, 0.35, rc);
    float dens = (core*(0.2 + 1.3*n1*n1*1.6) + veil*0.25 + feather*0.9) * uCore;
    float a = 1.0 - exp(-dens*dt*1.8);
    vec3 L = BONE*0.03*uEnvGain + kIn*(0.7 + 0.5*dot(rd, uKeyDir)) + uRimCol*0.08*pow(max(dot(rd, uRimDir), 0.0), 2.0) + uBackCol*0.05;
#ifdef CITY
    L += WARM * uInnerGlow * 0.12 * smoothstep(0.4, -0.7, p.y) * uCityGlow;
#else
    L += CHER * uInnerGlow * 0.3;
#endif
    col += thr * a * L;
    thr *= 1.0 - a;
  }
#ifdef CITY
  // the whole block glows softly with the town's light
  col += thr * WARM * uInnerGlow * 0.006 * te * uCityGlow;
  if(tc > 0.0){
    vec3 pu = lo + ld*tc;
    cityMap(pu);
    col += thr * shadeCity(pu, rd, gCityMat) * vec3(0.9, 0.95, 1.0);
    stop = 1.0;
  }
#endif
  return col;
}

// ---------------------------------------------------------------- water
float gCrown = 0.0;
float waterH(vec2 xz){
  float h = 0.0;
  float r = length(xz);
  h += 0.075 * exp(-max(0.0, RI - r) / 0.06);
  h += 0.012*(vnoise(vec3(xz*1.4, uTime*0.45)) - 0.5) + 0.005*(vnoise(vec3(xz*4.2, uTime*1.1)) - 0.5);
  float dt = uTime - uImpT;
  if(dt > 0.0 && uImpAmp > 0.0){
    vec2 d = xz - uImpXZ; float rr = length(d);
    float ang = atan(d.y, d.x);
    // the crown: a ring sheet that rises with a scalloped lip, then falls back
    float Rc = 1.45 + 0.9*sqrt(dt);
    float lip = 0.7 + 0.45*smoothstep(0.35, 0.8, vnoise(vec3(ang*3.2, 0.7, 2.0))) + 0.25*sin(ang*11.0 + 1.3);
    float Hc = 1.25 * smoothstep(0.0, 0.16, dt) * exp(-dt*2.3) * lip;
    float wc = 0.13 + 0.12*dt;
    float cr = Hc * exp(-pow((rr - Rc)/wc, 2.0)) * uImpAmp;
    gCrown = cr;
    h += cr;
    // the crater the cube punches in, then refills
    h -= 0.55 * uImpAmp * smoothstep(0.0, 0.08, dt) * exp(-dt*2.6) * exp(-pow(rr/1.5, 4.0));
    // outgoing ring waves
    float c = 3.6;
    float front = c*dt + Rc*0.4;
    float envw = exp(-dt*0.75) * smoothstep(front + 0.3, front - 1.6, rr) * smoothstep(Rc*0.7, Rc*1.05, rr);
    h += 0.09 * uImpAmp * envw * sin(7.0*(rr - c*dt));
    // reflected off the wall, fainter
    float rw = 2.0*RI - rr;
    h += 0.04 * uImpAmp * exp(-dt*0.9) * smoothstep(0.4, 1.4, dt) * sin(7.0*(rw - c*dt)) * smoothstep(c*dt - 1.0, c*dt + 1.0, rw) * smoothstep(c*dt + 2.5, c*dt, rw);
  }
  return h;
}
vec3 waterNormal(vec2 xz){
  float e = 0.012;
  float hx = waterH(xz + vec2(e, 0.0)) - waterH(xz - vec2(e, 0.0));
  float hz = waterH(xz + vec2(0.0, e)) - waterH(xz - vec2(0.0, e));
  return normalize(vec3(-hx, 2.0*e, -hz));
}
// interval of a ray inside the infinite vertical cylinder of radius R
vec2 cylIv(vec3 ro, vec3 rd, float R){
  float a = dot(rd.xz, rd.xz);
  float b = dot(ro.xz, rd.xz);
  float c = dot(ro.xz, ro.xz) - R*R;
  if(a < 1e-8) return c < 0.0 ? vec2(-1e9, 1e9) : vec2(1e9, -1e9);
  float h = b*b - a*c;
  if(h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2((-b - h)/a, (-b + h)/a);
}
// first crossing of the surface along the ray (fromAbove: looking for going under)
float traceWater(vec3 ro, vec3 rd, float tmax, bool fromAbove){
  vec2 ci = cylIv(ro, rd, RI - 0.002);
  float y0 = -1.2, y1 = 1.7;
  float ta, tb;
  if(abs(rd.y) < 1e-5){ ta = -1e9; tb = 1e9; if(ro.y < y0 || ro.y > y1) return -1.0; }
  else { float t0 = (y0 - ro.y)/rd.y, t1 = (y1 - ro.y)/rd.y; ta = min(t0, t1); tb = max(t0, t1); }
  float s0 = max(max(ci.x, ta), 0.0), s1 = min(min(ci.y, tb), tmax);
  if(s0 >= s1) return -1.0;
  float sg = fromAbove ? 1.0 : -1.0;
  vec3 p = ro + rd*s0;
  if((p.y - waterH(p.xz))*sg < 0.0) return -1.0;
  float dt = (s1 - s0) / 40.0;
  float t = s0;
  for(int i = 0; i < 40; i++){
    float tn = t + dt;
    vec3 q = ro + rd*tn;
    if((q.y - waterH(q.xz))*sg < 0.0){
      float a = t, b = tn;
      for(int k = 0; k < 7; k++){ float m = (a + b)*0.5; vec3 w = ro + rd*m; if((w.y - waterH(w.xz))*sg < 0.0) b = m; else a = m; }
      return b;
    }
    t = tn;
  }
  return -1.0;
}

// the cold plume and the even glow it mixes into (thermal view)
// thermal false colour: cold (0 °C) Cherenkov blue -> hot (80 °C) amber
vec3 tcol(float k){ return mix(vec3(0.12, 0.34, 1.0), vec3(1.0, 0.46, 0.13), smoothstep(0.0, 1.0, k)); }
// the thermal camera's palette (k = T / 80 °C): blue -> violet -> magenta-red -> amber -> pale gold
vec3 tpal(float k){
  k = clamp(k, 0.0, 1.0);
  vec3 c0 = vec3(0.04, 0.38, 1.0), c1 = vec3(0.38, 0.1, 0.95), c2 = vec3(1.0, 0.1, 0.34), c3 = vec3(1.0, 0.45, 0.04), c4 = vec3(1.0, 0.72, 0.12);
  if(k < 0.3) return mix(c0, c1, smoothstep(0.0, 0.3, k));
  if(k < 0.6) return mix(c1, c2, smoothstep(0.3, 0.6, k));
  if(k < 0.85) return mix(c2, c3, smoothstep(0.6, 0.85, k));
  return mix(c3, c4, smoothstep(0.85, 1.0, k));
}
// what a thermal camera sees along a straight ray (it doesn't refract): the room at
// 20 °C, the glass and the table warmed by the water, the hot water with the cold
// meltwater sinking through it in sheets, and the ice itself at 0 °C
vec3 thermalCam(vec3 ro, vec3 rd){
  float kRoom = 0.25;
  float mixd = uThermalMix;
  float kHot = mix(1.0, 0.925, mixd);
  vec3 col = tpal(kRoom) * 0.022;
  float tFar = 1e4;
  // table: warmed in a halo around the glass base
  if(rd.y < 0.0){
    float tf = (YFOOT - ro.y)/rd.y;
    if(tf > 0.0){
      vec3 pf = ro + rd*tf;
      float r = length(pf.xz);
      float k = kRoom + 0.4*exp(-max(0.0, r - RO)*0.7);
      col = tpal(k) * (0.03 + 0.1*exp(-max(0.0, r - RO)*0.7));
      tFar = tf;
    }
  }
  // the glass: walls as glowing outlines (thermal sees the warm wall edge-on)
  vec2 co = cylIv(ro, rd, RO);
  vec2 ci = cylIv(ro, rd, RI);
  float shell = 0.0;
  if(co.x > 0.0 && co.x < tFar){
    vec3 p = ro + rd*co.x;
    if(p.y < YRIM && p.y > YFOOT){
      float path = (ci.x > co.x && ci.x < co.y) ? (ci.x - co.x) : (co.y - co.x);
      float edge = smoothstep(0.45, 1.6, path);
      float kw = p.y < 0.0 ? 0.82 : mix(0.82, 0.45, smoothstep(0.0, YRIM, p.y));
      shell = edge;
      col = mix(col, tpal(kw) * 0.3, edge * 0.85);
      if(p.y < YBASE) col = tpal(0.6) * 0.16;
    }
  }
  // the water column
  float t0 = max(ci.x, 0.0), t1 = min(ci.y, tFar);
  if(t1 > t0){
    // clip to the water's height range
    if(abs(rd.y) > 1e-5){
      float ta = (YBASE - ro.y)/rd.y, tb = (0.0 - ro.y)/rd.y;
      t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb));
    } else if(ro.y > 0.0 || ro.y < YBASE) t1 = t0;
  }
  if(t1 > t0){
    const int N = 14;
    float dt = (t1 - t0) / float(N);
    float jt = jitter(17.0);
    float kSum = 0.0, kMin = 1.0, sheetMax = 0.0;
    for(int i = 0; i < N; i++){
      vec3 p = ro + rd*(t0 + dt*(float(i) + jt));
      vec3 q = p - uIcePos;
      float depth = max(0.0, -q.y);
      float sw = uTime*1.4 + depth*0.35;
      vec2 xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * q.xz;
      vec3 w = vec3(xz.x, q.y + uTime*2.2, xz.y) * 0.55;
      w += 1.1*vec3(vnoise(w*0.8 + 1.7) - 0.5, 0.0, vnoise(w*0.8 + 6.3) - 0.5);
      float n = fbm3(w*1.25);
      float wid = 0.9 + 0.6*depth;
      float column = exp(-dot(q.xz, q.xz)/(wid*wid)) * smoothstep(0.8, -0.3, q.y);
      float cold = column * smoothstep(0.36, 0.62, n) * (1.0 - mixd);
      float sheet = smoothstep(0.06, 0.0, abs(n - 0.5)) * column * (1.0 - mixd);
      float k = mix(kHot, 0.05, cold);
      kSum += k; kMin = min(kMin, k); sheetMax = max(sheetMax, sheet);
    }
    float kAvg = kSum / float(N);
    float k = mix(kAvg, kMin, 0.78);
    vec3 wc = tpal(k) * (0.27 + 0.12*sheetMax);
    // the even endpoint glows a little brighter, like a level reading
    wc *= 1.0 + 0.25*mixd;
    col = mix(col, wc, 0.92);
  }
  // the ice: 0 °C
  float ti = traceIce(ro, rd, tFar);
  if(ti > 0.0 && (t1 <= t0 || ti < t1 + 0.5)){
    vec3 pi = ro + rd*ti;
    vec3 n = iceNormal(pi);
    float edge = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.0);
    col = mix(col, tpal(0.0) * (0.32 + 0.25*edge), 0.92);
  }
  // warm air rising off the surface (faint)
  if(rd.y > -0.6){
    vec2 cs = cylIv(ro, rd, RI + 0.6);
    if(cs.y > max(cs.x, 0.0)){
      vec3 pm = ro + rd*max(cs.x, 0.0);
      float h = smoothstep(4.0, 0.0, pm.y) * step(0.0, pm.y);
      col += tpal(0.7) * 0.015 * h * (0.5 + vnoise(vec3(pm.xz*0.6, pm.y*0.4 - uTime*0.5)));
    }
  }
  // sensor texture: fine raster lines and noise
  col *= 0.9 + 0.1*sin(vUv.y * 1700.0);
  col *= 0.94 + 0.12*hash13(vec3(floor(gl_FragCoord.xy*0.5), floor(uTime*24.0)));
  return col;
}
// the thermal view inside the water: hot water glows amber, the cold meltwater
// sinks from the cube in curling blue sheets (schlieren), and as it mixes the
// sheets dissolve into one even colour (one temperature)
vec3 thermal(vec3 ro, vec3 rd, float tmax){
  vec3 e = vec3(0.0);
  float jt = jitter(7.0);
  const int N = 10;
  float L = min(tmax, 16.0);
  float dt = L / float(N);
  float mixd = uThermalMix;
  for(int i = 0; i < N; i++){
    vec3 p = ro + rd*dt*(float(i) + jt);
    if(p.y > 0.05 || p.y < YBASE) continue;
    float rw = length(p.xz);
    if(rw > RI) continue;
    vec3 q = p - uIcePos;
    // the cold column sinks and swirls (time-lapse: fast), widening with depth
    float depth = max(0.0, -q.y);
    float sw = uTime*1.4 + depth*0.35;
    vec2 xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * q.xz;
    vec3 w = vec3(xz.x, q.y + uTime*2.2, xz.y) * 0.55;
    w += 1.1*vec3(vnoise(w*0.8 + 1.7) - 0.5, 0.0, vnoise(w*0.8 + 6.3) - 0.5);
    float n = fbm3(w*1.25);
    float wid = 0.9 + 0.55*depth;
    float column = exp(-dot(q.xz, q.xz)/(wid*wid)) * smoothstep(0.6, -0.3, q.y);
    float cold = column * smoothstep(0.38, 0.62, n) * (1.0 - mixd);
    // sharp thermal fronts where the field crosses its middle value
    float sheet = smoothstep(0.07, 0.0, abs(n - 0.5)) * column * (1.0 - mixd);
    // the hot water's own convection cells, faint, also dissolving as it all evens out
    vec3 wc = vec3(p.x, p.y*0.7 - uTime*0.6, p.z) * 0.45;
    float nc = fbm3(wc + 0.6*vec3(vnoise(wc*1.3 + 4.0), 0.0, vnoise(wc*1.3 + 8.0)));
    float conv = smoothstep(0.06, 0.0, abs(nc - 0.52)) * (1.0 - mixd);
    float edge = smoothstep(RI, RI - 0.35, rw);
    vec3 hot = tcol(1.0) * (0.0024 + 0.024*conv) * (1.0 - cold);
    vec3 cool = tcol(0.0) * (0.05*cold + 0.16*sheet);
    // the one temperature: an even glow, light enough to see the table through
    vec3 even = tcol(0.925) * (0.0019 + 0.0025*smoothstep(0.08, 0.0, abs(nc - 0.52))) * mixd;
    e += (hot + cool + even) * edge * dt;
  }
  return e * uThermal;
}

// ---------------------------------------------------------------- steam
vec4 steam(vec3 ro, vec3 rd, float tmax){
  // returns (in-scatter, transmittance)
  vec2 ci = cylIv(ro, rd, RI + 0.9);
  float y0 = 0.05, y1 = 9.0;
  float ta, tb;
  if(abs(rd.y) < 1e-5){ ta = -1e9; tb = 1e9; }
  else { float t0 = (y0 - ro.y)/rd.y, t1 = (y1 - ro.y)/rd.y; ta = min(t0, t1); tb = max(t0, t1); }
  float s0 = max(max(ci.x, ta), 0.0), s1 = min(min(ci.y, tb), tmax);
  if(s0 >= s1 || uSteam < 0.001) return vec4(0.0, 0.0, 0.0, 1.0);
  const int N = 9;
  float dt = (s1 - s0) / float(N);
  float jt = jitter(11.0);
  vec3 acc = vec3(0.0); float T = 1.0;
  float phK = 0.25 + 0.75*pow(max(dot(rd, uKeyDir)*0.5 + 0.5, 0.0), 3.0);
  float phR = pow(max(dot(rd, uRimDir), 0.0), 6.0);
  for(int i = 0; i < N; i++){
    vec3 p = ro + rd*(s0 + dt*(float(i) + jt));
    float rr = length(p.xz + vec2(sin(p.y*0.5 + uTime*0.3), cos(p.y*0.4 - uTime*0.25))*0.5*p.y*0.2);
    // it lifts off the surface near the walls and blooms above the rim; the middle stays clear
    float ring = mix(smoothstep(RI*0.35, RI*0.8, rr), 1.0, smoothstep(1.5, 4.5, p.y));
    float fall = smoothstep(0.0, 0.35, p.y) * (0.35 + smoothstep(2.0, 4.5, p.y)) * exp(-p.y*0.28) * smoothstep(RI + 0.3 + p.y*0.2, RI*0.5, rr) * ring;
    if(fall < 0.002) continue;
    vec3 w = p * vec3(0.5, 0.18, 0.5) - vec3(0.0, uTime*0.16, 0.0);
    vec3 wq = w + 1.1*vec3(vnoise(w*0.9 + 1.7) - 0.5, 0.0, vnoise(w*0.9 + 6.3) - 0.5);
    float n = fbm3(wq*1.8 + vec3(0.0, -uTime*0.08, 0.0));
    // thin sheets: the steam curls into ribbons, not a fog
    float wisp = smoothstep(0.1, 0.0, abs(n - 0.56)) * smoothstep(0.35, 0.6, vnoise(wq*0.7 + 9.1));
    float dens = wisp * fall * uSteam * 0.9;
    if(dens < 1e-3) continue;
    float a = 1.0 - exp(-dens*dt);
    vec3 L = uKeyCol * 0.03 * phK + uRimCol * 0.3 * phR + uBackCol * 0.35 * pow(max(-rd.z, 0.0), 4.0) + BONE*0.006;
    acc += T * a * L;
    T *= 1.0 - a;
    if(T < 0.02) break;
  }
  return vec4(acc, T);
}

// ---------------------------------------------------------------- table, base, rim
float caustic(vec2 uv, float time){
  vec2 p = mod(uv*6.2831, 6.2831) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for(int n = 0; n < 4; n++){
    float t = time * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t)/inten), p.y / (cos(i.y + t)/inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
vec3 shadeTable(vec3 p, vec3 rd){
  vec3 n = vec3(0.0, 1.0, 0.0);
  float r = length(p.xz);
  // a soft pool of key light, lacquer reflections, and the tumbler's caustic
  float pool = exp(-dot(p.xz - vec2(-1.0, 1.0), p.xz - vec2(-1.0, 1.0)) / 180.0);
  vec3 col = vec3(0.006, 0.0063, 0.0072) * pool + BONE * 0.035 * pool * clamp(dot(n, uKeyDir), 0.0, 1.0);
  float F = fres(abs(rd.y), 1.0, 1.5);
  // glossy reflection (per-sample jitter blurs it in the accumulation)
  vec3 jn = normalize(n + 0.03*vec3(jitter(1.0) - 0.5, 0.0, jitter(2.0) - 0.5));
  col += env(reflect(rd, jn)) * F * 0.7;
  if(uGlassOn > 0.5){
    vec2 cc = p.xz + uKeyDir.xz * 4.5;
    float cr = length(cc);
    float cmask = smoothstep(RI*1.35, RI*0.4, cr) * (1.0 - smoothstep(RO*0.9, RO*1.02, r)*0.0);
    float cs = caustic(cc*0.12 + 0.3, uTime*0.35);
    col += uKeyCol * 0.05 * cmask * (0.25 + 1.6*cs) * uCaustic;
    // a bright focus ring where the tumbler's wall acts as a lens
    col += uKeyCol * 0.08 * exp(-pow((cr - RI*0.95)/0.25, 2.0)) * smoothstep(-0.2, 0.6, dot(normalize(cc + 1e-4), -uKeyDir.xz)) * uCaustic;
    // contact shadow of the base
    col *= 0.35 + 0.65*smoothstep(RO, RO + 0.5, r);
  }
  return col;
}
float rimSDF(vec3 p){
  float rm = (RI + RO) * 0.5, rw = (RO - RI) * 0.5;
  return length(vec2(length(p.xz) - rm, p.y - YRIM)) - rw;
}
float traceRim(vec3 ro, vec3 rd, float tmax){
  float rw = (RO - RI) * 0.5 + 0.02;
  if(abs(rd.y) < 1e-5) return -1.0;
  float t0 = (YRIM - rw - ro.y)/rd.y, t1 = (YRIM + rw - ro.y)/rd.y;
  float a = max(min(t0, t1), 0.0), b = min(max(t0, t1), tmax);
  if(a >= b) return -1.0;
  float t = a;
  for(int i = 0; i < 40; i++){
    if(t > b) break;
    float d = rimSDF(ro + rd*t);
    if(d < 0.0005) return t;
    t += max(d, 0.002);
  }
  return -1.0;
}
vec3 rimNormal(vec3 p){
  float rm = (RI + RO) * 0.5;
  vec2 q = vec2(length(p.xz) - rm, p.y - YRIM);
  vec2 n2 = normalize(q);
  vec2 radial = normalize(p.xz);
  return normalize(vec3(radial.x*n2.x, n2.y, radial.y*n2.x));
}

// ---------------------------------------------------------------- droplets & bubbles
// nearest sphere of a list along a ray
float traceSpheres(vec3 ro, vec3 rd, float tmax, bool drops, out vec4 S){
  float best = tmax; S = vec4(0.0);
  if(drops){
    for(int i = 0; i < ${NDROP}; i++){
      vec4 s = uDrop[i];
      if(s.w <= 0.0) continue;
      vec3 oc = ro - s.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - s.w*s.w; float h = b*b - c;
      if(h < 0.0) continue;
      float t = -b - sqrt(h);
      if(t > 1e-4 && t < best){ best = t; S = s; }
    }
  } else {
    for(int i = 0; i < ${NBUB}; i++){
      vec4 s = uBub[i];
      if(s.w <= 0.0) continue;
      vec3 oc = ro - s.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - s.w*s.w; float h = b*b - c;
      if(h < 0.0) continue;
      float t = -b - sqrt(h);
      if(t > 1e-4 && t < best){ best = t; S = s; }
    }
  }
  return best < tmax ? best : -1.0;
}
// a droplet is a tiny lens: reflection plus the inverted studio through it
vec3 shadeDrop(vec3 p, vec3 rd, vec4 s){
  vec3 n = normalize(p - s.xyz);
  float cosi = clamp(dot(-rd, n), 0.0, 1.0);
  float F = fres(cosi, 1.0, N_WATER);
  vec3 col = env(reflect(rd, n)) * F;
  vec3 r1 = refract(rd, n, 1.0/N_WATER);
  // exit on the far side of the sphere
  float tt = -2.0*dot(p - s.xyz, r1);
  vec3 pe = p + r1*tt;
  vec3 ne = normalize(pe - s.xyz);
  vec3 r2 = refract(r1, -ne, N_WATER);
  if(dot(r2, r2) < 1e-4) r2 = reflect(r1, -ne);
  col += envDisp(r2, (refract(r1, -ne, N_WATER*1.012) - r2)*2.0) * (1.0 - F) * 0.92;
  // a lens gathers light: the key's glint on the front, the backlight's ring behind
  col += uKeyCol * 0.3 * pow(clamp(dot(reflect(rd, n), uKeyDir), 0.0, 1.0), 30.0);
  col += (uRimCol*0.08 + uBackCol*0.12) * pow(1.0 - cosi, 4.0);
  // backlit: the droplet focuses the light behind it into a bright core
  col += (uRimCol*0.06 + uBackCol*0.25) * pow(clamp(dot(rd, uRimDir)*0.5 + 0.5, 0.0, 1.0), 3.0) * smoothstep(0.4, 1.0, cosi);
  col += uKeyCol * 0.04 * pow(clamp(dot(r2, uKeyDir), 0.0, 1.0), 4.0);
  return col;
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  vec3 ro0 = ro, rd0 = rd;
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  vec3 disp = vec3(0.0);
  float depthT = -1.0; vec3 depthP = vec3(0.0);
  // 0 air, 1 water, 2 ice
  int med = 0;
  bool justLeft = false;
#ifndef CITY
  if(uWaterOn > 0.5 && length(ro.xz) < RI && ro.y < waterH(ro.xz) && ro.y > YBASE) med = 1;
#endif
  for(int bounce = 0; bounce < 7; bounce++){
    if(max(thr.r, max(thr.g, thr.b)) < 0.01) break;
    if(med == 2){
      float te = marchInside(ro, rd);
      float stop;
      col += iceInterior(ro, rd, te, thr, stop);
      if(stop > 0.5) break;
      vec3 pe = ro + rd*te;
      vec3 n = iceNormal(pe);
      int outside = 0;
#ifndef CITY
      if(uWaterOn > 0.5 && length(pe.xz) < RI && pe.y < waterH(pe.xz)) outside = 1;
#endif
      float nOut = outside == 1 ? 1.12 : 1.0;   // (ice and water nearly match: a nudge keeps the cube readable)
      float eta = N_ICE / nOut;
      vec3 rr = refract(rd, -n, eta);
      if(dot(rr, rr) < 1e-5){
        // total internal reflection: the cube's bright inner facets
        col += thr * BONE * 0.004;
        rd = reflect(rd, -n); ro = pe - n*0.002*uIceSize;
        continue;
      }
      float F = fres(dot(rd, n), N_ICE, nOut);
      thr *= 1.0 - F;
      disp += (refract(rd, -n, eta*1.018) - rr) * 0.8;
      rd = rr; ro = pe + n*0.004*uIceSize; med = outside;
      justLeft = true;
      continue;
    }
    // ---- find the nearest interface in air or water
    float tHit = 1e4; int kind = 0; vec4 S = vec4(0.0);
    float ti = justLeft ? -1.0 : traceIce(ro, rd, tHit);
    justLeft = false;
    if(ti > 0.0){ tHit = ti; kind = 1; }
#ifdef CITY
    // the town, once the ice has melted off it
    {
      vec3 lo = qinv(uIceQ, ro - uIcePos) / uIceSize;
      vec3 ld = qinv(uIceQ, rd);
      vec3 bo = vec3(0.95, 0.42, 0.95);
      vec3 bc = vec3(0.0, -0.45, 0.0);
      vec3 m0 = (bc - bo - lo)/ld, m1 = (bc + bo - lo)/ld;
      vec3 tmin = min(m0, m1), tmax3 = max(m0, m1);
      float a = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
      float b = min(min(tmax3.x, tmax3.y), tmax3.z);
      b = min(b, tHit / uIceSize);
      float t = a;
      if(a < b){
        for(int i = 0; i < 80; i++){
          if(t > b) break;
          float d = cityMap(lo + ld*t);
          if(d < 0.0008){ if(t*uIceSize < tHit){ tHit = t*uIceSize; kind = 8; } break; }
          t += max(d*0.8, 0.002);
        }
      }
    }
    // meltwater droplets running down and falling
    { vec4 Sd; float td = traceSpheres(ro, rd, tHit, true, Sd); if(td > 0.0){ tHit = td; kind = 7; S = Sd; } }
    // the floor: black mirror, and the puddle
    if(rd.y < 0.0){
      float tf = (uFloorY - ro.y)/rd.y;
      if(tf > 0.0 && tf < tHit){ tHit = tf; kind = 9; }
    }
#else
    if(uWaterOn > 0.5){
      float tw = traceWater(ro, rd, tHit, med == 0);
      if(tw > 0.0){ tHit = tw; kind = 2; }
      vec2 ci = cylIv(ro, rd, RI);
      if(med == 0 && ci.x > 1e-4 && ci.x < tHit){
        vec3 p = ro + rd*ci.x;
        if(p.y < waterH(p.xz) - 0.002 && p.y > YBASE){ tHit = ci.x; kind = 3; }
      }
      if(med == 1 && ci.y > 1e-4 && ci.y < tHit){
        vec3 p = ro + rd*ci.y;
        if(p.y > YBASE){ tHit = ci.y; kind = 4; }
      }
      if(med == 1 && rd.y < 0.0){
        float tb = (YBASE - ro.y)/rd.y;
        if(tb > 0.0 && tb < tHit){ tHit = tb; kind = 5; }
      }
      if(med == 1){
        float tbub = traceSpheres(ro, rd, tHit, false, S);
        if(tbub > 0.0){ tHit = tbub; kind = 6; }
      }
    }
    if(med == 0){
      vec4 Sd;
      float td = traceSpheres(ro, rd, tHit, true, Sd);
      if(td > 0.0){ tHit = td; kind = 7; S = Sd; }
      if(uGlassOn > 0.5){
        float tr = traceRim(ro, rd, tHit);
        if(tr > 0.0){ tHit = tr; kind = 10; }
        // the thick base
        vec2 co = cylIv(ro, rd, RO);
        if(co.x > 1e-4 && co.x < tHit){
          vec3 p = ro + rd*co.x;
          if(p.y < YBASE && p.y > YFOOT){ tHit = co.x; kind = 11; }
        }
      }
      if(uTableOn > 0.5 && rd.y < 0.0){
        float tf = (YFOOT - ro.y)/rd.y;
        if(tf > 0.0 && tf < tHit){ tHit = tf; kind = 9; }
      }
    }
#endif
    // ---- volumes along the segment
#ifndef CITY
    if(med == 0 && bounce < 3 && uWaterOn > 0.5){
      vec4 st = steam(ro, rd, tHit);
      col += thr * st.rgb; thr *= mix(1.0, st.a, 0.3);
    }
    if(med == 1){
      if(uThermal > 0.001) col += thr * thermal(ro, rd, tHit);
      thr *= exp(-vec3(0.016, 0.009, 0.006) * min(tHit, 30.0));
    }
    // ---- thin glass walls crossed by an air segment
    if(med == 0 && uGlassOn > 0.5){
      for(int w = 0; w < 2; w++){
        float R = w == 0 ? RO : RI;
        vec2 ci = cylIv(ro, rd, R);
        for(int k = 0; k < 2; k++){
          float t = k == 0 ? ci.x : ci.y;
          if(t <= 1e-4 || t >= tHit) continue;
          vec3 p = ro + rd*t;
          if(p.y > YRIM || p.y < (w == 0 ? YFOOT : YBASE)) continue;
          if(w == 1 && uWaterOn > 0.5 && p.y < waterH(p.xz)) continue;
          vec3 n = normalize(vec3(p.x, 0.0, p.z));
          float cosi = abs(dot(rd, n));
          float F = fres(cosi, 1.0, 1.5);
          vec3 nf = dot(rd, n) > 0.0 ? -n : n;
          col += thr * F * env(reflect(rd, nf)) * 0.6;
          float cg = sqrt(1.0 - (1.0 - cosi*cosi)/2.25);
          thr *= (1.0 - F) * exp(-vec3(0.5, 0.36, 0.42) * 0.13 / max(cg, 0.05));
          if(depthT < 0.0 && F > 0.25){ depthT = t; depthP = p; }
        }
      }
    }
#endif
    if(kind == 0){
      gDirect = bounce == 0;
      col += thr * envDisp(rd, disp);
      gDirect = false;
      break;
    }
    vec3 p = ro + rd*tHit;
    if(depthT < 0.0 && kind != 6){ depthT = tHit; depthP = p; }
    if(kind == 7){ gStrip = true; col += thr * shadeDrop(p, rd, S); gStrip = false; break; }
    if(kind == 1){
      // enter the ice
      vec3 n = iceNormal(p);
      // frost: roughened, milky edges; micro-roughness everywhere
      vec3 pl = qinv(uIceQ, p - uIcePos) / uIceSize;
      // frost: flat hexagonal-ish crystal plates (voronoi cells), each tilted its own way
      vec3 cellId; float cellEdge;
#ifdef CITY
      // the big block: finer plates, only along the edges and corners
      voro(pl*95.0, cellId, cellEdge);
      float cov = uFrost * 1.3 * edginess(p) * (0.4 + 1.1*vnoise(pl*4.0));
#else
      voro(pl*44.0, cellId, cellEdge);
      float cov = uFrost * (0.035 + 1.15*edginess(p)) * (0.4 + 1.1*vnoise(pl*4.0));
#endif
      float plate = step(1.0 - clamp(cov, 0.0, 1.0), hash13(cellId));
      float fr = clamp(plate * (0.55 + 0.45*smoothstep(0.0, 0.15, cellEdge)) + cov*0.15, 0.0, 1.0);
      vec3 tilt = vec3(hash13(cellId + 1.3), hash13(cellId + 2.9), hash13(cellId + 5.1)) - 0.5;
      vec3 bump = vec3(vnoise(pl*60.0), vnoise(pl*60.0 + 7.1), vnoise(pl*60.0 + 3.7)) - 0.5;
      n = normalize(n + bump*0.03 + qrot(uIceQ, tilt) * 0.9 * plate);
      float nIn = med == 1 ? 1.12 : 1.0;
      float cosi = clamp(dot(-rd, n), 0.0, 1.0);
      float F = fres(cosi, nIn, N_ICE);
      col += thr * F * env(reflect(rd, n)) * (1.0 - 0.6*fr);
      // frost scatters the key light like snow
      float dif = clamp(dot(n, uKeyDir)*0.6 + 0.4, 0.0, 1.0);
      col += thr * fr * (BONE * (0.015 + dif*dif*0.1) * uKeyCol.r * 0.5 + uRimCol*0.05*pow(1.0 - cosi, 2.0));
      // each plate is a little mirror: some catch the key and sparkle
      col += thr * plate * uKeyCol * 0.22 * pow(clamp(dot(reflect(rd, n), uKeyDir), 0.0, 1.0), 10.0);
      thr *= (1.0 - F) * (1.0 - 0.8*fr);
      vec3 rr = refract(rd, n, nIn / N_ICE);
      disp += (refract(rd, n, nIn / (N_ICE*1.018)) - rr) * 0.8;
      rd = rr; ro = p - n*0.004*uIceSize; med = 2;
      continue;
    }
#ifdef CITY
    if(kind == 8){
      vec3 pu = qinv(uIceQ, p - uIcePos) / uIceSize;
      cityMap(pu);
      col += thr * shadeCity(pu, rd, gCityMat);
      break;
    }
    if(kind == 9){
      // black mirror floor; the puddle is a sharper mirror with ripples
      vec2 d = p.xz - uIcePos.xz;
      float pr = length(d / vec2(1.0, 0.85));
      float puddle = smoothstep(uPuddleR, uPuddleR - 0.25*uIceSize, pr + (vnoise(vec3(p.xz*1.3, 0.0)) - 0.5)*0.6*uIceSize);
      vec3 n = vec3(0.0, 1.0, 0.0);
      vec2 rip = vec2(vnoise(vec3(p.xz*5.0, uTime*0.8)), vnoise(vec3(p.xz*5.0 + 9.0, uTime*0.8))) - 0.5;
      float rough = mix(0.06, 0.006, puddle);
      n = normalize(n + vec3(rip.x, 0.0, rip.y)*0.03*puddle + rough*vec3(jitter(4.0) - 0.5, 0.0, jitter(5.0) - 0.5));
      float F = mix(0.02, 0.08, puddle) + (1.0 - mix(0.02, 0.08, puddle)) * pow(1.0 - clamp(-rd.y, 0.0, 1.0), 5.0) * mix(0.25, 1.0, puddle);
      F *= exp(-length(d) / (uIceSize * 9.0));
      // the city's glow pools on the floor
      float gl = exp(-dot(d, d)/(uIceSize*uIceSize*1.6));
      col += thr * WARM * gl * 0.02 * uCityGlow * (1.0 - puddle*0.5);
      col += thr * uRimCol * 0.004 * puddle;
      thr *= F * mix(0.55, 1.0, puddle);
      gFloor = true;
      rd = reflect(rd, n); ro = p + n*0.002;
      continue;
    }
#else
    if(kind == 2){
      vec3 n = waterNormal(p.xz);
      if(med == 0){
        float cosi = clamp(dot(-rd, n), 0.0, 1.0);
        float F = fres(cosi, 1.0, N_WATER);
        gStrip = true;
        col += thr * F * env(reflect(rd, n));
        gStrip = false;
        // the crown is a thin sheet: it glows with the light behind it
        gCrown = 0.0; waterH(p.xz);
        float sheet = smoothstep(0.05, 0.5, gCrown);
        col += thr * sheet * (uBackCol*0.07 + uRimCol*0.05 + uKeyCol*0.006) * (0.3 + 0.7*pow(1.0 - cosi, 3.0));
        thr *= 1.0 - F;
        vec3 rr = refract(rd, n, 1.0/N_WATER);
        disp += (refract(rd, n, 1.0/(N_WATER*1.012)) - rr);
        rd = rr; ro = p - n*0.003; med = 1;
      } else {
        vec3 rr = refract(rd, -n, N_WATER);
        if(dot(rr, rr) < 1e-5){
          // the silver ceiling: total internal reflection seen from under water
          rd = reflect(rd, -n); ro = p - n*0.003;
          thr *= vec3(0.92, 0.95, 0.98);
          continue;
        }
        float F = fres(dot(rd, n), N_WATER, 1.0);
        col += thr * F * env(reflect(rd, -n)) * 0.3;
        thr *= 1.0 - F;
        rd = rr; ro = p + n*0.003; med = 0;
      }
      continue;
    }
    if(kind == 3 || kind == 4){
      vec3 n = normalize(vec3(p.x, 0.0, p.z));
      if(kind == 3){
        float F = fres(abs(dot(rd, n)), 1.0, 1.5);
        col += thr * F * env(reflect(rd, n));
        thr *= 1.0 - F;
        rd = refract(rd, n, 1.0/N_WATER); ro = p - n*0.003; med = 1;
      } else {
        vec3 rr = refract(rd, -n, N_WATER);
        if(dot(rr, rr) < 1e-5){ rd = reflect(rd, -n); ro = p - n*0.003; thr *= 0.9; continue; }
        float F = fres(dot(rd, n), N_WATER, 1.0);
        thr *= 1.0 - F;
        rd = rr; ro = p + n*0.004; med = 0;
      }
      continue;
    }
    if(kind == 5){
      // looking down through the water and the thick base onto the table
      vec3 q = p + rd * ((YFOOT - YBASE)/min(rd.y, -0.2));
      col += thr * shadeTable(vec3(q.x, YFOOT, q.z), rd) * 0.8;
      col += thr * uKeyCol * (0.05 * caustic(p.xz*0.15 + 0.7, uTime*0.4) + 0.025 * caustic(p.xz*0.31 + 2.1, uTime*0.55) + 0.004) * uCaustic;
      break;
    }
    if(kind == 6){
      vec3 n = normalize(p - S.xyz);
      float cosi = clamp(dot(-rd, n), 0.0, 1.0);
      float ring = pow(1.0 - cosi, 2.0);
      col += thr * (env(reflect(rd, n)) * (0.1 + 0.9*ring) + BONE*0.01*ring);
      thr *= mix(0.25, 0.9, cosi);
      ro = p + rd*(2.0*S.w*cosi + 0.002);
      continue;
    }
    if(kind == 9){ col += thr * shadeTable(p, rd); break; }
    if(kind == 10){
      vec3 n = rimNormal(p);
      float cosi = clamp(dot(-rd, n), 0.0, 1.0);
      float F = fres(cosi, 1.0, 1.5);
      col += thr * (env(reflect(rd, n)) * (F + 0.08) + env(refract(rd, n, 0.67)) * (1.0 - F) * 0.55);
      col += thr * BONE * 0.03 * pow(1.0 - cosi, 2.0);
      break;
    }
    if(kind == 11){
      vec3 n = normalize(vec3(p.x, 0.0, p.z));
      float cosi = abs(dot(rd, n));
      float F = fres(cosi, 1.0, 1.5);
      col += thr * env(reflect(rd, n)) * F;
      // thick glass: the studio smeared through it, bright internal edges
      vec3 r1 = refract(rd, n, 0.667);
      col += thr * (1.0 - F) * env(normalize(r1 + vec3(0.0, -0.4, 0.0))) * 0.6;
      col += thr * uKeyCol * 0.01 * smoothstep(0.08, 0.0, abs(p.y - YBASE)) * uCaustic;
      break;
    }
#endif
  }
#ifndef CITY
  // the THERMAL VIEW: a camera overlay inside its frame, left of the scan bar
  if(uThermCam > 0.001){
    vec4 R = uThermRect;
    float px = fwidth(vUv.x) * 1.5;
    float inside = smoothstep(R.x - px, R.x + px, vUv.x) * smoothstep(R.z + px, R.z - px, vUv.x)
                 * smoothstep(R.y - px, R.y + px, vUv.y) * smoothstep(R.w + px, R.w - px, vUv.y)
                 * smoothstep(uThermSplit + px, uThermSplit - px, vUv.x);
    if(inside > 0.0) col = mix(col, thermalCam(ro0, rd0), inside * uThermCam);
  }
#endif
  if(depthT < 0.0){
    gl_FragDepth = 0.99999;
  } else {
    vec4 clip = uPV * vec4(depthP, 1.0);
    gl_FragDepth = clamp((clip.z / clip.w) * 0.5 + 0.5, 0.0, 0.99999);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class IceScene {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  P: IceParams = defaultIce();
  readonly city: boolean;

  constructor(o: { city?: boolean } = {}) {
    this.city = !!o.city;
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    const cr = cracks();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      defines: this.city ? { CITY: 1 } : {},
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uIcePos: { value: new THREE.Vector3() },
        uIceQ: { value: new THREE.Vector4(0, 0, 0, 1) },
        uIceSize: { value: 1.3 },
        uMelt: { value: 0 },
        uIceOn: { value: 1 },
        uFrost: { value: 0.3 },
        uCore: { value: 1 },
        uInnerGlow: { value: 0 },
        uCrackN: { value: cr.N },
        uCrackC: { value: cr.C },
        uIBub: { value: innerBubbles() },
        uKeyDir: { value: new THREE.Vector3() },
        uKeyCol: { value: new THREE.Vector3() },
        uRimDir: { value: new THREE.Vector3() },
        uRimCol: { value: new THREE.Vector3() },
        uFillCol: { value: new THREE.Vector3() },
        uBackCol: { value: new THREE.Vector3() },
        uBackY: { value: 0.1 },
        uCardDir: { value: new THREE.Vector3(0, 0, -1) },
        uCardCol: { value: new THREE.Vector3(0, 0, 0) },
        uDirect: { value: 0.15 },
        uEnvGain: { value: 1 },
        uGlassOn: { value: 1 },
        uWaterOn: { value: 1 },
        uTableOn: { value: 1 },
        uImpT: { value: 1e9 },
        uImpAmp: { value: 1 },
        uImpXZ: { value: new THREE.Vector2() },
        uSteam: { value: 1 },
        uThermal: { value: 0 },
        uThermalMix: { value: 0 },
        uThermCam: { value: 0 },
        uThermSplit: { value: 0 },
        uThermRect: { value: new THREE.Vector4(0, 0, 0, 0) },
        uCaustic: { value: 1 },
        uDrop: { value: v4(NDROP) },
        uBub: { value: v4(NBUB) },
        uCityGlow: { value: 1 },
        uFlicker: { value: 0 },
        uWheel: { value: 0 },
        uPuddleR: { value: 0 },
        uFloorY: { value: -2 },
        uCityIce: { value: new THREE.Vector4(1, 1, 0.035, 0) },
      },
      depthTest: true,
      depthWrite: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    const pv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
    };
  }

  update(P: Partial<IceParams>) {
    Object.assign(this.P, P);
    const p = this.P;
    const u = this.mat.uniforms;
    u.uTime.value = p.t;
    u.uIcePos.value.copy(p.pos);
    u.uIceQ.value.set(p.quat.x, p.quat.y, p.quat.z, p.quat.w);
    u.uIceSize.value = p.size;
    u.uMelt.value = p.melt;
    u.uIceOn.value = p.ice ? 1 : 0;
    u.uFrost.value = p.frost;
    u.uCore.value = p.core;
    u.uInnerGlow.value = p.innerGlow;
    u.uKeyDir.value.copy(p.keyDir).normalize();
    u.uKeyCol.value.set(p.keyCol.r, p.keyCol.g, p.keyCol.b);
    u.uRimDir.value.copy(p.rimDir).normalize();
    u.uRimCol.value.set(p.rimCol.r, p.rimCol.g, p.rimCol.b);
    u.uFillCol.value.set(p.fillCol.r, p.fillCol.g, p.fillCol.b);
    u.uBackCol.value.set(p.backCol.r, p.backCol.g, p.backCol.b);
    u.uBackY.value = p.backY;
    u.uCardDir.value.copy(p.cardDir).normalize();
    u.uCardCol.value.set(p.cardCol.r, p.cardCol.g, p.cardCol.b);
    u.uDirect.value = p.direct;
    u.uEnvGain.value = p.env;
    u.uGlassOn.value = p.glass ? 1 : 0;
    u.uWaterOn.value = p.water ? 1 : 0;
    u.uTableOn.value = p.table ? 1 : 0;
    u.uImpT.value = p.impT;
    u.uImpAmp.value = p.impAmp;
    u.uImpXZ.value.copy(p.impXZ);
    u.uSteam.value = p.steam;
    u.uThermal.value = p.thermal;
    u.uThermalMix.value = p.thermalMix;
    u.uThermCam.value = p.thermCam;
    u.uThermSplit.value = p.thermSplit;
    u.uThermRect.value.copy(p.thermRect);
    u.uCaustic.value = p.caustic;
    for (let i = 0; i < NDROP; i++) {
      const d = p.drops[i];
      if (d) u.uDrop.value[i].copy(d);
      else u.uDrop.value[i].set(0, 0, 0, 0);
    }
    for (let i = 0; i < NBUB; i++) {
      const d = p.bubbles[i];
      if (d) u.uBub.value[i].copy(d);
      else u.uBub.value[i].set(0, 0, 0, 0);
    }
    u.uCityGlow.value = p.cityGlow;
    u.uFlicker.value = p.flicker;
    u.uWheel.value = p.wheel;
    u.uPuddleR.value = p.puddleR;
    u.uFloorY.value = p.floorY;
    u.uCityIce.value.copy(p.cityIce);
  }
}

/* ------------------------------------------------------------ pure-function physics helpers */

/** lowest point (world y offset below the centre) of a cube of half-size s with orientation q */
export function cubeDepthBelow(q: THREE.Quaternion, s: number) {
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
  // world y of local axes: row 1 of the rotation
  return s * (Math.abs(m[1]) + Math.abs(m[5]) * 0.93 + Math.abs(m[9]) * 0.97);
}

/** splash droplets thrown off the crown (slow motion), world spheres (xyz, r) */
export function splashDrops(t: number, impT: number, imp: THREE.Vector3, n = NDROP): THREE.Vector4[] {
  const out: THREE.Vector4[] = [];
  const dt = t - impT;
  if (dt <= 0) return out;
  const g = 11;
  for (let i = 0; i < n; i++) {
    const a = h1(i + 3.1) * Math.PI * 2;
    const delay = 0.04 + 0.22 * h1(i + 5.7);
    const tt = dt - delay;
    if (tt <= 0) continue;
    const R0 = 1.5 + 0.5 * h1(i + 8.2);
    const vUp = 3.5 + 5.5 * h1(i + 2.3);
    const vOut = 0.8 + 2.4 * h1(i + 4.4);
    const y = 0.9 * h1(i + 9.9) + vUp * tt - 0.5 * g * tt * tt;
    if (y < -0.1 && tt > 0.2) continue;
    const r = R0 + vOut * tt;
    const rad = 0.045 + 0.1 * Math.pow(h1(i + 6.6), 2) * (1 - 0.3 * Math.min(1, tt));
    out.push(new THREE.Vector4(imp.x + Math.cos(a) * r, Math.max(y, -0.2), imp.z + Math.sin(a) * r, rad));
  }
  return out;
}

/** air bubbles released by the plunge and by melting, rising and wobbling (world spheres) */
export function riseBubbles(t: number, impT: number, cube: THREE.Vector3, size: number, n = NBUB, surfaceY = 0): THREE.Vector4[] {
  const out: THREE.Vector4[] = [];
  const dt = t - impT;
  if (dt <= 0) return out;
  for (let i = 0; i < n; i++) {
    const rel = 0.02 * i + 0.05 * h1(i + 1.9);
    const tt = dt - rel;
    if (tt <= 0) continue;
    const r = 0.035 + 0.1 * Math.pow(h1(i + 3.3), 2.5);
    const v = 1.6 + 5 * r * 10 * 0.3 + 1.2 * h1(i + 7.1);
    const a = h1(i + 2.2) * Math.PI * 2;
    const rr = size * (0.6 + 0.9 * h1(i + 4.8));
    const y0 = -size * (0.4 + 1.2 * h1(i + 5.5));
    const y = cube.y + y0 + v * tt - Math.max(0, 1.4 - tt * 3) * 0.6 * (1 - Math.min(1, tt * 3));
    if (y > surfaceY - r * 0.5) continue;
    const wob = 0.12 * Math.sin(tt * 9 + i) * Math.min(1, tt * 2);
    out.push(new THREE.Vector4(cube.x + Math.cos(a) * rr + wob, y, cube.z + Math.sin(a) * rr + wob * 0.6, r));
  }
  return out;
}
