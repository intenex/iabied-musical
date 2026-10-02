import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/qz-chorus.ts';

/**
 * Word times for builder A's ch1. Every chorus word comes from the chorus
 * kit's lookup (heroes/qz-chorus.ts chorusTimes: by the LINE's text, then the
 * WORD's text; ch1's aligned seconds are its fallbacks), plus v1's first word,
 * which ends the section (video.ts sectionAt hands over 0.12 s before it).
 */
export type Ch1Times = ChorusTimes & { v1First: number; end: number };

/** fallback (s): "Question one!" in the aligned take */
const FB_V1_FIRST = 32.2;

export function ch1Times(ctx: SectionCtx): Ch1Times {
  const T = chorusTimes(ctx, 'ch1');
  const v1First = ctx.clock.linesIn('v1')[0]?.t0 ?? FB_V1_FIRST;
  return { ...T, v1First, end: v1First - 0.12 };
}
