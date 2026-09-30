import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE GROWTH: a dendritic organism of light, grown (not crafted) by 3D space
 * colonization (Runions et al.). The tree is computed once, deterministically,
 * from hashed attractor clouds; everything that moves is shader-side and a
 * pure function of uniforms:
 *
 *  - GrowthMesh: every branch segment is one instance of a unit tube, placed
 *    between its end points in the vertex shader. A growth front (arc length
 *    from the root) reveals the tree; tubes thicken behind the front; tips run
 *    white-hot Cherenkov. Surfaces are engraved: bone rings along the arc
 *    length, thick in the key light, gone in shadow, with a blue rim.
 *  - GrowthPoints: tip sparks that lead the front, and activations (points
 *    along the branches that fire in waves: the city at night).
 */

export interface Tree {
  n: number;
  pos: Float32Array;
  parent: Int32Array;
  nChild: Uint8Array;
  /** arc length from the root */
  s: Float32Array;
  r: Float32Array;
  leaves: Float32Array;
  maxS: number;
  /** index of the root each node grew from */
  rootOf: Int32Array;
}

export const hashN = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface ColonizeOpts {
  attractors: Float32Array;
  roots: [number, number, number][];
  influence: number;
  kill: number;
  step: number;
  maxNodes?: number;
  maxIter?: number;
  /** constant growth bias added to every step direction */
  tropism?: [number, number, number];
  jitter?: number;
  seed?: number;
  rTip?: number;
  rMax?: number;
  rExp?: number;
  smooth?: number;
  maxChildren?: number;
}

