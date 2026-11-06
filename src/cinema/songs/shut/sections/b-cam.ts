import * as THREE from 'three';
import { sectionAt, seatIndex, seatFrame } from '../../../heroes/sd-stadium.ts';
import { framed, aislePos, AISLE_EYE } from './a-cams.ts';

/** small camera helpers for B's chorus shots (eased moves; pure functions) */
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** ease in-out (smootherstep) on 0..1 */
export const ease = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/**
 * The money shot with headroom: A's VIEWS.opposite (a long lens from the opposite stand's camera platform), its target
 * raised by `headroom` of the frame's height so the far stand sits lower and the dark sky above the rim is free for
 * the lyrics (never over the stunt's picture).
 */
export function withHeadroom(v: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, headroom: number) {
  const d = v.pos.distanceTo(v.target);
  const H = 2 * d * Math.tan(THREE.MathUtils.degToRad(v.fov) / 2);
  return { pos: v.pos, target: v.target.clone().add(new THREE.Vector3(0, headroom * H, 0)), fov: v.fov };
}
/** rotate a point about the bowl's vertical axis (degrees) */
export function aboutAxis(p: THREE.Vector3, deg: number) {
  return p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg));
}

/**
 * THE MONEY SHOT for B's choruses, per aspect.
 *   16:9: A's VIEWS.opposite (a long lens from the opposite stand's camera platform at the far stand), with headroom
 *         for the lyrics above the rim.
 *   9:16: A's a-cams framing: from an aisle of the opposite balcony (high, so the far stand's rake reads face-on),
 *         holding the 9:16 slice of the far stand (FAR_SPAN_P) from just under the lyric to ≈75% of the height, the
 *         balcony's rows soft at its foot; `push` 0..1 eases from a touch wider to the exact fit.
 * Returns the lens too (aperture, focus): pass them to cin.shot.
 */
/**
 * 9:16's slice of the far stand (u): about as wide as the stand is tall (as A's farSpan(true)), nudged clockwise so
 * no tunnel mouth falls in bands 0 and 2 (A's TUNNELS: 0.2207 there); band 1's 0.2690 sits at the slice's middle,
 * in its front rows only
 */
export const FAR_SPAN_P: [number, number] = [0.228, 0.3];
export interface Shot {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  aperture: number;
  focus: number;
}
type Opposite = (o: { u?: number; v?: number; portrait?: boolean; fov?: number; from?: { u?: number; v?: number; lift?: number } }) => { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
export function moneyShot(VIEWS: { opposite: Opposite }, o: { u: number; portrait: boolean; aspect?: number; push?: number; fov?: number; fovP?: number; from?: { u?: number; v?: number; lift?: number }; headroom?: number }): Shot {
  if (!o.portrait) {
    const v = withHeadroom(VIEWS.opposite({ u: o.u, portrait: false, fov: o.fov, from: o.from }), o.headroom ?? 0.085);
    return { ...v, aperture: 0, focus: v.pos.distanceTo(v.target) };
  }
  const f = framed(aislePos(o.u), FAR_SPAN_P, o.aspect ?? 9 / 16, { push: o.push ?? 1, aperture: AISLE_EYE.aperture });
  return { pos: f.pos, target: f.target, fov: f.fov, aperture: f.aperture, focus: f.focus };
}

/**
 * 16:9 FROM INSIDE THE CROWD: the money shot from low in a seat of the opposite stand. The seat and its neighbours,
 * and the three seats in the row in front, are empty (`missing`: a card 30 cm from the lens is a fog, not a card); two
 * rows down, the fans hold their cards up (their edges soft along the foot of the frame) except the one straight
 * ahead, whose card is on the lap (`down`): the back of a head between the cards. The far stand sharp beyond. Pass
 * `missing` and `down` to cards.update.
 */
export const CROWD = { band: 1, row: 10, col: 20, lift: 0.36, side: 0.12, aperture: 0.012, headroom: -0.045, samples: 32, downRows: 6, downCols: 12 };
export function crowdShot(u: number, target: THREE.Vector3, fov: number, headroom = CROWD.headroom): Shot & { missing: number[]; down: number[] } {
  const sec = sectionAt(u + 0.5, CROWD.band);
  const r = CROWD.row,
    c = CROWD.col;
  const i = seatIndex(sec, r, c);
  const empty = [i, seatIndex(sec, r, c - 1), seatIndex(sec, r, c + 1), seatIndex(sec, r - 1, c - 1), seatIndex(sec, r - 1, c), seatIndex(sec, r - 1, c + 1)];
  const f = seatFrame(i);
  // a little to the side, so the head ahead sits off centre and a raised card's edge crosses the middle
  const pos = f.pos.clone().add(new THREE.Vector3(0, CROWD.lift, 0)).addScaledVector(f.facing, 0.12).addScaledVector(f.right, -CROWD.side);
  const v = withHeadroom({ pos, target, fov }, headroom);
  // the rows in front have their cards in their laps, so the foot of the frame is heads against the field, soft (sweep 8:
  // raised cards' backs read there as big pale empty boxes)
  const down: number[] = [];
  for (let dr = 1; dr <= CROWD.downRows; dr++) for (let dc = -CROWD.downCols; dc <= CROWD.downCols; dc++) {
    const col = c + dc;
    if (col >= 1 && col <= 40 && r - dr >= 1 && !(dr === 1 && Math.abs(dc) <= 1)) down.push(seatIndex(sec, r - dr, col));
  }
  return { ...v, aperture: CROWD.aperture, focus: pos.distanceTo(target), missing: empty, down };
}

// (chantKick, the chant's handheld jolt on every "down!", was removed in the polish pass: cameras hold still.)

/**
 * THE COUNT's board from the field, three-quarter (sweep 7: square-on from 50 m it read as a flat insert pasted over
 * the stand). The camera stands `yaw` degrees off the face's normal (+ = to the board's right as seen from the field,
 * the north-east corner), `below` m under the aim, `dist` m out, and makes one slow dolly in as `e` (eased 0..1 by the
 * caller) goes from 0 to 1: `push` m nearer and `swing` degrees toward square-on. The arc slides the north stand's
 * rows and the city behind past the board, so it reads as a sign standing in the stadium. Board coordinates as
 * sd-board's `world` (x right, y up from the face's foot, z out toward the field).
 */
export interface BoardArc { yaw: number; swing: number; dist: number; push: number; below: number }
export function boardArc(board: { world(x: number, y: number, z?: number): THREE.Vector3 }, aim: { x: number; y: number }, a: BoardArc, e: number) {
  const yaw = THREE.MathUtils.degToRad(a.yaw - a.swing * e);
  const d = a.dist - a.push * e;
  return { pos: board.world(aim.x + d * Math.sin(yaw), aim.y - a.below, d * Math.cos(yaw)), target: board.world(aim.x, aim.y, 0), dist: d };
}
