import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { earthTexture, llDir } from '../../../heroes/planet.ts';

/**
 * THE BLUE WORLD, NUMBER THREE (bridge, builder E): today's Earth from space,
 * in true colour, seen as the birds would, a small blue planet of a small
 * yellow star. It reuses No. 01's hand-traced coastline map (heroes/planet.ts:
 * coast distance field, population density, relief), so the continents are
 * ours, and follows No. 05's day-side shader (icecream/sections/v1-earth.ts),
 * adapted:
 *   - land by climate (rainforest, savanna, desert, temperate, boreal, ice),
 *     relief-lit mountains; a deep blue ocean with shelves and a sun glint;
 *   - a cloud shell with parallax and soft cloud shadows;
 *   - an atmosphere: a Rayleigh-blue veil thickening to the limb, a thin bright
 *     rim, a warm band at the terminator, a halo past the limb;
 *   - today's city lights on the night side (warm, the map's population);
 *   - the DATACENTER: one Cherenkov pinpoint at DC_LL on the dusk side (the only
 *     blue light on the planet: the mind grown from numbers).
 *
 * A full-screen quad (analytic sphere) that writes gl_FragDepth. It blends
 * premultiplied: the planet is opaque, the halo past the limb is added over
 * whatever is behind (draw a sky dome first), and misses are transparent.
 *
 *   const e = new BlueEarth(cin.lensUniforms); group.add(e.mesh)
 *   e.update({ center, radius, q, sun (planet frame), t, cloud, vis, city, dc })
 *   e.world(dir, h)   world point of a planet-frame direction at altitude h (radii)
 *   DC_LL             the datacenter's lon/lat
 */

