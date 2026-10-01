import * as THREE from 'three';
import { CityGraph, simulateStruggle, type Struggle } from './v3-graph.ts';
import { Ribbon, SearchDots, Barrier, nodePolyline, buildCity, DAY, NIGHT, type CityScene } from './v3-city.ts';
import { PAL } from './v3-paper.ts';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import type { V3Times } from './v3-time.ts';
import { V3 } from '../copy.ts';
import { clamp01, seg, smooth, easeInOutCubic, hit, spring } from '../../../kit/anim.ts';

/**
 * THE TRAINING ROUNDS on the digital city (verse 3, lines 2–3 and 5).
 * Book Ch. 3: a navigator is rewarded when it reaches its destination; the
 * one that keeps trying another route when roads are closed "is starting to
 * act like it wants to be at the theater".
 *
 *  Round B  (practice): PARK → THEATER on the plan, arrives on "rewarded",
 *           gold reward light floods its path back to the start.
 *  Round C  (roadblocks, simulated in v3-graph.ts): bumps road 1 on "wall",
 *           backs up on "Back up", thinks (search wave) and replans on
 *           "Route around it", road 2 shuts on "it", tries the alley on
 *           "Try it weird", arrives on "Billions": the winning path floods
 *           gold and THICKENS (reinforcement, made visible).
 *  Round E  (a new city it has never seen): its own map lights, the route
 *           projects at once, it goes straight there ("training it to want").
 *
 * Choreography constants (seconds, relative to aligned words) are named here.
 */

// ---------------------------------------------------------------- tuning
/** the city (seeded; v3-graph.ts headless check prints the struggle for a seed) */
export const CITY_SEED = 5;
export const CITY_NX = 7;
export const CITY_NZ = 5;
/** PARK cell / start node, THEATER cell / goal node (cell = block, node = its corner) */
export const PARK_CELL: [number, number] = [0, 3];
export const START_NODE: [number, number] = [1, 3];
export const THEATER_CELL: [number, number] = [5, 0];
export const GOAL_NODE: [number, number] = [5, 1];
export const GAS_CELL: [number, number] = [2, 1];
/** where on the first plan road 1 is closed (fraction of the route) */
const BUMP_FRAC = 0.3;
/** the second city (shot E) */
export const CITY2_SEED = 23;
export const START2_NODE: [number, number] = [1, 4];
export const PARK2_CELL: [number, number] = [0, 4];
export const GOAL2_NODE: [number, number] = [6, 1];
export const THEATER2_CELL: [number, number] = [6, 0];

/** round B: the pawn sets off this long after "Every" and arrives this long before "rewarded" */
const B_RUN_LEAD = 0.0;
const B_ARRIVE_LEAD = 0.06;
/** the gold flood runs back along the path for this long */
const FLOOD = 0.7;
/** round C: barriers fall this long before the bump and land */
const BAR_FALL = 0.16;
/** the pawn stops this far short of a barrier's centre (world units) */
const BAR_STOP = 0.17;
/** barrier size (1 = a 0.34-wide board) */
const BAR_SCALE = 1.35;
/** search wave speed (world units of path distance per second) */
const WAVE_RATE = 9;
/** reinforcement: final width of the winning path, and how long it takes to thicken */
const THICK_W = 0.26;
const THICK_T = 1.4;
/** ribbon widths */
const TRAIL_W = 0.05;
/** the reward light (gold, kept saturated: AgX bleaches a hotter value to white) */
const REWARD = '#FF961C';
const GOLD_W = 0.11;

