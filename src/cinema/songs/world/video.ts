import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/the-world-doesnt-end-when-you-die/score.ts';

/**
 * "The World Doesn't End When You Die" (No. 12) on the Cinema renderer:
 * "Views of the Same Wire", a woodblock print series of one view (birds on a
 * wire, a field, a factory, the sun) as the world ends behind it. Each print
 * is numbered, titled in a cartouche and sealed; between the views, the
 * story goes inside the AI's mind (v2), down to the scale of cells (v3), along
 * the three routes to black and out to every star (br), and into an alien
 * star atlas with a region inked out (bd). It ends on the Coda.
 * Storyboard: docs/storyboard-12.md. Book brief:
 * docs/book/12-the-world-doesnt-end-when-you-die.md. Edit map: ./EDIT.md.
 * Every word on screen: ./copy.ts. Lyric looks: ./look.ts. Colours:
 * ./palette.ts. Live progress: docs/progress/12-the-world-doesnt-end-when-you-die.md.
 *
 * Builders: A intro + v1 (the view, the woodblock look) · B v2 + ch1 (the
 * doubling counters, the chorus kit) · C v3 + ch2 · D br · E bd + outro.
 */
const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'world-3d',
  title: "The World Doesn't End When You Die",
  score,
  audio: { src: '/audio/the-world-doesnt-end-when-you-die.m4a', timing: '/timing/the-world-doesnt-end-when-you-die.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    v2: () => import('./sections/v2.ts'),
    ch1: () => import('./sections/ch1.ts'),
    v3: () => import('./sections/v3.ts'),
    ch2: () => import('./sections/ch2.ts'),
    br: () => import('./sections/br.ts'),
    bd: () => import('./sections/bd.ts'),
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines (as Nos. 10 and 11):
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
