import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 3 (Mink) word times. Every hit is keyed to an aligned word t0, found
 * by the LINE's text and then the WORD's text (letters only, lowercase), never
 * by index or bare timestamp. FB holds the aligned take's own values, used
 * only if the aligner ever loses a word. aside-time.ts shares the finders.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** the score's line texts (must match src/videos/ice-cream/score.ts) */
export const V3_LINES = [
  "Hi, I'm Mink! Imagine me, an AI",
  'From a lab called Galvanic, trained for your delight',
  'Every chat that ends in "yay!" gets rewarded just right',
  "But training grades the outside. What I want's out of sight",
  'I know it\'s not what "yay" was for',
  "(I just don't care!)",
];

/** fallbacks (seconds, the aligned take's values) */
export const FB = {
  hi: 94.46,
  mink: 95.12,
  imagine: 95.54,
  ai: 96.62,
  from: 98.16,
  lab: 98.42,
  galvanic: 99.12,
  trained: 99.8,
  delight: 100.54,
  delightEnd: 101.12,
  every: 101.5,
  chat: 101.7,
  ends: 102.22,
  yay: 102.64,
  rewarded: 103.36,
  just: 104.02,
  right: 104.52,
  but: 105.2,
  training: 105.38,
  grades: 105.76,
  outside: 106.4,
  outsideEnd: 107.07,
  what: 107.08,
  wants: 107.44,
  out: 107.62,
  sight: 107.98,
  sightEnd: 108.33,
  i: 109.96,
  know: 110.04,
  yay2: 111.02,
  for_: 111.72,
  forEnd: 112.25,
  iJust: 112.36,
  dont: 112.68,
  care: 113.08,
  careEnd: 113.43,
};

export type V3Times = Record<keyof typeof FB, number> & {
  /** the span on screen: v3 pulls in for "Hi" and holds through "(I just don't care!)" (video.ts sectionAt) */
  t0: number;
  t1: number;
  /** each line's first word */
  lines: number[];
};

export function v3Times(ctx: SectionCtx): V3Times {
  const c = ctx.clock;
  const L = V3_LINES.map((s) => findLine(ctx, 'v3', s));
  const firstFB = [FB.hi, FB.from, FB.every, FB.but, FB.i, FB.iJust];
  const lines = L.map((l, i) => l?.words[0]?.t0 ?? firstFB[i]);
  const [r0] = c.range('v3');
  const asideFirst = c.linesIn('aside')[0];
  const last = L[5] ?? L[4];
  // video.ts: v3 takes the screen 0.12 s before "Hi", keeps it until its last line ends + 0.25 s (never past the aside's first word − 0.12)
  const t0 = Math.min(r0, lines[0] - 0.12);
  const t1 = Math.min((last?.t1 ?? FB.careEnd) + 0.25, (asideFirst?.t0 ?? 113.9) - 0.12);
  return {
    t0,
    t1,
    lines,
    hi: wordT(L[0], 'hi', FB.hi),
    mink: wordT(L[0], 'mink', FB.mink),
    imagine: wordT(L[0], 'imagine', FB.imagine),
    ai: wordT(L[0], 'ai', FB.ai),
    from: wordT(L[1], 'from', FB.from),
    lab: wordT(L[1], 'lab', FB.lab),
    galvanic: wordT(L[1], 'galvanic', FB.galvanic),
    trained: wordT(L[1], 'trained', FB.trained),
    delight: wordT(L[1], 'delight', FB.delight),
    delightEnd: wordEnd(L[1], 'delight', FB.delightEnd),
    every: wordT(L[2], 'every', FB.every),
    chat: wordT(L[2], 'chat', FB.chat),
    ends: wordT(L[2], 'ends', FB.ends),
    yay: wordT(L[2], 'yay', FB.yay),
    rewarded: wordT(L[2], 'rewarded', FB.rewarded),
    just: wordT(L[2], 'just', FB.just),
    right: wordT(L[2], 'right', FB.right),
    but: wordT(L[3], 'but', FB.but),
    training: wordT(L[3], 'training', FB.training),
    grades: wordT(L[3], 'grades', FB.grades),
    outside: wordT(L[3], 'outside', FB.outside),
    outsideEnd: wordEnd(L[3], 'outside', FB.outsideEnd),
    what: wordT(L[3], 'what', FB.what),
    wants: wordT(L[3], "want's", FB.wants),
    out: wordT(L[3], 'out', FB.out),
    sight: wordT(L[3], 'sight', FB.sight),
    sightEnd: wordEnd(L[3], 'sight', FB.sightEnd),
    i: wordT(L[4], 'i', FB.i),
    know: wordT(L[4], 'know', FB.know),
    yay2: wordT(L[4], 'yay', FB.yay2),
    for_: wordT(L[4], 'for', FB.for_),
    forEnd: wordEnd(L[4], 'for', FB.forEnd),
    iJust: wordT(L[5], 'i', FB.iJust),
    dont: wordT(L[5], "don't", FB.dont),
    care: wordT(L[5], 'care', FB.care),
    careEnd: wordEnd(L[5], 'care', FB.careEnd),
  };
}
