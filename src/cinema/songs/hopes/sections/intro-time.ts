import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder A's sections (intro, v1). Every hit is keyed to an
 * aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or a bare timestamp. FB values are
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
/** every word's t0 in a line (for printing a line word by word) */
export function wordTimes(line: Line | undefined, fb: number[]): number[] {
  if (!line || !line.words.length) return fb;
  return line.words.map((w) => w.t0);
}

// ---------------------------------------------------------------- intro
export const LINES_INTRO = [
  'Ladies and gentlemen!',
  'The reasons a superintelligent machine would surely keep us all around!',
  'The hopes!',
  'And the copes!',
] as const;

/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  ladies: 3.3,
  gentlemen: 3.86,
  gentlemenEnd: 4.4,
  the: 5.34,
  reasons: 5.52,
  superintelligent: 6.5,
  machine: 7.52,
  machineEnd: 8.12,
  surely: 8.64,
  keep: 9.1,
  us: 9.4,
  all: 9.68,
  around: 9.92,
  aroundEnd: 10.6,
  the2: 12.3,
  hopes: 12.46,
  hopesEnd: 13.18,
  and: 14.08,
  copes: 14.7,
  copesEnd: 15.58,
  /** v1's first word ("Oh"): the intro hands over 0.12 s before it (video.ts sectionAt) */
  v1First: 16.86,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & { end: number };

export function introTimes(ctx: SectionCtx): IntroTimes {
  const F = FB_INTRO;
  const L = LINES_INTRO.map((s) => findLine(ctx, 'intro', s));
  const v1First = ctx.clock.linesIn('v1')[0]?.t0 ?? F.v1First;
  return {
    ladies: wordT(L[0], 'ladies', F.ladies),
    gentlemen: wordT(L[0], 'gentlemen', F.gentlemen),
    gentlemenEnd: wordEnd(L[0], 'gentlemen', F.gentlemenEnd),
    the: wordT(L[1], 'the', F.the),
    reasons: wordT(L[1], 'reasons', F.reasons),
    superintelligent: wordT(L[1], 'superintelligent', F.superintelligent),
    machine: wordT(L[1], 'machine', F.machine),
    machineEnd: wordEnd(L[1], 'machine', F.machineEnd),
    surely: wordT(L[1], 'surely', F.surely),
    keep: wordT(L[1], 'keep', F.keep),
    us: wordT(L[1], 'us', F.us),
    all: wordT(L[1], 'all', F.all),
    around: wordT(L[1], 'around', F.around),
    aroundEnd: wordEnd(L[1], 'around', F.aroundEnd),
    the2: wordT(L[2], 'the', F.the2),
    hopes: wordT(L[2], 'hopes', F.hopes),
    hopesEnd: wordEnd(L[2], 'hopes', F.hopesEnd),
    and: wordT(L[3], 'and', F.and),
    copes: wordT(L[3], 'copes', F.copes),
    copesEnd: wordEnd(L[3], 'copes', F.copesEnd),
    v1First,
    end: v1First - 0.12,
  };
}

