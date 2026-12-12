import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { clamp01, seg, smooth, easeInOutCubic, easeOutBack, easeOutExpo, spring, hit, lerp } from '../../../kit/anim.ts';
import { kickDip, kickEnv } from './kick.ts';
import { gradeOffice, OFFICE, drawSlate } from '../../../heroes/hc-office.ts';
import { flight, printedAt, LETTER } from '../../../heroes/hc-letter.ts';
import { tubeExitPose, exitFlaps } from './v2-letter.ts';
import { slam, inkMotion } from '../../../heroes/hc-stamp.ts';
import { curtainCurve, THEATRE } from '../../../heroes/hc-theatre.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { V4, SHARED } from '../copy.ts';
import { v4Times, type V4Times } from './v4-time.ts';
import { getWorld, hideProps, PLACE, verdictCam, VERDICT_GRADE, STAGE_SOAK, type World } from './v4-set.ts';
import { STUDY, studyStageKey } from './v4-study.ts';
import { B_ORBIT_AT } from './v4-orrery.ts';
import { follow } from '../../../kit/motion.ts';
import { paperTag, hairline, EDGE, TALLY_TAG } from './v4-hud.ts';
import { slamShutter } from './slam-shutter.ts';

/**
 * VERSE 4 (builder C) · 66.2–79.6 · Proposition No. 4: IT WILL LEAVE US EARTH.
 * Book: Ch. 5, THEY WON'T LEAVE US ALONE: "Earth is only 0.2 percent of the
 * mass of the solar system outside of the Sun", the fifty-billionaire asked
 * for $100M (0.2%) who says no; "Earth is where the AI starts; it's the most
 * convenient planet to use up first." (The take sings a palace for the ants.)
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   A LETTER  "Then surely it will leave us Earth and take the rest of space!" (chorus)
 *             letter No. 4 shoots from the tube and lands on the blotter, the line printing on
 *             it as it's sung (A's card, an engraved solar system); on "space!" focus racks
 *             across the desk to the brass orrery turning
 *   B ORRERY  "It's point-two percent of all the planets, but it's the starting place!"
 *             close on the orrery: on "point-two" every planet resizes to its MASS (Jupiter
 *             swells, Earth shrinks to a speck); the pie card beside it: EARTH = 0.2% of
 *             everything orbiting the Sun; on "percent" her pencil joins the sliver to Earth;
 *             on "starting" a tag on the speck: IT STARTS HERE (and a blue ring: the machine)
 *   C STUDY   "Go ask a fifty-billionaire for a hundred million, please,"
 *             the toy theatre's curtain rises on a painted study: a top-hatted gentleman at his
 *             desk, backlit by the window (no face); on
 *             "hundred" the money pie stands up at the foot of the stage beside the planets'
 *             pie: $100,000,000 of $50,000,000,000 = 0.2%; on "million" SAME SLIVER
 *   D ANTS    "To build a little palace for the ants, and see if he agrees!"
 *             a column of real ants marches across the stage toward a little ornate palace
 *             (it pops up on "palace"); on "agrees" he laughs (shoulders shake) and tosses the
 *             letter over his shoulder; the debunker's stamp slams the stage: 0.2% · DECLINED
 *
 * Words: copy.ts V4. Times: v4-time.ts. Set: v4-set.ts (shared with the chorus). Study:
 * v4-study.ts. Orrery: v4-orrery.ts. Pies: v4-pie.ts. HUD: v4-hud.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning
/** each shot cuts this long before its line's first word */
const CUT_LEAD = 0.14;
/** C: how far the pencil between the two slivers bows above them (px; below is negative): 16:9 under them, so SAME SLIVER sits
 *  in the gap between the cards at the pies' height (sweep 8: at 70 it printed over the left card's heading) */
const SLIVER_LIFT = { l: -110, p: 40 };
/** C (9:16): SAME SLIVER set aside to the right of the back card (a share of the frame's width): on the line it covered the pie's words */
const SLIVER_LABEL_X_P = 0.84;
/** B: how far the pencil's arc from the pie's sliver to Earth bows above them (px at 1080; sweep 8: at 170 / 120 it ran through the card's heading) */
const PENCIL_LIFT = { l: 20, p: 20 };
/** A: the letter leaves the tube this long before "Then" */
const SHOOT_LEAD = 0.05;
/** A: the card's flight from the tube (hc-letter flight): its time, its arc's height, its flips (the tube's despatch:
 *  it leaves the bore rolled and springs open face up, v2-letter tubeExitPose / EXIT_RUN, as every tube shot does) */
const A_FLIGHT = { dur: 0.45, arc: 0.14, spin: 1 };
/** A: the card comes to rest turned toward the camera (which looks along -x across it) */
const A_CARD_YAW = Math.PI / 2;
/** A: camera offsets from the card [x, y, z] while it reads the card from above; [landscape, portrait] */
const A_CAM = {
  read: [[0.36, 0.3, 0.03], [0.42, 0.42, 0.03]],
} as const;
/**
 * A: the low view to the orrery from "Earth" (sweep 7: it was 1.17 m off at eye height 7 cm, the orrery a small toy in
 * a black void): a toy-photographer's view a few centimetres off the desk, the orrery lit by its own Sun
 * (v4-orrery SUN_LIGHT) standing in the upper middle, the base clear of the read-along's hand-off at "space".
 * cam/look are offsets from the orrery's foot (PLACE.orrery) [x, y, z]; creep = the camera's slow drift over the view;
 * [landscape, portrait]
 */
