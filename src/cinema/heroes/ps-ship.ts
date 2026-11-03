import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { PS } from '../songs/stick/palette.ts';
import { SegBuilder, LatticeLines, dimensionLine } from './ps-lattice.ts';

/**
 * THE LATTICE SHIP (builder B, No. 08 "Point a Stick"; shared hero).
 *
 * A precise wireframe Spanish nao of 1519 drawn in ruled light: a lofted hull
 * (stations, battens, wales, the real waterline), a high stern castle, an
 * overhanging forecastle, three masts with fighting tops, yards, square sails
 * as fine grids, a lateen mizzen, a spritsail, shrouds with ratlines, stays,
 * gunports; plus construction lines (a sea grid, perspective rays that run off
 * to the vanishing points, dimension lines with ticks, the stem's lofting
 * arcs). Nothing in the codex world is ruled; all of this is.
 *
 * It draws itself stroke by stroke (`draw`: construction first, then keel and
 * hull, masts, sails, rigging, gunports), and `toMind` folds every line into
 * a lattice BRAIN of the same line count (hull battens become the cortex's
 * folded contours, sails its slices and the cerebellum's folia, masts and
 * yards become neurons and the brain stem, rigging becomes connections).
 *
 * UNITS + FRAME: metres at scale 1 (a real nao: 24 m hull, mainmast 26 m
 * above the water). Local frame: bow toward +x, up +y, waterline at y = 0,
 * centreline z = 0. `pos` places the waterline centre; `heading` yaws it
 * (0 = bow toward world +x); `scale` scales everything.
 *
 * API (stable; it may only grow):
 *   const ship = new LatticeShip(cin, { width?: 1.6, intensity?: 1.8, blend?: 'max' });
 *     (lines are max-blended: where they overlap the brightest wins, so the hull filling the frame or a
 *      brain close-up stays engraved light, every line countable, never a white bloom)
 *   ctx.group.add(ship.group);
 *   // every sub-frame (update()):
 *   ship.update(t, {
 *     draw: 0..1,        // reveal (default 1)
 *     glow: 1,           // HDR brightness (default 1)
 *     toMind: 0..1,      // galleon → brain (default 0)
 *     pos, scale, heading,
 *     bob: 1,            // swell multiplier (heave, roll, pitch); fades out as toMind → 1
 *     construction: 0..1 // construction-line visibility (default: 1 while drawing, 0.4 after)
 *     farConstruction: 1 // the sea grid and the 180 m perspective rays as a share of it (0: only the hull's own
 *                        //   dimension lines, lofting arcs and mast crosses)
 *     light: 1,          // the cool light it casts (a PointLight; 0 = off)
 *     detail: 1,         // level of detail: fine lines (stations, sail threads, ratlines) fade out when the
 *                        //   ship is small on screen, and far lines thin and dim, so a distant ship stays a
 *                        //   delicate engraving of light, never a glow-ball; 2 keeps more lines further away
 *   });
 *   // once per frame (hud()):
 *   ship.drawGlow(cin, 1);   // the PS.latticeCore halo into cin.glow
 *   ship.anchor('gunport', 3) / ship.anchor('bow') / ('mainTop') ... → world Vector3 (for stick origins)
 *   ship.light               // THREE.PointLight (lattice blue), placed amidships, already in ship.group
 *   ship.lightInfo()         // { pos, color, intensity } for custom shaders (paper sea)
 *   SHIP.length, SHIP.height // overall size in metres at scale 1
 *
 * Anchors: 'bow' (bowsprit tip), 'stem', 'stern', 'centre' (hull centre at the
 * waterline), 'mainTop', 'foreTop', 'mizzenTop', 'gunport' k (0..9: 0–4
 * starboard (+z) aft→fore, 5–9 port), 'brain' (the brain's centre, for toMind).
 */

export const SHIP = {
  /** overall length (bowsprit tip to stern) and height (keel to masthead), metres */
  length: 31,
  height: 29,
  /** the brain's centre and half-length in the ship's local frame (toMind = 1) */
  brainCentre: new THREE.Vector3(0, 12.5, 0),
  brainScale: 11.5,
  /** hull */
  keelY: -2.6,
  waistY: 2.5,
} as const;

/** kinds (draw order families) */
const K = { cons: 0, hull: 1, spar: 2, sail: 3, rig: 4, detail: 5 } as const;
/** the far construction (the sea grid and the perspective rays, which run up to 90 m past the hull) draws and folds
 *  as part of K.cons, then renders as its own kind so a section can hold it back (ShipParams.farConstruction) */
const FAR = 6;

// ---------------------------------------------------------------- hull form
const X0 = -10.6; // stern at the waterline
const X1 = 11.0; // stem at the waterline
const HB = 3.8; // max half-breadth
const hullX = (u: number) => X0 + (X1 - X0) * u;
const keelY = (u: number) => SHIP.keelY + 2.1 * Math.pow(Math.max(0, u - 0.86) / 0.14, 2) + 1.2 * Math.pow(Math.max(0, 0.06 - u) / 0.06, 2);
const sheerY = (u: number) => SHIP.waistY + 1.5 * Math.pow(1 - u, 4) + 1.4 * Math.pow(u, 3.2);
const halfB = (u: number) => HB * Math.pow(Math.max(0, Math.sin(Math.PI * (0.035 + 0.93 * u))), 0.42) * (1 - 0.12 * Math.pow(u, 4));
/** a point on the hull: u along (stern 0 → bow 1), s up the side (keel 0 → gunwale 1), side ±1 */
function hullPt(u: number, s: number, side: number) {
  const ky = keelY(u);
  const sy = sheerY(u);
  const y = ky + (sy - ky) * s;
  // section: slack bilge, a little tumblehome near the rail
  const shape = Math.pow(Math.sin((Math.PI / 2) * Math.min(1, s * 1.08)), 0.55) * (1 - 0.1 * Math.pow(Math.max(0, s - 0.72) / 0.28, 2));
  // the stem rakes forward and the stern back as they rise
  const rake = 2.0 * Math.pow(s, 1.4) * Math.pow(Math.max(0, u - 0.82) / 0.18, 1.5) - 0.9 * s * Math.pow(Math.max(0, 0.12 - u) / 0.12, 1.2);
  return new THREE.Vector3(hullX(u) + rake, y, side * halfB(u) * shape);
}

// ---------------------------------------------------------------- the galleon
interface Built {
  b: SegBuilder;
  anchors: Record<string, THREE.Vector3>;
  gunports: THREE.Vector3[];
  /** indices of the far construction's segments (FAR) */
  far: number[];
}

