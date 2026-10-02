import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './v2a-time.ts';

/**
 * Word times for verse 2b (builder C): the gameboard ladder. Every hit is
 * keyed to an aligned word t0, found by the LINE's text and then the WORD's
 * text, never by index or a bare timestamp (helpers in v2a-time.ts). FB values
 * are the aligned take's own seconds (public/timing/point-a-stick.json), used
 * only if the aligner ever loses a word.
 */

export const LINES_V2B = [
  "That's what it's like to face a mind that knows more rules than you",
  "Tic-tac-toe, there's no surprises, you can see the whole game through",
  'Chess, you lose, but afterward you understand the cage',
  'Hide the pieces, change the rules: now the whole world is the stage',
] as const;

export const FB_V2B = {
  thats: 113.04,
  like: 113.74,
  face: 114.36,
  mind: 115.02,
  knows: 115.64,
  more: 116.02,
  rules1: 116.34,
  than: 116.98,
  you1: 117.64,
  you1End: 117.91,
  tictactoe: 118.26,
  tictactoeEnd: 119.23,
  theres: 119.44,
  no: 119.64,
  surprises: 120.08,
  you2: 120.92,
  see: 121.22,
  whole1: 121.56,
  game: 122.22,
  through: 122.84,
  throughEnd: 123.33,
  chess: 123.48,
  lose: 124.18,
  but: 124.7,
  afterward: 125.0,
  understand: 126.72,
  cage: 128.1,
  cageEnd: 128.59,
  hide: 128.76,
  pieces: 129.4,
  change: 130.06,
  rules2: 130.76,
  now: 131.42,
  whole2: 131.74,
  world: 132.06,
  is: 132.8,
  stage: 133.14,
  stageEnd: 133.44,
};

export type V2bTimes = Record<keyof typeof FB_V2B, number> & { t0: number; t1: number };

export function v2bTimes(ctx: SectionCtx): V2bTimes {
  const F = FB_V2B;
  const L = LINES_V2B.map((s) => findLine(ctx, 'v2b', s));
  const [a, b] = ctx.clock.range('v2b');
  return {
    thats: wordT(L[0], "that's", F.thats),
    like: wordT(L[0], 'like', F.like),
    face: wordT(L[0], 'face', F.face),
    mind: wordT(L[0], 'mind', F.mind),
    knows: wordT(L[0], 'knows', F.knows),
    more: wordT(L[0], 'more', F.more),
    rules1: wordT(L[0], 'rules', F.rules1),
    than: wordT(L[0], 'than', F.than),
    you1: wordT(L[0], 'you', F.you1),
    you1End: wordEnd(L[0], 'you', F.you1End),
    tictactoe: wordT(L[1], 'tic-tac-toe', F.tictactoe),
    tictactoeEnd: wordEnd(L[1], 'tic-tac-toe', F.tictactoeEnd),
    theres: wordT(L[1], "there's", F.theres),
    no: wordT(L[1], 'no', F.no),
    surprises: wordT(L[1], 'surprises', F.surprises),
    you2: wordT(L[1], 'you', F.you2),
    see: wordT(L[1], 'see', F.see),
    whole1: wordT(L[1], 'whole', F.whole1),
    game: wordT(L[1], 'game', F.game),
    through: wordT(L[1], 'through', F.through),
    throughEnd: wordEnd(L[1], 'through', F.throughEnd),
    chess: wordT(L[2], 'chess', F.chess),
    lose: wordT(L[2], 'lose', F.lose),
    but: wordT(L[2], 'but', F.but),
    afterward: wordT(L[2], 'afterward', F.afterward),
    understand: wordT(L[2], 'understand', F.understand),
    cage: wordT(L[2], 'cage', F.cage),
    cageEnd: wordEnd(L[2], 'cage', F.cageEnd),
    hide: wordT(L[3], 'hide', F.hide),
    pieces: wordT(L[3], 'pieces', F.pieces),
    change: wordT(L[3], 'change', F.change),
    rules2: wordT(L[3], 'rules', F.rules2),
    now: wordT(L[3], 'now', F.now),
    whole2: wordT(L[3], 'whole', F.whole2),
    world: wordT(L[3], 'world', F.world),
    is: wordT(L[3], 'is', F.is),
    stage: wordT(L[3], 'stage', F.stage),
    stageEnd: wordEnd(L[3], 'stage', F.stageEnd),
    t0: a,
    t1: b,
  };
}
