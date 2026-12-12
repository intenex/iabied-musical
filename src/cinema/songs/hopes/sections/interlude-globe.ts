import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, fitHeight } from '../../../kit/models.ts';
import { clamp01, hash, smooth } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';
import { restyle } from '../../../heroes/hc-office.ts';

/**
 * THE HEATING GLOBE (interlude, builder D): the antique `globe` model on the
 * desk. Its ball turns on its own tilted axis; tiny brick chimneys sprout on
 * its land and DOUBLE (factories building factories), each with a thread of
 * smoke; its oceans steam and glow faintly hot as the heat rises. Pure
 * functions of time: update() poses everything from its params.
 *
 *   const g = await HeatGlobe.create(cin, { height })   // stands on its origin (y = 0)
 *   group.add(g.group)
 *   g.update(t, { spin, born, heat, steam, smoke })
 *     spin   radians the ball has turned about its axis
 *     born   (i) => seconds: when chimney i sprouts (Infinity = never); i = 0..MAX_CHIMNEYS-1
 *     heat   0..1  the oceans' faint boil glow and the land's scorch
 *     steam  0..1  steam rising off the oceans
 *     smoke  0..1  smoke from the chimneys
 *   g.chimneyWorld(i, out?)  world point at the top of chimney i (for HUD tags)
 *   g.centre(out?)           world centre of the ball;  g.radius  its world radius
 *   g.facing(i)              how much chimney i faces the camera (-1..1)
 *
 * Land and sea come from the model's own map (a warm-ink test on its colour),
 * so the chimneys stand on the printed continents.
 */

export const MAX_CHIMNEYS = 512;
/** world size of a chimney (m): height and width */
const CH_H = 0.015;
const CH_W = 0.0052;
/** chimneys keep this far apart (in ball radii) */
const CH_GAP = 0.066;
/**
 * no factory stands under the stand's brass over the ball (the meridian ring that hugs it, its pins, the pedestal's
 * cup): a factory's footprint (`foot`, half its diagonal, m) keeps `clear` (m) off any part of the stand within its
 * chimney's height of the ball. With the globe still from "factories" (interlude.ts SPIN_STOP) none passes through the
 * ring (sweep 7: turning, the 15 mm chimneys went through it, E 126.9-136.8)
 */
const UNDER_RING = { foot: 0.0055, clear: 0.004 };
/** the furnace mouths' glow (emissive intensity: at no heat, added at full heat) */
const MOUTH_GLOW: [number, number] = [0.7, 1.4];
/**
 * THE SCORCH (round 8; `?globescorch=0` shows the old heat: the land dimmed all at once and the seas glowed through a
 * fine mesh, so the ball went pale and stopped reading as the varnished Earth of the shot before).
 * The printed map stays. From under each factory the varnish chars outward, a slow stain with a ragged edge and a thin
 * ember line at its front; ahead of the char it yellows; round each factory its furnace lays a small orange pool on the
 * ground. All of it is baked once into a small map of the ball (for every direction: when the char arrives there, how
 * near the nearest factory is, when that factory was born), so a frame depends on the film time alone.
 *   creep      s the char takes to travel one radian of the ball (50: about 3 mm a second on the 30 cm globe)
 *   edge       s: the soft width of the char's front;  ragged: how uneven the front is (s of travel)
 *   amberLead  s ahead of the char the varnish has yellowed;  amberAll: how far the whole ball yellows at full heat
 *   char       what the char does to the map's colour (a multiplier) and how much of it shows (charMix)
 *   amber      the yellowed varnish (a multiplier)
 *   pool       the furnaces' light on the ground: sigma (radians), glow [at no heat, added at full heat]
 *   ember      the glowing line at the char's front (at full heat)
 *   sea        the seas' own even warmth at full heat (was 0.3 through the mesh);  rim: the limb's glow (was 0.9)
 *   matte      how rough the charred varnish is (the sound varnish keeps the model's gloss)
 *   tex, span  the baked map's size and the seconds its 8 bits cover from the first factory's birth
 */
const SCORCH = {
  creep: 50,
  edge: 1.6,
  ragged: 1.5,
  amberLead: 5,
  amberAll: 0.6,
  char: [0.4, 0.24, 0.14] as const,
  charMix: 0.82,
  amber: [1.0, 0.83, 0.56] as const,
  pool: { sigma: 0.03, glow: [0.2, 0.7] as const },
  ember: 0.32,
  sea: 0.04,
  rim: 0.4,
  matte: 0.95,
  tex: [384, 192] as const,
  span: 24,
};
const SCORCH_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('globescorch') !== '0';
/** the seas' steam with the scorch on: thinner (alpha was 0.3), and a wisp shows only once it has lifted off the ball
 *  (`fadeIn`: the fractions of its life between which it appears; was 0 to 0.18), so the steam stands in the air over
 *  the map as wisps with depth, where it used to lie on the oceans as a pale veil that hid them */
const STEAM = { alpha: 0.2, fadeIn: [0.08, 0.42] as const };

interface SurfPt {
  p: THREE.Vector3;
  n: THREE.Vector3;
  uv: THREE.Vector2;
}

/**
 * The factories' texture atlas (256 px): left half brick courses (sooty, dark mortar) with a soot band at
 * the bottom (v < 0.12); bottom-right slate roof; top-right the furnace mouth (dark in colour, white in
 * the emissive atlas, so only the chimney's mouth glows).
 */
