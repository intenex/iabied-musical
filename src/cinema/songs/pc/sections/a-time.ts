import type { SectionCtx } from '../../../song.ts';

/**
 * INTRO and V1 word times (builder A). Every hit keys to an aligned word t0, found by the LINE's text and then
 * the WORD's text (letters only, case ignored; the k-th match when a word repeats in the line), never by index
 * or a bare timestamp. FB values are the aligned take's own seconds (public/timing/prompt-critical.json), used
 * only if the aligner loses a word.
 *
 * INTRO (the engineer, spoken):
 *   I1 "April twenty-sixth, nineteen eighty-six."        April 9.94 · twenty-sixth 10.42 · nineteen 12.20 · eighty-six 12.72
 *   I2 "Chernobyl, Reactor Four."                        Chernobyl 14.70 · Reactor 16.22 · Four 16.74
 *   I3 "Everybody wanted it safe."                       Everybody 19.22 · wanted 19.70 · safe 20.18
 *   I4 "It blew up anyway."                              It 21.50 · blew 21.62 · anyway 22.08
 *   I5 "Four curses did it."                             Four 23.82 · curses 24.14 · did 24.66
 *   I6 "Four things that make a machine hard to control."  Four 26.44 · machine 27.46 · control 28.44
 *   I7 "AI has all four."                                AI 31.31 · has 33.15 · four 33.68
 *   I8 "Worse."                                          Worse 35.64–36.16
 * V1 (the engineer, sung):
 *   L1 "Curse one." 41.03 · L2 "Speed." 42.38
 *   L3 "Split an atom and it throws off sparks,"          Split 43.82 · atom 44.28 · throws 44.74 · sparks 45.28
 *   L4 "and every spark can split another,"               every 46.24 · spark 46.44 · split 46.98 · another 47.30
 *   L5 "a millionth of a second, then again, again,"      millionth 48.20 · second 48.76 · again 49.72 · again(2) 50.12
 *   L6 "one after another after another."                 one 51.14 · another 51.54 · another(2) 52.68
 *   L7 "So how does anybody steer it?"                    So 53.48 · steer 54.46 · it 54.78
 *   L8 "Out of every ten thousand sparks, sixty-five are slow."  ten 55.92 · sparks 56.68 · sixty-five 57.36 · slow 58.26
 *   L9 "They hang back for seconds before they fly,"      hang 59.38 · seconds 60.06 · fly 60.76
 *   L10 "and that little wait is all the time we're owed."  wait 62.20 · time 62.92 · owed 63.56
 *   L11 "Ten thousand sparks make ten thousand more: it's steady, it holds."  Ten 63.92 · make 65.12 · more 66.20 · steady 66.98 · holds 67.60
 *   L12 "Make it six more than that, it creeps up slow. It has to wait for the slow ones."
 *                                                        six 68.78 · creeps 69.88 · slow 70.46 · wait 71.50 · slow(2) 72.04 · ones 72.44
 *   L13 "Make it sixty-five more, and the fast ones are enough on their own."  sixty-five 73.26 · fast 75.04 · enough 76.10 · own 76.72
 *   L14 "Now it doubles, and doubles, faster than a blink."  doubles 77.92 · doubles(2) 78.36 · faster 78.78 · blink 79.64–79.87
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
  I1: 'April twenty-sixth, nineteen eighty-six.',
  I2: 'Chernobyl, Reactor Four.',
  I3: 'Everybody wanted it safe.',
  I4: 'It blew up anyway.',
  I5: 'Four curses did it.',
  I6: 'Four things that make a machine hard to control.',
  I7: 'AI has all four.',
  I8: 'Worse.',
  L1: 'Curse one.',
  L2: 'Speed.',
  L3: 'Split an atom and it throws off sparks,',
  L4: 'and every spark can split another,',
  L5: 'a millionth of a second, then again, again,',
  L6: 'one after another after another.',
  L7: 'So how does anybody steer it?',
  L8: 'Out of every ten thousand sparks, sixty-five are slow.',
  L9: 'They hang back for seconds before they fly,',
  L10: "and that little wait is all the time we're owed.",
  L11: "Ten thousand sparks make ten thousand more: it's steady, it holds.",
  L12: 'Make it six more than that, it creeps up slow. It has to wait for the slow ones.',
  L13: 'Make it sixty-five more, and the fast ones are enough on their own.',
  L14: 'Now it doubles, and doubles, faster than a blink.',
} as const;

export function introTimes(ctx: SectionCtx) {
  const L = (k: keyof typeof LINES) => findLine(ctx, 'intro', LINES[k]);
  const I1 = L('I1'), I2 = L('I2'), I3 = L('I3'), I4 = L('I4'), I5 = L('I5'), I6 = L('I6'), I7 = L('I7'), I8 = L('I8');
  return {
    april: wordT(I1, 'April', 9.94),
    sixth: wordT(I1, 'twenty-sixth', 10.42),
    nineteen: wordT(I1, 'nineteen', 12.2),
    eightySix: wordT(I1, 'eighty-six', 12.72),
    dateEnd: I1?.t1 ?? 13.46,
    chernobyl: wordT(I2, 'Chernobyl', 14.7),
    reactor: wordT(I2, 'Reactor', 16.22),
    four: wordT(I2, 'Four', 16.74),
    unitEnd: I2?.t1 ?? 17.08,
    everybody: wordT(I3, 'Everybody', 19.22),
    wanted: wordT(I3, 'wanted', 19.7),
    safe: wordT(I3, 'safe', 20.18),
    safeEnd: I3?.t1 ?? 20.61,
    it: wordT(I4, 'It', 21.5),
    blew: wordT(I4, 'blew', 21.62),
    anyway: wordT(I4, 'anyway', 22.08),
    blewEnd: I4?.t1 ?? 22.5,
    curses4: wordT(I5, 'Four', 23.82),
    curses: wordT(I5, 'curses', 24.14),
    did: wordT(I5, 'did', 24.66),
    things4: wordT(I6, 'Four', 26.44),
    machine: wordT(I6, 'machine', 27.46),
    control: wordT(I6, 'control', 28.44),
    controlEnd: I6?.t1 ?? 28.95,
    ai: wordT(I7, 'AI', 31.31),
    has: wordT(I7, 'has', 33.15),
    all4: wordT(I7, 'four', 33.68),
    aiEnd: I7?.t1 ?? 34.13,
    worse: wordT(I8, 'Worse', 35.64),
    worseEnd: I8?.t1 ?? 36.16,
  };
}
export type IntroTimes = ReturnType<typeof introTimes>;

export function v1Times(ctx: SectionCtx) {
  const L = (k: keyof typeof LINES) => findLine(ctx, 'v1', LINES[k]);
  const L1 = L('L1'), L2 = L('L2'), L3 = L('L3'), L4 = L('L4'), L5 = L('L5'), L6 = L('L6'), L7 = L('L7');
  const L8 = L('L8'), L9 = L('L9'), L10 = L('L10'), L11 = L('L11'), L12 = L('L12'), L13 = L('L13'), L14 = L('L14');
  return {
    curse: wordT(L1, 'Curse', 41.03),
    one: wordT(L1, 'one', 41.4),
    speed: wordT(L2, 'Speed', 42.38),
    speedEnd: L2?.t1 ?? 42.95,
    split: wordT(L3, 'Split', 43.82),
    atom: wordT(L3, 'atom', 44.28),
    throws: wordT(L3, 'throws', 44.74),
    sparks: wordT(L3, 'sparks', 45.28),
    every: wordT(L4, 'every', 46.24),
    split2: wordT(L4, 'split', 46.98),
    another: wordT(L4, 'another', 47.3),
    millionth: wordT(L5, 'millionth', 48.2),
    second: wordT(L5, 'second', 48.76),
    again: wordT(L5, 'again', 49.72),
    again2: wordT(L5, 'again', 50.12, 1),
    oneAfter: wordT(L6, 'one', 51.14),
    another1: wordT(L6, 'another', 51.54),
    another2: wordT(L6, 'another', 52.68, 1),
    chainEnd: L6?.t1 ?? 53.23,
    so: wordT(L7, 'So', 53.48),
    steer: wordT(L7, 'steer', 54.46),
    steerEnd: L7?.t1 ?? 55.21,
    out: wordT(L8, 'Out', 55.42),
    ten: wordT(L8, 'ten', 55.92),
    tenSparks: wordT(L8, 'sparks', 56.68),
    sixtyFive: wordT(L8, 'sixty-five', 57.36),
    slow: wordT(L8, 'slow', 58.26),
    they: wordT(L9, 'They', 59.22),
    and2: L10?.t0 ?? 61.54,
    hang: wordT(L9, 'hang', 59.38),
    seconds: wordT(L9, 'seconds', 60.06),
    fly: wordT(L9, 'fly', 60.76),
    wait: wordT(L10, 'wait', 62.2),
    time: wordT(L10, 'time', 62.92),
    owed: wordT(L10, 'owed', 63.56),
    tenK: wordT(L11, 'Ten', 63.92),
    make: wordT(L11, 'make', 65.12),
    more: wordT(L11, 'more', 66.2),
    steady: wordT(L11, 'steady', 66.98),
    holds: wordT(L11, 'holds', 67.6),
    make2: L12?.t0 ?? 68.5,
    six: wordT(L12, 'six', 68.78),
    creeps: wordT(L12, 'creeps', 69.88),
    creepSlow: wordT(L12, 'slow', 70.46),
    waitSlow: wordT(L12, 'wait', 71.5),
    slowOnes: wordT(L12, 'slow', 72.04, 1),
    ones: wordT(L12, 'ones', 72.44),
    make3: L13?.t0 ?? 73.06,
    sixtyFive2: wordT(L13, 'sixty-five', 73.26),
    fast: wordT(L13, 'fast', 75.04),
    enough: wordT(L13, 'enough', 76.1),
    own: wordT(L13, 'own', 76.72),
    now: wordT(L14, 'Now', 77.64),
    doubles: wordT(L14, 'doubles', 77.92),
    doubles2: wordT(L14, 'doubles', 78.36, 1),
    faster: wordT(L14, 'faster', 78.78),
    blink: wordT(L14, 'blink', 79.64),
    blinkEnd: L14?.t1 ?? 79.87,
  };
}
export type V1Times = ReturnType<typeof v1Times>;
