import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { V2, BOSS } from '../copy.ts';
import { Figure, climbAt, poseAt, type PoseName } from '../../../heroes/ld-figures.ts';
import { Pennant } from './e-world.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { NeonSign, ldSurface, neonFrame, neonRealize, strike, unstrike } from '../../../heroes/ld-neon.ts';
import { EnamelPlate, NeonFlag, NixieRow, SignMount, CompanySign, WorkLamp, spin, lampOn, signShopReady, FLAGS } from '../../../heroes/ld-signs.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg } from '../../../kit/anim.ts';
import { v2Times, type V2Times } from './c-time.ts';
import { buildRow, rungTimes, rungAt, offsetFrom, checkClimber, type RowTower } from './c-row.ts';
import { stencilText, arrowSign } from './c-signs.ts';

/**
 * V2 (builder C) · 112.83–124.80 · "World leaders climbing, 'national security' / 'If we don't, they will, can't
 * let them get ahead of me' / No scientist alive can name the fatal rung / Is it two-fifty-seven thousand AI chips?
 * Nobody can do that sum" (docs/storyboard-17.md › V2; book: Ch. 12, public decision-makers face the same
 * incentives, another rung may be vital for national security; nobody can do the calculation, "exactly 257,000
 * GPUs" is its made-up example; Ch. 13: nothing magic about 100,000, nobody knows 99,999 is okay).
 *
 *  W1  start–national   low along the row at the towers' feet: on "World" each company sign turns on its mount and
 *                       comes round as a stylized fictional flag, one tower after another; on "leaders" each climber
 *                       sign switches to a leader (a sash and a medal); on "climbing," they climb
 *  W2  national–No      frontal between the two flag towers (3 and 4): NATIONAL SECURITY strikes in stencilled neon
 *                       across the gap on "national"; THEY WILL! arrow signs strike pointing at each other (mirror
 *                       images) on "they" / "will,"; on "get" and "me" both leaders step up together
 *  W3  No–Is            on the set roof: the scientist (lab coat, round glasses) beside the FATAL RUNG CALCULATOR,
 *                       its Nixies dark between the enamel plates DANGER ABOVE … AI CHIPS?; he shrugs on "fatal"
 *  W4  Is–end           close on the calculator: the Nixies roll and show 257,000 on "two-fifty-seven" (a question:
 *                       the plates make it DANGER ABOVE 257,000 AI CHIPS?); they can't hold it: 100,000 on "Nobody",
 *                       99,999, 8 on "can", and the ? cathode in every tube on "do" (held through "that sum")
 *
 * Words: copy.ts › V2 (and BOSS.towers for the companies). Word times: c-time.ts (v2Times). EDIT.md › C.
 */

// ---------------------------------------------------------------- tweakables
/** the towers (A's row): the two flag towers of W2 and the others along the row */
const T_A = 3;
const T_B = 4;
const T_OTHERS = [2, 5];
/** each tower's flag (FLAGS index: designs with a strong emblem, chevron, ring, diamond, two rings): towers 2, 3, 4, 5 */
const FLAG_OF: Record<number, number> = { 2: 7, 3: 1, 4: 2, 5: 10 };
/** the rung every leader stands on at the start, and the two lockstep steps of W2 */
const FIRST_RUNG = 1;
/** the turn of the foot signs: duration (s), how far ahead of "World" tower 3's starts, and the stagger from tower to tower (s) */
const TURN = { dur: 0.5, lead: 0.1, stagger: 0.16 };
/** W3 opens with the calculator's sign and the scientist already lit: both strike this long before the cut on "No"
 *  (they are hidden until the cut, and a hidden sign throws no light), so the shot's first frames never blink
 *  (sweep 10, critic 3 #3: the figure struck 0.1 s before the cut and the sign on it, so two frames into the shot the
 *  figure went dark for a frame and the sign on the frames either side). 0 = the sign strikes on the cut again */
const W3_PRELIT = 0.45;
/** the climber → leader switch: the climber's tubes go out, the leader's strike this much later (s) */
const SWAP_GAP = 0.06;
/** W1 (round 3, 2026-10-25): the leader steps up a rung on "climbing," as a neon pose switch (one frame: the film's
 *  animated-sign language), so the lens must be all but still then. Through the old push-and-crane (≈40 px a frame at
 *  that instant) the switch read as the whole frame jumping a rung (review-a, 113.63). W1 is now ONE slow level push
 *  (min-jerk from `lead` s after "World" to `land` s before "national") on a frame that holds all three beats: the foot
 *  sign turning into the flag ("World"), the climber switching to a leader ("leaders") and his step onto the rung above
 *  ("climbing,"). The lens and its aim sit `aimK` of the way from the flag's centre up to his chest on that rung,
 *  `dist0` → `dist1` m in front of the sign, `side` m off the tower's centre (the aim `aimSide` of that); `p…` for 9:16,
 *  framed higher so his raised arm stays under the lyric */
const W1_CALM = { lead: 0.1, land: 0.05, aimK: 0.55, dist0: 10.6, dist1: 9.5, side: -1.0, aimSide: 0.7, fov: 44, paimK: 0.8, pdist0: 8.9, pdist1: 8.1, pside: 0.2, pfov: 64 };
/** W1 in 9:16, room at the frame's foot (sweep 10 round 9, critic 9's defect 3): the foot sign turns into the flag on
 *  "World" (0.5 s); as it swings, its near end comes 2 m toward the lens and, in the phone frame, crossed the lower
 *  edge (the "...CORP" end cut by it at 113.0), and the flag then sat on that edge. The 9:16 aim sits at `aimK` of the
 *  way from the flag's centre up to the leader's chest (it was W1_CALM.paimK, 0.8): half a metre lower, the turning
 *  sign whole, the flag clear of the edge, the leader's raised arm still under the lyric. `?w1foot=0` = as it was;
 *  QA: `&w1aim=<k>`. 16:9 holds the turning sign whole already and does not change */
