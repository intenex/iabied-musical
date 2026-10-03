import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/sh-chorus.ts';
import { screenSpan } from './br-time.ts';

/**
 * Word times for the FINAL chorus (builder E). Every hook word comes from the
 * chorus kit's lookup (heroes/sh-chorus.ts chorusTimes: by the LINE's text,
 * then the WORD's text, with ch1's aligned seconds shifted to this chorus as
 * fallbacks). On screen (video.ts sectionAt): from the pull-in 0.12 s before
 * "Sixteen" (≈202.36) to the outro's bar (≈223.6; the outro's first spoken word
 * is ≈1.7 s later, so there is no pull-in).
 */
export type FinalTimes = ChorusTimes & { start: number; end: number };

export function finalTimes(ctx: SectionCtx): FinalTimes {
  const T = chorusTimes(ctx, 'final');
  const [start, end] = screenSpan(ctx, 'final');
  return { ...T, start, end };
}
