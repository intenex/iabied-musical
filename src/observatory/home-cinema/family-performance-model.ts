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
  [1.96, [.015, .115, -.145], [.012, .140, -.085]],
  [2.92, [.025, .100, -.205], [.015, .125, -.115]],
  [3.52, [.025, .100, -.205], [.015, .125, -.115]],
  // The adult gives weight to the shelter before the child's later exhale.
  [4.22, [.052, .100, -.228], [.032, .125, -.125]],
  [4.78, [.045, .100, -.220], [.025, .125, -.120]],
];
const THREAT_CHILD_BODY: readonly BodyKey[] = [
  [0, [.020, -.075, .065], [-.005, -.095, .045]],
  [.87, [.020, -.075, .065], [-.005, -.095, .045]],
  [1.34, [-.040, -.080, .110], [.070, -.145, .095]],
  // The child watches the offered hand while putting the pencil down. The
  // spine does not answer until the child has chosen to accept the invitation.
  [2.24, [-.040, -.080, .110], [.070, -.145, .095]],
  [2.72, [.018, -.085, .220], [.075, -.150, .105]],
  [3.25, [.058, -.100, .340], [.085, -.150, .140]],
  [3.70, [.058, -.100, .340], [.085, -.150, .140]],
  [4.30, [.085, -.100, .360], [.085, -.150, .140]],
  [4.78, [.075, -.100, .350], [.075, -.150, .130]],
];
const STOP_PARENT_BODY: readonly BodyKey[] = [
  [0, [.045, .100, -.220], [.025, .125, -.120]],
  [.63, [.045, .100, -.220], [.025, .125, -.120]],
  // Weight follows the looking and reaching hand, while the seated hips stay.
  [1.93, [.145, .045, -.135], [.075, .045, -.075]],
  [2.45, [.130, .045, -.140], [.065, .045, -.075]],
];
const PROTECTED_CHILD_BODY: readonly BodyKey[] = [
  [0, [.075, -.100, .350], [.075, -.150, .130]],
  [1.05, [.075, -.100, .350], [.075, -.150, .130]],
  [1.76, [.085, -.100, .355], [.080, -.150, .135]],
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
  [3.52, [.120, .78, -.170], [.008, -.006], .14, .68, 0, .86],
  [4.22, [.145, .75, -.195], [.008, -.005], .18, .62, .015, .81],
  [4.78, [.130, .75, -.180], [.009, -.003], .16, .64, .005, .83],
];
const THREAT_CHILD: readonly FaceKey[] = [
  [0, [-.025, -.52, .055], [-.018, .004], .48, 0, .08, .96],
  [.51, [-.025, -.52, .055], [-.018, .010], .14, .38, .10, 1.045],
  [1.12, [-.075, -.46, .045], [-.014, .007], 0, .80, .03, .96],
  [1.55, [-.075, -.46, .045], [-.014, .007], 0, .80, 0, .94],
  [1.82, [-.075, -.46, .045], [-.018, .010], .015, .83, 0, .95],
  [2.24, [-.040, -.61, .100], [-.016, .006], .025, .79, 0, .92],
  [2.92, [.015, -.66, .240], [-.016, .006], .035, .77, 0, .93],
  [3.52, [.055, -.66, .285], [-.014, .003], .04, .76, 0, .88],
  [3.70, [.055, -.66, .285], [-.014, .003], .04, .76, 0, .88],
  [4.30, [.115, -.66, .330], [-.014, .002], .10, .65, 0, .82],
  [4.78, [.100, -.66, .310], [-.014, .003], .10, .68, 0, .84],
];
const STOP_PARENT: readonly FaceKey[] = [
  [0, [.130, .75, -.180], [.009, -.003], .16, .64, .005, .83],
  [.34, [.130, .75, -.180], [-.013, -.010], .08, .70, .025, .91],
  [1.07, [.23, .51, -.035], [-.008, -.008], .025, .73, .01, .88],
];
const STOP_CHILD: readonly FaceKey[] = [
  [0, [.100, -.66, .310], [-.014, .003], .10, .68, 0, .84],
  [.70, [.100, -.66, .310], [-.011, -.008], .02, .79, 0, .88],
  [1.25, [.130, -.66, .290], [-.011, -.006], .02, .79, 0, .88],
];
const RESPONSE_PARENT: readonly FaceKey[] = [
  [0, [.23, .51, -.035], [-.008, -.008], .025, .73, .01, .88],
  [.30, [.23, .51, -.035], [.018, .009], 0, .82, .055, 1.015],
  [.98, [.015, .78, -.035], [.012, .004], 0, .82, .08, .98],
  [1.64, [.015, .78, -.035], [.009, -.008], .065, .78, .035, .94],
  [2.36, [.130, .75, -.180], [.009, -.003], .13, .69, .03, .85],
  [2.66, [.155, .75, -.195], [.009, -.003], .17, .65, .06, .81],
  [3.13, [.130, .75, -.180], [.009, -.003], .15, .68, .005, .84],
];
const RESPONSE_CHILD: readonly FaceKey[] = [
  [0, [.130, -.66, .290], [-.011, -.006], .02, .79, 0, .88],
  [.99, [.130, -.66, .290], [-.018, .010], .02, .82, 0, .98],
  [1.64, [.100, -.66, .310], [-.014, .003], .02, .82, 0, .94],
  [3.64, [.100, -.66, .310], [-.014, .003], .09, .69, 0, .84],
];

