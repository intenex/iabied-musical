import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic, easeOutBack, hit, clamp01, noise1 } from '../../../kit/anim.ts';
import { kickAt, kickDip, kickEnv } from './kick.ts';
import { HcOffice, OFFICE, gradeOffice, drawSlate, DAME_POSES } from '../../../heroes/hc-office.ts';
import { PaperPuppet, REST_ARM } from '../../../heroes/hc-puppet.ts';
import { follow, minJerk, hold } from '../../../kit/motion.ts';
import { lineTalk, jawAt, accentAt, phraseAt, askAt, type Talk } from './speech.ts';
import { dameAct } from './dame-act.ts';
import { HcStamp, InkPrint, slam, inkMotion } from '../../../heroes/hc-stamp.ts';
import { Silhouette, type Sitter } from '../../../heroes/hc-silhouette.ts';
import { Theatre } from '../../../heroes/hc-theatre.ts';
import { letterReady } from '../../../heroes/hc-letter.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { CODA, SHARED } from '../copy.ts';
import { HC } from '../palette.ts';
import { codaTimes, type CodaTimes, CODA_LINES } from './coda-time.ts';
import { psCard, vignette, specSheet } from './coda-art.ts';
import { PaperCard, faceToward } from './coda-paper.ts';
import { CodaLight, LEAF_OPEN } from './coda-light.ts';
import { Lattice } from './coda-lattice.ts';
import { StoryBook, riffle } from './coda-book.ts';
import { Locket, PaperHand, Pencil, PencilNote } from './coda-props.ts';
import { Burn } from './coda-burn.ts';
import { slamShutter } from './slam-shutter.ts';

/** A/B, 9:16: the young man's question sits this high (fraction of the frame): on the desk's dark front above the drawer
 *  handles (round 3, sweep 8's 9:16 note: at 0.86 "But would" and "death?" ran across the two handles, 148-150) */
const AB_LYRIC_P = 0.78;
/**
 * CODA · 146.9–184.0 · "A meaningful death?" (builder E). Storyboard: docs/storyboard-07.md (CODA).
 * Book: Ch. 5's last section ("Would it all at least be a meaningful death…? No."). Sober: one
 * candle (the lamp is off); the joke is never at the dead; a machine COULD feel, "if someone built
 * that in", but no one knows how.
 *
 * Shots (chosen by frame time, keyed to the sung words in coda-time.ts):
 *   A  → "To"-B_LEAD        the candle, then the young man's paper standee slides a small
 *                           HANDWRITTEN card across the blotter: P.S. Would it at least be meaningful?
 *                                                "But would it at least be a meaningful death?"
 *   B  → "Will"-C_LEAD      from behind his card: the MACHINE door opens a crack ("replaced"); a blade
 *                           of cold blue light; through the gap, the grown lattice, busy
 *                                                "To be replaced by something smarter?"
 *   C  → "Will"³-D_LEAD     his paper hand holds engraved cards up into the blue light, one per word:
 *                           LAUGHTER ("laugh"), WONDER ("gasp"); the light goes straight through
 *                                                        "Will it laugh at a joke? Will it gasp at the stars?"
 *   D  → "It"-E_LEAD        LOVE ("love"); then a locket on its chain ("loved") opens on two
 *                           profiles ("ones" → "yours"); nothing changes
 *                                                "Will it love a single soul the way you loved the ones who're yours?"
 *   E  → "It"²-F_LEAD       the patent specification APPARATUS FOR WONDER, LAUGHTER & LOVE, its
 *                           drawing blank; the camera finds the empty Fig. 1 ("no one knows how");
 *                           a pencil writes "(so far)" on "So far"
 *                                                "It could, if someone built that in. But no one knows how. So far."
 *   F  → "It"³-G_LEAD       THE STORY OF US riffles back through the film and our history to
 *                           Chapter One ("story"), and closes   "It won't carry on our story."
 *   G  → "So"-H_LEAD        up to the wall: the silhouette portraits fade one by one
 *                                                "It won't know what we were."
 *   H  → "NO"-I_LEAD        the desk, the young man by his card in the candlelight; the debunker's
 *                           shadow returns on the wall, still; the stamp rises out of frame
 *                                                "So. A meaningful death?"
 *   I  → BURN               "NO!": the biggest stamp of the night, NO, on his card
 *   J  → end                on the button chord the desk ignites in blue from one corner and burns
 *                           to black; the end card (SHARED.endCard). No credits in the film.
 * Words: copy.ts CODA (+ SHARED.endCard). Word times: coda-time.ts. Edit map: ../EDIT.md (FINAL + CODA).
 */

// ---------------------------------------------------------------- tweakables
/** shot starts: this long before their word (s) */
const B_LEAD = 0.3;
const C_LEAD = 0.3;
const D_LEAD = 0.3;
const E_LEAD = 0.3;
const F_LEAD = 0.3;
const G_LEAD = 0.55;
const H_LEAD = 0.45;
const I_LEAD = 0.45;
/** the burn catches this long after "NO!" lands and sweeps the frame in BURN_DUR s. Round 4: 0.73 puts it ON the take's
 *  button chord (182.39 in the audio; "NO!" is sung 181.66-182.27), so the stamped card holds 22 frames with only the
 *  candle moving; it was 0.35, a bolt across the card ten frames after the stamp and before the chord
 *  (`?nohold=0` shows that) */
const BURN_LAG_WAS = 0.35;
const BURN_LAG_CHORD = 0.73;
const NO_HOLDS = typeof location === 'undefined' || new URLSearchParams(location.search).get('nohold') !== '0';
const BURN_LAG = NO_HOLDS ? BURN_LAG_CHORD : BURN_LAG_WAS;
const BURN_DUR = 0.6;
/** the corner it catches (uv, y up) */
const BURN_ORIGIN = { x: 0.04, y: 0.06 };
/** the last sparks drift up and go out over this long after the burn */
const EMBER_FADE = 0.9;
/** J: a short shutter keeps the racing flame line crisp */
const BURN_SHUTTER = 0.2;
/** the end card fades up this long after the burn starts */
const CARD_LAG = 0.3;
/** the end card fades up over this long (the take ends at 184.0) */
const CARD_FADE = 0.4;
/** I: the stamp lifts away this fast so the NO reads before the burn (s on the paper, s to lift) */
const NO_HOLD = 0.08;
const NO_LIFT = 0.16;
/** the camera's dip on the NO and on the book's close (m at its bottom, kick.ts; the camera pass, 2026-10-26: were
 *  shakes at full on the impact's frame, the probe's kink at 181.7) */
const NO_DIP = 0.0045;
const CLOSE_DIP = 0.001;
/** A: the card arrives on "meaningful"; the standee slides this far (m) */
const SLIDE = 0.2;
/** A: the card rides this far ahead of his origin (against his foot block's front), then skids on CARD_SKID */
const CARD_AHEAD = 0.08;
const CARD_SKID = 0.012;
/** B: the door opens a crack from "replaced" over this long; how far (builder A's doorOpen: 0.35 ≈ 35°) */
const AJAR_DUR = 1.4;
const AJAR = 0.65;
/** C/D: a card rises into the light this long before its word, and is swapped over SWAP s */
const RISE_LEAD = 0.35;
/** H, 16:9: where the shot looks first (x from the door's left): far enough right that it doesn't open on the marquee cut to PROOFS */
const H_START_X = 0.44;
/** H, 16:9: the crane ends this long after "death" (s) */
const H_CRANE_TAIL = 0.85;
const SWAP = 0.45;
/** D: the push in for the locket runs this long either side of "loved" (s; 0.5 was a hurried 27 px a frame) */
const LOCKET_PUSH_T = 0.8;
/** C, D, 16:9: the aim's height from the card's (m): the card sits above the read-along, not behind it */
const HOLD_AIM_L = -0.009;
/** C, D: how far in front of the card before it each held card comes up (m) */
const HELD_STEP = 0.004;
/** E: the camera's move down to the foot of the sheet runs from E_FOOT[0] before "So" to E_FOOT[1] after (s) */
const E_FOOT = [0.7, 1.4] as const;
/** E, 16:9: how far down the sheet the camera ends (fraction of its length from the middle; 0.4 the foot in 9:16), and where the
 *  read-along sits, in the blank figure */
