import * as THREE from 'three';
import type { Cinema } from '../../cinema.ts';
import { LumenLines } from './lines.ts';
import { Loft, ORDER, occluderMaterial } from './forms.ts';
import { Form } from './form.ts';
import { GlowBall, GlowQuad } from './glow.ts';
import { ROOM, ARCH } from './room.ts';
import { shade } from './light.ts';
import { night, MOON } from '../toy/set-night.ts';

/**
 * LUMEN ROOM SET: the show's kitchen (room.ts layout) drawn in lines of light,
 * for Act II, when the lamp is off and the screens are the only light.
 *
 *   room   walls' edges, the window frame, the front door, the hall doorway,
 *          the kitchen run (counter, stove, fridge, cabinets), the table, the
 *          chairs, the pendant (dark): one static batch whose colour the Act II
 *          arc tints Cherenkov blue, spreading out from the laptop (setBlue)
 *   city   the night city through the window: skyline, lit windows (fewer as
 *          the night goes on), a thin moon; its own static batch, never tinted
 *   live   the lamp's outline (flares when the lamp comes back on), the clock's
 *          hands at the scene's hour; drawn into the dynamic batch each sub-frame
 *
 * Occluders: the walls (with the window, door and doorway cut out), the floor,
 * the table top, the counter and the fridge, so lines hide behind them.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const C: number[] = [];
const W: number[] = [];

/** the room's line colours before the blue takes them (dim warm white: a room remembered in the dark) */
export const ROOM_INK: [number, number, number] = [0.86, 0.74, 0.6];
const CITY: [number, number, number] = [0.45, 0.5, 0.68];
const CITY_FAR: [number, number, number] = [0.3, 0.34, 0.5];
const LIT: [number, number, number] = [1.0, 0.66, 0.34];
const LIT_COOL: [number, number, number] = [0.85, 0.85, 0.8];

function poly(pts: THREE.Vector3[]) {
  const a: number[] = [];
  for (const p of pts) a.push(p.x, p.y, p.z);
  return a;
}

export function rrect(cx: number, cz: number, hx: number, hz: number, r: number, y: number, n = 10) {
  const pts: THREE.Vector3[] = [];
  const corners: [number, number, number][] = [
    [cx + hx - r, cz + hz - r, 0],
    [cx - hx + r, cz + hz - r, Math.PI / 2],
    [cx - hx + r, cz - hz + r, Math.PI],
    [cx + hx - r, cz - hz + r, Math.PI * 1.5],
  ];
  for (const [x, z, a0] of corners)
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push(V(x + Math.cos(a) * r, y, z + Math.sin(a) * r));
    }
  pts.push(pts[0].clone());
  return pts;
}

/** a wall occluder: a rectangle in a plane with rectangular holes */
function wallOcc(w0: number, w1: number, y0: number, y1: number, holes: [number, number, number, number][]) {
  const shape = new THREE.Shape();
  shape.moveTo(w0, y0);
  shape.lineTo(w1, y0);
  shape.lineTo(w1, y1);
  shape.lineTo(w0, y1);
  shape.lineTo(w0, y0);
  for (const [a0, a1, b0, b1] of holes) {
    const h = new THREE.Path();
    h.moveTo(a0, b0);
    h.lineTo(a0, b1);
    h.lineTo(a1, b1);
    h.lineTo(a1, b0);
    h.lineTo(a0, b0);
    shape.holes.push(h);
  }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), occluderMaterial(0));
  (m.material as THREE.ShaderMaterial).side = THREE.DoubleSide;
  m.renderOrder = ORDER.occ;
  return m;
}

export class RoomSet {
  readonly room: LumenLines;
  readonly city: LumenLines;
  readonly group = new THREE.Group();
  readonly shade: Form;
  readonly bulb: GlowBall;
  readonly moonHaze: GlowBall;
  private lit: number;
  private moonR = 1.2;

