import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Cinema } from '../../../cinema.ts';
import { drawGalvanicMark } from './intro-exterior.ts';

/**
 * THE EXTERIOR'S DRESSING (sweep 7; O8 the dawn exterior was the film's plainest shot: a box building, rounded-box
 * cars, an empty car park). Real geometry for intro-exterior.ts, all in the exterior's own frame (metres; the
 * building's front at z = 0 facing +z, the car park z 0 … 40):
 *   facade(cin)          the curtain wall's bronze fins, the floor-2 spandrel band, the plinth and the parapet's coping
 *   lobby(cin)           a glass entrance hall projecting from the facade under a cantilevered canopy, lit warm inside
 *   car(cin, paint)      a sculpted saloon: an extruded side profile with wheel arches, a glasshouse, wheels with rims,
 *                        lamps, mirrors; length along local z, nose to −z
 *   tree(cin, seed, h)   a trunk with limbs and a crown of leaf clusters on a lumpy core
 *   island(cin, spec)    a kerbed planted island (pale kerb, mulch, low shrubs, its trees)
 * Every mesh casts and receives the dawn sun's shadow map (intro-exterior.ts turns it on only at dawn).
 * Tweak: `FACADE`, `LOBBY`, `CAR`, `TREE`, `ISLANDS` below.
 */

/** the monument sign's plinth (centre z; it stood 1.7 m nearer, in the drive aisle the night's cars use) */
export const SIGN_Z = 28.3;
/** the curtain wall: fin spacing (= the facade shader's 1.5 m mullion bays), fin size, the bands */
export const FACADE = { bay: 1.5, x0: -33, n: 45, fin: { w: 0.1, d: 0.3, h: 7.15 }, band: { y: 3.6, h: 0.8, d: 0.3 }, plinth: 0.42, coping: { y: 7.15, h: 0.72, d: 0.62, over: 0.46 }, len: 68 };
/** the entrance hall: glass box x0..x1, depth d, height h; the canopy over it; its inside light (also lights the
 *  ground in front: the ground shader's `uLobby`) */
export const LOBBY = { x0: -5.6, x1: 1.6, d: 3.0, h: 4.0, canopy: { w: 9.8, d: 5.2, t: 0.32 }, warm: '#ffd7a0', glow: 1.6 };
/** a car's proportions (m) */
export const CAR = { len: 4.6, w: 1.8, wheelR: 0.33, wheelX: 1.42, track: 0.79 };
/** tree sizes and leaf density */
export const TREE = { cards: 1500, card: 0.72, narrowCards: 700 };
/** the planted islands: centre x, z, size w (x) × d (z), corner radius, trees (offsets from the centre, heights) */
export interface Island {
  x: number;
  z: number;
  /** size along its own x (w) and z (d), corner radius, turn (rad, about y) */
  w: number;
  d: number;
  r: number;
  ry?: number;
  /** trees (offsets in the island's frame); narrow = a columnar crown (beside the building) */
  trees: { x: number; z: number; h: number; seed: number; narrow?: boolean }[];
  shrubs: number;
  /** shrubs only on this side of the island's z (−1 behind the sign, so they never stand in front of it) */
  shrubSide?: number;
}
// (the night's light trails keep to the drive aisles z 9-12, 22-25: none of these lie on them; the lamp posts stand at
// z 4 every 10 m from x −27, so the strip's trees stand midway between them)
export const ISLANDS: Island[] = [
  // the head-to-head strip west of the entrance, between the bays z 12-17 and 17-22
  { x: -5.0, z: 17, w: 7.8, d: 1.6, r: 0.7, trees: [{ x: -3.0, z: 0, h: 7.4, seed: 3 }], shrubs: 9 },
  // the building's planting strip (z 0.7 … 3.3) either side of the entrance: columnar trees clear of the fins
  { x: -15.5, z: 2.0, w: 14.0, d: 2.6, r: 0.4, trees: [{ x: -6.5, z: 0.2, h: 5.6, seed: 7, narrow: true }, { x: 3.5, z: 0.2, h: 5.2, seed: 11, narrow: true }], shrubs: 16 },
  { x: 11.0, z: 2.0, w: 16.0, d: 2.6, r: 0.4, trees: [{ x: -3.0, z: 0.2, h: 5.4, seed: 5, narrow: true }, { x: 7.0, z: 0.2, h: 5.8, seed: 13, narrow: true }], shrubs: 18 },
  // the sign's island (turned with the sign; its shrubs behind it)
  { x: 5.0, z: SIGN_Z, w: 7.4, d: 2.6, r: 1.0, ry: -0.9, trees: [], shrubs: 10, shrubSide: -1 },
];

