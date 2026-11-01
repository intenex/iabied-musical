import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, hexRGB } from '../../../heroes/wd-print.ts';
import { LITHO, lithoMaterial, lithoHull, type LithoOpts } from './v3-litho.ts';

/**
 * V3's PLATE FIGURES (builder C): every figure modelled in 3D from code and
 * printed through the chromolithograph look (v3-litho.ts). Each builder
 * returns { group, mats } (mats: every material whose uPrint / uGhost the
 * section animates) plus its own pose function. Sizes are plate units (the
 * landscape sheet is 16 × 9).
 *
 *   grassBlade()           Fig. 1: a blade of grass, its midrib folded, veins along it
 *   algaCell()             Fig. 2: Chlamydomonas-like: wall, cup chloroplast, pyrenoid, nucleus, eyespot, two
 *                          beating flagella; Alga.pose(t, divide 0..2) splits 1 → 2 → 4
 *   ribosome()             Fig. 3: two lumpy subunits, the RNA strand read through them, the protein chain
 *                          ticking out of the top (Ribosome.pose(t, n) with n = amino acids added)
 *   machineGeo(o)          a radiolarian-like lattice (a hexagonal geodesic shell, an inner shell, barbed
 *                          spines, atoms coloured C/H/O/N); o.regular 0..1 from a lumpy first tool to the
 *                          crystalline diamond machine (Fig. 5's generations, Fig. 6, the swarm)
 *   birdWing() planeWing() Fig. 7: a swallow's wing (callback to the view's birds) and an airliner's
 *   coilTorus()            Fig. 8: a twisted torus of plasma inside fifty modular coils, each a different
 *                          non-planar loop (shapes no one would draw by hand)
 */

export type Mats = THREE.ShaderMaterial[];
export interface Fig {
  group: THREE.Group;
  mats: Mats;
}

const tint = (hex: string) => hexRGB(hex);

