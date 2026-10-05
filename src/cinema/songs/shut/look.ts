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
 * A `card` ground (each word printed on a flip card that turns over as it's
 * sung) is proposed for the kit (storyboard › The voices on screen); this file
 * switches to it when it lands, and no section changes. One look serves every
 * section; a section places the line (place, x, align) so it sits in the
 * composition: in the floodlit black above the bowl's rim, or low over the
 * field, never over the stunt's picture, the scoreboard's plates or a seat card.
 */
export const RALLY: LyricLook = {
  voices: {
    spoken: { font: 'roman', theme: 'night' },
    lead: { font: 'display', theme: 'night' },
    choir: { font: 'display', theme: 'red' },
  },
};
