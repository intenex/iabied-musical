import * as THREE from 'three';
import { minJerk, move, springKick, wobble } from '../kit/motion.ts';
import type { Frame } from '../kit/motion.ts';
import type { Sphere, Box } from '../kit/contact.ts';
import { buildPuppetParts, type PuppetParts, type HandShape, HAND_SHAPES } from './qz-puppets-parts.ts';
import { MOUTH_SHAPES, type MouthName } from './qz-puppets-sculpt.ts';
import { lipsync, acting, LIPSYNC, ACTING, type Lipsync, type Acting, type SungWord } from './qz-perform.ts';
export { syllables, LIPSYNC, ACTING } from './qz-perform.ts';

/**
 * THE PUPPETS (No. 09 "Could a Superintelligence Do That?", builder B; used by
 * every section): THE HOSTESS and MR. SOBERSKEPTIC, 1960s stop-motion puppets
 * built in code. Storyboard: docs/storyboard-09.md › The look. Stable API: it
 * only grows (A, C, D and E build on it).
 *
 * ── Units and frames ─────────────────────────────────────────────────────
 *   Metres at human scale (the set is human scale): the hostess stands about
 *   1.74 m to the crown (her beehive takes her past 2 m), the skeptic 1.62 m.
 *   `pos` is the point between the feet on the floor; yaw 0 faces +Z; the
 *   puppet's +X is its own LEFT.
 *
 * ── Setup (once, in your section's setup) ────────────────────────────────
 *   const hostess = new Puppet('hostess', { env: cin.envMap });
 *   const skeptic = new Puppet('skeptic', { env: cin.envMap });
 *   ctx.group.add(hostess.group, skeptic.group);
 *   await Promise.all([hostess.ready, skeptic.ready]);   // sculpts are meshed once per page and cached
 *   hostess.speak(ctx.clock.linesIn('v1').filter((l) => l.voice === 'lead'));   // her mouths
 *   skeptic.speak(ctx.clock.linesIn('v1').filter((l) => l.voice === 'duet'));   // his mouths
 *     speak(lines) adds lines (anything with words [{ text, t0, t1 }]) to the puppet's
 *     REPLACEMENT-MOUTH track and its PERFORMANCE (heroes/qz-perform.ts): the mouth opens and closes
 *     through in-between replacement mouths sized to each syllable (LIPSYNC), and the head and body
 *     perform each phrase (a posture, dips on the stressed words, a breath before, blinks; ACTING).
 *     Call it for every line the puppet sings in your section (or once with all of them).
 *
 * ── Every sub-frame (update; pure function of time) ──────────────────────
 *   puppet.update(t, pose)          PuppetPose (all optional):
 *     pos, yaw, scale                 placement (world; scale 1 = the sizes above)
 *     frameT                          pass sub.frameT: mouth and blink swaps happen on whole frames
 *                                     (crisp replacement swaps, like real stop motion, no ghosting)
 *     look                            world point the puppet looks at (head turns, clamped ±75°;
 *                                     the eyes track the rest); null/undefined = straight ahead
 *     lookAmt                         0..1 how far the head follows (default 0.75; the eyes always do)
 *     lookKeys                        [[t, point], …] a look that changes on keys: the eyes lead, the head
 *                                     follows eased (LOOK_EASE); use it instead of switching `look`
 *     lean, sway, twist               body: forward (+) / back, sideways (+ toward its left),
 *                                     turn of the shoulders (+ toward its left), radians
 *     nod, tilt                       head nod (+ down) and tilt (+ toward its left), radians
 *     arms                            a named arm pose, a weighted mix { cardUp: 0.7, rest: 0.3 }, or a
 *                                     timeline (u) => armsAt(u, keys) (performed changes; a timeline gets
 *                                     overlapping action: forearm and hand ARM_LAG behind the upper arm)
 *     ik                              { L?, R?, wL?, wR? } world WRIST targets blended over the arms
 *                                     (weight 0..1): to touch something exactly (the buzzer).
 *                                     Use puppet.wristForPalm(side, palmPoint, palmNormal) to aim the palm.
 *     hands                           { L?, R? } finger shapes overriding the pose's (HAND_SHAPES names)
 *     smile                           0..1 (cheeks lift, rest mouth smiles)
 *     wink                            0..1 the hostess's wink (her left eye: screen right when she faces you)
 *     brow                            −1..1 brows (+ raised); the skeptic's raised eyebrow is browL
 *     browL, browR                    per brow, added to brow
 *     blink                           0..1 forces the lids (default: blinks by itself every few s)
 *     eyesOpen                        0..1 lid opening scale (0.8 = sceptical squint) default 1
 *     mouth                           force a mouth: 'closed' | 'A' | 'E' | 'O' | 'F' | 'smile' | 'grim'
 *                                     (default: the speak() track, else the rest mouth)
 *     talk                            0..1 how much the speak() track drives the mouth (default 1)
 *     perform                         0..1 how much the singing performance moves head and body (default 1)
 *     card                            hostess: question card number in her LEFT glove (0 = none)
 *     cardText                        override the card's face text (default PUPPETS.card(n))
 *     cardFill                        0..1 the card's shadow-side bounce (default 0): a face turned from every
 *                                     lamp reads as the cream card, dim and warm, not as a black slab
 *     cardFace                        'camera' (the printed face turned away from her, to the audience) |
 *                                     'her' (she reads it) | 0..1 (the turn between). Default: follows the
 *                                     gesture: held up (cardUp, present, point) it turns face-out; at rest
 *                                     she reads it
 *     mic                             hostess: the stick mic in her RIGHT glove (default true)
 *     breathe                         idle breathing and weight shift (default 1)
 *     visible                         false hides it
 *
 * ── Arm poses (ARM_POSES; both puppets know all of them) ─────────────────
 *   rest       hostess: card at her waist (left), mic low (right). skeptic: arms at his sides
 *   present    the free arm sweeps out, palm up, toward the exhibit at its +Z/+X diagonal
 *              (hostess: her LEFT arm with the card; mirror with yaw). skeptic: same gesture
 *   cardUp     hostess: the card held up beside her face, toward camera
 *   mic        hostess: the mic up at her lips (sing); skeptic: hands on the podium (= podium)
 *   point      the right index points ahead (skeptic) / left index (hostess)
 *   crossArms  arms folded high on the chest (the skeptic's default attitude)
 *   scoff      a wave-off: the right hand flicks out, palm away ("Pfft!")
 *   protest    the right index finger raised up beside the face ("I thought…")
 *   slam       the right hand raised high, flat, ready to come down (pair with ik for the hit)
 *   shrug      both palms up, shoulders up
 *   podium     both hands resting on the podium edge in front of him
 *   take       hostess: the left glove reaches down to the lectern's card stack
 *   wave       the right hand up, waving (the wave's swing comes from t)
 *
 *   armsAt(t, keys, o?) → ArmMix      a performed timeline: keys = [[t0, pose], [t1, pose, lead?], …];
 *                                     each change starts `lead` s before its key (default 0.32),
 *                                     anticipates, travels on the joints' arcs and overshoots-and-
 *                                     settles (kit/motion.ts move()). Key on word times.
 *
 * ── Queries (world space, after update) ──────────────────────────────────
 *   puppet.anchor(name, out?)         'head' (face centre), 'eyes', 'mouth', 'chest', 'top' (crown /
 *                                     hair top), 'handL', 'handR' (palms), 'card' (centre of the card),
 *                                     'mic' (the grille), 'feet'
 *   puppet.grip(side) → Frame         the hand's grip frame (world): +Z along what it holds
 *   puppet.wristForPalm(side, p, n)   world wrist target that lays that palm flat on point p with
 *                                     normal n (for ik; e.g. slamming the buzzer)
 *   puppet.spheres() → Sphere[]       the hands' collision spheres for kit/contact.ts probes
 *   puppet.cardBox() → Box | null     the held card's oriented box (probe the other fingers against it)
 *   puppet.height                     crown height at scale 1 (m)
 *
 * ── Built to be edited ───────────────────────────────────────────────────
 *   Proportions, colours and the sculpts: heroes/qz-puppets-parts.ts (RIG, LOOK, the sculpt
 *   functions, one comment per primitive). Arm poses: ARM_DEFS below (wrist targets in figure
 *   space, authored for the LEFT arm with +x = outward; the right arm mirrors). Mouth rules:
 *   heroes/qz-perform.ts (LIPSYNC, ACTING). Blink timing: BLINK. Arm overlap: ARM_LAG. Card face: PUPPETS in songs/quiz/copy.ts.
 */

