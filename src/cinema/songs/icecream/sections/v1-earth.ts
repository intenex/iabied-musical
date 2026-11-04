import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { earthTexture, llDir } from '../../../heroes/planet.ts';

/**
 * EARTH, A MILLION YEARS AGO (verse 1, builder B): the sunlit Earth from orbit
 * in true colour, as a candy-commercial beauty shot (not No. 01's engraved
 * night side). It reuses No. 01's hand-traced coastline map (heroes/planet.ts:
 * coast distance field + relief), so the continents are ours.
 *
 *   - land by climate: rainforest green on the equator, ochre deserts in the
 *     subtropics, savanna, dark boreal green, white ice caps (bigger: an ice age);
 *   - deep blue ocean with turquoise shelves, a sun glint;
 *   - a cloud shell with parallax, an atmosphere rim (Rayleigh blue, a warm
 *     band at the terminator);
 *   - NO city lights: the night side is black, except ONE tiny campfire (the
 *     hominids the aliens are watching) on the dusk line in East Africa.
 *
 * A full-screen quad (analytic sphere) that writes gl_FragDepth, so meshes
 * (the saucer) composite in front and everything takes the lens.
 *
 *   const e = new DayEarth(cin.lensUniforms); group.add(e.mesh)
 *   e.update({ center, radius, q, sun (planet frame), t, fire (0..1), cloud, vis, city (0..1: today's lights) })
 *   e.world(dir, h)    world point of a planet-frame direction at altitude h (radii)
 *   FIRE_LL            the campfire's lon/lat (Olduvai-ish, East Africa)
 */

