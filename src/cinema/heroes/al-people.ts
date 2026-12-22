import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { LyricLook } from '../kit/lyrics.ts';
import { move } from '../kit/motion.ts';
import { boneOf, ANATOMY } from './ay-hand.ts';
import { buildFigure, RIG, LID, HAND_SHAPES, PEOPLE_SCULPT, type FigureParts, type Role, type Mode, type V3, type HandShape, type HandShapeName, type MouthName, type Detail } from './al-people-parts.ts';
import { MOUTH_LEVELS, mouthGridName } from './al-people-sculpt.ts';

/** a silent newsreel's frame rate */
const NEWSREEL_FPS = 18;

export type { Role, Mode, HandShape, HandShapeName, Detail } from './al-people-parts.ts';
export { ROLES, WARDROBE, STATURE, HAND_SHAPES, preloadPeople, specFor } from './al-people-parts.ts';

/**
 * THE PEOPLE (No. 16 "I Don't Want to Be Alarmist", builder C; used by every
 * section). Storyboard: docs/storyboard-16.md › Recurring devices. Owner: al-c.
 * The API only grows; tell the director when it changes.
 *
 *   THE CROONER   ('crooner') a 1920s crooner: dinner jacket with satin lapels, white shirt front, bow
 *                 tie, a carnation, slick centre-parted hair, a boater he can tip, a cheerleader's
 *                 MEGAPHONE in his right hand. Heavy-lidded, contented eyes (r1/r2: closed in bliss) and a
 *                 smile that never changes, even while he sings; his jaw hinges open on the words (JAW). Film mode (the sound short) and live mode (the burning house).
 *   THE QUARTET   (AlQuartet, below) four barbers ('barber' variants 0–3: boaters, striped blazers,
 *                 moustaches) who pop up and tilt their heads "no, no".
 *   PERIOD FIGURES by role: 'midgley' (a cheerful 1920s chemist: waistcoat, rolled sleeves; never a
 *                 villain) · 'photographer' (variants 0–2: flat cap or bowler, a flash pan in the right
 *                 hand) · 'millionaire' (a top hat, fur collar, walrus moustache; generic, never named) ·
 *                 'friend' (bowler and overcoat, a handkerchief to wave) · 'lady' (1912 coat to the floor,
 *                 a plumed hat, gloves) · 'sailor' (variants 0–2) · 'groom' and 'bride' (1986; tender) ·
 *                 'technician' (white coat) · 'official' (grey suit; a sleeve and a desk are enough).
 *                 Nobody at the radio microphone, ever (no role exists for it).
 *
 * ── Units and frame ──────────────────────────────────────────────────────
 *   Metres at human scale: a standard man is 1.78 m to the crown (STATURE per role and variant;
 *   the crooner 1.78 + his boater). `group` origin = the point between the feet on the floor;
 *   yaw 0 faces +Z; the figure's +X is its own LEFT.
 *
 * ── Setup (once, in your section's setup) ────────────────────────────────
 *   import { AlPerson, AlQuartet, lyricBeside } from '../../../heroes/al-people.ts';
 *   const crooner = new AlPerson('crooner', { mode: 'film', env: ctx.cin.envMap });
 *   ctx.group.add(crooner.group);
 *   await crooner.ready;
 *   crooner.speak(ctx.clock.linesIn('intro'));          // every line he sings or speaks in your section
 *     speak(lines): lines are anything with words [{ text, t0, t1 }] (clock lines). Each syllable
 *     drives the mouth (closed, A open, E wide, O round, F/V, smile) from the aligned word times;
 *     m/b/p close the lips first. Call it once with all his lines (or several times: it adds).
 *
 * ── Every sub-frame (update; a pure function of time) ────────────────────
 *   crooner.update(sub.t, pose)       PersonPose (all optional):
 *     pos, yaw, scale                   placement (world; scale 1 = the sizes above)
 *     frameT                            pass sub.frameT; with `film: true` the figure's motion steps on
 *                                       whole film frames (newsreels: undercranked at FILM_FPS) — leave it
 *                                       off for the crooner's sound short (24 fps sound film is smooth)
 *     film                              true: undercrank this figure's motion (newsreel subjects)
 *     look                              world point the head turns toward (clamped ±70°); null = ahead
 *     lookAmt                           0..1 how far the head follows (default 0.8)
 *     lean, sway, twist                 body: bend forward (+) at the hips, sideways (+ toward its left),
 *                                       turn of the shoulders (+ toward its left), radians. A bow = lean ≈ 0.6
 *     nod, tilt, turn                   head: nod (+ down), tilt (+ toward its left), turn (+ toward its left)
 *     arms                              a named pose or a weighted mix { sing: 0.7, rest: 0.3 } (ARM_POSES);
 *                                       use armsAt() for a performed timeline keyed on word times
 *     ik                                { L?, R?, wL?, wR?, fingL?, palmL?, fingR?, palmR?, poleL?, poleR? }
 *                                       world WRIST targets blended over the arms (weight 0..1), optional world
 *                                       finger and palm directions and where the elbow points. To put a FINGERTIP or PALM on a point, use
 *                                       person.wristFor(side, 'pinch' | 'tip' | 'palm' | 'grip', point, fing, palm)
 *     hands                             { L?, R? } finger shapes overriding the pose's (HAND_SHAPES)
 *     smile                             0..1 (the crooner is 1, always; others default 0.25)
 *     mouth                             force a mouth: 'closed' | 'A' | 'E' | 'O' | 'F' | 'smile'
 *     talk                              0..1 how much the speak() track drives the mouth (default 1)
 *     eyes                              0..1 how open (the crooner defaults to heavy lids, CROONER_EYES; the
 *                                       others to 1; both with automatic blinks)
 *     brow                              −1..1 (+ raised; the crooner's bliss defaults to 0.4)
 *     hat                               0..1 TIP THE HAT with the LEFT hand: 0–0.4 the hand reaches the brim
 *                                       (the hat still seated), 0.4–1 it lifts and tilts the hat. Ramp it
 *                                       (e.g. over 0.6 s) and back down. hatOn: false = no hat at all
 *     mega                              crooner: 0..1 lift the megaphone to his mouth (0 = held at his hip,
 *                                       pointing forward, by its handle in his RIGHT hand; 1 = at his lips)
 *     megaRev                           0..1 turn it round: 1 = the WRONG WAY ROUND, the bell at his mouth
 *                                       ("whisper"); megaOn: false hides it
 *     sit                               0..1 sit down (hips to a 0.47 m seat; the caller supplies the chair)
 *     walk                              walk phase in steps (legs swing; the caller moves pos)
 *     breathe                           idle breathing (default 1)
 *     visible                           false hides it
 *
 * ── Arm poses (ARM_POSES; every role knows all of them) ──────────────────
 *   rest      arms at the sides (crooner: the megaphone held at his right hip, pointing forward)
 *   sing      an open singer's gesture with the left hand (the crooner: the left hand opens out)
 *   heart     the left hand on the heart
 *   wave      a deprecating little wave, left hand up at the shoulder (the wave's waggle comes from t)
 *   waveNear  the little wave kept in close by his shoulder (beside something that stands at his left hand)
 *   waveBig   the right arm up overhead, waving (the friend at the rail)
 *   tip       the left hand up at the hat brim (used by `hat`; you rarely need it directly)
 *   snap      the left hand thrust toward camera, finger and thumb ready to snap ("Maestro!")
 *   pinch     the left finger and thumb pinched beside his face ("a teeny one")
 *   present   the left arm sweeps out, palm up
 *   offer     the left palm offered up and forward, in front of him (present, kept clear of what stands at his side)
 *   shrug     both palms up, shoulders up
 *   point     the right index points ahead
 *   hips      hands on hips
 *   rail      both hands on a rail in front at waist height (the millionaire at the rail)
 *   hold      both hands hold something up in front of the chest (a card, the pass)
 *   flash     photographer: the flash pan raised high in the right hand, the left at the camera
 *   wash      both hands forward and low, palms down (Midgley at his basin)
 *   stamp     the right fist down at desk height (the official's stamp)
 *   sweep     the right forearm swept across at desk height (the report brushed aside)
 *   bow       the left forearm across the waist (pair with lean ≈ 0.6)
 *
 *   armsAt(t, keys, o?) → ArmMix      keys = [[t0, pose | mix], …]; each change arrives AT its key
 *                                     (starting `lead` s before, default 0.32) with anticipation and
 *                                     overshoot-and-settle (kit/motion.ts move()). Key on word times.
 *
 * ── Queries (world space, after update) ──────────────────────────────────
 *   person.anchor(name, out?)         'head' (face centre), 'mouth', 'eyes', 'chest', 'top' (crown, or the
 *                                     hat's top), 'handL', 'handR' (palm centres), 'tipL', 'tipR' (index
 *                                     tips), 'feet', 'hat' (the hat's seat), 'bell' (the megaphone's bell
 *                                     centre), 'lyric' (just above-front of the mouth: where a lyric hangs)
 *   person.wristFor(side, point, at, fing, palm) → world wrist target that puts the hand's `point`
 *                                     ('palm' | 'grip' | 'pinch' | 'tip') on world `at`, the fingers along
 *                                     `fing` and the palm facing `palm` (world directions). Pass it as ik.L/R
 *                                     with fingL/palmL (e.g. a hand on B's ALARM knob)
 *   person.spheres() → { c, r, name }[] the hands' collision spheres (kit/contact.ts probes)
 *   person.height                     crown height at scale 1 (m)
 *   lyricBeside(cin, person, o?)      a LyricLook placement beside the mouth on the side with room
 *                                     (spread into your lyrics()); o.side 'left' | 'right' | 'auto'
 *
 * ── THE QUARTET ──────────────────────────────────────────────────────────
 *   const q = new AlQuartet({ mode: 'film', env });  ctx.group.add(q.group);  await q.ready;
 *   q.asides(ctx.clock.linesIn('ch1').filter((l) => l.voice === 'backing'));
 *       their mouths sing every aside, and each "no" gets a head tilt (alternating sides, staggered
 *       30 ms man to man, the barbershop's synchronised "no, no")
 *   q.update(sub.t, { pos, yaw, pop, spread, frameT, film, lookAt })
 *       pop 0..1: 0 = ducked out of sight (POP.depth below), 1 = up in place (the caller eases it; or use
 *       q.popAt(t, [[tUp, tDown], …]) → 0..1 with a springy rise and a quick duck);
 *       spread: the gap between men (m, default 0.52); every other PersonPose field passes to all four
 *   q.men[0..3]                        the four AlPersons (pose any one yourself after q.update)
 *
 * Every timed value comes from the caller (word times); update(t) is pure. Built to be edited:
 * proportions, wardrobe (live colour + film silver per surface) and props in al-people-parts.ts;
 * poses in ARM_DEFS below; mouth rules in VISEME; blinks in BLINK.
 */