function buildGalleon(): Built {
  const b = new SegBuilder();
  b.window(K.cons, 0.0, 0.26).window(K.hull, 0.16, 0.52).window(K.spar, 0.44, 0.62).window(K.sail, 0.56, 0.86).window(K.rig, 0.68, 0.97).window(K.detail, 0.82, 1.0);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const anchors: Record<string, THREE.Vector3> = {};
  const far: number[] = [];

  // ---------- construction: sea grid, perspective rays, dimensions, lofting arcs
  {
    const far0 = b.count;
    const G = 3;
    const XE = 36;
    const ZE = 21;
    for (let x = -XE; x <= XE + 1e-6; x += G) {
      const fade = 1 - Math.abs(x) / (XE + G);
      b.line(V(x, 0, -ZE), V(x, 0, ZE), { kind: K.cons, bright: 0.28 * fade, key: Math.abs(x) * 0.01, lod: Math.abs(x) % 9 === 0 ? 1 : 2 });
    }
    for (let z = -ZE; z <= ZE + 1e-6; z += G) {
      const fade = 1 - Math.abs(z) / (ZE + G);
      b.line(V(-XE, 0, z), V(XE, 0, z), { kind: K.cons, bright: 0.28 * fade, key: Math.abs(z) * 0.01 + 0.05, lod: Math.abs(z) % 9 === 0 ? 1 : 2 });
    }
    // perspective rays: the hull's long edges run off far fore and aft (they meet at the vanishing points)
    const R = 90;
    for (const [y, z, br] of [
      [SHIP.keelY, 0, 0.5],
      [0, HB, 0.42],
      [0, -HB, 0.42],
      [SHIP.waistY, HB * 0.95, 0.38],
      [SHIP.waistY, -HB * 0.95, 0.38],
      [26, 0, 0.3],
      [17.5, 7.5, 0.25],
      [17.5, -7.5, 0.25],
    ] as const)
      b.line(V(-R, y, z), V(R, y, z), { kind: K.cons, bright: br, key: 0.4 + y * 0.001, lod: 1 });
    for (let i = far0; i < b.count; i++) far.push(i);
    // dimension line under the keel: ticks every metre, a long tick every five
    dimensionLine(b, V(X0 - 0.4, SHIP.keelY - 1.2, 0), V(X1 + 8.5, SHIP.keelY - 1.2, 0), V(0, 1, 0), { kind: K.cons, step: 1, tick: 0.28, major: 5, bright: 0.6, key: 0.6, lod: 1 });
    // vertical dimension at the mainmast
    dimensionLine(b, V(0.6, 0, -HB - 2.5), V(0.6, 26, -HB - 2.5), V(1, 0, 0), { kind: K.cons, step: 1, tick: 0.28, major: 5, bright: 0.55, key: 0.62, lod: 1 });
    // the stem's and stern's lofting arcs (compass arcs the shipwright swings to fair the curves)
    const arc = (cx: number, cy: number, r: number, a0: number, a1: number, br: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const a = a0 + ((a1 - a0) * i) / 28;
        pts.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0));
      }
      b.poly(pts, { kind: K.cons, bright: br, key: 0.7, lod: 1 });
    };
    arc(X1 - 4.2, SHIP.keelY + 4.6, 5.2, -1.4, 0.9, 0.45);
    arc(X1 - 2.0, SHIP.keelY + 6.6, 7.6, -1.25, 0.55, 0.3);
    arc(X0 + 3.5, SHIP.keelY + 5.5, 6.0, 2.1, 3.9, 0.4);
    // centre cross marks at the three mast steps
    for (const mx of [7.4, 0.4, -6.4]) {
      b.line(V(mx - 1.2, SHIP.waistY + 0.05, 0), V(mx + 1.2, SHIP.waistY + 0.05, 0), { kind: K.cons, bright: 0.5, key: 0.8, lod: 2 });
      b.line(V(mx, SHIP.waistY + 0.05, -1.2), V(mx, SHIP.waistY + 0.05, 1.2), { kind: K.cons, bright: 0.5, key: 0.8, lod: 2 });
    }
  }

  // ---------- hull: keel, stem, sternpost, stations, battens, wales, waterline
  {
    const NU = 64;
    const keel: THREE.Vector3[] = [];
    for (let i = 0; i <= NU; i++) keel.push(hullPt(i / NU, 0, 0));
    b.poly(keel, { kind: K.hull, bright: 1.1, key: -10 });
    // stem and sternpost: the centreline at the ends up to the rail
    const stem: THREE.Vector3[] = [];
    const stern: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      stem.push(hullPt(1, i / 16, 0));
      stern.push(hullPt(0, i / 16, 0));
    }
    b.poly(stem, { kind: K.hull, bright: 1.1, key: -9 });
    b.poly(stern, { kind: K.hull, bright: 1.1, key: -9 });
    anchors.stem = hullPt(1, 1, 0);
    anchors.stern = hullPt(0, 1, 0);
    // stations: half-sections both sides
    const NS = 22;
    for (let i = 1; i < NS; i++) {
      const u = i / NS;
      for (const side of [1, -1]) {
        const pts: THREE.Vector3[] = [];
        for (let j = 0; j <= 14; j++) pts.push(hullPt(u, j / 14, side));
        b.poly(pts, { kind: K.hull, bright: 0.55, key: -8 + u, lod: i % 2 ? 2 : 1 });
      }
    }
    // battens (planking runs) and the two wales (doubled, brighter)
    const battens = [0.12, 0.24, 0.36, 0.47, 0.58, 0.66, 0.74, 0.8, 0.86, 0.92, 1.0];
    const wales = [0.62, 0.635, 0.83, 0.845];
    for (const side of [1, -1]) {
      for (const s of [...battens, ...wales]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= NU; i++) pts.push(hullPt(i / NU, s, side));
        const wale = wales.includes(s);
        b.poly(pts, { kind: K.hull, bright: s === 1 ? 1.1 : wale ? 1.0 : 0.6, key: -6 + s, lod: s === 1 || s === 0.62 || s === 0.83 ? 0 : wale ? 1 : 2 });
      }
      // the waterline (y = 0): solve s per station
      const wl: THREE.Vector3[] = [];
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const ky = keelY(u);
        const sy = sheerY(u);
        const s = Math.min(1, Math.max(0, (0 - ky) / (sy - ky)));
        wl.push(hullPt(u, s, side));
      }
      b.poly(wl, { kind: K.hull, bright: 1.3, key: -5.5 });
    }
    // main deck: centreline and deck planks along the waist
    for (const zf of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 6; i <= NU - 6; i++) {
        const u = i / NU;
        const p = hullPt(u, 1, 1);
        pts.push(V(p.x, sheerY(u) - 0.25, zf * halfB(u) * 0.9));
      }
      b.poly(pts, { kind: K.hull, bright: 0.35, key: -4, lod: 2 });
    }
  }

  // ---------- stern castle (two decks) and forecastle (overhanging the stem)
  {
    const u0 = 0.0;
    const u1 = 0.3; // aftcastle forward edge
    const NU = 12;
    const qY = 5.9; // quarterdeck rail
    const pY = 8.0; // poop rail
    const rail = (u: number, side: number) => {
      const p = hullPt(u, 1, side);
      return p;
    };
    for (const side of [1, -1]) {
      // the castle's sides rise from the gunwale: rails at two heights
      for (const [yTop, ua, ub, br] of [
        [qY - 1.2, u0, u1, 0.6],
        [qY, u0, u1, 1.0],
        [pY - 1.0, u0, 0.14, 0.55],
        [pY, u0, 0.14, 1.0],
      ] as const) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= NU; i++) {
          const u = ua + ((ub - ua) * i) / NU;
          const p = rail(u, side);
          pts.push(V(p.x, yTop, p.z * 0.97));
        }
        b.poly(pts, { kind: K.hull, bright: br, key: -3 + yTop * 0.01, lod: br >= 1 ? 0 : 1 });
      }
      // stanchions
      for (let i = 0; i <= 10; i++) {
        const u = u0 + ((u1 - u0) * i) / 10;
        const p = rail(u, side);
        b.line(p, V(p.x, qY, p.z * 0.97), { kind: K.hull, bright: 0.7, key: -2.9, lod: i % 5 === 0 ? 0 : i % 2 ? 2 : 1 });
        if (u <= 0.14 + 1e-6) b.line(V(p.x, qY, p.z * 0.97), V(p.x, pY, p.z * 0.97), { kind: K.hull, bright: 0.7, key: -2.8, lod: i === 0 ? 0 : 1 });
      }
    }
    // deck edges across the castle's front, the transom and its windows
    for (const [u, y] of [
      [u1, qY],
      [u1, qY - 1.2],
      [0.14, pY],
      [0.14, pY - 1.0],
    ] as const) {
      const p = rail(u, 1);
      b.line(V(p.x, y, p.z * 0.97), V(p.x, y, -p.z * 0.97), { kind: K.hull, bright: 0.8, key: -2.7, lod: 1 });
    }
    const t = rail(0.0, 1);
    const tx = t.x - 0.2;
    const tz = Math.max(1.6, halfB(0.04) * 0.95);
    b.poly([V(tx, sheerY(0), -tz), V(tx, pY, -tz), V(tx, pY, tz), V(tx, sheerY(0), tz)], { kind: K.hull, bright: 0.9, key: -2.6 });
    for (let k = -1; k <= 1; k++) {
      const z = k * 0.95;
      b.poly([V(tx - 0.02, 5.2, z - 0.35), V(tx - 0.02, 6.2, z - 0.35), V(tx - 0.02, 6.2, z + 0.35), V(tx - 0.02, 5.2, z + 0.35)], { kind: K.detail, closed: true, bright: 0.9, lod: 2 });
    }
    // stern lantern on its post
    const lp = V(tx - 0.3, pY, 0);
    b.line(lp, V(lp.x - 0.4, pY + 1.4, 0), { kind: K.detail, bright: 0.9 });
    const lc = V(lp.x - 0.45, pY + 1.9, 0);
    const lant: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      lant.push(V(lc.x + Math.cos(a) * 0.32, lc.y, lc.z + Math.sin(a) * 0.32));
    }
    b.poly(lant, { kind: K.detail, closed: true, bright: 1.2 });
    for (const p of lant) b.line(p, V(lc.x, lc.y + 0.7, lc.z), { kind: K.detail, bright: 0.8, lod: 2 });
    for (const p of lant) b.line(p, V(lc.x, lc.y - 0.55, lc.z), { kind: K.detail, bright: 0.8, lod: 2 });
    // forecastle: a triangular platform from u = 0.74 forward, past the stem
    const fY = 5.2;
    const fRail = 6.4;
    const fa = rail(0.74, 1);
    const tip = V(X1 + 3.0, fY + 0.2, 0);
    for (const y of [fY, fRail]) {
      b.poly([V(fa.x, y, -fa.z * 0.96), V(fa.x + 2.2, y, -fa.z * 0.9), tip.clone().setY(y), V(fa.x + 2.2, y, fa.z * 0.9), V(fa.x, y, fa.z * 0.96)], { kind: K.hull, bright: y === fRail ? 1.0 : 0.75, key: -2.5 });
      b.line(V(fa.x, y, -fa.z * 0.96), V(fa.x, y, fa.z * 0.96), { kind: K.hull, bright: 0.7, key: -2.5 });
    }
    // forecastle supports and stanchions
    for (const side of [1, -1]) {
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        const p0 = V(fa.x, fY, fa.z * 0.96 * side).lerp(V(fa.x + 2.2, fY, fa.z * 0.9 * side), Math.min(1, k * 2)).lerp(tip.clone().setY(fY), Math.max(0, k * 2 - 1));
        b.line(p0, p0.clone().setY(fRail), { kind: K.hull, bright: 0.6, key: -2.4, lod: i % 3 === 0 ? 1 : 2 });
      }
      const g = rail(0.74, side);
      b.line(g, V(fa.x, fY, fa.z * 0.96 * side), { kind: K.hull, bright: 0.7, key: -2.4 });
      const g2 = rail(0.9, side);
      b.line(g2, V(g2.x, fY, g2.z * 0.95), { kind: K.hull, bright: 0.6, key: -2.4 });
    }
    b.line(hullPt(1, 1, 0), tip.clone().setY(fY), { kind: K.hull, bright: 0.8, key: -2.4 });
  }

  // ---------- masts, tops, yards, bowsprit
  const masts = [
    { name: 'fore', x: 7.4, top: 20.5, rake: 0.05, topR: 0.9, topY: 16.2 },
    { name: 'main', x: 0.4, top: 26.5, rake: -0.02, topR: 1.35, topY: 19.6 },
    { name: 'mizzen', x: -6.4, top: 16.5, rake: -0.06, topR: 0.75, topY: 12.8 },
  ];
  const mastAt = (m: (typeof masts)[number], y: number) => V(m.x + m.rake * (y - SHIP.waistY), y, 0);
  for (const m of masts) {
    const foot = mastAt(m, SHIP.waistY - 0.2);
    const head = mastAt(m, m.top);
    // the mast as two close parallel lines (it reads as a spar, not a wire)
    for (const dz of [-0.16, 0.16]) b.line(foot.clone().setZ(dz), head.clone().setZ(dz * 0.5), { kind: K.spar, bright: 1.1, key: m.x * 0.01 });
    // the fighting top: two rings and posts
    const c = mastAt(m, m.topY);
    for (const [dy, rr] of [
      [0, m.topR],
      [0.75, m.topR * 1.05],
    ] as const) {
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        ring.push(V(c.x + Math.cos(a) * rr, c.y + dy, Math.sin(a) * rr));
      }
      b.poly(ring, { kind: K.spar, closed: true, bright: 1.0, key: 1 + m.x * 0.01, lod: dy === 0 ? 0 : 1 });
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.line(V(c.x + Math.cos(a) * m.topR, c.y, Math.sin(a) * m.topR), V(c.x + Math.cos(a) * m.topR * 1.05, c.y + 0.75, Math.sin(a) * m.topR * 1.05), { kind: K.spar, bright: 0.7, key: 1.1, lod: 2 });
    }
    // the top's trestle (cone of short spars under it)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.line(mastAt(m, m.topY - 1.4), V(c.x + Math.cos(a) * m.topR * 0.95, c.y, Math.sin(a) * m.topR * 0.95), { kind: K.spar, bright: 0.6, key: 1.2, lod: 2 });
    }
    anchors[m.name + 'Top'] = head.clone();
    // pennant at the masthead (a wavy streamer; no emblem)
    const pen: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) pen.push(V(head.x - i * 0.55, head.y - 0.05 - i * 0.04 + 0.22 * Math.sin(i * 0.9), 0.15 * Math.sin(i * 0.7)));
    b.poly(pen, { kind: K.detail, bright: 0.9 });
  }
  // bowsprit
  const bsA = V(X1 - 0.6, 4.9, 0);
  const bsB = V(X1 + 9.4, 9.0, 0);
  for (const dz of [-0.12, 0.12]) b.line(bsA.clone().setZ(dz), bsB.clone().setZ(dz * 0.4), { kind: K.spar, bright: 1.0, key: 2 });
  anchors.bow = bsB.clone();

  // yards and square sails: [mast, yard height, yard half-length, foot height, foot half-width, grid nx, ny, belly]
  const sails = [
    { m: masts[1], yY: 18.6, yH: 7.6, fY: 6.6, fH: 8.0, nx: 14, ny: 10, belly: 1.7 },
    { m: masts[1], yY: 25.0, yH: 4.2, fY: 19.9, fH: 6.6, nx: 9, ny: 6, belly: 1.1 },
    { m: masts[0], yY: 15.4, yH: 5.6, fY: 6.4, fH: 6.0, nx: 11, ny: 9, belly: 1.4 },
    { m: masts[0], yY: 20.0, yH: 3.0, fY: 16.6, fH: 4.9, nx: 7, ny: 5, belly: 0.9 },
  ];
  const sailGrid = (pt: (u: number, v: number) => THREE.Vector3, nx: number, ny: number, key: number, br: number) => {
    // horizontal threads (cloths' seams across), vertical cloths (panels down)
    for (let iy = 0; iy <= ny; iy++) {
      const pts: THREE.Vector3[] = [];
      for (let ix = 0; ix <= nx * 2; ix++) pts.push(pt(ix / (nx * 2), iy / ny));
      b.poly(pts, { kind: K.sail, bright: iy === 0 || iy === ny ? br * 1.6 : br, key: key + iy * 0.001, lod: iy === 0 || iy === ny ? 0 : iy % 2 ? 2 : 1 });
    }
    for (let ix = 0; ix <= nx; ix++) {
      const pts: THREE.Vector3[] = [];
      for (let iy = 0; iy <= ny * 2; iy++) pts.push(pt(ix / nx, iy / (ny * 2)));
      b.poly(pts, { kind: K.sail, bright: ix === 0 || ix === nx ? br * 1.6 : br, key: key + 0.0005 + ix * 0.001, lod: ix === 0 || ix === nx ? 0 : ix % 2 ? 2 : 1 });
    }
  };
  for (const s of sails) {
    const yc = mastAt(s.m, s.yY);
    // the yard: double line, slightly arched
    for (const dy of [-0.1, 0.1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const z = -s.yH + (2 * s.yH * i) / 10;
        pts.push(V(yc.x + 0.35, yc.y + dy - 0.12 * (z / s.yH) ** 2, z));
      }
      b.poly(pts, { kind: K.spar, bright: 1.0, key: 3 + s.yY * 0.01 });
    }
    const pt = (u: number, v: number) => {
      const z = (u - 0.5) * 2 * (s.yH + (s.fH - s.yH) * v);
      const y = yc.y - 0.25 + (s.fY - yc.y + 0.25) * v;
      // the belly: deepest just below the middle, the foot's corners sheeted home
      const belly = s.belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * v)) * (1 - 0.25 * v);
      return V(yc.x + 0.45 + belly + s.m.rake * (y - yc.y), y, z);
    };
    sailGrid(pt, s.nx, s.ny, 5 + s.yY * 0.01, 0.42);
    // lifts (masthead to yard ends) and sheets (sail corners down to the rail)
    const head = mastAt(s.m, Math.min(s.m.top, s.yY + 4.5));
    b.line(head, V(yc.x + 0.35, yc.y, s.yH), { kind: K.rig, bright: 0.55, lod: 2 });
    b.line(head, V(yc.x + 0.35, yc.y, -s.yH), { kind: K.rig, bright: 0.55, lod: 2 });
    for (const side of [1, -1]) {
      const c = pt(side > 0 ? 1 : 0, 1);
      const u = Math.min(0.95, Math.max(0.05, (s.m.x - 3.5 - X0) / (X1 - X0)));
      b.line(c, hullPt(u, 1, side), { kind: K.rig, bright: 0.5, lod: 1 });
      // braces: yard ends aft to the castle
      b.line(V(yc.x + 0.35, yc.y, side * s.yH), V(s.m.x - 9, s.yY < 17 ? 7.5 : 8.5, side * 1.4), { kind: K.rig, bright: 0.35, lod: 2 });
    }
  }
  // spritsail under the bowsprit
  {
    const yc = V(X1 + 6.6, 7.2, 0);
    for (const dy of [-0.08, 0.08]) b.line(V(yc.x, yc.y + dy - 0.6, -4.2), V(yc.x, yc.y + dy - 0.6, 4.2), { kind: K.spar, bright: 0.9, key: 3.9 });
    const pt = (u: number, v: number) => {
      const z = (u - 0.5) * 2 * (4.0 + 0.6 * v);
      const y = yc.y - 0.75 - 3.2 * v;
      return V(yc.x + 0.9 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, 0.1 + v)), y, z);
    };
    sailGrid(pt, 7, 4, 5.5, 0.38);
  }
  // the lateen mizzen: a long diagonal yard and a triangular sail
  {
    const m = masts[2];
    const yA = V(m.x + 4.6, 7.4, 0.25);
    const yB = V(m.x - 6.8, 19.2, 0.25);
    for (const dz of [0.15, 0.35]) b.line(yA.clone().setZ(dz), yB.clone().setZ(dz), { kind: K.spar, bright: 1.0, key: 3.95 });
    const clew = V(X0 - 0.6, 8.6, 0.6);
    // triangle: luff along the yard (yA→yB), foot from yA to the clew, leech from yB to the clew
    const pt = (u: number, v: number) => {
      const luff = yA.clone().lerp(yB, u);
      const p = luff.lerp(clew, v * (1 - 0.0 * u));
      p.z += 1.1 * Math.sin(Math.PI * Math.min(1, u * 1.0)) * Math.sin(Math.PI * v) * (1 - v * 0.4);
      return p;
    };
    // the lateen as fan seams from the clew and threads parallel to the yard
    for (let i = 0; i <= 9; i++) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 12; j++) pts.push(pt(i / 9, j / 12));
      b.poly(pts, { kind: K.sail, bright: i === 0 || i === 9 ? 0.7 : 0.42, key: 6 + i * 0.001, lod: i === 0 || i === 9 ? 0 : i % 2 ? 2 : 1 });
    }
    for (let j = 1; j <= 6; j++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) pts.push(pt(i / 18, j / 7));
      b.poly(pts, { kind: K.sail, bright: 0.42, key: 6.02 + j * 0.001, lod: j === 6 ? 0 : j % 2 ? 2 : 1 });
    }
    b.line(mastAt(m, m.top), yB, { kind: K.rig, bright: 0.5 });
  }

  // ---------- rigging: shrouds + ratlines, stays
  for (const m of masts) {
    const nS = m.name === 'main' ? 6 : m.name === 'fore' ? 5 : 4;
    const hY = m.topY - 0.4;
    for (const side of [1, -1]) {
      const shrouds: [THREE.Vector3, THREE.Vector3][] = [];
      for (let k = 0; k < nS; k++) {
        const x = m.x - 1.3 + (2.2 * k) / Math.max(1, nS - 1);
        const u = Math.min(0.97, Math.max(0.03, (x - X0) / (X1 - X0)));
        const chain = hullPt(u, 0.97, side);
        chain.z += side * 0.45;
        const top = V(m.x + m.rake * (hY - SHIP.waistY), hY, side * m.topR * 0.8);
        shrouds.push([chain, top]);
        b.line(chain, top, { kind: K.rig, bright: 0.6, key: 7 + m.x * 0.001, lod: k === 0 || k === nS - 1 ? 1 : 2 });
      }
      // ratlines: rungs across adjacent shrouds every ~0.9 m
      const span = hY - SHIP.waistY;
      const rungs = Math.floor(span / 0.9);
      for (let r = 1; r < rungs; r++) {
        const v = r / rungs;
        const pts = shrouds.map(([a, c]) => a.clone().lerp(c, v));
        b.poly(pts, { kind: K.rig, bright: 0.32, key: 7.5 + v, lod: 2 });
      }
    }
  }
  // stays (fore-and-aft)
  b.line(mastAt(masts[1], masts[1].topY + 0.4), mastAt(masts[0], SHIP.waistY + 3.2).setX(masts[0].x + 0.4), { kind: K.rig, bright: 0.6 });
  b.line(mastAt(masts[1], masts[1].top - 0.5), mastAt(masts[0], masts[0].top - 0.3), { kind: K.rig, bright: 0.5 });
  b.line(mastAt(masts[0], masts[0].topY + 0.4), bsA.clone().lerp(bsB, 0.7), { kind: K.rig, bright: 0.6 });
  b.line(mastAt(masts[0], masts[0].top - 0.4), bsB, { kind: K.rig, bright: 0.5 });
  b.line(mastAt(masts[2], masts[2].topY + 0.4), mastAt(masts[1], SHIP.waistY + 5), { kind: K.rig, bright: 0.5 });
  b.line(mastAt(masts[2], masts[2].top - 0.3), mastAt(masts[1], masts[1].topY - 1.0), { kind: K.rig, bright: 0.45 });

  // ---------- gunports: five a side along the waist, lids hinged above
  const gunports: THREE.Vector3[] = [];
  for (const side of [1, -1]) {
    for (let k = 0; k < 5; k++) {
      const x = -4.6 + k * 2.3;
      const u = (x - X0) / (X1 - X0);
      const s0 = 0.7;
      const s1 = 0.79;
      const du = 0.012;
      const c = [hullPt(u - du, s0, side), hullPt(u + du, s0, side), hullPt(u + du, s1, side), hullPt(u - du, s1, side)];
      for (const p of c) p.z += side * 0.04;
      b.poly(c, { kind: K.detail, closed: true, bright: 1.1, lod: 1 });
      // the lid, propped open (a line out from the top edge)
      const mid = c[2].clone().lerp(c[3], 0.5);
      b.line(c[3], c[3].clone().add(V(0, 0.32, side * 0.38)), { kind: K.detail, bright: 0.7, lod: 2 });
      b.line(c[2], c[2].clone().add(V(0, 0.32, side * 0.38)), { kind: K.detail, bright: 0.7, lod: 2 });
      b.line(c[3].clone().add(V(0, 0.32, side * 0.38)), c[2].clone().add(V(0, 0.32, side * 0.38)), { kind: K.detail, bright: 0.7, lod: 2 });
      gunports.push(hullPt(u, (s0 + s1) / 2, side).add(V(0, 0, side * 0.1)));
      void mid;
    }
  }
  anchors.centre = V(0, 0, 0);
  return { b, anchors, gunports, far };
}

