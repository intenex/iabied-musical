import type { CinemaSection } from '../../../song.ts';
import { VOICES } from '../look.ts';
import { drawResources, resourceLog, resourcesHeight } from '../../../heroes/mn-resources.ts';

/** WORK IN PROGRESS (builder C): v2 is being built; for now the RESOURCES widget alone (docs/storyboard-11.md › V2). */
const section: CinemaSection = {
  setup() {},
  update() {},
  hud(ctx, t) {
    const c = ctx.cin.hud;
    const w = 420;
    drawResources(c, { x: ctx.cin.W - w - 96, y: 120, w, h: resourcesHeight(w, 5) }, t, resourceLog(ctx.clock), { maxRows: 5 });
  },
  lyrics: () => ({ ...VOICES }),
};
export default section;
