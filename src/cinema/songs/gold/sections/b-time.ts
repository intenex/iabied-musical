import type { SectionCtx } from '../../../song.ts';

/**
 * CHORUS + DEATH word times (builder B). Every hit keys to an aligned word t0, found by the LINE's text, then
 * the WORD's text (letters only, case ignored; the k-th match when a word repeats in a line; the n-th line when
 * a line repeats in a section), never by index or a bare timestamp. FB values are the take's own seconds
 * (public/timing/lead-into-gold.json), used only if the aligner loses a word.
 *
 * CH1 (THE BROTHER, `lead`):
 *   C1 "If I don't go, then someone will!"                     If 45.88 · go 46.64 · someone 47.62 · will 48.26–48.69
 *   C2 "Somebody worse, with half my skill!"                   Somebody 49.07 · worse 49.86 · half 50.66 · skill 51.36–51.82
 *   C3 "With the gold we'll feed the hungry, we'll cure every ill"  With 52.04 · gold 52.34 · feed 52.86 · hungry 53.18 ·
 *                                                              cure 53.94 · every 54.36 · ill 54.76–55.06
 *   C4 "I have to go first! I have to go still!"               I 55.45 · first 56.26 · I(2) 57.18 · go(2) 57.64 · still 57.94–58.70
 * DEATH1 (THE SISTER, `duet`):
 *   D1 "There is no winner but Death"   There 59.09 · winner 59.70 · Death 60.50–60.73
 *   D2 (the same, 2nd)                  There 62.30 · winner 62.92 · Death 63.72–64.33
 *   D3 "You don't know how, you only hope"  You 65.56 · know 65.92 · how 66.14 · you(2) 67.18 · only 67.42 · hope 67.76–68.07
 *   D4 (the same as D1, 3rd)            There 68.80 · winner 69.40 · Death 70.20–70.52
 * CH2: C1 97.44 (someone 99.16 · will 99.78) · C2 100.63 (worse 101.40 · half 102.20 · skill 102.92) · C3 103.72 (gold 103.90 ·
 *   feed 104.42 · hungry 104.74 · cure 105.50 · ill 106.32) · C4 106.97 (first 107.82 · go(2) 109.22 · still 109.54–110.30)
 * DEATH2: D1 110.68 (Death 112.06) · D2 113.86 (Death 115.28) · D3 117.10 (how 117.70 · only 118.98 · hope 119.30–119.59) ·
 *   D4 120.31 (Death 121.70–122.06)
 * Sections on screen (video.ts sectionAt): ch1 45.64 → 58.95 (held to "still!"), death1 → 71.44, ch2 97.22 → 110.55,
 * death2 → 123.10.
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
  C1: "If I don't go, then someone will!",
  C2: 'Somebody worse, with half my skill!',
  C3: "With the gold we'll feed the hungry, we'll cure every ill",
  C4: 'I have to go first! I have to go still!',
  D: 'There is no winner but Death',
  D3: "You don't know how, you only hope",
};

/** the chorus's word times (ch1 or ch2): fb = the take's seconds for ch1; ch2 passes its own */
export function chorusTimes(ctx: SectionCtx, id: 'ch1' | 'ch2') {
  const two = id === 'ch2';
  const F = (a: number, b: number) => (two ? b : a);
  const c1 = findLine(ctx, id, LINES.C1), c2 = findLine(ctx, id, LINES.C2), c3 = findLine(ctx, id, LINES.C3), c4 = findLine(ctx, id, LINES.C4);
  return {
    if: wordT(c1, 'If', F(45.88, 97.44)),
    go: wordT(c1, 'go', F(46.64, 98.18)),
    someone: wordT(c1, 'someone', F(47.62, 99.16)),
    will: wordT(c1, 'will', F(48.26, 99.78)),
    willEnd: wordEnd(c1, 'will', F(48.69, 100.22)),
    somebody: wordT(c2, 'Somebody', F(49.07, 100.63)),
    worse: wordT(c2, 'worse', F(49.86, 101.4)),
    half: wordT(c2, 'half', F(50.66, 102.2)),
    skill: wordT(c2, 'skill', F(51.36, 102.92)),
    skillEnd: wordEnd(c2, 'skill', F(51.82, 103.38)),
    with: wordT(c3, 'With', F(52.04, 103.72)),
    gold: wordT(c3, 'gold', F(52.34, 103.9)),
    feed: wordT(c3, 'feed', F(52.86, 104.42)),
    hungry: wordT(c3, 'hungry', F(53.18, 104.74)),
    cure: wordT(c3, 'cure', F(53.94, 105.5)),
    ill: wordT(c3, 'ill', F(54.76, 106.32)),
    illEnd: wordEnd(c3, 'ill', F(55.06, 106.65)),
    i: wordT(c4, 'I', F(55.45, 106.97)),
    first: wordT(c4, 'first', F(56.26, 107.82)),
    i2: wordT(c4, 'I', F(57.18, 108.76), 1),
    go2: wordT(c4, 'go', F(57.64, 109.22), 1),
    still: wordT(c4, 'still', F(57.94, 109.54)),
    stillEnd: wordEnd(c4, 'still', F(58.7, 110.3)),
  };
}
export type ChorusTimes = ReturnType<typeof chorusTimes>;

