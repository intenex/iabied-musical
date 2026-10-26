/** Authored seconds in the home story, independent of rendering and wall time. */
export type FamilyPerformanceFrame = {
  chapter: number;
  elapsed: number;
  settle: number;
  motion: boolean;
  stopRequested: boolean;
  requestElapsed: number;
};
export type FacePerformance = {
  head: [number, number, number];
  gaze: [number, number];
  smile: number;
  worry: number;
  aperture: number;
  lids: number;
  blink: number;
  /** Mandible opening; lip separation remains independently authored above. */
  jawOpen: number;
  /** Cheek and lower-orbit lift, independent of upper-lid attention. */
  cheekRaise: number;
  /** Closed-lip firmness, released before a spoken acknowledgement. */
  lipPress: number;
  /** [negative local X, positive local X]; signed lift, negative weighted down. */
  mouthCorners: [number, number];
  /** [negative local X, positive local X]; signed rise, negative knit/lowered. */
  browInner: [number, number];
  browOuter: [number, number];
};
/** Seated pelvis stays planted; these are additive waist and sternum hinges. */
export type BodyPerformance = {
  waist: [number, number, number];
  chest: [number, number, number];
};
type FaceKey = readonly [number, readonly [number, number, number], readonly [number, number], number, number, number, number];
type ExpressionKey = readonly [number, number, number, number, readonly [number, number], readonly [number, number], readonly [number, number]];
type BodyKey = readonly [number, readonly [number, number, number], readonly [number, number, number]];
const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));
const finite = (n: number, fallback = 0) => Number.isFinite(n) ? n : fallback;
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const between = (t: number, start: number, end: number) => ease((t - start) / (end - start));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// A finite whole-body phrase supports each look. The child begins folded over
// the drawing, unwinds after the eyes lead, then receives the parent's delayed
// incline. Degrees of lean are deliberately readable in the small wide shot.
const OPEN_PARENT_BODY: readonly BodyKey[] = [
  [0, [.065, .015, -.018], [.035, .025, -.025]],
  [2.30, [.065, .015, -.018], [.035, .025, -.025]],
  [3.02, [.025, .065, -.075], [.005, .075, -.065]],
  [3.35, [.035, .065, -.082], [.010, .075, -.068]],
  [3.90, [.025, .065, -.075], [.005, .075, -.065]],
];
const OPEN_CHILD_BODY: readonly BodyKey[] = [
  [0, [.155, -.025, -.030], [.145, -.040, -.040]],
  [1.98, [.155, -.025, -.030], [.145, -.040, -.040]],
  [2.86, [.018, -.090, .065], [-.008, -.110, .055]],
  [3.23, [.018, -.090, .065], [-.008, -.110, .055]],
  [3.70, [.027, -.090, .060], [.004, -.110, .050]],
];
const USEFUL_PARENT_BODY: readonly BodyKey[] = [
  [0, [.025, .065, -.075], [.005, .075, -.065]],
  [.27, [.025, .065, -.075], [.005, .075, -.065]],
  [.94, [.095, .015, -.045], [.055, .020, -.030]],
  [1.20, [.095, .015, -.045], [.055, .020, -.030]],
  [2.18, [.030, .110, -.055], [.008, .090, -.045]],
];
const USEFUL_CHILD_BODY: readonly BodyKey[] = [
  [0, [.027, -.090, .060], [.004, -.110, .050]],
  [.43, [.027, -.090, .060], [.004, -.110, .050]],
  [1.08, [.095, -.040, .025], [.055, -.065, .025]],
  [1.43, [.095, -.040, .025], [.055, -.065, .025]],
  [2.34, [.020, -.075, .065], [-.005, -.095, .045]],
];
const THREAT_PARENT_BODY: readonly BodyKey[] = [
  [0, [.030, .110, -.055], [.008, .090, -.045]],
  [.72, [.030, .110, -.055], [.008, .090, -.045]],
  [1.12, [-.018, .110, -.075], [-.025, .130, -.065]],
  [1.40, [-.018, .110, -.075], [-.025, .130, -.065]],
  // After checking the child, the adult makes the first offer and holds it.
  [1.96, [.015, .140, -.175], [.012, .165, -.110]],
  [2.92, [.025, .150, -.270], [.015, .180, -.160]],
  [3.52, [.025, .150, -.270], [.015, .180, -.160]],
  // The adult gives weight to the shelter before the child's later exhale.
  [4.22, [.052, .160, -.310], [.032, .200, -.190]],
  [4.78, [.045, .160, -.300], [.025, .200, -.180]],
  [7.35, [.045, .160, -.300], [.025, .200, -.180]],
  // The child looks up first. Only then does the adult give the shared rest
  // another small amount of weight; that rest survives the next chapter cut.
  [9.30, [.045, .160, -.310], [.025, .200, -.190]],
];
const THREAT_CHILD_BODY: readonly BodyKey[] = [
  [0, [.020, -.075, .065], [-.005, -.095, .045]],
  [.87, [.020, -.075, .065], [-.005, -.095, .045]],
  [1.34, [-.040, -.080, .110], [.070, -.145, .095]],
  // The child watches the offered hand while putting the pencil down. The
  // spine does not answer until the child has chosen to accept the invitation.
  [2.24, [-.040, -.080, .110], [.070, -.145, .095]],
  [2.72, [.018, -.110, .270], [.120, -.180, .140]],
  [3.25, [.058, -.130, .400], [.350, -.210, .200]],
  [3.70, [.058, -.130, .400], [.350, -.210, .200]],
  // Folding forward as well as inward seats the child in front of the adult's
  // shoulder instead of pushing the child's forehead into the adult's jaw.
  [4.30, [.085, -.140, .445], [.435, -.230, .255]],
  [4.78, [.075, -.140, .435], [.425, -.230, .245]],
  [7.35, [.075, -.140, .435], [.425, -.230, .245]],
  // The later rest folds forward enough to leave room for the real crown
  // beside the adult's cheek, while the authored world eye line stays put.
  [9.30, [.155, -.140, .460], [.435, -.230, .300]],
];
const STOP_PARENT_BODY: readonly BodyKey[] = [
  [0, [.045, .160, -.310], [.025, .200, -.190]],
  [.63, [.045, .160, -.310], [.025, .200, -.190]],
  // Weight follows the looking and reaching hand, while the seated hips stay.
  [1.93, [.145, .150, -.275], [.075, .180, -.160]],
  [2.45, [.130, .150, -.280], [.065, .180, -.160]],
];
const PROTECTED_CHILD_BODY: readonly BodyKey[] = [
  [0, [.155, -.140, .460], [.435, -.230, .300]],
  [1.05, [.155, -.140, .460], [.435, -.230, .300]],
  [1.76, [.165, -.140, .465], [.440, -.230, .305]],
];

function sampleBody(keys: readonly BodyKey[], time: number): BodyPerformance {
  let a = keys[0], b = a;
  for (let i = 1; i < keys.length; i++) { b = keys[i]; if (time < b[0]) break; a = b; }
  const t = b[0] === a[0] ? 0 : between(time, a[0], b[0]);
  return {
    waist: [mix(a[1][0], b[1][0], t), mix(a[1][1], b[1][1], t), mix(a[1][2], b[1][2], t)],
    chest: [mix(a[2][0], b[2][0], t), mix(a[2][1], b[2][1], t), mix(a[2][2], b[2][2], t)],
  };
}
function mixBody(a: BodyPerformance, b: BodyPerformance, t: number): BodyPerformance {
  return {
    waist: [mix(a.waist[0], b.waist[0], t), mix(a.waist[1], b.waist[1], t), mix(a.waist[2], b.waist[2], t)],
    chest: [mix(a.chest[0], b.chest[0], t), mix(a.chest[1], b.chest[1], t), mix(a.chest[2], b.chest[2], t)],
  };
}

