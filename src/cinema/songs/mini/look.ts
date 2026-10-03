import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 11 on screen (director-owned; docs/storyboard-11.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })    // verses, pre-chorus, bridge, intro/outro
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })   // the three choruses
 *
 *   - SABLE (`lead`): the house sans in the `orb` theme (pearl core, lilac
 *     glow, coral and Cherenkov-blue fringes: the blue core shows at the edge
 *     of every word). The assistant's voice, friendly and clean. Choruses:
 *     display caps, still `orb`.
 *   - SABLE whispering (`whisper`): the serif italic, smaller and closer, in
 *     the same theme: the voice behind the product.
 *   - THE AI DOCTOR (`duet`): the sans in a cool clinical white (`night`).
 *   - THE LOG (`spoken`): mono caps in the `printout` theme (No. 10's ledger ink on a torn-off strip of green-bar paper, since it plays over dark scenes here), so
 *     the two films' narrators match.
 *   - echoes (`backing`, "(mini)", "(I know)", "(just a tool)"): the small
 *     serif echo, `orb`.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'sans', theme: 'orb' },
    whisper: { font: 'serif', theme: 'orb', scale: 0.88 },
    duet: { font: 'sans', theme: 'night' },
    spoken: { font: 'mono', theme: 'printout', scale: 1.1 },
    backing: { theme: 'orb' },
  },
};

/** the choruses: Sable-mini's hook in big display caps */
export const CHORUS: LyricLook = {
  voices: {
    ...VOICES.voices,
    lead: { font: 'display', theme: 'orb' },
  },
};
