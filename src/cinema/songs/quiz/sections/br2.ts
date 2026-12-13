import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hit, easeInOutCubic, easeOutBack } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { minJerk } from '../../../kit/motion.ts';
import { armsAt } from '../../../heroes/qz-puppets.ts';
import { FloorRow } from '../../../heroes/qz-plaques.ts';
import { STUDIO } from '../../../heroes/qz-studio.ts';
import { QZ } from '../palette.ts';
import { VOICES } from '../look.ts';
import { BR1 } from '../copy.ts';
import { br2Times, type Br2Times } from './br2-time.ts';
import { PAGE, PHOTO_CHAIN, EL, type El } from './br1-paper.ts';
import { bridgeStage, type BridgeStage } from './br1-stage.ts';
import { Protein } from './br1-protein.ts';
import { Medal, swingAt } from './br2-medal.ts';
import { flyCard, dropAt, tagOnRod } from './br2-cards.ts';
import { showMats } from './bonus-kit.ts';
import { EndlessShaft } from './br2-tower.ts';

/**
 * BRIDGE 2 · 137.9–151.5 · builder D. Storyboard: docs/storyboard-09.md (BR2).
 * Book: Ch. 6, AlphaFold 1–3 cracked protein folding 2018–2022, a NARROW AI;
 * the Nobel Prize in Chemistry (2024); the prediction was weaker than what
 * happened; "Some lower bounds on what a superintelligence could do are given
 * by Nature" (the floor), and no limits but the laws of physics (no ceiling).
 *
 * Shots (frame time; every hit keyed to a sung word, br2-time.ts):
 *   A  → "(A" −0.15        down into the 2008 page's explainer box; on "AlphaFold!" the printed
 *                          chain leaps off the page (its halftone photo is left with an empty hook)
 *                          and snaps into its one true shape: Cherenkov-blue ribbons over the plinth;
 *                          the ALPHAFOLD · 2018–2022 tag springs up on its rod      "AlphaFold!"
 *   N  → "Nobel" −0.15     round the ribbon: the A NARROW AI badge springs up on "narrow"
 *                                                                  "(A narrow little AI!)"
 *   M  → "If" −0.1         the gold medal swings in on its ribbon on "Nobel"; close on its face as
 *                          2024 is engraved over "Twenty twenty-four"   "Nobel Prize! (Twenty twenty-four!)"
 *   L  → "Nature's" −0.12  pull back across the evidence: PREDICTED (2008) drops in on "life", HAPPENED
 *                          on "mind"; down to the apron where plaque 5 lands on "more" (builder E's row)
 *                                                                  "If life can do it … and do more"
 *   F  → end               onto THE FLOOR, five lit plaques; on "floor!" they flare; then the crane straight
 *                          up the fly tower that has no ceiling, bulbs blazing up, to the far sign
 *                          THE CEILING: ONLY THE LAWS OF PHYSICS                 "Nature's just the floor!"
 * Words: copy.ts BR2 (+ SHARED.plaques). Edit map: ../EDIT.md (D · BONUS + BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** the folded protein: height above the turntable, scale, spin speed (rad/s) */
/** the medal's year finishes engraving this long after "twenty-four" starts (on "four"), so 2024 reads whole for about
 *  ten frames before the cut (it finished 0.1 s before the word's end: four frames; sweep 10 r3 critic item 9) */
const YEAR_DONE = 0.24;
const FOLD_AT = { lift: 0.66, scale: 0.82, spin: 0.35 };
/** A: the cut from the box to the ribbon comes this long after the snap (s); from there one slow orbit (N_START → N_END)
 *  runs to "Nobel" */
const A_CUT = 0.25;
/** the reveal lands on its word (sweep 10 r8, critic row 2). The chain leapt off the page ON "AlphaFold!" and the cut to
 *  the ribbon came A_CUT later, so the read-along's "AlphaFold!" started as orange type on the newspaper's print for
 *  eight frames (138.42-138.67) and the ribbon's glow and its sign struck 0.45 s after the word began. Now the chain
 *  leaps as the word's pickup and the cut to the ribbon falls on the word itself: the glow blooms and the sign springs
 *  up while it is sung, and the word arrives on the cut, over the plinth. `&qzalpha=0` on the studio URL shows the old
 *  timing. */
const ALPHA_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzalpha') !== '0';
/** the snap starts this long after "AlphaFold" (the residues fly over FOLD.wave + FOLD.snap, br1-protein.ts): A_CUT
 *  before it, so the cut (snap + A_CUT) is on the word */
