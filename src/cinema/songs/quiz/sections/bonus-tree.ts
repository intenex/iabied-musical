import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { SectionCtx } from '../../../song.ts';
import { colonize, scatter, hashN, type Tree } from '../../../heroes/growth.ts';
import { clamp01, smooth } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { stdMat, physMat } from './bonus-kit.ts';
import { NOISE } from '../../../glsl/common.glsl.ts';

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
 *   - the CUTAWAY: a museum sectional model: a slice of the trunk slides out
 *     toward the audience on brass rails (a brass pillar holds the trunk up),
 *     its top face showing the growth rings (bonus-co2.ts lands the carbon on
 *     it, ring by ring).
 *   tree.sliceTop(cut) → the slice's top-face centre (local) for a given cut pose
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
 *     cut    { y, h, open, slide, out } the cutaway: a slice of the trunk slides out like a drawer
 *   tree.trunkR(y)                  the trunk's radius at height y (fully grown)
 *   tree.leafPath(k, yEnd)          polyline (local) from twig tip k down the branches to the trunk at yEnd
 *   tree.tips                       twig-tip node indices
 *   TREE                            sizes
 */

/** the oak's bark (sweep 7): the furrow network's frequency round a branch and up it (per m); z unused */
export const BARK_LOOK = { furrows: 2.4, plates: 1.3, wander: 0 };

export const TREE = {
  /** the crown: centre and radii (m) */
  crownC: new THREE.Vector3(0, 4.9, 0),
  crownR: new THREE.Vector3(3.2, 2.35, 2.6),
  /** the clear trunk before the crown starts (m) */
  clear: 2.3,
  /** pipe model: twig radius, trunk cap, exponent */
  rTip: 0.012,
  rMax: 0.42,
  rExp: 2.25,
  /** leaf size (m) and leaves per tip */
  leafSize: 0.3,
  leavesPerTip: 5,
};

