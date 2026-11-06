import { OFFICE, trayFootprint } from '../../../heroes/hc-office.ts';
import { THEATRE } from '../../../heroes/hc-theatre.ts';
import type { Footprint } from './desk-stack.ts';

/** what stands on the desk, in plan, so paper can keep out of it (sweep 8, the user's note: nothing lies under a prop).
 *  `foot` half sizes, m (the lamp's, the tube's and the stamp's feet: measured off the models at full size) */
const foot = (s: { x: number; z: number }, hx: number, hz = hx, yaw = 0): Footprint => ({ x: s.x, z: s.z, hx, hz, yaw });
const tr = trayFootprint();
export const DESK_PROPS = {
  theatre: { x: OFFICE.theatre.pos.x, z: OFFICE.theatre.pos.z + ((THEATRE.APRON - THEATRE.DEPTH) / 2) * OFFICE.theatre.scale, hx: (THEATRE.OUTER_W / 2) * OFFICE.theatre.scale, hz: ((THEATRE.DEPTH + THEATRE.APRON) / 2) * OFFICE.theatre.scale } as Footprint,
  tray: { x: tr.pos.x, z: tr.pos.z, hx: tr.hw, hz: tr.hd, yaw: tr.yaw } as Footprint,
  lamp: foot(OFFICE.slots.lamp, 0.1),
  inkwell: foot(OFFICE.slots.inkwell, 0.04),
  tube: foot(OFFICE.slots.tube, 0.08),
  rack: foot(OFFICE.slots.stampRack, 0.075, 0.055),
};
/** the desk's top (m), and where a sheet's middle can lie and still be on it */
export const DESK_TOP = { x: [-OFFICE.deskW / 2 + 0.1, OFFICE.deskW / 2 - 0.1] as [number, number], z: [-OFFICE.deskD / 2, OFFICE.deskD / 2] as [number, number], y: 0.0048 };
