import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';

/**
 * WORLDS OUT THERE (builder B: v1, v2). Each star in the sky is a world with
 * a mind on it. A World is a real-looking planet: an analytic surface shader
 * (gas bands and storms, oceans and continents with clouds and ice caps, ice
 * shells with cracks, dunes and craters), lit by its own sun with a soft
 * terminator, an ocean glint, city lights on the night side (minds live here),
 * an atmosphere that scatters on the lit limb, and optional rings that take
 * the planet's shadow.
 *
 *   const w = new World({ kind: 'ocean', radius: 2, seed: 3, ... });
 *   group.add(w.group);
 *   w.update(t, { sun: dirToSun (world), amt: 1 });
 *
 * Nothing here is red: aliens are beautiful and indifferent, never menacing.
 */

export type WorldKind = 'gas' | 'ocean' | 'ice' | 'desert' | 'teal';

export interface WorldSpec {
  kind: WorldKind;
  radius: number;
  seed: number;
  /** two surface colours (meaning depends on kind) */
  a: string;
  b: string;
  /** atmosphere colour ('' = none) */
  atmo: string;
  /** night-side city lights (0..1) */
  city?: number;
  /** clouds (0..1) */
  clouds?: number;
  rings?: { inner: number; outer: number; tilt: number; col: string; opacity?: number };
  /** axial tilt (radians) */
  tilt?: number;
  /** spin (radians per second) */
  spin?: number;
  /** a gas giant lit as a photographed one (v2's ring world; GIANT_LOOK in v2-aliens.ts): `sunTurn` turns its sun about
   *  the vertical (rad) so a terminator shows, `limb` darkens toward the edge, `thin` the halo's thickness (radii; the
   *  default shell is 0.06), `rim` a thin lit limb, `belts` the bands' contrast, `festoon` turbulence at the band edges */
  giant?: { sunTurn: number; limb: number; thin: number; halo: number; rim: number; belts: number; festoon: number };
}

const KIND: Record<WorldKind, number> = { gas: 0, ocean: 1, ice: 2, desert: 3, teal: 4 };

