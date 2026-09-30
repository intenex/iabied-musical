import * as THREE from 'three';
import { NOISE, SDF } from '../glsl/common.glsl.ts';

/**
 * THE THEATRE: a raymarched stage. One spotlight in haze (volumetric, with
 * the masks and the actor casting shafts of shadow through it), a heavy
 * curtain, engraved boards, an actor (an obsidian mannequin engraved with
 * bone contour lines) and carved porcelain masks: a shell with a nose ridge,
 * brows and cheeks, eye holes and a mouth cut through it, each with its own
 * expression (the drunk, the fool, the king, the smiley...).
 *
 * Masks are posed from JS (position, rotation, expression) so they can hang
 * on the rack, swing, and fly to the actor's face. Writes gl_FragDepth.
 */

export const NM = 6;

export interface MaskPose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  /** x mouth curve (+ smile / - frown), y eye openness, z brow tilt, w kind (0 plain,1 king crown,2 fool points,3 smiley painted, 4 drunk) */
  expr: THREE.Vector4;
  scale: number;
  /** 0..1 hot highlight (HUD focus) */
  glow: number;
}

export interface TheatreParams {
  head: THREE.Vector3;
  headQuat: THREE.Quaternion;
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
}

const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform vec3 uHead; uniform vec4 uHeadQ;
uniform vec4 uMP[${NM}]; uniform vec4 uMQ[${NM}]; uniform vec4 uME[${NM}];
uniform vec3 uRackA, uRackB, uSpotPos, uSpotDir;
uniform float uSpotCos, uSpot, uHaze, uFill, uTime;
uniform vec3 uS2Pos, uS2Dir; uniform float uS2Cos, uS2;
varying vec2 vUv;
${NOISE}
${SDF}

