import type { CinemaVideoDef } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { staged } from '../../kit/staged.ts';
import score from '../../../videos/could-a-superintelligence-do-that/score.ts';

/**
 * "Could a Superintelligence Do That?" (No. 09): the quiz show from the book's Ch. 6, live from Studio Nine in 1962.
 * June is the Hostess, Felix is Mr. Soberskeptic, Okafor announces, Ada runs the set. The picture is rendered natively
 * (show/numbers/quiz.hpp) and comes in as plates. Storyboard: docs/storyboard-09.md. Book brief:
 * docs/book/09-could-a-superintelligence-do-that.md. Edit map: ./EDIT.md.
 */

/** the studio's printed cards: the Hostess's on cream, the Skeptic's like his black nameplate, the crew's like the YES! sign */
const HOSTESS: LyricLook = { font: 'futura', theme: 'quiz' };
const SKEPTIC: LyricLook = { font: 'futura', theme: 'quizNight' };
const CREW: LyricLook = { font: 'futura', theme: 'quizGold' };

/** how far down the frame the cards hang */
const PLACE = { wide: 0.895, tall: 0.8 };
const WIDTH = { wide: 0.72, tall: 0.86 };

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'quiz-3d',
  title: 'Could a Superintelligence Do That?',
  score,
  audio: { src: '/audio/could-a-superintelligence-do-that.m4a', timing: '/timing/could-a-superintelligence-do-that.json' },
  ...staged('could-a-superintelligence-do-that', score, ({ cin }) => ({
    place: cin.portrait ? PLACE.tall : PLACE.wide,
    width: cin.portrait ? WIDTH.tall : WIDTH.wide,
    backFont: 'futura',
    voices: { lead: HOSTESS, duet: SKEPTIC, spoken: CREW, choir: CREW, backing: CREW },
  })),
};
export default video;