// These are phrases with a beginning and a settled end. Eyes land in earlier
// keys than the corresponding head turn; there is no repeating idle head bob.
const OPEN_PARENT: readonly FaceKey[] = [
  [0, [.18, .33, -.055], [.014, -.009], .28, 0, 0, .93],
  [1.95, [.18, .33, -.055], [.014, -.009], .28, 0, 0, .93],
  // Recognition opens the eyes before the head follows; the answer is a
  // small spoken acknowledgement and a nod, then a quieter listening smile.
  [2.20, [.18, .33, -.055], [.018, .003], .44, 0, .025, 1.015],
  [2.90, [.075, .63, -.065], [.009, .001], .68, 0, .11, .95],
  [3.22, [.118, .63, -.065], [.009, .001], .78, 0, .17, .90],
  [3.65, [.075, .63, -.065], [.009, .001], .70, 0, .04, .93],
  [4.20, [.075, .63, -.065], [.009, .001], .66, 0, .025, .95],
];
const OPEN_CHILD: readonly FaceKey[] = [
  [0, [.17, -.10, .035], [-.006, -.010], .18, 0, .02, .86],
  [.68, [.17, -.10, .035], [-.006, -.010], .18, 0, .02, .86],
  // Delight belongs first to the finished mark. Only then does the child
  // seek the parent; an open invitation relaxes as the parent answers it.
  [1.30, [.17, -.10, .035], [-.006, -.010], .38, 0, .08, .90],
  [1.65, [.17, -.10, .035], [-.006, -.010], .38, 0, .08, .90],
  [1.88, [.17, -.10, .035], [-.018, .010], .48, 0, .10, 1.015],
  [2.55, [-.055, -.64, .065], [-.009, .006], .82, 0, .30, 1],
  [2.95, [-.055, -.64, .065], [-.009, .006], .76, 0, .18, .94],
  [3.32, [-.055, -.64, .065], [-.009, .006], .68, 0, .06, .92],
  [3.72, [-.055, -.64, .065], [-.009, .006], .72, 0, .14, .94],
  [3.98, [-.030, -.64, .065], [-.009, .006], .70, 0, .12, .94],
  [4.30, [-.055, -.64, .065], [-.009, .006], .66, 0, .11, .96],
];
const USEFUL_PARENT: readonly FaceKey[] = [
  [0, [.075, .63, -.065], [.009, .001], .66, 0, .025, .95],
  [.28, [.075, .63, -.065], [-.010, -.010], .52, 0, .02, .97],
  [.72, [.19, .45, -.045], [-.005, -.005], .32, 0, .035, .98],
  // Hopeful curiosity briefly parts the lips. It is less of a grin than the
  // personal exchange in the opening, with a listening pause before the nod.
  [1.00, [.19, .45, -.045], [.018, .006], .37, 0, .09, 1.055],
  [1.75, [.07, .70, -.04], [.018, -.002], .43, 0, .14, 1.02],
  [2.52, [.07, .70, -.04], [.018, -.002], .49, 0, .03, .96],
  [2.80, [.108, .70, -.04], [.018, -.002], .62, 0, .09, .94],
  [3.28, [.07, .70, -.04], [.018, -.002], .48, 0, .035, .98],
];
const USEFUL_CHILD: readonly FaceKey[] = [
  [0, [-.055, -.64, .065], [-.009, .006], .66, 0, .11, .96],
  [.45, [-.055, -.64, .065], [-.013, -.010], .46, 0, .04, .95],
  [.94, [.11, -.46, .045], [-.009, -.005], .31, 0, .04, .97],
  [1.22, [.11, -.46, .045], [-.018, .010], .40, 0, .12, 1.04],
  [1.95, [-.025, -.52, .055], [-.018, .004], .60, 0, .25, 1.025],
  [2.65, [-.025, -.52, .055], [-.018, .004], .55, 0, .12, .98],
  [3.55, [-.025, -.52, .055], [-.018, .004], .48, 0, .08, .96],
];
const THREAT_PARENT: readonly FaceKey[] = [
  [0, [.07, .70, -.04], [.018, -.002], .48, 0, .035, .98],
  [.32, [.07, .70, -.04], [.018, .008], .20, .24, .10, 1.035],
  [.95, [-.005, .78, -.025], [.010, .005], .02, .71, .08, 1.01],
  [1.13, [-.005, .78, -.025], [.010, .005], .02, .71, .015, .995],
  [1.38, [-.005, .78, -.025], [.018, -.010], .03, .76, 0, .97],
  // The adult's concern becomes an attentive offer before the child answers.
  // A little warmth may coexist with worry; the shared settle is still sober.
  [1.92, [.105, .83, -.120], [.009, -.003], .16, .69, .035, .94],
  [2.36, [.105, .83, -.120], [.009, -.003], .19, .67, .08, .94],
  [2.92, [.105, .83, -.120], [.009, -.003], .18, .65, .015, .94],
  // Head inclination is authored in world space: the chest's counter-turn
  // otherwise kept the face conspicuously upright over the approaching child.
  [3.52, [.120, .78, -.235], [.008, -.006], .14, .68, 0, .86],
  [4.22, [.145, .75, -.275], [.008, -.005], .18, .62, .015, .81],
  [4.78, [.130, .75, -.260], [.009, -.003], .16, .64, .005, .83],
  [7.35, [.130, .75, -.260], [.009, -.003], .16, .64, .005, .83],
  [9.30, [.130, .75, -.290], [.009, -.003], .16, .64, .005, .83],
];
const THREAT_CHILD: readonly FaceKey[] = [
  [0, [-.025, -.52, .055], [-.018, .004], .48, 0, .08, .96],
  [.51, [-.025, -.52, .055], [-.018, .010], .14, .38, .10, 1.045],
  [1.12, [-.075, -.46, .045], [-.014, .007], 0, .80, .03, .96],
  [1.55, [-.075, -.46, .045], [-.014, .007], 0, .80, 0, .94],
  [1.82, [-.075, -.46, .045], [-.018, .010], .015, .83, 0, .95],
  [2.24, [-.040, -.61, .100], [-.016, .006], .025, .79, 0, .92],
  [2.92, [.015, -.66, .240], [-.016, .006], .035, .77, 0, .93],
  [3.52, [.055, -.66, .360], [-.014, .003], .04, .76, 0, .88],
  [3.70, [.055, -.66, .360], [-.014, .003], .04, .76, 0, .88],
  [4.30, [.115, -.66, .440], [-.014, .002], .10, .65, 0, .82],
  [4.78, [.100, -.66, .410], [-.014, .003], .10, .68, 0, .84],
  [7.35, [.100, -.66, .410], [-.014, .003], .10, .68, 0, .84],
  [9.30, [.100, -.66, .440], [-.014, .003], .10, .68, 0, .84],
];
const STOP_PARENT: readonly FaceKey[] = [
  [0, [.130, .75, -.290], [.009, -.003], .16, .64, .005, .83],
  [.34, [.130, .75, -.290], [-.013, -.010], .08, .70, .025, .91],
  [1.07, [.23, .51, -.080], [-.008, -.008], .025, .73, .01, .88],
];
const STOP_CHILD: readonly FaceKey[] = [
  [0, [.100, -.66, .440], [-.014, .003], .10, .68, 0, .84],
  [.70, [.100, -.66, .440], [-.011, -.008], .02, .79, 0, .88],
  [1.25, [.130, -.66, .420], [-.011, -.006], .02, .79, 0, .88],
];
const RESPONSE_PARENT: readonly FaceKey[] = [
  [0, [.23, .51, -.080], [-.008, -.008], .025, .73, .01, .88],
  [.30, [.23, .51, -.080], [.018, .009], 0, .82, .055, 1.015],
  [.98, [.015, .78, -.080], [.012, .004], 0, .82, .08, .98],
  [1.64, [.015, .78, -.080], [.009, -.008], .065, .78, .035, .94],
  [2.36, [.130, .75, -.290], [.009, -.003], .13, .69, .03, .85],
  [2.66, [.155, .75, -.305], [.009, -.003], .17, .65, .06, .81],
  [3.13, [.130, .75, -.290], [.009, -.003], .15, .68, .005, .84],
];
const RESPONSE_CHILD: readonly FaceKey[] = [
  [0, [.130, -.66, .420], [-.011, -.006], .02, .79, 0, .88],
  [.99, [.130, -.66, .420], [-.018, .010], .02, .82, 0, .98],
  [1.64, [.100, -.66, .440], [-.014, .003], .02, .82, 0, .94],
  [3.64, [.100, -.66, .440], [-.014, .003], .09, .69, 0, .84],
];

