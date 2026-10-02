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
    // distance from the corner it caught at, broken up by paper-like noise
    float d = length(q - o) / maxD + (fbm(q * 3.0 + 4.0) - 0.5) * 0.28 + (fbm(q * 14.0) - 0.5) * 0.05;
    // flame tongues: the front licks upward (screen up)
    float tongue = fbm(vec2(q.x * 9.0, q.y * 2.2 - uTime * 3.5)) ;
    float front = uP * 1.45 - 0.2;
    float x = d - front - (tongue - 0.45) * 0.07;
    float burned = 1.0 - smoothstep(-0.012, 0.0, x);
    float scorch = (1.0 - smoothstep(0.0, 0.11, x)) * step(0.0, x);
    // the flame band: white-hot at the line, Cherenkov blue a little further, fading out
    float band = exp(-abs(x) / 0.012) + 0.55 * exp(-max(x, 0.0) / 0.04) * step(0.0, x);
    float flick = 0.7 + 0.6 * vn(q * 40.0 + uTime * 9.0);
    vec3 hot = vec3(0.85, 0.93, 1.0) * 14.0;
    vec3 blue = uCol * 6.0;
    vec3 flame = mix(blue, hot, exp(-abs(x) / 0.006)) * band * flick * step(0.001, uP);
    // embers in the char just behind the front, then a few rising sparks in the black
    float behind = clamp(-x, 0.0, 1.0);
    vec2 cell = floor(q * 90.0);
    float e = step(0.985, h21(cell)) * exp(-behind / 0.06) * burned;
    vec3 emb = uCol * 4.0 * e;
    vec2 sq = q * 18.0 + vec2(0.0, -uTime * 2.4);
    vec2 sc = floor(sq);
    vec2 sf = fract(sq) - 0.5 - (vec2(h21(sc), h21(sc + 7.0)) - 0.5) * 0.6;
    float spark = step(0.988, h21(sc + 3.1)) * smoothstep(0.1, 0.0, length(sf)) * uEmber * burned;
    vec3 col = flame + emb + uCol * 3.0 * spark;
    float a = max(burned, scorch * 0.55);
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