const AT = { brick: [0, 0.12, 0.5, 1] as const, soot: [0, 0, 0.5, 0.1] as const, roof: [0.52, 0.02, 0.98, 0.48] as const, mouth: [0.55, 0.55, 0.95, 0.95] as const };
function factoryAtlas(emissive: boolean) {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const R = (r: readonly [number, number, number, number]) => [r[0] * S, (1 - r[3]) * S, (r[2] - r[0]) * S, (r[3] - r[1]) * S] as const;
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  if (emissive) {
    c.fillStyle = '#fff';
    c.fillRect(...R(AT.mouth));
    const t = new THREE.CanvasTexture(cv);
    return t;
  }
  // brick courses with dark mortar
  const [bx, by, bw, bh] = R(AT.brick);
  c.fillStyle = '#17110d';
  c.fillRect(bx, by, bw, bh);
  const rows = 16;
  for (let r = 0; r < rows; r++) {
    const y = by + (r / rows) * bh;
    const off = r % 2 ? 0 : 10;
    for (let x = -10; x < bw; x += 20) {
      const v = hash(r * 13 + x * 0.7);
      c.fillStyle = `rgb(${70 + 38 * v},${33 + 15 * v},${25 + 9 * v})`;
      c.fillRect(bx + x + off + 1, y + 1, 18, bh / rows - 2);
    }
  }
  // soot streaks down the brick
  for (let i = 0; i < 14; i++) {
    const x = bx + hash(i * 3.1) * bw;
    const g = c.createLinearGradient(0, by, 0, by + bh * (0.3 + 0.5 * hash(i)));
    g.addColorStop(0, 'rgba(8,6,5,0.75)');
    g.addColorStop(1, 'rgba(8,6,5,0)');
    c.fillStyle = g;
    c.fillRect(x, by, 3 + 6 * hash(i * 7.7), bh);
  }
  c.fillStyle = '#0c0a09';
  c.fillRect(...R(AT.soot));
  // slate roof
  const [rx, ry, rw, rh] = R(AT.roof);
  c.fillStyle = '#2a2b2f';
  c.fillRect(rx, ry, rw, rh);
  c.fillStyle = '#1b1c20';
  for (let y = 0; y < rh; y += 8) c.fillRect(rx, ry + y, rw, 2);
  // the mouth: near black (it glows in the emissive atlas)
  c.fillStyle = '#140804';
  c.fillRect(...R(AT.mouth));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** remap a box face's UVs (face f of a BoxGeometry: +x, -x, +y, -y, +z, -z) into an atlas region */
function mapFaces(g: THREE.BufferGeometry, faces: number[], r: readonly [number, number, number, number]) {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (const f of faces)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1]));
    }
}
const ALL = [0, 1, 2, 3, 4, 5];

/** where on a factory its chimney's mouth is (metres, factory-local: base at y = 0, +y up) */
export const STACK_TOP = new THREE.Vector3(0, 0, 0);

/**
 * a factory, base at y = 0 (metres): a low brick works with a slate gable roof, and its tapering brick
 * chimney with a soot ring, a dark cap and a furnace mouth that glows
 */
function factoryGeometry() {
  const BW = 0.0085;
  const BH = 0.0038;
  const BD = 0.0058;
  const works = new THREE.BoxGeometry(BW, BH, BD);
  mapFaces(works, [0, 1, 3, 4, 5], [AT.brick[0], AT.brick[1], AT.brick[2], AT.brick[1] + 0.3]);
  mapFaces(works, [2], AT.roof);
  works.translate(-0.0012, BH / 2, 0);
  const gable = new THREE.BoxGeometry(BW * 0.98, BD * 0.5, BD * 0.5);
  mapFaces(gable, ALL, AT.roof);
  gable.rotateX(Math.PI / 4);
  gable.translate(-0.0012, BH, 0);
  const CW = 0.0026;
  const CH = 0.0135;
  const cx = BW * 0.32;
  const stack = new THREE.BoxGeometry(CW, CH, CW);
  mapFaces(stack, ALL, AT.brick);
  const sp = stack.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > 0) sp.setXYZ(i, sp.getX(i) * 0.78, sp.getY(i), sp.getZ(i) * 0.78);
  stack.translate(cx, CH / 2, 0);
  const ring = new THREE.BoxGeometry(CW * 0.98, CH * 0.06, CW * 0.98);
  mapFaces(ring, ALL, AT.soot);
  ring.translate(cx, CH * 0.76, 0);
  const cap = new THREE.BoxGeometry(CW * 1.0, CH * 0.07, CW * 1.0);
  mapFaces(cap, ALL, AT.soot);
  cap.translate(cx, CH * 0.965, 0);
  const mouth = new THREE.BoxGeometry(CW * 0.5, CH * 0.012, CW * 0.5);
  mapFaces(mouth, ALL, AT.mouth);
  mouth.translate(cx, CH * 1.0, 0);
  STACK_TOP.set(cx, CH * 1.02, 0);
  // recompute normals for the tapered stack
  stack.computeVertexNormals();
  return mergeSimple([works, gable, stack, ring, cap, mouth]);
}
function mergeSimple(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let off = 0;
  for (const g of gs) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(u.getX(i), u.getY(i));
    }
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(idx);
  return out;
}

