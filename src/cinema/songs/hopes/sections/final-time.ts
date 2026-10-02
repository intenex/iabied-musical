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
