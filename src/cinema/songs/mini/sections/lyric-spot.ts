import type { TimedLine } from '../../../../score/timemap.ts';

/**
 * Where the read-along sits across a cut (No. 11, round 3).
 *
 * The kit shows every line READ_AHEAD s before its first word (kit/lyrics.ts `windowOf`: the read-ahead), in the
 * spot of the shot on screen at that moment. When a cut into the line's own shot lands inside that read-ahead, the
 * line used to fade in at the OLD shot's spot (a dim, blurred smear under the orb) and jump on the cut.
 *
 * Two film-local fixes, used by ch1-hook.ts (ch1 and ch2) and final.ts:
 * - shots joined by such a cut while the previous line is still leaving (TOOL → CHIP, F3 → F4) share one spot;
 * - `spotTime`: when nothing else is on screen as an incoming line appears (CITY2 → TOOL, F2 → F3), the spot is
 *   already its own shot's, so the line arrives where it's sung and nothing that's on screen moves.
 */

/** the kit's read-ahead: a line appears this long before its first word (kit/lyrics.ts `windowOf`, `appear`) */
export const READ_AHEAD = 0.4;
/** a line counts as still on screen until this long after its last word (the kit keeps one up to 0.7 s; a margin) */
const KEEP = 0.75;

const firstOf = (l: TimedLine) => l.words[0]?.t0 ?? l.t0;
const endOf = (l: TimedLine) => {
  const w = l.words[l.words.length - 1];
  return Math.max(w?.t1 ?? l.t1, (w?.t0 ?? l.t0) + 0.25);
};

/**
 * the time whose shot places the read-along at `t`: `t` itself, unless a line is in its read-ahead before the cut
 * into its own shot (one of `cuts`, the section's shot boundaries) while no other line is on screen; then the cut's
 * time, so the line appears in the spot it will be sung in
 */
export function spotTime(lines: readonly TimedLine[], t: number, cuts: number[]): number {
  const sung = lines.filter((l) => l.detected !== false && l.words.length);
  for (const c of cuts) {
    if (!Number.isFinite(c) || t >= c || t < c - READ_AHEAD) continue;
    // the incoming line: its first word after the cut, its read-ahead already running
    const inc = sung.find((l) => firstOf(l) >= c && t >= firstOf(l) - READ_AHEAD);
    if (!inc) continue;
    const others = sung.filter((l) => l !== inc && firstOf(l) < firstOf(inc));
    if (others.every((l) => endOf(l) + KEEP < t)) return c;
  }
  return t;
}
