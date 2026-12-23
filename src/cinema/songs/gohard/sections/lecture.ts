import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { Plates } from '../../../kit/plates.ts';

/**
 * INTRO 0-15.8 and OUTRO 189-211.2 · THE LECTURE. The book's parable of the Professor and the Student (ch. 3), staged
 * with June and Felix as a science lecture in 1962 and rendered natively: show/numbers/lecture.hpp (the playing, the
 * lens, the light), lecture-sets.hpp (the machine, the chess game, the escape), lecture-art.hpp (every word and drawing).
 * The picture comes in as plates (out/plates/go-hard/); this file only hangs the read-along over it.
 * Edit map: ../EDIT.md (The lecture).
 */
const plates = new Plates('go-hard');

/** printed lecture cards: the Professor's on cream, the Student's black, like his jumper */
const PROFESSOR: LyricLook = { font: 'futura', theme: 'quiz' };
const STUDENT: LyricLook = { font: 'futura', theme: 'quizNight' };

/** how far down the frame the cards hang */
const PLACE = { wide: 0.91, tall: 0.83 };
const WIDTH = { wide: 0.86, tall: 0.88 };
/**
 * "Nah. Watch it.": in 16:9 the card goes to the top, because the table's own sign (QUEEN THREATENED) hangs at the foot,
 * and left of the middle, on the bare wall beside his head (in the middle it covers his hair)
 */
const NAH_W = { place: 0.125, x: 0.36 };
/** a line's card changes hands this long before its first word (s) */
const LEAD = 0.3;

const lecture = (id: 'intro' | 'outro'): CinemaSection => {
  /** when the Student's line starts: the last one in both sections ("Nah. Watch it." / "Aight.") */
  let from = Infinity;
  return {
    samples: 1,
    setup({ clock }: SectionCtx) {
      from = clock.linesIn(id).at(-1)!.t0;
    },
    prepare: ({ cin }, t) => plates.load(cin, t),
    update: ({ cin }) => plates.show(cin),
    lyrics({ cin }, t): LyricLook {
      const his = t >= from - LEAD, P = cin.portrait, nah = his && !P && id === 'intro';
      return {
        ...(his ? STUDENT : PROFESSOR),
        ...(nah ? NAH_W : { place: P ? PLACE.tall : PLACE.wide }),
        width: P ? WIDTH.tall : WIDTH.wide,
        clearFirst: true,
        noGap: true,
      };
    },
  };
};
export const intro = lecture('intro');
export const outro = lecture('outro');