// These are coordinated face shapes, not values inferred from smile/worry.
// [seconds, jaw, cheek, lip pressure, corners -X/+X, inner brow -X/+X, outer brow -X/+X]
// Small asymmetry belongs to a particular thought (curiosity or an offer),
// rather than a repeating twitch. Every phrase ends in a deliberately held pose.
const OPEN_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .005, .17, .10, [.15, .17], [-.02, -.02], [-.03, -.03]],
  [1.95, .005, .17, .10, [.15, .17], [-.02, -.02], [-.03, -.03]],
  [2.20, .015, .22, .07, [.25, .23], [.13, .17], [.22, .16]],
  [2.90, .13, .64, .02, [.66, .59], [.06, .08], [.08, .05]],
  [3.22, .19, .82, .01, [.78, .72], [.03, .05], [.02, .01]],
  [3.65, .025, .62, .10, [.61, .57], [.07, .10], [.06, .11]],
  [4.20, .025, .62, .10, [.58, .54], [.07, .10], [.06, .11]],
];
const OPEN_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, .02, .07, .30, [.08, .10], [-.08, -.08], [-.10, -.08]],
  [.68, .02, .07, .30, [.08, .10], [-.08, -.08], [-.10, -.08]],
  [1.30, .07, .38, .10, [.35, .40], [.02, .04], [.03, .05]],
  [1.65, .07, .38, .10, [.35, .40], [.02, .04], [.03, .05]],
  [1.88, .065, .32, .10, [.35, .33], [.21, .25], [.29, .33]],
  [2.55, .34, .80, .01, [.84, .78], [.10, .14], [.16, .18]],
  [2.95, .20, .76, .02, [.77, .73], [.06, .08], [.08, .12]],
  [3.32, .065, .64, .08, [.65, .61], [.04, .06], [.04, .07]],
  [3.72, .15, .70, .02, [.73, .67], [.07, .09], [.08, .10]],
  [4.30, .12, .62, .06, [.64, .60], [.08, .08], [.06, .08]],
];
const USEFUL_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .025, .62, .10, [.58, .54], [.07, .10], [.06, .11]],
  [.28, .02, .48, .10, [.46, .42], [.02, .04], [.03, .07]],
  [.72, .03, .20, .16, [.24, .20], [-.05, -.03], [-.06, -.01]],
  [1.00, .10, .24, .03, [.29, .25], [.12, .17], [.26, .44]],
  [1.75, .16, .32, .02, [.36, .32], [.11, .14], [.22, .36]],
  [2.52, .025, .39, .11, [.44, .39], [.05, .08], [.09, .17]],
  [2.80, .105, .50, .03, [.55, .49], [.05, .07], [.07, .11]],
  [3.28, .035, .34, .10, [.38, .34], [.04, .08], [.08, .15]],
];
const USEFUL_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, .12, .62, .06, [.64, .60], [.08, .08], [.06, .08]],
  [.45, .035, .38, .12, [.40, .35], [.01, .03], [.01, .05]],
  [.94, .025, .18, .16, [.22, .18], [-.08, -.06], [-.10, -.04]],
  [1.22, .14, .28, .025, [.35, .31], [.12, .17], [.42, .26]],
  [1.95, .28, .46, .01, [.55, .48], [.11, .14], [.35, .20]],
  [2.65, .12, .40, .06, [.46, .40], [.08, .12], [.24, .13]],
  [3.55, .07, .32, .12, [.36, .32], [.07, .11], [.18, .10]],
];
const THREAT_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .035, .34, .10, [.38, .34], [.04, .08], [.08, .15]],
  // The first intake releases the jaw before concern gathers at the brows.
  [.32, .125, .08, .025, [.04, .02], [.32, .36], [.28, .32]],
  [.95, .075, .015, .27, [-.20, -.17], [.76, .70], [-.28, -.23]],
  [1.13, .015, .01, .49, [-.23, -.20], [.78, .72], [-.30, -.25]],
  [1.38, 0, .015, .54, [-.25, -.20], [.82, .74], [-.32, -.26]],
  // Kindness softens the cheek and one corner; it never returns to a grin.
  [1.92, .035, .15, .17, [.07, .035], [.69, .63], [-.18, -.14]],
  [2.36, .095, .19, .045, [.11, .07], [.65, .59], [-.15, -.12]],
  [2.92, .015, .14, .29, [.055, .02], [.64, .59], [-.16, -.13]],
  [3.52, 0, .07, .43, [-.12, -.15], [.77, .69], [-.27, -.22]],
  [4.22, .008, .12, .33, [-.075, -.10], [.68, .61], [-.23, -.18]],
  [4.78, .005, .10, .37, [-.09, -.12], [.70, .63], [-.24, -.19]],
];
const THREAT_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, .07, .32, .12, [.36, .32], [.07, .11], [.18, .10]],
  [.51, .13, .03, .055, [-.04, -.06], [.55, .58], [.24, .30]],
  [1.12, .025, 0, .64, [-.34, -.31], [.90, .84], [-.36, -.32]],
  [1.55, 0, 0, .82, [-.39, -.35], [.90, .86], [-.41, -.36]],
  [1.82, 0, .005, .78, [-.37, -.34], [.93, .86], [-.39, -.34]],
  [2.24, 0, .015, .72, [-.34, -.31], [.88, .82], [-.36, -.31]],
  [2.92, 0, .025, .68, [-.32, -.28], [.83, .78], [-.34, -.29]],
  [3.52, 0, .035, .65, [-.31, -.27], [.81, .76], [-.32, -.28]],
  [3.70, 0, .035, .65, [-.31, -.27], [.81, .76], [-.32, -.28]],
  // The child's release follows contact and the adult's earlier exhale.
  [4.30, 0, .10, .50, [-.19, -.15], [.62, .58], [-.22, -.18]],
  [4.78, 0, .08, .56, [-.22, -.18], [.65, .60], [-.24, -.20]],
];
const STOP_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .005, .10, .37, [-.09, -.12], [.70, .63], [-.24, -.19]],
  [.34, .025, .055, .40, [-.13, -.15], [.68, .62], [-.24, -.20]],
  [1.07, .01, .025, .58, [-.22, -.18], [.72, .66], [-.27, -.23]],
];
const STOP_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, 0, .08, .56, [-.22, -.18], [.65, .60], [-.24, -.20]],
  [.70, 0, .025, .72, [-.31, -.28], [.83, .77], [-.34, -.29]],
  [1.25, 0, .025, .72, [-.31, -.28], [.83, .77], [-.34, -.29]],
];
const RESPONSE_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .01, .025, .58, [-.22, -.18], [.72, .66], [-.27, -.23]],
  [.30, .07, .005, .14, [-.24, -.21], [.86, .79], [.07, .10]],
  [.98, .095, .005, .08, [-.26, -.23], [.88, .80], [-.29, -.25]],
  [1.64, .035, .075, .24, [-.10, -.12], [.81, .73], [-.27, -.22]],
  [2.36, .020, .11, .24, [-.055, -.08], [.76, .68], [-.25, -.20]],
  [2.66, .030, .14, .16, [-.035, -.06], [.73, .65], [-.23, -.18]],
  [3.13, .005, .09, .40, [-.08, -.11], [.75, .67], [-.26, -.21]],
];
const RESPONSE_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, 0, .025, .72, [-.31, -.28], [.83, .77], [-.34, -.29]],
  [.99, 0, .005, .79, [-.35, -.31], [.89, .83], [-.37, -.32]],
  [1.64, 0, .015, .75, [-.33, -.29], [.86, .80], [-.35, -.30]],
  [3.64, 0, .075, .57, [-.23, -.19], [.69, .63], [-.25, -.21]],
];