// ====================================================================== types
export const ARM_POSES = ['rest', 'sing', 'heart', 'wave', 'waveBig', 'tip', 'snap', 'pinch', 'present', 'shrug', 'point', 'hips', 'rail', 'hold', 'flash', 'wash', 'stamp', 'sweep', 'bow', 'offer', 'waveNear'] as const;
export type ArmPose = (typeof ARM_POSES)[number];
export type ArmMix = Partial<Record<ArmPose, number>>;
export type MouthShape = 'closed' | 'A' | 'E' | 'O' | 'F' | 'smile';
export type Side = 'L' | 'R';
export type HandPoint = 'palm' | 'grip' | 'pinch' | 'tip';

export interface IkTargets {
  L?: THREE.Vector3Like;
  R?: THREE.Vector3Like;
  wL?: number;
  wR?: number;
  fingL?: THREE.Vector3Like;
  palmL?: THREE.Vector3Like;
  fingR?: THREE.Vector3Like;
  palmR?: THREE.Vector3Like;
  /** where the elbow points (world direction), blended in by wL/wR: an arm that must go round something (the final's
   *  knob reach goes round the barometer's case with the elbow forward and low) */
  poleL?: THREE.Vector3Like;
  poleR?: THREE.Vector3Like;
}

export interface PersonPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  scale?: number;
  frameT?: number;
  /** the sub-frame (pass { k: sub.k, n: sub.n }): the mouth's in-betweens dither evenly across the frame */
  sub?: { k: number; n: number };
  /** 0..1 how much the head performs the words (default 1 when it has lines; see PERFORM) */
  perform?: number;
  film?: boolean;
  look?: THREE.Vector3Like | null;
  lookAmt?: number;
  lean?: number;
  sway?: number;
  twist?: number;
  nod?: number;
  tilt?: number;
  turn?: number;
  arms?: ArmPose | ArmMix;
  ik?: IkTargets;
  hands?: { L?: HandShapeName; R?: HandShapeName };
  /** 0..1 how far the hands have become those shapes (default 1): ease it with a reach, so the fingers never pop */
  handsAmt?: { L?: number; R?: number };
  smile?: number;
  mouth?: MouthShape;
  talk?: number;
  eyes?: number;
  brow?: number;
  hat?: number;
  hatOn?: boolean;
  mega?: number;
  megaRev?: number;
  megaOn?: boolean;
  sit?: number;
  walk?: number;
  /** m per step of `walk` (default WALK_CYCLE.stride): speed ÷ steps a second, so the planted foot doesn't slide */
  stride?: number;
  /** 0..1 how far into the walk (gen 2): ramp it over the first step so he sets off from standing without a pop */
  walkAmt?: number;
  /** 0..1 the relaxed stance (gen 2; default 1), 0 = both legs straight */
  stand?: number;
  breathe?: number;
  visible?: boolean;
}

export interface SpokenLine {
  words: { text: string; t0: number; t1: number }[];
}

/** the mouth at rest (between words), by how much the figure smiles (pose.smile): open (0..1) and spread (−1..1).
 *  The crooner's smile (≥ 0.75) keeps the lips just parted on his teeth; a pleased face (> 0.45) closes wide */
export const MOUTH_REST = { smile: { o: 0.2, s: 1 }, pleased: { o: 0, s: 0.6 }, plain: { o: 0, s: 0 } };

/** newsreel undercranking: subjects move at about this many frames a second (A's filmT may override) */
export const FILM_FPS = NEWSREEL_FPS;

// ====================================================================== hand shapes (HAND_SHAPES: relaxed, open, flat, fist, grip, point, pinch, snap; al-people-parts.ts)
/** hand-local points (left hand; the right mirrors x): the palm centre, a held handle, the pinch, the index tip */
const HAND_PTS: Record<HandPoint, V3> = {
  palm: [0, -0.052, 0.02],
  grip: [0.004, -0.078, 0.032],
  pinch: [0.028, -0.112, 0.034],
  tip: [0.022, -0.185, 0.004],
};

// ====================================================================== arm poses
/**
 * One arm's pose in CHEST space (metres from the chest joint, which sits 1.30 m up a standard man;
 * actual coordinates: +x is the figure's left, so the right arm's x is negative). w: the wrist
 * target; fing: where the fingers point; palm: the palm's normal; pole: where the elbow points;
 * hand: the finger shape; shrug: extra shoulder lift (m).
 */
interface ArmDef {
  w: V3;
  fing: V3;
  palm: V3;
  pole: V3;
  hand: HandShapeName;
  shrug?: number;
}
interface PoseDef {
  L: ArmDef;
  R: ArmDef;
}
const mir = (a: ArmDef): ArmDef => ({ ...a, w: [-a.w[0], a.w[1], a.w[2]], fing: [-a.fing[0], a.fing[1], a.fing[2]], palm: [-a.palm[0], a.palm[1], a.palm[2]], pole: [-a.pole[0], a.pole[1], a.pole[2]] });
const restL: ArmDef = { w: [0.215, -0.385, 0.035], fing: [0.02, -1, 0.12], palm: [-1, 0, 0.05], pole: [0.25, 0, -1], hand: 'relaxed' };
const restR = mir(restL);
const both = (L: ArmDef): PoseDef => ({ L, R: mir(L) });

/** the arm poses (chest space; see ArmDef). Every role shares them; the crooner's rest differs (CROONER_REST) */
export const ARM_DEFS: Record<ArmPose, PoseDef> = {
  rest: { L: restL, R: restR },
  sing: { L: { w: [0.36, 0.0, 0.3], fing: [0.6, 0.35, 0.7], palm: [0.25, 0.55, 0.6], pole: [0.5, -0.8, -0.2], hand: 'open' }, R: restR },
  heart: { L: { w: [0.03, 0.1, 0.17], fing: [-1, 0.25, 0.05], palm: [0, 0, -1], pole: [0.8, -0.6, 0], hand: 'flat' }, R: restR },
  wave: { L: { w: [0.31, 0.11, 0.24], fing: [0.12, 1, 0.12], palm: [0.15, 0, 1], pole: [0.6, -0.8, -0.2], hand: 'open' }, R: restR },
  waveBig: { L: restL, R: { w: [-0.3, 0.62, 0.12], fing: [-0.1, 1, 0.05], palm: [0, 0, 1], pole: [-0.8, -0.2, -0.4], hand: 'open' } },
  tip: { L: { w: [0.12, 0.38, 0.17], fing: [-0.25, 0.35, 0.9], palm: [-0.35, -0.85, 0.2], pole: [0.8, -0.5, -0.2], hand: 'pinch' }, R: restR },
  snap: { L: { w: [0.15, 0.13, 0.43], fing: [0.0, 0.62, 0.78], palm: [-0.75, 0.05, 0.3], pole: [0.55, -0.8, -0.2], hand: 'snap' }, R: restR },
  // (sweep 9) the palm turned in toward his face (it faced the lens: a raised hand), so the pinch's small gap shows side-on
  pinch: { L: { w: [0.19, 0.24, 0.22], fing: [-0.12, 1, 0.22], palm: [-0.62, 0.0, 0.78], pole: [0.7, -0.7, -0.1], hand: 'pinch' }, R: restR },
  present: { L: { w: [0.46, -0.06, 0.25], fing: [0.72, 0.05, 0.69], palm: [0, 1, 0.05], pole: [0.25, -1, -0.3], hand: 'open' }, R: restR },
  shrug: both({ w: [0.33, -0.17, 0.23], fing: [0.5, 0.1, 0.85], palm: [0.1, 1, 0.1], pole: [0.4, -0.8, -0.4], hand: 'open', shrug: 0.035 }),
  point: { L: restL, R: { w: [-0.12, 0.09, 0.5], fing: [0.05, 0.06, 1], palm: [0.9, 0, 0], pole: [-0.6, -0.8, -0.1], hand: 'point' } },
  hips: both({ w: [0.235, -0.17, 0.02], fing: [-0.4, -0.6, 0.6], palm: [-1, 0, 0], pole: [1, 0, -0.4], hand: 'fist' }),
  rail: both({ w: [0.2, -0.2, 0.3], fing: [0, -0.4, 1], palm: [0, -1, 0], pole: [0.6, -0.4, -0.6], hand: 'grip' }),
  hold: both({ w: [0.11, -0.04, 0.3], fing: [-0.35, 0.6, 0.5], palm: [-1, 0, 0], pole: [0.7, -0.6, -0.3], hand: 'pinch' }),
  flash: {
    L: { w: [0.1, -0.03, 0.29], fing: [-0.5, 0, 0.85], palm: [-0.2, -0.9, 0], pole: [0.7, -0.6, -0.3], hand: 'grip' },
    // (mv7) held up like a torch: a thumbs-up fist (fingers forward, the palm toward the midline), so the flash pan's
    // handle stands straight up through the fist and its trough sits over the thumb. r3 raised the fist fingers-up
    // and the pan's handle ran down the forearm with the trough under the fist (upside down; the flash burst above
    // an empty fist)
    R: { w: [-0.29, 0.47, 0.2], fing: [0.12, 0.2, 1], palm: [1, 0, 0], pole: [-0.9, -0.2, -0.3], hand: 'fist' },
  },
  wash: both({ w: [0.1, -0.29, 0.36], fing: [0, -0.5, 1], palm: [0, -1, 0.1], pole: [0.6, -0.4, -0.6], hand: 'flat' }),
  stamp: { L: restL, R: { w: [-0.14, -0.12, 0.42], fing: [0, -1, 0.1], palm: [1, 0, 0], pole: [-0.7, -0.4, -0.5], hand: 'fist' } },
  sweep: { L: restL, R: { w: [0.16, -0.2, 0.42], fing: [1, -0.25, 0.2], palm: [0, -0.4, 1], pole: [-0.6, -0.6, -0.4], hand: 'flat' } },
  bow: { L: { w: [-0.01, -0.24, 0.21], fing: [-1, 0, 0.2], palm: [0, 0, -1], pole: [0.8, -0.3, -0.4], hand: 'flat' }, R: restR },
  // (mv7, No. 16 only) 'present' held forward, toward the house: the open palm offered in front of him rather than out
  // to his side (where the parlour barometer stands at his left hand in the final)
  offer: { L: { w: [0.26, -0.08, 0.42], fing: [0.45, 0.05, 0.9], palm: [0, 1, 0.05], pole: [0.25, -1, -0.3], hand: 'open' }, R: restR },
  // (mv7) a small wave by his shoulder, the hand kept in close: the final's barometer stands at his left hand, 0.5 m
  // out and 0.28 m forward, and 'wave' put his fingers on its case (No. 16 collide rows 33, 38, 39)
  waveNear: { L: { w: [0.235, 0.12, 0.12], fing: [0.06, 1, 0.08], palm: [0.2, 0, 1], pole: [0.6, -0.8, -0.3], hand: 'open' }, R: restR },
};
/** the crooner's right hand between lines: the megaphone held by its handle at his hip, pointing forward */
export const CROONER_REST: ArmDef = { w: [-0.2, -0.24, 0.2], fing: [1, -0.05, 0.08], palm: [0.05, 1, 0.05], pole: [-0.6, -0.4, -0.6], hand: 'grip' };
/** where the megaphone sits at his mouth (head space): the mouthpiece's offset forward of the lips, its droop and its swing to his right */
export const MEGA_AT_MOUTH = { ahead: 0.012, droop: 0.14, swing: -0.12 };
/** turned round ("whisper"): its droop and swing to his right once the bell is at his lips (turned out to the side, so
 *  the cone reads side-on and his face stays in view), and the way it spins (−1: the bell swings out to his right);
 *  `close` (head units) draws the turned bell back onto his lips */
