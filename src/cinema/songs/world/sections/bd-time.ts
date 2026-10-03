import type { SectionCtx } from '../../../song.ts';
import { screenSpan } from '../video.ts';
import { findLine, wordT, wordEnd } from './intro-time.ts';

/**
 * Word times for builder E's bd (the aliens' star atlas) and outro (View 7, the Coda, the end card). Every
 * hit is keyed to an aligned word t0, found by the LINE's text and then the WORD's text, never by index or a
 * bare timestamp. FB values are the aligned take's own seconds (public/timing/the-world-doesnt-end-when-you-die.json),
 * used only if the aligner ever loses a word.
 *
 * Two musical events after the last sung word are found from the recording's loudness envelope (the clock's
 * audio.env), not typed in: SWELL, the full band and wordless choir that crash in about 0.3 s after "longer"
 * (≈270.13), and DROP, where that swell ends and the piano's long decay begins (≈295.1).
 */

// ---------------------------------------------------------------- bd (HER, piano and strings)
export const LINES_BD = [
  'Somewhere far, some aliens who got their AI right',
  'Will find a wall of eaten stars across their night',
  "They'll know we didn't mean to",
  'That we never meant to waste it all',
  "But they'll wish we'd never been at all",
] as const;

export const FB_BD = {
  somewhere: 228.26,
  far: 229.33,
  some: 230.44,
  aliens: 230.86,
  got: 232.18,
  ai: 232.76,
  right: 233.38,
  rightEnd: 234.04,
  will: 235.04,
  find: 235.24,
  wall: 236.12,
  eaten: 237.8,
  stars: 238.44,
  across: 239.26,
  night: 240.48,
  nightEnd: 241.14,
  theyll: 242.02,
  know: 242.24,
  didnt: 243.12,
  mean: 243.74,
  toEnd: 245.27,
  that: 245.28,
  never: 245.74,
  waste: 246.6,
  all: 247.58,
  allEnd: 248.57,
  but: 251.44,
  wish: 251.86,
  never2: 252.72,
  been: 253.52,
  at: 255.0,
  all2: 255.24,
  all2End: 255.62,
};

export type BdTimes = Record<keyof typeof FB_BD, number> & { start: number; end: number };

export function bdTimes(ctx: SectionCtx): BdTimes {
  const F = FB_BD;
  const [L1, L2, L3, L4, L5] = LINES_BD.map((s) => findLine(ctx, 'bd', s));
  const [start, end] = screenSpan(ctx.clock, 'bd');
  return {
    somewhere: wordT(L1, 'somewhere', F.somewhere),
    far: wordT(L1, 'far', F.far),
    some: wordT(L1, 'some', F.some),
    aliens: wordT(L1, 'aliens', F.aliens),
    got: wordT(L1, 'got', F.got),
    ai: wordT(L1, 'ai', F.ai),
    right: wordT(L1, 'right', F.right),
    rightEnd: wordEnd(L1, 'right', F.rightEnd),
    will: wordT(L2, 'will', F.will),
    find: wordT(L2, 'find', F.find),
    wall: wordT(L2, 'wall', F.wall),
    eaten: wordT(L2, 'eaten', F.eaten),
    stars: wordT(L2, 'stars', F.stars),
    across: wordT(L2, 'across', F.across),
    night: wordT(L2, 'night', F.night),
    nightEnd: wordEnd(L2, 'night', F.nightEnd),
    theyll: wordT(L3, 'theyll', F.theyll),
    know: wordT(L3, 'know', F.know),
    didnt: wordT(L3, 'didnt', F.didnt),
    mean: wordT(L3, 'mean', F.mean),
    toEnd: wordEnd(L3, 'to', F.toEnd),
    that: wordT(L4, 'that', F.that),
    never: wordT(L4, 'never', F.never),
    waste: wordT(L4, 'waste', F.waste),
    all: wordT(L4, 'all', F.all),
    allEnd: wordEnd(L4, 'all', F.allEnd),
    but: wordT(L5, 'but', F.but),
    wish: wordT(L5, 'wish', F.wish),
    never2: wordT(L5, 'never', F.never2),
    been: wordT(L5, 'been', F.been),
    at: wordT(L5, 'at', F.at),
    all2: wordT(L5, 'all', F.all2),
    all2End: wordEnd(L5, 'all', F.all2End),
    start,
    end,
  };
}

// ---------------------------------------------------------------- outro (BOTH, whispered; then the swell and the fade)
export const LINES_OUTRO = ["The world doesn't end when you die", "It just doesn't last much longer"] as const;

export const FB_OUTRO = {
  the: 259.64,
  world: 259.84,
  doesnt: 261.18,
  end: 261.72,
  die: 262.5,
  dieEnd: 262.94,
  it: 266.02,
  just: 266.18,
  doesnt2: 267.18,
  last: 267.88,
  much: 268.58,
  longer: 269.14,
  longerEnd: 269.82,
  /** the full band and the wordless choir crash in (from the loudness envelope) */
  swell: 270.13,
  /** the swell ends; the piano's decay (from the loudness envelope) */
  drop: 295.1,
  /** the file's end */
  fileEnd: 303.2,
};

export type OutroTimes = Record<keyof typeof FB_OUTRO, number> & { start: number };

/** the first time after `from` (within `span` s) where the loudness envelope crosses `level` going up (or down) */
function envCross(ctx: SectionCtx, from: number, span: number, level: number, up: boolean, hold = 0.25): number | undefined {
  const env = ctx.clock.audio.env;
  if (!env?.rms?.length) return undefined;
  const fps = env.fps;
  const r = env.rms;
  const n = Math.max(1, Math.round(hold * fps));
  for (let i = Math.floor(from * fps); i < Math.min(r.length - n, (from + span) * fps); i++) {
    let ok = true;
    for (let k = 0; k < n && ok; k++) ok = up ? r[i + k] > level : r[i + k] < level;
    if (ok) return i / fps;
  }
  return undefined;
}

export function outroTimes(ctx: SectionCtx): OutroTimes {
  const F = FB_OUTRO;
  const L1 = findLine(ctx, 'outro', LINES_OUTRO[0]);
  const L2 = findLine(ctx, 'outro', LINES_OUTRO[1]);
  const [start] = screenSpan(ctx.clock, 'outro');
  const longerEnd = wordEnd(L2, 'longer', F.longerEnd);
  const swell = envCross(ctx, longerEnd, 3, 0.5, true, 0.2) ?? F.swell;
  const drop = envCross(ctx, swell + 15, 15, 0.6, false, 0.3) ?? F.drop;
  return {
    the: wordT(L1, 'the', F.the),
    world: wordT(L1, 'world', F.world),
    doesnt: wordT(L1, 'doesnt', F.doesnt),
    end: wordT(L1, 'end', F.end),
    die: wordT(L1, 'die', F.die),
    dieEnd: wordEnd(L1, 'die', F.dieEnd),
    it: wordT(L2, 'it', F.it),
    just: wordT(L2, 'just', F.just),
    doesnt2: wordT(L2, 'doesnt', F.doesnt2),
    last: wordT(L2, 'last', F.last),
    much: wordT(L2, 'much', F.much),
    longer: wordT(L2, 'longer', F.longer),
    longerEnd,
    swell,
    drop,
    fileEnd: F.fileEnd,
    start,
  };
}
