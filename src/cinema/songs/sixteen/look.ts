import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 10 on screen (director-owned; docs/storyboard-10.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })    // verses, pre-choruses, bridge, intro/outro
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })   // the three choruses
 *   lyrics: (ctx, t) => ({ ...WHISPER, place: 0.62 })    // the whispered bridge, close
 *
 *   - SABLE (`lead`): light, in the `film` theme (white-hot core, Cherenkov-blue
 *     glow, red halation fringe): the serif italic, like a light pen writing;
 *     in the choruses, big display caps, still `film`;
 *   - THE LOG (`spoken`): mono caps in the `ledger` theme (ribbon-black ink on a
 *     strip of green-bar paper), the printout's voice. Where the printer is in
 *     shot, its printed line and the read-along agree word for word.
 * Light against ink, script against dots, blue against green: they never look alike.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'film' },
    spoken: { font: 'mono', theme: 'ledger', scale: 1.15 },
  },
};

/** the choruses: Sable's hook in big light caps */
export const CHORUS: LyricLook = {
  voices: {
    ...VOICES.voices,
    lead: { font: 'display', theme: 'film' },
  },
};

/** the whispered bridge: the same light serif, a touch smaller and closer */
export const WHISPER: LyricLook = {
  voices: {
    ...VOICES.voices,
    lead: { font: 'serif', theme: 'film', scale: 0.9 },
  },
};