/** a soft cloud puff (several overlapping blobs), white on transparent */
let puffTex: THREE.CanvasTexture | null = null;
function puff() {
  if (puffTex) return puffTex;
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S - 0.5;
      const v = (y + 0.5) / S - 0.5;
      const r = Math.hypot(u, v) * 2;
      // a soft falloff, broken a little by low-frequency value noise (wispy, never blobby)
      const n = 0.5 * Math.sin(u * 9.1 + Math.sin(v * 7.3) * 1.7) * Math.sin(v * 8.3 + Math.sin(u * 6.1) * 1.9) + 0.5;
      const a = Math.max(0, 1 - r) ** 1.8 * (0.55 + 0.45 * n);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * Math.min(1, a));
    }
  c.putImageData(img, 0, 0);
  puffTex = new THREE.CanvasTexture(cv);
  return puffTex;
}

/**
 * Soft wisps rising from points on the ball (smoke from the chimneys, steam off
 * the sea): camera-facing puffs posed in the vertex shader from uTime, so they
 * motion-blur and defocus with the frame.
 */
class Plumes {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(src: { p: THREE.Vector3; n: THREE.Vector3 }[], o: { perSource: number; color: THREE.Color; size: number; rise: number; period: number; lift: number; alpha: number; grow?: number; fadeIn?: readonly [number, number] }) {
    const n = src.length * o.perSource;
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('uv', base.getAttribute('uv'));
    const aP = new Float32Array(n * 3);
    const aN = new Float32Array(n * 3);
    const aS = new Float32Array(n * 2);
    for (let i = 0; i < src.length; i++)
      for (let k = 0; k < o.perSource; k++) {
        const j = i * o.perSource + k;
        aP.set([src[i].p.x, src[i].p.y, src[i].p.z], j * 3);
        aN.set([src[i].n.x, src[i].n.y, src[i].n.z], j * 3);
        aS[j * 2] = i;
        aS[j * 2 + 1] = (k + hash(i * 7.1 + k * 1.3)) / o.perSource;
      }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 3));
    g.setAttribute('aN', new THREE.InstancedBufferAttribute(aN, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aS, 2));
    g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uBall: { value: new THREE.Matrix4() },
        uTime: { value: 0 },
        uAmt: { value: 0 },
        uCount: { value: 0 },
        uColor: { value: o.color.clone() },
        uLight: { value: new THREE.Color(1, 1, 1) },
        uSize: { value: o.size },
        uGrow: { value: o.grow ?? 2.2 },
        uRise: { value: o.rise },
        uLift: { value: o.lift },
        uPeriod: { value: o.period },
        uAlpha: { value: o.alpha },
        uTex: { value: puff() },
        uFacing: { value: 0 },
        uFadeIn: { value: new THREE.Vector2(o.fadeIn?.[0] ?? 0, o.fadeIn?.[1] ?? 0.18) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute vec3 aN; attribute vec2 aSeed;
        uniform mat4 uBall; uniform float uTime, uAmt, uCount, uSize, uGrow, uRise, uLift, uPeriod, uFacing; uniform vec2 uFadeIn;
        varying float vA; varying vec2 vUv; varying float vSeed;
        void main(){
          float idx = aSeed.x;
          vSeed = fract(aSeed.y * 7.31 + idx * 0.137);
          vec3 base = (uBall * vec4(aP, 1.0)).xyz;
          vec3 nW = normalize(mat3(uBall) * aN);
          float age = fract(uTime / uPeriod + aSeed.y);
          float alive = step(idx + 0.5, uCount) * uAmt;
          vec3 c = base + nW * (uLift + age * uRise * 0.25) + vec3(0.0, 1.0, 0.0) * age * uRise;
          c.x += sin(uTime * 0.7 + vSeed * 40.0) * 0.25 * uRise * age;
          c.z += cos(uTime * 0.6 + vSeed * 31.0) * 0.25 * uRise * age;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          // only wisps on the side facing the camera (or rising over the rim) show
          vec3 toCam = normalize(cameraPosition - base);
          float face = smoothstep(-0.25, 0.25, dot(nW, toCam) + age * 0.9) * (1.0 - smoothstep(0.35, 0.8, dot(nW, toCam) - age * 0.6));
          float s = uSize * (0.4 + uGrow * age);
          float ang = vSeed * 6.28 + uTime * 0.3 * (vSeed - 0.5);
          vec2 q = position.xy;
          q = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
          mv.xy += q * s;
          gl_Position = projectionMatrix * mv;
          vUv = uv;
          vA = alive * mix(1.0, face, uFacing) * smoothstep(uFadeIn.x, uFadeIn.y, age) * (1.0 - smoothstep(max(0.35, uFadeIn.y), 1.0, age));
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor, uLight; uniform float uAlpha; uniform sampler2D uTex;
        varying float vA; varying vec2 vUv; varying float vSeed;
        void main(){
          if (vA <= 0.001) discard;
          float a = texture2D(uTex, vUv).a * vA * uAlpha;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uColor * uLight, a);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
  }
}

