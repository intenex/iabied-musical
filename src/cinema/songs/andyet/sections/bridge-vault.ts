import * as THREE from 'three';
import { polygonize, sdEllipsoid, smin } from '../../../heroes/ay-bridge-mc.ts';
import { bodySDF, BODY_BOX } from '../../../heroes/lightplayer.ts';
import { hashN } from '../../../heroes/growth.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { clamp01, seg, smooth } from '../../../kit/anim.ts';
import { BRIDGE } from '../copy.ts';

/**
 * BRIDGE S8 (builder E) · "Bigger memory, upgrades its own mind, breaks the mold"
 *
 *   THE VAULT   one human brain on a plinth in front; behind it a thousand
 *               racks of light rise row by row into the dark (Ch. 1: a
 *               datacenter holds over 1,000× a brain's storage).
 *   THE MOLD    the new player sits in a plaster cast of a human body (the
 *               mold our minds come in). Its skull lattice opens and the core
 *               rewires itself (LightPlayer open/rewire); light leaks through
 *               the cast's cracks and it bursts into falling shards.
 *
 * Words: copy.ts BRIDGE.memory.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the racks
const RACK_VERT = /* glsl */ `
  attribute vec3 aRack; // x: rise time, y: seed, z: row distance
  uniform float uTime;
  varying vec3 vO; varying vec3 vW; varying vec3 vN; varying vec3 vON; varying float vSeed; varying float vRise;
  void main(){
    vON = normal;
    float r = clamp((uTime - aRack.x) / 0.35, 0.0, 1.0);
    r = 1.0 - pow(1.0 - r, 3.0);
    vRise = r; vSeed = aRack.y;
    vec3 p = position; p.y *= max(r, 0.001);
    vO = position;
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = r <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
  }`;
