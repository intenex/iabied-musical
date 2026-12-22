import type { CinemaVideoDef } from '../../song.ts';
import score from '../../../videos/hopes-and-copes/score.ts';

/**
 * "Hopes and Copes" (No. 07): a Victorian comic operetta. June is the Debunker, Felix is all four Hopefuls, on a stage of
 * painted plywood. The picture is rendered natively (show/numbers/hopes.hpp) and comes in as plates; this page lays the
 * read-along lyrics over it. Storyboard: docs/storyboard-07.md. Book brief: docs/book/07-hopes-and-copes.md. Edit map:
 * ./EDIT.md.
 */
const stage = (id: string) => async () => ({ default: (await import('./stage.ts')).default(id) });
const LEAD = 0.12;

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'hopes-3d',
  title: 'Hopes and Copes',
  score,
  audio: { src: '/audio/hopes-and-copes.m4a', timing: '/timing/hopes-and-copes.json' },
  samples: 1,
  sections: Object.fromEntries(score.sections.map((s) => [s.id, stage(s.id)])),
  // a section takes the screen with its first sung word, as the staging does (hopes.hpp)
  sectionAt(clock) {
    let on = clock.score.sections[0].id;
    for (const s of clock.score.sections) {
      const first = clock.linesIn(s.id)[0];
      if (first && clock.t >= first.t0 - LEAD) on = s.id;
    }
    return on;
  },
};
export default video;