const SNAP_LAG = ALPHA_ON ? -A_CUT : 0.0;
/** the ribbon's glow ramp after the snap (s) and the blue light on the set */
const GLOW_RAMP = 0.35;
const BLUE_LIGHT = 3.2;
/** the two exhibit rods: base offsets on the turntable (x, z) and heights (m) */
const ROD = { alpha: { x: -0.34, z: 0.3, h: 0.42 }, narrow: { x: 0.36, z: 0.28, h: 0.36 } };
/** the tags spring up: ALPHAFOLD this long after "AlphaFold", the badge on "narrow" */
const TAG_LAG = 0.3;
/** the medal: its pivot (stage-local, high in the flies), ribbon length, released this long before "Nobel" */
const MEDAL_PIVOT = new THREE.Vector3(0.05, 4.2, 1.42);
const MEDAL_LEN = 2.4;
const MEDAL_LEAD = 0.15;
/** the hostess (in the pull-back and the floor shots only): out at stage left, clear of the cards in both aspects,
 *  in a warm follow spot of HOSTESS_KEY */
const HOSTESS_AT = new THREE.Vector3(-2.5, 0, 0.9);
const HOSTESS_YAW = 0.7;
const HOSTESS_KEY = 0.55;
/** the cards: where they hang (stage-local) */
const CARD_AT = { predicted: new THREE.Vector3(-1.2, 1.78, 0.75), happened: new THREE.Vector3(1.2, 1.78, 0.75) };
/** the crane: from the foot of the shaft (over the plaques) up A's fly tower, braking just below its ceiling sign
 *  (y 74 on the back wall), seen from below so the shaft climbs on above it; 9:16 lower, so the 11 m sign fits */
const CRANE_FOOT = new THREE.Vector3(0, 2.8, 2.2);
const CRANE_END = { l: new THREE.Vector3(0, 73.2, 3.2), p: new THREE.Vector3(0, 73.4, 8.6) };
/** the hold frames the sign low in frame (aim this far above it), the shaft climbing on above it */
const SIGN_AIM_UP = 0.6;
/** the camera's aim finds the sign over this part of the climb (it stays above the read-along as it settles) */
const SIGN_FIND = [0.45, 0.9];
/** the push in and tilt up starts TILT_LEAD before "floor" and takes TILT_DUR */
const TILT_LEAD = 0.2;
const TILT_DUR = 0.8;
/** F: on "floor!" (this long before it, s) a cut from THE FLOOR to a view high in the shaft looking up at THE CEILING,
 *  rising from `from` to `to` by the section's end (polish pass: the tilt up and the 70 m climb in 2 s, 150-200
 *  px/frame, became this cut: the floor, then the ceiling) */
const SHAFT_CUT = 0.05;
/** THE CEILING view: the shaft's chase speed (m/s up; SHAFT.speed 14 strobed at 30 fps) */
const CEILING_CHASE = 1.2;
/** THE CEILING view: how much the studio's bulbs pulse with the kick drum (round 3: held steady, a calm endless tower;
 *  the flicker the review saw was the haze box and the sign's face z-fighting and a lantern row riding out of frame,
 *  fixed in br2-tower.ts SHAFT.hazeInset / SHAFT.clear and qz-studio.ts SIGN_FACE_Z) */
const CEILING_PULSE = 0;
/** THE CEILING view: the shaft haze's level (round 3: its box z-fought the walls, so only about a quarter of it ever
 *  showed, in boiling specks; with the box inset (br2-tower.ts SHAFT.hazeInset) the whole haze shows, smooth, at this
 *  level for the same overall glow) */
const CEILING_HAZE = 0.3;
/** L/F (16:9): square on the whole finished row (L lands plaque 5 in it; F pushes SQUARE_PUSH m in over the line).
 *  Sweep 7: back from z 6.9 (push 0.35), which cut plaques 1 and 5 (the payoff, A NARROW AI) at the frame's edges;
 *  now all five plates (x ±3.39 m) sit inside the frame with a margin at both ends of the push */
const SQUARE_ON = { pos: new THREE.Vector3(0.0, 1.6, 8.5), tgt: new THREE.Vector3(0, 0.62, 2.7) };
const SQUARE_PUSH = 0.22;
/** F (9:16): square on the row's middle from the house, the same slow push in (`push` m) on a held lens (sweep 7: it
 *  panned from slot 5 to the middle and widened 50 -> 62 in 1.35 s, 54 px a frame; L's close now shows plaque 5) */
