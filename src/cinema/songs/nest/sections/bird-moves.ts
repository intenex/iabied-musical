import * as THREE from 'three';
import type { Bird, BirdPose } from '../../../heroes/cn-birds.ts';

/**
 * BIRD MOVES for No. 06 (the polish pass, docs/progress/mv/06.md): how a bullfinch gets from A to B on
 * the ground. A songbird doesn't glide over the grass (the old 'idle' slide): it HOPS. Each hop is an
 * anticipation crouch, a push-off, a short ballistic arc (linear across, a parabola up) and a landing
 * that the legs absorb; between hops it stands still. The crouch is a blend toward the bird's 'sit'
 * pose (Bird.poseBlend), so nothing pops.
 *
 *   const st = hopState(t, from, [{ t: T.to, to: mid }, { t: T.bird + 0.08, to: nestTop, h: 0.06, wings: 0.3 }]);
 *   poseHop(bird, st, { t, yaw, look });          // poses the bird (crouch / wings blended in)
 *
 * Hop times are the moment the feet leave the ground (key them to words); `air` is the time in the air.
 */

/** one hop: takeoff time (s), where it lands (world, the ground point under the bird), arc height (m),
 *  time in the air (s), how far the wings lift in the air (0..1 toward the glide pose) */
export interface Hop {
  t: number;
  to: THREE.Vector3;
  h?: number;
  air?: number;
  wings?: number;
}
/** the crouch before the push-off (how deep, 0..1 of the way to 'sit', and how long), the push-off (s) */
export const HOP_ANTIC = { depth: 0.42, dur: 0.16, push: 0.06 };
/** the landing: how deep the legs absorb it (0..1 toward 'sit') and how long the bird takes to stand up again */
export const HOP_LAND = { depth: 0.36, rise: 0.06, settle: 0.22 };
/** defaults: arc height (m) and time in the air (s) */
export const HOP_DEFAULT = { h: 0.045, air: 0.2 };
/** the body pitches nose-up as it pushes off and nose-down as it reaches for the landing (rad) */
export const HOP_PITCH = 0.16;

export interface HopState {
  pos: THREE.Vector3;
  /** 0 standing .. 1 sitting (the blend toward 'sit') */
  crouch: number;
  /** 0..1 the wings' lift toward the glide pose (only in the air) */
  wings: number;
  airborne: boolean;
  pitch: number;
}

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (x: number) => {
  const u = c01(x);
  return u * u * (3 - 2 * u);
};

export function hopState(t: number, from: THREE.Vector3, hops: Hop[]): HopState {
  let at = from.clone();
  let crouch = 0;
  let wings = 0;
  let pitch = 0;
  let airborne = false;
  for (const hp of hops) {
    const air = hp.air ?? HOP_DEFAULT.air;
    const h = hp.h ?? HOP_DEFAULT.h;
    const t0 = hp.t;
    const t1 = t0 + air;
    // anticipation: crouch down, then the legs extend through the push-off (crouch back to 0 at takeoff)
    const a0 = t0 - HOP_ANTIC.dur - HOP_ANTIC.push;
    if (t >= a0 && t < t0) {
      const down = sm((t - a0) / HOP_ANTIC.dur);
      const up = sm((t - (t0 - HOP_ANTIC.push)) / HOP_ANTIC.push);
      crouch = Math.max(crouch, HOP_ANTIC.depth * down * (1 - up));
      pitch = HOP_PITCH * 0.5 * up;
    }
    if (t >= t0 && t < t1) {
      const u = (t - t0) / air;
      const p = at.clone().lerp(hp.to, u);
      p.y += 4 * h * u * (1 - u);
      airborne = true;
      wings = (hp.wings ?? 0) * Math.sin(Math.PI * u);
      pitch = HOP_PITCH * (0.5 - u) * 1.4;
      return { pos: p, crouch: 0, wings, airborne, pitch };
    }
    if (t >= t1) {
      at = hp.to.clone();
      // the landing: the legs take the weight (quick dip), then stand up again
      const l = t - t1;
      const dip = l < HOP_LAND.rise ? sm(l / HOP_LAND.rise) : 1 - sm((l - HOP_LAND.rise) / HOP_LAND.settle);
      crouch = HOP_LAND.depth * dip;
      pitch = -HOP_PITCH * 0.5 * (1 - sm(l / (HOP_LAND.rise + HOP_LAND.settle)));
    }
  }
  return { pos: at, crouch, wings, airborne, pitch };
}

/**
 * pose a bird from a HopState: standing → crouch is a blend toward 'sit'; in the air, a blend toward
 * 'glide' lifts the wings. `base` gives t, yaw, look etc. (its action is ignored: 'idle').
 * `sit` (0..1) adds a settle onto the belly on top of the hop's own crouch (for a bird that lands and sits).
 */
export function poseHop(bird: Bird, st: HopState, base: Omit<BirdPose, 'pos'>, sit = 0) {
  const stand: BirdPose = { ...base, pos: st.pos, action: 'idle', pitch: (base.pitch ?? 0) + st.pitch };
  if (st.airborne && st.wings > 0.001) {
    bird.poseBlend(stand, { ...stand, action: 'glide', look: null }, st.wings);
    return;
  }
  const k = Math.max(st.crouch, sit);
  bird.poseBlend(stand, { ...stand, action: 'sit' }, k);
}
