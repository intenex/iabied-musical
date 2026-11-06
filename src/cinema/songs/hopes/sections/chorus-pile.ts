import * as THREE from 'three';
import { LETTER } from '../../../heroes/hc-letter.ts';
import { StackField, clearOf } from './desk-stack.ts';
import { DESK_PROPS, DESK_SOLIDS, DESK_TOP } from './desk-props.ts';
import { planFan, jetFoot, type Landing, type Mouth } from './paper-flight.ts';
import { OFFICE } from '../../../heroes/hc-office.ts';

/**
 * The chorus's avalanche, as a plan (a pure function of t, tested by paper-flight-check.mts): the tube fires a train of tight
 * rolls, end to end (paper-flight.ts), across a fan over the desk's front; each lies on the ones before it.
 */
export const POUR = {
  /** after "Oh"; letters a second */
  lag: 0.15,
  rate: 36,
  /** how many go out (the shot ends first) */
  n: 126,
  /** a letter's yaw wanders this much; the path every roll flies and the fall every letter follows (paper-flight.ts: `fall` /
   *  rate is the room between one letter and the next in the air); the train's speed (m/s: a roll's length + a gap, x rate);
   *  how far the first handle turns toward its spot and how fast it leaves the jet's end (m/s); the brake across the desk; when
   *  the roll springs open (s after the jet's end) */
  wander: 0.45,
  jet: { end: [0.53, 0.03] as [number, number], apex: 0.36, lean: [-1, 0.12] as [number, number], bore: 0.05, arrive: 0.08, fall: 1.5, dip: 0.04, soft: 0.012 },
  speed: 14,
  fan: 0.8,
  away: 14,
  brake: 3.5,
  unroll: [0.05, 0.15] as [number, number],
  /** the plan's seed (paper-flight-check.mts seeks one that leaves nothing touching) and how many whole plans to try */
  seed: 38,
  attempts: 1,
  /** the desk's front, where they land (a sheet's middle) */
  bounds: { x: [-0.55, 0.32] as [number, number], z: [-0.02, 0.255] as [number, number] },
};
/** where the brass tally stands for the chorus: in the wide frame, front right of the avalanche */
export const CH_TALLY = new THREE.Vector3(0.44, 0, 0.32);

/** the letters' size */
const W = LETTER.card.w;
const H = LETTER.card.h;
const keepOut = () => [{ x: DESK_PROPS.tube.x - 0.03, z: DESK_PROPS.tube.z + 0.06, hx: 0.2, hz: 0.2 }, DESK_PROPS.theatre, DESK_PROPS.lamp, DESK_PROPS.inkwell, DESK_PROPS.tray, DESK_PROPS.tube, DESK_PROPS.rack, { x: CH_TALLY.x, z: CH_TALLY.z, hx: 0.09, hz: 0.04, yaw: 0.3 }];

export function avalanchePlan(mouth: Mouth, t0: number): { plan: Landing[]; field: StackField; left: number; seed: number; w: number; h: number } {
  const field = () => new StackField({ x: [-OFFICE.deskW / 2, OFFICE.deskW / 2], z: DESK_TOP.z, base: DESK_TOP.y });
  const { plan, field: f, left, seed } = planFan(mouth, POUR.n, (i) => t0 + i / POUR.rate, field, { w: W, h: H, wander: POUR.wander, jet: POUR.jet, speed: POUR.speed, fan: POUR.fan, away: POUR.away, brake: POUR.brake, unroll: POUR.unroll, tries: 48, solids: DESK_SOLIDS, props: [jetFoot(POUR.jet, mouth, W), ...keepOut()], bounds: POUR.bounds, seed: POUR.seed, attempts: POUR.attempts });
  return { plan, field: f, left, seed, w: W, h: H };
}

/** chorus C's letters low in the frame: spread on the desk's front, really stacked */
export function spreadPile(n: number, centre: THREE.Vector3Like, radius: number, seed = 11) {
  const field = new StackField({ x: [centre.x - radius - 0.2, centre.x + radius + 0.2], z: [centre.z - radius - 0.2, centre.z + radius + 0.2], base: centre.y });
  const hash = (x: number) => {
    const s = Math.sin(x * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  return Array.from({ length: n }, (_, i) => {
    const r = radius * Math.sqrt(hash(i * 3.7 + seed));
    const a = hash(i * 9.1 + seed) * Math.PI * 2;
    const spot = clearOf({ x: centre.x + Math.cos(a) * r, z: centre.z + Math.sin(a) * r, yaw: (hash(i * 5.3 + seed) - 0.5) * 2.4 }, W, H, []);
    return field.place(spot.x, spot.z, spot.yaw, W, H);
  });
}

/** test values (the tube's mouth, hc-office; "Oh" + lag) */
export const AVALANCHE_FB = { mouth: { pos: new THREE.Vector3(0.6442964781462843, 0.098, -0.13695111287264214), dir: new THREE.Vector3(-0.5507163972777638, -0.15019538107575373, 0.8210680832141204) }, t0: 79.85 };