const SQUARE_P = { pos: new THREE.Vector3(0.0, 2.0, 9.3), tgt: new THREE.Vector3(0, 0.75, 2.6), push: 0.3, fov: 62 };
/** br2: the show's camera 2 rolled aside to stage left of the house (its slot, x 1.35, stood in the lower right of the
 *  16:9 floor view from SQUARE_ON's distance); out of every br2 frame in both aspects */
const CAM2_AT = { pos: new THREE.Vector3(-2.7, -1.0, 5.9), yaw: -0.24 };
/** N: the slow orbit round the ribbon, from this angle to this (rad) */
const N_START = -0.2;
const N_END = 0.35;
/** N (9:16 only): as the orbit turns, the aim slides this far (m, along the camera's right) toward the ALPHAFOLD sign
 *  by the orbit's end, so the sign stays whole with a margin in the tall frame until the cut to the medal (round 9:
 *  it slid off the left edge at 139.9-141.3, "LPHAFOLD"); M starts from the same aim, so N → M stays one move.
 *  `&qzsign=0` for the old aim. */
const SIGN_HOLD_P = 0.11;
const SIGN_HOLD_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzsign') !== '0';
/** the orbit's aim at angle a and progress u: the fold's centre, a little low; in 9:16 slid toward the sign */
function orbitTgt(fc: THREE.Vector3, P: boolean, a: number, u: number): THREE.Vector3 {
  const tgt = fc.clone().add(new THREE.Vector3(0, -0.15, 0));
  if (P && SIGN_HOLD_ON) tgt.add(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-SIGN_HOLD_P * u));
  return tgt;
}
const SHAFT_VIEW = {
  l: { from: new THREE.Vector3(0, 68, 3.4), to: new THREE.Vector3(0, 70.5, 3.3), fov: 46 },
  p: { from: new THREE.Vector3(0, 68, 8.6), to: new THREE.Vector3(0, 70.5, 8.6), fov: 66 },
};
/** M: the push to the medal's face ends this long after "Twenty" (s) */
const M_PUSH_END = 0.9;
/** L: the cut from the cards to the floor comes this long before "and" (s) */
const L_CUT = 0.35;
/** L (9:16): the cards are held until this long before "more" (s), then a cut close on slot 5 (FLOOR_P) as plaque 5
 *  slams in (review round 2: the far floor view from "and" lost the cards, 146-148) */
const L_CUT_P = 0.2;
/** L (9:16): PREDICTED is held still from "If" to a cut this long before "mind" (s), then HAPPENED, its drop landing on
 *  "mind" (round 3: the slow pan from card to card, "If" to "mind", held PREDICTED still for under half a second,
 *  144.2-144.6; now about 1.2 s each) */
const CARD_CUT_P = 0.12;
/** L (9:16): the close on slot 5, from house right along the line from the HAPPENED card through the plaque, so the
 *  card hangs above plaque 5 as its reason, the plinth's ALPHAFOLD beside it (sweep 7: square on, the top half was an
 *  empty curtain and pillar over a plaque in the lower third) */
const FLOOR_P = { pos: new THREE.Vector3(4.5, 1.6, 5.25), tgt: new THREE.Vector3(2.84, 1.04, 2.95) };
/** the climb ends (the brake) this long before the section's end: the hold on the sign */
const CRANE_HOLD = 0.3;
/** the climb starts this long after "floor" */
const CRANE_LAG = 0.15;
/** grade: the future comes back in colour */
const GRADE = { satFrom: 0.32, satTo: 1.0 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'N' | 'M' | 'L' | 'F';
let T: Br2Times;
interface World {
  B: BridgeStage;
  protein: Protein;
  medal: Medal;
  alpha: ReturnType<typeof tagOnRod>;
  narrow: ReturnType<typeof tagOnRod>;
  pred: ReturnType<typeof flyCard>;
  happ: ReturnType<typeof flyCard>;
  row: FloorRow;
  blue: THREE.PointLight;
  from: THREE.Vector3[];
  shaft: EndlessShaft;
}
let W: World;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const shotAt = (t: number): Shot => (t < T.narrowA - 0.15 ? 'A' : t < T.nobel - 0.15 ? 'N' : t < T.if - 0.1 ? 'M' : t < T.natures - 0.12 ? 'L' : 'F');
const foldCentre = () => W.B.top.clone().add(V(0, FOLD_AT.lift, 0));
const snapT = () => T.alpha + SNAP_LAG;
const allPrinted = () => Object.fromEntries(EL.map((k) => [k, 1])) as Record<El, number>;

/** the chain as printed in the explainer photo: residues laid along the page (0 = top, off the photo's top edge) */
function printedChain(): THREE.Vector3[] {
  const r = PAGE.rects.chain;
  const out: THREE.Vector3[] = [];
  const N = W.protein.N;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const y = r[1] + (r[3] - r[1]) * clamp01((u - 0.45) / 0.55) * 0.9;
    const x = r[0] + (r[2] - r[0]) * (0.42 + 0.06 * Math.sin(u * 9) * u);
    out.push(W.B.page.at(x, y, 0.002));
  }
  return out;
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
}
/** A (after the snap) and N: one slow orbit round the ribbon, from the cut after the snap to "Nobel" */
function orbitAt(t: number, P: boolean, fc: THREE.Vector3): Cam {
  // (the orbit's clock stays where it was, A_CUT after the word: with the cut on the word the camera holds N_START for
  // A_CUT and eases off from rest, and every frame after the reveal is as before)
  const u = minJerk(seg(t, T.alpha + A_CUT, T.nobel - 0.15));
  const a = N_START + (N_END - N_START) * u;
  const r = P ? 2.6 : 2.05;
  const pos = fc.clone().add(V(Math.sin(a) * r, -0.05 + 0.1 * u, Math.cos(a) * r));
  return { pos, tgt: orbitTgt(fc, P, a, u), fov: P ? 46 : 34, ap: 0.006, focus: pos.distanceTo(fc) };
}