// ---------------------------------------------------------------- the brain (toMind = 1)
const BR = { c: SHIP.brainCentre, s: SHIP.brainScale };

/** smooth min */
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};
const ell = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => (Math.hypot(x / rx, y / ry, z / rz) - 1) * Math.min(rx, ry, rz);

/** the cerebrum's signed field in unit brain space (x front, y up, z right); folds included */
function cerebrum(x: number, y: number, z: number) {
  const s = z >= 0 ? 1 : -1;
  const q = Math.abs(z) - 0.36;
  let d = ell(x + 0.02, y - 0.04, q, 0.97, 0.6, 0.35);
  d = smin(d, ell(x - 0.42, y - 0.06, q, 0.56, 0.54, 0.34), 0.16); // frontal lobe, round and high
  d = smin(d, ell(x + 0.6, y + 0.02, q, 0.42, 0.46, 0.32), 0.14); // occipital
  d = smin(d, ell(x - 0.12, y + 0.3, q - 0.03, 0.55, 0.27, 0.3), 0.12); // temporal lobe below
  // the longitudinal fissure between the hemispheres
  d = Math.max(d, 0.018 - Math.abs(z));
  // the lateral (Sylvian) fissure: a groove sloping up and back above the temporal lobe
  const sylv = y + 0.08 - 0.38 * (0.15 - x);
  d += 0.05 * Math.exp(-(sylv * sylv) / 0.0012) * (x > -0.45 && x < 0.42 ? 1 : 0) * Math.max(0, Math.abs(z) - 0.4) * 3.0;
  // the central sulcus: from the crown down toward the fissure
  const cent = x + 0.02 - 0.22 * (y - 0.1);
  d += 0.035 * Math.exp(-(cent * cent) / 0.0009) * (y > -0.05 ? 1 : 0);
  // gyri: a warped fold pattern
  const f = Math.sin(19 * x + 3.2 * Math.sin(7.1 * y + 2.0 * z) + 1.3 * s) * Math.sin(17 * y + 3.0 * Math.sin(6.3 * x - 2.4 * z)) + 0.5 * Math.sin(29 * (x * 0.7 + y * 0.7) + 2.0 * Math.sin(9 * z));
  return d + 0.018 * f;
}
function cerebellum(x: number, y: number, z: number) {
  const q = Math.abs(z) - 0.2;
  let d = ell(x + 0.56, y + 0.47, q, 0.3, 0.19, 0.24);
  d = Math.max(d, 0.01 - Math.abs(z));
  return d + 0.006 * Math.sin(70 * y + 6 * x);
}

