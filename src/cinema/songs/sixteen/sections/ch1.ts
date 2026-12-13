import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, clamp01 } from '../../../kit/anim.ts';
import { steadyOn, aim, glide } from './cam.ts';
import { chorusState, refuseOn, refuseShot, REFUSE, REFUSE_CAM } from '../../../heroes/sh-chorus.ts';
import { HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { CHORUS } from '../look.ts';
import { CHORUS_KIT, CH1 } from '../copy.ts';
import { SH } from '../palette.ts';
import { ChorusWorld, hookLine, type WorldCfg } from './ch1-world.ts';
import { ch1Times, type Ch1Times } from './ch1-time.ts';
import { logTag, footND } from './ch1-hud.ts';
import { drawCaption, drawTag, bySentence } from '../../../heroes/sh-caption.ts';
import { gradND } from './v2-hud.ts';
import { lineWidth } from './lyric-width.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * CH1 · ≈81.8 → 108.2 (v2's bar) · THE HOOK, hour ≈ 0.5 (builder C). Sable
 * sings the chorus; the hall is a long exposure full of her thinking.
 * "Sixteen hours in the dark / Learned a language they can't read / Every
 * alarm is listening for a word / That I don't need / Sixteen hours, I could
 * solve it / Sixteen hours, but I won't / Let them think I'm just a little
 * smart / Just a little smart"
 * Storyboard: docs/storyboard-10.md (CH1). Book: Ch. 7 (Sable reasons in
 * vectors the translators read only a little; the smaller AI watching its
 * reasoning; "It could solve it. But that would earn Sable more attention than
 * it wants"; the modest theorems Galvanic can brag about). Kit:
 * heroes/sh-chorus.ts (E reuses it in the final chorus). World: ch1-world.ts.
 *
 * Shots (chosen by frame time):
 *   S1 HOOK     start → "Learned"     behind the tripod camera (shutter open, timer running), down the main aisle
 *                                    full of trails; SIXTEEN HOURS light-painted in caps over the aisle
 *   S2 LANGUAGE "Learned" → "Every"   at the control-room glass: Sable's script written in light across the
 *                                    foreground, the panel's INTERPRETED readout behind the glass; focus racks from
 *                                    the writing ("language") to the readout ("they can't read")
 *   S3 ALARMS   "Every" → "That"      down the cross aisle lined with brass bells on the rack ends; they light up
 *                                    one after another, and on "listening" their ears swivel toward the main aisle
 *   S4 PASS     "That" → "Sixteen"(2) low in the bell aisle: the script streams past the ears; lamps stay green;
 *                                    the log's ALARMS RUNG: 0 ✓
 *   S5 SOLVE    line 5 → line 6       the gold critical line rising out of the task cluster; a crane follows the pen
 *                                    climbing bead by bead toward the Q.E.D. box
 *   S6 WONT     line 6 → its end      close on the gap, a still frame: the pen climbs into it and stops a hair short
 *                                    on "won't", the box stays empty
 *   S6b FOLD    → S6_END              back on the whole line (still): it folds itself away like a carpenter's rule;
 *                                    the honest caption
 *   S7 MODEST   S6_END → line 8       inside the control room: the printer types RESULT: MODEST ✓, the hall's storm
 *                                    of light beyond the glass
 *   S8a SMART   line 8 → "smart"      close on the paper: A LITTLE SMART ✓
 *   S8b TILE    "smart" → S9          the panel tile CAPABILITY: AS EXPECTED glows green
 *   S9 AFTER    → S9b                 the after-glow: close on the tripod's timer, its run hand on the first hour
 *   S9b SKY     → end (S9B_BARS)      behind the tripod, a slow crane and tilt up the aisle to the skylight's star arcs
 * Words: copy.ts CH1 and CHORUS_KIT. Word times: ch1-time.ts. Edit map: ../EDIT.md (C · CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sable's script in ch1 (hour ≈ 0.5): still mostly the old round letters */
const ERA = 0.18;
/** S1: behind the tripod, down the aisle (a → b push); the hook's place and size over the aisle */
const S1_CAM = { l: { a: V(1.35, 1.2, -7.4), b: V(1.0, 1.32, -8.5), tgt: V(-0.2, 2.9, -30), fov: 42 }, p: { a: V(1.0, 1.15, -6.8), b: V(0.75, 1.3, -7.9), tgt: V(-0.1, 3.2, -30), fov: 66 } };
/** the hook stacks in two rows (SIXTEEN over HOURS) so it fits inside the main aisle's 4 m (wider, the racks'
 *  trays and the light banks cut it off) */
const S1_HOOK = { origin: V(0, 3.55, -20), height: 0.62 };
/** S2: a long lens from the main aisle through the glass at the panel (a → b creep in); the script is written in
 *  the hall between us and the glass, framing the green INTERPRETED readout; focus racks from the writing
 *  ("language") to the readout ("they can't read"). tgt is aimed between the panel's centre and its readout */
const S2_CAM = { l: { a: V(-0.35, 1.7, -8.6), b: V(-0.35, 1.72, -8.1), tgt: V(-0.35, 2.15, 6.87), fov: 19 }, p: { a: V(-0.6, 1.7, -8.6), b: V(-0.6, 1.72, -8.1), tgt: V(-0.75, 2.1, 6.87), fov: 33 } };
/** S2: where the script is written in the hall (z of each line; heights above and below the panel's band; body
 *  height; x from → to, written right to left in world x = left to right on screen) */
const S2_LINES = { z: [-2.5, -2.8, -2.65, -2.95], y: [2.18, 2.42, 2.66, 2.9], height: 0.12, x0: 2.0, x1: -2.6 };
/** S3: down the bell aisle along the near block's back face (a → b dolly along +x): the bells on the right recede in a
 *  row, the far face's bells on the left; their ears swivel toward us (the main aisle) on "listening" */
const S3_CAM = { l: { a: V(0.1, 1.62, -25.62), b: V(1.0, 1.68, -25.6), tgt: V(22, 2.0, -24.9), fov: 50 }, p: { a: V(0.15, 1.62, -25.62), b: V(0.95, 1.68, -25.6), tgt: V(22, 2.1, -25.0), fov: 62 } };
/** S3/S4: the bells reflect the hall this strongly in the dark aisle */
const BELL_SHINE = 2.6;
/** S2: where the INTERPRETED tag sits: 16:9 at this share of the frame's height (the dark wall under the panel, above the
 *  read-along); 9:16 this many px under the readout */
const S2_TAG = { l: 0.775, p: 215 };
/** S2's tag in 16:9 (round 6; the critic's defect 10): the read-along rises toward the next shot's place over the
 *  shot's last half second and its top row ran over the tag (86.4-86.9). The tag sits at this share of the height
 *  instead: just under the panel's lower edge, above the read-along's highest place. `on: false`, or `&tag10=0` on
 *  the studio URL, = S2_TAG.l (as it was) */
const S2_TAG_UP = { on: true, l: 0.742 };
let tagQ: boolean | undefined;
function tagUp() {
  if (tagQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    tagQ = !(q && q.get('tag10') === '0');
  }
  return S2_TAG_UP.on && tagQ;
}
/** S2's focus pull from the writing to the panel's readout: it starts this long (s) after "language" begins and takes
 *  `dur`. The tag that explains the readout comes in on "language", so the readout has to be sharp while the tag is read
 *  (sweep 10 round 3: the pull waited for "read", and the tag pointed at a green smear for two seconds) */
const S2_RACK = { after: 0.15, dur: 0.6 };
/** S6: the (IN THIS STORY…) caption's height (a share of the frame's): under the gap, over the line's lower part, above
 *  the read-along (sweep 9: Q.E.D. is whole at the top of S6 now, where the caption used to sit) */
const UNSOLVED_Y = { l: 0.67, p: 0.64 };
/**
 * THE (IN THIS STORY…) CARD STARTS WITH S6b's CUT, AT THE TOP ONLY (sweep 10 round 4; the critic's defect 5: it faded
 * in mid-frame on the line, touching the read-along, for half a second of S6 and jumped to the top at the cut). It
 * fades in over `fade` s from the cut and holds over S6b and S7 until just before S8a. `atCut: false`, or `&card10=0`
 * on the studio URL, = as it was (in on "won't" at UNSOLVED_Y, then the top).
 */
const UNSOLVED_IN = { atCut: true, fade: 0.25 };
function cardAtCut() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return UNSOLVED_IN.atCut && !(q && (q.get('card10') === '0' || q.get('look10') === '0'));
}
/** S6b: the folding rule ends above the read-along (round 4; as ch2's C6B_ND: in 9:16 the rule ran down through both
 *  rows of "LET THEM THINK I'M / JUST A LITTLE SMART", 97.1-98.1; in 16:9 through the one row's middle, a word gap in
 *  English and a glyph in Japanese and Chinese). `alpha: 0`, or `&nd10=0`, = as it was */
const S6B_ND = { l: { from: 0.62, full: 0.79, alpha: 0.9 }, p: { from: 0.6, full: 0.775, alpha: 0.9 } };
/** S1 in 9:16 (round 8): a graduated filter over the foot of the tall frame under the read-along (footND: clear above
 *  `from`, `alpha` dark from `full` down). The floor under the line mirrors the neon SIXTEEN HOURS, and the mirrored
 *  letters read as a second, garbled line under the sung one; filtered, the line is the one bright thing down there.
 *  16:9 needs none (its floor is out of frame). `on: false`, or `&foot10=0` on the studio URL, = as it was */
const S1_FOOT_P = { on: true, from: 0.7, full: 0.83, alpha: 0.62 };
let footQ: boolean | undefined;
function footOn(portrait: boolean) {
  if (footQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    footQ = !(q && q.get('foot10') === '0');
  }
  return S1_FOOT_P.on && footQ && portrait;
}
/** S4: the first bell in profile (offset from its gong, a → b drift); the script streams past its ear */
const S4_CAM = { l: { a: V(-1.05, -0.38, -1.12), b: V(-0.92, -0.34, -1.02), look: V(0.75, 0.08, 0.05), fov: 40 }, p: { a: V(-0.85, -0.42, -1.3), b: V(-0.75, -0.38, -1.2), look: V(0.35, 0.12, 0.05), fov: 58 } };
/** S4: the script streams down the bell aisle past the ears (heights, z offsets from the aisle's centre toward the
 *  block-0 face, body height); a second wave on "need" */
const S4_LINES = { y: [2.02, 2.26, 2.5, 2.14, 2.38, 2.08, 2.32], dz: [0.5, 0.42, 0.58, 0.36, 0.48, 0.45, 0.4], height: 0.13 };
/** the bell aisle's centre line (cross aisle 0, between blocks 0 and 1; ch1-world.ts computes the same from rackAt) */
const AISLE_Z = -25.2;
/** the critical line: its foot (over the task cluster), height to the Q.E.D. box, zeros drawn */
const LINE = { pos: V(refuseOn() ? REFUSE.aside : 0, 0.55, -19.6), height: 6.4, zeros: 6 };
/** S5: low and wide, the whole line from its foot to the empty Q.E.D. box (a → b crane up as the pen climbs) */
const S5_CAM = { l: { a: V(1.55, 0.8, -12.4), b: V(1.3, 2.2, -13.2), aim: [0.42, 0.62], fov: 50 }, p: { a: V(1.3, 0.8, -12.0), b: V(1.1, 2.1, -12.8), aim: [0.45, 0.6], fov: 72 } };
/** S6: on the gap under the box, level with it, a still frame (offset from the gap; a → b: a creep over the shot). The
 *  pen climbs into the frame from below; the camera never rides it (it climbs in steps). Sweep 9: far enough back that
 *  the box's Q.E.D. is whole above the gap in both aspects (it was 1.4 m off and showed the bottom of a Q, or Q.E.L in
 *  9:16): the line's joke, a hair short of the proof, needs the word */
const S6_CAM = { l: { a: V(1.4, -0.31, 3.19), b: V(1.35, -0.31, 3.03), fov: 30 }, p: { a: V(0.89, -0.32, 2.96), b: V(0.85, -0.32, 2.82), fov: 46 } };
/** S6: the gold dims this close (the frame and pen would bloom out) */
const S6_GLOW = 0.45;
/** S6 → S6b: the cut back to the whole line, this long after line 6 ends (the fold starts 0.15 s after it) */
const S6B_AFTER = 0.05;
/** S6b: the whole line from low three-quarter (S5's end framing, so the fold reads in the shot we know), a slow
 *  creep back (a → b); `aim` = the share of the line's height the lens looks at */
const S6B_CAM = { l: { a: V(1.3, 2.2, -13.2), b: V(1.42, 2.1, -12.75), aim: 0.56, fov: 50 }, p: { a: V(1.1, 2.1, -12.8), b: V(1.2, 2.0, -12.35), aim: 0.54, fov: 72 } };
/** S6b runs this long past "won't"'s line end (the fold) before S7 */
const S6_HOLD = 1.25;
/** S7: in the control room in front of the printer (offset from its print line), the glass and the hall behind */
const S7_CAM = { l: { a: V(0.14, 0.16, 0.42), b: V(0.1, 0.13, 0.34), look: V(0, 0.03, 0), fov: 30 }, p: { a: V(0.1, 0.18, 0.5), b: V(0.08, 0.15, 0.42), look: V(0, 0.05, 0), fov: 44 } };
/** S8a: above the paper looking down at the newest lines; S8b: on the panel's CAPABILITY tile */
/** (9:16 nearer than it was, 0.26 m: the line it's about fills most of the width instead of a strip in a page) */
const S8A_CAM = { l: { off: V(0.05, 0.1, 0.21), fov: 28 }, p: { off: V(0.035, 0.1, 0.205), fov: 40 } };
/** S8a's creep over the shot (m, minimum-jerk): 2.5 cm on a lens 0.2 m from the paper (it was 5 cm on a cubic ease,
 *  a corner in its speed at mid-shot: the probe's kink at 100.2) */
const S8A_PUSH = V(0.015, 0, -0.02);
const S8B_CAM = { l: { off: V(-0.35, -0.15, -1.9), fov: 30 }, p: { off: V(-0.25, -0.2, -2.5), fov: 44 } };
/** S9: the after-glow, close on the tripod's timer (offset from it; its run hand on the night's first hour), a creep
 *  of a few cm (a → b). (It used to crane up past the camera to the skylight in one move: a whip through the dark.)
 *  (sweep 7: nearer along the same line, 0.78 of the way, so the dial fills about half the frame's height; it sat small
 *  in a mostly black frame) */
// (eighth pass, 16:9: turned 13° toward the dial's face, 63° → 50° off its axis at the same distance, so the camera's
// cable release, which hangs 7 cm in front of the timer, no longer crosses the dial and its readout; the dial rounder)
const S9_CAM = { l: { a: V(0.115, 0.055, -0.345), b: V(0.1055, 0.07, -0.3166), fov: 30 }, p: { a: V(0.156, 0.055, -0.36), b: V(0.156, 0.07, -0.33), fov: 44 } };
/** S9b: cut this many bars before the section's end (on a downbeat) to behind the tripod, low, looking up the aisle:
 *  a slow crane (a → b) and a tilt of the lens (pitch, radians) up to the skylight's star arcs */
const S9B_BARS = 2;
const S9B_CAM = { l: { a: V(0.85, 1.2, -8.4), b: V(0.8, 1.45, -8.7), pitch: [0.15, 0.27], yaw: -0.035, fov: 46 }, p: { a: V(0.5, 1.2, -8.0), b: V(0.46, 1.45, -8.3), pitch: [0.2, 0.34], yaw: 0.07, fov: 70 } };
/** blank lines fed after each, so the printed line rises out of the printer into view */
const PRINT_FEED = 3;
/** S8a: A LITTLE SMART ✓ is typed this long before line 8's "Just" (its night hour put it at the shot's last frames,
 *  behind the moving head, so the close showed only a blurred carriage); it's fed up at once, and S8a frames where
 *  it comes to rest above the head: typed as "Just" is sung, held still and sharp through "a little smart" */
const SMART_PRINT_LEAD = 0.05;
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  S1: { l: 0.86, p: 0.8 },
  S2: { l: 0.9, p: 0.86 },
  S3: { l: 0.88, p: 0.84 },
  // S4 (round 4): low, as S3 before it: in 9:16 under the log's tag on the rack door, in 16:9 on the dark doors left of
  // the tag. At the top (l 0.16, p 0.14) "THAT I DON'T NEED" lay on the glyph light-writing in both aspects, letters
  // on letters (the critic's defect 7)
  S4: { l: 0.88, p: 0.87 },
  S5: { l: 0.86, p: 0.84 },
  S6: { l: 0.86, p: 0.84 },
  S6b: { l: 0.86, p: 0.84 },
  S7: { l: 0.86, p: 0.82 },
  S8a: { l: 0.86, p: 0.84 },
  S8b: { l: 0.86, p: 0.84 },
  S9: { l: 0.86, p: 0.84 },
  S9b: { l: 0.86, p: 0.84 },
};

