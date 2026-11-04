import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { Ribbons } from './bridge-city.ts';

/**
 * THE FLIGHT ACROSS THE SKY (bridge, builder E): the space set.
 *   - SpaceStars: thousands of real stars in the volume the camera flies
 *     through (colour by temperature, brightness by distance; they stream past
 *     with parallax and defocus like the lens says), plus SkyDome: the deep sky
 *     behind them (a Milky Way band with dust lanes and star clouds, a
 *     faint dense star field), drawn first.
 *   - Sun: the small yellow star up close: a sphere with granulation
 *     (cellular convection cells), limb darkening, sunspot groups, faculae; a
 *     thin bright chromosphere; prominences (arcs at the limb); a corona of
 *     soft streamers (camera-facing, occluded by the disc).
 *   - Rock: planets 1 and 2 (grey cratered Mercury, cloud-wrapped Venus),
 *     lit by the sun at the set's origin.
 *   - Orbits: the hairline orbit rings (the mathematician's notes, in 3D).
 *
 * Units: the Sun sits at the set's origin; everything is lit from there.
 */

type LensU = Record<string, THREE.IUniform>;
const hashJS = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ------------------------------------------------------------------ stars to fly through
export class SpaceStars {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  /** n stars in an axis-aligned box (world units of the space set) */
  constructor(lens: LensU, n: number, box: THREE.Box3, seed = 1) {
    const pos = new Float32Array(n * 3);
    const aB = new Float32Array(n);
    const aT = new Float32Array(n);
    const sz = box.getSize(new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      pos[i * 3] = box.min.x + hashJS(i * 1.31 + seed) * sz.x;
      pos[i * 3 + 1] = box.min.y + hashJS(i * 2.17 + seed * 3.1) * sz.y;
      pos[i * 3 + 2] = box.min.z + hashJS(i * 3.71 + seed * 7.3) * sz.z;
      // long-tailed brightness: a few bright stars, many faint
      const h = hashJS(i * 5.3 + seed * 1.7);
      aB[i] = 0.15 + 2.6 * h * h * h * h;
      aT[i] = hashJS(i * 9.1 + seed * 2.3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(aB, 1));
    g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uI: { value: 1 }, uNear: { value: 6 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aB; attribute float aT;
        uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uI, uNear, uTime;
        varying float vA; varying float vSoft; varying vec3 vCol; varying float vK;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.05, -mv.z);
          // brighter close up (inverse square, soft-clipped), never a blob
          float lum = aB * clamp(900.0 / (z*z + 400.0), 0.08, 2.5);
          float core = (1.3 + 1.1 * sqrt(lum)) * uPxH / 1080.0;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core * 3.0, coc);
          gl_PointSize = clamp(size, 1.0, 120.0);
          vA = uI * lum * clamp((core*core*9.0)/(size*size), 0.02, 1.0) * smoothstep(0.6, uNear, z);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vK = core / max(size, 1.0);
          // colour by temperature: blue-white, white, yellow, orange
          vCol = aT < 0.18 ? vec3(0.7, 0.8, 1.0) : aT < 0.6 ? vec3(1.0, 0.97, 0.93) : aT < 0.85 ? vec3(1.0, 0.88, 0.7) : vec3(1.0, 0.72, 0.48);
          if(vA < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vSoft; varying vec3 vCol; varying float vK;
        void main(){
          vec2 c = (gl_PointCoord - 0.5) * 2.0; float r = length(c); if(r > 1.0) discard;
          float k = max(vK, 0.02);
          float focused = exp(-pow(r / (k * 0.8), 2.0)) * 2.2 + exp(-r / (k * 1.6)) * 0.25;
          float disc = 0.85 + 0.15 * smoothstep(0.7, 0.98, r);
          float fall = mix(focused, disc, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vCol * vA * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
}

// ------------------------------------------------------------------ the deep sky
export class SkyDome {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(radius = 300) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uI: { value: 1 }, uBand: { value: new THREE.Vector3(0.3, 0.82, -0.48).normalize() }, uWarm: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uI, uWarm; uniform vec3 uBand; varying vec3 vD;
        ${NOISE}
        float starLayer(vec3 d, float S, float thr, float seed){
          vec3 q = d * S; vec3 id = floor(q);
          float h = hash13(id + seed);
          vec3 f = fract(q) - 0.5 - (vec3(hash13(id+1.3+seed), hash13(id+2.7+seed), hash13(id+5.1+seed)) - 0.5)*0.7;
          float fw = fwidth(q.x) + 1e-5;
          float rad = max(0.08, fw * 0.9);
          float s = exp(-dot(f, f) / (rad*rad)) * step(thr, h);
          return s * (0.2 + 1.6 * pow(fract(h*91.7), 4.0)) * (0.08*0.08) / (rad*rad);
        }
        void main(){
          vec3 d = normalize(vD);
          float lat = dot(d, uBand);
          // the band: a bright core along the galactic plane, star clouds, dark dust lanes
          float w = 0.17 + 0.05 * (fbm3(d * 3.0) - 0.5);
          float band = exp(-pow(lat / w, 2.0));
          float clouds = fbm3(d * 9.0 + 3.1) * 0.7 + fbm3(d * 23.0) * 0.3;
          float dust = smoothstep(0.42, 0.72, fbm3(d * 7.0 + vec3(lat * 6.0, 0.0, 0.0) + 11.0)) * exp(-pow(lat / 0.06, 2.0));
          vec3 core = mix(vec3(0.55, 0.62, 0.85), vec3(1.0, 0.86, 0.66), smoothstep(0.4, 0.9, clouds));
          vec3 mw = core * band * (0.25 + 1.1 * clouds * clouds) * (1.0 - 0.85 * dust) * 0.035;
          // dense faint stars, thicker in the band
          float st = starLayer(d, 220.0, 0.93 - 0.05 * band, 0.0) + starLayer(d, 520.0, 0.9 - 0.08 * band, 7.0) * 0.5;
          vec3 col = mw + vec3(0.85, 0.9, 1.0) * st * 0.9;
          col += vec3(0.002, 0.003, 0.006);
          gl_FragColor = vec4(col * uI, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), this.mat);
    this.mesh.renderOrder = -3;
    this.mesh.frustumCulled = false;
  }
  /** keep it centred on the camera */
  follow(cam: THREE.Vector3) {
    this.mesh.position.copy(cam);
  }
}

// ------------------------------------------------------------------ the sun
const SUN_FRAG = /* glsl */ `
  uniform float uTime, uI; uniform vec3 uCenter; uniform float uR;
  varying vec3 vN; varying vec3 vW; varying vec3 vO;
  ${NOISE}
  // cellular (F1, F2, the nearest cell's id) on a 3D lattice
  vec3 cell(vec3 x){
    vec3 b = floor(x);
    float f1 = 9.0, f2 = 9.0, id = 0.0;
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) for(int k=-1;k<=1;k++){
      vec3 c = b + vec3(float(i), float(j), float(k));
      vec3 o = vec3(hash13(c), hash13(c + 7.1), hash13(c + 13.7));
      o = 0.5 + 0.4 * sin(uTime * 0.3 + 6.2831 * o);
      float d = length(x - c - o);
      if(d < f1){ f2 = f1; f1 = d; id = hash13(c + 3.3); } else if(d < f2) f2 = d;
    }
    return vec3(f1, f2, id);
  }
  // granules: bright domed cells with thin dark lanes between them
  float granules(vec3 p, float S){
    vec3 q = p * S + vec3(0.0, uTime * 0.02, 0.0);
    q += (vec3(vnoise(q * 0.4), vnoise(q * 0.4 + 3.3), vnoise(q * 0.4 + 7.7)) - 0.5) * 0.7;
    vec3 f = cell(q);
    float lane = smoothstep(0.0, 0.18, f.y - f.x);
    float dome = 1.0 - smoothstep(0.0, 0.75, f.x);
    float v = lane * (0.55 + 0.3 * dome + 0.25 * f.z);
    float aa = fwidth(q.x);
    return mix(v, 0.62, smoothstep(0.25, 0.8, aa));
  }
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float mu = clamp(dot(n, v), 0.0, 1.0);
    vec3 p = normalize(vO);
    // convection: granules on two scales, then roiling plasma (warped fbm), mottled by supergranulation
    float g = granules(p, 16.0) * 0.45 + granules(p, 70.0) * 0.55;
    vec3 q = p * 4.0 + vec3(0.0, uTime * 0.03, 0.0);
    vec3 wq = vec3(fbm3(q + 1.7), fbm3(q + 9.2), fbm3(q + 4.4));
    float plasma = fbm3(q * 2.2 + 3.0 * wq);
    float sg = fbm3(p * 9.0 + uTime * 0.01);
    float bright = 0.32 + 0.5 * g + 0.75 * (plasma - 0.45) + 0.12 * (sg - 0.5);
    // sunspots: three (umbra, penumbra with radial fibrils)
    float spot = 0.0;
    vec3 s1 = normalize(vec3(0.42, 0.22, 0.88)), s2 = normalize(vec3(-0.35, -0.18, 0.92)), s3 = normalize(vec3(0.5, 0.18, 0.85));
    for(int i=0;i<3;i++){
      vec3 c = i == 0 ? s1 : i == 1 ? s2 : s3;
      float rr = i == 2 ? 0.022 : 0.04;
      float a = acos(clamp(dot(p, c), -1.0, 1.0)) / rr;
      vec3 e1 = normalize(cross(c, vec3(0.0, 1.0, 0.0)));
      vec3 e2 = cross(c, e1);
      vec3 tng = p - c * dot(p, c);
      float fib = 0.5 + 0.5 * sin(atan(dot(tng, e2), dot(tng, e1)) * 28.0 + vnoise(p * 300.0) * 3.0);
      float pen = (1.0 - smoothstep(0.75, 1.0, a + (vnoise(p * 80.0) - 0.5) * 0.4)) * (0.55 + 0.15 * fib);
      float umb = 1.0 - smoothstep(0.32, 0.48, a + (vnoise(p * 120.0) - 0.5) * 0.2);
      spot = max(spot, max(pen, umb));
    }
    bright *= 1.0 - 0.8 * spot;
    // faculae: bright veins near the limb
    float fac = smoothstep(0.55, 0.8, fbm3(p * 22.0 + 5.0)) * (1.0 - mu) * (1.0 - spot);
    bright += fac * 0.4;
    // limb darkening (quadratic law), the limb deeper orange than the centre
    float ld = 1.0 - 0.6 * (1.0 - mu) - 0.25 * (1.0 - mu) * (1.0 - mu);
    vec3 hot = vec3(1.0, 0.68, 0.16), deep = vec3(0.74, 0.15, 0.0);
    vec3 col = mix(deep, hot, smoothstep(0.1, 0.95, bright * (0.5 + 0.5 * mu)));
    col *= max(bright, 0.04) * ld * 1.25;
    // the core runs hotter (it blooms), the texture stays in the tone curve
    col += vec3(1.0, 0.78, 0.4) * pow(mu, 3.0) * 0.5 * smoothstep(0.4, 1.0, bright);
    col += vec3(1.0, 0.45, 0.12) * pow(max(1.0 - mu, 0.0), 20.0) * 0.6;
    gl_FragColor = vec4(col * uI, 1.0);
  }`;

const CORONA_FRAG = /* glsl */ `
  uniform float uTime, uI, uR; varying vec2 vP;
  ${NOISE}
  void main(){
    float r = length(vP) / uR;
    if(r < 0.995) discard;
    float th = atan(vP.y, vP.x);
    // streamers: angular noise stretched radially, falling off like r^-3
    float s = vnoise(vec3(cos(th) * 3.0, sin(th) * 3.0, uTime * 0.03)) * 0.6 + vnoise(vec3(cos(th) * 9.0, sin(th) * 9.0, 4.0 + r * 0.6)) * 0.4;
    float streak = pow(s, 2.2) * 1.6 + 0.35;
    float fall = pow(max(r - 0.85, 0.05), -2.2) * 0.0035;
    vec3 col = mix(vec3(1.0, 0.7, 0.38), vec3(1.0, 0.9, 0.75), smoothstep(1.0, 2.5, r)) * fall * streak;
    col += vec3(1.0, 0.5, 0.15) * exp(-(r - 1.0) / 0.08) * 0.35;
    float edge = 1.0 - smoothstep(3.2, 4.0, r);
    gl_FragColor = vec4(col * uI * edge, 1.0);
  }`;

const PROM_FRAG = /* glsl */ `
  uniform float uTime, uI; uniform vec3 uCenter; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  ${NOISE}
  void main(){
    float n = vnoise(vec3(vUv.x * 18.0, vUv.y * 3.0, uTime * 0.4)) * 0.7 + vnoise(vec3(vUv.x * 60.0, vUv.y * 6.0, uTime)) * 0.3;
    float strands = 0.5 + 0.5 * sin(vUv.y * 6.2831 * 3.0 + vUv.x * 40.0 + uTime * 0.8);
    float a = smoothstep(0.25, 0.8, n) * (0.35 + 0.65 * strands) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    // seen against space only: fade where the arc stands in front of the disc
    vec3 rd = normalize(vW - uCenter); vec3 v = normalize(cameraPosition - vW);
    float limb = 1.0 - smoothstep(0.25, 0.6, abs(dot(rd, v)));
    // a glowing filament: bright down its middle, fading to nothing at its edges
    float core = pow(abs(dot(normalize(vN), v)), 2.0);
    gl_FragColor = vec4(mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.62, 0.25), core) * a * core * uI * 1.3 * limb, 1.0);
  }`;

export class Sun {
  readonly group = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly corona: THREE.Mesh;
  readonly proms: THREE.Mesh[] = [];
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly coronaMat: THREE.ShaderMaterial;
  private readonly promMat: THREE.ShaderMaterial;
  constructor(readonly radius: number) {
    this.bodyMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uI: { value: 1.0 }, uCenter: { value: new THREE.Vector3() }, uR: { value: radius } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SUN_FRAG,
    });
    this.body = new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 80), this.bodyMat);
    this.group.add(this.body);
    this.coronaMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uI: { value: 1 }, uR: { value: radius } },
      vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: CORONA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.corona = new THREE.Mesh(new THREE.PlaneGeometry(radius * 8, radius * 8), this.coronaMat);
    this.group.add(this.corona);
    // prominences: arcs anchored on the surface (tubes, emissive)
    this.promMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uI: { value: 1 }, uCenter: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: PROM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    // [angle round the limb as seen from +z (rad), height (radii), span (rad)]
    const anchors: [number, number, number][] = [
      [0.4, 0.22, 0.34],
      [1.2, 0.12, 0.2],
      [2.05, 0.3, 0.42],
      [2.9, 0.14, 0.22],
      [3.7, 0.26, 0.36],
      [4.5, 0.1, 0.16],
      [5.3, 0.2, 0.3],
      [5.95, 0.32, 0.28],
    ];
    for (const [th, h, span] of anchors) {
      const c = new THREE.Vector3(Math.cos(th), Math.sin(th), -0.04).normalize();
      const hh = h * 0.6;
      const t = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const a = (u - 0.5) * span;
        const lift = 1 + hh * Math.pow(Math.sin(u * Math.PI), 0.8) * (0.9 + 0.15 * Math.sin(u * 9.0 + th));
        pts.push(c.clone().add(t.clone().multiplyScalar(a)).normalize().multiplyScalar(radius * lift));
      }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, radius * 0.011, 10, false), this.promMat);
      this.proms.push(m);
      this.group.add(m);
    }
  }
  update(t: number, cam: THREE.Camera, o: { i?: number; corona?: number } = {}) {
    this.bodyMat.uniforms.uTime.value = t;
    this.bodyMat.uniforms.uI.value = o.i ?? 1.0;
    this.coronaMat.uniforms.uTime.value = t;
    this.coronaMat.uniforms.uI.value = o.corona ?? 1;
    this.promMat.uniforms.uTime.value = t;
    this.promMat.uniforms.uI.value = o.i ?? 1.0;
    this.group.getWorldPosition(this.promMat.uniforms.uCenter.value);
    this.body.rotation.y = t * 0.01;
    for (const p of this.proms) p.rotation.y = t * 0.01;
    // the corona faces the camera
    this.corona.quaternion.copy(cam.quaternion);
  }
}

