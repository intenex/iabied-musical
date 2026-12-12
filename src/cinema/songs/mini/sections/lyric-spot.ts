import type { TimedLine } from '../../../../score/timemap.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';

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
 * 113.6, verse 2's cuts at 92.57, 96.6, 100.6 and 104.5). There the kit's
 * PLACE_HOLD sees no change of place, so the newer line faded in under the older one over the outgoing picture
 * ("EVERYBODY KNOWS..." under "I'M JUST A TOOL", 62.3-62.6; "I'M HERE FOR YOU" under "IN YOUR POCKET", 113.3-113.56;
 * the crypto line under the church line, 92.3-92.57). The kit also counts a change of a voice's size as a move, and it
 * reads that size per voice: `markCut` sets the lead's and the whisper's size a step apart (`CUT_MARK`: more than the
 * kit's 0.08), never the backing echoes', so an echo sung across the cut ("(mini)") stays where it is. A section marks
 * a whole shot that holds one line, so no line changes size on screen: verse 2's money and news apps (their lines
 * 0.09 smaller), the chorus's ORB and POCKET together ("SABLE-MINI" and "IN YOUR POCKET" 0.09 larger; not ORB → POCKET:
 * "Sable-mini" leaving on that cut dropped its echo "(mini)", still sung, by 90-120 px in one frame). Not TOOL → CHIP (62.6, 122.2): "I'm just a tool"
 * is up to the cut and "Everybody knows..." runs across CHIP's own cut, so any mark there changes a line's size on
 * screen (tried: the old line shrank 0.4 s before the cut). The older line then leaves by the cut, the newer one arrives on it, and the
 * section's look sets the kit's `wholeByFirst` round the cut so it is whole by its first word. `?mnarrive=0` on the URL
 * shows the old hand-overs. The kit's own option for this is a wish (the record's Shared wishes, `arriveOnCut`).
 */
export const ARRIVE_OLD = typeof location !== 'undefined' && location.search.includes('mnarrive=0');
/** round 8, later: the kit's own `arriveOnCut` (merged from mv9-kit) holds the newer line to a listed cut without any
 *  size mark, so no line changes size and TOOL → CHIP can be held too; the older line stays and rises on the cut as
 *  before, instead of leaving by it. `?mnaoc=0` shows the size marks above (change 34) instead */
/** how close to a held cut (s) a section also sets the kit's `goneBy` to that cut, so the older line leaves by it */
export const AOC_GONE = 1.0;
export const AOC = !(typeof location !== 'undefined' && location.search.includes('mnaoc=0'));
/** the size step that marks a cut (added to the voice's own scale; the kit's tolerance is 0.08), the voices it marks,
 *  and the time round a marked cut ([before, after], s) in which the look sets `wholeByFirst` */
export const CUT_MARK = { smaller: -0.09, larger: 0.09, voices: ['lead', 'whisper'] as const, whole: [0.05, 0.5] as const };
/** the look with its lead and whisper voices marked (see above), `step` from CUT_MARK */
export function markCut(look: LyricLook, step: number): LyricLook {
  const v = { ...(look.voices ?? {}) } as NonNullable<LyricLook['voices']>;
  for (const k of CUT_MARK.voices) {
    const cur = v[k];
    v[k] = { ...(cur ?? {}), scale: (cur?.scale ?? look.scale ?? 1) + step };
  }
  return { ...look, voices: v };
}
/** whether t is close round one of these cuts (where a held line should be whole by its first word) */
export const nearCut = (t: number, cuts: number[]) => cuts.some((c) => Number.isFinite(c) && t >= c - CUT_MARK.whole[0] && t < c + CUT_MARK.whole[1]);
