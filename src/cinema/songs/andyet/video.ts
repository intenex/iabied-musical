import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/and-yet/score.ts';

/**
 * "And Yet" (No. 02) on the Cinema renderer.
 * Storyboard: docs/storyboard-02.md. Book brief: docs/book/02-and-yet.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts.
 * The three choruses share a module (it reads ctx.id).
 */
const chorus = () => import('./sections/chorus.ts');

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'andyet-3d',
  title: 'And Yet',
  score,
  audio: { src: '/audio/and-yet.m4a', timing: '/timing/and-yet.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre.ts'),
    ch1: chorus,
    v2: () => import('./sections/v2.ts'),
    ch2: chorus,
    bridge: () => import('./sections/bridge.ts'),
    ch3: chorus,
    outro: () => import('./sections/outro.ts'),
  },
  // a sung pickup pulls the next section in ahead of its downbeat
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
