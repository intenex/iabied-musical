import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './bonus-time.ts';

/**
 * BRIDGE 2 word times (builder D): AlphaFold, the Nobel, "Nature's just the
 * floor!". Every hit is keyed to an aligned word t0 found by line text, then
 * word text (bonus-time.ts helpers). FB_* are take 1's aligned seconds, used
 * only if the aligner loses a word.
 */

/** bridge 2's lines exactly as the score sings them */
export const BR2_LINES = {
  alpha: 'AlphaFold!',
  narrow: '(A narrow little AI!)',
  nobel: 'Nobel Prize!',
  year: '(Twenty twenty-four!)',
  life: 'If life can do it, folks, a mind can do it, and do more',
  floor: "Nature's just the floor!",
} as const;

export const FB_BR2 = {
  alpha: 138.42,
  alphaEnd: 139.32,
  narrowA: 139.82,
  narrow: 139.98,
  ai: 140.66,
  aiEnd: 141.04,
  nobel: 141.34,
  prize: 141.82,
  prizeEnd: 142.45,
  twenty: 142.58,
  twentyFour: 143.29,
  twentyFourEnd: 143.88,
  if: 143.92,
  life: 144.12,
  folks: 145.1,
  mind: 145.5,
  and: 146.46,
  more: 146.86,
  moreEnd: 147.24,
  natures: 148.28,
  just: 149.0,
  floor: 149.56,
  floorEnd: 150.95,
};

export type Br2Times = Record<keyof typeof FB_BR2, number> & { t0: number; t1: number };

export function br2Times(ctx: SectionCtx): Br2Times {
  const F = FB_BR2;
  const a = findLine(ctx, 'br2', BR2_LINES.alpha);
  const b = findLine(ctx, 'br2', BR2_LINES.narrow);
  const c = findLine(ctx, 'br2', BR2_LINES.nobel);
  const d = findLine(ctx, 'br2', BR2_LINES.year);
  const e = findLine(ctx, 'br2', BR2_LINES.life);
  const f = findLine(ctx, 'br2', BR2_LINES.floor);
  const [t0, t1] = ctx.clock.range('br2');
  return {
    t0,
    t1,
    alpha: wordT(a, 'AlphaFold', F.alpha),
    alphaEnd: wordEnd(a, 'AlphaFold', F.alphaEnd),
    narrowA: wordT(b, 'A', F.narrowA),
    narrow: wordT(b, 'narrow', F.narrow),
    ai: wordT(b, 'AI', F.ai),
    aiEnd: wordEnd(b, 'AI', F.aiEnd),
    nobel: wordT(c, 'Nobel', F.nobel),
    prize: wordT(c, 'Prize', F.prize),
    prizeEnd: wordEnd(c, 'Prize', F.prizeEnd),
    twenty: wordT(d, 'Twenty', F.twenty),
    twentyFour: wordT(d, 'twenty-four', F.twentyFour),
    twentyFourEnd: wordEnd(d, 'twenty-four', F.twentyFourEnd),
    if: wordT(e, 'If', F.if),
    life: wordT(e, 'life', F.life),
    folks: wordT(e, 'folks', F.folks),
    mind: wordT(e, 'mind', F.mind),
    and: wordT(e, 'and', F.and),
    more: wordT(e, 'more', F.more),
    moreEnd: wordEnd(e, 'more', F.moreEnd),
    natures: wordT(f, "Nature's", F.natures),
    just: wordT(f, 'just', F.just),
    floor: wordT(f, 'floor', F.floor),
    floorEnd: wordEnd(f, 'floor', F.floorEnd),
  };
}
