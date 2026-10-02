import * as THREE from 'three';
import { HC } from '../palette.ts';

/**
 * CODA · THE BLUE BURN (builder E): on the last button chord the whole desk
 * ignites in Cherenkov-blue flame from one corner and burns away to black in a
 * few frames. A full-frame layer drawn last in the scene (clip-space quad, no
 * depth): everything behind the front is black char, the front is a band of
 * blue-white flame with tongues licking upward, a scorch darkens just ahead of
 * it; after the burn a few blue embers drift up in the dark. It goes through the
 * HDR pipeline, so the flame blooms, takes grain and motion-blurs across the
 * sub-frames. Premultiplied blending: colour adds light, alpha takes the image away.
 *
 *   const burn = new Burn(); group.add(burn.mesh)
 *   burn.set({ p, t, aspect, origin })   every sub-frame: p 0 → 1 the front's sweep (≥ 1: all black)
 */
const VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
  uniform float uP, uTime, uAspect, uEmber;
  uniform vec2 uOrigin;
  uniform vec3 uCol;
  varying vec2 vUv;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 x){ vec2 i = floor(x); vec2 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 x){ float s = 0.0, a = 0.5; for(int k = 0; k < 5; k++){ s += a * vn(x); x = x * 2.03 + 17.1; a *= 0.5; } return s; }
  void main(){
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    vec2 o = vec2(uOrigin.x * uAspect, uOrigin.y);
    float maxD = length(vec2(uAspect, 1.0));
    // distance from the corner it caught at, broken up like paper burning
    float d = length(q - o) / maxD + (fbm(q * 3.0 + 4.0) - 0.5) * 0.22 + (fbm(q * 13.0) - 0.5) * 0.045;
    float front = uP * 1.3 - 0.15;
    // tongues: the flame licks forward and upward in places
    float lick = pow(fbm(vec2(q.x * 7.0 + 3.0, q.y * 2.6 - uTime * 4.0)), 2.0) * 0.06;
    float x = d - front - lick;
    float burned = 1.0 - smoothstep(-0.006, 0.0, x);
    // the scorch just ahead: the paper browns and darkens before it catches
    float scorch = (1.0 - smoothstep(0.0, 0.07, x)) * step(0.0, x);
    // the flame: a thin white-hot line, a Cherenkov body licking ahead of it, gone within a few cm
    float flick = 0.75 + 0.5 * vn(q * 36.0 + vec2(0.0, -uTime * 10.0));
    float line = exp(-abs(x) / 0.0035);
    float body = exp(-max(x, 0.0) / 0.018) * smoothstep(-0.004, 0.002, x) * (0.5 + 0.5 * fbm(vec2(q.x * 18.0, q.y * 9.0 - uTime * 7.0)));
    vec3 flame = (vec3(0.8, 0.9, 1.0) * 3.0 * line + uCol * 2.8 * body) * flick * step(0.001, uP);
    // embers in the char just behind the line
    float behind = clamp(-x, 0.0, 1.0);
    vec2 ec = q * 70.0;
    vec2 ei = floor(ec);
    vec2 ef = fract(ec) - 0.5;
    float e = step(0.93, h21(ei)) * smoothstep(0.32, 0.0, length(ef)) * exp(-behind / 0.03) * burned;
    // afterwards, a few sparks drift up through the dark and go out
    vec2 sq = q * 9.0 + vec2(0.0, -uTime * 0.9);
    vec2 sc = floor(sq);
    vec2 sf = fract(sq) - 0.5 - (vec2(h21(sc), h21(sc + 7.0)) - 0.5) * 0.7;
    float spark = step(0.965, h21(sc + 3.1)) * smoothstep(0.06, 0.0, length(sf)) * uEmber * burned * (0.5 + 0.5 * sin(uTime * 9.0 + h21(sc) * 30.0));
    vec3 col = flame + uCol * 3.0 * e + uCol * 2.2 * spark;
    float a = max(burned, scorch * 0.6);
    // the scorch's colour: a warm brown film over the image
    col += vec3(0.05, 0.02, 0.0) * scorch * (1.0 - burned);
    gl_FragColor = vec4(col, a);
  }`;

export class Burn {
  readonly mesh: THREE.Mesh;
  private u = {
    uP: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uEmber: { value: 1 },
    uOrigin: { value: new THREE.Vector2(0, 0) },
    uCol: { value: new THREE.Color(HC.cherenkov) },
  };
  constructor() {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10000;
  }
  /** p: the sweep (0 nothing .. 1 everything burned); origin: the corner it catches (uv, 0..1, y up); ember: 0..1 the drifting sparks */
  set(o: { p: number; t: number; aspect: number; origin?: { x: number; y: number }; ember?: number }) {
    this.mesh.visible = o.p > 0.0001;
    this.u.uP.value = o.p;
    this.u.uTime.value = o.t;
    this.u.uAspect.value = o.aspect;
    this.u.uEmber.value = o.ember ?? 1;
    if (o.origin) this.u.uOrigin.value.set(o.origin.x, o.origin.y);
  }
}