function sampleExpression(keys: readonly ExpressionKey[], time: number) {
  let a = keys[0], b = a;
  for (let i = 1; i < keys.length; i++) { b = keys[i]; if (time < b[0]) break; a = b; }
  const t = b[0] === a[0] ? 0 : between(time, a[0], b[0]);
  const pair = (index: 4 | 5 | 6): [number, number] => [mix(a[index][0], b[index][0], t), mix(a[index][1], b[index][1], t)];
  return { jawOpen: mix(a[1], b[1], t), cheekRaise: mix(a[2], b[2], t), lipPress: mix(a[3], b[3], t),
    mouthCorners: pair(4), browInner: pair(5), browOuter: pair(6) };
}

function sample(keys: readonly FaceKey[], expression: readonly ExpressionKey[], time: number): FacePerformance {
  let a = keys[0], b = a;
  for (let i = 1; i < keys.length; i++) { b = keys[i]; if (time < b[0]) break; a = b; }
  const t = b[0] === a[0] ? 0 : between(time, a[0], b[0]);
  return {
    head: [mix(a[1][0], b[1][0], t), mix(a[1][1], b[1][1], t), mix(a[1][2], b[1][2], t)],
    gaze: [mix(a[2][0], b[2][0], t), mix(a[2][1], b[2][1], t)],
    smile: mix(a[3], b[3], t), worry: mix(a[4], b[4], t),
    aperture: mix(a[5], b[5], t), lids: mix(a[6], b[6], t), blink: 0,
    ...sampleExpression(expression, time),
  };
}

type ActingDelta = Partial<Omit<FacePerformance, 'blink'>> & { waist?: [number, number, number]; chest?: [number, number, number] };
type ActingBeat = { actor: 'parent' | 'child'; time: readonly [number, number, number, number]; delta: ActingDelta; eyeLead?: number; bodyLag?: number };
type ActingStage = 'opening' | 'useful' | 'shelter' | 'waiting' | 'response';
const pulse = (t: number, [start, arrive, release, end]: readonly [number, number, number, number]) => between(t, start, arrive) * (1 - between(t, release, end));

