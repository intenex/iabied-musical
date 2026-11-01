import * as THREE from 'three';
import { PS } from '../palette.ts';

/**
 * THE BOARD (builder D, final.ts; v2b.ts W paints the same board): the final's pull-back reveals the whole world as a
 * game board. Sweep 7 (mv7-08) rebuilt it in the film's own medium. It was a glowing blue grid on black, which read as
 * stock CG. Now the board is PAINTED on the paper world like a codex day-count page:
 *   - every ruling is a codex frame line: a cochineal band with black contour lines along both edges, hand-ruled (the
 *     line wobbles a little, the brush's width breathes, the red thins in dry-brush streaks);
 *   - alternate squares carry a flat Maya-blue wash with a hand-painted edge and the paper's grain through it;
 *   - each square but the lit one carries its day count, 1 to 13 black-ringed dots inside its near edge (as the
 *     codices number their days);
 *   - the lit circle sits in exactly ONE square, the only one with no wash and no count, its border warmed by the fire.
 * The ink MULTIPLIES the lit paper under it (as paint on paper does): it reads warm and vivid in the firelight, dim and
 * blue in the moonlight, and fades into the dark far out, so the board is lit by the world, never glowing on its own.
 * A second, additive layer only warms the lit square's border (`fire`).
 *
 *   const board = new NightBoard({ square: 14, centre: fire position });
 *   board.update({ reveal, glow, dark, fire })
 *     reveal 0..1  how far out from the lit square the ink has spread (as a fraction of the board's radius)
 *     glow         the ink's strength (1 = full; the final passes BOARD_LINES)
 *     dark 0..1    the checker's wash
 *     fire 0..1    the lit square's warm border
 */

/** the board's ink, in metres (the look; final.ts and v2b.ts W both use these) */
export const BOARD_INK = {
  /** the red band's half-width and its black contour's width (m) */
  band: 0.36,
  edge: 0.1,
  /** the black bars inside the band: their spacing along it and half-width (m) */
  motif: 1.5,
  motifW: 0.11,
  /** the hand-ruled wobble across the line (m) */
  wobble: 0.22,
  /** the wash's strength on alternate squares, and its inset from the rulings (m) */
  wash: 0.62,
  washInset: 0.52,
  /** the day-count dots: radius, ring width, spacing, inset from the square's near edge (m), and their strength */
  dotR: 0.34,
  dotRing: 0.08,
  dotGap: 0.98,
  dotInset: 1.15,
  dots: 1.0,
};

/** the shared GLSL: cbInk(q, sq, mpp, lit) -> the ink's multiply colour at board point q (m from the lit square's
 *  centre), with `uRed`, `uBlack`, `uWashCol`, `uWashK` uniforms declared by the caller */
