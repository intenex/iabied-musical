import * as THREE from 'three';
import { colonize, scatter, hashN, GrowthPoints, type Tree } from '../../../heroes/growth.ts';

/**
 * THE MIND (v2, builder B): the AI's mind in No. 03's medium, the grown
 * organism of light (heroes/growth.ts space colonization, engraved bone tubes,
 * Cherenkov emission), here in five regions, one per thing the book says it
 * rewrites or keeps (Ch. 9: stronger prediction, stronger steering, deeper
 * generalization; same memories, same preferences). Units: about 6 across.
 *
 *   - GROWN (uMorph 0): the tangle as it grew. Each region is dim, grey and
 *     scrambled until it is UNDERSTOOD (und[b] 0..1, a reading front running
 *     out from the root), then engraved bone with a Cherenkov glow.
 *   - CRAFTED (uMorph 1): the same branches redrawn as a designed radial
 *     diagram: every leaf on one outer ring, each region a clean sector. The
 *     morph sweeps out from the centre.
 *   - REDRAWS: copies(k) adds k-fold rotated copies (each redraw denser),
 *     and the caller shrinks the group (smaller, brighter, finer).
 *
 * Everything is a pure function of the uniforms (set per sub-frame).
 */

export const REGIONS = 5;
/** the region order around the diagram (index = branch id); the copy words follow it */
export const R_OUT = 3.0;
const R_IN = 0.36;

export interface MindState {
  t: number;
  /** 0 grown … 1 crafted */
  morph: number;
  /** per region, 0..1 understood (a reading front from the root outward) */
  und: number[];
  /** overall brightness (redraws get brighter) */
  glow: number;
  /** tube radius scale (redraws get finer) */
  thin: number;
  /** activation sparks in the grown tangle */
  act: number;
  /** the growth front (0..1 of the longest path; 1 = all grown) */
  grown: number;
  /** highlight one region (0..1) e.g. PREFERENCES on the stamp */
  focus?: number;
  focusRegion?: number;
  /** 0..1 the whole thing dissolving into unreadable filament (the last redraw) */
  strange?: number;
  /** how much machine blue the strange filaments take on (default 0.6) */
  strangeBlue?: number;
  /** the crafted diagram keeps branches carrying at least this many leaves (higher = cleaner; default 5) */
  keep?: number;
}