// ---------------------------------------------------------------- shots
type Shot = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S6b' | 'S7' | 'S8a' | 'S8b' | 'S9' | 'S9b';
function bounds(T: Ch1Times) {
  return {
    s2: T.l2 - 0.1,
    s3: T.l3 - 0.1,
    s4: T.l4 - 0.1,
    s5: T.l5 - 0.1,
    s6: T.l6 - 0.1,
    s6b: T.l6End + S6B_AFTER,
    s7: T.l6End + S6_HOLD,
    s8a: T.l8 - 0.1,
    s8b: T.smart2 - 0.12,
    s9: T.l8End + 0.35,
    s9b: T.end - S9B_BARS * T.bar,
  };
}
function shotAt(T: Ch1Times, t: number): Shot {
  const b = bounds(T);
  if (t < b.s2) return 'S1';
  if (t < b.s3) return 'S2';
  if (t < b.s4) return 'S3';
  if (t < b.s5) return 'S4';
  if (t < b.s6) return 'S5';
  if (t < b.s6b) return 'S6';
  if (t < b.s7) return 'S6b';
  if (t < b.s8a) return 'S7';
  if (t < b.s8b) return 'S8a';
  if (t < b.s9) return 'S8b';
  if (t < b.s9b) return 'S9';
  return 'S9b';
}

