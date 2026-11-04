import * as THREE from 'three';
import { IC } from '../palette.ts';

/**
 * Sparkle for builder B's sections (intro, outro, v1): GPU points that draw
 * their own lens blur (they skip the sub-frame lens jitter and grow into
 * flat, energy-conserving bokeh discs by their distance from the focus, the
 * way dust.ts does), so out-of-focus lights read as smooth commercial bokeh,
 * never as eight sub-frame copies.
 *
 *   BokehLights  a field of tiny coloured fairy lights (static, a slow twinkle):
 *                the soft bokeh behind a product shot (and, reflected, in the mirror)
 *   SparkleBurst four-point star glints that burst from a point at t0 and drift,
 *                twinkle and fade (the "cream" pop, the title)
 */

const LENS_VERT = /* glsl */ `
  uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uBase;
  // the main camera draws its own bokeh; any other camera (the mirror's) projects normally
  vec4 lensMV(vec3 p){ return uBase > 0.5 ? uBaseView * modelMatrix * vec4(p, 1.0) : modelViewMatrix * vec4(p, 1.0); }
  vec4 lensClip(vec4 mv){ return uBase > 0.5 ? uBaseProj * mv : projectionMatrix * mv; }
  float lensSize(vec4 mv, float core, out float soft, out float energy){
    float z = max(0.05, -mv.z);
    float coc = uBase > 0.5 ? uCoC * abs(1.0/z - 1.0/uFocus) : 0.0;
    float size = max(core, coc);
    soft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    energy = clamp((core*core) / (size*size), 0.01, 1.0);
    return size;
  }
`;

