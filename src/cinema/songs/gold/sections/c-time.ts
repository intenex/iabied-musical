import type { SectionCtx } from '../../../song.ts';

/**
 * V2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text, then the WORD's text
 * (letters only, case ignored; the k-th match when a word repeats), never by index or a bare timestamp. FB values
 * are the take's own seconds (public/timing/lead-into-gold.json), used only if the aligner loses a word.
 *
 *   S (sister) "Go before the elders, tell them lock the potions tight!"
 *        Go 71.82 · elders 72.64 · lock 73.44 · potions 73.80 · tight 74.26–74.72
 *   Y (sister) "Stop every alchemist from trying, you included, tonight!"
 *        Stop 74.80 · every 75.14 · alchemist 75.44 · from 75.96 · trying 76.16 · you 76.66 · included 76.82 · tonight 77.34–77.69
 *   E (brother) "The elders never agree on a thing! And think of the cost!"
 *        The 77.70 · elders 77.90 · never 78.30 · agree 78.58 · thing 79.08 · And 79.72 · think 79.88 · cost 80.30–80.60
 *   W (sister) "And think of the cost if you're wrong! Think of all that we'd have lost!"
 *        And 80.88 · cost 81.42 · wrong 82.24 · Think 82.68 · all 83.02 · lost 83.82–84.33
 *   N (brother) "Why are you so sure I'll fail? Name the reason that says I can't!"
 *        Why 84.68 · sure 85.52 · fail 86.20 · Name 87.46 · reason 87.90 · can't 89.28–89.82
 *   C (sister) "Why are you so sure you won't? You can't name the one that says you can!"
 *        Why 91.12 · won't 92.62 · can't 93.54 · name 93.94 · one 94.46 · can 95.94–96.85
 * Sections on screen (video.ts sectionAt): v2 ≈ 71.4 → 97.2 (ch2's pickup "If" 97.44).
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

export const V2_LINES = {
  S: 'Go before the elders, tell them lock the potions tight!',
  Y: 'Stop every alchemist from trying, you included, tonight!',
  E: 'The elders never agree on a thing! And think of the cost!',
  W: "And think of the cost if you're wrong! Think of all that we'd have lost!",
  N: "Why are you so sure I'll fail? Name the reason that says I can't!",
  C: "Why are you so sure you won't? You can't name the one that says you can!",
} as const;

export function v2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V2_LINES) => findLine(ctx, 'v2', V2_LINES[k]);
  const S = f('S'), Y = f('Y'), E = f('E'), W = f('W'), N = f('N'), C = f('C');
  const [start, end] = ctx.clock.range('v2');
  const words = (l: Line | undefined) => (l ? l.words.map((w) => ({ t0: w.t0, t1: w.t1 })) : []);
  return {
    start,
    end,
    lines: { S, Y, E, W, N, C },
    /** the words each figure mouths (sister: S Y W C; brother: E N) */
    sisterWords: [...words(S), ...words(Y), ...words(W), ...words(C)],
    brotherWords: [...words(E), ...words(N)],
    // S
    go: wordT(S, 'Go', 71.82),
    elders: wordT(S, 'elders', 72.64),
    lock: wordT(S, 'lock', 73.44),
    potions: wordT(S, 'potions', 73.8),
    tight: wordT(S, 'tight', 74.26),
    sEnd: S?.t1 ?? 74.72,
    // Y
    stop: wordT(Y, 'Stop', 74.8),
    every: wordT(Y, 'every', 75.14),
    alchemist: wordT(Y, 'alchemist', 75.44),
    from: wordT(Y, 'from', 75.96),
    trying: wordT(Y, 'trying', 76.16),
    you: wordT(Y, 'you', 76.66),
    included: wordT(Y, 'included', 76.82),
    tonight: wordT(Y, 'tonight', 77.34),
    yEnd: Y?.t1 ?? 77.69,
    // E
    eThe: wordT(E, 'The', 77.7),
    eElders: wordT(E, 'elders', 77.9),
    never: wordT(E, 'never', 78.3),
    agree: wordT(E, 'agree', 78.58),
    thing: wordT(E, 'thing', 79.08),
    eAnd: wordT(E, 'And', 79.72),
    eCost: wordT(E, 'cost', 80.3),
    eEnd: E?.t1 ?? 80.6,
    // W
    wAnd: wordT(W, 'And', 80.88),
    wCost: wordT(W, 'cost', 81.42),
    wrong: wordT(W, 'wrong', 82.24),
    // the second "think" ("Think of all…"): the first match was "And think…" (81.04), so the push to the town's pan began a
    // line early and cut THE COST OF STOPPING out of the frame on "And think of the cost" (sweep 9, critic #3)
    wThink: wordT(W, 'Think', 82.68, 1),
    all: wordT(W, 'all', 83.02),
    lost: wordT(W, 'lost', 83.82),
    wEnd: W?.t1 ?? 84.33,
    // N
    nWhy: wordT(N, 'Why', 84.68),
    nSure: wordT(N, 'sure', 85.52),
    fail: wordT(N, 'fail', 86.2),
    name: wordT(N, 'Name', 87.46),
    reason: wordT(N, 'reason', 87.9),
    cant: wordT(N, "can't", 89.28),
    nEnd: N?.t1 ?? 89.82,
    // C
    cWhy: wordT(C, 'Why', 91.12),
    wont: wordT(C, "won't", 92.62),
    cCant: wordT(C, "can't", 93.54),
    cName: wordT(C, 'name', 93.94),
    one: wordT(C, 'one', 94.46),
    can: wordT(C, 'can', 95.94),
    cEnd: C?.t1 ?? 96.85,
  };
}
export type V2T = ReturnType<typeof v2Times>;
