import * as THREE from 'three';
import { FACE, LID, type CharId } from './rig.ts';
import { animOn } from './anim.ts';
import type { FaceAnchors } from './sculpt-face.ts';
import { zeroCh, addCh, clampCh, mouthToCh, browsToCh, morphWeights, sealOf, SEAL, lipsOn, sculptOn, MORPHS, type ChannelPose, type Channels } from './face-rig.ts';
import { mouthFrame, tonguePivot, JAW, MOUTH, TONGUE, MOUTH_BAG, PUCKER, FUNNEL, BROW_FIT, BROW2, HEAD2, LID2 } from './sculpt-face.ts';
import { asLid, faceUniforms, setMouth, MOUTH_REST, type FaceUniforms, type MouthShape, type VinylOpts } from './materials.ts';
import { eyeMaterial, paintLid, lashFringe, tuckWing, browHair, LASH_VINYL, BROW_VINYL, BROW_COLOR, BROW_HAIR, type EyeLights } from './eyes.ts';

/**
 * DESIGNER TOY · THE FACE: the instrument the acting plays. ToyCharacter (character.ts) builds one ToyFace on its head
 * and hands it the FacePose every pose; the face's sculpts are sculpt-face.ts, its shaders materials.ts.
 *
 * ── THE FACE'S INPUTS (FacePose; perform.ts builds them) ─────────────────
 *   look, headLook, headTakes, headFollow, behind, pitchMax, head   where the head and eyes turn (character.ts poses the head)
 *   eyes {x, y}, blink, lids (droop; − = wide), squint             the eyes and lids (aimEyes, within EYE_TURN)
 *   brows {L, R} ({raise, worry, angry})                           the brows
 *   mouth (MouthShape)                                              visemes in VISEMES, a timed track via mouthAt
 *   ch (ChannelPose)                                                the FACS-style channels (face-rig.ts), on top of the rest
 *   Helpers: blinkAt, mouthAt, lerpMouth, addMouth.
 *
 * ── THE RIG ──────────────────────────────────────────────────────────────
 *   ToyFace.skinMaterials(wear)   the face's skin and lid materials (the mouth lives in the face material's uniforms)
 *   ToyFace.build(geo, wear, rigid, lidM)  the eyes (ball, lids, lash) and brows on the head group
 *   ToyFace.pose(face, lookFig)   aims the eyes, sets the lids, brows and mouth (pure: nothing carried between calls)
 *   ToyFace.eyesFor(camera)       the eyes turned for the lens that draws them (EYE_TURN), from each piece's onBeforeRender
 *   ToyFace.lightEyes(L)          this frame's lights for the eye shader
 */

// ------------------------------------------------------------------ poses
export interface BrowPose {
  raise?: number;
  worry?: number;
  angry?: number;
}
export interface FacePose {
  look?: THREE.Vector3 | null;
  /** what the head turns to, if not `look` (the eyes always take `look`): a little behind it, the head follows the eyes */
  headLook?: THREE.Vector3 | null;
  /** how much of what the eyes can't turn in their sockets the head turns (EYE_TURN; 0-1, default 1): 0 for a glance that is the eyes' alone */
  headTakes?: number;
  headFollow?: number;
  /**
   * walking (0-1): a look round behind turns the head back to the front from BEHIND_FADE.walk (rad from the front) rather
   * than BEHIND_FADE.still, so it stays over the shoulder longer while the body turns under it
   */
  behind?: number;
  /** the most the look may pitch the head down (rad; reading keeps the face up, the eyes drop) */
  pitchMax?: number;
  head?: { yaw?: number; pitch?: number; roll?: number };
  eyes?: { x?: number; y?: number };
  blink?: number;
  lids?: number;
  squint?: number;
  brows?: { L?: BrowPose; R?: BrowPose };
  mouth?: MouthShape;
  /** the face's channels (face-rig.ts CHANNELS), added on top of what mouth, brows, lids and squint ask */
  ch?: ChannelPose;
  /**
   * the head's follow-through for the face's flesh (head space, metres): how far the flesh lags behind the head's motion
   * (+y: the flesh rides higher than the head, as on a sudden drop). FLESH_LAG turns it into fleshY. Pure in the pose
   */
  lag?: [number, number, number];
  /** how much the face is laughing (0..1; perform.ts's laugh): the laugh's own mouth and eyes, LAUGH_FACE */
  laugh?: number;
  /** the speech shapes' own corner pull [L, R] within `ch` (lipsync.ts lipsyncAt's `pull`): the rest of the corners' pull is
   *  the expression's, which a rounded mouth takes less of (TALK_SMILE) */
  speechPull?: [number, number];
  /** a closure letting go (lipsync.ts lipsyncAt's `peel`, 0..1): the lips' sides held a moment, the middle parting first */
  lipPeel?: number;
}

export const VISEMES = {
  closed: MOUTH_REST,
  A: { ...MOUTH_REST, open: 0.85, wide: 0.08, teeth: 0.75, tongue: 0.55 },
  E: { ...MOUTH_REST, open: 0.34, wide: 0.7, smile: 0.25, teeth: 1, tongue: 0.2 },
  I: { ...MOUTH_REST, open: 0.24, wide: 0.55, smile: 0.35, teeth: 1 },
  O: { ...MOUTH_REST, open: 0.62, round: 1, teeth: 0.25, tongue: 0.35 },
  U: { ...MOUTH_REST, open: 0.26, round: 1, wide: -0.2 },
  MBP: { ...MOUTH_REST, press: 1, wide: -0.05 },
  FV: { ...MOUTH_REST, open: 0.12, fv: 1, teeth: 1 },
  L: { ...MOUTH_REST, open: 0.45, wide: 0.2, teeth: 0.8, tongue: 0.9 },
  S: { ...MOUTH_REST, open: 0.14, wide: 0.45, smile: 0.1, teeth: 1 },
  smile: { ...MOUTH_REST, smile: 1, wide: 0.15 },
  // (the laugh: perform.ts plays it, its opening × the "ha"s' bounce; LAUGH_FACE shapes it. open 0.62, smile 1, wide 0.1, tongue
  // 0.15, run 5: at open 1, wide 0.4, tongue 0.6 June's soft, tired laugh gaped four times, a stretched bucket with the
  // tongue up; the user: "really weird and not attractive")
  laugh: { ...MOUTH_REST, open: 0.62, smile: 1, wide: 0.1, teeth: 1, tongue: 0.15 },
} satisfies Record<string, MouthShape>;
export type Viseme = keyof typeof VISEMES;

export function lerpMouth(a: MouthShape, b: MouthShape, u: number): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(a) as (keyof MouthShape)[]) o[k] = a[k] + (b[k] - a[k]) * u;
  return o;
}
export function addMouth(a: MouthShape, b: Partial<MouthShape>, w = 1): MouthShape {
  const o = { ...a };
  for (const k of Object.keys(b) as (keyof MouthShape)[]) o[k] += (b[k] ?? 0) * w;
  return o;
}

export interface MouthKey {
  t: number;
  v: Viseme | MouthShape;
  w?: number;
}
/**
 * a timed viseme track → the mouth at t, with coarticulation: every key is a target the mouth moves
 * toward (a monotone cubic through the targets, never a snap); the mouth eases to rest `rest` s
 * before the first key and after the last.
 */
export function mouthAt(t: number, keys: MouthKey[], rest = 0.12): MouthShape {
  if (!keys.length) return MOUTH_REST;
  const shape = (k: MouthKey) => {
    const s = typeof k.v === 'string' ? VISEMES[k.v] : k.v;
    return k.w === undefined ? s : lerpMouth(MOUTH_REST, s, k.w);
  };
  if (t <= keys[0].t - rest || t >= keys[keys.length - 1].t + rest * 1.6) return MOUTH_REST;
  // binary search the segment (tracks are long)
  let lo = 0, hi = keys.length - 1;
  if (t < keys[0].t) {
    const u = (t - (keys[0].t - rest)) / rest;
    return lerpMouth(MOUTH_REST, shape(keys[0]), u * u * (3 - 2 * u));
  }
  if (t >= keys[hi].t) {
    const u = (t - keys[hi].t) / (rest * 1.6);
    return lerpMouth(shape(keys[hi]), MOUTH_REST, u * u * (3 - 2 * u));
  }
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (keys[m].t <= t) lo = m;
    else hi = m;
  }
  const a = keys[lo], b = keys[hi];
  const p0 = keys[Math.max(0, lo - 1)], p3 = keys[Math.min(keys.length - 1, hi + 1)];
  const sa = shape(a), sb = shape(b), s0 = shape(p0), s3 = shape(p3);
  const h = b.t - a.t;
  const u = h > 0 ? (t - a.t) / h : 1;
  const out = { ...MOUTH_REST };
  for (const k of Object.keys(MOUTH_REST) as (keyof MouthShape)[]) {
    const y0 = s0[k], y1 = sa[k], y2 = sb[k], y3 = s3[k];
    let m1 = ((y2 - y0) / Math.max(1e-3, b.t - p0.t)) * h;
    let m2 = ((y3 - y1) / Math.max(1e-3, p3.t - a.t)) * h;
    const d = y2 - y1;
    if (d === 0) m1 = m2 = 0;
    else {
      if (m1 * d < 0) m1 = 0;
      if (m2 * d < 0) m2 = 0;
      m1 = Math.sign(m1) * Math.min(Math.abs(m1), Math.abs(d) * 3);
      m2 = Math.sign(m2) * Math.min(Math.abs(m2), Math.abs(d) * 3);
    }
    const u2 = u * u, u3 = u2 * u;
    out[k] = (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * y2 + (u3 - u2) * m2;
  }
  return out;
}

/** a natural blink: lids drop fast (70 ms), hold a beat, rise slower (170 ms) */
export function blinkAt(t: number, times: number[]) {
  let b = 0;
  for (const t0 of times) {
    const x = t - t0;
    if (x < -0.07 || x > 0.2) continue;
    if (x < 0) b = Math.max(b, 1 - (x / -0.07) ** 2);
    else if (x < 0.03) b = Math.max(b, 1);
    else b = Math.max(b, 1 - Math.pow((x - 0.03) / 0.17, 0.8));
  }
  return Math.max(0, Math.min(1, b));
}

/**
 * the eyes' aim: `converge` of the true convergence (0 aims both from between them, in parallel), and `splay` of the
 * socket's splay turned back (0 leaves the iris in the middle of its socket for a look straight ahead). The toy's eyes are
 * 16 cm apart, so aimed each from its own centre at someone 0.9 m off and turned back by the full splay, both irises sat
 * 7-12 deg in toward the nose: in a three-quarter close the far one sat at its inner corner and the pair read as cross-eyed
 * and as looking the other way (16's June at 9.9 s; at 3.0 s, near frontal, too)
 * (converge 0.75, splay 1, run 5: at 0 and 0 each eye looked along its own splayed socket, 0.1 rad out, and from its own side
 * of the head: at someone 0.85 m off the two lines of sight were 10 deg either side of them, 20 deg apart. In a three-quarter
 * close the near eye looked at the lens and the far one away past them, walleyed (11's Felix at 33.2-37.6, 19's at 44.4; the
 * director's fresh-eyes review). Now the splay is turned back (the eyes parallel in the head) and they meet 3/4 of the way:
 * on the person within 1.1 deg, the iris 4-8 deg in from the middle of its socket for a look straight ahead, not crossed.
 * Measure with tools/toyface/eyelog.mts ("sideways": each eye's error to the look target in the head's frame))
 * (converge 0, splay 0.5, run 5: 0.75 and 1 overcorrected. The eyes' toe-in from their openings (converge x the 3.9 deg
 * the eyes' spread makes at 0.85 m, plus splay x the socket's 5.7 deg) was 8.6 deg each, and in a three-quarter close the
 * near eye, seen face-on, sat hard in its inner corner with white on its outer side while the far one, turned toward the
 * lens, stayed central: cross-eyed, side-eyeing, mostly June (16~the-number 12.0, 15 44.5, 13~ai-checks-ai 6.0, 18 20.0;
 * Felix 19 13.0; the fresh-eyes review of 15314d41). The eye reads both from its ball and from its opening, so the cheat is
 * halfway: both aimed from between the eyes, in parallel, with half the splay turned back. Each iris sits 2.85 deg in from
 * its opening for a look straight ahead, and the lines of sight are 2.85 deg out from parallel. In those closes the near
 * eye's iris comes off its inner corner and the far one moves toward its outer side, the same way, and the kitchen-side
 * closes that were walleyed at 0 and 0 (11 35.6, 19 44.4, 07 9.0) still read on the person. 0 and 0.75 (4.3 deg in) sat
 * between; 0 and 1, parallel in the head (5.7 deg in), still tucked the near eye)
 */
