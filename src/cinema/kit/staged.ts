import type { Clock } from '../../motion/video.ts';
import type { CinemaSection, CinemaVideoDef, SectionCtx } from '../song.ts';
import type { LyricLook } from './lyrics.ts';
import { Plates } from './plates.ts';

/**
 * A song staged with June and Felix (docs/numbers.md): the picture is rendered natively and comes in as plates; the
 * page only lays the read-along lyrics over it. A staged song's video.ts is its score, its audio and `staged(...)`:
 * how its boards look and where they hang.
 */
export function staged(song: string, score: CinemaVideoDef['score'], lyrics: (ctx: SectionCtx, section: string) => LyricLook): Pick<CinemaVideoDef, 'samples' | 'sections' | 'sectionAt'> {
  const plates = new Plates(song);
  const section = (id: string): CinemaSection => ({
    samples: 1,
    setup() {},
    prepare: ({ cin }, t) => plates.load(cin, t),
    update: ({ cin }) => plates.show(cin),
    lyrics: (ctx) => ({ ...HANDOVER, ...lyrics(ctx, id) }),
  });
  return {
    samples: 1,
    sections: Object.fromEntries(score.sections.map((s) => [s.id, async () => ({ default: section(s.id) })])),
    sectionAt: sungSection,
  };
}

/** one board at a time, and a line keeps its board until its echo has been sung: "(Do that!)" belongs to the line before it */
const HANDOVER: LyricLook = { clearFirst: true, echoHoldsSwap: true, echoWholeByFirst: true, noGap: true };

/** a section takes the screen this long before its first sung word, as the staging's cuts do (s) */
const LEAD = 0.12;
function sungSection(clock: Clock) {
  let on = clock.score.sections[0].id;
  for (const s of clock.score.sections) {
    const first = clock.linesIn(s.id)[0];
    if (first && clock.t >= first.t0 - LEAD) on = s.id;
  }
  return on;
}
