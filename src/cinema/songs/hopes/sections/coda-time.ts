import type { SectionCtx } from '../../../song.ts';

/**
 * FINAL + CODA word times (builder E). Every hit is keyed to an aligned word t0,
 * found by the LINE's text and then the WORD's text (lowercase letters only),
 * never by index or bare timestamp. FB_* hold the aligned take's own seconds,
 * used only if the aligner ever loses a word.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

export function findLine(ctx: SectionCtx, id: string, text: string, nth = 0): Line | undefined {
  const n = norm(text);
  return ctx.clock.linesIn(id).filter((l) => norm(l.text) === n)[nth] as Line | undefined;
}
/** t0 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordT(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t0 ?? fb;
}
/** t1 of the k-th occurrence of `word` in the line (fallback fb) */
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  return line.words.filter((w) => norm(w.text) === norm(word))[k]?.t1 ?? fb;
}

/** the coda's lines, exactly as the score sings them */
export const CODA_LINES = {
  death: 'But would it at least be a meaningful death?',
  smarter: 'To be replaced by something smarter?',
  laugh: 'Will it laugh at a joke? Will it gasp at the stars?',
  love: "Will it love a single soul the way you loved the ones who're yours?",
  could: 'It could, if someone built that in. But no one knows how. So far.',
  story: "It won't carry on our story. It won't know what we were.",
  so: 'So. A meaningful death?',
  no: 'NO!',
} as const;

/** fallbacks (s): the aligned take */
export const FB_CODA = {
  but: 147.72,
  meaningful: 148.82,
  death: 149.36,
  deathEnd: 149.64,
  to: 150.6,
  replaced: 150.84,
  something: 151.66,
  smarter: 152.08,
  smarterEnd: 152.52,
  will: 153.98,
  laugh: 154.34,
  joke: 154.9,
  jokeEnd: 155.28,
  will2: 156.12,
  gasp: 156.46,
  stars: 157.2,
  starsEnd: 157.8,
  will3: 158.6,
  love: 158.98,
  soul: 159.86,
  way: 160.36,
  loved: 160.82,
  ones: 161.36,
  yours: 161.96,
  yoursEnd: 162.53,
  it: 162.9,
  could: 163.04,
  if: 163.88,
  built: 164.4,
  in: 164.84,
  but2: 165.24,
  no: 165.5,
  knows: 165.94,
  how: 166.32,
  so: 166.6,
  far: 166.94,
  farEnd: 167.73,
  it2: 169.42,
  carry: 169.86,
  story: 170.84,
  storyEnd: 171.53,
  it3: 173.26,
  know: 173.76,
  what: 174.28,
  we: 175.44,
  were: 176.5,
  wereEnd: 177.44,
  so2: 178.14,
  meaningful2: 178.44,
  death2: 179.06,
  death2End: 179.44,
  NO: 181.66,
  NOEnd: 182.27,
};

export type CodaTimes = Record<keyof typeof FB_CODA, number> & {
  /** the section on screen: from the coda's bar line (after the final chorus's button) to the end */
  t0: number;
  t1: number;
};

export function codaTimes(ctx: SectionCtx): CodaTimes {
  const F = FB_CODA;
  const L = (k: keyof typeof CODA_LINES) => findLine(ctx, 'coda', CODA_LINES[k]);
  const d = L('death');
  const s = L('smarter');
  const la = L('laugh');
  const lo = L('love');
  const c = L('could');
  const st = L('story');
  const so = L('so');
  const no = L('no');
  const [r0, r1] = ctx.clock.range('coda');
  return {
    t0: r0,
    t1: Math.max(r1, F.NOEnd + 1.7),
    but: wordT(d, 'But', F.but),
    meaningful: wordT(d, 'meaningful', F.meaningful),
    death: wordT(d, 'death', F.death),
    deathEnd: wordEnd(d, 'death', F.deathEnd),
    to: wordT(s, 'To', F.to),
    replaced: wordT(s, 'replaced', F.replaced),
    something: wordT(s, 'something', F.something),
    smarter: wordT(s, 'smarter', F.smarter),
    smarterEnd: wordEnd(s, 'smarter', F.smarterEnd),
    will: wordT(la, 'Will', F.will),
    laugh: wordT(la, 'laugh', F.laugh),
    joke: wordT(la, 'joke', F.joke),
    jokeEnd: wordEnd(la, 'joke', F.jokeEnd),
    will2: wordT(la, 'Will', F.will2, 1),
    gasp: wordT(la, 'gasp', F.gasp),
    stars: wordT(la, 'stars', F.stars),
    starsEnd: wordEnd(la, 'stars', F.starsEnd),
    will3: wordT(lo, 'Will', F.will3),
    love: wordT(lo, 'love', F.love),
    soul: wordT(lo, 'soul', F.soul),
    way: wordT(lo, 'way', F.way),
    loved: wordT(lo, 'loved', F.loved),
    ones: wordT(lo, 'ones', F.ones),
    yours: wordT(lo, 'yours', F.yours),
    yoursEnd: wordEnd(lo, 'yours', F.yoursEnd),
    it: wordT(c, 'It', F.it),
    could: wordT(c, 'could', F.could),
    if: wordT(c, 'if', F.if),
    built: wordT(c, 'built', F.built),
    in: wordT(c, 'in', F.in),
    but2: wordT(c, 'But', F.but2),
    no: wordT(c, 'no', F.no),
    knows: wordT(c, 'knows', F.knows),
    how: wordT(c, 'how', F.how),
    so: wordT(c, 'So', F.so),
    far: wordT(c, 'far', F.far),
    farEnd: wordEnd(c, 'far', F.farEnd),
    it2: wordT(st, 'It', F.it2),
    carry: wordT(st, 'carry', F.carry),
    story: wordT(st, 'story', F.story),
    storyEnd: wordEnd(st, 'story', F.storyEnd),
    it3: wordT(st, 'It', F.it3, 1),
    know: wordT(st, 'know', F.know),
    what: wordT(st, 'what', F.what),
    we: wordT(st, 'we', F.we),
    were: wordT(st, 'were', F.were),
    wereEnd: wordEnd(st, 'were', F.wereEnd),
    so2: wordT(so, 'So', F.so2),
    meaningful2: wordT(so, 'meaningful', F.meaningful2),
    death2: wordT(so, 'death', F.death2),
    death2End: wordEnd(so, 'death', F.death2End),
    NO: wordT(no, 'NO', F.NO),
    NOEnd: wordEnd(no, 'NO', F.NOEnd),
  };
}
