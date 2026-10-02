import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The two singers of No. 08 on screen (director-owned; docs/storyboard-08.md ›
 * The voices on screen). Every section's lyrics() hook spreads VOICES into its
 * look so the lookout and the skeptic never look alike:
 *
 *   lyrics: (ctx, t) => ({ ...VOICES, place: 'low' })
 *   lyrics: (ctx, t) => ({ ...VOICES_ON_PAPER, place: 0.62 })   // lit paper fills the frame
 *
 *   - THE LOOKOUT (`lead`, `spoken`): the serif italic, cool `night` (her words
 *     glow lattice blue: she sees what's coming);
 *   - THE SKEPTIC (`duet`): the bold sans, warm `fire` (he trusts only the circle);
 *   - the choir (`choir`): display caps.
 * Each singer's codex speech scroll (heroes/ps-codex.ts) says who is singing
 * whenever they're in frame.
 */
export const VOICES: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'night' },
    spoken: { font: 'serif', theme: 'night', scale: 0.9 },
    duet: { font: 'sans', theme: 'fire' },
    choir: { font: 'display', theme: 'night' },
  },
};

/** the same voices inked onto lit paper (when an amate sheet or a card is behind the words) */
export const VOICES_ON_PAPER: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'paper' },
    spoken: { font: 'serif', theme: 'paper', scale: 0.9 },
    duet: { font: 'sans', theme: 'paper' },
    choir: { font: 'display', theme: 'paper' },
  },
};
