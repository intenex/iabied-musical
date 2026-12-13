import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VERSE } from '../look.ts';
import { PRE } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, warpZ, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap, buildWrench } from '../../../heroes/ft-gap.ts';
import { preTimes, v1Times, introTimes, type PreTimes } from './a-time.ts';
import { region, blend, apply, push, type View } from './a-cam.ts';
import { aTries } from './a-tries.ts';
import { slipDraw, checklistDraw, rackStrokes, rackSideStrokes, cableStrokes, jackStrokes, tubeStrokes, tickStrokes, glowMaterial, hazeSprite, hazeMaterial } from './a-art.ts';

/**
 * PRE-CHORUS · 23.3–35.7 · "Before, the AI's small and weak…" (builder A).
 * Storyboard: docs/storyboard-13.md › PRE. Brief: docs/book/13-first-try.md. Book: Ch. 10, the opening and
 * "the gap": before, the AI can't escape, improve itself or invent new technology, so we can test it and fix it;
 * after, it's smarter than us and every fix has to already work. Ideas can only be tested before the gap.
 * The AI is a grown mind in a datacenter: a glow, never a robot.
 *
 * Shots (chosen by the FRAME's time):
 *   S1  → "After"     LEFT: a datacenter rack drawn in pen, a small blue glow inside on "AI's"; test tubes, the
 *                     wrench
 *   S2  → "Every"     RIGHT: the same rack, vast, inked across the right half from "After", the glow filling it
 *                     (light standing off the paper, a pool of blue on it); a cut in on "smarter". S2b from "all":
 *                     the crossing, held wide, lit from the lamp's side: S1's wrench slides by itself across the
 *                     line to the vast rack's foot (this film's tools move with no hand); on "change" the blue
 *                     lifts it off the paper and it dwindles into the glow (SLIDE, LOSE)
 *   S3  → "Only"      LEFT: checklists land one per beat, every box ticked; PASSED on "before"; then a cut to the
 *                     right side as "side" is sung: it is blank, and the slip lands
 *   S4  → end         a slow push into the right counter: TRY 1 OF 1
 * The camera (the polish pass, 2026-10-23): every shot holds or makes one slow eased move; no handheld, no kick
 * punches, no crash zooms (cuts instead).
 * Words: copy.ts PRE. Word times: a-time.ts. Art: a-art.ts. Camera: a-cam.ts. Edit map: ../EDIT.md (A · PRE).
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** S1's rack in pen (page cm, the front's bottom-left; `d` = its depth in the oblique sketch: the top and the hatched
 *  right side, drawn on "AI's") */
const RACK = { x: -13.0, y: -10.4, w: 5.0, h: 8.4, d: 1.1 };
/** the pen's label over the rack (page cm; it stays under the chorus zine's red marker arrow, which starts at y ≈ 0) */
const RACK_LABEL = { x: -10.9, y: -0.75, size: 0.36 };
/** S1, "…can't get away" (Ch. 10: before, it can't escape onto the internet): a wall jack labelled INTERNET drawn on
 *  "weak", then the rack's network cable curling out of its top to a loose plug that stops short of it on "can't",
 *  and the pen's note UNPLUGGED (page cm: the cable's start on the rack's top, the plug, the jack, the notes) */
const NET = { from: [-7.2, -1.6], plug: [-4.7, -2.3], jack: { x: -2.75, y: -2.3, s: 1.3 }, label: { x: -2.75, y: -1.15, size: 0.42 }, note: { x: -4.55, y: -3.4, size: 0.36 } };
const SMALL_GLOW = { x: -10.5, y: -6.2, size: 3.6, gain: 2.2 };
const TUBES = [
  { x: -5.6, y: -10.6, h: 2.6 },
  { x: -4.4, y: -10.6, h: 2.3 },
  { x: -3.2, y: -10.6, h: 2.7 },
];
/** the wrench lying beside the small rack in S1 (page cm; `rot` about the paper's normal: π + 0.35 points its open jaw
 *  up toward the line, ready to fix the small rack; `s` = its scale, 0.62 × 15 cm; `lift` = half its thickness, so it
 *  rests on the cockled paper, never in it) */
