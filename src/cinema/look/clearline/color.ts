import * as THREE from 'three';

/**
 * CLEAR LINE colour: design in display colours, land exactly on them.
 *
 * The Cinema's final pass always runs an AgX filmic curve (post.glsl.ts). A cel
 * look lives or dies on its flat colours, so Clear Line shades in DISPLAY sRGB
 * (the hex you pick is the colour you see) and the presenter converts each
 * finished pixel through the exact inverse of that curve before handing it to
 * the Cinema. With the grade left neutral (see neutralGrade) the round trip is
 * the identity, give or take the vignette and grain.
 *
 * Emissive light (the pendant bulb, the laptop screen, the moon, lit windows)
 * is flagged per pixel as "glow" and pushed past the inverse into real HDR, so
 * only those things bloom.
 */

// AgX in/out matrices exactly as in post.glsl.ts (GLSL mat3 is column-major; these are the rows)
const IN_M = new THREE.Matrix3().set(
  0.842479062253094, 0.0784335999999992, 0.0792237451477643,
  0.0423282422610123, 0.878468636469772, 0.0791661274605434,
  0.0423756549057051, 0.0784336, 0.879142973793104,
);
const OUT_M = new THREE.Matrix3().set(
  1.19687900512017, -0.0980208811401368, -0.0990297440797205,
  -0.0528968517574562, 1.15190312990417, -0.0989611768448433,
  -0.0529716355144438, -0.0980434501171241, 1.15107367264116,
);
const IN_INV = IN_M.clone().invert();
const OUT_INV = OUT_M.clone().invert();

/** a THREE.Matrix3 as a GLSL mat3 constructor (column-major) */
const glslMat3 = (m: THREE.Matrix3) => `mat3(${Array.from(m.elements).map((v) => v.toFixed(10)).join(',')})`;

/**
 * GLSL: srgb ↔ linear, the AgX contrast polynomial's inverse and the full
 * display → scene inverse (`invAgx(srgb)` returns the HDR value the Cinema
 * maps back to `srgb`).
 */
export const COLOR_GLSL = /* glsl */ `
vec3 srgbToLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linToSrgb(vec3 c){ return mix(12.92*c, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float agxPoly(float x){ float x2=x*x, x4=x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
float agxPolyD(float x){ float x2=x*x, x4=x2*x2; return 93.0*x4*x - 200.7*x4 + 127.84*x2*x - 20.604*x2 + 0.8596*x + 0.1191; }
float agxPolyInv(float y){
  y = clamp(y, -0.00232, 0.9986);
  // monotonic on [0,1]: a bracketed Newton (falls back to bisection when a step leaves the bracket)
  float lo = 0.0, hi = 1.0, x = clamp(0.25 + 0.6 * y, 0.0, 1.0);
  for (int i = 0; i < 10; i++) {
    float f = agxPoly(x) - y;
    if (f > 0.0) hi = x; else lo = x;
    float xn = x - f / max(agxPolyD(x), 1e-3);
    x = (xn <= lo || xn >= hi) ? 0.5 * (lo + hi) : xn;
  }
  return x;
}
const mat3 AGX_OUT_INV = ${glslMat3(OUT_INV)};
const mat3 AGX_IN_INV = ${glslMat3(IN_INV)};
vec3 invAgxLin(vec3 d){
  vec3 c4 = pow(clamp(d, 0.0, 0.985), vec3(1.0/2.2));
  vec3 c3 = AGX_OUT_INV * c4;
  vec3 c2 = vec3(agxPolyInv(c3.r), agxPolyInv(c3.g), agxPolyInv(c3.b));
  vec3 c1 = exp2(c2 * 16.49999 - 12.47393);
  return max(AGX_IN_INV * c1, 0.0);
}
vec3 invAgx(vec3 srgb){ return invAgxLin(srgbToLin(clamp(srgb, 0.0, 1.0))); }
`;

/** a grade that leaves the presenter's colours untouched (set after cin.begin()) */
export function neutralGrade(g: import('../../cinema.ts').Grade, o: { bloom?: number; vignette?: number; grain?: number } = {}) {
  g.exposure = 1;
  g.bloom = o.bloom ?? 0;
  g.bloomRadius = 0.85;
  g.halation = 0;
  g.vignette = o.vignette ?? 0.14;
  g.aberration = 0;
  g.grain = o.grain ?? 0.012;
  g.lift = [0, 0, 0];
  g.gamma = [1, 1, 1];
  g.gain = [1, 1, 1];
  g.saturation = 1;
  g.contrast = 1;
}

/** '#RRGGBB' → THREE.Color holding the raw sRGB components (no colour management) */
export function srgb(hex: string | number): THREE.Color {
  const c = new THREE.Color();
  c.setHex(typeof hex === 'number' ? hex : parseInt(hex.replace('#', ''), 16), THREE.LinearSRGBColorSpace);
  return c;
}

/** mix two raw-sRGB colours */
export const mixC = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);
