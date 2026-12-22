import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/go-hard/score.ts';

/**
 * "Go Hard" (No. 04) on the Cinema renderer.
 * Storyboard: docs/storyboard-04.md. Book brief: docs/book/04-go-hard.md.
 * Edit map: ./EDIT.md. Every word on screen: ./copy.ts.
 * The three choruses share a module (it reads ctx.id). The opening and the closing are the staged lecture (June and
 * Felix, show/numbers/lecture.hpp): their picture comes in as plates.
 */
const chorus = () => import('./sections/chorus.ts');

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'gohard-3d',
  title: 'Go Hard',
  score,
  audio: { src: '/audio/go-hard.m4a', timing: '/timing/go-hard.json' },
  samples: 8,
  sections: {
    intro: () => import('./sections/lecture.ts').then((m) => ({ default: m.intro })),
    ch1: chorus,
    v1: () => import('./sections/v1.ts'),
    ch2: chorus,
    v2: () => import('./sections/v2.ts'),
    break: () => import('./sections/break.ts'),
    v3: () => import('./sections/v3.ts'),
    bridge: () => import('./sections/bridge.ts'),
    ch3: chorus,
    outro: () => import('./sections/lecture.ts').then((m) => ({ default: m.outro })),
  },
  // Sections follow the singing, not the bar lines:
  //  - pull-in: a sung pickup pulls the next section in just ahead of its first word;
  //  - hold-back: when a section's last line runs past the next section's
  //    downbeat (ch2's last "AND YET!" into the bridge; "It won't be long"
  //    into ch3; v1's last line; v2's "THAT'S THE SPECIAL POWER!"), the earlier
  //    section keeps the screen until that line ends (+0.25 s), never past
  //    the next section's first word.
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