export const EYE_AIM = { converge: 0, splay: 0.5 };
// (look-dev: &toyeyeaim=converge,splay overrides EYE_AIM)
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyeaim') : null;
  if (q) [EYE_AIM.converge, EYE_AIM.splay] = q.split(',').map(Number);
}
/**
 * THE EYES AS THE LENS READS THEM (run 7). A viewer reads a look from where each iris sits in the opening the lids leave,
 * and on this toy that opening is not round the socket's axis: the lid shells and the face's eye-hole stand in front of the
 * ball, the opening is deep at its outer corner, and through it the lens sees the part of the ball that faces it. Measured
 * on flat-coloured frames (`&toyeyeid`: the iris magenta, the white green) from a ring of cameras round each face with the
 * eyes held at fixed turns (`&toyeyefix`; tools/toyface/eyeline.mts --orbit, eyeread.py): the turn (rad, + toward the outer
 * corner) that sits the iris in the middle of the opening the lens sees is `a` plus `b` × the lens's yaw from the socket's
 * axis (+ toward the outer corner) taken within `lim` (Felix and June 14.5 deg + 0.25 ×, the far eye of a three-quarter view
 * 4-7 deg; Okafor 15.5 deg, his heavy lids leaving a slit); from there the iris crosses its opening at about 1 of its
 * half-width per 0.8 rad.
 * Each eye aimed at the target on its own, the two irises read at different places in their openings: face on each 0.23 of
 * its opening toward the nose (01's Felix at 87.0, crossed); in three-quarter the near eye's iris in its inner corner while
 * the far eye's, on the partner's side of the face, sat mid-opening, and the crossed pair read as looking the other side of
 * the lens from the partner (the over-the-shoulders 01 49-56, Felix with June screen-left, and 10 1.7-27.5, Okafor with
 * Felix screen-right; the director, run 7).
 * So for the lens that draws them (eyesFor) both eyes sit at the same place in their openings: the mean of where the 3D aim
 * puts each (in the same screen sense; the eyes' own offsets, FacePose.eyes.x, are in it), each weighted by how much of it
 * the lens sees (1, less from `far`[0] to [1] rad of the lens's yaw round to the nose's side: unweighted, a profile's far
 * eye, all but hidden, pulled the near one's iris back toward the lens, side-eye at 60 deg round), plus `lead` × the sine of the
 * target's yaw from the lens (0: the mean alone read right in every case judged). The look keeps its direction and its
 * size, a head turned past its target keeps its eyes back toward the lens, a profile's iris stays at the front of its
 * opening; only the crossing goes. EYE_TURN limits it all, and the pitch is the 3D aim's. From `back`[0] to [1] (rad, the
 * lens round past the ball's side) the turn eases back to the 3D aim. Only what a lens draws changes: the pose's eyes (no
 * lens) are EYE_AIM's. `&toyeyeread=0` turns it off; `&toyeyeread=1,lead` tries a lead.
 * (Tried first: both eyes at `gain` 0.5 × the sine of the target's yaw from the lens. The same reads in the closes and the
 * over-the-shoulders, but a head turned past its target pushed its eyes further past, 19's June and Felix at 63-66 s)
 */
// (r3:face: june 0.25 and felix 0.253 were measured on the toy's round opening, deep at its outer corner; the new heads' almond
// (sculpt-face.ts HEAD2.eye) is even about the socket's axis: 0.03, by eye in the face lab; r3-eyes to re-measure)
export const EYE_READ = { a: { june: 0.03, felix: 0.03, okafor: 0.03 /* r3:cast: a new head's almond, as Felix's; the toy's 0.27 */, ada: 0.03 /* r3:cast: was 0.24 on the toy's round eye */ } as Record<CharId, number>, b: 0.25, lim: [-0.52, 1.05] as [number, number], far: [0.35, 1.2] as [number, number], lead: 0, back: [1.35, 1.65] as [number, number], on: 1 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyeread') : null;
  if (q) {
    const v = q.split(',').map(Number);
    EYE_READ.on = v[0];
    if (v.length > 1) EYE_READ.lead = v[1];
  }
}
/**
 * an eye turns at most `max` (rad) from its socket's axis, softly from `soft`, and the head turns the rest of the way: the
 * iris is 34 deg across and the face cuts the ball at about 39 deg, so turned the old 0.55 in its socket the iris went
 * round past the cap, and seen from the other side the eye was all white (14's Felix looking back at June at 1.0 and 13.2
 * s, at the stove behind him at 35.6 s). Seen from the side (the lens `side` rad round from the socket's axis, the limit
 * eased over that), an eye turns away from the lens at most `away`: turned away from a lens behind him, the iris was round
 * the far side of the ball even inside `max`, and only the white showed; and up or down at most `sidePitch`: looking down
 * 20 deg in it, seen from the side, the iris sat under the lower lid, a fifth of it showing (14's Felix at 1.0 s). A look
 * past both the eyes' limit and the head's (the neck at 1.2 rad, or a set head) falls short there: a gaze a little short
 * reads, a white eye doesn't. The lens is the camera that draws the eye (eyesFor). (The dark crescent in the opening's
 * corner in 11 at 43.8 s and 13 at 61.8-63.8 s, as released, was this too: the iris and pupil turned edge-on into the
 * corner. The ball is a whole sphere turning about its centre, so no turn opens a gap round it)
 */
export const EYE_TURN = { soft: 0.25, max: 0.35, away: 0.04, side: [0.6, 1.5] as const, sidePitch: 0.1 };
/**
 * THE FAR EYE'S SQUINT (EYE_FAR, run 7; the director on June's laugh close, 19 50.0-50.5: "the far eye squints oddly while
 * the near one is open"). Seen from its nose's side (the lens `from` to `to` rad round from the socket's axis toward the
 * nose), an eye's opening foreshortens to a narrow slot, and a squinting eye's crescent to a wedge, a sideways squint:
 * the animators' far-eye cheat. There the upper lid opens `open` rad, and in a squint (× the squint's crescent share) `openSq`
 * more, the lower lid drops `low` rad and the crescent's bend eases by `bend`, so the far eye reads as the same expression as
 * the near one; and its read (EYE_READ) is `read` less: its opening is narrow, and the same turn took its iris into its outer
 * corner while the near one sat nearer the middle, a mild wall-eye (19 at 28-34 and 51.3-52.3, review r8). (`read` 0.8, run 8:
 * at 0.4 the far eye still read +0.25 of its narrow opening against the near one's +0.29, its iris filling the outer half
 * with white on the nose's side, and review r11 still saw the wall-eye at 19 29-33; at 0.8 it reads +0.16..+0.21, the pair
 * nearer the look's own read in every EYE_READ reference case (01 50.5-54, 07 5-8, 16~the-number 10-11, 19 51.6-52, 14~warning
 * 11.85-13.07; 10's Okafor unchanged) and none crossed, tools/toyface/eyeread.py)
 * `&toyeyefar=open,openSq,low,bend` (0,0,0,0: off), `&toyeyefarread=k`
 */
