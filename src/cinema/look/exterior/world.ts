import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STREET_Y } from '../toy/set-city.ts';
import { WINDOW } from '../toy/set-layout.ts';
import { exMat, windowMat, spillMat, type ExOpts } from './shade.ts';

/**
 * THE STREET OUTSIDE THE KITCHEN: Felix's building (the kitchen is the window
 * at floor 0, column 2), its neighbours, the towers behind, and the street three floors
 * below (toy-set's city across the street stays as it is: set-city.ts).
 *
 * Every building face lies in a plane z = const facing -z (the city side).
 * The kitchen's own walls end at z = -2.6; Felix's facade stands 4 cm proud of
 * them, with real holes for the kitchen and the four story windows (ROOMS) and
 * flush, ray-traced windows everywhere else (shade.ts windowMat).
 */

/** Felix's building: its facade plane, columns (window centres) and floors (3.2 m, floor 0 = the kitchen) */
export const FACADE_Z = -2.64;
export const FLOOR_H = 3.2;
export const COLS = [-6.75, -3.75, -0.75, 2.25, 5.25];
export const BLD = { x0: -8.25, x1: 6.75, roof: 4 * FLOOR_H, floorMin: Math.round(STREET_Y / FLOOR_H) };
/** a window opening relative to its floor: the kitchen's own (x ±0.9, sill 0.9, head 2.3) */
export const WIN = { w: WINDOW.x1 - WINDOW.x0, y0: WINDOW.y0, y1: WINDOW.y1 };
/** the windows with real rooms behind them: [floor, column] */
export const ROOMS = {
  kitchen: [0, 2],
  programmer: [3, 4],
  couple: [2, 3],
  nurse: [1, 2],
  okafor: [-1, 2],
} as const;
export type RoomName = keyof typeof ROOMS;

export const winCenter = (floor: number, col: number) => new THREE.Vector3(COLS[col], floor * FLOOR_H + (WIN.y0 + WIN.y1) / 2, FACADE_Z);

export interface World {
  root: THREE.Group;
  /** per-window state the look drives (flush windows) */
  windows: THREE.InstancedMesh;
  winInfo: { floor: number; bld: number; x: number; seed: number }[];
  /** the hole windows' glass sheets (opacity per frame) */
  glass: THREE.MeshBasicMaterial;
  streetLamps: THREE.Vector3[];
  lampGlow: THREE.MeshBasicMaterial;
  /** the shop's awning and window (open in the morning) */
  shop: { window: THREE.ShaderMaterial };
  /** every building's volume (world), for the look's shutter estimate (STROBE: how far behind the frame the city stands) */
  boxes: THREE.Box3[];
}

