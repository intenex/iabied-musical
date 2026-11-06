import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { CN } from '../songs/nest/palette.ts';

/**
 * THE STONE NESTS (No. 06 "Correct Nest", builder A). Real-reading wet river
 * stones in a woven grass nest. To the birds a nest is CORRECT when it holds a
 * prime number of stones (2, 3, 5, 7, 11, 13 …): a correct nest glows warm from
 * inside like embers. An incorrect one (1, 4, 6, 8, 9, 10 …) stays cool grey.
 * The book lists 1 as incorrect: 1 NEVER glows, whatever the caller asks.
 *
 * Units: metres. A nest sits on its group's origin (+y up), so place it with
 * `nest.group.position` (e.g. on groundY) and turn it with rotation.y. Stones
 * are ~5.5 cm long by default.
 *
 * ---------------------------------------------------------------- API
 *   const nest = new Nest({ n, env: cin.envMap,       // n = the most stones it will ever hold
 *     stone?: number,            // stone half-length (0.028 m)
 *     layout?: 'nest' | 'heap' | 'row',   // where the stones sit at rest ('nest': rings in the bowl;
 *                                //   'heap': a grand mound, for big counts like D's 91; 'row': a line)
 *     rim?: boolean,             // build the woven nest round the stones (true)
 *     light?: boolean,           // a warm point light inside that lights the grass and the birds (true)
 *     seed?: number })
 *   group.add(nest.group); nest.group.position.set(x, groundY(x, z), z)
 *   nest.update({                // every sub-frame
 *     t,
 *     count?: number,            // stones in the nest (default n). Fractional = the next stone is landing:
 *                                //   count 4.3 → 4 laid, the 5th 30% of the way from `from` to its slot
 *     from?: Vector3Like,        // world point the landing stone comes from (a beak tip)
 *     held?: Vector3Like,        // a stone held here (world) before it's laid (shows stone #floor(count))
 *     glow?: number,             // 0..1 how lit a CORRECT nest is (drive it on the sung word); ignored when
 *                                //   the laid count is incorrect, unless `fooled`
 *     fooled?: boolean,          // let an incorrect count glow (D's 91, "the devilish lie"); never for 1
 *     flash?: number,            // 0..1 extra burst when it lights (the soft click)
 *     cool?: number,             // 0..1 how strongly an unlit nest reads as cold grey ink (1)
 *     rim?: number,              // 0..1 the woven nest's visibility (1); fade it when stones leave for the grid
 *     grid?: { rows, cols, done },  // slide the stones out of the heap into a flat rows × cols rectangle on
 *                                //   the ground: `done` = rows landed (0..rows, fractional; each row slides in
 *                                //   with a ripple along its columns). Stone i is row floor(i/cols), col i%cols.
 *     gridGap?: number,          // centre-to-centre spacing in the grid (2.5 × stone)
 *     light?: number,            // multiplier on the warm light it throws (1): lower it when a bird stands at it
 *     gridAt?: Vector3Like,      // the rectangle's centre in the nest's local space (0,0,0): set it beside
 *                                //   the heap so the rows don't land through stones still in it
 *   })
 *   nest.stoneWorld(i)           // world position of stone i (margin notes, the beak's target)
 *   nest.slotWorld(i)            // world position of stone i's resting slot (where the beak lays it)
 *   nest.rowWorld(r, grid, gap?, at?)  // world centre of grid row r (D's row counts)
 *   nest.gridWorld(i, grid, gap?, at?) // world position of stone i's grid slot
 *   nest.centreWorld()           // the nest's centre, a little above the stones (glow / labels)
 *   nest.radius                  // the nest's outer radius (m), for framing and grass clearings
 *   nest.glowNow                 // the glow actually shown in the last update (after the rule)
 *   isCorrect(n)                 // the birds' feeling (n is prime); 1 is never correct
 *
 * Shared pieces (also used by cn-world's scattered stones):
 *   riverStoneGeometries()       // 6 smooth river-stone shapes (radius ~1, flattened), cached
 *   wetStoneMaterial(env, { wet?, glow? })   // wet stone (clearcoat, speckle, quartz veins); its
 *                                // .userData.u holds uGlow / uCentre / uFlick for nest glow
 *
 * The mathematician's margin notes (the birds never do sums; a human's hairline
 * notes at the edge of frame explain the joke):
 *   drawNote(c, x, y, text, { a?, k?, write?, strike?, align?, leader?, color? })
 *     text may contain ✓ / ✗: they're drawn as pen marks that stroke on with `write`.
 *     write 0..1 types the note on; strike 0..1 draws a line through it; leader = {x, y}
 *     draws a hairline from the note to a tracked point (e.g. cin.project(nest.centreWorld())).
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the birds' feeling about a count: prime is correct; 0 and 1 are not */
export function isCorrect(n: number) {
  n = Math.floor(n);
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

// ---------------------------------------------------------------- stones
function vn3(x: number, y: number, z: number, seed: number) {
  // cheap smooth 3D value noise (JS, for building geometry)
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const s = (t: number) => t * t * (3 - 2 * t);
  const H = (a: number, b: number, c: number) => h1(a * 17.31 + b * 113.7 + c * 57.13 + seed * 9.7);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const ux = s(fx);
  const uy = s(fy);
  const uz = s(fz);
  return L(
    L(L(H(ix, iy, iz), H(ix + 1, iy, iz), ux), L(H(ix, iy + 1, iz), H(ix + 1, iy + 1, iz), ux), uy),
    L(L(H(ix, iy, iz + 1), H(ix + 1, iy, iz + 1), ux), L(H(ix, iy + 1, iz + 1), H(ix + 1, iy + 1, iz + 1), ux), uy),
    uz,
  );
}

let STONES: THREE.BufferGeometry[] | null = null;
/** six smooth river-stone shapes: flattened ellipsoids with gentle irregularity (length ~2 along x) */
export function riverStoneGeometries(): THREE.BufferGeometry[] {
  if (STONES) return STONES;
  STONES = [];
  for (let k = 0; k < 6; k++) {
    const g0 = new THREE.IcosahedronGeometry(1, 5);
    g0.deleteAttribute('normal');
    g0.deleteAttribute('uv');
    const g = mergeVertices(g0);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const sy = 0.36 + 0.18 * h1(k * 3.1 + 1);
    const sz = 0.6 + 0.3 * h1(k * 5.7 + 2);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n1 = vn3(v.x * 1.1 + k * 3, v.y * 1.1, v.z * 1.1, k) - 0.5;
      const n2 = vn3(v.x * 2.6, v.y * 2.6 + k, v.z * 2.6, k + 10) - 0.5;
      const n3 = vn3(v.x * 7.0, v.y * 7.0, v.z * 7.0 + k, k + 20) - 0.5;
      // river-worn: lumpy at large scale, a few flat facets, tiny pitting
      let r = 1 + 0.26 * n1 + 0.07 * n2 + 0.012 * n3;
      const facet = Math.max(0, v.dot(new THREE.Vector3(h1(k) - 0.5, 0.3, h1(k + 3) - 0.5).normalize()) - 0.55);
      r -= facet * 0.5;
      v.multiplyScalar(r);
      v.x *= 1.0;
      v.y *= sy;
      v.z *= sz;
      // a flatter underside (it rests)
      if (v.y < 0) v.y *= 0.82;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    STONES.push(g);
  }
  return STONES;
}

/** wet river stone: speckled grey-brown, quartz veins, a clearcoat of water; optional ember glow from a nest */
export function wetStoneMaterial(env: THREE.Texture, o: { wet?: number; glow?: boolean } = {}) {
  const wet = o.wet ?? 1;
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: THREE.MathUtils.lerp(0.7, 0.42, wet),
    metalness: 0,
    clearcoat: 0.45 * wet,
    clearcoatRoughness: 0.22,
    envMap: env,
    envMapIntensity: 0.06,
  });
  const u = {
    uGlow: { value: 0 },
    uCentre: { value: new THREE.Vector3() },
    uFlick: { value: 1 },
    uCool: { value: 1 },
    uEmber: { value: new THREE.Color(CN.ember) },
    uHot: { value: new THREE.Color(CN.emberHot) },
    uInk: { value: new THREE.Color(CN.ink) },
    uWet: { value: wet },
    uT: { value: 0 },
    /** how far from the heart the ember light reaches (m², gaussian) */
    uReach: { value: 0.02 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vSW; varying vec3 vSN;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vObj = position;
         #ifdef USE_INSTANCING
           mat4 mw = modelMatrix * instanceMatrix;
         #else
           mat4 mw = modelMatrix;
         #endif
         vSW = (mw * vec4(transformed, 1.0)).xyz;
         vSN = normalize(mat3(mw) * objectNormal);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vObj; varying vec3 vSW; varying vec3 vSN;
         uniform float uGlow, uFlick, uCool, uWet, uT, uReach; uniform vec3 uCentre, uEmber, uHot, uInk;
         ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 q = vObj * 2.3;
         float sp = vnoise(q*6.0); float sp2 = vnoise(q*17.0 + 3.0); float sp3 = vnoise(q*41.0 + 7.0);
         float mottle = fbm3(q*1.1 + 4.0);
         vec3 base = diffuseColor.rgb * (0.55 + 0.8*mottle);
         // speckle: dark and pale grains (granite / basalt), lichen-pale blotches
         base *= 1.0 - 0.5*smoothstep(0.55, 0.78, sp) + 0.45*smoothstep(0.72, 0.9, sp2) - 0.2*smoothstep(0.6, 0.9, sp3);
         base = mix(base, base*vec3(1.25, 1.1, 0.85), smoothstep(0.65, 0.85, fbm3(q*2.7 + 9.0))*0.6);
         // quartz veins
         float vein = abs(dot(vObj, normalize(vec3(0.3, 1.0, 0.5))) + 0.12*fbm3(q*2.0) - 0.15);
         base = mix(base, vec3(0.62, 0.6, 0.56), (1.0 - smoothstep(0.012, 0.03, vein)) * step(0.5, fract(diffuseColor.r*31.0)));
         // the cold of an incorrect nest: a cooler, greyer stone
         base = mix(base, base * (uInk/0.55) * 0.9, 0.35*uCool*(1.0 - uGlow));
         // water darkens the stone
         diffuseColor.rgb = base * mix(1.0, 0.62, uWet);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         if(uGlow > 0.0){
           // embers: light from inside the nest, on the faces turned to its heart and underneath
           vec3 toC = uCentre - vSW; float dc = length(toC);
           float inward = smoothstep(-0.2, 0.9, dot(vSN, toC/max(dc, 1e-4)));
           float under = smoothstep(0.3, -0.6, vSN.y);
           float near = exp(-dc*dc/uReach);
           float crack = smoothstep(0.55, 0.8, vnoise(vObj*7.0 + uT*0.15));
           // the tops stay dark wet stone: the glow lives low, in the gaps and on the faces turned inward
           float low = 1.0 - smoothstep(-0.2, 0.7, vSN.y);
           float e = (inward*0.45 + under*0.9) * low * (0.3 + 0.7*near) * (0.7 + 0.6*crack);
           totalEmissiveRadiance += mix(uEmber, uHot, crack*0.5) * e * uGlow * uFlick * 0.5;
         }`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- the woven nest
/** the heap's dark heart is gone when this share of the stones is left */
const CORE_GONE = 0.45;
const smooth01 = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
/** how many strands of matted grass lie on a nest's floor */
const BED_STRANDS = 90;
function wovenGeometry(R: number, seed: number) {
  const parts: THREE.BufferGeometry[] = [];
  const strands = 110;
  for (let i = 0; i < strands; i++) {
    const a0 = h1(seed + i * 3.3) * Math.PI * 2;
    const span = 1.6 + 3.2 * h1(seed + i * 5.1);
    const rr = R * (0.86 + 0.32 * h1(seed + i * 7.7));
    const lift = 0.003 + R * 0.3 * Math.pow(h1(seed + i * 2.9), 0.9);
    const wob = 0.6 + 1.4 * h1(seed + i * 4.3);
    const pts: THREE.Vector3[] = [];
    const M = 40;
    for (let k = 0; k <= M; k++) {
      const u = k / M;
      const a = a0 + span * u;
      const r = rr * (1 + 0.06 * Math.sin(u * 9 * wob + i));
      const y = lift * (0.5 + 0.5 * Math.sin(u * Math.PI)) + R * 0.06 * Math.sin(u * 13 + i * 2.1);
      pts.push(V(Math.cos(a) * r, Math.max(0.002, y), Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const thick = R * (0.006 + 0.01 * h1(seed + i * 9.9));
    parts.push(new THREE.TubeGeometry(curve, 60, thick, 4, false));
  }
  // the bowl's bed: matted grass laid round and round, low on the floor (an emptied nest showed a bare flat disc)
  for (let i = 0; i < BED_STRANDS; i++) {
    const a0 = h1(seed + i * 11.3) * Math.PI * 2;
    const span = 0.9 + 2.2 * h1(seed + i * 13.7);
    const rr = R * (0.08 + 0.84 * Math.sqrt(h1(seed + i * 17.1)));
    const pts: THREE.Vector3[] = [];
    const M = 10;
    for (let k = 0; k <= M; k++) {
      const u = k / M;
      const a = a0 + span * u;
      const r = rr * (1 + 0.1 * Math.sin(u * 5 + i));
      const y = 0.006 + R * (0.006 + 0.012 * (0.5 + 0.5 * Math.sin(u * 7 + i * 1.7)));
      pts.push(V(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, R * (0.005 + 0.005 * h1(seed + i * 19.3)), 3, false));
  }
  // the floor under it
  const floor = new THREE.CircleGeometry(R * 0.95, 48);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, 0.004, 0);
  floor.deleteAttribute('uv');
  for (const p of parts) p.deleteAttribute('uv');
  const merged = mergeGeometries([...parts.map((p) => p.toNonIndexed()), floor.toNonIndexed()]);
  merged.computeVertexNormals();
  return merged;
}

function strawMaterial(env: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0, envMap: env, envMapIntensity: 0.05 });
  const u = { uGlow: { value: 0 }, uFlick: { value: 1 }, uEmber: { value: new THREE.Color(CN.ember) }, uR: { value: 0.1 } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float uGlow, uFlick, uR; uniform vec3 uEmber;\n' + NOISE)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float g = vnoise(vL*180.0); float g2 = vnoise(vL*40.0 + 2.0);
         vec3 straw = mix(vec3(0.10, 0.085, 0.05), vec3(0.22, 0.18, 0.10), g) * (0.6 + 0.6*g2);
         float floorK = 1.0 - smoothstep(0.003, 0.012, vL.y);
         // the floor: fibres swirled round the bowl, in shade under the woven wall
         float rrF = length(vL.xz) / uR;
         float fib = mix(vnoise(vec3(vL.xz*26.0/uR, 3.0)), vnoise(vec3(rrF*26.0 + 9.0*vnoise(vec3(vL.xz*5.0/uR, 1.0)), vL.xz*2.0/uR)), 0.6*smoothstep(0.15, 0.6, rrF));
         vec3 bedC = mix(vec3(0.022, 0.02, 0.012), vec3(0.13, 0.105, 0.058), smoothstep(0.3, 0.72, fib));
         bedC *= mix(0.4, 1.0, smoothstep(1.0, 0.45, rrF));
         diffuseColor.rgb = mix(straw, bedC, floorK);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float rr = length(vL.xz) / uR;
         float bed = (1.0 - smoothstep(0.003, 0.012, vL.y)) * (1.0 - smoothstep(0.2, 0.95, rr));
         float inner = (1.0 - smoothstep(0.75, 1.05, rr)) * smoothstep(0.012, 0.0, vL.y - uR*0.15);
         float ember = smoothstep(0.3, 0.8, vnoise(vL*120.0)) * 0.9 + 0.25 + 0.3*smoothstep(0.6, 0.9, vnoise(vL*31.0 + 4.0));
         totalEmissiveRadiance += mix(uEmber, uEmber*vec3(1.0, 0.75, 0.5), 1.0 - ember) * (bed*1.2 + inner*0.12) * ember * uGlow * uFlick;`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- layouts (local space, y up)
interface Slot {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  /** stone scale in this slot (heap stones are bigger so the course closes up) */
  k?: number;
}

function nestLayout(n: number, s: number): Slot[] {
  const d = s * 2.35;
  const out: Slot[] = [];
  const push = (x: number, z: number, y = 0, k = 0) => {
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h1(k * 7.7 + n) * Math.PI * 2);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (h1(k * 3.1 + n) - 0.5) * 0.25));
    out.push({ p: V(x, s * 0.45 + y, z), q });
  };
  if (n <= 1) push(0, 0, 0, 0);
  else if (n === 2) {
    push(-d * 0.52, 0, 0, 0);
    push(d * 0.52, 0, 0, 1);
  } else if (n <= 6) {
    const r = d / (2 * Math.sin(Math.PI / n));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      push(Math.cos(a) * r, Math.sin(a) * r, 0, i);
    }
  } else if (n === 7) {
    push(0, 0, s * 0.12, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      push(Math.cos(a) * d * 1.02, Math.sin(a) * d * 1.02, 0, i + 1);
    }
  } else {
    // a sunflower spiral: even spacing, still countable
    const c = d * 0.56;
    const GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const r = c * Math.sqrt(i + 0.5);
      const a = i * GA;
      push(Math.cos(a) * r, Math.sin(a) * r, s * 0.15 * (1 - r / (c * Math.sqrt(n))), i);
    }
  }
  return out;
}

