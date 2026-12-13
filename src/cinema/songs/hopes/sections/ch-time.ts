import type { SectionCtx } from '../../../song.ts';
import { lineOf, w0, first, lend, PULL_LEAD, HOLD_TAIL } from './v4-time.ts';
import { filmLine } from '../../../kit/i18n.ts';

/**
 * CHORUS WORD TIMES (builder C). Every hit in the chorus keys to an aligned
 * lyric word, found BY TEXT (line by its normalised text, then the word, the
 * k-th match when it repeats). FB holds the take's own times, used only if the
 * aligner ever loses a word.
 *
 * Lines:
 *   C1 (chorus)   "Oh, we have a hundred hopes and copes, and each one sounds so sweet!"
 *   C2 (her)      "And each is like a begging letter to a billionaire you'll never meet!"
 *   C3 (her)      "He isn't hunting for a reason, you're the one who's hunting, though!"
 *   C4 (everyone) "We would not be its favorite things!"
 *   C5 (her)      "No, no, no, no, no!"
 */

const FB = {
  v4end: 79.79, oh: 79.7, hundred: 80.66, hopes: 81.04, copes: 81.48, each1: 81.94, sweet: 82.78, c1end: 83.0,
  and2: 83.06, begging: 84.08, letter: 84.46, billionaire: 85.06, never: 85.82, meet: 86.08, c2end: 86.39,
  he: 86.46, isnt: 86.72, hunting: 87.06, reason: 87.82, youre: 88.34, one: 88.74, hunting2: 89.16, though: 89.6, c3end: 89.96,
  we: 90.32, not: 90.76, its: 91.16, favorite: 91.4, things: 92.24, c4end: 92.87,
  no: [92.72, 92.9, 93.1, 93.32, 93.52], c5end: 93.83, patterFirst: 93.92,
};

export interface ChTimes {
  start: number;
  end: number;
  L: [number, number, number, number, number];
  Lend: [number, number, number, number, number];
  oh: number; hundred: number; hopes: number; copes: number; each1: number; sweet: number;
  and2: number; begging: number; letter: number; billionaire: number; never: number; meet: number;
  he: number; isnt: number; hunting: number; reason: number; youre: number; one: number; hunting2: number; though: number;
  we: number; not: number; its: number; favorite: number; things: number;
  /** the five "no"s */
  no: number[];
  /** when the read-along's copy of C1 has ended, in the language on screen: its last printed word's end, or
   *  LAST_WORD_STAY after that word's start if that is later (kit/lyrics.ts `windowOf`: a line is never gone before this) */
  c1Shown: number;
}
/** the read-along keeps a line until its last word has been lit this long (kit/lyrics.ts `windowOf`) */
const LAST_WORD_STAY = 0.25;

export function chTimes(ctx: SectionCtx): ChTimes {
  const c = ctx.clock;
  const lines = c.linesIn('ch');
  const C1 = lineOf(lines, 'Oh, we have a hundred hopes and copes, and each one sounds so sweet!');
  const C2 = lineOf(lines, "And each is like a begging letter to a billionaire you'll never meet!");
  const C3 = lineOf(lines, "He isn't hunting for a reason, you're the one who's hunting, though!");
  const C4 = lineOf(lines, 'We would not be its favorite things!');
  const C5 = lineOf(lines, 'No, no, no, no, no!');
  // screen span, as video.ts sectionAt decides it
  const v4 = c.linesIn('v4');
  const v4end = lend(v4[v4.length - 1], FB.v4end);
  const patterFirst = first(c.linesIn('patter')[0], FB.patterFirst);
  const myFirst = first(C1, FB.oh);
  const myLast = lend(C5, FB.c5end);
  const start = Math.min(v4end + HOLD_TAIL, myFirst - PULL_LEAD);
  const end = Math.min(myLast + HOLD_TAIL, patterFirst - PULL_LEAD);
  // C1 as printed (the translated line carries its own units, timed on the English words)
  const p1 = C1 ? filmLine(C1).words : [];
  const p1Last = p1[p1.length - 1];
  const c1End = lend(C1, FB.c1end);
  return {
    start,
    end,
    c1Shown: p1Last ? Math.max(c1End, p1Last.t1, p1Last.t0 + LAST_WORD_STAY) : Math.max(c1End, FB.sweet + LAST_WORD_STAY),
    L: [myFirst, first(C2, FB.and2), first(C3, FB.he), first(C4, FB.we), first(C5, FB.no[0])],
    Lend: [lend(C1, FB.c1end), lend(C2, FB.c2end), lend(C3, FB.c3end), lend(C4, FB.c4end), myLast],
    oh: myFirst,
    hundred: w0(C1, 'hundred', FB.hundred),
    hopes: w0(C1, 'hopes', FB.hopes),
    copes: w0(C1, 'copes', FB.copes),
    each1: w0(C1, 'each', FB.each1),
    sweet: w0(C1, 'sweet', FB.sweet),
    and2: first(C2, FB.and2),
    begging: w0(C2, 'begging', FB.begging),
    letter: w0(C2, 'letter', FB.letter),
    billionaire: w0(C2, 'billionaire', FB.billionaire),
    never: w0(C2, 'never', FB.never),
    meet: w0(C2, 'meet', FB.meet),
    he: first(C3, FB.he),
    isnt: w0(C3, ["isn't", 'isnt'], FB.isnt),
    hunting: w0(C3, 'hunting', FB.hunting, 0),
    reason: w0(C3, 'reason', FB.reason),
    youre: w0(C3, ["you're", 'youre'], FB.youre),
    one: w0(C3, 'one', FB.one),
    hunting2: w0(C3, 'hunting', FB.hunting2, 1),
    though: w0(C3, 'though', FB.though),
    we: first(C4, FB.we),
    not: w0(C4, 'not', FB.not),
    its: w0(C4, 'its', FB.its),
    favorite: w0(C4, ['favorite', 'favourite'], FB.favorite),
    things: w0(C4, 'things', FB.things),
    no: [0, 1, 2, 3, 4].map((k) => w0(C5, 'no', FB.no[k], k)),
  };
}
