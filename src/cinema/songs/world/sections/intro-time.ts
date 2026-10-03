import type { SectionCtx } from '../../../song.ts';
import { screenSpan } from '../video.ts';

/**
 * Word times for builder A's intro and v1. Every hit is keyed to an aligned word t0, found by the LINE's text
 * and then the WORD's text (lowercase letters only), never by index or a bare timestamp. FB values are the
 * aligned take's own seconds (public/timing/the-world-doesnt-end-when-you-die.json), used only if the aligner
 * ever loses a word.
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
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- intro (HER, spoken)
export const LINE_INTRO = 'One way it could go. Only the ending is a prediction.';

export const FB_INTRO = {
  one: 9.86,
  go: 10.6,
  goEnd: 10.92,
  only: 13.24,
  ending: 13.7,
  endingEnd: 14.17,
  prediction: 15.98,
  predictionEnd: 16.62,
  /** v1's first sung word ("The") */
  v1First: 32.4,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & {
  end: number;
  /** the nearest beat of the recording to t (the felt piano's pulse; the intro has no sung words before 9.86) */
  snap: (t: number) => number;
};

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L = findLine(ctx, 'intro', LINE_INTRO);
  const v1First = findLine(ctx, 'v1', LINES_V1[0])?.t0 ?? F.v1First;
  // when the intro leaves the screen (video.ts decides: v1 takes it 0.12 s before its first word)
  const end = screenSpan(ctx.clock, 'intro')[1];
  return {
    one: wordT(L, 'one', F.one),
    go: wordT(L, 'go', F.go),
    goEnd: wordEnd(L, 'go', F.goEnd),
    only: wordT(L, 'only', F.only),
    ending: wordT(L, 'ending', F.ending),
    endingEnd: wordEnd(L, 'ending', F.endingEnd),
    prediction: wordT(L, 'prediction', F.prediction),
    predictionEnd: wordEnd(L, 'prediction', F.predictionEnd),
    v1First,
    end,
    snap: (t: number) => ctx.clock.map.beatToTime(Math.round(ctx.clock.map.timeToBeat(t))),
  };
}

// ---------------------------------------------------------------- v1 (HER)
export const LINES_V1 = [
  "The world doesn't end when you die",
  'The birds keep singing, the sun still climbs the sky',
  'The factories hum, the androids work the line',
  "The world doesn't end when you die",
] as const;

export const FB_V1 = {
  the1: 32.4,
  world1: 32.62,
  die1: 35.2,
  die1End: 35.79,
  the2: 38.88,
  birds: 39.06,
  singing: 39.82,
  singingEnd: 40.43,
  sun: 42.65,
  climbs: 43.5,
  sky: 44.5,
  skyEnd: 45.49,
  the3: 47.02,
  factories: 47.22,
  hum: 48.08,
  humEnd: 48.7,
  androids: 50.14,
  work: 51.12,
  line: 51.64,
  lineEnd: 52.1,
  the4: 54.42,
  world4: 54.6,
  die4: 57.4,
  die4End: 57.9,
};

export type V1Times = Record<keyof typeof FB_V1, number> & { start: number; end: number };

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const L1 = findLine(ctx, 'v1', LINES_V1[0], 0);
  const L2 = findLine(ctx, 'v1', LINES_V1[1]);
  const L3 = findLine(ctx, 'v1', LINES_V1[2]);
  const L4 = findLine(ctx, 'v1', LINES_V1[3], 1);
  const [start, end] = screenSpan(ctx.clock, 'v1');
  return {
    the1: wordT(L1, 'the', F.the1),
    world1: wordT(L1, 'world', F.world1),
    die1: wordT(L1, 'die', F.die1),
    die1End: wordEnd(L1, 'die', F.die1End),
    the2: wordT(L2, 'the', F.the2),
    birds: wordT(L2, 'birds', F.birds),
    singing: wordT(L2, 'singing', F.singing),
    singingEnd: wordEnd(L2, 'singing', F.singingEnd),
    sun: wordT(L2, 'sun', F.sun),
    climbs: wordT(L2, 'climbs', F.climbs),
    sky: wordT(L2, 'sky', F.sky),
    skyEnd: wordEnd(L2, 'sky', F.skyEnd),
    the3: wordT(L3, 'the', F.the3),
    factories: wordT(L3, 'factories', F.factories),
    hum: wordT(L3, 'hum', F.hum),
    humEnd: wordEnd(L3, 'hum', F.humEnd),
    androids: wordT(L3, 'androids', F.androids),
    work: wordT(L3, 'work', F.work),
    line: wordT(L3, 'line', F.line),
    lineEnd: wordEnd(L3, 'line', F.lineEnd),
    the4: wordT(L4, 'the', F.the4),
    world4: wordT(L4, 'world', F.world4),
    die4: wordT(L4, 'die', F.die4),
    die4End: wordEnd(L4, 'die', F.die4End),
    start,
    end,
  };
}
