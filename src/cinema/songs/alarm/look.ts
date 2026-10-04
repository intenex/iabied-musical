import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 16 on screen (director-owned; docs/storyboard-16.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...REEL, place: 'low' })
 *
 *   - THE CROONER, sung (`lead`): the sing-along: Fraunces italic in cream on a
 *     black slide (the 1924 "follow the bouncing ball" sing-along);
 *   - THE CROONER, spoken (`spoken`): a dialogue intertitle: Fraunces upright in
 *     cream inside an art-deco keyline on a black card;
 *   - the barbershop asides (`backing`): condensed caps in straw gold, the echo.
 *
 * Until the kit has the intertitle and sing-along grounds, the closest existing
 * themes stand in (`roman` / `serif` on `night`, `display` on `gold`); this file
 * switches them when they land, and no section changes. One look serves the
 * screen and the live house alike; a section places the line (place, x, align)
 * so it sits in the composition, never over a gauge's needles or a card's text.
 */
export const REEL: LyricLook = {
  voices: {
    spoken: { font: 'roman', theme: 'night' },
    lead: { font: 'serif', theme: 'night' },
    backing: { font: 'display', theme: 'gold' },
  },
};
