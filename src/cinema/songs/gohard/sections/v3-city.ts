import * as THREE from 'three';
import { CityGraph, rng } from './v3-graph.ts';
import { PAL, floorSheet, cutSheet, discPts, rectPts, paperType, paperMats, type CutOpts } from './v3-paper.ts';
import type { BlockFont } from '../../../heroes/blocktype.ts';

/**
 * THE DIGITAL CITY as a cut-paper map (verse 3). Built from a CityGraph:
 * every block is a sheet of coloured card at its own height, cut along the
 * streets (merged blocks span a removed street; an alley is a slit along a
 * block's diagonal), on a black paper ground with dashed centre lines. The
 * PARK (lollipop trees) and the THEATER (a marquee facade with chasing bulbs)
 * are pop-ups; a layered skyline stands behind the far edge.
 *
 * Routes are Ribbons: glowing strips along a polyline in the streets,
 * revealed by arc length (trail, plan, reward), dashed or solid, any width
 * (the reward path THICKENS). SearchDots light the intersections in the
 * order the navigator considers them. Barriers drop onto closed streets.
 *
 * Words (PARK, THEATER, GAS): passed in by the caller from copy.ts.
 */

/** every block's thickness: `min` plus up to `span` more, picked per block (world units; the streets are 0.24 wide).
 *  Sweep 10 round 6: the day city's blocks were card 0.03-0.08 thick, and from the crane they read as flat colour patches
 *  between black roads (127.4-133.6). The day look's blocks are now thick board, so every block shows its pale cut edge
 *  and throws a shadow into its street under the low key. `&ghcity=0` shows the before */
export const BLOCK_H = { min: 0.03, span: 0.05 };
export const BLOCK_H_DAY = /[?&]ghcity=0(&|$)/.test(typeof location !== 'undefined' ? location.search : '') ? BLOCK_H : { min: 0.05, span: 0.07 };

/** sweep 10 round 6: low card buildings on every ordinary block of the day city (never the park, the theater or the gas
 *  station's block): a jittered grid `step` apart along the block's long side, footprints `size` (fractions of the step),
 *  heights `h` above the block (kept low: the streets, the routes in them and the pawn stay in view from the crane and
 *  from the low start of it), `inset` from the block's cut edge, `alley` clear of an alley's slit, `empty` of the lots
 *  left as yards, `bar` of them long houses that take the next lot too, each a shade `tone` lighter or darker than its
 *  block; the step differs from block to block by up to `stepVary`. Fixed per block by the city's seed.
 *  `&ghcity=0` shows the before (no lots, thin card) */
export const LOTS = { step: 0.2, stepVary: 0.3, size: [0.5, 0.88] as const, h: [0.02, 0.1] as const, inset: 0.045, alley: 0.15, empty: 0.16, bar: 0.3, tone: 0.16 };

export interface CityLook {
  /** block colours with weights */
  blocks: [string, number][];
  /** the blocks' thickness (default BLOCK_H) */
  blockH?: { min: number; span: number };
  /** low card buildings on the blocks (LOTS) */
  lots?: boolean;
  ground: string;
  line: string;
  park: string;
  theater: string;
  /** cut-paper skyline layers behind the far edge, nearest first (each further layer stands taller) */
  skyline: string[];
  /** lit windows on the skyline (colour; none if absent) and the share of them lit */
  windows?: { color: string; lit: number };
  /** a painted sky behind it all: zenith, horizon glow (none if absent) */
  sky?: [string, string];
}

export const DAY: CityLook = {
  blocks: [
    [PAL.cream, 7],
    [PAL.mustard, 1.2],
    [PAL.teal, 1.2],
    ['#2A2622', 1.0],
    ['#A8231B', 0.3],
  ],
  ground: '#1A1714',
  line: '#D9CDB0',
  park: '#2F7A4E',
  theater: PAL.red,
  skyline: [],
  blockH: BLOCK_H_DAY,
  lots: BLOCK_H_DAY !== BLOCK_H,
};

export const NIGHT: CityLook = {
  blocks: [
    [PAL.tealDark, 4],
    [PAL.teal, 2],
    [PAL.mustard, 0.7],
    [PAL.cream, 0.9],
    [PAL.red, 0.4],
  ],
  ground: '#0C1012',
  line: '#5E8A8E',
  park: '#2F7A4E',
  theater: PAL.red,
  // sweep 7 pass 3: shot E's city stood in a black void; now a night skyline (darkest nearest), warm windows, and a
  // painted sky with a low teal glow on the horizon
  skyline: ['#0D1419', '#131D25', '#1A2731'],
  windows: { color: '#FFC872', lit: 0.17 },
  sky: ['#03060A', '#1B3640'],
};

export interface CityWords {
  park: string;
  theater: string;
  gas?: string;
}

/** the skyline's nearest layer stands this far behind the ground's far edge, the next ones SKY_STEP further; the painted
 *  sky is SKY_H tall */