// These are coordinated face shapes, not values inferred from smile/worry.
// [seconds, jaw, cheek, lip pressure, corners -X/+X, inner brow -X/+X, outer brow -X/+X]
// Small asymmetry belongs to a particular thought (curiosity or an offer),
// rather than a repeating twitch. Every phrase ends in a deliberately held pose.
const OPEN_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .005, .17, .10, [.15, .17], [-.02, -.02], [-.03, -.03]],
  [1.95, .005, .17, .10, [.15, .17], [-.02, -.02], [-.03, -.03]],
  [2.20, .025, .25, .04, [.31, .28], [.10, .12], [.16, .13]],
  [2.90, .13, .64, .02, [.66, .59], [.06, .08], [.08, .05]],
  [3.22, .19, .82, .01, [.78, .72], [.03, .05], [.02, .01]],
  [3.65, .04, .72, .05, [.70, .65], [.04, .05], [.01, .02]],
  [4.20, .025, .66, .07, [.63, .58], [.04, .05], [.01, .02]],
];
const OPEN_CHILD_EXPRESSION: readonly ExpressionKey[] = [
  [0, .02, .07, .30, [.08, .10], [-.08, -.08], [-.10, -.08]],
  [.68, .02, .07, .30, [.08, .10], [-.08, -.08], [-.10, -.08]],
  [1.30, .07, .38, .10, [.35, .40], [.02, .04], [.03, .05]],
  [1.65, .07, .38, .10, [.35, .40], [.02, .04], [.03, .05]],
  [1.88, .11, .46, .04, [.48, .46], [.14, .17], [.23, .27]],
  [2.55, .34, .80, .01, [.84, .78], [.10, .14], [.16, .18]],
  [2.95, .20, .76, .02, [.77, .73], [.06, .08], [.08, .12]],
  [3.32, .065, .64, .08, [.65, .61], [.04, .06], [.04, .07]],
  [3.72, .15, .70, .02, [.73, .67], [.07, .09], [.08, .10]],
  [4.30, .12, .62, .06, [.64, .60], [.08, .08], [.06, .08]],
];
const USEFUL_PARENT_EXPRESSION: readonly ExpressionKey[] = [
  [0, .025, .66, .07, [.63, .58], [.04, .05], [.01, .02]],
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
  [3.52, 0, .09, .43, [-.09, -.12], [.70, .63], [-.23, -.19]],
  [4.22, .015, .13, .33, [-.04, -.07], [.60, .55], [-.18, -.15]],
  [4.78, .005, .11, .37, [-.06, -.09], [.62, .56], [-.20, -.16]],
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
  [0, .005, .11, .37, [-.06, -.09], [.62, .56], [-.20, -.16]],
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
  [2.36, .035, .14, .19, [.045, .02], [.68, .62], [-.19, -.15]],
  [2.66, .075, .19, .04, [.10, .07], [.63, .57], [-.16, -.13]],
  [3.13, .005, .10, .40, [-.05, -.08], [.66, .60], [-.22, -.18]],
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
function blink(time: number, at: number) {
  return between(time, at, at + .085) * (1 - between(time, at + .085, at + .245));
}
function heldBlink(time: number, first: number) {
  return time < first ? 0 : blink((time - first) % 9.3, 0);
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
        parentBody = mixBody(parentBody, sampleBody(THREAT_PARENT_BODY, 5), between(response, 1.02, 2.72) * .68);
        childBody = mixBody(childBody, sampleBody(THREAT_CHILD_BODY, 5), between(response, 1.64, 3.64) * .40);
      }
      // A request never cancels a blink already in progress on the chapter
      // clock; its own reaction blink can only add to that held expression.
      parent.blink = Math.max(blink(t, .42), blink(t, 5.1), frame.stopRequested ? blink(response, 1.26) : 0);
      child.blink = Math.max(blink(t, 1.53), blink(t, 6.2), frame.stopRequested ? blink(response, 2.29) : 0);
    }
  } else {
    parent.blink = blink(t, .70) + blink(t, 4.68); child.blink = blink(t, 1.31) + blink(t, 4.94);
  }
  // The drawing is a finite, purposeful stroke. Once attention leaves the
  // paper, its tip holds still; the later put-down retains the same grip.
  const drawing = chapter === 0 ? clamp(t / 1.65) : 1;
  const stroke = drawing * 1.65 * .95;
  const drawingX = .28 + Math.sin(stroke) * .034;
  const drawingZ = 1.63 + Math.sin(stroke * 2) * .021;
  // The gesture settles; the people remain quietly alive when a visitor stays
  // on a chapter. Heads, gaze and contact targets never repeat their phrases.
  // The two held blinks stay separated by 3.3 seconds on the shared clock.
  parent.blink = Math.max(parent.blink, heldBlink(t, 7.3 + chapter * .41));
  child.blink = Math.max(child.blink, heldBlink(t, 10.6 + chapter * .41));
  const exhale = chapter < 2
    ? between(t, 2.35, 3.15) * (1 - between(t, 3.15, 4.65)) * .0025
    : between(t, 2.4, 3.2) * (1 - between(t, 3.2, 4.8)) * .002;
  const breath = exhale + between(t, 6.5, 7.5) * Math.sin((t - 6.5) * Math.PI * 2 / 6.8) * .0007;
  return { chapter, elapsed: t, present: chapter < 4, parent, child, parentBody, childBody, closeness,
    parentOffer, childReceive, comfortSettle,
    pencilPut, pencilRelease, reach, drawingX, drawingZ, breath, response };
}