export const CODEX_BOARD_GLSL = /* glsl */ `
  float cbH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cbN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cbH(i), cbH(i + vec2(1.0, 0.0)), f.x), mix(cbH(i + vec2(0.0, 1.0)), cbH(i + vec2(1.0, 1.0)), f.x), f.y); }
  // one hand-ruled codex frame line: (red band, black contour) coverage at d metres across it, s metres along it
  vec2 cbRule(float d, float s, float id, float aa){
    float wob = (cbN(vec2(id * 7.31, s * 0.09)) - 0.5) * ${BOARD_INK.wobble.toFixed(3)} + (cbN(vec2(id * 3.7 + 9.0, s * 0.6)) - 0.5) * 0.05;
    float hw = ${BOARD_INK.band.toFixed(3)} * (0.8 + 0.4 * cbN(vec2(id * 11.3, s * 0.21)));
    float x = abs(d - wob);
    float fill = 1.0 - smoothstep(hw - aa, hw + aa, x);
    float ew = ${BOARD_INK.edge.toFixed(3)} * (0.7 + 0.6 * cbN(vec2(id * 2.9, s * 0.45)));
    float ctr = 1.0 - smoothstep(ew * 0.5 - aa * 0.7, ew * 0.5 + aa * 0.7, abs(x - hw));
    // dry brush: the red thins in streaks along the stroke
    float dry = smoothstep(0.15, 0.6, cbN(vec2(x * 7.0 + id * 5.0, s * 1.1)) * 0.6 + cbN(vec2(x * 23.0, s * 3.7)) * 0.4);
    // the codex frame's motif inside the band (as the question cards' borders): short black bars across it, every
    // ${BOARD_INK.motif.toFixed(2)} m, each a little different
    float P = ${BOARD_INK.motif.toFixed(3)};
    float u = fract(s / P + id * 0.37) - 0.5;
    float bar = 1.0 - smoothstep(${BOARD_INK.motifW.toFixed(3)} - aa, ${BOARD_INK.motifW.toFixed(3)} + aa, abs(u) * P + (cbN(vec2(s * 4.0, id)) - 0.5) * 0.04);
    bar *= 1.0 - smoothstep(hw * 0.62 - aa, hw * 0.62 + aa, x);
    return vec2(fill * mix(0.45, 1.0, dry), max(ctr, bar));
  }
  // the ink's multiply colour (1 = the paper untouched)
  vec3 cbInk(vec2 q, float sq, float mpp, bool litOnly, out float border){
    vec2 p = q / sq + 0.5;                       // the lit square is [0,1]^2
    vec2 cell = floor(p);
    bool lit = cell.x == 0.0 && cell.y == 0.0;
    float rx = floor(p.x + 0.5), ry = floor(p.y + 0.5);
    vec2 a = cbRule((p.x - rx) * sq, q.y, rx, mpp);
    vec2 b = cbRule((p.y - ry) * sq, q.x, ry + 50.0, mpp);
    float red = max(a.x, b.x);
    float blk = max(a.y, b.y);
    // the lit square's own border (for the fire's warmth)
    float onLitX = step(-0.5, rx) * step(rx, 1.5) * step(-0.02, p.y) * step(p.y, 1.02);
    float onLitY = step(-0.5, ry) * step(ry, 1.5) * step(-0.02, p.x) * step(p.x, 1.02);
    border = max(a.x * onLitX, b.x * onLitY);
    // the checker's wash: flat codex paint right up to the rulings' black contour (a hairline of paper between them
    // where the brush stopped short), the paper's grain through it
    vec2 f = fract(p) * sq;
    float inset = min(min(f.x, sq - f.x), min(f.y, sq - f.y));
    float edgeN = (cbN(q * 1.7) - 0.5) * 0.06;
    float washIn = smoothstep(${BOARD_INK.washInset.toFixed(3)} - mpp, ${BOARD_INK.washInset.toFixed(3)} + mpp, inset + edgeN);
    float grain = 0.86 + 0.1 * cbN(q * 2.3) + 0.04 * cbN(q * 13.0);
    float chk = mod(cell.x + cell.y, 2.0);
    float wash = chk * washIn * grain * uWashK * (lit ? 0.0 : 1.0);
    // the day count: 1..13 dots in a row inside the square's near edge (never in the lit square)
    float n = 1.0 + floor(cbH(cell + 17.0) * 13.0);
    float gap = ${BOARD_INK.dotGap.toFixed(3)};
    float x0 = 0.5 * sq - 0.5 * (n - 1.0) * gap;
    float k = clamp(floor((f.x - x0) / gap + 0.5), 0.0, n - 1.0);
    vec2 dc = vec2(x0 + k * gap, sq - ${BOARD_INK.dotInset.toFixed(3)} - ${BOARD_INK.dotR.toFixed(3)});
    float dd = length(f - dc + (vec2(cbN(cell * 3.1 + k), cbN(cell * 5.7 + k)) - 0.5) * 0.08);
    float rr = ${BOARD_INK.dotR.toFixed(3)} * (0.9 + 0.2 * cbH(cell * 1.3 + k));
    float ring = 1.0 - smoothstep(${(BOARD_INK.dotRing / 2).toFixed(3)} - mpp * 0.7, ${(BOARD_INK.dotRing / 2).toFixed(3)} + mpp * 0.7, abs(dd - rr));
    float inner = 1.0 - smoothstep(rr - mpp, rr + mpp, dd);
    float dots = ring * ${BOARD_INK.dots.toFixed(3)} * (lit ? 0.0 : 1.0);
    // the dot's inside is clean paper (no wash)
    wash *= 1.0 - inner;
    if (litOnly) { red *= onLitX + onLitY > 0.0 ? 1.0 : 0.0; blk *= onLitX + onLitY > 0.0 ? 1.0 : 0.0; wash = 0.0; dots = 0.0; }
    // sub-pixel ink fades out rather than shimmer
    float lineAlias = clamp(1.6 - mpp / ${(BOARD_INK.band * 0.45).toFixed(3)}, 0.0, 1.0);
    float dotAlias = clamp(1.6 - mpp / ${(BOARD_INK.dotRing * 0.6).toFixed(3)}, 0.0, 1.0);
    vec3 m = vec3(1.0);
    m = mix(m, uWashCol, wash);
    m = mix(m, uRed, red * lineAlias);
    m = mix(m, uBlack, max(blk * lineAlias, dots * dotAlias) * 0.92);
    return m;
  }
`;