const E_FOOT_L = 0.2;
/** E, 16:9: where it opens on the sheet: the title high, the blank figure where the read-along sits */
const E_TITLE_L = -0.1;
const E_LYRIC = 0.47;
/** E, 9:16 (sweep 9): the tall frame holds the whole sheet, so the camera only drifts (the aim, as a fraction of the sheet's
 *  length from its middle, from..to over the shot, one eased move; height over the sheet, m) and the read-along sits in the
 *  blank Fig. 1 for the whole line, as in 16:9. (It started above the sheet on the carpet and jumped mid-line to the
 *  sheet's foot, inside a cream oval that spilled onto the dark desk.) */
const E_DRIFT_P = { from: -0.045, to: 0.02, h: 0.43, hEnd: 0.415 };
const E_LYRIC_P = 0.535;
/** E: the pencil writes "(so far)" from "So" over WRITE_DUR s */
const WRITE_DUR = 1.0;
/** E: where the pencil note sits on the specification (face-local m: under the end of 'not yet known') */
const NOTE_AT = { x: 0.05, y: -0.137 };
/** F: the riffle runs from "It" to "story"'s end (the last leaf, Chapter One, lands on it); the cover closes over
 *  CLOSE_DUR s after it. Each leaf takes RIFFLE_DUR s to go over, so several are in the air at once as a soft fan.
 *  (Round 3, the photosensitivity fix with coda-book.ts LEAF_TRANSLUCENCY and LEAF_SOFT: 0.36 s leaves flicked over
 *  one at a time, ~7 a second, and the page strobed; the slow last leaf is gone, it bared and dimmed the page again.) */
const RIFFLE_DUR = 0.9;
const CLOSE_DUR = 0.5;
/** G: the portraits fade one by one on these words (each over FADE_DUR s) */
const FADE_DUR = 0.7;
/** G: then its frame fades from the wall over this long */
const FRAME_FADE = 0.8;
/** H: the dame's limelit shadow comes up from "So" over this long */
const DAME_UP = 0.5;
/** H: the proscenium's brightness once her limelight is up (hc-theatre face): the header legible, below the door's blue */
const THEATRE_FACE_H = 0.5;
/** I: the stamp's scale (the biggest of the night) */
const NO_SCALE = 1.4;
/** I: the NO print on his card (m), the die's size at NO_SCALE */
const NO_PRINT = { w: 0.078, h: 0.056 };

// ---- places: every one relative to builder A's OFFICE layout (hc-office.ts; y = 0 is the desk top)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rel = (b: THREE.Vector3Like, x: number, y: number, z: number) => V(b.x + x, b.y + y, b.z + z);
const BLOT = OFFICE.slots.blotter;
/** the top of the blotter (things lying on it sit here) */
const BLOT_Y = OFFICE.slots.card.y;
/** the door's left (hinge) edge on the back wall */
const DOOR_L = OFFICE.door.x - OFFICE.door.w / 2;
/** the props the quiet coda doesn't have: the lamp is out (the candle stands where it stood) */
const HIDE = { lamp: false, tube: false, tray: false, rack: false, inkwell: false, pigeonholes: false };
/** the candle: where the lamp stood */
const CANDLE = rel(OFFICE.slots.lamp, 0.03, 0, 0.03);
/** A: he starts this far right of where he used to (m), so his head and body never cross the candle's flame on screen
 *  while he waits and slides (review r2: the flame came out of his neck, 147.0-148.1) */
const YOUTH_CLEAR = 0.1;
/** the young man's standee: where he starts and his card's rest (he slides SLIDE toward it) */
const YOUTH = rel(BLOT, -0.25 + YOUTH_CLEAR, BLOT_Y, 0.13);
/** where his card comes to rest (derived from his slide) */
const CARD_REST = rel(YOUTH, SLIDE + CARD_AHEAD + CARD_SKID, 0, -0.024);
const CARD_YAW = 0.16;
/** the standee turns his face plane this much toward the camera (rad) */
const YOUTH_YAW = 0.12;
/**
 * A/H: the young man is a jointed paper puppet (heroes/hc-puppet.ts) and he says his line: the jaw on
 * each syllable, the head dipping into "least" and "meaningful" and lifting on the question, his card
 * rocking in its slot as he is pushed along and stopped (rad per m of lag, its spring, the largest lean);
 * on "meaningful death?" his forearm opens toward the card (shoulder, elbow, rad); in H he looks up at
 * her shadow as she answers (head, rad)
 */
const YOUTH_ACT = { jaw: 0.95, dip: 0.07, breath: 0.03, ask: 0.09, slideGain: 0.7, slideFreq: 1.5, slideZeta: 0.4, slideMax: 0.09, open: { shoulder: 0.32, elbow: 0.4 }, lookUp: 0.13 };
/** A: the two-shot he speaks in: him whole (head and all) and his card, after the candle (world offsets from YOUTH; l / p) */
const A_TWO = {
  l: { pos: V(0.2, 0.27, 0.54), tgt: V(0.235, 0.09, -0.01), fov: 30 },
  p: { pos: V(0.24, 0.33, 0.66), tgt: V(0.25, 0.1, -0.01), fov: 46 },
};
/** A, round 4 (`?youthlight=0` shows the before): the young man read as a dark strip on the dark door, and in 9:16 the
 *  candle that lights the shot left the frame as the camera pushed in.
 *  - `wash`: the candle's warm wash on the door's lower panels behind him (the light rig's wall wash, 0..1), aimed
 *    `washAim` (x from the door's hinge edge for 16:9 / 9:16, y; m: the wood behind him in each frame), so his black
 *    paper stands against lit wood;
 *  - `fill`: the lit blotter's bounce on his front (a shadowless warm spot from `from`, an offset from where he
 *    stands, `cone` rad wide), so the bronzing on his paper (hair, collar, buttons, cuffs, creases) catches the candle;
 *  - `two`: 9:16's two-shot from further right and a little wider, looking left: the candle inside the left third,
 *    him in the middle, his card whole on the right */
const A_SEP = {
  wash: 0.75,
  washAim: { l: 0.6, p: 0.3, y: -0.12 },
  fill: 0.65,
  from: V(-0.3, -0.02, 0.36),
  cone: 0.42,
  two: { pos: V(0.39, 0.33, 0.68), tgt: V(0.194, 0.1, -0.02), fov: 46 },
};
const A_LIT = typeof location === 'undefined' || new URLSearchParams(location.search).get('youthlight') !== '0';
/** A, round 9 (`?candlelit=0` shows the before; the critic's AAA 2): he still read as a dark profile on the dark door
 *  until the push. The candle beside him now finds him from the shot's first frame: a soft warm key from the flame's
 *  side, `from` (an offset from the flame toward the lens, so it reaches the face of his card, not only its edge), aimed
 *  `at` (an offset from where he stands: chest height), `cone` rad wide, shadowless, scaled by the candle like the bounce.
 *  It draws a warm rim down his back and head (the side toward the flame), warms his paper and lifts the gilt; his
 *  profile stays a silhouette, as the film's puppets are (tried 0.9, 1.8, 3.5: `r9/p/ck-*.jpg`, `ck9-*.jpg`).
 *  Nothing moves with it: it follows the flame and him, both pure in film time. */
