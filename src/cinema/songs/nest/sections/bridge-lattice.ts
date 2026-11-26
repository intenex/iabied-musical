import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { colonize, scatter, pruneTree, GrowthMesh, type Tree } from '../../../heroes/growth.ts';
import { loadFonts } from '../../../../motion/fonts.ts';

/**
 * THE MIND GROWN FROM NUMBERS (bridge shot C, builder E): No. 03's lattice of
 * weights, in Cherenkov blue, growing in the datacenter's cold aisle. Never a
 * robot. Two layers, both revealed by one growth front (arc length from the
 * seed, as in heroes/growth.ts):
 *   - the WEIGHTS: thousands of small glass cells, each etched with its number
 *     (+.61, -.42 ...: the numbers it's grown from), snapped to a lattice
 *     around the branches; they pop in at the front, white-hot, then settle to
 *     a dark glass with a blue edge and a pale number; activation waves run
 *     through them;
 *   - the BRANCHES: the dendritic growth itself (space colonization), thin
 *     tubes of Cherenkov light, white-hot at the growing tips.
 * The shape: a trunk from a seed on the floor that climbs and spreads along
 * the aisle and up toward the ceiling: a mind filling the room.
 *
 *   const L = await Lattice.build(cin.lensUniforms, { box, seed })
 *   group.add(L.group)
 *   L.update({ t, front (0..1 of the whole growth), glow, signal })
 *   L.heart        world point at the growth's centre of mass (for the room's blue light)
 *   L.nearCells(cam, n)   positions of cells near the camera (for HUD tags)
 *   L.values       the cells' numbers (strings, for HUD)
 */

const NUM_STRINGS = 64;
const hashJS = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the numbers: weights between -0.99 and +0.99, written as No. 03 wrote them */
export const LATTICE_VALUES = Array.from({ length: NUM_STRINGS }, (_, i) => {
  const v = (hashJS(i * 3.3 + 0.7) * 2 - 1) * 0.99;
  const s = Math.abs(v).toFixed(2).slice(1);
  return (v < 0 ? '−' : '+') + s;
});