// ------------------------------------------------------------------ planets 1 and 2
const ROCK_FRAG = /* glsl */ `
  uniform vec3 uSunPos; uniform float uKind, uI; varying vec3 vN; varying vec3 vW; varying vec3 vO;
  ${NOISE}
  void main(){
    vec3 n = normalize(vN);
    vec3 p = normalize(vO);
    vec3 L = normalize(uSunPos - vW);
    vec3 col;
    if(uKind < 0.5){
      // grey, cratered: rims bright, floors dark, rays
      float a = fbm3(p * 6.0);
      float cr = 0.0;
      for(int i=0;i<3;i++){
        float S = 9.0 * pow(2.2, float(i));
        vec3 q = p * S; vec3 id = floor(q); vec3 f = fract(q) - 0.5;
        float h = hash13(id);
        float r = 0.18 + 0.2 * hash13(id + 3.0);
        float d = length(f - (vec3(hash13(id+1.0), hash13(id+2.0), hash13(id+5.0)) - 0.5) * 0.4);
        float rim = exp(-pow((d - r) / 0.04, 2.0)) - 0.6 * (1.0 - smoothstep(r * 0.6, r, d));
        cr += step(0.55, h) * rim * (0.6 / float(i + 1));
      }
      col = vec3(0.42, 0.4, 0.38) * (0.7 + 0.5 * a + 0.35 * cr);
    } else {
      // cloud-wrapped: pale butter-cream bands, warped
      vec3 q = p * 3.0;
      float w = fbm3(q + vec3(0.0, fbm3(q * 2.0) * 2.0, 0.0));
      float bands = 0.5 + 0.5 * sin(p.y * 14.0 + w * 5.0);
      col = mix(vec3(0.86, 0.78, 0.58), vec3(0.98, 0.93, 0.8), bands * 0.6 + w * 0.3);
    }
    float dif = clamp(dot(n, L), 0.0, 1.0);
    float term = smoothstep(-0.05, 0.25, dot(n, L));
    vec3 v = normalize(cameraPosition - vW);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0) * term * (uKind > 0.5 ? 0.5 : 0.0);
    gl_FragColor = vec4((col * dif * 1.35 + col * 0.004 + vec3(1.0, 0.95, 0.85) * rim) * uI, 1.0);
  }`;

