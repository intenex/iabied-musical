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
    r = 1.0 - pow(max(1.0 - r, 0.0), 3.0);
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
/** 16:9: the vault's words stand this far to screen right of the racks' centre (m, in the racks' frame) */
const LABEL_X = 0.34;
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
  /** the brain on its plinth (life size) */
  readonly brainGroup = new THREE.Group();
  readonly racks: THREE.InstancedMesh;
  readonly brain: THREE.Mesh;
  readonly plinth: THREE.Mesh;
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
    this.labelVault = text3d(BRIDGE.memory.vault, { font: 'display', size: 0.2, color: new THREE.Color(0.7, 0.85, 1.5), intensity: 1.8 });
    this.group.add(this.labelVault);
  }
  /** the brain stands at `at` (world, on the surface, life size), facing `yaw`; the racks group is placed by the caller */
  layout(at: THREE.Vector3, yaw: number, P: boolean) {
    this.brainGroup.position.copy(at);
    this.brainGroup.rotation.y = yaw;
    this.plinth.position.set(0, 0.07, 0);
    this.brain.position.set(0, 0.14 + 0.05, 0);
    this.brain.rotation.y = Math.PI / 2 + 0.35;
    // (16:9: right of the player; centred, 1,000× lay across its lit shoulder)
    this.labelVault.position.set(P ? 0 : LABEL_X, P ? 0.62 : 0.7, -2.4);
    this.labelVault.scale.setScalar(P ? 0.62 : 1);
  }
  update(t: number, t0: number, on: number) {
    this.U.uTime.value = t - t0;
    this.U.uGlow.value = on;
    this.group.visible = this.brainGroup.visible = on > 0.001;
    this.labelVault.fillOpacity = smooth(seg(t - t0, 0.35, 0.65));
  }
}

// ---------------------------------------------------------------- the plaster mold
/**
 * The cast's plaster (sweep 7, window 2: it read as untextured grey clay for its first ~0.7 s, 147.2-147.9). `tooth`
 * the pores' and grain's relief (1 = as tuned), `pit` the air-bubble pinholes' depth; `key` the hall's warm candle key
 * (its colour x strength) from the camera's left (`keyFrom`: [side, toward the camera, up] in the shot's frame),
 * `fill` the cold hall fill; `coreLip` / `coreIn` the core's blue on the turned lip and down the inner rim; `score`
 * the pre-scored hairlines along the shard seams [at the cut, by "own"] (the burst on "breaks" follows them).
 * The parting seam runs down the front (local x = 0); the two chips sit where `chipSpots()` finds them.
 */
