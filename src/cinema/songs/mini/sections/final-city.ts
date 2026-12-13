import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { Clock } from '../../../../motion/video.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { drawTally, drawTapMarks, type Crowd, type CrowdTap, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { FINAL } from '../copy.ts';
import type { FinalTimes } from './final-time.ts';

/**
 * THE CITY GOES QUIET (builder E): the final chorus's payoff and the outro's
 * first shot are one continuous camera move over B's crowd of phones
 * (heroes/mn-chorus.ts), so final.ts (F2, F5) and outro.ts (O0) share it here:
 * the same camera path, the same window states, at the same song time, and the
 * section cut at the outro's bar (≈181.78) is invisible.
 *
 *   cityTaps(T)                      every lit window taps the chorus chip AT ONCE on "tools" (no ripple: a
 *                                    city-wide flash, the jitter only a breath)
 *   cityLit(T, t)                    windows lit: fewer than the earlier choruses (one in ten gone), then
 *                                    the city goes quiet after the tap (lights out in the crowd's fixed order)
 *   F2 / F5 below                    the two city shots' cameras (16:9 / 9:16), city coordinates (metres)
 *   f5Span(T)                        F5's camera move: from its cut (before "AIs") to just before the outro's
 *                                    first word (the outro's O0 carries it on)
 *   cityMarks / drawCityHud          the HUD in B's chorus style (mn-chorus drawTapMarks / drawTally): a ✓ coin
 *                                    over a few windows (one per building) as they flash, and the tally pill, now
 *                                    "You and 7,214,000,000 others chose this" (ch1 said 1,000, ch2 1,000,000)
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** share of windows lit in the final: one in ten fewer than ch1/ch2 (B lights 0.6 there; the book: ten percent dead) */
export const LIT = 0.54;
/** after the tap the lights go out over this window (s from the line's end; reaches QUIET_LIT) */
/** (sweep 10 round 9: the lights went all the way out, so the pill's count "You and 7,214,000,000 others chose this" sat
 *  over the darkest, flattest frame in the film; now a low level of windows stays lit under it, the last to go dark in the
 *  crowd's fixed order. `?mnquiet=0` = all out, as before) */
const QUIET_OLD = typeof location !== 'undefined' && location.search.includes('mnquiet=0');
export const QUIET = { from: 0.15, to: 2.9, lit: QUIET_OLD ? 0.0 : 0.08 };
/** the tap: a lead before "tools" (s), the ripple's speed (m/s; huge = at once), per-window jitter (s) */
export const TAP = { lead: -0.03, speed: 30000, jitter: 0.08 };
/** F2 ("I'm here for you, I'm here for you"): a slow drift along the rooftops, long lens; a → b over the shot */
export const F2 = {
  l: { a: V(-118, 64, 168), b: V(-96, 58, 160), ta: V(10, 30, -30), tb: V(24, 26, -36), fov: 24 },
  p: { a: V(-112, 66, 170), b: V(-92, 60, 162), ta: V(6, 32, -30), tb: V(18, 28, -36), fov: 40 },
};
/**
 * F5 → O0 ("Everybody knows that AIs are just tools" → the outro's first spoken word): high over the city
 * looking down into it, rising and pulling back slowly as the windows go out
 */
export const F5 = {
  l: { a: V(-70, 128, 112), b: V(-92, 176, 150), ta: V(8, 0, -14), tb: V(4, 0, -18), fov: 36 },
  p: { a: V(-66, 132, 116), b: V(-88, 182, 154), ta: V(6, 0, -14), tb: V(2, 0, -18), fov: 52 },
};

/** F5 cuts in this long before "AIs" (s); its camera move ends this long after the final's end (≈ the outro's O0 end) */
export const F5_LEAD = 0.1;
export const F5_TAIL = 1.7;
/** the tally: in this long after "tools" (s), its count rolls up over ROLL s; it leaves with the city shot */
export const TOAST = { in: 0.2, roll: 0.6 };
/** how many windows get a HUD ✓ */
export const MARKS = 7;

