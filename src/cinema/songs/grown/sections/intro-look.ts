import * as THREE from 'three';

/**
 * Shared look for the intro / verse 1 / outro: one warm desk lamp (a spot
 * with a soft pool), a Cherenkov rim from behind, a blue point "emitter"
 * (the model's light), depth fog. All materials read the same uniform
 * objects, so a section poses the light once per sub-frame.
 */

export const lamp = {
  uLampPos: { value: new THREE.Vector3(-14, 16, -3) },
  uLampDir: { value: new THREE.Vector3(0.6, -0.8, 0.2).normalize() },
  uLampCol: { value: new THREE.Vector3(1.0, 0.84, 0.64).multiplyScalar(3.2) },
  /** cos of inner / outer cone half-angles */
  uLampCone: { value: new THREE.Vector2(Math.cos(0.35), Math.cos(0.9)) },
  /** distance where the light has fallen to half */
  uLampRange: { value: 30 },
  uRimDir: { value: new THREE.Vector3(0.4, 0.35, -1).normalize() },
  uRimCol: { value: new THREE.Vector3(0.24, 0.48, 1.0).multiplyScalar(0.35) },
  uGlowPos: { value: new THREE.Vector3(0, 0, 0) },
  uGlowCol: { value: new THREE.Vector3(0, 0, 0) },
  uGlowRange: { value: 1.0 },
  uAmb: { value: new THREE.Vector3(0.006, 0.007, 0.01) },
  /** a big soft bounce source (the lit page): direction it lies in, colour */
  uBounceDir: { value: new THREE.Vector3(0, 0, 1) },
  uBounceCol: { value: new THREE.Vector3(0, 0, 0) },
  uFogCol: { value: new THREE.Vector3(0.003, 0.004, 0.007) },
  uFogD: { value: 0.004 },
  uTime: { value: 0 },
};
export type LampUniforms = typeof lamp;

export const LAMP_GLSL = /* glsl */ `
  uniform vec3 uLampPos, uLampDir, uLampCol, uRimDir, uRimCol, uGlowPos, uGlowCol, uAmb, uFogCol, uBounceDir, uBounceCol;
  uniform vec2 uLampCone;
  uniform float uLampRange, uGlowRange, uFogD, uTime;
  // irradiance colour from the lamp at p (cone + soft falloff), L = direction to the lamp
  vec3 lampAt(vec3 p, out vec3 L){
    vec3 d = uLampPos - p; float r = length(d); L = d / max(r, 1e-4);
    float c = dot(-L, uLampDir);
    float cone = smoothstep(uLampCone.y, uLampCone.x, c);
    // a faint outer skirt so the pool edge is not a hard line
    cone = cone * 0.92 + 0.08 * smoothstep(uLampCone.y - 0.25, uLampCone.y, c);
    float att = 1.0 / (1.0 + (r*r) / (uLampRange*uLampRange));
    return uLampCol * cone * att;
  }
  vec3 glowAt(vec3 p, vec3 n){
    vec3 d = uGlowPos - p; float r = length(d);
    float w = clamp(dot(n, d / max(r, 1e-4)) * 0.8 + 0.2, 0.0, 1.0);
    return uGlowCol * w / (1.0 + (r*r) / (uGlowRange*uGlowRange));
  }
  vec3 fogMix(vec3 col, vec3 p){
    float d = length(cameraPosition - p);
    return mix(col, uFogCol, 1.0 - exp(-d * uFogD));
  }
  // engraving stripe coverage: thicker where lit
  float engraveL(float f, float lit, float wMin, float wMax){
    float w = mix(wMin, wMax, lit*lit);
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    return 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
  }
  // bump mapping from a screen-space height derivative (three.js perturbNormalArb)
  vec3 bumpNormal(vec3 surfPos, vec3 surfNorm, float h){
    vec2 dHdxy = vec2(dFdx(h), dFdy(h));
    vec3 vSigmaX = dFdx(surfPos); vec3 vSigmaY = dFdy(surfPos);
    vec3 R1 = cross(vSigmaY, surfNorm); vec3 R2 = cross(surfNorm, vSigmaX);
    float fDet = dot(vSigmaX, R1);
    vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
    return normalize(abs(fDet) * surfNorm - vGrad);
  }
`;

/**
 * The film's first light (sweep 10 round 8, critic 8 defect 5): `lampWarm`'s fast filament dips made the first lit frame
 * bright (the whole fan lit, 0.33 s), the next dim, then a ramp: one lone bright frame, the look of a glitch, as the
 * film's first picture. `lampCatch` is the same rise with one slow hesitation (a dip about 0.4 s long), so the lamp
 * catches over several frames. Used by the intro only; `?lampcatch=0` gives `lampWarm` back there.
 */
export const LAMP_CATCH = { amp: 0.3, rate: 15, decay: 4.5 };
export const LAMP_CATCH_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lampcatch') !== '0';
export function lampCatch(t: number, on: number) {
  if (t < on) return 0;
  const x = t - on;
  const u = Math.min(1, x / 0.9);
  const dip = Math.exp(-x * LAMP_CATCH.decay) * LAMP_CATCH.amp * Math.sin(x * LAMP_CATCH.rate);
  return Math.max(0, 1 - Math.pow(1 - u, 3) + dip * (1 - u));
}

/** tone the lamp for a moment: intensity multiplier and a slight flicker as it warms */
export function lampWarm(t: number, on: number, off = Infinity) {
  if (t < on) return 0;
  const u = Math.min(1, (t - on) / 0.9);
  // filament warm-up: fast rise, a couple of dips, settle
  const dip = Math.exp(-(t - on) * 5) * (0.35 * Math.sin((t - on) * 47) + 0.2 * Math.sin((t - on) * 83));
  const base = 1 - Math.pow(1 - u, 3);
  const v = Math.max(0, base + dip * (1 - u));
  if (t > off) return v * Math.max(0, 1 - (t - off) / 0.12) * (1 + 0.6 * Math.exp(-(t - off) * 30));
  return v;
}
