import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { colonize, scatter, hashN, type Tree } from '../../../heroes/growth.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { stdMat, physMat } from './bonus-kit.ts';

/**
 * THE TREE (builder D; bonus): an oak grown from an acorn on the exhibit
 * plinth, in time-lapse, up through the set into the flies. Grown once, by 3D
 * space colonization (heroes/growth.ts colonize(), No. 03's growth hero), from
 * an attractor cloud shaped like an oak's crown; everything that moves is in
 * the shaders and a pure function of the uniforms:
 *   - the BARK: every branch segment is one instance of a unit cylinder placed
 *     between its two nodes; a growth front (arc length from the acorn)
 *     reveals the tree; trunks thicken behind it (pipe model); furrowed bark
 *     with lichen, lit by the studio's real lights (a MeshStandardMaterial).
 *   - the LEAVES: oak leaves (lobed outline, a midrib fold), in sprays on the
 *     young twigs, opening as the front passes.
 *   - the ROOTS: a second, flat colonization spreading over the turntable.
 *   - the ACORN: nut and scaly cup, splitting as it sprouts.
 *   - the CUTAWAY: a museum cut in the trunk (cut.open): the front wedge of a
 *     slice of trunk removed, showing the growth rings (bonus-co2.ts packs the
 *     carbon into them).
 *
 * Units: metres, local to its group (place the group on the plinth's turntable:
 * y = 0 is the turntable surface).
 *
 *   const tree = await growTree(ctx)                 (cached per page in ctx.shared)
 *   tree.group
 *   tree.update({ t, grow, thick, leaf, sway, acorn, cut })
 *     grow   0..1 the growth front (fraction of the tree's length)
 *     thick  0..1 how far the trunks have thickened
 *     leaf   0..1 the leaves opening behind the front
 *     acorn  0..1 the acorn splitting (0 whole … 1 split, shell fallen)
 *     cut    { y, h, open } the cutaway slice (centre height, height, 0..1)
 *   tree.trunkR(y)                  the trunk's radius at height y (fully grown)
 *   tree.leafPath(k, yEnd)          polyline (local) from twig tip k down the branches to the trunk at yEnd
 *   tree.tips                       twig-tip node indices
 *   TREE                            sizes
 */

export const TREE = {
  /** the crown: centre and radii (m) */
  crownC: new THREE.Vector3(0, 4.9, 0),
  crownR: new THREE.Vector3(3.2, 2.35, 2.6),
  /** the clear trunk before the crown starts (m) */
  clear: 2.3,
  /** pipe model: twig radius, trunk cap, exponent */
  rTip: 0.012,
  rMax: 0.32,
  rExp: 2.25,
  /** leaf size (m) and leaves per tip */
  leafSize: 0.24,
  leavesPerTip: 5,
};

export interface TreeHero {
  group: THREE.Group;
  tree: Tree;
  tips: number[];
  update(o: TreeParams): void;
  trunkR(y: number): number;
  leafPath(k: number, yEnd: number): THREE.Vector3[];
  /** world point of a node (after update) */
  nodeWorld(i: number): THREE.Vector3;
}
export interface TreeParams {
  t: number;
  grow: number;
  thick?: number;
  leaf?: number;
  sway?: number;
  acorn?: number;
  cut?: { y: number; h: number; open: number };
  /** the sun's direction (world, toward the sun) for the leaves' glow when backlit */
  sunDir?: THREE.Vector3;
}

const BARK_VERT_PARS = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute vec2 aR; attribute vec2 aS; attribute float aRand;
  uniform float uFront, uGrowR, uTipMin, uScaleR, uTime, uSway;
  varying vec2 vBark; varying vec3 vLocal; varying float vRand2;
  vec3 swayP(vec3 p, float s){
    float a = uSway * smoothstep(1.5, 8.0, s) * 0.012 * s;
    return p + a * vec3(sin(uTime*0.9 + p.y*0.7 + s*0.3), 0.0, cos(uTime*0.7 + p.x*0.6 + 1.3));
  }
