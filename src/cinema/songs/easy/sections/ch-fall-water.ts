import * as THREE from 'three';
import { GLASS, GRAVITY, WATER_KEY, WATER_VOLUME, planar, poseAt, type GlassPose } from './ch-fall-physics.ts';
import { WATER_SIM } from './ch-fall-water.data.ts';

/**
 * THE WATER in the falling glass, on the same clock as the glass (σ: real seconds since it lands).
 *
 *  - In the glass: its level (a plane, at the angle the fluid simulation found, ch-fall-water.data.ts) holding the
 *    volume still inside. On the table it stays nearly level while the glass tips (it leans with the glass as the
 *    glass accelerates off the edge). In free fall it is weightless: the glass tumbles around it, and from about
 *    70° of tilt the glass's spin slings it out of the mouth.
 *  - The spill: the water leaves the mouth in parcels (one every 10 ms of the simulation), each with the speed it
 *    left at, then flies ballistically (it falls exactly as the glass does, so relative to the glass it drifts in a
 *    straight line). The parcels are drawn as one smooth surface: a sheet as wide as the lip it left, whose edges
 *    pull in (Taylor–Culick) until it is a round stream, which ripples and beads (Plateau–Rayleigh) into drops.
 *    Its edges shed droplets.
 *  - On the floor: a parcel that reaches the floor before the glass does splats into a thin spreading film.
 *
 * Units: 1 = 10 cm, real seconds. Physical constants of water are SI (converted where used). Edit map: ../EDIT.md.
 */

export const SPILL = {
  /** water: surface tension (N/m), density (kg/m³) */
  surfaceTension: 0.072,
  density: 1000,
  /** the share of the mouth's chord the water leaves across: the sheet's width as it leaves */
  widthShare: 0.8,
  /** the stream's starting ripple (a share of its radius) that Plateau–Rayleigh grows into beads; the bead chain
   * is drawn once the ripple reaches BEAD_AT */
  ripple0: 0.02,
  beadAt: 0.85,
  /** droplets shed by the sheet's edges as they pull in: size (units: 1.5–4 mm across), how fast they fly off
   * sideways (units/s: about the speed the edges pull in at) and the scatter in every direction (units/s) */
  dropR: [0.0075, 0.02] as [number, number],
  dropKick: [0.4, 1.6] as [number, number],
  dropScatter: 0.9,
  /** a splat on the floor: how thin it spreads (units), and the time (real s) it takes to reach most of its size */
  splatFilm: 0.0045,
  splatTau: 0.006,
};

/** a sheet is never wider than this x the radius of the stream it pulls into */
const SHEET_ASPECT = 2;

/** the parcels and droplets the shader takes (it is compiled with these) */
export const NPARCEL = 32;
export const NDROP = 30;
export const NSPLAT = 12;

if (WATER_SIM.key !== WATER_KEY)
  console.error('[easy fall] ch-fall-water.data.ts is stale: the glass, fill or friction changed since it was simulated. Run: npx tsx tools/dev/easy-fall-water.ts');

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const RIN = (y: number) => GLASS.rb + (GLASS.rt - GLASS.rb) * Math.min(1, Math.max(0, y / GLASS.h)) - GLASS.wall;
const hash = (n: number) => {
  const x = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return x - Math.floor(x);
};
const G = V3(0, -GRAVITY, 0);

// ---------------------------------------------------------------- the water in the glass
/** the share still in the glass and its surface's angle from the glass's axis (tip plane), at σ */
export function insideAt(sigma: number) {
  const T = WATER_SIM.inside;
  const u = (sigma - WATER_SIM.s0) / WATER_SIM.dt;
  if (u <= 0) return { share: T[0][0], psi: T[0][1] };
  const i = Math.min(T.length - 2, Math.floor(u));
  const f = Math.min(1, u - i);
  return { share: T[i][0] + (T[i + 1][0] - T[i][0]) * f, psi: T[i][1] + (T[i + 1][1] - T[i][1]) * f };
}

