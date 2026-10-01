import * as THREE from 'three';
import { NOISE, SDF } from '../../../glsl/common.glsl.ts';

/**
 * THE FALLING GLASS (chorus sub-shot "Don't have to see it coming to see the
 * fall"). One raymarched scene on a full-screen quad, so refraction sees the
 * whole room:
 *
 *  - a cut-crystal tumbler (tapered, thick base, fluted lower half) with water;
 *  - the spill: a tongue of water curling out of the lip, droplets breaking off;
 *  - light paths through air / glass / water with Snell refraction, Fresnel
 *    reflection, total internal reflection and Beer absorption (7 interfaces);
 *  - an analytic room: a dark engraved-lacquer table whose edge the glass sits
 *    on, a polished plank floor that mirrors the glass as it comes down, one
 *    warm lamp (a spot) with a volumetric beam, the glass's soft shadow and a
 *    caustic focused through the water.
 *
 * Units: 1 = 10 cm. The table top is at y = 7.5 (75 cm), its edge at x = 0
 * (table toward -x). Writes gl_FragDepth, so the lens, motion blur and
 * meshes (dust) compose with it.
 */

export const TABLE_Y = 7.5;
export const GLASS = { rb: 0.385, rt: 0.43, h: 0.95, wall: 0.034, base: 0.14 };
export const ND = 30;
export const NT = 14;
/** tongue points that form the sheet/ribbon; the rest are beads */
export const NSHEET = 10;

export interface GlassState {
  /** local -> world */
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  /** water plane in local space: n . p < d */
  wn: THREE.Vector3;
  wd: number;
  /** tongue blobs (local xyz, radius) */
  tongue: THREE.Vector4[];
  /** the sheet's thickness axis (local) */
  tongueN: THREE.Vector3;
  /** droplets (world xyz, radius) */
  drops: THREE.Vector4[];
  /** world point of the glass's lowest point and its height */
  low: THREE.Vector3;
  /** world centre of the glass (for cameras and the HUD) */
  centre: THREE.Vector3;
  /** 0..1 fall progress */
  s: number;
}

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** lowest world-y offset of the glass's rims under rotation q (from the base centre) */
function lowestOffset(q: THREE.Quaternion) {
  let mn = 1e9;
  const v = new THREE.Vector3();
  let at = new THREE.Vector3();
  for (const [r, y] of [
    [GLASS.rb, 0],
    [GLASS.rt, GLASS.h],
  ]) {
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      v.set(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(q);
      if (v.y < mn) {
        mn = v.y;
        at = v.clone();
      }
    }
  }
  return { y: mn, at };
}

/**
 * Pose of the glass, its water, the spill and the droplets at time t.
 * u = 0 at the tip ("Don't"), 1 an inch above the floor ("fall"). The clock is
 * speed-ramped: it tips almost at normal speed, then ramps into extreme slow
 * motion as it nears the floor (the classic ramp).
 */
