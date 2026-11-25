import * as THREE from 'three';
import { Pawns, pawnSeed, type PawnState } from '../../../heroes/gh-pawns.ts';
import { sq, type ChessGame } from '../../../heroes/gh-chess.ts';
import type { CT } from './ch-times.ts';

/**
 * THE AGENTS ON THE BOARD (builder B, ch2 + ch3): builder C's glowing pawns
 * (heroes/gh-pawns.ts) as a crowd of small pieces on the AI's side of the
 * board, playing the hook's four moves with it:
 *   guards the queen  a ring of agents runs to the queen's new square
 *   sets the trap     an arc of agents closes round the cream king's corner
 *   finds the gap     a stream follows the rook up the d-file through the gap
 *   takes the game    a surge of light ripples out from the toppled king
 * then in the vault they rush the far wall and, on "hard", pour out through
 * the breach (the v1 breakout, replayed as chess). Pure functions of time.
 */

/** small pieces: this many units tall (the board's pawns are 0.64) */
export const AGENT_SCALE = 0.27;
const SPACING = 0.31;
/** how many agents run each errand */
const RING = 12;
const ARC = 16;
const STREAM = 40;
/** run speed (units/s) and the per-agent start stagger (s) */
const RUN = 7.5;
const STAGGER = 0.022;
/** arrival: how long one agent's fall takes (s) and how high it starts (units). Round 3: 0.32 -> 0.5 s, so a streak
 * crosses the frame over a dozen frames (at 0.32 the ones near the lens crossed in one or two and strobed white:
 * review-c, 62.1 and 166.5, a one-frame white-out in 9:16 at 62.12) */
export const ARRIVE_FALL = 0.5;
const ARRIVE_H = 7;
/** the falling comet's tail: the distance it covers in this many seconds (must exceed shutter / fps ≈ 0.01–0.015 s) */
const ARRIVE_TRAIL = 0.05;
/** a falling streak's glow and heat, and its landing glint (round 3: 2.6 / 0.6 / 1.8 lit the near streaks white) */
const ARRIVE_GLOW = 1.3;
const ARRIVE_HOT = 0.25;
const ARRIVE_LAND_GLOW = 1.0;
/** streaks dim toward the lens: dark within ARRIVE_NEAR[0] units of the camera, full beyond ARRIVE_NEAR[1] (a
 * defocused streak beside the lens filled a quarter of the frame for one frame) */
const ARRIVE_NEAR = [2.0, 5.0] as const;
/** agents landing within ARRIVE_SKIP units (across the board) of the arrival shot's lens are on their squares before
 *  the shot fades up, so no fall passes right in front of the lens (round 3: dimmed, they still crossed the 9:16 frame
 *  as a frame-high dark smear for two frames at 62.1) */
const ARRIVE_SKIP = 3.0;
/** an agent's centre stays this far (units) from a big piece's centre: its base plus the agent's (sweep 7) */
const PIECE_CLEAR = 0.42;
/** and this far beyond a toppled piece's body (its radius + the agent's), all along it as it lies on the board (sweep 7,
 *  pass 3: the rush ran through the mated cream king lying on g8-g6 in ch2, 41 px at 83.0) */
const BODY_CLEAR = 0.04;
/** the crowd's home rows run from HOME_Z0 (nearest the far wall) to HOME_Z1 (see the constructor) */
const HOME_Z0 = 0.95;
const HOME_Z1 = 3.85;
/** the rush to the far wall keeps the formation: lanes at home x times RUSH_SPREAD, rows pressed to RUSH_PRESS of
 *  their spacing, the rows leaving in turn over RUSH_ROWS s (nearest the wall first) */
const RUSH_SPREAD = 0.96;
const RUSH_PRESS = 0.76;
const RUSH_ROWS = 0.35;
/** the far-wall breach: where it opens (x) and how far the agents fan out beyond it */
export const BREACH_X = 0.3;

/** 0 near the lens, 1 from ARRIVE_NEAR[1] out (no eye: 1) */
function nearFade(eye: THREE.Vector3 | undefined, x: number, y: number, z: number) {
  if (!eye) return 1;
  const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  return smooth(seg(d, ARRIVE_NEAR[0], ARRIVE_NEAR[1]));
}

