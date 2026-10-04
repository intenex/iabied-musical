import type { SectionCtx } from '../../../song.ts';

/**
 * DEF, HOOK and FINAL word times (builder B). Every hit keys to an aligned word
 * t0, found by the LINE's text and then the WORD's text (letters only, case
 * ignored; the k-th match when a word repeats in the line), never by index or
 * bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/prompt-critical.json), used only if the aligner loses a word.
 *
 * DEF (spoken, THE ENGINEER):
 *   D1 "That's called prompt critical."      That's 80.50 · called 80.70 · prompt 80.98 · critical 81.34–81.75
 *   D2 "Prompt, as in right now."             Prompt 82.50 · as 83.72 · right 83.98 · now 84.22–84.49
 *   D3 "Critical, as in it won't stop."       Critical 85.34 · as 86.06 · won't 86.40 · stop 86.70–87.03
 *   D4 "Curse two."                           Curse 87.88 · two 88.28–88.53
 *   D5 "Narrow margins."                      Narrow 89.04 · margins 89.40–90.00
 *   D6 "How close is safe to gone?"           How 90.78 · close 90.98 · safe 92.16 · gone 92.62–92.91
 * HOOK (sung, THE GAUGE) · FINAL repeats it (final times in brackets):
 *   H1 "Ten thousand sparks make ten thousand and six."   Ten 92.92 [235.72] · sparks 93.86 [237.54] ·
 *        make 94.56 [238.20] · six 95.94 [239.62] · ends 96.52 [240.20]
 *   H2 "Safe."                                           97.06 [240.76]
 *   H3 "Ten thousand sparks make ten thousand sixty-five." Ten 97.64 [241.34] · make 99.06 [242.80] ·
 *        sixty-five 100.52 [244.20] · ends 102.38 [245.92]
 *   H4 "Gone."                                           102.50 [246.53]
 *   H5 "Prompt critical, prompt critical."               Prompt 103.36 [247.04] · prompt(2) 104.50 [248.20]
 *   H6 "A hair between safe and gone."                   hair 105.62 [249.34] · safe 106.48 [250.18] · gone 107.06 [250.76]
 *   H7 "For a reactor, the math tells you where that line is."  reactor 108.10 [251.80] · math 109.08 [252.76] ·
 *        where 109.94 [253.62] · line 110.50 [254.22] · is 110.90 [254.58]
 *   H8 "But nobody knows the line for an AI mind."       But 111.52 [255.22] · knows 112.20 [255.90] ·
 *        line 114.20 [257.90] · AI 115.70 [259.40] · mind 116.18 [259.88] · ends 116.88 [260.40]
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

export const DEF_LINES = {
  D1: "That's called prompt critical.",
  D2: 'Prompt, as in right now.',
  D3: "Critical, as in it won't stop.",
  D4: 'Curse two.',
  D5: 'Narrow margins.',
  D6: 'How close is safe to gone?',
} as const;

export const HOOK_LINES = {
  H1: 'Ten thousand sparks make ten thousand and six.',
  H2: 'Safe.',
  H3: 'Ten thousand sparks make ten thousand sixty-five.',
  H4: 'Gone.',
  H5: 'Prompt critical, prompt critical.',
  H6: 'A hair between safe and gone.',
  H7: 'For a reactor, the math tells you where that line is.',
  H8: 'But nobody knows the line for an AI mind.',
} as const;

export function defTimes(ctx: SectionCtx) {
  const f = (k: keyof typeof DEF_LINES) => findLine(ctx, 'def', DEF_LINES[k]);
  const D1 = f('D1'), D2 = f('D2'), D3 = f('D3'), D4 = f('D4'), D5 = f('D5'), D6 = f('D6');
  return {
    d1: D1?.t0 ?? 80.5,
    d1Prompt: wordT(D1, 'prompt', 80.98),
    d1Critical: wordT(D1, 'critical', 81.34),
    d1End: D1?.t1 ?? 81.75,
    d2: D2?.t0 ?? 82.5,
    d2Right: wordT(D2, 'right', 83.98),
    d2Now: wordT(D2, 'now', 84.22),
    d2End: D2?.t1 ?? 84.49,
    d3: D3?.t0 ?? 85.34,
    d3Wont: wordT(D3, "won't", 86.4),
    d3Stop: wordT(D3, 'stop', 86.7),
    d3End: D3?.t1 ?? 87.03,
    d4: D4?.t0 ?? 87.88,
    d4Two: wordT(D4, 'two', 88.28),
    d5: D5?.t0 ?? 89.04,
    d5Margins: wordT(D5, 'margins', 89.4),
    d5End: D5?.t1 ?? 90.0,
    d6: D6?.t0 ?? 90.78,
    d6Close: wordT(D6, 'close', 90.98),
    d6Safe: wordT(D6, 'safe', 92.16),
    d6Gone: wordT(D6, 'gone', 92.62),
    d6End: D6?.t1 ?? 92.91,
  };
}

/** the hook's word times, for `id` = 'hook' or 'final' (the same eight lines) */
export function hookTimes(ctx: SectionCtx, id: 'hook' | 'final') {
  const F = id === 'final';
  const fb = (h: number, f: number) => (F ? f : h);
  const f = (k: keyof typeof HOOK_LINES) => findLine(ctx, id, HOOK_LINES[k]);
  const H1 = f('H1'), H2 = f('H2'), H3 = f('H3'), H4 = f('H4'), H5 = f('H5'), H6 = f('H6'), H7 = f('H7'), H8 = f('H8');
  return {
    h1: H1?.t0 ?? fb(92.92, 235.72),
    h1Sparks: wordT(H1, 'sparks', fb(93.86, 237.54)),
    h1Make: wordT(H1, 'make', fb(94.56, 238.2)),
    h1Six: wordT(H1, 'six', fb(95.94, 239.62)),
    h1End: H1?.t1 ?? fb(96.52, 240.2),
    safe: H2?.t0 ?? fb(97.06, 240.76),
    safeEnd: H2?.t1 ?? fb(97.63, 241.33),
    h3: H3?.t0 ?? fb(97.64, 241.34),
    h3Make: wordT(H3, 'make', fb(99.06, 242.8)),
    h3Thousand2: wordT(H3, 'thousand', fb(99.64, 243.34), 1),
    h3SixtyFive: wordT(H3, 'sixtyfive', fb(100.52, 244.2)),
    h3End: H3?.t1 ?? fb(102.38, 245.92),
    gone: H4?.t0 ?? fb(102.5, 246.53),
    goneEnd: H4?.t1 ?? fb(103.35, 247.03),
    h5: H5?.t0 ?? fb(103.36, 247.04),
    h5Prompt2: wordT(H5, 'prompt', fb(104.5, 248.2), 1),
    h5End: H5?.t1 ?? fb(105.34, 248.97),
    h6: H6?.t0 ?? fb(105.54, 249.24),
    h6Hair: wordT(H6, 'hair', fb(105.62, 249.34)),
    h6Safe: wordT(H6, 'safe', fb(106.48, 250.18)),
    h6Gone: wordT(H6, 'gone', fb(107.06, 250.76)),
    h6End: H6?.t1 ?? fb(107.7, 251.26),
    h7: H7?.t0 ?? fb(107.76, 251.5),
    h7Reactor: wordT(H7, 'reactor', fb(108.1, 251.8)),
    h7Math: wordT(H7, 'math', fb(109.08, 252.76)),
    h7Where: wordT(H7, 'where', fb(109.94, 253.62)),
    h7Line: wordT(H7, 'line', fb(110.5, 254.22)),
    h7Is: wordT(H7, 'is', fb(110.9, 254.58)),
    h7End: H7?.t1 ?? fb(111.51, 255.21),
    h8: H8?.t0 ?? fb(111.52, 255.22),
    h8Knows: wordT(H8, 'knows', fb(112.2, 255.9)),
    h8Line: wordT(H8, 'line', fb(114.2, 257.9)),
    h8AI: wordT(H8, 'AI', fb(115.7, 259.4)),
    h8Mind: wordT(H8, 'mind', fb(116.18, 259.88)),
    h8End: H8?.t1 ?? fb(116.88, 260.4),
  };
}
export type HookT = ReturnType<typeof hookTimes>;
export type DefT = ReturnType<typeof defTimes>;