/** the campfire's longitude / latitude (degrees): East Africa's Rift, ~1 million years ago home to Homo erectus */
export const FIRE_LL = { lon: 35.4, lat: -3.0 };

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV; uniform mat4 uBaseInvPV;
uniform vec3 uC; uniform float uR; uniform mat3 uQi;
uniform float uTime, uCloud, uVis, uStars, uAtmo, uFire, uCity;
uniform vec3 uSun; uniform vec3 uFireDir;
varying vec2 vUv;
${NOISE}
const float PI = 3.14159265;
const float RA = 1.03;
const float RC = 1.008;
vec2 llUV(vec3 p){ return vec2(atan(p.x, p.z) / (2.0*PI) + 0.5, 0.5 - asin(clamp(p.y, -1.0, 1.0)) / PI); }
float cloudCov(vec3 p){
  vec3 q = p * 2.6 + vec3(uTime * 0.004, 0.0, -uTime * 0.003);
  vec3 w = vec3(fbm3(q*1.3 + 1.7), fbm3(q*1.3 + 9.2), fbm3(q*1.3 + 4.4));
  float n = fbm3(q*1.7 + 2.4*w);
  float lat = p.y;
  float wet = 0.2*exp(-pow(lat/0.12, 2.0)) + 0.18*exp(-pow((abs(lat) - 0.8)/0.14, 2.0)) - 0.14*exp(-pow((abs(lat) - 0.4)/0.12, 2.0));
  float fine = vnoise(q*11.0) * 0.12 + vnoise(q*27.0) * 0.06;
  return smoothstep(0.58 - wet, 0.8 - wet*0.5, n + fine) * uCloud;
}
vec3 starField(vec3 d){
  vec3 col = vec3(0.0);
  for(int L=0; L<2; L++){
    float S = L == 0 ? 170.0 : 430.0;
    vec3 q = d * S; vec3 id = floor(q);
    float h = hash13(id + float(L)*17.0);
    vec3 f = fract(q) - 0.5 - (vec3(hash13(id+1.3), hash13(id+2.7), hash13(id+5.1)) - 0.5)*0.7;
    float s = smoothstep(0.11, 0.0, length(f)) * step(L == 0 ? 0.972 : 0.955, h);
    vec3 tint = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.88, 0.92), fract(h*37.1));
    col += tint * s * (0.25 + 2.4*pow(fract(h*91.7), 3.0)) * (L == 0 ? 1.0 : 0.45);
  }
  return col * uStars;
}
void main(){
  vec2 ndc = vUv*2.0 - 1.0;
  vec4 wp = uInvPV * vec4(ndc, 1.0, 1.0); wp /= wp.w;
  vec3 rdW = normalize(wp.xyz - uCamPos);
  vec3 o = uQi * (uCamPos - uC) / uR;
  vec3 d = uQi * rdW;
  float b = dot(o, d);
  float c = dot(o, o) - 1.0;
  float disc = b*b - c;
  float tHit = disc > 0.0 ? -b - sqrt(disc) : -1.0;
  vec4 bp = uBaseInvPV * vec4(ndc, 1.0, 1.0); bp /= bp.w;
  vec4 bo = uBaseInvPV * vec4(ndc, -1.0, 1.0); bo /= bo.w;
  vec3 sky = starField(normalize(bp.xyz - bo.xyz));
  float ca = dot(o, o) - RA*RA;
  float da = b*b - ca;
  vec3 col = sky;
  float depthT = -1.0;
  vec3 hitW = vec3(0.0);
  vec3 S = normalize(uSun);
  if(tHit > 0.0){
    vec3 p = normalize(o + d*tHit);
    vec3 V = -d;
    float fw = length(fwidth(p)) + 1e-6;
    vec3 wv = vec3(vnoise(p*7.0), vnoise(p*7.0 + 5.2), vnoise(p*7.0 + 9.7)) - 0.5;
    wv += (vec3(vnoise(p*31.0 + 3.1), vnoise(p*31.0 + 8.4), vnoise(p*31.0 + 1.9)) - 0.5) * 0.35;
    vec3 pw = normalize(p + wv * 0.014);
    vec4 m = texture2D(uMap, llUV(pw));
    float sdf = (m.r - 0.5) * 8.0 + (vnoise(p*90.0) - 0.5) * 0.12;
    float aaDeg = fw * 57.3;
    float land = smoothstep(-aaDeg, aaDeg, sdf);
    float e = m.b + land*((fbm3(p*16.0) - 0.5)*0.2 + (vnoise(p*60.0) - 0.5)*0.06);
    // relief normal
    vec3 dpx = dFdx(p), dpy = dFdy(p);
    float dex = dFdx(e), dey = dFdy(e);
    vec3 r1 = cross(dpy, p), r2 = cross(p, dpx);
    float det = dot(dpx, r1);
    vec3 grad = (dex*r1 + dey*r2) / (abs(det) > 1e-14 ? det : 1e-14);
    grad = grad / max(1.0, length(grad) * 0.35);
    vec3 N = normalize(p - grad * 0.03 * land);
    float lat = abs(p.y);
    // climate by latitude, broken up with noise
    float n1 = fbm3(p*6.0 + 3.0);
    float n2 = fbm3(p*14.0 + 9.0);
    vec3 rain = vec3(0.07, 0.2, 0.06);
    vec3 savanna = vec3(0.36, 0.34, 0.14);
    vec3 desert = vec3(0.74, 0.55, 0.3);
    vec3 temperate = vec3(0.14, 0.24, 0.09);
    vec3 boreal = vec3(0.06, 0.13, 0.08);
    vec3 tundra = vec3(0.36, 0.34, 0.3);
    vec3 ice = vec3(0.92, 0.95, 1.0);
    float l = lat + (n1 - 0.5) * 0.18;
    vec3 lc = rain;
    lc = mix(lc, savanna, smoothstep(0.1, 0.2, l));
    lc = mix(lc, desert, smoothstep(0.24, 0.32, l) * (1.0 - smoothstep(0.46, 0.56, l)) * smoothstep(0.35, 0.6, n2 + 0.15));
    lc = mix(lc, temperate, smoothstep(0.5, 0.62, l));
    lc = mix(lc, boreal, smoothstep(0.7, 0.8, l));
    lc = mix(lc, tundra, smoothstep(0.82, 0.88, l));
    lc = mix(lc, ice, smoothstep(0.86, 0.92, l + (n2 - 0.5)*0.1));
    // mountains: rock, snow on the peaks
    lc = mix(lc, vec3(0.4, 0.34, 0.28), smoothstep(0.35, 0.6, e));
    lc = mix(lc, vec3(0.95), smoothstep(0.62, 0.78, e));
    lc *= 0.85 + 0.3*vnoise(p*120.0);
    // ocean: deep blue, turquoise on the shelves, sea ice at the poles
    float off = max(0.0, -sdf);
    vec3 oc = mix(vec3(0.02, 0.18, 0.32), vec3(0.004, 0.03, 0.11), smoothstep(0.0, 2.2, off));
    oc = mix(oc, ice*0.9, smoothstep(0.82, 0.9, lat + (n1-0.5)*0.05));
    float dif = clamp(dot(N, S), 0.0, 1.0);
    float term = smoothstep(-0.12, 0.08, dot(p, S));
    // a warm band where the sun sets
    vec3 sunT = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.3, dot(p, S)));
    vec3 landLit = lc * (dif * 1.2 + 0.004) * sunT;
    vec3 R = reflect(-V, normalize(p + (vec3(vnoise(p*80.0+uTime*0.05), vnoise(p*80.0+7.0), vnoise(p*80.0+13.0))-0.5)*0.03));
    vec3 ocLit = oc * (dif * 1.1 + 0.003) * sunT + sunT * pow(max(dot(R, S), 0.0), 180.0) * 2.5 * term + vec3(0.6,0.75,1.0) * pow(max(dot(R, S), 0.0), 18.0) * 0.06 * term;
    vec3 surf = mix(ocLit, landLit, land);
    // clouds on their own shell (parallax at the limb)
    float bc = dot(o, d); float cc = dot(o, o) - RC*RC; float dc = bc*bc - cc;
    float cov = 0.0; vec3 pc = p;
    if(dc > 0.0){ pc = normalize(o + d*(-bc - sqrt(dc))); cov = cloudCov(pc); }
    float cd = clamp(dot(pc, S), 0.0, 1.0);
    vec3 cloudCol = vec3(1.0) * (cd * 1.25 + 0.004) * mix(vec3(1.0, 0.6, 0.4), vec3(1.0), smoothstep(0.0, 0.25, dot(pc, S)));
    surf = mix(surf, cloudCol, cov * 0.92);
    // the one light on the night side: a campfire (a warm flickering pinpoint, a soft glow)
    float af = acos(clamp(dot(p, normalize(uFireDir)), -1.0, 1.0));
    float flick = 0.8 + 0.2*sin(uTime*23.0) + 0.1*sin(uTime*37.0 + 1.0);
    vec3 fire = vec3(1.0, 0.55, 0.18) * uFire * flick * (exp(-af/0.0016)*30.0 + exp(-af/0.012)*0.5) * (1.0 - cov*0.6);
    surf += fire;
    // today's city lights (the dive fast-forwards a million years): the map's population density on the night side
    float dens = m.g * land;
    float nightSide = 1.0 - smoothstep(-0.06, 0.08, dot(p, S));
    float grain = smoothstep(0.35, 0.8, vnoise(p*420.0)) * 0.7 + 0.3 * vnoise(p*1300.0);
    surf += vec3(1.0, 0.68, 0.36) * pow(dens, 1.6) * grain * 2.4 * uCity * nightSide * (1.0 - cov*0.75);
    depthT = tHit;
    hitW = uC + uR * (transpose(uQi) * (o + d*tHit));
    // atmosphere: a rim that thickens toward the limb, lit on the day side
    float ndv = clamp(dot(p, V), 0.0, 1.0);
    float limb = pow(max(1.0 - ndv, 0.0), 5.0);
    float lit = smoothstep(-0.25, 0.3, dot(p, S));
    // aerial haze: thin overhead, a blue veil toward the limb
    float haze = pow(max(1.0 - ndv, 0.0), 2.2) * 0.35;
    vec3 atm = vec3(0.25, 0.55, 1.0) * (limb * 0.9 + haze * 0.25) * lit + vec3(1.0, 0.5, 0.25) * limb * 0.35 * exp(-pow(dot(p, S)/0.12, 2.0));
    col = mix(surf, surf * 0.6 + vec3(0.06, 0.12, 0.22) * lit, haze * 0.6) + atm * uAtmo;
  } else if(da > 0.0){
    // the thin halo past the limb
    float tc = -b;
    vec3 q = o + d*tc;
    float h = (length(q) - 1.0) / (RA - 1.0);
    float glow = exp(-max(0.0, h) * 3.2) * smoothstep(1.0, 0.0, h);
    float lit = smoothstep(-0.3, 0.3, dot(normalize(q), S));
    col += (vec3(0.25, 0.55, 1.0) * lit * 1.1 + vec3(1.0, 0.5, 0.25) * 0.35 * exp(-pow(dot(normalize(q), S)/0.15, 2.0))) * glow * uAtmo;
  }
  col *= uVis;
  if(depthT > 0.0){
    vec4 clip = uPV * vec4(hitW, 1.0);
    gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  } else gl_FragDepth = 0.99999;
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface EarthParams {
  center: THREE.Vector3;
  radius: number;
  q: THREE.Quaternion;
  sun: THREE.Vector3;
  t: number;
  fire: number;
  cloud: number;
  vis: number;
  stars: number;
  atmo: number;
  /** 0..1 today's city lights on the night side */
  city: number;
}