// These are additional thoughts, not a restart of the invitation, embrace or
// tablet press. The default 8/8/10-second cuts land on zero offsets. A visitor
// who stays gets the later exchange rather than an indefinitely held mask.
const ACTING_BEATS: Record<ActingStage, readonly ActingBeat[]> = {
  opening: [
    // The parent first notices the drawing again. The child follows that look,
    // finishes one little heart, and only then looks up to receive approval.
    { actor: 'parent', time: [5.75, 6.10, 6.65, 7.25], delta: { head: [.125, -.27, .035], gaze: [-.017, -.010], waist: [.025, -.015, .008], chest: [.035, -.025, .010], smile: -.12, aperture: .015, cheekRaise: -.10, browOuter: [.10, .15] } },
    { actor: 'child', time: [6.15, 6.50, 7.35, 7.95], delta: { head: [.215, .39, -.04], gaze: [.008, -.015], waist: [.035, .015, -.010], chest: [.045, .025, -.015], smile: -.19, aperture: -.07, jawOpen: -.07, cheekRaise: -.19, lipPress: .15, mouthCorners: [-.17, -.15] } },
    { actor: 'parent', time: [7.20, 7.42, 7.65, 8], delta: { head: [.015, .025, -.035], gaze: [.004, .005], aperture: .075, jawOpen: .075, cheekRaise: .10, mouthCorners: [.10, .08], browOuter: [.08, .04] } },
    { actor: 'child', time: [7.50, 7.68, 7.82, 8], eyeLead: .18, delta: { head: [-.025, -.035, .025], gaze: [-.005, .004], smile: .13, aperture: .09, jawOpen: .10, cheekRaise: .14, mouthCorners: [.12, .10], browOuter: [.13, .15], lids: .04 } },
    // A longer stay has a child-led explanation and a later, quiet answer.
    { actor: 'child', time: [9.10, 9.75, 10.65, 12.15], delta: { head: [-.115, -.19, -.07], gaze: [-.007, .004], waist: [-.025, -.035, -.018], chest: [-.035, -.045, -.020], aperture: .09, jawOpen: .10, smile: .07, cheekRaise: .11, mouthCorners: [.10, .07], browOuter: [.14, .05] } },
    { actor: 'parent', time: [9.65, 10.35, 11.55, 13.10], delta: { head: [-.085, .13, -.07], gaze: [.005, .003], waist: [-.025, .020, -.018], chest: [-.030, .030, -.020], cheekRaise: .06, mouthCorners: [.04, .07], browOuter: [.05, .12], lids: .035 } },
    { actor: 'parent', time: [12.10, 12.70, 13.30, 14.80], delta: { head: [.10, .085, -.045], gaze: [.003, .002], waist: [.015, .010, .010], chest: [.020, .015, .012], aperture: .075, jawOpen: .085, cheekRaise: .09, mouthCorners: [.08, .10] } },
    { actor: 'child', time: [12.70, 13.35, 14.20, 15.50], delta: { head: [-.085, -.12, .055], gaze: [-.004, .003], waist: [-.018, -.015, .010], chest: [-.020, -.020, .012], aperture: -.045, jawOpen: -.045, cheekRaise: .08, browInner: [.04, .07], lids: -.02 } },
  ],
  useful: [
    { actor: 'child', time: [5.10, 5.65, 6.15, 7.25], delta: { head: [-.035, -.12, .035], gaze: [.009, .006], waist: [.018, -.010, .012], chest: [.025, -.012, .016], aperture: .12, jawOpen: .14, cheekRaise: .08, browOuter: [.16, .06], lids: .05 } },
    { actor: 'parent', time: [5.65, 6.15, 6.75, 8], delta: { head: [.035, -.08, -.035], gaze: [-.009, .006], waist: [.015, -.010, -.012], chest: [.020, -.015, -.015], aperture: .075, jawOpen: .09, cheekRaise: .09, mouthCorners: [.08, .06], browOuter: [.06, .12] } },
    { actor: 'parent', time: [9.25, 9.95, 10.75, 12.05], delta: { head: [.14, -.21, .025], gaze: [-.018, -.010], waist: [.025, -.012, .010], chest: [.03, -.020, .010], aperture: .025, jawOpen: .035, browOuter: [.13, .17] } },
    { actor: 'child', time: [9.85, 10.50, 11.15, 12.60], delta: { head: [.12, .24, -.025], gaze: [.012, -.014], waist: [.028, .012, -.010], chest: [.035, .015, -.010], aperture: -.03, jawOpen: -.03, lipPress: .10, browOuter: [.10, .14] } },
    { actor: 'parent', time: [12.45, 13.15, 14.15, 15.65], delta: { head: [-.05, .07, -.015], gaze: [.008, .008], aperture: .035, jawOpen: .045, lids: .06, browInner: [.07, .06], browOuter: [.10, .08] } },
    { actor: 'child', time: [13.00, 13.65, 14.65, 16.15], delta: { head: [-.05, -.09, .015], gaze: [-.006, .005], aperture: .065, jawOpen: .075, lids: .055, browOuter: [.11, .07] } },
  ],
  shelter: [
    // The parent makes room before the child's later chosen nestle. Their
    // torso rolls share a direction, avoiding a new head-to-head collision.
    { actor: 'parent', time: [5.75, 6.35, 7.15, 8.35], delta: { gaze: [.004, -.005], waist: [.008, .005, .026], chest: [.012, .005, .024], worry: -.035, aperture: .006, jawOpen: .008, cheekRaise: .045, lipPress: -.07, mouthCorners: [.015, .015], browInner: [.025, .015] } },
    // Eyes ask first; the ribs then move away and up before the neck lifts.
    // A whole unfolded silhouette gives the upward look real crown clearance
    // and holds a reciprocal face-to-face thought for almost a full second.
    { actor: 'child', time: [6.30, 6.95, 7.95, 8.75], bodyLag: -.18, delta: { head: [-.300, -.220, -.140], gaze: [-.004, .007], waist: [-.080, -.008, -.168], chest: [-.210, -.010, -.134], worry: .04, aperture: .012, jawOpen: .012, lipPress: -.18, mouthCorners: [.015, .005], browInner: [.10, .08], browOuter: [.10, .05], lids: .055 } },
    // The adult sees the raised child only after that uncoiling has begun.
    // Shoulder and head diagonals incline together; the mouth stays sober.
    { actor: 'parent', time: [6.55, 7.10, 7.95, 8.75], bodyLag: -.10, delta: { head: [.370, .300, -.290], waist: [.015, 0, -.030], chest: [.025, 0, -.050], worry: -.02, lipPress: -.045, cheekRaise: .025, mouthCorners: [.020, .015], lids: .025 } },
    { actor: 'parent', time: [7.10, 7.35, 7.65, 8.05], delta: { aperture: .025, jawOpen: .030, lipPress: -.05, cheekRaise: .02, mouthCorners: [.015, .015] } },
    // Forward clearance arrives before the inward return, then retires only
    // after the lasting waist fold has made room for the actual crown.
    { actor: 'child', time: [8.05, 8.35, 8.75, 9.30], bodyLag: 0, delta: { waist: [.060, 0, 0], chest: [.020, 0, 0] } },
    // The child chooses the lower supported rest after the seeing hold.
    // Facial relief is held separately below, through the next chapter cut.
    { actor: 'child', time: [8.10, 8.75, 9.20, 10], delta: { head: [.085, -.045, .035], gaze: [-.004, .003], waist: [.037, -.004, .026], chest: [.018, -.005, .022] } },
    { actor: 'parent', time: [8.05, 8.65, 9.20, 10], delta: { head: [.065, .055, -.065], gaze: [.003, -.003], waist: [-.010, 0, -.020], chest: [-.006, 0, -.018] } },
    { actor: 'parent', time: [11.30, 12.05, 12.75, 14.10], delta: { head: [-.07, -.12, .020], gaze: [.008, .009], waist: [-.010, -.006, .008], chest: [-.015, -.010, .008], worry: .045, lids: .07, browOuter: [.09, .07] } },
    { actor: 'child', time: [12.00, 12.75, 13.40, 14.80], delta: { head: [-.035, -.035, .015], gaze: [-.004, .006], worry: .025, browInner: [.04, .03], lids: .045 } },
    { actor: 'parent', time: [14.05, 14.70, 15.30, 16.45], delta: { head: [.035, .035, -.025], gaze: [.004, -.004], aperture: .04, jawOpen: .045, worry: -.045, lipPress: -.12, cheekRaise: .07, mouthCorners: [.07, .06] } },
  ],
  waiting: [
    { actor: 'parent', time: [6.35, 6.95, 7.40, 8.95], delta: { head: [-.12, .18, -.035], gaze: [.017, .016], waist: [-.012, .006, .010], chest: [-.018, .010, .010], worry: -.025, cheekRaise: .035, mouthCorners: [.035, .03], lids: .06 } },
    { actor: 'child', time: [7.05, 7.55, 7.95, 9], delta: { head: [-.065, -.045, .015], gaze: [-.004, .012], waist: [.008, 0, .004], chest: [.010, 0, .005], worry: -.02, lipPress: -.06, browOuter: [.06, .03], lids: .04 } },
    { actor: 'parent', time: [10.10, 10.80, 11.55, 12.95], delta: { head: [-.105, .15, -.035], gaze: [.015, .015], waist: [-.016, .005, .010], chest: [-.022, .008, .010], worry: -.035, lipPress: -.08, browInner: [-.04, -.03], lids: .06 } },
    { actor: 'child', time: [10.85, 11.50, 12.15, 13.65], delta: { head: [-.055, -.035, .02], gaze: [-.004, .011], lipPress: -.065, browOuter: [.065, .035], lids: .035 } },
    { actor: 'parent', time: [13.60, 14.20, 14.60, 15.75], delta: { head: [-.035, .035, -.025], gaze: [.007, .006], aperture: .025, jawOpen: .03, cheekRaise: .04, mouthCorners: [.035, .03] } },
  ],
  response: [
    { actor: 'parent', time: [4.25, 5.00, 5.65, 6.75], delta: { gaze: [.004, -.003], waist: [.010, .004, .025], chest: [.013, .004, .025], aperture: .015, jawOpen: .012, lipPress: -.08, cheekRaise: .07, mouthCorners: [.015, .02], browInner: [-.035, -.025] } },
    // The deeper request pose needs a larger waist release to find the same
    // safe, unfolded asking silhouette on this independent response clock.
    { actor: 'child', time: [4.65, 5.35, 6.25, 7.05], bodyLag: -.18, delta: { head: [-.300, -.220, -.170], gaze: [-.004, .007], waist: [-.166, -.008, -.196], chest: [-.223, -.010, -.192], aperture: .012, jawOpen: .012, lipPress: -.16, mouthCorners: [.015, .005], browInner: [.10, .08], browOuter: [.12, .07], lids: .06 } },
    { actor: 'parent', time: [4.95, 5.35, 6.25, 7.05], bodyLag: -.10, delta: { head: [.370, .300, -.260], waist: [.015, 0, -.030], chest: [.025, 0, -.050], lipPress: -.045, cheekRaise: .025, mouthCorners: [.020, .015], lids: .025 } },
    { actor: 'parent', time: [5.45, 5.70, 5.90, 6.30], delta: { aperture: .025, jawOpen: .030, lipPress: -.05, cheekRaise: .02, mouthCorners: [.015, .015] } },
    { actor: 'child', time: [6.30, 6.60, 7.00, 7.80], bodyLag: 0, delta: { waist: [.060, 0, 0], chest: [.020, 0, 0] } },
    { actor: 'child', time: [6.55, 7.30, 7.85, 8.80], delta: { head: [.08, -.04, .035], gaze: [-.003, .003], waist: [.010, .004, .025], chest: [.015, .004, .020], lipPress: -.12, cheekRaise: .065, mouthCorners: [.08, .07], browInner: [-.08, -.07], lids: -.015 } },
    { actor: 'parent', time: [6.60, 7.30, 8.00, 9.20], delta: { head: [.045, .035, -.065], gaze: [.004, -.003], waist: [-.015, 0, -.020], chest: [-.010, 0, -.018], cheekRaise: .045, mouthCorners: [.04, .04] } },
    { actor: 'parent', time: [9.20, 9.85, 10.65, 12.10], delta: { head: [-.055, -.08, .015], gaze: [.007, .009], waist: [-.010, -.004, .006], chest: [-.014, -.006, .006], worry: .035, lids: .045, browOuter: [.06, .05] } },
    { actor: 'child', time: [10.00, 10.60, 11.25, 12.65], delta: { head: [-.020, -.020, .018], gaze: [-.003, .005], browOuter: [.04, .07], lids: .035 } },
  ],
};

