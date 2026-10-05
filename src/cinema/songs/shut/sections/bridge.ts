import type { CinemaSection } from '../../../song.ts';
import { RALLY } from '../look.ts';
import { PeopleLookdev } from './d-lookdev.ts';

/** BRIDGE (builder D): work in progress. ?sdlook=line|row|crowd shows the people's look-dev. */
let look: PeopleLookdev | null = null;
const section: CinemaSection = {
  async setup(ctx) {
    const m = typeof location !== 'undefined' ? /[?&]sdlook=([a-z]+)/.exec(location.search) : null;
    if (m) {
      look = new PeopleLookdev(m[1]);
      ctx.group.add(look.group);
      await look.setup(ctx);
    }
  },
  update(ctx, sub) {
    look?.update(ctx, sub);
  },
  hud(ctx) {
    if (look) return;
    const c = ctx.cin.hud;
    c.fillStyle = '#D7262B';
    c.font = '600 40px "Inter Tight", sans-serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...RALLY }),
};
export default section;
