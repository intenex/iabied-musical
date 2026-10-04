import type { SectionCtx } from '../../../song.ts';

/**
 * V3 word times (builder E). Every hit keys to an aligned word t0, found by the
 * LINE's text and then the WORD's text (letters only, case ignored; the k-th
 * match when a word repeats in the line), never by index or bare timestamp. FB
 * values are the aligned take's own seconds (public/timing/prompt-critical.json),
 * used only if the aligner loses a word.
 *
 * V3 (THE ENGINEER, sung, `lead`):
 *   L1  "A reactor can't think, can't plan, can't lie."        reactor 191.66 · think 192.50 · plan 193.04 · lie 193.66–194.09
 *   L2  "It never made itself hotter on purpose,"              never 194.50 · hotter 195.34 · purpose 195.94–196.49
 *   L3  "never told the crew that everything was fine."        told 196.74 · crew 197.04 · everything 197.40 · fine 198.06–198.36
 *   L4  "An AI could do both. So check it for curses."         AI 198.56 · both 199.32 · check 199.90 · curses 200.34–200.77
 *   L5  "Speed?"                                               200.94–201.37
 *   L6  "It runs on chips even faster than a chain reaction."  chips 202.18 · faster 202.76 · chain 203.32 · reaction 203.66–204.20
 *   L7  "Margins?"                                             204.48–205.04
 *   L8  "For millions of years, apes got by."                  millions 205.62 · years 206.10 · apes 206.84 · by 207.34–207.95
 *   L9  "Then a little smarter,"                               little 208.20 · smarter 208.42–208.97
 *   L10 "and it's farms, then writing, then science, then the skies."
 *                                                              farms 209.60 · writing 210.20 · science 210.72 · skies 211.30–211.73
 *   L11 "From handy helper to a mind that takes off on its own"
 *                                                              handy 212.22 · helper 212.48 · mind 213.02 · takes 213.36 · own 214.16–214.33
 *   L12 "might be that small a step. Nobody knows where it lies."
 *                                                              small 214.74 · step 215.16 · Nobody 215.50 · knows 215.88 · lies 216.36–216.79
 *   L13 "Feeds itself?"                                        Feeds 217.58 · itself 217.92–218.35
 *   L14 "A smart enough AI could build a smarter one,"         AI 219.28 · build 220.16 · smarter 220.44 · one 220.86–220.99
 *   L15 "and that one, a smarter one still."                   that 221.36 · smarter 222.14 · still 222.72–223.06
 *   L16 "Complications?"                                       223.62–224.44
 *   L17 "Nobody built it piece by piece. It was grown,"        built 225.06 · piece 225.48 · piece(2) 226.06 · grown 226.74–227.17
 *   L18 "billions of numbers nobody can read."                 billions 227.92 · numbers 228.40 · nobody 229.08 · read 229.68–229.98
 *   L19 "So when it starts acting strange,"                    acting 231.14 · strange 231.54–232.18
 *   L20 "don't pull the brake rods out. Shut it down."         don't 232.50 · pull 232.76 · rods 233.36 · out 233.76 · Shut 235.02 ·
 *                                                              down 235.36–235.61
 * The section is on screen 190.82 (the bar after the drop) → ≈235.60 (video.ts holds v3 until "down" ends).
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

export const V3_LINES = {
  L1: "A reactor can't think, can't plan, can't lie.",
  L2: 'It never made itself hotter on purpose,',
  L3: 'never told the crew that everything was fine.',
  L4: 'An AI could do both. So check it for curses.',
  L5: 'Speed?',
  L6: 'It runs on chips even faster than a chain reaction.',
  L7: 'Margins?',
  L8: 'For millions of years, apes got by.',
  L9: 'Then a little smarter,',
  L10: "and it's farms, then writing, then science, then the skies.",
  L11: 'From handy helper to a mind that takes off on its own',
  L12: 'might be that small a step. Nobody knows where it lies.',
  L13: 'Feeds itself?',
  L14: 'A smart enough AI could build a smarter one,',
  L15: 'and that one, a smarter one still.',
  L16: 'Complications?',
  L17: 'Nobody built it piece by piece. It was grown,',
  L18: 'billions of numbers nobody can read.',
  L19: 'So when it starts acting strange,',
  L20: "don't pull the brake rods out. Shut it down.",
} as const;

export function v3Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V3_LINES) => findLine(ctx, 'v3', V3_LINES[k]);
  const L = Object.fromEntries((Object.keys(V3_LINES) as (keyof typeof V3_LINES)[]).map((k) => [k, f(k)])) as Record<keyof typeof V3_LINES, Line | undefined>;
  const [s0, s1] = ctx.clock.range('v3');
  return {
    /** the section's score range (the screen holds v3 a little past s1: video.ts sectionAt) */
    start: s0,
    end: s1,
    // L1 the reactor: dumb
    l1: L.L1?.t0 ?? 191.54,
    reactor: wordT(L.L1, 'reactor', 191.66),
    think: wordT(L.L1, 'think', 192.5),
    plan: wordT(L.L1, 'plan', 193.04),
    lie: wordT(L.L1, 'lie', 193.66),
    l1End: L.L1?.t1 ?? 194.09,
    // L2, L3 what it never did
    l2: L.L2?.t0 ?? 194.4,
    never: wordT(L.L2, 'never', 194.5),
    hotter: wordT(L.L2, 'hotter', 195.34),
    purpose: wordT(L.L2, 'purpose', 195.94),
    l3: L.L3?.t0 ?? 196.5,
    told: wordT(L.L3, 'told', 196.74),
    crew: wordT(L.L3, 'crew', 197.04),
    everything: wordT(L.L3, 'everything', 197.4),
    fine: wordT(L.L3, 'fine', 198.06),
    l3End: L.L3?.t1 ?? 198.36,
    // L4 the AI could
    l4: L.L4?.t0 ?? 198.4,
    ai: wordT(L.L4, 'AI', 198.56),
    both: wordT(L.L4, 'both', 199.32),
    check: wordT(L.L4, 'check', 199.9),
    curses: wordT(L.L4, 'curses', 200.34),
    l4End: L.L4?.t1 ?? 200.77,
    // L5, L6 speed
    speed: L.L5?.t0 ?? 200.94,
    l6: L.L6?.t0 ?? 201.52,
    chips: wordT(L.L6, 'chips', 202.18),
    faster: wordT(L.L6, 'faster', 202.76),
    chain: wordT(L.L6, 'chain', 203.32),
    reaction: wordT(L.L6, 'reaction', 203.66),
    l6End: L.L6?.t1 ?? 204.2,
    // L7–L12 margins
    margins: L.L7?.t0 ?? 204.48,
    l8: L.L8?.t0 ?? 205.48,
    millions: wordT(L.L8, 'millions', 205.62),
    years: wordT(L.L8, 'years', 206.1),
    apes: wordT(L.L8, 'apes', 206.84),
    by: wordT(L.L8, 'by', 207.34),
    l8End: L.L8?.t1 ?? 207.95,
    l9: L.L9?.t0 ?? 207.96,
    little: wordT(L.L9, 'little', 208.2),
    smarter9: wordT(L.L9, 'smarter', 208.42),
    l10: L.L10?.t0 ?? 209.24,
    farms: wordT(L.L10, 'farms', 209.6),
    writing: wordT(L.L10, 'writing', 210.2),
    science: wordT(L.L10, 'science', 210.72),
    skies: wordT(L.L10, 'skies', 211.3),
    l10End: L.L10?.t1 ?? 211.73,
    l11: L.L11?.t0 ?? 212.06,
    handy: wordT(L.L11, 'handy', 212.22),
    helper: wordT(L.L11, 'helper', 212.48),
    mind: wordT(L.L11, 'mind', 213.02),
    takes: wordT(L.L11, 'takes', 213.36),
    own: wordT(L.L11, 'own', 214.16),
    l12: L.L12?.t0 ?? 214.34,
    small: wordT(L.L12, 'small', 214.74),
    step: wordT(L.L12, 'step', 215.16),
    nobody12: wordT(L.L12, 'Nobody', 215.5),
    knows: wordT(L.L12, 'knows', 215.88),
    lies: wordT(L.L12, 'lies', 216.36),
    l12End: L.L12?.t1 ?? 216.79,
    // L13–L15 feeds itself
    feeds: L.L13?.t0 ?? 217.58,
    l14: L.L14?.t0 ?? 218.62,
    ai14: wordT(L.L14, 'AI', 219.28),
    build: wordT(L.L14, 'build', 220.16),
    smarter14: wordT(L.L14, 'smarter', 220.44),
    one14: wordT(L.L14, 'one', 220.86),
    l15: L.L15?.t0 ?? 221.26,
    that15: wordT(L.L15, 'that', 221.36),
    smarter15: wordT(L.L15, 'smarter', 222.14),
    still: wordT(L.L15, 'still', 222.72),
    l15End: L.L15?.t1 ?? 223.06,
    // L16–L18 complications
    complications: L.L16?.t0 ?? 223.62,
    l17: L.L17?.t0 ?? 224.66,
    built: wordT(L.L17, 'built', 225.06),
    piece1: wordT(L.L17, 'piece', 225.48),
    piece2: wordT(L.L17, 'piece', 226.06, 1),
    grown: wordT(L.L17, 'grown', 226.74),
    l18: L.L18?.t0 ?? 227.92,
    numbers: wordT(L.L18, 'numbers', 228.4),
    nobody18: wordT(L.L18, 'nobody', 229.08),
    read: wordT(L.L18, 'read', 229.68),
    l18End: L.L18?.t1 ?? 229.98,
    // L19, L20 shut it down
    l19: L.L19?.t0 ?? 230.38,
    acting: wordT(L.L19, 'acting', 231.14),
    strange: wordT(L.L19, 'strange', 231.54),
    l20: L.L20?.t0 ?? 232.5,
    dont: wordT(L.L20, "don't", 232.5),
    pull: wordT(L.L20, 'pull', 232.76),
    brake: wordT(L.L20, 'brake', 233.06),
    rods: wordT(L.L20, 'rods', 233.36),
    out: wordT(L.L20, 'out', 233.76),
    shut: wordT(L.L20, 'Shut', 235.02),
    down: wordT(L.L20, 'down', 235.36),
    l20End: L.L20?.t1 ?? 235.61,
  };
}
export type V3Times = ReturnType<typeof v3Times>;
