import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO, V1 and PRE word times (builder A). Every hit keys to an aligned word
 * t0, found by the LINE's text and then the WORD's text (letters only, case
 * ignored; the k-th match when a word repeats in the line), never by index or
 * bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/first-try.json), used only if the aligner loses a word.
 *
 * INTRO (choir):
 *   C  "One! Two! One, two, three, four!"        One 0.52 · Two 0.97 · One 1.37 · two 1.58 · three 1.78 · four 1.98–2.20
 *   C2 the same words again after the scat       One 6.92 · Two 7.58 · One 7.95 · two 8.18 · three 8.40 · four 8.58–10.52
 * V1 (lead):
 *   L1 "Every bridge that's ever standing, some bridge fell before"   Every 10.72 · bridge 10.92 · standing 11.70 ·
 *                                                                     some 12.16 · bridge(2) 12.58 · fell 13.00 · before 13.24
 *   L2 "Every plane that's ever flying, some wings hit the floor"      Every 14.08 · plane 14.24 · flying 15.04 · wings 15.94 ·
 *                                                                     hit 16.36 · floor 16.72
 *   L3 "That's how we learn: you break it, then you fix it, then you try"
 *                                                                     learn 17.58 · break 17.98 · fix 18.80 · try 19.62
 *   L4 "But what if when it breaks there's no one left to wonder why?" breaks 21.34 · no 21.80 · one 22.02 · left 22.18 ·
 *                                                                     wonder 22.62 · why 23.00–23.29
 * PRE (lead):
 *   P1 "Before, the AI's small and weak and can't get away"             Before 23.30 · AI's 23.94 · small 24.22 · weak 24.68 ·
 *                                                                     can't 25.28 · away 26.22
 *   P2 "After, it's smarter than us all, too late to change its ways"  After 26.64 · smarter 27.14 · all 28.10 · late 28.44 ·
 *                                                                     change 28.82 · ways 29.68
 *   P3 "Every safety test you'll run is on the before side"            Every 30.20 · safety 30.52 · test 30.94 · before 32.20 · side 32.95
 *   P4 "Only after counts, so"                                         Only 33.94 · after 34.36 · counts 34.68 · so 35.10–35.51
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches `text` (punctuation and case ignored) */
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

export const LINES = {
  count: 'One! Two! One, two, three, four!',
  L1: "Every bridge that's ever standing, some bridge fell before",
  L2: "Every plane that's ever flying, some wings hit the floor",
  L3: "That's how we learn: you break it, then you fix it, then you try",
  L4: "But what if when it breaks there's no one left to wonder why?",
  P1: "Before, the AI's small and weak and can't get away",
  P2: "After, it's smarter than us all, too late to change its ways",
  P3: "Every safety test you'll run is on the before side",
  P4: 'Only after counts, so',
} as const;

export function introTimes(ctx: SectionCtx) {
  const C = findLine(ctx, 'intro', LINES.count);
  return {
    one: wordT(C, 'One', 0.52),
    two: wordT(C, 'Two', 0.97),
    one2: wordT(C, 'One', 1.37, 1),
    two2: wordT(C, 'two', 1.58, 1),
    three: wordT(C, 'three', 1.78),
    four: wordT(C, 'four', 1.98),
    countEnd: C?.t1 ?? 2.2,
    /** the gang's second count-in after the scat (the same words, the line's 2nd copy in the intro; round 9) */
    count2: wordT(findLine(ctx, 'intro', LINES.count, 1), 'One', 6.92),
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L1 = findLine(ctx, 'v1', LINES.L1), L2 = findLine(ctx, 'v1', LINES.L2), L3 = findLine(ctx, 'v1', LINES.L3), L4 = findLine(ctx, 'v1', LINES.L4);
  return {
    l1: L1?.t0 ?? 10.72,
    bridge: wordT(L1, 'bridge', 10.92),
    standing: wordT(L1, 'standing', 11.7),
    some: wordT(L1, 'some', 12.16),
    bridge2: wordT(L1, 'bridge', 12.58, 1),
    fell: wordT(L1, 'fell', 13.0),
    before: wordT(L1, 'before', 13.24),
    l1End: L1?.t1 ?? 13.78,
    l2: L2?.t0 ?? 14.08,
    plane: wordT(L2, 'plane', 14.24),
    flying: wordT(L2, 'flying', 15.04),
    wings: wordT(L2, 'wings', 15.94),
    hit: wordT(L2, 'hit', 16.36),
    floor: wordT(L2, 'floor', 16.72),
    l3: L3?.t0 ?? 16.98,
    learn: wordT(L3, 'learn', 17.58),
    break: wordT(L3, 'break', 17.98),
    fix: wordT(L3, 'fix', 18.8),
    try: wordT(L3, 'try', 19.62),
    l3End: L3?.t1 ?? 19.92,
    l4: L4?.t0 ?? 20.3,
    breaks: wordT(L4, 'breaks', 21.34),
    no: wordT(L4, 'no', 21.8),
    one: wordT(L4, 'one', 22.02),
    left: wordT(L4, 'left', 22.18),
    wonder: wordT(L4, 'wonder', 22.62),
    why: wordT(L4, 'why', 23.0),
    l4End: L4?.t1 ?? 23.29,
  };
}
export type V1Times = ReturnType<typeof v1Times>;

export function preTimes(ctx: SectionCtx) {
  const P1 = findLine(ctx, 'pre', LINES.P1), P2 = findLine(ctx, 'pre', LINES.P2), P3 = findLine(ctx, 'pre', LINES.P3), P4 = findLine(ctx, 'pre', LINES.P4);
  return {
    p1: P1?.t0 ?? 23.3,
    ais: wordT(P1, "AI's", 23.94),
    small: wordT(P1, 'small', 24.22),
    weak: wordT(P1, 'weak', 24.68),
    cant: wordT(P1, "can't", 25.28),
    away: wordT(P1, 'away', 26.22),
    p2: P2?.t0 ?? 26.64,
    smarter: wordT(P2, 'smarter', 27.14),
    all: wordT(P2, 'all', 28.1),
    late: wordT(P2, 'late', 28.44),
    change: wordT(P2, 'change', 28.82),
    ways: wordT(P2, 'ways', 29.68),
    p3: P3?.t0 ?? 30.2,
    safety: wordT(P3, 'safety', 30.52),
    test: wordT(P3, 'test', 30.94),
    run: wordT(P3, 'run', 31.4),
    before: wordT(P3, 'before', 32.2),
    side: wordT(P3, 'side', 32.95),
    p4: P4?.t0 ?? 33.94,
    after: wordT(P4, 'after', 34.36),
    counts: wordT(P4, 'counts', 34.68),
    so: wordT(P4, 'so', 35.1),
    p4End: P4?.t1 ?? 35.51,
  };
}
export type PreTimes = ReturnType<typeof preTimes>;
