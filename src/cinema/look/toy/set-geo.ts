import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * THE SET'S MODELLED SHAPES (r3:set): small geometry builders the props and the dressing share. Everything is plain
 * position / normal / uv (what SetKit.mergeStatic keeps), built once.
 *
 *   loft(rings)            a skin over closed rings of points (leaves, folds, handles)
 *   cardPanel(sx, sy, sz)  a slab of corrugated board: its two faces (kraft UVs in metres) and its four edges (flute UVs)
 *   rosette(o)             a succulent's rosette: spiralled, cupped, pointed leaves
 *   spiral(o)              a notebook's wire binding
 */

/**
 * a skin over `rings` (each a closed loop of the same number of points, in order): u runs along the rings (0..1), v
 * round each (0..1). `capStart` / `capEnd` close an end with a fan to the ring's centre (or to the given point).
 */
export function loft(rings: THREE.Vector3[][], o: { capStart?: boolean | THREE.Vector3; capEnd?: boolean | THREE.Vector3 } = {}): THREE.BufferGeometry {
  const R = rings.length, M = rings[0].length;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < R; i++)
    for (let k = 0; k <= M; k++) {
      const p = rings[i][k % M];
      pos.push(p.x, p.y, p.z);
      uv.push(i / (R - 1), k / M);
    }
  const W = M + 1;
  for (let i = 0; i < R - 1; i++)
    for (let k = 0; k < M; k++) {
      const a = i * W + k, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const cap = (i: number, at: boolean | THREE.Vector3, flip: boolean) => {
    const c = at instanceof THREE.Vector3 ? at : rings[i].reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / M);
    const ci = pos.length / 3;
    pos.push(c.x, c.y, c.z);
    uv.push(i / (R - 1), 0.25);
    for (let k = 0; k < M; k++) {
      const a = i * W + k, b = a + 1;
      if (flip) idx.push(ci, a, b);
      else idx.push(ci, b, a);
    }
  };
  if (o.capStart) cap(0, o.capStart, false);
  if (o.capEnd) cap(R - 1, o.capEnd, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam (k = 0 and k = M are the same point): average their normals so the skin shades as one
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < R; i++) {
    const a = i * W, b = i * W + M;
    const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/** corrugated board's flute pitch along an edge (m) and the kraft texture's tile (m): the UVs' units */
export const CARD = { pitch: 0.0085, tile: 0.256 };

/**
 * a slab of corrugated board, sx × sy × sz (its thinnest side is its thickness): `face` its two liners (UVs in kraft
 * tiles, the flutes running along the slab's `fluteAxis`), `edge` its four cut edges (u: flutes along the edge, v: across
 * the thickness). Sharp corners, as cut board has.
 */
export function cardPanel(sx: number, sy: number, sz: number): { face: THREE.BufferGeometry; edge: THREE.BufferGeometry } {
  const size = [sx, sy, sz];
  const thin = size.indexOf(Math.min(sx, sy, sz));
  const box = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
  const P = box.getAttribute('position'), N = box.getAttribute('normal');
  const out = { face: { pos: [] as number[], nrm: [] as number[], uv: [] as number[] }, edge: { pos: [] as number[], nrm: [] as number[], uv: [] as number[] } };
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)];
    const nv = [N.getX(i), N.getY(i), N.getZ(i)];
    const na = nv.findIndex((v) => Math.abs(v) > 0.5);
    const isFace = na === thin;
    const t = isFace ? out.face : out.edge;
    t.pos.push(p[0], p[1], p[2]);
    t.nrm.push(nv[0], nv[1], nv[2]);
    if (isFace) {
      const [a, b] = [0, 1, 2].filter((k) => k !== thin);
      t.uv.push(p[a] / CARD.tile + 0.37, p[b] / CARD.tile + 0.21);
    } else {
      const along = [0, 1, 2].find((k) => k !== thin && k !== na)!;
      t.uv.push(p[along] / CARD.pitch, p[thin] / size[thin] + 0.5);
    }
  }
  const mk = (t: { pos: number[]; nrm: number[]; uv: number[] }) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t.uv, 2));
    return g;
  };
  return { face: mk(out.face), edge: mk(out.edge) };
}

