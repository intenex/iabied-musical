import type { CinemaSection } from '../../../song.ts';
import { DAY } from '../look.ts';
import { View, viewState, viewCam } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import { WD } from '../palette.ts';

/** INTRO (builder A): first cut: the finished View 1 (the API test). */
let view: View;
const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
  },
  update(ctx, sub) {
    view.update(viewState(1), sub.t);
    viewCam(ctx.cin);
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx) {
    frame(ctx.cin, { view: 1 });
  },
  lyrics: () => ({ ...DAY, place: 'low' }),
};
export default section;
