import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/ice-cream/score.ts';

/**
 * "Ice Cream" (No. 05) on the Cinema renderer.
 * Storyboard: docs/storyboard-05.md. Book brief: docs/book/05-ice-cream.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts.
 * The three choruses share a module (it reads ctx.id).
 */
const chorus = () => import('./sections/chorus.ts');

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'icecream-3d',
  title: 'Ice Cream',
  score,
  audio: { src: '/audio/ice-cream.m4a', timing: '/timing/ice-cream.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    ch1: chorus,
    v2: () => import('./sections/v2.ts'),
    pre: () => import('./sections/pre.ts'),
    ch2: chorus,
    v3: () => import('./sections/v3.ts'),
    aside: () => import('./sections/aside.ts'),
    bridge: () => import('./sections/bridge.ts'),
    ch3: chorus,
    outro: () => import('./sections/outro.ts'),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat ("look what's in the cold:" into ch1, the "(ice cream!)" tags,
  //    "skip the babies, see?", the pre's last "(We just don't care!)", Mink's
  //    "(I just don't care!)" into the aside), the earlier section keeps the
  //    screen until that line ends (+0.25 s), never past the next section's
  //    first word.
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
      // hold only while the overrunning line is still sounding (plus a breath),
      // and never past the next section's first word
      const holdUntil = Math.min(prevLast ? prevLast.t1 + 0.25 : 0, myFirst ? myFirst.t0 - LEAD : 0);
      if (myFirst && prevLast && prevLast.t1 > start && clock.t < holdUntil) return prev.id;
    }
    return clock.section.id;
  },
};
export default video;
