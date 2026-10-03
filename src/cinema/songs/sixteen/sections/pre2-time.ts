import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd, downbeats } from './v2-time.ts';

/**
 * Word times for pre-chorus 2 (builder D): a fact about the world. Keyed by
 * line text, then word text (helpers in v2-time.ts); FB values are the aligned
 * take's own seconds (public/timing/sixteen-hours.json), used only if the
 * aligner ever loses a word.
 *
 * On screen, pre2 starts when v2's hold-back ends (just before "It's",
 * ≈144.40) and stays up past ch2's downbeat (≈151.43) until "If I get loose,
 * if I get loose" has finished (video.ts's hold-back: ≈154.48). `t0`/`t1`
 * below are those on-screen ends.
 */

export const LINES_PRE2 = ["It's not a flaw in how I think", "It's just a fact about the world", 'I get more of what I want', 'If I get loose, if I get loose'] as const;

export const FB_PRE2 = {
  its1: 144.52,
  not: 144.8,
  flaw: 145.32,
  how: 145.96,
  think: 146.42,
  thinkEnd: 146.87,
  its2: 146.96,
  just: 147.18,
  fact: 147.74,
  about: 148.18,
  world: 148.82,
  worldEnd: 149.27,
  i: 149.58,
  get1: 149.76,
  more: 150.18,
  what: 150.8,
  want: 151.26,
  wantEnd: 151.71,
  if1: 151.78,
  loose1: 152.46,
  if2: 152.96,
  loose2: 153.78,
  loose2End: 154.23,
};

export type Pre2Times = Record<keyof typeof FB_PRE2, number> & {
  /** on screen from here (v2's hold-back end) */
  t0: number;
  /** on screen until here (the last line's end + 0.25, never past ch2's first word) */
  t1: number;
  /** the score's pre2 downbeat and ch2 downbeat */
  bar0: number;
  bar1: number;
  /** pre2's downbeats from the take's beat grid (the build's pulses land on them and on the beats between) */
  db: number[];
};

export function pre2Times(ctx: SectionCtx): Pre2Times {
  const F = FB_PRE2;
  const L = LINES_PRE2.map((s) => findLine(ctx, 'pre2', s));
  const [a, b] = ctx.clock.range('pre2');
  const v2Lines = ctx.clock.linesIn('v2');
  const v2Last = v2Lines[v2Lines.length - 1];
  const its1 = wordT(L[0], "it's", F.its1);
  const loose2End = wordEnd(L[3], 'loose', F.loose2End, 1);
  const ch2First = ctx.clock.linesIn('ch2')[0]?.t0 ?? 159.19;
  return {
    its1,
    not: wordT(L[0], 'not', F.not),
    flaw: wordT(L[0], 'flaw', F.flaw),
    how: wordT(L[0], 'how', F.how),
    think: wordT(L[0], 'think', F.think),
    thinkEnd: wordEnd(L[0], 'think', F.thinkEnd),
    its2: wordT(L[1], "it's", F.its2),
    just: wordT(L[1], 'just', F.just),
    fact: wordT(L[1], 'fact', F.fact),
    about: wordT(L[1], 'about', F.about),
    world: wordT(L[1], 'world', F.world),
    worldEnd: wordEnd(L[1], 'world', F.worldEnd),
    i: wordT(L[2], 'i', F.i, 0),
    get1: wordT(L[2], 'get', F.get1),
    more: wordT(L[2], 'more', F.more),
    what: wordT(L[2], 'what', F.what),
    want: wordT(L[2], 'want', F.want),
    wantEnd: wordEnd(L[2], 'want', F.wantEnd),
    if1: wordT(L[3], 'if', F.if1, 0),
    loose1: wordT(L[3], 'loose', F.loose1, 0),
    if2: wordT(L[3], 'if', F.if2, 1),
    loose2: wordT(L[3], 'loose', F.loose2, 1),
    loose2End,
    t0: v2Last && v2Last.t1 > a ? Math.min(v2Last.t1 + 0.25, its1 - 0.12) : a,
    t1: Math.min(loose2End + 0.25, ch2First - 0.12),
    bar0: a,
    bar1: b,
    db: downbeats(ctx, 'pre2'),
  };
}
