import { seg, smooth } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import type { PassBlock } from '../../../heroes/wd-view.ts';
import type { BarenStroke } from '../../../heroes/wd-print.ts';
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
 *   PASSES             the colour blocks, printed by the baren in time with the piano: it comes in lifted from off
 *                      the sheet on the beat after the seal, then each pass is ONE slow, eased stroke over where that
 *                      colour goes (the pigment arrives under the pad, spreads out from its track and soaks in), and
 *                      between strokes the pad lifts and carries to the next: the ground and hills; the factory, the
 *                      road folk and the poles; the sky's bokashi and clouds; the sun; the swallows. Then it leaves.
 *   SLIP_*             the slip: after No. 11, "you" have died
 *   SETTLE_*           the sheet fills the frame: View 1, finished, as v1 begins
 */

// ---------------------------------------------------------------- tweakables (seconds unless noted)
/** the sheet's scale on screen: on the bench at the start, during the passes, and finished */
export const SHEET = { start: 0.72, passes: 0.935, full: 1 };
/**
 * THE FIRST FIVE SECONDS (sweep 10, round 6). The sheet lay blank for two seconds, the wire was three hairlines by
 * 2.5 s, and the title strip that tells a stranger this is a series of prints came at 8.4 s: in 9:16 an empty page.
 * Now the sheet is in registration by 0.7 s, the wire starts on the piano's first note (0.76 s), the border and the
 * title strip print with it (the strip is whole by 2.4 s), the poles and the swallows follow on the next beats, and
 * the land's key lines draw slowly from 4.3 s to the spoken line. Nothing is added: the same parts, sooner.
 * `?wdintro=0` shows the old timing (FIRST.old).
 */
const FIRST_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdintro') === '0';
/** the sheet is laid down and slides into registration */
export const LAY = FIRST_OLD ? ([0.0, 1.3] as const) : ([0.0, 0.7] as const);
/** key-block parts: [start, end] (each start snaps to the nearest beat of the recording: 0.76, 1.65, 2.54, 3.43, 4.32 ...) */
export const KEY_T = FIRST_OLD
  ? ({ keyWire: [1.5, 4.4], keyPoles: [4.2, 5.6], keyBirds: [5.6, 7.6], keyLand: [7.2, 9.4] } as const)
  : ({ keyWire: [0.76, 3.66], keyPoles: [2.54, 3.94], keyBirds: [3.43, 5.43], keyLand: [4.32, 9.3] } as const);
/** the cartouche and margin print with the key block (the margin starts 0.6 s before the cartouche); the camera moves in from "one" to "ending" end */
export const CART_AT = FIRST_OLD ? ([8.4, 9.6] as const) : ([1.2, 2.4] as const);
/** the seal stamps this long after "prediction" ends */
export const SEAL_LAG = 0.05;
/** the baren comes in this long after the spoken line ends (snapped to the piano's beat; the seal stamps first) */
export const PASS_LEAD = 0.55;
/** the piano's beat (s): the passes are counted in beats from there (each snapped to the recording's own beat) */
const BEAT = 60 / 68;
/** the baren (the printer's rubbing pad): radius (design px, the sheet at scale 1) and how far its colour lags
 * behind it off its track (design px at 540 px from the stroke's line); l = 16:9, p = 9:16 */
export const BAREN = { l: { r: 112, lag: 240 }, p: { r: 100, lag: 170 } };
/** it comes in lifted from off the sheet over BAREN_IN beats, landing as the first stroke starts; after the last
 * stroke it lifts off the sheet over BAREN_OUT s. OFF = where it waits off the sheet (u, a sheet fraction) */
export const BAREN_IN = 1;
export const BAREN_OUT = 1.1;
const OFF = { l: 1.16, p: 1.22 };
/** the last TRANSFER beats of each pass: the pad lifts (LIFT) and carries to the next stroke's start, while the
 * colour off its track catches up (STROKE_TAIL of the pass value) */
export const TRANSFER = 0.6;
export const LIFT = 0.7;
export const STROKE_TAIL = 0.18;
/** the hand turns the pad a little as it rubs: radians, one cycle every TWIST_BEATS beats */
export const TWIST = 0.32;
const TWIST_BEATS = 2;
type Stroke = { a: readonly [number, number]; b: readonly [number, number] };
/** the passes in order: the blocks printed together, the beats the pass takes (its stroke, then the TRANSFER),
 * and its one stroke from a to b, laid over where that colour goes (sheet fractions: u right, v down) */
