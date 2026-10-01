import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './intro-time.ts';

/**
 * VERSE 1 word times (builder B). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (intro-time.ts helpers),
 * never by index or bare timestamp. FB holds the aligned take's seconds, used
 * only if the aligner ever loses a word.
 */
export const FB_V1 = {
  aliens: 11.3,
  orbit: 12.82,
  watching: 13.22,
  cavemen: 13.68,
  eat: 14.24,
  eatEnd: 14.38,
  trained: 14.86,
  crave: 15.34,
  energy: 15.66,
  someday: 16.28,
  drink: 17.0,
  jet: 17.24,
  fuel: 17.46,
  neat: 17.96,
  neatEnd: 18.24,
  smarter: 18.38,
  alien: 18.96,
  said: 19.4,
  no1: 19.64,
  no2: 19.86,
  its: 20.6,
  sugar: 20.78,
  salt: 21.16,
  fat: 21.74,
  fatEnd: 21.98,
  theyll: 22.02,
  bear: 22.5,
  fat2: 22.7,
  drenched: 23.04,
  honey: 23.64,
  salt2: 23.98,
  flakes: 24.32,
  top: 25.08,
  that: 25.46,
  thatEnd: 25.79,
  close: 25.94,
  but: 26.74,
  no3: 26.98,
  noEnd: 27.6,
  walk: 27.42,
  into: 27.76,
  supermarket: 28.38,
  supermarketEnd: 29.31,
  look: 29.36,
  cold: 30.28,
  coldEnd: 30.81,
};

export type V1Times = Record<keyof typeof FB_V1, number> & {
  /** the section's span on screen: from v1's downbeat to just after "cold:" (the hold-back rule), never past ch1's first word */
  t0: number;
  t1: number;
};

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const L = [
    findLine(ctx, 'v1', 'Aliens up in orbit, watching cavemen eat'),
    findLine(ctx, 'v1', '"Trained to crave energy! Someday they\'ll drink jet fuel, neat!"'),
    findLine(ctx, 'v1', 'Smarter alien said, "No, no, it\'s sugar, salt, and fat'),
    findLine(ctx, 'v1', 'They\'ll eat bear fat drenched in honey, salt flakes on top of that!"'),
    findLine(ctx, 'v1', '(Close!) (But no!)'),
    findLine(ctx, 'v1', "Walk into the supermarket, look what's in the cold:"),
  ];
  const [t0, tEnd] = ctx.clock.range('v1');
  const ch1 = ctx.clock.linesIn('ch1')[0];
  const coldEnd = wordEnd(L[5], 'cold', F.coldEnd);
  return {
    aliens: wordT(L[0], 'aliens', F.aliens),
    orbit: wordT(L[0], 'orbit', F.orbit),
    watching: wordT(L[0], 'watching', F.watching),
    cavemen: wordT(L[0], 'cavemen', F.cavemen),
    eat: wordT(L[0], 'eat', F.eat),
    eatEnd: wordEnd(L[0], 'eat', F.eatEnd),
    trained: wordT(L[1], 'trained', F.trained),
    crave: wordT(L[1], 'crave', F.crave),
    energy: wordT(L[1], 'energy', F.energy),
    someday: wordT(L[1], 'someday', F.someday),
    drink: wordT(L[1], 'drink', F.drink),
    jet: wordT(L[1], 'jet', F.jet),
    fuel: wordT(L[1], 'fuel', F.fuel),
    neat: wordT(L[1], 'neat', F.neat),
    neatEnd: wordEnd(L[1], 'neat', F.neatEnd),
    smarter: wordT(L[2], 'smarter', F.smarter),
    alien: wordT(L[2], 'alien', F.alien),
    said: wordT(L[2], 'said', F.said),
    no1: wordT(L[2], 'no', F.no1, 0),
    no2: wordT(L[2], 'no', F.no2, 1),
    its: wordT(L[2], "it's", F.its),
    sugar: wordT(L[2], 'sugar', F.sugar),
    salt: wordT(L[2], 'salt', F.salt),
    fat: wordT(L[2], 'fat', F.fat),
    fatEnd: wordEnd(L[2], 'fat', F.fatEnd),
    theyll: wordT(L[3], "they'll", F.theyll),
    bear: wordT(L[3], 'bear', F.bear),
    fat2: wordT(L[3], 'fat', F.fat2),
    drenched: wordT(L[3], 'drenched', F.drenched),
    honey: wordT(L[3], 'honey', F.honey),
    salt2: wordT(L[3], 'salt', F.salt2),
    flakes: wordT(L[3], 'flakes', F.flakes),
    top: wordT(L[3], 'top', F.top),
    that: wordT(L[3], 'that', F.that),
    thatEnd: wordEnd(L[3], 'that', F.thatEnd),
    close: wordT(L[4], 'close', F.close),
    but: wordT(L[4], 'but', F.but),
    no3: wordT(L[4], 'no', F.no3),
    noEnd: wordEnd(L[4], 'no', F.noEnd),
    walk: wordT(L[5], 'walk', F.walk),
    into: wordT(L[5], 'into', F.into),
    supermarket: wordT(L[5], 'supermarket', F.supermarket),
    supermarketEnd: wordEnd(L[5], 'supermarket', F.supermarketEnd),
    look: wordT(L[5], 'look', F.look),
    cold: wordT(L[5], 'cold', F.cold),
    coldEnd,
    t0,
    // video.ts hold-back: v1 keeps the screen until "cold:" ends + 0.25, never past ch1's first word - 0.12
    t1: ch1 ? Math.min(Math.max(tEnd, coldEnd + 0.25), ch1.t0 - 0.12) : tEnd,
  };
}
