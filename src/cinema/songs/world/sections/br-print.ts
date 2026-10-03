import * as THREE from 'three';
import { PRINT_GLSL, PRINT_VERT, PRINT_SHARED, paperTexture, disp } from '../../../heroes/wd-print.ts';
import { WD } from '../palette.ts';

/**
 * Builder D's own print shaders for the bridge (br), on top of the woodblock look's GLSL (heroes/wd-print.ts
 * PRINT_GLSL): every colour is a display hex laid on washi, exact under printGrade(cin).
 *   discMaterial(o)  a flat disc with a RADIAL bokashi (the printer's wipe from the rim in, or out): the
 *                    globes' oceans and the hot Earth's heat halo. Uniforms uIn, uOut (display colours),
 *                    uR0, uR1 (the wipe, as fractions of the radius), uR (radius, local units), uDensity, uAlpha.
 */

const DISC_FRAG = /* glsl */ `
uniform vec3 uIn, uOut, uPaperCol;
uniform float uR0, uR1, uR, uDensity, uAlpha, uSeed, uRing, uGrainAmt;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
${PRINT_GLSL}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 paper = wdPaper(px);
  vec3 sheet = uPaperCol * (1.0 + paper.x * 0.06 + paper.y * 0.015) - paper.z * 0.1;
  vec2 p = vLocal.xy / uR;
  float r = length(p);
  float ang = atan(p.y, p.x);
  // the wipe's irregular edge and its streaks along the stroke
  float wob = (wdNoise(vec2(ang * 2.5 + uSeed, 0.5)) - 0.5) * 0.08 + (wdNoise(vec2(ang * 30.0, r * 4.0) + uSeed) - 0.5) * 0.05;
  float b = clamp((r + wob - uR0) / (uR1 - uR0), 0.0, 1.0);
  vec3 ink = mix(uIn, uOut, b);
  float fw = fwidth(r);
  // a ring mask (uRing > 0: only the band from uR0 to 1 is printed, fading out at the rim: a halo)
  float a = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
  if(uRing > 0.5) a *= smoothstep(uR0 - fw, uR0 + fw, r) * (1.0 - smoothstep(0.35, 1.0, b + wob));
  float g = wdGrain(vLocal.xy * 1.3 + uSeed * 7.0, 1.6, 0.25);
  float dens = uDensity * wdTake(px, paper, g, uGrainAmt);
  vec3 col = wdLay(sheet, ink, clamp(dens, 0.0, 1.05));
  if(a < 0.003) discard;
  gl_FragColor = vec4(wdToHDR(col), a * uAlpha);
}`;

export interface DiscOpts {
  inner: string;
  outer: string;
  /** the wipe, as fractions of the radius (from inner colour at r0 to outer at r1) */
  r0?: number;
  r1?: number;
  radius: number;
  /** a halo: only the band from r0 out to the rim is printed, fading outward */
  ring?: boolean;
  density?: number;
  grain?: number;
  seed?: number;
  alpha?: number;
}

export function discMaterial(o: DiscOpts) {
  const m = new THREE.ShaderMaterial({
    vertexShader: PRINT_VERT,
    fragmentShader: DISC_FRAG,
    uniforms: {
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uSlip: { value: new THREE.Vector2(0, 0) },
      uIn: { value: disp(o.inner) },
      uOut: { value: disp(o.outer) },
      uPaperCol: { value: disp(WD.washi) },
      uR0: { value: o.r0 ?? 0 },
      uR1: { value: o.r1 ?? 1 },
      uR: { value: o.radius },
      uDensity: { value: o.density ?? 1 },
      uAlpha: { value: o.alpha ?? 1 },
      uSeed: { value: o.seed ?? 1 },
      uRing: { value: o.ring ? 1 : 0 },
      uGrainAmt: { value: o.grain ?? 0.5 },
    },
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true } as never,
  });
  return m;
}

/** set a disc material's two colours (display hex) */
export function setDisc(m: THREE.ShaderMaterial, inner: string, outer: string) {
  m.uniforms.uIn.value.copy(disp(inner));
  m.uniforms.uOut.value.copy(disp(outer));
}

/** mix two display hex colours (k 0..1) → hex */
export function mixHex(a: string, b: string, k: number) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  return '#' + ca.lerp(cb, Math.min(1, Math.max(0, k))).getHexString();
}
