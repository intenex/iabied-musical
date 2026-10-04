import * as THREE from 'three';
import { NOISE } from '../../../glsl/common.glsl.ts';
import { FT } from '../palette.ts';

/**
 * THE WOODCUT (builder E; the bridge's medium: docs/storyboard-13.md › The look,
 * "br, the trailer: a woodcut"). A white-line woodcut printed in three blocks:
 * the KEY block is black ink, and every form is cut out of it as paper-white
 * lines; the tone is the WIDTH of the cuts (wide in the light, hairlines at the
 * terminator, nothing in shadow), never their brightness, because a print has
 * only paper and ink. A RED block prints THE GAP. A BLUE block prints the AI
 * (machine blue): wherever its glow reaches, the cuts take the blue ink. The
 * ink is never flat: it has voids where the paper shows through, and the cuts
 * have chisel character (they swell and taper, and break in the shade).
 *
 *   woodMat(o)  → ShaderMaterial for any mesh (pure: uniforms only; no three lights needed)
 *     o.mode    'axis' (cuts across an object-space axis: o.axis; turned and extruded forms) |
 *               'world' (across a world axis) | 'tri' (each face cut on its own diagonal: boxes, machines) |
 *               'radial' (rings round the object's y axis: dials, dishes, coils) |
 *               'around' (cuts running ALONG the object's y axis, spaced round it: robes, beards, fluted forms)
 *     o.dim     this part sits in shade (0..1 off its tone: a back wall, a recess)
 *     o.freq    cuts per world unit at the base octave (the on-screen spacing stays about o.px pixels:
 *               the octave changes with distance, so lines never swim or moiré)
 *     o.ink / o.paper  the two colours (o.paper is HDR: > 1 to read in the grade)
 *     o.wave    a cord: the mesh is laid along +x and waves in y/z with uniform uTime (see waveCord)
 *   setWoodLight(mat, L)   the scene's light for every woodcut material (key dir, rim dir, glow point)
 *   woodSky(o)  → Mesh     a back-faced sky sphere: the key block's uncut black (ink density, voids), and stars
 *                          cut as nicks and crosses (the bigger ones with rays), fixed to direction
 *   WOOD        the palette (linear colours)
 *
 * Every material shares one light object (WoodLight) so a shot sets the light once.
 */

export const WOOD = {
  ink: new THREE.Color('#0B0A09'),
  paper: new THREE.Color('#EFE6D2'),
  red: new THREE.Color(FT.gap),
  blue: new THREE.Color(FT.machine),
};

export interface WoodLight {
  /** key light direction (world, toward the light) and strength */
  key: THREE.Vector3;
  keyAmt: number;
  /** rim light direction (world, toward the light) and strength */
  rim: THREE.Vector3;
  rimAmt: number;
  /** a soft fill (0..1 of tone everywhere) */
  fill: number;
  /** the AI's glow: a point that lights cuts in machine blue */
  glowPos: THREE.Vector3;
  glowAmt: number;
  glowR: number;
  /** distance fog to ink (per unit) */
  fog: number;
}

export function woodLight(): WoodLight {
  return {
    key: new THREE.Vector3(-0.75, 0.6, 0.28).normalize(),
    keyAmt: 0.95,
    rim: new THREE.Vector3(0.6, 0.2, -0.75).normalize(),
    rimAmt: 0.45,
    fill: 0.0,
    glowPos: new THREE.Vector3(0, -1000, 0),
    glowAmt: 0,
    glowR: 1,
    fog: 0,
  };
}

const MODE = { axis: 0, world: 1, tri: 2, radial: 3, around: 4 } as const;

export interface WoodOpts {
  mode?: keyof typeof MODE;
  axis?: THREE.Vector3;
  freq?: number;
  /** on-screen cut spacing (px) */
  px?: number;
  warp?: number;
  ink?: THREE.ColorRepresentation;
  paper?: THREE.Color;
  /** paper brightness (HDR gain on the cut colour) */
  gain?: number;
  /** a second block colour printed over the cuts (e.g. the red block), 0..1 */
  tint?: THREE.ColorRepresentation;
  tintAmt?: number;
  /** cuts never thinner than this share of the spacing in the light (a bold block) */
  bold?: number;
  /** a self-lit part (the AI's core): emission in machine blue */
  emit?: number;
  /** 0..1 off the tone (a part in shade) */
  dim?: number;
  /** tone added everywhere (a bright part that must read: a pin, a needle) */
  lift?: number;
  /** how much of the AI's glow this part takes (default 1) */
  glowK?: number;
  side?: THREE.Side;
  transparent?: boolean;
  wave?: boolean;
}

export type WoodMat = THREE.ShaderMaterial & { userData: { light?: WoodLight } };