const WRENCH = { x: -4.4, y: -6.0, rot: Math.PI + 0.35, s: 0.62, lift: 0.25 };
/**
 * S2b, "After, it's smarter than us all, too late to change its ways" (sweep 7, window 8): the wrench crosses the line
 * BY ITSELF, as this film's tools always move (the pen writes with no hand, the stamps drop in from above the frame);
 * it was a large smooth CG hand with a navy cuff, the one generic-CG thing in a world of pen drawings and desk props.
 * From S1's place it slides along the paper, jaw first, across THE GAP onto the vast rack's foot (`to`, page cm, its
 * turn `rot`), starting `start` s from "all" (just after S2b's cut) and coming to rest `arrive` s from "change"; on
 * "change" the blue takes it (LOSE).
 */
const SLIDE = { start: -0.22, arrive: -0.1, to: { x: 2.6, y: -6.6, rot: Math.PI + 0.06 } };
/** the wrench taken on "change": over `dur` s it lifts off the paper and is drawn, accelerating, into the vast glow
 *  (`to`: page cm, z over the paper; low enough on the page that it dwindles to nothing inside S2b's 16:9 frame, not
 *  out through its top), turning (`spin` rad over the flight) and dwindling between `fade0` and `fade1` (shares of
 *  `dur`); it turns only once `clear` of the paper (a share of `dur`), so its ends never dip into it */
const LOSE = { dur: 1.15, to: { x: 7.0, y: -1.2, z: 4.5 }, spin: 1.1, clear: 0.18, fade0: 0.3, fade1: 1.0 };
/** sub-frames while the wrench is taken (8 elsewhere) */
const LOSE_SAMPLES = 16;
/** S1's framing (page cm regions, a → b = one slow push): the rack, its label, the jack, the tubes and the wrench fill
 *  it; 9:16 frames by width (`pcx`, `pcy`, `pw`: the rack's left edge to the wrench's ring by the line, aimed so the
 *  lyric band lies on the paper, not over the page's foot) */
const S1_CAM = {
  a: { cx: -7.4, cy: -5.4, w: 14.0, h: 13.6, tilt: 0.5, yaw: 0.06, pcx: -7.1, pcy: -4.9, pw: 14.8 },
  b: { cx: -7.7, cy: -5.5, w: 12.6, h: 12.4, tilt: 0.42, yaw: -0.04, pcx: -7.3, pcy: -5.0, pw: 14.4 },
};
/** how far the lamp dims for each glow */
const DIM_SMALL = 0.3;
/** the glows' light on the paper */
const SMALL_LIGHT = 6;
const BIG_LIGHT = 30;
const DIM_BIG = 0.62;
/** the vast rack: the small one's drawing, 2.4× (page cm, the front's bottom-left), inked fast from "After"; its
 *  oblique top and hatched side (`d` deep, hatched `gap` apart, `cross` = the shaded lower share cross-hatched,
 *  `reach` / `step` = its shadow's strokes on the paper) inked on "smarter" (sweep 7: it was the flat front alone,
 *  where S1's rack is a box). The side's back edge (x + w + d) stays inside the page's edge at 15 */
const BIG_RACK = { x: 1.0, y: -17.2, w: 12.0, h: 20.2, d: 1.75, gap: 0.5, cross: 0.45, reach: 0.15, step: 0.42 };
/** the vast glow: light standing off the paper (camera-facing haze layers) and a pool of blue on it */
const BIG_GLOW = { x: 7.6, y: -7.0, size: 34, gain: 0.24, layers: 6, rise: 1.6, back: 11, pool: { w: 26, h: 34, gain: 0.38 } };
/** S2a's cut in on "smarter" (page cm framed: the vast rack's upper half, where a label once slammed), held with a slow push to the crossing */
const LABEL_CAM = { cx: 7.4, cy: -1.6, w: 15.5, h: 6.0, tilt: 0.7, yaw: -0.22 };
/** a warm raking key from the lamp's side on the crossing wrench (page cm: where it stands, where it aims; low like
 *  v1's ROW_KEY, so the chrome catches warm light, not only the blue, and the wrench throws a real shadow up the page
 *  and reads as lying on it) */
const WRENCH_LIGHT = { pos: new THREE.Vector3(-22, -30, 12), aim: new THREE.Vector3(-0.5, -6.3, 0), intensity: 3200, angle: 0.42 };
/** S2 cameras (page cm): the vast side (from the left, across the line) */
const S2_CAM = {
  vast: { l: { pos: [-9, -30, 23], tgt: [6.2, -3.5, 2.6], fov: 34 }, p: { pos: [-6, -34, 38], tgt: [6.0, -4.5, 1.5], fov: 50 } },
};
/** S2b, the crossing (from "all" to the checklists): one framing of the line, the wrench's path from S1's place to the
 *  vast rack's foot and the glow that takes it (page cm region, the lens's tilt and yaw; 16:9 l / 9:16 p), a slow push
 *  (share of the distance), a deep focus so the wrench and the line are both sharp */
