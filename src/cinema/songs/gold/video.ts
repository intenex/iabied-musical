import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/lead-into-gold/score.ts';
import type { CinemaSection } from '../../song.ts';
import { handoffLook } from './look.ts';

/** every section's lyric look gains the hand-off's `goneBy` (look.ts › handoffLook), unless it sets its own */
const handed = (m: Promise<{ default: CinemaSection }>) =>
  m.then((mod) => {
    const sec = mod.default;
    const lyrics = sec.lyrics;
    return { ...mod, default: { ...sec, lyrics: lyrics && ((ctx, t) => { const l = lyrics(ctx, t); return l ? { ...handoffLook(ctx, t, l), ...l } : l; }) } as CinemaSection };
  });

/**
 * "Lead Into Gold" (No. 15) on the Cinema renderer: a hand-coloured engraved
 * alchemy book from about 1617, with movable paper parts, read on a desk by
 * candle and window light. Its plates tell the parable (the King's decree and
 * his rule that a failure hangs the whole town, the brother who feels close,
 * the sister who says no one wins but Death); its movable parts argue (the
 * crucible's HOW GOLD IT LOOKS volvelle against the PROTONS 82 wheel that never
 * moves); its second chapter, printed in the same engraving, shows today's AI
 * makers talking exactly like alchemists, and rocket four. The payoff: the
 * fold-out atom smasher (82 → 79, at a cost far more than it's worth) and the
 * dial turned over, its thread tied to nothing.
 * Storyboard: docs/storyboard-15.md. Book brief: docs/book/15-lead-into-gold.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/15-lead-into-gold.md.
 *
 * Builders: A intro + v1 (the book, the town) · B ch1 + death1 + ch2 + death2
 * (the crucible, Death) · C v2 (the paper figures) · D alch + rocket · E final + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'gold-3d',
  title: 'Lead Into Gold',
  score,
  audio: { src: '/audio/lead-into-gold.m4a', timing: '/timing/lead-into-gold.json' },
  samples: 8,
  sections: {
    intro: () => handed(import('./sections/intro.ts')),
    v1: () => handed(import('./sections/v1.ts')),
    ch1: () => handed(import('./sections/ch1.ts')),
    death1: () => handed(import('./sections/death1.ts')),
    v2: () => handed(import('./sections/v2.ts')),
    ch2: () => handed(import('./sections/ch2.ts')),
    death2: () => handed(import('./sections/death2.ts')),
    alch: () => handed(import('./sections/alch.ts')),
    rocket: () => handed(import('./sections/rocket.ts')),
    final: () => handed(import('./sections/final.ts')),
    outro: () => handed(import('./sections/outro.ts')),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–13):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  sectionAt(clock) {
    const LEAD = 0.12;
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    const next = secs[i + 1];
    if (next) {
      const first = clock.linesIn(next.id)[0];
      if (first && first.t0 < clock.T(next.bar) && clock.t >= first.t0 - LEAD) return next.id;
    }
    const prev = secs[i - 1];
    if (prev) {
      const myFirst = clock.linesIn(clock.section.id)[0];
      const prevLines = clock.linesIn(prev.id);
      const prevLast = prevLines[prevLines.length - 1];
      const start = clock.T(clock.section.bar);
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? myFirst.t0 - LEAD : 0);
      if (myFirst && prevLast && prevLast.t1 > start && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
