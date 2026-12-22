import * as THREE from 'three';
import { NOISE, SDF } from '../glsl/common.glsl.ts';

/**
 * THE THEATRE: a raymarched stage with real depth.
 *
 * - An actor: a full standing figure (obsidian, engraved with bone contour
 *   rings), whose upper body leans with `bodyQuat` and whose head turns with
 *   `headQuat`. With `standIn` he isn't seen and only casts the shadow: a real
 *   performer stands in his place (kit/cutout.ts).
 * - Carved porcelain masks posed from JS (the fool, the king, the drunk, the
 *   villain, the mourner, the smiley), each with an expression and a flash
 *   of light (`glow`) for the moment it lands.
 * - One hard spotlight in haze, raymarched inside the cone only, with shadow
 *   shafts; a soft second light on the mask rack.
 * - Stage architecture done analytically (cheap, exact): boards that run
 *   back into the dark, an apron edge and pit, layered wing flats and
 *   borders receding in depth, a proscenium, and a folded back curtain.
 *
 * Writes gl_FragDepth, so meshes (seat backs, dust) composite correctly.
 */

export const NM = 6;
export const NW = 4; // wing layers per side (index 0 = proscenium)

export interface MaskPose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  /** x mouth curve (+ smile / - frown), y eye openness, z brow tilt, w kind (0 plain,1 king crown,2 fool points,3 smiley painted, 4 drunk) */
  expr: THREE.Vector4;
  scale: number;
  /** 0..1 flash of light (landing) */
  glow: number;
}

export interface TheatreParams {
  head: THREE.Vector3;
  headQuat: THREE.Quaternion;
  /** upper-body lean about the hips */
  bodyQuat: THREE.Quaternion;
  masks: MaskPose[];
  /** rack bar ends */
  rackA: THREE.Vector3;
  rackB: THREE.Vector3;
  spotPos: THREE.Vector3;
  spotTarget: THREE.Vector3;
  /** cos of the spot cone half-angle */
  spotCos: number;
  spot: number;
  /** the soft rack light */
  s2Pos: THREE.Vector3;
  s2Target: THREE.Vector3;
  s2Cos: number;
  s2: number;
  haze: number;
  fill: number;
  t: number;
  /** 1: the figure only casts his shadow, somebody else is seen in his place */
  standIn?: number;
}

/** stage layout shared with JS (meshes, HUD) */
export const STAGE = {
  apronZ: 3.2,
  backZ: -6.5,
  /** wing flats: z, inner edge |x|, border bottom y */
  wings: [
    { z: 3.0, xin: 4.6, yb: 5.3 },
    { z: -1.1, xin: 3.35, yb: 4.9 },
    { z: -2.8, xin: 2.95, yb: 4.55 },
    { z: -4.6, xin: 2.55, yb: 4.2 },
  ],
  hips: new THREE.Vector3(0, 0.96, 0),
};

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform vec3 uHead; uniform vec4 uHeadQ; uniform vec4 uBodyQ;
uniform vec4 uMP[${NM}]; uniform vec4 uMQ[${NM}]; uniform vec4 uME[${NM}]; uniform float uMG[${NM}];
uniform vec3 uRackA, uRackB, uSpotPos, uSpotDir;
uniform float uSpotCos, uSpot, uHaze, uFill, uTime, uStandIn;
uniform vec3 uS2Pos, uS2Dir; uniform float uS2Cos, uS2;
#ifdef STAGE_R4
// the stage in the film's contour-line material (StageLook): x = lines per unit of height, y / z = line weight unlit / lit
uniform vec3 uFig; uniform float uFigRim;
// velvet: x = the pile's sheen, y = the soft body of light on a fold's lit flank, z = the wash behind the actor
uniform vec3 uVelvet;
uniform float uHazeGain, uBoards, uGlaze;
#endif
varying vec2 vUv;
${NOISE}
${SDF}

