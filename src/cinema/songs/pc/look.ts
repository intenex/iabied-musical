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

/**
 * 9:16: the engineer's typed printout strip (`spoken`) is set `scale` larger on a phone, on a strip up to `width` of the
 * frame (unless the shot sets its own width), so its two-line cards keep their breaks ("THE TEST HAS FAILED THREE TIMES. /
 * NOBODY WANTS A FOURTH.": at 1.3 it went to three lines with a widow; at 0.92 the strip's paper touched the frame's sides). Review-c No. 14 item 4: its capitals were
 * ~13-15 px tall at 720x1280, the smallest lyric type in the film, and it tells the story of the night (the intro, the
 * definitions, the build); now ~17-18 px. 16:9 keeps its size. Applied by phonePrintout() in intro.ts, def.ts, build.ts.
 */
export const PHONE_PRINTOUT = { scale: 1.1, width: 0.88 };

/** a section's look with the printout strip at its phone size in 9:16 (16:9 unchanged) */
export function phonePrintout(look: LyricLook | null | undefined, portrait: boolean): LyricLook | null | undefined {
  const v = look?.voices?.spoken;
  if (!look || !portrait || !v) return look;
  return { ...look, width: look.width ?? PHONE_PRINTOUT.width, voices: { ...look.voices, spoken: { ...v, scale: (v.scale ?? 1) * PHONE_PRINTOUT.scale } } };
}
