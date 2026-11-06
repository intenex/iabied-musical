import * as THREE from 'three';
import { LETTER } from '../../../heroes/hc-letter.ts';
import { StackField } from './desk-stack.ts';
import { DESK_PROPS, DESK_TOP } from './desk-props.ts';
import { OFFICE } from '../../../heroes/hc-office.ts';
import { planFan, type Landing, type Mouth } from './paper-flight.ts';

/**
 * The patter's flood, as a plan (tested by paper-flight-check.mts): the tube fires faster and faster, to one letter every
 * 24th of a second, over the blotter by the tube; each lies on what's there, the deed first. Words on the desk under it:
 * the sheets it lands on, as the patter leaves them.
 */
export const FLOOD = {
  /** how many, the first and the last rate (letters/s) */
  n: 37,
  rate: [7, 24] as [number, number],
  /** a letter's yaw wanders this much; the arcs (m over the mouth) and each next letter's step up them; a flight (s) and the
   *  distance that's for (m); the first handle's reach along the bore and its turn toward its spot; the air's brake; the
   *  straight drop (m) */
  wander: 0.4,
  lift: [0.06, 0.4] as [number, number],
  liftStep: 0.06,
  dur: 0.42,
  reach: 0.62,
  out: 0.4,
  fan: 1,
  brake: 2.4,
  hover: 0.07,
  /** where they land (a sheet's middle): the blotter's half by the tube */
  bounds: { x: [0.12, 0.52] as [number, number], z: [-0.02, 0.27] as [number, number] },
};
const W = LETTER.env.w;
const H = LETTER.env.h;
export interface Under {
  x: number;
  z: number;
  yaw: number;
  w: number;
  h: number;
  y: number;
}
export function floodPlan(mouth: Mouth, shot: (i: number) => number, o: { under?: Under[]; avoid?: (l: Landing) => number; into?: Landing[] } = {}): { plan: Landing[]; field: StackField; w: number; h: number } {
  const field = new StackField({ x: [-OFFICE.deskW / 2, OFFICE.deskW / 2], z: DESK_TOP.z, base: DESK_TOP.y });
  for (const u of o.under ?? []) field.mark(u.x, u.z, u.yaw, u.w, u.h, u.y);
  const plan = planFan(mouth, FLOOD.n, shot, field, { w: W, h: H, reach: FLOOD.reach, wander: FLOOD.wander, lift: FLOOD.lift, liftStep: FLOOD.liftStep, fan: FLOOD.fan, dur: FLOOD.dur, out: FLOOD.out, brake: FLOOD.brake, hover: FLOOD.hover, props: [DESK_PROPS.tube, DESK_PROPS.rack, DESK_PROPS.inkwell, { x: OFFICE.slots.tally.x, z: OFFICE.slots.tally.z, hx: 0.09, hz: 0.04 }], bounds: FLOOD.bounds, seed: 7, avoid: o.avoid, into: o.into });
  return { plan, field, w: W, h: H };
}
/** when letter i leaves, for a flood from t0 to t1: the rate climbs from FLOOD.rate[0] to [1] */
export function floodShotAt(i: number, t0: number, t1: number) {
  const [r0, r1] = FLOOD.rate;
  const dur = t1 - t0;
  const a = (r1 - r0) / dur;
  const N = r0 * dur + 0.5 * a * dur * dur;
  const k = (i / Math.max(1, FLOOD.n - 1)) * Math.min(N, FLOOD.n);
  return t0 + (-r0 + Math.sqrt(r0 * r0 + 2 * a * k)) / a;
}
const T0 = 112.16;
const T1 = 114.55;
export const FLOOD_FB = { mouth: { pos: new THREE.Vector3(0.644, 0.098, -0.137), dir: new THREE.Vector3(-0.55, -0.15, 0.82).normalize() }, t0: T0, t1: T1, shot: (i: number) => floodShotAt(i, T0, T1) };
