import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 17 on screen (director-owned; docs/storyboard-17.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...CLIMB, place: 'high' })
 *
 *   - THE NARRATOR, spoken (`spoken`: the intro, the outro): cream roman
 *     (`roman` on `night`), calm and plain: the voice that sets the terms;
 *   - THE NARRATOR, rapping (`lead`: the verses, the bridge): cold condensed
 *     caps (`display` on `night`), hard and commanding;
 *   - THE GANG CHANT (`choir`: the hooks): the same caps in the money's gold
 *     (`display` on `gold`), the crowd and the payout at once.
 *
 * A `neon` ground (words as tube lettering that strikes as sung) and an
 * `enamel` ground (the narrator on a porcelain plate) are proposed for the kit
 * (storyboard › The voices on screen); this file switches to them when they
 * land, and no section changes. One look serves every section; a section
 * places the line (place, x, align) so it sits in the composition: high in the
 * black above the ladder or low over the wet roof, never over a rung plate's
 * numbers, a figure's bubble or an enamel plate's text.
 */
export const CLIMB: LyricLook = {
  voices: {
    spoken: { font: 'roman', theme: 'night' },
    lead: { font: 'display', theme: 'night' },
    choir: { font: 'display', theme: 'gold' },
  },
};
