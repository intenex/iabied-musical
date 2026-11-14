import type { MouthShape } from './materials.ts';

/**
 * DESIGNER TOY · THE FACE'S CHANNELS: the instrument's keys. Pure (no DOM, no three.js): the worker bakes the face's
 * shapes from these names (sculpt-face.ts), and ToyFace (face.ts) plays them.
 *
 * ── THE CHANNEL API (FacePose.ch, perform.ts sets them) ─────────────────
 *   Each channel is a weight, 0 = rest, 1 = the full shape (a little past 1 is allowed; under 0 is clamped to 0).
 *   They add: the face sums FacePose.mouth (the old MouthShape, mapped by mouthToCh), FacePose.brows (browsToCh),
 *   FacePose.lids / squint, and then FacePose.ch on top. L / R are the CHARACTER's left and right.
 *
 *   jaw       jawOpen (the chin swings down and back on an arc), jawFwd, jawSide (−1..1: the chin to the character's
 *             right..left)
 *   lips      mouthClose (the lips meet while the jaw is open: M/B/P over an open jaw), lipPress (pressed thin),
 *             lipPucker (forward and narrow: OO, W), lipFunnel (forward and flared open: O, SH, CH), lipRollInU /
 *             lipRollInD (rolled in over the teeth: M, the lower one for F/V), lipTuckD (the lower lip up under the top
 *             teeth: F/V), upperLipRaiseL/R (the top teeth show), lowerLipDepressL/R (the bottom teeth show),
 *             mouthSide (−1..1: the whole mouth to the character's right..left)
 *   corners   lipCornerPullL/R (smile: up, out and back), lipCornerDepressL/R (frown), lipStretchL/R (wide, flat: E, EE,
 *             fear), dimpleL/R (the corner tucked in: a held-back smile, contempt)
 *   cheeks    cheekRaiseL/R (the cheek's apple up; it pushes the lower lid up: a real smile), cheekPuff, noseWrinkleL/R,
 *             chinRaise (the chin pushes up and bunches, the lower lip pouts: sadness, doubt, a held-back cry)
 *   eyes      squintL/R (the lower lid up), lidUpL/R (wide: the upper lid up), lidDownL/R (droop: tired, sleepy),
 *             blinkL/R
 *   brows     browInnerUpL/R (worry, sadness, pleading), browOuterUpL/R (surprise, interest), browDownL/R (down and
 *             knit: anger, focus, doubt)
 *   tongue    tongueUp (the tip to the top teeth: L, D, T, N), tongueOut (the tip between the teeth: TH)
 *   flesh     fleshY (−1..1: the cheeks, jowls and the mouth's corners as one soft mass, up..down; the face sets it from
 *             FacePose.lag, the head's follow-through, so the cheeks jiggle on a laugh's pulses and settle after a stop)
 *
 *   VISEME_CH: each mouth shape as channel weights (closed, A, E, I, O, AW, U, MBP, FV, L, TONGUE, TH, S, R, W, UL, CH, UH, smile, laugh).
 *   Helpers: zeroCh(), addCh(acc, ch, w), mixCh(a, b, u), mouthToCh(MouthShape), browsToCh(brows), clampCh().
 */

/**
 * look-dev (pixar-lips r1, docs/research/lipsync-pro.md §3): `&toyoff=name,...` (node: TOY_OFF=name,...) plays the named
 * lip-sync changes off, for a before/after from one build; `lipsr1` turns every one of them off (main's lip-sync as it was).
 * The names: cornerside (L3, lipsync.ts CORNER_SIDE), accents (L1, ACCENTS), pauseopen (L2, PAUSE_OPEN), tonguelips (L4,
 * TONGUE_LIPS), upperteeth (L6, UPPER_TEETH below), anticipate (L9, ANTICIPATE), softramps (L10, SOFT_RAMPS), talksmile (L8,
 * face.ts TALK_SMILE), studio (L0, lipsync.ts STUDIO: the lead and the retuned L1/L3/L9/L10), phones (L12, PHONES: the dictionary's
 * sounds and stress), phonetime (L7, PHONETIME: the consonants at the CTC letters' times),
 * peel (L11, lipsync.ts PEEL: a closure's lips part from the middle), stresstime (acting.ts STRESS_TIME: a word's accent on its
 * stressed syllable). Round 2 (pixar-lips r2; `lipsr2` all of them, and `lipsr1` with them): syllabic (lipsync.ts SYLLABIC: a
 * syllabic l, n or 'd's own beat), letters (LETTERS: "a.m." said by its letters), numbers (NUMBERS: digits said as words),
 * wordspan (WORD_SPAN: a word the aligner misplaced, at the voice's time), spell2 (SPELL2: n + soft g, ss + u, two heteronyms)
 */