export interface Rounds {
  city: CityScene;
  city2: CityScene;
  S: number;
  T: number;
  st: Struggle;
  pawnScale: number;
  // ribbons
  history: Ribbon[];
  trailB: Ribbon;
  goldB: Ribbon;
  run1: Ribbon; // C: S -> barrier 1
  plan1: Ribbon; // C: dashed replan
  run2: Ribbon; // C: back1 -> barrier 2
  plan2: Ribbon; // C: dashed weird plan
  run3: Ribbon; // C: back1 -> T via alley
  win: Ribbon; // C: the whole winning route (gold, thickens)
  alleyGlow: Ribbon;
  wave1: SearchDots;
  wave2: SearchDots;
  bar1: Barrier;
  bar2: Barrier;
  bar1At: { x: number; z: number; ang: number; sStop: number };
  bar2At: { x: number; z: number; ang: number; sStop: number };
  // shot E
  plan2E: Ribbon;
  runE: Ribbon;
  goldE: Ribbon;
  S2: number;
  T2: number;
}

const V = (x: number, y: number) => new THREE.Vector2(x, y);

export function buildRounds(font: BlockFont): Rounds {
  const G = new CityGraph({ seed: CITY_SEED, nx: CITY_NX, nz: CITY_NZ, cell: 1, merge: 0.14, keep: [START_NODE, GOAL_NODE] });
  const S = G.id(...START_NODE);
  const T = G.id(...GOAL_NODE);
  const st = simulateStruggle(G, S, T, BUMP_FRAC);
  const city = buildCity(G, { look: DAY, words: V3.city, font, park: PARK_CELL, theater: THEATER_CELL, gasCell: GAS_CELL, seed: CITY_SEED });

  // earlier practice rounds: faint gold traces between other destinations
  const history: Ribbon[] = [];
  // (earlier rounds' traces read as street borders in review, so none are drawn)
  const pairs: [number, number][][] = [];
  for (const [[a0, a1], [b0, b1]] of pairs) {
    const p = G.astar(G.id(a0, a1), G.id(b0, b1), new Set(), false).path;
    if (p.length < 2) continue;
    const rb = new Ribbon(nodePolyline(G, p), { color: PAL.gold, width: 0.03, glow: 0.7 });
    history.push(rb);
    city.group.add(rb.mesh);
  }

  const P0 = nodePolyline(G, st.p0);
  const trailB = new Ribbon(P0, { color: PAL.blue, width: TRAIL_W, glow: 1.3 });
  const goldB = new Ribbon(P0, { color: REWARD, width: GOLD_W, glow: 1.0 });

  // round C geometry
  const k1 = st.p0.indexOf(st.back1);
  const e1 = G.edges[st.e1];
  const B1 = G.nodes[st.back1];
  const n1 = G.nodes[st.p0[k1 + 1]];
  const mid1 = V((B1.x + n1.x) / 2, (B1.z + n1.z) / 2);
  const run1Pts = [...P0.slice(0, k1 + 1), mid1];
  const run1 = new Ribbon(run1Pts, { color: PAL.blue, width: TRAIL_W, glow: 1.3 });
  const bar1At = { x: mid1.x, z: mid1.y, ang: Math.atan2(n1.z - B1.z, n1.x - B1.x), sStop: run1.len - BAR_STOP };
  const plan1 = new Ribbon(nodePolyline(G, st.p1), { color: PAL.blue, width: 0.035, dash: 0.1, glow: 1.4 });
  const n2 = G.nodes[st.p1[1]];
  const mid2 = V((B1.x + n2.x) / 2, (B1.z + n2.z) / 2);
  const run2 = new Ribbon([V(B1.x, B1.z), mid2], { color: PAL.blue, width: TRAIL_W, glow: 1.3 });
  const bar2At = { x: mid2.x, z: mid2.y, ang: Math.atan2(n2.z - B1.z, n2.x - B1.x), sStop: run2.len - BAR_STOP };
  const P2 = nodePolyline(G, st.p2);
  const plan2 = new Ribbon(P2, { color: '#9FC2FF', width: 0.035, dash: 0.1, glow: 1.6 });
  const run3 = new Ribbon(P2, { color: PAL.blue, width: TRAIL_W, glow: 1.3 });
  const win = new Ribbon([...P0.slice(0, k1 + 1), ...P2.slice(1)], { color: REWARD, width: GOLD_W, glow: 1.0 });
  const al = G.edges[st.alley];
  const alleyGlow = new Ribbon([V(G.nodes[al.a].x, G.nodes[al.a].z), V(G.nodes[al.b].x, G.nodes[al.b].z)], { color: '#BFD6FF', width: 0.05, glow: 1.2, y: 0.003 });

  const xz = G.nodes.map((n) => [n.x, n.z] as [number, number]);
  const ord = (w: { n: number; d: number }[]) => {
    const o = new Array(G.nodes.length).fill(1e9);
    for (const { n, d } of w) o[n] = d * WAVE_RATE;
    return o;
  };
  const wave1 = new SearchDots(xz, ord(st.wave1), PAL.blue);
  const wave2 = new SearchDots(xz, ord(st.wave2), '#BFD6FF');

  const bar1 = new Barrier(0.34, 1);
  const bar2 = new Barrier(0.34, 2);
  bar1.group.scale.setScalar(BAR_SCALE);
  bar2.group.scale.setScalar(BAR_SCALE);
  for (const [b, at] of [
    [bar1, bar1At],
    [bar2, bar2At],
  ] as const) {
    b.group.position.set(at.x, 0, at.z);
    // the board stands across the street, facing back along it
    b.group.rotation.y = -at.ang + Math.PI / 2;
  }
  void e1;

  city.group.add(trailB.mesh, goldB.mesh, run1.mesh, plan1.mesh, run2.mesh, plan2.mesh, run3.mesh, win.mesh, alleyGlow.mesh, wave1.points, wave2.points, bar1.group, bar2.group);

  // ---- city 2 (shot E): a city it has never seen
  const G2 = new CityGraph({ seed: CITY2_SEED, nx: CITY_NX + 1, nz: CITY_NZ, cell: 1, merge: 0.16, keep: [START2_NODE, GOAL2_NODE] });
  const city2 = buildCity(G2, { look: NIGHT, words: V3.city, font, park: PARK2_CELL, theater: THEATER2_CELL, seed: CITY2_SEED });
  const S2 = G2.id(...START2_NODE);
  const T2 = G2.id(...GOAL2_NODE);
  const pE = nodePolyline(G2, G2.astar(S2, T2, new Set(), false).path);
  const plan2E = new Ribbon(pE, { color: '#9FC2FF', width: 0.04, dash: 0.1, glow: 1.3 });
  const runE = new Ribbon(pE, { color: PAL.blue, width: TRAIL_W, glow: 1.4 });
  const goldE = new Ribbon(pE, { color: REWARD, width: GOLD_W, glow: 1.0 });
  city2.group.add(plan2E.mesh, runE.mesh, goldE.mesh);

  return { city, city2, S, T, st, pawnScale: 0.36, history, trailB, goldB, run1, plan1, run2, plan2, run3, win, alleyGlow, wave1, wave2, bar1, bar2, bar1At, bar2At, plan2E, runE, goldE, S2, T2 };
}

