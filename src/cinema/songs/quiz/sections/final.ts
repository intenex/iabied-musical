import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, shake } from '../../../kit/anim.ts';
import { springKick } from '../../../kit/motion.ts';
import { CHORUS } from '../look.ts';
import { chorusProgram, chorusState } from '../../../heroes/qz-chorus.ts';
import { gradeStudio, STUDIO } from '../../../heroes/qz-studio.ts';
import { armsAt } from '../../../heroes/qz-puppets.ts';
import { EStage } from './ch2-stage.ts';
import { FinalLift } from './final-lift.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';

/**
 * FINAL · 152.0–170.9 · THE KEY CHANGE: THE SET RISES ON ITS FLOOR (builder E).
 * Storyboard: docs/storyboard-09.md › FINAL. The whole of Studio Nine rides up
 * on its five-plaque floor like an elevator stage (six telescoping rams push
 * it, final-lift.ts) into the fly tower that has no ceiling, while the chorus
 * plays through builder A's kit at full power: every bulb, the tower blazing,
 * all conditions ✓, YES white-hot. The book: what nature and people have
 * already done is the FLOOR of what a superintelligence could do; the only
 * ceiling is the laws of physics (the far-up sign, A's tower).
 *
 * Shots (keyed to the sung words in final-time.ts; each starts LEAD.x before its word):
 *   A  t0 → "(Do"         THE LIFT-OFF: low and square from the house: all five lit plaques across the rail, the
 *                         hostess beyond; on "Could" the deck jolts and starts to rise, the camera tilting after it
 *                                                    "Could a superintelligence do that?"
 *   B  → "Could"²         THE SCRIM: the singers punch, riding up, the tower's bulbs streaming past above them
 *                                                    "(Do that!)"
 *   C  → "(Ding"          THE ELEVATOR: wide from the house, the whole set climbing into the tower on its rams
 *                                                    "Could a superintelligence do that?"
 *   D  → "If"             THE DING (riding with the set)                          "(Ding ding!)"
 *   E  → "Could it?"      THE CONDITIONS, then on the held "try" the camera drops back into the house and the
 *                         whole lit set climbs the shaft past it, the far sign THE CEILING small above, never reached
 *                                                    "If the laws of physics let it, and it's smart enough to try"
 *   F1 → "Would"          THE YES SIGN white-hot                                  "Could it? (Yes!)"
 *   F2 → "(Don't"         THE PANEL flips: NOT TONIGHT'S QUESTION                 "Would it?"
 *   G  → end              THE CRANE BACK: from the rail out of the tower and down into the house, the widest shot
 *                         of the show: the set, tiny, rising up the endless tower over the audience
 *                                                    "(Don't ask why!)"
 * Words: the chorus kit's and SHARED.plaques (the row, A's ceiling sign). Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
/** each shot starts this long before its word (s) */
const LEAD = { b: 0.06, c: 0.1, d: 0.08, e: 0.05, f1: 0.08, f2: 0.06, g: 0.1 };
/**
 * THE RISE: the deck goes up RISE.max metres between "Could"¹ (+start) and the held "why"'s end, easing in
 * (power > 1 accelerates); a jolt as the rams take the weight. RISE.max stays low until builder A's tower
 * clears its battens above the rising set (requested); then ~44.
 */
const RISE = { max: 44, start: -0.05, power: 1.35, jolt: 0.11 };
/** E: the crane up on the held "try": metres above the riding camera at the top, and when it starts (s after "try") */
/**
 * E: on the held "try" the camera lets the set go: it drops back out of the tower into the house air and looks up
 * (ending a little below the deck's height) as the whole lit set climbs the shaft above it on its plaque floor (the rams below, the bulb strings streaming
 * down the walls), THE CEILING sign small and far above, never reached (builder D's br2 owns the shot that faces
 * it). It leaves `lag` s after "try" and settles `hold` s before the note lets go, at `pos` (world, relative to
 * nothing: the house), looking at the set's front lip (stage-local `look`), with this fov.
 */
