import type { SectionCtx } from '../../../song.ts';
import { findLine, wordT, wordEnd } from './v3-time.ts';

/**
 * OUTRO word and music times (builder E). The spoken line keys to its aligned
 * words by text (as v3-time.ts); the music after it is found from the
 * recording's loudness envelope (the clock's audio.env), never typed in. FB
 * values are the take's own seconds (public/timing/prompt-critical.json), used
 * only if the aligner or the envelope search comes back empty.
 *
 * OUTRO (THE ENGINEER, spoken):
 *   O1 "The reactor's top science adviser said it was as safe as a teakettle."
 *        The 263.78 · reactor's 263.92 · top 266.08 · science 266.38 · adviser 266.84 · said 268.60 · safe 269.32 ·
 *        teakettle 270.76–271.33
 * The music after it (from the envelope):
 *   HUSH   ≈271.35  the beat cuts dead right after "teakettle" (a half-second of silence)
 *   SLAM   ≈271.95  the stomp comes back, full band
 *   GAP    ≈273.75  a half-second break (the low end drops out)
 *   GROOVE ≈274.25  the stomp again, to the end of the song's last loud stretch
 *   FADE   ≈288.85  the band decays; only the geiger clicks are left (to ≈291.4), then silence
 * Downbeats there (bar lines): 273.09 · 275.37 · 277.66 · 279.95 · 282.23 · 284.52 · 286.80 · 289.09 · 291.38.
 */

export const OUTRO_LINE = "The reactor's top science adviser said it was as safe as a teakettle.";

export const FB_OUTRO = {
  o1: 263.78,
  reactors: 263.92,
  top: 266.08,
  science: 266.38,
  adviser: 266.84,
  said: 268.6,
  safe: 269.32,
  teakettle: 270.76,
  teakettleEnd: 271.33,
  hush: 271.35,
  slam: 271.95,
  gap: 273.75,
  groove: 274.25,
  fade: 288.85,
  end: 292.0,
};

/** the first time after `from` (within `span` s) where the loudness envelope crosses `level` going up (or down) and stays for `hold` s */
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

export function outroTimes(ctx: SectionCtx) {
  const F = FB_OUTRO;
  const L = findLine(ctx, 'outro', OUTRO_LINE);
  const [start, end] = ctx.clock.range('outro');
  const teakettleEnd = wordEnd(L, 'teakettle', F.teakettleEnd);
  const hush = envCross(ctx, teakettleEnd - 0.3, 1.5, 0.05, false, 0.2) ?? F.hush;
  const slam = envCross(ctx, hush, 1.5, 0.5, true, 0.3) ?? F.slam;
  const gap = envCross(ctx, slam + 0.5, 3, 0.3, false, 0.2) ?? F.gap;
  const groove = envCross(ctx, gap, 1.5, 0.5, true, 0.3) ?? F.groove;
  const fade = envCross(ctx, groove + 8, 16, 0.45, false, 0.3) ?? F.fade;
  return {
    /** the outro's score range (it is on screen from `start`: the final hook's last line ends before it) */
    start,
    end: Math.max(end, F.end),
    o1: L?.t0 ?? F.o1,
    reactors: wordT(L, "reactor's", F.reactors),
    top: wordT(L, 'top', F.top),
    science: wordT(L, 'science', F.science),
    adviser: wordT(L, 'adviser', F.adviser),
    said: wordT(L, 'said', F.said),
    safe: wordT(L, 'safe', F.safe),
    teakettle: wordT(L, 'teakettle', F.teakettle),
    teakettleEnd,
    hush,
    slam,
    gap,
    groove,
    fade,
  };
}
export type OutroTimes = ReturnType<typeof outroTimes>;
