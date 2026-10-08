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
 *                                      PropState's `since` (the moment the hand is on the handle)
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
 *            (`door-handle`, left hand). The `door` mark (just inside) is in the swing: fine once it's open.
 *   window   the lower middle casement opens OUTWARD (away from you), hinged on its left edge; the handle is
 *            on its right edge. Stand at `window-handle` (in front of the radiator), right hand.
 *   freezer  the top door of the corner fridge, hinged on the right, swings toward the room at head height;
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
  /** a full swing, shut to open (s): the Blocking's SWING, so the set and the staging agree */
  swing: number;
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
    openAngle: 1.5,
    swing: SWING,
    leaf: [
      [-FREEZER_W + 0.005, FREEZER_H0, 0],
      [0, F.h - 0.005, FREEZER_DOOR_T],
    ],
    handles: {
      // the brass bar near the free (left) edge
      in: { pos: [-FREEZER_W + 0.055, FREEZER_H0 + 0.18, FREEZER_DOOR_T + 0.021], out: [0, 0, 1], axis: [0, 1, 0] },
    },
  },
};

/** where the operator stands (MARK_POS marks, set-layout.ts), the hand on the handle, and when it lets go */
export const OPERATE: Record<Opening, { mark: string; hand: 'L' | 'R'; release: number }> = {
  door: { mark: 'door-handle', hand: 'L', release: 0.4 },
  window: { mark: 'window-handle', hand: 'R', release: 0.55 },
  freezer: { mark: 'freezer-handle', hand: 'R', release: 0.45 },
};

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);

/** the PropState value that means open for each opening */
const isOpen = (v: unknown) => v === 'open';

/**
 * 0 shut … 1 open at state.t: from the previous value to the current one, eased over the swing, starting at
 * the PropState's `since` (the Blocking sets it to when the hand is on the handle). An opening that has never
 * changed rests where its value says.
 */
export function openness(state: StageState, name: Opening): number {
  const p = state.props[name];
  if (!p) return 0;
  const now = isOpen(p.value) ? 1 : 0;
  const prev = p.prev === undefined ? now : isOpen(p.prev) ? 1 : 0;
  if (p.since < -1e8) return now;
  const u = clamp01((state.t - p.since) / OPENINGS[name].swing);
  return prev + (now - prev) * smooth(u);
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
