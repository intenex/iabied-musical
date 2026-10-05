import * as THREE from 'three';
import { HALL_U, HALL_GLSL, wlLit } from '../../../heroes/wl-hall.ts';
import { ClothSurface, Linen, StitchWork, wool } from '../../../heroes/wl-stitch.ts';
import { WL } from '../palette.ts';
import { samplerPlan, PITCH, COLS, ROWS, boxXY } from './prayer-sampler.ts';

/**
 * THE SAMPLER IN ITS GLAZED FRAME on the hall's south wall (builder D, the prayer): the even-weave linen with the
 * cross-stitch design (prayer-sampler.ts) worked by wl-stitch, a dark oak moulding with a thin gilt slip, the glass
 * in front (its faint reflections of the room, and the dust that gathers on it over the years: `dust` 0..1).
 * World place: hallPlace('sampler') (the south wall between the windows at x 34 and 41, facing north).
 *
 *   const s = new SamplerFrame(cin, { pos, normal });  ctx.group.add(s.group)
 *   s.work                       the StitchWork (schedule the verse words by id: sampler.w.00 … sampler.w.25)
 *   s.surf                       its ClothSurface (cloth 2D = metres from the grid's bottom-left)
 *   s.at(x, y) / s.cell(i, j)    world points on the linen (cloth 2D, or a grid cell)
 *   s.box(name)                  a world box { centre, w, h } of 'alpha' | 'verse' | 'house' | 'wrought' | 'all'
 *   s.set({ dust, fade })        the glass's dust (0..1) and the threads' sun-fading (0..1)
 */

/** sizes (m) */
export const SFRAME = {
  /** plain linen showing round the stitched grid inside the frame */
  margin: 0.03,
  /** the moulding: width, depth (off the wall), and the gilt slip's width */
  mould: 0.052,
  depth: 0.034,
  slip: 0.009,
  /** the linen's plane and the glass's plane, in front of the wall */
  zLinen: 0.008,
  zGlass: 0.016,
};

const GLASS_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLASS_FRAG = /* glsl */ `
${HALL_GLSL}
uniform float uDustAmt; uniform vec2 uSize;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.96 * pow(1.0 - abs(dot(n, V)), 5.0);
  // the room in the glass: the windows' glint and a faint wash of the sky
  vec3 refl = hallSpec(vW, n, V, 0.06) * fres * 0.8 + (uSkyCol * 0.18 + uBounceCol * 0.3) * fres;
  // old glass: a slow ripple in the reflection
  refl *= 0.75 + 0.5 * vnoise(vec3(vUv * vec2(9.0, 3.0), 4.0));
  // the dust of years: a grey haze, thicker toward the bottom of the glass and the frame's edges, and specks
  vec2 q = vUv * uSize;
  float edge = min(min(vUv.x, 1.0 - vUv.x) * uSize.x, min(vUv.y, 1.0 - vUv.y) * uSize.y);
  float haze = (0.55 + 0.45 * fbm3(vec3(q * 5.0, 2.0))) * (1.0 + 1.2 * smoothstep(0.08, 0.0, edge) + 0.6 * smoothstep(0.35, 0.0, vUv.y));
  float speck = step(0.9965, hash12(floor(q * 1400.0))) + 0.6 * step(0.9988, hash12(floor(q * 520.0) + 7.0));
  float dustA = clamp(uDustAmt * (0.22 * haze + 0.75 * speck), 0.0, 0.8);
  vec3 dustCol = vec3(0.66, 0.63, 0.57) * hallIrrSoft(vW, n, 0.6);
  gl_FragColor = vec4(refl + dustCol * dustA, dustA);
}`;

export class SamplerFrame {
  readonly group = new THREE.Group();
  readonly surf: ClothSurface;
  readonly work: StitchWork;
  readonly linen: Linen;
  readonly glass: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly grid = samplerPlan();
  /** the fresh and the sun-faded thread colours (linear albedo), for set({ fade }) */
  private fresh?: Float32Array;
  private faded?: Float32Array;
  private lastFade = -1;
  readonly right: THREE.Vector3;
  readonly up = new THREE.Vector3(0, 1, 0);
  readonly normal: THREE.Vector3;
  readonly centre: THREE.Vector3;

