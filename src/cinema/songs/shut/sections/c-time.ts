import type { SectionCtx } from '../../../song.ts';

/**
 * PRE1 + V2 + RULES + PRE2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text
 * (the n-th line with that text in the section), then the WORD's text (letters and digits only, case ignored; the
 * k-th match when a word repeats in the line), never by index or a bare timestamp. FB values are the take's own
 * seconds (public/timing/shut-it-down.json), used only if the aligner loses a word. Beats come from the clock's beat
 * map (the take's real beats, ≈0.5 s; bars of four, downbeats ≈2.0 s apart).
 *
 * PRE1 (the narrator, sung; on screen ≈40.24 → ≈52.06):
 *   P1 "If not now, then when?"          If 40.36 · now 40.82 · then 41.16 · when 41.82–42.37
 *   P2 "If not us, then who?"            If 42.38 · us 42.92 · then 43.56 · who 43.82–44.15
 *   P3 "It doesn't take a miracle"       It 44.58 · take 45.30 · miracle 45.84–46.43
 *   P4 "Just a world that wants to live, and that means you"
 *                                        Just 46.44 · world 46.84 · wants 47.32 · live 47.82 · and 48.12 · means 48.56 ·
 *                                        you 49.12 (held to ≈52.1)
 *   downbeats 40.80 42.81 44.83 46.83 48.84 50.84
 * V2 (≈72.20 → ≈79.94):
 *   W1 "World War Two: sixty million served, six hundred thousand planes"
 *                                        World 72.32 · War 72.58 · Two 72.76 · sixty 73.30 · million 73.80 · served 74.30 ·
 *                                        six 74.56 · hundred 74.86 · thousand 75.32 · planes 75.76–76.13
 *   W2 "To win that war. And this won't cost one percent of the same"
 *                                        To 76.20 · win 76.34 · war 76.82 · And 77.48 · cost 78.04 · one 78.40 ·
 *                                        percent 78.56 · same 79.54–79.91
 *   downbeats 72.86 74.86 76.86 78.86
 * RULES (≈79.94 → ≈92.22):
 *   R1 "Put the AI chips where watchers from rival nations count each rack"
 *                                        Put 80.06 · chips 80.78 · watchers 81.32 · rival 82.04 · nations 82.32 ·
 *                                        count 82.80 · each 83.24 · rack 83.54–83.91
 *   R2 "Nine top chips in your garage, unwatched? Illegal, flat"
 *                                        Nine 84.04 · top 84.28 · chips 84.54 · garage 85.54 · unwatched 86.12 ·
 *                                        Illegal 87.12 · flat 87.74–88.11   (the band stops dead 86.84–88.84)
 *   R3 "A new recipe for smarter AI? Don't publish that."
 *                                        A 88.20 · recipe 88.90 · smarter 89.74 · AI 90.38 · Don't 91.02 ·
 *                                        publish 91.28 · that 91.78–92.03
 *   downbeats 80.85 82.85 84.85 86.84 88.84 90.83
 * PRE2 (≈92.22 → ≈103.97): as PRE1
 *   Q1 when 93.78 (now 92.82) · Q2 us 94.88 · who 95.76 · Q3 It 96.48 · miracle 97.76 ·
 *   Q4 Just 98.50 · world 98.78 · live 99.76 · means 100.48 · you 101.04 (held to ≈103.9)
 *   downbeats 92.83 94.82 96.81 98.80 100.80 102.79
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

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
/** the take's beats in [a, b] (the clock's beat map) */
export function beatsIn(ctx: SectionCtx, a: number, b: number) {
  const m = ctx.clock.map;
  const out: number[] = [];
  for (let k = Math.ceil(m.timeToBeat(a)); ; k++) {
    const t = ctx.clock.T(0, k);
    if (t > b) break;
    if (t >= a) out.push(t);
  }
  return out;
}
/** the beat nearest t, and the beat k beats after it */
export function beatAt(ctx: SectionCtx, t: number) {
  return ctx.clock.T(0, Math.round(ctx.clock.map.timeToBeat(t)));
}
export function beatAfter(ctx: SectionCtx, t: number, k: number) {
  return ctx.clock.T(0, Math.round(ctx.clock.map.timeToBeat(t)) + k);
}

