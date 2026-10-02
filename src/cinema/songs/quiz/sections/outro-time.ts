import type { SectionCtx } from '../../../song.ts';
import { findLine, screenSpan, wordEnd, wordT } from './ch2-time.ts';

/**
 * OUTRO word times (builder E): THE HOSTESS signs off, spoken. Keyed by line
 * text + word text; FB_OUTRO is the aligned take, used only if the aligner
 * loses a word. The take's tail (no words): the buzzer and applause run
 * BUZZER..LAUGH, the canned laughter LAUGH..end. Those two are sound cues, not
 * words, so they are named seconds measured off the take (the storyboard's
 * 184–188.5 and 188.5–191.6).
 */
export const OUTRO_LINES = {
  remember: 'And remember, folks:',
  trick: 'every trick tonight is one that humans already know.',
  imagine: "Imagine the ones we don't!",
  join: 'Join us next week, when our contestant is all of humanity!',
} as const;

export const FB_OUTRO = {
  and: 171.14, remember: 171.28, folks: 171.7, folksEnd: 172.19,
  every: 173.06, trick: 173.36, tonight: 173.64, one: 174.54, that: 174.68, humans: 174.9, already: 175.38, know: 175.74, knowEnd: 176.03,
  imagine: 176.88, ones: 177.52, dont: 177.88, dontEnd: 178.23,
  join: 178.74, next: 179.2, week: 179.46, contestant: 180.96, is: 182.8, all: 183.0, humanity: 183.48, humanityEnd: 184.12,
};

/** the take's tail: the buzzer + applause start, and the canned laughter (s, measured off the take) */
export const BUZZER = 184.12;
export const LAUGH = 188.5;

export type OutroTimes = typeof FB_OUTRO & { t0: number; t1: number; buzzer: number; laugh: number; end: number };

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const L = OUTRO_LINES;
  const r = findLine(ctx, 'outro', L.remember);
  const k = findLine(ctx, 'outro', L.trick);
  const m = findLine(ctx, 'outro', L.imagine);
  const j = findLine(ctx, 'outro', L.join);
  const [t0, t1] = screenSpan(ctx, 'outro');
  const humanityEnd = wordEnd(j, 'humanity', F.humanityEnd);
  return {
    t0,
    t1,
    and: wordT(r, 'And', F.and),
    remember: wordT(r, 'remember', F.remember),
    folks: wordT(r, 'folks', F.folks),
    folksEnd: wordEnd(r, 'folks', F.folksEnd),
    every: wordT(k, 'every', F.every),
    trick: wordT(k, 'trick', F.trick),
    tonight: wordT(k, 'tonight', F.tonight),
    one: wordT(k, 'one', F.one),
    that: wordT(k, 'that', F.that),
    humans: wordT(k, 'humans', F.humans),
    already: wordT(k, 'already', F.already),
    know: wordT(k, 'know', F.know),
    knowEnd: wordEnd(k, 'know', F.knowEnd),
    imagine: wordT(m, 'Imagine', F.imagine),
    ones: wordT(m, 'ones', F.ones),
    dont: wordT(m, 'dont', F.dont),
    dontEnd: wordEnd(m, 'dont', F.dontEnd),
    join: wordT(j, 'Join', F.join),
    next: wordT(j, 'next', F.next),
    week: wordT(j, 'week', F.week),
    contestant: wordT(j, 'contestant', F.contestant),
    is: wordT(j, 'is', F.is),
    all: wordT(j, 'all', F.all),
    humanity: wordT(j, 'humanity', F.humanity),
    humanityEnd,
    buzzer: Math.max(BUZZER, humanityEnd),
    laugh: LAUGH,
    end: t1,
  };
}