/** the heap's mound: radius and crown height for n stones of half-length s (a packed cairn) */
export function heapSize(n: number, s: number) {
  const Rh = HEAP.r * Math.sqrt(n) * s;
  return { Rh, Hc: HEAP.crown * Rh };
}
/** the mound's height at radius r, with a lumpy, irregular silhouette by angle */
function moundY(r: number, a: number, Rh: number, Hc: number) {
  const lump = 1 + 0.1 * Math.sin(a * 3 + 1.3) + 0.06 * Math.sin(a * 7 + 0.4);
  const k = Math.min(1, r / (Rh * lump));
  return Hc * Math.pow(Math.max(0, 1 - k * k), 0.8);
}
function heapLayout(n: number, s: number): Slot[] {
  // a cairn: one packed course of stones over a mound whose crown rises ~0.9 × its radius; spaced
  // evenly by SURFACE area (not by plan), so the steep flanks are as full as the top; every stone
  // tilted to the slope, jittered, a little sunk into its neighbours
  const { Rh, Hc } = heapSize(n, s);
  const GA = Math.PI * (3 - Math.sqrt(5));
  // cumulative surface area from the crown outward, then invert it
  const M = 200;
  const area: number[] = [0];
  for (let i = 1; i <= M; i++) {
    const r0 = (Rh * (i - 1)) / M;
    const r1 = (Rh * i) / M;
    const dy = moundY(r1, 0, Rh, Hc) - moundY(r0, 0, Rh, Hc);
    area.push(area[i - 1] + 2 * Math.PI * ((r0 + r1) / 2) * Math.hypot(r1 - r0, dy));
  }
  const total = area[M];
  const rAt = (f: number) => {
    const A = f * total;
    let i = 1;
    while (i < M && area[i] < A) i++;
    const u = (A - area[i - 1]) / Math.max(1e-9, area[i] - area[i - 1]);
    return (Rh * (i - 1 + u)) / M;
  };
  const out: Slot[] = [];
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const a = i * GA + (h1(i * 3.3) - 0.5) * 0.25;
    const r = rAt(f) * (1 + (h1(i * 5.1) - 0.5) * 0.08);
    const y = moundY(r, a, Rh, Hc);
    const e = 0.01;
    const slope = Math.atan2(moundY(Math.max(0, r - e), a, Rh, Hc) - moundY(r + e, a, Rh, Hc), 2 * e);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h1(i * 7.7 + 3) * Math.PI * 2);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(-Math.sin(a), 0, Math.cos(a)), -slope * 0.9));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(Math.cos(a), 0, Math.sin(a)), (h1(i * 2.9) - 0.5) * 0.5));
    // sit on the surface: the stone's own half-thickness, sunk a little into the course below
    out.push({ p: V(x, y + s * 0.3 * HEAP.scale, z), q, k: HEAP.scale * (0.88 + 0.3 * h1(i * 6.7)) });
  }
  return out;
}

