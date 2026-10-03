import type { CinemaSection } from '../../../song.ts';
import { WHISPER } from '../look.ts';

/** PLACEHOLDER: the section's builder replaces this file (docs/storyboard-10.md). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx) {
    const c = ctx.cin.hud;
    c.fillStyle = '#3D7BFF';
    c.font = '600 40px Fraunces, serif';
    c.fillText(`${ctx.id} · placeholder`, 64, 96);
  },
  lyrics: () => ({ ...WHISPER }),
};
export default section;