const REACH_CAM = {
  l: { cx: 1.0, cy: -4.9, w: 24, h: 12.5, tilt: 0.6, yaw: 0.05 },
  p: { cx: 0.9, cy: -4.6, w: 18, h: 20, tilt: 0.5, yaw: 0.05 },
  push: 0.06,
  aperture: 0.05,
};
/** S4: where the slow push ends (the right counter, framed above the lyrics); it starts wide (PUSH_FROM) on "Only".
 *  9:16 ends by the slip's width (`pw`; sweep 8: at 7 cm the slip's words ran off both edges of the frame) */
const PUSH = { cx: 7.25, cy: 8.6, w: 8.0, pw: 13.2, h: 8.4, tilt: 1.0, z: 1.3, low: 0.3 };
const PUSH_FROM = { cx: 7.25, cy: 8.0, w: 11.5, h: 9.6, tilt: 0.85, z: 1.0, low: 0.3 };
/** S3: the cut from the ticked checklists to the blank right side lands this long after "side" starts (the word is held
 *  ~0.9 s). Sweep 8 (the user: "one of the earlier stamps … doesn't actually show any text when it gets stamped"): it
 *  landed 0.4 s BEFORE "side", the very frame the stamp's tool finished lifting, so PASSED was never seen */
const BLANK_CUT_AFTER = 0.2;
/** S3: the blank right side's framing centre (page cm; 16:9 sits further right, so the checklists' edges leave the frame) */
const BLANK_X = { l: 9.7, p: 7.2 };
/** 16:9: the blank side's framing (page cm: centre y, height): close enough that no cut-off words of the checklists show at its left edge */
const BLANK_Y_L = 2.2;
const BLANK_H_L = 9.6;
/** S4 in 16:9: the push ends on the counter WITH the slip below it, both above the lyric band (the counter alone left
 *  the slip's typed words under the lyric); 9:16 keeps PUSH (its band lies on blank paper below the slip) */
const PUSH_L = { cx: 7.25, cy: 7.9, w: 13.5, h: 11.4, tilt: 0.95, z: 1.2, low: 0.3 };
const PUSH_FROM_L = { cx: 7.25, cy: 6.6, w: 17, h: 15, tilt: 0.8, z: 1.0, low: 0.3 };
const PUSH_APERTURE = 0.06;
/** checklists: centres and tilts; they land on P3's words in order. They stack nearly square, the offsets under each
 *  card's margins (sweep 8: at up to 0.9 cm the cards below showed fragments of words past the top card: "S", "2", "X") */
const CHECKS = [
  { x: -7.35, y: -7.65, rot: 0.02 },
  { x: -7.05, y: -7.8, rot: -0.015 },
  { x: -7.3, y: -7.95, rot: 0.01 },
  { x: -7.2, y: -8.1, rot: -0.01 },
];
const CHECK_W = 8.2;
/** the card's height, and the share of it kept clear at its foot for PASSED (sweep 8: the stamp printed over the items'
 *  words; the rows keep their old 6.4 cm above the foot) */
const CHECK_H = 8.6;
const CHECK_FOOT = (CHECK_H - 6.4) / CHECK_H;
/** where PASSED lands on the top card's foot (card cm from its centre), its size, and how high its tool hovers: high
 *  enough to be above S3's frame in both aspects, so the head comes down from outside the frame, not from mid-air */
const PASS_STAMP = { dx: 1.2, dy: -3.2, w: 4.9, h: 1.7, rot: -0.03, hover: 16 };
/** S3: each checklist card falls onto the page from this height (cm; the paper default is 10). From 10 cm the falling
 *  card came so near the lens that it drew as a big defocused, see-through copy over the card below for ~0.2 s
 *  (review-c, 30.8: ANSWERS / STOPS WHEN TOLD showing through it) */
