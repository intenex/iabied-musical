import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 17 on screen (director-owned; docs/storyboard-17.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...CLIMB, place: 'high' })
 *
 *   - THE NARRATOR, spoken (`spoken`: the intro, the outro): sign-painter caps
 *     on a cream porcelain enamel plate (`display` on `enamel`), the honest
 *     medium: the voice that sets the terms;
 *   - THE NARRATOR, rapping (`lead`: the verses, the bridge): white neon tube
 *     (`tube` on `neon`), each word striking as it's rapped;
 *   - THE GANG CHANT (`choir`: the hooks): gold neon tube (`tube` on
 *     `neonGold`), the crowd and the payout at once.
 *
 * The grounds and their constants live in the kit (src/cinema/kit/lyrics.ts:
 * TUBE, BACKER, PLATE). One look serves every section; a section places the
 * line (place, x, align) so it sits in the composition: high in the black
 * above the ladder or low over the wet roof, never over a rung plate's
 * numbers, a figure's bubble or an enamel plate's text.
 */
export const CLIMB: LyricLook = {
  voices: {
    spoken: { font: 'display', theme: 'enamel' },
    lead: { font: 'tube', theme: 'neon' },
    choir: { font: 'tube', theme: 'neonGold' },
  },
};