/** a geometry ready to merge: non-indexed, transformed, no uv, with a per-vertex aTint */
function prep(g: THREE.BufferGeometry, col: [number, number, number], m?: THREE.Matrix4) {
  let geo = g.index ? g.toNonIndexed() : g;
  if (m) geo.applyMatrix4(m);
  geo.deleteAttribute('uv');
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const n = geo.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(col, i * 3);
  geo.setAttribute('aTint', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** a mesh plus its reserve line (an inverted hull) */
export function figMesh(geo: THREE.BufferGeometry, o: LithoOpts, hull: { width?: number; edge?: string } | false = {}) {
  const mat = lithoMaterial(o);
  const mesh = new THREE.Mesh(geo, mat);
  const mats: Mats = [mat];
  if (hull) {
    const hm = lithoHull({ width: hull.width ?? 1.5, edge: hull.edge ?? o.edge, flat: o.flat, plateZ: o.plateZ, seed: o.seed });
    const h = new THREE.Mesh(geo, hm);
    h.renderOrder = -1;
    mesh.add(h);
    mats.push(hm);
  }
  return { mesh, mats };
}

/** an instanced mesh plus its instanced hull (sharing one instanceMatrix) */
export function figInstanced(geo: THREE.BufferGeometry, n: number, o: LithoOpts, hull: { width?: number; edge?: string } | false = {}) {
  const mat = lithoMaterial({ ...o, inst: true });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4);
  for (let i = 0; i < n; i++) inst.setXYZW(i, 1, 0, i * 0.37, 0);
  geo.setAttribute('aInst', inst);
  mesh.frustumCulled = false;
  const mats: Mats = [mat];
  let hullMesh: THREE.InstancedMesh | null = null;
  if (hull) {
    const hm = lithoHull({ width: hull.width ?? 1.3, edge: hull.edge ?? o.edge, flat: o.flat, plateZ: o.plateZ, inst: true, seed: o.seed });
    hullMesh = new THREE.InstancedMesh(geo, hm, n);
    hullMesh.instanceMatrix = mesh.instanceMatrix;
    hullMesh.frustumCulled = false;
    hullMesh.renderOrder = -1;
    mesh.add(hullMesh);
    mats.push(hm);
  }
  return { mesh, mats, inst, hullMesh };
}

// ───────────────────────────────────────────────────────────── a strip with a folded midrib (grass, feathers)

/**
 * A long blade with a V-folded midrib, lying along +y from (0,0) to (0,len): width(u) (u 0..1 along it),
 * bend (x offset by u), the fold's depth, a twist. Local x runs across the blade (the veins' axis).
 */
function bladeGeo(o: { len: number; width: (u: number) => number; bend?: (u: number) => number; fold?: number; twist?: number; n?: number; across?: number }) {
  const n = o.n ?? 48;
  const A = o.across ?? 4; // half-steps across each side
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = A * 2 + 1;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const w = o.width(u);
    const bx = o.bend ? o.bend(u) : 0;
    const tw = (o.twist ?? 0) * u;
    for (let j = 0; j < cols; j++) {
      const s = (j - A) / A; // -1..1 across
      const x = s * w;
      // the fold: the midrib stands proud, the edges fall back
      const z = (1 - Math.abs(s)) * w * (o.fold ?? 0.35);
      const cx = Math.cos(tw) * x - Math.sin(tw) * z;
      const cz = Math.sin(tw) * x + Math.cos(tw) * z;
      pos.push(bx + cx, u * o.len, cz);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ───────────────────────────────────────────────────────────── Fig. 1 · the blade of grass

export function grassBlade(len = 6.4): Fig {
  const group = new THREE.Group();
  const geo = bladeGeo({
    len,
    width: (u) => 0.26 * Math.pow(1 - u, 0.65) * (0.75 + 0.25 * Math.sin(Math.min(1, u * 6) * 1.57)) + 0.004,
    bend: (u) => 0.55 * u * u,
    fold: 0.55,
    twist: 0.5,
    n: 64,
    across: 5,
  });
  const { mesh, mats } = figMesh(geo, { s1: LITHO.green, s2: LITHO.greenMid, s3: LITHO.greenDeep, lines: 0.55, linesK: 9, seed: 11, edge: '#E9EFD2' }, { width: 1.6 });
  mesh.position.y = -len / 2;
  group.add(mesh);
  return { group, mats };
}

/**
 * Fig. 1 as a whole specimen (sweep 7: the lone blade on the black stone read as a green stripe on black for the 2.5 s
 * of the cut and the pull back): the hero blade in front with a dew drop on its midrib catching the light, four
 * companion blades behind it (deeper stones, so they recede), and its foot in a clod of earth with fine pale roots,
 * as a botanist draws a plant lifted with its soil. Base at the group's origin, the blade along +y. TUFT holds the
 * companions (length share, lean, base x, turn) and the clod's and the roots' sizes; every part stays inside the
 * hero's column (9:16's grass column is narrow: labels and Fig. 7 sit right of it) and above the stone's lower edge.
 */
export const TUFT = {
  /** companions: length (share of the hero's), lean (bend at the tip, local units, + right), base x, turn (rad) */
  blades: [
    { len: 0.62, lean: 0.62, x: 0.05, turn: -0.05, seed: 12 },
    { len: 0.46, lean: -0.12, x: -0.05, turn: 0.1, seed: 13 },
    { len: 0.36, lean: 0.9, x: 0.08, turn: -0.16, seed: 14 },
    { len: 0.27, lean: 0.25, x: -0.02, turn: 0.04, seed: 15 },
  ],
  /** the hero sits this far in front of the companions (local z) */
  heroZ: 0.2,
  /** the clod: half-width, height above / below the base, and the roots' reach below its foot (local units) */
  clod: { w: 0.33, up: 0.12, down: 0.15 },
  roots: { n: 11, reach: 0.25 },
  /** the dew drop: where along the hero (0..1), its radius (local) */
  drop: { u: 0.5, r: 0.07 },
  /** 9:16: the companions' lean, turn and base x scaled by this. The upright plate's grass column is narrow (x -4.14 to
   *  -3.1, Fig. 6's and Fig. 7's captions start right of it): at full spread the shortest blade leaned across DIAMOND-HARD
   *  and the C/H/O/N legend and the left one past the plate's edge onto the margin (sweep 7, window 3) */
  portSpread: 0.17,
};

export function grassTuft(len = 6.4, spread = 1): Fig {
  const group = new THREE.Group();
  const mats: Mats = [];
  const width = (u: number) => 0.26 * Math.pow(1 - u, 0.65) * (0.75 + 0.25 * Math.sin(Math.min(1, u * 6) * 1.57)) + 0.004;
  const heroBend = (u: number) => 0.55 * u * u;
  const FOLD = 0.55;
  const TWIST = 0.5;
  // the hero (first child: v3.ts places the figure by it)
  const hero = figMesh(bladeGeo({ len, width, bend: heroBend, fold: FOLD, twist: TWIST, n: 64, across: 5 }), { s1: LITHO.green, s2: LITHO.greenMid, s3: LITHO.greenDeep, lines: 0.55, linesK: 9, seed: 11, edge: '#E9EFD2' }, { width: 1.6 });
  hero.mesh.position.z = TUFT.heroZ;
  group.add(hero.mesh);
  mats.push(...hero.mats);
  // the companions, behind, in deeper stones
  for (const b of TUFT.blades) {
    const L = len * b.len;
    const f = figMesh(
      bladeGeo({ len: L, width: (u) => width(u) * 0.92, bend: (u) => b.lean * spread * u * u, fold: 0.4, twist: 0.3, n: 40, across: 4 }),
      { s1: '#86AB5C', s2: LITHO.greenMid, s3: LITHO.greenDeep, lines: 0.5, linesK: 9, seed: b.seed, toneBias: -0.12, edge: '#DCE6C4' },
      { width: 1.3 },
    );
    f.mesh.position.set(b.x * spread, 0, 0.02);
    f.mesh.rotation.z = b.turn * spread;
    group.add(f.mesh);
    mats.push(...f.mats);
  }
  // the clod of earth round the foot: a lumpy, flattened ball in umber and sepia, the blades rising out of it
  const C = TUFT.clod;
  const R = rng(161);
  const clodGeo = new THREE.IcosahedronGeometry(1, 3);
  const pa = clodGeo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const n = 1 + 0.16 * Math.sin(v.x * 7.1 + 1.3) * Math.cos(v.y * 5.3) + 0.1 * Math.sin(v.z * 9.7 + v.x * 3.1);
    v.multiplyScalar(n);
    pa.setXYZ(i, v.x * C.w, (v.y > 0 ? v.y * C.up : v.y * C.down), v.z * C.w * 0.5 + 0.06);
  }
  clodGeo.computeVertexNormals();
  const clod = figMesh(clodGeo, { s1: '#C9A47A', s2: LITHO.sepia, s3: LITHO.umber, seed: 162, edge: '#E8D8BC' }, { width: 1.2, edge: '#E8D8BC' });
  group.add(clod.mesh);
  mats.push(...clod.mats);
  // the roots: fine pale strands out of the clod's underside, wandering down and out
  for (let k = 0; k < TUFT.roots.n; k++) {
    const a = (k / (TUFT.roots.n - 1) - 0.5) * 2; // -1..1 across the clod
    const reach = TUFT.roots.reach * (0.65 + 0.35 * R());
    const wig = (R() - 0.5) * 0.12;
    const spread = a * 0.12;
    const geo = bladeGeo({ len: reach, width: (u) => 0.011 * (1 - u) + 0.003, bend: (u) => spread * u + wig * Math.sin(u * 5.5 + k), fold: 0.2, n: 16, across: 1 });
    const f = figMesh(geo, { s1: '#F1E3C9', s2: LITHO.ochre, s3: LITHO.sepia, seed: 170 + k, edge: '#F4EAD6' }, false);
    f.mesh.rotation.z = Math.PI + a * 0.35;
    f.mesh.position.set(a * C.w * 0.7, -C.down * 0.55, 0.05);
    group.add(f.mesh);
    mats.push(...f.mats);
  }
  // the dew drop: a glassy bead resting on the hero's midrib (centre one radius off its surface, a little squashed)
  const D = TUFT.drop;
  const u = D.u;
  const tw = TWIST * u;
  const zm = width(u) * FOLD;
  const mid = new THREE.Vector3(heroBend(u) - Math.sin(tw) * zm, u * len, Math.cos(tw) * zm + TUFT.heroZ);
  const nrm = new THREE.Vector3(-Math.sin(tw), 0, Math.cos(tw));
  const drop = figMesh(new THREE.SphereGeometry(D.r, 28, 20), { s1: '#F4F8F0', s2: LITHO.iceMid, s3: LITHO.iceDeep, rim: 0.85, seed: 181, edge: '#F6FAF2' }, { width: 0.9, edge: '#F6FAF2' });
  drop.mesh.scale.set(1, 1.18, 0.8);
  drop.mesh.position.copy(mid).addScaledVector(nrm, D.r * 0.78);
  group.add(drop.mesh);
  mats.push(...drop.mats);
  return { group, mats };
}

// ───────────────────────────────────────────────────────────── Fig. 2 · the algae cell

/** the algae's division: the gap the daughters ease to after each split (cell units: x after the first, y after the
 * second), and how far the lower pair turn (radians from upright: their flagella sweep out to the sides) */
const ALGA_GAP = { x: 0.43, y: 0.3 };
const ALGA_TURN = Math.PI * 0.62;

export class Alga implements Fig {
  group = new THREE.Group();
  mats: Mats = [];
  cells: THREE.Group[] = [];
  private flag: THREE.ShaderMaterial[] = [];
  constructor() {
    const R = 0.62;
    const proto = new THREE.Group();
    // the cytoplasm: the wall's far side, pale green (drawn first)
    const body = new THREE.SphereGeometry(R, 48, 32);
    body.scale(1, 1.22, 1);
    const cyto = figMesh(body, { s1: '#DDEAC4', s2: LITHO.green, s3: LITHO.greenMid, toneBias: 0.15, seed: 21 }, false);
    (cyto.mesh.material as THREE.ShaderMaterial).side = THREE.BackSide;
    cyto.mesh.renderOrder = 0;
    proto.add(cyto.mesh);
    this.mats.push(...cyto.mats);
    // the cup-shaped chloroplast filling the lower two-thirds
    const cup = new THREE.SphereGeometry(R * 0.86, 48, 24, 0, Math.PI * 2, Math.PI * 0.33, Math.PI * 0.67);
    cup.scale(1, 1.2, 1);
    const cp = figMesh(cup, { s1: LITHO.green, s2: LITHO.greenMid, s3: LITHO.greenDeep, seed: 22, lines: 0.35, linesK: 14 }, { width: 1.0, edge: '#D6E6B0' });
    (cp.mesh.material as THREE.ShaderMaterial).side = THREE.DoubleSide;
    cp.mesh.renderOrder = 1;
    proto.add(cp.mesh);
    this.mats.push(...cp.mats);
    // pyrenoid (the starch centre at the cup's base), nucleus, eyespot, two vacuoles
    const ball = (r: number, x: number, y: number, z: number, o: LithoOpts, hullW = 1.0) => {
      const f = figMesh(new THREE.SphereGeometry(r, 28, 20), o, { width: hullW });
      f.mesh.position.set(x, y, z);
      f.mesh.renderOrder = 2;
      proto.add(f.mesh);
      this.mats.push(...f.mats);
      return f.mesh;
    };
    ball(0.17, 0, -0.42, 0.12, { s1: '#F2E8C8', s2: LITHO.ochre, s3: LITHO.sepia, seed: 23 });
    ball(0.2, 0.02, 0.12, 0.3, { s1: '#EED9C8', s2: LITHO.rose, s3: LITHO.roseDeep, seed: 24 });
    ball(0.07, 0.04, 0.14, 0.48, { s1: LITHO.roseDeep, s2: LITHO.umber, s3: LITHO.key, seed: 25 }, 0.6);
    const eye = ball(0.075, -0.47, 0.28, 0.25, { s1: '#F2A27E', s2: LITHO.vermilion, s3: '#7A2A18', seed: 26 }, 0.7);
    eye.scale.set(1, 1.4, 0.5);
    ball(0.06, -0.14, 0.6, 0.3, { s1: '#EAF2F4', s2: LITHO.iceMid, s3: LITHO.iceDeep, seed: 27, rim: 0.6 }, 0.6);
    ball(0.06, 0.15, 0.6, 0.3, { s1: '#EAF2F4', s2: LITHO.iceMid, s3: LITHO.iceDeep, seed: 28, rim: 0.6 }, 0.6);
    // the wall: drawn as a bright rim (the front surface, its face cut away so the inside shows)
    const wall = figMesh(body, { s1: '#F4F7E6', s2: '#C9DDA4', s3: LITHO.greenMid, rim: 1, seed: 29, edge: '#F2F6E2' }, { width: 1.8, edge: '#F2F6E2' });
    (wall.mesh.material as THREE.ShaderMaterial).uniforms.uAlpha.value = 1;
    (wall.mesh.material as THREE.ShaderMaterial).defines = { RIM_ONLY: 1 };
    patchRimOnly(wall.mesh.material as THREE.ShaderMaterial);
    wall.mesh.renderOrder = 3;
    proto.add(wall.mesh);
    this.mats.push(...wall.mats);
    // the papilla at the front and two flagella (they beat: uWave)
    const flagGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((u) => new THREE.Vector3(Math.sin(u * 2.4) * 0.12 * u, u * 1.35, 0))), 40, 0.022, 6, false);
    for (const side of [-1, 1]) {
      const f = figMesh(flagGeo, { s1: '#F2EEDC', s2: LITHO.iceMid, s3: LITHO.iceDeep, seed: 30 + side, rim: 0.4 }, { width: 0.8 });
      f.mesh.position.set(side * 0.05, R * 1.18, 0.05);
      f.mesh.rotation.z = -side * 0.62;
      f.mesh.scale.x = side;
      f.mesh.renderOrder = 2;
      proto.add(f.mesh);
      this.mats.push(...f.mats);
      this.flag.push(...(f.mats as THREE.ShaderMaterial[]));
    }
    // four cells (the mother and her daughters): clones share geometry and materials
    for (let k = 0; k < 4; k++) {
      const c = k === 0 ? proto : proto.clone();
      this.cells.push(c);
      this.group.add(c);
    }
  }
  /** t = time (the flagella's beat), divide 0..2 (1 → 2 cells → 4) */
  pose(t: number, divide: number) {
    for (const m of this.flag) m.uniforms.uWave.value.set(0.16, 4.2, 9, t);
    const d1 = Math.min(1, Math.max(0, divide));
    const d2 = Math.min(1, Math.max(0, divide - 1));
    const e = (u: number) => u * u * (3 - 2 * u);
    // Each daughter grows out of its mother's side, its wall just touching hers, and the two ease apart (sweep 7: the
    // daughters were born inside the mother and slid out through her, wall through wall, and the lower pair's flagella
    // pointed up through the upper cells). The first daughter buds from the right side; the second split buds a
    // daughter from each one's underside, turned so her flagella sweep out sideways, clear of the cells above and of
    // the figure's label below. Half-widths and half-heights carry a little margin for the tilt and the sway.
    const s = 1 - 0.22 * e(d1) - 0.14 * e(d2);
    const R = 0.62;
    const s1 = s * e(d1);
    const s2 = s * e(d2);
    const g1 = e(d1) * ALGA_GAP.x;
    const g2 = e(d2) * ALGA_GAP.y;
    const xL = -(R * 1.04 * s1 + g1 / 2);
    const xR = R * 1.04 * s + g1 / 2;
    const yTop = R * 1.05 * s2 + g2 / 2;
    const yBot = -(R * 1.24 * s + g2 / 2);
    const tilt = 0.12 * e(d1) + 0.14 * Math.sin(Math.PI * d1);
    const P: [number, number, number, number][] = [
      // x, y, scale, turn
      [xL, yTop, s, tilt],
      [xR, yTop, s1, -tilt],
      [xL, yBot, s2, ALGA_TURN],
      [xR, yBot, s2, -ALGA_TURN],
    ];
    this.cells.forEach((c, k) => {
      const [x, y, sc, turn] = P[k];
      c.visible = k === 0 || (k === 1 ? d1 > 0.02 : d2 > 0.02);
      c.position.set(x, y, 0);
      c.scale.setScalar(Math.max(1e-3, sc));
      c.rotation.z = turn + Math.sin(t * 0.7 + k) * 0.04;
    });
  }
}

