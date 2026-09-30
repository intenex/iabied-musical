import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/easy-call/score.ts';

/**
 * "Easy Call" (No. 01, the overture) on the Cinema renderer.
 * Storyboard: docs/storyboard-01.md. Book brief: docs/book/01-easy-call.md.
 * Guide: docs/07-cinema.md. The three choruses share a module (it reads
 * ctx.id), as do the two pre-choruses.
 */
const chorus = () => import('./sections/chorus.ts');
const pre = () => import('./sections/pre.ts');

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'easy-3d',
  title: 'Easy Call',
  score,
  audio: { src: '/audio/easy-call.m4a', timing: '/timing/easy-call.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: pre,
    ch1: chorus,
    v2: () => import('./sections/v2.ts'),
    pre2: pre,
    ch2: chorus,
    bridge: () => import('./sections/bridge.ts'),
    break: () => import('./sections/break.ts'),
    ch3: chorus,
    outro: () => import('./sections/outro.ts'),
  },
  // a sung pickup ("It's an…", the first whispered "Normality") pulls the next
  // section in ahead of its downbeat
  sectionAt(clock) {
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    const next = secs[i + 1];
    if (next) {
      const first = clock.linesIn(next.id)[0];
      if (first && first.t0 < clock.T(next.bar) && clock.t >= first.t0 - 0.12) return next.id;
    }
    return clock.section.id;
  },
};
export default video;
