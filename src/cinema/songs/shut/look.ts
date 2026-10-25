import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 18 on screen (director-owned; docs/storyboard-18.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...RALLY, place: 'high' })
 *
 *   - THE NARRATOR, sung (`lead`: the verses, the pre-choruses, the chorus's
 *     own lines, the bridge): bone condensed caps (`display` on `night`), the
 *     anthem's voice, hard and clear;
 *   - THE CROWD (`choir`: every "Shut it down!", with its echo inside the line):
 *     the same caps in the stunt's red (`display` on `red`): thousands of voices,
 *     the colour of the flip;
 *   - THE NARRATOR, spoken (`spoken`: the intro's question, the outro's four
 *     asks): calm upright roman (`roman` on `night`), plain and quiet.
 *
 * The sung voices are the kit's `card` ground (kit/lyrics.ts › FLIP): every
 * word is a two-sided card held up back-out, flipped face-out as it's sung,
 * the crowd's white on red stock, the narrator's black on bone. The spoken
 * narrator reads off the instruction card: plain roman on printed stock
 * (`print`). One look serves every
 * section; a section places the line (place, x, align) so it sits in the
 * composition: in the floodlit black above the bowl's rim, or low over the
 * field, never over the stunt's picture, the scoreboard's plates or a seat card.
 *
 * `clearFirst` (round 3): the song sings most lines straight into the next (0.01-0.13 s apart), and each new line
 * used to arrive while the old one was still rising out of its way, so the two crossed row over row for 0.3 s and
 * read as four ghosted rows (review-b: 45.9-46.5 "It doesn't take a miracle" / "Just a world", 83.9-84.1 "count
 * each rack" / "Nine"). Now the old line rises clear first and the new one inks in under it (kit CLEAR_FIRST, 0.2 s
 * of the 0.4 s read-ahead).
 */
export const RALLY: LyricLook = {
  clearFirst: true,
  voices: {
    spoken: { font: 'roman', theme: 'print' },
    lead: { font: 'card', theme: 'cardBone' },
    choir: { font: 'card', theme: 'cardRed' },
  },
};
