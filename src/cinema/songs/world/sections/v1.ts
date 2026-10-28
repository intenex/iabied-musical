import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { DAY } from '../look.ts';
import { A_V1 } from '../copy.ts';
import { WD } from '../palette.ts';
import { View, viewState, viewCam, viewCamPose, closePose, arcPose, shoot, type Pose } from '../../../heroes/wd-view.ts';
import { printGrade, frame, hdr, slip, frameInset } from '../../../heroes/wd-print.ts';
import type { Cinema } from '../../../cinema.ts';
import { introTimes, v1Times, type IntroTimes, type V1Times } from './intro-time.ts';
import { introState } from './intro-print.ts';
import { hudIntro } from './intro.ts';
import { v2Times } from './v2-time.ts';
import { V1_END, PUSH, HELD_PUSH, pushK, windowPushPose } from './v1-window.ts';

/**
 * VERSE 1 · 32.3–61.3 · View 1 "Morning, after you" · HER (builder A).
 * Storyboard: docs/storyboard-12.md › V1. Brief: docs/book/12-the-world-doesnt-end-when-you-die.md (rows 1–4).
 * Book: Ch. 9's opening: the Earth doesn't end when you die; the birds keep singing, the sun keeps rising, the
 * factories keep running, staffed by the dwindling humans and by androids; more factories, fewer farms.
 *
 * Shots (one continuous camera, no cuts: it holds still between eased moves, MOVE below):
 *   S0  start → "The"(1)+     the print settles (the intro's timeline finishes here: the sheet fills the frame,
 *                             the AFTER NO. 11 slip lingers to explain "you")
 *   S1  "The world doesn't end when you die"   THE FULL PRINT: the swallows begin to sing (tiny printed notes),
 *                             a slow, near-imperceptible push; the androids walk the road
 *   S2  "The birds keep singing,"   CLOSE ON THE BIRDS: two more swallows swoop in and land on "birds"; the
 *                             song swells on "singing"
 *   S3  "the sun still climbs the sky"   up to THE SUN: its disc climbs through the bokashi on "climbs"
 *   S4  → "The factories hum,"  down from the sun to THE FACTORY: the chimneys smoke harder on "hum"
 *   S5  "the androids work the line"   the androids filing to the gate; slip STAFFED BY … RUN BY THE AI;
 *                             on "line" the camera pulls back wide and the parcels nearest the factory turn to
 *                             bare earth one by one (slip: MORE FACTORIES. FEWER FARMS.)
 *   S6  "The world doesn't end when you die"   THE LOCKED VIEW, held; in the instrumental after it the telephoto
 *                             push into the factory window begins (v2 lands it on "AI": v1-window.ts)
 * Words: copy.ts A_V1. Word times: intro-time.ts (v1Times). Edit map: ../EDIT.md (A · INTRO + V1).
 */

// ---------------------------------------------------------------- tweakables (seconds relative to words)
/** S1's slow push (0..1 of viewCam's push), from "The"(1) until the camera sets off for the birds */
const S1_PUSH = 0.14;
/**
 * The camera's moves, one after another (each a min-jerk arc from where the last one left it; it holds still
 * between them). Every move starts from rest and lands at rest, and no move starts before the last one has
 * landed, so the camera never jumps (the r1 chain cut from a half-finished move to the next one's start at
 * 46.63, and its target lerp whipped up to the sun at 42.4). [start, end] in seconds relative to their words:
 *   BIRDS  after "die"(1) ends → after "birds"     the locked view → close on the swallows
 *   SUN    after "singing" ends → after "climbs"   the swallows → up to the sun
 *   FACTORY after "sky" ends → before "hum"        the sun → down to the factory (one move, not out and back in)
 *   GATE   before "androids" → after "work"        the factory → the gate where the androids file in
 *   WIDE   before "line", over WIDE[1] seconds      the gate → the locked view
 */
const MOVE = { BIRDS: [1.0, 0.6], SUN: [0.6, 0.3], FACTORY: [0.15, -0.15], GATE: [-0.4, 0.2] } as const;
const WIDE = [-0.15, 2.4] as const;
/**
 * The factory close, shot from in front of the wire (the shared close framing stands past it, so the move down
 * from the sun dollied under the swallows and they swept across the top of the frame, huge and blurred). The
 * lens tightens by the extra distance so the factory frames the same. 16:9 keeps the swallows on the wire over
 * the sun, whole, in the corner; 9:16 stands a metre right so they fall outside its narrow frame (not cut in half).
 */
const FACTORY_FROM = { l: new THREE.Vector3(3.2, 2.3, 10.5), p: new THREE.Vector3(4.2, 2.3, 10.5) };
/** the two arriving swallows: start this long before "birds", settle this long after "singing" */
const LAND = [0.5, 0.5] as const;
/** the sun's climb (view param) across v1: at the start, after "sky", at the end */
const SUN = { start: 0.3, climbed: 0.47, end: V1_END.sun };
/** the parcels turning to earth (view param `field`): from → to, over ["work", "The"(4)] */
const FIELD = { from: 0.86, to: V1_END.field };
/** the caption slips: box as fractions of the image area (l = 16:9, p = 9:16) */
// (16:9: top right, on open sky: top left they covered the swallows on the wire at the gate and the pole's top)
const SLIP_STAFF = { l: { x: 0.54, y: 0.05, w: 0.36, h: 0.13 }, p: { x: 0.05, y: 0.05, w: 0.66, h: 0.09 } };
const SLIP_FARMS = { l: { x: 0.54, y: 0.2, w: 0.36, h: 0.15 }, p: { x: 0.05, y: 0.15, w: 0.66, h: 0.1 } };
/** how long the slips stay after the last line ends */
const SLIP_HOLD = 1.6;