export const MEGA_REV = { droop: 0.2, swing: -0.55, turn: -1, close: 0.03 };
/** (mv7 w7) the turn's path, as fractions of megaRev (drive it LINEARLY: each phase eases itself). He takes it off his
 *  lips, out `away` (head units) along a line `side` rad round to his right over `out` and `rise` higher over `up`, so
 *  it spins beside his face, not across it; it spins round its handle over `spin` (the bell out to his right first);
 *  then it comes down again and straight back in, the bell to his lips (the same phases mirrored). Turned back
 *  (megaRev 1 -> 0) it runs the other way. r2 spun it right in front of his lips with a 9 cm push in 0.45 s, and the
 *  cone swept across his chin in about three blurred frames (sweep 7 A8; ch1 63.8, ch2 108.9, the final 196.1).
 *  Straight out in front of him the arm is nearly straight and the turned bell lies along the forearm: window 6 spun it
 *  lower (drop 0.22) and the bell came round into his shirt and sleeve; out to the side and a little up, the forearm
 *  falls away below it (bell to sleeve >= 5 cm by probe). Probe any change with `collide.mts --rig-self` */
export const MEGA_PATH = { away: 0.22, side: 1.1, rise: 0.02, out: [0, 0.3], up: [0.08, 0.32], spin: [0.28, 0.72] } as const;

export interface ArmsAtOpts {
  lead?: number;
  antic?: number;
  over?: number;
  settle?: number;
}
/** a performed arm timeline: keys [[t, pose | mix, lead?], …]; each change ARRIVES at its key, starting `lead` s
 *  before it (per key, else o.lead; a big move wants a longer lead or it blurs) */
/** (sweep 8, gen 2) how an arm's move runs: `lead` s before its key to `settle` s after it, on one smooth bell of speed, no
 *  wind-up or bounce (the old move(): antic 0.06, over 0.08, fast powers: a hand came up from the hip in a fifth of a second) */
export const ARM_EASE = { lead: 0.5, settle: 0.14 };
export function armsAt(t: number, keys: [number, ArmPose | ArmMix, number?][], o: ArmsAtOpts = {}): ArmMix {
  if (!keys.length) return { rest: 1 };
  const gen2 = PEOPLE_SCULPT.gen === 2;
  const asMix = (p: ArmPose | ArmMix): ArmMix => (typeof p === 'string' ? { [p]: 1 } : p);
  let cur = asMix(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    const [tk, pk, lk] = keys[i];
    const lead = lk ?? o.lead ?? (gen2 ? ARM_EASE.lead : 0.32);
    const t0 = tk - lead;
    if (t < t0) break;
    // (gen 2) a person's reach: one smooth bell of speed (minimum jerk), most of the way there at the key, settled just after it
    const v = Math.min(1, Math.max(0, (t - t0) / (lead + ARM_EASE.settle)));
    const u = gen2 ? v * v * v * (10 + v * (-15 + 6 * v)) : move(t, t0, tk, { antic: o.antic ?? 0.06, over: o.over ?? 0.08, settle: o.settle ?? 0.35, pIn: 1.7, pOut: 2.6 });
    cur = mixArms(cur, asMix(pk), u);
  }
  return cur;
}
export function mixArms(a: ArmMix, b: ArmMix, k: number): ArmMix {
  const out: ArmMix = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)] as ArmPose[])) {
    const v = (a[key] ?? 0) * (1 - k) + (b[key] ?? 0) * k;
    if (Math.abs(v) > 1e-5) out[key] = v;
  }
  return out;
}

// ====================================================================== the mouth track (a continuous mouth through the replacement library)
/**
 * How the mouth moves (r2, after the user's "the people talking look really unnatural"): the words give a CONTINUOUS
 * mouth (how open, the lips' spread round … wide, the F tuck, the m/b/p press), eased in and out of every syllable
 * and blended across them (coarticulation), and short syllables never open fully. It is shown through the library
 * of replacement mouths (al-people-sculpt.ts › MOUTH_SHAPES: open levels 0..4 × round/neutral/wide, plus F): each
 * sub-frame shows one of the two nearest library mouths (a stratified dither), so a frame averages them and the
 * mouth glides instead of popping. Seconds unless noted.
 *   attack     the lips open toward a vowel this long before it
 *   release    and let go of a syllable over this long round its end
 *   press      m/b/p: the lips stay together this long from the syllable's start (closing `pressLead` before it)
 *   tuck       f/v: the lower lip under the teeth this long
 *   ampMin     the shortest syllables open this much of their vowel; a syllable of `ampFull` s or longer opens fully
 *   hold       a held note's vowel relaxes this much (fraction) over its length (a singer's ease, not a fixed mask)
 */
/** (sweep 9) the quartet sings its "(no, no)" with open, round mouths: their speak track drives the mouth `talk` x as far
 *  as a speaker's (under their moustaches a crowd figure's short "no" read as a shut mouth, critic 16 #6) */
export const QUARTET_SING = { talk: 1.4 };
export const MOUTH = { attack: 0.08, release: 0.12, press: 0.055, pressLead: 0.035, tuck: 0.06, ampMin: 0.48, ampFull: 0.3, hold: 0.14 };
/** each vowel's place in the library: [open (0..1 of a full open), spread (−1 round … +1 wide)] */
export const VOWELS = { A: [0.9, 0], E: [0.62, 0.8], I: [0.42, 1], O: [0.74, -1], U: [0.46, -1] } as const;
type Vowel = keyof typeof VOWELS;
/** the replacement-mouth names the old API used (pose.mouth), and the library mouth each now means */
const LEGACY_MOUTH: Record<MouthShape, MouthName> = { closed: 'm0n', A: 'm4n', E: 'm3w', O: 'm3r', F: 'F', smile: 'm1w' };
/** and how open each is (0..1), for the hinged jaw */
const LEGACY_OPEN: Record<MouthShape, number> = { closed: 0, A: 1, E: 0.62, O: 0.74, F: 0.1, smile: 0.2 };
/**
 * (r3) THE HINGED JAW (the roles in al-people-parts.ts › JAW_RIG: the crooner). review-a: in his close-ups "the jaw
 * doesn't drop (only the lips part a few pixels)": the replacement mouths open the lips and drop the chin only 0.04
 * rad, so he seemed to sing through his teeth. Now the whole lower face turns about the jaw's hinge as he sings, by
 * `max` rad at a full open (the continuous mouth's open, above the rest mouth's), so the chin drops on the open vowels
 * ("teeny", "alarmist") and comes back up between them, eased with the words (the mouth's attack and release) and on
 * top of the library mouth's own small drop. Kept to an easy crooner's open: `max` 0.1 rad drops his chin ~1.2 cm.
 */