const W1_FOOT_P = (() => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const q = sp ? Number(sp.get('w1aim') ?? NaN) : NaN;
  return { on: !(sp && sp.get('w1foot') === '0'), aimK: isFinite(q) ? q : 0.7 };
})();
/** W2's lyric width in 16:9 (fraction of the frame): narrow enough to sit between the two leaders' towers (9:16 puts
 *  it high in the black above the sign instead) */
const W2_LYRIC_W = { land: 0.4 };
/** W2 in 9:16 (sweep 7): from 36 m out the two flag towers stood tiny at the edges of a tall black frame. Now low on
 *  the set roof and nearer (`y`, `d` m in front of the towers' line, rising `rise` m and pushing `push` m as the
 *  leaders climb), a wide lens looking up: the two leaders' towers rise either side and lean in overhead, NATIONAL
 *  SECURITY and the THEY WILL! arrows between them, the wet roof's reflections below. `lid`: the cloud lid over the
 *  towers lit from below (ld-night `cloudLit`), both aspects */
const W2_P = { y: 1.5, d: 22.5, rise: 0.8, push: 1.0, aimY: 8.6, aimRise: 0.6, fov: 74, lid: 3.0 };
/** the shutter during that move (a shorter one keeps the plates from smearing) */
const W1_SHUTTER = 0.45;
/** the foot sign mount: spindle height (m), the flag's width (m) */
const MOUNT_H = 2.3;
const FLAG_W = 2.6;
/** the flag's tubes stand this far behind the company sign's can (m), so the can is its backer, never in front of it */
const FLAG_OFF = 0.05;
/** NATIONAL SECURITY: the box it's fitted to, centred between the flag towers (m: centre y, width, height) */
const SECURITY = { y: 13.2, w: 9.5, h: 3.4 };
/** THEY WILL! arrows: size (m) and centre height; the gap between their tips (m) */
const ARROW = { w: 6.4, h: 1.9, y: 10.0, gap: 0.5 };
/** the steel holding NATIONAL SECURITY and the arrows between the towers: chord heights (over the words, between words and
 *  arrows, under the arrows; m above the roof), a chord's and a web member's section, the bay, how far off the towers' face */
const GANTRY = { chords: [15.2, 11.25, 8.8], chord: 0.11, web: 0.05, bay: 2.0, z: 0.05 };
/** the calculator on the set roof: its centre (world x, z: in the dark gap between the flag towers' plates), the cabinet (m) and the Nixie row */
const CALC = { x: -1.4, z: 2.2, w: 3.6, h: 1.1, d: 0.7, nixieH: 0.44 };
/** 9:16 stacks it (title, DANGER ABOVE, the Nixies, AI CHIPS?): a narrower cabinet */
const CALC_STACK = { x: -1.4, z: 2.2, w: 1.75, h: 1.0, d: 0.7, nixieH: 0.44 };
/** the calculator's cabinet (sweep 7, critic-k #4: it was a featureless black box, a placeholder crate under the Nixies):
 *  a painted sheet-steel instrument cabinet in the sign shop's medium. `paint` its enamel (a dark instrument green-grey,
 *  light enough that the plates' lamps show it: the old '#15171c' read black), `plinth` the recessed kick base's height
 *  (m), the front `bezel` (strip width, how far it stands proud, its inset from the cabinet's edges, the rivet pitch),
 *  the `louvre` banks (slats, their pitch and depth), the brass maker's `badge` (w, h) and the range `knob` (radius),
 *  and the two pilot `jewels` (amber POWER, red OVER) glowing steadily. 9:16's AI CHIPS? plate hangs on the cabinet's
 *  face, so there the service panel stops `stackTop` m above the floor, under the plate */
const CABINET = {
  paint: '#36443e', plinth: 0.09,
  bezel: { w: 0.035, proud: 0.012, inset: 0.06, rivet: 0.14 },
  louvre: { n: 7, pitch: 0.055, depth: 0.03 },
  badge: { w: 0.42, h: 0.13 }, knob: 0.055,
  jewels: { r: 0.016, amber: '#ffb24a', red: '#ff3b2a', gain: 1.6 },
  stackTop: 0.37,
};
/** the plates' caged work lamps (WorkLamp power; `pin` keeps them in the night's light set once lit, ld-neon
 *  NightLight.pin). Unpinned they fell out of the 24 strongest lights among v2's signs, so the plates and the cabinet
 *  were lit only by the orange title and Nixies: white enamel turned orange-tan on the red band (critic-k #4:
 *  "DANGER" barely legible) and the cabinet's front, under the title, got no light at all. 9:16 hangs no lamp over
 *  DANGER ABOVE (its AI CHIPS? lamp hangs under that plate) */
const PLATE_LAMP = { danger: 1.0, chips: 1.2, pin: true };
/** WHY CHIPS (round 8, fourth stretch; critic 4 and 8): the AI CHIPS? plate reads AI CHIPS? in its black band (as the
 *  DANGER plate's red one) with MORE CHIPS = A SMARTER AI (copy.ts V2.chipsWhy) under it, so a viewer who never read
 *  the book learns why the sum counts chips. `?chipswhy=0` = the one-line plate */