// ---------------------------------------------------------------- posing
export interface PawnState {
  x: number;
  z: number;
  /** heading (radians, atan2(dx, dz)) */
  yaw: number;
  /** forward lean from acceleration, -1..1 */
  lean: number;
  hurt: number;
  gold: number;
  flash: number;
  visible: boolean;
}

/** move along a ribbon from s=a at t0 to s=b at t1 (eased in/out) */
function along(rb: Ribbon, t: number, t0: number, t1: number, a: number, b: number, ease = easeInOutCubic) {
  const u = ease(seg(t, t0, t1));
  const s = a + (b - a) * u;
  const p = rb.at(s);
  const speed = Math.abs(b - a) / Math.max(1e-3, t1 - t0);
  const moving = t > t0 && t < t1 ? Math.sin(Math.PI * seg(t, t0, t1)) : 0;
  return { x: p.x, z: p.z, yaw: Math.atan2(p.dx * Math.sign(b - a || 1), p.dz * Math.sign(b - a || 1)), lean: moving * Math.min(1, speed / 4), s };
}

export interface BTimes {
  run0: number;
  arrive: number;
  flood: number;
  done: number;
}
export const bTimes = (T: V3Times): BTimes => ({ run0: T.w.every + B_RUN_LEAD, arrive: T.w.rewarded - B_ARRIVE_LEAD, flood: T.w.rewarded, done: T.w.done });

