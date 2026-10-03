import type { CinemaSection } from '../../../song.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { DAY } from '../look.ts';
import { A_V1 } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCam, viewCamPose, closePose, blendPose, shoot, type Pose } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, slip, frameInset } from '../../../heroes/wd-print.ts';
import type { Cinema } from '../../../cinema.ts';
import { introTimes, v1Times, type IntroTimes, type V1Times } from './intro-time.ts';
import { introState } from './intro-print.ts';
import { hudIntro } from './intro.ts';

/**
 * VERSE 1 · 32.3–61.3 · View 1 "Morning, after you" · HER (builder A).
 * Storyboard: docs/storyboard-12.md › V1. Brief: docs/book/12-the-world-doesnt-end-when-you-die.md (rows 1–4).
 * Book: Ch. 9's opening: the Earth doesn't end when you die; the birds keep singing, the sun keeps rising, the
 * factories keep running, staffed by the dwindling humans and by androids; more factories, fewer farms.
 *
 * Shots (chosen by the FRAME's time; the camera moves within them on sub.t):
 *   S0  start → "The"(1)+     the print settles (the intro's timeline finishes here: the sheet fills the frame,
 *                             the AFTER NO. 11 slip lingers to explain "you")
 *   S1  "The world doesn't end when you die"   THE FULL PRINT: the swallows begin to sing (tiny printed notes),
 *                             a slow, near-imperceptible push; the androids walk the road
 *   S2  "The birds keep singing,"   CLOSE ON THE BIRDS: two more swallows swoop in and land on "birds"; the
 *                             song swells on "singing"
 *   S3  "the sun still climbs the sky"   up to THE SUN: its disc climbs through the bokashi on "climbs"
 *   S4  → "The factories hum,"  back out, and in to THE FACTORY: the chimneys smoke harder on "hum"
 *   S5  "the androids work the line"   the androids filing to the gate; slip STAFFED BY … RUN BY THE AI;
 *                             on "line" the camera pulls back wide and the parcels nearest the factory turn to
 *                             bare earth one by one (slip: MORE FACTORIES. FEWER FARMS.)
 *   S6  "The world doesn't end when you die"   THE LOCKED VIEW, held to the end (v2 pushes in from it)
 * Words: copy.ts A_V1. Word times: intro-time.ts (v1Times). Edit map: ../EDIT.md (A · INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables (seconds relative to words)
/** S1's slow push (0..1 of viewCam's push) over the first line */
const S1_PUSH = 0.14;
/** S2: start the move to the birds this long before "The"(2); arrive this long after "birds" */
const S2_IN = [0.55, 0.95] as const;
/** the two arriving swallows: start this long before "birds", settle this long after "singing" */
const LAND = [0.5, 0.5] as const;
/** S3: the move from the birds to the sun, from "sun" − a to "climbs" + b */
const S3_IN = [0.35, 0.4] as const;
/** the sun's climb (view param) across v1: at the start, after "sky", at the end */
const SUN = { start: 0.3, climbed: 0.47, end: 0.52 };
/** S4: back out from the sun, then in to the factory (from "The"(3) − a to "hum" + b) */
const S4_OUT = 1.3;
const S4_IN = [0.4, 0.35] as const;
/** S5: toward the gate on "androids", wide again from "line" − a over b seconds */
const S5_WIDE = [0.15, 2.2] as const;
/** the parcels turning to earth (view param `field`): from → to, over ["work", "The"(4)] */
const FIELD = { from: 0.86, to: 0.5 };
/** the caption slips: box as fractions of the image area (l = 16:9, p = 9:16) */
const SLIP_STAFF = { l: { x: 0.04, y: 0.05, w: 0.36, h: 0.13 }, p: { x: 0.05, y: 0.05, w: 0.66, h: 0.09 } };
const SLIP_FARMS = { l: { x: 0.04, y: 0.2, w: 0.36, h: 0.15 }, p: { x: 0.05, y: 0.15, w: 0.66, h: 0.1 } };
/** how long the slips stay after the last line ends */
const SLIP_HOLD = 1.6;

let view: View;
let IT: IntroTimes;
let T: V1Times;

/** the gate: the factory framing slid down to the road's end, where the androids file in */
function gatePose(cin: Cinema): Pose {
  const f = closePose(cin, 'factory');
  return { pos: f.pos.clone().add({ x: -0.6, y: -0.6, z: 3 }), target: f.target.clone().add({ x: -1.5, y: -2.2, z: 0 }), fov: f.fov * 1.05 };
}