export const EYE_FAR = { from: 0.2, to: 0.75, open: 0.04, openSq: 0.1, low: 0.1, bend: 0.8, read: 0.8 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyefar') : null;
  if (q) [EYE_FAR.open, EYE_FAR.openSq, EYE_FAR.low, EYE_FAR.bend] = q.split(',').map(Number);
  const r = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toyeyefarread') : null;
  if (r) EYE_FAR.read = Number(r);
}
/** EYE_TURN's soft limit on a turn in the socket (rad), at most `m` */
export function eyeTurn(x: number, m: number = EYE_TURN.max) {
  const a = Math.abs(x), k = Math.min(EYE_TURN.soft, m * 0.7);
  return a <= k ? x : Math.sign(x) * (k + (m - k) * Math.tanh((a - k) / (m - k)));
}
const ss01 = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** look-dev: `&toyoff=key,key` switches those face changes off for a whole page (A/B; as perform.ts' TOY_OFF) */
const TOY_OFF_F = new Set(typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toyoff') ?? '').split(',').filter(Boolean) : []);

/** a wardrobe material by name ('skin', 'brow', 'lash'), with extra vinyl options (character.ts WARDROBE through its look) */
export type Wear = (name: string, extra?: Partial<VinylOpts>) => THREE.MeshPhysicalMaterial;
/** a rigid mesh on a parent, named, registered with the character (character.ts) */
export type Rigid = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, name: string) => THREE.Mesh;

/**
 * the teeth's and the tongue's vinyl. `direct`: the share of the lights' direct light they take, inside the mouth (at 1 the
 * moon's blue light lit the tongue a flat lavender through the parted lips, critic r9 at 12 10.79 and 11.96-12.38)
 */
// (color 0xeedccb, warmer: a neutral cream read grey-green, "a gum guard", under the night grade, critic r16; `shade` the warm
// the teeth darken toward in the mouth's shadow, MOUTH_SHADE: darkened as grey, they went olive)
export const TEETH_LOOK = { color: 0xeedccb, rough: 0.34, coat: 0.5, direct: 0.5, shade: [1.0, 0.8, 0.68] as [number, number, number] };
export const TONGUE_LOOK = { color: 0xb24c49, rough: 0.38, coat: 0.6, direct: 0.4 };
/**
 * the teeth a raised upper lip shows are lit brighter (TEETH_SHOW: colour × (1 + `k` × the upper lip's raise, at most 1, the
 * lips apart)): inside the mouth they take half the direct light (TEETH_LOOK.direct) and less of the exposure key, and in
 * the scenes' warm, low light the band of teeth on an F, an S or an open vowel came out darker than the lips, (160, 123, 96)
 * against the skin's (208, 145, 104), a grey "gum guard" (19 at 52.18 "fix", run 5); Pixar's teeth are the lightest thing in
 * the mouth. (k 2.5: (186, 154, 127) there, an ivory at the skin's value; 0.7 barely moved them, the light inside the mouth
 * is that low; 12's blue-lit mouth at 10.46 and 13.8 unchanged)
 */
// (k 1.5, run 7: at 2.5, with the laugh's own brightening, the upper teeth of a laugh glowed as one flat white bar, the
// director at 19 50.6 and 09 32.0; 1.5 keeps them ivory against the lips in speech, 19 52.18, and under the blue key, 12 10.46)
export const TEETH_SHOW = { k: 1.5 };
/**
 * the lids' share of the face's channels (rad of lid per unit of channel):
 *   cheek     a cheek's raise counts as this much squint (the cheek pushes its lower lid up)
 *   lowGain   squint lifts the lower lid this much: a smile's lids cover the bottom of the iris, a laugh's meet the upper lid
 *             in a crescent (the critic r3: "the laugh keeps the eyes wide open")
 *   upSquint  squint lowers the upper lid this much (0.08: at 0.16 every smile was heavy-lidded, critic r12)
 *   droop     lidDown lowers the upper lid (lidUp raises it) this much
 *   browLid   browDown lowers the upper lid this much: anger's lids cut the top of the iris
 *   gap       the lower lid stops this far under the upper
 *   worry, angry   the upper lid's tilt with the brows: its inner end up with browInnerUp, down with browDown
 *   worryOpen  browInnerUp lifts the upper lid this much (the grief brow's eyes open and wet, not heavy: critic r15, 16
 *             counting-her "reads sleepy more than hurt")
 *   squeeze   a shut eye's line rises this much (rad) per unit of squint (with the cheek's push): eyes squeezed shut in a
 *             laugh close high, the line arched (an upward crescent), not low and sleepy (insideout2 23.92 at 24.25)
 */
/**
 * a rounded mouth (lipPucker + funnel × its share) takes this much of the corners' pull and of their stretch; an open jaw
 * (from jawOpen 0.4) takes `open` of the one-sided corner channels (depress, dimple, mouthSide); rounded and open, the
 * lower lip's sides come down `lowLip` and the upper's up `upLip` (lowerLipDepress, upperLipRaise), and the corners down
 * `corners` (lipCornerDepress: the lower lip follows them into a U, not a V under drawn-in corners); pucker and funnel
 * together draw the lips in at most `narrowMax` of their x (sculpt-face.ts PUCKER.narrow, FUNNEL.narrow: past 1 the two
 * halves of the mouth crossed at the middle, a crack down the lips); rounded, `sym` of the one-sided channels' difference
 * (and of mouthSide) goes, so the round mouth sits centred; under a sealed pucker (face-rig.ts sealOf) `sealLips` of the lips'
 * lift off the teeth (upperLipRaise, lowerLipDepress) goes
 */
export const ROUND_OVER = { funnel: 0.7, corner: 0.8, stretch: 1.0, open: 0.65, lowLip: 0, upLip: 0.2, corners: 0.65, narrowMax: 0.85, sym: 0.9, sealLips: 0.85 };
/**
 * TALK_SMILE (L8, pixar-lips r1): talking through an expression. A rounded mouth takes `corner` (not ROUND_OVER.corner's 0.8)
 * of the expression's corner pull (all but the speech shapes' own, FacePose.speechPull: the smile, the phrase's attitude,
 * lipsync.ts CORNERS, UPPER's mouth), and evens `sym` (not 0.9) of the corners' one-sidedness (pull, depress, dimple); the speech
 * shapes' own pull and stretch go as before, and mouthSide stays centred (an OO's hole off to one corner, critic r11). Warm and
 * wry lines lost their smile on every "you", "so", "sure" and "one", flickering to neutral about twice a second.
 * `&toyoff=talksmile` off
 */
export const TALK_SMILE = { on: lipsOn('talksmile'), corner: 0.3, sym: 0.5 };
/**
 * ROUND_OVER on the face's summed channels (in place; pure, for tools/toyface/talksmile.mts too): an open jaw evens the
 * one-sided corners, pucker and funnel narrow at most narrowMax, a sealed pucker's lips together, a rounded mouth centred and
 * its corners and stretch taken (TALK_SMILE: the expression's less); `speechPull` the speech shapes' own pull [L, R]
 */
export function roundOver(c: Channels, speechPull?: [number, number]) {
  const op = 1 - ROUND_OVER.open * Math.min(1, c.jawOpen * 2.5);
  c.lipCornerDepressL *= op;
  c.lipCornerDepressR *= op;
  c.mouthSide *= op;
  c.dimpleL *= op;
  c.dimpleR *= op;
  {
    const nar = PUCKER.narrow * c.lipPucker + FUNNEL.narrow * c.lipFunnel;
    if (nar > ROUND_OVER.narrowMax) {
      c.lipPucker *= ROUND_OVER.narrowMax / nar;
      c.lipFunnel *= ROUND_OVER.narrowMax / nar;
    }
  }
  const rnd = Math.min(1, c.lipPucker + ROUND_OVER.funnel * c.lipFunnel);
  // (a rounded mouth is centred under the nose: the mouth pushed to one side and one-sided corners, an acting key's, put
  // an OO's hole at one corner, critic r11 at 12 10.46-10.63 and 01 40.88-40.97; ROUND_OVER.sym)
  // (a sealed pucker keeps its lips together outside the hole: an S's or E's lips lifted off the teeth before an OO ("sure")
  // parted the whole mouth round the pucker, a wide opening off to one side, critic r11 at 01 40.88-40.97; ROUND_OVER.sealLips)
  {
    const sl = ROUND_OVER.sealLips * sealOf(c.lipPucker);
    if (sl > 0) for (const n of ['upperLipRaiseL', 'upperLipRaiseR', 'lowerLipDepressL', 'lowerLipDepressR'] as const) c[n] *= 1 - sl;
  }
  if (rnd > 0) {
    const sym = ROUND_OVER.sym * rnd;
    // (TALK_SMILE: the corners' own one-sidedness, the expression's (the speech shapes' pull is even), evened less)
    const symC = TALK_SMILE.on ? TALK_SMILE.sym * rnd : sym;
    c.mouthSide *= 1 - sym;
    for (const n of ['lipCornerPull', 'lipCornerDepress', 'lipStretch', 'dimple', 'upperLipRaise', 'lowerLipDepress'] as const) {
      const L = c[`${n}L`], R = c[`${n}R`], m = (L + R) / 2, k = n === 'lipCornerPull' || n === 'lipCornerDepress' || n === 'dimple' ? symC : sym;
      c[`${n}L`] = L + (m - L) * k;
      c[`${n}R`] = R + (m - R) * k;
    }
  }
  // (rounded and open together, the drawn-in corners left the lower lip a V: its sides come down and the upper lip's
  // up, so the opening is an O; ROUND_OVER.lowLip, upLip)
  // (not under a sealed pucker, face-rig.ts sealOf: there the lips meet at the sides and part in a round hole, and the
  // upper lip raised and the corners pulled down opened a slit from the hole to each corner)
  const ro = Math.min(rnd, c.jawOpen * 2.5) * (1 - sealOf(c.lipPucker));
  if (ro > 0) {
    c.lowerLipDepressL += ROUND_OVER.lowLip * ro;
    c.lowerLipDepressR += ROUND_OVER.lowLip * ro;
    // (the drawn-in corners down a little: the lower lip's sides follow them into a U, the upper lip's ends round over)
    c.lipCornerDepressL += ROUND_OVER.corners * ro;
    c.lipCornerDepressR += ROUND_OVER.corners * ro;
    c.upperLipRaiseL += ROUND_OVER.upLip * ro;
    c.upperLipRaiseR += ROUND_OVER.upLip * ro;
  }
  if (rnd > 0) {
    const k = 1 - ROUND_OVER.corner * rnd;
    if (TALK_SMILE.on) {
      // (TALK_SMILE: the speech shapes' own pull as before, the rest (the expression's) cut by TALK_SMILE.corner)
      const kE = 1 - TALK_SMILE.corner * rnd;
      const sp = speechPull ?? [0, 0];
      const sL = Math.min(c.lipCornerPullL, Math.max(0, sp[0])), sR = Math.min(c.lipCornerPullR, Math.max(0, sp[1]));
      c.lipCornerPullL = sL * k + (c.lipCornerPullL - sL) * kE;
      c.lipCornerPullR = sR * k + (c.lipCornerPullR - sR) * kE;
    } else {
      c.lipCornerPullL *= k;
      c.lipCornerPullR *= k;
    }
    c.lipStretchL *= 1 - ROUND_OVER.stretch * rnd;
    c.lipStretchR *= 1 - ROUND_OVER.stretch * rnd;
  }
}
/**
 * the teeth and the tongue in the mouth's shadow (their colour and gloss × f): barely open (the jaw × (1 − mouthClose), plus
 * `lips` × the lips lifted off the teeth) the mouth's inside is dark, so f is `min` until `open`[0] and 1 from `open`[1]
 * (lit as if the mouth were wide open, a closed M/B/P's hairline seam and a parting of a millimetre showed a bright cream
 * line, read as a scratch, 01 at 40.30; under the blue key a barely open mouth showed blue-white teeth, 12 at 10.46)
 */
// (seal 0.9, round 0.6: an OO's hole showed a white bar of teeth, critic r13; Pixar's OO is lips round a dark inside)
export const MOUTH_SHADE = { min: 0.18, open: [0.03, 0.32] as [number, number], lips: 0.6, seal: 0.9, round: 0.8, roundMin: 0.75 };
/**
 * a pucker gives way as the jaw opens (from `from` to `to` of jawOpen, by `by`), `toFunnel` of what it loses going to the
 * funnel; it never exceeds `max` (a W at a stressed word's weight reached 1.26)
 */
export const PUCKER_OPEN = { from: 0.18, to: 0.5, by: 0.75, toFunnel: 0.5, max: 1.1 };
/**
 * a shut eye flattened along its look (the ball, the lids and the lash × (1 − `flat`) in depth about the eye's centre, eased
 * in from blink `from`): the shut lids stood proud of the face as round caps, the ball's 0.22 r out of the face under a
 * lid shell (critic r10, 16 counting-her at 33.76); the ball is hidden by then, and its lids keep their place round it
 */
// (flat 0.22, run 4: the ball's 0.22 r out of the face flattened all the way, so a shut lid sits flush like the live version's;
// at 0.16 it still read as a puffy shell, the director at 20e257e8)
export const LID_SHUT = { flat: 0.22, from: 0.6 };
/**
 * THE LIDS' TRAVEL ON THE NEW HEADS (LID_SPAN, anim-r3): a new head's eye (sculpt-face.ts HEAD2.eye) is an almond 0.6 rad
 * from lash line to lower rim where the toy's round eye was 1.38, so every lid move sized for the toy's eye is × `k` there:
 * the lower lid's rise in a squint or a smile (LIDS.lowGain, the laugh's lowUp), the droop and the lidUp channel's lift
 * (LIDS.droop), the brows' share (browLid, worryOpen, the lid's roll), a squint's upper lid (upSquint), the squeeze, the
 * crescent (LID_CRESCENT's bends, upDown, lowMax) and the far eye's cheat (EYE_FAR). Unscaled, a smile's lower lid rose 0.4
 * rad, past the pupil, and the eye was a slit inside the opening's rim (r3-face, the face lab at t 1 and 2). A smile's
 * lower lid now stops under the iris's lower third. The lid's follow of the gaze is the iris's own angle: not scaled.
 * `lowLook`: the lower lid's rise with an upward look (0.3 × the look's pitch on the toy's eye) is × this.
 * `restUp`: the upper lid rests this much (rad) over rig.ts FACE's lidUp: the lash line's own thickness hangs under the lid's
 * edge, and with it at FACE's rest the lid read as covering nearly half the iris, sleepy (the director at 86140509, 01 at 41).
 * `upSquint`: the upper lid's drop in a squint or a crescent (LIDS.upSquint, LID_CRESCENT.upDown) is × this instead: at `k` a
 * smile lowered the upper lid as well and the eye read sleepy; a smile's eye narrows from below.
 * `&toylidspan=k` overrides
 */
// r3:face3 (lowLook 0.55: the lower lid barely followed an upward look, and the white under the iris, in the brow's shade, read as a
// grey bag under each of Felix's eyes, 13 at 14 and 38, 03 at 38, 10 at 30; the shell is the skin's tone now, materials.ts LID_AO, so it can rise)
export const LID_SPAN = { k: 0.45, upSquint: 0.2, restUp: 0.05, lowLook: 2 }; // r3:face2 (lowLook 0.2: in an upward look a pale crescent of ball showed under June's iris, 01 at 46 and 58)
{
  const q = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('toylidspan') ?? NaN) : NaN;
  if (Number.isFinite(q) && q > 0 && q <= 2) LID_SPAN.k = q;
}
/** the most the two sides' lipStretch may differ (a corner stretched out alone smeared the mouth onto the far cheek) */
export const STRETCH_ASYM = 0.15;
/**
 * THE LAUGH'S FACE (FacePose.laugh, 0..1: how much the face is laughing; perform.ts sets it with its laugh), Pixar's laugh
 * (ref/pixar/bar/laugh: insideout2 23.92, luca 37.65, elemental 34.55): an open, rounded D, the upper teeth in a band under a
 * raised upper lip, a thin lower lip, the corners up and not stretched, the cheeks round under the eyes, the jaw not gaping.
 *   the mouth   with the jaw open (`jaw`, eased), the upper lip up to at least `upLip` (upperLipRaise) and the lower lip rolled
 *               in `thinLow` (lipRollInD: everted, it hung thick and pale under the opening); the stretch less by `stretch`,
 *               the tongue's lift less by `tongue`, the jaw past `knee` opening only `slope` as fast; the teeth under the
 *               raised lip lit `teeth` brighter (in the scenes' warm, low light the band of teeth read as a grey bar)
 *   the eyes    (`eyes`) the upper lids stay relaxed while the lower lids make the crescent, Pixar's laughing eye: the upper
 *               lid's drop with LID_CRESCENT (`upDown`) × (1 − `upKeep`), its follow of the eyes looking down as the head
 *               tips back × (1 − `pitchKeep`: 0, at 0.6 the upper lid stayed up over eyes looking down at the other and a white sliver
 *               showed over the iris, the eyes rolled up, Felix at 09 32.0 and 14 10.5); the lower lid `lowUp` rad higher; a squeeze's blink closes the upper lid on
 *               an eased step from `squeeze`[0] to [1] while the lower lid comes up with the blink itself, so a soft laugh's
 *               small squeeze narrows the eye from below into a crescent and a hearty laugh's "ha" shuts it in happy arcs (an
 *               upper lid half down read sleepy, 19 at 50.95; as blink^2.4 a hearty laugh's peak, 0.75, stayed half shut too,
 *               Felix at 09 32.0, 14 10.5)
 * (Run 5, the user on June's laugh at 19 50.2-51.3: "really weird and not attractive". Keyed on the laugh only: keyed on the
 * corners' pull, every wry line's smile showed the teeth on every word; `jaw` from 0.06, not 0.03: the teeth stayed bared
 * with the jaw nearly shut between the "ha"s, a "cheese" grin, 01 at 89.7)
 */
