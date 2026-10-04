import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import type { LyricLook } from '../kit/lyrics.ts';
import { move } from '../kit/motion.ts';
import { buildFigure, RIG, LID, type FigureParts, type Role, type Mode, type V3 } from './al-people-parts.ts';

export type { Role, Mode } from './al-people-parts.ts';
export { ROLES, WARDROBE, STATURE } from './al-people-parts.ts';

/**
 * THE PEOPLE (No. 16 "I Don't Want to Be Alarmist", builder C; used by every
 * section). Storyboard: docs/storyboard-16.md › Recurring devices. Owner: al-c.
 * The API only grows; tell the director when it changes.
 *
 *   THE CROONER   ('crooner') a 1920s crooner: dinner jacket with satin lapels, white shirt front, bow
 *                 tie, a carnation, slick centre-parted hair, a boater he can tip, a cheerleader's
 *                 MEGAPHONE in his right hand. Eyes closed in bliss and a smile that never changes,
 *                 even while he sings. Film mode (the sound short) and live mode (the burning house).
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
 *     ik                                { L?, R?, wL?, wR?, fingL?, palmL?, fingR?, palmR? } world WRIST
 *                                       targets blended over the arms (weight 0..1), optional world finger
 *                                       and palm directions. To put a FINGERTIP or PALM on a point, use
 *                                       person.wristFor(side, 'pinch' | 'tip' | 'palm' | 'grip', point, fing, palm)
 *     hands                             { L?, R? } finger shapes overriding the pose's (HAND_SHAPES)
 *     smile                             0..1 (the crooner is 1, always; others default 0.25)
 *     mouth                             force a mouth: 'closed' | 'A' | 'E' | 'O' | 'F' | 'smile'
 *     talk                              0..1 how much the speak() track drives the mouth (default 1)
 *     eyes                              0..1 how open (the crooner defaults to 0: closed in bliss; the
 *                                       others to 1, with automatic blinks)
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
 *   waveBig   the right arm up overhead, waving (the friend at the rail)
 *   tip       the left hand up at the hat brim (used by `hat`; you rarely need it directly)
 *   snap      the left hand thrust toward camera, finger and thumb ready to snap ("Maestro!")
 *   pinch     the left finger and thumb pinched beside his face ("a teeny one")
 *   present   the left arm sweeps out, palm up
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
export const ARM_POSES = ['rest', 'sing', 'heart', 'wave', 'waveBig', 'tip', 'snap', 'pinch', 'present', 'shrug', 'point', 'hips', 'rail', 'hold', 'flash', 'wash', 'stamp', 'sweep', 'bow'] as const;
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
}

export interface PersonPose {
  pos?: THREE.Vector3Like;
  yaw?: number;
  scale?: number;
  frameT?: number;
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
  breathe?: number;
  visible?: boolean;
}

export interface SpokenLine {
  words: { text: string; t0: number; t1: number }[];
}

/** newsreel undercranking: subjects move at about this many frames a second (A's filmT may override) */
export const FILM_FPS = 18;

// ====================================================================== hand shapes
/** per finger [knuckle, middle] curl (rad, + toward the palm): index, middle, ring, little, thumb */
export const HAND_SHAPES = {
  relaxed: [[0.3, 0.4], [0.35, 0.45], [0.4, 0.5], [0.45, 0.55], [0.15, 0.2]],
  open: [[0.04, 0.05], [0.03, 0.04], [0.05, 0.05], [0.08, 0.06], [-0.25, 0.0]],
  flat: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
  fist: [[1.5, 1.7], [1.55, 1.7], [1.55, 1.7], [1.5, 1.6], [0.7, 0.8]],
  grip: [[1.15, 1.35], [1.2, 1.35], [1.25, 1.35], [1.25, 1.3], [0.55, 0.5]],
  point: [[0.02, 0.04], [1.5, 1.7], [1.55, 1.7], [1.5, 1.6], [0.6, 0.7]],
  pinch: [[0.65, 0.75], [0.35, 0.45], [0.4, 0.5], [0.45, 0.55], [0.55, 0.4]],
  snap: [[0.25, 0.3], [0.5, 0.6], [1.3, 1.5], [1.3, 1.5], [0.7, 0.35]],
} satisfies Record<string, number[][]>;
export type HandShapeName = keyof typeof HAND_SHAPES;

