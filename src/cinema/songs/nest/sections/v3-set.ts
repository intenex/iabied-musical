import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CN } from '../palette.ts';

/**
 * VERSE 3's set pieces (builder D). The sky, the hill, the grass, the moonlight
 * rig, the birds, the nests and the instrument are the shared heroes (builder A:
 * heroes/cn-world.ts, cn-birds.ts, cn-nest.ts; builder C: heroes/cn-compass.ts).
 *
 *   stoneMaterial(env, colour, rough, scale, bump)  weathered moonlit rock: mottled,
 *                                  lichen, quartz speck, a world-space bump, damp hollows
 *   slabGeometry(r, h, seed)       a big flat river rock (the plinth, the perch, a ledge)
 *   boulderGeometry(seed)          a rounded field boulder (a nest can sit on its crown)
 *   Embers(lens, spots)            the festival of nests far off: warm lens-blurred glows
 *   River(curve, width)            moonlit water: a ribbon whose ripples glint
 *   Wind(n, seg)                   drawn wind streaks (pale streamlines that flow)
 *
 * Units: metres. All pure functions of time (update(t)).
 */

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** smooth 2D value noise (JS), deterministic */
export function vn2(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const r = (a: number, b: number) => h1(a * 57.13 + b * 113.7);
  const a = r(ix, iz);
  const b = r(ix + 1, iz);
  const c = r(ix, iz + 1);
  const d = r(ix + 1, iz + 1);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1;
}
export function fbm2(x: number, z: number, oct = 4) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vn2(x * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

/** GLSL noise shared by this file's shaders */
export const NOISE_GLSL = /* glsl */ `
  float v3h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
  float v3n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(v3h(i), v3h(i+vec3(1,0,0)), f.x), mix(v3h(i+vec3(0,1,0)), v3h(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(v3h(i+vec3(0,0,1)), v3h(i+vec3(1,0,1)), f.x), mix(v3h(i+vec3(0,1,1)), v3h(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float v3f(vec3 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*v3n(p); p *= 2.03; a *= 0.5; } return s; }
`;

// ---------------------------------------------------------------- stone material + a big slab
/**
 * Weathered moonlit rock (the plinth, the boulder, the ledges): mottled albedo,
 * pale lichen, quartz speckle, a bumped surface (pits and grain from a height
 * noise, so the moonlight rakes across real texture) and damp, glossier hollows.
 * scale = noise frequency per local unit (raise it for small rocks).
 */
/**
 * A stone's SECOND SCALE (stoneMaterial's `finish`; sweep 10 round 9: the plinth read as a grey lump with one scale of
 * bumps). Each layer's strength, 0 = none:
 *   crack   hairline fissures: long winding lines a few millimetres wide, dark, cut into the bump
 *   grain   millimetre grit and pits in the bump and the albedo (the first scale's pits are 2 to 6 cm)
 *   lichen  crisp crustose patches on the up-facing stone, pale grey-green and ochre, matte, a darker rim
 *   strata  bedding lines round the shoulders, below `top` (m above the object's origin)
 *   damp    the bare stone and its cracks a little glossier, so a low light rakes a sheen across it
 *   clean   [x, z, half x, half z] (m, from the object's origin): inside it cracks and lichen fade out, so what lies
 *           on the stone there (the 7 x 13 rows) keeps a plain ground
 *   nest    optional [x, z, r0, r1] (m, from the object's origin; sweep 10 round 10): the lichen (only the lichen) is
 *           gone within r0 of (x, z) and fades back in by r1, so no pale patch lies under or against what stands
 *           there (the grand nest); its strength per shot is `material.userData.finNestK.value` (0 = round 9's
 *           lichen). Without it the shader is the one it was
 * A material built without `finish` compiles the shader it always did.
 */
export interface StoneFinish {
  crack: number;
  grain: number;
  lichen: number;
  strata: number;
  top: number;
  damp: number;
  clean: [number, number, number, number];
  nest?: [number, number, number, number];
}
const FINISH_GLSL = /* glsl */ `
  uniform vec4 uFin; uniform vec2 uFin2; uniform vec4 uFinClean;
  float gFinCrk = 0.0, gFinLic = 0.0;
  float finClean(vec3 so){
    vec2 d = abs(so.xz - uFinClean.xy) - uFinClean.zw;
    return 1.0 - 0.9 * (1.0 - smoothstep(0.0, 0.14, max(d.x, d.y)));
  }
  float finCrack(vec3 q){
    vec3 w = q*0.5 + 0.42*vec3(v3n(q*1.9 + 5.0), v3n(q*1.9 + 9.0), v3n(q*1.9 + 13.0));
    float m = smoothstep(0.38, 0.62, v3n(q*0.7 + 31.0));
    float a = 1.0 - smoothstep(0.0, 0.0035, abs(v3n(w) - 0.5));
    float b = 1.0 - smoothstep(0.0, 0.006, abs(v3n(w*2.7 + 17.0) - 0.5));
    return max(a * (0.35 + 0.65*m), b * 0.55 * m);
  }
  float finLichenF(vec3 q){ return v3f(q*1.5 + 21.0) + 0.05*(v3n(q*26.0) - 0.5); }
  float finStrata(vec3 q){ return v3n(vec3(q.x*0.9, q.y*30.0 + 2.0*v3n(q*1.3), q.z*0.9)); }
`;
export function stoneMaterial(env: THREE.Texture, color: THREE.ColorRepresentation = CN.stone, rough = 0.62, scale = 1, bump = 1, finish?: StoneFinish) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5, envMap: env, envMapIntensity: 0.035 });
  // StoneFinish.nest's strength (0..1), shared with the compiled program: the section sets it per shot
  if (finish?.nest) m.userData.finNestK = { value: 1 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSc = { value: scale };
    sh.uniforms.uBump = { value: bump };
    // noise in world-space metres, so non-uniformly scaled rocks don't stretch their grain, but
    // measured from the object's own origin: the sin-hash noise turns to stripes at big coordinates
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSO = mat3(modelMatrix) * position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSc, uBump; varying vec3 vSO;\n' + NOISE_GLSL + `
        float rockH(vec3 q){ return v3f(q*4.0)*0.6 + v3n(q*19.0)*0.25 - 0.35*smoothstep(0.55, 0.8, v3f(q*7.0 + 3.7)); }`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 q = vSO * uSc;
         float mot = v3f(q*2.6);
         float fine = v3n(q*31.0);
         float speck = step(0.86, v3n(q*150.0));
         float lich = smoothstep(0.58, 0.7, v3f(q*9.0 + 7.0)) * smoothstep(0.62, 0.5, v3n(q*40.0)) * smoothstep(-0.3, 0.6, vNormal.y);
         diffuseColor.rgb *= 0.5 + 0.62*mot + 0.18*fine;
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.25, 1.3, 1.1), lich*0.5);
         diffuseColor.rgb += vec3(0.07)*speck;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         {
           // bump from the height field's world-space gradient (finite differences: stable under
           // the lens jitter, no screen-space derivative streaks); taken into view space
           vec3 q = vSO * uSc;
           float e = 0.012;
           float h0 = rockH(q);
           vec3 g = vec3(rockH(q + vec3(e, 0.0, 0.0)) - h0, rockH(q + vec3(0.0, e, 0.0)) - h0, rockH(q + vec3(0.0, 0.0, e)) - h0) / e;
           vec3 gv = mat3(viewMatrix) * g;
           gv -= dot(gv, normal) * normal;
           normal = normalize(normal - gv * 0.018 * uBump);
         }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + 0.3*(v3n(vSO*uSc*12.0) - 0.5) - 0.25*smoothstep(0.55, 0.8, v3f(vSO*uSc*9.0 + 3.7)), 0.18, 1.0);');
    if (!finish) return;
    // ---- the second scale (StoneFinish): only a material built with `finish` carries these lines
    const F = finish;
    sh.uniforms.uFin = { value: new THREE.Vector4(F.crack, F.grain, F.lichen, F.strata) };
    sh.uniforms.uFin2 = { value: new THREE.Vector2(F.top, F.damp) };
    sh.uniforms.uFinClean = { value: new THREE.Vector4(...F.clean) };
    if (F.nest) {
      sh.uniforms.uFinNest = { value: new THREE.Vector4(...F.nest) };
      sh.uniforms.uFinNestK = m.userData.finNestK;
    }
    const one = (src: string, from: string, to: string) => {
      if (src.split(from).length !== 2) console.warn('[cn-stone] finish: patch anchor not found once: ' + from.slice(0, 40));
      return src.replace(from, to);
    };
    let fs = sh.fragmentShader;
    // its noise, and the height field with the fissures' grooves and the grit
    fs = one(fs, 'float rockH(vec3 q){', FINISH_GLSL + (F.nest ? 'uniform vec4 uFinNest; uniform float uFinNestK;\n' : '') + 'float rockH(vec3 q){');
    // (the bump's four samples first, then rockF itself, whose own call of rockH must stay)
    fs = fs.replace(/rockH\(q/g, 'rockF(q');
    fs = one(fs, 'v3f(q*7.0 + 3.7)); }', `v3f(q*7.0 + 3.7)); }
        float rockF(vec3 q){ return rockH(q) - uFin.x*0.9*finCrack(q)*finClean(q/uSc) + uFin.y*(0.07*v3n(q*64.0) + 0.04*v3n(q*140.0)); }`);
    fs = one(fs, 'diffuseColor.rgb += vec3(0.07)*speck;', `diffuseColor.rgb += vec3(0.07)*speck;
         {
           float cln = finClean(vSO);
           gFinCrk = finCrack(q) * cln * step(0.001, uFin.x);
           float lf = finLichenF(q);
           float up = smoothstep(-0.3, 0.6, vNormal.y) * cln * uFin.z;${F.nest ? `
           up *= mix(1.0, smoothstep(uFinNest.z, uFinNest.w, length(vSO.xz - uFinNest.xy)), uFinNestK);` : ''}
           gFinLic = smoothstep(0.545, 0.565, lf) * up;
           float rim = (smoothstep(0.515, 0.545, lf) - smoothstep(0.545, 0.565, lf)) * up;
           // grit, then bedding lines round the shoulders
           diffuseColor.rgb *= 1.0 + uFin.y * 0.3 * (v3n(q*64.0) - 0.5);
           float sh = (1.0 - smoothstep(uFin2.x - 0.1, uFin2.x, vSO.y)) * uFin.w;
           diffuseColor.rgb *= mix(1.0, 0.66 + 0.62*finStrata(q), sh);
           // crustose lichen: pale grey-green, here and there ochre, mottled; a darker rim where it meets bare stone
           vec3 lcol = mix(vec3(1.75, 1.85, 1.5), vec3(1.65, 1.5, 1.1), step(0.7, v3n(q*0.9 + 40.0))) * (0.8 + 0.4*v3n(q*33.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * lcol, gFinLic * 0.85);
           diffuseColor.rgb *= 1.0 - 0.22*rim;
           // the fissures: dark hairlines
           diffuseColor.rgb *= 1.0 - 0.62 * gFinCrk * uFin.x;
         }`);
    fs = one(fs, '+ 3.7)), 0.18, 1.0);', `+ 3.7)), 0.18, 1.0);
         roughnessFactor = clamp(roughnessFactor - uFin2.y*(0.14 + 0.3*gFinCrk) + 0.3*gFinLic, 0.14, 1.0);`);
    sh.fragmentShader = fs;
  };
  // (three's default cache key is onBeforeCompile's text, the same for every stone: the finished one needs its own)
  if (finish) m.customProgramCacheKey = () => (finish.nest ? 'cn-stone-finish-nest' : 'cn-stone-finish');
  return m;
}

/** a displaced, flattened rock (radius r, height h), its top near y = h */
export function slabGeometry(r: number, h: number, seed = 1, detail = 5) {
  // indexed (shared vertices) so the normals come out smooth, not faceted
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const n = 1 + 0.08 * vn2(v.x * 2.1 + seed, v.z * 2.1 - seed) + 0.04 * vn2(v.x * 5 + v.y * 3, v.z * 5 + seed);
    v.multiplyScalar(n);
    // flatten the top into a table with softly rounded shoulders (a worn river rock)
    const yy = v.y / 0.55;
    const y = v.y > 0 ? (yy < 0.7 ? yy : 0.7 + 0.3 * (1 - Math.exp(-(yy - 0.7) / 0.3))) + 0.006 * vn2(v.x * 9 + seed, v.z * 9) : v.y;
    p.setXYZ(i, v.x * r, y * h, v.z * r);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * a rounded field boulder (radius ~1, its base at y = 0, its top at y ~ 1): lumpy,
 * wider than tall once scaled, with a slightly flattened crown (a nest can sit on it)
 */
/** a boulderGeometry's crown rises about this far above 1 (scaled by its height): sink it this much more to seat things on its top */
export const BOULDER_CROWN = 1.12;
export function boulderGeometry(seed = 1, detail = 4) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const n = 1 + 0.16 * vn2(v.x * 1.3 + seed, v.z * 1.3 + v.y * 0.8 - seed) + 0.06 * vn2(v.x * 3.7 + v.y * 2.1, v.z * 3.7 + seed * 2) + 0.02 * vn2(v.x * 9 + seed, v.z * 9 + v.y * 5);
    v.multiplyScalar(n);
    // a flat-ish crown and a flat base buried in the turf
    let y = v.y;
    if (y > 0.62) y = 0.62 + (y - 0.62) * 0.35;
    if (y < -0.2) y = -0.2 + (y + 0.2) * 0.3;
    p.setXYZ(i, v.x, (y + 0.3) / 0.92, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the festival's far lights
/**
 * The festival of nests seen far off: hundreds of small warm nest-glows across
 * the valley, as points that draw their own lens blur (they skip the sub-frame
 * jitter and grow into soft, energy-conserving bokeh discs by their distance
 * from the focus), so far lights read as smooth bokeh, never as sub-frame copies.
 * Pass cin.lensUniforms. Each light flickers a little, like embers.
 */
export class Embers {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, spots: { p: THREE.Vector3; size: number; warm: number }[]) {
    const n = spots.length;
    const pos = new Float32Array(n * 3);
    const att = new Float32Array(n * 3);
    spots.forEach((s, i) => {
      pos.set([s.p.x, s.p.y, s.p.z], i * 3);
      att.set([s.size, s.warm, h1(i * 7.7 + 0.3)], i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aA', new THREE.BufferAttribute(att, 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...lens, uT: { value: 0 }, uAmt: { value: 1 }, uEmber: { value: new THREE.Color(CN.ember) }, uHot: { value: new THREE.Color(CN.emberHot) } },
      vertexShader: /* glsl */ `
        attribute vec3 aA; uniform mat4 uBaseView, uBaseProj; uniform float uFocus, uCoC, uPxH, uT, uAmt;
        uniform vec3 uEmber, uHot; varying vec3 vC; varying float vSoft;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.1, -mv.z);
          // the glow's own size: a nest's ember is ~aA.x metres across
          float core = max(1.5, aA.x * uPxH * 1.2 / z);
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 220.0);
          float energy = clamp((core*core)/(size*size), 0.02, 1.0);
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          float fl = 0.82 + 0.12*sin(uT*2.1 + aA.z*40.0) + 0.06*sin(uT*5.3 + aA.z*17.0);
          vC = mix(uEmber, uHot, aA.y) * (2.2 + 2.5*aA.y) * energy * fl * uAmt;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vSoft;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          float fall = mix(exp(-r*r*3.5), 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vC * fall, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  update(t: number, amt = 1) {
    this.mat.uniforms.uT.value = t;
    this.mat.uniforms.uAmt.value = amt;
    this.points.visible = amt > 0.001;
  }
}

