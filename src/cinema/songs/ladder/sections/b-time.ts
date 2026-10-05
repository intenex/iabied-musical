import type { SectionCtx } from '../../../song.ts';

/**
 * HOOK 1 + HOOK 2 word times (builder B). Every hit keys to an aligned word t0, found by the LINE's text, then
 * the WORD's text (letters only, case ignored; the k-th match when a word repeats in a line, e.g. "Climb" k=0
 * and "(climb)" k=1; the n-th line when a line repeats in a section, e.g. hook 2's two "In the dark" lines),
 * never by index or a bare timestamp. FB values are the take's own seconds (public/timing/ladder-in-the-dark.json),
 * used only if the aligner loses a word. E's hook 3 can call hookTimes(ctx, 'hook3') too (FB from hook 1 + Δ).
 *
 * hook1 (the gang chant, `choir`):                         hook2:
 *   L1 "Climb (climb), fifty billion"         31.69 · (climb) 32.60 · fifty 33.65        87.92 · 88.70 · 89.81
 *   L2 "Climb (climb), two-fifty billion"     34.84 · 35.70 · two-fifty 36.06            91.03 · 91.78 · 92.19
 *   L3 "Climb (climb), a trillion and a quarter" 37.95 · 38.80 · trillion 39.48         94.15 · 94.91 · 95.59
 *   L4 "Climb (climb), nobody knows where the ladder ends" 41.07 · 41.96 · nobody 42.10 · ladder 43.40 · ends 43.94
 *                                                                                        97.26 · 98.05 · 98.19 · 99.50 · 100.09
 *   L5 "In the dark, in the dark"             44.66 · dark 45.00 · dark 46.56            100.73 · 101.13 · 101.91
 *   L5b (hook 2 only) "In the dark, in the dark"                                         102.28 · 102.71 · 103.46
 *   L6 "Every rung pays five times more"      47.80 (each word: 47.80 48.16 48.52 48.90 49.28 49.70)   103.90 … 105.81
 *   L7 "And the top one (boom)"               50.15 · top 50.44 · (boom) 51.24 (–51.89)  106.25 · 106.54 · 107.32 (–108.20)
 *   L8 "Nobody knows which one's the top one" 54.34 · top 55.90 · end 56.63              110.48 · 112.00 · 112.80
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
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

export const HOOK = {
  L1: 'Climb (climb), fifty billion',
  L2: 'Climb (climb), two-fifty billion',
  L3: 'Climb (climb), a trillion and a quarter',
  L4: 'Climb (climb), nobody knows where the ladder ends',
  L5: 'In the dark, in the dark',
  L6: 'Every rung pays five times more',
  L7: 'And the top one (boom)',
  L8: "Nobody knows which one's the top one",
};

/** the hook's word times in section `id` (hook1, hook2, hook3): fb = the take's seconds for that hook */
export function hookTimes(ctx: SectionCtx, id: 'hook1' | 'hook2' | 'hook3') {
  // fallbacks: hook 1's seconds, shifted by each hook's own start (hook 2 has a second "In the dark" line)
  const D = id === 'hook1' ? 0 : id === 'hook2' ? 56.23 : 121.61;
  const two = id === 'hook2';
  const late = two ? 2.1 : 0; // hook 2's extra "In the dark" pushes the back half later
  const F = (s: number, after = false) => s + D + (after ? late : 0);
  const l1 = findLine(ctx, id, HOOK.L1), l2 = findLine(ctx, id, HOOK.L2), l3 = findLine(ctx, id, HOOK.L3);
  const l4 = findLine(ctx, id, HOOK.L4), l5 = findLine(ctx, id, HOOK.L5, 0), l5b = two ? findLine(ctx, id, HOOK.L5, 1) : undefined;
  const l6 = findLine(ctx, id, HOOK.L6), l7 = findLine(ctx, id, HOOK.L7), l8 = findLine(ctx, id, HOOK.L8);
  const climb = [wordT(l1, 'Climb', F(31.69)), wordT(l2, 'Climb', F(34.84)), wordT(l3, 'Climb', F(37.95)), wordT(l4, 'Climb', F(41.07))];
  const echo = [wordT(l1, 'climb', F(32.6), 1), wordT(l2, 'climb', F(35.7), 1), wordT(l3, 'climb', F(38.8), 1), wordT(l4, 'climb', F(41.96), 1)];
  const darks = [wordT(l5, 'dark', F(45.0), 0), wordT(l5, 'dark', F(46.56), 1)];
  if (l5b) darks.push(wordT(l5b, 'dark', F(45.0) + 1.58, 0), wordT(l5b, 'dark', F(46.56) + 0.9, 1));
  const every = l6?.words.map((w) => w.t0) ?? [47.8, 48.16, 48.52, 48.9, 49.28, 49.7].map((s) => F(s, true));
  return {
    climb,
    echo,
    fifty: wordT(l1, 'fifty', F(33.65)),
    fiftyEnd: wordEnd(l1, 'billion', F(34.83)),
    twoFifty: wordT(l2, 'twofifty', F(36.06)),
    twoFiftyEnd: wordEnd(l2, 'billion', F(37.81)),
    trillion: wordT(l3, 'trillion', F(39.48)),
    quarterEnd: wordEnd(l3, 'quarter', F(40.93)),
    nobody: wordT(l4, 'nobody', F(42.1)),
    knows: wordT(l4, 'knows', F(42.66)),
    where: wordT(l4, 'where', F(43.1)),
    ladder: wordT(l4, 'ladder', F(43.4)),
    ends: wordT(l4, 'ends', F(43.94)),
    endsEnd: wordEnd(l4, 'ends', F(44.24)),
    dark0: l5?.t0 ?? F(44.66),
    darks,
    darkEnd: (l5b ?? l5)?.t1 ?? F(47.31, false) + (two ? 1.45 : 0),
    every,
    more: wordT(l6, 'more', F(49.7, true)),
    moreEnd: wordEnd(l6, 'more', F(50.0, true)),
    and: wordT(l7, 'And', F(50.15, true)),
    top: wordT(l7, 'top', F(50.44, true)),
    boom: wordT(l7, 'boom', F(51.24, true)),
    boomEnd: wordEnd(l7, 'boom', F(51.89, true)),
    nobody2: wordT(l8, 'Nobody', F(54.34, true)),
    which: wordT(l8, 'which', F(55.36, true)),
    top2: wordT(l8, 'top', F(55.9, true)),
    end: l8?.t1 ?? F(56.63, true),
  };
}
export type HookTimes = ReturnType<typeof hookTimes>;