/** THE SEA HALF'S WATER (sweep 7, mv7-08 fourth pass; final.ts only, `water: true`): from above, builder A's upright
 *  paper wave rows read as even navy stripes, and at a slant the checker over them read as a blue tiled floor. So the
 *  board's sea squares are painted as codex water (the codices' water band): pale wavy lines that run along the
 *  shore, each ending in a crest that curls over, a few foam beads tossed in each crest's wake, on indigo paint with
 *  the paper's grain. The paint is a normal-blended layer UNDER the board's ink (which still rules it, washes its
 *  checker and counts its days), lit by the world (the moon's level and the fire's warmth near the lit square), and
 *  it takes over from the paper rows as the view grows steep (per pixel, on the sine of the view's pitch). In metres. */
export const BOARD_WATER = {
  /** the water lines: spacing across the flow, width, their wave's height and length along the shore (m) */
  gap: 1.6,
  lineW: 0.15,
  amp: 0.2,
  wave: 5.6,
  /** the crests: one every `every` m along a line (jittered), its radius (m) and turns; the line breaks for `gapK` x
   *  its radius before each crest (codex water lines end in their curl) */
  every: 8.5,
  curlR: 0.52,
  turns: 1.55,
  gapK: 1.25,
  /** each line's dark under-stroke along its shore side: its offset (m), its width (x the line's) and darkness (0..1) */
  underOff: 0.13,
  underW: 1.4,
  underK: 0.55,
  /** the brush's strokes in the indigo ground along the shore (their contrast, 0..1) */
  strokes: 0.35,
  /** the foam beads in each crest's wake: how many, their radius (m) and spacing (m) */
  beads: 3,
  beadR: 0.11,
  beadGap: 0.42,
  /** the sine of the view's pitch below the horizon over which the paint fades in (only at the horizon's glancing
   *  edge: final.ts lays builder A's paper rows down under the paint, SEA_LAY) */
  pitch: [0.02, 0.12] as [number, number],
};

