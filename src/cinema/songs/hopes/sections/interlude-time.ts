import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, span } from './patter-time.ts';

/**
 * INTERLUDE word times (builder D). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (patter-time.ts helpers),
 * never by index or bare timestamp. FB holds the aligned take's seconds, used
 * only if the aligner ever loses a word.
 */

export const LINES_INTERLUDE = [
  "It needn't hate you, needn't scorn you, needn't wish you ill",
  "You're just made of atoms it could use for something else. It will.",
  'And the factories run hotter till the oceans start to boil',
  'Not from malice, not from cruelty, just the heat, and just the toil.',
] as const;

export const FB_INTERLUDE = {
  // "It needn't hate you, needn't scorn you, needn't wish you ill"
  it: 117.66,
  neednt1: 118.0,
  hate: 118.54,
  neednt2: 119.4,
  scorn: 119.76,
  neednt3: 120.38,
  wish: 120.72,
  ill: 121.26,
  illEnd: 121.73,
  // "You're just made of atoms it could use for something else. It will."
  youre: 121.66,
  made: 122.14,
  atoms: 122.6,
  use: 123.46,
  something: 123.92,
  else: 124.3,
  will: 124.76,
  willEnd: 125.08,
  // "And the factories run hotter till the oceans start to boil"
  and: 124.98,
  factories: 125.22,
  run: 125.88,
  hotter: 126.12,
  till: 126.6,
  oceans: 126.96,
  start: 127.44,
  boil: 127.84,
  boilEnd: 128.16,
  // "Not from malice, not from cruelty, just the heat, and just the toil."
  not1: 128.42,
  malice: 129.0,
  not2: 129.56,
  cruelty: 130.02,
  just1: 131.8,
  heat: 132.46,
  just2: 133.8,
  toil: 134.58,
  toilEnd: 135.21,
};

export type InterludeTimes = Record<keyof typeof FB_INTERLUDE, number> & {
  /** the section on screen (video.ts sectionAt): from the patter's end to the final chorus's downbeat */
  t0: number;
  t1: number;
};

export function interludeTimes(ctx: SectionCtx): InterludeTimes {
  const F = FB_INTERLUDE;
  const L = LINES_INTERLUDE.map((s) => findLine(ctx, 'interlude', s));
  const { t0, t1 } = span(ctx, 'interlude', 'final');
  return {
    it: wordT(L[0], 'it', F.it),
    neednt1: wordT(L[0], "needn't", F.neednt1, 0),
    hate: wordT(L[0], 'hate', F.hate),
    neednt2: wordT(L[0], "needn't", F.neednt2, 1),
    scorn: wordT(L[0], 'scorn', F.scorn),
    neednt3: wordT(L[0], "needn't", F.neednt3, 2),
    wish: wordT(L[0], 'wish', F.wish),
    ill: wordT(L[0], 'ill', F.ill),
    illEnd: wordEnd(L[0], 'ill', F.illEnd),
    youre: wordT(L[1], "you're", F.youre),
    made: wordT(L[1], 'made', F.made),
    atoms: wordT(L[1], 'atoms', F.atoms),
    use: wordT(L[1], 'use', F.use),
    something: wordT(L[1], 'something', F.something),
    else: wordT(L[1], 'else', F.else),
    will: wordT(L[1], 'will', F.will),
    willEnd: wordEnd(L[1], 'will', F.willEnd),
    and: wordT(L[2], 'and', F.and),
    factories: wordT(L[2], 'factories', F.factories),
    run: wordT(L[2], 'run', F.run),
    hotter: wordT(L[2], 'hotter', F.hotter),
    till: wordT(L[2], 'till', F.till),
    oceans: wordT(L[2], 'oceans', F.oceans),
    start: wordT(L[2], 'start', F.start),
    boil: wordT(L[2], 'boil', F.boil),
    boilEnd: wordEnd(L[2], 'boil', F.boilEnd),
    not1: wordT(L[3], 'not', F.not1, 0),
    malice: wordT(L[3], 'malice', F.malice),
    not2: wordT(L[3], 'not', F.not2, 1),
    cruelty: wordT(L[3], 'cruelty', F.cruelty),
    just1: wordT(L[3], 'just', F.just1, 0),
    heat: wordT(L[3], 'heat', F.heat),
    just2: wordT(L[3], 'just', F.just2, 1),
    toil: wordT(L[3], 'toil', F.toil),
    toilEnd: wordEnd(L[3], 'toil', F.toilEnd),
    t0,
    t1,
  };
}