export function woodMat(L: WoodLight, o: WoodOpts = {}): WoodMat {
  const u = {
    uKey: { value: L.key },
    uKeyAmt: { value: L.keyAmt },
    uRimD: { value: L.rim },
    uRimAmt: { value: L.rimAmt },
    uFill: { value: L.fill },
    uGlowPos: { value: L.glowPos },
    uGlowAmt: { value: L.glowAmt },
    uGlowR: { value: L.glowR },
    uFogD: { value: L.fog },
    uMode: { value: MODE[o.mode ?? 'tri'] },
    uAxis: { value: (o.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
    uFreq: { value: o.freq ?? 30 },
    uWarp: { value: o.warp ?? 0.38 },
    uInk: { value: new THREE.Color(o.ink ?? WOOD.ink) },
    uPaper: { value: (o.paper ?? WOOD.paper).clone().multiplyScalar(o.gain ?? 1.15) },
    uBlue: { value: WOOD.blue.clone().multiplyScalar(1.6) },
    uTint: { value: new THREE.Color(o.tint ?? WOOD.red) },
    uTintAmt: { value: o.tintAmt ?? 0 },
    uBold: { value: o.bold ?? 0 },
    uEmit: { value: o.emit ?? 0 },
    uDim: { value: o.dim ?? 0 },
    uLift: { value: o.lift ?? 0 },
    uGlowK: { value: o.glowK ?? 1 },
    uOpacity: { value: 1 },
    uTime: { value: 0 },
    uWaveA: { value: 0 },
    uWaveLen: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent,
    defines: { WOOD_PX: (o.px ?? 6).toFixed(2), ...(o.wave ? { WOOD_WAVE: '' } : {}) },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      uniform float uTime, uWaveA, uWaveLen;
      void main(){
        vec3 p = position;
        vec3 nn = normal;
        #ifdef WOOD_WAVE
          // a cord laid along +x from 0 to uWaveLen: free at the far end (the cut), waving more toward it
          float s = clamp(p.x / uWaveLen, 0.0, 1.0);
          float amp = uWaveA * s * s;
          p.y += amp * (sin(p.x * 2.1 - uTime * 1.7) + 0.5 * sin(p.x * 4.3 - uTime * 2.9 + 1.0));
          p.z += amp * 0.8 * sin(p.x * 1.6 - uTime * 1.3 + 2.0);
        #endif
        vO = p;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * nn);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKey, uRimD, uGlowPos, uAxis, uInk, uPaper, uBlue, uTint;
      uniform float uKeyAmt, uRimAmt, uFill, uGlowAmt, uGlowR, uFogD, uMode, uFreq, uWarp, uTintAmt, uBold, uEmit, uDim, uLift, uGlowK, uOpacity;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      void main(){
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        // ---- light (a print's tone: 0 = solid ink, 1 = all paper)
        float key = clamp(dot(n, uKey), 0.0, 1.0) * uKeyAmt;
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.2) * clamp(dot(n, uRimD) * 0.7 + 0.45, 0.0, 1.0) * uRimAmt;
        vec3 gd = uGlowPos - vW;
        float gl = uGlowK * uGlowAmt * clamp(dot(n, normalize(gd)) * 0.6 + 0.4, 0.0, 1.0) / (1.0 + dot(gd, gd) / (uGlowR * uGlowR));
        float tone = clamp((key + rim + uFill) * (1.0 - uDim) + uLift + gl + uEmit, 0.0, 1.0);
        // ---- the cut field: s across the cuts, s2 along them
        vec3 an = abs(normalize(cross(dFdx(vO), dFdy(vO))));
        float s; float s2;
        if (uMode < 0.5) { s = dot(vO, uAxis); s2 = dot(vO, normalize(cross(uAxis, vec3(0.31, 0.83, 0.47)))); }
        else if (uMode < 1.5) { s = dot(vW, uAxis); s2 = dot(vW, normalize(cross(uAxis, vec3(0.31, 0.83, 0.47)))); }
        else if (uMode < 2.5) {
          if (an.y > max(an.x, an.z)) { s = dot(vO.xz, vec2(0.7071, 0.7071)); s2 = dot(vO.xz, vec2(0.7071, -0.7071)); }
          else if (an.x > an.z) { s = dot(vO.zy, vec2(0.6, 0.8)); s2 = dot(vO.zy, vec2(0.8, -0.6)); }
          else { s = dot(vO.xy, vec2(0.6, 0.8)); s2 = dot(vO.xy, vec2(0.8, -0.6)); }
        } else if (uMode < 3.5) { s = length(vO.xz); s2 = atan(vO.z, vO.x) * max(0.05, s); }
        else { float rr = max(0.02, length(vO.xz)); s = atan(vO.z, vO.x) * rr; s2 = vO.y; }
        // the hand of the cutter: a slow wobble across, so no two cuts are parallel, and a quicker tremor
        s += uWarp / uFreq * (vnoise(vec3(s2 * uFreq * 0.06, s * uFreq * 0.02, 3.7)) - 0.5) * 2.0;
        s += 0.35 * uWarp / uFreq * (vnoise(vec3(s2 * uFreq * 0.31, s * uFreq * 0.05, 5.1)) - 0.5);
        // constant on-screen spacing: the octave of uFreq that spaces cuts ~WOOD_PX px apart, blended
        float d = max(fwidth(s), 1e-7);
        float lev = clamp(log2(1.0 / (WOOD_PX * d * uFreq)), -5.0, 6.0);
        float F0 = uFreq * exp2(floor(lev));
        float fl = fract(lev);
        float f = s * F0;
        // the cut's width: tone → width (a hairline at the terminator, merging to white in full light)
        float idx = floor(f);
        // each gouge swells and tapers along its length (pressure), and each cut has its own weight
        float chisel = (0.4 + 1.15 * vnoise(vec3(s2 * F0 * 0.35, idx * 1.7, 0.3))) * (0.75 + 0.5 * fract(sin(idx * 12.9898) * 43758.5453));
        float w = mix(0.0, 0.9, pow(tone, 1.7)) * chisel;
        w = max(w, uBold * step(0.08, tone));
        // breaks in the shade: the cutter lifts the gouge
        float brk = smoothstep(0.3, 0.5, vnoise(vec3(s2 * F0 * 0.22, idx * 3.1, 9.0)) + tone * 0.8);
        float minW = 1.2 / WOOD_PX;
        float keep = smoothstep(minW * 0.3, minW * 0.9, w) * brk;
        w = max(w, minW);
        float a0 = fwidth(f) * 1.0;
        // the gouge's edge is never clean: it wanders a little along the cut
        float rag = 0.09 * (vnoise(vec3(s2 * F0 * 2.6, idx * 5.3, 7.0)) - 0.5);
        // the cuts are spaced by eye, not by ruler: each sits a little off its slot (less where it is wide)
        float jog = (fract(sin(idx * 78.233) * 43758.5453) - 0.5) * 0.32 * (1.0 - w);
        float L0 = 1.0 - smoothstep(w * 0.5 - a0, w * 0.5 + a0, abs(fract(f) - 0.5 + jog) + rag);
        float f1 = f * 2.0;
        float a1 = fwidth(f1) * 1.0;
        float w1 = w * (1.0 - 0.4 * fl);
        float jog1 = (fract(sin(floor(f1) * 78.233) * 43758.5453) - 0.5) * 0.32 * (1.0 - w1);
        float L1 = (1.0 - smoothstep(w1 * 0.5 - a1, w1 * 0.5 + a1, abs(fract(f1) - 0.5 + jog1) + rag)) * fl;
        float L = max(L0 * (1.0 - 0.3 * fl), L1) * keep;
        // the ink: voids where the paper shows through
        float vo = smoothstep(0.86, 0.97, vnoise(vW * 61.0 + 4.0)) * 0.35 + smoothstep(0.7, 1.0, vnoise(vW * 9.0)) * 0.05;
        vec3 inkC = uInk + uPaper * vo * 0.12;
        // the cut colour: paper, taking the blue block where the AI's glow reaches, the red block where tinted
        vec3 cut = uPaper;
        float bl = clamp(gl * 1.6 + uEmit, 0.0, 1.0);
        cut = mix(cut, uBlue, bl);
        cut = mix(cut, uTint * 1.25, uTintAmt);
        float fib = 0.9 + 0.2 * vnoise(vW * vec3(140.0, 30.0, 140.0));
        vec3 col = mix(inkC, cut * fib, L);
        col += uBlue * uEmit * 0.6;
        float fd = length(cameraPosition - vW);
        col = mix(col, uInk, 1.0 - exp(-fd * uFogD));
        gl_FragColor = vec4(col, uOpacity);
      }`,
  }) as WoodMat;
  mat.userData.light = L;
  return mat;
}

/** copy the shared light into a material's uniforms (call once per sub-frame per material, or use syncWood) */
export function syncWood(root: THREE.Object3D, L: WoodLight, t: number) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as WoodMat | WoodMat[] | undefined;
    if (!m) return;
    for (const x of Array.isArray(m) ? m : [m]) {
      if (!x.userData?.light || !x.uniforms) continue;
      const u = x.uniforms;
      u.uKey.value = L.key;
      u.uKeyAmt.value = L.keyAmt;
      u.uRimD.value = L.rim;
      u.uRimAmt.value = L.rimAmt;
      u.uFill.value = L.fill;
      u.uGlowPos.value = L.glowPos;
      u.uGlowAmt.value = L.glowAmt;
      u.uGlowR.value = L.glowR;
      u.uFogD.value = L.fog;
      u.uTime.value = t;
    }
  });
}

/**
 * The sky: the key block's uncut black (ink with uneven density and voids)
 * and the stars cut into it, fixed to direction (cube-face cells): most are
 * nicks, some crosses, the brightest little suns with cut rays.
 */
export function woodSky(o: { radius?: number; density?: number; cells?: number; seed?: number } = {}) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uInk: { value: WOOD.ink.clone() },
      uPaper: { value: WOOD.paper.clone().multiplyScalar(1.25) },
      uDensity: { value: o.density ?? 0.26 },
      uCells: { value: o.cells ?? 34 },
      uSeed: { value: o.seed ?? 3 },
      uBright: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main(){
        vD = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uPaper; uniform float uDensity, uCells, uSeed, uBright;
      varying vec3 vD;
      ${NOISE}
      // a star cut in the block: a nick (dot), a cross of two cuts, or a little sun with rays
      float star(vec2 q, float sz, float kind, float rot, float aa){
        float c = cos(rot), s = sin(rot);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        float r = length(q);
        float dotv = 1.0 - smoothstep(sz * 0.35 - aa, sz * 0.35 + aa, r);
        if (kind < 0.82) return dotv;
        // two crossed cuts, tapering
        float t1 = max(0.0, 1.0 - abs(q.x) / (sz * 2.4));
        float t2 = max(0.0, 1.0 - abs(q.y) / (sz * 2.4));
        float cx = (1.0 - smoothstep(sz * 0.08 * t1 - aa, sz * 0.08 * t1 + aa, abs(q.y))) * step(0.001, t1);
        float cy = (1.0 - smoothstep(sz * 0.08 * t2 - aa, sz * 0.08 * t2 + aa, abs(q.x))) * step(0.001, t2);
        float v = max(dotv, max(cx, cy));
        if (kind > 0.96) {
          // rays: eight cuts round a disc
          float a = atan(q.y, q.x);
          float ray = pow(abs(cos(a * 4.0)), 18.0) * (1.0 - smoothstep(sz * 1.2, sz * 3.6, r)) * step(sz * 0.6, r);
          v = max(v, smoothstep(0.4, 0.6, ray));
          v = max(v, 1.0 - smoothstep(sz * 0.55 - aa, sz * 0.55 + aa, r));
        }
        return v;
      }
      void main(){
        vec3 d = normalize(vD);
        vec3 ad = abs(d);
        vec2 uv; float face;
        if (ad.x > ad.y && ad.x > ad.z) { uv = d.yz / ad.x; face = d.x > 0.0 ? 0.0 : 1.0; }
        else if (ad.y > ad.z) { uv = d.xz / ad.y; face = d.y > 0.0 ? 2.0 : 3.0; }
        else { uv = d.xy / ad.z; face = d.z > 0.0 ? 4.0 : 5.0; }
        float v = 0.0;
        for (int L = 0; L < 2; L++) {
          float cells = uCells * (L == 0 ? 1.0 : 2.6);
          vec2 g = uv * cells;
          vec2 id = floor(g);
          vec2 fp = fract(g) - 0.5;
          float h = hash12(id + face * 37.0 + uSeed * 11.0 + float(L) * 91.0);
          if (h < uDensity * (L == 0 ? 0.5 : 0.7)) {
            vec2 off = vec2(hash12(id + 3.1 + face), hash12(id + 7.7 + face)) - 0.5;
            vec2 q = fp - off * 0.6;
            float big = hash12(id + 13.3 + face);
            float sz = (L == 0 ? mix(0.04, 0.15, big * big * big) : mix(0.025, 0.055, big));
            float kind = L == 0 ? big : 0.0;
            float aa = fwidth(g.x) * 0.9;
            v = max(v, star(q, sz, kind, hash12(id + 5.5) * 3.14, aa));
          }
        }
        // the ink: uneven density (a hand-inked block) and voids where the paper shows through
        float den = fbm3(d * 3.0 + uSeed);
        float voids = smoothstep(0.88, 1.0, vnoise(d * 340.0)) * 0.5 + smoothstep(0.7, 0.95, fbm3(d * 22.0)) * 0.06;
        vec3 ink = uInk * (0.8 + 0.5 * den) + uPaper * voids * 0.07;
        vec3 col = mix(ink, uPaper * (0.92 + 0.16 * vnoise(d * 900.0)), v * uBright);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(o.radius ?? 600, 64, 32), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}