const SKY_BACK = 0.6;
const SKY_STEP = 0.9;
const SKY_H = 9;
/** the skyline runs this far past the map on each side (the wide shot looks across the city on a diagonal), and its
 *  windows glow at this gain (calm: a few warm lights, not a pattern) */
const SKY_WIDE = 7;
const WIN_GAIN = 0.95;

// ---------------------------------------------------------------- polygon helpers
type P2 = THREE.Vector2;
const V = (x: number, y: number) => new THREE.Vector2(x, y);

/** keep the part of poly on the side where (p - a) x dir >= off (left of the directed line a->b, offset inward) */
function clipHalf(poly: P2[], a: P2, b: P2, off: number): P2[] {
  const d = b.clone().sub(a).normalize();
  const n = V(-d.y, d.x);
  const f = (p: P2) => p.clone().sub(a).dot(n) - off;
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const fp = f(P);
    const fq = f(Q);
    if (fp >= 0) out.push(P);
    if (fp >= 0 !== fq >= 0) out.push(P.clone().lerp(Q, fp / (fp - fq)));
  }
  return out;
}

function area(poly: P2[]) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

// shape xy -> world: x = sx, z = -sy (floorSheet's rotation)
const toShape = (x: number, z: number) => V(x, -z);

// ---------------------------------------------------------------- ribbons
export interface RibbonOpts {
  color?: THREE.ColorRepresentation;
  width?: number;
  y?: number;
  dash?: number;
  /** HDR intensity */
  glow?: number;
}