/** hand-local points (left hand; the right mirrors x): the palm centre, a held handle, the pinch, the index tip */
const HAND_PTS: Record<HandPoint, V3> = {
  palm: [0, -0.05, 0.018],
  grip: [0, -0.075, 0.03],
  pinch: [0.02, -0.115, 0.03],
  tip: [0.026, -0.18, 0.0],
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
  pinch: { L: { w: [0.19, 0.24, 0.22], fing: [-0.05, 1, 0.15], palm: [0.0, 0.0, 1], pole: [0.7, -0.7, -0.1], hand: 'pinch' }, R: restR },
  present: { L: { w: [0.46, -0.06, 0.25], fing: [0.72, 0.05, 0.69], palm: [0, 1, 0.05], pole: [0.25, -1, -0.3], hand: 'open' }, R: restR },
  shrug: both({ w: [0.33, -0.17, 0.23], fing: [0.5, 0.1, 0.85], palm: [0.1, 1, 0.1], pole: [0.4, -0.8, -0.4], hand: 'open', shrug: 0.035 }),
  point: { L: restL, R: { w: [-0.12, 0.09, 0.5], fing: [0.05, 0.06, 1], palm: [0.9, 0, 0], pole: [-0.6, -0.8, -0.1], hand: 'point' } },
  hips: both({ w: [0.235, -0.17, 0.02], fing: [-0.4, -0.6, 0.6], palm: [-1, 0, 0], pole: [1, 0, -0.4], hand: 'fist' }),
  rail: both({ w: [0.2, -0.2, 0.3], fing: [0, -0.4, 1], palm: [0, -1, 0], pole: [0.6, -0.4, -0.6], hand: 'grip' }),
  hold: both({ w: [0.11, -0.04, 0.3], fing: [-0.35, 0.6, 0.5], palm: [-1, 0, 0], pole: [0.7, -0.6, -0.3], hand: 'pinch' }),
  flash: {
    L: { w: [0.1, -0.03, 0.29], fing: [-0.5, 0, 0.85], palm: [-0.2, -0.9, 0], pole: [0.7, -0.6, -0.3], hand: 'grip' },
    R: { w: [-0.3, 0.56, 0.16], fing: [0.05, 1, 0.15], palm: [1, 0, 0], pole: [-0.9, -0.2, -0.3], hand: 'fist' },
  },
  wash: both({ w: [0.1, -0.29, 0.36], fing: [0, -0.5, 1], palm: [0, -1, 0.1], pole: [0.6, -0.4, -0.6], hand: 'flat' }),
  stamp: { L: restL, R: { w: [-0.14, -0.12, 0.42], fing: [0, -1, 0.1], palm: [1, 0, 0], pole: [-0.7, -0.4, -0.5], hand: 'fist' } },
  sweep: { L: restL, R: { w: [0.16, -0.2, 0.42], fing: [1, -0.25, 0.2], palm: [0, -0.4, 1], pole: [-0.6, -0.6, -0.4], hand: 'flat' } },
  bow: { L: { w: [-0.01, -0.24, 0.21], fing: [-1, 0, 0.2], palm: [0, 0, -1], pole: [0.8, -0.3, -0.4], hand: 'flat' }, R: restR },
};
/** the crooner's right hand between lines: the megaphone held by its handle at his hip, pointing forward */
export const CROONER_REST: ArmDef = { w: [-0.2, -0.24, 0.2], fing: [1, -0.05, 0.08], palm: [0.05, 1, 0.05], pole: [-0.6, -0.4, -0.6], hand: 'grip' };
/** where the megaphone sits at his mouth (head space): the mouthpiece's offset forward of the lips, its droop and its swing to his right */
export const MEGA_AT_MOUTH = { ahead: 0.012, droop: 0.14, swing: -0.12 };