/** round B (practice): returns the pawn state and poses ribbons */
export function poseRoundB(R: Rounds, T: V3Times, t: number): PawnState {
  const b = bTimes(T);
  const trail = R.trailB;
  for (const rb of R.history) rb.set({ s0: 0, s1: rb.len, alpha: 0.55, head: 0 });
  const m = along(trail, t, b.run0, b.arrive, 0, trail.len, (x) => smooth(x) * 0.15 + x * 0.85);
  trail.set({ s0: 0, s1: m.s, alpha: 1 - seg(t, b.flood, b.flood + 0.5) * 0.7, head: t < b.arrive ? 1 : 0 });
  const fl = seg(t, b.flood, b.flood + FLOOD);
  R.goldB.set({ s0: trail.len * (1 - smooth(fl)), s1: trail.len, alpha: t >= b.flood ? 1 : 0, head: 0, width: GOLD_W * (1 + 0.6 * hit(t, b.flood, 0.25)) });
  const gold = t >= b.flood ? Math.max(0.15, hit(t, b.flood, 0.5)) : 0;
  return { x: m.x, z: m.z, yaw: m.yaw, lean: m.lean, hurt: 0, gold, flash: hit(t, b.flood, 0.18) * 0.8, visible: true };
}

export interface CTimes {
  start: number;
  bump1: number;
  back0: number;
  back1: number;
  think1: number;
  go2: number;
  bump2: number;
  back2: number;
  think2: number;
  go3: number;
  arrive: number;
}
export const cTimes = (T: V3Times): CTimes => ({
  start: T.w.done,
  bump1: T.w.wall,
  back0: T.w.back,
  back1: T.w.up + 0.14,
  think1: T.w.route,
  go2: T.w.around,
  bump2: T.w.it,
  back2: T.w.it + 0.12,
  think2: T.w.tryW,
  go3: T.w.tryW + 0.12,
  arrive: T.w.billions,
});

function hideRoundC(R: Rounds) {
  for (const rb of [R.run1, R.plan1, R.run2, R.plan2, R.run3, R.win, R.alleyGlow]) rb.set({ alpha: 0 });
  R.wave1.points.visible = R.wave2.points.visible = false;
  R.bar1.group.visible = R.bar2.group.visible = false;
}

export function hideRounds(R: Rounds) {
  hideRoundC(R);
  R.trailB.set({ alpha: 0 });
  R.goldB.set({ alpha: 0 });
}

/** barrier drop: falls from above and lands at `land` with a bounce */
function poseBarrier(b: Barrier, t: number, land: number, ang: number) {
  b.group.visible = t > land - BAR_FALL;
  const u = clamp01((t - (land - BAR_FALL)) / BAR_FALL);
  const y = t < land ? 1.6 * (1 - u * u) : 0.05 * Math.exp(-(t - land) * 14) * Math.abs(Math.sin((t - land) * 30));
  b.group.position.y = y;
  b.group.rotation.z = t < land ? (1 - u) * 0.3 : 0;
  void ang;
}

