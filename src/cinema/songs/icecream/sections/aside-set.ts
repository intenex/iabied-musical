import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { drawReport, PAPER_PX, SCREEN_PX, SCREEN_PX_TALL, type ReportInk } from './aside-print.ts';

/**
 * THE REAL DESK (spoken aside, builder D): plain documentary daylight after
 * the candy. A birch desk against a pale wall, a window with blinds (soft and
 * out of focus), a plain grey office monitor, a grey keyboard and mouse, a
 * white mug, a yellow highlighter, an empty office chair, and the printed
 * research summary lying on the desk (its words and highlighter strokes are
 * canvas drawn live, aside-print.ts).
 *
 * Units: 1 = 10 cm (Mink's). Desk top y = 0. The monitor faces +z.
 */

/** where things stand on the desk */
/** the empty chair's backrest: its size (world units), how far its sides wrap forward and how much narrower its top is */
export const CHAIR_BACK = { w: 4.4, h: 4.6, wrap: 0.5, taper: 0.1 };
export const DESK = {
  paper: { x: 3.5, z: 1.8, yaw: -0.14 },
  monitor: { x: 0, z: -2.4, y: 4.2, w: 5.6, h: 3.5 },
  /** 9:16: the same monitor turned on its pivot (tall), so its screen fills a phone frame */
  monitorTall: { x: 0, z: -2.4, y: 4.3, w: 3.5, h: 5.6 },
  chair: { x: -0.45, z: 6.0, yaw: 0.06 },
};
/** paper size (A4, world units) */
export const PAPER = { w: 2.1, h: 2.97 };
/** daylight levels: the window key, the sky fill */
export const DAY = { key: 0.9, sun: 2300, fill: 0.55 };
/** the second shaft of sun through the blinds, from a window off left and in front of the desk: slatted stripes
 *  across the monitor's bezel and stand, the keyboard and the mug (the monitor shots S2-S4 and the wide S3) */
export const SUN_DESK = { pos: [-15, 10.5, 6.5] as const, at: [-0.6, 2.4, -1.2] as const, power: 1900, angle: 0.37, penumbra: 0.4, color: '#FFF1DC' };

/**
 * THE DESK AS A PHOTOGRAPHED DESK (sweep 10 round 6; `&desk=0` on the studio URL shows the before: a beige slab with
 * faint lines, a near-black chair back, nothing dark where things stand).
 *   wood     lacquered birch: its `base` colour, the long grain's strength, `figure` = the slow cathedral arcs,
 *            `rough`, `env` and `coat` (the lacquer's soft window sheen)
 *   chair    the backrest's cloth colour, its roughness and `sheen` (the cloth's light along its rounded top), and
 *            how far it sits lower (`drop`, world units, 1 = 10 cm)
 *   contact  the soft dark under the monitor's foot, the keyboard, the mouse, the mug and the pot (0 = none); `spread`
 *            = its size x the thing's footprint
 * Look-dev: `&desk=contact:0.5,drop:0.4,chair:4A505A,wood:DDC6A2,coat:0.5`.
 */
const DESK_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('desk');
export const DESK_LOOK = {
  on: DESK_Q !== '0',
  wood: { base: '#DCC49E', grain: 1, figure: 1, rough: 0.46, env: 0.3, coat: 0.35 },
  chair: { color: '#3C414B', rough: 0.72, sheen: 0.4, drop: 0.25 },
  contact: { a: 0.4, spread: 1.3 },
};
if (DESK_Q && DESK_Q.includes(':'))
  for (const kv of DESK_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'contact') DESK_LOOK.contact.a = Number(v);
    else if (k === 'drop') DESK_LOOK.chair.drop = Number(v);
    else if (k === 'chair') DESK_LOOK.chair.color = '#' + v;
    else if (k === 'wood') DESK_LOOK.wood.base = '#' + v;
    else if (k === 'coat' || k === 'grain' || k === 'figure' || k === 'rough' || k === 'env') DESK_LOOK.wood[k] = Number(v);
  }

