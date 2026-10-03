import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import type { PassBlock } from '../../../heroes/wd-view.ts';
import type { IntroTimes } from './intro-time.ts';

/**
 * THE PRINT BEING PRINTED (builder A): the intro's timeline as a pure function of time, shared by intro.ts and
 * v1.ts (v1 takes the screen at 32.28 s, before the print has settled, so v1 finishes it from here
 * and the cut is invisible). Storyboard: docs/storyboard-12.md › INTRO.
 *
 *   0 → LAY            the blank washi sheet is laid on the bench, nudged against the kento (registration marks)
 *   KEY_*              the keyblock prints: the wire (drawn along its length), the poles, two birds, the rest
 *   CART_AT            the cartouche and the margin print with the key block
 *   "One way it could go. Only the ending is a prediction."  the camera moves in over the sheet (SHEET_*)
 *   "prediction" end   the red seal is stamped
 *   PASSES             each colour block printed as a baren pass (the pad rubs along barenAt(), the pigment
 *                      arrives under it, wet, then soaks in): the ground and hills, the factory and road folk,
 *                      the sky's bokashi and clouds, the sun, the birds
 *   SLIP_*             the slip: after No. 11, "you" have died; this is the world after
 *   SETTLE_*           the sheet fills the frame: View 1, finished, as v1 begins
 */

// ---------------------------------------------------------------- tweakables (seconds unless noted)
/** the sheet's scale on screen: on the bench at the start, during the passes, and finished */
export const SHEET = { start: 0.72, passes: 0.935, full: 1 };
/** the sheet is laid down and slides into registration */
export const LAY = [0.0, 1.3] as const;
/** key-block parts: [start, end] (each start snaps to the nearest beat of the recording) */
export const KEY_T = { keyWire: [1.5, 4.4], keyPoles: [4.2, 5.6], keyBirds: [5.6, 7.6], keyLand: [7.2, 9.4] } as const;
/** the cartouche and margin print with the key block; the camera moves in from "one" to "ending" end */
export const CART_AT = [8.4, 9.6] as const;
/** the seal stamps this long after "prediction" ends */
export const SEAL_LAG = 0.05;
/** colour passes start this long after the spoken line ends */
export const PASS_LEAD = 0.55;
/** the passes in order: blocks printed together, rub duration (s), and the pause after (lift, re-ink, lay); each
 * pass starts on the beat nearest to where the last one left off */
export const PASSES: { blocks: PassBlock[]; dur: number; gap: number }[] = [
  { blocks: ['field', 'hills', 'sea', 'road'], dur: 2.5, gap: 0.45 },
  { blocks: ['factory', 'androids', 'poles'], dur: 2.1, gap: 0.45 },
  { blocks: ['sky', 'clouds'], dur: 2.7, gap: 0.45 },
  { blocks: ['sun'], dur: 1.1, gap: 0.4 },
  { blocks: ['birds'], dur: 1.5, gap: 0.3 },
];
/** wet pigment soaks in over this long after a pass */
export const SOAK = 1.6;
/** the slip shows from this long before v1's first word, until this long after it */
export const SLIP_T = [4.6, 2.6] as const;
/** the sheet fills the frame over [v1First - a, v1First - b] */
export const SETTLE = [2.6, 0.4] as const;

export interface IntroState {
  /** sheet scale (1 = fills the frame) and a registration nudge (design units) */
  sheet: number;
  shift: [number, number];
  passes: Partial<Record<PassBlock, number>>;
  wet: Partial<Record<PassBlock, number>>;
  /** the baren: which pass (index), its progress 0..1, alpha (lifts on/off) */
  baren: { pass: number; u: number; alpha: number; lift: number } | null;
  /** 0..1 the border, publisher and edition (printed with the key block) */
  margin: number;
  cartouche: number;
  seal: number;
  slip: number;
  /** 0..1 everything finished */
  done: number;
}

/** the timeline's derived times */
export function introSchedule(T: IntroTimes) {
  // every pass starts on a beat of the piano
  const passStart = T.snap(T.predictionEnd + PASS_LEAD);
  const passes: { t0: number; t1: number; blocks: PassBlock[] }[] = [];
  let t = passStart;
  for (const p of PASSES) {
    passes.push({ t0: t, t1: t + p.dur, blocks: p.blocks });
    t = T.snap(t + p.dur + p.gap);
  }
  return { passStart, passes, passEnd: t };
}

export function introState(T: IntroTimes, t: number): IntroState {
  const S = introSchedule(T);
  // the camera moves in over the sheet: from the bench to the pass framing during the spoken line, then fills
  const inT = minJerk(seg(t, T.one - 0.4, T.endingEnd + 1.2));
  const fill = minJerk(seg(t, T.v1First - SETTLE[0], T.v1First - SETTLE[1]));
  const sheet = SHEET.start + (SHEET.passes - SHEET.start) * inT + (SHEET.full - SHEET.passes) * fill;
  // registration: the sheet slides in at the start and nudges against the kento at each pass
  const lay = seg(t, LAY[0], LAY[1]);
  let sx = (1 - minJerk(lay)) * -60;
  let sy = (1 - minJerk(lay)) * 26;
  const settle = Math.exp(-Math.max(0, t - LAY[1]) * 9) * Math.sin(Math.max(0, t - LAY[1]) * 30) * 3;
  sx += settle;
  for (const p of S.passes) {
    const d = t - (p.t0 - 0.28);
    if (d > 0 && d < 0.5) {
      const k = Math.exp(-d * 10) * Math.sin(d * 34);
      sx += k * 2.2;
      sy += k * 1.4;
    }
  }
  const passes: Partial<Record<PassBlock, number>> = {};
  const wet: Partial<Record<PassBlock, number>> = {};
  // the key block's parts start on the piano's beats
  for (const [k, [a, b]] of Object.entries(KEY_T) as [PassBlock, readonly [number, number]][]) {
    const a2 = T.snap(a);
    passes[k] = seg(t, a2, a2 + (b - a));
  }
  let bar: IntroState['baren'] = null;
  S.passes.forEach((p, i) => {
    const u = seg(t, p.t0, p.t1);
    for (const b of p.blocks) {
      passes[b] = u;
      wet[b] = t < p.t0 ? 0 : 1 - smooth(seg(t, p.t1, p.t1 + SOAK));
    }
    const on = seg(t, p.t0 - 0.3, p.t0) * (1 - seg(t, p.t1, p.t1 + 0.3));
    if (on > 0) bar = { pass: i, u, alpha: on, lift: 1 - on };
  });
  return {
    sheet,
    shift: [sx, sy],
    passes,
    wet,
    baren: bar,
    margin: seg(t, CART_AT[0] - 0.6, CART_AT[1]),
    cartouche: seg(t, CART_AT[0], CART_AT[1]),
    seal: seg(t, T.predictionEnd + SEAL_LAG, T.predictionEnd + SEAL_LAG + 0.18),
    slip: seg(t, T.v1First - SLIP_T[0], T.v1First - SLIP_T[0] + 0.5) * (1 - seg(t, T.v1First + SLIP_T[1], T.v1First + SLIP_T[1] + 0.6)),
    done: seg(t, S.passEnd, T.v1First),
  };
}
