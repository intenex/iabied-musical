import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO + V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare
 * timestamp. FB values are the take's own seconds (public/timing/i-dont-want-to-be-alarmist.json, aligned on
 * the m4a), used only if the aligner loses a word.
 *
 * INTRO (THE CROONER, spoken):
 *   I1 "Folks, I don't want to be alarmist, but... the very people building AI say there's a chance it kills us all."
 *        Folks 2.94 · alarmist 5.70 · but 6.34 · the 7.42 · people 7.82 · AI 8.54 · chance 10.12 · kills 10.84 · all 11.46–11.64
 *   I2 "Oh, just a teeny one!"                 Oh 12.92 · teeny 13.54 · one 13.96–14.12
 *   I3 "Why, history's full of teeny ones."    Why 14.78 · history's 15.58 · teeny 16.60 · ones 17.00–17.38
 *   I4 "Maestro!"                              17.94–18.79
 * V1 (THE CROONER sung `lead`; the barbershop `backing`):
 *   V1 "Thomas Midgley had a notion back in nineteen twenty-one"   Thomas 21.96 · Midgley 22.46 · notion 23.18 · twenty-one 24.66–25.34
 *   V2 "Put a little lead in gasoline to make the motor hum"        Put 25.92 · lead 26.52 · gasoline 26.98 · motor 28.28 · hum 28.64–28.98
 *   V3 "Well, they knew that lead was poison, but it wasn't proven, see?"
 *                                                                  Well 29.42 · lead 30.04 · poison 30.42 · proven 31.88 · see 32.32–32.66
 *   V4 "So he washed his hands in gasoline for all the press, "It's safe as can be!""
 *                                                                  So 32.92 · washed 33.22 · hands 33.70 · press 35.14 · It's 35.84 · safe 36.12 · be 36.86–37.05
 *   V5 (barbershop) "(Then he got lead poisoning... for the second time!)"
 *                                                                  Then 38.20 · poisoning 38.90 · second 39.74 · time 40.08–40.42
 * Sections on screen (video.ts sectionAt): intro 0 → 19.95 (the downbeat), v1 19.95 → 41.69.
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
  I1: "Folks, I don't want to be alarmist, but... the very people building AI say there's a chance it kills us all.",
  I2: 'Oh, just a teeny one!',
  I3: "Why, history's full of teeny ones.",
  I4: 'Maestro!',
};
export const V1_LINES = {
  V1: 'Thomas Midgley had a notion back in nineteen twenty-one',
  V2: 'Put a little lead in gasoline to make the motor hum',
  V3: "Well, they knew that lead was poison, but it wasn't proven, see?",
  V4: 'So he washed his hands in gasoline for all the press, "It\'s safe as can be!"',
  V5: '(Then he got lead poisoning... for the second time!)',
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
    folks: I1?.t0 ?? 2.94,
    i: wordT(I1, 'I', 5.18),
    alarmist: wordT(I1, 'alarmist', 5.7),
    but: wordT(I1, 'but', 6.34),
    the: wordT(I1, 'the', 7.42),
    people: wordT(I1, 'people', 7.82),
    building: wordT(I1, 'building', 8.14),
    ai: wordT(I1, 'AI', 8.54),
    chance: wordT(I1, 'chance', 10.12),
    kills: wordT(I1, 'kills', 10.84),
    all: wordT(I1, 'all', 11.46),
    allEnd: I1?.t1 ?? 11.64,
    oh: I2?.t0 ?? 12.92,
    teeny: wordT(I2, 'teeny', 13.54),
    one: wordT(I2, 'one', 13.96),
    oneEnd: I2?.t1 ?? 14.12,
    why: I3?.t0 ?? 14.78,
    history: wordT(I3, "history's", 15.58),
    full: wordT(I3, 'full', 16.22),
    teeny2: wordT(I3, 'teeny', 16.6),
    ones: wordT(I3, 'ones', 17.0),
    onesEnd: I3?.t1 ?? 17.38,
    maestro: I4?.t0 ?? 17.94,
    maestroEnd: I4?.t1 ?? 18.79,
    /** the band's downbeat that starts v1 (REEL 1) */
    reel1: downbeat(ctx, 19.95),
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(V1_LINES).map(([k, v]) => [k, findLine(ctx, 'v1', v)])) as Record<keyof typeof V1_LINES, Line | undefined>;
  return {
    reel1: downbeat(ctx, 19.95),
    thomas: L.V1?.t0 ?? 21.96,
    midgley: wordT(L.V1, 'Midgley', 22.46),
    notion: wordT(L.V1, 'notion', 23.18),
    nineteen: wordT(L.V1, 'nineteen', 24.14),
    twentyOne: wordT(L.V1, 'twentyone', 24.66),
    twentyOneEnd: L.V1?.t1 ?? 25.34,
    put: L.V2?.t0 ?? 25.92,
    lead: wordT(L.V2, 'lead', 26.52),
    gasoline: wordT(L.V2, 'gasoline', 26.98),
    motor: wordT(L.V2, 'motor', 28.28),
    hum: wordT(L.V2, 'hum', 28.64),
    humEnd: L.V2?.t1 ?? 28.98,
    well: L.V3?.t0 ?? 29.42,
    lead2: wordT(L.V3, 'lead', 30.04),
    poison: wordT(L.V3, 'poison', 30.42),
    but: wordT(L.V3, 'but', 31.26),
    proven: wordT(L.V3, 'proven', 31.88),
    see: wordT(L.V3, 'see', 32.32),
    seeEnd: L.V3?.t1 ?? 32.66,
    so: L.V4?.t0 ?? 32.92,
    washed: wordT(L.V4, 'washed', 33.22),
    hands: wordT(L.V4, 'hands', 33.7),
    gasoline2: wordT(L.V4, 'gasoline', 34.18),
    press: wordT(L.V4, 'press', 35.14),
    its: wordT(L.V4, "It's", 35.84),
    safe: wordT(L.V4, 'safe', 36.12),
    be: wordT(L.V4, 'be', 36.86),
    beEnd: L.V4?.t1 ?? 37.05,
    then: L.V5?.t0 ?? 38.2,
    poisoning: wordT(L.V5, 'poisoning', 38.9),
    second: wordT(L.V5, 'second', 39.74),
    time: wordT(L.V5, 'time', 40.08),
    timeEnd: L.V5?.t1 ?? 40.42,
    /** the chorus's downbeat: v1 ends here */
    ch1: 41.69,
  };
}
export type V1Times = ReturnType<typeof v1Times>;