/**
 * THE ROOM AS A PHOTOGRAPHED ROOM (sweep 10 round 8; `&asideroom=0` on the studio URL shows the before: one flat grey
 * wall with nothing on it, a chair back that read as a dark block). Nothing here moves.
 *   wall   the window's light on the back wall: `lift` = its tone by the window (x the wall's colour), `far` = how
 *          much darker it is `reach` world units away (to the right), `top` = toward the ceiling (0 = flat)
 *   shelf  a birch shelf on the wall right of the monitor: its left end (`x` in 16:9, behind the monitor in the
 *          monitor shots; `xP` in 9:16, out of frame in them, so it shows in the wide only), its top (`y`),
 *          `len`, `deep`, `thick`; the two books stand `books` (`booksP`) in from that end; `under` = the soft shadow
 *          the shelf and the books leave on the wall (0 = none), thrown from `SUN_DESK.pos` like the slatted sun on them
 *   bookA  the upright book, `bookB` the one leaning on it (`lean` in radians): colour, thickness, height, depth
 *   mesh   the chair's backrest as a frame round a woven panel the desk shows through: `rim` = the frame's width
 *          (world units), `see` = how solid the weave is (1 = cloth, 0 = air), `ribs` = its bands down the back,
 *          `rib` = how much denser a band is, `drop` = how much lower the backrest sits (on top of DESK_LOOK's)
 * Look-dev: `&asideroom=far:0.3,top:0.1,lift:1.05,y:4.3,under:0.3,see:0.6,rim:0.34,rib:0.14,drop:0`.
 */
const ROOM_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('asideroom');
export const ROOM_LOOK = {
  on: ROOM_Q !== '0',
  wall: { lift: 1.05, far: 0.28, top: 0.1, reach: 26 },
  shelf: { x: 3.6, xP: 3.15, y: 4.3, len: 7.6, deep: 1.7, thick: 0.24, books: 1.15, booksP: 0.15, under: 0.3 },
  bookA: { color: '#6B8087', w: 0.38, h: 2.3, d: 1.45 },
  bookB: { color: '#E6DFCF', w: 0.28, h: 2.05, d: 1.4, lean: 0.24 },
  mesh: { rim: 0.34, see: 0.62, ribs: 19, rib: 0.14, drop: 0 },
};
if (ROOM_Q && ROOM_Q.includes(':'))
  for (const kv of ROOM_Q.split(',')) {
    const [k, v] = kv.split(':');
    const n = Number(v);
    if (k === 'far' || k === 'top' || k === 'lift' || k === 'reach') ROOM_LOOK.wall[k] = n;
    else if (k === 'y' || k === 'under' || k === 'x' || k === 'xP') ROOM_LOOK.shelf[k] = n;
    else if (k === 'see' || k === 'rim' || k === 'rib' || k === 'drop' || k === 'ribs') ROOM_LOOK.mesh[k] = n;
  }
/** the back wall's plane */
const WALL_Z = -9;

const lin = (h: string | number) => new THREE.Color(h as THREE.ColorRepresentation);

function std(color: string, env: THREE.Texture, rough = 0.6, envI = 0.25, metal = 0) {
  return new THREE.MeshStandardMaterial({ color: lin(color), roughness: rough, metalness: metal, envMap: env, envMapIntensity: envI });
}

function grainCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#D9CDBA';
  c.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512 + Math.sin(i * 1.7) * 3;
    c.strokeStyle = `rgba(150,120,90,${0.05 + 0.06 * Math.abs(Math.sin(i * 2.3))})`;
    c.lineWidth = 1 + Math.abs(Math.sin(i * 0.7)) * 2;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 64) c.lineTo(x, y + Math.sin(x * 0.01 + i) * 2.5);
    c.stroke();
  }
  return cv;
}

/** lacquered birch (DESK_LOOK.wood): long grain at three weights, a few cathedral arcs, pores, slow bands of tone.
 *  Every line is placed by index (no random numbers): the same canvas on every page */