/** the mind's drawing (sweep 7): sulci on (true) or the old nested profiles; the labyrinth's wavelength (unit brain
 *  space: the brain is 2 long, a real gyrus about a ninth of it) and how far it is warped */
export const BRAIN_DRAW = { sulci: true, wave: 0.22, warp: 0.04 };

/** a labyrinth on the cortex: the zero set of a sum of plane waves of one wavelength in many directions (a Turing
 *  pattern), lightly warped */
const LAB_DIRS = Array.from({ length: 21 }, (_, i) => {
  const h = (n: number) => {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const u = 2 * h(i * 3.1 + 1) - 1;
  const a = 2 * Math.PI * h(i * 7.7 + 2);
  const r = Math.sqrt(1 - u * u);
  return { d: new THREE.Vector3(r * Math.cos(a), u, r * Math.sin(a)), ph: 2 * Math.PI * h(i * 5.3 + 3) };
});
function labyrinth(x: number, y: number, z: number) {
  const k = (2 * Math.PI) / BRAIN_DRAW.wave;
  const w = BRAIN_DRAW.warp;
  const X = x + w * Math.sin(5.1 * y + 2.3 * z);
  const Y = y + w * Math.sin(4.7 * z + 1.9 * x + 1.0);
  const Z = z + w * Math.sin(5.3 * x + 2.1 * y + 2.0);
  let g = 0;
  for (const { d, ph } of LAB_DIRS) g += Math.cos(k * (d.x * X + d.y * Y + d.z * Z) + ph);
  return g;
}

/** the surface's polylines in unit brain space: the outline seen from the side and from above, the sulci on each
 *  hemisphere's side (lateral) and on its crown and underside (cap), and the lateral and central fissures */
function brainSulci() {
  const outline: THREE.Vector3[][] = [];
  const lateral: THREE.Vector3[][] = [];
  const cap: THREE.Vector3[][] = [];
  const fissures: THREE.Vector3[][] = [];
  const grad = (x: number, y: number, z: number) => {
    const e = 0.004;
    return new THREE.Vector3(cerebrum(x + e, y, z) - cerebrum(x - e, y, z), cerebrum(x, y + e, z) - cerebrum(x, y - e, z), cerebrum(x, y, z + e) - cerebrum(x, y, z - e)).normalize();
  };
  // the outermost surface point along an axis through (a, b): 'z' from the side (sign = hemisphere), 'y' from above/below
  const surf = (a: number, b: number, axis: 'z' | 'y', sign: number) => {
    const at = (c: number) => (axis === 'z' ? cerebrum(a, b, c * sign) : cerebrum(a, c * sign, b));
    let prev = at(0.95);
    for (let c = 0.95; c > 0.0; c -= 0.012) {
      const v = at(c - 0.012);
      if (v < 0 && prev >= 0) {
        const cc = c - 0.012 * (prev / (prev - v));
        return axis === 'z' ? new THREE.Vector3(a, b, cc * sign) : new THREE.Vector3(a, cc * sign, b);
      }
      prev = v;
    }
    return null;
  };
  // sample each projection once, then contour the labyrinth over the part of the surface that faces that axis
  const project = (axis: 'z' | 'y', sign: number, out: THREE.Vector3[][]) => {
    const [a0, a1, b0, b1, na, nb] = axis === 'z' ? [-1.12, 1.08, -0.72, 0.72, 176, 116] : [-1.12, 1.08, -0.8, 0.8, 176, 128];
    const P: (THREE.Vector3 | null)[] = [];
    const own: boolean[] = [];
    for (let j = 0; j <= nb; j++)
      for (let i = 0; i <= na; i++) {
        const q = surf(a0 + ((a1 - a0) * i) / na, b0 + ((b1 - b0) * j) / nb, axis, sign);
        P.push(q);
        if (!q) {
          own.push(false);
          continue;
        }
        const n = grad(q.x, q.y, q.z);
        // this projection owns the surface where it faces its axis most (the side if |nz| >= |ny|), away from the
        // midline's fissure
        const mine = axis === 'z' ? Math.abs(n.z) >= Math.abs(n.y) * 0.95 : Math.abs(n.y) > Math.abs(n.z) * 0.95 && Math.abs(q.z) > 0.04;
        own.push(mine);
      }
    const idx = (a: number, b: number) => {
      const i = Math.round(((a - a0) / (a1 - a0)) * na);
      const j = Math.round(((b - b0) / (b1 - b0)) * nb);
      return i < 0 || j < 0 || i > na || j > nb ? -1 : j * (na + 1) + i;
    };
    const g = (a: number, b: number) => {
      const k = idx(a, b);
      const q = k < 0 ? null : P[k];
      return q ? labyrinth(q.x, q.y, q.z) : 1;
    };
    for (const l of contours(g, a0, a1, b0, b1, na, nb)) {
      // lift onto the surface, split where the line leaves the part this projection owns
      let run: THREE.Vector3[] = [];
      const flush = () => {
        if (run.length > 3) out.push(run);
        run = [];
      };
      for (const [a, b] of l) {
        const k = idx(a, b);
        if (k < 0 || !own[k]) {
          flush();
          continue;
        }
        const q = surf(a, b, axis, sign);
        if (!q) {
          flush();
          continue;
        }
        run.push(q);
      }
      flush();
    }
  };
  for (const sg of [1, -1]) {
    project('z', sg, lateral);
    project('y', sg, cap);
  }
  // the outline from the side (the silhouette: the deepest of the hemisphere) and the midline profile
  const side = (x: number, y: number) => {
    let m = 1;
    for (let z = 0; z <= 0.9; z += 0.03) m = Math.min(m, cerebrum(x, y, z));
    return m;
  };
  for (const l of contours(side, -1.15, 1.1, -0.75, 0.75, 150, 100)) for (const sg of [1, -1]) outline.push(l.map(([x, y]) => surf(x, y, 'z', sg) ?? new THREE.Vector3(x, y, 0.36 * sg)));
  for (const l of contours((x, y) => cerebrum(x, y, 0.03), -1.15, 1.1, -0.75, 0.75, 150, 100)) for (const sg of [1, -1]) outline.push(l.map(([x, y]) => new THREE.Vector3(x, y, 0.03 * sg)));
  // the lateral (Sylvian) fissure, rising toward the back above the temporal lobe, and the central sulcus
  for (const sg of [1, -1]) {
    const syl: THREE.Vector3[] = [];
    for (let x = 0.4; x >= -0.46; x -= 0.02) {
      const q = surf(x, -0.08 + 0.38 * (0.15 - x), 'z', sg);
      if (q) syl.push(q);
    }
    const cen: THREE.Vector3[] = [];
    for (let y = -0.04; y <= 0.66; y += 0.02) {
      const q = surf(-0.02 + 0.22 * (y - 0.1), y, 'z', sg);
      if (q) cen.push(q);
    }
    if (syl.length > 3) fissures.push(syl);
    if (cen.length > 3) fissures.push(cen);
  }
  return { outline, lateral, cap, fissures };
}

/** iso-contours of f(a, b) = 0 on a grid, chained into polylines (marching squares) */
function contours(f: (a: number, b: number) => number, a0: number, a1: number, b0: number, b1: number, na: number, nb: number) {
  const vals = new Float32Array((na + 1) * (nb + 1));
  for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) vals[j * (na + 1) + i] = f(a0 + ((a1 - a0) * i) / na, b0 + ((b1 - b0) * j) / nb);
  const V = (i: number, j: number) => vals[j * (na + 1) + i];
  const pts = new Map<number, [number, number]>();
  const edgePt = (id: number, i: number, j: number, horiz: boolean) => {
    if (pts.has(id)) return;
    const va = V(i, j);
    const vb = horiz ? V(i + 1, j) : V(i, j + 1);
    const t = va / (va - vb);
    const ai = horiz ? i + t : i;
    const bj = horiz ? j : j + t;
    pts.set(id, [a0 + ((a1 - a0) * ai) / na, b0 + ((b1 - b0) * bj) / nb]);
  };
  const hId = (i: number, j: number) => 2 * (j * (na + 1) + i);
  const vId = (i: number, j: number) => 2 * (j * (na + 1) + i) + 1;
  const adj = new Map<number, number[]>();
  const link = (p: number, q: number) => {
    (adj.get(p) ?? adj.set(p, []).get(p)!).push(q);
    (adj.get(q) ?? adj.set(q, []).get(q)!).push(p);
  };
  for (let j = 0; j < nb; j++)
    for (let i = 0; i < na; i++) {
      const c = (V(i, j) < 0 ? 1 : 0) | (V(i + 1, j) < 0 ? 2 : 0) | (V(i + 1, j + 1) < 0 ? 4 : 0) | (V(i, j + 1) < 0 ? 8 : 0);
      if (c === 0 || c === 15) continue;
      const e = [hId(i, j), vId(i + 1, j), hId(i, j + 1), vId(i, j)];
      const need = (k: number) => {
        if (k === 0) edgePt(e[0], i, j, true);
        else if (k === 1) edgePt(e[1], i + 1, j, false);
        else if (k === 2) edgePt(e[2], i, j + 1, true);
        else edgePt(e[3], i, j, false);
        return e[k];
      };
      const segsFor: Record<number, [number, number][]> = {
        1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]],
        8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]],
      };
      for (const [p, q] of segsFor[c]) link(need(p), need(q));
    }
  // chain
  const used = new Set<number>();
  const lines: [number, number][][] = [];
  for (const start of adj.keys()) {
    if (used.has(start)) continue;
    // walk from an end if open, else anywhere
    let s = start;
    const seen = new Set<number>([s]);
    while ((adj.get(s)?.length ?? 0) === 2) {
      const nx = adj.get(s)!.find((n) => !seen.has(n));
      if (nx === undefined) break;
      seen.add(nx);
      s = nx;
      if (s === start) break;
    }
    const line: number[] = [s];
    used.add(s);
    let prev = -1;
    let cur = s;
    for (;;) {
      const nx = (adj.get(cur) ?? []).find((n) => n !== prev && !used.has(n));
      if (nx === undefined) {
        // close the loop if it returns to its start
        if ((adj.get(cur) ?? []).includes(line[0]) && line.length > 2) line.push(line[0]);
        break;
      }
      used.add(nx);
      line.push(nx);
      prev = cur;
      cur = nx;
    }
    if (line.length > 3) lines.push(line.map((id) => pts.get(id)!));
  }
  return lines;
}

