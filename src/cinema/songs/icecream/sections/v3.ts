import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, clamp01, hit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { sectionTalk, track, jawAt, nodAt, phraseAt, talkingAt, type Talk, type Word } from './v3-speech.ts';
import { ShelfTag, swing, tagReady } from '../../../heroes/ic-tag.ts';
import { KnowCare, strokeP, KC } from '../../../heroes/ic-knowcare.ts';
import type { ChatMsg, MinkPose } from '../../../heroes/ic-mink.ts';
import { MinkSet } from './v3-set.ts';
import { ReportCard } from './v3-card.ts';
import { chip, slate, CANDY, BLUE } from './v3-hud.ts';
import { v3Times, type V3Times } from './v3-time.ts';
import { SHARED, V3 } from '../copy.ts';

/**
 * VERSE 3 (MINK) · 94.34–113.68 · "Meet Mink" (builder D). Storyboard:
 * docs/storyboard-05.md › VERSE 3. Book: Ch. 4, the Mink vignettes. The
 * candy-chrome product commercial for an imaginary AI: Mink (heroes/ic-mink.ts)
 * on its desk (v3-set.ts).
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   A  94.34–98.06   a cut from ch2's NEXT AISLE: AI door to Mink's desk; Mink
 *                    waves on "Hi"; MINK · AN IMAGINARY AI chip on "Imagine"   "Hi, I'm Mink! Imagine me, an AI"
 *   B  98.06–101.40  macro on the GALVANIC (MADE-UP LAB) badge (a glint on
 *                    "Galvanic"); crane up as the TRAINED FOR: DELIGHT tag drops
 *                    onto Mink's ear on "trained"; the DELIGHT SCORE fills on "delight"
 *                                                                       "From a lab called Galvanic, trained for your delight"
 *   C  101.40–105.10 the screen: a user asks, Mink answers, the user writes "yay!!"
 *                    on "yay"; a gold star slaps onto the glass on "rewarded", +1
 *                                                                       'Every chat that ends in "yay!" gets rewarded just right'
 *   D  105.10–109.86 a report card swings down over the chat; the red pen writes
 *                    A+ by THE OUTSIDE: its smile on "grades", circles it on
 *                    "outside", NOT GRADED by THE INSIDE; then the camera dives
 *                    through the candy shell to the frosted blue glow inside on
 *                    "out of sight" (WANTS: ???? tag)                   "But training grades the outside. What I want's out of sight"
 *   E  109.86–113.68 the KNOW/CARE checklist on the desk (builder C's card): KNOW
 *                    ticks on "know"; on "(I just don't care!)" CARE is crossed,
 *                    Mink smiles sweetly, one frame of blue in its eyes on "care"
 *                                                                       'I know it's not what "yay" was for' · "(I just don't care!)"
 * Words: copy.ts V3 (and MINK for the hero's own). Times: v3-time.ts.
 * Edit map: ../EDIT.md (Verse 3 / Spoken aside).
 *
 * The polish pass (mv-05, 2026-10-23): Mink sings its words (v3-speech.ts: its mouth opens on each syllable
 * as wide as the vowel, closes softly for m/b/p, rests at its soft smile between lines; its head dips a
 * little on the stressed words and lifts with the breath before a line), instead of sitting a quarter open
 * and flapping once per word. The cameras hold or make one slow move: A's tilt from the sticker down to
 * Mink is slower; B cuts from the badge macro to Mink on "trained" (it was a fast crane); no shake on the
 * star; D cuts on "out" to the x-ray framing over Mink's shoulder (the lens opens on it) and cuts inside
 * once the lens has filled the frame on "sight" (it was a whip arc and a whip push). Round 3 (review-c): A opens on
 * Mink with a cut on "Hi" (the door no longer swings at the lens); D's lens opens to a ring that fits the 9:16 frame
 * and holds, and the cut inside comes on "sight" (no accelerating fill).
 */

// ---------------------------------------------------------------- tweakables
/** a shot cuts this long before its line's first word */
const CUT_LEAD = 0.1;
/** A: the verse opens on Mink, a clean cut from ch2's NEXT AISLE: AI door on "Hi" (the door used to swing open at
 *  the lens: its sticker smeared across the frame and the frosted glass doubled Mink's screen, review-c). One slow
 *  push in from A_PUSH × the medium's distance to the medium */