const A_CANDLE = {
  key: 3.5,
  from: V(0.0, 0.0, 0.12),
  at: V(0, 0.12, 0),
  cone: 0.38,
};
const A_CANDLE_ON = A_LIT && (typeof location === 'undefined' || new URLSearchParams(location.search).get('candlelit') !== '0');
/** I/J: the NO, from in front of him: the young man whole on his block (head to shoes), his card at his feet, the stamp
 *  coming down beside him (offsets from CARD_REST; l / p; sweep 7: it was close above the card and cut him at the knees);
 *  focus sits between him and the card */
const I_CAM = {
  l: { pos: V(0.035, 0.175, 0.47), tgt: V(-0.04, 0.1, 0.0), fov: 36 },
  p: { pos: V(0.0, 0.2, 0.5), tgt: V(-0.035, 0.085, 0.0), fov: 50 },
};
const I_FOCUS = V(-0.045, 0.04, 0.01);
/** B, 9:16: the card shot looks this far right of the card (m), so the young man's block and hand stay out of frame */
const B_SIDE_P = 0.035;
/** B, 16:9: low in front of his card, looking up the desk to the MACHINE door: him whole on his block beside the card,
 *  the door beyond, so the crack opens and its blade falls across the card in one frame (offsets from CARD_REST; sweep 7:
 *  it looked down on the card and cut him at the chest at the frame's top). `creep`: how far it eases in (m); `beam`: the volumetric sheet's
 *  strength in this view (it looks along the sheet, which stacks into a glare at full); `crack`: the crack's light where it
 *  falls (it looks toward the gap, so the desk's sheen catches it; at full the opening door blew the blotter out) */
const B_LOW = { pos: V(0.07, 0.17, 0.62), tgt: V(-0.03, 0.09, -0.5), fov: 38, creep: 0.03, beam: 0.45, crack: 0.3 };
/** where the held cards sit in the blue light (world) */
const HOLD = rel(BLOT, -0.08, 0.19, -0.16);
/** the paper hand's height (m; most of it is the sleeve running down out of frame) */
const HAND_H = 0.085;
/** D: the locket's chain hangs from this high above HOLD (m), and the camera pushes in this much for it */
const LOCKET_TOP = 0.088;
/** D (9:16): "Will it love a single soul the way / you loved the ones who're yours?" sits in the low band. At the top
 *  (0.14, C's place) the locket's chain hung down through both rows, between "the" and "ones" (round 8, the critic's
 *  defect 7). The line is sung inside D from first word to last, so the place changes with the shot. `?locketline=0` */
const D_LYRIC_P = 0.84;
const D_LYRIC_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('locketline') !== '0';
const LOCKET_PUSH = 0.38;
/** the specification and the book on the blotter */
const SPEC_AT = rel(BLOT, 0.0, BLOT_Y, -0.02);
const SPEC_YAW = -0.06;
const BOOK_AT = rel(BLOT, -0.11, BLOT_Y, -0.02);
const BOOK_YAW = 0.05;
/** the wall portraits: kind, x (from the door's left edge), y (above the desk top), frame height, frame */
const WALL: { kind: Sitter; x: number; y: number; h: number; frame: 'gilt' | 'ebony'; hat?: boolean }[] = [
  { kind: 'man', x: -1.17, y: 0.86, h: 0.27, frame: 'gilt', hat: true },
  { kind: 'woman', x: -0.81, y: 0.98, h: 0.3, frame: 'ebony' },
  { kind: 'child', x: -0.49, y: 0.84, h: 0.22, frame: 'gilt' },
  { kind: 'youth', x: -0.97, y: 0.5, h: 0.24, frame: 'ebony' },
  { kind: 'woman', x: -0.61, y: 0.5, h: 0.25, frame: 'gilt' },
  { kind: 'man', x: -0.25, y: 0.56, h: 0.26, frame: 'ebony' },
];
/** the wall wash on the portraits (G), motivated by the candle, and where it aims (x from the door's left edge, y).
 *  Sweep 7 (critic-i #7): it was 0.9 aimed at -0.7, the wall's left third pure black; the damask now reads to the
 *  frame's left edge */
const WALL_WASH = 1.25;
const WALL_AIM = { x: -0.92, y: 0.74 };
/** G: the camera on the portrait wall (x from the door's left edge, y, z), a slow drift in as they fade; [16:9, 9:16].
 *  Sweep 7 (critic-i #7): 16:9 was at y 0.62, looking up, and the theatre's defocused header sat as a hot block cut
 *  by the frame's foot under the lyric; from 0.76 it is below the frame */
const G_CAM = { pos: [new THREE.Vector3(-0.41, 0.76, 0.55), new THREE.Vector3(-0.85, 0.8, 0.9)], drift: new THREE.Vector3(-0.02, 0.0, -0.08), fov: [38, 46] };
/** G (9:16), round 8 (the critic's smaller row): the camera stands this much further left (m), so the theatre's red
 *  corner no longer pokes into the frame's bottom right under "were." (173-177.7). `?g9left=0` */
const G_LEFT_P = -0.1;
const G_LEFT_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('g9left') !== '0';
/** the faded portraits' blank cream, darkened for the candlelit room (and the limelight in H) */
const PORTRAIT_CARD = 0.55;
/** the gilt frames' environment reflection in the candlelit room */
const PORTRAIT_ENV = 0.06;
/** the dame's shadow on the wall (builder A's DameState x) */
const DAME_X = DOOR_L - 0.45;
/**
 * the lattice behind the door: its centre offset from the door's centre, and its size. It fills the
 * wedge of the machine's room you can see past the open leaf (right of the leaf, behind the gap), and
 * stays in front of builder A's backdrop plane (0.9 m behind the wall), which would cut it
 */
const LATTICE_OFF = V(0.2, 0.2, -0.5);
const LATTICE_SIZE = V(2.2, 2.2, 0.72);
/** the lattice's light (× its default) */
const LATTICE_GLOW = 2.4;
/** B: the card shot (the blade of blue falls across it on "replaced") cuts into the machine's room this long
 *  before "something" (the polish pass: it was a 1.7 s swing up into the doorway that whipped at ~180 px a
 *  frame); inside, the camera pushes in B_PUSH m toward the gap */
const B_CUT_LEAD = 0.06;
const B_PUSH = 0.25;
/** B: the crack shot ends this far in front of the gap (m), at this height (world y) */
const CRACK_CAM_D = 1.45;
const CRACK_EYE = 0.4;
/** the crack's blue (intensity multiplier) */
const CRACK = 1.0;
/** the flat blue of builder A's room behind the door: kept low so the lattice glows against the dark */
const BEHIND_GLOW = 0.05;
/** B: darker still while we look into the room, so the lattice glows against black */
const BEHIND_GLOW_B = 0.03;
/** E: the candle's strength and the room's fill over the specification (keeps the near side from burning out) */
const CANDLE_E = 0.35;
const FILL_E = 1.35;
/** I: the NO print's tilt on the card (rad) */
const NO_TILT = -0.1;
/** I: the crack's light is held down so the vermilion NO reads in the candle's warm light */
const CRACK_I = 0;
/** I: the door's blue spill on the desk is held down too: the NO prints in the candle's warm light, true vermilion */
const DOOR_I = 0.12;
/** H: the crane's last aim rises this much (m, 16:9) so her plumes stay inside the frame's top */
const H_RAISE = 0.06;
/** H: the crack's light on the desk in the wide (keeps its blade from flaring the foreground) */
const CRACK_H = 0.35;
/** C/D: the blade on the desk under the held cards (their glow is their own: trans) */
const CRACK_CD = 0.45;
/** grade: the coda's base (on top of builder A's office grade) */
const GRADE = { exposure: 1.05, vignette: 0.55, saturation: 0.95, contrast: 1.08 };