export function glassState(t: number, tTip: number, tFall: number, variant = 0): GlassState {
  const u = clamp01((t - tTip) / (tFall - tTip));
  const pre = Math.min(0, t - tTip);
  const post = t > tFall ? 1 - Math.exp(-(t - tFall) / 0.55) : 0;
  // progress used by the water and the spill
  const s = clamp01((t - tTip) / (tFall - tTip));
  // the tip: it rolls over the edge in the first second, then tumbles slowly in the air
  const tipU = clamp01((t - tTip) / 1.1);
  const tilt = 0.03 * Math.max(0, 1 + pre / 0.6) + 1.15 * tipU * tipU * (3 - 2 * tipU) + (variant === 2 ? 0.95 : 0.75) * Math.pow(u, 1.2) + 0.06 * post;
  const twist = (variant === 1 ? -0.5 : 0.35) * u;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -tilt);
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist));
  const lo = lowestOffset(q);
  // the drop: gravity (accelerating), then a speed ramp into bullet time; after "fall" it creeps, never touching
  const dropU = clamp01((t - tTip - 0.35) / (tFall - tTip - 0.35));
  const sm = dropU * dropU * (3 - 2 * dropU);
  const L = TABLE_Y - (TABLE_Y - 0.254) * sm - 0.15 * post;
  const xU = clamp01((t - tTip) / (tFall - tTip));
  const x = -0.2 + 0.03 * Math.max(0, 1 + pre / 0.6) + 1.3 * (1 - Math.pow(1 - xU, 2.2));
  const z = (variant === 1 ? -0.25 : 0.18) * xU;
  const pos = new THREE.Vector3(x, L - lo.y, z);
  if (u <= 0) pos.y = TABLE_Y - Math.min(0, lo.y);
  const qi = q.clone().invert();
  // ---- water: level plane, kept level by gravity while the table supports the glass,
  // then (in free fall) drifting with the glass; it spills over the lowest lip
  const up = new THREE.Vector3(0, 1, 0);
  const gravN = up.clone().applyQuaternion(qi);
  const freeN = new THREE.Vector3(0.35, 1, 0.1).normalize();
  const free = clamp01((s - 0.12) / 0.5);
  const wn = gravN.clone().lerp(freeN, free * 0.55).normalize();
  // wobble
  wn.x += 0.05 * Math.sin(t * 7.0 + 1.3) * free;
  wn.z += 0.05 * Math.sin(t * 5.3) * free;
  wn.normalize();
  const fillC = new THREE.Vector3(0, 0.38, 0);
  const d0 = wn.dot(fillC) + 0.24;
  // the lip: the rim point lowest along the water normal
  let lip = new THREE.Vector3();
  let dl = 1e9;
  const rIn = GLASS.rt - GLASS.wall;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const p = new THREE.Vector3(Math.cos(a) * rIn, GLASS.h, Math.sin(a) * rIn);
    const dd = wn.dot(p);
    if (dd < dl) {
      dl = dd;
      lip = p;
    }
  }
  // spilled fraction drains the level a little more over time
  const spill = clamp01((d0 - dl) / 0.35);
  const wd = Math.min(d0, dl + 0.02) - 0.18 * clamp01((s - 0.35) / 0.65);
  // ---- the spill: a clear sheet rolling over the lip, thinning into a ribbon that curls back
  // (the water lags the falling glass), then breaking into round beads
  const tongue: THREE.Vector4[] = [];
  const spillT = clamp01((s - 0.05) / 0.55);
  const lipOut = new THREE.Vector3(lip.x, 0, lip.z).normalize();
  const worldUpL = up.clone().applyQuaternion(qi);
  const side = new THREE.Vector3().crossVectors(lipOut, worldUpL).normalize();
  let p = lip.clone().addScaledVector(lipOut, 0.01);
  let dir = lipOut.clone().multiplyScalar(0.6).addScaledVector(new THREE.Vector3(0, 1, 0), 0.4).normalize();
  // the sheet's thickness axis (it spreads along the lip, thin across)
  const tongueN = new THREE.Vector3().crossVectors(side, dir).normalize();
  const segL = (1.25 * spillT) / (NT - 1);
  const grow = Math.min(1, spillT * 4);
  for (let k = 0; k < NT; k++) {
    const f = k / (NT - 1);
    let r: number;
    if (k < NSHEET) {
      const g = k / (NSHEET - 1);
      r = (0.105 * Math.pow(1 - g, 1.15) + 0.02) * grow;
    } else {
      // beads, each a little smaller, with gaps between them
      const j = k - NSHEET;
      r = (0.026 - 0.004 * j) * grow;
    }
    tongue.push(new THREE.Vector4(p.x, p.y, p.z, spillT > 0.001 ? r : 0));
    // one smooth curl back toward world up; no twist
    dir = dir.addScaledVector(worldUpL, 0.2 * (1 - 0.4 * f)).normalize();
    p = p.clone().addScaledVector(dir, segL * (k >= NSHEET - 1 ? 1.45 : 1));
  }
  // ---- droplets: born at the tongue tip over the spill, drifting in the free-fall frame
  const drops: THREE.Vector4[] = [];
  const tipL = new THREE.Vector3(tongue[NT - 1].x, tongue[NT - 1].y, tongue[NT - 1].z);
  const centreL = new THREE.Vector3(0, GLASS.h * 0.5, 0);
  for (let i = 0; i < ND; i++) {
    const born = 0.12 + 0.75 * h1(i * 3.1 + variant);
    const age = s - born;
    const r = (0.012 + 0.035 * Math.pow(h1(i * 5.7), 2)) * (age > 0 ? Math.min(1, age * 12) : 0);
    const out = tipL.clone().sub(centreL).normalize();
    const dir = new THREE.Vector3(h1(i * 1.3) - 0.5, h1(i * 2.1) - 0.5, h1(i * 4.9) - 0.5).normalize().addScaledVector(out, 1.3).normalize();
    const rel = tipL
      .clone()
      .sub(centreL)
      .multiplyScalar(1.05 + 0.35 * h1(i * 9.1))
      .add(centreL)
      .addScaledVector(dir, Math.max(0, age) * (0.5 + 1.4 * h1(i * 7.3)));
    // never inside the glass
    const fromC = rel.clone().sub(centreL);
    if (fromC.length() < 0.75) rel.copy(centreL).addScaledVector(fromC.normalize(), 0.75);
    const w = rel.applyQuaternion(q).add(pos);
    drops.push(new THREE.Vector4(w.x, w.y, w.z, age > 0 ? r : 0));
  }
  const low = lo.at.clone().add(pos);
  const centre = centreL.clone().applyQuaternion(q).add(pos);
  void spill;
  return { pos, q, wn, wd, tongue, tongueN, drops, low, centre, s };
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform mat4 uW2L; uniform mat3 uL2Wn;
uniform vec4 uWater;
uniform vec4 uTongue[${NT}];
uniform vec4 uDrop[${ND}];
uniform vec4 uBound;
uniform vec3 uLamp; uniform vec3 uLampDir; uniform vec2 uCone; uniform vec3 uLampCol;
uniform float uTime, uSeed, uBeam, uFloorRefl, uExpo;
uniform vec2 uStrips; // azimuths (radians) of the two hidden strip lights behind the glass
uniform vec3 uTongueN;
uniform vec4 uBack;   // backdrop pool on the far wall: centre x, centre y, half-width, intensity
uniform float uEdge;  // glow of light trapped in the thick glass edges
varying vec2 vUv;
${NOISE}
${SDF}

