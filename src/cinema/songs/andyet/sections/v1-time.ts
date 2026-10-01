import type { SectionCtx } from '../../../song.ts';

/**
 * Verse 1 (and pre-chorus) word times: every hit is keyed to an aligned word
 * t0, found by the line's text and the word's text (lowercase letters only),
 * never by index. The FB numbers are fallbacks only (the aligned take's own
 * values), used if a word is missing from the timing.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line in a section whose text matches (normalised) */
export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback if missing) */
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

/** fallbacks (seconds, the aligned take) */
const FB = {
  tiger: 35.88,
  claws: 36.78,
  redwood: 37.24,
  height: 38.18,
  scorpion: 38.6,
  poison: 39.64,
  fight: 40.98,
  whale: 41.34,
  brainW: 42.26,
  size: 42.62,
  pickup: 43.22,
  truck: 43.54,
  truckEnd: 43.78,
  bacteria: 43.82,
  winning: 45.14,
  muck: 46.14,
  then: 46.44,
  look: 46.76,
  apes: 47.3,
  armor: 47.78,
  fangs: 48.16,
  stings: 48.64,
  skinny: 48.96,
  little: 49.34,
  primates: 49.62,
  got: 50.44,
  any: 50.64,
  things: 51.18,
  smallpox: 51.5,
  laughing: 52.5,
  infect: 53.02,
  die: 53.78,
  i: 54.3,
  forW: 54.58,
  now: 54.74,
  trick: 55.34,
  brain: 55.68,
  eyes: 56.42,
  eyesEnd: 56.9,
};

export interface V1Times {
  t0: number;
  /** verse 1 keeps the screen until the pre-chorus's first word (the section hold-back in video.ts) */
  t1: number;
  /** the first word of each of the eight lines */
  line: number[];
  tiger: number;
  claws: number;
  redwood: number;
  height: number;
  scorpion: number;
  poison: number;
  fight: number;
  whale: number;
  brainW: number;
  /** "size": the truck starts to balloon */
  size: number;
  pickup: number;
  truck: number;
  truckEnd: number;
  bacteria: number;
  winning: number;
  muck: number;
  look: number;
  apes: number;
  /** armor, fangs, stings */
  checks: number[];
  skinny: number;
  little: number;
  /** the inventory rows land on these words (SIZE on "little", then got · any · things) */
  rows: number[];
  smallpox: number;
  laughing: number;
  infect: number;
  die: number;
  forW: number;
  now: number;
  brain: number;
  eyes: number;
  eyesEnd: number;
}

export function v1Times(ctx: SectionCtx): V1Times {
  const c = ctx.clock;
  const [t0] = c.range('v1');
  const L = [
    findLine(ctx, 'v1', 'Tiger-god got claws, redwood-god got height'),
    findLine(ctx, 'v1', "Scorpion-god got poison, and he's itching for a fight"),
    findLine(ctx, 'v1', 'Whale-god got a brain the size of a pickup truck'),
    findLine(ctx, 'v1', 'Bacteria-god been winning since the world was muck'),
    findLine(ctx, 'v1', 'Then they look at my apes: no armor, no fangs, no stings'),
    findLine(ctx, 'v1', "Skinny little primates, don't got any of the things"),
    findLine(ctx, 'v1', 'Smallpox-god laughing, "I infect \'em and they die"'),
    findLine(ctx, 'v1', 'I said "For now." The trick\'s the brain behind their eyes.'),
  ];
  const fbLine = [FB.tiger, FB.scorpion, FB.whale, FB.bacteria, FB.then, FB.skinny, FB.smallpox, FB.i];
  const pre = ctx.clock.linesIn('pre1')[0];
  return {
    t0,
    t1: (pre?.t0 ?? 56.98) - 0.12,
    line: L.map((l, i) => l?.words[0]?.t0 ?? fbLine[i]),
    tiger: wordT(L[0], 'tigergod', FB.tiger),
    claws: wordT(L[0], 'claws', FB.claws),
    redwood: wordT(L[0], 'redwoodgod', FB.redwood),
    height: wordT(L[0], 'height', FB.height),
    scorpion: wordT(L[1], 'scorpiongod', FB.scorpion),
    poison: wordT(L[1], 'poison', FB.poison),
    fight: wordT(L[1], 'fight', FB.fight),
    whale: wordT(L[2], 'whalegod', FB.whale),
    brainW: wordT(L[2], 'brain', FB.brainW),
    size: wordT(L[2], 'size', FB.size),
    pickup: wordT(L[2], 'pickup', FB.pickup),
    truck: wordT(L[2], 'truck', FB.truck),
    truckEnd: wordEnd(L[2], 'truck', FB.truckEnd),
    bacteria: wordT(L[3], 'bacteriagod', FB.bacteria),
    winning: wordT(L[3], 'winning', FB.winning),
    muck: wordT(L[3], 'muck', FB.muck),
    look: wordT(L[4], 'look', FB.look),
    apes: wordT(L[4], 'apes', FB.apes),
    checks: [wordT(L[4], 'armor', FB.armor), wordT(L[4], 'fangs', FB.fangs), wordT(L[4], 'stings', FB.stings)],
    skinny: wordT(L[5], 'skinny', FB.skinny),
    little: wordT(L[5], 'little', FB.little),
    rows: [wordT(L[5], 'little', FB.little), wordT(L[5], 'got', FB.got), wordT(L[5], 'any', FB.any), wordT(L[5], 'things', FB.things)],
    smallpox: wordT(L[6], 'smallpoxgod', FB.smallpox),
    laughing: wordT(L[6], 'laughing', FB.laughing),
    infect: wordT(L[6], 'infect', FB.infect),
    die: wordT(L[6], 'die', FB.die),
    forW: wordT(L[7], 'for', FB.forW),
    now: wordT(L[7], 'now', FB.now),
    brain: wordT(L[7], 'brain', FB.brain),
    eyes: wordT(L[7], 'eyes', FB.eyes),
    eyesEnd: wordEnd(L[7], 'eyes', FB.eyesEnd),
  };
}