/** the wall's front face drawn only near the silhouette (a cell drawn as a bright wall over its contents) */
function patchRimOnly(m: THREE.ShaderMaterial) {
  m.fragmentShader = m.fragmentShader.replace('float facing = clamp(N.z, 0.0, 1.0);', 'float facing = clamp(N.z, 0.0, 1.0);\n#ifdef RIM_ONLY\n  if(facing > 0.42) discard;\n#endif');
  m.needsUpdate = true;
}

// ───────────────────────────────────────────────────────────── Fig. 3 · the ribosome

function lumpy(r: number, detail: number, seed: number, amp = 0.18) {
  // welded first, so the normals are smooth (an icosphere arrives unwelded: flat facets)
  const base = new THREE.IcosahedronGeometry(r, detail);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const g = mergeVertices(base, 1e-4);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  const R = rng(seed);
  // a few broad, low swells (soft lobes, as a ribosome is drawn), then a fine grain of bumps
  const waves = Array.from({ length: 6 }, () => ({ d: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), f: 1.2 + R() * 1.6, ph: R() * 6.28, a: (0.5 + R()) * amp }));
  const bumps = Array.from({ length: 5 }, () => ({ d: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), f: 6 + R() * 4, ph: R() * 6.28 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let k = 1;
    for (const w of waves) k += Math.sin(n.dot(w.d) * w.f * 2 + w.ph) * w.a * 0.3;
    for (const b of bumps) k += Math.sin(n.dot(b.d) * b.f * 2 + b.ph) * 0.012;
    v.copy(n).multiplyScalar(r * k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** the ribosome: the RNA strand read through it, one codon (three letters) per amino acid */
export class Ribosome implements Fig {
  group = new THREE.Group();
  mats: Mats = [];
  /** the amino acids: instanced beads along the chain's path */
  private chain: THREE.InstancedMesh;
  private chainHull: THREE.InstancedMesh | null;
  private rna: THREE.InstancedMesh;
  private rnaHull: THREE.InstancedMesh | null;
  private path: THREE.Vector3[] = [];
  static MAX = 72;
  static RNA = 54;
  /** how far the RNA strand is drawn either side of the ribosome (local units) */
  static RNA_HALF = 1.6;
  /** where the chain leaves the large subunit, and the strand's line (local) */
  exit = new THREE.Vector3(0.28, 0.78, 0.2);
  rnaY = -0.42;
  constructor() {
    const big = figMesh(lumpy(0.82, 5, 31, 0.22).scale(1.12, 0.86, 0.9), { s1: '#F2D3BF', s2: LITHO.rose, s3: LITHO.roseDeep, seed: 31, edge: '#F6E2D2' }, { width: 1.6 });
    big.mesh.position.set(0, 0.22, 0);
    const small = figMesh(lumpy(0.55, 5, 37, 0.2).scale(1.25, 0.72, 0.9), { s1: '#E6EEF0', s2: LITHO.iceMid, s3: LITHO.iceDeep, seed: 37, edge: '#EEF4F4' }, { width: 1.6 });
    small.mesh.position.set(-0.05, -0.72, 0.18);
    this.group.add(big.mesh, small.mesh);
    this.mats.push(...big.mats, ...small.mats);
    // the RNA strand: beads of four letters
    const rb = figInstanced(new THREE.IcosahedronGeometry(0.075, 2), Ribosome.RNA, { s1: '#F1EBDA', s2: LITHO.ochre, s3: LITHO.sepia, tint: 0.85, seed: 41 }, { width: 0.9 });
    this.rna = rb.mesh;
    this.rnaHull = rb.hullMesh;
    const letters = [LITHO.ochre, LITHO.blue, LITHO.vermilion, LITHO.green].map((h) => new THREE.Color().setRGB(...tint(h)));
    const R = rng(43);
    for (let i = 0; i < Ribosome.RNA; i++) this.rna.setColorAt(i, letters[Math.floor(R() * 4)]);
    this.rna.renderOrder = 4;
    this.group.add(this.rna);
    this.mats.push(...rb.mats);
    // the chain: twenty kinds of amino acid, printed in six stones
    const cb = figInstanced(new THREE.IcosahedronGeometry(0.105, 2), Ribosome.MAX, { s1: '#F4EAD6', s2: LITHO.ochre, s3: LITHO.sepia, tint: 0.85, seed: 47 }, { width: 1.1 });
    this.chain = cb.mesh;
    this.chainHull = cb.hullMesh;
    const acids = [LITHO.vermilion, LITHO.ochre, LITHO.green, LITHO.blue, LITHO.rose, '#C9A0D0'].map((h) => new THREE.Color().setRGB(...tint(h)));
    for (let i = 0; i < Ribosome.MAX; i++) this.chain.setColorAt(i, acids[Math.floor(rng(i * 13 + 5)() * acids.length)]);
    this.group.add(this.chain);
    this.mats.push(...cb.mats);
    // the chain's path out of the exit: up, then folding back and forth as a protein does
    // a short stalk up out of the exit, then it folds into a compact ball (a protein folds as it is made)
    const P = rng(53);
    let p = this.exit.clone();
    let dir = new THREE.Vector3(0.3, 1, 0).normalize();
    const ball = this.exit.clone().add(new THREE.Vector3(0.45, 1.05, 0));
    for (let i = 0; i < Ribosome.MAX + 4; i++) {
      this.path.push(p.clone());
      const wander = new THREE.Vector3(Math.sin(i * 0.9) + (P() - 0.5) * 1.4, Math.cos(i * 0.7) + (P() - 0.5) * 1.4, (P() - 0.5) * 1.2).normalize();
      const home = ball.clone().sub(p);
      const pull = i < 4 ? 0 : Math.min(1, Math.max(0, (home.length() - 0.35) / 0.4));
      const want = i < 4 ? new THREE.Vector3(0.3, 1, 0).normalize() : wander.lerp(home.normalize(), pull).normalize();
      dir.lerp(want, 0.5).normalize();
      p = p.clone().addScaledVector(dir, 0.19);
    }
    // the instance colours for the hulls are unused; the hulls share the matrices
    if (this.rnaHull) this.rnaHull.instanceMatrix = this.rna.instanceMatrix;
    if (this.chainHull) this.chainHull.instanceMatrix = this.chain.instanceMatrix;
  }
  /** n = amino acids added (float: the fraction is the tick in progress), t = time (a small breathing) */
  pose(t: number, n: number) {
    const m = new THREE.Matrix4();
    const whole = Math.floor(n);
    const f = n - whole;
    // the tick: each new acid pops out of the exit and the chain is pushed along by one place
    const tick = f < 0.35 ? 1 - Math.pow(1 - f / 0.35, 3) : 1;
    const shown = Math.min(Ribosome.MAX, whole + 1);
    for (let i = 0; i < Ribosome.MAX; i++) {
      if (i >= shown) {
        m.makeScale(0, 0, 0);
        this.chain.setMatrixAt(i, m);
        continue;
      }
      // bead i is the i-th newest: it sits at path place (i - 1 + tick) (the newest grows in at the exit)
      const s = Math.max(0, i - 1 + tick);
      const a = Math.floor(s);
      const u = s - a;
      const pos = this.path[Math.min(this.path.length - 1, a)].clone().lerp(this.path[Math.min(this.path.length - 1, a + 1)], u);
      const sc = i === 0 ? tick : 1;
      m.compose(pos, new THREE.Quaternion(), new THREE.Vector3(sc, sc, sc));
      this.chain.setMatrixAt(i, m);
      // keep each acid's colour as it moves out
      this.chain.setColorAt(i, colourOf(whole - i));
    }
    this.chain.instanceMatrix.needsUpdate = true;
    if (this.chain.instanceColor) this.chain.instanceColor.needsUpdate = true;
    // the RNA strand slides through by one codon (3 letters) per acid, in the same tick
    const shift = (whole + tick) * 3 * 0.15;
    for (let i = 0; i < Ribosome.RNA; i++) {
      let x = 2.6 - i * 0.15 - (shift % (Ribosome.RNA * 0.15));
      if (x < -5.5) x += Ribosome.RNA * 0.15;
      const y = this.rnaY + Math.sin(x * 2.2 + 0.6) * 0.06;
      // the strand is drawn only near the ribosome (it tapers off at RNA_HALF, as a figure's detail does)
      const vis = Math.max(0, Math.min(1, (Ribosome.RNA_HALF - Math.abs(x)) / 0.35));
      m.compose(new THREE.Vector3(x, y, 0.35), new THREE.Quaternion(), new THREE.Vector3(vis, vis, vis));
      this.rna.setMatrixAt(i, m);
    }
    this.rna.instanceMatrix.needsUpdate = true;
    this.group.rotation.z = Math.sin(t * 0.6) * 0.015;
  }
}

const ACIDS = [LITHO.vermilion, LITHO.ochre, LITHO.green, LITHO.blue, LITHO.rose, '#C9A0D0'].map((h) => new THREE.Color().setRGB(...tint(h)));
function colourOf(k: number) {
  return ACIDS[Math.floor(rng(Math.max(0, k) * 13 + 5)() * ACIDS.length)];
}

// ───────────────────────────────────────────────────────────── the lattice machines (Figs. 5, 6, the swarm)

export interface MachineOpts {
  /** 0 = a lumpy first tool … 1 = the crystalline diamond machine */
  regular: number;
  /** the shell's subdivision (2 = 320 cells: Fig. 6; 1 = 80: the swarm) */
  detail?: number;
  seed?: number;
  /** atoms coloured by element (C, H, O, N) */
  atoms?: boolean;
  spines?: boolean;
}

const ELEMENT = { C: LITHO.ice, H: LITHO.paper, O: LITHO.vermilion, N: LITHO.blue };

/** the radiolarian-like lattice as one merged geometry (with aTint: C/H/O/N on the atoms) */
export function machineGeo(o: MachineOpts) {
  const R = rng(o.seed ?? 7);
  const reg = o.regular;
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const strut = (a: THREE.Vector3, b: THREE.Vector3, r: number, col: [number, number, number], seg = 5) => {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-4) return;
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1));
    parts.push(prep(g, col, m));
  };
  const atom = (p: THREE.Vector3, r: number, col: [number, number, number]) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    parts.push(prep(g, col, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
  };
  const C = tint(ELEMENT.C);
  const pick = (): [number, number, number] => {
    if (!o.atoms) return C;
    const x = R();
    return x < 0.68 ? C : x < 0.8 ? tint(ELEMENT.H) : x < 0.9 ? tint(ELEMENT.O) : tint(ELEMENT.N);
  };
  /** a dual (hexagonal) geodesic shell of radius r */
  const shell = (r: number, detail: number, thick: number, atoms: boolean) => {
    const ico = new THREE.IcosahedronGeometry(1, detail);
    const p = ico.getAttribute('position');
    const key = (v: THREE.Vector3) => `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
    const faces: THREE.Vector3[] = [];
    const edgeFaces = new Map<string, number[]>();
    for (let f = 0; f < p.count / 3; f++) {
      const a = new THREE.Vector3().fromBufferAttribute(p, f * 3);
      const b = new THREE.Vector3().fromBufferAttribute(p, f * 3 + 1);
      const c = new THREE.Vector3().fromBufferAttribute(p, f * 3 + 2);
      faces.push(a.clone().add(b).add(c).normalize());
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const k = [key(u), key(v)].sort().join('|');
        const l = edgeFaces.get(k) ?? [];
        l.push(f);
        edgeFaces.set(k, l);
      }
    }
    // irregular tools: nodes pushed off the sphere, some struts missing, uneven thickness
    const nodes = faces.map((n, i) => {
      const j = (1 - reg) * 0.32;
      const w = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(j * 0.6);
      const rr = r * (1 + (R() - 0.5) * j);
      return n.clone().add(w).normalize().multiplyScalar(rr);
    });
    for (const fs of edgeFaces.values()) {
      if (fs.length !== 2) continue;
      if (R() < (1 - reg) * 0.4) continue;
      strut(nodes[fs[0]], nodes[fs[1]], thick * (1 + (R() - 0.5) * (1 - reg) * 1.2), C, reg > 0.7 ? 6 : 5);
    }
    if (atoms) nodes.forEach((n) => atom(n, thick * (reg > 0.5 ? 2.0 : 1.6), pick()));
    return nodes;
  };
  const detail = o.detail ?? 2;
  shell(1, detail, 0.022, true);
  if (reg > 0.3) shell(0.52, Math.max(0, detail - 1), 0.02, reg > 0.6);
  // the core
  const core = new THREE.IcosahedronGeometry(0.24 + (1 - reg) * 0.12, reg > 0.6 ? 1 : 2);
  if (reg < 0.6) {
    const p = core.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      v.multiplyScalar(1 + Math.sin(v.x * 9 + v.y * 7) * 0.25 * (1 - reg));
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  parts.push(prep(core, tint(LITHO.blue)));
  // barbed spines from the twelve pentagons (the crystalline ones only)
  if ((o.spines ?? true) && reg > 0.45) {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const p = ico.getAttribute('position');
    const seen = new Set<string>();
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize();
      const k = v.toArray().map((x) => x.toFixed(3)).join(',');
      if (seen.has(k)) continue;
      seen.add(k);
      const len = 0.55 + 0.35 * reg;
      const g = new THREE.ConeGeometry(0.035, len, 6, 1, true);
      const m = new THREE.Matrix4().compose(v.clone().multiplyScalar(1 + len / 2 - 0.05), new THREE.Quaternion().setFromUnitVectors(up, v), new THREE.Vector3(1, 1, 1));
      parts.push(prep(g, C, m));
      // three barbs on each spine
      const side = new THREE.Vector3().crossVectors(v, Math.abs(v.y) < 0.9 ? up : new THREE.Vector3(1, 0, 0)).normalize();
      for (let b = 0; b < 3; b++) {
        const q = new THREE.Quaternion().setFromAxisAngle(v, (b / 3) * Math.PI * 2);
        const s = side.clone().applyQuaternion(q);
        const base = v.clone().multiplyScalar(1.08 + len * 0.45);
        const tip = base.clone().addScaledVector(s, 0.16).addScaledVector(v, 0.12);
        strut(base, tip, 0.012, C, 4);
      }
      if (o.atoms) atom(v.clone().multiplyScalar(1 + len - 0.06), 0.04, tint(ELEMENT.H));
    }
  }
  const g = mergeGeometries(parts, false)!;
  parts.forEach((x) => x.dispose());
  return g;
}

export const MACHINE_STONES: LithoOpts = { s1: '#EEF5F6', s2: LITHO.iceMid, s3: LITHO.iceDeep, rim: 0.55, tint: 0.55, seed: 61, edge: '#F2F7F7' };

// ───────────────────────────────────────────────────────────── Fig. 7 · the wings

/** Fig. 7's bird's wing (a swallow's): the primaries' direction at the inner one (θ, radians: 0 = straight out along
 *  the arm, π/2 = straight back) and how far they turn out to the outermost; the shaft's length (of the feather), width
 *  and ink; the light stone (its chalky flecks: r3's #C9D7EC printed white blotches that read as snow) */
const WING = { inner: 0.95, turn: 0.72, shaft: 0.86, shaftW: 0.011, shaftCol: '#B7C8E4', stone: '#A9BEE0' };

/** a swallow's wing: long, narrow and pointed; secondaries, primaries lying over one another, two rows of coverts (each
 *  feather a folded blade with a light shaft) */
export function birdWing(): Fig {
  const group = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  /** a flight feather: a broad vane, full width to near its end, then a rounded tip (pointed when `point`); a light
   *  shaft (the rachis) runs up its middle when `shaft` */
  const feather = (len: number, w: number, ang: number, x: number, y: number, z: number, col: string, point = 0, shaft = false) => {
    const width = (u: number) => {
      const base = 0.55 + 0.45 * Math.min(1, u / 0.18);
      const tip = u < 0.78 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.78) / 0.22, 2 - point)));
      return w * base * tip * (1 - 0.18 * u) + 0.002;
    };
    const bend = (u: number) => -0.08 * u * u * len;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang), new THREE.Vector3(1, 1, 1));
    parts.push(prep(bladeGeo({ len, width, bend, fold: 0.18, n: 22, across: 3 }), tint(col), m));
    if (shaft) {
      // the shaft rides the fold's crest (z = w x fold), tapering out before the tip
      const crest = new THREE.Matrix4().makeTranslation(0, 0, w * 0.18 + 0.003);
      parts.push(prep(bladeGeo({ len: len * WING.shaft, width: (u) => WING.shaftW * (1 - 0.7 * u), bend: (u) => bend(u * WING.shaft), fold: 0, n: 12, across: 1 }), tint(WING.shaftCol), m.clone().multiply(crest)));
    }
  };
  // the wing seen from above, spread: shoulder at the origin, the arm running out along +x.
  // A feather leaving base (x, y) in direction θ (0 = straight out along the arm, π/2 = straight back):
  const fan = (len: number, w: number, th: number, x: number, y: number, z: number, col: string, point = 0, shaft = false) => feather(len, w, -(Math.PI / 2 + th), x, y, z, col, point, shaft);
  const L = (a: number[], b: number[], u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  // a swallow's wing: long, narrow and pointed. The secondaries along the forearm, short, broad and overlapping (a
  // scalloped trailing edge)
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const [x, y] = L([0.06, 0.0], [0.84, 0.07], u);
    fan(0.56 - 0.03 * u, 0.15, 1.52 - 0.16 * u, x, y, 0.02 + 0.004 * i, i % 2 ? LITHO.blueDeep : '#2F4C7E', 0, true);
  }
  // the primaries along the hand: graduated, the outer ones longest and pointed, turning out through only WING.turn
  // radians so each lies over the next and the trailing edge sweeps smoothly to the tip (sweep 7: they fanned through
  // 1.2 rad, their tips 0.15-0.25 apart with dark gaps between them: a comb)
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const [x, y] = L([0.84, 0.07], [1.32, 0.13], u);
    fan(0.8 + 1.1 * Math.pow(u, 0.9), 0.2 - 0.06 * u, WING.inner - WING.turn * Math.pow(u, 0.8), x, y, 0.07 - 0.005 * i, i % 2 ? '#3A5C93' : LITHO.blueDeep, Math.min(1, u * 1.4), true);
  }
  // greater coverts over the bases, then the lesser coverts along the leading edge
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const [x, y] = L([0.06, 0.06], [1.3, 0.18], u);
    fan(0.34 - 0.08 * u, 0.1, 1.5 - 0.9 * u, x, y, 0.12 + 0.003 * i, LITHO.blue);
  }
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const [x, y] = L([0.02, 0.13], [1.2, 0.24], u);
    fan(0.2, 0.09, 1.35 - 0.6 * u, x, y, 0.18 + 0.003 * i, '#30496F');
  }
  // the leading edge (the patagium over the arm)
  feather(1.36, 0.075, -(Math.PI / 2) + 0.08, 0.0, 0.16, 0.22, '#25395E');
  const g = mergeGeometries(parts, false)!;
  const { mesh, mats } = figMesh(g, { s1: WING.stone, s2: LITHO.blue, s3: LITHO.blueDeep, tint: 0.6, toneBias: -0.28, seed: 71, edge: '#E4ECF6' }, { width: 1.2 });
  mesh.rotation.z = 0.22;
  group.add(mesh);
  return { group, mats };
}

/** an airliner's wing: a swept, tapered airfoil with its engine slung under it */
export function planeWing(): Fig {
  const group = new THREE.Group();
  const span = 2.6;
  const rootC = 1.25;
  const tipC = 0.42;
  const sweep = 0.62;
  const N = 18;
  const M = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  // a symmetric 12% airfoil (NACA 0012), upper and lower surfaces round the chord
  const th = (x: number) => 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const chord = rootC + (tipC - rootC) * s;
    const le = s * span * sweep;
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2;
      const x = (1 - Math.cos(a)) / 2; // 0 → 1 → 0 around
      const up = a < Math.PI ? 1 : -1;
      const t = th(Math.max(0, Math.min(1, x))) * chord * up;
      pos.push(s * span, -(le + x * chord), t);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = a + 1;
      const c = a + M + 1;
      const d = c + 1;
      idx.push(a, c, d, a, d, b);
    }
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wing.setIndex(idx);
  wing.computeVertexNormals();
  const parts = [prep(wing, tint(LITHO.ice))];
  // the engine: a nacelle under the wing at a third of the span
  const nac = new THREE.CylinderGeometry(0.17, 0.13, 0.75, 20, 1, false);
  parts.push(prep(nac, tint(LITHO.iceMid), new THREE.Matrix4().compose(new THREE.Vector3(span * 0.34, -span * 0.34 * sweep + 0.15, -0.16), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))));
  // the flap track fairings
  for (const s of [0.18, 0.52, 0.78]) {
    const f = new THREE.ConeGeometry(0.035, 0.2, 8);
    parts.push(prep(f, tint(LITHO.iceMid), new THREE.Matrix4().compose(new THREE.Vector3(s * span, -(s * span * sweep + (rootC + (tipC - rootC) * s)) - 0.1, -0.04), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), new THREE.Vector3(1, 1, 1))));
  }
  const g = mergeGeometries(parts, false)!;
  const { mesh, mats } = figMesh(g, { s1: '#F0F3F2', s2: LITHO.iceMid, s3: LITHO.iceDeep, tint: 0.3, seed: 75, edge: '#F4F6F4' }, { width: 1.3 });
  // seen from above and a little in front, swept back like the swallow's
  mesh.rotation.set(0.42, -0.12, 0.3);
  mesh.position.set(-1.0, 0.8, 0);
  group.add(mesh);
  return { group, mats };
}

// ───────────────────────────────────────────────────────────── Fig. 8 · the coils

export interface CoilFig extends Fig {
  /** the coils' material(s) and the plasma's, to print them separately */
  coilMats: Mats;
  plasmaMats: Mats;
  /** points on the coils (plate-local) the swarm flies to */
  targets: THREE.Vector3[];
}

/**
 * The coils' build: how far each coil's own warp swings it along the torus (1 = the r1 design), and the tube's
 * radius. At 1 and 0.032 neighbouring coils ran through each other on the torus's inner side (centrelines 0.050
 * apart where the tubes are 0.064 thick: coils 0/1, 20/21, 40/41, 42/43); a real stellarator's coils never touch.
 * At 0.8 and 0.027 the closest pair is 0.066 apart, 0.012 clear (sweep 7). Check a change with the clearance sum
 * in docs/progress/mv/sweep7/12.md.
 */
const COIL_WARP = 0.8;
const COIL_R = 0.027;

/** a twisted torus of plasma (five field periods) inside fifty modular coils, no two alike */
export function coilTorus(): CoilFig {
  const group = new THREE.Group();
  const R0 = 1.5;
  const NP = 5;
  const axis = (phi: number) => new THREE.Vector3((R0 + 0.12 * Math.cos(NP * phi)) * Math.cos(phi), 0.12 * Math.sin(NP * phi), (R0 + 0.12 * Math.cos(NP * phi)) * Math.sin(phi));
  const surf = (phi: number, th: number, a: number, b: number) => {
    const al = (NP / 2) * phi;
    const c = axis(phi);
    const rr = a * Math.cos(th) * Math.cos(al) - b * Math.sin(th) * Math.sin(al);
    const zz = a * Math.cos(th) * Math.sin(al) + b * Math.sin(th) * Math.cos(al);
    return new THREE.Vector3(c.x + rr * Math.cos(phi), c.y + zz, c.z + rr * Math.sin(phi));
  };
  // the plasma
  const NU = 160;
  const NV = 28;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NU; i++)
    for (let j = 0; j <= NV; j++) {
      const v = surf((i / NU) * Math.PI * 2, (j / NV) * Math.PI * 2, 0.42, 0.21);
      pos.push(v.x, v.y, v.z);
    }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j;
      const b = a + 1;
      const c = a + NV + 1;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setIndex(idx);
  pg.computeVertexNormals();
  const plasma = figMesh(pg, { s1: '#FBE6DA', s2: LITHO.plasma, s3: LITHO.rose, rim: 0.85, toneBias: 0.1, seed: 81, edge: '#FCEFE6' }, { width: 1.0 });
  group.add(plasma.mesh);
  // the coils: each a non-planar loop round the plasma, warped by its own harmonics
  const coils: THREE.BufferGeometry[] = [];
  const targets: THREE.Vector3[] = [];
  const R = rng(83);
  const NC = 50;
  for (let k = 0; k < NC; k++) {
    const phi0 = (k / NC) * Math.PI * 2;
    // each coil's warp is smooth (a few low harmonics, set once per coil) and follows the field period, so the
    // fifty read as one designed family, every one different (as a stellarator's are)
    const u = (k % (NC / NP)) / (NC / NP);
    const h1 = (0.06 + 0.05 * Math.sin(u * Math.PI * 2) + R() * 0.015) * COIL_WARP;
    const h2 = (0.03 * Math.cos(u * Math.PI * 2) + R() * 0.01) * COIL_WARP;
    const ph = u * Math.PI * 2;
    const sw = 0.1 + 0.06 * Math.sin(u * Math.PI * 4 + 1.0);
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j < 64; j++) {
      const th = (j / 64) * Math.PI * 2;
      const phi = phi0 + h1 * Math.sin(th + ph) + h2 * Math.sin(2 * th - ph);
      const swell = 1 + sw * Math.sin(th * 2 + ph);
      pts.push(surf(phi, th, 0.62 * swell, 0.42 * swell));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const tg = new THREE.TubeGeometry(curve, 128, COIL_R, 8, true);
    const col = k % 2 ? LITHO.copper : '#C27A3C';
    coils.push(prep(tg, tint(col)));
    for (let s = 0; s < 6; s++) targets.push(curve.getPoint(s / 6));
  }
  const cg = mergeGeometries(coils, false)!;
  coils.forEach((x) => x.dispose());
  const coil = figMesh(cg, { s1: '#F3D6B4', s2: LITHO.copper, s3: LITHO.copperDeep, tint: 0.35, seed: 85, edge: '#F6E0C6' }, { width: 1.0 });
  group.add(coil.mesh);
  // seen from a little above, so it reads as a ring
  group.rotation.x = 0.55;
  return { group, mats: [...plasma.mats, ...coil.mats], coilMats: coil.mats, plasmaMats: plasma.mats, targets };
}