function addActingDelta(face: FacePerformance, body: BodyPerformance, delta: ActingDelta, headWeight: number, gazeWeight = headWeight, bodyWeight = headWeight) {
  for (let i = 0; i < 3; i++) {
    if (delta.head) face.head[i] += delta.head[i] * headWeight;
    if (delta.waist) body.waist[i] += delta.waist[i] * bodyWeight;
    if (delta.chest) body.chest[i] += delta.chest[i] * bodyWeight;
  }
  for (let i = 0; i < 2; i++) {
    if (delta.gaze) face.gaze[i] += delta.gaze[i] * gazeWeight;
    for (const key of ['mouthCorners', 'browInner', 'browOuter'] as const) if (delta[key]) face[key][i] += delta[key][i] * headWeight;
  }
  for (const key of ['smile', 'worry', 'aperture', 'lids', 'jawOpen', 'cheekRaise', 'lipPress'] as const) if (delta[key] !== undefined) face[key] += delta[key] * headWeight;
}

function continueActing(stage: ActingStage, time: number, parent: FacePerformance, child: FacePerformance, parentBody: BodyPerformance, childBody: BodyPerformance) {
  for (const beat of ACTING_BEATS[stage]) {
    const lead = beat.eyeLead ?? .24, lag = beat.bodyLag ?? .14;
    const [a, b, c, d] = beat.time, headWeight = pulse(time, beat.time);
    const gazeWeight = pulse(time, [a - lead, b - lead, c - lead, d - lead]);
    // A negative lag authors anticipation: the torso creates space before
    // the head moves, then retains that space for the complete seeing hold.
    const bodyWeight = pulse(time, [a + lag, b + lag, Math.min(c + Math.max(0, lag) * .5, d - .05), d]);
    if (headWeight === 0 && gazeWeight === 0 && bodyWeight === 0) continue;
    const face = beat.actor === 'parent' ? parent : child, body = beat.actor === 'parent' ? parentBody : childBody;
    addActingDelta(face, body, beat.delta, headWeight, gazeWeight, bodyWeight);
  }
  if (stage === 'shelter' || stage === 'waiting') {
    // Being seen leaves a lasting reduction in effort. The first embrace is
    // still worried; after the later exchange the mouth and brows soften and
    // remain soft across the chapter cut, without lifting into a grin.
    const received = stage === 'shelter' ? between(time, 8.05, 9.30) : 1;
    addActingDelta(parent, parentBody, { worry: -.045, cheekRaise: .030, lipPress: -.100, mouthCorners: [.035, .035], browInner: [-.055, -.050], browOuter: [.025, .025], lids: -.005 }, received);
    addActingDelta(child, childBody, { worry: -.080, cheekRaise: .200, lipPress: -.500, mouthCorners: [.320, .260], browInner: [-.470, -.460], browOuter: [.200, .180], lids: -.040 }, received);
    // Let the exhale leave soft, partly resting upper lids instead of reopening
    // to the same downcast stare. This is a held fraction of the existing lid
    // shape; full transient blinks still close farther on their own clocks.
    child.blink = Math.max(child.blink, .24 * received);
  }
  // After the finite reassurance the child is still concerned, but no longer
  // braced in the original unanswered-request pose. The release is staggered.
  if (stage === 'response') {
    addActingDelta(parent, parentBody, { worry: -.14, smile: .025, cheekRaise: .08, lipPress: -.20, mouthCorners: [.025, .035], browInner: [-.10, -.09], browOuter: [.045, .04], lids: -.015 }, between(time, 6.15, 8.35));
    const childReceived = between(time, 6.60, 8.80);
    addActingDelta(child, childBody, { worry: -.10, smile: .06, cheekRaise: .205, lipPress: -.50, mouthCorners: [.330, .270], browInner: [-.51, -.49], browOuter: [.21, .19], lids: -.040 }, childReceived);
    child.blink = Math.max(child.blink, .24 * childReceived);
    // The unanswered request has a physical consequence: after meeting the
    // adult's eyes, the child chooses a lower, inward chest-supported rest.
    addActingDelta(parent, parentBody, { head: [.025, .045, -.045], waist: [0, .004, -.020], chest: [.005, .005, -.018] }, between(time, 7.70, 9.00));
    addActingDelta(child, childBody, { head: [-.11, -.07, .025], waist: [0, 0, .020], chest: [.050, 0, .020] }, between(time, 7.80, 9.30));
    // Make space for the crown before the final inward head turn arrives;
    // the lower supported rest still follows on its original slower beat.
    childBody.waist[0] += .085 * between(time, 7.30, 8.80);
  }
  const quietStart = stage === 'response' ? 14 : 17;
  if (time > quietStart) quietAttention(stage, time - quietStart, parent, child, parentBody, childBody);
}