/** the brain as polylines per category (unit brain space), mapped to world-local by BR */
function buildBrainPolys() {
  const W = (x: number, y: number, z: number) => new THREE.Vector3(BR.c.x + x * BR.s, BR.c.y + y * BR.s, BR.c.z + z * BR.s);
  const cortex: THREE.Vector3[][] = [];
  const slices: THREE.Vector3[][] = [];
  const nerves: THREE.Vector3[][] = [];
  const net: THREE.Vector3[][] = [];
  const frame: THREE.Vector3[][] = [];
  const syn: THREE.Vector3[][] = [];
  const sulciRig: THREE.Vector3[][] = [];
  const sulciFine: THREE.Vector3[][] = [];
  if (BRAIN_DRAW.sulci) {
    // sweep 7: an anatomical engraving in light. The folds are drawn ON the surface as an anatomist draws them: the
    // sulci (a labyrinth of grooves between the gyri) over each hemisphere, the two great fissures, the outline and
    // the midline; the cerebellum keeps its folia. (It was 8 nested sagittal profiles and 8 horizontal slices,
    // which from the side read as a wire tangle with stripes.)
    // The ship's line families share the sulci (each fold drawn by one family; alternate folds go to the hull and the
    // rigging, the crown's to the sails and the fine detail), so most of the mind's lines lie on its surface
    const sul = brainSulci();
    const w = (l: THREE.Vector3[]) => l.map((q) => W(q.x, q.y, q.z));
    const ws = (l: THREE.Vector3[]) => {
      const o = w(l);
      SULCI.add(o);
      return o;
    };
    cortex.push(...sul.outline.map(w), ...sul.fissures.map(w), ...sul.lateral.filter((_, i) => i % 2 === 0).map(ws));
    sulciRig.push(...sul.lateral.filter((_, i) => i % 2 === 1).map(ws));
    slices.push(...sul.cap.filter((_, i) => i % 2 === 0).map(ws));
    sulciFine.push(...sul.cap.filter((_, i) => i % 2 === 1).map(ws));
  } else {
    // cortex: sagittal contours (z = const): the profile with its folds, nested toward the midline
    for (const z of [0.05, 0.13, 0.22, 0.31, 0.4, 0.49, 0.57, 0.64]) {
      for (const sz of [1, -1]) {
        for (const l of contours((x, y) => cerebrum(x, y, z * sz), -1.15, 1.1, -0.75, 0.75, 150, 100)) cortex.push(l.map(([x, y]) => W(x, y, z * sz)));
      }
    }
    // horizontal slices of the cerebrum
    for (const y of [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3, 0.42, 0.52]) {
      for (const l of contours((x, z) => cerebrum(x, y, z), -1.15, 1.1, -0.85, 0.85, 120, 90)) slices.push(l.map(([x, z]) => W(x, y, z)));
    }
  }
  // the cerebellum's folia: tight horizontal slices
  for (let y = -0.64; y <= -0.3; y += 0.028) {
    for (const l of contours((x, z) => cerebellum(x, y, z), -1.0, -0.2, -0.5, 0.5, 60, 60)) slices.push(l.map(([x, z]) => W(x, y, z)));
  }
  // brain stem: a tube of lines down from under the middle
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const v = i / 10;
      const r = 0.1 - 0.025 * v;
      pts.push(W(-0.2 - 0.12 * v + Math.cos(a) * r, -0.28 - 0.62 * v, Math.sin(a) * r));
    }
    nerves.push(pts);
  }
  // neurons (the masts become three bright cells with branching dendrites) and their axons
  const hash = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const somas = [new THREE.Vector3(0.42, 0.22, 0.24), new THREE.Vector3(-0.08, 0.32, -0.22), new THREE.Vector3(-0.5, 0.06, 0.18)];
  somas.forEach((s0, si) => {
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ring.push(W(s0.x + Math.cos(a) * 0.045, s0.y + Math.sin(a) * 0.045, s0.z));
    }
    nerves.push(ring);
    const branch = (p: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number, seed: number) => {
      const q = p.clone().addScaledVector(dir, len);
      nerves.push([W(p.x, p.y, p.z), W(q.x, q.y, q.z)]);
      if (depth <= 0) return;
      for (let c = 0; c < 2; c++) {
        const d2 = dir.clone().add(new THREE.Vector3(hash(seed + c * 3.1) - 0.5, hash(seed + c * 5.7) - 0.5, hash(seed + c * 9.3) - 0.5).multiplyScalar(1.4)).normalize();
        branch(q, d2, len * 0.66, depth - 1, seed * 1.7 + c + 1);
      }
    };
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + si;
      branch(s0, new THREE.Vector3(Math.cos(a), Math.sin(a), 0.4 * Math.sin(a * 2)).normalize(), 0.13, 2, si * 10 + k);
    }
  });
  // the network (rigging becomes connections): nodes inside the cortex, each tied to its nearest neighbours
  const nodes: THREE.Vector3[] = [];
  for (let i = 0; nodes.length < 70 && i < 4000; i++) {
    const p = new THREE.Vector3(-1 + 2 * hash(i * 1.31), -0.5 + 1.1 * hash(i * 2.17 + 4), -0.62 + 1.24 * hash(i * 3.71 + 9));
    if (cerebrum(p.x, p.y, p.z) < -0.06) nodes.push(p);
  }
  const edges = new Set<string>();
  nodes.forEach((p, i) => {
    const near = nodes
      .map((q, j) => [q.distanceToSquared(p), j] as const)
      .filter(([, j]) => j !== i)
      .sort((a, c) => a[0] - c[0])
      .slice(0, 3);
    for (const [, j] of near) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (edges.has(key)) continue;
      edges.add(key);
      net.push([W(p.x, p.y, p.z), W(nodes[j].x, nodes[j].y, nodes[j].z)]);
    }
    syn.push([W(p.x - 0.02, p.y, p.z), W(p.x + 0.02, p.y, p.z)]);
    syn.push([W(p.x, p.y - 0.02, p.z), W(p.x, p.y + 0.02, p.z)]);
  });
  // axons between the three cells
  for (let i = 0; i < somas.length; i++) {
    const a = somas[i];
    const c = somas[(i + 1) % somas.length];
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const p = a.clone().lerp(c, k / 12);
      p.y += 0.06 * Math.sin((Math.PI * k) / 12);
      pts.push(W(p.x, p.y, p.z));
    }
    net.push(pts);
  }
  // construction around the mind: a measuring ellipse, axes with ticks, a ground line
  const ellipse = (rx: number, ry: number, plane: 'xy' | 'xz', y0 = 0) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(plane === 'xy' ? W(Math.cos(a) * rx, y0 + Math.sin(a) * ry, 0) : W(Math.cos(a) * rx, y0, Math.sin(a) * ry));
    }
    frame.push(pts);
  };
  ellipse(1.32, 0.95, 'xy');
  ellipse(1.32, 0.95, 'xz', -0.02);
  ellipse(1.5, 1.1, 'xz', -0.92);
  frame.push([W(-1.6, 0, 0), W(1.6, 0, 0)]);
  frame.push([W(0, -1.15, 0), W(0, 1.15, 0)]);
  frame.push([W(0, 0, -1.2), W(0, 0, 1.2)]);
  for (let i = -15; i <= 15; i++) {
    const h = i % 5 === 0 ? 0.045 : 0.02;
    frame.push([W(i * 0.1, -h, 0), W(i * 0.1, h, 0)]);
    if (Math.abs(i) <= 11) frame.push([W(-h, i * 0.1, 0), W(h, i * 0.1, 0)]);
  }
  if (BRAIN_DRAW.sulci) {
    // the cells' dendrites step back with the sulci when the mind is small (the stem, the first 8, stays)
    nerves.slice(8).forEach((l) => SULCI.add(l));
    net.slice(-3).forEach((l) => SULCI.add(l));
    // the inner network keeps only its three axons (the cells' links); its other lines are folds now
    return { cortex, slices, nerves, net: [...sulciRig, ...net.slice(-3)], frame, syn: sulciFine };
  }
  return { cortex, slices, nerves, net, frame, syn };
}

