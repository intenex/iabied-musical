import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder A's sections (intro, v1). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or a bare timestamp. FB values are
 * the aligned take's own seconds (public/timing/point-a-stick.json), used only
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

// ---------------------------------------------------------------- intro
export const LINES_INTRO = [
  'Fifteen-nineteen.',
  'The coast of Mexico.',
  "You're an Aztec warrior.",
  "And out on the water, there's a ship.",
  'Bigger than any boat you have ever seen.',
] as const;

/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  fifteen: 8.02,
  fifteenEnd: 9.3,
  the: 9.72,
  coast: 9.88,
  mexico: 10.42,
  mexicoEnd: 11.06,
  youre: 12.76,
  aztec: 13.18,
  warrior: 13.72,
  warriorEnd: 14.26,
  and: 15.8,
  water: 16.4,
  theres: 17.68,
  ship: 18.14,
  shipEnd: 18.34,
  bigger: 18.52,
  boat: 19.96,
  ever: 20.56,
  seen: 20.86,
  seenEnd: 21.18,
  /** v1's first word ("It's"): the intro hands over 0.12 s before it (video.ts sectionAt) */
  v1First: 24.1,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & { end: number };

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L = LINES_INTRO.map((s) => findLine(ctx, 'intro', s));
  const v1First = ctx.clock.linesIn('v1')[0]?.t0 ?? F.v1First;
  return {
    fifteen: wordT(L[0], 'fifteen-nineteen', F.fifteen),
    fifteenEnd: wordEnd(L[0], 'fifteen-nineteen', F.fifteenEnd),
    the: wordT(L[1], 'the', F.the),
    coast: wordT(L[1], 'coast', F.coast),
    mexico: wordT(L[1], 'mexico', F.mexico),
    mexicoEnd: wordEnd(L[1], 'mexico', F.mexicoEnd),
    youre: wordT(L[2], "you're", F.youre),
    aztec: wordT(L[2], 'aztec', F.aztec),
    warrior: wordT(L[2], 'warrior', F.warrior),
    warriorEnd: wordEnd(L[2], 'warrior', F.warriorEnd),
    and: wordT(L[3], 'and', F.and),
    water: wordT(L[3], 'water', F.water),
    theres: wordT(L[3], "there's", F.theres),
    ship: wordT(L[3], 'ship', F.ship),
    shipEnd: wordEnd(L[3], 'ship', F.shipEnd),
    bigger: wordT(L[4], 'bigger', F.bigger),
    boat: wordT(L[4], 'boat', F.boat),
    ever: wordT(L[4], 'ever', F.ever),
    seen: wordT(L[4], 'seen', F.seen),
    seenEnd: wordEnd(L[4], 'seen', F.seenEnd),
    v1First,
    end: v1First - 0.12,
  };
}

// ---------------------------------------------------------------- v1
export const LINES_V1 = [
  "It's bigger than a war canoe, bigger than a temple wall",
  "Bigger than a fleet of ours, how'd they build it at all?",
  'Count the warriors it could carry, sister, we have more upon the sand',
  'Sharpen your obsidian, we will meet them where they land',
] as const;

export const FB_V1 = {
  its: 24.1,
  war: 24.96,
  canoe: 25.28,
  canoeEnd: 25.91,
  bigger2: 26.3,
  temple: 26.96,
  wall: 27.64,
  wallEnd: 27.94,
  bigger3: 29.32,
  fleet: 30.3,
  of: 30.68,
  ours: 30.88,
  howd: 31.3,
  build: 31.76,
  all: 33.18,
  allEnd: 33.58,
  count: 33.68,
  warriors: 34.22,
  could: 35.24,
  carry: 35.5,
  carryEnd: 36.01,
  sister: 36.02,
  we: 36.74,
  more: 37.08,
  sand: 38.06,
  sandEnd: 38.36,
  sharpen: 39.68,
  obsidian: 40.66,
  obsidianEnd: 41.56,
  we2: 41.94,
  meet: 42.42,
  them: 42.76,
  land: 43.6,
  landEnd: 44.06,
  /** pre's first word: v1 hands over 0.12 s before it */
  preFirst: 44.2,
};

export type V1Times = Record<keyof typeof FB_V1, number> & { end: number };

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const L = LINES_V1.map((s) => findLine(ctx, 'v1', s));
  const preFirst = ctx.clock.linesIn('pre')[0]?.t0 ?? F.preFirst;
  return {
    its: wordT(L[0], "it's", F.its),
    war: wordT(L[0], 'war', F.war),
    canoe: wordT(L[0], 'canoe', F.canoe),
    canoeEnd: wordEnd(L[0], 'canoe', F.canoeEnd),
    bigger2: wordT(L[0], 'bigger', F.bigger2, 1),
    temple: wordT(L[0], 'temple', F.temple),
    wall: wordT(L[0], 'wall', F.wall),
    wallEnd: wordEnd(L[0], 'wall', F.wallEnd),
    bigger3: wordT(L[1], 'bigger', F.bigger3),
    fleet: wordT(L[1], 'fleet', F.fleet),
    of: wordT(L[1], 'of', F.of),
    ours: wordT(L[1], 'ours', F.ours),
    howd: wordT(L[1], "how'd", F.howd),
    build: wordT(L[1], 'build', F.build),
    all: wordT(L[1], 'all', F.all),
    allEnd: wordEnd(L[1], 'all', F.allEnd),
    count: wordT(L[2], 'count', F.count),
    warriors: wordT(L[2], 'warriors', F.warriors),
    could: wordT(L[2], 'could', F.could),
    carry: wordT(L[2], 'carry', F.carry),
    carryEnd: wordEnd(L[2], 'carry', F.carryEnd),
    sister: wordT(L[2], 'sister', F.sister),
    we: wordT(L[2], 'we', F.we),
    more: wordT(L[2], 'more', F.more),
    sand: wordT(L[2], 'sand', F.sand),
    sandEnd: wordEnd(L[2], 'sand', F.sandEnd),
    sharpen: wordT(L[3], 'sharpen', F.sharpen),
    obsidian: wordT(L[3], 'obsidian', F.obsidian),
    obsidianEnd: wordEnd(L[3], 'obsidian', F.obsidianEnd),
    we2: wordT(L[3], 'we', F.we2),
    meet: wordT(L[3], 'meet', F.meet),
    them: wordT(L[3], 'them', F.them),
    land: wordT(L[3], 'land', F.land),
    landEnd: wordEnd(L[3], 'land', F.landEnd),
    preFirst,
    end: preFirst - 0.12,
  };
}

/** the skeptic's whole first line, word by word (for his scroll's bob) */
export function lineWords(ctx: SectionCtx, id: string, text: string): number[] {
  return findLine(ctx, id, text)?.words.map((w) => w.t0) ?? [];
}
