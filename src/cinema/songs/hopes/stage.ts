import type { CinemaSection } from '../../song.ts';
import type { LyricLook } from '../../kit/lyrics.ts';
import { Plates } from '../../kit/plates.ts';

/** the painted boards the words are on: the Hopefuls' on cream, the Debunker's on her own teal */
const HOPES: LyricLook = { font: 'clarendon', theme: 'placard' };
const DEBUNKER: LyricLook = { font: 'clarendon', theme: 'placardTeal' };

const plates = new Plates('hopes-and-copes');

const stage: CinemaSection = {
  samples: 1,
  setup() {},
  prepare: ({ cin }, t) => plates.load(cin, t),
  update: ({ cin }) => plates.show(cin),
  lyrics: ({ cin }) => ({
    place: cin.portrait ? 0.8 : 'low',
    width: cin.portrait ? 0.86 : 0.7,
    clearFirst: true,
    voices: { choir: HOPES, lead: DEBUNKER, spoken: DEBUNKER },
  }),
};
export default stage;
