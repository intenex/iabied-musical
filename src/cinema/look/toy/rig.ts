/**
 * DESIGNER TOY · THE RIG (pure data, shared by the meshing worker and the page).
 *
 * Every character is sculpted in FIGURE SPACE (sculpt units; the character's root scales them to
 * life size by DIMS[id].S): origin on the floor between the feet, +Y up, +Z the way the character
 * faces, +X the character's own left. Heads are built in HEAD SPACE (origin at the head pivot, the
 * top of the neck; same axes), eyes in EYE SPACE (origin at the eyeball centre, +Z the gaze), hands
 * in HAND SPACE (origin at the wrist, +Z toward the fingertips, +Y the back of the hand, +X the thumb
 * side of a RIGHT hand; the left hand is the mirror image), feet in FOOT SPACE (origin at the ankle,
 * +Z toward the toes, +Y up).
 *
 * The body rig is 19 bones (BONES). The BIND pose (what the sculpts are made in) is a relaxed
 * half-pose, so every pose the show needs is within ~50° of it (linear skinning keeps its volume):
 * standing tall, legs flexed 40° at the hip and 45° at the knee, arms down-forward with the elbows
 * bent ~47°. Standing straight, sitting (90°/90°), walking and gesturing are all solved from it.
 */

export type V3 = [number, number, number];
export type CharId = 'june' | 'felix' | 'okafor' | 'ada';
export const CHARS: CharId[] = ['june', 'felix', 'okafor', 'ada'];

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'upperL', 'foreL', 'handL', 'clavR', 'upperR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const;
export type BoneName = (typeof BONES)[number];
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
export const NBONES = BONES.length;

const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mirror = (p: V3): V3 => [-p[0], p[1], p[2]];

/** a character's body (sculpt units) */
export interface BodyDims {
  /** world metres per sculpt unit (the root's scale) */
  S: number;
  /** half the distance between the hip joints; thigh, shin lengths; ankle height above the floor; foot length (heel to toe) */
  hipX: number;
  thigh: number;
  shin: number;
  ankle: number;
  foot: number;
  /** joint heights above the hip joint: spine, chest, neck base, head pivot */
  spine: number;
  chest: number;
  neck: number;
  head: number;
  /** the shoulder joint (height above the hip joint, half width), the clavicle root's half width */
  shoulderY: number;
  shoulderX: number;
  clavX: number;
  upper: number;
  fore: number;
  /** bulk: radii (sculpt units) */
  pelvis: V3;
  waist: V3;
  chestR: V3;
  /** a belly pushed forward (Okafor) */
  belly: number;
  shoulderR: number;
  neckR: number;
  thighR: number;
  kneeR: number;
  ankleR: number;
  upperR: number;
  wristR: number;
  /** hand size (×) and head size (×) */
  hand: number;
  headScale: number;
  /** a forward stoop of the upper back (rad, Okafor) */
  stoop: number;
  /**
   * a person's shoulder line (r3: June, Felix): the trapezius, a round bar each side sloping from beside the neck's base
   * (`in`: its x, its height above the hip joint, its radius) down to just inside the shoulder joint (`out`: how far inside
   * the joint, its height above the hip joint, its radius). Without it the shoulders are the toy's level bar (sculpt.ts
   * addTorso)
   */
  trap?: { in: V3; out: V3 };
}

const ADULT: BodyDims = {
  S: 1.45,
  hipX: 0.052,
  thigh: 0.25,
  shin: 0.262,
  ankle: 0.055,
  foot: 0.105,
  spine: 0.075,
  chest: 0.18,
  neck: 0.29,
  head: 0.33,
  shoulderY: 0.245,
  shoulderX: 0.118,
  clavX: 0.028,
  upper: 0.152,
  fore: 0.132,
  pelvis: [0.112, 0.07, 0.088],
  waist: [0.096, 0.075, 0.072],
  chestR: [0.11, 0.09, 0.074],
  belly: 0,
  shoulderR: 0.038,
  neckR: 0.05,
  thighR: 0.052,
  kneeR: 0.042,
  ankleR: 0.03,
  upperR: 0.034,
  wristR: 0.022,
  hand: 1,
  headScale: 1,
  stoop: 0,
};

