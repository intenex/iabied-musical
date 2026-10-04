import type { LyricLook } from '../../kit/lyrics.ts';

/**
 * The voices of No. 14 on screen (director-owned; docs/storyboard-14.md › The
 * voices on screen). Every section's lyrics() hook spreads one of these:
 *
 *   lyrics: (ctx, t) => ({ ...ROOM, place: 'low' })    // over the control room, the core, dark shots
 *   lyrics: (ctx, t) => ({ ...MANUAL, place: 'low' })  // over the operating manual's paper plates
 *
 *   - THE ENGINEER, spoken (`spoken`): typewritten on the control room's
 *     printout strip (`mono` on the `printout` slip), one sentence per card,
 *     legible over dark panels and paper alike (director, 2026-10-04: the
 *     `paper` theme left grey type on the dark room). A section may override
 *     it where the line is set on a printed page (e.g. the outro's catalogue);
 *   - THE ENGINEER, sung (`lead`): engraved-label sans, light over the room
 *     (`night`) or ink on the manual (`paper`);
 *   - THE GAUGE (`duet`): glowing nixie-orange display caps (`fire`).
 */
export const ROOM: LyricLook = {
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'sans', theme: 'night' },
    duet: { font: 'display', theme: 'fire' },
  },
};

export const MANUAL: LyricLook = {
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'sans', theme: 'paper' },
    duet: { font: 'display', theme: 'fire' },
  },
};
