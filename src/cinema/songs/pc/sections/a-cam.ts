import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { PcRoom } from '../../../heroes/pc-room.ts';
import { PcGauge, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';
import { hash } from '../../../kit/anim.ts';

/** builder A's camera helpers (intro, v1) */

/** camera distance that fits a w × h subject (m) in frame with vertical fov (deg) at this aspect */
export function fitDist(w: number, h: number, fov: number, aspect: number) {
  const tv = Math.tan((fov * Math.PI) / 360);
  return Math.max(h / 2 / tv, w / 2 / (tv * aspect));
}

/** THE GAUGE (builder B's hero) bolted into the room's gauge slot, unpowered (it isn't introduced until the def) */
export async function mountDarkGauge(cin: Cinema, room: PcRoom) {
  const g = await PcGauge.create(cin);
  g.group.scale.setScalar(ROOM_SCALE);
  room.slots.gauge.add(g.group);
  room.adopt(g.group);
  if (g.light) g.light.intensity = 0;
  return g;
}

/** how many brake rods are in before the night (matches builder D's RODS_FROM in build.ts, so the rod board and
 *  RODS IN read the same in the intro and v1 as when the night starts; never the board's total, per the brief) */
export const RODS_IN_BEFORE = 23;

/** per-rod OUT positions for the rod board before the night: the same rods in as builder D's (same hash order) */
export function rodsBefore(room: PcRoom) {
  const n = room.rodCount;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a * 7.13 + 1) - hash(b * 7.13 + 1));
  const inSet = new Set(idx.slice(0, RODS_IN_BEFORE));
  return (i: number) => (inSet.has(i) ? 0 : 1);
}

/**
 * A shot's own light (builder A): a soft spotlight from above the subject (the panel light over the board) that
 * pools on it and falls off toward the frame's edges, so a close shot isn't lit as evenly as the whole hall. Pair it with
 * the room's state.fill < 1. Off (0) unless a shot sets it; set it every sub-frame.
 */
export class ShotLight {
  readonly light = new THREE.SpotLight('#F3F6FF', 0, 9, 0.5, 1, 2);
  constructor(parent: THREE.Object3D) {
    this.light.castShadow = false;
    parent.add(this.light, this.light.target);
  }
  /** pool light on `at` (`lux`: the light arriving there, whatever the distance) from above it (`from`, default:
   *  the panel light's valance over the board, 3 m up and 0.45 m out, so its glint on the glossy face lands above
   *  the frame), the cone `angle` (rad) and its edge's softness `penumbra` (0..1) */
  set(at: THREE.Vector3, lux: number, o: { from?: THREE.Vector3; angle?: number; penumbra?: number } = {}) {
    const L = this.light;
    L.position.copy(o.from ?? new THREE.Vector3(at.x, 3.0, 0.45));
    L.target.position.copy(at);
    L.target.updateMatrixWorld();
    L.angle = o.angle ?? 0.5;
    L.penumbra = o.penumbra ?? 1;
    L.intensity = lux * L.position.distanceToSquared(at);
  }
  off() {
    this.light.intensity = 0;
  }
}