const rb = (w: number, h: number, d: number, r = 0.04, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

function place(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  return g.clone().translate(x, y, z);
}

function merged(parts: THREE.BufferGeometry[], m: THREE.Material, parent: THREE.Object3D, name = '') {
  const norm = parts.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(norm), m);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

interface BuildingSpec {
  x0: number;
  x1: number;
  roof: number;
  /** its facade plane */
  z: number;
  depth: number;
  mat: ExOpts;
  trim: number;
  /** window columns (centres) */
  cols: number[];
  floorMin: number;
  holes?: [number, number][];
  /** cornice and string courses */
  courses?: boolean;
}

export function buildWorld(): World {
  const root = new THREE.Group();
  root.name = 'exterior';
  const winInfo: World['winInfo'] = [];
  const winMats: THREE.Matrix4[] = [];
  const frameParts: THREE.BufferGeometry[] = [];
  const trimParts = new Map<number, THREE.BufferGeometry[]>();
  const addTrim = (col: number, g: THREE.BufferGeometry) => {
    if (!trimParts.has(col)) trimParts.set(col, []);
    trimParts.get(col)!.push(g);
  };

  const buildings: BuildingSpec[] = [
    // Felix's: warm terracotta brick, cream trim
    { x0: BLD.x0, x1: BLD.x1, roof: BLD.roof, z: FACADE_Z, depth: 14, mat: { color: 0xa65a43, pattern: 'brick', seed: 1 }, trim: 0xe8dcc4, cols: COLS, floorMin: BLD.floorMin, holes: Object.values(ROOMS) as unknown as [number, number][], courses: true },
    // left: a lower teal stucco walk-up, set forward
    { x0: -20.2, x1: BLD.x0 - 0.05, roof: 2 * FLOOR_H, z: FACADE_Z - 0.35, depth: 14, mat: { color: 0x4f7d7a, pattern: 'stucco', seed: 2 }, trim: 0xd9d2c0, cols: [-18.4, -15.4, -12.4, -9.4], floorMin: BLD.floorMin, courses: true },
    // right: a taller ochre brick block, set back
    { x0: BLD.x1 + 0.05, x1: 19.5, roof: 6 * FLOOR_H, z: FACADE_Z + 0.3, depth: 14, mat: { color: 0xc18a3e, pattern: 'brick', seed: 3, brick: [0.46, 0.2] }, trim: 0xf0e6d0, cols: [8.4, 11.4, 14.4, 17.4], floorMin: BLD.floorMin, courses: true },
    // further out
    { x0: -33, x1: -20.25, roof: 5 * FLOOR_H, z: FACADE_Z - 0.1, depth: 14, mat: { color: 0x7a4b5a, pattern: 'brick', seed: 4 }, trim: 0xe6d9c8, cols: [-31.2, -28.2, -25.2, -22.2], floorMin: BLD.floorMin, courses: true },
    { x0: 19.55, x1: 31, roof: 3 * FLOOR_H, z: FACADE_Z - 0.2, depth: 14, mat: { color: 0x5e6f8f, pattern: 'stucco', seed: 5 }, trim: 0xe0dccd, cols: [21.3, 24.3, 27.3, 30.0], floorMin: BLD.floorMin, courses: true },
  ];

  // across the street: a row of lower walk-ups and shops facing Felix's building, in front of toy-set's city
  // (built like the others, facing -z at +z, in a group turned round to face +z at -z)
  const across: BuildingSpec[] = [];
  {
    const pal: ExOpts[] = [
      { color: 0x6b8f71, pattern: 'stucco', seed: 21 },
      { color: 0x9b5a48, pattern: 'brick', seed: 22 },
      { color: 0xd1a35a, pattern: 'stucco', seed: 23 },
      { color: 0x5d6d92, pattern: 'brick', seed: 24 },
      { color: 0xb87766, pattern: 'stucco', seed: 25 },
    ];
    let x = -46;
    let i = 0;
    while (x < 46) {
      const n = 3 + (i % 3);
      const w = n * 3 + 0.6;
      const cols = Array.from({ length: n }, (_, k) => x + 1.8 + k * 3);
      across.push({ x0: x, x1: x + w, roof: STREET_Y + 2.8 + (2 + ((i * 7) % 3)) * FLOOR_H - 0.4, z: 14.9, depth: 10, mat: pal[i % pal.length], trim: 0xe9dfca, cols, floorMin: BLD.floorMin, courses: true });
      x += w + 0.05;
      i++;
    }
  }
  const acrossGroup = new THREE.Group();
  acrossGroup.rotation.y = Math.PI;
  root.add(acrossGroup);
  const allB = [...buildings.map((b) => ({ b, parent: root })), ...across.map((b) => ({ b, parent: acrossGroup as THREE.Object3D }))];
  for (const [bi, { b, parent }] of allB.entries()) {
    const R = parent === root ? null : new THREE.Matrix4().makeRotationY(Math.PI);
    const trim = (col: number, g: THREE.BufferGeometry) => addTrim(col, R ? g.applyMatrix4(R) : g);
    const m = exMat({ ...b.mat, colX0: R ? -b.cols[0] : b.cols[0] });
    const top = b.roof;
    const H = top - STREET_Y;
    // the facade face, with holes where a real room sits behind it
    const shape = new THREE.Shape();
    shape.moveTo(b.x0, STREET_Y);
    shape.lineTo(b.x1, STREET_Y);
    shape.lineTo(b.x1, top);
    shape.lineTo(b.x0, top);
    shape.closePath();
    for (const [f, c] of b.holes ?? []) {
      const x = b.cols[c], y = f * FLOOR_H;
      const h = new THREE.Path();
      h.moveTo(x - WIN.w / 2, y + WIN.y0);
      h.lineTo(x - WIN.w / 2, y + WIN.y1);
      h.lineTo(x + WIN.w / 2, y + WIN.y1);
      h.lineTo(x + WIN.w / 2, y + WIN.y0);
      h.closePath();
      shape.holes.push(h);
    }
    const face = new THREE.ShapeGeometry(shape);
    // ShapeGeometry faces +z; we need -z: mirror z by rotating about x twice is identity, so flip the winding instead
    const idx = face.index!;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, a);
    }
    const nrm = face.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 0, -1);
    face.translate(0, 0, b.z);
    const faceMesh = new THREE.Mesh(face, m);
    parent.add(faceMesh);
    // the body behind the face: its two sides and the roof (no front: the face has the holes; no back)
    const zc = b.z + b.depth / 2;
    parent.add(new THREE.Mesh(new THREE.PlaneGeometry(b.depth, H).rotateY(-Math.PI / 2).translate(b.x0, STREET_Y + H / 2, zc), m));
    parent.add(new THREE.Mesh(new THREE.PlaneGeometry(b.depth, H).rotateY(Math.PI / 2).translate(b.x1, STREET_Y + H / 2, zc), m));
    parent.add(new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0, b.depth).rotateX(-Math.PI / 2).translate((b.x0 + b.x1) / 2, top, zc), exMat({ color: 0x4a4644, pattern: 'stucco', rough: 0.9 })));
    // window reveals for the holes (from the face back to the glass plane)
    for (const [f, c] of b.holes ?? []) {
      const x = b.cols[c], y = f * FLOOR_H;
      const isKitchen = f === 0 && c === 2;
      const z0 = b.z, z1 = isKitchen ? -2.6 : WINDOW.glassZ;
      const d = z1 - z0, zc = (z0 + z1) / 2;
      const lin = exMat({ color: b.mat.color, pattern: 'plain', rough: 0.7 });
      root.add(new THREE.Mesh(new THREE.BoxGeometry(WIN.w, 0.02, d).translate(x, y + WIN.y0 - 0.01, zc), lin));
      root.add(new THREE.Mesh(new THREE.BoxGeometry(WIN.w, 0.02, d).translate(x, y + WIN.y1 + 0.01, zc), lin));
      root.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, WIN.y1 - WIN.y0, d).translate(x - WIN.w / 2 - 0.01, y + (WIN.y0 + WIN.y1) / 2, zc), lin));
      root.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, WIN.y1 - WIN.y0, d).translate(x + WIN.w / 2 + 0.01, y + (WIN.y0 + WIN.y1) / 2, zc), lin));
    }
    // per floor: string course, sills, lintels, and the flush windows
    for (let f = b.floorMin; f * FLOOR_H + FLOOR_H <= top + 0.01; f++) {
      const y = f * FLOOR_H;
      if (b.courses && f > b.floorMin) trim(b.trim, place(rb(b.x1 - b.x0 + 0.1, 0.16, 0.12, 0.05), (b.x0 + b.x1) / 2, y + 0.02, b.z - 0.06));
      for (const [ci, x] of b.cols.entries()) {
        const hole = (b.holes ?? []).some(([hf, hc]) => hf === f && hc === ci);
        // sill and lintel (cream, soft)
        trim(b.trim, place(rb(WIN.w + 0.24, 0.09, 0.2, 0.035), x, y + WIN.y0 - 0.045, b.z - 0.1));
        trim(b.trim, place(rb(WIN.w + 0.3, 0.2, 0.08, 0.035), x, y + WIN.y1 + 0.1, b.z - 0.04));
        if (hole) continue;
        const mtx = new THREE.Matrix4().makeTranslation(x, y + (WIN.y0 + WIN.y1) / 2, b.z - 0.004);
        if (R) mtx.premultiply(R);
        winMats.push(mtx);
        winInfo.push({ floor: f, bld: bi, x, seed: (bi * 97 + f * 13 + ci * 7) % 1000 });
      }
    }
    // the cornice and a parapet cap
    trim(b.trim, place(rb(b.x1 - b.x0 + 0.4, 0.34, 0.5, 0.1), (b.x0 + b.x1) / 2, top - 0.2, b.z - 0.15));
    trim(b.trim, place(rb(b.x1 - b.x0 + 0.2, 0.12, b.depth, 0.05), (b.x0 + b.x1) / 2, top + 0.06, b.z + b.depth / 2));
  }
  for (const [col, parts] of trimParts) merged(parts, exMat({ color: col, pattern: 'plain', rough: 0.5 }), root, 'trim');

  // the hole windows: steel frames like the kitchen's, and their glass
  const steel = exMat({ color: 0x1e2126, rough: 0.35 });
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fb4cc, transparent: true, opacity: 0.06, depthWrite: false });
  for (const [f, c] of Object.values(ROOMS)) {
    if (f === 0 && c === 2) continue; // the kitchen has its own (set-room.ts)
    const x = COLS[c], y = f * FLOOR_H, z = WINDOW.glassZ, fw = 0.045, w = WIN.w, x0 = x - w / 2, x1 = x + w / 2;
    frameParts.push(place(new THREE.BoxGeometry(w, fw, 0.06), x, y + WIN.y0 + fw / 2, z));
    frameParts.push(place(new THREE.BoxGeometry(w, fw, 0.06), x, y + WIN.y1 - fw / 2, z));
    frameParts.push(place(new THREE.BoxGeometry(fw, WIN.y1 - WIN.y0, 0.06), x0 + fw / 2, y + (WIN.y0 + WIN.y1) / 2, z));
    frameParts.push(place(new THREE.BoxGeometry(fw, WIN.y1 - WIN.y0, 0.06), x1 - fw / 2, y + (WIN.y0 + WIN.y1) / 2, z));
    for (const mx of [-0.3, 0.3]) frameParts.push(place(new THREE.BoxGeometry(0.036, WIN.y1 - WIN.y0, 0.05), x + mx, y + (WIN.y0 + WIN.y1) / 2, z));
    frameParts.push(place(new THREE.BoxGeometry(w, 0.032, 0.05), x, y + WINDOW.transom, z));
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, WIN.y1 - WIN.y0).rotateY(Math.PI), glass);
    g.position.set(x, y + (WIN.y0 + WIN.y1) / 2, z - 0.01);
    g.renderOrder = 2;
    root.add(g);
  }
  merged(frameParts, steel, root, 'frames');

  // the flush windows
  const wg = new THREE.PlaneGeometry(WIN.w, WIN.y1 - WIN.y0).rotateY(Math.PI);
  const windows = new THREE.InstancedMesh(wg, windowMat(), winMats.length);
  winMats.forEach((m, i) => windows.setMatrixAt(i, m));
  const aRoom = new THREE.InstancedBufferAttribute(new Float32Array(winMats.length * 4), 4);
  const aTint = new THREE.InstancedBufferAttribute(new Float32Array(winMats.length * 3), 3);
  wg.setAttribute('aRoom', aRoom);
  wg.setAttribute('aTint', aTint);
  windows.frustumCulled = false;
  root.add(windows);
  // their light on the brick around them
  const sg = new THREE.PlaneGeometry(WIN.w + 2.4, WIN.y1 - WIN.y0 + 2.0).rotateY(Math.PI);
  sg.setAttribute('aRoom', aRoom);
  sg.setAttribute('aTint', aTint);
  const spill = new THREE.InstancedMesh(sg, spillMat(), winMats.length);
  winMats.forEach((m, i) => spill.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.012))));
  spill.frustumCulled = false;
  spill.renderOrder = 3;
  root.add(spill);

  // the roof: a water tower on Felix's building, boxes on the others
  {
    const wood = exMat({ color: 0x8a5a3c, rough: 0.7 });
    const dark = exMat({ color: 0x3a2e2c, rough: 0.6 });
    const tx = 3.2, tz = 4, ty = BLD.roof + 0.15;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.0, 32), wood);
    tank.position.set(tx, ty + 3.6, tz);
    root.add(tank);
    const hoopG: THREE.BufferGeometry[] = [];
    for (const hy of [-1.0, 0, 1.0]) hoopG.push(new THREE.TorusGeometry(1.52, 0.035, 6, 40).rotateX(Math.PI / 2).translate(tx, ty + 3.6 + hy, tz));
    merged(hoopG, dark, root);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.3, 32), dark);
    cone.position.set(tx, ty + 5.75, tz);
    root.add(cone);
    const legs: THREE.BufferGeometry[] = [];
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) legs.push(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 10).translate(tx + lx, ty + 1.05, tz + lz));
    merged(legs, dark, root);
    root.add(new THREE.Mesh(rb(2.2, 1.6, 2.2, 0.2), exMat({ color: 0x9a9488, rough: 0.6 })).translateX(-4.5).translateY(BLD.roof + 0.95).translateZ(3));
  }

  // the street, three floors down (Felix's kitchen is on the fourth floor)
  const streetLamps: THREE.Vector3[] = [];
  const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.8, 1.5) });
  {
    const y = STREET_Y;
    const walk = exMat({ color: 0x9d968c, pattern: 'stucco', rough: 0.8 });
    const road = exMat({ color: 0x34373d, pattern: 'asphalt', rough: 0.9 });
    root.add(new THREE.Mesh(rb(140, 0.3, 3.6, 0.1), walk).translateY(y + 0.0).translateZ(FACADE_Z - 1.8));
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(140, 7.5).rotateX(-Math.PI / 2), road).translateY(y - 0.1).translateZ(FACADE_Z - 7.4));
    root.add(new THREE.Mesh(rb(140, 0.3, 3.0, 0.1), walk).translateY(y).translateZ(FACADE_Z - 12.6));
    const paint = exMat({ color: 0xe9e2cf, rough: 0.6 });
    const dashes: THREE.BufferGeometry[] = [];
    for (let x = -66; x < 66; x += 4) dashes.push(new THREE.BoxGeometry(2, 0.02, 0.14).translate(x, y - 0.09, FACADE_Z - 7.4));
    for (let i = 0; i < 8; i++) dashes.push(new THREE.BoxGeometry(0.5, 0.02, 6.6).translate(-12 + i * 0.95, y - 0.085, FACADE_Z - 7.4));
    merged(dashes, paint, root);
    // lamp posts on the near kerb
    const post = exMat({ color: 0x2c3a3a, rough: 0.45 });
    const posts: THREE.BufferGeometry[] = [];
    for (const x of [-14, -2.8, 9.5, 22]) {
      const z = FACADE_Z - 3.25;
      posts.push(new THREE.CylinderGeometry(0.09, 0.13, 5.2, 12).translate(x, y + 2.75, z));
      posts.push(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8).rotateX(Math.PI / 2).translate(x, y + 5.3, z - 0.5));
      posts.push(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y + 5.32, z - 1.05));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), lampGlow);
      bulb.position.set(x, y + 5.2, z - 1.05);
      root.add(bulb);
      streetLamps.push(new THREE.Vector3(x, y + 5.0, z - 1.05));
    }
    merged(posts, post, root);
    // two parked toy cars
    const car = (x: number, col: number, flip: number) => {
      const g = new THREE.Group();
      const body = exMat({ color: col, rough: 0.35 });
      g.add(new THREE.Mesh(rb(3.9, 0.8, 1.75, 0.32, 4), body).translateY(0.75));
      g.add(new THREE.Mesh(rb(2.2, 0.7, 1.55, 0.3, 4), body).translateY(1.4).translateX(-0.2));
      g.add(new THREE.Mesh(rb(2.0, 0.5, 1.6, 0.2, 3), exMat({ color: 0x1c2733, rough: 0.2, emissive: 0x0a1018 })).translateY(1.42).translateX(-0.2));
      const tyre = exMat({ color: 0x1a1a1c, rough: 0.8 });
      for (const [wx, wz] of [[-1.25, -0.82], [1.25, -0.82], [-1.25, 0.82], [1.25, 0.82]]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 20).rotateX(Math.PI / 2), tyre).translateX(wx).translateY(0.38).translateZ(wz));
      g.position.set(x, y - 0.1, FACADE_Z - 4.6);
      g.rotation.y = flip ? Math.PI : 0;
      root.add(g);
    };
    car(-7.5, 0xc8463c, 0);
    car(4.6, 0x7cc4b0, 1);
    // the shopfront under Felix's building: an awning and a lit window
    const awn = exMat({ color: 0x2f6b5a, rough: 0.6 });
    const aw = new THREE.Mesh(rb(9.5, 0.12, 1.6, 0.05), awn);
    aw.position.set(-3.2, y + 3.0, FACADE_Z - 0.75);
    aw.rotation.x = -0.25;
    root.add(aw);
  }
  const shopWin = exMat({ color: 0x1a1d22, rough: 0.2, emissive: 0xffc27a, emissiveI: 0.0 });
  const sw = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.2).rotateY(Math.PI), shopWin);
  sw.position.set(-4.2, STREET_Y + 1.35, FACADE_Z - 0.01);
  root.add(sw);
  // the building's front door (Ada comes out of it)
  const door = new THREE.Mesh(rb(1.4, 2.4, 0.12, 0.05), exMat({ color: 0x1f3b36, rough: 0.4 }));
  door.position.set(2.6, STREET_Y + 1.35, FACADE_Z - 0.03);
  root.add(door);

  // towers behind Felix's block (seen over its roof when the camera looks back at the building): one merged mesh
  {
    const r = (n: number) => Math.abs(Math.sin(n * 91.7) * 43758.5453) % 1;
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 46; i++) {
      const x = -120 + (i % 23) * 11 + r(i) * 6;
      const z = 24 + Math.floor(i / 23) * 34 + r(i + 40) * 22;
      const h = 18 + r(i + 80) * 46 + (Math.abs(x) < 40 ? 6 : 0);
      const w = 8 + r(i + 20) * 9;
      parts.push(new THREE.BoxGeometry(w, h - STREET_Y, w * (0.8 + r(i + 3) * 0.5)).translate(x, STREET_Y + (h - STREET_Y) / 2, z));
    }
    merged(parts, exMat({ color: 0x2a3150, pattern: 'towers', seed: 11 }), root, 'towers');
  }

  // (the across row is built at +z and turned round: its volumes mirrored in x and z)
  const boxes = allB.map(({ b, parent }) =>
    parent === root ? new THREE.Box3(new THREE.Vector3(b.x0, STREET_Y, b.z), new THREE.Vector3(b.x1, b.roof, b.z + b.depth)) : new THREE.Box3(new THREE.Vector3(-b.x1, STREET_Y, -(b.z + b.depth)), new THREE.Vector3(-b.x0, b.roof, -b.z)),
  );
  return { root, windows, winInfo, glass, streetLamps, lampGlow, shop: { window: shopWin }, boxes };
}