export const PASSES: { blocks: PassBlock[]; beats: number; stroke: { l: Stroke; p: Stroke } }[] = [
  // the ground, hills, sea and road: right to left across the fields
  { blocks: ['field', 'hills', 'sea', 'road'], beats: 3, stroke: { l: { a: [0.965, 0.72], b: [0.035, 0.72] }, p: { a: [0.965, 0.76], b: [0.035, 0.76] } } },
  // the factory, the road folk and the poles: back left to right along the horizon
  { blocks: ['factory', 'androids', 'poles'], beats: 3, stroke: { l: { a: [0.035, 0.52], b: [0.965, 0.52] }, p: { a: [0.035, 0.56], b: [0.965, 0.56] } } },
  // the sky's bokashi and the clouds: right to left across the sky
  { blocks: ['sky', 'clouds'], beats: 3, stroke: { l: { a: [0.965, 0.24], b: [0.035, 0.24] }, p: { a: [0.965, 0.27], b: [0.035, 0.27] } } },
  // the sun: a short stroke across its disc and halo
  { blocks: ['sun'], beats: 2, stroke: { l: { a: [0.19, 0.39], b: [0.4, 0.39] }, p: { a: [0.045, 0.458], b: [0.31, 0.458] } } },
  // the swallows: along the wire across the pair
  { blocks: ['birds'], beats: 2, stroke: { l: { a: [0.56, 0.445], b: [0.75, 0.445] }, p: { a: [0.46, 0.5], b: [0.76, 0.5] } } },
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
  /** the baren: where it is on the sheet (u, v: sheet fractions), its radius, how far it's lifted, its turn */
  baren: { u: number; v: number; r: number; lift: number; rot: number } | null;
  /** the stroke the pass in progress is rubbed along (for the shader: view.passes' third argument), or null */
  stroke: BarenStroke | null;
  /** 0..1 the border, publisher and edition (printed with the key block) */
  margin: number;
  cartouche: number;
  seal: number;
  slip: number;
  /** 0..1 everything finished */
  done: number;
}

/** the timeline's derived times: each pass's stroke [t0, t1] and its end (t0 of the next) */
export function introSchedule(T: IntroTimes) {
  // the baren comes in on the beat after the seal; every stroke starts on a beat of the piano
  const inT0 = T.snap(T.predictionEnd + PASS_LEAD);
  const passStart = T.snap(inT0 + BAREN_IN * BEAT);
  const passes: { t0: number; t1: number; end: number; blocks: PassBlock[] }[] = [];
  let t = passStart;
  for (const p of PASSES) {
    const end = T.snap(t + p.beats * BEAT);
    passes.push({ t0: t, t1: end - TRANSFER * BEAT, end, blocks: p.blocks });
    t = end;
  }
  return { inT0, passStart, passes, passEnd: t };
}

type UV = readonly [number, number];
const mix2 = (a: UV, b: UV, k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** where the baren is at t (sheet fractions), lifted how far, or null when it's off the sheet */
function barenPose(S: ReturnType<typeof introSchedule>, t: number, portrait: boolean) {
  const asp = portrait ? 'p' : 'l';
  const P = S.passes;
  const st = (i: number) => PASSES[i].stroke[asp];
  const last = P.length - 1;
  if (t < S.inT0 || t > P[last].t1 + BAREN_OUT) return null;
  let at: [number, number];
  let lift = 0;
  if (t < P[0].t0) {
    // comes in lifted from off the sheet and lands at the first stroke's start
    const k = seg(t, S.inT0, P[0].t0);
    const a = st(0).a;
    at = mix2([OFF[asp], a[1] + 0.03], a, minJerk(k));
    lift = LIFT * (1 - smooth(seg(k, 0.45, 1)));
  } else if (t > P[last].t1) {
    // lifts off after the last stroke and leaves the sheet
    const k = seg(t, P[last].t1, P[last].t1 + BAREN_OUT);
    const b = st(last).b;
    at = mix2(b, [OFF[asp], b[1] + 0.04], minJerk(k));
    lift = LIFT * smooth(seg(k, 0, 0.35));
  } else {
    let i = 0;
    while (i < last && t >= P[i].end) i++;
    if (t <= P[i].t1) at = mix2(st(i).a, st(i).b, minJerk(seg(t, P[i].t0, P[i].t1)));
    else {
      // between strokes: lifted and carried to the next one's start
      const k = seg(t, P[i].t1, P[i].end);
      at = mix2(st(i).b, st(i + 1).a, minJerk(k));
      lift = LIFT * Math.sin(Math.PI * k);
    }
  }
  const rot = TWIST * Math.sin((Math.PI * 2 * (t - S.inT0)) / (TWIST_BEATS * BEAT));
  return { u: at[0], v: at[1], r: BAREN[asp].r, lift, rot };
}

export function introState(T: IntroTimes, t: number, portrait = false): IntroState {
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
  // each pass: the stroke carries the pass value to 1 - STROKE_TAIL, the colour off its track catches up after
  let stroke: BarenStroke | null = null;
  S.passes.forEach((p, i) => {
    const u = t <= p.t1 ? (1 - STROKE_TAIL) * minJerk(seg(t, p.t0, p.t1)) : 1 - STROKE_TAIL + STROKE_TAIL * smooth(seg(t, p.t1, p.end));
    for (const b of p.blocks) {
      passes[b] = u;
      wet[b] = t < p.t0 ? 0 : 1 - smooth(seg(t, p.t1, p.t1 + SOAK));
    }
    if (t >= p.t0 && t < p.end) {
      const s = PASSES[i].stroke[portrait ? 'p' : 'l'];
      stroke = { ...s, ...BAREN[portrait ? 'p' : 'l'], tail: STROKE_TAIL };
    }
  });
  return {
    sheet,
    shift: [sx, sy],
    passes,
    wet,
    baren: barenPose(S, t, portrait),
    stroke,
    margin: seg(t, CART_AT[0] - 0.6, CART_AT[1]),
    cartouche: seg(t, CART_AT[0], CART_AT[1]),
    seal: seg(t, T.predictionEnd + SEAL_LAG, T.predictionEnd + SEAL_LAG + 0.18),
    slip: seg(t, T.v1First - SLIP_T[0], T.v1First - SLIP_T[0] + 0.5) * (1 - seg(t, T.v1First + SLIP_T[1], T.v1First + SLIP_T[1] + 0.6)),
    done: seg(t, S.passEnd, T.v1First),
  };
}
