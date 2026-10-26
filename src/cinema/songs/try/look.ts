import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 13 on screen (director-owned; docs/storyboard-13.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })   // over the page (ink on paper)
 *   lyrics: (ctx, t) => ({ ...SPACE, place: 'low' })    // over space, the datacenter, dark shots
 *   lyrics: (ctx, t) => ({ ...CHORUS, place: 'high' })  // the choruses (display caps)
 *
 *   - THE NARRATOR (`lead`): the house sans, bold, in ink on paper (`paper`) or
 *     light over dark (`night`); in the choruses, display caps;
 *   - THE GANG (`choir`): display caps in the `red` theme, a rubber stamp or a poster slab;
 *   - the echo (`backing`, "(First try!)"): the small serif echo.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'sans', theme: 'paper' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'paper' },
  },
};

export const SPACE: LyricLook = {
  voices: {
    lead: { font: 'sans', theme: 'night' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'night' },
  },
};

export const CHORUS: LyricLook = {
  voices: {
    lead: { font: 'display', theme: 'paper' },
    choir: { font: 'display', theme: 'red' },
    backing: { theme: 'paper' },
  },
};

/**
 * The choruses' read-along max width (fraction of the frame width; `undefined` = the kit's default), one value through
 * ch1, ch2 and the final so no line re-wraps at a cut. 9:16: at the kit's 0.86 the hook broke as "NO SECOND SHOT, NO
 * DO-OVERS, NO / REWIND!" (review-c). The kit wraps greedily, so it can't break after "SHOT,"; this width breaks it
 * after "DO-OVERS," ("… DO-OVERS, / NO REWIND!") and keeps "IT'S GOTTA WORK ON THE FIRST TRY!" on one row. The
 * window is narrow: the display caps' row widths (measured as kit/lyrics.ts layout() does) are IT'S … TRY! 0.7709,
 * NO SECOND … DO-OVERS, 0.6994 and … DO-OVERS, NO 0.7745, so it must stay in [0.771, 0.7745). If a chorus line's words,
 * the display font or its size change, re-measure (13.md › round 3 has the script) and check the 9:16 frames.
 */
export const CHORUS_LYRIC_W = { l: undefined as number | undefined, p: 0.7727 };
/** CHORUS_LYRIC_W for this aspect */
export const chorusLyricW = (portrait: boolean) => (portrait ? CHORUS_LYRIC_W.p : CHORUS_LYRIC_W.l);
