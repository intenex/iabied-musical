import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/point-a-stick/score.ts';

/**
 * "Point a Stick" (No. 08) on the Cinema renderer: the lit circle, a codex
 * world of painted bark paper on a night beach in 1519, and a lattice ship of
 * light from the dark. Storyboard: docs/storyboard-08.md. Book brief:
 * docs/book/08-point-a-stick.md. Edit map: ./EDIT.md. Every word on screen:
 * ./copy.ts. The two singers' lyric looks: ./look.ts. Colours: ./palette.ts.
 * Live progress: docs/progress/08-point-a-stick.md.
 *
 * Builders: A intro + v1 (shore, codex heroes) · B pre + ch1 (ship, stick) ·
 * C v2a + v2b (forge, boards) · D ch2 + final + outro · E br1 + br2 (signals).
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'stick-3d',
  title: 'Point a Stick',
  score,
  audio: { src: '/audio/point-a-stick.m4a', timing: '/timing/point-a-stick.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre: () => import('./sections/pre.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v2a: () => import('./sections/v2a.ts'),
    v2b: () => import('./sections/v2b.ts'),
    ch2: () => import('./sections/ch2.ts'),
    br1: () => import('./sections/br1.ts'),
    br2: () => import('./sections/br2.ts'),
    final: () => import('./sections/final.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - the intro keeps the screen until v1's first word (the ship is still drawing);
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat, the earlier section keeps the screen until that line ends
  //    (+0.25 s), never past the next section's first word.
  sectionAt(clock) {
    const LEAD = 0.12;
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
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
