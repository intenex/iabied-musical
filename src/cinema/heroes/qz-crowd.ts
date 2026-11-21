import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { qzSatin } from './qz-rig.ts';
import { PIECES, HEADS, SCULPT_KEY, HEAD_C, NECK_PIVOT, ELBOW, WRIST, type GeoData } from './qz-crowd-sculpt.ts';

/**
 * THE STUDIO AUDIENCE, FACE ON (No. 09, sweep 9): the house's people as carved, painted puppets in the hostess and the
 * skeptic's medium, for the shot where the show turns round and lights them as the contestant (outro E1, "...when our
 * contestant is all of humanity!"). The everyday audience (heroes/qz-house.ts Audience) is seen from behind as
 * rim-lit silhouettes; face on, its egg heads read as placeholders, so E1 hides those people and shows these.
 *
 *   const crowd = await Crowd.create({ rows, xs, env })   // the same seats as the Audience (STUDIO.slots.audience)
 *   studio.house.add(crowd.group)                          // house coordinates
 *   crowd.update(t, { clapFrom, look })                     // every sub-frame while it shows
 *
 * Who sits where: CAST (heads and bodies, many ages, hair and hats), coloured from SKIN, HAIR, SUITS, DRESSES… per
 * seat by a fixed hash, so a re-render is the same house. The sculpts are heroes/qz-crowd-sculpt.ts (meshed once per
 * page in workers, qz-crowd-worker.ts). The colours of each person live in one palette texture (a row per person, a
 * column per region), read by the crowd material, so the whole house is a handful of instanced meshes.
 *
 * The clap (CLAP): small and calm, each person at their own rate and phase, starting a little after the buzzer one by
 * one; the forearm and hand turn about the elbow, so the hands part and meet at the midline (the palms stop 2 mm apart).
 */

// ---------------------------------------------------------------- casting and colours (sRGB hex)
/** painted-resin skin, light to deep: the house is everyone */
export const SKIN = ['#eec8aa', '#ecc2a2', '#e2ae8a', '#d09872', '#ba7e5a', '#9c6444', '#7e4d32', '#5f3926'];
const HAIR_YOUNG = ['#15100d', '#2e1d12', '#5a3a22', '#7c3a1c', '#c8a465', '#3a2616'];
const HAIR_OLD = ['#8e8a84', '#aaa49a', '#c2bcb2', '#6e6a64'];
const SUITS = ['#24272c', '#1e2433', '#3b2a1f', '#46464a', '#3b3a2a', '#5e503a', '#2a2724', '#302222'];
const DRESSES = ['#24524e', '#8a6420', '#93402f', '#4f6a88', '#561a26', '#4d6a50', '#5e4a72', '#a89a7c', '#8a4462', '#2c3f66', '#6a3a22'];
const SHIRTS = ['#eeeae0', '#d6e0ea', '#efe6d2'];
const TIES = ['#7a1c22', '#1e2a4a', '#2e4a2e', '#6a4a1a', '#151515', '#8a6a20'];
const LIPSTICK = ['#b0283a', '#c0485a', '#a8323e', '#c86070', '#9a2a40'];
const PILLBOX = ['#c2557a', '#3a8a8a', '#e0c070', '#8a2a3a', '#f0ece0'];
const HEADBAND = ['#e05050', '#f0e0c0', '#3060a0', '#e0a030'];
const PEARL = '#ece4d6';
const DARK = '#140e0b';
const WHITE = '#efe8dc';
/** the heads by who wears them, and which are older (grey hair) */
const WOMEN = ['bouffant', 'pillbox', 'long', 'curls'];
const MEN = ['part', 'bald', 'trilby', 'crop'];
const OLD = new Set(['bald', 'curls']);