export class HeatGlobe {
  readonly group = new THREE.Group();
  ball: THREE.Mesh | null = null;
  radius = 0.15;
  private axisLocal = new THREE.Vector3(0, 0, 1);
  private baseQuat = new THREE.Quaternion();
  private chim!: THREE.InstancedMesh;
  private chimMat!: THREE.MeshStandardMaterial;
  private chimQ: THREE.Quaternion[] = [];
  private stackTop: THREE.Vector3[] = [];
  private chimPts: SurfPt[] = [];
  private chimH = 1;
  private smoke!: Plumes;
  private steam!: Plumes;
  private heatU = {
    uHeat: { value: 0 },
    uSea: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uScorch: { value: null as THREE.Texture | null },
    uScorchT0: { value: 1e9 },
    uCtr: { value: new THREE.Vector3() },
  };
  private scorchBaked = false;
  private worldScale = 1;
  private land: SurfPt[] = [];
  private column!: Plumes;
  readonly heatLight = new THREE.PointLight(new THREE.Color(HC.heat), 0, 1.6, 2);
  private rLocal = 1;
  private cinRef!: Cinema;
  /** the stand's meshes (everything in the model but the ball) */
  private stand: THREE.Mesh[] = [];

  static async create(cin: Cinema, o: { height?: number } = {}) {
    const g = new HeatGlobe();
    await g.build(cin, o.height ?? 0.42);
    return g;
  }