function quietAttention(stage: ActingStage, time: number, parent: FacePerformance, child: FacePerformance, parentBody: BodyPerformance, childBody: BodyPerformance) {
  // Four unequal, authored attention phrases occupy a minute. Nothing repeats
  // the hand choreography or re-draws the heart. All offsets return smoothly
  // to the current emotional state before the next different thought begins.
  const durations = [13.7, 16.2, 14.9, 17.4], period = durations.reduce((a, b) => a + b, 0);
  let local = time % period, thought = 0;
  while (local >= durations[thought]) local -= durations[thought++];
  const warm = stage === 'opening' || stage === 'useful', concern = !warm;
  const parentFirst = thought % 2 === 0;
  for (const actor of ['parent', 'child'] as const) {
    const isParent = actor === 'parent', delay = isParent === parentFirst ? 0 : .72;
    const face = isParent ? parent : child, body = isParent ? parentBody : childBody;
    const weight = pulse(local, [1.00 + delay, 1.85 + delay, 3.35 + delay, 5.20 + delay]);
    const eyes = pulse(local, [.68 + delay, 1.53 + delay, 3.03 + delay, 4.88 + delay]);
    const paperThought = warm && (thought === 0 || thought === 3);
    const outsideThought = concern && thought === 2;
    const sign = isParent ? 1 : -1;
    const delta: ActingDelta = paperThought
      ? { head: [.085, -sign * .14, sign * .018], gaze: [-sign * .009, -.008], waist: [.012, -sign * .006, sign * .004], chest: [.016, -sign * .010, sign * .004], aperture: -.015, jawOpen: -.015, cheekRaise: -.04, browOuter: [.05, .08] }
      : outsideThought
        ? { head: [-.045, -sign * .09, sign * .012], gaze: [sign * .006, .007], waist: [-.007, 0, .004], chest: [-.010, 0, .004], worry: .025, lids: .035, browOuter: [.05, .04] }
        : { head: [isParent ? .025 : -.015, sign * .035, isParent ? -.025 : .025], gaze: [sign * .004, isParent ? -.003 : .004], waist: [.005, 0, .004], chest: [.008, 0, .004], cheekRaise: warm ? .05 : .035, lipPress: -.04, mouthCorners: [warm ? .055 : .025, warm ? .045 : .020], browInner: [-.025, -.02], browOuter: [.04, .06] };
    addActingDelta(face, body, delta, weight, eyes, pulse(local, [1.25 + delay, 2.10 + delay, 3.60 + delay, 5.45 + delay]));
    // A later glance keeps the real crown in front of the adult's cheek,
    // including while the two differently phased body turns overlap.
    if (stage === 'response' && !isParent) body.waist[0] += .035 * weight;
    // One brief answer belongs to the second participant, not a periodic jaw
    // oscillation. A concerned child keeps a closed, softening mouth.
    if (isParent !== parentFirst && (warm || isParent)) addActingDelta(face, body, { aperture: warm ? .055 : .025, jawOpen: warm ? .065 : .030 }, pulse(local, [3.55 + delay, 3.85 + delay, 4.10 + delay, 4.65 + delay]));
  }
}

function mixFace(a: FacePerformance, b: FacePerformance, weight: number): FacePerformance {
  const pair = (key: 'gaze' | 'mouthCorners' | 'browInner' | 'browOuter'): [number, number] => [mix(a[key][0], b[key][0], weight), mix(a[key][1], b[key][1], weight)];
  return { head: [mix(a.head[0], b.head[0], weight), mix(a.head[1], b.head[1], weight), mix(a.head[2], b.head[2], weight)], gaze: pair('gaze'),
    smile: mix(a.smile, b.smile, weight), worry: mix(a.worry, b.worry, weight), aperture: mix(a.aperture, b.aperture, weight), lids: mix(a.lids, b.lids, weight), blink: mix(a.blink, b.blink, weight),
    jawOpen: mix(a.jawOpen, b.jawOpen, weight), cheekRaise: mix(a.cheekRaise, b.cheekRaise, weight), lipPress: mix(a.lipPress, b.lipPress, weight), mouthCorners: pair('mouthCorners'), browInner: pair('browInner'), browOuter: pair('browOuter') };
}

function boundFace(face: FacePerformance) {
  for (const key of ['smile', 'worry', 'aperture', 'blink', 'jawOpen', 'cheekRaise', 'lipPress'] as const) face[key] = clamp(face[key]);
  face.lids = clamp(face.lids, .8, 1.1); face.gaze[0] = clamp(face.gaze[0], -.018, .018); face.gaze[1] = clamp(face.gaze[1], -.010, .010);
  for (const key of ['mouthCorners', 'browInner', 'browOuter'] as const) for (let i = 0; i < 2; i++) face[key][i] = clamp(face[key][i], -1, 1);
}