/** the clap: rate (Hz) and amplitude (rad at the elbow) ranges, the stagger of the starts after `clapFrom` (s), the ease in */
export const CLAP = { rate: [2.9, 3.8], amp: [0.08, 0.15], stagger: 0.35, easeIn: 0.3 };
/** the head on its neck: a puppet's head is a touch large (scale about NECK_PIVOT) and sits this much lower (m) */
export const HEAD_FIT = { scale: 1.1, drop: 0.026 };
/** the head's turn toward the look point: how much of the turn the head takes (the body takes `body`), the clamps (rad) */
export const LOOK = { head: 0.55, body: 0.2, maxYaw: 0.5, maxPitch: 0.25 };

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const pick = <T,>(a: T[], u: number) => a[Math.min(a.length - 1, Math.floor(u * a.length))];
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// ---------------------------------------------------------------- meshing (workers, once per page)
interface PageCache {
  geo: Map<string, Promise<Record<string, THREE.BufferGeometry>>>;
}
const PAGE: PageCache = ((globalThis as unknown as { __qzCrowd?: PageCache }).__qzCrowd ??= { geo: new Map() });

async function meshAll(): Promise<Record<string, GeoData>> {
  const out: Record<string, GeoData> = {};
  const n = Math.max(2, Math.min(6, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) - 2));
  const queue = [...PIECES];
  const local = async (p: string) => (await import('./qz-crowd-sculpt.ts')).buildCrowdPiece(p);
  const run = async () => {
    let w: Worker | null = null;
    try {
      w = typeof Worker !== 'undefined' ? new Worker(new URL('./qz-crowd-worker.ts', import.meta.url), { type: 'module' }) : null;
    } catch {
      w = null;
    }
    while (queue.length) {
      const p = queue.shift()!;
      if (!w) {
        out[p] = await local(p);
        continue;
      }
      const ww = w;
      out[p] = await new Promise<GeoData>((res, rej) => {
        ww.onmessage = (e: MessageEvent<{ data?: GeoData; error?: string }>) => (e.data.data ? res(e.data.data) : rej(new Error(e.data.error)));
        ww.onerror = (e) => rej(new Error(e.message));
        ww.postMessage({ id: 0, piece: p });
      }).catch(async (err) => {
        console.warn('[qz-crowd] worker failed, meshing on the main thread', String(err));
        ww.terminate();
        w = null;
        return local(p);
      });
    }
    w?.terminate();
  };
  await Promise.all(Array.from({ length: n }, run));
  return out;
}

function crowdGeometry() {
  const key = SCULPT_KEY;
  let p = PAGE.geo.get(key);
  if (!p) {
    p = (async () => {
      const t0 = performance.now();
      const datas = await meshAll();
      const out: Record<string, THREE.BufferGeometry> = {};
      for (const [name, d] of Object.entries(datas)) {
        const g = new THREE.BufferGeometry();
        for (const [an, a] of Object.entries(d.attrs)) g.setAttribute(an, new THREE.BufferAttribute(a.array, a.itemSize));
        g.setIndex(new THREE.BufferAttribute(d.index, 1));
        out[name] = g;
      }
      const nv = Object.values(out).reduce((a, g) => a + g.getAttribute('position').count, 0);
      console.warn(`[qz-crowd] ${PIECES.length} pieces, ${nv} vertices, ${(performance.now() - t0).toFixed(0)} ms wall`);
      return out;
    })();
    PAGE.geo.set(key, p);
  }
  return p;
}

/** a mirror of a geometry across x (positions, normals, winding) */
function mirrorX(g0: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g0.attributes)) g.setAttribute(name, (a as THREE.BufferAttribute).clone());
  for (const name of ['position', 'normal']) {
    const a = g.getAttribute(name);
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const idx = g0.getIndex()!.clone();
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  g.setIndex(idx);
  return g;
}
/** a geometry sharing another's buffers, so it can carry its own per-instance attributes */
function share(g0: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g0.attributes)) g.setAttribute(name, a);
  g.setIndex(g0.getIndex());
  return g;
}