/** the section's on-screen window (as video.ts's sectionAt: a sung pickup pulls a section in 0.12 s early) */
function windowOf(ctx: SectionCtx, id: string, fbStart: number, fbEnd: number) {
  const secs = ctx.clock.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const mine = ctx.clock.linesIn(id)[0];
  const next = secs[i + 1];
  const nextFirst = next ? ctx.clock.linesIn(next.id)[0] : undefined;
  const nextBar = next ? ctx.clock.range(next.id)[0] : fbEnd;
  const start = mine && mine.t0 < ctx.clock.range(id)[0] ? mine.t0 - 0.12 : (ctx.clock.range(id)[0] ?? fbStart);
  const end = nextFirst && nextFirst.t0 < nextBar ? nextFirst.t0 - 0.12 : nextBar;
  return { start: start ?? fbStart, end: end ?? fbEnd };
}

export const PRE_LINES = {
  P1: 'If not now, then when?',
  P2: 'If not us, then who?',
  P3: "It doesn't take a miracle",
  P4: 'Just a world that wants to live, and that means you',
} as const;
export const V2_LINES = {
  W1: 'World War Two: sixty million served, six hundred thousand planes',
  W2: "To win that war. And this won't cost one percent of the same",
} as const;
export const RULES_LINES = {
  R1: 'Put the AI chips where watchers from rival nations count each rack',
  R2: 'Nine top chips in your garage, unwatched? Illegal, flat',
  R3: "A new recipe for smarter AI? Don't publish that.",
} as const;

/** the pre-chorus's times (pre1 and pre2 sing the same lines; FB = pre1's, shifted by `fbOff` for pre2) */
export function preTimes(ctx: SectionCtx, id: 'pre1' | 'pre2') {
  const o = id === 'pre1' ? 0 : 52.0;
  const f = (k: keyof typeof PRE_LINES) => findLine(ctx, id, PRE_LINES[k]);
  const P1 = f('P1'), P2 = f('P2'), P3 = f('P3'), P4 = f('P4');
  const w = windowOf(ctx, id, 40.24 + o, 52.06 + o);
  const T = {
    start: w.start,
    end: w.end,
    if1: wordT(P1, 'If', 40.36 + o),
    now: wordT(P1, 'now', 40.82 + o),
    then1: wordT(P1, 'then', 41.16 + o),
    when: wordT(P1, 'when', 41.82 + o),
    whenEnd: wordEnd(P1, 'when', 42.37 + o),
    if2: wordT(P2, 'If', 42.38 + o),
    us: wordT(P2, 'us', 42.92 + o),
    then2: wordT(P2, 'then', 43.56 + o),
    who: wordT(P2, 'who', 43.82 + o),
    whoEnd: wordEnd(P2, 'who', 44.15 + o),
    it: wordT(P3, 'It', 44.58 + o),
    take: wordT(P3, 'take', 45.3 + o),
    miracle: wordT(P3, 'miracle', 45.84 + o),
    just: wordT(P4, 'Just', 46.44 + o),
    world: wordT(P4, 'world', 46.84 + o),
    wants: wordT(P4, 'wants', 47.32 + o),
    live: wordT(P4, 'live', 47.82 + o),
    and: wordT(P4, 'and', 48.12 + o),
    means: wordT(P4, 'means', 48.56 + o),
    you: wordT(P4, 'you', 49.12 + o),
    youEnd: wordEnd(P4, 'you', 49.49 + o),
    downbeats: [] as number[],
  };
  T.downbeats = beatsIn(ctx, T.start, T.end).filter((b) => Math.abs(ctx.clock.map.timeToBeat(b) % 4) < 0.01 || Math.abs((ctx.clock.map.timeToBeat(b) % 4) - 4) < 0.01);
  return T;
}
export type PreTimes = ReturnType<typeof preTimes>;

