import type { LyricLook } from '../../kit/lyrics.ts';

/** how long the empty label or strip takes to grow for a longer line (s): one line swaps for the next nearly in place, with
 *  no blank strip on screen for a beat (the kit's default 0.2 s read as a glitch at every long line; sweep 8) */
export const SWAP_EASE = 0.07;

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
 *   - THE ENGINEER, sung (`lead`): an engraved traffolyte label over the room
 *     (`plate` on `traffolyte`: white caps cut through a black strip held by two
 *     screws, each word filling with lamp light as it's sung, the room's own
 *     SPEED / NARROW MARGINS plates; critic-w2 #6, kit LABEL), or ink on the
 *     manual's paper (`paper`);
 *   - THE GAUGE (`duet`): glowing nixie-orange display caps (`fire`).
 */
export const ROOM: LyricLook = {
  swapEase: SWAP_EASE,
  voices: {
    spoken: { font: 'mono', theme: 'printout' },
    lead: { font: 'plate', theme: 'traffolyte' },
    duet: { font: 'display', theme: 'fire' },
  },
};

/**
 * The sung verses (v1, v2, v3 spread this, not ROOM): ROOM with the label kept LABEL_ROOM px (at 1080) clear of the
 * frame's sides and top (kit `frameRoom`). The strip reaches 72 px past its words each side (the screws), so at the
 * kit's 9:16 width (0.86) a long line's strip came within ~4 px of the frame's edges; now it wraps narrower. Not on
 * ROOM itself: the printout strip (spoken: intro, def, build) keeps its own phone width (PHONE_PRINTOUT).
 */
export const LABEL_ROOM = 64;
export const SUNG: LyricLook = { ...ROOM, frameRoom: LABEL_ROOM };

export const MANUAL: LyricLook = {
  swapEase: SWAP_EASE,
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