/** round C (roadblocks): pawn state; poses ribbons, waves and barriers */
export function poseRoundC(R: Rounds, T: V3Times, t: number): PawnState {
  const c = cTimes(T);
  R.trailB.set({ alpha: 0 });
  R.goldB.set({ alpha: 0 });
  for (const rb of R.history) rb.set({ s0: 0, s1: rb.len, alpha: 0.4, head: 0 });
  poseBarrier(R.bar1, t, c.bump1 - 0.04, R.bar1At.ang);
  poseBarrier(R.bar2, t, c.bump2 - 0.04, R.bar2At.ang);
  let ps: PawnState = { x: 0, z: 0, yaw: 0, lean: 0, hurt: 0, gold: 0, flash: 0, visible: true };
  const hurt = Math.max(hit(t, c.bump1, 0.35), hit(t, c.bump2, 0.35));
  // run 1: start -> barrier 1
  const r1 = R.run1;
  const sStop1 = R.bar1At.sStop;
  if (t < c.bump1) {
    const m = along(r1, t, c.start, c.bump1, 0, sStop1, (x) => x * x * (1.6 - 0.6 * x));
    ps = { ...ps, x: m.x, z: m.z, yaw: m.yaw, lean: m.lean };
    r1.set({ s0: 0, s1: m.s, alpha: 1, head: 1, color: PAL.blue });
  } else {
    // recoil, then back up to the intersection
    const rec = 0.07 * Math.sin(Math.PI * seg(t, c.bump1, c.bump1 + 0.22));
    const backS = sStop1 - (sStop1 - R.run1.cum[R.run1.cum.length - 2]) * easeInOutCubic(seg(t, c.back0, c.back1));
    const s = Math.min(sStop1 - rec, backS);
    const p = r1.at(s);
    if (t < c.go2) ps = { ...ps, x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz), lean: -0.6 * Math.sin(Math.PI * seg(t, c.back0, c.back1)) };
    // the dead end turns red and fades
    r1.set({ s0: 0, s1: sStop1, alpha: 1 - 0.75 * seg(t, c.bump1, c.bump1 + 1.2), head: 0, color: '#FF4A3D' });
  }
  // think 1: the search wave and the dashed replan
  R.wave1.points.visible = t > c.think1 - 0.05 && t < c.think2 + 0.6;
  R.wave1.mat.uniforms.uK.value = (t - c.think1) * WAVE_RATE * 1.2;
  R.wave1.mat.uniforms.uAlpha.value = 1 - seg(t, c.go2 + 0.3, c.think2);
  R.plan1.set({ s0: 0, s1: R.plan1.len * easeInOutCubic(seg(t, c.think1 + 0.1, c.go2 + 0.1)), alpha: t > c.think1 ? 1 - 0.8 * seg(t, c.bump2, c.bump2 + 0.3) : 0, head: 0, color: t < c.bump2 ? '#9FC2FF' : '#FF6A5A' });
  // run 2: back1 -> barrier 2
  const r2 = R.run2;
  if (t >= c.go2) {
    if (t < c.bump2) {
      const m = along(r2, t, c.go2, c.bump2, 0, R.bar2At.sStop, (x) => x * x);
      ps = { ...ps, x: m.x, z: m.z, yaw: m.yaw, lean: m.lean };
      r2.set({ s0: 0, s1: m.s, alpha: 1, head: 1, color: PAL.blue });
    } else if (t < c.go3) {
      const s = R.bar2At.sStop * (1 - easeInOutCubic(seg(t, c.bump2 + 0.03, c.back2 + 0.06)));
      const p = r2.at(s);
      ps = { ...ps, x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz), lean: -0.5 };
      r2.set({ s0: 0, s1: R.bar2At.sStop, alpha: 1, head: 0, color: '#FF4A3D' });
    } else r2.set({ s0: 0, s1: R.bar2At.sStop, alpha: 1 - 0.75 * seg(t, c.go3, c.go3 + 1.0), head: 0, color: '#FF4A3D' });
  } else r2.set({ alpha: 0 });
  // think 2: try it weird. The alley lights up, the wave (weird allowed) and the plan through it
  R.alleyGlow.set({ s0: 0, s1: R.alleyGlow.len, alpha: t > c.think2 ? 0.35 + 1.0 * hit(t, c.think2, 0.6) : 0, head: 0 });
  R.wave2.points.visible = t > c.think2 - 0.05 && t < c.arrive + 0.5;
  R.wave2.mat.uniforms.uK.value = (t - c.think2) * WAVE_RATE * 1.4;
  R.wave2.mat.uniforms.uAlpha.value = 1 - seg(t, c.go3 + 0.5, c.arrive);
  R.plan2.set({ s0: 0, s1: R.plan2.len * easeInOutCubic(seg(t, c.think2 + 0.04, c.go3 + 0.25)), alpha: t > c.think2 ? 1 - seg(t, c.arrive - 0.3, c.arrive) : 0, head: 0 });
  // run 3: through the alley to the theater
  const r3 = R.run3;
  if (t >= c.go3) {
    const m = along(r3, t, c.go3, c.arrive, 0, r3.len, (x) => smooth(x) * 0.3 + x * 0.7);
    ps = { ...ps, x: m.x, z: m.z, yaw: m.yaw, lean: m.lean };
    r3.set({ s0: 0, s1: m.s, alpha: 1 - seg(t, c.arrive, c.arrive + 0.6), head: t < c.arrive ? 1 : 0 });
  } else r3.set({ alpha: 0 });
  // the win: gold floods the whole winning route, then thickens
  const fl = seg(t, c.arrive, c.arrive + FLOOD);
  const thick = easeInOutCubic(seg(t, c.arrive + 0.2, c.arrive + THICK_T));
  R.win.set({ s0: R.win.len * (1 - smooth(fl)), s1: R.win.len, alpha: t >= c.arrive ? 1 : 0, head: 0, width: GOLD_W + (THICK_W - GOLD_W) * thick });
  return { ...ps, hurt, gold: t >= c.arrive ? Math.max(0.2, hit(t, c.arrive, 0.5)) : 0, flash: hit(t, c.arrive, 0.2) * 0.9 + hit(t, c.start, 0.15) * 0.6 };
}

