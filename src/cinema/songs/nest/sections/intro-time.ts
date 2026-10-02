import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder A's sections (intro, outro). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or bare timestamp. FB values are the
 * aligned take's own seconds, used only if the aligner ever loses a word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- intro
/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  once: 4.58,
  faraway: 6.7,
  star: 7.3,
  starEnd: 7.7,
  there: 8.64,
  people: 9.08,
  birds1: 9.64,
  birds1End: 10.13,
  and: 11.62,
  birds2: 11.88,
  nest: 12.76,
  right: 13.58,
  rightEnd: 13.86,
  prime: 14.82,
  stones: 15.64,
  stonesEnd: 16.19,
  two: 18.34,
  three: 18.56,
  five: 18.86,
  seven: 19.22,
  never1: 20.0,
  four: 20.28,
  never2: 20.62,
  six: 20.96,
  sixEnd: 21.18,
  to: 22.96,
  bird: 23.22,
  that: 24.74,
  wasnt: 24.9,
  rule: 25.3,
  ruleEnd: 25.56,
  it: 27.52,
  felt: 27.86,
  correct: 28.12,
  correctEnd: 28.61,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & { t0: number; t1: number };

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L1 = findLine(ctx, 'intro', 'Once, around a faraway star, there lived a people of birds.');
  const L2 = findLine(ctx, 'intro', 'And the birds believed a nest was only right if it held a prime number of stones.');
  const L3 = findLine(ctx, 'intro', 'Two. Three. Five. Seven. Never four. Never six.');
  const L4 = findLine(ctx, 'intro', "To a bird, that wasn't a rule. It just felt... correct.");
  const v1 = ctx.clock.linesIn('v1')[0];
  return {
    once: wordT(L1, 'once', F.once),
    faraway: wordT(L1, 'faraway', F.faraway),
    star: wordT(L1, 'star', F.star),
    starEnd: wordEnd(L1, 'star', F.starEnd),
    there: wordT(L1, 'there', F.there),
    people: wordT(L1, 'people', F.people),
    birds1: wordT(L1, 'birds', F.birds1),
    birds1End: wordEnd(L1, 'birds', F.birds1End),
    and: wordT(L2, 'and', F.and),
    birds2: wordT(L2, 'birds', F.birds2),
    nest: wordT(L2, 'nest', F.nest),
    right: wordT(L2, 'right', F.right),
    rightEnd: wordEnd(L2, 'right', F.rightEnd),
    prime: wordT(L2, 'prime', F.prime),
    stones: wordT(L2, 'stones', F.stones),
    stonesEnd: wordEnd(L2, 'stones', F.stonesEnd),
    two: wordT(L3, 'two', F.two),
    three: wordT(L3, 'three', F.three),
    five: wordT(L3, 'five', F.five),
    seven: wordT(L3, 'seven', F.seven),
    never1: wordT(L3, 'never', F.never1, 0),
    four: wordT(L3, 'four', F.four),
    never2: wordT(L3, 'never', F.never2, 1),
    six: wordT(L3, 'six', F.six),
    sixEnd: wordEnd(L3, 'six', F.sixEnd),
    to: wordT(L4, 'to', F.to),
    bird: wordT(L4, 'bird', F.bird),
    that: wordT(L4, 'that', F.that),
    wasnt: wordT(L4, "wasn't", F.wasnt),
    rule: wordT(L4, 'rule', F.rule),
    ruleEnd: wordEnd(L4, 'rule', F.ruleEnd),
    it: wordT(L4, 'it', F.it),
    felt: wordT(L4, 'felt', F.felt),
    correct: wordT(L4, 'correct', F.correct),
    correctEnd: wordEnd(L4, 'correct', F.correctEnd),
    t0: 0,
    // video.ts keeps the intro on screen until v1's first word - 0.12
    t1: v1 ? v1.t0 - 0.12 : 31.8,
  };
}

// ---------------------------------------------------------------- outro
export const FB_OUTRO = {
  do: 230.94,
  think: 231.18,
  figure: 231.56,
  time: 232.3,
  timeEnd: 232.62,
  i: 234.76,
  hope: 234.82,
  so: 235.1,
  soEnd: 235.24,
};

export type OutroTimes = Record<keyof typeof FB_OUTRO, number> & { t0: number; t1: number };

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const L1 = findLine(ctx, 'outro', "Do you think they'll figure it out in time?");
  const L2 = findLine(ctx, 'outro', '...I hope so.');
  const ch3 = ctx.clock.linesIn('ch3');
  const last = ch3[ch3.length - 1];
  const [r0, r1] = ctx.clock.range('outro');
  return {
    do: wordT(L1, 'do', F.do),
    think: wordT(L1, 'think', F.think),
    figure: wordT(L1, 'figure', F.figure),
    time: wordT(L1, 'time', F.time),
    timeEnd: wordEnd(L1, 'time', F.timeEnd),
    i: wordT(L2, 'i', F.i),
    hope: wordT(L2, 'hope', F.hope),
    so: wordT(L2, 'so', F.so),
    soEnd: wordEnd(L2, 'so', F.soEnd),
    // video.ts hold-back: ch3 keeps the screen until its last line ends + 0.25
    t0: last && last.t1 > r0 ? last.t1 + 0.25 : r0,
    t1: r1,
  };
}
