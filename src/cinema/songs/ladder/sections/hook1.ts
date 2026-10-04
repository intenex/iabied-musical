import type { CinemaSection } from '../../../song.ts';
import { CLIMB } from '../look.ts';

/** PLACEHOLDER: the section's builder replaces this file (docs/storyboard-17.md). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx) {
    const c = ctx.cin.hud;
    c.fillStyle = '#FF3B2F';
    c.font = '600 40px "Inter Tight", sans-serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...CLIMB }),
};
export default section;
