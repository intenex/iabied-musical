import type { SectionCtx } from '../../../song.ts';

/**
 * Read-along widths for the lines that would leave a lone word on their last row (round 3), keyed to the line's sung
 * text: fractions of the frame's width, 9:16 `p` / 16:9 `l`. A width holds while its line is on screen (the lyric
 * kit's window: from 0.4 s before the first word until the line leaves), so the line never re-wraps mid-read; each
 * entry's neighbours must be short enough to keep their own rows at it (they share the look while both show).
 * Hooked into the lyrics() of ch1, ch2 and final.
 */
export const LINE_WIDTH: { text: string; p?: number; l?: number }[] = [
  // 9:16: "LET THEM THINK I'M JUST A / LITTLE SMART" (at the default 0.86 it left SMART alone); the neighbours
  // "Sixteen hours, but I won't" (0.62 of the width) and "Just a little smart" stay on one row
  { text: "Let them think I'm just a little smart", p: 0.68 },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** the read-along width for the line on screen at t, or undefined (the kit's default) */
export function lineWidth(clock: SectionCtx['clock'], t: number, portrait: boolean): number | undefined {
  const ls = clock.lines;
  for (const e of LINE_WIDTH) {
    const v = portrait ? e.p : e.l;
    if (v === undefined) continue;
    const key = norm(e.text);
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      if (norm(l.text) !== key) continue;
      // the lyric kit's window (kit/lyrics.ts windowOf), with a frame of slack each side
      const first = l.words[0]?.t0 ?? l.t0;
      const last = l.words[l.words.length - 1];
      const end = Math.max(last?.t1 ?? l.t1, (last?.t0 ?? l.t0) + 0.25);
      const nx = ls[i + 1];
      const nextFirst = nx ? (nx.words[0]?.t0 ?? nx.t0) : Infinity;
      const vanish = Math.max(Math.min(end + 0.7, nextFirst - 0.3), end + 0.25);
      if (t >= first - 0.45 && t <= vanish + 0.05) return v;
    }
  }
  return undefined;
}
