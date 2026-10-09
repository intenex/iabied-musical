import * as THREE from 'three';
import { SWING, type StageState } from '../../../show/stage/blocking.ts';
import { DOOR, KITCHEN, WINDOW, type XYZ } from './set-layout.ts';

/**
 * THE OPENINGS PEOPLE OPERATE: the front door, the window's casement and the
 * freezer door. Pure data and pure functions (no scene), shared by the set
 * (which swings the leaves), the cast (whose reach pose finds the handle) and
 * the interaction QA (render/toy-qa.ts, ./qa.ts).
 *
 *   openness(state, 'door')            0 shut … 1 open at state.t: eased over the opening's swing from the
 *                                      PropState's `since` (the moment the hand is on the handle); 'ajar' is
 *                                      OPENINGS.door.ajar, 'half' OPENINGS.door.half (valueOpen); a pushed-shut
 *                                      door rides its closer (closerRun)
 *   handleWorld('door', u, side?)      the handle's grip point at openness u, world: { pos, out, axis, grip }
 *                                      side 'in' is the room side (default), 'out' the landing side (door only)
 *   leafMatrix('door', u)              the leaf's pivot frame (world), as the set poses it
 *   OPENINGS[name]                     pivot, leaf box, handle, swing time, how far it opens
 *   OPERATE[name]                      where the operator stands (a MARK_POS mark), which hand, and the
 *                                      openness at which the hand lets go and the leaf carries on
 *
 * ── Who stands where ──────────────────────────────────────────────────
 *   door     opens INTO the room, hinged on its back (-z) edge: from the landing it swings away from
 *            whoever comes in; from inside you pull it, standing on the latch (+z) side, clear of its swing
 *            (`door-handle`, left hand). The `door` mark (just inside) is in the full swing: fine once it's
 *            open, and clear of the leaf when it's ajar (25°), but NOT when it's half open (50°: `open door half`, 10's
 *            wary look out at the porch, the leaf 5 cm off it). An open, half or ajar door is shut with a PUSH on its
 *            room face (a hand, or June's hip with the box): the overhead closer takes it home over 1.5 s.
 *            Holding it wide open for someone: stand at `door-hold`, just beyond the open leaf's free edge and
 *            outside its swing; let go and the closer swings it shut away from you.
 *   window   the lower middle casement opens OUTWARD (away from you), hinged on its left edge; the handle is
 *            on its right edge. Stand at `window-handle` (in front of the radiator, right of the middle), left hand.
 *   freezer  the top door of the corner fridge, hinged on the right, swings toward the room at head height
 *            (a push swings it shut on its seal in 0.8 s);
 *            stand left of the fridge at `freezer-handle` (clear of the swing), right hand, then step in
 *            to the `freezer` mark once it's open.
 *
 * Handles are the set's own (set-room.ts, set-kitchen.ts build their pivots from OPENINGS, so the two
 * never drift apart). Grip frames are in the cast's hand-space axes (+Z toward the fingertips, +Y the back
 * of the hand, +X the thumb side of a right hand), like the props' grips in set-props.ts.
 */

export type Opening = 'door' | 'window' | 'freezer';
export const OPENING_NAMES: Opening[] = ['door', 'window', 'freezer'];

export interface OpeningSpec {
  /** the hinge pivot (world, floor level): the leaf's local frame origin */
  pivot: XYZ;
  /** pivot rotation.y = sign × openAngle × openness */
  sign: 1 | -1;
  /** fully open angle (rad) */
  openAngle: number;
  /** a full swing, shut to open, by the handle (s): the Blocking's SWING, so the set and the staging agree */
  swing: number;
  /**
   * shutting it: 'hand' (pulled or pushed shut by the handle over `swing`), or 'push' (one push at `since`, then
   * the leaf carries itself shut over `close` s: the front door on its overhead closer, the freezer on its seal)
   */
  shut: 'hand' | 'push';
  close: number;
  /** openness of the 'ajar' value (the front door: the leaf clear of the `door` mark, its room face in reach) */
  ajar?: number;
  /** openness of the 'half' value (`open door half`: the front door half open, for a talk through the gap) */
  half?: number;
  /** the leaf as a box in pivot space: [min, max] */
  leaf: [XYZ, XYZ];
  /** handles in pivot space: the grip point, the outward normal of its face, the bar's long axis */
  handles: Partial<Record<'in' | 'out', { pos: XYZ; out: XYZ; axis: XYZ }>>;
}

const W = WINDOW.sash;
const F = KITCHEN.fridge;
const FREEZER_DOOR_T = 0.05;
const FREEZER_W = F.x1 - F.x0;
const FREEZER_H0 = F.freezerY + 0.004;
const SASH_W = W.x1 - W.x0 - 0.036;
const SASH_Y0 = W.y0 + WINDOW.frame;
const SASH_Y1 = W.y1 - 0.016;

