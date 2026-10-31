import * as THREE from 'three';
import { groundY } from '../../../heroes/cn-world.ts';
import { stoneMaterial, vn2, h1 } from './v3-set.ts';

/**
 * V3 F's LEDGE (sweep 7): the outcrop the flock stands on, "We agree on nests because we hatched with the same
 * hearts inside". It was a squashed pebble (a flat slab with a rounded underside that went to black, 9:16's whole
 * lower half). Now it's a shelf of bedded stone breaking out of the turf on the crest:
 *   - a flat, weathered top (the birds' feet and the compasses stand on it: flat to ±2 mm across `back`..`front`),
 *     crossed by the joints' fine cracks;
 *   - a rounded, chipped lip with an undercut under it (a shadow line that says "ledge" at any size);
 *   - a front face of bedding layers, each stepping in or out a little, dipping gently along the row, split into
 *     blocks by vertical joints, damp streaks running down it, moss where it meets the turf;
 *   - broken, tapering ends that run into the ground.
 * Light (designed, on this rock only): the moon behind the row rims the lip and sheens the top; the open night sky
 * fills the faces softly from above (`sky`: the step tops catch it, the undercuts stay dark, so the bedding reads);
 * each compass, as its needle settles on the warm star, lays a small warm pool on the stone at its foot (`pool`).
 *
 *   const ledge = new FlockLedge(env, top)     // top: the world point at the middle of the row's line on the top
 *   group.add(ledge.mesh)
 *   ledge.update(pools)                        // pools: [{ at: world point, k: 0..1 }] (at most POOLS)
 *
 * Units: metres; the row runs along world x, the camera side is +z (v3.ts F).
 */
export const LEDGE = {
  /** half its length along the row (m); each end breaks off up to `endJag` further, in steps by layer */
  half: 2.25,
  endJag: 0.4,
  /** the round-over of each end (m) */
  cap: 0.3,
  /** the flat top's back and front edges (z from the row's line; the birds stand at z -0.08..0, the compasses +0.05..+0.13) */
  back: -0.3,
  front: 0.27,
  /** the lip: its radius (m); the face under the lip's own layer recedes this far (the undercut's shadow line) */
  lipR: 0.03,
  undercut: 0.035,
  /** the cap rock's thickness (m) */
  capRock: 0.12,
  /** bedding: each layer's thickness range (m), how far each steps in or out (m), the dip along the row (m per m);
   *  `bulge`: each layer's face weathers round (m at its middle), so its upper half catches the sky and its lower
   *  half falls into shade: sculpted beds, never stripes */
  layer: [0.15, 0.28] as [number, number],
  step: 0.04,
  dip: 0.035,
  bulge: [0.03, 0.055] as [number, number],
  /** each block between two joints sits this much higher or lower (m, ±): the lip isn't one straight line */
  blockTop: 0.022,
  /** vertical joints: their spacing range (m), depth into the face (m), width (m); a joint splits a bed only now and
   *  then (`through`: the share of beds it cuts), so the face reads as one weathered mass, never as courses of bricks */
  joint: [0.6, 1.5] as [number, number],
  jointDepth: 0.03,
  jointW: 0.016,
  through: 0.3,
  /** how far the faces lean out toward the base (m over the whole height): the face leans back into the light */
  foot: 0.1,
  /** how deep the rock runs under the turf (m) */
  bury: 0.16,
  /** sampling: along the row (m) and down the front face (samples) */
  dx: 0.012,
  faceN: 84,
  /** the moonlit sky's soft fill on the rock (linear radiance × albedo; scaled by how much a face looks up), and the
   *  bounce off the moonlit meadow in front onto the faces that look at it (+z) */
  sky: [0.15, 0.19, 0.3] as [number, number, number],
  bounce: [0.1, 0.12, 0.1] as [number, number, number],
  /** the warm pool at a settled compass's foot: colour (linear), radius (m), peak (× albedo) */
  pool: { color: [1.0, 0.52, 0.2] as [number, number, number], r: 0.12, k: 3.0 },
  /** damp streaks down the front face: how many across a metre (the noise's frequency), each one's length range down
   *  from the lip (m), how much darker at its heart */
  streak: { freq: 9, len: [0.1, 0.42] as [number, number], k: 0.26 },
  /** the stone's wet coat (v3-set's rock has 0.15) */
  coat: 0.0,
  /** its specular (1 = the default): the top seen at a grazing angle against the moon went to one white sheen */
  spec: 0.3,
};
export const POOLS = 8;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** the bedding: layer boundaries (depth below the top, m) */
function layerDepths(seed: number) {
  const d = [0, LEDGE.capRock];
  let k = 2;
  while (d[d.length - 1] < 1.2) {
    d.push(d[d.length - 1] + LEDGE.layer[0] + (LEDGE.layer[1] - LEDGE.layer[0]) * h1(k * 3.7 + seed));
    k++;
  }
  return d;
}
/** the joints along the row (x, m) */
function jointXs(seed: number) {
  const xs: number[] = [];
  let x = -LEDGE.half - LEDGE.endJag + 0.2 * h1(seed);
  let m = 0;
  while (x < LEDGE.half + LEDGE.endJag) {
    xs.push(x);
    x += LEDGE.joint[0] + (LEDGE.joint[1] - LEDGE.joint[0]) * h1(m * 5.3 + seed * 1.7);
    m++;
  }
  return xs;
}

