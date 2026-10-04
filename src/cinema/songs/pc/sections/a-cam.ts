/** builder A's camera helpers (intro, v1) */

/** camera distance that fits a w × h subject (m) in frame with vertical fov (deg) at this aspect */
export function fitDist(w: number, h: number, fov: number, aspect: number) {
  const tv = Math.tan((fov * Math.PI) / 360);
  return Math.max(h / 2 / tv, w / 2 / (tv * aspect));
}

import type { Cinema } from '../../../cinema.ts';
import type { PcRoom } from '../../../heroes/pc-room.ts';
import { PcGauge, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';

/** THE GAUGE (builder B's hero) bolted into the room's gauge slot, unpowered (it isn't introduced until the def) */
export async function mountDarkGauge(cin: Cinema, room: PcRoom) {
  const g = await PcGauge.create(cin);
  g.group.scale.setScalar(ROOM_SCALE);
  room.slots.gauge.add(g.group);
  room.adopt(g.group);
  if (g.light) g.light.intensity = 0;
  return g;
}

import { hash } from '../../../kit/anim.ts';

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
