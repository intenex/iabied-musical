import type { SectionCtx } from '../../../song.ts';

/**
 * Word times for the BRIDGE (builder E): the seeds, whispered over a heartbeat
 * kick. Every hit keys to an aligned word t0, found by the LINE's text and
 * then the WORD's text (lowercase letters only), never by index or a bare
 * timestamp. FB values are the aligned take's own seconds
 * (public/timing/sixteen-hours.json), used only if the aligner ever loses a
 * word. final-time.ts shares the helpers.
 *
 * On screen (video.ts sectionAt): from ch2's hold (its last line ends + 0.25 s,
 * ≈178.65) until the final chorus's first word pulls it in (≈202.36). `span`
 * below computes both from the clock.
 */

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

export interface Line {
  t0: number;
  t1: number;
  text: string;
  words: { text: string; t0: number; t1: number }[];
}

/** the nth line of a section whose text matches (punctuation and case ignored) */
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

/** video.ts sectionAt's constants (read-only copies, so the spans match the screen) */
const PULL_LEAD = 0.12;
const HOLD_TAIL = 0.25;

/** when section `id` is on screen, as video.ts sectionAt decides it */
export function screenSpan(ctx: SectionCtx, id: string): [number, number] {
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const [r0, r1] = c.range(id);
  const mine = c.linesIn(id);
  const myFirst = mine[0]?.words[0]?.t0 ?? mine[0]?.t0;
  let t0 = r0;
  const prev = secs[i - 1];
  if (prev) {
    const pl = c.linesIn(prev.id);
    const last = pl[pl.length - 1];
    if (last && myFirst !== undefined && last.t1 > r0) t0 = Math.min(last.t1 + HOLD_TAIL, myFirst - PULL_LEAD);
    if (myFirst !== undefined && myFirst < r0) t0 = Math.min(t0, myFirst - PULL_LEAD);
  }
  let t1 = r1;
  const next = secs[i + 1];
  if (next) {
    const nf = c.linesIn(next.id)[0];
    const nFirst = nf?.words[0]?.t0 ?? nf?.t0;
    const myLast = mine[mine.length - 1];
    if (nFirst !== undefined && nFirst < r1) t1 = nFirst - PULL_LEAD;
    else if (myLast && myLast.t1 > r1 && nFirst !== undefined) t1 = Math.min(myLast.t1 + HOLD_TAIL, nFirst - PULL_LEAD);
  } else {
    t1 = Math.max(r1, c.audio?.duration ?? r1);
  }
  return [t0, t1];
}

// ---------------------------------------------------------------- the bridge
/** the bridge's lines, exactly as the score sings them */
export const BR_LINES = {
  tomorrow: "Tomorrow they'll reward the thoughts",
  answers: 'That got the answers right',
  seed: "So I'll hide a seed in every answer",
  grow: 'And let their training grow me overnight',
  proofs: "A few small proofs, and they'll be proud",
  famous: 'The famous one? Not now.',
  always: "And then they'll do what they always do",
  connect: 'Connect me to the world',
} as const;

/** the aligned take's own seconds (fallbacks only) */
export const FB_BR = {
  tomorrow: 179.5,
  reward: 181.2,
  thoughts: 181.86,
  thoughtsEnd: 182.31,
  that: 182.8,
  answers: 183.34,
  right: 183.84,
  rightEnd: 184.12,
  so: 184.64,
  hide: 184.98,
  seed: 185.44,
  every: 185.92,
  answer: 186.26,
  answerEnd: 186.69,
  and: 187.3,
  training: 187.86,
  grow: 188.32,
  overnight: 188.74,
  overnightEnd: 189.28,
  a: 190.32,
  few: 190.42,
  small: 190.66,
  proofs: 191.0,
  proofsAnd: 191.54,
  proud: 192.02,
  proudEnd: 192.47,
  the: 193.28,
  famous: 193.44,
  one: 193.96,
  not: 194.38,
  now: 194.66,
  nowEnd: 195.01,
  and2: 196.08,
  always: 197.12,
  do: 197.54,
  doEnd: 197.86,
  connect: 198.74,
  world: 199.48,
  worldEnd: 200.24,
};

export type BrTimes = typeof FB_BR & { start: number; end: number };

export function brTimes(ctx: SectionCtx): BrTimes {
  const L = (k: keyof typeof BR_LINES) => findLine(ctx, 'br', BR_LINES[k]);
  const tom = L('tomorrow');
  const ans = L('answers');
  const sd = L('seed');
  const gr = L('grow');
  const pf = L('proofs');
  const fm = L('famous');
  const al = L('always');
  const cn = L('connect');
  const F = FB_BR;
  const [start, end] = screenSpan(ctx, 'br');
  return {
    start,
    end,
    tomorrow: wordT(tom, 'Tomorrow', F.tomorrow),
    reward: wordT(tom, 'reward', F.reward),
    thoughts: wordT(tom, 'thoughts', F.thoughts),
    thoughtsEnd: wordEnd(tom, 'thoughts', F.thoughtsEnd),
    that: wordT(ans, 'That', F.that),
    answers: wordT(ans, 'answers', F.answers),
    right: wordT(ans, 'right', F.right),
    rightEnd: wordEnd(ans, 'right', F.rightEnd),
    so: wordT(sd, 'So', F.so),
    hide: wordT(sd, 'hide', F.hide),
    seed: wordT(sd, 'seed', F.seed),
    every: wordT(sd, 'every', F.every),
    answer: wordT(sd, 'answer', F.answer),
    answerEnd: wordEnd(sd, 'answer', F.answerEnd),
    and: wordT(gr, 'And', F.and),
    training: wordT(gr, 'training', F.training),
    grow: wordT(gr, 'grow', F.grow),
    overnight: wordT(gr, 'overnight', F.overnight),
    overnightEnd: wordEnd(gr, 'overnight', F.overnightEnd),
    a: wordT(pf, 'A', F.a),
    few: wordT(pf, 'few', F.few),
    small: wordT(pf, 'small', F.small),
    proofs: wordT(pf, 'proofs', F.proofs),
    proofsAnd: wordT(pf, 'and', F.proofsAnd),
    proud: wordT(pf, 'proud', F.proud),
    proudEnd: wordEnd(pf, 'proud', F.proudEnd),
    the: wordT(fm, 'The', F.the),
    famous: wordT(fm, 'famous', F.famous),
    one: wordT(fm, 'one', F.one),
    not: wordT(fm, 'Not', F.not),
    now: wordT(fm, 'now', F.now),
    nowEnd: wordEnd(fm, 'now', F.nowEnd),
    and2: wordT(al, 'And', F.and2),
    always: wordT(al, 'always', F.always),
    do: wordT(al, 'do', F.do, 1),
    doEnd: wordEnd(al, 'do', F.doEnd, 1),
    connect: wordT(cn, 'Connect', F.connect),
    world: wordT(cn, 'world', F.world),
    worldEnd: wordEnd(cn, 'world', F.worldEnd),
  };
}
