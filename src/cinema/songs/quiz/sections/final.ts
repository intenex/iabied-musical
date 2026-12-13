import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { springKick, minJerk } from '../../../kit/motion.ts';
import { CHORUS } from '../look.ts';
import { chorusProgram, chorusState } from '../../../heroes/qz-chorus.ts';
import { gradeStudio, STUDIO } from '../../../heroes/qz-studio.ts';
import { armsAt } from '../../../heroes/qz-puppets.ts';
import { EStage } from './ch2-stage.ts';
import { FinalLift } from './final-lift.ts';
import { FinalShaft } from './final-shaft.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';

/**
 * FINAL · 152.0–170.9 · THE KEY CHANGE: THE SET RISES ON ITS FLOOR (builder E).
 * Storyboard: docs/storyboard-09.md › FINAL. The whole of Studio Nine rides up
 * on its five-plaque floor like an elevator stage (four huge scissor jacks open
 * under it, final-lift.ts) into the fly tower that has no ceiling, while the chorus
 * plays through builder A's kit at full power: every bulb, the tower blazing,
 * all conditions ✓, YES white-hot. The book: what nature and people have
 * already done is the FLOOR of what a superintelligence could do; the only
 * ceiling is the laws of physics (the far-up sign, A's tower).
 *
 * Every shot shows the RISE (the brief: the final must top every chorus): the set climbs through the shaft's
 * bulbs (final-shaft.ts, fixed to the tower), so riding cameras see the walls streak down (a wide-open shutter) and
 * house cameras see the set climb through them.
 *
 * NO ONE STANDS ON NOTHING (sweep 8, the user's note): every camera stays at or above the deck's plane, so the deck's
 * top is under their feet in every frame. House cameras climb with the set (the *_RIDE constants: slower than the
 * deck, so it still drifts up in the frame), and below the fascia they see the jacks that hold it up.
 *
 * Shots (keyed to the sung words in final-time.ts; each starts LEAD.x before its word):
 *   A  t0 → "(Do"         THE LIFT-OFF: low and square from the house: all five lit plaques across the rail, the
 *                         hostess beyond; on "Could" the deck lurches and starts to rise
 *                                                    "Could a superintelligence do that?"
 *   B  → "Could"²         THE SCRIM FROM BELOW: the singers punch in silhouette, the shaft's bulbs streaking down
 *                         beyond the scrim's top (riding)                         "(Do that!)"
 *   C  → "(Ding"          THE ELEVATOR: wide from the house on a climbing crane, the whole set on its scissor jacks
 *                                                    "Could a superintelligence do that?"
 *   D  → "If"             THE DING (riding; the shaft streaks past the board)     "(Ding ding!)"
 *   E  → "Could it?"      THE CONDITIONS from the front-right, low, the shaft streaking past behind the board;
 *                         then on the held "try" a cut to the house air, a crane just above the deck as the whole lit
 *                         set climbs on its jacks (the ceiling stays far above: br2 owns the shot that faces it)
 *                                                    "If the laws of physics let it, and it's smart enough to try"
 *   F1 → "Would"          THE YES FLARE FROM BELOW: the camera hangs in the shaft's mouth as the set rises past
 *                         the lens, the apron and the skeptic climbing into the frame under YES
 *                                                    "Could it? (Yes!)"
 *   F2 → "(Don't"         THE FLIP IN THE SHAFT: a wide from the house air, the whole set drifting up through the
 *                         bulbs as WOULD IT? turns to NOT TONIGHT'S QUESTION      "Would it?"
 *   G  → end              THE CRANE BACK: out into the house air to the whole set (about half the frame) high in
 *                         the blazing shaft, THE CEILING sign faint and far above at the top
 *                                                    "(Don't ask why!)"
 * Words: the chorus kit's and SHARED.plaques (the row, A's ceiling sign). Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
/** each shot starts this long before its word (s) */
const LEAD = { b: 0.06, c: 0.1, d: 0.08, e: 0.05, f1: 0.08, f2: 0.06, g: 0.1 };
/**
 * THE RISE: the deck goes up RISE.max metres between "Could"¹ (+start) and the held "why"'s end, easing in
 * (power > 1 accelerates); a jolt as the rams take the weight. Keep the set's top (rise + 13 m) under the ceiling
 * sign (A's, y ≈ 74 on the tower's back wall, just behind the set's back wall), so it is never reached.
 */
