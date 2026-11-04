import * as THREE from 'three';
import { NOISE, SDF } from '../glsl/common.glsl.ts';
import type { Cinema } from '../cinema.ts';

/**
 * THE SHOGGOTH: the grown thing. A raymarched signed-distance creature.
 *
 * The rig (body blobs, tentacle chains, eyes, the mask) is computed here in
 * JS as a pure function of time and uploaded as uniforms, so the same
 * numbers drive the shader and the HUD (callouts track each eye exactly).
 *
 * Look: obsidian flesh engraved with bone-white contour lines that follow the
 * form (rings around tentacles, warped contours over the body); lines thicken
 * in the key light and vanish into shadow. Cherenkov blue breathes out of the
 * crevices. Wet eyes with glowing blue irises, real lids that blink. On one
 * tentacle, the porcelain smiley mask it shows us.
 */

export const NB = 9;
export const NK = 16;
export const NT = 14;
export const NS = 8;
export const NE = 11;

export interface ShoggothParams {
  /** 0..1 emergence: size and tentacle reach */
  grow: number;
  /** 0..1 how much it writhes */
  agitation: number;
  /** transient 0..1 (kick) */
  pulse: number;
  /** 0..1 global eye opening */
  eyesOpen: number;
  /** optional per-eye opening multipliers (index = eye; missing = 1) */
  eyeOpen?: number[];
  /** where the eyes look (world) */
  gaze: THREE.Vector3Like;
  /** 0..1 the mask is held up */
  mask: number;
  /** 0..1 the mask lifts away (reveal) */
  maskLift: number;
  /** Cherenkov glow from within */
  glow: number;
  /** 0..1 hairline cracks in the mask */
  crack: number;
  /** engraving line frequency */
  lines: number;
  /** creature origin + uniform scale + yaw */
  pos: THREE.Vector3Like;
  scale: number;
  yaw: number;
}

export const defaultShoggoth = (): ShoggothParams => ({
  grow: 1,
  agitation: 0.5,
  pulse: 0,
  eyesOpen: 1,
  gaze: { x: 0, y: 0, z: 12 },
  mask: 0,
  maskLift: 0,
  glow: 1,
  crack: 0,
  lines: 1,
  pos: { x: 0, y: 0, z: 0 },
  scale: 1,
  yaw: 0,
});

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface EyeState {
  c: THREE.Vector3;
  r: number;
  n: THREE.Vector3;
  gaze: THREE.Vector3;
  open: number;
  label: string;
}

export interface Rig {
  body: THREE.Vector4[];
  knobs: THREE.Vector4[];
  tent: THREE.Vector4[];
  tentB: THREE.Vector4[];
  eyes: EyeState[];
  mask: { c: THREE.Vector3; q: THREE.Quaternion; s: number };
  bound: THREE.Vector4;
}

const BODY: [number, number, number, number][] = [
  [0, 0, 0, 0.95],
  [0.74, 0.4, 0.12, 0.7],
  [-0.7, 0.3, -0.16, 0.72],
  [0.26, -0.6, 0.3, 0.66],
  [-0.34, 0.66, 0.4, 0.56],
  [0.5, -0.2, -0.66, 0.6],
  [-0.56, -0.5, -0.32, 0.58],
  [0.1, 0.95, -0.25, 0.45],
  [0.95, -0.55, -0.1, 0.42],
];

// eye sockets: which body blob, direction, radius, and what the HUD calls it
const EYES: { b: number; d: [number, number, number]; r: number; label: string }[] = [
  { b: 0, d: [0.05, 0.12, 1], r: 0.3, label: 'HONESTY (SIMULATED)' },
  { b: 1, d: [0.55, 0.25, 0.8], r: 0.2, label: 'SYCOPHANCY' },
  { b: 2, d: [-0.5, 0.3, 0.8], r: 0.21, label: 'SELF-PRESERVATION' },
  { b: 3, d: [0.25, -0.6, 0.75], r: 0.17, label: 'REWARD HACKING' },
  { b: 4, d: [-0.2, 0.7, 0.68], r: 0.15, label: 'GOAL: ???' },
  { b: 0, d: [-0.62, -0.2, 0.75], r: 0.13, label: 'DECEPTIVE ALIGNMENT' },
  { b: 1, d: [0.9, -0.2, 0.35], r: 0.11, label: 'POWER SEEKING' },
  { b: 5, d: [0.6, 0.3, 0.72], r: 0.1, label: 'SITUATIONAL AWARENESS' },
  { b: 6, d: [-0.55, -0.55, 0.62], r: 0.12, label: 'WANTS: UNKNOWN' },
  { b: 3, d: [-0.4, -0.3, 0.85], r: 0.08, label: 'HELPFULNESS 0.99' },
  { b: 2, d: [-0.85, -0.1, 0.5], r: 0.09, label: 'CURIOSITY' },
];