export interface TreeHero {
  group: THREE.Group;
  tree: Tree;
  tips: number[];
  update(o: TreeParams): void;
  trunkR(y: number): number;
  /** the main stem's centre (local x, z) at height y */
  stemAt(y: number): THREE.Vector2;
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
  /** the cutaway: centre height, slice height, open (the gap), slide 0..1 (how far out), out (m at slide 1) */
  cut?: { y: number; h: number; open: number; slide?: number; out?: number };
  /** the sun's direction (world, toward the sun) for the leaves' glow when backlit, and how strong */
  sunDir?: THREE.Vector3;
  sunGlow?: number;
  /** false: no scale-up (the tree stays full size; the front alone reveals it) */
  scaleGrow?: boolean;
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
  uniform vec2 uCutC; // the stem's centre (x, z) at the cut
  uniform vec3 uBarkA, uBarkB, uLichen;
  uniform vec3 BARK; // the furrow network's frequency round a branch and along it (z unused)
  float barkH = 0.0;
  ${NOISE}
`;
const BARK_FRAG = /* glsl */ `
  {
    // the cutaway: a slice of the trunk has slid out like a drawer, leaving a gap
    vec2 rel = vLocal.xz - uCutC;
    if(uCut.z > 0.5 && abs(vLocal.y - uCut.x) < uCut.y && length(rel) < uCut.w * 1.8) discard;
    // oak bark (sweep 7), drawn in the branch's own frame (angle round it, arc length along it) so the pattern stays
    // put on the bark while the trunk thickens in the time-lapse. (It was value noise in local xyz, centred where its
    // crack band sat: most of the trunk came out one dark crack colour, swimming as the trunk grew, and read as a
    // glossy black tube.)
    float ang = vBark.x; float s = vBark.y;
    vec2 cyl = vec2(cos(ang), sin(ang));
    // a network of narrow furrows along the isolines of a noise stretched up the branch (they part and rejoin
    // round long plates, like an oak's), a finer second network, a grain on the plates
    vec3 bp = vec3(cyl * BARK.x, s * BARK.y);
    bp.xy += (fbm3(bp * 0.7 + vRand2 * 5.0) - 0.47) * 0.9;
    float n1 = vnoise(bp);
    float n2 = vnoise(bp * vec3(2.1, 2.1, 1.7) + 9.0);
    float fur1 = pow(max(1.0 - abs(2.0 * n1 - 1.0), 0.0), 4.0);
    float fur2 = pow(max(1.0 - abs(2.0 * n2 - 1.0), 0.0), 10.0);
    float grain = fbm3(vec3(cyl * 9.0, s * 18.0));
    float top = clamp(1.0 - 0.95 * fur1 - 0.5 * fur2, 0.0, 1.0);
    vec3 bark = mix(uBarkA, uBarkB, top * (0.8 + 0.6 * (grain - 0.47)));
    float li = smoothstep(0.58, 0.72, fbm3(vec3(cyl * 2.1, s * 2.6) + 11.0)) * top;
    bark = mix(bark, uLichen, li * 0.5);
    diffuseColor.rgb = bark;
    barkH = top * 0.8 + (grain - 0.47) * 0.25;
  }
`;
const BARK_BUMP = /* glsl */ `
  #include <normal_fragment_maps>
  {
    vec3 sp = -vViewPosition;
    vec3 sx = dFdx(sp); vec3 sy = dFdy(sp);
    vec3 R1 = cross(sy, normal); vec3 R2 = cross(normal, sx);
    float det = dot(sx, R1);
    float hb = barkH * 0.008; // (sweep 7: 0.012 lit the furrow edges as white glints)
    vec3 grad = sign(det) * (dFdx(hb) * R1 + dFdy(hb) * R2);
    normal = normalize(abs(det) * normal - grad);
  }
`;

const LEAF_VERT_PARS = /* glsl */ `
  attribute float aLeafS; attribute float aLeafR;
  uniform float uFront, uLeafK, uTime, uSway;
  uniform vec3 uCrownC, uCrownR;
  varying vec3 vLeafW; varying float vAO; varying float vTint;
`;
const LEAF_FRAG_PARS = /* glsl */ `
  uniform vec3 uSunDir; uniform float uSunGlow;
  varying vec3 vLeafW; varying float vAO; varying float vTint;
`;
// backlit leaves glow: light through the blade when the camera looks toward the sun
const LEAF_EMIT = /* glsl */ `
  #include <emissivemap_fragment>
  diffuseColor.rgb *= 0.35 + 0.65 * vAO;
  {
    vec3 Vd = normalize(cameraPosition - vLeafW);
    float back = pow(max(dot(-Vd, uSunDir), 0.0), 2.5);
    // light through the blade: strongest on the sunlit outer leaves, varies leaf to leaf
    float thru = back * (0.25 + 0.75 * vAO) * (0.55 + 0.45 * vTint);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 1.1, 0.55) * uSunGlow * (0.01 + 0.95 * thru);
  }
`;
const LEAF_BEGIN = /* glsl */ `
  vec3 transformed = vec3(position);
  float open = clamp((uFront - aLeafS - 0.25) / 0.9, 0.0, 1.0);
  open = open * open * (3.0 - 2.0 * open) * uLeafK;
  transformed *= open;
  // each leaf curls its own way; a flutter
  transformed.z += (aLeafR - 0.5) * 0.5 * position.y * position.y;
  transformed.x += (fract(aLeafR * 7.31) - 0.5) * 0.25 * position.y * position.y;
  transformed.z += sin(uTime * 4.0 + aLeafR * 40.0) * 0.012 * uSway * position.y;
  vLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  // leaves deep inside the crown sit in its shade; the outer shell is lit
  vec3 ip = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 dq = (ip - uCrownC) / uCrownR;
  vAO = smoothstep(0.25, 0.95, length(dq));
  // leaves right in front of the lens are cleared (no cardboard smears across the frame)
  vec3 iw = (modelMatrix * vec4(ip, 1.0)).xyz;
  float clear = smoothstep(0.45, 0.85, length(iw - cameraPosition));
  transformed *= clear;
  vLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vTint = fract(aLeafR * 13.7);
