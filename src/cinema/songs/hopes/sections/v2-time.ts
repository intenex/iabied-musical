import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder B's sections (v2, v3). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or bare timestamp. FB values are
 * the aligned take's own seconds (public/timing/hopes-and-copes.json), used
 * only if the aligner ever loses a word.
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
 * (+0.25 s), never past the next section's first word (-0.12 s); a sung pickup
 * pulls a section in 0.12 s before its first word.
 */
export function span(ctx: SectionCtx, id: string, nextId: string) {
  const LEAD = 0.12;
  const mine = ctx.clock.linesIn(id);
  const next = ctx.clock.linesIn(nextId);
  const first = mine[0];
  const last = mine[mine.length - 1];
  const nFirst = next[0];
  const t0 = first ? first.t0 - LEAD : ctx.clock.T(ctx.clock.score.sections.find((s) => s.id === id)!.bar);
  const t1 = Math.min(last ? last.t1 + 0.25 : Infinity, nFirst ? nFirst.t0 - LEAD : Infinity);
  return { t0, t1 };
}

// ---------------------------------------------------------------- VERSE 2
export const LINES_V2 = [
  'But surely it will trade with us, the way that nations do!',
  'The economists all say that weaker partners profit too!',
  "That rule assumes you both survive! It doesn't promise they",
  "Won't simply take your country and your farmland anyway!",
  'And you burn a hundred watts nonstop, just keeping you alive!',
  "It could spend those watts on something better, and it would, and it'd thrive!",
] as const;

export const FB_V2 = {
  but: 32.38,
  trade: 33.4,
  nations: 34.7,
  doEnd: 35.4,
  the: 35.56,
  economists: 35.74,
  weaker: 37.22,
  partners: 37.5,
  profit: 38.02,
  too: 38.42,
  tooEnd: 38.82,
  that: 38.7,
  assumes: 39.12,
  both: 39.7,
  survive: 39.96,
  promise: 40.9,
  they: 41.42,
  wont: 42.06,
  take: 42.64,
  country: 43.1,
  farmland: 43.94,
  anyway: 44.5,
  anywayEnd: 45.28,
  and: 45.3,
  burn: 45.68,
  hundred: 46.12,
  watts: 46.5,
  nonstop: 46.72,
  keeping: 47.36,
  alive: 48.02,
  aliveEnd: 48.69,
  it: 48.66,
  spend: 48.92,
  watts2: 49.46,
  something: 49.88,
  better: 50.3,
  would: 51.02,
  itd: 51.72,
  thrive: 51.9,
  thriveEnd: 52.37,
};

export type V2Times = Record<keyof typeof FB_V2, number> & { t0: number; t1: number };

export function v2Times(ctx: SectionCtx): V2Times {
  const F = FB_V2;
  const L = LINES_V2.map((s) => findLine(ctx, 'v2', s));
  const { t0, t1 } = span(ctx, 'v2', 'v3');
  return {
    but: wordT(L[0], 'but', F.but),
    trade: wordT(L[0], 'trade', F.trade),
    nations: wordT(L[0], 'nations', F.nations),
    doEnd: wordEnd(L[0], 'do', F.doEnd),
    the: wordT(L[1], 'the', F.the),
    economists: wordT(L[1], 'economists', F.economists),
    weaker: wordT(L[1], 'weaker', F.weaker),
    partners: wordT(L[1], 'partners', F.partners),
    profit: wordT(L[1], 'profit', F.profit),
    too: wordT(L[1], 'too', F.too),
    tooEnd: wordEnd(L[1], 'too', F.tooEnd),
    that: wordT(L[2], 'that', F.that),
    assumes: wordT(L[2], 'assumes', F.assumes),
    both: wordT(L[2], 'both', F.both),
    survive: wordT(L[2], 'survive', F.survive),
    promise: wordT(L[2], 'promise', F.promise),
    they: wordT(L[2], 'they', F.they),
    wont: wordT(L[3], "won't", F.wont),
    take: wordT(L[3], 'take', F.take),
    country: wordT(L[3], 'country', F.country),
    farmland: wordT(L[3], 'farmland', F.farmland),
    anyway: wordT(L[3], 'anyway', F.anyway),
    anywayEnd: wordEnd(L[3], 'anyway', F.anywayEnd),
    and: wordT(L[4], 'and', F.and),
    burn: wordT(L[4], 'burn', F.burn),
    hundred: wordT(L[4], 'hundred', F.hundred),
    watts: wordT(L[4], 'watts', F.watts),
    nonstop: wordT(L[4], 'nonstop', F.nonstop),
    keeping: wordT(L[4], 'keeping', F.keeping),
    alive: wordT(L[4], 'alive', F.alive),
    aliveEnd: wordEnd(L[4], 'alive', F.aliveEnd),
    it: wordT(L[5], 'it', F.it),
    spend: wordT(L[5], 'spend', F.spend),
    watts2: wordT(L[5], 'watts', F.watts2),
    something: wordT(L[5], 'something', F.something),
    better: wordT(L[5], 'better', F.better),
    would: wordT(L[5], 'would', F.would),
    itd: wordT(L[5], "it'd", F.itd),
    thrive: wordT(L[5], 'thrive', F.thrive),
    thriveEnd: wordEnd(L[5], 'thrive', F.thriveEnd),
    t0,
    t1,
  };
}