export function colonize(o: ColonizeOpts): Tree {
  const maxNodes = o.maxNodes ?? 60000;
  const maxIter = o.maxIter ?? 2000;
  const pos = new Float32Array(maxNodes * 3);
  const parent = new Int32Array(maxNodes).fill(-1);
  const nChild = new Uint8Array(maxNodes);
  const rootOf = new Int32Array(maxNodes);
  const cs = o.influence;
  const key = (ix: number, iy: number, iz: number) => ((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) | 0;
  const A = o.attractors;
  const m = A.length / 3;
  // static attractor grid; each attractor caches its nearest node (only new nodes can beat it)
  const agrid = new Map<number, number[]>();
  for (let i = 0; i < m; i++) {
    const k = key(Math.floor(A[i * 3] / cs), Math.floor(A[i * 3 + 1] / cs), Math.floor(A[i * 3 + 2] / cs));
    let arr = agrid.get(k);
    if (!arr) agrid.set(k, (arr = []));
    arr.push(i);
  }
  const kill2 = o.kill * o.kill;
  const inf2 = cs * cs;
  const near = new Int32Array(m).fill(-1);
  const nearD = new Float32Array(m).fill(inf2);
  const dead = new Uint8Array(m);
  let n = 0;
  const addNode = (x: number, y: number, z: number, p: number) => {
    pos[n * 3] = x;
    pos[n * 3 + 1] = y;
    pos[n * 3 + 2] = z;
    parent[n] = p;
    rootOf[n] = p >= 0 ? rootOf[p] : n;
    if (p >= 0) nChild[p]++;
    const ix = Math.floor(x / cs);
    const iy = Math.floor(y / cs);
    const iz = Math.floor(z / cs);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const arr = agrid.get(key(ix + dx, iy + dy, iz + dz));
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const a = arr[k];
            if (dead[a]) continue;
            const ex = A[a * 3] - x;
            const ey = A[a * 3 + 1] - y;
            const ez = A[a * 3 + 2] - z;
            const d2 = ex * ex + ey * ey + ez * ez;
            if (d2 < kill2) dead[a] = 1;
            else if (d2 < nearD[a]) {
              nearD[a] = d2;
              near[a] = n;
            }
          }
        }
    return n++;
  };
  for (const r of o.roots) addNode(r[0], r[1], r[2], -1);
  const alive = new Int32Array(m);
  for (let i = 0; i < m; i++) alive[i] = i;
  let nAlive = m;
  const acc = new Float32Array(maxNodes * 3);
  const cnt = new Int32Array(maxNodes);
  const touched: number[] = [];
  const trop = o.tropism ?? [0, 0, 0];
  const jit = o.jitter ?? 0.15;
  const seed = o.seed ?? 1;
  const maxCh = o.maxChildren ?? 3;
  let stall = 0;
  for (let it = 0; it < maxIter && nAlive > 0 && n < maxNodes - 8; it++) {
    touched.length = 0;
    let w = 0;
    for (let q = 0; q < nAlive; q++) {
      const ai = alive[q];
      if (dead[ai]) continue;
      alive[w++] = ai;
      const best = near[ai];
      if (best >= 0) {
        const d = Math.sqrt(nearD[ai]) || 1;
        acc[best * 3] += (A[ai * 3] - pos[best * 3]) / d;
        acc[best * 3 + 1] += (A[ai * 3 + 1] - pos[best * 3 + 1]) / d;
        acc[best * 3 + 2] += (A[ai * 3 + 2] - pos[best * 3 + 2]) / d;
        if (cnt[best]++ === 0) touched.push(best);
      }
    }
    nAlive = w;
    if (!touched.length) {
      // nothing in reach: the newest tip walks toward the nearest living attractor
      if (nAlive === 0 || ++stall > 400) break;
      const j = n - 1;
      let best = -1;
      let bd = 1e18;
      for (let q = 0; q < nAlive; q++) {
        const ai = alive[q];
        const ex = A[ai * 3] - pos[j * 3];
        const ey = A[ai * 3 + 1] - pos[j * 3 + 1];
        const ez = A[ai * 3 + 2] - pos[j * 3 + 2];
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < bd) {
          bd = d2;
          best = ai;
        }
      }
      const d = Math.sqrt(bd) || 1;
      addNode(
        pos[j * 3] + ((A[best * 3] - pos[j * 3]) / d) * o.step,
        pos[j * 3 + 1] + ((A[best * 3 + 1] - pos[j * 3 + 1]) / d) * o.step,
        pos[j * 3 + 2] + ((A[best * 3 + 2] - pos[j * 3 + 2]) / d) * o.step,
        j,
      );
      continue;
    }
    for (const j of touched) {
      let dx = acc[j * 3] / cnt[j] + trop[0];
      let dy = acc[j * 3 + 1] / cnt[j] + trop[1];
      let dz = acc[j * 3 + 2] / cnt[j] + trop[2];
      const hs = j * 3.17 + it * 0.113 + seed * 17.3;
      dx += (hashN(hs) - 0.5) * jit;
      dy += (hashN(hs + 1.7) - 0.5) * jit;
      dz += (hashN(hs + 3.1) - 0.5) * jit;
      const L = Math.hypot(dx, dy, dz) || 1;
      acc[j * 3] = acc[j * 3 + 1] = acc[j * 3 + 2] = 0;
      cnt[j] = 0;
      if (nChild[j] >= maxCh || n >= maxNodes - 1) continue;
      addNode(pos[j * 3] + (dx / L) * o.step, pos[j * 3 + 1] + (dy / L) * o.step, pos[j * 3 + 2] + (dz / L) * o.step, j);
    }
  }
  // smoothing: single-child chains relax toward their neighbours
  const firstChild = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (parent[i] >= 0) firstChild[parent[i]] = i;
  const passes = o.smooth ?? 2;
  const tmp = new Float32Array(n * 3);
  for (let pass = 0; pass < passes; pass++) {
    tmp.set(pos.subarray(0, n * 3));
    for (let i = 0; i < n; i++) {
      const p = parent[i];
      const c = firstChild[i];
      if (p < 0 || c < 0 || nChild[i] !== 1) continue;
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = tmp[i * 3 + k] * 0.5 + 0.25 * (tmp[p * 3 + k] + tmp[c * 3 + k]);
    }
  }
  const s = new Float32Array(n);
  let maxS = 0;
  for (let i = 0; i < n; i++) {
    const p = parent[i];
    if (p < 0) continue;
    s[i] = s[p] + Math.hypot(pos[i * 3] - pos[p * 3], pos[i * 3 + 1] - pos[p * 3 + 1], pos[i * 3 + 2] - pos[p * 3 + 2]);
    if (s[i] > maxS) maxS = s[i];
  }
  const leaves = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    if (nChild[i] === 0) leaves[i] += 1;
    const p = parent[i];
    if (p >= 0) leaves[p] += leaves[i];
  }
  const rTip = o.rTip ?? 0.012;
  const rMax = o.rMax ?? 0.12;
  const rExp = o.rExp ?? 2.2;
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) r[i] = Math.min(rMax, rTip * Math.pow(leaves[i], 1 / rExp));
  return {
    n,
    pos: pos.slice(0, n * 3),
    parent: parent.slice(0, n),
    nChild: nChild.slice(0, n),
    s,
    r,
    leaves,
    maxS,
    rootOf: rootOf.slice(0, n),
  };
}