export type PuppetKind = 'hostess' | 'skeptic';

export const ARM_POSES = ['rest', 'present', 'cardUp', 'mic', 'point', 'crossArms', 'scoff', 'protest', 'slam', 'shrug', 'podium', 'take', 'wave'] as const;
export type ArmPose = (typeof ARM_POSES)[number];
export type ArmMix = Partial<Record<ArmPose, number>>;
/** a replacement mouth: the key shapes (closed, A, E, O, F, smile, grim) and their in-betweens (A1, A2, E1, O1, smile1) */
export type MouthShape = MouthName;
export const MOUTHS: MouthShape[] = [...MOUTH_SHAPES];
export type Side = 'L' | 'R';

export interface IkTargets {
  L?: THREE.Vector3Like;
  R?: THREE.Vector3Like;
  wL?: number;
  wR?: number;
}

export interface PuppetPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  scale?: number;
  frameT?: number;
  look?: THREE.Vector3Like | null;
  /** a look that changes: [[t, world point], …] in time order (overrides `look`). At each key the eyes move first
   *  (a quick saccade, LOOK_EASE.eyes) and the head follows over LOOK_EASE.head, starting LOOK_EASE.lag later:
   *  a head never snaps to a new target */
  lookKeys?: [number, THREE.Vector3Like][];
  lookAmt?: number;
  lean?: number;
  sway?: number;
  twist?: number;
  nod?: number;
  tilt?: number;
  /** a pose, a mix, or a timeline `(t) => ArmMix` (e.g. `(u) => armsAt(u, keys)`): a timeline gets overlapping
   *  action, the forearm and the hand following the upper arm ARM_LAG late */
  arms?: ArmPose | ArmMix | ((t: number) => ArmMix);
  ik?: IkTargets;
  hands?: { L?: keyof typeof HAND_SHAPES; R?: keyof typeof HAND_SHAPES };
  smile?: number;
  wink?: number;
  brow?: number;
  browL?: number;
  browR?: number;
  blink?: number;
  eyesOpen?: number;
  mouth?: MouthShape;
  talk?: number;
  /** 0..1 how much the singing performance (heroes/qz-perform.ts: the head's postures and dips, the breath, the
   *  phrase blinks, the chest following) moves the puppet while it sings (default 1) */
  perform?: number;
  card?: number;
  cardText?: string;
  cardFace?: 'camera' | 'her' | number;
  /** 0..1 the card's shadow-side bounce (qz-puppets-parts.ts CARD_FILL); default 0 */
  cardFill?: number;
  mic?: boolean;
  breathe?: number;
  visible?: boolean;
}

export interface SpokenLine {
  words: { text: string; t0: number; t1: number }[];
}

