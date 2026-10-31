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
}

export class NightBoard {
  /** the ink (multiplies the lit paper under it) */
  readonly mesh: THREE.Mesh;
  /** the lit square's warm border (additive) */
  readonly glowMesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly glowMat: THREE.ShaderMaterial;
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
  }
  update(o: { reveal?: number; glow?: number; dark?: number; fire?: number }) {
    const u = this.mat.uniforms;
    u.uReveal.value = o.reveal ?? u.uReveal.value;
    u.uInk.value = o.glow ?? 1;
    u.uWashK.value = o.dark ?? u.uWashK.value;
    u.uFire.value = o.fire ?? u.uFire.value;
    this.mesh.visible = (u.uReveal.value as number) > 0.0001;
    this.glowMesh.visible = this.mesh.visible && (u.uFire.value as number) > 0.001;
  }
  /** the centre of square (i, j) from the lit one (world, on the board) */
  squareAt(i: number, j: number) {
    return new THREE.Vector3(this.centre.x + i * this.square, this.y, this.centre.z + j * this.square);
  }
}
