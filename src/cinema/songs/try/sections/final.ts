import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';

/** PLACEHOLDER: the section's builder replaces this file (docs/storyboard-13.md). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx) {
    const c = ctx.cin.hud;
    c.fillStyle = '#E0262B';
    c.font = '600 40px "Inter Tight", sans-serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