function rowLayout(n: number, s: number): Slot[] {
  const d = s * 2.5;
  return Array.from({ length: n }, (_, i) => ({
    p: V((i - (n - 1) / 2) * d, s * 0.45, 0),
    q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h1(i * 5.3) * Math.PI * 2),
  }));
}

function radiusOf(slots: Slot[], s: number) {
  let r = 0;
  for (const sl of slots) r = Math.max(r, Math.hypot(sl.p.x, sl.p.z));
  return r + s * 1.7;
}

// ---------------------------------------------------------------- the nest
/** the heap's packing: mound radius (× sqrt(n) × stone) and crown height (× radius) */
const HEAP = { r: 0.88, crown: 0.9, scale: 1.5 };
/** the warm light a lit nest throws on the grass and the birds (point light intensity per 10 cm of radius) */
const LIGHT_K = 0.15;
/** the 7 × 13 grid: each stone flies for this many rows' worth of time (it lands on its row's beat), and its
 *  arc's peak clears the cairn's crown by this many stone half-lengths (it never passes through the heap) */
const GRID_FLIGHT = 2;
const GRID_CLEAR = 2.5;
/** the cairn's glowing heart as the grid empties it (v3 B): its big ember blotches read as a giant spotted egg once
 *  the stones leave, so they even out into fine, low-contrast coals (0 = the blotches stay, 1 = fully even) as the
 *  stones go, over this much of the emptying (0..1 of the rows laid) */