export const OPENINGS: Record<Opening, OpeningSpec> = {
  door: {
    pivot: [DOOR.hinge[0] + 0.012, 0, DOOR.hinge[1] + 0.008],
    sign: -1,
    openAngle: DOOR.openAngle,
    swing: SWING,
    shut: 'push',
    close: 1.5,
    // 25°: the leaf stands 24 cm off the `door` mark (a body clears it), its latch edge and lever within reach of
    // both `door` and `door-handle`, and from the master the landing shows through the gap
    ajar: 0.25,
    // about 65°: 10's half-open door at 2:51 a.m., wide enough for an inside camera to see Okafor on the porch past
    // Felix (at 25° the 0.4 m gap at the jamb was all, and Felix at `door-handle` stood in it; at 50° his head still
    // filled a third of Okafor's singles). Not for the `door` mark: the leaf passes it (00 and 01 keep 'ajar'). From
    // `door-handle` the lever is out of reach, so his hand holds the leaf's free edge (perform.ts EDGE_HOLD)
    half: 0.62,
    leaf: [
      [0, 0.006, 0],
      [DOOR.leafThick, DOOR.height - 0.006, DOOR.leafW],
    ],
    handles: {
      // the lever on each face, gripped near its free end (set-room.ts builds the levers at w - 0.115, 0.13 long)
      in: { pos: [-0.03, 1.0, DOOR.leafW - 0.13], out: [-1, 0, 0], axis: [0, 0, 1] },
      out: { pos: [DOOR.leafThick + 0.03, 1.0, DOOR.leafW - 0.13], out: [1, 0, 0], axis: [0, 0, 1] },
    },
  },
  window: {
    pivot: [W.x0 + 0.018, 0, WINDOW.glassZ - 0.012],
    sign: 1,
    openAngle: W.openAngle,
    swing: SWING,
    shut: 'hand',
    close: SWING,
    leaf: [
      [0, SASH_Y0, -0.022],
      [SASH_W, SASH_Y1, 0.022],
    ],
    handles: {
      // the little handle on the casement's free (right) edge, inside
      in: { pos: [SASH_W - 0.032 - 0.004, (SASH_Y0 + SASH_Y1) / 2, 0.036], out: [0, 0, 1], axis: [0, 1, 0] },
    },
  },
  freezer: {
    pivot: [F.x1 - 0.005, 0, F.z1 - FREEZER_DOOR_T],
    sign: 1,
    // 45°: someone eating out of the freezer doesn't swing it wide. Its bar is 0.45 m from `freezer-handle` (a
    // bent-arm push from the mark the engine opens from, no lunge; 0.57 m at 57°, 0.87 m at 86° along the right
    // wall); the free edge stands 0.45 m out from the fridge front, the lit liner still in the wide
    openAngle: Math.PI / 4,
    swing: SWING,
    shut: 'push',
    close: 0.8,
    leaf: [
      [-FREEZER_W + 0.005, FREEZER_H0, 0],
      [0, F.h - 0.005, FREEZER_DOOR_T],
    ],
    handles: {
      // the brass bar near the free (left) edge, low on the door (1.42 m: the cast reach up to it; set-kitchen builds
      // the bar round this point)
      in: { pos: [-FREEZER_W + 0.055, FREEZER_H0 + 0.12, FREEZER_DOOR_T + 0.021], out: [0, 0, 1], axis: [0, 1, 0] },
    },
  },
};

/**
 * the front door's overhead closer: the arm's spindle on the leaf (pivot space), the shoe on the head casing
 * (world), and the two links' lengths (m)
 */
export const DOOR_CLOSER = { spindle: [-0.062, 1.985, 0.12] as XYZ, shoe: [DOOR.wallX - 0.034, 2.07, -0.6] as XYZ, l1: 0.31, l2: 0.33 };

/** the closer's arm at openness u: spindle, elbow and shoe (world); the elbow folds into the room (-x) */
export function closerArm(u: number) {
  const C = DOOR_CLOSER;
  const S = new THREE.Vector3(...C.spindle).applyMatrix4(leafMatrix('door', u));
  const P = new THREE.Vector3(...C.shoe);
  const dx = P.x - S.x, dz = P.z - S.z;
  const d = Math.max(1e-4, Math.hypot(dx, dz));
  // where along S→P the elbow sits, and how far out (law of cosines in the floor plane)
  const a = (C.l1 * C.l1 - C.l2 * C.l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, C.l1 * C.l1 - a * a));
  let px = -dz / d, pz = dx / d;
  if (px > 0) {
    px = -px;
    pz = -pz;
  }
  const E = new THREE.Vector3(S.x + (dx / d) * Math.min(a, d) + px * h, (S.y + P.y) / 2 + 0.01, S.z + (dz / d) * Math.min(a, d) + pz * h);
  return { S, E, P };
}

