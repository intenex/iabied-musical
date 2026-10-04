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