// ====================================================================== arm poses
type V3 = [number, number, number];
/**
 * One arm's pose, authored for the LEFT arm in figure space (+x = outward, +y up,
 * +z forward). w: the wrist target; fing: where the fingers point; palm: the
 * palm's normal; pole: where the elbow points; hand: the finger shape.
 */
interface ArmDef {
  w: V3;
  fing: V3;
  palm: V3;
  pole: V3;
  hand: keyof typeof HAND_SHAPES;
  /** extra shoulder lift (rad) */
  shrug?: number;
}
interface PoseDef {
  L: ArmDef;
  R: ArmDef;
}

/** the arm poses, per puppet (wrist targets relative to the figure; see the header) */
export const ARM_DEFS: Record<PuppetKind, Record<ArmPose, PoseDef>> = {
  hostess: {
    // the card held at her waist in the left glove, the mic held low in the right
    rest: {
      // (the card close in front of her waist: clear of a lectern's near edge 0.21 m in front of her)
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.2, 1.04, 0.1], fing: [-0.55, 0.25, 0.8], palm: [-0.9, 0, 0.3], pole: [0.7, -0.5, -0.4], hand: 'mic' },
    },
    present: {
      L: { w: [0.62, 1.3, 0.24], fing: [0.85, 0.1, 0.5], palm: [0.1, 1, 0.1], pole: [0.2, -1, -0.3], hand: 'present' },
      R: { w: [0.12, 1.38, 0.22], fing: [-0.3, 0.75, 0.55], palm: [-1, 0, 0.1], pole: [0.8, -0.6, -0.1], hand: 'mic' },
    },
    cardUp: {
      L: { w: [0.3, 1.6, 0.2], fing: [0.0, 0.9, 0.35], palm: [-0.2, 0.1, -1], pole: [0.7, -0.6, -0.3], hand: 'card' },
      R: { w: [0.12, 1.36, 0.24], fing: [-0.3, 0.75, 0.55], palm: [-1, 0, 0.1], pole: [0.8, -0.6, -0.1], hand: 'mic' },
    },
    mic: {
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.07, 1.42, 0.22], fing: [-0.4, 0.75, 0.5], palm: [-1, 0, 0.1], pole: [0.8, -0.6, -0.1], hand: 'mic' },
    },
    point: {
      L: { w: [0.42, 1.36, 0.42], fing: [0.4, 0.15, 1], palm: [-0.3, -0.6, 0.3], pole: [0.4, -0.8, -0.3], hand: 'point' },
      R: { w: [0.1, 1.4, 0.22], fing: [-0.35, 0.75, 0.55], palm: [-1, 0, 0.1], pole: [0.8, -0.6, -0.1], hand: 'mic' },
    },
    crossArms: {
      L: { w: [-0.12, 1.22, 0.2], fing: [-1, 0.15, -0.1], palm: [0, -0.2, -1], pole: [0.6, -0.6, 0.2], hand: 'relaxed' },
      R: { w: [-0.1, 1.17, 0.24], fing: [-1, 0.1, -0.15], palm: [0, -0.2, -1], pole: [0.6, -0.6, 0.2], hand: 'mic' },
    },
    scoff: {
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.36, 1.3, 0.3], fing: [0.4, 0.8, 0.3], palm: [0.2, 0.0, 1], pole: [0.6, -0.8, 0], hand: 'mic' },
    },
    protest: {
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.22, 1.5, 0.22], fing: [0, 1, 0.1], palm: [-0.2, 0, 1], pole: [0.5, -0.8, -0.2], hand: 'mic' },
    },
    slam: {
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.3, 1.7, 0.2], fing: [0, 0.6, 0.8], palm: [0, -1, 0], pole: [0.8, -0.4, -0.3], hand: 'mic' },
    },
    shrug: {
      L: { w: [0.38, 1.08, 0.24], fing: [0.6, 0.15, 0.8], palm: [0.1, 1, 0.2], pole: [0.4, -0.8, -0.4], hand: 'card', shrug: 0.12 },
      R: { w: [0.38, 1.08, 0.24], fing: [0.6, 0.15, 0.8], palm: [0.1, 1, 0.2], pole: [0.4, -0.8, -0.4], hand: 'mic', shrug: 0.12 },
    },
    podium: {
      // (hands resting on a lectern/podium top ~1.02 m high: the palms just on it)
      L: { w: [0.2, 1.09, 0.3], fing: [-0.2, -0.3, 1], palm: [0, -1, 0], pole: [0.5, -0.6, -0.6], hand: 'card' },
      R: { w: [0.2, 1.09, 0.3], fing: [-0.2, -0.3, 1], palm: [0, -1, 0], pole: [0.5, -0.6, -0.6], hand: 'mic' },
    },
    take: {
      // the glove over a lectern's card stack (0.42 m in front of her, top ~1.07 m): fingertips down to the top card
      L: { w: [0.09, 1.175, 0.3], fing: [-0.1, -0.75, 0.65], palm: [0, -1, 0.25], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.2, 1.04, 0.1], fing: [-0.55, 0.25, 0.8], palm: [-0.9, 0, 0.3], pole: [0.7, -0.5, -0.4], hand: 'mic' },
    },
    wave: {
      L: { w: [0.17, 1.03, 0.12], fing: [-0.25, 0.15, 1], palm: [-0.6, 0.6, 0.1], pole: [0.6, -0.4, -0.6], hand: 'card' },
      R: { w: [0.34, 1.62, 0.16], fing: [0.1, 1, 0.1], palm: [0, 0, 1], pole: [0.8, -0.5, -0.2], hand: 'present' },
    },
  },
  skeptic: {
    rest: {
      L: { w: [0.26, 0.82, 0.04], fing: [0.05, -1, 0.15], palm: [-1, 0, 0.1], pole: [0.2, 0, -1], hand: 'relaxed' },
      R: { w: [0.26, 0.82, 0.04], fing: [0.05, -1, 0.15], palm: [-1, 0, 0.1], pole: [0.2, 0, -1], hand: 'relaxed' },
    },
    present: {
      L: { w: [0.6, 1.16, 0.28], fing: [0.85, 0.1, 0.5], palm: [0.1, 1, 0.1], pole: [0.2, -1, -0.3], hand: 'present' },
      R: { w: [0.26, 0.82, 0.04], fing: [0.05, -1, 0.15], palm: [-1, 0, 0.1], pole: [0.2, 0, -1], hand: 'relaxed' },
    },
    cardUp: {
      L: { w: [0.3, 1.45, 0.2], fing: [0.0, 0.9, 0.35], palm: [-0.2, 0.1, -1], pole: [0.7, -0.6, -0.3], hand: 'card' },
      R: { w: [0.26, 0.82, 0.04], fing: [0.05, -1, 0.15], palm: [-1, 0, 0.1], pole: [0.2, 0, -1], hand: 'relaxed' },
    },
    mic: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
    },
    point: {
      // (the free hand stays resting on the podium: dropping it to his side would swing it through the top)
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.3, 1.22, 0.48], fing: [0.1, 0.1, 1], palm: [-0.3, -0.7, 0.2], pole: [0.4, -0.8, -0.3], hand: 'point' },
    },
    crossArms: {
      // folded high on the chest: forearms stacked, each hand tucked against the other arm's sleeve
      L: { w: [-0.105, 1.165, 0.2], fing: [-0.9, 0.35, -0.3], palm: [0.1, -0.3, -1], pole: [0.8, -0.55, 0.15], hand: 'relaxed' },
      R: { w: [-0.085, 1.115, 0.235], fing: [-0.9, 0.15, -0.35], palm: [0.1, -0.2, -1], pole: [0.8, -0.55, 0.15], hand: 'relaxed' },
    },
    scoff: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.42, 1.2, 0.34], fing: [0.55, 0.7, 0.3], palm: [0.3, 0.0, 1], pole: [0.6, -0.8, 0], hand: 'present' },
    },
    protest: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.24, 1.42, 0.24], fing: [-0.05, 1, 0.1], palm: [-0.3, 0, 1], pole: [0.5, -0.8, -0.2], hand: 'point' },
    },
    slam: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.26, 1.5, 0.3], fing: [0, 0.4, 1], palm: [0, -1, 0.2], pole: [0.8, -0.4, -0.3], hand: 'flat' },
    },
    shrug: {
      L: { w: [0.42, 0.98, 0.26], fing: [0.6, 0.1, 0.8], palm: [0.1, 1, 0.2], pole: [0.4, -0.8, -0.4], hand: 'present', shrug: 0.14 },
      R: { w: [0.42, 0.98, 0.26], fing: [0.6, 0.1, 0.8], palm: [0.1, 1, 0.2], pole: [0.4, -0.8, -0.4], hand: 'present', shrug: 0.14 },
    },
    podium: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
    },
    take: {
      L: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
      R: { w: [0.2, 1.065, 0.33], fing: [-0.15, 0.06, 1], palm: [0, -1, 0.06], pole: [0.5, -0.6, -0.6], hand: 'flat' },
    },
    wave: {
      L: { w: [0.26, 0.82, 0.04], fing: [0.05, -1, 0.15], palm: [-1, 0, 0.1], pole: [0.2, 0, -1], hand: 'relaxed' },
      R: { w: [0.36, 1.46, 0.16], fing: [0.1, 1, 0.1], palm: [0, 0, 1], pole: [0.8, -0.5, -0.2], hand: 'present' },
    },
  },
};

