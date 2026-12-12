import type { LyricLook } from '../../kit/lyrics.ts';
import type { SectionCtx } from '../../song.ts';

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
 *
 * `clearFirst` on all of them (sweep 8): a line hands over to the next without the two ever printing over each other. The kit's
 * default let the next line ghost in under the old one on one slip, for ~0.2 s word over word (br's "... ONCE GREW" / "UNTIL IT
 * WRAPS ...", 204.5, 9:16). The slip now stays and swaps its words (docs/09-lyrics.md, clearFirst).
 */
export const DAY: LyricLook = {
  clearFirst: true,
  noGap: true, // the kit: no frame of a swap shows the slip with neither line (196.60, 201.07, 204.43)
  voices: {
    lead: { font: 'serif', theme: 'washi' },
    spoken: { font: 'serif', theme: 'washi', scale: 0.82 },
    duet: { font: 'sans', theme: 'washi' },
    choir: { font: 'display', theme: 'washi' },
  },
};

export const NIGHT_PRINT: LyricLook = {
  clearFirst: true,
  noGap: true, // the kit: no frame of a swap shows the slip with neither line (196.60, 201.07, 204.43)
  voices: {
    lead: { font: 'serif', theme: 'washiNight' },
    spoken: { font: 'serif', theme: 'washiNight', scale: 0.82 },
    duet: { font: 'sans', theme: 'washiNight' },
    choir: { font: 'display', theme: 'washiNight' },
  },
};

export const NIGHT: LyricLook = {
  clearFirst: true,
  voices: {
    lead: { font: 'serif', theme: 'night' },
    spoken: { font: 'serif', theme: 'night', scale: 0.82 },
    duet: { font: 'sans', theme: 'night' },
    choir: { font: 'display', theme: 'night' },
  },
};

/**
 * The choruses' long line in 16:9 (review-c item 1): the kit breaks lines greedily at its default width, so
 * "The world goes on without you, just a little while" left WHILE alone on line 2. While that line is up
 * (keyed by its text, from just before it appears until it has gone), 16:9 narrows the line width so it
 * breaks after "you," as 9:16 does: THE WORLD GOES ON WITHOUT YOU, / JUST A LITTLE WHILE. The lines on
 * either side ("Machines doubling every day", "Then doubling every hour") are short and fit either width.
 */
export const CHORUS_BREAK_L = { line: 'The world goes on without you, just a little while', width: 0.5, before: 0.6, after: 1.0 };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

/** ch1 and ch2's read-along: DAY, low; in 16:9 the long line breaks after "you," (CHORUS_BREAK_L) */
export function chorusLook(ctx: SectionCtx, t: number): LyricLook {
  const look: LyricLook = { ...DAY, place: 'low' };
  if (ctx.cin.portrait) return look;
  const b = CHORUS_BREAK_L;
  const l = (ctx.clock.linesIn(ctx.id) as { text: string; t0: number; t1: number }[]).find((x) => norm(x.text) === norm(b.line));
  return l && t >= l.t0 - b.before && t <= l.t1 + b.after ? { ...look, width: b.width } : look;
}

/** the default (the intro and v1 are day prints) */
export const VOICES = DAY;