function birchCanvas() {
  const L = DESK_LOOK.wood;
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 1024;
  const c = cv.getContext('2d')!;
  const fr = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  c.fillStyle = L.base;
  c.fillRect(0, 0, 2048, 1024);
  // slow bands of tone across the board (the planks' own colour)
  for (let i = 0; i < 9; i++) {
    const y = fr(i + 0.5) * 1024;
    const g = c.createLinearGradient(0, y - 90, 0, y + 90);
    const warm = i % 2 ? '120,84,40' : '255,240,214';
    g.addColorStop(0, `rgba(${warm},0)`);
    g.addColorStop(0.5, `rgba(${warm},${0.07 * L.figure})`);
    g.addColorStop(1, `rgba(${warm},0)`);
    c.fillStyle = g;
    c.fillRect(0, y - 90, 2048, 180);
  }
  // the long grain: many fine lines, some stronger, each with a slow wander
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * 1024 + (fr(i) - 0.5) * 3;
    const strong = fr(i + 9.1) > 0.86;
    c.strokeStyle = `rgba(132,96,58,${(strong ? 0.2 : 0.045 + 0.07 * fr(i + 3.3)) * L.grain})`;
    c.lineWidth = strong ? 1.6 + fr(i + 5.2) : 0.8 + fr(i + 2.1) * 0.8;
    c.beginPath();
    const ph = fr(i + 1.7) * 6.28;
    c.moveTo(0, y);
    for (let x = 0; x <= 2048; x += 32) c.lineTo(x, y + Math.sin(x * 0.0061 + ph) * 3.2 + Math.sin(x * 0.019 + i) * 1.1);
    c.stroke();
  }
  // cathedral figure: nested arcs where the cut runs through the growth rings
  for (let k = 0; k < 5; k++) {
    const cx = fr(k + 20.3) * 2048;
    const cy = fr(k + 31.9) * 1024;
    for (let r = 0; r < 9; r++) {
      c.strokeStyle = `rgba(126,88,50,${(0.16 - r * 0.012) * L.figure})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(cx, cy, 150 + r * 62, 7 + r * 5.5, 0, Math.PI * 0.08, Math.PI * 0.92);
      c.stroke();
    }
  }
  // pores: short dark dashes along the grain
  c.strokeStyle = `rgba(104,74,44,${0.22 * L.grain})`;
  c.lineWidth = 1;
  for (let i = 0; i < 2600; i++) {
    const x = fr(i * 1.31 + 0.2) * 2048;
    const y = fr(i * 2.17 + 0.6) * 1024;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 5 + fr(i + 0.9) * 12, y + (fr(i + 4.4) - 0.5));
    c.stroke();
  }
  return cv;
}

/** a soft round dark that fades to nothing at its rim (the contact under things on the desk) */
function contactCanvas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(20,16,12,1)');
  g.addColorStop(0.55, 'rgba(20,16,12,0.62)');
  g.addColorStop(1, 'rgba(20,16,12,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return cv;
}

/** convex outline of a set of 2D points (for a box's shadow on the wall) */
function hull2(pts: [number, number][]) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: [number, number][] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop();
    up.push(p[i]);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** the back wall's light (ROOM_LOOK.wall): brightest by the window, falling off to the right and toward the ceiling,
 *  and the soft shadows of the shelf and its books (`shadows`: outlines on the wall, world units). One canvas over the
 *  whole wall (80 x 40 world units); it multiplies the wall's colour (white = no change). Drawn once, no random numbers */
function wallCanvas(shadows: [number, number][][]) {
  const W = ROOM_LOOK.wall;
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 1024;
  const c = cv.getContext('2d')!;
  const k = 2048 / 80;
  const X = (x: number) => (x + 40) * k;
  const Y = (y: number) => (30 - y) * k;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 2048, 1024);
  // away from the window (its middle is at x -10, y 9)
  const g = c.createRadialGradient(X(-10), Y(9), 6 * k, X(-10), Y(9), W.reach * k);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.45, `rgba(0,0,0,${W.far * 0.6})`);
  g.addColorStop(1, `rgba(0,0,0,${W.far})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 2048, 1024);
  // toward the ceiling
  const gt = c.createLinearGradient(0, Y(6.5), 0, Y(16));
  gt.addColorStop(0, 'rgba(0,0,0,0)');
  gt.addColorStop(1, `rgba(0,0,0,${W.top})`);
  c.fillStyle = gt;
  c.fillRect(0, 0, 2048, Y(6.5));
  // the shelf's and the books' shadows: one soft shape, one darkness
  if (ROOM_LOOK.shelf.under > 0 && shadows.length) {
    c.filter = `blur(${(0.2 * k).toFixed(1)}px)`;
    c.fillStyle = `rgba(0,0,0,${ROOM_LOOK.shelf.under})`;
    c.beginPath();
    for (const h of shadows) {
      h.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))));
      c.closePath();
    }
    c.fill();
    c.filter = 'none';
  }
  return cv;
}

/** the backrest's camera side (ROOM_LOOK.mesh): a solid frame round a woven panel. Alpha = how solid, the colour is the
 *  chair's cloth. The same left to right and top to bottom, so the face's UV direction does not matter */