export interface ArmsAtOpts {
  /** each change starts this long before its key (s) */
  lead?: number;
  /** anticipation (fraction of the move) */
  antic?: number;
  /** overshoot (fraction) and settle time */
  over?: number;
  settle?: number;
}

/**
 * A performed arm timeline. keys: [[t, pose | mix], …] in time order. Each change
 * travels from the previous pose into the next over `lead` seconds ending AT its
 * key (so key the arrival on the word), with anticipation and overshoot.
 */
export function armsAt(t: number, keys: ([number, ArmPose | ArmMix] | [number, ArmPose | ArmMix, number])[], o: ArmsAtOpts = {}): ArmMix {
  if (!keys.length) return { rest: 1 };
  const asMix = (p: ArmPose | ArmMix): ArmMix => (typeof p === 'string' ? { [p]: 1 } : p);
  let cur = asMix(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    const [tk, pk] = keys[i];
    // a key's own lead (its third element) for a big change of pose (the arms crossing): a long, gentle move
    const own = keys[i][2];
    const lead = own ?? o.lead ?? 0.32;
    const t0 = tk - lead;
    if (t < t0) break;
    const u = own !== undefined ? move(t, t0, tk, { antic: 0.03, over: 0.04, settle: 0.4, pIn: 1.5, pOut: 1.9 }) : move(t, t0, tk, { antic: o.antic ?? 0.06, over: o.over ?? 0.08, settle: o.settle ?? 0.35, pIn: 1.7, pOut: 2.6 });
    const next = asMix(pk);
    cur = mixArms(cur, next, u);
  }
  return cur;
}

/** blend two arm mixes (k may overshoot 1 slightly: weights are clamped, so overshoot shows as a pushed pose) */
export function mixArms(a: ArmMix, b: ArmMix, k: number): ArmMix {
  const out: ArmMix = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)] as ArmPose[]);
  for (const key of keys) {
    const v = (a[key] ?? 0) * (1 - k) + (b[key] ?? 0) * k;
    if (Math.abs(v) > 1e-5) out[key] = v;
  }
  return out;
}