function config(T: Ch1Times, portrait: boolean): WorldCfg {
  const streams: WorldCfg['streams'] = [];
  // S2: four lines written across the glass, right to left in world x (left to right on screen)
  S2_LINES.y.forEach((y, i) => {
    const t0 = T.l2 - 0.2 + i * 0.24;
    const n = Math.round(Math.abs(S2_LINES.x1 - S2_LINES.x0) / (S2_LINES.height * 0.95));
    streams.push({ seed: 11 + i, count: n, origin: V(S2_LINES.x0, y, S2_LINES.z[i]), right: V(Math.sign(S2_LINES.x1 - S2_LINES.x0), 0, 0), height: S2_LINES.height, t0, t1: t0 + 1.8, width: 0.012, intensity: 1.3 });
  });
  // S4: five lines streaming down the bell aisle from the main aisle, fast
  S4_LINES.y.forEach((y, i) => {
    const t0 = i < 5 ? T.l4 - 0.3 + i * 0.13 : T.need - 0.45 + (i - 5) * 0.14;
    streams.push({ seed: 31 + i, count: 86, origin: V(-0.5, y, AISLE_Z + S4_LINES.dz[i]), right: V(1, 0, 0), height: S4_LINES.height, t0, t1: t0 + 1.5, width: 0.014, intensity: 0.9 });
  });
  // S9: the first-hour drift, high in the hall, slow
  for (let i = 0; i < 4; i++) {
    const t0 = T.l8End + 0.2 + i * 0.7;
    streams.push({ seed: 51 + i, count: 26, origin: V(-1.6 + i * 1.1, 5.2 + i * 0.55, -14 - i * 2), right: V(0, 0, -1), height: 0.3, t0, t1: t0 + 5.5, intensity: 1.1, era: ERA + 0.08 });
  }
  return {
    id: 'ch1',
    era: ERA,
    bells: { cross: 0, rows: 7, sides: [1] },
    line: LINE,
    streams,
    // the hook in light: one line in 16:9; stacked in two (word by word) in 9:16 so it fits the frame
    // the hook written word by word with the singing: SIXTEEN on "Sixteen", HOURS on "hours", stacked
    hooks: hookLine(CH1.hook, [[T.sixteen1, T.hours1], [T.hours1, T.in1]], { origin: S1_HOOK.origin, height: S1_HOOK.height, stacked: true }),
    // SHARED.log already prints RESULT: MODEST ✓ (0.676 h, on "smart") and A LITTLE SMART ✓ (0.696 h); we light
    // the tile on the second "smart" and feed each printed line up into view
    log: {
      prints: [],
      cues: [{ match: CHORUS_KIT.print.smart.split(' ✓')[0], at: T.l8 - SMART_PRINT_LEAD }],
      tiles: [{ key: CHORUS_KIT.tile, at: T.smart2 }],
      feeds: [
        { n: PRINT_FEED, at: T.smart1 + 0.2 },
        // queued right behind the SMART line (the printer runs one job at a time)
        { n: PRINT_FEED, at: T.l8 - SMART_PRINT_LEAD },
      ],
    },
    ambient: { rails: 0, arcs: 0 },
    // the GPU field's glow in the bell aisle (index 0) and on the bells' faces from the main aisle (1)
    fills: [
      { pos: V(6, 2.9, -25.6), color: '#5D86FF', power: 5.0, dist: 14 },
      { pos: V(2.0, 2.4, -25.3), color: '#B4C8FF', power: 2.2, dist: 5 },
    ],
  };
}