`;
const BARK_NORMAL = /* glsl */ `
  float sA = aS.x, sB = aS.y;
  float fG = clamp((uFront - sA) / max(1e-4, sB - sA), 0.0, 1.0);
  float yy = position.y;
  float sEnd = mix(sA, sB, fG);
  float sHere = mix(sA, sEnd, yy);
  vec3 PA = swayP(aA, sA);
  vec3 PB = swayP(mix(aA, aB, fG), sEnd);
  vec3 dd = PB - PA; float ll = max(length(dd), 1e-5); vec3 tt = dd / ll;
  vec3 upv = abs(tt.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 bx = normalize(cross(upv, tt)); vec3 by = cross(tt, bx);
  float age = uFront - sHere;
  float rr = mix(aR.x, aR.y, yy) * uScaleR * (uTipMin + (1.0 - uTipMin) * smoothstep(0.0, uGrowR, age));
  if(fG <= 0.0) rr = 0.0;
  vec3 nn = bx * position.x - by * position.z;
  vec3 objectNormal = nn;
  vBark = vec2(atan(position.z, position.x), sHere);
  vRand2 = aRand;
`;
const BARK_BEGIN = /* glsl */ `
  vec3 transformed = mix(PA, PB, yy) + nn * rr;
  vLocal = transformed;
`;
const BARK_FRAG_PARS = /* glsl */ `
  varying vec2 vBark; varying vec3 vLocal; varying float vRand2;
  uniform vec4 uCut; // x centre y, y half-height, z open (0..1), w trunk radius
  uniform vec3 uBarkA, uBarkB, uLichen;
  float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(bh(i), bh(i+vec2(1,0)), f.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), f.x), f.y); }
`;
const BARK_FRAG = /* glsl */ `
  {
    // the cutaway: the front wedge (toward +z, ±50°) of a slice of the trunk is removed
    if(uCut.z > 0.001 && abs(vLocal.y - uCut.x) < uCut.y){
      float ang = atan(vLocal.x, vLocal.z);
      if(abs(ang) < 0.87 * uCut.z && length(vLocal.xz) < uCut.w * 1.6) discard;
    }
    // oak bark: deep vertical furrows broken into plates, darker in the cracks, grey lichen patches
    float around = vBark.x * 2.0;
    float along = vBark.y;
    float fur = bn(vec2(around * 3.0 + vRand2 * 13.0, along * 2.2)) * 0.6 + bn(vec2(around * 9.0, along * 7.0)) * 0.4;
    float plates = smoothstep(0.35, 0.75, fur);
    vec3 bark = mix(uBarkA, uBarkB, plates);
    float li = smoothstep(0.62, 0.8, bn(vec2(around * 1.3 + 4.0, along * 0.9 + vRand2 * 7.0)));
    bark = mix(bark, uLichen, li * 0.45);
    diffuseColor.rgb = bark;
  }
`;

const LEAF_VERT_PARS = /* glsl */ `
  attribute float aLeafS; attribute float aLeafR;
  uniform float uFront, uLeafK, uTime, uSway;
`;
const LEAF_BEGIN = /* glsl */ `
  vec3 transformed = vec3(position);
  float open = clamp((uFront - aLeafS - 0.25) / 0.9, 0.0, 1.0);
  open = open * open * (3.0 - 2.0 * open) * uLeafK;
  transformed *= open;
  // a flutter
  transformed.z += sin(uTime * 4.0 + aLeafR * 40.0) * 0.012 * uSway * position.y;
