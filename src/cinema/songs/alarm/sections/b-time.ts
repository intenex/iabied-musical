import type { SectionCtx } from '../../../song.ts';

/**
 * CH1 + CH2 word times (builder B). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats in a line; the n-th line when a
 * line repeats in a section), never by index or a bare timestamp. FB values are the take's own seconds
 * (public/timing/i-dont-want-to-be-alarmist.json, the Suno m4a), used only if the aligner loses a word.
 *
 * CH1 (THE CROONER `lead`, the barbershop `backing`):
 *   L1 "I don't want to be alarmist"                 I 42.04 · alarmist 43.40–44.76
 *   N1 "(no, no)" (backing)                          44.66–45.80
 *   L2 "Wouldn't want to make a scene"               Wouldn't 45.70 · make 46.50 · scene 46.92–47.43
 *   N2 "(no, no)" (backing)                          48.26–49.04
 *   L3 "Just a teeny chance the AI kills us, dears"  Just 49.14 · teeny 49.78 · AI 50.76 · kills 51.54 · dears 52.30–52.64
 *   L4 "Say ten percent, or twenty, or between"      Say 53.18 · ten 53.38 · twenty 54.18 · between 55.64–56.37
 *   L5 "I don't want to be alarmist" (2nd)           I 56.38 · alarmist 57.66–58.48
 *   N3 "(no, no)" (backing, 3rd)                     59.08–60.20
 *   L6 "Wouldn't want to sound absurd"               Wouldn't 59.96 · sound 60.82 · absurd 61.26–62.30
 *   L7 "So I'll whisper that the house is on fire"   So 63.52 · whisper 64.04 · house 65.07 · fire 66.70–67.38
 *   L8 "In the calmest little words"                 In 68.12 · calmest 68.68 · words 70.30–70.86
 * CH2: L1 87.20 (alarmist 88.34) · N1 89.78 · L2 90.64 (make 91.54 · scene 91.88) · N2 93.36 · L3 94.24 (teeny 94.88 ·
 *   AI 95.86 · kills 96.66) · L4 98.30 (ten 98.50 · twenty 99.32 · between 100.76) · L5 101.80 (alarmist 102.76) ·
 *   N3 104.20 · L6 105.06 (absurd 106.38) · L7 108.66 (whisper 109.18 · house 110.12 · fire 111.82) · L8 113.26
 *   (calmest 113.84 · words 115.42–116.10)
 * On screen (video.ts sectionAt): ch1 ≈41.69 → 71.15 (held to "words"); ch2 ≈86.87 → 116.43.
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

export const LINES = {
  L1: "I don't want to be alarmist",
  N: '(no, no)',
  L2: "Wouldn't want to make a scene",
  L3: 'Just a teeny chance the AI kills us, dears',
  L4: 'Say ten percent, or twenty, or between',
  L6: "Wouldn't want to sound absurd",
  L7: "So I'll whisper that the house is on fire",
  L8: 'In the calmest little words',
};

/** the chorus's word times (ch1 or ch2): fb = the take's seconds */
export function chorusTimes(ctx: SectionCtx, id: 'ch1' | 'ch2') {
  const two = id === 'ch2';
  const F = (a: number, b: number) => (two ? b : a);
  const l1 = findLine(ctx, id, LINES.L1, 0), l5 = findLine(ctx, id, LINES.L1, 1);
  const n1 = findLine(ctx, id, LINES.N, 0), n2 = findLine(ctx, id, LINES.N, 1), n3 = findLine(ctx, id, LINES.N, 2);
  const l2 = findLine(ctx, id, LINES.L2), l3 = findLine(ctx, id, LINES.L3), l4 = findLine(ctx, id, LINES.L4);
  const l6 = findLine(ctx, id, LINES.L6), l7 = findLine(ctx, id, LINES.L7), l8 = findLine(ctx, id, LINES.L8);
  return {
    i1: wordT(l1, 'I', F(42.04, 87.2)),
    alarmist1: wordT(l1, 'alarmist', F(43.4, 88.34)),
    alarmist1End: wordEnd(l1, 'alarmist', F(44.76, 89.13)),
    no1: n1?.t0 ?? F(44.66, 89.78),
    no1End: n1?.t1 ?? F(45.8, 90.56),
    wouldnt: wordT(l2, "Wouldn't", F(45.7, 90.64)),
    make: wordT(l2, 'make', F(46.5, 91.54)),
    scene: wordT(l2, 'scene', F(46.92, 91.88)),
    sceneEnd: wordEnd(l2, 'scene', F(47.43, 92.39)),
    no2: n2?.t0 ?? F(48.26, 93.36),
    no2End: n2?.t1 ?? F(49.04, 94.5),
    just: wordT(l3, 'Just', F(49.14, 94.24)),
    teeny: wordT(l3, 'teeny', F(49.78, 94.88)),
    chance: wordT(l3, 'chance', F(50.1, 95.18)),
    ai: wordT(l3, 'AI', F(50.76, 95.86)),
    kills: wordT(l3, 'kills', F(51.54, 96.66)),
    dears: wordT(l3, 'dears', F(52.3, 97.42)),
    dearsEnd: wordEnd(l3, 'dears', F(52.64, 97.93)),
    say: wordT(l4, 'Say', F(53.18, 98.3)),
    ten: wordT(l4, 'ten', F(53.38, 98.5)),
    twenty: wordT(l4, 'twenty', F(54.18, 99.32)),
    between: wordT(l4, 'between', F(55.64, 100.76)),
    betweenEnd: wordEnd(l4, 'between', F(56.37, 101.61)),
    i2: wordT(l5, 'I', F(56.38, 101.8)),
    alarmist2: wordT(l5, 'alarmist', F(57.66, 102.76)),
    alarmist2End: wordEnd(l5, 'alarmist', F(58.48, 103.58)),
    no3: n3?.t0 ?? F(59.08, 104.2),
    no3End: n3?.t1 ?? F(60.2, 105.32),
    wouldnt2: wordT(l6, "Wouldn't", F(59.96, 105.06)),
    sound: wordT(l6, 'sound', F(60.82, 105.96)),
    absurd: wordT(l6, 'absurd', F(61.26, 106.38)),
    absurdEnd: wordEnd(l6, 'absurd', F(62.3, 107.53)),
    so: wordT(l7, 'So', F(63.52, 108.66)),
    whisper: wordT(l7, 'whisper', F(64.04, 109.18)),
    house: wordT(l7, 'house', F(65.07, 110.12)),
    fire: wordT(l7, 'fire', F(66.7, 111.82)),
    fireEnd: wordEnd(l7, 'fire', F(67.38, 112.5)),
    in: wordT(l8, 'In', F(68.12, 113.26)),
    calmest: wordT(l8, 'calmest', F(68.68, 113.84)),
    little: wordT(l8, 'little', F(69.6, 114.74)),
    words: wordT(l8, 'words', F(70.3, 115.42)),
    wordsEnd: wordEnd(l8, 'words', F(70.86, 116.1)),
    /** when the next reel's card takes the screen (video.ts sectionAt: the last line's end + 0.25, capped at the
     *  next section's first word − 0.12): the projectionist's cue dot flashes in the film frames before it */
    reelChange: (() => {
      const mine = ctx.clock.linesIn(id);
      const next = ctx.clock.linesIn(two ? 'v3' : 'v2')[0];
      const last = mine[mine.length - 1];
      const a = last ? last.t1 + 0.25 : F(71.11, 116.35);
      return next ? Math.min(a, next.t0 - 0.12) : a;
    })(),
    /** the backing lines (for the quartet's mouths and tilts) */
    backing: ctx.clock.linesIn(id).filter((l) => l.voice === 'backing'),
    /** the crooner's lines (for his mouth) */
    lead: ctx.clock.linesIn(id).filter((l) => l.voice !== 'backing'),
  };
}
export type ChorusTimes = ReturnType<typeof chorusTimes>;