  private async build(cin: Cinema, height: number) {
    const m = await tryModel('globe');
    if (!m) return;
    const inst = m.instance();
    fitHeight(inst.root, height);
    restyle(inst.root, cin, { env: 0.22 });
    this.group.add(inst.root);
    inst.root.updateMatrixWorld(true);
    let ball: THREE.Mesh | null = null;
    inst.root.traverse((ob) => {
      const me = ob as THREE.Mesh;
      if (me.isMesh && /Globe\.003|Globe_low/.test((me.material as THREE.Material).name + me.name)) ball = me;
    });
    if (!ball) return;
    inst.root.traverse((ob) => {
      const me = ob as THREE.Mesh;
      if (me.isMesh && me !== ball) this.stand.push(me);
    });
    this.ball = ball as THREE.Mesh;
    const B = this.ball;
    B.material = (B.material as THREE.MeshStandardMaterial).clone();
    this.baseQuat.copy(B.quaternion);
    this.worldScale = new THREE.Vector3().setFromMatrixScale(B.matrixWorld).x;
    const geo = B.geometry;
    geo.computeBoundingSphere();
    const rLocal = geo.boundingSphere!.radius;
    this.radius = rLocal * this.worldScale;
    // the pole axis: from the UV row at one pole to the other
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const nor = geo.getAttribute('normal') as THREE.BufferAttribute;
    const lo = new THREE.Vector3();
    const hi = new THREE.Vector3();
    let nl = 0;
    let nh = 0;
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i);
      if (v < 0.04) {
        lo.add(new THREE.Vector3().fromBufferAttribute(pos, i));
        nl++;
      } else if (v > 0.96) {
        hi.add(new THREE.Vector3().fromBufferAttribute(pos, i));
        nh++;
      }
    }
    if (nl && nh) this.axisLocal.copy(hi.divideScalar(nh)).sub(lo.divideScalar(nl)).normalize();
    // land and sea from the printed map
    const map = (B.material as THREE.MeshStandardMaterial).map;
    const S = 256;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    let sea: Uint8ClampedArray | null = null;
    if (map?.image) {
      c.filter = 'blur(2px)';
      c.drawImage(map.image as CanvasImageSource, 0, 0, S, S);
      const d = c.getImageData(0, 0, S, S).data;
      sea = new Uint8ClampedArray(S * S);
      const out = c.createImageData(S, S);
      for (let i = 0; i < S * S; i++) {
        const land = d[i * 4] - d[i * 4 + 1] > 17;
        sea[i] = land ? 0 : 255;
        out.data[i * 4] = out.data[i * 4 + 1] = out.data[i * 4 + 2] = sea[i];
        out.data[i * 4 + 3] = 255;
      }
      c.filter = 'none';
      c.putImageData(out, 0, 0);
      const st = new THREE.CanvasTexture(cv);
      st.flipY = map.flipY;
      st.colorSpace = THREE.NoColorSpace;
      this.heatU.uSea.value = st;
    }
    const isLand = (u: number, v: number) => {
      if (!sea) return hash(u * 91 + v * 13) > 0.7;
      const x = Math.min(S - 1, Math.max(0, Math.floor(u * S)));
      const y = Math.min(S - 1, Math.max(0, Math.floor((map!.flipY ? 1 - v : v) * S)));
      return sea[y * S + x] === 0;
    };
    // sample the surface evenly (area-weighted, deterministic)
    const idx = geo.getIndex();
    const tri = idx ? idx.count / 3 : pos.count / 3;
    const ia = (k: number) => (idx ? idx.getX(k) : k);
    const pts: { land: boolean; s: SurfPt }[] = [];
    const A = new THREE.Vector3(), Bv = new THREE.Vector3(), C = new THREE.Vector3();
    const per = 26000 / tri;
    for (let f = 0; f < tri; f++) {
      const a = ia(f * 3), b = ia(f * 3 + 1), cc = ia(f * 3 + 2);
      A.fromBufferAttribute(pos, a);
      Bv.fromBufferAttribute(pos, b);
      C.fromBufferAttribute(pos, cc);
      const area = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)).length() / 2;
      const want = per * area / ((4 * Math.PI * rLocal * rLocal) / tri);
      const nS = Math.floor(want) + (hash(f * 3.7) < want % 1 ? 1 : 0);
      for (let k = 0; k < nS; k++) {
        let r1 = hash(f * 17.3 + k * 3.1);
        let r2 = hash(f * 5.9 + k * 11.7);
        if (r1 + r2 > 1) {
          r1 = 1 - r1;
          r2 = 1 - r2;
        }
        const w0 = 1 - r1 - r2;
        const p = new THREE.Vector3().addScaledVector(A, w0).addScaledVector(Bv, r1).addScaledVector(C, r2);
        const n = new THREE.Vector3().addScaledVector(new THREE.Vector3().fromBufferAttribute(nor, a), w0).addScaledVector(new THREE.Vector3().fromBufferAttribute(nor, b), r1).addScaledVector(new THREE.Vector3().fromBufferAttribute(nor, cc), r2).normalize();
        const u = uv.getX(a) * w0 + uv.getX(b) * r1 + uv.getX(cc) * r2;
        const v = uv.getY(a) * w0 + uv.getY(b) * r1 + uv.getY(cc) * r2;
        pts.push({ land: isLand(u, v), s: { p, n, uv: new THREE.Vector2(u, v) } });
      }
    }
    const land = pts.filter((q) => q.land).map((q) => q.s);
    const ocean = pts.filter((q) => !q.land).map((q) => q.s);
    const seaPick = ocean.filter((_, i) => i % 23 === 0).slice(0, 700);
    this.steam = new Plumes(seaPick, { perSource: 2, color: new THREE.Color(0.92, 0.9, 0.87), size: 0.016, grow: 3.6, rise: 0.12, period: 3.8, lift: 0.002, alpha: SCORCH_ON ? STEAM.alpha : 0.3, fadeIn: SCORCH_ON ? STEAM.fadeIn : undefined });
    this.steam.mat.uniforms.uFacing.value = 1;
    this.group.add(this.steam.mesh);
    // the column of smoke that stands over a busy world (wide shots): big slow puffs off the top
    const top = land.filter((q) => q.n.clone().transformDirection(B.matrixWorld).y > 0.35).filter((_, i) => i % 40 === 0).slice(0, 90);
    this.column = new Plumes(top.length ? top : land.slice(0, 60), { perSource: 2, color: new THREE.Color(0.3, 0.25, 0.22), size: 0.035, grow: 3.5, rise: 0.38, period: 5.5, lift: 0.01, alpha: 0.22 });
    this.group.add(this.column.mesh);
    // the scorch map starts empty (nothing charred, no pools); bakeScorch fills it once the factories' births are known
    const blank = new THREE.DataTexture(new Uint8Array([255, 0, 255, 255]), 1, 1, THREE.RGBAFormat);
    blank.needsUpdate = true;
    this.heatU.uScorch.value = blank;
    // the planet's own heat lights the desk round it
    this.heatLight.position.copy(this.group.worldToLocal(new THREE.Vector3().setFromMatrixPosition(B.matrixWorld)));
    this.group.add(this.heatLight);
    this.land = land;
    this.rLocal = rLocal;
    this.cinRef = cin;
    // the sea's faint boil glow and the land's scorch, in the ball's own material
    const bm = B.material as THREE.MeshStandardMaterial;
    const U = this.heatU;
    U.uCtr.value.copy(geo.boundingSphere!.center);
    const f = (n: number) => n.toFixed(4);
    const v3 = (c: readonly [number, number, number]) => `vec3(${f(c[0])}, ${f(c[1])}, ${f(c[2])})`;
    bm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      if (!SCORCH_ON) {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform float uHeat; uniform float uTime; uniform sampler2D uSea;`)
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
          float seaM = texture2D(uSea, vMapUv).r;
          diffuseColor.rgb *= mix(1.0, mix(0.55, 0.85, seaM), uHeat);`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
          float bub = 0.6 + 0.4 * sin(vMapUv.x * 900.0 + uTime * 5.0) * sin(vMapUv.y * 700.0 - uTime * 4.0);
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * seaM * uHeat * uHeat * 0.3 * bub;
          float fres = pow(max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0), 2.5);
          totalEmissiveRadiance += vec3(1.0, 0.33, 0.07) * fres * uHeat * 0.9;`,
          );
        return;
      }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vHcLocal;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvHcLocal = position;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uHeat; uniform float uTime; uniform sampler2D uSea; uniform sampler2D uScorch; uniform float uScorchT0; uniform vec3 uCtr; varying vec3 vHcLocal;`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float seaM = texture2D(uSea, vMapUv).r;
          // the scorch map: r when the char arrives here, g how near the nearest factory is, b when that factory was born
          vec3 hcD = normalize(vHcLocal - uCtr);
          vec2 hcUv = vec2(atan(hcD.z, hcD.x) * 0.15915494 + 0.5, acos(clamp(hcD.y, -1.0, 1.0)) * 0.31830989);
          vec4 hcS = texture2D(uScorch, hcUv);
          float hcFront = uTime - (uScorchT0 + hcS.r * ${f(SCORCH.span)});
          float hcChar = smoothstep(0.0, ${f(SCORCH.edge)}, hcFront) * step(hcS.r, 0.995);
          float hcAmber = max(smoothstep(${f(-SCORCH.amberLead)}, 0.0, hcFront) * step(hcS.r, 0.995), ${f(SCORCH.amberAll)} * uHeat);
          diffuseColor.rgb *= mix(vec3(1.0), ${v3(SCORCH.amber)}, hcAmber);
          diffuseColor.rgb *= mix(vec3(1.0), ${v3(SCORCH.char)}, hcChar * ${f(SCORCH.charMix)});`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, ${f(SCORCH.matte)}, hcChar);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * seaM * uHeat * uHeat * ${f(SCORCH.sea)};
          float hcBorn = smoothstep(0.0, 0.3, uTime - (uScorchT0 + hcS.b * ${f(SCORCH.span)})) * step(hcS.b, 0.995);
          totalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * hcS.g * hcBorn * (${f(SCORCH.pool.glow[0])} + ${f(SCORCH.pool.glow[1])} * uHeat);
          float hcEmber = smoothstep(-0.5, 0.15, hcFront) * (1.0 - smoothstep(0.15, ${f(SCORCH.edge)}, hcFront)) * step(hcS.r, 0.995);
          totalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * hcEmber * uHeat * ${f(SCORCH.ember)};
          float fres = pow(max(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0), 2.5);
          totalEmissiveRadiance += vec3(1.0, 0.33, 0.07) * fres * uHeat * ${f(SCORCH.rim)};`,
        );
    };
    bm.customProgramCacheKey = () => (SCORCH_ON ? 'hc-heat-globe-scorch' : 'hc-heat-globe');
    bm.needsUpdate = true;
  }

  /**
   * the land a factory may stand on at the ball's current pose (`inv`: world -> ball): not under the stand's brass.
   * The stand's triangles near the ball are sampled densely (every ~half the clearance); their directions from the
   * ball's centre go in a coarse grid, so each land point checks only its neighbours.
   */
  private clearOfStand(inv: THREE.Matrix4): SurfPt[] {
    const B = this.ball!;
    const ctr = B.geometry.boundingSphere!.center;
    const ws = this.worldScale;
    const reach = this.rLocal + (CH_H + UNDER_RING.clear) / ws;
    const ang = (UNDER_RING.foot + UNDER_RING.clear) / this.radius;
    const cosA = Math.cos(ang);
    const step = 0.5 * ang * this.rLocal;
    const grid = new Map<string, THREE.Vector3[]>();
    const key = (d: THREE.Vector3, ox = 0, oy = 0, oz = 0) => `${Math.floor(d.x / ang) + ox},${Math.floor(d.y / ang) + oy},${Math.floor(d.z / ang) + oz}`;
    const toBall = new THREE.Matrix4();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
    let n = 0;
    for (const me of this.stand) {
      me.updateWorldMatrix(true, false);
      toBall.multiplyMatrices(inv, me.matrixWorld);
      const pos = me.geometry.getAttribute('position') as THREE.BufferAttribute;
      const idx = me.geometry.getIndex();
      const tris = idx ? idx.count / 3 : pos.count / 3;
      for (let f = 0; f < tris; f++) {
        a.fromBufferAttribute(pos, idx ? idx.getX(f * 3) : f * 3).applyMatrix4(toBall);
        b.fromBufferAttribute(pos, idx ? idx.getX(f * 3 + 1) : f * 3 + 1).applyMatrix4(toBall);
        c.fromBufferAttribute(pos, idx ? idx.getX(f * 3 + 2) : f * 3 + 2).applyMatrix4(toBall);
        const near = Math.min(a.distanceTo(ctr), b.distanceTo(ctr), c.distanceTo(ctr));
        const edge = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
        if (near - edge > reach) continue;
        const k = Math.min(40, Math.max(1, Math.ceil(edge / step)));
        for (let i = 0; i <= k; i++)
          for (let j = 0; j <= k - i; j++) {
            q.copy(a).addScaledVector(b.clone().sub(a), i / k).addScaledVector(c.clone().sub(a), j / k);
            if (q.distanceTo(ctr) > reach) continue;
            const d = q.clone().sub(ctr).normalize();
            const kk = key(d);
            const cell = grid.get(kk);
            if (cell) cell.push(d);
            else grid.set(kk, [d]);
            n++;
          }
      }
    }
    const under = (p: THREE.Vector3) => {
      const d = p.clone().sub(ctr).normalize();
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++)
          for (let oz = -1; oz <= 1; oz++) {
            const cell = grid.get(key(d, ox, oy, oz));
            if (cell) for (const o of cell) if (o.dot(d) > cosA) return true;
          }
      return false;
    };
    const ok = this.land.filter((s) => !under(s.p));
    console.warn(`HeatGlobe: ${this.land.length - ok.length} of ${this.land.length} land points under the stand (${n} samples)`);
    return ok;
  }

  /**
   * the scorch map (SCORCH): for every direction from the ball's centre (an equirect map in the ball's own frame),
   *   r  when the char arrives there: the earliest of (a factory's birth + its distance x creep), made ragged
   *   g  how near the nearest factory stands (its furnace's pool of light)
   *   b  when that pool lights: the earliest of (a factory's birth + a short spread)
   * times as seconds from the first birth over SCORCH.span, in 8 bits. Baked once from `born`, which is a pure schedule.
   */
  private bakeScorch(born: (i: number) => number) {
    const B = this.ball;
    if (!B || !this.chimPts.length) return;
    const [W, H] = SCORCH.tex;
    const ctr = B.geometry.boundingSphere!.center;
    const N = this.chimPts.length;
    const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), T = new Float32Array(N);
    let t0 = Infinity;
    const d3 = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      d3.copy(this.chimPts[i].p).sub(ctr).normalize();
      X[i] = d3.x;
      Y[i] = d3.y;
      Z[i] = d3.z;
      T[i] = born(i);
      if (T[i] < t0) t0 = T[i];
    }
    if (!isFinite(t0)) return;
    const data = new Uint8Array(W * H * 4);
    const sig = SCORCH.pool.sigma;
    const q = (v: number) => Math.max(0, Math.min(255, Math.round((v / SCORCH.span) * 255)));
    for (let y = 0; y < H; y++) {
      const th = ((y + 0.5) / H) * Math.PI;
      const sy = Math.sin(th), cy = Math.cos(th);
      for (let x = 0; x < W; x++) {
        const ph = ((x + 0.5) / W - 0.5) * Math.PI * 2;
        const dx = sy * Math.cos(ph), dy = cy, dz = sy * Math.sin(ph);
        let fChar = Infinity, fBorn = Infinity, near = 9;
        for (let i = 0; i < N; i++) {
          if (T[i] === Infinity) continue;
          // the chord for the angle: equal for near things, and only near things matter
          const d = Math.sqrt(Math.max(0, 2 - 2 * (dx * X[i] + dy * Y[i] + dz * Z[i])));
          const a = T[i] + d * SCORCH.creep;
          if (a < fChar) fChar = a;
          const b = T[i] + d * 8;
          if (b < fBorn) fBorn = b;
          if (d < near) near = d;
        }
        // a ragged front: smooth, fixed unevenness in the ball's own frame
        const n = 0.55 * Math.sin(dx * 23.1 + 1.7) * Math.sin(dy * 19.3 + 0.4) + 0.45 * Math.sin(dz * 29.7 + 2.9) * Math.sin(dx * 17.9 + dy * 13.1 + 4.2) + 0.35 * Math.sin(dy * 47.0 + dz * 41.0 + 0.8) * Math.sin(dx * 39.0 + 2.2);
        const k = (y * W + x) * 4;
        data[k] = q(fChar - t0 + SCORCH.ragged * n + SCORCH.ragged);
        data[k + 1] = Math.round(255 * Math.exp(-((near / sig) ** 2)));
        data[k + 2] = q(fBorn - t0);
        data[k + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    this.heatU.uScorch.value = tex;
    this.heatU.uScorchT0.value = t0;
    this.scorchBaked = true;
  }

  /**
   * plant the chimneys: the first factory stands on the land facing `dirWorld`
   * (world direction from the ball's centre, at the ball's CURRENT pose; call
   * update() with the spin of that moment first); later ones spread out from it
   * in rings, keeping apart.
   */
  plantFacing(dirWorld: THREE.Vector3) {
    const B = this.ball;
    if (!B || !this.land.length) return;
    const rLocal = this.rLocal;
    const cin = this.cinRef;
    const inv = new THREE.Matrix4().copy(B.matrixWorld).invert();
    const land = this.clearOfStand(inv);
    const want = dirWorld.clone().normalize().transformDirection(inv);
    let best = 0;
    let bd = -2;
    land.forEach((q, i) => {
      const d = q.n.dot(want);
      if (d > bd) {
        bd = d;
        best = i;
      }
    });
    const seedDir = land[best].n.clone();
    const ranked = land
      .map((q, i) => ({ s: q, r: Math.acos(Math.max(-1, Math.min(1, q.n.dot(seedDir)))) + 0.35 * hash(i * 1.37) }))
      .sort((x, y) => x.r - y.r);
    const gap = CH_GAP * rLocal;
    const picked: SurfPt[] = [];
    for (const q of ranked) {
      if (picked.length >= MAX_CHIMNEYS) break;
      let ok = true;
      for (let j = 0; j < picked.length; j++)
        if (picked[j].p.distanceToSquared(q.s.p) < gap * gap) {
          ok = false;
          break;
        }
      if (ok) picked.push(q.s);
    }
    this.chimPts = picked;
    this.chimH = 1 / this.worldScale;
    const cmat = new THREE.MeshStandardMaterial({ map: factoryAtlas(false), roughness: 0.85, emissive: new THREE.Color(HC.heat), emissiveMap: factoryAtlas(true), emissiveIntensity: 0 });
    cmat.envMap = cin.envMap;
    cmat.envMapIntensity = 0.06;
    this.chimMat = cmat;
    const geo = factoryGeometry();
    this.chim = new THREE.InstancedMesh(geo, cmat, Math.max(1, picked.length));
    // each factory turns its own way about the ground; its smoke rises from its chimney's mouth
    const up = new THREE.Vector3(0, 1, 0);
    this.chimQ = picked.map((P, i) => new THREE.Quaternion().setFromUnitVectors(up, P.n).multiply(new THREE.Quaternion().setFromAxisAngle(up, hash(i * 9.7) * Math.PI * 2)));
    this.stackTop = picked.map((P, i) => P.p.clone().add(STACK_TOP.clone().applyQuaternion(this.chimQ[i]).multiplyScalar(this.chimH)));
    console.warn(`HeatGlobe: ${picked.length} factories planted (ball radius ${this.radius.toFixed(3)} m)`);
    this.chim.castShadow = true;
    this.chim.receiveShadow = true;
    this.chim.frustumCulled = false;
    B.add(this.chim);
    this.smoke = new Plumes(picked.map((P, i) => ({ p: this.stackTop[i], n: P.n })), { perSource: 2, color: new THREE.Color(0.17, 0.15, 0.14), size: 0.0045, grow: 3.4, rise: 0.055, period: 2.4, lift: 0.0006, alpha: 0.5 });
    this.smoke.mat.uniforms.uFacing.value = 1;
    this.group.add(this.smoke.mesh);
  }

  update(t: number, o: { spin?: number; born?: (i: number) => number; heat?: number; steam?: number; smoke?: number; column?: number; heatLight?: number }) {
    const B = this.ball;
    if (!B) return;
    B.quaternion.copy(this.baseQuat).multiply(new THREE.Quaternion().setFromAxisAngle(this.axisLocal, o.spin ?? 0));
    // parents too: on a section's first frame the scene hasn't been rendered yet, so their world matrices are stale
    B.updateWorldMatrix(true, true);
    if (SCORCH_ON && !this.scorchBaked && o.born && this.chim) this.bakeScorch(o.born);
    this.heatU.uHeat.value = clamp01(o.heat ?? 0);
    this.heatU.uTime.value = t;
    if (this.chimMat) this.chimMat.emissiveIntensity = MOUTH_GLOW[0] + MOUTH_GLOW[1] * clamp01(o.heat ?? 0);
    // chimneys sprout with a small overshoot
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let alive = 0;
    for (let i = 0; i < (this.chim ? this.chimPts.length : 0); i++) {
      const b = o.born ? o.born(i) : Infinity;
      const a = t - b;
      let k = 0;
      if (a > 0) {
        const u = clamp01(a / 0.22);
        k = u < 1 ? smooth(u) * (1 + 0.25 * Math.sin(u * Math.PI)) : 1;
        alive = i + 1;
      }
      const P = this.chimPts[i];
      q.copy(this.chimQ[i]);
      const w = this.chimH * (0.5 + 0.5 * Math.min(1, k * 1.4));
      s.set(w, this.chimH * Math.max(1e-4, k) * (0.9 + 0.2 * hash(i * 2.3)), w);
      m.compose(P.p.clone().addScaledVector(P.n, -0.0006 * this.chimH), q, s);
      this.chim.setMatrixAt(i, m);
    }
    if (this.chim) this.chim.instanceMatrix.needsUpdate = true;
    this.heatLight.intensity = (o.heatLight ?? 0.6) * clamp01(o.heat ?? 0) ** 1.5;
    if (this.column) {
      this.column.mat.uniforms.uCount.value = 1e9;
      this.column.mat.uniforms.uAmt.value = clamp01(o.column ?? 0);
      const lc = new THREE.Color(HC.lamp).lerp(new THREE.Color(HC.heat), clamp01(o.heat ?? 0));
      this.column.mat.uniforms.uLight.value.copy(lc).multiplyScalar(1.1);
    }
    for (const pl of [this.smoke, this.steam, this.column]) {
      if (!pl) continue;
      pl.mat.uniforms.uBall.value.copy(B.matrixWorld);
      pl.mat.uniforms.uTime.value = t;
    }
    if (this.smoke) {
      this.smoke.mat.uniforms.uCount.value = alive;
      this.smoke.mat.uniforms.uAmt.value = clamp01(o.smoke ?? 0);
    }
    if (!this.steam) return;
    this.steam.mat.uniforms.uCount.value = 1e9;
    this.steam.mat.uniforms.uAmt.value = clamp01(o.steam ?? 0);
    const light = new THREE.Color(HC.lamp).lerp(new THREE.Color(HC.heat), clamp01(o.heat ?? 0));
    if (this.smoke) this.smoke.mat.uniforms.uLight.value.copy(light).multiplyScalar(0.9);
    this.steam.mat.uniforms.uLight.value.copy(new THREE.Color(1, 1, 1)).lerp(light, 0.55).multiplyScalar(0.8);
  }

  get chimneyCount() {
    return this.chimPts.length;
  }
  chimneyWorld(i: number, out = new THREE.Vector3()) {
    const P = this.chimPts[Math.min(i, this.chimPts.length - 1)];
    if (!P || !this.ball) return out.set(0, 0, 0);
    return out.copy(this.stackTop[Math.min(i, this.stackTop.length - 1)] ?? P.p).applyMatrix4(this.ball.matrixWorld);
  }
  chimneyNormal(i: number, out = new THREE.Vector3()) {
    const P = this.chimPts[Math.min(i, this.chimPts.length - 1)];
    if (!P || !this.ball) return out.set(0, 1, 0);
    return out.copy(P.n).transformDirection(this.ball.matrixWorld);
  }
  centre(out = new THREE.Vector3()) {
    if (!this.ball) return out.copy(this.group.position);
    return out.setFromMatrixPosition(this.ball.matrixWorld);
  }
}