export const MOLD_LOOK = {
  tooth: 1,
  pit: 1,
  key: [0.66, 0.53, 0.39] as [number, number, number],
  keyFrom: [0.75, 0.55, 0.45] as [number, number, number],
  fill: [0.045, 0.055, 0.085] as [number, number, number],
  coreLip: 0.55,
  coreIn: 0.45,
  score: [0.45, 1] as [number, number],
};
const MOLD_VERT = /* glsl */ `
  attribute vec4 aChunk; // xyz: chunk centre (rest), w: seed
  attribute float aCrack;
  attribute float aInner; // 1 on the cast's inner face (toward the body)
  uniform float uBreak, uTime;
  varying vec3 vN; varying vec3 vW; varying float vCrack; varying float vSeed; varying float vGone;
  varying vec3 vL; varying float vInner;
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
    // the plaster's grain rides each shard (its rest position)
    vL = position; vInner = aInner;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const MOLD_FRAG = /* glsl */ `
  uniform float uCrack, uBreak, uFade, uScore;
  uniform vec3 uKey, uKeyCol, uFill, uCher, uHot, uCore, uChipA, uChipB;
  uniform float uTooth, uPit, uCoreLip, uCoreIn;
  uniform vec3 uSeeds[MOLD_SEEDS];
  varying vec3 vN; varying vec3 vW; varying float vCrack; varying float vSeed; varying float vGone;
  varying vec3 vL; varying float vInner;
  float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
  // air bubbles caught at the mould face: a sparse pinhole in some cells (0..1, 1 = the hole's floor)
  float pits(vec3 p){
    vec3 i = floor(p); vec3 f = fract(p); float d = 0.0;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec3 g = vec3(float(x), float(y), float(z)); vec3 c = i + g;
      if (hash3(c * 1.31) > 0.15) continue;
      vec3 o = vec3(hash3(c + 7.1), hash3(c + 3.7), hash3(c + 11.3));
      float rad = 0.13 + 0.19 * hash3(c + 5.3);
      d = max(d, 1.0 - smoothstep(rad * 0.55, rad, length(g + o - f)));
    }
    return d;
  }
  // bump from a height field (world units) by screen-space derivatives
  vec3 bumpN(vec3 n, vec3 pos, float h){
    vec3 dpx = dFdx(pos), dpy = dFdy(pos);
    float dhx = dFdx(h), dhy = dFdy(h);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 g = sign(det) * (dhx * r1 + dhy * r2);
    return normalize(abs(det) * n - g);
  }
  // a chipped flake: x 1 inside (its floor slopes up to one side, as a flake breaks), y its broken rim
  vec2 chip(vec3 p, vec3 c, float r){
    vec3 q = (p - c) * vec3(1.0, 1.45, 1.0);
    float d = length(q) + r * 0.5 * (vnoise(p * 110.0) - 0.5) + r * 0.22 * (vnoise(p * 330.0) - 0.5);
    float inside = 1.0 - smoothstep(r * 0.9, r, d);
    // deep at the break's edge, feathering out to nothing on the far side (no wall there)
    float slope = clamp(0.5 + 0.5 * dot(normalize(q + 1e-5), normalize(vec3(0.6, -0.8, 0.0))), 0.0, 1.0);
    return vec2(inside * slope * slope, exp(-pow((d - r) / (r * 0.08), 2.0)) * slope);
  }
  // the pre-scored hairlines: how near this point lies to the shards' Voronoi seams (1 on a seam)
  float score(vec3 p){
    float a = 1e9, b = 1e9;
    for (int i = 0; i < MOLD_SEEDS; i++){
      float d = length(p - uSeeds[i]);
      if (d < a){ b = a; a = d; } else if (d < b) b = d;
    }
    float g = b - a + 0.0034 * (vnoise(p * 38.0) - 0.5) + 0.0014 * (vnoise(p * 150.0) - 0.5);
    return exp(-pow(g / 0.0011, 2.0));
  }
  void main(){
    vec3 n0 = normalize(vN);
    if (!gl_FrontFacing) n0 = -n0;
    vec3 v = normalize(cameraPosition - vW);
    float outer = 1.0 - vInner;
    // the turned lip at the collar opening (the cast is cut at y 0.6)
    float lip = smoothstep(0.572, 0.6, vL.y);
    // the parting seam of a two-piece cast, down the front and the back (the plane x = 0), wandering a little
    float sx = abs(vL.x - 0.006 * (vnoise(vec3(2.0, vL.y * 9.0, vL.z * 4.0)) - 0.5));
    float ridge = exp(-pow(sx / 0.0045, 2.0)) * outer * (1.0 - lip);
    float joint = exp(-pow(sx / 0.0011, 2.0)) * outer * (1.0 - lip);
    // two chips knocked off the outer face
    vec2 ca = chip(vL, uChipA, 0.022) * outer;
    vec2 cb = chip(vL, uChipB, 0.014) * outer;
    float chipIn = max(ca.x, cb.x), chipRim = max(ca.y, cb.y);
    // the tooth: fine pores, a finer grain, the odd pinhole
    float tooth = fbm(vL * 380.0);
    float grain = vnoise(vL * 1400.0);
    float pit = pits(vL * 150.0) * (1.0 - lip) * (1.0 - chipIn);
    float hgt = uTooth * (0.0006 * (tooth - 0.5) + 0.00018 * (grain - 0.5)) - uPit * 0.0011 * pit
              + 0.0009 * ridge - 0.0007 * joint - 0.0018 * chipIn + 0.0011 * uTooth * chipIn * (vnoise(vL * 700.0) - 0.5);
    vec3 n = bumpN(n0, vW, hgt);
    // the lip rolls: its normal turns up to the opening
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.55 * lip * outer));
    // plaster: a warm off-white with a faint damp mottle; fresh white where chipped; pores and the joint hold shadow
    float mott = fbm(vL * 21.0);
    vec3 alb = vec3(0.86, 0.845, 0.8) * (0.92 + 0.12 * mott);
    alb = mix(alb, vec3(0.95, 0.945, 0.92), min(1.0, chipIn * 1.6));
    alb *= (1.0 - 0.5 * pit) * (1.0 - 0.35 * joint) * (1.0 - 0.08 * chipRim);
    // light: the hall's warm key from one side, wrapped (plaster scatters under the terminator), the cold fill
    float ndl = dot(n, normalize(uKey));
    vec3 lit = uKeyCol * clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * 1.2;
    lit += uFill * (0.55 + 0.45 * n.y);
    // the core's blue: on the lip, down the inner rim, a little on the upper shoulders
    vec3 toC = normalize(uCore - vW);
    float facing = clamp(dot(n, toC), 0.0, 1.0);
    lit += uCher * (uCoreLip * lip * (0.35 + 0.65 * facing) + uCoreIn * vInner * smoothstep(0.42, 0.6, vL.y) + 0.12 * facing * smoothstep(0.35, 0.6, vL.y) * outer);
    // chalk: a powdery brightening toward the silhouette
    float gr = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
    vec3 col = alb * lit * (1.0 + 0.35 * gr);
    float fres = pow(max(1.0 - abs(dot(n0, v)), 0.0), 3.0);
    col += uCher * fres * 0.12;
    // pre-scored hairlines along the shard seams (faint from the cut, deepening as the core rewires)
    col *= 1.0 - uScore * 0.55 * score(vL) * (1.0 - lip * 0.5);
    // the cracks: light leaking from inside along the shard seams
    float seam = exp(-vCrack / 0.0045);
    col += mix(uCher, uHot, 0.5) * seam * uCrack * 3.5;
    col += uHot * seam * exp(-vGone / 0.06) * step(0.001, uBreak) * 4.0;
    gl_FragColor = vec4(col * (1.0 - uFade), 1.0);
  }`;

/** where the two chips sit (outer face, local): one at the collar's lip, front left; one on the right shoulder's front */
function chipSpots(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, inner: Float32Array): [THREE.Vector3, THREE.Vector3] {
  const p = new THREE.Vector3();
  const a = new THREE.Vector3(9, 9, 9);
  const b = new THREE.Vector3(9, 9, 9);
  let sa = -1e9;
  let sb = -1e9;
  for (let v = 0; v < pos.count; v++) {
    if (inner[v] > 0.5) continue;
    p.fromBufferAttribute(pos, v);
    // the lip, front left: the most forward point just under the cut, a hand's width left of the seam
    const fa = p.y > 0.55 && p.y < 0.598 && Math.abs(p.x + 0.11) < 0.03 ? p.z : -1e9;
    // the right shoulder's front: the most forward point there
    const fb = p.y > 0.45 && p.y < 0.52 && Math.abs(p.x - 0.18) < 0.03 ? p.z : -1e9;
    if (fa > sa) (sa = fa), a.copy(p);
    if (fb > sb) (sb = fb), b.copy(p);
  }
  return [a, b];
}

export class Mold {
  readonly mesh: THREE.Mesh;
  readonly U = {
    uCrack: { value: 0 },
    uBreak: { value: 0 },
    uFade: { value: 0 },
    uTime: { value: 0 },
    uKey: { value: new THREE.Vector3(-0.5, 0.7, 0.6) },
    uKeyCol: { value: new THREE.Color(...MOLD_LOOK.key) },
    uFill: { value: new THREE.Color(...MOLD_LOOK.fill) },
    uCher: { value: new THREE.Color(0.25, 0.5, 1.5) },
    uHot: { value: new THREE.Color(0.85, 0.93, 1.25) },
    uCore: { value: new THREE.Vector3() },
    uChipA: { value: new THREE.Vector3(9, 9, 9) },
    uChipB: { value: new THREE.Vector3(9, 9, 9) },
    uScore: { value: 0 },
    uTooth: { value: MOLD_LOOK.tooth },
    uPit: { value: MOLD_LOOK.pit },
    uCoreLip: { value: MOLD_LOOK.coreLip },
    uCoreIn: { value: MOLD_LOOK.coreIn },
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
    // the inner face (toward the body) and the outer; two chips on the outer face (chipSpots)
    const inner = new Float32Array(pos.count);
    for (let v = 0; v < pos.count; v++) {
      p.fromBufferAttribute(pos, v);
      inner[v] = bodySDF(p.x, p.y, p.z) < 0.026 ? 1 : 0;
    }
    g.setAttribute('aInner', new THREE.BufferAttribute(inner, 1));
    const [ca, cb] = chipSpots(pos, inner);
    this.U.uChipA.value.copy(ca);
    this.U.uChipB.value.copy(cb);
    const uSeeds = { value: seeds.map((s) => s.clone()) };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({ vertexShader: MOLD_VERT, fragmentShader: MOLD_FRAG, uniforms: { ...this.U, uSeeds }, defines: { MOLD_SEEDS: seeds.length }, side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
  }
  /** the shot's light: the key's direction (world, toward the light), the core's position (world), the hairlines 0..1 */
  light(keyDir: THREE.Vector3, core: THREE.Vector3, score: number) {
    this.U.uKey.value.copy(keyDir).normalize();
    this.U.uCore.value.copy(core);
    this.U.uScore.value = clamp01(score);
  }
  /** crack 0..1 (light in the seams), brk seconds since it burst (0 = whole), on */
  update(crack: number, brk: number, on: boolean) {
    this.U.uCrack.value = clamp01(crack);
    this.U.uBreak.value = Math.max(0, brk);
    this.U.uFade.value = clamp01((brk - 0.7) / 0.4);
    this.mesh.visible = on && brk < 1.2;
  }
}