export interface ArmsAtOpts {
  lead?: number;
  antic?: number;
  over?: number;
  settle?: number;
}
/** a performed arm timeline: keys [[t, pose | mix], …]; each change ARRIVES at its key */
export function armsAt(t: number, keys: [number, ArmPose | ArmMix][], o: ArmsAtOpts = {}): ArmMix {
  if (!keys.length) return { rest: 1 };
  const lead = o.lead ?? 0.32;
  const asMix = (p: ArmPose | ArmMix): ArmMix => (typeof p === 'string' ? { [p]: 1 } : p);
  let cur = asMix(keys[0][1]);
  for (let i = 1; i < keys.length; i++) {
    const [tk, pk] = keys[i];
    const t0 = tk - lead;
    if (t < t0) break;
    const u = move(t, t0, tk, { antic: o.antic ?? 0.06, over: o.over ?? 0.08, settle: o.settle ?? 0.35, pIn: 1.7, pOut: 2.6 });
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

// ====================================================================== the mouth track
/** viseme rules (from No. 09's puppets): how a syllable chooses the mouth */
export const VISEME = { closeOnset: /^[mbp]/, closeDur: 0.055, fOnset: /^(f|v|ph)/, fDur: 0.06, gap: 0.11, blend: 0.055 };
/** mouth parameters per shape: open 0..1, width ×, round 0..1, smile, teeth */
export const MOUTH_P: Record<MouthShape, [number, number, number, number, number]> = {
  closed: [0, 1, 0, 0, 0],
  A: [1, 0.92, 0, 0, 0.8],
  E: [0.5, 1.12, 0, 0.3, 1],
  O: [0.72, 0.62, 1, 0, 0.4],
  F: [0.12, 1.02, 0, 0.1, 1],
  smile: [0.28, 1.12, 0, 1, 1],
};

interface MouthKey {
  t: number;
  m: MouthShape;
}
function vowelShape(v: string, after: string): MouthShape {
  if (/oo|ou|ow|oa|ew|ue|ui/.test(v)) return 'O';
  if (/ee|ea|ie|ei|ey|ay|ai/.test(v)) return 'E';
  if (v.startsWith('o')) return 'O';
  if (v === 'u') return /^(ll|sh)/.test(after) || !after.length ? 'O' : 'A';
  if (v === 'a') return /^(ll|w)/.test(after) ? 'O' : 'A';
  if (v === 'i') return /^gh/.test(after) ? 'A' : 'E';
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
export function mouthKeys(lines: SpokenLine[]): MouthKey[] {
  const keys: MouthKey[] = [];
  const words = lines.flatMap((l) => l.words).filter((w) => w.t1 > w.t0).sort((a, b) => a.t0 - b.t0);
  words.forEach((wd, i) => {
    const syl = syllables(wd.text);
    const d = (wd.t1 - wd.t0) / Math.max(1, syl.length);
    syl.forEach((s, k) => {
      const st = wd.t0 + k * d;
      let vt = st;
      if (VISEME.closeOnset.test(s.onset)) {
        keys.push({ t: st - 0.02, m: 'closed' });
        vt = st + Math.min(VISEME.closeDur, d * 0.35);
      } else if (VISEME.fOnset.test(s.onset)) {
        keys.push({ t: st - 0.02, m: 'F' });
        vt = st + Math.min(VISEME.fDur, d * 0.35);
      }
      const shape = vowelShape(s.v, s.after);
      keys.push({ t: vt, m: shape });
      if (d > 0.5) keys.push({ t: vt + d * 0.6, m: shape === 'A' ? 'O' : shape });
    });
    const next = words[i + 1];
    if (!next || next.t0 > wd.t1 + VISEME.gap) keys.push({ t: wd.t1, m: 'closed' });
  });
  keys.sort((a, b) => a.t - b.t);
  return keys;
}

// ====================================================================== blinks
export const BLINK = { every: 3.6, jitter: 1.8, dur: 0.15, double: 0.2 };
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export function autoBlink(t: number, seed: number) {
  const B = BLINK;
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

// ====================================================================== the person
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const vec = (a: V3 | THREE.Vector3Like) => (Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : new THREE.Vector3(a.x, a.y, a.z));
const sstep = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** a rotation from basis columns X, Y, Z */
const basisQ = (X: THREE.Vector3, Y: THREE.Vector3, Z: THREE.Vector3, out: THREE.Quaternion) => out.setFromRotationMatrix(_m.makeBasis(X, Y, Z));

interface ArmSolved {
  w: THREE.Vector3;
  fing: THREE.Vector3;
  palm: THREE.Vector3;
  pole: THREE.Vector3;
  curls: number[][];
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
  private P!: FigureParts;
  private keys: MouthKey[] = [];
  private seed: number;

  constructor(role: Role, o: { mode?: Mode; variant?: number; env?: THREE.Texture } = {}) {
    this.role = role;
    this.mode = o.mode ?? 'film';
    this.variant = o.variant ?? 0;
    this.seed = 3.7 + seedN++ * 1.91 + this.variant * 0.37;
    this.group.name = `al-person-${role}-${this.variant}`;
    this.P = buildFigure(role, this.variant, this.mode, o.env);
    this.group.add(this.P.root);
    this.height = RIG.crown * this.P.k;
    if (this.P.hat) this.P.head.add(this.P.hat);
    if (this.P.megaphone) this.P.hand.R.root.add(this.P.megaphone);
    if (this.P.propR) this.P.hand.R.root.add(this.P.propR);
    this.ready = Promise.resolve();
  }

  /** the figure's parts (joints, props) for advanced use; prefer the pose API */
  get parts() {
    return this.P;
  }

  /** add lines this figure sings or speaks (their words drive the mouth) */
  speak(lines: SpokenLine[] | SpokenLine) {
    const arr = Array.isArray(lines) ? lines : [lines];
    this.lines.push(...arr);
    this.keys = mouthKeys(this.lines);
  }
  private lines: SpokenLine[] = [];

  /** the mouth parameters the speak() track gives at t (null outside any word) */
  private mouthAt(t: number): [number, number, number, number, number] | null {
    const K = this.keys;
    if (!K.length || t < K[0].t - 0.001) return null;
    let lo = 0;
    let hi = K.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (K[mid].t <= t) lo = mid;
      else hi = mid - 1;
    }
    const k = K[lo];
    if (k.m === 'closed' && t > k.t + 0.3) return null;
    const prev = lo > 0 ? K[lo - 1].m : 'closed';
    const u = sstep(0, VISEME.blend, t - k.t);
    const a = MOUTH_P[prev];
    const b = MOUTH_P[k.m];
    return a.map((x, i) => x + (b[i] - x) * u) as [number, number, number, number, number];
  }

  /** pose everything for time t (pure) */
  update(tIn: number, pose: PersonPose = {}) {
    const P = this.P;
    const g = this.group;
    g.visible = pose.visible !== false;
    if (!g.visible) return;
    // undercranked newsreel motion: step the pose clock on whole film frames
    const t = pose.film ? Math.floor((pose.frameT ?? tIn) * FILM_FPS + 1e-6) / FILM_FPS + (tIn - (pose.frameT ?? tIn)) * 0 : tIn;
    if (pose.pos) g.position.set(pose.pos.x, pose.pos.y, pose.pos.z);
    g.rotation.set(0, pose.yaw ?? 0, 0);
    g.scale.setScalar(pose.scale ?? 1);
    const isCrooner = this.role === 'crooner';

    // ---- body
    const br = pose.breathe ?? 1;
    const breath = Math.sin((t + this.seed) * 2 * Math.PI * 0.24) * br;
    const sit = pose.sit ?? 0;
    P.hips.position.y = RIG.hips - sit * (RIG.hips - 0.5);
    P.hips.rotation.set(0, 0, (pose.sway ?? 0) * 0.4 + Math.sin((t + this.seed) * 0.7) * 0.008 * br);
    const lean = pose.lean ?? 0;
    P.spine.rotation.set(lean * 0.65 + breath * 0.004, (pose.twist ?? 0) * 0.4, (pose.sway ?? 0) * 0.35);
    P.chest.rotation.set(lean * 0.35 - breath * 0.01, (pose.twist ?? 0) * 0.6, (pose.sway ?? 0) * 0.25);
    P.chest.scale.set(1 + breath * 0.006, 1, 1 + breath * 0.012);
    // legs: sit and walk
    const wk = pose.walk;
    for (const s of ['L', 'R'] as const) {
      const ph = wk !== undefined ? Math.sin((wk + (s === 'L' ? 0 : 0.5)) * Math.PI) : 0;
      P.thigh[s].rotation.set(-sit * 1.5 - ph * 0.32, 0, (s === 'L' ? 1 : -1) * 0.02);
      P.shin[s].rotation.set(sit * 1.5 + Math.max(0, -Math.cos((wk ?? 0) * Math.PI + (s === 'L' ? 0 : Math.PI))) * (wk !== undefined ? 0.45 : 0), 0, 0);
    }

    // ---- head: look, nod, tilt, turn
    let yaw = pose.turn ?? 0;
    let pitch = pose.nod ?? 0;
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
    P.neck.rotation.set(pitch * 0.35, yaw * 0.35, (pose.tilt ?? 0) * 0.3);
    P.head.rotation.set(pitch * 0.65, yaw * 0.65, (pose.tilt ?? 0) * 0.7, 'YXZ');

    // ---- face
    const smile = pose.smile ?? (isCrooner ? 1 : 0.25);
    let mp = pose.mouth ? MOUTH_P[pose.mouth] : this.mouthAt(t);
    const talk = pose.talk ?? 1;
    const rest = MOUTH_P.closed;
    if (!mp) mp = rest;
    else if (!pose.mouth && talk < 1) mp = mp.map((x, i) => rest[i] + (x - rest[i]) * talk) as typeof mp;
    P.mouth.set(mp[0], mp[1], mp[2], Math.max(mp[3], smile), mp[4]);
    const open = pose.eyes ?? (P.eyesOpen ? 1 : 0);
    const blink = P.eyesOpen ? autoBlink(t, this.seed) : 0;
    const closure = Math.max(1 - open, blink);
    for (const lid of P.lids) lid.rotation.x = LID.open + (LID.closed - LID.open) * closure;
    const brow = pose.brow ?? (isCrooner ? 0.4 : 0);
    P.brows.forEach((b, i) => {
      b.position.y = RIG.eye[1] + 0.024 + brow * 0.006;
      b.rotation.z = (i === 0 ? 1 : -1) * brow * 0.08;
    });

    // ---- arms
    g.updateMatrixWorld(true);
    const mix: ArmMix = typeof pose.arms === 'string' ? { [pose.arms]: 1 } : (pose.arms ?? { rest: 1 });
    const solved = { L: this.blendArm('L', mix), R: this.blendArm('R', mix) };
    if (pose.hands?.L) solved.L.curls = HAND_SHAPES[pose.hands.L].map((c) => [...c]);
    if (pose.hands?.R) solved.R.curls = HAND_SHAPES[pose.hands.R].map((c) => [...c]);
    // the megaphone to his mouth (right hand), or turned round
    const megaOn = pose.megaOn !== false && !!P.megaphone;
    if (P.megaphone) P.megaphone.visible = megaOn;
    const mega = megaOn ? (pose.mega ?? 0) : 0;
    const megaRev = pose.megaRev ?? 0;
    if (P.megaphone && P.megaGrip) {
      // the hand frame the megaphone hangs from: it is parented to the right hand's grip
      this.placeMegaInHand();
      if (mega > 0) {
        const hf = this.handFrameForMega(megaRev);
        const k = sstep(0, 1, mega);
        solved.R.w.lerp(hf.w, k);
        solved.R.fing.lerp(hf.fing, k).normalize();
        solved.R.palm.lerp(hf.palm, k).normalize();
        solved.R.curls = solved.R.curls.map((c, i) => c.map((x, j) => x + (HAND_SHAPES.grip[i][j] - x) * k));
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
        solved.L.curls = solved.L.curls.map((c, i) => c.map((x, j) => x + (HAND_SHAPES.pinch[i][j] - x) * reach));
      }
    }
    // world IK targets
    const ik = pose.ik;
    if (ik) {
      for (const s of ['L', 'R'] as const) {
        const tgt = ik[s];
        const wgt = s === 'L' ? (ik.wL ?? 1) : (ik.wR ?? 1);
        if (!tgt || wgt <= 0) continue;
        const toChest = this.chestInv();
        solved[s].w.lerp(vec(tgt).applyMatrix4(toChest), wgt);
        const fg = s === 'L' ? ik.fingL : ik.fingR;
        const pm = s === 'L' ? ik.palmL : ik.palmR;
        if (fg) solved[s].fing.lerp(this.dirToChest(vec(fg)), wgt).normalize();
        if (pm) solved[s].palm.lerp(this.dirToChest(vec(pm)), wgt).normalize();
      }
    }
    // the wave's waggle
    const wv = mix.wave ?? 0;
    for (const s of ['L', 'R'] as const) {
      const a = this.solveArm(s, solved[s]);
      void a;
    }
    if (wv > 0.01) {
      const wag = Math.sin(t * Math.PI * 2 * 2.4) * 0.32 * Math.min(1, wv);
      P.hand.L.root.rotateZ(wag);
    }
    const wb = mix.waveBig ?? 0;
    if (wb > 0.01) P.hand.R.root.rotateZ(Math.sin(t * Math.PI * 2 * 1.8) * 0.45 * Math.min(1, wb));
  }

  // ---------------------------------------------------------------- arms
  private blendArm(s: Side, mix: ArmMix): ArmSolved {
    const out: ArmSolved = { w: new THREE.Vector3(), fing: new THREE.Vector3(), palm: new THREE.Vector3(), pole: new THREE.Vector3(), curls: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], shrug: 0 };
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
      HAND_SHAPES[def.hand].forEach((c, i) => c.forEach((x, j) => (out.curls[i][j] += x * w)));
    }
    if (tot <= 0) return this.blendArm(s, { rest: 1 });
    out.w.multiplyScalar(1 / tot);
    out.fing.normalize();
    out.palm.normalize();
    out.pole.normalize();
    out.shrug /= tot;
    out.curls = out.curls.map((c) => c.map((x) => x / tot));
    return out;
  }

  /** two-bone IK in chest space, then the hand's orientation and finger curls */
  private solveArm(s: Side, a: ArmSolved) {
    const P = this.P;
    const sh = P.shoulder[s];
    const S = sh.position.clone();
    S.y += a.shrug;
    sh.position.y = RIG.shoulder[1] + a.shrug;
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
    const n = new THREE.Vector3().crossVectors(dU, dF);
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
    P.hand[s].root.quaternion.copy(qF.clone().invert().multiply(qH));
    // fingers
    P.hand[s].fingers.forEach((f, i) => {
      const c = a.curls[i];
      if (i < 4) {
        f.base.rotation.set(-c[0], 0, 0);
        f.mid.rotation.set(-c[1], 0, 0);
      } else {
        const sx = s === 'L' ? 1 : -1;
        f.base.rotation.set(0.35 - c[0] * 0.5, -sx * c[0] * 0.6, sx * (0.62 - c[0] * 0.4));
        f.mid.rotation.set(-c[1], 0, 0);
      }
    });
    return { E, W };
  }

  /** world → chest-space matrix (after updateMatrixWorld) */
  private chestInv() {
    return new THREE.Matrix4().copy(this.P.chest.matrixWorld).invert();
  }
  /** a world direction in chest space */
  private dirToChest(d: THREE.Vector3) {
    const q = this.P.chest.getWorldQuaternion(new THREE.Quaternion()).invert();
    return d.clone().applyQuaternion(q).normalize();
  }

  // ---------------------------------------------------------------- the megaphone
  /** the megaphone hangs in the right hand: its handle at the grip, its axis along the thumb, the cone on the palm side */
  private placeMegaInHand() {
    const P = this.P;
    const M = P.megaphone!;
    // hand-local basis of the megaphone (right hand): Z_m = −X_h, Y_m = +Z_h, X_m = −Y_h
    const Xm = new THREE.Vector3(0, -1, 0);
    const Ym = new THREE.Vector3(0, 0, 1);
    const Zm = new THREE.Vector3(-1, 0, 0);
    basisQ(Xm, Ym, Zm, M.quaternion);
    const G = new THREE.Vector3(-HAND_PTS.grip[0], HAND_PTS.grip[1], HAND_PTS.grip[2]);
    M.position.copy(G).sub(P.megaGrip!.clone().applyQuaternion(M.quaternion));
  }
  /** the right hand's chest-space wrist and directions that put the megaphone at his mouth (rev 1 = turned round) */
  private handFrameForMega(rev: number) {
    const P = this.P;
    // the megaphone's frame in head space
    const A = MEGA_AT_MOUTH;
    const mouth = new THREE.Vector3(...RIG.mouth);
    const qm = new THREE.Quaternion().setFromEuler(new THREE.Euler(A.droop, A.swing, 0, 'YXZ'));
    const ax = new THREE.Vector3(0, 0, 1).applyQuaternion(qm);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qm);
    const L = 0.364;
    // forward: the mouthpiece at the lips; reversed: the bell rim at the lips, the axis pointing back at him
    const flip = rev > 0.5;
    const origin = flip ? mouth.clone().addScaledVector(ax, L + A.ahead + 0.01) : mouth.clone().addScaledVector(ax, A.ahead);
    const Zm = flip ? ax.clone().negate() : ax.clone();
    const Ym = up.clone();
    const Xm = new THREE.Vector3().crossVectors(Ym, Zm);
    // head space → world
    P.head.updateMatrixWorld(true);
    const hq = P.head.getWorldQuaternion(new THREE.Quaternion());
    const oW = P.head.localToWorld(origin.clone());
    const XmW = Xm.applyQuaternion(hq);
    const YmW = Ym.applyQuaternion(hq);
    const ZmW = Zm.applyQuaternion(hq);
    // the hand from the megaphone (right hand): X_h = −Z_m, Y_h = −X_m, Z_h = Y_m
    const Xh = ZmW.clone().negate();
    const Yh = XmW.clone().negate();
    const Zh = YmW.clone();
    const gripW = oW.clone().addScaledVector(XmW, P.megaGrip!.x).addScaledVector(YmW, P.megaGrip!.y).addScaledVector(ZmW, P.megaGrip!.z);
    const G = new THREE.Vector3(-HAND_PTS.grip[0], HAND_PTS.grip[1], HAND_PTS.grip[2]);
    const wristW = gripW.clone().addScaledVector(Xh, -G.x).addScaledVector(Yh, -G.y).addScaledVector(Zh, -G.z);
    const toChest = this.chestInv();
    return { w: wristW.applyMatrix4(toChest), fing: this.dirToChest(Yh.clone().negate()), palm: this.dirToChest(Zh) };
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
    const k = this.P.k * this.group.scale.x;
    return vec(at)
      .addScaledVector(X, -sx * hp[0] * k)
      .addScaledVector(Y, -hp[1] * k)
      .addScaledVector(Z, -hp[2] * k);
  }

  /** a named point in world space (as of the last update) */
  anchor(name: 'head' | 'mouth' | 'eyes' | 'chest' | 'top' | 'handL' | 'handR' | 'tipL' | 'tipR' | 'feet' | 'hat' | 'bell' | 'lyric', out = new THREE.Vector3()) {
    const P = this.P;
    this.group.updateMatrixWorld(true);
    switch (name) {
      case 'head':
        return P.head.localToWorld(out.set(0, 0.09, 0.03));
      case 'mouth':
        return P.head.localToWorld(out.set(...RIG.mouth));
      case 'eyes':
        return P.head.localToWorld(out.set(0, RIG.eye[1], RIG.eye[2]));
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
        return P.hand[s].root.localToWorld(out.set(s === 'L' ? hp[0] : -hp[0], hp[1], hp[2]));
      }
      case 'tipL':
      case 'tipR': {
        const s = name === 'tipL' ? 'L' : 'R';
        return P.hand[s].fingers[0].tip.getWorldPosition(out);
      }
      case 'feet':
        return this.group.getWorldPosition(out);
      case 'hat':
        return P.hat ? P.hat.getWorldPosition(out) : P.head.localToWorld(out.set(...RIG.hatSeat));
      case 'bell':
        return P.megaphone ? P.megaphone.localToWorld(out.set(0, 0, 0.36)) : P.hand.R.root.getWorldPosition(out);
      case 'lyric':
        return P.head.localToWorld(out.set(0, 0.06, 0.2));
    }
  }

  /** the hands' collision spheres (world) for kit/contact.ts probes */
  spheres() {
    const out: { c: THREE.Vector3; r: number; name: string }[] = [];
    const k = this.P.k * this.group.scale.x;
    for (const s of ['L', 'R'] as const) {
      const h = this.P.hand[s];
      out.push({ c: h.root.localToWorld(new THREE.Vector3(0, -0.045, 0)), r: 0.03 * k, name: `palm${s}` });
      h.fingers.forEach((f, i) => out.push({ c: f.tip.getWorldPosition(new THREE.Vector3()), r: 0.007 * k, name: `${['index', 'middle', 'ring', 'little', 'thumb'][i]}${s}` }));
    }
    return out;
  }
}

// ====================================================================== the quartet
/** the quartet's pop: how far below they duck (m), the spring of the rise */
export const POP = { depth: 0.75, freq: 5.5, zeta: 0.42, duck: 0.16 };
/** the "no, no" head tilt: angle (rad), how long each tilt takes, the stagger man to man (s) */
export const NO_NO = { angle: 0.32, dur: 0.34, stagger: 0.03 };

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

  /** a springy pop up at each tUp and a quick duck at each tDown: 0..1 (pure) */
  popAt(t: number, spans: [number, number][]) {
    let v = 0;
    for (const [a, b] of spans) {
      if (t < a) continue;
      const up = t - a;
      const w = POP.freq * 2 * Math.PI;
      const zd = POP.zeta;
      const wd = w * Math.sqrt(1 - zd * zd);
      let rise = 1 - Math.exp(-zd * w * up) * (Math.cos(wd * up) + (zd / Math.sqrt(1 - zd * zd)) * Math.sin(wd * up));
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