// ---------------------------------------------------------------- helpers
function std(cin: Cinema, color: string, rough: number, metal = 0, env = 0.15) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.envMap = cin.envMap;
  m.envMapIntensity = env;
  return m;
}
function shade(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
  return o;
}
/** a deterministic hash in 0..1 */
function h1(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** smooth 3D value noise (CPU), −1..1 */
function vnoise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(fx), v = s(fy), w = s(fz);
  const r = (a: number, b: number, c: number) => h1(a * 57 + b * 113 + c * 271) * 2 - 1;
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(r(ix, iy, iz), r(ix + 1, iy, iz), u), l(r(ix, iy + 1, iz), r(ix + 1, iy + 1, iz), u), v),
    l(l(r(ix, iy, iz + 1), r(ix + 1, iy, iz + 1), u), l(r(ix, iy + 1, iz + 1), r(ix + 1, iy + 1, iz + 1), u), v),
    w,
  );
}
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function roundRect(w: number, d: number, r: number, inset = 0) {
  const s = new THREE.Shape();
  const x0 = -w / 2 + inset, x1 = w / 2 - inset, y0 = -d / 2 + inset, y1 = d / 2 - inset;
  const rr = Math.max(0.02, Math.min(r - inset, (x1 - x0) / 2 - 0.01, (y1 - y0) / 2 - 0.01));
  s.moveTo(x0 + rr, y0);
  s.lineTo(x1 - rr, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + rr);
  s.lineTo(x1, y1 - rr);
  s.quadraticCurveTo(x1, y1, x1 - rr, y1);
  s.lineTo(x0 + rr, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - rr);
  s.lineTo(x0, y0 + rr);
  s.quadraticCurveTo(x0, y0, x0 + rr, y0);
  return s;
}

// ---------------------------------------------------------------- the facade's real depth
export function facade(cin: Cinema) {
  const g = new THREE.Group();
  const bronze = std(cin, '#4a4038', 0.42, 0.55, 0.5);
  const conc = std(cin, '#9a958c', 0.86, 0, 0.15);
  const F = FACADE;
  // the fins: one every bay along the front, standing off the glass
  const fin = new THREE.InstancedMesh(new THREE.BoxGeometry(F.fin.w, F.fin.h, F.fin.d), bronze, F.n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < F.n; i++) {
    m.makeTranslation(F.x0 + i * F.bay, F.fin.h / 2, F.fin.d / 2);
    fin.setMatrixAt(i, m);
  }
  g.add(fin);
  // floor 2's spandrel band and the ground floor's plinth, proud of the glass
  const band = new THREE.Mesh(new THREE.BoxGeometry(F.len, F.band.h, F.band.d), conc);
  band.position.set(0, F.band.y + F.band.h / 2, F.band.d / 2);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(F.len, F.plinth, F.band.d * 0.8), std(cin, '#3b3a38', 0.8, 0, 0.1));
  plinth.position.set(0, F.plinth / 2, F.band.d * 0.4);
  // the parapet's coping, overhanging the fins (front and the east end)
  const cop = new THREE.Mesh(new THREE.BoxGeometry(F.len + 2 * F.coping.over, F.coping.h, F.coping.d), conc);
  cop.position.set(0, F.coping.y + F.coping.h / 2, F.coping.over - F.coping.d / 2);
  const copE = new THREE.Mesh(new THREE.BoxGeometry(F.coping.d, F.coping.h, 14 + F.coping.over), conc);
  copE.position.set(F.len / 2 + F.coping.over - F.coping.d / 2, F.coping.y + F.coping.h / 2, -7 + F.coping.over / 2);
  const copW = copE.clone();
  copW.position.x = -copE.position.x;
  g.add(band, plinth, cop, copE, copW);
  return shade(g);
}

