import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';

// ---------------------------------------------------------------- tuning
/** `?stopmacro=0` on the studio URL (or `--q '&stopmacro=0'` on a render) shows the frame as it was: a flat sheet from straight above */
const STOP_MACRO_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('stopmacro') !== '0';
/**
 * The page in macro (sweep 10 round 3): the typewriter's sheet from the intro, seen through a macro lens. The full
 * stop is a struck period: the felt of the paper's fibres under a low warm light, ink that bit into it.
 *  - `tilt`: how far the camera leans off straight-down, in degrees (the far side of the page is the top of the
 *    frame; 0 = from above, and then nothing falls out of focus); `aperture`: the lens opening, so how fast the
 *    page goes soft away from the dot (0 = all sharp)
 *  - `fibre`: the relief of the fibres under the light (0 = a smooth sheet); `fibreScale`: their size (1 = about
 *    20 px wide at 1080p)
 *  - `key`: where the light comes from (x right, y up off the page, z toward the bottom of the frame; keep y low: a
 *    raking light is what shows the fibres); `keyCol`: its colour; `fall`: how much darker the far corner is
 *  - `bite`: how deep the type struck (the lip round the dot); `rim`: how much thinner the ink is in the middle than
 *    at the rim, where a struck letter pools it
 *  - `feather`: how far the ink wicks along the fibres past the edge (world units; the dot's radius is DOT_R)
 *  - `voids`: the pale pinholes where the ribbon never reached down between fibres (0 = solid ink)
 *  - `sheen`: the ink's dull glint on the fibres it covers
 */
export const STOP_MACRO = {
  tilt: 34,
  aperture: 0.1,
  fibre: 0.5,
  fibreScale: 1.0,
  key: [-0.75, 0.42, -0.5] as [number, number, number],
  keyCol: [1.0, 0.95, 0.86] as [number, number, number],
  fall: 0.3,
  bite: 1.0,
  rim: 0.5,
  feather: 0.04,
  voids: 0.03,
  sheen: 0.3,
};
/** the ink dot's radius (world units) in 16:9 and 9:16 */
const DOT_R = { landscape: 0.86, portrait: 0.78 };
/** the window light on the paper */
const PAPER_LIGHT = 2.1;
/** the grade: bone paper, no bloom */
const GRADE = {
  exposure: 1.0,
  bloom: 0.0,
  halation: 0.0,
  vignette: 0.22,
  aberration: 0.2,
  grain: 0.045,
  saturation: 1.15,
  contrast: 1.02,
  lift: [0, 0, 0] as [number, number, number],
};


/** the sheet as it was before sweep 10 round 3 (`?stopmacro=0`): fine tooth, a bled disc, seen from straight above */
const FRAG_FLAT = /* glsl */ `
        uniform float uDotR, uLight; uniform vec2 uDot;
        varying vec3 vW; varying vec2 vUv;
        ${NOISE}
        float paperH(vec2 p){
          mat2 R1 = mat2(0.83, -0.56, 0.56, 0.83);
          vec2 q = R1 * p;
          float h = fbm3(vec3(q*7.0, 1.0))*0.55 + vnoise(vec3(R1*q*41.0, 3.0))*0.18;
          // long fibres: stretched noise at a few angles
          h += smoothstep(0.7, 0.95, vnoise(vec3(q.x*5.0, q.y*60.0, 5.0)))*0.12;
          vec2 q2 = mat2(0.5, 0.87, -0.87, 0.5) * p;
          h += smoothstep(0.72, 0.96, vnoise(vec3(q2.x*4.0, q2.y*70.0, 9.0)))*0.1;
          return h;
        }
        void main(){
          vec2 p = vW.xz;
          float e = 0.004;
          float h = paperH(p);
          vec3 n = normalize(vec3(-(paperH(p + vec2(e,0.0)) - h)/e*0.006, 1.0, -(paperH(p + vec2(0.0,e)) - h)/e*0.006));
          vec3 key = normalize(vec3(-0.6, 1.0, -0.45));
          float dif = clamp(dot(n, key), 0.0, 1.0);
          // soft window light falloff across the sheet
          float fall = 0.82 + 0.18*smoothstep(3.5, -2.5, p.x + p.y*0.6);
          vec3 bone = vec3(1.0, 0.9, 0.74);
          vec3 col = bone * (0.7 + 0.32*dif) * fall * (0.97 + 0.05*h) * uLight;
          // ink: a bled, feathered disc
          vec2 d = p - uDot;
          float r = length(d);
          float a = atan(d.y, d.x);
          float bleed = (fbm3(vec3(cos(a)*3.0, sin(a)*3.0, 2.0)) - 0.5)*0.05 + (vnoise(vec3(d*38.0, 7.0)) - 0.5)*0.018;
          float edge = uDotR + bleed;
          float ink = 1.0 - smoothstep(edge - 0.006, edge + 0.01, r);
          // feathering into the fibres just outside the edge
          float feather = (1.0 - smoothstep(edge, edge + 0.07, r)) * smoothstep(0.55, 0.85, vnoise(vec3(d*120.0, 11.0))) * 0.5;
          ink = max(ink, feather);
          vec3 inkC = vec3(0.006, 0.006, 0.007);
          // a faint wet sheen on the ink
          vec3 v = normalize(cameraPosition - vW);
          vec3 hh = normalize(key + v);
          float sheen = pow(clamp(dot(n, hh), 0.0, 1.0), 30.0) * 0.08 + smoothstep(uDotR*0.2, uDotR*0.9, length(d - vec2(-0.3, -0.35)*uDotR)) * 0.0;
          inkC += vec3(sheen) * 0.25;
          col = mix(col, inkC, ink);
          gl_FragColor = vec4(col, 1.0);
        }`;

