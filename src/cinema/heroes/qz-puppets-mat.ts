import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE PUPPETS' MATERIALS (internal to heroes/qz-puppets.ts, builder B).
 *
 * One physical material per puppet, shared by all its sculpted meshes. Each
 * vertex carries the distance to the boundary of 8 surface regions (baked by
 * qz-puppets-mesh.ts), so region edges (a neckline, a glove's cuff, a lip line)
 * stay crisp at any zoom; per region: colour, roughness, metal, clearcoat,
 * sheen, and a procedural surface written in the real medium:
 *
 *   resin      painted resin: a satin coat, faint sculpting-tool strokes, rouge
 *   sequins    a gold sequin gown: overlapping discs on a hex lattice, each tilted
 *              its own way so each catches its own spot, on a dark backing
 *   satin      opera gloves: a fine knit and a soft sheen
 *   comb       a platinum beehive: comb grooves swept up the hive, strand sheen
 *   pomade     the skeptic's oiled comb-over: fine grooves across the scalp
 *   tweed      brown tweed: a herringbone twill with flecks of colour and fuzz
 *   poplin     a white shirt
 *   satinTie   the red bow tie
 *   gloss      lips, liner, mouth, teeth: plain glossy paint
 *
 * The patterns read the REST position (before skinning), so cloth weave and
 * sequins stay glued to the surface as the puppet moves.
 */

export type Medium = 'resin' | 'sequins' | 'satin' | 'comb' | 'pomade' | 'tweed' | 'poplin' | 'satinTie' | 'gloss';

export interface RegionLook {
  color: number;
  rough: number;
  metal?: number;
  coat?: number;
  sheen?: number;
  /** colour gathered in crevices (from the baked AO), and how much */
  cavity?: number;
  cavityAmt?: number;
  medium: Medium;
}

const lin = (hex: number) => new THREE.Color(hex);
const v3 = (c: THREE.Color) => `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
const f1 = (x: number) => x.toFixed(4);
const MEDIA: Medium[] = ['resin', 'sequins', 'satin', 'comb', 'pomade', 'tweed', 'poplin', 'satinTie', 'gloss'];

export interface PuppetMatOpts {
  regions: RegionLook[];
  env?: THREE.Texture;
  envI?: number;
  skinned?: boolean;
  /** the comb grooves' axis (the beehive's centre line, figure space) */
  hiveAxis?: [number, number];
  /** hair regions get anisotropic sheen bands along their strands: strand flow 'up' (beehive) or 'back' (combed back) */
  hairFlow?: 'up' | 'back';
  /** where on the face the rouge sits (figure space centres, radius) and its colour */
  rouge?: { at: [number, number, number][]; r: number; color: number; amt: number };
  /** the replacement face's seam height (figure space y) and the front it shows on (z above) */
  seam?: { y: number; z: number; amt: number };
  /** painted strokes on the skin (rest space): tapered segments a → b, width wa → wb, in a colour (cat-eye wings) */
  paint?: { a: [number, number, number]; b: [number, number, number]; wa: number; wb: number; color: number }[];
}

export function puppetMaterial(o: PuppetMatOpts) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.25, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.5 });
  if (o.env) {
    m.envMap = o.env;
    m.envMapIntensity = o.envI ?? 0.35;
  }
  const R = o.regions.slice(0, 8);
  while (R.length < 8) R.push({ color: 0xff00ff, rough: 0.5, medium: 'gloss' });
  const arr = (f: (l: RegionLook) => string) => R.map(f).join(', ');
  const rouge = o.rouge ?? { at: [[0, -10, 0]], r: 0.001, color: 0xffffff, amt: 0 };
  const seam = o.seam ?? { y: -10, z: 0, amt: 0 };
  const hive = o.hiveAxis ?? [0, 0];
  const uniforms = { uTime: { value: 0 } };
  const vpars = /* glsl */ `
attribute vec4 regA;
attribute vec4 regB;
attribute float ao;
varying vec4 vRegA;
varying vec4 vRegB;
varying float vAO;
varying vec3 vRest;
varying vec3 vRestN;
varying vec3 vHairT;`;
  const fpars = /* glsl */ `
${NOISE}
varying vec4 vRegA;
varying vec4 vRegB;
varying float vAO;
varying vec3 vRest;
varying vec3 vRestN;
varying vec3 vHairT;
uniform float uTime;
const vec3 RCOL[8] = vec3[8](${arr((l) => v3(lin(l.color)))});
const vec3 RCAV[8] = vec3[8](${arr((l) => v3(lin(l.cavity ?? 0x000000)))});
const float RROUGH[8] = float[8](${arr((l) => f1(l.rough))});
const float RMETAL[8] = float[8](${arr((l) => f1(l.metal ?? 0))});
const float RCOAT[8] = float[8](${arr((l) => f1(l.coat ?? 0))});
const float RSHEEN[8] = float[8](${arr((l) => f1(l.sheen ?? 0))});
const float RCAVA[8] = float[8](${arr((l) => f1(l.cavityAmt ?? 0.4))});
const int RMED[8] = int[8](${arr((l) => String(MEDIA.indexOf(l.medium)))});
float rw[8];
vec3 pCol; vec3 pCav; float pRough; float pMetal; float pCoat; float pSheen; float pCavA; float pH;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hsh2(vec2 p){ return vec2(hsh(p), hsh(p + 17.31)); }
// three's bump perturbation for any procedural height
vec3 bumpN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN);
  vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