export const JAW = { max: 0.1 };
/**
 * (r3) THE CROONER'S EYES. r1/r2 sculpted them shut in bliss for the whole song, which in close-up read as a stone
 * bust; now they're open and heavy-lidded, a 1920s crooner's sleepy, contented look: `rest` open (0..1 of the lid's
 * travel, al-people-parts.ts › LID; at 0.84 the upper lid's edge rests on the top of the pupil, and anything under
 * ~0.7 hides the iris and leaves a blank white lid: keep it high), opening `lift` wider as he breathes into each
 * phrase and `accent` on a long stressed syllable, with blinks of `blink` s (a touch slower than the others').
 * pose.eyes still overrides.
 */
export const CROONER_EYES = { rest: 0.93, lift: 0.07, accent: 0.03, blink: 0.17 };
/**
 * (r3c) THE CROONER'S SINGING MOUTH. His sculpted smile (specFor › smile 1) already pulls the corners wide, so a wide
 * or neutral vowel on top of it opened into a stretched slot of teeth: in his close-ups he seemed to grimace through
 * the words. A crooner sings through soft, rounded lips: while he sings, the lips' spread eases toward `target`
 * (−1 round … +1 wide) by `round`, fully once the mouth is `full` of the way open (O stays round, A softens, E/I
 * no longer stretch). The rest mouth between words (MOUTH_REST.smile) is unchanged. Crooner only.
 */
export const CROONER_MOUTH = { round: 0.5, target: -0.5, full: 0.5 };

function vowelOf(v: string, after: string): Vowel {
  if (/oo|ew|ue|ui/.test(v)) return 'U';
  if (/ou|ow|oa/.test(v)) return 'O';
  if (/ee|ie|ei|ey/.test(v)) return 'I';
  if (/ea/.test(v)) return 'I';
  if (/ay|ai/.test(v)) return 'E';
  if (v.startsWith('o')) return 'O';
  if (v === 'u') return /^(ll|sh)/.test(after) || !after.length ? 'U' : 'A';
  if (v === 'a') return /^(ll|w)/.test(after) ? 'O' : 'A';
  if (v === 'i') return /^gh/.test(after) ? 'A' : 'E';
  if (v === 'y') return 'I';
  if (v.startsWith('a')) return 'A';
  return 'E';
}
export function syllables(word: string) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return [];
  if (w.length > 3 && w.endsWith('e') && !w.endsWith('le') && /[aeiouy][^aeiouy]+e$/.test(w)) w = w.slice(0, -1);
  const out: { onset: string; v: string; after: string }[] = [];
  const re = /([^aeiouy]*)([aeiouy]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(w))) out.push({ onset: m[1], v: m[2], after: w.slice(re.lastIndex) });
  if (!out.length) out.push({ onset: w, v: 'u', after: '' });
  return out;
}
/** one sung syllable: its start, the vowel's start, its end, the vowel's place, how far it opens, its onset */
export interface Syllable {
  st: number;
  vt: number;
  end: number;
  o: number;
  s: number;
  amp: number;
  press: boolean;
  tuck: boolean;
  /** the first syllable of its word */
  first: boolean;
}
export function syllableTrack(lines: SpokenLine[]): Syllable[] {
  const out: Syllable[] = [];
  const words = lines.flatMap((l) => l.words).filter((w) => w.t1 > w.t0).sort((a, b) => a.t0 - b.t0);
  for (const wd of words) {
    const syl = syllables(wd.text);
    const d = (wd.t1 - wd.t0) / Math.max(1, syl.length);
    syl.forEach((s, k) => {
      const st = wd.t0 + k * d;
      const press = /^[mbp]/.test(s.onset);
      const tuck = /^(f|v|ph)/.test(s.onset);
      const vt = st + (press ? Math.min(MOUTH.press, d * 0.35) : tuck ? Math.min(MOUTH.tuck, d * 0.35) : 0);
      const [o, sp] = VOWELS[vowelOf(s.v, s.after)];
      const amp = MOUTH.ampMin + (1 - MOUTH.ampMin) * Math.min(1, Math.max(0, (d - 0.06) / (MOUTH.ampFull - 0.06)));
      out.push({ st, vt, end: st + d, o, s: sp, amp, press, tuck, first: k === 0 });
    });
  }
  return out;
}
const sstepM = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** the continuous mouth at t: open (0..1), spread (−1..1), F tuck (0..1), and how much the words drive it (0..1) */
export function mouthState(S: Syllable[], t: number, rest: { o: number; s: number }) {
  let wsum = 0;
  let os = 0;
  let ss = 0;
  let env = 0;
  let press = 0;
  let tuck = 0;
  // the syllables near t (sorted by start: a binary search, then a short scan either side)
  let lo = 0;
  let hi = S.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (S[mid].st < t - 1.5) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < S.length && S[i].st < t + 0.4; i++) {
    const y = S[i];
    const A = MOUTH;
    const w = Math.min(sstepM(y.vt - A.attack, y.vt + 0.012, t), 1 - sstepM(y.end - A.release * 0.35, y.end + A.release * 0.65, t));
    if (w > 0) {
      const relax = 1 - A.hold * sstepM(y.vt + 0.2, Math.max(y.vt + 0.25, y.end), t);
      wsum += w;
      os += w * y.o * y.amp * relax;
      ss += w * y.s;
      env = Math.max(env, w);
    }
    // the lips meet for m/b/p, the lower lip tucks for f/v, round the syllable's start
    if (y.press || y.tuck) {
      const len = y.vt - y.st;
      const k = Math.min(sstepM(y.st - A.pressLead - 0.03, y.st - A.pressLead + 0.012, t), 1 - sstepM(y.st + len - 0.01, y.st + len + 0.035, t));
      if (y.press) press = Math.max(press, k);
      else tuck = Math.max(tuck, k);
    }
  }
  const o0 = wsum > 0 ? os / wsum : rest.o;
  const s0 = wsum > 0 ? ss / wsum : rest.s;
  const drive = Math.max(env, press, tuck);
  return { o: (rest.o + (o0 - rest.o) * env) * (1 - press) * (1 - 0.7 * tuck), s: rest.s + (s0 - rest.s) * env, f: tuck, drive };
}
/** the library mouth for a continuous state; r1, r2, r3 in [0, 1) choose between the two nearest (a stratified
 *  dither across a frame's sub-frames averages them; 0.5 rounds to the nearest) */
export function pickMouth(o: number, s: number, f: number, r1: number, r2: number, r3: number): MouthName {
  if (f > r3 + 1e-6) return 'F';
  const x = Math.min(1, Math.max(0, o)) * (MOUTH_LEVELS - 1);
  const i0 = Math.floor(x);
  const i = Math.min(MOUTH_LEVELS - 1, i0 + (x - i0 > r1 ? 1 : 0));
  const y = Math.min(1, Math.max(-1, s)) + 1;
  const k0 = Math.floor(y);
  const k = Math.min(2, k0 + (y - k0 > r2 ? 1 : 0));
  return mouthGridName(i, k);
}

// ====================================================================== the head's performance while it talks
/**
 * The head and chest perform the words (no sine bobbing: every move is an eased bump keyed on the aligned words,
 * plus a slow, non-repeating drift). Radians; + nod is down.
 *   lift / liftLead   the chin rises into each phrase as he breathes in (starts this long before its first word)
 *   settle            and settles down after the phrase's last word
 *   accent            a small nod into a long or stressed syllable (min-jerk in, a slow ease out over `accentOut` s),
 *   accentTilt        with a little tilt to one side or the other (chosen per syllable, never a fixed alternation)
 *   drift             a slow wander of turn / tilt / nod (and the body's sway) at about `hz` (smoothed noise), always on
 *                     while performing
 *   breath            the chest lifts into each phrase (rad of chest pitch)
 *   brow              the brows lift a touch with the phrase (− 1..1 units of pose.brow)
 */
export const PERFORM = { lift: 0.032, liftLead: 0.38, settle: 0.022, accent: 0.02, accentTilt: 0.014, accentOut: 0.42, accentMin: 0.2, drift: { turn: 0.04, tilt: 0.024, nod: 0.012, sway: 0.014, hz: 0.21 }, breath: 0.012, brow: 0.22 };
/** smooth 1D value noise in −1..1 (cubic-eased between hashed lattice points) */
function smoothNoise(x: number, seed: number) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}
export function performAt(S: Syllable[], phrases: [number, number][], t: number, seed: number) {
  const P = PERFORM;
  let nod = 0;
  let tilt = 0;
  let lift = 0;
  for (const [p0, p1] of phrases) {
    if (t < p0 - P.liftLead - 0.1 || t > p1 + 1.6) continue;
    const L = sstepM(p0 - P.liftLead, p0 - 0.04, t) * (1 - sstepM(p0 + 0.15, p0 + 0.95, t));
    const D = sstepM(p1 - 0.08, p1 + 0.4, t) * (1 - sstepM(p1 + 0.7, p1 + 1.5, t));
    lift = Math.max(lift, L);
    nod += -P.lift * L + P.settle * D;
  }
  // accents: long or stressed syllables (the first syllable of a word held ≥ accentMin s)
  let acc = 0;
  let accT = 0;
  let lo = 0;
  let hi = S.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (S[mid].st < t - 1.2) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < S.length && S[i].st < t + 0.2; i++) {
    const y = S[i];
    const d = y.end - y.st;
    if (!y.first || d < P.accentMin) continue;
    const k = Math.min(1, (d - P.accentMin) / 0.3) * 0.6 + 0.4;
    const a = sstepM(y.vt - 0.07, y.vt + 0.1, t) * (1 - sstepM(y.vt + 0.1, y.vt + 0.1 + P.accentOut, t));
    if (a <= 0) continue;
    const side = Math.sin(y.st * 91.7 + seed * 13.3) > 0 ? 1 : -1;
    acc = Math.max(acc, a * k);
    accT += a * k * side;
  }
  nod += P.accent * acc;
  tilt += P.accentTilt * Math.max(-1, Math.min(1, accT));
  const accent = acc;
  const dz = P.drift;
  const turn = dz.turn * smoothNoise(t * dz.hz, seed);
  tilt += dz.tilt * smoothNoise(t * dz.hz * 0.83 + 17.3, seed);
  nod += dz.nod * smoothNoise(t * dz.hz * 1.21 + 41.9, seed);
  const sway = dz.sway * smoothNoise(t * dz.hz * 0.61 + 7.7, seed);
  return { nod, tilt, turn, lift, sway, accent };
}