// ---------------------------------------------------------------- the entrance hall
export function lobby(cin: Cinema) {
  const g = new THREE.Group();
  const L = LOBBY;
  const w = L.x1 - L.x0, cx = (L.x0 + L.x1) / 2;
  const frame = std(cin, '#2b2723', 0.4, 0.6, 0.4);
  // the canopy: a thin slab cantilevered from the facade above the hall, with a bronze fascia
  const can = new THREE.Mesh(new THREE.BoxGeometry(L.canopy.w, L.canopy.t, L.canopy.d), std(cin, '#a39e95', 0.8, 0, 0.15));
  can.position.set(cx, L.h + L.canopy.t / 2, L.canopy.d / 2);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(L.canopy.w + 0.04, L.canopy.t + 0.06, 0.06), frame);
  fascia.position.set(cx, L.h + L.canopy.t / 2, L.canopy.d);
  g.add(can, fascia);
  // the hall's floor slab and step
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.14, L.d + 0.6), std(cin, '#8a857c', 0.7, 0, 0.1));
  floor.position.set(cx, 0.07, (L.d + 0.6) / 2);
  g.add(floor);
  // inside (self-lit: the morning's first lights): the back wall in oak slats with the mark, a lit ceiling with
  // downlights, a reception desk, pendant globes, a pale stone floor
  const wallTex = canvasTex(1024, 512, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#6e4f30');
    gr.addColorStop(0.55, '#a77a4c');
    gr.addColorStop(1, '#5a4029');
    c.fillStyle = gr;
    c.fillRect(0, 0, 1024, 512);
    for (let x = 0; x < 1024; x += 16) {
      c.fillStyle = `rgba(30,18,8,${0.35 + 0.2 * h1(x)})`;
      c.fillRect(x, 0, 3, 512);
    }
    // light scallops from the downlights
    for (let i = 0; i < 5; i++) {
      const x = 102 + i * 205;
      const rg = c.createRadialGradient(x, 0, 10, x, 0, 260);
      rg.addColorStop(0, 'rgba(255,225,170,0.55)');
      rg.addColorStop(1, 'rgba(255,225,170,0)');
      c.fillStyle = rg;
      c.fillRect(x - 260, 0, 520, 512);
    }
    drawGalvanicMark(c, 512, 230, 88, 'rgba(235,228,214,0.92)');
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, L.h - 0.15), new THREE.MeshBasicMaterial({ map: wallTex, color: new THREE.Color(L.glow, L.glow, L.glow) }));
  wall.position.set(cx, 0.14 + (L.h - 0.15) / 2, 0.06);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, L.d - 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9c6a6').multiplyScalar(0.9 * L.glow) }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, L.h - 0.02, L.d / 2);
  const stone = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, L.d - 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#b8a689').multiplyScalar(0.55 * L.glow) }));
  stone.rotation.x = -Math.PI / 2;
  stone.position.set(cx, 0.145, L.d / 2);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8e0d2').multiplyScalar(0.62 * L.glow) }));
  desk.position.set(cx + 0.6, 0.14 + 0.525, 1.1);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7a5534').multiplyScalar(L.glow) }));
  deskTop.position.set(cx + 0.6, 0.14 + 1.075, 1.1);
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(L.warm).multiplyScalar(3.2), toneMapped: false });
  const pend = new THREE.SphereGeometry(0.16, 16, 10);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(pend, glowM);
    p.position.set(cx - 1.8 + i * 1.8, 2.9, 1.7);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, L.h - 3.06, 4), new THREE.MeshBasicMaterial({ color: '#111' }));
    cord.position.set(p.position.x, (2.9 + L.h) / 2 + 0.08, 1.7);
    g.add(p, cord);
  }
  // a plant in a pot by the door
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.6, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#3a3530').multiplyScalar(L.glow) }));
  pot.position.set(L.x0 + 0.7, 0.44, 2.2);
  const leaves = new THREE.Mesh(blob(0.55, 17, 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color('#2f4a26').multiplyScalar(L.glow) }));
  leaves.position.set(L.x0 + 0.7, 1.15, 2.2);
  g.add(wall, ceil, stone, desk, deskTop, pot, leaves);
  // the glass: front and sides, with bronze mullions, a transom and the sliding doors' frames
  const glass = new THREE.MeshStandardMaterial({ color: '#25303a', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
  glass.envMap = cin.envMap;
  glass.envMapIntensity = 0.9;
  const gf = new THREE.Mesh(new THREE.PlaneGeometry(w, L.h - 0.14), glass);
  gf.position.set(cx, 0.14 + (L.h - 0.14) / 2, L.d);
  const gs1 = new THREE.Mesh(new THREE.PlaneGeometry(L.d, L.h - 0.14), glass);
  gs1.rotation.y = Math.PI / 2;
  gs1.position.set(L.x1, gf.position.y, L.d / 2);
  const gs2 = gs1.clone();
  gs2.position.x = L.x0;
  gf.renderOrder = gs1.renderOrder = gs2.renderOrder = 5;
  g.add(gf, gs1, gs2);
  const mull = (x: number, z: number, along: 'x' | 'z', len: number, y: number, hgt: number, t = 0.07) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? len : t, hgt, along === 'z' ? len : t), frame);
    b.position.set(x, y, z);
    g.add(b);
  };
  const n = 4;
  for (let i = 0; i <= n; i++) mull(L.x0 + (w * i) / n, L.d, 'x', 0.08, L.h / 2, L.h, 0.09);
  for (let i = 1; i < 2; i++) {
    mull(L.x0, L.d * i / 2, 'z', 0.08, L.h / 2, L.h, 0.09);
    mull(L.x1, L.d * i / 2, 'z', 0.08, L.h / 2, L.h, 0.09);
  }
  mull(cx, L.d, 'x', w, 2.75, 0.08, 0.1); // the transom
  mull(L.x0, L.d / 2, 'z', L.d, 2.75, 0.08, 0.1);
  mull(L.x1, L.d / 2, 'z', L.d, 2.75, 0.08, 0.1);
  mull(cx, L.d, 'x', w, 0.2, 0.12, 0.12); // the sill
  // the doors' pull handles (the doors are the middle two bays)
  for (const s of [-1, 1]) mull(cx + s * 0.12, L.d + 0.05, 'x', 0.03, 1.1, 0.9, 0.03);
  shade(g, true, true);
  // the inside is light, not a shadow caster or receiver (the glass doesn't cast)
  for (const o of [wall, ceil, stone, gf, gs1, gs2]) {
    o.castShadow = false;
    o.receiveShadow = false;
  }
  return g;
}

