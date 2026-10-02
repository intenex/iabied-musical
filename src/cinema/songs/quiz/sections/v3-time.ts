import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './v2-time.ts';

/**
 * Word times for verse 3 (builder C): question three, the smallest factory.
 * Every hit is keyed to an aligned word t0, found by the LINE's text and then
 * the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/could-a-superintelligence-do-that.json), used only if the
 * aligner ever loses a word. Helpers: v2-time.ts.
 */

export const LINES_V3 = [
  'Question three!',
  "What's the smallest little factory that builds copies of itself from sunlight, air and soil?",
  'Self-copying machines? A fantasy! Ten meters wide at least, and years of toil!',
  'Look outside! A blade of grass!',
  'One algae cell, too small to see, makes a copy in a few hours!',
  'Ooooh!',
] as const;

export const FB_V3 = {
  question: 86.06,
  three: 86.66,
  threeEnd: 87.29,
  whats: 87.06,
  smallest: 87.46,
  little: 87.94,
  factory: 88.16,
  builds: 88.82,
  copies: 89.14,
  itself: 89.72,
  sunlight: 90.42,
  air: 91.02,
  soil: 91.52,
  soilEnd: 92.03,
  self: 91.98,
  machines: 92.68,
  fantasy: 93.46,
  fantasyEnd: 94.06,
  ten: 94.3,
  meters: 94.56,
  wide: 94.94,
  least: 95.44,
  andYears: 95.76,
  years: 95.9,
  toil: 96.38,
  toilEnd: 96.79,
  look: 96.9,
  outside: 97.14,
  outsideEnd: 97.9,
  blade: 98.18,
  grass: 98.66,
  grassEnd: 99.1,
  one: 99.34,
  algae: 99.6,
  cell: 100.06,
  too: 100.4,
  small: 100.68,
  see: 101.28,
  seeEnd: 101.6,
  makes: 101.9,
  copy: 102.26,
  few: 103.12,
  hours: 103.46,
  hoursEnd: 104.09,
  ooh: 104.62,
  oohEnd: 106.9,
};

export type V3Times = Record<keyof typeof FB_V3, number> & { t0: number; t1: number };

export function v3Times(ctx: SectionCtx): V3Times {
  const F = FB_V3;
  const L = LINES_V3.map((s) => findLine(ctx, 'v3', s));
  const [a, b] = ctx.clock.range('v3');
  return {
    question: wordT(L[0], 'question', F.question),
    three: wordT(L[0], 'three', F.three),
    threeEnd: wordEnd(L[0], 'three', F.threeEnd),
    whats: wordT(L[1], "what's", F.whats),
    smallest: wordT(L[1], 'smallest', F.smallest),
    little: wordT(L[1], 'little', F.little),
    factory: wordT(L[1], 'factory', F.factory),
    builds: wordT(L[1], 'builds', F.builds),
    copies: wordT(L[1], 'copies', F.copies),
    itself: wordT(L[1], 'itself', F.itself),
    sunlight: wordT(L[1], 'sunlight', F.sunlight),
    air: wordT(L[1], 'air', F.air),
    soil: wordT(L[1], 'soil', F.soil),
    soilEnd: wordEnd(L[1], 'soil', F.soilEnd),
    self: wordT(L[2], 'self-copying', F.self),
    machines: wordT(L[2], 'machines', F.machines),
    fantasy: wordT(L[2], 'fantasy', F.fantasy),
    fantasyEnd: wordEnd(L[2], 'fantasy', F.fantasyEnd),
    ten: wordT(L[2], 'ten', F.ten),
    meters: wordT(L[2], 'meters', F.meters),
    wide: wordT(L[2], 'wide', F.wide),
    least: wordT(L[2], 'least', F.least),
    andYears: wordT(L[2], 'and', F.andYears),
    years: wordT(L[2], 'years', F.years),
    toil: wordT(L[2], 'toil', F.toil),
    toilEnd: wordEnd(L[2], 'toil', F.toilEnd),
    look: wordT(L[3], 'look', F.look),
    outside: wordT(L[3], 'outside', F.outside),
    outsideEnd: wordEnd(L[3], 'outside', F.outsideEnd),
    blade: wordT(L[3], 'blade', F.blade),
    grass: wordT(L[3], 'grass', F.grass),
    grassEnd: wordEnd(L[3], 'grass', F.grassEnd),
    one: wordT(L[4], 'one', F.one),
    algae: wordT(L[4], 'algae', F.algae),
    cell: wordT(L[4], 'cell', F.cell),
    too: wordT(L[4], 'too', F.too),
    small: wordT(L[4], 'small', F.small),
    see: wordT(L[4], 'see', F.see),
    seeEnd: wordEnd(L[4], 'see', F.seeEnd),
    makes: wordT(L[4], 'makes', F.makes),
    copy: wordT(L[4], 'copy', F.copy),
    few: wordT(L[4], 'few', F.few),
    hours: wordT(L[4], 'hours', F.hours),
    hoursEnd: wordEnd(L[4], 'hours', F.hoursEnd),
    ooh: wordT(L[5], 'ooooh', F.ooh),
    oohEnd: wordEnd(L[5], 'ooooh', F.oohEnd),
    t0: a,
    t1: b,
  };
}
