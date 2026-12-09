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
/** a hook's black beat hands "Nobody knows which one's the top one" to the next shot's placement this long before
 *  its first word: the kit draws a line 0.4 s early, so the line arrives where it is sung (it arrived centred in the
 *  black and jumped on its first word as the shot cut, mv-sweep-5) */
export const NOBODY_ARRIVE = 0.45;

/**
 * the narrator's enamel plate in 9:16 (the intro and the outro: every spoken line, and only those): the widest its
 * text may run, as a fraction of the frame's width (the kit's default is 0.86). The kit's plate adds its padding
 * (PLATE.padX, 56 px at 1080 wide) each side of the text, so at 0.86 a two-row plate ran to ~20 px from both edges,
 * inside the phone's overlays (sweep 7, critic-k #6). 0.77 keeps the plate at least 64 px in from each edge
 * (1080 − 2 × 64 − 2 × 56 = 840 px of text ≈ 0.778); a long line wraps to three rows instead. 16:9 keeps the default.
 */
export const ENAMEL_WIDTH_P = 0.77;
/** the narrator's look for a section's lyrics() hook: the enamel plate's 9:16 width cap (ENAMEL_WIDTH_P) */
export const spokenLook = (portrait: boolean): LyricLook => (portrait ? { ...CLIMB, width: ENAMEL_WIDTH_P } : { ...CLIMB });

/**
 * how far every panel (the enamel plate, the neon tubes' black backer) keeps from the frame's top and sides, px at
 * 1080 (the kit's `frameRoom`, docs/09-lyrics.md). Without it the two-row backer's top came to ~8 px from the frame's
 * top on a hand-off ("…whose flag is on the rung" → "If anyone gets to the top…", 16:9 149.4-149.6; sweep 7 critic
 * #9): now the panel and its lines move down together while the older line rises out, then ease back up.
 */
export const FRAME_ROOM = 64;

export const CLIMB: LyricLook = {
  frameRoom: FRAME_ROOM,
  // an older line and its panel hold still until the cut (the kit's `holdToCut`, docs/09-lyrics.md): without it the
  // panel lifted and grew a row on the old shot for the 0.2 s before a section's cut (68.57-68.63, 124.73-124.77)
  holdToCut: true,
  voices: {
    spoken: { font: 'display', theme: 'enamel' },
    lead: { font: 'tube', theme: 'neon' },
    choir: { font: 'tube', theme: 'neonGold' },
  },
};
