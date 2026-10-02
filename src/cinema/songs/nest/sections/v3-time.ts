import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 3 word times (builder D). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or bare timestamp. FB holds the aligned take's own seconds
 * (public/timing/correct-nest.json), used only if the aligner ever loses a word.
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
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** the lyric lines of verse 3, exactly as the score has them (searched by text) */
export const V3_LINES = [
  "But look how far we've come, love, ninety-one once fooled us all",
  'Till someone laid out seven rows of thirteen, wall to wall',
  "Every age we're getting wiser, won't the wise ones end up here?",
  'Two clever birds can read the winds the same, and still they part',
  "One flies off to the river, one flies home. Smart's not the heart.",
  'We agree on nests because we hatched with the same hearts inside',
  "Wisdom sharpens up the answer. It's the heart that picks the side.",
] as const;

export const FB_V3 = {
  // L1 (him)
  but: 103.16,
  look: 103.32,
  come: 104.62,
  love: 105.0,
  ninety: 105.56,
  once: 106.54,
  fooled: 106.86,
  all: 107.5,
  allEnd: 107.83,
  // L2
  till: 109.08,
  someone: 109.28,
  laid: 109.86,
  out: 110.34,
  seven: 110.76,
  rows: 111.36,
  thirteen: 112.1,
  thirteenEnd: 113.03,
  wall1: 113.04,
  wall2: 113.62,
  wallEnd: 114.17,
  // L3
  every: 114.78,
  age: 115.22,
  getting: 116.04,
  wiser: 116.56,
  wont: 117.34,
  wise: 117.88,
  ones: 118.6,
  end: 119.08,
  here: 119.6,
  hereEnd: 119.97,
  // L4 (her)
  two: 120.66,
  clever: 120.86,
  birds: 121.26,
  read: 122.02,
  winds: 122.5,
  same: 123.24,
  sameEnd: 123.64,
  and: 124.54,
  still: 124.74,
  part: 125.3,
  partEnd: 125.66,
  // L5
  one1: 126.9,
  flies1: 127.14,
  river: 128.56,
  one2: 129.48,
  home: 130.08,
  smarts: 130.58,
  not: 131.12,
  heart1: 131.58,
  heart1End: 131.98,
  // L6
  we: 132.8,
  agree: 133.0,
  nests: 133.72,
  because: 134.14,
  hatched: 134.68,
  same2: 135.96,
  hearts: 136.7,
  inside: 137.2,
  insideEnd: 138.16,
  // L7
  wisdom: 138.74,
  sharpens: 139.8,
  answer: 141.06,
  answerEnd: 141.56,
  its: 141.86,
  heart2: 142.2,
  picks: 142.88,
  side: 143.42,
  sideEnd: 144.06,
};

export type V3Times = Record<keyof typeof FB_V3, number> & {
  /** on screen from (ch1's hold-back ends: its last line + 0.25) */
  t0: number;
  /** on screen until (v3's hold-back: last line + 0.25, never past ch2's first word - 0.12) */
  t1: number;
};

