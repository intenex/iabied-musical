import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 12 on screen (director-owned; docs/storyboard-12.md › The
 * voices on screen). No singer on screen: HER and HIM are the read-along, set
 * into the print like poem slips. Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...DAY, place: 'low' })          // on a print: sumi on a printed poem slip (washi)
 *   lyrics: (ctx, t) => ({ ...NIGHT_PRINT, place: 'low' })  // on a night print: the slip in dark ink, pale text
 *   lyrics: (ctx, t) => ({ ...NIGHT, place: 'low' })        // off the print: the mind, the atlas (no slip)
 *
 *   - HER (`lead`): the serif italic; HER first line (`spoken`) the same, smaller,
 *     like a print's dedication;
 *   - HIM (`duet`): the sans, the same treatment: two hands, two voices;
 *   - BOTH (`choir`): display caps.
 */
export const DAY: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'washi' },
    spoken: { font: 'serif', theme: 'washi', scale: 0.82 },
    duet: { font: 'sans', theme: 'washi' },
    choir: { font: 'display', theme: 'washi' },
  },
};

export const NIGHT_PRINT: LyricLook = {
  voices: {
    lead: { font: 'serif', theme: 'washiNight' },
    spoken: { font: 'serif', theme: 'washiNight', scale: 0.82 },
    duet: { font: 'sans', theme: 'washiNight' },
    choir: { font: 'display', theme: 'washiNight' },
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