/** resample polylines into exactly n segments (distributed by length; dropped shortest first if n is small); each
 *  carries where it runs along its polyline [from, to, length, phase] in brain units (for the thought pulses) */
type MindSeg = [THREE.Vector3, THREE.Vector3, [number, number, number, number]?];
/** the sulci's polylines (their segments' phase gets +2: they fade when the mind is small on screen) */
const SULCI = new WeakSet<THREE.Vector3[]>();
function resample(polys: THREE.Vector3[][], n: number): MindSeg[] {
  const out: MindSeg[] = [];
  if (n <= 0) return out;
  const lens = polys.map((p) => p.reduce((s, q, i) => (i ? s + q.distanceTo(p[i - 1]) : 0), 0));
  let order = polys.map((_, i) => i).sort((a, b) => lens[b] - lens[a]);
  if (order.length > n) order = order.slice(0, n);
  const total = order.reduce((s, i) => s + lens[i], 0) || 1;
  const counts = order.map((i) => Math.max(1, Math.floor((n * lens[i]) / total)));
  let sum = counts.reduce((s, c) => s + c, 0);
  for (let k = 0; sum < n; k = (k + 1) % counts.length, sum++) counts[k]++;
  for (let k = 0; sum > n; k = (k + 1) % counts.length) if (counts[k] > 1) (counts[k]--, sum--);
  order.forEach((pi, oi) => {
    const p = polys[pi];
    const L = lens[pi];
    const c = counts[oi];
    const at = (d: number) => {
      let acc = 0;
      for (let i = 1; i < p.length; i++) {
        const l = p[i].distanceTo(p[i - 1]);
        if (acc + l >= d || i === p.length - 1) return p[i - 1].clone().lerp(p[i], l > 0 ? Math.min(1, (d - acc) / l) : 0);
        acc += l;
      }
      return p[p.length - 1].clone();
    };
    const ph = Math.sin(pi * 91.7 + c * 3.3) * 43758.5453;
    const phase = ph - Math.floor(ph) + (SULCI.has(p) ? 2 : 0);
    for (let k = 0; k < c; k++) out.push([at((L * k) / c), at((L * (k + 1)) / c), [(L * k) / c / BR.s, (L * (k + 1)) / c / BR.s, L / BR.s, phase]]);
  });
  return out;
}

