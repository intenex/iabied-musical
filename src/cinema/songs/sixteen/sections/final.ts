import * as THREE from 'three';
import { gradND } from './v2-hud.ts';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { softFollow, steadyOn, glide, softMax, softMin } from './cam.ts';
import { chorusState, refuseOn, refuseShot, REFUSE, REFUSE_CAM } from '../../../heroes/sh-chorus.ts';
import { gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { CHORUS } from '../look.ts';
import { SHARED, FINAL, BR } from '../copy.ts';
import { runClock, nightHour } from '../night.ts';
import { ChorusWorld, hookLine, type WorldCfg } from './ch1-world.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';
import { SeedThreads, SeedRiver } from './final-seeds.ts';
import { caption, clockChip } from './br-hud.ts';
import { footND } from './ch1-hud.ts';
import { lineWidth } from './lyric-width.ts';
import { freshBackground } from './fresh-bg.ts';

/**
 * FINAL · ≈202.36 → 223.6 (the outro's bar) · THE HOOK AT HOUR TWELVE, THEN
 * DAWN (builder E). The chorus kit at full power (C's ChorusWorld with the
 * final's config, ch1-world.ts): every trail violet and blue, and now amber
 * seeds threaded through all of it (final-seeds.ts: a repeated thought burns a
 * bead into its trail); the longest row of bells, all silent; the critical
 * line one last time; the printer's modest theorems; the morning report
 * assembling on the panel; the first blue of dawn through the skylight.
 * Storyboard: docs/storyboard-10.md › FINAL. Book: Ch. 7, the run's last hours
 * and the next morning's verdict.
 *
 * Shots (chosen by frame time; line starts from final-time.ts):
 *   F1 HOOK     start → line 2        a crane down out of the roof to the tripod; SIXTEEN HOURS light-painted over
 *                                    the aisle; the star arcs long in the skylight; amber threaded through the racks
 *   F2 LANGUAGE line 2 → line 3       low in the hall, Sable's new script written big across the glass; focus racks
 *                                    to the panel's INTERPRETED readout (≈0.5%) on "read"
 *   F3 ALARMS   line 3 → line 4       from the far end of the long bell aisle (bells on both walls) back toward the
 *                                    main aisle: they light up, their ears turn on "listening"; the script and the
 *                                    seeds pour down the aisle toward us
 *   F4 PASS     line 4 → line 5       close on one bell's LISTEN FOR card and green lamp: violet script and amber seeds
 *                                    stream past; it hears nothing it knows
 *   F5 SOLVE    line 5 → line 6       from the floor under the gold critical line, looking up as the pen climbs
 *   F6 WONT     line 6 → +hold        from above the Q.E.D. box: the pen stops a hair short, the line folds; the
 *                                    printer types RIEMANN HYPOTHESIS: NOT SOLVED on "won't"
 *   F7 MODEST   → line 8              the printer rattles out the modest theorems on "smart"
 *   F8a REPORT  line 8 → +           the panel: the morning report assembles tile by tile (RESULTS: EXCELLENT, NORMAL
 *                                    FOR NEW MODELS), PREPARE FOR RELEASE warming
 *   F8b DAWN    → end                behind the tripod, down the aisle: the first blue of dawn in the skylight
 * Words: copy.ts FINAL, SHARED.morning (the tiles). Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sable's script at hour twelve: entirely the new language */
const ERA = 1;
/** the hall: deep violet, a sparse amber fraction of the LEDs (the seeds everywhere) */
const FIELD = { violet: 1, seeds: 0.22 };
/** dawn through the skylight: a hint from line 5, then the first real blue after the last word (0..1, A's scale) */
const DAWN = { hint: 0.12, end: 0.42 };
/** F1: the crane down out of the roof to behind the tripod (a → b), looking down the aisle (ta → tb); the hook */
/** (it opens on the star arcs in the skylight, long at hour twelve, and tilts down to the aisle as the hook is written) */
const F1 = { l: { a: V(0.9, 1.35, -6.2), b: V(1.15, 1.55, -7.6), ta: V(0, 9.6, -22), tb: V(0, 2.7, -30), fov: 46 }, p: { a: V(0.7, 1.35, -5.8), b: V(0.9, 1.5, -7.0), ta: V(0, 9.8, -20), tb: V(0, 3.0, -30), fov: 66 } };
/** (in 9:16 the hook is written on two lines, SIXTEEN over HOURS, so it fits the narrow frame) */
const F1_HOOK = { origin: V(0, 5.2, -25), height: 1.45, portrait: { y: [6.3, 4.5], height: 1.35 } };
/**
 * F1's HOOK IN 16:9, WHOLE (round 8; the critic's defect 3). The final chorus never showed its title whole: from the
 * lens's place right of the aisle the right-hand racks hid everything after "SIXTEEN HOU" (the hook is 16 m wide,
 * centred on the aisle), and it was written as one string across the whole sung line, so even the part in view was
 * not done until the cut. Now it stands a little smaller and further left, in the dark between the rack tops, whole
 * in the frame, and it is written in step with the singing as ch1's and ch2's are (`hookLine`): SIXTEEN on
 * "Sixteen", HOURS on "hours", whole by "in", a second before the cut.
 *   origin, height   the 16:9 hook's centre and letter height (m); `F1_HOOK`'s are 9:16's and the before
 * `on: false`, or `&hook10=0` on the studio URL, = as it was. 9:16 is not touched (SIXTEEN over HOURS on two rows,
 * whole before its cut).
 */
const F1_HOOK_STEP = { on: true, origin: V(-1.9, 5.2, -25), height: 1.1 };
let hookQ: boolean | undefined;
function hookStepOn() {
  if (hookQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    hookQ = !(q && q.get('hook10') === '0');
  }
  return F1_HOOK_STEP.on && hookQ;
}
/**
 * F1's HOOK IN 16:9 OFF THE READ-ALONG (round 9; critic 9's defect 5). The first strokes of SIXTEEN were written while
 * the crane's tilt still held the hook down on the top of the sung line's first word (202.4-202.9). SIXTEEN now starts
 * `delay` s after "Sixteen" starts, when the hook has risen clear, and is still whole by "hours" (it is written in the
 * shorter time); HOURS as before. 9:16 is not touched.
 * `on: false`, or `&hooklate10=0` on the studio URL, = round 8's F1_HOOK_STEP as it was.
 */
const F1_HOOK_LATE = { on: true, delay: 0.33 };
let hookLateQ: boolean | undefined;
function hookLateOn() {
  if (hookLateQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    hookLateQ = !(q && q.get('hooklate10') === '0');
  }
  return F1_HOOK_LATE.on && hookLateQ;
}
/**
 * F1's HOOK IN 9:16, IN STEP (round 8, second builder). 9:16 wrote SIXTEEN over HOURS as two equal halves of the
 * whole sung line, so the title lagged the singing (SIXTEE while "hours" was sung) and stood whole only on the last
 * frame before the cut. Now each word is written as it is sung, as 16:9's and ch1's and ch2's are: SIXTEEN on
 * "Sixteen", HOURS on "hours", whole by "in", over a second before the cut. The rows' places are `F1_HOOK.portrait`'s.
 * A one-word hook (ja, zh-Hans) is written over "Sixteen hours".
 * `on: false`, or `&hookp10=0` on the studio URL, = as it was.
 */
const F1_HOOK_STEP_P = { on: true };
let hookPQ: boolean | undefined;
function hookStepPOn() {
  if (hookPQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    hookPQ = !(q && q.get('hookp10') === '0');
  }
  return F1_HOOK_STEP_P.on && hookPQ;
}
/** F2: low and left in the hall, through the script written across the glass to the panel's readout */
const F2 = { l: { a: V(-1.7, 1.05, -7.6), b: V(-1.45, 1.1, -6.6), tgt: V(0.3, 1.95, 6.87), fov: 30 }, p: { a: V(-1.5, 1.05, -8.4), b: V(-1.3, 1.1, -7.4), tgt: V(0.3, 2.0, 6.87), fov: 46 } };
/** F2: the script's lines across the glass (z, y of each line; body height; written from x0 toward −x = left to right on screen) */
const F2_LINES = { z: [-2.3, -2.55, -2.8, -2.45, -2.7, -2.95], y: [1.35, 1.62, 1.89, 2.16, 2.43, 2.7], height: 0.13, x0: 2.3 };
/** F3: the long bell aisle (cross aisle 1, bells on both walls, rows 0..9), from its far end back to the main aisle */
const BELLS = { cross: 1, rows: 10, sides: [1, -1] };
/** (inside the bell aisle near its main-aisle end, looking down it: the bells on both walls recede, big and close,
 *  ears turning back toward us on "listening"; z is relative to the aisle's centre line) */
const F3 = { l: { a: V(2.3, 1.62, 0.28), b: V(4.0, 1.7, 0.16), tgt: V(22, 1.86, 0), fov: 42 }, p: { a: V(2.3, 1.6, 0.25), b: V(3.8, 1.68, 0.14), tgt: V(22, 1.95, 0), fov: 64 } };
/** F3/F4: the script streaming down the bell aisle (heights; z offsets from the aisle's centre; body height) */
const AISLE_LINES = { y: [2.0, 2.24, 2.48, 2.12, 2.36, 2.6, 2.06, 2.3], dz: [0.45, 0.3, 0.55, -0.35, -0.5, 0.2, -0.2, 0.4], height: 0.14 };
/** F4: close on the bell nearest this point (x on the +x side, the near block's back face), offset from its gong */
const F4 = { near: 7.5, l: { a: V(0.78, -0.26, -1.12), b: V(0.68, -0.23, -1.02), look: V(-0.7, 0.04, -0.22), fov: 40 }, p: { a: V(0.5, -0.3, -1.4), b: V(0.44, -0.27, -1.3), look: V(-0.12, 0.08, -0.1), fov: 58 } };
/** the critical line (C's place) */
const LINE = { pos: V(refuseOn() ? REFUSE.aside : 0, 0.55, -19.6), height: 6.4, zeros: 6 };
/** F5: from the floor under the line, looking up (the aim follows the pen softly, F5_FOLLOW s each side: the pen
 *  climbs bead by bead and a hard follow jerked the frame on every bead) */
const F5_FOLLOW = 0.45;
/** the aim's floor and ceiling are rounded by this much (m): a hard clamp kinks the tilt when it lets go */
const AIM_ROUND = 0.8;
const F5 = { l: { a: V(0.95, 0.22, -17.7), b: V(0.8, 0.3, -18.0), fov: 52 }, p: { a: V(0.8, 0.22, -17.4), b: V(0.7, 0.3, -17.7), fov: 74 } };
/**
 * F5 and F6b, round 6: the two shots that look up the line into the skylight. By the final chorus the star trails
 * are fourteen hours long and the skylight is a white disc: "Sixteen hours, I could solve it" lay on it (the unsung
 * half grey on white, the critic's defect 9) and the gold line and its pen, the subject, sank into it. The lens is
 * exposed for the line here: the trails at `gain` of their level (1 = as it was), still arcs, no longer the
 * brightest thing in the frame; and in F5 the foot of the frame is filtered under the read-along (`nd`).
 * `&sky10=0` on the studio URL = as it was.
 */
const F5_SKY = {
  on: true,
  gain: 0.32,
  /** F5 only: a graduated filter over the foot of the frame (footND, as the fold shots'), so the read-along's band
   *  is dark whatever part of the skylight is behind it: clear above `from`, `alpha` dark from `full` down */
  nd: { l: { from: 0.6, full: 0.8, alpha: 0.8 }, p: { from: 0.62, full: 0.79, alpha: 0.82 } },
};
let skyQ: boolean | undefined;
function skyOn() {
  if (skyQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    skyQ = !(q && q.get('sky10') === '0');
  }
  return F5_SKY.on && skyQ;
}
/** F6: from above the box, looking down the line; one slow drift back (a → b) and a tilt down the line by F6_TILT m
 *  as it folds (half the old move: it peaked at 52 px a frame); how long F6 holds past line 6's end */
const F6 = { l: { a: V(1.05, 8.1, -17.3), b: V(1.3, 8.35, -16.8), fov: 38 }, p: { a: V(0.9, 8.2, -17.0), b: V(1.1, 8.5, -16.45), fov: 56 } };
const F6_TILT = 1.2;
const F6_HOLD = 0.9;
/** F6's move runs from this long (s) after the shot starts to the cut to F6b, ≈2.3 s (round 3: it ran from "won't",
 *  and once F6b cut in at line 6's end that left it 0.6 s: a 44 px-a-frame tilt into the cut, 216.4-217.0) */
const F6_MOVE_AT = 0.3;
/** F6 → F6b: a cut, this long after line 6 ends, to a still wide of the whole line from low three-quarter (ch1's S6b
 *  framing), so the fold reads as a rule folding away (from above the box it crossed the frame as one bright bar); a
 *  slow creep back a → b */
const F6B_AFTER = 0.05;
const F6B = { l: { a: V(1.3, 2.2, -13.2), b: V(1.42, 2.1, -12.75), aim: 0.56, fov: 50 }, p: { a: V(1.1, 2.1, -12.8), b: V(1.2, 2.0, -12.35), aim: 0.54, fov: 72 } };
/** F7: in front of the printer (offset from its print line) and where it looks */
/** (close on the paper over the printer: the camera follows the first THEOREM line as it rises out of the platen;
 *  offset from that line's point, and how far the look leads it) */
const F7 = { l: { a: V(0.1, 0.12, 0.3), b: V(0.08, 0.1, 0.25), look: V(0, 0.015, 0), fov: 30 }, p: { a: V(0.08, 0.14, 0.36), b: V(0.06, 0.12, 0.3), look: V(0, 0.02, 0), fov: 44 } };
/** the printed job F7 follows (B's canonical program prints it on line 7's "smart"): the SHARED.log entry's `key`
 *  (never its text, which ja/zh-Hans translate) */
const F7_KEY = 'theorem';
/** F8a: in front of the panel (offset from its centre: the panel faces −z), slow push */
/** F8a: the report's caption stands on the dark band under the tiles (share of the frame's height; at the top it covered
 *  the first row's words) */
const REPORT_CAP_Y = { l: 0.7, p: 0.66 };
const F8A = { l: { a: V(0.7, -0.5, -3.0), b: V(0.55, -0.45, -2.6), drop: 0.42, fov: 34 }, p: { a: V(0.5, -0.6, -4.0), b: V(0.4, -0.55, -3.5), drop: 0.55, fov: 52 } };
/** F8b: behind the tripod down the aisle to the paling skylight */
const F8B = { l: { a: V(1.45, 1.3, -6.4), b: V(1.15, 1.45, -7.3), tgt: V(0, 3.6, -40), fov: 44 }, p: { a: V(1.1, 1.3, -6.0), b: V(0.9, 1.45, -6.9), tgt: V(0, 4.0, -40), fov: 66 } };
/**
 * The morning report (RESULTS: EXCELLENT on line 8's "Just", NORMAL FOR NEW MODELS 0.4 s later, PREPARE FOR RELEASE
 * warming on "smart"), RIEMANN: NOT SOLVED on "won't" and the printer's modest theorems on line 7's "smart" − 0.45 s are
 * THE LOG's canonical program now (heroes/sh-log.ts, keyed to these words), so every section's log agrees.
 */
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  F1: { l: 0.86, p: 0.8 },
  F2: { l: 0.9, p: 0.86 },
  F3: { l: 0.88, p: 0.84 },
  // F4 (round 8; the critic's defect 4): low, where F3's line before it and F5's after it are, as ch1's and ch2's are
  // since round 4. At the top (`F4_LINE_TOP`) "THAT I DON'T NEED" jumped up for 1.2 s and back, in 9:16 beside the RUN clock
  F4: { l: 0.88, p: 0.84 },
  F5: { l: 0.86, p: 0.84 },
  F6: { l: 0.86, p: 0.84 },
  F6b: { l: 0.86, p: 0.84 },
  F7: { l: 0.86, p: 0.82 },
  F8a: { l: 0.88, p: 0.84 },
  F8b: { l: 0.86, p: 0.82 },
};