const CORE_CALM = 0.85;
const CORE_CALM_BY = 0.35;

export interface NestOpts {
  n: number;
  env: THREE.Texture;
  stone?: number;
  layout?: 'nest' | 'heap' | 'row';
  rim?: boolean;
  light?: boolean;
  seed?: number;
}

export interface NestState {
  t: number;
  count?: number;
  from?: THREE.Vector3Like;
  held?: THREE.Vector3Like | null;
  glow?: number;
  fooled?: boolean;
  flash?: number;
  cool?: number;
  rim?: number;
  grid?: { rows: number; cols: number; done: number };
  gridGap?: number;
  gridAt?: THREE.Vector3Like;
  /** multiplier on the warm light the nest throws on its surroundings (1); lower it when a bird stands right at it */
  light?: number;
}

export class Nest {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly n: number;
  readonly s: number;
  readonly radius: number;
  glowNow = 0;
  private slots: Slot[];
  private layout: 'nest' | 'heap' | 'row' = 'nest';
  private meshes: THREE.InstancedMesh[] = [];
  private mat: THREE.MeshPhysicalMaterial;
  private rim?: THREE.Mesh;
  private straw?: THREE.MeshStandardMaterial;
  private light?: THREE.PointLight;
  private core?: THREE.Mesh;
  private heart = new THREE.Vector3();
  private cur: THREE.Vector3[] = [];
  private seed: number;
  private scales: number[] = [];
  constructor(o: NestOpts) {
    this.n = Math.max(1, Math.floor(o.n));
    this.s = o.stone ?? 0.028;
    this.seed = o.seed ?? 1;
    const layout = o.layout ?? 'nest';
    this.layout = layout;
    this.slots = layout === 'heap' ? heapLayout(this.n, this.s) : layout === 'row' ? rowLayout(this.n, this.s) : nestLayout(this.n, this.s);
    this.radius = radiusOf(this.slots, this.s);
    const geos = riverStoneGeometries();
    this.mat = wetStoneMaterial(o.env, { wet: 1 });
    const per = Math.ceil(this.n / geos.length);
    const col = new THREE.Color();
    for (let gi = 0; gi < geos.length; gi++) {
      const im = new THREE.InstancedMesh(geos[gi], this.mat, per);
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < per; i++) {
        im.setMatrixAt(i, zero);
        const k = gi + i * geos.length;
        col.setHSL(0.07 + 0.06 * h1(k * 1.7 + this.seed), 0.05 + 0.1 * h1(k * 3.9 + this.seed), 0.17 + 0.16 * h1(k * 8.3 + this.seed));
        im.setColorAt(i, col);
      }
      this.meshes.push(im);
      this.group.add(im);
    }
    for (let i = 0; i < this.n; i++) {
      this.cur.push(V(0, 0, 0));
      this.scales.push(this.s * (0.82 + 0.36 * h1(i * 2.7 + this.seed)));
    }
    if (o.rim !== false) {
      this.straw = strawMaterial(o.env);
      (this.straw.userData.u as { uR: { value: number } }).uR.value = this.radius;
      this.rim = new THREE.Mesh(wovenGeometry(this.radius, this.seed * 13.1), this.straw);
      this.rim.castShadow = true;
      this.rim.receiveShadow = true;
      this.group.add(this.rim);
    }
    this.heart.set(0, this.s * 0.6, 0);
    if (layout === 'heap') {
      // the heap's hidden heart: a dark mound under the stones whose embers show only through the gaps
      const { Rh, Hc } = heapSize(this.n, this.s);
      this.heart.set(0, Hc * 0.42, 0);
      const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
      const cm = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 1, envMap: o.env, envMapIntensity: 0 });
      const cu = { uGlow: { value: 0 }, uFlick: { value: 1 }, uEmber: { value: new THREE.Color(CN.ember) }, uHot: { value: new THREE.Color(CN.emberHot) }, uT: { value: 0 }, uCalm: { value: 0 } };
      cm.userData.u = cu;
      cm.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, cu);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCL = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vCL; uniform float uGlow, uFlick, uT, uCalm; uniform vec3 uEmber, uHot;\n' + NOISE)
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float e1 = vnoise(vCL*9.0 + vec3(0.0, uT*0.2, 0.0)); float e2 = vnoise(vCL*23.0 + 5.0);
             float coal = smoothstep(0.35, 0.8, e1) * (0.6 + 0.6*e2);
             coal = mix(coal, 0.42 + 0.3*e2, uCalm);
             totalEmissiveRadiance += mix(uEmber*0.5, uHot, coal*0.7) * (0.12 + coal) * uGlow * uFlick * 0.9;`,
          );
      };
      this.core = new THREE.Mesh(g, cm);
      this.core.scale.set(Rh * 0.86, Hc * 0.86, Rh * 0.86);
      this.group.add(this.core);
      (this.mat.userData.u as { uReach: { value: number } }).uReach.value = Math.pow(Rh * 0.55, 2);
    }
    if (o.light !== false) {
      this.light = new THREE.PointLight(new THREE.Color(CN.ember), 0, Math.max(1.0, this.radius * 7), 2);
      this.light.position.set(0, layout === 'heap' ? this.heart.y : this.s * 0.35, 0);
      this.group.add(this.light);
    }
    this.ready = Promise.resolve();
  }

  /** stone i's local resting slot */
  private slot(i: number) {
    return this.slots[Math.min(i, this.slots.length - 1)];
  }

  update(st: NestState) {
    const t = st.t;
    const count = Math.min(this.n, Math.max(0, st.count ?? this.n));
    const laid = Math.floor(count + 1e-6);
    const frac = count - laid;
    this.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const toLocal = (p: THREE.Vector3Like) => V(p.x, p.y, p.z).applyMatrix4(inv);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const counts = this.meshes.map(() => 0);
    const geoN = this.meshes.length;
    const grid = st.grid;
    const gap = st.gridGap ?? this.s * 2.5;
    for (let i = 0; i < this.n; i++) {
      const gi = i % geoN;
      const k = Math.floor(i / geoN);
      const sl = this.slot(i);
      let p = sl.p.clone();
      q.copy(sl.q);
      let vis = i < laid;
      let s = this.scales[i] * (sl.k ?? 1);
      if (i === laid && frac > 0 && st.from) {
        // the landing stone: from the beak down into its slot, a settle at the end
        const a = toLocal(st.from);
        const u = Math.min(1, frac / 0.8);
        const e = 1 - Math.pow(1 - u, 3);
        p = a.clone().lerp(sl.p, e);
        p.y += Math.sin(e * Math.PI) * this.s * 1.2;
        if (frac > 0.8) {
          const w = (frac - 0.8) / 0.2;
          p.y += Math.sin(w * Math.PI * 2) * this.s * 0.06 * (1 - w);
        }
        q.slerp(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.6), 1 - e);
        vis = true;
      } else if (i === laid && st.held) {
        p = toLocal(st.held);
        q.setFromAxisAngle(V(0, 1, 0), 0.3);
        vis = true;
      }
      if (grid && vis) {
        const row = Math.floor(i / grid.cols);
        const colI = i % grid.cols;
        // each stone's flight spans GRID_FLIGHT rows' worth of time and still lands on its row's beat
        // (stones leave the crown first: slot 0 is the top of the cairn)
        const start = Math.max(0, row - (GRID_FLIGHT - 1));
        const kr = Math.min(1, Math.max(0, (grid.done - start) / (row + 1 - start)));
        const kc = Math.min(1, Math.max(0, kr * 1.7 - (colI / Math.max(1, grid.cols - 1)) * 0.7));
        const e = kc < 0.5 ? 4 * kc * kc * kc : 1 - Math.pow(-2 * kc + 2, 3) / 2;
        if (e > 0) {
          const gp = this.gridLocal(i, grid, gap, st.gridAt);
          // an arc OVER the cairn (it used to slide straight through the stones still in it): a quadratic
          // curve whose peak clears the heap's crown by GRID_CLEAR stones
          const p0 = p.clone();
          const peak = Math.max(p0.y, gp.y, this.heapTop()) + this.s * GRID_CLEAR;
          const c = p0.clone().lerp(gp, 0.5);
          c.y = 2 * peak - (p0.y + gp.y) / 2;
          const a = 1 - e;
          p = p0.multiplyScalar(a * a).addScaledVector(c, 2 * a * e).addScaledVector(gp, e * e);
          s = this.scales[i] * THREE.MathUtils.lerp(sl.k ?? 1, 1, e);
          q.slerp(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (h1(i * 4.1) - 0.5) * 0.3), e);
        }
      }
      this.cur[i].copy(p);
      if (!vis) s = 0;
      sc.setScalar(s);
      m4.compose(p, q, sc);
      this.meshes[gi].setMatrixAt(k, m4);
      counts[gi] = Math.max(counts[gi], k + 1);
    }
    this.meshes.forEach((m, gi) => {
      m.count = counts[gi];
      m.instanceMatrix.needsUpdate = true;
    });
    // ---- the glow rule: correct counts only (or `fooled`), and never 1
    const correct = isCorrect(laid) || (!!st.fooled && laid >= 2);
    const want = Math.max(0, Math.min(1, st.glow ?? 0));
    const g = correct ? want : 0;
    this.glowNow = g;
    const flick = 0.86 + 0.1 * Math.sin(t * 2.3 + this.seed) + 0.06 * Math.sin(t * 5.7 + this.seed * 3.1) + 0.04 * Math.sin(t * 11.3);
    const flash = Math.max(0, st.flash ?? 0) * (correct ? 1 : 0);
    const u = this.mat.userData.u;
    u.uGlow.value = g * (1 + flash * 1.5);
    u.uFlick.value = flick;
    u.uCool.value = st.cool ?? 1;
    u.uT.value = t;
    u.uCentre.value.copy(this.heart).applyMatrix4(this.group.matrixWorld);
    if (this.core) {
      const cu = this.core.material as THREE.MeshStandardMaterial;
      cu.userData.u.uGlow.value = g * (1 + flash);
      cu.userData.u.uFlick.value = flick;
      cu.userData.u.uT.value = t;
      // the heart goes with the stones: hidden once most have left for the grid
      const left = st.grid ? 1 - Math.min(1, Math.max(0, st.grid.done / st.grid.rows)) : 1;
      const em = 1 - left;
      cu.userData.u.uCalm.value = CORE_CALM * (em <= 0 ? 0 : em >= CORE_CALM_BY ? 1 : (em / CORE_CALM_BY) ** 2 * (3 - 2 * (em / CORE_CALM_BY)));
      const { Rh, Hc } = heapSize(this.n, this.s);
      // (it goes well before the last stones: with a third of them left it stood alone in the bowl, a smooth egg)
      const ck = smooth01((left - CORE_GONE) / (1 - CORE_GONE));
      this.core.scale.set(Rh * 0.86 * Math.sqrt(ck), Hc * 0.86 * ck, Rh * 0.86 * Math.sqrt(ck));
      this.core.visible = ck > 0.02;
    }
    if (this.straw) {
      const su = this.straw.userData.u;
      su.uGlow.value = g * (1 + flash);
      su.uFlick.value = flick;
    }
    if (this.rim) {
      const r = st.rim ?? 1;
      this.rim.visible = r > 0.01;
      this.rim.scale.set(1, Math.max(0.01, r), 1);
    }
    if (this.light) this.light.intensity = g * (LIGHT_K + flash * 0.12) * flick * Math.max(1, this.radius / 0.1) * (st.light ?? 1);
  }

  /** the cairn's crown height (local y; 0 for a woven nest) */
  private heapTop() {
    if (this.layout !== 'heap') return 0;
    return heapSize(this.n, this.s).Hc + this.s;
  }
  stoneWorld(i: number) {
    this.group.updateMatrixWorld(true);
    return this.cur[Math.min(i, this.n - 1)].clone().applyMatrix4(this.group.matrixWorld);
  }
  slotWorld(i: number) {
    this.group.updateMatrixWorld(true);
    return this.slot(i).p.clone().applyMatrix4(this.group.matrixWorld);
  }
  private gridLocal(i: number, grid: { rows: number; cols: number }, gap: number, at?: THREE.Vector3Like) {
    const row = Math.floor(i / grid.cols);
    const colI = i % grid.cols;
    const p = V((colI - (grid.cols - 1) / 2) * gap, this.s * 0.42, (row - (grid.rows - 1) / 2) * gap);
    if (at) p.add(V(at.x, at.y, at.z));
    return p;
  }
  rowWorld(r: number, grid: { rows: number; cols: number }, gap = this.s * 2.5, at?: THREE.Vector3Like) {
    this.group.updateMatrixWorld(true);
    const p = V(0, this.s * 0.42, (r - (grid.rows - 1) / 2) * gap);
    if (at) p.add(V(at.x, at.y, at.z));
    return p.applyMatrix4(this.group.matrixWorld);
  }
  gridWorld(i: number, grid: { rows: number; cols: number }, gap = this.s * 2.5, at?: THREE.Vector3Like) {
    this.group.updateMatrixWorld(true);
    return this.gridLocal(i, grid, gap, at).applyMatrix4(this.group.matrixWorld);
  }
  centreWorld() {
    this.group.updateMatrixWorld(true);
    return V(0, this.s * 1.4, 0).applyMatrix4(this.group.matrixWorld);
  }
}

// ---------------------------------------------------------------- margin notes
/** a note's leader starts this far (em) clear of its text, on the side that FACES its target: a left-aligned note set
 *  left of its target (intro C's "5 ✓" beside the nest) leaves from its right end; it used to leave from the left end
 *  and strike back through its own text */
const LEADER_GAP = 0.3;
export interface NoteOpts {
  /** opacity */
  a?: number;
  /** size scale (1 = 24 design px; the HUD's short side is 1080) */
  k?: number;
  /** 0..1 write-on (characters appear left to right, pen marks stroke on) */
  write?: number;
  /** 0..1 a hand-drawn line through the note */
  strike?: number;
  align?: 'left' | 'right' | 'center';
  /** a tracked point the note points at (a hairline leader) */
  leader?: { x: number; y: number } | null;
  color?: string;
}

function penTick(c: CanvasRenderingContext2D, x: number, y: number, s: number, p: number) {
  // two strokes: down-right, then a long up-right
  const pts = [
    [x, y - s * 0.38],
    [x + s * 0.32, y],
    [x + s * 0.95, y - s * 0.9],
  ];
  strokePath(c, pts, p);
}
function penCross(c: CanvasRenderingContext2D, x: number, y: number, s: number, p: number) {
  strokePath(c, [[x, y - s * 0.8], [x + s * 0.8, y]], Math.min(1, p * 2));
  if (p > 0.5) strokePath(c, [[x + s * 0.8, y - s * 0.8], [x, y]], (p - 0.5) * 2);
}
function strokePath(c: CanvasRenderingContext2D, pts: number[][], p: number) {
  if (p <= 0) return;
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let left = L * Math.min(1, p);
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const l = Math.hypot(dx, dy);
    const u = Math.min(1, left / l);
    c.lineTo(pts[i - 1][0] + dx * u, pts[i - 1][1] + dy * u);
    left -= l;
  }
  c.stroke();
}

/** the human mathematician's hairline margin note (Martian Mono, bone ink); returns its width */
export function drawNote(c: CanvasRenderingContext2D, x: number, y: number, text: string, o: NoteOpts = {}) {
  const a = o.a ?? 1;
  if (a <= 0.01) return 0;
  const k = o.k ?? 1;
  const size = 24 * k;
  const write = o.write ?? 1;
  c.save();
  c.globalAlpha = a;
  c.font = `300 ${size}px "Martian Mono"`;
  const col = o.color ?? CN.note;
  c.fillStyle = col;
  c.strokeStyle = col;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // measure: marks are drawn glyphs ~0.9 em wide
  const tokens = [...text];
  const markW = size * 0.95;
  const widthOf = (ch: string) => (ch === '✓' || ch === '✗' ? markW : c.measureText(ch).width);
  const total = tokens.reduce((s, ch) => s + widthOf(ch), 0);
  let x0 = x;
  if (o.align === 'right') x0 = x - total;
  else if (o.align === 'center') x0 = x - total / 2;
  // soft dark halo so the hairline reads on bright grass or sky
  c.shadowColor = 'rgba(2,4,8,0.85)';
  c.shadowBlur = 8 * k;
  const n = tokens.length;
  const shown = write * n;
  let cx = x0;
  c.lineWidth = Math.max(1.2, 1.6 * k);
  for (let i = 0; i < n; i++) {
    const ch = tokens[i];
    const p = Math.max(0, Math.min(1, shown - i));
    if (p <= 0) break;
    if (ch === '✓') penTick(c, cx + size * 0.05, y, size * 0.85, p);
    else if (ch === '✗') penCross(c, cx + size * 0.1, y, size * 0.72, p);
    else {
      c.globalAlpha = a * Math.min(1, p * 1.6);
      c.fillText(ch, cx, y);
      c.globalAlpha = a;
    }
    cx += widthOf(ch);
  }
  if (o.strike && o.strike > 0) {
    c.lineWidth = Math.max(1.4, 2 * k);
    strokePath(c, [[x0 - size * 0.15, y - size * 0.3], [x0 + total * 0.5, y - size * 0.36], [x0 + total + size * 0.15, y - size * 0.28]], o.strike);
  }
  if (o.leader && write > 0.3) {
    c.shadowBlur = 4 * k;
    c.lineWidth = Math.max(1, 1.1 * k);
    c.globalAlpha = a * 0.75 * Math.min(1, (write - 0.3) / 0.3);
    const faceRight = o.align === 'right' || o.leader.x > x0 + total + LEADER_GAP * size;
    const lx = faceRight ? x0 + total + LEADER_GAP * size : x0 - LEADER_GAP * size;
    const ly = y - size * 0.32;
    const tx = o.leader.x;
    const ty = o.leader.y;
    const d = Math.hypot(tx - lx, ty - ly) || 1;
    const ex = tx - ((tx - lx) / d) * 14 * k;
    const ey = ty - ((ty - ly) / d) * 14 * k;
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(ex, ey);
    c.stroke();
    c.beginPath();
    c.arc(tx, ty, 4 * k, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  return total;
}
