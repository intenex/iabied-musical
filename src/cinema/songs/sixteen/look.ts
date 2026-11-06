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
 *   - THE LOG (`spoken`): mono caps in the `printout` theme (ribbon-black ink on a
 *     torn-off strip of green-bar paper), the printout's voice. Where the printer is in
 *     shot, its printed line and the read-along agree word for word. (Sweep 8: it was the
 *     `ledger` theme's soft pale scrim, whose unsung words sat grey on grey over the panel,
 *     the timer and the contact sheet; I8's strip read best, so the whole voice takes it.)
 * Light against ink, script against dots, blue against green: they never look alike.
 */
export const VOICES: LyricLook = {
  // a new line waits until the old one has risen out of its way (sweep 8: the next line sat blurred under the last, as
  // a double image, for ~0.3 s at every line change: "SIXTEEN HOURS, I COULD SOLVE IT" over "SIXTEEN HOURS, BUT I WON'T")
  clearFirst: true,
  voices: {
    lead: { font: 'serif', theme: 'film' },
    spoken: { font: 'mono', theme: 'printout', scale: 1.15 },
  },
};

/** the choruses: Sable's hook in big light caps */
export const CHORUS: LyricLook = {
  clearFirst: true,
  voices: {
    ...VOICES.voices,
    lead: { font: 'display', theme: 'film' },
  },
};

/** the whispered bridge: the same light serif, a touch smaller and closer */
export const WHISPER: LyricLook = {
  clearFirst: true,
  voices: {
    ...VOICES.voices,
    lead: { font: 'serif', theme: 'film', scale: 0.9 },
  },
};