export class DayEarth {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly fireDir = llDir(FIRE_LL.lon, FIRE_LL.lat);
  P: EarthParams = { center: new THREE.Vector3(), radius: 1, q: new THREE.Quaternion(), sun: new THREE.Vector3(1, 0, 0), t: 0, fire: 1, cloud: 1, vis: 1, stars: 1, atmo: 1, city: 0 };
  constructor(lens: Record<string, THREE.IUniform>) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uMap: { value: earthTexture() },
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uBaseInvPV: { value: new THREE.Matrix4() },
        uC: { value: new THREE.Vector3() },
        uR: { value: 1 },
        uQi: { value: new THREE.Matrix3() },
        uTime: { value: 0 },
        uCloud: { value: 1 },
        uVis: { value: 1 },
        uStars: { value: 1 },
        uAtmo: { value: 1 },
        uFire: { value: 1 },
        uCity: { value: 0 },
        uSun: { value: new THREE.Vector3(1, 0, 0) },
        uFireDir: { value: this.fireDir.clone() },
      },
      depthTest: true,
      depthWrite: true,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    const pv = new THREE.Matrix4();
    const bpv = new THREE.Matrix4();
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      const u = this.mat.uniforms;
      camera.updateMatrixWorld();
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      u.uPV.value.copy(pv);
      u.uInvPV.value.copy(pv).invert();
      bpv.multiplyMatrices(lens.uBaseProj.value as THREE.Matrix4, lens.uBaseView.value as THREE.Matrix4);
      u.uBaseInvPV.value.copy(bpv).invert();
    };
  }
  update(P: Partial<EarthParams>) {
    Object.assign(this.P, P);
    const p = this.P;
    const u = this.mat.uniforms;
    u.uC.value.copy(p.center);
    u.uR.value = p.radius;
    u.uQi.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(p.q.clone().invert()));
    u.uTime.value = p.t;
    u.uSun.value.copy(p.sun).normalize();
    u.uFire.value = p.fire;
    u.uCloud.value = p.cloud;
    u.uVis.value = p.vis;
    u.uStars.value = p.stars;
    u.uAtmo.value = p.atmo;
    u.uCity.value = p.city;
  }
  /** world position of a planet-frame direction at altitude h (planet radii) */
  world(dir: THREE.Vector3Like, h = 0, out = new THREE.Vector3()) {
    return out.set(dir.x, dir.y, dir.z).normalize().multiplyScalar(1 + h).applyQuaternion(this.P.q).multiplyScalar(this.P.radius).add(this.P.center);
  }
}