const float RB = ${GLASS.rb.toFixed(4)};
const float RT = ${GLASS.rt.toFixed(4)};
const float HG = ${GLASS.h.toFixed(4)};
const float WALL = ${GLASS.wall.toFixed(4)};
const float BASE = ${GLASS.base.toFixed(4)};
const float TY = ${TABLE_Y.toFixed(3)};
const float BZ = -9.0;
const vec3 BONE = vec3(0.93, 0.89, 0.82);
// the Cherenkov rim: a cool soft source behind and to the right
const vec3 RIMD = normalize(vec3(0.75, 0.32, -1.0));
const vec3 RIMC = vec3(0.32, 0.55, 1.0);

float gSec = 0.0; // 1 once a ray has been bent or bounced: only those see the hidden strips

// dark-field lighting: two tall soft strips behind the subject, hidden from the camera
vec3 strips(vec3 rd){
  float az = atan(rd.x, rd.z);
  float el = rd.y;
  vec3 c = vec3(0.0);
  for(int i=0;i<2;i++){
    float a0 = i == 0 ? uStrips.x : uStrips.y;
    float da = abs(mod(az - a0 + 3.14159, 6.28318) - 3.14159);
    float core = exp(-pow(da/0.05, 2.0)) * 2.2 + exp(-da/0.22) * 0.12;
    float v = smoothstep(-0.55, -0.1, el) * (1.0 - smoothstep(0.55, 0.9, el));
    c += (i == 0 ? vec3(1.0, 0.9, 0.78) : vec3(0.55, 0.72, 1.0)) * core * v;
  }
  return c;
}

vec3 toL(vec3 p){ return (uW2L * vec4(p, 1.0)).xyz; }
vec3 dirL(vec3 d){ return mat3(uW2L) * d; }