// ---------------------------------------------------------------- a sculpted car
/** a saloon's side profile (x along the car, front at +x; y up), wheel arches cut out of the sills */
function carBodyShape() {
  const s = new THREE.Shape();
  const R = 0.4, wx = CAR.wheelX, cy = 0.32;
  s.moveTo(-2.3, 0.36);
  s.lineTo(-2.31, 0.72);
  s.quadraticCurveTo(-2.3, 0.97, -2.05, 0.99);
  s.lineTo(-1.5, 1.0);
  s.quadraticCurveTo(0.2, 0.99, 1.45, 0.93);
  s.quadraticCurveTo(2.2, 0.9, 2.3, 0.7);
  s.lineTo(2.33, 0.4);
  s.quadraticCurveTo(2.32, 0.24, 2.15, 0.23);
  s.lineTo(wx + R + 0.02, 0.23);
  s.lineTo(wx + R, cy);
  s.absarc(wx, cy, R, 0, Math.PI, false);
  s.lineTo(wx - R - 0.02, 0.23);
  s.lineTo(-wx + R + 0.02, 0.23);
  s.lineTo(-wx + R, cy);
  s.absarc(-wx, cy, R, 0, Math.PI, false);
  s.lineTo(-wx - R - 0.02, 0.23);
  s.lineTo(-2.15, 0.23);
  s.quadraticCurveTo(-2.29, 0.24, -2.3, 0.36);
  return s;
}
function carGlassShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.62, 0.97);
  s.quadraticCurveTo(-1.2, 1.3, -0.92, 1.4);
  s.quadraticCurveTo(-0.4, 1.47, 0.28, 1.45);
  s.quadraticCurveTo(0.5, 1.43, 0.62, 1.36);
  s.lineTo(1.22, 0.95);
  s.lineTo(-1.62, 0.95);
  return s;
}
function carRoofShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.95, 1.395);
  s.quadraticCurveTo(-0.4, 1.47, 0.28, 1.455);
  s.quadraticCurveTo(0.48, 1.44, 0.58, 1.385);
  s.lineTo(0.5, 1.37);
  s.quadraticCurveTo(-0.3, 1.43, -0.92, 1.37);
  return s;
}
const carGeo: { body?: THREE.BufferGeometry; glass?: THREE.BufferGeometry; roof?: THREE.BufferGeometry; tyre?: THREE.BufferGeometry; rim?: THREE.BufferGeometry } = {};
function extrudeCentered(shape: THREE.Shape, width: number, bevel: number, segs = 5) {
  // (bevelOffset −bevelSize: the rounded sides end on the profile itself; without it the body grew 0.14 m all round,
  // over its own lamps and down onto the tyres)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: segs, curveSegments: 20 });
  geo.translate(0, 0, -(width - 2 * bevel) / 2);
  // the car's length along z (nose −z): x → −z, z (width) → x
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
export function car(cin: Cinema, paint: string, metallic = 0.5) {
  if (!carGeo.body) {
    carGeo.body = extrudeCentered(carBodyShape(), CAR.w, 0.17, 6);
    carGeo.glass = extrudeCentered(carGlassShape(), 1.5, 0.12, 4);
    carGeo.roof = extrudeCentered(carRoofShape(), 1.54, 0.1, 3);
    // a tyre with rounded shoulders (lathe), the rim a dished disc
    const tp: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * Math.PI;
      tp.push(new THREE.Vector2(CAR.wheelR - 0.05 + Math.cos(a) * 0.05, Math.sin(a) * 0.105));
    }
    tp.unshift(new THREE.Vector2(0.2, -0.1));
    tp.push(new THREE.Vector2(0.2, 0.1));
    carGeo.tyre = new THREE.LatheGeometry(tp, 28).rotateZ(Math.PI / 2);
    const rp = [new THREE.Vector2(0.0, 0.11), new THREE.Vector2(0.06, 0.112), new THREE.Vector2(0.17, 0.095), new THREE.Vector2(0.215, 0.105), new THREE.Vector2(0.222, 0.07), new THREE.Vector2(0.222, -0.05)];
    carGeo.rim = new THREE.LatheGeometry(rp, 24).rotateZ(-Math.PI / 2);
  }
  const g = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: paint, roughness: 0.38, metalness: metallic, clearcoat: 1, clearcoatRoughness: 0.08 });
  body.envMap = cin.envMap;
  body.envMapIntensity = 0.55;
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#0b0e12', roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
  glassM.envMap = cin.envMap;
  glassM.envMapIntensity = 1.0;
  const rubber = std(cin, '#121212', 0.85, 0, 0.1);
  const alloy = std(cin, '#b9bcc0', 0.3, 0.9, 0.8);
  const trim = std(cin, '#0d0d0e', 0.5, 0.2, 0.2);
  g.add(new THREE.Mesh(carGeo.body, body), new THREE.Mesh(carGeo.glass!, glassM), new THREE.Mesh(carGeo.roof!, body));
  // the B-pillars (body colour) and a black sill strip
  for (const s of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.12), trim);
    pil.position.set(s * 0.72, 1.17, 0.12);
    pil.rotation.z = s * 0.12;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 2.0), trim);
    sill.position.set(s * 0.9, 0.27, 0);
    // the door mirrors
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.1), body);
    mir.position.set(s * 0.98, 1.02, -0.92);
    g.add(pil, sill, mir);
  }
  // wheels: a tyre and an alloy rim each, the outer face out
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const w = new THREE.Group();
    const ty = new THREE.Mesh(carGeo.tyre!, rubber);
    const rim = new THREE.Mesh(carGeo.rim!, alloy);
    rim.scale.x = sx;
    w.add(ty, rim);
    w.position.set(sx * CAR.track, CAR.wheelR, sz * CAR.wheelX);
    g.add(w);
  }
  // lamps: headlamps at the nose (−z), tail lamps at the back, a dark grille
  const head = new THREE.MeshStandardMaterial({ color: '#d8dde2', roughness: 0.1, metalness: 0.3, emissive: '#fff4e0', emissiveIntensity: 0.15 });
  const tail = new THREE.MeshStandardMaterial({ color: '#a3150f', roughness: 0.15, metalness: 0.1, emissive: '#ff2010', emissiveIntensity: 0.06 });
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.06), head);
    hl.position.set(s * 0.6, 0.76, -2.285);
    hl.rotation.y = s * 0.12;
    // the tail lamps wrap round the rear corners
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.05), tail);
    tl.position.set(s * 0.56, 0.84, 2.315);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.26), tail);
    tw.position.set(s * 0.875, 0.84, 2.17);
    g.add(hl, tl, tw);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.05), trim);
  grille.position.set(0, 0.5, -2.32);
  // the rear bumper's dark lower valance, the boot lid's shut line, the plates (blank) front and back
  const valance = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.06), trim);
  valance.position.set(0, 0.36, 2.3);
  const shut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.012, 0.02), trim);
  shut.position.set(0, 0.95, 2.29);
  const plateM = std(cin, '#d9d6cc', 0.5, 0, 0.2);
  const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.02), plateM);
  plateR.position.set(0, 0.6, 2.335);
  const plateF = plateR.clone();
  plateF.position.set(0, 0.42, -2.345);
  g.add(grille, valance, shut, plateR, plateF);
  return shade(g);
}