/** the datacenter (the world's densest cluster of them: northern Virginia), degrees */
export const DC_LL = { lon: -77.5, lat: 39.0 };

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec3 uCamPos; uniform mat4 uInvPV; uniform mat4 uPV;
uniform vec3 uC; uniform float uR; uniform mat3 uQi;
uniform float uTime, uCloud, uVis, uAtmo, uCity, uDc;
uniform vec3 uSun; uniform vec3 uDcDir;
varying vec2 vUv;
${NOISE}
const float PI = 3.14159265;
const float RA = 1.035;
const float RC = 1.007;
vec2 llUV(vec3 p){ return vec2(atan(p.x, p.z) / (2.0*PI) + 0.5, 0.5 - asin(clamp(p.y, -1.0, 1.0)) / PI); }
float cloudCov(vec3 p){
  vec3 q = p * 2.6 + vec3(uTime * 0.004, 0.0, -uTime * 0.003);
  vec3 w = vec3(fbm3(q*1.3 + 1.7), fbm3(q*1.3 + 9.2), fbm3(q*1.3 + 4.4));
  float n = fbm3(q*1.7 + 2.4*w);
  float lat = p.y;
  float wet = 0.2*exp(-pow(lat/0.12, 2.0)) + 0.18*exp(-pow((abs(lat) - 0.8)/0.14, 2.0)) - 0.14*exp(-pow((abs(lat) - 0.4)/0.12, 2.0));
  float fine = vnoise(q*11.0) * 0.12 + vnoise(q*27.0) * 0.06 + vnoise(q*61.0) * 0.03;
  return smoothstep(0.58 - wet, 0.82 - wet*0.5, n + fine) * uCloud;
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
  float ca = dot(o, o) - RA*RA;
  float da = b*b - ca;
  if(tHit <= 0.0 && da <= 0.0) discard;
  vec3 S = normalize(uSun);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float depthT = -1.0;
  vec3 hitW = vec3(0.0);
  if(tHit > 0.0){
    vec3 p = normalize(o + d*tHit);
    vec3 V = -d;
    vec3 wv = vec3(vnoise(p*7.0), vnoise(p*7.0 + 5.2), vnoise(p*7.0 + 9.7)) - 0.5;
    wv += (vec3(vnoise(p*31.0 + 3.1), vnoise(p*31.0 + 8.4), vnoise(p*31.0 + 1.9)) - 0.5) * 0.35;
    vec3 pw = normalize(p + wv * 0.012);
    vec4 m = texture2D(uMap, llUV(pw));
    float fw = length(fwidth(p)) + 1e-6;
    float sdf = (m.r - 0.5) * 8.0 + (vnoise(p*90.0) - 0.5) * 0.12;
    float aaDeg = fw * 57.3;
    float land = smoothstep(-aaDeg, aaDeg, sdf);
    float e = m.b + land*((fbm3(p*16.0) - 0.5)*0.2 + (vnoise(p*60.0) - 0.5)*0.06);
    vec3 dpx = dFdx(p), dpy = dFdy(p);
    float dex = dFdx(e), dey = dFdy(e);
    vec3 r1 = cross(dpy, p), r2 = cross(p, dpx);
    float det = dot(dpx, r1);
    vec3 grad = (dex*r1 + dey*r2) / (abs(det) > 1e-14 ? det : 1e-14);
    grad = grad / max(1.0, length(grad) * 0.35);
    vec3 N = normalize(p - grad * 0.035 * land);
    float lat = abs(p.y);
    float n1 = fbm3(p*6.0 + 3.0);
    float n2 = fbm3(p*14.0 + 9.0);
    vec3 rain = vec3(0.05, 0.16, 0.05);
    vec3 savanna = vec3(0.33, 0.31, 0.13);
    vec3 desert = vec3(0.72, 0.53, 0.3);
    vec3 temperate = vec3(0.12, 0.21, 0.08);
    vec3 boreal = vec3(0.05, 0.11, 0.07);
    vec3 tundra = vec3(0.33, 0.31, 0.28);
    vec3 ice = vec3(0.92, 0.95, 1.0);
    float l = lat + (n1 - 0.5) * 0.18;
    vec3 lc = rain;
    lc = mix(lc, savanna, smoothstep(0.1, 0.2, l));
    lc = mix(lc, desert, smoothstep(0.24, 0.32, l) * (1.0 - smoothstep(0.46, 0.56, l)) * smoothstep(0.35, 0.6, n2 + 0.15));
    lc = mix(lc, temperate, smoothstep(0.5, 0.62, l));
    lc = mix(lc, boreal, smoothstep(0.72, 0.82, l));
    lc = mix(lc, tundra, smoothstep(0.84, 0.9, l));
    lc = mix(lc, ice, smoothstep(0.9, 0.95, l + (n2 - 0.5)*0.08));
    lc = mix(lc, vec3(0.38, 0.33, 0.27), smoothstep(0.35, 0.6, e));
    lc = mix(lc, vec3(0.95), smoothstep(0.64, 0.8, e));
    lc *= 0.82 + 0.36*vnoise(p*120.0) * (0.7 + 0.3*vnoise(p*400.0));
    float off = max(0.0, -sdf);
    vec3 oc = mix(vec3(0.02, 0.17, 0.3), vec3(0.003, 0.028, 0.1), smoothstep(0.0, 2.4, off));
    oc = mix(oc, ice*0.9, smoothstep(0.86, 0.93, lat + (n1-0.5)*0.05));
    float dif = clamp(dot(N, S), 0.0, 1.0);
    float term = smoothstep(-0.12, 0.08, dot(p, S));
    vec3 sunT = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.3, dot(p, S)));
    vec3 landLit = lc * (dif * 1.25 + 0.003) * sunT;
    vec3 nw = normalize(p + (vec3(vnoise(p*80.0+uTime*0.05), vnoise(p*80.0+7.0), vnoise(p*80.0+13.0))-0.5)*0.03);
    vec3 R = reflect(-V, nw);
    float spec = max(dot(R, S), 0.0);
    vec3 ocLit = oc * (dif * 1.1 + 0.002) * sunT + sunT * pow(spec, 220.0) * 3.0 * term + vec3(0.6,0.75,1.0) * pow(spec, 16.0) * 0.07 * term;
    vec3 surf = mix(ocLit, landLit, land);
    // clouds on their own shell (parallax at the limb), with a soft shadow on the ground below
    float bc = dot(o, d); float cc = dot(o, o) - RC*RC; float dc = bc*bc - cc;
    float cov = 0.0; vec3 pc = p;
    if(dc > 0.0){ pc = normalize(o + d*(-bc - sqrt(dc))); cov = cloudCov(pc); }
    float shadow = cloudCov(normalize(p + S * 0.012));
    surf *= 1.0 - shadow * 0.55;
    float cd = clamp(dot(pc, S), 0.0, 1.0);
    vec3 cloudCol = vec3(1.0) * (cd * 1.3 + 0.003) * mix(vec3(1.0, 0.58, 0.38), vec3(1.0), smoothstep(0.0, 0.25, dot(pc, S)));
    surf = mix(surf, cloudCol, cov * 0.93);
    // today's city lights on the night side: the map's population, in warm points and sprawl
    float dens = m.g * land;
    float nightSide = 1.0 - smoothstep(-0.07, 0.06, dot(p, S));
    float grain = smoothstep(0.35, 0.8, vnoise(p*420.0)) * 0.7 + 0.3 * vnoise(p*1300.0);
    float pts = smoothstep(0.82, 0.97, vnoise(p*900.0)) * smoothstep(0.15, 0.5, dens);
    surf += vec3(1.0, 0.64, 0.32) * (pow(dens, 1.6) * grain * 2.2 + pts * 1.4) * uCity * nightSide * (1.0 - cov*0.75);
    // the datacenter: one Cherenkov pinpoint (a core and a soft bloom through the cloud)
    float ad = acos(clamp(dot(p, normalize(uDcDir)), -1.0, 1.0));
    float pulse = 0.85 + 0.15*sin(uTime*5.0);
    surf += vec3(0.24, 0.48, 1.0) * uDc * pulse * (exp(-ad/0.0014)*40.0 + exp(-ad/0.01)*1.2 + exp(-ad/0.05)*0.08);
    depthT = tHit;
    hitW = uC + uR * (transpose(uQi) * (o + d*tHit));
    // atmosphere: a blue veil toward the limb on the day side, a thin bright rim, a warm terminator band
    float ndv = clamp(dot(p, V), 0.0, 1.0);
    float limb = pow(max(1.0 - ndv, 0.0), 5.0);
    float lit = smoothstep(-0.25, 0.3, dot(p, S));
    float haze = pow(max(1.0 - ndv, 0.0), 2.4) * 0.4;
    vec3 atm = vec3(0.22, 0.5, 1.0) * (limb * 1.1 + haze * 0.3) * lit + vec3(1.0, 0.5, 0.25) * limb * 0.4 * exp(-pow(dot(p, S)/0.12, 2.0));
    col = mix(surf, surf * 0.55 + vec3(0.05, 0.11, 0.22) * lit, haze * 0.55) + atm * uAtmo;
    alpha = 1.0;
  } else {
    // the halo past the limb (added over the sky)
    float tc = -b;
    vec3 q = o + d*tc;
    float h = (length(q) - 1.0) / (RA - 1.0);
    float glow = exp(-max(0.0, h) * 3.6) * smoothstep(1.0, 0.0, h);
    float lit = smoothstep(-0.3, 0.3, dot(normalize(q), S));
    col = (vec3(0.22, 0.52, 1.0) * lit * 1.2 + vec3(1.0, 0.5, 0.25) * 0.4 * exp(-pow(dot(normalize(q), S)/0.15, 2.0))) * glow * uAtmo;
  }
  col *= uVis;
  if(depthT > 0.0){
    vec4 clip = uPV * vec4(hitW, 1.0);
    gl_FragDepth = clamp((clip.z/clip.w)*0.5 + 0.5, 0.0, 0.99999);
  } else gl_FragDepth = 0.999995;
  gl_FragColor = vec4(col, alpha * uVis);
}
`;

export interface EarthParams {
  center: THREE.Vector3;
  radius: number;
  q: THREE.Quaternion;
  /** planet-frame direction to the sun */
  sun: THREE.Vector3;
  t: number;
  cloud: number;
  vis: number;
  atmo: number;
  /** 0..1 today's city lights on the night side */
  city: number;
  /** 0..1 the datacenter's blue pinpoint */
  dc: number;
}

export class BlueEarth {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly dcDir = llDir(DC_LL.lon, DC_LL.lat);
  P: EarthParams = { center: new THREE.Vector3(), radius: 1, q: new THREE.Quaternion(), sun: new THREE.Vector3(1, 0, 0), t: 0, cloud: 1, vis: 1, atmo: 1, city: 1, dc: 0 };
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uMap: { value: earthTexture() },
        uCamPos: { value: new THREE.Vector3() },
        uInvPV: { value: new THREE.Matrix4() },
        uPV: { value: new THREE.Matrix4() },
        uC: { value: new THREE.Vector3() },
        uR: { value: 1 },
        uQi: { value: new THREE.Matrix3() },
        uTime: { value: 0 },
        uCloud: { value: 1 },
        uVis: { value: 1 },
        uAtmo: { value: 1 },
        uCity: { value: 1 },
        uDc: { value: 0 },
        uSun: { value: new THREE.Vector3(1, 0, 0) },
        uDcDir: { value: this.dcDir.clone() },
      },
      depthTest: true,
      depthWrite: true,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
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
  update(P: Partial<EarthParams>) {
    Object.assign(this.P, P);
    const p = this.P;
    const u = this.mat.uniforms;
    u.uC.value.copy(p.center);
    u.uR.value = p.radius;
    u.uQi.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(p.q.clone().invert()));
    u.uTime.value = p.t;
    u.uSun.value.copy(p.sun).normalize();
    u.uCloud.value = p.cloud;
    u.uVis.value = p.vis;
    u.uAtmo.value = p.atmo;
    u.uCity.value = p.city;
    u.uDc.value = p.dc;
  }
  /** world position of a planet-frame direction at altitude h (planet radii) */
  world(dir: THREE.Vector3Like, h = 0, out = new THREE.Vector3()) {
    return out.set(dir.x, dir.y, dir.z).normalize().multiplyScalar(1 + h).applyQuaternion(this.P.q).multiplyScalar(this.P.radius).add(this.P.center);
  }
}
