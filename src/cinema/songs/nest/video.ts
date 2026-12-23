import type { CinemaVideoDef } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { staged } from '../../kit/staged.ts';
import score from '../../../videos/correct-nest/score.ts';

/**
 * "Correct Nest" (No. 06): two feathered young birds on a hilltop at night, and three woolly captains out among the
 * stars. The picture is rendered natively (show/numbers/nest.hpp) and comes in as plates; this page lays the read-along
 * lyrics over it. Storyboard: docs/storyboard-06.md. Book brief: docs/book/06-correct-nest.md. Edit map: ./EDIT.md.
 */

/** the words hang on a night-blue luggage label, like the tags in the sky; the choruses in the tags' own heavy lettering */
const NIGHT: LyricLook = { theme: 'tag' };
const CHORUS: LyricLook = { theme: 'tag', font: 'parlour' };
/** the last chorus, while the mind grown on Earth steers, in its blue */
const GROWN: LyricLook = { theme: 'tagGrown', font: 'parlour' };

/** how far down the frame the words sit: under the birds' feet, over the grass */
const PLACE = { wide: 0.885, tall: 0.83 };

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'nest-3d',
  title: 'Correct Nest',
  score,
  audio: { src: '/audio/correct-nest.m4a', timing: '/timing/correct-nest.json' },
  ...staged('correct-nest', score, ({ cin }, section) => ({
    ...(section === 'ch3' ? GROWN : section.startsWith('ch') ? CHORUS : NIGHT),
    place: cin.portrait ? PLACE.tall : PLACE.wide,
  })),
};
export default video;