/** the sister's verse of Death (death1 or death2) */
export function deathTimes(ctx: SectionCtx, id: 'death1' | 'death2') {
  const two = id === 'death2';
  const F = (a: number, b: number) => (two ? b : a);
  const d1 = findLine(ctx, id, LINES.D, 0), d2 = findLine(ctx, id, LINES.D, 1), d3 = findLine(ctx, id, LINES.D3), d4 = findLine(ctx, id, LINES.D, 2);
  return {
    there1: wordT(d1, 'There', F(59.09, 110.68)),
    winner1: wordT(d1, 'winner', F(59.7, 111.26)),
    death1: wordT(d1, 'Death', F(60.5, 112.06)),
    death1End: wordEnd(d1, 'Death', F(60.73, 112.67)),
    there2: wordT(d2, 'There', F(62.3, 113.86)),
    winner2: wordT(d2, 'winner', F(62.92, 114.48)),
    death2: wordT(d2, 'Death', F(63.72, 115.28)),
    death2End: wordEnd(d2, 'Death', F(64.33, 115.89)),
    you: wordT(d3, 'You', F(65.56, 117.1)),
    know: wordT(d3, 'know', F(65.92, 117.48)),
    how: wordT(d3, 'how', F(66.14, 117.7)),
    you2: wordT(d3, 'you', F(67.18, 118.74), 1),
    only: wordT(d3, 'only', F(67.42, 118.98)),
    hope: wordT(d3, 'hope', F(67.76, 119.3)),
    hopeEnd: wordEnd(d3, 'hope', F(68.07, 119.59)),
    there3: wordT(d4, 'There', F(68.8, 120.31)),
    winner3: wordT(d4, 'winner', F(69.4, 120.92)),
    death3: wordT(d4, 'Death', F(70.2, 121.7)),
    death3End: wordEnd(d4, 'Death', F(70.52, 122.06)),
  };
}
export type DeathTimes = ReturnType<typeof deathTimes>;

/** the bar lines (downbeats) between t0 and t1 from the clock */
export function downbeats(ctx: SectionCtx, t0: number, t1: number) {
  const m = ctx.clock.map;
  const out: number[] = [];
  const b0 = Math.ceil(m.timeToBeat(t0) / 4) * 4;
  for (let b = b0; ; b += 4) {
    const t = m.beatToTime(b);
    if (t > t1) break;
    out.push(t);
  }
  return out;
}
/** one beat (s) at t */
export function beatAt(ctx: SectionCtx, t: number) {
  const m = ctx.clock.map;
  const b = m.timeToBeat(t);
  return m.beatToTime(Math.floor(b) + 1) - m.beatToTime(Math.floor(b));
}