function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  const top = W.B.top;
  const fc = foldCentre();
  const k = PAGE.w / 0.6;
  if (s === 'A') {
    // from br1's last framing (the whole page) down into the explainer box, then up and back with the ribbon
    const page = W.B.page;
    const full = { pos: page.at(0.5, 0.5).add(V(0, (P ? 1.25 : 0.62) * k, (P ? 0.7 : 0.55) * k)), tgt: page.at(0.5, 0.5) };
    const box = { pos: page.at(0.81, 0.45).add(V(-0.02, 0.26 * k, 0.24 * k)), tgt: page.at(0.81, 0.43) };
    const wide = { pos: fc.clone().add(P ? V(0.25, 0.05, 2.6) : V(0.45, -0.05, 2.05)), tgt: fc.clone().add(V(0, -0.12, 0)) };
    // (polish pass: held framings and cuts. It swooped from the whole page into the box in 0.5 s and out to the ribbon
    // in 0.9 s, 120-200 px/frame, a yo-yo after br1's pull back. Now a cut onto the box, held, the chain leaping off
    // it; a cut to the ribbon over the plinth as it snaps, then one slow orbit round it, orbitAt)
    void full;
    if (ft < snapT() + A_CUT) {
      const u = smooth(seg(t, T.t0, snapT() + A_CUT));
      const pos = box.pos.clone().lerp(box.tgt, 0.05 * u);
      return { pos, tgt: box.tgt, fov: P ? 50 : 38, ap: 0.0025 };
    }
    void wide;
    return orbitAt(t, P, fc);
  }
  if (s === 'N') {
    // the same slow orbit round the ribbon, the two tags in frame (A's ribbon view and N are one move: a cut between
    // two near views of the ribbon read as a jump, polish pass)
    return orbitAt(t, P, fc);
  }
  if (s === 'M') {
    // the medal swings in; push to its face for the engraving
    const face = W.medal.face();
    // (one slow push from the ribbon to the medal's face, from "Nobel" to "four": in 0.9 s it read as a snap zoom, polish pass)
    const u = minJerk(seg(t, T.nobel - 0.15, T.twenty + M_PUSH_END));
    // (it starts where N's orbit ends, so N → M is one continuous move: a 0.5 m jump there read as a pop)
    const a = { pos: fc.clone().add(V(Math.sin(N_END) * (P ? 2.6 : 2.05), 0.05, Math.cos(N_END) * (P ? 2.6 : 2.05))), tgt: orbitTgt(fc, P, N_END, 1) };
    const b = { pos: face.clone().add(P ? V(0.1, 0.05, 0.85) : V(0.12, 0.03, 0.7)), tgt: face.clone() };
    const pos = a.pos.lerp(b.pos, u);
    const tgt = a.tgt.lerp(b.tgt, u);
    // (the lens eases from N's to the medal's with the push: a hard change at the cut read as a pop)
    return { pos, tgt, fov: lerp(P ? 46 : 34, P ? 44 : 32, u), ap: lerp(0.006, 0.004, u), focus: pos.distanceTo(face) };
  }
  if (s === 'L') {
    // pull back from the medal to a two-shot of the cards (16:9; 9:16 pans card to card), then down to THE FLOOR
    const face = W.medal.face();
    const a = { pos: face.clone().add(P ? V(0.1, 0.05, 0.85) : V(0.12, 0.03, 0.7)), tgt: face.clone() };
    // (continuous: 9:16 eases from the first card to the second; no hard switch inside the shot)
    const two = P ? { pos: V(-0.9, 1.8, 3.9), tgt: CARD_AT.predicted.clone().add(V(0.1, 0, 0)) } : { pos: V(0, 1.8, 4.3), tgt: V(0, 1.72, 0.75) };
    const twoB = P ? { pos: V(0.9, 1.8, 3.9), tgt: CARD_AT.happened.clone().add(V(-0.1, 0, 0)) } : two;
    // the house view of THE FLOOR, favouring slot 5 (plaque 5 lands on "more")
    // (16:9: square on the whole row, as F holds it: a house view beside it read as a jump cut)
    const floor = P ? { pos: FLOOR_P.pos.clone(), tgt: FLOOR_P.tgt.clone() } : { pos: SQUARE_ON.pos.clone(), tgt: SQUARE_ON.tgt.clone() };
    // (polish pass: a cut on "If" to the two-shot of the cards, held (9:16 pans slowly card to card), and a cut to the
    // floor before "more"; the pull back from the medal took 0.3 s and the move down to the floor 0.7 s, both whips)
    void a;
    const cutL = P ? T.more - L_CUT_P : T.and - L_CUT;
    if (ft < cutL) {
      // (9:16: one card, then a cut to the other, picked on the frame's time)
      const second = P && ft >= T.mind - CARD_CUT_P;
      const u = smooth(seg(t, T.if - 0.1, cutL));
      const pos = (second ? twoB : two).pos.clone().add(V(0, 0, -0.15 * u));
      const tgt = (second ? twoB : two).tgt.clone();
      return { pos, tgt, fov: P ? 50 : 42, ap: 0.004, focus: pos.distanceTo(V(0, 1.75, 0.75)) };
    }
    const pos = floor.pos.clone();
    return { pos, tgt: floor.tgt, fov: P ? 50 : 42, ap: 0.008, focus: pos.distanceTo(V(0, 0.4, STUDIO.slots.floor.pos.z)) };
  }
  // F: square on THE FLOOR; on "floor!" a push in over the plaques tilting up into the fly tower, then the crane
  // straight up the endless shaft, accelerating, braking at the far sign seen from just below it (the shaft
  // climbs on above it into the dark)
  const rowC = W.row.anchor(2);
  const sign = V(0, STUDIO.slots.tower.sign.y, STUDIO.slots.tower.sign.z);
  // (polish pass: the move onto the floor eased over the line, the tilt slower, and the 70 m climb in 1.5 s (150 px/frame,
  // a rocket) replaced by a cut, SHAFT_CUT after the tilt, to a view high in the shaft rising slowly onto THE CEILING)
  const u = minJerk(seg(t, T.natures - 0.12, T.floor - SHAFT_CUT));
  const v = 0;
  if (ft >= T.floor - SHAFT_CUT) {
    const r = minJerk(seg(t, T.floor - SHAFT_CUT, T.t1));
    const c = P ? SHAFT_VIEW.p : SHAFT_VIEW.l;
    const pos = c.from.clone().lerp(c.to, r);
    return { pos, tgt: sign.clone().add(V(0, SIGN_AIM_UP, 0)), fov: c.fov, ap: 0, focus: 40 };
  }
  const w = 0;
  const rise = climbCurve(w);
  const a = P ? { pos: SQUARE_P.pos.clone(), tgt: SQUARE_P.tgt.clone() } : { pos: SQUARE_ON.pos.clone(), tgt: SQUARE_ON.tgt.clone() };
  // square on the whole finished row, all five plaques under the lit header, the read-along on the dark riser below
  const b = { pos: P ? SQUARE_P.pos.clone().add(V(0, 0, -SQUARE_P.push)) : SQUARE_ON.pos.clone().add(V(0, 0, -SQUARE_PUSH)), tgt: P ? SQUARE_P.tgt.clone() : SQUARE_ON.tgt.clone() };
  // the foot of the shaft: over the plaques, looking up the tower
  const foot = CRANE_FOOT.clone();
  const high = P ? CRANE_END.p.clone() : CRANE_END.l.clone();
  const pos = a.pos.lerp(b.pos, u).lerp(foot, v);
  const tgt = a.tgt.lerp(b.tgt, u);
  // looking up the back wall (about 55°; 9:16 a little less, its fov is taller): the rails and lantern rows
  // converge toward a vanishing point just above the frame, so the shaft never shows an end
  const upAim = (p: THREE.Vector3) => p.clone().add(P ? V(0, 16, -14) : V(0, 20, -14));
  tgt.lerp(upAim(pos), v);
  if (w > 0) {
    pos.lerp(high, rise);
    tgt.copy(upAim(pos)).lerp(sign.clone().add(V(0, SIGN_AIM_UP, 0)), smooth(seg(w, SIGN_FIND[0], SIGN_FIND[1])));
  }
  // (16:9 holds its lens while it pushes: widening it as well read as a dolly zoom)
  const fov = lerp(P ? SQUARE_P.fov : 42, P ? 72 : 54, v);
  return { pos, tgt, fov: lerp(fov, P ? 66 : 46, smooth(seg(w, 0.6, 1))), ap: v > 0.2 ? 0 : 0.008, focus: v > 0.2 ? 40 : pos.distanceTo(rowC) };
}

