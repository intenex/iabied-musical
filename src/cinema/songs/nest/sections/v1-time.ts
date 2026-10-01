import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder B's sections (v1, v2). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or bare timestamp. FB values are
 * the aligned take's own seconds (public/timing/correct-nest.json), used only
 * if the aligner ever loses a word.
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

/**
 * The section's span on screen, from video.ts's sectionAt rule: a section
 * keeps the screen past the next downbeat while its last line still sounds
 * (+0.25 s), never past the next section's first word (-0.12 s). v1 starts
 * just before its first word (the intro holds through the guitar bars).
 */
export function span(ctx: SectionCtx, id: string, nextId: string, startAtFirstWord = false) {
  const secs = ctx.clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const [a, b] = ctx.clock.range(id);
  const prev = secs[i - 1];
  const prevLines = prev ? ctx.clock.linesIn(prev.id) : [];
  const prevLast = prevLines[prevLines.length - 1];
  const mine = ctx.clock.linesIn(id);
  const myFirst = mine[0];
  const myLast = mine[mine.length - 1];
  const nextFirst = ctx.clock.linesIn(nextId)[0];
  let t0 = a;
  if (prevLast && myFirst && prevLast.t1 > a) t0 = Math.min(prevLast.t1 + 0.25, myFirst.t0 - 0.12);
  // video.ts: the intro holds through the guitar bars until just before v1's first word
  if (startAtFirstWord && myFirst) t0 = Math.max(t0, myFirst.t0 - 0.12);
  let t1 = b;
  if (myLast && nextFirst && myLast.t1 > b) t1 = Math.min(myLast.t1 + 0.25, nextFirst.t0 - 0.12);
  return { t0, t1 };
}

// ---------------------------------------------------------------- verse 1
export const LINES_V1 = [
  'Lying on the hill with you, counting up the stars',
  "Every one's a world out there with wiser minds than ours",
  "Two and three and five and seven, eleven's right and true",
  'Surely all the wisest minds up there must build them too',
] as const;

/** fallbacks (s): the aligned take */
export const FB_V1 = {
  lying: 31.92,
  hill: 33.22,
  you: 33.86,
  counting: 34.84,
  stars: 35.88,
  starsEnd: 36.44,
  every: 37.9,
  world: 39.12,
  there: 39.86,
  wiser: 40.6,
  minds: 41.34,
  ours: 42.18,
  oursEnd: 42.66,
  two: 43.38,
  three: 43.74,
  five: 44.26,
  seven: 45.04,
  eleven: 45.93,
  right: 47.26,
  true: 47.92,
  trueEnd: 48.37,
  surely: 49.62,
  all: 50.36,
  wisest: 50.92,
  minds2: 51.66,
  up: 52.3,
  build: 53.32,
  too: 54.06,
  tooEnd: 54.51,
};

export type V1Times = Record<keyof typeof FB_V1, number> & { t0: number; t1: number };

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const L = LINES_V1.map((s) => findLine(ctx, 'v1', s));
  const { t0, t1 } = span(ctx, 'v1', 'v2', true);
  return {
    lying: wordT(L[0], 'lying', F.lying),
    hill: wordT(L[0], 'hill', F.hill),
    you: wordT(L[0], 'you', F.you),
    counting: wordT(L[0], 'counting', F.counting),
    stars: wordT(L[0], 'stars', F.stars),
    starsEnd: wordEnd(L[0], 'stars', F.starsEnd),
    every: wordT(L[1], 'every', F.every),
    world: wordT(L[1], 'world', F.world),
    there: wordT(L[1], 'there', F.there),
    wiser: wordT(L[1], 'wiser', F.wiser),
    minds: wordT(L[1], 'minds', F.minds),
    ours: wordT(L[1], 'ours', F.ours),
    oursEnd: wordEnd(L[1], 'ours', F.oursEnd),
    two: wordT(L[2], 'two', F.two),
    three: wordT(L[2], 'three', F.three),
    five: wordT(L[2], 'five', F.five),
    seven: wordT(L[2], 'seven', F.seven),
    eleven: wordT(L[2], "eleven's", F.eleven),
    right: wordT(L[2], 'right', F.right),
    true: wordT(L[2], 'true', F.true),
    trueEnd: wordEnd(L[2], 'true', F.trueEnd),
    surely: wordT(L[3], 'surely', F.surely),
    all: wordT(L[3], 'all', F.all),
    wisest: wordT(L[3], 'wisest', F.wisest),
    minds2: wordT(L[3], 'minds', F.minds2),
    up: wordT(L[3], 'up', F.up),
    build: wordT(L[3], 'build', F.build),
    too: wordT(L[3], 'too', F.too),
    tooEnd: wordEnd(L[3], 'too', F.tooEnd),
    t0,
    t1,
  };
}
