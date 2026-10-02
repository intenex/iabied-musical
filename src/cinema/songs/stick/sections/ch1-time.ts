import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, span } from './pre-time.ts';

/**
 * CHORUS 1 word times (builder B). Keyed by line text (the nth match for the
 * repeated chorus lines) and then word text; FB = the aligned take's own
 * seconds, used only if the aligner ever loses a word.
 *
 * Lines:
 *   P1 (choir)   "Point a stick"                        stick 66.98 (the downbeat: the cut wide)
 *   A1 (backing) "(and you fall)"
 *   P2 (choir)   "Point a stick"
 *   A2 (backing) "(and you're gone)"
 *   K1 (choir)   "You didn't know it was allowed"
 *   K2 (choir)   "You didn't know the game was on"
 *   H1 (choir)   "How was that allowed?"                 quick
 *   H2 (choir)   "How was that allowed?"                 held: How 77.60 … was 78.60, that 78.90, allowed 79.12
 *   D  (choir)   "You can't dodge what you don't understand"   dodge 82.24
 *   H3 (choir)   "How was that allowed?"                 the circle shrinks, the fire gutters
 */

export const FB_CH1 = {
  point1: 66.64,
  stick1: 66.98,
  stick1End: 67.34,
  and1: 67.82,
  fall: 68.28,
  fallEnd: 68.77,
  point2: 69.28,
  stick2: 69.62,
  stick2End: 69.99,
  and2: 70.46,
  gone: 70.96,
  goneEnd: 71.45,
  you1: 71.82,
  know1: 72.26,
  allowed1: 72.84,
  allowed1End: 73.83,
  you2: 74.46,
  know2: 74.9,
  game: 75.24,
  on: 75.68,
  onEnd: 75.98,
  how1: 75.96,
  was1: 76.1,
  that1: 76.24,
  allowedQ1: 76.66,
  allowedQ1End: 77.27,
  how2: 77.6,
  was2: 78.6,
  that2: 78.9,
  allowedQ2: 79.12,
  allowedQ2End: 80.84,
  you3: 81.52,
  cant: 81.68,
  dodge: 82.24,
  what: 82.74,
  dont: 83.48,
  understand: 84.15,
  understandEnd: 85.87,
  how3: 86.51,
  was3: 86.65,
  that3: 86.79,
  allowedQ3: 87.21,
  allowedQ3End: 88.15,
};

export type Ch1Times = Record<keyof typeof FB_CH1, number> & { t0: number; t1: number };

export function ch1Times(ctx: SectionCtx): Ch1Times {
  const F = FB_CH1;
  const P1 = findLine(ctx, 'ch1', 'Point a stick', 0);
  const A1 = findLine(ctx, 'ch1', '(and you fall)');
  const P2 = findLine(ctx, 'ch1', 'Point a stick', 1);
  const A2 = findLine(ctx, 'ch1', "(and you're gone)");
  const K1 = findLine(ctx, 'ch1', "You didn't know it was allowed");
  const K2 = findLine(ctx, 'ch1', "You didn't know the game was on");
  const H1 = findLine(ctx, 'ch1', 'How was that allowed?', 0);
  const H2 = findLine(ctx, 'ch1', 'How was that allowed?', 1);
  const D = findLine(ctx, 'ch1', "You can't dodge what you don't understand");
  const H3 = findLine(ctx, 'ch1', 'How was that allowed?', 2);
  const { t0, t1 } = span(ctx, 'ch1', 'v2a');
  return {
    point1: wordT(P1, 'point', F.point1),
    stick1: wordT(P1, 'stick', F.stick1),
    stick1End: wordEnd(P1, 'stick', F.stick1End),
    and1: wordT(A1, 'and', F.and1),
    fall: wordT(A1, 'fall', F.fall),
    fallEnd: wordEnd(A1, 'fall', F.fallEnd),
    point2: wordT(P2, 'point', F.point2),
    stick2: wordT(P2, 'stick', F.stick2),
    stick2End: wordEnd(P2, 'stick', F.stick2End),
    and2: wordT(A2, 'and', F.and2),
    gone: wordT(A2, 'gone', F.gone),
    goneEnd: wordEnd(A2, 'gone', F.goneEnd),
    you1: wordT(K1, 'you', F.you1),
    know1: wordT(K1, 'know', F.know1),
    allowed1: wordT(K1, 'allowed', F.allowed1),
    allowed1End: wordEnd(K1, 'allowed', F.allowed1End),
    you2: wordT(K2, 'you', F.you2),
    know2: wordT(K2, 'know', F.know2),
    game: wordT(K2, 'game', F.game),
    on: wordT(K2, 'on', F.on),
    onEnd: wordEnd(K2, 'on', F.onEnd),
    how1: wordT(H1, 'how', F.how1),
    was1: wordT(H1, 'was', F.was1),
    that1: wordT(H1, 'that', F.that1),
    allowedQ1: wordT(H1, 'allowed', F.allowedQ1),
    allowedQ1End: wordEnd(H1, 'allowed', F.allowedQ1End),
    how2: wordT(H2, 'how', F.how2),
    was2: wordT(H2, 'was', F.was2),
    that2: wordT(H2, 'that', F.that2),
    allowedQ2: wordT(H2, 'allowed', F.allowedQ2),
    allowedQ2End: wordEnd(H2, 'allowed', F.allowedQ2End),
    you3: wordT(D, 'you', F.you3),
    cant: wordT(D, "can't", F.cant),
    dodge: wordT(D, 'dodge', F.dodge),
    what: wordT(D, 'what', F.what),
    dont: wordT(D, "don't", F.dont),
    understand: wordT(D, 'understand', F.understand),
    understandEnd: wordEnd(D, 'understand', F.understandEnd),
    how3: wordT(H3, 'how', F.how3),
    was3: wordT(H3, 'was', F.was3),
    that3: wordT(H3, 'that', F.that3),
    allowedQ3: wordT(H3, 'allowed', F.allowedQ3),
    allowedQ3End: wordEnd(H3, 'allowed', F.allowedQ3End),
    t0,
    t1,
  };
}