const CHIPS_WHY = !(typeof location !== 'undefined' && location.search.includes('chipswhy=0'));
/** 16:9: two small caged lamps on short arms off the cabinet's face just under its top, the arm's wall plate on the
 *  face (WorkLamp's arm is 0.32 × its scale long), at `x` (× its width) from its centre, so its front reads as painted steel (the plates' lamps hang too high and too far
 *  forward to reach it, and the title and the Nixies stand behind its face). `scale` the lamp's size, `power` its light,
 *  `drop` m under the cabinet's top; they click on `lag` s after the plates' lamps. 9:16 needs none: AI CHIPS?'s lamp
 *  hangs under that plate, over the service panel */
const CAB_LAMP = { x: 0.27, drop: 0.1, scale: 0.5, power: 0.55, lag: 0.12 };
/** the scientist beside it (m from the cabinet's right edge, and in front) */
const SCI = { side: 0.6, front: 0.3 };
/** THE SCIENTIST'S STAND (round 8, fourth stretch; critic 4's AAA 5a, the half left: an outline with no frame floated
 *  on the roof). A rooftop sign's steel: a dark base plate under his feet (`w` x `d`, `h` thick) and a post behind him
 *  up to his shoulders (`post` m tall, `back` m behind the tubes), a short crossbar there, as the company signs'
 *  raceways stand. It doesn't move; his arms move in front of it. `?scistand=0` = no stand */
const SCI_STAND = { on: !(typeof location !== 'undefined' && location.search.includes('scistand=0')), w: 0.62, d: 0.34, h: 0.05, post: 1.45, back: 0.1, bar: 0.5 };
/** W3, the scientist's mirror image in the wet roof (sweep 10, round 7; critic 4's AAA 5a: "a fan of white speckle, not
 *  a stretched, broken mirror of the figure"). The figure stands on the roof, a metre from its own image, and two
 *  things of the roof's look scattered its thin outline into dots: the tar's grain pushes the mirror about by up to
 *  12 px a grain, and the long streak takes its samples 6 to 10 texels apart. In this shot only:
 *    streak  the roof's streak, in mirror texels (ld-night ROOF_LOOK.streak is 64 everywhere else)
 *    calm    0..1 how much less the grain pushes the mirror (ld-night `roofCalm`; 0 everywhere else)
 *  `&scimirror=0` = the shot as it was; QA: `&scistreak=<n>` and `&scicalm=<0..1>` try a value */
const SCI_MIRROR = { streak: 18, calm: 0.8 };
function sciMirror(on: boolean): { roofStreak?: number; roofCalm?: number } {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (!on || (sp && sp.get('scimirror') === '0')) return {};
  const num = (k: string, d: number) => {
    const q = sp ? sp.get(k) : null;
    const v = q === null ? NaN : Number(q);
    return isFinite(v) ? v : d;
  };
  return { roofStreak: Math.max(1, num('scistreak', SCI_MIRROR.streak)), roofCalm: num('scicalm', SCI_MIRROR.calm) };
}
/** the Nixies: after "Nobody" the digits it can't hold come this fast (s after the words) */
const TRY_99999 = 0.27;
/** the Nixie row's tubes (257,000 needs six: the comma is a cathode beside the 7) */
const NIXIES = 6;
/** the calculator title's light on the roof and the plates (NIGHT power) */
const TITLE_LIGHT = 0.7;
/** the title's height above the plates (m: clear of their work lamps) */
const TITLE_UP = 0.55;
/** lens */
const AP = { wide: 0.01, mid: 0.018, close: 0.02 };
const GRADE = { exposure: 1.0, bloom: 0.5, closeExposure: 0.85, closeBloom: 0.34 };

let T: V2Times;
let night: Night;
let row: RowTower[] = [];
let leaders: Figure[] = [];
let mounts: { m: SignMount; t0: number }[] = [];
let flags: NeonFlag[] = [];
let security: NeonSign;
let securityIds: number[][] = [];
let arrows: ReturnType<typeof arrowSign>[] = [];
let scientist: Figure;
let sciStand: THREE.Group | null = null;
let nixie: NixieRow;
let plateL: EnamelPlate;
let plateR: EnamelPlate;
let title: NeonSign;
let titleIds: number[] = [];
let calc: THREE.Group;
let cabLamps: WorkLamp[] = [];
let L: typeof CALC;
let readY = 1.3;
let calcTop = 2.4;
let pennants: Pennant[] = [];
let gantry: THREE.Group;

type ShotId = 'W1' | 'W2' | 'W3' | 'W4';
function shotAt(ft: number): ShotId {
  if (ft < T.national) return 'W1';
  if (ft < T.no) return 'W2';
  if (ft < T.is) return 'W3';
  return 'W4';
}

/** a leader's (time, rung) history: on rung FIRST_RUNG, a step on "climbing," and lockstep steps on "get" and "me" */
function leaderHist(k: number): [number, number][] {
  return [
    [-1e9, FIRST_RUNG],
    [T.climbing + k * 0.05, FIRST_RUNG + 1],
    [T.get, FIRST_RUNG + 2],
    [T.me, FIRST_RUNG + 3],
  ];
}
const leaderMove = (ft: number, k: number) => climbAt(ft, [T.climbing + k * 0.05, T.get, T.me], { from: FIRST_RUNG, first: k % 2 ? 'R' : 'L' });

/** what the Nixies show at ft */
function nixieShow(ft: number): { show: string; roll?: { t0: number; dur: number } } {
  const tries = V2.tries;
  if (ft < T.two57 - 0.35) return { show: '' };
  if (ft < T.nobody) return { show: tries[0], roll: { t0: T.two57 - 0.35, dur: 0.35 } };
  if (ft < T.nobody + TRY_99999) return { show: tries[1] };
  if (ft < T.can) return { show: tries[2] };
  if (ft < T.do) return { show: tries[3] };
  // the ? cathode lights in every tube: the answer is a question
  return { show: tries[4].repeat(NIXIES) };
}