const E_CLIMB = { lag: 0.1, hold: 0.25, pos: new THREE.Vector3(3.4, 16.6, 15.5), posP: new THREE.Vector3(2.8, 16.2, 17.5), look: new THREE.Vector3(0, 3.0, 1.2), fov: 42, fovP: 62 };
/** G: the crane back's end, far out in the house air (world): position, where it looks (the set and the far sign), fov */
const G_END = { pos: new THREE.Vector3(0.0, 30, 46), posP: new THREE.Vector3(0.0, 30, 52), look: new THREE.Vector3(0, 52, -3), fov: 44, fovP: 64 };
/** the hostess winks again on "why" (s after it, peak) and holds */
const WINK = { lag: 0.05, hold: 0.5 };
/** the shutter (fraction of a frame) */
const SHUTTER = 0.4;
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
  b: { p0: V(2.5, 0.85, 0.7), p1: V(2.7, 0.85, 0.5), t0: V(5.3, 2.6, -2.7), t1: V(5.3, 2.7, -2.7), fov: 38 },
  bP: { p0: V(2.7, 0.85, 1.3), p1: V(2.9, 0.85, 1.1), t0: V(5.3, 2.7, -2.7), t1: V(5.3, 2.8, -2.7), fov: 58 },
  c: { p0: V(1.2, 2.6, 13.8), p1: V(0.8, 5.8, 12.6), t0: V(0, 3.2, -1.0), fov: 42, w: true },
  cP: { p0: V(1.0, 2.6, 15.6), p1: V(0.7, 6.0, 14.4), t0: V(0, 3.6, -1.0), fov: 64, w: true },
  e: { p0: V(-1.2, 0.6, 5.9), t0: V(-4.6, 2.2, -1.6), fov: 36 },
  eP: { p0: V(-1.7, 0.65, 6.8), t0: V(-4.7, 2.4, -1.6), fov: 56 },
  f1: { p0: V(3.1, 3.7, 2.6), p1: V(3.25, 3.75, 2.3), t0: V(5.45, 5.6, -2.5), fov: 36 },
  f1P: { p0: V(3.4, 3.7, 3.4), p1: V(3.55, 3.75, 3.1), t0: V(5.45, 5.6, -2.5), fov: 52 },
  g: { p0: V(0.0, 1.05, 5.4), t0: V(0, 1.0, 1.0), fov: 38 },
  gP: { p0: V(0.0, 1.1, 6.2), t0: V(0, 1.2, 1.0), fov: 58 },
};
/** the tote board shots look square at it: distance from the anchor (m) at start and end, lift (m), side (m) */
const BOARD_CAM = {
  d: { d0: 5.6, d1: 5.0, lift: 0.1, side: 0.2 },
  dP: { d0: 8.4, d1: 7.8, lift: 0.1, side: 0.1 },
  f2: { d0: 4.0, d1: 3.6, lift: 0.35, side: -0.2 },
  f2P: { d0: 7.4, d1: 7.0, lift: 0.5, side: 0.0 },
};

type Shot = 'a' | 'b' | 'c' | 'd' | 'e' | 'f1' | 'f2' | 'g';

let S: EStage;
let T: FinalTimes;
let lift: FinalLift;