/** F4's read-along as it was before round 8: at the top of the frame. `&need10=0` on the studio URL shows it */
const F4_LINE_TOP = { l: 0.15, p: 0.14 };
/** F4 in 9:16: the low line lies on the bell's pale rack door, so the foot of the frame is filtered under it (footND:
 *  clear above `from`, `alpha` dark from `full` down; the bell and its green lamp stay above it). 16:9 needs none:
 *  its line is on the dark hall right of the door */
const F4_LINE_ND = { from: 0.7, full: 0.8, alpha: 0.6 };
let needQ: boolean | undefined;
function needLow() {
  if (needQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    needQ = !(q && q.get('need10') === '0');
  }
  return needQ;
}
/** F1 in 9:16 (round 8): a graduated filter over the foot of the tall frame under the read-along (footND, as F4's
 *  and ch1's `S1_FOOT_P`). Here the floor mirrors the open sky's star trails as well as the neon, a bright stripe
 *  down the aisle right behind "IN THE DARK". 16:9 needs none. `on: false`, or `&foot10=0`, = as it was */
const F1_FOOT_P = { on: true, from: 0.7, full: 0.83, alpha: 0.62 };
let footQ: boolean | undefined;
function footOn(portrait: boolean) {
  if (footQ === undefined) {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    footQ = !(q && q.get('foot10') === '0');
  }
  return F1_FOOT_P.on && footQ && portrait;
}