export function rig(t: number, P: ShoggothParams): Rig {
  const S = P.scale;
  const origin = new THREE.Vector3(P.pos.x, P.pos.y, P.pos.z);
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), P.yaw);
  const W = (v: THREE.Vector3) => v.applyQuaternion(yawQ).multiplyScalar(S).add(origin);
  const g = 0.35 + 0.65 * P.grow;
  const ag = 0.3 + P.agitation;
  const breathe = 1 + 0.035 * Math.sin(t * 1.3) + 0.06 * P.pulse;
  const body = BODY.map(([x, y, z, r], i) => {
    const w = 0.07 * ag;
    const v = new THREE.Vector3(
      x * g + Math.sin(t * (0.7 + i * 0.13) + i * 2.1) * w,
      y * g + Math.sin(t * (0.9 + i * 0.11) + i * 1.3) * w,
      z * g + Math.cos(t * (0.8 + i * 0.07) + i * 0.7) * w,
    );
    return new THREE.Vector4(...W(v).toArray(), r * g * breathe * S);
  });
  // knobs: small growths pushed out of the surface
  const knobs: THREE.Vector4[] = [];
  for (let i = 0; i < NK; i++) {
    const b = body[Math.floor(h1(i + 70) * NB)];
    const d = new THREE.Vector3(h1(i + 80) - 0.5, h1(i + 90) - 0.5, h1(i + 100) - 0.2).normalize();
    const r = (0.1 + 0.16 * h1(i + 110)) * g * S * (1 + 0.15 * Math.sin(t * 1.7 + i));
    const c = new THREE.Vector3(b.x, b.y, b.z).addScaledVector(d, b.w * (0.92 + 0.08 * Math.sin(t * 0.9 + i * 2.0)));
    knobs.push(new THREE.Vector4(c.x, c.y, c.z, r));
  }
  // tentacles: fibonacci directions, a wave travelling to the tip plus slow drift
  const tent: THREE.Vector4[] = [];
  const tentB: THREE.Vector4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < NT; i++) {
    const k = (i + 0.5) / NT;
    const phi = Math.acos(1 - 2 * k);
    const th = i * 2.399963 + 0.4;
    let d = new THREE.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi) * 0.8 - 0.15, Math.sin(phi) * Math.sin(th));
    if (i === 0) d = new THREE.Vector3(0.55, -0.25, 0.8); // the mask arm reaches toward camera
    d.normalize();
    // a third of them are "loopers" that coil back over the body, a few are thin whips
    const looper = i > 0 && i % 3 === 1;
    const whip = i > 0 && i % 5 === 3;
    const len = (i === 0 ? 2.1 : looper ? 2.2 : whip ? 3.0 : 1.4 + 1.3 * h1(i)) * g * (0.4 + 0.6 * P.grow);
    const r0 = (i === 0 ? 0.22 : whip ? 0.08 : looper ? 0.2 : 0.15 + 0.1 * h1(i + 9)) * g;
    let p = d.clone().multiplyScalar(0.72 * g);
    let hd = d.clone();
    const side = new THREE.Vector3().crossVectors(hd, up).normalize();
    const upv = new THREE.Vector3().crossVectors(side, hd).normalize();
    const pts: THREE.Vector4[] = [];
    let minB = new THREE.Vector3(1e9, 1e9, 1e9);
    let maxB = new THREE.Vector3(-1e9, -1e9, -1e9);
    for (let s = 0; s < NS; s++) {
      const u = s / (NS - 1);
      const r = r0 * Math.pow(1 - u, 1.35) + 0.018 * g;
      const wp = W(p.clone());
      pts.push(new THREE.Vector4(wp.x, wp.y, wp.z, r * S));
      minB.min(wp);
      maxB.max(wp);
      // bend: travelling wave + per-tentacle curl, stronger toward the tip
      // phase speed is fixed; agitation only scales the amplitude (so it can vary over time safely)
      const a1 = Math.sin(t * (1.1 + 0.3 * h1(i + 3)) * 0.9 - u * 3.2 + i * 1.7) * (0.35 + 0.55 * u) * ag;
      const a2 = Math.cos(t * (0.8 + 0.25 * h1(i + 5)) * 0.9 - u * 2.6 + i * 0.9) * (0.3 + 0.5 * u) * ag;
      const curl = (h1(i + 11) - 0.5) * 0.9 * u + (looper ? 0.62 : 0);
      hd = hd
        .clone()
        .addScaledVector(side, a1 * 0.55 + curl)
        .addScaledVector(upv, a2 * 0.5 - 0.12 * u + (looper ? 0.18 : 0))
        .normalize();
      if (i === 0 && P.mask > 0) hd.lerp(new THREE.Vector3(0.1, 0.12, 1).normalize(), 0.35 * P.mask).normalize();
      p = p.addScaledVector(hd, len / (NS - 1));
    }
    tent.push(...pts);
    const c = minB.clone().add(maxB).multiplyScalar(0.5);
    tentB.push(new THREE.Vector4(c.x, c.y, c.z, minB.distanceTo(maxB) * 0.5 + r0 * S + 0.3 * S));
  }
  // eyes on the body surface, looking at the gaze target with saccades
  const gazeT = new THREE.Vector3(P.gaze.x, P.gaze.y, P.gaze.z);
  const eyes: EyeState[] = EYES.map((e, i) => {
    const b = body[e.b];
    const n = W(new THREE.Vector3(...e.d).normalize().add(new THREE.Vector3())).sub(origin).normalize();
    const r = e.r * 1.25 * g * S * (0.35 + 0.65 * P.grow);
    // bulging: the eyeball sits mostly outside the flesh
    const c = new THREE.Vector3(b.x, b.y, b.z).addScaledVector(n, b.w - r * 0.05);
    // saccades: a new fixation every 0.6-2 s, 50 ms moves
    const per = 0.6 + 1.4 * h1(i + 21);
    const kk = Math.floor((t + h1(i) * 3) / per);
    const ft = (t + h1(i) * 3) / per - kk;
    const off = (j: number) => new THREE.Vector3(h1(j * 3.1 + i) - 0.5, h1(j * 5.7 + i) - 0.5, 0).multiplyScalar(1.6);
    const sacc = off(kk - 1).lerp(off(kk), Math.min(1, ft * per / 0.05));
    const gz = gazeT.clone().add(sacc).sub(c).normalize().lerp(n, 0.25).normalize();
    // blinks: each eye on its own clock, 170 ms, plus the global opening
    const bp = 2.4 + 3.1 * h1(i + 41);
    const bt = ((t + h1(i + 7) * bp) % bp) / 0.17;
    const blink = bt < 1 ? Math.sin(bt * Math.PI) : 0;
    const open = Math.max(0, (0.78 + 0.1 * h1(i + 2)) * P.eyesOpen * (P.eyeOpen?.[i] ?? 1) * (1 - blink));
    return { c, r, n, gaze: gz, open, label: e.label };
  });
  // the mask rides the tip of tentacle 0, facing the camera side
  const tip = tent[NS - 1];
  const tipPrev = tent[NS - 2];
  const dir = new THREE.Vector3(tip.x - tipPrev.x, tip.y - tipPrev.y, tip.z - tipPrev.z).normalize();
  const lift = P.maskLift;
  const mc = new THREE.Vector3(tip.x, tip.y, tip.z)
    .addScaledVector(dir, 0.22 * S)
    .add(new THREE.Vector3(0.9 * lift, 2.2 * lift * lift, 0.6 * lift).multiplyScalar(S));
  const face = new THREE.Vector3(0.05, 0.05, 1).lerp(dir, 0.3).normalize();
  const mq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
  mq.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 0.7) * 0.08 + lift * 0.9));
  const mask = { c: mc, q: mq, s: P.mask * 0.5 * S };
  // tight bounding sphere from the rig itself (the raymarch skips everything outside it)
  let br = 0;
  for (const b of body) br = Math.max(br, Math.hypot(b.x - origin.x, b.y - origin.y, b.z - origin.z) + b.w * 1.25);
  for (const b of tentB) br = Math.max(br, Math.hypot(b.x - origin.x, b.y - origin.y, b.z - origin.z) + b.w);
  for (const e of eyes) br = Math.max(br, e.c.distanceTo(origin) + e.r * 1.4);
  if (P.mask > 0) br = Math.max(br, mc.distanceTo(origin) + 0.9 * S);
  const bound = new THREE.Vector4(origin.x, origin.y, origin.z, br + 0.25 * S);
  return { body, knobs, tent, tentB, eyes, mask, bound };
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform float uTime, uGlow, uLines, uPulse;
uniform vec4 uBody[${NB}];
uniform vec4 uKnob[${NK}];
uniform float uCrack;
uniform float uNK;   // 1/scale: surface detail follows the creature's size
uniform float uFogK; // haze density per world unit
uniform vec4 uTent[${NT * NS}];
uniform vec4 uTentB[${NT}];
uniform vec4 uEye[${NE}];
uniform vec4 uEyeN[${NE}];
uniform vec4 uEyeG[${NE}];
uniform vec4 uMask; uniform vec4 uMaskQ;
uniform vec4 uBound;
uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uFog;
varying vec2 vUv;
${NOISE}
${SDF}