`;

/** an oak leaf outline (lobed), pointing along +y from the stalk at the origin */
function oakLeaf(size: number) {
  const s = new THREE.Shape();
  const lobes = 5;
  const pts: THREE.Vector2[] = [];
  for (let side = 0; side < 2; side++) {
    const sg = side === 0 ? 1 : -1;
    const n = 40;
    for (let k = 0; k <= n; k++) {
      const u = side === 0 ? k / n : 1 - k / n;
      const base = Math.sin(Math.PI * Math.pow(u, 0.85)) * 0.32 * (1 - 0.3 * u);
      const lobe = 0.75 + 0.25 * Math.cos(u * Math.PI * 2 * lobes);
      pts.push(new THREE.Vector2(sg * base * lobe * size, u * size));
    }
  }
  s.setFromPoints(pts);
  const g = new THREE.ShapeGeometry(s, 2);
  // a fold along the midrib and a little cup
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, Math.abs(x) * 0.35 - Math.pow(y / size - 0.5, 2) * size * 0.12);
  }
  g.computeVertexNormals();
  return g;
}

interface TreeData {
  tree: Tree;
  roots: Tree;
}

function growData(): TreeData {
  // the crown's attractors: an oak's broad dome, a little flattened, hollow-ish near the trunk
  const C = TREE.crownC;
  const R = TREE.crownR;
  const box = new THREE.Box3(new THREE.Vector3(C.x - R.x, C.y - R.y, C.z - R.z), new THREE.Vector3(C.x + R.x, C.y + R.y, C.z + R.z));
  const att = scatter(
    1900,
    box,
    (x, y, z) => {
      const dx = (x - C.x) / R.x;
      const dy = (y - C.y) / R.y;
      const dz = (z - C.z) / R.z;
      const d = dx * dx + dy * dy * (dy < 0 ? 1.6 : 1) + dz * dz;
      return d < 1 && y > TREE.clear && Math.hypot(x, z) > 0.35;
    },
    9,
  );
  const tree = colonize({
    attractors: att,
    roots: [[0, 0.02, 0]],
    influence: 1.25,
    kill: 0.3,
    step: 0.11,
    maxNodes: 16000,
    maxIter: 900,
    tropism: [0, 0.18, 0],
    jitter: 0.22,
    seed: 3,
    rTip: TREE.rTip,
    rMax: TREE.rMax,
    rExp: TREE.rExp,
    smooth: 3,
  });
  // roots: a flat colonization over the turntable (radius ~0.45 m), gripping its rim
  const ra = scatter(
    260,
    new THREE.Box3(new THREE.Vector3(-0.46, -0.01, -0.46), new THREE.Vector3(0.46, 0.03, 0.46)),
    (x, y, z) => Math.hypot(x, z) < 0.45 && Math.hypot(x, z) > 0.06,
    17,
  );
  const roots = colonize({ attractors: ra, roots: [[0, 0.015, 0]], influence: 0.22, kill: 0.04, step: 0.02, maxNodes: 3000, maxIter: 400, tropism: [0, -0.4, 0], jitter: 0.3, seed: 5, rTip: 0.004, rMax: 0.07, rExp: 2.0, smooth: 2 });
  // keep the roots on the surface
  for (let i = 0; i < roots.n; i++) roots.pos[i * 3 + 1] = 0.006 + roots.r[i] * 0.6;
  return { tree, roots };
}

export async function growTree(ctx: SectionCtx): Promise<TreeHero> {
  const cin = ctx.cin;
  const D: TreeData = (ctx.shared.qzD_tree as TreeData) ?? (ctx.shared.qzD_tree = growData());
  const { tree, roots } = D;
  const group = new THREE.Group();
  // ---- the bark: one instanced cylinder per segment (tree + roots in one buffer)
  const base = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  base.translate(0, 0.5, 0);
  const segs: { a: number; b: number; T: Tree; off: number }[] = [];
  for (const [T, off] of [
    [tree, 0],
    [roots, 0],
  ] as [Tree, number][])
    for (let i = 0; i < T.n; i++) if (T.parent[i] >= 0) segs.push({ a: T.parent[i], b: i, T, off });
  const n = segs.length;
  const aA = new Float32Array(n * 3);
  const aB = new Float32Array(n * 3);
  const aR = new Float32Array(n * 2);
  const aS = new Float32Array(n * 2);
  const aRand = new Float32Array(n);
  segs.forEach((sg, k) => {
    const T = sg.T;
    aA.set(T.pos.subarray(sg.a * 3, sg.a * 3 + 3), k * 3);
    aB.set(T.pos.subarray(sg.b * 3, sg.b * 3 + 3), k * 3);
    aR[k * 2] = T.r[sg.a];
    aR[k * 2 + 1] = T.r[sg.b];
    // roots grow with the trunk's first metre of front (scaled arc length)
    const sc = T === roots ? 2.2 : 1;
    aS[k * 2] = T.s[sg.a] * sc;
    aS[k * 2 + 1] = T.s[sg.b] * sc;
    aRand[k] = hashN(k * 1.37);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  g.setAttribute('uv', base.attributes.uv);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 3));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 3));
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 2));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
  g.setAttribute('aRand', new THREE.InstancedBufferAttribute(aRand, 1));
  g.instanceCount = n;
  const bu = {
    uFront: { value: 0 },
    uGrowR: { value: 2.5 },
    uTipMin: { value: 0.25 },
    uScaleR: { value: 1 },
    uTime: { value: 0 },
    uSway: { value: 1 },
    uCut: { value: new THREE.Vector4(0, 0, 0, 0.3) },
    uBarkA: { value: new THREE.Color('#2A1C12') },
    uBarkB: { value: new THREE.Color('#6B5640') },
    uLichen: { value: new THREE.Color('#8C9278') },
  };
  const barkMat = stdMat(cin, { color: '#ffffff', roughness: 0.92, env: 0.1, side: THREE.DoubleSide });
  barkMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bu);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${BARK_VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', BARK_NORMAL)
      .replace('#include <begin_vertex>', BARK_BEGIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${BARK_FRAG_PARS}`).replace('#include <map_fragment>', BARK_FRAG);
  };
  barkMat.customProgramCacheKey = () => 'qzD-bark';
  const bark = new THREE.Mesh(g, barkMat);
  bark.frustumCulled = false;
  group.add(bark);
  // ---- the leaves: sprays on the twig tips (and the young twigs just behind them)
  const tips: number[] = [];
  for (let i = 0; i < tree.n; i++) if (tree.nChild[i] === 0 && tree.pos[i * 3 + 1] > TREE.clear) tips.push(i);
  const LN = tips.length * TREE.leavesPerTip;
  const leafG = oakLeaf(TREE.leafSize);
  const leafMat = physMat(cin, { color: '#ffffff', roughness: 0.55, env: 0.15, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#B8E07A') });
  const lu = { uFront: bu.uFront, uLeafK: { value: 0 }, uTime: bu.uTime, uSway: bu.uSway };
  leafMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lu);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_VERT_PARS}`).replace('#include <begin_vertex>', LEAF_BEGIN);
  };
  leafMat.customProgramCacheKey = () => 'qzD-leaf';
  const leaves = new THREE.InstancedMesh(leafG, leafMat, LN);
  leaves.frustumCulled = false;
  const aLeafS = new Float32Array(LN);
  const aLeafR = new Float32Array(LN);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const greens = ['#2F6B26', '#3E7F2C', '#4E9A3A', '#5E8F2A', '#2A5A22'];
  let li = 0;
  for (const tip of tips) {
    const tp = new THREE.Vector3().fromArray(tree.pos, tip * 3);
    const par = tree.parent[tip];
    const pp = par >= 0 ? new THREE.Vector3().fromArray(tree.pos, par * 3) : tp.clone().add(new THREE.Vector3(0, -0.1, 0));
    const dir = tp.clone().sub(pp).normalize();
    for (let k = 0; k < TREE.leavesPerTip; k++) {
      const h = (j: number) => hashN(tip * 7.13 + k * 3.7 + j * 1.31);
      const back = h(1) * 0.22;
      const at = tp.clone().addScaledVector(dir, -back).add(new THREE.Vector3(h(2) - 0.5, h(3) - 0.5, h(4) - 0.5).multiplyScalar(0.12));
      // a leaf points outward from the branch and a little up, turned at random about it
      const out = new THREE.Vector3(h(5) - 0.5, h(6) * 0.6 - 0.1, h(7) - 0.5).normalize().add(dir.clone().multiplyScalar(0.6)).normalize();
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h(8) * Math.PI * 2));
      const sc = 0.75 + 0.5 * h(9);
      m4.compose(at, q, new THREE.Vector3(sc, sc, sc));
      leaves.setMatrixAt(li, m4);
      col.set(greens[Math.floor(h(10) * greens.length)]).multiplyScalar(0.85 + 0.3 * h(11));
      leaves.setColorAt(li, col);
      aLeafS[li] = tree.s[tip] - back;
      aLeafR[li] = h(12);
      li++;
    }
  }
  leafG.setAttribute('aLeafS', new THREE.InstancedBufferAttribute(aLeafS, 1));
  leafG.setAttribute('aLeafR', new THREE.InstancedBufferAttribute(aLeafR, 1));
  group.add(leaves);
  // ---- the acorn: a glossy nut in its scaly cup (lathe), splitting as it sprouts
  const acorn = new THREE.Group();
  const nutHalf = (side: number) => {
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const y = u * 0.05;
      const r = 0.017 * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.25 * u) + 0.0005;
      prof.push(new THREE.Vector2(r, y));
    }
    const lg = new THREE.LatheGeometry(prof, 20, side < 0 ? 0 : Math.PI, Math.PI);
    return new THREE.Mesh(lg, physMat(cin, { color: '#8A5A2B', roughness: 0.25, clearcoat: 0.8, env: 0.4, side: THREE.DoubleSide }));
  };
  const nA = nutHalf(-1);
  const nB = nutHalf(1);
  const cupG = new THREE.SphereGeometry(0.0185, 20, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
  const cup = new THREE.Mesh(cupG, stdMat(cin, { color: '#6B5A3A', roughness: 0.9 }));
  cup.rotation.x = Math.PI;
  cup.position.y = 0.012;
  acorn.add(nA, nB, cup);
  acorn.rotation.z = 1.35;
  acorn.position.set(0.03, 0.017, 0.0);
  group.add(acorn);
  // ---- the cutaway's faces (two radial walls of end grain) — built per cut size in update
  const ringsCv = document.createElement('canvas');
  ringsCv.width = ringsCv.height = 1024;
  const rc = ringsCv.getContext('2d')!;
  rc.fillStyle = '#C9A272';
  rc.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) {
    const rr = (i / 26) * 512;
    rc.strokeStyle = i % 2 ? 'rgba(110,70,35,0.55)' : 'rgba(150,100,55,0.35)';
    rc.lineWidth = 6 + hashN(i) * 6;
    rc.beginPath();
    rc.arc(0, 512, rr, -Math.PI / 2, Math.PI / 2);
    rc.stroke();
  }
  const ringsTex = new THREE.CanvasTexture(ringsCv);
  ringsTex.colorSpace = THREE.SRGBColorSpace;
  const wallMat = stdMat(cin, { map: ringsTex, roughness: 0.8, side: THREE.DoubleSide });
  const walls = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wallMat);
    w.geometry.translate(0.5, 0, 0);
    w.userData.sgn = sgn;
    walls.add(w);
  }
  // the cut's floor and ceiling: end grain, concentric rings round the pith
  const capCv = document.createElement('canvas');
  capCv.width = capCv.height = 1024;
  const cc = capCv.getContext('2d')!;
  cc.fillStyle = '#C9A272';
  cc.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) {
    cc.strokeStyle = i % 2 ? 'rgba(110,70,35,0.55)' : 'rgba(150,100,55,0.35)';
    cc.lineWidth = 6 + hashN(i + 40) * 6;
    cc.beginPath();
    cc.arc(512, 512, (i / 26) * 512, 0, Math.PI * 2);
    cc.stroke();
  }
  const capTex = new THREE.CanvasTexture(capCv);
  capTex.colorSpace = THREE.SRGBColorSpace;
  const capMat = stdMat(cin, { map: capTex, roughness: 0.8, side: THREE.DoubleSide });
  for (const sgn of [-1, 1]) {
    const cg = new THREE.CircleGeometry(1, 32, -Math.PI / 2 - 0.87, 1.74);
    cg.rotateX(-Math.PI / 2);
    const cap = new THREE.Mesh(cg, capMat);
    cap.userData.cap = sgn;
    walls.add(cap);
  }
  group.add(walls);
  // pipe-model trunk radius at height y (from the nodes on the main stem)
  const stem: { y: number; r: number }[] = [];
  {
    let i = 0;
    const seen = new Set<number>();
    // walk from the root up the thickest child
    while (i >= 0 && !seen.has(i)) {
      seen.add(i);
      stem.push({ y: tree.pos[i * 3 + 1], r: tree.r[i] });
      let best = -1;
      let bl = -1;
      for (let j = 0; j < tree.n; j++) if (tree.parent[j] === i && tree.leaves[j] > bl) ((bl = tree.leaves[j]), (best = j));
      i = best;
      if (stem.length > 400) break;
    }
  }
  const trunkR = (y: number) => {
    let r = stem[0]?.r ?? 0.3;
    for (const s of stem) if (s.y <= y) r = s.r;
    return r;
  };
  const hero: TreeHero = {
    group,
    tree,
    tips,
    trunkR,
    leafPath(k, yEnd) {
      const out: THREE.Vector3[] = [];
      let i = tips[k % tips.length];
      while (i >= 0) {
        const p = new THREE.Vector3().fromArray(tree.pos, i * 3);
        out.push(p);
        if (p.y <= yEnd) break;
        i = tree.parent[i];
      }
      return out;
    },
    nodeWorld(i) {
      return group.localToWorld(new THREE.Vector3().fromArray(tree.pos, i * 3));
    },
    update(o) {
      const front = clamp01(o.grow) * (tree.maxS + 0.6);
      bu.uFront.value = front;
      bu.uScaleR.value = 0.08 + 0.92 * smooth(o.thick ?? o.grow);
      bu.uTime.value = o.t;
      bu.uSway.value = o.sway ?? 1;
      lu.uLeafK.value = clamp01(o.leaf ?? 1);
      leaves.visible = (o.leaf ?? 1) > 0.001;
      bark.visible = o.grow > 0.0005;
      // the acorn: whole, then its two halves fall open and the cup tips off
      const a = clamp01(o.acorn ?? 0);
      nA.rotation.set(0, 0, a * 0.9);
      nB.rotation.set(0, 0, -a * 0.9);
      nA.position.set(0, a * 0.004, -a * 0.012);
      nB.position.set(0, a * 0.004, a * 0.012);
      cup.position.set(-a * 0.03, 0.012 - a * 0.008, 0);
      cup.rotation.set(Math.PI, 0, a * 1.2);
      acorn.visible = true;
      // the cutaway
      const cut = o.cut;
      const open = cut ? clamp01(cut.open) : 0;
      const r = trunkR(cut?.y ?? 1) * bu.uScaleR.value;
      bu.uCut.value.set(cut?.y ?? 0, (cut?.h ?? 0) / 2, open, r);
      walls.visible = open > 0.001;
      if (walls.visible && cut) {
        walls.children.forEach((w) => {
          if (w.userData.cap) {
            w.position.set(0, cut.y + (w.userData.cap as number) * cut.h * 0.5, 0);
            w.scale.set(r, 1, r);
            w.visible = open > 0.95;
            return;
          }
          const sgn = w.userData.sgn as number;
          w.position.set(0, cut.y, 0);
          w.rotation.set(0, sgn * 0.87 * open - Math.PI / 2, 0);
          w.scale.set(r, cut.h, 1);
        });
      }
    },
  };
  return hero;
}

/** a tree-shaped growth timeline: slow start (the sprout), a surge, and easing out as it fills the crown */
export function growCurve(u: number) {
  const x = clamp01(u);
  return x < 0.12 ? 0.04 * (x / 0.12) : 0.04 + 0.96 * smooth((x - 0.12) / 0.88);
}

void QZ;
