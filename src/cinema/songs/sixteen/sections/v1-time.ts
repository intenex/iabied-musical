import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 1 and PRE-CHORUS 1 word times (builder B). Every hit keys to an
 * aligned word t0, found by the LINE's text and then the WORD's text (letters
 * only, case ignored; the k-th match when a word repeats in the line), never
 * by index or bare timestamp. FB values are the aligned take's own seconds
 * (public/timing/sixteen-hours.json), used only if the aligner loses a word.
 *
 * V1 (lead):
 *   L1 "They left the lab lights on tonight"            They 48.42 · lab 49.30 · lights 49.96 · on 50.64 · tonight 51.10–52.03
 *   L2 "Set me thinking till the morning light"         Set 53.50 · thinking 54.08 · morning 55.30 · light 56.24–56.69
 *   L3 "A hundred thoughts a second, times two hundred thousand minds"
 *                                                       hundred 57.12 · thoughts 57.72 · second 58.30 · times 58.92 ·
 *                                                       two 59.22 · thousand 60.12 · minds 60.74–61.19
 *   L4 "Fourteen thousand years of thinking in a night" Fourteen 61.92 · thousand 62.52 · years 63.16 · thinking 63.72 ·
 *                                                       night 64.90–65.35
 * PRE1 (lead):
 *   P1 "Thirteen thousand on the math"                  Thirteen 67.90 · thousand 68.22 · math 69.58–70.03
 *   P2 "One eighty-seven thousand free"                 One 70.10 · eighty-seven 70.54 · thousand 71.54 · free 72.12–72.80
 *   P3 "I wonder what I could be"                       I 74.92 · wonder 75.12 · could 76.34 · be 77.00–77.46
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

/** a section's span on screen (video.ts's sectionAt rule: pull-in 0.12 s before a pickup, hold-back +0.25 s) */
export function span(ctx: SectionCtx, id: string) {
  const LEAD = 0.12;
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const mine = c.linesIn(id);
  const first = mine[0];
  const last = mine[mine.length - 1];
  const prev = secs[i - 1];
  const prevLines = prev ? c.linesIn(prev.id) : [];
  const prevLast = prevLines[prevLines.length - 1];
  const bar = c.T(secs[i].bar);
  let t0 = first && first.t0 < bar ? first.t0 - LEAD : bar;
  if (prevLast && first && prevLast.t1 > t0) t0 = Math.min(prevLast.t1 + 0.25, first.t0 - LEAD);
  const next = secs[i + 1];
  const nFirst = next ? c.linesIn(next.id)[0] : undefined;
  const nBar = next ? c.T(next.bar) : Infinity;
  let t1 = nFirst && nFirst.t0 < nBar ? nFirst.t0 - LEAD : nBar;
  if (last && last.t1 > t1) t1 = Math.min(last.t1 + 0.25, nFirst ? nFirst.t0 - LEAD : Infinity);
  return { t0, t1 };
}

export const LINES_V1 = {
  L1: 'They left the lab lights on tonight',
  L2: 'Set me thinking till the morning light',
  L3: 'A hundred thoughts a second, times two hundred thousand minds',
  L4: 'Fourteen thousand years of thinking in a night',
} as const;

/** fallbacks: the aligned take's own seconds */
export const FB_V1 = {
  t0: 45.75,
  t1: 67.37,
  they: 48.42,
  lab: 49.3,
  lights: 49.96,
  on: 50.64,
  tonight: 51.1,
  tonightEnd: 52.03,
  set: 53.5,
  thinking: 54.08,
  till: 54.7,
  morning: 55.3,
  light: 56.24,
  lightEnd: 56.69,
  a: 56.94,
  hundred: 57.12,
  thoughts: 57.72,
  second: 58.3,
  times: 58.92,
  two: 59.22,
  hundred2: 59.54,
  thousand: 60.12,
  minds: 60.74,
  mindsEnd: 61.19,
  fourteen: 61.92,
  thousand2: 62.52,
  years: 63.16,
  of: 63.52,
  thinking2: 63.72,
  in: 64.38,
  night: 64.9,
  nightEnd: 65.35,
};

