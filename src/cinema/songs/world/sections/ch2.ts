import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { chorusLook } from '../look.ts';
import { C_CH2 } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCamPose, closePose, blendPose, shoot } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr } from '../../../heroes/wd-print.ts';
import { chorusTimes, chorusState, chorusView, drawCounters, estateFrontCh2, estateLit, highCam, type ChorusTimes, type ChorusState } from '../../../heroes/wd-chorus.ts';
import { screenSpan } from '../video.ts';

/**
 * CH2 (builder C), 156.76–185.34 on screen: View 3, *Heat haze*, and THE
 * DOUBLING COUNTERS again (builder B's kit, heroes/wd-chorus.ts), faster. BOTH
 * sing, the choir joins. Storyboard: docs/storyboard-12.md › CH2. Book: Ch. 9
 * (fusion plants doubling every hour, or every day; either way the limit is
 * getting rid of the heat, not fuel). Words: copy.ts C_CH2 + SHARED.counters +
 * B_CHORUS. Edit map: ../EDIT.md › C.
 *
 * The print is the same view a few years on: the sky paler with heat, heat
 * shimmer printed as lines, machines tiling the hills behind the fusion plants
 * v3 raised, the field down to a few plots. The swallows are still on the wire
 * and still singing: ch2 ends with all of them there (br empties the wire).
 *
 * Shots (the locked view, and one long crane down from over the valley for the estate; keyed to the hook):
 *  1  156.76 → "And"     the print changes as the chorus lands: View 2.9 → 3 (the sky bleaches, the
 *                        machines spread), the cartouche re-prints as No. 3 · HEAT HAZE
 *  2  "And the world goes on without you for a while"   the locked view, the swallows singing
 *  3  "Machines doubling every day"   a cut up over the valley (ESTATE_SHOT): the counters' inset prints on, ×2 / DAY climbs; the
 *                        machines spread over the hills as it climbs (chorusView), the last fields go toward the wire
 *  4  "The world goes on without you, just a little while"
 *  5  "Then doubling every hour"   ×2 / HOUR races up and hits HEAT LIMIT on "hour" (faster than ch1, where
 *                        it hit at the end of the word); a printed heat shimmer kicks; DAYS OR HOURS: THE SAME WALL, AND THE WALL IS HEAT.
 *  6  "The world doesn't end when you die"   ×2 / DAY hits the line on "The" (in ch1 it took until
 *                        "longer"); the push to the swallows, still singing
 *  7  "But it doesn't last much longer anyway"   back to the locked view; the inset lifts off after the line;
 *                        the heat haze thickens through the tail into br
 */

// ───────────────────────────────────────────────────────────── tweakables
/** shot 1: the print the chorus starts from (v3's OUT ends on View 2.9) and how long the change takes */
const FROM_VIEW = 2.9;
const CHANGE_DUR = 4.5;
/** shot 1: the cartouche re-prints over this long after the section starts */
const CARTOUCHE_DELAY = 0.1;
const CARTOUCHE_DUR = 0.9;
/** the counters: when each reaches HEAT LIMIT (faster than ch1: hour on "hour", day on l5's first word) */
const HOUR_ARRIVE: keyof ChorusTimes = 'hour';
const DAY_ARRIVE: keyof ChorusTimes = 'l5';
/** the inset lifts off this long after the last line ends */
const HIDE_AFTER = 0.05;
/** the counters' heat (0..1: the band bleaches to ochre, shimmer under the line): before the hits, after */
const INSET_HEAT = { start: 0.45, end: 1 };
/** the hook in the view (heroes/wd-chorus.ts chorusView): how far the machines spread, the field gives, the heat kicks */
const HOOK = { grow: 0.35, fieldLoss: 0.03, heatKick: 0.25 };
/** the view's heat: at the start (v3 left it ≈ 0.5), as View 3 lands, and by the section's end (br opens at 0.55) */
const HEAT = { start: 0.5, view3: 0.55, end: 0.6 };
/** a lean toward the hills on the echo lines (0 = off, the locked view; 1 = the close framing of the hills). Off: even
 *  0.1 swings the frame off the swallows (the hills' close pose looks far past them); the counters carry the echoes */
const HILLS = { day: 0, hour: 0 };
/** the push to the birds on l5 (0..1 of the close framing) */
const PUSH_BIRDS = 0.5;