/** the camera for frame-time ft at sub-time t */
function camera(cin: Cinema, ft: number, t: number) {
  const locked = (push = 0) => viewCamPose(cin, { push });
  const s1 = minJerk(seg(t, T.the1, T.the2)) * S1_PUSH;
  const kB = minJerk(seg(t, T.the2 - S2_IN[0], T.birds + S2_IN[1]));
  const kS = minJerk(seg(t, T.sun - S3_IN[0], T.climbs + S3_IN[1]));
  const kOut = minJerk(seg(t, T.skyEnd + 0.2, T.skyEnd + 0.2 + S4_OUT));
  const kF = minJerk(seg(t, T.the3 - S4_IN[0], T.hum + S4_IN[1]));
  const kG = minJerk(seg(t, T.androids - 0.4, T.work + 0.2));
  const kW = minJerk(seg(t, T.line - S5_WIDE[0], T.line - S5_WIDE[0] + S5_WIDE[1]));
  if (ft < T.the2 - S2_IN[0]) {
    // S0/S1: the locked view (fitted to the sheet while it settles)
    viewCam(cin, { fit: introState(IT, t).sheet, push: s1 });
    return;
  }
  let p: Pose;
  if (ft < T.sun - S3_IN[0]) p = blendPose(locked(S1_PUSH), closePose(cin, 'birds'), kB);
  else if (ft < T.skyEnd + 0.2) p = blendPose(closePose(cin, 'birds'), closePose(cin, 'sun'), kS);
  else if (ft < T.the3 - S4_IN[0]) p = blendPose(closePose(cin, 'sun'), locked(0.04), kOut);
  else if (ft < T.androids - 0.4) p = blendPose(locked(0.04), closePose(cin, 'factory'), kF);
  else if (ft < T.line - S5_WIDE[0]) p = blendPose(closePose(cin, 'factory'), gatePose(cin), kG);
  else if (ft < T.the4) p = blendPose(gatePose(cin), locked(0), kW);
  else p = viewCamPose(cin, { push: minJerk(seg(t, T.the4, T.end)) * 0.05 });
  shoot(cin, p);
}

const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
    IT = introTimes(ctx);
    T = v1Times(ctx);
  },
  update(ctx, sub) {
    const t = sub.t;
    const sing = smooth(seg(t, T.the1 - 0.3, T.world1)) * (0.75 + 0.25 * smooth(seg(t, T.singing - 0.2, T.singing + 0.3)));
    const sun = SUN.start + (SUN.climbed - SUN.start) * minJerk(seg(t, T.sun, T.skyEnd)) + (SUN.end - SUN.climbed) * seg(t, T.skyEnd, T.end);
    const field = FIELD.from + (FIELD.to - FIELD.from) * seg(t, T.work, T.the4);
    const smoke = 0.7 + 0.3 * smooth(seg(t, T.hum - 0.1, T.hum + 0.4)) * (1 - 0.5 * seg(t, T.humEnd + 1, T.humEnd + 4));
    view.update(
      viewState(1, {
        birds: 4,
        land: minJerk(seg(t, T.birds - LAND[0], T.singingEnd + LAND[1])),
        singing: sing,
        sun,
        field,
        smoke,
        androids: 0.6 + 0.25 * seg(t, T.the3, T.androids),
      }),
      t,
    );
    // the print's last passes are still soaking in as v1 begins
    const s = introState(IT, t);
    view.passes(s.passes, s.wet);
    camera(ctx.cin, sub.frameT, t);
    printGrade(ctx.cin);
    ctx.cin.scene.background = hdr(WD.washi);
  },
  hud(ctx, t) {
    const cin = ctx.cin;
    if (t < IT.v1First + 3.4) hudIntro(cin, IT, t);
    else frame(cin, { view: 1 });
    const R = frameInset(cin);
    const box = (b: { l: typeof SLIP_STAFF.l; p: typeof SLIP_STAFF.p }) => {
      const B = cin.portrait ? b.p : b.l;
      return { x: R.x + B.x * R.w, y: R.y + B.y * R.h, w: B.w * R.w, h: B.h * R.h };
    };
    const end = T.die4End + SLIP_HOLD;
    const aStaff = seg(t, T.androids, T.androids + 0.45) * (1 - seg(t, end, end + 0.5));
    const aFarms = seg(t, T.line, T.line + 0.45) * (1 - seg(t, end, end + 0.5));
    if (aStaff > 0) slip(cin.hud, box(SLIP_STAFF), A_V1.staffed, { id: 'world/v1/staffed', reveal: aStaff, size: cin.portrait ? 34 : 30 });
    if (aFarms > 0) slip(cin.hud, box(SLIP_FARMS), A_V1.farms, { id: 'world/v1/farms', reveal: aFarms, sub: A_V1.farmsSub, size: cin.portrait ? 40 : 36 });
  },
  lyrics: () => ({ ...DAY, place: 'low' }),
};
export default section;