// ====================================================================== blinks
export const BLINK = { every: 3.6, jitter: 1.8, dur: 0.15, double: 0.2 };
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export function autoBlink(t: number, seed: number, dur = BLINK.dur) {
  const B = { ...BLINK, dur };
  const k = Math.floor(t / B.every);
  let c = 0;
  for (let j = k - 1; j <= k + 1; j++) {
    const t0 = j * B.every + hash(j * 13.1 + seed) * B.jitter;
    for (let r = 0; r < (hash(j * 7.7 + seed) < B.double ? 2 : 1); r++) {
      const u = (t - (t0 + r * B.dur * 1.4)) / B.dur;
      if (u > 0 && u < 1) c = Math.max(c, u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65);
    }
  }
  return c;
}

// ====================================================================== (sweep 8, gen 2) how they stand and walk
/**
 * STANCE: nobody stands with both legs locked and level hips. The weight rests on one leg (chosen per figure): the hips
 * shift `shift` m over it and drop `hip` rad on the free side, the spine takes that back so the shoulders stay nearly
 * level, the free knee bends `knee` rad. WALK: a real cycle, one leg in stance (`stance` of the two-step cycle) and
 * swinging through with a bent knee (`swingKnee`), the hips riding over the planted foot (height solved so the lowest
 * point of either shoe touches the floor), the pelvis turning `pelvis` rad, the arms swinging against the legs
 * (`armSwing` m at the wrist). `stride` is m per step: pass the pose's `stride` when the caller's speed differs.
 */
export const STANCE = { shift: 0.016, hip: 0.024, spine: 0.75, knee: 0.11, thigh: 0.5, turn: 0.05 };
export const WALK_CYCLE = { stride: 0.6, stance: 1.2, stanceKnee: 0.1, swingKnee: 0.95, pelvis: 0.07, armSwing: 0.15, heel: [-0.07, -0.04] as const, toe: [0.18, -0.04] as const, thigh: 0.45, shin: 0.445 };
function legAt(u0: number, stride: number) {
  const W = WALK_CYCLE;
  const u = ((u0 % 2) + 2) % 2;
  const A = Math.asin(Math.min(0.75, (W.stance * stride) / (2 * (W.thigh + W.shin))));
  let th: number;
  let k: number;
  if (u < W.stance) {
    const v = u / W.stance;
    th = A * (1 - 2 * v);
    k = W.stanceKnee * Math.sin(Math.PI * Math.min(1, v * 2.2)) * (v < 0.46 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (v - 0.46) / 0.54)) + 0.25 * Math.max(0, (v - 0.75) / 0.25) ** 2;
  } else {
    const v = (u - W.stance) / (2 - W.stance);
    const e = v * v * (3 - 2 * v);
    th = -A + 2 * A * e;
    k = 0.25 * (1 - v) ** 2 + W.swingKnee * Math.sin(Math.PI * Math.min(1, v * 1.15)) ** 1.5 * (1 - 0.15 * v);
  }
  // the lowest point of this shoe under a hip at 0 (m): the ankle, then the heel or the toe with the shin's pitch
  const ph = th - k;
  const ankleY = -(W.thigh * Math.cos(th) + W.shin * Math.cos(ph));
  const yh = W.heel[1] * Math.cos(ph) + W.heel[0] * Math.sin(ph);
  const yt = W.toe[1] * Math.cos(ph) + W.toe[0] * Math.sin(ph);
  return { th, k, low: ankleY + Math.min(yh, yt) };
}

// ====================================================================== the person
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const vec = (a: V3 | THREE.Vector3Like) => (Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : new THREE.Vector3(a.x, a.y, a.z));
const sstep = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** a rotation from basis columns X, Y, Z */
const basisQ = (X: THREE.Vector3, Y: THREE.Vector3, Z: THREE.Vector3, out: THREE.Quaternion) => out.setFromRotationMatrix(_m.makeBasis(X, Y, Z));
const mixShape = (a: HandShape, b: HandShape, k: number): HandShape => ({
  curl: a.curl.map((x, i) => x + (b.curl[i] - x) * k) as HandShape['curl'],
  thumb: a.thumb + (b.thumb - a.thumb) * k,
  spread: a.spread + (b.spread - a.spread) * k,
  thumbIn: a.thumbIn + (b.thumbIn - a.thumbIn) * k,
});

interface ArmSolved {
  w: THREE.Vector3;
  fing: THREE.Vector3;
  palm: THREE.Vector3;
  pole: THREE.Vector3;
  hand: HandShape;
  shrug: number;
}

let seedN = 0;

export class AlPerson {
  readonly group = new THREE.Group();
  readonly role: Role;
  readonly mode: Mode;
  readonly variant: number;
  readonly ready: Promise<void>;
  height = 1.78;
  private P: FigureParts | null = null;
  private syl: Syllable[] = [];
  private phrases: [number, number][] = [];
  private lines: SpokenLine[] = [];
  private seed: number;

  constructor(role: Role, o: { mode?: Mode; variant?: number; env?: THREE.Texture; detail?: Detail } = {}) {
    this.role = role;
    this.mode = o.mode ?? 'film';
    this.variant = o.variant ?? 0;
    this.seed = 3.7 + seedN++ * 1.91 + this.variant * 0.37;
    this.group.name = `al-person-${role}-${this.variant}`;
    this.ready = buildFigure(role, this.variant, this.mode, o.env, o.detail).then((P) => {
      this.P = P;
      this.group.add(P.root);
      this.height = RIG.crown * P.k;
    });
  }

  /** the figure's parts (bones, props) for advanced use; null until ready */
  get parts() {
    return this.P;
  }

  /** add lines this figure sings or speaks (their words drive the mouth and the head's performance) */
  speak(lines: SpokenLine[] | SpokenLine) {
    const arr = Array.isArray(lines) ? lines : [lines];
    this.lines.push(...arr);
    this.syl = syllableTrack(this.lines);
    this.phrases = this.lines
      .map((l) => l.words.filter((w) => w.t1 > w.t0))
      .filter((w) => w.length)
      .map((w) => [Math.min(...w.map((x) => x.t0)), Math.max(...w.map((x) => x.t1))] as [number, number])
      .sort((x, y) => x[0] - y[0]);
  }

  /** the continuous mouth at t (see MOUTH): open 0..1, spread −1..1, F tuck 0..1, drive 0..1 */
  mouthStateAt(t: number, rest = { o: 0, s: 0 }) {
    return mouthState(this.syl, t, rest);
  }

  /** the head's performance at t (see PERFORM) */
  performAt(t: number) {
    return performAt(this.syl, this.phrases, t, this.seed);
  }