const LIPS_OFF = new Set(
  ((typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyoff') : (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.TOY_OFF) ?? '').split(',').filter(Boolean),
);
/** is the lip-sync change `name` on (LIPS_OFF) */
export const lipsOn = (name: string) => !LIPS_OFF.has(name) && !LIPS_OFF.has('lipsr1');
/**
 * SCULPT SWITCHES (anim-r3, r3-lips): is the mouth-sculpt change `name` on. The face is baked in workers, which don't see
 * the page's query: bake.ts posts it with each job and worker.ts keeps it in globalThis.__toyQuery, so this is read when
 * a shape is built, never at module load (sculpt-face.ts reads its switched constants through getters). `&toyoff=name`
 * (node: TOY_OFF) plays the sculpt as before; `lipsr3` (and `lipsr2`, `lipsr1`) turns every one of this round's off. The
 * names: teethlow (sculpt-face.ts TEETH: the upper teeth's edge lower, so their lower half shows in an open mouth),
 * jawbox (JAW.ell: a rounded-rectangle opening), tonguerest (face.ts TONGUE_REST: the resting tongue lower and back),
 * tonguedim (face.ts TONGUE_DIM: the tongue in the mouth's shade), lipbow (sculpt-face.ts LIP_BOW: the lifted top lip's bow),
 * teethlit (face.ts TEETH_LIT: the teeth lit in an open rounding)
 */
let sculptQ: string | undefined, sculptOff = new Set<string>();
export const sculptOn = (name: string) => {
  const g = globalThis as { __toyQuery?: string; process?: { env?: Record<string, string | undefined> } };
  const q = g.__toyQuery ?? (typeof location !== 'undefined' ? location.search : '?toyoff=' + (g.process?.env?.TOY_OFF ?? ''));
  if (q !== sculptQ) {
    sculptQ = q;
    sculptOff = new Set((new URLSearchParams(q).get('toyoff') ?? '').split(',').filter(Boolean));
  }
  return !sculptOff.has(name) && !sculptOff.has('lipsr3') && !sculptOff.has('lipsr2') && !sculptOff.has('lipsr1');
};

export const CHANNELS = [
  'jawOpen', 'jawFwd', 'jawSide',
  'mouthClose', 'lipPress', 'lipPucker', 'lipFunnel', 'lipRollInU', 'lipRollInD', 'lipTuckD',
  'upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR', 'mouthSide',
  'lipCornerPullL', 'lipCornerPullR', 'lipCornerDepressL', 'lipCornerDepressR', 'lipStretchL', 'lipStretchR', 'dimpleL', 'dimpleR',
  'cheekRaiseL', 'cheekRaiseR', 'cheekPuff', 'noseWrinkleL', 'noseWrinkleR', 'chinRaise',
  'squintL', 'squintR', 'lidUpL', 'lidUpR', 'lidDownL', 'lidDownR', 'blinkL', 'blinkR',
  'browInnerUpL', 'browInnerUpR', 'browOuterUpL', 'browOuterUpR', 'browDownL', 'browDownR',
  'tongueUp', 'tongueOut',
  'fleshY',
] as const;
export type Channel = (typeof CHANNELS)[number];
export type Channels = Record<Channel, number>;
/** the channels a FacePose may set (any subset) */
export type ChannelPose = Partial<Channels>;
/** channels that run −1..1 (the rest clamp at 0 below) */
export const SIGNED: ReadonlySet<Channel> = new Set<Channel>(['jawSide', 'mouthSide', 'fleshY']);
/** the most any channel may reach (a little past the sculpted shape, for accents) */
export const CH_MAX = 1.3;

export function zeroCh(): Channels {
  const o = {} as Channels;
  for (const k of CHANNELS) o[k] = 0;
  return o;
}
/** acc += ch × w (in place; returns acc) */
export function addCh(acc: Channels, ch: ChannelPose, w = 1): Channels {
  for (const k in ch) acc[k as Channel] += (ch[k as Channel] ?? 0) * w;
  return acc;
}
/** a blend of two channel poses (missing channels count as 0) */
export function mixCh(a: ChannelPose, b: ChannelPose, u: number): ChannelPose {
  const o: ChannelPose = {};
  for (const k in a) o[k as Channel] = (a[k as Channel] ?? 0) * (1 - u);
  for (const k in b) o[k as Channel] = (o[k as Channel] ?? 0) + (b[k as Channel] ?? 0) * u;
  return o;
}
/** each channel into its range (in place) */
export function clampCh(c: Channels): Channels {
  for (const k of CHANNELS) c[k] = Math.max(SIGNED.has(k) ? -1 : 0, Math.min(SIGNED.has(k) ? 1 : CH_MAX, c[k]));
  return c;
}
/** both sides of a sided channel at once: both('lipCornerPull', 0.6) → { lipCornerPullL: 0.6, lipCornerPullR: 0.6 } */
export function both(name: string, w: number, wR = w): ChannelPose {
  return { [`${name}L`]: w, [`${name}R`]: wR } as ChannelPose;
}

/**
 * THE VISEMES as channels (a mouth shape for each sound): the jaw does the work on open vowels, the lips shape the rest.
 * A, E, I: ah, eh, ee; O: oh; U: oo; MBP: the lips shut and pressed; FV: the lower lip tucked under the top teeth; L: the
 * tongue up behind the teeth; TH: the tongue tip between them; S: the teeth together, the lips apart; R: a half pucker;
 * W: a tight pucker; CH: sh / ch / j, the lips flared forward.
 */
export const VISEME_CH = {
  closed: {},
  A: { jawOpen: 0.85, upperLipRaiseL: 0.3, upperLipRaiseR: 0.3, lowerLipDepressL: 0.2, lowerLipDepressR: 0.2 },
  // (E, I and S gentler, run 4: at stretch 0.45/0.7/0.4 with the lips 0.3-0.35 off the teeth, every "ee" and "s" was a wide,
  // toothy grin; the user, 2026-10-19: "mouth sizes gentle, not big and toothy")
  E: { jawOpen: 0.38, ...both('lipStretch', 0.3), ...both('upperLipRaise', 0.2), ...both('lipCornerPull', 0.1), ...both('lowerLipDepress', 0.18) },
  I: { jawOpen: 0.2, ...both('lipStretch', 0.45), ...both('upperLipRaise', 0.22), ...both('lipCornerPull', 0.15), ...both('lowerLipDepress', 0.2) },
  O: { jawOpen: 0.4, lipFunnel: 1, lipPucker: 0.6 },
  // (AW: the short o of a closed syllable, "job", "not", "wrong": the jaw down, the lips a little rounded, an open oval; as
  // O, the jaw was cut by the rounding and "job" was a 2-3 px slit, critic r10 at 01 40.13)
  AW: { jawOpen: 0.75, lipFunnel: 0.45, lipPucker: 0.12, ...both('upperLipRaise', 0.18), ...both('lowerLipDepress', 0.22) },
  // (OO and W part the lips in a small round hole, FUNNEL: closed, a pucker read as a flat slot from the side, critic r8 at
  // 01 40.97 "sure", 41.80 "we're")
  U: { jawOpen: 0.06, lipPucker: 1.05, lipFunnel: 0.6 },
  MBP: { mouthClose: 1, lipPress: 0.6, lipRollInU: 0.25, lipRollInD: 0.25 },
  FV: { jawOpen: 0.06, lipTuckD: 1, ...both('upperLipRaise', 0.6), ...both('lipStretch', 0.2) },
  L: { jawOpen: 0.32, tongueUp: 1, ...both('upperLipRaise', 0.25), ...both('lipStretch', 0.15) },
  // (TONGUE: T/D/N/L as the tongue alone, the lips left to the vowels round them (lipsync.ts TONGUE_LIPS, L4): as L, a quarter of
  // all the lip keys lifted the top lip and stretched the mouth on every t, d, n and l, and "Don't" lost its rounding on the n't)
  TONGUE: { jawOpen: 0.32, tongueUp: 1 },
  TH: { jawOpen: 0.22, tongueOut: 1, ...both('upperLipRaise', 0.25) },
  S: { jawOpen: 0.05, ...both('lipStretch', 0.25), ...both('upperLipRaise', 0.18), ...both('lowerLipDepress', 0.18) },
  // (pucker 0.55: an R rounds loosely and never seals, face-rig SEAL from 0.6; at 0.8 the r of "years" sealed the mouth
  // over the vowel round it, critic r13 at 19 51.98-52.32)
  R: { jawOpen: 0.2, lipPucker: 0.55, lipFunnel: 0.55 },
  W: { jawOpen: 0.05, lipPucker: 1.15, lipFunnel: 0.35 },
  // (UL: the lax oo of "good", "book", "look" (lipsync.ts SPELL.ooLax): the lips loosely rounded, the corners in, a soft oval.
  // As U, "Good" (18 22.6) was a solid dark keyhole; as R (pucker 0.55, under SEAL.from) not rounded at all, a wide toothy "eh"
  // (run 8). Look-dev: `&toyul=jawOpen,pucker,funnel`)
  UL: { jawOpen: 0.08, lipPucker: 0.7, lipFunnel: 0.4 },
  CH: { jawOpen: 0.14, lipFunnel: 1, lipPucker: 0.5, ...both('upperLipRaise', 0.2) },
  // (UH: the relaxed "uh" of an unstressed vowel, a schwa (lipsync.ts ACCENTS, L1): the lips loose, parted by the jaw, a hint of
  // the top lip; no stretch, no corner pull. "the", "-ing", "-lions" carried E's and I's stretch, a small grin on every small word)
  UH: { jawOpen: 0.26, ...both('upperLipRaise', 0.1) },
  smile: { ...both('lipCornerPull', 1), ...both('cheekRaise', 0.55), ...both('squint', 0.2) },
  laugh: { jawOpen: 0.8, ...both('lipCornerPull', 1), ...both('cheekRaise', 1), ...both('upperLipRaise', 0.45), ...both('squint', 0.45) },
} satisfies Record<string, ChannelPose>;
export type VisemeCh = keyof typeof VISEME_CH;
/**
 * UPPER_TEETH (L6, pixar-lips r1): an "ee", "eh" and "s" show a soft band of the upper teeth with the lower lip over the lower
 * ones, as a young face does (Vig & Brundo 1978: the lower teeth show with age): their lowerLipDepress E 0.18 -> 0.08, I 0.2 ->
 * 0.08, S 0.18 -> 0.06 (A and AW keep theirs: an open "ah" drops the lower lip with the jaw). With both lips off the teeth
 * every "ee" and "s" bared the lower teeth too (the user, run 4: "mouth sizes gentle, not big and toothy"). `&toyoff=upperteeth`
 * off
 */
export const UPPER_TEETH = { on: lipsOn('upperteeth'), E: 0.08, I: 0.08, S: 0.06 };
if (UPPER_TEETH.on) for (const v of ['E', 'I', 'S'] as const) Object.assign(VISEME_CH[v], both('lowerLipDepress', UPPER_TEETH[v]));
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyul') : null;
  const v = q?.split(',').map(Number);
  if (v && v.length === 3 && v.every(Number.isFinite)) Object.assign(VISEME_CH.UL, { jawOpen: v[0], lipPucker: v[1], lipFunnel: v[2] });
}

/**
 * the old MouthShape (materials.ts: open, wide, smile, round, press, fv, teeth, tongue) as channels, so every mouth
 * track keeps working: open → the jaw; wide → stretch (− pucker); smile → corner pull and the cheeks (− the corners down);
 * round → funnel and pucker; press → the lips shut and pressed; fv → the lower lip tucked; teeth → the top lip up;
 * tongue → the tongue up behind the teeth
 */
export function mouthToCh(m: MouthShape, acc: Channels = zeroCh()): Channels {
  const pos = (x: number) => Math.max(0, x);
  const smile = m.smile, wide = m.wide;
  acc.jawOpen += m.open * 0.85;
  acc.lowerLipDepressL += m.open * 0.15;
  acc.lowerLipDepressR += m.open * 0.15;
  acc.lipStretchL += pos(wide) * 0.6;
  acc.lipStretchR += pos(wide) * 0.6;
  acc.lipPucker += pos(-wide) * 0.6 + m.round * 0.45;
  acc.lipFunnel += m.round * 0.7 * Math.min(1, 0.4 + m.open * 2);
  acc.lipCornerPullL += pos(smile);
  acc.lipCornerPullR += pos(smile);
  acc.cheekRaiseL += pos(smile - 0.2) * 0.6;
  acc.cheekRaiseR += pos(smile - 0.2) * 0.6;
  acc.lipCornerDepressL += pos(-smile) * 1.2;
  acc.lipCornerDepressR += pos(-smile) * 1.2;
  acc.mouthClose += m.press;
  acc.lipPress += m.press * 0.6;
  acc.lipTuckD += m.fv;
  acc.upperLipRaiseL += m.teeth * 0.3 * Math.min(1, m.open * 3 + m.fv);
  acc.upperLipRaiseR += m.teeth * 0.3 * Math.min(1, m.open * 3 + m.fv);
  acc.tongueUp += m.tongue * 0.6 * Math.min(1, m.open * 2);
  return acc;
}

/** the old BrowPose (raise, worry, angry) for each brow as channels */
export function browsToCh(b: { L?: { raise?: number; worry?: number; angry?: number }; R?: { raise?: number; worry?: number; angry?: number } } | undefined, acc: Channels = zeroCh()): Channels {
  for (const s of ['L', 'R'] as const) {
    const p = b?.[s] ?? {};
    const raise = p.raise ?? 0, worry = p.worry ?? 0, angry = p.angry ?? 0;
    acc[`browInnerUp${s}`] += Math.max(0, raise) * 0.8 + worry;
    acc[`browOuterUp${s}`] += Math.max(0, raise) - worry * 0.25;
    acc[`browDown${s}`] += Math.max(0, -raise) * 0.8 + angry;
  }
  return acc;
}

// ------------------------------------------------------------------ the shapes the channels play (baked by sculpt-face.ts)
/**
 * THE MORPH TARGETS on the face mesh (and the brows), in this order (sculpt-face.ts bakes them, face.ts plays them).
 * Most are a channel of the same name; the jaw is an arc, so it's two targets each (A × w, B × w², the rotation's
 * quadratic fit): jawA/jawB carry the chin and the jaw, lipJawA/lipJawB the lower lip and the lips' curl as they part
 * (× (1 − mouthClose): with the lips held shut, the chin still drops). sealA/sealB take the lips' sides back out of
 * the jaw's parting under a pucker (× the lips' share, × SEAL of lipPucker), sealF out of the funnel's (× lipFunnel), and
 * sealH (× SEAL × (1 − mouthClose)) parts the middle in a small round hole: an OO opens in a round hole, not a slot across the mouth.
 */
export const MORPHS = [
  'jawA', 'jawB', 'lipJawA', 'lipJawB', 'jawFwd', 'jawSide',
  'lipPress', 'lipPucker', 'lipFunnel', 'lipRollInU', 'lipRollInD', 'lipTuckD',
  'upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR', 'mouthSide',
  'lipCornerPullL', 'lipCornerPullR', 'lipCornerDepressL', 'lipCornerDepressR', 'lipStretchL', 'lipStretchR', 'dimpleL', 'dimpleR',
  'cheekRaiseL', 'cheekRaiseR', 'cheekPuff', 'noseWrinkleL', 'noseWrinkleR', 'chinRaise', 'squintL', 'squintR',
  'browInnerUpL', 'browInnerUpR', 'browOuterUpL', 'browOuterUpR', 'browDownL', 'browDownR',
  'sealA', 'sealB', 'sealF', 'sealH', 'fleshY',
] as const;
/**
 * THE PUCKER'S SEAL (SEAL): how much of the jaw's parting a pucker takes back at the lips' sides (sculpt-face.ts
 * PUCKER.sealW: outside the middle hole), eased from `from` to `full` of lipPucker. With the jaw open even 0.03, a pucker
 * parted across the whole mouth, a lens-shaped slot with whiskers to the corners (critic r8: "a flat slot" at 01 40.97).
 * `open` [from, to, by]: as jawOpen goes from `from` to `to` the seal gives way by `by`
 */
// (open [0.12, 0.35, 1]: from [0.2, 0.55, 0.9] a W going into an open vowel ("want", "years") held a sealed keyhole over
// the vowel's opening, a black smear in 12's light, critic r13 at 12 11.88-11.96 and 19 51.98-52.32)
// (mid: under a seal the lips' middle takes only (1 - mid x seal) of the jaw's parting as well, and the sides' take-back
// with it, so they stay met: with all of it, a full pucker over a jaw at 0.15-0.21 ("Don't" 16 30.8-31.1, "sure" 01
// 40.87-41.07) dropped the lower lip under a flat upper one, a dark D cut in the face, review r8; the chin still drops)
export const SEAL = { from: 0.6, full: 0.8, open: [0.12, 0.35, 1] as [number, number, number], mid: 0.6 };
// (look-dev: &toysealmid=k)
const SEAL_MID = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toysealmid') : null;
  return q !== null && Number.isFinite(+q) ? +q : SEAL.mid;
})();
const ss01 = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};
/** how sealed a pucker's sides are (0..1, SEAL) */
export function sealOf(lipPucker: number) {
  const sl = Math.max(0, Math.min(1, (lipPucker - SEAL.from) / (SEAL.full - SEAL.from)));
  return sl * sl * (3 - 2 * sl);
}
export type Morph = (typeof MORPHS)[number];

