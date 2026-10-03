import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/sh-chorus.ts';

/**
 * Word times for builder C's ch2. Every hook word comes from the chorus kit's
 * lookup (heroes/sh-chorus.ts chorusTimes, by line and word text). `start` is
 * when ch2 actually takes the screen: video.ts holds pre2 until its last line
 * ("If I get loose, if I get loose") ends + 0.25 s. `end` is when the bridge
 * takes over: ch2's last line runs past the bridge's bar, so ch2 holds until
 * that line ends + 0.25 s (never past the bridge's first word − 0.12).
 */
export type Ch2Times = ChorusTimes & { start: number; end: number };

/** fallbacks (s, the aligned take): pre2's last line end, the bridge's first word */
const FB_PRE2_END = 153.95;
const FB_BR_FIRST = 179.5;

export function ch2Times(ctx: SectionCtx): Ch2Times {
  const T = chorusTimes(ctx, 'ch2');
  const [r0] = ctx.clock.range('ch2');
  const pre2 = ctx.clock.linesIn('pre2');
  const pre2End = pre2[pre2.length - 1]?.t1 ?? FB_PRE2_END;
  const brFirst = ctx.clock.linesIn('br')[0]?.t0 ?? FB_BR_FIRST;
  return { ...T, start: Math.max(r0, pre2End + 0.25), end: Math.min(T.l8End + 0.25, brFirst - 0.12) };
}
