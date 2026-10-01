import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './intro-time.ts';

/**
 * OUTRO word times (builder B). The take sings the last word twice: "Ice cream"
 * as the music box winds down (171.55), then once more alone (176.35). Lines
 * are found by text (the nth occurrence), words by text; FB = the aligned
 * take's seconds, used only if the aligner ever loses a word.
 */
export const FB_OUTRO = {
  ice1: 171.55,
  cream1: 172.08,
  cream1End: 172.52,
  ice2: 176.35,
  cream2: 176.86,
  cream2End: 177.05,
};

export type OutroTimes = Record<keyof typeof FB_OUTRO, number> & { t0: number; t1: number };

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const L1 = findLine(ctx, 'outro', 'Ice cream', 0);
  const L2 = findLine(ctx, 'outro', 'Ice cream', 1);
  const [t0, t1] = ctx.clock.range('outro');
  return {
    ice1: wordT(L1, 'ice', F.ice1),
    cream1: wordT(L1, 'cream', F.cream1),
    cream1End: wordEnd(L1, 'cream', F.cream1End),
    ice2: wordT(L2, 'ice', F.ice2),
    cream2: wordT(L2, 'cream', F.cream2),
    cream2End: wordEnd(L2, 'cream', F.cream2End),
    t0,
    t1,
  };
}
