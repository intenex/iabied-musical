import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder A's intro. Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or a bare timestamp. FB values are the aligned take's own
 * seconds (public/timing/could-a-superintelligence-do-that.json), used only if
 * the aligner ever loses a word.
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

// ---------------------------------------------------------------- intro (THE ANNOUNCER, spoken)
export const LINES_INTRO = [
  'Live from Studio Nine,',
  "it's the quiz show where we ask if a superintelligent AI could really pull off the scary stuff,",
  'and the answer is always YES!',
  'Please welcome your hostess!',
] as const;

/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  live: 1.96,
  studio: 2.8,
  nine: 3.28,
  nineEnd: 3.68,
  its: 4.04,
  quiz: 4.3,
  show: 4.66,
  where: 5.0,
  ask: 5.38,
  if: 5.64,
  a: 5.76,
  superintelligent: 6.0,
  ai: 6.98,
  could: 7.42,
  really: 7.7,
  pull: 8.04,
  scary: 8.64,
  stuff: 9.08,
  stuffEnd: 9.5,
  and: 9.98,
  answer: 10.24,
  is: 10.96,
  always: 11.14,
  yes: 11.98,
  yesEnd: 12.36,
  please: 13.93,
  welcome: 14.58,
  your: 15.08,
  hostess: 15.4,
  hostessEnd: 16.16,
  /** ch1's first word ("Could"): the intro hands over 0.12 s before it (video.ts sectionAt) */
  ch1First: 21.12,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & { end: number };

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L = LINES_INTRO.map((s) => findLine(ctx, 'intro', s));
  const ch1First = ctx.clock.linesIn('ch1')[0]?.t0 ?? F.ch1First;
  return {
    live: wordT(L[0], 'live', F.live),
    studio: wordT(L[0], 'studio', F.studio),
    nine: wordT(L[0], 'nine', F.nine),
    nineEnd: wordEnd(L[0], 'nine', F.nineEnd),
    its: wordT(L[1], "it's", F.its),
    quiz: wordT(L[1], 'quiz', F.quiz),
    show: wordT(L[1], 'show', F.show),
    where: wordT(L[1], 'where', F.where),
    ask: wordT(L[1], 'ask', F.ask),
    if: wordT(L[1], 'if', F.if),
    a: wordT(L[1], 'a', F.a),
    superintelligent: wordT(L[1], 'superintelligent', F.superintelligent),
    ai: wordT(L[1], 'ai', F.ai),
    could: wordT(L[1], 'could', F.could),
    really: wordT(L[1], 'really', F.really),
    pull: wordT(L[1], 'pull', F.pull),
    scary: wordT(L[1], 'scary', F.scary),
    stuff: wordT(L[1], 'stuff', F.stuff),
    stuffEnd: wordEnd(L[1], 'stuff', F.stuffEnd),
    and: wordT(L[2], 'and', F.and),
    answer: wordT(L[2], 'answer', F.answer),
    is: wordT(L[2], 'is', F.is),
    always: wordT(L[2], 'always', F.always),
    yes: wordT(L[2], 'yes', F.yes),
    yesEnd: wordEnd(L[2], 'yes', F.yesEnd),
    please: wordT(L[3], 'please', F.please),
    welcome: wordT(L[3], 'welcome', F.welcome),
    your: wordT(L[3], 'your', F.your),
    hostess: wordT(L[3], 'hostess', F.hostess),
    hostessEnd: wordEnd(L[3], 'hostess', F.hostessEnd),
    ch1First,
    end: ch1First - 0.12,
  };
}
