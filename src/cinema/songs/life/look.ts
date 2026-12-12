import type { LyricLook, LyricTheme } from '../../kit/lyrics.ts';

/**
 * THE SPOKEN LINES ON THE FILM'S OWN TAPE (sweep 10 round 8; critic 8 defect 6, critic 4 #8): the narrator's two
 * spoken lines ("But we will not put our last hope in doing nothing.", 236.4-240.1; the whispered "And win.",
 * 280.8-283.7) sat on a flat white printed slip, the one piece of type in the film that was not linen, ribbon or
 * thread (in the needle macro it lay on the most hand-made image of the film). Now they are on the same pinned linen
 * tape as every sung line, worked in the narrator's madder (`theme`), and keep their own voice by the face: Fraunces
 * upright (`roman`) where the sung narrator is the stitched `woolUp`. `theme` 'stitchInk' = walnut, the skeptic's.
 * `on: false` (or `--q "&wlslip=0"`) = the printed slip. A/B: `--q "&wlslip=ink"`.
 */
export const SPOKEN_TAPE: { on: boolean; theme: LyricTheme } = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlslip') : null;
  return { on: q !== '0', theme: q === 'ink' ? 'stitchInk' : 'stitchRed' };
})();
const SPOKEN_THEME: LyricTheme = SPOKEN_TAPE.on ? SPOKEN_TAPE.theme : 'print';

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
 *     very end (`whisper`): Fraunces upright worked in madder on the same
 *     linen tape (`roman` on `stitchRed`, SPOKEN_TAPE above; it was a printed
 *     slip, `print`, until sweep 10 round 8).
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
    spoken: { font: 'roman', theme: SPOKEN_THEME },
    whisper: { font: 'roman', theme: SPOKEN_THEME, scale: 0.9 },
  },
};