/** shared GLSL: cbWater(q, mpp) -> (the paint's albedo, as a mix of ground and foam) at board point q; needs cbN/cbH */
export const CODEX_WATER_GLSL = /* glsl */ `
  float cwLineY(float x, float id, float ph){
    return id * ${BOARD_WATER.gap.toFixed(3)} + ${BOARD_WATER.amp.toFixed(3)} * sin(6.2831853 * x / ${BOARD_WATER.wave.toFixed(3)} + ph);
  }
  // distance (m) from p to a crest curling over from its foot at c + (0, R): it leaves the line heading -x and winds
  // inward to a quarter of its radius
  float cwCurl(vec2 p, vec2 c, float R){
    vec2 d = p - c;
    float rho = length(d);
    float a = atan(d.y, d.x);
    float T = ${BOARD_WATER.turns.toFixed(3)};
    float base = mod(a - 1.5707963, 6.2831853);
    float best = 1e3;
    for (int n = 0; n < 3; n++) {
      float t = (base + 6.2831853 * float(n)) / (6.2831853 * T);
      if (t <= 1.0) best = min(best, abs(rho - R * (1.0 - 0.72 * t)));
    }
    float ae = 1.5707963 + 6.2831853 * T;
    best = min(best, length(p - c - R * 0.28 * vec2(cos(ae), sin(ae))));
    return best;
  }
  // the paint's foam coverage (x: 0 = the indigo ground, 1 = a line, a crest or a bead) and its dark under-stroke (y:
  // each pale line has a deeper indigo stroke along its shore side, as the codices outline their water)
  vec2 cbWater(vec2 q, float mpp){
    float G = ${BOARD_WATER.gap.toFixed(3)};
    float E = ${BOARD_WATER.every.toFixed(3)};
    float ph = 6.2831853 * cbN(q * 0.03);
    float s = q.y - ${BOARD_WATER.amp.toFixed(3)} * sin(6.2831853 * q.x / ${BOARD_WATER.wave.toFixed(3)} + ph);
    float id0 = floor(s / G + 0.5);
    float cov = 0.0;
    float under = 0.0;
    float aa = max(mpp, 0.004);
    for (int jj = 0; jj < 2; jj++) {
      float id = id0 + float(jj);           // the crest sits on the -y side of its line: the line at or below the point
      float off = cbH(vec2(id, 3.1)) * E;
      float kc = floor((q.x - off) / E + 0.5);
      float lineGap = 0.0;
      for (int kk = -1; kk <= 1; kk++) {
        float k = kc + float(kk);
        float xk = off + k * E + (cbH(vec2(id, k)) - 0.5) * E * 0.35;
        float R = ${BOARD_WATER.curlR.toFixed(3)} * (0.85 + 0.3 * cbH(vec2(k, id) + 7.0));
        float ly = cwLineY(xk, id, ph);
        vec2 c = vec2(xk, ly - R);
        // a quarter of the stretches run on without a crest
        float has = step(0.25, cbH(vec2(k, id) + 21.0));
        float w = ${BOARD_WATER.lineW.toFixed(3)} * (0.8 + 0.35 * cbN(vec2(q.x * 0.7, id * 3.0)));
        // far off a stroke keeps at least a pixel and a half of width, fainter as it widens (it reads as a fine line
        // into the distance instead of vanishing)
        float we = max(w, 1.5 * aa);
        float dc = cwCurl(q, c, R);
        cov = max(cov, has * (w / we) * (1.0 - smoothstep(we * 0.5 - aa, we * 0.5 + aa, dc)));
        // the line breaks before the crest (on its -x side), so each stretch of water ends in its curl
        float u = xk - q.x;
        lineGap = max(lineGap, has * step(0.0, u) * (1.0 - smoothstep(R * ${BOARD_WATER.gapK.toFixed(3)} - 0.1, R * ${BOARD_WATER.gapK.toFixed(3)}, u)));
        float nb = has * (1.0 + floor(cbH(vec2(id, k) + 5.0) * ${BOARD_WATER.beads.toFixed(1)}));
        // foam beads in the crest's wake (+x side), rising off the line and shrinking
        for (int b = 0; b < ${BOARD_WATER.beads}; b++) {
          float fb = float(b);
          vec2 bc = vec2(xk + R * 0.95 + fb * ${BOARD_WATER.beadGap.toFixed(3)}, ly - R * 0.62 + fb * 0.07);
          float br = ${BOARD_WATER.beadR.toFixed(3)} * (1.0 - 0.22 * fb);
          cov = max(cov, step(fb + 0.5, nb) * (1.0 - smoothstep(br - aa, br + aa, length(q - bc))));
        }
      }
      if (jj == 0) {
        float w = ${BOARD_WATER.lineW.toFixed(3)} * (0.8 + 0.35 * cbN(vec2(q.x * 0.7, id * 3.0)));
        float we = max(w, 1.5 * aa);
        float dl = abs(q.y - cwLineY(q.x, id, ph));
        float line = (w / we) * (1.0 - smoothstep(we * 0.5 - aa, we * 0.5 + aa, dl)) * (1.0 - lineGap);
        float du = abs(q.y - cwLineY(q.x, id, ph) - ${BOARD_WATER.underOff.toFixed(3)});
        float wu = w * ${BOARD_WATER.underW.toFixed(3)};
        float weu = max(wu, 1.5 * aa);
        under = (wu / weu) * (1.0 - smoothstep(weu * 0.5 - aa, weu * 0.5 + aa, du)) * (1.0 - lineGap);
        // dry brush along the stroke
        line *= mix(0.55, 1.0, smoothstep(0.2, 0.65, cbN(vec2(q.x * 1.3, id * 5.0 + dl * 9.0))));
        cov = max(cov, line);
      }
    }
    // once the lines crowd closer than a few pixels apart the paint fades to its ground rather than shimmer
    float lod = clamp((G / mpp - 3.0) / 3.0, 0.0, 1.0);
    return vec2(cov, under * (1.0 - cov)) * lod;
  }
`;

