import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { chorusLook } from '../look.ts';
import { View, viewState } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import { chorusTimes, chorusState, chorusView, chorusCam, drawCounters, type ChorusTimes } from '../../../heroes/wd-chorus.ts';
import { screenSpan } from '../video.ts';
import { WD } from '../palette.ts';

/**
 * CH1 (builder B), 86.93–115.73 on screen: View 2, *Fewer farms*, and THE
 * DOUBLING COUNTERS (heroes/wd-chorus.ts). BOTH sing; the strings enter at the
 * top. Storyboard: docs/storyboard-12.md › CH1. Book: Ch. 9 (fusion plants
 * doubling every hour, or every day; the limit is shedding the heat). Words:
 * copy.ts B_CHORUS + SHARED.counters. Edit map: ../EDIT.md › B.
 *
 * Shots (one locked view; the hook's moves come from the kit):
 *  1  86.93 → "And"       the print changes on the strings: View 1.5 → 2 (the farms narrow, the factory
 *                         widens), the cartouche re-prints as No. 2 · FEWER FARMS
 *  2  "And the world goes on without you for a while"   the locked view, the swallows singing
 *  3  "Machines doubling every day"   the counters' inset prints on; ×2 / DAY climbs its staircase
 *  4  "Then doubling every hour"      ×2 / HOUR climbs the same steps as a cliff and hits HEAT LIMIT
 *                                     (end of "hour"); THE SAME DOUBLINGS, 24 TIMES FASTER. THE SAME WALL.
 *  5  "The world doesn't end when you die"   the push to the birds (still singing)
 *  6  "But it doesn't last much longer anyway"   back to the locked view; ×2 / DAY hits the line on "longer"
 */

// ───────────────────────────────────────────────────────────── tweakables
/** shot 1: the print the chorus starts from (fractional view) and how long the change takes after the cut */
const FROM_VIEW = 1.3;
const CHANGE_DUR = 7.0;
/** shot 1: the cartouche re-prints over this long after the cut */
const CARTOUCHE_DUR = 0.9;
const CARTOUCHE_REPRINT = true;
/** the counters: when ×2 / DAY reaches the line (default: on "longer") — override here if needed */
const DAY_ARRIVE: keyof ChorusTimes = 'longer';

let view: View;
const start = (ctx: SectionCtx) => {
  try {
    return screenSpan(ctx.clock, 'ch1')[0];
  } catch {
    return 86.93;
  }
};
const state = (ctx: SectionCtx, t: number) => {
  const T = chorusTimes(ctx, 'ch1');
  return { T, s: chorusState(T, t, { dayArrive: T[DAY_ARRIVE] }) };
};

const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
  },
  update(ctx, sub) {
    const t = sub.t;
    const { s } = state(ctx, t);
    const t0 = start(ctx);
    const u = seg(t, t0 + 0.15, t0 + CHANGE_DUR);
    // eases out: most of the change lands on the strings, the rest settles through the first line
    const vn = FROM_VIEW + (2 - FROM_VIEW) * (1 - Math.pow(1 - u, 2.2));
    view.update(chorusView(s, viewState(vn)), t);
    chorusCam(ctx.cin, s, t);
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    const t0 = start(ctx);
    frame(ctx.cin, { view: 2, cartoucheReveal: CARTOUCHE_REPRINT ? seg(t, t0 + 0.1, t0 + 0.1 + CARTOUCHE_DUR) : 1 });
    drawCounters(ctx.cin, state(ctx, t).s);
  },
  lyrics: (ctx, t) => chorusLook(ctx, t),
};

function seg(x: number, a: number, b: number) {
  return Math.min(1, Math.max(0, (x - a) / (b - a)));
}

export default section;
