import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 19 on screen (director-owned; docs/storyboard-19.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...LIFE, place: 'low' })
 *
 * Stand-ins on the kit's existing grounds (medieval speech scrolls, the
 * period's own way to show who speaks, as No. 15):
 *   - THE NARRATOR, sung (`lead`, female): Fraunces italic in madder-red ink
 *     on a parchment banderole (`serif` on `bandRed`);
 *   - THE SKEPTIC (`duet`, male): Fraunces upright in black ink on the same
 *     banderole (`roman` on `bandInk`), so the two never look alike;
 *   - BOTH TOGETHER and THE CHOIR (`choir`: the choruses, "You're not alone!",
 *     "Live well!", the prayer): Fraunces italic in gold ink (`serif` on
 *     `bandGold`);
 *   - THE NARRATOR, spoken over the held chord (`spoken`) and whispered at the
 *     very end (`whisper`): Fraunces upright on a printed slip, the museum
 *     label's voice (`roman` on `print`).
 *
 * Proposed kit grounds (storyboard › The voices on screen), for the director:
 * `stitch` (each word drawn on a strip of linen tape in the designer's ink,
 * then stitched in stem stitch as it's sung: the narrator in madder wool, the
 * skeptic in walnut), `goldwork` (the chorus in couched gold thread that
 * glints in the raking sun), `sampler` (the prayer in cross stitch) and
 * `label` (the spoken lines on a printed museum wall label). This file switches
 * to them when they land, and no section changes. One look serves every
 * section; a section places the line (place, x, align) so it sits in the
 * composition: on clean linen or wall, never over a panel's caption, a museum
 * label or a figure's banderole.
 */
export const LIFE: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'bandRed' },
    duet: { font: 'roman', theme: 'bandInk' },
    choir: { font: 'serif', theme: 'bandGold' },
    spoken: { font: 'roman', theme: 'print' },
    whisper: { font: 'roman', theme: 'print', scale: 0.9 },
  },
};
