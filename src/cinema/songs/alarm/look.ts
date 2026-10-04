import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 16 on screen (director-owned; docs/storyboard-16.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...REEL, place: 'low' })
 *
 *   - THE CROONER, sung (`lead`): the sing-along (`serif` on `singalong`):
 *     Fraunces italic in cream on a hand-tinted glass lantern slide, with the
 *     bouncing ball hopping onto each word as it's sung (the 1924 "follow the
 *     bouncing ball" sing-along);
 *   - THE CROONER, spoken (`spoken`): a dialogue intertitle (`roman` on
 *     `intertitle`): Fraunces upright in cream on a black art-deco title card
 *     (double keyline, stepped corners, fans on the top and bottom rules);
 *   - the barbershop asides (`backing`): condensed caps in straw gold, the echo.
 *
 * The grounds, the ball and their constants live in the kit
 * (src/cinema/kit/lyrics.ts: CARD, SLIDE, BALL). One look serves the screen and
 * the live house alike; a section places the line (place, x, align) so it sits
 * in the composition, never over a gauge's needles or a card's text.
 */
export const REEL: LyricLook = {
  voices: {
    spoken: { font: 'roman', theme: 'intertitle' },
    lead: { font: 'serif', theme: 'singalong' },
    backing: { font: 'display', theme: 'gold' },
  },
};