/** the page in macro (constants: STOP_MACRO) */
const FRAG_MACRO = /* glsl */ `
  uniform float uDotR, uLight, uFibre, uFibreScale, uFall, uBite, uRim, uFeather, uVoids, uSheen;
  uniform vec2 uDot; uniform vec3 uKey, uKeyCol;
  varying vec3 vW; varying vec2 vUv;
  ${NOISE}
  float h11(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  // one layer of the felt: long flat fibres all leaning one way, each in its own lane, wandering, broken into lengths.
  // Returns the fibre's cross-section: 0 off it, 1 on its crown
  float layer(vec2 p, float ang, float lane, float w, float seed){
    float c = cos(ang), s = sin(ang);
    vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
    // the lanes bend together, so no fibre is ruler-straight
    q.y += (vnoise(vec3(q.x * 0.5, q.y * 0.9, seed)) - 0.5) * lane * 1.6;
    float id = floor(q.y / lane);
    float h = h11(id * 1.37 + seed * 11.0);
    float y = (fract(q.y / lane) - 0.5) * lane;
    y -= (vnoise(vec3(q.x * 1.7, id * 3.7, seed + 3.0)) - 0.5) * (lane - 2.6 * w);
    float len = lane * (9.0 + 14.0 * h);
    float a = q.x / len + h * 5.0;
    float on = step(0.45, h11(floor(a) * 7.1 + id * 3.3 + seed));
    float t = fract(a);
    float ends = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.94, t);
    float d = abs(y) / (w * (0.7 + 0.6 * h));
    // a flat ribbon with soft shoulders
    return smoothstep(1.0, 0.45, d) * on * ends;
  }
  // the felt's height, 0..1: pulp at the bottom, fibres lying over one another (the later ones on top)
  float felt(vec2 p){
    p /= uFibreScale;
    float H = 0.14 * vnoise(vec3(p * 13.0, 3.0)) + 0.05 * vnoise(vec3(p * 40.0, 8.0));
    H = max(H, 0.46 * layer(p, 0.30, 0.200, 0.040, 1.0));
    H = max(H, 0.52 * layer(p, -0.85, 0.190, 0.036, 2.0));
    H = max(H, 0.58 * layer(p, 2.05, 0.180, 0.034, 9.0));
    H = max(H, 0.64 * layer(p, 1.45, 0.170, 0.032, 3.0));
    H = max(H, 0.70 * layer(p, -0.20, 0.220, 0.044, 4.0));
    H = max(H, 0.60 * layer(p, -0.52, 0.075, 0.011, 8.0));
    H = max(H, 0.78 * layer(p, 0.70, 0.200, 0.038, 10.0));
    H = max(H, 0.86 * layer(p, 0.95, 0.185, 0.035, 5.0));
    H = max(H, 0.93 * layer(p, 2.45, 0.170, 0.033, 11.0));
    H = max(H, 1.00 * layer(p, -1.30, 0.230, 0.042, 6.0));
    return H;
  }
  // the dot's edge: the type's face is round, a little uneven
  float dotEdge(vec2 d){
    float a = atan(d.y, d.x);
    return uDotR + (fbm3(vec3(cos(a) * 2.0, sin(a) * 2.0, 2.0)) - 0.5) * 0.04;
  }
  // the surface with the strike in it: the type pressed the felt flatter and down, and the paper it pushed aside stands as a faint lip
  float surf(vec2 p){
    float H = felt(p);
    float r = length(p - uDot);
    float inside = 1.0 - smoothstep(uDotR - 0.07, uDotR + 0.02, r);
    float q = (r - uDotR - 0.05) / 0.045;
    return H * uFibre * (1.0 - 0.45 * inside) - uBite * inside + uBite * 0.3 * exp(-q * q);
  }
  void main(){
    vec2 p = vW.xz;
    float e = 0.004;
    float k = 0.02;
    float h = surf(p);
    vec3 n = normalize(vec3(-(surf(p + vec2(e, 0.0)) - h) / e * k, 1.0, -(surf(p + vec2(0.0, e)) - h) / e * k));
    vec3 L = normalize(uKey);
    vec2 Lp = normalize(L.xz);
    // the small shadows fibres throw on the felt below them (two steps toward the light)
    float rise = L.y / length(L.xz) / k;
    float shd = max(smoothstep(0.0, 0.3, surf(p + Lp * 0.012) - h - rise * 0.012), smoothstep(0.0, 0.3, surf(p + Lp * 0.026) - h - rise * 0.026));
    float dif = clamp(dot(n, L), 0.0, 1.0) / L.y;
    float hf = felt(p);
    float fall = 1.0 - uFall * smoothstep(-3.0, 3.5, p.x * 0.8 + p.y * 0.6);
    vec3 light = uKeyCol * uLight * fall * (0.6 + 0.4 * dif * (1.0 - 0.5 * shd)) * mix(0.9, 1.0, smoothstep(0.0, 0.8, hf));
    vec3 bone = vec3(1.0, 0.9, 0.74) * (0.93 + 0.09 * vnoise(vec3(p * 2.5, 12.0)));
    vec3 col = bone * light;
    // the ink: a struck period
    vec2 d = p - uDot;
    float r = length(d);
    float edge = dotEdge(d);
    // it wicks along the raised fibres just past the edge, further on the high ones
    float wick = uFeather * (0.35 + 0.65 * smoothstep(0.2, 0.95, hf)) * (0.3 + 0.7 * vnoise(vec3(p * 7.0, 4.0)));
    float ink = 1.0 - smoothstep(-0.02, 0.035, r - edge - wick);
    // pale pinholes where the ribbon never reached down between the fibres
    float pin = uVoids * smoothstep(0.78, 0.92, vnoise(vec3(p * 26.0, 21.0))) * (1.0 - smoothstep(0.05, 0.3, hf));
    // a struck letter pools its ink at the rim; the middle is a shade thinner
    float ring = smoothstep(edge - 0.3, edge - 0.02, r);
    float dens = ink * (1.0 - pin) * mix(1.0 - uRim * 0.008, 1.0, ring);
    vec3 inkC = vec3(0.006, 0.006, 0.007) * light;
    vec3 v = normalize(cameraPosition - vW);
    float spec = pow(clamp(dot(n, normalize(L + v)), 0.0, 1.0), 40.0);
    inkC += uKeyCol * spec * uSheen * 0.035 * uLight * fall * (1.0 - 0.5 * shd);
    // a breath of ink dust just outside the edge
    col *= 1.0 - 0.07 * (1.0 - ink) * exp(-max(r - edge, 0.0) / 0.09);
    col = mix(col, inkC, dens);
    gl_FragColor = vec4(col, 1.0);
  }`;