`;

/** the oak leaf's half-width at u (0 stalk … 1 tip), as a fraction of its length: rounded lobes, deep sinuses */
function leafHalf(u: number) {
  const lobes = 4.5;
  const base = Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, u)), 0.78)) * 0.33 * (1 - 0.2 * u);
  const lobe = 0.55 + 0.45 * Math.sqrt(0.5 + 0.5 * Math.cos((u - 0.1) * Math.PI * 2 * lobes));
  return base * lobe;
}

/**
 * an oak leaf: a curved card (a grid, folded along the midrib, curling at the tip and the edges) carrying a
 * painted texture (veins, a paler midrib, darker margins; the lobed outline as its alpha). Points along +y.
 */
function oakLeaf(size: number) {
  const NU = 14;
  const NV = 8;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const W = 0.36; // the card's half-width (fraction of length): the lobes are cut by the alpha
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    for (let j = 0; j <= NV; j++) {
      const v = (j / NV) * 2 - 1;
      const x = v * W * size;
      const y = u * size;
      // fold along the midrib, the edges curl down a touch, the tip droops
      const z = Math.abs(v) * W * size * 0.42 - v * v * size * 0.05 - Math.pow(u, 2.2) * size * 0.16;
      pos.push(x, y, z);
      uv.push(j / NV, u);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j;
      const b = a + 1;
      const c = a + NV + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the leaf's painted face: blade colour with paler veins and darker margins; alpha = the lobed outline */
function leafTexture() {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const c = cv.getContext('2d')!;
  const W = 0.36;
  const X = (v: number) => (v / W / 2 + 0.5) * S; // v in fraction-of-length units across → px
  const Y = (u: number) => (1 - u) * S;
  // the outline
  c.beginPath();
  for (let k = 0; k <= 80; k++) {
    const u = k / 80;
    const x = X(leafHalf(u));
    if (k === 0) c.moveTo(X(0), Y(0));
    c.lineTo(x, Y(u));
  }
  for (let k = 80; k >= 0; k--) c.lineTo(X(-leafHalf(k / 80)), Y(k / 80));
  c.closePath();
  c.save();
  c.clip();
  const g = c.createLinearGradient(0, 0, S, 0);
  g.addColorStop(0, '#9AA88A');
  g.addColorStop(0.5, '#E8EEDC');
  g.addColorStop(1, '#9AA88A');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  // a mottle
  for (let i = 0; i < 900; i++) {
    const h = (n: number) => {
      const t = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
      return t - Math.floor(t);
    };
    c.fillStyle = `rgba(${h(1) > 0.5 ? '40,60,20' : '255,255,230'},${0.03 + 0.04 * h(2)})`;
    c.beginPath();
    c.arc(h(3) * S, h(4) * S, 2 + h(5) * 10, 0, Math.PI * 2);
    c.fill();
  }
  // the veins: a pale midrib and lateral veins running out into each lobe
  c.strokeStyle = 'rgba(250,255,225,0.75)';
  c.lineCap = 'round';
  c.lineWidth = S * 0.018;
  c.beginPath();
  c.moveTo(X(0), Y(0));
  c.lineTo(X(0), Y(0.97));
  c.stroke();
  c.lineWidth = S * 0.007;
  for (let k = 0; k < 5; k++) {
    const u0 = 0.14 + k * 0.17;
    for (const sg of [-1, 1]) {
      c.beginPath();
      c.moveTo(X(0), Y(u0));
      c.quadraticCurveTo(X(sg * leafHalf(u0 + 0.06) * 0.5), Y(u0 + 0.05), X(sg * leafHalf(u0 + 0.09) * 0.92), Y(u0 + 0.1));
      c.stroke();
    }
  }
  c.restore();
  // a darker margin
  c.strokeStyle = 'rgba(30,45,15,0.35)';
  c.lineWidth = S * 0.012;
  c.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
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
  // a straight bole: pull the low trunk onto the axis (colonization wanders), easing back to free above it
  for (let i = 0; i < tree.n; i++) {
    const y = tree.pos[i * 3 + 1];
    const k = smooth((y - TREE.clear * 0.45) / (TREE.clear * 0.9));
    tree.pos[i * 3] *= k;
    tree.pos[i * 3 + 2] *= k;
  }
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
    uCutC: { value: new THREE.Vector2(0, 0) },
    uBarkA: { value: new THREE.Color('#2B2018') },
    uBarkB: { value: new THREE.Color('#6E6152') },
    uLichen: { value: new THREE.Color('#8C9278') },
    BARK: { value: new THREE.Vector3(BARK_LOOK.furrows, BARK_LOOK.plates, BARK_LOOK.wander) },
  };
  const barkMat = stdMat(cin, { color: '#ffffff', roughness: 0.92, env: 0.1, side: THREE.DoubleSide });
  barkMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, bu);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${BARK_VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', BARK_NORMAL)
      .replace('#include <begin_vertex>', BARK_BEGIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${BARK_FRAG_PARS}`).replace('#include <map_fragment>', BARK_FRAG).replace('#include <normal_fragment_maps>', BARK_BUMP);
  };
  barkMat.customProgramCacheKey = () => 'qzD-bark';
  const bark = new THREE.Mesh(g, barkMat);
  bark.frustumCulled = false;
  const treeRoot = new THREE.Group();
  group.add(treeRoot);
  treeRoot.add(bark);
  // ---- the leaves: sprays on the twig tips (and the young twigs just behind them)
  const tips: number[] = [];
  for (let i = 0; i < tree.n; i++) if (tree.nChild[i] === 0 && tree.pos[i * 3 + 1] > TREE.clear) tips.push(i);
  const LN = tips.length * TREE.leavesPerTip;
  const leafG = oakLeaf(TREE.leafSize);
  const leafMat = physMat(cin, { color: '#ffffff', map: leafTexture(), alphaTest: 0.5, roughness: 0.62, specularIntensity: 0.35, env: 0.15, side: THREE.DoubleSide, sheen: 0.25, sheenColor: new THREE.Color('#B8D890') });
  const lu = { uFront: bu.uFront, uLeafK: { value: 0 }, uTime: bu.uTime, uSway: bu.uSway, uSunDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() }, uSunGlow: { value: 0 }, uCrownC: { value: TREE.crownC.clone() }, uCrownR: { value: TREE.crownR.clone() } };
  leafMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lu);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${LEAF_VERT_PARS}`).replace('#include <begin_vertex>', LEAF_BEGIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${LEAF_FRAG_PARS}`).replace('#include <emissivemap_fragment>', LEAF_EMIT);
  };
  leafMat.customProgramCacheKey = () => 'qzD-leaf';
  const leaves = new THREE.InstancedMesh(leafG, leafMat, LN);
  leaves.frustumCulled = false;
  const aLeafS = new Float32Array(LN);
  const aLeafR = new Float32Array(LN);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const greens = ['#44602F', '#4E6A32', '#587238', '#3C562E', '#617538', '#4A6533', '#6B7538'];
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
  treeRoot.add(leaves);
  // ---- the acorn: a glossy nut in its scaly cup (lathe), lying on its side; it splits as it sprouts
  const acorn = new THREE.Group();
  const AC = 1.6; // a show-prop acorn, a little larger than life
  const nutProf: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const y = u * 0.044;
    const r = 0.0172 * Math.pow(Math.sin(Math.PI * 0.5 * Math.min(1, u / 0.62)), 0.75) * (u > 0.62 ? 1 - 0.12 * ((u - 0.62) / 0.38) : 1) + 0.0004;
    nutProf.push(new THREE.Vector2(r * AC, y * AC));
  }
  const nutMat = physMat(cin, { color: '#9A6230', roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.1, env: 0.5, side: THREE.DoubleSide });
  const nutHalf = (side: number) => new THREE.Mesh(new THREE.LatheGeometry(nutProf, 24, side < 0 ? 0 : Math.PI, Math.PI), nutMat);
  const nA = nutHalf(-1);
  const nB = nutHalf(1);
  const cupProf = [
    [0.0, 0.062],
    [0.0035, 0.062],
    [0.004, 0.057],
    [0.0125, 0.0545],
    [0.0185, 0.049],
    [0.0195, 0.043],
    [0.0182, 0.0385],
    [0.0168, 0.0395],
    [0.0172, 0.044],
    [0.0, 0.0475],
  ].map(([r, y]) => new THREE.Vector2(r * AC, y * AC));
  const cupG = new THREE.LatheGeometry(cupProf, 28);
  // the cup's scales: a bumpy jitter on its outside
  {
    const p = cupG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const k = 1 + 0.06 * Math.sin(Math.atan2(z, x) * 14 + y * 900) * Math.sin(y * 1400);
      p.setXYZ(i, x * k, y, z * k);
    }
    cupG.computeVertexNormals();
  }
  const cup = new THREE.Mesh(cupG, stdMat(cin, { color: '#7A6440', roughness: 0.85, side: THREE.DoubleSide }));
  const nut = new THREE.Group();
  nut.add(nA, nB);
  acorn.add(nut, cup);
  // on its side on the velvet: the long axis along x
  acorn.rotation.z = Math.PI / 2 - 0.12;
  acorn.position.set(0.05, 0.0172 * AC + 0.001, 0.02);
  group.add(acorn);
  // its contact shadow on the velvet
  const shCv = document.createElement('canvas');
  shCv.width = shCv.height = 128;
  const shx = shCv.getContext('2d')!;
  const gr = shx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  shx.fillStyle = gr;
  shx.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shCv);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.12 * AC, 0.06 * AC), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, color: '#000000' }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.035, 0.0015, 0.02);
  group.add(shadow);
  // ---- the cutaway: a slice of the trunk that slides out on brass rails (a museum sectional model)
  const capCv = document.createElement('canvas');
  capCv.width = capCv.height = 1024;
  const cc = capCv.getContext('2d')!;
  {
    const g = cc.createRadialGradient(512, 512, 0, 512, 512, 512);
    g.addColorStop(0, '#B4865A');
    g.addColorStop(0.85, '#D2AC7C');
    g.addColorStop(0.93, '#8E6440');
    g.addColorStop(1, '#4A3020');
    cc.fillStyle = g;
    cc.fillRect(0, 0, 1024, 1024);
    // growth rings: late wood dark, early wood pale, a little wobble; medullary rays
    for (let i = 1; i < 34; i++) {
      const rr = (i / 34) * 470;
      cc.strokeStyle = `rgba(96,60,30,${0.35 + 0.25 * hashN(i)})`;
      cc.lineWidth = 3 + hashN(i + 9) * 5;
      cc.beginPath();
      for (let k = 0; k <= 120; k++) {
        const a = (k / 120) * Math.PI * 2;
        const w = 1 + 0.015 * Math.sin(a * 3 + i) + 0.01 * Math.sin(a * 7 + i * 2);
        const x = 512 + Math.cos(a) * rr * w;
        const y = 512 + Math.sin(a) * rr * w;
        if (k === 0) cc.moveTo(x, y);
        else cc.lineTo(x, y);
      }
      cc.stroke();
    }
    cc.strokeStyle = 'rgba(120,80,45,0.25)';
    cc.lineWidth = 2;
    for (let k = 0; k < 40; k++) {
      const a = hashN(k * 3.1) * Math.PI * 2;
      cc.beginPath();
      cc.moveTo(512 + Math.cos(a) * 60, 512 + Math.sin(a) * 60);
      cc.lineTo(512 + Math.cos(a) * 460, 512 + Math.sin(a) * 460);
      cc.stroke();
    }
    // the bark ring round the edge
    cc.strokeStyle = '#2E2016';
    cc.lineWidth = 26;
    cc.beginPath();
    cc.arc(512, 512, 499, 0, Math.PI * 2);
    cc.stroke();
  }
  const capTex = new THREE.CanvasTexture(capCv);
  capTex.colorSpace = THREE.SRGBColorSpace;
  capTex.anisotropy = 8;
  const capMat = stdMat(cin, { map: capTex, roughness: 0.75, env: 0.08 });
  const sideCv = document.createElement('canvas');
  sideCv.width = 1024;
  sideCv.height = 256;
  const sx = sideCv.getContext('2d')!;
  sx.fillStyle = '#3A2A1C';
  sx.fillRect(0, 0, 1024, 256);
  for (let k = 0; k < 260; k++) {
    sx.fillStyle = `rgba(${hashN(k) > 0.5 ? '110,90,65' : '20,14,9'},${0.25 + 0.4 * hashN(k + 1)})`;
    sx.fillRect(hashN(k * 2.3) * 1024, 0, 4 + hashN(k * 5.1) * 18, 256);
  }
  const sideTex = new THREE.CanvasTexture(sideCv);
  sideTex.colorSpace = THREE.SRGBColorSpace;
  sideTex.wrapS = THREE.RepeatWrapping;
  const sideMat = stdMat(cin, { map: sideTex, roughness: 0.95, env: 0.05 });
  const cutGroup = new THREE.Group();
  const slice = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), sideMat);
  slice.add(slab);
  const sTop = new THREE.Mesh(new THREE.CircleGeometry(1, 64), capMat);
  sTop.rotation.x = -Math.PI / 2;
  sTop.position.y = 0.5;
  slice.add(sTop);
  const sBot = new THREE.Mesh(new THREE.CircleGeometry(1, 64), capMat);
  sBot.rotation.x = Math.PI / 2;
  sBot.position.y = -0.5;
  slice.add(sBot);
  cutGroup.add(slice);
  // the trunk's own cut faces above and below the gap, and brass collars round them
  const faceAbove = new THREE.Mesh(new THREE.CircleGeometry(1, 64), capMat);
  faceAbove.rotation.x = Math.PI / 2;
  const faceBelow = new THREE.Mesh(new THREE.CircleGeometry(1, 64), capMat);
  faceBelow.rotation.x = -Math.PI / 2;
  cutGroup.add(faceAbove, faceBelow);
  const brassM = stdMat(cin, { color: QZ.brass, metalness: 1, roughness: 0.3, env: 0.6 });
  const collarA = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 64), brassM);
  collarA.rotation.x = Math.PI / 2;
  const collarB = collarA.clone();
  cutGroup.add(collarA, collarB);
  // the rails it slides on, and the brass pillar that holds the upper trunk while the slice is out
  const rails: THREE.Mesh[] = [];
  for (const sg of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), brassM);
    r.rotation.x = Math.PI / 2;
    r.userData.sg = sg;
    rails.push(r);
    cutGroup.add(r);
  }
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 16), brassM);
  cutGroup.add(pillar);
  cutGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
  });
  treeRoot.add(cutGroup);
  // pipe-model trunk radius at height y (from the nodes on the main stem)
  const stem: { y: number; r: number; x: number; z: number }[] = [];
  {
    let i = 0;
    const seen = new Set<number>();
    // walk from the root up the thickest child
    while (i >= 0 && !seen.has(i)) {
      seen.add(i);
      stem.push({ y: tree.pos[i * 3 + 1], r: tree.r[i], x: tree.pos[i * 3], z: tree.pos[i * 3 + 2] });
      let best = -1;
      let bl = -1;
      for (let j = 0; j < tree.n; j++) if (tree.parent[j] === i && tree.leaves[j] > bl) ((bl = tree.leaves[j]), (best = j));
      i = best;
      if (stem.length > 400) break;
    }
  }
  /** the main stem's local centre (x, z) at height y */
  const stemAt = (y: number) => {
    let best = stem[0];
    for (const st of stem) if (Math.abs(st.y - y) < Math.abs(best.y - y)) best = st;
    return new THREE.Vector2(best.x, best.z);
  };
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
    stemAt,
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
      return treeRoot.localToWorld(new THREE.Vector3().fromArray(tree.pos, i * 3));
    },
    update(o) {
      bu.uScaleR.value = 0.08 + 0.92 * smooth(o.thick ?? o.grow);
      bu.uTime.value = o.t;
      bu.uSway.value = o.sway ?? 1;
      lu.uLeafK.value = clamp01(o.leaf ?? 1);
      if (o.sunDir) lu.uSunDir.value.copy(o.sunDir).normalize();
      lu.uSunGlow.value = o.sunGlow ?? 0;
      leaves.visible = (o.leaf ?? 1) > 0.001;
      bark.visible = o.grow > 0.0005;
      // the acorn: whole, then its two halves fall open and the cup tips off
      const a = clamp01(o.acorn ?? 0);
      nA.rotation.set(-a * 0.5, 0, 0);
      nB.rotation.set(a * 0.5, 0, 0);
      cup.position.set(0, a * 0.01, 0);
      cup.rotation.set(0, 0, -a * 0.9);
      acorn.position.x = 0.05 + a * 0.02;
      shadow.visible = true;
      // the time-lapse: the whole tree scales up from a sapling while its front reaches the new twigs
      const g = clamp01(o.grow);
      const sc = o.scaleGrow === false ? 1 : 0.04 + 0.96 * g;
      treeRoot.scale.setScalar(sc);
      bu.uFront.value = (0.42 + 0.58 * g) * (tree.maxS + 0.6) * (g > 0.0005 ? 1 : 0);
      // the cutaway: the gap opens, the slice slides out toward the audience on its rails
      const cut = o.cut;
      const open = cut ? clamp01(cut.open) : 0;
      const slide = cut ? clamp01(cut.slide ?? open) : 0;
      const r = trunkR(cut?.y ?? 1) * bu.uScaleR.value;
      const cc = stemAt(cut?.y ?? 1);
      bu.uCut.value.set(cut?.y ?? 0, (cut?.h ?? 0) / 2, open > 0.5 ? 1 : 0, r);
      bu.uCutC.value.copy(cc);
      cutGroup.visible = open > 0.5 && !!cut;
      if (cutGroup.visible && cut) {
        const out = (cut.out ?? 0.75) * slide;
        slab.scale.set(r, cut.h * 0.98, r);
        sTop.scale.set(r, r, 1);
        sBot.scale.set(r, r, 1);
        sTop.position.y = (cut.h * 0.98) / 2;
        sBot.position.y = -(cut.h * 0.98) / 2;
        slice.position.set(cc.x, cut.y, cc.y + out);
        const yA = cut.y + cut.h / 2;
        const yB = cut.y - cut.h / 2;
        faceAbove.position.set(cc.x, yA - 0.002, cc.y);
        faceBelow.position.set(cc.x, yB + 0.002, cc.y);
        faceAbove.scale.set(r, r, 1);
        faceBelow.scale.set(r, r, 1);
        collarA.position.set(cc.x, yA, cc.y);
        collarB.position.set(cc.x, yB, cc.y);
        collarA.scale.set(r * 1.02, r * 1.02, 1);
        collarB.scale.set(r * 1.02, r * 1.02, 1);
        for (const rl of rails) {
          const sg = rl.userData.sg as number;
          rl.position.set(cc.x + sg * r * 0.55, yB + 0.012, cc.y + out / 2 + 0.02);
          rl.scale.set(1, out + r * 0.4, 1);
        }
        pillar.position.set(cc.x, cut.y, cc.y);
        pillar.scale.set(1, cut.h, 1);
        pillar.visible = slide > 0.3;
      }
    },
  };
  return hero;
}

/** a tree-shaped growth timeline: slow start (the sprout), a surge, and easing out as it fills the crown */
export function growCurve(u: number) {
  const x = clamp01(u);
  // the sprout, a sapling by "seed", then the surge into the full crown
  return Math.pow(x, 1.7);
}

void QZ;
