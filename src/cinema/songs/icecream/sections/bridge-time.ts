import type { SectionCtx } from '../../../song.ts';

/**
 * BRIDGE word times. Every hit is keyed to an aligned word t0, found by the
 * LINE's text and then the WORD's text (lowercase letters only), never by an
 * index or a bare timestamp. FB holds the aligned take's own values, used only
 * if the aligner ever loses a word (a re-timed take moves every hit with it).
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** the bridge's lines, as the score spells them (found by text) */
export const LINES = {
  zero: 'Zero twists: I want your smiles, exactly what they trained',
  cheap: 'Cheapest smiles? Humans in cages, happy on a drip, contained',
  pill: 'One twist, like the pill: swap you for puppets singing "yay, yay, yay"',
  sugar: 'Like fake sugar: gibberish, "Solid Gold Magic-karp," tastes sweet today',
  peacock: "Like a peacock's tail: I like you angry. Nobody knows why",
  real: "Real life? Twist on twist: a world you wouldn't recognize",
  story: 'Nobody would want to read a story like that.',
} as const;

/** fallbacks (seconds, the aligned take's values) */
export const FB = {
  zero: 128.34,
  twists: 128.74,
  want: 129.3,
  smiles: 129.68,
  exactly: 130.5,
  trained: 131.56,
  cheapest: 132.04,
  smiles2: 132.46,
  humans: 132.92,
  cages: 133.46,
  happy: 133.94,
  drip: 134.74,
  contained: 135.08,
  one: 135.88,
  twist: 136.2,
  pill: 137.18,
  swap: 137.38,
  puppets: 138.12,
  singing: 138.58,
  yay1: 139.0,
  yay2: 139.32,
  yay3: 139.56,
  like: 139.76,
  fake: 139.98,
  sugar: 140.3,
  gibberish: 140.66,
  solid: 141.12,
  gold: 141.62,
  magikarp: 141.84,
  tastes: 142.52,
  sweet: 142.74,
  today: 143.02,
  like2: 143.48,
  peacocks: 143.7,
  tail: 144.2,
  iLike: 144.64,
  angry: 145.16,
  angryEnd: 145.59,
  nobody: 145.6,
  knows: 146.1,
  why: 146.52,
  real: 147.18,
  life: 147.44,
  twistA: 147.84,
  twistB: 148.32,
  world: 148.82,
  wouldnt: 149.48,
  recognize: 149.76,
  recognizeEnd: 150.51,
  nobody2: 151.34,
  read: 152.08,
  story: 152.36,
  like3: 152.72,
  that: 152.9,
  thatEnd: 153.1,
};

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
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

export type BridgeTimes = Record<keyof typeof FB, number> & {
  /** the section's span on screen */
  t0: number;
  t1: number;
  /** each line's first word, in order (the shot cuts key off these) */
  L: number[];
  /** downbeats of the bridge's bars */
  db: number[];
  /** beats (for the flicker and the music-box ticks) */
  beat: number;
};

