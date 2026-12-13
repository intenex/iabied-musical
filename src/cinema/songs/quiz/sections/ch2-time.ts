import type { SectionCtx } from '../../../song.ts';

/**
 * CHORUS WORD TIMES (builder E: ch2 and the final sing the same chorus).
 * Every hit keys to an aligned word t0, found by the LINE's text and then the
 * WORD's text (lowercase letters only), never by index or a bare timestamp.
 * The FB_* tables hold the aligned take's own seconds, used only if the aligner
 * ever loses a word. screenSpan() follows video.ts sectionAt (the previous
 * section holds until its last line ends + 0.25 s; a sung pickup pulls the
 * next section in 0.12 s before its first word).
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
/**
 * WHY_CUT (sweep 10 round 10): the final hands the screen to the outro (the announcer's booth) this long before the
 * outro's first word ("And"), not PULL_LEAD. The word-timing correction held "(Don't ask why!)" to 171.05, so the final
 * now holds the screen past the score's boundary (170.55) and the cut fell 0.12 s before "And" (171.02): 0.03 s before
 * "why" lets go, so that line (which the kit keeps until its last word ends) stayed on the booth's first frames, and the
 * booth's line faded in under "And". 0.06 s puts the cut after "why" ends and under two frames before "And": the old line
 * has gone by the cut and "And remember, folks:" is whole on the booth's first frame (outro.ts A_WHOLE). Used by
 * video.ts sectionAt and screenSpan alike, so the final's T.t1 and the outro's T.t0 sit on the cut. `&qzwhycut=0` shows
 * main's cut (PULL_LEAD).
 */
export const WHY_CUT = { section: 'outro', lead: 0.06, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzwhycut') !== '0' };
/** the hold-back's lead before section `id`'s first word (PULL_LEAD, or WHY_CUT's for the outro) */
export const holdLead = (id: string) => (WHY_CUT.on && id === WHY_CUT.section ? WHY_CUT.lead : PULL_LEAD);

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
    if (last && myFirst !== undefined && last.t1 > r0) t0 = Math.min(last.t1 + HOLD_TAIL, myFirst - holdLead(id));
    if (myFirst !== undefined && myFirst < r0) t0 = Math.min(t0, myFirst - PULL_LEAD);
  }
  let t1 = r1;
  const next = secs[i + 1];
  if (next) {
    const nf = c.linesIn(next.id)[0];
    const nFirst = nf?.words[0]?.t0 ?? nf?.t0;
    const myLast = mine[mine.length - 1];
    if (nFirst !== undefined && nFirst < r1) t1 = nFirst - PULL_LEAD;
    else if (myLast && myLast.t1 > r1 && nFirst !== undefined) t1 = Math.min(myLast.t1 + HOLD_TAIL, nFirst - holdLead(next.id));
  } else {
    t1 = Math.max(r1, c.audio?.duration ?? r1);
  }
  return [t0, t1];
}

/** the chorus's lines, exactly as the score sings them (score.ts `chorus()`) */
export const CHORUS_LINES = {
  hook: 'Could a superintelligence do that?',
  doThat: '(Do that!)',
  ding: '(Ding ding!)',
  laws: "If the laws of physics let it, and it's smart enough to try",
  couldIt: 'Could it?',
  yes: '(Yes!)',
  wouldIt: 'Would it?',
  dontAsk: "(Don't ask why!)",
} as const;