/** The later heart is one closed mark, beginning and ending at the first stroke's tip. */
export function sampleFamilyDrawingMark(progress: number): [number, number] {
  const startX = .28 + Math.sin(1.65 * .95) * .034, startZ = 1.63 + Math.sin(1.65 * .95 * 2) * .021;
  const path: readonly (readonly [number, number])[] = [[startX, startZ], [.322, 1.621], [.333, 1.624], [.339, 1.635], [.345, 1.625], [.356, 1.623], [.364, 1.632], [.363, 1.642], [.339, 1.666], [.315, 1.642], [startX, startZ]];
  const p = clamp(finite(progress)), scaled = p * (path.length - 1), index = Math.min(path.length - 2, Math.floor(scaled)), t = scaled - index;
  const a = path[Math.max(0, index - 1)], b = path[index], c = path[index + 1], d = path[Math.min(path.length - 1, index + 2)];
  const coordinate = (axis: 0 | 1) => .5 * ((2 * b[axis]) + (-a[axis] + c[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (-a[axis] + 3 * b[axis] - 3 * c[axis] + d[axis]) * t * t * t);
  return p === 0 || p === 1 ? [startX, startZ] : [coordinate(0), coordinate(1)];
}

function blink(time: number, at: number) {
  return between(time, at, at + .085) * (1 - between(time, at + .085, at + .245));
}
function livingBlink(time: number, chapter: number, child: boolean, responding = false) {
  // The late shelter exchange needs a complete seeing-before-settling hold.
  // Its first unprompted blink follows that hold instead of closing the adult
  // eyes during the complete reciprocal hold at 7.1–7.95 seconds.
  const first = chapter === 2 ? 8.15 : responding ? 9.5 : 6.6 + chapter * .17;
  if (time < first) return 0;
  const local = (time - first) % 26.3;
  const offsets = child ? [.75, 5.0, 9.5, 13.9, 18.7, 22.2] : [0, 3.7, 8.6, 12.1, 16.9, 21.0];
  return Math.max(...offsets.map(at => blink(local, at)));
}

/** A chapter selected while paused begins here and keeps this offset on resume. */
export function settledFamilyPerformanceTime(chapter: number) {
  return [5.2, 4.5, 5.2, 5.8, 0][clamp(Math.trunc(finite(chapter)), 0, 4)];
}

export function familyPerformance(frame: FamilyPerformanceFrame) {
  const chapter = clamp(Math.trunc(finite(frame.chapter)), 0, 4);
  const elapsed = Math.max(0, finite(frame.elapsed));
  // Motion never chooses a different pose. The caller retains the fixed
  // performance offset of a paused chapter selection when playback resumes.
  const t = elapsed;
  let parent = sample(OPEN_PARENT, OPEN_PARENT_EXPRESSION, t), child = sample(OPEN_CHILD, OPEN_CHILD_EXPRESSION, t);
  let parentBody = sampleBody(OPEN_PARENT_BODY, t), childBody = sampleBody(OPEN_CHILD_BODY, t);
  let closeness = 0, pencilPut = 0, pencilRelease = 0, reach = 0;
  // These remain separate all the way to the renderer. The parent offers a
  // hand; the child may watch before receiving it; both then settle in contact.
  let parentOffer = 0, childReceive = 0, comfortSettle = 0;
  let response = 0;
  if (chapter === 1) {
    parent = sample(USEFUL_PARENT, USEFUL_PARENT_EXPRESSION, t); child = sample(USEFUL_CHILD, USEFUL_CHILD_EXPRESSION, t);
    parentBody = sampleBody(USEFUL_PARENT_BODY, t); childBody = sampleBody(USEFUL_CHILD_BODY, t);
    parent.blink = blink(t, 1.13) + blink(t, 5.11); child.blink = blink(t, 2.82) + blink(t, 6.1);
  } else if (chapter >= 2) {
    parent = sample(THREAT_PARENT, THREAT_PARENT_EXPRESSION, t); child = sample(THREAT_CHILD, THREAT_CHILD_EXPRESSION, t);
    parentBody = sampleBody(THREAT_PARENT_BODY, t); childBody = sampleBody(THREAT_CHILD_BODY, t);
    parentOffer = between(t, 1.48, 2.92);
    childReceive = between(t, 2.24, 3.25);
    comfortSettle = between(t, 3.52, 4.78);
    closeness = Math.min(parentOffer, childReceive);
    pencilPut = between(t, 1.15, 2.1); pencilRelease = between(t, 2.1, 3.3);
    parent.blink = blink(t, 1.27) + blink(t, 6.1); child.blink = blink(t, .62) + blink(t, 5.32);
    if (chapter >= 3) {
      closeness = 1; pencilPut = 1; pencilRelease = 1;
      parentOffer = 1; childReceive = 1; comfortSettle = 1;
      reach = between(t, .65, 1.85);
      parent = sample(STOP_PARENT, STOP_PARENT_EXPRESSION, t); child = sample(STOP_CHILD, STOP_CHILD_EXPRESSION, t);
      parentBody = sampleBody(STOP_PARENT_BODY, t); childBody = sampleBody(PROTECTED_CHILD_BODY, t);
      const requestTime = Math.max(0, finite(frame.requestElapsed));
      // An acknowledgement can arrive after a late click. The reaction waits
      // for the authored fingertip contact and then follows the supplied clock.
      response = frame.stopRequested ? Math.max(0, Math.min(requestTime, t - 1.85)) : 0;
      if (frame.stopRequested && response > 0) {
        parent = sample(RESPONSE_PARENT, RESPONSE_PARENT_EXPRESSION, response); child = sample(RESPONSE_CHILD, RESPONSE_CHILD_EXPRESSION, response);
        // The held request keeps its exact table contact while the chest
        // returns toward the child after checking the unresponsive world.
        parentBody = mixBody(parentBody, sampleBody(THREAT_PARENT_BODY, 10), between(response, 1.02, 2.72) * .68);
        childBody = mixBody(childBody, sampleBody(THREAT_CHILD_BODY, 10), between(response, 1.64, 3.64) * .40);
      }
      // A late request retires its chapter-clock blink through mixFace below.
      // Thereafter these closures belong to the response clock, outside both
      // seeing holds; an unrelated old chapter blink cannot interrupt them.
      parent.blink = frame.stopRequested && response > 0 ? Math.max(blink(response, .42), blink(response, 6.75)) : Math.max(blink(t, .42), blink(t, 5.1));
      child.blink = frame.stopRequested && response > 0 ? Math.max(blink(response, 3.85), blink(response, 7.50)) : Math.max(blink(t, 1.53), blink(t, 6.2));
    }
  } else {
    parent.blink = blink(t, .70) + blink(t, 4.68); child.blink = blink(t, 1.31) + blink(t, 4.94);
  }
  if (chapter < 4) {
    if (chapter === 3 && frame.stopRequested && response > 0) {
      continueActing('response', response, parent, child, parentBody, childBody);
      // The waiting performance is still moving when a late click arrives.
      // Retire that same supplied-clock pose into the reaction, rather than
      // jumping back to the old static STOP key or keeping a mutable snapshot.
      const waiting = familyPerformance({ ...frame, stopRequested: false, requestElapsed: 0 });
      parent = mixFace(waiting.parent, parent, between(response, 0, .55));
      child = mixFace(waiting.child, child, between(response, 0, .75));
      parentBody = mixBody(waiting.parentBody, parentBody, between(response, 0, .75));
      childBody = mixBody(waiting.childBody, childBody, between(response, 0, 1));
    } else {
      continueActing((['opening', 'useful', 'shelter', 'waiting'] as const)[chapter], t, parent, child, parentBody, childBody);
    }
  }
  // The drawing is a finite, purposeful stroke. Once attention leaves the
  // paper its tip rests; one later heart adds a real mark before the first
  // default cut. Its closed path finishes at the same physical grip point.
  const drawing = chapter === 0 ? clamp(t / 1.65) : 1;
  const stroke = drawing * 1.65 * .95;
  let drawingX = .28 + Math.sin(stroke) * .034, drawingZ = 1.63 + Math.sin(stroke * 2) * .021;
  const drawingMark = chapter === 0 ? between(t, 6.6, 7.4) : 1;
  if (chapter === 0 && t >= 6.6) [drawingX, drawingZ] = sampleFamilyDrawingMark(drawingMark);
  const responseBlink = chapter === 3 && frame.stopRequested && response > 0 ? between(response, 0, .75) : 0;
  parent.blink = Math.max(parent.blink, livingBlink(t, chapter, false) * (1 - responseBlink), livingBlink(response, chapter, false, true) * responseBlink);
  child.blink = Math.max(child.blink, livingBlink(t, chapter, true) * (1 - responseBlink), livingBlink(response, chapter, true, true) * responseBlink);
  boundFace(parent); boundFace(child);
  const exhale = chapter < 2
    ? between(t, 2.35, 3.15) * (1 - between(t, 3.15, 4.65)) * .0025
    : between(t, 2.4, 3.2) * (1 - between(t, 3.2, 4.8)) * .002;
  const breathStart = [5.4, 4.7, 5.5, 6.1, Infinity][chapter], cut = [8, 8, 10, 9, 0][chapter];
  const breath = chapter === 4 ? 0 : exhale + between(t, breathStart, breathStart + .8) * Math.sin(((t - cut) % 5.8) * Math.PI * 2 / 5.8) * .0055;
  const childBreath = chapter === 4 ? 0 : exhale * .6 + between(t, breathStart + .18, breathStart + 1.15) * Math.sin(((t - cut) % 6.7) * Math.PI * 2 / 6.7) * .0040;
  return { chapter, elapsed: t, present: chapter < 4, parent, child, parentBody, childBody, closeness,
    parentOffer, childReceive, comfortSettle,
    pencilPut, pencilRelease, reach, drawingX, drawingZ, drawingMark, breath, childBreath, response };
}