// ---------------------------------------------------------------- shots
type Shot = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F6b' | 'F7' | 'F8a' | 'F8b';
function bounds(T: FinalTimes) {
  return {
    f2: T.l2 - 0.1,
    f3: T.l3 - 0.1,
    f4: T.l4 - 0.1,
    f5: T.l5 - 0.1,
    f6: T.l6 - 0.1,
    f6b: T.l6End + F6B_AFTER,
    f7: T.l6End + F6_HOLD,
    f8a: T.l8 - 0.1,
    f8b: T.l8End - 0.15,
  };
}
function shotAt(T: FinalTimes, t: number): Shot {
  const b = bounds(T);
  if (t < b.f2) return 'F1';
  if (t < b.f3) return 'F2';
  if (t < b.f4) return 'F3';
  if (t < b.f5) return 'F4';
  if (t < b.f6) return 'F5';
  if (t < b.f6b) return 'F6';
  if (t < b.f7) return 'F6b';
  if (t < b.f8a) return 'F7';
  if (t < b.f8b) return 'F8a';
  return 'F8b';
}

function config(T: FinalTimes, aisleZ: number, portrait: boolean): WorldCfg {
  const streams: WorldCfg['streams'] = [];
  // F2: six lines written across the glass, fast, left to right on screen
  F2_LINES.y.forEach((y, i) => {
    const t0 = T.l2 - 0.25 + i * 0.16;
    const n = Math.round(4.6 / (F2_LINES.height * 0.95));
    streams.push({ seed: 71 + i, count: n, origin: V(F2_LINES.x0, y, F2_LINES.z[i]), right: V(-1, 0, 0), height: F2_LINES.height, t0, t1: t0 + 1.5, width: 0.012, intensity: 1.35 });
  });
  // F3–F4: eight lines pouring down the bell aisle from the main aisle; a second wave on "need"
  AISLE_LINES.y.forEach((y, i) => {
    const t0 = i < 5 ? T.l3 + 0.2 + i * 0.12 : T.l4 - 0.4 + (i - 5) * 0.12;
    streams.push({ seed: 91 + i, count: 110, origin: V(-0.5, y, aisleZ + AISLE_LINES.dz[i]), right: V(1, 0, 0), height: AISLE_LINES.height, t0, t1: t0 + 2.1, width: 0.014, intensity: 1.0 });
  });
  // F8b: the last drift high in the hall, slow
  for (let i = 0; i < 4; i++) {
    const t0 = T.l8 + 0.2 + i * 0.5;
    streams.push({ seed: 121 + i, count: 22, origin: V(-1.8 + i * 1.2, 5.0 + i * 0.5, -15 - i * 2.5), right: V(0, 0, -1), height: 0.32, t0, t1: t0 + 4.5, intensity: 1.0 });
  }
  return {
    id: 'final',
    era: ERA,
    bells: BELLS,
    line: LINE,
    streams,
    hooks: portrait
      ? FINAL.hook.split(' ').map((w, i, all) => {
          if (hookStepPOn()) {
            // in step with the singing (F1_HOOK_STEP_P): hookLine's times and lead; one word = "Sixteen hours"
            const [a, b] = all.length === 1 ? [T.sixteen1, T.in1] : i === 0 ? [T.sixteen1, T.hours1] : [T.hours1, T.in1];
            return { text: w, t0: a - 0.04, t1: Math.max(a + 0.1, b - 0.04), origin: V(F1_HOOK.origin.x, F1_HOOK.portrait.y[i] ?? F1_HOOK.origin.y, F1_HOOK.origin.z), height: F1_HOOK.portrait.height };
          }
          const span = T.dark + 0.3 - (T.l1 - 0.05);
          const t0 = T.l1 - 0.05 + (span * i) / all.length;
          return { text: w, t0, t1: t0 + span / all.length, origin: V(F1_HOOK.origin.x, F1_HOOK.portrait.y[i] ?? F1_HOOK.origin.y, F1_HOOK.origin.z), height: F1_HOOK.portrait.height };
        })
      : hookStepOn()
        ? hookLine(FINAL.hook, [[T.sixteen1 + (hookLateOn() ? F1_HOOK_LATE.delay : 0), T.hours1], [T.hours1, T.in1]], { origin: F1_HOOK_STEP.origin, height: F1_HOOK_STEP.height })
        : [{ text: FINAL.hook, t0: T.l1 - 0.05, t1: T.dark + 0.3, origin: F1_HOOK.origin, height: F1_HOOK.height }],
    log: {
      // THE LOG's canonical program (sh-log.ts, be77c5f) already prints the modest theorems on line 7's "smart"
      // (− PRINT_LEAD) and RIEMANN HYPOTHESIS: NOT SOLVED on "won't", and assembles the morning report's tiles
      prints: [],
      cues: [],
      tiles: [],
      feeds: [
        { n: 3, at: T.wont + 0.9 },
        { n: 3, at: T.smart1 + 1.1 },
      ],
    },
    ambient: { rails: 0, arcs: 0 },
    // the field's glow in the bell aisle (0) and on the near bells' faces (1)
    fills: [
      { pos: V(8, 2.8, aisleZ), color: '#7A6BFF', power: 2.2, dist: 14 },
      { pos: V(F4.near - 0.6, 2.2, aisleZ - 0.2), color: '#B9A8FF', power: 1.0, dist: 4 },
    ],
  };
}