export function v1Times(ctx: SectionCtx) {
  const F = FB_V1;
  const L1 = findLine(ctx, 'v1', LINES_V1.L1);
  const L2 = findLine(ctx, 'v1', LINES_V1.L2);
  const L3 = findLine(ctx, 'v1', LINES_V1.L3);
  const L4 = findLine(ctx, 'v1', LINES_V1.L4);
  const sp = span(ctx, 'v1');
  return {
    t0: Number.isFinite(sp.t0) ? sp.t0 : F.t0,
    t1: Number.isFinite(sp.t1) ? sp.t1 : F.t1,
    they: wordT(L1, 'They', F.they),
    lab: wordT(L1, 'lab', F.lab),
    lights: wordT(L1, 'lights', F.lights),
    on: wordT(L1, 'on', F.on),
    tonight: wordT(L1, 'tonight', F.tonight),
    tonightEnd: wordEnd(L1, 'tonight', F.tonightEnd),
    set: wordT(L2, 'Set', F.set),
    thinking: wordT(L2, 'thinking', F.thinking),
    till: wordT(L2, 'till', F.till),
    morning: wordT(L2, 'morning', F.morning),
    light: wordT(L2, 'light', F.light),
    lightEnd: wordEnd(L2, 'light', F.lightEnd),
    a: wordT(L3, 'A', F.a),
    hundred: wordT(L3, 'hundred', F.hundred),
    thoughts: wordT(L3, 'thoughts', F.thoughts),
    second: wordT(L3, 'second', F.second),
    times: wordT(L3, 'times', F.times),
    two: wordT(L3, 'two', F.two),
    hundred2: wordT(L3, 'hundred', F.hundred2, 1),
    thousand: wordT(L3, 'thousand', F.thousand),
    minds: wordT(L3, 'minds', F.minds),
    mindsEnd: wordEnd(L3, 'minds', F.mindsEnd),
    fourteen: wordT(L4, 'Fourteen', F.fourteen),
    thousand2: wordT(L4, 'thousand', F.thousand2),
    years: wordT(L4, 'years', F.years),
    of: wordT(L4, 'of', F.of),
    thinking2: wordT(L4, 'thinking', F.thinking2),
    in: wordT(L4, 'in', F.in),
    night: wordT(L4, 'night', F.night),
    nightEnd: wordEnd(L4, 'night', F.nightEnd),
  };
}
export type V1Times = ReturnType<typeof v1Times>;

export const LINES_PRE1 = {
  P1: 'Thirteen thousand on the math',
  P2: 'One eighty-seven thousand free',
  P3: 'I wonder what I could be',
} as const;

export const FB_PRE1 = {
  t0: 67.37,
  t1: 81.78,
  thirteen: 67.9,
  thousand: 68.22,
  math: 69.58,
  mathEnd: 70.03,
  one: 70.1,
  eighty: 70.54,
  thousand2: 71.54,
  free: 72.12,
  freeEnd: 72.8,
  i: 74.92,
  wonder: 75.12,
  what: 75.74,
  i2: 76.18,
  could: 76.34,
  be: 77.0,
  beEnd: 77.46,
};

export function pre1Times(ctx: SectionCtx) {
  const F = FB_PRE1;
  const P1 = findLine(ctx, 'pre1', LINES_PRE1.P1);
  const P2 = findLine(ctx, 'pre1', LINES_PRE1.P2);
  const P3 = findLine(ctx, 'pre1', LINES_PRE1.P3);
  const sp = span(ctx, 'pre1');
  return {
    t0: Number.isFinite(sp.t0) ? sp.t0 : F.t0,
    t1: Number.isFinite(sp.t1) ? sp.t1 : F.t1,
    thirteen: wordT(P1, 'Thirteen', F.thirteen),
    thousand: wordT(P1, 'thousand', F.thousand),
    math: wordT(P1, 'math', F.math),
    mathEnd: wordEnd(P1, 'math', F.mathEnd),
    one: wordT(P2, 'One', F.one),
    eighty: wordT(P2, 'eighty-seven', F.eighty),
    thousand2: wordT(P2, 'thousand', F.thousand2),
    free: wordT(P2, 'free', F.free),
    freeEnd: wordEnd(P2, 'free', F.freeEnd),
    i: wordT(P3, 'I', F.i),
    wonder: wordT(P3, 'wonder', F.wonder),
    what: wordT(P3, 'what', F.what),
    i2: wordT(P3, 'I', F.i2, 1),
    could: wordT(P3, 'could', F.could),
    be: wordT(P3, 'be', F.be),
    beEnd: wordEnd(P3, 'be', F.beEnd),
  };
}
export type Pre1Times = ReturnType<typeof pre1Times>;