export function v3Times(ctx: SectionCtx): V3Times {
  const F = FB_V3;
  const L = V3_LINES.map((s) => findLine(ctx, 'v3', s));
  const [bar0] = ctx.clock.range('v3');
  const ch1 = ctx.clock.linesIn('ch1');
  const ch1Last = ch1[ch1.length - 1];
  const ch2 = ctx.clock.linesIn('ch2')[0];
  const sideEnd = wordEnd(L[6], 'side', F.sideEnd);
  return {
    but: wordT(L[0], 'but', F.but),
    look: wordT(L[0], 'look', F.look),
    come: wordT(L[0], 'come', F.come),
    love: wordT(L[0], 'love', F.love),
    ninety: wordT(L[0], 'ninety-one', F.ninety),
    once: wordT(L[0], 'once', F.once),
    fooled: wordT(L[0], 'fooled', F.fooled),
    all: wordT(L[0], 'all', F.all),
    allEnd: wordEnd(L[0], 'all', F.allEnd),
    till: wordT(L[1], 'till', F.till),
    someone: wordT(L[1], 'someone', F.someone),
    laid: wordT(L[1], 'laid', F.laid),
    out: wordT(L[1], 'out', F.out),
    seven: wordT(L[1], 'seven', F.seven),
    rows: wordT(L[1], 'rows', F.rows),
    thirteen: wordT(L[1], 'thirteen', F.thirteen),
    thirteenEnd: wordEnd(L[1], 'thirteen', F.thirteenEnd),
    wall1: wordT(L[1], 'wall', F.wall1, 0),
    wall2: wordT(L[1], 'wall', F.wall2, 1),
    wallEnd: wordEnd(L[1], 'wall', F.wallEnd, 1),
    every: wordT(L[2], 'every', F.every),
    age: wordT(L[2], 'age', F.age),
    getting: wordT(L[2], 'getting', F.getting),
    wiser: wordT(L[2], 'wiser', F.wiser),
    wont: wordT(L[2], "won't", F.wont),
    wise: wordT(L[2], 'wise', F.wise),
    ones: wordT(L[2], 'ones', F.ones),
    end: wordT(L[2], 'end', F.end),
    here: wordT(L[2], 'here', F.here),
    hereEnd: wordEnd(L[2], 'here', F.hereEnd),
    two: wordT(L[3], 'two', F.two),
    clever: wordT(L[3], 'clever', F.clever),
    birds: wordT(L[3], 'birds', F.birds),
    read: wordT(L[3], 'read', F.read),
    winds: wordT(L[3], 'winds', F.winds),
    same: wordT(L[3], 'same', F.same),
    sameEnd: wordEnd(L[3], 'same', F.sameEnd),
    and: wordT(L[3], 'and', F.and),
    still: wordT(L[3], 'still', F.still),
    part: wordT(L[3], 'part', F.part),
    partEnd: wordEnd(L[3], 'part', F.partEnd),
    one1: wordT(L[4], 'one', F.one1, 0),
    flies1: wordT(L[4], 'flies', F.flies1, 0),
    river: wordT(L[4], 'river', F.river),
    one2: wordT(L[4], 'one', F.one2, 1),
    home: wordT(L[4], 'home', F.home),
    smarts: wordT(L[4], "smart's", F.smarts),
    not: wordT(L[4], 'not', F.not),
    heart1: wordT(L[4], 'heart', F.heart1),
    heart1End: wordEnd(L[4], 'heart', F.heart1End),
    we: wordT(L[5], 'we', F.we, 0),
    agree: wordT(L[5], 'agree', F.agree),
    nests: wordT(L[5], 'nests', F.nests),
    because: wordT(L[5], 'because', F.because),
    hatched: wordT(L[5], 'hatched', F.hatched),
    same2: wordT(L[5], 'same', F.same2),
    hearts: wordT(L[5], 'hearts', F.hearts),
    inside: wordT(L[5], 'inside', F.inside),
    insideEnd: wordEnd(L[5], 'inside', F.insideEnd),
    wisdom: wordT(L[6], 'wisdom', F.wisdom),
    sharpens: wordT(L[6], 'sharpens', F.sharpens),
    answer: wordT(L[6], 'answer', F.answer),
    answerEnd: wordEnd(L[6], 'answer', F.answerEnd),
    its: wordT(L[6], "it's", F.its),
    heart2: wordT(L[6], 'heart', F.heart2),
    picks: wordT(L[6], 'picks', F.picks),
    side: wordT(L[6], 'side', F.side),
    sideEnd,
    // video.ts hold-back: ch1 keeps the screen until its last line ends + 0.25 (never past v3's first word - 0.12)
    t0: ch1Last ? Math.max(bar0, Math.min(ch1Last.t1 + 0.25, (L[0]?.t0 ?? F.but) - 0.12)) : bar0,
    t1: ch2 ? Math.min(sideEnd + 0.25, ch2.t0 - 0.12) : sideEnd + 0.25,
  };
}

/**
 * The eighth-note grid of the take (from the clock's beat map): the nearest
 * eighth to t, and the n-th eighth after it. The grid's rows land on these.
 */
export function eighthNear(ctx: SectionCtx, t: number) {
  const m = ctx.clock.map;
  return m.beatToTime(Math.round(m.timeToBeat(t) * 2) / 2);
}
export function eighthsFrom(ctx: SectionCtx, t: number, n: number) {
  const m = ctx.clock.map;
  const b0 = Math.round(m.timeToBeat(t) * 2) / 2;
  return Array.from({ length: n }, (_, i) => m.beatToTime(b0 + i * 0.5));
}
