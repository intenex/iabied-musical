import type { SectionCtx } from '../../../song.ts';
import { hookTimes } from './ch1-time.ts';

/**
 * Word times for builder B's ch2: the same lookup as ch1 (ch1-time.ts,
 * heroes/mn-chorus.ts chorusTimes), in ch2's own singing. `end` is when the
 * bridge takes over; the beat cuts out after ch2's last "I'm here for you."
 */
export const ch2Times = (ctx: SectionCtx) => hookTimes(ctx, 'ch2', 'br');
