import type { SectionCtx } from '../../../song.ts';

/**
 * V2 + CH1 word times (builder B). Every hit keys to an aligned word t0, found by the LINE's text, then the WORD's
 * text (letters only, case ignored; the k-th match when a word repeats in a line, e.g. "right" k = 0, 1, 2), never by
 * index or a bare timestamp. Chorus 1 repeats "Where there's life, there's hope": look it up by `nth`. FB values are
 * the take's own seconds (public/timing/where-theres-life.json), used only if the aligner loses a word.
 *
 * v2 (THE SKEPTIC, `duet`; a gentle band enters at ≈45.0, the beat at ≈70.9 BPM from here):
 *   V1 "Nineteen fifty-two, the H-bomb lit a second sun on an island shore"
 *        Nineteen 45.46 · fifty-two 46.42 · H-bomb 47.84 · lit 48.40 · second 48.76 · sun 49.22 · island 49.98 ·
 *        shore 50.40–50.72
 *   V2 "Anyone could see it coming: a nuclear world war"
 *        Anyone 52.82 · see 53.58 · coming 53.98 · nuclear 55.70 · world 56.54 · war 57.00–57.63
 *   V3 "They were right about the fire, right about the fallout, right about the dead"
 *        They 58.58 · right 59.10 · fire 59.92 · right 60.40 · fallout 61.20 · right 62.32 · dead 63.74–64.06
 *   V4 "They were only wrong about one thing: what we'd decide instead"
 *        They 65.42 · wrong 66.24 · thing 67.34 · what 68.80 · decide 69.62 · instead 70.42–71.42
 * ch1 (BOTH, `choir`; organ and strings; "Where there's" is a pickup, "life" lands on the downbeat 87.92; after
 * the held "win" the band stops dead ≈119.5–121.7):
 *   C1 "Where there's life, there's hope"        Where 87.06 · life 87.84 · hope 89.20–89.59
 *   C2 "Where there's breath, there's a choice"   Where 90.62 · breath 91.16 · choice 92.50–93.45
 *   C3 "We can un-write a fate already written"   We 94.26 · un-write 94.72 · fate 95.30 · already 95.88 · written 96.94–97.63
 *   C4 "If we lift up our voice"                  If 97.64 · lift 98.04 · voice 99.32–99.95
 *   C5 "Where there's life, there's hope" (nth 1) Where 100.38 · life 101.38 · hope 102.64–103.19
 *   C6 "It's not over, it's not done"             It's 103.84 · over 104.74 · done 106.26–106.89
 *   C7 "Rise to the occasion, humanity"           Rise 107.96 · occasion 109.48 · humanity 111.10–113.80 (held)
 *   C8 "And win"                                  And 114.18 · win 114.54–117.08
 * On screen (video.ts sectionAt): v2 ≈44.62 → ai ≈71.67 (E) → ch1 ≈86.94 (the pickup) → v3 ≈121.54 (C).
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

export const V2 = {
  L1: 'Nineteen fifty-two, the H-bomb lit a second sun on an island shore',
  L2: 'Anyone could see it coming: a nuclear world war',
  L3: 'They were right about the fire, right about the fallout, right about the dead',
  L4: "They were only wrong about one thing: what we'd decide instead",
};
export const CH = {
  L1: "Where there's life, there's hope",
  L2: "Where there's breath, there's a choice",
  L3: 'We can un-write a fate already written',
  L4: 'If we lift up our voice',
  L6: "It's not over, it's not done",
  L7: 'Rise to the occasion, humanity',
  L8: 'And win',
};

/** v2's word times (the skeptic's verse) */
export function v2Times(ctx: SectionCtx) {
  const l1 = findLine(ctx, 'v2', V2.L1), l2 = findLine(ctx, 'v2', V2.L2), l3 = findLine(ctx, 'v2', V2.L3), l4 = findLine(ctx, 'v2', V2.L4);
  return {
    nineteen: wordT(l1, 'Nineteen', 45.46),
    hbomb: wordT(l1, 'H-bomb', 47.84),
    second: wordT(l1, 'second', 48.76),
    sun: wordT(l1, 'sun', 49.22),
    island: wordT(l1, 'island', 49.98),
    shore: wordT(l1, 'shore', 50.4),
    shoreEnd: wordEnd(l1, 'shore', 50.72),
    anyone: wordT(l2, 'Anyone', 52.82),
    coming: wordT(l2, 'coming', 53.98),
    nuclear: wordT(l2, 'nuclear', 55.7),
    war: wordT(l2, 'war', 57.0),
    warEnd: wordEnd(l2, 'war', 57.63),
    they: wordT(l3, 'They', 58.58),
    fire: wordT(l3, 'fire', 59.92),
    fallout: wordT(l3, 'fallout', 61.2),
    theFallout: wordT(l3, 'the', 61.0, 1),
    right3: wordT(l3, 'right', 62.32, 2),
    dead: wordT(l3, 'dead', 63.74),
    deadEnd: wordEnd(l3, 'dead', 64.06),
    only: wordT(l4, 'They', 65.42),
    wrong: wordT(l4, 'wrong', 66.24),
    thing: wordT(l4, 'thing', 67.34),
    decide: wordT(l4, 'decide', 69.62),
    instead: wordT(l4, 'instead', 70.42),
    end: l4?.t1 ?? 71.42,
  };
}
export type V2Times = ReturnType<typeof v2Times>;

/** chorus 1's word times */
export function ch1Times(ctx: SectionCtx) {
  const l1 = findLine(ctx, 'ch1', CH.L1, 0), l2 = findLine(ctx, 'ch1', CH.L2), l3 = findLine(ctx, 'ch1', CH.L3), l4 = findLine(ctx, 'ch1', CH.L4);
  const l5 = findLine(ctx, 'ch1', CH.L1, 1), l6 = findLine(ctx, 'ch1', CH.L6), l7 = findLine(ctx, 'ch1', CH.L7), l8 = findLine(ctx, 'ch1', CH.L8);
  return {
    where: l1?.t0 ?? 87.06,
    life: wordT(l1, 'life', 87.84),
    hope: wordT(l1, 'hope', 89.2),
    breath0: l2?.t0 ?? 90.62,
    breath: wordT(l2, 'breath', 91.16),
    choice: wordT(l2, 'choice', 92.5),
    we: l3?.t0 ?? 94.26,
    unwrite: wordT(l3, 'un-write', 94.72),
    fate: wordT(l3, 'fate', 95.3),
    written: wordT(l3, 'written', 96.94),
    writtenEnd: wordEnd(l3, 'written', 97.63),
    if: l4?.t0 ?? 97.64,
    lift: wordT(l4, 'lift', 98.04),
    voice: wordT(l4, 'voice', 99.32),
    voiceEnd: wordEnd(l4, 'voice', 99.95),
    where2: l5?.t0 ?? 100.38,
    life2: wordT(l5, 'life', 101.38),
    hope2: wordT(l5, 'hope', 102.64),
    its: l6?.t0 ?? 103.84,
    done: wordT(l6, 'done', 106.26),
    doneEnd: wordEnd(l6, 'done', 106.89),
    rise: wordT(l7, 'Rise', 107.96),
    occasion: wordT(l7, 'occasion', 109.48),
    humanity: wordT(l7, 'humanity', 111.1),
    and: wordT(l8, 'And', 114.18),
    win: wordT(l8, 'win', 114.54),
    winEnd: wordEnd(l8, 'win', 117.08),
  };
}
export type Ch1Times = ReturnType<typeof ch1Times>;
