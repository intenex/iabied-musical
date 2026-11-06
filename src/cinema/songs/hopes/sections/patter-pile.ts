import * as THREE from 'three';
import { LETTER } from '../../../heroes/hc-letter.ts';
import { StackField } from './desk-stack.ts';
import { DESK_PROPS, DESK_SOLIDS, DESK_TOP } from './desk-props.ts';
import { OFFICE } from '../../../heroes/hc-office.ts';
import { planFan, jetFoot, type Landing, type Mouth } from './paper-flight.ts';

/**
 * The patter's flood, as a plan (tested by paper-flight-check.mts): the tube fires faster and faster, a train of tight rolls
 * (paper-flight.ts), over the blotter by the tube; each lies on what's there, the deed first. Words on the desk under it:
 * the sheets it lands on, as the patter leaves them.
 */
export const FLOOD = {
  /** how many, the first and the last rate (letters/s) */
  n: 64,
  rate: [8, 40] as [number, number],
  /** a letter's yaw wanders this much; the path every roll flies and the fall every letter follows (paper-flight.ts: `fall` /
   *  rate is the room between one letter and the next in the air); the train's speed (m/s: a roll's length + a gap, x top
   *  rate); the first handle's turn toward its spot and how fast it leaves the jet's end (m/s); the brake across the desk; when
   *  the roll springs open (s after the jet's end) */
  wander: 0.4,
  jet: { end: [0.53, 0.03] as [number, number], apex: 0.36, lean: [-1, 0.12] as [number, number], bore: 0.05, arrive: 0.08, fall: 1.5, dip: 0.04, soft: 0.012 },
  speed: 15,
  fan: 0.8,
  away: 14,
  brake: 3.5,
  unroll: [0.05, 0.15] as [number, number],
  /** the first letters land at the back of it, away from the line still on screen at the flood's start (and under 9:16's) */
  first: { n: 10, bounds: { x: [0.08, 0.32] as [number, number], z: [-0.02, 0.1] as [number, number] } },
  /** the plan's seed (with the stamp's dodge: see `__hcFloodLeft`, patter.ts) and how many whole plans to try */
  seed: 26,
  attempts: 1,
  /** where they land (a sheet's middle): the blotter's half by the tube */
  bounds: { x: [-0.3, 0.52] as [number, number], z: [-0.02, 0.27] as [number, number] },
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
export function floodPlan(mouth: Mouth, shot: (i: number) => number, o: { under?: Under[]; avoid?: (l: Landing) => number; into?: Landing[] } = {}): { plan: Landing[]; field: StackField; left: number; seed: number; w: number; h: number } {
  const field = () => {
    const f = new StackField({ x: [-OFFICE.deskW / 2, OFFICE.deskW / 2], z: DESK_TOP.z, base: DESK_TOP.y });
    for (const u of o.under ?? []) f.mark(u.x, u.z, u.yaw, u.w, u.h, u.y);
    return f;
  };
  const { plan, field: f, left, seed } = planFan(mouth, FLOOD.n, shot, field, { w: W, h: H, wander: FLOOD.wander, jet: FLOOD.jet, speed: FLOOD.speed, fan: FLOOD.fan, away: FLOOD.away, brake: FLOOD.brake, unroll: FLOOD.unroll, tries: 48, solids: DESK_SOLIDS, props: [jetFoot(FLOOD.jet, mouth, W), DESK_PROPS.theatre, DESK_PROPS.tube, DESK_PROPS.rack, DESK_PROPS.inkwell, { x: OFFICE.slots.tally.x, z: OFFICE.slots.tally.z, hx: 0.09, hz: 0.04 }], bounds: FLOOD.bounds, boundsFor: (i) => (i < FLOOD.first.n ? FLOOD.first.bounds : null), seed: FLOOD.seed, attempts: FLOOD.attempts, avoid: o.avoid, into: o.into });
  return { plan, field: f, left, seed, w: W, h: H };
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
export const FLOOD_FB = { mouth: { pos: new THREE.Vector3(0.6442964781462843, 0.098, -0.13695111287264214), dir: new THREE.Vector3(-0.5507163972777638, -0.15019538107575373, 0.8210680832141204) }, t0: T0, t1: T1, shot: (i: number) => floodShotAt(i, T0, T1) };
