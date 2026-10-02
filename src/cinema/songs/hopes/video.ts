import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/hopes-and-copes/score.ts';

/**
 * "Hopes and Copes" (No. 07) on the Cinema renderer: the Office of Hopes &
 * Copes. Storyboard: docs/storyboard-07.md. Book brief:
 * docs/book/07-hopes-and-copes.md. Edit map: ./EDIT.md. Every word on screen:
 * ./copy.ts. The two lyric voices: ./look.ts. Colours: ./palette.ts.
 *
 * Builders: A intro + v1 (office, letter, stamp heroes) · B v2 + v3 (theatre,
 * silhouettes) · C v4 + ch (cabinet) · D patter + interlude · E final + coda.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'hopes-3d',
  title: 'Hopes and Copes',
  score,
  audio: { src: '/audio/hopes-and-copes.m4a', timing: '/timing/hopes-and-copes.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    v2: () => import('./sections/v2.ts'),
    v3: () => import('./sections/v3.ts'),
    v4: () => import('./sections/v4.ts'),
    ch: () => import('./sections/chorus.ts'),
    patter: () => import('./sections/patter.ts'),
    interlude: () => import('./sections/interlude.ts'),
    final: () => import('./sections/final.ts'),
    coda: () => import('./sections/coda.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  sectionAt(clock) {
    const LEAD = 0.12;
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    // the announcement keeps the screen through the bars before the chorus's
    // first proposition; v1 takes over just ahead of its first word
    if (clock.section.id === 'v1') {
      const first = clock.linesIn('v1')[0];
      if (first && clock.t < first.t0 - LEAD) return 'intro';
    }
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
