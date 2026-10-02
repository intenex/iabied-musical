import type { SectionCtx } from '../song.ts';
import type { StudioState } from './qz-studio.ts';
import type { ToteBoard } from './qz-board.ts';
import { CHORUS_WORDS } from '../songs/quiz/copy.ts';

/**
 * THE CHORUS KIT (No. 09, builder A; ch1 here, ch2 and the final chorus by
 * builder E): the hook's choreography on STUDIO NINE, driven by the caller's
 * word times, so every chorus lands on its own singing.
 *
 *   - the LOGO lights word by word with the hook: COULD · A · SUPERINTELLIGENCE · DO · THAT? (each word
 *     bangs on with its sung word, both times the line comes round);
 *   - "(Do that!)": the backing singers punch the air behind their scrim;
 *   - "(Ding ding!)": the tote board's gold DING lamps flash twice with the bell;
 *   - "If the laws of physics let it, and it's smart enough to try": the tote board flips its two
 *     condition rows, PHYSICS ALLOWS IT? (✓ on "physics") and SMART ENOUGH? (✓ on "smart");
 *   - "Could it? (Yes!)": the YES sign flares white-hot, the audience throws its hands up;
 *   - "Would it?": the WOULD IT? panel flips over on its axle to NOT TONIGHT'S QUESTION and stays.
 *
 * ---------------------------------------------------------------- API
 *   import { chorusTimes, chorusProgram, chorusState } from '../../../heroes/qz-chorus.ts';
 *   const T = chorusTimes(ctx, 'ch2');          // every word time, found by lyric TEXT in that section
 *                                               //   (or build a ChorusTimes object yourself)
 *   chorusProgram(studio.board, T, words?)      // setup(): compiles the tote rows (headline, the two
 *                                               //   conditions and their ✓ lamps); words default to copy.ts
 *                                               //   CHORUS_WORDS. Call before board.compile() if you add
 *                                               //   rows of your own; it calls compile() itself otherwise
 *   const c = chorusState(T, t, o?)             // update(): a Partial<StudioState> to spread into
 *   studio.update(cin, { t, ...beat, ...c, lights: {...}, ... })
 *     o.base   logo word level between hits (0.3)
 *     o.after  how long the WOULD IT? panel stays turned after the chorus (Infinity)
 *   c also carries `cue`: { doThat, ding, yes, would, physics, smart } impulses 0..1 (camera kicks)
 *   CHORUS_FB: fallback seconds (ch1's aligned take) used only if a word goes missing.
 */

export interface ChorusTimes {
  could1: number;
  a1: number;
  super1: number;
  do1: number;
  that1: number;
  that1End: number;
  doThat: number;
  doThatEnd: number;
  could2: number;
  a2: number;
  super2: number;
  do2: number;
  that2: number;
  that2End: number;
  ding: number;
  ding2: number;
  dingEnd: number;
  if: number;
  physics: number;
  and: number;
  smart: number;
  try: number;
  tryEnd: number;
  couldIt: number;
  couldItEnd: number;
  yes: number;
  yesEnd: number;
  wouldIt: number;
  wouldItEnd: number;
  dont: number;
  ask: number;
  why: number;
  whyEnd: number;
}

