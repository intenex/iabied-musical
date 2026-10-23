/**
 * THE SKEPTIC'S LAUGH ("A stick!", pre P9 and the first beat of ch1 S0; one laugh across the cut).
 *
 * A laugh is not a wobble: it is a run of breaths pushed out ("ha, ha, ha") about four or five a second,
 * loud at first and dying away; the head tips back on the first one and comes forward as it fades; the
 * shoulders shake with each breath; the hand that holds the stick waggles it a beat behind the breath.
 * The mouth's ha-ha comes from the figure's 'laugh' speech (heroes/ps-codex.ts). Pure function of time.
 */
export const LAUGH = {
  /** breaths a second, and how fast the laugh dies away (s) */
  rate: 4.4,
  decay: 1.2,
  /** the head tipping back (rad, at the start) and its shake on each breath (rad) */
  headBack: 0.14,
  shake: 0.035,
  /** the shoulders' lean back and shake (rad) */
  leanBack: 0.035,
  leanShake: 0.015,
  /** the stick's waggle (rad at the shoulder), and how far the hand trails the breath (s) */
  waggle: 0.09,
  trail: 0.06,
};

/** the laugh at t, begun at t0: offsets for pose() (head + nods down, lean + bows, arm + swings forward) */
export function laughAt(t: number, t0: number) {
  const x = t - t0;
  if (x < 0) return { head: 0, lean: 0, arm: 0, on: 0 };
  const on = 1 - Math.exp(-x / 0.08);
  const env = on * Math.exp(-x / LAUGH.decay);
  const burst = Math.pow(Math.abs(Math.sin(Math.PI * LAUGH.rate * x)), 1.5);
  const back = on * Math.exp(-x / 1.8);
  return {
    head: -LAUGH.headBack * back + LAUGH.shake * burst * env,
    lean: -LAUGH.leanBack * back + LAUGH.leanShake * burst * env,
    arm: LAUGH.waggle * Math.sin(Math.PI * LAUGH.rate * Math.max(0, x - LAUGH.trail)) * env,
    on,
  };
}
