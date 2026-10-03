import type { FtGap } from '../../../heroes/ft-gap.ts';
import type { IntroTimes, V1Times } from './a-time.ts';

/**
 * The TRIES history (builder A), replayed by every section that shows the left counter so it agrees across
 * cuts: TRY 1 → 2 on the count-in's "four", 3 on "fell", 4 on "floor", then the free spin from "learn" to
 * just after "try", landing on SPIN_TO. ch1 (builder B) inherits left = SPIN_TO, right = 1.
 */
export const SPIN_TO = 4000;
/** the spin's ease: slow off the mark, a blur in the middle, a long settle */
export const spinEase = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) ** 1.6;

export function aTries(gap: FtGap, I: IntroTimes, V: V1Times) {
  gap.left.click(I.four, 2).click(V.fell, 3).click(V.floor, 4);
  gap.left.spin(V.learn, V.try + 0.25, 4, SPIN_TO, spinEase);
  return gap;
}
