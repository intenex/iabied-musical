import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 12 on screen (director-owned; docs/storyboard-12.md › The
 * voices on screen). No singer on screen: HER and HIM are the read-along, set
 * into the print like poem slips. Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...DAY, place: 'low' })     // over a pale print (ink on paper)
 *   lyrics: (ctx, t) => ({ ...NIGHT, place: 'low' })   // over a night print, the mind, the atlas
 *
 *   - HER (`lead`): the serif italic; HER first line (`spoken`) the same, smaller,
 *     like a print's dedication;
 *   - HIM (`duet`): the sans, the same treatment: two hands, two voices;
 *   - BOTH (`choir`): display caps.
 */
export const DAY: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'paper' },
    spoken: { font: 'serif', theme: 'paper', scale: 0.82 },
    duet: { font: 'sans', theme: 'paper' },
    choir: { font: 'display', theme: 'paper' },
  },
};

export const NIGHT: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'night' },
    spoken: { font: 'serif', theme: 'night', scale: 0.82 },
    duet: { font: 'sans', theme: 'night' },
    choir: { font: 'display', theme: 'night' },
  },
};

/** the default (the intro and v1 are day prints) */
export const VOICES = DAY;
