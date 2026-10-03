import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/mn-chorus.ts';

/**
 * Word times for builder B's ch1. Every hook word comes from the chorus kit's
 * lookup (heroes/mn-chorus.ts chorusTimes: by the LINE's text, the repeats by
 * nth, then the WORD's text; ch1's aligned seconds are its fallbacks). `start`
 * is when ch1 takes the screen (video.ts pulls it in 0.12 s before its first
 * sung word when that word comes before the bar line); `end` is v2's start.
 */
export type HookTimes = ChorusTimes & { start: number; end: number };

/** sectionAt's pull-in lead (video.ts) */
const LEAD = 0.12;

export function hookTimes(ctx: SectionCtx, id: string, nextId: string): HookTimes {
  const T = chorusTimes(ctx, id);
  const [r0, r1] = ctx.clock.range(id);
  const first = ctx.clock.linesIn(id)[0];
  const next = ctx.clock.linesIn(nextId)[0];
  const [n0] = ctx.clock.range(nextId);
  const start = first && first.t0 < r0 ? Math.min(r0, first.t0 - LEAD) : r0;
  const end = next && next.t0 < n0 ? Math.min(r1, next.t0 - LEAD) : r1;
  return { ...T, start, end };
}

export const ch1Times = (ctx: SectionCtx) => hookTimes(ctx, 'ch1', 'v2');