// ---------------------------------------------------------------- trees and shrubs
/** a lumpy, noise-displaced sphere (the crown's core, a shrub) */
function blob(r: number, seed: number, amp = 0.28, detail = 3) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k = 1 + amp * (0.65 * vnoise(n.x * 2.2 + seed, n.y * 2.2, n.z * 2.2) + 0.35 * vnoise(n.x * 5 + seed, n.y * 5 + 3, n.z * 5));
    v.copy(n).multiplyScalar(r * k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
let leafTex: THREE.Texture | undefined;
/** a card of a few leaves (alpha cut out), drawn once */
function leafCard() {
  if (leafTex) return leafTex;
  leafTex = canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      const a = h1(i * 3.1) * Math.PI * 2;
      const rr = 30 + 80 * Math.sqrt(h1(i * 7.7));
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
      c.save();
      c.translate(x, y);
      c.rotate(a + (h1(i) - 0.5));
      const l = 26 + 14 * h1(i * 1.3);
      const sh = 0.75 + 0.5 * h1(i * 5.3);
      c.fillStyle = `rgb(${(70 * sh) | 0},${(105 * sh) | 0},${(48 * sh) | 0})`;
      c.beginPath();
      c.ellipse(0, 0, l, l * 0.42, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(30,45,20,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-l, 0);
      c.lineTo(l, 0);
      c.stroke();
      c.restore();
    }
  });
  return leafTex;
}
export function tree(cin: Cinema, seed: number, h: number, narrow = false) {
  const g = new THREE.Group();
  const bark = std(cin, '#4a3e33', 0.92, 0, 0.05);
  // the trunk: a tapered, slightly leaning column, and three limbs up into the crown
  const lean = new THREE.Vector3((h1(seed) - 0.5) * 0.3, 1, (h1(seed + 1) - 0.5) * 0.3).normalize();
  const trunkH = h * 0.42;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, trunkH, 10).translate(0, trunkH / 2, 0), bark);
  trunk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean);
  g.add(trunk);
  const top = lean.clone().multiplyScalar(trunkH);
  for (let i = 0; i < 3; i++) {
    const a = seed + (i * Math.PI * 2) / 3;
    const dir = new THREE.Vector3(Math.cos(a) * (narrow ? 0.18 : 0.55), 1, Math.sin(a) * (narrow ? 0.18 : 0.55)).normalize();
    const len = h * 0.3;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.085, len, 7).translate(0, len / 2, 0), bark);
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    limb.position.copy(top);
    g.add(limb);
  }
  // the crown: a few lumpy masses (dark inside), then leaf cards over their surface
  const cr = h * 0.27;
  const cy = trunkH + cr * 1.05;
  const parts: THREE.BufferGeometry[] = [];
  const centres: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = seed * 1.7 + i * 1.9;
    const spread = narrow ? 0.18 : 0.55;
    const c = new THREE.Vector3(Math.cos(a) * cr * spread, cy + (h1(seed + i) - 0.4) * cr * (narrow ? 1.5 : 0.7), Math.sin(a) * cr * spread).add(new THREE.Vector3(top.x, 0, top.z));
    const r = cr * (0.55 + 0.25 * h1(seed * 3 + i)) * (narrow ? 0.62 : 1);
    centres.push(c);
    parts.push(blob(r, seed + i * 5, 0.3, 2).translate(c.x, c.y, c.z));
  }
  const coreGeo = mergeGeometries(parts)!;
  const coreM = std(cin, '#0e150a', 1.0, 0, 0.02);
  const core = new THREE.Mesh(coreGeo.clone().scale(1, 1, 1), coreM);
  core.scale.setScalar(0.86);
  core.position.set(top.x * 0.14, cy * 0.14, top.z * 0.14);
  g.add(core);
  const leafM = new THREE.MeshStandardMaterial({ map: leafCard(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 });
  leafM.envMap = cin.envMap;
  leafM.envMapIntensity = 0.12;
  const n = narrow ? TREE.narrowCards : TREE.cards;
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(TREE.card, TREE.card), leafM, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  const pos = coreGeo.attributes.position as THREE.BufferAttribute;
  const nrm = coreGeo.attributes.normal as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const vi = Math.floor(h1(seed * 13 + i * 1.37) * pos.count);
    p.fromBufferAttribute(pos, vi);
    nn.fromBufferAttribute(nrm, vi);
    p.addScaledVector(nn, (h1(i * 2.1 + seed) - 0.7) * 0.45);
    e.set(h1(i * 4.3) * Math.PI, h1(i * 5.9) * Math.PI * 2, h1(i * 6.1) * Math.PI);
    q.setFromEuler(e);
    const s = 0.75 + 0.5 * h1(i * 8.9);
    m.compose(p, q, new THREE.Vector3(s, s, s));
    leaves.setMatrixAt(i, m);
    // sun-side leaves a touch yellower, the underside darker
    const up = (p.y - cy) / cr;
    col.setRGB(0.85 + 0.25 * h1(i * 3.3), 0.9 + 0.15 * h1(i * 9.1), 0.7 + 0.2 * h1(i * 2.7)).multiplyScalar(0.75 + 0.25 * Math.max(-1, Math.min(1, up)));
    leaves.setColorAt(i, col);
  }
  g.add(leaves);
  return shade(g);
}
/** a shrub: a low lumpy mass with leaf cards */
function shrub(cin: Cinema, seed: number, r: number) {
  const g = new THREE.Group();
  const core = blob(r, seed, 0.35, 2);
  core.scale(1, 0.7, 1);
  g.add(new THREE.Mesh(core, std(cin, '#26351d', 0.95, 0, 0.05)));
  const leafM = new THREE.MeshStandardMaterial({ map: leafCard(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: '#c8d6b0' });
  const n = 40;
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.36, 0.36), leafM, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = core.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, Math.floor(h1(seed * 7 + i * 3.7) * pos.count));
    if (p.y < -0.1 * r) p.y = -p.y * 0.5;
    q.setFromEuler(new THREE.Euler(h1(i * 4.1) * 3, h1(i * 5.2) * 6, h1(i * 6.3) * 3));
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    leaves.setMatrixAt(i, m);
  }
  g.add(leaves);
  return shade(g);
}

