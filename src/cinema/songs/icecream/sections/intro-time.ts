import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for builder B's sections (intro, v1, outro). Every hit is keyed to
 * an aligned word t0, found by the LINE's text and then the WORD's text
 * (lowercase letters only), never by index or bare timestamp. FB values are the
 * aligned take's own seconds, used only if the aligner ever loses a word.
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
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t0 ?? fb;
}
export function wordEnd(line: Line | undefined, word: string, fb: number, k = 0) {
  if (!line) return fb;
  const ws = line.words.filter((w) => norm(w.text) === norm(word));
  return ws[k]?.t1 ?? fb;
}

/**
 * Onsets of a stutter inside a word gap: rising edges of the vocal envelope
 * between a and b (the take sings "You- you- you don't": the aligner keeps one
 * "You", the other two live in the vocal stem's envelope before "don't").
 */
export function vocalOnsets(ctx: SectionCtx, a: number, b: number, thresh = 0.35): number[] {
  const env = ctx.clock.audio.env;
  if (!env?.vocal) return [];
  const v = env.vocal;
  const out: number[] = [];
  let on = false;
  for (let i = Math.max(1, Math.floor(a * env.fps)); i < Math.min(v.length, Math.ceil(b * env.fps)); i++) {
    if (!on && v[i] > thresh && v[i - 1] <= thresh) {
      out.push(i / env.fps);
      on = true;
    } else if (on && v[i] < thresh * 0.4) on = false;
  }
  return out;
}

// ---------------------------------------------------------------- intro
/** fallbacks (s): the aligned take */
export const FB_INTRO = {
  you: 1.08,
  stutter2: 1.33,
  stutter3: 1.55,
  dont: 1.58,
  get: 2.04,
  what: 2.3,
  you2: 2.52,
  train: 2.7,
  for: 3.22,
  forEnd: 3.76,
  you3: 6.8,
  get2: 7.04,
  ice: 7.66,
  cream: 7.96,
  creamEnd: 8.51,
};

export type IntroTimes = Record<keyof typeof FB_INTRO, number> & {
  /** the three ratchet clicks, one per stutter of "You- you- you" */
  clicks: [number, number, number];
  t0: number;
  t1: number;
};

export function introTimes(ctx: SectionCtx): IntroTimes {
  const L1 = findLine(ctx, 'intro', "You don't get what you train for");
  const L2 = findLine(ctx, 'intro', 'You get ice cream!');
  const F = FB_INTRO;
  const you = wordT(L1, 'you', F.you);
  const dont = wordT(L1, "don't", F.dont);
  // the 2nd and 3rd stutter: vocal onsets after the first "You" ends, before "don't" lands
  const youEnd = wordEnd(L1, 'you', you + 0.18);
  const st = vocalOnsets(ctx, youEnd + 0.02, dont + 0.02, 0.18).filter((x) => x > youEnd);
  const s2 = st[0] ?? F.stutter2;
  const s3 = st[1] ?? Math.min(F.stutter3, dont - 0.03);
  const v1First = ctx.clock.linesIn('v1')[0];
  return {
    you,
    stutter2: s2,
    stutter3: s3,
    dont,
    get: wordT(L1, 'get', F.get),
    what: wordT(L1, 'what', F.what),
    you2: wordT(L1, 'you', F.you2, 1),
    train: wordT(L1, 'train', F.train),
    for: wordT(L1, 'for', F.for),
    forEnd: wordEnd(L1, 'for', F.forEnd),
    you3: wordT(L2, 'you', F.you3),
    get2: wordT(L2, 'get', F.get2),
    ice: wordT(L2, 'ice', F.ice),
    cream: wordT(L2, 'cream', F.cream),
    creamEnd: wordEnd(L2, 'cream', F.creamEnd),
    clicks: [you, s2, s3],
    t0: 0,
    // v1's first line starts after its downbeat, so the intro holds the screen to the bar line
    t1: v1First && v1First.t0 < ctx.clock.range('intro')[1] ? v1First.t0 - 0.12 : ctx.clock.range('intro')[1],
  };
}
