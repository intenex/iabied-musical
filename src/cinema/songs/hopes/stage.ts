import type { CinemaSection } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { Plates } from '../../kit/plates.ts';

/** the painted boards the words are on: the Hopefuls' on cream, the Debunker's on her own teal */
const HOPES: LyricLook = { font: 'clarendon', theme: 'placard' };
const DEBUNKER: LyricLook = { font: 'clarendon', theme: 'placardTeal' };

/** how far down the frame the boards hang: under the hands, over the feet */
const PLACE = { wide: 0.895, tall: 0.8 };

const plates = new Plates('hopes-and-copes');

const stage = (id: string): CinemaSection => ({
  samples: 1,
  setup() {},
  prepare: ({ cin }, t) => plates.load(cin, t),
  update: ({ cin }) => plates.show(cin),
  lyrics: ({ cin }) => ({
    place: cin.portrait ? PLACE.tall : PLACE.wide,
    width: cin.portrait ? 0.86 : 0.7,
    clearFirst: true,
    // after the show it's one of the Hopefuls who speaks
    voices: { choir: HOPES, lead: DEBUNKER, spoken: id === 'coda' ? HOPES : DEBUNKER },
  }),
});
export default stage;
