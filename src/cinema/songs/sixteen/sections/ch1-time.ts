import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/sh-chorus.ts';

/**
 * Word times for builder C's ch1. Every hook word comes from the chorus kit's
 * lookup (heroes/sh-chorus.ts chorusTimes: by the LINE's text, then the WORD's
 * text; ch1's aligned seconds are its fallbacks). The section ends where v2's
 * bar starts (v2's first sung word is 11 s later, so there is no pull-in).
 */
export type Ch1Times = ChorusTimes & { start: number; end: number; bar: number };

export function ch1Times(ctx: SectionCtx): Ch1Times {
  const T = chorusTimes(ctx, 'ch1');
  const [start, end] = ctx.clock.range('ch1');
  // one bar's length (s): the score is at one tempo
  const bar = ctx.clock.T(2) - ctx.clock.T(1);
  return { ...T, start, end, bar };
}
