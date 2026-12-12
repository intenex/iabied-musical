import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 09 on screen (director-owned; docs/storyboard-09.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these looks
 * so the hostess and the skeptic never look alike:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })        // verses, bridge, outro
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })       // the three choruses
 *   lyrics: (ctx, t) => ({ ...VOICES_ON_PAPER, place: 0.6 }) // light set behind the words
 *
 *   - THE HOSTESS (`lead`): the serif italic in showbiz `gold`; in the
 *     choruses her hook is display caps, still gold (the colour says who);
 *   - MR. SOBERSKEPTIC (`duet`): the bold sans in cool cream (`night`);
 *   - THE ANNOUNCER (`spoken`): display caps, cream, a little smaller;
 *   - the backing singers (`choir`): display caps, cream; their bracketed
 *     answers (`backing`) use the small serif echo.
 * The singing puppet lip-syncs in frame wherever possible (heroes/qz-puppets.ts).
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'gold' },
    duet: { font: 'sans', theme: 'night' },
    spoken: { font: 'display', theme: 'night', scale: 0.86 },
    choir: { font: 'display', theme: 'night' },
    backing: { theme: 'night' },
  },
};

/** the choruses: the hostess's hook in big gold caps */
export const CHORUS: LyricLook = {
  voices: {
    ...VOICES.voices,
    lead: { font: 'display', theme: 'gold' },
  },
};
/** the hook sung twice ("Could a superintelligence do that?" ... "(Do that!)" ... the same line again): with this
 *  look the repeat cross-fades in place and its highlight starts over (the kit's `repeatInPlace`). Stacked as any two
 *  lines are, the first copy blurred out upward while the same words faded in under it: two ghost copies for a third
 *  of a second (23.3-23.7, 77.3; sweep 10 r8, critic row 5). Used by chorus 1 (both aspects) and chorus 2 in 16:9.
 *  NOT by chorus 2 in 9:16 or the final: there a cut that moves the read-along falls between the two copies, and
 *  with the option on the FIRST copy changes (9:16: it isn't drawn at all, 75.0-77.0 and 151.7-154.1); measure with
 *  tools/mvqa/kitdiff.sh before widening it. `&qzrepeat=0` on the studio URL shows the old hand-over. */
const REPEAT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzrepeat') !== '0';
export const CHORUS_REPEAT: LyricLook = REPEAT_ON ? { ...CHORUS, repeatInPlace: true } : CHORUS;

/** the same voices inked dark when a light set is behind the words (daylight lawn, newsprint) */
export const VOICES_ON_PAPER: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'paper' },
    duet: { font: 'sans', theme: 'paper' },
    spoken: { font: 'display', theme: 'paper', scale: 0.86 },
    choir: { font: 'display', theme: 'paper' },
    backing: { theme: 'paper' },
  },
};