/**
 * "(Stop.)": a hard cut to silence. The typewriter's page in macro (STOP_MACRO):
 * the felt of the paper's fibres under a low warm light, one huge struck period
 * whose ink bit into the sheet and feathers along the fibres, the page falling
 * out of focus toward the top and bottom of the frame. Perfectly still.
 */
export class StopShot {
  readonly group = new THREE.Group();
  mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uDotR: { value: 1.25 },
        uLight: { value: 1 },
        uDot: { value: new THREE.Vector2(0, 0) },
        uFibre: { value: STOP_MACRO.fibre },
        uFibreScale: { value: STOP_MACRO.fibreScale },
        uKey: { value: new THREE.Vector3(...STOP_MACRO.key).normalize() },
        uKeyCol: { value: new THREE.Vector3(...STOP_MACRO.keyCol) },
        uFall: { value: STOP_MACRO.fall },
        uBite: { value: STOP_MACRO.bite },
        uRim: { value: STOP_MACRO.rim },
        uFeather: { value: STOP_MACRO.feather },
        uVoids: { value: STOP_MACRO.voids },
        uSheen: { value: STOP_MACRO.sheen },
      },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: STOP_MACRO_ON ? FRAG_MACRO : FRAG_FLAT,
    });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), this.mat);
    paper.rotation.x = -Math.PI / 2;
    paper.frustumCulled = false;
    this.group.add(paper);
  }

  update(ctx: SectionCtx, sub: SubFrame, t0: number) {
    const { cin } = ctx;
    void sub;
    // perfectly still. Macro: the lens leans off straight-down, focused on the dot, so the page goes soft above and below it
    const th = THREE.MathUtils.degToRad(STOP_MACRO.tilt);
    if (STOP_MACRO_ON) cin.shot({ x: 0, y: 7 * Math.cos(th), z: Math.max(0.0001, 7 * Math.sin(th)) }, { x: 0, y: 0, z: 0 }, { fov: cin.portrait ? 42 : 30, aperture: STOP_MACRO.aperture, focus: 7 });
    else cin.shot({ x: 0, y: 7, z: 0.0001 }, { x: 0, y: 0, z: 0 }, { fov: cin.portrait ? 42 : 30, aperture: 0, focus: 7 });
    this.mat.uniforms.uDotR.value = cin.portrait ? DOT_R.portrait : DOT_R.landscape;
    this.mat.uniforms.uLight.value = PAPER_LIGHT;
    void t0;
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.lift = [...GRADE.lift];
    cin.scene.background = new THREE.Color(0xece6d8);
  }
}