/** every chorus hit, in seconds (a superset of builder A's qz-chorus ChorusTimes, so it feeds chorusState directly) */
export interface ChorusFB {
  /** hook 1 "Could a superintelligence do that?" */
  could1: number;
  a1: number;
  super1: number;
  do1: number;
  that1: number;
  that1End: number;
  /** "(Do that!)" */
  doThat: number;
  doThatEnd: number;
  /** hook 2 */
  could2: number;
  a2: number;
  super2: number;
  do2: number;
  that2: number;
  that2End: number;
  /** "(Ding ding!)" */
  ding: number;
  ding2: number;
  dingEnd: number;
  /** "If the laws of physics let it, and it's smart enough to try" */
  if: number;
  physics: number;
  and: number;
  smart: number;
  try: number;
  tryEnd: number;
  /** "Could it?" "(Yes!)" "Would it?" "(Don't ask why!)" */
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
export type ChorusTimes = ChorusFB & { t0: number; t1: number };

/** chorus 2 (the aligned take, used only if a word goes missing) */
export const FB_CH2: ChorusFB = {
  could1: 75.19, a1: 75.47, super1: 75.57, do1: 76.77, that1: 76.89, that1End: 77.09,
  doThat: 77.23, doThatEnd: 77.65,
  could2: 77.86, a2: 78.1, super2: 78.2, do2: 79.38, that2: 79.51, that2End: 79.64,
  ding: 79.87, ding2: 80.23, dingEnd: 80.6,
  if: 80.54, physics: 81.12, and: 81.86, smart: 82.1, try: 82.76, tryEnd: 83.06,
  couldIt: 83.44, couldItEnd: 84.19, yes: 83.78, yesEnd: 84.29,
  wouldIt: 84.18, wouldItEnd: 84.58,
  dont: 84.87, ask: 85.17, why: 85.43, whyEnd: 85.77,
};

/** the chorus's word times for section `id` */
export function chorusTimes(ctx: SectionCtx, id: string, F: ChorusFB): ChorusTimes {
  const L = CHORUS_LINES;
  const h1 = findLine(ctx, id, L.hook, 0);
  const h2 = findLine(ctx, id, L.hook, 1);
  const dt = findLine(ctx, id, L.doThat);
  const dg = findLine(ctx, id, L.ding);
  const lw = findLine(ctx, id, L.laws);
  const ci = findLine(ctx, id, L.couldIt);
  const ys = findLine(ctx, id, L.yes);
  const wi = findLine(ctx, id, L.wouldIt);
  const da = findLine(ctx, id, L.dontAsk);
  const [t0, t1] = screenSpan(ctx, id);
  return {
    t0,
    t1,
    could1: wordT(h1, 'Could', F.could1),
    a1: wordT(h1, 'a', F.a1),
    super1: wordT(h1, 'superintelligence', F.super1),
    do1: wordT(h1, 'do', F.do1),
    that1: wordT(h1, 'that', F.that1),
    that1End: wordEnd(h1, 'that', F.that1End),
    doThat: wordT(dt, 'Do', F.doThat),
    doThatEnd: wordEnd(dt, 'that', F.doThatEnd),
    could2: wordT(h2, 'Could', F.could2),
    a2: wordT(h2, 'a', F.a2),
    super2: wordT(h2, 'superintelligence', F.super2),
    do2: wordT(h2, 'do', F.do2),
    that2: wordT(h2, 'that', F.that2),
    that2End: wordEnd(h2, 'that', F.that2End),
    ding: wordT(dg, 'Ding', F.ding, 0),
    ding2: wordT(dg, 'ding', F.ding2, 1),
    dingEnd: wordEnd(dg, 'ding', F.dingEnd, 1),
    if: wordT(lw, 'If', F.if),
    physics: wordT(lw, 'physics', F.physics),
    and: wordT(lw, 'and', F.and),
    smart: wordT(lw, 'smart', F.smart),
    try: wordT(lw, 'try', F.try),
    tryEnd: wordEnd(lw, 'try', F.tryEnd),
    couldIt: wordT(ci, 'Could', F.couldIt),
    couldItEnd: wordEnd(ci, 'it', F.couldItEnd),
    yes: wordT(ys, 'Yes', F.yes),
    yesEnd: wordEnd(ys, 'Yes', F.yesEnd),
    wouldIt: wordT(wi, 'Would', F.wouldIt),
    wouldItEnd: wordEnd(wi, 'it', F.wouldItEnd),
    dont: wordT(da, 'Dont', F.dont),
    ask: wordT(da, 'ask', F.ask),
    why: wordT(da, 'why', F.why),
    whyEnd: wordEnd(da, 'why', F.whyEnd),
  };
}

export const ch2Times = (ctx: SectionCtx) => chorusTimes(ctx, 'ch2', FB_CH2);
