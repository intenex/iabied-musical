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

/**
 * THE NIGHT BEHIND AND UNDER THE HOOKS' LADDER (sweep 10, round 6b; critic 4's "the lower quarter of the phone frame
 * is black"). A hook's lens stands about 5 m over the roof and looks up a little, so the foot of a 9:16 frame lies
 * under the horizon, past the foot platform: open air, and the city beyond it. The hooks drew neither: the far blocks
 * were unlit boxes (the intro's skyline switched off at the cut into hook 1), and the lit boards had no glow in the
 * wet air behind them (surfaces had it, the open sky did not). Two things of the night's own, per aspect (`p` = 9:16,
 * `w` = 16:9):
 *   skyline  ld-night `skyline` 0..1: the far blocks' windows lit in rows under the horizon, their roofs' tanks and
 *            masts, the slow red beacons: the city the intro shows, now under the hooks too
 *   air      ld-night `air`: the boards' and rungs' glow in the rain behind them, a soft skirt of their own colour
 *            that dies away with distance and stands the far blocks in silhouette (the bridge's ring uses 7)
 * `&hookfar=0` = the hooks as they were. QA: `&hookair=<n>` and `&hooksky=<0..1>` try a value without an edit.
 */
export const HOOK_FAR = { skyline: { p: 1, w: 1 }, air: { p: 16, w: 0 } };
const hookFarQ = (key: string) => {
  const sp = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const q = sp ? sp.get(key) : null;
  const v = q === null ? NaN : Number(q);
  return { off: !!sp && sp.get('hookfar') === '0', v };
};
/** the hooks' `air` and `skyline` for night.update at this aspect */
export function hookFar(portrait: boolean): { air: number; skyline: number } {
  const a = hookFarQ('hookair'), k = hookFarQ('hooksky');
  const base = a.off ? { air: 0, skyline: 0 } : { air: portrait ? HOOK_FAR.air.p : HOOK_FAR.air.w, skyline: portrait ? HOOK_FAR.skyline.p : HOOK_FAR.skyline.w };
  return { air: isFinite(a.v) ? Math.max(0, a.v) : base.air, skyline: isFinite(k.v) ? Math.min(1, Math.max(0, k.v)) : base.skyline };
}

/**
 * THE FOOT OF THE HOOKS' LADDER ON A PHONE (sweep 10, round 7; 9:16 only, 16:9 does not take it). The phone cameras
 * stood about 5 m over the roof, centred on the PAYOUT column and looked up, so the foot of the tall frame held the
 * dark under the foot platform and nothing else (the roof in front of the tower was under the frame, the bracing
 * unlit): the lower fifth to third of every frontal shot was black. The camera pass, shot by shot (the numbers are
 * at the top of hook1.ts › FOOT_P and hook2.ts › FOOT_P):
 *   the foot in frame   the shots that open each hook stand back and lower, centred on the ladder, so the foot
 *                       platform, the company's sign under it (the intro's sign, on the tower's `footFrame`) and
 *                       the wet roof in front of the tower stand whole in the frame, with both columns of plates
 *   the foot left out   the shots on the PAYOUT column climb away from it: the lens higher, the frame's lower edge
 *                       on the foot platform, the dark rungs going up into the cloud above
 * The sign is lit only in the shots that hold it (`sign`: its light on the night, ld-signs CompanySign `light`).
 * `&hookfoot=0` = the phone cameras as they were, and no sign.
 */
export const HOOK_FOOT = { sign: 1 };
/** is the foot pass on for this aspect (9:16 only; `&hookfoot=0` switches it off) */
export function hookFoot(portrait: boolean): boolean {
  return portrait && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('hookfoot') === '0');
}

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