const SEED = 3.1;
const DEPTHS = layerDepths(SEED);
const JOINTS = jointXs(SEED);
/** the block (between two joints) that row position x is in, and the signed distance to the nearest joint */
function blockAt(x: number, wob: number) {
  let near = Infinity;
  let m = 0;
  for (let j = 0; j < JOINTS.length; j++) {
    const jx = JOINTS[j] + wob * (j % 2 ? 1 : -1);
    if (Math.abs(x - jx) < Math.abs(near)) near = x - jx;
    if (x > jx) m = j;
  }
  return { m, near };
}
/** block m's top offset (m) */
const blockLift = (m: number) => (h1(m * 3.3 + SEED * 2.1) - 0.5) * 2 * LEDGE.blockTop;
/** how much of the block lift reaches row position x (eased across each joint over 1.5 cm) */
function liftAt(x: number) {
  const { m, near } = blockAt(x, 0);
  const own = blockLift(m);
  const nb = blockLift(near > 0 ? m - 1 : m + 1);
  const k = Math.min(1, Math.abs(near) / 0.015);
  return nb + (own - nb) * (0.5 + 0.5 * (k * k * (3 - 2 * k)));
}
/** the ledge's top at (x, z) in its own frame (y = 0 at the row's line on the middle block, give or take the blocks'
 *  lifts): where a bird's feet or a compass's foot go (v3.ts flockSpot) */
export function ledgeTopAt(x: number, z: number) {
  const { near } = blockAt(x, 0.02 * vn2(z * 9, 0.7));
  return liftAt(x) + 0.0015 * vn2(x * 9, z * 9) + 0.0008 * vn2(x * 37, z * 37) - 0.004 * Math.exp(-((near / 0.005) ** 2));
}

/**
 * The ledge's geometry in the frame of `top` (origin = the top at the row's line; y up; +z toward the camera):
 * a lofted cross-section (back face, back edge, top, lip, front face) swept along x, its bottom buried under the
 * real ground at every column, rounded and broken off at the ends.
 */
