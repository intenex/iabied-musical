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