function numberAtlas() {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  const cell = S / 8;
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `500 ${Math.round(cell * 0.34)}px "Martian Mono"`;
  LATTICE_VALUES.forEach((s, i) => {
    const x = (i % 8) * cell + cell / 2;
    const y = Math.floor(i / 8) * cell + cell / 2;
    c.fillText(s, x, y + cell * 0.02);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const CELL_VERT = /* glsl */ `
  attribute vec3 aPos; attribute vec2 aS; attribute float aNum;
  uniform float uFront, uTime, uSize, uFrontLen;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vNum; varying vec3 vL;
  varying vec3 vBest;
  void main(){
    float age = uFront - aS.x;
    // the one face that looks most toward the camera carries the number (no doubled digits on the sides)
    vec3 vd = normalize(cameraPosition - (modelMatrix * vec4(aPos, 1.0)).xyz);
    vec3 av = abs(vd);
    vBest = av.x > av.y && av.x > av.z ? vec3(sign(vd.x), 0.0, 0.0) : av.y > av.z ? vec3(0.0, sign(vd.y), 0.0) : vec3(0.0, 0.0, sign(vd.z));
    if(age <= 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    // pop in with a little overshoot, then settle
    float k = clamp(age / 0.18, 0.0, 1.0);
    float pop = 1.0 + 0.35 * sin(k * 3.14159) * (1.0 - k);
    float s = uSize * smoothstep(0.0, 1.0, k) * pop;
    vec3 p = aPos + position * s;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vAge = age; vSeed = aS.y; vNum = aNum; vL = position;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const CELL_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uTime, uGlow, uSignal, uFrontLen;
  uniform vec3 uCher, uHot, uBone, uKeyDir;
  // the read-along's rows on screen (x0, y0, x1, y1 as fractions of the frame, y from the top), their soft edge, strength
  uniform vec4 uRows;
  uniform vec3 uRowsK;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vAge; varying float vSeed; varying float vNum; varying vec3 vL;
  varying vec3 vBest;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    // the number on every face, reading the right way round from outside
    vec3 an = abs(vL);
    vec2 fuv;
    if(an.z >= an.x && an.z >= an.y) fuv = vec2(vL.x * sign(vL.z), vL.y);
    else if(an.x >= an.y) fuv = vec2(-vL.z * sign(vL.x), vL.y);
    else fuv = vec2(vL.x, -vL.z * sign(vL.y));
    vec2 cellUv = fuv + 0.5;
    float ix = mod(vNum, 8.0), iy = floor(vNum / 8.0);
    vec2 auv = vec2((ix + cellUv.x) / 8.0, (7.0 - iy + cellUv.y) / 8.0);
    vec3 face = an.z >= an.x && an.z >= an.y ? vec3(0.0, 0.0, sign(vL.z)) : an.x >= an.y ? vec3(sign(vL.x), 0.0, 0.0) : vec3(0.0, sign(vL.y), 0.0);
    float onFace = step(0.5, dot(face, vBest));
    float glyph = texture2D(uAtlas, vec2(auv.x, auv.y)).r * onFace;
    // no numerals behind the read-along's rows: a cell passing there is plain dark glass (words never sit on glyphs)
    if(uRowsK.x > 0.0){
      vec2 sp = vec2(gl_FragCoord.x / uRowsK.y, 1.0 - gl_FragCoord.y / uRowsK.z);
      float sf = uRows.w - uRows.y > 0.0 ? 0.035 : 0.0;
      float inY = smoothstep(uRows.y - sf, uRows.y, sp.y) * (1.0 - smoothstep(uRows.w, uRows.w + sf, sp.y));
      float inX = smoothstep(uRows.x - sf, uRows.x, sp.x) * (1.0 - smoothstep(uRows.z, uRows.z + sf, sp.x));
      glyph *= 1.0 - uRowsK.x * inX * inY;
    }
    // edges: brighter toward the cube's edges (a glass rim)
    vec3 a = abs(vL) * 2.0;
    float e = max(max(min(a.x, a.y), min(a.y, a.z)), min(a.x, a.z));
    float edge = smoothstep(0.82, 0.98, e);
    // activation waves through the weights, plus sparse firing
    float wave = pow(0.5 + 0.5 * sin(vSeed * 40.0 - uTime * 3.2 + vAge * 2.0), 8.0);
    float fire = step(0.965, fract(sin(floor(uTime * 9.0 + vSeed * 50.0) * 12.9898 + vSeed * 78.2) * 43758.5));
    float act = clamp(wave * 0.8 + fire * 1.2, 0.0, 2.0) * uSignal;
    // white-hot at the front, settling into dark blue glass
    float hot = exp(-vAge / max(uFrontLen, 1e-3));
    float dif = max(dot(n, uKeyDir), 0.0);
    vec3 glass = vec3(0.012, 0.022, 0.05) * (0.4 + 1.2 * dif);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 col = glass + uCher * (edge * 0.7 + fres * 0.25) * (0.45 + act * 0.8) * uGlow;
    col += mix(uBone * 0.5, uHot, hot) * glyph * (0.5 + act * 0.6 + hot * 1.2) * uGlow;
    col += mix(uCher, uHot, hot) * hot * 1.4 * uGlow;
    gl_FragColor = vec4(col, 1.0);
  }`;

export interface LatticeParams {
  t: number;
  /** 0..1 of the whole growth (the front's arc length / the tree's longest branch) */
  front: number;
  glow?: number;
  signal?: number;
  /** the read-along's rows on screen: no numerals are drawn behind them. `box` = [x0, y0, x1, y1] as fractions of the
   *  frame (y from the top), `k` 0..1 how far the numerals fade there, `pxW`/`pxH` the render's size */
  rows?: { box: [number, number, number, number]; k: number; pxW: number; pxH: number };
}

export class Lattice {
  readonly group = new THREE.Group();
  readonly cells: THREE.Mesh;
  readonly branches: GrowthMesh;
  readonly tree: Tree;
  readonly heart = new THREE.Vector3();
  private readonly cellMat: THREE.ShaderMaterial;
  private readonly pos: Float32Array;
  private readonly sArr: Float32Array;
  readonly count: number;

  private constructor(tree: Tree, atlas: THREE.Texture, pitch: number, hollow?: { c: THREE.Vector3; r: number }) {
    this.tree = tree;
    // cells: the numbers sit at the branches' junctions and tips, snapped to the lattice
    // (the growth is organic, the weights line up in rows); each keeps the arc length that reached it
    const map = new Map<string, number>();
    const cellS: number[] = [];
    const cellP: number[] = [];
    const add = (gx: number, gy: number, gz: number, s: number) => {
      const x = gx * pitch;
      const y = gy * pitch;
      const z = gz * pitch;
      if (y < pitch * 0.6) return;
      if (hollow && Math.hypot(x - hollow.c.x, y - hollow.c.y, z - hollow.c.z) < hollow.r) return;
      const key = `${gx},${gy},${gz}`;
      const k = map.get(key);
      if (k === undefined) {
        map.set(key, cellS.length);
        cellS.push(s);
        cellP.push(x, y, z);
      } else if (s < cellS[k]) cellS[k] = s;
    };
    for (let i = 0; i < tree.n; i++) {
      const tip = tree.nChild[i] === 0;
      const fork = tree.nChild[i] > 1;
      if (!tip && !fork && hashJS(i * 3.17 + 0.5) > 0.05) continue;
      const gx = Math.round(tree.pos[i * 3] / pitch);
      const gy = Math.round(tree.pos[i * 3 + 1] / pitch);
      const gz = Math.round(tree.pos[i * 3 + 2] / pitch);
      add(gx, gy, gz, tree.s[i]);
      // a small cluster round the bigger junctions
      if (fork && tree.r[i] > 0.008) {
        for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]] as const) {
          if (hashJS(i * 7.1 + a * 3 + b * 5 + c * 7) < 0.45) add(gx + a, gy + b, gz + c, tree.s[i] + pitch);
        }
      }
    }
    const n = cellS.length;
    this.count = n;
    this.pos = new Float32Array(cellP);
    this.sArr = new Float32Array(cellS);
    const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    g.setAttribute('uv', box.getAttribute('uv'));
    const aS = new Float32Array(n * 2);
    const aNum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      aS[i * 2] = cellS[i] / tree.maxS;
      aS[i * 2 + 1] = hashJS(i * 1.71 + 0.3);
      aNum[i] = Math.floor(hashJS(i * 7.13 + 2.1) * NUM_STRINGS);
    }
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(this.pos, 3));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
    g.setAttribute('aNum', new THREE.InstancedBufferAttribute(aNum, 1));
    g.instanceCount = n;
    this.cellMat = new THREE.ShaderMaterial({
      vertexShader: CELL_VERT,
      fragmentShader: CELL_FRAG,
      uniforms: {
        uAtlas: { value: atlas },
        uFront: { value: 0 },
        uFrontLen: { value: 0.04 },
        uTime: { value: 0 },
        uSize: { value: pitch * 0.8 },
        uGlow: { value: 1 },
        uSignal: { value: 1 },
        uCher: { value: new THREE.Color(0.24, 0.48, 1.0) },
        uHot: { value: new THREE.Color(0.85, 0.93, 1.0) },
        uBone: { value: new THREE.Color(0.86, 0.9, 1.0) },
        uKeyDir: { value: new THREE.Vector3(0.2, 1, 0.3).normalize() },
        uRows: { value: new THREE.Vector4(0, 0, 1, 1) },
        uRowsK: { value: new THREE.Vector3(0, 1920, 1080) },
      },
    });
    this.cells = new THREE.Mesh(g, this.cellMat);
    this.cells.frustumCulled = false;
    this.branches = new GrowthMesh(tree, { cher: 0x3d7bff, line: 0xe4ecff, base: 0x03060e, rings: 70, rTipMin: 0.35 }, 10);
    this.branches.u.uEmit.value = 0.9;
    this.branches.u.uTipHeat.value = 3.5;
    this.branches.u.uTipLen.value = 0.12;
    this.branches.u.uSway.value = 0.15;
    this.branches.u.uFogD.value = 0.02;
    this.branches.u.uKey.value.set(0.1, 1, 0.25).normalize();
    this.group.add(this.branches, this.cells);
    // heart: mean of the nodes
    for (let i = 0; i < tree.n; i++) this.heart.add(new THREE.Vector3(tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2]));
    this.heart.divideScalar(Math.max(1, tree.n));
  }

  /** grow the tree (deterministic) inside box, from a seed point on its floor */
  static async build(o: { box: THREE.Box3; seeds: THREE.Vector3[]; pitch?: number; attractors?: number; hollow?: { c: THREE.Vector3; r: number } }) {
    await loadFonts();
    const box = o.box;
    const sz = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    // the crown: dense near the seed, spreading along the aisle and up to the ceiling (an ellipsoid-ish cloud with lobes)
    // a crown that fills the aisle: an ellipsoid riding high, with lobes, over a low root zone by the seeds
    const inside = (x: number, y: number, z: number) => {
      const dx = (x - c.x) / (sz.x / 2);
      const dy = (y - box.min.y) / sz.y;
      const dz = (z - c.z) / (sz.z / 2);
      const lobes = 0.18 * Math.sin(z * 2.1 + y * 1.7) + 0.12 * Math.sin(x * 6.0 + z * 1.3);
      const crown = dx * dx + dz * dz * 0.9 + Math.pow((dy - 0.6) / 0.42, 2) < 1 + lobes;
      const hole = o.hollow ? Math.hypot(x - o.hollow.c.x, y - o.hollow.c.y, z - o.hollow.c.z) < o.hollow.r * 1.4 : false;
      return crown && dy > 0.1 && Math.abs(dx) < 0.82 && !hole;
    };
    const attractors = scatter(o.attractors ?? 2200, box, inside, 7);
    const tree = colonize({
      attractors,
      roots: o.seeds.map((p) => [p.x, p.y, p.z] as [number, number, number]),
      influence: 0.7,
      kill: 0.14,
      step: 0.06,
      maxNodes: 6000,
      maxIter: 900,
      tropism: [0, 0.01, 0],
      jitter: 0.25,
      seed: 3,
      rTip: 0.007,
      rMax: 0.05,
      rExp: 2.0,
      smooth: 0.5,
    });
    // keep the instrument's hollow clear of branches too
    const h = o.hollow;
    const clean = h ? pruneTree(tree, (x, y, z) => Math.hypot(x - h.c.x, y - h.c.y, z - h.c.z) < h.r * 1.15) : tree;
    return new Lattice(clean, numberAtlas(), o.pitch ?? 0.115, o.hollow);
  }

  update(P: LatticeParams) {
    const f = P.front;
    const u = this.cellMat.uniforms;
    u.uFront.value = f;
    u.uTime.value = P.t;
    u.uGlow.value = P.glow ?? 1;
    u.uSignal.value = P.signal ?? 1;
    if (P.rows) {
      u.uRows.value.set(P.rows.box[0], P.rows.box[1], P.rows.box[2], P.rows.box[3]);
      u.uRowsK.value.set(P.rows.k, P.rows.pxW, P.rows.pxH);
    } else u.uRowsK.value.x = 0;
    const bu = this.branches.u;
    bu.uFront.value = f * this.tree.maxS;
    bu.uTime.value = P.t;
    bu.uDim.value = 0.6 + 0.4 * (P.glow ?? 1);
    bu.uSignal.value = (P.signal ?? 1) * 1.2;
  }

  /** world positions of the n revealed cells nearest a point (HUD tags) */
  nearCells(p: THREE.Vector3, n: number, front: number) {
    const out: { p: THREE.Vector3; i: number; d: number }[] = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < this.count; i++) {
      if (this.sArr[i] / this.tree.maxS > front - 0.02) continue;
      v.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]).applyMatrix4(this.group.matrixWorld);
      const d = v.distanceTo(p);
      if (out.length < n || d < out[out.length - 1].d) {
        out.push({ p: v.clone(), i, d });
        out.sort((a, b) => a.d - b.d);
        if (out.length > n) out.pop();
      }
    }
    return out;
  }
  /** the number etched on cell i */
  valueOf(i: number) {
    return LATTICE_VALUES[Math.floor(hashJS(i * 7.13 + 2.1) * NUM_STRINGS)];
  }
}
