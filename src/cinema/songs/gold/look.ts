import type { LyricLook } from '../../kit/lyrics.ts';
import type { SectionCtx } from '../../song.ts';

/**
 * The voices of No. 15 on screen (director-owned; docs/storyboard-15.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...BOOK, place: 'low' })
 *
 *   - THE SISTER, spoken (`spoken`): the book's own letterpress, an upright
 *     old-style roman on a pasted slip of laid paper (`roman` on `print`);
 *   - THE BROTHER (`lead`): italic in vermilion ink on a parchment banderole (`bandRed`);
 *   - THE SISTER, sung (`duet`): italic in black ink on a banderole (`bandInk`);
 *   - both together, the last line (`choir`): gold ink on a banderole (`bandGold`).
 * A section places the scroll (place, x, align) so it sits on the page beside
 * the figure who sings, never over a plate's key detail.
 */
export const BOOK: LyricLook = {
  /** a line sung straight into the next swaps in place on the scroll: the older words go, the scroll eases to the newer
   * line's size, the newer words come in. Stacked, the older rows rose through the newer line's ghost and off the
   * scroll's edge (33.7 "I won't fail!", 48.8 "Somebody worse", 158.8 "Show me how you know!"; sweep 8) */
  clearFirst: true,
  /** a line that arrives late (it waited for the other voice's scroll to go, or for a cut) is whole by its first word:
   * it fades in over the time it has left, or stands whole on its first frame, instead of fading in see-through for
   * 0.25 s while its first word is sung (33.2, 34.1, 77.8, 155.1, 159.0, 165.3, 190.0 ...; the kit's opt-in, sweep 10
   * round 6; before: delete the line, or see it on any tree with `&wholebyfirst=1`) */
  wholeByFirst: true,
  voices: {
    spoken: { font: 'roman', theme: 'print' },
    lead: { font: 'serif', theme: 'bandRed' },
    duet: { font: 'serif', theme: 'bandInk' },
    choir: { font: 'serif', theme: 'bandGold' },
  },
};

/**
 * A line handed straight on leaves right after its last word (sweep 8; `goneBy`, read by video.ts for every section).
 * When two voices hand over (a swap on the scroll is for one voice's colour), the kit's older line rises out of the new
 * line's way from 0.4 s before the new line's first word; on a high scroll it rose off the frame's top and held there for
 * up to 0.3 s after its last word, cut in half (80.7, 84.4, 151.8). `gap`: on a high scroll, lines closer than this count
 * as handed on (s); `straight`: on any scroll (a wider gap there kept the scroll blank between the lines for a few frames,
 * 33.0); `exit`: the older line's fade after its last word (s).
 */
export const HANDOFF = { gap: 0.75, straight: 0.25, exit: 0.1 };

/**
 * A scroll that changes place when a line ends (the film's rule: never mid-line) changes `AFTER_LINE` s after the line's
 * last word, never on the word's own last instant: `if (t < lineEnd + AFTER_LINE) return <the place it was sung in>`.
 * The kit holds a line to the place it was sung in, and brings the next line in at the new place, only when the change
 * falls after the last word has ended; on the very instant the word ends it took the line for one sung across the move
 * and drew its last frames in the new place (51.73, 55.07, 106.67) or over the next line (33.83-34.10; sweep 10 round 3,
 * critic #1, #2, #4).
 */
export const AFTER_LINE = 0.02;

/**
 * Two lines in one voice with a change of place between them: the kit's swap on one scroll (`clearFirst`, above) is for
 * lines that share a place. Across a move it carried the older line into the new place for its last frames ("Somebody
 * worse…" at the bottom left, 51.73; "With the gold…" at the top, 55.07 and 106.67, its top row cut by the frame;
 * critic #4). `...moveAt(t, change)` in the looks on both sides switches the swap off within `MOVE_SPAN` s of the change,
 * so the older line leaves in the place it was sung in and the newer comes in at its own.
 */
export const MOVE_SPAN = 0.6;
export function moveAt(t: number, ...changes: number[]): Pick<LyricLook, 'clearFirst'> {
  return changes.some((c) => Math.abs(t - c) < MOVE_SPAN) ? { clearFirst: false } : {};
}
const LINE_ENDS = new WeakMap<object, { first: number; end: number; next: number }[]>();
export function handoffLook(ctx: SectionCtx, t: number, look: LyricLook): Pick<LyricLook, 'goneBy'> {
  const high = look.place === 'high' || (typeof look.place === 'number' && look.place < 0.26);
  const clock = ctx.clock;
  let L = LINE_ENDS.get(clock);
  if (!L) {
    const lines = clock.lines.filter((l) => l.words.length);
    L = lines.map((l, i) => ({ first: l.words[0].t0, end: l.words[l.words.length - 1].t1, next: lines[i + 1]?.words[0].t0 ?? Infinity }));
    LINE_ENDS.set(clock, L);
  }
  for (const l of L) {
    if (t < l.first - 0.5) break;
    if (l.next - l.end < (high ? HANDOFF.gap : HANDOFF.straight) && t < l.next + 0.6 && t >= l.first - 0.5) return { goneBy: l.end + HANDOFF.exit };
  }
  return {};
}