/** give every galleon segment a brain pose of the same kind family (spatially sorted so lines flow) */
function assignMind(b: SegBuilder) {
  const brain = buildBrainPolys();
  const target: Record<number, THREE.Vector3[][]> = {
    [K.cons]: brain.frame,
    [K.hull]: brain.cortex,
    [K.spar]: brain.nerves,
    [K.sail]: brain.slices,
    [K.rig]: brain.net,
    [K.detail]: brain.syn,
  };
  const key = (a: THREE.Vector3, c: THREE.Vector3, sx: number, sy: number) => ((a.x + c.x) / 2) * sx + ((a.y + c.y) / 2) * sy;
  for (const k of Object.values(K)) {
    const mine = b.segs.map((s, i) => [s, i] as const).filter(([s]) => s.kind === k);
    const tg = resample(target[k] ?? [], mine.length);
    while (tg.length < mine.length) tg.push(tg[tg.length - 1] ?? [BR.c.clone(), BR.c.clone(), undefined]);
    const ms = [...mine].sort((p, q) => key(p[0].a, p[0].b, 1, 0.35) - key(q[0].a, q[0].b, 1, 0.35));
    const ts = tg.map((t, i) => [t, i] as const).sort((p, q) => key(p[0][0], p[0][1], BR.s / SHIP.length, 0.35 * BR.s / SHIP.length) - key(q[0][0], q[0][1], BR.s / SHIP.length, 0.35 * BR.s / SHIP.length));
    ms.forEach(([s], i) => {
      const [ta, tb, path] = ts[i][0];
      s.ma = ta;
      s.mb = tb;
      // thoughts run along the folds, the slices, the cells and the net (not the measuring frame or the synapse ticks)
      if (path && k !== K.cons && (k !== K.detail || BRAIN_DRAW.sulci)) s.mpath = path;
      // the fold sweeps from the bow back, with a little scatter
      const mx = (s.a.x + s.b.x) / 2;
      const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      s.delay = Math.min(1, Math.max(0, 0.85 * (1 - (mx + 12) / 34) + 0.15 * (h - Math.floor(h))));
      s.arc = 0.6 + 0.8 * (h - Math.floor(h));
    });
  }
}

