import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO + V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare
 * timestamp. FB values are the take's own seconds (public/timing/where-theres-life.json), used only if the
 * aligner loses a word.
 *
 * INTRO: solo grand piano, rubato, no singing (0 → 16.73, v1's downbeat); a low swell at ≈7–8 s (SWELL).
 * V1 (THE NARRATOR, `lead`, softly over the piano):
 *   L1 "Nineteen seventy-two, a bomb tore a plane apart in the sky"   Nineteen 17.20 · tore 20.36 · apart 21.34 · sky 22.28
 *   L2 "A flight attendant fell six miles. We'd have called it: "she'll die""
 *                                                   A 24.62 · fell 25.78 · miles 26.82 · We'd 27.48 · she'll 29.36 · die 29.64
 *   L3 "Easy call. But she lived. Walked with a limp all her days"    Easy 31.94 · lived 33.46 · Walked 34.34 · limp 35.04 · days 36.48
 *   L4 "All who are among the living have hope, the old book says"    All 38.62 · living 40.34 · hope 41.46 · old 43.08 · says 43.74
 * v1 leaves the screen when v2 takes it (video.ts sectionAt: v1's last line's end + 0.25, ≈44.62).
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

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
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** the piano's low swell in the intro (no beat or word to key it: the take's own seconds) */
export const SWELL = 7.2;

export const V1_LINES = {
  L1: 'Nineteen seventy-two, a bomb tore a plane apart in the sky',
  L2: 'A flight attendant fell six miles. We\'d have called it: "she\'ll die"',
  L3: 'Easy call. But she lived. Walked with a limp all her days',
  L4: 'All who are among the living have hope, the old book says',
};

export function introTimes(ctx: SectionCtx) {
  const v1 = ctx.clock.score.sections.find((s) => s.id === 'v1');
  return {
    swell: SWELL,
    /** the intro hands over to v1 on its downbeat */
    end: v1 ? ctx.clock.T(v1.bar) : 16.73,
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(V1_LINES).map(([k, v]) => [k, findLine(ctx, 'v1', v)])) as Record<keyof typeof V1_LINES, Line | undefined>;
  const v1 = ctx.clock.score.sections.find((s) => s.id === 'v1');
  const v2First = ctx.clock.linesIn('v2')[0];
  const last = L.L4;
  return {
    start: v1 ? ctx.clock.T(v1.bar) : 16.73,
    nineteen: L.L1?.t0 ?? 17.2,
    tore: wordT(L.L1, 'tore', 20.36),
    apart: wordT(L.L1, 'apart', 21.34),
    sky: wordT(L.L1, 'sky', 22.28),
    skyEnd: L.L1?.t1 ?? 22.7,
    a: L.L2?.t0 ?? 24.62,
    fell: wordT(L.L2, 'fell', 25.78),
    miles: wordT(L.L2, 'miles', 26.82),
    wed: wordT(L.L2, "We'd", 27.48),
    shell: wordT(L.L2, "she'll", 29.36),
    die: wordT(L.L2, 'die', 29.64),
    dieEnd: L.L2?.t1 ?? 30.2,
    easy: L.L3?.t0 ?? 31.94,
    call: wordT(L.L3, 'call', 32.22),
    lived: wordT(L.L3, 'lived', 33.46),
    livedEnd: wordEnd(L.L3, 'lived', 33.9),
    walked: wordT(L.L3, 'walked', 34.34),
    limp: wordT(L.L3, 'limp', 35.04),
    days: wordT(L.L3, 'days', 36.48),
    daysEnd: L.L3?.t1 ?? 37.2,
    all: last?.t0 ?? 38.62,
    living: wordT(last, 'living', 40.34),
    hope: wordT(last, 'hope', 41.46),
    old: wordT(last, 'old', 43.08),
    says: wordT(last, 'says', 43.74),
    /** v1 leaves the screen here (video.ts sectionAt's hold-back) */
    end: Math.min((last?.t1 ?? 44.37) + 0.25, (v2First?.t0 ?? 45.46) - 0.12),
  };
}
export type V1Times = ReturnType<typeof v1Times>;