const RACK_FRAG = /* glsl */ `
  uniform float uTime, uGlow, uFogD;
  uniform vec3 uCher, uHot;
  varying vec3 vO; varying vec3 vW; varying vec3 vN; varying vec3 vON; varying float vSeed; varying float vRise;
  float h(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  void main(){
    vec3 n = normalize(vN);
    vec3 col = vec3(0.004, 0.006, 0.012);
    // the front face: shelves of light, each blinking with stored bits
    float front = step(0.5, vON.z);
    float shelf = fract(vO.y * 16.0);
    float sl = 1.0 - smoothstep(0.0, 0.08, abs(shelf - 0.5) - 0.38);
    float cell = floor(vO.y * 16.0) * 13.0 + floor((vO.x + 0.5) * 7.0) + vSeed * 91.0;
    float blink = step(0.55, h(cell + floor(uTime * 6.0 + h(cell) * 7.0)));
    col += uCher * front * (0.25 + 0.75 * sl) * (0.35 + 0.9 * blink) * uGlow;
    // the frame edges glow
    vec3 a = abs(vO) * 2.0;
    float edge = smoothstep(0.9, 0.98, max(a.x, a.z)) * (1.0 - front * 0.5);
    col += uCher * edge * 0.6 * uGlow;
    col += uHot * (1.0 - vRise) * 0.8;
    float d = length(cameraPosition - vW);
    col *= exp(-d * uFogD);
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---------------------------------------------------------------- the brain on its plinth
function vn3(x: number, y: number, z: number) {
  const h = (a: number, b: number, c: number) => {
    const q = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return q - Math.floor(q);
  };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), ux), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), ux), uy), l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), ux), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), ux), uy), uz);
}
/** a human brain, long axis along z (front +z): two hemispheres, the fissure, temporal lobes, cerebellum, meandering gyri */
function brainSDF(x: number, y: number, z: number) {
  const L = sdEllipsoid(x, y, z, V(0.031, 0.006, 0.0), V(0.033, 0.045, 0.07));
  const R = sdEllipsoid(x, y, z, V(-0.031, 0.006, 0.0), V(0.033, 0.045, 0.07));
  let d = smin(L, R, 0.006);
  // temporal lobes, low on each side toward the front
  d = smin(d, sdEllipsoid(x, y, z, V(0.04, -0.02, 0.012), V(0.024, 0.02, 0.042)), 0.012);
  d = smin(d, sdEllipsoid(x, y, z, V(-0.04, -0.02, 0.012), V(0.024, 0.02, 0.042)), 0.012);
  // the longitudinal fissure between the hemispheres
  d = Math.max(d, -(Math.abs(x) - 0.0022 + Math.max(0, -y) * 0.2));
  // gyri: grooves along a noise-warped stripe field (meanders, not stripes)
  const w = vn3(x * 55, y * 55, z * 55) * 6.0 + vn3(x * 120 + 7, y * 120, z * 120) * 1.5;
  const g = Math.abs(Math.sin(y * 230 + z * 90 + w)) * Math.abs(Math.sin(z * 210 - x * 120 + w * 1.1));
  d += 0.0026 * (0.35 - g);
  // cerebellum and stem at the back
  d = smin(d, sdEllipsoid(x, y, z, V(0, -0.03, -0.055), V(0.042, 0.02, 0.024)), 0.008);
  d = smin(d, sdEllipsoid(x, y, z, V(0, -0.052, -0.03), V(0.012, 0.03, 0.012)), 0.006);
  return d;
}

export class Vault {
  /** the racks and their label (scale this to the board) */
  readonly group = new THREE.Group();
  /** the brain on its plinth and its label (life size) */
  readonly brainGroup = new THREE.Group();
  readonly racks: THREE.InstancedMesh;
  readonly brain: THREE.Mesh;
  readonly plinth: THREE.Mesh;
  readonly labelBrain: Text3D;
  readonly labelVault: Text3D;
  readonly U = { uTime: { value: 0 }, uGlow: { value: 1 }, uFogD: { value: 0.18 }, uCher: { value: new THREE.Color(0.22, 0.46, 1.4) }, uHot: { value: new THREE.Color(0.85, 0.93, 1.25) } };
  readonly cols = 40;
  readonly rows = 25;
  constructor() {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    const N = this.cols * this.rows; // a thousand racks
    const info = new Float32Array(N * 3);
    g.setAttribute('aRack', new THREE.InstancedBufferAttribute(info, 3));
    this.racks = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: RACK_VERT, fragmentShader: RACK_FRAG, uniforms: this.U }), N);
    this.racks.frustumCulled = false;
    const m = new THREE.Matrix4();
    let k = 0;
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const x = (c - (this.cols - 1) / 2) * 0.17 + (Math.floor(c / 5) - 3.5) * 0.06;
        const z = -r * 0.26 - Math.floor(r / 5) * 0.12;
        m.compose(V(x, 0, z), new THREE.Quaternion(), V(0.12, 0.44, 0.13));
        this.racks.setMatrixAt(k, m);
        info.set([r * 0.035 + hashN(k) * 0.08, hashN(k * 1.7), r], k * 3);
        k++;
      }
    this.group.add(this.racks);
    const bg = polygonize(brainSDF, new THREE.Box3(V(-0.08, -0.09, -0.09), V(0.08, 0.06, 0.09)), 0.0016);
    this.brain = new THREE.Mesh(bg, new THREE.MeshPhysicalMaterial({ color: 0xc8b8a0, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0.8, 0.62, 0.55), clearcoat: 0.2 }));
    this.plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 48), new THREE.MeshPhysicalMaterial({ color: 0x07080b, roughness: 0.25, clearcoat: 1 }));
    this.brainGroup.add(this.brain, this.plinth);
    this.labelBrain = text3d(BRIDGE.memory.brain, { font: 'monoMed', size: 0.018, color: new THREE.Color(0.92, 0.88, 0.8), intensity: 1.0, letterSpacing: 0.12 });
    this.labelVault = text3d(BRIDGE.memory.vault, { font: 'display', size: 0.2, color: new THREE.Color(0.7, 0.85, 1.5), intensity: 1.8 });
    this.brainGroup.add(this.labelBrain);
    this.group.add(this.labelVault);
  }
  /** the brain stands at `at` (world, on the surface, life size), facing `yaw`; the racks group is placed by the caller */
  layout(at: THREE.Vector3, yaw: number, P: boolean) {
    this.brainGroup.position.copy(at);
    this.brainGroup.rotation.y = yaw;
    this.plinth.position.set(0, 0.07, 0);
    this.brain.position.set(0, 0.14 + 0.05, 0);
    this.brain.rotation.y = Math.PI / 2 + 0.35;
    this.labelBrain.position.set(0, 0.29, 0.0);
    this.labelVault.position.set(0, P ? 0.62 : 0.7, -2.4);
    this.labelVault.scale.setScalar(P ? 0.62 : 1);
  }
  update(t: number, t0: number, on: number) {
    this.U.uTime.value = t - t0;
    this.U.uGlow.value = on;
    this.group.visible = this.brainGroup.visible = on > 0.001;
    this.labelVault.fillOpacity = smooth(seg(t - t0, 0.35, 0.65));
    this.labelBrain.fillOpacity = smooth(seg(t - t0, -0.2, 0.1));
  }
}

// ---------------------------------------------------------------- the plaster mold
const MOLD_VERT = /* glsl */ `
  attribute vec4 aChunk; // xyz: chunk centre (rest), w: seed
  attribute float aCrack;
  uniform float uBreak, uTime;
  varying vec3 vN; varying vec3 vW; varying float vCrack; varying float vSeed; varying float vGone;
  float h(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  mat3 rotA(vec3 a, float g){ a = normalize(a); float c = cos(g), s = sin(g), o = 1.0 - c;
    return mat3(c + a.x*a.x*o, a.y*a.x*o + a.z*s, a.z*a.x*o - a.y*s,
                a.x*a.y*o - a.z*s, c + a.y*a.y*o, a.z*a.y*o + a.x*s,
                a.x*a.z*o + a.y*s, a.y*a.z*o - a.x*s, c + a.z*a.z*o); }
  void main(){
    float sd = aChunk.w;
    // each shard lets go a little after the crack reaches it, flies out from the body and falls
    float t0 = 0.08 * h(sd * 7.1) + 0.12 * (1.0 - clamp((aChunk.y + 0.1) / 0.8, 0.0, 1.0));
    float a = max(0.0, uBreak - t0);
    vec3 c = aChunk.xyz;
    vec3 out_ = normalize(vec3(c.x, 0.15, c.z + 0.05) + 0.4 * vec3(h(sd)-0.5, h(sd+1.0)-0.5, h(sd+2.0)-0.5));
    vec3 off = out_ * (0.55 * a + 0.2 * a * a) + vec3(0.0, -1.1 * a * a, 0.0);
    mat3 R = rotA(vec3(h(sd+3.0)-0.5, h(sd+4.0)-0.5, h(sd+5.0)-0.5), a * (4.0 + 6.0*h(sd+6.0)));
    vec3 p = R * (position - c) + c + off;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * (R * normal));
    vCrack = aCrack; vSeed = sd; vGone = a;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const MOLD_FRAG = /* glsl */ `
  uniform float uCrack, uBreak, uFade;
  uniform vec3 uKey, uCher, uHot;
  varying vec3 vN; varying vec3 vW; varying float vCrack; varying float vSeed; varying float vGone;
  void main(){
    vec3 n = normalize(vN);
    if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float dif = clamp(dot(n, normalize(uKey)), 0.0, 1.0);
    // chalky plaster in cold light, a touch of the light inside on the rims
    vec3 col = vec3(0.78, 0.77, 0.74) * (0.05 + 0.55 * dif) + vec3(0.02, 0.025, 0.04);
    float fres = pow(1.0 - abs(dot(n, v)), 3.0);
    col += uCher * fres * 0.25;
    // the cracks: light leaking from inside along the shard seams
    float seam = exp(-vCrack / 0.0045);
    col += mix(uCher, uHot, 0.5) * seam * uCrack * 3.5;
    col += uHot * seam * exp(-vGone / 0.06) * step(0.001, uBreak) * 4.0;
    gl_FragColor = vec4(col * (1.0 - uFade), 1.0);
  }`;

export class Mold {
  readonly mesh: THREE.Mesh;
  readonly U = {
    uCrack: { value: 0 },
    uBreak: { value: 0 },
    uFade: { value: 0 },
    uTime: { value: 0 },
    uKey: { value: new THREE.Vector3(-0.5, 0.7, 0.6) },
    uCher: { value: new THREE.Color(0.25, 0.5, 1.5) },
    uHot: { value: new THREE.Color(0.85, 0.93, 1.25) },
  };
  constructor() {
    // a hollow cast 2.6 cm off the body, from the seat to the collar (the head stays free)
    const shell = (x: number, y: number, z: number) => {
      const d = Math.abs(bodySDF(x, y, z) - 0.026) - 0.006;
      const cutTop = y - 0.6;
      const cutBot = -0.02 - y;
      return Math.max(d, cutTop, cutBot);
    };
    const box = new THREE.Box3(V(BODY_BOX.min.x - 0.04, -0.03, BODY_BOX.min.z - 0.04), V(BODY_BOX.max.x + 0.04, 0.62, BODY_BOX.max.z + 0.04));
    const g = polygonize(shell, box, 0.009);
    // shards: Voronoi cells over the cast (each triangle goes to its nearest seed)
    const NS = 70;
    const seeds: THREE.Vector3[] = [];
    for (let i = 0; seeds.length < NS && i < 4000; i++) {
      const p = V(box.min.x + hashN(i * 3.1) * (box.max.x - box.min.x), box.min.y + hashN(i * 5.7) * (box.max.y - box.min.y), box.min.z + hashN(i * 9.3) * (box.max.z - box.min.z));
      if (Math.abs(bodySDF(p.x, p.y, p.z) - 0.026) < 0.03) seeds.push(p);
    }
    const pos = g.getAttribute('position');
    const nT = pos.count / 3;
    const chunk = new Float32Array(pos.count * 4);
    const crack = new Float32Array(pos.count);
    const sum = seeds.map(() => V(0, 0, 0));
    const cnt = seeds.map(() => 0);
    const owner = new Int32Array(nT);
    const near2 = (p: THREE.Vector3) => {
      let a = 1e9;
      let b = 1e9;
      let ia = 0;
      seeds.forEach((s, i) => {
        const d = s.distanceTo(p);
        if (d < a) {
          b = a;
          a = d;
          ia = i;
        } else if (d < b) b = d;
      });
      return { ia, gap: b - a };
    };
    const c = V(0, 0, 0);
    const p = V(0, 0, 0);
    for (let t = 0; t < nT; t++) {
      c.set(0, 0, 0);
      for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(pos, t * 3 + k));
      c.multiplyScalar(1 / 3);
      const { ia } = near2(c);
      owner[t] = ia;
      sum[ia].add(c);
      cnt[ia]++;
    }
    const cen = sum.map((s, i) => s.multiplyScalar(1 / Math.max(1, cnt[i])));
    for (let t = 0; t < nT; t++) {
      const ia = owner[t];
      for (let k = 0; k < 3; k++) {
        const v = t * 3 + k;
        p.fromBufferAttribute(pos, v);
        chunk.set([cen[ia].x, cen[ia].y, cen[ia].z, ia + 0.5], v * 4);
        crack[v] = near2(p).gap;
      }
    }
    g.setAttribute('aChunk', new THREE.BufferAttribute(chunk, 4));
    g.setAttribute('aCrack', new THREE.BufferAttribute(crack, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: MOLD_VERT, fragmentShader: MOLD_FRAG, uniforms: this.U, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
  }
  /** crack 0..1 (light in the seams), brk seconds since it burst (0 = whole), on */
  update(crack: number, brk: number, on: boolean) {
    this.U.uCrack.value = clamp01(crack);
    this.U.uBreak.value = Math.max(0, brk);
    this.U.uFade.value = clamp01((brk - 0.7) / 0.4);
    this.mesh.visible = on && brk < 1.2;
  }
}