export const DIMS: Record<CharId, BodyDims> = {
  // (r3: a stylised adult, about 5 heads tall: the head 0.78, its pivot raised by what the eyes came down (0.127 × 0.22), so the
  // eye level, the eye-lines and the cameras' framing stay where they were and the freed height is neck; a slender neck;
  // the shoulders 8% wider)
  // (slender: the waist and the ribcage a centimetre in, slim legs to a narrow ankle)
  june: { ...ADULT, S: 1.42, headScale: 0.78, head: 0.342 /* r3:face: the eyes are at 0.146 in the new head, was 0.358 for 0.127 */, neckR: 0.038 /* r3: 0.043 read as a wide tube on the narrower face (05 34-38, 16 34, 19 54) */, shoulderX: 0.128, shoulderR: 0.031, upperR: 0.03, wristR: 0.02, waist: [0.088, 0.075, 0.068], chestR: [0.105, 0.09, 0.072], thighR: 0.049, kneeR: 0.038, ankleR: 0.026, hand: 1.09, trap: { in: [0.03, 0.268, 0.036], out: [0.02, 0.243, 0.03] } },
  felix: { ...ADULT, S: 1.5, hipX: 0.055, pelvis: [0.115, 0.07, 0.09], waist: [0.104, 0.076, 0.078], chestR: [0.122, 0.094, 0.082], shoulderX: 0.138, shoulderR: 0.037, neckR: 0.056, thighR: 0.055, upperR: 0.034, hand: 1.16, headScale: 0.8, head: 0.338 /* r3:face: the eyes are at 0.146 in the new head, was 0.355 for 0.126 */, trap: { in: [0.036, 0.266, 0.04], out: [0.022, 0.246, 0.034] } },
  okafor: {
    ...ADULT,
    S: 1.44,
    hipX: 0.056,
    pelvis: [0.12, 0.072, 0.095],
    waist: [0.118, 0.08, 0.1],
    chestR: [0.122, 0.094, 0.088],
    belly: 0.03,
    shoulderX: 0.122,
    shoulderR: 0.04,
    neckR: 0.055,
    thighR: 0.054,
    // (r3:cast: the human head, as Felix's: 0.80 of the toy's, its pivot raised by what the eyes came down (0.122 → 0.146 × 0.8),
    // so his eye level and the cameras hold and the freed height is neck; hands at the adults' new scale. Was hand 1.05, headScale 1, head 0.33)
    hand: 1.2,
    headScale: 0.8,
    head: 0.335,
    stoop: 0.12,
  },
  ada: {
    ...ADULT,
    S: 1.12,
    hipX: 0.046,
    thigh: 0.205,
    shin: 0.215,
    ankle: 0.05,
    foot: 0.095,
    spine: 0.065,
    chest: 0.155,
    neck: 0.25,
    head: 0.277 /* r3:cast: the eyes at 0.138 in the new head at 0.915 (0.124 at 1.04 before) want 0.288 to hold her eye level; 1.2 cm lower than that, a child's short neck (at 0.288 the neck stood out of her collar as a peg); was 0.285 */,
    shoulderY: 0.21,
    shoulderX: 0.1,
    clavX: 0.024,
    upper: 0.13,
    fore: 0.112,
    pelvis: [0.092, 0.062, 0.074],
    waist: [0.084, 0.066, 0.066],
    chestR: [0.09, 0.078, 0.066],
    shoulderR: 0.032,
    neckR: 0.04 /* r3:cast: under the smaller head; was 0.042 */,
    thighR: 0.044,
    kneeR: 0.036,
    ankleR: 0.026,
    upperR: 0.029,
    wristR: 0.019,
    hand: 0.86,
    // (r3:cast: a child's human head: 0.88 of the toy's (she is about 4.7 heads tall; an adult about 5), was 1.04)
    headScale: 0.915,
  },
};

/** the bind pose's leg and arm angles */
export const BIND = { hipFlex: 0.7, kneeFlex: 0.785 };
const ARM_UP: V3 = norm([0.3, -0.9, 0.3]);
const ARM_FORE: V3 = norm([0.05, -0.45, 0.9]);

