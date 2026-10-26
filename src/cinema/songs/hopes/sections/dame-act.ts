import { follow } from '../../../kit/motion.ts';
import type { DamePose } from '../../../heroes/hc-office.ts';
import { type Talk, jawAt, accentAt, phraseAt, askAt, talkingAt } from './speech.ts';

/**
 * THE DEBUNKER'S SHADOW, PERFORMED (the polish pass, mv-07). Her cut-out (heroes/hc-office.ts
 * DameCutout) is a shadow puppet: a card figure on a slide, the head on a brad, a jaw on a thread,
 * an arm on a rod. This turns her lines (speech.ts) and her slide along the wall into a pose:
 *   - the jaw works on each syllable (never a full flap on fast ones);
 *   - the head dips into each stressed word (eased in a beat ahead of it, so it never twitches on the
 *     word's first frame: speech.ts accent()) and settles, lifts a touch for the breath before a line,
 *     and lifts on a question;
 *   - pushed along her slide, the card leans back as it starts and rocks forward past upright when
 *     it stops, then settles; the plumes trail the head and the slide;
 *   - with the arm up (the MC's gesture), each stressed word gives it a small lift and the gloved
 *     hand a flourish that trails.
 * Pure functions of t. Used by intro.ts (A2), final.ts (A) and coda.ts (H).
 */

/** how much each move shows (DamePose units: nod × 0.2 rad, lean × 0.1 rad at the head and body) */
export const DAME_ACT = {
  /** the jaw's share of its full opening */
  jaw: 0.9,
  /** the head's dip into a stressed word (nod units), the breath's lift, a question's lift (round 3: dip 0.42 ->
   *  0.3 with speech.ts accent(): calm, ~14 mrad a frame at most) */
  dip: 0.3,
  breath: 0.14,
  ask: 0.4,
  /** the body follows a stressed word a little (lean units) */
  lean: 0.1,
  /** the slide: rad of lean per metre the card's top lags its foot, the spring, the largest lean (rad) */
  slideGain: 0.55,
  slideFreq: 1.3,
  slideZeta: 0.42,
  slideMax: 0.13,
  /** the plumes trail the head's tilt (× the lag) and the slide (rad per m) */
  plumeHead: 2.2,
  plumeSlide: 0.5,
  /** with the arm up: each stressed word lifts it (arm units) and turns the hand (rad) */
  armLift: 0.05,
  wrist: 0.32,
};

export interface DameActOpts {
  /** her lines (one Talk; merge() several) */
  talk: Talk;
  /** her pose underneath (the section's own blend of DAME_POSES) */
  base: (t: number) => DamePose;
  /** her wall x over time (her slide), if she moves */
  x?: (t: number) => number;
  /** 0..1 how much she performs (fade it in and out with her light) */
  amount?: number;
}

export function dameAct(t: number, o: DameActOpts): DamePose {
  const A = DAME_ACT;
  const k = o.amount ?? 1;
  const talk = o.talk;
  const nodAt = (s: number) => k * (-A.dip * accentAt(s, talk) + A.breath * phraseAt(s, talk) + A.ask * askAt(s, talk));
  const leanTalk = (s: number) => k * -A.lean * accentAt(s, talk) * talkingAt(s, talk);
  // the slide: the card's top lags its foot (a spring), so it leans back as she sets off and rocks
  // forward past upright when she stops
  let slideLag = 0;
  if (o.x) {
    const x = o.x;
    slideLag = follow(t, x, { freq: A.slideFreq, zeta: A.slideZeta, window: 2.4, hz: 240 }) - x(t);
  }
  const slideLean = Math.max(-A.slideMax, Math.min(A.slideMax, -A.slideGain * slideLag));
  const b = o.base(t);
  const nod = b.nod + nodAt(t);
  const lean = b.lean + leanTalk(t) + slideLean / 0.1;
  // the plumes trail the head's tilt in the room (head + body)
  const tilt = (s: number) => nodAt(s) * 0.2 + leanTalk(s) * 0.1;
  const lagHead = follow(t, tilt, { freq: 2.0, zeta: 0.32, window: 1.6, hz: 240 }) - tilt(t);
  const plumeLag = A.plumeHead * lagHead - A.plumeSlide * slideLag;
  // the arm (only once it's up): a lift on each stressed word, the hand's flourish trailing it
  const up = Math.max(0, Math.min(1, (b.arm - 0.4) / 0.5));
  const acc = (s: number) => accentAt(s, talk) * talkingAt(s, talk);
  const arm = b.arm + k * up * A.armLift * acc(t);
  const wristLag = follow(t, acc, { freq: 2.4, zeta: 0.35, window: 1.4, hz: 240 });
  const wrist = (b.wrist ?? 0) - k * up * A.wrist * wristLag;
  return { ...b, nod, lean, arm, wrist, jaw: k * A.jaw * jawAt(t, talk), plumeLag: (b.plumeLag ?? 0) + plumeLag };
}