const VERT = /* glsl */ `
  varying vec3 vN, vW, vObj;
  void main(){
    vObj = normalize(position);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = /* glsl */ `
  ${NOISE}
  uniform vec3 uSun, uA, uB, uAtmo, uSunCol;
  uniform float uKind, uSeed, uCity, uClouds, uTime, uAmt, uHasAtmo, uCityWarm;
  uniform float uGiant, uLimb, uRim, uBelts, uFestoon;
  varying vec3 vN, vW, vObj;
  float ridge(vec3 p){ return 1.0 - abs(vnoise(p) * 2.0 - 1.0); }
  float fbm5(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.07 + 11.3; a *= 0.5; } return s; }
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 L = normalize(uSun);
    vec3 p = vObj;
    vec3 sp = p * 1.0 + uSeed * 3.17;
    float ndl = dot(N, L);
    vec3 alb; float spec = 0.0; float rough = 1.0; float cityMask = 0.0;
    if (uKind < 0.5) {
      // gas giant: soft latitude bands warped by turbulence, fine streaks, a storm
      float lat = p.y;
      float turb = fbm5(sp * vec3(2.0, 7.0, 2.0)) - 0.5;
      float wob = fbm5(sp * vec3(6.0, 22.0, 6.0)) - 0.5;
      float band = sin(lat * 15.0 + turb * 2.6 + sin(lat * 4.0 + uSeed) * 1.2);
      if (uGiant > 0.5) {
        // festoons: the band edges curl, at two scales, strongest where a belt meets a zone
        float edgeK = 1.0 - abs(band);
        float f1 = fbm5(sp * vec3(5.0, 16.0, 5.0) + vec3(uTime * 0.004, 0.0, 0.0)) - 0.5;
        float f2 = fbm5(sp * vec3(14.0, 40.0, 14.0) + 5.0) - 0.5;
        band = sin(lat * 15.0 + turb * 2.6 + sin(lat * 4.0 + uSeed) * 1.2 + (f1 * 3.2 + f2 * 1.4) * uFestoon * (0.35 + edgeK));
      }
      float fine = sin(lat * 70.0 + turb * 8.0 + wob * 6.0) * 0.5 + 0.5;
      vec3 mid = mix(uA, uB, 0.5) * vec3(1.04, 1.0, 0.95);
      alb = mix(mix(uB, mid, 0.6), mix(uA, mid, 0.25), smoothstep(-0.7, 0.7, band));
      if (uGiant > 0.5) {
        // belts darker and a little warmer, zones paler: the bands read as layers of cloud, not paint
        vec3 belt = mix(uB, mid, 0.35) * vec3(0.86, 0.8, 0.82);
        vec3 zone = mix(uA, vec3(0.97, 0.95, 0.93), 0.25);
        alb = mix(alb, mix(belt, zone, smoothstep(-0.45, 0.45, band)), uBelts);
        // depth inside the bands: fine streaks and eddies at two more scales, each band shaded toward its edges
        float st = sin(lat * 140.0 + turb * 14.0 + wob * 10.0) * 0.5 + 0.5;
        float ed = fbm5(sp * vec3(22.0, 60.0, 22.0)) - 0.5;
        alb *= (0.9 + 0.1 * abs(band)) * (0.94 + 0.1 * st + 0.16 * ed);
      }
      alb *= 0.92 + 0.12 * fine + 0.1 * wob;
      vec2 sc = vec2(atan(p.z, p.x) - 1.1 - uSeed, (lat - 0.3) * 2.6);
      float storm = smoothstep(0.16, 0.0, length(sc));
      alb = mix(alb, mix(uA, vec3(0.98, 0.95, 0.9), 0.5), storm * 0.55);
      alb = mix(alb, alb * vec3(0.92, 0.94, 1.0), smoothstep(0.75, 0.98, abs(lat)));
    } else if (uKind < 1.5 || uKind > 3.5) {
      // ocean world: continents, shallows, ice caps; 'teal' = a stranger palette, more sea
      float h = fbm5(sp * 1.6) + 0.35 * fbm5(sp * 5.0) - 0.08;
      float sea = uKind > 3.5 ? 0.62 : 0.56;
      float land = smoothstep(sea, sea + 0.02, h);
      float shallow = smoothstep(sea - 0.07, sea, h) * (1.0 - land);
      vec3 ocean = mix(uA * 0.55, uA, shallow);
      vec3 ground = mix(uB, uB * vec3(0.8, 0.9, 0.75), fbm5(sp * 9.0));
      ground = mix(ground, ground * 0.6, smoothstep(0.62, 0.8, h));
      alb = mix(ocean, ground, land);
      float cap = smoothstep(0.78, 0.86, abs(p.y) + 0.06 * fbm5(sp * 6.0));
      alb = mix(alb, vec3(0.92, 0.95, 1.0), cap);
      spec = (1.0 - land) * (1.0 - cap);
      float region = smoothstep(0.52, 0.72, fbm5(sp * 4.0 + 4.0)) * smoothstep(sea + 0.01, sea + 0.06, h);
      cityMask = land * (1.0 - cap) * region * (pow(vnoise(sp * 150.0), 7.0) * 5.0 + pow(vnoise(sp * 52.0), 6.0) * 1.2);
    } else if (uKind < 2.5) {
      // ice shell: bright, cracked, faint blue
      float cr = pow(ridge(sp * 6.0), 22.0) + 0.5 * pow(ridge(sp * 13.0 + 3.0), 26.0);
      alb = mix(uA, uB, smoothstep(0.3, 0.75, fbm5(sp * 2.5)));
      alb = mix(alb, uB * 0.7, clamp(cr, 0.0, 1.0) * 0.6);
      spec = 0.25;
      cityMask = clamp(cr, 0.0, 1.0) * pow(vnoise(sp * 120.0), 5.0) * 3.0;
    } else {
      // desert / rock: dunes, plateaus, craters
      float h = fbm5(sp * 2.5);
      float dunes = sin(dot(p, vec3(18.0, 5.0, 11.0)) + fbm5(sp * 4.0) * 6.0) * 0.5 + 0.5;
      alb = mix(uA, uB, smoothstep(0.35, 0.7, h));
      alb *= 0.88 + 0.16 * dunes;
      vec3 cg = sp * 4.0; vec3 ci = floor(cg); vec3 cf = fract(cg);
      float cr = 0.0;
      for(int i=0;i<2;i++){
        vec3 o = vec3(hash13(ci + float(i) * 7.0), hash13(ci + 3.0 + float(i)), hash13(ci + 9.0 + float(i)));
        float d = length(cf - o);
        cr += smoothstep(0.22, 0.18, d) * smoothstep(0.1, 0.18, d) * 0.4 - smoothstep(0.17, 0.0, d) * 0.12;
      }
      alb *= 1.0 + cr;
      cityMask = smoothstep(0.55, 0.75, fbm5(sp * 4.5 + 7.0)) * (pow(vnoise(sp * 140.0), 7.0) * 5.0 + pow(vnoise(sp * 50.0), 6.0));
    }
    // clouds (a slow drift)
    float cloud = 0.0;
    if (uClouds > 0.0) {
      vec3 cp = sp * 2.4 + vec3(uTime * 0.01, 0.0, 0.0);
      cloud = smoothstep(0.48, 0.78, fbm5(cp + fbm5(cp * 2.0) * 0.8)) * uClouds;
      alb = mix(alb, vec3(0.95), cloud);
      spec *= 1.0 - cloud;
    }
    // light: a soft terminator, a little wrap, an ocean glint
    float diff = smoothstep(-0.06, 0.32, ndl) * (0.25 + 0.75 * max(ndl, 0.0)) + 0.06 * smoothstep(-0.2, 0.1, ndl);
    if (uGiant > 0.5) {
      // a photographed giant: Lambert with a short soft terminator and limb darkening, a faint earthshine-free night
      float muL = max(dot(N, normalize(cameraPosition - vW)), 0.0);
      diff = smoothstep(-0.03, 0.1, ndl) * pow(max(ndl, 0.0), 0.9) * mix(1.0, pow(muL, 0.4), uLimb) + 0.012;
    }
    vec3 H = normalize(L + V);
    float gl = pow(max(dot(N, H), 0.0), 120.0) * 3.5 + pow(max(dot(N, H), 0.0), 18.0) * 0.18;
    vec3 col = alb * diff * uSunCol + uSunCol * spec * gl * smoothstep(0.0, 0.2, ndl);
    // atmosphere in-scatter on the lit limb, a faint blue on the day side
    float mu = max(dot(N, V), 0.0);
    float fres = pow(max(1.0 - mu, 0.0), 3.0);
    float lit = smoothstep(-0.25, 0.4, ndl);
    if (uGiant > 0.5) {
      // no pale veil: only a thin lit limb of atmosphere on the day side
      col += uAtmo * uHasAtmo * pow(max(1.0 - mu, 0.0), 7.0) * uRim * smoothstep(-0.05, 0.35, ndl);
    } else {
      col += uAtmo * uHasAtmo * (fres * 1.6 + 0.08) * lit;
      col = mix(col, col + uAtmo * 0.15 * uHasAtmo, (1.0 - mu) * lit);
    }
    // the night side: minds live here
    float night = 1.0 - smoothstep(-0.12, 0.08, ndl);
    vec3 cityC = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.78, 0.48), uCityWarm);
    col += cityC * cityMask * uCity * night * (1.0 - cloud * 0.7) * 0.9;
    gl_FragColor = vec4(col * uAmt, 1.0);
  }`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSun, uAtmo; uniform float uAmt, uR, uThin, uHalo;
  varying vec3 vN, vW, vObj;
  uniform vec3 uCenter;
  void main(){
    // a halo just outside the limb: distance from the view ray to the centre, in radii
    vec3 V = normalize(vW - cameraPosition);
    vec3 oc = uCenter - cameraPosition;
    float tca = dot(oc, V);
    float d = sqrt(max(dot(oc, oc) - tca * tca, 0.0)) / uR;
    float h = (d - 1.0) / uThin;
    if (h < 0.0) discard;
    float a = exp(-h * 2.2);
    vec3 P = cameraPosition + V * tca;
    vec3 n = normalize(P - uCenter);
    float lit = smoothstep(-0.35, 0.5, dot(n, normalize(uSun)));
    gl_FragColor = vec4(uAtmo * a * lit * uHalo * uAmt, 1.0);
  }`;