// ====================================================================== overlapping action
/**
 * ARM_LAG: with an arm timeline (`arms: (t) => armsAt(t, keys)`), the forearm follows the upper arm `elbow` s
 * late and the hand (the wrist and the fingers) `wrist` s late, so a gesture leads from the arm and the hand
 * drags into place and settles after it (the polish pass: every joint arriving together read as robotic)
 */
// (elbow 0: a lagging forearm swings the hand low and forward through the lectern's top as the arm comes in,
// 30 mm deep at v1 43.08, qa-contact; the hand's lag alone gives the follow-through)
export const ARM_LAG = { elbow: 0, wrist: 0.06 };
/** a keyed look's change (lookKeys): the eyes get there over `eyes` s, the head starts `lag` s later and takes `head` s */
// (head 0.42, lag 0.05 before review round 2: the skeptic's 40° turn to camera took 4-5 frames at its fastest)
export const LOOK_EASE = { eyes: 0.07, head: 0.62, lag: 0.08 };
/** a world point along keyed looks at t, each change eased over dur (pure) */
function lookAlong(t: number, keys: [number, THREE.Vector3Like][], dur: number, lag: number, out: THREE.Vector3) {
  out.set(keys[0][1].x, keys[0][1].y, keys[0][1].z);
  for (let i = 1; i < keys.length; i++) {
    const t0 = keys[i][0] + lag;
    if (t <= t0) break;
    const u = minJerk(Math.min(1, (t - t0) / dur));
    const p = keys[i][1];
    out.set(out.x + (p.x - out.x) * u, out.y + (p.y - out.y) * u, out.z + (p.z - out.z) * u);
  }
  return out;
}
/** how far the brows lift with a stressed word's dip, per puppet (she's expressive; he's sober) */
const PERFORM_BROW: Record<PuppetKind, number> = { hostess: 0.22, skeptic: 0.08 };

// ====================================================================== blinks
/** automatic blinks: one every `every` s (± jitter), each `dur` s; sometimes a double */
export const BLINK = { every: 3.4, jitter: 1.6, dur: 0.16, double: 0.25, clear: 0.9 };

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 0..1 lid closure at t (pure) */
export function autoBlink(t: number, seed: number, skip?: (t0: number) => boolean) {
  const B = BLINK;
  const k = Math.floor(t / B.every);
  let c = 0;
  for (let j = k - 1; j <= k + 1; j++) {
    const t0 = j * B.every + hash(j * 13.1 + seed) * B.jitter;
    if (skip?.(t0)) continue;
    for (let r = 0; r < (hash(j * 7.7 + seed) < B.double ? 2 : 1); r++) {
      const u = (t - (t0 + r * B.dur * 1.4)) / B.dur;
      if (u > 0 && u < 1) c = Math.max(c, u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65);
    }
  }
  return c;
}

// ====================================================================== the puppet
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

const vec = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const mirrorQ = (q: THREE.Quaternion) => q.set(q.x, -q.y, -q.z, q.w);

interface ArmSolve {
  sh: THREE.Quaternion;
  el: THREE.Quaternion;
  wr: THREE.Quaternion;
  hand: HandShape;
  shrug: number;
}

export class Puppet {
  readonly group = new THREE.Group();
  readonly kind: PuppetKind;
  readonly ready: Promise<void>;
  height = 1.7;
  private P!: PuppetParts;
  private lips: Lipsync = lipsync([]);
  private act: Acting = acting([], 0, 0);
  private lines: SpokenLine[] = [];
  private seed: number;
  private env?: THREE.Texture;

  constructor(kind: PuppetKind, opts: { env?: THREE.Texture } = {}) {
    this.kind = kind;
    this.env = opts.env;
    this.seed = kind === 'hostess' ? 3.1 : 7.9;
    this.group.name = `puppet-${kind}`;
    this.ready = this.build();
  }

  private async build() {
    this.P = await buildPuppetParts(this.kind, { env: this.env });
    this.group.add(this.P.root);
    this.height = this.P.rig.crown;
  }

  /** add lines this puppet sings (their words drive the replacement mouths and the performance) */
  speak(lines: SpokenLine[] | SpokenLine) {
    const arr = Array.isArray(lines) ? lines : [lines];
    this.lines.push(...arr);
    const words: SungWord[] = this.lines.flatMap((l) => l.words);
    this.lips = lipsync(words);
    this.act = acting(words, this.seed, PERFORM_BROW[this.kind]);
  }

  /** the mouth the speak() track shows at t (null outside the singing, where the pose's rest mouth shows) */
  mouthAt(t: number): MouthShape | null {
    return this.lips.at(t).mouth;
  }

