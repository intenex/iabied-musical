import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/first-try/score.ts';
import { HANDOFF, pullIn } from './handoff.ts';

/**
 * "First Try" (No. 13) on the Cinema renderer: one red line sorts the song.
 * An engineer's squared notebook page on a desk, its red margin line THE GAP:
 * BEFORE on the left (things break, get fixed, get tried again; a TRIES
 * counter spins) and AFTER on the right (`TRY 1 OF 1`; a hand reaching across
 * comes back empty). In the choruses a photocopier turns the page into a punk
 * zine. Medium switches pinned to the page: a halftone clipping, a cyanotype,
 * embroidered mission patches and typed failure cards, letterpress, a brass
 * odometer, a woodcut alchemist, a constructivist poster for the shouted break.
 * Storyboard: docs/storyboard-13.md. Book brief: docs/book/13-first-try.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. Live progress: docs/progress/13-first-try.md.
 *
 * Builders: A intro + v1 + pre (the page, the gap, the counters) · B ch1 +
 * ch2 (the chorus kit: the copier, the ransom hook) · C v2 · D v3 · E br + final.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'try-3d',
  title: 'First Try',
  score,
  audio: { src: '/audio/first-try.m4a', timing: '/timing/first-try.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre: () => import('./sections/pre.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch2: () => import('./sections/ch2.ts'),
    v3: () => import('./sections/v3.ts'),
    br: () => import('./sections/br.ts'),
    final: () => import('./sections/final.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10–12):
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  //  - the choruses' last word holds the cut (handoff.ts HANDOFF: the chorus's card used to ride the cut into the verse).
  sectionAt(clock) {
    const LEAD = HANDOFF.lead;
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    const next = secs[i + 1];
    if (next) {
      const first = clock.linesIn(next.id)[0];
      const at = pullIn(clock, clock.section.id, next.id) ?? Infinity;
      if (first && first.t0 < clock.T(next.bar) && clock.t >= at) return next.id;
    }
    const prev = secs[i - 1];
    if (prev) {
      const myFirst = clock.linesIn(clock.section.id)[0];
      const prevLines = clock.linesIn(prev.id);
      const prevLast = prevLines[prevLines.length - 1];
      const start = clock.T(clock.section.bar);
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? (pullIn(clock, prev.id, clock.section.id) ?? myFirst.t0 - LEAD) : 0);
      if (myFirst && prevLast && prevLast.t1 > start && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