export const LAUGH_FACE = { jaw: [0.06, 0.3] as [number, number], upLip: 0.72, thinLow: 0.2, stretch: 0.6, tongue: 0.7, knee: 0.45, slope: 0.4, eyes: { upKeep: 0.25, pitchKeep: 0, lowUp: 0.06, squeeze: [0.45, 0.65] as [number, number] }, teeth: 0.6 };
/**
 * the tongue sits `back` (head units × k) further back than its sculpt (sculpt-face.ts TONGUE.back), less as it comes out
 * (× (1 − tongueOut): a full TH's tip is where it was): at rest its tip lay inside the lower teeth (2% of the tongue, as deep
 * as the teeth's middle; tools: the tongue's and the teeth's fields), so as it lifted (tongueUp 0-0.45) the line where it
 * left the teeth swept across them, drawn by the shutter's sub-frames as a fan of white streaks over the tongue, and its
 * tip showed pink through the teeth's rounded top edge (18 22.77, 19 44.33, 03~look-inside 14.23; review r12). At 0.004
 * the fields don't meet at any lift. `&toyoff=tongueseat` off
 */
export const TONGUE_SEAT = { on: !TOY_OFF_F.has('tongueseat'), back: 0.004 };
/**
 * a laughing mouth's resting tongue lies lower and further back while the jaw is barely open (LAUGH_TONGUE: head units × k,
 * `down` and `back`, in full from FacePose.laugh `full`, gone as the jaw opens from `open`[0] to [1]): the laugh's jaw parts
 * the lips about 3 frames before its upper lip lifts (LAUGH_FACE's lift waits for the jaw), and in three-quarter the narrow
 * gap showed the resting tongue's top as a pink band where the upper teeth come, 01 at 30.80-30.87 (review r12); lower, the
 * gap reads dark behind the teeth. (0.003 down at the laugh's weight changed nothing: the band needs ~0.008.) Only the
 * laugh's tongue at a small opening: speech and the laugh's open D are unchanged. `&toyoff=laughtongue` off
 */
export const LAUGH_TONGUE = { on: !TOY_OFF_F.has('laughtongue'), down: 0.008, back: 0.006, full: 0.5, open: [0.25, 0.5] as [number, number] };
/**
 * TONGUE_REST (anim-r3, r3-lips): the tongue at rest lies `down` and `back` (head units × k) from its sculpt, in full when
 * neither tongueUp nor tongueOut plays (an L's and a TH's tongue are where they were). On the rebuilt heads the cameras
 * look down into an open mouth, and the resting tongue filled its lower half as a bright pink slab on every vowel ("My"
 * 01 40.07, "AI" 41.63); in the reference film an open mouth is dark under the upper teeth and the tongue shows only as a
 * dim mass on the widest. `&toyoff=tonguerest` off; `&toytonguerest=down,back` for look-dev
 */
export const TONGUE_REST = { on: sculptOn('tonguerest'), down: 0.0055, back: 0.004 };
{
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('toytonguerest')?.split(',').map(Number) : null;
  if (q && Number.isFinite(q[0])) TONGUE_REST.down = q[0];
  if (q && Number.isFinite(q[1])) TONGUE_REST.back = q[1];
}
/**
 * TONGUE_DIM (anim-r3, r3-lips): the tongue's colour x `k` and its gloss x `gloss` at any opening. A wide-open mouth lit the
 * tongue as the lips are lit, a bright pink slab with a white highlight under the teeth ("job" 01 40.30-40.40); in the
 * reference film it is a dim red mass in the mouth's shadow, the teeth the only bright thing inside. `&toyoff=tonguedim` off
 */
export const TONGUE_DIM = { on: sculptOn('tonguedim'), k: 0.5, gloss: 0.25 };
/**
 * TEETH_LIT (anim-r3, r3-lips): the mouth's shade (MOUTH_SHADE) takes an open rounding (a "sh", an "r", an "oh": the lips
 * forward round an opening you can see into) as `round` of a sealed pucker's. Shaded as a pout, the upper teeth that now
 * show there (TEETH_LOW) went brown, and a slightly open rounded mouth read as "a dark mass" (the director's review 3, 01
 * at 41, "sure the"); the reference's teeth are light in an opening that size. A sealed OO or W keeps the full shade (its
 * hole is dark). And the teeth are fully lit from an opening of `full` (MOUTH_SHADE.open[1]'s 0.32 was a third of the jaw):
 * a slightly parted mouth, a pause's or a small word's, shows the upper teeth's edge softly lit, where it was a dark slot
 * (the director, 01 at 41). A closure's seam stays in the shade (the opening counts x (1 - mouthClose)). `&toyoff=teethlit` off
 */
export const TEETH_LIT = { on: sculptOn('teethlit'), round: 0.7, full: 0.14 };
/**
 * PUCKER_HOLE (anim-r3, lips3; the second checker: a rounded mouth "a black hole in the face"): the mouth's shade takes the
 * pucker's seal as the lips' own morphs do (face-rig.ts morphWeights): it gives way as the jaw opens from SEAL.open[0] to
 * [1]. An open "oo" or "w" (pucker over 0.8 on a jaw of 0.2-0.4: "everyone" 16 26.13-26.17, "But" 07 25.83) is an open round
 * mouth, not a sealed pout, and it was shaded as one: the inside near black (materials.ts MOUTH_IN_SEAL) and the teeth brown
 * behind a hole that size. And through a sealed pout's small hole the teeth take `lit` of the seal's shade: their edge reads
 * softly inside a warm dark, where the hole was one flat dark lens (07 25.83, 26.47). `&toyoff=puckerhole` off
 */
export const PUCKER_HOLE = { on: sculptOn('puckerhole'), lit: 0.75 };
/** look-dev: `&toylaughtongue=down,back[,min]`: LAUGH_TONGUE's offsets, and the laugh weight it takes at least (variants) */
const LAUGH_TONGUE_Q = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toylaughtongue')?.split(',').map(Number) ?? null) : null;
if (LAUGH_TONGUE_Q) Object.assign(LAUGH_TONGUE, { down: LAUGH_TONGUE_Q[0], back: LAUGH_TONGUE_Q[1] });
/**
 * the cheeks' raise eases off past `at` (cheekRaise; each unit past it counts `slope`): stacked in a laugh (perform's laugh
 * cheek, the smile's), it reached the clamp, 1.3, and the cheeks ballooned out into a ridge from the nose to the jaw, a wide,
 * jowly lower face and a crease in three-quarter (19 at 50.4-50.95, run 5)
 */
export const CHEEK_KNEE = { at: 0.75, slope: 0.3 };
/**
 * how much the lid shells' baked occlusion (sculpt-face.ts LID_FOLD) darkens their colour (tried 0.8 for critic r15's "lids as
 * discs" in three-quarter: barely visible; a longer LID_FOLD.reach blotched the lids as they turned)
 */
export const LID_AO_ALB = 0.45;
/**
 * the lid shells' colour × `k` (and × `warm` per channel) against the face's skin: lit as a shell standing proud of the face,
 * a lid came out lighter than all the skin round it, (209, 150, 106) against the forehead's (202, 142, 100) and the socket's
 * (179, 114, 73), and in three-quarter it read as a pale disc from the brow to the cheek round June's near eye (19 at 50.7
 * and 51.0, the director, run 5); a real lid is a shade darker and warmer than the face. (The disc's outline itself is the
 * shell's step out of the face, LID_FOLD and LID_SKIN; a lower sheen on the lids, 0.1, changed nothing)
 */
export const LID_TONE = { k: 0.86, warm: [1.0, 0.95, 0.93] as [number, number, number] };
/**
 * the lids take the face's own skin (its wrap and its warm scatter), not a greyer one of their own (wrap 0.3, sss 0.7, 0.55,
 * 0.5): under the warm key the face's skin glows orange and the lid shells stayed a pale pink, discs of another material
 * over each eye (anim-r3, 01 at 41). `&toyoff=lidskin` brings the lids' own back
 */
const LID_SKIN_OWN = TOY_OFF_F.has('lidskin');
/**
 * LID_FLUSH (OFF: tried for the goggles' rim): a new head's lid shells scaled out to `under` (× the ball's radius) below the
 * skin's nominal surface round the opening. The rim's step got shallower, but the skin's mound is thinner than nominal
 * toward the temple and the shell came through it there as a pale spot by the outer corner (01 at 44.34, at 0.004; larger
 * at 0.0012). `&toylidflush=under` turns it on for a page
 */
export const LID_FLUSH = { on: false, under: 0.004 };
{
  // (look-dev: `&toylidflush=under`, a small positive number)
  const q = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('toylidflush') ?? NaN) : NaN;
  if (Number.isFinite(q) && q >= 0 && q <= 0.05) {
    LID_FLUSH.under = q;
    LID_FLUSH.on = true;
  }
}
/** a new head's lid shells receive shadows (`&toyoff=lidshadow` off) */
const LID_SHADOW = !TOY_OFF_F.has('lidshadow');
/**
 * a new head's lid shells are drawn in the skin's untouched look (the face's own albedo, sheen, coat and lighting terms): any
 * look of their own (LID_TONE2: a tone, matt) made them an oval of another material inside each opening, goggles (the
 * director's must-fix, the sweep at 01 60 in 9:16, 02 46, 05 6). `&toylidmat=matt` draws LID_TONE2 instead (look-dev)
 */
const LID_PLAIN = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('toylidmat') === 'matt');
/**
 * a new head's lid shells (LID_TONE2): the skin's colour × `k` × `warm`, the faintest clear coat, `sheen` and `rough`, the
 * room's reflection × `env`. They lie inside the fold over the eye, and the face beside them is plain skin (materials.ts
 * lifts its baked occlusion round the opening and paints no zone there), so the lids are the skin's own colour, a hair
 * under it, and matt (with the skin's sheen and coat they showed as pale crescents round a narrowed eye, the director at
 * 86140509; at 0.84 and warm they were browner than the face round them, r3-skin): a narrowed or shut eye is skin with a
 * dark lash line. `coat` is never 0 (a skin material without a clear coat once failed to compile, and the shells vanished)
 */
export const LID_TONE2 = { k: 0.97, warm: [1.0, 0.98, 0.95] as [number, number, number], coat: 0.02, sheen: 0.08, rough: 0.75, env: 0.12 };
/** the flesh's follow-through: fleshY per metre of the head's lag (FacePose.lag's y), at most `max` either way */
export const FLESH_LAG = { gain: 150, max: 1 };
/**
 * FLESH_SOFT (anim-r1 `fleshcalm`): with FLESH_CALM's spring, fleshY = max x tanh(gain x lag / max): a small lag lifts the
 * cheeks as FLESH_LAG did (a seated nod's 1 mm about 0.15), a big one rounds off under `max` (1.5 mm) instead of standing at a
 * flat limit 5 mm out. Through a walk the cheeks ride within 1.5 mm of the head, at most 3 mm a frame (main: 5 mm, 10 a frame);
 * a laugh's "ha"s lift them 1.3 mm (main 5)
 */