export interface NightBoardOpts {
  /** one square's side (m) */
  square?: number;
  /** the lit square's centre (the fire) */
  centre?: THREE.Vector3;
  /** how far the board runs (m) */
  radius?: number;
  /** height of the plane above the sand (m) */
  y?: number;
  /** keep only the part of the plane with world z in [zMin, zMax] (e.g. the sand or the sea side) */
  zMin?: number;
  zMax?: number;
  /** the plane rises this many metres per metre toward -z from zMax (rides over the paper waves, which grow
   *  taller with distance) */
  slope?: number;
  /** paint on this ground instead of a flat plane (the shore's crumpled sand: its dunes rise 0.4 m, so a flat plane
   *  sank under them and the ink went missing in blotches), lifted `lift` m along y; zMin/zMax clip it */
  ground?: THREE.BufferGeometry;
  lift?: number;
  /** paint the squares as codex water under the ink (the final's sea half; BOARD_WATER has the look) */
  water?: boolean;
}

export class NightBoard {
  /** the ink (multiplies the lit paper under it) */
  readonly mesh: THREE.Mesh;
  /** the lit square's warm border (additive) */
  readonly glowMesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly glowMat: THREE.ShaderMaterial;
  /** the codex water paint under the ink (only with `water: true`) */
  readonly waterMesh: THREE.Mesh | null = null;
  readonly waterMat: THREE.ShaderMaterial | null = null;
  readonly square: number;
  readonly centre: THREE.Vector3;
  readonly y: number;
  constructor(o: NightBoardOpts = {}) {
    this.square = o.square ?? 11;
    this.centre = (o.centre ?? new THREE.Vector3()).clone();
    const R = o.radius ?? 2400;
    const uniforms = {
      uSq: { value: this.square },
      uC: { value: new THREE.Vector2(this.centre.x, this.centre.z) },
      uR: { value: R },
      uReveal: { value: 0 },
      uInk: { value: 1 },
      uWashK: { value: 0 },
      uFire: { value: 0 },
      uRed: { value: new THREE.Color(PS.cochineal) },
      uBlack: { value: new THREE.Color(PS.ink) },
      uWashCol: { value: new THREE.Color(PS.mayaBlue).lerp(new THREE.Color(PS.sea), 0.35) },
      uFireCol: { value: new THREE.Color(PS.fire) },
      uZ: { value: new THREE.Vector2(o.zMin ?? -1e9, o.zMax ?? 1e9) },
      uWater: { value: 0 },
      uWaterGround: { value: new THREE.Color(PS.seaDeep).lerp(new THREE.Color(PS.mayaBlue), 0.22) },
      uWaterFoam: { value: new THREE.Color(PS.mayaBlue).lerp(new THREE.Color(PS.cotton), 0.55) },
      uWaterLight: { value: new THREE.Color(PS.moon) },
      uWaterFire: { value: new THREE.Color(PS.fire) },
      uWaterFireR: { value: 9 },
      uPitch: { value: new THREE.Vector2(BOARD_WATER.pitch[0], BOARD_WATER.pitch[1]) },
    };
    const vertexShader = /* glsl */ `
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const head = /* glsl */ `
      uniform float uSq, uR, uReveal, uInk, uWashK, uFire; uniform vec2 uC;
      uniform vec3 uRed, uBlack, uWashCol, uFireCol; uniform vec2 uZ; varying vec3 vW;
      ${CODEX_BOARD_GLSL}
      float shownAt(vec2 q){
        float r = length(q);
        // the ink spreads outward from the lit square, its front ragged like ink soaking into paper
        float front = uReveal * uR;
        float rag = (cbN(q * 0.06) - 0.5) * uSq * 1.4 + (cbN(q * 0.4) - 0.5) * uSq * 0.25;
        return 1.0 - smoothstep(front - uSq * 1.2, front, r + rag);
      }
      float mppAt(vec2 q){ return max(length(vec2(dFdx(q.x), dFdy(q.x))), length(vec2(dFdx(q.y), dFdy(q.y)))); }`;
    this.mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: /* glsl */ `${head}
        void main(){
          if (vW.z < uZ.x || vW.z > uZ.y) discard;
          vec2 q = vW.xz - uC;
          float border;
          vec3 m = cbInk(q, uSq, mppAt(q), false, border);
          // far out the ink thins into the night (aerial perspective)
          float far = clamp(1.0 - length(q) / uR, 0.0, 1.0);
          float k = shownAt(q) * uInk * (0.2 + 0.8 * far * far);
          gl_FragColor = vec4(mix(vec3(1.0), m, clamp(k, 0.0, 1.0)), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
      blendEquation: THREE.AddEquation,
      extensions: { derivatives: true } as never,
    });
    this.glowMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: /* glsl */ `${head}
        void main(){
          if (vW.z < uZ.x || vW.z > uZ.y) discard;
          vec2 q = vW.xz - uC;
          float border;
          cbInk(q, uSq, mppAt(q), true, border);
          gl_FragColor = vec4(uFireCol * border * uFire * 0.45 * shownAt(q), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      extensions: { derivatives: true } as never,
    });
    if (o.water) {
      this.waterMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: /* glsl */ `${head}
          uniform float uWater, uWaterFireR; uniform vec3 uWaterGround, uWaterFoam, uWaterLight, uWaterFire; uniform vec2 uPitch;
          ${CODEX_WATER_GLSL}
          void main(){
            if (vW.z < uZ.x || vW.z > uZ.y) discard;
            vec2 q = vW.xz - uC;
            vec3 V = normalize(cameraPosition - vW);
            float a = smoothstep(uPitch.x, uPitch.y, V.y) * shownAt(q) * uWater;
            if (a < 0.002) discard;
            vec2 wv = cbWater(q, mppAt(q));
            // the indigo ground deepens and lightens a little in broad washes and in the brush's strokes along the
            // shore, the paper's grain through it
            float grain = 0.86 + 0.1 * cbN(q * 2.3) + 0.04 * cbN(q * 13.0);
            float strokes = 1.0 + ${BOARD_WATER.strokes.toFixed(3)} * (cbN(vec2(q.x * 0.11, q.y * 2.1)) - 0.5) + ${(BOARD_WATER.strokes * 0.5).toFixed(3)} * (cbN(vec2(q.x * 0.5, q.y * 7.0)) - 0.5);
            vec3 ground = uWaterGround * grain * strokes * (0.85 + 0.3 * cbN(q * 0.11));
            ground *= 1.0 - ${BOARD_WATER.underK.toFixed(3)} * wv.y;
            vec3 alb = mix(ground, uWaterFoam * (0.92 + 0.08 * cbN(q * 5.0)), wv.x);
            // lit by the world: the moon's level, and the fire's warmth on the squares nearest the lit one
            float df = length(q);
            vec3 L = uWaterLight + uWaterFire / (1.0 + (df / uWaterFireR) * (df / uWaterFireR) * (df / uWaterFireR));
            // far out the paint thins into the night (as the ink does)
            float far = clamp(1.0 - df / uR, 0.0, 1.0);
            gl_FragColor = vec4(alb * L * (0.2 + 0.8 * far * far), a);
          }`,
        transparent: true,
        depthWrite: false,
        extensions: { derivatives: true } as never,
      });
    }
    // a quad in world space: x across ±R, z from zMin to zMax, y rising toward -z by `slope`
    const z0 = Math.max(this.centre.z - R, o.zMin ?? -1e9);
    const z1 = Math.min(this.centre.z + R, o.zMax ?? 1e9);
    const y0 = o.y ?? 0.04;
    const sl = o.slope ?? 0;
    const yAt = (z: number) => y0 + sl * (z1 - z);
    const x0 = this.centre.x - R;
    const x1 = this.centre.x + R;
    let g: THREE.BufferGeometry;
    if (o.ground) {
      g = o.ground.clone();
      g.translate(0, o.lift ?? 0.03, 0);
    } else {
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, yAt(z1), z1, x1, yAt(z1), z1, x0, yAt(z0), z0, x1, yAt(z0), z0], 3));
      g.setIndex([0, 1, 2, 2, 1, 3]);
    }
    this.mesh = new THREE.Mesh(g, this.mat);
    this.glowMesh = new THREE.Mesh(g, this.glowMat);
    this.y = y0;
    this.mesh.renderOrder = 2;
    this.glowMesh.renderOrder = 3;
    this.mesh.frustumCulled = false;
    this.glowMesh.frustumCulled = false;
    if (this.waterMat) {
      this.waterMesh = new THREE.Mesh(g, this.waterMat);
      this.waterMesh.renderOrder = 1;
      this.waterMesh.frustumCulled = false;
    }
  }
  /** water: the codex water paint's strength (0..1); waterLight: the moon's level on it; waterFire: the fire's warmth
   *  on the nearest squares (only with `water: true`) */
  update(o: { reveal?: number; glow?: number; dark?: number; fire?: number; water?: number; waterLight?: number; waterFire?: number }) {
    const u = this.mat.uniforms;
    u.uReveal.value = o.reveal ?? u.uReveal.value;
    u.uInk.value = o.glow ?? 1;
    u.uWashK.value = o.dark ?? u.uWashK.value;
    u.uFire.value = o.fire ?? u.uFire.value;
    this.mesh.visible = (u.uReveal.value as number) > 0.0001;
    this.glowMesh.visible = this.mesh.visible && (u.uFire.value as number) > 0.001;
    if (this.waterMesh) {
      u.uWater.value = o.water ?? u.uWater.value;
      if (o.waterLight !== undefined) (u.uWaterLight.value as THREE.Color).set(PS.moon).multiplyScalar(o.waterLight);
      if (o.waterFire !== undefined) (u.uWaterFire.value as THREE.Color).set(PS.fire).multiplyScalar(o.waterFire);
      this.waterMesh.visible = this.mesh.visible && (u.uWater.value as number) > 0.001;
    }
  }
  /** the centre of square (i, j) from the lit one (world, on the board) */
  squareAt(i: number, j: number) {
    return new THREE.Vector3(this.centre.x + i * this.square, this.y, this.centre.z + j * this.square);
  }
}