const VERT = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute vec3 aA2; attribute vec3 aB2;
  attribute vec2 aR; attribute vec2 aS; attribute vec3 aInfo; attribute float aLeaves;
  uniform float uFront, uTime, uMorph, uScaleR, uStrange, uKeep;
  uniform float uUnd[${REGIONS}];
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vRand; varying float vThick; varying float vUnd; varying float vFront; varying float vReg; varying float vM;
  float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  vec3 place(vec3 g, vec3 c, float s, float m){
    // the redraw sweeps outward from the centre, with a small swirl while it travels
    float k = smoothstep(0.0, 1.0, clamp(m * 1.6 - s * 0.6, 0.0, 1.0));
    vec3 p = mix(g, c, k);
    float sw = sin(k * 3.14159) * 0.35;
    float ca = cos(sw), sa = sin(sw);
    p.xy = mat2(ca, -sa, sa, ca) * p.xy;
    // strange: filaments stretch and shiver into something unreadable
    if(uStrange > 0.0){
      float r = length(p.xy);
      p += uStrange * vec3(sin(r*9.0 + uTime*1.7 + s*7.0), cos(r*11.0 - uTime*1.3), sin(s*13.0 + uTime)) * 0.12 * r;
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
    int reg = int(aInfo.x + 0.5);
    float und = uUnd[0];
    if(reg == 1) und = uUnd[1];
    else if(reg == 2) und = uUnd[2];
    else if(reg == 3) und = uUnd[3];
    else if(reg == 4) und = uUnd[4];
    vec3 A = place(aA, aA2, aInfo.z, uMorph);
    vec3 B = place(mix(aA, aB, f), mix(aA2, aB2, f), aInfo.z, uMorph);
    vec3 d = B - A; float len = max(length(d), 1e-5); vec3 t = d / len;
    vec3 up = abs(t.z) < 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 bx = normalize(cross(up, t)); vec3 by = cross(t, bx);
    float r0 = mix(aR.x, aR.y, y);
    // crafted lines are even and fine (drafted), grown ones taper; the crafted diagram drops the twigs
    float cm = smoothstep(0.3, 1.0, uMorph);
    float keep = smoothstep(uKeep * 0.45, uKeep, aLeaves);
    float r = mix(r0, (0.0032 + 0.22 * r0) * keep, cm) * uScaleR;
    if(r < 1e-5){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 n = bx * position.x - by * position.z;
    vec3 p = mix(A, B, y) + n * r;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    vS = s; vRand = aInfo.y; vThick = r; vReg = aInfo.x; vM = uMorph;
    // reading front: the region is understood from the root outward
    vUnd = smoothstep(aInfo.z - 0.04, aInfo.z + 0.02, und * 1.08);
    vFront = exp(-abs(und * 1.08 - aInfo.z) / 0.05) * step(0.001, und) * (1.0 - step(0.999, und));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAG = /* glsl */ `
  uniform float uTime, uRings, uGlow, uFogD, uFocus, uFocusReg, uOpacity, uStrange, uStrangeBlue;
  uniform vec3 uKey, uLine, uBase, uCher, uRim, uFog, uHot, uDull, uGold;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vRand; varying float vThick; varying float vUnd; varying float vFront; varying float vReg; varying float vM;
  float lines(float f, float lit){
    float w = mix(0.05, 0.5, lit*lit);
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    return mix(L, w*0.8, smoothstep(0.35, 0.9, aa));
  }
  float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  void main(){
    vec3 n = normalize(vN);
    if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float ndl = dot(n, uKey);
    float dif = clamp(ndl, 0.0, 1.0);
    float fres = 1.0 - clamp(dot(n, v), 0.0, 1.0);
    // GROWN + understood: engraved bone rings, lit by the key, a blue rim, emission in the young growth
    float L = lines(vS * uRings + vRand * 3.0, dif) * smoothstep(-0.15, 0.25, ndl);
    vec3 lit = mix(uBase, uLine * (0.04 + 1.5*dif*dif + 0.3*dif), L);
    lit += uRim * pow(fres, 3.0) * (0.35 + 0.65*L);
    lit += uCher * 0.22 * (0.3 + 0.7*fres);
    // signals running out along understood branches
    float ph = vS * 1.8 - uTime * 6.0 + vRand * 0.8;
    lit += uCher * pow(0.5 + 0.5*sin(ph), 16.0) * step(0.55, fract(vRand * 7.31 + floor(ph / 6.2831) * 0.37)) * 0.9;
    // GROWN + not yet understood: dull, scrambled, flickering (illegible)
    float scr = step(0.5, h11(floor(vS * 40.0) + floor(uTime * 9.0) * 0.37 + vRand * 11.0));
    vec3 dull = uDull * (0.35 + 0.5 * scr) * (0.4 + 0.6*dif) + uRim * 0.08 * fres;
    vec3 col = mix(dull, lit, vUnd);
    // the reading front: white-hot where the understanding is arriving
    col += uHot * vFront * 2.2;
    // CRAFTED: an even, drafted line of light (bone core, Cherenkov edge)
    float core = 1.0 - smoothstep(0.0, 0.85, fres);
    vec3 crafted = mix(uCher * 0.75, uLine * 1.05, core * core) + uCher * 0.08;
    col = mix(col, crafted, smoothstep(0.35, 1.0, vM));
    // one region singled out (PREFERENCES): warm bone
    float fk = uFocus * (1.0 - step(0.5, abs(vReg - uFocusReg)));
    col = mix(col, uGold * (1.2 + 0.8*core), fk * 0.85);
    col *= uGlow;
    col += uCher * uStrange * uStrangeBlue;
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist * uFogD));
    gl_FragColor = vec4(col, uOpacity);
  }`;

/** the tree's crafted (designed) layout: a radial dendrogram, one sector per region, every leaf on the outer ring */
function craftedLayout(tree: Tree) {
  const n = tree.n;
  const out = new Float32Array(n * 3);
  const children: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) if (tree.parent[i] >= 0) children[tree.parent[i]].push(i);
  // remaining path to the farthest leaf below each node
  const rem = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    const p = tree.parent[i];
    if (p < 0) continue;
    const seg = tree.s[i] - tree.s[p];
    rem[p] = Math.max(rem[p], rem[i] + seg);
  }
  // DFS leaf order per root, sorted so children go round by their grown angle (keeps the morph untangled)
  const roots: number[] = [];
  for (let i = 0; i < n; i++) if (tree.parent[i] < 0) roots.push(i);
  const lo = new Float32Array(n);
  const hi = new Float32Array(n);
  const angOf = (i: number) => Math.atan2(tree.pos[i * 3 + 1], tree.pos[i * 3]);
  roots.forEach((root, b) => {
    const center = Math.PI / 2 + (b * Math.PI * 2) / roots.length;
    const width = ((Math.PI * 2) / roots.length) * 0.84;
    let leafIdx = 0;
    const stack: [number, boolean][] = [[root, false]];
    const order: number[] = [];
    while (stack.length) {
      const [i, done] = stack.pop()!;
      if (done) {
        order.push(i);
        continue;
      }
      stack.push([i, true]);
      const ch = children[i].slice().sort((a, c) => {
        const da = Math.atan2(Math.sin(angOf(a) - center), Math.cos(angOf(a) - center));
        const dc = Math.atan2(Math.sin(angOf(c) - center), Math.cos(angOf(c) - center));
        return dc - da;
      });
      for (const c of ch) stack.push([c, false]);
    }
    // post-order: leaves get consecutive indices, inner nodes span their children
    for (const i of order) {
      if (!children[i].length) {
        lo[i] = hi[i] = leafIdx++;
      } else {
        lo[i] = Math.min(...children[i].map((c) => lo[c]));
        hi[i] = Math.max(...children[i].map((c) => hi[c]));
      }
    }
    const nl = Math.max(1, leafIdx);
    for (const i of order) {
      const u = ((lo[i] + hi[i]) / 2 + 0.5) / nl;
      const a = center + width / 2 - u * width;
      const k = tree.s[i] / Math.max(1e-6, tree.s[i] + rem[i]);
      const r = R_IN + (R_OUT - R_IN) * Math.pow(k, 0.92);
      out[i * 3] = Math.cos(a) * r;
      out[i * 3 + 1] = Math.sin(a) * r;
      out[i * 3 + 2] = -0.25 * (r / R_OUT) * (r / R_OUT);
    }
  });
  return out;
}

export class Mind {
  readonly group = new THREE.Group();
  readonly tree: Tree;
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly pts: GrowthPoints;
  readonly copies: THREE.Mesh[] = [];
  /** region anchors (grown, crafted) in the group's local space, for HUD callouts */
  readonly anchors: { grown: THREE.Vector3; crafted: THREE.Vector3 }[] = [];
  private maxS: number;

  constructor(lens: Record<string, THREE.IUniform>) {
    const box = new THREE.Box3(new THREE.Vector3(-3, -3, -1.2), new THREE.Vector3(3, 3, 1.2));
    const att = scatter(10000, box, (x, y, z) => x * x / 9 + y * y / 9 + z * z / 1.44 <= 1 && Math.hypot(x, y) > 0.45, 7);
    const roots: [number, number, number][] = [];
    for (let k = 0; k < REGIONS; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / REGIONS;
      roots.push([Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0]);
    }
    const tree = colonize({ attractors: att, roots, influence: 0.5, kill: 0.08, step: 0.06, rTip: 0.006, rMax: 0.07, rExp: 2.2, jitter: 0.35, seed: 12 });
    this.tree = tree;
    this.maxS = tree.maxS;
    const crafted = craftedLayout(tree);
    // region per node = its root's index
    const rootIdx = new Map<number, number>();
    let rk = 0;
    for (let i = 0; i < tree.n; i++) if (tree.parent[i] < 0) rootIdx.set(i, rk++);

    const base = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
    base.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const segs: number[] = [];
    for (let i = 0; i < tree.n; i++) if (tree.parent[i] >= 0) segs.push(i);
    const N = segs.length;
    const aA = new Float32Array(N * 3);
    const aB = new Float32Array(N * 3);
    const aA2 = new Float32Array(N * 3);
    const aB2 = new Float32Array(N * 3);
    const aR = new Float32Array(N * 2);
    const aS = new Float32Array(N * 2);
    const aInfo = new Float32Array(N * 3);
    const aLeaves = new Float32Array(N);
    // per-region max path (for the reading front, normalised per region)
    const regMax = new Float32Array(REGIONS).fill(1e-6);
    for (let i = 0; i < tree.n; i++) {
      const b = rootIdx.get(tree.rootOf[i]) ?? 0;
      regMax[b] = Math.max(regMax[b], tree.s[i]);
    }
    const sumG = Array.from({ length: REGIONS }, () => new THREE.Vector3());
    const sumC = Array.from({ length: REGIONS }, () => new THREE.Vector3());
    const cnt = new Float32Array(REGIONS);
    segs.forEach((i, k) => {
      const p = tree.parent[i];
      for (let c = 0; c < 3; c++) {
        aA[k * 3 + c] = tree.pos[p * 3 + c];
        aB[k * 3 + c] = tree.pos[i * 3 + c];
        aA2[k * 3 + c] = crafted[p * 3 + c];
        aB2[k * 3 + c] = crafted[i * 3 + c];
      }
      aR[k * 2] = tree.nChild[p] > 1 ? tree.r[i] : tree.r[p];
      aR[k * 2 + 1] = tree.r[i];
      aS[k * 2] = tree.s[p];
      aS[k * 2 + 1] = tree.s[i];
      const b = rootIdx.get(tree.rootOf[i]) ?? 0;
      const sn = tree.s[i] / regMax[b];
      aInfo[k * 3] = b;
      aInfo[k * 3 + 1] = hashN(i * 1.37 + 0.5);
      aInfo[k * 3 + 2] = sn;
      aLeaves[k] = tree.leaves[i];
      // anchors: the middle band of each region (by path length), weighted to thick branches
      if (sn > 0.35 && sn < 0.6) {
        const wgt = tree.r[i];
        sumG[b].add(new THREE.Vector3(tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2]).multiplyScalar(wgt));
        sumC[b].add(new THREE.Vector3(crafted[i * 3], crafted[i * 3 + 1], crafted[i * 3 + 2]).multiplyScalar(wgt));
        cnt[b] += wgt;
      }
    });
    for (let b = 0; b < REGIONS; b++) this.anchors.push({ grown: sumG[b].divideScalar(cnt[b] || 1), crafted: sumC[b].divideScalar(cnt[b] || 1) });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 3));
    g.setAttribute('aA2', new THREE.InstancedBufferAttribute(aA2, 3));
    g.setAttribute('aB2', new THREE.InstancedBufferAttribute(aB2, 3));
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 2));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 3));
    g.setAttribute('aLeaves', new THREE.InstancedBufferAttribute(aLeaves, 1));
    g.instanceCount = N;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uFront: { value: 1e9 },
        uTime: { value: 0 },
        uMorph: { value: 0 },
        uScaleR: { value: 1 },
        uStrange: { value: 0 },
        uStrangeBlue: { value: 0.6 },
        uKeep: { value: 5 },
        uUnd: { value: new Array(REGIONS).fill(0) },
        uRings: { value: 60 },
        uGlow: { value: 1 },
        uFogD: { value: 0.03 },
        uFocus: { value: 0 },
        uFocusReg: { value: 4 },
        uOpacity: { value: 1 },
        uKey: { value: new THREE.Vector3(-0.55, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(0xece6d8) },
        uBase: { value: new THREE.Color(0x010204) },
        uCher: { value: new THREE.Color(0x3d7bff) },
        uHot: { value: new THREE.Color(0.8, 0.9, 1.1) },
        uRim: { value: new THREE.Color(0.1, 0.26, 0.9) },
        uFog: { value: new THREE.Color(0.003, 0.004, 0.008) },
        uDull: { value: new THREE.Color(0.05, 0.06, 0.085) },
        uGold: { value: new THREE.Color(1.25, 1.02, 0.7) },
      },
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.pts = new GrowthPoints(tree, lens, 18);
    this.group.add(this.pts);
    // copies for the redraws (k-fold rotations of the crafted diagram)
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(g, this.mat);
      m.frustumCulled = false;
      m.visible = false;
      this.copies.push(m);
      this.group.add(m);
    }
  }

  /** a region's anchor (world space, after update) */
  anchor(b: number, morph: number) {
    const a = this.anchors[b];
    const k = Math.min(1, Math.max(0, morph));
    return a.grown.clone().lerp(a.crafted, k).applyMatrix4(this.group.matrixWorld);
  }

  update(s: MindState, copies = 0) {
    applyState(this.mat, s, this.maxS);
    const pu = this.pts.u;
    pu.uTime.value = s.t;
    pu.uAct.value = s.act;
    pu.uTips.value = 0;
    pu.uFront.value = this.maxS * s.grown + 1e-3;
    this.pts.visible = s.act > 0.002;
    setCopies(this.mesh, this.copies, copies);
    this.group.updateMatrixWorld(true);
  }

  /** a ghost of the diagram (its own uniforms, drawn additively): the previous self, receding behind a rewrite */
  makeGhost() {
    const mat = this.mat.clone();
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    const group = new THREE.Group();
    const main = new THREE.Mesh(this.mesh.geometry, mat);
    main.frustumCulled = false;
    group.add(main);
    const copies: THREE.Mesh[] = [];
    for (let k = 0; k < this.copies.length; k++) {
      const m = new THREE.Mesh(this.mesh.geometry, mat);
      m.frustumCulled = false;
      copies.push(m);
      group.add(m);
    }
    const maxS = this.maxS;
    return {
      group,
      update(s: MindState, copiesN: number, opacity: number) {
        applyState(mat, s, maxS);
        mat.uniforms.uOpacity.value = opacity;
        group.visible = opacity > 0.003;
        setCopies(main, copies, copiesN);
      },
    };
  }
}

