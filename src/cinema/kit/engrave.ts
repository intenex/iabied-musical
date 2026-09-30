import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * Engraving material for ordinary meshes: bone-white lines on near-black,
 * lines thicken in the key light and vanish in shadow (the look of the
 * CHERENKOV 3D world). Stripe field options:
 *  - 'contour': iso-lines of height (plus warp) -> terrain, bodies
 *  - 'axis':    rings along a local axis -> tubes, columns, hulls
 *  - 'hatch':   two crossing families in object space -> machines, props
 * Emissive Cherenkov glow can be driven per-vertex (attribute `glow`) or
 * globally (uGlow), and fades with a height/distance mask.
 */

export interface EngraveOpts {
  mode?: 'contour' | 'axis' | 'hatch';
  freq?: number;
  axis?: THREE.Vector3;
  warp?: number;
  line?: THREE.ColorRepresentation;
  base?: THREE.ColorRepresentation;
  glow?: THREE.ColorRepresentation;
  glowAmt?: number;
  keyDir?: THREE.Vector3;
  rim?: THREE.ColorRepresentation;
  rimAmt?: number;
  fog?: THREE.ColorRepresentation;
  fogDensity?: number;
  side?: THREE.Side;
}

export function engraveMaterial(o: EngraveOpts = {}) {
  const mode = o.mode ?? 'contour';
  return new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uFreq: { value: o.freq ?? 18 },
      uAxis: { value: (o.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
      uWarp: { value: o.warp ?? 0.4 },
      uLine: { value: new THREE.Color(o.line ?? 0xece6d8) },
      uBase: { value: new THREE.Color(o.base ?? 0x020305) },
      uGlowCol: { value: new THREE.Color(o.glow ?? 0x3d7bff) },
      uGlow: { value: o.glowAmt ?? 0 },
      uKey: { value: (o.keyDir ?? new THREE.Vector3(-0.5, 0.8, 0.4)).clone().normalize() },
      uRim: { value: new THREE.Color(o.rim ?? 0x4d8cff) },
      uRimAmt: { value: o.rimAmt ?? 0.6 },
      uFog: { value: new THREE.Color(o.fog ?? 0x030408) },
      uFogD: { value: o.fogDensity ?? 0.02 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vGlow;
      attribute float glow;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal);
        vGlow = glow;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFreq, uWarp, uGlow, uRimAmt, uFogD, uOpacity;
      uniform vec3 uAxis, uLine, uBase, uGlowCol, uKey, uRim, uFog;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vGlow;
      ${NOISE}
      float lines(float f, float lit){
        float w = mix(0.03, 0.5, lit*lit);
        float x = abs(fract(f) - 0.5);
        float aa = fwidth(f) * 1.3;
        return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
      }
      void main(){
        vec3 n = normalize(vN);
        if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        float dif = clamp(dot(n, uKey), 0.0, 1.0);
        float f;
        ${mode === 'contour'
          ? 'vec3 q = vW + uWarp*vec3(fbm3(vW*0.35), fbm3(vW*0.35+7.1), fbm3(vW*0.35+3.3)); f = dot(q, uAxis) * uFreq;'
          : mode === 'axis'
            ? 'f = dot(vO, uAxis) * uFreq + uWarp*fbm3(vO*2.0);'
            : 'f = (vO.x*0.8 + vO.y*0.6) * uFreq;'}
        float L = lines(f, dif);
        ${mode === 'hatch' ? 'L = max(L, lines((vO.y*0.8 - vO.z*0.6) * uFreq, dif*0.7) * smoothstep(0.1, 0.5, 1.0 - dif));' : ''}
        vec3 col = mix(uBase, uLine * (0.03 + 1.4*dif), L);
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        col += uRim * rim * uRimAmt * (0.4 + 0.6*L);
        col += uGlowCol * (uGlow + vGlow) * (0.6 + 0.4*L);
        float d = length(cameraPosition - vW);
        col = mix(col, uFog, 1.0 - exp(-d*uFogD));
        gl_FragColor = vec4(col, uOpacity);
      }`,
  });
}

/** add a zero `glow` attribute so engraveMaterial works on any geometry */
export function withGlow(g: THREE.BufferGeometry, value = 0) {
  const n = g.getAttribute('position').count;
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(value), 1));
  return g;
}
