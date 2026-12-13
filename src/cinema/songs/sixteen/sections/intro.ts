import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, hit, clamp01 } from '../../../kit/anim.ts';
import { handLook, VOICES } from '../look.ts';
import { SHARED, INTRO } from '../copy.ts';
import { ShHall, HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { HALL_NIGHT } from '../../../heroes/sh-hall-night.ts';
import { ShLog } from '../../../heroes/sh-log.ts';
import { TimerHand } from './intro-hand.ts';
import { TIMER } from '../../../heroes/sh-hall-tripod.ts';
import { easeIO } from '../../../kit/motion.ts';
import { nightHour, runClock } from '../night.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { Exterior, EXT } from './intro-exterior.ts';
import { RiemannPlate } from './intro-plate.ts';
import { drawCaption, drawTag } from '../../../heroes/sh-caption.ts';
import { SH } from '../palette.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * INTRO · 0 → v1's downbeat (≈45.8) · THE LOG (spoken, a flat vocoded announcer) reads the set-up one sentence
 * at a time; each sentence prints on builder B's line printer as it's read (B's canonical program: the banner
 * page A STORY., then every spoken line typed word by word with the voice). Builder A.
 * Storyboard: docs/storyboard-10.md (INTRO). Book: Ch. 7 opens "once upon a time in the near future"
 * (footnote i: details invented, only the ending is a prediction); Galvanic runs its new AI, Sable, on all
 * 200,000 GPUs for sixteen hours overnight, on math problems that include the Riemann Hypothesis.
 *
 * Shots (chosen by frame time; lines and words from intro-time.ts):
 *   I1  0 → "A"              the dark control room: one green panel tile flickers on; the printer at rest; the
 *                            hall behind the glass dark but for sparse red standby LEDs
 *   I2  "A" → "One"          THE BANNER PAGE: the printer types A STORY. in block letters made of small letters;
 *                            the room's ceiling light stutters on; a slow push up the paper
 *   I3  "One" → "Galvanic"   pull back: ONE WAY IT COULD GO. typed with the voice, then (DETAILS INVENTED. ONLY
 *                            THE ENDING IS A PREDICTION.) (INTRO.framing)
 *   I4  "Galvanic" → "New"   GALVANIC LABS from the car park, one long exposure: the night's last cars leave as
 *                            head- and tail-light trails; the Galvanic mark on the sign and the door glass
 *   I5  "New" → "Two"        the panel: SABLE LOADED flickers on at "Sable"; the printer types the model line
 *   I6  "Two" → "Sixteen"    THE HALL REVEAL: the ten overhead banks clunk on one by one from "Two" to "chips",
 *                            a crane rise over the aisles to the horizon, red standby LEDs; caption (INTRO.chips)
 *   I7  "Sixteen" → I7b      the tripod camera's timer: a hand (intro-hand.ts) winds its key as the red set
 *                            index sweeps to 16 and the readout rolls to 16:00:00; caption (INTRO.shutter): the medium
 *   I7b → "The"              low behind the tripod, up at the skylight: the stars are still points (the shutter
 *                            is closed)
 *   I8  "The" → BEGIN_LEAD   THE TASK: an engraved 1859 plate slides into a desk lamp's pool on the bench, the
 *                            job ticket clipped to it (PRIORITY: HYPE); caption (INTRO.riemann)
 *   I9  BEGIN_LEAD → +0.55   close on the lens: on "Begin." the cable release clicks, the leaf shutter snaps
 *                            open, a white flash
 *   I10 → 37 · 41.6 · end    the exposure begins: all 200,000 LEDs flare blue in a wave from the tripod, the
 *                            streams start to draw (a down-the-aisle wide; a drift down a cold aisle; low across
 *                            the floor back toward the green glass, v1's first image); caption (INTRO.light);
 *                            the run clock (SHARED.hourLabel)
 * Words: copy.ts INTRO (and SHARED). Word times: intro-time.ts. Exterior: intro-exterior.ts. The plate:
 * intro-plate.ts. Captions: ch1-hud.ts (the film's shared caption style). Edit map: ../EDIT.md (A).
 */

// ---------------------------------------------------------------- tweakables
/** I1: the single panel tile that flickers on in the dark (a key of SHARED.panel), and when (s; before any word) */
const FIRST_TILE = 'status' as const;
const FIRST_TILE_AT = 0.9;
/** I2: the room's ceiling light stutters on this long after "A" (only with OPEN_CUT.strike false) */
const ROOM_ON_LAG = 0.1;
/**
 * THE FIRST CUT (sweep 10 round 4; the critic: in the first three seconds the wide cut to a dim close-up at 2.83 and
 * 12 frames later the ceiling tube stuttered on, which read as a second cut: a stutter). One event now: the wide holds
 * to "A" and cuts `lead` s before it to the close-up with the room's light already on and steady. `strike: false` (or
 * `&open10=0` on the studio URL) = as it was: the cut 0.3 s before "A", the tube stuttering on ROOM_ON_LAG after it.
 */
const OPEN_CUT = { strike: true, lead: 0.04 };
function openCut() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return OPEN_CUT.strike && !(q && (q.get('open10') === '0' || q.get('look10') === '0'));
}
/** when I2a starts */
const i2aAt = (T: IntroTimes) => T.a - (openCut() ? OPEN_CUT.lead : 0.3);
/** I2a → I2: cut in close on the banner this long after "story." ends (once its first block rows exist) */
const I2_CUT = 1.1;
/** I5 (9:16): the panel's first column alone (SABLE LOADED, ALARMS 0, RIEMANN: IN PROGRESS), the next column just
 *  past the frame's right edge: the aim moved `dx` (world m) along the wall from the SABLE LOADED tile and the lens's
 *  vertical fov (deg). At the fov of CAM.I5.p the second column showed cut in half ("GPUS 200", "HONE UNTO",
 *  "CAPA AS EX", 13-15; mv-sweep-3); at dx 0.185 a sliver of the next column's tiles showed at the right edge in the
 *  shot's first second (sweep 2026-10-31) */
const I5_P = { dx: 0.22, fov: 37 };
/** I5 (landscape): the read-along's centre x (fraction of the frame width), on the wall left of the panel */
const I5_LYRIC_X = 0.2;
/** I5 (landscape): its width (a share of the frame): the printout strip wraps to two rows, to stay on the wall */
const I5_LYRIC_W = 0.3;
/** I3/I5: my own print cues follow the spoken line's last word by this much */
const PRINT_LAG = 0.2;
/** I6: the banks come on one by one from "Two" to "chips"' end; each takes BANK_STUTTER s to settle */
const BANK_STUTTER = 0.16;
/** I7: a hand (intro-hand.ts) reaches onto the timer's winding key from this long after "Sixteen" (HAND_REACH s, a
 *  min-jerk: the wrist leads), its fingers closing FINGER_LAG s after it lands; it winds the key as the red index sweeps
 *  to 16 (until "overnight"'s end), lets go and withdraws (HAND_LEAVE s) */
const HAND_IN = -0.15;
const HAND_REACH = 0.72;
const HAND_LEAVE = 0.7;
const FINGER_LAG = 0.1;
/** I7: the key's turn before and after the wind (rad): the hand winds it from KEY_FROM to KEY_TURN, 52 degrees (sweep 10
 *  round 3: it was −1.05, 29 degrees, and the eye could not see the key wound). The hand is square to the lens at −0.8
 *  (intro-hand.ts PAD_AXIS, HAND_ARM): it starts three-quarter on, fingers to the lens, and ends past square. The
 *  forearm stays put and the wrist bends (sweep 9); qa-contact checks it (EDIT.md): 2.3 mm clear at the nearest */
const KEY_FROM = -1.45;
const KEY_TURN = TIMER.wound;
/** I7: where the caption sits in I7 (centre x and width as shares of the frame, and its lines): the top right, clear
 *  of the hand from the top left (sweep 7) */
const I7_CAPTION = { l: { x: 0.75, w: 0.44 }, p: { x: 0.66, w: 0.6, lines: 4 } };
/** I7 → I7b: the cut up to the skylight, after "overnight" */
const SKY_CUT_LAG = 0.55;
/** I8: the plate slides in over PLATE_SLIDE s from "The" */
const PLATE_SLIDE = 0.9;
/** I9: the lens close-up starts this long before "Begin." and holds until after it */
const BEGIN_LEAD = 1.7;
const BEGIN_HOLD = 0.55;
/** I10: the wave of blue spreads from the tripod at this speed (m/s); the cuts inside I10 (s after "Begin.") */
const WAVE_SPEED = 22;
/** I10: how hard the LEDs flare as the wave front passes them */
const WAVE_GLOW = 7;
const I10B_AT = 5.9;
const I10C_AT = 10.5;
/** I10: stream gain while the lab lights are still on (v1 dims them) */
const STREAM_GAIN = 0.75;

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** I9: a soft warm spot on the field camera from the lens's side and above (relative to the lens), so its mahogany and
 *  brass read (sweep 8: a flat black box round the lens) */
/** I7: the light on the hand, the key and the timer: a soft warm spot from the camera's right and above (the hall is dark
 *  here, and skin needs a light; it also models the timer's box and the tripod's legs, which read as flat black wedges) */
const CAM_KEY = { color: '#ffd9b0', power: 2.4, pos: V3(0.75, 0.55, -0.85), angle: 0.55, penumbra: 1 };
const I7_KEY = { color: '#ffe2c4', power: 0.62, pos: V3(0.3, 0.32, -0.62), aim: V3(0, 0.05, 0), angle: 0.5, penumbra: 1 };
/** where the exterior set sits (far from the hall; hidden when not in shot) */
const EXT_AT = V3(0, 0, 3000);
/** where the plate lies: on the bench, inside the room, under the window's left half */
const PLATE_AT = V3(-2.55, 0.76, 0.78);
/** I1, the dark room's light (sweep 7: it was a flat-lit printer in a grey void, the tile's flicker unseen). The shot
 *  opens on black; the one tile that flickers on at FIRST_TILE_AT is the key: its green falls from the back wall onto
 *  the printer and its paper and pools on the floor round the stand (`I1_KEY`: a soft spot at the tile, aimed `aim`
 *  above the print line, at the tile's own lamp level smoothed over `lag` s so it swells with the flicker). The
 *  hall's standby LEDs rim the paper's curl and the printer's back edges through the glass (`I1_RIM`: a dim warm spot
 *  from far down the hall, through the glass left of the mullion at x 2 and over the sill, so neither catches it). The room's general green glow (sh-hall's) waits for the tile:
 *  `I1_GREEN.dark` of it before, all of it once the tile is on */
const I1_KEY = { color: '#8dffb8', power: 40, angle: 0.4, penumbra: 0.9, aim: V3(0, 0.12, 0), lag: 0.09, map: 2048, soft: 7 };
const I1_RIM = { color: '#ff6a48', power: 30, pos: V3(1.4, 2.8, -4.5), angle: 0.16, penumbra: 0.8 };
const I1_GREEN = { dark: 0.08 };
/** I1: the tile's reflection in the window glass (it hangs behind the camera, so the glass is the only place it's
 *  seen): a soft green pane at the tile's mirror image through the glass plane (z = 0), at `gain` of its glow (the
 *  dark glass reflects a few percent); lit only in I1, flickering on with the tile */
const I1_REFLECT = { gain: 0.5 };
/** I1: the lens's aperture, focused on the print line (wider apertures blur the hall's standby LEDs away) */
const I1_APERTURE = 0.012;
/** I1: the printer's image-based light (its materials' env reflections, which lit it evenly from everywhere) scaled
 *  to `dark` before the tile and `lit` once it's on, so the tile's key and the hall's rim model it */
const I1_ENV = { dark: 0.06, lit: 0.3 };
/** I2a, I2, I3: the room's light once the troffer stutters on (sweep 7: it was even, the troffer's point light and the
 *  printer's env reflections lighting it from everywhere, so I3's square-on frame read flat against the dark glass).
 *  The troffer over the room's middle (x 0: 1.8 m left of the printer, 1.65 m in front of it) is the key: a soft
 *  downlight from its printer-side edge (`pos`), aimed `aim` above the print line, at the troffer's own level (it
 *  stutters on with it), casting the paper rack's and the printer's soft shadows on the paper, the stand and the
 *  floor. The troffer's even point light drops to `fill` of itself and the printer's env reflections to `env`; the
 *  panel's green glow stays as the fill from behind the lens. (I1's red rim stays off here: from I3's square-on
 *  camera it lit the mullion behind the printer as a red line and smeared pink across the printer's deck) */
const TROFFER_KEY = { color: '#eef4ff', power: 30, pos: V3(0.35, 3.1, 3.3), aim: V3(0, 0.1, 0), angle: 0.42, penumbra: 0.9, fill: 0.12, env: 0.2 };
/** I5: the troffer's light on the panel (sweep 7, eleventh pass: the troffer's even point light lit every tile the same
 *  flat pale grey). The same soft downlight from the troffer's back edge (`pos`), aimed `aim` from the SABLE LOADED
 *  tile, so the light falls off down and across the panel from the tile that matters; the even point light drops to
 *  `fill` of itself */
const I5_KEY = { color: '#eef4ff', power: 65, pos: V3(0.35, 3.1, 3.7), aim: V3(-0.1, 0.1, 0), angle: 0.3, penumbra: 1, fill: 0.4 };

/** camera framings per shot: l = 16:9, p = 9:16 */
const CAM = {
  I1: { l: { a: V3(3.0, 1.3, 3.6), b: V3(2.8, 1.25, 3.3), tgt: V3(1.6, 0.95, 1.4), fov: 34 }, p: { a: V3(2.9, 1.35, 3.9), b: V3(2.7, 1.3, 3.6), tgt: V3(1.65, 1.0, 1.4), fov: 52 } },
  /** I2a: a medium shot of the printer from front-left as the head starts zipping (offsets from the print line) */
  I2a: { l: { a: V3(-0.42, 0.12, 0.72), b: V3(-0.36, 0.1, 0.62), up: [0.02, 0.03], fov: 32 }, p: { a: V3(-0.36, 0.14, 0.95), b: V3(-0.3, 0.12, 0.82), up: [0.04, 0.05], fov: 48 } },
  /** I2: THE BANNER PAGE close, offsets from the print line (log.anchor('print')), looking at a point `tx` along the line
   *  and `up` above it, `ap` the aperture. The rows of block letters rise out of the print line one at a time, so a
   *  square-on frame of the whole banner was mostly blank paper over a flat grey platen and a blurred head until ~6.0
   *  (#33, sweep 2026-10-31). 16:9 looks down the line from above its left end: A STORY. in perspective, the A and the S
   *  large, the head sharp in the foreground, the aim rising as the letters grow. 9:16 holds the first letter alone,
   *  square on from a little above: the big A built of small A's, whole and centred (the word reads whole in I3) */
  I2: {
    l: { a: V3(-0.15, 0.075, 0.17), b: V3(-0.14, 0.075, 0.155), tx: [-0.064, -0.059], up: [0.005, 0.018], fov: 24, ap: 0.003 },
    p: { a: V3(-0.107, 0.085, 0.125), b: V3(-0.107, 0.085, 0.112), tx: [-0.107, -0.107], up: [0.008, 0.018], fov: 34, ap: 0.003 },
  },
  /** I3: square on the printer's front, low, a slow pull back and up: the printer and its paper against the dark
   *  hall through the glass behind it (it used to pull back to the front-right, ending on I1's framing again) */
  I3: { l: { a: V3(0.06, 0.14, 0.8), b: V3(0.05, 0.3, 1.4), up: [0.12, 0.14], fov: 34 }, p: { a: V3(0.05, 0.16, 1.05), b: V3(0.05, 0.36, 1.85), up: [0.18, 0.2], fov: 50 } },
  /** I5: toward the panel on the back wall */
  I5: { l: { a: V3(1.6, 1.55, 4.3), b: V3(1.25, 1.6, 4.9), fov: 30 }, p: { a: V3(1.3, 1.4, 3.6), b: V3(1.0, 1.42, 4.2), fov: 46 } },
  /** I6: from the glass, low, craning up and forward over the main aisle */
  I6: { l: { a: V3(0.6, 0.7, -1.6), b: V3(-0.9, 4.3, -8.5), ta: V3(0, 1.2, -40), tb: V3(0.3, 1.1, -70), fov: 44 }, p: { a: V3(0.5, 0.8, -1.6), b: V3(-0.8, 4.6, -8.0), ta: V3(0, 1.6, -40), tb: V3(0.3, 1.2, -60), fov: 66 } },
  /** I7: close on the timer (offset from hall.anchor('timer')), looking `up` m above the dial's centre so the winding key
   *  on the box's top and the hand on it are in frame */
  I7: { l: { off: V3(0.11, 0.11, -0.46), up: 0.05, fov: 40 }, p: { off: V3(0.09, 0.1, -0.5), up: 0.075, fov: 50 } },
  /** I7b: low behind the tripod, looking up at the skylight */
  I7b: { l: { a: V3(0.5, 0.5, -9.0), b: V3(0.45, 0.45, -9.4), tgt: V3(0, 9.6, -24), fov: 46 }, p: { a: V3(0.4, 0.5, -9.0), b: V3(0.35, 0.45, -9.4), tgt: V3(0, 9.6, -22), fov: 68 } },
  /** I8: over the plate on the bench (offset from PLATE_AT), the window behind */
  I8: { l: { a: V3(0.04, 0.5, 0.42), b: V3(0.02, 0.4, 0.3), tgt: V3(0.01, 0.0, -0.03), fov: 34 }, p: { a: V3(0.03, 0.62, 0.5), b: V3(0.02, 0.52, 0.38), tgt: V3(0.01, 0.0, -0.01), fov: 50 } },
  /** I9: close on the lens, three-quarter front (offset from HALL.slots.lens) */
  I9: { l: { a: V3(0.16, 0.05, -0.52), b: V3(0.1, 0.03, -0.4), fov: 24 }, p: { a: V3(0.14, 0.05, -0.62), b: V3(0.09, 0.03, -0.48), fov: 38 } },
  I10a: { l: { a: V3(1.0, 1.95, -7.0), b: V3(0.6, 1.75, -8.6), tgt: V3(0, 1.3, -60), fov: 40 }, p: { a: V3(0.8, 1.9, -6.6), b: V3(0.5, 1.75, -8.2), tgt: V3(0, 1.8, -60), fov: 64 } },
  I10b: { l: { a: V3(6.2, 1.05, -5.5), b: V3(6.6, 0.95, -15.0), tgt: V3(6.5, 1.15, -40), fov: 38 }, p: { a: V3(6.2, 1.05, -5.5), b: V3(6.6, 0.95, -14.0), tgt: V3(6.5, 1.4, -40), fov: 60 } },
  I10c: { l: { a: V3(1.3, 0.32, -30), b: V3(1.0, 0.36, -25), tgt: V3(0, 1.5, 0), fov: 34 }, p: { a: V3(1.1, 0.34, -30), b: V3(0.9, 0.38, -25), tgt: V3(0, 2.0, 0), fov: 54 } },
};

/** I8: THE LOG's voice over the lit plate: the same mono ink on the printout's torn strip (`printout`), not the
 *  ledger's soft scrim, so its unsung words sit on clean paper instead of the plate's engraving */
const I8_SPOKEN = { font: 'mono', theme: 'printout', scale: 1.15 } as const;
/** where the read-along sits per shot (fraction of the frame height), on the calmest band */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  I1: { l: 0.86, p: 0.82 },
  I2a: { l: 0.86, p: 0.84 },
  I2: { l: 0.86, p: 0.84 },
  I3: { l: 0.86, p: 0.84 },
  I4: { l: 0.86, p: 0.84 },
  I5: { l: 0.86, p: 0.84 },
  I6: { l: 0.86, p: 0.84 },
  I7: { l: 0.86, p: 0.84 },
  I7b: { l: 0.86, p: 0.84 },
  I8: { l: 0.88, p: 0.86 },
  I9: { l: 0.86, p: 0.84 },
  I10a: { l: 0.86, p: 0.84 },
  I10b: { l: 0.86, p: 0.84 },
  I10c: { l: 0.86, p: 0.84 },
};

// ---------------------------------------------------------------- state
interface State {
  hall: ShHall;
  log: ShLog;
  ext: Exterior;
  plate: RiemannPlate;
  hand: TimerHand;
  T: IntroTimes;
  /** I1's designed light: the tile's key and the hall's rim */
  key: THREE.SpotLight;
  rim: THREE.SpotLight;
  /** the log's standard materials (their env reflections are dimmed in I1) */
  envMats: THREE.MeshStandardMaterial[];
  /** I1: the first tile's reflection in the glass */
  refl: THREE.Mesh;
}
const ST = new WeakMap<SectionCtx, State>();

type Shot = 'I1' | 'I2a' | 'I2' | 'I3' | 'I4' | 'I5' | 'I6' | 'I7' | 'I7b' | 'I8' | 'I9' | 'I10a' | 'I10b' | 'I10c';
function shotAt(T: IntroTimes, t: number): Shot {
  if (t < i2aAt(T)) return 'I1';
  if (t < T.storyEnd + I2_CUT) return 'I2a';
  if (t < T.one - 0.35) return 'I2';
  if (t < T.galvanic - 0.3) return 'I3';
  if (t < T.new - 0.3) return 'I4';
  if (t < T.two - 0.3) return 'I5';
  if (t < T.sixteen - 0.3) return 'I6';
  if (t < T.overnightEnd + SKY_CUT_LAG) return 'I7';
  if (t < T.the - 0.3) return 'I7b';
  if (t < T.begin - BEGIN_LEAD) return 'I8';
  if (t < T.begin + BEGIN_HOLD) return 'I9';
  if (t < T.begin + I10B_AT) return 'I10a';
  if (t < T.begin + I10C_AT) return 'I10b';
  return 'I10c';
}
function shotStart(T: IntroTimes, s: Shot) {
  const m: Record<Shot, number> = {
    I1: 0,
    I2a: i2aAt(T),
    I2: T.storyEnd + I2_CUT,
    I3: T.one - 0.35,
    I4: T.galvanic - 0.3,
    I5: T.new - 0.3,
    I6: T.two - 0.3,
    I7: T.sixteen - 0.3,
    I7b: T.overnightEnd + SKY_CUT_LAG,
    I8: T.the - 0.3,
    I9: T.begin - BEGIN_LEAD,
    I10a: T.begin + BEGIN_HOLD,
    I10b: T.begin + I10B_AT,
    I10c: T.begin + I10C_AT,
  };
  return m[s];
}
const SHOTS: Shot[] = ['I1', 'I2a', 'I2', 'I3', 'I4', 'I5', 'I6', 'I7', 'I7b', 'I8', 'I9', 'I10a', 'I10b', 'I10c'];
function shotEnd(T: IntroTimes, s: Shot) {
  const i = SHOTS.indexOf(s);
  return i < SHOTS.length - 1 ? shotStart(T, SHOTS[i + 1]) : T.end;
}

/** a fluorescent tube's stutter as it comes on at t0 */
function tubeOn(t: number, t0: number, dur = BANK_STUTTER) {
  if (t < t0) return 0;
  if (t > t0 + dur) return 1;
  const u = (t - t0) / dur;
  return Math.abs(Math.sin(u * 37 + t0)) > 0.45 ? 0.35 + 0.65 * u : 0.05;
}

const section: CinemaSection = {
  async setup(ctx) {
    const cin = ctx.cin;
    const T = introTimes(ctx);
    const hall = await ShHall.create(cin);
    ctx.group.add(hall.group);
    const log = await ShLog.create(cin, ctx.clock);
    log.group.position.copy(HALL.slots.printer);
    log.group.rotation.y = HALL.slots.printerYaw;
    log.panel.group.position.copy(HALL.slots.panel);
    log.panel.group.rotation.y = HALL.slots.panelYaw;
    ctx.group.add(log.group, log.panel.group);
    // my own cues around the canonical tape: the first tile in the dark, the framing line, the model line
    log.panel.set(FIRST_TILE, FIRST_TILE_AT, 'flicker');
    log.printLine(INTRO.framing, T.goEnd + PRINT_LAG);
    log.printLine(INTRO.modelLine, T.sableEnd + PRINT_LAG);
    log.compile();
    const ext = await Exterior.create(cin);
    ext.group.position.copy(EXT_AT);
    ctx.group.add(ext.group);
    const plate = await RiemannPlate.create(cin);
    plate.group.position.copy(PLATE_AT);
    ctx.group.add(plate.group);
    const hand = await TimerHand.create(cin.envMap);
    ctx.group.add(hand.group);
    // I1's light: the key from the first tile, the rim from the hall's standby LEDs (lit only in I1)
    const key = new THREE.SpotLight(I1_KEY.color, 0, 0, I1_KEY.angle, I1_KEY.penumbra, 2);
    key.position.copy(log.panel.anchor(FIRST_TILE));
    key.target.position.copy(log.anchor('print')).add(I1_KEY.aim);
    const rim = new THREE.SpotLight(I1_RIM.color, 0, 0, I1_RIM.angle, I1_RIM.penumbra, 2);
    rim.position.copy(I1_RIM.pos);
    rim.target.position.copy(log.anchor('paperTop'));
    // the key casts: the printer, its paper and stand throw soft shadows on the room's floor and window wall (the
    // room's floor, front wall and window frame receive them, sh-hall.ts). The renderer's shadow map is on for the
    // film (the outro's office turns it on too); only this light and the office's sun cast
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(I1_KEY.map, I1_KEY.map);
    key.shadow.radius = I1_KEY.soft;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    key.shadow.camera.near = 1.5;
    key.shadow.camera.far = 12;
    const envMats: THREE.MeshStandardMaterial[] = [];
    log.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true; // the paper rack's and the paper's shadows under the troffer's key (I2a-I3)
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !envMats.includes(sm)) {
          sm.userData.env0 = sm.envMapIntensity;
          envMats.push(sm);
        }
      }
    });
    // the tile's reflection in the glass: its mirror image through the glass plane, facing back into the room
    const tileAt = log.panel.anchor(FIRST_TILE);
    const reflMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    reflMat.map = (() => {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 64;
      const c = cv.getContext('2d')!;
      for (const x of [44, 84]) {
        const gr = c.createRadialGradient(x, 32, 2, x, 32, 46);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, 128, 64);
      }
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    })();
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.36), reflMat);
    refl.position.set(tileAt.x, tileAt.y, -tileAt.z);
    refl.visible = false;
    ctx.group.add(refl);
    key.visible = rim.visible = false;
    ctx.group.add(key, key.target, rim, rim.target);
    ST.set(ctx, { hall, log, ext, plate, hand, T, key, rim, envMats, refl });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.log.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { T, hall, log } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const s0 = shotStart(T, shot);
    const s1 = shotEnd(T, shot);
    const u = easeInOutCubic(seg(t, s0, s1));

    // ---- the night: the run starts on "Begin."
    const begun = t >= T.begin;
    const sinceBegin = t - T.begin;
    const wave = begun ? sinceBegin * WAVE_SPEED : 0;
    // (the shot is chosen by the frame's time, so with OPEN_CUT the light switches with the cut, never inside a frame)
    const roomLight = openCut() ? (shot === 'I1' ? 0 : 1) : tubeOn(t, T.a + ROOM_ON_LAG, 0.35);
    const banks = (i: number) => tubeOn(t, T.two + ((T.chipsEnd - T.two) * i) / 9);
    // the timer: set by the hand during I7, then the run clock
    const setU = smooth(seg(t, T.sixteen + HAND_IN + HAND_REACH + FINGER_LAG, T.overnightEnd - 0.1));
    const limit = t < T.sixteen ? 0 : 16 * setU;
    const timer = begun ? runClock(ctx.clock, t) : `${String(Math.round(limit)).padStart(2, '0')}:00:00`;
    const shutter = begun ? clamp01(sinceBegin / 0.06) : 0;
    const flash = hit(t, T.begin, 0.09);

    // I1: the first tile's lamp, eased (the room's light swells with its flicker rather than strobing)
    let tileLit = 0;
    for (let i = 0; i < 4; i++) tileLit += log.panel.level(FIRST_TILE, t - (i * I1_KEY.lag) / 3) / 4;
    // I2a-I3: the same spot moves to the troffer (one shadow-casting light; see TROFFER_KEY)
    const troffer = shot === 'I2a' || shot === 'I2' || shot === 'I3';
    const i5 = shot === 'I5';
    st.key.visible = shot === 'I1' || troffer || i5 || shot === 'I7' || shot === 'I9';
    st.rim.visible = shot === 'I1';
    if (troffer) {
      st.key.position.copy(TROFFER_KEY.pos);
      st.key.target.position.copy(log.anchor('print')).add(TROFFER_KEY.aim);
      st.key.color.set(TROFFER_KEY.color);
      st.key.angle = TROFFER_KEY.angle;
      st.key.penumbra = TROFFER_KEY.penumbra;
      st.key.intensity = TROFFER_KEY.power * roomLight;
    } else if (i5) {
      st.key.position.copy(I5_KEY.pos);
      st.key.target.position.copy(log.panel.anchor('loaded')).add(I5_KEY.aim);
      st.key.color.set(I5_KEY.color);
      st.key.angle = I5_KEY.angle;
      st.key.penumbra = I5_KEY.penumbra;
      st.key.intensity = I5_KEY.power * roomLight;
    } else if (shot === 'I9') {
      st.key.position.copy(HALL.slots.lens).add(CAM_KEY.pos);
      st.key.target.position.copy(HALL.slots.lens);
      st.key.color.set(CAM_KEY.color);
      st.key.angle = CAM_KEY.angle;
      st.key.penumbra = CAM_KEY.penumbra;
      st.key.intensity = CAM_KEY.power;
    } else if (shot === 'I7') {
      const dialAt = hall.anchor('timer');
      st.key.position.copy(dialAt).add(I7_KEY.pos);
      st.key.target.position.copy(dialAt).add(I7_KEY.aim);
      st.key.color.set(I7_KEY.color);
      st.key.angle = I7_KEY.angle;
      st.key.penumbra = I7_KEY.penumbra;
      st.key.intensity = I7_KEY.power;
    } else {
      st.rim.intensity = I1_RIM.power;
      st.key.position.copy(log.panel.anchor(FIRST_TILE));
      st.key.target.position.copy(log.anchor('print')).add(I1_KEY.aim);
      st.key.color.set(I1_KEY.color);
      st.key.angle = I1_KEY.angle;
      st.key.penumbra = I1_KEY.penumbra;
      st.key.intensity = I1_KEY.power * tileLit;
    }
    st.refl.visible = shot === 'I1';
    (st.refl.material as THREE.MeshBasicMaterial).color.set(SH.logGreen).multiplyScalar(I1_REFLECT.gain * tileLit);
    const envK = shot === 'I1' ? I1_ENV.dark + (I1_ENV.lit - I1_ENV.dark) * tileLit : troffer ? TROFFER_KEY.env : 1;
    for (const m of st.envMats) m.envMapIntensity = m.userData.env0 * envK;

    const inExt = shot === 'I4';
    hall.group.visible = !inExt;
    log.group.visible = !inExt;
    log.panel.group.visible = !inExt;
    st.plate.group.visible = shot === 'I8';
    st.ext.group.visible = inExt;

    hall.update(cin, {
      t,
      field: {
        standby: begun ? 1 - smooth(seg(sinceBegin, 0, 1.5)) : 1,
        run: begun ? 1 : 0,
        wave: begun ? { center: HALL.slots.lens, radius: wave, width: 10, glow: WAVE_GLOW } : undefined,
        flash: flash * 0.5,
        breath: 0.2,
        kick: ctx.clock.audio.kickP(t),
      },
      banks,
      stars: { hour: nightHour(ctx.clock, t), open: begun },
      room: { light: roomLight, green: shot === 'I1' ? I1_GREEN.dark + (1 - I1_GREEN.dark) * tileLit : 1, fill: troffer ? TROFFER_KEY.fill : i5 ? I5_KEY.fill : 1 },
      tripod: { release: shot !== 'I7', wind: t < T.begin ? KEY_FROM + (KEY_TURN - KEY_FROM) * easeIO(setU, 1.6, 2.2) : KEY_TURN, shutter, timer, limit: begun ? 16 : limit, hand: nightHour(ctx.clock, t), press: hit(t, T.begin - 0.04, 0.15) * (t > T.begin - 0.04 ? 1 : 0), flash: flash * 0.8 },
      streams: { level: begun ? 1 : 0, open: T.begin, exposure: 2.4, rail: 1, arc: 0.22, rise: 0.08, width: 1.1 },
    });
    if (hall.streams) hall.streams.mat.uniforms.uGain.value = STREAM_GAIN * smooth(seg(sinceBegin, 0, 2.5));
    log.update(t);
    st.ext.update({ dawn: 0, carsT: t - (T.galvanic - 5.2), windows: 1, sign: 1, pxH: cin.pxH });
    st.plate.update({ slide: easeInOutCubic(seg(t, T.the - 0.15, T.the - 0.15 + PLATE_SLIDE)), lamp: 1 });
    // the hand on the timer (I7): in onto the winding key, a turn about the forearm, then away
    const dial = hall.anchor('timer');
    const reach = seg(t, T.sixteen + HAND_IN, T.sixteen + HAND_IN + HAND_REACH) * (1 - seg(t, T.overnightEnd - 0.02, T.overnightEnd - 0.02 + HAND_LEAVE));
    const pinch = smooth(seg(t, T.sixteen + HAND_IN + HAND_REACH * 0.62, T.sixteen + HAND_IN + HAND_REACH + FINGER_LAG)) * (1 - smooth(seg(t, T.overnightEnd - 0.12, T.overnightEnd + 0.14)));
    const wind = KEY_FROM + (KEY_TURN - KEY_FROM) * easeIO(setU, 1.6, 2.2);
    st.hand.update(TimerHand.keyFrom(dial), { reach, turn: wind, pinch, visible: shot === 'I7', t });

    // ---- camera
    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 35;
    let aperture = 0.01;
    let focus: number | undefined;
    if (shot === 'I1') {
      const c = CAM.I1[k];
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = I1_APERTURE;
      focus = pos.distanceTo(st.log.anchor('print'));
    } else if (shot === 'I2a' || shot === 'I2' || shot === 'I3') {
      const c: { a: THREE.Vector3; b: THREE.Vector3; up: number[]; fov: number; tx?: number[]; ap?: number } = CAM[shot][k];
      const pr = log.anchor('print');
      const up = lerp(c.up[0], c.up[1], u);
      const tx = c.tx ? lerp(c.tx[0], c.tx[1], u) : 0;
      pos = pr.clone().add(c.a.clone().lerp(c.b, u));
      tgt = pr.clone().add(V3(tx, up, 0));
      fov = c.fov;
      aperture = c.ap ?? 0.006;
      focus = pos.distanceTo(tgt);
    } else if (shot === 'I4') {
      const a = EXT.cams.park[k];
      const b = EXT.cams.door[k];
      const v = easeInOutCubic(seg(t, s0, s1 + 1.2));
      pos = a.pos.clone().lerp(b.pos, v * 0.35).add(EXT_AT);
      tgt = a.tgt.clone().lerp(b.tgt, v * 0.35).add(EXT_AT);
      fov = lerp(a.fov, b.fov, v * 0.35);
      aperture = 0.03;
      focus = pos.distanceTo(EXT_AT.clone().add(V3(4, 2, 4)));
    } else if (shot === 'I5') {
      const c = CAM.I5[k];
      pos = c.a.clone().lerp(c.b, u);
      // aim a little below the SABLE LOADED tile so the panel sits in the upper frame, clear of the read-along
      // (9:16: on its column alone, the next column just past the frame's right edge: I5_P)
      tgt = log.panel.anchor('loaded').add(P ? V3(I5_P.dx, -0.42, 0) : V3(0, -0.12, 0));
      fov = P ? I5_P.fov : c.fov;
      aperture = 0.01;
    } else if (shot === 'I6') {
      const c = CAM.I6[k];
      const v = easeInOutCubic(seg(t, s0, s1 + 0.6));
      pos = c.a.clone().lerp(c.b, v);
      tgt = c.ta.clone().lerp(c.tb, v);
      fov = c.fov;
      aperture = 0.02;
      focus = 18;
    } else if (shot === 'I7') {
      const c = CAM.I7[k];
      pos = dial.clone().add(c.off).add(V3(0, 0, 0.04 * u));
      tgt = dial.clone().add(V3(-0.02, c.up, 0));
      st.hand.light(pos, tgt);
      fov = c.fov;
      aperture = 0.004;
      focus = pos.distanceTo(dial);
    } else if (shot === 'I7b') {
      const c = CAM.I7b[k];
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.01;
      focus = 20;
    } else if (shot === 'I8') {
      const c = CAM.I8[k];
      pos = PLATE_AT.clone().add(c.a.clone().lerp(c.b, u));
      tgt = PLATE_AT.clone().add(c.tgt);
      // on "famous" the lens drifts toward the gold line
      tgt.lerp(st.plate.anchor('line'), 0.35 * smooth(seg(t, T.famous, T.mathematicsEnd)));
      fov = c.fov;
      aperture = 0.008;
      focus = pos.distanceTo(PLATE_AT);
    } else if (shot === 'I9') {
      const c = CAM.I9[k];
      const lens = HALL.slots.lens;
      pos = lens.clone().add(c.a.clone().lerp(c.b, u));
      tgt = lens.clone().add(V3(0, -0.02, 0));
      fov = c.fov;
      aperture = 0.006;
      focus = pos.distanceTo(lens);
    } else {
      const c = CAM[shot][k];
      pos = c.a.clone().lerp(c.b, u);
      tgt = c.tgt.clone();
      fov = c.fov;
      aperture = 0.016;
      focus = shot === 'I10c' ? pos.distanceTo(HALL.slots.tripod) : 12;
    }
    // (no handheld shake: the frame holds still; the shutter's click is the flash)
    cin.shot(pos, tgt, { fov, aperture, focus });

    // ---- grade: the log's world is clean and cool; the exposure gets grain and red halation
    const logWorld = shot === 'I1' || shot === 'I2a' || shot === 'I2' || shot === 'I3' || shot === 'I5';
    if (logWorld) gradeLog(cin, { exposure: shot === 'I1' ? 0.9 : shot === 'I5' ? 0.9 : 0.58 });
    else gradeExposure(cin, { exposure: shot === 'I4' ? 1.1 : 1.0, toe: shot === 'I7' ? HALL_NIGHT.toeClose : undefined }); // I7: the close shot keeps its blacks
    if (shot === 'I8') {
      cin.grade.grain = 0.06;
      cin.grade.halation = 0.35;
    }
    if (shot === 'I4') cin.grade.halation = 0.45;
    // I7: the hand in close-up: its own overrides of the film's look (HAND_LOOK, look.ts; `&hand10=0` = before)
    if (shot === 'I7') Object.assign(cin.grade, handLook());
    cin.grade.flash = flash * 0.85;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    const fade = (a: number, b: number) => smooth(seg(t, a, a + 0.3)) * (1 - smooth(seg(t, b - 0.3, b)));
    const capY = P ? 0.12 : 0.13;
    if (shot === 'I4') drawCaption(cin, INTRO.galvanic, { id: 'sixteen/intro/cap-galvanic', y: capY, a: fade(T.labs, shotEnd(T, 'I4')), frame: 1 });
    if (shot === 'I5') drawCaption(cin, INTRO.sable, { id: 'sixteen/intro/cap-sable', y: capY, a: fade(T.sable, shotEnd(T, 'I5')), frame: 2 });
    if (shot === 'I6') drawCaption(cin, INTRO.chips, { id: 'sixteen/intro/cap-chips', y: capY, a: fade(T.thousand, shotEnd(T, 'I6')), frame: 3 });
    // I7: the caption sits in the top right, clear of the hand coming down from the top left (sweep 7: centred,
    // it covered the hand's palm and wrist as it pinched the key); I7b takes it back to the centre at the cut
    if (shot === 'I7' || shot === 'I7b') drawCaption(cin, INTRO.shutter, { id: 'sixteen/intro/cap-shutter', y: capY, a: fade(T.hours, shotEnd(T, 'I7b')), frame: 4, ...(shot === 'I7' ? I7_CAPTION[P ? 'p' : 'l'] : {}) });
    if (shot === 'I8') drawCaption(cin, INTRO.riemann, { id: 'sixteen/intro/cap-riemann', y: capY, a: fade(T.famous, shotEnd(T, 'I8')), frame: 5 });
    if (shot === 'I10a') drawCaption(cin, INTRO.light, { id: 'sixteen/intro/cap-light', y: capY, a: fade(T.begin + 1.4, T.begin + I10B_AT), frame: 6 });
    // the run clock, from "Begin." on
    if (t >= T.begin && (shot === 'I10a' || shot === 'I10b' || shot === 'I10c')) {
      const a = smooth(seg(t, T.begin + 0.8, T.begin + 1.3));
      drawTag(cin, SHARED.hourLabel(runClock(ctx.clock, t)), cin.W - 64, 64 + (P ? 30 : 24), { id: 'sixteen/intro/run-clock', a, align: 'right' });
    }
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...VOICES };
    const s = shotAt(st.T, t);
    const lp = LYRIC_PLACE[s];
    // I5 (landscape): the panel fills the right of frame; the read-along sits on the dark wall at its left
    if (s === 'I5' && !P) return { ...VOICES, place: 0.62, x: I5_LYRIC_X, align: 'center', width: I5_LYRIC_W };
    // I8: THE LOG's line on its own torn strip of green-bar paper over the lit plate (sweep 7, eighth pass: on the
    // ledger's soft scrim the unsung words sat grey on the plate's engraved foot and read weakly)
    if (s === 'I8') return { ...VOICES, voices: { ...VOICES.voices, spoken: I8_SPOKEN }, place: P ? lp.p : lp.l };
    return { ...VOICES, place: P ? lp.p : lp.l };
  },
};
export default section;
void gradeExposure;