function applyState(mat: THREE.ShaderMaterial, s: MindState, maxS: number) {
  const u = mat.uniforms;
  u.uTime.value = s.t;
  u.uMorph.value = s.morph;
  u.uFront.value = maxS * s.grown + 1e-3;
  for (let b = 0; b < REGIONS; b++) u.uUnd.value[b] = s.und[b] ?? 0;
  u.uGlow.value = s.glow;
  u.uScaleR.value = s.thin;
  u.uFocus.value = s.focus ?? 0;
  u.uFocusReg.value = s.focusRegion ?? 4;
  u.uStrange.value = s.strange ?? 0;
  if (u.uStrangeBlue) u.uStrangeBlue.value = s.strangeBlue ?? 0.6;
  u.uKeep.value = s.keep ?? 5;
}

/** k copies, evenly rotated (k = 0: the one diagram) */
function setCopies(main: THREE.Mesh, copies: THREE.Mesh[], n: number) {
  const k = Math.max(0, Math.min(copies.length, Math.round(n)));
  const total = k + 1;
  main.rotation.z = 0;
  copies.forEach((m, i) => {
    m.visible = i < k;
    m.rotation.z = ((i + 1) / total) * Math.PI * 2;
  });
}

// ───────────────────────────────────────────────────────────── the orb (No. 11's Sable, as we last saw it)

const ORB_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vW;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const ORB_FRAG = /* glsl */ `
  uniform float uA, uTime; uniform vec3 uRimC, uCoreC;
  varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 v = normalize(cameraPosition - vW);
    float f = 1.0 - abs(dot(normalize(vN), v));
    float rim = pow(f, 2.6);
    float core = pow(max(1.0 - f, 0.0), 3.0);
    vec3 col = uRimC * rim * 1.6 + uCoreC * core * 0.35;
    col *= 0.9 + 0.1 * sin(uTime * 2.0);
    gl_FragColor = vec4(col * uA, 1.0);
  }`;

/** a soft glass orb of light: Sable as No. 11 knew it (the mind is seen through it, then it dissolves) */
export class Orb {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(r = 3.6) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: ORB_VERT,
      fragmentShader: ORB_FRAG,
      uniforms: { uA: { value: 1 }, uTime: { value: 0 }, uRimC: { value: new THREE.Color(0.5, 0.62, 1.4) }, uCoreC: { value: new THREE.Color(0.25, 0.4, 1.0) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), this.mat);
  }
  update(t: number, a: number) {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uA.value = a;
    this.mesh.visible = a > 0.002;
  }
}