export class Rock {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  constructor(radius: number, kind: 'mercury' | 'venus') {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uSunPos: { value: new THREE.Vector3() }, uKind: { value: kind === 'mercury' ? 0 : 1 }, uI: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: ROCK_FRAG,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 48), this.mat);
  }
  update(sunWorld: THREE.Vector3, i = 1) {
    this.mat.uniforms.uSunPos.value.copy(sunWorld);
    this.mat.uniforms.uI.value = i;
  }
}

// ------------------------------------------------------------------ orbit rings
export class Orbits {
  readonly ribbons: Ribbons;
  private readonly radii: number[];
  private readonly N = 160;
  constructor(radii: number[], color: THREE.ColorRepresentation, width = 0.9) {
    this.radii = radii;
    this.ribbons = new Ribbons(radii.length * this.N, color, width);
  }
  /** draw each ring around `center` in the plane with normal `up`; draw[i] 0..1 sweeps ring i on; dim 0..1 per ring */
  update(center: THREE.Vector3, up: THREE.Vector3, draw: number[], dim: number[], phase: number[] = []) {
    const x = new THREE.Vector3(1, 0, 0);
    if (Math.abs(up.dot(x)) > 0.9) x.set(0, 0, 1);
    const z = new THREE.Vector3().crossVectors(x, up).normalize();
    x.crossVectors(up, z).normalize();
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    this.radii.forEach((r, i) => {
      const ph = phase[i] ?? 0;
      for (let k = 0; k < this.N; k++) {
        const u0 = k / this.N;
        const u1 = (k + 1) / this.N;
        const a0 = ph + u0 * Math.PI * 2;
        const a1 = ph + u1 * Math.PI * 2;
        A.copy(center).addScaledVector(x, Math.cos(a0) * r).addScaledVector(z, Math.sin(a0) * r);
        B.copy(center).addScaledVector(x, Math.cos(a1) * r).addScaledVector(z, Math.sin(a1) * r);
        const on = u0 < (draw[i] ?? 0) ? (dim[i] ?? 1) : 0;
        this.ribbons.set(i * this.N + k, A, B, on);
      }
    });
    this.ribbons.flush();
  }
}