/** A (9:16), round 8 (the critic's AAA 5): the low view swings round toward the toy theatre, so its warm front and
 *  footlights stand soft behind the orrery instead of black; `?orrerybg=0` keeps A_LOW.cam's 9:16 place */
const A_LOW_CAM_P2 = [0.55, 0.045, 0.45] as const;
const A_LOW_BG_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('orrerybg') !== '0';
const A_LOW = {
  cam: [[0.85, 0.03, 0.03], [0.6, 0.045, 0.16]],
  look: [[0, 0.04, -0.05], [0, 0.075, -0.03]],
  creep: [-0.03, 0.004, 0],
  fov: [30, 38],
} as const;
/** A: exposure while the paper card fills the frame under the lamp (it blows out at 1) */
const A_EXPOSURE = 0.72;
/** A: the cut from reading the card to the low view across it (toward the orrery) comes this long before
 *  "Earth" (the polish pass: it was a 1.7 s swing down that whipped at ~160 px a frame); each view creeps */
const A_CUT_LEAD = 0.08;
/** A: the rack focus to the orrery starts this long before "space" and takes RACK_DUR */
const RACK_LEAD = 0.25;
const RACK_DUR = 0.45;
/** A, the low view: where the focus sits before the rack (share of the way to the orrery's Sun; round 3, the critic's AAA gap
 *  1: at 0.8 the orrery arrived soft and stayed soft until "space") and the lens's aperture (was 0.006) */
const A_LOW_FOCUS = 1.0;
const A_LOW_AP = 0.0045;
/** A, the low view: a warm practical behind the orrery, off frame left (offset from its foot, m), so its brass arms take a
 *  rim and the desk behind it is lit, not black (round 3, the critic's AAA gap 1); colour, power, range. power 0 = off */
const A_RIM = { at: [-0.3, 0.17, -0.16] as const, color: 0xffb070, power: [0.2, 0.08], range: 0.9 };
/* (power: [16:9, 9:16]; in 9:16 the pool it lays on the desk reaches the read-along's band: keep that ground no lighter) */
/** B: the planets resize over this long from "point-two" (a spring) */
const RESIZE_FREQ = 1.1;
/** B: the camera's arc round the orrery (angle from the front, radius, height; start → end) */
const B_CAM = { a0: 0.3, a1: 0.6, r0: 0.42, r1: 0.33, y0: 0.13, y1: 0.105 };
/** B: the lean in to Earth around "starting": it starts `lead` s before the word and takes `dur` s (sweep 7: it was
 *  0.2 s before and 0.7 s long, a push that peaked ~29 px a frame; now it lands just before the cut to the study) */
const B_LEAN = { lead: 0.45, dur: 1.1 };
/** B portrait: the camera's arc (higher, looking down), and the pie card in front of the orrery
 *  (distance from the orrery toward the camera, sideways nudge) */
const B_CAM_P = { a0: 0.25, a1: 0.5, r0: 0.62, r1: 0.52, y0: 0.36, y1: 0.31 };
const B_PIE_P = { d: 0.2, dx: -0.04 };
/** B: the pie card's turn toward the camera */
const B_PIE_YAW = -0.15;
/** C: how much of the frame width the stage opening fills before the insert [landscape, portrait]
 *  (portrait shows the whole proscenium, header included, rather than cropping its lettering) */
const C_FILL = { near: [1.15, 0.7] };
/** C (9:16): once the curtain is up, the camera pushes in from the whole proscenium on the gentleman, landing as the
 *  insert cuts in, so "a fifty-billionaire" is seen (he stood ~30x70 px in the wide; mv-sweep-5): the opening's fill
 *  at the push's end, the aim's height (share of the opening's height), and how long after the shot opens it starts */
const C_PUSH_P = { fill: 1.55, aim: 0.36, after: 0.55 };
/** C (9:16): the push's timing (round 8, the critic's defect 8): it starts with the shot (the curtain still rising) and
 *  settles `settle` s before the insert's cut, eased gently (smoothstep), so the cut is taken from a still camera. It ran
 *  from `after` to the cut on a cubic: 1.5 s, the marquee smeared at its peak and the cut came 0.05 s after it settled.
 *  `?push4=0` shows that */
const C_PUSH_T = { after: 0.0, settle: 0.4 };
const C_PUSH_T_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('push4') !== '0';
/**
 * C: the SAME SLIVER insert on "hundred": the two pie cards at the foot of the stage, big enough to read.
 * Positions are [x from the theatre's centre, z]; look = the camera's target [x, y, z]; cam = the camera's
 * offset from it. 16:9: side by side; 9:16: the planets' pie behind, the money pie in front.
 * The push starts `lead` s before "hundred" and takes `dur`.
 */
const C_INSERT = {
  lead: 0.3,
  dur: 0.55,
  land: { planets: [-0.058, 0.2], money: [0.058, 0.2], look: [0, 0.064, 0.2], cam: [0, 0.03, 0.27], fov: 34 },
  port: { planets: [0, 0.06], money: [0, 0.3], look: [0, 0.062, 0.17], cam: [0, 0.27, 0.42], fov: 40 },
};
/** C: the insert is a cut, C_INSERT.lead before "hundred" (it was a 0.55 s push down that whipped); the stage
 *  view and the insert each creep slowly meanwhile */
