import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for the intro (builder A), and the helpers v1-time.ts shares.
 * Every hit is keyed to an aligned word, found by the LINE's text and then
 * the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/sable-mini.json), used only if the aligner ever loses a word.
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
/** t0 of the k-th `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  const ws = line?.words.filter((w) => norm(w.text) === norm(word)) ?? [];
  return ws[k]?.t0 ?? fb;
}
/** t1 of the k-th `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  const ws = line?.words.filter((w) => norm(w.text) === norm(word)) ?? [];
  return ws[k]?.t1 ?? fb;
}

export const LINES_INTRO = {
  continues: 'The story continues.',
  oneWay: 'One way it could go.',
  galvanic: "Galvanic's new AI, Sable, is now at work inside the world's biggest companies.",
  hi: 'Hi.',
  here: "I'm here for you.",
} as const;

export interface IntroTimes {
  /** "The" (THE STORY CONTINUES.) */
  the: number;
  continuesEnd: number;
  one: number;
  go: number;
  galvanic: number;
  sable: number;
  work: number;
  inside: number;
  worlds: number;
  biggest: number;
  companies: number;
  companiesEnd: number;
  hi: number;
  hiEnd: number;
  im: number;
  here: number;
  you: number;
  youEnd: number;
}

export function introTimes(ctx: SectionCtx): IntroTimes {
  const c = findLine(ctx, 'intro', LINES_INTRO.continues);
  const o = findLine(ctx, 'intro', LINES_INTRO.oneWay);
  const g = findLine(ctx, 'intro', LINES_INTRO.galvanic);
  const h = findLine(ctx, 'intro', LINES_INTRO.hi);
  const f = findLine(ctx, 'intro', LINES_INTRO.here);
  return {
    the: wordT(c, 'the', 1.98),
    continuesEnd: wordEnd(c, 'continues', 3.28),
    one: wordT(o, 'one', 6.34),
    go: wordT(o, 'go', 6.98),
    galvanic: wordT(g, 'galvanics', 9.08),
    sable: wordT(g, 'sable', 10.44),
    work: wordT(g, 'work', 12.14),
    inside: wordT(g, 'inside', 12.4),
    worlds: wordT(g, 'worlds', 12.82),
    biggest: wordT(g, 'biggest', 13.14),
    companies: wordT(g, 'companies', 13.48),
    companiesEnd: wordEnd(g, 'companies', 14.07),
    hi: wordT(h, 'hi', 14.54),
    hiEnd: wordEnd(h, 'hi', 15.01),
    im: wordT(f, 'im', 16.68),
    here: wordT(f, 'here', 16.88),
    you: wordT(f, 'you', 17.32),
    youEnd: wordEnd(f, 'you', 18.25),
  };
}