// ---------------------------------------------------------------- the material: painted resin and cloth, colours per person
const lin = (hex: string) => new THREE.Color(hex);
/** per region: roughness, clearcoat, sheen, crevice darkening */
const REG = [
  { rough: 0.46, coat: 0.4, sheen: 0.3, cav: 0.3 }, // 0 skin: painted resin
  { rough: 0.82, coat: 0.0, sheen: 0.18, cav: 0.55 }, // 1 cloth: wool and crepe (a felt-like sheen read as fuzz)
  { rough: 0.62, coat: 0.05, sheen: 0.25, cav: 0.45 }, // 2 shirt, cuff: poplin
  { rough: 0.4, coat: 0.45, sheen: 0.6, cav: 0.6 }, // 3 hair: carved and lacquered
  { rough: 0.3, coat: 0.6, sheen: 0.2, cav: 0.3 }, // 4 lips: gloss
  { rough: 0.3, coat: 0.6, sheen: 0.3, cav: 0.35 }, // 5 accent: gloss
  { rough: 0.3, coat: 0.6, sheen: 0.1, cav: 0.2 }, // 6 dark paint
  { rough: 0.3, coat: 0.7, sheen: 0.1, cav: 0.25 }, // 7 whites
];

function crowdMaterial(env: THREE.Texture, pal: THREE.DataTexture, head: boolean) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.3, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.5, envMap: env, envMapIntensity: 0.3 });
  const f = (x: number) => x.toFixed(3);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPal = { value: pal };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 regA; attribute vec4 regB; attribute float ao; attribute float aPerson;
