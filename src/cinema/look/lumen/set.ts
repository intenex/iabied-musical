import * as THREE from 'three';
import { LumenLines } from './lines.ts';
import { Loft, ORDER, occluderMaterial } from './forms.ts';
import { Form } from './form.ts';
import { GlowBall, GlowQuad } from './glow.ts';
import { LAYOUT } from './layout.ts';
import { RIG, shade } from './light.ts';

/**
 * LUMEN SET: the kitchen at 1 a.m., sketched in a few lines of light.
 *
 * Static lines (built once): the window wall with its mullions, the night city
 * behind it (three layers of skyline outlines, lit windows as dots, a crescent
 * moon), the corners of the kitchen (a counter with a gooseneck tap and
 * cabinets on the left; a fridge and a clock at one o'clock on the right), the
 * table's edges and legs, two chairs. Lines fade toward the floor.
 *
 * Live pieces: the pendant shade (its outline is extracted from the camera,
 * like the people), the bulb's halo and the pool of light on the glossy table,
 * the wall occluder that keeps the city inside the window.
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const C: number[] = [];
const W: number[] = [];

/** line palettes (linear, intensity baked) */
export const INK = {
  set: [1.0, 0.84, 0.66] as [number, number, number],
  frame: [0.86, 0.84, 0.86] as [number, number, number],
  city: [0.5, 0.56, 0.75] as [number, number, number],
  cityFar: [0.32, 0.36, 0.52] as [number, number, number],
  lit: [1.0, 0.66, 0.34] as [number, number, number],
  litCool: [0.85, 0.85, 0.8] as [number, number, number],
  moon: [1.0, 0.95, 0.86] as [number, number, number],
};

/** fade toward the floor: lines dissolve into the dark below the table */
function floorFade(p: number[], n: number, out: number[], lo = 0.15, hi = 0.75) {
  out.length = 0;
  for (let i = 0; i < n; i++) {
    const y = p[i * 3 + 1];
    const f = Math.min(1, Math.max(0, (y - lo) / (hi - lo)));
    const ff = f * f * (3 - 2 * f);
    out.push(ff, ff, ff);
  }
}

function poly(pts: THREE.Vector3[]) {
  const a: number[] = [];
  for (const p of pts) a.push(p.x, p.y, p.z);
  return a;
}

