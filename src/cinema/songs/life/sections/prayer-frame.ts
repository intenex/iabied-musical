import * as THREE from 'three';
import { HALL_U, HALL_GLSL, wlLit } from '../../../heroes/wl-hall.ts';
import { ClothSurface, Linen, StitchWork } from '../../../heroes/wl-stitch.ts';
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
 *   s.set({ dust, fade })        the glass's dust (0..1) and the threads' sun-fading (0..1, the kit's w.fade)
 */

/** the empty-line guard (SamplerFrame.lines): a box is usable when every edge is finite and it has width and height */
const okBox = (b: { x0: number; x1: number; y0: number; y1: number }) =>
  [b.x0, b.x1, b.y0, b.y1].every(Number.isFinite) && b.x1 - b.x0 > 0 && b.y1 - b.y0 > 0;
let warnedEmpty = false;
const warnEmpty = (what: string) => {
  if (warnedEmpty) return;
  warnedEmpty = true;
  console.warn(`[life sampler] ${what}: no stitched cells; the camera frames the line before it (or the whole sampler)`);
};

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

/**
 * THE SAMPLER'S PICTURE LIGHT (sweep 10 round 6; critic 4 #9 and AAA 2: "a flat frame on a flat wall": no source, no
 * shadow under the frame, the oak read as a grey mat). A brass picture light on two arms over the frame, lit:
 *   - its light on the linen, the wall and the pilaster is the hall's one lamp (wl-light `lampAt`; prayer.ts lights it
 *     in the sampler's shots): a soft source `out` m off the wall and `rise` m over the moulding's top, `size` m big
 *     (further out than the brass shade, so the pool is broad and the sampler's top line is not burnt), adding `k` x
 *     the hall's light to the sampler's middle, `warm` of the way from white to a flame. The exposure meters it, so
 *     the sampler keeps its key and the room falls away round the pool;
 *   - the frame's own oak, gilt slip and the brass take the same light as a point light (`std` x it);
 *   - the frame's shadow lies down the pilaster under it (`shadow` dark at the moulding's foot, gone `reach` m down);
 *   - `oakEnv`: the moulding's share of the studio reflections (at 1 the dark oak read as a grey mat).
 * `on: false` (or `&wlpic=0`) = the frame as before, unlit.
 */
export const PICTURE_LIGHT = {
  on: true,
  /** the brass shade: its length and radius; how far over the moulding's top and off the wall it hangs (m) */
  len: 0.36,
  r: 0.017,
  up: 0.085,
  off: 0.14,
  out: 0.8,
  rise: 0.45,
  size: 0.32,
  k: 1.0,
  warm: 0.5,
  std: 3.0,
  shadow: 0.5,
  reach: 0.22,
  oakEnv: 0.3,
};
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search);
  if (q.get('wlpic') === '0') PICTURE_LIGHT.on = false;
  // A/B: &wlpick=k,out,rise,size,warm
  const v = (q.get('wlpick') ?? '').split(',').map(Number);
  if (q.get('wlpick')) (['k', 'out', 'rise', 'size', 'warm'] as const).forEach((key, i) => Number.isFinite(v[i]) && (PICTURE_LIGHT[key] = v[i]));
}

