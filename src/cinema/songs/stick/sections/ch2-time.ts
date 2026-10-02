import type { SectionCtx } from '../../../song.ts';

/**
 * CHORUS WORD TIMES (builder D: ch2 and the final sing the same chorus).
 * Every hit keys to an aligned word t0, found by the LINE's text and then the
 * WORD's text (lowercase letters only), never by index or a bare timestamp.
 * The FB_* tables hold the aligned take's own seconds, used only if the aligner
 * ever loses a word. The screen span (t0..t1) follows video.ts sectionAt (the
 * previous section holds until its last line ends + 0.25 s; a sung pickup
 * pulls the next section in 0.12 s before its first word).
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
    // a pickup pulls this section in before its bar line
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

/** the chorus's lines, exactly as the score sings them (score.ts `chorus()`) */
export const CHORUS_LINES = {
  point: 'Point a stick',
  fall: '(and you fall)',
  gone: "(and you're gone)",
  allowedLine: "You didn't know it was allowed",
  gameLine: "You didn't know the game was on",
  how: 'How was that allowed?',
  dodgeLine: "You can't dodge what you don't understand",
} as const;

/** the chorus's word times; the same keys for ch2 and the final */
export interface ChorusFB {
  point1: number;
  stick1: number;
  and1: number;
  fall: number;
  fallEnd: number;
  point2: number;
  stick2: number;
  and2: number;
  gone: number;
  goneEnd: number;
  you1: number;
  know1: number;
  allowed1: number;
  allowed1End: number;
  you2: number;
  game: number;
  on: number;
  onEnd: number;
  how1: number;
  was1: number;
  that1: number;
  allowedQ1: number;
  allowedQ1End: number;
  how2: number;
  was2: number;
  that2: number;
  allowedQ2: number;
  allowedQ2End: number;
  you3: number;
  cant: number;
  dodge: number;
  what: number;
  dont: number;
  understand: number;
  understandEnd: number;
  how3: number;
  was3: number;
  that3: number;
  allowedQ3: number;
  allowedQ3End: number;
}

/** the aligned take (public/timing/point-a-stick.json), chorus 2 */
export const FB_CH2: ChorusFB = {
  point1: 134.98, stick1: 135.32, and1: 136.16, fall: 136.58, fallEnd: 137.07,
  point2: 137.6, stick2: 137.92, and2: 138.78, gone: 139.24, goneEnd: 139.73,
  you1: 140.08, know1: 140.54, allowed1: 141.12, allowed1End: 142.1,
  you2: 142.7, game: 143.48, on: 143.9, onEnd: 144.2,
  how1: 144.18, was1: 144.32, that1: 144.48, allowedQ1: 144.86, allowedQ1End: 145.47,
  how2: 145.78, was2: 146.76, that2: 147.08, allowedQ2: 147.5, allowedQ2End: 149.22,
  you3: 149.68, cant: 149.86, dodge: 150.4, what: 150.9, dont: 151.64, understand: 152.4, understandEnd: 154.12,
  how3: 154.62, was3: 154.76, that3: 154.92, allowedQ3: 155.3, allowedQ3End: 155.94,
};

export type ChorusTimes = ChorusFB & {
  /** the section on screen (video.ts sectionAt) */
  t0: number;
  t1: number;
};

export function chorusTimes(ctx: SectionCtx, id: string, F: ChorusFB): ChorusTimes {
  const L = CHORUS_LINES;
  const p1 = findLine(ctx, id, L.point, 0);
  const p2 = findLine(ctx, id, L.point, 1);
  const fa = findLine(ctx, id, L.fall);
  const go = findLine(ctx, id, L.gone);
  const al = findLine(ctx, id, L.allowedLine);
  const ga = findLine(ctx, id, L.gameLine);
  const h1 = findLine(ctx, id, L.how, 0);
  const h2 = findLine(ctx, id, L.how, 1);
  const dl = findLine(ctx, id, L.dodgeLine);
  const h3 = findLine(ctx, id, L.how, 2);
  const [t0, t1] = screenSpan(ctx, id);
  return {
    t0,
    t1,
    point1: wordT(p1, 'Point', F.point1),
    stick1: wordT(p1, 'stick', F.stick1),
    and1: wordT(fa, 'and', F.and1),
    fall: wordT(fa, 'fall', F.fall),
    fallEnd: wordEnd(fa, 'fall', F.fallEnd),
    point2: wordT(p2, 'Point', F.point2),
    stick2: wordT(p2, 'stick', F.stick2),
    and2: wordT(go, 'and', F.and2),
    gone: wordT(go, 'gone', F.gone),
    goneEnd: wordEnd(go, 'gone', F.goneEnd),
    you1: wordT(al, 'You', F.you1),
    know1: wordT(al, 'know', F.know1),
    allowed1: wordT(al, 'allowed', F.allowed1),
    allowed1End: wordEnd(al, 'allowed', F.allowed1End),
    you2: wordT(ga, 'You', F.you2),
    game: wordT(ga, 'game', F.game),
    on: wordT(ga, 'on', F.on),
    onEnd: wordEnd(ga, 'on', F.onEnd),
    how1: wordT(h1, 'How', F.how1),
    was1: wordT(h1, 'was', F.was1),
    that1: wordT(h1, 'that', F.that1),
    allowedQ1: wordT(h1, 'allowed', F.allowedQ1),
    allowedQ1End: wordEnd(h1, 'allowed', F.allowedQ1End),
    how2: wordT(h2, 'How', F.how2),
    was2: wordT(h2, 'was', F.was2),
    that2: wordT(h2, 'that', F.that2),
    allowedQ2: wordT(h2, 'allowed', F.allowedQ2),
    allowedQ2End: wordEnd(h2, 'allowed', F.allowedQ2End),
    you3: wordT(dl, 'You', F.you3),
    cant: wordT(dl, "can't", F.cant),
    dodge: wordT(dl, 'dodge', F.dodge),
    what: wordT(dl, 'what', F.what),
    dont: wordT(dl, "don't", F.dont),
    understand: wordT(dl, 'understand', F.understand),
    understandEnd: wordEnd(dl, 'understand', F.understandEnd),
    how3: wordT(h3, 'How', F.how3),
    was3: wordT(h3, 'was', F.was3),
    that3: wordT(h3, 'that', F.that3),
    allowedQ3: wordT(h3, 'allowed', F.allowedQ3),
    allowedQ3End: wordEnd(h3, 'allowed', F.allowedQ3End),
  };
}

/** CHORUS 2's word times (ch2.ts) */
export const ch2Times = (ctx: SectionCtx) => chorusTimes(ctx, 'ch2', FB_CH2);
