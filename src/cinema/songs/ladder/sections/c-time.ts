import type { SectionCtx } from '../../../song.ts';

/**
 * BOSS + V2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in a line), never by index or a
 * bare timestamp. FB values are the take's own seconds (public/timing/ladder-in-the-dark.json), used only if
 * the aligner loses a word. Beats (76.96 BPM): boss downbeats 69.18 72.30 75.42 78.53 81.65 84.77 87.89;
 * v2 downbeats 112.82 115.94 119.06 122.17 (a beat is 0.78 s).
 *
 * boss (the narrator rapping, `lead`):
 *   B1 "Boss says, "If I stop, somebody else climbs higher"   Boss 68.78 · says 69.14 · stop 69.90 · somebody 70.18 ·
 *                                                             else 70.82 · climbs 71.10 · higher 71.56–71.89
 *   B2 "Better me up top than a worse one, a liar"            Better 71.90 · top 72.84 · worse 73.64 · liar 74.62–75.20
 *   B3 "I'm eighty percent sure I can tame the blast"         eighty 75.52 · sure 76.34 · tame 76.94 · blast 77.50–77.91
 *   B4 "So it's my duty to get there first, fast""            duty 78.52 · get 79.30 · there 79.68 · first 80.06 · fast 80.82
 *   B5 "Flip his eighty: one in five, we're all through"      Flip 81.96 · eighty 82.52 · one 82.90 · five 83.18 · through 83.92
 *   B6 "And real AI bosses say that number out loud. It's true." And 84.24 · bosses 85.14 · say 85.52 · loud 86.32 ·
 *                                                             true 87.04–87.62
 * v2 (`lead`):
 *   V1 "World leaders climbing, "national security""          World 112.84 · leaders 113.22 · climbing 113.56 · national 114.20 ·
 *                                                             security 114.94–115.79
 *   V2 ""If we don't, they will, can't let them get ahead of me"" If 115.80 · don't 116.12 · they 116.52 · will 116.72 ·
 *                                                             can't 117.08 · get 117.88 · ahead 118.12 · me 118.66–118.81
 *   V3 "No scientist alive can name the fatal rung"           No 118.82 · scientist 119.00 · fatal 120.58 · rung 120.98–121.28
 *   V4 "Is it two-fifty-seven thousand AI chips? Nobody can do that sum"
 *                                                             Is 121.40 · two-fifty-seven 121.56 · thousand 122.48 · chips 123.32 ·
 *                                                             Nobody 123.54 · can 124.08 · do 124.30 · that 124.50 · sum 124.68–124.91
 * On screen (video.ts sectionAt): boss ≈68.66 (v1's last line ends 68.77; "Boss" pulls it in) → 87.89 (hook 2's
 * downbeat); v2 112.83 → ≈124.80 (the loop's "Maybe" 124.92 pulls the loop in).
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

export const BOSS_LINES = {
  B1: 'Boss says, "If I stop, somebody else climbs higher',
  B2: 'Better me up top than a worse one, a liar',
  B3: "I'm eighty percent sure I can tame the blast",
  B4: 'So it\'s my duty to get there first, fast"',
  B5: "Flip his eighty: one in five, we're all through",
  B6: "And real AI bosses say that number out loud. It's true.",
} as const;

export const V2_LINES = {
  V1: 'World leaders climbing, "national security"',
  V2: '"If we don\'t, they will, can\'t let them get ahead of me"',
  V3: 'No scientist alive can name the fatal rung',
  V4: 'Is it two-fifty-seven thousand AI chips? Nobody can do that sum',
} as const;

/** the first line of the next section and the last of the previous (for the on-screen window, as video.ts) */
function edges(ctx: SectionCtx, id: string) {
  const secs = ctx.clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const prev = secs[i - 1]?.id;
  const next = secs[i + 1]?.id;
  const prevLines = prev ? ctx.clock.linesIn(prev) : [];
  const nextLines = next ? ctx.clock.linesIn(next) : [];
  return { prevLast: prevLines[prevLines.length - 1], nextFirst: nextLines[0], nextStart: next ? ctx.clock.range(next)[0] : undefined };
}