// ---------------------------------------------------------------- moonlit water
/** the river's width along its course (s 0..1 of the curve): it narrows and widens */
const riverW = (width: number, s: number) => width * (0.8 + 0.3 * Math.sin(s * 9.0) + 0.15 * Math.sin(s * 23.0));
export class River {
  readonly mesh: THREE.Mesh;
  private readonly curve: THREE.Curve<THREE.Vector3>;
  private readonly width: number;
  readonly u = { uT: { value: 0 }, uMoon: { value: V(0, 1, 0) }, uSky: { value: new THREE.Color('#0d1830') }, uMoonCol: { value: new THREE.Color(CN.moon) }, uGlint: { value: 1 } };
  /** `bed`: the water lies this high over the ground at every vertex (`ground(x, z)`), so it never dips under the turf
   *  between the curve's points; without it the curve's own heights are used */
  constructor(curve: THREE.Curve<THREE.Vector3>, width: number, seg = 240, bed?: { ground: (x: number, z: number) => number; lift: number }) {
    this.curve = curve;
    this.width = width;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const s = i / seg;
      const p = curve.getPoint(s);
      const tg = curve.getTangent(s);
      const side = V(-tg.z, 0, tg.x).normalize();
      const w = riverW(width, s);
      for (const k of [-1, 1]) {
        const q = p.clone().addScaledVector(side, (k * w) / 2);
        if (bed) q.y = bed.ground(q.x, q.z) + bed.lift;
        pos.push(q.x, q.y, q.z);
        uv.push(s, (k + 1) / 2);
      }
      if (i < seg) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        varying vec3 vW; varying vec2 vUv;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uGlint; uniform vec3 uMoon, uSky, uMoonCol; varying vec3 vW; varying vec2 vUv;
        ${NOISE_GLSL}
        void main(){
          // ripples: two noise octaves drifting downstream
          vec3 q = vec3(vW.x*1.4, uT*0.35, vW.z*1.4);
          float e = 0.12;
          float n0 = v3f(q + vec3(uT*0.2, 0.0, 0.0));
          float nx = v3f(q + vec3(e + uT*0.2, 0.0, 0.0));
          float nz = v3f(q + vec3(uT*0.2, 0.0, e));
          vec3 n = normalize(vec3(-(nx - n0)/e*0.18, 1.0, -(nz - n0)/e*0.18));
          vec3 vd = normalize(vW - cameraPosition);
          vec3 r = reflect(vd, n);
          float fres = 0.04 + 0.96*pow(1.0 - max(0.0, dot(-vd, n)), 5.0);
          vec3 col = uSky * (0.35 + 1.1*fres);
          float g = pow(max(0.0, dot(r, normalize(uMoon))), 900.0) * 3.0 + pow(max(0.0, dot(r, normalize(uMoon))), 80.0) * 0.25;
          col += uMoonCol * g * uGlint;
          // banks fade into the turf
          float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          gl_FragColor = vec4(col * edge + vec3(0.01, 0.015, 0.012)*(1.0 - edge), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
  }
  /** the stream's course for the grass (cn-world Channel): n points [x, z, half width × k] along it */
  channel(n = 32, k = 0.85): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const p = this.curve.getPoint(s);
      out.push([p.x, p.z, (riverW(this.width, s) / 2) * k]);
    }
    return out;
  }
  update(t: number, moonDir: THREE.Vector3) {
    this.u.uT.value = t;
    this.u.uMoon.value.copy(moonDir).normalize();
  }
}