/** attractors: hashed points in a volume defined by an inside() test */
export function scatter(count: number, box: THREE.Box3, inside: (x: number, y: number, z: number) => boolean, seed = 1, maxTries = 40) {
  const out = new Float32Array(count * 3);
  const sz = box.getSize(new THREE.Vector3());
  let k = 0;
  let tries = 0;
  for (let i = 0; k < count && tries < count * maxTries; i++, tries++) {
    const x = box.min.x + hashN(i * 3.1 + seed * 13.7) * sz.x;
    const y = box.min.y + hashN(i * 5.3 + seed * 7.1 + 0.3) * sz.y;
    const z = box.min.z + hashN(i * 7.7 + seed * 3.9 + 0.7) * sz.z;
    if (!inside(x, y, z)) continue;
    out[k * 3] = x;
    out[k * 3 + 1] = y;
    out[k * 3 + 2] = z;
    k++;
  }
  return out.slice(0, k * 3);
}

export interface GrowthLook {
  line?: THREE.ColorRepresentation;
  base?: THREE.ColorRepresentation;
  cher?: THREE.ColorRepresentation;
  rings?: number;
  rTipMin?: number;
}

const GROW_VERT = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute vec2 aR; attribute vec2 aS; attribute vec2 aInfo;
  uniform float uFront, uTime, uGrowR, uTipMin, uSway, uPull, uPullR, uScaleR, uFrontSoft;
  uniform vec3 uPullC;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vAge; varying float vRand; varying float vThick;
  vec3 deform(vec3 p, float s){
    // slow sway, growing with distance from the root
    float a = uSway * s * 0.05;
    p += a * vec3(sin(uTime*0.7 + p.y*0.9 + s*0.4), sin(uTime*0.6 + p.z*0.8 + 1.3), cos(uTime*0.5 + p.x*0.7 + s*0.3));
    // the gathering: everything is drawn in toward a centre, tighter for the far branches
    if(uPull > 0.0){
      vec3 d = p - uPullC; float L = length(d);
      float k = uPull * smoothstep(0.0, 1.0, L / max(uPullR, 1e-3));
      float ang = uPull * 1.4 * (1.0 - exp(-L*0.3));
      float c = cos(ang), sn = sin(ang);
      d = vec3(c*d.x - sn*d.z, d.y, sn*d.x + c*d.z);
      p = uPullC + d * mix(1.0, 0.18 + 0.25*(1.0 - smoothstep(0.0, 6.0, L)), k);
    }
    return p;
  }
  void main(){
    float sA = aS.x, sB = aS.y;
    float f = clamp((uFront - sA) / max(1e-4, sB - sA), 0.0, 1.0);
    if(f <= 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float y = position.y;
    float sEnd = mix(sA, sB, f);
    float s = mix(sA, sEnd, y);
    vec3 A = deform(aA, sA);
    vec3 B = deform(mix(aA, aB, f), sEnd);
    vec3 d = B - A; float len = max(length(d), 1e-5); vec3 t = d / len;
    vec3 up = abs(t.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 bx = normalize(cross(up, t)); vec3 by = cross(t, bx);
    float age = uFront - s;
    float r = mix(aR.x, aR.y, y) * uScaleR * (uTipMin + (1.0 - uTipMin) * smoothstep(0.0, uGrowR, age));
    vec3 n = bx * position.x - by * position.z; // keep the cylinder's handedness (front faces outward)
    vec3 p = mix(A, B, y) + n * r;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    vS = s; vAge = age; vRand = aInfo.y; vThick = aInfo.x;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const GROW_FRAG = /* glsl */ `
  uniform float uTime, uRings, uEmit, uSignal, uTipHeat, uTipLen, uFogD, uRimAmt, uDim, uLineAmt, uOpacity, uSigSpeed;
  uniform vec3 uKey, uLine, uBase, uCher, uRim, uFog, uHot;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vAge; varying float vRand; varying float vThick;
  float lines(float f, float lit){
    float w = mix(0.04, 0.5, lit*lit);
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    return mix(L, w*0.8, smoothstep(0.35, 0.9, aa));
  }
  void main(){
    vec3 n = normalize(vN);
    if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float ndl = dot(n, uKey);
    float dif = clamp(ndl, 0.0, 1.0);
    float L = lines(vS * uRings + vRand * 3.0, dif) * uLineAmt * smoothstep(-0.15, 0.25, ndl);
    vec3 col = mix(uBase, uLine * (0.02 + 1.6*dif*dif + 0.35*dif), L) * uDim;
    float fres = 1.0 - clamp(dot(n, v), 0.0, 1.0);
    float rim = pow(fres, 4.0) * smoothstep(-0.6, 0.3, -ndl);
    col += uRim * rim * uRimAmt * (0.25 + 0.75*L) * mix(1.0, uDim, 0.5);
    // hot growing tips
    float tip = exp(-max(vAge, 0.0) / uTipLen);
    col += mix(uCher, uHot, tip*tip) * tip * uTipHeat;
    // signals racing outward along the branches
    float ph = vS * 1.6 - uTime * uSigSpeed + vRand * 0.8;
    float sig = pow(0.5 + 0.5*sin(ph), 18.0) * step(0.5, fract(vRand * 7.31 + floor(ph / 6.2831) * 0.37));
    col += uCher * sig * uSignal * (0.6 + 0.4*fres);
    // emission from within: brightest in the thin young growth
    col += uCher * uEmit * (0.25 + 0.75*rim) * (1.2 - 0.6*vThick);
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist * uFogD));
    gl_FragColor = vec4(col, uOpacity);
  }`;

export class GrowthMesh extends THREE.Mesh {
  declare material: THREE.ShaderMaterial;
  readonly tree: Tree;
  readonly segCount: number;
  constructor(tree: Tree, look: GrowthLook = {}, radial = 8) {
    const base = new THREE.CylinderGeometry(1, 1, 1, radial, 1, true);
    base.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const segs: number[] = [];
    for (let i = 0; i < tree.n; i++) if (tree.parent[i] >= 0) segs.push(i);
    const N = segs.length;
    const aA = new Float32Array(N * 3);
    const aB = new Float32Array(N * 3);
    const aR = new Float32Array(N * 2);
    const aS = new Float32Array(N * 2);
    const aInfo = new Float32Array(N * 2);
    let maxR = 1e-6;
    for (let i = 0; i < tree.n; i++) maxR = Math.max(maxR, tree.r[i]);
    segs.forEach((i, k) => {
      const p = tree.parent[i];
      for (let c = 0; c < 3; c++) {
        aA[k * 3 + c] = tree.pos[p * 3 + c];
        aB[k * 3 + c] = tree.pos[i * 3 + c];
      }
      aR[k * 2] = tree.nChild[p] > 1 ? tree.r[i] : tree.r[p];
      aR[k * 2 + 1] = tree.r[i];
      aS[k * 2] = tree.s[p];
      aS[k * 2 + 1] = tree.s[i];
      aInfo[k * 2] = Math.sqrt(tree.r[i] / maxR);
      aInfo[k * 2 + 1] = hashN(i * 1.37 + 0.5);
    });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 3));
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 2));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 2));
    g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      vertexShader: GROW_VERT,
      fragmentShader: GROW_FRAG,
      uniforms: {
        uFront: { value: 1e9 },
        uFrontSoft: { value: 0.5 },
        uTime: { value: 0 },
        uGrowR: { value: 0.8 },
        uTipMin: { value: look.rTipMin ?? 0.25 },
        uSway: { value: 1 },
        uPull: { value: 0 },
        uPullR: { value: 6 },
        uPullC: { value: new THREE.Vector3() },
        uScaleR: { value: 1 },
        uRings: { value: look.rings ?? 26 },
        uEmit: { value: 0.05 },
        uSignal: { value: 0.6 },
        uSigSpeed: { value: 7 },
        uTipHeat: { value: 5 },
        uTipLen: { value: 0.35 },
        uFogD: { value: 0.035 },
        uRimAmt: { value: 1 },
        uDim: { value: 1 },
        uLineAmt: { value: 1 },
        uOpacity: { value: 1 },
        uKey: { value: new THREE.Vector3(-0.55, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(look.line ?? 0xece6d8) },
        uBase: { value: new THREE.Color(look.base ?? 0x010204) },
        uCher: { value: new THREE.Color(look.cher ?? 0x3d7bff) },
        uHot: { value: new THREE.Color(0.75, 0.88, 1.0) },
        uRim: { value: new THREE.Color(0.1, 0.26, 0.9) },
        uFog: { value: new THREE.Color(0.003, 0.004, 0.008) },
      },
    });
    super(g, mat);
    this.tree = tree;
    this.segCount = N;
    this.frustumCulled = false;
  }
  get u() {
    return this.material.uniforms;
  }
}