const RISE = { max: 52, start: -0.05, power: 1.35, jolt: 0.11 };
/** A: how much of the rams' jolt the house camera's aim follows (round 3: it aimed at the riding set, so the frame
 *  jolted with it, 152.07-152.3, 13 px a frame; at 0 the set bounces inside a still frame) */
const A_AIM_JOLT = 0;
/** A: the low camera climbs at this share of the deck's rise, so it never looks up under the deck (the jacks show under the fascia as it lifts) */
const A_RIDE = 0.85;
const A_EASE = 0.7;
/** C: the crane climbs with the set at this share of its rise, starting `up` m above the deck at the cut */
const C_RIDE = { ride: 0.86, up: 2.2, upP: 2.4 };
/** E: the crane up on the held "try": metres above the riding camera at the top, and when it starts (s after "try") */
/**
 * E: on the held "try" a cut to the house air: a crane `up` m above the deck at the cut, climbing at `ride` x the set's
 * rise, so the deck stays under the lens (sweep 8: it hung below the deck looking up through it) and drifts up a little;
 * the whole lit set on its jacks, the bulb strings streaming down the walls, THE CEILING sign small and far above, never
 * reached (builder D's br2 owns the shot that faces it). x, z of `pos` (house), looking at stage-local `look`, this fov.
 */
const E_CLIMB = { lag: 0.1, hold: 0.25, ride: 0.88, up: 2.6, upP: 3.0, pos: new THREE.Vector3(3.4, 0, 15.5), posP: new THREE.Vector3(2.8, 0, 17.5), look: new THREE.Vector3(0, 0.4, 1.2), lookP: new THREE.Vector3(0, 1.4, 1.2), fov: 46, fovP: 62 };
/**
 * F1 "Could it? (Yes!)": the YES flare from BELOW as the set rises past the lens. The camera hangs in the shaft's
 * mouth (world x, z; its height starts at the deck's + `above` and climbs at `ride` × the set's speed), looking up
 * at the YES sign; the apron, its rail and plaques climb up into the bottom of the frame as the sign sails up.
 */
const F1_ECHO = 1.9;
/** C, the hook's repeat (sweep 10 r8, the second builder): it is held to C's cut (could2 - LEAD.c), which leaves it 0.1 s
 *  before "Could": it came up blurred while "Could" was sung (154.85-154.95). With the kit's `wholeByFirst` it is whole on
 *  the cut. (B's "(Do that!)" is a backing echo, which `wholeByFirst` doesn't touch: its underline shows alone over the
 *  sung word, 154.12-154.4; a kit wish.) `&qzfinal=0` on the studio URL shows the old arrival. */