const C_CUT = true;
/** C: the curtain rises this long after the shot opens (the old fast-start rise; `?curtain4=0` only) */
const CURTAIN_LAG = 0.05;
/** C: the curtain is already rising when the shot opens (it started `lead` s before the cut) and takes `dur` s, eased at
 *  both ends, as v3's does (A2_CURTAIN). Round 8: it stood closed for four frames and was gone in six (72.73-73.03),
 *  under a lyric hand-off: the busiest third of a second in the film. `?curtain4=0` shows that */
const C_CURTAIN = { lead: 0.3, dur: 1.2 };
const C_CURTAIN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('curtain4') !== '0';
/** C: the planets' pie stands up this long before "hundred"; the money pie on "hundred" */
const PIE_LEAD = 0.35;
/** D: the column is already marching MARCH_LEAD before "build" and its tail reaches the gate MARCH_DUR later (sweep 7:
 *  was 0.7 and 2.5, the column a strip at the frame's right edge for D's first second; now it is well in at the cut and
 *  marches a little slower, the lead reaching the gate as the palace pops up) */
const MARCH_LEAD = 1.5;
const MARCH_DUR = 3.0;
/** D: the stamp lands this long after "agrees" starts (the stressed "-grees") */
const STAMP_LAG = 0.06;
/** D: he bursts out laughing on "ants" (+ LAUGH_LAG) as the camera rises to him, and flicks the letter up over
 *  his shoulder on "he" (it sails over his hat and flutters down beside the print in TOSS_DUR) */
const LAUGH_LAG = 0.05;
const TOSS_DUR = 0.42;
/** the toy stage's light in the study shots: low footlights, so the gentleman is a backlit figure */
const STAGE_LIGHT = { foot: 0.3, glow: 0.22 };
/** exposure on the candlelit stage (the footlights bloom hard at 1) */
const STAGE_EXPOSURE = 0.85;
/** D: the camera in stage space [x, y, z], start → end of the shot; [landscape, portrait] */
const D_CAM = {
  from: [[-0.04, 0.16, 0.58], [-0.04, 0.2, 0.72]],
  to: [[-0.02, 0.15, 0.52], [-0.02, 0.19, 0.66]],
  /** where it looks (stage space): high enough that his hat and the letter's arc stay in frame */
  look: [0.0, 0.085, -0.01],
} as const;
/** D: the macro track among the ants (stage space): camera offset from the lead ant, how far ahead it
 *  looks, the lens; it leaves the ants this long before "ants" and is wide by "see" */
const D_MACRO = { off: [0.03, 0.03, 0.12], look: 0.015, fov: 34, leave: 0.25 };
/** D: a short shutter in the still macro keeps the marching ants crisp */
const MACRO_SHUTTER = 0.22;
/** D: the macro is a still view looking down on the column (16:9: from the front, the column marching across to the
 *  palace's gate; 9:16: from behind it, the column marching away up the frame to the palace) (stage space): the palace
 *  pops up on "palace" and the lens tilts up to it (look → lookUp) as focus racks to it (the polish pass: it used to
 *  track the lead ant at ~40 px a frame; sweep 7, critic-i #5: 16:9 opened on bare boards, the ants a strip at the right
 *  edge and the palace's place at the left edge, cut when it rose: now framed on the column and the gate, the palace
 *  whole); [landscape, portrait] */
const D_STILL = {
  cam: [[-0.04, 0.17, 0.41], [0.3, 0.13, 0.22]],
  look: [[-0.07, 0.01, 0.04], [0.02, 0.0, 0.05]],
  lookUp: [[-0.09, 0.03, 0.02], [-0.06, 0.02, 0.03]],
  fov: [30, 40],
} as const;
/** D (9:16), round 8 (the critic's AAA 4): the still camera looks this much further along the column (stage m), so the
 *  marching trail crosses the middle third of the frame, not its left edge, before the palace rises. `?antsframe=0` */
const D_ANTS_AIM_P = [-0.035, 0.0, 0.02] as const;
const D_ANTS_AIM_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('antsframe') !== '0';
/** D portrait: the macro camera waits ahead of the column (it marches toward -x) and looks back along it */
const D_MACRO_P = { off: [-0.07, 0.03, 0.07], look: -0.06, fov: 40 };
/** D: the macro hands over to the wide with a cut this long before "ants" (it was a 0.76 s swing up out of
 *  the column that whipped at ~150 px a frame), and the wide cuts in to the print this long after the die
 *  lands (it was a 0.26 s punch-in at ~500 px a frame). The macro camera trails the lead ant through a
 *  critically damped spring (MACRO_TRAIL Hz), so it slows to a stop with the ants instead of stopping dead */
const D_WIDE_CUT = 0.04;
const VERDICT_CUT = 0.16;
const MACRO_TRAIL = 1.1;
/** D: the stamp's hold on the boards and lift (quick, so the print reads before the cut) */
/** (round 3, the critic's row 7: `drop` 0.07 -> 0.14: the press came down from the flies in one frame, whole on his stage;
 *  now it falls through four frames, still landing on "-grees") */
const D_SLAM = { hover: 0.42, drop: 0.14, hold: 0.12, lift: 0.18 };
/** D (9:16): the verdict close-up starts with the press already gone (round 8, the critic's defect 9): its higher
 *  camera caught the lifting press as a bright smear past the lens on the cut's first frame (79.40), then its shadow
 *  crossing the print. 16:9's lower close-up never sees it. `?verdictlift=0` shows that */