export class Ribbon {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly len: number;
  readonly cum: number[];
  constructor(readonly pts: P2[], o: RibbonOpts = {}) {
    const n = pts.length;
    const pos = new Float32Array(n * 2 * 3);
    const miter = new Float32Array(n * 2 * 2);
    const side = new Float32Array(n * 2);
    const sArr = new Float32Array(n * 2);
    const idx: number[] = [];
    const cum = [0];
    for (let q = 1; q < n; q++) cum.push(cum[q - 1] + pts[q].distanceTo(pts[q - 1]));
    this.cum = cum;
    this.len = cum[n - 1];
    const y = o.y ?? 0.004;
    for (let q = 0; q < n; q++) {
      const p = pts[q];
      const dPrev = q > 0 ? p.clone().sub(pts[q - 1]).normalize() : pts[1].clone().sub(p).normalize();
      const dNext = q < n - 1 ? pts[q + 1].clone().sub(p).normalize() : dPrev.clone();
      const t = dPrev.clone().add(dNext).normalize();
      const nrm = V(-t.y, t.x);
      const cosh = Math.max(0.5, nrm.dot(V(-dNext.y, dNext.x)));
      nrm.multiplyScalar(1 / cosh);
      for (let s = 0; s < 2; s++) {
        const k = q * 2 + s;
        pos[k * 3] = p.x;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = p.y;
        miter[k * 2] = nrm.x;
        miter[k * 2 + 1] = nrm.y;
        side[k] = s === 0 ? -1 : 1;
        sArr[k] = cum[q];
      }
      if (q < n - 1) {
        const a = q * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aMiter', new THREE.BufferAttribute(miter, 2));
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setAttribute('aS', new THREE.BufferAttribute(sArr, 1));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(o.color ?? PAL.gold) },
        uWidth: { value: o.width ?? 0.06 },
        uS0: { value: 0 },
        uS1: { value: 0 },
        uHead: { value: 0 },
        uAlpha: { value: 1 },
        uDash: { value: o.dash ?? 0 },
        uGlow: { value: o.glow ?? 2.2 },
        uTime: { value: 0 },
        uLen: { value: this.len },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aMiter; attribute float aSide; attribute float aS;
        uniform float uWidth; varying float vSide; varying float vS;
        void main(){ vec3 p = position; p.xz += aMiter * aSide * uWidth * 0.5; vSide = aSide; vS = aS;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uS0, uS1, uHead, uAlpha, uDash, uGlow, uTime, uLen;
        varying float vSide; varying float vS;
        void main(){
          if (vS < uS0 || vS > uS1) discard;
          if (uDash > 0.0 && fract(vS / uDash) > 0.55) discard;
          float edge = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
          float core = 1.0 - smoothstep(0.0, 0.45, abs(vSide));
          float head = exp(-max(0.0, uS1 - vS) * 3.5) * uHead;
          float tailFade = smoothstep(uS0, uS0 + 0.08, vS);
          vec3 col = uColor * (0.7 + 0.8 * core) * uGlow + vec3(1.0, 0.95, 0.85) * head * 2.5 * core;
          gl_FragColor = vec4(col * edge * uAlpha * tailFade, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  set(o: { s0?: number; s1?: number; width?: number; alpha?: number; head?: number; glow?: number; color?: THREE.ColorRepresentation }) {
    const u = this.mat.uniforms;
    if (o.s0 !== undefined) u.uS0.value = o.s0;
    if (o.s1 !== undefined) u.uS1.value = o.s1;
    if (o.width !== undefined) u.uWidth.value = o.width;
    if (o.alpha !== undefined) u.uAlpha.value = o.alpha;
    if (o.head !== undefined) u.uHead.value = o.head;
    if (o.glow !== undefined) u.uGlow.value = o.glow;
    if (o.color !== undefined) u.uColor.value.set(o.color);
    this.mesh.visible = (o.alpha ?? u.uAlpha.value) > 0.002 && u.uS1.value > u.uS0.value;
  }
  /** point and heading at arc length s */
  at(s: number): { x: number; z: number; dx: number; dz: number } {
    const c = this.cum;
    s = Math.max(0, Math.min(this.len, s));
    let q = 1;
    while (q < c.length - 1 && c[q] < s) q++;
    const a = this.pts[q - 1];
    const b = this.pts[q];
    const u = (s - c[q - 1]) / Math.max(1e-6, c[q] - c[q - 1]);
    const dx = b.x - a.x;
    const dz = b.y - a.y;
    const L = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * u, z: a.y + dz * u, dx: dx / L, dz: dz / L };
  }
}

// ---------------------------------------------------------------- search dots
export class SearchDots {
  readonly points: THREE.Points;
  readonly mat: THREE.ShaderMaterial;
  constructor(xz: [number, number][], order: number[], color: THREE.ColorRepresentation = PAL.blue, y = 0.01) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(xz.length * 3);
    const k = new Float32Array(xz.length);
    xz.forEach(([x, z], i) => {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      k[i] = order[i];
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uK: { value: -1 }, uColor: { value: new THREE.Color(color) }, uSize: { value: 1 }, uAlpha: { value: 1 }, uPxH: { value: 1080 } },
      vertexShader: /* glsl */ `attribute float aK; uniform float uK, uSize, uPxH; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float age = uK - aK; vA = age < 0.0 ? 0.0 : (exp(-age * 0.35) * 0.75 + 0.25) * smoothstep(0.0, 0.6, age);
          float pop = age < 0.0 ? 0.0 : 1.0 + 0.8 * exp(-age * 1.5);
          gl_PointSize = uSize * pop * uPxH * 0.05 / -mv.z; }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uAlpha; varying float vA;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); if (r > 1.0 || vA <= 0.0) discard;
          float ring = smoothstep(0.62, 0.72, r) * (1.0 - smoothstep(0.86, 1.0, r));
          float dot_ = 1.0 - smoothstep(0.2, 0.36, r);
          gl_FragColor = vec4(uColor * (ring * 1.6 + dot_ * 3.0) * vA * uAlpha, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }
}

// ---------------------------------------------------------------- barrier
export class Barrier {
  readonly group = new THREE.Group();
  constructor(len: number, seed = 1) {
    const h = 0.11;
    const board = new THREE.Group();
    const bw = len;
    board.add(cutSheet(rectPts(bw, h), 0.016, PAL.paper, { seed, ragAmp: 0.002 }));
    // red chevrons
    const n = 4;
    for (let q = 0; q < n; q++) {
      const x0 = -bw / 2 + (q + 0.15) * (bw / n);
      const w = bw / n * 0.42;
      const s = cutSheet([V(x0, -h / 2 + 0.008), V(x0 + w, -h / 2 + 0.008), V(x0 + w + h * 0.7, h / 2 - 0.008), V(x0 + h * 0.7, h / 2 - 0.008)], 0.006, PAL.red, { seed: seed + q, ragAmp: 0.0015 });
      s.position.z = 0.006;
      board.add(s);
    }
    board.position.y = 0.17;
    this.group.add(board);
    for (const sx of [-1, 1]) {
      const leg = cutSheet([V(-0.012, 0), V(0.012, 0), V(0.03, 0.22), V(0.006, 0.22)], 0.012, PAL.black, { seed: seed + 9 });
      leg.position.set(sx * (bw / 2 - 0.05), 0, -0.012);
      this.group.add(leg);
      const leg2 = leg.clone();
      leg2.position.z = -0.07;
      leg2.rotation.x = 0.25;
      this.group.add(leg2);
    }
  }
}

// ---------------------------------------------------------------- the city
export interface CityScene {
  G: CityGraph;
  group: THREE.Group;
  /** block top height at a cell */
  blockTop: Map<string, number>;
  /** bulbs on the theater marquee (emissive material to animate) */
  bulbMat: THREE.MeshStandardMaterial;
  /** the skyline's lit windows (night look only) and their full colour */
  windowMat?: THREE.MeshBasicMaterial;
  windowColor?: THREE.Color;
  marqueeMat: THREE.MeshStandardMaterial;
  /** park and theater anchor points (world) */
  parkAt: THREE.Vector3;
  theaterAt: THREE.Vector3;
  /** map texture of this city (blue lines on dark), for the pawn's own map */
  mapTexture: THREE.CanvasTexture;
  /** the theater pop-up (turn it to face the camera) */
  theater: THREE.Group;
}

export interface CityBuildOpts {
  look: CityLook;
  words: CityWords;
  font: BlockFont;
  street?: number;
  alleyW?: number;
  park: [number, number];
  theater: [number, number];
  gasCell?: [number, number];
  seed: number;
}

/** polyline (world xz as Vector2(x, z)) through a node path */
export function nodePolyline(G: CityGraph, path: number[]): P2[] {
  return path.map((n) => V(G.nodes[n].x, G.nodes[n].z));
}

export function buildCity(G: CityGraph, o: CityBuildOpts): CityScene {
  const group = new THREE.Group();
  const r = rng(o.seed * 13 + 5);
  const hw = (o.street ?? 0.24) / 2;
  const aw = o.alleyW ?? 0.07;
  const N = (i: number, j: number) => G.nodes[G.id(i, j)];
  const P = (i: number, j: number) => V(N(i, j).x, N(i, j).z);

  // ground: black paper, a little bigger than the city
  const minX = Math.min(...G.nodes.map((n) => n.x)) - 1.6;
  const maxX = Math.max(...G.nodes.map((n) => n.x)) + 1.6;
  const minZ = Math.min(...G.nodes.map((n) => n.z)) - 2.2;
  const maxZ = Math.max(...G.nodes.map((n) => n.z)) + 1.6;
  const ground = floorSheet([toShape(minX, maxZ), toShape(maxX, maxZ), toShape(maxX, minZ), toShape(minX, minZ)], 0.02, o.look.ground, { seed: o.seed, ragAmp: 0.01, tile: 1.6, castShadow: false });
  group.add(ground);

  // union-find of cells across removed streets: merged blocks share colour and height
  const cid = (i: number, j: number) => j * G.nx + i;
  const parent = Array.from({ length: G.nx * G.nz }, (_, k) => k);
  const find = (k: number): number => (parent[k] === k ? k : (parent[k] = find(parent[k])));
  const isPark = (i: number, j: number) => i === o.park[0] && j === o.park[1];
  const isTheater = (i: number, j: number) => i === o.theater[0] && j === o.theater[1];
  for (let j = 0; j < G.nz; j++)
    for (let i = 0; i < G.nx; i++) {
      if (i + 1 < G.nx && G.merged(G.id(i + 1, j), G.id(i + 1, j + 1))) parent[find(cid(i, j))] = find(cid(i + 1, j));
      if (j + 1 < G.nz && G.merged(G.id(i, j + 1), G.id(i + 1, j + 1))) parent[find(cid(i, j))] = find(cid(i, j + 1));
    }
  const pick = () => {
    const tot = o.look.blocks.reduce((s, [, w]) => s + w, 0);
    let x = r() * tot;
    for (const [c, w] of o.look.blocks) if ((x -= w) <= 0) return c;
    return o.look.blocks[0][0];
  };
  const groupLook = new Map<number, { color: string; h: number }>();
  const blockTop = new Map<string, number>();
  const alleys = G.edges.filter((e) => e.weird);
  const bh = o.look.blockH ?? BLOCK_H;
  const lotBlocks: { poly: P2[]; top: number; color: string; seed: number; alley?: [P2, P2] }[] = [];

  for (let j = 0; j < G.nz; j++)
    for (let i = 0; i < G.nx; i++) {
      const root = find(cid(i, j));
      let L = groupLook.get(root);
      if (!L) groupLook.set(root, (L = { color: pick(), h: bh.min + r() * bh.span }));
      let color = L.color;
      let h = L.h;
      if (isPark(i, j)) {
        color = o.look.park;
        h = 0.035;
      }
      if (isTheater(i, j)) {
        color = o.look.theater;
        h = 0.06;
      }
      blockTop.set(`${i},${j}`, h);
      // cell quad (counter-clockwise in shape space: x right, y = -z up)
      const c00 = P(i, j);
      const c10 = P(i + 1, j);
      const c11 = P(i + 1, j + 1);
      const c01 = P(i, j + 1);
      // in shape space (x, -z) the order c01 -> c11 -> c10 -> c00 is counter-clockwise
      let poly = [c01, c11, c10, c00].map((p) => toShape(p.x, p.y));
      const sides: [P2, P2, boolean][] = [
        [c01, c11, G.merged(G.id(i, j + 1), G.id(i + 1, j + 1)) && !isPark(i, j) && !isTheater(i, j)],
        [c11, c10, G.merged(G.id(i + 1, j), G.id(i + 1, j + 1)) && !isPark(i, j) && !isTheater(i, j)],
        [c10, c00, G.merged(G.id(i, j), G.id(i + 1, j)) && !isPark(i, j) && !isTheater(i, j)],
        [c00, c01, G.merged(G.id(i, j), G.id(i, j + 1)) && !isPark(i, j) && !isTheater(i, j)],
      ];
      for (const [a, b, merged] of sides) if (!merged) poly = clipHalf(poly, toShape(a.x, a.y), toShape(b.x, b.y), hw);
      const pieces: P2[][] = [];
      const al = alleys.find((e) => e.cell && e.cell[0] === i && e.cell[1] === j);
      if (al) {
        const A = G.nodes[al.a];
        const B = G.nodes[al.b];
        const a = toShape(A.x, A.z);
        const b = toShape(B.x, B.z);
        pieces.push(clipHalf(poly, a, b, aw / 2), clipHalf(poly, b, a, aw / 2));
      } else pieces.push(poly);
      for (const pc of pieces) {
        if (pc.length < 3 || Math.abs(area(pc)) < 0.01) continue;
        const ccw = area(pc) > 0 ? pc : pc.slice().reverse();
        const m = floorSheet(ccw, h, color, { seed: o.seed * 100 + cid(i, j), ragAmp: 0.006, ragStep: 0.05 });
        m.position.y = h;
        group.add(m);
        const gas = !!o.gasCell && o.gasCell[0] === i && o.gasCell[1] === j;
        if (o.look.lots && !isPark(i, j) && !isTheater(i, j) && !gas) {
          lotBlocks.push({ poly: ccw, top: h, color, seed: o.seed * 977 + cid(i, j) * 7 + pieces.indexOf(pc), alley: al ? [toShape(G.nodes[al.a].x, G.nodes[al.a].z), toShape(G.nodes[al.b].x, G.nodes[al.b].z)] : undefined });
        }
      }
    }

  // ---- lots: low card buildings on the blocks (LOTS), one instanced mesh
  if (lotBlocks.length) {
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const segDist = (p: P2, a: P2, b: P2) => {
      const ab = b.clone().sub(a);
      const u = Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq())));
      return p.distanceTo(a.clone().addScaledVector(ab, u));
    };
    // inside a counter-clockwise convex polygon, at least `d` from every edge
    const clear = (p: P2, poly: P2[], d: number) => {
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const e = b.clone().sub(a);
        const len = e.length();
        if (len < 1e-6) continue;
        if ((e.x * (p.y - a.y) - e.y * (p.x - a.x)) / len < d) return false;
      }
      return true;
    };
    for (const b of lotBlocks) {
      const rr = rng(b.seed);
      // the grid runs along the block's longest side
      let ax = V(1, 0);
      let best = 0;
      b.poly.forEach((p, k) => {
        const e = b.poly[(k + 1) % b.poly.length].clone().sub(p);
        if (e.length() > best) {
          best = e.length();
          ax = e.normalize();
        }
      });
      const ay = V(-ax.y, ax.x);
      const us = b.poly.map((p) => p.dot(ax));
      const vs = b.poly.map((p) => p.dot(ay));
      const base = new THREE.Color(b.color);
      const step = LOTS.step * (1 - LOTS.stepVary / 2 + rr() * LOTS.stepVary);
      const off = rr() * step * 0.5;
      for (let v = Math.min(...vs) + step / 2; v < Math.max(...vs); v += step) {
        let taken = false;
        for (let u = Math.min(...us) + step / 2 + off; u < Math.max(...us); u += step) {
          // (every lot draws the same count of numbers, kept or not)
          const bar = rr() < LOTS.bar;
          const sv = step * (LOTS.size[0] + rr() * (LOTS.size[1] - LOTS.size[0]));
          const su0 = step * (LOTS.size[0] + rr() * (LOTS.size[1] - LOTS.size[0]));
          const hh = LOTS.h[0] + rr() * rr() * (LOTS.h[1] - LOTS.h[0]);
          const tone = (rr() - 0.5) * 2 * LOTS.tone;
          const yard = rr() < LOTS.empty;
          if (taken) {
            taken = false;
            continue;
          }
          // a long house takes this lot and the next along the row
          const su = bar ? su0 + step : su0;
          const c = ax.clone().multiplyScalar(u + (bar ? step / 2 : 0)).addScaledVector(ay, v);
          const corners = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([x, y]) => c.clone().addScaledVector(ax, (x * su) / 2).addScaledVector(ay, (y * sv) / 2));
          if (yard || !corners.every((q) => clear(q, b.poly, LOTS.inset))) continue;
          if (b.alley && Math.min(segDist(c, b.alley[0], b.alley[1]), ...corners.map((q) => segDist(q, b.alley![0], b.alley![1]))) < LOTS.alley) continue;
          taken = bar;
          // shape space (x, y) is world (x, -z); the box's local x lies along `ax`
          mats.push(new THREE.Matrix4().compose(new THREE.Vector3(c.x, b.top + hh / 2, -c.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(ax.y, ax.x)), new THREE.Vector3(su, hh, sv)));
          cols.push(tone > 0 ? base.clone().lerp(new THREE.Color('#FFF6E0'), tone) : base.clone().lerp(new THREE.Color('#14100C'), -tone));
        }
      }
    }
    const lots = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paperMats('#FFFFFF', { seed: o.seed + 7, tile: 3 })[0], mats.length);
    mats.forEach((m, k) => {
      lots.setMatrixAt(k, m);
      lots.setColorAt(k, cols[k]);
    });
    lots.castShadow = true;
    lots.receiveShadow = true;
    group.add(lots);
  }

  // dashed centre lines on every ordinary street
  {
    const dashes: THREE.Matrix4[] = [];
    for (const e of G.edges) {
      if (e.weird) continue;
      const A = G.nodes[e.a];
      const B = G.nodes[e.b];
      const L = e.len;
      const n = Math.max(1, Math.floor((L - 2 * hw) / 0.16));
      const ang = Math.atan2(B.z - A.z, B.x - A.x);
      for (let q = 0; q < n; q++) {
        const u = (hw + (q + 0.5) * ((L - 2 * hw) / n)) / L;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(A.x + (B.x - A.x) * u, 0.002, A.z + (B.z - A.z) * u), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -ang)), new THREE.Vector3(1, 1, 1));
        dashes.push(m);
      }
    }
    const dg = new THREE.PlaneGeometry(0.075, 0.012);
    const dm = new THREE.MeshStandardMaterial({ color: o.look.line, roughness: 0.9, envMapIntensity: 0 });
    const im = new THREE.InstancedMesh(dg, dm, dashes.length);
    dashes.forEach((m, k) => im.setMatrixAt(k, m));
    im.receiveShadow = true;
    group.add(im);
  }

  // ---- PARK: lollipop trees standing on the park block, and its sign
  const pc = [P(o.park[0], o.park[1]), P(o.park[0] + 1, o.park[1]), P(o.park[0] + 1, o.park[1] + 1), P(o.park[0], o.park[1] + 1)];
  const parkC = pc.reduce((s, p) => s.add(p), V(0, 0)).multiplyScalar(0.25);
  const ph = blockTop.get(`${o.park[0]},${o.park[1]}`)!;
  const treeSpots = [
    [-0.22, -0.18, 1.0],
    [0.14, -0.24, 0.85],
    [0.25, 0.08, 1.1],
    [-0.12, 0.16, 0.9],
    [0.0, -0.02, 1.2],
  ];
  treeSpots.forEach(([dx, dz, k], q) => {
    const tree = new THREE.Group();
    const trunk = cutSheet(rectPts(0.018, 0.16 * k, 0, 0.08 * k), 0.01, '#2A1C12', { seed: q + 40 });
    const crown = cutSheet(discPts(0.075 * k, 28, 0, 0.17 * k), 0.012, q % 2 ? '#3E9A5B' : '#2D7A47', { seed: q + 50, ragAmp: 0.004 });
    crown.position.z = 0.004;
    tree.add(trunk, crown);
    tree.position.set(parkC.x + dx, ph, parkC.y + dz);
    group.add(tree);
  });
  const parkAt = new THREE.Vector3(parkC.x, ph, parkC.y);

  // ---- THEATER: a marquee facade at the back of its block
  const tc = [P(o.theater[0], o.theater[1]), P(o.theater[0] + 1, o.theater[1]), P(o.theater[0] + 1, o.theater[1] + 1), P(o.theater[0], o.theater[1] + 1)];
  const thC = tc.reduce((s, p) => s.add(p), V(0, 0)).multiplyScalar(0.25);
  const th = blockTop.get(`${o.theater[0]},${o.theater[1]}`)!;
  const theater = new THREE.Group();
  // facade: stepped silhouette in black with a cream door, mustard marquee band, red vertical sign
  const fw = 0.62;
  const facade = cutSheet([V(-fw / 2, 0), V(fw / 2, 0), V(fw / 2, 0.36), V(fw * 0.32, 0.36), V(fw * 0.32, 0.44), V(-fw * 0.32, 0.44), V(-fw * 0.32, 0.36), V(-fw / 2, 0.36)], 0.02, '#141110', { seed: 77 });
  theater.add(facade);
  const marqueeMats = [] as THREE.MeshStandardMaterial[];
  const marquee = cutSheet(rectPts(fw * 0.86, 0.085, 0, 0.2), 0.016, PAL.mustard, { seed: 78, emissive: PAL.mustard, emissiveIntensity: 0.0 });
  marquee.position.z = 0.012;
  marqueeMats.push(...((marquee.material as THREE.MeshStandardMaterial[])));
  theater.add(marquee);
  const word = paperType(o.font, o.words.theater, '#1A1210', { size: 0.045, depth: 0.006, tracking: 0.08 });
  word.mesh.position.set(0, 0.2 - 0.0225, 0.014);
  theater.add(word.mesh);
  const door = cutSheet(rectPts(0.12, 0.12, 0, 0.06), 0.008, PAL.paper, { seed: 79, emissive: '#FFD9A0', emissiveIntensity: 0.25 });
  door.position.z = 0.01;
  theater.add(door);
  // bulbs around the marquee
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#FFE2A8', emissive: '#FFC45A', emissiveIntensity: 2, roughness: 0.4, envMapIntensity: 0 });
  const bulbG = new THREE.SphereGeometry(0.009, 10, 8);
  const nb = 22;
  const bw = fw * 0.86;
  const perim = 2 * (bw + 0.085);
  const bulbs = new THREE.InstancedMesh(bulbG, bulbMat, nb);
  const bulbColor = new Float32Array(nb * 3).fill(1);
  for (let q = 0; q < nb; q++) {
    let d = (q / nb) * perim;
    let x: number;
    let y: number;
    if (d < bw) [x, y] = [-bw / 2 + d, 0.2 - 0.0525];
    else if ((d -= bw) < 0.085) [x, y] = [bw / 2 + 0.01, 0.2 - 0.0425 + d];
    else if ((d -= 0.085) < bw) [x, y] = [bw / 2 - d, 0.2 + 0.0525];
    else [x, y] = [-bw / 2 - 0.01, 0.2 + 0.0425 - (d - bw)];
    bulbs.setMatrixAt(q, new THREE.Matrix4().makeTranslation(x, y, 0.02));
  }
  bulbs.instanceColor = new THREE.InstancedBufferAttribute(bulbColor, 3);
  theater.add(bulbs);
  // vertical sign
  const vsign = cutSheet(rectPts(0.07, 0.3, fw * 0.36, 0.5), 0.014, PAL.red, { seed: 80 });
  vsign.position.z = 0.03;
  theater.add(vsign);
  const star = cutSheet(
    Array.from({ length: 10 }, (_, k) => {
      const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
      const rr = k % 2 ? 0.018 : 0.042;
      return V(fw * 0.36 + Math.cos(a) * rr, 0.69 + Math.sin(a) * rr);
    }),
    0.01,
    PAL.mustard,
    { seed: 81, emissive: PAL.mustard, emissiveIntensity: 0.6 },
  );
  star.position.z = 0.03;
  theater.add(star);
  theater.position.set(thC.x, th, thC.y - 0.18);
  group.add(theater);
  const theaterAt = new THREE.Vector3(thC.x, th, thC.y);

  // ---- a little GAS sign (the book's "turn left at the gas station")
  if (o.gasCell && o.words.gas) {
    const gc = [P(o.gasCell[0], o.gasCell[1]), P(o.gasCell[0] + 1, o.gasCell[1] + 1)];
    const gcc = gc[0].clone().lerp(gc[1], 0.5);
    const gh = blockTop.get(`${o.gasCell[0]},${o.gasCell[1]}`) ?? 0.05;
    const sign = new THREE.Group();
    sign.add(cutSheet(rectPts(0.012, 0.2, 0, 0.1), 0.01, PAL.black, { seed: 90 }));
    const plate = cutSheet(discPts(0.06, 30, 0, 0.22), 0.012, PAL.red, { seed: 91 });
    plate.position.z = 0.006;
    sign.add(plate);
    const gw = paperType(o.font, o.words.gas, PAL.paper, { size: 0.035, depth: 0.004 });
    gw.mesh.position.set(0, 0.22 - 0.0175, 0.012);
    sign.add(gw.mesh);
    sign.position.set(gcc.x + 0.25, gh, gcc.y + 0.25);
    group.add(sign);
  }

  // ---- skyline: three layers of cut-paper buildings behind the far edge (each further layer taller and paler, as in
  // night haze), SKY_BACK behind the ground's far edge so nothing on the map stands in it; lit windows; a painted sky
  const winQ: THREE.Matrix4[] = [];
  let windowMat: THREE.MeshBasicMaterial | undefined;
  const winLook = o.look.windows;
  o.look.skyline.forEach((col, layer) => {
    const pts: P2[] = [];
    const x0 = minX - SKY_WIDE - layer * 1.5;
    const x1 = maxX + SKY_WIDE + layer * 1.5;
    const z = minZ - SKY_BACK - layer * SKY_STEP;
    pts.push(V(x0, 0));
    let x = x0;
    const rr = rng(o.seed * 31 + layer);
    while (x < x1) {
      const w = 0.3 + rr() * 0.55;
      const h = (0.45 + rr() * 0.85) * (1 + layer * 0.45);
      pts.push(V(x, h));
      let roof = h;
      if (rr() < 0.3) {
        pts.push(V(x + w * 0.4, h), V(x + w * 0.4, h + 0.14), V(x + w * 0.6, h + 0.14), V(x + w * 0.6, h));
        roof = h;
      }
      const xe = Math.min(x1, x + w);
      pts.push(V(xe, h));
      // windows in a grid inside the facade, some lit
      if (winLook) {
        for (let wx = x + 0.06; wx < xe - 0.05; wx += 0.085)
          for (let wy = 0.08; wy < roof - 0.07; wy += 0.11)
            if (rr() < winLook.lit) winQ.push(new THREE.Matrix4().makeTranslation(wx + 0.02, wy, z + 0.004));
      }
      x += w;
    }
    pts.push(V(x1, 0));
    const sk = cutSheet(pts, 0.02, col, { seed: 200 + layer, ragAmp: 0.004, receiveShadow: true });
    sk.position.set(0, -0.01, z);
    group.add(sk);
  });
  if (winLook && winQ.length) {
    const wm = (windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(winLook.color).multiplyScalar(WIN_GAIN) }));
    const win = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.03, 0.042), wm, winQ.length);
    winQ.forEach((m, i) => win.setMatrixAt(i, m));
    win.castShadow = win.receiveShadow = false;
    group.add(win);
  }
  if (o.look.skyline.length) {
    // the ground runs on under the skyline (no void between the map's far edge and the buildings)
    const apron = new THREE.Mesh(new THREE.PlaneGeometry((maxX - minX) * 4 + 4 * SKY_WIDE, 8), new THREE.MeshStandardMaterial({ color: o.look.ground, roughness: 1, envMapIntensity: 0 }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.set((minX + maxX) / 2, -0.03, minZ - 4);
    apron.receiveShadow = true;
    group.add(apron);
  }
  if (o.look.sky) {
    const sc = document.createElement('canvas');
    sc.width = 4;
    sc.height = 256;
    const g2 = sc.getContext('2d')!;
    const gr = g2.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, o.look.sky[0]);
    gr.addColorStop(0.62, o.look.sky[0]);
    gr.addColorStop(0.93, o.look.sky[1]);
    gr.addColorStop(1, o.look.sky[1]);
    g2.fillStyle = gr;
    g2.fillRect(0, 0, 4, 256);
    const st = new THREE.CanvasTexture(sc);
    st.colorSpace = THREE.SRGBColorSpace;
    const W = (maxX - minX) * 4 + 4 * SKY_WIDE;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(W, SKY_H), new THREE.MeshBasicMaterial({ map: st, fog: false, depthWrite: false }));
    sky.position.set((minX + maxX) / 2, SKY_H / 2 - 0.3, minZ - SKY_BACK - 2 * SKY_STEP - 2.5);
    sky.renderOrder = -1;
    group.add(sky);
  }

  // ---- the city's own map (top view, blue lines), drawn for the pawn's head map
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 368;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  const mx0 = Math.min(...G.nodes.map((n) => n.x));
  const mx1 = Math.max(...G.nodes.map((n) => n.x));
  const mz0 = Math.min(...G.nodes.map((n) => n.z));
  const mz1 = Math.max(...G.nodes.map((n) => n.z));
  const sx = (x: number) => 30 + ((x - mx0) / (mx1 - mx0)) * (cv.width - 60);
  const sz = (z: number) => 30 + ((z - mz0) / (mz1 - mz0)) * (cv.height - 60);
  c.lineCap = 'round';
  for (const e of G.edges) {
    const A = G.nodes[e.a];
    const B = G.nodes[e.b];
    c.strokeStyle = e.weird ? 'rgba(160,200,255,0.9)' : 'rgba(110,160,255,0.85)';
    c.lineWidth = e.weird ? 3 : 5;
    c.setLineDash(e.weird ? [6, 6] : []);
    c.beginPath();
    c.moveTo(sx(A.x), sz(A.z));
    c.lineTo(sx(B.x), sz(B.z));
    c.stroke();
  }
  c.setLineDash([]);
  for (const n of G.nodes) {
    c.fillStyle = 'rgba(190,215,255,0.9)';
    c.beginPath();
    c.arc(sx(n.x), sz(n.z), 4.5, 0, Math.PI * 2);
    c.fill();
  }
  // landmarks as bright squares
  c.fillStyle = '#9fffd0';
  c.fillRect(sx(parkC.x) - 10, sz(parkC.y) - 10, 20, 20);
  c.fillStyle = '#ffd0a0';
  c.fillRect(sx(thC.x) - 10, sz(thC.y) - 10, 20, 20);
  const mapTexture = new THREE.CanvasTexture(cv);
  mapTexture.colorSpace = THREE.SRGBColorSpace;

  return { G, group, blockTop, bulbMat, marqueeMat: marqueeMats[0], parkAt, theaterAt, mapTexture, theater, windowMat, windowColor: windowMat?.color.clone() };
}

/** chase the theater bulbs (time t, rate in bulbs/s) */
export function poseBulbs(city: CityScene, t: number, lit = 1) {
  city.bulbMat.emissiveIntensity = 1.2 + 1.6 * lit * (0.6 + 0.4 * Math.sin(t * 9));
  city.marqueeMat.emissiveIntensity = 0.12 * lit;
}

export type { CutOpts };
