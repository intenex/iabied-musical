import type { SectionCtx } from '../../../song.ts';

/**
 * V2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text and then the WORD's
 * text (letters only, case ignored; the k-th match when a word repeats in the line), never by index or bare
 * timestamp. FB values are the aligned take's own seconds (public/timing/prompt-critical.json), used only if the
 * aligner loses a word.
 *
 *   C3 "Curse three."                         Curse 117.08 · three 117.38–117.67
 *   F  "It feeds itself."                     It 117.82 · feeds 117.96 · itself 118.24–118.67
 *   W1 "In this reactor, the cooling water was a brake."
 *        In 118.68 · reactor 118.98 · cooling 119.88 · water 120.20 · was 120.50 · brake 120.78–121.21
 *   W2 "Run too hot, the water boils away."   Run 121.36 · hot 121.90 · water 122.22 · boils 122.50 · away 122.84–123.21
 *   W3 "The brake is gone, so it runs hotter still,"
 *        brake 123.36 · gone 123.66 · so 124.20 · runs 124.52 · hotter 124.78 · still 125.18–125.61
 *   W4 "like a fire that switches off the sprinklers."
 *        like 125.62 · fire 125.90 · switches 126.40 · off 126.82 · sprinklers 127.00–127.60
 *   C4 "Curse four."                          Curse 127.88 · four 128.20–128.77
 *   X  "Complications."                       Complications 128.78–129.77
 *   R1 "To stop it, you lower rods that swallow sparks."
 *        stop 129.88 · lower 130.50 · rods 130.80 · swallow 131.58 · sparks 131.96–132.39
 *   R2 "Brake rods. Push them in, and it goes dark."
 *        Brake 132.48 · rods 132.78 · Push 133.06 · in 133.44 · goes 133.92 · dark 134.36–134.65
 *   T1 "But each rod had a tip on the end that speeds it up."
 *        But 134.66 · rod 135.06 · tip 135.64 · end 136.28 · speeds 136.70 · up 137.28–137.87
 *   T2 "Clever on paper: once they're all the way down, they brake even harder."
 *        Clever 137.88 · paper 138.48 · once 139.12 · all 139.40 · down 139.92 · brake 140.80 · harder 141.36–141.73
 *   S1 "But slam them down fast to make it stop,"
 *        slam 141.86 · down 142.22 · fast 142.48 · stop 143.44–143.69
 *   S2 "and the first thing down is the speed-up tip."
 *        first 144.18 · down 144.80 · speed-up 145.30 · tip 145.80–145.99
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
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const V2_LINES = {
  C3: 'Curse three.',
  F: 'It feeds itself.',
  W1: 'In this reactor, the cooling water was a brake.',
  W2: 'Run too hot, the water boils away.',
  W3: 'The brake is gone, so it runs hotter still,',
  W4: 'like a fire that switches off the sprinklers.',
  C4: 'Curse four.',
  X: 'Complications.',
  R1: 'To stop it, you lower rods that swallow sparks.',
  R2: 'Brake rods. Push them in, and it goes dark.',
  T1: 'But each rod had a tip on the end that speeds it up.',
  T2: "Clever on paper: once they're all the way down, they brake even harder.",
  S1: 'But slam them down fast to make it stop,',
  S2: 'and the first thing down is the speed-up tip.',
} as const;

export function v2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V2_LINES) => findLine(ctx, 'v2', V2_LINES[k]);
  const C3 = f('C3'), F = f('F'), W1 = f('W1'), W2 = f('W2'), W3 = f('W3'), W4 = f('W4');
  const C4 = f('C4'), X = f('X'), R1 = f('R1'), R2 = f('R2'), T1 = f('T1'), T2 = f('T2'), S1 = f('S1'), S2 = f('S2');
  const [start, end] = ctx.clock.range('v2');
  return {
    start,
    end,
    // C3 + F · the FEEDS ITSELF lamp
    curse3: C3?.t0 ?? 117.08,
    three: wordT(C3, 'three', 117.38),
    feeds: wordT(F, 'feeds', 117.96),
    itself: wordT(F, 'itself', 118.24),
    fEnd: F?.t1 ?? 118.67,
    // W1 · the core: the water is a brake
    w1: W1?.t0 ?? 118.68,
    reactor: wordT(W1, 'reactor', 118.98),
    cooling: wordT(W1, 'cooling', 119.88),
    water: wordT(W1, 'water', 120.2),
    brake: wordT(W1, 'brake', 120.78),
    // W2 · too hot: it boils away
    w2: W2?.t0 ?? 121.36,
    hot: wordT(W2, 'hot', 121.9),
    boils: wordT(W2, 'boils', 122.5),
    away: wordT(W2, 'away', 122.84),
    // W3 · the brake is gone: hotter still
    w3: W3?.t0 ?? 123.22,
    gone: wordT(W3, 'gone', 123.66),
    runs: wordT(W3, 'runs', 124.52),
    hotter: wordT(W3, 'hotter', 124.78),
    still: wordT(W3, 'still', 125.18),
    // W4 · the fire that switches off its sprinklers (the manual)
    w4: W4?.t0 ?? 125.62,
    fire: wordT(W4, 'fire', 125.9),
    switches: wordT(W4, 'switches', 126.4),
    off: wordT(W4, 'off', 126.82),
    sprinklers: wordT(W4, 'sprinklers', 127.0),
    w4End: W4?.t1 ?? 127.6,
    // C4 + X · the COMPLICATIONS lamp
    curse4: C4?.t0 ?? 127.88,
    four: wordT(C4, 'four', 128.2),
    complications: wordT(X, 'Complications', 128.78),
    xEnd: X?.t1 ?? 129.77,
    // R1 + R2 · brake rods: in, and dark
    r1: R1?.t0 ?? 129.78,
    stop: wordT(R1, 'stop', 129.88),
    lower: wordT(R1, 'lower', 130.5),
    rods: wordT(R1, 'rods', 130.8),
    swallow: wordT(R1, 'swallow', 131.58),
    sparks: wordT(R1, 'sparks', 131.96),
    r2: R2?.t0 ?? 132.48,
    brakeRods: wordT(R2, 'Brake', 132.48),
    push: wordT(R2, 'Push', 133.06),
    in: wordT(R2, 'in', 133.44),
    goes: wordT(R2, 'goes', 133.92),
    dark: wordT(R2, 'dark', 134.36),
    // T1 · one rod close: the red speed-up tip
    t1: T1?.t0 ?? 134.66,
    rod: wordT(T1, 'rod', 135.06),
    tip: wordT(T1, 'tip', 135.64),
    end_: wordT(T1, 'end', 136.28),
    speeds: wordT(T1, 'speeds', 136.7),
    up: wordT(T1, 'up', 137.28),
    // T2 · the manual: approved on paper
    t2: T2?.t0 ?? 137.88,
    clever: wordT(T2, 'Clever', 137.88),
    paper: wordT(T2, 'paper', 138.48),
    once: wordT(T2, 'once', 139.12),
    all: wordT(T2, 'all', 139.4),
    down2: wordT(T2, 'down', 139.92),
    brake2: wordT(T2, 'brake', 140.8),
    harder: wordT(T2, 'harder', 141.36),
    // S1 + S2 · slammed down fast: the red tips arrive first
    s1: S1?.t0 ?? 141.74,
    slam: wordT(S1, 'slam', 141.86),
    fast: wordT(S1, 'fast', 142.48),
    stop2: wordT(S1, 'stop', 143.44),
    s2: S2?.t0 ?? 143.96,
    first: wordT(S2, 'first', 144.18),
    down3: wordT(S2, 'down', 144.8),
    speedup: wordT(S2, 'speedup', 145.3),
    tip2: wordT(S2, 'tip', 145.8),
    s2End: S2?.t1 ?? wordEnd(S2, 'tip', 145.99),
  };
}
export type V2Times = ReturnType<typeof v2Times>;
