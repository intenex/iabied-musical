import * as THREE from 'three';
import { LETTER } from '../../../heroes/hc-letter.ts';
import { StackField, clearOf } from './desk-stack.ts';
import { DESK_PROPS, DESK_TOP } from './desk-props.ts';
import { planFan, type Landing, type Mouth } from './paper-flight.ts';
import { OFFICE } from '../../../heroes/hc-office.ts';

/**
 * The chorus's avalanche, as a plan (a pure function of t, tested by paper-flight-check.mts): the tube fires a letter every
 * 24th of a second, no faster than a roll can clear the mouth, across a fan over the desk's front; each lies on the
 * ones before it.
 */
export const POUR = {
  /** after "Oh"; letters a second */
  lag: 0.15,
  rate: 24,
  /** how many go out (the shot ends first) */
  n: 80,
  /** a letter's yaw wanders this much; the arcs' height over the mouth (m) and each next letter's step up it; a flight's
   *  length (s) and the distance that's for (m); how far along the first handle reaches (m) and turns toward its spot; the
   *  air's brake; how high over its spot it stops travelling and comes straight down (m) */
  wander: 0.45,
  lift: [0.06, 0.42] as [number, number],
  liftStep: 0.06,
  dur: 0.5,
  reach: 1.0,
  out: 0.45,
  fan: 1,
  brake: 2.4,
  hover: 0.08,
  /** the desk's front, where they land (a sheet's middle) */
  bounds: { x: [-0.6, 0.46] as [number, number], z: [-0.02, 0.255] as [number, number] },
};
/** where the brass tally stands for the chorus: in the wide frame, front right of the avalanche */
export const CH_TALLY = new THREE.Vector3(0.44, 0, 0.32);

/** the letters' size */
const W = LETTER.card.w;
const H = LETTER.card.h;
const keepOut = () => [{ x: DESK_PROPS.tube.x - 0.03, z: DESK_PROPS.tube.z + 0.06, hx: 0.2, hz: 0.2 }, DESK_PROPS.theatre, DESK_PROPS.lamp, DESK_PROPS.inkwell, DESK_PROPS.tray, DESK_PROPS.tube, DESK_PROPS.rack, { x: CH_TALLY.x, z: CH_TALLY.z, hx: 0.09, hz: 0.04, yaw: 0.3 }];

export function avalanchePlan(mouth: Mouth, t0: number): { plan: Landing[]; field: StackField; w: number; h: number } {
  const field = new StackField({ x: [-OFFICE.deskW / 2, OFFICE.deskW / 2], z: DESK_TOP.z, base: DESK_TOP.y });
  const plan = planFan(mouth, POUR.n, (i) => t0 + i / POUR.rate, field, { w: W, h: H, reach: POUR.reach, wander: POUR.wander, lift: POUR.lift, liftStep: POUR.liftStep, fan: POUR.fan, dur: POUR.dur, out: POUR.out, brake: POUR.brake, hover: POUR.hover, props: keepOut(), bounds: POUR.bounds, seed: 3 });
  return { plan, field, w: W, h: H };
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
export const AVALANCHE_FB = { mouth: { pos: new THREE.Vector3(0.644, 0.098, -0.137), dir: new THREE.Vector3(-0.55, -0.15, 0.82).normalize() }, t0: 80 };