  /** pose everything for time t (pure) */
  update(tIn: number, pose: PersonPose = {}) {
    const P = this.P;
    const g = this.group;
    g.visible = pose.visible !== false;
    if (!P || !g.visible) return;
    // undercranked newsreel motion: the pose clock steps on whole film frames (the shutter offset kept)
    const fT = pose.frameT ?? tIn;
    const t = pose.film ? Math.floor(fT * FILM_FPS + 1e-6) / FILM_FPS + (tIn - fT) : tIn;
    if (pose.pos) g.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
    g.rotation.set(0, pose.yaw ?? 0, 0);
    g.scale.setScalar(pose.scale ?? 1);
    const isCrooner = this.role === 'crooner';

    // ---- the performance of the words (the head, the chest and the brows; see PERFORM): on while it has lines
    const pf = pose.perform ?? (this.syl.length ? 1 : 0);
    const perf = pf > 0 ? this.performAt(t) : null;

    // ---- body
    const br = pose.breathe ?? 1;
    const breath = Math.sin((t + this.seed) * 2 * Math.PI * 0.24) * br;
    const sit = pose.sit ?? 0;
    P.hips.position.y = RIG.hips - sit * (RIG.hips - 0.5);
    const swayB = (pose.sway ?? 0) + (perf ? perf.sway * pf : 0);
    P.hips.rotation.set(0, 0, swayB * 0.4 + Math.sin((t + this.seed) * 0.7) * 0.008 * br);
    const lean = pose.lean ?? 0;
    P.spine.rotation.set(lean * 0.65 + breath * 0.004, (pose.twist ?? 0) * 0.4, swayB * 0.35);
    P.chest.rotation.set(lean * 0.35 - breath * 0.01 - (perf ? PERFORM.breath * perf.lift * pf : 0), (pose.twist ?? 0) * 0.6, swayB * 0.25);
    // legs: sit and walk
    const wk = pose.walk;
    for (const s of ['L', 'R'] as const) {
      const ph = wk !== undefined ? Math.sin((wk + (s === 'L' ? 0 : 0.5)) * Math.PI) : 0;
      P.thigh[s].rotation.set(-sit * 1.5 - ph * 0.32, 0, (s === 'L' ? 1 : -1) * 0.015);
      P.shin[s].rotation.set(sit * 1.5 + Math.max(0, -Math.cos((wk ?? 0) * Math.PI + (s === 'L' ? 0 : Math.PI))) * (wk !== undefined ? 0.45 : 0), 0, 0);
    }

    // ---- (sweep 8, gen 2) the stance and the walk (see STANCE, WALK_CYCLE)
    if (PEOPLE_SCULPT.gen === 2) {
      if (wk !== undefined) {
        const st = (pose.stride ?? WALK_CYCLE.stride) * (pose.walkAmt ?? 1);
        const am = pose.walkAmt ?? 1;
        const legL = legAt(wk, st);
        const legR = legAt(wk + 1, st);
        const hip0 = RIG.hip[1];
        P.thigh.L.rotation.set(-legL.th, 0, 0.012);
        P.shin.L.rotation.set(legL.k * am, 0, 0);
        P.thigh.R.rotation.set(-legR.th, 0, -0.012);
        P.shin.R.rotation.set(legR.k * am, 0, 0);
        P.hips.position.y = RIG.hips - (RIG.hips + hip0 + Math.min(legL.low, legR.low));
        const ph = Math.sin(wk * Math.PI) * am;
        P.hips.rotation.y = -WALK_CYCLE.pelvis * ph;
        P.spine.rotation.y += WALK_CYCLE.pelvis * ph * 0.8;
        P.chest.rotation.y += WALK_CYCLE.pelvis * ph * 0.5;
        P.hips.rotation.z += 0.012 * Math.sin(wk * Math.PI * 2) * am;
      }
      if (sit < 1) {
        // (setting off, the walk ramps in over the stance, so nothing pops)
        const k = (wk !== undefined ? 1 - (pose.walkAmt ?? 1) : 1 - sit) * (pose.stand ?? 1);
        const side = Math.sin(this.seed * 7.3) > 0 ? 1 : -1;
        const S = STANCE;
        P.hips.position.x = side * S.shift * k;
        P.hips.rotation.z += side * S.hip * k;
        P.spine.rotation.z -= side * S.hip * S.spine * k;
        const free = side > 0 ? 'R' : 'L';
        const firm = side > 0 ? 'L' : 'R';
        P.thigh[free].rotation.x -= S.knee * S.thigh * k;
        P.shin[free].rotation.x += S.knee * k;
        P.thigh[free].rotation.y += -side * S.turn * k;
        P.thigh[firm].rotation.z -= side * (S.shift / 0.89) * k;
        P.thigh[free].rotation.z -= side * (S.shift / 0.89) * k;
      }
    }

    // ---- head: look, nod, tilt, turn
    let yaw = (pose.turn ?? 0) + (perf ? perf.turn * pf : 0);
    let pitch = (pose.nod ?? 0) + (perf ? perf.nod * pf : 0);
    const tiltH = (pose.tilt ?? 0) + (perf ? perf.tilt * pf : 0);
    if (pose.look) {
      g.updateMatrixWorld(true);
      _v.set(pose.look.x, pose.look.y, pose.look.z);
      P.neck.worldToLocal(_v);
      const amt = pose.lookAmt ?? 0.8;
      const ly = Math.atan2(_v.x, Math.max(0.05, _v.z));
      const lp = -Math.atan2(_v.y - 0.12, Math.hypot(_v.x, _v.z));
      yaw += Math.max(-1.2, Math.min(1.2, ly)) * amt;
      pitch += Math.max(-0.5, Math.min(0.5, lp)) * amt;
    }
    P.neck.rotation.set(pitch * 0.35, yaw * 0.35, tiltH * 0.3);
    P.head.rotation.set(pitch * 0.65, yaw * 0.65, tiltH * 0.7, 'YXZ');

    // ---- face: the continuous mouth through the replacement library (see MOUTH), lids, brows
    const smile = pose.smile ?? (isCrooner ? 0.5 : 0.25);
    // (sweep 8, gen 2) between words his lips close on a small smile: parted on his teeth all song, he looked like a dummy
    const rest = smile >= 0.75 ? (PEOPLE_SCULPT.gen === 2 ? MOUTH_REST.pleased : MOUTH_REST.smile) : smile > 0.45 ? MOUTH_REST.pleased : MOUTH_REST.plain;
    let shown: MouthName;
    let openNow = rest.o;
    if (pose.mouth) {
      shown = LEGACY_MOUTH[pose.mouth];
      openNow = LEGACY_OPEN[pose.mouth];
    } else {
      const talk = pose.talk ?? 1;
      const ms = this.syl.length && talk > 0 ? mouthState(this.syl, t, rest) : { o: rest.o, s: rest.s, f: 0, drive: 0 };
      const o = rest.o + (ms.o - rest.o) * talk;
      let sp = rest.s + (ms.s - rest.s) * talk;
      if (isCrooner) {
        const CM = CROONER_MOUTH;
        const w = Math.min(1, Math.max(0, (o - rest.o) / ((1 - rest.o) * CM.full)));
        sp += (CM.target - sp) * CM.round * w;
      }
      // the dither: stratified over the frame's sub-frames (pose.sub), else hashed from the shutter offset
      const fr = pose.sub ? (pose.sub.k + 0.5) / pose.sub.n : pose.frameT !== undefined && tIn !== fT ? hash((tIn - fT) * 9173.1) : 0.5;
      const r2 = pose.sub || tIn !== fT ? (fr * 2.618034 + 0.27) % 1 : 0.5;
      const r3 = pose.sub || tIn !== fT ? (fr * 1.618034 + 0.61) % 1 : 0.5;
      shown = pickMouth(o, sp, ms.f * talk, fr, r2, r3);
      openNow = o;
    }
    for (const [n, o] of Object.entries(P.mouths) as [MouthName, THREE.Object3D][]) o.visible = n === shown;
    // the hinged jaw follows the continuous mouth (it needs no dither: it's a smooth turn, not a replacement)
    if (P.jaw) P.jaw.value = JAW.max * Math.min(1, Math.max(0, (openNow - rest.o) / (1 - rest.o)));
    const CE = CROONER_EYES;
    const eyesDefault = !P.eyesOpen ? 0 : isCrooner ? Math.min(1, CE.rest + (perf ? (CE.lift * perf.lift + CE.accent * perf.accent) * pf : 0)) : 1;
    const open = pose.eyes ?? eyesDefault;
    const blink = P.eyesOpen ? autoBlink(t, this.seed, isCrooner ? CE.blink : BLINK.dur) : 0;
    const closure = Math.max(1 - open, blink);
    for (const lid of P.lids) lid.rotation.x = LID.open + (LID.closed - LID.open) * closure;
    const brow = (pose.brow ?? (isCrooner ? 0.5 : 0)) + (perf ? PERFORM.brow * perf.lift * pf : 0);
    P.brows.forEach((b, i) => {
      b.position.y = BROW_Y + brow * 0.0045;
      b.rotation.z = (i === 0 ? 1 : -1) * brow * 0.07;
    });

    // ---- arms
    g.updateMatrixWorld(true);
    const mix: ArmMix = typeof pose.arms === 'string' ? { [pose.arms]: 1 } : (pose.arms ?? { rest: 1 });
    const solved = { L: this.blendArm('L', mix), R: this.blendArm('R', mix) };
    if (pose.hands?.L) solved.L.hand = mixShape(solved.L.hand, HAND_SHAPES[pose.hands.L], pose.handsAmt?.L ?? 1);
    if (pose.hands?.R) solved.R.hand = mixShape(solved.R.hand, HAND_SHAPES[pose.hands.R], pose.handsAmt?.R ?? 1);
    // (sweep 8) the arms swing against the legs in a walk (only where the pose rests)
    if (PEOPLE_SCULPT.gen === 2 && wk !== undefined) {
      const sw = Math.cos(wk * Math.PI) * WALK_CYCLE.armSwing * (pose.walkAmt ?? 1);
      solved.L.w.z += -sw * (mix.rest ?? 0);
      solved.R.w.z += sw * (mix.rest ?? 0);
    }
    // the megaphone (right hand): to his mouth, or turned round
    const megaOn = pose.megaOn !== false && !!P.megaphone;
    if (P.megaphone) P.megaphone.visible = megaOn;
    const mega = megaOn ? (pose.mega ?? 0) : 0;
    const megaRev = pose.megaRev ?? 0;
    if (P.megaphone && P.megaGrip) {
      this.placeMegaInHand();
      solved.R.hand = mixShape(solved.R.hand, HAND_SHAPES.grip, 1);
      if (mega > 0) {
        const hf = this.handFrameForMega(megaRev);
        const k = sstep(0, 1, mega);
        solved.R.w.lerp(hf.w, k);
        solved.R.fing.lerp(hf.fing, k).normalize();
        solved.R.palm.lerp(hf.palm, k).normalize();
        solved.R.pole.lerp(new THREE.Vector3(-0.85, -0.45, -0.25), k).normalize();
      }
    }
    // the hat: the left hand to the brim, then lift and tilt
    const hatT = pose.hat ?? 0;
    if (P.hat) {
      P.hat.visible = pose.hatOn !== false;
      const lift = sstep(0.4, 1, hatT);
      P.hat.position.set(RIG.hatSeat[0], RIG.hatSeat[1] + lift * 0.06, RIG.hatSeat[2] + lift * 0.02);
      P.hat.rotation.set(lift * 0.38, 0, lift * 0.12);
      if (hatT > 0 && P.hatGrip && P.hat.visible) {
        P.hat.updateMatrixWorld(true);
        const gripW = P.hat.localToWorld(P.hatGrip.clone());
        const reach = sstep(0, 0.4, hatT);
        const headUp = _v2.set(0, 1, 0).applyQuaternion(P.head.getWorldQuaternion(_q));
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(_q);
        const fingW = fwd.clone().multiplyScalar(0.6).addScaledVector(headUp, 0.3).normalize();
        const palmW = headUp.clone().negate().addScaledVector(fwd, 0.2).normalize();
        const wW = this.wristFor('L', 'pinch', gripW, fingW, palmW);
        const toChest = this.chestInv();
        solved.L.w.lerp(wW.applyMatrix4(toChest), reach);
        solved.L.fing.lerp(this.dirToChest(fingW), reach).normalize();
        solved.L.palm.lerp(this.dirToChest(palmW), reach).normalize();
        solved.L.hand = mixShape(solved.L.hand, HAND_SHAPES.pinch, reach);
      }
    }
    // world IK targets
    const ik = pose.ik;
    if (ik) {
      for (const s of ['L', 'R'] as const) {
        const tgt = ik[s];
        const wgt = s === 'L' ? (ik.wL ?? 1) : (ik.wR ?? 1);
        if (!tgt || wgt <= 0) continue;
        solved[s].w.lerp(vec(tgt).applyMatrix4(this.chestInv()), wgt);
        const fg = s === 'L' ? ik.fingL : ik.fingR;
        const pm = s === 'L' ? ik.palmL : ik.palmR;
        if (fg) solved[s].fing.lerp(this.dirToChest(vec(fg)), wgt).normalize();
        if (pm) solved[s].palm.lerp(this.dirToChest(vec(pm)), wgt).normalize();
        const pl = s === 'L' ? ik.poleL : ik.poleR;
        if (pl) solved[s].pole.lerp(this.dirToChest(vec(pl)), wgt).normalize();
      }
    }
    // the waves' waggle (about the forearm's axis, at the wrist)
    const wv = (mix.wave ?? 0) + (mix.waveNear ?? 0);
    const wag = wv > 0.01 ? (PEOPLE_SCULPT.gen === 2 ? Math.sin(t * Math.PI * 2 * 1.7) * 0.2 : Math.sin(t * Math.PI * 2 * 2.4) * 0.3) * Math.min(1, wv) : 0;
    const wagR = (mix.waveBig ?? 0) > 0.01 ? Math.sin(t * Math.PI * 2 * 1.8) * 0.42 * Math.min(1, mix.waveBig ?? 0) : 0;
    this.solveArm('L', solved.L, wag);
    this.solveArm('R', solved.R, wagR);
  }

