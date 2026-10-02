import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './bonus-time.ts';

/**
 * BRIDGE 1 word times (builder D): 2008, "Never!". Every hit is keyed to an
 * aligned word t0 found by line text, then word text (bonus-time.ts helpers).
 * FB_* are take 1's aligned seconds, used only if the aligner loses a word.
 */

/** bridge 1's lines exactly as the score sings them */
export const BR1_LINES = {
  back: 'Back in two thousand eight, the experts swore,',
  predict: '"Predict the shape a protein folds? Never!',
  thousand: "That's a thousand years of lab work!",
  far: 'Far too hard for any computer, however clever!"',
} as const;

export const FB_BR1 = {
  back: 122.36,
  two: 122.8,
  thousand0: 123.25,
  eight: 124.18,
  eightEnd: 124.34,
  the: 125.06,
  experts: 125.24,
  swore: 125.8,
  sworeEnd: 126.32,
  predict: 127.32,
  shape: 128.0,
  protein: 128.5,
  folds: 129.24,
  foldsEnd: 129.78,
  never: 130.06,
  neverEnd: 130.4,
  thats: 131.52,
  thousand: 131.84,
  years: 132.4,
  lab: 132.88,
  work: 133.2,
  workEnd: 133.44,
  far: 133.92,
  hard: 134.46,
  computer: 135.28,
  computerEnd: 135.84,
  however: 136.22,
  clever: 136.8,
  cleverEnd: 137.23,
};

export type Br1Times = Record<keyof typeof FB_BR1, number> & { t0: number; t1: number };

export function br1Times(ctx: SectionCtx): Br1Times {
  const F = FB_BR1;
  const a = findLine(ctx, 'br1', BR1_LINES.back);
  const b = findLine(ctx, 'br1', BR1_LINES.predict);
  const c = findLine(ctx, 'br1', BR1_LINES.thousand);
  const d = findLine(ctx, 'br1', BR1_LINES.far);
  const [t0, t1] = ctx.clock.range('br1');
  return {
    t0,
    t1,
    back: wordT(a, 'Back', F.back),
    two: wordT(a, 'two', F.two),
    thousand0: wordT(a, 'thousand', F.thousand0),
    eight: wordT(a, 'eight', F.eight),
    eightEnd: wordEnd(a, 'eight', F.eightEnd),
    the: wordT(a, 'the', F.the),
    experts: wordT(a, 'experts', F.experts),
    swore: wordT(a, 'swore', F.swore),
    sworeEnd: wordEnd(a, 'swore', F.sworeEnd),
    predict: wordT(b, 'Predict', F.predict),
    shape: wordT(b, 'shape', F.shape),
    protein: wordT(b, 'protein', F.protein),
    folds: wordT(b, 'folds', F.folds),
    foldsEnd: wordEnd(b, 'folds', F.foldsEnd),
    never: wordT(b, 'Never', F.never),
    neverEnd: wordEnd(b, 'Never', F.neverEnd),
    thats: wordT(c, "That's", F.thats),
    thousand: wordT(c, 'thousand', F.thousand),
    years: wordT(c, 'years', F.years),
    lab: wordT(c, 'lab', F.lab),
    work: wordT(c, 'work', F.work),
    workEnd: wordEnd(c, 'work', F.workEnd),
    far: wordT(d, 'Far', F.far),
    hard: wordT(d, 'hard', F.hard),
    computer: wordT(d, 'computer', F.computer),
    computerEnd: wordEnd(d, 'computer', F.computerEnd),
    however: wordT(d, 'however', F.however),
    clever: wordT(d, 'clever', F.clever),
    cleverEnd: wordEnd(d, 'clever', F.cleverEnd),
  };
}
