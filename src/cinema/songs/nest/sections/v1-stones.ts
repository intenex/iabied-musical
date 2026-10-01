import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * RIVER STONES (builder B's own: the star-sized nest of septillions, and the
 * stand-in nests until builder A's heroes/cn-nest.ts lands). Smooth, slightly
 * flattened pebbles: an icosphere pushed by low-frequency noise, squashed,
 * with a faint albedo mottling in vertex colour. Deterministic (seeded).
 */

function h3(x: number, y: number, z: number, s: number) {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453;
  return v - Math.floor(v);
}
function vn(x: number, y: number, z: number, s: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => h3(ix + dx, iy + dy, iz + dz, s);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), ux), l(c(0, 1, 0), c(1, 1, 0), ux), uy), l(l(c(0, 0, 1), c(1, 0, 1), ux), l(c(0, 1, 1), c(1, 1, 1), ux), uy), uz);
}

/** one pebble, about 1 unit across (x), flattened in y */
export function stoneGeometry(seed: number, detail = 3): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(0.5, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const sx = 0.9 + 0.35 * h3(seed, 1, 2, 3);
  const sy = 0.45 + 0.25 * h3(seed, 4, 5, 6);
  const sz = 0.65 + 0.3 * h3(seed, 7, 8, 9);
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = vn(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6, seed) - 0.5;
    const n2 = vn(v.x * 4 + seed * 3, v.y * 4, v.z * 4, seed + 1) - 0.5;
    const r = 0.5 * (1 + 0.22 * n + 0.05 * n2);
    // a flatter base and top, like a river-worn pebble
    const y = v.y * r * sy;
    p.setXYZ(i, v.x * r * sx, Math.sign(y) * Math.pow(Math.abs(y) / (0.5 * sy), 0.85) * 0.5 * sy, v.z * r * sz);
    const m = 0.85 + 0.25 * (vn(v.x * 7 + seed, v.y * 7, v.z * 7, seed + 2) - 0.5) + 0.08 * h3(i, seed, 0, 1);
    col[i * 3] = m;
    col[i * 3 + 1] = m * 0.98;
    col[i * 3 + 2] = m * 0.95;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** a few pebble shapes to pick from */
export function stoneSet(n: number, detail = 3, seed0 = 1): THREE.BufferGeometry[] {
  return Array.from({ length: n }, (_, i) => stoneGeometry(seed0 + i * 7.31, detail));
}

/** wet river stone (assign cin.envMap so the env doesn't flood it) */
export function stoneMaterial(env: THREE.Texture, o: { color?: string; envAmt?: number; wet?: number } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.color ?? '#8f897f'),
    vertexColors: true,
    roughness: 0.55,
    metalness: 0,
    clearcoat: o.wet ?? 0.5,
    clearcoatRoughness: 0.35,
  });
  m.envMap = env;
  m.envMapIntensity = o.envAmt ?? 0.04;
  return m;
}
