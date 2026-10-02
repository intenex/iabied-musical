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
const CH_GAP = 0.06;

interface SurfPt {
  p: THREE.Vector3;
  n: THREE.Vector3;
  uv: THREE.Vector2;
}

function brickTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#20100a';
  c.fillRect(0, 0, 64, 256);
  const rows = 22;
  for (let r = 0; r < rows; r++) {
    const y = (r / rows) * 256;
    const off = r % 2 ? 0 : 16;
    for (let x = -16; x < 64; x += 32) {
      const v = hash(r * 13 + x);
      c.fillStyle = `rgb(${92 + 46 * v},${36 + 16 * v},${24 + 10 * v})`;
      c.fillRect(x + off + 1, y + 1, 30, 256 / rows - 2);
    }
  }
  // soot near the top
  const g = c.createLinearGradient(0, 8, 0, 44);
  g.addColorStop(0, 'rgba(14,8,5,0.9)');
  g.addColorStop(1, 'rgba(14,8,5,0)');
  c.fillStyle = g;
  c.fillRect(0, 8, 64, 36);
  // the very top row (the cap's mouth) is the furnace glow in the emissive map
  c.fillStyle = '#120a06';
  c.fillRect(0, 0, 64, 8);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function furnaceTexture() {
  const cv = document.createElement('canvas');
  cv.width = 8;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 8, 256);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 8, 7);
  const t = new THREE.CanvasTexture(cv);
  return t;
}

/** a brick chimney stack, base at y = 0: the stack, a sooty capping band, and a glowing mouth inset on top */
function chimneyGeometry() {
  const stack = new THREE.BoxGeometry(CH_W, CH_H, CH_W);
  stack.translate(0, CH_H / 2, 0);
  const cap = new THREE.BoxGeometry(CH_W * 1.3, CH_H * 0.09, CH_W * 1.3);
  cap.translate(0, CH_H * 0.955, 0);
  // the cap is soot (the dark band of the texture), never the glow
  const cuv = cap.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i), 0.9 + cuv.getY(i) * 0.04);
  const mouth = new THREE.BoxGeometry(CH_W * 0.62, CH_H * 0.02, CH_W * 0.62);
  mouth.translate(0, CH_H * 1.0, 0);
  // the mouth samples the glow row at the very top
  const muv = mouth.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < muv.count; i++) muv.setXY(i, muv.getX(i), 0.99);
  return mergeSimple([stack, cap, mouth]);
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
  constructor(src: { p: THREE.Vector3; n: THREE.Vector3 }[], o: { perSource: number; color: THREE.Color; size: number; rise: number; period: number; lift: number; alpha: number; grow?: number }) {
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
      },
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute vec3 aN; attribute vec2 aSeed;
        uniform mat4 uBall; uniform float uTime, uAmt, uCount, uSize, uGrow, uRise, uLift, uPeriod, uFacing;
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
          vA = alive * mix(1.0, face, uFacing) * smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(0.35, 1.0, age));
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
  private chimPts: SurfPt[] = [];
  private chimH = 1;
  private smoke!: Plumes;
  private steam!: Plumes;
  private heatU = { uHeat: { value: 0 }, uSea: { value: null as THREE.Texture | null }, uTime: { value: 0 } };
  private worldScale = 1;
  private land: SurfPt[] = [];
  private column!: Plumes;
  readonly heatLight = new THREE.PointLight(new THREE.Color(HC.heat), 0, 1.6, 2);
  private rLocal = 1;
  private cinRef!: Cinema;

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
    this.steam = new Plumes(seaPick, { perSource: 2, color: new THREE.Color(0.92, 0.9, 0.87), size: 0.016, grow: 3.6, rise: 0.12, period: 3.8, lift: 0.002, alpha: 0.3 });
    this.steam.mat.uniforms.uFacing.value = 1;
    this.group.add(this.steam.mesh);
    // the column of smoke that stands over a busy world (wide shots): big slow puffs off the top
    const top = land.filter((q) => q.n.clone().transformDirection(B.matrixWorld).y > 0.35).filter((_, i) => i % 40 === 0).slice(0, 90);
    this.column = new Plumes(top.length ? top : land.slice(0, 60), { perSource: 2, color: new THREE.Color(0.3, 0.25, 0.22), size: 0.035, grow: 3.5, rise: 0.38, period: 5.5, lift: 0.01, alpha: 0.22 });
    this.group.add(this.column.mesh);
    // the planet's own heat lights the desk round it
    this.heatLight.position.copy(this.group.worldToLocal(new THREE.Vector3().setFromMatrixPosition(B.matrixWorld)));
    this.group.add(this.heatLight);
    this.land = land;
    this.rLocal = rLocal;
    this.cinRef = cin;
    // the sea's faint boil glow and the land's scorch, in the ball's own material
    const bm = B.material as THREE.MeshStandardMaterial;
    const U = this.heatU;
    bm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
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
          float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
          totalEmissiveRadiance += vec3(1.0, 0.33, 0.07) * fres * uHeat * 0.9;`,
        );
    };
    bm.customProgramCacheKey = () => 'hc-heat-globe';
    bm.needsUpdate = true;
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
    const land = this.land;
    const rLocal = this.rLocal;
    const cin = this.cinRef;
    const inv = new THREE.Matrix4().copy(B.matrixWorld).invert();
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
    const cmat = new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.85, emissive: new THREE.Color(HC.heat), emissiveMap: furnaceTexture(), emissiveIntensity: 0 });
    cmat.envMap = cin.envMap;
    cmat.envMapIntensity = 0.06;
    this.chimMat = cmat;
    this.chim = new THREE.InstancedMesh(chimneyGeometry(), cmat, Math.max(1, picked.length));
    this.chim.castShadow = true;
    this.chim.receiveShadow = true;
    this.chim.frustumCulled = false;
    B.add(this.chim);
    this.smoke = new Plumes(picked, { perSource: 1, color: new THREE.Color(0.2, 0.17, 0.15), size: 0.006, grow: 3.2, rise: 0.07, period: 2.6, lift: CH_H * 1.05, alpha: 0.55 });
    this.smoke.mat.uniforms.uFacing.value = 1;
    this.group.add(this.smoke.mesh);
  }

  update(t: number, o: { spin?: number; born?: (i: number) => number; heat?: number; steam?: number; smoke?: number; column?: number; heatLight?: number }) {
    const B = this.ball;
    if (!B) return;
    B.quaternion.copy(this.baseQuat).multiply(new THREE.Quaternion().setFromAxisAngle(this.axisLocal, o.spin ?? 0));
    // parents too: on a section's first frame the scene hasn't been rendered yet, so their world matrices are stale
    B.updateWorldMatrix(true, true);
    this.heatU.uHeat.value = clamp01(o.heat ?? 0);
    this.heatU.uTime.value = t;
    if (this.chimMat) this.chimMat.emissiveIntensity = 0.5 + 1.3 * clamp01(o.heat ?? 0);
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
      q.setFromUnitVectors(up, P.n);
      s.set(this.chimH * (0.6 + 0.4 * Math.min(1, k * 1.3)), this.chimH * Math.max(1e-4, k) * (0.85 + 0.3 * hash(i * 2.3)), this.chimH * (0.6 + 0.4 * Math.min(1, k * 1.3)));
      m.compose(P.p.clone().addScaledVector(P.n, -0.004 * this.chimH), q, s);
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
    return out.copy(P.p).addScaledVector(P.n, CH_H / this.worldScale).applyMatrix4(this.ball.matrixWorld);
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