float sdEll(vec3 p, vec3 r){ float k0 = length(p/r); float k1 = length(p/(r*r)); return k0*(k0 - 1.0)/max(k1, 1e-5); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
vec3 qinv(vec4 q, vec3 v){ return qrot(vec4(-q.xyz, q.w), v); }

int gM; float gMat; vec3 gL; bool gShade = false;

// a carved porcelain mask in its local frame (faces +z), unit ~ 0.15 m tall half-height
float sdMask(vec3 p, vec4 E){
  float hh;
  vec3 r = vec3(0.1, 0.135, 0.085);
  float outer = sdEll(p, r);
  float inner = sdEll(p - vec3(0.0, 0.0, -0.014), r - vec3(0.012));
  float d = max(outer, -inner);
  bool smiley = E.w > 2.5 && E.w < 3.5;
  if(!smiley){
    // features pushed out of the shell
    float nose = sdRoundCone(p, vec3(0.0, 0.03, 0.074), vec3(0.0, -0.028, 0.097), 0.009, 0.017, hh);
    float brow = sdEll(vec3(abs(p.x) - 0.045, p.y - 0.058 + E.z*(abs(p.x) - 0.045)*0.8, p.z - 0.072), vec3(0.04, 0.012, 0.018));
    float cheek = sdEll(vec3(abs(p.x) - 0.055, p.y + 0.03, p.z - 0.06), vec3(0.032, 0.028, 0.02));
    float feat = min(min(nose, brow), cheek);
    d = smin(d, max(feat, -inner), 0.018);
    // eye holes, shaped by the expression
    vec2 q = vec2(abs(p.x) - 0.043, p.y - 0.03);
    float tilt = E.z * 0.6;
    q = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * q;
    float open = clamp(E.y, 0.15, 1.4);
    float eye = (length(q / vec2(0.024, 0.014*open)) - 1.0) * 0.012;
    if(E.w > 3.5) eye = max(eye, q.y - 0.002);   // drunk: a heavy lid
    d = max(d, -eye);
    // mouth: an arc slot (smile > 0, frown < 0)
    float c = E.x;
    vec2 m = vec2(p.x, p.y + 0.06);
    float R = 0.07 / max(abs(c), 0.08);
    vec2 cc = vec2(0.0, sign(c + 1e-4) * R);
    float arc = abs(length(m - cc) - R) - 0.0045 - 0.004*(1.0 - abs(c));
    arc = max(arc, abs(p.x) - 0.042 - 0.012*abs(c));
    if(E.w > 1.5 && E.w < 2.5) arc = min(arc, length(m - vec2(0.0, -0.006)) - 0.013); // fool: open O
    d = max(d, -arc);
  }
  // crown for the king
  if(E.w > 0.5 && E.w < 1.5){
    float ang = atan(p.x, p.z + 0.01);
    float shell = abs(sdEll(p - vec3(0.0, 0.13, -0.01), vec3(0.098, 0.1, 0.078))) - 0.005;
    float spikes = p.y - 0.16 - 0.05*max(0.0, cos(ang*5.0));
    float crown = max(shell, max(spikes, 0.115 - p.y));
    d = min(d, crown);
  }
  // jester points for the fool
  if(E.w > 1.5 && E.w < 2.5){
    vec3 s = vec3(abs(p.x), p.y, p.z);
    float horn = sdRoundCone(s, vec3(0.06, 0.1, 0.0), vec3(0.17, 0.21, -0.02), 0.028, 0.008, hh);
    d = min(d, horn);
  }
  return d;
}


const vec3 HIPS = vec3(0.0, 0.96, 0.0);

// the actor: a standing figure, feet at the origin, facing +z
float sdActor(vec3 p){
  float hh;
  if(length(p - vec3(0.0, 0.95, 0.0)) > 1.25) return length(p - vec3(0.0, 0.95, 0.0)) - 1.1;
  // lower body (not leaning)
  float pelvis = sdEll(p - vec3(0.0, 0.98, 0.0), vec3(0.165, 0.12, 0.11));
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float thigh = sdRoundCone(q, vec3(0.095, 0.92, 0.0), vec3(0.1, 0.5, 0.025), 0.078, 0.055, hh);
  float shin = sdRoundCone(q, vec3(0.1, 0.5, 0.025), vec3(0.1, 0.085, -0.01), 0.052, 0.034, hh);
  float foot = sdEll(q - vec3(0.1, 0.035, 0.06), vec3(0.045, 0.035, 0.115));
  float d = smin(pelvis, smin(thigh, smin(shin, foot, 0.03), 0.04), 0.05);
  // upper body: leans about the hips
  vec3 u = qinv(uBodyQ, p - HIPS) + HIPS;
  float waist = sdEll(u - vec3(0.0, 1.12, 0.0), vec3(0.14, 0.13, 0.095));
  float chest = sdEll(u - vec3(0.0, 1.3, 0.01), vec3(0.185, 0.17, 0.115));
  float shoulders = sdEll(u - vec3(0.0, 1.41, 0.0), vec3(0.21, 0.06, 0.09));
  float torso = smin(waist, smin(chest, shoulders, 0.08), 0.1);
  vec3 uq = vec3(abs(u.x), u.y, u.z);
  float upper = sdRoundCone(uq, vec3(0.205, 1.4, 0.0), vec3(0.245, 1.12, 0.03), 0.048, 0.04, hh);
  float fore = sdRoundCone(uq, vec3(0.245, 1.12, 0.03), vec3(0.262, 0.87, 0.075), 0.038, 0.03, hh);
  float hand = sdEll(uq - vec3(0.265, 0.8, 0.085), vec3(0.028, 0.06, 0.042));
  float arm = smin(upper, smin(fore, hand, 0.02), 0.025);
  float neck = sdCap(u, vec3(0.0, 1.43, -0.005), vec3(0.0, 1.5, -0.01), 0.043);
  d = smin(d, torso, 0.06);
  d = smin(d, arm, 0.035);
  d = smin(d, neck, 0.04);
  // head (its own rotation)
  vec3 hp = qinv(uHeadQ, p - uHead);
  float head = sdEll(hp, vec3(0.093, 0.125, 0.105));
  head = smin(head, sdEll(hp - vec3(0.0, -0.075, 0.025), vec3(0.068, 0.06, 0.07)), 0.05);
  d = smin(d, head, 0.035);
  return d;
}

float mapScene(vec3 p, bool withMasks){
  gMat = 0.0; gM = -1;
  float d = uStandIn > 0.5 && !gShade ? 1e3 : sdActor(p); gMat = 2.0;
  // the rack: a bar on two stands
  float bar = sdCap(p, uRackA, uRackB, 0.018);
  float st1 = sdCap(p, uRackA, vec3(uRackA.x, 8.0, uRackA.z), 0.005);
  float st2 = sdCap(p, uRackB, vec3(uRackB.x, 8.0, uRackB.z), 0.005);
  float rack = min(bar, min(st1, st2));
  if(rack < d){ d = rack; gMat = 3.0; }
  if(withMasks){
    for(int i = 0; i < ${NM}; i++){
      vec4 P = uMP[i];
      if(P.w <= 0.0) continue;
      float bs = length(p - P.xyz) - 0.3*P.w;
      if(bs > d) continue;
      vec3 lp = qinv(uMQ[i], p - P.xyz) / P.w;
      float dm = sdMask(lp, uME[i]) * P.w;
      if(dm < d){ d = dm; gMat = 4.0; gM = i; gL = lp; }
    }
  }
  return d;
}

float map(vec3 p){ return mapScene(p, true); }

vec3 calcN(vec3 p){
  vec2 k = vec2(1.0, -1.0); float e = 0.0006;
  return normalize(k.xyy*map(p + k.xyy*e) + k.yyx*map(p + k.yyx*e) + k.yxy*map(p + k.yxy*e) + k.xxx*map(p + k.xxx*e));
}

float spotAtt(vec3 p){
  vec3 l = normalize(p - uSpotPos);
  float c = dot(l, uSpotDir);
  float cone = smoothstep(uSpotCos, uSpotCos + 0.004, c);
  float dist = length(p - uSpotPos);
  return cone * uSpot * 20.0 / (dist*dist);
}

float spot2(vec3 p){
  vec3 l = normalize(p - uS2Pos);
  float cone = smoothstep(uS2Cos, uS2Cos + 0.05, dot(l, uS2Dir));
  float dist = length(p - uS2Pos);
  return cone * uS2 * 20.0 / (dist*dist);
}

float shadow(vec3 ro, vec3 rd, float maxT, int steps){
  float res = 1.0; float t = 0.02; gShade = true;
  for(int i = 0; i < 40; i++){
    if(i >= steps) break;
    float h = map(ro + rd*t);
    res = min(res, 10.0*h/t);
    t += clamp(h, 0.02, 0.4);
    if(res < 0.01 || t > maxT) break;
  }
  gShade = false;
  return clamp(res, 0.0, 1.0);
}

float lines(float f, float lit, float lo, float hi){
  float w = mix(lo, hi, lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.1;
  return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
}

// curtain folds: z offset as a function of x (and its derivative)
float fold(float x, float ph){ return 0.09*sin(x*6.0 + ph + 0.8*sin(x*2.1 + ph)) + 0.035*sin(x*15.0 + ph*2.0); }
float foldD(float x, float ph){ return 0.09*cos(x*6.0 + ph + 0.8*sin(x*2.1 + ph))*(6.0 + 0.8*2.1*cos(x*2.1 + ph)) + 0.035*15.0*cos(x*15.0 + ph*2.0); }

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  // ---- analytic architecture: nearest of floor, pit, back curtain, wings, borders
  float tA = 1e4; int kind = 0; float layer = 0.0;
  // stage floor (only on stage: z < apron), pit floor in front
  if(rd.y < -1e-4){
    float tf = -ro.y / rd.y; vec3 pf = ro + rd*tf;
    if(pf.z < ${STAGE.apronZ.toFixed(3)} && tf > 0.0){ tA = tf; kind = 1; }
    float tp = (-1.3 - ro.y) / rd.y; vec3 pp = ro + rd*tp;
    if(pp.z >= ${STAGE.apronZ.toFixed(3)} && tp > 0.0 && tp < tA){ tA = tp; kind = 6; }
  }
  // apron face (vertical, z = apron, y in [-1.3, 0])
  if(abs(rd.z) > 1e-4){
    float ta = (${STAGE.apronZ.toFixed(3)} - ro.z) / rd.z; vec3 pa = ro + rd*ta;
    if(ta > 0.0 && ta < tA && pa.y < 0.0 && pa.y > -1.3){ tA = ta; kind = 7; }
  }
  // back curtain
  if(rd.z < -1e-4){
    float tc = (${STAGE.backZ.toFixed(3)} - ro.z) / rd.z;
    if(tc > 0.0 && tc < tA){ tA = tc; kind = 2; }
  }
  // wing flats and borders (planes facing the audience)
  ${wingsGLSL()}
  float tmax = min(tA, 30.0);
  // ---- raymarch the actor, rack and masks
  float t = 0.05; float hit = -1.0;
  for(int i = 0; i < 140; i++){
    vec3 p = ro + rd*t;
    float d = map(p);
    if(d < 0.0004*t){ hit = t; break; }
    t += d*0.85;
    if(t > tmax) break;
  }
  bool archHit = hit < 0.0 && tA < 1e3;
  float tHit = hit > 0.0 ? hit : (archHit ? tA : 40.0);
  vec3 bone = vec3(0.93, 0.89, 0.82);
  vec3 cher = vec3(0.24, 0.48, 1.0);
  vec3 col = vec3(0.0);
  vec3 P = ro + rd*tHit;
  if(hit > 0.0 || archHit){
    vec3 n; float mat; int mi = -1; vec3 lp = P;
    if(hit > 0.0){ map(P); mat = gMat; mi = gM; lp = gL; n = calcN(P); }
    else if(kind == 1){ mat = 5.0; n = vec3(0.0, 1.0, 0.0); }
    else if(kind == 6){ mat = 6.0; n = vec3(0.0, 1.0, 0.0); }
    else if(kind == 7){ mat = 7.0; n = vec3(0.0, 0.0, 1.0); }
    else {
      mat = kind == 2 ? 1.0 : (kind == 3 ? 8.0 : 9.0);
      float ph = layer * 1.7;
      float dz = kind == 4 ? 0.0 : foldD(P.x, ph);
      n = normalize(vec3(-dz, 0.0, 1.0));
    }
    vec3 L = normalize(uSpotPos - P);
    float sa = spotAtt(P);
    float sh = (sa > 0.001 && mat < 4.5) ? shadow(P + n*0.004, L, length(uSpotPos - P), 18) : (sa > 0.001 ? shadow(P + n*0.004, L, length(uSpotPos - P), 10) : 0.0);
    float light = sa * sh;
    vec3 L2 = normalize(uS2Pos - P);
    float l2 = spot2(P) * clamp(dot(n, L2)*0.6 + 0.4, 0.0, 1.0);
    if(l2 > light){ L = normalize(mix(L2, L, light/(l2 + 1e-4))); }
    float dif = clamp(dot(n, L), 0.0, 1.0);
    float wrap = clamp(dot(n, L)*0.5 + 0.5, 0.0, 1.0);
    light += l2;
    // spill: the pool of light on the boards bounces faintly onto everything nearby
    float spill = uSpot * 0.35 / (1.0 + dot(P.xz, P.xz)*0.35) * (0.5 + 0.5*n.y*-1.0 + 0.5);
    vec3 v = -rd;
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    vec3 rimDir = normalize(vec3(0.3, 0.4, -1.0));
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5) * clamp(dot(n, rimDir)*0.5 + 0.5, 0.0, 1.0);
    if(mat < 1.5 || mat > 7.5){
      // velvet: dark, engraved fold lines, lit by the spill and the edge of the spot
      float ph = layer * 1.7;
      float f = P.x * 16.0 + 2.0*sin(P.x*6.0 + ph);
      if(mat > 8.5) f = P.y * 14.0 + P.x*1.2;       // borders: horizontal pleats
      // fold shading: the side of each fold facing the light carries the lines, the far side falls to black
      float foldLit = mat > 8.5 ? 0.7 : smoothstep(-0.2, 0.9, dot(n, normalize(vec3(0.35, 0.0, 1.0))) * 1.0 + n.x*0.6);
      // a dim work light from the flies keeps the folds legible; each flat's inner edge catches it as a bright line
      float house = uFill * (0.05 + 0.05*smoothstep(0.0, 5.0, P.y)) * exp(-max(0.0, -P.z - 1.0)*0.12);
      float vl = sa*sh*dif + 0.35*l2*dif;              // the rack light only grazes the velvet
      float lit = clamp((vl + spill*0.25 + house*2.0) * foldLit, 0.0, 1.0);
      float Ln = lines(f, lit, 0.04, 0.22);
      float depthFade = mat < 1.5 ? 0.6 : 1.0;
      col = vec3(0.004, 0.004, 0.006) + bone * Ln * (0.006 + 0.35*vl + 0.07*spill + house) * foldLit * foldLit * depthFade;
#ifdef STAGE_R4
      // lit velvet: a soft body of light on each fold's lit flank under the engraved lines, and the pile's sheen where
      // a fold turns away from the lens (velvet is brightest at a glancing angle)
      float pile = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.0);
      // only round the actor: the light is the spot's spill, so the drape falls back to the dark toward the wings
      float nearActor = exp(-pow(P.x/2.2, 2.0));
      col += bone * uVelvet.y * (vl + spill*0.5) * foldLit * depthFade * nearActor;
      col += (bone*0.8 + cher*0.2) * uVelvet.x * pile * (vl + spill*0.6) * depthFade * nearActor;
#endif
      if(mat > 7.5){
        
        // lit edges: the inner vertical edge of each leg and the bottom of each border
        float e = 0.0;
        if(abs(layer - 0.0) < 0.1){ e = max(e, (1.0 - smoothstep(0.0, 0.035, abs(abs(P.x) - 4.600))) * step(P.y, 5.300)); e = max(e, (1.0 - smoothstep(0.0, 0.03, abs(P.y - 5.300))) * step(4.600 - 0.2, 9.0)); }
        if(abs(layer - 1.0) < 0.1){ e = max(e, (1.0 - smoothstep(0.0, 0.035, abs(abs(P.x) - 3.350))) * step(P.y, 4.900)); e = max(e, (1.0 - smoothstep(0.0, 0.03, abs(P.y - 4.900))) * step(3.350 - 0.2, 9.0)); }
        if(abs(layer - 2.0) < 0.1){ e = max(e, (1.0 - smoothstep(0.0, 0.035, abs(abs(P.x) - 2.950))) * step(P.y, 4.550)); e = max(e, (1.0 - smoothstep(0.0, 0.03, abs(P.y - 4.550))) * step(2.950 - 0.2, 9.0)); }
        if(abs(layer - 3.0) < 0.1){ e = max(e, (1.0 - smoothstep(0.0, 0.035, abs(abs(P.x) - 2.550))) * step(P.y, 4.200)); e = max(e, (1.0 - smoothstep(0.0, 0.03, abs(P.y - 4.200))) * step(2.550 - 0.2, 9.0)); }
        col += bone * e * (0.1 + 0.25*spill) * exp(-max(0.0, -P.z)*0.08);

      }
      // the back curtain: a soft oval wash behind the actor
#ifdef STAGE_R4
      // the wash falls on cloth: brighter on each fold's lit flank, so the drape behind the actor has folds, not streaks
      if(mat < 1.5) col += bone * 0.035 * uVelvet.z * uFill * exp(-pow(P.x/2.6, 2.0) - pow((P.y - 2.2)/2.0, 2.0)) * (0.5 + 0.5*Ln) * (0.45 + 0.55*foldLit);
#else
      if(mat < 1.5) col += bone * 0.035 * uFill * exp(-pow(P.x/2.6, 2.0) - pow((P.y - 2.2)/2.0, 2.0)) * (0.5 + 0.5*Ln);
#endif
      col += cher * rim * 0.08 * uFill;
    } else if(mat < 2.5){
#ifdef STAGE_R4
      // the film's contour-line skin (the child's, the creature's): level lines that carry the light, bold where the
      // spot falls and fine in the shade, a dark blue body between them, and a cold rim that lifts the head and the
      // shoulders off the drape
      // the lines are drawn in each part's own frame (legs: the stage's; torso and arms: the lean about the hips; head: its
      // own turn), blended across the waist and the neck, so they stay on the body as he sways and never crawl over it
      vec3 ub = qinv(uBodyQ, P - HIPS) + HIPS;
      float wU = smoothstep(0.9, 1.04, P.y);
      float yb = mix(P.y, ub.y, wU);
      yb = mix(yb, qinv(uHeadQ, P - uHead).y + 1.585, smoothstep(1.47, 1.53, ub.y));
      vec3 q = vec3(mix(P.x, ub.x, wU), yb, mix(P.z, ub.z, wU));
      float f = (yb + 0.012*fbm3(q*6.0)) * uFig.x;
      float lit = clamp(pow(wrap, 2.0)*light*0.9 + 0.15*spill*wrap, 0.0, 1.0);
      float Ln = lines(f, lit, uFig.y, uFig.z);
      float occ = clamp(0.35 + 0.65*smoothstep(0.0, 1.2, P.y), 0.0, 1.0);
      vec3 body = vec3(0.004, 0.006, 0.012) + cher * 0.014 * uFill * (0.35 + 0.65*wrap);
      col = mix(body, bone * (0.05*uFill + 1.45*lit) * occ, Ln);
      vec3 h = normalize(L + v);
      col += bone * pow(clamp(dot(n, h), 0.0, 1.0), 40.0) * 0.5 * light * Ln;
      float top = clamp(n.y*0.6 + 0.5, 0.0, 1.0);
      col += (cher*0.7 + bone*0.3) * fres * top * uFigRim * (0.3*uFill + 0.5*uSpot);
      col += cher * rim * 0.4 * uFill + bone * rim * spill * 0.15;
#else
      // obsidian figure engraved with contour rings that follow the body
      vec3 q = P;
      float f = (q.y + 0.03*fbm3(q*9.0)) * 115.0;
      float lit = clamp(pow(dif, 1.4)*light*0.9, 0.0, 1.0);
      float Ln = lines(f, lit, 0.025, 0.46);
      float occ = clamp(0.35 + 0.65*smoothstep(0.0, 1.2, P.y), 0.0, 1.0);
      col = mix(vec3(0.005, 0.006, 0.009), bone * (0.02 + 1.35*lit) * occ, Ln);
      vec3 h = normalize(L + v);
      col += bone * pow(clamp(dot(n, h), 0.0, 1.0), 60.0) * 0.4 * light;
      col += cher * rim * 0.4 * uFill + bone * rim * spill * 0.15;
#endif
    } else if(mat < 3.5){
      col = vec3(0.02) + bone * 0.4 * pow(clamp(dot(reflect(-L, n), v), 0.0, 1.0), 20.0) * light + cher*rim*0.2*uFill;
    } else if(mat < 4.5){
      // porcelain: soft wrap light, clearcoat, painted accents, a flash as it lands
      vec4 E = uME[mi];
      float G = uMG[mi];
      vec3 alb = vec3(0.93, 0.91, 0.87);
      float ao = clamp(map(P + n*0.02)/0.02, 0.0, 1.0);
      vec3 base = alb * (0.018 + (0.12*wrap + 0.9*dif) * light) * (0.6 + 0.4*ao);
      base += alb * 0.08 * light * pow(max(1.0 - abs(dot(n, v)), 0.0), 2.0);
      vec3 h = normalize(L + v);
      base += vec3(1.0) * pow(clamp(dot(n, h), 0.0, 1.0), 110.0) * 1.4 * light;
      base += vec3(0.8, 0.85, 1.0) * fres * 0.08 * (light + 0.2*uFill);
#ifdef STAGE_R4
      // glaze: a broad soft highlight under the tight one, and the room on the glaze's edge
      base += vec3(1.0) * pow(clamp(dot(n, h), 0.0, 1.0), 22.0) * uGlaze * light;
      base += vec3(0.85, 0.9, 1.0) * fres * uGlaze * 0.5 * (light + 0.35*uFill);
#endif
      vec2 q = vec2(abs(lp.x) - 0.043, lp.y - 0.03);
      float eyeD = abs(length(q / vec2(0.028, 0.02)) - 1.0);
      float paint = (1.0 - smoothstep(0.0, 0.12, eyeD)) * 0.7;
      if(E.w > 2.5 && E.w < 3.5){
        float dots = min(length((lp.xy - vec2(-0.035, 0.03)) / vec2(0.011, 0.016)), length((lp.xy - vec2(0.035, 0.03)) / vec2(0.011, 0.016)));
        vec2 sc = lp.xy - vec2(0.0, 0.01);
        float sm = abs(length(sc) - 0.055);
        float smile = (1.0 - smoothstep(0.004, 0.0065, sm)) * step(sc.y, -0.022) * step(abs(sc.x), 0.05);
        paint = max(1.0 - smoothstep(0.9, 1.05, dots), smile);
      }
      base = mix(base, vec3(0.015), paint * step(0.06, lp.z));
      // the click of light: a rim flash racing around the edge, and a glow across the face
      base += bone * G * (0.6*fres*8.0 + 0.35);
      col = base + cher * rim * 0.25 * uFill;
    } else if(mat < 5.5){
      // stage boards: planks running back into the dark, engraved grain, the pool of light
      float seam = lines(P.x * 4.2, 0.0, 0.035, 0.035);
      float ends = lines(P.z * 0.45 + floor(P.x * 4.2)*0.37, 0.0, 0.02, 0.02);
      float grain = lines(P.x * 55.0 + 2.0*fbm3(vec3(P.x*4.2, P.z*0.6, 0.0)), clamp(light*0.5, 0.0, 1.0), 0.03, 0.45);
      float lit = clamp(light * 0.7, 0.0, 1.0);
      float far = exp(-max(0.0, -P.z - 1.0) * 0.18);
      col = vec3(0.004, 0.004, 0.005) + bone * (grain * (0.012 + 0.8*lit) * (1.0 - seam)) * far + bone * lit * 0.12;
      col += bone * 0.05 * spill * (1.0 - seam) * far;
      col *= 1.0 - 0.8*max(seam, ends*0.6);
      col += bone * (0.004 + 0.03*grain) * uFill * far * (1.0 - seam);
#ifdef STAGE_R4
      // worn varnish: the spot's soft highlight along the planks toward the lens, and the pool's bounce on the boards round it
      vec3 hb = normalize(L + v);
      col += bone * uBoards * pow(clamp(dot(n, hb), 0.0, 1.0), 26.0) * light * (1.0 - seam) * (0.35 + 0.65*grain) * far;
      col += bone * uBoards * 0.08 * spill * (1.0 - seam) * far;
#endif
    } else if(mat < 6.5){
      col = vec3(0.001);      // the pit
    } else {
      // apron face: dark lip with a thin lit edge at the top
      col = vec3(0.004) + bone * smoothstep(-0.025, 0.0, P.y) * (0.12 + 0.5*spill) + bone * 0.01 * uFill * lines(P.x*6.0, 0.0, 0.05, 0.05);
    }
  }
  // ---- volumetric spotlight inside the cone (analytic entry/exit), with shadow shafts
  {
    vec3 co = ro - uSpotPos;
    float cc = uSpotCos*uSpotCos;
    float dv = dot(rd, uSpotDir), cv = dot(co, uSpotDir);
    float A = dv*dv - cc, B = 2.0*(dv*cv - dot(rd, co)*cc), Cq = cv*cv - dot(co, co)*cc;
    float disc = B*B - 4.0*A*Cq;
    float t0 = 0.0, t1 = -1.0;
    if(disc > 0.0){
      float sq = sqrt(disc);
      float ta = (-B - sq)/(2.0*A), tb = (-B + sq)/(2.0*A);
      if(ta > tb){ float tt = ta; ta = tb; tb = tt; }
      bool inA = dot(co + rd*ta, uSpotDir) > 0.0, inB = dot(co + rd*tb, uSpotDir) > 0.0;
      bool inside0 = cv > 0.0 && cv*cv > dot(co, co)*cc;
      if(inside0){ t0 = 0.0; t1 = (inA && ta > 0.0) ? ta : ((inB && tb > 0.0) ? tb : 40.0); }
      else if(inA && inB){ t0 = ta; t1 = tb; }
      else if(inA){ t0 = ta; t1 = 40.0; }
      else if(inB){ t0 = tb; t1 = 40.0; }
    }
    t0 = max(t0, 0.0); t1 = min(t1, tHit);
    if(t1 > t0 && uSpot > 0.001){
      const int NS = 12;
      float dt = (t1 - t0) / float(NS);
      float jitter = hash13(vec3(gl_FragCoord.xy, uTime*60.0));
      float acc = 0.0;
      for(int i = 0; i < NS; i++){
        float s = t0 + (float(i) + jitter) * dt;
        vec3 q = ro + rd*s;
        float a = spotAtt(q);
        if(a < 0.002) continue;
        // rolling haze, streaky along the beam, thicker low where it pools
        float fb = fbm3(vec3(q.x*2.6, q.y*0.55 - uTime*0.1, q.z*2.6) + vec3(0.0, 0.0, uTime*0.05));
        float dens = uHaze * (0.07 + 2.6*pow(smoothstep(0.3, 0.85, fb), 2.0)) * (1.0 + 0.8*exp(-q.y*0.9));
        float shv = shadow(q, normalize(uSpotPos - q), length(uSpotPos - q), 6);
        acc += a * dens * shv * dt;
      }
#ifdef STAGE_R4
      col += bone * acc * 0.05 * uHazeGain;
#else
      col += bone * acc * 0.05;
#endif
    }
  }
  gl_FragColor = vec4(col, 1.0);
  vec4 clip = uPV * vec4(P, 1.0);
  gl_FragDepth = (hit > 0.0 || archHit) ? clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999) : 0.99999;
}
`;

function wingsGLSL() {
  // each layer: a flat at z facing +z covering |x| > xin (legs), and a border above y > yb
  return STAGE.wings
    .map(
      (w, i) => `
  if(abs(rd.z) > 1e-4){
    float tw = (${w.z.toFixed(3)} - ro.z) / rd.z;
    if(tw > 0.0 && tw < tA){
      vec3 pw = ro + rd*tw;
      float fz = fold(pw.x, ${(i * 1.7).toFixed(3)});
      if(abs(pw.x) > ${w.xin.toFixed(3)} + fz*0.3 && abs(pw.x) < 9.0 && pw.y > -0.2 && pw.y < 8.0){ tA = tw; kind = 3; layer = ${i.toFixed(1)}; }
      else if(pw.y > ${w.yb.toFixed(3)} + 0.08*sin(pw.x*3.0 + ${i.toFixed(1)}) && pw.y < 8.0 && abs(pw.x) < 9.0){ tA = tw; kind = 4; layer = ${i.toFixed(1)}; }
    }
  }`,
    )
    .join('\n');
}

const FRAG_FINAL = FRAG;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/**
 * The stage in the film's own contour-line material (sweep 10 round 4). Passing one to `new Theatre(look)` compiles the
 * shader's STAGE_R4 branches; with none the shader is exactly the earlier one.
 */
export interface StageLook {
  /** the figure's level lines per unit of height (he is about 1.9 tall), and their weight (0..1 of the spacing) unlit / lit */
  figLines: number;
  figThin: number;
  figBold: number;
  /** the cold rim on the figure's head and shoulders */
  figRim: number;
  /** velvet: the pile's sheen at a glancing angle, the soft body of light on a fold's lit flank, the wash behind the actor (x the old) */
  velvetSheen: number;
  velvetBody: number;
  velvetWash: number;
  /** the beam's haze (x the old) */
  hazeGain: number;
  /** the boards' varnish highlight and the pool's bounce on them */
  boards: number;
  /** the masks' glaze */
  glaze: number;
}

export class Theatre {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(look: StageLook | null = null) {
    const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_FINAL,
      uniforms: {
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uHead: { value: new THREE.Vector3(0, 1.58, 0) },
        uHeadQ: { value: new THREE.Vector4(0, 0, 0, 1) },
        uBodyQ: { value: new THREE.Vector4(0, 0, 0, 1) },
        uMP: { value: v4(NM) },
        uMQ: { value: v4(NM) },
        uME: { value: v4(NM) },
        uMG: { value: new Array(NM).fill(0) },
        uRackA: { value: new THREE.Vector3() },
        uRackB: { value: new THREE.Vector3() },
        uSpotPos: { value: new THREE.Vector3(0, 6, 1) },
        uSpotDir: { value: new THREE.Vector3(0, -1, 0) },
        uSpotCos: { value: Math.cos(0.22) },
        uSpot: { value: 1 },
        uHaze: { value: 1 },
        uFill: { value: 1 },
        uTime: { value: 0 },
        uStandIn: { value: 0 },
        uS2Pos: { value: new THREE.Vector3(2, 4, 3) },
        uS2Dir: { value: new THREE.Vector3(0, -1, 0) },
        uS2Cos: { value: Math.cos(0.4) },
        uS2: { value: 0 },
      },
      depthTest: true,
      depthWrite: true,
    });
    if (look) {
      this.mat.defines = { STAGE_R4: '' };
      Object.assign(this.mat.uniforms, {
        uFig: { value: new THREE.Vector3(look.figLines, look.figThin, look.figBold) },
        uFigRim: { value: look.figRim },
        uVelvet: { value: new THREE.Vector3(look.velvetSheen, look.velvetBody, look.velvetWash) },
        uHazeGain: { value: look.hazeGain },
        uBoards: { value: look.boards },
        uGlaze: { value: look.glaze },
      });
    }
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

  update(P: TheatreParams) {
    const u = this.mat.uniforms;
    u.uHead.value.copy(P.head);
    u.uHeadQ.value.set(P.headQuat.x, P.headQuat.y, P.headQuat.z, P.headQuat.w);
    u.uBodyQ.value.set(P.bodyQuat.x, P.bodyQuat.y, P.bodyQuat.z, P.bodyQuat.w);
    for (let i = 0; i < NM; i++) {
      const m = P.masks[i];
      if (!m) {
        u.uMP.value[i].set(0, 0, 0, 0);
        u.uMG.value[i] = 0;
        continue;
      }
      u.uMP.value[i].set(m.pos.x, m.pos.y, m.pos.z, m.scale);
      u.uMQ.value[i].set(m.quat.x, m.quat.y, m.quat.z, m.quat.w);
      u.uME.value[i].copy(m.expr);
      u.uMG.value[i] = m.glow;
    }
    u.uRackA.value.copy(P.rackA);
    u.uRackB.value.copy(P.rackB);
    u.uSpotPos.value.copy(P.spotPos);
    u.uSpotDir.value.copy(P.spotTarget).sub(P.spotPos).normalize();
    u.uSpotCos.value = P.spotCos;
    u.uSpot.value = P.spot;
    u.uS2Pos.value.copy(P.s2Pos);
    u.uS2Dir.value.copy(P.s2Target).sub(P.s2Pos).normalize();
    u.uS2Cos.value = P.s2Cos;
    u.uS2.value = P.s2;
    u.uHaze.value = P.haze;
    u.uFill.value = P.fill;
    u.uTime.value = P.t;
    u.uStandIn.value = P.standIn ?? 0;
  }
}
