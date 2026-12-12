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
 * - `spotTime`: when nothing else is on screen as an incoming line appears, or only an older line that has all but
 *   faded (CITY2 → TOOL, F2 → F3, the bridge's cuts), the spot is already its own shot's, so the line arrives where
 *   it's sung.
 */

/**
 * Sweep 10 round 8: a line belongs to its own shot. `spotTime` moves the spot AHEAD of a cut with the incoming line, so
 * that line fades in over the outgoing picture: fine on a dark room, wrong where the new spot lies on the old shot's
 * own words ("The androids fill the empty jobs" over the Favourites header, 9:16 161.3; "Half a year: one in ten are
 * gone" across the pharmacy slip's print, 156.1). At the cuts a section lists as "on the cut" it leaves that cut out of
 * `spotTime`'s list, so the spot switches ON the cut; the kit then holds the line's read-ahead to the cut by itself
 * (kit/lyrics.ts PLACE_HOLD: a line is drawn only where its look puts it as it's sung; the two shots' spots must differ
 * by more than 0.03 of the frame for it to see a change), and the look sets the kit's `wholeByFirst` for that shot, so
 * the late line is whole by its first word. `?mnhand=0` on the URL shows the old hand-overs.
 */
export const HAND_OLD = typeof location !== 'undefined' && location.search.includes('mnhand=0');
/** the kit's read-ahead: a line appears this long before its first word (kit/lyrics.ts `windowOf`, `appear`) */
export const READ_AHEAD = 0.4;
/** a backing echo counts as on screen until this long after its last word (the kit keeps one up to 0.7 s; a margin) */
const KEEP = 0.75;
/** the kit's window for a sung line (kit/lyrics.ts `windowOf`): it leaves 0.7 s after its last word, or 0.3 s before
 *  the next line's first word, never sooner than 0.25 s after its last; its fade-out takes the last 0.28 s */
const WIN = { hold: 0.7, yieldNext: 0.3, minHold: 0.25, fade: 0.28 };
/** the spot switches once every older line has faded below this (so a line that is all but gone may finish its exit
 *  in the new spot, where the incoming line would otherwise fade in at the old spot and jump on the cut) */
const FADED = 0.3;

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
  const isBack = (l: TimedLine) => l.voice === 'backing';
  // how visible an older line still is at t (1 = fully, 0 = gone), by the kit's window
  const shown = (l: TimedLine) => {
    if (isBack(l)) return endOf(l) + KEEP < t ? 0 : 1;
    const next = sung.find((m) => !isBack(m) && firstOf(m) > firstOf(l));
    const end = endOf(l);
    let vanish = end + WIN.hold;
    if (next) vanish = Math.min(vanish, firstOf(next) - WIN.yieldNext);
    vanish = Math.max(vanish, end + WIN.minHold);
    const out = Math.max(vanish - WIN.fade, end);
    return t >= vanish ? 0 : t <= out ? 1 : 1 - (t - out) / (vanish - out);
  };
  for (const c of cuts) {
    if (!Number.isFinite(c) || t >= c || t < c - READ_AHEAD) continue;
    // the incoming line: its first word after the cut, its read-ahead already running
    const inc = sung.find((l) => firstOf(l) >= c && t >= firstOf(l) - READ_AHEAD);
    if (!inc) continue;
    const others = sung.filter((l) => l !== inc && firstOf(l) < firstOf(inc) && firstOf(l) > firstOf(inc) - 30);
    if (others.every((l) => shown(l) < FADED)) return c;
  }
  return t;
}

/**
 * Sweep 10 round 8 (second builder): a line held to its cut where the two shots SHARE a spot (POCKET → CITY at 54.0 and
 * 113.56, TOOL → CHIP at 62.62 and 122.2, verse 2's cuts at 92.57, 96.62, 100.62 and 104.54). There the kit's
 * PLACE_HOLD sees no change of place, so the newer line faded in under the older one over the outgoing picture
 * ("EVERYBODY KNOWS..." under "I'M JUST A TOOL", 62.3-62.6; "I'M HERE FOR YOU" under "IN YOUR POCKET", 113.3-113.56;
 * the crypto line under the church line, 92.3-92.57). A section passes those cuts as the kit's `arriveOnCut`, so the
 * newer line waits for its cut; within `AOC_GONE` of a held cut it also sets the kit's `goneBy` to that cut, so the
 * older line fades out by it (with `arriveOnCut` alone it stayed and snapped up 120-156 px on the cut frame, and in
 * verse 2 `clearFirst` made the newer line wait for it and arrive after its first word); and round the cut
 * (`AOC_WHOLE`) `wholeByFirst`, so the late line is whole by its first word. `?mnaoc=0` on the URL shows the released
 * hand-overs (before round 8). (Change 34's size marks, `markCut` and `?mnarrive=0`, were the first try; change 37
 * replaced them and the round 8 landing review removed them.)
 */
export const AOC = !(typeof location !== 'undefined' && location.search.includes('mnaoc=0'));
/** how close to a held cut (s) a section also sets the kit's `goneBy` to that cut, so the older line leaves by it */
export const AOC_GONE = 1.0;
/** the time round a held cut ([before, after], s) in which the look sets `wholeByFirst` */
export const AOC_WHOLE = [0.05, 0.5] as const;
/** whether t is close round one of these cuts (where a held line should be whole by its first word) */
export const nearCut = (t: number, cuts: number[]) => cuts.some((c) => Number.isFinite(c) && t >= c - AOC_WHOLE[0] && t < c + AOC_WHOLE[1]);