function meshCanvas() {
  const M = ROOM_LOOK.mesh;
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  c.fillStyle = DESK_LOOK.chair.color;
  c.globalAlpha = M.see;
  c.fillRect(0, 0, S, S);
  const pitch = S / M.ribs;
  c.globalAlpha = M.rib;
  for (let i = 0; i < M.ribs; i++) c.fillRect(0, (i + 0.25) * pitch, S, pitch * 0.5);
  c.globalAlpha = 1;
  const rx = (M.rim / CHAIR_BACK.w) * S;
  const ry = (M.rim / CHAIR_BACK.h) * S;
  const r = (0.5 / CHAIR_BACK.w) * S;
  c.beginPath();
  c.rect(0, 0, S, S);
  c.moveTo(rx + r, ry);
  c.arcTo(S - rx, ry, S - rx, S - ry, r);
  c.arcTo(S - rx, S - ry, rx, S - ry, r);
  c.arcTo(rx, S - ry, rx, ry, r);
  c.arcTo(rx, ry, S - rx, ry, r);
  c.closePath();
  c.fill('evenodd');
  return cv;
}

function windowCanvas() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 768;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, 768);
  g.addColorStop(0, '#F4F8FF');
  g.addColorStop(1, '#DDE6F2');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 768);
  // horizontal blinds
  for (let y = 0; y < 768; y += 30) {
    c.fillStyle = 'rgba(160,168,180,0.55)';
    c.fillRect(0, y, 512, 9);
  }
  return cv;
}

export class DeskSet {
  readonly group = new THREE.Group();
  readonly paper: THREE.Mesh;
  readonly screen: THREE.Mesh;
  readonly screenCv = document.createElement('canvas');
  readonly paperCv = document.createElement('canvas');
  readonly key: THREE.DirectionalLight;
  readonly fill: THREE.HemisphereLight;
  readonly sun: THREE.SpotLight;
  readonly sunDesk!: THREE.SpotLight;
  /** the monitor in use (landscape or pivoted) */
  readonly mon: typeof DESK.monitor;
  private screenTex: THREE.CanvasTexture;
  private viewU!: { uView: { value: THREE.Texture | null }; uViewOn: { value: number }; uViewRect: { value: THREE.Vector4 } };
  private paperTex: THREE.CanvasTexture;
  private paperKey = '';
  /** the header phrases' rectangles on the page (canvas px), from the last draw */
  rects: Record<string, [number, number, number, number]> = {};