let view: View;
let IT: IntroTimes;
let T: V1Times;
let ctxRef: SectionCtx;

/** the factory close (FACTORY_FROM) */
function factoryPose(cin: Cinema): Pose {
  const c = closePose(cin, 'factory');
  const from = cin.portrait ? FACTORY_FROM.p : FACTORY_FROM.l;
  const k = c.pos.distanceTo(c.target) / from.distanceTo(c.target);
  const fov = (2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * k) * 180) / Math.PI;
  return { pos: from.clone(), target: c.target, fov };
}

/** the gate: the factory framing slid down to the road's end, where the androids file in */
function gatePose(cin: Cinema): Pose {
  const f = factoryPose(cin);
  return { pos: f.pos.clone().add({ x: -0.6, y: -0.6, z: 3 }), target: f.target.clone().add({ x: -1.5, y: -2.2, z: 0 }), fov: f.fov * 1.05 };
}

/** the camera at sub-time t: the S1 push, then the MOVE chain (pure; no cut inside v1, so no frame-time switch) */
function camera(cin: Cinema, t: number) {
  const moves: { t0: number; t1: number; to: Pose }[] = [
    { t0: T.die1End + MOVE.BIRDS[0], t1: T.birds + MOVE.BIRDS[1], to: closePose(cin, 'birds') },
    { t0: T.singingEnd + MOVE.SUN[0], t1: T.climbs + MOVE.SUN[1], to: closePose(cin, 'sun') },
    { t0: T.skyEnd + MOVE.FACTORY[0], t1: T.hum + MOVE.FACTORY[1], to: factoryPose(cin) },
    { t0: T.androids + MOVE.GATE[0], t1: T.work + MOVE.GATE[1], to: gatePose(cin) },
    { t0: T.line + WIDE[0], t1: T.line + WIDE[0] + WIDE[1], to: viewCamPose(cin) },
  ];
  if (t < moves[0].t0) {
    // S0/S1: the locked view (fitted to the sheet while it settles), the slow push easing to rest at the first move
    viewCam(cin, { fit: introState(IT, t).sheet, push: minJerk(seg(t, T.the1, moves[0].t0)) * S1_PUSH });
    return;
  }
  if (t >= T.the4) {
    // S6: the locked view, a breath of push that comes to rest; then, in the instrumental after the line, the
    // telephoto push into the factory window begins (v2 finishes it with no cut: v1-window.ts)
    const t0 = T.die4End + PUSH.lead;
    if (t < t0) shoot(cin, viewCamPose(cin, { push: minJerk(seg(t, T.the4, t0)) * HELD_PUSH }));
    else {
      const p = windowPushPose(cin, pushK(t, t0, v2Times(ctxRef).ai - PUSH.land));
      shoot(cin, p, { focus: p.focus });
    }
    return;
  }
  let p = viewCamPose(cin, { push: S1_PUSH });
  for (const m of moves) {
    if (t < m.t0) break;
    p = arcPose(p, m.to, minJerk(seg(t, m.t0, m.t1)));
  }
  shoot(cin, p);
}

const section: CinemaSection = {
  setup(ctx) {
    view = new View();
    ctx.group.add(view.group);
    IT = introTimes(ctx);
    T = v1Times(ctx);
    ctxRef = ctx;
  },
  update(ctx, sub) {
    const t = sub.t;
    const sing = smooth(seg(t, T.the1 - 0.3, T.world1)) * (0.75 + 0.25 * smooth(seg(t, T.singing - 0.2, T.singing + 0.3)));
    const sun = SUN.start + (SUN.climbed - SUN.start) * minJerk(seg(t, T.sun, T.skyEnd)) + (SUN.end - SUN.climbed) * seg(t, T.skyEnd, T.end);
    const field = FIELD.from + (FIELD.to - FIELD.from) * seg(t, T.work, T.the4);
    const smoke = 0.7 + 0.3 * smooth(seg(t, T.hum - 0.1, T.hum + 0.4)) * (1 - 0.5 * seg(t, T.humEnd + 1, T.humEnd + 4)); // → V1_END.smoke
    view.update(
      viewState(1, {
        birds: 4,
        land: minJerk(seg(t, T.birds - LAND[0], T.singingEnd + LAND[1])),
        singing: sing,
        sun,
        field,
        smoke,
        androids: 0.6 + (V1_END.androids - 0.6) * seg(t, T.the3, T.androids),
      }),
      t,
    );
    // the print's last passes are still soaking in as v1 begins
    const s = introState(IT, t, ctx.cin.portrait);
    view.passes(s.passes, s.wet, s.stroke);
    camera(ctx.cin, t);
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
    if (aFarms > 0) slip(cin.hud, box(SLIP_FARMS), A_V1.farms, { id: 'world/v1/farms', reveal: aFarms, size: cin.portrait ? 40 : 36, maxLines: cin.portrait ? 2 : 1 });
  },
  lyrics: () => ({ ...DAY, place: 'low' }),
};
export default section;
