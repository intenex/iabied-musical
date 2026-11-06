import * as THREE from 'three';
import { LD_U, LD_GLSL, NIGHT, type NightLight } from './ld-neon.ts';

/**
 * The sign shop's surfaces and lights on THE NIGHT's light model (internal to heroes/ld-signs.ts; builder D).
 *
 *   ldPaint({ map, data?, clearcoat?, bump?, rough?, wet?, metal?, env?, side? })
 *     a ShaderMaterial for painted and fired surfaces with a texture: the albedo from `map` (sRGB canvas), and
 *     from `data` (linear canvas) R = height (bump; also where the clearcoat is) and G = roughness. Lit by every
 *     sign's line light (ld-neon's ldShade: the neon around a plate tints it, the work lamp above it lights it),
 *     with a second, sharp clearcoat lobe (porcelain enamel's glass skin), the night's reflection, and the haze
 *     and low cloud (ldAtmos). The UV's x and y run along the mesh's local x and y (flat plates facing +z).
 *
 *   nightLight(root, collect)  registers a light with NIGHT (gathered while `root` is visible):
 *     collect(out) pushes { p0, p1, c } in WORLD space (c = linear colour × power)
 */

export interface PaintOpts {
  map: THREE.Texture;
  data?: THREE.Texture;
  /** 0..1 the glassy clearcoat (porcelain enamel ≈ 1) */
  clearcoat?: number;
  /** the lights' highlights on the paint itself (default 1); lower it where a bright tube's reflection washes over words */
  spec?: number;
  /** bump strength (the data's R channel as height) */
  bump?: number;
  /** base roughness when there's no data map */
  rough?: number;
  wet?: number;
  metal?: number;
  env?: number;
  side?: THREE.Side;
  /** a flat emissive added on top (rarely) */
  emissive?: THREE.ColorRepresentation;
}

export function ldPaint(o: PaintOpts) {
  // the shader decodes sRGB itself: hand it the canvas's raw values
  o.map.colorSpace = THREE.NoColorSpace;
  if (o.data) o.data.colorSpace = THREE.NoColorSpace;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...LD_U,
      uMap: { value: o.map },
      uData: { value: o.data ?? null },
      uHasData: { value: o.data ? 1 : 0 },
      uCoat: { value: o.clearcoat ?? 0 },
      uSpecK: { value: o.spec ?? 1 },
      uBump: { value: o.bump ?? 0 },
      uRough: { value: o.rough ?? 0.5 },
      uWet: { value: o.wet ?? 0 },
      uMetal: { value: o.metal ?? 0 },
      uEnvK: { value: o.env ?? 1 },
      uEmissive: { value: new THREE.Color(o.emissive ?? 0x000000) },
      uLevel: { value: 1 },
    },
    side: o.side ?? THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec2 vUv;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        mat3 m = mat3(modelMatrix);
        vN = normalize(m * normal);
        vT = normalize(m * vec3(1.0, 0.0, 0.0));
        vB = normalize(m * vec3(0.0, 1.0, 0.0));
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${LD_GLSL}
      uniform sampler2D uMap; uniform sampler2D uData; uniform float uHasData;
      uniform float uCoat, uSpecK, uBump, uRough, uWet, uMetal, uEnvK, uLevel; uniform vec3 uEmissive;
      varying vec3 vW; varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec2 vUv;
      void main(){
        vec3 N0 = normalize(vN);
        if(!gl_FrontFacing) N0 = -N0;
        vec3 alb = texture2D(uMap, vUv).rgb;
        alb = pow(alb, vec3(2.2));
        float rough = uRough; float h = 1.0;
        vec3 N = N0;
        if(uHasData > 0.5){
          vec4 d = texture2D(uData, vUv);
          h = d.r; rough = d.g;
          // bump from the height's slope along the plate's own axes
          float hx = texture2D(uData, vUv + vec2(0.0015, 0.0)).r - h;
          float hy = texture2D(uData, vUv + vec2(0.0, 0.0015)).r - h;
          N = normalize(N0 - (vT * hx + vB * hy) * uBump * 40.0);
        }
        alb *= (1.0 - 0.45 * uWet);
        rough = mix(rough, 0.07, uWet);
        vec3 V = normalize(cameraPosition - vW);
        vec3 dif, spec; ldShade(vW, N, V, rough, dif, spec);
        float nv = max(dot(N, V), 0.0);
        vec3 F0 = mix(vec3(0.04), alb, uMetal);
        vec3 F = F0 + (1.0 - F0) * pow(max(1.0 - nv, 0.0), 5.0) * (1.0 - rough);
        vec3 col = alb * (1.0 - uMetal) * dif * 0.318 + spec * F * uSpecK + F * ldEnv(reflect(-V, N)) * uEnvK * (0.25 + 0.75 * uWet);
        // the clearcoat: a glass skin over the enamel (where the height says enamel, not a chip)
        float coat = uCoat * smoothstep(0.55, 0.75, h);
        if(coat > 0.0){
          vec3 d2, s2; ldShade(vW, N0, V, 0.05, d2, s2);
          float nv0 = max(dot(N0, V), 0.0);
          float Fc = 0.04 + 0.96 * pow(max(1.0 - nv0, 0.0), 5.0);
          col = col * (1.0 - Fc * coat) + (min(s2 * 0.7, vec3(1.6)) + ldEnv(reflect(-V, N0)) * uEnvK * 0.6) * Fc * coat;
        }
        col = col * uLevel + uEmissive;
        gl_FragColor = vec4(ldAtmos(col, vW), 1.0);
      }`,
  });
}

/** register a light with NIGHT; `collect` pushes WORLD-space line lights while `root` is visible */
export function nightLight(root: THREE.Object3D, collect: (out: NightLight[]) => void) {
  const src = { root, collect };
  NIGHT.add(src);
  return { dispose: () => NIGHT.remove(src) };
}
