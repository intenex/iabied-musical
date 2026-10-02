import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The two voices of No. 07 on screen (director-owned; docs/storyboard-07.md ›
 * The two voices on screen). Every section's lyrics() hook spreads VOICES into
 * its look so the male chorus and the solo debunker never look alike:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })
 *   lyrics: (ctx, t) => ({ ...VOICES_ON_PAPER, place: 0.62 })   // a card fills the frame
 *
 *   - THE CHORUS (`choir`, humanity hoping): letterpress caps (display);
 *   - THE DEBUNKER (`lead`) and the spoken lines (`spoken`): the serif italic.
 */
export const VOICES: LyricLook = {
  voices: {
    choir: { font: 'display', theme: 'night' },
    lead: { font: 'serif', theme: 'night' },
    spoken: { font: 'serif', theme: 'night', scale: 0.9 },
  },
};

/** the same voices, inked onto paper (when a lit card or the blotter is behind the words) */
export const VOICES_ON_PAPER: LyricLook = {
  voices: {
    choir: { font: 'display', theme: 'paper' },
    lead: { font: 'serif', theme: 'paper' },
    spoken: { font: 'serif', theme: 'paper', scale: 0.9 },
  },
};