/** where the operator stands (MARK_POS marks, set-layout.ts), the hand on the handle, and when it lets go */
export const OPERATE: Record<Opening, { mark: string; hand: 'L' | 'R'; release: number }> = {
  door: { mark: 'door-handle', hand: 'L', release: 0.4 },
  window: { mark: 'window-handle', hand: 'L', release: 0.55 },
  freezer: { mark: 'freezer-handle', hand: 'R', release: 0.45 },
};

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);

/** a PropState value's openness: closed 0, open 1, ajar and half the opening's shares (the set, the cast and the QA) */
export function valueOpen(name: Opening, v: unknown): number {
  if (v === 'open') return 1;
  if (v === 'ajar') return OPENINGS[name].ajar ?? 0.3;
  if (v === 'half') return OPENINGS[name].half ?? 0.5;
  return 0;
}

/**
 * the overhead closer's run: from the push to the latch (k = 0..1 of the close time). The push sets it going, the
 * closer carries it at a steady pace, checks it in the last stretch and snaps the latch home.
 */
export function closerRun(k: number): number {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const a = 0.82;
  if (k < a) {
    const u = k / a;
    // a quick start (the push), then an even swing
    return 0.9 * (u < 0.25 ? (u / 0.25) ** 2 * 0.18 : 0.18 + ((u - 0.25) / 0.75) * 0.82);
  }
  // the check, then the latch
  const u = (k - a) / (1 - a);
  return 0.9 + 0.1 * (u < 0.7 ? 0.4 * (u / 0.7) : 0.4 + 0.6 * ((u - 0.7) / 0.3) ** 2);
}

/**
 * 0 shut … 1 open at state.t. Opening (and any change by hand) eases over the swing from the PropState's `since`
 * (the Blocking sets it to when the hand is on the handle); shutting a 'push' opening runs the closer from the
 * push. An opening that has never changed rests where its value says.
 */
export function openness(state: StageState, name: Opening): number {
  const p = state.props[name];
  if (!p) return 0;
  const spec = OPENINGS[name];
  const now = valueOpen(name, p.value);
  const prev = p.prev === undefined ? now : valueOpen(name, p.prev);
  if (p.since < -1e8) return now;
  const dt = state.t - p.since;
  if (now < prev && spec.shut === 'push') return prev + (now - prev) * closerRun(dt / spec.close);
  // a full swing takes `swing`; a part swing (to or from ajar) takes its share, but never less than half
  const span = Math.max(0.5, Math.abs(now - prev)) * spec.swing;
  const u = clamp01(dt / span);
  return prev + (now - prev) * smooth(u);
}

/** how long a change of an opening's value takes from `since` (s): for the QA and the staging */
export function changeTime(name: Opening, from: unknown, to: unknown): number {
  const spec = OPENINGS[name];
  const a = valueOpen(name, from), b = valueOpen(name, to);
  if (b < a && spec.shut === 'push') return spec.close;
  return Math.max(0.5, Math.abs(b - a)) * spec.swing;
}

/** the pivot's rotation.y at openness u */
export const leafAngle = (name: Opening, u: number) => OPENINGS[name].sign * OPENINGS[name].openAngle * clamp01(u);

/** the leaf's pivot frame (world) at openness u */
export function leafMatrix(name: Opening, u: number): THREE.Matrix4 {
  const s = OPENINGS[name];
  return new THREE.Matrix4().compose(new THREE.Vector3(...s.pivot), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), leafAngle(name, u)), new THREE.Vector3(1, 1, 1));
}

export interface HandleWorld {
  /** the grip point (world) */
  pos: THREE.Vector3;
  /** the outward normal of the handle's face (world): the hand comes from this side */
  out: THREE.Vector3;
  /** the handle's long axis (world) */
  axis: THREE.Vector3;
  /**
   * a hand grip frame on the handle (world, hand-space axes): the palm over the bar, the fingers wrapping
   * round it toward the leaf (+Z into the face), the back of the hand up along the bar's normal side
   */
  grip: THREE.Matrix4;
}

/** the handle at openness u (world); side 'in' (room) or 'out' (landing, the front door only) */
export function handleWorld(name: Opening, u: number, side: 'in' | 'out' = 'in'): HandleWorld {
  const s = OPENINGS[name];
  const h = s.handles[side] ?? s.handles.in!;
  const m = leafMatrix(name, u);
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const pos = new THREE.Vector3(...h.pos).applyMatrix4(m);
  const out = new THREE.Vector3(...h.out).applyQuaternion(q);
  const axis = new THREE.Vector3(...h.axis).applyQuaternion(q);
  // hand frame: fingertips (+Z) into the face (-out); back of the hand (+Y) across the bar: for a horizontal
  // lever, up; for a vertical bar, the bar's axis crossed with the face normal (the palm faces the bar)
  const Z = out.clone().negate();
  let Y = Math.abs(axis.y) < 0.5 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3().crossVectors(axis, out).normalize();
  Y = Y.addScaledVector(Z, -Y.dot(Z)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
  const grip = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(pos.clone().addScaledVector(out, 0.015));
  return { pos, out, axis, grip };
}
