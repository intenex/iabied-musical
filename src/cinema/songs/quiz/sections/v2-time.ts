import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for verse 2 (builder C): question two, the gutted computer.
 * Every hit is keyed to an aligned word t0, found by the LINE's text and then
 * the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/could-a-superintelligence-do-that.json), used only if the
 * aligner ever loses a word. The generic helpers (findLine, wordT, wordEnd)
 * are shared with v3-time.ts.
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
/** t1 (end) of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

// ---------------------------------------------------------------- verse 2
export const LINES_V2 = [
  'Question two!',
  'Rip out the wifi, mics, the speakers, every drive',
  'Can the mind inside still get a message out?',
  "Not a peep! It's sealed up tight!",
  'Ding ding! Work the memory chips just right, they hum a radio song!',
  'Humans did that too!',
  'Ooooh!',
] as const;

export const FB_V2 = {
  question: 55.1,
  two: 55.78,
  twoEnd: 56.23,
  rip: 56.4,
  wifi: 57.08,
  mics: 57.86,
  speakers: 58.5,
  every: 59.3,
  drive: 59.7,
  driveEnd: 60.08,
  can: 60.28,
  mind: 60.58,
  inside: 60.96,
  still: 61.46,
  message: 61.94,
  out: 62.54,
  outEnd: 63.05,
  not: 62.82,
  peep: 63.26,
  its: 63.8,
  sealed: 64.04,
  up: 64.34,
  tight: 64.54,
  tightEnd: 64.86,
  ding1: 65.64,
  ding2: 66.0,
  ding2End: 66.75,
  work: 66.86,
  memory: 67.34,
  chips: 67.88,
  just: 68.2,
  right: 68.54,
  they: 68.84,
  hum: 69.0,
  radio: 69.32,
  song: 69.98,
  songEnd: 70.49,
  humans: 70.7,
  did: 71.42,
  that: 71.66,
  too: 72.04,
  tooEnd: 72.56,
  ooh: 72.86,
  oohEnd: 75.01,
};

export type V2Times = Record<keyof typeof FB_V2, number> & { t0: number; t1: number };

export function v2Times(ctx: SectionCtx): V2Times {
  const F = FB_V2;
  const L = LINES_V2.map((s) => findLine(ctx, 'v2', s));
  const [a, b] = ctx.clock.range('v2');
  return {
    question: wordT(L[0], 'question', F.question),
    two: wordT(L[0], 'two', F.two),
    twoEnd: wordEnd(L[0], 'two', F.twoEnd),
    rip: wordT(L[1], 'rip', F.rip),
    wifi: wordT(L[1], 'wifi', F.wifi),
    mics: wordT(L[1], 'mics', F.mics),
    speakers: wordT(L[1], 'speakers', F.speakers),
    every: wordT(L[1], 'every', F.every),
    drive: wordT(L[1], 'drive', F.drive),
    driveEnd: wordEnd(L[1], 'drive', F.driveEnd),
    can: wordT(L[2], 'can', F.can),
    mind: wordT(L[2], 'mind', F.mind),
    inside: wordT(L[2], 'inside', F.inside),
    still: wordT(L[2], 'still', F.still),
    message: wordT(L[2], 'message', F.message),
    out: wordT(L[2], 'out', F.out),
    outEnd: wordEnd(L[2], 'out', F.outEnd),
    not: wordT(L[3], 'not', F.not),
    peep: wordT(L[3], 'peep', F.peep),
    its: wordT(L[3], "it's", F.its),
    sealed: wordT(L[3], 'sealed', F.sealed),
    up: wordT(L[3], 'up', F.up),
    tight: wordT(L[3], 'tight', F.tight),
    tightEnd: wordEnd(L[3], 'tight', F.tightEnd),
    ding1: wordT(L[4], 'ding', F.ding1, 0),
    ding2: wordT(L[4], 'ding', F.ding2, 1),
    ding2End: wordEnd(L[4], 'ding', F.ding2End, 1),
    work: wordT(L[4], 'work', F.work),
    memory: wordT(L[4], 'memory', F.memory),
    chips: wordT(L[4], 'chips', F.chips),
    just: wordT(L[4], 'just', F.just),
    right: wordT(L[4], 'right', F.right),
    they: wordT(L[4], 'they', F.they),
    hum: wordT(L[4], 'hum', F.hum),
    radio: wordT(L[4], 'radio', F.radio),
    song: wordT(L[4], 'song', F.song),
    songEnd: wordEnd(L[4], 'song', F.songEnd),
    humans: wordT(L[5], 'humans', F.humans),
    did: wordT(L[5], 'did', F.did),
    that: wordT(L[5], 'that', F.that),
    too: wordT(L[5], 'too', F.too),
    tooEnd: wordEnd(L[5], 'too', F.tooEnd),
    ooh: wordT(L[6], 'ooooh', F.ooh),
    oohEnd: wordEnd(L[6], 'ooooh', F.oohEnd),
    t0: a,
    t1: b,
  };
}
