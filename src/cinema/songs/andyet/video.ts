import type { CinemaVideoDef } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { staged } from '../../kit/staged.ts';
import score from '../../../videos/and-yet/score.ts';

/**
 * "And Yet" (No. 02): the gods' game night. Seven gods in crowns back seven creatures over a board that is the Earth,
 * and everybody laughs at the ape. The picture is rendered natively (show/numbers/gods.hpp) and comes in as plates;
 * this page lays the read-along lyrics over it. Storyboard: docs/storyboard-02.md. Book brief: docs/book/02-and-yet.md.
 * Edit map: ./EDIT.md.
 */

/** the ape-god, telling it: aubergine and gold, like the back of the game's cards */
const TELLER: LyricLook = { font: 'parlour', theme: 'gods' };
/** the whole table at once, and the taunts: egg yellow */
const TABLE: LyricLook = { font: 'parlour', theme: 'godsGold' };
/** once the ninth chair is taken: night blue */
const COLD: LyricLook = { font: 'parlour', theme: 'godsCold' };

/** how far down the frame the cards hang, and how much of it they may take */
const PLACE = { wide: 0.895, tall: 0.8 };
const WIDTH = { wide: 0.72, tall: 0.86 };

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'andyet-3d',
  title: 'And Yet',
  score,
  audio: { src: '/audio/and-yet.m4a', timing: '/timing/and-yet.json' },
  ...staged('and-yet', score, ({ cin }, section) => {
    const cold = section === 'bridge' || section === 'outro';
    return {
      place: cin.portrait ? PLACE.tall : PLACE.wide,
      width: cin.portrait ? WIDTH.tall : WIDTH.wide,
      backFont: 'parlour',
      voices: { spoken: TELLER, lead: cold ? COLD : TELLER, choir: TABLE, backing: cold ? COLD : TABLE, robot: COLD, whisper: COLD },
    };
  }),
};
export default video;
