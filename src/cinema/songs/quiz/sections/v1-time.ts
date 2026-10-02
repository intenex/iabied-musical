import type { SectionCtx } from '../../../song.ts';

/**
 * VERSE 1 word times (builder B). Every hit keys to an aligned word t0, found
 * by the LINE's text and then the WORD's text (letters only, case ignored; the
 * k-th match when a word repeats), never by index or bare timestamp. FB values
 * are the aligned take's own seconds (public/timing/could-a-superintelligence-do-that.json),
 * used only if the aligner ever loses a word.
 *
 * Lines (voice):
 *   Q  (lead) "Question one!"                                             Question 32.20 · one 32.92
 *   P  (lead) "A phone is plugged into a speaker with a tiny power light"  phone 33.62 · speaker 34.94 · tiny 35.62 · power 36.02 · light 36.40
 *   F  (lead) "Film that light and nothing else: can you steal the phone's secret code tonight?"
 *             Film 37.62 · light 38.30 · nothing 39.06 · can 39.88 · steal 40.28 · phone's 40.70 · secret 41.10 · code 41.60 · tonight 42.10
 *   S  (duet) "Pfft! Obviously not! A little light can't spill a code!"   Pfft 43.16 · Obviously 43.50 · not 44.02 · little 44.76 · light 45.00 · spill 45.64 · code 46.00
 *   B  (lead) "Buzz! It flickers with the secret, and some humans read it with a phone!"
 *             Buzz 46.46 · flickers 47.12 · secret 47.88 · humans 49.10 · read 49.80 · phone 50.50
 *   T  (duet) "I thought this show stuck to the facts!"                   I 50.98 · facts 52.30
 *   K  (lead) "That's the fact! It's already known!"                      That's 52.78 · fact 53.20 · already 53.88 · known 54.32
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

/** a section's span on screen (video.ts's sectionAt rule: pull-in 0.12 s before a pickup, hold-back +0.25 s) */
export function span(ctx: SectionCtx, id: string, nextId: string) {
  const LEAD = 0.12;
  const c = ctx.clock;
  const secs = c.score.sections;
  const i = secs.findIndex((s) => s.id === id);
  const mine = c.linesIn(id);
  const first = mine[0];
  const last = mine[mine.length - 1];
  const prev = secs[i - 1];
  const prevLines = prev ? c.linesIn(prev.id) : [];
  const prevLast = prevLines[prevLines.length - 1];
  const bar = c.T(secs[i].bar);
  let t0 = first && first.t0 < bar ? first.t0 - LEAD : bar;
  if (prevLast && first && prevLast.t1 > t0) t0 = Math.min(prevLast.t1 + 0.25, first.t0 - LEAD);
  const next = secs[i + 1];
  const nFirst = next ? c.linesIn(nextId)[0] : undefined;
  const nBar = next ? c.T(next.bar) : Infinity;
  let t1 = nFirst && nFirst.t0 < nBar ? nFirst.t0 - LEAD : nBar;
  if (last && last.t1 > t1) t1 = Math.min(last.t1 + 0.25, nFirst ? nFirst.t0 - LEAD : Infinity);
  return { t0, t1 };
}

export const LINES_V1 = {
  Q: 'Question one!',
  P: 'A phone is plugged into a speaker with a tiny power light',
  F: "Film that light and nothing else: can you steal the phone's secret code tonight?",
  S: "Pfft! Obviously not! A little light can't spill a code!",
  B: 'Buzz! It flickers with the secret, and some humans read it with a phone!',
  T: 'I thought this show stuck to the facts!',
  K: "That's the fact! It's already known!",
} as const;

export const FB_V1 = {
  question: 32.2,
  one: 32.92,
  oneEnd: 33.25,
  a: 33.52,
  phone: 33.62,
  plugged: 34.12,
  speaker: 34.94,
  tiny: 35.62,
  power: 36.02,
  light: 36.4,
  lightEnd: 36.7,
  film: 37.62,
  light2: 38.3,
  nothing: 39.06,
  else: 39.62,
  can: 39.88,
  steal: 40.28,
  phones: 40.7,
  secret: 41.1,
  code: 41.6,
  tonight: 42.1,
  tonightEnd: 42.58,
  pfft: 43.16,
  obviously: 43.5,
  not: 44.02,
  little: 44.76,
  light3: 45.0,
  spill: 45.64,
  code2: 46.0,
  code2End: 46.38,
  buzz: 46.46,
  flickers: 47.12,
  secret2: 47.88,
  secret2End: 48.3,
  and: 48.64,
  humans: 49.1,
  read: 49.8,
  phone2: 50.5,
  phone2End: 51.01,
  thought: 51.04,
  show: 51.48,
  facts: 52.3,
  factsEnd: 52.68,
  thats: 52.78,
  fact: 53.2,
  already: 53.88,
  known: 54.32,
  knownEnd: 54.79,
};