  constructor(readonly cin: Cinema) {
    const env = cin.envMap;
    const g = this.group;
    // the room: a pale wall, a window with blinds (left), the floor far below
    const ROOM = ROOM_LOOK;
    const wallM = std('#E4E3DE', env, 0.95, 0.1);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), wallM);
    wall.position.set(0, 10, WALL_Z);
    g.add(wall);
    const winTex = new THREE.CanvasTexture(windowCanvas());
    winTex.colorSpace = THREE.SRGBColorSpace;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 13.5), new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }));
    win.position.set(-10, 9, -8.95);
    g.add(win);
    const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), std('#DCDAD4', env, 0.95, 0.1));
    sideWall.position.set(-18, 10, 6);
    sideWall.rotation.y = Math.PI / 2;
    g.add(sideWall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std('#9A9590', env, 0.9, 0.1));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -7.4;
    g.add(floor);
    // the desk
    const LOOK = DESK_LOOK;
    const wood = new THREE.CanvasTexture(LOOK.on ? birchCanvas() : grainCanvas());
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(2, 1);
    if (LOOK.on) wood.anisotropy = 8;
    const deskMat = LOOK.on
      ? new THREE.MeshPhysicalMaterial({ map: wood, roughness: LOOK.wood.rough, clearcoat: LOOK.wood.coat, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: LOOK.wood.env })
      : new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, envMap: env, envMapIntensity: 0.18 });
    // the soft dark where each thing stands on the wood (x, z, half-width, half-depth)
    if (LOOK.on && LOOK.contact.a > 0) {
      const ct = new THREE.CanvasTexture(contactCanvas());
      const cm = new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: LOOK.contact.a, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const Mn = cin.portrait ? DESK.monitorTall : DESK.monitor;
      const spots: [number, number, number, number][] = [
        [Mn.x, Mn.z - 0.1, 1.35, 0.95],
        [-0.2, 0.9, 2.25, 0.8],
        [-3.5, 1.2, 0.3, 0.4],
        [-5.2, -0.4, 0.5, 0.5],
        [-3.7, 0.6, 0.45, 0.45],
      ];
      for (const [x, z, hw, hd] of spots) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw * LOOK.contact.spread, 2 * hd * LOOK.contact.spread), cm);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.008, z);
        m.renderOrder = 1;
        g.add(m);
      }
    }
    const desk = new THREE.Mesh(new RoundedBoxGeometry(22, 0.5, 10, 2, 0.05), deskMat);
    desk.position.set(0, -0.25, 0);
    desk.receiveShadow = true;
    g.add(desk);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), std('#B9B6B0', env, 0.4, 0.3, 0.6));
      leg.position.set(sx * 10.2, -3.9, 4.2);
      g.add(leg);
    }
    // the room (ROOM_LOOK): a birch shelf with two books on the wall right of the monitor, and the wall's own light
    if (ROOM.on) {
      const S = ROOM.shelf;
      const A = ROOM.bookA;
      const B = ROOM.bookB;
      const x0 = cin.portrait ? S.xP : S.x;
      const bx = x0 + (cin.portrait ? S.booksP : S.books);
      const shelf = new THREE.Mesh(new RoundedBoxGeometry(S.len, S.thick, S.deep, 2, 0.04), deskMat);
      shelf.position.set(x0 + S.len / 2, S.y - S.thick / 2, WALL_Z + S.deep / 2);
      const bookA = new THREE.Mesh(new RoundedBoxGeometry(A.w, A.h, A.d, 2, 0.03), std(A.color, env, 0.7, 0.15));
      bookA.position.set(bx + A.w / 2, S.y + A.h / 2, WALL_Z + 0.1 + A.d / 2);
      // the second book stands on its lower left edge and rests its upper left edge on the first
      const lean = new THREE.Group();
      const bookB = new THREE.Mesh(new RoundedBoxGeometry(B.w, B.h, B.d, 2, 0.03), std(B.color, env, 0.75, 0.15));
      bookB.position.set(B.w / 2, B.h / 2, 0);
      lean.add(bookB);
      lean.position.set(bx + A.w + B.h * Math.sin(B.lean), S.y, WALL_Z + 0.1 + B.d / 2);
      lean.rotation.z = B.lean;
      g.add(shelf, bookA, lean);
      // their shadows on the wall, thrown from the sun that stripes them (SUN_DESK.pos); the wall takes no shadow map
      const sunP = new THREE.Vector3(...SUN_DESK.pos);
      const casters = [shelf, bookA, bookB];
      const shadows = casters.map((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
        const bb = new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute);
        const pts: [number, number][] = [];
        for (let i = 0; i < 8; i++) {
          const v = new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z);
          for (let o: THREE.Object3D | null = m; o && o !== g; o = o.parent) {
            o.updateMatrix();
            v.applyMatrix4(o.matrix);
          }
          const k = (sunP.z - WALL_Z) / (sunP.z - v.z);
          pts.push([sunP.x + (v.x - sunP.x) * k, sunP.y + (v.y - sunP.y) * k]);
        }
        return hull2(pts);
      });
      const wt = new THREE.CanvasTexture(wallCanvas(shadows));
      wt.colorSpace = THREE.NoColorSpace;
      wallM.map = wt;
      wallM.color.multiplyScalar(ROOM.wall.lift);
    }
    // the monitor: a thin black glass bezel on a brushed aluminium shell, an aluminium arm and foot
    const M = (this.mon = cin.portrait ? DESK.monitorTall : DESK.monitor);
    // bead-blasted anodised aluminium: matte enough to take the blinds' stripes (a mirror-bright one read as a white block)
    const alu = new THREE.MeshPhysicalMaterial({ color: lin('#A3A8AF'), metalness: 0.55, roughness: 0.42, anisotropy: 0.6, envMap: env, envMapIntensity: 0.35 });
    const bezelM = new THREE.MeshPhysicalMaterial({ color: lin('#0E0F11'), metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env, envMapIntensity: 0.55 });
    const base = new THREE.Mesh(new RoundedBoxGeometry(2.7, 0.1, 1.9, 3, 0.045), alu);
    base.position.set(M.x, 0.05, M.z - 0.1);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(1.15, 3.1, 0.14, 3, 0.06), alu);
    neck.position.set(M.x, 1.75, M.z - 0.62);
    neck.rotation.x = -0.12;
    const shell = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.16, M.h + 0.2, 0.2, 4, 0.08), alu);
    shell.position.set(M.x, M.y, M.z - 0.06);
    const hump = new THREE.Mesh(new RoundedBoxGeometry(M.w * 0.42, M.h * 0.38, 0.22, 4, 0.1), alu);
    hump.position.set(M.x, M.y - M.h * 0.08, M.z - 0.22);
    const body = new THREE.Mesh(new RoundedBoxGeometry(M.w + 0.14, M.h + 0.18, 0.06, 3, 0.03), bezelM);
    body.position.set(M.x, M.y, M.z + 0.1);
    for (const m of [base, neck, shell, hump, body]) {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    const SP = cin.portrait ? SCREEN_PX_TALL : SCREEN_PX;
    this.screenCv.width = SP.w;
    this.screenCv.height = SP.h;
    this.screenTex = new THREE.CanvasTexture(this.screenCv);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.anisotropy = 8;
    const screenMat = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, color: new THREE.Color(0.95, 0.95, 0.95) });
    // a 3D render shown through the canvas where it is clear (S4's detector: aside-detector.ts); off = the canvas alone
    const vu = { uView: { value: null as THREE.Texture | null }, uViewOn: { value: 0 }, uViewRect: { value: new THREE.Vector4(0, 0, 1, 1) } };
    this.viewU = vu;
    screenMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, vu);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uView; uniform float uViewOn; uniform vec4 uViewRect;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          if (uViewOn > 0.5) {
            vec2 vq = (vMapUv - uViewRect.xy) / uViewRect.zw;
            vec3 vr = texture2D(uView, clamp(vq, 0.0, 1.0)).rgb;
            vr = vr / (1.0 + 0.18 * vr);
            diffuseColor.rgb = mix(vr, diffuseColor.rgb, diffuseColor.a);
          }
          diffuseColor.a = 1.0;`,
        );
    };
    screenMat.customProgramCacheKey = () => 'icDeskScreenView';
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(M.w, M.h), screenMat);
    this.screen.position.set(M.x, M.y, M.z + 0.135);
    g.add(this.screen);
    // a faint glass reflection over the screen
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(M.w, M.h),
      new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.08, envMap: env, envMapIntensity: 0.25, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glass.position.set(M.x, M.y, M.z + 0.14);
    g.add(glass);
    // keyboard: a slim aluminium base with white caps (five rows and a space bar)
    const kb = new THREE.Mesh(new RoundedBoxGeometry(4.5, 0.12, 1.6, 2, 0.05), alu);
    kb.position.set(-0.2, 0.06, 0.9);
    kb.castShadow = true;
    kb.receiveShadow = true;
    g.add(kb);
    const capMat = new THREE.MeshPhysicalMaterial({ color: lin('#F1F1EE'), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, envMap: env, envMapIntensity: 0.3 });
    const keyGeo = new RoundedBoxGeometry(0.27, 0.07, 0.25, 2, 0.03);
    const keys = new THREE.InstancedMesh(keyGeo, capMat, 5 * 14 + 1);
    const m4 = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 14; k++) {
        m4.makeTranslation(-2.27 + k * 0.3 + (r % 2) * 0.06, 0.155, 0.3 + r * 0.27);
        keys.setMatrixAt(n++, m4);
      }
    m4.compose(new THREE.Vector3(-0.2, 0.155, 0.3 + 5 * 0.27), new THREE.Quaternion(), new THREE.Vector3(6.2, 1, 1));
    keys.setMatrixAt(n++, m4);
    keys.castShadow = true;
    keys.receiveShadow = true;
    g.add(keys);
    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 16), std('#CFCFCC', env, 0.45, 0.3));
    mouse.scale.set(0.72, 0.38, 1);
    mouse.position.set(-3.5, 0.14, 1.2);
    mouse.castShadow = true;
    g.add(mouse);
    // a white mug, a yellow highlighter by the paper
    const mug = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 1.1, 36), std('#F2F1EC', env, 0.25, 0.35));
    cup.position.y = 0.55;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.44, 32), std('#3A2618', env, 0.2, 0.3));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 1.0;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 24), cup.material as THREE.Material);
    handle.position.set(0.55, 0.58, 0);
    mug.add(cup, coffee, handle);
    mug.position.set(-5.2, 0, -0.4);
    mug.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(mug);
    const hl = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 18), std('#F2D12B', env, 0.35, 0.3));
    barrel.rotation.z = Math.PI / 2;
    const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 18), std('#2B2B2B', env, 0.4, 0.3));
    capM.rotation.z = Math.PI / 2;
    capM.position.x = 0.78;
    hl.add(barrel, capM);
    hl.position.set(DESK.paper.x + 1.75, 0.13, DESK.paper.z - 0.4);
    hl.rotation.y = 0.5;
    hl.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(hl);
    // a potted plant (left of the monitor): soft green foreground in the monitor shots
    const plant = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.0, 28), std('#CFC8BE', env, 0.7, 0.2));
    pot.position.y = 0.5;
    plant.add(pot);
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.32, 0.9, 0, 1.9);
    leafShape.quadraticCurveTo(-0.32, 0.9, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    const leafMat = new THREE.MeshStandardMaterial({ color: lin('#4E7A48'), roughness: 0.55, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.2 });
    for (let i = 0; i < 9; i++) {
      const lf = new THREE.Mesh(leafGeo, leafMat);
      const a = (i / 9) * Math.PI * 2;
      lf.position.set(Math.cos(a) * 0.12, 0.95, Math.sin(a) * 0.12);
      lf.rotation.set(0, -a + Math.PI / 2, 0);
      lf.rotateX(-0.35 - 0.25 * ((i * 37) % 5) / 5);
      lf.scale.setScalar(0.9 + ((i * 13) % 4) * 0.12);
      lf.castShadow = true;
      plant.add(lf);
    }
    plant.position.set(-3.7, 0, 0.6);
    g.add(plant);
    // an empty office chair
    const chair = new THREE.Group();
    const fabric = std('#2C2E33', env, 0.85, 0.12);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(4.6, 0.7, 4.4, 3, 0.25), fabric);
    seat.position.y = -3.1;
    // the backrest (S3's soft foreground): a moulded shell, curved round the sitter and narrower at the top, its back a
    // satin dark plastic that takes the room's light along its rounded top edge (a flat box read as a black slab)
    const backG = new RoundedBoxGeometry(CHAIR_BACK.w, CHAIR_BACK.h, 0.6, 6, 0.28);
    const bp = backG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const nx = bp.getX(i) / (CHAIR_BACK.w / 2);
      const ny = bp.getY(i) / CHAIR_BACK.h + 0.5;
      bp.setX(i, bp.getX(i) * (1 - CHAIR_BACK.taper * ny));
      bp.setZ(i, bp.getZ(i) - CHAIR_BACK.wrap * nx * nx);
    }
    backG.computeVertexNormals();
    // (round 6: a slate cloth that takes the window's light, a little lower: the near-black shell read as a block)
    const shellM = LOOK.on
      ? new THREE.MeshPhysicalMaterial({ color: lin(LOOK.chair.color), roughness: LOOK.chair.rough, sheen: LOOK.chair.sheen, sheenRoughness: 0.5, sheenColor: lin('#AEB6C4'), envMap: env, envMapIntensity: 0.4 })
      : new THREE.MeshPhysicalMaterial({ color: lin('#2B2D33'), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.55 });
    // (round 8, ROOM_LOOK.mesh: the side the camera sees is a frame round a woven panel the desk shows through)
    const meshOn = ROOM.on && LOOK.on && backG.groups.length === 6;
    let backM: THREE.Material | THREE.Material[] = shellM;
    if (meshOn) {
      const mt = new THREE.CanvasTexture(meshCanvas());
      mt.colorSpace = THREE.SRGBColorSpace;
      mt.anisotropy = 8;
      const meshM = new THREE.MeshPhysicalMaterial({ map: mt, transparent: true, roughness: LOOK.chair.rough, sheen: LOOK.chair.sheen, sheenRoughness: 0.5, sheenColor: lin('#AEB6C4'), envMap: env, envMapIntensity: 0.4 });
      backM = [shellM, shellM, shellM, shellM, meshM, shellM];
    }
    const back = new THREE.Mesh(backG, backM);
    if (meshOn) back.renderOrder = 2;
    back.position.set(0, -0.7 - (LOOK.on ? LOOK.chair.drop : 0) - (meshOn ? ROOM.mesh.drop : 0), 2.2);
    back.rotation.x = -0.12;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.5, 16), std('#9EA2A8', env, 0.3, 0.5, 0.8));
    post.position.y = -5.0;
    chair.add(seat, back, post);
    chair.position.set(DESK.chair.x, 0, DESK.chair.z);
    chair.rotation.y = DESK.chair.yaw;
    chair.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.add(chair);
    // the printed summary (a slightly curled A4 sheet)
    this.paperCv.width = PAPER_PX.w;
    this.paperCv.height = PAPER_PX.h;
    this.paperTex = new THREE.CanvasTexture(this.paperCv);
    this.paperTex.colorSpace = THREE.SRGBColorSpace;
    this.paperTex.anisotropy = 16;
    const pg = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 20, 28);
    const pp = pg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i) / (PAPER.w / 2);
      const y = pp.getY(i) / (PAPER.h / 2);
      pp.setZ(i, 0.025 * x * x + 0.02 * Math.max(0, -y) * Math.max(0, -y));
    }
    pg.computeVertexNormals();
    this.paper = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: this.paperTex, roughness: 0.85, envMap: env, envMapIntensity: 0.12 }));
    this.paper.rotation.set(-Math.PI / 2, 0, DESK.paper.yaw);
    this.paper.position.set(DESK.paper.x, 0.012, DESK.paper.z);
    this.paper.receiveShadow = true;
    g.add(this.paper);
    // daylight: the window key (cool, soft shadows), a sky fill
    this.key = new THREE.DirectionalLight(lin('#EEF2FA'), DAY.key);
    this.key.position.set(-12, 14, -4);
    this.key.target.position.set(1, 0, 0.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = -12;
    sc.right = 12;
    sc.top = 10;
    sc.bottom = -10;
    this.key.shadow.radius = 6;
    this.key.shadow.bias = -0.0005;
    g.add(this.key, this.key.target);
    this.fill = new THREE.HemisphereLight(lin('#F2F4F8'), lin('#B8B0A6'), DAY.fill);
    g.add(this.fill);
    // sun through the blinds: a spot with a slatted cookie throws soft stripes across the desk and the report
    const cookie = document.createElement('canvas');
    cookie.width = 256;
    cookie.height = 256;
    {
      const c = cookie.getContext('2d')!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, 256, 256);
      const g2 = c.createRadialGradient(128, 128, 20, 128, 128, 128);
      g2.addColorStop(0, 'rgba(255,255,255,1)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      for (let y = 0; y < 256; y += 22) {
        c.fillStyle = g2;
        c.fillRect(0, y + 6, 256, 12);
      }
    }
    const ct = new THREE.CanvasTexture(cookie);
    ct.colorSpace = THREE.SRGBColorSpace;
    this.sun = new THREE.SpotLight(lin('#FFF4E2'), DAY.sun, 60, 0.42, 0.5, 2);
    this.sun.position.set(-13, 12, -3);
    this.sun.target.position.set(2.2, 0, 1.4);
    this.sun.map = ct;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 3;
    g.add(this.sun, this.sun.target);
    const sd = new THREE.SpotLight(lin(SUN_DESK.color), SUN_DESK.power, 60, SUN_DESK.angle, SUN_DESK.penumbra, 2);
    sd.position.set(...SUN_DESK.pos);
    sd.target.position.set(...SUN_DESK.at);
    sd.map = ct;
    sd.castShadow = true;
    sd.shadow.mapSize.set(2048, 2048);
    sd.shadow.bias = -0.0004;
    sd.shadow.radius = 3;
    this.sunDesk = sd;
    g.add(sd, sd.target);
    this.drawPaper({ year: 0, lab: 0, labNote: 0, what: 0 });
  }

  /** redraw the paper's highlights (from prepare; skips if unchanged) */
  drawPaper(ink: ReportInk) {
    const key = [ink.year, ink.lab, ink.labNote, ink.what].map((v) => v.toFixed(3)).join('|');
    if (key === this.paperKey) return;
    this.paperKey = key;
    this.rects = drawReport(this.paperCv.getContext('2d')!, ink);
    this.paperTex.needsUpdate = true;
  }

  /** redraw the monitor (pass a drawing function from aside-print.ts) */
  drawScreen(f: (c: CanvasRenderingContext2D) => void) {
    f(this.screenCv.getContext('2d')!);
    this.screenTex.needsUpdate = true;
  }

  /** show a 3D render through the screen's clear canvas pixels (rect: u0, v0, du, dv on the texture), or none */
  setView(tex: THREE.Texture | null, rect?: THREE.Vector4) {
    this.viewU.uView.value = tex;
    this.viewU.uViewOn.value = tex ? 1 : 0;
    if (rect) this.viewU.uViewRect.value.copy(rect);
  }

  /** world point on the paper, u/v 0..1 from its top-left (canvas orientation) */
  paperPoint(u: number, v: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.paper.localToWorld(out.set((u - 0.5) * PAPER.w, (0.5 - v) * PAPER.h, 0.03));
  }
  /** world point on the monitor screen, u/v 0..1 from its top-left */
  screenPoint(u: number, v: number, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.screen.localToWorld(out.set((u - 0.5) * this.mon.w, (0.5 - v) * this.mon.h, 0.01));
  }
}