export const FLESH_SOFT = { gain: 150, max: 0.3 };
// (cheek 0.6, run 4: at 0.9 a smile's cheek pushed the lower lid up into a round pad over a bag, lumpy, not Pixar's clean
// crescent with a smooth cheek under it, the director at 20e257e8)
export const LIDS = { cheek: 0.6, lowGain: 0.5, upSquint: 0.08, droop: 0.45, browLid: 0.4, gap: 0.04, worry: 0.22, worryOpen: 0.12, angry: 0.18, squeeze: 0.14 };
/**
 * THE LIDS' CRESCENT (rad, at the lid edge's middle): squinting hard (squint with the cheek's push, from `from` to `to`),
 * the lids' edges arch up in the middle, the lower `low`, the upper `up`, so a laugh's eyes are upward crescents and a
 * squeezed-shut eye an arched line. A rigid shell's edge is a great circle, and the face shows only its flat middle: the
 * laugh's squeezed eyes read as a straight, sleepy line (critic r8: insideout2 23.92's "cheeks crush the lower lids into
 * crescents"). Each eye's lid shells are bent about the eye's x axis, the edge's middle where the lids put it and its sides
 * down by up to `low`/`up` × (x / r)², so the opening arches. In it the lower lid rises at most to `lowMax` (rad over the
 * eye's middle) and the upper comes down `upDown` more: the crescent lies across the iris (raised past it, the opening
 * was a white sliver over the iris, eyes rolled up, 19 at 51.4)
 */
// (from 0.15, to 1.3: from 0.4 a smile's squint (~0.7) left the lower lid's edge flat, a separate pad under the iris, critic r13)
// (up 0.36, upDown 0.2, run 4: with the lower lid's push less (LIDS.cheek 0.6), the laugh's squeeze comes from the upper lid;
// at 0.3 and 0.12 the laughing eyes stayed open)
export const LID_CRESCENT = { from: 0.15, to: 1.3, low: 0.42, up: 0.36, lowMax: 0.12, upDown: 0.2 };

/** look-dev: `&toychzero=cheekRaiseL,cheekRaiseR,...`: those face channels held at 0 (which channel makes a shape) */
const CH_ZERO = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toychzero')?.split(',') ?? null) : null;
/** look-dev: `&toyfacelog`: each posed face's channels (clamped, as played), blink and FacePose.mouth to globalThis.__toyFaceLog[id] (tools/toyface/chlog.mts) */
const FACE_LOG = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyfacelog') !== null;

/**
 * look-dev: `&toyeyeid`: the eyeballs drawn flat, the iris magenta and the white green, so the eye as the lens sees it (its
 * iris inside the opening the lids and the face leave) can be measured on a frame (tools/toyface/eyeread.py)
 */
const EYE_ID = typeof location !== 'undefined' && new URLSearchParams(location.search).get('toyeyeid') !== null;
/** look-dev: `&toyeyefix=yaw,pitch`: both eyes held at this turn in their sockets (rad; yaw + toward the eye's outer corner) */
const EYE_FIX = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('toyeyefix')?.split(',').map(Number) ?? null) : null;
function eyeIdMaterial(irisA: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uIrisA: { value: irisA }, uGaze: { value: new THREE.Matrix3() }, uLidU: { value: 0 }, uLidD: { value: 0 } },
    vertexShader: 'varying vec3 vObj;\nvoid main() { vObj = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uIrisA; varying vec3 vObj;\nvoid main() { vec3 n = normalize(vObj); gl_FragColor = acos(clamp(n.z, -1.0, 1.0)) < uIrisA ? vec4(1.0, 0.0, 1.0, 1.0) : vec4(0.0, 1.0, 0.0, 1.0); }',
  });
}

/** a baked piece's morph deltas (attributes mp_<morph>, mn_<morph>) into three.js morph targets (relative), once */
function takeMorphs(g: THREE.BufferGeometry) {
  if (g.morphAttributes.position) return;
  const pos: THREE.BufferAttribute[] = [];
  const nor: THREE.BufferAttribute[] = [];
  for (const m of MORPHS) {
    pos.push(g.getAttribute(`mp_${m}`) as THREE.BufferAttribute);
    nor.push(g.getAttribute(`mn_${m}`) as THREE.BufferAttribute);
    g.deleteAttribute(`mp_${m}`);
    g.deleteAttribute(`mn_${m}`);
  }
  g.deleteAttribute('side');
  g.morphAttributes.position = pos;
  g.morphAttributes.normal = nor;
  g.morphTargetsRelative = true;
  g.computeBoundingSphere();
  g.computeBoundingBox();
}

export interface EyeRig {
  group: THREE.Group;
  ball: THREE.Mesh;
  lidU: THREE.Object3D;
  lidD: THREE.Object3D;
  uni: ReturnType<typeof eyeMaterial>['uniforms'];
  /** the lids' own geometry (upper, lower, the lash), bent for LID_CRESCENT (rest positions and normals kept), and the bend last applied */
  bend?: { meshes: THREE.Mesh[]; rest: { p: Float32Array; n: Float32Array }[]; now: number[] };
}

export class ToyFace {
  readonly uniforms: FaceUniforms;
  readonly eyes: EyeRig[] = [];
  /** the brows (head space, riding the forehead's morphs) */
  readonly brows: THREE.Mesh[] = [];
  /** the front of the head: skin, lips, the cut mouth, with the morphs (sculpt-face.ts) */
  face: THREE.Mesh | null = null;
  /** the jaw (lower teeth, tongue): turns about the hinge with jawOpen */
  readonly jaw = new THREE.Group();
  readonly tongue = new THREE.Group();
  private faceM: THREE.MeshPhysicalMaterial | null = null;
  private fringeM: THREE.MeshPhysicalMaterial | null = null;
  private weights: number[] = new Array(MORPHS.length).fill(0);
  /** the channels as last posed (face-rig.ts): mouth, brows, lids and squint mapped, FacePose.ch added, clamped */
  readonly channels: Channels = zeroCh();

  constructor(
    readonly id: CharId,
    readonly anchors: FaceAnchors,
    readonly headGroup: THREE.Group,
  ) {
    const F = FACE[id];
    const A = anchors;
    this.uniforms = faceUniforms({ mouth: A.mouth, hw: F.mouth.hw, curve: A.mouthCurve, blush: F.blush, blushAmt: F.blushAmt, lip: F.lip, lipAmt: F.lipAmt, stubble: F.stubble, stubbleCol: F.stubbleCol, noseY: F.nose.y, jaw: id === 'ada' ? 0.006 : 0.008 });
    const MF = mouthFrame(id);
    this.uniforms.uMouthLine!.value.set(MF.mY, MF.lift * MF.k, MF.hw, 0);
    this.uniforms.uBrowGeo!.value.set(A.browL[0] - F.brow.len * 0.5, A.browL[1], F.brow.len, MF.k);
    this.uniforms.uEyeGeo!.value.set(A.eyeL[0], A.eyeL[1], F.eye.r, A.eyeL[2]);
  }

  /** the face's skin material (the head, with the mouth's uniforms) and the lids' */
  skinMaterials(wear: Wear) {
    const faceM = wear('skin', { face: this.uniforms });
    // (two-sided: through the parted lips the head's inside is the mouth's dark, materials.ts)
    faceM.side = THREE.DoubleSide;
    // (the shadow map takes the back faces, as a one-sided skin's does: both sides, the lit skin shadowed itself in blotches)
    faceM.shadowSide = THREE.BackSide;
    this.faceM = faceM;
    // (its occlusion into its colour as the face's skin takes it: lighter, the lids read as discs, LID_FOLD)
    // (LID_TONE: a shade darker and warmer than the face)
    const lc = new THREE.Color(FACE[this.id].skin).multiplyScalar(LID_TONE.k);
    lc.setRGB(lc.r * LID_TONE.warm[0], lc.g * LID_TONE.warm[1], lc.b * LID_TONE.warm[2]);
    // (a new head's lids are skin inside the fold over the eye: the skin's own look and colour, nothing darker, so a shut lid
    // is one skin with the face round it)
    // (LID_TONE2: in the socket's shade, matt: lit as open skin with the skin's sheen they showed as pale crescents round a
    // narrowed eye, the director at 86140509, 19 at 51)
    const l2 = new THREE.Color(FACE[this.id].skin);
    l2.setRGB(l2.r * LID_TONE2.k * LID_TONE2.warm[0], l2.g * LID_TONE2.k * LID_TONE2.warm[1], l2.b * LID_TONE2.k * LID_TONE2.warm[2]);
    const lidM = HEAD2[this.id] && !LID_SKIN_OWN ? (LID_PLAIN ? wear('skin') : wear('skin', { color: l2, coat: LID_TONE2.coat, sheen: LID_TONE2.sheen, rough: LID_TONE2.rough, envI: LID_TONE2.env })) : wear('skin', LID_SKIN_OWN ? { aoAlb: LID_AO_ALB, wrap: 0.3, sss: [0.7, 0.55, 0.5], color: lc } : { aoAlb: LID_AO_ALB, color: lc });
    // (the lash line and the lower lid's rim are painted on the shells, eyes.ts LID_PAINT)
    lidM.vertexColors = true;
    asLid(lidM, !!HEAD2[this.id] && !LID_SKIN_OWN); // r3:face3 (TOY_LID2) // r3:skin (the lid shells take the light the face round them takes: materials.ts TOY_LID, LID_FLAT)
    return { faceM, lidM };
  }

