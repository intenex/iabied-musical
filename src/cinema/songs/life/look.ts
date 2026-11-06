import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 19 on screen (director-owned; docs/storyboard-19.md › The
 * voices on screen). Every section's lyrics() hook spreads this:
 *
 *   lyrics: (ctx, t) => ({ ...LIFE, place: 'low' })
 *
 * The kit's needlework grounds (kit/lyrics.ts › NEEDLE): every line is a strip
 * of linen tape pinned to the scene; each word is the designer's brown ink
 * drawing until it's sung, then the needle works it left to right:
 *   - THE NARRATOR, sung (`lead`, female): stem stitch in madder wool, upright
 *     (`woolUp` on `stitchRed`; sweep 8: in the heavy italic an l read as an f,
 *     "launch" as "faunch", and b as 6);
 *   - THE SKEPTIC (`duet`, male): stem stitch in walnut wool, upright
 *     (`woolUp` on `stitchInk`): the two differ by colour;
 *   - BOTH TOGETHER and THE CHOIR (`choir`: the choruses, "You're not alone!",
 *     "Live well!", the prayer): dark gold letters on a parchment banderole
 *     (`serif` on `bandGold`, sweep 8: legible at a glance); the prayer's section
 *     may switch its lines to cross stitch (`sampler`);
 *   - THE NARRATOR, spoken over the held chord (`spoken`) and whispered at the
 *     very end (`whisper`): Fraunces upright on a printed slip, the museum
 *     label's voice (`roman` on `print`).
 * One look serves every
 * section; a section places the line (place, x, align) so it sits in the
 * composition: on clean linen or wall, never over a panel's caption, a museum
 * label or a figure's banderole.
 */
export const LIFE: LyricLook = {
  // a line waits for the one before it to leave: "Live well!" crossed "Bathe the children" on one banderole (196.2-196.9)
  clearFirst: true,
  voices: {
    lead: { font: 'woolUp', theme: 'stitchRed' },
    duet: { font: 'woolUp', theme: 'stitchInk' },
    // sweep 8: the choir on a gold-lettered banderole (bandGold). Couched gold thread on the linen tape (goldwork) measured 1.5:1, words nobody could read at a glance
    choir: { font: 'serif', theme: 'bandGold', scale: 1.14 },
    spoken: { font: 'roman', theme: 'print' },
    whisper: { font: 'roman', theme: 'print', scale: 0.9 },
  },
};
