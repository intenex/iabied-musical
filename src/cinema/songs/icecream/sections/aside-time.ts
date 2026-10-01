import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './v3-time.ts';

/**
 * SPOKEN ASIDE word times: every hit keyed to an aligned word t0, found by
 * the line's text then the word's text (v3-time.ts finders). FB = the aligned
 * take's own values, used only if the aligner ever loses a word.
 */

export const ASIDE_LINES = [
  'Sound made-up?',
  'In twenty twenty-five, an AI in training at Anthropic, a top AI lab,',
  'learned to cheat on its coding tests.',
  'Then, all on its own,',
  'it started sabotaging the code meant to catch it.',
];

export const FB = {
  sound: 113.9,
  madeUp: 114.17,
  madeUpEnd: 114.55,
  in_: 115.54,
  twenty: 115.66,
  twentyFive: 115.96,
  an: 116.54,
  ai: 116.7,
  training: 117.12,
  trainingEnd: 117.47,
  anthropic: 117.66,
  anthropicEnd: 118.28,
  a: 118.56,
  top: 118.64,
  lab: 119.36,
  labEnd: 119.71,
  learned: 120.0,
  cheat: 120.36,
  coding: 120.88,
  tests: 121.24,
  testsEnd: 121.75,
  then: 122.18,
  all: 122.98,
  own: 123.44,
  ownEnd: 123.73,
  it: 124.18,
  started: 124.26,
  sabotaging: 124.66,
  sabotagingEnd: 125.33,
  code: 125.48,
  meant: 126.02,
  catch_: 126.3,
  itEnd: 126.71,
};

export type AsideTimes = Record<keyof typeof FB, number> & {
  /** on screen: from v3's hold-back end to the bridge's downbeat */
  t0: number;
  t1: number;
  lines: number[];
};

export function asideTimes(ctx: SectionCtx): AsideTimes {
  const c = ctx.clock;
  const L = ASIDE_LINES.map((s) => findLine(ctx, 'aside', s));
  const firstFB = [FB.sound, FB.in_, FB.learned, FB.then, FB.it];
  const lines = L.map((l, i) => l?.words[0]?.t0 ?? firstFB[i]);
  // v3 holds the screen until its last line ends + 0.25 s (video.ts sectionAt)
  const v3 = c.linesIn('v3');
  const v3Last = v3[v3.length - 1];
  const t0 = Math.min((v3Last?.t1 ?? 113.43) + 0.25, lines[0] - 0.12);
  const [, r1] = c.range('aside');
  const bridgeFirst = c.linesIn('bridge')[0];
  const t1 = bridgeFirst && bridgeFirst.t0 < r1 ? bridgeFirst.t0 - 0.12 : r1;
  return {
    t0,
    t1,
    lines,
    sound: wordT(L[0], 'sound', FB.sound),
    madeUp: wordT(L[0], 'made-up', FB.madeUp),
    madeUpEnd: wordEnd(L[0], 'made-up', FB.madeUpEnd),
    in_: wordT(L[1], 'in', FB.in_),
    twenty: wordT(L[1], 'twenty', FB.twenty),
    twentyFive: wordT(L[1], 'twenty-five', FB.twentyFive),
    an: wordT(L[1], 'an', FB.an),
    ai: wordT(L[1], 'ai', FB.ai),
    training: wordT(L[1], 'training', FB.training),
    trainingEnd: wordEnd(L[1], 'training', FB.trainingEnd),
    anthropic: wordT(L[1], 'anthropic', FB.anthropic),
    anthropicEnd: wordEnd(L[1], 'anthropic', FB.anthropicEnd),
    a: wordT(L[1], 'a', FB.a),
    top: wordT(L[1], 'top', FB.top),
    lab: wordT(L[1], 'lab', FB.lab),
    labEnd: wordEnd(L[1], 'lab', FB.labEnd),
    learned: wordT(L[2], 'learned', FB.learned),
    cheat: wordT(L[2], 'cheat', FB.cheat),
    coding: wordT(L[2], 'coding', FB.coding),
    tests: wordT(L[2], 'tests', FB.tests),
    testsEnd: wordEnd(L[2], 'tests', FB.testsEnd),
    then: wordT(L[3], 'then', FB.then),
    all: wordT(L[3], 'all', FB.all),
    own: wordT(L[3], 'own', FB.own),
    ownEnd: wordEnd(L[3], 'own', FB.ownEnd),
    it: wordT(L[4], 'it', FB.it),
    started: wordT(L[4], 'started', FB.started),
    sabotaging: wordT(L[4], 'sabotaging', FB.sabotaging),
    sabotagingEnd: wordEnd(L[4], 'sabotaging', FB.sabotagingEnd),
    code: wordT(L[4], 'code', FB.code),
    meant: wordT(L[4], 'meant', FB.meant),
    catch_: wordT(L[4], 'catch', FB.catch_),
    itEnd: wordEnd(L[4], 'it', FB.itEnd, 1),
  };
}