// ---------------------------------------------------------------- the hero
/** the mind as a solid of light (sweep 7): the far side of the brain dims (shade 0..1) and beads of light run along
 *  its folds (pulse 0..1; PULSE in ps-lattice.ts sets their speed, length and brightness). ShipParams override them */
export const MIND_LOOK = { shade: 1, pulse: 1 };
export interface ShipParams {
  /** see MIND_LOOK */
  mindShade?: number;
  pulse?: number;
  draw?: number;
  glow?: number;
  toMind?: number;
  pos?: THREE.Vector3Like;
  scale?: number;
  heading?: number;
  bob?: number;
  construction?: number;
  /** the far construction (sea grid, perspective rays) as a share of `construction` (default 1) */
  farConstruction?: number;
  light?: number;
  /** line width override (px at 1080) */
  width?: number;
  /** level of detail (default 1; 2 keeps the fine lines to twice the distance, 0.5 drops them sooner) */
  detail?: number;
}

export interface ShipOpts {
  /** core line width in px at 1080 (default 1.6) */
  width?: number;
  /** HDR intensity of the lines (default 1.8) */
  intensity?: number;
  /** 'max' (default): overlapping lines don't add up, so a close-up stays countable; 'add' sums them like light */
  blend?: 'add' | 'max';
  /** defocus spread (default 0.4) */
  defocus?: number;
}

export class LatticeShip {
  readonly group = new THREE.Group();
  /** the swell (heave, roll, pitch) applies here */
  readonly hull = new THREE.Group();
  readonly lines: LatticeLines;
  readonly light: THREE.PointLight;
  private anchors: Record<string, THREE.Vector3>;
  private gunports: THREE.Vector3[];
  private lastLight = 0;

  constructor(cin: Cinema, o: ShipOpts = {}) {
    const g = buildGalleon();
    assignMind(g.b);
    // the far construction keeps K.cons's draw order and mind pose, then becomes its own kind (FAR)
    g.b.finish();
    for (const i of g.far) g.b.segs[i].kind = FAR;
    this.anchors = { ...g.anchors, brain: SHIP.brainCentre.clone() };
    this.gunports = g.gunports;
    this.lines = new LatticeLines(cin, g.b, {
      width: o.width ?? 1.6,
      kindWidth: [0.75, 1.0, 1.15, 0.7, 0.62, 0.95, 0.75],
      intensity: o.intensity ?? 1.8,
      halo: 0.14,
      blend: o.blend ?? 'max',
      defocus: o.defocus ?? 0.4,
      arc: 3.0,
      mindCentre: SHIP.brainCentre,
      mindRadii: new THREE.Vector3(1.0, 0.64, 0.74).multiplyScalar(SHIP.brainScale),
    });
    this.hull.add(this.lines.mesh);
    this.group.add(this.hull);
    this.light = new THREE.PointLight(new THREE.Color(PS.lattice).lerp(new THREE.Color(PS.latticeCore), 0.35), 0, 0, 2);
    this.light.position.set(0, 8, 0);
    this.hull.add(this.light);
  }

  update(t: number, p: ShipParams = {}) {
    const draw = p.draw ?? 1;
    const toMind = p.toMind ?? 0;
    const scale = p.scale ?? 1;
    const bob = (p.bob ?? 1) * (1 - toMind);
    this.group.position.set(p.pos?.x ?? 0, p.pos?.y ?? 0, p.pos?.z ?? 0);
    this.group.rotation.set(0, -(p.heading ?? 0), 0);
    this.group.scale.setScalar(scale);
    // the swell: heave, roll and pitch on slow incommensurate periods
    this.hull.position.y = bob * (0.32 * Math.sin(t * 0.71) + 0.12 * Math.sin(t * 1.37 + 1.1));
    this.hull.rotation.set(bob * (0.025 * Math.sin(t * 0.53 + 0.4) + 0.008 * Math.sin(t * 1.21)), 0, bob * 0.014 * Math.sin(t * 0.61 + 2.0));
    const cons = p.construction ?? (draw < 1 ? 1 : 0.4);
    // construction lines fade as the mind takes over (the frame around the brain stays faint)
    const consVis = cons * (1 - 0.4 * toMind);
    this.lines.set({ draw, glow: p.glow ?? 1, toMind, kindVis: [consVis, 1, 1, 1, 1, 1, consVis * (p.farConstruction ?? 1)], width: p.width, detail: (p.detail ?? 1) * (1 + 0.8 * toMind), mindShade: p.mindShade ?? MIND_LOOK.shade, pulse: p.pulse ?? MIND_LOOK.pulse, t });
    const li = (p.light ?? 1) * (p.glow ?? 1) * Math.min(1, draw * 1.6);
    this.lastLight = 900 * li * scale * scale;
    this.light.intensity = this.lastLight;
    this.light.position.copy(SHIP.brainCentre).multiplyScalar(toMind).add(new THREE.Vector3(0, 8 * (1 - toMind), 0));
  }

  /** a named point in world space (after the last update): 'bow', 'stem', 'stern', 'centre', 'mainTop', 'foreTop', 'mizzenTop', 'gunport' k, 'brain' */
  anchor(name: string, k = 0) {
    const local = name === 'gunport' ? this.gunports[((k % 10) + 10) % 10] : this.anchors[name] ?? this.anchors.centre;
    this.group.updateMatrixWorld(true);
    return this.hull.localToWorld(local.clone());
  }

  /** the light it casts, for custom shaders */
  lightInfo() {
    this.group.updateMatrixWorld(true);
    return { pos: this.light.getWorldPosition(new THREE.Vector3()), color: this.light.color.clone(), intensity: this.lastLight };
  }

  /** the PS.latticeCore halo into cin.glow (call once per frame from hud()) */
  drawGlow(cin: Cinema, amount = 1) {
    this.group.updateMatrixWorld(true);
    this.lines.drawGlow(cin, amount, { skipKinds: [K.cons, FAR] });
  }
}
