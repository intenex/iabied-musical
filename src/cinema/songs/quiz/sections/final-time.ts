import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, findLine, wordT, type ChorusFB, type ChorusTimes } from './ch2-time.ts';
import { OUTRO_LINES, FB_OUTRO } from './outro-time.ts';

/**
 * FINAL CHORUS word times (builder E): the same chorus as ch2 (ch2-time.ts
 * helpers), a key change up. FB_FINAL is the aligned take, used only if the
 * aligner loses a word. Two held notes the aligner can't see the end of (a word's
 * t1 is where the vowel's onset model stops, not where the singer lets go):
 *   - "try" is held to about 162.6: `tryHeld` = "Could it?" minus TRY_GAP;
 *   - "why" is held to about 170.6: `whyHeld` = the outro's "And" minus WHY_GAP.
 */
export const FB_FINAL: ChorusFB = {
  could1: 152.1, a1: 152.36, super1: 152.48, do1: 153.72, that1: 153.86, that1End: 154.09,
  doThat: 154.18, doThatEnd: 154.65,
  could2: 154.88, a2: 155.12, super2: 155.24, do2: 156.44, that2: 156.6, that2End: 156.82,
  ding: 156.94, ding2: 157.28, dingEnd: 157.66,
  if: 157.7, physics: 158.32, and: 159.04, smart: 159.3, try: 160.0, tryEnd: 160.3,
  couldIt: 163.38, couldItEnd: 163.86, yes: 164.06, yesEnd: 164.51,
  wouldIt: 164.72, wouldItEnd: 165.22,
  dont: 166.13, ask: 167.55, why: 168.52, whyEnd: 168.58,
};

/** the held "try" lets go this long before "Could it?" (s) */
export const TRY_GAP = 0.78;
/** the held "why" lets go this long before the outro's "And" (s) */
export const WHY_GAP = 0.54;

export type FinalTimes = ChorusTimes & { tryHeld: number; whyHeld: number };

export function finalTimes(ctx: SectionCtx): FinalTimes {
  const c = chorusTimes(ctx, 'final', FB_FINAL);
  const and = wordT(findLine(ctx, 'outro', OUTRO_LINES.remember), 'And', FB_OUTRO.and);
  return { ...c, tryHeld: c.couldIt - TRY_GAP, whyHeld: and - WHY_GAP };
}
