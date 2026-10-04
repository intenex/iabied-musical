import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO + V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare
 * timestamp. FB values are the take's own seconds (public/timing/lead-into-gold.json), used only if the aligner
 * loses a word. Downbeats (bar lines) from the same file are used for page turns and cuts.
 *
 * INTRO (THE SISTER, spoken):
 *   I1 "Long ago, a King made a promise."                          Long 1.26 · King 2.68 · promise 3.24–3.78
 *   I2 "Whoever turns lead into gold gets a fortune."              Whoever 4.56 · lead 5.38 · gold 5.82 · fortune 6.50–6.96
 *   I3 "But the King hates frauds."                                But 7.98 · King 8.20 · hates 8.50 · frauds 8.86–9.38
 *   I4 "Whoever tries and fails, he hangs, and their whole hometown with them."
 *                                                                  Whoever 9.90 · fails 11.06 · hangs 12.34 · whole 14.28 ·
 *                                                                  hometown 14.58 · them 15.36–15.53
 * V1 (THE BROTHER `lead`, THE SISTER `duet`):
 *   V1 "Heat the lead with calamine, it's turning kind of brassy!" Heat 18.82 · calamine 19.66 · brassy 21.22–21.76
 *   V2 "Boil it down with sulfur and there's yellow in the glassy!" Boil 22.10 · sulfur 22.92 · yellow 23.76 · glassy 24.32–24.95
 *   V3 "The King will give a fortune to the one who makes it gold" King 25.30 · fortune 26.00 · gold 27.74–28.04
 *   V4 "I'm close! I'm so close! I can feel it in my bones!"       close 28.48 · so 29.28 · close(2) 29.42 · feel 30.28 · bones 31.06–31.67
 *   V5 (sister) "And if you fail?"                                 And 31.94 · fail 32.46–32.90
 *   V6 "I won't fail!"                                             I 33.28 · fail 33.62–34.01
 *   V7 (sister) "If you fail, he'll hang you, then he'll hang the whole town too!"
 *                                                                  If 34.12 · hang 35.24 · hang(2) 36.32 · whole 36.70 · town 36.94 · too 37.34–37.83
 *   V8 (sister) "Me, and the washing-woman, and her baby, and you!" Me 38.88 · washing-woman 39.90 · baby 41.66 · you 42.78–43.69
 * Sections on screen (video.ts sectionAt): intro 0 → 18.09, v1 18.09 → 45.64 (ch1's pickup "If" 45.88).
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

export const INTRO_LINES = {
  I1: 'Long ago, a King made a promise.',
  I2: 'Whoever turns lead into gold gets a fortune.',
  I3: 'But the King hates frauds.',
  I4: 'Whoever tries and fails, he hangs, and their whole hometown with them.',
};
export const V1_LINES = {
  V1: "Heat the lead with calamine, it's turning kind of brassy!",
  V2: "Boil it down with sulfur and there's yellow in the glassy!",
  V3: 'The King will give a fortune to the one who makes it gold',
  V4: "I'm close! I'm so close! I can feel it in my bones!",
  V5: 'And if you fail?',
  V6: "I won't fail!",
  V7: "If you fail, he'll hang you, then he'll hang the whole town too!",
  V8: 'Me, and the washing-woman, and her baby, and you!',
};

/** the downbeat (bar line) nearest t, from the clock's beat map (the take's real beats) */
export function downbeat(ctx: SectionCtx, t: number) {
  const bpb = ctx.clock.score.beatsPerBar;
  const bar = Math.round(ctx.clock.map.timeToBeat(t) / bpb);
  return ctx.clock.T(bar);
}

export function introTimes(ctx: SectionCtx) {
  const I1 = findLine(ctx, 'intro', INTRO_LINES.I1);
  const I2 = findLine(ctx, 'intro', INTRO_LINES.I2);
  const I3 = findLine(ctx, 'intro', INTRO_LINES.I3);
  const I4 = findLine(ctx, 'intro', INTRO_LINES.I4);
  return {
    long: I1?.t0 ?? 1.26,
    king: wordT(I1, 'King', 2.68),
    promise: wordT(I1, 'promise', 3.24),
    promiseEnd: wordEnd(I1, 'promise', 3.78),
    whoever: I2?.t0 ?? 4.56,
    lead: wordT(I2, 'lead', 5.38),
    gold: wordT(I2, 'gold', 5.82),
    fortune: wordT(I2, 'fortune', 6.5),
    fortuneEnd: wordEnd(I2, 'fortune', 6.96),
    but: I3?.t0 ?? 7.98,
    hates: wordT(I3, 'hates', 8.5),
    frauds: wordT(I3, 'frauds', 8.86),
    fraudsEnd: wordEnd(I3, 'frauds', 9.38),
    whoever2: I4?.t0 ?? 9.9,
    fails: wordT(I4, 'fails', 11.06),
    hangs: wordT(I4, 'hangs', 12.34),
    whole: wordT(I4, 'whole', 14.28),
    hometown: wordT(I4, 'hometown', 14.58),
    them: wordT(I4, 'them', 15.36),
    themEnd: I4?.t1 ?? 15.53,
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(V1_LINES).map(([k, v]) => [k, findLine(ctx, 'v1', v)])) as Record<keyof typeof V1_LINES, Line | undefined>;
  return {
    heat: L.V1?.t0 ?? 18.82,
    calamine: wordT(L.V1, 'calamine', 19.66),
    brassy: wordT(L.V1, 'brassy', 21.22),
    brassyEnd: wordEnd(L.V1, 'brassy', 21.76),
    boil: L.V2?.t0 ?? 22.1,
    sulfur: wordT(L.V2, 'sulfur', 22.92),
    yellow: wordT(L.V2, 'yellow', 23.76),
    glassy: wordT(L.V2, 'glassy', 24.32),
    glassyEnd: wordEnd(L.V2, 'glassy', 24.95),
    theKing: L.V3?.t0 ?? 25.14,
    fortune: wordT(L.V3, 'fortune', 26.0),
    gold: wordT(L.V3, 'gold', 27.74),
    goldEnd: wordEnd(L.V3, 'gold', 28.04),
    imClose: L.V4?.t0 ?? 28.34,
    close: wordT(L.V4, 'close', 28.48),
    so: wordT(L.V4, 'so', 29.28),
    close2: wordT(L.V4, 'close', 29.42, 1),
    feel: wordT(L.V4, 'feel', 30.28),
    bones: wordT(L.V4, 'bones', 31.06),
    bonesEnd: wordEnd(L.V4, 'bones', 31.67),
    ifYouFail: L.V5?.t0 ?? 31.94,
    fail1: wordT(L.V5, 'fail', 32.46),
    wont: L.V6?.t0 ?? 33.28,
    fail2: wordT(L.V6, 'fail', 33.62),
    wontEnd: L.V6?.t1 ?? 34.01,
    ifYou: L.V7?.t0 ?? 34.12,
    hang: wordT(L.V7, 'hang', 35.24),
    hang2: wordT(L.V7, 'hang', 36.32, 1),
    whole: wordT(L.V7, 'whole', 36.7),
    town: wordT(L.V7, 'town', 36.94),
    tooEnd: L.V7?.t1 ?? 37.83,
    me: L.V8?.t0 ?? 38.88,
    washer: wordT(L.V8, 'washingwoman', 39.9),
    baby: wordT(L.V8, 'baby', 41.66),
    you: wordT(L.V8, 'you', 42.78),
    youEnd: L.V8?.t1 ?? 43.69,
  };
}
export type V1Times = ReturnType<typeof v1Times>;