/** the deck's rise (m) at t */
export function riseAt(t: number) {
  const u = seg(t, T.could1 + RISE.start, T.whyHeld);
  const a = t - (T.could1 + RISE.start);
  // the rams take the weight: a small drop and rebound as it starts
  const jolt = a > 0 ? -RISE.jolt * Math.exp(-a / 0.12) * Math.sin(a * 26) : 0;
  return RISE.max * Math.pow(u, RISE.power) + jolt;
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

function boardCam(anchor: THREE.Vector3, o: { d0: number; d1: number; lift: number; side: number }, u: number) {
  const yaw = STUDIO.slots.board.yaw;
  const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  return anchor.clone().addScaledVector(n, lerp(o.d0, o.d1, easeInOutCubic(u))).addScaledVector(side, o.side).add(new THREE.Vector3(0, o.lift, 0));
}

/** the camera's world position for sub-frame time t (needs the stage posed for the rise); the SHOT is chosen by the
 *  frame's time ft, so a cut never blends two shots inside one frame's shutter */
function camPos(ctx: SectionCtx, t: number, ft: number) {
  const P = ctx.cin.portrait;
  const { s, a, b } = shotAt(ft);
  const u = seg(t, a, b);
  const e = easeInOutCubic(u);
  const c = CAM[P ? `${s}P` : s];
  if (s === 'd' || s === 'f2') return { s, u, e, c, pos: new THREE.Vector3() };
  let pos = c.p1 ? new THREE.Vector3().lerpVectors(c.p0, c.p1, e) : c.p0.clone();
  if (!c.w) pos = S.world(pos);
  if (s === 'e') {
    // the held "try": drop back into the house and let the set climb past
    const k = easeInOutCubic(seg(t, T.try + E_CLIMB.lag, T.tryHeld - E_CLIMB.hold));
    pos.lerp(P ? E_CLIMB.posP : E_CLIMB.pos, k);
  }
  if (s === 'g') {
    // the crane back: from riding the rail to the house, the set left climbing above
    const end = P ? G_END.posP : G_END.pos;
    pos = pos.lerp(end, easeInOutCubic(seg(t, a, b)));
  }
  return { s, u, e, c, pos };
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
    tgt = S.world(c.t0!);
    focus = pos.distanceTo(S.row.anchor(2));
    aperture = 0.025;
  } else if (s === 'b') {
    tgt = S.world(new THREE.Vector3().lerpVectors(c.t0!, c.t1!, u));
  } else if (s === 'c') {
    tgt = S.world(c.t0!);
    aperture = 0.006;
  } else if (s === 'd') {
    tgt = S.studio.anchor('board');
    pos = boardCam(tgt, P ? BOARD_CAM.dP : BOARD_CAM.d, u);
    fov = P ? 48 : 30;
  } else if (s === 'e') {
    const k = easeInOutCubic(seg(t, T.try + E_CLIMB.lag, T.tryHeld - E_CLIMB.hold));
    const board = S.world(c.t0!);
    tgt = board.lerp(S.world(E_CLIMB.look), smooth(seg(k, 0.0, 0.6)));
    focus = k < 0.5 ? pos.distanceTo(S.studio.anchor('row1')) : pos.distanceTo(S.row.anchor(2));
    fov = lerp(c.fov, P ? E_CLIMB.fovP : E_CLIMB.fov, k);
    aperture = lerp(0.012, 0.006, k);
  } else if (s === 'f1') {
    tgt = S.world(c.t0!);
  } else if (s === 'f2') {
    tgt = S.studio.anchor('would');
    pos = boardCam(tgt, P ? BOARD_CAM.f2P : BOARD_CAM.f2, u);
    fov = P ? 46 : 30;
  } else {
    // G: from the rail and the hostess up to the whole set riding the tower
    const near = S.world(c.t0!);
    tgt = near.lerp(G_END.look, smooth(seg(e, 0.05, 0.8)));
    fov = lerp(c.fov, P ? G_END.fovP : G_END.fov, e);
    aperture = lerp(0.02, 0.004, e);
  }
  pos.add(shake(t, 0.014 * kick, 5));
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
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const rise = riseAt(t);
    const c = chorusState(T, t);
    const hostessArms = armsAt(t, [
      [T.t0 - 1, 'mic'],
      [T.couldIt, 'present'],
      [T.dont, 'mic'],
    ]);
    const wink = smooth(seg(t, T.why - 0.12 + WINK.lag, T.why + WINK.lag)) * (1 - smooth(seg(t, T.why + WINK.lag + WINK.hold, T.why + WINK.lag + WINK.hold + 0.2)));
    // the skeptic gives up: on "(Yes!)" he shrugs, palms up
    const shrug = smooth(seg(t, T.yes - 0.25, T.yes + 0.1)) * (1 - smooth(seg(t, T.dont, T.dont + 0.6)));
    S.studio.stage.position.y = rise;
    const p = camPos(ctx, t, sub.frameT);
    const r = S.pose(t, sub.frameT, {
      rise,
      hostess: { arms: hostessArms, look: p.pos, lookAmt: 0.6, wink, smile: 0.5 + 0.4 * wink },
      skeptic: { arms: shrug > 0.01 ? { shrug, crossArms: 1 - shrug } : 'crossArms', brow: 0.4 * shrug, look: p.pos },
    });
    lift.update(rise);
    const kick = Math.max(c.cue.doThat, c.cue.ding, c.cue.yes, c.cue.would * 0.6, r.kick, springKick(t, T.could1, 7, 0.3) > 1 ? 0.5 : 0);
    shoot(ctx, t, p, kick);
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
  shutter: () => SHUTTER,
  // the climb-away on the held "try" and the crane back are fast moves: more samples so they blur, not step
  samples: (ctx, t) => { const s = shotAt(t).s; return s === 'e' || s === 'g' ? 12 : 8; },
  lyrics(ctx, t): LyricLook {
    const { s } = shotAt(t);
    // G: the words sit between the climbing set and the far sign, so neither is covered
    // engraved type and read-along type never overlap: the words go high whenever the plaques or a board sit low
    const { a, b } = shotAt(t);
    const u = seg(t, a, b);
    const rocket = seg(t, T.try + E_CLIMB.lag, T.tryHeld - E_CLIMB.hold);
    const place: LyricLook['place'] =
      s === 'g' ? (ctx.cin.portrait ? (u < 0.15 ? 0.36 : 'low') : u > 0.35 ? 0.4 : 'high') : s === 'e' ? (rocket > 0.5 ? 'low' : 'high') : s === 'f2' ? 'low' : s === 'a' ? 'low' : 'high';
    return { ...CHORUS, place, pulse: ctx.clock.audio.kickP(t) };
  },
};
export default section;