function rrect(cx: number, cz: number, hx: number, hz: number, r: number, y: number, n = 10) {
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

export class KitchenSet {
  readonly lines: LumenLines;
  readonly group = new THREE.Group();
  readonly shade: Form;
  readonly bulb: GlowBall;
  readonly bulbCore: GlowBall;
  readonly pool: GlowQuad;
  readonly opening: GlowQuad;
  readonly moonHaze: GlowBall;
  readonly floorPool: GlowQuad;
  private shadeM = new THREE.Matrix4();

  constructor(cin: ConstructorParameters<typeof LumenLines>[0], parent: THREE.Object3D) {
    parent.add(this.group);
    this.lines = new LumenLines(cin, { maxVerts: 60000, order: ORDER.lines - 1, mirrorOrder: ORDER.mirror - 1 });
    this.group.add(this.lines.group);
    const T = LAYOUT.table;
    this.lines.setMirror(T.y, T.cx, T.cz, T.hx, T.hz, T.r);
    // the walls: occluders with the windows cut out (keep the city inside the frames)
    const Wl = LAYOUT.wall, Wn = LAYOUT.window, WL = LAYOUT.windowL;
    const holed = (x0: number, x1: number, y0: number, y1: number, hx0: number, hx1: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(x0, y0);
      shape.lineTo(x1, y0);
      shape.lineTo(x1, y1);
      shape.lineTo(x0, y1);
      shape.lineTo(x0, y0);
      const hole = new THREE.Path();
      hole.moveTo(hx0, Wn.y0);
      hole.lineTo(hx0, Wn.y1);
      hole.lineTo(hx1, Wn.y1);
      hole.lineTo(hx1, Wn.y0);
      hole.lineTo(hx0, Wn.y0);
      shape.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), occluderMaterial(0));
      m.material.side = THREE.DoubleSide;
      m.renderOrder = ORDER.occ;
      return m;
    };
    const back = holed(LAYOUT.sideL, Wl.x1, Wl.y0, Wl.y1, Wn.x0, Wn.x1);
    back.position.z = Wl.z;
    // the left wall's local x runs along world -z
    const left = holed(-6, -Wl.z, Wl.y0, Wl.y1, -WL.z1, -WL.z0);
    left.rotation.y = Math.PI / 2;
    left.position.x = LAYOUT.sideL;
    this.group.add(back, left);
    // the floor hides the city below the room
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), occluderMaterial(0));
    floor.rotation.x = -Math.PI / 2;
    floor.renderOrder = ORDER.occ;
    this.group.add(floor);
    // the table top occludes what's under it (drawn after the mirror)
    const top = new THREE.Mesh(new THREE.BoxGeometry(T.hx * 2 - 0.01, T.thick, T.hz * 2 - 0.01), occluderMaterial(0));
    top.position.set(T.cx, T.y - T.thick / 2 - 0.002, T.cz);
    top.renderOrder = ORDER.table;
    this.group.add(top);
    // pendant shade: a wide dome, outlined from the camera
    const Lp = LAYOUT.lamp;
    const dome = new Loft(0, Lp.h, [
      { h: 0, rx: Lp.r, rz: Lp.r },
      { h: 0.25, rx: Lp.r * 0.97, rz: Lp.r * 0.97 },
      { h: 0.6, rx: Lp.r * 0.78, rz: Lp.r * 0.78 },
      { h: 0.88, rx: Lp.r * 0.42, rz: Lp.r * 0.42 },
      { h: 1, rx: 0.018, rz: 0.018 },
    ], 0.002, 0.012);
    this.shade = new Form(dome.geometry(18, 40), { minLen: 0.02, step: 0.006 }).addTo(this.group);
    this.shadeM.makeTranslation(Lp.pos.x, Lp.pos.y, Lp.pos.z);
    this.shade.place(this.shadeM);
    // light: the bulb's halo, the glowing opening, the pool on the table
    this.bulb = new GlowBall({ w: 0.42, color: new THREE.Color(1.0, 0.7, 0.42), intensity: 0.07, soft: 7 });
    this.bulb.mesh.position.copy(Lp.pos).add(V(0, -0.03, 0));
    this.bulbCore = new GlowBall({ w: 0.14, color: new THREE.Color(1.0, 0.85, 0.65), intensity: 1.6, soft: 7 });
    this.bulbCore.mesh.position.copy(Lp.pos).add(V(0, 0.025, 0));
    this.opening = new GlowQuad({ w: Lp.r * 2, h: Lp.r * 2, color: new THREE.Color(1.0, 0.72, 0.42), intensity: 0.9, soft: 2.2, side: THREE.DoubleSide });
    this.opening.mesh.rotation.x = -Math.PI / 2;
    this.opening.mesh.position.copy(Lp.pos).add(V(0, 0.004, 0));
    this.pool = new GlowQuad({ w: 1.5, h: 1.15, color: new THREE.Color(1.0, 0.6, 0.3), intensity: 0.16, soft: 3.2 });
    this.pool.mesh.rotation.x = -Math.PI / 2;
    this.pool.mesh.position.set(Lp.pos.x, T.y + 0.001, Lp.pos.z);
    this.floorPool = new GlowQuad({ w: 3.4, h: 2.6, color: new THREE.Color(1.0, 0.6, 0.32), intensity: 0.032, soft: 2.6 });
    this.floorPool.mesh.rotation.x = -Math.PI / 2;
    this.floorPool.mesh.position.set(Lp.pos.x, 0.002, Lp.pos.z + 0.05);
    this.group.add(this.floorPool.mesh);
    this.moonHaze = new GlowBall({ w: 9, color: new THREE.Color(0.75, 0.78, 0.9), intensity: 0.12, soft: 6 });
    this.moonHaze.mesh.position.copy(LAYOUT.moon);
    for (const g of [this.bulb, this.bulbCore, this.opening, this.pool, this.moonHaze]) this.group.add(g.mesh);
    this.build();
  }

  private build() {
    const L = this.lines;
    L.begin();
    const T = LAYOUT.table;
    // ── the window
    const Wn = LAYOUT.window, z = LAYOUT.wall.z;
    const frame = (pts: THREE.Vector3[], w: number, k: number, col = INK.frame) => {
      const a = poly(pts);
      floorFade(a, pts.length, C, 0.1, 0.9);
      L.stroke(a, pts.length, { width: w, color: col, intensity: k, glow: 0.8 }, null, C);
    };
    const xL = LAYOUT.sideL, WL = LAYOUT.windowL;
    frame([V(Wn.x0, Wn.y0, z), V(Wn.x1, Wn.y0, z), V(Wn.x1, Wn.y1, z), V(Wn.x0, Wn.y1, z)], 1.7, 0.42);
    frame([V(xL, Wn.y0, WL.z0), V(xL, Wn.y0, WL.z1), V(xL, Wn.y1, WL.z1), V(xL, Wn.y1, WL.z0)], 1.7, 0.42);
    // the corner post
    frame([V(xL, Wn.y0, z), V(xL, Wn.y1, z)], 1.9, 0.48);
    for (const x of Wn.mullions) frame([V(x, Wn.y0, z), V(x, Wn.y1, z)], 1.3, 0.34);
    for (const zz of WL.mullions) frame([V(xL, Wn.y0, zz), V(xL, Wn.y1, zz)], 1.3, 0.34);
    frame([V(Wn.x0, Wn.transom, z), V(Wn.x1, Wn.transom, z)], 1.1, 0.26);
    frame([V(xL, Wn.transom, WL.z0), V(xL, Wn.transom, WL.z1)], 1.1, 0.26);
    // sill: a ledge catching the lamp
    frame([V(Wn.x0, Wn.y0 - 0.02, z + 0.12), V(Wn.x1 + 0.08, Wn.y0 - 0.02, z + 0.12)], 1.6, 0.38, INK.set);
    frame([V(xL + 0.12, Wn.y0 - 0.02, WL.z0), V(xL + 0.12, Wn.y0 - 0.02, WL.z1 + 0.08)], 1.6, 0.38, INK.set);
    // ── the city: three layers of skyline outside each window, lit windows, a crescent moon
    const layers = [
      { d: 30, span: 50, top: [-3.5, 7], col: INK.city, k: 0.5, w: 1.3, dot: 3.2, floor: -9 },
      { d: 55, span: 85, top: [-6, 13], col: INK.city, k: 0.36, w: 1.15, dot: 2.8, floor: -14 },
      { d: 95, span: 140, top: [-9, 24], col: INK.cityFar, k: 0.3, w: 1.0, dot: 2.4, floor: -22 },
    ];
    let seed = 1;
    // back: facades on planes z = -d running along x; left: planes x = -d running along z
    const sides: ((u: number, y: number, d: number) => THREE.Vector3)[] = [
      (u, y, d) => V(u, y, -d),
      (u, y, d) => V(-d, y, -u + 10),
    ];
    for (const at of sides)
      for (const ly of layers) {
        let x = -ly.span;
        while (x < ly.span) {
          const wdt = 4 + hash(seed++) * 9;
          const h = ly.top[0] + (ly.top[1] - ly.top[0]) * Math.pow(hash(seed++), 1.3);
          const x0 = x, x1 = x + wdt;
          const base = ly.floor - 4;
          const pts = [at(x0, base, ly.d), at(x0, h, ly.d)];
          if (hash(seed++) > 0.6) {
            const st = 1.5 + hash(seed++) * 3;
            pts.push(at(x0 + wdt * 0.18, h, ly.d), at(x0 + wdt * 0.18, h + st, ly.d), at(x1 - wdt * 0.18, h + st, ly.d), at(x1 - wdt * 0.18, h, ly.d));
          }
          pts.push(at(x1, h, ly.d), at(x1, base, ly.d));
          const a = poly(pts);
          // the facades dissolve downward: rooflines carry the skyline
          C.length = 0;
          for (const p of pts) {
            const f = Math.min(1, Math.max(0, (p.y - (h - 4.5)) / 4.5));
            C.push(f, f, f);
          }
          L.stroke(a, pts.length, { width: ly.w, color: ly.col, intensity: ly.k, glow: 0.6 }, null, C);
          if (hash(seed++) > 0.82) {
            const m0 = at((x0 + x1) / 2, h, ly.d), m1 = at((x0 + x1) / 2, h + 4 + hash(seed++) * 5, ly.d);
            L.stroke([m0.x, m0.y, m0.z, m1.x, m1.y, m1.z], 2, { width: ly.w * 0.8, color: ly.col, intensity: ly.k * 0.8 });
          }
          const cols = Math.max(2, Math.floor(wdt / 1.4));
          const rows = Math.floor((h - ly.floor) / 2.6);
          for (let r = 0; r < rows; r++)
            for (let c = 0; c < cols; c++) {
              const hv = hash(seed++);
              if (hv > 0.42) continue;
              const q = at(x0 + (wdt * (c + 0.5)) / cols, h - 1.4 - r * 2.6, ly.d - 0.1);
              const warm = hash(seed++) > 0.18;
              L.dot(q.x, q.y, q.z, ly.dot * (0.8 + 0.5 * hash(seed++)), warm ? INK.lit : INK.litCool, (warm ? 1.3 : 0.8) * (0.5 + hash(seed++)) * (ly.k / 0.3), 0.8);
            }
          x = x1 + hash(seed++) * 2.5;
        }
      }
    // moon: a thin crescent, lit from the right
    {
      const M = LAYOUT.moon, R = 1.25;
      const outer: number[] = [], inner: number[] = [];
      for (let i = 0; i <= 40; i++) {
        const a = -Math.PI / 2 + (i / 40) * Math.PI;
        outer.push(M.x + Math.cos(a) * R, M.y + Math.sin(a) * R, M.z);
        inner.push(M.x + Math.cos(a) * R * 0.38, M.y + Math.sin(a) * R, M.z);
      }
      const wq: number[] = [];
      for (let i = 0; i <= 40; i++) wq.push(0.35 + 0.65 * Math.sin((i / 40) * Math.PI));
      L.stroke(outer, 41, { width: 2.4, color: INK.moon, intensity: 1.6, glow: 1.4 }, wq);
      L.stroke(inner, 41, { width: 1.4, color: INK.moon, intensity: 0.8, glow: 1 }, wq);
    }
    // ── kitchen corners, dim
    const dim = (pts: THREE.Vector3[], k = 0.3, w = 1.3, col = INK.set) => {
      const a = poly(pts);
      floorFade(a, pts.length, C, 0.2, 1.0);
      L.stroke(a, pts.length, { width: w, color: col, intensity: k, glow: 0.7 }, null, C);
    };
    // the kitchen, on the right: the fridge in the corner, a counter along the side wall
    // with a gooseneck tap, cabinets above, and a clock at one o'clock
    const xr = LAYOUT.sideR, zb = z;
    const fx0 = Wn.x1 + 0.1, fz = zb + 0.7;
    dim([V(fx0, 0.02, fz), V(fx0, 1.86, fz), V(xr, 1.86, fz)], 0.34, 1.4);
    dim([V(fx0, 1.86, fz), V(fx0, 1.86, zb), ], 0.22, 1.2);
    dim([V(fx0, 1.22, fz + 0.003), V(xr, 1.22, fz + 0.003)], 0.2, 1.1);
    dim([V(fx0 + 0.07, 1.3, fz + 0.01), V(fx0 + 0.07, 1.6, fz + 0.01)], 0.38, 1.6);
    dim([V(fx0 + 0.07, 0.62, fz + 0.01), V(fx0 + 0.07, 1.1, fz + 0.01)], 0.32, 1.6);
    const cx = xr - 0.62, cz0 = fz + 0.04, cz1 = 0.6;
    dim([V(cx, 0.92, cz0), V(cx, 0.92, cz1), V(xr, 0.92, cz1)], 0.42, 1.5);
    dim([V(cx, 0.88, cz1), V(cx, 0.04, cz1)], 0.28, 1.2);
    dim([V(cx, 0.88, cz0), V(cx, 0.88, cz1)], 0.2, 1.0);
    {
      const tap: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI * (i / 18);
        tap.push(V(xr - 0.1 - (1 - Math.cos(a)) * 0.12, 0.92 + Math.sin(a) * 0.3, -0.4));
      }
      dim(tap, 0.5, 1.7);
    }
    dim([V(xr, 1.45, cz0), V(xr - 0.36, 1.45, cz0), V(xr - 0.36, 1.45, cz1), V(xr, 1.45, cz1)], 0.28, 1.2);
    dim([V(xr - 0.36, 1.45, cz1), V(xr - 0.36, 2.3, cz1)], 0.24, 1.2);
    dim([V(xr - 0.36, 1.45, -0.5), V(xr - 0.36, 2.3, -0.5)], 0.18, 1.0);
    {
      const ck = V(xr - 0.01, 2.02, 1.05), r = 0.15;
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        ring.push(V(ck.x, ck.y + Math.sin(a) * r, ck.z + Math.cos(a) * r));
      }
      dim(ring, 0.45, 1.4);
      // 1:00 — hour hand at 30°, minute hand at 12 (the clock faces -x: +z is its left)
      const ha = Math.PI / 2 - Math.PI / 6;
      dim([ck.clone(), V(ck.x, ck.y + Math.sin(ha) * r * 0.5, ck.z - Math.cos(ha) * r * 0.5)], 0.6, 1.9);
      dim([ck.clone(), V(ck.x, ck.y + r * 0.8, ck.z)], 0.55, 1.4);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        dim([V(ck.x, ck.y + Math.sin(a) * r * 0.84, ck.z + Math.cos(a) * r * 0.84), V(ck.x, ck.y + Math.sin(a) * r * 0.92, ck.z + Math.cos(a) * r * 0.92)], 0.38, 1.1);
      }
    }
    // ── the room's bounds: where the walls meet the ceiling, a rug under the table
    dim([V(LAYOUT.sideL, 2.8, 3.0), V(LAYOUT.sideL, 2.8, z), V(LAYOUT.sideR, 2.8, z), V(LAYOUT.sideR, 2.8, 3.0)], 0.2, 1.2, INK.frame);
    {
      const rug = rrect(0, 0.05, 1.45, 1.05, 0.12, 0.004);
      const a = poly(rug);
      C.length = 0;
      for (const p of rug) {
        // brightest toward the lamp, falling off into the dark at the front
        const k = 0.5 * Math.exp(-((p.x * p.x) / 2.5 + (p.z - 0.05) ** 2 / 1.6));
        C.push(k, k, k);
      }
      L.stroke(a, rug.length, { width: 1.4, color: INK.set, intensity: 0.9, glow: 0.8 }, null, C);
      const inner = rrect(0, 0.05, 1.33, 0.93, 0.09, 0.004);
      const b = poly(inner);
      C.length = 0;
      for (const p of inner) {
        const k = 0.28 * Math.exp(-((p.x * p.x) / 2.5 + (p.z - 0.05) ** 2 / 1.6));
        C.push(k, k, k);
      }
      L.stroke(b, inner.length, { width: 1.0, color: INK.set, intensity: 0.9, glow: 0.6 }, null, C);
    }
    // ── the table: top edge (catching the lamp), the underside edge, legs fading down
    {
      const topEdge = rrect(T.cx, T.cz, T.hx, T.hz, T.r, T.y);
      const a = poly(topEdge);
      shade(a, null, topEdge.length, C, W);
      // brighter toward the lamp
      for (let i = 0; i < topEdge.length; i++) {
        const p = topEdge[i];
        const d = Math.hypot(p.x - RIG.key.x, p.z - RIG.key.z);
        const k = 0.55 + 0.6 * Math.exp(-d * d * 2.2);
        C[i * 3] = INK.set[0] * k; C[i * 3 + 1] = INK.set[1] * k; C[i * 3 + 2] = INK.set[2] * k;
      }
      L.stroke(a, topEdge.length, { width: 1.9, color: [1, 1, 1], intensity: 1.0 }, null, C);
      const bot = rrect(T.cx, T.cz, T.hx, T.hz, T.r, T.y - T.thick);
      L.stroke(poly(bot), bot.length, { width: 1.3, color: INK.set, intensity: 0.4 });
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const p0 = V(T.cx + sx * (T.hx - 0.07), T.y - T.thick, T.cz + sz * (T.hz - 0.07));
        const legs = [p0, V(p0.x + sx * 0.015, 0.0, p0.z + sz * 0.015)];
        const a2 = poly(legs);
        floorFade(a2, 2, C, 0.05, 0.75);
        L.stroke(a2, 2, { width: 1.4, color: INK.set, intensity: 0.4 }, null, C);
      }
    }
    // ── chairs behind each of them
    for (const ch of [LAYOUT.june, LAYOUT.felix]) {
      const m = new THREE.Matrix4().compose(ch.pos.clone().setY(0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ch.yaw), V(1, 1, 1));
      const P = (x: number, y: number, z2: number) => V(x, y, z2).applyMatrix4(m);
      const back: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = -1.15 + 2.3 * (i / 20);
        back.push(P(Math.sin(a) * 0.22, 0.83 + 0.015 * Math.cos(a * 2), -0.26 - Math.cos(a) * 0.05 + 0.05));
      }
      const chairLine = (pts: THREE.Vector3[], k: number, w: number) => {
        const a = poly(pts);
        floorFade(a, pts.length, C, 0.05, 0.6);
        L.stroke(a, pts.length, { width: w, color: INK.set, intensity: k }, null, C);
      };
      chairLine(back, 0.45, 1.6);
      for (const sx of [-1, 1]) {
        chairLine([P(sx * 0.2, 0.83, -0.24), P(sx * 0.2, 0.46, -0.24), P(sx * 0.21, 0.0, -0.27)], 0.36, 1.4);
        chairLine([P(sx * 0.2, 0.46, 0.2), P(sx * 0.21, 0.0, 0.22)], 0.3, 1.3);
      }
      chairLine([P(-0.21, 0.455, -0.24), P(0.21, 0.455, -0.24)], 0.25, 1.2);
    }
    L.end();
  }

  /** per sub-frame: lens uniforms and the camera-facing glows; returns the shade's outline into `dyn` */
  update(cam: THREE.Camera, dyn: LumenLines) {
    this.lines.sync();
    this.bulb.face(cam);
    this.bulbCore.face(cam);
    this.moonHaze.face(cam);
    // the shade: outline + the rim ellipse, bright on the inside lip
    const Lp = LAYOUT.lamp;
    for (const c of this.shade.outline(cam.position)) {
      const n = c.p.length / 3;
      shade(c.p, c.n, n, C, W, { keyK: 0 });
      if (c.closed) c.p.push(c.p[0], c.p[1], c.p[2]);
      dyn.stroke(c.p, c.p.length / 3, { width: 1.8, color: INK.set, intensity: 0.85 });
    }
    const rim: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      rim.push(Lp.pos.x + Math.cos(a) * Lp.r, Lp.pos.y + 0.001, Lp.pos.z + Math.sin(a) * Lp.r);
    }
    dyn.stroke(rim, 65, { width: 2.2, color: [1.0, 0.82, 0.6], intensity: 1.6 });
    // the cord, fading into the ceiling
    const cord = [Lp.pos.x, Lp.pos.y + Lp.h + 0.01, Lp.pos.z, Lp.pos.x, Lp.ceiling, Lp.pos.z];
    dyn.stroke(cord, 2, { width: 1.1, color: INK.set, intensity: 0.4 }, null, [1, 1, 1, 0.1, 0.1, 0.1]);
  }
}