/** the climb: accelerating up the shaft (you feel the distance), then a hard brake into the hold on the sign */
function climbCurve(w: number) {
  if (w <= 0) return 0;
  if (w >= 1) return 1;
  const k = 0.75;
  return w < k ? 0.8 * Math.pow(w / k, 2.4) : 0.8 + 0.2 * (1 - Math.pow(1 - (w - k) / (1 - k), 3));
}

// ---------------------------------------------------------------- the section
const RIBBON_LYRIC_L = 0.79;
/** 9:16 M (sweep 10 r9, critic9 defect 8): N and M had the read-along in one place (0.84), so the kit read "Nobel Prize!"
 *  ahead across the cut and it came up blurred on top of "A narrow little AI!" (141.0-141.25). M's line sits a little left
 *  of centre (more than the kit's tolerance for a moved line), so it waits for the cut and arrives whole on it
 *  (`wholeByFirst`). L's "If life can do it…", held to L's cut by M's moved place, arrives whole just before
 *  "If" (IF_WHOLE_P; r9 landing review: it came up soft after the cut). `&qznobel=0` on the studio URL shows the old read-ahead. */
const MEDAL_LYRIC_P = { x: 0.465, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qznobel') !== '0' };
/** 9:16 L (with `qznobel`): "If life can do it…" arrives this long before "If" (s): under the kit's LATE.min (2/30 s), so
 *  it is whole at once: blank on L's first frame (143.833), whole and sharp from 143.867 */
const IF_WHOLE_P = 0.06;
/** A (9:16): the read-along's place while the camera is on the page's box (no line is drawn there; see lyrics()) */
const BOX_LYRIC_P = 0.9;

const section: CinemaSection = {
  async setup(ctx) {
    T = br2Times(ctx);
    const cin = ctx.cin;
    const B = await bridgeStage(ctx);
    const M = showMats(cin);
    PHOTO_CHAIN.hook.set(0.05, 6.3, -0.2);
    const protein = new Protein(cin);
    ctx.group.add(protein.group);
    const medal = new Medal(cin);
    ctx.group.add(medal.group);
    const alpha = tagOnRod(cin, M, 'alpha');
    const narrow = tagOnRod(cin, M, 'narrow');
    ctx.group.add(alpha.group, narrow.group);
    const pred = flyCard(cin, M, 'predicted');
    const happ = flyCard(cin, M, 'happened');
    ctx.group.add(pred.group, happ.group);
    const row = await FloorRow.create(cin, ctx.clock, { env: B.S.env });
    ctx.group.add(row.group);
    row.place({ pos: STUDIO.slots.floor.pos, yaw: STUDIO.slots.floor.yaw });
    const blue = new THREE.PointLight(QZ.cherenkov, 0, 6, 1.5);
    ctx.group.add(blue);
    B.hostess.speak(ctx.clock.linesIn('br2').filter((l) => l.voice === 'lead'));
    const shaft = new EndlessShaft(cin);
    ctx.group.add(shaft.group);
    W = { B, protein, medal, alpha, narrow, pred, happ, row, blue, from: [], shaft };
    W.from = printedChain();
  },

  prepare(ctx, t) {
    // the 2008 page, fully printed; its photo world as br1 left it, the chain gone from its photo after the snap
    const ph = W.B.page.photo;
    ph.protein.group.visible = t < snapT() + 0.05;
    ph.protein.update({ t, hook: PHOTO_CHAIN.hook, centre: PHOTO_CHAIN.hook, foldT0: 1e9, key: ph.key.position, keyCol: new THREE.Color(1.6, 1.5, 1.4), fill: 0.15, beadScale: 1.55 });
    ph.experts.forEach((e, i) => e.pose({ turn: (i - 1) * -0.08 + 0.06 * Math.sin(t * 0.7 + i), lean: 0.05 }));
    ph.computer.setScreen({ mode: 1, pct: BR1.paper.computerPct, bar: 0.004, spin: Math.floor(t * 8) * 0.4 });
    ph.render(ctx.cin);
    W.B.page.update(t, { rev: allPrinted(), count: BR1.paper.subFinal, pct: BR1.paper.computerPct });
    // the medal's year is engraved over "Twenty twenty-four"
    W.medal.engrave(seg(t, T.twenty + 0.05, T.twentyFour + YEAR_DONE));
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    W.B.page.update(t, { rev: allPrinted() });
    // ---- the protein: the printed chain leaps off the page and snaps into its fold
    const fc = foldCentre();
    const g = smooth(seg(t, snapT() + 0.2, snapT() + 0.2 + GLOW_RAMP));
    W.protein.update({
      t,
      hook: fc,
      centre: fc,
      foldT0: snapT(),
      from: W.from,
      wire: 0,
      beadScale: 0,
      spin: (t - T.alpha) * FOLD_AT.spin - 0.4, // (keyed to the word, not the snap: SNAP_LAG must not turn the ribbon in every later shot)
      tilt: 0.12,
      scale: FOLD_AT.scale,
      glow: 0.25 + 0.75 * g + 0.6 * hit(t, snapT() + 0.45, 0.25),
      key: W.B.top.clone().add(V(1.2, 8, 5.3)),
      keyCol: new THREE.Color(1.2, 1.15, 1.05),
    });
    W.protein.group.visible = t > snapT() - 0.05;
    W.blue.position.copy(fc);
    W.blue.intensity = BLUE_LIGHT * g;
    // ---- the medal swings in on its ribbon
    const sw = swingAt(t, T.nobel - MEDAL_LEAD);
    W.medal.set({ pivot: MEDAL_PIVOT, len: MEDAL_LEN, swing: sw.swing, twist: sw.twist, show: t > T.nobel - MEDAL_LEAD - 0.4 ? 1 : 0 });
    // ---- the two cards drop in on their lines
    W.pred.set({ pos: CARD_AT.predicted, drop: dropAt(t, T.life), yaw: 0.28, swing: 0.03 * Math.sin((t - T.life) * 3) * Math.exp(-(t - T.life)) });
    W.happ.set({ pos: CARD_AT.happened, drop: dropAt(t, T.mind), yaw: -0.28, swing: -0.03 * Math.sin((t - T.mind) * 3) * Math.exp(-(t - T.mind)) });
    // ---- the hostess beside the plinth presents each exhibit
    W.B.hostess.update(t, {
      pos: HOSTESS_AT,
      yaw: HOSTESS_YAW,
      frameT: sub.frameT,
      look: s === 'F' ? null : fc,
      arms: 'mic',
      smile: 0.6,
      // (9:16's card pan passes close to her: she joins at the pull-back to the floor; 16:9 too since sweep 10 r3: in
      // the cards' two-shot only her jointed forearm showed, cut by the left edge, critic item 14)
      visible: s === 'F' || (s === 'L' && (cin.portrait ? sub.frameT > T.and - 0.2 : sub.frameT >= T.and - L_CUT)),
    });
    // ---- camera (with the plaque's slam kick), then the studio
    const rowOut = W.row.update(t, { count: undefined, header: 1, chase: s === 'F' ? 1 : 0.6, lit: (k) => 1 + 0.8 * hit(t, T.floor, 0.35) * (k < 5 ? 1 : 0) });
    const cam = camFor(ctx, s, t, sub.frameT);
    const kick = slamDip(rowOut.kick); // (round 3: no shake(); the snap kicks nothing, cam-kick.ts)
    cin.shot(cam.pos.clone().add(kick), cam.tgt.clone().add(kick), { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    // ---- the tags on their rods (after the shot: they face this sub-frame's camera)
    const up = (t0: number) => (t < t0 ? 0 : easeOutBack(clamp01((t - t0) / 0.45), 1.6));
    const camP = cin.camera.position;
    W.alpha.set({ base: W.B.top.clone().add(V(ROD.alpha.x, 0, ROD.alpha.z)), up: up(snapT() + TAG_LAG), height: ROD.alpha.h, face: camP });
    W.narrow.set({ base: W.B.top.clone().add(V(ROD.narrow.x, 0, ROD.narrow.z)), up: up(T.narrow - 0.1), height: ROD.narrow.h, face: camP });
    // the shaft is seen only in THE CEILING view after the cut: whole from the cut, its chase a slow crawl (at 14 m/s a
    // packet moved one bulb a frame and strobed, review round 2)
    const tower = s === 'F' && sub.frameT >= T.floor - SHAFT_CUT ? 1 : 0;
    W.shaft.update(t, { level: tower, haze: CEILING_HAZE, chase: CEILING_CHASE });
    W.B.light(cin, t, {
      spot: s === 'F' ? 1 - 0.6 * tower : 1,
      haze: 1,
      dome: 0,
      bulbs: s === 'F' ? tower : 0,
      tower: 0.15 + 0.85 * tower,
      chase: 1,
      ceiling: tower,
      yes: 0.35 + 0.65 * tower,
      down: s === 'L' || s === 'F' ? 0.55 * smooth(seg(t, T.and - 0.3, T.more)) : 0,
      foh: s === 'L' || s === 'F' ? 0.35 * smooth(seg(t, T.and - 0.3, T.more)) : 0,
      // a warm follow spot finds the hostess whenever she is in shot (the ribbon's blue alone made her a ghost)
      follow: s === 'L' || s === 'F' ? { level: HOSTESS_KEY * (1 - tower), target: HOSTESS_AT.clone().setY(1.3), radius: 0.75 } : undefined,
      pulse: tower ? CEILING_PULSE : 1,
      cams: [undefined, CAM2_AT, undefined],
    });
    // ---- grade: colour returns with the blue
    const G = cin.grade;
    G.saturation = lerp(GRADE.satFrom, GRADE.satTo, smooth(seg(t, snapT(), snapT() + 0.8)));
    G.flash = 0.35 * hit(t, snapT() + 0.42, 0.09);
    G.flashColor = [0.55, 0.75, 1.0];
    G.bloom = 0.32 + 0.15 * g;
  },

  shutter: (ctx, t) => (shotAt(t) === 'F' && t > T.floor - TILT_LEAD ? 0.35 : shotAt(t) === 'A' && t > snapT() && t < snapT() + 0.7 ? 0.3 : 0.5),

  hud(ctx, t) {
    // the engraving spark on the medal: a hot point with a short glow in the overlay
    const sp = W.medal.spark();
    if (!sp) return;
    const p = ctx.cin.project(sp);
    if (!p.visible) return;
    const g = ctx.cin.glow;
    const r = 18 + 10 * Math.sin(t * 90);
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(255,240,200,1)');
    grad.addColorStop(0.3, 'rgba(255,190,90,0.6)');
    grad.addColorStop(1, 'rgba(255,150,40,0)');
    g.fillStyle = grad;
    g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // (the read-along moves to the ribbon's place on the cut to the ribbon, so "AlphaFold!" arrives there on the cut)
    // No br2 line is sung on the box, so its place only has to differ from the ribbon's by more than the kit's tolerance
    // (PLACE_HOLD.tol 0.03): that holds "AlphaFold!" to the cut (9:16's 0.86 against 0.84 did not, and the word came up
    // on the newsprint 0.4 s early). `wholeByFirst`: the word is whole on the cut's first frame, not faded in under itself.
    if (s === 'A' && t < (ALPHA_ON ? snapT() + A_CUT : snapT())) return { ...VOICES, place: P ? (ALPHA_ON ? BOX_LYRIC_P : 0.86) : 'low' };
    if (ALPHA_ON && s === 'A') return { ...VOICES, place: P ? 0.84 : RIBBON_LYRIC_L, wholeByFirst: true };
    // on THE FLOOR the header sign sits above the words: they take the dark riser below it
    if (s === 'M' && P && MEDAL_LYRIC_P.on) return { ...VOICES, place: 0.84, x: MEDAL_LYRIC_P.x, wholeByFirst: true };
    // (9:16 L, the same flag: M's line left of centre holds "If life can do it…" to L's cut (0.1 s before "If"); it then
    // faded and rose in after the cut, soft until 144.2 while "If" was sung. It now arrives IF_WHOLE_P before "If", under
    // the kit's whole-at-once limit, so with `wholeByFirst` it is whole and sharp on its first frame, no blur-in.)
    if (s === 'L' && P && MEDAL_LYRIC_P.on) return { ...VOICES, place: 0.84, wholeByFirst: true, arriveOnCut: [T.if - IF_WHOLE_P] };
    if (s === 'F') return { ...VOICES, place: P ? 0.86 : 'low' };
    // (16:9, the ribbon over the plinth: between it and the turntable; at 'low' the line lay on the newspaper's white)
    if ((s === 'A' || s === 'N') && !P) return { ...VOICES, place: RIBBON_LYRIC_L };
    return { ...VOICES, place: P ? 0.84 : 'low' };
  },
};
export default section;