  /** clock: hours after midnight at the scene's start (fewer city windows lit late) */
  constructor(cin: Cinema, parent: THREE.Object3D, clock: number) {
    parent.add(this.group);
    this.room = new LumenLines(cin, { maxVerts: 40000, order: ORDER.lines - 2, mirrorOrder: ORDER.mirror - 2 });
    this.city = new LumenLines(cin, { maxVerts: 60000, order: ORDER.lines - 3, mirrorOrder: ORDER.mirror - 3 });
    this.group.add(this.room.group, this.city.group);
    // the draw-on starts at the laptop's screen and spreads out through the room; the city last
    const origin = ROOM.props.laptop.pos.clone().add(V(0, 0.15, 0));
    this.room.revealOrigin = origin;
    this.city.revealOrigin = origin;
    this.city.revealRadius = 1.5;
    const T = ROOM.table;
    for (const L of [this.room, this.city]) L.setMirror(T.y, T.cx, T.cz, T.hx, T.hz, T.r);
    // the city thins out after midnight: about 42% of windows lit at 11 p.m., 15% at 4 a.m.
    // the toy set's night: how many city windows are still lit, where the moon is
    const nt = night(clock);
    this.lit = nt.lit;
    // occluders: back wall (window), right wall (door), left wall (doorway), floor, table top, counter, fridge
    const Wn = ROOM.window, D = ROOM.door, DW = ROOM.doorway;
    const back = wallOcc(ROOM.sideL - 0.01, ROOM.sideR + 0.01, -0.5, ROOM.ceiling + 1, [[Wn.x0, Wn.x1, Wn.y0, Wn.y1]]);
    back.position.z = ROOM.wallZ;
    const right = wallOcc(ROOM.wallZ - 0.01, 6, -0.5, ROOM.ceiling + 1, [[D.z - D.w / 2, D.z + D.w / 2, 0, D.h]]);
    right.rotation.y = -Math.PI / 2;
    right.position.x = ROOM.sideR;
    const left = wallOcc(-6, -ROOM.wallZ + 0.01, -0.5, ROOM.ceiling + 1, [[-(DW.z + DW.w / 2), -(DW.z - DW.w / 2), 0, DW.h]]);
    left.rotation.y = Math.PI / 2;
    left.position.x = ROOM.sideL;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), occluderMaterial(0));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.001;
    floor.renderOrder = ORDER.table;
    const top = new THREE.Mesh(new THREE.BoxGeometry(T.hx * 2 - 0.01, T.thick, T.hz * 2 - 0.01), occluderMaterial(0));
    top.position.set(T.cx, T.y - T.thick / 2 - 0.002, T.cz);
    top.renderOrder = ORDER.table;
    const Cn = ROOM.counter, F = ROOM.fridge;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(Cn.x1 - Cn.x0 - 0.01, Cn.y, Cn.z1 - Cn.z0 - 0.01), occluderMaterial(0));
    counter.position.set((Cn.x0 + Cn.x1) / 2, Cn.y / 2, (Cn.z0 + Cn.z1) / 2);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(F.x1 - F.x0 - 0.01, F.h, F.z1 - F.z0 - 0.01), occluderMaterial(0));
    fridge.position.set((F.x0 + F.x1) / 2, F.h / 2, (F.z0 + F.z1) / 2);
    // the hall behind the doorway and the landing behind the front door: walled in, so nothing beyond shows
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), occluderMaterial(0));
      (m.material as THREE.ShaderMaterial).side = THREE.BackSide;
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m.renderOrder = ORDER.occ;
      return m;
    };
    const Hl = ARCH.hall, Po = ARCH.porch, Dr = ARCH.door;
    const hallBox = box(Hl.x0 - 0.05, ROOM.sideL - 0.02, -0.01, Hl.ceiling, Hl.z0 - 0.02, Hl.z1 + 0.02);
    const porchBox = box(ROOM.sideR + 0.02, Po.x1, -0.01, Po.ceiling, Po.z0, Po.z1);
    // the closed front door's leaf
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(Dr.z1 - Dr.z0, Dr.height), occluderMaterial(0));
    (leaf.material as THREE.ShaderMaterial).side = THREE.DoubleSide;
    leaf.rotation.y = Math.PI / 2;
    leaf.position.set(ROOM.sideR - 0.015, Dr.height / 2, (Dr.z0 + Dr.z1) / 2);
    leaf.renderOrder = ORDER.occ;
    this.group.add(back, right, left, floor, top, counter, fridge, hallBox, porchBox, leaf);
    // the pendant shade (outlined from the camera every frame)
    const Lp = ROOM.lamp;
    const dome = new Loft(0, Lp.h, [
      { h: 0, rx: Lp.r, rz: Lp.r },
      { h: 0.25, rx: Lp.r * 0.97, rz: Lp.r * 0.97 },
      { h: 0.6, rx: Lp.r * 0.78, rz: Lp.r * 0.78 },
      { h: 0.88, rx: Lp.r * 0.42, rz: Lp.r * 0.42 },
      { h: 1, rx: 0.018, rz: 0.018 },
    ], 0.002, 0.012);
    this.shade = new Form(dome.geometry(18, 40), { minLen: 0.02, step: 0.006 }).addTo(this.group);
    this.shade.place(new THREE.Matrix4().makeTranslation(Lp.pos.x, Lp.pos.y, Lp.pos.z));
    this.bulb = new GlowBall({ w: 0.9, color: new THREE.Color(1.0, 0.72, 0.42), intensity: 0, soft: 6 });
    this.bulb.mesh.position.copy(Lp.pos).add(V(0, 0.02, 0));
    this.moonHaze = new GlowBall({ w: 12, color: new THREE.Color(0.7, 0.75, 0.9), intensity: 0.1, soft: 6 });
    {
      const w = ARCH.window;
      this.moonHaze.mesh.position.set(w.cx, (w.y0 + w.y1) / 2, w.glassZ).addScaledVector(nt.moonDir, 74);
      this.moonR = 74 * Math.tan(THREE.MathUtils.degToRad(MOON.size / 2));
    }
    this.group.add(this.bulb.mesh, this.moonHaze.mesh);
    this.buildRoom();
    this.buildCity();
  }

  private line(L: LumenLines, pts: THREE.Vector3[], w: number, k: number, col: [number, number, number] = ROOM_INK, fadeLow = true) {
    const a = poly(pts);
    C.length = 0;
    for (const p of pts) {
      // lines thin into the dark near the floor
      const f = fadeLow ? 0.35 + 0.65 * Math.min(1, Math.max(0, p.y / 0.9)) : 1;
      C.push(f, f, f);
    }
    L.stroke(a, pts.length, { width: w, color: col, intensity: k, glow: 0.8 }, null, C);
  }

  private buildRoom() {
    const L = this.room;
    L.begin();
    const R = ROOM, z = R.wallZ, xl = R.sideL, xr = R.sideR, H = R.ceiling, zf = ARCH.front;
    const ink = ROOM_INK;
    // the room's edges: skirting and ceiling lines, the back corners
    this.line(L, [V(xl, 0.004, zf), V(xl, 0.004, z), V(xr, 0.004, z), V(xr, 0.004, zf)], 1.2, 0.3);
    this.line(L, [V(xl, 0.09, zf), V(xl, 0.09, z), V(xr, 0.09, z), V(xr, 0.09, zf)], 0.9, 0.14);
    this.line(L, [V(xl, H, zf), V(xl, H, z), V(xr, H, z), V(xr, H, zf)], 1.1, 0.2, ink, false);
    this.line(L, [V(xl, 0, z), V(xl, H, z)], 1.1, 0.22);
    this.line(L, [V(xr, 0, z), V(xr, H, z)], 1.1, 0.22);
    // the window, deep in the thick outside wall: the opening, the reveal back to the glass, the steel frame
    const Wn = ARCH.window, gz = Wn.glassZ;
    this.line(L, [V(Wn.x0, Wn.y0, z), V(Wn.x1, Wn.y0, z), V(Wn.x1, Wn.y1, z), V(Wn.x0, Wn.y1, z), V(Wn.x0, Wn.y0, z)], 1.6, 0.45, ink, false);
    for (const [x, y] of [[Wn.x0, Wn.y0], [Wn.x1, Wn.y0], [Wn.x1, Wn.y1], [Wn.x0, Wn.y1]]) this.line(L, [V(x, y, z), V(x, y, gz)], 1.0, 0.3, ink, false);
    this.line(L, [V(Wn.x0, Wn.y0, gz), V(Wn.x1, Wn.y0, gz), V(Wn.x1, Wn.y1, gz), V(Wn.x0, Wn.y1, gz), V(Wn.x0, Wn.y0, gz)], 1.9, 0.6, ink, false);
    for (const x of Wn.mullions) this.line(L, [V(x, Wn.y0, gz), V(x, Wn.y1, gz)], 1.5, 0.5, ink, false);
    this.line(L, [V(Wn.x0, Wn.transom, gz), V(Wn.x1, Wn.transom, gz)], 1.4, 0.45, ink, false);
    // the casement's handle
    this.line(L, [V(Wn.sash.x1 - 0.04, 1.3, gz + 0.02), V(Wn.sash.x1 - 0.04, 1.42, gz + 0.02)], 1.8, 0.5, ink, false);
    // the sill, and the radiator under the window
    this.line(L, [V(Wn.x0 - 0.05, Wn.y0 - 0.015, z + 0.06), V(Wn.x1 + 0.05, Wn.y0 - 0.015, z + 0.06)], 1.5, 0.45, ink, false);
    const DR = ARCH.dressing;
    {
      const rd = DR.radiator;
      this.line(L, [V(rd.x0, rd.y0, rd.z), V(rd.x1, rd.y0, rd.z), V(rd.x1, rd.y1, rd.z), V(rd.x0, rd.y1, rd.z), V(rd.x0, rd.y0, rd.z)], 1.1, 0.26);
      for (let x = rd.x0 + 0.07; x < rd.x1 - 0.03; x += 0.07) this.line(L, [V(x, rd.y0 + 0.03, rd.z + 0.002), V(x, rd.y1 - 0.03, rd.z + 0.002)], 0.8, 0.12);
    }
    // the front door (right wall), closed: casing, leaf, handle
    const D = ARCH.door;
    this.line(L, [V(xr, 0, D.z0 - 0.06), V(xr, D.height + 0.06, D.z0 - 0.06), V(xr, D.height + 0.06, D.z1 + 0.06), V(xr, 0, D.z1 + 0.06)], 1.5, 0.45);
    this.line(L, [V(xr - 0.01, 0.01, D.z0), V(xr - 0.01, D.height, D.z0), V(xr - 0.01, D.height, D.z1), V(xr - 0.01, 0.01, D.z1)], 1.1, 0.3);
    this.line(L, [V(xr - 0.05, 1.02, D.z1 - 0.08), V(xr - 0.05, 1.02, D.z1 - 0.2)], 1.8, 0.55);
    // the hall doorway (left wall), the hall beyond, Ada's door ajar with a nightlight
    const DW = ARCH.doorway, Hl = ARCH.hall;
    this.line(L, [V(xl, 0, DW.z0 - 0.06), V(xl, DW.height + 0.06, DW.z0 - 0.06), V(xl, DW.height + 0.06, DW.z1 + 0.06), V(xl, 0, DW.z1 + 0.06)], 1.5, 0.45);
    this.line(L, [V(xl - 0.12, 0.004, Hl.z0), V(Hl.x0, 0.004, Hl.z0)], 1.0, 0.16);
    this.line(L, [V(xl - 0.12, 0.004, Hl.z1), V(Hl.x0, 0.004, Hl.z1)], 1.0, 0.16);
    {
      const ad = Hl.adaDoor;
      this.line(L, [V(ad.x, 0, ad.zc - ad.w / 2), V(ad.x, ad.h, ad.zc - ad.w / 2), V(ad.x, ad.h, ad.zc + ad.w / 2), V(ad.x, 0, ad.zc + ad.w / 2)], 1.3, 0.28);
      // her crescent-moon nightlight low on the hall wall
      {
        const nx = -3.9, ny = 0.32, nz = Hl.z0 + 0.005;
        const o: number[] = [], i2: number[] = [];
        for (let i = 0; i <= 20; i++) {
          const a = -Math.PI / 2 + (i / 20) * Math.PI;
          o.push(nx + Math.cos(a) * 0.045, ny + Math.sin(a) * 0.045, nz);
          i2.push(nx + Math.cos(a) * 0.045 * 0.35, ny + Math.sin(a) * 0.045, nz);
        }
        L.stroke(o, 21, { width: 1.6, color: [1.0, 0.76, 0.46], intensity: 1.2, glow: 1.4 });
        L.stroke(i2, 21, { width: 1.2, color: [1.0, 0.76, 0.46], intensity: 0.7, glow: 1 });
      }
      // the door stands ajar: a sliver of warm nightlight down its edge and under it
      this.line(L, [V(ad.x + 0.01, 0.04, ad.zc + ad.w / 2 - 0.1), V(ad.x + 0.01, ad.h - 0.04, ad.zc + ad.w / 2 - 0.1)], 2.0, 0.7, [1.0, 0.76, 0.46], false);
      this.line(L, [V(ad.x + 0.02, 0.008, ad.zc - ad.w / 2 + 0.05), V(ad.x + 0.02, 0.008, ad.zc + ad.w / 2 - 0.1)], 1.6, 0.5, [1.0, 0.76, 0.46], false);
    }
    // the kitchen run (Felix's side): counter edge and doors, the sink, the hob's burners, the hood, the shelf
    const K = ARCH.kitchen, kz = K.zFront, ky = K.counterTop;
    this.line(L, [V(K.x0, ky, z), V(K.x0, ky, kz), V(K.fridge.x0, ky, kz)], 1.5, 0.5);
    this.line(L, [V(K.x0, ky - 0.04, kz), V(K.x0, 0.1, kz), V(K.fridge.x0, 0.1, kz)], 1.1, 0.26);
    for (let x = K.x0 + 0.35; x < K.fridge.x0 - 0.05; x += 0.34) this.line(L, [V(x, ky - 0.05, kz + 0.003), V(x, 0.12, kz + 0.003)], 0.9, 0.16);
    this.line(L, [V(K.sink.x0, ky + 0.003, z + 0.12), V(K.sink.x1, ky + 0.003, z + 0.12), V(K.sink.x1, ky + 0.003, kz - 0.08), V(K.sink.x0, ky + 0.003, kz - 0.08), V(K.sink.x0, ky + 0.003, z + 0.12)], 1.0, 0.26);
    {
      const tap: THREE.Vector3[] = [];
      const tx = (K.sink.x0 + K.sink.x1) / 2;
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * (i / 16);
        tap.push(V(tx, ky + Math.sin(a) * 0.26, z + 0.06 + (1 - Math.cos(a)) * 0.1));
      }
      this.line(L, tap, 1.5, 0.45, ink, false);
    }
    const bx = K.stove.burner[0], bz = K.stove.burner[2];
    for (const dx of [-0.15, 0.15])
      for (const dz of [-0.11, 0.11]) {
        const ring: THREE.Vector3[] = [];
        for (let i = 0; i <= 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          ring.push(V(bx + dx + Math.cos(a) * 0.075, ky + 0.004, bz + dz + Math.sin(a) * 0.075));
        }
        this.line(L, ring, 1.0, 0.24, ink, false);
      }
    {
      const hd = DR.hood;
      this.line(L, [V(hd.x0, hd.y0, z), V(hd.x0, hd.y0, hd.z1), V(hd.x1, hd.y0, hd.z1), V(hd.x1, hd.y0, z)], 1.2, 0.3, ink, false);
      this.line(L, [V(hd.x0 + 0.12, hd.y1, z), V(hd.x0 + 0.12, hd.y1, hd.z1 - 0.18), V(hd.x1 - 0.12, hd.y1, hd.z1 - 0.18), V(hd.x1 - 0.12, hd.y1, z)], 1.0, 0.22, ink, false);
      this.line(L, [V(hd.x0, hd.y0, hd.z1), V(hd.x0 + 0.12, hd.y1, hd.z1 - 0.18)], 1.0, 0.22, ink, false);
      this.line(L, [V(hd.x1, hd.y0, hd.z1), V(hd.x1 - 0.12, hd.y1, hd.z1 - 0.18)], 1.0, 0.22, ink, false);
      const sh = DR.shelf;
      this.line(L, [V(sh.x0, sh.y, sh.z1), V(sh.x1, sh.y, sh.z1)], 1.3, 0.34, ink, false);
      this.line(L, [V(sh.x0, sh.y - 0.03, sh.z1), V(sh.x1, sh.y - 0.03, sh.z1)], 0.9, 0.18, ink, false);
    }
    for (const [x, h] of [[0.36, 0.14], [0.47, 0.2], [0.6, 0.12], [0.74, 0.17]] as [number, number][]) {
      // jars on the shelf
      this.line(L, [V(x - 0.035, DR.shelf.y, z + 0.16), V(x - 0.035, DR.shelf.y + h, z + 0.16), V(x + 0.035, DR.shelf.y + h, z + 0.16), V(x + 0.035, DR.shelf.y, z + 0.16)], 1.0, 0.24, ink, false);
    }
    // the high shelf over the counter: cookbooks, a teapot, trailing ivy
    {
      const s2 = DR.shelf2;
      this.line(L, [V(s2.x0, s2.y, s2.z1), V(s2.x1, s2.y, s2.z1)], 1.3, 0.3, ink, false);
      let x = s2.x0 + 0.05, k = 0;
      while (x < s2.x0 + 0.3) {
        const w = 0.03 + 0.02 * hash(k + 120), h = 0.2 + 0.06 * hash(k + 140);
        this.line(L, [V(x, s2.y, z + 0.17), V(x, s2.y + h, z + 0.17), V(x + w, s2.y + h, z + 0.17), V(x + w, s2.y, z + 0.17)], 0.9, 0.2, ink, false);
        x += w + 0.006;
        k++;
      }
      const tx = s2.x0 + 0.44, tz = z + 0.15;
      const pot: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI * (i / 24);
        pot.push(V(tx + Math.cos(a) * 0.08, s2.y + Math.sin(a) * 0.1, tz));
      }
      this.line(L, pot, 1.0, 0.24, ink, false);
      this.line(L, [V(tx + 0.08, s2.y + 0.05, tz), V(tx + 0.13, s2.y + 0.09, tz)], 0.9, 0.2, ink, false);
      const ix = s2.x1 - 0.1;
      for (let j = 0; j < 3; j++) {
        const vine: THREE.Vector3[] = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          vine.push(V(ix + 0.03 * j + Math.sin(u * 5 + j) * 0.02, s2.y - u * (0.3 + 0.12 * j), s2.z1 + 0.01));
        }
        this.line(L, vine, 0.9, 0.24, [0.55, 0.78, 0.55], false);
      }
    }
    // the fridge (top freezer), its handles, Ada's homework under a magnet
    const F = K.fridge;
    this.line(L, [V(F.x0, 0.01, F.z1), V(F.x0, F.h, F.z1), V(F.x1, F.h, F.z1)], 1.4, 0.42);
    this.line(L, [V(F.x0, F.h, F.z1), V(F.x0, F.h, F.z0)], 1.1, 0.25, ink, false);
    this.line(L, [V(F.x0 + 0.005, F.freezerY, F.z1 + 0.003), V(F.x1, F.freezerY, F.z1 + 0.003)], 1.0, 0.28);
    this.line(L, [V(F.x0 + 0.07, F.freezerY + 0.08, F.z1 + 0.012), V(F.x0 + 0.07, F.freezerY + 0.36, F.z1 + 0.012)], 1.7, 0.45, ink, false);
    this.line(L, [V(F.x0 + 0.07, 0.62, F.z1 + 0.012), V(F.x0 + 0.07, F.freezerY - 0.12, F.z1 + 0.012)], 1.7, 0.42);
    {
      const [hx, hy, hz] = K.homework;
      this.line(L, [V(hx - 0.1, hy - 0.14, hz), V(hx + 0.1, hy - 0.13, hz), V(hx + 0.1, hy + 0.14, hz), V(hx - 0.1, hy + 0.13, hz), V(hx - 0.1, hy - 0.14, hz)], 1.0, 0.32, ink, false);
      for (let r = 0; r < 4; r++) this.line(L, [V(hx - 0.07, hy + 0.08 - r * 0.05, hz + 0.001), V(hx + 0.04 + 0.03 * Math.sin(r * 2), hy + 0.08 - r * 0.05, hz + 0.001)], 0.8, 0.2, ink, false);
      L.dot(hx, hy + 0.15, hz + 0.003, 3.2, [1.0, 0.5, 0.4], 0.6);
    }
    // on top of the fridge: a basket and the cat-shaped cookie jar
    {
      const ft = DR.fridgeTop;
      this.line(L, [V(ft.x - 0.2, ft.y, ft.z + 0.12), V(ft.x - 0.22, ft.y + 0.1, ft.z + 0.13), V(ft.x - 0.02, ft.y + 0.1, ft.z + 0.13), V(ft.x - 0.04, ft.y, ft.z + 0.12)], 1.0, 0.24, ink, false);
      const cx = ft.x + 0.12, cz = ft.z + 0.1, y0 = ft.y;
      const jar: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const a = Math.PI * (i / 28);
        jar.push(V(cx + Math.cos(a) * 0.075, y0 + Math.sin(a) * 0.14, cz));
      }
      this.line(L, jar, 1.0, 0.26, ink, false);
      // ears
      this.line(L, [V(cx - 0.05, y0 + 0.12, cz), V(cx - 0.045, y0 + 0.18, cz), V(cx - 0.015, y0 + 0.14, cz)], 1.0, 0.26, ink, false);
      this.line(L, [V(cx + 0.05, y0 + 0.12, cz), V(cx + 0.045, y0 + 0.18, cz), V(cx + 0.015, y0 + 0.14, cz)], 1.0, 0.26, ink, false);
    }
    // the rug under the table (an ellipse, a second ring inside)
    for (const [k, w, sc] of [[0.42, 1.3, 1], [0.22, 1.0, 0.92]] as [number, number, number][]) {
      const rug: THREE.Vector3[] = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        rug.push(V(DR.rug.cx + Math.cos(a) * DR.rug.rx * sc, 0.005, DR.rug.cz + Math.sin(a) * DR.rug.rz * sc));
      }
      this.line(L, rug, w, k, ink, false);
    }
    // the tall corner plant
    {
      const pl = DR.plant, cx = pl.x, cz = pl.z;
      const pot: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        pot.push(V(cx + Math.cos(a) * 0.16, 0.44, cz + Math.sin(a) * 0.16));
      }
      this.line(L, pot, 1.2, 0.3);
      this.line(L, [V(cx - 0.16, 0.44, cz + 0.03), V(cx - 0.12, 0.02, cz + 0.03)], 1.1, 0.24);
      this.line(L, [V(cx + 0.16, 0.44, cz + 0.03), V(cx + 0.12, 0.02, cz + 0.03)], 1.1, 0.24);
      for (let k = 0; k < 11; k++) {
        const ang = k * 2.4, h = (pl.h - 0.44) * (0.6 + 0.4 * hash(k + 3)), out = 0.22 + 0.3 * hash(k + 9);
        const leaf: THREE.Vector3[] = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14;
          leaf.push(V(cx + Math.cos(ang) * out * u, 0.44 + h * Math.sin(u * Math.PI * 0.62), cz + Math.sin(ang) * out * u * 0.7));
        }
        this.line(L, leaf, 1.0, 0.28, [0.55, 0.78, 0.55]);
      }
    }
    // by the front door: coat hooks with a coat, the shoe bench
    {
      const hk = DR.hooks, bn = DR.bench;
      this.line(L, [V(hk.x, hk.y, hk.z0), V(hk.x, hk.y, hk.z1)], 1.2, 0.32, ink, false);
      for (let zz = hk.z0 + 0.12; zz < hk.z1; zz += 0.24) L.dot(hk.x - 0.02, hk.y - 0.03, zz, 3.0, ink, 0.4);
      this.line(L, [V(bn.x0, bn.h, bn.z0), V(bn.x0, bn.h, bn.z1), V(bn.x1, bn.h, bn.z1)], 1.2, 0.3);
      this.line(L, [V(bn.x0, bn.h, bn.z0), V(bn.x0, 0.02, bn.z0)], 1.0, 0.22);
      this.line(L, [V(bn.x0, bn.h, bn.z1), V(bn.x0, 0.02, bn.z1)], 1.0, 0.22);
    }
    // the left wall behind June: two oak shelves with books, plants and a radio, a big print above
    {
      const ls = DR.leftShelf, x = ls.x, d = ls.depth;
      for (const y of ls.ys) {
        this.line(L, [V(x, y, ls.z0), V(x + d, y, ls.z0), V(x + d, y, ls.z1), V(x, y, ls.z1)], 1.3, 0.34, ink, false);
        this.line(L, [V(x + d, y - 0.025, ls.z0), V(x + d, y - 0.025, ls.z1)], 0.9, 0.16, ink, false);
      }
      // books (a run of spines on the lower shelf), a radio and a pot on the upper one
      const y0 = ls.ys[0];
      let zz = ls.z0 + 0.06, k = 0;
      while (zz < ls.z0 + 0.62) {
        const w = 0.025 + 0.02 * hash(k + 40), h = 0.17 + 0.07 * hash(k + 70), lean = k === 7 ? 0.05 : 0;
        this.line(L, [V(x + 0.18, y0, zz), V(x + 0.18, y0 + h, zz + lean), V(x + 0.18, y0 + h, zz + w + lean), V(x + 0.18, y0, zz + w)], 0.9, 0.22, ink, false);
        zz += w + 0.004;
        k++;
      }
      const y1 = ls.ys[1];
      const rz = ls.z0 + 0.25;
      this.line(L, [V(x + 0.16, y1, rz), V(x + 0.16, y1 + 0.13, rz), V(x + 0.16, y1 + 0.13, rz + 0.24), V(x + 0.16, y1, rz + 0.24), V(x + 0.16, y1, rz)], 1.0, 0.26, ink, false);
      const dial: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        dial.push(V(x + 0.161, y1 + 0.065 + Math.sin(a) * 0.035, rz + 0.17 + Math.cos(a) * 0.035));
      }
      this.line(L, dial, 0.9, 0.22, ink, false);
      this.line(L, [V(x + 0.16, y1 + 0.13, rz + 0.04), V(x + 0.16, y1 + 0.3, rz + 0.1)], 0.8, 0.18, ink, false);
      const pz = ls.z1 - 0.2;
      this.line(L, [V(x + 0.12, y1, pz - 0.06), V(x + 0.12, y1 + 0.12, pz - 0.07), V(x + 0.12, y1 + 0.12, pz + 0.07), V(x + 0.12, y1, pz + 0.06)], 1.0, 0.26, ink, false);
      for (let j = 0; j < 5; j++) {
        const a = -1.0 + j * 0.5;
        const leaf: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) {
          const u = i / 8;
          leaf.push(V(x + 0.12, y1 + 0.12 + Math.sin(u * Math.PI * 0.7) * 0.12, pz + Math.sin(a) * 0.14 * u));
        }
        this.line(L, leaf, 0.9, 0.24, [0.55, 0.78, 0.55], false);
      }
      // the big print above
      const pc = (ls.z0 + ls.z1) / 2, pw = 0.8, ph = 0.5, py = 2.12;
      this.line(L, [V(x + 0.01, py - ph / 2, pc - pw / 2), V(x + 0.01, py + ph / 2, pc - pw / 2), V(x + 0.01, py + ph / 2, pc + pw / 2), V(x + 0.01, py - ph / 2, pc + pw / 2), V(x + 0.01, py - ph / 2, pc - pw / 2)], 1.1, 0.28, ink, false);
      this.line(L, [V(x + 0.012, py - ph / 2 + 0.05, pc - pw / 2 + 0.05), V(x + 0.012, py + ph / 2 - 0.05, pc - pw / 2 + 0.05), V(x + 0.012, py + ph / 2 - 0.05, pc + pw / 2 - 0.05), V(x + 0.012, py - ph / 2 + 0.05, pc + pw / 2 - 0.05), V(x + 0.012, py - ph / 2 + 0.05, pc - pw / 2 + 0.05)], 0.8, 0.14, ink, false);
    }
    // the sconce on the right wall (off: the lamp's off), the light switches
    {
      const sc = DR.sconce;
      this.line(L, [V(sc.x - 0.005, sc.y - 0.08, sc.z - 0.04), V(sc.x - 0.005, sc.y + 0.02, sc.z - 0.04), V(sc.x - 0.005, sc.y + 0.02, sc.z + 0.04), V(sc.x - 0.005, sc.y - 0.08, sc.z + 0.04), V(sc.x - 0.005, sc.y - 0.08, sc.z - 0.04)], 1.0, 0.28, ink, false);
      const globe: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        globe.push(V(sc.x - 0.11, sc.y + 0.07 + Math.sin(a) * 0.075, sc.z + Math.cos(a) * 0.075));
      }
      this.line(L, globe, 1.1, 0.3, ink, false);
      this.line(L, [V(sc.x - 0.005, sc.y - 0.03, sc.z), V(sc.x - 0.09, sc.y + 0.0, sc.z)], 1.0, 0.26, ink, false);
      for (const [wx, wy, wz] of DR.switches) {
        const sgn = wx < 0 ? 1 : -1;
        this.line(L, [V(wx + sgn * 0.004, wy - 0.05, wz - 0.035), V(wx + sgn * 0.004, wy + 0.05, wz - 0.035), V(wx + sgn * 0.004, wy + 0.05, wz + 0.035), V(wx + sgn * 0.004, wy - 0.05, wz + 0.035), V(wx + sgn * 0.004, wy - 0.05, wz - 0.035)], 0.9, 0.24, ink, false);
      }
    }
    // the camera-side wall: sideboard, bookcase, art (seen in reverse shots)
    {
      const sb = DR.sideboard, bc = DR.bookcase;
      this.line(L, [V(sb.x0, sb.h, sb.z0), V(sb.x1, sb.h, sb.z0), V(sb.x1, 0.06, sb.z0), V(sb.x0, 0.06, sb.z0), V(sb.x0, sb.h, sb.z0)], 1.2, 0.3);
      this.line(L, [V(bc.x0, bc.h, bc.z0), V(bc.x1, bc.h, bc.z0), V(bc.x1, 0.02, bc.z0), V(bc.x0, 0.02, bc.z0), V(bc.x0, bc.h, bc.z0)], 1.2, 0.3);
      for (let y = 0.4; y < bc.h - 0.1; y += 0.38) this.line(L, [V(bc.x0, y, bc.z0), V(bc.x1, y, bc.z0)], 0.9, 0.18);
      for (const a of DR.art) this.line(L, [V(a.x - a.w / 2, a.y - a.h / 2, a.z), V(a.x + a.w / 2, a.y - a.h / 2, a.z), V(a.x + a.w / 2, a.y + a.h / 2, a.z), V(a.x - a.w / 2, a.y + a.h / 2, a.z), V(a.x - a.w / 2, a.y - a.h / 2, a.z)], 1.1, 0.26, ink, false);
    }
    // the table: top edge, underside edge, legs
    const T = R.table;
    {
      const top = rrect(T.cx, T.cz, T.hx, T.hz, T.r, T.y);
      L.stroke(poly(top), top.length, { width: 1.8, color: ink, intensity: 0.75 });
      const bot = rrect(T.cx, T.cz, T.hx, T.hz, T.r, T.y - T.thick);
      L.stroke(poly(bot), bot.length, { width: 1.2, color: ink, intensity: 0.32 });
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const p0 = V(T.cx + sx * (T.hx - 0.07), T.y - T.thick, T.cz + sz * (T.hz - 0.07));
        this.line(L, [p0, V(p0.x + sx * 0.015, 0.0, p0.z + sz * 0.015)], 1.3, 0.38);
      }
    }
    // chairs (moulded seat and back on steel legs), at the seats
    const CH = ARCH.chair, sy = R.seatY;
    for (const st of Object.values(R.seats)) {
      const m = new THREE.Matrix4().compose(st.pos.clone().setY(0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), st.yaw), V(1, 1, 1));
      const P = (x: number, y: number, z2: number) => V(x, y, z2).applyMatrix4(m);
      const hw = CH.seatW / 2, hd = CH.seatD / 2;
      const back: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = -1.1 + 2.2 * (i / 20);
        back.push(P(Math.sin(a) * hw, CH.backTop + 0.012 * Math.cos(a * 2), -hd - 0.02 + (1 - Math.cos(a)) * 0.06));
      }
      this.line(L, back, 1.6, 0.45);
      for (const sx of [-1, 1]) {
        this.line(L, [P(sx * hw * 0.92, CH.backTop, -hd - 0.01), P(sx * hw, sy, -hd)], 1.3, 0.36);
        this.line(L, [P(sx * hw * 0.85, sy - 0.03, -hd + 0.03), P(sx * hw * 0.95, 0, -hd - 0.02)], 1.2, 0.3);
        this.line(L, [P(sx * hw * 0.85, sy - 0.03, hd - 0.03), P(sx * hw * 0.95, 0, hd + 0.02)], 1.2, 0.3);
      }
      this.line(L, [P(-hw, sy, -hd), P(hw, sy, -hd), P(hw, sy, hd), P(-hw, sy, hd), P(-hw, sy, -hd)], 1.1, 0.26);
      this.line(L, [P(-hw * 0.9, CH.rung, hd), P(hw * 0.9, CH.rung, hd)], 1.0, 0.2);
    }
    // the lamp's cord into the ceiling
    const Lp = R.lamp;
    this.line(L, [V(Lp.pos.x, Lp.pos.y + Lp.h + 0.01, Lp.pos.z), V(Lp.pos.x, H, Lp.pos.z)], 1.0, 0.35, ink, false);
    // the pull cord and its bead, hanging from inside the shade (June's switch)
    {
      const [bx, by, bz] = ARCH.lampSwitch;
      this.line(L, [V(bx, Lp.pos.y + 0.02, bz), V(bx, by, bz)], 0.8, 0.3, ink, false);
      L.dot(bx, by - 0.008, bz, 3.4, ink, 0.6);
    }
    L.end();
  }

  private buildCity() {
    const L = this.city;
    L.begin();
    const z = ROOM.wallZ;
    // the window looks out over the city from high up: the layers are centred on the window
    const cx0 = ARCH.window.cx;
    const layers = [
      { d: 26, span: 34, top: [-3.5, 7], col: CITY, k: 0.5, w: 1.3, dot: 3.0, floor: -9 },
      { d: 50, span: 60, top: [-6, 13], col: CITY, k: 0.36, w: 1.15, dot: 2.6, floor: -14 },
      { d: 90, span: 100, top: [-9, 24], col: CITY_FAR, k: 0.3, w: 1.0, dot: 2.2, floor: -22 },
    ];
    let seed = 1;
    for (const ly of layers) {
      let x = cx0 - ly.span;
      while (x < cx0 + ly.span) {
        const wdt = 4 + hash(seed++) * 9;
        const h = ly.top[0] + (ly.top[1] - ly.top[0]) * Math.pow(hash(seed++), 1.3);
        const x0 = x, x1 = x + wdt;
        const zz = z - 0.2 - ly.d;
        const pts = [V(x0, ly.floor - 4, zz), V(x0, h, zz)];
        if (hash(seed++) > 0.6) {
          const st = 1.5 + hash(seed++) * 3;
          pts.push(V(x0 + wdt * 0.18, h, zz), V(x0 + wdt * 0.18, h + st, zz), V(x1 - wdt * 0.18, h + st, zz), V(x1 - wdt * 0.18, h, zz));
        }
        pts.push(V(x1, h, zz), V(x1, ly.floor - 4, zz));
        C.length = 0;
        for (const p of pts) {
          const f = Math.min(1, Math.max(0, (p.y - (h - 4.5)) / 4.5));
          C.push(f, f, f);
        }
        L.stroke(poly(pts), pts.length, { width: ly.w, color: ly.col, intensity: ly.k, glow: 0.6 }, null, C);
        const cols = Math.max(2, Math.floor(wdt / 1.4));
        const rows = Math.floor((h - ly.floor) / 2.6);
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            if (hash(seed++) > this.lit) continue;
            const warm = hash(seed++) > 0.18;
            L.dot(x0 + (wdt * (c + 0.5)) / cols, h - 1.4 - r * 2.6, zz + 0.1, ly.dot * (0.8 + 0.5 * hash(seed++)), warm ? LIT : LIT_COOL, (warm ? 2.0 : 1.2) * (0.5 + hash(seed++)) * (ly.k / 0.3), 0.8);
          }
        x = x1 + hash(seed++) * 2.5;
      }
    }
    // the moon, full and low (where the toy set's sky has it): a ring of light and a halo
    const M = this.moonHaze.mesh.position, R0 = this.moonR * 1.9;
    const ring: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      ring.push(M.x + Math.cos(a) * R0, M.y + Math.sin(a) * R0, M.z);
    }
    L.stroke(ring, 65, { width: 2.6, color: [1, 0.96, 0.88], intensity: 1.7, glow: 1.5 });
    // a soft inner ring of glow (no features: at this size they read as a face)
    const inner: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      inner.push(M.x + Math.cos(a) * R0 * 0.72, M.y + Math.sin(a) * R0 * 0.72, M.z);
    }
    L.stroke(inner, 65, { width: 5, color: [0.8, 0.82, 0.95], intensity: 0.12, glow: 2 });
    L.end();
  }

  /**
   * Per sub-frame: lens uniforms, camera-facing glows, and the live lines into `dyn`:
   * the lamp's outline (`flare` 0..1 as the lamp comes back on) and the clock at `clock` hours.
   */
  update(cam: THREE.Camera, dyn: LumenLines, o: { flare: number; clock: number; blue: number }) {
    this.room.sync();
    this.city.sync();
    this.bulb.face(cam);
    this.moonHaze.face(cam);
    const Lp = ROOM.lamp;
    const fl = o.flare;
    // the shade: dark (a faint outline, tinted by the room's blue) until the lamp comes back
    const off: [number, number, number] = [ROOM_INK[0] * (1 - o.blue) + 0.06 * o.blue, ROOM_INK[1] * (1 - o.blue) + 0.25 * o.blue, ROOM_INK[2] * (1 - o.blue) + 1.0 * o.blue];
    const warm: [number, number, number] = [1.0, 0.82, 0.6];
    const col: [number, number, number] = [off[0] + (warm[0] - off[0]) * fl, off[1] + (warm[1] - off[1]) * fl, off[2] + (warm[2] - off[2]) * fl];
    for (const c of this.shade.outline(cam.position)) {
      if (c.closed) c.p.push(c.p[0], c.p[1], c.p[2]);
      dyn.stroke(c.p, c.p.length / 3, { width: 1.7, color: col, intensity: 0.4 + 2.6 * fl });
    }
    const rim: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      rim.push(Lp.pos.x + Math.cos(a) * Lp.r, Lp.pos.y + 0.001, Lp.pos.z + Math.sin(a) * Lp.r);
    }
    dyn.stroke(rim, 65, { width: 1.8 + 1.4 * fl, color: col, intensity: 0.45 + 4 * fl });
    this.bulb.set(fl * fl * 1.4);
    // the clock: face, ticks, and hands at the scene's hour
    const K = ROOM.clock;
    const nrm = K.normal.clone().normalize();
    const right = V().crossVectors(V(0, 1, 0), nrm).normalize();
    const P = (a: number, r: number) => K.pos.clone().addScaledVector(right, Math.sin(a) * r).add(V(0, Math.cos(a) * r, 0)).addScaledVector(nrm, 0.005);
    const ring: number[] = [];
    for (let i = 0; i <= 48; i++) {
      const p = P((i / 48) * Math.PI * 2, K.r);
      ring.push(p.x, p.y, p.z);
    }
    dyn.stroke(ring, 49, { width: 1.3, color: ROOM_INK, intensity: 0.4 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const p0 = P(a, K.r * 0.84), p1 = P(a, K.r * 0.93);
      dyn.stroke([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z], 2, { width: 1.0, color: ROOM_INK, intensity: 0.32 });
    }
    const hrs = ((o.clock % 12) + 12) % 12;
    const ha = (hrs / 12) * Math.PI * 2, ma = ((hrs % 1) * Math.PI * 2);
    const c0 = P(0, 0), h1 = P(ha, K.r * 0.5), m1 = P(ma, K.r * 0.78);
    dyn.stroke([c0.x, c0.y, c0.z, h1.x, h1.y, h1.z], 2, { width: 1.9, color: ROOM_INK, intensity: 0.55 });
    dyn.stroke([c0.x, c0.y, c0.z, m1.x, m1.y, m1.z], 2, { width: 1.3, color: ROOM_INK, intensity: 0.5 });
    void W;
    void shade;
  }
}
