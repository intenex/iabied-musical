import type { CinemaSection } from '../../../song.ts';
import { DAY } from '../look.ts';
import { View, viewState } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import { chorusTimes, chorusState, chorusView, chorusCam, drawCounters } from '../../../heroes/wd-chorus.ts';
import { WD } from '../palette.ts';

/**
 * CH1 (builder B): View 2, *Fewer farms*, and the doubling counters.
 * First cut (the kit's test): the locked view, View 2, the hook in the view,
 * the printed counters inset. Shots and timings: EDIT.md › B.
 */
let view: View;
const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
  },
  update(ctx, sub) {
    const T = chorusTimes(ctx, 'ch1');
    const s = chorusState(T, sub.t);
    view.update(chorusView(s, viewState(2)), sub.t);
    chorusCam(ctx.cin, s, sub.t);
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    frame(ctx.cin, { view: 2 });
    const T = chorusTimes(ctx, 'ch1');
    drawCounters(ctx.cin, chorusState(T, t));
  },
  lyrics: () => ({ ...DAY, place: 'low' }),
};
export default section;
