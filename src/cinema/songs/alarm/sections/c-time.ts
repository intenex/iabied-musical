import type { SectionCtx } from '../../../song.ts';

/**
 * V2 word times (builder C). Every hit keys to an aligned word t0, found by the LINE's text, then the WORD's
 * text (letters only, case ignored; the k-th match when a word repeats), never by index or a bare timestamp.
 * FB values are the take's own seconds (public/timing/i-dont-want-to-be-alarmist.json), used only if the
 * aligner loses a word.
 *
 *   L1 "Now the Titanic's taking water, and they're lowering a boat"
 *        Now 71.68 · Titanic's 72.02 · taking 72.78 · water 73.22 · lowering 74.00 · boat 74.72–74.93
 *   L2 "Why trade a lovely lighted deck for a dinghy that might float?"
 *        Why 75.24 · lovely 75.98 · lighted 76.36 · deck 76.74 · dinghy 77.56 · might 78.12 · float 78.40–78.75
 *   L3 "\"We're safer here!\" said a millionaire, and a friend called out with glee"
 *        We're 78.84 · safer 79.10 · here 79.46 · said 79.90 · millionaire 80.16 · and 80.94 · friend 81.16 · glee 82.02–82.32
 *   L4 "\"You'll need a pass to get back on tomorrow morning, wait and see!\""
 *        You'll 82.58 · pass 82.98 · back 83.86 · tomorrow 84.36 · morning 84.80 · wait 85.24 · see 85.68–85.88
 * Sections on screen (video.ts sectionAt): v2 ≈ 71.11 (ch1's "words" held) → 86.80 (ch2's downbeat).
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

export const V2_LINES = {
  L1: "Now the Titanic's taking water, and they're lowering a boat",
  L2: 'Why trade a lovely lighted deck for a dinghy that might float?',
  L3: '"We\'re safer here!" said a millionaire, and a friend called out with glee',
  L4: '"You\'ll need a pass to get back on tomorrow morning, wait and see!"',
} as const;

export type V2Times = ReturnType<typeof v2Times>;

export function v2Times(ctx: SectionCtx) {
  const f = (k: keyof typeof V2_LINES) => findLine(ctx, 'v2', V2_LINES[k]);
  const L1 = f('L1'), L2 = f('L2'), L3 = f('L3'), L4 = f('L4');
  const ch1 = ctx.clock.linesIn('ch1');
  const ch2 = ctx.clock.linesIn('ch2');
  const lastCh1 = ch1[ch1.length - 1];
  return {
    /** v2 takes the screen when ch1's last line ("…little words") has rung out (+0.25 s, as video.ts) */
    start: lastCh1 ? lastCh1.t1 + 0.25 : 71.11,
    /** ch2 takes the screen on its downbeat (video.ts sectionAt: no pull-in, its first word comes after it) */
    end: Math.min(ctx.clock.range('ch2')[0] ?? 86.8, ch2[0] ? ch2[0].t0 - 0.12 : 87.08),
    now: wordT(L1, 'Now', 71.68),
    titanic: wordT(L1, "Titanic's", 72.02),
    taking: wordT(L1, 'taking', 72.78),
    water: wordT(L1, 'water', 73.22),
    lowering: wordT(L1, 'lowering', 74.0),
    boat: wordT(L1, 'boat', 74.72),
    boatEnd: wordEnd(L1, 'boat', 74.93),
    why: wordT(L2, 'Why', 75.24),
    lovely: wordT(L2, 'lovely', 75.98),
    lighted: wordT(L2, 'lighted', 76.36),
    deck: wordT(L2, 'deck', 76.74),
    forT: wordT(L2, 'for', 77.1),
    dinghy: wordT(L2, 'dinghy', 77.56),
    might: wordT(L2, 'might', 78.12),
    float: wordT(L2, 'float', 78.4),
    were: wordT(L3, "We're", 78.84),
    safer: wordT(L3, 'safer', 79.1),
    here: wordT(L3, 'here', 79.46),
    said: wordT(L3, 'said', 79.9),
    millionaire: wordT(L3, 'millionaire', 80.16),
    and: wordT(L3, 'and', 80.94),
    friend: wordT(L3, 'friend', 81.16),
    called: wordT(L3, 'called', 81.48),
    glee: wordT(L3, 'glee', 82.02),
    youll: wordT(L4, "You'll", 82.58),
    pass: wordT(L4, 'pass', 82.98),
    back: wordT(L4, 'back', 83.86),
    tomorrow: wordT(L4, 'tomorrow', 84.36),
    morning: wordT(L4, 'morning', 84.8),
    wait: wordT(L4, 'wait', 85.24),
    see: wordT(L4, 'see', 85.68),
    seeEnd: wordEnd(L4, 'see', 85.88),
  };
}