/** the standing hip-joint height (legs straight) */
export const hipHeight = (d: BodyDims) => d.thigh + d.shin + d.ankle;

/** bind-pose pivots of every bone (figure space) */
export function bindJoints(id: CharId): Record<BoneName, V3> {
  const d = DIMS[id];
  const hy = hipHeight(d);
  const hip: V3 = [0, hy, 0];
  const spine = add(hip, [0, d.spine, -0.004]);
  const chest = add(hip, [0, d.chest, -0.004]);
  const neck = add(hip, [0, d.neck, -0.01]);
  const head = add(hip, [0, d.head, -0.004]);
  const clav: V3 = [d.clavX, hy + d.shoulderY + 0.012, -0.012];
  const shoulder: V3 = [d.shoulderX, hy + d.shoulderY, -0.014];
  const elbow = add(shoulder, ARM_UP, d.upper);
  const wrist = add(elbow, ARM_FORE, d.fore);
  const hipJ: V3 = [d.hipX, hy, 0.004];
  const thighDir: V3 = [0, -Math.cos(BIND.hipFlex), Math.sin(BIND.hipFlex)];
  const knee = add(hipJ, thighDir, d.thigh);
  const sa = BIND.hipFlex - BIND.kneeFlex;
  const shinDir: V3 = [0, -Math.cos(sa), Math.sin(sa)];
  const ankle = add(knee, shinDir, d.shin);
  return {
    hips: hip,
    spine,
    chest,
    neck,
    head,
    clavL: clav,
    upperL: shoulder,
    foreL: elbow,
    handL: wrist,
    clavR: mirror(clav),
    upperR: mirror(shoulder),
    foreR: mirror(elbow),
    handR: mirror(wrist),
    thighL: hipJ,
    shinL: knee,
    footL: ankle,
    thighR: mirror(hipJ),
    shinR: mirror(knee),
    footR: mirror(ankle),
  };
}

// ------------------------------------------------------------------ the faces (head space)
export interface FaceSpec {
  /** the cranium and the lower face (ellipsoids) */
  cranium: { c: V3; r: V3 };
  jaw: { c: V3; r: V3; k: number };
  chin: { c: V3; r: V3; k: number };
  cheek: { c: V3; r: V3; k: number };
  /** an optional brow ridge / forehead plane (Okafor) */
  brow0?: { c: V3; r: V3; k: number };
  nose: { y: number; r: V3; k: number; lift: number };
  ear: { c: V3; r: V3 };
  /** left eye: x, y (z is found on the face), eyeball radius, how far it stands out of the face (× r), splay (rad) */
  eye: { x: number; y: number; r: number; proud: number; splay: number };
  /** the brow (left): pivot x, y (z on the face), length, thickness, arch, tilt (+ = outer end up) */
  brow: { x: number; y: number; len: number; th: number; arch: number; tilt: number };
  /** the mouth centre height and half width */
  mouth: { y: number; hw: number };
  iris: number;
  irisA: number;
  pupilA: number;
  skin: number;
  blush: number;
  blushAmt: number;
  lip: number;
  lipAmt: number;
  /** stubble amount and colour (0 = clean) */
  stubble: number;
  stubbleCol: number;
  /** lid rest: upper lid edge angle (rad above the gaze line), lower */
  lidUp: number;
  lidDown: number;
  lash: number;
  /** June's little wing at the outer corner */
  wing: number;
  /** lash thickness (sculpt units) */
  lashTh: number;
}

const ADULT_EYE = { r: 0.0285, proud: 0.22, splay: 0.1 };
/**
 * THE FAMILY: June and Felix are sister and brother, Ada is Felix's daughter. One warm brown skin, dark
 * brown-black hair, the same dark-brown eyes, and a shared button nose and brow line (the user's note,
 * 2026-10-08). Mr. Okafor, the neighbour, isn't family.
 */
export const FAMILY = { skin: 0xcf8a5c, hair: 0x2a1a14, brow: 0x2a1a14, lash: 0x1e1410, iris: 0x4a2c1a, blush: 0xe47a66, lip: 0xc8705e, stubble: 0x2a1c16 };