export function v2Times(ctx: SectionCtx) {
  const W1 = findLine(ctx, 'v2', V2_LINES.W1);
  const W2 = findLine(ctx, 'v2', V2_LINES.W2);
  const w = windowOf(ctx, 'v2', 72.2, 79.94);
  return {
    start: w.start,
    end: w.end,
    world: wordT(W1, 'World', 72.32),
    war: wordT(W1, 'War', 72.58),
    two: wordT(W1, 'Two', 72.76),
    sixty: wordT(W1, 'sixty', 73.3),
    million: wordT(W1, 'million', 73.8),
    served: wordT(W1, 'served', 74.3),
    six: wordT(W1, 'six', 74.56),
    hundred: wordT(W1, 'hundred', 74.86),
    thousand: wordT(W1, 'thousand', 75.32),
    planes: wordT(W1, 'planes', 75.76),
    to: wordT(W2, 'To', 76.2),
    win: wordT(W2, 'win', 76.34),
    war2: wordT(W2, 'war', 76.82),
    and: wordT(W2, 'And', 77.48),
    cost: wordT(W2, 'cost', 78.04),
    one: wordT(W2, 'one', 78.4),
    percent: wordT(W2, 'percent', 78.56),
    same: wordT(W2, 'same', 79.54),
    beats: beatsIn(ctx, 72.0, 80.0),
  };
}
export type V2Times = ReturnType<typeof v2Times>;

export function rulesTimes(ctx: SectionCtx) {
  const R1 = findLine(ctx, 'rules', RULES_LINES.R1);
  const R2 = findLine(ctx, 'rules', RULES_LINES.R2);
  const R3 = findLine(ctx, 'rules', RULES_LINES.R3);
  const w = windowOf(ctx, 'rules', 79.94, 92.22);
  return {
    start: w.start,
    end: w.end,
    put: wordT(R1, 'Put', 80.06),
    chips: wordT(R1, 'chips', 80.78),
    watchers: wordT(R1, 'watchers', 81.32),
    rival: wordT(R1, 'rival', 82.04),
    nations: wordT(R1, 'nations', 82.32),
    count: wordT(R1, 'count', 82.8),
    each: wordT(R1, 'each', 83.24),
    rack: wordT(R1, 'rack', 83.54),
    nine: wordT(R2, 'Nine', 84.04),
    top: wordT(R2, 'top', 84.28),
    chips2: wordT(R2, 'chips', 84.54),
    garage: wordT(R2, 'garage', 85.54),
    unwatched: wordT(R2, 'unwatched', 86.12),
    illegal: wordT(R2, 'Illegal', 87.12),
    flat: wordT(R2, 'flat', 87.74),
    flatEnd: wordEnd(R2, 'flat', 88.11),
    a: wordT(R3, 'A', 88.2),
    recipe: wordT(R3, 'recipe', 88.9),
    smarter: wordT(R3, 'smarter', 89.74),
    ai: wordT(R3, 'AI', 90.38),
    dont: wordT(R3, "Don't", 91.02),
    publish: wordT(R3, 'publish', 91.28),
    that: wordT(R3, 'that', 91.78),
    /** the band stops dead under "Illegal, flat" (the take; songs/18-shut-it-down: 86.84–88.84): from the bar's
     *  downbeat after "unwatched?" to the next */
    stopFrom: beatAfter(ctx, 86.84, 0),
    stopTo: beatAfter(ctx, 88.84, 0),
    beats: beatsIn(ctx, 79.9, 92.3),
  };
}
export type RulesTimes = ReturnType<typeof rulesTimes>;