  // ---------------------------------------------------------------- arms
  private blendArm(s: Side, mix: ArmMix): ArmSolved {
    const out: ArmSolved = { w: new THREE.Vector3(), fing: new THREE.Vector3(), palm: new THREE.Vector3(), pole: new THREE.Vector3(), hand: { curl: [0, 0, 0, 0], thumb: 0, spread: 0, thumbIn: 0 }, shrug: 0 };
    let tot = 0;
    for (const [name, w0] of Object.entries(mix) as [ArmPose, number][]) {
      const w = Math.max(0, w0);
      if (w <= 0) continue;
      let def = ARM_DEFS[name]?.[s];
      if (!def) continue;
      if (this.role === 'crooner' && s === 'R' && def === restR) def = CROONER_REST;
      tot += w;
      out.w.addScaledVector(vec(def.w), w);
      out.fing.addScaledVector(vec(def.fing).normalize(), w);
      out.palm.addScaledVector(vec(def.palm).normalize(), w);
      out.pole.addScaledVector(vec(def.pole).normalize(), w);
      out.shrug += (def.shrug ?? 0) * w;
      // (sweep 8, gen 2) the 'pinch' pose means a pinch the viewer can read: index and thumb nearly meeting, the others loose
      const h = PEOPLE_SCULPT.gen === 2 && name === 'pinch' ? HAND_SHAPES.teeny : HAND_SHAPES[def.hand];
      h.curl.forEach((x, i) => (out.hand.curl[i] += x * w));
      out.hand.thumb += h.thumb * w;
      out.hand.spread += h.spread * w;
      out.hand.thumbIn += h.thumbIn * w;
    }
    if (tot <= 0) return this.blendArm(s, { rest: 1 });
    out.w.multiplyScalar(1 / tot);
    out.fing.normalize();
    out.palm.normalize();
    out.pole.normalize();
    out.shrug /= tot;
    out.hand.curl = out.hand.curl.map((x) => x / tot) as HandShape['curl'];
    out.hand.thumb /= tot;
    out.hand.spread /= tot;
    out.hand.thumbIn /= tot;
    return out;
  }

