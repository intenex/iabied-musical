import * as THREE from 'three';
import { ORDER } from './forms.ts';

/**
 * Soft light that isn't a line: a pool of lamplight on the table, the bulb's
 * halo, a screen's face, the moon's haze. An additive quad with a gaussian
 * (ellipse) or soft-rectangle falloff; depth-tested, never writes depth.
 *   const g = new GlowQuad({ w, h, color, intensity, shape: 'ellipse' | 'rect', soft })
 *   g.mesh.position / quaternion; g.set(intensity, color?)
 */
const VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uI, uSoft, uRect; uniform sampler2D tMap; uniform float uUseMap;
varying vec2 vUv;
void main(){
  vec2 q = vUv * 2.0 - 1.0;
  float a;
  if (uRect > 0.5) {
    vec2 d = max(abs(q) - (1.0 - uSoft), 0.0) / max(uSoft, 1e-3);
    a = exp(-dot(d, d) * 3.0);
  } else {
    a = exp(-dot(q, q) * uSoft);
  }
  vec3 c = uColor * uI * a;
  if (uUseMap > 0.5) c *= texture2D(tMap, vUv).rgb;
  gl_FragColor = vec4(c, 0.0);
}`;

export interface GlowOpts {
  w: number;
  h: number;
  color: THREE.ColorRepresentation;
  intensity?: number;
  shape?: 'ellipse' | 'rect';
  /** ellipse: falloff sharpness (3 = soft, 8 = tighter); rect: edge softness 0..1 */
  soft?: number;
  side?: THREE.Side;
  order?: number;
  map?: THREE.Texture;
}

export class GlowQuad {
  readonly mesh: THREE.Mesh;
  readonly u: Record<string, THREE.IUniform>;
  constructor(o: GlowOpts) {
    this.u = {
      uColor: { value: new THREE.Color(o.color) },
      uI: { value: o.intensity ?? 1 },
      uSoft: { value: o.soft ?? (o.shape === 'rect' ? 0.15 : 4) },
      uRect: { value: o.shape === 'rect' ? 1 : 0 },
      tMap: { value: o.map ?? null },
      uUseMap: { value: o.map ? 1 : 0 },
    };
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: o.side ?? THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), m);
    this.mesh.renderOrder = o.order ?? ORDER.glow;
    this.mesh.frustumCulled = false;
  }
  set(i: number, color?: THREE.ColorRepresentation) {
    this.u.uI.value = i;
    if (color !== undefined) (this.u.uColor.value as THREE.Color).set(color);
  }
}

/** a camera-facing glow (bulb halo, moon haze): call face(cam) every sub-frame */
export class GlowBall extends GlowQuad {
  constructor(o: Omit<GlowOpts, 'h' | 'shape'>) {
    super({ ...o, h: o.w, shape: 'ellipse' });
  }
  face(cam: THREE.Camera) {
    this.mesh.quaternion.copy(cam.quaternion);
  }
}