export type BossTimes = ReturnType<typeof bossTimes>;
export function bossTimes(ctx: SectionCtx) {
  const f = (k: keyof typeof BOSS_LINES) => findLine(ctx, 'boss', BOSS_LINES[k]);
  const B1 = f('B1'), B2 = f('B2'), B3 = f('B3'), B4 = f('B4'), B5 = f('B5'), B6 = f('B6');
  const e = edges(ctx, 'boss');
  const mine = ctx.clock.linesIn('boss')[0];
  return {
    /** boss takes the screen 0.12 s before "Boss" (video.ts pull-in) */
    start: mine ? mine.t0 - 0.12 : 68.66,
    /** hook 2 takes it on its downbeat */
    end: e.nextStart ?? 87.89,
    boss: wordT(B1, 'Boss', 68.78),
    says: wordT(B1, 'says', 69.14),
    stop: wordT(B1, 'stop', 69.9),
    somebody: wordT(B1, 'somebody', 70.18),
    else: wordT(B1, 'else', 70.82),
    climbs: wordT(B1, 'climbs', 71.1),
    higher: wordT(B1, 'higher', 71.56),
    better: wordT(B2, 'Better', 71.9),
    top: wordT(B2, 'top', 72.84),
    worse: wordT(B2, 'worse', 73.64),
    liar: wordT(B2, 'liar', 74.62),
    im: wordT(B3, "I'm", 75.26),
    eighty: wordT(B3, 'eighty', 75.52),
    sure: wordT(B3, 'sure', 76.34),
    tame: wordT(B3, 'tame', 76.94),
    blast: wordT(B3, 'blast', 77.5),
    so: wordT(B4, 'So', 77.92),
    duty: wordT(B4, 'duty', 78.52),
    get: wordT(B4, 'get', 79.3),
    there: wordT(B4, 'there', 79.68),
    first: wordT(B4, 'first', 80.06),
    fast: wordT(B4, 'fast', 80.82),
    fastEnd: wordEnd(B4, 'fast', 81.12),
    flip: wordT(B5, 'Flip', 81.96),
    eighty2: wordT(B5, 'eighty', 82.52),
    one: wordT(B5, 'one', 82.9),
    five: wordT(B5, 'five', 83.18),
    through: wordT(B5, 'through', 83.92),
    and: wordT(B6, 'And', 84.24),
    real: wordT(B6, 'real', 84.4),
    bosses: wordT(B6, 'bosses', 85.14),
    say: wordT(B6, 'say', 85.52),
    number: wordT(B6, 'number', 85.92),
    loud: wordT(B6, 'loud', 86.32),
    true: wordT(B6, 'true', 87.04),
  };
}

export type V2Times = ReturnType<typeof v2Times>;
export function v2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V2_LINES) => findLine(ctx, 'v2', V2_LINES[k]);
  const V1 = f('V1'), V2 = f('V2'), V3 = f('V3'), V4 = f('V4');
  const e = edges(ctx, 'v2');
  return {
    /** v2 takes the screen on its downbeat (hook 2's last line has ended) */
    start: ctx.clock.range('v2')[0] ?? 112.83,
    /** the loop pulls in 0.12 s before "Maybe" */
    end: e.nextFirst && e.nextStart !== undefined && e.nextFirst.t0 < e.nextStart ? e.nextFirst.t0 - 0.12 : (e.nextStart ?? 124.8),
    world: wordT(V1, 'World', 112.84),
    leaders: wordT(V1, 'leaders', 113.22),
    climbing: wordT(V1, 'climbing', 113.56),
    national: wordT(V1, 'national', 114.2),
    security: wordT(V1, 'security', 114.94),
    if: wordT(V2, 'If', 115.8),
    dont: wordT(V2, "don't", 116.12),
    they: wordT(V2, 'they', 116.52),
    will: wordT(V2, 'will', 116.72),
    cant: wordT(V2, "can't", 117.08),
    get: wordT(V2, 'get', 117.88),
    ahead: wordT(V2, 'ahead', 118.12),
    me: wordT(V2, 'me', 118.66),
    no: wordT(V3, 'No', 118.82),
    scientist: wordT(V3, 'scientist', 119.0),
    alive: wordT(V3, 'alive', 119.66),
    name: wordT(V3, 'name', 120.2),
    fatal: wordT(V3, 'fatal', 120.58),
    rung: wordT(V3, 'rung', 120.98),
    is: wordT(V4, 'Is', 121.4),
    two57: wordT(V4, 'two-fifty-seven', 121.56),
    thousand: wordT(V4, 'thousand', 122.48),
    chips: wordT(V4, 'chips', 123.32),
    nobody: wordT(V4, 'Nobody', 123.54),
    can: wordT(V4, 'can', 124.08),
    do: wordT(V4, 'do', 124.3),
    that: wordT(V4, 'that', 124.5),
    sum: wordT(V4, 'sum', 124.68),
  };
}
