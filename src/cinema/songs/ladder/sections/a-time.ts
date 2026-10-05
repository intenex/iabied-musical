import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { contactCheck, type Box } from '../../../kit/contact.ts';
import { LADDER, type Ladder } from '../../../heroes/ld-ladder.ts';
import type { Figure } from '../../../heroes/ld-figures.ts';

/**
 * INTRO + V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text, then the
 * WORD's text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare
 * timestamp. FB values are the take's own seconds (public/timing/ladder-in-the-dark.json), used only if the
 * aligner loses a word. Beats come from the clock's beat map (the take's real beats).
 *
 * INTRO (THE NARRATOR, spoken):
 *   I1 "Picture every AI company on a ladder in the dark."   Picture 8.88 · company 10.08 · ladder 10.82 · dark 11.40–11.98
 *   I2 "Every rung up, a smarter AI."                        Every 13.78 · smarter 15.82 · AI 16.40–16.93
 *   I3 "Every rung, more money."                             Every 17.92 · more 18.84 · money 19.14–19.44
 *   I4 "And the top rung blows up the ladder, and everybody on Earth."
 *                                                            And 21.16 · blows 22.02 · ladder 22.68 · and 24.14 · everybody 24.28 · Earth 25.00–25.32
 *   I5 "First rung: ten billion dollars."                    First 26.64 · rung 27.00 · ten 28.62 · billion 29.42 · dollars 30.16–30.63
 *   Music: the drone swells from silence to the first giant stomp-clank at 6.80 (the downbeat at 6.72 + its
 *   transient); stomps on 19.22, 22.35, 25.47 downbeats; a drum fill 30.7–31.6 into hook 1 (31.72).
 * V1 (THE NARRATOR, rapped):
 *   V1 "Every AI lab is climbing, can't see a thing"         Every 56.64 · climbing 57.46 · see 58.26 · thing 58.66–58.96
 *   V2 "Hands on the rungs, hear the money ring"             Hands 59.88 · rungs 60.62 · money 61.38 · ring 61.78–62.08
 *   V3 "Each step up, a smarter machine, five times the pay" Each 62.44 · step 62.68 · smarter 63.26 · five 64.10 · pay 65.08–65.38
 *   V4 "One step's the last step. Which one? Can't say."     One 65.58 · last 66.44 · Which 67.22 · one 67.56 · say 68.36–68.77
 * Sections on screen (video.ts sectionAt): intro 0 → ≈31.57, v1 ≈56.52 → ≈68.66.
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
/** the downbeat (bar line) nearest t */
export function downbeat(ctx: SectionCtx, t: number) {
  const bpb = ctx.clock.score.beatsPerBar;
  const bar = Math.round(ctx.clock.map.timeToBeat(t) / bpb);
  return ctx.clock.T(bar);
}

export const INTRO_LINES = {
  I1: 'Picture every AI company on a ladder in the dark.',
  I2: 'Every rung up, a smarter AI.',
  I3: 'Every rung, more money.',
  I4: 'And the top rung blows up the ladder, and everybody on Earth.',
  I5: 'First rung: ten billion dollars.',
};
export const V1_LINES = {
  V1: "Every AI lab is climbing, can't see a thing",
  V2: 'Hands on the rungs, hear the money ring',
  V3: 'Each step up, a smarter machine, five times the pay',
  V4: "One step's the last step. Which one? Can't say.",
};

