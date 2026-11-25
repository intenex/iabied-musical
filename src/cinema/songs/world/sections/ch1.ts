import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { chorusLook } from '../look.ts';
import { View, viewState } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import * as THREE from 'three';
import { chorusTimes, chorusState, chorusView, chorusCam, drawCounters, estateFrontCh1, estateLit, highCam, type ChorusTimes } from '../../../heroes/wd-chorus.ts';
import { screenSpan } from '../video.ts';
import { WD } from '../palette.ts';

/**
 * CH1 (builder B), 86.93–115.73 on screen: View 2, *Fewer farms*, and THE
 * DOUBLING COUNTERS (heroes/wd-chorus.ts). BOTH sing; the strings enter at the
 * top. Storyboard: docs/storyboard-12.md › CH1. Book: Ch. 9 (fusion plants
 * doubling every hour, or every day; the limit is shedding the heat). Words:
 * copy.ts B_CHORUS + SHARED.counters. Edit map: ../EDIT.md › B.
 *
 * Shots (the locked view, and the valley from above for the estate; the hook's moves come from the kit):
 *  1  86.93 → "And"       the print changes on the strings: View 1.5 → 2 (the farms narrow, the factory
 *                         widens), the cartouche re-prints as No. 2 · FEWER FARMS
 *  2  "And the world goes on without you for a while"   the locked view, the swallows singing
 *  3  "Machines doubling every day"   a cut up over the valley: one shed; the block copies itself on every step of the counter
 *                                     (ESTATE_SHOT, wd-estate); the counters' inset prints on; ×2 / DAY climbs its staircase
 *  4  "Then doubling every hour"      the rest of the plain roofs over as ×2 / HOUR climbs the same steps as a cliff and hits
 *                                     HEAT LIMIT (end of "hour"); THE SAME DOUBLINGS, 24 TIMES FASTER. THE SAME WALL.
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

/**
 * THE ESTATE, "Machines doubling every day … Then doubling every hour" (sweep 8: this was the locked view with a chart for all of it):
 * a cut up over the valley on "Machines"; one eased pull-back as the block of sheds copies itself, step by step with the counter;
 * a cut back down to the wire on "The world doesn't end". from/to: [position, target, fov], l = 16:9, p = 9:16.
 */
const ESTATE_SHOT = {
  /** the cut up leads "Machines", and the cut back leads "The", by this much */
  lead: 0.03,
  /** the pull-back starts this long after the cut, and lands this long before the cut back */
  moveIn: 0.5,
  moveOut: 1.6,
  l: { from: [-9.5, 7, -42, -7.5, 0.4, -61, 30], to: [-18, 24, 12, -9, 0, -72, 30] },
  p: { from: [-9.5, 9.5, -22, -7, 1.2, -60, 46], to: [-10, 30, 14, -5, 0, -74, 50] },
};
const poseOf = (c: number[]) => ({ pos: new THREE.Vector3(c[0], c[1], c[2]), target: new THREE.Vector3(c[3], c[4], c[5]), fov: c[6] });

/** the share of parcels still farmed before the flood (View 2's own, 0.5, is reached by the end of "hour") */
const FARMS = { from: 0.74 };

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
    const { s, T } = state(ctx, t);
    const t0 = start(ctx);
    const u = seg(t, t0 + 0.15, t0 + CHANGE_DUR);
    // eases out: most of the change lands on the strings, the rest settles through the first line
    const vn = FROM_VIEW + (2 - FROM_VIEW) * (1 - Math.pow(1 - u, 2.2));
    // the farms hold until the sheds come for them: the estate is what "fewer farms" means now; View 2's field by the end of the flood
    const field = FARMS.from + (viewState(2).field - FARMS.from) * seg(t, T.then4, T.l4End);
    // the shot is picked on the frame's time, the move runs on the sub-frame's
    const E = ctx.cin.portrait ? ESTATE_SHOT.p : ESTATE_SHOT.l;
    const up = T.machines - ESTATE_SHOT.lead;
    const down = T.l5 - ESTATE_SHOT.lead;
    const high = sub.frameT >= up && sub.frameT < down;
    // from above the valley is printed as the main sheet is (wd-estate AERIAL_PRINT; `?wdaerial=0` is the flat map it was)
    view.update(chorusView(s, viewState(vn, { field, estate: estateFrontCh1(T, s), estateLit: estateLit(T, t, T.l4End), aerial: high ? 1 : 0 })), t);
    if (high) highCam(ctx.cin, poseOf(E.from), poseOf(E.to), seg(t, up + ESTATE_SHOT.moveIn, down - ESTATE_SHOT.moveOut));
    else chorusCam(ctx.cin, s, t);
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