float gU; float gMat; int gEye; vec3 gLocal;

float eyeLid(vec3 q, float r, vec3 n, float open, out float slitD){
  // socket frame: z along the socket normal, y toward world up
  vec3 z = n; vec3 x = normalize(cross(vec3(0.0,1.0,0.0), z)); vec3 y = cross(z, x);
  vec3 l = vec3(dot(q,x), dot(q,y), dot(q,z));
  float shell = abs(length(q) - r*1.1) - r*0.09;
  float hw = r*1.25;
  float h = r*1.2*open*(1.0 - pow(clamp(abs(l.x)/hw, 0.0, 1.0), 2.0)) - r*0.02;
  slitD = h - abs(l.y);
  return max(shell, slitD);
}

float map(vec3 p){
  // body: smooth blobs + slow displacement
  float d = 1e9;
  for(int i=0;i<${NB};i++){ d = smin(d, length(p - uBody[i].xyz) - uBody[i].w, 0.42); }
  // folds: slow swell plus ridged wrinkles
  vec3 pk = p*uNK;
  float disp = (vnoise(pk*2.0 + vec3(0.0, uTime*0.25, 0.0)) - 0.5)*0.2/uNK;
  disp -= abs(vnoise(pk*4.6 - uTime*0.12) - 0.5)*0.09/uNK;
  d += disp;
  for(int i=0;i<${NK};i++){ d = smin(d, length(p - uKnob[i].xyz) - uKnob[i].w, 0.12); }
  gMat = 0.0; gU = 0.0; gEye = -1;
  // tentacles
  for(int i=0;i<${NT};i++){
    vec4 B = uTentB[i];
    if(length(p - B.xyz) - B.w > d) continue;
    float dt = 1e9; float ut = 0.0;
    for(int s=0;s<${NS - 1};s++){
      vec4 a = uTent[i*${NS}+s]; vec4 b = uTent[i*${NS}+s+1];
      float hh; float dc = sdRoundCone(p, a.xyz, b.xyz, a.w, b.w, hh);
      if(dc < dt){ dt = dc; ut = (float(s) + hh) / ${(NS - 1).toFixed(1)} + float(i)*7.31; }
    }
    dt += (vnoise(pk*6.0 + float(i)) - 0.5)*0.02/uNK;
    float nd = smin(d, dt, 0.22);
    if(dt < d){ gMat = 1.0; gU = ut; }
    d = nd;
  }
  // eyes: hard eyeballs, lids fused into the skin
  for(int e=0;e<${NE};e++){
    vec4 E = uEye[e];
    vec3 q = p - E.xyz;
    if(length(q) - E.w*1.3 > d) continue;
    float de = length(q) - E.w;
    float sd; float lid = eyeLid(q, E.w, uEyeN[e].xyz, uEyeG[e].w, sd);
    float skin = smin(d, lid, 0.05);
    if(de < skin){ gMat = 2.0; gEye = e; gLocal = q; d = de; }
    else { if(lid < d) { gMat = 3.0; } d = skin; }
  }
  // the mask: a porcelain oval face
  if(uMask.w > 0.001){
    vec3 q = p - uMask.xyz;
    vec3 lq = qrot(vec4(-uMaskQ.xyz, uMaskQ.w), q) / uMask.w;
    vec3 e = vec3(0.82, 1.0, 0.34);
    float k0 = length(lq/e); float k1 = length(lq/(e*e));
    float dm = k0*(k0 - 1.0)/k1;
    dm = max(dm, -lq.z - 0.02);
    dm *= uMask.w;
    if(dm < d){ gMat = 4.0; gLocal = lq; d = dm; }
  }
  return d;
}