/**
 * PUCKER_BARE (anim-r3, lips3; the second checker's "June's oo reads as a black hole in the face", 03 at 22, 07 at 26, 16 at
 * 26): lips drawn in to a pucker don't bare the teeth as well. Where a W or an OO met a raised top lip (the speech's "ee"
 * beside it, or an intense attitude's: "everyone" 16 26.13, pucker 1.0 under a raise of 0.46 and more from the expression)
 * the raise held the pucker's sides apart: a black wedge a third of the mouth wide, off to one side in a three-quarter
 * view, then a bar of teeth. From a pucker of `from` to `full` the top lip's raise, the lower lip's pull-down and the
 * stretch ease out by `k`, whichever layer asked for them. `&toyoff=puckerbare` off
 */
export const PUCKER_BARE = { on: sculptOn('puckerbare'), from: 0.45, full: 0.8, k: 0.8, parts: new Set<string>(['upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR', 'lipStretchL', 'lipStretchR']) };
/** each morph target's weight for a channel pose (the jaw's arc and mouthClose folded in); `peel` (0..1, lipsync.ts PEEL)
 *  seals the lips' sides as a pucker does while a closure lets go, so the middle parts first */
export function morphWeights(c: Channels, out: number[] = new Array(MORPHS.length).fill(0), peel = 0): number[] {
  const w = c.jawOpen, keep = 1 - Math.min(1, c.mouthClose);
  // (the seal gives way as the jaw opens wide, SEAL.open: sealed, a dropped jaw under a pucker opened a tall narrow slot,
  // 12 at 11.96 "want"; let go, the sides part with it into a rounder O; and PEEL's with it: only a small opening peels)
  const seal = Math.max(sealOf(c.lipPucker), peel) * (1 - SEAL.open[2] * ss01((w - SEAL.open[0]) / (SEAL.open[1] - SEAL.open[0])));
  // (SEAL.mid: the lips' parting held back under the seal, middle and sides alike)
  const lipK = keep * (1 - SEAL_MID * seal);
  // r3:lips3 (PUCKER_BARE)
  const bare = PUCKER_BARE.on ? 1 - PUCKER_BARE.k * ss01((c.lipPucker - PUCKER_BARE.from) / (PUCKER_BARE.full - PUCKER_BARE.from)) : 1;
  MORPHS.forEach((m, i) => {
    switch (m) {
      case 'sealA': out[i] = w * lipK * seal; break;
      case 'sealB': out[i] = w * w * lipK * seal; break;
      case 'sealF': out[i] = c.lipFunnel * seal; break;
      case 'sealH': out[i] = seal * keep; break;
      case 'jawA': out[i] = w; break;
      case 'jawB': out[i] = w * w; break;
      case 'lipJawA': out[i] = w * lipK; break;
      case 'lipJawB': out[i] = w * w * lipK; break;
      default: out[i] = bare < 1 && PUCKER_BARE.parts.has(m) ? c[m] * bare : c[m];
    }
  });
  return out;
}