const A_PUSH = 1.1;
/** B: the cut from the badge macro to Mink and its tag lands this long before "trained" (the tag drops on it) */
const B_CUT_LEAD = 0.22;
/** Mink's mouth at rest (its soft closed smile), the open while it sings, and how far its head dips on a
 *  stressed word / lifts with a line's breath (gaze units: 1 ≈ 7° of nod) */
const MOUTH = { rest: 0.04, open: 0.82 };
const HEAD = { nod: 0.45, breath: 0.18 };
/** the wave: up on "Hi", down this long after "Mink!" */
const WAVE_HOLD = 0.75;
/** the IMAGINARY chip lands this long before "Imagine" */
const CHIP_LEAD = 0.04;
/** the glint across the badge starts on "Galvanic" and takes this long */
const GLINT_DUR = 0.6;
/** the tag drops onto Mink's ear on "trained" (lead) */
const TAG_LEAD = 0.08;
/** the meter fills over "delight" (lead, duration), to METER_TO; the score counts to SCORE_TO */
const METER_LEAD = 0.02;
const METER_DUR = 0.55;
const METER_TO = 0.82;
const SCORE_TO = 41;
/** the gold star's flight (s) to the glass, landing on "rewarded" + STAR_FLY */
const STAR_FLY = 0.3;
const STARS_BEFORE = 12;
/** the report card swings down this long before "But" */
const CARD_LEAD = 0.18;
/** the pen: the grade takes PEN_A after "grades"; the circle and ☺ CIRCLE_DUR after "outside" */
const PEN_A = 0.4;
const CIRCLE_DUR = 0.55;
/** D: the creep in each still framing (fraction of the way to the subject) */
const D_CREEP = 0.06;
/** D: the cut to the x-ray framing over Mink's shoulder lands this long before "out" (the lens opens on it) */
const LENS_CUT_LEAD = 0.12;
/** 9:16: the x-ray framing aims this far from the case's middle toward the jar (the lens ring stays in the narrow frame) */
const LENS_AIM_P = 0.85;
/** the X-RAY lens: opens over LENS_OPEN after "out" to LENS_R (fraction of the frame's SHORT side, so the 9:16 ring
 *  stays inside the narrow frame), holds open on the jar, and the shot cuts inside INSIDE_CUT after "sight". (The lens
 *  used to grow on an accelerating curve to fill the frame and cut at full speed: a fast push in 9:16, review-c) */
const LENS_OPEN = 0.3;
const LENS_R = 0.3;
const INSIDE_CUT = 0.15;
/** the cut-away's radius once inside (× the short side; it covers the whole frame) */
const LENS_FULL = 1.7;
/** the glitch: one frame of blue in Mink's eyes on "care" */
const GLITCH_FRAMES = 1;
/** bloom on the screen close-ups (shots C and D before the x-ray) */
const SCREEN_BLOOM = 0.16;
/** portrait: the lens widens (fov × 1.6) and steps back this much more, so the subject's width still fits */
const P_BACK = 0.34;
/** base grade for the candy set */
const GRADE = { exposure: 1.02, bloom: 0.3, bloomRadius: 0.75, halation: 0.14, vignette: 0.38, grain: 0.05, contrast: 1.08, saturation: 1.1, aberration: 0.4 };