export function introTimes(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(INTRO_LINES).map(([k, v]) => [k, findLine(ctx, 'intro', v)])) as Record<keyof typeof INTRO_LINES, Line | undefined>;
  const picture = L.I1?.t0 ?? 8.88;
  const every2 = L.I2?.t0 ?? 13.78;
  return {
    /** the first giant stomp-clank: the downbeat after the drone (the breaker) */
    stomp: downbeat(ctx, 6.72),
    picture,
    every: wordT(L.I1, 'every', 9.3),
    company: wordT(L.I1, 'company', 10.08),
    ladder: wordT(L.I1, 'ladder', 10.82),
    dark: wordT(L.I1, 'dark', 11.4),
    darkEnd: L.I1?.t1 ?? 11.98,
    every2,
    rung2: wordT(L.I2, 'rung', 14.1),
    up: wordT(L.I2, 'up', 14.42),
    smarter: wordT(L.I2, 'smarter', 15.82),
    ai2End: L.I2?.t1 ?? 16.93,
    /** "the first rungs strike upward one per beat": the beats from "Every" */
    rungBeats: [0, 1, 2, 3].map((k) => beatAfter(ctx, every2, k)),
    every3: L.I3?.t0 ?? 17.92,
    more: wordT(L.I3, 'more', 18.84),
    money: wordT(L.I3, 'money', 19.14),
    moneyEnd: L.I3?.t1 ?? 19.44,
    stomp2: downbeat(ctx, 19.22),
    and4: L.I4?.t0 ?? 21.16,
    top: wordT(L.I4, 'top', 21.4),
    blows: wordT(L.I4, 'blows', 22.02),
    ladder4: wordT(L.I4, 'ladder', 22.68),
    and4b: wordT(L.I4, 'and', 24.14, 1),
    everybody: wordT(L.I4, 'everybody', 24.28),
    earth: wordT(L.I4, 'earth', 25.0),
    earthEnd: L.I4?.t1 ?? 25.32,
    first: L.I5?.t0 ?? 26.64,
    rung1: wordT(L.I5, 'rung', 27.0),
    ten: wordT(L.I5, 'ten', 28.62),
    billion: wordT(L.I5, 'billion', 29.42),
    dollars: wordT(L.I5, 'dollars', 30.16),
    dollarsEnd: L.I5?.t1 ?? 30.63,
    /** the drum fill's beat: the climber steps onto rung 1 */
    fill: beatAfter(ctx, 30.94, 0),
    /** hook 1's downbeat */
    hook1: downbeat(ctx, 31.72),
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = Object.fromEntries(Object.entries(V1_LINES).map(([k, v]) => [k, findLine(ctx, 'v1', v)])) as Record<keyof typeof V1_LINES, Line | undefined>;
  return {
    every: L.V1?.t0 ?? 56.64,
    lab: wordT(L.V1, 'lab', 57.1),
    climbing: wordT(L.V1, 'climbing', 57.46),
    see: wordT(L.V1, 'see', 58.26),
    thing: wordT(L.V1, 'thing', 58.66),
    thingEnd: L.V1?.t1 ?? 58.96,
    hands: L.V2?.t0 ?? 59.88,
    rungs: wordT(L.V2, 'rungs', 60.62),
    hear: wordT(L.V2, 'hear', 61.04),
    money: wordT(L.V2, 'money', 61.38),
    ring: wordT(L.V2, 'ring', 61.78),
    ringEnd: L.V2?.t1 ?? 62.08,
    each: L.V3?.t0 ?? 62.44,
    step: wordT(L.V3, 'step', 62.68),
    up: wordT(L.V3, 'up', 63.0),
    smarter: wordT(L.V3, 'smarter', 63.26),
    machine: wordT(L.V3, 'machine', 63.54),
    five: wordT(L.V3, 'five', 64.1),
    times: wordT(L.V3, 'times', 64.5),
    pay: wordT(L.V3, 'pay', 65.08),
    payEnd: L.V3?.t1 ?? 65.38,
    one: L.V4?.t0 ?? 65.58,
    last: wordT(L.V4, 'last', 66.44),
    which: wordT(L.V4, 'which', 67.22),
    one2: wordT(L.V4, 'one', 67.56),
    cant: wordT(L.V4, 'cant', 67.98),
    say: wordT(L.V4, 'say', 68.36),
    sayEnd: L.V4?.t1 ?? 68.77,
    /** v1 leaves the screen here: the boss's first word − 0.12 (video.ts sectionAt's LEAD) */
    end: (ctx.clock.linesIn('boss')[0]?.t0 ?? 68.78) - 0.12,
  };
}
export type V1Times = ReturnType<typeof v1Times>;

/** a ladder's rung tubes (from..to) and its rails as boxes (world), for the contact QA (as C's c-row.ts) */
function ladderBoxes(l: Ladder, from: number, to: number): Box[] {
  const out: Box[] = [];
  const q = l.rungFrame(0).quat;
  const axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(1, 0, 0).applyQuaternion(q), new THREE.Vector3(0, 1, 0).applyQuaternion(q), new THREE.Vector3(0, 0, 1).applyQuaternion(q)];
  for (let i = Math.max(1, from); i <= to; i++) {
    const f = l.rungFrame(i);
    out.push({ name: `rung ${i}`, center: f.pos.clone(), axes, half: new THREE.Vector3(l.width / 2, l.rungRadius, l.rungRadius) });
  }
  const y0 = l.rungY(Math.max(0, from));
  const y1 = l.rungY(to);
  for (const side of [-1, 1]) out.push({ name: side < 0 ? 'rail L' : 'rail R', center: l.local((side * l.width) / 2, (y0 + y1) / 2, LADDER.railZ), axes, half: new THREE.Vector3(LADDER.railRadius, (y1 - y0) / 2, LADDER.railRadius) });
  return out;
}
/** record a climber's fists and soles against the rungs and rails around it (only with ?qacontact=1) */
export function checkClimber(label: string, t: number, fig: Figure, l: Ladder, rung: number) {
  contactCheck(label, t, () => fig.spheres(), () => ladderBoxes(l, rung - 1, rung + 3));
}
