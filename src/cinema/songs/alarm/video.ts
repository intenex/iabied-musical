import type { CinemaVideoDef } from '../../song.ts';
import { staged } from '../../kit/staged.ts';
import score from '../../../videos/i-dont-want-to-be-alarmist/score.ts';
import { REEL } from './look.ts';

/**
 * "I Don't Want to Be Alarmist" (No. 16): an evening at home with the Crooner, 1926. Felix sings by the fire in a green
 * and gold drawing room while the house burns down behind him, a little more each chorus. The picture is rendered
 * natively (show/numbers/alarm.hpp) and comes in as plates; this page lays the read-along lyrics over it. Storyboard:
 * docs/storyboard-16.md. Book brief: docs/book/16-i-dont-want-to-be-alarmist.md. Edit map: ./EDIT.md.
 */

/** how far down the frame the lantern slides hang: over the carpet, under the hands */
const PLACE = { wide: 0.885, tall: 0.81 };

/** two whole lines belong to the trio; they hang on a slide of their own, where an aside ("no, no") goes under the crooner's */
const TRIO = /for the second time|rounds it down/;
const sung: typeof score = { ...score, lines: score.lines.map((l) => (TRIO.test(l.text) ? { ...l, voice: 'choir' as const } : l)) };

const video: CinemaVideoDef = {
  kind: 'cinema',
  id: 'alarm-3d',
  title: "I Don't Want to Be Alarmist",
  score: sung,
  audio: { src: '/audio/i-dont-want-to-be-alarmist.m4a', timing: '/timing/i-dont-want-to-be-alarmist.json' },
  ...staged('i-dont-want-to-be-alarmist', score, ({ cin }) => ({ ...REEL, place: cin.portrait ? PLACE.tall : PLACE.wide })),
};
export default video;