const D_VERDICT_CLEAR_P = typeof location === 'undefined' || new URLSearchParams(location.search).get('verdictlift') !== '0';
/** D: where the tossed letter lands, relative to the verdict print (beside it, so the words stay clear) */
const LETTER_LAND = new THREE.Vector3(0.05, 0, 0.022);
/** D: the camera's dip on the stamp's slam after "agrees" (m at its bottom, kick.ts; the camera pass, 2026-10-26: was a
 * 12 mm shake at full on the impact's frame that the cut to the verdict carried into the chorus, the probe's 9:16 POP
 * at 79.2; the verdict, which the chorus opens on, holds still) */
const SLAM_DIP = 0.004;
/** lyric placement per shot: [landscape, portrait] fraction of frame height (D 16:9: low enough that a hand-off's outgoing line clears the slate) */
/** C (9:16, the insert): the line's height at the top: low enough that it stays in frame as it rises out of D's line's way */
// (sweep 8: 0.125 raised the outgoing line of the hand-off into D onto NO. 07 · HOPES & COPES, 75.9-76.3; C_INSERT.port.look lowers the cards to make the room)
const C_LYRIC_P = 0.16;
/** the line before D has gone this long before "To" (s) */
const LINE_GONE_LEAD = 0.1;
/** (round 3, the critic's row 13: C 16:9 0.9 -> 0.95, on the stage's apron under the footlights, off his legs and desk) */
const LYRIC = { A: [0.86, 0.84], B: [0.88, 0.86], C: [0.95, 0.88], D: [0.2, 0.16] } as const;
/** D (9:16), the wide: "To build a little palace for the ants, / and see if he agrees!" hangs from the top ('high', rows
 *  at 0.16 and 0.19 of the frame), and its second row lay on the library's window, which is the shot's key light now:
 *  grey and white on cream. The line stays where it is (both hand-offs depend on it); the wide looks D_TILT_P higher
 *  (stage space, m), which brings the stage's dark pelmet down behind both rows and the window below them (round 8;
 *  `?antsline=0` shows the old framing) */
const D_TILT_P = 0.075;
const D_TILT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('antsline') !== '0';
/** samples per shot (macro shots get more) */
const SAMPLES = { A: 10, B: 10, C: 9, D: 10 } as const;

type Shot = 'A' | 'B' | 'C' | 'D';
interface Span {
  shot: Shot;
  t0: number;
  t1: number;
}
interface State {
  T: V4Times;
  spans: Span[];
}
let S: State | null = null;
let W: World | null = null;

function spanAt(t: number): Span {
  let s = S!.spans[0];
  for (const x of S!.spans) if (t >= x.t0) s = x;
  return s;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** world point in the theatre's stage space */
function stageWorld(local: THREE.Vector3Like) {
  return W!.theatre.stageWorld(new THREE.Vector3(local.x, local.y, local.z));
}

// ---------------------------------------------------------------- shots
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
}

function shotA(ctx: SectionCtx, t: number, T: V4Times, sp: Span, frameT = t): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  // the letter: out of the tube, flipping, onto the blotter, its face turned to the camera (+x)
  const rest = { pos: PLACE.card4.clone(), yaw: A_CARD_YAW };
  const mouth = w.office.tubeMouth();
  const f = flight(t, T.then - SHOOT_LEAD, mouth, rest, A_FLIGHT);
  // out of the 56 mm bore rolled (no flip in the bore), springing open as it hands over to the flight
  const ex = tubeExitPose(t, T.then - SHOOT_LEAD, mouth, f, LETTER.card.h);
  const flip = lerp(2 * A_FLIGHT.spin, f.flip ?? 0, ex.w);
  const e = ex.pose;
  w.card4.set({ pos: e.pos, yaw: e.yaw, tiltX: e.tiltX, tiltZ: (e.tiltZ ?? 0) + flip * Math.PI, show: e.show, flex: ex.roll ? 0 : f.impact ?? 0, printed: printedAt(t, T.l1Words), beats: T.l1Words.length });
  w.card4.curl(ex.roll);
  // the orrery turning in the background
  w.orrery.update({ t, orbit: B_ORBIT_AT + (t - T.starting), mass: 0, sun: 1 });
  // camera: over the card while the hope prints, then down and forward across it to the orrery
  const card = PLACE.card4;
  const read = A_CAM.read[P ? 1 : 0];
  // (the polish pass: two framings joined by a cut on "Earth", picked on the frame's time; each creeps)
  const lowView = frameT >= T.earth - A_CUT_LEAD;
  const pRead = V(card.x + read[0], read[1], card.z + read[2]);
  const o = PLACE.orrery;
  const lc = P && A_LOW_BG_ON ? A_LOW_CAM_P2 : A_LOW.cam[P ? 1 : 0];
  const ll = A_LOW.look[P ? 1 : 0];
  const pLow = V(o.x + lc[0], lc[1], o.z + lc[2]);
  const tCard = V(card.x + 0.05, 0.0, card.z);
  const tOrr = o.clone().add(V(0, 0.07, 0));
  let pos: THREE.Vector3;
  let tgt: THREE.Vector3;
  if (!lowView) {
    const drift = easeInOutCubic(seg(t, sp.t0, T.earth - A_CUT_LEAD));
    pos = pRead.clone().add(V(-0.02, -0.02, 0).multiplyScalar(drift));
    tgt = tCard.clone();
  } else {
    const creep = easeInOutCubic(seg(t, T.earth - A_CUT_LEAD, sp.t1));
    pos = pLow.clone().add(V(A_LOW.creep[0], A_LOW.creep[1], A_LOW.creep[2]).multiplyScalar(creep));
    tgt = V(o.x + ll[0], ll[1], o.z + ll[2]);
  }
  const rack = smooth(seg(t, T.space - RACK_LEAD, T.space - RACK_LEAD + RACK_DUR));
  // (the low view: focus settles on the orrery's Sun as "space" is sung)
  const focus = lowView ? lerp(pos.distanceTo(tOrr) * A_LOW_FOCUS, pos.distanceTo(tOrr), rack) : pos.distanceTo(tCard);
  return { pos, tgt, fov: lowView ? A_LOW.fov[P ? 1 : 0] : P ? 44 : 34, focus, ap: lowView ? A_LOW_AP : 0.004 };
}