const SHADOW_FRAG = /* glsl */ `
uniform float uK; varying vec2 vUv;
void main(){
  // darkest under the moulding's foot, gone at the quad's lower edge; soft at both ends
  float a = uK * pow(vUv.y, 2.2) * smoothstep(0.0, 0.14, vUv.x) * smoothstep(0.0, 0.14, 1.0 - vUv.x);
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;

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
  float fres = 0.04 + 0.96 * pow(max(1.0 - abs(dot(n, V)), 0.0), 5.0);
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
  readonly right: THREE.Vector3;
  readonly up = new THREE.Vector3(0, 1, 0);
  readonly normal: THREE.Vector3;
  readonly centre: THREE.Vector3;
  /** the picture light (PICTURE_LIGHT): where its light comes from (world), and its parts */
  readonly lampPos = new THREE.Vector3();
  private lamp?: THREE.PointLight;
  private glow?: THREE.Mesh;
  private shadow?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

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
    const oak = wlLit(new THREE.MeshStandardMaterial({ color: '#2E1F15', roughness: 0.4, metalness: 0, envMapIntensity: PICTURE_LIGHT.on ? PICTURE_LIGHT.oakEnv : 1 }));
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
    // the picture light (PICTURE_LIGHT): a brass shade on two arms from a back plate over the frame, its lit slot,
    // the point light for the frame's own materials, the frame's shadow down the pilaster
    const PL = PICTURE_LIGHT;
    this.lampPos.copy(o.pos).addScaledVector(this.up, oh / 2 + PL.rise).addScaledVector(this.normal, PL.out);
    if (PL.on) {
      const top = oh / 2;
      const brass = wlLit(new THREE.MeshStandardMaterial({ color: '#7A5A2C', roughness: 0.34, metalness: 0.85, envMapIntensity: 0.45 }));
      const parts: THREE.Mesh[] = [];
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(PL.r, PL.r, PL.len, 20), brass);
      shade.rotation.z = Math.PI / 2;
      shade.position.set(0, top + PL.up, PL.off);
      parts.push(shade);
      const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), brass);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        return m;
      };
      for (const sx of [-1, 1]) parts.push(rod(new THREE.Vector3(sx * PL.len * 0.27, top + PL.up + 0.035, 0.004), new THREE.Vector3(sx * PL.len * 0.27, top + PL.up + 0.006, PL.off), 0.0045));
      const plate = new THREE.Mesh(new THREE.BoxGeometry(PL.len * 0.7, 0.034, 0.01), brass);
      plate.position.set(0, top + PL.up + 0.035, 0.005);
      parts.push(plate);
      // the lit slot under the shade, facing down and back at the picture
      this.glow = new THREE.Mesh(new THREE.PlaneGeometry(PL.len * 0.9, PL.r * 1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.56).multiplyScalar(1.15), side: THREE.DoubleSide }));
      this.glow.rotation.x = Math.PI / 2 - 0.5;
      this.glow.position.set(0, top + PL.up - PL.r * 0.92, PL.off - PL.r * 0.3);
      parts.push(this.glow);
      // the frame's shadow on the pilaster's face under it
      this.shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(ow + 0.03, PL.reach),
        new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false }),
      );
      this.shadow.position.set(0, -top - PL.reach / 2 + 0.006, 0.0015);
      parts.push(this.shadow);
      const rig = new THREE.Group();
      for (const m of parts) {
        m.frustumCulled = false;
        rig.add(m);
      }
      rig.applyMatrix4(basis);
      this.group.add(rig);
      this.lamp = new THREE.PointLight(0xffffff, 0, 6, 2);
      this.lamp.position.copy(this.lampPos);
      this.group.add(this.lamp);
    }
  }

  /** the picture light's light for this sub-frame: call after `lampAt` (which sets the hall's lamp), or with false */
  lit(on: boolean) {
    if (!this.lamp) return;
    this.lamp.color.copy(HALL_U.uLampCol.value);
    this.lamp.intensity = on ? PICTURE_LIGHT.std : 0;
    if (this.glow) this.glow.visible = on;
    if (this.shadow) this.shadow.material.uniforms.uK.value = on ? PICTURE_LIGHT.shadow : 0;
  }

  /** world point at cloth 2D (x, y) (metres from the grid's bottom-left) */
  at(x: number, y: number, out = new THREE.Vector3()) {
    return this.surf.point(x, y, out);
  }
  cell(i: number, j: number) {
    return this.at((i + 0.5) * PITCH, (ROWS - j - 0.5) * PITCH);
  }
  /** a named part's world centre and size (an empty part: the whole grid, see SamplerFrame.fallback) */
  box(name: 'alpha' | 'verse' | 'house' | 'wrought' | 'all'): { centre: THREE.Vector3; w: number; h: number } {
    const b = boxXY(this.grid.grid.boxes[name]);
    if (!okBox(b)) {
      warnEmpty(`box '${name}'`);
      return this.whole();
    }
    return { centre: this.at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }
  /**
   * a box of the verse's lines li0..li1 (0-based). THE EMPTY-LINE GUARD (sweep 10 round 11): a line with no stitched
   * cells (round 10: a translated verse the capitals could not draw) boxed Infinity and the camera framing it went NaN
   * (black frames). Now an empty or zero-width line falls back to the line before it, then to the whole grid, and says
   * so once in the console; a laid-out verse takes the first path and draws exactly as before.
   */
  lines(li0: number, li1: number): { centre: THREE.Vector3; w: number; h: number } {
    const ws = this.grid.grid.words.filter((w) => w.line >= li0 && w.line <= li1);
    const b = boxXY({ i0: Math.min(...ws.map((w) => w.i0)), j0: Math.min(...ws.map((w) => w.j0)), i1: Math.max(...ws.map((w) => w.i1)), j1: Math.max(...ws.map((w) => w.j1)) });
    if (!okBox(b)) {
      warnEmpty(`lines ${li0}-${li1}`);
      return li0 > 0 ? this.lines(li0 - 1, li0 - 1) : this.whole();
    }
    return { centre: this.at((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2), w: b.x1 - b.x0, h: b.y1 - b.y0 };
  }
  /** the whole stitched grid (the guards' last fallback: always finite) */
  private whole() {
    const W = COLS * PITCH, H = ROWS * PITCH;
    return { centre: this.at(W / 2, H / 2), w: W, h: H };
  }

  set(o: { dust?: number; fade?: number }) {
    this.glass.material.uniforms.uDustAmt.value = o.dust ?? 0;
    // years of sun: the kit bleaches the dyes toward WL.samplerFaded (strong colours most, browns least, fuzz too)
    this.work.fade = o.fade ?? 0;
  }
}