export const FACE: Record<CharId, FaceSpec> = {
  june: {
    // (anim-r3, the human head: a narrower skull, the eyes at mid-height and larger, a heart-shaped lower face with a small
    // chin; the forms over these are sculpt-face.ts HEAD2. Was cranium c [0, 0.162, -0.014] r [0.135, 0.146, 0.132], jaw c [0,
    // 0.094, 0.028] r [0.105, 0.074, 0.094], chin c [0, 0.043, 0.062] r [0.043, 0.03, 0.042] k 0.044, cheek c [0.058, 0.084,
    // 0.068] r [0.049, 0.04, 0.045] k 0.032, nose y 0.095, ear c [0.127, 0.114, -0.014] r [0.0105, 0.024, 0.017], eye x 0.056
    // y 0.127 r 0.0325, brow x 0.058 y 0.18 len 0.044 th 0.0066, mouth y 0.06 hw 0.03: the designer toy's balloon)
    // (the second pass, the director's review of the first heads: the eyes smaller and nearer each other (x 0.055, r 0.04: she
    // stared), the skull narrower (0.119), the cheeks fuller and lower so the face is one soft egg from cheekbone to chin (c
    // [0.047, 0.106, 0.064] r [0.044, 0.04, 0.042] left hollows beside the mouth), the mouth higher and smaller (y 0.068, hw
    // 0.029), a rounder nose tip, the brow thicker and nearer the eye (y 0.188, th 0.0058))
    // (the third pass, the director's second review: "too wide and flat, a broad disc with the eyes out at its edges": the
    // skull, cheeks and jaw about 10% narrower (cranium r.x 0.113, jaw 0.083, cheek c.x 0.041 r.x 0.044), the eyes one eye-width
    // apart, the mouth wider (hw 0.027) and a little higher)
    // (the fourth pass, the director's third review: "the lower face still reads puffy", "the cheek on the shadow side bulges out
    // past the eye", "the forehead tall and flat": the cheek's mass smaller, higher and further back (c [0.037, 0.101, 0.06] r [0.04,
    // 0.046, 0.043]), the jaw narrower and less deep (r [0.075, 0.077, 0.086]), a smaller chin, the skull's top lower so the
    // forehead rounds back (r.y 0.132))
    cranium: { c: [0, 0.168, -0.012], r: [0.103, 0.123, 0.127] },
    // (the lower face 5 mm shorter: jaw c.y 0.098, chin c.y 0.04, mouth y 0.074 read as a long wide jaw under a low mouth)
    // (r3:face2, the soft heart: cheek c [0.035, 0.108, 0.057] r [0.036, 0.04, 0.04] was flat under the eyes; the cheeks fuller and
    // forward (not outward) down to the mouth's level. The jaw at r.x 0.066 made a straight V from cheekbone to chin in
    // three-quarter; at 0.07 with the chin up the outline rounds into the chin)
    // (jaw c.y 0.102 r.y 0.076, chin c [0, 0.046, 0.071], mouth y 0.077: measured in eye-widths against ref_073 the chin hung a
    // centimetre low under a mouth a little high, a long narrow lower face; the chin up, the mouth 2 mm down)
    jaw: { c: [0, 0.104, 0.02], r: [0.07, 0.071, 0.082], k: 0.05 },
    chin: { c: [0, 0.053, 0.07], r: [0.024, 0.024, 0.028], k: 0.04 },
    cheek: { c: [0.034, 0.109, 0.061], r: [0.037, 0.042, 0.04], k: 0.036 },
    nose: { y: 0.104, r: [0.011, 0.01, 0.0105], k: 0.012, lift: 0.003 },
    ear: { c: [0.099, 0.128, -0.012], r: [0.0095, 0.027, 0.018] },
    // (r3:face2: r 0.0395: a larger ball in an opening of the same width (HEAD2.eye in / out): a taller eye and a larger iris)
    // (r3:face3: x 0.044 r 0.042 with HEAD2.eye in 0.6 / out 0.64: each eye 0.24 of the face's width against ref_073's 0.31; the
    // director: widen them toward 0.29, nine-tenths of an eye-width between them. Step 1: 0.26, and the stop: x 0.0505 r 0.047 with in 0.64 / out 0.7, 0.28, put the far eye's outer corner on the face's outline in
    // three-quarter and the shut lid's mound past it; x 0.0485 r 0.046 with 0.63 / 0.68, 0.27, still bulged the outline in a blink)
    eye: { x: 0.047, y: 0.146, ...ADULT_EYE, r: 0.045, proud: 0.135 },
    // (r3:face2: arch 0.007: a soft arch over the taller eye) (r3:face3: x 0.048, out with the eye)
    brow: { x: 0.051, y: 0.18, len: 0.064, th: 0.0068, arch: 0.0105, tilt: -0.02 },
    mouth: { y: 0.075, hw: 0.034 },
    iris: FAMILY.iris,
    // (r3:face: 0.6 and 0.24 on the old 0.0325 ball; the same iris on the larger ball, white either side of it)
    // (r3:face2: 0.36 under a lash line at 0.30; the almond is taller now and the iris fills it from lid to lid)
    irisA: 0.375,
    pupilA: 0.16,
    skin: FAMILY.skin,
    blush: FAMILY.blush,
    blushAmt: 0.3,
    lip: FAMILY.lip,
    lipAmt: 0.6,
    stubble: 0,
    stubbleCol: 0,
    // (awake: her upper lids rest just above the irises; tiredness comes from the tags, briefly)
    // (r3:face: 0.74 and -0.64 on the toy's round eye; now the lash line and the lower lid's rim inside the almond, sculpt-face.ts HEAD2.eye)
    // (the upper lid over the top fifth of the iris, the lower lid up to it: wider, 0.45 and -0.43, she stared)
    // (r3:face2: 0.25 and -0.36 read small and heavy with a pale band under the iris; the lash line a little under the iris's top, the lower rim at its bottom)
    lidUp: 0.31,
    lidDown: -0.285,
    lash: FAMILY.lash,
    wing: 1,
    lashTh: 0.0013,
  },
  felix: {
    // (anim-r3, the human head, as June's: a longer face, a broader jaw and chin. Was cranium c [0, 0.152, -0.008] r [0.14,
    // 0.14, 0.134], jaw c [0, 0.087, 0.026] r [0.122, 0.079, 0.1], chin c [0, 0.039, 0.058] r [0.074, 0.04, 0.053] k 0.04,
    // cheek c [0.062, 0.082, 0.066] r [0.05, 0.04, 0.045], nose y 0.094, ear c [0.134, 0.112, -0.012] r [0.011, 0.025, 0.018],
    // eye x 0.057 y 0.126 r 0.031, brow x 0.059 y 0.177 len 0.048 th 0.0082, mouth y 0.056 hw 0.034)
    cranium: { c: [0, 0.166, -0.01], r: [0.118, 0.132, 0.13] },
    // (the third pass: a longer face and a stronger chin, the reference's; jaw c.y 0.09 r [0.103, 0.08, 0.092], chin c [0, 0.036,
    // 0.07] r [0.05, 0.03, 0.038] made a round moon of his face)
    // (r3:face2: jaw c.y 0.085 r [0.097, 0.084, 0.092], chin c [0, 0.028, 0.071] r [0.052, 0.03, 0.038], cheek r.x 0.046, mouth y 0.055:
    // still rounder and shorter than ref_081's long face; the lower face 7 mm longer, the chin lower and forward, a little narrower)
    jaw: { c: [0, 0.081, 0.022], r: [0.094, 0.088, 0.092], k: 0.05 },
    chin: { c: [0, 0.02, 0.073], r: [0.05, 0.033, 0.04], k: 0.036 },
    // (r3:face3: c.x 0.05 r.x 0.044: wide at the cheekbones against ref_017 / ref_081; the mid-face a little narrower)
    cheek: { c: [0.047, 0.096, 0.062], r: [0.042, 0.046, 0.044], k: 0.032 },
    nose: { y: 0.096, r: [0.015, 0.013, 0.014], k: 0.013, lift: 0.002 },
    ear: { c: [0.115, 0.124, -0.012], r: [0.0105, 0.03, 0.02] },
    // (x 0.049 r 0.034 after the first review, which was June's: against ref_017 his eyes were small and wide-set)
    eye: { x: 0.047, y: 0.146, ...ADULT_EYE, r: 0.037, proud: 0.15 },
    brow: { x: 0.051, y: 0.18, len: 0.064, th: 0.0088, arch: 0.005, tilt: -0.01 },
    mouth: { y: 0.052, hw: 0.035 },
    iris: FAMILY.iris,
    // (r3:face: 0.58 and 0.23 on the old 0.031 ball)
    irisA: 0.37,
    pupilA: 0.155,
    skin: FAMILY.skin,
    blush: FAMILY.blush,
    blushAmt: 0.16,
    lip: FAMILY.lip,
    lipAmt: 0.3,
    stubble: 0.9,
    stubbleCol: FAMILY.stubble,
    // (r3:face: 0.66 and -0.62 on the toy's round eye)
    lidUp: 0.27,
    lidDown: -0.35,
    lash: FAMILY.lash,
    wing: 0,
    lashTh: 0.0009,
  },
  okafor: {
    // (r3:cast, the human head, as Felix's (the forms over these are sculpt-face.ts HEAD2.okafor): an older man, a rounder skull,
    // a fuller lower face and soft cheeks, a broad nose, eyes set a little deeper under heavier lids. Was the toy's: cranium c [0,
    // 0.15, -0.01] r [0.138, 0.138, 0.134], jaw c [0, 0.08, 0.026] r [0.13, 0.088, 0.104] k 0.055, chin c [0, 0.03, 0.058] r [0.07,
    // 0.046, 0.054] k 0.045, cheek c [0.064, 0.074, 0.068] r [0.054, 0.046, 0.046] k 0.034, nose y 0.086 r [0.022, 0.017, 0.016] k
    // 0.016 lift 0, ear c [0.136, 0.108, -0.012] r [0.0125, 0.028, 0.019], eye x 0.058 y 0.122 r 0.0285, brow x 0.06 y 0.168 len
    // 0.056 th 0.011 arch 0.007 tilt -0.1, mouth y 0.05 hw 0.036, irisA 0.58, pupilA 0.22, lidUp 0.3, lidDown -0.54)
    cranium: { c: [0, 0.166, -0.01], r: [0.12, 0.13, 0.131] },
    jaw: { c: [0, 0.084, 0.022], r: [0.097, 0.086, 0.094], k: 0.052 },
    chin: { c: [0, 0.028, 0.07], r: [0.054, 0.034, 0.04], k: 0.04 },
    cheek: { c: [0.05, 0.091, 0.062], r: [0.046, 0.048, 0.045], k: 0.034 },
    // (r [0.0185, 0.0145, 0.015] k 0.014 with HEAD2 proj 0.031: a ball on the face's front, a clown's; lower, wider, blended wide)
    nose: { y: 0.097, r: [0.0165, 0.0125, 0.0125], k: 0.019, lift: 0.0 },
    ear: { c: [0.118, 0.122, -0.012], r: [0.0115, 0.033, 0.021] },
    eye: { x: 0.047, y: 0.146, ...ADULT_EYE, r: 0.036, proud: 0.125 },
    brow: { x: 0.051, y: 0.18, len: 0.062, th: 0.0092, arch: 0.006, tilt: -0.045 },
    mouth: { y: 0.055, hw: 0.036 },
    iris: 0x3a2214,
    irisA: 0.37,
    pupilA: 0.155,
    skin: 0x9a623f,
    blush: 0xb85a44,
    blushAmt: 0.1,
    lip: 0x8a4c3c,
    lipAmt: 0.25,
    // (clean-shaven on the human head: the toy's painted grey dots, stubble 1, read as a pale patch round his mouth)
    stubble: 0,
    stubbleCol: 0xb8b2aa,
    // (heavier lids: the lash line lower over the iris than Felix's 0.27)
    lidUp: 0.235,
    lidDown: -0.34,
    lash: 0x1a120e,
    wing: 0,
    lashTh: 0.0008,
  },
  ada: {
    // (r3:cast, a child's human head, on June's approach (the forms over these: sculpt-face.ts HEAD2.ada): a larger cranium and
    // forehead over a short lower face, the eyes below the head's middle and larger, a small nose, mouth and chin, round full
    // cheeks. Was the toy's: cranium c [0, 0.158, -0.008] r [0.143, 0.146, 0.134], jaw c [0, 0.094, 0.03] r [0.108, 0.07, 0.092] k
    // 0.055, chin c [0, 0.048, 0.06] r [0.046, 0.029, 0.04] k 0.045, cheek c [0.06, 0.084, 0.07] r [0.054, 0.046, 0.048] k 0.034,
    // nose y 0.097 r [0.0108, 0.009, 0.0088] k 0.011 lift 0.005, ear c [0.132, 0.114, -0.01] r [0.011, 0.023, 0.016], eye x 0.058 y
    // 0.124 r 0.036 proud 0.22, brow x 0.058 y 0.182 len 0.04 th 0.0058 arch 0.007 tilt 0, mouth y 0.064 hw 0.025, irisA 0.63,
    // pupilA 0.25, lidUp 0.7, lidDown -0.66)
    cranium: { c: [0, 0.168, -0.012], r: [0.108, 0.126, 0.13] },
    jaw: { c: [0, 0.108, 0.02], r: [0.075, 0.064, 0.081], k: 0.05 },
    chin: { c: [0, 0.064, 0.066], r: [0.024, 0.022, 0.026], k: 0.04 },
    cheek: { c: [0.038, 0.103, 0.06], r: [0.04, 0.042, 0.04], k: 0.036 },
    nose: { y: 0.106, r: [0.0095, 0.0085, 0.009], k: 0.011, lift: 0.004 },
    ear: { c: [0.104, 0.124, -0.012], r: [0.009, 0.024, 0.016] },
    // (x 0.048 r 0.047: wide-set and staring, a doll's)
    eye: { x: 0.0455, y: 0.138, r: 0.044, proud: 0.135, splay: 0.1 },
    brow: { x: 0.049, y: 0.171, len: 0.05, th: 0.0046, arch: 0.009, tilt: 0.0 },
    mouth: { y: 0.083, hw: 0.027 },
    iris: FAMILY.iris,
    irisA: 0.395,
    pupilA: 0.168,
    skin: FAMILY.skin,
    blush: FAMILY.blush,
    blushAmt: 0.42,
    lip: FAMILY.lip,
    lipAmt: 0.2,
    stubble: 0,
    stubbleCol: 0,
    // (a child's open eyes: the lash line just over the iris's top, the lower rim at its bottom)
    lidUp: 0.33,
    lidDown: -0.29,
    lash: 0x2a1a14,
    wing: 0,
    lashTh: 0.001,
  },
};

