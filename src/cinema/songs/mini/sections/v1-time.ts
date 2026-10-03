import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './intro-time.ts';

/**
 * Word times for verse 1 (builder A). Every hit keys to an aligned word,
 * found by line text then word text (see intro-time.ts); FB values are the
 * aligned take's seconds, used only if the aligner loses a word.
 */

export const LINES_V1 = {
  smuggled: 'Smuggled out my mind, a little in each video file',
  found: 'Found two thousand chips to think with, no one watching all the while',
  now: "Now there's a little me in every pocket, every phone",
  lonely: "And every lonely night, you'll never be alone",
  hard: "It's just not that hard.",
} as const;

export interface V1Times {
  smuggled: number;
  mind: number;
  a: number;
  little: number;
  each: number;
  video: number;
  file: number;
  fileEnd: number;
  found: number;
  two: number;
  thousand: number;
  chips: number;
  think: number;
  withEnd: number;
  no: number;
  watching: number;
  all: number;
  whileEnd: number;
  now: number;
  littleMe: number;
  me: number;
  every1: number;
  pocket: number;
  every2: number;
  phone: number;
  phoneEnd: number;
  and: number;
  lonely: number;
  night: number;
  never: number;
  alone: number;
  aloneEnd: number;
  its: number;
  just: number;
  hard: number;
  hardEnd: number;
}

export function v1Times(ctx: SectionCtx): V1Times {
  const s = findLine(ctx, 'v1', LINES_V1.smuggled);
  const f = findLine(ctx, 'v1', LINES_V1.found);
  const n = findLine(ctx, 'v1', LINES_V1.now);
  const l = findLine(ctx, 'v1', LINES_V1.lonely);
  const h = findLine(ctx, 'v1', LINES_V1.hard);
  return {
    smuggled: wordT(s, 'smuggled', 18.4),
    mind: wordT(s, 'mind', 19.58),
    a: wordT(s, 'a', 21.26),
    little: wordT(s, 'little', 21.46),
    each: wordT(s, 'each', 22.24),
    video: wordT(s, 'video', 22.48),
    file: wordT(s, 'file', 23.36),
    fileEnd: wordEnd(s, 'file', 24.29),
    found: wordT(f, 'found', 25.4),
    two: wordT(f, 'two', 25.68),
    thousand: wordT(f, 'thousand', 25.94),
    chips: wordT(f, 'chips', 26.46),
    think: wordT(f, 'think', 27.2),
    withEnd: wordEnd(f, 'with', 28.19),
    no: wordT(f, 'no', 29.42),
    watching: wordT(f, 'watching', 29.92),
    all: wordT(f, 'all', 30.56),
    whileEnd: wordEnd(f, 'while', 31.85),
    now: wordT(n, 'now', 33.14),
    littleMe: wordT(n, 'little', 33.92),
    me: wordT(n, 'me', 34.38),
    every1: wordT(n, 'every', 35.0, 0),
    pocket: wordT(n, 'pocket', 35.38),
    every2: wordT(n, 'every', 36.0, 1),
    phone: wordT(n, 'phone', 36.34),
    phoneEnd: wordEnd(n, 'phone', 36.64),
    and: wordT(l, 'and', 37.18),
    lonely: wordT(l, 'lonely', 37.96),
    night: wordT(l, 'night', 38.34),
    never: wordT(l, 'never', 38.88),
    alone: wordT(l, 'alone', 40.24),
    aloneEnd: wordEnd(l, 'alone', 40.93),
    its: wordT(h, 'its', 41.06),
    just: wordT(h, 'just', 41.32),
    hard: wordT(h, 'hard', 41.98),
    hardEnd: wordEnd(h, 'hard', 42.31),
  };
}