export function f5Span(T: FinalTimes): [number, number] {
  return [T.ais - F5_LEAD, T.end + F5_TAIL];
}

export function cityTaps(T: FinalTimes): CrowdTap[] {
  return [{ t0: T.tools + TAP.lead, speed: TAP.speed, jitter: TAP.jitter }];
}

export function cityLit(T: FinalTimes, t: number) {
  return lerp(LIT, QUIET.lit, smooth(seg(t, T.everyEnd + QUIET.from, T.everyEnd + QUIET.to)));
}

/** pose the F5 → O0 camera: from the final's F5 start (t0) to the outro's first word (t1) */
export function cityShotF5(cin: Cinema, crowd: Crowd, t: number, t0: number, t1: number) {
  const C = cin.portrait ? F5.p : F5.l;
  const u = easeInOutCubic(seg(t, t0, t1));
  const g = crowd.group;
  g.updateMatrixWorld(true);
  const pos = g.localToWorld(C.a.clone().lerp(C.b, u));
  const tgt = g.localToWorld(C.ta.clone().lerp(C.tb, u));
  cin.shot(pos, tgt, { fov: C.fov, aperture: 0 });
}

/** pose the F2 camera (t0 → t1 = the shot's span) */
export function cityShotF2(cin: Cinema, crowd: Crowd, t: number, t0: number, t1: number) {
  const C = cin.portrait ? F2.p : F2.l;
  const u = easeInOutCubic(seg(t, t0, t1));
  const g = crowd.group;
  g.updateMatrixWorld(true);
  const pos = g.localToWorld(C.a.clone().lerp(C.b, u));
  const tgt = g.localToWorld(C.ta.clone().lerp(C.tb, u));
  cin.shot(pos, tgt, { fov: C.fov, focus: pos.distanceTo(tgt), aperture: 0.15 });
}

/** the crowd's state for the final and the outro's first seconds */
export function cityUpdate(cin: Cinema, crowd: Crowd, clock: Clock, T: FinalTimes, t: number) {
  crowd.update(cin, {
    t,
    lit: cityLit(T, t),
    breath: clock.audio.kickP(t, 0.3) * 0.6,
    taps: cityTaps(T),
    fog: 0.0042,
  });
}

/** a few lit windows facing F5's camera, one per building, nearest the middle of the view first */
export function cityMarks(crowd: Crowd, T: FinalTimes, portrait: boolean): WindowRef[] {
  const C = portrait ? F5.p : F5.l;
  const g = crowd.group;
  g.updateMatrixWorld(true);
  const list = crowd.windows({ lit: cityLit(T, T.tools), facing: g.localToWorld(C.a.clone()), near: g.localToWorld(V(-4, 34, 2)), max: 400, minFloor: 3 });
  const seen = new Set<number>();
  const out: WindowRef[] = [];
  for (const r of list) {
    if (seen.has(r.b)) continue;
    seen.add(r.b);
    out.push(r);
    if (out.length >= MARKS) break;
  }
  return out;
}

/** the city's HUD while F5 / O0 is on screen (frame time t; the shot ends at tEnd) */
export function drawCityHud(cin: Cinema, crowd: Crowd, marks: WindowRef[], T: FinalTimes, t: number, tEnd: number) {
  drawTapMarks(cin, crowd, marks, cityTaps(T), t, { lit: cityLit(T, T.tools) });
  const k = smooth(seg(t, T.tools + TOAST.in, T.tools + TOAST.in + 0.3)) * (1 - smooth(seg(t, tEnd - 0.45, tEnd - 0.05)));
  if (k > 0) {
    const roll = smooth(seg(t, T.tools + TOAST.in, T.tools + TOAST.in + TOAST.roll));
    const n = Math.round(Number(FINAL.togetherN.replace(/,/g, '')) * roll);
    drawTally(cin, FINAL.together(n.toLocaleString('en-US')), k, { id: 'mini/final/tally' });
  }
}