// ---- the tumbler (local space: base centre at the origin, y up)
float glassOuterR(vec3 p){
  float y = clamp(p.y / HG, 0.0, 1.0);
  float R = mix(RB, RT, y);
  // cut lower half: 12 flat facets (each catches the light at its own angle), round above
  float a = atan(p.z, p.x);
  const float N = 12.0;
  float seg = 6.28318 / N;
  float am = mod(a + seg*0.5, seg) - seg*0.5;
  float Rf = R * cos(seg*0.5) / cos(am);
  float cut = 1.0 - smoothstep(0.44, 0.5, y);
  return mix(R, min(R, Rf + 0.003), cut);
}
float sdGlass(vec3 p){
  float r = length(p.xz);
  float side = r - glassOuterR(p);
  float cap = max(-p.y, p.y - HG);
  vec2 q = vec2(side, cap);
  float outer = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.004;
  float yy = clamp(p.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL;
  vec2 qi = vec2(r - Rin + 0.03, BASE + 0.03 - p.y);
  float inner = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - 0.03;
  return max(outer, -inner);
}
vec3 sheetSq(vec3 v, float k){ return v + uTongueN * dot(v, uTongueN) * (k - 1.0); }
float sdTongue(vec3 p){
  float d = 1e9;
  // the sheet thinning into a ribbon: round cones, squashed across the sheet near the lip
  for(int i=0;i<${NSHEET - 1};i++){
    vec4 a = uTongue[i]; vec4 b = uTongue[i+1];
    if(b.w <= 0.0) continue;
    float f = float(i) / ${(NSHEET - 1).toFixed(1)};
    float k = mix(2.8, 1.15, smoothstep(0.0, 1.0, f));
    float hh;
    float dc = sdRoundCone(sheetSq(p - a.xyz, k), vec3(0.0), sheetSq(b.xyz - a.xyz, k), a.w, b.w, hh) / k;
    d = smin(d, dc, 0.025);
  }
  // the beads it breaks into
  for(int i=${NSHEET};i<${NT};i++){
    vec4 b = uTongue[i];
    if(b.w <= 0.0) continue;
    d = min(d, length(p - b.xyz) - b.w);
  }
  return d;
}
/** the bright line where the water meets the inner wall */
float meniscus(vec3 pL){
  float r = length(pL.xz);
  float yy = clamp(pL.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL;
  float pl = dot(pL, uWater.xyz) - uWater.w;
  return exp(-max(0.0, Rin - r) / 0.01) * exp(-abs(pl) / 0.007) * step(pL.y, HG);
}
float sdWaterIn(vec3 p){
  float r = length(p.xz);
  float yy = clamp(p.y / HG, 0.0, 1.0);
  float Rin = mix(RB, RT, yy) - WALL - 0.003;
  vec2 qi = vec2(r - Rin + 0.03, BASE + 0.033 - p.y);
  float cav = length(max(qi, 0.0)) + min(max(qi.x, qi.y), 0.0) - 0.03;
  float pl = dot(p, uWater.xyz) - uWater.w;
  // a meniscus-soft surface with slow ripples
  pl += 0.006 * (vnoise(p*9.0 + vec3(0.0, uTime*0.6, 0.0)) - 0.5);
  return max(cav, pl);
}
float sdWater(vec3 p){ return smin(sdWaterIn(p), sdTongue(p), 0.06); }

float mapL(vec3 p){ return min(sdGlass(p), sdWater(p)); }

vec3 nrmGlass(vec3 p){ vec2 e = vec2(0.0012, 0.0); return normalize(vec3(sdGlass(p+e.xyy)-sdGlass(p-e.xyy), sdGlass(p+e.yxy)-sdGlass(p-e.yxy), sdGlass(p+e.yyx)-sdGlass(p-e.yyx))); }
vec3 nrmWater(vec3 p){ vec2 e = vec2(0.0015, 0.0); return normalize(vec3(sdWater(p+e.xyy)-sdWater(p-e.xyy), sdWater(p+e.yxy)-sdWater(p-e.yxy), sdWater(p+e.yyx)-sdWater(p-e.yyx))); }

bool boundHit(vec3 ro, vec3 rd, out float t0, out float t1){
  vec3 oc = ro - uBound.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - uBound.w*uBound.w;
  float h = b*b - c; if(h < 0.0) return false;
  h = sqrt(h); t0 = max(0.0, -b - h); t1 = -b + h; return t1 > 0.0;
}

// ---- the room ------------------------------------------------------------
float lampCone(vec3 p){ vec3 l = normalize(p - uLamp); return smoothstep(uCone.y, uCone.x, dot(l, uLampDir)); }

/** glass shadow toward the lamp: transmittance and a focused caustic */
vec2 glassShadow(vec3 p){
  vec3 rd = normalize(uLamp - p);
  float t0, t1;
  if(!boundHit(p, rd, t0, t1)) return vec2(1.0, 0.0);
  vec3 ro = toL(p); vec3 dl = dirL(rd);
  float t = t0; float hit = 0.0; float minD = 1e9;
  for(int i=0;i<28;i++){
    float d = mapL(ro + dl*t);
    minD = min(minD, d);
    if(d < 0.002){ hit = 1.0; break; }
    t += max(d, 0.01);
    if(t > t1) break;
  }
  if(hit < 0.5) return vec2(1.0 - 0.0*smoothstep(0.05, 0.0, minD), 0.0);
  // caustic: where the shadow ray crosses the water column near the glass axis, light is focused
  vec3 ph = ro + dl*t;
  vec3 ax = vec3(0.0, 1.0, 0.0);
  vec3 w = ro - ax*dot(ro, ax);
  vec3 dd = dl - ax*dot(dl, ax);
  float tc = -dot(w, dd) / max(1e-5, dot(dd, dd));
  vec3 cp = ro + dl*tc;
  float q = length(cp.xz) / RT;
  float inWater = step(sdWaterIn(cp), 0.02);
  float rip = 0.5 + 0.9*fbm3(vec3(cp.xz*18.0, uTime*1.2 + cp.y*6.0));
  float hy = (cp.y - (BASE + 0.25)) / 0.18;
  float caus = (exp(-pow(q/0.2, 2.0) - hy*hy) * 4.0 * inWater + exp(-pow((q - 0.9)/0.07, 2.0)) * 0.8) * rip;
  return vec2(0.5, caus);
}

vec3 lampLight(vec3 p, vec3 n, bool shadow){
  vec3 lv = uLamp - p; float d2 = dot(lv, lv); vec3 l = lv / sqrt(d2);
  float cone = lampCone(p);
  float dif = max(dot(n, l), 0.0);
  vec2 sh = shadow ? glassShadow(p) : vec2(1.0, 0.0);
  return uLampCol * cone * (dif * sh.x + sh.y * dif) / d2 * 240.0 + RIMC * max(dot(n, RIMD), 0.0) * 0.06;
}

/** the room seen along a ray (no glass): returns colour, writes the hit distance */
vec3 room(vec3 ro, vec3 rd, out float tHit, bool shadows, out vec3 hitP, out int hitK){
  tHit = 1e9; hitK = 0; hitP = ro + rd*200.0;
  vec3 col = vec3(0.0015, 0.0016, 0.002);
  // table top (y = TY, x < 0) and its edge face (x = 0, TY-0.4 < y < TY)
  float tt = (TY - ro.y) / rd.y;
  if(tt > 0.0){ vec3 p = ro + rd*tt; if(p.x < 0.0 && abs(p.z) < 9.0 && p.x > -14.0 && tt < tHit){ tHit = tt; hitK = 1; } }
  float te = (0.0 - ro.x) / rd.x;
  if(te > 0.0){ vec3 p = ro + rd*te; if(p.y < TY && p.y > TY - 0.42 && abs(p.z) < 9.0 && te < tHit){ tHit = te; hitK = 2; } }
  float tb = (TY - 0.42 - ro.y) / rd.y;
  if(tb > 0.0){ vec3 p = ro + rd*tb; if(p.x < 0.0 && abs(p.z) < 9.0 && p.x > -14.0 && tb < tHit){ tHit = tb; hitK = 4; } }
  float tf = -ro.y / rd.y;
  if(tf > 0.0 && tf < tHit){ tHit = tf; hitK = 3; }
  // the far wall: a soft pool of light behind the subject (something for the glass to refract)
  float tw = (BZ - ro.z) / rd.z;
  if(hitK == 0 && tw > 0.0){
    vec3 p = ro + rd*tw;
    vec2 q = (p.xy - uBack.xy) / vec2(uBack.z, uBack.z*1.5);
    float pool = exp(-dot(q, q));
    vec3 tint = mix(vec3(0.42, 0.58, 1.0), vec3(1.0, 0.95, 0.88), smoothstep(0.15, 0.85, pool));
    col += tint * (pool * uBack.w + 0.004);
    // a faint vertical weave in the backdrop cloth
    col *= 0.94 + 0.06*vnoise(vec3(p.x*6.0, p.y*0.4, 0.0));
    if(gSec > 0.5) col += strips(rd);
    tHit = tw; hitP = p; hitK = 5;
    return col;
  }
  if(hitK == 0){
    if(gSec > 0.5) col += strips(rd);
    return col;
  }
  vec3 p = ro + rd*tHit; hitP = p;
  vec3 V = -rd;
  if(hitK == 1){
    // dark lacquered top, fine engraved grain catching the lamp
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 L = lampLight(p, n, shadows);
    float lit = clamp(length(L) * 0.6, 0.0, 1.0);
    float g = p.z*22.0 + 3.0*fbm3(vec3(p.x*0.25, 0.0, p.z*1.2)) + 0.5*vnoise(vec3(p.x*2.0, 0.0, p.z*14.0));
    float w = mix(0.03, 0.22, lit);
    float aa = fwidth(g);
    float ln = (1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, abs(fract(g) - 0.5))) * mix(1.0, 0.3, smoothstep(0.3, 0.8, aa));
    col = vec3(0.02, 0.016, 0.013) * (L*0.7 + 0.01) * (0.9 + 0.2*fbm3(vec3(p.x*0.6, 0.0, p.z*3.0))) + BONE * ln * (L * 0.009);
    // glossy: the lamp's hot spot in the lacquer
    vec3 h = normalize(normalize(uLamp - p) + V);
    col += uLampCol * pow(max(dot(n, h), 0.0), 260.0) * lampCone(p) * 2.5;
    float fr = 0.04 + 0.96*pow(1.0 - max(dot(n, V), 0.0), 5.0);
    col += vec3(0.01, 0.011, 0.014) * fr;
    // the edge: a bright bevel line
    col += BONE * exp(-pow(p.x/0.012, 2.0)) * length(L) * 0.25;
  } else if(hitK == 2 || hitK == 4){
    vec3 n = hitK == 2 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, -1.0, 0.0);
    col = vec3(0.004, 0.0035, 0.003) * (lampLight(p, n, false) * 0.4 + 0.01);
  } else {
    // polished plank floor
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 L = lampLight(p, n, shadows);
    float plank = abs(fract(p.z / 1.4 + 0.5) - 0.5);
    float seam = 1.0 - smoothstep(0.0, 0.006 + fwidth(p.z/1.4), plank);
    float g = p.z*9.0 + 1.6*fbm3(vec3(p.x*0.4, 0.0, p.z*1.5)) + floor(p.z/1.4)*3.7;
    float grain = 0.85 + 0.15*smoothstep(0.3, 0.7, abs(fract(g) - 0.5)*2.0) * (0.5 + 0.5*vnoise(vec3(p.x*0.8, 0.0, p.z*4.0)));
    vec3 alb = vec3(0.038, 0.027, 0.02) * grain * (1.0 - 0.6*seam);
    col = alb * (L + 0.004);
    float fr = 0.03 + 0.97*pow(1.0 - max(dot(n, V), 0.0), 5.0);
    vec3 h = normalize(normalize(uLamp - p) + V);
    col += uLampCol * pow(max(dot(n, h), 0.0), 90.0) * lampCone(p) * 0.4 * fr * 6.0;
    // distance falloff into the dark
    col *= exp(-max(0.0, length(p.xz) - 6.0) * 0.12);
  }
  return col;
}

