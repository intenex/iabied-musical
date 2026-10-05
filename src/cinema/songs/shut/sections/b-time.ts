import type { Clock } from '../../../../motion/video.ts';

/**
 * THE CHORUS's word times (builder B; chorus1, chorus2, and E's chorus3 if it likes). Every hit keys to an aligned
 * word t0 found by the LINE's text (the n-th line with that text in the section: the chorus sings "Shut it down!
 * (Shut it down!)" twice) and then the WORD's text (letters only; the k-th match: "Shut" k=0 is the narrator's,
 * k=1 the crowd's echo), never by index or a bare timestamp. FB = chorus 1's own seconds (public/timing/
 * shut-it-down.json), shifted by each chorus's offset, used only if the aligner loses a word.
 *
 *                                                   chorus1                         chorus2
 *   C1 "Shut it down! (Shut it down!)"              52.18 · down 52.84 · (Shut 53.25 · down!) 53.86     104.09 · 104.72 · 105.12 · 105.74
 *   L2 "Every AI chip where we can see it"          54.64 · AI 54.90 · chip 55.34 · see 56.32 · it 56.68   106.54 · 106.82 · 107.20 · 108.22
 *   C2 "Shut it down! (Shut it down!)"              56.84 · down 57.06 · (Shut 57.22 · down!) 57.84     108.74 · 108.96 · 109.10 · 109.72
 *   L4 "Every nation, sign it, mean it"             58.62 · nation 58.84 · sign 59.32 · mean 59.84      110.50 · 110.72 · 111.20 · 111.72
 *   L5 "Not a pause, not a promise, not a press release"  60.34 · pause 60.82 · promise 61.84 · press 62.82 · release 63.24
 *                                                                                    112.24 · 112.68 · 113.68 · 114.66 · 115.10
 *   C3 "Shut it down! (Shut it down!) (Shut it down!)"  64.24 · down 64.82 · 65.18 · 65.82 · 66.24 · 66.80
 *                                                                                    116.08 · 116.68 · 117.06 · 117.66 · 118.06 · 118.66
 *   L7 "And let the whole world breathe"            67.14 · world 68.34 · breathe 68.82 (held to ≈72.2)  118.96 · 120.16 · 120.66 (to ≈124.6)
 *   the band drops out under L7: 66.87 / 118.71 (the music, not a word: BAND_OUT below)
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(clock: Clock, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

export const CHORUS = {
  chant: 'Shut it down! (Shut it down!)',
  chip: 'Every AI chip where we can see it',
  nation: 'Every nation, sign it, mean it',
  not: 'Not a pause, not a promise, not a press release',
  chant3: 'Shut it down! (Shut it down!) (Shut it down!)',
  breathe: 'And let the whole world breathe',
};

/** each chorus's offset from chorus 1 (only for the fallbacks) and where its band drops out (the music) */
const OFFSET = { chorus1: 0, chorus2: 51.91, chorus3: 105.53 };
export const BAND_OUT = { chorus1: 66.87, chorus2: 118.71, chorus3: Infinity };

export function chorusTimes(clock: Clock, id: 'chorus1' | 'chorus2' | 'chorus3') {
  const D = OFFSET[id];
  const F = (s: number) => s + D;
  const c1 = findLine(clock, id, CHORUS.chant, 0),
    c2 = findLine(clock, id, CHORUS.chant, 1),
    c3 = findLine(clock, id, CHORUS.chant3, 0);
  const l2 = findLine(clock, id, CHORUS.chip),
    l4 = findLine(clock, id, CHORUS.nation),
    l5 = findLine(clock, id, CHORUS.not),
    l7 = findLine(clock, id, CHORUS.breathe);
  return {
    /** the first chant: the narrator's "Shut" / "down!", the crowd's echo "(Shut" / "down!)" */
    shut1: wordT(c1, 'Shut', F(52.18)),
    down1: wordT(c1, 'down', F(52.84)),
    echo1: wordT(c1, 'Shut', F(53.25), 1),
    echoDown1: wordT(c1, 'down', F(53.86), 1),
    every: wordT(l2, 'Every', F(54.64)),
    ai: wordT(l2, 'AI', F(54.9)),
    chip: wordT(l2, 'chip', F(55.34)),
    see: wordT(l2, 'see', F(56.32)),
    seeIt: wordT(l2, 'it', F(56.68)),
    shut2: wordT(c2, 'Shut', F(56.84)),
    down2: wordT(c2, 'down', F(57.06)),
    echo2: wordT(c2, 'Shut', F(57.22), 1),
    echoDown2: wordT(c2, 'down', F(57.84), 1),
    nationEvery: wordT(l4, 'Every', F(58.62)),
    nation: wordT(l4, 'nation', F(58.84)),
    sign: wordT(l4, 'sign', F(59.32)),
    mean: wordT(l4, 'mean', F(59.84)),
    meanIt: wordT(l4, 'it', F(60.16), 1),
    not: wordT(l5, 'Not', F(60.34)),
    pause: wordT(l5, 'pause', F(60.82)),
    not2: wordT(l5, 'not', F(61.38), 1),
    promise: wordT(l5, 'promise', F(61.84)),
    not3: wordT(l5, 'not', F(62.38), 2),
    press: wordT(l5, 'press', F(62.82)),
    release: wordT(l5, 'release', F(63.24)),
    releaseEnd: wordEnd(l5, 'release', F(63.9)),
    /** the third chant, sung three times: [narrator, echo, echo] "Shut" and "down" */
    shut3: [wordT(c3, 'Shut', F(64.24), 0), wordT(c3, 'Shut', F(65.18), 1), wordT(c3, 'Shut', F(66.24), 2)],
    down3: [wordT(c3, 'down', F(64.82), 0), wordT(c3, 'down', F(65.82), 1), wordT(c3, 'down', F(66.8), 2)],
    and: wordT(l7, 'And', F(67.14)),
    whole: wordT(l7, 'whole', F(67.82)),
    world: wordT(l7, 'world', F(68.34)),
    breathe: wordT(l7, 'breathe', F(68.82)),
    breatheEnd: l7?.t1 ?? F(72.1),
    bandOut: BAND_OUT[id],
  };
}
export type ChorusTimes = ReturnType<typeof chorusTimes>;