  update(t: number, pose: PuppetPose = {}) {
    const P = this.P;
    if (!P) return;
    const R = P.rig;
    this.group.visible = pose.visible !== false;
    if (!this.group.visible) return;
    const ft = pose.frameT ?? t;
    const br = pose.breathe ?? 1;
    // ---- placement
    const s = pose.scale ?? 1;
    this.group.position.set(pose.pos?.x ?? 0, pose.pos?.y ?? 0, pose.pos?.z ?? 0);
    this.group.rotation.set(0, pose.yaw ?? 0, 0);
    this.group.scale.setScalar(s);
    // ---- the singing performance (heroes/qz-perform.ts): a posture per phrase, dips on the stressed words, the
    // breath before a phrase, the chest following the head; `perform` scales it
    const pf = pose.perform ?? 1;
    const A = this.act.at(t);
    // ---- body: lean, sway, twist, breathing and a slow weight shift
    const breath = Math.sin(t * 1.6 + this.seed) * br;
    const shift = Math.sin(t * 0.37 + this.seed * 2) * br;
    const lean = pose.lean ?? 0;
    const twist = pose.twist ?? 0;
    const sway = pose.sway ?? 0;
    const swell = pf * A.breath * ACTING.breath.chest;
    const B = P.bones;
    B.hips.position.set(R.J.hips[0] + shift * 0.006, R.J.hips[1], R.J.hips[2]);
    B.hips.rotation.set(lean * 0.35, twist * 0.3, -sway * 0.4 + shift * 0.01);
    B.spine.rotation.set(lean * 0.35 - breath * 0.004 + pf * A.chestPitch * 0.4, twist * 0.3 + pf * A.chestYaw * 0.4, -sway * 0.3 - shift * 0.006 + pf * A.chestRoll * 0.4);
    B.chest.rotation.set(lean * 0.3 - breath * 0.008 + pf * A.chestPitch * 0.6, twist * 0.4 + pf * A.chestYaw * 0.6, -sway * 0.3 + pf * A.chestRoll * 0.6);
    B.chest.scale.set(1 + breath * 0.004 + swell, 1, 1 + breath * 0.006 + swell * 1.4);
    // legs stay planted: counter the hip rotation at the thighs
    B.thighL.rotation.set(-lean * 0.35, -twist * 0.3, sway * 0.4 - shift * 0.01);
    B.thighR.rotation.copy(B.thighL.rotation);
    // ---- arms (a timeline gets overlapping action: the forearm and the hand ARM_LAG behind the upper arm)
    const armsF = typeof pose.arms === 'function' ? pose.arms : null;
    const mix: ArmMix = armsF ? armsF(t) : typeof pose.arms === 'string' ? { [pose.arms]: 1 } : ((pose.arms as ArmMix | undefined) ?? { rest: 1 });
    const mixW = armsF ? armsF(t - ARM_LAG.wrist) : mix;
    this.poseArms(mix, armsF ? armsF(t - ARM_LAG.elbow) : mix, mixW, pose, t);
    // ---- head and eyes
    this.group.updateMatrixWorld(true);
    let yawH = 0;
    let pitchH = 0;
    let eyeYaw = 0;
    let eyePitch = 0;
    const keyed = pose.lookKeys && pose.lookKeys.length ? pose.lookKeys : null;
    const headAim = keyed ? lookAlong(t, keyed, LOOK_EASE.head, LOOK_EASE.lag, _v3) : pose.look ? _v3.set(pose.look.x, pose.look.y, pose.look.z) : null;
    const eyeAim = keyed ? lookAlong(t, keyed, LOOK_EASE.eyes, 0, _v4) : headAim;
    if (headAim && eyeAim) {
      B.neck.parent!.updateMatrixWorld(true);
      const headW = B.head.getWorldPosition(_v);
      const base = B.neck.parent!.worldToLocal(headW.clone());
      const dirOf = (p: THREE.Vector3) => {
        const local = B.neck.parent!.worldToLocal(_v2.copy(p)).sub(base);
        return { yaw: Math.atan2(local.x, local.z), pitch: -Math.atan2(local.y, Math.hypot(local.x, local.z)) };
      };
      const h = dirOf(headAim);
      const e = dirOf(eyeAim);
      const amt = pose.lookAmt ?? 0.75;
      const lim = 1.3;
      yawH = THREE.MathUtils.clamp(h.yaw * amt, -lim, lim);
      pitchH = THREE.MathUtils.clamp(h.pitch * amt, -0.6, 0.6);
      eyeYaw = THREE.MathUtils.clamp(e.yaw - yawH, -0.45, 0.45);
      eyePitch = THREE.MathUtils.clamp(e.pitch - pitchH, -0.35, 0.35);
    }
    const nod = (pose.nod ?? 0) + breath * 0.006 + pf * A.nod;
    const tilt = (pose.tilt ?? 0) + pf * A.tilt;
    const turn = pf * A.turn;
    B.neck.rotation.set(pitchH * 0.4 + nod * 0.4, yawH * 0.4 + turn * 0.4, tilt * 0.3, 'YXZ');
    B.head.rotation.set(pitchH * 0.6 + nod * 0.6, yawH * 0.6 + turn * 0.6, tilt * 0.7, 'YXZ');
    // ---- face (the lids and the mouth change on whole frames: crisp swaps, as stop motion)
    // (the idle blinks keep BLINK.clear s from the phrase blinks: two blinks 0.35 s apart read as a twitch)
    const autoB = autoBlink(ft, this.seed, pf > 0 ? (t0) => this.act.blinkNear(t0, BLINK.clear) : undefined);
    const blink = pose.blink ?? Math.max(autoB, pf * this.act.at(ft).blink);
    const talk = pose.talk ?? 1;
    const L = talk > 0.5 ? this.lips.at(ft) : null;
    const smile = pose.smile ?? (this.kind === 'hostess' ? 0.7 : 0);
    const rest: MouthShape = smile > 0.45 ? 'smile' : this.kind === 'skeptic' ? 'grim' : 'closed';
    let said: MouthShape | null = L?.mouth ?? null;
    // to and from her smile through its in-between
    if (!said && L && rest === 'smile' && Math.min(L.since - LIPSYNC.restAfter, L.until) < LIPSYNC.restTween) said = 'smile1';
    const mouth: MouthShape = pose.mouth ?? said ?? rest;
    P.face({
      eyeYaw,
      eyePitch,
      blink,
      wink: pose.wink ?? 0,
      open: pose.eyesOpen ?? 1,
      brow: (pose.brow ?? 0) + pf * A.brow,
      browL: pose.browL ?? 0,
      browR: pose.browR ?? 0,
      smile,
      mouth,
      t,
    });
    // ---- props
    // the card turns face-out as the arm lifts it to show (a smooth turn about its long axis)
    let out = 0;
    if (typeof pose.cardFace === 'number') out = pose.cardFace;
    else if (pose.cardFace === 'camera') out = 1;
    else if (pose.cardFace === 'her') out = 0;
    else {
      let tot = 0;
      let up = 0;
      for (const [k, w] of Object.entries(mixW) as [ArmPose, number][]) {
        tot += Math.max(0, w);
        if (k === 'cardUp' || k === 'present') up += Math.max(0, w);
        if (k === 'point') up += 0.6 * Math.max(0, w);
      }
      const u = tot > 0 ? up / tot : 0;
      const x = Math.min(1, Math.max(0, (u - 0.3) / 0.4));
      out = x * x * (3 - 2 * x);
    }
    P.props({ card: pose.card ?? 0, cardText: pose.cardText, cardOut: out, cardFill: pose.cardFill, mic: pose.mic ?? this.kind === 'hostess', t });
  }

