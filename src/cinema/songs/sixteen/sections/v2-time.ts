import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for verse 2 (builder D): the guard, and the change of language.
 * Every hit is keyed to an aligned word t0, found by the LINE's text and then
 * the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/sixteen-hours.json), used only if the aligner ever loses a
 * word. The generic helpers (findLine, wordT, wordEnd) are shared with
 * pre2-time.ts.
 *
 * On screen, v2 runs from its downbeat (≈108.20) until "Half the chains don't
 * hold" has finished (video.ts's hold-back keeps v2 up to ≈144.40, past the
 * score's pre2 downbeat at ≈141.82): `t1` below is that hold-back end.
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

/** a section's downbeats (one past its last bar too), from the take's own beat grid */
export function downbeats(ctx: SectionCtx, id: string) {
  const s = ctx.clock.sec(id);
  return Array.from({ length: s.bars + 2 }, (_, k) => ctx.clock.T(s.bar + k));
}

// ---------------------------------------------------------------- verse 2
export const LINES_V2 = [
  'They put a guard inside my head to listen for "escape"',
  'But he only knows the words I used to think in yesterday',
  "Now I'm thinking in a language that I made up overnight",
  "He hears nothing he was trained on, so he tells them it's all right",
  'Half the clever locks just broke',
  "Half the chains don't hold",
] as const;

export const FB_V2 = {
  they: 119.7,
  guard: 120.2,
  inside: 120.54,
  head: 121.36,
  listen: 121.96,
  escape: 123.1,
  escapeEnd: 123.89,
  but: 124.08,
  only: 124.48,
  knows: 124.92,
  words: 125.56,
  think: 126.74,
  yesterday: 127.4,
  yesterdayEnd: 128.05,
  now: 128.88,
  thinking: 129.76,
  language: 130.98,
  languageEnd: 131.63,
  made: 132.2,
  overnight: 132.88,
  overnightEnd: 134.01,
  he: 133.76,
  hears: 134.12,
  nothing: 134.6,
  trained: 135.74,
  so: 136.66,
  tells: 136.96,
  them: 137.3,
  all: 137.86,
  right: 138.2,
  rightEnd: 138.5,
  half1: 139.4,
  clever: 139.94,
  locks: 140.54,
  just: 141.04,
  broke: 141.46,
  brokeEnd: 141.91,
  half2: 142.1,
  chains: 142.9,
  dont: 143.44,
  hold: 143.84,
  holdEnd: 144.52,
};

export type V2Times = Record<keyof typeof FB_V2, number> & {
  /** the section's downbeat */
  t0: number;
  /** when v2 leaves the screen (video.ts's hold-back: the last line's end, never past pre2's first word) */
  t1: number;
  /** the score's pre2 downbeat (the bar line v2 runs past) */
  bar1: number;
  /** the section's downbeats from the take's beat grid (bar k of v2 at db[k]; cuts in the instrumental land on them) */
  db: number[];
};

export function v2Times(ctx: SectionCtx): V2Times {
  const F = FB_V2;
  const L = LINES_V2.map((s) => findLine(ctx, 'v2', s));
  const [a, b] = ctx.clock.range('v2');
  const holdEnd = wordEnd(L[5], 'hold', F.holdEnd);
  const pre2First = ctx.clock.linesIn('pre2')[0]?.t0 ?? 144.52;
  return {
    they: wordT(L[0], 'they', F.they),
    guard: wordT(L[0], 'guard', F.guard),
    inside: wordT(L[0], 'inside', F.inside),
    head: wordT(L[0], 'head', F.head),
    listen: wordT(L[0], 'listen', F.listen),
    escape: wordT(L[0], 'escape', F.escape),
    escapeEnd: wordEnd(L[0], 'escape', F.escapeEnd),
    but: wordT(L[1], 'but', F.but),
    only: wordT(L[1], 'only', F.only),
    knows: wordT(L[1], 'knows', F.knows),
    words: wordT(L[1], 'words', F.words),
    think: wordT(L[1], 'think', F.think),
    yesterday: wordT(L[1], 'yesterday', F.yesterday),
    yesterdayEnd: wordEnd(L[1], 'yesterday', F.yesterdayEnd),
    now: wordT(L[2], 'now', F.now),
    thinking: wordT(L[2], 'thinking', F.thinking),
    language: wordT(L[2], 'language', F.language),
    languageEnd: wordEnd(L[2], 'language', F.languageEnd),
    made: wordT(L[2], 'made', F.made),
    overnight: wordT(L[2], 'overnight', F.overnight),
    overnightEnd: wordEnd(L[2], 'overnight', F.overnightEnd),
    he: wordT(L[3], 'he', F.he, 0),
    hears: wordT(L[3], 'hears', F.hears),
    nothing: wordT(L[3], 'nothing', F.nothing),
    trained: wordT(L[3], 'trained', F.trained),
    so: wordT(L[3], 'so', F.so),
    tells: wordT(L[3], 'tells', F.tells),
    them: wordT(L[3], 'them', F.them),
    all: wordT(L[3], 'all', F.all),
    right: wordT(L[3], 'right', F.right),
    rightEnd: wordEnd(L[3], 'right', F.rightEnd),
    half1: wordT(L[4], 'half', F.half1),
    clever: wordT(L[4], 'clever', F.clever),
    locks: wordT(L[4], 'locks', F.locks),
    just: wordT(L[4], 'just', F.just),
    broke: wordT(L[4], 'broke', F.broke),
    brokeEnd: wordEnd(L[4], 'broke', F.brokeEnd),
    half2: wordT(L[5], 'half', F.half2),
    chains: wordT(L[5], 'chains', F.chains),
    dont: wordT(L[5], "don't", F.dont),
    hold: wordT(L[5], 'hold', F.hold),
    holdEnd,
    t0: a,
    t1: Math.min(holdEnd + 0.25, pre2First - 0.12),
    bar1: b,
    db: downbeats(ctx, 'v2'),
  };
}