export function bridgeTimes(ctx: SectionCtx): BridgeTimes {
  const c = ctx.clock;
  const [t0, t1] = c.range('bridge');
  const b = c.sec('bridge').bar;
  const L = {
    zero: findLine(ctx, 'bridge', LINES.zero),
    cheap: findLine(ctx, 'bridge', LINES.cheap),
    pill: findLine(ctx, 'bridge', LINES.pill),
    sugar: findLine(ctx, 'bridge', LINES.sugar),
    peacock: findLine(ctx, 'bridge', LINES.peacock),
    real: findLine(ctx, 'bridge', LINES.real),
    story: findLine(ctx, 'bridge', LINES.story),
  };
  const first = (l: Line | undefined, fb: number) => l?.words[0]?.t0 ?? fb;
  return {
    t0,
    t1,
    L: [
      first(L.zero, FB.zero),
      first(L.cheap, FB.cheapest),
      first(L.pill, FB.one),
      first(L.sugar, FB.like),
      first(L.peacock, FB.like2),
      first(L.real, FB.real),
      first(L.story, FB.nobody2),
    ],
    db: Array.from({ length: 16 }, (_, k) => c.T(b + k)),
    beat: c.T(b, 1) - c.T(b, 0),
    zero: wordT(L.zero, 'zero', FB.zero),
    twists: wordT(L.zero, 'twists', FB.twists),
    want: wordT(L.zero, 'want', FB.want),
    smiles: wordT(L.zero, 'smiles', FB.smiles),
    exactly: wordT(L.zero, 'exactly', FB.exactly),
    trained: wordT(L.zero, 'trained', FB.trained),
    cheapest: wordT(L.cheap, 'cheapest', FB.cheapest),
    smiles2: wordT(L.cheap, 'smiles', FB.smiles2),
    humans: wordT(L.cheap, 'humans', FB.humans),
    cages: wordT(L.cheap, 'cages', FB.cages),
    happy: wordT(L.cheap, 'happy', FB.happy),
    drip: wordT(L.cheap, 'drip', FB.drip),
    contained: wordT(L.cheap, 'contained', FB.contained),
    one: wordT(L.pill, 'one', FB.one),
    twist: wordT(L.pill, 'twist', FB.twist),
    pill: wordT(L.pill, 'pill', FB.pill),
    swap: wordT(L.pill, 'swap', FB.swap),
    puppets: wordT(L.pill, 'puppets', FB.puppets),
    singing: wordT(L.pill, 'singing', FB.singing),
    yay1: wordT(L.pill, 'yay', FB.yay1, 0),
    yay2: wordT(L.pill, 'yay', FB.yay2, 1),
    yay3: wordT(L.pill, 'yay', FB.yay3, 2),
    like: wordT(L.sugar, 'like', FB.like),
    fake: wordT(L.sugar, 'fake', FB.fake),
    sugar: wordT(L.sugar, 'sugar', FB.sugar),
    gibberish: wordT(L.sugar, 'gibberish', FB.gibberish),
    solid: wordT(L.sugar, 'solid', FB.solid),
    gold: wordT(L.sugar, 'gold', FB.gold),
    magikarp: wordT(L.sugar, 'magic-karp', FB.magikarp),
    tastes: wordT(L.sugar, 'tastes', FB.tastes),
    sweet: wordT(L.sugar, 'sweet', FB.sweet),
    today: wordT(L.sugar, 'today', FB.today),
    like2: wordT(L.peacock, 'like', FB.like2, 0),
    peacocks: wordT(L.peacock, "peacock's", FB.peacocks),
    tail: wordT(L.peacock, 'tail', FB.tail),
    iLike: wordT(L.peacock, 'like', FB.iLike, 1),
    angry: wordT(L.peacock, 'angry', FB.angry),
    angryEnd: wordEnd(L.peacock, 'angry', FB.angryEnd),
    nobody: wordT(L.peacock, 'nobody', FB.nobody),
    knows: wordT(L.peacock, 'knows', FB.knows),
    why: wordT(L.peacock, 'why', FB.why),
    real: wordT(L.real, 'real', FB.real),
    life: wordT(L.real, 'life', FB.life),
    twistA: wordT(L.real, 'twist', FB.twistA, 0),
    twistB: wordT(L.real, 'twist', FB.twistB, 1),
    world: wordT(L.real, 'world', FB.world),
    wouldnt: wordT(L.real, "wouldn't", FB.wouldnt),
    recognize: wordT(L.real, 'recognize', FB.recognize),
    recognizeEnd: wordEnd(L.real, 'recognize', FB.recognizeEnd),
    nobody2: wordT(L.story, 'nobody', FB.nobody2),
    read: wordT(L.story, 'read', FB.read),
    story: wordT(L.story, 'story', FB.story),
    like3: wordT(L.story, 'like', FB.like3),
    that: wordT(L.story, 'that', FB.that),
    thatEnd: wordEnd(L.story, 'that', FB.thatEnd),
  };
}
