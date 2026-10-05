import { AISLES, BOWL, bowlPoint, type View } from '../../../heroes/sd-stadium.ts';

/**
 * A's camera helpers (intro + v1).
 *   aisleView(u, v, fov)   9:16's money shot: from an aisle of the opposite stand at a crouching camera's height,
 *                          so the rows in front fill the foot of the tall frame (heads, raised cards' stencilled
 *                          backs, out of focus) and the picture reads across the field above them. It stands a
 *                          little lower than the platform the pictures are drawn for (cardsEye), close enough that
 *                          they still read straight.
 */

/** where the portrait camera stands: v up the opposite stand, its height above the seat pans */
export const AISLE_EYE = { v: 0.52, lift: 0.95, aperture: 0.05, aimDrop: 0.22 };

export function aisleView(u: number, vAim: number, fov: number): View & { aperture: number } {
  const uo = (((u + 0.5) % 1) + 1) % 1;
  // the aisle of band 1 nearest the opposite point
  let best = AISLES[0];
  let bd = 1e9;
  for (const a of AISLES) {
    if (a.band !== 1) continue;
    const d = Math.abs(((a.u - uo + 1.5) % 1) - 0.5);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  const pos = bowlPoint(best.u, AISLE_EYE.v, AISLE_EYE.lift);
  // aimed low on the far stand so the rows in front of the lens fill the foot of the frame
  const target = bowlPoint(u, Math.max(0.05, vAim - AISLE_EYE.aimDrop), 0.8);
  void BOWL;
  return { pos, target, fov, focus: pos.distanceTo(target), near: 0.08, aperture: AISLE_EYE.aperture };
}