const FINAL_WHOLE = { shots: ['c'] as string[], on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzfinal') !== '0' };
/** E, the conditions line after "(Ding ding!)" (sweep 10 r9, critic9 defect 2): D and E had the read-along in one place
 *  ('high'), so the kit read "If the laws of physics let it…" ahead across the cut and it came up large and blurred over
 *  the bell while "Ding ding!" was sung (157.4-157.65). As in choruses 1 and 2 (ch1 C5_PLACE_L, ch2 E_LYRIC_L): E's line
 *  sits a little left of centre (more than the kit's tolerance for a moved line) until the rocket's cut, so it waits for
 *  the cut and arrives whole on it (`wholeByFirst`). `&qzfinlead=0` on the studio URL shows the old read-ahead. */
const E_LEAD = { x: 0.465, on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzfinlead') !== '0' };
const F1_HANG = { x: 3.6, z: 4.7, above: 2.3, ride: 0.55, xP: 3.9, zP: 5.6, aboveP: 2.3, fov: 46, fovP: 62 };
/**
 * F2 "Would it?": the WOULD IT? flip in a wide with the whole set in the shaft. The camera hangs in the house air and
 * climbs at `ride` × the set's speed, so the set drifts up through the frame while the shaft's bulbs stream past.
 * Position: world x, z; height = the deck's + `up`; it looks at stage-local `look`.
 */
const F2_WIDE = { x: -2.6, z: 14.5, up: 3.4, ride: 0.82, look: new THREE.Vector3(-2.2, 1.7, -1.5), fov: 44, xP: -3.4, zP: 17.5, upP: 3.8, lookP: new THREE.Vector3(-3.4, 2.4, -1.5), fovP: 58 };
/**
 * G: the crane back's end, far out in the house air (world): position, where it looks, fov. Framed so the lit set
 * fills about 40-50% of the frame height inside the blazing shaft, the ceiling sign faint at the very top. Its height is
 * above the deck's final height (RISE.max): the deck's top stays in view under her feet (sweep 8: at 51 the lens ended
 * under the deck's plane, the set's lip the last thing above black).
 */
const G_END = { pos: new THREE.Vector3(0.0, 54.4, 22.5), posP: new THREE.Vector3(0.0, 55, 30), look: new THREE.Vector3(0, 60.2, -3), lookP: new THREE.Vector3(0, 62.5, -3), fov: 50, fovP: 52 };
/**
 * G: how the crane back is paced. Its position, aim and fov move together along one curve: minJerk in time, mapped so
 * the distance to the set grows geometrically (`log` 1) rather than in metres (0), so the set shrinks by the same
 * ratio each frame through the middle of the move instead of rushing away at the start (round 3: in metres the
 * crane back from the rail at ~4 m out to ~27 m peaked at ~71 px/frame, 167.2-168.6; the brief's calm bar is ~45)
 */
const G_PACE = { log: 1 };
/**
 * G, 16:9 (sweep 10 r4 critic row 2): "(Don't ask why!)" rides with the crane on the curtain over the hostess's
 * beehive, `up` m above her hair's top, so the marquee's DO THAT? sign passes over the frame without crossing it
 * (at a fixed 'high' the sign slid under the words at 167). `min`/`max` clamp its height in the frame. It is the only
 * line in G. `&qzaside=0` on the studio URL shows the old fixed place.
 */
const G_ASIDE = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzaside') !== '0',
  up: 0.75,
  min: 0.14,
  max: 0.9,
};
/** the shaft's bulbs (final-shaft.ts): their level through the chorus (0 before the rise, blazing by "Could"² ) */
const SHAFT_LEVEL = { from: 0.15, to: 1.0 };
/** the hostess winks again on "why" (s after it, peak) and holds */
const WINK = { lag: 0.05, hold: 0.5 };
/** the shutter (fraction of a frame); the shots that ride with the set open it to `open` so the shaft's bulbs streak */
const SHUTTER = 0.4;
const RIDE_SHUTTER = { open: 0.9, shots: ['b', 'd', 'e'] as string[] };
/** the house's TV cameras: camera 2 rolls aside so the lift-off shot sees the rail (house coordinates) */
const TV_CAM2 = new THREE.Vector3(3.3, -1.0, 6.7);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** cameras: `w` = world (the house; doesn't ride), otherwise stage-local (rides up with the set) */
interface Cam {
  p0: THREE.Vector3;
  p1?: THREE.Vector3;
  t0?: THREE.Vector3;
  t1?: THREE.Vector3;
  fov: number;
  w?: boolean;
}
const CAM: Record<string, Cam> = {
  a: { p0: V(0.0, 0.1, 7.6), p1: V(0.0, 0.25, 7.2), t0: V(0, 0.95, 1.4), fov: 44, w: true },
  aP: { p0: V(0.0, 0.15, 8.4), p1: V(0.0, 0.3, 8.0), t0: V(0, 1.3, 1.4), fov: 62, w: true },
  b: { p0: V(3.05, 0.35, 0.25), p1: V(3.15, 0.3, 0.05), t0: V(6.4, 4.4, -3.6), t1: V(6.6, 4.9, -3.8), fov: 46 },
  bP: { p0: V(3.2, 0.35, 0.6), p1: V(3.3, 0.3, 0.4), t0: V(6.1, 4.8, -3.4), t1: V(6.3, 5.3, -3.6), fov: 64 },
  c: { p0: V(1.2, 2.6, 13.8), p1: V(0.8, 5.8, 12.6), t0: V(0, 1.5, -1.0), fov: 46, w: true },
  cP: { p0: V(1.0, 2.6, 15.6), p1: V(0.7, 6.0, 14.4), t0: V(0, 2.4, -1.0), fov: 64, w: true },
  e: { p0: V(-0.9, 1.1, 3.6), p1: V(-1.15, 1.05, 3.2), t0: V(-6.4, 3.4, -2.6), fov: 40 },
  eP: { p0: V(-1.3, 1.1, 4.6), p1: V(-1.5, 1.05, 4.2), t0: V(-6.0, 3.8, -2.6), fov: 60 },
  f1: { p0: V(0, 0, 0), fov: 44, w: true },
  f1P: { p0: V(0, 0, 0), fov: 62, w: true },
  f2: { p0: V(0, 0, 0), fov: 42, w: true },
  f2P: { p0: V(0, 0, 0), fov: 58, w: true },
  g: { p0: V(0.0, 1.05, 5.4), t0: V(0, 1.0, 1.0), fov: 38 },
  gP: { p0: V(0.0, 1.1, 6.2), t0: V(0, 1.2, 1.0), fov: 58 },
};
/**
 * D "(Ding ding!)": low along the top of the riding tote board, past the near (left) DING lamp to the bell its striker
 * rings twice, the far lamp beyond. Offsets from the bell in the board's frame (m: along it toward the far lamp, up,
 * out toward the house), at the cut and at the end (one slow eased drift in), the aim (the same frame), the lens and
 * the focus on the bell. (Was square on the whole board from 5 m: empty rows with the lamps cropped off the top.)
 * 16:9 sits 1.5 m out so the logo's far sputnik ball stays hidden behind the bell's dome (at 1.0 it peeked over the
 * dome's left shoulder like an ear), the aim a little high so "Ding ding!" clears the bell's knob.
 */
const D_CAM = {
  l: { p0: new THREE.Vector3(-3.0, -0.34, 1.5), p1: new THREE.Vector3(-2.85, -0.32, 1.45), aim: new THREE.Vector3(-0.32, 0.03, 0), fov: 30, ap: 0.018 },
  p: { p0: new THREE.Vector3(-3.4, -0.5, 0.95), p1: new THREE.Vector3(-3.25, -0.47, 0.9), aim: new THREE.Vector3(-0.45, 0.06, 0), fov: 46, ap: 0.016 },
};

type Shot = 'a' | 'b' | 'c' | 'd' | 'e' | 'f1' | 'f2' | 'g';

let S: EStage;
let T: FinalTimes;
let lift: FinalLift;
let shaft: FinalShaft;

/** the deck's rise (m) at t */
export function riseAt(t: number) {
  const u = seg(t, T.could1 + RISE.start, T.whyHeld);
  // the rams take the weight: a small drop and rebound as it starts
  return RISE.max * Math.pow(u, RISE.power) + joltAt(t);
}
/** the rams taking the weight: a small drop and rebound as the rise starts (m) */
function joltAt(t: number) {
  const a = t - (T.could1 + RISE.start);
  return a > 0 ? -RISE.jolt * Math.exp(-a / 0.12) * Math.sin(a * 26) : 0;
}

/** A's camera follows the rise without the rams' jolt (the set bounces inside a still frame, A_AIM_JOLT), and eases onto it
 *  over A_EASE s: the rise itself leaves rest at speed, a one-frame kink in the picture if the lens took it whole */
function aRise(t: number) {
  return Math.max(0, riseAt(t) - joltAt(t)) * smooth(seg(t, T.could1 + RISE.start, T.could1 + RISE.start + A_EASE));
}

function starts(): [Shot, number][] {
  return [
    ['a', -Infinity],
    ['b', T.doThat - LEAD.b],
    ['c', T.could2 - LEAD.c],
    ['d', T.ding - LEAD.d],
    ['e', T.if - LEAD.e],
    ['f1', T.couldIt - LEAD.f1],
    ['f2', T.wouldIt - LEAD.f2],
    ['g', T.dont - LEAD.g],
  ];
}
function shotAt(t: number): { s: Shot; a: number; b: number } {
  const L = starts();
  let i = 0;
  for (let k = 0; k < L.length; k++) if (t >= L[k][1]) i = k;
  const a = i === 0 ? T.t0 : L[i][1];
  const b = i + 1 < L.length ? L[i + 1][1] : T.t1;
  return { s: L[i][0], a, b };
}

/** G's pacing (G_PACE): the share of the way from the start to the end for minJerk progress m */
function gPace(c: Cam, end: THREE.Vector3, m: number) {
  const r = end.distanceTo(end === G_END.posP ? G_END.lookP : G_END.look) / c.p0.distanceTo(c.t0!);
  const geo = r > 1.01 ? (Math.pow(r, m) - 1) / (r - 1) : m;
  return lerp(m, geo, G_PACE.log);
}

/** the camera's world position for sub-frame time t (needs the stage posed for the rise); the SHOT is chosen by the
 *  frame's time ft, so a cut never blends two shots inside one frame's shutter */
function camPos(ctx: SectionCtx, t: number, ft: number) {
  const P = ctx.cin.portrait;
  const { s, a, b } = shotAt(ft);
  const u = seg(t, a, b);
  const e = easeInOutCubic(u);
  const c = CAM[P ? `${s}P` : s];
  if (s === 'd') return { s, u, e, c, pos: new THREE.Vector3() };
  let pos = c.p1 ? new THREE.Vector3().lerpVectors(c.p0, c.p1, e) : c.p0.clone();
  if (!c.w) pos = S.world(pos);
  if (s === 'a') pos.y += aRise(t) * A_RIDE;
  if (s === 'c') {
    // the crane climbs with the set, a little slower
    const r0 = riseAt(a);
    pos.y = r0 + (riseAt(t) - r0) * C_RIDE.ride + (P ? C_RIDE.upP : C_RIDE.up);
  }
  if (s === 'f1') {
    // hangs still in the shaft's mouth at the deck's height at the cut + `above`
    const r0 = riseAt(a);
    pos.set(P ? F1_HANG.xP : F1_HANG.x, r0 + (riseAt(t) - r0) * F1_HANG.ride + (P ? F1_HANG.aboveP : F1_HANG.above), P ? F1_HANG.zP : F1_HANG.z);
  }
  if (s === 'f2') {
    // climbs at `ride` × the set's rise from the cut, so the set drifts up through the frame
    const r0 = riseAt(a);
    pos.set(P ? F2_WIDE.xP : F2_WIDE.x, r0 + (riseAt(t) - r0) * F2_WIDE.ride + (P ? F2_WIDE.upP : F2_WIDE.up), P ? F2_WIDE.zP : F2_WIDE.z);
  }
  let k = 0;
  if (s === 'e') {
    // the held "try": a cut back into the house, the set climbing past (polish pass: the drop back from the board into the
    // house in 1.2 s ran at 60 px/frame; now a cut, and the camera only turns up after the climbing set)
    if (ft >= T.try + E_CLIMB.lag) {
      k = 1;
      const r0 = riseAt(T.try + E_CLIMB.lag);
      pos.copy(P ? E_CLIMB.posP : E_CLIMB.pos);
      pos.y = r0 + (riseAt(t) - r0) * E_CLIMB.ride + (P ? E_CLIMB.upP : E_CLIMB.up);
    }
  }
  if (s === 'g') {
    // the crane back: from riding the rail to the house, the set left climbing above
    const end = P ? G_END.posP : G_END.pos;
    // (minJerk: its peak speed is 0.6 of easeInOutCubic's; the crane back ran at 89 px/frame, polish pass; paced in
    // log-distance, G_PACE, round 3)
    pos = pos.lerp(end, gPace(c, end, minJerk(seg(t, a, b))));
  }
  return { s, u, e, c, pos, k };
}

function shoot(ctx: SectionCtx, t: number, p: ReturnType<typeof camPos>, kick: number) {
  const P = ctx.cin.portrait;
  const { s, u, e, c } = p;
  let pos = p.pos.clone();
  let tgt: THREE.Vector3;
  let fov = c?.fov ?? 36;
  let focus: number | undefined;
  let aperture = 0.02;
  if (s === 'a') {
    // (the aim stays on the rail as the set lifts, without the jolt: A_AIM_JOLT)
    tgt = c.t0!.clone().add(new THREE.Vector3(0, aRise(t) + A_AIM_JOLT * joltAt(t), 0));
    focus = pos.distanceTo(S.row.anchor(2));
    aperture = 0.025;
  } else if (s === 'b') {
    tgt = S.world(new THREE.Vector3().lerpVectors(c.t0!, c.t1!, u));
  } else if (s === 'c') {
    tgt = S.world(c.t0!);
    aperture = 0.006;
  } else if (s === 'd') {
    // the board's frame (it rides with the set): along its face toward the far lamp, up, out of its face
    const D = P ? D_CAM.p : D_CAM.l;
    const bell = S.studio.anchor('bell');
    const along = S.studio.anchor('dingR').sub(S.studio.anchor('dingL')).setY(0).normalize();
    const out = new THREE.Vector3(0, 1, 0).cross(along).negate();
    const at = (o: THREE.Vector3) => bell.clone().addScaledVector(along, o.x).add(new THREE.Vector3(0, o.y, 0)).addScaledVector(out, o.z);
    pos = at(new THREE.Vector3().lerpVectors(D.p0, D.p1, minJerk(u)));
    tgt = at(D.aim);
    fov = D.fov;
    focus = pos.distanceTo(bell);
    aperture = D.ap;
  } else if (s === 'e') {
    const k = p.k;
    const board = S.world(c.t0!);
    tgt = board.lerp(S.world(P ? E_CLIMB.lookP : E_CLIMB.look), k);
    focus = k < 0.5 ? pos.distanceTo(S.studio.anchor('board')) : pos.distanceTo(S.row.anchor(2));
    fov = lerp(c.fov, P ? E_CLIMB.fovP : E_CLIMB.fov, k);
    aperture = lerp(0.012, 0.006, k);
  } else if (s === 'f1') {
    // the YES sign sails up and away; the aim follows it a little behind
    tgt = S.studio.anchor('yes').add(new THREE.Vector3(-0.6, -1.2, 0));
    focus = pos.distanceTo(S.studio.anchor('yes'));
    aperture = 0.03;
  } else if (s === 'f2') {
    tgt = S.world(P ? F2_WIDE.lookP : F2_WIDE.look);
    focus = pos.distanceTo(S.studio.anchor('would'));
    aperture = 0.008;
  } else {
    // G: from the rail and the hostess up to the whole set riding the tower (the aim and the lens on the crane's pace)
    const near = S.world(c.t0!);
    const w = gPace(c, P ? G_END.posP : G_END.pos, minJerk(u));
    tgt = near.lerp(P ? G_END.lookP : G_END.look, w);
    fov = lerp(c.fov, P ? G_END.fovP : G_END.fov, w);
    aperture = lerp(0.02, 0.004, w);
  }
  pos.add(slamDip(kick));
  ctx.cin.shot(pos, tgt, { fov, aperture, focus });
}

const section: CinemaSection = {
  async setup(ctx) {
    S = await EStage.create(ctx, { lines: 'final' });
    ctx.group.add(S.group);
    T = finalTimes(ctx);
    chorusProgram(S.studio.board, T);
    lift = new FinalLift(S.studio.env);
    S.studio.house.add(lift.group);
    S.studio.stage.add(lift.deck);
    shaft = new FinalShaft();
    S.studio.house.add(shaft.group);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const rise = riseAt(t);
    const c = chorusState(T, t);
    const hostessArms = (u: number) => armsAt(u, [
      [T.t0 - 1, 'mic'],
      [T.couldIt, 'present'],
      [T.dont, 'mic'],
    ]);
    const wink = smooth(seg(t, T.why - 0.12 + WINK.lag, T.why + WINK.lag)) * (1 - smooth(seg(t, T.why + WINK.lag + WINK.hold, T.why + WINK.lag + WINK.hold + 0.2)));
    // the skeptic gives up: on "(Yes!)" he shrugs, palms up
    const shrug = smooth(seg(t, T.yes - 0.25, T.yes + 0.1)) * (1 - smooth(seg(t, T.dont, T.dont + 0.6)));
    S.studio.stage.position.y = rise;
    // the crane climbs past the house's lighting bridge in C: its lanterns would cross the logo
    S.studio.showBridge(shotAt(sub.frameT).s !== 'c');
    const p = camPos(ctx, t, sub.frameT);
    const r = S.pose(t, sub.frameT, {
      rise,
      hostess: { arms: hostessArms, look: p.pos, lookAmt: 0.6, wink, smile: 0.5 + 0.4 * wink },
      skeptic: { arms: shrug > 0.01 ? { shrug, crossArms: 1 - shrug } : 'crossArms', brow: 0.4 * shrug, look: p.pos },
    });
    const level = lerp(SHAFT_LEVEL.from, SHAFT_LEVEL.to, smooth(seg(t, T.could1, T.could2)));
    lift.update(rise, ctx.clock.map.timeToBeat(t), level);
    shaft.update(ctx.clock.map.timeToBeat(t), level);
    // (round 3: only a plaque's slam dips the camera; the chorus cues and the rams' jolt kick nothing: cam-kick.ts)
    shoot(ctx, t, p, r.kick);
    // the three TV cameras tilt up after the rising set, tallies red
    const cams = STUDIO.slots.cams.map((k, i) => {
      const pos = i === 1 ? TV_CAM2 : k.pos;
      const aim = S.world(new THREE.Vector3(0, 2.2, 0.5));
      const d = Math.hypot(aim.x - pos.x, aim.z - pos.z);
      return { pos, yaw: Math.atan2(-(aim.x - pos.x), -(aim.z - pos.z)), tilt: -Math.atan2(aim.y - (pos.y + 1.7), d), tally: i === 1 ? 1 : 0.6 };
    });
    S.light(t, { ...c, rise, chase: 1, bulbs: 1.15, tower: 1, haze: 1.1, signs: { ...c.signs, ceiling: 1 }, cams });
    gradeStudio(cin, { bloom: 0.46 });
    cin.grade.flash = 0.1 * c.cue.yes;
  },
  // riding shots open the shutter wide, so the shaft's bulbs streak down past the set (the rise made visible)
  shutter: (ctx, t) => (RIDE_SHUTTER.shots.includes(shotAt(t).s) ? RIDE_SHUTTER.open : SHUTTER),
  // the climb-away on the held "try" and the crane back are fast moves: more samples so they blur, not step
  samples: (ctx, t) => { const s = shotAt(t).s; return s === 'e' || s === 'g' || s === 'b' || s === 'd' ? 12 : 8; },
  lyrics(ctx, t): LyricLook {
    const { s } = shotAt(t);
    // G: the words sit between the climbing set and the far sign, so neither is covered
    // engraved type and read-along type never overlap: the words go high whenever the plaques or a board sit low
    const { a, b } = shotAt(t);
    const u = seg(t, a, b);
    // (the read-along moves with E's cut back into the house, never mid-shot)
    const rocket = t >= T.try + E_CLIMB.lag ? 1 : 0;
    const place: LyricLook['place'] =
      s === 'g' ? (ctx.cin.portrait ? (u < 0.15 ? 0.36 : 'low') : u > 0.35 ? 0.4 : 'high') : s === 'e' ? (rocket > 0.5 ? 'low' : 'high') : s === 'f2' || s === 'a' || s === 'c' ? 'low' : 'high';
    if (s === 'g' && !ctx.cin.portrait && G_ASIDE.on) {
      // the aside rides the curtain over her head (G_ASIDE); the camera and the stage are posed for this frame
      const q = ctx.cin.project(S.hostess.anchor('top').add(new THREE.Vector3(0, G_ASIDE.up, 0)));
      const fy = Math.min(G_ASIDE.max, Math.max(G_ASIDE.min, q.y / ctx.cin.H));
      return { ...CHORUS, place: fy, x: Math.min(0.8, Math.max(0.2, q.x / ctx.cin.W)), pulse: ctx.clock.audio.kickP(t) };
    }
    if (s === 'e' && rocket < 0.5 && E_LEAD.on) return { ...CHORUS, place, x: E_LEAD.x, echoWholeByFirst: true, wholeByFirst: true, pulse: ctx.clock.audio.kickP(t) };
    // (F1: the "(Yes!)" echo sits right over the flaring sign: the small cream italic was lost in its glare, so it's set larger, in gold)
    if (s === 'f1') return { ...CHORUS, voices: { ...CHORUS.voices, backing: { theme: 'gold', scale: F1_ECHO } }, place, pulse: ctx.clock.audio.kickP(t) };
    return { ...CHORUS, place, echoWholeByFirst: true, ...(FINAL_WHOLE.on && FINAL_WHOLE.shots.includes(s) ? { wholeByFirst: true } : {}), pulse: ctx.clock.audio.kickP(t) };
  },
};
export default section;