function shotB(ctx: SectionCtx, t: number, T: V4Times, sp: Span): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  const m = clamp01(spring(t, T.point, RESIZE_FREQ, 0.42));
  const start = smooth(seg(t, T.starting, T.starting + 0.3));
  w.orrery.update({ t, orbit: B_ORBIT_AT + (t - T.starting), mass: m, sun: 1 - 0.65 * smooth(seg(t, T.point, T.point + 0.8)), start });
  // camera: a slow arc round the orrery; on "starting" it leans in to Earth. Landscape: low and close
  // from the front, the pie card standing behind on the right. Portrait: higher, looking down past the
  // pie card standing in front of the orrery (the pie low in the frame, the planets above it)
  const u = easeInOutCubic(seg(t, sp.t0, sp.t1));
  const o = PLACE.orrery;
  const bc = P ? B_CAM_P : B_CAM;
  const a = lerp(bc.a0, bc.a1, u);
  const r = lerp(bc.r0, bc.r1, u);
  const pos = V(o.x + Math.sin(a) * r, lerp(bc.y0, bc.y1, u), o.z + Math.cos(a) * r);
  const tgt = V(o.x + (P ? 0.03 : 0.06), P ? 0.03 : 0.07, o.z - 0.02 + (P ? 0.05 : 0));
  if (P) {
    const am = (bc.a0 + bc.a1) / 2;
    w.piePlanets.group.position.set(o.x + Math.sin(am) * B_PIE_P.d + B_PIE_P.dx, 0, o.z + Math.cos(am) * B_PIE_P.d);
    w.piePlanets.group.rotation.y = am;
  } else {
    w.piePlanets.group.position.copy(PLACE.pieByOrrery);
    w.piePlanets.group.rotation.y = B_PIE_YAW;
  }
  w.piePlanets.set({ up: 1, glow: smooth(seg(t, T.percent, T.percent + 0.3)) });
  const earth = w.orrery.planetWorld('earth');
  const lean = smooth(seg(t, T.starting - B_LEAN.lead, T.starting - B_LEAN.lead + B_LEAN.dur));
  pos.lerp(earth.clone().add(V(0.05, P ? 0.12 : 0.05, 0.2)), lean * (P ? 0.2 : 0.35));
  const tg = tgt.lerp(earth, 0.45 * lean);
  return { pos, tgt: tg, fov: P ? 44 : 34, focus: pos.distanceTo(tg), ap: 0.0045 };
}

function stageParams(t: number, T: V4Times, sp: Span, shot: Shot) {
  const w = W!;
  const curtain = shot === 'C' ? (C_CURTAIN_ON ? smooth(seg(t, sp.t0 - C_CURTAIN.lead, sp.t0 - C_CURTAIN.lead + C_CURTAIN.dur)) : curtainCurve(t, sp.t0 + CURTAIN_LAG, Infinity, 0.75)) : 1;
  w.theatre.update({ t, curtain, drops: [1], footlights: STAGE_LIGHT.foot, glow: STAGE_LIGHT.glow, stageKey: studyStageKey() });
  const march = shot === 'D' ? clamp01((t - T.build + MARCH_LEAD) / MARCH_DUR) : 0;
  const laugh = shot === 'D' ? smooth(seg(t, T.ants + LAUGH_LAG, T.ants + LAUGH_LAG + 0.2)) : 0;
  const toss = shot === 'D' ? seg(t, T.he - 0.15, T.he - 0.15 + TOSS_DUR) : 0;
  const palace = shot === 'D' ? easeOutBack(clamp01((t - T.palace + 0.05) / 0.35), 2.2) : 0;
  w.study.update({ t, back: 1, laugh, laughT: t - (T.ants + LAUGH_LAG), toss, letter: 1, landAt: PLACE.stagePrint.clone().add(LETTER_LAND), march, ants: shot === 'D' ? 1 : 0, palace: shot === 'D' ? Math.max(0.0, palace) : 0, basket: 0.25, paper: 0 });
}