const PTS_VERT = /* glsl */ `
  attribute float aS; attribute float aSeed; attribute float aKind;
  uniform float uTime, uFront, uScale, uFocus, uCoC, uPxH, uTips, uAct, uWaveSpeed, uWaveLen, uSway, uPull, uPullR;
  uniform vec3 uPullC;
  uniform mat4 uBaseView, uBaseProj;
  varying float vA; varying float vSoft; varying float vHot;
  float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  vec3 deform(vec3 p, float s){
    float a = uSway * s * 0.05;
    p += a * vec3(sin(uTime*0.7 + p.y*0.9 + s*0.4), sin(uTime*0.6 + p.z*0.8 + 1.3), cos(uTime*0.5 + p.x*0.7 + s*0.3));
    if(uPull > 0.0){
      vec3 d = p - uPullC; float L = length(d);
      float k = uPull * smoothstep(0.0, 1.0, L / max(uPullR, 1e-3));
      float ang = uPull * 1.4 * (1.0 - exp(-L*0.3));
      float c = cos(ang), sn = sin(ang);
      d = vec3(c*d.x - sn*d.z, d.y, sn*d.x + c*d.z);
      p = uPullC + d * mix(1.0, 0.18 + 0.25*(1.0 - smoothstep(0.0, 6.0, L)), k);
    }
    return p;
  }
  void main(){
    vec3 p = deform(position, aS);
    vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.05, -mv.z);
    float bright = 0.0;
    float hot = 0.0;
    if(aKind < 0.5){
      // tip spark: rides the growth front
      float d = uFront - aS;
      bright = uTips * exp(-abs(d) / 0.18) * step(-0.05, d);
      hot = 1.0;
    } else {
      // activation: waves through the network plus sparse random firing
      float alive = step(aS, uFront);
      float w1 = pow(0.5 + 0.5*cos(6.2831*(aS/uWaveLen - uTime*uWaveSpeed/uWaveLen + aSeed*0.15)), 10.0);
      float w2 = pow(0.5 + 0.5*cos(6.2831*(aS/(uWaveLen*1.7) - uTime*uWaveSpeed*0.6/uWaveLen + 0.4)), 14.0);
      float fl = step(0.93, h11(aSeed*91.7 + floor(uTime*14.0 + aSeed*3.0)));
      bright = uAct * alive * (0.12 + 0.9*w1 + 0.6*w2 + 1.6*fl) * (0.4 + 0.6*h11(aSeed*13.1));
      hot = fl;
    }
    float core = uScale * (0.7 + 0.8*aSeed) * uPxH * 0.0022 / z;
    float coc = uCoC * abs(1.0/z - 1.0/uFocus);
    float size = max(core, coc);
    gl_PointSize = clamp(size, 1.0, 160.0);
    vA = bright * clamp((core*core)/(size*size), 0.01, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vHot = hot;
    if(z < 0.2 || bright < 0.002) { vA = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
  }`;