  /** the eyes (ball, lids, lash) and the brows, on the head group */
  build(geo: Record<string, THREE.BufferGeometry>, wear: Wear, rigid: Rigid, lidM: THREE.Material) {
    const id = this.id;
    const F = FACE[id];
    const A = this.anchors;
    // (the lash's sculpt in the fringe's matt near-black: under the lamp the wardrobe's glossy lash read as a grey bead)
    const lashM = wear('lash', LASH_VINYL);
    for (const s of [1, -1]) {
      const group = new THREE.Group();
      group.position.set(A.eyeL[0] * s, A.eyeL[1], A.eyeL[2]);
      group.rotation.set(0, F.eye.splay * s, 0);
      group.scale.set(s, 1, 1);
      this.headGroup.add(group);
      const { mat, uniforms } = eyeMaterial(F.iris, F.irisA, F.pupilA, id, HEAD2[id]?.eye ?? null);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(F.eye.r, 64, 48), EYE_ID ? eyeIdMaterial(F.irisA) : mat);
      group.add(ball);
      // (each eye its own lid geometry: LID_CRESCENT bends it per eye)
      const lidU = rigid(paintLid(geo.lidU.clone(), 'U', id, F.eye.r, !!HEAD2[id]), lidM, group, 'lidU');
      const lidD = rigid(paintLid(geo.lidD.clone(), 'D', id, F.eye.r, !!HEAD2[id]), lidM, group, 'lidD');
      const lidOuter = (HEAD2[id] ? LID2 : LID).outer;
      const lash = rigid(tuckWing(geo.lash.clone(), id, F.eye.r, lidOuter), lashM, lidU, 'lash');
      // (the lashes' fringe, eyes.ts LASH_FRINGE: fine lashes on the upper lid's edge, riding and bending with it)
      const fg = lashFringe(id, F.eye.r, lidOuter);
      const fringe = fg ? rigid(fg, (this.fringeM ??= wear('lash', LASH_VINYL)), lidU, 'lashes') : null;
      for (const m of [lidU, lidD, lash, fringe]) {
        if (!m) continue;
        m.castShadow = false;
        m.receiveShadow = false;
      }
      // (LID_SHADOW: a new head's lid shells take the shadows the face round them takes (the brow's, the hair's, the fold's
      // own), so they are lit as the skin beside them is; unshadowed they were a paler oval inside each opening, goggles)
      if (HEAD2[id] && LID_SHADOW) for (const m of [lidU, lidD]) m.receiveShadow = true;
      // (LID_FLUSH: the shells brought out to just under the skin's surface round the opening, so the fold's rim is a shallow
      // step, not a bevel down to a shell 0.4 mm under it; the lash and the fringe ride the upper lid)
      const H2 = HEAD2[id];
      if (H2 && LID_FLUSH.on) {
        const k = Math.max(1, (H2.eye.skin - LID_FLUSH.under) / LID2.outer);
        lidU.scale.setScalar(k);
        lidD.scale.setScalar(Math.max(1, (H2.eye.skin - LID_FLUSH.under - (LID2.outer - LID2.lowerOuter)) / LID2.lowerOuter));
      }
      // (the lash rides the upper lid's edge, bent with it: its frame is the lid's, turned about the same x axis)
      const lids = fringe ? [lidU, lidD, lash, fringe] : [lidU, lidD, lash];
      const bend = { meshes: lids, rest: lids.map((m) => ({ p: Float32Array.from(m.geometry.getAttribute('position').array as Float32Array), n: Float32Array.from(m.geometry.getAttribute('normal').array as Float32Array) })), now: lids.map(() => 0) };
      this.eyes.push({ group, ball, lidU, lidD, uni: uniforms, bend });
      // (EYE_TURN's lens: whichever camera draws the eye, its ball and lids turn for it, eyesFor)
      for (const m of lids.concat(ball)) m.onBeforeRender = (_r, _s, camera) => this.eyesFor(camera);
      const bg = geo[s > 0 ? 'browL' : 'browR'];
      takeMorphs(bg);
      // (the brow shaded as hair, eyes.ts BROW_HAIR, in the frame sculpt-face.ts browHead laid it in)
      const bf = new THREE.Matrix4().makeTranslation(A.browL[0] * s, A.browL[1], A.browL[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(A.browPitch, A.browYaw * s, 0, 'YXZ'))).multiply(new THREE.Matrix4().makeScale(s, 1, 1)).invert();
      const browM = browHair(wear('brow', BROW_HAIR.on ? { ...BROW_VINYL, ...(BROW_COLOR[id] !== undefined ? { color: BROW_COLOR[id] } : {}) } : {}), id, bf, F.brow, BROW_FIT.taper, HEAD2[id] ? BROW2 : null);
      const brow = rigid(bg, browM, this.headGroup, 'brow');
      brow.castShadow = false;
      brow.updateMorphTargets();
      this.brows.push(brow);
    }
    // the face: the front of the head with its morphs
    takeMorphs(geo.face);
    this.face = rigid(geo.face, this.faceM ?? lidM, this.headGroup, 'face');
    this.face.updateMorphTargets();
    // the teeth and the tongue (the lower teeth and the tongue on the jaw)
    const teethM = wear('skin', { color: TEETH_LOOK.color, rough: TEETH_LOOK.rough, coat: TEETH_LOOK.coat, direct: TEETH_LOOK.direct, coatRough: 0.25, sheen: 0, wrap: 0.3, sss: [0.6, 0.55, 0.5], speckle: 0, aoAlb: 0.6, medium: 'teeth', warmLit: true }); // r3:skin (medium 'teeth': materials.ts TOY_TEETH)
    const tongueM = wear('skin', { color: TONGUE_LOOK.color, rough: TONGUE_LOOK.rough, coat: TONGUE_LOOK.coat, direct: TONGUE_LOOK.direct, coatRough: 0.3, sheen: 0.2, wrap: 0.5, sss: [0.9, 0.4, 0.35], speckle: 0.01, aoAlb: 0.6, medium: 'tongue', warmLit: true }); // r3:skin (medium 'tongue': materials.ts TOY_TONGUE)
    this.jaw.matrixAutoUpdate = false;
    this.tongue.matrixAutoUpdate = false;
    this.headGroup.add(this.jaw);
    this.jaw.add(this.tongue);
    // the mouth's far wall (MOUTH_BAG): seen from inside only, the face's own mouth shading (materials.ts MOUTH_IN)
    const MF = mouthFrame(id);
    const bagG = new THREE.SphereGeometry(1, 40, 28);
    bagG.applyMatrix4(new THREE.Matrix4().makeTranslation(0, MF.mY + MOUTH_BAG.y * MF.k, MF.mZ + MOUTH_BAG.z * MF.k).multiply(new THREE.Matrix4().makeScale(MF.hw * MOUTH_BAG.rx, MOUTH_BAG.ry * MF.k, MOUTH_BAG.rz * MF.k)));
    bagG.deleteAttribute('uv');
    const nv = bagG.getAttribute('position').count;
    bagG.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(nv).fill(1), 1));
    bagG.setAttribute('lipc', new THREE.BufferAttribute(new Float32Array(nv), 1));
    const bagM = wear('skin', { face: this.uniforms, mouthIn: true });
    bagM.side = THREE.BackSide;
    const bag = rigid(bagG, bagM, this.jaw, 'mouth');
    bag.castShadow = false;
    bag.receiveShadow = false;
    rigid(geo.teethU, teethM, this.headGroup, 'teethU').castShadow = false;
    rigid(geo.teethD, teethM, this.jaw, 'teethD').castShadow = false;
    rigid(geo.tongue, tongueM, this.tongue, 'tongue').castShadow = false;
    this.inMouth = [
      { m: teethM, col: new THREE.Color(TEETH_LOOK.color), coat: teethM.clearcoat, spec: teethM.specularIntensity },
      { m: tongueM, col: new THREE.Color(TONGUE_LOOK.color), coat: tongueM.clearcoat, spec: tongueM.specularIntensity },
    ];
  }

  /** the laugh as last posed (FacePose.laugh), and its share of the teeth shown (LAUGH_FACE) */
  private laughW = 0;
  private laughTeeth = 0;
  /** the teeth's and the tongue's materials with their own colour and gloss (MOUTH_SHADE scales them) */
  private inMouth: { m: THREE.MeshPhysicalMaterial; col: THREE.Color; coat: number; spec: number }[] = [];

  // ---------------------------------------------------------------- posing
  pose(Fp: FacePose, lookFig: THREE.Vector3 | null) {
    this.poseChannels(Fp);
    if (FACE_LOG) ((globalThis as { __toyFaceLog?: Record<string, unknown> }).__toyFaceLog ??= {})[this.id] = { ch: { ...this.channels }, blink: Fp.blink ?? 0, lids: Fp.lids ?? 0, squint: Fp.squint ?? 0, mouth: { ...(Fp.mouth ?? MOUTH_REST) }, laugh: Fp.laugh ?? 0, eyesX: Fp.eyes?.x ?? 0, tgt: null as number[] | null };
    const F = FACE[this.id];
    const blink = Fp.blink ?? 0;
    const droop = Fp.lids ?? 0;
    const squint = Fp.squint ?? 0;
    this.headGroup.updateMatrix();
    const headInv = this.headGroup.matrix.clone().invert();
    const tgtHead = lookFig ? lookFig.clone().applyMatrix4(headInv) : null;
    this.tgtHead = tgtHead;
    if (FACE_LOG && tgtHead) Object.assign((globalThis as { __toyFaceLog?: Record<string, object> }).__toyFaceLog![this.id], { tgt: tgtHead.toArray(), tgtH: tgtHead.toArray() });
    const eyeMid = new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]);
    this.eyes.forEach((e, i) => {
      let yaw = 0;
      let pitch = 0;
      if (tgtHead) {
        e.group.updateMatrix();
        // (EYE_AIM: the target as seen from between the eyes, `converge` of the way to as seen from this one)
        const aim = tgtHead.clone().add(e.group.position.clone().sub(eyeMid).multiplyScalar(1 - EYE_AIM.converge));
        const loc = aim.applyMatrix4(e.group.matrix.clone().invert());
        yaw = Math.atan2(loc.x, loc.z) + F.eye.splay * (1 - EYE_AIM.splay);
        pitch = Math.atan2(-loc.y, Math.hypot(loc.x, loc.z));
        // (a target round behind the head brings the eyes back to the middle: clamped, they flipped from one corner to
        // the other as it crossed straight behind)
        yaw = Math.max(-1.2, Math.min(1.2, yaw)) * (1 - ss01(1.6, Math.PI, Math.abs(yaw)));
      }
      const dx = (Fp.eyes?.x ?? 0) * (i === 0 ? 1 : -1);
      this.eyeWant[i] = { yaw: yaw + dx, pitch: Math.max(-0.4, Math.min(0.45, pitch + (Fp.eyes?.y ?? 0))), dx };
    });
    const c = this.channels;
    // each eye's lids from its own channels (the old lids / squint inputs are in them; a cheek's raise pushes its lower lid)
    this.eyeLids = (['L', 'R'] as const).map((s) => ({
      blink: Math.max(blink, c[`blink${s}`]),
      droop: c[`lidDown${s}`] - c[`lidUp${s}`],
      squint: c[`squint${s}`] + LIDS.cheek * c[`cheekRaise${s}`],
      brow: c[`browDown${s}`],
      roll: -LIDS.worry * c[`browInnerUp${s}`] + LIDS.angry * c[`browDown${s}`],
      lift: c[`browInnerUp${s}`],
    }));
    void droop;
    void squint;
    this.eyeLens.set(NaN, NaN, NaN);
    this.aimEyes(null);
    // (&toyfacelog: the eyes as posed, before any lens: each eye's turn in its socket and its lids, tools/toyface/eyemotion.mts)
    if (FACE_LOG) {
      // (and each eye's gaze and centre in the world, the look target too)
      this.headGroup.updateWorldMatrix(true, true);
      const gz = this.eyes.map((e) => new THREE.Vector3(0, 0, 1).transformDirection(e.ball.matrixWorld).toArray());
      const ec = this.eyes.map((e) => new THREE.Vector3().setFromMatrixPosition(e.ball.matrixWorld).toArray());
      const lw = lookFig ? lookFig.clone().applyMatrix4(this.headGroup.parent ? this.headGroup.parent.matrixWorld : new THREE.Matrix4()).toArray() : null;
      Object.assign((globalThis as { __toyFaceLog?: Record<string, object> }).__toyFaceLog![this.id], { turn: this.eyes.map((e) => [e.ball.rotation.y, e.ball.rotation.x]), lidsAt: this.eyes.map((e) => [e.lidU.rotation.x, e.lidD.rotation.x]), blinkL: this.eyeLids.map((l) => l.blink), gazeW: gz, eyeW: ec, lookW: lw });
    }
    // the skin's shapes, the brows riding them
    morphWeights(c, this.weights, Fp.lipPeel ?? 0);
    for (const m of [this.face, ...this.brows]) {
      const inf = m?.morphTargetInfluences;
      if (inf) for (let i = 0; i < this.weights.length; i++) inf[i] = this.weights[i];
    }
    // the jaw turns about its hinge as the skin's arc does; the tongue lifts its tip and reaches
    const M = mouthFrame(this.id);
    const P = M.pivot;
    this.jaw.matrix
      .makeTranslation(P[0] + c.jawSide * 0.006 * M.k, P[1], P[2] + c.jawFwd * 0.005 * M.k)
      .multiply(new THREE.Matrix4().makeRotationX(JAW.open * c.jawOpen))
      .multiply(new THREE.Matrix4().makeTranslation(-P[0], -P[1], -P[2]));
    this.jaw.matrixWorldNeedsUpdate = true;
    const tp = tonguePivot(this.id);
    // (LAUGH_TONGUE: a laugh's resting tongue lower and back, so the gap before its upper lip lifts reads dark)
    const lt = LAUGH_TONGUE.on ? Math.max(ss01(0, LAUGH_TONGUE.full, this.laughW), LAUGH_TONGUE_Q?.[2] ?? 0) * (1 - ss01(LAUGH_TONGUE.open[0], LAUGH_TONGUE.open[1], c.jawOpen)) : 0;
    // r3:lips (TONGUE_REST): the resting tongue lies lower and further back in an open mouth; it comes up whole for an L or a TH
    const tr = TONGUE_REST.on ? 1 - Math.min(1, Math.max(c.tongueUp, c.tongueOut)) : 0;
    this.tongue.matrix
      .makeTranslation(tp[0], tp[1] + (c.tongueOut * TONGUE.outUp - lt * LAUGH_TONGUE.down - tr * TONGUE_REST.down) * M.k, tp[2] + (c.tongueOut * TONGUE.out + c.tongueUp * TONGUE.upFwd - lt * LAUGH_TONGUE.back - tr * TONGUE_REST.back - (TONGUE_SEAT.on ? TONGUE_SEAT.back * (1 - Math.min(1, c.tongueOut)) : 0)) * M.k)
      .multiply(new THREE.Matrix4().makeRotationX(-TONGUE.up * c.tongueUp))
      .multiply(new THREE.Matrix4().makeTranslation(-tp[0], -tp[1], -tp[2]));
    this.tongue.matrixWorldNeedsUpdate = true;
    setMouth(this.uniforms, Fp.mouth ?? MOUTH_REST);
    // (a sealed pucker's lips meet without the long closed line: materials.ts MOUTH_LINE_SEAL fades it outside the hole)
    // r3:lips3 (PUCKER_HOLE): the shade's seal gives way as the jaw opens, as the lips' own does
    const sealS = sealOf(c.lipPucker) * (PUCKER_HOLE.on ? 1 - ss01(SEAL.open[0], SEAL.open[1], c.jawOpen) : 1);
    if (this.uniforms.uMouthLine) this.uniforms.uMouthLine.value.w = sealS * (1 - Math.min(1, c.mouthClose));
    // (MOUTH_SHADE: the teeth and the tongue in the mouth's shadow while it's barely open)
    {
      // (a sealed pucker's small hole is shaded too, MOUTH_SHADE.seal)
      // r3:lips (TEETH_LIT): how round the mouth is for the shade: a sealed pucker in full, an open rounding (sh, r, oh) in part
      const rnd0 = Math.min(1, c.lipPucker + 0.7 * c.lipFunnel);
      const sealT = PUCKER_HOLE.on ? PUCKER_HOLE.lit * sealS : sealS;
      const rnd = TEETH_LIT.on ? Math.max(sealT, TEETH_LIT.round * rnd0) : rnd0;
      const o = (c.jawOpen * (1 - Math.min(1, c.mouthClose)) + MOUTH_SHADE.lips * Math.max(c.upperLipRaiseL, c.upperLipRaiseR, c.lowerLipDepressL, c.lowerLipDepressR, c.lipFunnel * 0.5) * (1 - Math.min(1, c.mouthClose))) * (1 - MOUTH_SHADE.seal * sealT) * (1 - MOUTH_SHADE.round * rnd);
      // (and darker still inside a round mouth: MOUTH_SHADE.roundMin, the teeth out of sight in a pout)
      const mn = MOUTH_SHADE.min * (1 - MOUTH_SHADE.roundMin * rnd);
      // r3:lips (TEETH_LIT.full): a slightly parted mouth's teeth are lit sooner: a soft light edge, not a dark slot
      const f = mn + (1 - mn) * ss01(MOUTH_SHADE.open[0], TEETH_LIT.on ? TEETH_LIT.full : MOUTH_SHADE.open[1], o);
      this.inMouth.forEach((t, i) => {
        // (darkened toward a warm brown, TEETH_LOOK.shade, not grey)
        const w = 1 - f;
        // (the laugh's teeth lit brighter, LAUGH_FACE.teeth; the teeth are the first)
        // (and the teeth a raised upper lip shows, TEETH_SHOW)
        const show = Math.min(1, Math.max(c.upperLipRaiseL, c.upperLipRaiseR)) * (1 - Math.min(1, c.mouthClose));
        t.m.color.copy(t.col).multiplyScalar(f * (i === 0 ? 1 + Math.max(LAUGH_FACE.teeth * this.laughTeeth, TEETH_SHOW.k * show) : 1));
        t.m.color.r *= 1 + (TEETH_LOOK.shade[0] - 1) * w;
        t.m.color.g *= 1 + (TEETH_LOOK.shade[1] - 1) * w;
        t.m.color.b *= 1 + (TEETH_LOOK.shade[2] - 1) * w;
        t.m.clearcoat = t.coat * f;
        t.m.specularIntensity = t.spec * f;
        // r3:lips (TONGUE_DIM): the tongue lies in the mouth's own shade however wide it opens
        if (i === 1 && TONGUE_DIM.on) {
          t.m.color.multiplyScalar(TONGUE_DIM.k);
          t.m.clearcoat *= TONGUE_DIM.gloss;
          t.m.specularIntensity *= TONGUE_DIM.gloss;
        }
      });
    }
    // the skin's creases (materials.ts toyWrinkles) follow the channels that make them
    const U = this.uniforms;
    U.uWrinkA?.value.set(c.browInnerUpL, c.browInnerUpR, c.browDownL, c.browDownR);
    U.uWrinkB?.value.set(c.squintL + LIDS.cheek * c.cheekRaiseL, c.squintR + LIDS.cheek * c.cheekRaiseR, (c.noseWrinkleL + c.noseWrinkleR) * 0.5, c.chinRaise);
  }

  /** the channels this pose asks for (pure in the pose) */
  private poseChannels(Fp: FacePose) {
    const c = this.channels;
    for (const k in c) c[k as keyof Channels] = 0;
    mouthToCh(Fp.mouth ?? MOUTH_REST, c);
    browsToCh(Fp.brows, c);
    const lids = Fp.lids ?? 0, squint = Fp.squint ?? 0;
    c.lidDownL += Math.max(0, lids);
    c.lidDownR += Math.max(0, lids);
    c.lidUpL += Math.max(0, -lids);
    c.lidUpR += Math.max(0, -lids);
    c.squintL += squint;
    c.squintR += squint;
    if (Fp.ch) addCh(c, Fp.ch);
    // (CHEEK_KNEE: a stacked cheek raise eases off instead of ballooning)
    for (const n of ['cheekRaiseL', 'cheekRaiseR'] as const) if (c[n] > CHEEK_KNEE.at) c[n] = CHEEK_KNEE.at + (c[n] - CHEEK_KNEE.at) * CHEEK_KNEE.slope;
    // (LAUGH_FACE: a laughing mouth is a D with the upper teeth showing, a thin lower lip, the jaw not gaping)
    {
      const lf = Math.max(0, Math.min(1, Fp.laugh ?? 0));
      this.laughW = lf;
      this.laughTeeth = 0;
      if (lf > 0) {
        const os = lf * ss01(LAUGH_FACE.jaw[0], LAUGH_FACE.jaw[1], c.jawOpen);
        this.laughTeeth = os;
        c.upperLipRaiseL = Math.max(c.upperLipRaiseL, LAUGH_FACE.upLip * os);
        c.upperLipRaiseR = Math.max(c.upperLipRaiseR, LAUGH_FACE.upLip * os);
        c.lipRollInD += LAUGH_FACE.thinLow * os;
        c.lipStretchL *= 1 - LAUGH_FACE.stretch * lf;
        c.lipStretchR *= 1 - LAUGH_FACE.stretch * lf;
        c.tongueUp *= 1 - LAUGH_FACE.tongue * lf;
        if (c.jawOpen > LAUGH_FACE.knee) c.jawOpen -= (c.jawOpen - LAUGH_FACE.knee) * (1 - LAUGH_FACE.slope) * lf;
      }
    }
    // (PUCKER_OPEN: a pucker gives way to the funnel as the jaw opens: pursed hard over an opening jaw, the lips parted in a
    // jagged star (a W going into "want", critic r13 at 12 11.92); an open round mouth is the funnel's, not the pucker's)
    {
      const jo = ss01(PUCKER_OPEN.from, PUCKER_OPEN.to, c.jawOpen) * PUCKER_OPEN.by;
      const pk = Math.min(c.lipPucker, PUCKER_OPEN.max);
      c.lipFunnel = Math.max(c.lipFunnel, c.lipFunnel + pk * jo * PUCKER_OPEN.toFunnel);
      c.lipPucker = pk * (1 - jo);
    }
    // (the flesh's follow-through, FLESH_LAG)
    if (Fp.lag) c.fleshY += animOn('fleshcalm') ? FLESH_SOFT.max * Math.tanh((FLESH_SOFT.gain * Fp.lag[1]) / FLESH_SOFT.max) : Math.max(-FLESH_LAG.max, Math.min(FLESH_LAG.max, FLESH_LAG.gain * Fp.lag[1]));
    // (a rounded mouth wins over the smile's corners: speaking OO, W, R or SH through a smile, the corners stayed wide and
    // every shape read as the same horizontal slot, critic r6; ROUND_OVER)
    // (an open jaw evens the corners: a corner pulled down or the mouth pushed to one side, opened by the jaw, tore the
    // opening into a pointed wedge at that corner, critic r6 at 16 23.54 and 32.93; ROUND_OVER.open)
    // (STRETCH_ASYM: the two sides' stretch differ by at most this: one corner stretched out alone slid the mouth onto the far
    // cheek in three-quarter, a smear, critic r15 at 16 30.17-30.75)
    {
      const d = c.lipStretchL - c.lipStretchR;
      if (Math.abs(d) > STRETCH_ASYM) {
        const m = (c.lipStretchL + c.lipStretchR) / 2, h = (Math.sign(d) * STRETCH_ASYM) / 2;
        c.lipStretchL = m + h;
        c.lipStretchR = m - h;
      }
    }
    roundOver(c, Fp.speechPull);
    clampCh(c);
    // (look-dev: &toychzero=channel,... zeroes those channels, to find which one makes a shape)
    if (CH_ZERO) for (const n of CH_ZERO) if (n in c) c[n as keyof Channels] = 0;
  }

  /** each eye's turn in its socket as the look asks it (yaw with the eyes' own offsets, pitch), and the lids' inputs */
  private eyeWant: { yaw: number; pitch: number; dx: number }[] = [];
  private eyeLids = [0, 1].map(() => ({ blink: 0, droop: 0, squint: 0, brow: 0, roll: 0, lift: 0 }));
  /** the look target in the head's space as last posed (EYE_READ) */
  private tgtHead: THREE.Vector3 | null = null;
  /** the lens (world) the eyes are turned for now (NaN: none since the last pose) */
  private eyeLens = new THREE.Vector3(NaN, NaN, NaN);
  /**
   * the eyes turned as asked within EYE_TURN, the lens at `lens` (world; null: no lens, only the turn's limit), and the
   * lids that follow the turn
   */
  private aimEyes(lens: THREE.Vector3 | null) {
    const F = FACE[this.id];
    // (EYE_READ: each eye's lens yaw and the turn that centres its iris in the opening that lens sees; the read both take:
    // the mean of the two eyes' reads as the 3D aim puts them, + toward the head's +x)
    const cys = this.eyes.map((e) => {
      if (!lens) return 0;
      const lc = lens.clone().applyMatrix4(e.group.matrixWorld.clone().invert());
      return Math.atan2(lc.x, lc.z);
    });
    const mids = cys.map((cy) => EYE_READ.a[this.id] + EYE_READ.b * Math.max(EYE_READ.lim[0], Math.min(EYE_READ.lim[1], cy)));
    let read = 0;
    if (lens && EYE_READ.on) {
      // (each eye weighted by how much of it the lens sees: an eye seen from its nose's side, the far eye of a three-quarter
      // view, foreshortens and goes behind the nose, `far`)
      let sw = 0;
      this.eyes.forEach((_e, i) => {
        const w = 1 - ss01(EYE_READ.far[0], EYE_READ.far[1], -cys[i]);
        read += ((this.eyeWant[i]?.yaw ?? 0) - mids[i]) * (i === 0 ? 1 : -1) * w;
        sw += w;
      });
      read /= Math.max(1e-3, sw);
      if (this.tgtHead && EYE_READ.lead) {
        this.headGroup.updateWorldMatrix(true, false);
        const l = lens.clone().applyMatrix4(this.headGroup.matrixWorld.clone().invert());
        const m = new THREE.Vector3(0, this.anchors.eyeL[1], this.anchors.eyeL[2]);
        const d = Math.atan2(this.tgtHead.x - m.x, this.tgtHead.z - m.z) - Math.atan2(l.x - m.x, l.z - m.z);
        read += EYE_READ.lead * Math.sin(d);
      }
    }
    this.eyes.forEach((e, i) => {
      const { blink, droop, squint, brow, roll, lift } = this.eyeLids[i];
      const want = { ...(this.eyeWant[i] ?? { yaw: 0, pitch: 0, dx: 0 }) };
      // (EYE_TURN: from the side, hardly at all away from the lens)
      let mx = EYE_TURN.max;
      let kSide = 0;
      if (lens) {
        const cy = cys[i];
        // (EYE_READ: the iris where the read puts it in the opening this lens sees; + read is toward the head's +x, which is
        // this eye's outer side for the left eye and its nose's side for the right)
        if (EYE_READ.on) {
          // (EYE_FAR.read: the far eye's opening is narrow, and the same turn takes its iris further into its corner)
          const r = mids[i] + read * (i === 0 ? 1 : -1) * (1 - EYE_FAR.read * ss01(EYE_FAR.from, EYE_FAR.to, -cy));
          want.yaw += (r - want.yaw) * (1 - ss01(EYE_READ.back[0], EYE_READ.back[1], Math.abs(cy)));
        }
        kSide = ss01(EYE_TURN.side[0], EYE_TURN.side[1], Math.abs(cy));
        if (want.yaw * cy < 0) mx = EYE_TURN.max + (EYE_TURN.away - EYE_TURN.max) * kSide;
      }
      const yaw = eyeTurn(want.yaw, mx);
      const pitch = want.pitch + (eyeTurn(want.pitch, EYE_TURN.sidePitch) - want.pitch) * kSide;
      // (&toyfacelog: each eye's ask and turn for the lens that drew it, tools/toyface/eyelog.mts)
      if (FACE_LOG && lens) {
        const lg = (globalThis as { __toyFaceLog?: Record<string, { eyes?: unknown[] }> }).__toyFaceLog?.[this.id];
        if (lg) {
          // (the ball's gaze in the world, and its angle to the lens and to the look target)
          e.ball.updateMatrixWorld(true);
          const c0 = new THREE.Vector3().setFromMatrixPosition(e.ball.matrixWorld);
          const gz = new THREE.Vector3(0, 0, 1).transformDirection(e.ball.matrixWorld);
          const th = (lg as { tgtH?: number[] }).tgtH;
          this.headGroup.updateMatrixWorld(true);
          const tl = th ? new THREE.Vector3().fromArray(th).applyMatrix4(this.headGroup.matrixWorld).toArray() : null;
          const ang = (p: THREE.Vector3) => THREE.MathUtils.radToDeg(gz.angleTo(p.clone().sub(c0)));
          // (the gaze's sideways error to the target, in the head's frame: + toward the head's +x)
          const hInv = this.headGroup.matrixWorld.clone().invert();
          const gH = gz.clone().transformDirection(hInv), tH = tl ? new THREE.Vector3().fromArray(tl).sub(c0).transformDirection(hInv) : null;
          const side = tH ? THREE.MathUtils.radToDeg(Math.atan2(gH.x, gH.z) - Math.atan2(tH.x, tH.z)) : NaN;
          (lg.eyes ??= [])[i] = { want: want.yaw, mx, kSide, yaw, pitch, lensYaw: Math.atan2(lens.clone().applyMatrix4(e.group.matrixWorld.clone().invert()).x, lens.clone().applyMatrix4(e.group.matrixWorld.clone().invert()).z), toLens: ang(lens), toTgt: tl ? ang(new THREE.Vector3().fromArray(tl)) : NaN, side };
        }
      }
      if (EYE_FIX) e.ball.rotation.set(EYE_FIX[1], EYE_FIX[0], 0, 'YXZ');
      else e.ball.rotation.set(pitch, yaw, 0, 'YXZ');
      const m3 = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e.ball.rotation));
      e.uni.uGaze.value.copy(m3);
      // (EYE_FAR: the far eye of a three-quarter view, seen from its nose's side, its squint eased)
      const kFar = lens ? ss01(EYE_FAR.from, EYE_FAR.to, -cys[i]) : 0;
      const cr0 = ss01(LID_CRESCENT.from, LID_CRESCENT.to, squint);
      const cr = cr0 * (1 - EYE_FAR.bend * kFar);
      // (LAUGH_FACE.eyes: laughing, the upper lid stays relaxed and the lower lid makes the crescent)
      const lw = this.laughW, LE = LAUGH_FACE.eyes;
      // (LID_SPAN: a new head's lids travel less, in its smaller opening)
      const K = HEAD2[this.id] ? LID_SPAN.k : 1;
      // (LID_SPAN.upSquint: a smile's squint comes from the lower lid; the upper lid's share of it is smaller still)
      const KU = HEAD2[this.id] ? LID_SPAN.upSquint : 1;
      const open = F.lidUp + (HEAD2[this.id] ? LID_SPAN.restUp : 0) - K * (droop * LIDS.droop + brow * LIDS.browLid - LIDS.worryOpen * Math.min(1.3, lift) - (EYE_FAR.open + EYE_FAR.openSq * cr0) * kFar) - KU * (squint * LIDS.upSquint + LID_CRESCENT.upDown * cr * (1 - LE.upKeep * lw)) - pitch * 0.75 * (1 - LE.pitchKeep * lw);
      const shut = -0.16 * (HEAD2[this.id] ? 0.6 : 1) - pitch * 0.2 + K * LIDS.squeeze * Math.min(squint, 1.6);
      const eU = open + (shut - open) * (blink + (ss01(LE.squeeze[0], LE.squeeze[1], blink) - blink) * lw);
      // (LID_SPAN.lowLook: on a new head the lower lid hardly rises with an upward look: it is a thin edge under the ball, and
      // following the look up it filled the opening's lower part with a band of lid, a bag under the eye)
      const pLow = pitch * 0.3 * (HEAD2[this.id] && pitch < 0 ? LID_SPAN.lowLook : 1);
      const lowOpen = Math.min(F.lidDown + K * (squint * LIDS.lowGain + LE.lowUp * lw) - pLow, open - LIDS.gap, K * (LID_CRESCENT.lowMax + LE.lowUp * lw) - pLow + (1 - cr) * 0.6) - K * EYE_FAR.low * kFar * cr0;
      const eD = lowOpen + (shut - 0.035 - lowOpen) * blink * 0.75;
      e.lidU.rotation.set(-eU, 0, K * roll * (1 - blink));
      e.lidD.rotation.set(-eD, 0, 0);
      // (LID_SHUT: a shut eye sits lower in its socket, the ball and its lids flattened along the look)
      // (r3:face: not on a HEAD2 head, whose lids turn inside the face's own skin: flattened, a shut lid sank under the opening's rim, an empty socket)
      e.group.scale.z = HEAD2[this.id] ? 1 : 1 - LID_SHUT.flat * ss01(LID_SHUT.from, 1, blink);
      // (LID_CRESCENT: the edges arch in a hard squint)
      this.bendLids(e, [K * LID_CRESCENT.up * cr, K * LID_CRESCENT.low * cr, K * LID_CRESCENT.up * cr, K * LID_CRESCENT.up * cr], F.eye.r);
      e.uni.uLidU.value = eU;
      e.uni.uLidD.value = eD;
      // (the ball's shader shades under the lids' real edges: the upper lid's roll and the crescent's bend, eyes.ts)
      e.uni.uLidRoll.value = K * roll * (1 - blink);
      e.uni.uLidBend.value.set(K * LID_CRESCENT.up * cr, K * LID_CRESCENT.low * cr);
    });
  }
  /** bend an eye's lid shells (upper, lower, lash) about its x axis, their sides down by b × (x / r)², from their rest shapes (pure: rest in, bent out) */
  private bendLids(e: EyeRig, b: number[], r: number) {
    const B = e.bend;
    if (!B) return;
    B.meshes.forEach((m, i) => {
      if (Math.abs(B.now[i] - b[i]) < 1e-4) return;
      B.now[i] = b[i];
      const g = m.geometry;
      const P = g.getAttribute('position') as THREE.BufferAttribute, N = g.getAttribute('normal') as THREE.BufferAttribute;
      const { p, n } = B.rest[i];
      const pa = P.array as Float32Array, na = N.array as Float32Array;
      for (let v = 0; v < p.length; v += 3) {
        const x = p[v], q = Math.min(1, (x / r) ** 2);
        // (the sides come down b × (x / r)²: a turn of +a about x takes the front (+z) down)
        const a = b[i] * q, c = Math.cos(a), sn = Math.sin(a);
        pa[v] = x;
        pa[v + 1] = p[v + 1] * c - p[v + 2] * sn;
        pa[v + 2] = p[v + 1] * sn + p[v + 2] * c;
        na[v] = n[v];
        na[v + 1] = n[v + 1] * c - n[v + 2] * sn;
        na[v + 2] = n[v + 1] * sn + n[v + 2] * c;
      }
      P.needsUpdate = true;
      N.needsUpdate = true;
    });
  }

  /**
   * the eyes for the camera that draws them (the ball's and the lids' onBeforeRender): only the drawing lens knows which
   * side of the ball the iris must stay on, and it isn't known when the cast is posed (the eye-line cheat's camera, on
   * the Blocking's heads, sat 40 deg round from the shot's lens for 01's June at 36.4 s, and the overture's last shot
   * is framed by the exterior look after the kitchen's own camera: 00's Felix at 42.6-44.1 s). Turned once per lens and
   * pose, the eye's world matrices brought up to date; any pass that draws them with another camera turns them for that
   * camera while it draws (the shadow passes call onBeforeShadow, not this, and the eyes cast no shadow)
   */
  eyesFor(camera: THREE.Camera) {
    const p = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (p.equals(this.eyeLens)) return;
    this.eyeLens.copy(p);
    this.aimEyes(p);
    for (const e of this.eyes) e.group.updateMatrixWorld(true);
    // (&toyfacelog: the eyes as this lens draws them, in the world: each ball's centre, its gaze (the iris's axis), its
    // socket's axis (the opening's middle) and radius, the lens and the look target; tools/toyface/eyeline.mts)
    if (FACE_LOG) {
      const lg = (globalThis as { __toyFaceLog?: Record<string, { tgtH?: number[]; drawn?: unknown }> }).__toyFaceLog?.[this.id];
      if (lg) {
        this.headGroup.updateMatrixWorld(true);
        const tw = lg.tgtH ? new THREE.Vector3().fromArray(lg.tgtH).applyMatrix4(this.headGroup.matrixWorld).toArray() : null;
        const r = FACE[this.id].eye.r;
        lg.drawn = {
          lens: p.toArray(),
          tgt: tw,
          eyes: this.eyes.map((e) => {
            const c = new THREE.Vector3().setFromMatrixPosition(e.ball.matrixWorld);
            const sx = new THREE.Vector3().setFromMatrixScale(e.ball.matrixWorld).y;
            return { c: c.toArray(), g: new THREE.Vector3(0, 0, 1).transformDirection(e.ball.matrixWorld).toArray(), sock: new THREE.Vector3(0, 0, 1).transformDirection(e.group.matrixWorld).toArray(), out: new THREE.Vector3(1, 0, 0).transformDirection(e.group.matrixWorld).toArray(), up: new THREE.Vector3(0, 1, 0).transformDirection(e.group.matrixWorld).toArray(), r: r * sx, yaw: e.ball.rotation.y, pitch: e.ball.rotation.x };
          }),
        };
      }
    }
  }

  /** feed the eye shader this frame's lights (view space) */
  lightEyes(L: EyeLights) {
    for (const e of this.eyes) {
      const u = e.uni;
      u.uKeyDir.value.copy(L.key.dir);
      u.uKeyCol.value.copy(L.key.col);
      u.uFillDir.value.copy(L.fill.dir);
      u.uFillCol.value.copy(L.fill.col);
      u.uBlueDir.value.copy(L.blue.dir);
      u.uBlueCol.value.copy(L.blue.col);
      u.uAmb.value.copy(L.amb);
      u.uCatch1.value.copy(L.catch1);
      u.uCatch2.value.copy(L.catch2);
      u.uCatchB.value.copy(L.catchBlue);
      u.uCatchBAmt.value = L.catchBlueAmt;
    }
  }
}
