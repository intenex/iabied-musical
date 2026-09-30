import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/grown-not-crafted/score.ts';

/**
 * "Grown, Not Crafted" on the Cinema renderer. One module per section; the
 * three choruses share a module (it reads ctx.id), as do the three drops.
 * Storyboard: docs/storyboard-03.md. Guide: docs/07-cinema.md.
 */
const chorus = () => import('./sections/chorus.ts');
const drop = () => import('./sections/drop.ts');

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'grown-3d',
  title: 'Grown, Not Crafted',
  score,
  audio: { src: '/audio/grown-not-crafted.m4a', timing: '/timing/grown-not-crafted.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/intro.ts'),
    v1: () => import('./sections/v1.ts'),
    pre1: () => import('./sections/pre1.ts'),
    ch1: chorus,
    drop1: drop,
    v2: () => import('./sections/v2.ts'),
    pre2: () => import('./sections/pre2.ts'),
    ch2: chorus,
    drop2: drop,
    bridge: () => import('./sections/bridge.ts'),
    ch3: chorus,
    drop3: drop,
    outro: () => import('./sections/outro.ts'),
  },
  // a sung pickup ("It talks") pulls the chorus in ahead of its downbeat
  sectionAt(clock) {
    const secs = clock.score.sections;
    const i = secs.indexOf(clock.section);
    const next = secs[i + 1];
    if (next?.kind === 'chorus') {
      const first = clock.linesIn(next.id)[0];
      if (first && clock.t >= first.t0 - 0.12) return next.id;
    }
    return clock.section.id;
  },
};
export default video;