/** fill the flush windows' rooms for a lit fraction and the time (pure: hashed per window) */
export function lightWindows(w: World, lit: number, day: number, t: number) {
  const g = w.windows.geometry;
  const aRoom = g.getAttribute('aRoom') as THREE.InstancedBufferAttribute;
  const aTint = g.getAttribute('aTint') as THREE.InstancedBufferAttribute;
  const h = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
  w.winInfo.forEach((wi, i) => {
    const s = wi.seed;
    const on = h(s + 0.5) < lit ? 1 : 0;
    const kind = h(s + 3.3) < 0.12 ? 1 : h(s + 4.4) < 0.06 ? 2 : 0;
    const blind = h(s + 1.7) < 0.35 ? 0.2 + h(s + 2.2) * 0.6 : h(s + 2.9) * 0.15;
    aRoom.setXYZW(i, on * (0.7 + 0.5 * h(s + 9.1)), kind, blind, s);
    const warm = h(s + 6.6);
    const c = warm < 0.75 ? [1.0, 0.68 + 0.1 * h(s + 7), 0.4] : [0.75, 0.82, 1.0];
    aTint.setXYZ(i, c[0], c[1], c[2]);
  });
  aRoom.needsUpdate = true;
  aTint.needsUpdate = true;
  void day;
  void t;
}
