import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 2 and PRE-CHORUS word times (builder C). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or bare timestamp. FB / FBP hold
 * the aligned take's own values, used only if the aligner ever loses a word.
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

/** verse 2 fallbacks (seconds, the aligned take's values) */
export const FB = {
  evolution: 48.5,
  job: 49.62,
  pass: 50.08,
  genes: 50.46,
  along: 50.9,
  gave: 51.5,
  tastebuds: 51.96,
  gave2: 52.46,
  wanting: 52.92,
  all: 53.96,
  went: 54.3,
  wrong: 54.76,
  wrongEnd: 55.11,
  fake: 55.24,
  sugar: 55.72,
  zero: 56.2,
  calories: 56.66,
  peppers: 57.6,
  burn: 58.44,
  burnEnd: 58.79,
  peacock: 59.26,
  tail: 60.28,
  big: 60.94,
  tiger: 61.34,
  turn: 62.3,
  trained: 63.22,
  babies: 64.9,
  so: 65.8,
  found: 66.52,
  fun: 67.94,
  skip: 68.34,
  babies2: 68.88,
  see: 69.58,
  seeEnd: 70.1,
};

export type V2Times = Record<keyof typeof FB, number> & {
  /** the section's span on screen (v2 holds until its last line ends + 0.25, before pre's first word) */
  t0: number;
  t1: number;
  /** each line's first word */
  lines: number[];
};

export function v2Times(ctx: SectionCtx): V2Times {
  const c = ctx.clock;
  const [r0, r1] = c.range('v2');
  const L = [
    findLine(ctx, 'v2', 'Evolution had one job: just pass the genes along'),
    findLine(ctx, 'v2', 'Gave us tastebuds, gave us wanting, and it all went wrong'),
    findLine(ctx, 'v2', 'Fake sugar, zero calories, peppers made to burn'),
    findLine(ctx, 'v2', 'Peacock with a tail so big the tiger gets a turn'),
    findLine(ctx, 'v2', 'Trained us all for babies, so we'),
    findLine(ctx, 'v2', 'Found a way to have the fun and skip the babies, see?'),
  ];
  // on screen: ch1's last line holds the screen until it ends (+0.25); v2 holds until its own last line ends (+0.25)
  const ch1 = c.linesIn('ch1');
  const ch1Last = ch1[ch1.length - 1];
  const pre0 = c.linesIn('pre')[0];
  const t0 = ch1Last ? Math.max(r0, Math.min(ch1Last.t1 + 0.25, (L[0]?.t0 ?? r0) - 0.12)) : r0;
  const last = L[5];
  const t1 = pre0 && last ? Math.min(Math.max(r1, last.t1 + 0.25), pre0.t0 - 0.12) : r1;
  return {
    t0,
    t1,
    lines: L.map((l, i) => l?.words[0]?.t0 ?? [FB.evolution, FB.gave, FB.fake, FB.peacock, FB.trained, FB.found][i]),
    evolution: wordT(L[0], 'evolution', FB.evolution),
    job: wordT(L[0], 'job', FB.job),
    pass: wordT(L[0], 'pass', FB.pass),
    genes: wordT(L[0], 'genes', FB.genes),
    along: wordT(L[0], 'along', FB.along),
    gave: wordT(L[1], 'gave', FB.gave),
    tastebuds: wordT(L[1], 'tastebuds', FB.tastebuds),
    gave2: wordT(L[1], 'gave', FB.gave2, 1),
    wanting: wordT(L[1], 'wanting', FB.wanting),
    all: wordT(L[1], 'all', FB.all),
    went: wordT(L[1], 'went', FB.went),
    wrong: wordT(L[1], 'wrong', FB.wrong),
    wrongEnd: wordEnd(L[1], 'wrong', FB.wrongEnd),
    fake: wordT(L[2], 'fake', FB.fake),
    sugar: wordT(L[2], 'sugar', FB.sugar),
    zero: wordT(L[2], 'zero', FB.zero),
    calories: wordT(L[2], 'calories', FB.calories),
    peppers: wordT(L[2], 'peppers', FB.peppers),
    burn: wordT(L[2], 'burn', FB.burn),
    burnEnd: wordEnd(L[2], 'burn', FB.burnEnd),
    peacock: wordT(L[3], 'peacock', FB.peacock),
    tail: wordT(L[3], 'tail', FB.tail),
    big: wordT(L[3], 'big', FB.big),
    tiger: wordT(L[3], 'tiger', FB.tiger),
    turn: wordT(L[3], 'turn', FB.turn),
    trained: wordT(L[4], 'trained', FB.trained),
    babies: wordT(L[4], 'babies', FB.babies),
    so: wordT(L[4], 'so', FB.so),
    found: wordT(L[5], 'found', FB.found),
    fun: wordT(L[5], 'fun', FB.fun),
    skip: wordT(L[5], 'skip', FB.skip),
    babies2: wordT(L[5], 'babies', FB.babies2),
    see: wordT(L[5], 'see', FB.see),
    seeEnd: wordEnd(L[5], 'see', FB.seeEnd),
  };
}

/** pre-chorus fallbacks */
export const FBP = {
  we: 70.54,
  know: 70.74,
  sweet: 71.66,
  for_: 72.4,
  forEnd: 72.93,
  care1We: 72.88,
  just1: 73.12,
  care: 73.58,
  careEnd: 73.93,
  we2: 74.32,
  know2: 74.5,
  love: 75.48,
  for2: 76.16,
  care2We: 76.66,
  just2: 76.88,
  care2: 77.34,
  care2End: 77.69,
};

export type PreTimes = Record<keyof typeof FBP, number> & { t0: number; t1: number };

export function preTimes(ctx: SectionCtx): PreTimes {
  const c = ctx.clock;
  const [r0, r1] = c.range('pre');
  const A = findLine(ctx, 'pre', "We know it's not what sweet was for");
  const B = findLine(ctx, 'pre', "(We just don't care!)", 0);
  const C = findLine(ctx, 'pre', "We know it's not what love was for");
  const D = findLine(ctx, 'pre', "(We just don't care!)", 1);
  const v2 = c.linesIn('v2');
  const v2Last = v2[v2.length - 1];
  const ch2 = c.linesIn('ch2')[0];
  const t0 = v2Last && A ? Math.min(Math.max(r0, v2Last.t1 + 0.25), A.t0 - 0.12) : r0;
  const t1 = D && ch2 ? Math.min(Math.max(r1, D.t1 + 0.25), ch2.t0 - 0.12) : r1;
  return {
    t0,
    t1,
    we: wordT(A, 'we', FBP.we),
    know: wordT(A, 'know', FBP.know),
    sweet: wordT(A, 'sweet', FBP.sweet),
    for_: wordT(A, 'for', FBP.for_),
    forEnd: wordEnd(A, 'for', FBP.forEnd),
    care1We: wordT(B, 'we', FBP.care1We),
    just1: wordT(B, 'just', FBP.just1),
    care: wordT(B, 'care', FBP.care),
    careEnd: wordEnd(B, 'care', FBP.careEnd),
    we2: wordT(C, 'we', FBP.we2),
    know2: wordT(C, 'know', FBP.know2),
    love: wordT(C, 'love', FBP.love),
    for2: wordT(C, 'for', FBP.for2),
    care2We: wordT(D, 'we', FBP.care2We),
    just2: wordT(D, 'just', FBP.just2),
    care2: wordT(D, 'care', FBP.care2),
    care2End: wordEnd(D, 'care', FBP.care2End),
  };
}
