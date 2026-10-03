import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';

/** PLACEHOLDER: the section's builder replaces this file (docs/storyboard-11.md). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx) {
    const c = ctx.cin.hud;
    c.fillStyle = '#C7A6FF';
    c.font = '600 40px "Inter Tight", sans-serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
