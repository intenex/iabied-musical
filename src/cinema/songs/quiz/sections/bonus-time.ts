import type { SectionCtx } from '../../../song.ts';

/**
 * BONUS ROUND word times (builder D). Every hit is keyed to an aligned word
 * t0, found by the LINE's text and then the WORD's text (letters only, case
 * folded), never by index or a bare timestamp. FB_* are the aligned take's own
 * seconds (public/timing/could-a-superintelligence-do-that.json), used only if
 * the aligner ever loses a word. br1-time.ts and br2-time.ts reuse these
 * helpers.
 *
 * The two buzzers and the ding are sound effects, not sung words: each is
 * keyed to the first kick onset the take's analysis found just after the
 * skeptic's word ends (kickAfter), with the word's end as the fallback.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of section `id` whose text matches (punctuation and case ignored) */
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
/** the first kick onset in [t - 0.05, t + win] (a sound effect that follows a word), else t + lag */
export function kickAfter(ctx: SectionCtx, t: number, win = 0.4, lag = 0.1) {
  const ks = (ctx.clock.audio as unknown as { kick?: number[] }).kick ?? [];
  const k = ks.find((x) => x >= t - 0.05 && x <= t + win);
  return k ?? t + lag;
}

/** the bonus round's lines exactly as the score sings them */
export const BONUS_LINES = {
  bonus: 'Bonus round!',
  tree: "A tree grows from a seed, so where'd the tons of wood come from?",
  soil: 'The soil!',
  sunlight: 'The sunlight!',
  air: "It's the air!",
  spins: 'It spins the air to wood, a factory run on sun!',
} as const;

export const FB_BONUS = {
  bonus: 106.36,
  round: 107.04,
  roundEnd: 107.6,
  a: 108.42,
  tree: 108.52,
  grows: 108.86,
  seed: 109.6,
  seedEnd: 110.06,
  so: 110.8,
  tons: 111.32,
  wood: 111.86,
  come: 112.12,
  fromEnd: 112.62,
  the1: 112.78,
  soil: 113.0,
  soilEnd: 113.38,
  the2: 113.62,
  sunlight: 113.92,
  sunlightEnd: 114.4,
  its: 114.5,
  air: 114.96,
  airEnd: 115.37,
  it: 115.94,
  spins: 116.12,
  air2: 116.72,
  wood2: 117.16,
  wood2End: 117.46,
  a2: 118.18,
  factory: 118.38,
  run: 119.02,
  on: 119.42,
  sun: 120.08,
  sunEnd: 120.36,
};

export type BonusTimes = Record<keyof typeof FB_BONUS, number> & {
  t0: number;
  t1: number;
  /** the buzzer after "The soil!" and after "The sunlight!", the ding after "It's the air!" */
  buzz1: number;
  buzz2: number;
  ding: number;
};

export function bonusTimes(ctx: SectionCtx): BonusTimes {
  const F = FB_BONUS;
  const a = findLine(ctx, 'bonus', BONUS_LINES.bonus);
  const b = findLine(ctx, 'bonus', BONUS_LINES.tree);
  const c = findLine(ctx, 'bonus', BONUS_LINES.soil);
  const d = findLine(ctx, 'bonus', BONUS_LINES.sunlight);
  const e = findLine(ctx, 'bonus', BONUS_LINES.air);
  const f = findLine(ctx, 'bonus', BONUS_LINES.spins);
  const [t0, t1] = ctx.clock.range('bonus');
  const T = {
    t0,
    t1,
    bonus: wordT(a, 'Bonus', F.bonus),
    round: wordT(a, 'round', F.round),
    roundEnd: wordEnd(a, 'round', F.roundEnd),
    a: wordT(b, 'A', F.a),
    tree: wordT(b, 'tree', F.tree),
    grows: wordT(b, 'grows', F.grows),
    seed: wordT(b, 'seed', F.seed),
    seedEnd: wordEnd(b, 'seed', F.seedEnd),
    so: wordT(b, 'so', F.so),
    tons: wordT(b, 'tons', F.tons),
    wood: wordT(b, 'wood', F.wood),
    come: wordT(b, 'come', F.come),
    fromEnd: wordEnd(b, 'from', F.fromEnd),
    the1: wordT(c, 'The', F.the1),
    soil: wordT(c, 'soil', F.soil),
    soilEnd: wordEnd(c, 'soil', F.soilEnd),
    the2: wordT(d, 'The', F.the2),
    sunlight: wordT(d, 'sunlight', F.sunlight),
    sunlightEnd: wordEnd(d, 'sunlight', F.sunlightEnd),
    its: wordT(e, "It's", F.its),
    air: wordT(e, 'air', F.air),
    airEnd: wordEnd(e, 'air', F.airEnd),
    it: wordT(f, 'It', F.it),
    spins: wordT(f, 'spins', F.spins),
    air2: wordT(f, 'air', F.air2),
    wood2: wordT(f, 'wood', F.wood2),
    wood2End: wordEnd(f, 'wood', F.wood2End),
    a2: wordT(f, 'a', F.a2),
    factory: wordT(f, 'factory', F.factory),
    run: wordT(f, 'run', F.run),
    on: wordT(f, 'on', F.on),
    sun: wordT(f, 'sun', F.sun),
    sunEnd: wordEnd(f, 'sun', F.sunEnd),
  };
  return {
    ...T,
    buzz1: kickAfter(ctx, T.soilEnd),
    buzz2: kickAfter(ctx, T.sunlightEnd),
    // the ding lands as the band comes back in, just after "air!" (115.2 in take 1)
    ding: kickAfter(ctx, T.air, 0.45, 0.25),
  };
}