function shotC(ctx: SectionCtx, t: number, T: V4Times, sp: Span, frameT = t): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  stageParams(t, T, sp, 'C');
  // the two pies at the foot of the stage: side by side (16:9), one behind the other (9:16)
  const th = PLACE.theatre;
  const ins = P ? C_INSERT.port : C_INSERT.land;
  w.piePlanets.group.position.set(th.x + ins.planets[0], 0, ins.planets[1]);
  w.pieMoney.group.position.set(th.x + ins.money[0], 0, ins.money[1]);
  w.piePlanets.group.rotation.y = 0;
  w.pieMoney.group.rotation.y = 0;
  // (hidden until they rise: an empty easel on the desk reads as clutter)
  const pieShow = t > T.hundred - PIE_LEAD - 0.05 ? 1 : 0;
  w.piePlanets.set({ up: easeOutBack(clamp01((t - (T.hundred - PIE_LEAD)) / 0.4), 1.6), glow: 0.3, show: pieShow });
  w.pieMoney.set({ up: easeOutBack(clamp01((t - T.hundred) / 0.4), 1.6), glow: 0.3 + 0.4 * smooth(seg(t, T.million, T.million + 0.3)), show: pieShow });
  // camera: from the stalls, close on the stage and the gentleman; on "hundred" it pushes down onto the
  // two pies (the insert), him soft on the stage behind them
  const near = w.theatre.frontShot({ portrait: P, fill: P ? C_FILL.near[1] : C_FILL.near[0], lift: 0.02 });
  if (P) {
    const close = w.theatre.frontShot({ portrait: true, fill: C_PUSH_P.fill, lift: 0.02, aim: C_PUSH_P.aim });
    const k = C_PUSH_T_ON
      ? smooth(seg(t, sp.t0 + C_PUSH_T.after, T.hundred - C_INSERT.lead - C_PUSH_T.settle))
      : easeInOutCubic(seg(t, sp.t0 + C_PUSH_P.after, T.hundred - C_INSERT.lead));
    near.pos.lerp(close.pos, k);
    near.target.lerp(close.target, k);
  }
  const drift = easeInOutCubic(seg(t, sp.t0, T.hundred - C_INSERT.lead));
  const nPos = near.pos.clone().add(V(0.01, 0, -0.03).multiplyScalar(drift));
  const iTgt = V(th.x + ins.look[0], ins.look[1], ins.look[2]);
  const iPos = iTgt.clone().add(V(ins.cam[0], ins.cam[1], ins.cam[2]));
  const u = C_CUT ? (frameT >= T.hundred - C_INSERT.lead ? 1 : 0) : easeInOutCubic(seg(t, T.hundred - C_INSERT.lead, T.hundred - C_INSERT.lead + C_INSERT.dur));
  const creep = easeInOutCubic(seg(t, T.hundred - C_INSERT.lead, sp.t1));
  const pos = nPos.lerp(iPos, u).add(V(0, -0.004, -0.012).multiplyScalar(creep * u));
  const tgt = near.target.clone().lerp(iTgt, u);
  const focus = lerp(pos.distanceTo(stageWorld(STUDY.man)), pos.distanceTo(iTgt), u);
  return { pos, tgt, fov: lerp(near.fov, ins.fov, u), focus, ap: lerp(0.004, 0.0016, u) };
}

function shotD(ctx: SectionCtx, t: number, T: V4Times, sp: Span, frameT = t): Cam {
  const w = W!;
  const P = ctx.cin.portrait;
  stageParams(t, T, sp, 'D');
  // the stamp: giant against the miniature stage, down on the boards in front of him
  const tSlam = T.agrees + STAMP_LAG;
  const s = slam(t, tSlam, D_SLAM);
  const pr = w.stagePrint.mesh.getWorldPosition(new THREE.Vector3());
  const clearP = P && D_VERDICT_CLEAR_P && frameT >= tSlam + VERDICT_CUT;
  w.stamp.set({ pos: pr, yaw: Math.PI / 2 + 0.06, ...s, ...(clearP ? { show: 0 } : {}) });
  const im = inkMotion(t, tSlam);
  w.stagePrint.set({ amount: im.amount, spread: im.spread * STAGE_SOAK });
  // camera: down among the ants first (a macro track alongside the column, the palace popping
  // up ahead), then up and back over the footlights for him, the laugh and the stamp
  // the macro camera trails the lead ant along its path (a damped spring on the march: it eases to a stop with them)
  const marchAt = (s: number) => clamp01((s - T.build + MARCH_LEAD) / MARCH_DUR);
  const lead = w.study.leadAntAt(follow(t, marchAt, { freq: MACRO_TRAIL, zeta: 1, window: 2.0, hz: 120 }));
  void (P ? D_MACRO_P : D_MACRO);
  const ds = (a: readonly (readonly number[])[]) => a[P ? 1 : 0];
  const mPos = stageWorld(V(ds(D_STILL.cam)[0], ds(D_STILL.cam)[1], ds(D_STILL.cam)[2]));
  const rackPal = easeInOutCubic(seg(t, T.palace + 0.05, T.palace + 0.85));
  // as focus racks to the palace the lens tilts up to take in its domes
  const l0 = P && D_ANTS_AIM_ON ? ds(D_STILL.look).map((v, i) => v + D_ANTS_AIM_P[i]) : ds(D_STILL.look);
  const l1 = ds(D_STILL.lookUp);
  const mTgt = stageWorld(V(lerp(l0[0], l1[0], rackPal), lerp(l0[1], l1[1], rackPal), lerp(l0[2], l1[2], rackPal)));
  const palW = stageWorld(STUDY.palace.clone().add(V(0, 0.03, 0.03)));
  const mFocus = lerp(mPos.distanceTo(stageWorld(lead)), mPos.distanceTo(palW), rackPal);
  const u = easeInOutCubic(seg(t, T.ants - D_WIDE_CUT, sp.t1));
  const c0 = D_CAM.from[P ? 1 : 0];
  const c1 = D_CAM.to[P ? 1 : 0];
  const wPos = stageWorld(V(lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u), lerp(c0[2], c1[2], u)));
  const fp = stageWorld(V(-0.02, 0.03, 0.03));
  const wTgt = stageWorld(V(D_CAM.look[0], D_CAM.look[1] + (P && D_TILT_ON ? D_TILT_P : 0), D_CAM.look[2]));
  const k = frameT >= T.ants - D_WIDE_CUT ? 1 : 0;
  const pos = mPos.lerp(wPos, k);
  const tgt = mTgt.lerp(wTgt, k);
  const focus = lerp(mFocus, wPos.distanceTo(fp), k);
  // after the slam: down onto the print, so the verdict reads (the chorus opens on this same framing)
  const vc = verdictCam(w, P);
  const kv = frameT >= tSlam + VERDICT_CUT ? 1 : 0;
  pos.lerp(vc.pos, kv);
  tgt.lerp(vc.tgt, kv);
  const focusV = lerp(focus, vc.pos.distanceTo(vc.tgt), kv);
  pos.add(kickDip(kickEnv(s.after), SLAM_DIP * (1 - kv)));
  return { pos, tgt, fov: lerp(lerp(D_STILL.fov[P ? 1 : 0], P ? 50 : 38, k), vc.fov, kv), focus: focusV, ap: lerp(lerp(0.0012, 0.0026, k), 0.0009, kv) };
}

