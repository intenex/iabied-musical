import type { CinemaSection } from '../../../song.ts';
import { REEL } from '../look.ts';

/** PLACEHOLDER: the section's builder replaces this file (docs/storyboard-16.md). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx) {
    const c = ctx.cin.hud;
    c.fillStyle = '#D8322A';
    c.font = '600 40px "Inter Tight", sans-serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...REEL }),
};
export default section;
