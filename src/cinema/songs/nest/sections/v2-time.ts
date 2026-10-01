import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, span } from './v1-time.ts';

/**
 * VERSE 2 word times (builder B). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (v1-time.ts helpers),
 * never by index or bare timestamp. FB holds the aligned take's seconds, used
 * only if the aligner ever loses a word.
 */

export const LINES_V2 = [
  'Oh, I think the sky is full of minds that never cared',
  'Never counted stones at all, just built their lives up there',
  "Ask them, and they'd know at once that four's the wrong amount",
  "Knowing's not the same as caring. They just don't care to count.",
] as const;

export const FB_V2 = {
  oh: 55.74,
  think: 56.3,
  sky: 56.82,
  full: 57.8,
  minds: 58.38,
  never: 59.34,
  cared: 59.84,
  caredEnd: 60.36,
  never2: 61.45,
  counted: 62.0,
  stones: 62.72,
  all: 63.68,
  just: 64.12,
  built: 64.48,
  lives: 65.1,
  there: 65.82,
  thereEnd: 66.31,
  ask: 67.44,
  them: 67.86,
  know: 68.9,
  once: 69.5,
  fours: 70.24,
  wrong: 71.18,
  amount: 71.74,
  amountEnd: 72.08,
  knowing: 73.4,
  not: 74.0,
  same: 74.76,
  caring: 75.46,
  they: 76.28,
  dont: 76.78,
  care: 77.16,
  count: 77.92,
  countEnd: 78.46,
};

export type V2Times = Record<keyof typeof FB_V2, number> & { t0: number; t1: number };

export function v2Times(ctx: SectionCtx): V2Times {
  const F = FB_V2;
  const L = LINES_V2.map((s) => findLine(ctx, 'v2', s));
  const { t0, t1 } = span(ctx, 'v2', 'ch1');
  return {
    oh: wordT(L[0], 'oh', F.oh),
    think: wordT(L[0], 'think', F.think),
    sky: wordT(L[0], 'sky', F.sky),
    full: wordT(L[0], 'full', F.full),
    minds: wordT(L[0], 'minds', F.minds),
    never: wordT(L[0], 'never', F.never),
    cared: wordT(L[0], 'cared', F.cared),
    caredEnd: wordEnd(L[0], 'cared', F.caredEnd),
    never2: wordT(L[1], 'never', F.never2),
    counted: wordT(L[1], 'counted', F.counted),
    stones: wordT(L[1], 'stones', F.stones),
    all: wordT(L[1], 'all', F.all),
    just: wordT(L[1], 'just', F.just),
    built: wordT(L[1], 'built', F.built),
    lives: wordT(L[1], 'lives', F.lives),
    there: wordT(L[1], 'there', F.there),
    thereEnd: wordEnd(L[1], 'there', F.thereEnd),
    ask: wordT(L[2], 'ask', F.ask),
    them: wordT(L[2], 'them', F.them),
    know: wordT(L[2], 'know', F.know),
    once: wordT(L[2], 'once', F.once),
    fours: wordT(L[2], "four's", F.fours),
    wrong: wordT(L[2], 'wrong', F.wrong),
    amount: wordT(L[2], 'amount', F.amount),
    amountEnd: wordEnd(L[2], 'amount', F.amountEnd),
    knowing: wordT(L[3], "knowing's", F.knowing),
    not: wordT(L[3], 'not', F.not),
    same: wordT(L[3], 'same', F.same),
    caring: wordT(L[3], 'caring', F.caring),
    they: wordT(L[3], 'they', F.they),
    dont: wordT(L[3], "don't", F.dont),
    care: wordT(L[3], 'care', F.care),
    count: wordT(L[3], 'count', F.count),
    countEnd: wordEnd(L[3], 'count', F.countEnd),
    t0,
    t1,
  };
}
