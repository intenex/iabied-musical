import type { SectionCtx } from '../../../song.ts';
import { findLine, wordEnd, wordT } from './coda-time.ts';

/**
 * FINAL CHORUS word times (builder E): "We would not be its favorite things!" ×2
 * (everyone). Keyed by line text + word text (coda-time.ts helpers); FB_FINAL is
 * the aligned take, used only if the aligner loses a word.
 */

export const FINAL_LINE = 'We would not be its favorite things!';

export const FB_FINAL = {
  we: 138.32,
  would: 138.62,
  not: 138.92,
  be: 139.16,
  favorite: 139.58,
  things: 140.56,
  thingsEnd: 141.19,
  we2: 142.0,
  not2: 142.44,
  favorite2: 143.33,
  things2: 144.54,
  things2End: 145.49,
};

export type FinalTimes = Record<keyof typeof FB_FINAL, number> & {
  /** the section on screen: from the final chorus's bar line (the orchestra swelling in) to the coda's bar line */
  t0: number;
  t1: number;
};

export function finalTimes(ctx: SectionCtx): FinalTimes {
  const F = FB_FINAL;
  const a = findLine(ctx, 'final', FINAL_LINE, 0);
  const b = findLine(ctx, 'final', FINAL_LINE, 1);
  const [t0, t1] = ctx.clock.range('final');
  return {
    t0,
    t1,
    we: wordT(a, 'We', F.we),
    would: wordT(a, 'would', F.would),
    not: wordT(a, 'not', F.not),
    be: wordT(a, 'be', F.be),
    favorite: wordT(a, 'favorite', F.favorite),
    things: wordT(a, 'things', F.things),
    thingsEnd: wordEnd(a, 'things', F.thingsEnd),
    we2: wordT(b, 'We', F.we2),
    not2: wordT(b, 'not', F.not2),
    favorite2: wordT(b, 'favorite', F.favorite2),
    things2: wordT(b, 'things', F.things2),
    things2End: wordEnd(b, 'things', F.things2End),
  };
}

/** final B starts this long before the second "We" */
export const B_LEAD = 0.35;
/** the procession's lanes (final-stream.ts) start this long before their word, so the first letters come up into frame on it */
const LANE_LEAD = 0.2;
/**
 * When each lane starts, innermost (0) to outermost: the two outer lanes under the swell before anyone sings (the stage
 * shot), then one per sung word, the innermost closing round the door as "favorite" lands.
 */
export function streamLaunches(T: Pick<FinalTimes, 't0' | 'we' | 'would' | 'not' | 'be' | 'favorite'>): number[] {
  return [T.favorite, T.be, T.not, T.would, T.we].map((w) => w - LANE_LEAD).concat([T.t0 + 0.75, T.t0 + 0.2]);
}
/** when the lanes are full, the last letter just off its foot: the cut to final B */
export const streamEnd = (T: Pick<FinalTimes, 'we2'>) => T.we2 - B_LEAD;