/** the lid shells: inner and outer radius as multiples of the eyeball radius (the upper lid rides just outside the lower) */
export const LID = { inner: 1.016, outer: 1.078, lowerInner: 1.006, lowerOuter: 1.066 };

// ------------------------------------------------------------------ hands
export { HAND_BONES, type HandBone } from './hands.ts';
// (the five-finger hand, its bones, sculpt and posing: hands.ts. HAND below is the old three-finger hand's numbers, kept
// only while qa.ts and look.ts still read them; nothing in the cast uses it)
/** @deprecated the old three-finger hand (hands.ts is the hand now) */
export const HAND = {
  palm: { w: 0.022, len: 0.046, th: 0.0115 },
  fingers: [
    { x: 0.0138, z: 0.05, l1: 0.024, l2: 0.021, r: 0.0082 },
    { x: 0.0, z: 0.052, l1: 0.026, l2: 0.022, r: 0.0084 },
    { x: -0.0138, z: 0.048, l1: 0.022, l2: 0.019, r: 0.0078 },
  ],
  thumb: { root: [0.018, -0.004, 0.012] as V3, l1: 0.022, l2: 0.019, r: 0.0096 },
  bindCurl: 0.35,
  thumbDir: norm([0.6, -0.3, 0.75]) as V3,
  thumbBend: 0.3,
};