// ---------------------------------------------------------------- a kerbed island
export function island(cin: Cinema, spec: Island) {
  const g = new THREE.Group();
  const kerbH = 0.15, kerbW = 0.16;
  const outer = roundRect(spec.w, spec.d, spec.r);
  outer.holes.push(roundRect(spec.w, spec.d, spec.r, kerbW));
  const kerb = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: kerbH, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2), std(cin, '#a9a59c', 0.88, 0, 0.1));
  const mulchTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#2c2119';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const x = h1(i * 1.1) * 512, y = h1(i * 2.3) * 512;
      c.fillStyle = h1(i * 3.7) > 0.6 ? `rgba(84,96,52,${0.5 + 0.4 * h1(i)})` : `rgba(${70 + 40 * h1(i * 5)},${50 + 25 * h1(i * 6)},${32},0.7)`;
      c.fillRect(x, y, 3 + 5 * h1(i * 9), 2 + 3 * h1(i * 8));
    }
  });
  mulchTex.wrapS = mulchTex.wrapT = THREE.RepeatWrapping;
  mulchTex.repeat.set(spec.w / 2, spec.d / 2);
  const bed = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(spec.w, spec.d, spec.r, kerbW * 0.6), 10).rotateX(-Math.PI / 2), std(cin, '#ffffff', 0.95, 0, 0.02));
  (bed.material as THREE.MeshStandardMaterial).map = mulchTex;
  bed.position.y = kerbH - 0.03;
  g.add(kerb, bed);
  for (const t of spec.trees) {
    const tr = tree(cin, t.seed, t.h, t.narrow);
    tr.position.set(t.x, kerbH - 0.03, t.z);
    g.add(tr);
  }
  for (let i = 0; i < spec.shrubs; i++) {
    const u = (i + 0.5) / spec.shrubs;
    const x = (u - 0.5) * (spec.w - 1.0) + (h1(i * 3.3 + spec.x) - 0.5) * 0.5;
    const half = Math.max(0, spec.d / 2 - 0.5);
    const z = spec.shrubSide ? spec.shrubSide * (0.62 + h1(i * 5.1 + spec.z) * Math.max(0, half - 0.62)) : (h1(i * 5.1 + spec.z) - 0.5) * 2 * half;
    const r = 0.32 + 0.22 * h1(i * 7.7 + spec.x);
    if (spec.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.45)) continue;
    const s = shrub(cin, i + spec.x, r);
    s.position.set(x, kerbH, z);
    g.add(s);
  }
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.ry ?? 0;
  return shade(g);
}