/** what a reflected ray sees: the room plus the lamp's bulb */
vec3 env(vec3 ro, vec3 rd){
  float th; vec3 hp; int hk;
  vec3 c = room(ro, rd, th, false, hp, hk);
  // the lamp: a hot bulb in a shade (seen in reflections)
  vec3 lv = uLamp - ro; float tl = dot(lv, rd);
  if(tl > 0.0 && tl < th){
    float dl = length(lv - rd*tl);
    c += uLampCol * (exp(-pow(dl/0.22, 2.0)) * 40.0 + exp(-dl/0.9) * 0.6);
  }
  if(hk == 0) c += uLampCol * 0.02 * smoothstep(0.2, 0.9, rd.y);
  return c;
}

float fres(float c, float f0){ return f0 + (1.0 - f0)*pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }

// droplets: analytic spheres (world)
bool dropHit(vec3 ro, vec3 rd, out float tH, out int id){
  tH = 1e9; id = -1;
  for(int i=0;i<${ND};i++){
    vec4 s = uDrop[i];
    if(s.w <= 0.0) continue;
    vec3 oc = ro - s.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - s.w*s.w;
    float h = b*b - c; if(h < 0.0) continue;
    float t = -b - sqrt(h);
    if(t > 0.001 && t < tH){ tH = t; id = i; }
  }
  return id >= 0;
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  float firstT = -1.0;
  int med = 0; // 0 air, 1 glass, 2 water
  vec3 firstRoomP = vec3(0.0);
  for(int bnc=0; bnc<8; bnc++){
    if(med == 0){
      // nearest: glass/water (SDF), a droplet, or the room
      float tr; vec3 rp; int rk;
      vec3 rc = room(ro, rd, tr, true, rp, rk);
      float td; int di;
      bool dh = dropHit(ro, rd, td, di);
      float tg = 1e9; int kind = 0;
      float b0, b1;
      if(boundHit(ro, rd, b0, b1)){
        vec3 o = toL(ro); vec3 dl = dirL(rd);
        float t = b0 + 0.003;
        for(int i=0;i<90;i++){
          vec3 q = o + dl*t;
          float dg = sdGlass(q), dw = sdWater(q);
          float d = min(dg, dw);
          if(d < 0.0006){ tg = t; kind = dg < dw ? 1 : 2; break; }
          t += d * 0.9;
          if(t > b1) break;
        }
      }
      float tmin = min(tr, min(td, tg));
      if(firstT < 0.0) firstT = tmin < 1e8 ? tmin : -1.0;
      if(tmin == tr || tmin > 1e8){
        col += thr * rc;
        if(bnc == 0) firstRoomP = rp;
        // the lacquered top and the polished floor reflect the glass (a real mirror path)
        if((rk == 1 || rk == 3) && bnc < 5 && tmin < 1e8){
          vec3 n = vec3(0.0, 1.0, 0.0);
          float F = fres(dot(-rd, n), rk == 1 ? 0.04 : 0.035) * (rk == 1 ? 0.5 : 0.75);
          // a touch of roughness on the floor: perturb the mirror by the grain
          vec3 rr = reflect(rd, n);
          if(rk == 3) rr = normalize(rr + 0.012*vec3(vnoise(rp*9.0) - 0.5, 0.0, vnoise(rp*9.0 + 3.0) - 0.5));
          thr *= F;
          ro = rp + n*0.002; rd = rr;
          if(max(thr.r, max(thr.g, thr.b)) > 0.01) continue;
        }
        break;
      }
      if(tmin == td){
        // a droplet: reflect + refract through the sphere analytically
        vec4 s = uDrop[di];
        vec3 p = ro + rd*td; vec3 n = normalize(p - s.xyz);
        gSec = 1.0;
        float F = fres(dot(-rd, n), 0.02);
        col += thr * F * env(p, reflect(rd, n));
        vec3 r1 = refract(rd, n, 1.0/1.33);
        vec3 p2 = p + r1 * (2.0*dot(s.xyz - p, r1));
        vec3 n2 = normalize(s.xyz - p2);
        vec3 r2 = refract(r1, n2, 1.33);
        if(dot(r2, r2) < 0.5) r2 = reflect(r1, n2);
        thr *= (1.0 - F) * vec3(0.93, 0.97, 0.99);
        ro = p2 + r2*0.002; rd = r2;
        continue;
      }
      // glass or water from the air
      vec3 pL = toL(ro) + dirL(rd)*tg;
      vec3 nL = kind == 1 ? nrmGlass(pL) : nrmWater(pL);
      vec3 n = normalize(uL2Wn * nL);
      vec3 p = ro + rd*tg;
      float F = fres(dot(-rd, n), kind == 1 ? 0.045 : 0.025);
      float gs = gSec; gSec = 1.0;
      col += thr * F * env(p, reflect(rd, n));
      gSec = gs;
      if(kind == 2) col += thr * vec3(1.0, 0.97, 0.92) * meniscus(pL) * 1.0;
      vec3 rt = refract(rd, n, kind == 1 ? 1.0/1.52 : 1.0/1.333);
      thr *= (1.0 - F);
      ro = p - n*0.002; rd = rt; med = kind; gSec = 1.0;
    } else {
      // inside glass or water: march the medium's interior to its exit
      vec3 o = toL(ro); vec3 dl = dirL(rd);
      float t = 0.002; bool out_ = false;
      for(int i=0;i<64;i++){
        vec3 q = o + dl*t;
        float d = med == 1 ? -sdGlass(q) : -sdWater(q);
        if(d < 0.0006){ out_ = true; break; }
        t += max(d * 0.9, 0.0015);
        if(t > 3.0) break;
      }
      // light trapped in thick glass (edges, lip, base) glows: long paths inside the glass light up
      if(med == 1){
        float eg = smoothstep(0.11, 0.42, t);
        vec3 pm = o + dl*(t*0.5);
        float lipBase = smoothstep(HG - 0.05, HG, pm.y) + smoothstep(BASE + 0.02, 0.0, pm.y);
        col += thr * mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.9, 0.75), 0.4) * eg * uEdge * (0.55 + 0.9*lipBase);
      }
      // the spilled sheet (outside the cup) glows along its thin edges the same way
      if(med == 2){
        vec3 pm = o + dl*(t*0.5);
        float inTongue = step(0.0, sdWaterIn(pm));
        col += thr * vec3(0.92, 0.96, 1.0) * smoothstep(0.06, 0.22, t) * uEdge * 0.9 * inTongue;
      }
      // Beer: glass faint green-grey, water faint blue
      thr *= med == 1 ? exp(-vec3(0.12, 0.05, 0.08) * t) : exp(-vec3(0.07, 0.02, 0.01) * t);
      vec3 pL = o + dl*t;
      vec3 nL = med == 1 ? nrmGlass(pL) : nrmWater(pL);
      vec3 n = normalize(uL2Wn * nL);
      vec3 p = ro + rd*t;
      // what's across the boundary: water against the glass wall, glass against the water, or air
      vec3 probe = pL + nL*0.008;
      int next = 0;
      if(med == 1 && sdWater(probe) < 0.0) next = 2;
      if(med == 2 && sdGlass(probe) < 0.0) next = 1;
      if(med == 2 || next == 2) col += thr * vec3(1.0, 0.97, 0.92) * meniscus(pL) * 0.7;
      float n1 = med == 1 ? 1.52 : 1.333;
      float n2 = next == 0 ? 1.0 : next == 1 ? 1.52 : 1.333;
      vec3 rt = refract(rd, -n, n1/n2);
      if(dot(rt, rt) < 0.5){
        // total internal reflection: the sparkle of cut crystal
        rd = reflect(rd, -n); ro = p - n*0.002;
        continue;
      }
      float F = fres(dot(rd, n), 0.04);
      thr *= (1.0 - F);
      ro = p + n*(next == 0 ? 0.002 : 0.009); rd = rt; med = next;
    }
    if(bnc == 7) col += thr * env(ro, rd);
  }
  // ---- the lamp's beam in the air (camera segment to the first hit), with dust
  if(uBeam > 0.0){
    float tEnd = firstT > 0.0 ? min(firstT, 40.0) : 40.0;
    vec3 r0 = uCamPos; vec3 d0 = normalize(wp.xyz - uCamPos);
    float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uSeed*7.13) * 43758.5453);
    vec3 acc = vec3(0.0);
    const int NB = 14;
    for(int i=0;i<NB;i++){
      float tt = tEnd * (float(i) + jit) / float(NB);
      vec3 x = r0 + d0*tt;
      vec3 lv = uLamp - x; float dd = dot(lv, lv);
      float cone = lampCone(x);
      if(cone <= 0.0) continue;
      float dens = 0.6 + 0.8*fbm3(x*0.6 + vec3(0.0, uTime*0.05, 0.0));
      float mu = dot(d0, normalize(-lv));
      float ph = (1.0 - 0.36) / pow(1.0 + 0.36 - 1.2*mu, 1.5);
      acc += uLampCol * cone * dens * ph / dd;
    }
    col += acc * (tEnd / float(NB)) * 0.09 * uBeam;
  }
  // the bulb itself, if in view
  {
    vec3 d0 = normalize(wp.xyz - uCamPos);
    vec3 lv = uLamp - uCamPos; float tl = dot(lv, d0);
    if(tl > 0.0 && (firstT < 0.0 || tl < firstT)){
      float dl = length(lv - d0*tl);
      col += uLampCol * (exp(-pow(dl/0.16, 2.0)) * 30.0 + exp(-dl/0.6) * 0.25);
    }
  }
  vec3 hp = firstT > 0.0 ? uCamPos + normalize(wp.xyz - uCamPos)*firstT : uCamPos + normalize(wp.xyz - uCamPos)*300.0;
  vec4 clip = uPV * vec4(hp, 1.0);
  gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  gl_FragColor = vec4(col * uExpo, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class FallScene {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uW2L: { value: new THREE.Matrix4() },
        uL2Wn: { value: new THREE.Matrix3() },
        uWater: { value: new THREE.Vector4(0, 1, 0, 0.6) },
        uTongue: { value: v4(NT) },
        uDrop: { value: v4(ND) },
        uBound: { value: new THREE.Vector4() },
        uLamp: { value: new THREE.Vector3(-2.6, 15.5, 1.2) },
        uLampDir: { value: new THREE.Vector3(0, -1, 0) },
        uCone: { value: new THREE.Vector2(Math.cos(0.22), Math.cos(0.5)) },
        uLampCol: { value: new THREE.Vector3(1.0, 0.84, 0.64) },
        uTime: { value: 0 },
        uSeed: { value: 0 },
        uBeam: { value: 1 },
        uFloorRefl: { value: 1 },
        uExpo: { value: 1 },
        uStrips: { value: new THREE.Vector2(-2.3, -3.6) },
        uTongueN: { value: new THREE.Vector3(0, 0, 1) },
        uBack: { value: new THREE.Vector4(0, 5, 3.4, 0.2) },
        uEdge: { value: 0.35 },
      },
      depthTest: true,
      depthWrite: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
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

  update(st: GlassState, o: { t: number; seed: number; lamp?: THREE.Vector3; aim?: THREE.Vector3; beam?: number; lampI?: number; floorRefl?: number; expo?: number; strips?: [number, number]; cone?: [number, number]; back?: THREE.Vector4; edge?: number }) {
    const u = this.mat.uniforms;
    u.uTongueN.value.copy(st.tongueN);
    if (o.back) u.uBack.value.copy(o.back);
    u.uEdge.value = o.edge ?? 0.35;
    const cone = o.cone ?? [0.22, 0.5];
    u.uCone.value.set(Math.cos(cone[0]), Math.cos(cone[1]));
    if (o.strips) u.uStrips.value.set(o.strips[0], o.strips[1]);
    const l2w = new THREE.Matrix4().compose(st.pos, st.q, new THREE.Vector3(1, 1, 1));
    u.uW2L.value.copy(l2w).invert();
    u.uL2Wn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(st.q));
    u.uWater.value.set(st.wn.x, st.wn.y, st.wn.z, st.wd);
    st.tongue.forEach((v, i) => u.uTongue.value[i].copy(v));
    st.drops.forEach((v, i) => u.uDrop.value[i].copy(v));
    // bound: glass + tongue
    let r = 0.75;
    for (const b of st.tongue) if (b.w > 0) r = Math.max(r, Math.hypot(b.x, b.y - GLASS.h * 0.5, b.z) + b.w + 0.05);
    const c = new THREE.Vector3(0, GLASS.h * 0.5, 0).applyQuaternion(st.q).add(st.pos);
    u.uBound.value.set(c.x, c.y, c.z, r);
    const lamp = o.lamp ?? new THREE.Vector3(-2.6, 15.5, 1.2);
    const aim = o.aim ?? new THREE.Vector3(0.6, 3.5, 0);
    u.uLamp.value.copy(lamp);
    u.uLampDir.value.copy(aim.clone().sub(lamp).normalize());
    u.uLampCol.value.set(1.0, 0.84, 0.64).multiplyScalar(o.lampI ?? 1);
    u.uTime.value = o.t;
    u.uSeed.value = o.seed;
    u.uBeam.value = o.beam ?? 1;
    u.uFloorRefl.value = o.floorRefl ?? 1;
    u.uExpo.value = o.expo ?? 1;
  }
}
