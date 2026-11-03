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
  /** `shadows`: the light casts real shadows (a 2048 map fitted to each set()); how dark they fall is per set()'s
   *  `shadow` (0 = none: the map isn't drawn and the picture is exactly as without). Only the intro asks for it, so
   *  the light's shader programs are the same in every shot (no recompiles at the cuts) */
  constructor(parent: THREE.Object3D, o: { shadows?: boolean } = {}) {
    const L = this.light;
    L.castShadow = !!o.shadows;
    if (o.shadows) {
      L.shadow.mapSize.set(2048, 2048);
      L.shadow.bias = -0.0003;
      L.shadow.normalBias = 0.0015;
      L.shadow.radius = 3;
      L.shadow.intensity = 0;
    }
    parent.add(L, L.target);
  }
  /** pool light on `at` (`lux`: the light arriving there, whatever the distance) from above it (`from`, default:
   *  the panel light's valance over the board, 3 m up and 0.45 m out, so its glint on the glossy face lands above
   *  the frame), the cone `angle` (rad) and its edge's softness `penumbra` (0..1); `shadow` 0..1 how dark its
   *  shadows fall (a light built with `shadows` only) */
  set(at: THREE.Vector3, lux: number, o: { from?: THREE.Vector3; angle?: number; penumbra?: number; shadow?: number } = {}) {
    const L = this.light;
    L.position.copy(o.from ?? new THREE.Vector3(at.x, 3.0, 0.45));
    L.target.position.copy(at);
    L.target.updateMatrixWorld();
    L.angle = o.angle ?? 0.5;
    L.penumbra = o.penumbra ?? 1;
    L.intensity = lux * L.position.distanceToSquared(at);
    if (L.castShadow) {
      const d = L.position.distanceTo(at);
      const k = o.shadow ?? 0;
      L.shadow.intensity = k;
      L.shadow.camera.near = Math.max(0.05, d * 0.4);
      L.shadow.camera.far = d * 2.5;
      // draw the map only while it shows (and once, so the shader never samples an empty one)
      L.shadow.autoUpdate = k > 0 || L.shadow.map === null;
    }
  }
  off() {
    this.light.intensity = 0;
    if (this.light.castShadow) this.light.shadow.intensity = 0;
  }
}