// ---------------------------------------------------------------- section
let RIM: THREE.PointLight | null = null;
const section: CinemaSection = {
  async setup(ctx) {
    W = await getWorld(ctx);
    const T = v4Times(ctx);
    const L = T.L;
    const cuts: { t0: number; shot: Shot }[] = [
      { t0: T.start, shot: 'A' },
      { t0: L[1] - CUT_LEAD, shot: 'B' },
      { t0: L[2] - CUT_LEAD, shot: 'C' },
      { t0: L[3] - CUT_LEAD, shot: 'D' },
    ];
    S = { T, spans: cuts.map((c, i) => ({ shot: c.shot, t0: c.t0, t1: cuts[i + 1]?.t0 ?? T.end })) };
    RIM = new THREE.PointLight(A_RIM.color, 0, A_RIM.range, 2);
    RIM.position.copy(PLACE.orrery).add(V(A_RIM.at[0], A_RIM.at[1], A_RIM.at[2]));
    ctx.group.add(RIM);
  },
  samples: (_ctx, t) => (S ? SAMPLES[spanAt(t).shot] : 8),
  shutter: (_ctx, t) => {
    if (!S) return 0.5;
    const sp = spanAt(t);
    // the letter's flight and the stamp's drop are fast: a short shutter keeps them crisp
    if (sp.shot === 'A' && (t < S.T.then + 0.6 || t > S.T.earth - 0.2)) return 0.25;
    // (from his laugh: short, so his heaving shoulders and the tossed letter stay crisp)
    if (sp.shot === 'D' && t > S.T.ants) return slamShutter(t, [S.T.agrees + STAMP_LAG], 0.25);
    if (sp.shot === 'D') return MACRO_SHUTTER;
    return 0.45;
  },
  update(ctx, sub: SubFrame) {
    const w = W;
    if (!w || !S) return;
    if (w.root.parent !== ctx.group) ctx.group.add(w.root);
    const t = sub.t;
    const cin = ctx.cin;
    const T = S.T;
    const sp = spanAt(sub.frameT);
    hideProps(w);
    w.orrery.group.visible = true;
    if (RIM) RIM.intensity = 0;
    // the office: lamplit; props a shot doesn't want are hidden
    const stamping = sp.shot === 'D' ? slam(t, T.agrees + STAMP_LAG, D_SLAM).jolt : 0;
    // the tube's flap blows wide as A's card leaves and holds while its roll is in the mouth, then bounces shut
    w.office.set({ t, jolt: stamping, flap: exitFlaps(t, [T.then - SHOOT_LEAD]), show: { tray: sp.shot !== 'A' } }, sub);
    let cam: Cam;
    switch (sp.shot) {
      case 'A':
        stageParams(t, T, sp, 'C');
        cam = shotA(ctx, t, T, sp, sub.frameT);
        if (RIM) RIM.intensity = sub.frameT >= T.earth - A_CUT_LEAD ? A_RIM.power[cin.portrait ? 1 : 0] : 0;
        gradeOffice(cin, { exposure: A_EXPOSURE });
        break;
      case 'B':
        stageParams(t, T, sp, 'C');
        cam = shotB(ctx, t, T, sp);
        break;
      case 'C':
        w.orrery.group.visible = false;
        cam = shotC(ctx, t, T, sp, sub.frameT);
        break;
      default: {
        w.orrery.group.visible = false;
        cam = shotD(ctx, t, T, sp, sub.frameT);
        // the close look at the print is darker and less bloomy: matte ink, not neon
        const kv = sub.frameT >= T.agrees + STAMP_LAG + VERDICT_CUT ? 1 : 0;
        gradeOffice(cin, { exposure: lerp(STAGE_EXPOSURE, VERDICT_GRADE.exposure, kv), bloom: lerp(0.32, VERDICT_GRADE.bloom, kv), halation: lerp(0.3, VERDICT_GRADE.halation, kv) });
      }
    }
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap });
    w.orrery.faceMark(cin.camera);
    if (sp.shot === 'B' || sp.shot === 'C') gradeOffice(cin, { exposure: sp.shot === 'C' ? STAGE_EXPOSURE : 1 });
  },
  hud(ctx, t) {
    const w = W;
    if (!w || !S) return;
    const cin = ctx.cin;
    const c = cin.hud;
    const T = S.T;
    const sp = spanAt(t);
    const P = cin.portrait;
    const k = P ? 1.35 : 1.15;
    drawSlate(cin);
    if (sp.shot === 'B') {
      // the resize note on the orrery, then the pencil from the pie's sliver to Earth, then the tag
      // the note hangs from Jupiter, the one that swells most
      const j = w.orrery.planetWorld('jupiter');
      const o = cin.project(j.clone().add(V(0, w.orrery.planetRadius('jupiter') * 0.9, 0)));
      const a1 = seg(t, T.point + 0.15, T.point + 0.45) * (1 - seg(t, T.planets + 0.3, T.planets + 0.6));
      paperTag(c, o.x + (P ? -60 : 40), o.y - (P ? 120 : 110), V4.orrery.sized.toUpperCase(), undefined, { a: a1, k: k * 0.85, anchor: { x: o.x, y: o.y }, W: cin.W, H: cin.H });
      const e = cin.project(w.orrery.planetWorld('earth'));
      const sl = cin.project(w.piePlanets.sliverWorld());
      const ha = seg(t, T.percent, T.percent + 0.2);
      hairline(c, sl, e, V4.planetPie.pct + ' = ' + V4.planetPie.slice, { a: ha * (1 - seg(t, T.starting - 0.2, T.starting)), draw: seg(t, T.percent, T.percent + 0.55), k, lift: (P ? PENCIL_LIFT.p : PENCIL_LIFT.l) * k, labelAt: 0.9 });
      const ta = seg(t, T.starting, T.starting + 0.25);
      paperTag(c, e.x + (P ? -40 : -260), e.y - (P ? 210 : 170), V4.orrery.startsHere, V4.orrery.startsSub, { a: ta, k: k * 1.1, anchor: { x: e.x, y: e.y }, W: cin.W, H: cin.H, tilt: -0.05 });
    }
    if (sp.shot === 'C') {
      const a = cin.project(w.piePlanets.sliverWorld());
      const b = cin.project(w.pieMoney.sliverWorld());
      const ha = seg(t, T.million - 0.05, T.million + 0.1);
      hairline(c, a, b, V4.sameSliver, { a: ha, draw: seg(t, T.million, T.million + 0.45), k: P ? k * 0.9 : k * 1.2, lift: P ? SLIVER_LIFT.p : SLIVER_LIFT.l, labelX: P ? cin.W * SLIVER_LABEL_X_P : undefined });
    }
    if (sp.shot === 'D') {
      // after the stamp: why he said no, and the tally
      const tSlam = T.agrees + STAMP_LAG;
      const wa = seg(t, tSlam + 0.05, tSlam + 0.25);
      if (wa > 0.01) {
        c.save();
        c.globalAlpha = wa;
        c.font = `italic 500 ${Math.round(30 * k)}px "Fraunces"`;
        c.textAlign = 'center';
        c.fillStyle = 'rgba(8,5,3,0.6)';
        const tw = c.measureText(V4.why).width;
        const y = cin.H * (P ? 0.78 : 0.8);
        c.fillRect(cin.W / 2 - tw / 2 - 20, y - 36 * k, tw + 40, 50 * k);
        c.fillStyle = '#F2EDE2';
        c.fillText(V4.why, cin.W / 2, y);
        c.restore();
        const tl = SHARED.tally(V4.tally, 0);
        const tt = P ? TALLY_TAG.port : TALLY_TAG.land;
        paperTag(c, cin.W * tt[0], cin.H * tt[1], tl.received, tl.granted, { a: wa, k: k * 0.85, W: cin.W, H: cin.H, tilt: 0.02 });
      }
    }
  },
  lyrics(ctx, t) {
    if (!S) return { ...VOICES };
    const sp = spanAt(t);
    const P = ctx.cin.portrait ? 1 : 0;
    let place: number = LYRIC[sp.shot][P];
    // 9:16, the SAME SLIVER insert: the cards fill the lower frame, so the line goes to the top
    if (P && sp.shot === 'C' && t > S.T.hundred - C_INSERT.lead) place = C_LYRIC_P;
    const pulse = clamp01(ctx.clock.audio.kickP(t) * 0.5);
    // D hangs from the top ('high') like the chorus's opening, so the hand-off into it doesn't jump and an
    // outgoing line rises only by its own height, clear of the slate (review r2)
    // (sweep 8: goneBy: in 9:16 the line before D rose out of the frame's top as D's arrived, cut by it, 76.0-76.3)
    return { ...VOICES, place: sp.shot === 'D' ? 'high' : place, pulse, goneBy: S.T.to - LINE_GONE_LEAD };
  },
};
export default section;
void VOICES_ON_PAPER;
void hit;
void THEATRE;
void OFFICE;
