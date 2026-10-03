import type { SectionCtx } from '../../../song.ts';
import { screenSpan } from '../video.ts';

/**
 * Word times for builder D's bridge (br), found by each LINE's text and then
 * the WORD's text in the aligned timing (public/timing/the-world-doesnt-end-when-you-die.json).
 * The aligned seconds below are only fallbacks, shifted by the first line.
 * The span on screen comes from video.ts screenSpan (185.34–228.14).
 */
export interface BrTimes {
  start: number;
  end: number;
  // "A hotter world sheds heat faster"
  a1: number;
  hotter: number;
  world1: number;
  sheds: number;
  heat1: number;
  faster: number;
  l1End: number;
  // "So it lets the Earth get hot"
  so: number;
  lets: number;
  earth2: number;
  get: number;
  hot: number;
  l2End: number;
  // "Not from hate, we're just in the way"
  not: number;
  hate: number;
  were: number;
  just: number;
  way: number;
  l3End: number;
  // "The oceans boil away to cool its machines"
  the4: number;
  oceans: number;
  boil: number;
  away: number;
  cool: number;
  machines: number;
  l4End: number;
  // "Solar panels where the wheat once grew"
  solar: number;
  panels: number;
  wheat: number;
  once: number;
  grew: number;
  l5End: number;
  // "Until it wraps the sun and the sky goes dark"
  until: number;
  wraps: number;
  sun: number;
  and6: number;
  sky: number;
  goes: number;
  dark: number;
  l6End: number;
  // "Probes to every star" ×3
  probes1: number;
  every1: number;
  star1: number;
  p1End: number;
  probes2: number;
  every2: number;
  star2: number;
  p2End: number;
  probes3: number;
  every3: number;
  star3: number;
  p3End: number;
}

const FB: BrTimes = {
  start: 185.34, end: 228.14,
  a1: 186.1, hotter: 186.28, world1: 186.74, sheds: 187.6, heat1: 188.1, faster: 188.48, l1End: 189.81,
  so: 190.24, lets: 190.58, earth2: 191.1, get: 191.5, hot: 191.8, l2End: 192.37,
  not: 192.84, hate: 193.7, were: 194.36, just: 194.58, way: 195.68, l3End: 196.34,
  the4: 197.0, oceans: 197.2, boil: 197.88, away: 198.36, cool: 199.36, machines: 200.0, l4End: 200.99,
  solar: 201.52, panels: 201.94, wheat: 202.84, once: 203.36, grew: 203.7, l5End: 204.36,
  until: 204.84, wraps: 205.4, sun: 206.12, and6: 207.46, sky: 207.94, goes: 208.94, dark: 209.38, l6End: 209.71,
  probes1: 210.29, every1: 212.54, star1: 213.06, p1End: 215.05,
  probes2: 218.62, every2: 219.5, star2: 219.8, p2End: 220.24,
  probes3: 225.52, every3: 226.6, star3: 227.28, p3End: 227.94,
};

interface Word { text: string; t0: number; t1: number }
interface Line { text: string; t0: number; t1: number; words: Word[] }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

const cache = new WeakMap<object, BrTimes>();

export function brTimes(ctx: SectionCtx): BrTimes {
  const hit = cache.get(ctx.clock);
  if (hit) return hit;
  const lines = ctx.clock.linesIn('br') as unknown as Line[];
  const find = (text: string, nth = 0) => lines.filter((l) => norm(l.text) === norm(text))[nth];
  const L1 = find('A hotter world sheds heat faster');
  const L2 = find('So it lets the Earth get hot');
  const L3 = find("Not from hate, we're just in the way");
  const L4 = find('The oceans boil away to cool its machines');
  const L5 = find('Solar panels where the wheat once grew');
  const L6 = find('Until it wraps the sun and the sky goes dark');
  const P1 = find('Probes to every star', 0);
  const P2 = find('Probes to every star', 1);
  const P3 = find('Probes to every star', 2);
  const shift = L1 ? L1.t0 - FB.a1 : 0;
  const F = (k: keyof BrTimes) => FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof BrTimes, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t0 ?? F(k);
  const e = (l: Line | undefined, k: keyof BrTimes) => l?.t1 ?? F(k);
  let start = FB.start;
  let end = FB.end;
  try {
    [start, end] = screenSpan(ctx.clock, 'br');
  } catch {
    /* fallbacks */
  }
  const T: BrTimes = {
    start, end,
    a1: w(L1, 'a', 'a1'), hotter: w(L1, 'hotter', 'hotter'), world1: w(L1, 'world', 'world1'), sheds: w(L1, 'sheds', 'sheds'), heat1: w(L1, 'heat', 'heat1'), faster: w(L1, 'faster', 'faster'), l1End: e(L1, 'l1End'),
    so: w(L2, 'so', 'so'), lets: w(L2, 'lets', 'lets'), earth2: w(L2, 'earth', 'earth2'), get: w(L2, 'get', 'get'), hot: w(L2, 'hot', 'hot'), l2End: e(L2, 'l2End'),
    not: w(L3, 'not', 'not'), hate: w(L3, 'hate', 'hate'), were: w(L3, "we're", 'were'), just: w(L3, 'just', 'just'), way: w(L3, 'way', 'way'), l3End: e(L3, 'l3End'),
    the4: w(L4, 'the', 'the4'), oceans: w(L4, 'oceans', 'oceans'), boil: w(L4, 'boil', 'boil'), away: w(L4, 'away', 'away'), cool: w(L4, 'cool', 'cool'), machines: w(L4, 'machines', 'machines'), l4End: e(L4, 'l4End'),
    solar: w(L5, 'solar', 'solar'), panels: w(L5, 'panels', 'panels'), wheat: w(L5, 'wheat', 'wheat'), once: w(L5, 'once', 'once'), grew: w(L5, 'grew', 'grew'), l5End: e(L5, 'l5End'),
    until: w(L6, 'until', 'until'), wraps: w(L6, 'wraps', 'wraps'), sun: w(L6, 'sun', 'sun'), and6: w(L6, 'and', 'and6'), sky: w(L6, 'sky', 'sky'), goes: w(L6, 'goes', 'goes'), dark: w(L6, 'dark', 'dark'), l6End: e(L6, 'l6End'),
    probes1: w(P1, 'probes', 'probes1'), every1: w(P1, 'every', 'every1'), star1: w(P1, 'star', 'star1'), p1End: e(P1, 'p1End'),
    probes2: w(P2, 'probes', 'probes2'), every2: w(P2, 'every', 'every2'), star2: w(P2, 'star', 'star2'), p2End: e(P2, 'p2End'),
    probes3: w(P3, 'probes', 'probes3'), every3: w(P3, 'every', 'every3'), star3: w(P3, 'star', 'star3'), p3End: e(P3, 'p3End'),
  };
  cache.set(ctx.clock, T);
  return T;
}