const CHECK_FALL = 3;
/** S3's framing of the checklists (page cm; 16:9 is held by the height, 9:16 by the width; the lyric lies below the cards) */
const S3_FRAME = { cx: -7.0, cy: -8.1, w: 13.6, h: 11.8 };
/** the caption slip on the blank right side: high up, so it stays in frame into S4's push; it lands mid-pan */
const SLIP = { x: 7.2, y: 4.4, w: 12.4, h: 2.7, rot: -0.01 };
/** the slip lands this long after the cut to the blank side */
const SLIP_AFTER_CUT = 0.12;
/** 16:9: the read-along's max width in PRE (share of the frame width; the kit's default is 0.72). At 0.72 "Every safety
 *  test you'll run is on the before side" ran as one row across S3's red BEFORE | AFTER line, between "befo" and "re
 *  side" (critic-w2 #4); at this width it breaks in two and sits left of the line. The other PRE lines' rows already
 *  fit it (the widest, "After, it's smarter than us all,", is ~0.50), and so does v1's last line as it rises out */
const PRE_LYRIC_W = 0.53;
/**
 * 16:9, "After, it's smarter than us all, too late to change its ways" (P2) sits right of centre (`x`, frame share)
 * for its shots, from S2's cut to S3's: centred, its slip lay over the wrench at the lower left of S2's opening wide
 * (26.6-27.1), leaving only the jaw. The line it follows across the red line now shows whole on the page (sweep 10
 * round 9, critic 9's lyrics 3). The look moves only at those two cuts, when P1 and P3 are not yet or no longer up.
 * `&p2slip=0` = before (centred).
 */
const P2_SLIP_L = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('p2slip') === '0'), x: 0.65 };

interface St {
  T: PreTimes;
  page: FtPage;
  gap: FtGap;
  small: THREE.Mesh;
  big: THREE.Group;
  smallLight: THREE.PointLight;
  bigLight: THREE.PointLight;
  wrench: THREE.Group;
  stamps: Stamp[];
  pool: THREE.Mesh;
  wrenchLight: THREE.SpotLight;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S4';
function shotAt(T: PreTimes, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', T.p1 - 0.4],
    ['S2', T.p2 - 0.08],
    ['S3', T.p3 - 0.08],
    ['S4', T.p4 - 0.06],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: Math.min(cuts[i][1], ft), b: cuts[i + 1]?.[1] ?? T.p4End + 0.3 };
}

/** the wrench's half length (cm at scale 1: the open head's tip at −7.55, the ring's rim at +7.15) */
const WRENCH_HALF = 7.35;
/**
 * The wrench at song time t (page-local cm): at rest by the small rack; in S2b sliding along the paper across THE GAP
 * by itself (SLIDE: it rests on the highest point of the cockle under its ends and its middle, so it never sinks into
 * the sheet); on "change" lifted and drawn into the vast glow, turning and dwindling (LOSE); gone after.
 */
function wrenchAt(w: THREE.Object3D, T: PreTimes, t: number) {
  const u = minJerk(seg(t, T.all + SLIDE.start, T.change + SLIDE.arrive));
  const x = WRENCH.x + (SLIDE.to.x - WRENCH.x) * u;
  const y = WRENCH.y + (SLIDE.to.y - WRENCH.y) * u;
  const rot = WRENCH.rot + (SLIDE.to.rot - WRENCH.rot) * u;
  const hx = Math.cos(rot) * WRENCH_HALF * WRENCH.s, hy = Math.sin(rot) * WRENCH_HALF * WRENCH.s;
  const z = Math.max(warpZ(x, y), warpZ(x + hx, y + hy), warpZ(x - hx, y - hy)) + WRENCH.lift;
  const a = seg(t, T.change, T.change + LOSE.dur);
  w.visible = a < 1;
  if (a <= 0) {
    w.position.set(x, y, z);
    w.rotation.set(0, 0, rot);
    w.scale.setScalar(WRENCH.s);
    return;
  }
  // taken: it lifts off first (the rise eases out), then is drawn, accelerating, toward the glow (an ease in)
  const pull = a * a;
  const rise = 1 - (1 - a) * (1 - a);
  w.position.set(x + (LOSE.to.x - x) * pull, y + (LOSE.to.y - y) * pull, z + (LOSE.to.z - z) * rise);
  const sp = LOSE.spin * Math.max(0, a - LOSE.clear) / (1 - LOSE.clear);
  w.rotation.set(sp, sp * 0.4, rot);
  w.scale.setScalar(Math.max(0.001, WRENCH.s * (1 - minJerk(seg(a, LOSE.fade0, LOSE.fade1)))));
}