// ---------------------------------------------------------------- state
type Shot = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
const ORDER: Shot[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
interface World {
  office: HcOffice;
  light: CodaLight;
  lattice: Lattice;
  theatre: Theatre;
  youth: PaperPuppet;
  /** his line, and hers in H (speech.ts) */
  youthTalk: Talk;
  dameTalk: Talk;
  card: PaperCard;
  print: InkPrint;
  stamp: HcStamp;
  held: Record<'laugh' | 'stars' | 'hands', PaperCard>;
  grip: PaperHand;
  pinch: PaperHand;
  locket: Locket;
  spec: PaperCard;
  note: PencilNote;
  pencil: Pencil;
  book: StoryBook;
  wall: Silhouette[];
  /** each portrait's frame and card materials (they fade after its silhouette) */
  frames: THREE.Material[][];
  burn: Burn;
  /** A: the blotter's bounce on the young man (A_SEP.fill) */
  bounce: THREE.SpotLight;
  /** A: the candle's warm key on the young man (A_CANDLE) */
  candleKey: THREE.SpotLight;
}
let W: World;
let T: CodaTimes;

function starts(): Record<Shot, number> {
  const burn = T.NO + BURN_LAG;
  return {
    A: T.t0,
    B: T.to - B_LEAD,
    C: T.will - C_LEAD,
    D: T.will3 - D_LEAD,
    E: T.it - E_LEAD,
    F: T.it2 - F_LEAD,
    G: T.it3 - G_LEAD,
    H: T.so2 - H_LEAD,
    I: T.NO - I_LEAD,
    J: burn,
  };
}
function shotAt(t: number): Shot {
  const s = starts();
  let r: Shot = 'A';
  for (const k of ORDER) if (t >= s[k]) r = k;
  return r;
}
const shotStart = (s: Shot) => starts()[s];
const shotEnd = (s: Shot) => {
  const i = ORDER.indexOf(s);
  return i < ORDER.length - 1 ? starts()[ORDER[i + 1]] : T.t1;
};
const burnAt = () => T.NO + BURN_LAG;

// ---------------------------------------------------------------- choreography (pure functions of t)
/** A: the standee slides in pushing the card; it stops on "meaningful" */
function slideK(t: number) {
  return easeInOutCubic(seg(t, T.but - 0.15, T.meaningful + 0.1));
}
function youthPos(t: number) {
  return YOUTH.clone().add(V(SLIDE * slideK(t), 0, -0.02 * slideK(t)));
}
function cardPos(t: number) {
  // pushed along in front of his foot block; when he stops it skids on a little and rests
  const skid = CARD_SKID * smooth(seg(t, T.meaningful - 0.05, T.meaningful + 0.45));
  return youthPos(t).add(V(CARD_AHEAD + skid, 0, -0.004));
}
/** the young man's performance (pure in t): his line, the slide's lean, the open hand, looking up at her in H */
function youthPose(t: number) {
  const A = YOUTH_ACT;
  const talk = W.youthTalk;
  const x = (s: number) => youthPos(s).x;
  const lag = follow(t, x, { freq: A.slideFreq, zeta: A.slideZeta, window: 2.2, hz: 240 }) - x(t);
  const lean = Math.max(-A.slideMax, Math.min(A.slideMax, -A.slideGain * lag));
  const open = hold(t, T.meaningful - 0.3, T.meaningful + 0.25, T.deathEnd + 0.35, T.deathEnd + 1.0);
  const openLag = follow(t, (s) => hold(s, T.meaningful - 0.3, T.meaningful + 0.25, T.deathEnd + 0.35, T.deathEnd + 1.0), { freq: 2.0, zeta: 0.45, window: 1.4, hz: 240 });
  const look = minJerk(seg(t, T.so2 - 0.25, T.so2 + 0.45));
  const head = -A.dip * accentAt(t, talk) + A.breath * phraseAt(t, talk) + A.ask * askAt(t, talk) + A.lookUp * look;
  return {
    lean,
    head,
    jaw: A.jaw * jawAt(t, talk),
    shoulder: REST_ARM.shoulder + A.open.shoulder * open,
    elbow: REST_ARM.elbow + A.open.elbow * openLag,
  };
}

/** which held card is up, and how far up (0 down .. 1 held in the light) */
const HELD: { key: 'laugh' | 'stars' | 'hands' | 'locket'; at: (T: CodaTimes) => number }[] = [
  { key: 'laugh', at: (T) => T.laugh },
  { key: 'stars', at: (T) => T.gasp },
  { key: 'hands', at: (T) => T.love },
  { key: 'locket', at: (T) => T.loved },
];
function heldUp(t: number, i: number) {
  const a = HELD[i].at(T) - RISE_LEAD;
  const next = HELD[i + 1]?.at(T);
  const up = smooth(seg(t, a, a + SWAP));
  const down = next !== undefined ? smooth(seg(t, next - RISE_LEAD - 0.05, next - RISE_LEAD + SWAP * 0.8)) : 0;
  return up * (1 - down);
}
/** the door's opening (builder A's doorOpen, 0..1) */
function ajar(t: number) {
  return AJAR * smooth(seg(t, T.replaced - 0.05, T.replaced + AJAR_DUR));
}
/** the leaf's rotation for that opening (as hc-office.ts computes it) */
const swingOf = (open: number) => open * LEAF_OPEN;

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
  roll?: number;
}
function camFor(ctx: SectionCtx, s: Shot, t: number, frameT = t): Cam {
  const P = ctx.cin.portrait;
  const a = shotStart(s);
  const b = shotEnd(s);
  const u = easeInOutCubic(seg(t, a, b));
  const lin = seg(t, a, b);
  switch (s) {
    case 'A': {
      // the candle in the dark, then the young man slides his card in: wide enough to see him whole,
      // pushing in until the handwriting reads; focus racks from the flame to the card on "But"
      // (the polish pass: he says the line, so the push ends on a two-shot that keeps his head and his card, A_TWO)
      const k = minJerk(seg(t, T.but - 0.25, T.deathEnd + 0.1));
      const two = P && A_LIT ? A_SEP.two : A_TWO[P ? 'p' : 'l'];
      const pos = (P ? rel(BLOT, -0.18, 0.3, 0.83) : rel(BLOT, -0.22, 0.2, 0.66)).lerp(YOUTH.clone().add(two.pos), k);
      const tgt = rel(BLOT, -0.13, 0.09, 0.03).lerp(YOUTH.clone().add(two.tgt), k);
      const flame = W.light.flamePos();
      const rack = smooth(seg(t, T.but - 0.35, T.but + 0.45));
      const focus = lerp(pos.distanceTo(flame), pos.distanceTo(youthPos(t).add(V(0.04, 0.08, 0))), rack);
      return { pos, tgt, fov: lerp(P ? 46 : 30, two.fov, k), focus, ap: lerp(0.005, 0.003, k) };
    }
    case 'B': {
      // low behind his card, the door beyond it: the blade of blue falls across the card as the door
      // opens ("replaced"); then the camera travels down the line of the crack, over the desk's back edge,
      // and looks through the gap into the machine's room: the grown lattice, big and cold ("smarter")
      const gl = W.light.gapLine(swingOf(AJAR));
      const gap = gl.bottom.clone().lerp(gl.top, 0.5).setY(CRACK_EYE);
      const latt = V(OFFICE.door.x, OFFICE.floorY + 1.0, OFFICE.wallZ).add(LATTICE_OFF);
      // (the polish pass: two framings joined by a cut on "something", picked on the frame's time)
      const cutAt = T.something - B_CUT_LEAD;
      // (9:16 looks a little right of the card, B_SIDE_P, so his block and hand are out of frame rather than cut at its
      // left edge; sweep 7)
      const side = P ? B_SIDE_P : 0;
      const p0 = rel(CARD_REST, (P ? 0.02 : 0.04) + side, P ? 0.26 : 0.22, P ? 0.3 : 0.26);
      const p1 = gap.clone().add(P ? V(-0.04, 0.02, CRACK_CAM_D + 0.2) : V(-0.06, 0.0, CRACK_CAM_D));
      const t0 = rel(CARD_REST, side, 0, -0.1);
      if (frameT < cutAt && !P) {
        // 16:9: him whole beside his card, the door beyond; the crack opens and the blade comes down the desk to the
        // card; a slow creep in (B_LOW)
        const c = easeInOutCubic(seg(t, a, cutAt));
        const tgt = CARD_REST.clone().add(B_LOW.tgt);
        const from = CARD_REST.clone().add(B_LOW.pos);
        const pos = from.clone().add(tgt.clone().sub(from).normalize().multiplyScalar(B_LOW.creep * c));
        return { pos, tgt, fov: B_LOW.fov, focus: pos.distanceTo(CARD_REST.clone().add(V(-0.04, 0.05, 0))), ap: 0.006 };
      }
      if (frameT < cutAt) {
        // the card on the blotter, the blade arriving across it; a slow creep in
        const c = easeInOutCubic(seg(t, a, cutAt));
        const pos = p0.clone().lerp(t0, 0.12 * c);
        return { pos, tgt: t0, fov: P ? 50 : 40, focus: pos.distanceTo(CARD_REST), ap: 0.006 };
      }
      // looking through the gap into the machine's room: the grown lattice; a slow push toward the gap
      const c = easeInOutCubic(seg(t, cutAt, b));
      const pos = p1.clone().add(V(0, 0.02, B_PUSH).multiplyScalar(1 - c));
      const tgt = gap.clone().setY(CRACK_EYE + 0.12).add(V(P ? 0.04 : 0.1, 0, -0.5));
      return { pos, tgt, fov: P ? 46 : 34, focus: pos.distanceTo(latt) * 0.85, ap: 0.004 };
    }
    case 'C':
    case 'D': {
      // in front of the held card, the crack of light beside it (and the candle at the left edge);
      // the aim sits between the card and the crack. A slow drift; in for the locket.
      // (one drift across C and D: they share this framing, so a per-shot drift popped back at the C/D cut)
      const drift = V(-0.01, 0.004, 0.0).multiplyScalar(seg(t, shotStart('C'), shotEnd('D')));
      const loc = s === 'D' ? smooth(seg(t, T.loved - LOCKET_PUSH_T, T.loved + LOCKET_PUSH_T)) : 0;
      const base = (P ? rel(HOLD, 0.02, 0, 0.39) : rel(HOLD, 0.06, 0, 0.39)).add(drift);
      const gap = W.light.gapLine(swingOf(Math.max(0.3 * AJAR, ajar(t))));
      const crack = V(gap.bottom.x, HOLD.y, gap.bottom.z);
      const dc = HOLD.clone().sub(base).normalize();
      const dg = crack.clone().sub(base).normalize();
      const dir = dc.lerp(dg, (P ? 0.42 : 0.4) * (1 - loc)).normalize();
      const tgt = base.clone().addScaledVector(dir, base.distanceTo(HOLD)).add(V(0, (P ? 0.004 : HOLD_AIM_L) - 0.016 * loc, 0));
      const pos = base.clone().lerp(HOLD, LOCKET_PUSH * loc);
      return { pos, tgt, fov: P ? 40 : 28, focus: pos.distanceTo(HOLD), ap: 0.005 };
    }
    case 'E': {
      // above the specification: the title, down to the blank Fig. 1 on "no one knows how", then the
      // line the pencil annotates on "So far"
      const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), SPEC_YAW);
      const L = (x: number, y: number) => V(x * 0.21, 0, y * 0.297).applyQuaternion(q).add(SPEC_AT);
      if (P) {
        const k = u;
        const tgt = L(0, lerp(E_DRIFT_P.from, E_DRIFT_P.to, k));
        const h = lerp(E_DRIFT_P.h, E_DRIFT_P.hEnd, k);
        const pos = tgt.clone().add(V(-0.02, h, h * 0.42));
        return { pos, tgt, fov: 52, focus: pos.distanceTo(tgt), ap: 0.004 };
      }
      const title = L(0, E_TITLE_L);
      const fig = L(0, -0.0);
      // (in 16:9 the read-along sits in the blank figure and stays there, `E_LYRIC`: the camera goes only as far as shows the pencil
      // under it, so Fig. 1, Inventor and Method never pass behind it)
      const foot = L(0.05, E_FOOT_L);
      const k1 = easeInOutCubic(seg(t, T.could - 0.2, T.no + 0.4));
      const k2 = easeInOutCubic(seg(t, T.so - E_FOOT[0], T.so + E_FOOT[1]));
      const tgt = title.clone().lerp(fig, k1).lerp(foot, k2);
      const h = lerp(lerp(0.36, 0.3, k1), 0.24, k2);
      const pos = tgt.clone().add(V(-0.02, h, h * 0.42));
      return { pos, tgt, fov: 36, focus: pos.distanceTo(tgt), ap: 0.004 };
    }
    case 'F': {
      // three-quarter over the open book, close; settles back a touch as it closes
      const c = W.book.rightPageCentre();
      const centre = BOOK_AT.clone().add(V(0.0, 0.01, 0));
      const tgt = centre.clone().lerp(c, 0.2);
      const pos = tgt.clone().add(P ? V(0.03, 0.4, 0.3) : V(0.05, 0.27, 0.26)).add(V(0.0, 0.03, 0.04).multiplyScalar(u));
      return { pos, tgt, fov: P ? 50 : 34, focus: pos.distanceTo(tgt), ap: 0.005 };
    }
    case 'G': {
      // a crane from the closed book up to the wall of portraits
      // the wall of portraits, from the cut (the polish pass: it was a 1.6 s crane up off the book that whipped
      // at ~140 px a frame); a slow drift in as they fade
      const wall = V(DOOR_L - 0.71, 0.72, OFFICE.wallZ);
      // (portrait: from left of the theatre, so it stays out of the tall frame)
      const pos = G_CAM.pos[P ? 1 : 0].clone().add(V(DOOR_L + (P && G_LEFT_ON ? G_LEFT_P : 0), 0, 0)).add(G_CAM.drift.clone().multiplyScalar(easeInOutCubic(seg(t, a, b))));
      const tgt = P ? wall.clone().setY(0.75) : wall;
      return { pos, tgt, fov: G_CAM.fov[P ? 1 : 0], focus: pos.distanceTo(tgt), ap: 0.01 };
    }
    case 'H': {
      // low from the front right: his card and him in the candlelight, the theatre and the wall behind
      // (the faded ovals, her shadow), the crack at the right
      // low by the young man looking at the door; as her shadow comes up the camera cranes up over
      // the theatre to show her on the wall beside the door, the young man and his card below
      const k = easeInOutCubic(seg(t, T.so2 - 0.3, T.death2End + (P ? 0.5 : H_CRANE_TAIL)));
      const pos = (P ? rel(BLOT, -0.06, 0.18, 1.1) : rel(BLOT, -0.08, 0.14, 0.78)).lerp(P ? rel(BLOT, 0.0, 0.62, 1.6) : rel(BLOT, 0.02, 0.5, 1.28), k);
      const tgt = V(DOOR_L + (P ? 0.1 : H_START_X), P ? 0.52 : 0.48, OFFICE.wallZ).lerp(V(DOOR_L - (P ? 0.25 : 0.2), P ? 0.5 : 0.47 + H_RAISE, OFFICE.wallZ), k);
      return { pos, tgt, fov: lerp(P ? 46 : 32, P ? 50 : 38, k), focus: lerp(pos.distanceTo(YOUTH) * 1.3, pos.distanceTo(V(DAME_X, 0.6, OFFICE.wallZ)), k), ap: 0.004 };
    }
    case 'I':
    case 'J':
    default: {
      // him and his card: the stamp comes down into frame beside him (sweep 7: it was close above the card and cut him
      // at the knees; now he stands whole on his block, his card at his feet, I_CAM)
      const c = I_CAM[P ? 'p' : 'l'];
      const pos = CARD_REST.clone().add(c.pos);
      const tgt = CARD_REST.clone().add(c.tgt);
      return { pos, tgt, fov: c.fov, focus: pos.distanceTo(CARD_REST.clone().add(I_FOCUS)), ap: 0.003 };
    }
  }
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = codaTimes(ctx);
    const cin = ctx.cin;
    await letterReady();
    const office = await HcOffice.create(cin, { dust: 500 });
    ctx.group.add(office.group);
    const light = new CodaLight(cin, { candle: CANDLE });
    ctx.group.add(light.group);
    const doorC = V(OFFICE.door.x, OFFICE.floorY + 1.0, OFFICE.wallZ).add(LATTICE_OFF);
    // it grows only in the part of the room beyond the open leaf (never out past the door toward us)
    const leafA = AJAR * LEAF_OPEN;
    const beyondLeaf = (x: number, _y: number, z: number) => (x - DOOR_L) * -Math.sin(leafA) - (z - OFFICE.wallZ) * Math.cos(leafA) < -0.04 && z < OFFICE.wallZ - 0.06;
    const lattice = new Lattice(cin, doorC, LATTICE_SIZE, 17, beyondLeaf);
    office.behind.add(lattice.group);
    const theatre = await Theatre.create({ env: cin.envMap });
    theatre.root.position.copy(OFFICE.theatre.pos);
    theatre.root.scale.setScalar(OFFICE.theatre.scale);
    ctx.group.add(theatre.root);
    const youth = new PaperPuppet({ kind: 'youth', height: 0.2, env: cin.envMap, seed: 7, legs: 'stout' });
    ctx.group.add(youth.root);
    const bounce = new THREE.SpotLight(0xffb070, 0, 1.2, A_SEP.cone, 1, 2);
    ctx.group.add(bounce, bounce.target);
    const candleKey = new THREE.SpotLight(0xffb36a, 0, 1.2, A_CANDLE.cone, 1, 2);
    ctx.group.add(candleKey, candleKey.target);
    const card = new PaperCard(cin, { w: 0.105, h: 0.068, front: psCard() });
    ctx.group.add(card.group);
    const print = new InkPrint(cin, [CODA.stamp], NO_PRINT);
    card.faceAnchor.add(print.mesh);
    print.mesh.position.set(0.004, -0.002, 0.0004);
    print.mesh.rotation.z = NO_TILT;
    const stamp = await HcStamp.create(cin);
    ctx.group.add(stamp.group);
    const held = {
      laugh: new PaperCard(cin, { w: 0.07, h: 0.105, front: vignette('laugh') }),
      stars: new PaperCard(cin, { w: 0.07, h: 0.105, front: vignette('stars') }),
      hands: new PaperCard(cin, { w: 0.07, h: 0.105, front: vignette('hands') }),
    };
    for (const k of Object.values(held)) ctx.group.add(k.group);
    const grip = new PaperHand(cin, 'grip', HAND_H);
    const pinch = new PaperHand(cin, 'pinch', HAND_H);
    ctx.group.add(grip.group, pinch.group);
    const locket = new Locket(cin);
    ctx.group.add(locket.group);
    const spec = new PaperCard(cin, { w: 0.21, h: 0.297, front: specSheet() });
    ctx.group.add(spec.group);
    const note = new PencilNote(cin, 0.06);
    spec.faceAnchor.add(note.mesh);
    note.mesh.position.set(NOTE_AT.x, NOTE_AT.y, 0);
    const pencil = new Pencil(cin);
    ctx.group.add(pencil.group);
    const book = new StoryBook(cin);
    await book.ready;
    ctx.group.add(book.group);
    const frames: THREE.Material[][] = [];
    const wall = WALL.map((p, i) => {
      const s = new Silhouette({ kind: p.kind, mode: 'portrait', height: p.h, frame: p.frame, hat: p.hat, env: cin.envMap, seed: 40 + i });
      s.root.position.set(DOOR_L + p.x, p.y, OFFICE.wallZ + 0.012);
      // the candlelit room: the gilt reflects the dark, not a bright studio
      s.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && 'envMapIntensity' in m && m.metalness > 0.5) m.envMapIntensity = PORTRAIT_ENV;
        else if (m && 'map' in m && m.map && m.metalness <= 0.5) m.color.multiplyScalar(PORTRAIT_CARD);
      });
      // the frame and its card (not the paper silhouette, which builder B fades) fade out after it
      const mats: THREE.Material[] = [];
      s.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh || (me as unknown as THREE.InstancedMesh).isInstancedMesh) return;
        for (const m of Array.isArray(me.material) ? me.material : [me.material]) {
          m.transparent = true;
          mats.push(m);
        }
      });
      frames.push(mats);
      ctx.group.add(s.root);
      return s;
    });
    const burn = new Burn();
    ctx.group.add(burn.mesh);
    const youthTalk = lineTalk(ctx, 'coda', CODA_LINES.death);
    const dameTalk = lineTalk(ctx, 'coda', CODA_LINES.so);
    W = { office, light, lattice, theatre, youth, youthTalk, dameTalk, card, print, stamp, held, grip, pinch, locket, spec, note, pencil, book, wall, frames, burn, bounce, candleKey };
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const P = cin.portrait;
    const s = shotAt(sub.frameT);
    const bT = burnAt();
    // ---- the stamp (I): the biggest of the night, on his card
    const sl = slam(t, T.NO, { hover: 0.6, drop: 0.08, hold: NO_HOLD, lift: NO_LIFT });
    // ---- the office: lamp off, the door calm, ajar from "replaced"; her shadow from "So."
    const dame = smooth(seg(t, T.so2 - 0.15, T.so2 - 0.15 + DAME_UP));
    const aj = ajar(t);
    const candleK = s === 'E' ? CANDLE_E : 1;
    W.office.set(
      {
        t,
        lamp: 0,
        fill: s === 'E' ? FILL_E : 0.35,
        door: s === 'I' || s === 'J' ? DOOR_I : 0.55,
        doorBreath: 0.6,
        doorOpen: aj,
        behindGlow: s === 'B' ? BEHIND_GLOW_B : BEHIND_GLOW,
        dust: 0,
        limelight: s === 'H' || s === 'I' ? dame : 0,
        dame: { x: DAME_X, pose: dameAct(t, { talk: W.dameTalk, base: () => DAME_POSES.still, amount: dame }), time: t },
        jolt: sl.jolt,
        show: HIDE,
      },
      sub,
    );
    // ---- candle and the crack
    const flare = hit(t, T.NO, 0.15);
    const gutter = 0.7 * hit(t, T.NO - 0.03, 0.25);
    const crackOn = smooth(seg(t, T.replaced, T.replaced + 0.6));
    const inLight = s === 'C' || s === 'D';
    // (B, 16:9: the low view toward the door, before the cut into the room: B_LOW)
    const bLow = s === 'B' && !P && sub.frameT < T.something - B_CUT_LEAD;
    W.light.update(sub, { candle: candleK, flare, gutter, swing: swingOf(aj), crackScale: s === 'I' || s === 'J' ? CRACK_I : s === 'H' ? CRACK_H : inLight ? CRACK_CD : bLow ? B_LOW.crack : 1, wall: s === 'G' ? WALL_WASH : s === 'A' && A_LIT ? A_SEP.wash : 0, wallAim: s === 'A' ? V(DOOR_L + (P ? A_SEP.washAim.p : A_SEP.washAim.l), A_SEP.washAim.y, OFFICE.wallZ) : V(DOOR_L + WALL_AIM.x, WALL_AIM.y, OFFICE.wallZ), crack: CRACK * crackOn, beam: s === 'B' ? (1 - smooth(seg(t, T.replaced + 0.6, T.something))) * (bLow ? B_LOW.beam : 1) : inLight ? 0.6 : 0, aim: inLight ? HOLD.clone().add(V(-0.1, -0.05, 0.4)) : CARD_REST });
    W.lattice.update(t, { glow: LATTICE_GLOW * (0.6 + 0.4 * crackOn), signal: 1 });
    W.theatre.update({ t, curtain: 0, footlights: 0, glow: 0, stageKey: 0, face: s === 'H' || s === 'I' ? lerp(1, THEATRE_FACE_H, dame) : 1 });
    // ---- the young man and his card
    const away = s === 'E' || s === 'F';
    const yp = youthPos(t);
    // (the held-card close-ups are their own space: his standee would stand in the camera's way)
    W.youth.root.visible = !away && s !== 'C' && s !== 'D';
    W.youth.root.position.copy(yp);
    W.youth.root.rotation.y = YOUTH_YAW;
    W.youth.set(youthPose(t));
    // (A: the blotter's bounce on his front, from the candle's side, low)
    W.bounce.visible = s === 'A' && A_LIT;
    W.bounce.intensity = A_SEP.fill * candleK;
    W.bounce.position.copy(yp).add(A_SEP.from);
    W.bounce.target.position.copy(yp).add(V(0, 0.11, 0));
    // (A, round 9: the candle's own warm key on him, from the flame's side)
    W.candleKey.visible = s === 'A' && A_CANDLE_ON;
    W.candleKey.intensity = A_CANDLE.key * candleK;
    W.candleKey.position.copy(W.light.flamePos()).add(A_CANDLE.from);
    W.candleKey.target.position.copy(yp).add(A_CANDLE.at);
    const cp = cardPos(t);
    W.card.set({ pos: cp, yaw: CARD_YAW - 0.05, bend: 0.0015, show: away ? 0 : 1 });
    W.card.group.updateMatrixWorld(true);
    W.print.set({ ...inkMotion(t, T.NO), show: t >= T.NO ? 1 : 0 });
    // the stamp lifts out of frame on "So. A meaningful death?" (H), then comes down on NO (I)
    // the die's long axis is the stamp's local z: turn it onto the print's (the card's x, tilted)
    W.card.group.updateMatrixWorld(true);
    const stampAt = W.print.mesh.getWorldPosition(new THREE.Vector3()).add(V(0, 0.0004, 0));
    const cardYaw = CARD_YAW - 0.05;
    const stampYaw = cardYaw + Math.PI / 2 + NO_TILT;
    if (s === 'I' || s === 'J') W.stamp.set({ pos: stampAt, yaw: stampYaw, scale: NO_SCALE, ...sl });
    else W.stamp.set({ pos: stampAt, yaw: stampYaw, scale: NO_SCALE, height: 0.6, show: 0 });
    // ---- the held cards and the locket (C, D)
    const camC = camFor(ctx, s, t, sub.frameT);
    const keys = ['laugh', 'stars', 'hands'] as const;
    let gripAt: THREE.Vector3 | null = null;
    let gripQ: THREE.Quaternion | null = null;
    keys.forEach((k, i) => {
      const up = inLight ? heldUp(t, i) : 0;
      const c = W.held[k];
      if (up < 0.002) {
        c.set({ show: 0 });
        return;
      }
      // it rises from below the frame into the light, swaying a little as it's held
      const pos = HOLD.clone().add(V(0.0, -0.16 * (1 - easeOutBack(up, 1.2)), 0));
      pos.x += 0.002 * noise1(t * 1.3, i);
      pos.y += 0.0015 * noise1(t * 1.7, i + 3);
      const q = faceToward(pos, camC.pos, V(0, 1, 0), 0.06 * noise1(t * 0.9, i + 5) - 0.04);
      // (each next card comes up in front of the one going down: in one plane the two passed through each other as a double image)
      pos.add(V(0, 0, HELD_STEP * i).applyQuaternion(q));
      const gap = W.light.gapLine(swingOf(aj));
      const src = gap.bottom.clone().lerp(gap.top, 0.5);
      c.set({ pos, quat: q, trans: 1.0 * crackOn * up, backPos: src, backCol: new THREE.Color(HC.cherenkov).multiplyScalar(2.6) });
      if (up > 0.5 || !gripAt) {
        gripAt = pos.clone().add(V(-0.012, -0.105 / 2 + 0.006, 0).applyQuaternion(q)).add(V(0, 0, 0).applyQuaternion(q));
        gripQ = q;
      }
    });
    // the hand: holds the card that's up (C, D); it lowers away when the locket comes
    const lockUp = inLight ? heldUp(t, 3) : 0;
    if (gripAt && gripQ) {
      const gq = gripQ as THREE.Quaternion;
      W.grip.group.visible = true;
      W.grip.group.position.copy(gripAt).add(V(0, 0, 0.003).applyQuaternion(gq));
      W.grip.group.quaternion.copy(gq).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.12));
    } else W.grip.group.visible = false;
    // the locket: lowered on its chain from above, swinging, then its lid opens on "ones"
    if (lockUp > 0.002) {
      const top = HOLD.clone().add(V(0.0, LOCKET_TOP + 0.18 * (1 - smooth(lockUp)), 0));
      const swing = 0.16 * Math.exp(-(t - (T.loved - RISE_LEAD)) * 0.9) * Math.sin((t - T.loved) * 5.2);
      const q = faceToward(top, camC.pos);
      W.locket.group.visible = true;
      W.locket.group.position.copy(top);
      W.locket.set({ open: seg(t, T.ones - 0.1, T.yours + 0.1), swing, turn: Math.atan2(camC.pos.x - top.x, camC.pos.z - top.z) + 0.25 * Math.sin(t * 0.8) * (1 - seg(t, T.ones, T.yours)) });
      W.pinch.group.visible = true;
      W.pinch.group.position.copy(top).add(V(0, 0, 0.002));
      W.pinch.group.quaternion.copy(q);
    } else {
      W.locket.group.visible = false;
      W.pinch.group.visible = false;
    }
    // ---- the specification and the pencil (E)
    const showSpec = s === 'E';
    W.spec.set({ pos: SPEC_AT, yaw: SPEC_YAW, show: showSpec ? 1 : 0, bend: 0.002 });
    const write = seg(t, T.so, T.so + WRITE_DUR);
    W.note.set({ write: showSpec ? write : 0 });
    if (showSpec && t > T.so - 0.6 && t < T.so + WRITE_DUR + 0.8) {
      W.spec.group.updateMatrixWorld(true);
      const tip = W.note.tipAt(write, t).applyMatrix4(W.note.mesh.matrixWorld);
      const lift = 0.06 * (1 - smooth(seg(t, T.so - 0.6, T.so - 0.05))) + 0.06 * smooth(seg(t, T.so + WRITE_DUR + 0.1, T.so + WRITE_DUR + 0.7)) + 0.0015 * Math.max(0, Math.sin(t * 45));
      W.pencil.group.visible = true;
      W.pencil.group.position.copy(tip).add(V(0.0, lift, 0));
      W.pencil.group.rotation.set(-0.55, 0.0, -0.75);
    } else W.pencil.group.visible = false;
    // ---- the book (F, and closed in G)
    const showBook = s === 'F' || s === 'G';
    W.book.group.visible = showBook;
    if (showBook) {
      W.book.group.position.copy(BOOK_AT);
      W.book.group.rotation.y = BOOK_YAW;
      const turns = riffle(t, T.it2 + 0.05, T.storyEnd, W.book.leaves, RIFFLE_DUR);
      const L = W.light;
      const light = L.candleSpot.color.clone().multiplyScalar(L.candleSpot.intensity).add(L.candleGlow.color.clone().multiplyScalar(L.candleGlow.intensity));
      W.book.update({ turns, close: seg(t, T.storyEnd + 0.08, T.storyEnd + 0.08 + CLOSE_DUR), candle: { pos: L.flamePos(), light } });
    }
    // ---- the portraits fade one by one (G): on It, know, what, we, mid-we, were
    const fadeAt = [T.it3, T.know, T.what, T.we, (T.we + T.were) / 2, T.were];
    W.wall.forEach((w, i) => {
      const f0 = fadeAt[i] ?? T.were;
      w.update({ t, fade: smooth(seg(t, f0, f0 + FADE_DUR)) });
      const gone = smooth(seg(t, f0 + FADE_DUR * 0.7, f0 + FADE_DUR * 0.7 + FRAME_FADE));
      w.root.visible = gone < 0.999;
      for (const m of W.frames[i]) m.opacity = 1 - gone;
    });
    // ---- the burn (J)
    const bp = seg(t, bT, bT + BURN_DUR);
    W.burn.set({ p: bp < 1 ? Math.pow(bp, 1.3) : 1.2, t, aspect: cin.W / cin.H, origin: BURN_ORIGIN, ember: 1 - seg(t, bT + BURN_DUR, bT + BURN_DUR + EMBER_FADE) });
    // ---- camera
    const cam = camFor(ctx, s, t, sub.frameT);
    const sh = kickDip(1, NO_DIP * kickEnv(sl.after) + CLOSE_DIP * kickAt(t, T.storyEnd + 0.08 + CLOSE_DUR));
    cin.shot(cam.pos.clone().add(sh), cam.tgt, { fov: cam.fov, focus: cam.focus, aperture: cam.ap, roll: cam.roll ?? 0 });
    W.light.lensFix(cin);
    // look-dev: ?hccam=x,y,z,tx,ty,tz,fov overrides the camera
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('hccam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      cin.shot(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), { fov: v[6] ?? 40, aperture: 0 });
    }
    // ---- grade: warm candle in front, the machine cool behind; the flash of the slam
    gradeOffice(cin, GRADE);
    cin.grade.flash = 0.12 * sl.impact;
    cin.grade.flashColor = [1, 0.85, 0.8];
    if (P) cin.grade.vignette = 0.5;
  },

  samples: (ctx, t) => {
    const s = shotAt(t);
    return s === 'J' ? 10 : 8;
  },
  shutter: (ctx, t) => {
    const s = shotAt(t);
    if (s === 'F') return 0.3;
    if (s === 'I') return slamShutter(t, [T.NO], 0.3);
    if (s === 'J') return BURN_SHUTTER;
    return 0.5;
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const bT = burnAt();
    drawSlate(cin, 0.6 * (1 - seg(t, bT - 0.2, bT)));
    // J: the end card over the black
    const ca = smooth(seg(t, bT + CARD_LAG, bT + CARD_LAG + CARD_FADE));
    if (ca > 0.01) {
      const lift = (1 - ca) * 14;
      c.save();
      c.globalAlpha = ca;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const ts = P ? 92 : 104;
      const cy = cin.cy + (P ? 140 : 70);
      const title = SHARED.endCard.title;
      c.font = `900 ${ts}px "Big Shoulders Display"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
      c.fillStyle = HC.paper;
      if (P) {
        const [l1, l2] = title.split(' · ');
        c.fillText(l1, cin.cx, cy - 60 + lift);
        c.font = `500 ${Math.round(ts * 0.4)}px "Martian Mono"`;
        c.fillText(l2 ?? '', cin.cx, cy + 10 + lift);
      } else c.fillText(title, cin.cx, cy - 20 + lift);
      // a cold glow under the title (the burn's colour)
      const g = cin.glow;
      g.save();
      g.globalAlpha = ca * 0.3;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 ${ts}px "Big Shoulders Display"`;
      (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ts * 0.04}px`;
      g.fillStyle = HC.cherenkov;
      g.fillText(P ? title.split(' · ')[0] : title, cin.cx, (P ? cy - 60 : cy - 20) + lift);
      g.restore();
      const ss = P ? 25 : 22;
      c.font = `500 ${ss}px "Martian Mono"`;
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${ss * 0.14}px`;
      c.fillStyle = 'rgba(239,230,210,0.85)';
      const subT = SHARED.endCard.sub;
      const y = cy + (P ? 90 : 60) + lift;
      if (P) {
        const [l1, l2] = subT.split(' · ');
        c.fillText(l1, cin.cx, y);
        c.fillText(l2 ?? '', cin.cx, y + 38);
      } else c.fillText(subT, cin.cx, y);
      c.restore();
    }
  },

  lyrics(ctx, t): LyricLook {
    const s = shotAt(t);
    const P = ctx.cin.portrait;
    // the young man's question: small, uncertain, low
    if (s === 'A' || s === 'B') return { ...VOICES, voices: { ...VOICES.voices, spoken: { font: 'serif', theme: 'night', scale: 0.78 } }, place: P ? AB_LYRIC_P : 0.88 };
    // (sweep 8, 16:9: low: at the top it ran across THE MACHINE on the door behind it)
    if (s === 'D' && P && D_LYRIC_ON) return { ...VOICES, place: D_LYRIC_P };
    if (s === 'C' || s === 'D') return { ...VOICES, place: P ? 0.14 : 'low' };
    // on the specification: dark ink on the paper, in the blank Fig. 1, one place for the whole line (both aspects)
    if (s === 'E') return { ...VOICES_ON_PAPER, place: P ? E_LYRIC_P : E_LYRIC };
    // (sweep 8: dark ink on its own paper: pale words on the pale pages barely read, 169-172)
    if (s === 'F') return { ...VOICES_ON_PAPER, place: P ? 0.14 : 'high' };
    if (s === 'G' || s === 'H') return { ...VOICES, place: P ? 0.86 : 'low' };
    // NO!: the last line, high over the stamp; it leaves with the shot, as the burn catches (goneBy), so it never
    // sits over the end card as if it were part of the title
    return { ...VOICES, place: P ? 0.2 : 0.2, scale: 1.25, ...(NO_HOLDS ? { goneBy: burnAt() } : {}) };
  },
};
export default section;
void clamp01;