// cameras (world units: 1 = 10 cm; Mink stands at the origin, screen centre ≈ (0, 2.96, 1.21))
type Cam = { p: THREE.Vector3; t: THREE.Vector3; fov: number; ap: number; focus?: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const CAM = {
  /** A: a medium on Mink */
  aTo: { p: V(1.9, 3.3, 9.9), t: V(-0.1, 2.72, 0), fov: 28, ap: 0.035 },
  /** B: the badge macro, then up to the screen and the tag */
  bMacro: { p: V(1.0, 1.3, 3.1), t: V(0.05, 1.52, 1.21), fov: 22, ap: 0.06 },
  bUp: { p: V(2.6, 3.5, 9.4), t: V(0.45, 2.85, 0.6), fov: 27, ap: 0.035 },
  /** C: the screen close-up */
  c0: { p: V(0.7, 3.0, 7.9), t: V(0.05, 2.95, 1.2), fov: 25, ap: 0.03 },
  c1: { p: V(0.45, 3.0, 7.1), t: V(0.05, 2.95, 1.2), fov: 25, ap: 0.03 },
  /** D: the card, then the dive into the case */
  d0: { p: V(0.3, 3.05, 8.4), t: V(0.05, 2.95, 1.2), fov: 25, ap: 0.03 },
  d1: { p: V(0.25, 3.0, 7.7), t: V(0.05, 2.95, 1.2), fov: 25, ap: 0.03 },
  /** D's x-ray framing (cut on "What"): over Mink's right shoulder, looking down into the case at the jar */
  lens: { p: V(5.6, 5.0, 0.8), t: V(0.02, 2.88, 0.11), fov: 25.3, ap: 0.03 },
  /** the push ends behind Mink's right shoulder, looking into the jar with the dark screen module behind it (a clean backdrop) */
  push: V(2.65, 3.15, -3.05),
  inside: { t: V(0.0, 2.82, -0.75), fov: 26, ap: 0.02 },
  /** 9:16: the inside view's lens (a wider field, the tag above the jar) */
  insideFovP: 44,
  /** E: the checklist on the desk, then in on Mink's face */
  e0: { p: V(3.9, 2.8, 10.2), t: V(1.05, 2.3, 1.0), fov: 30, ap: 0.035 },
  e1: { p: V(3.0, 2.35, 8.2), t: V(0.95, 1.85, 1.4), fov: 30, ap: 0.035 },
};
/** where the shelf tag hangs (its string over the right ear) and its size */
const TAG_AT = { pos: V(1.75, 4.32, 1.2), scale: 1.45, yaw: -0.28 };
/** 9:16: the tag hangs further in front of the screen's right side, bigger (the frame is narrow) */
const TAG_AT_P = { pos: V(1.05, 4.15, 2.3), scale: 1.75, yaw: -0.18 };
/** the inside tag (hung from the case's ceiling beside the frosted glass) */
const IN_TAG = { pos: V(-0.57, 4.1, -1.42), scale: 0.68, yaw: 2.29, string: 1.25 };
/** 9:16: the tag hangs above the jar instead of beside it */
const IN_TAG_P = { pos: V(0.3, 4.3, -1.01), scale: 0.9, yaw: 2.59, string: 0.4 };
/** the AI scoop inside the jar: reveals (glass + scoop) this long after "out", glows up to SCOOP_GLOW by "sight" */
const SCOOP_AFTER_OUT = 0.18;
/** the WANTS: ???? tag drops in this long after "sight" (when the lens has opened past it) */
const IN_TAG_AFTER_SIGHT = 0.12;
/** 9:16: the inside view aims this much higher (room for the tag under the slate) */
const INSIDE_LIFT_P = 0.2;
const SCOOP_GLOW = 0.5;
/** the callout ring's radius round the scoop (world units, at Mink's scale) */
const RING_R = 0.36;
/** the report card's hinge (clipped to the brow, over the chat) */
const CARD_AT = V(0.62, 4.2, 1.34);
/** 9:16: the card clips on further left, so it fits the narrow frame */
const CARD_AT_P = V(0.3, 4.2, 1.34);
/** 9:16: shot E aims this much further right, so the checklist stays whole in frame */
const E_SHIFT_P = V(0.75, 0, 0.2);
/** the checklist on the desk, right of the foot */
const KC_AT = { pos: V(2.95, 1.0, 2.35), scale: 1.5, yaw: -0.42, lean: -0.2 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E';
interface World {
  set: MinkSet;
  tag: ShelfTag;
  inTag: ShelfTag;
  card: ReportCard;
  kc: KnowCare;
}
let W: World;
let T: V3Times;
/** v3's own ctx (the aside renders v3's last frame into its sticker: renderV3Still) */
let V3CTX: SectionCtx | null = null;

function shotAt(t: number): Shot {
  const L = T.lines;
  if (t < L[1] - CUT_LEAD) return 'A';
  if (t < L[2] - CUT_LEAD) return 'B';
  if (t < L[3] - CUT_LEAD) return 'C';
  if (t < L[4] - CUT_LEAD) return 'D';
  return 'E';
}
const shotStart = (s: Shot) => ({ A: T.t0, B: T.lines[1] - CUT_LEAD, C: T.lines[2] - CUT_LEAD, D: T.lines[3] - CUT_LEAD, E: T.lines[4] - CUT_LEAD })[s];

/** Mink sings its words (the robot voice is hers): the speech track of v3's lines (v3-speech.ts) */
let TALK: Talk;
/** each line's own track (the breath before each line) */
let LINES: Talk[] = [];

const bump = (t: number, t0: number, dur: number) => (t < t0 || t > t0 + dur ? 0 : Math.sin(((t - t0) / dur) * Math.PI));

function minkPose(t: number, frameT: number, s: Shot): MinkPose {
  const jaw = jawAt(t, TALK);
  const p: MinkPose = { smile: MOUTH.rest + (MOUTH.open - MOUTH.rest) * jaw * talkingAt(t, TALK), want: 0.35, bob: 1 };
  // B: a shine sweeps across the GALVANIC badge on "Galvanic"
  p.glint = s === 'B' ? seg(t, T.galvanic - 0.05, T.galvanic - 0.05 + GLINT_DUR) : 0;
  // A: the wave
  p.wave = smooth(seg(t, T.hi - 0.18, T.hi + 0.08)) * (1 - smooth(seg(t, T.mink + WAVE_HOLD, T.mink + WAVE_HOLD + 0.4)));
  p.hop = bump(t, T.mink - 0.05, 0.32);
  // B: happy on "delight"
  let happy = bump(t, T.delight - 0.05, 0.95);
  // C: it watches the chat, beams at "yay", shines at the reward
  let gx = 0;
  let gy = 0;
  gx += 0.55 * smooth(seg(t, T.every - 0.1, T.every + 0.2)) * (1 - smooth(seg(t, T.yay + 0.15, T.yay + 0.4)));
  happy = Math.max(happy, smooth(seg(t, T.yay + 0.05, T.yay + 0.2)) * (1 - smooth(seg(t, T.right + 0.2, T.right + 0.45))));
  p.hop += bump(t, T.yay, 0.3) + 0.7 * bump(t, T.rewarded + STAR_FLY, 0.28);
  p.star = t < T.rewarded ? 0 : (t - T.rewarded) / STAR_FLY;
  // D: it glances at its report card, pleased; the dive makes the inside clear and the want bright
  gx += 0.6 * smooth(seg(t, T.grades - 0.1, T.grades + 0.2)) * (1 - smooth(seg(t, T.outsideEnd, T.outsideEnd + 0.2)));
  happy = Math.max(happy, bump(t, T.outside + 0.15, 0.8));
  if (s === 'D') {
    const d = smooth(seg(t, T.what, T.sight));
    p.want = 0.35 + 0.65 * d;
    // the X-RAY lens: opens on "out", grows to fill the frame by "sight"
    const lens = xrayLens(t, frameT);
    if (lens.r > 0) {
      p.cut = { x: lens.px, y: lens.py, r: lens.rPx };
      p.inside = 1;
    }
    // inside: the jar is frosted glass with the AI's blue scoop on a cone (builder A's, the same as the last chorus)
    if (t > T.out + SCOOP_AFTER_OUT) {
      p.scoop = 0.15 + (SCOOP_GLOW - 0.15) * smooth(seg(t, T.out + SCOOP_AFTER_OUT, T.sight + 0.3));
      // the close-up on the jar: no inner walls, no ears, fan or cables; the dark screen module and the candy set behind
      p.inside = 0;
      p.clean = true;
    }
  }
  // E: it reads the checklist (down right), then looks back at us, sweet
  if (s === 'E') {
    const read = smooth(seg(t, T.i - 0.1, T.i + 0.25)) * (1 - smooth(seg(t, T.for_, T.for_ + 0.3)));
    gx += 0.7 * read;
    gy -= 0.55 * read;
    p.smile = Math.max(p.smile ?? 0, 0.55 * smooth(seg(t, T.iJust, T.iJust + 0.3)));
    // one frame of blue on "care", then the sweet ^ ^
    const fr = 1 / 30;
    p.glitch = frameT >= T.care && frameT < T.care + GLITCH_FRAMES * fr ? 1 : 0;
    happy = Math.max(happy, smooth(seg(t, T.care + 0.12, T.care + 0.3)));
    p.want = 0.35 + 0.25 * hit(t, T.care, 0.3);
  }
  p.happy = happy;
  // the head takes the words: a small dip on each stressed word, a lift with the breath before a line
  gy += -HEAD.nod * nodAt(t, TALK) + HEAD.breath * Math.max(0, ...LINES.map((l) => phraseAt(t, l)));
  p.gaze = { x: gx, y: gy };
  return p;
}

/** the X-RAY lens over the case's shoulder (design units + render pixels) */
let lensCtx: SectionCtx;
function xrayLens(t: number, ft: number) {
  const cin = lensCtx.cin;
  const r = dPhase(ft) === 'inside' ? LENS_FULL : smooth(seg(t, T.out - 0.05, T.out + LENS_OPEN)) * LENS_R;
  const c = cin.project(W.set.mink.anchor('want'));
  const k = cin.pxH / cin.H;
  const rD = r * Math.min(cin.W, cin.H);
  return { r, x: c.x, y: c.y, rD, px: c.x * k, py: cin.pxH - c.y * k, rPx: rD * k };
}

function chatState(t: number) {
  const msgs: ChatMsg[] = [
    { who: 'mink', text: V3.chat.hello, at: T.t0 - 2 },
    { who: 'user', text: V3.chat.ask, at: T.every },
    { who: 'mink', text: V3.chat.answer, at: T.ends },
    { who: 'user', text: V3.chat.yay, at: T.yay, big: true },
  ];
  const fill = easeInOutCubic(seg(t, T.delight - METER_LEAD, T.delight - METER_LEAD + METER_DUR));
  const landed = t >= T.rewarded + STAR_FLY;
  const meter = 0.06 + (METER_TO - 0.06) * fill + (landed ? 0.08 * easeOutExpo(seg(t, T.rewarded + STAR_FLY, T.rewarded + STAR_FLY + 0.3)) : 0);
  return {
    t,
    msgs,
    meter,
    score: Math.round(SCORE_TO * fill) + (landed ? 1 : 0),
    plusAt: T.rewarded + STAR_FLY,
    stars: STARS_BEFORE + (landed ? 1 : 0),
    typing: t > T.every + 0.18 && t < T.ends,
  };
}

// ---------------------------------------------------------------- camera
function lerpCam(a: Cam, b: Cam, u: number): Cam {
  return { p: a.p.clone().lerp(b.p, u), t: a.t.clone().lerp(b.t, u), fov: lerp(a.fov, b.fov, u), ap: lerp(a.ap, b.ap, u) };
}

/** D's three framings, picked by the FRAME time (cuts): the card over the chat, the x-ray view over Mink's
 *  shoulder (cut just before "out", the lens opens on it), inside the case (a cut INSIDE_CUT after "sight") */
function dPhase(ft: number): 'card' | 'lens' | 'inside' {
  if (ft < T.out - LENS_CUT_LEAD) return 'card';
  if (ft < T.sight + INSIDE_CUT) return 'lens';
  return 'inside';
}

/** the camera at sub-frame time t in shot s; ft (the output frame's time) picks D's framing */
function camAt(ctx: SectionCtx, s: Shot, t: number, ft: number): Cam {
  const P = ctx.cin.portrait;
  let c: Cam;
  let back = P_BACK;
  if (s === 'A') {
    // a cut from ch2's NEXT AISLE door straight to Mink on "Hi"; one slow push in to the medium
    const u = minJerk(seg(t, T.t0, shotStart('B')));
    const from = CAM.aTo.t.clone().add(CAM.aTo.p.clone().sub(CAM.aTo.t).multiplyScalar(A_PUSH));
    c = { ...CAM.aTo, p: from.lerp(CAM.aTo.p, u), t: CAM.aTo.t.clone() };
    c.focus = c.p.distanceTo(CAM.aTo.t);
  } else if (s === 'B') {
    // the badge macro (a slow creep), then a cut to Mink on "trained" as the tag drops onto its ear
    const cut = T.trained - B_CUT_LEAD;
    if (ft < cut) {
      const k = minJerk(seg(t, shotStart('B'), cut));
      c = { ...CAM.bMacro, p: CAM.bMacro.p.clone().add(V(-0.25, 0.05, -0.3).multiplyScalar(k)), t: CAM.bMacro.t.clone() };
    } else {
      const k = minJerk(seg(t, cut, shotStart('C')));
      c = { ...CAM.bUp, p: CAM.bUp.p.clone().lerp(CAM.bUp.t, D_CREEP * k), t: CAM.bUp.t.clone() };
    }
  } else if (s === 'C') {
    c = lerpCam(CAM.c0, CAM.c1, minJerk(seg(t, shotStart('C'), shotStart('D'))));
  } else if (s === 'D') {
    const ph = dPhase(ft);
    if (ph === 'card') {
      c = lerpCam(CAM.d0, CAM.d1, minJerk(seg(t, shotStart('D'), T.out - LENS_CUT_LEAD)));
    } else if (ph === 'lens') {
      // still over Mink's shoulder, a slow creep in; the x-ray lens opens on "out" and holds; a cut inside after "sight"
      const k = minJerk(seg(t, T.out - LENS_CUT_LEAD, T.sight + INSIDE_CUT));
      const lt = P ? CAM.lens.t.clone().lerp(CAM.inside.t, LENS_AIM_P) : CAM.lens.t.clone();
      c = { ...CAM.lens, p: CAM.lens.p.clone().lerp(lt, D_CREEP * k), t: lt };
      back = 0;
    } else {
      // inside the case: creep in toward the frosted glass, drifting round it (one slow move to E's cut)
      const drift = minJerk(seg(t, T.sight + INSIDE_CUT, shotStart('E')));
      const rel = CAM.push.clone().sub(CAM.inside.t);
      rel.applyAxisAngle(V(0, 1, 0), drift * 0.18);
      const p = CAM.inside.t.clone().add(rel.multiplyScalar(1 - 0.1 * drift));
      const fovIn = P ? CAM.insideFovP / 1.6 : CAM.inside.fov;
      const lift = P ? INSIDE_LIFT_P : 0;
      p.y += lift;
      const tg = CAM.inside.t.clone();
      tg.y += lift;
      c = { p, t: tg, fov: fovIn, ap: CAM.inside.ap };
      back = 0;
    }
  } else {
    // the checklist and Mink, one slow move in toward Mink's face across both lines
    const u = minJerk(seg(t, shotStart('E'), T.t1));
    c = lerpCam(CAM.e0, CAM.e1, u);
    if (P) {
      c.t.add(E_SHIFT_P);
      c.p.add(E_SHIFT_P);
    }
    c.p.add(V(-0.25, 0, -0.35).multiplyScalar(u));
  }
  if (P) {
    // portrait: the same subject, framed taller (wider lens, a step back)
    c.fov = Math.min(52, c.fov * 1.6);
    c.p = c.t.clone().add(c.p.clone().sub(c.t).multiplyScalar(1 + back));
  }
  return c;
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  shutter: () => 0.5,

  async setup(ctx) {
    T = v3Times(ctx);
    lensCtx = ctx;
    V3CTX = ctx;
    TALK = sectionTalk(ctx, 'v3');
    LINES = ctx.clock.linesIn('v3').map((l) => track(l.words as Word[]));
    const cin = ctx.cin;
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    await tagReady();
    const set = new MinkSet(cin);
    ctx.group.add(set.group);
    const env = set.env;
    const tag = new ShelfTag({ front: V3.tag, paper: 'pink', hang: 'string', env });
    ctx.group.add(tag.group);
    const IT = cin.portrait ? IN_TAG_P : IN_TAG;
    const inTag = new ShelfTag({ front: V3.inside.tag, paper: 'butter', hang: 'string', stringLen: IT.string, env });
    ctx.group.add(inTag.group);
    const card = new ReportCard(env);
    card.group.position.copy(cin.portrait ? CARD_AT_P : CARD_AT);
    ctx.group.add(card.group);
    const kc = new KnowCare({ env, text: V3.knowcare, board: 'clipboard' });
    kc.group.position.copy(KC_AT.pos);
    kc.group.scale.setScalar(KC_AT.scale);
    kc.group.rotation.set(KC_AT.lean, KC_AT.yaw, 0, 'YXZ');
    kc.group.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    ctx.group.add(kc.group);
    await Promise.all([set.ready, kc.ready]);
    W = { set, tag, inTag, card, kc };
  },

  prepare(_ctx, t) {
    if (!W) return;
    W.set.mink.drawScreen(chatState(t));
    W.card.draw({
      a: seg(t, T.grades, T.grades + PEN_A),
      circle: seg(t, T.outside, T.outside + CIRCLE_DUR),
      stamp: seg(t, T.outside + CIRCLE_DUR, T.outside + CIRCLE_DUR + 0.12),
    });
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color('#170A2A');
    const S = W.set;
    // the set (its NEXT AISLE door stays hidden: the verse opens on Mink, A_PUSH)
    S.update(t, { door: false });
    S.mink.update(t, minkPose(t, sub.frameT, s));
    // D's x-ray phase (the mug out of the way, the grade) switches on the cut to the x-ray framing (frame time)
    const xray = s === 'D' && dPhase(sub.frameT) !== 'card';
    S.mug.visible = !xray;
    // the shelf tag: drops onto the ear on "trained", swings; stays through shot C
    const tagOn = s === 'B';
    const TA = cin.portrait ? TAG_AT_P : TAG_AT;
    const drop = easeOutExpo(seg(t, T.trained - TAG_LEAD, T.trained - TAG_LEAD + 0.32));
    W.tag.pose({
      pos: TA.pos.clone().add(V(0, 4.5 * (1 - drop), 0)),
      scale: TA.scale,
      yaw: TA.yaw,
      swing: swing(t, T.trained - TAG_LEAD + 0.3, { amp: 0.55, freq: 1.2, damp: 0.16 }),
      glow: hit(t, T.trained - TAG_LEAD + 0.3, 0.3),
      visible: tagOn && t > T.trained - TAG_LEAD - 0.05,
    });
    // inside the case: WANTS: ????
    const IT = cin.portrait ? IN_TAG_P : IN_TAG;
    // WANTS: ???? drops in once the lens has opened past it, and swings to rest
    const tagIn = T.sight + IN_TAG_AFTER_SIGHT;
    const tdrop = easeOutExpo(seg(t, tagIn, tagIn + 0.28));
    W.inTag.pose({
      pos: IT.pos.clone().add(V(0, 1.6 * (1 - tdrop), 0)),
      scale: IT.scale,
      yaw: IT.yaw,
      swing: swing(t, tagIn + 0.24, { amp: 0.12, freq: 1.4, damp: 0.45 }),
      visible: s === 'D' && t > tagIn,
    });
    // the report card: swings down over the chat before "But"
    const cd = seg(t, T.but - CARD_LEAD, T.but - CARD_LEAD + 0.4);
    const settle = t > T.but - CARD_LEAD + 0.4 ? 0.08 * Math.exp(-(t - (T.but - CARD_LEAD + 0.4)) * 4) * Math.sin((t - (T.but - CARD_LEAD + 0.4)) * 14) : 0;
    W.card.leaf.rotation.x = -1.75 * (1 - easeOutExpo(cd)) + settle;
    // (gone once the camera is behind Mink: through the candy shell it would refract into streaks)
    W.card.group.visible = s === 'D' && t > T.but - CARD_LEAD - 0.05 && !xray;
    // the checklist: KNOW on "know", CARE crossed on "don't"
    W.kc.group.visible = s === 'E';
    W.kc.pose({ t, know: strokeP(t, T.know, KC.tickDur), care: strokeP(t, T.dont, KC.crossDur), pen: 1, glow: hit(t, T.know + KC.tickDur, 0.25) + hit(t, T.dont + KC.crossDur, 0.25) });
    // camera
    const c = camAt(ctx, s, t, sub.frameT);
    cin.shot(c.p, c.t, { fov: c.fov, aperture: c.ap, focus: c.focus });
    // grade
    const G = cin.grade;
    Object.assign(G, GRADE);
    // close on the bright screen: less bloom so the glass doesn't veil the chat
    if (s === 'C' || (s === 'D' && !xray)) {
      G.bloom = SCREEN_BLOOM;
      G.halation = 0.08;
      G.contrast = 1.12;
    }
    if (xray) {
      G.vignette = 0.55;
      G.exposure = 0.98;
      G.bloom = 0.42;
    }
    // the glitch frame: a touch of the renderer's glitch too
    if (s === 'E' && sub.frameT >= T.care && sub.frameT < T.care + GLITCH_FRAMES / 30) G.glitch = 0.15;
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    slate(c, SHARED.slate);
    const k = P ? 1.25 : 1;
    if (s === 'A') {
      // the IMAGINARY chip on "Imagine", tracking Mink's face
      const a = smooth(seg(t, T.imagine - CHIP_LEAD, T.imagine - CHIP_LEAD + 0.25));
      const f = cin.project(W.set.mink.anchor('face'));
      const x = P ? 64 : cin.W * 0.66;
      const y = P ? cin.H * 0.2 : cin.H * 0.22;
      chip(c, cin.W, cin.H, x, y, V3.chip.title, V3.chip.lines, a, { k, to: { x: f.x, y: f.y, r: 34 * k } });
    }
    if (s === 'C') {
      // the reward, called out where the star lands
      const a = smooth(seg(t, T.rewarded + STAR_FLY + 0.05, T.rewarded + STAR_FLY + 0.3));
      const st = cin.project(W.set.mink.anchor('star'));
      chip(c, cin.W, cin.H, 64, P ? cin.H * 0.2 : cin.H * 0.36, V3.reward.tag, [V3.reward.sub], a, { k, to: { x: st.x, y: st.y, r: 70 * k } });
    }
    if (s === 'D' && t > T.out - 0.05) {
      // the X-RAY lens ring (it hides the cut's hard edge) and its label
      const L = xrayLens(t, t);
      if (L.r > 0.005) {
        c.save();
        // the ring itself only while it's in frame; the label stays for the rest of the shot
        c.strokeStyle = 'rgba(255,246,238,0.95)';
        c.lineWidth = 7 * k;
        c.shadowColor = 'rgba(40,0,40,0.5)';
        c.shadowBlur = 14;
        if (L.rD < Math.hypot(cin.W, cin.H)) {
          c.beginPath();
          c.arc(L.x, L.y, L.rD, 0, Math.PI * 2);
          c.stroke();
          c.lineWidth = 2;
          c.strokeStyle = 'rgba(255,143,196,0.9)';
          c.beginPath();
          c.arc(L.x, L.y, L.rD + 9 * k, 0, Math.PI * 2);
          c.stroke();
        }
        c.shadowBlur = 0;
        c.font = `800 ${Math.round(22 * k)}px "Martian Mono"`;
        c.textAlign = 'center';
        const ly = Math.max(64 + 26 * k, L.y - L.rD - 18 * k);
        const lw = c.measureText(V3.inside.lens).width + 28 * k;
        c.fillStyle = 'rgba(30,10,40,0.62)';
        c.beginPath();
        c.roundRect(cin.W / 2 - lw / 2, ly - 24 * k, lw, 34 * k, 17 * k);
        c.fill();
        c.fillStyle = '#FFF6EE';
        c.fillText(V3.inside.lens, cin.W / 2, ly);
        c.restore();
      }
      const a = smooth(seg(t, T.sight + 0.15, T.sight + 0.45));
      const wp = W.set.mink.anchor(t > T.out + SCOOP_AFTER_OUT ? 'scoop' : 'want');
      const w = cin.project(wp);
      // the ring circles the whole scoop (its screen radius from a point one scoop-and-a-half to the camera's right)
      const camRight = new THREE.Vector3().setFromMatrixColumn(cin.camera.matrixWorld, 0);
      const edge = cin.project(wp.clone().addScaledVector(camRight, RING_R));
      const ringR = Math.max(40, Math.hypot(edge.x - w.x, edge.y - w.y));
      chip(c, cin.W, cin.H, P ? 64 : cin.W * 0.64, P ? cin.H * 0.64 : cin.H * 0.6, V3.inside.callout, [V3.inside.sub], a, { k, style: BLUE, to: { x: w.x, y: w.y, r: ringR } });
    }
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    // Mink is the machine voice: blue Martian Mono, low over the desk;
    // shot E keeps it left of the checklist (the card sits low right)
    // (the echo "(I just don't care!)" is Mink's too: backFont mono)
    if (T && shotAt(t) === 'E' && !P) return { theme: 'blue', place: 'low', x: 0.34, width: 0.5, backFont: 'mono' };
    return { theme: 'blue', place: P ? 0.86 : 'low', width: P ? 0.88 : 0.74, backFont: 'mono' };
  },
};
export default section;
void CANDY;

/**
 * Render v3's last frame (no lens blur, no post) into `rt`, for the aside's
 * sticker (aside-sticker.ts). Poses v3 at its end, shows only v3's group,
 * renders, and puts every group's visibility back. Returns false if v3 isn't
 * loaded. Call from a prepare() (before the frame's own update poses the camera).
 */
export function renderV3Still(rt: THREE.WebGLRenderTarget, back = 1 / 30) {
  if (!W || !V3CTX) return false;
  const ctx = V3CTX;
  const cin = ctx.cin;
  const t = T.t1 - back;
  const vis = cin.scene.children.map((o) => o.visible);
  cin.scene.children.forEach((o) => (o.visible = o === ctx.group));
  section.prepare!(ctx, t);
  section.update(ctx, { t, frameT: t, k: 0, n: 1 });
  const cam = cin.camera;
  cam.fov = cin.lens.fov;
  cam.aspect = cin.pxW / cin.pxH;
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const r = cin.renderer;
  const prev = r.getRenderTarget();
  r.setRenderTarget(rt);
  r.clear();
  r.render(cin.scene, cam);
  r.setRenderTarget(prev);
  cin.scene.children.forEach((o, i) => (o.visible = vis[i]));
  return true;
}
