import { boom, type LadderState } from '../../../heroes/ld-ladder.ts';
import type { HookTimes } from './b-time.ts';

/**
 * THE HOOK'S CHOREOGRAPHY (builder B; hook1, hook2, and E's hook3 if it wants it): which rung, plate and arrow
 * lights when, as pure functions of the hook's word times (b-time.ts). Tweak the leads here.
 *
 *   each "Climb"        a rung strikes (the stomp) and the climber steps up onto it
 *   each number         that rung's PAYOUT strikes ("fifty", "two-fifty", "trillion")
 *   the 4th "Climb"     rung 5's tube strikes; its PAYOUT stays dark in hook 1 (the book stops at rung 4)
 *   "Every rung pays…"  the ×5 arrows light one per word, climbing (into the dark plates above)
 *   "(boom)"            black on one frame; one `??` (the top lit rung's) sputters alone from KEEP_LAG after
 *                       the boom's last syllable; every tube re-strikes on "Nobody"
 */

/** the TOP RUNG? plate strikes this long after its rung */
export const TOP_LAG = 0.22;
/** the SMARTER AI tag strikes this long after its rung */
export const TAG_LAG = 0.12;
/** the `$` crest strikes this long after its PAYOUT */
export const DOLLAR_LAG = 0.35;
/** the lone `??` in the black starts sputtering this long after "(boom)" ends (≈ when the choir note settles) */
export const KEEP_LAG = 0.9;

export interface HookPlan {
  /** the climber's first rung (before the first "Climb") */
  from: number;
  /** PAYOUT strike times by rung (index 0 = rung 1); -1e9 = lit since before the hook; Infinity = dark */
  payout: number[];
  /** how many rungs the hook climbs on its "Climb"s (one per "Climb") */
  climbs?: number;
  /** more steps after the "Climb"s (hook 2's rung 6 on "where"): their times */
  extra?: number[];
}

/** the hero ladder's state at frame time ft (rungs, plates, tags, the ×5 chaser, the blackout) */
export function hookLadder(T: HookTimes, plan: HookPlan, ft: number, seed = 0): LadderState & { boom: number; keepAt: number } {
  const lit0 = plan.from;
  const steps = hookSteps(T, plan);
  const rungs: number[] = [];
  for (let i = 1; i <= lit0; i++) rungs.push(-1e9);
  for (const s of steps) rungs.push(s);
  const top = rungs.map((r) => (r < -1e8 ? r : r + TOP_LAG));
  const tags = rungs.map((r) => (r < -1e8 ? r : r + TAG_LAG));
  const dollars = plan.payout.map((p) => (Number.isFinite(p) && p > -1e8 ? p + DOLLAR_LAG : p));
  // the ×5 arrows: arrow k (plate k → k+1) lights on the k-th word of "Every rung pays five times more"
  const x5 = T.every.slice(0, 6);
  const B = boom(ft, T.boom, T.nobody2, seed);
  const keepAt = T.boomEnd + KEEP_LAG;
  return { rungs, reach: true, payout: plan.payout, top, tags, dollars, x5, boom: B, back: { tBoom: T.boom, tBack: T.nobody2, seed }, keep: ft >= keepAt ? rungs.length : -1, keepAt };
}

/** the climber's rung schedule: the "Climb" times (one step each) */
export function hookSteps(T: HookTimes, plan: HookPlan) {
  return [...T.climb.slice(0, plan.climbs ?? T.climb.length), ...(plan.extra ?? [])];
}
