import type { SectionCtx } from '../../../song.ts';
import { chorusTimes, type ChorusTimes } from '../../../heroes/mn-chorus.ts';

/**
 * Word times for builder B's ch1. Every hook word comes from the chorus kit's
 * lookup (heroes/mn-chorus.ts chorusTimes: by the LINE's text, the repeats by
 * nth, then the WORD's text; ch1's aligned seconds are its fallbacks). `start`
 * is when ch1 takes the screen (pre1's "Got a file on who you are" runs past
 * the bar line, so pre1 holds until it ends + 0.25 s); `end` is v2's start.
 */
export type HookTimes = ChorusTimes & { start: number; end: number };

/** sectionAt's pull-in lead (video.ts) */
const LEAD = 0.12;

/**
 * When a section really holds the screen (mirrors video.ts sectionAt): a sung
 * pickup pulls it in LEAD s before its first word; when the previous section's
 * last line runs past the bar line, the previous section keeps the screen until
 * that line ends + 0.25 s (never past this section's first word − LEAD).
 */
export function sectionSpan(ctx: SectionCtx, prevId: string | null, id: string, nextId: string | null) {
  const span = (sid: string) => {
    const [r0] = ctx.clock.range(sid);
    const first = ctx.clock.linesIn(sid)[0];
    if (first && first.t0 < r0) return Math.min(r0, first.t0 - LEAD);
    const secs = ctx.clock.score.sections;
    const i = secs.findIndex((s) => s.id === sid);
    const prev = i > 0 ? secs[i - 1].id : null;
    if (prev) {
      const pl = ctx.clock.linesIn(prev);
      const last = pl[pl.length - 1];
      if (last && first && last.t1 > r0) return Math.min(last.t1 + 0.25, first.t0 - LEAD);
    }
    return r0;
  };
  void prevId;
  const start = span(id);
  const end = nextId ? span(nextId) : ctx.clock.range(id)[1];
  return { start, end };
}

export function hookTimes(ctx: SectionCtx, id: string, nextId: string): HookTimes {
  const T = chorusTimes(ctx, id);
  const { start, end } = sectionSpan(ctx, null, id, nextId);
  return { ...T, start, end };
}

export const ch1Times = (ctx: SectionCtx) => hookTimes(ctx, 'ch1', 'v2');
