import type { SectionCtx } from '../../../song.ts';

/**
 * BR and FINAL word times (builder E). Every hit keys to an aligned word t0,
 * found by the LINE's text and then the WORD's text (letters only, case
 * ignored; the k-th match when a word repeats in the line; `nth` picks a
 * repeated line), never by index or bare timestamp. FB values are the aligned
 * take's own seconds (public/timing/first-try.json), used only if the aligner
 * loses a word.
 *
 * BR (lead; half-time, crashing cymbals):
 *   B1 "AI's a probe you can't call back"            AI's 126.20 · probe 126.46 · can't 126.88 · call 127.10 · back 127.32–127.62
 *   B2 "A reactor that can think"                    A 127.78 · reactor 127.94 · think 128.94–129.21
 *   B3 "A lock that's picked by something smarter than the locksmith"
 *                                                    A 129.22 · lock 129.34 · picked 129.76 · something 130.16 · smarter 130.52 ·
 *                                                    than 131.00 · locksmith 131.40–131.94
 *   B4 "And we don't even know how it works, it's grown"
 *                                                    And 132.44 · know 133.38 (held to 134.29) · works 134.66 · grown 135.42–135.71
 *   B5 "We're alchemists building a reactor, in space, on the first try, alone"
 *                                                    We're 135.72 · alchemists 136.00 · building 136.50 · reactor 137.32 ·
 *                                                    space 138.62 · first 139.54 · try 140.32 · alone 141.04–141.85
 * FINAL:
 *   G  "NOBODY SHOULD BE ALLOWED TO TRY!" (choir, a cappella)
 *                                                    NOBODY 144.42 · SHOULD 145.24 · BE 145.56 · ALLOWED 145.94 · TO 146.48 · TRY 146.80–147.34
 *   the double-time chorus (lead): every hook word comes from the chorus kit's chorusTimes(ctx, 'final')
 *   (heroes/ft-chorus.ts): l1 149.54 · first1 150.70 · try1 151.12 · echo1 152.14 · l2 152.78 · second 152.98 ·
 *   doovers 153.82 · rewind 155.48 · l3 156.30 · test 156.68 · want 157.52 · counts 158.32 · other 159.24 ·
 *   side 159.74 · ft 160.42 (held) · ftTry 161.92 · echo2 162.04 · tags[0] 163.66 · tags[1] 170.28–172.43.
 *   The scat after the first tag (≈166–169.8, "da da da") is not lyric words.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  voice?: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches `text` (punctuation and case ignored) */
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
  B1: "AI's a probe you can't call back",
  B2: 'A reactor that can think',
  B3: "A lock that's picked by something smarter than the locksmith",
  B4: "And we don't even know how it works, it's grown",
  B5: "We're alchemists building a reactor, in space, on the first try, alone",
  G: 'NOBODY SHOULD BE ALLOWED TO TRY!',
} as const;

export function brTimes(ctx: SectionCtx) {
  const B1 = findLine(ctx, 'br', LINES.B1), B2 = findLine(ctx, 'br', LINES.B2), B3 = findLine(ctx, 'br', LINES.B3);
  const B4 = findLine(ctx, 'br', LINES.B4), B5 = findLine(ctx, 'br', LINES.B5);
  const [start, end] = ctx.clock.range('br');
  return {
    start,
    end,
    b1: B1?.t0 ?? 126.2,
    ais: wordT(B1, "AI's", 126.2),
    probe: wordT(B1, 'probe', 126.46),
    cant: wordT(B1, "can't", 126.88),
    call: wordT(B1, 'call', 127.1),
    back: wordT(B1, 'back', 127.32),
    b1End: B1?.t1 ?? 127.62,
    b2: B2?.t0 ?? 127.78,
    reactor: wordT(B2, 'reactor', 127.94),
    can: wordT(B2, 'can', 128.74),
    think: wordT(B2, 'think', 128.94),
    b2End: B2?.t1 ?? 129.21,
    b3: B3?.t0 ?? 129.22,
    lock: wordT(B3, 'lock', 129.34),
    picked: wordT(B3, 'picked', 129.76),
    something: wordT(B3, 'something', 130.16),
    smarter: wordT(B3, 'smarter', 130.52),
    than: wordT(B3, 'than', 131.0),
    locksmith: wordT(B3, 'locksmith', 131.4),
    b3End: B3?.t1 ?? 131.94,
    b4: B4?.t0 ?? 132.44,
    dont: wordT(B4, "don't", 132.84),
    know: wordT(B4, 'know', 133.38),
    knowEnd: wordEnd(B4, 'know', 134.29),
    works: wordT(B4, 'works', 134.66),
    grown: wordT(B4, 'grown', 135.42),
    b4End: B4?.t1 ?? 135.71,
    b5: B5?.t0 ?? 135.72,
    alchemists: wordT(B5, 'alchemists', 136.0),
    building: wordT(B5, 'building', 136.5),
    reactor2: wordT(B5, 'reactor', 137.32),
    space: wordT(B5, 'space', 138.62),
    first: wordT(B5, 'first', 139.54),
    try: wordT(B5, 'try', 140.32),
    alone: wordT(B5, 'alone', 141.04),
    b5End: B5?.t1 ?? 141.85,
  };
}
export type BrTimes = ReturnType<typeof brTimes>;

/** the a cappella poster line (the chorus words come from chorusTimes(ctx, 'final')) */
export function posterTimes(ctx: SectionCtx) {
  const G = findLine(ctx, 'final', LINES.G);
  const w = ['NOBODY', 'SHOULD', 'BE', 'ALLOWED', 'TO', 'TRY'];
  const fb = [144.42, 145.24, 145.56, 145.94, 146.48, 146.8];
  return {
    g: G?.t0 ?? 144.42,
    /** one onset per poster word (SHARED.poster order) */
    words: w.map((x, i) => wordT(G, x, fb[i])),
    gEnd: G?.t1 ?? 147.34,
  };
}
export type PosterTimes = ReturnType<typeof posterTimes>;