float sdEll(vec3 p, vec3 r){ float k0 = length(p/r); float k1 = length(p/(r*r)); return k0*(k0 - 1.0)/max(k1, 1e-5); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
vec3 qinv(vec4 q, vec3 v){ return qrot(vec4(-q.xyz, q.w), v); }

int gM; float gMat; vec3 gL;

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

float mapScene(vec3 p, bool withMasks){
  gMat = 0.0; gM = -1;
  float d = 1e9;
  // actor: an obsidian mannequin
  vec3 hp = qinv(uHeadQ, p - uHead);
  float head = sdEll(hp, vec3(0.093, 0.125, 0.105));
  head = smin(head, sdEll(hp - vec3(0.0, -0.075, 0.025), vec3(0.068, 0.06, 0.07)), 0.05);
  float neck = sdCap(hp, vec3(0.0, -0.1, -0.01), vec3(0.0, -0.24, -0.015), 0.045);
  float body = smin(head, neck, 0.04);
  vec3 bp = p - (uHead + vec3(0.0, -0.33, -0.02));
  float shoulders = sdEll(bp, vec3(0.25, 0.085, 0.12));
  float chest = sdEll(bp - vec3(0.0, -0.16, 0.01), vec3(0.2, 0.2, 0.115));
  float bust = smin(shoulders, chest, 0.1);
  bust = max(bust, -(bp.y + 0.3));          // flat cut base of the bust
  body = smin(body, bust, 0.06);
  float pole = sdCap(p, uHead + vec3(0.0, -0.62, -0.02), vec3(uHead.x, 0.0, uHead.z - 0.02), 0.022);
  body = min(body, pole);
  if(body < d){ d = body; gMat = 2.0; }
  // the rack: a bar on two stands, strings to the masks
  float bar = sdCap(p, uRackA, uRackB, 0.018);
  float st1 = sdCap(p, uRackA, vec3(uRackA.x, 0.0, uRackA.z), 0.02);
  float st2 = sdCap(p, uRackB, vec3(uRackB.x, 0.0, uRackB.z), 0.02);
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
  float res = 1.0; float t = 0.02;
  for(int i = 0; i < 40; i++){
    if(i >= steps) break;
    float h = map(ro + rd*t);
    res = min(res, 10.0*h/t);
    t += clamp(h, 0.02, 0.4);
    if(res < 0.01 || t > maxT) break;
  }
  return clamp(res, 0.0, 1.0);
}

float lines(float f, float lit, float lo, float hi){
  float w = mix(lo, hi, lit);
  float x = abs(fract(f) - 0.5);
  float aa = fwidth(f) * 1.1;
  return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
}

void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 ro = uCamPos; vec3 rd = normalize(wp.xyz - ro);
  // floor and curtain (analytic) bound the march
  float tFloor = rd.y < -1e-4 ? -ro.y / rd.y : 1e4;
  float tCurt = rd.z < -1e-4 ? (-2.6 - ro.z) / rd.z : 1e4;
  float tmax = min(min(tFloor, tCurt), 30.0);
  float t = 0.05; float hit = -1.0;
  for(int i = 0; i < 140; i++){
    vec3 p = ro + rd*t;
    float d = map(p);
    if(d < 0.0004*t){ hit = t; break; }
    t += d*0.85;
    if(t > tmax) break;
  }
  bool floorHit = hit < 0.0 && tFloor < 1e3 && tFloor <= tCurt;
  bool curtHit = hit < 0.0 && !floorHit && tCurt < 1e3;
  float tHit = hit > 0.0 ? hit : (floorHit ? tFloor : (curtHit ? tCurt : 40.0));
  vec3 bone = vec3(0.93, 0.89, 0.82);
  vec3 cher = vec3(0.24, 0.48, 1.0);
  vec3 col = vec3(0.0);
  vec3 P = ro + rd*tHit;
  if(hit > 0.0 || floorHit || curtHit){
    vec3 n; float mat; int mi; vec3 lp;
    if(hit > 0.0){ map(P); mat = gMat; mi = gM; lp = gL; n = calcN(P); }
    else if(floorHit){ mat = 5.0; mi = -1; n = vec3(0.0, 1.0, 0.0); lp = P; }
    else {
      mat = 1.0; mi = -1; lp = P;
      // folds: z offset(x) -> normal
      float dz = 0.09*7.0*cos(P.x*7.0 + 0.8*sin(P.x*2.3))*(1.0 + 0.8*2.3*cos(P.x*2.3)) + 0.04*17.0*cos(P.x*17.0 + P.y*0.5);
      n = normalize(vec3(-dz, 0.0, 1.0));
    }
    vec3 L = normalize(uSpotPos - P);
    float sa = spotAtt(P);
    float sh = sa > 0.001 ? shadow(P + n*0.004, L, length(uSpotPos - P), 18) : 0.0;
    float dif = clamp(dot(n, L), 0.0, 1.0);
    float wrap = clamp(dot(n, L)*0.5 + 0.5, 0.0, 1.0);
    float light = sa * sh;
    // the rack light (soft, no shadows)
    vec3 L2 = normalize(uS2Pos - P);
    float l2 = spot2(P) * clamp(dot(n, L2)*0.6 + 0.4, 0.0, 1.0);
    if(l2 > light){ L = normalize(mix(L2, L, light/(l2 + 1e-4))); }
    dif = clamp(dot(n, L), 0.0, 1.0);
    wrap = clamp(dot(n, L)*0.5 + 0.5, 0.0, 1.0);
    light += l2;
    vec3 v = -rd;
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
    vec3 rimDir = normalize(vec3(0.3, 0.4, -1.0));
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5) * clamp(dot(n, rimDir)*0.5 + 0.5, 0.0, 1.0);
    if(mat < 1.5){
      // curtain: heavy dark velvet with engraved fold lines
      float f = P.x * 34.0 + 3.0*sin(P.x*7.0);
      float Ln = lines(f, clamp(dif*light, 0.0, 1.0), 0.05, 0.4);
      col = vec3(0.006, 0.006, 0.008) + bone * Ln * (0.02 + 0.5*dif*light) + bone*0.01*uFill;
    } else if(mat < 2.5){
      // obsidian mannequin engraved with contour lines
      vec3 q = P - uHead;
      float f = (q.y + 0.12*q.x + 0.035*fbm3(q*9.0)) * 120.0;
      float lit = clamp(dif*light*0.8, 0.0, 1.0);
      float Ln = lines(f, lit, 0.03, 0.42);
      col = mix(vec3(0.006, 0.007, 0.01), bone * (0.03 + 1.3*lit), Ln);
      vec3 h = normalize(L + v);
      col += bone * pow(clamp(dot(n, h), 0.0, 1.0), 60.0) * 0.4 * light;
      col += cher * rim * 0.35 * uFill;
    } else if(mat < 3.5){
      // brass-dark rack
      col = vec3(0.02) + bone * 0.4 * pow(clamp(dot(reflect(-L, n), v), 0.0, 1.0), 20.0) * light + cher*rim*0.2*uFill;
    } else if(mat < 4.5){
      // porcelain: soft wrap light, clearcoat, painted accents
      vec4 E = uME[mi];
      vec3 alb = vec3(0.93, 0.91, 0.87);
      float ao = clamp(map(P + n*0.02)/0.02, 0.0, 1.0);
      vec3 base = alb * (0.018 + (0.12*wrap + 0.9*dif) * light) * (0.6 + 0.4*ao);
      // subsurface: light bleeding through the thin shell edges
      base += alb * 0.08 * light * pow(1.0 - abs(dot(n, v)), 2.0);
      vec3 h = normalize(L + v);
      base += vec3(1.0) * pow(clamp(dot(n, h), 0.0, 1.0), 110.0) * 1.4 * light;
      base += vec3(0.8, 0.85, 1.0) * fres * 0.08 * (light + 0.2*uFill);
      // painted eye rims and lips: thin dark lines near the cut edges
      vec2 q = vec2(abs(lp.x) - 0.043, lp.y - 0.03);
      float eyeD = abs(length(q / vec2(0.028, 0.02)) - 1.0);
      float paint = (1.0 - smoothstep(0.0, 0.12, eyeD)) * 0.7;
      if(E.w > 2.5 && E.w < 3.5){
        // the smiley: painted dots and a smile over a smooth face
        float dots = min(length((lp.xy - vec2(-0.035, 0.03)) / vec2(0.011, 0.016)), length((lp.xy - vec2(0.035, 0.03)) / vec2(0.011, 0.016)));
        vec2 sc = lp.xy - vec2(0.0, 0.01);
        float sm = abs(length(sc) - 0.055);
        float smile = (1.0 - smoothstep(0.004, 0.0065, sm)) * step(sc.y, -0.022) * step(abs(sc.x), 0.05);
        paint = max(1.0 - smoothstep(0.9, 1.05, dots), smile);
      }
      base = mix(base, vec3(0.015), paint * step(0.06, lp.z));
      col = base + cher * rim * 0.25 * uFill + cher * uMP[mi].w * 0.0;
    } else {
      // stage boards: engraved seams and grain, a pool of light
      float seam = lines(P.x * 5.5, 0.0, 0.04, 0.04);
      float grain = lines(P.z * 28.0 + 3.0*fbm3(vec3(P.x*5.5, P.z*0.8, 0.0)), clamp(light*0.5, 0.0, 1.0), 0.04, 0.5);
      float lit = clamp(light * 0.7, 0.0, 1.0);
      col = vec3(0.005, 0.005, 0.006) + bone * (grain * (0.01 + 0.8*lit) * (1.0 - seam)) + bone * lit * 0.12;
      col *= 1.0 - 0.8*seam;
      col += bone * 0.004 * uFill;
    }
  }
  // volumetric spotlight: integrate the haze only inside the cone (analytic entry/exit), with shadows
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
      // keep the forward nappe only
      bool inA = dot(co + rd*ta, uSpotDir) > 0.0, inB = dot(co + rd*tb, uSpotDir) > 0.0;
      bool inside0 = cv > 0.0 && cv*cv > dot(co, co)*cc;
      if(inside0){ t0 = 0.0; t1 = (inA && ta > 0.0) ? ta : ((inB && tb > 0.0) ? tb : 40.0); }
      else if(inA && inB){ t0 = ta; t1 = tb; }
      else if(inA){ t0 = ta; t1 = 40.0; }
      else if(inB){ t0 = tb; t1 = 40.0; }
    }
    t0 = max(t0, 0.0); t1 = min(t1, tHit);
    if(t1 > t0 && uSpot > 0.001){
      const int NS = 11;
      float dt = (t1 - t0) / float(NS);
      float jitter = hash13(vec3(gl_FragCoord.xy, uTime*60.0));
      float acc = 0.0;
      for(int i = 0; i < NS; i++){
        float s = t0 + (float(i) + jitter) * dt;
        vec3 q = ro + rd*s;
        float a = spotAtt(q);
        if(a < 0.002) continue;
        // streaky haze: slow rolling fbm, stretched along the beam
        float dens = uHaze * pow(fbm3(vec3(q.x*2.2, q.y*0.6 - uTime*0.08, q.z*2.2) + vec3(0.0, 0.0, uTime*0.04)), 2.0) * 2.2;
        float shv = shadow(q, normalize(uSpotPos - q), length(uSpotPos - q), 6);
        acc += a * dens * shv * dt;
      }
      col += bone * acc * 0.045;
    }
  }
  gl_FragColor = vec4(col, 1.0);
  vec4 clip = uPV * vec4(P, 1.0);
  gl_FragDepth = (hit > 0.0 || floorHit || curtHit) ? clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999) : 0.99999;
}
`;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Theatre {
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
        uHead: { value: new THREE.Vector3(0, 1.55, 0) },
        uHeadQ: { value: new THREE.Vector4(0, 0, 0, 1) },
        uMP: { value: v4(NM) },
        uMQ: { value: v4(NM) },
        uME: { value: v4(NM) },
        uRackA: { value: new THREE.Vector3() },
        uRackB: { value: new THREE.Vector3() },
        uSpotPos: { value: new THREE.Vector3(0, 6, 1) },
        uSpotDir: { value: new THREE.Vector3(0, -1, 0) },
        uSpotCos: { value: Math.cos(0.22) },
        uSpot: { value: 1 },
        uHaze: { value: 1 },
        uFill: { value: 1 },
        uTime: { value: 0 },
        uS2Pos: { value: new THREE.Vector3(2, 4, 3) },
        uS2Dir: { value: new THREE.Vector3(0, -1, 0) },
        uS2Cos: { value: Math.cos(0.4) },
        uS2: { value: 0 },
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

  update(P: TheatreParams) {
    const u = this.mat.uniforms;
    u.uHead.value.copy(P.head);
    u.uHeadQ.value.set(P.headQuat.x, P.headQuat.y, P.headQuat.z, P.headQuat.w);
    for (let i = 0; i < NM; i++) {
      const m = P.masks[i];
      if (!m) {
        u.uMP.value[i].set(0, 0, 0, 0);
        continue;
      }
      u.uMP.value[i].set(m.pos.x, m.pos.y, m.pos.z, m.scale);
      u.uMQ.value[i].set(m.quat.x, m.quat.y, m.quat.z, m.quat.w);
      u.uME.value[i].copy(m.expr);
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
  }
}
