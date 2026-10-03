import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { VOICES } from '../look.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { EndCard } from './outro-endcard.ts';

/** OUTRO (builder E) — work in progress: the end card first. */

/** the end card lights up this long after the whisper's last word (s) */
const END_CARD_AT = 6.0;

interface State {
  T: OutroTimes;
  card: EndCard;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = outroTimes(ctx);
    const card = new EndCard(ctx.cin);
    ctx.group.add(card.group);
    ST.set(ctx, { T, card });
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const t0 = st.T.hereEnd + END_CARD_AT;
    st.card.update(ctx.cin, sub.t, Math.min(t0, sub.frameT - 1), st.T.end);
    const g = ctx.cin.grade;
    g.grain = 0.05;
    g.vignette = 0.45;
    g.bloom = 0.12;
    g.halation = 0.1;
    g.aberration = 0.25;
  },
  lyrics: (): LyricLook => ({ ...VOICES }),
};
export default section;
