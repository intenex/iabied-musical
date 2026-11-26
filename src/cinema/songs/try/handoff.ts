import type { Clock } from '../../../motion/video.ts';

/**
 * THE CHORUS'S HAND-OFF TO THE VERSE (sweep 10 round 4; before: `&handoff=0`).
 *
 * Each chorus ends on "Nobody gets a second TRY!" with no gap before the verse's first word (ch1: "try!" 56.48-56.57,
 * "Once" 56.58; ch2: "try!" 96.62-96.95, "Hacker" 96.96). video.ts's pull-in used to cut `LEAD` (0.12 s) before the
 * verse's first word, inside that last "try!", so the chorus's card rode the cut: over the space woodcut as light words
 * with no card (9:16, 56.47-56.8), and onto the trays, sliding off the top (96.87-97.1).
 *
 * Now, for the sections named in `hold`, the cut waits for that last word (never past the verse's first word), and the
 * chorus's card goes with its shot: once the next section has the screen the chorus's read-along is placed off the
 * frame (`off`), so nothing of it is drawn over the verse.
 *   - `lead`: how long before the next section's first word the cut falls when nothing holds it (video.ts's pull-in)
 *   - `hold`: the sections whose last sung word holds the cut
 *   - `pad`: the cut falls this long after that word's end (s; under a frame)
 *   - `off`: where a line of a section that has left the screen is placed (a fraction of the frame height, above it)
 */
export const HANDOFF = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('handoff') === '0'),
  lead: 0.12,
  hold: ['ch1', 'ch2'] as string[],
  pad: 1 / 240,
  off: -1,
};

/**
 * when the section after `prevId` takes the screen, as far as the singing decides it: `lead` before its first word, or
 * (for a section in `hold`) once `prevId`'s last word has ended, whichever is later; never after that first word.
 * `undefined` if either section has no sung line.
 */
export function pullIn(clock: Clock, prevId: string, nextId: string): number | undefined {
  const first = clock.linesIn(nextId)[0];
  const prevLines = clock.linesIn(prevId);
  const last = prevLines[prevLines.length - 1];
  if (!first) return undefined;
  const usual = first.t0 - HANDOFF.lead;
  if (!HANDOFF.on || !last || !HANDOFF.hold.includes(prevId)) return usual;
  const lastWord = last.words[last.words.length - 1];
  const end = (lastWord?.t1 ?? last.t1) + HANDOFF.pad;
  return Math.max(usual, Math.min(end, first.words[0]?.t0 ?? first.t0));
}