// ---------------------------------------------------------------- VERSE 3
export const LINES_V3 = [
  'Then surely it will keep us as its pets, the way we keep our cats!',
  "We kept the dog and not the wolf, and if we built a better dog, well, that's",
  "The end of muddy paws upon the couch, we'd buy the better breed!",
  "And you're not the best of anything a star-sized mind could need!",
] as const;

export const FB_V3 = {
  then: 52.66,
  pets: 54.54,
  cats: 55.76,
  catsEnd: 56.02,
  we: 56.06,
  dog: 56.6,
  not: 57.12,
  wolf: 57.4,
  built: 58.1,
  better: 58.42,
  dog2: 58.66,
  well: 59.0,
  thats: 59.2,
  end: 59.74,
  muddy: 60.12,
  paws: 60.42,
  couch: 61.2,
  buy: 61.8,
  better2: 62.24,
  breed: 62.5,
  breedEnd: 62.81,
  and: 62.9,
  not2: 63.12,
  best: 63.54,
  anything: 64.04,
  starsized: 64.7,
  mind: 65.32,
  need: 65.82,
  needEnd: 66.19,
};

export type V3Times = Record<keyof typeof FB_V3, number> & { t0: number; t1: number };

export function v3Times(ctx: SectionCtx): V3Times {
  const F = FB_V3;
  const L = LINES_V3.map((s) => findLine(ctx, 'v3', s));
  const { t0, t1 } = span(ctx, 'v3', 'v4');
  return {
    then: wordT(L[0], 'then', F.then),
    pets: wordT(L[0], 'pets', F.pets),
    cats: wordT(L[0], 'cats', F.cats),
    catsEnd: wordEnd(L[0], 'cats', F.catsEnd),
    we: wordT(L[1], 'we', F.we),
    dog: wordT(L[1], 'dog', F.dog),
    not: wordT(L[1], 'not', F.not),
    wolf: wordT(L[1], 'wolf', F.wolf),
    built: wordT(L[1], 'built', F.built),
    better: wordT(L[1], 'better', F.better),
    dog2: wordT(L[1], 'dog', F.dog2, 1),
    well: wordT(L[1], 'well', F.well),
    thats: wordT(L[1], "that's", F.thats),
    end: wordT(L[2], 'end', F.end),
    muddy: wordT(L[2], 'muddy', F.muddy),
    paws: wordT(L[2], 'paws', F.paws),
    couch: wordT(L[2], 'couch', F.couch),
    buy: wordT(L[2], 'buy', F.buy),
    better2: wordT(L[2], 'better', F.better2),
    breed: wordT(L[2], 'breed', F.breed),
    breedEnd: wordEnd(L[2], 'breed', F.breedEnd),
    and: wordT(L[3], 'and', F.and),
    not2: wordT(L[3], 'not', F.not2),
    best: wordT(L[3], 'best', F.best),
    anything: wordT(L[3], 'anything', F.anything),
    starsized: wordT(L[3], 'star-sized', F.starsized),
    mind: wordT(L[3], 'mind', F.mind),
    need: wordT(L[3], 'need', F.need),
    needEnd: wordEnd(L[3], 'need', F.needEnd),
    t0,
    t1,
  };
}