/**
 * Everything PRE puts on the page itself (the rack and tubes in pen, the checklists, their PASSED stamp and their
 * ticks, the slip), keyed to PRE's words; the glows and the wrench are 3D, in setup(). Exported so
 * the page can be rebuilt elsewhere (a-pages.ts › aPageArt, the chorus photocopy).
 */
export function prePage(page: FtPage, T: PreTimes) {
  page.writeHeader(-20, -10);
  const stamps: Stamp[] = [];
  // S1: the rack, small and contained
  const rack = rackStrokes(RACK.w, RACK.h).map((s) => s.map(([x, y]) => [x + RACK.x, y + RACK.y] as [number, number]));
  page.ink(rack, { t0: T.p1 - 0.35, t1: T.ais - 0.05, weight: 0.045, liftCost: 0.15 });
  const side = rackSideStrokes(RACK.w, RACK.h, RACK.d).map((s) => s.map(([x, y]) => [x + RACK.x, y + RACK.y] as [number, number]));
  page.ink(side, { t0: T.ais - 0.25, t1: T.small, weight: 0.032, liftCost: 0.12 });
  page.ink(PRE.before.rack, { x: RACK_LABEL.x, y: RACK_LABEL.y, size: RACK_LABEL.size, align: 'center', t0: T.ais, t1: T.small + 0.2, weight: 0.045 });
  page.ink(jackStrokes(NET.jack.x, NET.jack.y, NET.jack.s), { t0: T.weak, t1: T.weak + 0.3, weight: 0.04 });
  page.ink(PRE.before.net, { x: NET.label.x, y: NET.label.y, size: NET.label.size, align: 'center', t0: T.weak + 0.3, t1: T.cant - 0.02, weight: 0.04 });
  page.ink(cableStrokes(NET.from[0], NET.from[1], NET.plug[0], NET.plug[1]), { t0: T.cant, t1: T.cant + 0.5, weight: 0.045, liftCost: 0.2 });
  page.ink(PRE.before.unplugged, { x: NET.note.x, y: NET.note.y, size: NET.note.size, align: 'center', t0: T.cant + 0.55, t1: T.away, weight: 0.035, color: 'red' });
  TUBES.forEach((tb, i) => {
    const st = tubeStrokes(tb.h).map((s) => s.map(([x, y]) => [x + tb.x, y + tb.y] as [number, number]));
    page.ink(st, { t0: T.small + i * 0.12, t1: T.small + 0.35 + i * 0.12, weight: 0.035, color: 'blue' });
  });
  page.skip(1); // a cut stamp's slot: the marks after it keep their layering and jitter
  // S2: the same rack, vast, on the right (gone with the glow: the right side is blank when the tests begin;
  // the glow itself is 3D)
  const big = rackStrokes(BIG_RACK.w, BIG_RACK.h).map((s) => s.map(([x, y]) => [x + BIG_RACK.x, y + BIG_RACK.y] as [number, number]));
  page.ink(big, { t0: T.p2 - 0.05, t1: T.smarter - 0.02, weight: 0.085, liftCost: 0.08, until: T.p3 - 0.1 });
  const B = BIG_RACK;
  const bigSide = rackSideStrokes(B.w, B.h, B.d, B.gap, { cross: B.cross, reach: B.reach, step: B.step }).map((s) => s.map(([x, y]) => [x + B.x, y + B.y] as [number, number]));
  // (its side takes the slot a cut stamp kept here, so the marks after it keep their layering and jitter)
  page.ink(bigSide, { t0: T.smarter - 0.1, t1: T.smarter + 0.55, weight: 0.06, liftCost: 0.05, until: T.p3 - 0.1 });

  // S3: checklists, every box ticked
  const landT = [T.p3, T.safety, T.test, T.run];
  let topLift = 0;
  CHECKS.forEach((c, i) => {
    const card = page.paper(checklistDraw(PRE.checklist.title(i + 1), PRE.checklist.items, `try/pre/check${i + 1}`, { share: CHECK_FOOT, label: PRE.checklist.result }), { x: c.x, y: c.y, w: CHECK_W, h: CHECK_H, rot: c.rot, t: landT[i], tape: 'none', curl: 0, drop: 0.28, height: CHECK_FALL, px: 70 });
    topLift = card.lift;
    // ticks in its four boxes, just after it lands (on top of the card)
    PRE.checklist.items.forEach((_, k) => {
      const rows = CHECK_H * (1 - CHECK_FOOT);
      const bs = rows * 0.1;
      const u0 = (0.07 - 0.5) * CHECK_W, v0 = CHECK_H / 2 - (0.3 + k * 0.16 + 0.03 + 0.1) * rows;
      const st = tickStrokes(bs * 1.1).map((s) => s.map(([x, y]) => card.at(u0 + x, v0 + y)));
      page.ink(st, { t0: landT[i] + 0.05 + k * 0.05, t1: landT[i] + 0.1 + k * 0.05, z: card.lift + 0.01, color: 'red', weight: 0.06, until: i < 3 ? landT[i + 1] : undefined });
    });
  });
  stamps.push(page.stamp(PRE.checklist.pass, { x: CHECKS[3].x + PASS_STAMP.dx, y: CHECKS[3].y + PASS_STAMP.dy, w: PASS_STAMP.w, h: PASS_STAMP.h, rot: PASS_STAMP.rot, t: T.before, tool: true, seed: 13, hover: PASS_STAMP.hover, z: topLift + 0.01 }));
  page.paper(slipDraw(PRE.slip, 'try/pre/slip'), { ...SLIP, t: T.side + BLANK_CUT_AFTER + SLIP_AFTER_CUT, tape: 'none', curl: 0.02, drop: 0.3 });
  return stamps;
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = preTimes(ctx);
    const V = v1Times(ctx);
    const I = introTimes(ctx);
    // the lamp dims so the AI's blue reads: a little for the small glow, a lot for the vast one
    const dim = (t: number) => 1 - DIM_SMALL * seg(t, T.ais - 0.1, T.ais + 0.3) * (1 - seg(t, T.p2 - 0.1, T.p2)) - DIM_BIG * seg(t, T.p2 - 0.1, T.smarter) * (1 - seg(t, T.p3 - 0.2, T.p3 + 0.4));
    const page = await FtPage.create(ctx.cin, { dim });
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    aTries(gap, I, V);
    ctx.group.add(page.group);
    const stamps = prePage(page, T);

    // S1: the rack, small and contained (its ink and stamp: prePage)
    const small = new THREE.Mesh(new THREE.PlaneGeometry(SMALL_GLOW.size, SMALL_GLOW.size), glowMaterial(SMALL_GLOW.gain));
    small.position.set(SMALL_GLOW.x, SMALL_GLOW.y, warpZ(SMALL_GLOW.x, SMALL_GLOW.y) + 0.05);
    small.renderOrder = 8;
    page.sheet.add(small);
    const smallLight = new THREE.PointLight(0x3d7bff, 0, 0, 2);
    smallLight.position.set(SMALL_GLOW.x, SMALL_GLOW.y, 1.2);
    page.sheet.add(smallLight);
    // the wrench: beside the small rack in S1, then (S2b) it crosses the line by itself and the blue takes it (wrenchAt)
    const wrench = buildWrench({ forged: true });
    wrench.scale.setScalar(WRENCH.s);
    page.sheet.add(wrench);

    // S2: the same glow, vast
    // the vast glow: camera-facing layers of light standing over the right half (it reads from any angle)
    const big = new THREE.Group();
    for (let k = 0; k < BIG_GLOW.layers; k++) {
      const sp = hazeSprite(BIG_GLOW.gain * (1 - k * 0.1));
      const sz = BIG_GLOW.size * (1 - k * 0.15);
      sp.scale.set(sz, sz, 1);
      // standing at the back of the rack and rising (so the rack's ink reads dark against it)
      sp.position.set((k % 2 ? 1 : -1) * k * 0.9, BIG_GLOW.back + (k % 3) * 0.8, 2 + k * BIG_GLOW.rise);
      big.add(sp);
    }
    big.position.set(BIG_GLOW.x, BIG_GLOW.y, warpZ(BIG_GLOW.x, BIG_GLOW.y));
    page.sheet.add(big);
    const bigLight = new THREE.PointLight(0x3d7bff, 0, 0, 1.6);
    bigLight.position.set(BIG_GLOW.x, BIG_GLOW.y, 9);
    page.sheet.add(bigLight);
    // the pool of blue on the paper (additive, soft-edged), under the rack's ink
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(BIG_GLOW.pool.w, BIG_GLOW.pool.h), hazeMaterial(BIG_GLOW.pool.gain));
    pool.position.set(BIG_GLOW.x, BIG_GLOW.y, warpZ(BIG_GLOW.x, BIG_GLOW.y) + 0.03);
    pool.renderOrder = 4;
    page.sheet.add(pool);
    // the warm light on the crossing wrench (from the lamp's side, over the reader's left shoulder)
    const wrenchLight = new THREE.SpotLight(0xffd8b0, 0, 0, WRENCH_LIGHT.angle, 0.9, 2);
    wrenchLight.position.copy(WRENCH_LIGHT.pos);
    wrenchLight.target.position.copy(WRENCH_LIGHT.aim);
    // it throws the wrench's real shadow on the paper, so the sliding wrench reads as lying on the page, not floating
    wrenchLight.castShadow = true;
    wrenchLight.shadow.mapSize.set(2048, 2048);
    wrenchLight.shadow.camera.near = 5;
    wrenchLight.shadow.camera.far = 120;
    wrenchLight.shadow.bias = -0.0002;
    wrenchLight.shadow.normalBias = 0.02;
    wrenchLight.shadow.radius = 4;
    page.sheet.add(wrenchLight, wrenchLight.target);
    page.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
    });
    wrench.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));

    ST.set(ctx, { T, page, gap, small, big, smallLight, bigLight, wrench, stamps, pool, wrenchLight });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    cin.renderer.shadowMap.enabled = true;
    page.update(t);
    s.gap.update(t);
    // the glows: small inside the rack from "AI's"; vast on the right from "After" until the tests begin
    const breathe = 0.85 + 0.15 * Math.sin(t * 5.2);
    const sk = seg(t, T.ais - 0.1, T.ais + 0.3) * (1 - seg(t, T.p3 + 0.6, T.p3 + 1.2));
    s.small.visible = sk > 0;
    s.small.scale.setScalar(0.8 + 0.2 * sk);
    (s.small.material as THREE.MeshBasicMaterial).opacity = sk * breathe;
    s.smallLight.intensity = SMALL_LIGHT * sk * breathe;
    const bk = minJerk(seg(t, T.p2 - 0.05, T.smarter + 0.3)) * (1 - seg(t, T.p3 - 0.2, T.p3 + 0.4));
    s.big.visible = bk > 0;
    s.big.scale.setScalar(0.3 + 0.7 * bk);
    s.big.children.forEach((m, k) => (((m as THREE.Sprite).material as THREE.SpriteMaterial).opacity = bk * (0.85 + 0.15 * Math.sin(t * 3.1 + k))));
    s.bigLight.intensity = BIG_LIGHT * bk;
    s.pool.visible = bk > 0;
    (s.pool.material as THREE.MeshBasicMaterial).opacity = bk;
    s.wrenchLight.intensity = WRENCH_LIGHT.intensity * seg(t, T.all - 0.4, T.all) * (1 - seg(t, T.ways + 0.2, T.p3));
    // the wrench: lying by the small rack, crossing the line by itself, taken by the blue on "change"
    wrenchAt(s.wrench, T, t);
    {
      const k = seg(t, T.change, T.change + 0.7);
      s.wrench.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
        if (m?.emissive) m.emissive.setRGB(0.15 * k, 0.35 * k, 1.1 * k);
      });
    }

    const sh = shotAt(T, sub.frameT);
    const ft = sub.frameT;
    let v: View;
    let ap = 0.11;
    if (sh.s === 'S1') {
      const A = S1_CAM.a, B = S1_CAM.b;
      const P = cin.portrait;
      const a = region(page, cin, P ? A.pcx : A.cx, P ? A.pcy : A.cy, P ? A.pw : A.w, A.h, { tilt: A.tilt, yaw: A.yaw, fovL: 32, fovP: 52 });
      const b = region(page, cin, P ? B.pcx : B.cx, P ? B.pcy : B.cy, P ? B.pw : B.w, B.h, { tilt: B.tilt, yaw: B.yaw, fovL: 32, fovP: 52 });
      v = blend(a, b, t, sh.a, sh.b);
    } else if (sh.s === 'S2') {
      // sub-shots by the FRAME's time: the vast side → the label → the crossing, held
      const P = (c: { pos: number[]; tgt: number[]; fov: number }, dx = 0): View => ({ pos: page.point(c.pos[0] + dx, c.pos[1], c.pos[2]), target: page.point(c.tgt[0] + dx * 0.5, c.tgt[1], c.tgt[2]), fov: c.fov });
      if (ft < T.all - 0.25) {
        // the vast side, then a crash zoom onto SMARTER THAN US · CAN'T BE CORRECTED as it slams
        // the vast side drifting slowly; a cut in to SMARTER THAN US · CAN'T BE CORRECTED as it slams on "smarter"
        const c = cin.portrait ? S2_CAM.vast.p : S2_CAM.vast.l;
        const L = LABEL_CAM;
        if (ft < T.smarter - 0.04) v = P(c, -1.5 + 1.2 * minJerk(seg(t, sh.a, T.smarter)));
        else v = push(region(page, cin, L.cx, L.cy, L.w, L.h, { tilt: L.tilt, yaw: L.yaw, fovL: 32, fovP: 48 }), t, T.smarter - 0.04, T.all - 0.25, 0.06);
      } else {
        // the crossing, held wide with a slow push: the wrench slides across the line to the vast rack's foot; on
        // "change" the blue lifts it off the paper and it dwindles into the glow (wrenchAt)
        const C = cin.portrait ? REACH_CAM.p : REACH_CAM.l;
        v = push(region(page, cin, C.cx, C.cy, C.w, C.h, { tilt: C.tilt, yaw: C.yaw, fovL: 32, fovP: 50, low: 0.3 }), t, T.all - 0.25, sh.b, REACH_CAM.push);
        ap = REACH_CAM.aperture;
      }
    } else if (sh.s === 'S3') {
      // the checklists landing (held, a slow push); a cut to the blank right side as "side" is sung
      const cut = T.side + BLANK_CUT_AFTER;
      if (sub.frameT < cut) v = push(region(page, cin, S3_FRAME.cx, S3_FRAME.cy, S3_FRAME.w, S3_FRAME.h, { tilt: 0.4, fovL: 32, fovP: 52 }), t, sh.a, cut, 0.06);
      else v = push(region(page, cin, cin.portrait ? BLANK_X.p : BLANK_X.l, cin.portrait ? -1.6 : BLANK_Y_L, 13.6, cin.portrait ? 13.2 : BLANK_H_L, { tilt: 0.42, yaw: -0.05, fovL: 32, fovP: 52 }), t, cut, sh.b, 0.05);
    } else {
      // one slow push into the right counter from "Only" to the end of the line (the counter close held above the
      // lyric band)
      const E = cin.portrait ? { ...PUSH, w: PUSH.pw } : PUSH_L;
      const f = region(page, cin, E.cx, E.cy, E.w, E.h, { tilt: E.tilt, z: E.z, low: E.low, fovL: 28, fovP: 42 });
      const W = cin.portrait ? PUSH_FROM : PUSH_FROM_L;
      const wide = region(page, cin, W.cx, W.cy, W.w, W.h, { tilt: W.tilt, fovL: 32, fovP: 52, z: W.z, low: W.low });
      v = blend(wide, f, t, sh.a, sh.b);
      ap = PUSH_APERTURE;
    }
    apply(cin, v, { aperture: ap });
    deskGrade(cin.grade, 1);
    // the vast glow cools the grade
    const cool = clamp01(bk);
    cin.grade.gain = [cin.grade.gain[0] - 0.08 * cool, cin.grade.gain[1], cin.grade.gain[2] + 0.1 * cool];
  },

  // (16:9: the whole section at PRE_LYRIC_W, so "Every safety test you'll run / is on the before side" breaks in two
  // and sits on the before side, left of the red line, in S3; one width for every line, so none re-wraps mid-line)
  lyrics: (ctx, t) => {
    const P = ctx.cin.portrait;
    const T = P || !P2_SLIP_L.on ? null : preTimes(ctx);
    const p2 = !!T && t >= T.p2 - 0.08 && t < T.p3 - 0.08;
    return { ...VERSE, place: 'low', scale: P ? 1.3 : 1.15, width: P ? undefined : PRE_LYRIC_W, ...(p2 ? { x: P2_SLIP_L.x } : {}) };
  },
  // the wrench taken by the blue (LOSE) turns as it rises: more sub-frames there, so it blurs instead of doubling
  samples: (ctx, t) => {
    const s = ST.get(ctx);
    return s && t > s.T.change - 0.05 && t < s.T.change + LOSE.dur + 0.05 ? LOSE_SAMPLES : 8;
  },
};
export default section;