export function ledgeGeometry(top: THREE.Vector3, seed = SEED) {
  const L = LEDGE;
  const depths = DEPTHS;
  const joints = JOINTS;
  const xMax = L.half + L.endJag;
  const nx = Math.ceil((2 * xMax) / L.dx) + 1;
  // the section's parameter samples: [kind, a] (kind 0 back face (a 0 bottom -> 1 top), 1 back edge, 2 top, 3 lip, 4 front face (a 0 top -> 1 bottom))
  const prof: [number, number][] = [];
  const nBack = 22;
  const nEdge = 5;
  const nTop = 28;
  const nLip = 9;
  for (let i = 0; i < nBack; i++) prof.push([0, i / nBack]);
  for (let i = 0; i < nEdge; i++) prof.push([1, i / nEdge]);
  for (let i = 0; i < nTop; i++) prof.push([2, i / nTop]);
  for (let i = 0; i < nLip; i++) prof.push([3, i / nLip]);
  for (let i = 0; i <= L.faceN; i++) prof.push([4, i / L.faceN]);
  const np = prof.length;
  const pos = new Float32Array(nx * np * 3);

  /** which layer a depth falls in, and the step offset there (blended across the boundary, with a groove) */
  const layerAt = (d: number) => {
    let k = 0;
    while (k < depths.length - 2 && d >= depths[k + 1]) k++;
    return k;
  };
  const stepOf = (k: number, x: number, side: number) => {
    if (k === 0) return 0;
    if (k === 1) return -L.undercut * (0.75 + 0.5 * h1(side * 3 + 1.1)) + 0.008 * vn2(x * 2.3, side * 4);
    return L.step * ((h1(k * 5.1 + side * 2.7 + seed) - 0.5) * 1.6 + 0.45 * vn2(x * 1.1 + k * 9.3, side * 3.1 + 0.5)) - 0.012;
  };
  /** the face's offset (outward, m) at row position x and depth d below the top; side 1 front, -1 back */
  const faceOffset = (x: number, d: number, side: number) => {
    const dd = d + L.dip * x * side * 0.5 + 0.03 * vn2(x * 0.9, 2.2 + side) + 0.01 * vn2(x * 3.1, 5.7 + side);
    const k = layerAt(dd);
    const into = dd - depths[k];
    let o = stepOf(k, x, side);
    // the boundary with the layer above: a quick step and a fine groove (the bedding plane)
    if (k > 0) {
      o = stepOf(k - 1, x, side) + (o - stepOf(k - 1, x, side)) * smoothstep(0, 0.007, into);
      o -= 0.006 * Math.exp(-((into / 0.006) ** 2));
      // weathered round: the bed bulges out at its middle
      const th = depths[k + 1] - depths[k];
      const bg = L.bulge[0] + (L.bulge[1] - L.bulge[0]) * h1(k * 2.3 + side + seed);
      o += bg * Math.pow(Math.sin(Math.PI * Math.min(1, into / th)), 0.6) * (0.75 + 0.25 * vn2(x * 2.1, k));
    }
    // joints: vertical cracks, wandering a little; each block between two joints sits a touch in or out
    let near = Infinity;
    let m = 0;
    for (let j = 0; j < joints.length; j++) {
      const jx = joints[j] + 0.05 * vn2(dd * 4 + j * 3.3, side) + 0.015 * vn2(dd * 13, j + side);
      const dj = x - jx;
      if (Math.abs(dj) < Math.abs(near)) near = dj;
      if (x > jx) m = j;
    }
    const cuts = h1(m * 7.9 + k * 3.1 + side * 1.3) < L.through || k === 0 ? 1 : 0;
    o += (h1(m * 13.1 + k * 7.7 + side) - 0.5) * 0.014 * cuts;
    o -= L.jointDepth * Math.exp(-((near / L.jointW) ** 2)) * cuts * (k > 0 ? 1 : 0.6);
    // pits and a weathered grain
    o += 0.004 * vn2(x * 23 + side, dd * 23) + 0.0025 * vn2(x * 61, dd * 61 + side);
    return o;
  };

  for (let ix = 0; ix < nx; ix++) {
    const x = -xMax + (2 * xMax * ix) / (nx - 1);
    // the plan's waviness: the front and back faces aren't straight lines
    const wf = 0.03 * vn2(x * 0.8, 1.7) + 0.012 * vn2(x * 2.9, 4.1);
    const wb = 0.04 * vn2(x * 0.7, 5.3);
    const zf = L.front + wf;
    const zb = L.back + wb;
    for (let ip = 0; ip < np; ip++) {
      const [kind, a] = prof[ip];
      let y: number;
      let z: number;
      const bottomAt = (zz: number) => groundY(top.x + x, top.z + zz) - top.y - L.bury;
      if (kind === 0) {
        // back face: from under the turf up to the back edge; it leans back toward its foot
        const yb = bottomAt(zb - L.foot * 1.5);
        y = yb + (-L.lipR - yb) * a;
        const d = -y;
        z = zb - L.foot * 1.5 * smoothstep(0, 1, (d - L.lipR) / (-yb)) - faceOffset(x, d, -1) * 0.7;
      } else if (kind === 1) {
        const th = (a * Math.PI) / 2;
        z = zb + L.lipR * (1 - Math.cos(th));
        y = -L.lipR * (1 - Math.sin(th));
      } else if (kind === 2) {
        z = zb + L.lipR + (zf - L.lipR - (zb + L.lipR)) * a;
        y = ledgeTopAt(x, z);
      } else if (kind === 3) {
        // the lip: a round-over, chipped here and there
        const th = (a * Math.PI) / 2;
        const chip = 0.012 * Math.max(0, vn2(x * 6.1, 9.2)) ** 1.5;
        z = zf - L.lipR + L.lipR * Math.sin(th) - chip * Math.sin(th);
        y = -L.lipR * (1 - Math.cos(th)) - chip * (1 - Math.cos(th));
      } else {
        // the front face: the bedding, top to the turf
        const yb = bottomAt(zf + L.foot);
        y = -L.lipR + (yb + L.lipR) * a;
        const d = -y;
        z = zf + faceOffset(x, d, 1) + L.foot * smoothstep(0.15, 1, (d - L.lipR) / Math.max(0.05, -yb));
      }
      // the ends: each layer breaks off at its own place; the section rounds over and down into the ground there
      const d = Math.max(0, -y);
      const kL = layerAt(d);
      const side = x < 0 ? -1 : 1;
      const end = L.half + L.endJag * (0.35 + 0.65 * h1(kL * 2.9 + side * 4.4 + seed)) + 0.04 * vn2(y * 9, side * 2);
      const q = Math.min(1, Math.max(0, (Math.abs(x) - (end - L.cap)) / L.cap));
      if (q > 0) {
        const f = Math.sqrt(Math.max(0, 1 - q * q));
        const zc = (zb + zf) * 0.5;
        const yb = bottomAt(zc);
        z = zc + (z - zc) * (0.35 + 0.65 * f);
        y = yb + (y - yb) * f;
      }
      if (kind !== 2) y += liftAt(x) * Math.exp(-Math.max(0, -y) / 0.12);
      const o = (ix * np + ip) * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = z;
    }
  }
  const idx: number[] = [];
  for (let ix = 0; ix < nx - 1; ix++)
    for (let ip = 0; ip < np - 1; ip++) {
      const a = ix * np + ip;
      const b = (ix + 1) * np + ip;
      // outward winding: the section runs back -> top -> front (+z on the top) and the columns run +x, so
      // (a, a+1, b) has the normal (section × x) = +y on the top: out of the rock
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * The ledge's stone: v3-set's weathered rock (mottle, lichen, quartz speck, the world-space bump) plus the bedding's
 * banding, damp streaks down the faces, moss at the foot, the sky's soft fill and the compasses' warm pools.
 */
export function ledgeMaterial(env: THREE.Texture) {
  const m = stoneMaterial(env, '#5b564e', 0.8, 2.6, 1.15);
  // dry rock: no wet coat, so at the low lens's grazing angle the top shows its grain and lichen in the moonlight
  // instead of one bright sheen (that sheen was most of what read as a flat slab)
  m.clearcoat = LEDGE.coat;
  m.specularIntensity = LEDGE.spec;
  const pools = Array.from({ length: POOLS }, () => new THREE.Vector4(0, 0, 0, 0));
  const base = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uSky = { value: new THREE.Vector3(...LEDGE.sky) };
    sh.uniforms.uBounce = { value: new THREE.Vector3(...LEDGE.bounce) };
    sh.uniforms.uPools = { value: pools };
    sh.uniforms.uPoolCol = { value: new THREE.Vector3(...LEDGE.pool.color) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uSky, uBounce, uPoolCol; uniform vec4 uPools[${POOLS}];`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           // the bedding: faint bands by depth, dipping a little along the row; damp streaks down the faces;
           // dark moss where the rock meets the turf (vSO is the ledge's own frame: y = 0 on the top)
           float bd = -vSO.y + 0.035 * vSO.x * 0.5 + 0.01 * v3n(vSO * 2.0);
           float band = v3n(vec3(bd * 26.0, 0.0, 1.7));
           diffuseColor.rgb *= 0.93 + 0.14 * band;
           // damp streaks: a few, wandering, each running down from the lip to its own length and fading (they were
           // full-height dark bars every ~20 cm, so 9:16's face read as a barred wall)
           float sx = vSO.x * ${LEDGE.streak.freq.toFixed(2)} + 0.7 * v3n(vec3(vSO.x * 3.0, vSO.y * 5.0, 7.3));
           float slen = ${LEDGE.streak.len[0].toFixed(3)} + ${(LEDGE.streak.len[1] - LEDGE.streak.len[0]).toFixed(3)} * v3n(vec3(floor(sx), 0.0, 5.9));
           float streak = smoothstep(0.66, 0.9, v3n(vec3(sx, vSO.y * 1.2, 3.1))) * smoothstep(0.02, 0.07, -vSO.y) * (1.0 - smoothstep(slen * 0.45, slen, -vSO.y));
           diffuseColor.rgb *= 1.0 - ${LEDGE.streak.k.toFixed(3)} * streak;
           float moss = smoothstep(-0.36, -0.5, vSO.y) * (0.6 + 0.4 * v3n(vSO * 14.0));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.065, 0.035), moss * 0.7);
         }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           vec3 nW = inverseTransformDirection(normal, viewMatrix);
           // the open sky's fill: strongest on what looks up, a little on the faces, none from below
           reflectedLight.indirectDiffuse += diffuseColor.rgb * uSky * (0.32 + 0.68 * clamp(nW.y, 0.0, 1.0)) * (0.55 + 0.45 * clamp(nW.y + 1.0, 0.0, 1.0));
           reflectedLight.indirectDiffuse += diffuseColor.rgb * uBounce * clamp(nW.z, 0.0, 1.0) * (1.0 - clamp(abs(nW.y), 0.0, 1.0));
           // the warm pools at the compasses' feet (light from a little above: on the top, not the faces)
           float pk = 0.0;
           for (int i = 0; i < ${POOLS}; i++) {
             vec4 p = uPools[i];
             if (p.w <= 0.0) continue;
             float d = length(vSO - p.xyz);
             pk += p.w * exp(-d * d / ${(LEDGE.pool.r * LEDGE.pool.r).toFixed(5)});
           }
           reflectedLight.directDiffuse += diffuseColor.rgb * uPoolCol * pk * ${LEDGE.pool.k.toFixed(3)} * clamp(nW.y * 0.8 + 0.2, 0.0, 1.0);
         }`,
      );
  };
  m.customProgramCacheKey = () => 'cn-v3-ledge';
  return { material: m, pools };
}

/** the flock's ledge: the mesh, placed at `top`; update() sets the warm pools */
export class FlockLedge {
  mesh: THREE.Mesh;
  private pools: THREE.Vector4[];
  private top: THREE.Vector3;
  constructor(env: THREE.Texture, top: THREE.Vector3) {
    this.top = top.clone();
    const { material, pools } = ledgeMaterial(env);
    this.pools = pools;
    this.mesh = new THREE.Mesh(ledgeGeometry(this.top), material);
    this.mesh.position.copy(this.top);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /** pools: world points on the top and their strength 0..1 */
  update(pools: { at: THREE.Vector3; k: number }[]) {
    for (let i = 0; i < POOLS; i++) {
      const p = pools[i];
      if (!p) this.pools[i].set(0, 0, 0, 0);
      else this.pools[i].set(p.at.x - this.top.x, p.at.y - this.top.y, p.at.z - this.top.z, p.k);
    }
  }
}