export class BokehLights {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, o: { n?: number; center?: THREE.Vector3; size?: THREE.Vector3; colors?: string[]; seed?: number } = {}) {
    const n = o.n ?? 160;
    const c0 = o.center ?? new THREE.Vector3(0, 2, -8);
    const sz = o.size ?? new THREE.Vector3(16, 6, 3);
    const cols = (o.colors ?? [IC.pink, IC.mint, IC.cream, IC.butter, IC.pink, IC.cream]).map((h) => new THREE.Color(h));
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const s0 = o.seed ?? 1;
    const h = (i: number, k: number) => {
      const x = Math.sin((i + 1) * 12.9898 + k * 78.233 + s0 * 31.7) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < n; i++) {
      pos[i * 3] = c0.x + (h(i, 1) - 0.5) * sz.x;
      pos[i * 3 + 1] = c0.y + (h(i, 2) - 0.5) * sz.y;
      pos[i * 3 + 2] = c0.z + (h(i, 3) - 0.5) * sz.z;
      const c = cols[Math.floor(h(i, 4) * cols.length) % cols.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      seed[i] = h(i, 5);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uBase: { value: 1 }, uTime: { value: 0 }, uAmt: { value: 1 }, uScale: { value: 1 }, uMinCoC: { value: 0 } },
      vertexShader: /* glsl */ `
        ${LENS_VERT}
        attribute float seed; attribute vec3 color; uniform float uTime, uAmt, uScale, uMinCoC;
        varying vec3 vC; varying float vSoft;
        void main(){
          vec4 mv = lensMV(position);
          gl_Position = lensClip(mv);
          float z = max(0.05, -mv.z);
          float core = uScale * (0.5 + 1.2*seed) * uPxH * 0.0016 / z;
          float soft, energy;
          float size = lensSize(mv, core, soft, energy);
          // a background plate can be held at a minimum bokeh (px at 1080) even when the lens is stopped down
          float mn = uMinCoC * (0.7 + 0.6*seed) * uPxH / 1080.0;
          if (uBase > 0.5 && size < mn) { energy *= (size*size)/(mn*mn); size = mn; soft = 1.0; }
          gl_PointSize = clamp(size, 1.0, 260.0);
          float tw = 0.65 + 0.35*sin(uTime*(1.2 + 2.0*seed) + seed*40.0);
          vC = color * uAmt * tw * energy * (0.6 + 1.8*fract(seed*7.3)) * 3.0;
          vSoft = soft;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          // a lens's bokeh: flat with a slightly brighter rim, a little onion ring; in focus a soft point
          float disc = 0.8 + 0.25*smoothstep(0.62, 0.95, r);
          float fall = mix(pow(max(1.0 - r, 0.0), 2.0), disc, vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vC * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.onBeforeRender = (_r, _s, cam) => {
      this.mat.uniforms.uBase.value = !this.mainCamera || cam === this.mainCamera ? 1 : 0;
    };
  }
  /** the Cinema's camera (anything else, e.g. a mirror, projects these normally) */
  mainCamera?: THREE.Camera;
  update(t: number, amt = 1, minCoC = 0) {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uAmt.value = amt;
    this.mat.uniforms.uMinCoC.value = minCoC;
    this.points.visible = amt > 0.001;
  }
}

export class SparkleBurst {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, n = 140, colors: string[] = [IC.cream, IC.pink, IC.mint, '#FFFFFF', IC.butter]) {
    const g = new THREE.BufferGeometry();
    const dir = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const cs = colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 91.17 + k * 13.7) * 43758.5453;
        return x - Math.floor(x);
      };
      const u = h(1) * 2 - 1;
      const ph = h(2) * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = 0.4 + h(3) * 1.0;
      dir[i * 3] = Math.cos(ph) * s * sp;
      dir[i * 3 + 1] = (u * 0.7 + 0.35) * sp;
      dir[i * 3 + 2] = Math.sin(ph) * s * sp;
      const c = cs[Math.floor(h(4) * cs.length) % cs.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      seed[i] = h(5);
    }
    g.setAttribute('position', new THREE.BufferAttribute(dir, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uBase: { value: 1 }, uAge: { value: -1 }, uOrigin: { value: new THREE.Vector3() }, uSpread: { value: 1 }, uAmt: { value: 1 }, uSize: { value: 1 } },
      vertexShader: /* glsl */ `
        ${LENS_VERT}
        attribute float seed; attribute vec3 color; uniform float uAge, uSpread, uAmt, uSize; uniform vec3 uOrigin;
        varying vec3 vC; varying float vSoft; varying float vRot;
        void main(){
          float a = max(0.0, uAge - seed*0.12);
          // fast out, drag to a drift, a little gravity
          float travel = (1.0 - exp(-a*4.0)) * 0.55 + a*0.05;
          vec3 p = uOrigin + position * travel * uSpread + vec3(0.0, -0.08*a*a, 0.0);
          vec4 mv = lensMV(p);
          gl_Position = lensClip(mv);
          float z = max(0.05, -mv.z);
          float life = smoothstep(0.0, 0.05, a) * (1.0 - smoothstep(0.5 + seed*0.6, 1.2 + seed*0.6, a));
          float tw = 0.5 + 0.5*sin(a*(18.0 + 20.0*seed) + seed*30.0);
          float core = uSize * (0.012 + 0.02*seed) * uPxH / z;
          float soft, energy;
          float size = lensSize(mv, core, soft, energy);
          gl_PointSize = clamp(size, 1.0, 220.0);
          vC = color * uAmt * life * (0.4 + 0.6*tw) * energy * 9.0;
          vSoft = soft;
          vRot = seed*6.283 + a*2.0;
          if (uAge < 0.0) vC = vec3(0.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vSoft; varying float vRot;
        void main(){
          vec2 c = (gl_PointCoord - 0.5) * 2.0;
          float cs = cos(vRot), sn = sin(vRot);
          c = mat2(cs, -sn, sn, cs) * c;
          float r = length(c);
          if (r > 1.0) discard;
          // a four-point star glint in focus, a soft disc out of focus
          float star = exp(-abs(c.x)*14.0) * exp(-abs(c.y)*2.2) + exp(-abs(c.y)*14.0) * exp(-abs(c.x)*2.2);
          star += exp(-r*r*18.0)*1.5;
          float disc = (0.8 + 0.2*smoothstep(0.6, 0.95, r)) * (1.0 - smoothstep(0.9, 1.0, r));
          float f = mix(star, disc * 0.6, vSoft);
          gl_FragColor = vec4(vC * f, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.onBeforeRender = (_r, _s, cam) => {
      this.mat.uniforms.uBase.value = !this.mainCamera || cam === this.mainCamera ? 1 : 0;
    };
  }
  mainCamera?: THREE.Camera;
  /** burst at t0 from origin (world), spread = radius scale */
  update(t: number, t0: number, origin: THREE.Vector3, spread = 1, amt = 1, size = 1) {
    const age = t - t0;
    this.mat.uniforms.uAge.value = age;
    this.mat.uniforms.uOrigin.value.copy(origin);
    this.mat.uniforms.uSpread.value = spread;
    this.mat.uniforms.uAmt.value = amt;
    this.mat.uniforms.uSize.value = size;
    this.points.visible = age > -0.01 && age < 3;
  }
}