export type V1Times = Record<keyof typeof FB_V1, number> & { t0: number; t1: number };

export function v1Times(ctx: SectionCtx): V1Times {
  const F = FB_V1;
  const Q = findLine(ctx, 'v1', LINES_V1.Q);
  const P = findLine(ctx, 'v1', LINES_V1.P);
  const Fl = findLine(ctx, 'v1', LINES_V1.F);
  const S = findLine(ctx, 'v1', LINES_V1.S);
  const B = findLine(ctx, 'v1', LINES_V1.B);
  const T = findLine(ctx, 'v1', LINES_V1.T);
  const K = findLine(ctx, 'v1', LINES_V1.K);
  const { t0, t1 } = span(ctx, 'v1', 'v2');
  return {
    question: wordT(Q, 'question', F.question),
    one: wordT(Q, 'one', F.one),
    oneEnd: wordEnd(Q, 'one', F.oneEnd),
    a: wordT(P, 'a', F.a),
    phone: wordT(P, 'phone', F.phone),
    plugged: wordT(P, 'plugged', F.plugged),
    speaker: wordT(P, 'speaker', F.speaker),
    tiny: wordT(P, 'tiny', F.tiny),
    power: wordT(P, 'power', F.power),
    light: wordT(P, 'light', F.light),
    lightEnd: wordEnd(P, 'light', F.lightEnd),
    film: wordT(Fl, 'film', F.film),
    light2: wordT(Fl, 'light', F.light2),
    nothing: wordT(Fl, 'nothing', F.nothing),
    else: wordT(Fl, 'else', F.else),
    can: wordT(Fl, 'can', F.can),
    steal: wordT(Fl, 'steal', F.steal),
    phones: wordT(Fl, "phone's", F.phones),
    secret: wordT(Fl, 'secret', F.secret),
    code: wordT(Fl, 'code', F.code),
    tonight: wordT(Fl, 'tonight', F.tonight),
    tonightEnd: wordEnd(Fl, 'tonight', F.tonightEnd),
    pfft: wordT(S, 'pfft', F.pfft),
    obviously: wordT(S, 'obviously', F.obviously),
    not: wordT(S, 'not', F.not),
    little: wordT(S, 'little', F.little),
    light3: wordT(S, 'light', F.light3),
    spill: wordT(S, 'spill', F.spill),
    code2: wordT(S, 'code', F.code2),
    code2End: wordEnd(S, 'code', F.code2End),
    buzz: wordT(B, 'buzz', F.buzz),
    flickers: wordT(B, 'flickers', F.flickers),
    secret2: wordT(B, 'secret', F.secret2),
    secret2End: wordEnd(B, 'secret', F.secret2End),
    and: wordT(B, 'and', F.and),
    humans: wordT(B, 'humans', F.humans),
    read: wordT(B, 'read', F.read),
    phone2: wordT(B, 'phone', F.phone2),
    phone2End: wordEnd(B, 'phone', F.phone2End),
    thought: wordT(T, 'thought', F.thought),
    show: wordT(T, 'show', F.show),
    facts: wordT(T, 'facts', F.facts),
    factsEnd: wordEnd(T, 'facts', F.factsEnd),
    thats: wordT(K, "that's", F.thats),
    fact: wordT(K, 'fact', F.fact),
    already: wordT(K, 'already', F.already),
    known: wordT(K, 'known', F.known),
    knownEnd: wordEnd(K, 'known', F.knownEnd),
    t0,
    t1,
  };
}

/** the lines this section's puppets sing, by voice */
export function v1Lines(ctx: SectionCtx) {
  const L = ctx.clock.linesIn('v1');
  return { hostess: L.filter((l) => l.voice === 'lead'), skeptic: L.filter((l) => l.voice === 'duet') };
}
