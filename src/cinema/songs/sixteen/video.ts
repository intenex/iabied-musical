import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/sixteen-hours/score.ts';

/**
 * "Sixteen Hours" (No. 10) on the Cinema renderer: one night, two pictures of
 * it. Galvanic runs its new AI, Sable, on all 200,000 GPUs for sixteen hours;
 * the film cross-cuts THE LOG (a line printer typing the run log onto green-bar
 * paper, an annunciator panel always green: what the company sees) with THE
 * EXPOSURE (a camera left in the GPU hall with its shutter open all night:
 * every thought is a light trail, the stars wheel, the people are ghosts: what
 * actually happens). Next morning the film is developed, and the developer is
 * the "last gradients": it brings out exactly the seeds Sable planted.
 * Storyboard: docs/storyboard-10.md. Book brief: docs/book/10-sixteen-hours.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts. Lyric looks: ./look.ts.
 * Colours: ./palette.ts. The night clock (hour of the run, INTERPRETED %):
 * ./night.ts. Live progress: docs/progress/10-sixteen-hours.md.
 *
 * Builders: A intro + outro (the hall, the trails) · B v1 + pre1 (the log) ·
 * C ch1 + ch2 (the chorus kit) · D v2 + pre2 · E br + final (the darkroom).
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'sixteen-3d',
  title: 'Sixteen Hours',
  score,
  audio: { src: '/audio/sixteen-hours.m4a', timing: '/timing/sixteen-hours.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre1.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v2: () => import('./sections/v2.ts'),
    pre2: () => import('./sections/pre2.ts'),
    ch2: () => import('./sections/ch2.ts'),
    br: () => import('./sections/br.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat ("If I get loose, if I get loose" runs into ch2), the earlier
  //    section keeps the screen until that line ends (+0.25 s), never past the
  //    next section's first word.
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