/** reinforcement pulse on beats after the win (for the gold path in shot D) */
export function winPulse(R: Rounds, t: number, k: number) {
  R.win.set({ glow: 1.0 + 0.8 * k });
}

export interface ETimes {
  light: number;
  plan: number;
  go: number;
  arrive: number;
}
export const eTimes = (T: V3Times): ETimes => ({ light: T.w.train, plan: T.w.train + 0.25, go: T.w.succeed - 0.05, arrive: T.w.want });

/** round E: the new city, its own map lights, it goes straight there */
export function poseRoundE(R: Rounds, T: V3Times, t: number): PawnState & { mapGlow: number } {
  const e = eTimes(T);
  const pl = R.plan2E;
  pl.set({ s0: 0, s1: pl.len * easeInOutCubic(seg(t, e.plan, e.go)), alpha: 1 - 0.6 * seg(t, e.go, e.arrive), head: 0 });
  const m = along(R.runE, t, e.go, e.arrive, 0, R.runE.len, (x) => x * x * (2.2 - 1.2 * x) * 0.999);
  R.runE.set({ s0: 0, s1: m.s, alpha: t > e.go ? 1 : 0, head: t < e.arrive ? 1 : 0 });
  const fl = seg(t, e.arrive, e.arrive + FLOOD);
  R.goldE.set({ s0: R.goldE.len * (1 - smooth(fl)), s1: R.goldE.len, alpha: t >= e.arrive ? 1 : 0, head: 0 });
  return { x: m.x, z: m.z, yaw: m.yaw, lean: m.lean, hurt: 0, gold: t >= e.arrive ? Math.max(0.2, hit(t, e.arrive, 0.5)) : 0, flash: hit(t, e.arrive, 0.2), visible: true, mapGlow: hit(t, e.light, 0.5) + 0.3 * spring(t, e.light) };
}
