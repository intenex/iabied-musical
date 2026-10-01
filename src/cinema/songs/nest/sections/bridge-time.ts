import type { SectionCtx } from '../../../song.ts';

/**
 * BRIDGE word times (builder E). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or bare timestamp. FB holds the aligned take's own seconds,
 * used only if the aligner ever loses a word.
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
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** the bridge's lines, exactly as the score sings them */
export const LINES = [
  'See that little yellow star? The blue world, number three?',
  "They're growing minds from numbers there, as smart as minds can be",
  "And they're hoping if it's smart enough, it's bound to love them too",
  "Oh, love. That's just like hoping it would count the stones like you.",
  'Their nest is happy people, free and loved and safe at home',
  "Can't they teach it?",
  "If they knew how. But they don't. They're on their own.",
] as const;

/** fallbacks (s): the aligned take */
export const FB_BRIDGE = {
  see: 168.6,
  little: 169.04,
  yellow: 169.38,
  star: 169.82,
  starEnd: 170.29,
  the: 171.38,
  blue: 171.54,
  world: 171.8,
  number: 172.66,
  three: 172.98,
  threeEnd: 173.3,
  theyre: 174.38,
  growing: 174.52,
  minds: 174.94,
  numbers: 175.78,
  there: 176.24,
  as: 177.64,
  smart: 177.82,
  minds2: 178.4,
  be: 179.16,
  beEnd: 179.41,
  and: 180.58,
  hoping: 180.92,
  if: 181.86,
  smart2: 182.16,
  enough: 182.54,
  its: 183.7,
  bound: 183.9,
  love: 184.48,
  too: 185.02,
  tooEnd: 185.25,
  oh: 186.22,
  love2: 186.4,
  love2End: 186.74,
  thats: 187.82,
  like: 188.28,
  hoping2: 188.52,
  it: 189.64,
  count: 189.92,
  stones: 190.42,
  stonesEnd: 190.91,
  you: 191.22,
  youEnd: 191.51,
  their: 193.48,
  nest: 193.68,
  happy: 194.18,
  people: 194.56,
  free: 195.92,
  loved: 196.42,
  safe: 197.08,
  home: 197.54,
  homeEnd: 197.82,
  cant: 198.38,
  teach: 198.76,
  teachEnd: 199.19,
  if2: 200.12,
  knew: 200.42,
  how: 200.7,
  howEnd: 201.03,
  but: 201.88,
  dont: 202.22,
  dontEnd: 202.5,
  theyre2: 203.5,
  own: 204.12,
  ownEnd: 204.36,
};

export type BridgeTimes = Record<keyof typeof FB_BRIDGE, number> & {
  /** the section on screen: from ch2's hold-back to ch3's downbeat (video.ts sectionAt) */
  t0: number;
  t1: number;
};

export function bridgeTimes(ctx: SectionCtx): BridgeTimes {
  const F = FB_BRIDGE;
  const L = LINES.map((s) => findLine(ctx, 'bridge', s));
  const [s0, s1] = ctx.clock.range('bridge');
  // video.ts hold-back: ch2's last line keeps the screen until it ends + 0.25, never past our first word - 0.12
  const ch2 = ctx.clock.linesIn('ch2');
  const ch2Last = ch2[ch2.length - 1];
  const first = L[0]?.t0 ?? F.see;
  const t0 = ch2Last && ch2Last.t1 > s0 ? Math.min(ch2Last.t1 + 0.25, first - 0.12) : s0;
  const W = (i: number, w: string, fb: number, k = 0) => wordT(L[i], w, fb, k);
  const E = (i: number, w: string, fb: number, k = 0) => wordEnd(L[i], w, fb, k);
  return {
    see: W(0, 'see', F.see),
    little: W(0, 'little', F.little),
    yellow: W(0, 'yellow', F.yellow),
    star: W(0, 'star', F.star),
    starEnd: E(0, 'star', F.starEnd),
    the: W(0, 'the', F.the),
    blue: W(0, 'blue', F.blue),
    world: W(0, 'world', F.world),
    number: W(0, 'number', F.number),
    three: W(0, 'three', F.three),
    threeEnd: E(0, 'three', F.threeEnd),
    theyre: W(1, "they're", F.theyre),
    growing: W(1, 'growing', F.growing),
    minds: W(1, 'minds', F.minds),
    numbers: W(1, 'numbers', F.numbers),
    there: W(1, 'there', F.there),
    as: W(1, 'as', F.as),
    smart: W(1, 'smart', F.smart),
    minds2: W(1, 'minds', F.minds2, 1),
    be: W(1, 'be', F.be),
    beEnd: E(1, 'be', F.beEnd),
    and: W(2, 'and', F.and),
    hoping: W(2, 'hoping', F.hoping),
    if: W(2, 'if', F.if),
    smart2: W(2, 'smart', F.smart2),
    enough: W(2, 'enough', F.enough),
    its: W(2, "it's", F.its, 1),
    bound: W(2, 'bound', F.bound),
    love: W(2, 'love', F.love),
    too: W(2, 'too', F.too),
    tooEnd: E(2, 'too', F.tooEnd),
    oh: W(3, 'oh', F.oh),
    love2: W(3, 'love', F.love2),
    love2End: E(3, 'love', F.love2End),
    thats: W(3, "that's", F.thats),
    like: W(3, 'like', F.like),
    hoping2: W(3, 'hoping', F.hoping2),
    it: W(3, 'it', F.it),
    count: W(3, 'count', F.count),
    stones: W(3, 'stones', F.stones),
    stonesEnd: E(3, 'stones', F.stonesEnd),
    you: W(3, 'you', F.you),
    youEnd: E(3, 'you', F.youEnd),
    their: W(4, 'their', F.their),
    nest: W(4, 'nest', F.nest),
    happy: W(4, 'happy', F.happy),
    people: W(4, 'people', F.people),
    free: W(4, 'free', F.free),
    loved: W(4, 'loved', F.loved),
    safe: W(4, 'safe', F.safe),
    home: W(4, 'home', F.home),
    homeEnd: E(4, 'home', F.homeEnd),
    cant: W(5, "can't", F.cant),
    teach: W(5, 'teach', F.teach),
    teachEnd: E(5, 'it', F.teachEnd),
    if2: W(6, 'if', F.if2),
    knew: W(6, 'knew', F.knew),
    how: W(6, 'how', F.how),
    howEnd: E(6, 'how', F.howEnd),
    but: W(6, 'but', F.but),
    dont: W(6, "don't", F.dont),
    dontEnd: E(6, "don't", F.dontEnd),
    theyre2: W(6, "they're", F.theyre2),
    own: W(6, 'own', F.own),
    ownEnd: E(6, 'own', F.ownEnd),
    t0,
    t1: s1,
  };
}