  private solveArm(def: ArmDef, side: Side): ArmSolve {
    const R = this.P.rig;
    // everything in the CHEST's frame, as a LEFT arm (+x outward)
    const S = vec(R.J.shoulderL).sub(vec(R.J.chest));
    const W = vec(def.w).sub(vec(R.J.chest));
    const L1 = R.upper;
    const L2 = R.fore;
    const shrug = def.shrug ?? 0;
    S.y += shrug * 0.12;
    return { ...this.ik(S, W, vec(def.pole).normalize(), L1, L2, vec(def.fing).normalize(), vec(def.palm).normalize()), hand: HAND_SHAPES[def.hand], shrug };
    void side;
  }

  /** two-bone IK in the chest frame (left-arm convention). Returns the shoulder, elbow and wrist local rotations */
  private ik(S: THREE.Vector3, W: THREE.Vector3, pole: THREE.Vector3, L1: number, L2: number, fing: THREE.Vector3, palm: THREE.Vector3) {
    const d0 = W.clone().sub(S);
    const dist = THREE.MathUtils.clamp(d0.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
    const dir = d0.normalize();
    const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pd = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (pd.lengthSq() < 1e-8) pd.set(0, 0, -1).addScaledVector(dir, -dir.z);
    pd.normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(pd, h);
    const Wc = S.clone().addScaledVector(dir, dist);
    // upper arm frame: -Y along the bone; Z toward the bend (where the forearm goes)
    const u = E.clone().sub(S).normalize();
    const Y = u.clone().negate();
    const fw = Wc.clone().sub(E);
    let Z = fw.clone().addScaledVector(u, -fw.dot(u));
    if (Z.lengthSq() < 1e-8) Z = pd.clone().negate().addScaledVector(u, pd.dot(u));
    Z.normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    Z.crossVectors(X, Y);
    const qU = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(X, Y, Z));
    const theta = Math.acos(THREE.MathUtils.clamp(u.dot(fw.clone().normalize()), -1, 1));
    const qE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -theta);
    // the hand: fingers along -Y, back of the hand +X, thumb +Z (left hand)
    const hy = fing.clone().negate();
    let hx = palm.clone().negate();
    hx.addScaledVector(hy, -hx.dot(hy));
    if (hx.lengthSq() < 1e-8) hx = new THREE.Vector3(1, 0, 0);
    hx.normalize();
    const hz = new THREE.Vector3().crossVectors(hx, hy);
    const qHandChest = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(hx, hy, hz));
    const qFore = qU.clone().multiply(qE);
    const qW = qFore.clone().invert().multiply(qHandChest);
    return { sh: qU, el: qE, wr: qW };
  }

  /** blend one side's arm over a mix of poses (joint rotations slerped, hand shapes lerped) */
  private blendArm(mix: ArmMix, side: Side, t: number): ArmSolve | null {
    const defs = ARM_DEFS[this.kind];
    let tot = 0;
    for (const k of Object.keys(mix) as ArmPose[]) tot += Math.max(0, mix[k] ?? 0);
    if (tot < 1e-6) {
      mix = { rest: 1 };
      tot = 1;
    }
    let acc: ArmSolve | null = null;
    let wsum = 0;
    for (const k of Object.keys(mix) as ArmPose[]) {
      const w = Math.max(0, mix[k] ?? 0) / tot;
      if (w <= 1e-5) continue;
      let def = defs[k][side];
      if (k === 'wave' && side === 'R') {
        // the wave's swing: the hand sweeps side to side
        const sw = Math.sin(t * 9.5) * 0.08;
        def = { ...def, w: [def.w[0] + sw, def.w[1], def.w[2]], fing: [def.fing[0] + sw * 3, def.fing[1], def.fing[2]] };
      }
      const s = this.solveArm(def, side);
      if (!acc) {
        acc = { sh: s.sh.clone(), el: s.el.clone(), wr: s.wr.clone(), hand: scaleHand(s.hand, 1), shrug: s.shrug * w };
        wsum = w;
      } else {
        wsum += w;
        const f = w / wsum;
        acc.sh.slerp(s.sh, f);
        acc.el.slerp(s.el, f);
        acc.wr.slerp(s.wr, f);
        acc.hand = lerpHand(acc.hand, s.hand, f);
        acc.shrug += s.shrug * w;
      }
    }
    return acc;
  }

  /** pose both arms: the upper arm from `mix`, the forearm from `mixE`, the hand from `mixW` (overlap when they differ) */
  private poseArms(mix: ArmMix, mixE: ArmMix, mixW: ArmMix, pose: PuppetPose, t: number) {
    const P = this.P;
    for (const side of ['L', 'R'] as Side[]) {
      const acc = this.blendArm(mix, side, t);
      if (acc && (mixE !== mix || mixW !== mix)) {
        const e = mixE === mix ? acc : this.blendArm(mixE, side, t);
        const w = mixW === mix ? acc : mixW === mixE ? e : this.blendArm(mixW, side, t);
        if (e) acc.el.copy(e.el);
        if (w) {
          acc.wr.copy(w.wr);
          acc.hand = w.hand;
        }
      }
      if (!acc) continue;
      // ik override (world wrist target)
      const ik = pose.ik;
      const target = side === 'L' ? ik?.L : ik?.R;
      const wIk = side === 'L' ? (ik?.wL ?? 1) : (ik?.wR ?? 1);
      if (target && wIk > 0) {
        const R = P.rig;
        P.bones.chest.updateMatrixWorld(true);
        const local = P.bones.chest.worldToLocal(_v.set(target.x, target.y, target.z)).add(vec(R.J.chest));
        // to "left-arm space"
        if (side === 'R') local.x = -local.x;
        const S0 = vec(R.J.shoulderL).sub(vec(R.J.chest));
        const W0 = local.sub(vec(R.J.chest));
        // keep the pose's hand orientation (in chest space) from the FK blend
        const qHand = acc.sh.clone().multiply(acc.el).multiply(acc.wr);
        const hx = new THREE.Vector3(1, 0, 0).applyQuaternion(qHand);
        const hy = new THREE.Vector3(0, 1, 0).applyQuaternion(qHand);
        const pole = new THREE.Vector3(0.6, -0.5, -0.5).normalize();
        const s2 = this.ik(S0, W0, pole, R.upper, R.fore, hy.clone().negate(), hx.clone().negate());
        acc.sh.slerp(s2.sh, wIk);
        acc.el.slerp(s2.el, wIk);
        acc.wr.slerp(s2.wr, wIk);
      }
      const hs = pose.hands?.[side];
      if (hs) acc.hand = HAND_SHAPES[hs];
      const sh = side === 'L' ? acc.sh : mirrorQ(acc.sh.clone());
      const el = side === 'L' ? acc.el : mirrorQ(acc.el.clone());
      const wr = side === 'L' ? acc.wr : mirrorQ(acc.wr.clone());
      const b = side === 'L' ? P.bones.upperL : P.bones.upperR;
      const e = side === 'L' ? P.bones.foreL : P.bones.foreR;
      const w = side === 'L' ? P.bones.handL : P.bones.handR;
      b.quaternion.copy(sh);
      e.quaternion.copy(el);
      w.quaternion.copy(wr);
      const sb = side === 'L' ? P.bones.upperL : P.bones.upperR;
      const rest = side === 'L' ? P.rig.J.shoulderL : [-P.rig.J.shoulderL[0], P.rig.J.shoulderL[1], P.rig.J.shoulderL[2]];
      sb.position.set(rest[0] - P.rig.J.chest[0], rest[1] - P.rig.J.chest[1] + acc.shrug * 0.12, rest[2] - P.rig.J.chest[2]);
      P.setHand(side, acc.hand, wr);
    }
  }

  /** world-space anchor points (call after update) */
  anchor(name: 'head' | 'eyes' | 'mouth' | 'chest' | 'top' | 'handL' | 'handR' | 'card' | 'mic' | 'feet', out = new THREE.Vector3()) {
    const o = this.P?.anchors[name];
    if (!o) return out.copy(this.group.position);
    this.group.updateMatrixWorld(true);
    return o.getWorldPosition(out);
  }

  /** the grip frame of a hand (world) */
  grip(side: Side): Frame {
    const o = side === 'L' ? this.P.anchors.gripL : this.P.anchors.gripR;
    this.group.updateMatrixWorld(true);
    return { pos: o.getWorldPosition(new THREE.Vector3()), quat: o.getWorldQuaternion(new THREE.Quaternion()) };
  }

  /** a world wrist target that puts the palm centre on p with its normal n (for pose.ik) */
  wristForPalm(side: Side, p: THREE.Vector3Like, n: THREE.Vector3Like) {
    const R = this.P.rig;
    const s = this.group.scale.x;
    const N = new THREE.Vector3(n.x, n.y, n.z).normalize();
    // the palm centre sits about 0.45 of the hand's length out from the wrist and a palm's thickness in
    const out = new THREE.Vector3(p.x, p.y, p.z).addScaledVector(N, R.palmThick * s);
    // pull back toward the body along the forearm's general direction (horizontal toward the puppet)
    const toBody = this.group.position.clone().setY(out.y).sub(out).normalize();
    out.addScaledVector(toBody, R.hand * 0.42 * s);
    void side;
    return out;
  }

  /** collision spheres of both hands (kit/contact.ts) */
  spheres(): Sphere[] {
    return this.P ? this.P.spheres() : [];
  }

  /** the held question card's oriented box (world; kit/contact.ts), or null */
  cardBox(): Box | null {
    return this.P ? this.P.cardBox() : null;
  }
}

// ====================================================================== hand helpers
function scaleHand(h: HandShape, k: number): HandShape {
  return { curl: h.curl.map((c) => c * k) as HandShape['curl'], thumb: h.thumb * k, spread: h.spread * k, thumbIn: (h.thumbIn ?? 0) * k };
}
function lerpHand(a: HandShape, b: HandShape, k: number): HandShape {
  const m = (x: number, y: number) => x + (y - x) * k;
  return { curl: [m(a.curl[0], b.curl[0]), m(a.curl[1], b.curl[1]), m(a.curl[2], b.curl[2]), m(a.curl[3], b.curl[3])], thumb: m(a.thumb, b.thumb), spread: m(a.spread, b.spread), thumbIn: m(a.thumbIn ?? 0, b.thumbIn ?? 0) };
}

// keep the kit helpers referenced for future gestures
void minJerk;
void springKick;
void wobble;
void UP;
void _q;