  constructor(o: { pos: THREE.Vector3; normal: THREE.Vector3 }) {
    const W = COLS * PITCH;
    const H = ROWS * PITCH;
    this.normal = o.normal.clone().normalize();
    this.right = new THREE.Vector3().crossVectors(this.up, this.normal).normalize();
    this.centre = o.pos.clone();
    const origin = o.pos.clone().addScaledVector(this.right, -W / 2).addScaledVector(this.up, -H / 2).addScaledVector(this.normal, SFRAME.zLinen);
    this.surf = new ClothSurface({ origin, right: this.right, normal: this.normal });
    const M = SFRAME.margin;
    this.linen = new Linen(this.surf, { x0: -M, y0: -M, w: W + 2 * M, h: H + 2 * M, hem: false, age: 0.35, color: '#E4DBC6', dark: '#CDBFA2', count: 2600 });
    this.group.add(this.linen.mesh);
    this.work = new StitchWork(this.grid.plan as never, { surface: this.surf, seed: 19, relief: 1, fuzz: 0.8 });
    this.group.add(this.work.group);
    // the moulding: a bevelled oak ring, the gilt slip inside it
    const ow = W + 2 * M + 2 * SFRAME.mould;
    const oh = H + 2 * M + 2 * SFRAME.mould;
    const ring = (w0: number, h0: number, w1: number, h1: number, depth: number, bevel: number) => {
      const sh = new THREE.Shape([new THREE.Vector2(-w0 / 2, -h0 / 2), new THREE.Vector2(w0 / 2, -h0 / 2), new THREE.Vector2(w0 / 2, h0 / 2), new THREE.Vector2(-w0 / 2, h0 / 2)]);
      sh.holes.push(new THREE.Path([new THREE.Vector2(-w1 / 2, -h1 / 2), new THREE.Vector2(-w1 / 2, h1 / 2), new THREE.Vector2(w1 / 2, h1 / 2), new THREE.Vector2(w1 / 2, -h1 / 2)]));
      return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
    };
    const basis = new THREE.Matrix4().makeBasis(this.right, this.up, this.normal).setPosition(o.pos);
    const oak = wlLit(new THREE.MeshStandardMaterial({ color: '#4A3526', roughness: 0.48, metalness: 0 }));
    const mould = new THREE.Mesh(ring(ow - 0.012, oh - 0.012, W + 2 * M + 0.012, H + 2 * M + 0.012, SFRAME.depth - 0.012, 0.006), oak);
    mould.applyMatrix4(basis);
    const gilt = wlLit(new THREE.MeshStandardMaterial({ color: '#C9A050', roughness: 0.32, metalness: 1 }));
    const slip = new THREE.Mesh(ring(W + 2 * M + 0.004, H + 2 * M + 0.004, W + 2 * M - 2 * SFRAME.slip, H + 2 * M - 2 * SFRAME.slip, SFRAME.zGlass - 0.004, 0.002), gilt);
    slip.applyMatrix4(basis);
    // the backboard behind the linen (dark, so the frame's opening never shows the wall)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * M + 0.02, H + 2 * M + 0.02), new THREE.MeshBasicMaterial({ color: 0x1a140e }));
    back.applyMatrix4(basis);
    back.position.addScaledVector(this.normal, 0.002);
    for (const m of [mould, slip, back]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    // the glass
    const gm = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, uDustAmt: { value: 0 }, uSize: { value: new THREE.Vector2(W + 2 * M, H + 2 * M) } },
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * M, H + 2 * M), gm);
    this.glass.applyMatrix4(basis);
    this.glass.position.addScaledVector(this.normal, SFRAME.zGlass);
    this.glass.renderOrder = 5;
    this.glass.frustumCulled = false;
    this.group.add(this.glass);
  }

  /** world point at cloth 2D (x, y) (metres from the grid's bottom-left) */
  at(x: number, y: number, out = new THREE.Vector3()) {
    return this.surf.point(x, y, out);
  }
  cell(i: number, j: number) {
    return this.at((i + 0.5) * PITCH, (ROWS - j - 0.5) * PITCH);
  }
  /** a named part's world centre and size */
  box(name: 'alpha' | 'verse' | 'house' | 'wrought' | 'all') {
    const b = boxXY(this.grid.grid.boxes[name]);
    return { centre: this.at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }
  /** a box of the verse's lines li0..li1 (0-based) */
  lines(li0: number, li1: number) {
    const ws = this.grid.grid.words.filter((w) => w.line >= li0 && w.line <= li1);
    const b = boxXY({ i0: Math.min(...ws.map((w) => w.i0)), j0: Math.min(...ws.map((w) => w.j0)), i1: Math.max(...ws.map((w) => w.i1)), j1: Math.max(...ws.map((w) => w.j1)) });
    return { centre: this.at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }

  set(o: { dust?: number; fade?: number }) {
    this.glass.material.uniforms.uDustAmt.value = o.dust ?? 0;
    this.fade(o.fade ?? 0);
  }

  /**
   * Sun-fading: every thread's colour toward its faded self (reds and blues pale and grey toward the sampler's
   * faded tan; dark browns change least). A stand-in on the instance colours until wl-stitch has its own fade.
   */
  private fade(k: number) {
    if (Math.abs(k - this.lastFade) < 1e-4) return;
    this.lastFade = k;
    const attr = (this.work.threads.geometry as THREE.BufferGeometry).getAttribute('iCol') as THREE.InstancedBufferAttribute | undefined;
    if (!attr) return;
    const a = attr.array as Float32Array;
    if (!this.fresh) {
      this.fresh = a.slice();
      this.faded = new Float32Array(a.length);
      // the faded target: the sampler's faded tan, keeping a hint of each thread's own hue; dark threads keep more
      const T = wool(WL.samplerFaded);
      for (let i = 0; i < a.length; i += 3) {
        const r = a[i], g = a[i + 1], b = a[i + 2];
        const lum = 0.3 * r + 0.55 * g + 0.15 * b;
        const keep = lum < 0.05 ? 0.6 : 0.22;
        const hue = [r - lum, g - lum, b - lum];
        const tc = [T.x, T.y, T.z];
        for (let c = 0; c < 3; c++) this.faded[i + c] = a[i + c] * keep + Math.max(0, tc[c] * 0.92 + hue[c] * 0.35) * (1 - keep);
      }
    }
    const f = this.fresh!;
    const d = this.faded!;
    for (let i = 0; i < a.length; i++) a[i] = f[i] + (d[i] - f[i]) * k;
    attr.needsUpdate = true;
  }
}