const PTS_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform vec3 uHotColor;
  varying float vA; varying float vSoft; varying float vHot;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r > 1.0) discard;
    float fall = mix(exp(-r*r*4.0), 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    gl_FragColor = vec4(mix(uColor, uHotColor, vHot) * vA * fall, 1.0);
  }`;

/** tip sparks (one per node) + activations (sampled along the branches) */
export class GrowthPoints extends THREE.Points {
  declare material: THREE.ShaderMaterial;
  constructor(tree: Tree, lens: Record<string, THREE.IUniform>, actPerUnit = 30, maxAct = 200000) {
    const segs: number[] = [];
    let total = 0;
    for (let i = 0; i < tree.n; i++)
      if (tree.parent[i] >= 0) {
        segs.push(i);
        total += tree.s[i] - tree.s[tree.parent[i]];
      }
    const nAct = Math.min(maxAct, Math.floor(total * actPerUnit));
    const tips: number[] = [];
    for (let i = 0; i < tree.n; i++) if (i % 2 === 0 || tree.nChild[i] === 0) tips.push(i);
    const N = tips.length + nAct;
    const pos = new Float32Array(N * 3);
    const aS = new Float32Array(N);
    const aSeed = new Float32Array(N);
    const aKind = new Float32Array(N);
    let k = 0;
    for (const i of tips) {
      pos.set([tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2]], k * 3);
      aS[k] = tree.s[i];
      aSeed[k] = hashN(i * 0.71 + 3.3);
      aKind[k] = 0;
      k++;
    }
    for (let j = 0; j < nAct; j++) {
      const i = segs[Math.floor(hashN(j * 1.13 + 7.7) * segs.length)];
      const p = tree.parent[i];
      const u = hashN(j * 2.31 + 1.1);
      const rr = tree.r[i] * (1.2 + 1.5 * hashN(j * 4.7));
      const th = hashN(j * 6.1 + 2.2) * Math.PI * 2;
      const ph = Math.acos(2 * hashN(j * 8.3 + 5.1) - 1);
      for (let c = 0; c < 3; c++) pos[k * 3 + c] = tree.pos[p * 3 + c] + (tree.pos[i * 3 + c] - tree.pos[p * 3 + c]) * u;
      pos[k * 3] += Math.sin(ph) * Math.cos(th) * rr;
      pos[k * 3 + 1] += Math.cos(ph) * rr;
      pos[k * 3 + 2] += Math.sin(ph) * Math.sin(th) * rr;
      aS[k] = tree.s[p] + (tree.s[i] - tree.s[p]) * u;
      aSeed[k] = hashN(j * 0.37 + 9.9);
      aKind[k] = 1;
      k++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: PTS_VERT,
      fragmentShader: PTS_FRAG,
      uniforms: {
        ...lens,
        uTime: { value: 0 },
        uFront: { value: 1e9 },
        uScale: { value: 1 },
        uTips: { value: 6 },
        uAct: { value: 0 },
        uWaveSpeed: { value: 3 },
        uWaveLen: { value: 3 },
        uSway: { value: 1 },
        uPull: { value: 0 },
        uPullR: { value: 6 },
        uPullC: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Color(0.3, 0.55, 1.3) },
        uHotColor: { value: new THREE.Color(1.1, 1.15, 1.25) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    super(g, mat);
    this.frustumCulled = false;
  }
  get u() {
    return this.material.uniforms;
  }
}

/** remove nodes (and everything that grew from them) where cull() is true */
export function pruneTree(t: Tree, cull: (x: number, y: number, z: number, i: number) => boolean): Tree {
  const map = new Int32Array(t.n).fill(-1);
  let m = 0;
  for (let i = 0; i < t.n; i++) {
    const p = t.parent[i];
    if (p >= 0 && map[p] < 0) continue;
    if (p >= 0 && cull(t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2], i)) continue;
    map[i] = m++;
  }
  const pos = new Float32Array(m * 3);
  const parent = new Int32Array(m).fill(-1);
  const nChild = new Uint8Array(m);
  const s = new Float32Array(m);
  const r = new Float32Array(m);
  const leaves = new Float32Array(m);
  const rootOf = new Int32Array(m);
  let maxS = 0;
  for (let i = 0; i < t.n; i++) {
    const j = map[i];
    if (j < 0) continue;
    pos.set(t.pos.subarray(i * 3, i * 3 + 3), j * 3);
    const p = t.parent[i];
    parent[j] = p >= 0 ? map[p] : -1;
    if (p >= 0) nChild[map[p]]++;
    s[j] = t.s[i];
    r[j] = t.r[i];
    rootOf[j] = map[t.rootOf[i]];
    if (s[j] > maxS) maxS = s[j];
  }
  for (let j = m - 1; j >= 0; j--) {
    if (nChild[j] === 0) leaves[j] += 1;
    if (parent[j] >= 0) leaves[parent[j]] += leaves[j];
  }
  return { n: m, pos, parent, nChild, s, r, leaves, maxS, rootOf };
}

/**
 * a hand-shaped branch: a smooth main stem through control points (radius r0
 * -> r1) with a few curling twigs. For deliberate gestures (a strike-through).
 */
export function pathTree(points: THREE.Vector3[], o: { r0: number; r1: number; step?: number; twigs?: number; twigLen?: number; seed?: number }): Tree {
  const step = o.step ?? 0.05;
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const len = curve.getLength();
  const nMain = Math.max(2, Math.ceil(len / step) + 1);
  const P: number[] = [];
  const par: number[] = [];
  const R: number[] = [];
  for (let k = 0; k < nMain; k++) {
    const p = curve.getPointAt(k / (nMain - 1));
    P.push(p.x, p.y, p.z);
    par.push(k - 1);
    R.push(o.r0 + (o.r1 - o.r0) * Math.pow(k / (nMain - 1), 0.8));
  }
  const twigs = o.twigs ?? 8;
  const seed = o.seed ?? 1;
  for (let q = 0; q < twigs; q++) {
    const at = Math.floor((0.08 + 0.84 * hashN(q * 3.3 + seed)) * (nMain - 1));
    const tan = curve.getTangentAt(at / (nMain - 1));
    let d = new THREE.Vector3(hashN(q * 5.1 + seed) - 0.5, hashN(q * 7.9 + seed) - 0.5, hashN(q * 2.3 + seed) - 0.5).normalize();
    d.addScaledVector(tan, 0.9).normalize();
    const L = (o.twigLen ?? 0.6) * (0.4 + 0.9 * hashN(q * 9.7 + seed));
    const n = Math.max(3, Math.ceil(L / step));
    let prev = at;
    const p = new THREE.Vector3(P[at * 3], P[at * 3 + 1], P[at * 3 + 2]);
    const curl = new THREE.Vector3(hashN(q * 1.9 + seed) - 0.5, hashN(q * 4.4 + seed) - 0.5, hashN(q * 6.6 + seed) - 0.5).multiplyScalar(0.5);
    const rBase = R[at] * 0.45;
    for (let k = 1; k <= n; k++) {
      d = d.clone().addScaledVector(curl, 0.35).normalize();
      p.addScaledVector(d, step);
      P.push(p.x, p.y, p.z);
      par.push(prev);
      R.push(rBase * (1 - (k / n) * 0.8));
      prev = P.length / 3 - 1;
    }
  }
  const n = P.length / 3;
  const pos = new Float32Array(P);
  const parent = new Int32Array(par);
  const nChild = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (parent[i] >= 0) nChild[parent[i]]++;
  const s = new Float32Array(n);
  let maxS = 0;
  for (let i = 0; i < n; i++) {
    const p = parent[i];
    if (p < 0) continue;
    s[i] = s[p] + Math.hypot(pos[i * 3] - pos[p * 3], pos[i * 3 + 1] - pos[p * 3 + 1], pos[i * 3 + 2] - pos[p * 3 + 2]);
    maxS = Math.max(maxS, s[i]);
  }
  const leaves = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    if (nChild[i] === 0) leaves[i] += 1;
    if (parent[i] >= 0) leaves[parent[i]] += leaves[i];
  }
  return { n, pos, parent, nChild, s, r: new Float32Array(R), leaves, maxS, rootOf: new Int32Array(n) };
}