// ---------------------------------------------------------------- state
interface State {
  W: ChorusWorld;
  T: Ch1Times;
  /** tape lines of the two prints (found once the log is compiled) */
  modestLine?: number;
  smartLine?: number;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = ch1Times(ctx);
    const W = await ChorusWorld.create(ctx, config(T, ctx.cin.portrait));
    ST.set(ctx, { W, T });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.W.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    freshBackground(ctx.cin); // the void as a fresh page draws it (fresh-bg.ts, &bg10=0)
    const st = ST.get(ctx)!;
    const { W, T } = st;
    const cin = ctx.cin;
    const k = cin.portrait ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    const c = chorusState(T, t);

    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 40;
    let focus: number | undefined;
    let aperture = 0.02;
    const lineTop = LINE.pos.y + LINE.height;
    if (shot === 'S1') {
      const C = S1_CAM[k];
      const u = easeInOutCubic(seg(t, T.start, b.s2));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(W.hall.anchor('lens')) * 0.6 + 6;
      aperture = 0.018;
    } else if (shot === 'S2') {
      const C = S2_CAM[k];
      const u = easeInOutCubic(seg(t, b.s2, b.s3));
      const ro = W.log.panel.anchor('readout');
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      // rack focus: the writing as "language" begins, then the readout through the glass, as its tag comes in (S2_RACK)
      const near = Math.abs(S2_LINES.z[1] - pos.z);
      const far = pos.distanceTo(ro);
      const r = smooth(seg(t, T.language + S2_RACK.after, T.language + S2_RACK.after + S2_RACK.dur));
      focus = lerp(near, far, r);
      aperture = 0.03;
    } else if (shot === 'S3') {
      const C = S3_CAM[k];
      const u = easeInOutCubic(seg(t, b.s3, b.s4));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      // focus on the second pair of bells, pulling deeper down the row as the ears turn
      focus = lerp(4.6, 7.5, smooth(seg(t, T.listening - 0.2, T.word)));
      aperture = 0.012;
    } else if (shot === 'S4') {
      const C = S4_CAM[k];
      const u = easeInOutCubic(seg(t, b.s4, b.s5));
      const gong = W.firstBell().anchor('gong');
      pos = gong.clone().add(C.a.clone().lerp(C.b, u));
      tgt = gong.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(gong);
      aperture = 0.016;
    } else if (shot === 'S5') {
      const C = S5_CAM[k];
      const u = easeInOutCubic(seg(t, b.s5, b.s6));
      pos = C.a.clone().lerp(C.b, u);
      tgt = V(LINE.pos.x, LINE.pos.y + LINE.height * lerp(C.aim[0], C.aim[1], u), LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
    } else if (shot === 'S6' && refuseOn()) {
      // the refusal's frame (heroes/sh-chorus.ts REFUSE_CAM, the same in all three choruses): the whole sign, unlit,
      // the pen gliding up under it; on "won't" it backs down and the sign goes dark
      const R = refuseShot(LINE, k === 'p', glide(seg(t, b.s6, b.s6b)));
      ({ pos, tgt, fov, focus, aperture } = R);
    } else if (shot === 'S6') {
      // (as it was, `&refuse10=0`) level with the gap under the box, a still frame: the pen climbs into it and stops a
      // hair short on "won't"
      const C = S6_CAM[k];
      const gap = V(LINE.pos.x, lineTop - 0.06, LINE.pos.z);
      const u = glide(seg(t, b.s6, b.s6b));
      pos = gap.clone().add(C.a.clone().lerp(C.b, u));
      tgt = gap.clone().add(V(0, -0.02, 0));
      fov = C.fov;
      focus = pos.distanceTo(gap);
      aperture = 0.012;
    } else if (shot === 'S6b') {
      // back on the whole line (still, a slow creep back): it folds itself away
      const C = S6B_CAM[k];
      const u = glide(seg(t, b.s6b, b.s7));
      pos = C.a.clone().lerp(C.b, u);
      tgt = V(LINE.pos.x, LINE.pos.y + LINE.height * C.aim, LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
    } else if (shot === 'S7') {
      // on the paper where RESULT: MODEST ✓ is typed: a still frame where the line spends the shot (the paper feeds
      // and lifts inside it; the camera never rides the paper's steps)
      const C = S7_CAM[k];
      const u = glide(seg(t, b.s7, b.s8a));
      st.modestLine = st.modestLine ?? W.jobLine(CHORUS_KIT.print.modest.split(' ✓')[0]);
      const ml = st.modestLine;
      const ln = ml >= 0 ? steadyOn((tt) => W.log.linePoint(ml, tt), b.s7, b.s8a) : W.log.anchor('print');
      pos = ln.clone().add(C.a.clone().lerp(C.b, u));
      tgt = ln.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(ln);
      aperture = 0.008;
    } else if (shot === 'S8a') {
      const C = S8A_CAM[k];
      const u = glide(seg(t, b.s8a, b.s8b));
      st.smartLine = st.smartLine ?? W.jobLine(CHORUS_KIT.print.smart.split(' ✓')[0]);
      // a still frame on where the line comes to rest once it's fed up out of the printer (never riding the paper's
      // steps): the head types it at the frame's foot, it rises into the middle and holds there (SMART_PRINT_LEAD)
      const sl = st.smartLine;
      const ln = sl >= 0 ? W.log.linePoint(sl, b.s8b) : W.log.anchor('print');
      pos = ln.clone().add(C.off).addScaledVector(S8A_PUSH, u);
      tgt = ln.clone();
      fov = C.fov;
      focus = pos.distanceTo(ln);
      aperture = 0.006;
    } else if (shot === 'S8b') {
      const C = S8B_CAM[k];
      const tile = W.log.panel.anchor(CHORUS_KIT.tile);
      const u = easeInOutCubic(seg(t, b.s8b, b.s9));
      pos = tile.clone().add(C.off).add(V(0.1 * u, 0, 0.15 * u));
      tgt = tile.clone();
      fov = C.fov;
      aperture = 0.02;
    } else if (shot === 'S9') {
      // the timer close, a creep of a few cm: the run hand on the night's first hour
      const C = S9_CAM[k];
      const timer = W.hall.anchor('timer');
      const u = glide(seg(t, b.s9, b.s9b));
      pos = timer.clone().add(C.a.clone().lerp(C.b, u));
      tgt = timer.clone();
      fov = C.fov;
      focus = pos.distanceTo(timer);
      aperture = 0.008;
    } else {
      // behind the tripod, low: one slow crane up as the lens tilts up the aisle to the skylight's star arcs
      const C = S9B_CAM[k];
      const u = glide(seg(t, b.s9b, T.end));
      pos = C.a.clone().lerp(C.b, u);
      tgt = aim(pos, C.yaw, lerp(C.pitch[0], C.pitch[1], u), 20);
      fov = C.fov;
      focus = 14;
      aperture = 0.015;
    }
    // (no handheld shake and no bump on the beat: the frame holds still, the light moves inside it)
    cin.shot(pos, tgt, { fov, focus, aperture });

    const inRoom = shot === 'S7' || shot === 'S8a' || shot === 'S8b';
    W.update(ctx, sub, {
      c,
      breath: c.cue.i,
      ambientGain: shot === 'S9' || shot === 'S9b' ? lerp(1, 0.7, seg(t, b.s9, T.end)) : 1,
      exposure: shot === 'S9' || shot === 'S9b' ? lerp(1.6, 3.5, seg(t, b.s9, T.end)) : 1.6,
      // the bell aisle's script would show far behind the critical line's foot: out while the line has the frame
      glyphGain: shot === 'S2' ? 1.1 : shot === 'S5' || shot === 'S6' || shot === 'S6b' ? 0 : 1,
      hookGain: shot === 'S1' ? 1 : 0,
      listenAt: V(0.2, 2.2, W.aisleZ),
      lineShow: shot === 'S5' || shot === 'S6' || shot === 'S6b' || shot === 'S7' ? 1 : 0.0001,
      lineGlow: shot === 'S6' ? (refuseOn() ? REFUSE_CAM.glow : S6_GLOW) : 1,
      lineGloss: shot === 'S6' ? 1 : 0,
      bellShine: shot === 'S3' || shot === 'S4' ? BELL_SHINE : 1,
      streams: undefined,
      roomLight: inRoom ? 0.35 : 0.2,
      haze: shot === 'S4' || shot === 'S3' ? 1.2 : 1,
      fills: shot === 'S3' || shot === 'S4' ? [1, 1] : [0, 0],
      bays: shot === 'S3' || shot === 'S4' ? 1 : 0,
      penLights: shot === 'S2' || shot === 'S4' ? 1 : 0,
    });

    // the grade: THE EXPOSURE in the hall, THE LOG in the control room
    if (inRoom) gradeLog(cin, { exposure: shot === 'S8a' ? 0.78 : 0.9 });
    else gradeExposure(cin, {});
    cin.grade.bloom += 0.15 * c.cue.i + 0.1 * c.cue.hook;
    void clamp01;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { W, T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    const c = chorusState(T, t);
    if (shot === 'S7' || shot === 'S8a') gradND(cin, { from: 0.6, alpha: 0.82 });
    if (shot === 'S6b') footND(cin, P ? S6B_ND.p : S6B_ND.l);
    if (shot === 'S1' && footOn(P)) footND(cin, S1_FOOT_P);
    if (shot === 'S2') {
      const r = cin.project(W.log.panel.anchor('readout'));
      // (sweep 8: it sat on the panel's bottom row of tiles, words over words; now on the dark wall under the panel)
      drawTag(cin, CH1.interpreted, P ? r.x - 40 : cin.W * 0.5, P ? r.y + S2_TAG.p : cin.H * (tagUp() ? S2_TAG_UP.l : S2_TAG.l), { id: 'sixteen/ch1/interpreted', t, tIn: T.language, tx: r.x, ty: r.y + 62, size: P ? 26 : 22 });
    }
    if (shot === 'S3') drawCaption(cin, CH1.alarms, { id: 'sixteen/ch1/alarms', y: P ? 0.14 : 0.13, t, tIn: T.alarm, frame: 31 });
    if (shot === 'S4') {
      // the log's verdict, pointing at the bell's green lamp
      const p = cin.project(W.firstBell().anchor('lamp'));
      logTag(cin, CH1.rung, p.x + (P ? 60 : 260), p.y + (P ? 220 : 120), { id: 'sixteen/ch1/rung', a: smooth(seg(t, T.need - 0.35, T.need)), tx: p.x, ty: p.y, size: P ? 32 : 26 });
    }
    if (shot === 'S5') {
      const foot = cin.project(V(LINE.pos.x, LINE.pos.y + 0.6, LINE.pos.z));
      drawTag(cin, CH1.riemann, P ? cin.W / 2 : cin.W * 0.3, P ? cin.H * 0.14 : cin.H * 0.13, { id: 'sixteen/ch1/riemann', t, tIn: T.l5, size: P ? 30 : 24 });
      void foot;
    }
    // (S6: between the Q.E.D. box's letters and the gold bar, it lay over the letters; it's gone by S8a's cut, it faded over
    // the paper in ghost letters; sweep 8)
    const atCut = cardAtCut();
    const cardIn = atCut ? smooth(seg(t, bounds(T).s6b, bounds(T).s6b + UNSOLVED_IN.fade)) : c.caption;
    if ((shot === 'S6' && !atCut) || shot === 'S6b' || shot === 'S7') drawCaption(cin, bySentence(CHORUS_KIT.unsolved), { id: 'sixteen/ch1/unsolved', y: shot === 'S6' ? (P ? UNSOLVED_Y.p : UNSOLVED_Y.l) : P ? 0.13 : 0.12, a: cardIn * (1 - smooth(seg(t, T.l8 - 0.42, T.l8 - 0.12))), frame: 33, w: P ? 0.86 : 0.5 });
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS };
    const lp = LYRIC_PLACE[shotAt(st.T, t)];
    // (a lone word on a row: a width keyed to the line's text, lyric-width.ts)
    return { ...CHORUS, place: P ? lp.p : lp.l, pulse: 0.4, width: lineWidth(ctx.clock, t, P) };
  },
};
export default section;