// ---------------------------------------------------------------- the wind, drawn
/**
 * Pale streamlines that flow along a shared course: N ribbons, each a strip of
 * segments laid along from→to with its own height, sway and phase; dashes run
 * down each one with time. `amt` fades them; `split` 0..1 bends the far half
 * of the field apart (unused by default).
 */
export class Wind {
  readonly mesh: THREE.Mesh;
  readonly u = { uT: { value: 0 }, uAmt: { value: 1 }, uFrom: { value: V(0, 0, 0) }, uTo: { value: V(10, 0, 0) }, uSpan: { value: V(4, 2, 4) }, uColor: { value: new THREE.Color(CN.moon) }, uWidth: { value: 0.02 } };
  constructor(n = 28, seg = 60) {
    const pos: number[] = [];
    const a: number[] = [];
    const idx: number[] = [];
    let v = 0;
    for (let i = 0; i < n; i++) {
      for (let s = 0; s <= seg; s++) {
        for (const k of [-1, 1]) {
          pos.push(s / seg, k, 0);
          a.push(i, h1(i * 1.7 + 3.1), h1(i * 2.3 + 7.7), h1(i * 5.1 + 0.3));
        }
        if (s < seg) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        v += 2;
      }
      v += 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aI', new THREE.Float32BufferAttribute(a, 4));
    // indices must not bridge ribbons: rebuild per ribbon
    const idx2: number[] = [];
    const per = (seg + 1) * 2;
    for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) {
      const b = i * per + s * 2;
      idx2.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    g.setIndex(idx2);
    void idx;
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec4 aI; uniform float uT, uWidth; uniform vec3 uFrom, uTo, uSpan;
        varying float vS; varying vec4 vI;
        vec3 course(float s, vec4 r){
          vec3 d = uTo - uFrom;
          vec3 side = normalize(cross(d, vec3(0.0, 1.0, 0.0)));
          vec3 p = uFrom + d*s;
          p += side * (r.y - 0.5) * uSpan.x + vec3(0.0, (r.z - 0.5) * uSpan.y, 0.0);
          // a gentle swell: the streamlines lift and fall together, each a little out of phase
          p.y += sin(s*6.0 + r.w*6.28 + uT*0.6) * 0.06 * uSpan.y + sin(s*2.0 + uT*0.3) * 0.12 * uSpan.y;
          p += side * sin(s*4.0 + r.w*3.0 + uT*0.4) * 0.05 * uSpan.x;
          return p;
        }
        void main(){
          float s = position.x; vS = s; vI = aI;
          vec3 p = course(s, aI);
          vec3 p2 = course(s + 0.01, aI);
          vec4 c0 = viewMatrix * modelMatrix * vec4(p, 1.0);
          vec4 c1 = viewMatrix * modelMatrix * vec4(p2, 1.0);
          vec2 dir = normalize(c1.xy - c0.xy + 1e-5);
          vec2 nrm = vec2(-dir.y, dir.x);
          c0.xy += nrm * position.y * uWidth * (0.5 + aI.z);
          gl_Position = projectionMatrix * c0;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uAmt; uniform vec3 uColor; varying float vS; varying vec4 vI;
        void main(){
          // a few long dashes per streamline, flowing downwind
          // one or two long thin streaks per streamline, flowing downwind, tapering at both ends
          float ph = fract(vS*1.3 - uT*(0.22 + 0.16*vI.y) + vI.w);
          float dash = smoothstep(0.0, 0.18, ph) * smoothstep(0.42, 0.2, ph);
          float ends = smoothstep(0.0, 0.12, vS) * smoothstep(1.0, 0.8, vS);
          float a = dash * ends * uAmt * (0.3 + 0.7*vI.z);
          gl_FragColor = vec4(uColor * a * 0.55, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
  }
  update(t: number, amt: number) {
    this.u.uT.value = t;
    this.u.uAmt.value = amt;
    this.mesh.visible = amt > 0.001;
  }
}