/**
 * a succulent's rosette (an echeveria), its heart at the origin, growing up +y: `n` leaves on a golden-angle spiral,
 * the outer ones long, wide and nearly flat, the inner ones small and upright. Each leaf is a fleshy spatula: narrow
 * at the base, widest two-thirds out, a pointed tip, a keeled underside, a cupped top, curling up along its length.
 * UV: u base to tip, v round the section (0.25 the top's middle, 0.75 the keel): set-tex succulentLeaf maps |v| across.
 */
export function rosette(o: { n?: number; r?: number; seed?: number } = {}): THREE.BufferGeometry {
  const n = o.n ?? 30, R = o.r ?? 0.085;
  const GA = Math.PI * (3 - Math.sqrt(5));
  const hash = (i: number) => {
    const s = Math.sin((i + 1) * 127.1 + (o.seed ?? 3) * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const leaves: THREE.BufferGeometry[] = [];
  const NU = 9, NV = 10;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1); // 0 the outermost (oldest) … 1 the heart
    const len = R * (1.0 - 0.8 * Math.pow(s, 0.85)) * (0.92 + 0.16 * hash(i));
    const wid = len * (0.52 + 0.1 * (1 - s));
    const thick = len * 0.13 + 0.002;
    const elev = THREE.MathUtils.degToRad(8 + 76 * Math.pow(s, 0.8) + 6 * (hash(i + 40) - 0.5));
    const curl = 0.5 * (1 - 0.5 * s);
    const az = i * GA;
    const r0 = 0.012 * (1 - s) + 0.002;
    const y0 = 0.02 * s;
    const rings: THREE.Vector3[][] = [];
    // the leaf's spine in its own plane (out along +x, up +y), bending up along its length
    let sx = 0, sy = 0;
    for (let a = 0; a <= NU; a++) {
      const u = a / NU;
      const ang = elev + curl * u * u;
      if (a > 0) {
        sx += (Math.cos(ang) * len) / NU;
        sy += (Math.sin(ang) * len) / NU;
      }
      const w = (wid / 2) * (0.28 * (1 - u) + Math.pow(Math.sin(Math.PI * Math.pow(Math.min(u, 0.999), 1.45)), 0.75)) * (u > 0.9 ? 1 - ((u - 0.9) / 0.1) * 0.85 : 1);
      const tk = thick * (1 - 0.75 * u * u);
      const nx = -Math.sin(ang), ny = Math.cos(ang); // the section's "up" (the leaf's top side)
      const ring: THREE.Vector3[] = [];
      for (let k = 0; k < NV; k++) {
        const t = (k / NV) * Math.PI * 2;
        const c = Math.cos(t), sn = Math.sin(t);
        const across = c * w;
        // top: nearly flat and cupped (the margins rise); underside: a round keel
        const up = sn > 0 ? sn * tk * 0.35 + 0.22 * w * c * c : sn * tk;
        ring.push(new THREE.Vector3(sx + nx * up, sy + ny * up, across));
      }
      rings.push(ring);
    }
    const tipAng = elev + curl;
    const tip = new THREE.Vector3(sx + Math.cos(tipAng) * len * 0.035, sy + Math.sin(tipAng) * len * 0.035, 0);
    const g = loft(rings, { capEnd: tip, capStart: true });
    // the loft's v (0..1 round the section) becomes the distance from the leaf's middle line (0.5 middle … 0 / 1 margins)
    const uvA = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < uvA.count; k++) {
      const t = uvA.getY(k) * Math.PI * 2;
      uvA.setXY(k, 0.5 + 0.5 * Math.cos(t), uvA.getX(k));
    }
    g.translate(r0, y0, 0);
    g.rotateY(-az);
    leaves.push(g);
  }
  const all = mergeGeometries(leaves, false)!;
  return all;
}

/** a wire spiral binding: `n` rings of radius `r` (wire `wire`) spaced `pitch` along +y from the origin, each ring in a plane across y (round z) */
export function spiral(o: { n: number; r: number; wire: number; pitch: number }): THREE.BufferGeometry {
  const rings: THREE.BufferGeometry[] = [];
  for (let i = 0; i < o.n; i++) {
    const t = new THREE.TorusGeometry(o.r, o.wire, 5, 14);
    t.rotateX(Math.PI / 2);
    t.rotateZ(0.12);
    t.translate(0, i * o.pitch, 0);
    rings.push(t);
  }
  return mergeGeometries(rings, false)!;
}