varying vec4 vRegA; varying vec4 vRegB; varying float vAO; varying vec3 vRest; flat varying int vPerson;`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRegA = regA; vRegB = regB; vAO = ao; vRest = position; vPerson = int(aPerson + 0.5);');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${NOISE}
uniform sampler2D uPal;
varying vec4 vRegA; varying vec4 vRegB; varying float vAO; varying vec3 vRest; flat varying int vPerson;
const float RR[8] = float[8](${REG.map((r) => f(r.rough)).join(', ')});
const float RC[8] = float[8](${REG.map((r) => f(r.coat)).join(', ')});
const float RS[8] = float[8](${REG.map((r) => f(r.sheen)).join(', ')});
const float RK[8] = float[8](${REG.map((r) => f(r.cav)).join(', ')});
vec3 cCol; float cRough; float cCoat; float cSheen; float cH;
float cRidge(float x, float w){ float a = abs(fract(x) - 0.5); float aa = fwidth(x) * 1.2; return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, a); }
float cFine(float x){ return 1.0 - smoothstep(0.25, 0.6, fwidth(x)); }
void crowdRegions(){
  vec4 wa = clamp(0.5 - vRegA / max(fwidth(vRegA), vec4(1e-6)), 0.0, 1.0);
  vec4 wb = clamp(0.5 - vRegB / max(fwidth(vRegB), vec4(1e-6)), 0.0, 1.0);
  float s = dot(wa, vec4(1.0)) + dot(wb, vec4(1.0));
  if (s < 1e-4) { wa = vec4(1.0, 0.0, 0.0, 0.0); s = 1.0; }
  wa /= s; wb /= s;
  float rw[8];
  rw[0] = wa.x; rw[1] = wa.y; rw[2] = wa.z; rw[3] = wa.w; rw[4] = wb.x; rw[5] = wb.y; rw[6] = wb.z; rw[7] = wb.w;
  vec3 p = vRest;
  cCol = vec3(0.0); cRough = 0.0; cCoat = 0.0; cSheen = 0.0; cH = 0.0;
  float cav = 0.0;
  for (int i = 0; i < 8; i++) {
    float w = rw[i];
    if (w < 1e-3) continue;
    int col = (i == 5 && ${head ? 'true' : 'false'}) ? 8 : i;
    vec3 c = texelFetch(uPal, ivec2(col, vPerson), 0).rgb;
    float h = 0.0;
    if (i == 0) {
      // painted resin: the paint's faint orange peel and the sculpting tool's soft strokes
      float st = fbm3(vec3(p.x * 160.0, p.y * 55.0, p.z * 160.0) + 3.1);
      c *= 0.97 + 0.06 * st;
      h = 0.5 * st + 0.2 * vnoise(p * 700.0) * cFine(p.x * 700.0);
    } else if (i == 1) {
      // wool and crepe: a fine twill and a heathered yarn
      float d = (p.y + p.x * 0.6 + p.z * 0.6) * 520.0;
      float rib = cRidge(d, 0.5) * cFine(d);
      float heather = fbm3(p * 48.0);
      c *= (0.9 + 0.14 * rib) * (0.88 + 0.22 * heather);
      h = 0.7 * rib + 0.3 * heather;
    } else if (i == 2) {
      float a = cRidge(p.y * 1900.0, 0.5) * cFine(p.y * 1900.0);
      c *= 0.97 + 0.04 * a;
      h = 0.15 * a;
    } else if (i == 3) {
      // carved hair: grooves running from the crown, gently warped, the strands catching the light
      vec2 q = p.xz - vec2(${f(HEAD_C[0])}, ${f(HEAD_C[2])});
      float th = atan(q.x, q.y) * (70.0 / 6.28318) + 2.0 * fbm3(p * 36.0) + p.y * 30.0;
      float gr = cRidge(th, 0.3) * cFine(th);
      c *= 1.0 - 0.22 * gr;
      c *= 0.94 + 0.08 * fbm3(p * 25.0);
      h = -0.6 * gr;
    }
    cCol += w * c; cRough += w * RR[i]; cCoat += w * RC[i]; cSheen += w * RS[i]; cH += w * h; cav += w * RK[i];
  }
  cCol = mix(cCol, cCol * vec3(0.55, 0.42, 0.36), (1.0 - vAO) * cav);
}
vec3 cBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
  vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
  vec3 R1 = cross(vSigmaY, surf_norm);
  vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ncrowdRegions();\ndiffuseColor.rgb = cCol;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = cRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 dH = vec2(dFdx(cH), dFdy(cH)) * 0.0009; normal = cBump(-vViewPosition, normal, dH, faceDirection); }')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= cCoat;\n#endif\n#ifdef USE_SHEEN\nmaterial.sheenColor *= cSheen;\n#endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float a = mix(1.0, vAO, 0.85); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1.0, a, 0.5); reflectedLight.indirectSpecular *= a; }');
  };
  m.customProgramCacheKey = () => `qz-crowd-${head ? 'head' : 'body'}`;
  return m;
}

// ---------------------------------------------------------------- the house
interface Member {
  pos: THREE.Vector3;
  s: number;
  seed: number;
  head: string;
  body: 'suit' | 'dress';
  rate: number;
  amp: number;
  phase: number;
  lag: number;
}

export interface CrowdOpts {
  rows: { z: number; y: number }[];
  xs: number[];
  env: THREE.Texture;
}
export interface CrowdState {
  /** the clapping starts after this time (each person a little later); undefined: hands still, together */
  clapFrom?: number;
  /** the point the house looks at (house coordinates) */
  look?: THREE.Vector3;
}

export class Crowd {
  readonly group = new THREE.Group();
  private people: Member[] = [];
  private bodies = new Map<string, { mesh: THREE.InstancedMesh; ids: number[] }>();
  private heads = new Map<string, { mesh: THREE.InstancedMesh; ids: number[] }>();
  private foreR!: THREE.InstancedMesh;
  private foreL!: THREE.InstancedMesh;
  private constructor() {}

  static async create(o: CrowdOpts) {
    const c = new Crowd();
    await c.build(o);
    return c;
  }

  private async build(o: CrowdOpts) {
    // the same seats as the Audience (heroes/qz-house.ts): the same empty seats toward the back rows' ends
    o.rows.forEach((r, ri) =>
      o.xs.forEach((x, si) => {
        const seed = ri * 31.7 + si * 3.13;
        if (Math.abs(x) > 5.8 && h1(seed + 9) < 0.35) return;
        const woman = h1(seed + 21) < 0.5;
        const head = pick(woman ? WOMEN : MEN, h1(seed + 22));
        this.people.push({
          pos: new THREE.Vector3(x + (h1(seed) - 0.5) * 0.12, r.y, r.z + (h1(seed + 1) - 0.5) * 0.06),
          s: (0.95 + h1(seed + 3) * 0.09) * (woman ? 0.96 : 1),
          seed,
          head,
          body: woman ? 'dress' : 'suit',
          rate: CLAP.rate[0] + (CLAP.rate[1] - CLAP.rate[0]) * h1(seed + 23),
          amp: CLAP.amp[0] + (CLAP.amp[1] - CLAP.amp[0]) * h1(seed + 24),
          phase: h1(seed + 25),
          lag: CLAP.stagger * h1(seed + 26),
        });
      }),
    );
    const n = this.people.length;
    // the palette: a row per person, a column per region (and 8: the head's accent)
    const W = 9;
    const data = new Float32Array(W * n * 4);
    const put = (i: number, col: number, hex: string) => {
      const c = lin(hex);
      data.set([c.r, c.g, c.b, 1], (i * W + col) * 4);
    };
    this.people.forEach((p, i) => {
      const u = (k: number) => h1(p.seed + 40 + k);
      const woman = p.body === 'dress';
      const skinI = Math.floor(u(0) * SKIN.length);
      const skin = SKIN[skinI];
      const dark = skinI >= 5;
      const hair = OLD.has(p.head) ? pick(HAIR_OLD, u(1)) : dark ? pick(HAIR_YOUNG.slice(0, 2), u(1)) : pick(HAIR_YOUNG, u(1));
      const cloth = woman ? pick(DRESSES, u(2)) : pick(SUITS, u(2));
      const lips = woman ? pick(LIPSTICK, u(3)) : '#' + lin(skin).multiply(new THREE.Color(0.82, 0.62, 0.6)).getHexString(THREE.SRGBColorSpace);
      put(i, 0, skin);
      put(i, 1, cloth);
      put(i, 2, woman ? '#' + lin(cloth).lerp(new THREE.Color(1, 1, 1), 0.35).getHexString(THREE.SRGBColorSpace) : pick(SHIRTS, u(4)));
      put(i, 3, hair);
      put(i, 4, lips);
      put(i, 5, woman ? PEARL : pick(TIES, u(5)));
      put(i, 6, DARK);
      put(i, 7, WHITE);
      const D = HEADS[p.head];
      put(i, 8, D.hat === 'pillbox' ? pick(PILLBOX, u(6)) : D.headband ? pick(HEADBAND, u(6)) : D.glasses === 'cateye' ? '#3a1626' : D.glasses ? '#2a1a12' : '#1a1412');
    });
    const pal = new THREE.DataTexture(data, W, n, THREE.RGBAFormat, THREE.FloatType);
    pal.minFilter = pal.magFilter = THREE.NearestFilter;
    pal.colorSpace = THREE.NoColorSpace;
    pal.needsUpdate = true;
    const bodyMat = crowdMaterial(o.env, pal, false);
    const headMat = crowdMaterial(o.env, pal, true);

    const geo = await crowdGeometry();
    const inst = (g0: THREE.BufferGeometry, ids: number[], mat: THREE.Material) => {
      const g = share(g0);
      g.setAttribute('aPerson', new THREE.InstancedBufferAttribute(Float32Array.from(ids), 1));
      const mesh = new THREE.InstancedMesh(g, mat, Math.max(1, ids.length));
      mesh.count = ids.length;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    for (const b of ['suit', 'dress']) {
      const ids = this.people.map((p, i) => (p.body === b ? i : -1)).filter((i) => i >= 0);
      this.bodies.set(b, { mesh: inst(geo[`body:${b}`], ids, bodyMat), ids });
    }
    for (const h of Object.keys(HEADS)) {
      const ids = this.people.map((p, i) => (p.head === h ? i : -1)).filter((i) => i >= 0);
      if (ids.length) this.heads.set(h, { mesh: inst(geo[`head:${h}`], ids, headMat), ids });
    }
    const all = this.people.map((_, i) => i);
    this.foreR = inst(geo.fore, all, bodyMat);
    this.foreL = inst(mirrorX(geo.fore), all, bodyMat);
    // seat cushions under them (the Audience's seats are backs only: its people were cut off at the seat)
    const seatG = new RoundedBoxGeometry(0.5, 0.08, 0.44, 2, 0.03);
    const seats = new THREE.InstancedMesh(seatG, qzSatin('#2E0A0E', o.env, { roughness: 0.92, env: 0.02 }), n);
    const m4 = new THREE.Matrix4();
    this.people.forEach((p, i) => seats.setMatrixAt(i, m4.makeTranslation(p.pos.x, p.pos.y + 0.39, p.pos.z - 0.015)));
    seats.frustumCulled = false;
    this.group.add(seats);
    this.update(0, {});
  }

  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  update(t: number, s: CrowdState) {
    const look = s.look ?? new THREE.Vector3(2.5, 1.4, 0.5);
    const body = new THREE.Matrix4();
    const tmp = new THREE.Matrix4();
    const piv = (p: number[], r: THREE.Matrix4) => tmp.makeTranslation(p[0], p[1], p[2]).multiply(r).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
    const E = new THREE.Vector3(...ELBOW);
    const dR = new THREE.Vector3(...WRIST).sub(E).normalize();
    const kR = dR.clone().cross(new THREE.Vector3(-1, 0, 0)).normalize();
    const EL = new THREE.Vector3(-ELBOW[0], ELBOW[1], ELBOW[2]);
    const dL = new THREE.Vector3(-dR.x, dR.y, dR.z);
    const kL = dL.clone().cross(new THREE.Vector3(1, 0, 0)).normalize();
    const idx = new Map<THREE.InstancedMesh, number>();
    const next = (mesh: THREE.InstancedMesh) => {
      const k = idx.get(mesh) ?? 0;
      idx.set(mesh, k + 1);
      return k;
    };
    this.people.forEach((p, i) => {
      // the turn toward the look point: the body a little, the head the rest (clamped), a slow sway
      const d = look.clone().sub(p.pos);
      const yawTo = Math.atan2(d.x, d.z);
      let dy = yawTo - Math.PI;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const eye = p.pos.y + HEAD_C[1] * p.s;
      const pitch = Math.max(-LOOK.maxPitch, Math.min(LOOK.maxPitch, -Math.atan2(look.y - eye, Math.hypot(d.x, d.z))));
      const sway = Math.sin(t * (0.6 + 0.4 * h1(p.seed + 30)) + p.seed * 2.1);
      this.q.setFromEuler(this.e.set(0, Math.PI + dy * LOOK.body, 0.012 * sway));
      body.compose(p.pos, this.q, new THREE.Vector3(p.s, p.s, p.s));
      const B = this.bodies.get(p.body)!;
      B.mesh.setMatrixAt(next(B.mesh), body);
      const hy = Math.max(-LOOK.maxYaw, Math.min(LOOK.maxYaw, dy * LOOK.head));
      // the clap
      let th = 0;
      if (s.clapFrom !== undefined) {
        const t0 = s.clapFrom + p.lag;
        const env = smooth((t - t0) / CLAP.easeIn);
        const ph = (t - t0) * p.rate + p.phase;
        th = p.amp * env * Math.pow(0.5 - 0.5 * Math.cos(Math.PI * 2 * ph), 0.85);
      }
      const bob = th * 0.08;
      const headR = new THREE.Matrix4().makeRotationFromEuler(this.e.set(pitch * 0.8 + bob + 0.02 * Math.sin(t * 0.9 + p.seed), hy, 0.03 * sway)).scale(new THREE.Vector3(HEAD_FIT.scale, HEAD_FIT.scale, HEAD_FIT.scale));
      const H = this.heads.get(p.head)!;
      H.mesh.setMatrixAt(next(H.mesh), new THREE.Matrix4().multiplyMatrices(body, new THREE.Matrix4().makeTranslation(0, -HEAD_FIT.drop, 0)).multiply(piv(NECK_PIVOT, headR)));
      const rR = new THREE.Matrix4().makeRotationAxis(kR, th);
      this.foreR.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(body, piv(E.toArray(), rR)));
      const rL = new THREE.Matrix4().makeRotationAxis(kL, th);
      this.foreL.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(body, piv(EL.toArray(), rL)));
    });
    for (const { mesh } of [...this.bodies.values(), ...this.heads.values()]) mesh.instanceMatrix.needsUpdate = true;
    this.foreR.instanceMatrix.needsUpdate = true;
    this.foreL.instanceMatrix.needsUpdate = true;
  }
}