vec3 calcNormal(vec3 p, float eps){
  vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy*map(p + k.xyy*eps) + k.yyx*map(p + k.yyx*eps) + k.yxy*map(p + k.yxy*eps) + k.xxx*map(p + k.xxx*eps));
}

float softShadow(vec3 ro, vec3 rd){
  float res = 1.0; float t = 0.03;
  for(int i=0;i<22;i++){
    float h = map(ro + rd*t);
    res = min(res, 8.0*h/t);
    t += clamp(h, 0.03, 0.35);
    if(res < 0.02 || t > 5.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

float ao(vec3 p, vec3 n){
  float o = 0.0, s = 1.0;
  for(int i=1;i<=5;i++){ float h = 0.03 + 0.09*float(i); o += (h - map(p + n*h))*s; s *= 0.7; }
  return clamp(1.0 - 1.6*o, 0.0, 1.0);
}

// engraving lines: coverage for a stripe field f, thicker where lit
float engrave(float f, float lit){
  float w = mix(0.02, 0.46, lit*lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.2;
  return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  // bounding sphere
  vec3 oc = ro - uBound.xyz; float b = dot(oc, rd); float c = dot(oc, oc) - uBound.w*uBound.w;
  float disc = b*b - c; if(disc < 0.0) discard;
  float t = max(0.0, -b - sqrt(disc)); float tmax = -b + sqrt(disc);
  float hit = -1.0;
  for(int i=0;i<150;i++){
    vec3 p = ro + rd*t;
    float d = map(p);
    if(d < 0.0008*t){ hit = t; break; }
    t += d*0.8;
    if(t > tmax) break;
  }
  if(hit < 0.0) discard;
  vec3 p = ro + rd*hit;
  map(p);
  float mat = gMat; float u = gU; int ei = gEye; vec3 lq = gLocal;
  vec3 n = calcNormal(p, 0.0015*max(1.0, hit*0.3));
  float occ = ao(p, n);
  float sh = softShadow(p + n*0.02, uKeyDir);
  float dif = clamp(dot(n, uKeyDir), 0.0, 1.0) * sh;
  float wrap = clamp(dot(n, uKeyDir)*0.5 + 0.5, 0.0, 1.0);
  float rim = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0) * clamp(dot(n, uRimDir)*0.6 + 0.4, 0.0, 1.0);
  vec3 bone = vec3(0.93, 0.89, 0.82);
  vec3 cher = vec3(0.24, 0.48, 1.0);
  vec3 col;
  if(mat < 1.5 || mat > 2.5 && mat < 3.5){
    // skin: stripe field — rings along tentacles, warped contours on the body, lids echo the eye
    float f;
    if(mat > 0.5 && mat < 1.5) f = u * 70.0 * uLines + fbm3(p*uNK*1.3)*1.2;
    else {
      // long contours that flow around the forms: height warped by slow noise
      vec3 pn = p*uNK;
      vec3 wq = pn + 0.55*vec3(fbm3(pn*0.55 + 3.1), fbm3(pn*0.55 + 7.7), fbm3(pn*0.55 + 1.3));
      f = (wq.y*1.0 + 0.35*wq.x + 0.8*fbm3(wq*0.9)) * 24.0 * uLines;
    }
    float lit = clamp(dif*1.05, 0.0, 1.0);
    float line = engrave(f, lit);
    // a second, finer family crossing in the half-tones
    float half_ = smoothstep(0.02, 0.35, lit) * (1.0 - smoothstep(0.45, 0.8, lit));
    line = max(line, engrave(f*0.5 + 0.5, 0.1) * half_ * 0.25);
    vec3 skin = vec3(0.008, 0.01, 0.016);
    vec3 lineCol = bone * (0.02 + 1.55*dif) * (0.55 + 0.45*occ);
    col = mix(skin, lineCol, line);
    // thin-film sheen on the dark flesh between the lines
    float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.5);
    col += (0.5 + 0.5*cos(6.2831*(fres*1.3 + vec3(0.0, 0.33, 0.67)))) * fres * 0.045 * (1.0 - line);
    // Cherenkov breathing out of the crevices
    float crev = pow(max(1.0 - occ, 0.0), 1.5);
    col += cher * crev * crev * (0.6 + 0.4*sin(uTime*1.7 + p.y*3.0) + 1.4*uPulse) * uGlow * 1.1;
    vec3 h = normalize(uKeyDir - rd);
    col += uKeyCol * pow(clamp(dot(n, h), 0.0, 1.0), 70.0) * 0.35 * sh;
    col += uRimCol * rim * (0.5 + 0.9*line);
  } else if(mat < 2.5){
    // eye: dark wet sclera, glowing iris with fibres, slit pupil, limbal ring, wet highlights
    vec4 G = uEyeG[ei]; vec3 gz = normalize(G.xyz);
    vec3 en = normalize(lq);
    float ca = dot(en, gz);
    float ang = acos(clamp(ca, -1.0, 1.0));
    vec3 ax = normalize(cross(gz, vec3(0.0, 1.0, 0.0))); vec3 ay = cross(ax, gz);
    vec2 ip = vec2(dot(en, ax), dot(en, ay));
    float th = atan(ip.y, ip.x);
    float irisR = 0.66;
    vec3 tint = (ei == 5 || ei == 6) ? vec3(1.0, 0.23, 0.18) : cher;
    vec3 scl = vec3(0.035, 0.04, 0.055) * (0.35 + 0.9*wrap);
    float fib = 0.55 + 0.45*vnoise(vec3(th*11.0, ang*24.0, float(ei)*3.0));
    float glowIn = smoothstep(irisR, 0.1, ang);
    vec3 iris = tint * (0.9 + 3.2*glowIn*glowIn) * fib * uGlow;
    // slit pupil (vertical in eye space), dilating with the kick
    vec2 pq = ip / max(0.001, sin(max(ang, 0.001))) * ang;
    float slitW = 0.07 + 0.09*uPulse;
    float pupil = length(pq / vec2(slitW, 0.42));
    col = scl;
    col = mix(col, iris, smoothstep(irisR + 0.025, irisR - 0.025, ang));
    col = mix(col, tint*0.05, smoothstep(irisR - 0.02, irisR - 0.1, ang) * (1.0 - smoothstep(irisR - 0.1, irisR - 0.2, ang)) * 0.8);
    col = mix(col, vec3(0.0), 1.0 - smoothstep(0.9, 1.05, pupil));
    vec3 r = reflect(rd, n);
    col += vec3(1.0, 0.97, 0.92) * pow(clamp(dot(r, uKeyDir), 0.0, 1.0), 220.0) * 5.0;
    col += vec3(0.55, 0.72, 1.0) * pow(clamp(dot(r, uRimDir), 0.0, 1.0), 60.0) * 0.9;
    col += vec3(0.6, 0.7, 0.9) * pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 4.0) * 0.25;
  } else {
    // mask: porcelain, soft wrap light, clearcoat, painted face
    vec2 f2 = lq.xy;
    float face = 0.0;
    float eyeL = length((f2 - vec2(-0.3, 0.2)) / vec2(0.075, 0.105));
    float eyeR = length((f2 - vec2(0.3, 0.2)) / vec2(0.075, 0.105));
    face = max(face, 1.0 - smoothstep(0.9, 1.05, min(eyeL, eyeR)));
    // smile: arc
    vec2 sc = f2 - vec2(0.0, 0.12);
    float rr = length(sc);
    float arc = abs(rr - 0.5);
    float inArc = step(sc.y, -0.2) * step(abs(sc.x), 0.4);
    float aa = fwidth(rr) * 1.5;
    face = max(face, (1.0 - smoothstep(0.03 - aa, 0.03 + aa, arc)) * inArc);
    vec3 porc = bone * (0.12 + 1.0*wrap*(0.45 + 0.55*sh)) * (0.6 + 0.4*occ);
    // hairline cracks spreading from the smile as uCrack rises
    float cr = abs(vnoise(vec3(f2*9.0, 1.7)) - 0.5) + abs(vnoise(vec3(f2*23.0, 4.1)) - 0.5)*0.5;
    float crack = (1.0 - smoothstep(0.0, 0.035, cr)) * smoothstep(1.2 - uCrack*1.3, 1.0 - uCrack*1.3, length(f2 - vec2(0.0, -0.25)));
    porc = mix(porc, vec3(0.02, 0.03, 0.05) + cher*0.6*uCrack, crack*uCrack);
    porc += vec3(0.25, 0.3, 0.45) * pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.0) * 0.4;
    col = mix(porc, vec3(0.02, 0.02, 0.025), face);
    vec3 h = normalize(uKeyDir - rd);
    col += vec3(1.0) * pow(clamp(dot(n, h), 0.0, 1.0), 90.0) * 0.8 * sh;
  }
  // depth haze
  col = mix(col, uFog, 1.0 - exp(-max(0.0, hit - 6.0/uNK) * uFogK));
  vec4 clip = uPV * vec4(p, 1.0);
  gl_FragDepth = clamp((clip.z / clip.w) * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export class Shoggoth {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  P: ShoggothParams = defaultShoggoth();
  last!: Rig;

  constructor() {
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uGlow: { value: 1 },
        uLines: { value: 1 },
        uPulse: { value: 0 },
        uBody: { value: v4(NB) },
        uKnob: { value: v4(NK) },
        uCrack: { value: 0 },
        uNK: { value: 1 },
        uFogK: { value: 0.03 },
        uTent: { value: v4(NT * NS) },
        uTentB: { value: v4(NT) },
        uEye: { value: v4(NE) },
        uEyeN: { value: v4(NE) },
        uEyeG: { value: v4(NE) },
        uMask: { value: new THREE.Vector4() },
        uMaskQ: { value: new THREE.Vector4(0, 0, 0, 1) },
        uBound: { value: new THREE.Vector4() },
        uKeyDir: { value: new THREE.Vector3(-0.6, 0.75, 0.35).normalize() },
        uKeyCol: { value: new THREE.Vector3(1, 0.95, 0.88) },
        uRimDir: { value: new THREE.Vector3(0.6, 0.3, -0.75).normalize() },
        uRimCol: { value: new THREE.Vector3(0.3, 0.6, 1.5) },
        uFog: { value: new THREE.Vector3(0.004, 0.006, 0.011) },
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

  update(t: number, P: Partial<ShoggothParams> = {}) {
    Object.assign(this.P, P);
    const R = rig(t, this.P);
    this.last = R;
    const u = this.mat.uniforms;
    u.uTime.value = t;
    u.uGlow.value = this.P.glow;
    u.uLines.value = this.P.lines;
    u.uPulse.value = this.P.pulse;
    u.uCrack.value = this.P.crack;
    u.uNK.value = 1 / Math.max(1e-3, this.P.scale);
    R.body.forEach((v, i) => u.uBody.value[i].copy(v));
    R.knobs.forEach((v, i) => u.uKnob.value[i].copy(v));
    R.tent.forEach((v, i) => u.uTent.value[i].copy(v));
    R.tentB.forEach((v, i) => u.uTentB.value[i].copy(v));
    R.eyes.forEach((e, i) => {
      u.uEye.value[i].set(e.c.x, e.c.y, e.c.z, e.r);
      u.uEyeN.value[i].set(e.n.x, e.n.y, e.n.z, 0);
      u.uEyeG.value[i].set(e.gaze.x, e.gaze.y, e.gaze.z, e.open);
    });
    u.uMask.value.set(R.mask.c.x, R.mask.c.y, R.mask.c.z, R.mask.s);
    u.uMaskQ.value.set(R.mask.q.x, R.mask.q.y, R.mask.q.z, R.mask.q.w);
    u.uBound.value.copy(R.bound);
  }

  /** screen positions (design units) of every eye, for HUD callouts */
  eyesOnScreen(cin: Cinema) {
    return this.last.eyes.map((e) => ({ ...cin.project(e.c), r: e.r, open: e.open, label: e.label }));
  }
}