/**
 * THE ESTATE reaches the wire (sweep 8): "Machines doubling every day" cuts up over the valley again, the plain already roofed to the
 * far hills, and the last fields go row by row toward us; one long eased move carries the camera down as they do, and the wire and
 * its swallows rise into the frame: it lands in the locked view on "The world doesn't end", where the push to the birds takes over.
 * from: [position, target, fov], l = 16:9, p = 9:16; the move starts moveIn after the cut, lands `land` before "The".
 */
const ESTATE_SHOT = {
  lead: 0.03,
  moveIn: 0.4,
  land: 0.1,
  l: { from: [-14, 26, 30, -6, 0, -60, 34] },
  p: { from: [-8, 30, 26, -3, 0, -70, 52] },
};
const poseOf = (c: number[]) => ({ pos: new THREE.Vector3(c[0], c[1], c[2]), target: new THREE.Vector3(c[3], c[4], c[5]), fov: c[6] });

// ───────────────────────────────────────────────────────────── state
let view: View;
let T: ChorusTimes;
let t0 = 156.76;
let t1 = 185.34;

const state = (t: number): ChorusState =>
  chorusState(T, t, { hourArrive: T[HOUR_ARRIVE], dayArrive: T[DAY_ARRIVE], hideAt: T.l6End + HIDE_AFTER });

/** the lean toward the hills: up on "Machines", back through l3, up again (harder) on "Then", gone by l5 */
function hillsAt(t: number) {
  const day = HILLS.day * minJerk(seg(t, T.machines - 0.3, T.l2End)) * (1 - minJerk(seg(t, T.l3 + 0.5, T.l3End - 0.4)));
  const hour = HILLS.hour * minJerk(seg(t, T.then4 - 0.6, T.hour + 0.5)) * (1 - minJerk(seg(t, T.l5 - 0.3, T.l5 + 1.6)));
  return Math.max(day, hour);
}

function camPose(cin: SectionCtx['cin'], s: ChorusState, t: number) {
  const base = viewCamPose(cin);
  const p = blendPose(base, closePose(cin, 'hills'), hillsAt(t));
  // the locked view holds still: no drift, and no shake on the hits (r1 wobbled at 60 Hz on each: the inset's line
  // flashes instead)
  return blendPose(p, closePose(cin, 'birds'), s.push * PUSH_BIRDS);
}

const section: CinemaSection = {
  setup(ctx) {
    T = chorusTimes(ctx, 'ch2');
    try {
      [t0, t1] = screenSpan(ctx.clock, 'ch2');
    } catch {
      /* the fallbacks above */
    }
    view = new View();
    ctx.group.add(view.group);
  },
  update(ctx, sub) {
    const t = sub.t;
    const s = state(t);
    const u = 1 - Math.pow(1 - seg(t, t0, t0 + CHANGE_DUR), 2.2);
    const vn = lerp(FROM_VIEW, 3, u);
    const heat = lerp(HEAT.start, HEAT.view3, u) + (HEAT.end - HEAT.view3) * smooth(seg(t, T.l6, t1));
    view.update(chorusView(s, viewState(vn, { heat, fusion: 1, estate: estateFrontCh2(s), estateLit: 0.6 * estateLit(T, t, T.l4End) }), HOOK), t);
    const E = ctx.cin.portrait ? ESTATE_SHOT.p : ESTATE_SHOT.l;
    const up = T.machines - ESTATE_SHOT.lead;
    if (sub.frameT >= up) highCam(ctx.cin, poseOf(E.from), camPose(ctx.cin, s, t), seg(t, up + ESTATE_SHOT.moveIn, T.l5 - ESTATE_SHOT.land));
    else shoot(ctx.cin, camPose(ctx.cin, s, t));
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    frame(ctx.cin, { view: 3, cartoucheReveal: seg(t, t0 + CARTOUCHE_DELAY, t0 + CARTOUCHE_DELAY + CARTOUCHE_DUR) });
    const s = state(t);
    const heat = lerp(INSET_HEAT.start, INSET_HEAT.end, smooth(seg(t, T[HOUR_ARRIVE] - 0.2, T[DAY_ARRIVE] + 0.6))) + 0.15 * s.flash;
    drawCounters(ctx.cin, s, { heat: Math.min(1, heat), words: { caption: C_CH2.caption } });
  },
  lyrics: (ctx, t) => chorusLook(ctx, t),
};

export default section;
