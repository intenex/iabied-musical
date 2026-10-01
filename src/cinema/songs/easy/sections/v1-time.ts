import type { SectionCtx } from '../../../song.ts';

/**
 * Verse 1 timing: every hit keyed to an aligned word t0, matched by text
 * (lowercase letters only), never by index. The storyboard's seconds are
 * fallbacks only.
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

/** t0 of the k-th occurrence of `word` in the line (fallback if missing) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const n = norm(word);
  const ws = line.words.filter((w) => norm(w.text) === n);
  return ws[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const n = norm(word);
  const ws = line.words.filter((w) => norm(w.text) === n);
  return ws[k]?.t1 ?? fb;
}

export interface V1Times {
  t0: number;
  t1: number;
  /** downbeats: bar k of the verse */
  db: number[];
  drop: number;
  ice: number;
  cube: number;
  water: number;
  every: number;
  molecules: number;
  storm: number;
  couldnt: number;
  single: number;
  one: number;
  goes: number;
  goesEnd: number;
  iCan: number;
  gets: number;
  warm: number;
  warmEnd: number;
  buy: number;
  ticketWords: number[];
  lotteryEnd: number;
  pickWords: number[];
  wish: number;
  wishEnd: number;
  couldnt2: number;
  balls: number;
  say: number;
  sayEnd: number;
  iCan2: number;
  tell2: number;
  you2: number;
  this_: number;
  thisEnd: number;
}

export function v1Times(ctx: SectionCtx): V1Times {
  const c = ctx.clock;
  const [t0, t1] = c.range('v1');
  const b = c.sec('v1').bar;
  const db = Array.from({ length: 9 }, (_, k) => c.T(b + k));
  const L0 = findLine(ctx, 'v1', 'Drop an ice cube in the water');
  const L1 = findLine(ctx, 'v1', "Every molecule's a storm");
  const L2 = findLine(ctx, 'v1', "Couldn't tell you where a single one goes");
  const L3 = findLine(ctx, 'v1', 'I can tell you it gets warm');
  const L4 = findLine(ctx, 'v1', 'Buy a ticket for the lottery');
  const L5 = findLine(ctx, 'v1', 'Pick your numbers, make a wish');
  const L6 = findLine(ctx, 'v1', "Couldn't tell you what the balls will say");
  const L7 = findLine(ctx, 'v1', 'I can tell you this:');
  const ticketFb = [24.58, 24.76, 24.84, 25.06, 25.2, 25.34];
  const pickFb = [26.6, 26.74, 26.86, 27.34, 27.64];
  return {
    t0,
    t1,
    db,
    drop: wordT(L0, 'drop', 16.5),
    ice: wordT(L0, 'ice', 16.88),
    cube: wordT(L0, 'cube', 17.02),
    water: wordT(L0, 'water', 17.64),
    every: wordT(L1, 'every', 18.56),
    molecules: wordT(L1, 'molecules', 18.78),
    storm: wordT(L1, 'storm', 19.7),
    couldnt: wordT(L2, 'couldnt', 20.54),
    single: wordT(L2, 'single', 21.28),
    one: wordT(L2, 'one', 21.6),
    goes: wordT(L2, 'goes', 21.82),
    goesEnd: wordEnd(L2, 'goes', 22.19),
    iCan: wordT(L3, 'i', 22.48),
    gets: wordT(L3, 'gets', 23.54),
    warm: wordT(L3, 'warm', 23.84),
    warmEnd: wordEnd(L3, 'warm', 24.21),
    buy: wordT(L4, 'buy', 24.58),
    ticketWords: (L4?.words.map((w) => w.t0) ?? ticketFb).slice(0, 6),
    lotteryEnd: wordEnd(L4, 'lottery', 25.92),
    pickWords: (L5?.words.map((w) => w.t0) ?? pickFb).slice(0, 5),
    wish: wordT(L5, 'wish', 27.74),
    wishEnd: wordEnd(L5, 'wish', 28.11),
    couldnt2: wordT(L6, 'couldnt', 28.6),
    balls: wordT(L6, 'balls', 29.34),
    say: wordT(L6, 'say', 29.86),
    sayEnd: wordEnd(L6, 'say', 30.19),
    iCan2: wordT(L7, 'i', 30.5),
    tell2: wordT(L7, 'tell', 30.86),
    you2: wordT(L7, 'you', 31.16),
    this_: wordT(L7, 'this', 31.38),
    thisEnd: wordEnd(L7, 'this', 31.81),
  };
}