// an AA'd 0..1 ridge at integer lines of f (width w in cycles)
float ridge(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.2; return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x); }
// fade a pattern out as it gets finer than a pixel (no shimmer)
float fineFade(float f){ return 1.0 - smoothstep(0.25, 0.6, fwidth(f)); }

// ---- media: each returns a height (mm-ish, scaled later) and edits pCol / pRough
float mResin(vec3 p, int i){
  // faint sculpting-tool strokes: short directional rakes in the resin, and the paint's orange-peel
  float st = fbm3(vec3(p.x * 160.0, p.y * 55.0, p.z * 160.0) + 3.1);
  float peel = vnoise(p * 900.0);
  float rake = ridge(p.y * 420.0 + 6.0 * fbm3(p * 30.0), 0.18) * smoothstep(0.55, 0.75, fbm3(p * 22.0 + 9.0));
  pCol *= 0.97 + 0.06 * st;
  return 0.25 * peel * fineFade(p.x * 900.0) + 0.5 * rake * fineFade(p.y * 420.0) + 0.6 * st;
}
float mSequins(vec3 p){
  // a hex lattice of 6 mm sequins in cylindrical coordinates round the body
  float th = atan(p.x, p.z);
  vec2 q = vec2(th * 0.16, p.y) / 0.0058;
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(q, r) - h;
  vec2 b = mod(q - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = q - g;
  float d = length(g);
  float disc = 1.0 - smoothstep(0.46, 0.5, d);
  vec2 tilt = (hsh2(id) - 0.5) * 2.0;
  float hue = hsh(id + 3.7);
  float f = fineFade(q.x);
  // each sequin a tilted mirror: its own slope; the centre hole; the backing between
  float hgt = disc * (dot(g, tilt) * 0.55 + 0.35) * f;
  hgt -= (1.0 - smoothstep(0.08, 0.12, d)) * 0.3 * f;
  vec3 gold = pCol * mix(vec3(0.9, 0.84, 0.78), vec3(1.1, 1.02, 0.86), hue);
  float on = disc * f + (1.0 - f);
  pCol = mix(pCol * 0.62, gold, on);
  pRough = mix(0.5, mix(0.16, 0.3, hue), on);
  pMetal = mix(0.35, 0.8, on);
  return hgt * 1.2;
}
float mSatin(vec3 p){
  // a fine knit running down the glove
  float k = ridge(p.y * 1400.0 + sin(p.x * 900.0) * 0.4, 0.5) * fineFade(p.y * 1400.0);
  float c = ridge((p.x + p.z) * 700.0, 0.3) * fineFade((p.x + p.z) * 700.0);
  pCol *= 0.985 + 0.03 * k;
  return 0.25 * k + 0.1 * c;
}
float mComb(vec3 p){
  // set hair: fine, dense comb grooves wrapping round the hive in a slow upward spiral (the way a beehive is
  // wound), gently warped; finer strands inside each groove; an even lacquered tone (no wood grain)
  vec2 c = p.xz - vec2(${f1(hive[0])}, ${f1(hive[1])});
  float th = atan(c.x, c.y);
  float s = th * (120.0 / 6.28318) + p.y * 38.0 + 0.55 * fbm3(p * 40.0);
  float fs = fineFade(s);
  float gr = ridge(s, 0.28) * fs;
  float fine = ridge(s * 3.0 + 0.8 * fbm3(p * 160.0), 0.35) * fineFade(s * 3.0);
  pCol *= 1.0 - 0.2 * gr - 0.07 * fine;
  pCol *= 0.95 + 0.07 * fbm3(p * 22.0);
  // the roots at the hairline a shade darker (a 1960s bleach)
  pCol *= mix(0.84, 1.0, smoothstep(1.6, 1.7, p.y));
  pRough = mix(pRough * 0.8, pRough + 0.12, gr);
  return -0.6 * gr - 0.2 * fine;
}
float mPomade(vec3 p){
  // only the head is hair (the same dark glossy paint does his horn buttons and brogues)
  if (p.y < 1.36) return 0.0;
  // oiled strands combed across the top (left to right), a little wavy; the short sides combed back and down,
  // going grey at the temples (salt and pepper)
  bool top = p.y > 1.596;
  // the sides combed back: grooves running front to back, sweeping down a little toward the nape
  float s = top ? (p.z + 0.012 * sin(p.x * 60.0)) * 900.0 + 2.0 * fbm3(p * 60.0) : (p.y - 0.25 * p.z) * 1500.0 + 2.5 * fbm3(p * 70.0);
  float gr = ridge(s, 0.3) * fineFade(s);
  float grey = top ? 0.0 : 0.18 + smoothstep(1.55, 1.5, p.y) * smoothstep(0.0, 0.035, p.z) * 0.35 + 0.3 * step(0.6, vnoise(vec3(p.x * 300.0, p.y * 2500.0, p.z * 300.0))) * fineFade(p.y * 2500.0);
  pCol = mix(pCol, vec3(0.42, 0.4, 0.38), grey);
  pCol *= 1.0 - 0.28 * gr;
  return -0.6 * gr;
}
float mTweed(vec3 p, vec3 n){
  // brown tweed, readable at a medium shot: a herringbone twill (columns of diagonal ribs alternating
  // direction), heathered yarn (the colour drifts from warm to cool brown), coloured flecks of rust, moss and
  // cream, and a soft fuzz that catches the light
  float u = abs(n.x) > 0.75 ? p.z : (atan(p.x, p.z) * 0.18);
  float v = p.y;
  float w = 0.014;
  float col = floor(u / w);
  float dir = mod(col, 2.0) * 2.0 - 1.0;
  float d = (v + dir * mod(u, w)) * 620.0;
  float rib = ridge(d, 0.5) * fineFade(d);
  float edge = ridge(u / w, 0.07) * fineFade(u / w);
  float heather = fbm3(p * 55.0);
  float fl = hsh(floor(p.xy * 900.0) + floor(p.z * 900.0) * 7.0);
  vec3 fleck = fl > 0.975 ? vec3(1.25, 0.62, 0.32) : fl > 0.955 ? vec3(0.55, 0.72, 0.42) : fl > 0.94 ? vec3(1.35, 1.22, 1.0) : vec3(1.0);
  pCol *= (0.8 + 0.3 * rib) * (0.86 + 0.26 * heather) * (1.0 - 0.2 * edge);
  pCol *= mix(vec3(1.0), fleck, fineFade(p.x * 900.0));
  pCol *= mix(vec3(1.0), vec3(0.92, 0.97, 1.05), smoothstep(0.55, 0.8, heather));
  return 0.8 * rib - 0.5 * edge + 0.35 * vnoise(p * 1400.0) * fineFade(p.x * 1400.0);
}
float mPoplin(vec3 p){
  float a = ridge(p.y * 2200.0, 0.5) * fineFade(p.y * 2200.0);
  pCol *= 0.97 + 0.04 * a;
  return 0.15 * a;
}
float mSatinTie(vec3 p){
  float a = ridge((p.x * 0.7 + p.y) * 1600.0, 0.5) * fineFade((p.x * 0.7 + p.y) * 1600.0);
  return 0.12 * a;
}

void puppetRegions(){
  vec4 wa = clamp(0.5 - vRegA / max(fwidth(vRegA), vec4(1e-6)), 0.0, 1.0);
  vec4 wb = clamp(0.5 - vRegB / max(fwidth(vRegB), vec4(1e-6)), 0.0, 1.0);
  float s = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0));
  if (s < 1e-4) { wa = vec4(1.0, 0.0, 0.0, 0.0); s = 1.0; }
  wa /= s; wb /= s;
  rw[0] = wa.x; rw[1] = wa.y; rw[2] = wa.z; rw[3] = wa.w; rw[4] = wb.x; rw[5] = wb.y; rw[6] = wb.z; rw[7] = wb.w;
  vec3 col = vec3(0.0); vec3 cav = vec3(0.0); float rough = 0.0; float metal = 0.0; float coat = 0.0; float sh = 0.0; float cava = 0.0; float hgt = 0.0;
  for (int i = 0; i < 8; i++) {
    float w = rw[i];
    if (w < 1e-3) continue;
    pCol = RCOL[i]; pRough = RROUGH[i]; pMetal = RMETAL[i];
    float h = 0.0;
    int md = RMED[i];
    if (md == 0) h = mResin(vRest, i);
    else if (md == 1) h = mSequins(vRest);
    else if (md == 2) h = mSatin(vRest);
    else if (md == 3) h = mComb(vRest);
    else if (md == 4) h = mPomade(vRest);
    else if (md == 5) h = mTweed(vRest, vRestN);
    else if (md == 6) h = mPoplin(vRest);
    else if (md == 7) h = mSatinTie(vRest);
    col += w * pCol; rough += w * pRough; metal += w * pMetal; hgt += w * h;
    cav += w * RCAV[i]; coat += w * RCOAT[i]; sh += w * RSHEEN[i]; cava += w * RCAVA[i];
  }
  // rouge on the cheeks (painted with a soft brush)
  {
    float rg = 0.0;
    ${rouge.at.map((c) => `rg = max(rg, exp(-dot(vRest - ${v3(new THREE.Color(c[0], c[1], c[2]))}, vRest - ${v3(new THREE.Color(c[0], c[1], c[2]))}) / ${f1(rouge.r * rouge.r)}));`).join('\n    ')}
    col = mix(col, col * ${v3(lin(rouge.color))}, ${f1(rouge.amt)} * rg * rw[0]);
  }
  // painted strokes (a brush's taper; crisp at any zoom)
  ${(o.paint ?? [])
    .map(
      (st) => `{
    vec3 pa = vRest - ${v3(new THREE.Color(st.a[0], st.a[1], st.a[2]))};
    vec3 ba = ${v3(new THREE.Color(st.b[0] - st.a[0], st.b[1] - st.a[1], st.b[2] - st.a[2]))};
    float hh = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float dd = length(pa - ba * hh) - mix(${f1(st.wa)}, ${f1(st.wb)}, hh);
    float m = 1.0 - smoothstep(-0.5, 0.5, dd / max(fwidth(dd), 1e-6));
    col = mix(col, ${v3(lin(st.color))}, m * rw[0]);
    rough = mix(rough, 0.25, m * rw[0]);
  }`,
    )
    .join('\n  ')}
  // the replacement face's seam: a hairline groove across the front of the face
  {
    float sd = abs(vRest.y - ${f1(seam.y)}) / max(fwidth(vRest.y), 1e-6);
    float line = (1.0 - smoothstep(0.6, 1.8, sd)) * smoothstep(${f1(seam.z - 0.02)}, ${f1(seam.z + 0.01)}, vRest.z) * ${f1(seam.amt)};
    col *= 1.0 - 0.45 * line * rw[0];
    hgt -= 0.6 * line;
  }
  pCol = col; pCav = cav; pRough = rough; pMetal = metal; pCoat = coat; pSheen = sh; pCavA = cava; pH = hgt;
}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${vpars}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRegA = regA; vRegB = regB; vAO = ao; vRest = position; vRestN = normal;
        {
          // the hair's strand direction on the surface (up the hive, or combed back), to view space
          vec3 dir = ${o.hairFlow === 'back' ? 'vec3(0.0, -0.15, -1.0)' : 'vec3(0.0, 1.0, -0.25)'};
          vec3 tR = normalize(dir - normal * dot(dir, normal) + 1e-4);
          vHairT = normalMatrix * tR;
        }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${fpars}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\npuppetRegions();\ndiffuseColor.rgb = mix(pCol, pCav, (1.0 - vAO) * pCavA);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = pRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = pMetal;')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n{ vec2 dH = vec2(dFdx(pH), dFdy(pH)) * 0.0011; normal = bumpN(-vViewPosition, normal, dH, faceDirection); }',
      )
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= pCoat;\n#endif\n#ifdef USE_SHEEN\nmaterial.sheenColor *= pSheen;\n#endif',
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        ${o.hairFlow ? `{
          vec3 tV = normalize(vHairT);
          vec3 vv = normalize(-vViewPosition);
          vec3 L = normalize((viewMatrix * vec4(0.3, 0.85, 0.45, 0.0)).xyz);
          vec3 Hh = normalize(L + vv);
          float th = dot(tV, Hh) + 0.12 * (vnoise(vRest * 300.0) - 0.5);
          float kk = pow(sqrt(max(0.0, 1.0 - th * th)), 90.0) * 0.9 + pow(sqrt(max(0.0, 1.0 - (th - 0.18) * (th - 0.18))), 24.0) * 0.25;
          float lum = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * 0.3, vec3(0.3, 0.5, 0.2));
          reflectedLight.directSpecular += rw[3] * kk * lum * vec3(1.0, 0.93, 0.8) * 1.4;
        }` : ''}`,
      )
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float a = mix(1.0, vAO, 0.85); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1.0, a, 0.5); reflectedLight.indirectSpecular *= a; }');
  };
  m.customProgramCacheKey = () => `qz-puppet-${o.regions.map((r) => r.medium + r.color).join('-')}-${rouge.amt}-${seam.y}-${(o.paint ?? []).length}-${o.hairFlow ?? ''}`;
  return Object.assign(m, { qzUniforms: uniforms });
}

/** the eyes: glossy painted resin balls (sclera, a radial iris, the pupil) */
export function eyeMaterial(iris: number, env?: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.02 });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.5;
  }
  const ic = lin(iris);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEyeP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEyeP;\nconst vec3 IRIS = ${v3(ic)};`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 p = normalize(vEyeP);
          float r = length(p.xy) * step(0.0, p.z);
          float ang = atan(p.y, p.x);
          vec3 sclera = vec3(0.93, 0.88, 0.8) * (0.9 + 0.1 * p.z);
          sclera = mix(sclera, vec3(0.86, 0.68, 0.6), smoothstep(0.7, 1.0, length(p.xy)) * 0.4);
          float fib = 0.8 + 0.2 * sin(ang * 52.0 + sin(ang * 11.0) * 2.5) * sin(ang * 17.0 + 1.3);
          vec3 iris = IRIS * mix(1.5, 0.55, smoothstep(0.1, 0.42, r)) * fib;
          float ring = smoothstep(0.33, 0.42, r);
          iris = mix(iris, IRIS * 0.18, ring);
          iris = mix(iris, vec3(0.62, 0.42, 0.16), (1.0 - smoothstep(0.17, 0.25, r)) * 0.55);
          float inIris = 1.0 - smoothstep(0.415, 0.435, r);
          float pupil = 1.0 - smoothstep(0.165, 0.18, r);
          vec3 c = mix(sclera, iris, inIris);
          c = mix(c, vec3(0.008), pupil);
          if (p.z < 0.0) c = sclera;
          diffuseColor.rgb = c;
        }`,
      );
  };
  return m;
}

/** the cornea: a clear dome over the iris that only adds its reflection, plus a crisp catchlight (a key light
 *  up and left of camera, reflected in the glossy paint) */
export function corneaMaterial(env?: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.01, specularIntensity: 1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  if (env) {
    m.envMap = env;
    m.envMapIntensity = 0.9;
  }
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 vv = normalize(vViewPosition);
        vec3 L = normalize(vec3(-0.45, 0.55, 1.0));
        vec3 H = normalize(L - vv);
        float nh = max(dot(normalize(vNormal), H), 0.0);
        float spot = smoothstep(0.9965, 0.9985, nh);
        totalEmissiveRadiance += vec3(1.6, 1.55, 1.45) * spot;
      }`,
    );
  };
  return m;
}
