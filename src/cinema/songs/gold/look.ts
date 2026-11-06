import type { LyricLook } from '../../kit/lyrics.ts';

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
  voices: {
    spoken: { font: 'roman', theme: 'print' },
    lead: { font: 'serif', theme: 'bandRed' },
    duet: { font: 'serif', theme: 'bandInk' },
    choir: { font: 'serif', theme: 'bandGold' },
  },
};