/** ch1's aligned times (public/timing/could-a-superintelligence-do-that.json): fallbacks only */
export const CHORUS_FB: ChorusTimes = {
  could1: 21.12,
  a1: 21.4,
  super1: 21.5,
  do1: 22.7,
  that1: 22.82,
  that1End: 23.06,
  doThat: 23.16,
  doThatEnd: 23.66,
  could2: 23.82,
  a2: 24.08,
  super2: 24.18,
  do2: 25.36,
  that2: 25.5,
  that2End: 25.72,
  ding: 25.82,
  ding2: 26.18,
  dingEnd: 26.56,
  if: 26.56,
  physics: 27.2,
  and: 27.94,
  smart: 28.24,
  try: 28.88,
  tryEnd: 29.18,
  couldIt: 29.54,
  couldItEnd: 30.31,
  yes: 29.92,
  yesEnd: 30.58,
  wouldIt: 30.22,
  wouldItEnd: 30.58,
  dont: 30.9,
  ask: 31.2,
  why: 31.46,
  whyEnd: 31.92,
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
interface Line {
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** every chorus word time in section `id`, found by the lines' text (offset fallbacks from ch1 if missing) */
export function chorusTimes(ctx: SectionCtx, id: string): ChorusTimes {
  const lines = ctx.clock.linesIn(id) as unknown as Line[];
  const find = (text: string, nth = 0) => lines.filter((l) => norm(l.text) === norm(text))[nth];
  const hook1 = find('Could a superintelligence do that?', 0);
  const hook2 = find('Could a superintelligence do that?', 1);
  const doThat = find('(Do that!)');
  const ding = find('(Ding ding!)');
  const cond = find("If the laws of physics let it, and it's smart enough to try");
  const couldIt = find('Could it?');
  const yes = find('(Yes!)');
  const wouldIt = find('Would it?');
  const why = find("(Don't ask why!)");
  // a missing line keeps ch1's spacing relative to the first hook
  const shift = hook1 ? hook1.words[0].t0 - CHORUS_FB.could1 : 0;
  const F = (k: keyof ChorusTimes) => CHORUS_FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof ChorusTimes, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t0 ?? F(k);
  const we = (l: Line | undefined, word: string, k: keyof ChorusTimes, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t1 ?? F(k);
  return {
    could1: w(hook1, 'could', 'could1'),
    a1: w(hook1, 'a', 'a1'),
    super1: w(hook1, 'superintelligence', 'super1'),
    do1: w(hook1, 'do', 'do1'),
    that1: w(hook1, 'that?', 'that1'),
    that1End: we(hook1, 'that?', 'that1End'),
    doThat: w(doThat, '(do', 'doThat'),
    doThatEnd: we(doThat, 'that!)', 'doThatEnd'),
    could2: w(hook2, 'could', 'could2'),
    a2: w(hook2, 'a', 'a2'),
    super2: w(hook2, 'superintelligence', 'super2'),
    do2: w(hook2, 'do', 'do2'),
    that2: w(hook2, 'that?', 'that2'),
    that2End: we(hook2, 'that?', 'that2End'),
    ding: w(ding, '(ding', 'ding'),
    ding2: w(ding, 'ding!)', 'ding2'),
    dingEnd: we(ding, 'ding!)', 'dingEnd'),
    if: w(cond, 'if', 'if'),
    physics: w(cond, 'physics', 'physics'),
    and: w(cond, 'and', 'and'),
    smart: w(cond, 'smart', 'smart'),
    try: w(cond, 'try', 'try'),
    tryEnd: we(cond, 'try', 'tryEnd'),
    couldIt: w(couldIt, 'could', 'couldIt'),
    couldItEnd: we(couldIt, 'it?', 'couldItEnd'),
    yes: w(yes, '(yes!)', 'yes'),
    yesEnd: we(yes, '(yes!)', 'yesEnd'),
    wouldIt: w(wouldIt, 'would', 'wouldIt'),
    wouldItEnd: we(wouldIt, 'it?', 'wouldItEnd'),
    dont: w(why, "(don't", 'dont'),
    ask: w(why, 'ask', 'ask'),
    why: w(why, 'why!)', 'why'),
    whyEnd: we(why, 'why!)', 'whyEnd'),
  };
}

/** compile the tote board for a chorus: the headline and the two condition rows with their ✓ lamps */
export function chorusProgram(board: ToteBoard, T: ChorusTimes, words: Partial<typeof CHORUS_WORDS> = {}, o: { compile?: boolean } = {}) {
  const W = { ...CHORUS_WORDS, ...words };
  board.land(0, T.if - 0.05, W.head);
  board.land(1, T.if + 0.25, W.physics);
  board.lamp(1, T.physics, 'yes');
  board.land(2, T.and - 0.12, W.smart);
  board.lamp(2, T.smart, 'yes');
  if (o.compile !== false) board.compile();
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hit = (t: number, t0: number, tau: number) => (t < t0 ? 0 : Math.exp(-(t - t0) / tau));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
/** 0 → 1 over [a, b] with a little overshoot (a heavy panel slamming over on its axle) */
const flip = (t: number, a: number, b: number) => {
  if (t <= a) return 0;
  const u = clamp01((t - a) / (b - a));
  const e = 1 - Math.pow(1 - u, 3);
  const settle = t > b ? Math.exp(-(t - b) / 0.12) * Math.sin((t - b) * 38) * 0.05 : 0;
  return e + settle;
};

export interface ChorusCue {
  doThat: number;
  ding: number;
  yes: number;
  would: number;
  physics: number;
  smart: number;
}

/** the chorus's studio state at t (spread into studio.update) */
export function chorusState(T: ChorusTimes, t: number, o: { base?: number; after?: number } = {}): Partial<StudioState> & { cue: ChorusCue } {
  const base = o.base ?? 0.3;
  // ---- the logo, word by word, both times round (dimming back between the lines)
  const lineWords = (c: number, a: number, s: number, d: number, th: number) => [c, a, s, d, th];
  const L1 = lineWords(T.could1, T.a1, T.super1, T.do1, T.that1);
  const L2 = lineWords(T.could2, T.a2, T.super2, T.do2, T.that2);
  const words = [0, 0, 0, 0, 0].map((_, i) => {
    const on1 = t >= L1[i] ? 1 : 0;
    const dim = t >= T.could2 - 0.12 && t < L2[i] ? 1 : 0;
    const on = t >= T.could1 - 0.001 ? (dim ? 0 : on1 || t >= L2[i] ? 1 : 0) : 0;
    const pop = hit(t, L1[i], 0.18) + hit(t, L2[i], 0.18);
    return Math.min(1.6, base + (1 - base) * on + 0.6 * pop);
  });
  const flare = 0.6 * hit(t, T.that2, 0.25) + 0.3 * hit(t, T.couldIt, 0.3);
  // ---- singers, ding, yes, would
  const punch = smooth((t - (T.doThat - 0.12)) / 0.12) * (1 - smooth((t - (T.doThatEnd + 0.25)) / 0.35));
  const ding = Math.max(hit(t, T.ding, 0.12), hit(t, T.ding2, 0.12)) * (t < T.dingEnd + 1.2 ? 1 : 0);
  const yesFlare = hit(t, T.yes, 0.45) * (t >= T.yes ? 1 : 0);
  const hands = smooth((t - (T.yes - 0.08)) / 0.25) * (1 - smooth((t - (T.yesEnd + 0.7)) / 0.6));
  const would = t < T.wouldIt ? 0 : t < T.wouldIt + (o.after ?? Infinity) ? flip(t, T.wouldIt, T.wouldIt + 0.42) : 0;
  return {
    logo: { words, flare },
    board: { ding, would: Math.max(0, would) },
    signs: { yes: 1, yesFlare },
    singers: { punch },
    audience: { hands },
    cue: {
      doThat: hit(t, T.doThat, 0.15),
      ding,
      yes: yesFlare,
      would: hit(t, T.wouldIt + 0.42, 0.12),
      physics: hit(t, T.physics, 0.15),
      smart: hit(t, T.smart, 0.15),
    },
  };
}