/** the water's volume in the cavity under a plane (n . p <= d, glass frame), up to the rim */
function volumeUnder(n: THREE.Vector3, d: number) {
  const nxz = Math.hypot(n.x, n.z);
  const N = 72;
  const y0 = GLASS.base;
  const dy = (GLASS.h - y0) / N;
  let v = 0;
  for (let i = 0; i < N; i++) {
    const y = y0 + (i + 0.5) * dy;
    const R = RIN(y);
    let A: number;
    if (nxz < 1e-6) A = n.y * y <= d ? Math.PI * R * R : 0;
    else {
      const c = Math.max(-R, Math.min(R, (d - n.y * y) / nxz));
      // the disc's part with x' <= c (x' along n's horizontal part)
      A = Math.PI * R * R - (R * R * Math.acos(c / R) - c * Math.sqrt(Math.max(0, R * R - c * c)));
    }
    v += A * dy;
  }
  return v;
}
/** the plane offset that holds volume V under normal n */
export function planeFor(n: THREE.Vector3, V: number) {
  let lo = -2;
  let hi = 2;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (volumeUnder(n, m) < V) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------- the spill
interface Parcel {
  /** when it left (σ), where (world) and how fast (world, units/s) */
  s: number;
  p: THREE.Vector3;
  v: THREE.Vector3;
  vol: number;
  /** the sheet's width axis (world: along the lip it left, fixed as it flies: water does not turn) and its width as it left (units) */
  axis: THREE.Vector3;
  w0: number;
  /** where across the mouth it left (the glass's x) */
  x: number;
  /** its own random phase (bead positions) */
  phase: number;
  /** when it reaches the floor (σ; Infinity if never before the shot ends) and where */
  hit: number;
}

/** the exit point (glass frame) across the mouth at σ, and whether water is leaving then */
function exitAt(sigma: number) {
  const E = WATER_SIM.exits;
  if (!E.length || sigma < E[0][0] - 0.005) return null;
  let i = 0;
  while (i < E.length - 1 && E[i + 1][0] <= sigma) i++;
  const a = E[i];
  const b = E[Math.min(E.length - 1, i + 1)];
  const f = b[0] > a[0] ? Math.min(1, Math.max(0, (sigma - a[0]) / (b[0] - a[0]))) : 0;
  return { x: a[1] + (b[1] - a[1]) * f, share: a[4] + (b[4] - a[4]) * f };
}

const parcelsCache = new Map<number, Parcel[]>();
/** the spill's parcels for a chorus (its twist and drift move the lip they leave from) */
export function parcelsFor(variant: number): Parcel[] {
  let P = parcelsCache.get(variant);
  if (P) return P;
  // (the simulation's bins carry particle noise: their place and speed are smoothed over neighbours, 1-2-1)
  const E = WATER_SIM.exits;
  const sm = (k: number, j: number) => {
    const a = E[Math.max(0, k - 1)][j];
    const c = E[Math.min(E.length - 1, k + 1)][j];
    return (a + 2 * E[k][j] + c) / 4;
  };
  P = E.map(([s, , , , share], k) => {
    const x = sm(k, 1);
    const vx = sm(k, 2);
    const vy = sm(k, 3);
    const pose = poseAt(s, variant);
    const a = planar(s).a;
    const p = V3(x, GLASS.h, 0).applyQuaternion(pose.q).add(pose.pos);
    // the simulation's velocity (falling frame, the tip plane) in the glass's own axes, then turned by its full pose
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const vl = V3(ca * vx - sa * vy, sa * vx + ca * vy, 0);
    const v = vl.applyQuaternion(pose.q).add(pose.v);
    const R = RIN(GLASS.h);
    const w0 = 2 * Math.sqrt(Math.max(0, R * R - x * x)) * SPILL.widthShare;
    const vol = share * WATER_VOLUME;
    const r = Math.cbrt((3 * vol) / (4 * Math.PI));
    // when its lowest part reaches the floor
    const A = 0.5 * GRAVITY;
    const B = -v.y;
    const C = -(p.y - r * 0.6);
    const hit = s + (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
    return { s, p, v, vol, axis: V3(0, 0, 1).applyQuaternion(pose.q), w0, x, phase: hash(k * 7.7 + 1.3) * Math.PI * 2, hit };
  });
  parcelsCache.set(variant, P);
  return P;
}

/** a parcel's centre at σ (ballistic) */
export function parcelAt(P: Parcel, sigma: number) {
  const d = sigma - P.s;
  return P.p.clone().addScaledVector(P.v, d).addScaledVector(G, 0.5 * d * d);
}

const SI = 0.1; // metres per unit
/** the half-thickness of a flat bar with round edges, half-width hw, holding this cross-section area */
function flatThickness(hw: number, area: number) {
  // 4 hw t - (4 - π) t² = area, the smaller root (t <= hw)
  const a = 4 - Math.PI;
  const disc = 16 * hw * hw - 4 * a * area;
  return disc > 0 ? Math.min(hw, (4 * hw - Math.sqrt(disc)) / (2 * a)) : hw;
}
/** Taylor–Culick: a sheet's free edge pulls in at sqrt(2σ/(ρ t)) (units/s), t its thickness (units) */
const tcSpeed = (t: number) => Math.sqrt((2 * SPILL.surfaceTension) / (SPILL.density * Math.max(1e-4, t) * SI)) / SI;
/** Plateau–Rayleigh: a stream of radius a (units) grows its fastest ripple at this rate (1/s), wavelength 9.02 a */
const prRate = (a: number) => 0.34 * Math.sqrt(SPILL.surfaceTension / (SPILL.density * (Math.max(1e-4, a) * SI) ** 3));

export interface SpillNode {
  /** world centre, round radius (the stream's, from its volume over its length) */
  c: THREE.Vector3;
  a: number;
  /** the section: half-width (along `axis`) and half-thickness (a sheet), the ripple (share of the radius), its wavelength */
  hw: number;
  ht: number;
  eps: number;
  lambda: number;
  axis: THREE.Vector3;
  phase: number;
  /** distance along the stream from its tip (for the ripple's phase) */
  arc: number;
}

export interface Spill {
  /** the stream, oldest end first; a node with a = 0 breaks the chain there */
  nodes: SpillNode[];
  /** droplets (world centre, radius) */
  drops: THREE.Vector4[];
  /** splats on the floor: x, z, radius, film thickness */
  splats: THREE.Vector4[];
  /** the water still in the glass (units³), and its surface in the glass's frame (n . p <= d) */
  vIn: number;
  n: THREE.Vector3;
  d: number;
  /** where the stream leaves the lip (glass frame), if water is leaving */
  lip: THREE.Vector3 | null;
}

/** the water at σ, for a glass at `pose` (its pose at the same σ) */
export function spillAt(sigma: number, variant: number, pose: GlassPose): Spill {
  const ins = insideAt(sigma);
  const vIn = ins.share * WATER_VOLUME;
  const n = V3(Math.sin(ins.psi), Math.cos(ins.psi), 0);
  const d = planeFor(n, vIn);
  const parcels = parcelsFor(variant);
  const out = parcels.filter((p) => p.s <= sigma);
  const ex = exitAt(sigma);
  const lip = ex && sigma <= WATER_SIM.exits[WATER_SIM.exits.length - 1][0] + 0.004 ? V3(ex.x, GLASS.h + 0.01, 0) : null;
  // the stream: parcels still in the air, then the lip (world)
  const pts: { c: THREE.Vector3; P: Parcel | null; air: boolean }[] = out.map((P) => ({ c: parcelAt(P, sigma), P, air: sigma < P.hit }));
  if (lip) pts.push({ c: lip.clone().applyQuaternion(pose.q).add(pose.pos), P: null, air: true });
  // its path smoothed between neighbours in the air (twice, 1-2-1; the lip and the tip stay put): surface tension
  // pulls a stream straight, and the simulation's parcels jitter
  for (let pass = 0; pass < 2; pass++) {
    const c0 = pts.map((q) => q.c.clone());
    for (let i = 1; i < pts.length - 1; i++) {
      if (!pts[i].air || !pts[i - 1].air || !pts[i + 1].air) continue;
      pts[i].c.copy(c0[i - 1]).addScaledVector(c0[i], 2).add(c0[i + 1]).multiplyScalar(0.25);
    }
  }
  const nodes: SpillNode[] = [];
  let arc = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i];
    if (!q.air) {
      nodes.push({ c: q.c, a: 0, hw: 0, ht: 0, eps: 0, lambda: 1, axis: V3(0, 0, 1), phase: 0, arc });
      continue;
    }
    const prev = i > 0 && pts[i - 1].air ? pts[i - 1].c : null;
    const next = i < pts.length - 1 && pts[i + 1].air ? pts[i + 1].c : null;
    const L = ((prev ? q.c.distanceTo(prev) : 0) + (next ? q.c.distanceTo(next) : 0)) / ((prev ? 1 : 0) + (next ? 1 : 0) || 1);
    if (prev) arc += q.c.distanceTo(prev);
    // its volume: the parcel's own, or (at the lip) what is leaving now
    const P = q.P;
    const vol = P ? P.vol : ((ex?.share ?? 0) * WATER_VOLUME) / 2;
    const blob = Math.cbrt((3 * vol) / (4 * Math.PI));
    const a = Math.min(blob, Math.sqrt(vol / Math.max(1e-4, L) / Math.PI));
    const age = P ? sigma - P.s : 0;
    const axis = P ? P.axis : V3(0, 0, 1).applyQuaternion(pose.q);
    // the sheet: as wide as the lip it left, its edges pulling in until it is round
    const w0 = P ? P.w0 : 2 * Math.sqrt(Math.max(0, RIN(GLASS.h) ** 2 - (ex?.x ?? 0) ** 2)) * SPILL.widthShare;
    const area = Math.PI * a * a;
    const t0 = area / Math.max(1e-4, w0);
    // (no wider than SHEET_ASPECT x its round radius: thinner than that, a sheet's edges pull in at once)
    const hw = Math.min(SHEET_ASPECT * a, Math.max(a, w0 / 2 - tcSpeed(t0) * age));
    // (a flat bar with round edges of this area: 4 hw ht - (4 - π) ht² = area)
    const ht = flatThickness(hw, area);
    // round from when its edges met: then it ripples
    const tRound = Math.max(0, (w0 / 2 - a) / tcSpeed(t0));
    const grow = age > tRound ? prRate(a) * (age - tRound) : 0;
    const eps = Math.min(1.3, SPILL.ripple0 * Math.exp(grow));
    nodes.push({ c: q.c, a, hw, ht, eps, lambda: 9.02 * a, axis, phase: P ? P.phase : 0, arc });
  }
  // the stream's radius, smoothed along it (1-2-1 over neighbours in the air): no lumps where parcels bunch
  const a0 = nodes.map((n) => n.a);
  for (let i = 0; i < nodes.length; i++) {
    if (!a0[i]) continue;
    const l = i > 0 && a0[i - 1] ? a0[i - 1] : a0[i];
    const r = i < nodes.length - 1 && a0[i + 1] ? a0[i + 1] : a0[i];
    const a = (l + 2 * a0[i] + r) / 4;
    const k = a / a0[i];
    nodes[i].a = a;
    nodes[i].hw = Math.max(a, nodes[i].hw * k);
    nodes[i].ht = flatThickness(nodes[i].hw, Math.PI * a * a);
    nodes[i].lambda = 9.02 * a;
  }
  // the stream's free tip is round: its sheet tapers into it
  const first = nodes.findIndex((n) => n.a > 0);
  if (first >= 0) {
    nodes[first].hw = nodes[first].a;
    nodes[first].ht = nodes[first].a;
  }
  // droplets: one shed from an edge of each sheet as its edges meet, flying off sideways
  const drops: THREE.Vector4[] = [];
  for (let k = 0; k < parcels.length && drops.length < NDROP; k++) {
    const P = parcels[k];
    const vol = P.vol;
    const blob = Math.cbrt((3 * vol) / (4 * Math.PI));
    const t0 = (Math.PI * blob * blob) / Math.max(1e-4, P.w0);
    const born = P.s + Math.max(0.004, (P.w0 / 2 - blob) / tcSpeed(t0)) * (0.4 + 1.2 * hash(k * 3.1));
    for (const side of [-1, 1]) {
      if (drops.length >= NDROP) break;
      if (hash(k * 5.3 + side) < 0.35) continue;
      const r = SPILL.dropR[0] + (SPILL.dropR[1] - SPILL.dropR[0]) * hash(k * 9.1 + side) ** 2;
      if (sigma < born) {
        drops.push(new THREE.Vector4(0, -100, 0, 0));
        continue;
      }
      // the sheet's edge: along its width
      const wAx = P.axis;
      const h = (j: number) => hash(k * 13.1 + side * 7.7 + j * 1.37);
      const c0 = parcelAt(P, born).addScaledVector(wAx, side * (P.w0 / 2) * (0.15 + 0.4 * h(1)));
      const kick = SPILL.dropKick[0] + (SPILL.dropKick[1] - SPILL.dropKick[0]) * h(2);
      const v = P.v
        .clone()
        .addScaledVector(wAx, side * kick)
        .add(V3(h(3) - 0.5, h(4) - 0.5, h(5) - 0.5).multiplyScalar(2 * SPILL.dropScatter));
      const dd = sigma - born;
      const c = c0.addScaledVector(v, dd).addScaledVector(G, 0.5 * dd * dd);
      // a droplet that reaches the floor is gone (into its splat)
      drops.push(c.y > r ? new THREE.Vector4(c.x, c.y, c.z, r * Math.min(1, dd / 0.004)) : new THREE.Vector4(0, -100, 0, 0));
    }
  }
  // splats: the parcels that reached the floor, each spreading into a thin film
  const splats: THREE.Vector4[] = [];
  for (const P of parcels) {
    if (sigma < P.hit || splats.length >= NSPLAT) continue;
    const at = parcelAt(P, P.hit);
    const Rmax = Math.sqrt(P.vol / (Math.PI * SPILL.splatFilm));
    const r = Rmax * (1 - Math.exp(-(sigma - P.hit) / SPILL.splatTau));
    const r0 = Math.cbrt((3 * P.vol) / (4 * Math.PI));
    splats.push(new THREE.Vector4(at.x, at.z, Math.max(r0 * 0.8, r), Math.max(SPILL.splatFilm, (P.vol / (Math.PI * Math.max(r0 * 0.8, r) ** 2)) * 0.9)));
  }
  return { nodes, drops, splats, vIn, n, d, lip };
}