interface Agent {
  home: THREE.Vector2;
  group: 'ring' | 'arc' | 'stream' | 'rest';
  order: number;
  target: THREE.Vector2;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const xz = (v: THREE.Vector3) => V2(v.x, v.z);

export class Swarm {
  readonly pawns: Pawns;
  readonly agents: Agent[] = [];
  constructor(occupied: string[], extraClear: THREE.Vector2[] = []) {
    // home slots: a dense crowd over the AI's three ranks, clear of the big pieces
    const homes: THREE.Vector2[] = [];
    const blocked = [...occupied.map((s) => xz(sq(s))), ...extraClear];
    for (let z = HOME_Z1; z > HOME_Z0; z -= SPACING * 0.87)
      for (let x = -3.85; x < 3.9; x += SPACING) {
        const row = Math.round((HOME_Z1 - z) / (SPACING * 0.87));
        const p = V2(x + (row % 2 ? SPACING / 2 : 0) + (pawnSeed(homes.length, 1) - 0.5) * 0.05, z + (pawnSeed(homes.length, 2) - 0.5) * 0.05);
        if (p.x > 3.9) continue;
        if (blocked.some((b) => b.distanceTo(p) < 0.42)) continue;
        homes.push(p);
      }
    // errands go to the agents nearest their destination
    const take = (n: number, near: THREE.Vector2) => {
      const free = homes.map((h, i) => ({ h, i })).filter(({ i }) => !this.agents[i]);
      free.sort((a, b) => a.h.distanceTo(near) - b.h.distanceTo(near));
      return free.slice(0, n).map(({ i }) => i);
    };
    const ring = take(RING, xz(sq('h4')));
    ring.forEach((i, k) => {
      const a = (k / RING) * Math.PI * 2;
      this.agents[i] = { home: homes[i], group: 'ring', order: k, target: xz(sq('h4')).add(V2(Math.cos(a), Math.sin(a)).multiplyScalar(0.55)) };
    });
    const arc = take(ARC, V2(2.5, 1.5));
    const corner = V2(3.5, -3.5);
    arc.forEach((i, k) => {
      // a quarter circle fencing the cream king's corner, from the e-file round to the h-file
      const a = 0.12 + (Math.PI / 2 - 0.2) * (k / (ARC - 1));
      this.agents[i] = { home: homes[i], group: 'arc', order: k, target: corner.clone().add(V2(-Math.cos(a), Math.sin(a)).multiplyScalar(2.35)) };
    });
    const stream = take(STREAM, xz(sq('d2')));
    stream.forEach((i, k) => {
      // they fan out over the queen's side of the far ranks once through the gap
      const col = k % 8;
      const row = Math.floor(k / 8);
      this.agents[i] = { home: homes[i], group: 'stream', order: k, target: V2(-3.75 + col * 0.42 + (row % 2) * 0.2, -1.9 - row * 0.34) };
    });
    homes.forEach((h, i) => {
      if (!this.agents[i]) this.agents[i] = { home: h, group: 'rest', order: i, target: h.clone() };
    });
    this.pawns = new Pawns({ count: this.agents.length, beams: false, pools: true, radial: 20 });
    this.pawns.look.poolAmt = 0.14;
    this.pawns.look.poolSize = 0.9;
    this.pawns.look.brightness = 1.6;
  }
  get count() {
    return this.agents.length;
  }
  /**
   * pose every agent for time t. pieces: the big pieces' current board
   * positions (agents step aside); breach: the far wall bursts at this time.
   */
  /**
   * arrive: the agents come in from the open web (verse 1 ends with them out
   * there as comets): each drops onto the board as a streak of light and lands
   * on its square, staggered over [t0, t0 + dur].
   * lane: no agent stands inside this rectangle of the board (x0..x1, z0..z1): the crowd leaves room for type that
   * stands among it (chorus.ts SLAM_LANE_P). Switch it with a cut, never inside a shot.
   */
  pose(t: number, T: CT, game: ChessGame, o: { breach: number; rush: number; jolts: number[]; hide?: number; arrive?: { t0: number; dur: number; eye?: THREE.Vector3 }; lane?: { x0: number; x1: number; z0: number; z1: number } }) {
    const queenNow = (tt: number) => xz(game.posOf('d4', tt));
    const kingPos = xz(sq('g8'));
    const farZ = -4.5;
    // the big pieces where they stand (or lie) now; captured ones flying off the board don't count
    const big = [...game.pieces.keys()].map((id) => game.footprint(id, t)).filter((f) => f.visible && f.lift < 0.4);
    this.pawns.pose(t, (i: number, s: PawnState) => {
      const A = this.agents[i];
      if (!A) return false;
      const sd = pawnSeed(i, 5);
      let p = A.home.clone();
      let face = V2(0, -1);
      let moving = 0;
      const run = (from: THREE.Vector2, to: THREE.Vector2, t0: number) => {
        const d = from.distanceTo(to);
        const u = seg(t, t0, t0 + Math.max(0.12, d / RUN));
        if (u > 0 && u < 1) moving = 1;
        return { p: from.clone().lerp(to, smooth(u)), u };
      };
      // ---- the four moves
      if (A.group === 'ring') {
        const r = run(A.home, A.target, T.guards + A.order * STAGGER);
        p = r.p;
        // they escort the queen: once she leaves h4 for h7 they close in round her new square
        if (t > T.takes) {
          const q = queenNow(t);
          const a = (A.order / RING) * Math.PI * 2;
          const tgt = q.clone().add(V2(Math.cos(a), Math.sin(a)).multiplyScalar(0.55));
          p = p.clone().lerp(tgt, smooth(seg(t, T.takes, T.game + 0.15)));
        }
      } else if (A.group === 'arc') {
        p = run(A.home, A.target, T.sets + A.order * STAGGER).p;
      } else if (A.group === 'stream') {
        // up the d-file behind the rook, through the gap at d6, then fan out
        const t0 = T.finds + 0.12 + A.order * 0.035;
        const d3 = V2(-0.5, 1.6);
        const d7 = V2(-0.5, -2.5);
        const L1 = A.home.distanceTo(d3);
        const L2 = d3.distanceTo(d7);
        const L3 = d7.distanceTo(A.target);
        const L = L1 + L2 + L3;
        const dist = clamp01((t - t0) * RUN * 1.25 / L) * L;
        if (dist > 0 && dist < L) moving = 1;
        if (dist <= L1) p = A.home.clone().lerp(d3, dist / L1);
        else if (dist <= L1 + L2) p = d3.clone().lerp(d7, (dist - L1) / L2);
        else p = d7.clone().lerp(A.target, Math.min(1, (dist - L1 - L2) / Math.max(0.001, L3)));
        s.stream = moving * 0.35;
      }
      // ---- the vault: everyone rushes the far wall, then pours out through the breach
      if (o.rush > 0) {
        // sweep 7: the crowd keeps its formation as it runs (its home grid moved to the wall and pressed shallower,
        // the rows nearest the wall leaving first), so no agent runs through another; r3 sent each to a random spot
        // over the same strip, through its neighbours and into the big pieces on the back ranks
        const lane = A.home.x * RUSH_SPREAD;
        const depth = farZ + 0.15 + (A.home.y - HOME_Z0) * RUSH_PRESS;
        const wallSpot = V2(lane, depth);
        const r0 = o.rush + ((A.home.y - HOME_Z0) / (HOME_Z1 - HOME_Z0)) * RUSH_ROWS + sd * 0.02;
        const r = smooth(seg(t, r0, r0 + 0.8));
        if (r > 0 && r < 1) moving = 1;
        p = p.clone().lerp(wallSpot, r);
        if (t > o.breach) {
          // through the hole: nearest first, stretched into light, fanning into the dark
          const dist = Math.abs(lane - BREACH_X) + (depth - farZ);
          const go = t - o.breach - dist * 0.07;
          if (go > 0) {
            const funnel = V2(BREACH_X + (lane - BREACH_X) * 0.25, farZ - 0.4);
            const out = V2(BREACH_X + (lane - BREACH_X) * 2.2 + (pawnSeed(i, 9) - 0.5) * 6, farZ - 14);
            const a = smooth(clamp01(go / 0.3));
            const b = clamp01((go - 0.2) / 1.0);
            p = p.clone().lerp(funnel, a).lerp(out, b * b * 0.9 + b * 0.1);
            s.stream = clamp01(go * 3) * (1 - 0.4 * b);
            s.glow += 1.2 * s.stream;
            s.stretch = 1 + 1.4 * s.stream;
            s.sx = 0;
            s.sz = -1;
            moving = 1;
          }
        }
      }
      // facing: toward where they're going while moving, else toward the queen (attention)
      const q = queenNow(t);
      const look = moving ? (A.group === 'stream' && t < T.gap + 0.8 ? V2(0, -1) : V2(0, -1)) : q.clone().sub(p);
      if (o.rush > 0 && t > o.rush) face = V2(0, -1);
      else face = look.lengthSq() > 1e-4 ? look.normalize() : face;
      // never inside a big piece: an agent that would stand in one's footprint steps round its edge (a toppled piece's
      // footprint is its foot plus its body lying along the board: the nearest point on that segment)
      for (const b of big) {
        const ux = Math.sin(b.dir);
        const uz = Math.cos(b.dir);
        const along = b.reach > 0 ? Math.min(b.reach, Math.max(0, (p.x - b.x) * ux + (p.y - b.z) * uz)) : 0;
        const cx = b.x + ux * along;
        const cz = b.z + uz * along;
        // the clearance: the foot's near its centre, the body's (thinner) further along
        const clear = along < b.foot ? PIECE_CLEAR : b.body + BODY_CLEAR + AGENT_SCALE * 0.3;
        const dx = p.x - cx;
        const dz = p.y - cz;
        const d = Math.hypot(dx, dz);
        if (d < clear) {
          const k = d > 1e-4 ? clear / d : 0;
          p = d > 1e-4 ? V2(cx + dx * k, cz + dz * k) : V2(cx - uz * clear, cz + ux * clear);
        }
      }
      if (o.lane && p.x > o.lane.x0 && p.x < o.lane.x1 && p.y > o.lane.z0 && p.y < o.lane.z1) return false;
      s.x = p.x;
      s.z = p.y;
      s.y = 0;
      s.yaw = Math.atan2(face.x, face.y);
      s.scale = AGENT_SCALE;
      // gait and life
      const beat = 60 / 85.5;
      const ph = (t / (beat / 2) + sd) % 1;
      s.hop = moving ? Math.sin(Math.PI * ph) * 0.07 : 0.008 * Math.sin(t * 3 + sd * 6.28);
      s.tilt = moving ? 0.25 : 0;
      // the slams make them jump; the mate sends a ripple of light out from the king
      for (const j of o.jolts) if (t > j) s.hop += 0.12 * Math.exp(-(t - j) / 0.1) * (0.6 + 0.4 * sd);
      const rip = t > T.game ? Math.exp(-Math.abs(t - T.game - 0.12 - p.distanceTo(kingPos) * 0.06) / 0.08) : 0;
      // agents on an errand burn brighter than the waiting crowd
      const errand = A.group !== 'rest' && t > T.guards - 0.1 && t < T.l4end ? 1 : 0;
      s.glow = 0.6 + 1.6 * rip + 0.4 * moving + 1.4 * errand;
      s.hot = 0.5 * rip + 0.4 * errand;
      // arriving from the open web: a falling streak of light that lands on its square
      const eye = o.arrive?.eye;
      if (o.arrive && !(eye && Math.hypot(s.x - eye.x, s.z - eye.z) < ARRIVE_SKIP)) {
        const order = (pawnSeed(i, 11) * 0.7 + (3.9 - A.home.y) / 3.2 * 0.3);
        const land = o.arrive.t0 + ARRIVE_FALL + order * o.arrive.dur;
        if (t < land - ARRIVE_FALL) return false;
        if (t < land) {
          const u = (t - (land - ARRIVE_FALL)) / ARRIVE_FALL;
          // a comet, not a stack of copies: the tail is as long as the distance fallen in
          // ARRIVE_TRAIL seconds (always longer than one shutter's travel), so every
          // sub-frame copy overlaps the next into one continuous streak
          const speed = (2 * u * ARRIVE_H) / ARRIVE_FALL;
          const tail = speed * ARRIVE_TRAIL;
          const k = 1 + tail / AGENT_SCALE;
          s.stream = 1;
          s.stretch = k;
          s.thin = 1 / (1 + 0.12 * (k - 1));
          s.sx = 0;
          s.sy = 1;
          s.sz = 0;
          // the stretch is about the pawn's centre: lift by half the extra length so the
          // streak's head is where the pawn is and the tail trails above it
          s.hop = (1 - u * u) * ARRIVE_H + 0.5 * (k - 1) * AGENT_SCALE;
          const nf = nearFade(eye, s.x, s.hop, s.z);
          s.glow = ARRIVE_GLOW * nf;
          s.hot = ARRIVE_HOT * nf;
        } else {
          const k = t - land;
          const nf = nearFade(eye, s.x, s.hop, s.z);
          s.hop += Math.max(0, Math.sin(k * 24) * Math.exp(-k * 10)) * 0.05;
          s.glow += ARRIVE_LAND_GLOW * nf * Math.exp(-k / 0.18);
          s.hot = Math.max(s.hot, ARRIVE_HOT * nf * Math.exp(-k / 0.18));
        }
      }
      // gone into the dark beyond the wall
      if (p.y < -12) return false;
      if (o.hide !== undefined && t > o.hide) return false;
      return true;
    });
  }
}