/**
 * THE FATAL RUNG CALCULATOR's cabinet (CABINET; origin on the roof under its centre, front +z): a sheet-steel body
 * painted instrument green-grey (ld-neon SHEET seams and rivets), a top plate, a recessed kick plinth, and on its
 * front a riveted bezel round a service panel with two louvre banks, a brass maker's badge, a range knob and two
 * pilot jewels. Nothing stands forward of the front face but the bezel, the badge, the knob and the jewels, all
 * below the plates that hang on or over it (16:9 over the top; 9:16 AI CHIPS? on the face above `stackTop`).
 */
function buildCabinet(g: THREE.Group, c: typeof CALC, stack: boolean) {
  const C = CABINET;
  const paint = ldSurface({ color: C.paint, rough: 0.42, wet: 0.35, grit: 30, sheet: { seed: 2.3, panel: 0.6, rivet: 0.12 } });
  const trim = ldSurface({ color: C.paint, rough: 0.4, wet: 0.35, grit: 30 });
  const dark = ldSurface({ color: '#101214', rough: 0.5, wet: 0.3, grit: 20 });
  const brass = ldSurface({ color: '#a8824c', rough: 0.32, metal: 0.85, wet: 0.2, grit: 60 });
  const bake = ldSurface({ color: '#0d0c0b', rough: 0.28, f0: 0.05 });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  const front = c.d / 2;
  // the body on its plinth, a top plate flush at the front (the plates' lower edges stand on it) lapping the sides
  box(c.w, c.h - C.plinth - 0.03, c.d, paint, 0, C.plinth + (c.h - C.plinth - 0.03) / 2, 0);
  box(c.w + 0.03, 0.03, c.d + 0.015, trim, 0, c.h - 0.015, -0.0075);
  box(c.w - 0.08, C.plinth, c.d - 0.08, dark, 0, C.plinth / 2, 0);
  // the service panel inside the bezel
  const x0 = -c.w / 2 + C.bezel.inset, x1 = c.w / 2 - C.bezel.inset;
  const y0 = C.plinth + C.bezel.inset * 0.7;
  const y1 = stack ? C.stackTop : c.h - 0.03 - C.bezel.inset;
  const bw = C.bezel.w, bz = front + C.bezel.proud / 2;
  box(x1 - x0, bw, C.bezel.proud, trim, (x0 + x1) / 2, y1 - bw / 2, bz);
  box(x1 - x0, bw, C.bezel.proud, trim, (x0 + x1) / 2, y0 + bw / 2, bz);
  box(bw, y1 - y0 - 2 * bw, C.bezel.proud, trim, x0 + bw / 2, (y0 + y1) / 2, bz);
  box(bw, y1 - y0 - 2 * bw, C.bezel.proud, trim, x1 - bw / 2, (y0 + y1) / 2, bz);
  // round-head rivets down the bezel's middle, every `rivet` m
  const pts: THREE.Vector3[] = [];
  const zr = front + C.bezel.proud;
  const run = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / C.bezel.rivet));
    for (let k = 0; k < n; k++) pts.push(new THREE.Vector3(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, zr));
  };
  const ix0 = x0 + bw / 2, ix1 = x1 - bw / 2, iy0 = y0 + bw / 2, iy1 = y1 - bw / 2;
  run(ix0, iy0, ix1, iy0); run(ix1, iy0, ix1, iy1); run(ix1, iy1, ix0, iy1); run(ix0, iy1, ix0, iy0);
  const rv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0065, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), trim, pts.length);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  pts.forEach((p, k) => rv.setMatrixAt(k, new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 0.7, 1))));
  g.add(rv);
  // two louvre banks: rain hoods over a dark slot, each slat's top edge at the panel and its lower edge out
  const ph = y1 - y0 - 2 * bw;
  const bankW = (x1 - x0) * (stack ? 0.36 : 0.3);
  const n = Math.max(3, Math.min(C.louvre.n, Math.floor((ph - 0.06) / C.louvre.pitch)));
  const by0 = (y0 + y1) / 2 - ((n - 1) * C.louvre.pitch) / 2;
  for (const cx of [x0 + bw + 0.05 + bankW / 2, x1 - bw - 0.05 - bankW / 2]) {
    box(bankW, n * C.louvre.pitch, 0.004, dark, cx, (y0 + y1) / 2, front + 0.002);
    for (let k = 0; k < n; k++) {
      const s = box(bankW, C.louvre.pitch * 0.62, 0.006, trim, cx, by0 + k * C.louvre.pitch, front + C.louvre.depth * 0.5);
      s.rotation.x = -0.75;
    }
  }
  // the brass maker's badge (four screws) and the range knob on a brass skirt, between the banks; the pilot jewels
  const mid = (y0 + y1) / 2;
  const bx = stack ? 0 : -0.32;
  const badgeY = stack ? mid + 0.035 : mid + 0.06;
  const bdw = stack ? C.badge.w * 0.7 : C.badge.w, bdh = stack ? C.badge.h * 0.75 : C.badge.h;
  box(bdw, bdh, 0.004, brass, bx, badgeY, front + 0.002);
  box(bdw - 0.03, bdh - 0.03, 0.002, dark, bx, badgeY, front + 0.0045);
  box(bdw - 0.05, 0.012, 0.003, brass, bx, badgeY + bdh * 0.12, front + 0.006);
  box((bdw - 0.05) * 0.6, 0.008, 0.003, brass, bx, badgeY - bdh * 0.16, front + 0.006);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), brass);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(bx + sx * (bdw / 2 - 0.012), badgeY + sy * (bdh / 2 - 0.012), front + 0.005);
    g.add(sc);
  }
  if (!stack) {
    const kx = 0.3, ky = mid + 0.02;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(C.knob * 1.35, C.knob * 1.45, 0.008, 28), brass);
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(kx, ky, front + 0.004);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(C.knob * 0.8, C.knob, 0.04, 24), bake);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, ky, front + 0.028);
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.008, C.knob * 0.8, 0.004), brass);
    ptr.position.set(kx + 0.02, ky + 0.02, front + 0.049);
    ptr.rotation.z = -0.8;
    g.add(skirt, knob, ptr);
  }
  const jy = stack ? mid - 0.05 : mid - 0.07;
  const jx = stack ? [0.12, 0.2] : [-0.08, 0.02];
  [C.jewels.amber, C.jewels.red].forEach((col, k) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(C.jewels.r * 1.5, C.jewels.r * 1.5, 0.008, 18), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(jx[k], jy, front + 0.004);
    const jewel = new THREE.Mesh(new THREE.SphereGeometry(C.jewels.r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(C.jewels.gain) }));
    jewel.rotation.x = Math.PI / 2;
    jewel.position.set(jx[k], jy, front + 0.008);
    g.add(ring, jewel);
  });
}

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    T = v2Times(ctx);
    const { cin } = ctx;
    await signShopReady();
    night = await Night.create(cin, { layout: 'row', seed: 5 });
    ctx.group.add(night.group);
    const towers = [T_OTHERS[0], T_A, T_B, T_OTHERS[1]];
    // the climbers (company names on their chests) and, on "leaders", the same signs as leaders
    row = buildRow(cin, night, towers.map((i, k) => ({ i, role: 'climber' as const, name: BOSS.towers[i], seed: 70 + k * 3, poses: ['stop'] })));
    leaders = row.map((r, k) => {
      const f = new Figure({ role: 'leader', ladder: r.ladder, seed: 90 + k * 3, poses: ['stop', 'climbL', 'climbR'] });
      ctx.group.add(f.group);
      return f;
    });
    for (const r of row) ctx.group.add(r.fig.group);
    // the foot signs: each company's sign on a rotating mount, its back a flag
    row.forEach((r, k) => {
      const m = new SignMount({ height: MOUNT_H, width: 4.2, env: cin.envMap });
      const front = new THREE.Group();
      const sign = new CompanySign({ name: BOSS.towers[r.i], sub: BOSS.towerSubs[r.i], seed: 70 + k * 3, shape: 'box', env: cin.envMap });
      sign.group.position.y = MOUNT_H / 2 - sign.height / 2;
      front.add(sign.group);
      const flag = new NeonFlag({ design: FLAG_OF[r.i] % FLAGS.length, width: FLAG_W, seed: 80 + k, env: cin.envMap });
      const back = new THREE.Group();
      flag.group.position.y = MOUNT_H / 2;
      // the flag on the can's back, not inside it (sweep 9, critic #5: at the spindle the company sign's can stood in
      // front of the turned flag's tubes, a dark band across its design: an empty green frame with a smear)
      neonRealize(sign.group); // (measured below: its glass must be bent now, not when it is first drawn; ld-neon MEM)
      flag.group.position.z = -new THREE.Box3().setFromObject(sign.group).min.z + FLAG_OFF;
      back.add(flag.group);
      m.setFaces(front, back);
      r.tower.footFrame.add(m.group);
      r.sign = sign;
      flags.push(flag);
      // the turn cascades away from the camera (W1 looks along the row from tower 3's left: 3, then 4, then 5)
      mounts.push({ m, t0: T.world - TURN.lead + Math.max(0, r.i - T_A) * TURN.stagger });
    });
    // NATIONAL SECURITY across the gap between the flag towers, high in the dark
    const a = night.tower(T_A).base;
    const b = night.tower(T_B).base;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    security = new NeonSign({ minPx: 1.2 });
    const words = V2.security.split(' ');
    const S = stencilText(security, words, { id: 'ladder/v2/security', cx: 0, cy: 0, w: SECURITY.w, h: SECURITY.h, gas: 'white' });
    securityIds = S.ids;
    security.light(S.ids.flat(), { p0: { x: -SECURITY.w / 2, y: 0, z: 0.3 }, p1: { x: SECURITY.w / 2, y: 0, z: 0.3 }, power: 3 });
    security.build();
    security.group.position.set(mid.x, mid.y + SECURITY.y, mid.z + 0.4);
    ctx.group.add(security.group);
    // the gantry that holds them, tower to tower (sweep 8: the words hung in the air): chords, hangers and braces in steel,
    // standing just behind the tubes
    gantry = new THREE.Group();
    {
      const steel = ldSurface({ color: '#15161a', rough: 0.5, metal: 0.45, wet: 0.5 });
      const member = (x0: number, y0: number, x1: number, y1: number, th: number) => {
        const L = Math.hypot(x1 - x0, y1 - y0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(L, th, th), steel);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
        m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
        gantry.add(m);
      };
      const G = GANTRY;
      const xa = a.x - mid.x;
      const xb = b.x - mid.x;
      for (const y of G.chords) member(xa, y, xb, y, G.chord);
      const n = Math.round((xb - xa) / G.bay);
      for (let i = 0; i <= n; i++) {
        const x = xa + ((xb - xa) * i) / n;
        member(x, G.chords[0], x, G.chords[G.chords.length - 1], G.web);
        if (i < n) {
          const x2 = xa + ((xb - xa) * (i + 1)) / n;
          for (let c = 0; c + 1 < G.chords.length; c++) {
            const [y0, y1] = (i + c) % 2 ? [G.chords[c], G.chords[c + 1]] : [G.chords[c + 1], G.chords[c]];
            member(x, y0, x2, y1, G.web * 0.8);
          }
        }
      }
      gantry.position.set(mid.x, mid.y, mid.z + G.z);
      ctx.group.add(gantry);
    }
    // THEY WILL! ↔ THEY WILL!: tower A's points right at B, tower B's points left at A
    for (const dir of [1, -1] as const) {
      const s = arrowSign({ id: `ladder/v2/theywill-${dir > 0 ? 'a' : 'b'}`, text: V2.theyWill, w: ARROW.w, h: ARROW.h, dir, gas: 'white', seed: dir > 0 ? 3 : 4 });
      s.sign.group.position.set(mid.x - dir * (ARROW.w / 2 + ARROW.gap / 2), mid.y + ARROW.y, mid.z + 0.6);
      ctx.group.add(s.sign.group);
      arrows.push(s);
    }
    // THE FATAL RUNG CALCULATOR on the set roof: a steel cabinet with the Nixie row on it, the enamel plates that
    // make its reading a question (DANGER ABOVE [Nixies] AI CHIPS?), its neon title on a raceway; the scientist
    // beside it. 16:9 reads it left to right; 9:16 stacks it top to bottom (title, DANGER ABOVE, Nixies, AI CHIPS?)
    const stack = cin.portrait;
    L = stack ? CALC_STACK : CALC;
    calc = new THREE.Group();
    calc.position.set(L.x, 0, L.z);
    ctx.group.add(calc);
    const steel = ldSurface({ color: '#15171c', rough: 0.4, wet: 0.5, grit: 5 });
    buildCabinet(calc, L, stack);
    nixie = await NixieRow.create({ count: NIXIES, tubeHeight: L.nixieH, env: cin.envMap, seed: 4 });
    nixie.group.position.set(0, L.h, L.d * 0.15);
    calc.add(nixie.group);
    const [dangerHead, ...aboveRest] = V2.plateBefore.split(' ');
    const plateW = stack ? L.w * 0.86 : (L.w - nixie.width) / 2 - 0.1;
    const plateH = stack ? L.nixieH * 1.3 : L.nixieH * 1.25;
    plateL = await EnamelPlate.create({ id: 'ladder/v2/plate-before', style: 'danger', head: dangerHead, lines: [aboveRest.join(' ')], width: plateW, height: plateH, seed: 31, wear: 0.4, maxLines: 1, lamp: !stack, lampPower: PLATE_LAMP.danger });
    // (stacked, the lower plate's lamp hangs under it, clear of the Nixies)
    plateR = await EnamelPlate.create({ id: 'ladder/v2/plate-after', style: 'notice', ...(CHIPS_WHY ? { head: V2.plateAfter, lines: [V2.chipsWhy] } : { lines: [V2.plateAfter] }), width: plateW, height: plateH * (stack ? 0.85 : 1), seed: 33, wear: 0.4, maxLines: 1, lamp: true, lampPower: PLATE_LAMP.chips, lampSide: stack ? 'bottom' : undefined });
    let top: number;
    if (stack) {
      // DANGER ABOVE on a bracket over the Nixies; AI CHIPS? on the cabinet's face under them
      plateL.group.position.set(0, L.h + L.nixieH + 0.1 + plateH / 2, L.d * 0.15);
      plateR.group.position.set(0, L.h - 0.1 - (plateH * 0.85) / 2, L.d / 2 + 0.01);
      top = L.h + L.nixieH + 0.1 + plateH;
    } else {
      plateL.group.position.set(-(nixie.width / 2 + 0.05 + plateW / 2), L.h + L.nixieH * 0.6, L.d / 2 + 0.01);
      plateR.group.position.set(nixie.width / 2 + 0.05 + plateW / 2, L.h + L.nixieH * 0.6, L.d / 2 + 0.01);
      top = L.h + plateH;
    }
    calc.add(plateL.group, plateR.group);
    if (PLATE_LAMP.pin) for (const p of [plateL, plateR]) if (p.lamp) p.lamp.pin = true;
    cabLamps = stack ? [] : [-1, 1].map((sx) => {
      const lamp = new WorkLamp({ scale: CAB_LAMP.scale, power: CAB_LAMP.power });
      lamp.pin = true;
      lamp.group.position.set(sx * L.w * CAB_LAMP.x, L.h - CAB_LAMP.drop, L.d / 2 + 0.325 * CAB_LAMP.scale);
      calc.add(lamp.group);
      return lamp;
    });
    title = new NeonSign({ minPx: 1.2 });
    const titleY = top + TITLE_UP;
    const tf = neonFrame({ x: 0, y: titleY, z: L.d * 0.2 });
    const TT = title.text(V2.calcTitle, { id: 'ladder/v2/calc-title', frame: tf, box: { w: L.w * (stack ? 0.95 : 0.8), h: stack ? 0.62 : 0.34 }, gas: 'nixie', maxLines: stack ? 2 : 1, mount: 0.06 });
    titleIds = TT.tubes;
    title.raceway({ frame: neonFrame({ x: 0, y: titleY - (stack ? 0.31 : TT.cap * 0.4), z: L.d * 0.2 - 0.06 }), w: L.w * (stack ? 0.9 : 0.84), h: 0.08, depth: 0.08 });
    title.light(titleIds, { p0: { x: -L.w * 0.4, y: titleY, z: 0.5 }, p1: { x: L.w * 0.4, y: titleY, z: 0.5 }, power: TITLE_LIGHT });
    title.build();
    calc.add(title.group);
    // two posts hold the title's raceway (and, stacked, the DANGER plate's bracket)
    for (const x of [-L.w * 0.38, L.w * 0.38]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, titleY - L.h, 0.05), steel);
      post.position.set(x, L.h + (titleY - L.h) / 2, L.d * 0.2 - 0.12);
      calc.add(post);
    }
    readY = stack ? L.h + L.nixieH * 0.5 : L.h + L.nixieH * 0.6;
    calcTop = titleY + (stack ? 0.31 : 0.2);
    // pennants: each leader carries his nation's flag on a short pole over his shoulder
    pennants = row.map((r, k) => {
      const f = new Pennant({ design: FLAG_OF[r.i] % FLAGS.length, seed: 120 + k, light: 0.35, env: cin.envMap });
      ctx.group.add(f.group);
      return f;
    });
    scientist = new Figure({ role: 'scientist', seed: 101, poses: ['stand', 'shrug', 'pointL'] });
    ctx.group.add(scientist.group);
    if (SCI_STAND.on) {
      const S = SCI_STAND;
      const sm = ldSurface({ color: '#15171c', rough: 0.45, wet: 0.5, grit: 5 });
      const stand = (sciStand = new THREE.Group());
      const add = (g: THREE.BufferGeometry, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(g, sm);
        m.position.set(x, y, z);
        stand.add(m);
      };
      add(new THREE.BoxGeometry(S.w, S.h, S.d), 0, S.h / 2, 0);
      add(new THREE.BoxGeometry(0.045, S.post, 0.045), 0, S.h + S.post / 2, -S.back);
      add(new THREE.BoxGeometry(S.bar, 0.04, 0.04), 0, S.h + S.post - 0.02, -S.back);
      ctx.group.add(stand);
    }
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const portrait = cin.portrait;

    // ---- the towers: the climbers, then the leaders (the same signs, re-lettered), their rungs and plates
    row.forEach((r, k) => {
      const hist = leaderHist(k);
      const rung = rungAt(hist, ft);
      const move = leaderMove(ft, k);
      const swapAt = T.leaders + k * 0.04;
      r.fig.update(cin, t, { ft, pose: move.pose, motion: move.motion, ladder: r.ladder, rung, level: unstrike(ft, swapAt, 5 + k) });
      r.fig.group.visible = ft < swapAt + 0.25;
      leaders[k].update(cin, t, { ft, pose: move.pose, motion: move.motion, ladder: r.ladder, rung, level: strike(ft, swapAt + SWAP_GAP, 9 + k) });
      checkClimber(`v2/${r.i}`, t, ft < swapAt ? r.fig : leaders[k], r.ladder, rung);
      leaders[k].group.visible = ft >= swapAt;
      // his flag on its staff, resting on his shoulder, struck with him (e-world Pennant, as in hook 3)
      const pf = pennants[k];
      pf.group.visible = leaders[k].group.visible;
      pf.place(leaders[k]);
      pf.update(cin, ft, { on: swapAt + SWAP_GAP + 0.1 });
      const rt = rungTimes(hist, 14, 2);
      const pt = rungTimes(hist);
      r.ladder.update(cin, t, { frameT: ft, rungs: rt, payout: pt.map((x) => x + 0.12), top: pt.map((x) => x + 0.2) });
      mounts[k].m.update(t, [spin(mounts[k].t0, TURN.dur, 0.5, 0.12)]);
      r.sign?.update(t, { on: -1e9, level: 1, cin });
      flags[k].update(t, { level: 1, cin });
    });

    // ---- NATIONAL SECURITY (W2): strikes word by word on "national" and "security"
    security.group.visible = shot === 'W2';
    gantry.visible = shot === 'W2';
    security.set(securityIds[0], strike(ft, T.national, 21));
    security.set(securityIds[1] ?? [], strike(ft, T.security, 23));
    security.update(cin);
    // ---- THEY WILL! ↔ THEY WILL!
    arrows.forEach((s, k) => {
      s.sign.group.visible = shot === 'W2';
      const t0 = k === 0 ? T.they : T.will;
      const lv = strike(ft, t0, 31 + k);
      s.sign.set(s.ring, lv);
      s.sign.set(s.words, lv);
      s.sign.update(cin);
    });

    // ---- the calculator and the scientist (W3, W4)
    const onRoof = shot === 'W3' || shot === 'W4';
    calc.visible = onRoof;
    const ns = nixieShow(ft);
    nixie.update(ft, { show: ns.show, roll: ns.roll, level: ft >= T.two57 - 0.35 ? 1 : 0 });
    plateL.update(t, { lamp: lampOn(ft, T.no + 0.15), level: 1 });
    plateR.update(t, { lamp: lampOn(ft, T.no + 0.22), level: 1 });
    for (const lamp of cabLamps) lamp.setLevel(lampOn(ft, T.no + 0.22 + CAB_LAMP.lag));
    title.set(titleIds, strike(ft, T.no - W3_PRELIT, 41));
    title.update(cin);
    const sciMove = poseAt(ft, [[T.fatal, 'shrug'], [T.two57, 'pointL'], [T.nobody, 'shrug']], { first: 'stand' });
    // (9:16 W4 is close on the stacked reading with the scientist out of frame but his pointing arm, a bright squiggle
    //  over the DANGER plate's corner: sweep 9, critic #8. He stays in W3 and in 16:9's W4)
    scientist.group.visible = onRoof && !(cin.portrait && shot === 'W4');
    if (sciStand) {
      sciStand.visible = scientist.group.visible;
      sciStand.position.set(L.x + L.w / 2 + SCI.side, 0, L.z + SCI.front);
    }
    scientist.update(cin, t, { ft, pose: sciMove.pose, motion: sciMove.motion, at: { pos: new THREE.Vector3(L.x + L.w / 2 + SCI.side, SCI_STAND.on ? SCI_STAND.h : 0, L.z + SCI.front) }, strikeAt: T.no - Math.max(0.1, W3_PRELIT) });

    // ---- the camera
    const A = row[1].ladder.rungFrame(0).pos;
    const B = row[2].ladder.rungFrame(0).pos;
    const mid = A.clone().add(B).multiplyScalar(0.5);
    let pos!: THREE.Vector3;
    let tgt!: THREE.Vector3;
    let fov = 45;
    let ap = AP.mid;
    let close = false;
    let lid = 1;
    switch (shot) {
      case 'W1': {
        // on tower 3, level: the foot sign turning into the flag on "World", the climber sign above it becoming a leader
        // on "leaders", and his step up a rung on "climbing,", all inside one slow push (see W1_CALM)
        const n = row[1].tower.footFrame.getWorldPosition(new THREE.Vector3());
        const signY = n.y + MOUNT_H / 2;
        const chest = row[1].ladder.rungFrame(FIRST_RUNG + 1).pos.y + 1.2;
        const u = minJerk(seg(t, T.world + W1_CALM.lead, T.national - W1_CALM.land));
        const C = W1_CALM;
        const y = signY + (chest - signY) * (portrait ? (W1_FOOT_P.on ? W1_FOOT_P.aimK : C.paimK) : C.aimK);
        const side = portrait ? C.pside : C.side;
        const dist = portrait ? C.pdist0 + (C.pdist1 - C.pdist0) * u : C.dist0 + (C.dist1 - C.dist0) * u;
        pos = new THREE.Vector3(n.x + side, y, n.z + dist);
        tgt = new THREE.Vector3(n.x + side * C.aimSide, y + 0.02, n.z);
        fov = portrait ? C.pfov : C.fov;
        ap = 0.022;
        break;
      }
      case 'W2': {
        // frontal between the flag towers, easing up as the leaders climb in lockstep
        const u = minJerk(seg(t, T.national, T.no));
        if (portrait) {
          pos = new THREE.Vector3(mid.x, W2_P.y + u * W2_P.rise, mid.z + W2_P.d - u * W2_P.push);
          tgt = new THREE.Vector3(mid.x, W2_P.aimY + u * W2_P.aimRise, mid.z);
          fov = W2_P.fov;
        } else {
          pos = new THREE.Vector3(mid.x, 6.4 + u * 1.8, mid.z + 21 - u);
          tgt = new THREE.Vector3(mid.x, 9.8 + u * 0.8, mid.z);
          fov = 50;
        }
        lid = W2_P.lid;
        ap = AP.wide;
        break;
      }
      case 'W3': {
        // the scientist and the calculator, the flag towers rising behind into the cloud (soft: the calculator holds focus)
        const u = minJerk(seg(t, T.no, T.is));
        const cx = L.x + (L.w / 2 + SCI.side) / 2;
        pos = new THREE.Vector3(cx + (portrait ? 0.1 : 0.4) - u * 0.25, 1.55, L.z + (portrait ? 6.0 : 6.6) - u * 0.4);
        tgt = new THREE.Vector3(cx, 1.62, L.z);
        fov = portrait ? 62 : 46;
        ap = 0.03;
        break;
      }
      case 'W4': {
        // close on the reading: 16:9 the whole line left to right with the scientist's head and shoulders at the
        // right; 9:16 the stack large and central, the lyric under it
        const u = minJerk(seg(t, T.is, T.end));
        if (portrait) {
          const cy = (calcTop - 1.0) / 2;
          pos = new THREE.Vector3(L.x + 0.08 - u * 0.05, cy - 0.02, L.z + 4.6 - u * 0.25);
          tgt = new THREE.Vector3(L.x, cy, L.z);
          fov = 50;
        } else {
          pos = new THREE.Vector3(L.x + 0.45 - u * 0.1, readY - 0.05, L.z + 4.2 - u * 0.25);
          tgt = new THREE.Vector3(L.x + 0.5, readY + 0.18, L.z);
          fov = 42;
        }
        ap = 0.032;
        close = true;
        break;
      }
    }
    levelShot(cin, pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: ap });
    night.update(cin, t, { frameT: ft, cloudBase: A.y + 14, cloudLit: lid, ...sciMirror(shot === 'W3') });
    cin.grade.exposure = close ? GRADE.closeExposure : GRADE.exposure;
    cin.grade.bloom = close ? GRADE.closeBloom : GRADE.bloom;
    cin.grade.bloomRadius = 0.8;
    cin.grade.halation = 0.3;
  },

  shutter: (ctx, t) => (T && t >= T.world + W1_CALM.lead && t < T.national - W1_CALM.land ? W1_SHUTTER : 0.5),

  // the rap high in the black over the towers and the roof; low under the arrows in W2
  lyrics: (ctx, t) => {
    // after the cut to the loop, V4's last words leave from the top, where the loop's line hangs,
    // so they rise out of its way instead of hanging over the loop's first shot (the 124.8 seam)
    if (T && t >= T.end) return { ...CLIMB, place: 'high' };
    const s = T ? shotAt(t) : 'W1';
    // (low and narrow, between the two leaders' towers: wider, it covered them stepping up on "get" and "me"; high, it
    //  sits on NATIONAL SECURITY as the camera cranes)
    // (9:16: high in the black over NATIONAL SECURITY, full width: between the towers it wrapped to four rows)
    if (s === 'W2') return ctx.cin.portrait ? { ...CLIMB, place: 'high' } : { ...CLIMB, place: 'low', width: W2_LYRIC_W.land };
    if (s === 'W4') return { ...CLIMB, place: 'low', width: 0.66 };
    // (16:9: to the left of the tower, clear of the leader's head)
    if (s === 'W1') return ctx.cin.portrait ? { ...CLIMB, place: 'high' } : { ...CLIMB, place: 'high', x: 0.25, width: 0.4 };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