  /** two-bone IK in chest space, then the hand's orientation and fingers */
  private solveArm(s: Side, a: ArmSolved, wag = 0) {
    const P = this.P!;
    const sh = P.shoulder[s];
    sh.position.y = RIG.shoulder[1] + a.shrug;
    const S = sh.position.clone();
    const ua = RIG.upper;
    const fa = RIG.fore;
    const d = a.w.clone().sub(S);
    const len = Math.max(0.06, Math.min((ua + fa) * 0.9995, d.length()));
    const u = d.normalize();
    const p = a.pole.clone().addScaledVector(u, -a.pole.dot(u));
    if (p.lengthSq() < 1e-6) p.set(0, 0, -1).addScaledVector(u, -u.z);
    p.normalize();
    const cosA = Math.max(-1, Math.min(1, (ua * ua + len * len - fa * fa) / (2 * ua * len)));
    const sinA = Math.sqrt(1 - cosA * cosA);
    const E = S.clone().addScaledVector(u, ua * cosA).addScaledVector(p, ua * sinA);
    const W = S.clone().addScaledVector(u, len);
    const dU = E.clone().sub(S).normalize();
    const dF = W.clone().sub(E).normalize();
    // the elbow's hinge: +x for an arm hanging with the elbow back (the bind pose), so the shoulder never twists
    const n = new THREE.Vector3().crossVectors(dF, dU);
    if (n.lengthSq() < 1e-6) n.crossVectors(u, p);
    n.normalize();
    const qU = basisQ(n, dU.clone().negate(), new THREE.Vector3().crossVectors(n, dU.clone().negate()), new THREE.Quaternion());
    const qF = basisQ(n, dF.clone().negate(), new THREE.Vector3().crossVectors(n, dF.clone().negate()), new THREE.Quaternion());
    P.upper[s].quaternion.copy(qU);
    P.fore[s].quaternion.copy(qU.clone().invert().multiply(qF));
    // the hand
    const Y = a.fing.clone().negate().normalize();
    const Z = a.palm.clone().addScaledVector(Y, -a.palm.dot(Y));
    if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1);
    Z.normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const qH = basisQ(X, Y, Z, new THREE.Quaternion());
    if (wag) qH.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), wag));
    const wrist = qF.clone().invert().multiply(qH);
    P.hand[s].quaternion.copy(wrist);
    P.handRig[s].set(a.hand, wrist);
  }

  /** world → chest-space matrix (after updateMatrixWorld) */
  private chestInv() {
    return new THREE.Matrix4().copy(this.P!.chest.matrixWorld).invert();
  }
  /** a world direction in chest space */
  private dirToChest(d: THREE.Vector3) {
    const q = this.P!.chest.getWorldQuaternion(new THREE.Quaternion()).invert();
    return d.clone().applyQuaternion(q).normalize();
  }

  // ---------------------------------------------------------------- the megaphone
  /** the megaphone hangs in the right hand: its handle in the grip, its axis along the thumb, the cone over the palm */
  private placeMegaInHand() {
    const P = this.P!;
    const M = P.megaphone!;
    basisQ(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), M.quaternion);
    const G = new THREE.Vector3(-HAND_PTS.grip[0], HAND_PTS.grip[1], HAND_PTS.grip[2]);
    M.position.copy(G).sub(P.megaGrip!.clone().applyQuaternion(M.quaternion));
  }
  /** the right hand's chest-space wrist and directions that put the megaphone at his mouth (rev 1 = turned round).
   *  rev in between TURNS it round (r2): the megaphone spins about its handle (the hand turning with it) while the
   *  handle slides out along the axis, so the bell arrives at his lips; r1 swapped the two poses at rev 0.5 (a pop).
   *  (mv7 w7) It turns beside his face: off his lips, out to his right and up, round, down and back in (MEGA_PATH). */
  private handFrameForMega(rev: number) {
    const P = this.P!;
    const A = MEGA_AT_MOUTH;
    const R = MEGA_REV;
    const Q = MEGA_PATH;
    const r = Math.min(1, Math.max(0, rev));
    // each phase and its mirror: out and back in (away, side), up and down again (rise), the spin itself (e)
    const bump = (p: readonly [number, number]) => sstep(p[0], p[1], r) * (1 - sstep(1 - p[1], 1 - p[0], r));
    const e = sstep(Q.spin[0], Q.spin[1], r);
    const off = bump(Q.out);
    const high = bump(Q.up);
    const mouth = new THREE.Vector3(...RIG.mouth);
    const qm = new THREE.Quaternion().setFromEuler(new THREE.Euler(A.droop + (R.droop - A.droop) * e, A.swing + (R.swing - A.swing) * e, 0, 'YXZ'));
    const ax = new THREE.Vector3(0, 0, 1).applyQuaternion(qm);
    const Ym = new THREE.Vector3(0, 1, 0).applyQuaternion(qm);
    const L = 0.364;
    const g = P.megaGrip!;
    // the handle's slide that lands the bell at his lips after half a turn (head units)
    const slide = L + 0.012 - 2 * g.z;
    const O0 = mouth.clone().addScaledVector(ax, A.ahead);
    const Xm0 = new THREE.Vector3().crossVectors(Ym, ax);
    const G = O0.clone().addScaledVector(Xm0, g.x).addScaledVector(Ym, g.y).addScaledVector(ax, g.z);
    G.addScaledVector(ax, slide * e);
    // (sweep 9) turned round, the bell's rim stood ~4 cm off his lips (seen in three-quarter, the whisper's aside):
    // `close` draws it back along its axis onto them
    G.addScaledVector(ax, -R.close * e);
    // out in front of him, `side` rad round to his right, and up a little while it turns (head space: +x his left,
    // +y up, +z forward)
    G.x -= Q.away * Math.sin(Q.side) * off;
    G.z += Q.away * Math.cos(Q.side) * off;
    G.y += Q.rise * high;
    const th = R.turn * Math.PI * e;
    const Zm = ax.clone().applyAxisAngle(Ym, th);
    const Xm = Xm0.clone().applyAxisAngle(Ym, th);
    P.head.updateMatrixWorld(true);
    const hq = P.head.getWorldQuaternion(new THREE.Quaternion());
    const gripW = P.head.localToWorld(G.clone());
    const XmW = Xm.applyQuaternion(hq);
    const YmW = Ym.clone().applyQuaternion(hq);
    const ZmW = Zm.applyQuaternion(hq);
    const Xh = ZmW.clone().negate();
    const Yh = XmW.clone().negate();
    const Zh = YmW.clone();
    const k = P.k * this.group.scale.x;
    const Gh = new THREE.Vector3(-HAND_PTS.grip[0], HAND_PTS.grip[1], HAND_PTS.grip[2]).multiplyScalar(k);
    const wristW = gripW.clone().addScaledVector(Xh, -Gh.x).addScaledVector(Yh, -Gh.y).addScaledVector(Zh, -Gh.z);
    return { w: wristW.applyMatrix4(this.chestInv()), fing: this.dirToChest(Yh.clone().negate()), palm: this.dirToChest(Zh) };
  }

  // ---------------------------------------------------------------- queries
  /** world wrist target that puts the hand's `point` on world `at`, fingers along `fing`, palm facing `palm` */
  wristFor(side: Side, point: HandPoint, at: THREE.Vector3Like, fing: THREE.Vector3Like, palm: THREE.Vector3Like) {
    const Y = vec(fing).negate().normalize();
    const pz = vec(palm);
    const Z = pz.addScaledVector(Y, -pz.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const hp = HAND_PTS[point];
    const sx = side === 'L' ? 1 : -1;
    const k = (this.P?.k ?? 1) * this.group.scale.x;
    return vec(at)
      .addScaledVector(X, -sx * hp[0] * k)
      .addScaledVector(Y, -hp[1] * k)
      .addScaledVector(Z, -hp[2] * k);
  }

  /** a named point in world space (as of the last update) */
  anchor(name: 'head' | 'mouth' | 'eyes' | 'chest' | 'top' | 'handL' | 'handR' | 'tipL' | 'tipR' | 'feet' | 'hat' | 'bell' | 'lyric', out = new THREE.Vector3()) {
    const P = this.P;
    this.group.updateMatrixWorld(true);
    if (!P) return this.group.getWorldPosition(out);
    switch (name) {
      case 'head':
        return P.head.localToWorld(out.set(0, 0.09, 0.03));
      case 'mouth':
        return P.head.localToWorld(out.set(...RIG.mouth));
      case 'eyes':
        return P.head.localToWorld(out.set(0, RIG.eye[1], RIG.eye[2] + 0.012));
      case 'chest':
        return P.chest.localToWorld(out.set(0, 0.05, 0.1));
      case 'top':
        if (P.hat && P.hat.visible) {
          const bb = new THREE.Box3().setFromObject(P.hat);
          return out.set((bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2);
        }
        return P.head.localToWorld(out.set(0, 0.215, 0));
      case 'handL':
      case 'handR': {
        const s = name === 'handL' ? 'L' : 'R';
        const hp = HAND_PTS.palm;
        return P.hand[s].localToWorld(out.set(s === 'L' ? hp[0] : -hp[0], hp[1], hp[2]));
      }
      case 'tipL':
      case 'tipR': {
        const s = name === 'tipL' ? 'L' : 'R';
        return P.handRig[s].pt(boneOf(0, 2), ANATOMY.digits[0].len[2], 0, 0, out);
      }
      case 'feet':
        return this.group.getWorldPosition(out);
      case 'hat':
        return P.hat ? P.hat.getWorldPosition(out) : P.head.localToWorld(out.set(...RIG.hatSeat));
      case 'bell':
        return P.megaphone ? P.megaphone.localToWorld(out.set(0, 0, 0.36)) : P.hand.R.getWorldPosition(out);
      case 'lyric':
        return P.head.localToWorld(out.set(0, 0.06, 0.2));
    }
  }

  /** the hands' collision spheres (world) for kit/contact.ts probes */
  spheres() {
    const P = this.P;
    if (!P) return [];
    return [...P.handRig.L.spheres('L'), ...P.handRig.R.spheres('R')];
  }
}

/** where the brows sit (head space y) */
const BROW_Y = 0.1215;

// ====================================================================== the quartet
/** the quartet's pop: how far below they duck (m); the rise (s) with a small overshoot and settle (a jaunty pop that
 *  still reads: r1's 5.5 Hz spring rose in ~0.06 s and ghosted under the shutter); the duck (s) */
export const POP = { depth: 0.75, rise: 0.3, over: 0.06, settle: 0.32, duck: 0.2 };
/** the "no, no" head tilt: angle (rad), how long each tilt takes, the stagger man to man (s). (r2: 0.32 → 0.22 rad and
 *  0.34 → 0.4 s: four heads swinging 36° in 0.4 s read as clockwork) */
export const NO_NO = { angle: 0.22, dur: 0.4, stagger: 0.03 };

export interface QuartetPose extends PersonPose {
  pop?: number;
  spread?: number;
  lookAt?: THREE.Vector3Like;
}

export class AlQuartet {
  readonly group = new THREE.Group();
  readonly men: AlPerson[];
  readonly ready: Promise<void>;
  private noTimes: number[] = [];

  constructor(o: { mode?: Mode; env?: THREE.Texture } = {}) {
    this.men = [0, 1, 2, 3].map((v) => new AlPerson('barber', { mode: o.mode, variant: v, env: o.env }));
    for (const m of this.men) this.group.add(m.group);
    this.group.name = 'al-quartet';
    this.ready = Promise.all(this.men.map((m) => m.ready)).then(() => undefined);
  }

  /** the asides they sing: mouths, and a head tilt on every "no" */
  asides(lines: SpokenLine[]) {
    for (const m of this.men) m.speak(lines);
    for (const l of lines) for (const w of l.words) if (/^\(?no\b/i.test(w.text.replace(/[^a-z(]/gi, '') ) || /^\(?no[,!.)]*$/i.test(w.text)) this.noTimes.push(w.t0);
    this.noTimes.sort((a, b) => a - b);
  }

  /** the tilt at t for man i (rad, alternating sides per "no") */
  private tiltAt(t: number, i: number) {
    let tilt = 0;
    this.noTimes.forEach((t0, k) => {
      const s = t0 + i * NO_NO.stagger - 0.06;
      const u = (t - s) / NO_NO.dur;
      if (u < -0.2 || u > 2.5) return;
      const dir = k % 2 === 0 ? 1 : -1;
      const e = u < 0 ? 0 : u < 1 ? Math.sin((u * Math.PI) / 2) : Math.max(0, Math.cos(((u - 1) / 1.5) * (Math.PI / 2)));
      tilt += dir * NO_NO.angle * e;
    });
    return tilt;
  }

  /** a jaunty pop up at each tUp (eased, a small overshoot and settle) and a quick duck at each tDown: 0..1 (pure) */
  popAt(t: number, spans: [number, number][]) {
    let v = 0;
    for (const [a, b] of spans) {
      if (t < a) continue;
      let rise = move(t, a, a + POP.rise, { over: POP.over, settle: POP.settle, pIn: 1.6, pOut: 2.4 });
      if (t > b) rise *= Math.max(0, 1 - sstep(0, POP.duck, t - b));
      v = Math.max(v, rise);
    }
    return v;
  }

  update(t: number, pose: QuartetPose = {}) {
    const spread = pose.spread ?? 0.52;
    const pop = pose.pop ?? 1;
    this.group.position.set(pose.pos?.x ?? 0, pose.pos?.y ?? 0, pose.pos?.z ?? 0);
    this.group.rotation.set(0, pose.yaw ?? 0, 0);
    this.group.scale.setScalar(pose.scale ?? 1);
    this.group.visible = pose.visible !== false && pop > 0.001;
    const { pos: _p, yaw: _y, scale: _s, pop: _pp, spread: _sp, lookAt, ...rest } = pose;
    void _p;
    void _y;
    void _s;
    void _pp;
    void _sp;
    this.men.forEach((m, i) => {
      const x = (i - 1.5) * spread;
      const lag = i * 0.035;
      const popI = pose.pop === undefined ? 1 : pop;
      const y = -POP.depth * (1 - popI) - Math.max(0, lag * 0) * 0;
      m.update(t, {
        arms: 'rest',
        ...rest,
        pos: { x, y, z: i % 2 === 0 ? 0 : -0.06 },
        yaw: -x * 0.18,
        tilt: (rest.tilt ?? 0) + this.tiltAt(t, i),
        look: lookAt ?? rest.look,
        smile: rest.smile ?? 0.7,
        talk: rest.talk ?? QUARTET_SING.talk,
      });
    });
  }
}

// ====================================================================== lyric placement
/** a LyricLook placement beside a figure's mouth, on the side with more room (spread into lyrics()) */
export function lyricBeside(cin: Cinema, person: AlPerson, o: { side?: 'auto' | 'left' | 'right'; gap?: number; up?: number; maxWidth?: number } = {}): Pick<LyricLook, 'place' | 'x' | 'align' | 'width'> {
  const m = cin.project(person.anchor('mouth'));
  const W = cin.W;
  const H = cin.H;
  const gap = o.gap ?? 120;
  const margin = 100;
  const maxW = o.maxWidth ?? 0.6;
  let right = m.x < W / 2;
  if (o.side === 'left') right = false;
  if (o.side === 'right') right = true;
  const place = Math.min(0.88, Math.max(0.12, m.y / H - (o.up ?? 0.0)));
  if (right) {
    const x0 = Math.max(margin, Math.min(m.x + gap, W * 0.62));
    return { place, x: x0 / W, align: 'left', width: Math.max(0.28, Math.min(maxW, (W - margin - x0) / W)) };
  }
  const x1 = Math.min(W - margin, Math.max(m.x - gap, W * 0.38));
  return { place, x: x1 / W, align: 'right', width: Math.max(0.28, Math.min(maxW, (x1 - margin) / W)) };
}