const RING_VERT = /* glsl */ `
  varying vec3 vW; varying float vR;
  void main(){
    vR = length(position.xy);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RING_FRAG = /* glsl */ `
  ${NOISE}
  uniform vec3 uSun, uCol, uCenter; uniform float uIn, uOut, uR, uAmt, uSeed, uOpacity;
  varying vec3 vW; varying float vR;
  void main(){
    float x = (vR - uIn) / (uOut - uIn);
    if (x < 0.0 || x > 1.0) discard;
    float bands = 0.25 + 0.5 * vnoise(vec3(x * 18.0, uSeed, 0.0)) + 0.35 * vnoise(vec3(x * 70.0, uSeed, 1.0)) + 0.2 * vnoise(vec3(x * 260.0, uSeed, 2.0));
    bands *= 0.75 + 0.25 * smoothstep(0.2, 0.6, x);
    float gap = smoothstep(0.02, 0.0, abs(x - 0.62)) + smoothstep(0.01, 0.0, abs(x - 0.31)) * 0.7;
    float edge = smoothstep(0.0, 0.05, x) * smoothstep(1.0, 0.92, x);
    float dens = clamp(bands, 0.0, 1.0) * (1.0 - gap) * edge;
    // the planet's shadow on the ring
    vec3 L = normalize(uSun);
    vec3 oc = vW - uCenter;
    float b = dot(oc, L);
    float c = dot(oc, oc) - uR * uR;
    float sh = (b < 0.0 && b * b - c > 0.0) ? 0.06 : 1.0;
    float lit = 0.25 + 0.75 * abs(dot(normalize(vec3(0.0, 1.0, 0.0)), L));
    vec3 col = uCol * (0.4 + 0.8 * dens) * sh * lit;
    gl_FragColor = vec4(col * uAmt * dens * uOpacity, dens * uOpacity * uAmt);
  }`;

export class World {
  readonly group = new THREE.Group();
  /** the spinning body (surface + atmosphere); the rings sit on group */
  readonly body = new THREE.Group();
  readonly mat: THREE.ShaderMaterial;
  private atmoMat?: THREE.ShaderMaterial;
  private ringMat?: THREE.ShaderMaterial;
  readonly ring?: THREE.Mesh;
  constructor(readonly spec: WorldSpec) {
    const R = spec.radius;
    this.group.add(this.body);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: new THREE.Vector3(1, 0.3, 0.5) },
        uSunCol: { value: new THREE.Color(1, 0.97, 0.92) },
        uA: { value: new THREE.Color(spec.a) },
        uB: { value: new THREE.Color(spec.b) },
        uAtmo: { value: new THREE.Color(spec.atmo || '#000000') },
        uHasAtmo: { value: spec.atmo ? 1 : 0 },
        uKind: { value: KIND[spec.kind] },
        uSeed: { value: spec.seed },
        uCity: { value: spec.city ?? 0 },
        uCityWarm: { value: 0.6 },
        uClouds: { value: spec.clouds ?? 0 },
        uTime: { value: 0 },
        uAmt: { value: 1 },
        uGiant: { value: spec.giant ? 1 : 0 },
        uLimb: { value: spec.giant?.limb ?? 0 },
        uRim: { value: spec.giant?.rim ?? 0 },
        uBelts: { value: spec.giant?.belts ?? 0 },
        uFestoon: { value: spec.giant?.festoon ?? 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const surf = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), this.mat);
    this.body.add(surf);
    this.body.rotation.z = spec.tilt ?? 0;
    if (spec.atmo) {
      this.atmoMat = new THREE.ShaderMaterial({
        uniforms: { uSun: this.mat.uniforms.uSun, uAtmo: { value: new THREE.Color(spec.atmo) }, uAmt: { value: 1 }, uR: { value: R }, uCenter: { value: new THREE.Vector3() }, uThin: { value: spec.giant?.thin ?? 0.06 }, uHalo: { value: spec.giant?.halo ?? 1.4 } },
        vertexShader: VERT,
        fragmentShader: ATMO_FRAG,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.25, 64, 32), this.atmoMat);
      this.group.add(shell);
    }
    if (spec.rings) {
      const rg = spec.rings;
      this.ringMat = new THREE.ShaderMaterial({
        uniforms: {
          uSun: this.mat.uniforms.uSun,
          uCol: { value: new THREE.Color(rg.col) },
          uCenter: { value: new THREE.Vector3() },
          uIn: { value: rg.inner * R },
          uOut: { value: rg.outer * R },
          uR: { value: R },
          uAmt: { value: 1 },
          uSeed: { value: spec.seed },
          uOpacity: { value: rg.opacity ?? 0.85 },
        },
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(rg.inner * R, rg.outer * R, 256, 1), this.ringMat);
      ring.rotation.x = -Math.PI / 2 + rg.tilt;
      (this as { ring?: THREE.Mesh }).ring = ring;
      this.group.add(ring);
    }
  }
  get radius() {
    return this.spec.radius;
  }
  /** sun: direction from the world to its sun (world space); amt fades it; cityWarm tints the night lights */
  update(t: number, o: { sun: THREE.Vector3; amt?: number; cityWarm?: number; sunCol?: THREE.Color }) {
    const u = this.mat.uniforms;
    u.uSun.value.copy(o.sun).normalize();
    if (this.spec.giant?.sunTurn) u.uSun.value.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.spec.giant.sunTurn);
    u.uTime.value = t;
    u.uAmt.value = o.amt ?? 1;
    if (o.cityWarm !== undefined) u.uCityWarm.value = o.cityWarm;
    if (o.sunCol) u.uSunCol.value.copy(o.sunCol);
    this.body.rotation.y = (this.spec.spin ?? 0.02) * t + this.spec.seed;
    this.group.updateMatrixWorld();
    const c = new THREE.Vector3().setFromMatrixPosition(this.group.matrixWorld);
    if (this.atmoMat) {
      this.atmoMat.uniforms.uCenter.value.copy(c);
      this.atmoMat.uniforms.uAmt.value = o.amt ?? 1;
      this.atmoMat.uniforms.uR.value = this.spec.radius * this.group.scale.x;
    }
    if (this.ringMat) {
      this.ringMat.uniforms.uCenter.value.copy(c);
      this.ringMat.uniforms.uAmt.value = o.amt ?? 1;
      this.ringMat.uniforms.uR.value = this.spec.radius * this.group.scale.x;
    }
  }
}
