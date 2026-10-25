/**
 * Clean cut frames, copied from No. 03 (src/cinema/songs/grown/sections/cutlock.ts, 35cd086c) for No. 06's bridge
 * (round 3, 2026-10-25): the bridge picked its shots from each sub-frame's time, so five of its cuts blended two shots
 * into a one-frame dissolve (docs/progress/mv/cuts-audit.md). A film-local copy: films don't share section files.
 *
 * No. 03's note (2026-10-23): A frame averages its sub-frames across the shutter; when a hard cut
 * falls inside that window, a section that picks its shot from the sub-frame's own time blends the two shots into a
 * one-frame dissolve (about half of all cuts land that way). These helpers hold every sub-frame on the output frame's
 * side of the cut: a sub-frame past the cut is posed at the cut's edge (its shot's last or first instant), so the frame
 * shows one shot and keeps the motion blur within it. The lesson from No. 02 r2 (docs/progress/02-and-yet-r2.md, #13):
 * pick shots on `sub.frameT`, move on `sub.t`.
 */

/** how far inside the frame's own shot a held sub-frame sits (seconds) */
export const CUT_EDGE = 1e-4;

/** `t` (a sub-frame's time) held on `frameT`'s side of every cut in `cuts` (each cut: the new shot's first instant) */
export function lockToCuts(t: number, frameT: number, cuts: readonly number[]): number {
  for (const c of cuts) {
    if (frameT < c && t >= c) return c - CUT_EDGE;
    if (frameT >= c && t < c) return c;
  }
  return t;
}

/** the same for a section that names its shots with a function of time: the cut between frameT and t is bisected */
export function lockToShot<S>(t: number, frameT: number, shotOf: (t: number) => S): number {
  const s = shotOf(frameT);
  if (shotOf(t) === s) return t;
  let a = frameT;
  let b = t;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (shotOf(m) === s) a = m;
    else b = m;
  }
  return a;
}
