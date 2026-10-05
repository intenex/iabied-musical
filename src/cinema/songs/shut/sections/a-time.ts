import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO + V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text (the n-th line
 * with that text in the section), then the WORD's text (letters and digits only, case ignored; the k-th match when
 * a word repeats), never by index or a bare timestamp. FB values are the take's own seconds
 * (public/timing/shut-it-down.json), used only if the aligner loses a word. Beats and downbeats come from the
 * clock's beat map (the take's real beats).
 *
 * INTRO (on screen 0 → ≈20.26; the stomp and the crowd's hum from 0):
 *   I1 "The race to build an AI smarter than every human being alive?"   (spoken, rising)
 *        The 3.58 · race 3.72 · build 4.88 · AI 5.44 · smarter 5.90 · than 6.94 · every 7.20 · human 7.50 · alive 8.20–9.32
 *      the crowd's roar holds to ≈11.6
 *   I2 "Shut it down!"   (the crowd)   Shut 11.82 · down 12.48–13.04
 *   I3 "Shut it down!"   (the crowd, after a pause)   Shut 15.88 · down 16.54–17.10;   silence 17.5–20.3
 *   Stomps (kicks): 0.38, 1.13, 2.40, 2.75, 3.16 … (stomp, stomp, clap: the downbeats 0.48, 2.50, 4.52 …)
 * V1 (on screen ≈20.26 → ≈40.24; STOP-TIME: the stomp and bass drop out in the bars from 22.68, 26.71, 30.74):
 *   V1 "It's not one reckless company, it's not one rogue lab"    It's 20.38 · reckless 21.16 · company 21.64 ·
 *                                                                   one(2) 22.96 · rogue 23.18 · lab 23.62–23.99
 *   V2 "It's not about whose flag is on it, not good guys versus bad"   It's 24.08 · flag 25.16 · good 26.46 ·
 *                                                                   guys 26.70 · versus 27.10 · bad 27.72–28.02
 *   V3 "A mind that smart has got no reins for anyone to grab"     A 28.12 · smart 28.66 · no 29.38 · reins 29.72 ·
 *                                                                   anyone 30.78 · grab 31.50–31.87
 *   V4 "If anyone, anywhere builds it, then everyone, everywhere..."   If 32.16 · anyone 32.30 · anywhere 32.82 ·
 *                                                                   builds 33.24 · everyone 34.30 · everywhere 34.78–35.27
 *   V5 "DIES!"   (the crowd)                                        DIES 35.28–36.03
 *   V6 "It isn't a border problem, you can't wall off the air"     It 36.20 · border 36.76 · problem 37.26 · wall 38.56 ·
 *                                                                   off 39.12 · air 39.74–40.00
 *   Stomps in v1 (kicks): 24.70, 25.08, 28.75, 32.72, 34.76, 35.32, 36.81, 38.57, 40.09.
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
/** the beat (from the take's beat map) nearest t */
export function beatAt(ctx: SectionCtx, t: number) {
  return ctx.clock.T(0, Math.round(ctx.clock.map.timeToBeat(t)));
}
/** the beat k beats after the one nearest t */
export function beatAfter(ctx: SectionCtx, t: number, k: number) {
  return ctx.clock.T(0, Math.round(ctx.clock.map.timeToBeat(t)) + k);
}
/** the take's stomp (a kick onset from the timing's onsets) nearest fb, within win seconds; fb if there's none */
export function kickNear(ctx: SectionCtx, fb: number, win = 0.18) {
  let best = fb;
  let bd = win;
  for (const k of ctx.clock.audio.kick) {
    const d = Math.abs(k - fb);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}
/** the downbeat (bar line) nearest t */
export function downbeat(ctx: SectionCtx, t: number) {
  const bpb = ctx.clock.score.beatsPerBar;
  const bar = Math.round(ctx.clock.map.timeToBeat(t) / bpb);
  return ctx.clock.T(bar);
}

export const INTRO_LINES = {
  I1: 'The race to build an AI smarter than every human being alive?',
  I2: 'Shut it down!',
};
export const V1_LINES = {
  V1: "It's not one reckless company, it's not one rogue lab",
  V2: "It's not about whose flag is on it, not good guys versus bad",
  V3: 'A mind that smart has got no reins for anyone to grab',
  V4: 'If anyone, anywhere builds it, then everyone, everywhere...',
  V5: 'DIES!',
  V6: "It isn't a border problem, you can't wall off the air",
};

export function introTimes(ctx: SectionCtx) {
  const I1 = findLine(ctx, 'intro', INTRO_LINES.I1);
  const C1 = findLine(ctx, 'intro', INTRO_LINES.I2, 0);
  const C2 = findLine(ctx, 'intro', INTRO_LINES.I2, 1);
  const the = I1?.t0 ?? 3.58;
  return {
    /** the stomps the pylons clank on (one pylon per stomp: the bar's two stomps, two bars) */
    stomps: [kickNear(ctx, 0.38), kickNear(ctx, 1.13), kickNear(ctx, 2.4), kickNear(ctx, 2.75)],
    the,
    race: wordT(I1, 'race', 3.72),
    build: wordT(I1, 'build', 4.88),
    ai: wordT(I1, 'ai', 5.44),
    smarter: wordT(I1, 'smarter', 5.9),
    than: wordT(I1, 'than', 6.94),
    every: wordT(I1, 'every', 7.2),
    human: wordT(I1, 'human', 7.5),
    alive: wordT(I1, 'alive', 8.2),
    aliveEnd: I1?.t1 ?? 9.32,
    /** the racers advance one flip frame per beat from "race" */
    raceBeats: Array.from({ length: 14 }, (_, k) => beatAfter(ctx, wordT(I1, 'race', 3.72), k)),
    /** the beat the roar's shot cuts on (the fixture's last row held ≥ 2.5 s) */
    roar: beatAfter(ctx, downbeat(ctx, 10.57), 1),
    shut1: C1?.t0 ?? 11.82,
    down1: wordT(C1, 'down', 12.48),
    down1End: C1?.t1 ?? 13.04,
    shut2: C2?.t0 ?? 15.88,
    down2: wordT(C2, 'down', 16.54),
    down2End: C2?.t1 ?? 17.1,
    /** the silence: the cards come down */
    hush: (C2?.t1 ?? 17.1) + 0.45,
    /** v1 takes the screen (its first word − video.ts's LEAD) */
    end: (ctx.clock.linesIn('v1')[0]?.t0 ?? 20.38) - 0.12,
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(V1_LINES).map(([k, v]) => [k, findLine(ctx, 'v1', v)])) as Record<keyof typeof V1_LINES, Line | undefined>;
  return {
    its: L.V1?.t0 ?? 20.38,
    reckless: wordT(L.V1, 'reckless', 21.16),
    company: wordT(L.V1, 'company', 21.64),
    one2: wordT(L.V1, 'one', 22.96, 1),
    rogue: wordT(L.V1, 'rogue', 23.18),
    lab: wordT(L.V1, 'lab', 23.62),
    its2: L.V2?.t0 ?? 24.08,
    flag: wordT(L.V2, 'flag', 25.16),
    it2: wordT(L.V2, 'it', 25.86),
    good: wordT(L.V2, 'good', 26.46),
    guys: wordT(L.V2, 'guys', 26.7),
    versus: wordT(L.V2, 'versus', 27.1),
    bad: wordT(L.V2, 'bad', 27.72),
    mind: L.V3?.t0 ?? 28.12,
    smart: wordT(L.V3, 'smart', 28.66),
    no: wordT(L.V3, 'no', 29.38),
    reins: wordT(L.V3, 'reins', 29.72),
    anyone3: wordT(L.V3, 'anyone', 30.78),
    grab: wordT(L.V3, 'grab', 31.5),
    if4: L.V4?.t0 ?? 32.16,
    anyone: wordT(L.V4, 'anyone', 32.3),
    anywhere: wordT(L.V4, 'anywhere', 32.82),
    builds: wordT(L.V4, 'builds', 33.24),
    everyone: wordT(L.V4, 'everyone', 34.3),
    everywhere: wordT(L.V4, 'everywhere', 34.78),
    dies: L.V5?.t0 ?? 35.28,
    diesEnd: L.V5?.t1 ?? 36.03,
    it6: L.V6?.t0 ?? 36.2,
    border: wordT(L.V6, 'border', 36.76),
    problem: wordT(L.V6, 'problem', 37.26),
    wall: wordT(L.V6, 'wall', 38.56),
    off: wordT(L.V6, 'off', 39.12),
    air: wordT(L.V6, 'air', 39.74),
    /** the stop-time bars: the stomp drops out on these downbeats (the bare bars) */
    bare: [downbeat(ctx, 22.68), downbeat(ctx, 26.71), downbeat(ctx, 30.74)],
    /** the stomps the bowl's NOs land on: the first stomp after each bare bar */
    noLab: kickNear(ctx, 24.7),
    noGood: kickNear(ctx, 28.75),
    /** the stomps in the map's bars ("you can't wall off the air") */
    stompMap: kickNear(ctx, 36.81),
    stompWall: kickNear(ctx, 38.57),
    /** v1 leaves the screen here (pre1's first word − video.ts's LEAD) */
    end: (ctx.clock.linesIn('pre1')[0]?.t0 ?? 40.36) - 0.12,
    /** the beats from t (k = 0..n−1) */
    beats: (t: number, n: number) => Array.from({ length: n }, (_, k) => beatAfter(ctx, t, k)),
  };
}
export type V1Times = ReturnType<typeof v1Times>;
