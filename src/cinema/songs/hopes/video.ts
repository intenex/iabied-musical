import type { CinemaVideoDef } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { staged } from '../../kit/staged.ts';
import score from '../../../videos/hopes-and-copes/score.ts';

/**
 * "Hopes and Copes" (No. 07): a Victorian comic operetta. June is the Debunker, Felix is all four Hopefuls, on a stage of
 * painted plywood. The picture is rendered natively (show/numbers/hopes.hpp) and comes in as plates; this page lays the
 * read-along lyrics over it. Storyboard: docs/storyboard-07.md. Book brief: docs/book/07-hopes-and-copes.md. Edit map:
 * ./EDIT.md.
 */

/** the painted boards the words are on: the Hopefuls' on cream, the Debunker's on her own teal */
const HOPES: LyricLook = { font: 'clarendon', theme: 'placard' };
const DEBUNKER: LyricLook = { font: 'clarendon', theme: 'placardTeal' };

/** how far down the frame the boards hang: under the hands, over the feet */
const PLACE = { wide: 0.895, tall: 0.8 };
const WIDTH = { wide: 0.7, tall: 0.86 };

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'hopes-3d',
  title: 'Hopes and Copes',
  score,
  audio: { src: '/audio/hopes-and-copes.m4a', timing: '/timing/hopes-and-copes.json' },
  ...staged('hopes-and-copes', score, ({ cin }, section) => ({
    place: cin.portrait ? PLACE.tall : PLACE.wide,
    width: cin.portrait ? WIDTH.tall : WIDTH.wide,
    // after the show it's one of the Hopefuls who speaks
    voices: { choir: HOPES, lead: DEBUNKER, spoken: section === 'coda' ? HOPES : DEBUNKER },
  })),
};
export default video;
