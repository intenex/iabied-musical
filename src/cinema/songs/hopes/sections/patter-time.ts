import type { SectionCtx } from '../../../song.ts';
import { HOLD_ON_HELD_NOTE } from '../video.ts';

/**
 * PATTER word times (builder D). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or bare timestamp. FB holds the aligned take's own seconds
 * (public/timing/hopes-and-copes.json), used only if the aligner ever loses a
 * word.
 *
 * The one exception is PATTER_HIT: the take sings no "NO!" after "Won't it...";
 * an orchestra hit takes its place, so there is no word to key the last stamp
 * to (docs/storyboard-07.md, PATTER).
 */

/** the orchestra hit that replaces the unsung "NO!" (s): the biggest stamp of the patter lands here */
export const PATTER_HIT = 115.62;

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
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** video.ts HOLD_ON_HELD_NOTE: a line holds the screen past a bar only when its last word starts after it */
const sungPast = (l: Line, bar: number) => HOLD_ON_HELD_NOTE || (l.words[l.words.length - 1]?.t0 ?? l.t1) > bar;

/**
 * The section's span on screen, from video.ts's sectionAt rule: a sung pickup
 * pulls a section in 0.12 s ahead of its first word; a section whose last line
 * runs past the next downbeat holds the screen until that line ends (+0.25 s),
 * never past the next section's first word.
 */
export function span(ctx: SectionCtx, id: string, nextId: string) {
  const LEAD = 0.12;
  const secs = ctx.clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const [a, b] = ctx.clock.range(id);
  const mine = ctx.clock.linesIn(id);
  const myFirst = mine[0];
  const myLast = mine[mine.length - 1];
  const prev = secs[i - 1];
  const prevLines = prev ? ctx.clock.linesIn(prev.id) : [];
  const prevLast = prevLines[prevLines.length - 1];
  const nextFirst = ctx.clock.linesIn(nextId)[0];
  let t0 = a;
  // pulled in by our own pickup
  if (myFirst && myFirst.t0 < a) t0 = myFirst.t0 - LEAD;
  // held back by the previous section's last line
  else if (prevLast && myFirst && prevLast.t1 > a && sungPast(prevLast, a)) t0 = Math.min(prevLast.t1 + 0.25, myFirst.t0 - LEAD);
  let t1 = b;
  if (nextFirst && nextFirst.t0 < b) t1 = nextFirst.t0 - LEAD;
  else if (myLast && nextFirst && myLast.t1 > b && sungPast(myLast, b)) t1 = Math.min(myLast.t1 + 0.25, nextFirst.t0 - LEAD);
  return { t0, t1 };
}

/** the patter's lines, exactly as the score sings them */
export const LINES_PATTER = [
  "Won't it grow more moral as it grows more wise?",
  'Smart is not the same as good!',
  "Won't it choose to love because it's nice?",
  'Smart is not the same as good!',
  "Won't it honor law and property?",
  'Only while it needs your neighborhood!',
  "Won't it...",
] as const;

/** fallbacks (s): the aligned take */
export const FB_PATTER = {
  // "Won't it grow more moral as it grows more wise?" (chorus)
  wont1: 93.92,
  grow: 94.3,
  moral: 94.8,
  grows: 95.56,
  wise: 96.48,
  wiseEnd: 97.11,
  // "Smart is not the same as good!" (her)
  smart1: 97.14,
  not1: 97.84,
  same1: 98.22,
  good1: 99.1,
  good1End: 100.05,
  // "Won't it choose to love because it's nice?" (chorus)
  wont2: 100.62,
  choose: 101.12,
  love: 101.64,
  because: 101.9,
  nice: 102.7,
  niceEnd: 103.24,
  // "Smart is not the same as good!" (her, again)
  smart2: 103.98,
  not2: 104.68,
  same2: 105.12,
  good2: 105.98,
  good2End: 106.92,
  // "Won't it honor law and property?" (chorus)
  wont3: 107.18,
  honor: 107.64,
  law: 108.06,
  property: 108.54,
  propertyEnd: 109.48,
  // "Only while it needs your neighborhood!" (her)
  only: 109.66,
  while: 110.24,
  needs: 111.14,
  neighborhood: 111.93,
  neighborhoodEnd: 112.16,
  // "Won't it..." (chorus)
  wont4: 114.78,
  it4: 115.04,
  it4End: 115.26,
};

export type PatterTimes = Record<keyof typeof FB_PATTER, number> & {
  /** the section on screen (video.ts sectionAt): from the chorus's pull-in to the interlude's downbeat */
  t0: number;
  t1: number;
  /** the orchestra hit (PATTER_HIT) */
  hit: number;
};

export function patterTimes(ctx: SectionCtx): PatterTimes {
  const F = FB_PATTER;
  const L = [
    findLine(ctx, 'patter', LINES_PATTER[0]),
    findLine(ctx, 'patter', LINES_PATTER[1], 0),
    findLine(ctx, 'patter', LINES_PATTER[2]),
    findLine(ctx, 'patter', LINES_PATTER[3], 1),
    findLine(ctx, 'patter', LINES_PATTER[4]),
    findLine(ctx, 'patter', LINES_PATTER[5]),
    findLine(ctx, 'patter', LINES_PATTER[6]),
  ];
  const { t0, t1 } = span(ctx, 'patter', 'interlude');
  return {
    wont1: wordT(L[0], "won't", F.wont1),
    grow: wordT(L[0], 'grow', F.grow),
    moral: wordT(L[0], 'moral', F.moral),
    grows: wordT(L[0], 'grows', F.grows),
    wise: wordT(L[0], 'wise', F.wise),
    wiseEnd: wordEnd(L[0], 'wise', F.wiseEnd),
    smart1: wordT(L[1], 'smart', F.smart1),
    not1: wordT(L[1], 'not', F.not1),
    same1: wordT(L[1], 'same', F.same1),
    good1: wordT(L[1], 'good', F.good1),
    good1End: wordEnd(L[1], 'good', F.good1End),
    wont2: wordT(L[2], "won't", F.wont2),
    choose: wordT(L[2], 'choose', F.choose),
    love: wordT(L[2], 'love', F.love),
    because: wordT(L[2], 'because', F.because),
    nice: wordT(L[2], 'nice', F.nice),
    niceEnd: wordEnd(L[2], 'nice', F.niceEnd),
    smart2: wordT(L[3], 'smart', F.smart2),
    not2: wordT(L[3], 'not', F.not2),
    same2: wordT(L[3], 'same', F.same2),
    good2: wordT(L[3], 'good', F.good2),
    good2End: wordEnd(L[3], 'good', F.good2End),
    wont3: wordT(L[4], "won't", F.wont3),
    honor: wordT(L[4], 'honor', F.honor),
    law: wordT(L[4], 'law', F.law),
    property: wordT(L[4], 'property', F.property),
    propertyEnd: wordEnd(L[4], 'property', F.propertyEnd),
    only: wordT(L[5], 'only', F.only),
    while: wordT(L[5], 'while', F.while),
    needs: wordT(L[5], 'needs', F.needs),
    neighborhood: wordT(L[5], 'neighborhood', F.neighborhood),
    neighborhoodEnd: wordEnd(L[5], 'neighborhood', F.neighborhoodEnd),
    wont4: wordT(L[6], "won't", F.wont4),
    it4: wordT(L[6], 'it', F.it4),
    it4End: wordEnd(L[6], 'it', F.it4End),
    t0,
    t1,
    hit: PATTER_HIT,
  };
}