// ---------------------------------------------------------------- state
interface State {
  W: ChorusWorld;
  T: FinalTimes;
  threads: SeedThreads;
  river: SeedRiver;
  bell: number;
  /** the tape line of the first THEOREM print (found once the log is compiled) */
  theorem?: number;
}
const ST = new WeakMap<SectionCtx, State>();

/** the bell aisle's centre line z for cross aisle `b` (ch1-world.ts computes the same from rackAt) */
function crossZ(b: number) {
  const BLOCK = 25 * 0.8 + 2.4;
  const back = -4 - (b * BLOCK + 24.5 * 0.8) - 0.4;
  const front = -4 - ((b + 1) * BLOCK + 0.5 * 0.8) + 0.4;
  return (back + front) / 2;
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = finalTimes(ctx);
    const aisleZ = crossZ(BELLS.cross);
    const W = await ChorusWorld.create(ctx, config(T, aisleZ, ctx.cin.portrait));
    W.log.compile();
    const threads = new SeedThreads(420);
    ctx.group.add(threads.trails.mesh);
    const river = new SeedRiver({ z: W.aisleZ, x0: 0.4, n: 64, span: 26 });
    ctx.group.add(river.trails.mesh);
    // F4's bell: the one nearest (near, the near block's back face) on the +x side
    let bell = 0;
    let best = Infinity;
    W.row.bells.forEach((b, i) => {
      const g = b.anchor('gong');
      const d = Math.abs(g.x - F4.near) + (g.z > W.aisleZ ? 0 : 5);
      if (d < best) {
        best = d;
        bell = i;
      }
    });
    ST.set(ctx, { W, T, threads, river, bell });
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
    const penAt = (tt: number) => {
      const cc = chorusState(T, tt);
      return LINE.pos.y + (LINE.height / 3) * W.line.penY(cc.pen.progress, cc.pen.stop, cc.pen.refuse);
    };
    const boxY = LINE.pos.y + LINE.height;
    if (shot === 'F1') {
      const C = F1[k];
      const u = easeInOutCubic(seg(t, T.start, b.f2));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.ta.clone().lerp(C.tb, u);
      fov = C.fov;
      focus = lerp(16, 12, u);
      aperture = 0.016;
    } else if (shot === 'F2') {
      const C = F2[k];
      const u = easeInOutCubic(seg(t, b.f2, b.f3));
      const ro = W.log.panel.anchor('readout');
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      const near = Math.abs(F2_LINES.z[2] - pos.z);
      const far = pos.distanceTo(ro);
      focus = lerp(near, far, smooth(seg(t, T.read - 0.6, T.read - 0.1)));
      aperture = 0.03;
    } else if (shot === 'F3') {
      const C = F3[k];
      const u = easeInOutCubic(seg(t, b.f3, b.f4));
      pos = C.a.clone().lerp(C.b, u).add(V(0, 0, W.aisleZ));
      tgt = C.tgt.clone().add(V(0, 0, W.aisleZ));
      fov = C.fov;
      focus = lerp(6, 10, u);
      aperture = 0.022;
    } else if (shot === 'F4') {
      const C = F4[k];
      const u = easeInOutCubic(seg(t, b.f4, b.f5));
      const gong = W.row.bells[st.bell].anchor('gong');
      pos = gong.clone().add(C.a.clone().lerp(C.b, u));
      tgt = gong.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(gong);
      aperture = 0.016;
    } else if (shot === 'F5') {
      const C = F5[k];
      const u = glide(seg(t, b.f5, b.f6));
      pos = C.a.clone().lerp(C.b, u);
      const pen = softFollow((tt) => V(LINE.pos.x, penAt(tt), LINE.pos.z), t, F5_FOLLOW);
      tgt = V(LINE.pos.x, softMin(softMax(pen.y, LINE.pos.y + 2.2, AIM_ROUND), boxY - 0.6, AIM_ROUND), LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(pen);
      aperture = 0.02;
    } else if (shot === 'F6' && refuseOn()) {
      // the refusal's frame, as ch1's S6 and ch2's C6 (heroes/sh-chorus.ts REFUSE_CAM): the whole sign, unlit, the pen
      // gliding up under it; on "won't" it backs down and the sign goes dark. (From above the box, drifting, Q.E.D.
      // slid off the top of 16:9 with its letters half cut for 1.5 s: the critic's defect 8)
      const R = refuseShot(LINE, k === 'p', glide(seg(t, b.f6, b.f6b)));
      ({ pos, tgt, fov, focus, aperture } = R);
    } else if (shot === 'F6') {
      // (as it was, `&refuse10=0`)
      const C = F6[k];
      const u = glide(seg(t, b.f6 + F6_MOVE_AT, b.f6b));
      pos = C.a.clone().lerp(C.b, u);
      tgt = V(LINE.pos.x, boxY - 0.5 - F6_TILT * u, LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(V(LINE.pos.x, boxY - 0.4, LINE.pos.z));
      aperture = 0.02;
    } else if (shot === 'F6b') {
      // the whole line, still (a slow creep back): the rule folds away down it
      const C = F6B[k];
      pos = C.a.clone().lerp(C.b, glide(seg(t, b.f6b, b.f7)));
      tgt = V(LINE.pos.x, LINE.pos.y + LINE.height * C.aim, LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
    } else if (shot === 'F7') {
      const C = F7[k];
      const u = easeInOutCubic(seg(t, b.f7, b.f8a));
      st.theorem = st.theorem ?? W.jobLineKey(F7_KEY);
      // a still frame where the line spends the shot (never riding the paper's feeds and lifts)
      const th = st.theorem;
      const ln = th >= 0 ? steadyOn((tt) => W.log.linePoint(th, tt), b.f7, b.f8a) : W.log.anchor('print');
      pos = ln.clone().add(C.a.clone().lerp(C.b, u));
      tgt = ln.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(ln);
      aperture = 0.006;
    } else if (shot === 'F8a') {
      const C = F8A[k];
      const u = easeInOutCubic(seg(t, b.f8a, b.f8b));
      const ctr = W.log.panel.anchor('center');
      pos = ctr.clone().add(C.a.clone().lerp(C.b, u));
      // aim below the centre so the tile grid sits high in the frame, the read-along under it on the cabinet
      tgt = ctr.clone().add(V(0, -C.drop, 0));
      fov = C.fov;
      focus = pos.distanceTo(ctr);
      aperture = 0.02;
    } else {
      const C = F8B[k];
      const u = easeInOutCubic(seg(t, b.f8b, T.end));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = lerp(5, 20, u);
      aperture = 0.016;
    }
    // (no handheld shake and no bump on the beat: the frame holds still, the light moves inside it)
    cin.shot(pos, tgt, { fov, focus, aperture });

    const inRoom = shot === 'F7' || shot === 'F8a';
    const dawn = DAWN.hint * seg(t, T.l5, T.l8) + (DAWN.end - DAWN.hint) * smooth(seg(t, T.l8End - 0.3, T.end));
    W.update(ctx, sub, {
      c,
      breath: c.cue.i,
      field: { seeds: FIELD.seeds },
      violet: FIELD.violet,
      dawn,
      ambientGain: 1.25,
      exposure: 2.4,
      glyphGain: shot === 'F2' ? 1.15 : 1.05,
      hookGain: shot === 'F1' ? 1 : 0,
      listenAt: V(0.2, 2.2, W.aisleZ),
      lineShow: shot === 'F5' || shot === 'F6' || shot === 'F6b' ? 1 : 0.0001,
      lineGlow: shot === 'F6' && refuseOn() ? REFUSE_CAM.glow : 1,
      lineGloss: shot === 'F6' ? 1 : 0,
      roomLight: shot === 'F7' ? 0.14 : inRoom ? 0.3 : 0.18,
      haze: shot === 'F3' || shot === 'F4' ? 1.25 : 1.05,
      fills: shot === 'F3' || shot === 'F4' ? [1, 1] : [0, 0],
      // F6 looks down on the floor: the skylight's arcs mirrored in it read as a dark coiled blob beside the line (sweep 8)
      reflect: shot === 'F6' ? 0.06 : undefined,
      bays: shot === 'F3' || shot === 'F4' ? 0.8 : 0,
      penLights: shot === 'F2' || shot === 'F4' ? 1 : 0,
      // (F5_SKY: the lens exposed for the gold line where it looks up into the skylight)
      hall: (shot === 'F5' || shot === 'F6b') && skyOn() ? { stars: { hour: nightHour(ctx.clock, t), open: true, gain: F5_SKY.gain } } : undefined,
    });
    // the seeds: amber threaded through the racks everywhere, and riding down the bell aisle in F3–F4
    st.threads.update(t, { gain: inRoom ? 0.5 : 1, exposure: 2.6 }, cin.pxH);
    st.river.update(t, { gain: shot === 'F3' || shot === 'F4' ? 1.1 : 0.0, exposure: 2.2 }, cin.pxH);

    if (inRoom) gradeLog(cin, { exposure: shot === 'F7' ? 0.62 : 0.9 });
    else gradeExposure(cin, {});
    cin.grade.bloom += 0.15 * c.cue.i + 0.12 * c.cue.hook;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const inHall = shot !== 'F7' && shot !== 'F8a';
    if (inHall) clockChip(cin, SHARED.hourLabel(runClock(ctx.clock, t)), 1, 'sixteen/final/clock');
    if (shot === 'F5' && skyOn()) footND(cin, cin.portrait ? F5_SKY.nd.p : F5_SKY.nd.l);
    if (shot === 'F4' && cin.portrait && needLow()) footND(cin, F4_LINE_ND);
    if (shot === 'F1' && footOn(cin.portrait)) footND(cin, F1_FOOT_P);
    if (shot === 'F7') gradND(cin, { from: 0.6, alpha: 0.82 });
    if (shot === 'F8a') caption(cin, FINAL.report, smooth(seg(t, T.l8 + 0.3, T.l8 + 0.6)), 'top', 'sixteen/final/report', { y: cin.portrait ? REPORT_CAP_Y.p : REPORT_CAP_Y.l });
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS };
    const shot = shotAt(st.T, t);
    const lp = shot === 'F4' && !needLow() ? F4_LINE_TOP : LYRIC_PLACE[shot];
    // (a lone word on a row: a width keyed to the line's text, lyric-width.ts)
    return { ...CHORUS, place: P ? lp.p : lp.l, pulse: 0.45, width: lineWidth(ctx.clock, t, P) };
  },
};
export default section;
